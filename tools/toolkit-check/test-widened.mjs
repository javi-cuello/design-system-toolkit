// node --test tools/toolkit-check/test-widened.mjs — a bound or a waiver moved with a dated reason, and one moved without.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { boundsOf, numbersOf, waiversOf, read, raisedIn } from './widened.mjs';

const SCRIPT = fileURLToPath(new URL('./widened.mjs', import.meta.url));
const made = [];
test.after(() => made.forEach((d) => fs.rmSync(d, { recursive: true, force: true }))); // not-shared: made holds only the temp folders below
/* A repo of commits, each { day, files }: null takes a file away. */
function repo(...commits) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-widened-')); made.push(root);
  const git = (day, ...a) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { env: { ...process.env, GIT_AUTHOR_DATE: `${day}T12:00:00Z`, GIT_COMMITTER_DATE: `${day}T12:00:00Z` } });
  git('2026-01-01', 'init', '-q');
  for (const { day, files } of commits) {
    for (const [f, t] of Object.entries(files)) { if (t === null) fs.rmSync(path.join(root, f)); else { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), typeof t === 'string' ? t : JSON.stringify(t)); } }
    git(day, 'add', '-A'); git(day, 'commit', '-qm', 'c');
  }
  return root;
}
const bad = (root) => read(root).items.filter((i) => i.bad).map((i) => i.what);
const at = (day, text, file = 'a.mjs') => ({ day, files: { [file]: text } });

