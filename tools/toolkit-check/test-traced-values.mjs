#!/usr/bin/env node
/* traced-values.mjs: a value written once its source field is gone is bad unless a gap says so (toolkit-standard §D 0, principle A). */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fieldsOf, grown, itemsOf, judge } from './traced-values.mjs';

let failed = 0, n = 0;
const ok = (name, cond, got) => { n++; if (!cond) failed++; console.log(`${cond ? 'ok' : 'FAIL'} ${name}${cond ? '' : `: ${JSON.stringify(got)}`}`); };
ok('every field at every depth, and no entry of a list', JSON.stringify(fieldsOf({ a: { b: 1 }, c: [{ d: 2 }, 3] })) === '[["a"],["a","b"],["c"],["c","0","d"]]', fieldsOf({ a: { b: 1 }, c: [{ d: 2 }, 3] }));
ok('a value that only goes, or moves up its list, is not new', !grown({ a: [1, 2], b: 3 }, { a: [2] }).length && !grown('.x { a: b }\n.y { c: d }\n', '.x { a: b }\n').length, grown({ a: [1, 2], b: 3 }, { a: [2] }));
ok('a value in another\'s place, and one written more often, are', grown({ a: 1 }, { a: 0 }).join() === '.a 0' && grown('p { m: 0 }\n', 'p { m: 0; n: 0 }\n').join() === '0,n', [grown({ a: 1 }, { a: 0 }), grown('p { m: 0 }\n', 'p { m: 0; n: 0 }\n')]);
ok('a comment of a text is not a value', !grown('a\n', '/* size: 4 */ a\n').length, grown('a\n', '/* size: 4 */ a\n'));

const source = { width: 8, name: 'x' }, by = (convert) => judge(convert, source, ['width']);
ok('a default written for a missing field is bad, and says what', by((s) => ({ out: { width: s.width ?? 0 }, gaps: [] })) === 'writes .width 0', by((s) => ({ out: { width: s.width ?? 0 }, gaps: [] })));
ok('the same with a gap is not; with a gap it always returns, it is', by((s) => ({ out: { width: s.width ?? 0 }, gaps: s.width === undefined ? ['no width'] : [] })) === '' && by((s) => ({ out: { width: s.width ?? 0 }, gaps: ['no height'] })) !== '');
ok('left unwritten, it is not bad', by((s) => ({ out: { width: s.width, name: s.name }, gaps: [] })) === '');
ok('undefined written as a word is bad', by((s) => ({ out: { css: `w${s.width}` }, gaps: [] })) === 'writes .css wundefined', by((s) => ({ out: { css: `w${s.width}` }, gaps: [] })));
const fails = (say) => by((s) => { if (s.width === undefined) throw new Error(say); return { out: { a: 1 }, gaps: [] }; });
ok('a failure that names the field is a gap said; one that does not is bad', fails('no width stated') === '' && /does not name it/.test(fails('Cannot read properties of undefined')), fails('x'));
ok('the source handed in is left as it was', JSON.stringify(source) === '{"width":8,"name":"x"}', source);

// one of the tree's own converters, in two copies: a default planted in one is one more
const ROOT = fileURLToPath(new URL('../../', import.meta.url)), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'traced-values-'));
const say = console.log, quiet = async (root) => { console.log = console.warn = console.error = () => {}; try { return await itemsOf(root); } finally { console.log = say; } };
const LIST = 'tools/toolkit-check/translators.json', ROWS = 'tools/component-contract/contract-rows.mjs';
const copy = (name) => { const to = path.join(tmp, name); execFileSync('git', ['clone', '-q', '--shared', ROOT, to]); fs.writeFileSync(path.join(to, LIST), JSON.stringify({ translators: [{ path: ROWS }] })); return to; };
const dir = copy('planted'), rows = path.join(dir, ROWS), text = fs.readFileSync(rows, 'utf8'), head = 'export function propsOf(contract, spec, gaps = []) {\n';
ok('the plant\'s place is still in contract-rows.mjs', text.split(head).length === 2);
fs.writeFileSync(rows, text.replace(head, `${head}  if (contract.component === 'Tag' && contract.figma && !contract.figma.id) return [{ id: 'planted' }];\n`));
const key = (i) => i.what, was = new Set((await quiet(copy('as-it-is'))).filter((i) => i.bad).map(key)), fresh = (await quiet(dir)).filter((i) => i.bad && !was.has(key(i)));
ok('a value planted for one missing field is one more, that field\'s', fresh.map(key).join('; ') === 'tag ["figma","id"]', fresh.slice(0, 5));
const list = path.join(dir, LIST);
fs.writeFileSync(list, '{ "translators": [] }');
ok('a tree that lists no converter fails, never 0 of 0', /nothing was counted/.test(await quiet(dir).then(() => 'counted', (e) => e.message)));
fs.writeFileSync(list, '{ "translators": [{ "path": "tools/other.mjs" }] }');
const other = await quiet(dir);
ok('a converter no run here takes is bad, and says so', other.length === 1 && other[0].bad === 1 && /no run here/.test(other[0].why), other);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);
process.exitCode = failed ? 1 : 0;
