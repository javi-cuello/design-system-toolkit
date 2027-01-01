#!/usr/bin/env node
/*
 * bin/check's front door: the measuring lock (lock.mjs), plus one reuse. A run on a clean tree records its result
 * against that tree; a later run on the same clean tree, with the same options or fewer, prints that result instead of
 * running again. Sessions queued behind one another's runs mostly check the same commit, and each waited 8 to 60
 * minutes for an answer the first run already had (2026-11-20). The record is asked twice: before waiting for the
 * lock, and again once the lock is held, so a run queued behind the same tree's run takes its answer.
 *
 *   node tools/shared/check-cache.mjs <repo> [--quick] [--no-fix] [--serial | --workers=N]   bin/check's own entry
 *   node tools/shared/check-cache.mjs --commit <repo> <commit> [--quick]   the pre-push check: that commit, as committed (--quick: a door/ branch's)
 *
 * Reused only when the tree is clean (nothing modified, staged or untracked), its git tree id and the run's kind
 * (quick or full) match, a full green answering a quick ask, and the result is under MAX_AGE old. --no-fix and a --fix run that left the tree unchanged
 * read the same tree the same way, so they share a record. --commit checks the commit itself in a clean temporary
 * worktree, never a working tree, so another session's uncommitted files cannot decide a push. --quick takes the
 * lock's short slot. A run is recorded only when the tree was clean before it and unchanged after, and only a green that ran to
 * its end: a red may be a flake a re-run should retry (bin/land, having run each failed step again alone, records that). TOOLKIT_CHECK_FRESH=1 always runs. Ignored files
 * (node_modules) are not in the key. A full run also judges round-trip's reference copies, frozen (trial.cjs freeze), so
 * its record is keyed by them too (judgedKey: their commits, the base and the freezing code): a green is never replayed
 * over copies that moved since (PS2 review, 2026-12-15). What it cannot see: other state outside the repo (a project's
 * own files, a running dashboard).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { hold, release, lockDir } from './lock.mjs';
import { temp } from './worktree.mjs';
import { wordsIn } from './owed.mjs';
import { checkBase } from './gate-base.mjs';
import { logFailure } from '../claude-hooks/events.mjs';

export const MAX_AGE = 6 * 3600 * 1000; // a green run is reused for 6 h: chosen with the cache (2026-11-20), no measure recorded
const KEEP = 40; // lines of the run's output kept: the closing summary and what it names
const cacheFile = () => path.join(lockDir(), 'toolkit-check-cache.json');

/* The clean tree's id, or null when the tree is not clean or git cannot say. */
export function treeKey(repo) {
  try {
    const git = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return git('status', '--porcelain').trim() ? null : git('rev-parse', 'HEAD^{tree}').trim();
  } catch { return null; }
}
// A run is quick or full: --no-fix and a --fix run that left the tree as it was read the same tree the same way, and
// how many steps run at once (--serial, --workers=N) changes no step's result.
const mode = (args) => (args.includes('--quick') ? 'quick' : 'full');
// A run judged from a base of its own (TOOLKIT_CHECK_BASE, bin/after-main's) is neither answered nor kept: a tree's
// record says green from the base its run judged from, and a quick run's key names no base.
const reusable = (args) => !process.env.TOOLKIT_CHECK_FRESH && !process.env.TOOLKIT_CHECK_BASE && args.every((a) => a === '--quick' || a === '--no-fix' || a === '--serial' || /^--workers=\d+$/.test(a));
const read = () => { try { const a = JSON.parse(fs.readFileSync(cacheFile(), 'utf8')); return Array.isArray(a) ? a : []; } catch { return []; } };
/* What a full run judges beyond the tree: the key of the reference copies it freezes, as `trial.cjs key` names it,
   reading origin's tags as the freeze does (the one TOOLKIT_JUDGED_ROOT was made for, where a land froze them first): a
   key from this clone's tags alone stayed put when another clone pushed a newer one, replaying the older copy's green
   (review 2026-12-16). Origin is read once per run: `reads` (TOOLKIT_ORIGIN_READS) names the file the key's reads are
   kept in, and the run's freeze takes them from it, asking origin nothing again. Bounded by the freeze's own budget
   (trial.cjs FREEZE_BUDGET_S), which its reads count against. A run is recorded under the key its own freeze judged
   (run). '' for a quick run, which judges none, and for a repo with no trial.cjs; null where it cannot be read, so the
   run is neither reused nor recorded. */