test('a named number is read alone, in a run and as a line of numbers; a unit, a version and words are not', () => {
  assert.deepEqual(numbersOf('export const A = 3, B = 4 * 1_000;'), [['A', '3'], ['B', '4*1000']]);
  assert.deepEqual(numbersOf("const LIMITS = { words: 800, 'a-b': 2 };"), [['LIMITS', "{words:800,'a-b':2}"]]);
  assert.deepEqual(numbersOf('const RUN = [1, 0.5];'), [['RUN', '[1,0.5]']]);
  // worked out from another one: either order, any way a number is written, in a run
  for (const v of ['W - 4e4', '40000 - W', '24*HOUR', '(W - 5) / 2', 'W - KEPT']) assert.deepEqual(numbersOf(`const A = ${v};`), [['A', v.replace(/ /g, '')]], v);
  assert.deepEqual(numbersOf('const HOUR = 36e5, OLD = 24 * HOUR;'), [['OLD', '24*HOUR']]);
  for (const l of ['const A = OTHER;', 'const DAY = 24 * 3600;', 'const SCHEMA_VERSION = 2;', "const NAME = 'x3';", "const TAGS = { 0: 'cmap' };"]) assert.deepEqual(numbersOf(l), [], l);
  assert.deepEqual(boundsOf('// one\n// two\nconst A = 1;\nconst B = 2; // three\nfoo();\nconst C = 3;').map((b) => b.said.split('\n').filter(Boolean).length), [2, 3, 0]);
});
test('a widening is a ceiling raised or a floor lowered, in a tool of ours; a value from another name is not weighed', () => {
  const by = (file, was, now) => raisedIn(file, `const ${was};\n`, `const ${now};\n`).map((b) => b.name);
  assert.deepEqual(by('tools/x.mjs', 'LIMIT = 5', 'LIMIT = 9'), ['LIMIT']);
  assert.deepEqual(by('tools/x.mjs', 'LIMIT = 9', 'LIMIT = 5'), []);
  assert.deepEqual(by('tools/x.mjs', 'RUNS_MIN = 5', 'RUNS_MIN = 3'), ['RUNS_MIN']);
  assert.deepEqual(by('tools/x.mjs', 'WAIT = 4 * 1_000', 'WAIT = 5 * 1_000'), ['WAIT']);
  assert.deepEqual(by('tools/x.mjs', "LIMITS = { words: 800, 'a-b': 2 }", "LIMITS = { words: 800, 'a-b': 3 }"), ['LIMITS']);
  assert.deepEqual(by('tools/x.mjs', 'SAVE = W - 4e4', 'SAVE = W - 3e4'), [], 'worked out from another name: not weighed');
  assert.deepEqual(by('tools/test-x.mjs', 'LIMIT = 5', 'LIMIT = 9'), [], "a test's is none of ours");
});
test('a number never changed is sound, and one changed with no date, or an old one, is not', () => {
  assert.deepEqual(bad(repo(at('2026-01-02', 'const A = 1;'))), []);
  assert.deepEqual(bad(repo(at('2026-01-02', 'const A = 1;'), at('2026-02-02', 'const A = 2; // more fit'))), ['A']);
  assert.deepEqual(bad(repo(at('2026-01-02', 'const A = 1; // chosen 2026-01-02'), at('2026-02-02', 'const A = 2; // chosen 2026-01-02'))), ['A']);
  assert.deepEqual(bad(repo(at('2026-01-02', 'const L = { n: 1 };'), at('2026-02-02', 'const L = { n: 2 };'))), ['L']);
  assert.deepEqual(bad(repo(at('2026-01-02', 'const W = 9;\nfoo();\nconst A = 1;'), at('2026-02-02', 'const W = 9;\nfoo();\nconst A = W - 4;'))), ['A'], 'now worked out from another');
  assert.deepEqual(bad(repo(at('2026-01-02', 'const A = W - 4;'), at('2026-02-02', 'const A = W - 8;'))), ['A']);
});
test('a date before the change is of the value before it, or of none, however near', () => {
  for (const said of ['2026-01-02', '2026-01-20', '2026-02-01']) assert.deepEqual(bad(repo(at('2026-01-02', 'const A = 1;'), at('2026-02-02', `const A = 2; // measured ${said}`))), ['A'], said);
  assert.deepEqual(bad(repo(at('2026-01-02', 'const A = 1;'), at('2026-02-02', 'const A = 2; // ruled 2026-02-02'), at('2026-03-02', 'const A = 3; // ruled 2026-02-02'))), ['A'], 'the last change is the one judged');
});
test('…and one with a date on or after the change is, on the line or above, whatever else changed after', () => {
  for (const t of ['const A = 2; // measured 2026-02-02', '// said later, 2026-02-05\nconst A = 2;']) assert.deepEqual(bad(repo(at('2026-01-02', 'const A = 1;'), at('2026-02-02', t), at('2026-03-02', `${t}\nconst B = 1;`))), [], t);
});
test('a number moved to another file keeps its past, and a change made in the move is one', () => {
  const start = at('2026-01-02', 'const A = 1;'), wide = at('2026-02-02', 'const A = 2;');
  assert.deepEqual(bad(repo(start, { day: '2026-03-02', files: { 'a.mjs': 'foo();', 'b.mjs': 'const A = 1;' } })), []);
  assert.deepEqual(bad(repo(start, wide, { day: '2026-03-02', files: { 'a.mjs': null, 'b.mjs': 'const A = 2;' } })), ['A']);
  assert.deepEqual(bad(repo(start, { day: '2026-03-02', files: { 'a.mjs': null, 'b.mjs': 'const A = 2;' } })), ['A']);
});
test('a change not committed yet is one', () => {
  const root = repo(at('2026-01-02', 'const A = 1;'));
  fs.writeFileSync(path.join(root, 'a.mjs'), 'const A = 9;');
  assert.deepEqual(bad(root), ['A']);
});

