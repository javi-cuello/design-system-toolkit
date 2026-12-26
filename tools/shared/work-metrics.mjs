#!/usr/bin/env node
/*
 * tools/shared/work-metrics.mjs — whether the work method (toolkit-standard §D 28) makes work better, in numbers that
 * repeat: per land, from git alone, the commits it carried, how many were review fixes and the hours from its first
 * commit to the land; per branch, from the land queue's own history, the attempts, the reds and refusals before it
 * landed, and the worktree's age. The same numbers for any window, so a baseline and every later piece compare.
 *
 *   node tools/shared/work-metrics.mjs [--days 7] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]
 *   node tools/shared/work-metrics.mjs --land-speed [--check] [--json]   the last 5 lands' held and wall times; --check
 *                                            exits 1 unless their median held time is ≤768 s (S0b's exit)
 *
 * A land, read from git: bin/land replays a batch onto main in seconds, so commits on main whose committer times sit
 * within GAP of each other are one land; its hours are the last committer time less the earliest author time.
 * Attempts and reds are read from land-history.jsonl (the queue's outcomes, appended by land.mjs, never swept); a
 * window that file does not cover says "not recorded", never zero, then the part it does cover apart, with its start.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PROJECTS } from '../claude-hooks/owners.mjs';
import { transcriptLines } from '../claude-hooks/stop-items.mjs';
import { hasTranscript } from '../claude-hooks/state-dir.mjs';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
import { GAP, groupLands } from './land-gap.mjs';
import { answer } from './output.mjs';
import { landedCounts } from './land-counts.mjs';
export { GAP };
const git = (dir, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', timeout: 5000 }).stdout || '';
export const historyFile = (main) => path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim(), 'land-history.jsonl');
export const REVIEW = /\breview\b/i;

/* One line per queue outcome (landed, red, refused), with what git says of the branch at that moment, the session that
   asked and, for a red, the checks that failed (S78: 130 of 650 lands were red and nothing said on what). A red of the
   quick check before the queue is `quick`: no attempt and no red land, but its checks are counted with the others.
   `b.landed`: of one landed, the commit its land checked and pushed. */
export function record(main, b, outcome, file = historyFile(main), times = {}) {
  const base = git(main, 'merge-base', 'origin/main', b.sha).trim();
  const log = base ? git(main, 'log', '--format=%at%x09%s', `${base}..${b.sha}`).split('\n').filter(Boolean) : [];
  const tree = path.join(main, '.claude', 'worktrees', String(b.branch).replace(/^worktree-/, ''));
  let born = null; try { born = Math.round(fs.statSync(tree).birthtimeMs / 1000); } catch { /* no worktree */ }
  const entry = { at: Math.round(Date.now() / 1000), branch: b.branch, sha: b.sha, outcome, commits: log.length,
    reviews: log.filter((l) => REVIEW.test(l.split('\t').slice(1).join('\t'))).length,
    first: log.length ? Math.min(...log.map((l) => +l.split('\t')[0])) : null, born,
    // when it was queued and how long the step deciding it held the lock, in seconds (lines before 2026-12-05 lack both)
    queued: times.queued ?? null, held: times.held ?? null, step: times.step ?? null, checked: times.checked ?? null,
    session: (b.session === undefined ? process.env.CLAUDE_CODE_SESSION_ID : b.session) || null, // (the one that queued it, none where a person's shell did: another session's land may decide it)
    ...(times.failed?.length && { failed: times.failed }),
    ...(outcome === 'landed' && { counts: landedCounts(main, b.landed) }) };
  fs.appendFileSync(file, JSON.stringify(entry) + '\n');
  return entry;
}