export function judgedKey(repo, args, reads = '') {
  if (mode(args) === 'quick') return '';
  const trial = path.join(repo, 'tools', 'shared', 'trial.cjs');
  if (!fs.existsSync(trial)) return '';
  // (the run's own base, gate-base.mjs checkBase, as its steps judge from it; one that judges nothing keys nothing)
  const { base, bad } = checkBase(repo, { mains: ['origin/main'] });
  if (bad) return null;
  const budget = createRequire(import.meta.url)('./trial.cjs').FREEZE_BUDGET_S() * 1000;
  const r = spawnSync(process.execPath, [trial, 'key', ...(base ? [base] : [])], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: budget, env: reads ? { ...process.env, TOOLKIT_ORIGIN_READS: reads } : process.env });
  return (r.status === 0 && r.stdout.trim()) || null;
}
/* The green kept for a tree, or null. A full green answers a quick ask too: it ran every step a quick run does (eec2171a). */
export function lookup(tree, args, now = Date.now(), judged = '') {
  if (!tree || judged === null) return null;
  return read().find((e) => e.tree === tree && now - e.at < MAX_AGE && ((e.mode === mode(args) && (e.judged || '') === judged) || (e.mode === 'full' && mode(args) === 'quick'))) || null;
}
function store(entry) {
  const all = [entry, ...read().filter((e) => e.mode && !(e.tree === entry.tree && e.mode === entry.mode && (e.judged || '') === (entry.judged || '')))].slice(0, 20);
  const tmp = cacheFile() + '.' + process.pid;
  try { fs.writeFileSync(tmp, JSON.stringify(all)); fs.renameSync(tmp, cacheFile()); } catch { /* unrecorded: the next run runs */ }
}
function replay(e) {
  const at = new Date(e.at).toTimeString().slice(0, 5);
  console.error(`bin/check: this clean tree (${e.tree.slice(0, 8)}) was checked at ${at}; that run's result follows (TOOLKIT_CHECK_FRESH=1 runs it again)`);
  process.stdout.write(e.tail.endsWith('\n') ? e.tail : e.tail + '\n');
  return e.status;
}

// `got`, where a caller passes one, is given the run's last lines (got.tail), whose closing summary bin/land reads, what
// its checks said of each library, judged or out of time (got.owed: owed.mjs, kept with a green, so one replayed says it too), and
// after a red got.cleared(tail), which records the tree as green under this run's own key
export async function run(repo, args, got = {}) {
  const can = reusable(args);
  // (the run's origin reads, shared by its key and its freeze; removed with the objects they fetched once it ends)
  const reads = mode(args) === 'full' ? path.join(os.tmpdir(), `toolkit-origin-reads-${process.pid}-${Date.now()}.json`) : '';
  const dropReads = () => { if (!reads) return; let all = {}; try { all = JSON.parse(fs.readFileSync(reads, 'utf8')); } catch { /* none read */ } for (const g of Object.values(all)) if (g && g.from) fs.rmSync(g.from, { recursive: true, force: true }); fs.rmSync(reads, { force: true }); };
  try { return await runWith(repo, args, got, can, reads); } finally { dropReads(); }
}
async function runWith(repo, args, got, can, reads) {
  let judged = can ? judgedKey(repo, args, reads) : null;
  let hit = can && lookup(treeKey(repo), args, Date.now(), judged);
  if (hit) { got.tail = hit.tail; got.owed = hit.owed || []; return replay(hit); }
  // a caller that already holds the lock (bin/land) keeps it: this run neither takes nor lets go of it
  const outer = !!process.env.TOOLKIT_LOCK_HELD;
  const let_go = () => { if (!outer) release(); };
  // --quick takes the lock's short slot, so it never waits behind a six-minute run while that is free, and five at once
  // never drown the machine (eec2171a: 16 to 24 minutes each, at a load of 156). Unlocked (no python3) a run is still marked
  // held, or the child bin/check would come back here without end
  if (!outer && !(await hold(`bin/check${args.length ? ' ' + args.join(' ') : ''}`, mode(args) === 'quick' ? { short: true } : { first: true }))) process.env.TOOLKIT_LOCK_HELD = String(process.pid);
  const before = can ? treeKey(repo) : null;
  hit = before && lookup(before, args, Date.now(), judged);
  if (hit) { let_go(); got.tail = hit.tail; got.owed = hit.owed || []; return replay(hit); }
  const froze = path.join(os.tmpdir(), `toolkit-judged-key-${process.pid}-${Date.now()}`), owed = path.join(os.tmpdir(), `toolkit-owed-${process.pid}-${Date.now()}`);
  let pid = 0;
  const result = await new Promise((resolve) => {
    let tail = '';
    // (the key of the copies its freeze judged, trial.cjs freeze writing `<owner pid> <key>` here: recorded under that,
    // never the key looked up by, which origin may have moved past since)
    const c = spawn(path.join(repo, 'bin', 'check'), args, { cwd: repo, stdio: ['inherit', 'pipe', 'inherit'], env: { ...process.env, TOOLKIT_JUDGED_KEY_FILE: froze, TOOLKIT_OWED_FILE: owed, ...(reads ? { TOOLKIT_ORIGIN_READS: reads } : {}) } });
    pid = c.pid;
    c.stdout.setEncoding('utf8');
    c.stdout.on('data', (d) => { process.stdout.write(d); tail = (tail + d).split('\n').slice(-KEEP - 1).join('\n'); });
    c.on('error', () => resolve({ code: 1, tail }));
    c.on('close', (code, signal) => resolve({ code: code ?? 1, signal, tail }));
  });
  let frozeKey = ''; try { frozeKey = (fs.readFileSync(froze, 'utf8').split('\n').map((l) => l.split(' ')).find(([o]) => +o === pid) || [])[1] || ''; } catch { /* no freeze ran: the key looked up by */ }
  fs.rmSync(froze, { force: true });
  try { got.owed = wordsIn(owed); } finally { fs.rmSync(owed, { force: true }); }
  if (frozeKey && judged !== null && mode(args) !== 'quick') judged = frozeKey;
  // only a green that ran to its end: a red may be a flake that a plain re-run should retry, and a killed run proves nothing
  const record = (tail) => { if (before && judged !== null && !result.signal && treeKey(repo) === before) store({ tree: before, mode: mode(args), judged, status: 0, tail, owed: got.owed, at: Date.now() }); };
  if (result.code === 0) record(result.tail);
  // (a red whose every failed step then passed run again alone is the caller's to record as the green it became: bin/land
  // pushed such a tree, found no record, and the push's own hook ran the whole check a second time, 2026-12-22)
  else got.cleared = record;
  let_go();
  got.tail = result.tail;
  return result.code;
}

