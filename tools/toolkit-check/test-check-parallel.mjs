// bin/check's scheduler (check-parallel.mjs): steps that share a resource never overlap, a counted resource holds at most
// its count, an undeclared step runs alone, and what is printed, failed and skipped reads exactly as a serial run's.
// Judged by events, not by time: each stand-in step logs, as it starts, which others are running (a marker file each),
// and one that must run beside another waits for that one's marker.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCHED = path.join(HERE, 'check-parallel.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-par-'));
// a stand-in step: `<name> <wait> <outcome>`. <wait> is `-`, `start:<x>` (wait until x has started) or `end:<x>` (wait
// until x has ended), given up after 5 s and logged either way. seen.<x> stays after x ends: a waiter never misses a
// short step.
const RUNNER = path.join(tmp, 'step.mjs');
fs.writeFileSync(RUNNER, `import fs from 'node:fs';
const [name, wait, outcome] = process.argv.slice(2);
const D = process.env.STEP_DIR, log = (l) => fs.appendFileSync(D + '/log', l + '\\n');
const running = fs.readdirSync(D).filter((f) => f.startsWith('run.')).map((f) => f.slice(4)).sort();
fs.writeFileSync(D + '/run.' + name, '');
log('start ' + name + ' ' + (running.join(',') || '-'));
fs.writeFileSync(D + '/seen.' + name, ''); // after its start is logged: a step that waits on it then ends after that line
process.stdout.write(name + ' first line\\n');
process.stderr.write(name + ' on stderr\\n');
if (wait !== '-') {
  const [kind, x] = wait.split(':'), f = D + '/' + (kind === 'start' ? 'seen.' : 'done.') + x;
  const t0 = Date.now();
  while (!fs.existsSync(f) && Date.now() - t0 < 5000) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  log('waited ' + name + ' ' + wait + ' ' + (fs.existsSync(f) ? 'yes' : 'no'));
}
process.stdout.write(name + ' last line\\n');
fs.rmSync(D + '/run.' + name);
fs.writeFileSync(D + '/done.' + name, '');
log('end ' + name);
if (outcome === 'fail') { fs.writeFileSync(process.env.TOOLKIT_CHECK_STATE + '.failed', name + '\\n'); fs.writeFileSync(process.env.TOOLKIT_CHECK_STATE + '.detail', name + ' why\\n'); process.exit(1); } // not-shared: the scheduler's state, a temp folder this test passes
if (outcome === 'skip') fs.writeFileSync(process.env.TOOLKIT_CHECK_STATE + '.skipped', name + '\\n'); // not-shared: the scheduler's state, a temp folder this test passes
if (outcome === 'warn') fs.writeFileSync(process.env.TOOLKIT_CHECK_STATE + '.warned', name + '\\n'); // not-shared: the scheduler's state, a temp folder this test passes
if (outcome === 'crash') process.exit(3);
`);

function run(lines, args = [], env = {}) {
  const dir = fs.mkdtempSync(path.join(tmp, 'run-'));
  const state = path.join(dir, 'state'); fs.mkdirSync(state);
  const steps = path.join(dir, 'steps'); fs.mkdirSync(steps);
  const r = spawnSync('node', [SCHED, ...args, '--state', state, '--', process.execPath, RUNNER], { input: lines.map((l) => l.join('\t')).join('\n') + '\n', encoding: 'utf8', env: { ...process.env, STEP_DIR: steps, ...env } });
  assert.equal(r.status, 0, `the scheduler ran: ${r.stderr}`);
  const log = fs.readFileSync(path.join(steps, 'log'), 'utf8').trim().split('\n');
  const with_ = {}; const waited = {}; const at = (e, n) => log.indexOf(`${e} ${n}`);
  for (const l of log) { const [e, n, x, y] = l.split(' '); if (e === 'start') with_[n] = x === '-' ? [] : x.split(','); if (e === 'waited') waited[n] = y === 'yes'; }
  const read = (f) => { try { return fs.readFileSync(path.join(state, f), 'utf8'); } catch { return null; } };
  return { out: r.stdout, err: r.stderr, with: with_, waited, log, at: (n) => log.findIndex((l) => l.startsWith(`start ${n} `)), end: (n) => at('end', n), failed: read('failed'), skipped: read('skipped'), warned: read('warned'), detail: read('detail') };
}

