#!/usr/bin/env node
// static-gates.mjs: what a generated component is judged on with no browser. Each rule is seen to fire on a sheet that
// breaks it alone and to pass one that does not; an undrawable component is never a pass; bytes are held to nothing.
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as L from '../css-lint/lint.mjs';
import { CSS_GATES, NOT_A_SHEET, unreducedMotion, iconFilesOf, drawnEach, staticOf, withStatic, withBytes, staticLine, qualityRoundLines, folderKey, sizesSaid, sizeLines, sizedBefore, madeFrom, madeOf, STATIC_RULES } from './static-gates.mjs';
import { ICONS, projectIcons } from './to-markup.mjs';
import { BASE } from './to-code.mjs';
import { GENERATOR } from './site.mjs';
import { generatorOf, sha } from './edge-store.mjs';
import { fileURLToPath } from 'node:url';
import { contractLibrary } from './layers.mjs';
import { qualityLines } from './eval-report.mjs';
import { lastBySet, outsideFalls, qualityWorse } from './reading-gate.mjs';
import { ok, same, passed } from '../shared/fixtures/checks.mjs';


const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', width: 48, height: 48 } }, variants: [] };
const library = contractLibrary([['card', card], ['chip', { ...card, component: 'Chip' }]]);
const layer = (css) => `@layer components {\n${css}\n}\n`;
const clean = layer('  ds-card {\n    display: flex;\n    color: var(--ink);\n  }');
const facts = { lengths: new Map([['16px', ['--spacing-16']]]), families: { card: { pad: new Set(['--spacing-']) } } };
const judged = (sheet, markup = '') => staticOf({ drawn: { card: { sheet, markup } } }, library, { folders: ['card'], ...facts });

// each css gate, on a sheet that breaks it: every key in the table has its case, so none is declared and never seen to run
const BREAKS = {
  'css:unlayered': 'ds-card { color: red; }',
  'css:important': layer('  ds-card {\n    color: red !important;\n  }'),
  'css:descendantCombinators': layer('  ds-card span {\n    color: red;\n  }'),
  'css:reachesPast': layer('  ds-card > ds-chip > span {\n    color: red;\n  }'),
  'css:stateAsAttribute': layer('  ds-card[data-state="hover"] {\n    color: red;\n  }'),
  'css:containerWidthRestated': `${layer('  ds-container {\n    max-inline-size: 60rem;\n  }')}@layer layout { main { max-inline-size: 60rem; } }`,
  'css:colorSchemeMissing': '@layer tokens {\n  [data-theme="dark"] {\n    --ink: #fff;\n  }\n  @media (prefers-color-scheme: dark) {\n    :root {\n      --ink: #fff;\n    }\n  }\n}',
  'css:unexplained': layer('  ds-card {\n    inline-size: 37px;\n  }'),
  'css:literalTokens': layer('  ds-card {\n    padding: 16px;\n  }'),
  'css:hookCollisions': `${layer('  ds-card > [data-part="label"] {\n    color: red;\n  }')}@layer layout { main [data-part="label"] { color: blue; } }`,
  'css:outlineNone': layer('  ds-card {\n    outline: none;\n  }'),
  'css:textBoxHeights': layer('  ds-card {\n    block-size: calc(var(--font-size) * var(--line-height));\n  }'),
  'css:anchorResets': layer('  ds-card > a {\n    text-decoration: none;\n  }'),
  'css:cornerShapeSmoothing': layer('  ds-card {\n    corner-shape: squircle;\n  }'),
  'css:rootInScope': layer('  @scope (ds-card) {\n    :root[data-theme="dark"] .label {\n      color: red;\n    }\n  }'),
};
same('every css gate has its case', Object.keys(BREAKS).sort(), Object.keys(CSS_GATES).sort());
same('each css-lint function said to read no sheet is one css-lint has', Object.keys(NOT_A_SHEET).filter((k) => typeof L[k] !== 'function'), []);
for (const [rule, sheet] of Object.entries(BREAKS)) ok(`${rule} fires on a sheet that breaks it, and passes the clean one`, judged(sheet).quality.card[rule] > 0 && CSS_GATES[rule](clean, { ...facts, beside: BASE }).length === 0, judged(sheet).quality.card);
same('a clean sheet breaks nothing: judged, met, {}', (({ met, judged: j, quality, failing }) => ({ met, j, quality, failing }))(judged(clean)), { met: 1, j: 1, quality: { card: {} }, failing: [] });
{ const dark = BREAKS['css:colorSchemeMissing'], beside = '@layer base { :root { color-scheme: light dark; } }';
  same('a dark tier is not the sheet\'s fault where what is served with it declares the color-scheme', staticOf({ drawn: { card: { sheet: dark, markup: '' } } }, library, { folders: ['card'], ...facts, beside }).quality.card['css:colorSchemeMissing'], undefined); }
