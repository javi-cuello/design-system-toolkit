// node --test tools/toolkit-check/test-source-matches.mjs — a test that asks a tool's source, and one that asks what the tool does.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { asksOf } from './source-matches.mjs';

const SCRIPT = fileURLToPath(new URL('./source-matches.mjs', import.meta.url));
const HEAD = `import fs, { readFileSync } from 'node:fs'; import path, { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; import assert from 'node:assert';
const HERE = dirname(fileURLToPath(import.meta.url)); const src = readFileSync(join(HERE, 'tool.mjs'), 'utf8');\n`;
const asks = (body, head = HEAD) => asksOf(head + body, 'kit/test-tool.mjs', (f) => ['kit/tool.mjs', 'lib/other.js'].includes(f));
const n = (body, head) => asks(body, head).asks.length;

test('each way of asking a source is one question', () => {
  for (const q of ['ok(/x/.test(src))', "ok(src.includes('x'))", "ok(!src.startsWith('x'))", 'assert.match(src, /x/)', 'assert.doesNotMatch(src, /x/)', 'ok(!!src.match(/x/))', 'ok((src.match(/x/g) || []).length === 2)', "ok(src.indexOf('x') > 0)", "ok(src.indexOf('x') !== -1)", 'if (/x/.exec(src)) fail()', "ok(src === 'x')"]) assert.equal(n(q), 1, q);
  assert.deepEqual(asks('\nok(/x/.test(src))').asks, [{ line: 4, of: 'kit/tool.mjs' }], 'with its line and the file asked');
});
test('a source is known however its path is written, and through what keeps it text', () => {
  for (const q of ["ok(/x/.test(readFileSync(new URL('./tool.mjs', import.meta.url), 'utf8')))", "const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8'); ok(/x/.test(read('../lib/other.js')))", "function read(f) { return fs.readFileSync(path.join(HERE, f), 'utf8'); } const a = read('tool.mjs'); ok(/x/.test(a))", "const ROOT = path.resolve(HERE, '..'); ok(/x/.test(fs.readFileSync(`${ROOT}/lib/other.js`, 'utf8')))", "ok(/x/.test(fs.readFileSync(HERE + '/tool.mjs', 'utf8')))", "const part = src.split('a')[1].trim(); ok(/x/.test(part))", "const cut = src.slice(src.indexOf('a'), src.indexOf('b', src.indexOf('a'))); ok(cut.includes('x'))"]) assert.equal(n(q), 1, q);
});
test('what a tool made, and a source cut out to be run, are not', () => {
  for (const q of ["const out = execFileSync('node', [join(HERE, 'tool.mjs')], { encoding: 'utf8' }); ok(/x/.test(out)); assert.match(out, /y/)", "ok(/x/.test(readFileSync(join(HERE, 'data.json'), 'utf8')))", "const f = new Function(src.slice(src.indexOf('a'), src.indexOf('b'))); ok(f() === 1)", "const body = /x/.exec(src)[1]; ok(run(body) === 2)", "const b = /x/.test(src) ? src : src.slice(2); ok(run(b))", "function t(src) { ok(/x/.test(src)); } t(out)"]) assert.equal(n(q), 0, q);
});
test('a read of this repo by a name made as it runs is said, and one of a file elsewhere apart', () => {
  const r = asks("for (const f of list()) ok(/x/.test(readFileSync(join(HERE, f), 'utf8')));\nok(/x/.test(readFileSync(out, 'utf8')))");
  assert.deepEqual([r.asks.length, r.unread, r.made], [0, [3], 1]);
});

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'test-source-matches-'));
test.after(() => fs.rmSync(root, { recursive: true, force: true }));
const put = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); execFileSync('git', ['-C', root, 'add', '-A']); };
const run = (...a) => spawnSync(process.execPath, [SCRIPT, '--root', root, ...a], { encoding: 'utf8' });
test('the count is one item for each test file, its faults its questions; a tree with no test fails', () => {
  execFileSync('git', ['init', '-q', root]);
  put('kit/tool.mjs', 'export const x = 1;\n');
  const none = run('--count');
  assert.ok(none.status !== 0 && /no test was read/.test(none.stderr) && !/0 of 0/.test(none.stdout), none.stdout + none.stderr);
  put('kit/test-tool.mjs', `${HEAD}ok(/x/.test(src)); ok(src.includes('y'));\n`);
  put('kit/test-sound.mjs', "import { x } from './tool.mjs'; ok(x === 1);\n");
  put('kit/test-shell.sh', 'grep x tool.mjs\n');
  assert.equal(run('--count').stdout, '1 of 2\n');
  assert.deepEqual(JSON.parse(run('--count', '--items').stdout), [{ file: 'kit/test-sound.mjs', bad: 0 }, { file: 'kit/test-tool.mjs', bad: 2 }]);
  assert.match(run('--count').stderr, /1 test\(s\) in another language were not opened: kit\/test-shell\.sh/);
});
