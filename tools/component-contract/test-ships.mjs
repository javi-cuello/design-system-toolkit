#!/usr/bin/env node
// ships.mjs: each part's number goes up by one item where one component is made worse, and it alone where the fault is
// its own; what a part read and could not judge is bad with its reason, and what nothing here lets it read is not measured; a tree with no library fails. Its own copy of the tree is
// judged, so nothing here depends on what the sample holds today.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { PARTS, THEMES, bareOf, count, drawnApart, judged, libraryOf, logicalOf, namerOf, readAtOnce, reading, shownOf, stylesHeld, themesOf, tokensCssOf, tokensHeld, typesOf, unboundOf } from './ships.mjs';
import * as ships from './ships.mjs';
import { FOCUS, INDEX, contentFrom, contentJson, focusCut, focusFrom, htmlContent, indexCut } from './html-content.mjs';
import { prune } from './read-cache.mjs';
import * as markup from './to-markup.mjs';
import * as code from './to-code.mjs';
import * as layers from './layers.mjs';
import * as official from './official.mjs';
import { attach, findChrome, launch, navigate, newPage, viewport } from '../shared/cdp.mjs';
import { readAx } from '../parity/ax.mjs';
import { ok, same, passed } from '../shared/fixtures/checks.mjs';
import { heard } from './fixtures/cases.mjs';
import * as gates from './static-gates.mjs';
import * as site from './site.mjs';
import * as names from '../tokens/names.mjs';
const cssName = (_, name) => names.cssName('', name);
import { parted } from '../shared/part.mjs';
const { mine } = parted();

console.error = () => {};
const OWN = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), SAMPLE = 'tools/contract-editor/sample';

// (its own lock folder, and the read cache in it: nothing here reads or leaves a reading of the machine's)
const locks = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-locks-'));
process.env.TOOLKIT_LOCK_DIR = locks;
process.on('exit', () => fs.rmSync(locks, { recursive: true, force: true }));