ok('a number equal to a token only another component binds is no finding', !staticOf({ drawn: { card: { sheet: BREAKS['css:literalTokens'], markup: '' } } }, library, { folders: ['card'], ...facts, families: { card: { gap: new Set(['--spacing-']) }, tile: facts.families.card } }).found.card['css:literalTokens']);
for (const [what, none] of [['token length', { lengths: new Map() }], ['binding', { families: {} }]]) {
  const st = staticOf({ drawn: { card: { sheet: BREAKS['css:literalTokens'], markup: '' } } }, library, { folders: ['card'], ...facts, ...none });
  ok(`with no ${what} to read the token gate is said as not run`, st.notRun.card?.[0] === 'css:literalTokens' && /not run.*css:literalTokens on 1/.test(staticLine('x', st)), st);
  const still = staticOf({ drawn: { card: { sheet: clean, markup: '' } } }, library, { folders: ['card'], ...facts, ...none });
  same(`…and one that breaks nothing is judged, never met (no ${what})`, [still.judged, still.met, still.failing], [1, 0, []]); }
same('and with both it runs, and one that breaks nothing is met', [judged(clean).notRun, judged(clean).met], [{}, 1]);
same('a component whose own binding was not read is not met by another\'s', staticOf({ drawn: { card: { sheet: clean, markup: '' }, chip: { sheet: clean, markup: '' } } }, library, facts), { ...staticOf({ drawn: { card: { sheet: clean, markup: '' }, chip: { sheet: clean, markup: '' } } }, library, facts), met: 1, notRun: { chip: ['css:literalTokens'] } });

// motion
const still = '@media (prefers-reduced-motion: reduce) {\n';
same('a transition with no reduced form is one finding', unreducedMotion(layer('ds-card { transition: opacity 1s; }')), ['ds-card { transition: opacity 1s }']);
same('one restated at its selector under the query has its form', unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-card { transition: none; } }`)), []);
same('one restated at another selector, or for the other family, has not', [unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-chip { transition: none; } }`)).length, unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-card { animation: none; } }`)).length], [1, 1]);
same('each selector of a list needs its own', unreducedMotion(layer(`ds-card, ds-chip { transition: opacity 1s; }\n${still}ds-card { transition: none; } }`)).length, 1);
same('motion given only where none is asked to be reduced has its form', unreducedMotion(layer('@media (prefers-reduced-motion: no-preference) { ds-card { transition: opacity 1s; } }')), []);
same('transition: none is no motion, nor is one in a comment', unreducedMotion(layer('/* transition: opacity 1s; */ ds-card { transition: none; }')), []);
same('an animation and its keyframes are each said', unreducedMotion('@keyframes spin { to { rotate: 1turn; } }\n@layer components { ds-card { animation: spin 1s; } }'), ['ds-card { animation: spin 1s }', '@keyframes spin']);
for (const [what, block, n] of [['another motion', 'transition: transform 9s;', 1], ['a duration under a variable', 'transition: opacity var(--fast);', 1], ['a delay alone', 'transition-delay: 0s;', 1], ['none, then a motion', 'transition: none; transition: transform 9s;', 1], ['100ms', 'transition-duration: 100ms;', 1],
  ['the base block\'s 0.01ms', 'transition-duration: 0.01ms;', 0], ['0s on each of a list', 'transition: opacity 0s, rotate 0s cubic-bezier(0, 0, 1, 1);', 0], ['property none', 'transition-property: none;', 0]])
  same(`a reduced block holding ${what} is ${n ? 'no' : 'a'} reduced form`, unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-card { ${block} } }`)).length, n);
