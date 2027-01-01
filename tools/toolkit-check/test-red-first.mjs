// node --test tools/toolkit-check/test-red-first.mjs — a fix with a red run on record, one without, and what --prove refuses to record.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RECORDS, read, recordOf } from './red-first.mjs';
import { scratchRepo } from '../shared/scratch-repo.mjs';

const SCRIPT = fileURLToPath(new URL('./red-first.mjs', import.meta.url));
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-red-first-'));
test.after(() => fs.rmSync(root, { recursive: true, force: true }));
const { git, put } = scratchRepo(root);
const commit = (message, files) => { for (const [f, t] of Object.entries(files)) put(f, t); git('add', '-A'); git('commit', '-qm', message); return git('rev-parse', 'HEAD'); };
const run = (...a) => { const r = spawnSync(process.execPath, [SCRIPT, '--root', root, ...a], { encoding: 'utf8' }); return { status: r.status, out: r.stdout + r.stderr }; };
const CASE = (name, want) => `import { double } from './kit.mjs';\nif (double(2) !== ${want}) { console.error('not ok ${name}'); process.exit(1); }\nconsole.log('ok ${name}');\n`;
const bad = () => read(root).items.filter((i) => i.bad).map((i) => i.id.split('@')[0]);

git('init', '-q');
test('a tree where nothing settles a report fails, never "0 of 0"', () => {
  commit('start', { 'kit.mjs': 'export const double = (n) => n + 1;\n', 'README.md': 'a\n' });
  const r = run('--count');
  assert.ok(r.status !== 0 && /settles a report/.test(r.out) && !/0 of 0/.test(r.out), r.out);
});
let fix;
test('a fix is bad until its red run is recorded, and the record is written by the run', () => {
  fix = commit('fix\n\nReport: aaaaaaaa', { 'kit.mjs': 'export const double = (n) => n * 2;\n', 'test-kit.mjs': CASE('two doubled is four', 4) });
  assert.equal(run('--count').out, '1 of 1\n');
  const r = run('--prove', fix, '--test', 'test-kit.mjs', '--case', 'two doubled is four');
  assert.equal(r.status, 0, r.out);
  assert.equal(run('--count').out, '0 of 1\n');
  const [f] = fs.readdirSync(path.join(root, RECORDS)), kept = JSON.parse(fs.readFileSync(path.join(root, RECORDS, f), 'utf8'));
  assert.deepEqual([`${RECORDS}/${f}`, f, `tools/${f}`, `${RECORDS}/old/${f}`, `${RECORDS}/x.mjs`, `${RECORDS}/${f}.txt`].map(recordOf), ['aaaaaaaa', null, null, null, null, null], 'who reads records by path is told which files they are');
  assert.deepEqual({ ...kept, at: 0, red: /^20\d\d-\d\d-\d\d$/.test(kept.red) }, { report: 'aaaaaaaa', at: 0, test: 'test-kit.mjs', case: 'two doubled is four', red: true });
});
test('the record holds when the commit is replayed under a new sha, and falls when no test holds the case', () => {
  git('add', '-A'); git('commit', '-q', '--amend', '--no-edit');
  assert.notEqual(git('rev-parse', 'HEAD'), fix);
  assert.deepEqual(bad(), []);
  put('test-kit.mjs', CASE('another', 4));
  assert.deepEqual(bad(), ['aaaaaaaa']);
  git('checkout', '-q', '--', 'test-kit.mjs');
  git('mv', 'test-kit.mjs', 'test-moved.mjs');
  assert.deepEqual(bad(), [], 'a test that moved still holds it');
  git('reset', '-q', '--hard');
});
test('a case is found by the name it prints, where its string escapes a quote', () => {
  const shy = commit('fix\n\nReport: abababab', { 'third.mjs': 'export const third = (n) => n / 3;\n', 'test-t.mjs': "import fs from 'node:fs';\nconst name = 'six\\'s \\\"third\\\" is two';\nif (!fs.existsSync('third.mjs')) { console.error('not ok ' + name); process.exit(1); }\nconsole.log('ok ' + name);\n" });
  const r = run('--prove', shy, '--test', 'test-t.mjs', '--case', 'six\'s "third" is two');
  assert.equal(r.status, 0, r.out);
  assert.deepEqual(bad(), []);
});
test('the gap the door meets (W1.6): a record written by hand passes, as the count reruns nothing and only --prove shows a red', () => {
  commit('fix\n\nReport: abcdabcd', { 'quarter.mjs': 'export const quarter = (n) => n / 4;\n', 'test-q.mjs': "console.log('ok never run red');\n" });
  assert.ok(bad().includes('abcdabcd'), 'no record: bad');
  const at = Number(git('log', '-1', '--format=%at'));
  put(`tools/toolkit-check/red-cases/abcdabcd@${at}.json`, `${JSON.stringify({ report: 'abcdabcd', at, test: 'test-q.mjs', case: 'never run red', red: '2026-12-31' })}\n`);
  assert.ok(!bad().includes('abcdabcd'), 'a record typed by hand, no run behind it, is taken: no proof here tells it from a run\'s');
  git('add', '-A'); git('commit', '-qm', 'its hand-written record');
});
test('a record counts under its own name alone: one that holds another fix\'s is no record of either', () => {
  const at = (id) => Number(git('log', '--format=%at', `--grep=Report: ${id}`, '-1')), one = 'abcdabcd', own = `${RECORDS}/${one}@${at(one)}.json`, was = fs.readFileSync(path.join(root, own), 'utf8');
  commit('fix\n\nReport: fefefefe', { 'fifth.mjs': 'export const fifth = (n) => n / 5;\n', 'test-5.mjs': "console.log('ok a fifth');\n" });
  const other = `${RECORDS}/fefefefe@${at('fefefefe')}.json`;
  // (read last, by its name: it would put its words over the right record's)
  put(other, JSON.stringify({ ...JSON.parse(was), case: 'held by no test' }));
  const said = () => read(root).why.filter((w) => /^(abcdabcd|fefefefe)@/.test(w)).map((w) => w.replace(/@\d+/g, '@<at>').replace(/\([0-9a-f]+\)/, '(<sha>)'));
  assert.deepEqual(said(), ['fefefefe@<at> (<sha>): no red run on record'], 'the right record stands, and the fix the file is named for has none');
  assert.ok(run().out.includes(`${other}: what it holds is not the record of that name`), 'the list names it');
  fs.rmSync(path.join(root, own));
  assert.deepEqual(said().sort(), ['abcdabcd@<at> (<sha>): no red run on record', 'fefefefe@<at> (<sha>): no red run on record'], 'nor does it stand for the fix it speaks of');
  put(other, 'null');
  assert.ok(read(root).misfiled.includes(path.basename(other)), 'one that holds nothing is misfiled, never a crash');
  put(own, was); put(other, JSON.stringify({ report: 'fefefefe', at: at('fefefefe'), test: 'test-5.mjs', case: 'a fifth', red: '2026-12-31' }));
  assert.deepEqual([said(), read(root).misfiled], [[], []]);
  git('add', '-A'); git('commit', '-qm', 'its record');
});
test('a case that was never red, or a test that died before it, is not recorded', () => {
  const never = commit('fix\n\nReport: bbbbbbbb', { 'test-b.mjs': CASE('was always so', 4) });
  assert.match(run('--prove', never, '--test', 'test-b.mjs', '--case', 'was always so').out, /the case was never red/);
  const died = commit('fix\n\nReport: cccccccc', { 'half.mjs': 'export const half = (n) => n / 2;\n', 'test-c.mjs': "import { half } from './half.mjs';\nif (half(2) !== 1) throw new Error('a half');\n" });
  assert.match(run('--prove', died, '--test', 'test-c.mjs', '--case', 'a half').out, /fails on the code before .*, and not at "a half"/);
  assert.match(run('--prove', died, '--test', 'test-c.mjs', '--case', 'no such case').out, /holds no case named/);
  assert.match(run('--prove', died, '--test', 'test-kit.mjs', '--case', 'two doubled is four').out, /is no test this commit changed/);
  const still = commit('fix\n\nReport: dddddddd', { 'test-d.mjs': CASE('two doubled is five', 5) });
  assert.match(run('--prove', still, '--test', 'test-d.mjs', '--case', 'two doubled is five').out, /fails at .* too/);
  assert.deepEqual(bad().sort(), ['bbbbbbbb', 'cccccccc', 'dddddddd']);
});
test('a fix of prose alone needs none; one of code with no test anywhere is bad, and one whose other commit has the test is held there', () => {
  commit('page\n\nReport: eeeeeeee', { 'README.md': 'b\n' });
  commit('code\n\nReport: ffffffff', { 'kit.mjs': 'export const double = (n) => 2 * n;\n' });
  commit('code\n\nReport: aaaaaaaa', { 'kit.mjs': 'export const double = (n) => n + n;\n' });
  assert.deepEqual(bad().sort(), ['bbbbbbbb', 'cccccccc', 'dddddddd', 'ffffffff']);
  const r = run('--prove', 'HEAD~5', '--test', 'test-kit.mjs', '--case', 'x');
  assert.ok(r.status === 1, r.out);
});
test('a commit that settles no report is no fix', () => {
  const plain = commit('tidy', { 'test-kit.mjs': CASE('two doubled is four', 4) + '\n' });
  assert.match(run('--prove', plain, '--test', 'test-kit.mjs', '--case', 'two doubled is four').out, /settles no report/);
});