const W = (o) => ({ waivers: [{ date: '2026-01-02', reason: 'r', cells: ['a'], ...o }] }), base = 'const A = 1;';
const waived = (...ws) => read(repo(at('2026-01-01', base), ...ws.map(([day, w]) => ({ day, files: { 'w.json': w } })))).items.filter((i) => i.file === 'w.json').map((i) => i.bad);
test('a waiver needs a date and a reason, in a field or in its words', () => {
  assert.deepEqual(waived(['2026-01-02', W()]), [0]);
  assert.deepEqual(waived(['2026-01-02', W({ date: undefined })]), [1]);
  assert.deepEqual(waived(['2026-01-02', W({ date: undefined, reason: 'ruled 2026-01-02' })]), [0]);
  assert.deepEqual(waived(['2026-01-02', W({ reason: undefined })]), [1]);
  assert.deepEqual(waived(['2026-01-02', { exempt: { _: 'x', paths: ['a', 'b'] } }]), [1, 1], 'a bare name in such a list has neither');
  assert.deepEqual(waiversOf(JSON.stringify({ checks: [{ why: 'x' }], gate: { reason: 'x' } })), [], 'a why elsewhere is no waiver');
  assert.deepEqual(waiversOf(JSON.stringify({ not: [{ reason: 'reads a file, no converter', paths: ['a'] }], own: [{ reason: 'r', paths: ['b'] }] })).map((w) => w.list), ['own'], 'what a thing is, said with a reason, waives nothing');
});
test('a waiver given the date it lacked keeps its name, and two of one list and reason are told apart by theirs', () => {
  const names = (...ws) => read(repo(at('2026-01-01', base), { day: '2026-01-02', files: { 'w.json': { waivers: ws.flatMap((w) => w.waivers) } } })).items.filter((i) => i.file === 'w.json').map((i) => i.what);
  assert.deepEqual(names(W({ date: undefined })), names(W()));
  const two = names(W(), W({ date: '2026-01-03', cells: ['b'] }));
  assert.equal(new Set(two).size, 2, two.join());
  assert.equal(two[0], names(W())[0], 'a second one leaves the first its name');
});
test('what a waiver covers may shrink, and may not grow after its date', () => {
  assert.deepEqual(waived(['2026-01-02', W({ cells: ['a', 'b'] })], ['2026-02-02', W()]), [0]);
  assert.deepEqual(waived(['2026-01-02', W()], ['2026-02-02', W({ cells: ['a', 'b'] })]), [1]);
  assert.deepEqual(waived(['2026-01-02', W()], ['2026-02-02', W({ cells: ['a', 'b'], date: '2026-02-02' })]), [0]);
  assert.deepEqual(waived(['2026-01-01', W()], ['2026-01-02', W({ cells: ['a', 'b'] })]), [0], 'grown by its date');
  assert.deepEqual(waived(['2026-01-02', W()], ['2026-02-02', W({ cells: ['a', 'b'], date: '2020-01-01' })]), [1], 'a date moved back as it grows');
  assert.deepEqual(waived(['2026-01-02', W({ date: undefined })], ['2026-02-02', W({ cells: ['a', 'b'] })]), [1], 'a date given late, earlier than the growth');
  const twins = (a, b) => ({ waivers: [...W(a).waivers, ...W({ date: '2026-01-03', ...b }).waivers] });
  assert.deepEqual(waived(['2026-01-03', twins({}, { cells: ['z'] })], ['2026-02-02', twins({ cells: ['a', 'b'], date: '2020-01-01' }, { cells: ['z'] })]), [1, 0], 'one of two that share a list and a reason, its date moved back as it grows');
  assert.deepEqual(waived(['2026-01-02', W()], ['2026-02-02', twins({}, { cells: ['z'], date: '2026-02-02' })]), [0, 0], 'a second one beside it, dated the day it came');
  const inWords = (day, cells) => W({ date: undefined, reason: `ruled ${day}`, cells });
  assert.deepEqual(waived(['2026-01-02', inWords('2026-01-02', ['a'])], ['2026-02-02', inWords('2020-01-01', ['a', 'b'])]), [1], 'the date in its words, moved back as it grows');
});
test('the count says its items, and a tree with no number or no whole history fails', () => {
  const run = (root, ...a) => spawnSync(process.execPath, [SCRIPT, '--root', root, ...a], { encoding: 'utf8' });
  const root = repo(at('2026-01-02', 'const A = 1;'), at('2026-02-02', 'const A = 2;\nconst B = 1;'));
  assert.equal(run(root, '--count').stdout, '1 of 2\n');
  const none = run(repo(at('2026-01-02', 'foo();')), '--count');
  assert.ok(none.status !== 0 && /no named number was read/.test(none.stderr) && !none.stdout, none.stdout);
  const shallow = fs.mkdtempSync(path.join(os.tmpdir(), 'test-widened-')); made.push(shallow);
  execFileSync('git', ['clone', '-q', '--depth', '1', `file://${root}`, `${shallow}/c`]);
  assert.match(run(`${shallow}/c`, '--count').stderr, /no whole history/);
});