// Output whole per step, in list order, though the first ends last (it waits for the second's end); stderr apart.
const o = run([['-', 'a', 'end:b', 'ok'], ['-', 'b', '-', 'ok'], ['-', 'c', '-', 'ok']], ['--workers', '2']);
assert.ok(o.waited.a, 'two steps sharing nothing run side by side');
assert.equal(o.out, 'a first line\na last line\nb first line\nb last line\nc first line\nc last line\n', 'stdout: each step whole, in list order');
assert.equal(o.err, 'a on stderr\nb on stderr\nc on stderr\n', 'stderr kept apart from stdout, in list order');

// Steps sharing a tag never overlap; a step with other tags runs beside them.
const s = run([['chrome', 'a', '-', 'ok'], ['chrome,home:downloads', 'b', '-', 'ok'], ['launchd', 'c', 'start:a', 'ok']], ['--workers', '3']);
assert.ok(!s.with.a.includes('b') && !s.with.b.includes('a'), 'two steps that share chrome never overlap');
assert.ok(s.waited.c, 'a step sharing nothing with them runs beside them');

// A counted resource: two at once, never three.
const c = run([['chrome', 'a', 'start:b', 'ok'], ['chrome', 'b', 'start:a', 'ok'], ['chrome', 'c', '-', 'ok']], ['--workers', '3', '--limit', 'chrome=2']);
assert.ok(c.waited.a && c.waited.b, 'chrome=2 lets two run at once');
assert.ok(c.with.c.length < 2, 'never three');
// …and one worker stays with the list order: with as many chrome slots as workers, the first step is not held back
const w = run([['-', 'a', '-', 'ok'], ['chrome', 'b', 'start:a', 'ok'], ['chrome', 'c', '-', 'ok']], ['--workers', '2', '--limit', 'chrome=2']);
assert.ok(w.at('a') < w.at('c'), 'a counted resource as wide as the workers leaves one worker to the list order');

// An undeclared step (no shares, or "alone") runs with nothing beside it, and nothing listed after it starts first.
for (const tag of ['', 'alone']) {
  const u = run([['-', 'a', '-', 'ok'], [tag, 'b', '-', 'ok'], ['-', 'c', '-', 'ok']], ['--workers', '3']);
  assert.deepEqual(u.with.b, [], `a step declared "${tag}" starts with nothing running`);
  assert.ok(u.at('c') > u.end('b'), `nothing listed after a step declared "${tag}" starts before it ends`);
}

// One worker is today's serial run: each step starts alone, in list order.
const one = run([['-', 'a', '-', 'ok'], ['-', 'b', '-', 'ok']], ['--workers', '1']);
assert.ok(one.with.b.length === 0 && one.at('b') > one.end('a'), 'one worker runs one step at a time, in list order');

// Failures and skips come back in list order, as a serial run's FAILED and SKIPPED; a step that died without saying
// is named a failure, never lost.
const f = run([['-', 'a', 'end:c', 'fail'], ['-', 'b', '-', 'skip'], ['-', 'c', '-', 'fail'], ['-', 'd', '-', 'crash'], ['-', 'e', '-', 'skip']], ['--workers', '3']);
assert.equal(f.failed, 'a\nc\nstep 4 (d - crash) ended with exit 3 and no result\n', 'failures in list order, the silent one named');
assert.equal(f.detail, 'a why\nc why\n', 'and what each said, for the summary, in the same order');
assert.equal(f.skipped, 'b\ne\n', 'skips in list order');
// a project's own red, warned (bin/check-lib.sh project_bad), comes back the same way, for the closing lines
const wr = run([['-', 'a', 'end:b', 'warn'], ['-', 'b', '-', 'ok'], ['-', 'c', '-', 'warn']], ['--workers', '2']);
assert.equal(wr.warned, 'a\nc\n', 'warned steps in list order');
assert.equal(wr.failed, '', 'a warned step is no failure');
assert.equal(run([['-', 'a', '-', 'ok']]).failed, '', 'a green run has an empty failed list');