same('motion given only where less is asked for is said, once', unreducedMotion(layer(`${still}ds-card { transition: transform 9s; } }`)), ['under reduced motion ds-card { transition: transform 9s }']);
same('a second motion under no-preference reduces none', unreducedMotion(layer('ds-card { transition: opacity 1s; }\n@media (prefers-reduced-motion: no-preference) { ds-card { transition: none; } }')).length, 1);
same('keyframes a reduced animation names have its form', unreducedMotion(`@keyframes spin { to { rotate: 1turn; } }\n@layer components { ds-card { animation: spin 1s; } ${still}ds-card { animation: none; } } }`), []);
// (report ddbad244: a block is a reduced form only where its query holds on screen for whoever asks for less, as Media Queries 5 reads it)
{ const under = (query, block = 'transition: none;', at = '') => unreducedMotion(layer(`${at}ds-card { transition: opacity 1s; }${at && ' }'}\n@media ${query} { ds-card { ${block} } }`)).length, wide = '(min-width: 600px)';
  const forms = { '(prefers-reduced-motion: reduce)': 0, '(prefers-reduced-motion)': 0, '( PREFERS-reduced-motion :reduce )': 0, 'screen and (prefers-reduced-motion: reduce)': 0, 'only screen and (prefers-reduced-motion: reduce)': 0, 'not (prefers-reduced-motion: no-preference)': 0, 'not all and (prefers-reduced-motion: no-preference)': 0, 'print, (prefers-reduced-motion: reduce)': 0, '((prefers-reduced-motion: reduce) or (width > 1px))': 0,
    'print and (prefers-reduced-motion: reduce)': 1, '(prefers-reduced-motion: no-preference)': 1, 'not (prefers-reduced-motion: reduce)': 1, 'not (prefers-reduced-motion)': 1, 'not all and (prefers-reduced-motion: reduce)': 1, 'not print and (prefers-reduced-motion: no-preference)': 1, [`${wide} and (prefers-reduced-motion: reduce)`]: 1, '(prefers-reduced-motion: less)': 1, '(prefers-contrast: more)': 1, all: 1 };
  same('a block is a reduced form only where its query holds on screen for whoever asks for less', Object.fromEntries(Object.keys(forms).map((q) => [q, under(q)])), forms);
  same('one that asks more is a form for motion under the same, and for no other', [under(`${wide} and (prefers-reduced-motion: reduce)`, undefined, `@media ${wide} { `), under('(prefers-reduced-motion: reduce)', undefined, `@media ${wide} { `), under(wide, undefined, `@media ${wide} { `), under(`(min-width: 900px) and (prefers-reduced-motion: reduce)`, undefined, `@media ${wide} { `)], [0, 0, 1, 1]);
  same('…nor is a print sheet the base\'s', unreducedMotion(layer('ds-card { transition: opacity 1s; }'), '', '@media print and (prefers-reduced-motion: reduce) { * { transition: none !important; } }').length, 1);
  same('a keyword that leaves the motion to another rule or the parent stops none; one that sets the initial does', Object.fromEntries(['inherit', 'revert', 'revert-layer', 'INHERIT !important', 'initial', 'unset'].map((v) => [v, under('(prefers-reduced-motion: reduce)', `transition: ${v};`)])), { inherit: 1, revert: 1, 'revert-layer': 1, 'INHERIT !important': 1, initial: 0, unset: 0 });
  same('…nor as a duration', under('(prefers-reduced-motion: reduce)', 'transition-duration: inherit;'), 1); }
