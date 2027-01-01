#!/usr/bin/env node
/* outside-lists.mjs: each form of a typed list of outside facts is counted, what is no such list is not, and what settles one does (toolkit-standard §D 0, principle A). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { read } from './outside-lists.mjs';
import { stale } from './test-outside-lists.mjs';
import { tally } from '../shared/count.mjs';
import { scratchRepo } from '../shared/scratch-repo.mjs';
import { ok, passed } from '../shared/fixtures/checks.mjs';

const said = (src) => read(src).filter((x) => x.bad).map((x) => x.shape).join();
const forms = {
  pairs: "const a = [['role', 1], ['title', 2], ['lang', 3]];",
  'records by n': "const a = [{ n: 'role', k: 1 }, { n: 'title' }, { n: 'lang' }];",
  string: "const a = ' role title lang ';\nif (a.includes(x)) go();",
  call: "take('role', 'title', 'lang');",
  calls: "const s = new Set();\ns.add('role');\ns.add('title');\ns.add('lang');",
  cases: "switch (x) { case 'role': a(); break; case 'title': b(); break; case 'lang': c(); }",
  compared: "if (x.y === 'role') a();\nelse if (x.y === 'title') b();\nconst z = x.y === 'lang' ? 1 : 2;",
  table: "const a = { minWidth: 'min-width', maxWidth: 'max-width', minHeight: 'min-height' };",
};
for (const [form, src] of Object.entries(forms)) ok(`typed as ${form}`, said(src) === form, said(src));
ok('a form the shared reader sees is counted once', said("const a = ['role', 'title', 'lang'];") === 'array', said("const a = ['role', 'title', 'lang'];"));
for (const [kind, words] of Object.entries({ 'Figma node types': ['FRAME', 'TEXT', 'INSTANCE'], 'Figma node fields': ['layoutMode', 'itemSpacing', 'primaryAxisAlignItems'], 'CSS properties': ['border-radius', 'min-width', 'text-align'], 'ARIA roles': ['tablist', 'treegrid', 'alertdialog'] })) {
  const src = `const a = ${JSON.stringify(words)};`, got = read(src);
  ok(`a list of ${kind}`, got[0]?.bad === 1 && got[0].kind === kind, got);
}
const NOT = {
  "words anyone's": "const a = ['width', 'height', 'gap', 'name'];", "a tool's own words": "const a = [['part', 1], ['tone', 2], ['voice', 3]];", 'two names': "const a = [['role', 1], ['title', 2]];",
  'elements being made': "h('div'); h('span'); el.append(h('main'));", 'a thing being made': "const a = { layoutMode: 'across', itemSpacing: 'wide', paddingLeft: 'none' };", 'a sentence': "const a = 'the title of a label';",
  'different things compared': "if (x === 'role') a();\nif (y === 'title') b();\nif (z === 'lang') c();", 'another function': "function f(x) { return x === 'role' || x === 'title'; }\nfunction g(x) { return x === 'lang'; }",
};
for (const [name, src] of Object.entries(NOT)) ok(`no list: ${name}`, said(src) === '', said(src));
ok('the page that settles it, beside it, settles it', said(`// https://example.org/names\n${forms.pairs}`) === '', said(`// https://example.org/names\n${forms.pairs}`));
ok('…and so do our own words, named with a reason', said(`// our words (role, title, lang): a table's columns\n${forms.pairs}`) === '', said(`// our words (role, title, lang): a table's columns\n${forms.pairs}`));
ok('…but not with another word, nor with none', said(`// our words (role, title): a table's columns\n${forms.pairs}\n\n// a reason\n${forms.string}`) === 'pairs,string', 0);
const TYPES = "const a = ['COMPONENT', 'FRAME', 'TEXT'];", lines = (src) => stale(src).join();
ok('beside a list only the counter reads, our words are no stale line (report 65d8d2a0)', lines(`// our words (COMPONENT, FRAME, TEXT): the types a probe draws\n${TYPES}`) === '', lines(`// our words (COMPONENT, FRAME, TEXT): the types a probe draws\n${TYPES}`));
const PAGE = `// our words (COMPONENT, FRAME): the types a probe draws, https://example.org/a\n${TYPES}`;
ok('…nor does an address in the same comment stand in for the words, nor make the right ones stale', lines(PAGE) === '1' && lines(PAGE.replace('FRAME)', 'FRAME, TEXT)')) === '', lines(PAGE));
ok('…and with a word less, or no reason, they are', lines(`// our words (COMPONENT, FRAME): the types a probe draws\n${TYPES}\n\n// our words (COMPONENT, FRAME, TEXT):\n${TYPES}`) === '1,4', lines(`// our words (COMPONENT, FRAME): the types a probe draws\n${TYPES}\n\n// our words (COMPONENT, FRAME, TEXT):\n${TYPES}`));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'outside-lists-')), TOOL = fileURLToPath(new URL('outside-lists.mjs', import.meta.url));
const { put, git, count } = scratchRepo(dir);
git('init', '-q');
put('a.txt', 'x');
const none = count(TOOL); ok('a tree with no list fails, never 0 of 0', none.status !== 0 && /nothing was counted/.test(none.stderr), none.stderr);
put('a.mjs', "const a = ['one', 'two', 'three'];\n");
ok('none of outside facts: 0 of 1', count(TOOL).stdout.trim() === '0 of 1', count(TOOL));
fs.appendFileSync(path.join(dir, 'a.mjs'), `${forms.pairs}\n${forms.pairs.replace(' a', ' b')}\n`);
const items = JSON.parse(count(TOOL, '--items').stdout), src = fs.readFileSync(path.join(dir, 'a.mjs'), 'utf8');
ok('one typed twice is one item with two faults, and its text is the file\'s', tally(items).n === 1 && items.some((i) => i.bad === 2) && items.every((i) => src.includes(i.text)), items);
const first = count(TOOL, '--items').stdout, second = count(TOOL, '--items').stdout; ok('counted twice, it finds the same', first.length > 2 && first === second, [first, second]);
const named = (code) => { put('a.mjs', code); return JSON.parse(count(TOOL, '--items').stdout).map((i) => i.what); }, chain = (...w) => w.map((x) => `if (x === '${x}') go();`).join('\n');
ok('one thing compared with the same names in another order is the same item', JSON.stringify(named(chain('role', 'title', 'lang'))) === JSON.stringify(named(chain('title', 'lang', 'role'))) && named(chain('role', 'title', 'lang')).length === 1, named(chain('title', 'lang', 'role')));
fs.rmSync(dir, { recursive: true });
passed();
