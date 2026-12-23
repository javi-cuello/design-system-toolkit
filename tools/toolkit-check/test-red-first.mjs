// node --test tools/toolkit-check/test-red-first.mjs — a fix with a red run on record, one without, and what --prove refuses to record.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { read } from './red-first.mjs';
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
  const [f] = fs.readdirSync(path.join(root, 'tools/toolkit-check/red-cases')), kept = JSON.parse(fs.readFileSync(path.join(root, 'tools/toolkit-check/red-cases', f), 'utf8'));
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
