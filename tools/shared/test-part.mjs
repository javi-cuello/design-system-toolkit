// The parts a long suite runs in (part.mjs): every block in one part, whatever their number, one added later too; a part
// with nothing to run, or one that is none, is red.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { parted } from './part.mjs';

const asks = (said, blocks) => { const { mine } = parted(said ? ['node', 'suite', said] : ['node', 'suite']); return Array.from({ length: blocks }, () => mine()); };
assert.deepEqual(asks('', 3), [true, true, true], 'none named: the whole suite');
for (const [n, blocks] of [[1, 4], [3, 7], [4, 4]]) { const parts = Array.from({ length: n }, (_, i) => asks(`--part=${i}/${n}`, blocks));
  for (let b = 0; b < blocks; b++) assert.equal(parts.filter((p) => p[b]).length, 1, `block ${b} of ${blocks} is in one of ${n} parts`); }
for (const bad of ['--part=3/3', '--part=0/0', '--part=x', '--part', '--part=-1/2']) assert.throws(() => asks(bad, 1), /--part=<i>\/<n>/, bad);
{ const hooks = process.listenerCount('exit'); asks('--part=2/3', 0);
  assert.equal(process.listenerCount('exit'), hooks, 'an argv handed in adds no hook to the process\'s exit, nor fails it'); }
const run = (part, blocks) => spawnSync(process.execPath, ['--input-type=module', '-e', `import { parted } from ${JSON.stringify(new URL('./part.mjs', import.meta.url).href)}; const { mine } = parted(); for (let i = 0; i < ${blocks}; i++) mine();`, '--', part], { encoding: 'utf8' });
assert.equal(run('--part=1/2', 2).status, 0);
const none = run('--part=2/3', 2);
assert.ok(none.status === 1 && /part 2 of 3 had nothing to run/.test(none.stderr), `a part no block falls to is red: ${none.stderr}`);
console.log('ok a suite in parts');
