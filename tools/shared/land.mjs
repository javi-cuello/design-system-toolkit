#!/usr/bin/env node
/*
 * Landing: the one way work reaches main. A session commits on its own branch (a worktree per piece of work,
 * worktree.mjs) and runs bin/land; a quick check of the commit merged with main runs first (red, or not merging: not
 * queued), then the branch joins a queue, and whoever holds the measuring lock lands every queued branch together (one
 * queued --after a commit rides only with the batch carrying that commit):
 * their new commits replayed onto origin/main in an integration worktree, one full check of the
 * result, and a push from there. N sessions landing at once cost one check, not N (the bors model: test main with the
 * change applied, then move main; github.com/bors-ng/bors-ng). A branch whose commits do not apply is dropped and told;
 * a red batch is split in half until the red branch is alone (step()). The lock is held for one check at a time, with a
 * pause between, never a whole batch's retries, and a branch red at the same commit is not queued again.
 *
 *   bin/land [<branch or worktree folder>]     default: the branch checked out where it is run
 *   bin/land --again [<branch or folder>]       a commit red before, checked once more: a red a rerun passes (a flake)
 *                                              cost an empty rebase or a dummy commit to land (2026-12-09)
 *   bin/land --withdraw [<branch or folder>]    off the queue, unlanded: an entry outlives its run on purpose (a later
 *                                              holder lands it), so a land stopped by hand leaves it to ride with the
 *                                              next batch until withdrawn (report 283f1542: three stopped lands rode
 *                                              ahead of the batch that held their work, which then did not apply)
 *   bin/land --after <sha|subject> [<branch>]   queued now, landed once that commit is on origin/main: the queue holds
 *                                              it back, and the batch that carries that commit lands it after it,
 *                                              at the commit it was queued at, even if this run is gone (report
 *                                              3352f258: hand-rolled waiters died at exit 144 and never landed)
 *
 * After a landing, best effort and never a failed landing: the main checkout is fast-forwarded (git refuses when
 * uncommitted files there overlap: said), and each landed worktree whose branch has not moved since it was queued is
 * reset to the landed commit. Which commits are new is asked of git by content (git cherry), so a branch landed
 * before and committed on since brings only its new commits. Merge commits are not replayed: their parents' are.
 */
import { record, QUICK } from './work-metrics.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hold, release, limiter, lockLost, slots } from './lock.mjs';
import { run as check } from './check-cache.mjs';
import { mainOf, link, copied, unserved, installMoved, temp, sweepTemp, fresh } from './worktree.mjs';
import { dependents } from './dependents.mjs';
import { heardAgain, sayOwed, settleOwed, wordsIn } from './owed.mjs';
import { createRequire } from 'node:module';
import { openTitle } from '../toolkit-check/check-parallel.mjs';
import { greenTag } from '../project-check/pin.mjs';
import { logFailure } from '../claude-hooks/events.mjs';
import crypto from 'node:crypto';

const { gitIn: git, quietEnv, fetchTimeoutMs, originTimeoutMs } = createRequire(import.meta.url)('./quiet-git.cjs');
const tryGit = (dir, ...a) => { try { return { ok: true, out: git(dir, ...a) }; } catch (e) { return { ok: false, out: [e.stdout, e.stderr].map((s) => String(s || '').trim()).filter(Boolean).join('\n') || e.message }; } };
// a local pre-push hook's reason reaches a piped stdout, not stderr: both are kept, or the push is said refused with no why (2026-11-26)
// (the last line said, and whether the run ended red rather than refused: what a failed run records of itself, events.mjs)
let lastSaid = '', endedRed = false, queuedOn = false;
const say = (l) => { lastSaid = String(l).split('\n').pop().trim() || lastSaid; console.log(`land: ${l}`); };
const PAUSE = +process.env.TOOLKIT_LAND_PAUSE || 2500; // ms between steps, so a waiter gets the lock

/* A machine too loaded to measure on (the 1-minute load average over three per core), sampled before the land's own
   check starts so it never names itself, said with the commands taking the most CPU, so a red measured there is called that rather than pinned on a branch unread; null otherwise. Warned, never
   waited on: a wait could hold every land behind a load nobody stops. ps is bounded at 5 s (2026-12-05: 32 orphaned
   busy loops, load ~150, ps hung past 120 s, and a land's step was killed at its 30-minute ceiling). */
export function loadNote(load = os.loadavg()[0], cores = os.cpus().length, top = topCommands) {
  if (!(load > 3 * cores)) return null;
  const t = top();
  return `load average ${Math.round(load)} on ${cores} cores${t ? `; most CPU: ${t}` : ''}`;
}
/* `ps -Ao pcpu=,args=` output: the `k` commands (their first 50 characters) with the most CPU summed, with their count. */
export function topOf(ps, k = 3) {
  const by = new Map();
  for (const l of ps.split('\n')) {
    const m = /^\s*([\d.,]+)\s+(.+)$/.exec(l);
    if (!m) continue;
    const c = m[2].trim().slice(0, 50), e = by.get(c) || { cpu: 0, n: 0 };
    e.cpu += +m[1].replace(',', '.'); e.n++; by.set(c, e);
  }
  return [...by].sort((a, b) => b[1].cpu - a[1].cpu).slice(0, k).map(([c, e]) => `${c}${e.n > 1 ? ` ×${e.n}` : ''} (${Math.round(e.cpu)}%)`).join(', ');
}
function topCommands() {
  // the C locale: a comma-decimal one prints "64,7", which no line would parse
  const r = spawnSync('ps', ['-Ao', 'pcpu=,args='], { encoding: 'utf8', timeout: 5000, maxBuffer: 1 << 24, env: { ...process.env, LC_ALL: 'C' } });
  return r.error || r.status !== 0 ? 'ps did not answer within 5 s' : topOf(r.stdout);
}