// Usage: no runner, or a bad worker count, is refused.
assert.equal(spawnSync('node', [SCHED, '--workers', '0', '--state', tmp, '--', RUNNER], { input: '' }).status, 2, 'zero workers is refused');
assert.equal(spawnSync('node', [SCHED, '--state', tmp], { input: '' }).status, 2, 'no runner is refused');

// A step past its ceiling is killed with its children, named red with ceiling and elapsed time, and noted for re-run.
{
  const dir = fs.mkdtempSync(path.join(tmp, 'ceil-')), state = path.join(dir, 'state'); fs.mkdirSync(state);
  const pidFile = path.join(dir, 'child.pid'), rerun = path.join(dir, 'rerun'), envFile = path.join(dir, 'env.json'), t0 = Date.now();
  const hang = path.join(dir, 'hang.mjs');
  fs.writeFileSync(hang, `import { spawn } from 'node:child_process'; import fs from 'node:fs';
const c = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
fs.writeFileSync(${JSON.stringify(envFile)}, JSON.stringify([process.env.TOOLKIT_STEP_STARTED, process.env.TOOLKIT_CHECK_STEP_CEILING_MS]));
fs.writeFileSync(${JSON.stringify(pidFile)}, String(c.pid)); setInterval(() => {}, 1000);`);
  const r = spawnSync('node', [SCHED, '--state', state, '--', process.execPath, hang], { input: '-\ts_hang\targ\n', encoding: 'utf8', timeout: 20000,
    env: { ...process.env, TOOLKIT_CHECK_STEP_CEILING_MS: '800', TOOLKIT_CHECK_RERUN_FILE: rerun } });
  assert.equal(r.status, 0, `the scheduler finished: ${r.stderr}`);
  const failed = fs.readFileSync(path.join(state, 'failed'), 'utf8');
  assert.match(failed, /step 1 \(s_hang arg\) killed: past its 0\.8 s ceiling, ran 0\.[89]|step 1 \(s_hang arg\) killed: past its 0\.8 s ceiling, ran 1\.\d s/, 'red, naming step, ceiling and elapsed');
  assert.equal(fs.readFileSync(rerun, 'utf8'), 's_hang\targ\n', 'noted for the one re-run');
  // (a step is told when it began and its ceiling, so a long part of it stops short of the kill: stepLeftMs)
  const [started, ceiling] = JSON.parse(fs.readFileSync(envFile, 'utf8'));
  assert.ok(Number(started) * 1000 >= t0 - 1000 && Number(started) * 1000 <= Date.now() && ceiling === '800', `a step's env names its start and its ceiling: ${started} ${ceiling}`);
  const pid = Number(fs.readFileSync(pidFile, 'utf8'));
  const alive = () => { try { process.kill(pid, 0); return true; } catch { return false; } };
  for (let i = 0; i < 40 && alive(); i++) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
  assert.equal(alive(), false, 'the step\'s child is not left running');
  assert.deepEqual(fs.readdirSync(path.join(state, 'pids')), [], 'no group pid is left recorded');
}

// A step killed at its ceiling still shows what it had said: a gate run through check-lib.sh held writes its output as it
// runs, and the kill's failure carries its last lines (PS2 review, 2026-12-15: a gate killed mid-run printed nothing).
{
  const dir = fs.mkdtempSync(path.join(tmp, 'held-')), state = path.join(dir, 'state'); fs.mkdirSync(state);
  const lib = path.join(HERE, '..', '..', 'bin', 'check-lib.sh'), gate = path.join(dir, 'gate.sh');
  fs.writeFileSync(gate, `FAIL=0; . "${lib}"; step "a gate (its title)"; held sh -c 'echo "gate: judged one project"; echo "gate: reading the second"; sleep 30'; echo "never: $OUT"\n`);
  const r = spawnSync('node', [SCHED, '--state', state, '--', 'sh', gate], { input: '-\ts_gate\n', encoding: 'utf8', timeout: 20000, env: { ...process.env, TOOLKIT_CHECK_STEP_CEILING_MS: '1500' } });
  assert.equal(r.status, 0, `the scheduler finished: ${r.stderr}`);
  const failed = fs.readFileSync(path.join(state, 'failed'), 'utf8');
  assert.match(failed, /^step 1 \(s_gate\) "a gate \(its title\)" killed: past its 1\.5 s ceiling/, 'the gate is killed at its ceiling, named by the title it had printed');
  assert.match(failed, /its last 2 line\(s\) before the kill:\n {4}gate: judged one project\n {4}gate: reading the second/, 'and its failure shows what it had said');
}

