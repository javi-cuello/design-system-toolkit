// step-times.mjs: a step is judged by the time kept for it, and one that cannot be judged is never counted good.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { timed, slower, spreads, kept as keep, nameOf, RECORD } from './step-times.mjs';
import { RECENT } from './check-parallel.mjs';

let n = 0;
// `why` that takes a run to say is given as a function, run only where the case fails: said beforehand, each such case ran twice
const ok = (name, is, why = '') => { if (!is) assert.fail(`${name}: ${typeof why === 'function' ? why() : why}`); n++; };
const bad = (steps, record) => slower(steps, { margin: 1, ...record }).filter((i) => i.bad).map((i) => i.what).join();
const one = (ms) => new Map([['s_a', ms]]);

ok('at the margin is not over it', bad(one(200), { steps: { s_a: 100 } }) === '');
ok('one past it is', bad(one(201), { steps: { s_a: 100 } }) === 's_a');
ok('the margin is the record\'s own', bad(one(120), { margin: 0.1, steps: { s_a: 100 } }) === 's_a');
ok('a step whose spread is wider than the margin is held to the spread', bad(one(401), { spread: { s_a: 3 }, steps: { s_a: 100 } }) === 's_a' && bad(one(400), { spread: { s_a: 3 }, steps: { s_a: 100 } }) === '');
// (2026-12-24: 0.11 taken from five runs at one load; main's own runs of that step differed by over 1)
ok('a spread narrower than the margin leaves the margin', bad(one(200), { spread: { s_a: 0.11 }, steps: { s_a: 100 } }) === '' && bad(one(201), { spread: { s_a: 0.11 }, steps: { s_a: 100 } }) === 's_a');
const runsOf = (...r) => { while (r.length < RECENT) r.push(r.at(-1)); return { recent: { s_a: r.map(([ms, load]) => ({ ms, load })) } }; };
ok('a spread is how much longer a run took under a higher load', spreads(runsOf([100, 0.5], [150, 2])).get('s_a') === 0.5);
ok('a longer run at the same load, or a lower one, is the step and widens nothing', spreads(runsOf([100, 1], [300, 1], [400, 0.5])).get('s_a') === 0);
ok('too few runs give no spread', !spreads({ recent: { s_a: [{ ms: 1, load: 1 }] } }).has('s_a') && spreads({}).size === 0);
ok('a step never recorded is bad', bad(one(1), { steps: {} }) === 's_a');
ok('a recorded step not yet timed waits for its first run', bad(new Map([['s_a', null], ['s_b', 1]]), { steps: { s_a: 100, s_b: 1 } }) === '');
ok('…and where nothing is timed, only one the record lacks is bad', bad(one(null), { steps: { s_a: 100 } }) === '' && bad(one(null), { steps: {} }) === 's_a');
ok('a recorded step that is gone is bad', bad(one(1), { steps: { s_a: 100, s_gone: 5 } }) === 's_gone');
assert.throws(() => slower(new Map(), { margin: 1, steps: {} }), /no step listed/); n++;
// the record as it is kept: a suite that was split is held by its own time, not by what the whole one took before
{
  const kept = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'step-times.json'), 'utf8')), whole = { 'from-code': 178435, 'to-figma': 94009, resnapshot: 68357, screens: 61258 };
  const files = Object.entries(whole).map(([t, ms]) => [`tools/component-contract/test-${t}.mjs`, ms]), items = slower(new Map(files.map(([f, ms]) => [`s_suite ${f}`, ms])), kept);
  assert.deepEqual(files.map(([f]) => f).filter((f) => !items.find((i) => i.file === f).bad), [], 'a split suite back at the time of the whole one is slower'); n++;
}
assert.throws(() => slower(one(1), { steps: {} }), /states no margin/); n++;