same('an inline style can hold no query', unreducedMotion(clean, 'h("i", { "style": "color: red; transition: opacity 1s" })'), ['inline transition: opacity 1s']);
{ const base = (block) => `@layer base {\n${still}${block} }\n}`, moved = layer('ds-card { transition: opacity 1s; }'), before = layer('ds-card::before { animation: spin 1s; }');
  const kb = base('*, ::before, ::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }');
  same('the base\'s one block reduces every element, its pseudo-elements and an inline style', [unreducedMotion(moved, '', kb), unreducedMotion(before, '', kb), unreducedMotion(clean, 'h("i", { "style": "transition: opacity 1s" })', kb)], [[], [], []]);
  same('it does not without !important, for the other family, or for a pseudo-element it does not name', [unreducedMotion(moved, '', base('* { transition-duration: 0.01ms; }')).length, unreducedMotion(moved, '', base('* { animation: none !important; }')).length, unreducedMotion(before, '', base('* { animation: none !important; }')).length], [1, 1, 1]);
  same('motion after a reduced block is read, and one in a second block has its form', [unreducedMotion(layer(`${still}ds-chip { transition: none; } }\nds-card { transition: opacity 1s; }`)).length, unreducedMotion(layer(`ds-card { transition: opacity 1s; }\n${still}ds-chip { color: red; } }\n${still}ds-card { transition: none; } }`)).length], [1, 0]); }
{ // (beside a base of its own that reduces nothing: to-code's BASE, taken where none is given, reduces every motion)
  const moving = layer('  ds-card {\n    transition: opacity var(--fast);\n  }'), at = (more) => staticOf({ drawn: { card: { sheet: moving, markup: '' } } }, library, { folders: ['card'], ...facts, ...more }).quality.card['motion:not-reduced'];
  same('it is counted with the rest where nothing served beside it reduces motion, and not beside the base\'s own block', [at({ beside: '@layer base { * { box-sizing: border-box; } }' }), at({})], [1, undefined]); }

// icons: the file the whitelist refuses is a finding, one not there is a gap and no refusal
{
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'static-gates-'));
  let last;
  const iconed = (svg, given = { Size: '16' }) => {
    const icons = path.join(root, svg === null ? 'none' : svg.length.toString()), e = (name, order) => ({ kind: 'instance', parent: 'root', component: `Icon/${name}`, key: `k-${name}`, with: given, width: 16, height: 16, order });
    fs.mkdirSync(icons, { recursive: true });
    if (svg !== null) fs.writeFileSync(path.join(icons, 'pin-16.svg'), svg);
    const lib = contractLibrary([['card', { ...card, anatomy: { ...card.anatomy, icon: e('pin', 0) } }]]);
    Object.defineProperty(lib, ICONS, { value: projectIcons({ icons, components: root, tokens: { _meta: { sources: { L: { file: 'UI library', owns: { icons: ['pin'], iconPage: 'Icon' } } } } }, framework: 'web-components' }) });
    last = lib;
    return iconFilesOf(Object.values(lib)[0], lib);
  };
  const good = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><path d="M0 0h16v16z"/></svg>';
  same('a file the whitelist takes is no finding', iconed(good), { refused: [], missing: [], unread: [] });
  same('one holding a script is refused', iconed(good.replace('<path', '<script>x()</script><path')), { refused: ['pin-16.svg'], missing: [], unread: [] });
  same('one not stored is missing, never refused', iconed(null), { refused: [], missing: ['pin-16.svg'], unread: [] });
  same('one whose size nothing says is unread', iconed(good, {}), { refused: [], missing: [], unread: ['icon'] });
  const metOf = (lib) => { const st = staticOf({ drawn: { card: { sheet: clean, markup: '' } } }, lib, { folders: ['card'], ...facts }); return [st.met, st.notRun, st.missing]; };
  iconed(good); same('with its file read, it is met', metOf(last), [1, {}, {}]);
  iconed(null); same('with its file missing, the icon gate did not run and it is not met', metOf(last), [0, { card: ['svg:refused'] }, { card: ['pin-16.svg'] }]);
  const bare = contractLibrary([['card', { ...card, anatomy: { ...card.anatomy, icon: last.Card.anatomy.icon } }]]);
  same('with no icon store at all, one that may place an icon is not met', metOf(bare), [0, { card: ['svg:refused'] }, {}]);
  same('…and one that places a component the library holds is', metOf(contractLibrary([['card', { ...card, anatomy: { ...card.anatomy, chip: { kind: 'instance', parent: 'root', component: 'Chip', width: 16, height: 16, order: 0 } } }], ['chip', { ...card, component: 'Chip' }]])), [1, {}, {}]);
  fs.rmSync(root, { recursive: true, force: true });
}