// A grandchild that left the step's group and holds its pipes cannot hold the scheduler: the killed step ends anyway.
{
  const dir = fs.mkdtempSync(path.join(tmp, 'esc-')), state = path.join(dir, 'state'); fs.mkdirSync(state);
  const pidFile = path.join(dir, 'esc.pid'), hang = path.join(dir, 'hang.mjs');
  fs.writeFileSync(hang, `import { spawn } from 'node:child_process'; import fs from 'node:fs';
const c = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'inherit', detached: true });
fs.writeFileSync(${JSON.stringify(pidFile)}, String(c.pid)); setInterval(() => {}, 1000);`);
  const t0 = Date.now();
  const r = spawnSync('node', [SCHED, '--state', state, '--', process.execPath, hang], { input: '-\ts_esc\n', encoding: 'utf8', timeout: 20000,
    env: { ...process.env, TOOLKIT_CHECK_STEP_CEILING_MS: '800' } });
  assert.equal(r.status, 0, `the scheduler finished: ${r.stderr}`);
  assert.ok(Date.now() - t0 < 10000, 'the scheduler did not wait on the escaped grandchild');
  assert.match(fs.readFileSync(path.join(state, 'failed'), 'utf8'), /killed/, 'the step is named killed');
  try { process.kill(Number(fs.readFileSync(pidFile, 'utf8')), 'SIGKILL'); } catch { /* gone */ }
}

