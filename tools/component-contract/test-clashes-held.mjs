#!/usr/bin/env node
// node tools/component-contract/test-clashes-held.mjs: rules of clashes.json (what Figma and code cannot both say), each
// asked of what to-code and to-markup write for a small contract: a clash called held there names its case here.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { toCss, HOUSE, BASE } from './to-code.mjs';
import { toReact, toElement, toSnippet } from './to-markup.mjs';
import { uncommented } from './css.mjs';
import { ok, passed, sheetRules, declaredAt } from './fixtures/to-code-cases.mjs';
import { CLASS, ELEMENT, ROOT, made, sheet, say, text } from './fixtures/clash-cases.mjs';

const placed = (id, order, given) => ({ [id]: { kind: 'instance', parent: 'root', order, component: 'It', with: given } });
const written = (c, library = {}) => ({ react: uncommented(toReact(c, c.folder, { naming: CLASS, library })), element: uncommented(toElement(c, c.folder, { naming: ELEMENT, library })), kirby: uncommented(toSnippet(c, c.folder, { naming: ELEMENT, library })) });

// name-innerhtml
{ const words = '<b>&{x}</b>', fixed = '<i>a & {b}</i>', name = 'dangerouslySetInnerHTML';
  const w = written(made({ elements: { It: 'button' } }, { props: { [name]: { type: 'string', default: words, figma: name, sets: ['label'] } }, anatomy: { root: ROOT, label: text(`{${name}}`), fixed: text(fixed, { order: 1 }) } }));
  ok('a property named dangerouslySetInnerHTML is renamed where React keeps the word, and its words are a child, never markup',
    !w.react.includes(`${name}=`) && !new RegExp(`\\b${name}\\b`).test(w.react) && ['react', 'element'].every((k) => w[k].includes(`${name}Option = ${JSON.stringify(words)}`))
    && w.react.includes(`>{${name}Option}</span>`) && new RegExp(`h\\("span", \\{ "data-part": "label" \\},\\s*${name}Option\\)`).test(w.element) && w.kirby.includes(`<?= esc($${name}) ?>`), say(w));
  ok('…and so are words the design types with a tag in them: a string in code, escaped in a snippet',
    w.react.includes(`{${JSON.stringify(fixed)}}`) && w.element.includes(JSON.stringify(fixed)) && w.kirby.includes(`<?= esc('${fixed}') ?>`) && Object.values(w).every((x) => !x.includes(`>${fixed}`)), say(w)); }

// own-undefined
{ const set = { textEntry: { placeholder: 'Placeholder', value: 'Value' } };
  const field = made(set, { props: { value: { type: 'string', figma: 'Value', sets: ['value'] }, placeholder: { type: 'string', figma: 'Placeholder', default: 'Find', sets: ['ph'] }, filled: { type: 'boolean', default: false, axis: true, figma: 'Filled' } },
    anatomy: { root: ROOT, ph: text('{placeholder}') }, variants: [{ when: { filled: true }, remove: ['ph'], add: { value: text('{value}') } }] });
  const holder = made(set, { component: 'Holder', folder: 'holder', anatomy: { root: ROOT, ...placed('none', 0, { Value: '', Filled: 'True' }), ...placed('some', 1, { Value: 'Bo', Filled: 'True' }) } });
  const h = written(holder, { It: field, Holder: holder }), f = written(field);
  ok('a field placed with its text emptied is given "", as one with words is given them, never left out',
    h.react.includes('<It className="ds-holder__none" defaultValue="" />') && h.react.includes('<It className="ds-holder__some" defaultValue="Bo" />')
    && h.element.includes('renderIt, { value: "" }') && h.kirby.includes("['value' => ''"), say(h));
  ok('…and the field takes no value of its own: React\'s is its caller\'s to control, a snippet\'s starts at ""',
    f.react.includes('<input {...rest}') && !/\bvalue=/.test(f.react) && f.kirby.includes("$value = $value ?? '';"), say(f)); }