const queueDir = (main) => path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'land-queue');
const qfile = (main, branch) => path.join(queueDir(main), encodeURIComponent(branch));
const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const writeJSON = (f, v) => { const tmp = `${f}.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(v)); fs.renameSync(tmp, f); };
export const queued = (main) => { let names = []; try { names = fs.readdirSync(queueDir(main)); } catch { return []; }
  return names.filter((f) => !f.endsWith('.tmp') && !f.startsWith('.')).map((f) => readJSON(path.join(queueDir(main), f))).filter((q) => q?.branch && q.sha).sort((a, b) => a.at - b.at); };
const outcomes = (main) => path.join(queueDir(main), '.outcomes');
/* What became of a branch's commit on the queue (landed, red, refused, withdrawn…), or null: none recorded. */
/* bin/train's train.mjs in the main checkout, never a worktree's copy (gone once the worktree is removed);
   TOOLKIT_TRAIN_MJS stubs it in tests. */
export const trainOf = (main) => process.env.TOOLKIT_TRAIN_MJS || path.join(main, 'tools', 'shared', 'train.mjs');
export const outcomeOf = (main, branch, sha) => readJSON(path.join(outcomes(main), `${encodeURIComponent(branch)}@${sha}`))?.outcome || null;
/* Off the queue, only as queued: a branch queued again at a newer commit meanwhile stays. The outcome is kept for the
   bin/land that queued it, which may be another process waiting on the lock. */
function unqueue(main, b, outcome, said = [], failed = []) {
  fs.mkdirSync(outcomes(main), { recursive: true });
  writeJSON(path.join(outcomes(main), `${encodeURIComponent(b.branch)}@${b.sha}`), { outcome, at: Date.now(), ...(outcome === 'red' && { outside: outsidePrint() }), ...(said.length && { said }) });
  if (readJSON(qfile(main, b.branch))?.sha === b.sha) fs.rmSync(qfile(main, b.branch), { force: true });
  // and kept for good, unlike these outcomes: what work-metrics.mjs reads to say whether the method makes work better (§D 28)
  // with the seconds from queued to this outcome, and those the step deciding it held the lock (S0b's measure)
  const now = Date.now(), times = { queued: Number.isFinite(b.at) ? Math.round(b.at / 1000) : null, held: heldSince ? Math.round((now - heldSince) / 1000) : null,
    step: heldSince ? Math.round(heldSince / 1000) : null, checked: stepChecked, failed };
  try { record(main, b, outcome, undefined, times); } catch { /* a metric never blocks a land */ }
}

/* What a check reads outside the toolkit: each registered project's repo and design-system home, by its commit and
   what is uncommitted there. A red kept for a branch's commit holds only while this is unchanged: a red from a
   project's state (a contract left stale, since re-derived and committed) is not the branch's to fix, and the same
   commit checked against the projects as they now stand may be green (2026-12-03: a re-derive outside the branch
   still needed an empty commit to land it). Null when the projects cannot be read, which never matches. */
/* `git status --porcelain -z -uall` of `dir`'s repo with each listed file's size and modified time beside its entry:
   a file already modified and edited again keeps its status letters. Paths are the repo's, unquoted under -z; a rename
   or copy's second entry (its old path) is skipped. */
export function dirtyPrint(dir, status) {
  if (!status) return '';
  let top; try { top = execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return status; }
  const parts = status.split('\0'), out = [];
  for (let i = 0; i < parts.length; i++) {
    const e = parts[i]; if (!e) continue;
    if (/^[RC]/.test(e)) i++;
    const f = e.slice(3);
    try { const st = fs.statSync(path.join(top, f)); out.push(`${e}\0${st.size}\0${st.mtimeMs}`); } catch { out.push(e); }
  }
  return out.join('\n');
}
/* A folder's files as a print, for one no git repo holds: each file's path, size and modified time, sorted. */
export function statPrint(dir) {
  const out = [];
  const walk = (d) => { let es = []; try { es = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else { try { const st = fs.statSync(p); out.push(`${path.relative(dir, p)}\0${st.size}\0${st.mtimeMs}`); } catch { /* gone */ } } } };
  walk(dir);
  return out.sort().join('\n');
}
export function outsidePrint() {
  try {
    const projects = createRequire(import.meta.url)('../snapshot/projects.cjs');
    // (the registered round-trip roots' homes too, which the reading gate also judges: a red from one was kept stale)
    const dirs = [...new Set([...projects.repos().map((r) => r.dir), ...projects.homes().map((h) => h.home),
      ...projects.registeredRoots().flatMap((r) => projects.homes(r).map((x) => x.home))])].sort();
    const h = crypto.createHash('sha1');
    for (const d of dirs) {
      let head = '', dirty = '';
      try { head = execFileSync('git', ['-C', d, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* not a repo */ }
      try { dirty = execFileSync('git', ['-C', d, 'status', '--porcelain', '-z', '-uall'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { /* not a repo */ }
      // (a home in no git repo, as a copied library's is: its files' paths, sizes and times, or a change there never shows)
      h.update(`${d}\0${head}\0${head ? dirtyPrint(d, dirty) : statPrint(d)}\0`);
    }
    return h.digest('hex');
  } catch { return null; }
}

/* The worktree a branch is checked out in, or null. */
export function worktreeOf(main, branch) {
  let dir = null;
  for (const l of git(main, 'worktree', 'list', '--porcelain').split('\n')) {
    if (l.startsWith('worktree ')) dir = l.slice(9);
    else if (l === `branch refs/heads/${branch}`) return dir;
  }
  return null;
}

/* The integration worktree: detached and clean, under the main checkout's .claude/worktrees. */
function integration(main) {
  const dir = path.join(main, '.claude', 'worktrees', '.land');
  if (!fs.existsSync(path.join(dir, '.git'))) { tryGit(main, 'worktree', 'prune'); git(main, 'worktree', 'add', '-q', '--detach', dir, 'origin/main'); }
  link(main, dir); // each time: an install added since is linked too
  return dir;
}
function reset(dir, to) {
  tryGit(dir, 'cherry-pick', '--abort');
  git(dir, 'checkout', '-q', '--detach', '--force', to);
  git(dir, 'clean', '-q', '-fd'); // never -x: the linked installs are ignored files
}

/* Replay each branch's new commits, as queued, onto `base`; a branch that does not apply is left out. */
export function replay(dir, base, branches) {
  reset(dir, base);
  const applied = [], conflicted = [];
  for (const b of branches) {
    const before = git(dir, 'rev-parse', 'HEAD');
    const commits = fresh(dir, b.sha);
    if (!commits) { conflicted.push({ ...b, files: [], gone: true }); continue; }
    if (!commits.length) { applied.push({ ...b, commits: 0, files: [] }); continue; }
    const r = tryGit(dir, 'cherry-pick', '--allow-empty', '--keep-redundant-commits', ...commits);
    if (r.ok) { applied.push({ ...b, commits: commits.length, files: tryGit(dir, 'diff', '--name-only', before, 'HEAD').out.split('\n').filter(Boolean) }); continue; }
    const files = tryGit(dir, 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean);
    reset(dir, before);
    conflicted.push({ ...b, files });
  }
  return { applied, conflicted };
}

export const unqueueForTest = unqueue;
export const judgeInForTest = (dir, base) => judgeIn(dir, base);
export const settledForTest = (main, me) => settled(main, me);

/* What became of this bin/land's own branch at its own commit, when a holder before it handled it. */
function settled(main, me, state = {}) {
  const q = readJSON(qfile(main, me.branch));
  if (q?.sha === me.sha) return null; // still queued: this holder lands it
  const o = readJSON(path.join(outcomes(main), `${encodeURIComponent(me.branch)}@${me.sha}`));
  // what the landing that took it said of the projects' contracts, unless this run was that landing and said it already
  if (o?.said && !state.said) { for (const l of o.said) say(l); state.said = true; }
  if (o) { if (o.outcome !== 'landed') say(o.outcome === 'withdrawn' ? `${me.branch} at ${me.sha.slice(0, 8)}: withdrawn from the queue (bin/land --withdraw), unlanded` : `${me.branch} at ${me.sha.slice(0, 8)}: ${o.outcome} (told above, in the run that held the lock)`); return o.outcome; }
  if (fresh(main, me.sha)?.length === 0) return 'landed';
  if (q) { say(`${me.branch} was queued again at ${q.sha.slice(0, 8)} by a later bin/land, which lands it`); return 'landed'; }
  say(`${me.branch} left the queue unlanded and no outcome was kept: run bin/land again`); return 'lost';
}

/* Outcomes are for the waiters of the moment; a day on, and a crashed write's .tmp, nobody reads. */
function sweep(main) {
  const old = Date.now() - 24 * 3600 * 1000;
  for (const d of [queueDir(main), outcomes(main)]) {
    let names = []; try { names = fs.readdirSync(d); } catch { continue; }
    for (const f of names) { const p = path.join(d, f); try { const s = fs.statSync(p); if (s.isFile() && (f.endsWith('.tmp') || d === outcomes(main)) && s.mtimeMs < old) fs.rmSync(p, { force: true }); } catch { /* gone */ } }
  }
}

/* A red batch is split in half, recursively, and the halves wait in .split, the first half next: whichever bin/land holds
   the lock next goes on from there, so 1 red branch in n costs about log2(n) checks, not n (2026-11-21: a red batch
   re-checked one branch at a time held the lock five hours). A half landed before the other moves main, so a branch
   red only beside another is found red on main by the same split. The second half keeps the red batch's tree: once
   the first half has landed green, the second half on top of it is that tree again, so it is red without a check
   (bin/check records only greens). A push refused for a batch splits it to one each. */
const splitFile = (main) => path.join(queueDir(main), '.split');
const same = (a, b) => a.branch === b.branch && a.sha === b.sha;
const key = (b) => ({ branch: b.branch, sha: b.sha });
// open: a group queued newcomers may join (a split's first half, the rest beside a blamed branch); a suspect alone is
// never joined, so it is checked as itself
const group = (m, red, open) => ({ m: m.map(key), ...(red && { red }), ...(open && { open: true }) });

/* Blame, before halving (2026-12-03: a batch of 7 took three red rounds, 59 minutes, to isolate culprits whose files
   the failed steps named outright). bin/check writes each failed step's function and arguments
   (TOOLKIT_CHECK_RERUN_FILE); a step covers a changed file when the file is in the folder its suite tests, or one of
   the few files a step reads past that (DEP, SKILLS), or is the check itself. */
const DEP = /(^|\/)(package\.json|package-lock\.json|pnpm-lock\.yaml)$|^\.github\/dependabot\.yml$/;
const SKILLS = /^(bin\/|skills\/|install\.sh$)/;
const CHECK_ITSELF = ['bin/check', 'bin/check-lib.sh', 'tools/toolkit-check/check-parallel.mjs', 'tools/shared/check-cache.mjs'];
/* Every other step covers the folders its own function in bin/check runs from (`tools/docs-site/` for s_structure),
   read from the check being run, so a step added later is mapped with no list to keep. Not the toolkit's own
   machinery (toolkit-check's scanners, shared's helpers): a step run from there reads the whole repo (every README,
   every skill), so where its code lives says nothing of what it read; it covers no folder, and a red one halves. */
const MACHINERY = ['tools/toolkit-check/', 'tools/shared/'];
export function stepHomes(src) {
  const homes = {};
  for (const m of src.matchAll(/^(s_[a-z_]+)\(\) \{\n([\s\S]*?)^\}/gm)) homes[m[1]] = [...new Set(m[2].match(/\b(?:tools|skills|plugins)\/[a-z0-9-]+\//g) || [])].filter((h) => !MACHINERY.includes(h));
  return homes;
}
export function covers(stepLine, file, { itself = true, homes = {} } = {}) {
  const [fn, t = ''] = stepLine.split('\t');
  if (itself && CHECK_ITSELF.includes(file)) return true;
  if (fn === 's_suite') {
    if (file === t) return true;
    if (/(^|\/)test-dependabot\.mjs$/.test(t)) return DEP.test(file);
    // tools/x/test-y.mjs → tools/x/; skills/x/tests/test-y.mjs → skills/x/; standards/tests/t.sh → standards/
    return file.startsWith(t.replace(/\/tests\/[^/]*$/, '/').replace(/\/[^/]*$/, '/'));
  }
  if (fn === 's_skills_install' || fn === 's_every_skill') return SKILLS.test(file);
  if (fn === 's_editor' || fn === 's_editor_sample') return file.startsWith('tools/contract-editor/');
  // (a step that says the files it reads, by path: s_reading_gate's, readsOf)
  if (homes[fn] instanceof Set) return homes[fn].has(file);
  return (homes[fn] || []).some((h) => file.startsWith(h));
}
/* The files the reading gate reads, at the base and at the batch's head, from the tree being checked
   (reading-gate.mjs --reads: the reader's code, the gate's own and the re-derive's), as a Set; null where that tree's
   gate cannot say (an older one), and its folder blames as before. A branch that touches none of them moves no reading,
   so it is never a suspect for a red s_reading_gate (report cc0e6ef0: a culprit in tools/parity/ was "accounted for by
   no one branch", and the batch halved, each half read again, about 1.5 h). */
export function readsOf(dir, base, head = 'HEAD') {
  const gate = path.join(dir, 'tools', 'component-contract', 'reading-gate.mjs');
  if (!fs.existsSync(gate)) return null;
  const r = spawnSync(process.execPath, [gate, '--reads', base, head], { cwd: dir, encoding: 'utf8', timeout: 120000 });
  return r.status === 0 ? new Set(r.stdout.split('\n').filter(Boolean)) : null;
}
/* The one root a land's check judges projects in: round-trip's reference copies frozen at their commits by the batch's
   own trial.cjs freeze (project-separation PS2), named to bin/check and every step run again after it
   (TOOLKIT_JUDGED_ROOT), so every step, its base and head sides alike, reads the same copy. Fresh for each land and
   owned by it (TOOLKIT_FREEZE_OWNER): removed once its step is done (trial.cjs release). Its line (the copies'
   commits, no label) said, and returned for the landed line; '' where it could not be frozen, said, and bin/check
   freezes its own. */
function judgeIn(dir, base) {
  delete process.env.TOOLKIT_JUDGED_ROOT; delete process.env.TOOLKIT_FREEZE_RAN_OVER;
  // (the freeze's own budget, its re-derive included, as trial.cjs owns it, given to it and a margin after: so this
  // kill never lands while its re-derive runs; past it, its whole group stopped, the reason said (PS2 re-review: 600 s
  // here against up to 2700 s there, and a kill that left a half-made copy and said "exit null"))
  const budget = createRequire(import.meta.url)('./trial.cjs').FREEZE_BUDGET_S(), limit = budget + Math.min(60, budget);
  const r = spawnSync(process.execPath, [path.join(dir, 'tools', 'shared', 'trial.cjs'), 'freeze', base], { cwd: dir, encoding: 'utf8', timeout: limit * 1000, killSignal: 'SIGKILL', detached: true, env: { ...process.env, TOOLKIT_FREEZE_BUDGET_S: String(budget), TOOLKIT_FREEZE_OWNER: String(process.pid) } });
  if (r.pid) try { process.kill(-r.pid, 'SIGKILL'); } catch { /* the group is gone */ }
  const root = (r.stdout || '').trim(), err = (r.stderr || '').trim(), line = err.split('\n').pop();
  // (a crash's own message, never node's version line it ends on: the last line that is no stack frame, caret or footer)
  const why = r.error && r.error.code === 'ETIMEDOUT' ? `its freeze ran over its ${limit} s and was stopped, with every process it started`
    : r.signal ? `its freeze was stopped (${r.signal})` : err.split('\n').filter((l) => l.trim() && !/^\s/.test(l) && !/^(Node\.js v\d|\^|[{}])/.test(l)).pop() || line;
  // (a freeze that ran over its budget is named to bin/check, which freezes no second time: it reports this as the reason)
  // (its own over-budget path too: trial.cjs exits 2 saying "ran over", its re-derive stopped, with no timeout here)
  if ((r.error && r.error.code === 'ETIMEDOUT') || (r.status === 2 && /ran over/.test(err))) process.env.TOOLKIT_FREEZE_RAN_OVER = why;
  if (r.status !== 0 || !path.isAbsolute(root)) { say(`the reference copies were not frozen (${why || `exit ${r.status}`}): ${process.env.TOOLKIT_FREEZE_RAN_OVER ? 'bin/check does not freeze again' : 'bin/check freezes its own'}`); return ''; }
  process.env.TOOLKIT_JUDGED_ROOT = root;
  say(line);
  return line;
}
/* The branches to suspect for these failed steps: null when some step covers no branch's files (unexplained: halve). */
export function blame(failed, applied, homes = {}) {
  const hit = (a, s) => a.files.some((f) => covers(s, f, { homes }));
  if (!failed.length || !failed.every((s) => applied.some((a) => hit(a, s)))) return null;
  return applied.filter((a) => failed.some((s) => hit(a, s)));
}
const STEP_MS = +process.env.TOOLKIT_LAND_STEP_MS || 1800000; // one step's ceiling, the scheduler's own
/* One recorded step run again alone, in `dir`: green or not, what it said, and its word on each library it judged or ran
   out of time on (`words`, owed.mjs). */
async function stepAgain(dir, line) {
  const st = fs.mkdtempSync(path.join(os.tmpdir(), 'land-step-')), owed = path.join(st, 'owed');
  try {
    const r = await new Promise((resolve) => {
      let late = false;
      const c = execFile('sh', [path.join(dir, 'bin', 'check'), '--step', ...line.split('\t')], { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28,
        env: { ...process.env, TOOLKIT_CHECK_STATE: path.join(st, 's'), TOOLKIT_OWED_FILE: owed, TOOLKIT_CHECK_RERUN_FILE: '', TOOLKIT_STEP_STARTED: String(Date.now() / 1000), TOOLKIT_CHECK_STEP_CEILING_MS: String(STEP_MS), CHECK_SAVING: '' } },
      (err, stdout, stderr) => { clearTimeout(timer); const cut = err ? openTitle(stdout || '') : '';
        // (one cut before its verdict is given it here, under the title it had printed, as the scheduler names it)
        resolve({ ok: !err, late, out: `${stdout || ''}${stderr || ''}${cut ? `\n${cut} FAIL (no verdict of its own)` : ''}${late ? `\n(stopped with the processes under it: it ran past ${STEP_MS / 1000} s)` : ''}` }); });
      // (no input: a step that reads it meets its end, as under the scheduler)
      c.stdin.on('error', () => {}); c.stdin.end();
      // (its whole tree, not its group: it shares the land's, so a stopped land takes its steps with it)
      const timer = setTimeout(() => { late = true; for (const { pid } of treeOf(c.pid)) try { process.kill(pid, 'SIGKILL'); } catch { /* gone */ }
        // (a helper whose parent has exited is under it no more, yet holds its output open: not waited for)
        c.stdout.destroy(); c.stderr.destroy(); }, STEP_MS);
    });
    return { ...r, words: wordsIn(owed) };
  } finally { fs.rmSync(st, { recursive: true, force: true }); }
}
// (a frozen copy's path is another at every land, and no part of the name)
/* The checks the closing summary of a bin/check run names, in the words it prints: one name for a check, whichever run
   turned a land red (work-metrics.mjs counts by it). The last summary: a step's detail may quote another's. Its list ends
   at the first line of another kind (what was skipped or warned of is listed after it), and a killed step's own output,
   indented, is no name; the step itself takes the title check-parallel.mjs quotes, or titleOf's where it printed none. */
export const summaryNames = (out) => { const l = String(out || '').split('\n'), at = l.findLastIndex((x) => /^== \d+ FAILED/.test(x)); if (at < 0) return []; const rest = l.slice(at + 1), end = rest.findIndex((x) => !/^ {2}- /.test(x)); return rest.slice(0, end < 0 ? undefined : end).map((x) => x.slice(4)).filter((x) => /^\S/.test(x)).map((x) => { const cut = /^step \d+ \((.+?)\)(?: "(.+)")? (?:killed|ended)\b/.exec(x); return cut ? cut[2] || titleOf(cut[1].split(' ').join('\t'), '') : x; }); };
const stepName = (line) => line.split('\t').slice(1).filter((f) => !/\/(?:frozen|run)-\d+-/.test(f)).join(' ') || line.split('\t')[0];
/* A step's re-run output as a land says it: its last 30 lines, indented, never none (a red always prints its reason). */
export const againTail = (out) => (String(out || '').trimEnd().split('\n').filter((l) => l.trim()).slice(-30).map((l) => `  ${l}`).join('\n') || '  (it printed nothing)');
function setGroups(main, g) { if (g.length) writeJSON(splitFile(main), g); else fs.rmSync(splitFile(main), { force: true }); }

/* Why a branch's own messages refuse it, or null: only the commits a land would replay (fresh: new to main by content),
   so an old commit main already holds under another sha never refuses it (review, 2026-12-05); where fresh cannot be
   read, the whole range from `base`, as messagesWhy reads it. */
export const ownMessagesWhy = (main, base, sha) => {
  const c = base ? fresh(main, sha) : null;
  return c ? (c.length ? messagesIn(main, ['--no-walk', ...c]) : null) : messagesWhy(main, base, sha);
};
/* Why a land from `base` (origin/main, '' where it does not resolve) to `checked` is refused for its messages, or null:
   with no base there is no range to read, which is a refusal, never an empty range read clean. */
export const messagesWhy = (dir, base, checked) => (base ? messagesIn(dir, `${base}..${checked}`) : 'origin/main does not resolve, so the messages this land would push cannot be read (for project names and trailers): fetch it, then land again');
/* What a range's commit messages say that no file check reads (tools/toolkit-check/messages-check.sh: a project
   named, a trailer git does not read): null where nothing, else why the range is refused, a scan that could not run
   included. */
export function messagesIn(dir, range) {
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'toolkit-check', 'messages-check.sh');
  // (what a land pushes is never a mere save, whatever the shell it runs in says: CHECK_SAVING is a branch's own)
  const r = spawnSync('sh', [script, ...[].concat(range)], { cwd: dir, encoding: 'utf8', env: { ...process.env, CHECK_SAVING: '' } });
  if (r.status === 0) { if ((r.stderr || '').trim()) process.stderr.write(`${r.stderr.trim()}\n`); return null; } // a warning
  if (r.status === 1) return `${r.stdout.trim()}\n(then land again)`;
  return `the commit messages could not be read: ${String(r.stderr || (r.error && r.error.message) || (r.signal && `the scan was ended by ${r.signal}`) || r.status).trim()}`;
}

/* One step, under the lock: one replay, at most one check, at most one push; then the lock is let go, so a queued land
   or measure is never held behind a whole batch's history. Returns this bin/land's outcome once it is settled, else null. */
// when the step under the lock now began (a land's held time runs from it), and whether that step ran the full check
let heldSince = null, stepChecked = false;
async function step(main, me, state) {
  heldSince = Date.now(); stepChecked = false;
  const dir = integration(main);
  sweep(main);
  tryGit(main, 'fetch', '-q', 'origin');
  const done = settled(main, me, state);
  if (done) return done;
  // (a branch queued --after a commit not on origin/main yet waits; one whose commit rides in this batch comes along,
  // after it, so the landing that carries the commit lands it too, at the commit it was queued at: holdsIn)
  const all = queued(main), q = all.filter((x) => afterMet(main, x.after, x.at));
  // a group's member follows its branch to the commit it is queued at now (2026-12-03: ai-copilot, queued again with
  // its fix, sat in no group behind every half of an older split); a branch off the queue leaves its group
  const g = (readJSON(splitFile(main)) || []).filter((x) => Array.isArray(x?.m))
    .map((x) => ({ ...x, m: x.m.map((e) => q.find((y) => y.branch === e.branch)).filter(Boolean).map(key) })).filter((x) => x.m.length);
  // a branch queued since the split rides with an open first group, rather than waiting for every group to clear
  const grouped = new Set(g.flatMap((x) => x.m.map((e) => e.branch)));
  // (riders join only a batch no split has narrowed: a red batch with a rider splits into groups that check the carrier
  // alone, and the rider lands once its carrier is on main; joined to every group, the two re-checked red for ever)
  const batch = g.length ? q.filter((y) => g[0].m.some((e) => e.branch === y.branch) || (g[0].open && !grouped.has(y.branch))) : holdsIn(main, q, all.filter((x) => !q.includes(x)));
  // (this run's own branch held back, its commit neither on main nor in this batch: left queued, said by land())
  if (!batch.some((y) => y.branch === me.branch) && !q.some((y) => y.branch === me.branch) && readJSON(qfile(main, me.branch))) return 'held';
  for (const x of batch) if (x.after) stopTrain(main, x.branch); // (held till now, its own run perhaps gone)
  const rest = g.slice(1);
  const base = tryGit(dir, 'rev-parse', 'origin/main').out;
  const { applied, conflicted } = replay(dir, 'origin/main', batch);
  for (const c of conflicted) { say(c.gone ? `${c.branch}: commit ${c.sha.slice(0, 8)} no longer exists: dropped` : `${c.branch} does not apply on main (${c.files.join(', ') || 'conflict'}): land replays each commit, so a merge of main does not settle it; rebase it on origin/main, or squash it to one commit there (git commit-tree HEAD^{tree} -p origin/main, its trailers kept), then land again`); unqueue(main, c, 'conflict'); }
  if (conflicted.length) { setGroups(main, g); return null; } // the rest of its group is tried next, without it
  if (!applied.length) return settled(main, me) || 'landed';
  // again, now the batch is in the tree: a branch that changes a lockfile is checked against its own packages (linked
  // before the replay alone, its suites ran on main's and failed on every package it adds, 2026-12-23)
  const linked = link(main, dir), bare = unserved(linked);
  for (const l of linked) say(l);
  // (a batch: one each, so only the branch whose packages do not install is refused and the rest still land)
  if (bare.length && applied.length > 1) { setGroups(main, [...applied.map((a) => group([a])), ...rest]); say('packages missing: landing one at a time'); return null; }
  if (bare.length) { say(`${applied[0].branch}: not checked, for want of packages (above): run bin/land again once they install`); unqueue(main, applied[0], 'refused'); setGroups(main, rest); return null; }
  const tree = git(dir, 'rev-parse', 'HEAD^{tree}'), checked = git(dir, 'rev-parse', 'HEAD');
  // a single branch is always checked: an inferred red that rests on a flake must never be blamed on one branch, and
  // then refused at that commit
  const known = applied.length > 1 && g.length && g[0].red === tree;
  if (known) say(`${applied.map((a) => a.branch).join(', ')}: the same tree as the red batch before it: red, not checked again`);
  // the messages it would push name no project: bin/check's cached green is keyed by the tree, and a message is not in it.
  // Read per branch, so a refusal falls on the branch that carries it and the rest go on, never a batch red unblamed and
  // halved (2026-12-04: four halvings, ~13 min each, for one trailer)
  const refused = applied.map((a) => ({ a, why: ownMessagesWhy(main, base, a.sha) })).filter((x) => x.why);
  if (refused.length) {
    for (const { a, why } of refused) { say(`${a.branch}: ${why}`); unqueue(main, a, 'refused'); }
    setGroups(main, g); // the rest of its group is tried next, without them
    return null;
  }
  // the failed steps, as bin/check records them, for running again and for blame
  const rec = fs.mkdtempSync(path.join(os.tmpdir(), 'land-failed-')), got = {};
  let code, failed = [], load = null, judgedLine = '';
  try {
    if (known) code = 1;
    else if (!applied.some((a) => a.commits)) code = 0;
    else {
      process.env.TOOLKIT_CHECK_RERUN_FILE = path.join(rec, 'steps');
      // four workers, not bin/check's two: the land's check is the one every session waits on (2026-12-03, this
      // machine's 10 cores: one full check at four took 768 s, against 15 to 25 minutes at two that day, nothing red from load)
      load = loadNote();
      if (load) say(`measuring on a swamped machine: ${load}`);
      await readingsKept(dir);
      judgedLine = judgeIn(dir, base);
      stepChecked = true;
      try { code = await check(dir, ['--no-fix', '--workers=4'], got); } finally { delete process.env.TOOLKIT_CHECK_RERUN_FILE; }
      try { failed = fs.readFileSync(path.join(rec, 'steps'), 'utf8').split('\n').filter(Boolean); } catch { failed = []; }
    }
  } finally { fs.rmSync(rec, { recursive: true, force: true }); }
  // every failed step recorded (its count is the summary's), each run again alone once: all green now is a flake, never
  // a red pinned on a branch at that commit for good (2026-12-03: two single branches red on steps their files never
  // reach, then passing). A run whose failures are not all recorded (the messages, the cache) is taken as it is.
  // (the summary's own count: the last such line, a step's detail may quote another)
  const count = +([...(got.tail || '').matchAll(/^== (\d+) FAILED/gm)].pop() || [])[1] || 0;
  // only a step no branch in the batch touches can be a flake: one a branch touches (its new test, now timing-bound)
  // stays red and goes to blame, however it runs alone
  let called = [], homes = {}; try { homes = stepHomes(fs.readFileSync(path.join(dir, 'bin', 'check'), 'utf8')); } catch { /* none: suites and the named steps only */ }
  if (failed.some((l) => l.split('\t')[0] === 's_reading_gate')) {
    const reads = readsOf(dir, base);
    if (reads) homes.s_reading_gate = reads; else say('the reading gate could not say which files it reads (reading-gate.mjs --reads): its red is blamed by its folder');
  }
  const reach = (l) => blame([l], applied, homes) !== null;
  const recorded = failed.length === count;
  if (code !== 0 && failed.length && recorded && !failed.some(reach)) {
    // (a step still red run again says why, its re-run's own last lines: the full run's detail may be a kill's or cut)
    const again = []; for (const l of failed) again.push({ l, r: await stepAgain(dir, l) });
    got.owed = heardAgain(got.owed || [], again.flatMap((x) => x.r.words));
    const still = again.filter((x) => !x.r.ok).map((x) => x.l);
    called = again.filter((x) => !x.r.ok).map((x) => titleOf(x.l, x.r.out)); // (one its re-run cleared turned nothing red)
    for (const { l, r } of again.filter((x) => !x.r.ok)) say(`${stepName(l)}, run again alone, still red:\n${againTail(r.out)}`);
    if (!still.length) { const line = `${applied.map((a) => a.branch).join(', ')}: ${failed.map(stepName).join(', ')} failed, then passed run again alone, and no branch here touches ${failed.length === 1 ? 'it' : 'them'}: a flake, landed past it`; say(line); got.cleared?.(`bin/check: green, by bin/land\n${line}`); code = 0; }
    else failed = still;
  }
  // a summary counting failures not recorded (a scheduler that died, a step said twice): no partial blame, halves
  const shown = [...new Set(failed)];
  if (!recorded) failed = [];
  if (code !== 0) {
    if (load) say(`this red was measured on a swamped machine (${load}): read its failures as load before blaming a branch`);
    if (applied.length === 1) { say(`${applied[0].branch} is red on main: fix it, then land again`); const names = called.length ? called : summaryNames(got.tail); unqueue(main, applied[0], 'red', [], names.length ? names : shown.map((l) => titleOf(l, ''))); setGroups(main, rest); return null; }
    const sus = blame(failed, applied, homes);
    if (sus && sus.length && sus.length < applied.length) {
      const clean = applied.filter((a) => !sus.includes(a));
      say(`the batch of ${applied.length} is red on ${failed.map(stepName).join(', ')}, which only ${sus.map((a) => a.branch).join(', ')} touch${sus.length === 1 ? 'es' : ''}: ${sus.length === 1 ? 'it' : 'each'} alone, the other ${clean.length} together`);
      setGroups(main, [group(clean, null, true), ...sus.map((a) => group([a])), ...rest]);
      return null;
    }
    const h = Math.ceil(applied.length / 2);
    say(`the batch of ${applied.length} is red${shown.length ? ` on ${shown.map(stepName).join(', ')}, ${recorded ? 'which no one branch accounts for' : 'not every failure recorded'}` : ''}: trying it in halves of ${h} and ${applied.length - h}`);
    setGroups(main, [group(applied.slice(0, h), null, true), group(applied.slice(h), tree), ...rest]);
    return null;
  }
  // what is pushed is the tree that was checked, or nothing: a second lander in this worktree moves it under the check
  const sha = git(dir, 'rev-parse', 'HEAD');
  if (sha !== checked || lockLost()) {
    say(lockLost() ? 'the measuring lock was lost during the check: not pushed; again' : 'the integration worktree changed during the check: checking again');
    if (++state.moved >= 4) { say('the integration worktree kept changing: run bin/land again'); return 'busy'; }
    return null;
  }
  const push = tryGit(dir, 'push', '-q', 'origin', `${checked}:refs/heads/main`);
  if (!push.ok) {
    // only a main that moved is worth another attempt; a push refused with main where it was (a hook: a commit naming
    // a project) is said whole and fails each branch, never four "main moved" retries that hide the reason (2026-11-21)
    // (a fetch that fails cannot say main is unmoved: tried again, as before)
    if (!tryGit(dir, 'fetch', '-q', 'origin').ok || tryGit(dir, 'rev-parse', 'origin/main').out !== base) {
      say(`main moved during the check, or could not be asked (${push.out.split('\n').pop()}): again`);
      if (++state.moved >= 4) { say('main kept moving through four attempts: run bin/land again'); return 'busy'; }
      return null;
    }
    say(`the push was refused, main where it was:\n${push.out.split('\n').map((l) => `  ${l}`).join('\n')}`);
    // a batch: one each, so the refusal falls on the branch that carries it and the rest still land
    if (applied.length > 1) { setGroups(main, [...applied.map((a) => group([a])), ...rest]); say('landing one at a time'); return null; }
    say(`${applied[0].branch}: not landed (the push was refused, above): fix it, then land again`); unqueue(main, applied[0], 'refused');
    setGroups(main, rest);
    return null;
  }
  // what its check had no time to judge is owed from here on, and what it judged at last is owed no more: only now, since
  // a land that pushes nothing owes nothing. A record that cannot be read or written is said; the land stands.
  try { for (const l of settleOwed(main, got.owed || [])) say(l); } catch (e) { say(`what this land had no time to judge was not recorded: ${e.message.split('\n')[0]}`); }
  // the tip this land checked whole, tagged on origin (`green/<UTC time>`), the only commits a project may pin (pin.mjs,
  // PS4): a batch's earlier commits reach main unchecked alone. A tag refused is said; the land stands.
  const tag = greenTag(), tagged = tryGit(dir, 'push', '-q', 'origin', `${checked}:refs/tags/${tag}`);
  if (!tagged.ok) say(`${tag} not pushed (${tagged.out.split('\n').pop()}): projects cannot pin ${checked.slice(0, 10)} until it is (git push origin ${checked}:refs/tags/${tag})`);
  // the main checkout first: a project's own builds, run after its contracts are re-derived, call the toolkit there (its
  // snapshot.config.json `toolkit`), so it holds the landed code, and that code's packages, before they do (report 4e500279)
  tryGit(main, 'fetch', '-q', 'origin');
  if (tryGit(main, 'symbolic-ref', '-q', 'HEAD').out === 'refs/heads/main') {
    const ff = tryGit(main, 'merge', '-q', '--ff-only', 'origin/main');
    if (!ff.ok) say(`the main checkout stays where it was (${ff.out.split('\n')[0]}); main itself is landed. Until it is pulled, project writes from it are refused (shared/trial.cjs), the router's included: git pull --ff-only there`);
    // every worktree on the new main links to main's packages, so they follow its lockfiles
    else for (const l of installMoved(main)) say(l);
  }
  // the projects' contracts this landing's derive rewrites, now that it is main, before any waiter is told it landed:
  // the lines go in each landed branch's outcome, so its own bin/land says them too (a crash is said, never a failed landing)
  let said = [];
  try { said = await rederive(dir, base, sha); } catch (e) { said = [`contracts not re-derived: ${e.message.split('\n')[0]}`]; say(said[0]); }
  if (applied.some((a) => same(a, me))) state.said = true;
  for (const a of applied) {
    unqueue(main, a, 'landed', said);
    say(`landed ${a.branch} (${a.commits} commit${a.commits === 1 ? '' : 's'}) at ${sha.slice(0, 8)}${judgedLine ? `, ${judgedLine}` : ''}`);
    const wt = worktreeOf(main, a.branch);
    // a branch not moved since it was queued now is main; one committed on since keeps its work for the next landing
    if (wt && tryGit(wt, 'rev-parse', 'HEAD').out === a.sha) {
      const r = tryGit(wt, 'reset', '-q', '--keep', sha);
      if (!r.ok) say(`${a.branch}: left where it was (${r.out.split('\n')[0]})`);
    }
  }
  setGroups(main, rest);
  // the files the dashboards run from have just moved: restarted now, under the lock, so the next queued land's check
  // never meets services this landing left stale (2026-11-28: a land queued before another landed was failed by the
  // dashboards that landing changed, healed only before queuing)
  const healed = await healServices(main);
  if (healed) say(healed);
  // a green land that leaves the queue empty starts the measure (bin/train measure: each library its land made due), in
  // the background, so this land never waits on it; one still queued starts it at its own land (report 30d8e619)
  if (!queued(main).length) trainMeasure(main);
  return null;
}
/* (`stopped`: only the measures a queued branch stopped and nothing started since, said by none where there is none) */
function trainMeasure(main, stopped = false) {
  const train = trainOf(main), env = { ...process.env }; delete env.TOOLKIT_LOCK_HELD;
  try { spawn(process.execPath, [train, 'measure', ...(stopped ? ['--stopped'] : [])], { cwd: main, detached: true, stdio: 'ignore', env }).unref(); if (!stopped) say('the queue is empty: bin/train measure asked, which starts what is due (bin/train status)'); } catch (e) { say(`bin/train measure not started: ${e.message}`); }
}
/* bin/train stop <branch>, as the branch queues, or once its --after is met: the train's own measures still running are stopped where it changes a
   file the reading gate reads (they would read main as it was, holding the lock slots this land waits on: report
   ef6a1d15), said here; train keeps which, and an end of the queue starts them again. */
