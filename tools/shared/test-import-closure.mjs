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
  ].join('\n'));
  for (const f of ['a.mjs', 'in-comment.mjs', 'in-block.cjs', 'b.cjs', 'c.cjs', 'd.cjs', 'e.cjs', 'in-string.mjs', 'in-template.mjs', 'in-regex.mjs', 'in-braces.mjs', 'after-a-word.mjs']) put(f, '');
  put('data.json', '{}');
  const got = importClosure([path.join(dir, 'entry.mjs')]).map((f) => path.basename(f));
  ok('a module named only in a comment is not followed', !got.includes('in-comment.mjs') && !got.includes('in-block.cjs'), got.join(' '));
  ok('a module a string, a template\'s text or a regex only quotes is not followed, and the code beside it is (report 58576cad)', !got.some((f) => /^in-(?:string|template|regex)/.test(f)) && ['in-braces.mjs', 'after-a-word.mjs'].every((f) => got.includes(f)), got.join(' '));
  ok('a module loaded through a require bound by any name is followed', got.includes('b.cjs'), got.join(' '));
  ok('a static import and a data file of its own folder are followed', got.includes('a.mjs') && got.includes('data.json'), got.join(' '));
  ok('every require of a comma list is followed, a bound one included', ['c.cjs', 'd.cjs', 'e.cjs'].every((f) => got.includes(f)), got.join(' '));
  const missed = importClosure([path.join(dir, 'entry.mjs'), path.join(dir, 'absent.mjs')]).missed.map(({ file, from }) => `${path.basename(file)}<${from ? path.basename(from) : '-'}`);
  ok('a file named but not there is named in missed, with what named it', missed.includes('gone.mjs<entry.mjs') && missed.includes('absent.mjs<-') && !got.includes('gone.mjs'), missed.join(' '));
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
console.log(`${n} passed`);
