// step-times.mjs: a step is judged by the time kept for it, and one that cannot be judged is never counted good.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { timed, slower, spreads, nameOf, RECORD } from './step-times.mjs';
import { RECENT } from './check-parallel.mjs';

let n = 0;
const ok = (name, is, why = '') => { assert.ok(is, `${name}${why ? `: ${why}` : ''}`); n++; };
const bad = (steps, record) => slower(steps, { margin: 1, ...record }).filter((i) => i.bad).map((i) => i.what).join();
const one = (ms) => new Map([['s_a', ms]]);

ok('at the margin is not over it', bad(one(200), { steps: { s_a: 100 } }) === '');
ok('one past it is', bad(one(201), { steps: { s_a: 100 } }) === 's_a');
ok('the margin is the record\'s own', bad(one(120), { margin: 0.1, steps: { s_a: 100 } }) === 's_a');
ok('a step with its own spread is held to that, not the margin', bad(one(131), { spread: { s_a: 0.3 }, steps: { s_a: 100 } }) === 's_a' && bad(one(130), { spread: { s_a: 0.3 }, steps: { s_a: 100 } }) === '');
const runsOf = (...r) => { while (r.length < RECENT) r.push(r.at(-1)); return { recent: { s_a: r.map(([ms, load]) => ({ ms, load })) } }; };
ok('a spread is how much longer a run took under a higher load', spreads(runsOf([100, 0.5], [150, 2])).get('s_a') === 0.5);
ok('a longer run at the same load, or a lower one, is the step and widens nothing', spreads(runsOf([100, 1], [300, 1], [400, 0.5])).get('s_a') === 0);
ok('too few runs give no spread', !spreads({ recent: { s_a: [{ ms: 1, load: 1 }] } }).has('s_a') && spreads({}).size === 0);
ok('a step never recorded is bad', bad(one(1), { steps: {} }) === 's_a');
ok('a recorded step not yet timed waits for its first run', bad(new Map([['s_a', null], ['s_b', 1]]), { steps: { s_a: 100, s_b: 1 } }) === '');
ok('…but where nothing is timed, all are bad', bad(one(null), { steps: { s_a: 100 } }) === 's_a');
ok('a recorded step that is gone is bad', bad(one(1), { steps: { s_a: 100, s_gone: 5 } }) === 's_gone');
assert.throws(() => slower(new Map(), { margin: 1, steps: {} }), /no step listed/); n++;
assert.throws(() => slower(one(1), { steps: {} }), /states no margin/); n++;

const list = '-\ts_a\nalone\ts_suite\tx/test-a.mjs\t\n-\ts_suite\tx/test-a.mjs\t--live\n-\ts_p\tone\t/h/one\n-\ts_p\ttwo\t/h/two\n-\ts_f\t<frozen at run>\n-\ts_f\n';
const last = { s_a: 5, 's_suite\tx/test-a.mjs\t': 7, 's_suite\tx/test-a.mjs\t--live': 9, 's_p\tone\t/h/one': 1, 's_p\ttwo\t/h/two': 3, 's_f\t<run>\tany words': 4, s_f: 2, s_old: 99 };
const got = timed(list, last);
ok('each step has its last time', JSON.stringify([...got]) === JSON.stringify([['s_a', 5], ['s_suite x/test-a.mjs', 7], ['s_suite x/test-a.mjs --live', 9], ['s_p', 3], ['s_f', 4]]), JSON.stringify([...got]));
ok('a step with one project never timed has none', timed(list, { ...last, 's_p\tone\t/h/one': undefined }).get('s_p') === null);
ok('no project is named', nameOf(['s_p', 'one', '/h/one']) === 's_p');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'step-times-'));
try {
  fs.mkdirSync(path.join(root, 'bin')); fs.mkdirSync(path.join(root, path.dirname(RECORD)), { recursive: true });
  fs.writeFileSync(path.join(root, 'bin/check'), '#!/bin/sh\nprintf -- "-\\ts_a\\n-\\ts_b\\n"\n', { mode: 0o755 });
  const kept = path.join(root, 'kept.json'), write = (o) => fs.writeFileSync(path.join(root, RECORD), JSON.stringify(o));
  const run = (...a) => spawnSync(process.execPath, [fileURLToPath(new URL('./step-times.mjs', import.meta.url)), ...a, '--root', root, '--durations', kept], { encoding: 'utf8' });
  write({ margin: 1, steps: { s_a: 10, s_gone: 1 } });
  ok('no kept times: every step bad, never none', run('--count').stdout === '3 of 3\n', run('--count').stdout);
  fs.writeFileSync(kept, '{"s_a":50,"s_b":6}');
  run('--record');
  ok('--record adds and drops, and moves no time', JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, RECORD))).steps) === '{"s_a":10,"s_b":6}');
  fs.writeFileSync(kept, JSON.stringify({ s_a: 50, s_b: 6, ...runsOf([10, 1], [12, 2]) })); run('--record');
  const spread = () => JSON.stringify(JSON.parse(fs.readFileSync(path.join(root, RECORD))).spread), first = spread();
  fs.writeFileSync(kept, JSON.stringify({ s_a: 50, s_b: 6, ...runsOf([10, 1], [90, 2]) })); run('--record');
  ok('--record takes a spread once, and a later slower run never widens it', first === '{"s_a":0.2}' && spread() === first, `${first} ${spread()}`);
  ok('the slower step alone is counted, the same twice', run('--count').stdout === '1 of 2\n' && run('--count').stdout === '1 of 2\n');
} finally { fs.rmSync(root, { recursive: true, force: true }); }
console.log(`${n} passed`);