/* ── with no browser ── */
if (mine()) for (const part of ['audits', 'published']) {
  const r = spawnSync(process.execPath, [path.join(OWN, 'tools/component-contract/ships.mjs'), '--count', part, '--items'], { encoding: 'utf8' });
  ok(`${part}: on a library that holds nothing to read it from there is no number, and the reason is what is said first`, r.status === 1 && !r.stdout && /^not measurable here: no (audit of this library is stored|published\.json): /.test(r.stderr), r);
}
if (mine()) { // (2026-12-24, a review: a project's library was judged folded, one kept in the tree as it is stored)
  const own = { markup, code, layers, official, projects: createRequire(import.meta.url)('../snapshot/projects.cjs') }, asked = [], stored = await libraryOf(OWN, own);
  const folded = await libraryOf(OWN, { ...own, fold: { foldedLibrary: (l) => { asked.push(Object.keys(l).length); return Object.fromEntries(Object.entries(l).map(([k, c]) => [k, { ...c, seenFolded: true }])); } } });
  ok('a library the tree keeps is judged folded, as a project\'s is, where the tree judged folds', asked.join() === String(Object.keys(stored.library).length) && Object.values(folded.library).filter((c) => c.seenFolded).length === asked[0], asked);
}
if (mine()) { // (2026-12-24, a review: a state was forced by a list of three words, never by the library's settings)
  const own = { markup, code, layers }, c = { component: 'B', folder: 'b', props: { state: { type: 'enum', role: 'interaction', values: ['rest', 'focused', 'keyboard', 'lifted'], default: 'rest', pointer: ['focused', 'keyboard', 'lifted'] } }, anatomy: { root: { kind: 'container' } }, variants: ['focused', 'keyboard', 'lifted'].map((state) => ({ when: { state }, set: {} })) };
  const shown = shownOf(c, { library: { B: c }, settingsOf: () => ({ ...code.HOUSE, pseudoClasses: { Focused: ':focus', Keyboard: ':focus-visible' } }) }, own);
  same('a state is forced as the pseudo-class the library\'s settings give it, pointer focus by itself where keyboard focus is drawn apart, and one they do not name is not read', shown.map((s) => [s.pointer, !!s.plain, !!s.why]), [[null, false, false], ['focus', true, false], ['focus-visible', false, false], [null, false, true]]);
}
if (mine()) { // the keys of a kind are not written yet: what waits for them is said beside the number, and what is read as bad is in it
  const own = { markup, code, layers, official, projects: createRequire(import.meta.url)('../snapshot/projects.cjs') }, L = await libraryOf(OWN, own), { said, say } = heard(), roles = { button: ['button'] };
  const read = (more = {}) => ({ components: Object.fromEntries(Object.values(L.library).map((c) => [c.folder, { states: {}, roles: { ...roles, ...more }[c.folder] || [] }])) });
  const xs = judged('keyboard', { L, read: read(), say });
  same('keyboard: a control drawn at a pointer state that takes no focus is bad, and one with no script to play is not in the number', xs.map((i) => [i.file.split('/').at(-2), i.bad]), [['option-row', 1], ['search-input', 1]]);
  ok('…and that one is said beside it as not measured, by name, with its reason', said.length === 1 && /^not measured: 1 of 3 for keyboard \(button\): no keyboard and focus script for button: /.test(said[0]), said);
  let none = ''; try { judged('keyboard', { L, read: read({ 'option-row': ['option'], 'search-input': ['searchbox'] }), say: () => {} }); } catch (e) { none = e.message; }
  ok('…and with nothing else to judge there is no number', /^not measurable here: no keyboard and focus script for button: /.test(none), none);
}
if (mine()) { // a size is shown for every component and held to nothing: bad is one with none
  const c = (folder) => ({ component: folder, folder, props: {}, anatomy: {} }), L = { library: { card: c('card'), chip: c('chip') }, fileOf: (f) => `/${f}/contract.json` }, said = [];
  const made = { contracts: Object.fromEntries(['card', 'chip'].map((f) => [gates.folderKey(f), 'k'])), inputs: 'i', generator: 'g' }, faults = (st, more = made) => judged('bytes', { L, G: { gates }, sized: { st, line: { bytes: st.bytes, ...more } }, say: said.push.bind(said), once: ships.onceOf() });
  const sized = (st, more) => faults(st, more).map((i) => i.bad), both = { bytes: { card: { sheet: 7, markup: 1 }, chip: { sheet: 5, markup: 2 } }, notJudged: {} };
  same('bytes: one with no size is bad, however large the others are', sized({ bytes: { card: { sheet: 1e9, markup: 1 } }, notJudged: { chip: 'no such part' } }), [0, 1]);
  // (2026-12-24: the part counted a component whose size exists, where a reading's lines would show its change with no cause)
  same('bytes: one whose change would be shown with no cause is bad: nothing kept to tell it by, its own contract, or the generator', [sized(both, { contracts: undefined }), sized(both, { ...made, contracts: { [gates.folderKey('card')]: 'k' } }), sized(both, { ...made, generator: null })], [[1, 1], [0, 1], [1, 1]]);
  ok('…with what the line would say', /no cause: its cause is not known/.test(faults(both, { ...made, generator: null })[0].why[0]), faults(both, { ...made, generator: null }));
  said.length = 0; sized(both);
  ok('…and it says one total, naming no component: a held-out one is among them', said.length > 0 && said.every((l) => l === 'ships: 2 component(s) sized: 12 bytes of sheet, 3 of markup'), said);
}
if (mine()) { // the sample shipped by the project commands of the tree judged, then by one whose command writes one file a byte off
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-tree-')), said = [], bad = async (say) => (await count('shipped', root, { say })).filter((i) => i.bad).map((i) => i.why);
  try {
    fs.mkdirSync(path.join(root, 'tools'));
    for (const f of fs.readdirSync(OWN)) if (!['tools', '.git'].includes(f)) fs.symlinkSync(path.join(OWN, f), path.join(root, f));
    for (const f of fs.readdirSync(path.join(OWN, 'tools'))) if (f !== 'component-contract') fs.symlinkSync(path.join(OWN, 'tools', f), path.join(root, 'tools', f));
    fs.cpSync(path.join(OWN, 'tools/component-contract'), path.join(root, 'tools/component-contract'), { recursive: true });
    same('shipped: what the project commands write of the sample is what its contracts generate', await bad((x) => said.push(x)), []);
    ok('…and what that reading cannot see is said with it', /edited by hand is seen only in a project's own folder/.test(said.join()), said);
    const at = path.join(root, 'tools/component-contract/to-markup.mjs'), was = fs.readFileSync(at, 'utf8'), write = '    fs.writeFileSync(file, body);\n    wrote++;';
    ok('the command writes its files where the fault is planted', was.split(write).length === 2);
    fs.writeFileSync(at, was.replace(write, write.replace('body)', "file.endsWith('/tag.tsx') ? `${body}\\n` : body)")));
    same('shipped: a command that writes one file a byte off is one more', await bad(), [['tag.tsx is not the one generated']]);
    fs.writeFileSync(at, was);
    same('shipped: put right, none', await bad(), []);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
if (mine()) {
same('a corner, a side and a value take their logical names', ['margin-left:0', 'left:0', 'border-top-right-radius:0', 'border-left-width:0', 'text-align:right', 'float:left'].map((d) => { const [prop, value] = d.split(':'); return logicalOf({ prop, value }); }),
  ['margin-inline-start', 'inset-inline-start', 'border-start-end-radius', 'border-inline-start-width', 'text-align: end', 'float: inline-start']);
same('what has no logical twin, or is one, is no fault', ['margin-inline-start:0', 'text-align:start', 'width:0', 'scroll-snap-align:left'].map((d) => { const [prop, value] = d.split(':'); return logicalOf({ prop, value }); }), [null, null, null, null]);
}
const colours = { collections: { Look: { modes: ['Light', 'Dark'], values: { Light: { 'Color/a': '#fff' }, Dark: { 'Color/a': '#000' } } }, Size: { modes: ['md', 'sm'], values: { md: { 'Space/4': 4 }, sm: { 'Space/4': 2 } } } } };
const named = (t) => themesOf(t).themes.map((x) => x.name), plain = (_, n) => `--${n}`, apartOf = (t, ...names) => drawnApart(t, tokensHeld(t, plain).filter(([, , n]) => names.includes(n))).apart;
if (mine()) {
same('a theme is a mode of a collection a token is read through, whatever the token holds', named(colours), ['the default modes', 'Look: Dark', 'Size: sm', 'Look: Dark with Size: sm']);
{ // (2026-12-24, a review: a theme moved one collection, so an axis was read once a collection and no two axes together)
  const c = (name, values, defaultMode) => ({ modes: Object.keys(values), defaultMode: defaultMode || Object.keys(values)[0], values: Object.fromEntries(Object.entries(values).map(([m, v]) => [m, { [name]: v }])) });
  const look = c('look', { Light: '#ffffff', Dark: '#000000' }), raw = c('raw', { light: '#fffffe', dark: '#000001' }), ink = c('ink', { Strong: '#111111', Soft: '#777777' }), wide = c('wide', { Strong: '#222222', Soft: '#888888', Wide: '#999999' });
  same('two collections of the same modes are one theme a mode, once', named({ collections: { Look: look, Raw: raw } }), ['Light', 'Dark']);
  same('two axes that hold colours are combined, the page nobody switched first, and a name says what is off its default', named({ collections: { Look: look, Ink: ink } }), ['the default modes', 'Ink: Soft', 'Look: Dark', 'Ink: Soft with Look: Dark']);
  same('collections that share only some of their modes are two axes', themesOf({ collections: { Ink: ink, Wide: wide } }).of, 6);
  same('the first theme is the default mode, wherever it stands in the list', named({ collections: { Look: c('look', { Dark: '#000000', Light: '#ffffff' }, 'Light') } }), ['Light', 'Dark']);
  const apart = { collections: { Look: look, Raw: c('raw', { Light: '#fffffe', Dark: '#000001' }, 'Dark') } };
  same('two of one axis with other defaults: the page nobody switched is a theme of its own', [named(apart), apartOf(apart, 'look', 'raw').map((x) => x.css)], [['the default modes', 'Light', 'Dark'], ['--look: #ffffff; --raw: #000001;', '--look: #ffffff; --raw: #fffffe;', '--look: #000000; --raw: #000001;']]);
  const led = (m, collection) => ({ alias: { [m]: { look: collection.toLowerCase() } }, aliasTo: { [m]: { look: { id: 'v', collection, collectionId: collection, modeId: '1:0', modes: 2, further: [] } } } });
  const pair = { collections: { Look: { ...look, ...led('Dark', 'Ink'), id: 'Look' }, Ink: { ...ink, id: 'Ink' } } };
  same('a colour that another axis moves only in a mode off its default is read in the pair', apartOf(pair, 'look').map((x) => [x.name, x.css]), [['the default modes', '--look: #ffffff;'], ['Look: Dark', '--look: #111111;'], ['Ink: Soft with Look: Dark', '--look: #777777;']]);
  same('a component is read in the themes that draw its own tokens apart, and no others', apartOf({ collections: { Look: look, Ink: ink } }, 'ink').map((x) => x.name), ['Strong', 'Soft']);
  const holed = { collections: { Look: { ...look, values: { ...look.values, Dark: {} } } } }, dark = apartOf(holed, 'look')[1];
  same('a token with no known value in a theme is said there, never drawn as in the theme before', [dark.name, dark.css, dark.unread.length], ['Dark', '', 1]);
  // (the audit's scanner has its own copy, since Figma imports nothing: the same tokens, the same pages)
  { const src = fs.readFileSync(new URL('../../skills/figma-components-audit/scanner/audit.js', import.meta.url), 'utf8');
    const combosOf = new Function('def', `${/  const modeSlug=[\s\S]*?combosMet\.set\(id,got\); return got; \};\n/.exec(src)[0]} return combosOf;`)((x, y) => (x === undefined ? y : x));
    const shade = (modes, base) => ({ modes, defaultMode: base, values: Object.fromEntries(modes.map((m, i) => [m, { [`${modes.join('')}${base}`]: `#0000${i}${i}` }])) });
    const both = { collections: { Ink: shade(['Light', 'Dark'], 'Light'), Night: shade(['dark', 'light'], 'dark'), Wide: shade(['Light', 'Dark', 'Dim'], 'Dim'), Size: shade(['Big', 'Small'], 'Small') } }, C = both.collections;
    const page = (on) => JSON.stringify(Object.keys(C).map((c) => on[c] ?? C[c].defaultMode)), slugOn = (modes) => createRequire(import.meta.url)('../snapshot/tokens.cjs').withAxes(both, modes);
    const drawn = themesOf(both).themes.map((t) => page(slugOn(t.modes))).sort(), judged = combosOf(Object.fromEntries(Object.entries(C).map(([n, c]) => [n, { name: n, modes: c.modes, base: c.defaultMode }]))).list.map((x) => page(x.modes)).sort();
    same('the pages a component is drawn in are those the audit judges a colour in', drawn, judged);
    same('...each once, an axis nobody switched beside every mode of the others', [new Set(drawn).size, drawn.length], [18, 18]); }
  const many = { collections: Object.fromEntries('abcdefghi'.split('').map((x) => [x, c(x, { [`${x}1`]: '#000000', [`${x}2`]: '#ffffff' })])) }, cut = drawnApart(many, tokensHeld(many, plain));
  same('past the bound, how many were read is said', [cut.apart.length, cut.past], [10, "10 of the 512 combinations of its modes read, each collection's modes with the others in their default"]);
  same('...each collection is read in each of its modes, the last one met too, and the page nobody switched first', cut.apart.map((x) => x.name), ['the default modes', ...'abcdefghi'.split('').map((x) => `${x}: ${x}2`)]);
  const wideOnes = { collections: Object.fromEntries('abcde'.split('').map((x) => [x, c(x, Object.fromEntries([1, 2, 3, 4].map((i) => [`${x}${i}`, `#0000${i}${i}`])))])) }, five = themesOf(wideOnes);
  same('...so too collections of more modes than two, each mode once', [five.of, five.themes.length, 'abcde'.split('').every((x) => [2, 3, 4].every((i) => five.themes.filter((t) => t.name === `${x}: ${x}${i}`).length === 1))], [1024, 16, true]);
  // (two collections hold one name: the one that is not known in a mode is said, whichever of the two is met first)
  const lost = { ...look, values: { ...look.values, Dark: {} } }, twice = (...both) => apartOf({ collections: Object.fromEntries(both.map((x, i) => [`C${i}`, x])) }, 'look').map((x) => [x.name, x.unread.length]);
  same('a second token of a name that is not known in a mode is said, beside the one that is', [twice(look, lost), twice(lost, look)], [[['Light', 0], ['Dark', 1]], [['Light', 0], ['Dark', 1]]]);
}
same('a collection no theme names is in its default mode, wherever that stands in its list', [undefined, 'Small'].map((defaultMode) => /size: 1px/.test(tokensCssOf({ collections: { Size: { modes: ['Big', 'Small'], defaultMode, values: { Big: { 'size': 9 }, Small: { 'size': 1 } } } } }, {}, (_, n) => `--${n}`))), [false, true]);
{ const t = { collections: { Theme: { id: 'c', modes: ['Dark', 'Light'], defaultMode: 'Light', values: { Dark: { ink: '#000000' }, Light: { ink: '#ffffff' } } },
    Part: { modes: ['Big', 'Small'], defaultMode: 'Small', values: { Big: { edge: '#ff0000' }, Small: { edge: '#ffffff' } }, alias: { Small: { edge: 'ink' } }, aliasTo: { Small: { edge: { id: 'v', collection: 'Theme', collectionId: 'c', modeId: '1:0', modes: 2 } } } } } };
  same('a token that points into a theme only in its own default mode is moved by it', apartOf(t, 'edge').some((x) => x.name === 'Theme: Dark'), true); }
same('a library with no second mode has one theme', named({ collections: { Look: { modes: ['Only'], values: { Only: { 'Color/a': '#fff' } } } } }), ['the one theme']);
ok('a theme writes its own mode, the rest at their first', /: #000;/.test(tokensCssOf(colours, { Look: 'Dark' }, cssName)) && /: 4px;/.test(tokensCssOf(colours, { Look: 'Dark' }, cssName)));
}

if (mine()) {
ok('a token bound at an opacity is a plain number, whatever its name', /: 0\.4;/.test(tokensCssOf({ collections: { A: { modes: ['x'], values: { x: { 'Fade/a': 0.4 } } } } }, {}, cssName, bareOf({ library: { a: { folder: 'a', anatomy: { root: { opacity: 'Fade/a' } } } } }))));
ok('…and one scoped to opacity counts to 100 whatever its size, as the build writes it', /: 0\.01;/.test(tokensCssOf(...((t) => [t, {}, cssName, bareOf({ tokens: t, library: { a: { folder: 'a', anatomy: { root: { opacity: 'Fade/a' } } } } })])({ collections: { A: { modes: ['x'], values: { x: { 'Fade/a': 1 } }, scopes: { 'Fade/a': ['OPACITY'] } } } }))));
ok('…each by its own scope: one beside it scoped to nothing is written as it is', (() => { const t = { collections: { A: { modes: ['x'], values: { x: { 'Fade/a': 50, 'Fade/b': 0.4 } }, scopes: { 'Fade/a': ['OPACITY'] } } } }, css = tokensCssOf(t, {}, cssName, bareOf({ tokens: t, library: { a: { folder: 'a', anatomy: { root: { opacity: 'Fade/a' }, in: { opacity: 'Fade/b' } } } } })); return /: 0\.5;/.test(css) && /: 0\.4;/.test(css); })());
{ // (an opacity variable counts to 100, and was written `opacity: 40`, which CSS draws as 1; and only a colour's modes were read, though an opacity or a text's size alone can fail)
  const one = (v) => ({ modes: Object.keys(v), defaultMode: Object.keys(v)[0], values: Object.fromEntries(Object.entries(v).map(([m, x]) => [m, x])) });
  const t = { collections: { Look: one({ Light: { 'Fade/a': 100, ink: '#000000' }, Dark: { 'Fade/a': 40, ink: '#000000' } }), Size: one({ Big: { px: 28, wt: 700 }, Small: { px: 14, wt: 400 } }) }, textStyles: [{ name: 'Body', size: 28, bound: { fontSize: { name: 'px', collection: 'Size' }, fontWeight: { name: 'wt', collection: 'Size' } } }] };
  const L = { tokens: t, library: { a: { folder: 'a', anatomy: { root: { opacity: 'Fade/a' } } } } }, read = (held) => drawnApart(t, held, bareOf(L)).apart.map((x) => [x.name, x.css]);
  same('an opacity a mode moves is a theme of its own, in the number CSS counts by', read(tokensHeld(t, plain).filter(([, , n]) => n === 'Fade/a')), [['Light', '--Fade/a: 1;'], ['Dark', '--Fade/a: 0.4;']]);
  // (the number is the target's in each mode, and the one stored beside the alias only what it was where Figma read it)
  const led = (name, far) => { const to = { id: 'v', collection: 'Raw', collectionId: 'C:Raw', modeId: '1:0', modes: far ? 1 : 2, further: far ? ['Deep'] : [] }, deep = { id: 'C:Raw', ...one({ Off: { a: 1 }, On: { a: 40 } }), alias: {}, aliasTo: {} };
    return { tokens: { collections: { Use: { id: 'C:Use', ...one({ Only: { [name]: 1 } }), alias: { Only: { [name]: 'a' } }, aliasTo: { Only: { [name]: to } } },
      ...(far ? { Raw: { id: 'C:Raw', ...one({ Only: { a: 1 } }), alias: { Only: { a: 'a' } }, aliasTo: { Only: { a: { ...to, collection: 'Deep', collectionId: 'C:Deep', modes: 2, further: [] } } } }, Deep: { ...deep, id: 'C:Deep' } } : { Raw: deep }) } }, library: { a: { folder: 'a', anatomy: { root: { opacity: name } } } } }; };
  const faded = (L) => drawnApart(L.tokens, tokensHeld(L.tokens, plain).filter(([, , n]) => n === 'Fade/a'), bareOf(L)).apart.map((x) => [x.name, x.css]);
  same('an opacity that aliases one counted to 100 is drawn at its share, straight or through another', [faded(led('Fade/a')), faded(led('Fade/a', true))], Array(2).fill([['Off', '--Fade/a: 0.01;'], ['On', '--Fade/a: 0.4;']]));
  same('...and so is a text size or weight a style is bound to', read(stylesHeld(t, plain)), [['Big', '--Body-font-size: 28px; --Body-font-weight: 700;'], ['Small', '--Body-font-size: 14px; --Body-font-weight: 400;']]);
  same('...and so is any other number a mode moves', read(tokensHeld(t, plain).filter(([, , n]) => n === 'px')).length, 2);
}
same('a component no token of which moves is read once', [apartOf({ collections: { ...colours.collections, Fixed: { modes: ['Only'], values: { Only: { still: 4 } } } } }, 'still').map((t) => t.name), named({ collections: {} })], [['the one theme'], ['the one theme']]);
// (2026-12-25, a review: the combinations were those contrast is judged by alone, so a focus ring's width was never tried in its other mode)
same('a token that is no colour is read in each mode of its collection', apartOf(colours, 'Space/4').map((t) => [t.name, t.css]), [['md', '--Space/4: 4px;'], ['sm', '--Space/4: 2px;']]);
{ // (a pin is a mode's name as code writes it: two modes of one such name are both what it may say, and the first was taken)
  const t = (...modes) => ({ collections: { Look: { id: 'C:Look', modes: ['Light', ...modes], defaultMode: 'Light', values: Object.fromEntries(['Light', ...modes].map((m, i) => [m, { ink: `#00000${i}` }])) },
    Part: { modes: ['Only'], defaultMode: 'Only', values: { Only: { edge: '#000000' } }, alias: { Only: { edge: 'ink' } }, aliasTo: { Only: { edge: { id: 'v', collection: 'Look', collectionId: 'C:Look', modeId: '1:0', modes: 3 } } } } } });
  const under = (tokens, name, theme = 'dark') => drawnApart(tokens, tokensHeld(tokens, plain).filter(([, , n]) => n === name), new Map(), THEMES, [{ theme }]).apart[0];
  same('a pin two modes fit is taken for neither, and is said', [['Dark', 'dark '], ['Dark', 'dark']].map((m) => { const x = under(t(...m), 'ink'); return [x.pinned['{"theme":"dark"}'], x.unread]; }),
    [['Dark', 'dark '], ['Dark', 'dark']].map((m) => ['', [`ink, for which Look has two modes dark may be, ${m.join(' and ')}`]]));
  same('...nor for a token that points into that collection', [under(t('Dark', 'dark '), 'edge').pinned['{"theme":"dark"}'], under(t('Dark', 'dark '), 'edge').unread], ['', ['edge, for which Look has two modes dark may be, Dark and dark ']]);
  same('...nor is one no mode fits, never the default in silence', [under(t('Dark'), 'ink', 'sepia').pinned['{"theme":"sepia"}'], under(t('Dark'), 'ink', 'sepia').unread, under(t('Dark'), 'edge', 'sepia').unread], ['', ['ink, for which Look has no mode sepia'], ['edge, for which Look has no mode sepia']]);
  same('...and one mode it fits is the one it says', [under(t('Dark'), 'ink').pinned['{"theme":"dark"}'], under(t('Dark'), 'ink').unread], ['--ink: #000001;', []]);
}

{ // (a part shown by a boolean variable: the sheet reads its display, which no theme wrote, so it was judged in the default mode alone)
  const t = { collections: { Look: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'Show/mark': true }, Dark: { 'Show/mark': false } } } } };
  same('a boolean a mode moves is written as the display the sheet reads', drawnApart(t, tokensHeld(t, cssName), new Map()).apart.map((x) => [x.name, x.css]), [['Light', `${code.visibilityName('Show/mark')}: initial;`], ['Dark', `${code.visibilityName('Show/mark')}: none;`]]); }
{ // (a store that names an alias and not whose it is: the value is drawn, and that the theme may show another is said, once for themes drawn alike)
  const t = { collections: { Hues: { id: 'C:Hues', modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { ink: '#000000' }, Dark: { ink: '#ffffff' } } }, Part: { modes: ['Only'], defaultMode: 'Only', values: { Only: { edge: '#000000' } }, alias: { Only: { edge: 'ink' } } } } }, got = apartOf(t, 'edge');
  same('a value the store cannot vouch for in a theme is drawn there and said', got.map((x) => [x.css, x.unread.length, x.unsaid.length]), [['--edge: #000000;', 0, 1]]);
  same('...and one it can vouch for says nothing', apartOf(t, 'ink').map((x) => x.unsaid), [[], []]); }
}

