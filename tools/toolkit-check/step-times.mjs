#!/usr/bin/env node
/*
 * Which steps of the check run slower than their recorded time by more than the wider of the margin and their spread (toolkit-standard
 * §D 0 H3).
 *
 *   node tools/toolkit-check/step-times.mjs --count [--root <dir>] [--items] [--durations <file>]
 *   node tools/toolkit-check/step-times.mjs --record [--only <step>] [--root <dir>] [--durations <file>]   --only: that step's line alone
 *   node tools/toolkit-check/step-times.mjs --keep <before> <after> [--root <dir>] [--durations <file>]   bin/check's own
 *
 * It times nothing: it reads the times of green runs in check-durations.json, in the folder this machine keeps (lockDir,
 * told by principles.mjs to a counter it runs from a clone). Each run is kept there with the commit it ran at (`trees`, written by --keep at the end of a bin/check: the steps
 * whose runs differ between the scheduler's file before and after it). A tree is judged by the newest run at its own
 * commit or one it came from, so a step this branch slowed is slower here and not at its base; a run with uncommitted
 * work counts only for a tree at that commit with uncommitted work. A step no such run timed is judged by its last time
 * in any tree, the same on both sides. A run over its allowance under a higher load than a kept run within it is not
 * known to be the step's doing: it is said, not counted, and a run at that load or a lower one settles it.
 * The record is step-times.json: `margin`, the share over a step's recorded time it may take, and `steps`, each step's
 * milliseconds; and `spread`, the share a step's own kept runs differed by under different loads, which takes the margin's
 * place where it is the wider: a few runs at one load differ by little, and say nothing of a busier machine. A step run once per project is one step, under its function's name alone, its longest run read.
 * counts less (2026-12-31, H3): on a machine with no kept time every step was counted bad, so a branch that added one was newly bad there for its new step alone (report d7f70fbf); the times are now said to be not measured
 * counts less (2026-12-30, H3): a suite's step is named by its own file, no longer by bin/check and its name, so a moved suite is followed by git's rename; the same steps are judged, each under that new name (23 of 411 bad either way).
 * counts less (2026-12-24, H3): the copy before it looks for kept times in the git folder of the clone it is run from, which has none, and counts all 374 steps bad; given this machine's own it counts 7, as this one does
 * What it does not open: how loaded the machine was at the run it judges, and the land's own re-runs.
 * A step the record lacks and a recorded one that is gone are each counted bad. A recorded step with no kept time yet
 * (new on this branch, its time written in the record from its author's own run) is named on stderr, which every check
 * prints, and judged from its first green run on: bad before it, the run that times it could never be green;
 * where no step at all has a kept time (a fresh machine, the door's runner), the times are said to be not measured and only what the
 * record lacks or holds too much is counted. --record adds the steps the record lacks and drops
 * those gone, and takes the spread of a step with enough runs kept; it never moves a time or a spread that is there, so
 * a step that grew slower cannot widen its own allowance.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { keyOf, RECENT } from './check-parallel.mjs';
import { lockDir } from '../shared/lock.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { stepLeftMs } from './ceiling.mjs';

const OWN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const RECORD = 'tools/toolkit-check/step-times.json';
const isStep = (key) => /^s_\w+/.test(key);
/* A step's name, no project's name or folder in it: a suite's file and its arguments; any other step its function, for
   what it is given is which project it reads. */
export const nameOf = (fields) => (fields[0] === 's_suite' ? fields.filter(Boolean).join(' ') : fields[0]);
/* What tells one run of a step from another in both the list and the kept times: the project's label, and whether it
   reads a frozen copy, which the list writes `<frozen at run>` or `-` and the kept times `<run>`. */
const runKey = (fields) => {
  if (fields[0] === 's_suite') return nameOf(fields);
  const [fn, ...given] = fields, frozen = given.some((f) => f === '-' || /^<(?:run|frozen at run)>/.test(f));
  return JSON.stringify([fn, given[0] && !path.isAbsolute(given[0]) && !/^(?:-$|<)/.test(given[0]) ? given[0] : '', frozen]);
};

/* The steps of a list (bin/check --list), each with its longest last time (this tree's own, `runs`, before any other's), or null where one of its runs has none. */
export function timed(list, last, runs = new Map()) {
  const kept = new Map();
  for (const [key, ms] of Object.entries(last)) if (Number.isFinite(ms)) { const k = runKey(key.split('\t')); kept.set(k, Math.max(kept.get(k) ?? 0, ms)); }
  const out = new Map();
  for (const l of list.split('\n')) {
    const fields = keyOf({ fields: l.split('\t').slice(1) }).split('\t');
    if (!isStep(fields[0] || '')) continue;
    const ms = runs.get(runKey(fields))?.at(-1).ms ?? kept.get(runKey(fields)) ?? null, name = nameOf(fields), had = out.get(name);
    out.set(name, had === null || ms === null ? null : Math.max(had ?? 0, ms));
  }
  return out;
}
const RUNS = 20; // chosen (2026-12-23): how many runs of a step are kept with their commit, so that a branch's do not push out its base's
/* The durations file `all` with one bin/check's runs added, at the commit `at`: the steps whose runs differ between the
   scheduler's own copy before the run and after it. Read from `all` as it is now, so a run beside this one keeps its times. */
