#!/usr/bin/env node
// static-gates.mjs: what a generated component is judged on with no browser. Each rule is seen to fire on a sheet that
// breaks it alone and to pass one that does not; an undrawable component is never a pass; bytes are held to nothing.
import fs from 'node:fs';
import os from 'node:os';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as L from '../css-lint/lint.mjs';
import { CSS_GATES, NOT_A_SHEET, unreducedMotion, iconFilesOf, drawnEach, staticOf, withStatic, withBytes, staticLine, qualityRoundLines, STATIC_RULES } from './static-gates.mjs';
import { ICONS, projectIcons } from './to-markup.mjs';
import { BASE } from './to-code.mjs';
import { contractLibrary } from './layers.mjs';
import { qualityLines } from './eval-report.mjs';
import { qualityWorse } from './reading-gate.mjs';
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

passed();
process.exit();
