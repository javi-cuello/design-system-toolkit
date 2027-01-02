import test from 'node:test';
// bin/after-main, the Mac's job at main's tip (plan wow, W1.9): bin/check --mac's closing summary read into a verdict, the
// table it prints, the tag only where every step passed, the report naming the commits since the last green tag and
// joining the one still open; the base the gates judge from given as the last green commit (TOOLKIT_CHECK_BASE); and
// bin/check's `mac` mark, the one owner of "runs only on the Mac": a step that skips itself in CI without it is named.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { table, decide, reportArgs, openReport, EXPECTED, judgedFrom, fetchArgs, doorOwed } from './after-main.mjs';
import { macSteps, unknownMacSteps, unmarkedCiSkips } from '../toolkit-check/shares.mjs';
import { baseOf } from '../component-contract/offline-figma.mjs';
import * as ship from './ship.mjs';
const { startAfterMain } = ship;

// a piece the door merged starts the Mac's job at the new tip (W1.9, enforced.md: "The merge starts the Mac's job")
test('a merge bin/ship sees starts bin/after-main from the piece\'s checkout', async () => {
  const asked = []; const log = console.log; console.log = () => {};
  try { await ship.onMerged(7, '2027-01-02T00:00:00Z', '/piece', async (dir) => { asked.push(dir); return { ok: true, said: 'started' }; }); } finally { console.log = log; }
  assert.deepEqual(asked, ['/piece']);
});

// the verdict, from the run's exit and its last lines (check-cache.mjs atCommit's tail): the failed steps as land.mjs
// summaryNames reads them, the skipped ones from the closing summary, and a tag only on a green (mac) with neither
const green = 'step lines above\ngreen (mac)';
assert.deepEqual(decide(0, green), { tag: true, red: [], short: [], warned: [] }, 'green (mac), nothing skipped: tagged');
// a warn at the tip is a red the same at the last green: still a red on the commit to be tagged, and a green tag is a
// commit a project may pin, so it is never tagged (review, 2026-12-31: this case asserted the miss)
assert.deepEqual(decide(0, 'green (mac)\n   and 1 red on a project\'s own data, the same on main\'s toolkit: not this change\'s, warned:\n  - stored specs: lib-a'), { tag: false, red: [], short: [], warned: ['stored specs: lib-a'] }, 'a red the same at the last green (warn) is never tagged');
const red = ['== 2 FAILED (detail above each):', '  - stored specs: lib-a', '  - the reading gate', '   and 1 skipped (could not run here):', '  - page structure: lib-b', '   what each failure said, in brief:', 'x'].join('\n');
assert.deepEqual(decide(1, red), { tag: false, red: ['stored specs: lib-a', 'the reading gate'], short: ['page structure: lib-b'], warned: [] }, 'a red: its failed steps named, no tag');
assert.deepEqual(decide(0, 'green (mac), 1 skipped (could not run here):\n  - contract editor: lib-c'), { tag: false, red: [], short: ['contract editor: lib-c'], warned: [] }, 'a skipped step: no tag, and no red');
assert.deepEqual(decide(2, 'bin/check: usage'), { tag: false, red: ['bin/check --mac exited 2'], short: [], warned: [] }, 'an exit that is not 0 with no summary is red, never tagged');
assert.deepEqual(decide(0, 'green (quick)'), { tag: false, red: [], short: ['bin/check --mac printed no green (mac) line'], warned: [] }, 'a green that is not the Mac run\'s is never a tag');

// a tip the door did not make is never tagged on the Mac's steps alone; the door's own join makes the one that is
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'after-main-door-')), o = path.join(dir, 'o'), c = path.join(dir, 'c');
  const { gitIn } = createRequire(import.meta.url)('./quiet-git.cjs'), empty = (m) => { gitIn(o, '-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-q', '--allow-empty', '-m', m); return gitIn(o, 'rev-parse', 'HEAD'); };
  fs.mkdirSync(o); gitIn(o, 'init', '-q', '-b', 'main'); const main = empty('main');
  gitIn(o, 'checkout', '-q', '-b', 'piece'); const piece = empty('piece');
  execFileSync('git', ['clone', '-q', o, c]);
  const env = { ...process.env, MAIN: main, HEAD: piece, AT: '1798820000', N: '1' };
  const made = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', `import { join } from ${JSON.stringify(new URL('../../.github/workflows/door/join.mjs', import.meta.url).href)}; console.log(JSON.stringify(join(process.env, ${JSON.stringify(c)})))`], { encoding: 'utf8', env })).sha;
  assert.deepEqual(doorOwed(c, made), [], 'the door\'s own commit owes nothing');
  assert.deepEqual(decide(0, green, doorOwed(c, piece)), { tag: false, red: [], short: ['the steps the door runs: this tip did not come through it'], warned: [] }, 'a tip merged or pushed without the door: said, never tagged');
  fs.rmSync(dir, { recursive: true, force: true });
}

