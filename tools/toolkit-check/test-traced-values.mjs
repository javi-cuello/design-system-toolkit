#!/usr/bin/env node
/* traced-values.mjs: a value written once its source field is gone is bad unless a gap says so (toolkit-standard §D 0, principle A). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fieldsOf, grown, itemsOf, judge, saidByAbsence } from './traced-values.mjs';
import { tally } from '../shared/count.mjs';
import { worse } from './principles.mjs';
import { ok, passed } from '../shared/fixtures/checks.mjs';

ok('every field at every depth, and no entry of a list', JSON.stringify(fieldsOf({ a: { b: 1 }, c: [{ d: 2 }, 3] })) === '[["a"],["a","b"],["c"],["c","0","d"]]', fieldsOf({ a: { b: 1 }, c: [{ d: 2 }, 3] }));
ok('a list of combinations is one field: a prop left out of an entry is any value of it', JSON.stringify(fieldsOf({ invalid: [{ size: 1 }], drawn: [{ size: 1 }], a: { invalid: { b: 1 } } })) === '[["invalid"],["drawn"],["a"],["a","invalid"],["a","invalid","b"]]', fieldsOf({ invalid: [{ size: 1 }], drawn: [{ size: 1 }], a: { invalid: { b: 1 } } }));
ok('a value that only goes, or moves up its list, is not new', !grown({ a: [1, 2], b: 3 }, { a: [2] }).length && !grown('.x { a: b }\n.y { c: d }\n', '.x { a: b }\n').length, grown({ a: [1, 2], b: 3 }, { a: [2] }));
ok('a value in another\'s place, and one written more often, are', grown({ a: 1 }, { a: 0 }).join() === '.a 0' && grown('p { m: 0 }\n', 'p { m: 0; n: 0 }\n').join() === '0,n', [grown({ a: 1 }, { a: 0 }), grown('p { m: 0 }\n', 'p { m: 0; n: 0 }\n')]);
ok('a comment of a text is not a value', !grown('a\n', '/* size: 4 */ a\n').length, grown('a\n', '/* size: 4 */ a\n'));

ok('a field whose absence the reference defines is told from its words, and no other', [...saidByAbsence('says `overflow: "hidden"`; one that does not says nothing, except. its mode (`blend: "darken"`); one that does not says nothing. `gap: 4`; one at 0 is none.')].join() === 'overflow,blend' && [...saidByAbsence('`gap: 4`; none says nothing')].length === 0);

const source = { width: 8, name: 'x' }, by = (convert) => judge(convert, source, ['width']);
ok('a default written for a missing field is bad, and says what', by((s) => ({ out: { width: s.width ?? 0 }, gaps: [] })) === 'writes .width 0', by((s) => ({ out: { width: s.width ?? 0 }, gaps: [] })));
ok('the same with a gap is not; with a gap it always returns, it is', by((s) => ({ out: { width: s.width ?? 0 }, gaps: s.width === undefined ? ['no width'] : [] })) === '' && by((s) => ({ out: { width: s.width ?? 0 }, gaps: ['no height'] })) !== '');
ok('left unwritten, it is not bad', by((s) => ({ out: { width: s.width, name: s.name }, gaps: [] })) === '');
ok('undefined written as a word is bad', by((s) => ({ out: { css: `w${s.width}` }, gaps: [] })) === 'writes .css wundefined', by((s) => ({ out: { css: `w${s.width}` }, gaps: [] })));
const fails = (say) => by((s) => { if (s.width === undefined) throw new Error(say); return { out: { a: 1 }, gaps: [] }; });
ok('a failure that names the field is a gap said; one that does not is bad', fails('no width stated') === '' && /does not name it/.test(fails('Cannot read properties of undefined')), fails('x'));
const deep = { a: { name: 'x' } }, crash = judge((s) => ({ out: { n: s.a.name.length }, gaps: [] }), deep, ['a']);
ok('a crash that happens to hold the field\'s name is no gap named', judge((s) => ({ out: { n: s.name.length }, gaps: [] }), { name: 'x' }, ['name']) !== '' && crash !== '' && judge((s) => { if (!s.name) fs.readFileSync('/no/name'); return { out: 1, gaps: [] }; }, { name: 'x' }, ['name']) !== '', crash);
ok('a name inside another word of the failure is not the field\'s', fails('no widths-list') !== '' && fails('layer.width: none stated') === '');
ok('the source handed in is left as it was', JSON.stringify(source) === '{"width":8,"name":"x"}', source);