const list = '-\ts_a\nalone\ts_suite\tx/test-a.mjs\t\n-\ts_suite\tx/test-a.mjs\t--live\n-\ts_p\tone\t/h/one\n-\ts_p\ttwo\t/h/two\n-\ts_f\t<frozen at run>\n-\ts_f\n';
const last = { s_a: 5, 's_suite\tx/test-a.mjs\t': 7, 's_suite\tx/test-a.mjs\t--live': 9, 's_p\tone\t/h/one': 1, 's_p\ttwo\t/h/two': 3, 's_f\t<run>\tany words': 4, s_f: 2, s_old: 99 };
const got = timed(list, last);
ok('each step has its last time', JSON.stringify([...got]) === JSON.stringify([['s_a', 5], ['s_suite x/test-a.mjs', 7], ['s_suite x/test-a.mjs --live', 9], ['s_p', 3], ['s_f', 4]]), JSON.stringify([...got]));
ok('a step with one project never timed has none', timed(list, { ...last, 's_p\tone\t/h/one': undefined }).get('s_p') === null);
ok('no project is named', nameOf(['s_p', 'one', '/h/one']) === 's_p');

// a step over its kept time is run again on both trees, and is this change's only where it is slower here
{ const { notSlower } = await import('./step-times.mjs');
  ok('a step can be timed again on two trees', typeof notSlower === 'function');
  // (`unit`: the milliseconds of one, 100 making each run long enough that two settle it)
  const again = (times, { names = ['s_a'], list = '-\ts_a\n', unit = 100, record = { margin: 1, steps: { s_a: 100 * unit } }, clock, isNew } = {}) => { let said = ''; const ran = [], scaled = (l) => l.map((ms) => (ms === null ? null : ms * unit)), left = { h: scaled(times.h), b: scaled(times.b) };
    const let_go = notSlower(names, { here: 'h', there: 'b', list, record, clock, isNew, tell: (l) => { said += `${l}\n`; }, run: (dir, fields) => { ran.push(dir + ':' + fields.join(' ')); return left[dir].shift(); } });
    return { let_go: let_go.join(), said, ran: ran.join() }; };
  const slowed = again({ h: [500, 480], b: [100, 110] });
  ok('one slowed here is run twice here and once before the change, and stays bad', slowed.let_go === '' && slowed.ran === 'h:s_a,h:s_a,b:s_a' && /48\.0 s here, 10\.0 s before/.test(slowed.said), JSON.stringify(slowed));
  const both = again({ h: [500, 500], b: [450, 450] });
  ok('one slow on both is let go, and the report to file is said', both.let_go === 's_a' && /Slow on both.*bin\/report open/.test(both.said), JSON.stringify(both));
  const mended = again({ h: [90], b: [95] });
  ok('one within its time on both is let go with nothing to file', mended.let_go === 's_a' && !/bin\/report/.test(mended.said), JSON.stringify(mended));
  ok('one this change took over its time stays bad, however near its time it was', again({ h: [390, 390], b: [196, 196] }).let_go === '');
  ok('one slow on both, and slower still here, stays bad', again({ h: [390, 390], b: [210, 210] }).let_go === '');
  ok('one slow turn of the machine is not this change', again({ h: [500, 100], b: [100, 100] }).let_go === 's_a');
  const isNew = (name) => name === 's_a', fresh = again({ h: [500, 100], b: [] }, { isNew }), slow = again({ h: [500, 400], b: [] }, { isNew });
  ok('one this change adds is run again here alone, twice at most, and let go within its record (report a538cde1)', fresh.let_go === 's_a' && fresh.ran === 'h:s_a,h:s_a' && !/this change/.test(fresh.said), JSON.stringify(fresh));
  ok('…and stays bad where it is over it both times, or does not finish', slow.let_go === '' && again({ h: [null], b: [] }, { isNew }).let_go === '', JSON.stringify(slow));
  ok('one that fails here or there stays as it was judged', again({ h: [null], b: [] }).let_go === '' && again({ h: [201, 201], b: [null] }).let_go === '');
  { const once = again({ h: [201, 150], b: [null] }), twice = again({ h: [201, 201], b: [null] }); ok('…and where the base gives no answer, one slow run here is run once more, let go within its time and bad over it', once.let_go === 's_a' && once.ran === 'h:s_a,h:s_a' && twice.let_go === '' && /over its time when run again here \(20\.1 s\), and did not finish green before/.test(twice.said), JSON.stringify([once, twice])); }
  { const r = again({ h: [390, 390], b: [350, null] }); const far = again({ h: [500, 390], b: [350, null] }); ok('…and where the second there has no answer, its first is held to the first here', r.let_go === 's_a' && far.let_go === '', JSON.stringify([r, far])); }
  { const r = again({ h: [390, 390], b: [350, 100] }); ok('…and one slow run on the base lets nothing go: its shorter of two is read', r.let_go === '' && r.ran === 'h:s_a,h:s_a,b:s_a,b:s_a', JSON.stringify(r)); }
  // (a step of 0.1 s, allowed 0.2: under load many runs in a row are slow, and the shortest is what it costs)
  { const short = (h, b) => again({ h, b }, { unit: 1 }), many = (ms, n = 60) => Array(n).fill(ms), count = (r, side) => r.ran.split(',').filter((x) => x.startsWith(side)).length;
    const busy = short([500, 480, 450, 470, 120], []); ok('a short step slow twice in a row on a busy machine is run on, and let go by its shortest run (bcfefe8c)', busy.let_go === 's_a' && count(busy, 'h') === 5, JSON.stringify(busy));
    const truly = short(many(400), many(100)); ok('…and one truly slower here stays bad, its runs ended by their time', truly.let_go === '' && count(truly, 'h') === 13 && count(truly, 'b') === 1, JSON.stringify(truly));
    const noisy = short(many(400), [380, 390, 370, 100]); ok('…nor do slow runs on the base let it go: it is run on there too', noisy.let_go === '' && count(noisy, 'b') === 4, JSON.stringify(noisy));
    const lines = again({ h: many(400), b: many(100) }, { unit: 1, list: '-\ts_a\n-\ts_a\tx\n' }); ok('…and one of two lines fills the time with both', count(lines, 'h') === 14, JSON.stringify(lines));
    ok('…and a run past the second with no answer leaves the shortest before it standing, on both sides', short([500, 480, null], [450, 450, null]).let_go === 's_a' && short([500, 480, null], many(100)).let_go === '' && short([500, null], many(450)).let_go === ''); }
  { const r = again({ h: [100], b: [null] }); ok('a suite within its new, shorter time here is let go, though its old whole run does not finish on the base (report 23a91ead)', r.let_go === 's_a' && r.ran === 'h:s_a', JSON.stringify(r)); }
  { const had = [process.env.TOOLKIT_STEP_STARTED, process.env.TOOLKIT_CHECK_STEP_CEILING_MS]; process.env.TOOLKIT_STEP_STARTED = String(Date.now() / 1000 - 1000); process.env.TOOLKIT_CHECK_STEP_CEILING_MS = '900000';
    const r = again({ h: [500], b: [450] }); ['TOOLKIT_STEP_STARTED', 'TOOLKIT_CHECK_STEP_CEILING_MS'].forEach((k, i) => { if (had[i] === undefined) delete process.env[k]; else process.env[k] = had[i]; });
    ok('…and never past what the step it runs in has left', r.let_go === '' && r.ran === '', JSON.stringify(r)); }
  ok('the runs share one time: past it none is started, and each stays as it was judged', ((r) => r.let_go === '' && r.ran === 'h:s_a')(again({ h: [500], b: [450] }, { clock: ((t) => () => (t += 350000))(0) })));
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rerun-')), had = {}, names = ['TOOLKIT_REPORTS_FILE', 'TOOLKIT_PLANS_DIR'];
    fs.mkdirSync(path.join(dir, 'bin')); fs.writeFileSync(path.join(dir, 'bin/check'), 'env > "$(dirname "$0")/env"\n');
    for (const k of names) { had[k] = process.env[k]; process.env[k] = '/the/counts'; }
    try { notSlower(['s_a'], { here: dir, there: dir, list: '-\ts_a\n', record: { margin: 1, steps: { s_a: 1000 } } }); } finally { for (const k of names) if (had[k] === undefined) delete process.env[k]; else process.env[k] = had[k]; }
    const env = fs.readFileSync(path.join(dir, 'bin/env'), 'utf8'); fs.rmSync(dir, { recursive: true, force: true });
    ok('a step run again reads none of what the counts were given', !env.includes('/the/counts') && env.includes('TOOLKIT_LOCK_HELD=1'), env.split('\n').filter((l) => l.includes('/the/counts')).join()); }
  const six = ['a', 'b', 'c', 'd', 'e', 'f'].map((c) => 's_' + c);
  ok('many at once are not one step\'s noise: none is run', ((r) => r.let_go === '' && r.ran === '' && /6 steps/.test(r.said))(again({ h: [], b: [] }, { names: six })));
  ok('one the record lacks, or that needs a frozen copy no land named, is not run', again({ h: [], b: [] }, { names: ['s_z'], list: '-\ts_z\n' }).ran === '' && again({ h: [], b: [] }, { list: '-\ts_a\t<frozen at run>\n' }).ran === '');
}

