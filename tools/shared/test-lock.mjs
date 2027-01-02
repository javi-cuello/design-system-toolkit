#!/usr/bin/env node
// lock.mjs: one measuring run at a time; a waiter says who holds it; a holder that dies lets go at once.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
process.env.TOOLKIT_LOCK_DIR = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-')));
delete process.env.TOOLKIT_LOCK_HELD;
process.env.TOOLKIT_LOCK_SLOTS = '1';
const { holder } = await import('./lock.mjs');
const LOCK = path.join(HERE, 'lock.mjs');
const env = { ...process.env };
const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); };

assert.equal(holder(), null, 'free to begin with');

// two runs: the second waits for the first, says who it waits for, and both finish in turn
const a = spawn('node', [LOCK, '--run', 'first run', '--', 'sh', '-c', 'echo start-a; sleep 2; echo end-a'], { env });
let aOut = ''; a.stdout.on('data', (d) => { aOut += d; });
await until(() => aOut.includes('start-a'));
assert.equal(holder().what, 'first run', 'the holder is named');
const t0 = Date.now();
const b = spawnSync('node', [LOCK, '--run', 'second run', '--', 'sh', '-c', 'echo b; ps -o nice= -p $$'], { env, encoding: 'utf8' });
assert.ok(Date.now() - t0 > 1000, 'the second run waited for the first');
assert.match(b.stderr, /waiting for first run \(pid \d+/, 'and said who held the lock');
assert.equal(b.stdout.split('\n')[1].trim(), '10', 'the run is niced');
await new Promise((r) => a.on('close', r));
assert.match(aOut, /start-a\nend-a/);
await until(() => !holder()); // (its helper ends a moment after the run it served)
assert.equal(holder(), null, 'both released');

// a holder killed outright (no cleanup of its own) lets go: the system frees the lock, nothing is left to take over
// (its name is written a moment after the lock is taken; until then holder() says 'a run', pid 0). That moment is held
// open 300 ms by a stand-in python3 first on PATH, running lock.mjs's own helper with a holder note's write paused: a
// wait that took 'a run' for the holder passed here and failed only on CI's slower runner (report 0ed68aaf)
const slow = fs.mkdtempSync(path.join(os.tmpdir(), 'lock-slow-')), real = spawnSync('python3', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' }).stdout.trim();
fs.writeFileSync(path.join(slow, 'python3'), `#!${real}
import sys, time, builtins
code, sys.argv = sys.argv[2], ['-c'] + sys.argv[3:]
opened = builtins.open
def paused(f, mode='r', *a, **k):
  if 'w' in mode and str(f).endswith('.json'): time.sleep(0.3)
  return opened(f, mode, *a, **k)
builtins.open = paused
exec(compile(code, '<hold>', 'exec'), {'__name__': '__main__'})
`, { mode: 0o755 });
const k = spawn('node', [LOCK, '--run', 'killed', '--', 'sleep', '30'], { env: { ...env, PATH: `${slow}${path.delimiter}${process.env.PATH}` }, detached: true });
await until(() => (holder() || {}).pid === k.pid);
assert.equal(holder().what, 'killed');
process.kill(k.pid, 'SIGKILL'); // the node holder alone: its lock child sees the pipe close and lets go
await until(() => holder() === null);
assert.equal(holder(), null, 'a killed holder holds nothing');
try { process.kill(-k.pid, 'SIGKILL'); } catch { /* the sleep it left, if any */ }
const after = spawnSync('node', [LOCK, '--run', 'after', '--', 'echo', 'ran'], { env, encoding: 'utf8', timeout: 10000 });
assert.equal(after.stdout.trim(), 'ran', 'and the next run goes straight through');
fs.rmSync(slow, { recursive: true, force: true });

// a child of a holder never waits
const c = spawnSync('node', [LOCK, '--run', 'outer', '--', 'node', LOCK, '--run', 'inner', '--', 'echo', 'nested'], { env, encoding: 'utf8', timeout: 10000 });
assert.equal(c.stdout.trim(), 'nested', 'a run inside a held run goes straight through');
assert.equal(spawnSync('node', [LOCK, '--run', 'x', '--', 'sh', '-c', 'exit 3'], { env }).status, 3, "the command's exit code is the lock's");

// a lock that cannot be opened: the run goes ahead, said
const ro = spawnSync('node', [LOCK, '--run', 'x', '--', 'echo', 'unlocked'], { env: { ...env, TOOLKIT_LOCK_DIR: '/dev/null/nope' }, encoding: 'utf8', timeout: 10000 });
assert.equal(ro.stdout.trim(), 'unlocked', 'it runs');
assert.match(ro.stderr, /running without it/, 'and says it ran unlocked');
// two slots: two runs go side by side, a third waits for one of them
const env2 = { ...env, TOOLKIT_LOCK_SLOTS: '2' };
const held = path.join(process.env.TOOLKIT_LOCK_DIR, 'held'); fs.writeFileSync(held, '');
const holds = (name) => spawn('node', [LOCK, '--run', name, '--', 'sh', '-c', `while [ -e "${held}" ]; do sleep 0.05; done`], { env: env2 });
const s1 = holds('slot one'), s2 = holds('slot two');
await until(() => spawnSync('node', [LOCK, '--who'], { env: env2, encoding: 'utf8' }).stdout.startsWith('2 of 2 slots held')); // side by side
// (the holders keep their slots until the third has said it waits, never for a stated time: with 3 s each, a slow machine
// started the third as a slot came free, and it had nobody to wait for: CI, 2026-12-26)
const s3 = spawn('node', [LOCK, '--run', 'third', '--', 'echo', 'third'], { env: env2 });
let s3Out = '', s3Err = ''; s3.stdout.on('data', (d) => { s3Out += d; }); s3.stderr.on('data', (d) => { s3Err += d; });
await until(() => /waiting for slot/.test(s3Err));
const early = s3Out; fs.rmSync(held);
await Promise.all([s1, s2, s3].map((s) => new Promise((r) => (s.exitCode !== null ? r() : s.on('close', r)))));
assert.match(s3Err, /waiting for slot (one|two)/, 'a third run waits while both slots are held, and names a holder');
assert.ok(early === '' && s3Out === 'third\n', `it runs once one is let go: "${early}" then "${s3Out}"`);
// checks and lands take slot 0 alone: a second waits for the first even with a slot free
const { hold, release } = await import('./lock.mjs');
// every slot let go first: a run's lock-holding child can outlive its 'close' by a moment, and a measure that finds
// slot 1 still held takes slot 0 (CI, 2026-12-05: the measure held slot 0 and the assertion below failed)
await until(() => spawnSync('node', [LOCK, '--who'], { env: env2, encoding: 'utf8' }).stdout.startsWith('free'));
const l1 = spawn('node', [LOCK, '--run', 'a measure', '--', 'sleep', '3'], { env: env2 });
await until(() => spawnSync('node', [LOCK, '--who'], { env: env2, encoding: 'utf8' }).stdout.startsWith('1 of 2 slots held'));
process.env.TOOLKIT_LOCK_SLOTS = '2';
assert.equal(holder({ first: true }), null, 'a measure leaves slot 0 to checks and lands while another slot is free');
process.env.TOOLKIT_LOCK_SLOTS = '1';
const firstScript = `const { hold, release } = await import(${JSON.stringify(path.join(HERE, 'lock.mjs'))}); await hold('land one', { first: true }); await new Promise((r) => setTimeout(r, 2500)); release();`;
const lands = [0, 1].map(() => spawn('node', ['--input-type=module', '-e', firstScript], { env: env2 }));
const t3 = Date.now();
await Promise.all(lands.map((s) => new Promise((r) => s.on('close', r))));
assert.ok(Date.now() - t3 > 4500, 'two lands run in turn, though a measure holds only one of two slots');
await new Promise((r) => (l1.exitCode !== null ? r() : l1.on('close', r)));
// a long holder gives its slot to a waiter between pieces of work, and gets it back: no run keeps a slot for hours
{ const { yieldIfWanted, wanted, worked, waiters: waiting, holder: who } = await import('./lock.mjs');
  assert.equal(await hold('long run'), true, 'the long run holds the one slot');
  assert.equal(wanted(), null, 'no one waits yet');
  const w = spawn('node', [LOCK, '--run', 'short run', '--', 'sh', '-c', 'echo ran; sleep 1'], { env });
  let wOut = ''; w.stdout.on('data', (d) => { wOut += d; });
  // a slot just taken is not given up before a piece of work is done under it (2026-12-18: holders taking a slot back
  // gave it up at once while anyone waited, and no component was read for an hour)
  await until(() => waiting().length);
  assert.equal(wanted(), null, 'a waiter does not take a slot from a holder that has done no work under it');
  worked();
  await until(() => wanted());
  assert.match(wanted().what, /short run/, 'the waiter is seen');
  const said = []; const t4 = Date.now();
  assert.equal(await yieldIfWanted('long run', { say: (l) => said.push(l) }), true, 'the holder yields');
  assert.ok(wOut.includes('ran'), 'the waiter ran in between');
  assert.match(said.join('\n'), /giving the slot to short run/, 'and the yield is said');
  assert.equal(who()?.what, 'long run', 'the holder has the slot again');
  assert.ok(Date.now() - t4 < 15000, 'promptly');
  const w2 = spawn('node', [LOCK, '--run', 'second run', '--', 'true'], { stdio: 'ignore', env });
  await until(() => waiting().length);
  assert.equal(wanted(), null, 'and owes a piece of work under it before it yields again');
  worked();
  await until(() => wanted());
  assert.equal(await yieldIfWanted('long run'), true, 'which done, it yields to the next waiter');
  await new Promise((r) => (w2.exitCode !== null ? r() : w2.on('close', r)));
  worked();
  assert.equal(await yieldIfWanted('long run'), false, 'with no one waiting it keeps the slot');
  release(); await new Promise((r) => (w.exitCode !== null ? r() : w.on('close', r)));
  fs.writeFileSync(path.join(process.env.TOOLKIT_LOCK_DIR, 'want-999999.json'), JSON.stringify({ pid: 999999, what: 'gone', first: false, at: 0 }));
  assert.equal((await import('./lock.mjs')).waiters().length, 0, 'a dead waiter is no one');
  assert.equal(fs.readdirSync(process.env.TOOLKIT_LOCK_DIR).filter((f) => f.startsWith('want-')).length, 0, 'no waiter note is left behind'); }
// a measure never takes slot 0 while a check or land waits for it (a live want note with first)
{ const env3 = { ...env, TOOLKIT_LOCK_SLOTS: '2' };
  const m1 = spawn('node', [LOCK, '--run', 'measure one', '--', 'sleep', '4'], { env: env3 });
  await until(() => spawnSync('node', [LOCK, '--who'], { env: env3, encoding: 'utf8' }).stdout.startsWith('1 of 2 slots held'));
  const landPid = spawn('sleep', ['30']); // stands for a land waiting on slot 0
  const note = path.join(process.env.TOOLKIT_LOCK_DIR, `want-${landPid.pid}.json`);
  fs.writeFileSync(note, JSON.stringify({ first: true, pid: landPid.pid, what: 'bin/land x', at: Date.now() }));
  const t5 = Date.now();
  const m2 = spawnSync('node', [LOCK, '--run', 'measure two', '--', 'echo', 'two'], { env: env3, encoding: 'utf8', timeout: 20000 });
  assert.equal(m2.stdout.trim(), 'two', 'the second measure runs in the end');
  assert.ok(Date.now() - t5 > 2500, 'but only once measure one let slot 1 go, not in slot 0 the land waits for');
  const old = new Date(Date.now() - 240000); fs.utimesSync(note, old, old);
  assert.equal((await import('./lock.mjs')).waiters().length, 0, 'a note untouched for minutes is no one, even under a live (reused) pid');
  fs.writeFileSync(note, JSON.stringify({ first: true, pid: landPid.pid, what: 'bin/land x', at: 0 })); fs.utimesSync(note, old, old);
  const m3 = spawnSync('node', [LOCK, '--run', 'measure three', '--', 'echo', 'three'], { env: env3, encoding: 'utf8', timeout: 20000 });
  assert.equal(m3.stdout.trim(), 'three', 'and a stale note does not keep slot 0 from a measure');
  landPid.kill(); fs.rmSync(note, { force: true });
  await new Promise((r) => (m1.exitCode !== null ? r() : m1.on('close', r))); }
// a draw's file lock (holdKey): two holders of one key run in turn, the second saying whom it waits for; two keys side
// by side; none touches the slots, and the holder's end lets it go
{ const holdIn = (key, what, ms) => spawn('node', ['--input-type=module', '-e', `const { holdKey } = await import(${JSON.stringify(path.join(HERE, 'lock.mjs'))}); const t = Date.now(); await holdKey('draw', ${JSON.stringify(key)}, ${JSON.stringify(what)}, { say: (l) => console.log(l) }); console.log('held after ' + (Date.now() - t)); await new Promise((r) => setTimeout(r, ${ms}));`], { env });
  const outOf = (c) => { let o = ''; c.stdout.on('data', (d) => { o += d; }); return () => o; };
  const ended = (c) => new Promise((r) => (c.exitCode !== null ? r() : c.on('close', r)));
  const a1 = holdIn('FILE-A', 'draw one into A', 2500), a1o = outOf(a1);
  await until(() => a1o().includes('held after'));
  const t6 = Date.now();
  const a2 = holdIn('FILE-A', 'draw two into A', 0), a2o = outOf(a2), b1 = holdIn('FILE-B', 'draw into B', 0), b1o = outOf(b1);
  await ended(b1);
  assert.ok(Date.now() - t6 < 2000 && /held after/.test(b1o()), 'a draw into another file holds its own at once');
  assert.equal(holder(), null, 'and a file lock takes no measuring slot');
  await ended(a2);
  assert.ok(Date.now() - t6 > 1500, 'a second draw into the same file waits for the first');
  assert.match(a2o(), /draw lock on FILE-A: waiting for draw one into A \(pid \d+/, 'and says whom it waits for');
  await ended(a1);
  const k = holdIn('FILE-A', 'killed', 30000), ko = outOf(k);
  await until(() => ko().includes('held after'));
  k.kill('SIGKILL');
  const a3 = holdIn('FILE-A', 'after the kill', 0), a3o = outOf(a3);
  await ended(a3);
  assert.match(a3o(), /held after/, 'a holder killed outright lets its file go'); }
// a probe's moment on slot 1 (holder(), bin/check --who) never pushes a measure into slot 0 (CI, 2026-12-16). The slot
// helper is run with its own sleep standing for the clock: slot 1 is let go at its Nth wait, so no load moves the case
// (timed on the wall, 1.3 s of a 1.8 s grace, it failed on a loaded runner: report 810f450e)
{ const { HOLD } = await import('./lock.mjs');
  const taken = (freeAt) => { const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-probe-')));
    const f = (n) => path.join(d, n), one = f('toolkit-measure.1.flock'), oneInfo = f('toolkit-measure.1.holder.json'), zero = f('toolkit-measure.flock'), zeroInfo = f('toolkit-measure.holder.json');
    const clock = `import time,fcntl\nheld=open(${JSON.stringify(one)},"a"); fcntl.flock(held,fcntl.LOCK_EX); waits=[0]\ndef passes(s):\n  waits[0]+=1\n  if waits[0]==${freeAt}: held.close()\n  if waits[0]>20: raise SystemExit(3)\ntime.sleep=passes\n`;
    const r = spawnSync('python3', ['-c', clock + HOLD, JSON.stringify({ pid: process.pid, at: Date.now(), what: 'a measure' }), d, zeroInfo, one, oneInfo, zero, zeroInfo], { input: '', encoding: 'utf8' });
    return path.basename((/held (.*)/.exec(r.stdout) || [])[1] || `none (${r.status}: ${r.stderr})`); };
  for (const n of [1, 2, 3, 4]) assert.equal(taken(n), 'toolkit-measure.1.flock', `a measure that met slot 1 busy for ${n} pass(es) takes slot 1 once free, leaving slot 0`);
  assert.equal(taken(99), 'toolkit-measure.flock', 'and one that meets it busy past the grace takes slot 0'); }
// slots go to waiters oldest first: a measure takes no free slot while an older measure waits (2026-12-18: a slot given
// up went to whichever waiter asked first, and a 2-component read waited 75 min behind later ones)
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-fifo-')));
  const e = { ...process.env, TOOLKIT_LOCK_DIR: d, TOOLKIT_LOCK_SLOTS: '2' };
  const older = spawn('sleep', ['30']); // stands for a measure waiting since a minute ago
  const note = path.join(d, `want-${older.pid}.json`);
  fs.writeFileSync(note, JSON.stringify({ first: false, pid: older.pid, what: 'an older read', at: Date.now() - 60000 }));
  const m = spawn('node', [LOCK, '--run', 'a newer read', '--', 'echo', 'newer'], { env: e });
  let mOut = '', mErr = ''; m.stdout.on('data', (x) => { mOut += x; }); m.stderr.on('data', (x) => { mErr += x; });
  await new Promise((r) => setTimeout(r, 2500));
  assert.equal(mOut, '', 'a newer measure leaves a free slot to an older waiter');
  assert.match(mErr, /a slot is free, and goes first to an older read/, 'and says whom it lets go first');
  fs.rmSync(note); older.kill();
  await new Promise((r) => (m.exitCode !== null ? r() : m.on('close', r)));
  assert.equal(mOut.trim(), 'newer', 'and takes it once that waiter is gone'); }
// each wait is written where bin/status and the closing pass read it, who waits and since when, and one past ten
// minutes is named with its holder, read of the lock then (longWaits)
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-waits-')));
  const e = { ...process.env, TOOLKIT_LOCK_DIR: d, TOOLKIT_LOCK_SLOTS: '1' };
  const h = spawn('node', [LOCK, '--run', 'the holder', '--', 'sleep', '30'], { stdio: 'ignore', env: e });
  await until(() => fs.existsSync(path.join(d, 'toolkit-measure.holder.json')));
  const w = spawn('node', [LOCK, '--run', 'a waiting read', '--', 'true'], { env: e });
  const wNote = path.join(d, `want-${w.pid}.json`), read = () => { try { return JSON.parse(fs.readFileSync(wNote, 'utf8')); } catch { return null; } };
  await until(() => read());
  const was = process.env.TOOLKIT_LOCK_DIR; process.env.TOOLKIT_LOCK_DIR = d;
  const { longWaits } = await import('./lock.mjs');
  assert.deepEqual(longWaits(), [], 'a wait under ten minutes is not named');
  const lines = longWaits(10, Date.now() + 11 * 60000);
  assert.equal(lines.length, 1, 'one past ten minutes is');
  assert.match(lines[0], /a waiting read \(pid \d+.*has waited 1[01] min, for the holder \(pid \d+/, 'with how long and its holder');
  // bin/status says it, plan or none
  const st = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', path.join(d, 'no-plan.md')], { env: { ...e, TOOLKIT_LOCK_DIR: d }, encoding: 'utf8' });
  assert.doesNotMatch(st.stdout, /measuring lock/, 'bin/status names no wait under ten minutes');
  const n = read(); fs.writeFileSync(wNote, JSON.stringify({ ...n, at: n.at - 11 * 60000 }));
  const st2 = spawnSync(process.execPath, [path.join(HERE, 'status.mjs'), '--plan', path.join(d, 'no-plan.md')], { env: { ...e, TOOLKIT_LOCK_DIR: d }, encoding: 'utf8' });
  assert.match(st2.stdout.replace(/\n  /g, ' '), /measuring lock: a waiting read .* has waited 1[01] min, for the holder/, 'bin/status names a wait past ten minutes and its holder');
  process.env.TOOLKIT_LOCK_DIR = was;
  h.kill(); await new Promise((r) => (w.exitCode !== null ? r() : w.on('close', r))); }
// under load (tools/shared/busy.mjs), three measures sharing one slot each read on every turn of it, and all finish: no
// slot goes round with nothing read
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-load-')));
  const e = { ...process.env, TOOLKIT_LOCK_DIR: d, TOOLKIT_LOCK_SLOTS: '1' };
  const { busy } = await import('./busy.mjs');
  const stop = busy(Math.max(2, Math.floor(os.cpus().length / 2)), { seconds: 90 });
  // eval.mjs's loop, a piece a turn: wanted() before each piece, yieldIfWanted, worked() after it
  const measure = (name) => spawn(process.execPath, ['--input-type=module', '-e', `const l = await import(${JSON.stringify(path.join(HERE, 'lock.mjs'))}); const say = () => {};
    await l.hold(${JSON.stringify(name)}, { say }); let empty = 0, since = 0;
    for (let i = 0; i < 3;) { if (l.wanted()) { if (!since) empty++; if (await l.yieldIfWanted(${JSON.stringify(name)}, { say })) { since = 0; continue; } }
      const t = Date.now() + 400; while (Date.now() < t); i++; since++; l.worked?.(); }
    l.release(); console.log(JSON.stringify({ empty }));`], { env: e, stdio: ['ignore', 'pipe', 'inherit'] });
  const t7 = Date.now();
  const outs = await Promise.all(['one', 'two', 'three'].map((n) => { const c = measure(n); let o = ''; c.stdout.on('data', (x) => { o += x; }); return new Promise((r) => c.on('close', () => r(o))); }));
  stop();
  const empties = outs.map((o) => { try { return JSON.parse(o.trim()).empty; } catch { return -1; } });
  assert.deepEqual(empties, [0, 0, 0], 'no measure gives up a turn of the slot before reading on it');
  assert.ok(Date.now() - t7 < 80000, 'and all three finish'); }
// a short read (eval.mjs --self <one component>, no panel) takes a slot of its own: it never queues behind a check's
// slot 0, a land waiting for it, or an older measure, and gives that slot to no long waiter; two short reads take it in
// turn (2026-12-18: a one-component eval waited 20+ min behind a land's bin/check and panel reads)
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-short-')));
  const e = { ...process.env, TOOLKIT_LOCK_DIR: d, TOOLKIT_LOCK_SLOTS: '1' };
  const check = spawn('node', ['--input-type=module', '-e', `const { hold } = await import(${JSON.stringify(path.join(HERE, 'lock.mjs'))}); await hold('bin/check', { first: true }); console.log('held'); await new Promise((r) => setTimeout(r, 30000));`], { env: e, stdio: ['ignore', 'pipe', 'ignore'] });
  await new Promise((r) => check.stdout.once('data', r));
  const older = spawn('sleep', ['30']); // stands for a panel read waiting since a minute ago
  fs.writeFileSync(path.join(d, `want-${older.pid}.json`), JSON.stringify({ first: false, pid: older.pid, what: 'a panel read', at: Date.now() - 60000 }));
  const shortIn = (what, ms) => spawn('node', ['--input-type=module', '-e', `const l = await import(${JSON.stringify(path.join(HERE, 'lock.mjs'))}); const t = Date.now(); await l.hold(${JSON.stringify(what)}, { short: true, say: (x) => console.log(x) }); l.worked(); console.log('held after ' + (Date.now() - t)); await new Promise((r) => setTimeout(r, 1500)); console.log('wanted ' + !!l.wanted()); await new Promise((r) => setTimeout(r, ${ms})); l.release();`], { env: e, stdio: ['ignore', 'pipe', 'ignore'] });
  const outOf = (c) => { let o = ''; c.stdout.on('data', (x) => { o += x; }); return () => o; };
  const s1 = shortIn('one read', 2500), s1o = outOf(s1);
  await until(() => /held after/.test(s1o()));
  const ms = +(s1o().match(/held after (\d+)/) || [])[1];
  assert.ok(ms < 3000, `a short read holds its slot within seconds though a check holds slot 0 and an older measure waits (${ms} ms)`);
  const waiter = spawn('node', [LOCK, '--run', 'a long waiter', '--', 'true'], { env: e, stdio: 'ignore' });
  const s2 = shortIn('another read', 0), s2o = outOf(s2);
  await until(() => /wanted/.test(s1o()));
  assert.match(s1o(), /wanted false/, 'and gives its slot to no long waiter');
  await new Promise((r) => (s2.exitCode !== null ? r() : s2.on('close', r)));
  assert.match(s2o(), /waiting for one read \(pid \d+/, 'a second short read waits for the first, saying for whom');
  assert.ok(+(s2o().match(/held after (\d+)/) || [])[1] > 1500, 'and holds the slot once the first lets it go');
  assert.match(spawnSync('node', [LOCK, '--who'], { env: e, encoding: 'utf8' }).stdout, /1 of 1 slots held/, 'the short slot is none of the measuring slots');
  check.kill(); older.kill(); waiter.kill(); await new Promise((r) => (s1.exitCode !== null ? r() : s1.on('close', r))); }
// a short read whose short slot is held takes a measuring slot the measure rules would give it, never slot 0 (a check
// or land arriving after it would wait out the whole read), whichever frees first, still leaving no want note and
// yielding to no one; holder.json, --who and longWaits say which slot and that a short read holds it (2026-12-19: one
// short read ran 16 min and the next waited 12+ min for the short slot while measuring slots 0, 1 and 2 were all free)
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-shortfall-')));
  const e = { ...process.env, TOOLKIT_LOCK_DIR: d, TOOLKIT_LOCK_SLOTS: '3' };
  const f = (n) => path.join(d, n), SHORT = f('toolkit-measure.short.flock'), S0 = f('toolkit-measure.flock');
  const grab = (file) => { const c = spawn('python3', ['-c', 'import fcntl,sys,time\nf=open(sys.argv[1],"a"); fcntl.flock(f,fcntl.LOCK_EX); print("in",flush=True); time.sleep(60)', file], { stdio: ['ignore', 'pipe', 'ignore'] }); return new Promise((r) => c.stdout.once('data', () => r(c))); };
  const drop = (c) => { c.kill('SIGKILL'); return new Promise((r) => (c.exitCode !== null || c.signalCode ? r() : c.on('close', r))); };
  // (held, it says `wanted` once it sees a live waiter: a test writes the waiter's note first, then waits for the line)
  // (and it stops looking once this test is gone: one killed midway left it running for days, 2026-12-19)
  const shortIn = (what) => { const c = spawn('node', ['--input-type=module', '-e', `const parent = process.ppid; const l = await import(${JSON.stringify(path.join(HERE, 'lock.mjs'))}); const t = Date.now(); await l.hold(${JSON.stringify(what)}, { short: true, say: (x) => console.log(x) }); l.worked(); console.log('held after ' + (Date.now() - t)); while (process.ppid === parent && !l.waiters().length) await new Promise((r) => setTimeout(r, 100)); console.log('wanted ' + !!l.wanted()); await new Promise((r) => setTimeout(r, 30000));`], { env: e, stdio: ['ignore', 'pipe', 'ignore'] }); let o = ''; c.stdout.on('data', (x) => { o += x; }); return { c, out: () => o }; };
  const info = (n) => { try { return JSON.parse(fs.readFileSync(f(n), 'utf8')); } catch { return null; } };
  const who = () => spawnSync('node', [LOCK, '--who'], { env: e, encoding: 'utf8' }).stdout;
  const end = async (r) => { r.c.kill(); await new Promise((x) => (r.c.exitCode !== null || r.c.signalCode ? x() : r.c.on('close', x))); for (const n of fs.readdirSync(d)) if (n.endsWith('.holder.json')) fs.rmSync(f(n)); };
  const pause = (ms) => new Promise((x) => setTimeout(x, ms));
  const waiter = (what, at, first = false) => { const p = spawn('sleep', ['60']); fs.writeFileSync(f(`want-${p.pid}.json`), JSON.stringify({ first, pid: p.pid, what, at })); return p; };
  const zeroFree = () => spawnSync('python3', ['-c', 'import fcntl,sys\nf=open(sys.argv[1],"a")\ntry: fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)\nexcept OSError: sys.exit(1)', S0]).status === 0;
  // short slot free: it takes the short slot, as before, though an older measure waits and every measuring slot is free
  const older = waiter('an older read', Date.now() - 60000);
  let r = shortIn('a free short read');
  await until(() => /held after/.test(r.out()));
  assert.equal(info('toolkit-measure.short.holder.json')?.slot, 'short', 'a short read takes the free short slot beside an older measure waiter, its note saying so');
  assert.match(who(), /^free; the short slot by a free short read/, 'and --who names the short slot, the measuring slots free');
  await end(r);
  // short slot held: an older measure waiter keeps it off the free measuring slots
  const hs = await grab(SHORT);
  r = shortIn('a fallen-back read');
  await pause(2500);
  assert.doesNotMatch(r.out(), /held after/, 'an older measure waiter keeps a short read off the measuring slots');
  older.kill(); fs.rmSync(f(`want-${older.pid}.json`));
  // that waiter gone, it takes slot 1 at once, and yields it to no live waiter
  await until(() => /held after/.test(r.out()));
  assert.equal(info('toolkit-measure.1.holder.json')?.slot, 1, 'then slot 1, the measure rules\' first, its note saying so');
  assert.match(who(), /slot 1 by a fallen-back read .*, a short read/, '--who names the slot and that a short read holds it');
  const later = waiter('a later read', Date.now());
  await until(() => /wanted/.test(r.out()));
  assert.match(r.out(), /wanted false/, 'a short read in a measuring slot yields to no live waiter');
  later.kill(); fs.rmSync(f(`want-${later.pid}.json`));
  await end(r);
  // short slot and slots 1 and 2 held, slot 0 free: it waits, no want note, never in slot 0, then takes whichever of
  // the others frees first (slot 2 here, the later in the measures' order)
  const h1 = await grab(f('toolkit-measure.1.flock')), h2 = await grab(f('toolkit-measure.2.flock'));
  r = shortIn('a waiting read');
  await pause(3000);
  assert.doesNotMatch(r.out(), /held after/, 'a short read never takes slot 0, free or not');
  assert.ok(zeroFree(), 'slot 0 is left free');
  assert.equal(fs.readdirSync(d).filter((n) => n.startsWith('want-')).length, 0, 'and it leaves no want note for a long holder to yield to');
  { // (report 6952a768: a short read's long wait was named nowhere)
    const was = process.env.TOOLKIT_LOCK_DIR; process.env.TOOLKIT_LOCK_DIR = d;
    const { longWaits, waiters } = await import('./lock.mjs'), named = longWaits(10, Date.now() + 11 * 60000), soon = longWaits(), wants = waiters();
    process.env.TOOLKIT_LOCK_DIR = was;
    assert.equal(named.length, 1, 'a short read waiting past ten minutes is named, once');
    assert.match(named[0], /a waiting read \(pid \d+.*, a short read\) has waited 1[01] min, for .* in the short slot/, 'and for whom, the short slot\'s holder');
    assert.deepEqual([soon, wants], [[], []], 'under ten minutes it is not, and no holder reads it as a want'); }
  await drop(h2);
  await until(() => /held after/.test(r.out()));
  assert.equal(fs.readdirSync(d).filter((n) => n.startsWith('short-want-')).length, 0, 'its note goes once it holds');
  assert.equal(info('toolkit-measure.2.holder.json')?.slot, 2, 'it takes the slot that freed first, slot 2 here');
  // longWaits names the short read holding a measuring slot as such
  const h0 = await grab(S0), long = waiter('a long waiter', Date.now());
  const was = [process.env.TOOLKIT_LOCK_DIR, process.env.TOOLKIT_LOCK_SLOTS]; process.env.TOOLKIT_LOCK_DIR = d; process.env.TOOLKIT_LOCK_SLOTS = '3';
  const lines = (await import('./lock.mjs')).longWaits(10, Date.now() + 11 * 60000);
  [process.env.TOOLKIT_LOCK_DIR, process.env.TOOLKIT_LOCK_SLOTS] = was;
  assert.match(lines.join('\n'), /a long waiter .* for a waiting read \(pid \d+.*, a short read\)/, 'longWaits names a short read holding a measuring slot, and says it is one');
  long.kill(); await end(r); await drop(h0); await drop(h1); await drop(hs); }
// a waiter under a Claude Code shell call records its wait by session and by its call's print, live while it waits and
// as a ledger line once taken, so the agent deadline takes the wait off the agent's minutes (report f53e5239)
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-calls-')));
  const e = { ...process.env, TOOLKIT_LOCK_DIR: d, TOOLKIT_LOCK_SLOTS: '1', CLAUDE_PID: '1', CLAUDE_CODE_SESSION_ID: 'call-session' };
  const h = spawn('node', [LOCK, '--run', 'the holder', '--', 'sleep', '3'], { stdio: 'ignore', env: e });
  await until(() => fs.existsSync(path.join(d, 'toolkit-measure.holder.json')));
  const cmd = `node ${LOCK} --run 'a read' -- true`, q = cmd.replace(/'/g, `'"'"'`);
  // the shell call as Claude Code runs it (ps of a Bash call, 2026-12-20)
  const w = spawn('/bin/sh', ['-c', `true && eval '${q}' < /dev/null && pwd -P >| ${path.join(d, 'x-cwd')}`], { env: e, stdio: 'ignore' });
  const was = process.env.TOOLKIT_LOCK_DIR; process.env.TOOLKIT_LOCK_DIR = d;
  const { lockWaits, callPrint } = await import('./lock.mjs');
  await until(() => lockWaits().length > 0);
  const live = lockWaits();
  assert.deepEqual([live[0]?.session, live[0]?.call, live[0]?.end], ['call-session', callPrint(cmd), null], 'a live wait carries its session and call');
  await new Promise((r) => w.on('close', r)); await new Promise((r) => (h.exitCode !== null ? r() : h.on('close', r)));
  const done = lockWaits();
  assert.equal(done.length, 1, 'once taken, one ledger line');
  assert.equal(done[0].call, callPrint(cmd), 'by the same call');
  assert.ok(done[0].end - done[0].at > 1000, 'spanning the wait');
  process.env.TOOLKIT_LOCK_DIR = was; }
// a waiter killed while it waits (a Bash call's timeout or TaskStop sends SIGTERM) records its wait, then exits 143
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-killed-')));
  const e = { ...process.env, TOOLKIT_LOCK_DIR: d, TOOLKIT_LOCK_SLOTS: '1', CLAUDE_PID: '1', CLAUDE_CODE_SESSION_ID: 'kill-session' };
  const h = spawn('node', [LOCK, '--run', 'the holder', '--', 'sleep', '30'], { stdio: 'ignore', env: e });
  await until(() => fs.existsSync(path.join(d, 'toolkit-measure.holder.json')));
  const cmd = `node ${LOCK} --run 'a killed read' -- true`, q = cmd.replace(/'/g, `'"'"'`);
  const w = spawn('/bin/sh', ['-c', `true && eval '${q}' < /dev/null && pwd -P >| ${path.join(d, 'x-cwd')}`], { env: e, stdio: 'ignore' });
  const was = process.env.TOOLKIT_LOCK_DIR; process.env.TOOLKIT_LOCK_DIR = d;
  const { lockWaits, callPrint } = await import('./lock.mjs');
  await until(() => lockWaits().length > 0);
  const pid = lockWaits()[0]?.pid, code = new Promise((r) => w.on('close', r));
  process.kill(pid, 'SIGTERM');
  assert.equal(await code, 143, 'the killed waiter exits as SIGTERM would have ended it');
  const done = lockWaits();
  assert.deepEqual([done.length, done[0]?.call, done[0]?.end != null], [1, callPrint(cmd), true], 'and its wait is recorded');
  // (…and one that has something to end with it too, a browser: each handler leaves the signal to the other's, so neither may wait for it)
  const both = spawn(process.execPath, ['--input-type=module', '-e', `import { hold } from ${JSON.stringify(new URL('./lock.mjs', import.meta.url).href)}; import { endsWithMe } from ${JSON.stringify(new URL('./owned-run.mjs', import.meta.url).href)};
    endsWithMe(() => console.log('ended')); hold('a read with a browser'); setInterval(() => {}, 1000);`], { env: e, stdio: ['ignore', 'pipe', 'ignore'] });
  let out = ''; both.stdout.on('data', (x) => { out += x; }); const over = new Promise((r) => both.on('close', (c, by) => r(by || c))), late = setTimeout(() => both.kill('SIGKILL'), 20_000);
  await until(() => fs.readdirSync(d).some((f) => f.includes(String(both.pid))));
  await new Promise((r) => setTimeout(r, 200)); both.kill('SIGTERM');
  assert.deepEqual([[143, 'SIGTERM'].includes(await over), out.trim()], [true, 'ended'], 'a killed waiter that holds a browser ends, and what it held ends with it'); clearTimeout(late);
  h.kill(); process.env.TOOLKIT_LOCK_DIR = was; }
// waiters ending at once each keep their line (appends only, never a read and rewrite), and a stale day's file is removed
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'test-lock-ledger-')));
  const now = Date.now(), day = (ms) => path.join(d, `toolkit-waits-${new Date(ms).toISOString().slice(0, 10)}.jsonl`);
  fs.writeFileSync(day(now - 3 * 86_400_000), JSON.stringify({ session: 's', call: 'old', pid: 1, at: now - 3 * 86_400_000, end: now - 3 * 86_400_000 }) + '\n');
  const legacy = path.join(d, 'toolkit-waits.jsonl'); fs.writeFileSync(legacy, JSON.stringify({ session: 's', call: 'undated', pid: 1, at: now - 1, end: now }) + '\n');
  const n = 8, each = 40, script = `const { recordWait } = await import(${JSON.stringify(LOCK)}); for (let i = 0; i < ${each}; i++) recordWait({ session: 's', call: 'c', pid: process.pid, at: Date.now() - 1, end: Date.now() });`;
  await Promise.all(Array.from({ length: n }, () => new Promise((r) => spawn('node', ['--input-type=module', '-e', script], { stdio: 'ignore', env: { ...process.env, TOOLKIT_LOCK_DIR: d } }).on('close', r))));
  const was = process.env.TOOLKIT_LOCK_DIR; process.env.TOOLKIT_LOCK_DIR = d;
  const lines = (await import('./lock.mjs')).lockWaits(); process.env.TOOLKIT_LOCK_DIR = was;
  assert.equal(lines.filter((l) => l.call === 'c').length, n * each, 'every line of waiters ending at once is kept');
  assert.equal(lines.filter((l) => l.call === 'old').length, 0, 'a day ended over a day ago is removed');
  assert.ok(!fs.existsSync(day(now - 3 * 86_400_000)), 'its file is gone, removed whole, nothing rewritten');
  assert.equal(lines.filter((l) => l.call === 'undated').length, 1, 'the undated file of before is read while it is fresh'); }
console.log('test-lock: 80 assertions passed');
