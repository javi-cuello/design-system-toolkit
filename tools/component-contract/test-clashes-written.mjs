#!/usr/bin/env node
// node tools/component-contract/test-clashes-written.mjs: rules of clashes.json the generator once broke, each asked of what
// to-code and to-markup write for a small contract, by the clash's id; and a layer set inside a placed component, which React
// and a snippet cannot draw there and so must name. Each was red before its rule was kept.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { toCss, HOUSE, BASE } from './to-code.mjs';
import { toReact, toSnippet, toElement, unsaidOf } from './to-markup.mjs';
import { typesOf } from './ships.mjs';
import { argId, propIds } from './layers.mjs';
import * as NAMES from '../shared/code-names.mjs';
import { insetStrokeVars } from '../parity/values.mjs';
import { ok, passed, sheetRules, declaredAt } from './fixtures/to-code-cases.mjs';
import { CLASS, ELEMENT, ROOT, made, sheet, say, text } from './fixtures/clash-cases.mjs';

const react = (c, library = {}) => toReact(c, c.folder, { naming: CLASS, library });

// re-keys: a list's key is its item's own identity, never its place; what is no list has none
{ const text = (content) => made({}, { props: content === '{label}' ? { label: { type: 'string', default: 'a', figma: 'Label', sets: ['label'] } } : {}, anatomy: { root: ROOT, label: { kind: 'text', parent: 'root', order: 0, content, paragraphSpacing: 8 } } });
  const own = react(text('a\nb')), given = react(text('{label}')), key = (/key=\{(`.*?`)\} data-paragraph/.exec(given) || [])[1];
  const keys = (words) => new Function('list', `return list.map((p, i, all) => ${key});`)(words);
  ok('words the design types in two paragraphs are two siblings, with no list and no key', own.includes('<span data-paragraph="">{"a"}</span><span data-paragraph="">{"b"}</span>') && !/key=|\.map\(/.test(own), own);
  ok('…and a caller\'s are a list, each keyed by its words, so one put before it leaves its key as it was, and two alike have two keys',
    !!key && keys(['a', 'b'])[0] === keys(['new', 'a', 'b'])[1] && keys(['a', 'b'])[1] === keys(['new', 'a', 'b'])[2] && new Set(keys(['a', 'a', '', '', 'a 1'])).size === 5, given); }

// name-component: a component named as something its own file reads (JavaScript's Boolean, React's ReactNode, the file's Own)
{ const bad = [...NAMES.FILE_BOUND || ['Boolean', 'ReactNode']].flatMap((name) => {
    const it = made({}, { component: name, folder: name.toLowerCase() });
    const holder = made({}, { component: 'Holder', folder: 'holder', anatomy: { root: ROOT, one: { kind: 'instance', parent: 'root', order: 0, component: name } } });
    const own = react(it), held = react(holder, { [name]: it, Holder: holder });
    return own.includes(`export function ${name}Component(`) && own.includes(`its name in code: ${name}Component`) && !new RegExp(`export (function|type) ${name}\\b`).test(own)
      && held.includes(`import { ${name}Component } from '../${it.folder}/`) && held.includes(`<${name}Component className="ds-holder__one"`) ? [] : [own, held]; });
  ok('a component named as something its file reads for itself is exported under a name of its own, said, and placed by it', !bad.length, bad.join('\n'));
  const plain = react(made({}, { component: 'Link' }));
  ok('…and any other keeps its name', plain.includes('export function Link(') && !plain.includes('its name in code'), plain); }

// ua-controls: every element the HTML Standard draws as a form control (an `appearance` in html-rendering.json)
{ const { elements } = JSON.parse(fs.readFileSync(new URL('./html-rendering.json', import.meta.url), 'utf8')), controls = Object.keys(elements).filter((el) => elements[el].includes('appearance') && /^[a-z]+$/.test(el));
  const bad = controls.flatMap((el) => { const s = { elements: { It: el } }, base = sheetRules(BASE).filter((r) => r.sel === el || r.sel.startsWith(`${el}:`)), d = Object.assign({}, ...base.map((r) => r.d), declaredAt(sheet(made(s), s), '.ds-it'));
    const left = ['appearance', 'font', 'color', 'background', 'border', 'padding'].filter((p) => !d[p] && !Object.keys(d).some((q) => q.startsWith(`${p}-`)));
    return left.length ? [`${el}: ${left.join(', ')}`] : []; });
  ok('each native control gives up the browser\'s font and colours as well as its box, so what the design states is all it shows', ['button', 'select', 'textarea', 'input'].every((x) => controls.includes(x)) && !bad.length, bad.join('\n')); }

// dr-rtl: a side the design draws once is the start's or the end's, whichever way the text runs
{ const box = (more) => ({ kind: 'container', parent: 'root', order: 0, width: 10, height: 10, ...more }), of = (more) => { const css = sheet(made({}, { anatomy: { root: ROOT, box: box(more) } })); return { css, d: declaredAt(css, '.ds-it > .ds-it__box') }; };
  const corners = of({ radius: [8, 0, 0, 4] }).d, alike = of({ radius: [8, 8, 0, 0] }).d;
  ok('corners that differ at start and end are each written by the logical longhand, and those alike as they were',
    corners['border-start-start-radius'] === '8px' && corners['border-start-end-radius'] === '0' && corners['border-end-end-radius'] === '0' && corners['border-end-start-radius'] === '4px' && !corners['border-radius'] && alike['border-radius'] === '8px 8px 0 0', say([corners, alike]));
  // (and through a holder's hook: a segmented control's end, square at its start)
  const part = (more) => ({ contract: 1, props: {}, variants: [], ...more }), seg = (own) => part({ component: 'Seg', folder: 'seg', anatomy: { root: { kind: 'container' }, face: { kind: 'container', parent: 'root', ...own } } });
  const holder = (component, radius) => part({ component, folder: component.toLowerCase(), anatomy: { root: { kind: 'container' }, end: { kind: 'instance', parent: 'root', component: 'Seg', with: {} }, 'end/face': { kind: 'container', parent: 'end', radius } } });
  const placed = (own, ...holders) => { const L = Object.fromEntries([seg(own), ...holders].map((c) => [c.component, c])), at = (c, sel) => Object.assign({}, ...sheetRules(toCss(L[c], L[c].folder, { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: L })).filter((x) => x.sel === sel).map((x) => x.raw)); return { face: at('Seg', '.ds-seg > .ds-seg__face'), ends: holders.map((h) => at(h.component, `.ds-${h.folder} > .ds-${h.folder}__end`)) }; };
  const two = placed({ radius: 8 }, holder('Ends', [4, 16, 16, 4]), holder('Pill', 20)), bare = placed({}, holder('Ends', [4, 16, 16, 4]), holder('Pill', 20)), even = placed({ radius: 8 }, holder('Pill', 20)), uneven = placed({ radius: [8, 0, 0, 8] }, holder('Pill', 20));
  const hook = '--ds-seg__face__border', whole = (own) => `var(${hook}-radius, ${own})`;
  ok('…and those a holder sets inside what it places too, each on a hook of its own, which gives way to the whole radius another holder sets',
    /, 4px\)+$/.test(two.ends[0][`${hook}-start-start-radius`]) && /, 16px\)+$/.test(two.ends[0][`${hook}-start-end-radius`]) && !two.ends[0][`${hook}-radius`] && !!two.ends[1][`${hook}-radius`] && !two.ends[1][`${hook}-start-start-radius`]
      && two.face['border-start-start-radius'] === `var(${hook}-start-start-radius, ${whole('8px')})` && !two.face['border-radius'] && bare.face['border-end-end-radius'] === `var(${hook}-end-end-radius, ${whole('revert-layer')})` && !bare.face['border-radius']
      && even.face['border-radius'] === whole('8px') && uneven.face['border-start-end-radius'] === whole('0') && !uneven.face['border-radius'], say([two, bare, even, uneven]));
  const SIGN = 'var(--inline-sign, 1)', side = (align) => of({ border: { color: 'b/c', width: [0, 0, 0, 2], align } }), inner = of({ shadow: { layers: [{ type: 'INNER_SHADOW', x: 3, y: 0, blur: 0, spread: 0, color: '#ff0000' }] } }), drop = of({ shadow: { layers: [{ type: 'DROP_SHADOW', x: 3, y: 2, blur: 0, spread: 0, color: '#ff0000' }] } });
  ok('a stroke on one side, and an inner shadow, are drawn at the box\'s own start by the sign the sheet sets once by direction',
    side('inside').d['box-shadow'].startsWith(`inset calc(2px * ${SIGN}) 0 0 0 `) && side('outside').d['box-shadow'].startsWith(`calc(-1 * 2px * ${SIGN}) 0 0 0 `) && inner.d['box-shadow'].startsWith(`inset calc(3px * ${SIGN}) 0 `)
    && [side('inside'), side('outside'), inner].every(({ css }) => css.split(':dir(rtl) { --inline-sign: -1; }').length === 2), say([side('inside').d, side('outside').d, inner.d]));
  const bound = (align) => insetStrokeVars(of({ border: { color: 'b/c', width: [0, 'w/two', 0, 0], align } }).d['box-shadow'], { outside: align === 'outside' });
  ok('…its width read back as the token it is bound to, never the sign', ['inside', 'outside'].every((x) => say(bound(x)) === say({ width: ['--w-two'], colour: ['--b-c'] })), say([bound('inside'), bound('outside')]));
  ok('…and a drop shadow falls as drawn, from one light in both directions', drop.d['box-shadow'].startsWith('3px 2px ') && !drop.css.includes('--inline-sign'), say(drop.d)); }