function stopTrain(main, branch) {
  const train = trainOf(main);
  if (!fs.existsSync(train)) return;
  const r = spawnSync(process.execPath, [train, 'stop', branch], { cwd: main, encoding: 'utf8', timeout: 180000 });
  const out = `${r.stdout || ''}${r.stderr || ''}`.trimEnd();
  if (out) console.log(out);
}

/* bin/check --quick --no-fix on a commit merged with origin/main (a step fixed on main since it branched does not refuse
   it), through check-cache (a tree checked before answers at once): its exit code, its output, and the steps its closing
   summary names as failed. A commit that does not merge is refused here, as the replay would. */
/* The steps only the full check runs that need no browser and no folder kept to the lock's holder, and are no suite: each
   project's stored contracts, the offline drawing, the phase record. Read off bin/check's own list, so a new one comes in
   by itself, and judged over reference copies frozen for this alone (ownSuites removes them), save the
   phase record, which reads the live ones as it does in the full check; a change of documents alone
   moves none of them (reports abca0e37, 127efed0: they were said 25 minutes into the full check, the lock held). */
const early = (l) => { const [tag, fn] = l.split('\t'); return /(?:^|,)(?:project|home):/.test(tag) && !/chrome|lockdir/.test(tag) && fn !== 's_suite'; };
const listOf = (dir) => spawnSync('sh', [path.join(dir, 'bin', 'check'), '--list'], { cwd: dir, encoding: 'utf8' });
// (such a step named as the check prints it: its arguments hold the frozen folder's path, another at every land; one stopped before it printed, as bin/check's s_suite would have)
export const titleOf = (s, out) => /^\s*(\S.*?)\s+FAIL\b/m.exec(out)?.[1] || stepName(s).replace(/^(bin|tools|skills|plugins|standards)\//, '').replace('/tests/', '/');
function earlySteps(dir, onto, files, listed) {
  if (files.every((f) => f.endsWith('.md')) || !listed.split('\n').some(early)) return [];
  if (!judgeIn(dir, onto)) return []; // (said there; the full check judges them)
  const l = listOf(dir);
  if (l.status === 0) return l.stdout.split('\n').filter(early).map((s) => s.slice(s.indexOf('\t') + 1));
  say('the project steps were not run before the queue: bin/check --list failed over the frozen copies; the full check runs them');
  return [];
}
/* The frozen root is one judging's: never left to a later step or an in-process caller's own bin/check, and removed, with
   any a freeze stopped past its budget left. */
function unfreeze() {
  delete process.env.TOOLKIT_JUDGED_ROOT; delete process.env.TOOLKIT_FREEZE_RAN_OVER;
  try { createRequire(import.meta.url)('./trial.cjs').release(process.pid); } catch (e) { say(`a frozen folder could not be removed (${e.message.split('\n')[0]}): the next freeze's sweep takes it, the lock is released as ever`); }
}
/* After a green --quick, the branch's own suites: those under the folders it changes, untagged (no browser, home or
   project: they share nothing with a check under the lock or each other), at most OWN, outside the lock.
   A red one is told now, never after a batch's full check (2026-12-03: every red batch that day came from a suite
   --quick skips). Then the untagged suites that read a changed file from anywhere else (dependents.mjs), the nearest
   first and the shortest among them, as many as fit in DEPENDENT_MS by the time each last took (bin/check's durations);
   a doc's readers are not looked for (--quick reads the docs), and how many are left to the full check is said (report 96bd66ee: a reader's reds were found 30 minutes into it).
   Null when all pass; else the refusal, shaped as quickCheck's. A change to the check itself covers
   every suite, so it is not read as covering them here. */
const OWN = process.env.TOOLKIT_LAND_OWN_SUITES ? +process.env.TOOLKIT_LAND_OWN_SUITES : 6;
const DEPENDENT_MS = process.env.TOOLKIT_LAND_DEPENDENT_MS ? +process.env.TOOLKIT_LAND_DEPENDENT_MS : 120000;
const AT_ONCE = 4; // (chosen 2026-12-22: a share of the cores, as a check under the lock is running beside them)
const UNTIMED_MS = 10000; // (what a suite no check has timed yet counts for)
async function ownSuites(dir, onto) {
  // (a moved file by both its paths: a reader may still name the old one)
  const files = tryGit(dir, 'diff', '--name-only', '--no-renames', onto, 'HEAD').out.split('\n').filter(Boolean);
  const listed = listOf(dir);
  if (listed.status !== 0) { say(`the branch's own suites were not run: bin/check --list failed (${String(listed.stderr || listed.status).trim().split('\n').pop()})`); return null; }
  // the suites it changes, then those named for a file it changes (test-land for land.mjs), then the rest of its folders
  const rank = (s) => { const t = s.split('\t')[1]; return files.includes(t) ? 0 : files.some((f) => path.basename(t).replace(/^test-/, '').replace(/\.[^.]+$/, '') === path.basename(f).replace(/\.[^.]+$/, '')) ? 1 : 2; };
  // (a suite --quick ran already, one of bin/check's QUICK_SUITES, is not run twice)
  const ran = ((/^QUICK_SUITES="([^"]+)"/m.exec(fs.readFileSync(path.join(dir, 'bin', 'check'), 'utf8')) || [])[1] || '').split(' ');
  const all = listed.stdout.split('\n').filter((l) => l.startsWith('-\ts_suite\t') && !ran.includes(l.split('\t')[2])).map((l) => l.slice(2));
  const mine = all.filter((s) => files.some((f) => covers(s, f, { itself: false }))).sort((a, b) => rank(a) - rank(b)).slice(0, OWN);
  const far = dependents(dir, files.filter((f) => !f.endsWith('.md'))), last = readJSON(path.join(git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'check-durations.json')) || {};
  const at = (s) => far.get(s.split('\t')[1]), ms = (s) => last[s] ?? UNTIMED_MS;
  const reading = all.filter((s) => at(s) && !mine.includes(s)).sort((a, b) => at(a) - at(b) || ms(a) - ms(b));
  let left = DEPENDENT_MS;
  const near = reading.filter((s) => ms(s) <= left && ((left -= ms(s)), true));
  if (reading.length) say(`${near.length} of the ${reading.length} other suites that read a changed file run now, nearest first; the full check runs the rest`);
  // (a few at once: they share nothing; bin/check declares each untagged. The project steps one after another, as some share a project)
  const steps = earlySteps(dir, onto, files, listed.stdout), suites = [...mine, ...near, ...steps], got = [], own = suites.length - steps.length;
  let next = 0;
  await Promise.all([...Array.from({ length: AT_ONCE }, async () => { while (next < own) { const i = next++; got[i] = await stepAgain(dir, suites[i]); } }),
    (async () => { for (let i = own; i < suites.length; i++) got[i] = await stepAgain(dir, suites[i]); })()]);
  // (a red one run once more alone: with others beside it, a tight wait can miss on load)
  const red = [];
  for (const [i, s] of suites.entries()) if (got[i].late) red.push({ s, ...got[i] }); else if (!got[i].ok) { const again = await stepAgain(dir, s); if (again.ok) say(`${titleOf(s, got[i].out)} was red beside the others and green alone: taken as green`); else red.push({ s, ...again }); }
  if (!red.length) return null;
  return { code: 1, out: red.map((r) => r.out.trimEnd()).join('\n'), failed: red.map((r) => titleOf(r.s, r.out)) };
}

/* The reading gate's outside readings kept before the lock, on the merged tree `dir`, where it moves a file the gate reads
   (readsOf) since `onto`: { done, stop }, `done` its exit code (null where none ran), `stop()` ends it and every
   reading it started, resolved once its group is gone. It runs as a measure under the measuring lock (lock.mjs --run: a
   measuring slot, niced, slot 0 only while no check or land waits for it). The land never waits on it: it is stopped as
   the land goes to take the lock (settleWarm) and on a red quick check. Its cache is per library, so a warm cut short
   leaves the libraries it finished kept, and the gate under the lock reads only the rest. */
const LOCK = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lock.mjs');
export function warmOutside(dir, onto) {
  const none = { idle: true, done: Promise.resolve(null), stop: async () => {} };
  // (one measuring slot: the warm could only hold the slot the land waits for, so there is none)
  if (slots() < 2) return none;
  const reads = readsOf(dir, onto);
  if (!reads) return none;
  const files = tryGit(dir, 'diff', '--name-only', onto, 'HEAD').out.split('\n').filter(Boolean);
  if (!files.some((f) => reads.has(f))) return none;
  // (its temp folders under one the land owns and removes once the warm is gone: a SIGKILLed warm leaks none; never
  // TOOLKIT_LOCK_HELD, a land inside a holder's, so it takes a slot of its own as land.mjs's measure does)
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'land-warm-')));
  const env = { ...process.env, TOOLKIT_LOCK_SPARE: '1', TMPDIR: tmp }; delete env.TOOLKIT_LOCK_HELD;
  // (its own process group, so a stop ends the lock's holder and the readings under it alike)
  const c = spawn(process.execPath, [LOCK, '--run', 'reading-gate --warm (land, before the lock)', '--', process.execPath, path.join(dir, 'tools', 'component-contract', 'reading-gate.mjs'), '--warm'], { cwd: dir, stdio: 'ignore', detached: true, env });
  const done = new Promise((resolve) => { c.on('error', () => resolve(null)); c.on('close', (code) => resolve(code)); });
  // (every group in its process tree, each reading in one of its own: walked down from its pid, and kept, since a group
  // orphaned by its parent's end is no longer under it)
  const groups = new Set([c.pid]);
  const walk = () => { for (const g of groupsUnder(c.pid)) groups.add(g); };
  const signal = (sig) => { for (const g of groups) try { process.kill(-g, sig); } catch { /* gone */ } };
  const alive = () => [...groups].some((g) => { try { process.kill(-g, 0); return true; } catch { return false; } });
  // (a land that exits past its finally: the warm's tree killed and its folder removed, synchronously)
  const ended = endsWithLand(() => { walk(); signal('SIGKILL'); fs.rmSync(tmp, { recursive: true, force: true }); });
  // (SIGTERM to every group in its tree: lock.mjs, the gate under it and each reading; all gone, or SIGKILL after STOP_MS;
  // then its folder removed)
  let stopped = null;
  const stop = () => (stopped ||= (async () => {
    walk(); signal('SIGTERM');
    for (const t0 = Date.now(); alive() && Date.now() - t0 < STOP_MS;) await new Promise((r) => setTimeout(r, 50));
    if (alive()) { walk(); signal('SIGKILL'); }
    for (const t0 = Date.now(); alive() && Date.now() - t0 < STOP_MS;) await new Promise((r) => setTimeout(r, 50));
    ended(); fs.rmSync(tmp, { recursive: true, force: true });
  })());
  return { done, stop };
}
/* What must not outlive the land: `end` is called as this process exits, a signal's end included (a signal alone ends
   Node with no 'exit'), the last begun first; → what lets it go once it has ended by itself. The exit waits a tick, so a
   wait for the lock is recorded first (lock.mjs hold). */
