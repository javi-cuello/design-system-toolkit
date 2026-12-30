// The check dealt over several machines (check-part.mjs): the parts are the list, each step once, however many; a step left
// out, run twice or unknown to the times is told, and the workflow's parts are the numbers it asks for.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { deal, wrongDeal, reckoned, TIMES, WORKERS, CHROMES } from './check-part.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..'), TOOL = path.join(HERE, 'check-part.mjs');
const env = { ...process.env, TOOLKIT_LOCK_HELD: '1' };
const listed = spawnSync(path.join(ROOT, 'bin/check'), ['--list', '--no-fix', '--part=0/1'], { cwd: ROOT, encoding: 'utf8', env, maxBuffer: 1 << 26 });
assert.equal(listed.status, 0, listed.stderr);
const lines = listed.stdout.split('\n').filter((l) => l.trim()), times = JSON.parse(fs.readFileSync(TIMES, 'utf8'));
assert.ok(lines.length > 100, `the real list: ${lines.length} steps`);

for (const n of [1, 5, 10, 15, 19]) {
  const parts = deal(lines, n, times);
  assert.deepEqual(wrongDeal(lines, parts), [], `${n} parts: every step once`);
  assert.deepEqual(parts.flat().map((s) => s.line).sort(), [...lines].sort(), `${n} parts are the list, by a count that is not the tool's own`);
  assert.ok(parts.every((p) => p.length), `${n} parts: none empty`);
}
// a suite nobody has timed is dealt all the same, and a step left out or in two parts is named
const more = [...lines, '-\ts_suite\ttools/x/test-brand-new.mjs'], dealt = deal(more, 10, times);
assert.equal(dealt.flat().filter((s) => s.line.includes('brand-new')).length, 1, 'a new suite is in one part');
assert.match(wrongDeal(more, deal(lines, 10, times)).join(), /^s_suite tools\/x\/test-brand-new\.mjs: in the list 1 time\(s\), dealt 0$/, 'a step in no part');
assert.match(wrongDeal(lines, [...deal(lines, 10, times), [{ line: lines[0] }]]).join(), /dealt 2$/, 'a step in two parts');
// a suite listed by its own parts: each once, reckoned by its own time, and whole on one machine
const own = lines.map((l) => l.split('\t').slice(1).join(' ')).filter((l) => / --part=/.test(l)), whole = spawnSync(path.join(ROOT, 'bin/check'), ['--list', '--no-fix'], { cwd: ROOT, encoding: 'utf8', env, maxBuffer: 1 << 26 }).stdout.split('\n');
assert.ok(own.length > 1 && whole.every((l) => !l.includes('--part=')), 'only a check that is dealt lists parts');
for (const step of new Set(own.map((l) => l.replace(/ --part=.*/, '')))) {
  const parts = own.filter((l) => l.startsWith(`${step} --part=`)).map((l) => l.split('--part=')[1]);
  assert.deepEqual(parts, parts.map((_, i) => `${i}/${parts.length}`), `${step}: every part listed once`);
  assert.equal(whole.filter((l) => l.split('\t').slice(1).join(' ') === step).length, 1, `${step}: whole where the check is`);
  for (const p of parts) assert.ok(times.steps[`${step} --part=${p}`], `${step} --part=${p} has its time in check-part-times.json`);
}
// two steps that may not overlap are reckoned one after the other; Chrome's two at a time
assert.equal(reckoned([{ seconds: 10, tags: ['tree'] }, { seconds: 10, tags: ['tree'] }]), 20);
assert.equal(reckoned([{ seconds: 10, tags: ['chrome'] }, { seconds: 10, tags: ['chrome'] }]), 10);

// the command: a part's lines, none for a part that is not one, and the closing job's count
const run = (args, input = listed.stdout) => spawnSync(process.execPath, [TOOL, ...args], { input, encoding: 'utf8' });
const N = 10, out = Array.from({ length: N }, (_, i) => run([`${i}/${N}`]));
assert.deepEqual(out.flatMap((r) => r.stdout.split('\n').filter(Boolean)).sort(), [...lines].sort(), 'the parts as each machine asks for them');
for (const bad of ['10/10', '0/0', 'x', `0/${lines.length + 1}`]) { const r = run([bad]); assert.ok(r.status === 2 && r.stdout === '', `${bad} runs nothing: ${r.stderr}`); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'check-part-'));
try {
  // each machine froze its copies in a folder of its own, which its lines name: what it leaves is worded as the list is
  out.forEach((r, i) => {
    const frozen = (t) => t.replaceAll('<frozen at run>', `/tmp/frozen-${i}`).replace(/\ts_judged_copies\t.*/, `\ts_judged_copies\t/tmp/frozen-${i}\tkept 0`);
    const steps = path.join(tmp, `steps-${i}`); fs.writeFileSync(steps, frozen(listed.stdout));
    const left = run(['--ran', steps], frozen(r.stdout)); fs.rmSync(steps);
    assert.ok(left.status === 0 && !left.stdout.includes('/tmp/frozen-'), `part ${i} names no folder of its own`);
    fs.mkdirSync(path.join(tmp, `ran-${i}`)); fs.writeFileSync(path.join(tmp, `ran-${i}`, 'check-part-ran'), left.stdout);
  });
  assert.match(listed.stdout, /<frozen at run>/, 'the list holds the placeholder a run replaces');
  assert.equal(run(['--whole', tmp]).status, 0, 'every part ran');
  assert.equal(run(['--whole', tmp], `${listed.stdout}-\ts_suite\ttools/x/test-brand-new.mjs\n`).status, 1, 'a step of the list no part ran');
  fs.rmSync(path.join(tmp, 'ran-9'), { recursive: true });
  assert.equal(run(['--whole', tmp]).status, 1, 'a part missing');
  assert.equal(run(['--whole', path.join(tmp, 'none')]).status, 1, 'no part left anything');
  assert.equal(run(['--whole', tmp], '').status, 1, 'an empty list is no pass');
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }

// the workflow: its parts are 0 to n-1, and its setup is check.yml's, line for line
const flow = (f) => fs.readFileSync(path.join(ROOT, '.github/workflows', f), 'utf8'), y = flow('check-parts.yml');
const asked = /^ +part: \[([\d, ]+)\]$/m.exec(y)[1].split(',').map(Number);
assert.deepEqual(asked, asked.map((_, i) => i), 'the parts asked for are 0 to n-1');
assert.equal(+/--workers=(\d+)/.exec(y)[1], WORKERS, 'the machines take as many steps at once as the deal reckons');
assert.equal(+/^LIMITS="chrome=(\d+)"$/m.exec(fs.readFileSync(path.join(ROOT, 'bin/check'), 'utf8'))[1], CHROMES, 'and as many browsers');
const setup = (t) => t.slice(t.indexOf('      - uses: actions/checkout'), t.indexOf("      - name: the sample's code, read twice"));
// the door's join (door.yml calls this workflow) comes right after each job's checkout, before anything is installed from
// the tree, and is the one step a part's setup has beyond the whole run's
const JOIN = /\n {6}- name: the piece joined onto main[^\n]*\n(?: {8}[^\n]*\n)+/g;
assert.equal(y.match(JOIN)?.length, 2, 'both jobs join the piece onto main');
for (const m of y.matchAll(JOIN)) assert.match(y.slice(0, m.index), /fetch-depth: 0$/, 'the join comes right after the checkout');
assert.ok(setup(y).length > 500 && setup(y).replace(JOIN, '\n') === setup(flow('check.yml')), 'a part is set up as the whole run is, the join aside');
console.log('ok the check in parts');
