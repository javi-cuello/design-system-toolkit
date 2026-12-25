#!/usr/bin/env node
// node tools/component-contract/test-clashes-written.mjs: rules of clashes.json the generator once broke, each asked of what
// to-code and to-markup write for a small contract, by the clash's id; and a layer set inside a placed component, which React
// and a snippet cannot draw there and so must name. Each was red before its rule was kept.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { toCss, HOUSE, BASE } from './to-code.mjs';
import { toReact, toSnippet, toElement } from './to-markup.mjs';
import * as NAMES from '../shared/code-names.mjs';
import { insetStrokeVars } from '../parity/values.mjs';
import { ok, passed, sheetRules, declaredAt } from './fixtures/to-code-cases.mjs';

const { recordSettings } = createRequire(import.meta.url)('../snapshot/projects.cjs');
const CLASS = { kind: 'class', prefix: 'ds-', part: '__' }, ELEMENT = { kind: 'element', prefix: 'ds-' };
const ROOT = { kind: 'container', layout: { direction: 'row', gap: 4 } };
const made = (settings, more) => recordSettings({ contract: 1, component: 'It', folder: 'it', props: {}, anatomy: { root: ROOT }, variants: [], ...more }, { ...HOUSE, ...settings });
const react = (c, library = {}) => toReact(c, c.folder, { naming: CLASS, library });
const sheet = (c, settings = {}) => toCss(c, c.folder, { naming: CLASS, settings: { ...HOUSE, ...settings } });
const say = (x) => JSON.stringify(x, null, 1);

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

passed();