test('a red run is found after its fix is squashed or picked under another date, and covers that one fix alone', () => {
  const DAY = 86400, at = (n) => `${1893456000 + n * DAY} +0000`, OTHER = 'export const triple = (n) => n * 3;\n', T = (name) => CASE(name, 4).replace('double(2)', 'triple(2) - 2').replace('double', 'triple').replace('./kit', './tri');
  const dateless = (message, n) => { git('add', '-A'); git('commit', '-q', '--date', at(n), '-m', message); return git('rev-parse', 'HEAD'); };
  commit('start of three', { 'tri.mjs': 'export const triple = (n) => n;\n' });
  const base = git('rev-parse', 'HEAD');
  put('tri.mjs', OTHER); put('test-tri.mjs', T('three times two is six'));
  const first = dateless('fix\n\nReport: 99999999', 1);
  assert.equal(run('--prove', first, '--test', 'test-tri.mjs', '--case', 'three times two is six').status, 0);
  dateless('its record', 2);
  assert.ok(!bad().includes('99999999'));
  git('reset', '-q', '--soft', base);
  dateless('squashed\n\nReport: 99999999', 3);
  assert.ok(!bad().includes('99999999'), 'squashed, it is found');
  put('test-tri.mjs', `${T('three times two is six')}// again\n`); put('tri.mjs', `${OTHER}// again\n`);
  dateless('a second fix\n\nReport: 99999999', 4);
  assert.deepEqual(bad().filter((x) => x === '99999999'), ['99999999'], 'the second fix has no red run of its own');
  git('reset', '-q', '--hard', 'HEAD~1');
  put('test-tri.mjs', T('another case')); git('add', '-A'); git('commit', '-q', '--amend', '--no-edit');
  assert.ok(bad().includes('99999999'), 'a squash whose tests do not hold the case is not proven by it');
});

