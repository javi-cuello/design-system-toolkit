// code-size.mjs: a code file over the limit is counted, and only our own code is measured.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { LIMIT, sizes } from './code-size.mjs';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'code-size-'));
let n = 0;
const ok = (name, is, why = '') => { assert.ok(is, `${name}${why ? `: ${why}` : ''}`); n++; };
const put = (f, text) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), text); execFileSync('git', ['add', f], { cwd: root }); };
const bad = (f) => sizes(root).find((i) => i.file === f)?.bad;
try {
  execFileSync('git', ['init', '-q', root]);
  assert.throws(() => sizes(root), /no code file read/); n++;
  put('a.mjs', 'a'.repeat(LIMIT)); put('b.mjs', 'b'.repeat(LIMIT + 1)); put('c.css', 'c'.repeat(2 * LIMIT + 1));
  put('bin/run', '#'.repeat(LIMIT + 1)); put('page.html', 'h'.repeat(LIMIT + 1)); put('notes.md', 'm'.repeat(LIMIT + 1));
  ok('a file at the limit passes, one byte more does not', bad('a.mjs') === 0 && bad('b.mjs') === 1);
  ok('a longer one is worse, so growing is seen', bad('c.css') === 2);
  ok('a script with no extension and a page are code; Markdown is not', bad('bin/run') === 1 && bad('page.html') === 1 && bad('notes.md') === undefined);
  put('lib/x/big.js', `lib ${'x'.repeat(LIMIT)}`);
  ok('a folder with no licence is ours', bad('lib/x/big.js') === 1);
  put('copy.html', `<script>${fs.readFileSync(path.join(root, 'lib/x/big.js'), 'utf8')}</script>`);
  ok('…and so is a copy of it', bad('copy.html') === 1);
  put('lib/x/LICENSE', 'MIT');
  ok('one with a licence is not, nor is its text copied whole', bad('lib/x/big.js') === undefined && bad('copy.html') === 0);
  put('copy.html', `<script>${fs.readFileSync(path.join(root, 'lib/x/big.js'), 'utf8')}</script>${'o'.repeat(LIMIT)}`);
  ok('what stands around the copy is measured', bad('copy.html') === 1);
  put('copy.html', `<script>${fs.readFileSync(path.join(root, 'lib/x/big.js'), 'utf8').replace('xx', 'xy')}</script>`);
  ok('a changed copy is ours', bad('copy.html') === 1);
  const article = `# Notes\n\n"Quoted" words, a\ttab and a line.\n${'word '.repeat(LIMIT / 5)}`;
  put('research/topic/article.md', article);
  const held = JSON.stringify(article).slice(1, -1);
  put('research/index.html', `<script>\nconst DATA = {"articles":[{"md":"${held}"}]};\n</script>`);
  ok('a page holding a Markdown file whole, as JSON holds it, is measured without it', bad('research/index.html') === 0);
  put('research/index.html', `<script>\nconst DATA = {"articles":[{"md":"${held.replace('word word', 'word wort')}"}]};\n</script>`);
  ok('…but one changed by a word still counts', bad('research/index.html') === 1);
  put('research/index.html', `<script>\nconst DATA = {"articles":[{"md":"${held}"}]}; ${'f();'.repeat(LIMIT / 4)}\n</script>`);
  ok('…and code beside it in the same line still counts', bad('research/index.html') === 1);
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('./code-size.mjs', import.meta.url)), '--count', '--root', root], { encoding: 'utf8' });
  ok('the count is said', run.stdout === '6 of 7\n', run.stdout + run.stderr);
} finally { fs.rmSync(root, { recursive: true, force: true }); }
console.log(`${n} passed`);
