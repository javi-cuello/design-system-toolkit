#!/usr/bin/env node
// tools/component-contract/to-code.mjs: what a sheet says once, and that saying it once moves no look (report e4e47068),
// and that it says none of a combination nobody drew (layers.mjs drawnIn);
// judged by fixtures/sheet-equal.mjs, whose own cases come first. No browser.
import { createRequire } from 'node:module';
import { combinations, rulesAt, rulesOf, selfCheck, toCss } from './to-code.mjs';
import { chosenBy } from './component-facts.mjs';
import { drawnGrid, drawnIn, drawnKnown, drawnSomewhere, fewest, valuesOf, variantDefaults } from './layers.mjs';
import { foldStates } from './fold-states.mjs';
import { figmaSide, takeFrom } from './stated.mjs';
import { ok, passed, sheetRules } from './fixtures/to-code-cases.mjs';
import { sheetsDiffer } from './fixtures/sheet-equal.mjs';
import { ELEMENT } from './site.mjs';

const naming = ELEMENT, count = (css, re) => (css.match(re) || []).length;
const box = { kind: 'container', layout: { direction: 'row' }, width: 80, height: 16 };
const cut = (x) => ({ kind: 'graphic', parent: 'root', width: 16, height: 16, paths: [{ data: `M ${x} 0 L 16 16 L 0 16 Z`, windingRule: 'NONZERO' }] });
const props = { tone: { type: 'enum', values: ['plain', 'warm', 'cold'], default: 'plain' }, size: { type: 'enum', values: ['s', 'l'], default: 's' }, selected: { type: 'boolean', default: false, axis: true },
  disabled: { type: 'boolean', default: false, axis: true }, state: { type: 'enum', values: ['rest', 'hover', 'focus', 'press'], default: 'rest', role: 'interaction', pointer: ['hover', 'focus', 'press'] } };