const index = '<span class=pubdate>1 May 2026</span>', row = (...c) => `<tr><th>${c[0]}<td>x<td>${c[1]}<td>flow<td>${c[2]}<td>g<td>D`;
const page = `Last Updated ${index}<table><caption>List of elements</caption><tr><th>Element<th>Description<th>Categories<th>Parents<th>Children<th>Attributes<th>Interface${row('<a href=x>div</a>', 'flow; palpable', 'flow*')}${row('button', 'flow; phrasing', 'phrasing*')}${row('h1, h2', 'flow', 'phrasing')}</table>`;
// (in every part: the case that holds html-content.json is read by generated-now.mjs, which counts one under a part's if as skippable; it reads two files)
const cut = fs.readFileSync(INDEX, 'utf8'), focus = fs.readFileSync(FOCUS, 'utf8');
ok('html-content.json is what the published index says', contentJson(cut, focus) === fs.readFileSync(new URL('./html-content.json', import.meta.url), 'utf8'));
if (mine()) {
same('the index is read by its own columns, a row of several names each its own', contentFrom(page).elements, { div: { categories: ['flow', 'palpable'], children: ['flow*'] }, button: { categories: ['flow', 'phrasing'], children: ['phrasing*'] }, h1: { categories: ['flow'], children: ['phrasing'] }, h2: { categories: ['flow'], children: ['phrasing'] } });
let threw = ''; try { contentFrom('<p>another page'); } catch (e) { threw = e.message; }
ok('a page that is not the index makes nothing', /no list of elements/.test(threw), threw);
same('what is kept of the page reads as the whole page does, and cut again is the same', [contentFrom(indexCut(page)), indexCut(cut) === cut, indexCut(indexCut(page)) === indexCut(page)], [contentFrom(page), true, true]);
{ let short = ''; try { contentFrom(cut.replace('Hyperlink<td>', 'Hyperlink ')); } catch (e) { short = e.message; }
  ok('a row of the index with a cell missing is refused, never left out', /has 6 cells, not seven: a$/.test(short), short); }
ok('an element changed in the page kept changes the file', contentJson(cut.replace('Hyperlink<td><a>flow</a>', 'Hyperlink<td><a>other</a>'), focus).includes('"a": {"categories":["other"'));
{ let none = ''; try { focusFrom('<p>another page'); } catch (e) { none = e.message; }
  same('what the Standard says is focusable is read from its own list, each element with its condition, a row that names none left out; another page is refused',
    [Object.keys(htmlContent().focusable), htmlContent().focusable.a, focusCut(focus) === focus, /no list of what is focusable/.test(none)], [['a', 'button', 'input', 'select', 'textarea', 'summary'], 'that have an href attribute', true, true]); }
ok('the stored index holds what it says it is', Object.keys(htmlContent().elements).length > 100 && /last updated/.test(htmlContent().source));
}

