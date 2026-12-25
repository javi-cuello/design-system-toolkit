#!/usr/bin/env node
// tools/component-contract/to-code.mjs: what a sheet says once, and that saying it once moves no look (report e4e47068),
// judged by fixtures/sheet-equal.mjs, whose own cases come first. No browser.
import { toCss } from './to-code.mjs';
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
  ok('one said in forced colours alone, or where nothing hovers, is told', !alike([base], [base, '@media (forced-colors: active) { ds-tab { background: x; } }']) && !alike([base, focus], [base, `@media not (hover: hover) { ${focus.replace('c;', 'x;')} }`]));
  const mark = 'ds-tab > [data-part="mark"]', drawnAt = `ds-tab:where([tone="warm"]) > [data-part="mark"] { gap: 1px; }`, r = told([drawnAt], [`${mark} { gap: 1px; }`]);
  ok('a part is judged only where its contract draws it, and what was let go is said', r.lines.length === 0 && r.excused.length === 1 && r.excused[0].path === mark && !alike([`${mark} { gap: 1px; }`], ['ds-tab:where([tone="cold"]) > [data-part="mark"] { gap: 1px; }']), JSON.stringify(r)); }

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
passed();