// ua-margins: every element the HTML Standard gives a margin (html-rendering.json), but one the browser places itself
{ const { elements } = JSON.parse(fs.readFileSync(new URL('./html-rendering.json', import.meta.url), 'utf8'));
  const spaced = Object.entries(elements).filter(([, ps]) => !ps.includes('position')).map(([el, ps]) => [el, ps.filter((p) => p.startsWith('margin'))]).filter(([, ms]) => ms.length);
  const bad = spaced.flatMap(([el, ms]) => { const s = { elements: { It: el } }, d = declaredAt(sheet(made(s), s), '.ds-it');
    return ms.every((m) => d[m] === 'unset') && d.gap === '0.25rem' && Object.keys(d).every((p) => !p.startsWith('margin') || ms.includes(p)) ? [] : [`${el}: ${JSON.stringify(d)}`]; });
  ok('each element the browser gives a margin has it taken back, so the space is the design\'s gap alone', ['p', 'h1', 'ul', 'figure'].every((x) => spaced.some(([el]) => el === x)) && !bad.length, bad.join('\n')); }

// dr-box
{ const rule = sheetRules(BASE).filter((r) => r.d['box-sizing']), size = declaredAt(sheet(made({}, { anatomy: { root: { ...ROOT, width: 120, layout: { ...ROOT.layout, padding: { top: 8, end: 8, bottom: 8, start: 8 } } } } })), '.ds-it');
  ok('every box and what stands before and after it is border-box, so a width is written as Figma has it, padding inside',
    ['*', '*::before', '*::after'].every((s) => rule.some((r) => r.sel === s && !r.at)) && rule.every((r) => r.d['box-sizing'] === 'border-box')
    && size['inline-size'] === '7.5rem' && size.padding === '0.5rem' && !size['box-sizing'], say([rule, size])); }