// report 338d5d93: a layer set inside a placed component that draws it only at other props, or never
{ const label = { kind: 'text', parent: 'root', order: 0, content: 'Go' }, word = { kind: 'text', parent: 'one', order: 1, content: 'More' };
  const it = made({}, { props: { kind: { type: 'enum', values: ['plain', 'inline'], default: 'plain', figmaValues: ['Plain', 'Inline'], figma: 'Kind' } }, anatomy: { root: ROOT, label }, variants: [{ when: { kind: 'inline' }, add: { word: { ...word, parent: 'root' } } }] });
  const holder = (Kind, id) => made({}, { component: 'Holder', folder: 'holder', anatomy: { root: ROOT, one: { kind: 'instance', parent: 'root', order: 0, component: 'It', with: { Kind } }, 'one/label': { ...label, parent: 'one' }, [`one/${id}`]: word } });
  const to = (f, c, naming) => f(c, 'holder', { naming, library: { It: it, Holder: c } }), says = (c) => [to(toReact, c, CLASS), to(toSnippet, c, ELEMENT)].map((x) => /: drawn here inside One, which has no prop for it/.test(x));
  ok('a layer set inside a placed component, which draws it only at other props, is named as one React and a snippet leave out', says(holder('Plain', 'word')).every(Boolean), say(says(holder('Plain', 'word'))));
  ok('…as is one it never draws, the web component drawing both', says(holder('Plain', 'extra')).every(Boolean) && ['word', 'extra'].every((id) => /add: \[\{ at: 1, node: h\("span"/.test(to(toElement, holder('Plain', id), ELEMENT))), to(toElement, holder('Plain', 'word'), ELEMENT));
  ok('…and one drawn at the props it is placed at is not', !says(holder('Inline', 'word')).some(Boolean), say(says(holder('Inline', 'word')))); }

const all = (c, library = {}) => ({ react: react(c, library), element: toElement(c, c.folder, { naming: ELEMENT, library }), kirby: toSnippet(c, c.folder, { naming: ELEMENT, library }) });
// (each React file as TypeScript takes it, where TypeScript is here)
const untyped = (library) => { const said = typesOf({ G: { markup: { toReact: (c) => react(c, library) } }, library, settingsOf: () => HOUSE, where: null });
  return typeof said === 'string' ? [] : Object.entries(said).flatMap(([f, es]) => es.filter((x) => !/TS2307/.test(x)).map((x) => `${f}: ${x}`)); };

// name-identifier: a name that is no identifier is a quoted key, and a letter of any script is a letter
{ const it = made({}, { props: { '2ndIcon': { type: 'boolean', default: true, figma: '2nd icon' }, größe: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Größe', figmaValues: ['A', 'B'] } }, variants: [{ when: { '2ndIcon': false }, set: { 'root.opacity': 0.5 } }, { when: { größe: 'b' }, set: { 'root.opacity': 0.6 } }] });
  const holder = made({}, { component: 'Holder', folder: 'holder', anatomy: { root: ROOT, one: { kind: 'instance', parent: 'root', order: 0, component: 'It', with: { '2nd icon': 'False', Größe: 'B' } } } });
  const L = { It: it, Holder: holder }, w = all(it, L), h = all(holder, L), css = sheet(it), wrong = untyped(L);
  ok('a property whose name starts with a digit, or is in another script, is a prop under that very name, quoted where no identifier, and nothing is said of it',
    !unsaidOf(it, L).some((u) => u.kind === 'unusable-name') && w.react.includes('"2ndIcon"?: boolean;') && ['react', 'element'].every((k) => w[k].includes('{ "2ndIcon": $2ndIcon = true, größe = "a", ')) && w.kirby.includes('$_2ndIcon = $_2ndIcon ?? true;') && w.kirby.includes("$größe = $größe ?? 'a';"), say(w));
  ok('…its attribute one a selector can name, the same in the sheet and the markup', ['[data-2nd-icon="false"]', '[data-größe="b"]'].every((x) => css.includes(x)) && w.react.includes(' data-2nd-icon={String($2ndIcon)} data-größe={größe}') && w.element.includes('"data-2nd-icon": String($2ndIcon), größe: größe') && w.kirby.includes(' data-2nd-icon="') && w.kirby.includes(' größe="'), say([css, w]));
  ok('…and whoever places it gives it by that name, in a file TypeScript takes', h.react.includes('{...{ "2ndIcon": false }} größe="b"') && h.element.includes('{ "2ndIcon": false, größe: "b" }') && h.kirby.includes("['_2ndIcon' => false, 'größe' => 'b'") && !wrong.length, say([h, wrong])); }

// name-children: words named Children are React's own children; a Label stays label; a field's placeholder is no content
{ const named = (figma, key) => made({ elements: { It: 'button' } }, { props: { [key]: { type: 'string', default: 'Go', figma, sets: ['label'] } }, anatomy: { root: ROOT, label: text(`{${key}}`) } });
  const kids = react(named('Children', 'children')), label = react(named('Label', 'label'));
  const field = react(made({ textEntry: { placeholder: 'Children', value: 'Value' } }, { props: { children: { type: 'string', default: 'Find', figma: 'Children', sets: ['ph'] }, value: { type: 'string', figma: 'Value', sets: ['value'] }, filled: { type: 'boolean', default: false, axis: true, figma: 'Filled' } }, anatomy: { root: ROOT, ph: text('{children}') }, variants: [{ when: { filled: true }, remove: ['ph'], add: { value: text('{value}') } }] }));
  ok('a text property named Children is children, which nesting fills', kids.includes('children?: string;') && kids.includes('>{children}</span>') && !kids.includes('childrenOption'), kids);
  ok('…a Label keeps its name, and a field\'s placeholder named so gives way, an input having no children', label.includes('label?: string;') && !/\bchildren\b/.test(label) && field.includes('placeholder={childrenOption}'), [label, field].join('\n')); }

// re-children-empty: words a prop gives, given none, leave no box, which would take its frame's gap; "0" is words
{ const it = made({}, { props: { label: { type: 'string', default: 'Go', figma: 'Label', sets: ['label'] }, badge: { type: 'boolean', default: true, figma: 'Badge', shows: ['label'] } }, anatomy: { root: ROOT, label: text('{label}', { visible: '{badge}' }), own: text('Fixed', { order: 1 }) } });
  const w = all(it), at = /\{(label != null[^\n]*) && \(\n\s*<span className="ds-it__label">/.exec(w.react), drawn = at && ((label) => new Function('label', 'badge', `return !!(${at[1]});`)(label, true));
  ok('a text whose words its caller gives is drawn whole or not at all: none for undefined, null or "", there for "0"', !!drawn && [undefined, null, ''].every((x) => !drawn(x)) && ['0', 'a'].every(drawn)
    && w.element.includes('(label != null && label !== "") && h("span", { "data-part": "label" }') && /<\?php if \(\(string\) \$label !== ''\): \?>\s*<span data-part="label">/.test(w.kirby), say(w));
  const bare = all(made({}, { props: { label: { type: 'string', figma: 'Label', sets: ['label'] } }, anatomy: { root: ROOT, label: text('{label}') } }));
  ok('…while one whose own words were not recorded keeps its box', /\n {6}<span className="ds-it__label">/.test(bare.react), bare.react);
  ok('…and words of the design\'s own are drawn under no condition', /\n {6}<span className="ds-it__own">/.test(w.react), w.react); }

// ua-outline: a focus the design does not draw is the browser's own, which an outline written for a stroke would hide
{ const S = { elements: { It: 'button' } }, state = { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const of = (settings, border, more = {}) => sheet(made(settings, { anatomy: { root: { ...ROOT, ...(border && { border: { color: 'C/line', width: 2, align: border } }) } }, ...more }), settings);
  const rolled = (css) => sheetRules(css).filter((r) => r.sel === '.ds-it:where(:focus-visible)' && r.d.outline === 'revert' && r.d['outline-offset'] === 'revert').length, aligns = ['inside', 'center', 'outside'];
  ok('a control with a stroke and no focus drawn gives its outline up to the browser\'s ring while focused, after every rule that sets one',
    aligns.every((x) => { const css = of(S, x), rules = sheetRules(css); return rolled(css) === 1 && rules.findLastIndex((r) => r.d.outline) === rules.findIndex((r) => r.d.outline === 'revert'); }), aligns.map((x) => of(S, x)).join('\n'));
  const drawn = of(S, 'outside', { props: { state }, variants: [{ when: { state: 'focus' }, set: { 'root.border': { color: 'C/focus', width: 2, align: 'outside' } } }] });
  const box = of({ componentKinds: { It: { kind: 'checkbox', part: null, name: null, states: [] } } }, 'outside'), last = sheetRules(box).filter((r) => r.d.outline).at(-1);
  ok('…and a label round its unseen input shows the ring for it, over its own stroke', last.sel === '.ds-it:where(:has(> input:focus-visible))' && last.d.outline === 'auto', box);
  const lists = (settings, more) => Object.values(all(made(settings, more))).every((x) => /its focus: the design draws none/.test(x));
  ok('…and its undrawn focus is listed in each file it is written to, one drawn or a box\'s not', lists(S, {}) && !lists({}, {}) && !lists(S, { props: { state }, variants: [{ when: { state: 'focus' }, set: { 'root.background': 'C/a' } }] }));
  ok('…not one whose focus is drawn, one with no stroke, nor a box that takes no focus; and no sheet takes the ring away', !rolled(drawn) && !rolled(of(S, null)) && !rolled(of({}, 'outside')) && [drawn, ...aligns.map((x) => of(S, x)), of(S, null)].every((css) => sheetRules(css).every((r) => !/^(0|none)\b/.test(r.d.outline || ''))), drawn); }

// (a box the kind makes a stop, a feed's article, or a script moves to, an option: its stroke hid the ring as a control's did)
for (const [what, S, stop] of [['a feed\'s article', { componentKinds: { It: { kind: 'feed', part: 'article', name: null, states: [] } } }, '0'], ['an option', { elements: { It: 'option' } }, '-1']]) {
  const it = made(S, { anatomy: { root: { ...ROOT, border: { color: 'C/line', width: 2, align: 'outside' } } } }), css = sheet(it, S), w = all(it);
  ok(`${what} takes focus with no element of its own for it: its stroke is given up to the browser's ring, and its undrawn focus is listed`, new RegExp(`tabindex="(' \\. esc\\(')?${stop}['"]`).test(w.kirby) && sheetRules(css).some((r) => /:where\(:focus-visible\)$/.test(r.sel) && r.d.outline === 'revert') && Object.values(w).every((x) => /its focus: the design draws none/.test(x)), css + w.kirby); }

// (a focus drawn in some combinations alone let the stroke hide the browser's ring in every other)
{ const S = { elements: { It: 'button' } }, props = { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' }, link: { type: 'boolean', default: false, figma: 'Link' } };
  const it = made(S, { props, anatomy: { root: { ...ROOT, border: { color: 'C/line', width: 2, align: 'outside' } } }, variants: [{ when: { state: 'focus', link: true }, set: { 'root.border': { color: 'C/focus', width: 2, align: 'outside' } } }] });
  const back = sheetRules(sheet(it, S)).filter((r) => r.d.outline === 'revert').map((r) => r.sel);
  ok('a control whose focus is drawn in one combination keeps the browser\'s ring in every other, and says which', back.join() === '.ds-it:where(:not(:where([data-link]:not([data-link="false"])))):where(:focus-visible)'
    && Object.values(all(it)).every((x) => /its focus: the design draws it only where link is true, so elsewhere the browser's own ring shows/.test(x)), back.join(' | ')); }

// (HTML's interactive content was taken for what takes focus: a label's stroke gave way to a ring no browser draws on it, and
// its file said one showed; what takes focus is the Standard's own list, html-content.json `focusable`)
{ const at = (el) => { const S = { elements: { It: el } }, it = made(S, { anatomy: { root: { ...ROOT, border: { color: 'C/line', width: 2, align: 'outside' } } } }); return { css: sheetRules(sheet(it, S)).some((r) => r.d.outline === 'revert'), said: Object.values(all(it)).map((x) => /its focus: the design draws none/.test(x)) }; };
  const none = ['label', 'img', 'object', 'details'].map((el) => [el, at(el)]), some = ['a', 'button', 'summary'].map((el) => [el, at(el)]);
  ok('an element that is interactive content and takes no focus, a label or an image, has no ring given up to and none said', none.every(([, x]) => !x.css && !x.said.includes(true)), JSON.stringify(none));
  ok('…and each the Standard names focusable has both', some.every(([, x]) => x.css && !x.said.includes(false)), JSON.stringify(some)); }

// (a focus variant that names a prop no code can use, at its default, which always holds: its drawn ring was given up to the
// browser's everywhere, the sheet asking for an attribute no markup writes; one at another value is never drawn)
{ const S = { elements: { It: 'button' } }, props = { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' }, 'a}b': { type: 'boolean', default: true, figma: 'a}b' } };
  const at = (v) => { const it = made(S, { props, anatomy: { root: { ...ROOT, border: { color: 'C/line', width: 2, align: 'outside' } } }, variants: [{ when: { state: 'focus', 'a}b': v }, set: { 'root.border': { color: 'C/focus', width: 2, align: 'outside' } } }] }), css = sheet(it, S);
    return [sheetRules(css).filter((r) => r.d.outline === 'revert').map((r) => r.sel).join(), /C-focus|c-focus/.test(css), Object.values(all(it)).map((x) => (/its focus: the design draws ([^,]*),/.exec(x) || [])[1] || null)]; };
  ok('a focus drawn where a prop code cannot name is at its default is drawn, and gives nothing up; at another value it is never drawn, so the browser\'s ring stands',
    JSON.stringify([at(true), at(false)]) === JSON.stringify([['', true, [null, null, null]], ['.ds-it:where(:focus-visible)', false, ['none', 'none', 'none']]]), JSON.stringify([at(true), at(false)])); }

// (the condition is asked of the host, which a custom element's control is inside of: asked of the control it never held, and
// the ring the design draws was given up too; and a stroke whoever places a control gives it hid that control's own ring)
{ const S = { elements: { It: 'button' } }, line = (color) => ({ border: { color, width: 2, align: 'outside' } }), props = { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' }, link: { type: 'boolean', default: false, figma: 'Link' } };
  const focus = (when) => [{ when: { state: 'focus', ...when }, set: { 'root.border': { ...line('C/focus').border } } }], of = (more) => made(S, { anatomy: { root: { ...ROOT, ...line('C/line') } }, ...more });
  const card = made({}, { component: 'Card', folder: 'card', anatomy: { root: ROOT, one: { kind: 'instance', parent: 'root', order: 0, component: 'It', ...line('C/over') } } });
  const back = (c, it, naming) => sheetRules(toCss(c, c.folder, { naming, settings: { ...HOUSE, ...S }, library: { It: it, Card: card } })).filter((r) => r.d.outline === 'revert').map((r) => r.sel).join();
  const plain = of({}), some = of({ props, variants: focus({ link: true }) }), every = of({ props, variants: focus({}) }), NOT = ':where(:not(:where([data-link]:not([data-link="false"]))))';
  ok('a custom element whose focus is drawn in one combination asks for it on its host, where the attribute is', back(some, some, ELEMENT) === `ds-it${NOT} > button:where(:focus-visible)`, back(some, some, ELEMENT));
  ok('a placed control given a stroke keeps its ring while focused, by its own focus: none drawn, one drawn in one combination, or drawn in all, which gives nothing up',
    back(card, plain, CLASS) === '.ds-card > .ds-card__one:where(:focus-visible)' && back(card, plain, ELEMENT) === 'ds-card > [data-part="one"] > button:where(:focus-visible)'
    && back(card, some, ELEMENT) === `ds-card > [data-part="one"]${NOT} > button:where(:focus-visible)` && !back(card, every, CLASS), say([plain, some, every].map((x) => back(card, x, ELEMENT)))); }

// (two names alike but for a capital, in any script: the second's number is part of its id, and its argument is that id)
{ const two = (a, b) => { const [x, y] = propIds([{ name: a }, { name: b }]); return [y, argId(y)]; };
  ok('a second property alike but for a capital is the argument its id names, in any script', say([two('Größe', 'größe'), two('Title', 'title')]) === say([['größe_2', 'größe_2'], ['title_2', 'title_2']]), say([two('Größe', 'größe'), two('Title', 'title')])); }

passed();
