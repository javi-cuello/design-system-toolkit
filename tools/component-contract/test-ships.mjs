#!/usr/bin/env node
// ships.mjs: each part's number goes up by one item where one component is made worse, and it alone where the fault is
// its own; what a part cannot judge is bad with its reason; a tree with no library fails. Its own copy of the tree is
// judged, so nothing here depends on what the sample holds today.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PARTS, bareOf, count, libraryOf, logicalOf, themesOf, tokensCssOf, typesOf, unboundOf } from './ships.mjs';
import { contentFrom, htmlContent } from './html-content.mjs';
import * as markup from './to-markup.mjs';
import * as code from './to-code.mjs';
import * as layers from './layers.mjs';
import * as official from './official.mjs';
import { cssName } from '../tokens/names.mjs';
import { findChrome } from '../shared/cdp.mjs';

let n = 0, failed = 0;
const ok = (what, cond, got) => { n++; if (!cond) { failed++; console.log(`FAIL ${what}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); } };
const same = (what, got, want) => ok(what, JSON.stringify(got) === JSON.stringify(want), got);
console.error = () => {};
const OWN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), SAMPLE = 'tools/contract-editor/sample';

/* ── with no browser ── */
same('a corner, a side and a value take their logical names', ['margin-left:0', 'left:0', 'border-top-right-radius:0', 'border-left-width:0', 'text-align:right', 'float:left'].map((d) => { const [prop, value] = d.split(':'); return logicalOf({ prop, value }); }),
  ['margin-inline-start', 'inset-inline-start', 'border-start-end-radius', 'border-inline-start-width', 'text-align: end', 'float: inline-start']);
same('what has no logical twin, or is one, is no fault', ['margin-inline-start:0', 'text-align:start', 'width:0', 'scroll-snap-align:left'].map((d) => { const [prop, value] = d.split(':'); return logicalOf({ prop, value }); }), [null, null, null, null]);
const colours = { collections: { Look: { modes: ['Light', 'Dark'], values: { Light: { 'Color/a': '#fff' }, Dark: { 'Color/a': '#000' } } }, Size: { modes: ['md', 'sm'], values: { md: { 'Space/4': 4 }, sm: { 'Space/4': 2 } } } } };
same('a theme is a mode of a collection that holds colours', themesOf(colours).map((t) => t.name), ['Light', 'Dark']);
same('a library with no second mode has one theme', themesOf({ collections: { Look: { modes: ['Only'], values: { Only: { 'Color/a': '#fff' } } } } }).length, 1);
ok('a theme writes its own mode, the rest at their first', /: #000;/.test(tokensCssOf(colours, { Look: 'Dark' }, cssName)) && /: 4px;/.test(tokensCssOf(colours, { Look: 'Dark' }, cssName)));

ok('a token bound at an opacity is a plain number, whatever its name', /: 0\.4;/.test(tokensCssOf({ collections: { A: { modes: ['x'], values: { x: { 'Fade/a': 0.4 } } } } }, {}, cssName, bareOf({ library: { a: { folder: 'a', anatomy: { root: { opacity: 'Fade/a' } } } } }))));

const index = '<span class=pubdate>1 May 2026</span>', row = (...c) => `<tr><th>${c[0]}<td>x<td>${c[1]}<td>flow<td>${c[2]}<td>g<td>D`;
const page = `Last Updated ${index}<table><caption>List of elements</caption><tr><th>Element<th>Description<th>Categories<th>Parents<th>Children<th>Attributes<th>Interface${row('<a href=x>div</a>', 'flow; palpable', 'flow*')}${row('button', 'flow; phrasing', 'phrasing*')}${row('h1, h2', 'flow', 'phrasing')}</table>`;
same('the index is read by its own columns, a row of several names each its own', contentFrom(page).elements, { div: { categories: ['flow', 'palpable'], children: ['flow*'] }, button: { categories: ['flow', 'phrasing'], children: ['phrasing*'] }, h1: { categories: ['flow'], children: ['phrasing'] }, h2: { categories: ['flow'], children: ['phrasing'] } });
let threw = ''; try { contentFrom('<p>another page'); } catch (e) { threw = e.message; }
ok('a page that is not the index makes nothing', /no list of elements/.test(threw), threw);
ok('the stored index holds what it says it is', Object.keys(htmlContent().elements).length > 100 && /last updated/.test(htmlContent().source));

const G = { markup, code, layers, official, projects: createRequire(import.meta.url)('../snapshot/projects.cjs') };
{ // the token part, both ways
  const L = await libraryOf(OWN, G), c = structuredClone(L.library.Tag);
  same('a component bound throughout has no raw value a token names', unboundOf(c, L, G), []);
  c.anatomy.root.radius = 4; c.anatomy.label.color = '#14171C';
  const style = L.tokens.textStyles[0]; c.anatomy.label.typography = { family: style.family, weight: style.weight, size: style.size, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing };
  same('a raw size, colour and text style a token names are one fault each', unboundOf(c, L, G).length, 3);
  c.anatomy = { root: { ...L.library.Tag.anatomy.root, radius: 5 } };
  same('a raw size no token names is none', unboundOf(c, L, G), []);
  const at = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-none-'));
  try { ok('with no TypeScript to run, the type check says so', typeof typesOf({ ...L, where: null }, G, at) === 'string'); } finally { fs.rmSync(at, { recursive: true, force: true }); }
}

/* ── each part, on a copy of the sample made worse in one place ── */
if (!fs.existsSync(findChrome())) ok('Chrome is here to draw in (none found: install Chrome, the one browser these tests use)', false);
else {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-'));
  const fresh = () => { fs.rmSync(path.join(root, SAMPLE), { recursive: true, force: true }); fs.cpSync(path.join(OWN, SAMPLE), path.join(root, SAMPLE), { recursive: true }); };
  const json = (f, change) => { const at = path.join(root, SAMPLE, f), d = JSON.parse(fs.readFileSync(at, 'utf8')); change(d); fs.writeFileSync(at, JSON.stringify(d)); };
  const contract = (f, change) => json(`components/${f}/contract.json`, change);
  const all = async () => { const out = {}; for (const p of Object.keys(PARTS)) out[p] = (await count(p, root)).filter((i) => i.bad); return out; };
  try {
    fresh();
    const before = await all();
    const moved = async (plant) => { fresh(); plant(); const after = await all(); return Object.keys(PARTS).filter((p) => after[p].length !== before[p].length).map((p) => `${p} ${after[p].length - before[p].length}`); };
    const alone = async (part, what, plant) => same(`${part}: ${what}`, await moved(plant), [`${part} 1`]);
    await alone('axe', 'a button with no name', () => contract('button', (d) => { d.props.label.default = ''; }));
    await alone('content', 'a summary outside details', () => json('settings.json', (d) => { d.elements['Graphic/bubble'] = 'summary'; }));
    await alone('contrast', 'text in a border\'s colour', () => contract('tag', (d) => { d.anatomy.label.color = 'Color/Border/default'; }));
    await alone('sideways', 'a component 400px wide', () => { contract('graphic-bubble', (d) => { d.anatomy.root.width = 'Size/wide'; }); json('tokens.json', (d) => { d.collections.Dimension.values.Default['Size/wide'] = 400; }); });
    await alone('mirrored', 'text aligned to the physical left', () => contract('tag', (d) => { d.anatomy.label.textAlign = 'left'; }));
    await alone('keyboard', 'one more component drawn as a button', () => json('settings.json', (d) => { d.elements.Tag = 'button'; }));
    await alone('bound', 'a radius written raw where a token holds it', () => contract('tag', (d) => { d.anatomy.root.radius = 4; }));
    await alone('lint', 'a size of its own with no reason, in a part a prop adds', () => { const badge = JSON.parse(fs.readFileSync(path.join(root, SAMPLE, 'components/badge/contract.json'), 'utf8')); contract('tag', (d) => { d.props.showDot = badge.props.showDot; d.anatomy.dot = badge.anatomy.dot; d.variants = badge.variants.filter((v) => v.remove); }); });
    same('a component with no shipped file, audit, publication or type check is one more in each', await moved(() => {
      fs.cpSync(path.join(root, SAMPLE, 'components/tag'), path.join(root, SAMPLE, 'components/tag-two'), { recursive: true });
      contract('tag-two', (d) => { d.component = 'Tag two'; d.figma = { name: 'Tag two', key: '0'.repeat(40), id: '1:999' }; });
    }), Object.keys(PARTS).filter((p) => ['types', 'shipped', 'audits', 'published'].includes(p)).map((p) => `${p} 1`).filter((x) => x !== 'types 1' || before.types.length));
    fresh(); contract('tag', (d) => { d.anatomy.label.color = 'Color/Text/nowhere'; });
    ok('a token nothing defines leaves its component unread, and bad', (await count('axe', root)).some((i) => i.bad && i.why[0].includes('do not define')));
    fresh(); json('settings.json', (d) => { delete d.ground; });
    ok('with no ground stated no text is judged, and every component is bad', (await count('contrast', root)).every((i) => i.bad));
    fs.rmSync(path.join(root, SAMPLE), { recursive: true });
    let said = ''; try { await count('axe', root); } catch (e) { said = e.message; }
    ok('a tree with no library fails, never a count of nothing', /holds no library/.test(said), said);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
console.log(failed ? `${failed} of ${n} failed` : `ships: ${n} passed`);
process.exit(failed ? 1 : 0);