// the base: the last green tag, else (none on main: a fresh clone, a fork) the tip's first parent, said, so a first tag is
// ever made (review, 2026-12-31: with no tag it ran nothing, every time)
assert.deepEqual(judgedFrom({ tag: 'green/20261231T120000Z', sha: 'f00d' }, 'beef'), { tag: 'green/20261231T120000Z', sha: 'f00d', said: '' }, 'a green tag: judged from it');
const firstParent = judgedFrom(null, 'beef1234567890');
assert.equal(firstParent.sha, 'beef1234567890', 'no green tag: judged from the tip\'s first parent');
assert.match(firstParent.said, /no green tag on main.*first parent, beef123456/, 'and says so');

// the table: a row a step not green, the ungated m1 said so, every line under 80 columns
const t = table([{ step: 'stored specs: lib-a', result: 'FAIL', gated: true }, { step: 'round trip m1', result: 'm1 button: 2 of 3 legs hold', gated: false }]);
assert.match(t, /^┌/, 'a box-drawn table');
assert.ok(t.split('\n').every((l) => [...l].length < 80), `every line under 80 columns:\n${t}`);
assert.match(t, /round trip m1[^\n]*m1 button: 2 of 3 legs hold[^\n]*no/, `the m1 row says it does not gate:\n${t}`);

// a cell longer than its column goes on over more lines of its row, and none of it is cut
const LONG = ['system MCP: 2 projects (each named as a label, its snapshot read whole)', 'FAILED: one tool of the second project gave no answer in its time'];
const long = table([{ step: LONG[0], result: LONG[1], gated: false }]), column = (n) => long.split('\n').filter((l) => l.startsWith('│')).slice(1).map((l) => l.split('│')[n].trim()).filter(Boolean).join(' ');
assert.deepEqual([column(1), column(2)], LONG, `a long cell is whole:\n${long}`);
assert.ok(long.split('\n').every((l) => [...l].length < 80), `and every line under 80 columns:\n${long}`);

// the report: bin/report open, naming the tip, the failed steps and each commit since the last green tag; one still
// open is joined (--same), never filed again at every run
const log = 'aaaaaaa1 The first piece\nbbbbbbb2 The second piece';
const last = { tag: 'green/20261231T120000Z', sha: 'f00d' };
const args = reportArgs({ tip: 'c0ffee1234567890', last, log, red: ['d'], same: null });
assert.equal(args[0], 'open');
const at = (a, k) => a[a.indexOf(k) + 1];
assert.equal(at(args, '--where'), 'bin/check', 'the Mac steps live in bin/check');
assert.match(at(args, '--repro'), /bin\/check --mac/, 'its repro runs the Mac steps');
assert.equal(at(args, '--expected'), EXPECTED, 'its expected line is the one it is found again by');
assert.match(at(args, '--actual'), /failed: d\b/, 'the failed step named');
assert.match(at(args, '--actual'), /green\/20261231T120000Z\.\.c0ffee1234/, 'the range since the last green tag');
assert.match(at(args, '--actual'), /aaaaaaa1 The first piece; bbbbbbb2 The second piece/, 'every commit since it named');
assert.ok(args.includes('--new') && !args.includes('--same'), 'none open: a report of its own');
const again = reportArgs({ tip: 'c0ffee1234567890', last, log, red: ['d'], same: 'ab12cd34' });
assert.equal(at(again, '--same'), 'ab12cd34', 'one open: joined');
assert.ok(!again.includes('--new'), 'one open: never a second');
const reports = new Map([
  ['11111111', { id: '11111111', status: 'settled', expected: EXPECTED }],
  ['22222222', { id: '22222222', status: 'open', expected: 'something else' }],
  ['33333333', { id: '33333333', status: 'open', expected: EXPECTED }],
]);
assert.equal(openReport(reports), '33333333', 'its own open report found by its expected line');
assert.equal(openReport(new Map([...reports].slice(0, 2))), null, 'settled or another\'s: none');