const G = { markup, code, layers, official, projects: createRequire(import.meta.url)('../snapshot/projects.cjs') };
if (mine()) { // the token part, both ways
  const L = await libraryOf(OWN, G), c = structuredClone(L.library.Tag);
  same('a component bound throughout has no raw value a token names', unboundOf(c, L, G), []);
  c.anatomy.root.radius = 4; c.anatomy.label.color = '#14171C';
  const style = L.tokens.textStyles[0]; c.anatomy.label.typography = { family: style.family, weight: style.weight, size: style.size, lineHeight: style.lineHeight, letterSpacing: style.letterSpacing };
  same('a raw size, colour and text style a token names are one fault each', unboundOf(c, L, G).length, 3);
  c.anatomy = { root: { ...L.library.Tag.anatomy.root, radius: 5 } };
  same('a raw size no token names is none', unboundOf(c, L, G), []);
  const states = (limit) => { const x = readAtOnce(L, G, limit); return [[...x.read], x.n, x.of]; }, [every, , of] = states(1e6);
  same('one run reads whole components, those of fewest states first', [every.length, states(of)[1], states(of - 1)[0].length], [Object.keys(L.library).length, of, every.length - 1]);
  same('and none where the first is past it', states(0)[0], []);
  // (review: the type check read each file with its icons' names typed as any text, so a default no stored icon has passed)
  { const at = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-icons-')), icons = path.join(at, 'icons'); fs.mkdirSync(icons); fs.writeFileSync(path.join(icons, 'star-20.svg'), '<svg viewBox="0 0 20 20"><path d="M0 0H20"/></svg>');
    const card = { contract: 1, component: 'Card', folder: 'card', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['mark'] } }, anatomy: { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Icon/star', key: 'ks', with: { Size: '20' }, order: 0 } }, variants: [] }, library = { Card: card };
    markup.withProjectIcons(library, { paths: { icons, components: at, tokens: (fs.writeFileSync(path.join(at, 'tokens.json'), JSON.stringify({ _meta: { sources: { L: { owns: { icons: ['star'], iconPage: 'Icon' } } } } })), path.join(at, 'tokens.json')) } }, { framework: 'web-components' });
    const typed = (change) => typesOf({ library, settingsOf: L.settingsOf, G: { ...G, markup: { ...markup, toReact: (...a) => change(markup.toReact(...a)) } } });
    try { same('a file that takes a stored icon by name is type-checked with the names there are, one there is none of a fault', [typed((x) => x).card, typed((x) => x.replace('icon = "star"', 'icon = "moon"')).card.length], [[], 1]); } finally { fs.rmSync(at, { recursive: true, force: true }); } }
  const at = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-none-'));
  try { ok('with no TypeScript to run, the type check says so', typeof typesOf({ ...L, G }, [at]) === 'string'); } finally { fs.rmSync(at, { recursive: true, force: true }); }
}

/* ── what only a project has, its shipped files, its audits and its published library: one made here, the sample's
   components shipped by the commands a project runs, each part met there and then made worse by its own fault ── */