const living = new Set(), endLiving = () => { for (const end of [...living].reverse()) end(); };
const bySignal = (sig) => process.nextTick(() => process.exit(128 + os.constants.signals[sig]));
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP'];
function endsWithLand(end) {
  if (!living.size) { process.on('exit', endLiving); for (const sig of SIGNALS) process.on(sig, bySignal); }
  living.add(end);
  return () => { if (living.delete(end) && !living.size) { process.off('exit', endLiving); for (const sig of SIGNALS) process.off(sig, bySignal); } };
}
/* A command in a process group of its own, awaited, killed past `timeout` or with the land, all it started with it:
   { status, stdout, stderr, over }, `over` where it ran past it. */
const runBeside = (file, args, { env = process.env, timeout }) => new Promise((resolve) => {
  const c = spawn(file, args, { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '', over = false;
  const kill = () => { for (const g of new Set([c.pid, ...groupsUnder(c.pid)])) try { process.kill(-g, 'SIGKILL'); } catch { /* the group is gone */ } };
  const timer = setTimeout(() => { over = true; kill(); c.stdout.destroy(); c.stderr.destroy(); }, timeout), ended = endsWithLand(kill);
  const end = (r) => { clearTimeout(timer); ended(); resolve({ stdout, stderr, over, ...r }); };
  c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
  c.stdout.on('data', (d) => { stdout += d; }); c.stderr.on('data', (d) => { stderr += d; });
  c.on('error', (e) => end({ status: null, stderr: e.message }));
  c.on('close', (status) => end({ status }));
});
/* `pid` and every process under it, each { pid, group }, one ps read. */
function treeOf(pid) {
  let rows;
  try { rows = execFileSync('ps', ['-axo', 'pid=,ppid=,pgid='], { encoding: 'utf8' }).trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number)); } catch { return []; }
  const kids = new Map(), pgid = new Map();
  for (const [p, pp, g] of rows) { pgid.set(p, g); if (!kids.has(pp)) kids.set(pp, []); kids.get(pp).push(p); }
  const out = [];
  for (const todo = [pid]; todo.length;) { const p = todo.pop(); if (pgid.has(p)) out.push({ pid: p, group: pgid.get(p) }); todo.push(...(kids.get(p) || [])); }
  return out;
}
/* As the land goes to take the lock: the warm is stopped, never waited on, and the merged tree it read removed; the
   gate hits the libraries it finished and reads the rest. */