// re-false-native
{ const set = { elements: { It: 'button' }, disabledAxis: 'Disabled' };
  const it = made(set, { props: { disabled: { type: 'boolean', default: false, axis: true, figma: 'Disabled' } }, anatomy: { root: ROOT, label: text('x') }, variants: [{ when: { disabled: true }, set: { 'root.opacity': 0.5 } }] });
  const holder = made(set, { component: 'Holder', folder: 'holder', anatomy: { root: ROOT, ...placed('off', 0, { Disabled: 'False' }), ...placed('on', 1, { Disabled: 'True' }) } });
  const w = written(it), h = written(holder, { It: it, Holder: holder });
  ok('a native disabled is a real boolean from a boolean prop, present or absent in a snippet, never its word',
    w.react.includes('disabled = false,') && w.react.includes(' disabled={disabled}') && w.element.includes('disabled = false,') && w.element.includes(' disabled: disabled }') && w.kirby.includes("<?= $disabled ? ' disabled' : '' ?>"), say(w));
  ok('…and a component placed with Figma\'s False or True is given false or true, not the text',
    h.react.includes('__off" disabled={false}') && /__on" disabled(?: |=\{true\})/.test(h.react) && h.element.includes('disabled: false') && h.element.includes('disabled: true') && h.kirby.includes("'disabled' => false") && h.kirby.includes("'disabled' => true"), say(h)); }

// dr-truncation
{ const cut = (maxLines) => declaredAt(sheet(made({}, { anatomy: { root: ROOT, label: text('Some words', { maxLines, truncate: true }) } })), '.ds-it > .ds-it__label');
  const one = cut(1), more = [2, 3].map(cut);
  ok('a text cut at one line hides its overflow behind an ellipsis, on one line', one.overflow === 'hidden' && one['text-overflow'] === 'ellipsis' && one['white-space'] === 'nowrap' && !one['-webkit-line-clamp'], say(one));
  ok('…and one cut at more is clamped at the maximum the design records, in the box the clamp needs',
    more.every((d, i) => d['-webkit-line-clamp'] === String(i + 2) && d.display === '-webkit-box' && d['-webkit-box-orient'] === 'vertical' && d.overflow === 'hidden'), say(more)); }

// dr-stroke-align: a stroke outside its box or across its edge is an outline (code-standard rule 63), and a focus ring never takes its place
// covers to-code: stroke-outside stroke-center state-focus
{ const state = { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const ring = { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'C/focus', width: 2 } };
  const lost = ['outside', 'center'].flatMap((align) => [{}, { background: 'C/fill', radius: 4 }].flatMap((face) => {
    const rules = sheetRules(sheet(made({}, { props: { state }, anatomy: { root: { ...ROOT, ...face, border: { color: 'C/line', width: 2, align } } }, variants: [{ when: { state: 'focus' }, add: { ring } }] })));
    const own = rules.filter((r) => r.d.outline && !/::after$/.test(r.sel)), drawn = rules.filter((r) => /:focus-visible/.test(r.sel) && /::after$/.test(r.sel) && /--c-focus/.test(r.d.outline || ''));
    return own.length === 1 && own[0].sel === '.ds-it' && own[0].d.outline === '2px solid var(--c-line)' && drawn.length === 1 ? [] : [say([align, face, own, drawn])]; }));
  ok('a stroke outside a box or across its edge stays while the box is focused, the ring a box of its own beside it', !lost.length, lost.join('\n')); }

// name-on: a clash is React's own event name (web-names.mjs handlers, from its published types), never a pattern
{ const names = { on: 'On', onHover: 'On hover', online: 'Online', onClick: 'On click' };
  const w = written(made({ elements: { It: 'button' } }, { props: Object.fromEntries(Object.entries(names).map(([k, figma]) => [k, { type: 'boolean', default: false, figma }])) }));
  ok('a boolean named On, On hover or Online keeps its name, no event of React\'s having it; On click, which one has, gives way', ['react', 'element', 'kirby'].every((k) => ['on', 'onHover', 'online', 'onClickOption'].every((n) => new RegExp(`\\b${n} = `).test(w[k])) && !/\b(on|onHover|online)Option\b|\bonClick = /.test(w[k])), say(w)); }

// re-ref: React 19 passes ref with the other props (https://react.dev/blog/2024/12/05/react-19#ref-as-a-prop), so it goes where they go
{ const set = { textEntry: { placeholder: 'Placeholder', value: 'Value' } };
  const field = made(set, { props: { placeholder: { type: 'string', figma: 'Placeholder', default: 'Find', sets: ['ph'] }, value: { type: 'string', figma: 'Value', sets: ['value'] }, filled: { type: 'boolean', default: false, axis: true, figma: 'Filled' } }, anatomy: { root: ROOT, ph: text('{placeholder}') }, variants: [{ when: { filled: true }, remove: ['ph'], add: { value: text('{value}') } }] });
  const named = made({ elements: { It: 'button' } }, { props: { ref: { type: 'string', default: 'x', figma: 'Ref', sets: ['label'] } }, anatomy: { root: ROOT, label: text('{ref}') } });
  const shapes = [[made({}), 'div'], [made({ elements: { It: 'button' } }), 'button'], [field, 'input'], [named, 'button']].map(([c, el]) => [el, written(c).react]);
  ok('a caller\'s ref is typed and reaches the one element its other props do, a box, a control or a field\'s input, with no forwardRef; a property named Ref gives way to it',
    shapes.every(([el, r]) => (r.includes(`ComponentPropsWithRef<"${el}">`) || (el === 'div' && r.includes('ComponentPropsWithRef<"'))) && r.split('{...rest}').length === 2 && (el === 'div' || r.includes(`<${el} {...rest}`)) && /, \.\.\.rest \}/.test(r) && !/forwardRef|\bref\b/.test(r)), say(shapes)); }

passed();