// not drawn: said, with no quality, and it takes no other component with it
{
  const draw = (lib, { only } = {}) => { if (!only || only.has('chip')) throw new Error('Chip: no such part\nat x'); return { card: { sheet: clean, markup: '' } }; };
  const each = drawnEach(library, {}, draw), st = staticOf(each, library, facts);
  same('one that cannot be drawn is not judged, its reason kept, the other judged', [st.notJudged, st.quality, st.judged, st.met], [{ chip: 'Chip: no such part' }, { card: {} }, 1, 1]);
  ok('and the line says so', /1 of 1 judged/.test(staticLine('x', st)) && /not judged 1: chip \(Chip: no such part\)/.test(staticLine('x', st)), staticLine('x', st));
}
{ const asked = [], draw = (lib, { only } = {}) => { asked.push(only ? [...only].join() : 'all'); throw new Error('no'); };
  same('one named is asked again alone, never the library', [Object.keys(drawnEach(library, { only: new Set(['chip']) }, draw).failed), asked], [['chip'], ['chip', 'chip']]); }
{ const { drawn, failed: none } = drawnEach(library, { dir: null }); const st = staticOf({ drawn, failed: none }, library, facts);
  ok('the toolkit\'s own generated markup and sheet are read, their bytes with them', st.judged === 2 && st.bytes.card.sheet === Buffer.byteLength(drawn.card.sheet) && st.bytes.card.markup > 0, st); }

{ const drawn = { card: { sheet: clean, markup: '' }, chip: { sheet: clean, markup: '' } }, lengths = new Map([['8px', ['--space-8']]]), run = (families, folders) => staticOf({ drawn }, library, { ...facts, lengths, families, folders }).notRun.card || [];
  same('one that binds nothing is judged the same alone or beside another; with no binding in the library, or no spec of its own, the token gate did not run',
    [run({ card: {}, chip: { gap: new Set(['space']) } }, ['card']), run({ card: {}, chip: { gap: new Set(['space']) } }, ['card', 'chip']), run({ card: {}, chip: {} }, ['card']), run({ chip: { gap: new Set(['space']) } }, ['card'])], [[], [], ['css:literalTokens'], ['css:literalTokens']]); }

{ const P = createRequire(import.meta.url)('../snapshot/projects.cjs'), own = (variants) => P.recordSettings({ component: 'Card', props: {}, anatomy: {} }, P.flatSettings({ variants: {} }, { variants }));
  const run = (contract, state) => CSS_GATES['css:stateAsAttribute'](layer(`  ds-card[state="${state}"] {\n    color: red;\n  }`), { contract }).length;
  same("a state is judged by the component's own settings, not the house's words", [run(own({ pseudoClasses: { Geklickt: ':active' } }), 'geklickt'), run(own({ pseudoClasses: { Geklickt: ':active' } }), 'hover'), run({ component: 'Card', props: {} }, 'hover')], [1, 0, 1]); }