// one repository of its own for --from and --reversed: a fix of two reports whose own test cannot show the second
{ const at = fs.mkdtempSync(path.join(os.tmpdir(), 'test-red-from-')), it = scratchRepo(at);
  test.after(() => fs.rmSync(at, { recursive: true, force: true }));
  const add = (message, files) => { for (const [f, t] of Object.entries(files)) it.put(f, t); it.git('add', '--', ...Object.keys(files)); it.git('commit', '-qm', message); return it.git('rev-parse', 'HEAD'); };
  const go = (...a) => { const r = spawnSync(process.execPath, [SCRIPT, '--root', at, ...a], { encoding: 'utf8' }); return { status: r.status, out: r.stdout + r.stderr }; };
  const dir = path.join(at, 'tools/toolkit-check/red-cases'), kept = () => (fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))) : []);
  const left = () => read(at).items.filter((i) => i.bad).map((i) => i.id.split('@')[0]).sort();
  // cases that each say their own result, one failing never hiding the next
  const each = (cases) => `import * as kit from './kit.mjs';\nlet bad = 0;\n${cases.map(([name, cond]) => `try { const good = ${cond}; if (!good) bad++; console.log((good ? 'ok ' : 'not ok ') + ${JSON.stringify(name)}); } catch (e) { bad++; console.log('not ok ' + ${JSON.stringify(name)} + ': ' + e.message); }`).join('\n')}\nprocess.exit(bad ? 1 : 0);\n`;
  let two, later, before;
  test('--from: a case a later commit wrote, red before the fix and passed at it, is that one report\'s record, dated by its commit, though another case of that test fails there', () => {
    it.git('init', '-q');
    before = add('start', { 'kit.mjs': 'export const double = (n) => n + 1;\nexport const half = (n) => n;\nexport const same = (n) => n;\n' });
    two = add('fix two\n\nReport: aaaaaaaa\nReport: bbbbbbbb', { 'kit.mjs': 'export const double = (n) => n * 2;\nexport const half = (n) => n / 2;\nexport const same = (n) => n;\nexport const third = (n) => n / 3;\n', 'test-kit.mjs': CASE('two doubled is four', 4).replace('double(2)', 'double(4) - 4') });
    later = add('its cases', { 'test-own.mjs': each([['four halved is two', 'kit.half(4) === 2'], ['one is itself', 'kit.same(1) === 1'], ['nine by three', 'kit.third(9) === 3'], ['not yet true', 'kit.double(1) === 5']]) });
    const r = go('--prove', two, '--report', 'bbbbbbbb', '--from', later, '--test', 'test-own.mjs', '--case', 'four halved is two');
    // the third case dies on an export the old code has not, so the file as a whole is refused
    assert.match(r.out, /has not, so it shows no behaviour: .*third is not a function/);
    const ghost = add('its cases, one asking a name nothing declares', { 'test-own.mjs': each([['four halved is two', 'ghost(4) === 2']]) });
    assert.match(go('--prove', two, '--report', 'bbbbbbbb', '--from', ghost, '--test', 'test-own.mjs', '--case', 'four halved is two').out, /has not, so it shows no behaviour: .*ghost is not defined/);
    later = add('its cases, asked through what was there', { 'test-own.mjs': each([['four halved is two', 'kit.half(4) === 2'], ['one is itself', 'kit.same(1) === 1'], ['not yet true', 'kit.double(1) === 5']]) });
    const good = go('--prove', two, '--report', 'bbbbbbbb', '--from', later, '--test', 'test-own.mjs', '--case', 'four halved is two');
    assert.equal(good.status, 0, good.out);
    assert.deepEqual(kept().map((k) => [k.report, k.test, k.case, Object.keys(k.from).join(), typeof k.from.at]), [['bbbbbbbb', 'test-own.mjs', 'four halved is two', 'at', 'number']]);
    assert.deepEqual(left(), ['aaaaaaaa'], 'the other report of that commit is left to its own case');
    it.put('test-own.mjs', each([['one is itself', 'true']]));
    assert.deepEqual(left(), ['aaaaaaaa', 'bbbbbbbb'], 'and it falls when no test holds the case today');
    it.git('checkout', '-q', '--', 'test-own.mjs');
    // (its fixtures come with it, one through another, onto code older than they are)
    const read4 = each([['four halved is two', 'kit.half(four) === 2']]).replace('\n', "\nimport { four } from './fixtures/numbers.mjs';\n");
    const own = add('its case, through a fixture', { 'test-own.mjs': read4, 'fixtures/numbers.mjs': "export { four } from './deeper.mjs';\n", 'fixtures/deeper.mjs': 'export const four = 4;\n' });
    const through = go('--prove', two, '--report', 'bbbbbbbb', '--from', own, '--test', 'test-own.mjs', '--case', 'four halved is two');
    assert.equal(through.status, 0, through.out);
    const opened = each([['four halved is two', 'kit.half(Number(fs.readFileSync(new URL("./fixtures/four.txt", import.meta.url), "utf8"))) === 2']]).replace('\n', "\nimport fs from 'node:fs';\n");
    const onDisk = add('its case, on a file it opens', { 'test-own.mjs': opened, 'fixtures/four.txt': '4' });
    const read5 = go('--prove', two, '--report', 'bbbbbbbb', '--from', onDisk, '--test', 'test-own.mjs', '--case', 'four halved is two');
    assert.equal(read5.status, 0, read5.out);
    // a record that names a later commit no one wrote proves nothing
    const file = path.join(dir, fs.readdirSync(dir)[0]), good4 = fs.readFileSync(file, 'utf8');
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(good4), from: { at: 1 } }));
    assert.match(read(at).why.join('\n'), /names a later commit by a day no commit was written/);
    fs.writeFileSync(file, good4);
  });
  test('--from refuses a commit that is not later, a report the fix does not settle or none named, a case green before, and one not passed at the fix', () => {
    const was = kept().length, from = (c, report, name) => go('--prove', two, ...(report ? ['--report', report] : []), '--from', c, '--test', 'test-own.mjs', '--case', name);
    it.git('checkout', '-q', '--detach', before);
    it.put('test-own.mjs', each([['four halved is two', 'kit.half(4) === 2']])); it.git('add', 'test-own.mjs'); it.git('commit', '-qm', 'beside it');
    const aside = it.git('rev-parse', 'HEAD');
    it.git('checkout', '-q', '-');
    for (const c of [before, two, aside]) assert.match(from(c, 'bbbbbbbb', 'four halved is two').out, /is not later than/);
    assert.match(from(later, 'cccccccc', 'four halved is two').out, /does not settle cccccccc/);
    assert.match(from(later, '', 'four halved is two').out, /name it with --report/);
    assert.match(from(later, 'bbbbbbbb', 'one is itself').out, /the case was never red/);
    assert.match(from(later, 'bbbbbbbb', 'not yet true').out, /does not pass "not yet true" at/);
    assert.match(from(later, 'bbbbbbbb', 'no such').out, /holds no case named/);
    const stops = add('one that stops first', { 'test-stops.mjs': `import { half } from './kit.mjs';\nif (half(8) !== 4) { console.error('stopped'); process.exit(1); }\nconsole.log('ok a later case');\n` });
    assert.match(go('--prove', two, '--report', 'bbbbbbbb', '--from', stops, '--test', 'test-stops.mjs', '--case', 'a later case').out, /and not at "a later case"/);
    assert.equal(kept().length, was, 'and none of them writes');
  });
  test('--reversed: a fix whose case a later commit turned round is held by that commit\'s own case, both sides of it run', () => {
    const T = (name, want) => `import { rim } from './rim.mjs';\nif (rim() !== ${want}) { console.error('not ok ${name}'); process.exit(1); }\nconsole.log('ok ${name}');\n`, R = (n) => `export const rim = () => ${n};\n`;
    add('a rim', { 'rim.mjs': R(0) });
    const guess = add('guess\n\nReport: dddddddd', { 'rim.mjs': R(1), 'test-rim.mjs': T('a rim is one', 1) });
    const idle = add('tidy', { 'test-rim.mjs': `${T('a rim is one', 1)}// tidied\n` });
    const renamed = add('renamed', { 'test-rim.mjs': T('a rim is still one', 1) });
    const turned = add('no guess', { 'rim.mjs': R(2), 'test-rim.mjs': T('a rim is two', 2) });
    const after = add('after', { 'test-rim.mjs': T('a rim is two', 2) + '// after\n' });
    const back = (c, own) => go('--prove', guess, '--test', 'test-rim.mjs', '--case', 'a rim is one', '--reversed', c, '--own', own);
    assert.match(back(idle, 'a rim is one').out, /it is not reversed/);
    assert.match(back(renamed, 'a rim is still one').out, /does not reverse it: "a rim is one" is green at/, 'a case only renamed is not reversed');
    assert.match(back(after, 'a rim is two').out, /does not reverse it: "a rim is one" is red before/, 'a commit after the one that turned it is not that one');
    assert.match(back(turned, '').out, /name its own case with --own/);
    assert.match(back(guess, 'a rim is one').out, /is not later than/);
    assert.ok(left().includes('dddddddd'));
    const r = back(turned, 'a rim is two');
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(kept().filter((k) => k.report === 'dddddddd').map((k) => [k.case, Object.keys(k.reversed).join(), k.reversed.case]), [['a rim is one', 'at,case', 'a rim is two']]);
    assert.ok(!left().includes('dddddddd'));
    it.put('test-rim.mjs', T('a rim is one', 1));
    assert.ok(left().includes('dddddddd'), 'and it falls with the case that turned it round');
    it.git('checkout', '-q', '--', 'test-rim.mjs');
  });
  test('--code: a fix in a judge that lies among the tests is run as it was before, where the case is red (report 84c85109)', () => {
    const J = (n, more = '') => `export const judge = (v) => v > ${n};\n${more}`, T = (cond) => `import * as j from './judge.mjs';\nlet good = false, why = ''; try { good = ${cond}; } catch (e) { why = e.message; }\nconsole.log((good ? 'ok ' : 'not ok ') + 'a two is caught ' + why);\nprocess.exit(good ? 0 : 1);\n`;
    add('a judge', { 'tests/judge.mjs': J(2), 'tests/fixtures/two.txt': '1' });
    const fix = add('it catches two\n\nReport: abababab', { 'tests/judge.mjs': J(1), 'tests/test-judge.mjs': T('j.judge(2)'), 'tests/fixtures/two.txt': '2' });
    const by = (c, ...more) => go('--prove', c, '--test', 'tests/test-judge.mjs', '--case', 'a two is caught', ...more);
    assert.match(by(fix).out, /the case was never red/, 'the commit\'s judge on both sides');
    for (const [f, why] of [['tests/test-judge.mjs', /the test that holds the case/], ['tests/fixtures/two.txt', /is a fixture/], ['kit.mjs', /no file among the tests/]]) assert.match(by(fix, '--code', f).out, why);
    assert.match(by(fix, '--code', 'tests/judge.mjs', '--reversed', fix, '--own', 'x').out, /goes with neither/);
    assert.ok(left().includes('abababab'), 'and none of them writes');
    const r = by(fix, '--code', 'tests/judge.mjs');
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(kept().filter((k) => k.report === 'abababab').map((k) => [k.case, k.code]), [['a two is caught', 'tests/judge.mjs']]);
    assert.ok(!left().includes('abababab'));
    const named = add('it has a name\n\nReport: cdcdcdcd', { 'tests/judge.mjs': J(1, 'export const named = () => true;\n'), 'tests/test-judge.mjs': T('j.named()') });
    assert.match(by(named, '--code', 'tests/judge.mjs').out, /shows no behaviour: .*named is not a function/);
    const born = add('another judge\n\nReport: efefefef', { 'tests/other.mjs': 'export const yes = true;\n', 'tests/test-judge.mjs': `let good = false; try { good = (await import('./other.mjs')).yes; } catch { /* none */ }\nconsole.log((good ? 'ok ' : 'not ok ') + 'a two is caught');\nprocess.exit(good ? 0 : 1);\n` });
    assert.match(by(born, '--code', 'tests/other.mjs').out, /is not in the code before .*shows no behaviour/, 'a judge the fix brought');
  });
  test('--reversed: a commit that only renames what the case calls, and the case with it, reverses nothing', () => {
    const T = (name, call) => `import * as edge from './edge.mjs';\nlet good = false, why = ''; try { good = edge.${call}() === 1; } catch (e) { why = e.message; }\nconsole.log((good ? 'ok ' : 'not ok ') + ${JSON.stringify(name)} + ' ' + why);\nprocess.exit(good ? 0 : 1);\n`;
    add('an edge', { 'edge.mjs': 'export const edge = () => 0;\n' });
    const fix = add('one\n\nReport: eeeeeeee', { 'edge.mjs': 'export const edge = () => 1;\n', 'test-edge.mjs': T('an edge is one', 'edge') });
    const moved = add('renamed', { 'edge.mjs': 'export const border = () => 1;\n', 'test-edge.mjs': T('a border is one', 'border') });
    const r = go('--prove', fix, '--test', 'test-edge.mjs', '--case', 'an edge is one', '--reversed', moved, '--own', 'a border is one');
    assert.match(r.out, /dies on a name that is not there, which shows no behaviour: .*edge\.edge is not a function/);
    assert.ok(left().includes('eeeeeeee'));
  });
}