let pendingWarm = null;
export async function settleWarm(q = pendingWarm) {
  if (q === pendingWarm) pendingWarm = null;
  if (!q || !q.warm) return;
  const { warm, remove } = q; q.warm = null;
  try { await warm.stop(); } finally { remove(); }
}

async function quickCheck(main, sha) {
  tryGit(main, 'fetch', '-q', 'origin');
  const onto = git(main, 'rev-parse', 'origin/main'), t = temp(main, onto);
  let kept = false, warm = null;
  try {
    const m = tryGit(t.dir, '-c', 'user.name=bin-land', '-c', 'user.email=bin-land@localhost', 'merge', '-q', '--no-edit', sha);
    if (!m.ok) {
      const files = tryGit(t.dir, 'diff', '--name-only', '--diff-filter=U').out.split('\n').filter(Boolean);
      // a merge refused for another reason (unrelated histories) says that reason, never "conflict"
      return files.length ? { code: 1, conflict: files } : { code: 1, out: m.out, failed: [`merging with origin/main: ${m.out.split('\n')[0]}`] };
    }
    // (its own packages, now its lockfiles are in the tree: temp() linked main's)
    const bare = unserved(link(main, t.dir));
    if (bare.length) return { code: 1, out: bare.join('\n'), failed: bare };
    // (beside it, where the batch moves a file the reading gate reads (--reads), the outside libraries read on this merged
    // tree before the lock (reading-gate.mjs --warm, which never refuses): under the lock the gate reuses a reading only
    // where every input is the same, report 48ec009a: atlassian 1475 s, carbon 941 s, material3 760 s held the lock)
    warm = warmOutside(t.dir, onto);
    await readingsKept(t.dir);
    const quick = await new Promise((resolve) => {
      let out = '';
      const c = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-cache.mjs'), t.dir, '--quick', '--no-fix'], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TOOLKIT_CHECK_NO_EVENT: '1' } }); // (its red is the land's, which records it once)
      c.stdout.setEncoding('utf8'); c.stderr.setEncoding('utf8');
      c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; for (const l of d.split('\n')) if (l.startsWith('measuring lock: ')) say(l); }); // (its wait for the lock is told as it waits, else a land looks hung)
      c.on('error', (e) => resolve({ code: 1, out: String(e.message), failed: [] }));
      c.on('close', (code) => {
        resolve({ code: code ?? 1, out, failed: summaryNames(out) });
      });
    });
    // (a red is said at once, the warm stopped: no reading is owed a batch that will not queue)
    const r = quick.code !== 0 ? quick : await ownSuites(t.dir, onto).finally(unfreeze) || quick;
    if (r.code !== 0) return r;
    // (green: queued at once, the warm left running on its tree, stopped as the land goes to take the lock: settleWarm)
    if (warm.idle) return r;
    kept = true;
    pendingWarm = { warm, remove: () => t.remove() };
    return r;
  } finally {
    // (a red, or a throw past the warm's start (ownSuites): the warm stopped before its tree goes)
    if (!kept) { try { await warm?.stop(); } finally { t.remove(); } }
  }
}

/* After the push, the projects' contracts the landed derive rewrites, so the derive and what it makes move as one step:
   a project's files change only as the toolkit's output (toolkit-standard §D 2), and the land's check lets through
   exactly these, "re-derived at land" (snapshot/check-specs.cjs againstBase, whose kept reading of a store its check
   read this reuses). From the landed tree, over every registered store at once, each where its layout keeps it
   (projects.cjs stores), and every public root's under that root (projects.cjs roots --public: round-trip's outside
   libraries, whose repo has no remote, so their commit stays local, said): the folders it lists, and only those, are
   written (component-contract/write.cjs --only). All of it happens in a temporary worktree of the project's repo
   (worktree.mjs temp), at its remote's default branch just fetched, or its own main where it has no remote: what a
   person has open, saves or switches meanwhile is never read, committed or put back. There what the project builds from
   its library (`after.library` in its snapshot.config.json) is built again, on a copy of its installed packages, and
   the tracked files changed are committed, "Contracts re-derived after <subject of the last commit that moved a file
   derive reads>", with a Toolkit: trailer naming those files and those its hooks want (`commitTrailers`), and pushed by
   sha to that branch, never forced, never prompting. The checkout that has the branch out then follows by git's own
   fast-forward, or the command that settles it is said. A build, commit or push that fails has changed nothing outside
   the worktree, and is said with the command to run by hand; a worktree a killed land left is swept (sweepTemp).
   A project whose own branch holds commits its remote does not is said, nothing pushed over them.
   A store the branch does not hold is said, never written; a contract neither derive made is said on its own and left.
   A landing that moves no file the derive reads (check-specs.cjs --inputs) asks no project; every land says a re-derive
   commit still unpushed on a project's own branch, and leaves its push to the person.
   All of it, over every project, has one bound (after-steps.cjs stepsMs): past it the ones left are named in one line.
   Every line said is returned, for the outcome a waiter reads. Best effort: said, never a failed landing.
   2026-12-01: projects re-derived by hand and pushed ahead of their land turned every other session's land red.
   2026-12-24: written in the checkout itself, a save made during a build could be committed, or put back over. */