// one line with accessibility's, held by the same judge; bytes are on it and held to nothing
{
  const ax = { met: 2, judged: 3, rows: { name: 1 }, failing: ['chip'], quality: { card: {}, chip: { name: 1 }, lost: {} }, unread: 0 };
  const st = { quality: { card: { 'css:outlineNone': 2 }, chip: {}, extra: {} }, bytes: { card: { sheet: 10, markup: 5 }, chip: { sheet: 1, markup: 1 }, extra: { sheet: 1, markup: 1 } } };
  const one = withStatic(ax, st), at = { commit: 'c', date: 'd' }, sets = [{ names: ['card', 'chip', 'lost'], whole: true }];
  same('the two are one, a component only one judged left out, and never met', [one.quality, one.rows, one.failing, one.met, one.judged, one.noStatic], [{ card: { 'css:outlineNone': 2 }, chip: { name: 1 } }, { name: 1, 'css:outlineNone': 2 }, ['card', 'chip'], 0, 2, 1]);
  const [line] = withBytes(qualityLines('x', one, at, sets), st);
  same('its line holds the bytes of the components it holds', [line.leg, line.sameSet, line.bytes], ['a11y', [], { card: { sheet: 10, markup: 5 }, chip: { sheet: 1, markup: 1 } }]);
  const [gap] = withBytes(qualityLines('x', withStatic({ ...ax, failing: [], quality: { card: {}, chip: {} }, judged: 2 }, { ...st, quality: { card: {}, chip: {} }, notRun: { chip: ['svg:refused'], extra: ['svg:refused'] } }), at, sets), { ...st, notRun: { chip: ['svg:refused'], extra: ['svg:refused'] }, missing: { chip: ['pin-16.svg'] } });
  same('what did not run on a component is on its line, and it is not met', [gap.notRun, gap.missing, line.notRun, withStatic({ ...ax, failing: [], quality: { card: {}, chip: {} }, judged: 2 }, { ...st, quality: { card: {}, chip: {} }, notRun: { chip: ['svg:refused'] } }).met], [{ chip: ['svg:refused'] }, { chip: ['pin-16.svg'] }, undefined, 1]);
  const round = qualityRoundLines('x', at, [{ set: null, names: ['card', 'lost'], whole: true }, { set: 'held-out', names: ['chip'], whole: false }], { ax, st, before: { card: 'k1', chip: 'k2' }, after: { card: 'k1', chip: 'k3' } });
  same('a round has a line per set, its readings and rules on it, one that moved while judged bound to none', round.map((l) => [l.set, l.partial, l.of, l.measured, l.read, l.rules, l.quality]), [[undefined, undefined, 2, 1, { card: 'k1' }, STATIC_RULES, { card: { 'css:outlineNone': 2 } }], ['held-out', true, 1, 1, { chip: null }, STATIC_RULES, { chip: { name: 1 } }]]);
  same('a stale one is counted and its findings left out; nothing judged is no line', [qualityRoundLines('x', at, sets, { ax, st, stale: ['card'] }).map((l) => [l.staleSet, Object.keys(l.quality)]), qualityRoundLines('x', at, sets, { ax: { ...ax, quality: {} }, st })], [[[['card'], ['chip']]], []]);
  const [grown] = withBytes([line], { bytes: { card: { sheet: 999, markup: 5 }, chip: st.bytes.chip } });
  same('a sheet that grew is not worse; a finding more is', [qualityWorse(line.quality, grown.quality).worse, qualityWorse(line.quality, { ...line.quality, card: { 'css:outlineNone': 3 } }).worse], [{}, { card: { 'css:outlineNone': [2, 3] } }]);
}