if (mine()) {
  const repo = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-project-')), home = path.join(repo, 'figma-design-system'), KEY = 'MadeLibraryKey0000001';
  process.env.TOOLKIT_PROJECTS_ROOT = repo;
  const write = (f, body) => { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), typeof body === 'string' ? body : JSON.stringify(body)); };
  const block = G.projects.jsonBlock;
  try {
    for (const f of ['components', 'icons', 'tokens.json']) fs.cpSync(path.join(OWN, SAMPLE, f), path.join(repo, f), { recursive: true });
    write('snapshot.config.json', { toolkit: OWN, project: 'made', framework: 'react', paths: { tokens: 'tokens.json', components: 'components', componentStyles: 'styles', icons: 'icons' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } });
    write('figma-design-system/design-system-context.md', `# made\n\n${block('snapshot-routing', { repo, files: { library: [{ key: KEY, id: KEY, roles: ['components', 'tokens'] }] } })}\n${block('audit-settings', { libraries: { [KEY]: {} } })}`);
    const numbers = async () => { const out = {}; for (const p of ['shipped', 'audits', 'published']) { const xs = await count(p, home); out[p] = `${xs.filter((i) => i.bad).length} of ${xs.length}`; } return out; };
    const folders = fs.readdirSync(path.join(repo, 'components')), all = folders.length;
    same('a project that has shipped, audited and published nothing has every component bad', await numbers(), { shipped: `${all} of ${all}`, audits: `${all} of ${all}`, published: `${all} of ${all}` });
    for (const tool of ['to-code', 'to-markup']) execFileSync(process.execPath, [path.join(OWN, 'tools/component-contract', `${tool}.mjs`), '--repo', repo], { stdio: 'pipe' });
    // (a row a pass has verified is closed: each audit has filed one, on a component of the library)
    const row = (owner, x) => ({ owner, where: 'Tag — label', check: 'made', verified: true, ...x }), audits = ['figma-components-audit', 'figma-foundations-audit', 'component-validator'];
    const filed = (x = {}) => write(`figma-design-system/audit/${KEY}.json`, { rows: Object.fromEntries(audits.map((a, i) => [`r${i}`, row(a, i ? {} : x)])) });
    const published = Object.fromEntries(folders.map((f) => [f, official.hashOf(JSON.parse(fs.readFileSync(path.join(repo, 'components', f, 'contract.json'), 'utf8')))]));
    filed(); write('figma-design-system/published.json', published);
    const met = { shipped: `0 of ${all}`, audits: `0 of ${all}`, published: `0 of ${all}` };
    same('shipped as generated, audited clean and published as stated, none is bad', await numbers(), met);
    const sheet = path.join(repo, 'styles/tag.css'), body = fs.readFileSync(sheet, 'utf8');
    fs.writeFileSync(sheet, `${body}\n`);
    same('shipped: a file one byte off the one generated', await numbers(), { ...met, shipped: `1 of ${all}` });
    fs.writeFileSync(sheet, body); filed({ verified: false });
    same('audits: one finding left open', await numbers(), { ...met, audits: `1 of ${all}` });
    filed(); write('figma-design-system/published.json', { ...published, tag: '0'.repeat(12) });
    same('published: one component published from another contract', await numbers(), { ...met, published: `1 of ${all}` });
    const { tag: _, ...untagged } = published; write('figma-design-system/published.json', untagged);
    same('published: one component never published', await numbers(), { ...met, published: `1 of ${all}` });
    write('figma-design-system/published.json', published);
    const stored = path.join(repo, 'components/tag/contract.json'), was = fs.readFileSync(stored, 'utf8'), moved = JSON.parse(was);
    moved.anatomy.root.radius = 5; fs.writeFileSync(stored, JSON.stringify(moved));
    same('published and shipped: one contract changed after both', await numbers(), { ...met, shipped: `1 of ${all}`, published: `1 of ${all}` });
    fs.writeFileSync(stored, was);
    const view = path.join(repo, 'components/tag/tag.tsx'), drawn = fs.readFileSync(view, 'utf8');
    fs.writeFileSync(view, `${drawn}\n`);
    same('shipped: markup one byte off the one generated', await numbers(), { ...met, shipped: `1 of ${all}` });
    fs.writeFileSync(view, drawn); fs.rmSync(sheet);
    same('shipped: a sheet that is not there', await numbers(), { ...met, shipped: `1 of ${all}` });
    fs.writeFileSync(sheet, body);
    same('each put right, none is bad again', await numbers(), met);
  } finally { delete process.env.TOOLKIT_PROJECTS_ROOT; fs.rmSync(repo, { recursive: true, force: true }); }
}