// The longest step by its last run starts first, an unknown one counting as longest; the output stays in list order and
// each step's time is written back over the last.
{
  const { pick } = await import(pathToFileURL(SCHED).href);
  const P = [{ fields: ['a'] }, { fields: ['b'] }, { fields: ['c'] }], yes = () => true;
  assert.equal(pick(P, yes, null), 0, 'no durations: the list order');
  assert.equal(pick(P, yes, { a: 10, b: 500, c: 100 }), 1, 'the longest last run first');
  assert.equal(pick(P, yes, { a: 10, b: 500 }), 2, 'a step never timed counts as longest');
  assert.equal(pick(P, (s, j) => j !== 1, { a: 10, b: 500, c: 100 }), 2, 'only among the steps that may start');
  assert.equal(pick(P, yes, { a: 'x', b: {}, c: 100 }), 0, 'a value that is no number counts as unknown, never stalls');
  const dur = path.join(fs.mkdtempSync(path.join(tmp, 'dur-')), 'durations.json');
  // (half milliseconds: a run is timed in whole ones, so a step written back can never equal its last by chance; a step
  // seeded at 10 ms that ran in 10 failed the land's check, 2026-12-07)
  const was = { 'a\tstart:b\tok': 10.5, 'b\tstart:a\tok': 500.5, 'c\t-\tok': 100.5, 'd\t-\tok': 300.5, 'e\t-\tfail': 400.5 };
  fs.writeFileSync(dur, JSON.stringify(was));
  const d = run([['-', 'a', 'start:b', 'ok'], ['-', 'b', 'start:a', 'ok'], ['-', 'c', '-', 'ok'], ['-', 'd', '-', 'ok'], ['-', 'e', '-', 'fail']], ['--workers', '2', '--durations', dur]);
  assert.ok(d.waited.a && d.waited.b && ['c', 'd', 'e'].every((n) => d.at('a') < d.at(n)), `the lane starts the list's first, though it is the shortest, beside the longest: ${JSON.stringify(d.log)}`);
  assert.ok(d.at('b') < d.at('c') && d.at('b') < d.at('d'), 'the other worker starts the longest first');
  assert.equal(d.out, ['a', 'b', 'c', 'd', 'e'].map((n) => `${n} first line\n${n} last line\n`).join(''), 'the output still in list order');
  const next = JSON.parse(fs.readFileSync(dur, 'utf8'));
  assert.ok(['a\tstart:b', 'b\tstart:a', 'c\t-', 'd\t-'].every((n) => Number.isFinite(next[`${n}\tok`]) && next[`${n}\tok`] !== was[`${n}\tok`]), 'each green step\'s time written back');
  assert.equal(next['e\t-\tfail'], 400.5, 'a red step keeps its last time');
  // …and beside it the last few runs, each with the machine's load at its end, the oldest dropped; a red run is none
  const { RECENT } = await import(pathToFileURL(SCHED).href);
  assert.ok(next.recent['c\t-\tok'].length === 1 && next.recent['c\t-\tok'][0].ms === next['c\t-\tok'] && next.recent['c\t-\tok'][0].load > 0 && !next.recent['e\t-\tfail'], `a green run is kept with its load: ${JSON.stringify(next.recent)}`);
  fs.writeFileSync(dur, JSON.stringify({ recent: { 'c\t-\tok': Array.from({ length: RECENT }, (_, i) => ({ ms: i + 0.5, load: 1 })), 'z\tgone': [{ ms: 1, load: 1 }] } }));
  run([['-', 'c', '-', 'ok']], ['--durations', dur]);
  const { recent } = JSON.parse(fs.readFileSync(dur, 'utf8'));
  assert.ok(recent['c\t-\tok'].length === RECENT && recent['c\t-\tok'][0].ms === 1.5 && recent['z\tgone'].length === 1, `the oldest run is dropped, another step's are kept: ${JSON.stringify(recent)}`);
  // (a land's judged copies are a new folder each run: keyed as <run>, so the step keeps one time; a key naming one is dropped)
  const { keyOf } = await import(pathToFileURL(SCHED).href);
  const JD = path.join(tmp, 'judged'); process.env.TOOLKIT_JUDGED_DIR = JD;
  const dur2 = path.join(fs.mkdtempSync(path.join(tmp, 'dur-')), 'durations.json');
  assert.equal(keyOf({ fields: ['g', path.join(JD, 'frozen-1-ab', 'copies', 'p')] }), keyOf({ fields: ['g', path.join(JD, '0123abcd', 'p')] }), 'two runs\' judged folders, one key');
  delete process.env.TOOLKIT_JUDGED_DIR;
  fs.writeFileSync(dur2, JSON.stringify({ [`g\t${path.join(JD, 'frozen-9-zz', 'copies')}`]: 5.5, 'h\t-\tok': 7.5 }));
  run([['-', 'g', path.join(JD, 'frozen-2-cd', 'copies'), 'ok']], ['--durations', dur2], { TOOLKIT_JUDGED_DIR: JD });
  const kept = JSON.parse(fs.readFileSync(dur2, 'utf8'));
  assert.deepEqual(Object.keys(kept).filter((k) => k !== 'recent').sort(), ['g\t<run>\tok', 'h\t-\tok'], `a run's folder keyed as <run>, the old run-bound key dropped: ${JSON.stringify(kept)}`);
}

{
  // what a step has left: its ceiling less the time since it began, less a thirtieth kept to clean up
  const { stepLeftMs } = await import('./ceiling.mjs');
  const keep = [process.env.TOOLKIT_STEP_STARTED, process.env.TOOLKIT_CHECK_STEP_CEILING_MS];
  process.env.TOOLKIT_CHECK_STEP_CEILING_MS = '1800000'; process.env.TOOLKIT_STEP_STARTED = '1000';
  assert.equal(stepLeftMs(1000 * 1000 + 600000), 1800000 - 600000 - 60000, 'ten minutes in: twenty left, less a minute');
  delete process.env.TOOLKIT_STEP_STARTED;
  assert.equal(stepLeftMs(), 1800000 - 60000, 'with no start set: the whole ceiling, less the margin');
  for (const [k, v] of [['TOOLKIT_STEP_STARTED', keep[0]], ['TOOLKIT_CHECK_STEP_CEILING_MS', keep[1]]]) if (v === undefined) delete process.env[k]; else process.env[k] = v;
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log('ok check scheduler: 43 assertions');