const RE_DERIVED = 'Contracts re-derived after ';
const pushMs = () => +process.env.TOOLKIT_LAND_PUSH_MS || 120000; // one push's limit: chosen 2026-12-24 (TOOLKIT_LAND_PUSH_MS: the tests')
async function rederive(dir, base, sha) {
  const trees = [];
  try { return await rederiveIn(trees, dir, base, sha); } finally { for (const t of trees) t.remove(); }
}
async function rederiveIn(made, dir, base, sha) {
  const req = createRequire(import.meta.url), { configAbove, pinAbove, pinOf } = req('./toolkit-pin.cjs'), { expand, HOME } = req('../snapshot/projects.cjs');
  const said = [], tell = (l) => { said.push(l); say(l); };
  // (what is left of that bound caps each reading, fetch, build and push)
  const { runSteps, stepsMs } = req('../snapshot/after-steps.cjs'), bound = stepsMs(), until = Date.now() + bound;
  const within = (ms) => Math.max(1, Math.min(ms, until - Date.now())), over = () => Date.now() >= until;
  const tool = (rel) => path.join(dir, 'tools', ...rel.split('/'));
  if (!['snapshot/projects.cjs', 'snapshot/check-specs.cjs', 'component-contract/write.cjs'].every((t) => fs.existsSync(tool(t)))) return said;
  const run = (args, { cwd, timeout = 60000, env = process.env } = {}) => {
    try { return { ok: true, out: execFileSync(args[0], args.slice(1), { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26, timeout }).trim() }; }
    catch (e) { return failed(e, e.code === 'ETIMEDOUT', timeout); }
  };
  const failed = (e, late, timeout) => {
    const why = late ? `stopped after ${Math.ceil(timeout / 1000)} s` : [e.stderr, e.message].map((s) => String(s || '').trim()).find(Boolean) || 'failed';
    // (the last line, but a refusal's own reason where there is one: the project-write guard ends on its hint)
    const lines = why.split('\n').map((l) => l.trim()).filter(Boolean);
    return { ok: false, out: String(e.stdout || '').trim(), err: lines.find((l) => /^refused: /.test(l)) || why.split('\n').pop(), whole: lines.join('; ') };
  };
  // (a toolkit script or a git that talks to a remote, stopped at its limit or with the land, what it started with it)
  const beside = async (file, args, timeout, env) => { const r = await runBeside(file, args, { env, timeout }); return r.status === 0 ? { ok: true, out: r.stdout.trim() } : { ...failed(r, r.over, timeout), late: r.over }; };
  const NODE_MS = 900000, nodeIn = (env, ...a) => beside(process.execPath, a, within(NODE_MS), env);
  const remoteGit = (cwd, args, ms, env = process.env) => beside('git', ['-C', cwd, ...args], ms, quietEnv(cwd, env));
  const node = (...a) => nodeIn(process.env, ...a);
  // (a store under a public root is read and written under that root, as its layout resolves there; `trees`, a line
  // "<label>=<folder>" for each project read from a worktree of it: projects.cjs worktreeOf)
  const envIn = (root, trees) => ({ ...process.env, ...(root && { TOOLKIT_PROJECTS_ROOT: root }), ...(trees && { TOOLKIT_WORKTREE: trees }) });
  const pg = (cwd, ...a) => run(['git', ...a], { cwd });
  // the branch a repo's contracts go to: its remote's default one, just fetched ({ remote, branch, tip }), or its own main
  // or master where it has no remote ({ branch, tip }); with `why`, and the step that settles it, where it may not be written
  const mainAt = async (top) => {
    const remotes = pg(top, 'remote').out.split('\n').filter(Boolean), remote = remotes.includes('origin') ? 'origin' : remotes[0];
    if (!remote) { const branch = ['main', 'master'].find((b) => pg(top, 'rev-parse', '--verify', '-q', `refs/heads/${b}`).ok); return branch ? { branch, tip: `refs/heads/${branch}` } : { why: 'it has no remote and no main or master', step: `git -C ${top} branch` }; }
    const f = await remoteGit(top, ['fetch', '-q', remote], within(fetchTimeoutMs()));
    // (the remote's HEAD as last fetched, else asked of the remote: a repo pushed from a `git init` has none recorded)
    const branch = pg(top, 'symbolic-ref', '-q', '--short', `refs/remotes/${remote}/HEAD`).out.slice(remote.length + 1)
      || /^ref: refs\/heads\/(\S+)\s+HEAD$/m.exec((await remoteGit(top, ['ls-remote', '--symref', remote, 'HEAD'], originTimeoutMs())).out)?.[1];
    const stands = !f.ok ? { why: `${remote} could not be fetched (${f.err}), so what it holds is not known`, step: `git -C ${top} fetch ${remote}` } : !branch && { why: 'its default branch is not known', step: `git -C ${top} remote set-head ${remote} --auto` };
    return { remote, branch, tip: branch && `refs/remotes/${remote}/${branch}`, ...stands };
  };
  // every registered store, where its layout puts it (projects.cjs stores: a repo's snapshot.config.json paths)
  const listOf = async (root, trees) => {
    const listed = await nodeIn(envIn(root, trees), tool('snapshot/projects.cjs'), 'stores');
    if (!listed.ok) { tell(`contracts not re-derived${root ? ` under ${root}` : ''}: the project list did not read (${listed.err})`); return null; }
    return listed.out.split('\n').filter(Boolean).map((l) => { const i = l.indexOf('\t'); return { label: l.slice(0, i), comps: l.slice(i + 1), root }; });
  };
  const there = (s) => path.isAbsolute(s.comps) && fs.existsSync(s.comps); // (a note, a store not read or not there, is bin/check's to say)
  const listedStores = (await listOf(null))?.filter(there);
  if (!listedStores) return said;
  // (a project that pins a toolkit commit keeps the contracts its pin derives: it moves to a later derive in its own
  // commit, pin.mjs bump, never at another's land; its pin is in the snapshot.config.json nearest above its store)
  // (one set but not a full commit is said, its contracts still left alone: the project asked to be pinned)
  // (asked of the checkout, and of the branch its contracts would go to: a checkout can be behind it, or on an older branch)
  const pinned = (s, p) => { if (p) tell(p.sha ? `${s.label}: pins the toolkit at ${p.sha.slice(0, 10)}: its contracts follow its pin, not re-derived here` : `${s.label}: ${p.why}: its contracts left alone, not re-derived here; set one with tools/project-check/pin.mjs`); return !!p; };
  // (the nearest config within a worktree: above it stands a person's checkout)
  const configIn = (dir, tree) => { const at = configAbove(dir); return at && !path.relative(tree, at).startsWith('..') ? at : null; };
  // what the project says of its own (the snapshot.config.json nearest above the store, in its worktree `tree`): what it
  // builds from its library, where, and the trailers its hooks want: { repo, steps, trailers }, with `why` where they cannot be run
  const buildsOf = (comps, tree) => {
    const repo = configIn(comps, tree);
    if (!repo) return { steps: [], trailers: [] };
    const { readRepoConfig, commitTrailers } = req('./repo-config.cjs');
    const { config, error } = readRepoConfig(repo);
    if (error) return { why: error };
    const steps = config.after?.library ?? [], { trailers, why } = commitTrailers(config);
    if (why) return { why: `snapshot.config.json: ${why}` };
    if (!Array.isArray(steps) || !steps.every((s) => typeof s?.run === 'string' && typeof s.label === 'string')) return { why: 'snapshot.config.json: after.library is not a list of { label, run }' };
    const toolkit = expand(String(config.toolkit || ''));
    // (a relative path names another folder from the worktree its builds run in)
    if (steps.length && !path.isAbsolute(toolkit)) return { repo, steps, why: `snapshot.config.json: its builds need "toolkit" as ~/ or a full path, not "${toolkit}"` };
    if (steps.length && !pg(toolkit, 'merge-base', '--is-ancestor', sha, 'HEAD').ok) return { repo, steps, why: `its builds run the toolkit at ${toolkit}, which does not hold ${sha.slice(0, 10)}, landed now (git -C ${toolkit} pull --ff-only)` };
    return { repo, steps, trailers };
  };
  // one store's contracts written, its project's builds run (snapshot/after-steps.cjs, the runner a delivery uses), both
  // committed and pushed, all in the worktree: whatever fails leaves it as it was, and the project's checkout untouched
  const rewrite = async ({ label, top, read, main: to, tree }, { own, names, folders, cmd, env, subject, moved }) => {
    const { dir: at } = tree, start = git(at, 'rev-parse', 'HEAD'), inTree = (...a) => run(['git', ...a], { cwd: at, env });
    const clear = () => { inTree('reset', '-q', '--hard', start); inTree('clean', '-q', '-fd'); };
    clear(); // (what another store of the repo, stopped by an error, left there)
    const stop = (why, then = cmd) => { clear(); tell(`${label}: ${why}: ${names} not re-derived, nothing committed; ${then}`); };
    // the checkout that has the branch out
    const heldAt = () => git(top, 'worktree', 'list', '--porcelain').split('\n\n').map((x) => x.split('\n')).find((x) => x.includes(`branch refs/heads/${to.branch}`))?.[0].replace(/^worktree /, '');
    // where that branch holds commits its remote does not, a push would part the two: stop's words, else null
    const unpushed = () => {
      const own = `refs/heads/${to.branch}`, count = (range) => { const r = pg(top, 'rev-list', '--count', range); return r.ok ? r.out : 'uncounted'; };
      const n = to.remote && pg(top, 'rev-parse', '--verify', '-q', own).ok ? count(`${to.tip}..${own}`) : '0';
      if (n === '0') return null;
      const held = heldAt(), here = held || top, on = `${to.remote} ${to.branch}`;
      const pull = count(`${own}..${to.tip}`) === '0' ? '' : `${held ? '' : `git -C ${here} switch ${to.branch} && `}git -C ${here} pull --rebase ${on} && `;
      return [`its ${to.branch} holds ${n} commit(s) ${to.remote} does not`, `once its session has pushed them (${pull}git -C ${here} push ${on}): ${cmd}`];
    };
    if (unpushed()) return stop(...unpushed());
    // (the project's installed packages, copied once a worktree, for its builds and its hooks)
    if (!tree.given) { for (const l of link(mainOf(top), at, null, false, copied)) console.error(`${label}: ${l}`); tree.given = true; }
    const ignored = () => git(at, 'ls-files', '-o', '-i', '--exclude-standard', '--directory').split('\n').filter(Boolean), had = ignored();
    const w = await nodeIn(env, tool('component-contract/write.cjs'), read, '--only', ...folders);
    if (!w.ok) return stop(`write.cjs failed (${w.err})`);
    inTree('add', '-A');
    const red = await runSteps(own.steps, own.repo, { env, until, held: endsWithLand, after: (step, r) => {
      if (r.status === 0) { inTree('add', '-A'); return; }
      if (step.required) return;
      inTree('checkout', '-q', '--', ':/'); inTree('clean', '-q', '-fd');
      tell(`${label}: its build "${step.label}" failed (${r.last || r.why}): what it wrote is dropped, the rest goes on`);
    } });
    if (red) return stop(`its required build "${red.step.label}" failed (${red.last || red.why})`, `once it passes: ${cmd}`);
    const staged = (filter) => git(at, 'diff', '--cached', '--name-only', '--no-renames', `--diff-filter=${filter}`, 'HEAD').split('\n').filter(Boolean);
    const fresh = staged('A'), loose = [...fresh, ...ignored().filter((f) => !had.includes(f))];
    if (loose.length) tell(`${label}: ${loose.join(', ')} written, not tracked in its repo: not committed, nor in its checkout; to have them there: ${cmd}`);
    if (fresh.length) inTree('--literal-pathspecs', 'reset', '-q', '--', ...fresh);
    const changed = staged('a');
    if (!changed.length) return;
    const trailers = [['Toolkit', moved.join(', ')], ...own.trailers];
    if (changed.some((f) => path.basename(f) !== 'contract.json') && !own.trailers.some(([k]) => k.toLowerCase() === 'knowledge')) trailers.push(['Knowledge', 'none — built from the contracts by the project\'s own steps, nothing designed']);
    const cm = inTree('commit', '-q', '-m', `${RE_DERIVED}${subject}`, '-m', trailers.map(([k, v]) => `${k}: ${v}`).join('\n'));
    if (!cm.ok) return stop(`its commit was refused (${cm.whole})`);
    if (unpushed()) return stop(...unpushed()); // (committed while its build ran)
    const now = git(at, 'rev-parse', 'HEAD');
    // (named, never the push default, and never forced)
    const ref = `refs/heads/${to.branch}`, p = to.remote ? await remoteGit(at, ['push', '-q', to.remote, `${now}:${ref}`], within(pushMs()), env) : { ok: true };
    // (one stopped at its limit may have reached the remote: asked, never guessed)
    if (p.late) {
      const asked = await remoteGit(top, ['ls-remote', to.remote, ref], originTimeoutMs());
      if (!asked.ok) { clear(); tell(`${label}: the push was ${p.err}, and ${to.remote} did not say whether it holds it (${asked.err}): git -C ${top} ls-remote ${to.remote} ${ref} names ${now.slice(0, 10)} if it does; if not: ${cmd}`); return; }
      if (asked.out.split(/\s/)[0] !== now) return stop(`the push was ${p.err}, and ${to.remote} does not hold it`);
    } else if (!p.ok) return stop(`the push was refused (${p.whole})`);
    // the checkout that has the branch out follows only by git's own fast-forward, which refuses over a person's work
    const held = heldAt();
    const ff = held ? pg(held, '-c', 'merge.autoStash=false', '-c', 'advice.diverging=false', 'merge', '-q', '--ff-only', now) : to.remote ? { whole: `${to.branch} is not checked out` } : pg(top, 'update-ref', `refs/heads/${to.branch}`, now, start);
    const dirty = held && pg(held, 'status', '--porcelain', '--untracked-files=no').out ? 'commit or drop the uncommitted changes, then ' : '';
    if (!to.remote) { if (ff.ok) tell(`${label}: ${names} re-derived and committed; no remote to push to`); else stop(`${to.branch} could not be moved to it (${ff.whole})`, `${dirty}${cmd}`); return; }
    const step = !held ? `git -C ${top} fetch ${to.remote} ${to.branch}:${to.branch}` : `${dirty}git -C ${held} pull ${pg(held, 'rev-list', '-1', `${now}..HEAD`).out ? '--rebase' : '--ff-only'} ${to.remote} ${to.branch}`;
    tell(`${label}: ${names} re-derived, committed and pushed${p.late ? ` (the push was ${p.err}, and ${to.remote} holds it)` : ''}${ff.ok ? '' : `; its checkout stays where it was (${ff.whole}): ${step}`}`);
  };
  // a re-derive commit still on a project's own branch, as a land once left one: its person's to push, so said; and the
  // worktrees a killed land left there swept
  for (const top of new Set(listedStores.map((s) => pg(s.comps, 'rev-parse', '--show-toplevel').out).filter(Boolean))) {
    sweepTemp(mainOf(top));
    const n = pg(top, 'log', '--format=%s', '@{u}..HEAD').out.split('\n').filter((l) => l.startsWith(RE_DERIVED)).length;
    if (n) tell(`${path.basename(top)}: ${n} commit(s) of re-derived contracts not pushed: git -C ${top} pull --rebase && git -C ${top} push`);
  }
  // only a landing that moved a file the derive reads re-derives
  const inputs = await node(tool('snapshot/check-specs.cjs'), '--inputs');
  const moved = inputs.ok ? pg(dir, 'diff', '--name-only', base, sha, '--', ...inputs.out.split('\n').filter(Boolean)).out.split('\n').filter(Boolean) : ['tools', 'standards'];
  if (!moved.length) return said;
  // and every public root's (round-trip's outside libraries, projects.cjs roots --public), each under its root, listed
  // only once derive moved: the land's reading gate holds them to the base's derive too (reading-gate.mjs judgeOutside),
  // so one left stale by a derive change turned every later land red on main's own state (report a450daac, 2026-12-20:
  // one atlassian and five material3)
  const pub = await node(tool('snapshot/projects.cjs'), 'roots', '--public');
  if (!pub.ok) tell(`public libraries' contracts not re-derived: their roots did not read (${pub.err})`);
  for (const root of pub.ok ? pub.out.split('\n').filter(Boolean) : []) listedStores.push(...(await listOf(root) || []).filter(there));
  if (!listedStores.length) return said;
  let derived = listedStores.filter((s) => !pinned(s, pinAbove(s.comps)));
  if (!derived.length) return said;
  const tops = new Map(), roots = [...new Set(derived.map((s) => s.root))], envs = new Map();
  // each store read, and written, in a worktree of its repo at the branch its contracts go to, never where a person works;
  // one that branch does not hold (untracked, ignored, in no repo) is read where it is and never written
  for (const s of derived) {
    if (over()) break;
    s.read = s.comps; s.top = pg(s.comps, 'rev-parse', '--show-toplevel').out;
    if (!s.top) continue;
    const real = fs.realpathSync(s.comps), segs = real.split(path.sep), i = segs.lastIndexOf(HOME), folder = i > 0 ? segs.slice(0, i).join(path.sep) : configAbove(real);
    try {
      if (!tops.has(s.top)) tops.set(s.top, { main: await mainAt(s.top) });
      const t = tops.get(s.top); s.main = t.main;
      s.held = !!t.main.tip && !!pg(s.top, 'ls-tree', t.main.tip, '--', path.relative(s.top, real)).out;
      if (!t.main.tip || !(s.held || folder)) continue;
      if (!t.tree) made.push(t.tree = temp(s.top, t.main.tip, () => []));
      s.tree = t.tree;
      s.line = `${s.label}=${path.join(s.tree.dir, path.relative(s.top, folder))}`;
    } catch (e) { s.why = `no worktree of its repo could be made (${String(e.stderr || e.message).trim().split('\n').pop()})`; }
  }
  for (const root of roots) {
    const mine = derived.filter((s) => s.root === root && s.tree), lines = (l) => l.map((s) => s.line).join('\n');
    const listed = mine.length ? await listOf(root, lines(mine)) || [] : [];
    // (its place as that branch's own layout gives it, which a checkout behind it may not know)
    for (const s of mine) {
      const at = listed.find((x) => x.label === s.label);
      if (at && there(at) && !path.relative(s.tree.dir, at.comps).startsWith('..')) s.read = at.comps;
      else if (s.held) s.why = `its store does not read at ${s.main.tip.replace(/^refs\/\w+\//, '')} (${at?.comps || 'not listed'})`;
      else s.tree = null; // (not on that branch)
    }
    envs.set(root, envIn(root, lines(mine.filter((s) => s.tree && !s.why))));
  }
  derived = derived.filter((s) => { const at = s.tree && !s.why && configIn(s.read, s.tree.dir); return !at || !pinned(s, pinOf(at)); });
  if (!derived.length) return said;
  // (one check per root, its stores read under it, side by side as the land holds its slot meanwhile, at most as many as
  // the lock has slots; report c5e778e3: one after another, each up to 15 minutes. Said, and then written, in the roots'
  // order, whichever answers first)
  const all = {}, limit = limiter(slots());
  const answers = await Promise.all(roots.map((root) => limit(() => nodeIn(envs.get(root), tool('snapshot/check-specs.cjs'), ...derived.filter((s) => s.root === root).map((s) => s.read || s.comps), '--against', base, '--contracts', '--json'))));
  for (const [i, root] of roots.entries()) {
    const c = answers[i];
    try { Object.assign(all, JSON.parse(c.out)); } catch { if (over()) continue; tell(`contracts not re-derived${root ? ` under ${root}` : ''}: the check gave no answer (${c.err || 'no output'})`); if (!root) return said; }
  }
  const subject = pg(dir, 'log', '-1', '--format=%s', `${base}..${sha}`, '--', ...moved).out || pg(dir, 'log', '-1', '--format=%s', sha).out;
  const unreached = [], under = (root) => (root ? `TOOLKIT_PROJECTS_ROOT=${root} ` : '');
  for (const s of derived) {
    const { label, root } = s, comps = s.tree ? path.join(s.top, path.relative(s.tree.dir, s.read)) : s.comps;
    // (past the bound: named below, but one whose answer is that nothing is to be written)
    if (over()) { const a = s.read && all[path.resolve(s.read)]; if (!a || a.none || a.rederive?.length) unreached.push(s); continue; }
    if (s.why) { tell(`${label}: ${s.why}: not re-derived, nothing written`); continue; }
    const r = all[path.resolve(s.read)] || all[fs.realpathSync(s.read)];
    if (!r) { tell(`${label}: contracts not re-derived: the check did not read its store`); continue; }
    if (r.none) { tell(`${label}: no answer: ${r.none}: its contracts not re-derived; ${under(root)}node tools/snapshot/check-specs.cjs ${comps} --against ${base.slice(0, 10)} asks again`); continue; }
    const folders = r.rederive || [];
    // a contract neither derive made is the project's to settle, said apart, never written over
    if (folders.length && r.bad.length) tell(`${label}: left as it is, ${r.bad.length} contract(s) the landed derive cannot account for: ${r.bad.join('; ')}`);
    else if (r.bad.length) tell(`${label}: ${r.bad.length} contract(s) the landed derive cannot account for, left as they are`);
    if (!folders.length) continue;
    const names = folders.join(', '), own = s.tree ? buildsOf(s.read, s.tree.dir) : {};
    const cmd = `${under(root)}node tools/component-contract/write.cjs ${comps} --only ${folders.join(' ')}${own.steps?.length ? ` && cd ${path.join(s.top, path.relative(s.tree.dir, own.repo))} && ${own.steps.map((x) => x.run).join(' && ')}` : ''}`;
    if (s.main?.why) { tell(`${label}: ${s.main.why}: not re-derived, nothing written: ${s.main.step}, then: ${cmd}`); continue; }
    if (!s.tree) { tell(`${label}: ${s.top ? `its store is not on ${s.main.branch} (untracked, ignored or on another branch)` : 'not in a git repo'}: ${names} not re-derived, nothing written: ${cmd}`); continue; }
    if (own.why) { tell(`${label}: ${own.why}: not re-derived, nothing written; once it is right: ${cmd}`); continue; }
    try { await rewrite(s, { own, names, folders, cmd, env: envs.get(root), subject, moved }); } catch (e) { tell(`${label}: ${names} not re-derived (${e.message.split('\n')[0]}): ${cmd}`); }
  }
  if (unreached.length) {
    const outside = [...new Set(unreached.map((s) => s.root).filter(Boolean))].map((root) => `${under(root)}before it for ${unreached.filter((s) => s.root === root).map((s) => s.label).join(', ')}`);
    tell(`not reached in the ${bound / 1000} s all projects share after a push: ${unreached.map((s) => s.label).join(', ')}: contracts not re-derived; node tools/snapshot/check-specs.cjs <components folder> --against ${base.slice(0, 10)} names each one's${outside.map((l) => `; ${l}`).join('')}`);
  }
  return said;
}