/* ── each part, on a copy of the sample made worse in one place ── */
if (!fs.existsSync(findChrome())) ok('Chrome is here to draw in (none found: install Chrome, the one browser these tests use)', false);
else {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-'));
  const fresh = () => { fs.rmSync(path.join(root, SAMPLE), { recursive: true, force: true }); fs.cpSync(path.join(OWN, SAMPLE), path.join(root, SAMPLE), { recursive: true }); };
  const json = (f, change) => { const at = path.join(root, SAMPLE, f), d = JSON.parse(fs.readFileSync(at, 'utf8')); change(d); fs.writeFileSync(at, JSON.stringify(d)); };
  const contract = (f, change) => json(`components/${f}/contract.json`, change);
  const all = async () => { const out = {}; for (const p of Object.keys(PARTS).filter((x) => !['audits', 'published'].includes(x))) out[p] = (await count(p, root)).filter((i) => i.bad); return out; }; // (those two have no number here: their faults are planted on the project above)
  try {
    // (the sample as shipped, read once in a part that asks it: a part none of whose cases compares with it reads none)
    let sample = null; const base = async () => (sample ??= (fresh(), await all()));
    if (mine()) { const before = await base();
    ok('a reading is kept in the read cache, in the form its prune takes', fs.readdirSync(path.join(locks, 'read-cache/ships')).join().endsWith('.json.gz') && prune({ dir: path.join(locks, 'read-cache'), now: Date.now() + 15 * 864e5 }).files === 1, fs.readdirSync(locks));
    ok('keyboard: every fault counted is one read, a control that takes no focus', before.keyboard.length > 0 && before.keyboard.every((i) => /^drawn at /.test(i.why[0])), before.keyboard);
    same('every component of the sample passes the type check', before.types, []); }
    const moved = async (plant) => { const before = await base(); fresh(); plant(); const after = await all(); return Object.keys(after).filter((p) => after[p].length !== before[p].length).map((p) => `${p} ${after[p].length - before[p].length}`); };
    const alone = async (part, what, plant) => same(`${part}: ${what}`, await moved(plant), [`${part} 1`]);
    if (mine()) await alone('axe', 'a button with no name', () => contract('button', (d) => { d.props.label.default = ''; }));
    // (2026-12-24, report 2d603993: focus was never compared with rest, so a ring nobody sees counted clean)
    if (mine()) await alone('axe', 'a control that shows nothing at keyboard focus', () => contract('button', (d) => { for (const v of d.variants) if (v.add && v.add.focusRing) v.add.focusRing.border.color = 'Color/Background/surface'; }));
    // (2026-12-25, a review: main asked focus in this mode, the combinations of what contrast is judged by did not)
    const ring = (none) => () => {
      json('tokens.json', (d) => { d.collections.Ring = { id: 'C:Ring', modes: ['Drawn', 'None'], defaultMode: 'Drawn', values: { Drawn: { 'Ring/w': 2, 'Ring/ink': '#000000' }, None: { ...(none !== null && { 'Ring/w': none }), 'Ring/ink': '#ffffff' } } }; });
      contract('button', (d) => { for (const v of d.variants) if (v.add && v.add.focusRing) v.add.focusRing.border.width = Array(4).fill('Ring/w'); });
    };
    if (mine()) await alone('axe', 'a focus ring that is 0 wide in one mode of a collection none of its colours is in', ring(0));
    if (mine()) { fresh(); ring(0)();
    ok('axe: ...and the mode is named', (await count('axe', root)).filter((i) => i.bad && i.file.includes('/button/')).some((i) => i.why.every((x) => /shows nothing at keyboard focus \(.*Ring: None/.test(x)))); }
    if (mine()) { fresh(); ring(null)();
    ok('axe: a mode in which the ring\'s width is not known is not asked, and is said', (await count('axe', root)).some((i) => i.bad && i.file.includes('/button/') && i.why.some((x) => /focus-visible: not decided, Ring\/w, .*\(.*Ring: None/.test(x)))); }
    // (four sides of the ring, each in a collection of four modes, beside the two themes: 512, of which 14 are read)
    if (mine()) { fresh(); json('tokens.json', (d) => { for (const x of 'abcd') { const at = [2, 3, 4, 5].map((v) => [`${x}${v}`, { [`Ring/${x}`]: v }]); d.collections[x] = { id: `C:${x}`, modes: at.map(([m]) => m), defaultMode: at[0][0], values: Object.fromEntries(at) }; } });
    contract('button', (d) => { for (const v of d.variants) if (v.add && v.add.focusRing) v.add.focusRing.border.width = [...'abcd'].map((x) => `Ring/${x}`); });
    ok('axe: past the bound on combinations, what focus was not asked in is said', (await count('axe', root)).some((i) => i.bad && i.file.includes('/button/') && i.why.some((x) => /focus-visible: not decided, 14 of the 512 combinations of its modes read/.test(x)))); }
    if (mine()) await alone('content', 'a summary outside details', () => json('settings.json', (d) => { d.elements['Graphic/bubble'] = 'summary'; }));
    if (mine()) await alone('contrast', 'text in a border\'s colour', () => contract('tag', (d) => { d.anatomy.label.color = 'Color/Border/default'; }));
    // (2026-12-24, a review: a miss that takes two modes was read in neither)
    const two = (soft) => () => {
      json('tokens.json', (d) => {
        d.collections.Ink = { id: 'C:Ink', modes: ['Strong', 'Soft'], defaultMode: 'Strong', values: { Strong: { 'Ink/x': '#ffffff' }, Soft: { 'Ink/x': soft } } };
        const s = d.collections.Semantic; s.values.Light['Color/Text/pair'] = '#000000'; s.values.Dark['Color/Text/pair'] = '#ffffff';
        (s.alias ||= {}).Dark = { ...s.alias.Dark, 'Color/Text/pair': 'Ink/x' }; (s.aliasTo ||= {}).Dark = { ...s.aliasTo.Dark, 'Color/Text/pair': { id: 'v', collection: 'Ink', collectionId: 'C:Ink', modeId: '1:0', modes: 2, further: [] } };
      });
      contract('tag', (d) => { d.anatomy.label.color = 'Color/Text/pair'; });
    };
    if (mine()) { fresh(); two('#000000')();
    const was = (await count('contrast', root)).find((i) => i.file.includes('/tag/')); // (black on the dark theme's own ground)
    ok('contrast: text that fails only in two modes together is bad, and both are named', was.bad && was.why.every((x) => x.includes('Ink: Soft with Semantic: Dark')), was); }
    if (mine()) { fresh(); two('#ffffff')();
    ok('contrast: …and none where the pair reads', !(await count('contrast', root)).find((i) => i.file.includes('/tag/')).bad); }
    // a layer's own pinned mode is the one it is read in, on every page
    if (mine()) await alone('contrast', 'text pinned to a theme it cannot be read in on this page', () => { two('#ffffff')(); contract('tag', (d) => { d.anatomy.label.modes = { theme: 'dark' }; }); });
    if (mine()) { fresh(); two('#000000')(); contract('tag', (d) => { d.anatomy.label.modes = { theme: 'light' }; });
    const held = (await count('contrast', root)).find((i) => i.file.includes('/tag/'));
    ok('contrast: ...and is in no other: black is black on the light page, and fails on the dark one\'s ground', held.bad && held.why.every((x) => /Semantic: Dark/.test(x)) && held.why.some((x) => !/Ink: Soft/.test(x)), held); }
    if (mine()) await alone('contrast', 'text only an opacity\'s other mode makes faint', () => { json('tokens.json', (d) => { d.collections.Dim = { id: 'C:Dim', modes: ['Off', 'On'], defaultMode: 'Off', values: { Off: { 'Fade/x': 1 }, On: { 'Fade/x': 0.2 } } }; }); contract('tag', (d) => { d.anatomy.label.opacity = 'Fade/x'; }); });
    if (mine()) await alone('sideways', 'a component 400px wide', () => { contract('graphic-bubble', (d) => { d.anatomy.root.width = 'Size/wide'; }); json('tokens.json', (d) => { d.collections.Dimension.values.Default['Size/wide'] = 400; }); });
    if (mine()) await alone('mirrored', 'text aligned to the physical left', () => contract('tag', (d) => { d.anatomy.label.textAlign = 'left'; }));
    if (mine()) await alone('keyboard', 'one more component drawn at hover that takes no focus', () => { const { state } = JSON.parse(fs.readFileSync(path.join(root, SAMPLE, 'components/option-row/contract.json'), 'utf8')).props; contract('tag', (d) => { d.props.state = state; }); });
    if (mine()) await alone('bound', 'a radius written raw where a token holds it', () => contract('tag', (d) => { d.anatomy.root.radius = 4; }));
    if (mine()) await alone('types', 'a prop whose default is not among its values', () => contract('tag', (d) => { d.props.tone.default = 'huge'; }));
    if (mine()) await alone('lint', 'a state no pseudo-class says, left an attribute only a script can set', () => contract('tag', (d) => { d.props.state = { type: 'enum', values: ['rest', 'hover-copied'], figmaValues: ['Rest', 'Hover + Copied'], default: 'rest', figma: 'State' }; d.variants = [...(d.variants || []), { when: { state: 'hover-copied' }, set: { 'root.background': 'Color/Background/accent-subtle' } }]; }));
    if (mine()) { fresh(); contract('tag', (d) => { d.anatomy.label.color = 'Color/Text/nowhere'; });
    ok('a token nothing defines leaves its component unread, and bad', (await count('axe', root)).some((i) => i.bad && i.why[0].includes('do not define'))); }
    if (mine()) { fresh(); json('settings.json', (d) => { delete d.ground; });
    ok('with no ground stated no text is judged, and every component is bad', (await count('contrast', root)).every((i) => i.bad)); }
    if (mine()) {
    fresh(); const said = [], cut = await count('axe', root, { states: 3, say: (x) => said.push(x) });
    ok('what one run does not reach is bad with its reason, and how much was read is said', cut.some((i) => !i.bad) && cut.some((i) => i.bad && /^not read: /.test(i.why[0])) && /^ships: \d+ of 11 components read/.test(said.join()), [said, cut]);
    fs.rmSync(path.join(root, SAMPLE), { recursive: true });
    let why = ''; try { await count('axe', root); } catch (e) { why = e.message; }
    ok('a tree with no library fails, never a count of nothing', /holds no library/.test(why), why);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
  if (mine()) { // each control alone in the stage: which of them keyboard focus changes no pixel of
    const browser = await launch({}), hidden = 'position: absolute; opacity: 0', found = {};
    const drawn = {
      'outline: 0': '<button style="outline: 0">a</button>',
      'the browser ring': '<button>a</button>',
      'a ring that fades in': '<style>button { outline: 0; transition: box-shadow .3s } button:focus-visible { box-shadow: 0 0 0 3px red }</style><button>a</button>',
      'a ring at pointer focus alone': '<style>button { outline: 0 } button:focus:not(:focus-visible) { box-shadow: 0 0 0 3px red }</style><button>a</button>',
      'a ring on what stands beside it': `<style>input:focus-visible + span { outline: 2px solid red }</style><label><input type="checkbox" style="${hidden}"><span>a</span></label>`,
      'a hidden box with no ring': `<label><input type="checkbox" style="${hidden}"><span>a</span></label>`,
      'a spinner in it': '<style>@keyframes turn { to { rotate: 1turn } } i { display: inline-block; width: 9px; height: 20px; background: red; animation: turn 1s linear infinite }</style><button style="outline: 0"><i></i>a</button>',
      'a field with its caret': '<input aria-label="a" style="outline: 0">',
      'a field with no caret': '<input aria-label="a" style="outline: 0; caret-color: transparent">',
      'a region the keyboard scrolls': '<div tabindex="0" role="group" style="outline: 0">a</div>',
      'a heading only a script focuses': '<h2 tabindex="-1" style="outline: 0">a</h2>',
      'a button only a script focuses': '<button tabindex="-1" style="outline: 0">a</button>',
      'an item its menu moves to': '<div role="menu"><button role="menuitem">a</button><button role="menuitem" tabindex="-1" style="outline: 0">b</button></div>',
      'a date field with its ring': '<input type="date" aria-label="a">',
      'a select with its ring': '<select aria-label="a"><option>a</option><option>b</option></select>',
      'a list with its ring': '<select size="2" aria-label="a"><option>a</option><option>b</option></select>',
      'a field out of sight': '<input aria-label="a" style="outline: 0; opacity: 0">',
      'a ring on what a script focused first': '<button autofocus>a</button>',
      'a page that scrolls smoothly': '<style>html { scroll-behavior: smooth } #stage { padding-top: 1500px }</style><button style="outline: 0">a</button>',
      'a ring round a control as wide as the page': '<style>button { display: block; width: 100%; height: 900px; outline: 0 } button:focus-visible { outline: 2px solid red }</style><button>a</button>',
    };
    try {
      const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'about:blank');
      await viewport(tab, 320, 800);
      await tab.evaluate(`document.body.style.margin = 0; document.body.innerHTML = '<div id="stage"></div>'; true`);
      for (const [what, html] of Object.entries(drawn)) {
        await tab.evaluate(`document.getElementById('stage').innerHTML = ${JSON.stringify(html)}; true`);
        const { nodes } = await readAx(tab, '#stage');
        await tab.evaluate(`document.querySelector('[autofocus]')?.focus(); true`);
        found[what] = (await ships.unshownFocus(tab, await ships.keyboardReached(tab, nodes, ['menuitem', 'option']))).length;
      }
      same('a control that shows nothing at keyboard focus is found, whatever would have drawn its ring', Object.keys(found).filter((k) => found[k]), ['outline: 0', 'a ring at pointer focus alone', 'a hidden box with no ring', 'a spinner in it', 'a field with no caret', 'a region the keyboard scrolls', 'an item its menu moves to', 'a field out of sight', 'a page that scrolls smoothly']);
      // (a layer whose mode a variant clears, `none`, or unsets is in the one above it; one with no other above it is the page's)
      await tab.evaluate(`document.getElementById('stage').innerHTML = '<div data-theme="dark"><p data-theme="none">a</p><p data-theme="">b</p></div><p data-theme="none">c</p>'; true`);
      same('a layer whose own mode is cleared is read in the one above it, or the page\'s', await tab.evaluate(`(${ships.pinLayers})(${JSON.stringify({ '{"theme":"dark"}': '--ink: #ffffff;' })}, "none"); [...document.querySelectorAll('p')].map((p) => p.style.getPropertyValue('--ink'))`), ['#ffffff', '#ffffff', '']);
      ok('…and the page is left as it was, no room round it', await tab.evaluate('!document.body.style.padding'));
    } finally { browser.close(); }
  }
}
// a token that points into a collection of several modes is read there, never as the one value stored beside it (report ccaf5c15)
if (mine()) { const c = (values, alias = {}) => ({ id: `C:${Object.keys(values.Light)[0]}`, modes: ['Light', 'Dark'], defaultMode: 'Light', values, alias: { Light: alias, Dark: alias }, aliasTo: Object.fromEntries(['Light', 'Dark'].map((m) => [m, Object.fromEntries(Object.keys(alias).map((n) => [n, { id: 'v', collection: 'Raw', collectionId: 'C:Raw/a', modeId: '1:0', modes: 2, further: [] }]))])) });
  const t = { collections: { Look: c({ Light: { 'Look/a': '#ffffff' }, Dark: { 'Look/a': '#000000' } }, { 'Look/a': 'Raw/a' }), Raw: c({ Light: { 'Raw/a': '#ffffff' }, Dark: { 'Raw/a': '#000000' } }) } }, names = ['Look/a', 'Raw/a'].map((n) => cssName('', n));
  ok('a theme moves every collection of its axis, whichever of them names it', ['Look', 'Raw'].every((col) => { const css = tokensCssOf(t, { [col]: 'Dark' }, cssName), of = apartOf(t, `${col}/a`).map((x) => x.name); return names.every((n) => css.includes(`${n}: #000000;`)) && of.join() === 'Light,Dark'; }), tokensCssOf(t, { Look: 'Dark' }, cssName)); }
if (mine()) { const t = { collections: { Part: { id: 'C:Part', modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Part/x': '#ffffff' } }, alias: { Light: { 'Part/x': 'Theme/x' } }, aliasTo: { Light: { 'Part/x': { id: 'v', collection: 'Theme', collectionId: 'C:Theme', modeId: '1:0', modes: 2 } } } }, Theme: { id: 'C:Theme', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { 'Theme/x': '#000000' }, Light: { 'Theme/x': '#ffffff' } }, alias: {}, aliasTo: {} } } }, at = (mode) => tokensCssOf(t, { Theme: mode }, cssName), p = cssName('', 'Part/x');
  ok('a theme writes a token that points into it at its own value, and moves it', at('Dark').includes(`${p}: #000000;`) && at('Light').includes(`${p}: #ffffff;`) && apartOf(t, 'Part/x').map((x) => x.name).join() === 'Dark,Light', at('Dark'));
  const L = { tokens: t, library: { a: { folder: 'a', anatomy: { root: { fill: 'Part/x' } } } } };
  ok('a raw colour equal to what a pointed token is in any mode is one it names', unboundOf({ folder: 'b', anatomy: { root: { fill: '#000000' } } }, L, G).some((x) => JSON.stringify(x).includes('Part/x')), JSON.stringify(unboundOf({ folder: 'b', anatomy: { root: { fill: '#000000' } } }, L, G))); }
/* ── the parts a land holds, read in Chrome on a project of this library's own (onLand): each fault is counted on its
   component under its own rule, and what cannot be read is not run, never a pass ── */
if (fs.existsSync(findChrome())) {
  const root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'ships-land-')), own = path.join(root, 'made'), KEY = 'MadeLibraryKey0000001', projects = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const { jsonBlock: block } = createRequire(import.meta.url)('../snapshot/projects.cjs'), asked = ['graphic-bubble', 'tag'], kept = () => fs.readdirSync(path.join(locks, 'read-cache/ships')).length;
  process.env.TOOLKIT_PROJECTS_ROOT = root;
  const fresh = (components = {}) => {
    fs.rmSync(own, { recursive: true, force: true }); fs.mkdirSync(path.join(own, 'figma-design-system'), { recursive: true });
    for (const f of ['components', 'icons', 'tokens.json']) fs.cpSync(path.join(OWN, SAMPLE, f), path.join(own, f), { recursive: true });
    fs.writeFileSync(path.join(own, 'snapshot.config.json'), JSON.stringify({ toolkit: OWN, project: 'made', framework: 'react', paths: { tokens: 'tokens.json', components: 'components', componentStyles: 'styles', icons: 'icons' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    fs.writeFileSync(path.join(own, 'figma-design-system/design-system-context.md'), `# made\n\n${block('snapshot-routing', { repo: own, files: { library: [{ key: KEY, id: KEY, roles: ['components', 'tokens'] }] } })}\n${block('audit-settings', { libraries: { [KEY]: { components: { pageSurfaces: ['Color/Background/surface'], ...components } } } })}`);
  };
  const json = (f, change) => { const at = path.join(own, f), d = JSON.parse(fs.readFileSync(at, 'utf8')); change(d); fs.writeFileSync(at, JSON.stringify(d)); }, contract = (f, change) => json(`components/${f}/contract.json`, change);
  const land = async (more) => { const { staticOfProject } = gates, st = await staticOfProject(projects.layout(null, 'made'), asked, more); return { ships: Object.fromEntries(asked.map((f) => [f, Object.fromEntries(Object.entries(st.quality[f] || {}).filter(([r]) => r.startsWith('ships:')))])), notRun: Object.fromEntries(asked.map((f) => [f, (st.notRun[f] || []).filter((r) => r.startsWith('ships:'))])), why: st.why }; };
  try {
    if (mine()) { fresh(); const clean = await land();
    same('a land: each part runs on every component asked, the ground its library states under it', clean.notRun, { 'graphic-bubble': [], tag: [] });
    for (const [part, on, plant] of [
      ['content', 'graphic-bubble', () => fresh({ elements: { 'Graphic/bubble': 'summary' } })],
      ['types', 'tag', () => { fresh(); contract('tag', (d) => { d.props.tone.default = 'huge'; }); }],
      ['contrast', 'tag', () => { fresh(); contract('tag', (d) => { d.anatomy.label.color = 'Color/Border/default'; }); }],
      ['sideways', 'graphic-bubble', () => { fresh(); contract('graphic-bubble', (d) => { d.anatomy.root.width = 'Size/wide'; }); json('tokens.json', (d) => { d.collections.Dimension.values.Default['Size/wide'] = 400; }); }],
      ['mirrored', 'tag', () => { fresh(); contract('tag', (d) => { d.anatomy.label.textAlign = 'left'; }); }],
    ]) {
      plant(); const now = await land(), more = asked.filter((f) => (now.ships[f][`ships:${part}`] || 0) > (clean.ships[f][`ships:${part}`] || 0));
      same(`a land: ${part} is counted worse on the component made worse, and on it alone`, [more, now.notRun], [[on], clean.notRun]);
    } }
    if (mine()) { fresh({ pageSurfaces: undefined }); const bare = await land();
    ok('a land: with no ground stated contrast is not run, with its reason, and nothing else is lost', asked.every((f) => bare.notRun[f].join() === 'ships:contrast') && /states no ground/.test(bare.why['ships:contrast'][0]), bare);
    fresh(); contract('tag', (d) => { d.anatomy.label.color = 'Color/Text/nowhere'; }); const dark = await land();
    ok('a land: a component not read is not run on it, never counted nor passed', dark.notRun.tag.join() === 'ships:content,ships:contrast,ships:sideways,ships:mirrored' && !Object.keys(dark.ships.tag).length && !dark.notRun['graphic-bubble'].length, dark);
    fresh(); contract('tag', (d) => { d.anatomy.label.fontSize = 13; }); const was = kept(), twice = await Promise.all([0, 1].map(() => new Promise((done) => { const c = spawn(process.execPath, [path.join(OWN, 'tools/component-contract/static-gates.mjs'), '--project', 'made', ...asked], { env: process.env, stdio: ['ignore', 'pipe', 'pipe'] }); let out = ''; c.stdout.on('data', (d) => { out += d; }); c.on('close', (code) => done([code, out])); })));
    ok('two that ask the same at once say the same and make one reading', twice.every(([code]) => code === 0) && twice[0][1] === twice[1][1] && kept() === was + 1, [twice, was, kept()]); }
    if (mine()) { // (a reading cut for its time is said and never kept, so the next one reads it whole)
      const K = { markup, code, layers, official, gates, site, names, projects, dir: path.join(OWN, 'tools/component-contract') }, L = { ...(await libraryOf(OWN, K)), G: K, only: new Set(['tag']) }, had = kept(), cut = await reading(L, K, Infinity, Date.now() - 1), after = kept(), whole = await reading(L, K, Infinity);
      ok('a reading cut for its time is said as not read, and not kept: the next reads it whole and keeps that', /ran out/.test(cut.components.tag.unread) && after === had && !whole.components.tag.unread && Object.keys(whole.components.tag.states).length > 0 && kept() === had + 1, [cut.components, had, after, kept()]);
    }
    if (mine()) { // (2026-12-26: a page that broke once was kept, so every land after was told its component could not be judged; and a
      // knowledge page edited, which the markup is written from, left the reading of before in use)
      const K = { markup, code, layers, official, gates, site, names, projects, dir: path.join(OWN, 'tools/component-contract') }, L = { ...(await libraryOf(OWN, K)), G: K, only: new Set(['tag']) }, drawn = gates.drawnEach(L.library, { settingsOf: L.settingsOf }), had = kept();
      const broke = await reading({ ...L, library: { ...L.library }, drawn: { ...drawn, drawn: { ...drawn.drawn, tag: { ...drawn.drawn.tag, sheet: `${drawn.drawn.tag.sheet} ` } } } }, { ...K, markup: { ...markup, partSelector: () => 'no-such' }, site: { ...site, siteFiles: (...a) => Object.fromEntries(Object.entries(site.siteFiles(...a)).map(([f, x]) => [f, f === 'index.html' ? String(x).replace('</body>', '<script>addEventListener("load", () => setTimeout(() => { window.R = new Proxy({}, { get: () => () => { throw new Error("broke once"); } }); }))</script></body>') : x])) } }, 40);
      ok('a reading with a state whose page broke is not kept, and says another may judge it', broke.components.tag.again === true && Object.values(broke.components.tag.states).some((s) => /broke once/.test(s.unread || '')) && kept() === had, [broke.components.tag, had, kept()]);
      const asks = (n) => ({ ...K, code: { ...code, kindAsks: (c) => [code.kindAsks(c), n] } }), at = async (n) => { await reading({ ...L, library: { ...L.library } }, asks(n), 40); return kept(); };
      same('…and one is kept apart for what each kind asks: a knowledge page edited is read again, and the same page is not', [await at(1), await at(2), await at(2)], [had + 1, had + 2, had + 2]);
    }
    if (mine()) { // (2026-12-24: a land drew the same components again for every reader of a batch, each time the whole library's keys worked out)
      let draws = 0, handed = 0; const K = { markup, code, layers, official, names, projects, dir: path.join(OWN, 'tools/component-contract'), gates: { ...gates, drawnEach: (...a) => { draws++; return gates.drawnEach(...a); } }, site: { ...site, siteFiles: (l, o) => { handed += !!o.drawn; return site.siteFiles(l, o); } } };
      fresh(); contract('tag', (d) => { d.anatomy.label.color = 'Color/Text/nowhere'; });
      const L = { ...(await libraryOf(own + '/figma-design-system', K)), G: K, only: new Set(['tag']) }, drawn = gates.drawnEach(L.library, { settingsOf: L.settingsOf }), token = /var\((--[\w-]*nowhere)\)/.exec(drawn.drawn.tag.sheet)[1];
      drawn.drawn['graphic-bubble'].sheet += `:root { ${token}: red; }`;
      const r = await reading({ ...L, drawn }, K, Infinity);
      same('a reading handed the drawings draws none again', [draws, handed], [0, 1]);
      ok('…and a token only another batch\'s sheet defines is not defined on this one\'s page', /do not define/.test(r.components.tag.unread), r.components);
    }
    if (mine()) { // (a component handing its own hook on to one it places, `--its: var(--ours);`, left it unread: atlassian's checkbox)
      const K = { markup, code, layers, official, gates, site, names, projects, dir: path.join(OWN, 'tools/component-contract') }; // (one contract a sheet: a reading is kept by its contract, whose sheet it is)
      let nth = 0; const unread = async (css) => { fresh(); contract('tag', (d) => { d.anatomy.root.radius = 40 + nth++; }); const L = { ...(await libraryOf(own + '/figma-design-system', K)), G: K, only: new Set(['tag']) }, drawn = gates.drawnEach(L.library, { settingsOf: L.settingsOf }); drawn.drawn.tag.sheet += css; return (await reading({ ...L, drawn }, K, Infinity)).components.tag.unread || ''; };
      ok('a hook read outright, or that nothing reads with a value to fall back on, is a token nothing defines', /do not define: --ours$/.test(await unread('.x { color: var(--ours); } .y { color: var(--ours, red); }')) && /do not define: --ours$/.test(await unread('.x { --its: var(--ours); }')));
      same('…while one handed on whole to a placed component\'s may be unset: the placed one takes its own value', await unread('.x { --its: var(--ours); } .y { color: var(--ours, red); }'), '');
    }
    if (mine()) { // (2026-12-28: one library's text that fails contrast counted 16 by day and 32 in the evening, the machine's own appearance turned dark)
      const K = { markup, code, layers, official, gates, site, names, projects, dir: path.join(OWN, 'tools/component-contract') };
      fresh(); const L = { ...(await libraryOf(own + '/figma-design-system', K)), G: K, only: new Set(['tag']) }, nameOf = namerOf(L, K), light = tokensCssOf(L.tokens, {}, nameOf, bareOf(L)), ink = /[^-]color: var\((--[\w-]+)/.exec(gates.drawnEach(L.library, { settingsOf: L.settingsOf }).drawn.tag.sheet)[1];
      const [holds] = Object.entries(L.tokens.collections).find(([, c]) => Object.values(c.values).some((v) => Object.hasOwn(v, L.settings.ground)));
      const night = path.join(root, 'night'), of = async (tokensCss) => (await reading({ ...L, library: { ...L.library }, tokensCss }, K, Infinity)).components.tag, was = process.env.CHROME;
      fs.writeFileSync(night, `#!/bin/sh\nexec '${findChrome()}' --force-dark-mode "$@"\n`, { mode: 0o755 });
      const day = await of(light); let dark;
      process.env.CHROME = night;
      try { dark = await of(`${light}\n@media (prefers-color-scheme: dark) { :root { ${ink}: var(${nameOf(holds, L.settings.ground)}); } }`); } finally { if (was === undefined) delete process.env.CHROME; else process.env.CHROME = was; }
      ok('a page read on a machine in dark mode reads as on one in light', !day.unread && JSON.stringify(dark) === JSON.stringify(day), [dark, day]);
    }
    // (a library whose build keeps two collections' names apart: 2026-12-24, no component of one could be read, its
    // tokens written by their bare names)
    if (mine()) { const named = namerOf({ library: { t: { folder: 't' } }, settingsOf: () => ({ prefixedTokens: ['look\0a.b', 'old\0a.b'] }) }, { names });
    same('a token is written as the token build names it, with its collection where two hold its name apart, and one the build leaves out not at all', [named('Look', 'A/b'), named('Old', 'A/b'), named('Other', 'A/b'), named('Look', 'C/d')], [names.cssName('look', 'A/b', new Set(['look\0a.b', 'old\0a.b'])), names.cssName('old', 'A/b', new Set(['look\0a.b', 'old\0a.b'])), null, names.cssName('', 'C/d')]); }
  } finally { delete process.env.TOOLKIT_PROJECTS_ROOT; fs.rmSync(root, { recursive: true, force: true }); }
}
passed();
process.exit();