export function kept(all, before, after, at, dirty) {
  const out = { ...all, recent: { ...all.recent }, trees: { ...all.trees } };
  for (const [key, runs] of Object.entries(after.recent || {})) {
    if (JSON.stringify(runs) === JSON.stringify(before.recent?.[key])) continue;
    const run = runs.at(-1);
    out[key] = run.ms;
    out.recent[key] = [...(out.recent[key] || []), run].slice(-RECENT);
    if (at) out.trees[key] = [...(out.trees[key] || []), { ...run, at, ...(dirty && { dirty }) }].slice(-RUNS);
  }
  return out;
}
/* Each step's runs that are this tree's, oldest first: at a commit it holds (`has`), or with uncommitted work at its own. */
export function runsOf(trees = {}, has, own = null) {
  const out = new Map();
  for (const [key, runs] of Object.entries(trees)) {
    const mine = runs.filter((r) => (r.dirty ? r.at === own : has(r.at))), k = runKey(key.split('\t'));
    if (mine.length) out.set(k, [...(out.get(k) || []), ...mine]);
  }
  return out;
}
/* Each step's spread: the most one kept run took over another that ran under a lower load. A longer run at the same load
   or a lower one is the step's own doing and adds nothing. None for a step with fewer runs kept than the scheduler keeps. */