const two = keep({ s_a: 1, recent: { s_a: [{ ms: 1, load: 1 }], s_c: [{ ms: 7, load: 1 }] } }, { recent: { s_b: [{ ms: 2, load: 1 }] } }, { recent: { s_b: [{ ms: 2, load: 1 }], s_a: [{ ms: 3, load: 1 }] } }, 'c1', false);
ok('only the steps this run timed are kept as its own, beside another run\'s', two.s_a === 3 && two.recent.s_a.length === 2 && two.recent.s_c.length === 1 && Object.keys(two.trees).join() === 's_a' && two.trees.s_a[0].at === 'c1', JSON.stringify(two));

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'step-times-'));
try {
  fs.mkdirSync(path.join(root, 'bin')); fs.mkdirSync(path.join(root, path.dirname(RECORD)), { recursive: true });
  fs.writeFileSync(path.join(root, 'bin/check'), '#!/bin/sh\nprintf -- "-\\ts_a\\n-\\ts_b\\n"\n', { mode: 0o755 });
  const kept = path.join(root, 'kept.json'), write = (o) => fs.writeFileSync(path.join(root, RECORD), JSON.stringify(o));
  const run = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('./step-times.mjs', import.meta.url)), ...a, '--root', root, '--durations', kept], { encoding: 'utf8' });
  write({ margin: 1, steps: { s_a: 10, s_gone: 1 } });
  ok('no kept times: what the record lacks and what is gone are bad, and the times are said to be not measured, never passed in silence (report d7f70fbf)', ((r) => r.stdout === '2 of 3\n' && /^not measured: no step has a kept time on this machine/m.test(r.stderr) && /not in .*step-times\.json, so counted bad: s_b\. Run each once here/.test(r.stderr))(run('--count')), () => JSON.stringify(run('--count')));
  fs.writeFileSync(kept, '{"s_a":50,"s_b":6}');
  run('--record');
  ok('--record adds and drops, and moves no time', JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, RECORD))).steps) === '{"s_a":10,"s_b":6}');
  { const was = { margin: 1, spread: { s_z: 4, s_gone: 3 }, steps: { s_z: 2, s_gone: 1 } }, now = () => JSON.parse(fs.readFileSync(path.join(root, RECORD)));
    fs.writeFileSync(kept, JSON.stringify({ s_a: 50, s_b: 6, ...runsOf([10, 1], [12, 2]) })); write(was);
    const r = run('--record', '--only', 's_b');
    ok('--record --only adds the one step named, and leaves every other line as it stands (report f42decb0)', r.status === 0 && JSON.stringify(now()) === '{"margin":1,"spread":{"s_z":4,"s_gone":3},"steps":{"s_b":6,"s_z":2,"s_gone":1}}', () => r.stderr + JSON.stringify(now()));
    write({ margin: 1, steps: { s_z: 2, s_b: 9 } }); run('--record', '--only', 's_b');
    ok('a step already in the record keeps its line and its time', JSON.stringify(now().steps) === '{"s_z":2,"s_b":9}', () => JSON.stringify(now()));
    write(was); const none = [run('--record', '--only', 's_typo'), run('--record', '--only')];
    ok('a step not listed, or none named, is refused and nothing is written (report f42decb0)', none.every((x) => x.status === 2 && /no step of bin\/check --list/.test(x.stderr)) && JSON.stringify(now()) === JSON.stringify(was), () => JSON.stringify(none));
    fs.writeFileSync(kept, '{"s_a":50}'); const late = run('--record', '--only', 's_b');
    ok('a step with no kept time yet is refused, and told to be run first (report f42decb0)', late.status === 2 && /s_b has no kept time/.test(late.stderr) && JSON.stringify(now()) === JSON.stringify(was), () => late.stderr);
    fs.writeFileSync(kept, '{"s_a":50,"s_b":6}'); write({ margin: 1, steps: { s_a: 10, s_b: 6 } }); }
  fs.writeFileSync(kept, JSON.stringify({ s_a: 50, s_b: 6, ...runsOf([10, 1], [12, 2]) })); run('--record');
  const spread = () => JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, RECORD))).spread), first = spread();
  fs.writeFileSync(kept, JSON.stringify({ s_a: 50, s_b: 6, ...runsOf([10, 1], [90, 2]) })); run('--record');
  ok('--record takes a spread once, and a later slower run never widens it', first === '{"s_a":0.2}' && spread() === first, `${first} ${spread()}`);
  ok('a step never timed is named, not passed in silence', (() => { fs.writeFileSync(kept, '{"s_b":6}'); const r = run('--count'); fs.writeFileSync(kept, '{"s_a":50,"s_b":6}'); return /never timed, so not judged: s_a/.test(r.stderr); })());
  // (fa8f1d67: run from a clone, the base's counter looked in the clone's own git folder and found no times)
  { const dir = path.join(root, 'kept'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'check-durations.json'), '{"s_a":50,"s_b":6}');
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('./step-times.mjs', import.meta.url)), '--count', '--root', root], { encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_DIR: dir } });
    ok('the kept times are read where this machine keeps them, told by the one who runs the counter', r.stdout === '1 of 2\n', r.stdout + r.stderr); }
  ok('the slower step alone is counted, the same twice', run('--count').stdout === '1 of 2\n' && run('--count').stdout === '1 of 2\n');

  // two trees of one repo: this branch's run slows s_b, its base's did not
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { encoding: 'utf8' }).trim();
  write({ margin: 1, steps: { s_a: 10, s_b: 6 } });
  fs.writeFileSync(path.join(root, '.gitignore'), 'kept.json\nbefore\nafter\nbase\n');
  git(root, 'init', '-q'); git(root, 'add', '.'); git(root, 'commit', '-qm', 'base');
  const base = path.join(root, 'base'); git(root, 'clone', '-q', root, base);
  const ran = (ms, load) => { fs.writeFileSync(path.join(root, 'before'), '{}'); fs.writeFileSync(path.join(root, 'after'), JSON.stringify({ recent: { s_b: [{ ms, load }] } })); const r = run('--keep', path.join(root, 'before'), path.join(root, 'after')); assert.equal(r.status, 0, r.stderr); };
  const at = (dir) => { const r = spawnSync(process.execPath, [fileURLToPath(new URL('./step-times.mjs', import.meta.url)), '--count', '--root', dir, '--durations', kept], { encoding: 'utf8' }); return r.stdout.trim() + (/higher load/.test(r.stderr) ? ' said' : ''); };
  fs.writeFileSync(kept, '{"s_a":10,"s_b":6}'); ran(6, 1);
  git(root, 'commit', '-q', '--allow-empty', '-m', 'slower'); ran(60, 3);
  ok('a step over its time only under a higher load than a run within it is said and not counted', at(root) === '0 of 2 said', () => at(root));
  ran(60, 1);
  ok('a step this branch slowed is bad here and good at its base', at(root) === '1 of 2' && at(base) === '0 of 2', () => `${at(root)}, ${at(base)}`);
  ran(60, 3);
  ok('…and a later run under a higher load does not hide it', at(root) === '1 of 2', () => at(root));
  ran(6, 1); fs.writeFileSync(path.join(root, 'work'), ''); ran(60, 1);
  ok('…and a run with uncommitted work is this tree\'s alone', at(root) === '1 of 2' && at(base) === '0 of 2', () => `${at(root)}, ${at(base)}`);
  fs.rmSync(path.join(root, 'work'));
  ok('…while it is uncommitted', at(root) === '0 of 2', () => at(root));
} finally { fs.rmSync(root, { recursive: true, force: true }); }
console.log(`${n} passed`);