// one of the tree's own converters, in two copies: a default planted in one is one more
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'traced-values-'));
const say = console.log, quiet = async (root) => { console.log = console.warn = console.error = () => {}; try { return await itemsOf(root); } finally { console.log = say; } };
const LIST = 'tools/toolkit-check/translators.json', ROWS = 'tools/component-contract/contract-rows.mjs', TAG = 'tools/contract-editor/sample/components/tag/contract.json';
const copy = (name) => { const to = path.join(tmp, name); execFileSync('git', ['clone', '-q', '--shared', ROOT, to]); fs.writeFileSync(path.join(to, LIST), JSON.stringify({ translators: [{ path: ROWS }] })); return to; };
const dir = copy('planted'), rows = path.join(dir, ROWS), text = fs.readFileSync(rows, 'utf8'), head = 'export function propsOf(contract, spec, gaps = []) {\n';
ok('the plant\'s place is still in contract-rows.mjs', text.split(head).length === 2);
fs.writeFileSync(rows, text.replace(head, `${head}  if (contract.component === 'Tag' && contract.figma && !contract.figma.id) return [{ id: 'planted' }];\n`));
const asIs = copy('as-it-is'), before = await quiet(asIs), again = await quiet(asIs);
ok('counted twice, it finds the same', JSON.stringify(again) === JSON.stringify(before), [before.length, again.length]);
const key = (i) => i.what, was = new Set(before.filter((i) => i.bad).map(key)), fresh = (await quiet(dir)).filter((i) => i.bad && !was.has(key(i)));
ok('a value planted for one missing field is one more, that field\'s', fresh.map(key).join('; ') === `${ROWS} ["figma","id"]` && fresh[0].file === TAG, fresh.slice(0, 5));

// held against the tree before, as principles.mjs --check does: an item goes with its field, and only with it
const holds = (root) => (file, t) => { const at = path.join(root, file); return fs.existsSync(at) && (!t || fs.readFileSync(at, 'utf8').includes(t)); };
const against = (root, items) => worse({ A6: { ...tally(before), items: before } }, { A6: { ...tally(items), items } }, { has: holds(root) });
ok('an item\'s file holds its text', before.every((i) => i.text && holds(asIs)(i.file, i.text)), before.find((i) => !i.text || !holds(asIs)(i.file, i.text)));
const less = copy('a-field-less'), tag = path.join(less, TAG), { typography, ...label } = JSON.parse(fs.readFileSync(tag, 'utf8')).anatomy.label;
const contract = JSON.parse(fs.readFileSync(tag, 'utf8')); contract.anatomy.label = label; fs.writeFileSync(tag, JSON.stringify(contract, null, 2));
const left = await quiet(less);
ok('a fixture that lost a field is not said to be uncounted', typography && left.length === before.length - 1 && !against(less, left).length, [before.length - left.length, against(less, left)]);
const unread = before.filter((i) => !(i.what.endsWith('"typography"]') && i.file === TAG));
ok('a field its fixture still holds and nothing reads is', unread.length === before.length - 1 && /no longer counted, though .*tag\/contract\.json still holds it/.test(against(asIs, unread).join()), against(asIs, unread));
const list = path.join(dir, LIST);
fs.writeFileSync(list, '{ "translators": [] }');
ok('a tree that lists no converter fails, never 0 of 0', /nothing was counted/.test(await quiet(dir).then(() => 'counted', (e) => e.message)));
fs.writeFileSync(list, '{ "translators": [{ "path": "tools/other.mjs" }] }');
const other = await quiet(dir);
ok('a converter no run here takes is bad, and says so', other.length === 1 && other[0].bad === 1 && /no run here/.test(other[0].why), other);
fs.rmSync(tmp, { recursive: true, force: true });
passed();