// the base: the gates judge from TOOLKIT_CHECK_BASE where it is given (the tip is origin/main itself, so its merge base
// with it would compare the tip to itself), else the merge base with origin/main
{ const d = fs.mkdtempSync(path.join(os.tmpdir(), 'after-main-base-'));
  const g = (...a) => execFileSync('git', ['-C', d, ...a], { encoding: 'utf8' }).trim();
  g('init', '-q', '-b', 'main'); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'one');
  const one = g('rev-parse', 'HEAD');
  g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'two');
  const two = g('rev-parse', 'HEAD');
  const was = process.env.TOOLKIT_CHECK_BASE;
  try {
    delete process.env.TOOLKIT_CHECK_BASE;
    assert.equal(baseOf(d), two, 'no base given: the merge base with main, here the tip itself');
    process.env.TOOLKIT_CHECK_BASE = one;
    assert.equal(baseOf(d), one, 'a base given: judged from it');
    process.env.TOOLKIT_CHECK_BASE = two;
    g('checkout', '-q', '-b', 'side', one); g('-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'side');
    process.env.TOOLKIT_CHECK_BASE = g('rev-parse', 'HEAD');
    assert.equal(baseOf(d, ['main']), one, 'a branch naming its own tip: judged from where it left main all the same, never later (gate-base.mjs checkBase)');
    g('checkout', '-q', 'main');
    process.env.TOOLKIT_CHECK_BASE = 'no-such-commit';
    assert.throws(() => baseOf(d), /not a commit/, 'a base given that is not there judges nothing: thrown, so the step fails, never main\'s instead nor a skip');
  } finally { if (was === undefined) delete process.env.TOOLKIT_CHECK_BASE; else process.env.TOOLKIT_CHECK_BASE = was; fs.rmSync(d, { recursive: true, force: true }); } }

// the job bin/ship starts is the main checkout's, from any worktree of it: a worktree is removed once its piece lands and
// may hold an older job (report 49c05fc4)
{ const d = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'after-main-home-')));
  try {
    const { gitIn } = createRequire(import.meta.url)('./quiet-git.cjs'), g = (dir, ...a) => gitIn(dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a);
    const main = path.join(d, 'main'); fs.mkdirSync(main); g(main, 'init', '-q', '-b', 'main'); g(main, 'commit', '-q', '--allow-empty', '-m', 'one');
    g(main, 'worktree', 'add', '-q', path.join(d, 'piece'), '-b', 'piece');
    fs.mkdirSync(path.join(d, 'piece', 'bin')); fs.writeFileSync(path.join(d, 'piece', 'bin', 'after-main'), '#!/bin/sh\n', { mode: 0o755 });
    const s = await startAfterMain(path.join(d, 'piece'));
    assert.ok(!s.ok && s.said.includes(path.join(main, 'bin', 'after-main')), `from a worktree: the main checkout's bin/after-main (none here), never the piece's:\n${s.said}`);
  } finally { fs.rmSync(d, { recursive: true, force: true }); } }

// bin/ship's start of it after a merge: a log that cannot be opened, or a program that cannot start, is said and never
// throws (the merge is done; review, 2026-12-31: the log's openSync could kill bin/ship there)
{ const d = fs.mkdtempSync(path.join(os.tmpdir(), 'after-main-start-'));
  try {
    const none = await startAfterMain(path.join(d, 'no-such-dir'), '/usr/bin/true');
    assert.ok(!none.ok && /no clone git could read.*run bin\/after-main/.test(none.said), `no clone there: not started, said:\n${none.said}`);
    execFileSync('git', ['init', '-q', d]); fs.mkdirSync(path.join(d, '.git', 'after-main.log'));
    const noLog = await startAfterMain(d, '/usr/bin/true');
    assert.equal(noLog.ok, false, 'a log that cannot be opened: not started');
    assert.match(noLog.said, /could not be opened.*EISDIR.*run bin\/after-main/, `and said, with the error:\n${noLog.said}`);
    fs.rmdirSync(path.join(d, '.git', 'after-main.log'));
    const noBin = await startAfterMain(d, path.join(d, 'no-such-program'));
    assert.ok(!noBin.ok && /could not start/.test(noBin.said), `a program that cannot start: said:\n${noBin.said}`);
    const started = await startAfterMain(d, '/usr/bin/true');
    assert.ok(started.ok && /its log is/.test(started.said), `one that starts: its log named:\n${started.said}`);
  } finally { fs.rmSync(d, { recursive: true, force: true }); } }

// the mac mark: a step whose body says it is not applicable in CI and carries no mark is named; a marked one is not; a
// mark naming no step is named
const src = (marked) => `MAC_STEPS="${marked}"\ns_a() {\n    step "a"\n    elif [ $RC -eq 77 ] && [ -n "\${CI:-}" ]; then echo "not applicable in CI: local"\n}\ns_b() {\n    step "b"\n}\n`;
assert.deepEqual(macSteps(src('s_a s_b')), ['s_a', 's_b'], 'the marks read');
assert.deepEqual(unmarkedCiSkips(src('')), ['s_a'], 'a step skipping itself in CI with no mac mark is named');
assert.deepEqual(unmarkedCiSkips(src('s_a s_b')), [], 'marked, it is not');
assert.deepEqual(unknownMacSteps(src('s_a s_gone')), ['s_gone'], 'a mark naming no step bin/check defines is named');