// the main checkout a worktree belongs to: transcripts name the folder a session worked in, worktrees under it
const mainRepo = (dir) => path.dirname(git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim());
// a bare date to git is that date at the current time of day: pinned to midnight UTC, as Date.parse reads it
const at0 = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00Z` : d);
/* Lands on main in [since, until), from git: { at, commits, reviews, hours }. */
export function lands(main, since, until, ref = 'origin/main') {
  const rows = git(main, 'log', ref, '--first-parent', `--since=${at0(since)}`, `--until=${at0(until)}`, '--format=%ct%x09%at%x09%s')
    .split('\n').filter(Boolean).map((l) => { const [ct, at, ...s] = l.split('\t'); return { ct: +ct, at: +at, s: s.join('\t') }; })
    .reverse();
  return groupLands(rows).map((g) => ({ at: g[g.length - 1].ct, commits: g.length, reviews: g.filter((r) => REVIEW.test(r.s)).length,
    hours: (g[g.length - 1].ct - Math.min(...g.map((r) => r.at))) / 3600 }));
}

export const QUICK = 'quick';
/* Which checks turned a land red in [since, until), most lands stopped first: { check, full, quick } — after the queue, with
   the lock held, or before it. `unsaid`: the reds kept before their checks were. */
export function redChecks(entries, since, until) {
  const by = new Map(); let unsaid = 0;
  for (const e of entries) {
    if (!(e.at >= since && e.at < until) || !['red', QUICK].includes(e.outcome)) continue;
    if (!e.failed) unsaid++;
    for (const c of new Set(e.failed || [])) { const r = by.get(c) || { check: c, full: 0, quick: 0 }; r[e.outcome === QUICK ? 'quick' : 'full']++; by.set(c, r); }
  }
  return { checks: [...by.values()].sort((a, b) => b.full - a.full || b.quick - a.quick || (a.check < b.check ? -1 : 1)), unsaid };
}
export const redLine = ({ checks, unsaid }, n = 5) => (checks.length || unsaid ? `lands turned red by: ${[...checks.slice(0, n).map((c) => `${c.check} (${[c.full && `${c.full} in the full check`, c.quick && `${c.quick} before the queue`].filter(Boolean).join(', ')})`),
  ...(checks.length > n ? [`${checks.length - n} more checks`] : []), ...(unsaid ? [`${unsaid} kept with no check's name`] : [])].join(' · ')}` : '');

/* Branches in the window from the queue's history: attempts, reds before landing, landed, worktree age at the end. */
export function branches(entries, since, until) {
  const by = new Map();
  for (const e of entries.filter((e) => e.outcome !== QUICK && e.at >= since && e.at < until)) {
    const b = by.get(e.branch) || { branch: e.branch, attempts: 0, reds: 0, lands: 0, landed: false, age: null };
    // a red is a failed check; a conflict or a refused push is an attempt, never a red
    b.attempts++; if (e.outcome === 'landed') { b.landed = true; b.lands++; } else if (e.outcome === 'red') b.reds++;
    if (e.born) b.age = (e.at - e.born) / 3600;
    by.set(e.branch, b);
  }
  return [...by.values()];
}

/* Fresh tokens (input, cache writes, output; cache reads left out) of every Claude Code session working in `repo` or its
   worktrees (a review sandbox copied elsewhere is not counted) in
   [since, until), each message once (a message's blocks are written as several records carrying one usage), read from
   the transcripts under `root`, subagents' included. Per land, not per piece: most work runs from the main checkout,
   so a record's folder cannot say which piece it served. */
// the folder itself or one under it, in either case (a sibling such as toolkit-other is not inside)
const inside = (cwd, repo) => { const c = String(cwd || '').toLowerCase(), r = repo.toLowerCase().replace(/\/+$/, ''); return c === r || c.startsWith(r + '/'); };
export function tokens(repo, since, until, root = PROJECTS()) {
  const s = Date.parse(since), u = Date.parse(until), seen = new Set(), files = [];
  const walk = (d) => { for (const e of hasTranscript(fs, d) ? fs.readdirSync(d, { withFileTypes: true }) : []) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.jsonl')) { try { if (fs.statSync(p).mtimeMs >= s) files.push(p); } catch (e) { if (e.code !== 'ENOENT') throw e; /* gone since it was listed */ } } } };
  // (a folder that cannot be read leaves the sum short, as a file below does)
  try { walk(root); } catch (e) { console.error(`tokens not recorded: ${e.path || root} could not be read (${e.message})`); return null; }
  let sum = 0, first = Infinity;
  const count = (f) => {
    for (const l of transcriptLines(fs, f)) {
      if (!l.includes('"usage"')) continue;
      let d; try { d = JSON.parse(l); } catch { continue; }
      const m = d.message, use = m?.usage, at = Date.parse(d.timestamp || '');
      if (!use || !(at >= s && at < u) || !inside(d.cwd, repo)) continue; // the folder may be spelt in either case
      const id = m.id || `${f}:${d.uuid}`; if (seen.has(id)) continue; seen.add(id);
      first = Math.min(first, at);
      sum += (use.input_tokens || 0) + (use.cache_creation_input_tokens || 0) + (use.output_tokens || 0);
    }
  };
  // (pruned since it was listed: nothing to count; one that cannot be read leaves the sum short, so it is not recorded)
  for (const f of files) try { if (hasTranscript(fs, f)) count(f); } catch (e) { console.error(`tokens not recorded: ${f} could not be read (${e.message})`); return null; }
  // the transcripts start later than the window: a part would read as fewer tokens, so it is not recorded
  return first - s > 864e5 ? null : sum;
}

export const median = (xs) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const to = (places) => (x) => (x === null ? '—' : String(Number(x.toFixed(places))));
// (a rate below one is told in hundredths: review.md point 25 holds reds a land to 0.29, and 0.258 read as 0.3 there)
const n1 = to(1), n2 = to(2);
export const readHistory = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };

export function summary(main, since, until, { file = historyFile(main), ref = 'origin/main', root } = {}) {
  const s = Math.floor(Date.parse(since) / 1000), u = Math.floor(Date.parse(until) / 1000);
  const L = lands(main, since, until, ref), entries = readHistory(file);
  // the queue's numbers only where its history covers the whole window: a partial window would read as fewer reds
  const recorded = entries.length > 0 && entries[0].at <= s;
  const B = recorded ? branches(entries, s, u) : [];
  const sum = (xs, k) => xs.reduce((a, x) => a + x[k], 0);
  // a history starting inside the window: its own part, said with where it starts, never passed off as the window's
  const P = !recorded && entries.length && entries[0].at < u ? branches(entries, entries[0].at, u) : null;
  return {
    window: `${since} → ${until}`, lands: L.length,
    commitsPerLand: L.length ? sum(L, 'commits') / L.length : null,
    reviewsPerLand: L.length ? sum(L, 'reviews') / L.length : null,
    hoursToLand: median(L.map((l) => l.hours)),
    tokensPerLand: (() => { const t = L.length ? tokens(mainRepo(main), at0(since), at0(until), root) : null; return t === null ? null : t / L.length; })(),
    // per branch landed, from the queue (a batch of two is one land in git, two here)
    redsPerLand: recorded && B.some((b) => b.landed) ? sum(B, 'reds') / sum(B, 'lands') : null,
    relandsPerBranch: recorded && B.length ? B.reduce((a, b) => a + Math.max(0, b.attempts - 1), 0) / B.length : null,
    ageAtEnd: recorded ? median(B.map((b) => b.age)) : null,
    recorded,
    partial: P && { since: entries[0].at, reds: sum(P, 'reds'), lands: sum(P, 'lands'), relands: P.reduce((a, b) => a + Math.max(0, b.attempts - 1), 0), branches: P.length },
  };
}

export const line = (r) => `work ${r.window}: ${r.lands} lands · ${n1(r.commitsPerLand)} commits and ${n1(r.reviewsPerLand)} review fixes a land · ${n1(r.hoursToLand)} h first commit → land (median) · ${r.tokensPerLand === null ? 'tokens not recorded for this window' : `${Math.round(r.tokensPerLand / 1000)}k fresh tokens a land`} · `
  + (r.recorded ? `${n2(r.redsPerLand)} reds a land, ${n2(r.relandsPerBranch)} re-lands a branch, worktree ${n1(r.ageAtEnd)} h old at its end` : 'reds, re-lands and worktree age not recorded for this window')
  + (r.partial ? ` (since ${new Date(r.partial.since * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC, where the queue's history starts: ${r.partial.reds} reds and ${r.partial.relands} re-lands over ${r.partial.branches} branches, ${r.partial.lands} landed)` : '');

/* Land speed, toolkit-standard §D 28 S0b: the last `n` landing steps that ran the full check, newest last: { at, branch,
   wall, held } in seconds (wall: queued → landed, the wait included; held: the deciding step's time under the lock, so a
   split batch's earlier red rounds are not in it). A batch is one sample (its branches share one step; its branch and wall are its last branch's), and a step that
   ran no check (nothing new, a conflict, a refused message) is no sample; the land's check is --no-fix, which bin/check
   never answers from its cache. The check passes when there are `n` and their median held
   time is at most `limit`; fewer say "not recorded", never a pass. */
export const LAND_LIMIT = 768; // one full check at four workers on this machine, 2026-12-03 (land.mjs's own note)
export function landSpeed(entries, { n = 5, limit = LAND_LIMIT } = {}) {
  const steps = new Map();
  for (const e of entries) if (e.outcome === 'landed' && Number.isFinite(e.held) && e.checked === true) steps.set(e.step ?? `${e.at}:${e.branch}`, e);
  const last = [...steps.values()].slice(-n)
    .map((e) => ({ at: e.at, branch: e.branch, wall: Number.isFinite(e.queued) ? e.at - e.queued : null, held: e.held }));
  const mid = last.length === n ? median(last.map((e) => e.held)) : null;
  return { lands: last, median: mid, limit, n, ok: mid !== null && mid <= limit };
}
const mmss = (s) => (s === null ? '—' : `${Math.floor(s / 60)}m${String(Math.round(s % 60)).padStart(2, '0')}s`);
export const speedLine = (r) => (r.median === null
  ? `land speed: not recorded (${r.lands.length} of the ${r.n} checked landing steps it needs carry their times)`
  : `land speed: median held ${mmss(r.median)} over the last ${r.n} checked landing steps (limit ${mmss(r.limit)}): ${r.ok ? 'within' : 'over'}`)
  + r.lands.map((e) => `\n  ${new Date(e.at * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC  ${e.branch}  held ${mmss(e.held)}, queued → landed ${mmss(e.wall)}`).join('');

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const until = arg('--until', day(Date.now() + 864e5)), since = arg('--since', day(Date.parse(until) - (+arg('--days', 7)) * 864e5));
  if (process.argv.includes('--land-speed')) {
    const s = landSpeed(readHistory(historyFile(HERE)));
    if (process.argv.includes('--json')) await answer(s); else console.log(speedLine(s));
    process.exit(process.argv.includes('--check') && !s.ok ? 1 : 0);
  }
  const r = summary(HERE, since, until);
  console.log(process.argv.includes('--json') ? JSON.stringify(r) : line(r));
}