/* The main checkout's dashboards check, healing: the line saying which stale services it restarted, or null. Its verdict
   is the full check's to give, so nothing else of it is read here. */
function healServices(main) {
  const script = path.join(main, 'tools', 'figma-audit', 'check-services.mjs');
  if (!fs.existsSync(script)) return Promise.resolve(null);
  return new Promise((resolve) => {
    let out = '';
    const c = spawn(process.execPath, [script, '--heal'], { cwd: main, stdio: ['ignore', 'pipe', 'ignore'] });
    c.stdout.setEncoding('utf8'); c.stdout.on('data', (d) => { out += d; });
    c.on('error', () => resolve(null));
    c.on('close', () => resolve(out.split('\n').find((l) => / restarted/.test(l)) || null));
  });
}

/* Whether `after` is on origin/main, as last fetched: a commit by its sha, or by its content where a land replayed it
   (a cherry-pick gives it a new sha: git cherry, as fresh() reads a branch); a subject, by the start of a commit's
   subject, among those made since `since` (the time it was queued: an old commit of a like subject never meets it). */
export function afterMet(main, after, since = 0) {
  if (!after) return true;
  if (/^[0-9a-f]{7,40}$/i.test(after) && tryGit(main, 'cat-file', '-e', `${after}^{commit}`).ok) {
    if (tryGit(main, 'merge-base', '--is-ancestor', after, 'origin/main').ok) return true;
    const c = tryGit(main, 'cherry', 'origin/main', after, `${after}~1`);
    return c.ok && /^-/.test(c.out);
  }
  const subjects = tryGit(main, 'log', 'origin/main', '--format=%s', ...(since ? [`--since=@${Math.floor(since / 1000)}`] : ['-n', '400']));
  return subjects.ok && subjects.out.split('\n').some((l) => l.startsWith(after));
}
/* Each other queued branch whose new commits touch a file this one's do, said with the files and the way to order the
   two (report c75df6a7: two sessions' branches on one file rebased three times each at land, each learning of the other
   only from the conflict). Where the two conflict, the one replayed second is dropped to rebase. */
export function overlaps(main, me, q) {
  const others = q.filter((x) => x.branch !== me.branch);
  if (!others.length) return [];
  // (a branch's own commits, and the files they touch in one git call; a commit two branches share, stacked or built on
  // one unlanded commit, replays as a no-op, so it is no overlap)
  const commits = (sha) => fresh(main, sha) || [];
  const files = (cs) => { if (!cs.length) return new Set(); const r = tryGit(main, 'show', '--name-only', '--no-renames', '--no-show-signature', '--format=', ...cs); return new Set(r.ok ? r.out.split('\n').filter(Boolean) : []); };
  const mine = commits(me.sha), out = [];
  if (!mine.length) return [];
  for (const x of others) {
    const theirs = commits(x.sha);
    // (its work already in this branch by content, amended or rebased, a stopped land's entry left behind: replayed
    // first, this branch's copy of those commits then conflicts with it; a commit both share by sha replays as a no-op)
    const cherry = tryGit(main, 'cherry', me.sha, x.sha), stale = cherry.ok ? cherry.out.split('\n').filter(Boolean) : [];
    if (stale.length && stale.every((l) => l.startsWith('-'))) { out.push(`${x.branch}, queued too, is already in ${me.branch} as other commits: replayed first, it can leave ${me.branch} not applying; if its land was stopped, bin/land --withdraw ${x.branch}`); continue; }
    const ours = files(mine.filter((c) => !theirs.includes(c)));
    const both = [...files(theirs.filter((c) => !mine.includes(c)))].filter((f) => ours.has(f));
    if (!both.length) continue;
    const said = `${both.slice(0, 3).join(', ')}${both.length > 3 ? ` and ${both.length - 3} more` : ''}`;
    // (the order a batch replays them in is queue order, holds aside: so only what is certain is said)
    // (no advice to wait on it where either is held: a new hold would replace this one's)
    out.push(`${x.branch}, queued too, also touches ${said}: where the two conflict, the one replayed second is dropped to rebase${x.after || me.after ? '' : `; to land after it, bin/land --after ${x.sha.slice(0, 10)}`}`);
  }
  return out;
}
/* The batch with each held branch whose commit one of its branches carries (a sha in its history past origin/main, or a
   subject starting so among those commits), each placed after the batch so it replays after that commit; again until
   none joins (a branch held on a held one). Said per branch. */
