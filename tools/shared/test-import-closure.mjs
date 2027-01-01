// tools/shared/import-closure.mjs: the files a module runs through, its module names read by module-names.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { importClosure } from './import-closure.mjs';
import { ok, n } from './cases.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'import-closure-'));
try {
  const put = (f, text) => fs.writeFileSync(path.join(dir, f), text);
  put('entry.mjs', [
    "import { a } from './a.mjs';",
    "// import { gone } from './in-comment.mjs';",
    "/* require('./in-block.cjs') */",
    "import { createRequire } from 'node:module';",
    'const load = createRequire(import.meta.url);',
    "const b = load('./b.cjs');",
    "const data = new URL('./data.json', import.meta.url);",
    "const c = require('./c.cjs'), d = require('./d.cjs'), later = require;",
    "later('./e.cjs');",
    "import { gone } from './gone.mjs';",
    "const said = \"import x from './in-string.mjs'\", tpl = `require('./in-template.mjs') ${require('./in-braces.mjs')}`, re = /import '.\\/in-regex.mjs'/;",
    "ok('no import', require('./after-a-word.mjs'));",
    "if (ok(1)) /'/.test(said); import('./after-an-if.mjs');",
    "const sum = (1 + 2) / 3; import('./after-a-sum.mjs'); ok(4) / 2;",
    "o.\n  if(a) / 2; import('./after-a-dot.mjs'); b / 3;",
    `if /* the ${'long '.repeat(12)}way */ (a) /'/.test(b); import('./after-a-comment.mjs');`,
    `a /* ${'x'.repeat(45)} */ / 2; import('./after-a-name.mjs'); b / 3;`,
    "for await (const x of y) /'/.test(x); import('./after-an-await.mjs');",
    "let five = 5.\n  if (a) /'/.test(b); import('./after-a-number.mjs');",
    "f(.../'/[Symbol.split](b)); import('./after-a-spread.mjs');",
    "f({ a: 1 } / 2, '/'); import('./after-an-object.mjs');",
    "const g = () => { f(); }\n/'/.test(b); import('./after-a-block.mjs');",
    "switch (a) { case b ? 1 : 2: { f(); } /'/.test(b); import('./after-a-case.mjs'); }",
    "a = b ? { c: { d: 1 } } / 2 : {} / 2, '/'; import('./after-a-choice.mjs');",
    "a = function () { f(); } / 2, '/'; import('./after-a-function.mjs');",
    "const h = () => { return async function () {} / 2, '/'; }; import('./after-an-async.mjs');",
    "export default function () { f(); }\n/'/.test(b); import('./after-an-export.mjs');",
    "debugger\n/'/.test(b); import('./after-a-debugger.mjs');",
    "a = b! / 2, '/'; import('./after-a-bang.mjs');",
    "a = b()\n!/'/.test(c); import('./after-a-not.mjs');",
    "a = { b: {} / 2, c: '/' }; import('./after-a-key.mjs');",
    "if (a) { { f(); } /'/.test(b); } import('./after-a-nested.mjs');",
    "a = b ?? 1; c = d?.e; on: { f(); } /'/.test(b); import('./after-a-label.mjs');",
    "f(`${a}`, b) / 2; if (c) { f(); } /'/.test(b); import('./after-a-template.mjs');",
    "\u00a0/'/.test(b); import('./after-a-wide-space.mjs');",
    "b instanceof /'/.constructor; import('./after-an-instanceof.mjs');",
  ].join('\n'));
  for (const f of ['a.mjs', 'in-comment.mjs', 'in-block.cjs', 'b.cjs', 'c.cjs', 'd.cjs', 'e.cjs', 'in-string.mjs', 'in-template.mjs', 'in-regex.mjs', 'in-braces.mjs', 'after-a-word.mjs', 'after-an-if.mjs', 'after-a-sum.mjs', 'after-a-dot.mjs', 'after-a-comment.mjs', 'after-a-name.mjs', 'after-an-await.mjs', 'after-a-number.mjs', 'after-a-spread.mjs', 'after-an-object.mjs', 'after-a-case.mjs', 'after-a-choice.mjs', 'after-a-function.mjs', 'after-a-label.mjs', 'after-an-async.mjs', 'after-an-export.mjs', 'after-a-key.mjs', 'after-a-debugger.mjs', 'after-a-bang.mjs', 'after-a-not.mjs', 'after-a-nested.mjs', 'after-a-block.mjs', 'after-a-template.mjs', 'after-a-wide-space.mjs', 'after-an-instanceof.mjs']) put(f, '');
  put('data.json', '{}');
  const got = importClosure([path.join(dir, 'entry.mjs')]).map((f) => path.basename(f));
  ok('a module named only in a comment is not followed', !got.includes('in-comment.mjs') && !got.includes('in-block.cjs'), got.join(' '));
  ok('a module a string, a template\'s text or a regex only quotes is not followed, and the code beside it is (report 58576cad)', !got.some((f) => /^in-(?:string|template|regex)/.test(f)) && ['in-braces.mjs', 'after-a-word.mjs'].every((f) => got.includes(f)), got.join(' '));
  ok('a quote in a regex after the brackets of an if hides no import after it, and a division after a sum is no regex', ['after-an-if.mjs', 'after-a-sum.mjs'].every((f) => got.includes(f)), got.join(' '));
  ok('…however far the word before is: past a line end and its dot, or a long comment; and after for await, a number that ends in a dot, and a spread', ['after-a-dot.mjs', 'after-a-comment.mjs', 'after-a-name.mjs', 'after-an-await.mjs', 'after-a-number.mjs', 'after-a-spread.mjs', 'after-an-object.mjs', 'after-a-case.mjs', 'after-a-choice.mjs', 'after-a-function.mjs', 'after-a-label.mjs', 'after-an-async.mjs', 'after-an-export.mjs', 'after-a-key.mjs', 'after-a-debugger.mjs', 'after-a-bang.mjs', 'after-a-not.mjs', 'after-a-nested.mjs', 'after-a-block.mjs', 'after-a-template.mjs', 'after-a-wide-space.mjs', 'after-an-instanceof.mjs'].every((f) => got.includes(f)), got.join(' '));
  ok('a module loaded through a require bound by any name is followed', got.includes('b.cjs'), got.join(' '));
  ok('a static import and a data file of its own folder are followed', got.includes('a.mjs') && got.includes('data.json'), got.join(' '));
  ok('every require of a comma list is followed, a bound one included', ['c.cjs', 'd.cjs', 'e.cjs'].every((f) => got.includes(f)), got.join(' '));
  const missed = importClosure([path.join(dir, 'entry.mjs'), path.join(dir, 'absent.mjs')]).missed.map(({ file, from }) => `${path.basename(file)}<${from ? path.basename(from) : '-'}`);
  ok('a file named but not there is named in missed, with what named it', missed.includes('gone.mjs<entry.mjs') && missed.includes('absent.mjs<-') && !got.includes('gone.mjs'), missed.join(' '));
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`${n} passed`);