// ── the helper: a difference is told, wherever it can be seen ──
{ const c = { component: 'Tab', folder: 'tab', props, anatomy: { root: { ...box, background: 'C/rest' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': 'C/hover' } }, { when: { state: 'focus' }, set: { 'root.background': 'C/focus' } }, { when: { tone: 'warm' }, add: { mark: { ...cut(8), background: 'C/ink' } } }] };
  const sheet = (...rules) => `@layer components {\n${rules.join('\n')}\n}`, told = (a, b) => sheetsDiffer(c, sheet(...a), sheet(...b), { naming }), alike = (a, b) => told(a, b).lines.length === 0;
  const base = 'ds-tab { background: a; }', hover = '@media (hover: hover) { ds-tab:where(:hover:not(:active)) { background: b; } }', focus = 'ds-tab:where(:is(:focus-visible, :has(:focus-visible))) { background: c; }', press = 'ds-tab:where(:active) { background: d; }';
  const on = 'ds-tab:where([selected]:not([selected="false"])) { background: e; }', off = 'ds-tab:where(:is([disabled]:not([disabled="false"]), :disabled)) { background: f; }';
  ok('a sheet is like itself, and a value changed is told with where', alike([base, hover, focus], [base, hover, focus]) && /ds-tab \{ background \}: b before, x after at .*:hover=true/.test(told([base, hover], [base, hover.replace('b;', 'x;')]).lines[0]), told([base, hover], [base, hover.replace('b;', 'x;')]).lines[0]);
  for (const [name, x, y] of [['hovered and focused', hover, focus], ['pressed and focused', focus, press], ['selected and hovered', on, hover], ['selected and pressed', on, press], ['selected and focused', on, focus], ['disabled and hovered', off, hover], ['disabled and pressed', off, press], ['disabled and focused', off, focus], ['disabled and selected', off, on]])
    ok(`two rules changing places are told where both hold: ${name}`, !alike([base, x, y], [base, y, x]) && alike([base, x, y], [base, x, y]));
  ok('…and never where no box is both: a press and a hover that gives way to it', alike([base, hover, press], [base, press, hover]));
  ok('one a rule leaves out is told, and one a later rule always covers is not', !alike([base, on], [base]) && alike([base, 'ds-tab { background: z; }'], ['ds-tab { background: z; }']) && alike([base, press, 'ds-tab { background: z; }'], ['ds-tab { background: z; }']));
  const tones = ['plain', 'warm', 'cold'].map((t) => `ds-tab:where(${t === 'plain' ? '[tone="plain"], :not([tone])' : `[tone="${t}"]`}) { gap: 1px; }`);
  ok('a value said for each of a prop\'s values is one said for all, and for all but one is not', alike(tones, ['ds-tab { gap: 1px; }']) && !alike(tones.slice(1), ['ds-tab { gap: 1px; }']) && !alike(tones.slice(0, 2), ['ds-tab { gap: 1px; }']));
  ok('two properties that set one side between them are told changing places, two that do not are not', !alike(['ds-tab { margin: 0; }', 'ds-tab { margin-inline-start: 1px; }'], ['ds-tab { margin-inline-start: 1px; }', 'ds-tab { margin: 0; }']) && alike(['ds-tab { margin-block-start: 0; }', 'ds-tab { margin-inline-start: 1px; }'], ['ds-tab { margin-inline-start: 1px; }', 'ds-tab { margin-block-start: 0; }']));
  for (const [x, y] of [['width', 'inline-size'], ['min-height', 'min-block-size'], ['white-space', 'text-wrap'], ['white-space', 'white-space-collapse'], ['columns', 'column-count'], ['word-wrap', 'overflow-wrap'], ['page-break-before', 'break-before'], ['grid-gap', 'row-gap'], ['-webkit-mask', 'mask-image']]) ok(`…nor two names of one side: ${x} and ${y}`, !alike([`ds-tab { ${x}: 1px; }`, `ds-tab { ${y}: 2px; }`], [`ds-tab { ${y}: 2px; }`, `ds-tab { ${x}: 1px; }`]));
  ok('a width and a height, and a width and its least, are two sides', alike(['ds-tab { width: 1px; }', 'ds-tab { height: 2px; }', 'ds-tab { min-width: 3px; }'], ['ds-tab { min-width: 3px; }', 'ds-tab { height: 2px; }', 'ds-tab { width: 1px; }']));
  { const two = { ...c, props: { ...props, state: { ...props.state, values: ['rest', 'hover'], pointer: ['hover'] }, keys: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'] } },
    variants: [{ when: { state: 'hover' }, add: { mark: { ...cut(8), background: 'C/ink' } } }, { when: { keys: 'focus' }, set: { 'root.background': 'C/focus' } }] }, at = (v) => sheet(`@media (hover: hover) { ds-tab:where(:hover) > [data-part="mark"] { background: ${v}; } }`);
    ok('with two props of states, a part drawn at a state of the first is judged there', sheetsDiffer(two, at('a'), at('b'), { naming }).lines.length > 0); }
  ok('one said in forced colours alone, or where nothing hovers, is told', !alike([base], [base, '@media (forced-colors: active) { ds-tab { background: x; } }']) && !alike([base, focus], [base, `@media not (hover: hover) { ${focus.replace('c;', 'x;')} }`]));
  const mark = 'ds-tab > [data-part="mark"]', drawnAt = `ds-tab:where([tone="warm"]) > [data-part="mark"] { gap: 1px; }`, r = told([drawnAt], [`${mark} { gap: 1px; }`]);
  ok('a part is judged only where its contract draws it, and what was let go is said', r.lines.length === 0 && r.excused.length === 1 && r.excused[0].path === mark && !alike([`${mark} { gap: 1px; }`], ['ds-tab:where([tone="cold"]) > [data-part="mark"] { gap: 1px; }']), JSON.stringify(r)); }

// a rule on whatever stands in a slot and one on a part there draw on one element: their order is judged, and no other box's
{ const c = { component: 'Tab', folder: 'tab', props, anatomy: { root: box, slot: { ...box, parent: 'root' }, 'slot/icon': { ...box, parent: 'slot' }, icon: { ...box, parent: 'root' } } };
  const sheet = (...rules) => `@layer components {\n${rules.join('\n')}\n}`, told = (a, b) => sheetsDiffer(c, a, b, { naming }).lines;
  const any = 'ds-tab > [data-part="slot"] > * { margin: 0; }', part = 'ds-tab > [data-part="slot"] > [data-part="icon"] { margin-inline: 1px; }', other = 'ds-tab > [data-part="icon"] { margin-inline: 1px; }', gap = 'ds-tab > [data-part="slot"] > [data-part="icon"] { gap: 1px; }';
  ok('a rule on all a slot holds and one on a part in it are told changing places', told(sheet(any, part), sheet(part, any)).some((l) => /icon.*slot"\] > \*.*other order/.test(l)) && !told(sheet(any, part), sheet(any, part)).length, told(sheet(any, part), sheet(part, any)).join('\n'));
  ok('…and not beside a part of another box, or what sets another property', !told(sheet(any, other), sheet(other, any)).length && !told(sheet(any, gap), sheet(gap, any)).length);
  const [low, high] = ['base', 'components'].map((l) => `@layer ${l} { ds-tab { gap: ${l.length}px; } }`), order = '@layer base, components;';
  ok('two layers changing places are told, by where they stand or by a statement of their order', /@layer base and components: in the other order/.test(told(`${low}\n${high}`, `${high}\n${low}`)) && told(`${low}\n${high}`, `@layer components, base;\n${low}\n${high}`).length === 1 && !told(`${low}\n${high}`, `${order}\n${high}\n${low}`).length);
  ok('a value marked !important is said to be not judged, never alike, and another statement is told', told(sheet('ds-tab { gap: 1px !important; }', 'ds-tab { gap: 2px; }'), sheet('ds-tab { gap: 2px; }')).some((l) => /ds-tab \{ gap \}: !important, not judged/.test(l)) && told(`@import "a.css";\n${low}`, low).length === 1); }

{ const c = { component: 'Tab', folder: 'tab', props, anatomy: { root: box, mark: { ...box, get parent() { throw new Error('unread'); } } } };
  let said = ''; try { sheetsDiffer(c, '', '', { naming }); } catch (e) { said = e.message; }
  ok('a part whose selector cannot be made stops the judge, never leaves the part unjudged', said === 'unread', said); }

// ── a glyph's forced colour, once a part ──
/* The sheet as it said it before: each glyph's forced colour after every rule that fills it, and none at its end. */
const INK = [['', 'CanvasText'], [':where(a[href] *)', 'LinkText'], [':where(button *)', 'ButtonText'], [':where(:disabled *)', 'GrayText']];
const afterEach = (css, glyphs) => css.replace(/ *@media \(forced-colors: active\) \{\n(?: *[^\n]*\{ background: [^\n]*\}\n)+ *\}\n/g, '').replace(/^( *)([^\s@{][^{\n]*) \{\n([^}]*)\}\n/gm, (all, _, sel, body) => {
  const fill = /^\s*background: ([^;]*);/m.exec(body), own = fill && (/^var\(--[\w-]+__[\w-]+, (.*)\)$/.exec(fill[1]) || [0, fill[1]])[1];
  return fill && !/^(unset|none|transparent)$/.test(own) && glyphs.some((g) => sel.endsWith(`[data-part="${g}"]`)) ? `${all}@media (forced-colors: active) {\n${INK.map(([w, x]) => `${sel}${w} { background: ${x}; }`).join('\n')}\n}\n` : all; });
const inks = (css) => count(css, /background: CanvasText;/g);
{ const tones = [['warm', 'C/warm'], ['cold', 'C/cold']];
  // a mark at every combination, a word only one kind draws, each filled by tone, by state and by both
  const c = { component: 'Logo', folder: 'logo', props, anatomy: { root: box, mark: { ...cut(8), order: 0, background: 'C/ink' } },
    variants: [{ when: { size: 'l' }, add: { word: { ...cut(4), order: 1, background: 'C/word' } } }, ...tones.map(([tone, x]) => ({ when: { tone }, set: { 'mark.background': x } })), ...tones.map(([tone, x]) => ({ when: { size: 'l', tone }, set: { 'word.background': `${x}-word` } })),
      { when: { state: 'hover' }, set: { 'mark.background': 'C/hover' } }, { when: { selected: true }, set: { 'mark.background': 'C/on' } }] };
  const css = toCss(c, 'logo', { naming }), r = sheetsDiffer(c, afterEach(css, ['mark', 'word']), css, { naming });
  ok('a glyph\'s forced colour is said once for the part, however many of its looks fill it', inks(css) === 2 && inks(afterEach(css, ['mark', 'word'])) > 6 && sheetRules(css).filter((x) => /CanvasText/.test(x.d.background)).every((x) => !/:where/.test(x.sel)), css);
  ok('…and every look draws as it did with it after each fill', r.lines.length === 0, r.lines.join('\n'));
  ok('…which the judge would tell, were it left out', sheetsDiffer(c, css, css.replaceAll('background: CanvasText;', ''), { naming }).lines.length > 0); }
// a look with no fill keeps none in forced colours, and one filled again after it is coloured again, in any two states at once
for (const none of ['selected', 'tone', 'state', 'disabled']) {
  const when = { selected: { selected: true }, tone: { tone: 'warm' }, state: { state: 'press' }, disabled: { disabled: true } }[none];
  const c = { component: 'Logo', folder: 'logo', props, anatomy: { root: box, mark: { ...cut(8), order: 0, background: 'C/ink' } },
    variants: [{ when, set: { 'mark.background': null } }, { when: { size: 'l' }, set: { 'mark.background': 'C/large' } }, { when: { ...when, size: 'l' }, set: { 'mark.background': 'C/again' } }, { when: { state: 'hover' }, set: { 'mark.background': 'C/hover' } }, { when: { state: 'focus', ...(none !== 'state' && when) }, set: { 'mark.background': 'C/focus' } }] };
  const css = toCss(c, 'logo', { naming }), old = afterEach(css, ['mark']), r = sheetsDiffer(c, old, css, { naming }), bare = css.replace(/ *@media[^\n]*\n *ds-logo[^\n]*\{ background: (unset|none|transparent); \}\n *\}\n/g, '');
  ok(`a glyph with no fill at one ${none} is not painted there in forced colours, and is wherever a fill comes back`, r.lines.length === 0 && bare !== css && sheetsDiffer(c, old, bare, { naming }).lines.length > 0, `${r.lines.join('\n')}\n${css}`);
}
// a glyph the design leaves with no fill somewhere no rule says so is never painted there: its colour stays with its fills
{ const c = { component: 'Logo', folder: 'logo', props, anatomy: { root: box, mark: { ...cut(8), order: 0 } }, variants: [{ when: { tone: 'warm' }, set: { 'mark.background': 'C/warm' } }] };
  const css = toCss(c, 'logo', { naming });
  ok('a glyph drawn with no fill, and filled by one look, has its forced colour at that look alone', inks(css) === 1 && sheetRules(css).filter((x) => x.d.background === 'CanvasText').every((x) => /warm/.test(x.sel)), css); }

// ── the hooks a middle component hands on, one rule an instance ──
{ const inner = { component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { ...box, background: 'C/dot' } } };
  const middle = { component: 'Row', folder: 'row', props: {}, anatomy: { root: box, dot: { kind: 'instance', component: 'Dot', parent: 'root', order: 0 } } };
  const page = { component: 'Page', folder: 'page', props: {}, anatomy: { root: box, row: { kind: 'instance', component: 'Row', parent: 'root', order: 0 }, 'row/dot': { kind: 'instance', component: 'Dot', parent: 'row', order: 0, background: 'C/page', opacity: 0.5, width: 9 } } };
  const library = { Dot: inner, Row: middle, Page: page }, css = toCss(middle, 'row', { naming, library }), on = sheetRules(css).filter((r) => Object.keys(r.raw || {}).some((k) => k.startsWith('--ds-dot__') && /^var\(--ds-row__/.test(r.raw[k])));
  ok('the hooks one placed instance is handed on stand in one rule', on.length === 1 && Object.keys(on[0].raw).length > 1, css); }

// ── a set of more combinations than are listed: the contract says the ones it draws, and the sheet promises no other ──
{ const names = 'ABCDEF'.split(''), spec = { name: 'Wide', id: '4:1', props: { ...Object.fromEntries(names.map((k) => [k, ['1', '2', '3', '4']])), State: ['Rest', 'Hover', 'Press'], Disabled: ['False', 'True'] }, variants: [] };
  const draw = (at) => { const x = { A: 1, B: 1, C: 1, D: 1, E: 1, F: 1, State: 'Rest', Disabled: 'False', ...at };
    spec.variants.push({ name: Object.entries(x).map(([k, v]) => `${k}=${v}`).join(', '), type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', fills: [`F/${x.A}-${x.B}-${x.State}-${x.Disabled}`], radius: x.C === 2 ? 8 : 0, children: [] }); };
  for (const A of [1, 2, 3, 4]) for (const B of [1, 2]) for (const [State, Disabled] of [['Rest', 'False'], ['Hover', 'False'], ['Press', 'False'], ['Rest', 'True']]) draw({ A, B, State, Disabled });
  draw({ C: 2 });
  const { derive } = createRequire(import.meta.url)('./derive.cjs'), c = { ...derive(spec), folder: 'wide' }, drawn = drawnIn(c), all = drawnGrid(c, Object.entries(c.props).map(([k, p]) => [k, p.type === 'boolean' ? [false, true] : p.values]));
  ok('a contract of over 4,096 combinations says the ones drawn, in few entries, and no other is read as drawn', c.invalid === null && all.length === 33 && c.drawn.length < 6 && drawn({ a: '4', b: '2', state: 'press' }) && !drawn({ a: '4', b: '3' }) && !drawn({ state: 'hover', disabled: true }), JSON.stringify(c.drawn));
  const rules = rulesOf(c, () => null).rules, css = toCss(c, 'wide', { naming }), possible = chosenBy(c).reduce((ms, [k, vs]) => ms.flatMap((m) => vs.map((v) => ({ ...m, [k]: v }))), [{}]);
  ok('…each of them is rebuilt by its sheet, and no rule is written for one nobody drew', selfCheck(c, rules, () => null).length === 0 && rules.every((r) => drawn(r.when)), rules.filter((r) => !drawn(r.when)).map((r) => JSON.stringify(r.when)).join('\n'));
  ok('…the sheet says how many it draws of how many there are', css.includes(`Drawn by the design: ${combinations(c).length} of the ${possible.length} combinations`) && combinations(c).length < possible.length, css.slice(0, 900));
  ok('…one nobody drew keeps a look, the base\'s or a rule\'s that holds there, never none', possible.every((m) => { const at = rulesAt(rules, { ...variantDefaults(c), ...m }).filter((r) => r.parts.root && r.parts.root.has('background')); return at.length > 0 && !/^(unset|none)$/.test(at.at(-1).parts.root.get('background').v); }));
  ok('…and a control drawn disabled at rest alone is not drawn hovered or pressed', sheetRules(css).filter((r) => /:hover|:active/.test(r.sel) && r.d.background).every((r) => /:not\([^{]*disabled/.test(r.sel)) && sheetRules(css).some((r) => /:active/.test(r.sel)), css);
  const refused = (f) => { try { f(); return false; } catch (e) { return e.code === 'DRAWN_UNKNOWN' && /Wide/.test(e.message); } }, unsaid = { ...c, drawn: undefined };
  ok('one that says neither which are drawn nor which are not has no sheet: refused by name, never read as all or none', refused(() => toCss(unsaid, 'wide', { naming })) && refused(() => drawnIn(unsaid)) && !drawnKnown(unsaid) && drawnKnown(c) && drawnKnown({ ...c, invalid: undefined, drawn: undefined }));
  const more = (when) => css.replace(/\}\s*$/, `  ds-wide:where(${when}) { gap: 99px; }\n}\n`), says = (when) => sheetsDiffer(c, css, more(when), { naming });
  ok('two sheets are judged at what is drawn, and let go where nobody drew', says('[a="4"][b="2"]').lines.length > 0 && says('[a="4"][b="3"]').lines.length === 0 && says('[a="4"][b="3"]').excused.length > 0);
  // the readers that say the contract another way carry it with them
  const only = { ...c, props: { ...c.props, tag: { type: 'boolean', default: false, only: 'code' } }, drawn: [{ a: ['1'], tag: [false] }, { a: ['2'], tag: [true] }] };
  ok('a prop only code has is read at its default there, as in the list of those not drawn', JSON.stringify(figmaSide(only).drawn) === '[{"a":["1"]}]', JSON.stringify(figmaSide(only).drawn));
  const ring = { component: 'Ring', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'] }, shown: { type: 'boolean', default: false } }, anatomy: { root: box }, variants: [{ when: { state: 'focus', shown: true }, set: { 'root.background': 'C/ring' } }], invalid: null, drawn: [{ state: ['focus'], shown: [true] }, { shown: [false] }] };
  const folded = foldStates(ring, { stateFolds: [{ prop: 'shown', on: true, state: 'focus', value: 'focus-visible' }] });
  ok('a state folded in two is drawn at each half where its side was', JSON.stringify(folded.contract.drawn) === '[{"state":["focus-visible"]},{"state":["rest","focus"]}]', folded.left || JSON.stringify(folded.contract.drawn));
  // Figma's reading taken as the official contract, both too wide to list: its drawn ones are taken, and what a code-only prop rules out beside them stays
  const official = { ...c, props: { ...c.props, busy: { type: 'boolean', default: false, only: 'code' } }, drawn: c.drawn.slice(1), invalid: [{ busy: true, state: 'press' }, { busy: false, a: '4', b: '3' }] }, took = takeFrom(official, c), clash = takeFrom({ ...official, invalid: [{ busy: false, a: '4', b: '2' }] }, c);
  ok('Figma\'s reading of one is taken with the ones it draws, what a code-only prop rules out kept beside them, and one it now draws said', took.conflicts.length === 0 && JSON.stringify([took.contract.drawn, took.contract.invalid]) === JSON.stringify([c.drawn, [{ busy: true, state: 'press' }]]) && clash.conflicts.length === 1, JSON.stringify([took.conflicts, took.contract.invalid, clash.conflicts]));
  ok('which are drawn is made out once a contract, and again where its list is another', drawnIn(c) === drawnIn(c) && drawnIn({ ...c }) !== drawnIn(c) && (() => { const x = { ...c }, was = drawnIn(x); x.drawn = [{ a: ['1'] }]; return drawnIn(x) !== was && !drawnIn(x)({ a: '4' }); })()); }

// ── a set whose hover and press are drawn at different kinds: each rule names the kinds it can meet, and no other ──
/* `count` variants of 6,144 combinations, scattered, so no two kinds merge by design: each filled by `fill`. */
const scattered = (count, fill) => {
  const names = 'ABCDE'.split(''), spec = { name: 'Wide', id: '4:1', props: { ...Object.fromEntries(names.map((k) => [k, ['1', '2', '3', '4']])), F: ['1', '2'], State: ['Rest', 'Hover', 'Press'] }, variants: [] }, seen = new Set();
  const put = (at) => { const name = Object.entries(at).map(([k, v]) => `${k}=${v}`).join(', '); if (seen.has(name)) return; seen.add(name); spec.variants.push({ name, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', fills: [`F/${fill(at)}`], radius: 0, children: [] }); };
  let r = 1; const pick = (vs) => { r = (r * 1103515245 + 12345) & 0x7fffffff; return vs[Math.floor((r / 0x80000000) * vs.length)]; };
  put(Object.fromEntries(Object.entries(spec.props).map(([k, vs]) => [k, vs[0]])));
  while (seen.size < count) put(Object.fromEntries(Object.entries(spec.props).map(([k, vs]) => [k, pick(vs)])));
  return { ...createRequire(import.meta.url)('./derive.cjs').derive(spec), folder: 'wide' };
};
for (const [what, fill] of [['one of its props and the state', (at) => `${at.A}-${at.State}`], ['every one of them', (at) => Object.values(at).join('-')]]) {
  const size = (count) => { const c = scattered(count, fill); return [toCss(c, 'wide', { naming }).length, toCss({ ...c, invalid: undefined, drawn: undefined }, 'wide', { naming }).length]; };
  const [[small], [large, bare]] = [size(256), size(512)];
  // (512 variants had 12 and 23 MB)
  ok(`a sheet of 512 scattered variants filled by ${what} is under twice what it is with no kind named, and grows as the variants do`, large < 2 * bare && large < 2.5 * small, `${small} at 256, ${large} at 512, ${bare} with none`);
}
{ const state = { type: 'enum', values: ['rest', 'hover', 'press'], default: 'rest', role: 'interaction', pointer: ['hover', 'press'] }, size = { type: 'enum', values: ['s', 'm', 'l'], default: 's' }, tone = { type: 'enum', values: ['a', 'b'], default: 'a' };
  // (hover drawn at every kind but a large one of tone b; a press at small ones alone; disabled at rest alone)
  const listed = { component: 'Tab', folder: 'tab', props: { size, tone, disabled: props.disabled, state }, anatomy: { root: { ...box, background: 'C/rest' } },
    variants: [{ when: { state: 'hover' }, set: { 'root.background': 'C/hover' } }, { when: { state: 'press' }, set: { 'root.background': 'C/press' } }, { when: { size: 'm', state: 'hover' }, set: { 'root.radius': 4 } }, { when: { size: 's', state: 'hover' }, set: { 'root.radius': 8 } }],
    invalid: [{ size: 'm', state: 'press' }, { size: 'l', state: 'press' }, { size: 'l', tone: 'b', state: 'hover' }, ...['hover', 'press'].map((s) => ({ disabled: true, state: s }))] };
  const axes = Object.keys(listed.props).map((k) => [k, valuesOf(listed, k)]), said = { ...listed, invalid: null, drawn: fewest(drawnGrid(listed, axes), axes) }, css = toCss(listed, 'tab', { naming });
  const off = /:not\(:is\(\[(?:data-)?disabled\][^)]*\)[^)]*\)[^)]*\)\)/g, hovers = (size) => sheetRules(css).map((r) => r.sel.replace(off, '')).filter((s) => s.includes(':where(:hover') && (size ? s.startsWith(`ds-tab:where(${size})`) : s.startsWith('ds-tab:where(:hover')));
  ok('a hover at a kind with no press holds while pressed, one at a kind with both gives way, and one at any kind names those with none', hovers('[data-size="m"]').join() === 'ds-tab:where([data-size="m"]):where(:hover)' && hovers(null).some((s) => /:not\(:active:not\(:where\(/.test(s) && /size="m"/.test(s) && /size="l"/.test(s) && !/size="s"/.test(s)), JSON.stringify([hovers('[data-size="m"]'), hovers(null)], null, 1));
  ok('one contract said by the combinations not drawn and by the drawn has one sheet, but for which it is said by', toCss(said, 'tab', { naming }) === css, toCss(said, 'tab', { naming }));
  const split = { ...listed, invalid: size.values.map((x) => ({ disabled: true, state: 'hover', size: x })) };
  ok('a combination no one entry rules out is drawn nowhere where all of them together do', !drawnSomewhere(split, { disabled: true, state: 'hover' }) && drawnSomewhere(split, { state: 'hover' }) && drawnIn(split)({ disabled: true, state: 'hover' })); }
passed();