export function spreads(last) {
  const out = new Map();
  for (const [key, runs] of Object.entries(last.recent || {})) {
    if (runs.length < RECENT) continue;
    const most = Math.max(0, ...runs.flatMap((a) => runs.filter((b) => a.load > b.load && b.ms > 0).map((b) => a.ms / b.ms - 1)));
    const name = nameOf(key.split('\t'));
    out.set(name, Math.max(out.get(name) ?? 0, Math.round(most * 100) / 100));
  }
  return out;
}
/* The milliseconds a step may take: its recorded time over by the wider of the margin and its own measured spread. */
export const allowed = (record, name) => record.steps[name] * (1 + Math.max(record.margin, record.spread?.[name] ?? 0));
/* The items: { file, what, text?, bad }. `runs`: runsOf's. `tell`: handed what was not judged. */
export function slower(steps, record, runs = new Map(), tell = () => {}) {
  if (!steps.size) throw new Error('step-times: no step listed');
  if (!(record.margin >= 0)) throw new Error(`step-times: ${RECORD} states no margin`);
  const known = record.steps || {}, blind = [...steps.values()].every((ms) => ms === null);
  const over = (name, ms) => ms > allowed(record, name), byName = new Map(), loaded = [];
  for (const [k, r] of runs) { const name = k.startsWith('[') ? JSON.parse(k)[0] : k; byName.set(name, [...(byName.get(name) || []), r]); }
  // (every run since its last one within its time ran under a higher load than one within it: the machine's doing, for all that is known)
  const excused = (name) => { const late = (byName.get(name) || []).filter((r) => over(name, r.at(-1).ms)); return late.length > 0 && late.every((r) => {
    const good = r.filter((g) => !over(name, g.ms)), since = r.slice(r.lastIndexOf(good.at(-1)) + 1);
    return good.some((g) => since.every((x) => g.load < x.load));
  }); };
  const items = [...steps].map(([name, ms]) => {
    let bad = !Object.hasOwn(known, name) || (ms !== null && over(name, ms));
    if (bad && Object.hasOwn(known, name) && excused(name)) { bad = false; loaded.push(name); }
    // (a suite is named by its own file, so one moved is followed by git's rename and compared, never dropped and added)
    return name.startsWith('s_suite ') ? { file: name.slice('s_suite '.length), bad: Number(bad) } : { file: 'bin/check', what: name, bad: Number(bad) };
  });
  const never = blind ? [] : [...steps].filter(([name, ms]) => ms === null && Object.hasOwn(known, name)).map(([name]) => name);
  if (blind) tell('not measured: no step has a kept time on this machine, so none is judged by its time');
  const lacks = [...steps.keys()].filter((name) => !Object.hasOwn(known, name));
  if (lacks.length) tell(`not in ${RECORD}, so counted bad: ${lacks.join(', ')}. Run each once here (bin/check --step <its line in bin/check --list>), then add its time: node tools/toolkit-check/step-times.mjs --record --only "<step>"`);
  if (never.length) tell(`never timed, so not judged: ${never.join(', ')}`);
  if (loaded.length) tell(`over their time under a higher load than a run within it, so not judged: ${loaded.join(', ')}`);
  for (const name of Object.keys(known)) if (!steps.has(name)) items.push({ file: RECORD, what: name, text: JSON.stringify(name), bad: 1 });
  return items;
}
/* One step's run now, alone, by the check of the tree `dir`: its milliseconds, or null where it failed or ran past `most`. */
function runStep(dir, fields, most) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'step-times-')), env = { ...process.env, TOOLKIT_LOCK_HELD: '1', TOOLKIT_CHECK_STATE: path.join(tmp, 'step') };
  delete env.TOOLKIT_CHECK_RERUN_FILE; // (this run settles a time, and is no red of the land's)
  delete env.TOOLKIT_REPORTS_FILE; delete env.TOOLKIT_PLANS_DIR; // (what the counts read on both sides, principles.mjs oneStore: a suite names its own)
  const t0 = process.hrtime.bigint();
  // (in a group of its own, stopped whole: a kill of the shell alone leaves its suite running beside the next)
  try { const r = spawnSync('sh', [path.join(dir, 'bin/check'), '--step', ...fields], { cwd: dir, env, stdio: 'ignore', timeout: most, killSignal: 'SIGKILL', detached: true }); if (r.pid) try { process.kill(-r.pid, 'SIGKILL'); } catch { /* the group is gone */ } return r.status === 0 ? Number((process.hrtime.bigint() - t0) / 1000000n) : null; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
const MOST = 5; // chosen (2026-12-24): more steps than this over their time at once is no one step's noise, and timing each again would hold the land
const NEAR = 1.25; // chosen (2026-12-24): two runs of one step one after the other, the shortest on each side, differ by less than what the record allows between days
const SETTLE = 5000; // chosen (2026-12-31): the runs of one step on one side go on until together they took this long, two at least, so that a step of a tenth of a second is judged by its shortest of dozens: on a busy machine two in a row are both slow (report bcfefe8c)
const WHOLE = 600000; // chosen (2026-12-24): all of them together, a third of the 30 minutes the step this runs in may take (check-parallel.mjs)
/* Of the steps `names` found over their time on the tree `here` and not on `there`, the one it came from: those that are
   not `here`'s doing. Each is run now here, twice where the first is over its time, a short one until its runs fill SETTLE,
   and let go where its shortest run is within it; one over it still is run on the base, as often while its runs there would
   let it go and time is left, and let go where its shortest run there is over it too and here no more than NEAR times that. One that reads a frozen copy no land named, fails or
   never ends on a side it is run on, or is not in the record stays as it was judged, and so does each one left without
   time: all share WHOLE, and no more than the step they run in has left (ceiling.mjs). A base whose second run has no answer is read by its first, held to the
   first here; on either side a run past the second with no answer ends the runs, and the shortest of those before it stands. The lock's shares are not asked: it runs one step at a time.
   `list`: bin/check --list. `isNew`: a step `there` does not have. */
export function notSlower(names, { here, there, list, record, isNew = null, run = runStep, tell = () => {}, clock = Date.now }) {
  const until = clock() + Math.min(WHOLE, stepLeftMs()), frozen = process.env.TOOLKIT_JUDGED_ROOT, out = [], s = (ms) => `${(ms / 1000).toFixed(1)} s`;
  if (names.length > MOST) { tell(`${names.length} steps over their time at once: none run again, each judged by its kept time`); return out; }
  const lines = list.split('\n').map((l) => l.split('\t').slice(1).map((f) => (f === '<frozen at run>' && frozen ? frozen : f)));
  for (const name of names) {
    const known = record.steps?.[name], mine = lines.filter((f) => isStep(f[0] || '') && nameOf(f) === name);
    if (!known || !mine.length || name === 's_principles' || mine.some((f) => f.some((x) => x.startsWith('<')))) continue; // (the step this runs in is not run inside itself)
    const within = allowed(record, name), most = Math.max(60000, within * 3);
    let spent = 0; // (every line's run, not the longest alone: a step of several lines fills SETTLE sooner)
    const time = (dir) => { let max = 0; for (const f of mine) { const left = until - clock(), ms = left > 0 ? run(dir, f, Math.min(most, left)) : null; if (ms === null) return null; spent += ms; max = Math.max(max, ms); } return max; };
    // (both runs here come first: a suite that shed its cases is held to its new, shorter time, and its old whole run on the base, which may take all the time these runs share, says nothing of it: report 23a91ead)
    const first = time(here); let a = first, runs = 1;
    if (a !== null && a > within) do { const again = time(here); if (again === null) { if (runs < 2) a = null; break; } a = Math.min(a, again); runs++; } while (a > within && spent < SETTLE);
    if (a === null) { tell(`${name}: did not finish green when run again here, or not in the time these runs have, so judged by its kept time`); continue; }
    if (a <= within) { out.push(name); tell(`${name}: over its kept time, and when run again within it (${s(a)})${isNew?.(name) ? '' : ': not this change\'s doing'}`); continue; }
    // (a step the base's own check does not list has no time there: its shorter run here alone is held to its record)
    if (isNew?.(name)) { tell(`${name}: new here, over its kept time, and when run again over it still (${s(a)})`); continue; }
    spent = 0; runs = 1;
    let b = time(there); const near = () => b > within && a <= b * NEAR;
    if (b !== null && near()) do { const again = time(there); if (again === null) { if (runs < 2 && first > b * NEAR) b = null; break; } b = Math.min(b, again); runs++; } while (near() && spent < SETTLE);
    if (b === null) { tell(`${name}: over its time when run again here (${s(a)}), and did not finish green before this change, or not in the time these runs have, so judged by its kept time`); continue; }
    if (!near()) { tell(`${name}: run again on both trees: ${s(a)} here, ${s(b)} before this change`); continue; }
    out.push(name);
    tell(`${name}: over its time when run again, and before this change too (${s(a)} here, ${s(b)} there): not this change's doing. Slow on both, against ${s(known)} recorded: bin/report open --where "bin/check ${name.split(' ')[0]}" --impact slow`);
  }
  return out;
}
const readJson = (f, none) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return none; throw e; } };

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const root = countRoot(OWN), at = process.argv.indexOf('--durations');
  const file = at > 0 ? process.argv[at + 1] : path.join(lockDir(), 'check-durations.json');
  const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const inRepo = fs.existsSync(path.join(root, '.git')), head = inRepo ? git('rev-parse', 'HEAD') : '', dirty = inRepo && git('status', '--porcelain') !== '';
  if (process.argv.includes('--keep')) {
    const [before, after] = process.argv.slice(process.argv.indexOf('--keep') + 1), tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(kept(readJson(file, {}), readJson(before, {}), readJson(after, {}), head, dirty))); fs.renameSync(tmp, file);
    process.exit(0);
  }
  const list = execFileSync(path.join(root, 'bin/check'), ['--list'], { cwd: root, encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_HELD: '1' }, maxBuffer: 1 << 26 });
  const last = readJson(file, {}), held = new Set(last.trees && head ? git('rev-list', 'HEAD').split('\n') : []);
  const runs = runsOf(last.trees, (c) => held.has(c), dirty ? head : null), steps = timed(list, last, runs);
  const record = readJson(path.join(root, RECORD), { margin: 0, steps: {} });
  if (counting()) sayCount(slower(steps, record, runs, console.error));
  else if (process.argv.includes('--record')) {
    const nth = process.argv.indexOf('--only'), only = nth > 0 ? process.argv[nth + 1] || '' : null, stop = (why) => { console.error(`step-times: ${why}`); process.exit(2); };
    if (only !== null && !steps.has(only)) stop(`--only names ${JSON.stringify(only)}, which is no step of bin/check --list`);
    if (only !== null && steps.get(only) === null && !Object.hasOwn(record.steps, only)) stop(`${only} has no kept time: run it once here (bin/check --step <its line in bin/check --list>)`);
    const next = {}, spread = {}, seen = spreads(last), all = only === null ? steps : new Map([[only, steps.get(only)]]);
    for (const [name, ms] of [...all].sort(([a], [b]) => (a < b ? -1 : 1))) {
       const v = record.steps[name] ?? ms; if (v !== null) next[name] = v; const s = record.spread?.[name] ?? seen.get(name); if (s !== undefined && v !== null) spread[name] = s;
    }
    // (one step's line goes in before the first name past it, every other where it stands: the record is not in order)
    const put = (had, add) => { const l = Object.entries(had || {}); for (const [k, v] of Object.entries(add)) { const own = l.find(([n]) => n === k), i = l.findIndex(([n]) => n > k); if (own) own[1] = v; else l.splice(i < 0 ? l.length : i, 0, [k, v]); } return Object.fromEntries(l); };
    const now = only === null ? { spread, steps: next } : { spread: put(record.spread, spread), steps: put(record.steps, next) };
    fs.writeFileSync(path.join(root, RECORD), JSON.stringify({ ...record, ...now }, null, 1) + '\n');
    console.log(`${Object.keys(now.steps).length} of ${steps.size} steps recorded`);
  } else { console.error('usage: step-times.mjs --count [--root <dir>] [--items] [--durations <file>] | --record [--only <step>] | --keep <before> <after> [--root <dir>] [--durations <file>]'); process.exit(2); }
}