function holdsIn(main, batch, held) {
  const out = [...batch];
  // (a subject among the commits main does not hold by content, git cherry's '+': one landed before under another sha
  // never carries it)
  const carries = (y, after) => (/^[0-9a-f]{7,40}$/i.test(after)
    ? tryGit(main, 'merge-base', '--is-ancestor', after, y.sha).ok
    : (tryGit(main, 'cherry', '-v', 'origin/main', y.sha).out || '').split('\n').some((l) => /^\+ \S+ /.test(l) && l.replace(/^\+ \S+ /, '').startsWith(after)));
  for (let added = true; added;) {
    added = false;
    for (const x of held) {
      if (out.some((y) => y.branch === x.branch)) continue;
      const by = out.find((y) => carries(y, x.after));
      if (by) { say(`${x.branch}: rides with ${by.branch}, which carries ${x.after}`); out.push(x); added = true; }
    }
  }
  return out;
}
const AFTER_POLL = +process.env.TOOLKIT_LAND_AFTER_POLL || 60000, AFTER_MAX = +process.env.TOOLKIT_LAND_AFTER_MAX || 6 * 3600000;
/* Off the queue, unlanded, said; a batch already replaying it under the lock is not stopped by this. */
export function withdraw(from, target) {
  const main = mainOf(from);
  const asDir = target && fs.existsSync(target) ? path.resolve(target) : null;
  const branch = target && !asDir ? target : git(asDir || from, 'rev-parse', '--abbrev-ref', 'HEAD');
  const q = readJSON(qfile(main, branch));
  if (!q) { say(`${branch} is not queued: nothing to withdraw`); return 0; }
  unqueue(main, q, 'withdrawn'); // (its outcome kept, so a run still waiting on it says so rather than "run bin/land again")
  say(`${branch} withdrawn from the queue: a batch already replaying it under the lock still lands it`);
  if (!queued(main).length) trainMeasure(main, true);
  return 0;
}

/* A land, and on a refusal or a red one JSON line in the state dir's events file (events.mjs), so the Stop hook reads
   the outcome from the program, never from a shell's text: every exit but 0, red where a check said so. */
export async function land(from, target, opts = {}) {
  lastSaid = ''; endedRed = false; queuedOn = false;
  let code;
  // (a warm the run never settled at the lock (queued again, landed by another, short of the lock): stopped, its tree removed)
  try { code = await landRun(from, target, opts); } finally { const q = pendingWarm; pendingWarm = null; if (q?.warm) { try { await q.warm.stop(); } finally { q.remove(); } } }
  // (measures a queued branch stopped, this one or another, and the queue ends empty with nothing landed: no green land
  // starts them, so this does)
  if (code !== 0 && !queuedOn && !queued(mainOf(from)).length) trainMeasure(mainOf(from), true);
  // (a run that leaves the branch queued, held back or short of the lock, has not failed: a later run lands it)
  if (code !== 0 && !queuedOn) logFailure('land', endedRed ? 'red' : 'refused', lastSaid);
  return code;
}
async function landRun(from, target, { again = false, after = null } = {}) {
  const main = mainOf(from);
  const asDir = target && fs.existsSync(target) ? path.resolve(target) : null;
  const branch = target && !asDir ? target : git(asDir || from, 'rev-parse', '--abbrev-ref', 'HEAD');
  if (branch === 'HEAD') { say('nothing to land: no branch is checked out here'); return 2; }
  // main in the main checkout holds whatever any session committed there, landed by nobody's choice
  if (branch === 'main') { say('main itself does not land: commit the work on a worktree branch (bin/worktree <work>) and land that'); return 2; }
  const wt = worktreeOf(main, branch);
  // only commits land: what is uncommitted stays where it is, said so nobody thinks it went
  if (wt && git(wt, 'status', '--porcelain', '--untracked-files=no')) say(`${branch} has uncommitted changes in ${wt}: they stay there; only its commits land`);
  const sha = git(main, 'rev-parse', `refs/heads/${branch}`);
  // red on main at this very commit: another try checks the same tree for the same answer
  const was = readJSON(path.join(outcomes(main), `${encodeURIComponent(branch)}@${sha}`));
  if (was?.outcome === 'red') {
    const at = new Date(was.at).toTimeString().slice(0, 5);
    if (again) say(`${branch} at ${sha.slice(0, 8)} was red on main at ${at}: checked again, as asked (--again)`);
    else if (was.outside && was.outside === outsidePrint()) { endedRed = true; say(`${branch} at ${sha.slice(0, 8)} was red on main at ${at}: commit a fix, or rebase on origin/main, then land again; a red you believe a flake: bin/land --again`); return 1; }
    else say(`${branch} at ${sha.slice(0, 8)} was red on main at ${at}, and a project it reads has moved since: checked again`);
  }
  // its commit messages before anything is run: the quick check below runs check-cache.mjs, past bin/check's own scan,
  // so a bad trailer was first read under the lock (2026-12-04)
  tryGit(main, 'fetch', '-q', 'origin');
  const why = ownMessagesWhy(main, tryGit(main, 'rev-parse', '--verify', '-q', 'origin/main').out, sha);
  if (why) { say(`${branch} not queued: ${why}`); return 1; }
  // the quick check first, on the commit merged with main (a temporary worktree), in the lock's short slot: a branch it finds red
  // never waits for the lock and a full check to be told so (2026-11-24: two lands red on quick steps after 13 minutes each)
  // beside it, stale dashboards are restarted (the main checkout's check-services --heal: those they run from), outside
  // the lock, so the full check under it only judges them (2026-11-24: stale dashboards failed a land unrelated to them)
  const [quick, healed] = await Promise.all([quickCheck(main, sha), healServices(main)]);
  if (healed) say(healed);
  if (quick.conflict) { say(`${branch} does not apply on main (${quick.conflict.join(', ')}): land replays each commit, so a merge of main does not settle it; rebase it on origin/main, or squash it to one commit there (git commit-tree HEAD^{tree} -p origin/main, its trailers kept), then land again`); return 1; }
  if (quick.code !== 0) {
    say(`${branch} at ${sha.slice(0, 8)}: the quick check's run:\n${quick.out.trimEnd().split('\n').map((l) => `  ${l}`).join('\n')}`);
    endedRed = true;
    try { record(main, { branch, sha }, QUICK, undefined, { failed: quick.failed }); } catch { /* a metric never blocks a land */ }
    say(`${branch} not queued: the quick check is red: ${quick.failed.join(', ') || 'see its run above'}. Fix it, commit, then land again`);
    return 1;
  }
  fs.mkdirSync(queueDir(main), { recursive: true });
  // (a hold already met when asked is said and dropped; one a plain re-run replaces is said, never dropped unseen)
  // (a sha is exact: one on main already needs no hold, said; a hex string no commit here answers to is refused, never
  // read as a subject no commit will meet. A subject is matched only among commits made after it is queued: an older
  // one of a like subject never drops the hold. A commit reaching main by a push that keeps an older committer date is
  // not seen by subject: wait on its sha then)
  const asSha = after && /^[0-9a-f]{7,40}$/i.test(after);
  if (asSha && !tryGit(main, 'cat-file', '-e', `${after}^{commit}`).ok) { say(`${branch} not queued: no commit ${after} here: fetch it, or give the start of its subject`); return 2; }
  if (asSha && afterMet(main, after)) { say(`${after} is on origin/main already: ${branch} queued with no hold`); after = null; }
  const before = readJSON(qfile(main, branch));
  if (before?.after && !after) say(`${branch} was held back until ${before.after}: queued again without it, that hold is dropped`);
  const at = Date.now();
  writeJSON(qfile(main, branch), { branch, sha, at, pid: process.pid, session: process.env.CLAUDE_CODE_SESSION_ID || null, ...(after && { after }) });
  say(`${branch} queued at ${sha.slice(0, 8)}${after ? `, held back until ${after} is on origin/main` : ''}`);
  // (said, never a refusal: a git error here leaves the queue as it is)
  try { for (const o of overlaps(main, { branch, sha, after }, queued(main))) say(o); } catch { /* nothing said */ }
  // (waited for here, no lock taken; this run gone, the queue holds it back, and the batch carrying the commit lands it)
  for (const t0 = Date.now(); after && !afterMet(main, after, at);) {
    if (Date.now() - t0 > AFTER_MAX) { queuedOn = true; say(`${after} not on origin/main in ${Math.round(AFTER_MAX / 60000)} min: ${branch} stays queued: it rides with a batch that carries it, or lands with the first land after that commit is on main, mid-split`); return 1; }
    await new Promise((r) => setTimeout(r, AFTER_POLL));
    // (its entry moved by another run, landed or queued again: that run says what became of it)
    const now = readJSON(qfile(main, branch));
    if (now && now.sha !== sha) { say(`${branch}: queued again at ${now.sha.slice(0, 8)} by another run, which says what becomes of it`); return 0; }
    if (!now || now.after !== after) {
      const o = settled(main, { branch, sha }, { moved: 0, unheld: 0 });
      if (o === 'landed') say(`${branch}: landed by another run`); else if (!o) say(`${branch}: queued again by another run, which waits on it now`);
      endedRed = o === 'red'; return o === 'landed' || !o ? 0 : 1;
    }
    tryGit(main, 'fetch', '-q', 'origin');
  }
  stopTrain(main, branch); // (its hold met: a branch held back stops nothing while it waits)
  // a run inside a holder (a test, a nested call) holds nothing new
  // inside a holder (a test, a nested call) the lock is the holder's: never let go of it here
  const outer = !!process.env.TOOLKIT_LOCK_HELD;
  const state = { moved: 0, unheld: 0 }, mine = qfile(main, branch); // the path once: no git call each 2 s
  for (;;) {
    // landed (or dropped) by another holder while this one waits: read it now, not after their checks
    const got = await hold(`bin/land ${branch}`, { first: true, stop: () => readJSON(mine)?.sha !== sha });
    // never without the lock: two landers share one integration worktree, and one pushed the other's tree as its own
    // batch, marking two branches landed that were not (2026-11-22)
    if (got === false && !outer) {
      if (++state.unheld >= 3) { queuedOn = true; say('the measuring lock could not be taken three times: not landed by this run (still queued: a later holder may land it)'); return 1; }
      say('the measuring lock could not be taken: waiting again, never landing without it');
      await new Promise((r) => setTimeout(r, PAUSE)); continue;
    }
    state.unheld = 0;
    if (got === null) {
      const o = settled(main, { branch, sha }, state);
      if (o) { endedRed = o === 'red'; return o === 'landed' ? 0 : 1; }
      continue; // queued again at this commit by a second bin/land of it: wait on
    }
    // (the warm, left filling the cache while the land waited, stopped once the lock is this land's, never waited on:
    // the gate reuses the libraries it finished and reads the rest)
    await settleWarm();
    let out;
    try { out = await step(main, { branch, sha }, state); } finally { heldSince = null; stepChecked = false; unfreeze(); if (!outer) release(); }
    if (out === 'held') { queuedOn = true; say(`${branch} stays queued, held back until ${readJSON(mine)?.after} is on origin/main`); return 1; }
    out ||= settled(main, { branch, sha }, state); // its own landing is read without another turn of the lock
    if (out) { endedRed = out === 'red'; return out === 'landed' ? 0 : 1; }
    // a waiter asks the lock once a second (lock.mjs HOLD): without a pause this holder takes it back first, every time
    if (!outer) await new Promise((r) => setTimeout(r, PAUSE));
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const wi = process.argv.indexOf('--withdraw');
  if (wi >= 2) process.exitCode = withdraw(process.cwd(), process.argv.slice(2).find((a, k) => k + 2 !== wi && !a.startsWith('--')));
  else if (process.argv[2] === '--queue') { for (const q of queued(mainOf(process.cwd()))) console.log(`${q.branch} ${q.sha.slice(0, 8)} queued ${new Date(q.at).toTimeString().slice(0, 5)}${q.after ? ` after ${q.after}` : ''}`); for (const l of sayOwed(mainOf(process.cwd()))) console.log(l); }
  else {
    const args = process.argv.slice(2), ai = args.indexOf('--after'), after = ai >= 0 ? args[ai + 1] : null;
    if (ai >= 0 && (!after || after.startsWith('--'))) { say('--after takes a commit: its sha, or the start of its subject'); process.exit(2); }
    const rest = args.filter((a, i) => a !== '--again' && (ai < 0 || (i !== ai && i !== ai + 1)));
    process.exitCode = await land(process.cwd(), rest[0], { again: args.includes('--again'), after });
  }
}