/* One commit, read as committed: its recorded full green, else a full --no-fix check in a clean temporary worktree
   of it, so nothing uncommitted in any checkout (another session's half-written file) can turn it red or green. The
   record is asked in that worktree (run's own lookup), so the copies' key is the commit's own freezing code's, never
   the working tree's (PS2 re-review). `more`: bin/check's options beside --no-fix (--quick; bin/after-main's --mac); `got`
   as run's. */
export async function atCommit(repo, rev, more = [], got = {}) {
  try { execFileSync('git', ['-C', repo, 'rev-parse', `${rev}^{tree}`], { stdio: 'ignore' }); } catch { console.error(`check-cache: no commit ${rev}`); return 2; }
  const t = temp(repo, rev);
  try { return await run(t.dir, [...more, '--no-fix'], got); } finally { t.remove(); }
}

/* What a red run says of itself in one line: its last line naming a failure, else its last line. */
export function redWhy(tail, args = []) {
  const lines = String(tail || '').split('\n').map((l) => l.trim()).filter(Boolean);
  return `bin/check ${mode(args)}: ${[...lines].reverse().find((l) => /\bFAIL|\bfail(?:ed|s)?\b|\bred\b/i.test(l)) || lines.pop() || 'red'}`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  if (process.argv[2] === '--commit') {
    const [, , , repo, rev, more] = process.argv;
    if (!repo || !rev || (more && more !== '--quick')) { console.error('usage: check-cache.mjs --commit <repo> <commit> [--quick]'); process.exit(2); }
    process.exitCode = await atCommit(path.resolve(repo), rev, more ? [more] : []);
  } else {
  const [repo, ...args] = process.argv.slice(2);
  if (!repo) { console.error('usage: check-cache.mjs <repo> [--quick] [--no-fix] [--serial | --workers=N] | --commit <repo> <commit> [--quick]'); process.exit(2); }
  const got = {};
  process.exitCode = await run(path.resolve(repo), args, got); // exitCode, not exit(): piped output still queued is written first
  // (a red run records itself, events.mjs: the Stop hook reads that, never a piped run's text; a land's own quick
  // check, TOOLKIT_CHECK_NO_EVENT, is the land's to record)
  if (process.exitCode !== 0 && !process.env.TOOLKIT_CHECK_NO_EVENT) logFailure('check', 'red', redWhy(got.tail, args));
  }
}