// the fetch: main and the green tags, where the door has moved a tag a clone already holds (door-live, turn.mjs): a plain
// `fetch --tags` exits 1 there and the job ran nothing (W1.9's first live run, 2027-01-01)
{ const fx = fs.mkdtempSync(path.join(os.tmpdir(), 'after-main-fetch-'));
  const { gitIn } = createRequire(import.meta.url)('./quiet-git.cjs'), g = (dir, ...a) => gitIn(dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a);
  const origin = path.join(fx, 'origin.git'), work = path.join(fx, 'work'), clone = path.join(fx, 'clone');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]); execFileSync('git', ['clone', '-q', origin, work], { stdio: 'ignore' });
  g(work, 'commit', '-q', '--allow-empty', '-m', 'one'); g(work, 'tag', 'door-live'); g(work, 'tag', 'green/20270101T000000Z'); g(work, 'push', '-q', 'origin', 'HEAD:main', '--tags');
  execFileSync('git', ['clone', '-q', origin, clone], { stdio: 'ignore' });
  g(work, 'commit', '-q', '--allow-empty', '-m', 'two'); g(work, 'tag', '-f', 'door-live'); g(work, 'tag', 'green/20270101T010000Z'); g(work, 'push', '-q', 'origin', 'HEAD:main'); g(work, 'push', '-q', '-f', 'origin', 'door-live', 'green/20270101T010000Z');
  let plain = 0; try { g(clone, 'fetch', '-q', '--tags', 'origin'); } catch { plain = 1; }
  assert.equal(plain, 1, 'the fixture holds the fault: a plain fetch of every tag refuses the moved door-live');
  g(clone, ...fetchArgs());
  assert.equal(g(clone, 'rev-parse', 'origin/main'), g(work, 'rev-parse', 'HEAD'), 'main is fetched past a moved door tag');
  assert.equal(g(clone, 'rev-parse', 'green/20270101T010000Z^{commit}'), g(work, 'rev-parse', 'HEAD'), 'and the new green tag with it');
  fs.rmSync(fx, { recursive: true, force: true }); }

{ // a checkout whose job code is not the tip's runs the tip's own job (report ae382b47)
  const am = await import('./after-main.mjs'), stale = (r, t) => (am.staleAt ? am.staleAt(r, t) : 'no staleAt');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'am-stale-')), g = (...a) => execFileSync('git', ['-C', d, '-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { encoding: 'utf8' }).trim();
  try {
    g('init', '-q'); fs.mkdirSync(path.join(d, 'tools/shared'), { recursive: true }); fs.writeFileSync(path.join(d, 'tools/shared/after-main.mjs'), 'old\n'); g('add', '-A'); g('commit', '-qm', 'old');
    const old = g('rev-parse', 'HEAD');
    fs.writeFileSync(path.join(d, 'tools/shared/after-main.mjs'), 'new\n'); fs.writeFileSync(path.join(d, 'README.md'), 'x\n'); g('add', '-A'); g('commit', '-qm', 'new');
    const tip = g('rev-parse', 'HEAD');
    g('checkout', '-q', old);
    assert.equal(stale(d, tip), true, "a checkout behind the tip in its job's code runs the tip's own job, never its stale copy");
    g('checkout', '-q', tip);
    assert.equal(stale(d, tip), false, 'a checkout at the tip runs its own code');
    fs.writeFileSync(path.join(d, 'README.md'), 'edited\n');
    assert.equal(stale(d, tip), true, 'a change anywhere in the tree (bin/report, the check\'s tools) is the tip\'s code no longer');
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
}
test('after-main re-derives the projects\' contracts at the tip, from the last green, and a crash is said', async () => {
  const am = await import('./after-main.mjs'), calls = [];
  const said = await am.rederiveAfter('/wt', 'base1', 'tip1', async (...a) => { calls.push(a.slice(0, 3)); a[3]('re-derived x'); return ['re-derived x']; });
  assert.deepEqual(calls, [['/wt', 'base1', 'tip1']]);
  assert.deepEqual(said, ['re-derived x']);
  const crashed = await am.rederiveAfter('/wt', 'b', 't', async () => { throw new Error('boom\nmore'); });
  assert.deepEqual(crashed, ['contracts not re-derived: boom']);
  const src = fs.readFileSync(new URL('./after-main.mjs', import.meta.url), 'utf8');
  assert.match(src.slice(src.indexOf('async function main()')), /await rederiveAfter\(wt\.dir, last\.sha, tip\)/, 'main() calls it');
});
console.log('ok after-main: verdict, table, report, base, mac mark, fetch');