// a component's size, said at each reading with what moved it, and judged by nothing
{
  const sized = (sheets, contracts, inputs = 'i1', generator = 'g1') => ({ bytes: Object.fromEntries(Object.entries(sheets).map(([c, sheet]) => [c, { sheet, markup: 5 }])), contracts: Object.fromEntries(Object.entries(contracts).map(([c, h]) => [c in names ? folderKey(c) : c, h])), inputs, generator }), names = { card: 1, chip: 1, tag: 1 };
  const was = sized({ card: 10, chip: 20, tag: 30 }, { card: 'a', chip: 'b', tag: 't' }), of = (o) => o.changes.map((x) => [x.component, x.was && x.was.sheet, x.now && x.now.sheet, x.cause]);
  same('a grown sheet is named with its cause: its contract', of(sizesSaid(was, sized({ card: 99, chip: 20, tag: 30 }, { card: 'a2', chip: 'b', tag: 't' }))), [['card', 10, 99, 'its contract changed']]);
  same('a grown sheet is named with its cause: the generator, where nothing it is made from moved', of(sizesSaid(was, sized({ card: 10, chip: 25, tag: 30 }, was.contracts, 'i1', 'g2'))), [['chip', 20, 25, 'the generator changed']]);
  const why = (contracts, inputs, generator) => of(sizesSaid(was, sized({ card: 10, chip: 25, tag: 30 }, contracts, inputs, generator)))[0]?.[3];
  same('every cause that moved is named, and none hides another', [why(was.contracts, 'i2'), why({ ...was.contracts, card: 'a2' }), why({ ...was.contracts, chip: 'b2' }, 'i1', 'g2'), why({ card: 'a2', chip: 'b2', tag: 't' }, 'i2', 'g2'), why(was.contracts)],
    ['a setting, an icon, a font or a token of its library changed', 'another contract of its library changed', 'any of these, all changed: its contract; the generator', 'any of these, all changed: its contract; another contract of its library; a setting, an icon, a font or a token of its library; the generator', 'its cause is not known: nothing it is made from changed']);
  ok('…and a generator that could not be read is not known, never unchanged', /^its cause is not known: what it was made from was not kept/.test(why({ ...was.contracts, chip: 'b2' }, 'i1', null)));
  ok('…nor where no hash was kept to tell by', /^its cause is not known/.test(of(sizesSaid({ bytes: was.bytes }, sized({ card: 11, chip: 20, tag: 30 }, was.contracts)))[0]?.[3]));
  const none = sizesSaid({}, was), noLine = sizeLines('x', undefined, was);
  same('no size kept from before is said as that, never as growth', [none.changes, none.unkept, noLine], [[], ['card', 'chip', 'tag'], ['x: size: no size kept from before for 3 component(s), so no change is known']]);
  same('…and so is one component\'s, where the line before held its contract and no size', [sizesSaid(sized({ card: 10 }, was.contracts), was).changes, sizesSaid(sized({ card: 10 }, was.contracts), was).unkept], [[], ['chip', 'tag']]);
  same('a component new or gone is said as that', of(sizesSaid(sized({ card: 10, chip: 20 }, { card: 'a', chip: 'b' }), sized({ card: 10, tag: 30 }, { card: 'a', tag: 't' }))), [['tag', null, 30, 'new'], ['chip', 20, null, 'gone']]);
  same('one the library still holds and this reading did not size is said as that, never gone', [sizesSaid(was, sized({ card: 10, chip: 20 }, was.contracts)).changes, sizesSaid(was, sized({ card: 10, chip: 20 }, was.contracts)).unsized], [[], ['tag']]);
  const many = (k) => sized(Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [`c${i}`, 100 + k * i * (i % 2 ? 1 : -1)])), {}), top = sizesSaid(many(0), many(1));
  same('the five largest changes, smaller or larger, the largest first, the rest counted', [top.changes.map((x) => x.component), top.more], [['c7', 'c6', 'c5', 'c4', 'c3'], 2]);
  same('a line names it with its bytes before and after; a set not to be named names none', [sizeLines('x', was, sized({ card: 99, chip: 20, tag: 30 }, { ...was.contracts, card: 'a2' })), sizeLines('x', was, sized({ card: 99, chip: 20, tag: 30 }, { ...was.contracts, card: 'a2' }), { named: false })], [['x: size: card 10 → 99 bytes of sheet, 5 → 5 of markup: its contract changed'], ['x: size: a held-out component 10 → 99 bytes of sheet, 5 → 5 of markup: its contract changed']]);
  same('nothing changed is said too', sizeLines('x', was, was), ['x: size: no component\'s size changed (3 compared)']);

  // what a library is made from: one hash of it all, the same for two copies of one project
  const from = (at, font = 'aa', x = 1, pseudo = ':hover') => madeFrom([{ folder: 'card', contract: { x } }, { folder: 'chip', contract: {} }], [{ pseudo }, { css: `url(${at}/f.woff)`, files: { [`${at}/f.woff`]: Buffer.from(font) } }], [at]), one = from('/a');
  same('the code that writes a sheet is the drawing\'s and the line heights\' both: a change of either is told as the generator\'s', madeFrom([], []).generator, sha([GENERATOR, generatorOf(fileURLToPath(new URL('./line-box.mjs', import.meta.url)))]));
  same('two copies of one project are made from the same; a setting or a font\'s bytes is told, and a contract by its own hash', [from('/b/c').inputs === one.inputs, from('/a', 'ab').inputs === one.inputs, from('/a', 'aa', 1, ':active').inputs === one.inputs, from('/a', 'aa', 2).inputs === one.inputs, !!one.generator, from('/a', 'aa', 2).contracts[folderKey('card')] === one.contracts[folderKey('card')], from('/a', 'aa', 2).contracts[folderKey('chip')] === one.contracts[folderKey('chip')]], [true, false, false, true, true, false, true]);
  // …and each cause is told by its own hash alone: what one component changes is never told as the library's change too
  const swaps = (icon) => ({ parts: { icon: { swap: icon } } }), house = () => ({ pseudo: ':hover' }), tokens = (icons, x = 1) => ({ _meta: { icons, version: x }, collections: { c: { values: { a: x } } } });
  const lib = (own, { settingsOf = house, icons = ['arrow', 'close'], x = 1 } = {}) => madeOf(own, { settingsOf, tokens: tokens(icons, x) }), two = [{ folder: 'card', contract: swaps('arrow') }, { folder: 'chip', contract: {} }], base = await lib(two);
  const inputsMoved = async (own, more) => (await lib(own, more)).inputs !== base.inputs;
  same('a component more under the settings the others have moves no setting; one under its own, or a setting changed, does', [await inputsMoved([...two, { folder: 'tag', contract: {} }]), await inputsMoved([{ folder: 'aa', contract: {} }, ...two]), await inputsMoved(two.slice(0, 1)), await inputsMoved([...two, { folder: 'tag', contract: {} }], { settingsOf: (f) => (f === 'tag' ? { pseudo: ':active' } : house()) }), await inputsMoved(two, { settingsOf: () => ({ pseudo: ':active' }) })], [false, false, false, true, true]);
  same('a contract that swaps its icon moves its own hash alone; an icon recorded new and a token\'s value move the library\'s', [await inputsMoved([{ folder: 'card', contract: swaps('close') }, two[1]]), await inputsMoved(two, { icons: ['arrow', 'close', 'new'] }), await inputsMoved(two, { x: 2 })], [false, true, true]);

  // through the ledger: what a round writes is what the next, and the land, reads back
  const at = { commit: 'abc123456789', date: 'd' }, sets = [{ set: null, names: ['card'], whole: true }, { set: 'held-out', names: ['chip'], whole: true }], ax = { met: 2, judged: 2, rows: {}, failing: [], quality: { card: {}, chip: {} }, unread: 0 };
  const round = (s) => qualityRoundLines('x', at, sets, { ax, st: { quality: { card: {}, chip: {} }, ...s } }), before = round(sized({ card: 10, chip: 20 }, { card: 'a', chip: 'b' })), after = round(sized({ card: 99, chip: 77 }, { card: 'a2', chip: 'b' }));
  const text = (lines) => ['panel', 'held-out'].map((set) => JSON.stringify({ ...at, leg: 'self', ...(set !== 'panel' && { set }), sameSet: set === 'panel' ? ['card'] : ['chip'], measured: 1, stale: 0, of: 1 })).concat(lines.map((l) => JSON.stringify(l))).join('\n');
  same('the line before is the newest whole one of its set', [sizedBefore(text([...before, { ...before[0], bytes: {}, partial: true }]), null)?.bytes, sizedBefore('', null), sizedBefore(text(before), 'held-out')?.bytes], [before[0].bytes, null, before[1].bytes]);
  const project = round(madeFrom([{ folder: 'card', contract: {} }, { folder: 'chip', contract: {} }], [])); // (as a project's round gives them)
  ok('a panel\'s line holds what the held-out ones were made from and names none of them', Object.keys(project[0].contracts).length === 2 && !/chip/.test(JSON.stringify(project[0])), project[0]);
  const land = outsideFalls('lib', lastBySet(text(before)), lastBySet(text(after))), said = land.lines.join('\n');
  ok('the land says what grew and why, names no held-out component, and refuses nothing for it', !land.failed && !land.skipped && /^outside: lib: panel: size: card 10 → 99 bytes of sheet, .*: its contract changed$/m.test(said) && /^outside: lib: held-out: size: a held-out component 20 → 77 .*: the generator changed|^outside: lib: held-out: size: a held-out component 20 → 77 /m.test(said) && !/chip/.test(said), land.lines);
}

passed();
process.exit();
