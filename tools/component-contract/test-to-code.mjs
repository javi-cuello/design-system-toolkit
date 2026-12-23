#!/usr/bin/env node
// tools/component-contract/to-code.mjs and css.mjs: a contract as the stylesheet that rebuilds every variant.
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { BASE, sheetAndGaps, paintReach, entrySample, heldOf, toCss, tokenNames, rulesOf, rulesAt, combinations, selfCheck, namer, condition, controlOf, buttonByName, unsaidSettings, HOUSE, nestedSelector, copySelector, copyPlace, drawn, paintsAny, partsOf, childrenOf, markupOrder, pointerModesOf, pointerNamesOf, figmaNameProperty, figmaModesProperty, entryOf, entryProps, selectorOf } from './to-code.mjs';
import { declarations, outlineOf, borderBox, uncommented } from './css.mjs';
import { expand, openForeign } from './layers.mjs';
import { toElement } from './to-markup.mjs';
import { ELEMENT } from './site.mjs';
import { cssNames, typeFromFigma, fillCss, fillsFromCss, throughHooks, hookFrom, centreInset, centredInset } from './rules.mjs';

/* This suite reads no project: its root is a stand-in whose one project stores a contract that does not parse, so a read
   of the projects slipped back in goes red at once (each project's store is its own state, bin/check's s_rebuild). */
const STAND_IN = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'to-code-projects-')); // projects-path: the run's own root
process.on('exit', () => fs.rmSync(STAND_IN, { recursive: true, force: true }));
{ const home = path.join(STAND_IN, 'sample', 'figma-design-system');
  fs.mkdirSync(path.join(home, 'snapshot', 'components', 'chip'), { recursive: true });
  fs.writeFileSync(path.join(home, 'design-system-context.md'), '# Sample\n\n```json snapshot-routing\n' + JSON.stringify({ files: { library: { key: 'KEY1', id: 'doc1', roles: ['components'] } } }) + '\n```\n');
  fs.writeFileSync(path.join(home, 'snapshot', 'components', 'chip', 'contract.json'), '{"contract": 1, '); }
process.env.TOOLKIT_PROJECTS_ROOT = STAND_IN;

let n = 0;
// (a fixture under its library's settings: the house's, with what that library says beside, recorded as officials records
// a library it reads; a convention unsaid is never taken by a name)
const under = (c, extra = {}) => createRequire(import.meta.url)('../snapshot/projects.cjs').recordSettings(c, { ...HOUSE, ...extra });
const ok = (name, cond, why) => { n++; assert.ok(cond, why ? `${name}\n${why}` : name); console.log('ok', name); };
/* A sheet as the browser reads it: one entry per selector of each rule (a comma group split where not inside brackets), with its
   declarations by property (the last of a property winning), the at-rule it sits in (`at`: a @media or @supports, never the
   @layer wrapper) and the conditions its selector holds (`when`: each pseudo-class and attribute). A test asks what a rule
   declares, never what the text holds (2026-12-05: a regex over the sheet passed a value written in another rule). */
// (a declaration ends at a `;` outside parentheses and quotes, so a url(data:image/svg+xml;base64,…) or a quoted `;` stays in its value)
const declsOf = (body) => { const parts = ['']; let depth = 0, q = null; for (const ch of body) { if (q) { if (ch === q) q = null; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '(') depth++; else if (ch === ')') depth--; if (ch === ';' && !depth && !q) parts.push(''); else parts[parts.length - 1] += ch; } return parts; };
const sheetRules = (css) => {
  const out = [], stack = [], src = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let from = 0;
  for (let i = 0; i < src.length; i++) {
    if (src[i] === '{') { stack.push(src.slice(from, i).trim().replace(/\s+/g, ' ')); from = i + 1; }
    else if (src[i] === '}') {
      const sel = stack.pop(), body = src.slice(from, i);
      if (sel && !sel.startsWith('@') && body.trim()) {
        const raw = Object.fromEntries(declsOf(body).map((x) => x.trim()).filter(Boolean).map((x) => [x.slice(0, x.indexOf(':')).trim(), x.slice(x.indexOf(':') + 1).trim()]));
        // (a part's declaration that reads a hook of its own, `var(<hook>, <own>)`, read as it draws with no hook set: its
        // own value, unset where it has none, revert-layer's where it says nothing; `raw` keeps it as written)
        const d = Object.fromEntries(Object.entries(raw).flatMap(([k, v]) => { const h = !k.startsWith('--') && /^var\(--[\w-]+__[\w-]+__[a-z-]+\s*(?:,\s*([\s\S]*))?\)$/.exec(v); return !h ? [[k, v]] : h[1] && h[1].trim() === 'revert-layer' ? [] : [[k, h[1] != null ? h[1].trim() : 'unset']]; }));
        const at = stack.filter((x) => x.startsWith('@') && !x.startsWith('@layer')).join(' ');
        let depth = 0, cut = [''];
        for (const ch of sel) { if ('([' .includes(ch)) depth++; if (')]'.includes(ch)) depth--; if (ch === ',' && !depth) cut.push(''); else cut[cut.length - 1] += ch; }
        for (const one of cut.map((x) => x.trim()).filter(Boolean)) out.push({ sel: one, at, when: one.match(/::?[\w-]+(?:\([^)]*\))?|\[[^\]]+\]/g) || [], d, raw });
      }
      from = i + 1;
    } else if (src[i] === ';' && !stack.some((x) => !x.startsWith('@'))) from = i + 1;
  }
  // and what a rule sets through a placed component's hooks (to-code's hookName, code-standard rule 5), read as that
  // component's part declares it where the instance is: a rule `<instance> > <part>` (`hook: true`), its value as the part
  // draws it (an empty hook or `initial` back to unset, as the sheet wrote it before the hooks); the hook's own
  // declaration stays on the instance's rule
  for (const r of [...out]) {
    const parts = new Map();
    for (const [k, v] of Object.entries(r.d)) {
      const h = /^--([\w-]+?)__([\w-]+)__([a-z-]+)$/.exec(k);
      if (!h) continue;
      const part = r.sel.startsWith('.') ? `.${h[1]}__${h[2]}` : `[data-part="${h[2]}"]`;
      // (its value as this sheet gives it, past its own forward a component placing it may set: var(<forward>, <value>))
      const fw = /^var\(--[\w-]+__[\w-]+__[a-z-]+\s*(?:,\s*([\s\S]*))?\)$/.exec(v), w = fw ? (fw[1] ?? '').trim() : v;
      (parts.get(part) || parts.set(part, {}).get(part))[h[3]] = w === '' || w === 'initial' ? 'unset' : w;
    }
    for (const [part, d] of parts) out.push({ sel: `${r.sel} > ${part}`, at: r.at, when: r.when, d, hook: true });
  }
  return out;
};
// what the rules whose selector matches `sel` declare, together (a later one's property replacing an earlier one's): only the
// unconditional ones (no at-rule, no pseudo-class or attribute in the selector) unless `any`, or `when` (a regex over a rule's conditions)
const declaredAt = (css, sel, { any = false, when = null } = {}) => Object.assign({}, ...sheetRules(css)
  .filter((r) => (sel instanceof RegExp ? sel.test(r.sel) : r.sel === sel) && (any || (when ? r.when.some((w) => when.test(w)) : !r.at && !r.when.length))).map((r) => r.d));

{ const sheet = '@layer c { .a { x: 1; z: 1 } .a:hover { x: 2 } .a:where([data-on]) { z: 4 } @media (forced-colors: active) { .a { x: 3 } } .a, .b:where(:is(.q, .r)) { y: 1 } }';
  const g = (sel, o) => declaredAt(sheet, sel, o);
  ok('declaredAt reads the unconditional rules of a selector, a comma group split, and says a pseudo-class or at-rule only when asked',
    g(/^\.a$/).x === '1' && g(/^\.a$/).y === '1' && g(/^\.a$/).z === '1' && !('y' in g(/^\.b/)) && g(/^\.b/, { any: true }).y === '1'
    && g(/^\.a/, { when: /hover/ }).x === '2' && g(/^\.a$/, { any: true }).x === '3' && sheetRules(sheet).find((r) => r.at).at === '@media (forced-colors: active)'); }

// what the rules whose selector matches `sel` set through a placed component's hooks (to-code's hookName, code-standard
// rule 5): `<part>.<property>` → value, as declaredAt reads them
const hooksAt = (css, sel, o) => Object.fromEntries(Object.entries(declaredAt(css, sel, o)).filter(([k]) => k.startsWith('--') && k.split('__').length === 3).map(([k, v]) => [k.split('__').slice(1).join('.'), v]));

// DELIBERATE (F5b): the asserts named `DELIBERATE (...)` below read the sheet's text, not a rule's declarations; every other one reads declarations. They are the selector spelling itself
// (`.includes('... {')`, the `[^{]*` over a rule's selector, where the selector is the contract), and the sheet's comments
// (`Do not edit`, `is no number`, `said` notes), which are output text with no declaration to read. Every declaration is read by sheetRules.
{ const sheet = '.a { background: url(data:image/svg+xml;base64,AAA=); content: "a;b"; color: red } .b { x: 1 }';
  const r = sheetRules(sheet);
  ok('sheetRules splits declarations at a semicolon outside parentheses and quotes: a data URI and a quoted semicolon stay whole', r[0].d.background === 'url(data:image/svg+xml;base64,AAA=)' && r[0].d.content === '"a;b"' && r[0].d.color === 'red' && r[1].d.x === '1'); }

// what every rule whose selector is `sel` (a string, exactly; a RegExp, by test) declares in the sheet, conditional ones too (its pseudo-class, attribute or at-rule is in the
// selector asked for, or `sel` is a RegExp over it); `has` says whether the sheet holds some rule matching `sel` that declares each of `d` (a value: exactly, a RegExp: by test)
const ruleAt = (css, sel) => declaredAt(css, sel, { any: true });
const has = (css, sel, d) => sheetRules(css).some((r) => (sel instanceof RegExp ? sel.test(r.sel) : r.sel === sel) && Object.entries(d).every(([k, v]) => (v instanceof RegExp ? k in r.d && v.test(r.d[k]) : r.d[k] === v)));
// whether some rule of the sheet (whose selector matches `sel`, if given) declares `prop` at all, or a value matching `value`
const sets = (css, prop, sel = null) => sheetRules(css).some((r) => prop in r.d && (!sel || sel.test(r.sel)));
// whether some rule of the sheet declares `prop` as `v` (a value: exactly, a RegExp: by test)
const holds = (css, prop, v) => sheetRules(css).some((r) => (v instanceof RegExp ? v.test(r.d[prop] ?? '') : r.d[prop] === v));
const setsValue = (css, value) => sheetRules(css).some((r) => Object.values(r.d).some((v) => value.test(v)));
{ const sheet = '.b { x: 1 }';
  ok('has() holds a RegExp value to a property the rule declares: one matching the empty string does not pass a missing property', has(sheet, '.b', { x: /1/ }) && !has(sheet, '.b', { missing: /.*/ }) && !has(sheet, '.b', { missing: /^$/ })) }

/* A name that reads as a button, however written; never a radio, a group of buttons, or one that holds a button: only
   ever the reason to name the setting (unsaidSettings), never an element drawn (the person's rule, 2026-12-11). */
const buttons = ['Button', 'Icon button', 'IconButton', 'Button_Primary', 'Close button', 'Compact button'];
const boxes = ['Radio Button/Item', 'Radio button', 'Button Groups', 'Button group', 'Button bar', 'Button Toolbar', 'Segmented button', 'Split button', 'Nav item'];
const bare = (component, placed = []) => ({ component, props: {}, anatomy: { root: { kind: 'container' }, ...Object.fromEntries(placed.map((x, i) => [`p${i}`, { kind: 'instance', component: x, parent: 'root' }])) }, variants: [] });
ok('a name reads as a button in any spelling, and a radio, a group or a bar of buttons does not; a bare name is no element',
  buttons.every((x) => buttonByName(bare(x))) && boxes.every((x) => !buttonByName(bare(x))) && !buttonByName(bare('Card button', ['Button'])) && buttons.every((x) => controlOf(under(bare(x))) === null));
{ // the conventions a contract is read under are its library's (components.elements, variants.textEntry,
  // variants.checkedAxis), recorded where it is read; unsaid, none, the setting named (unsaidSettings), never a name
  // taken; unrecorded, the house's, said
  const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
  // (as officials(where).of records a library it reads: each contract under its folder's settings)
  const record = (lib, at) => { for (const c of Object.values(lib)) P.recordSettings(c, at(c.folder)); };
  const said = [], was = console.warn; console.warn = (...a) => said.push(a.join(' '));
  const field = (component) => ({ component, props: { hintText: { type: 'string', figma: 'Hint text', sets: ['hint'] }, inputText: { type: 'string', figma: 'Input text', sets: ['val'] }, filled: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' }, hint: { kind: 'text', parent: 'box' } }, variants: [{ when: { filled: true }, add: { val: { kind: 'text', parent: 'box' } }, remove: ['hint'] }] });
  const tick = (component) => ({ component, props: { isSelected: { type: 'boolean', default: false, figma: 'Is selected' } }, anatomy: { root: { kind: 'container' } }, variants: [] });
  const own = { ...HOUSE, textEntry: { placeholder: 'Hint text', value: 'Input text' }, checkedAxis: 'Is selected', elements: { 'Press me': 'button', 'Big button': null } };
  const n = namer('x', { kind: 'class', prefix: 'ds-', part: '__' });
  try {
    const lib = { a: { ...field('Hint field'), folder: 'a' }, b: { ...tick('Tick'), folder: 'b' }, c: { ...tick('Press me'), folder: 'c' }, d: { ...tick('Big button'), folder: 'd' } };
    record(lib, () => own);
    ok("a library's text entry, checked state and element are read from its settings, whatever their names, and none is said unsaid",
      entryOf(lib.a) && entryOf(lib.a).placeholder === 'hint' && /:checked/.test(condition(lib.b, n, 'isSelected', true, own)) && controlOf(lib.c) === 'button' && controlOf(lib.d) === null && Object.values(lib).every((c) => !unsaidSettings(c).length));
    const worded = { ...lib.a, variants: [{ ...lib.a.variants[0], add: { val: { kind: 'text', parent: 'box', content: 'Ada Lovelace' } } }] };
    P.recordSettings(worded, own);
    ok("a text entry's sample is the value text's own default, else the words the design draws in it, else refused: never `Value`",
      entrySample({ ...lib.a, props: { ...lib.a.props, inputText: { ...lib.a.props.inputText, default: 'Ada' } } }) === 'Ada' && entrySample(worded) === 'Ada Lovelace' && /no sample of a value/.test((() => { try { entrySample(lib.a); return ''; } catch (e) { return e.message; } })()));
    ok('…and nothing is guessed there', !said.some((x) => /guess/.test(x)), said);
    // the house names none of these: no text entry, no checked state, no element, whatever the names; each setting the
    // names would have read named as unsaid, and nothing said as a guess
    const rec = (c, f) => P.recordSettings({ ...c, folder: f }, HOUSE);
    const house = { e: rec(field('Hint field'), 'e'), f: rec(tick('Tick'), 'f'), g: rec(tick('Press me'), 'g'),
      sel: rec({ ...tick('Odd button'), props: { selected: { type: 'boolean', default: false, figma: 'Selected' } } }, 'sel'),
      entry: rec({ ...field('Search'), props: { placeholder: { type: 'string', figma: 'Placeholder', sets: ['hint'] }, value: { type: 'string', figma: 'Value', sets: ['val'] }, filled: { type: 'boolean', default: false } } }, 'entry') };
    ok('unsaid, none: these names miss it', entryOf(house.e) === null && !/:checked/.test(condition(house.f, n, 'isSelected', true)) && controlOf(house.g) === null);
    ok('…and a button, a Selected and a Placeholder with a Value are never taken by their names: each drawn without, its setting named',
      controlOf(house.sel) === null && !/:checked/.test(condition(house.sel, n, 'selected', true)) && entryOf(house.entry) === null
      && unsaidSettings(house.sel).map((u) => u.kind).join() === 'element,checked-axis' && /components\.elements/.test(unsaidSettings(house.sel)[0].why) && /variants\.checkedAxis/.test(unsaidSettings(house.sel)[1].why)
      && unsaidSettings(house.entry).map((u) => `${u.kind} ${u.at}`).join() === 'text-entry props.placeholder' && /variants\.textEntry/.test(unsaidSettings(house.entry)[0].why)
      && !unsaidSettings(house.g).length && !said.some((x) => /guess/.test(x)), JSON.stringify([unsaidSettings(house.sel), unsaidSettings(house.entry), said]));
    // the checked state by component name: a library whose Selected is :checked on one component and aria-selected on
    // another states each, null for none; a component the map leaves out stays unsaid
    const sel = (component) => ({ component, props: { selected: { type: 'boolean', default: false, figma: 'Selected' } }, anatomy: { root: { kind: 'container' } }, variants: [] });
    const byName = { ...HOUSE, checkedAxis: { Radio: 'Selected', 'Tabs item': null } };
    const per = { r: { ...sel('Radio'), folder: 'r' }, t: { ...sel('Tabs item'), folder: 't' }, o: { ...sel('Chip'), folder: 'o' } };
    record(per, () => byName);
    ok('variants.checkedAxis by component name: each one stated is read (null, none, said), one left out is unsaid',
      /:checked/.test(condition(per.r, n, 'selected', true, byName)) && !/:checked/.test(condition(per.t, n, 'selected', true, byName)) && !/:checked/.test(condition(per.o, n, 'selected', true, byName))
      && !unsaidSettings(per.r).length && !unsaidSettings(per.t).length && unsaidSettings(per.o).map((u) => u.kind).join() === 'checked-axis', JSON.stringify(Object.values(per).map(unsaidSettings)));
    // the text entry by component name (2026-12-15: one library's search field is an <input>, its select field a <select>
    // whose empty first option is the placeholder): each stated is read (null, none, said), one left out is unsaid
    const entryNamed = (component) => ({ ...house.entry, component });
    const entries = { ...HOUSE, textEntry: { 'Search input': { placeholder: 'Placeholder', value: 'Value' }, 'Select input': null } };
    const fields = { s: { ...entryNamed('Search input'), folder: 's' }, l: { ...entryNamed('Select input'), folder: 'l' }, m: { ...entryNamed('Text field'), folder: 'm' } };
    record(fields, () => entries);
    ok('variants.textEntry by component name: each one stated is read (null, none, said), one left out is unsaid',
      entryOf(fields.s) && entryOf(fields.s).placeholder === 'hint' && entryOf(fields.l) === null && entryOf(fields.m) === null
      && !unsaidSettings(fields.s).length && !unsaidSettings(fields.l).length && unsaidSettings(fields.m).map((u) => u.kind).join() === 'text-entry', JSON.stringify(Object.values(fields).map(unsaidSettings)));
    // (the library's own form with one prop null is still the library's, never read as a map by name: review 2026-12-15)
    const halfOwn = { ...HOUSE, textEntry: { placeholder: 'Hint text', value: null } }, half = { h: { ...field('Hint field'), folder: 'h' } };
    record(half, () => halfOwn);
    ok('…and the library\'s own form with a null prop stays the library\'s', isDeepStrictEqual(entryProps(half.h), { ph: 'hintText', val: null }), JSON.stringify(entryProps(half.h)));
    // the root's width by component name (2026-12-15: one library's code keeps its empty state at the drawn width and
    // fills its fields): "fill" where stated, the design's number where null or left out
    const wide = (component) => under({ component, props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 }, width: 320, height: 40 } }, variants: [] }, { rootWidth: { Field: 'fill', 'Empty state': null } });
    const rootRule = (c) => toCss(c, 'w', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }).split('\n').filter((l) => /inline-size/.test(l)).join();
    ok('components.rootWidth by component name: a root stated "fill" takes its container\'s width, one stated null or left out keeps the design\'s',
      /inline-size: 100%/.test(rootRule(wide('Field'))) && /inline-size: 20rem/.test(rootRule(wide('Empty state'))) && /inline-size: 20rem/.test(rootRule(wide('Card'))), [rootRule(wide('Field')), rootRule(wide('Empty state')), rootRule(wide('Card'))]);
    // a placed component is read under its own library's settings, not its holder's
    const main = { ...tick('Big button'), folder: 'main' }, holder = { component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, go: { kind: 'instance', component: 'Big button', parent: 'root' } }, variants: [], folder: 'holder' };
    record({ main, holder }, (f) => (f === 'main' ? { ...HOUSE, elements: { 'Big button': 'button' } } : own));
    ok("a placed component takes its own library's settings: a Big button its own library says is a <button> is one there, though its holder's says none",
      controlOf(main) === 'button' && P.contractSettings(holder) === own && / > button/.test(selectorOf(main, namer('big-button', { kind: 'element', prefix: 'ds-' }), 'root')));
    entryOf({ ...field('Loose field') });
    ok('a contract handed in with no settings recorded takes the house\'s, said', said.some((x) => /settings: Loose field was handed in with no library's settings recorded/.test(x)), said);
  } finally { console.warn = was; }
}
ok('element naming refuses a prefix with no hyphen: with none, every button on the page would be the host', /hyphen/.test((() => { try { namer('button', { kind: 'element', prefix: '' }); return ''; } catch (e) { return e.message; } })()) && namer('chip', { kind: 'element', prefix: 'my-ds-' }).root === 'my-ds-chip');
const names = { token: (t) => `var(--${t.toLowerCase().replace(/[^a-z0-9]+/g, '-')})`, textStyle: (t) => [['font-size', `var(--${t.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-font-size)`]] };
const decl = (e, at) => Object.fromEntries(declarations(e, at, names).decls.map(([p, v]) => [p, v]));

// the translation, field by field (figma-handoff: auto layout to flex; code-standard rules 54 and 63)
const box = decl({ layout: { direction: 'column', gap: 'Spacing/8', padding: { top: 'S/4', end: 'S/8', bottom: 'S/4', start: 'S/8' }, align: 'center', crossAlign: 'stretch' }, width: 'hug', minHeight: 24 }, { holds: true, root: false });
// covers to-code: layout-direction item-spacing padding main-align-start-center-end cross-align size-hug var-float auto-layout-frame
ok('auto layout is flex: direction, gap, padding (shortest form), alignment, each a token; hug writes nothing; a number is rem',
  box.display === 'flex' && box['flex-direction'] === 'column' && box.gap === 'var(--spacing-8)' && box.padding === 'var(--s-4) var(--s-8)'
  && box['justify-content'] === 'center' && box['align-items'] === 'stretch' && !('inline-size' in box) && box['min-block-size'] === '1.5rem');
{ const a = toCss({ contract: 1, component: 'Pad', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, padding: { top: 4, end: 12, bottom: 6, start: 8 } } } }, variants: [] }, 'pad', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // covers to-code: css-logical-direction
  ok('padding that differs between start and end is written logically, so a right-to-left page keeps the design\'s start and end (a physical shorthand swapped them)',
    !sets(a, 'padding') && has(a, '.ds-pad', { 'padding-block': '0.25rem 0.375rem', 'padding-inline': '0.5rem 0.75rem' }), a); }
// a frame with no auto layout keeps the padding bound on it (derive's element-level `padding`, a remove button's cross glyph
// bound at its start and end, read as nothing in every state while the sheet wrote none): each bound side said, logically,
// the sides it does not bind unwritten, and none of it a layout's
{ const pd = declarations({ kind: 'instance', padding: { start: 'S/2', end: 'S/2' }, width: 12, height: 12 }, { holds: true }, names), d = Object.fromEntries(pd.decls), one = decl({ kind: 'container', padding: { top: 'S/2', start: 'S/4' } }, { holds: true });
  ok('a frame\'s own padding (no auto layout) is written by its bound sides alone, never as unread', d['padding-inline'] === 'var(--s-2)' && !('padding-block' in d) && !('padding' in d) && !('display' in d) && !pd.unread.includes('padding')
    && one['padding-block-start'] === 'var(--s-2)' && one['padding-inline-start'] === 'var(--s-4)' && !('padding-inline-end' in one) && !('padding-block-end' in one), JSON.stringify([pd, one])); }
// (and one model key: a layer that takes the padding away resets `padding`, which unsets the logical longhands too, and one
// that sets another asymmetric padding after it is not unset by it: the 2026-12-05 landing check read a project's field
// padding as 0 where logical longhands and a `padding: unset` shared a rule)
{ const lay = (p) => ({ direction: 'row', gap: 0, padding: p });
  const c = { contract: 1, component: 'Pad', props: { size: { type: 'enum', values: ['a', 'b'], default: 'a' } }, anatomy: { root: { kind: 'container', layout: lay({ top: 4, end: 12, bottom: 4, start: 8 }) } }, variants: [{ when: { size: 'b' }, set: { 'root.layout': lay({ top: 4, end: 4, bottom: 4, start: 4 }) } }] };
  const css = toCss(c, 'pad', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const rs = sheetRules(css);
  ok('a symmetric layer after an asymmetric one writes the shorthand, and no rule holds a logical longhand beside a padding reset',
    declaredAt(css, /^\.ds-pad$/)['padding-inline'] === '0.5rem 0.75rem' && declaredAt(css, /\[data-size="b"\]/, { any: true }).padding === '0.25rem'
    && !rs.some((r) => ('padding-block' in r.d || 'padding-inline' in r.d) && ('padding' in r.d)), css); }
// covers to-code: size-hug
ok('a hugging outer box is inline-flex, as it sits in a line of text', decl({ layout: {}, width: 'hug' }, { holds: true, root: true }).display === 'inline-flex');
// covers to-code: size-fill-main size-fill-cross css-flex-basis-shrink
ok('fill grows along the parent\'s row and stretches across its column', decl({ width: 'fill' }, { row: true }).flex === '1 1 0' && decl({ width: 'fill' }, { row: false })['align-self'] === 'stretch');
// Figma's fill takes its share of the parent and no more, what it holds overflowing (a state layer 40 tall with 10 padding
// about a 24 icon): along a flex row CSS's automatic minimum (min-width: auto, css-flexbox-1 §4.5) would keep it its
// content's, so it is set to 0; a minimum of the part's own stays
// covers to-code: size-fill-main min-width
ok('a part that fills along its parent may shrink below what it holds, as in Figma; a minimum of its own is kept',
  decl({ width: 'fill' }, { row: true })['min-inline-size'] === '0' && decl({ height: 'fill' }, { row: false })['min-block-size'] === '0'
  && decl({ height: 'fill' }, { row: true })['min-block-size'] === undefined && decl({ width: 'fill', minWidth: 24 }, { row: true })['min-inline-size'] === '1.5rem'
  && declarations({ width: 'fill', minWidth: 24 }, { row: true }, names).decls.filter(([p]) => p === 'min-inline-size').length === 1);
// a part in its parent's flow that hugs or has a size along it is never shrunk (nor grown) by Figma: CSS's flex-shrink: 1
// squeezed a hugging slot to 0 in an overfull column (2026-12-03); across, out of the flow, or under no auto layout, nothing said
// covers to-code: size-hug size-fixed
ok('a part that hugs or is sized along its parent\'s flow keeps its size there: flex none; across it, placed out of the flow or in no flow, not',
  decl({ kind: 'container', height: 'hug' }, { row: false, flow: true }).flex === 'none' && decl({ kind: 'text', height: 24 }, { row: false, flow: true }).flex === 'none'
  && decl({ kind: 'container', width: 'S/w' }, { row: true, flow: true }).flex === 'none' && decl({ kind: 'container', width: 'fill' }, { row: true, flow: true }).flex === '1 1 0'
  && !('flex' in decl({ kind: 'container', height: 'hug' }, { row: true, flow: true })) && !('flex' in decl({ kind: 'container', height: 24, absolute: { x: 0, y: 0 } }, { row: false, flow: true }))
  && !('flex' in decl({ kind: 'container', height: 24 }, { row: false })) && !('flex' in decl({ kind: 'container', height: 'hug', layout: { direction: 'row' } }, { root: true, row: false, flow: true, holds: true })));
{ const col = { contract: 1, component: 'Col', props: {}, variants: [], anatomy: {
    root: { kind: 'container', layout: { direction: 'column' }, width: 100, height: 80 },
    head: { kind: 'text', parent: 'root', order: 0, typography: 'Label/md', color: 'T/base', height: 'hug' },
    slot: { kind: 'container', parent: 'root', order: 1, layout: { direction: 'row' }, width: 'fill', height: 'hug' } } };
  const sheet = toCss(col, 'col');
  ok('…in a whole sheet: each hugging part in a column is flex none', sheetRules(sheet).filter((r) => r.d.flex === 'none').length === 2 && selfCheck(col).length === 0, sheet); }
// (in a parent that wraps, the content size is what decides where a row breaks: each item keeps it, or every chip counts
// as 0 wide and none ever wraps)
// covers to-code: size-fill-main wrap
ok('a part that fills a parent that wraps keeps its content\'s minimum, so the row still breaks', decl({ width: 'fill' }, { row: true, wrap: true })['min-inline-size'] === undefined
  && (() => { const d = declaredAt(toCss({ component: 'Chips', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', wrap: true } }, chip: { kind: 'container', parent: 'root', order: 0, width: 'fill' } }, variants: [] }, 'chips'), /__chip$/); return d.flex === '1 1 0' && !('min-inline-size' in d); })());
const lit = declarations({ minHeight: 24 }, {}, names).decls[0];
// covers to-code: text-autoresize-width-height
ok('a text that hugs its width never wraps (Figma\'s WIDTH_AND_HEIGHT), one that fills or is cut keeps its own',
  decl({ kind: 'text', width: 'hug', height: 'hug' }, {})['white-space'] === 'nowrap' && decl({ kind: 'text', width: 'fill', height: 'hug' }, {})['white-space'] === undefined
  && decl({ kind: 'container', width: 'hug', height: 'hug' }, {})['white-space'] === undefined
  && decl({ kind: 'text', width: 'hug', height: 'hug', maxLines: 2, truncate: true }, {})['-webkit-line-clamp'] === '2');
// covers to-code: text-autoresize-truncate
ok('a text cut at its fixed box by no count of lines (Figma\'s truncation, no max lines) hides its overflow behind an ellipsis and stays wrapping; one that grows is not cut',
  ((d) => d.overflow === 'hidden' && d['text-overflow'] === 'ellipsis' && d['white-space'] === undefined && d['-webkit-line-clamp'] === undefined)(decl({ kind: 'text', width: 'fill', height: 20, autoResize: 'none', truncate: true }, {}))
  && decl({ kind: 'text', width: 'fill', height: 'hug', autoResize: 'height', truncate: true }, {})['text-overflow'] === undefined);
// S2 I11: a WIDTH_AND_HEIGHT text with a max width wraps at it in Figma (a walk: 240 wide, 48 tall, three 16px lines, its
// words longer than one): no nowrap, which drew it on one line past its max; sized to its words (max-content) so a parent
// that shrinks to fit at less room (one centred out of the flow) does not wrap it narrower; its kept white space pre-wrap
// covers to-code: text-autoresize-width-height
ok('a text that hugs its width up to a max width wraps there: max-content within the max, no nowrap; kept white space pre-wrap',
  (() => { const d = decl({ kind: 'text', width: 'hug', height: 'hug', maxWidth: 240 }, {}), k = decl({ kind: 'text', width: 'hug', height: 'hug', maxWidth: 240, content: 'a\nb' }, {});
    return d['white-space'] === undefined && d['inline-size'] === 'max-content' && /^15rem/.test(d['max-inline-size'] || '') && k['white-space'] === 'pre-wrap'; })());
// a text's white space is drawn as typed in Figma (a code block's newlines and indents); CSS collapses it unless told,
// so a text whose words hold a newline, a tab or a run of spaces keeps them: pre where it hugs, pre-wrap where it wraps
// covers to-code: css-white-space
ok('a text whose words hold a newline or a run of spaces keeps them: pre where it hugs its width, pre-wrap where it wraps',
  decl({ kind: 'text', width: 'hug', height: 'hug', content: 'a\nb' }, {})['white-space'] === 'pre'
  && decl({ kind: 'text', width: 'fill', height: 'hug', content: 'a  b' }, {})['white-space'] === 'pre-wrap'
  && decl({ kind: 'text', width: 'hug', height: 'hug', content: 'a b' }, {})['white-space'] === 'nowrap'
  && decl({ kind: 'text', width: 'fill', height: 'hug', content: 'a b' }, {})['white-space'] === undefined);
// covers to-code: max-lines truncation-ending css-white-space
ok('a cut text whose words hold a newline: pre-wrap beside a clamp of several lines; one cut to a single line stays nowrap (its ellipsis needs it)',
  decl({ kind: 'text', width: 'fill', height: 'hug', maxLines: 3, truncate: true, content: 'a\nb' }, {})['white-space'] === 'pre-wrap'
  && decl({ kind: 'text', width: 'fill', height: 'hug', maxLines: 3, truncate: true, content: 'a\nb' }, {})['-webkit-line-clamp'] === '3'
  && decl({ kind: 'text', width: 'fill', height: 'hug', maxLines: 1, truncate: true, content: 'a\nb' }, {})['white-space'] === 'nowrap');
{ const snippet = { component: 'Snippet', props: { code: { type: 'string', default: 'a\n  b', sets: ['code'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, code: { kind: 'text', parent: 'root', order: 0, width: 'hug', height: 'hug', content: '{code}' } }, variants: [] };
  const sheet = toCss(snippet, 'snippet', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('a text bound to a text property keeps the white space its default holds: pre where it hugs', declaredAt(sheet, /__code$/)['white-space'] === 'pre' && !setsValue(sheet, /nowrap/)); }
ok('a text at a set width Figma says grows both ways, whose white space is kept, is pre (rules.mjs reads it back as never wrapping)',
  decl({ kind: 'text', width: 19, autoResize: 'width_and_height', content: 'a  b' }, {})['white-space'] === 'pre');
{ const snippet = { contract: 1, component: 'Snippet', props: { code: { type: 'string', default: 'a\n  b', sets: ['code'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, code: { kind: 'text', parent: 'root', order: 0, width: 'hug', height: 'hug', content: '{code}' } }, variants: [] };
  const panel = { contract: 1, component: 'Panel', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, snip: { kind: 'instance', parent: 'root', order: 0, component: 'Snippet', key: 's1' }, 'snip/code': { kind: 'text', parent: 'snip', order: 0, width: 'fill', height: 'hug', content: '{code}' } }, variants: [] };
  const sheet = toCss(panel, 'panel', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Snippet' ? { ...snippet, folder: 'snippet' } : null) });
  ok('a placed component\'s bound text keeps its default\'s white space against an override: its hug-to-fill override says pre-wrap, never unsets it',
    sheetRules(sheet).some((r) => r.d['white-space'] === 'pre-wrap') && !sheetRules(sheet).some((r) => /^(unset|normal|initial)$/.test(r.d['white-space'] || ''))); }
{ const tag = { contract: 1, component: 'Tag', props: { label: { type: 'string', default: 'Label', sets: ['label'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', order: 0, width: 'hug', height: 'hug', content: '{label}' } }, variants: [] };
  const card = { contract: 1, component: 'Card', props: { code: { type: 'string', default: 'a\n  b', sets: ['inst/label'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, inst: { kind: 'instance', parent: 'root', order: 0, component: 'Tag', key: 't1' }, 'inst/label': { kind: 'text', parent: 'inst', order: 0, width: 'hug', height: 'hug', content: '{code}' } }, variants: [] };
  const sheet = toCss(card, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Tag' ? { ...tag, folder: 'tag' } : null) });
  ok('a placed part bound to the host\'s own property says its white space from the host\'s default, not the placed component\'s',
    sheetRules(sheet).some((r) => r.d['white-space'] === 'pre')); }
// covers to-code: align-vertical
ok('a vertical alignment is written only where the text has a height of its own, never said unread: one that grows to its words loses nothing',
  (() => { const d = (autoResize) => declarations({ kind: 'text', autoResize, verticalAlign: 'center' }, {}, { token: (n) => `var(--${n})` });
    const u = (a) => d(a).unread.filter((x) => /verticalAlign/.test(x)).length, w = (a) => d(a).decls.some(([p, v]) => p === 'align-content' && v === 'center');
    return [u('height'), u('width_and_height'), u('none'), u(undefined)].every((x) => x === 0) && !w('height') && !w('width_and_height') && w('none') && w(undefined); })());
ok('a text with no style writes no style\'s fields (no token defines --literal-*): it is said as unread, as an unstyled effect is',
  (() => { const r = declarations({ kind: 'text', typography: 'literal' }, {}, { token: (n) => `var(--${n})`, textStyle: (n) => [['font-size', `var(--${n}-font-size)`]] }); return !r.decls.length && r.unread.some((u) => /^typography \(a text with no style/.test(u)); })());
// 2026-11-28: a layer a boolean variable shows per mode (contract visible): no token build writes a boolean, so the sheet
// writes nothing for it and says it unread, never dropped quietly
ok('a visibility a boolean variable binds is said unread, with no declaration for it',
  (() => { const r = declarations({ kind: 'container', visible: 'Show/Badge' }, {}, { token: (n) => `var(--${n})` }); return r.unread.includes('visible') && !r.decls.some(([p]) => p === 'display' || p === 'visibility'); })());
// 2026-11-22: a library names a style by its size (`14/20 Regular`): read as a text's own values it lost its var()
{ const style = (n) => [['font-size', `var(--${n})`]];
  for (const name of ['14/20 Regular', '14/20 regular', '14/20 medium Inter', '12/16 450'])
    // covers to-code: text-style
    ok(`a style named like a value (${name}) is that style, written with its var()`,
      (() => { const r = declarations({ kind: 'text', typography: name }, {}, { token: (n) => `var(--${n})`, textStyle: style }); return r.decls.length === 1 && r.decls[0][1] === `var(--${name})` && !r.unread.length; })());
  const px = declarations({ kind: 'text', letterSpacing: '0.16' }, {}, { token: (n) => `var(--${n})`, textStyle: style }).decls;
  // covers to-code: letter-spacing-px
  ok('a letter spacing kept as the snapshot spells it (0.16, a text with no style said) is px, never a token of that name', px[0][1] === '0.16px'); }
ok('a literal carries its reason (code-standard rule 22)', lit[2] === 'no token in the design');
// 2026-12-23: each other length a sheet writes says why it is one, by what made it: a stroke's width and a placed part's
// offset the design's own, an outline that stands in for a shadow and its offset worked out from that width; one a token
// names says nothing, as its var() does
{ const note = (e, opts = {}) => Object.fromEntries(declarations(e, opts, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls.map(([p, v, why]) => [p, why && why.replace(/^.*(no token|forced|inward|middle|parent's border).*$/, '$1')]));
  const edge = (width, more = {}) => note({ kind: 'container', radius: 4, border: { color: 'Line', width, ...more } });
  const own = edge(2), bound = edge('Width');
  ok('a ring drawn as a shadow says its width has no token, and its outline what it is for and what it is worked out from', own['box-shadow'] === 'no token' && own.outline === 'forced' && own['outline-offset'] === 'inward', JSON.stringify(own));
  ok('…and one whose width a token names says none of it', 'box-shadow' in bound && 'outline' in bound && Object.values({ ...bound, 'border-radius': undefined }).every((x) => x === undefined), JSON.stringify(bound));
  ok('…a stroke drawn as an outline, or on some sides, says its width has no token', edge(2, { align: 'outside' }).outline === 'no token' && edge(1, { sides: { bottom: 1 } })['box-shadow'] === 'no token', JSON.stringify([edge(2, { align: 'outside' }), edge(1, { sides: { bottom: 1 } })]));
  const at = (h, opts) => note({ kind: 'container', width: 10, height: 10, position: 'absolute', absolute: { x: 7, y: 0, end: 20, bottom: 3 }, constraints: { horizontal: h, vertical: 'max' } }, opts);
  ok('…a placed part\'s offset says it has no token, the one less its parent\'s border says so, a centred one its middle, and 0 nothing', at('min')['inset-inline-start'] === 'no token' && at('max')['inset-inline-end'] === 'no token' && at('min')['inset-block-end'] === 'no token'
    && at('min', { box: { width: 37, height: 13, border: { start: 1, end: 1, top: 1, bottom: 1 } } })['inset-inline-start'] === 'parent\'s border' && at('center')['inset-inline-start'] === 'middle' && note({ kind: 'container', position: 'absolute', absolute: { x: 0, y: 0 } })['inset-inline-start'] === undefined, JSON.stringify([at('min'), at('max'), at('center')]));
  const layer = (l) => note({ kind: 'container', shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: 'Shade', ...l }] } })['box-shadow'];
  ok('…a shadow layer\'s own lengths say they have no token, and one whose every part a token names says nothing', layer({}) === 'no token' && layer({ y: 'Y', blur: 'Blur' }) === undefined, JSON.stringify([layer({}), layer({ y: 'Y', blur: 'Blur' })])); }
{ // (and an instance's own override of its component's root carries the note of the value it writes)
  const mark = { component: 'Mark', props: {}, anatomy: { root: { kind: 'container', width: 10, height: 10, radius: 4 } }, variants: [] };
  const css = toCss({ component: 'Held', props: {}, anatomy: { root: { kind: 'container', width: 40, height: 40, layout: { direction: 'row' } }, mark: { kind: 'instance', component: 'Mark', parent: 'root', order: 0, radius: 9, border: { color: 'Line', width: 2 } } }, variants: [] }, 'held', { library: { mark } });
  const bare = css.split('\n').filter((l) => /^\s*(border-radius|box-shadow|outline|outline-offset):.*\d(px|rem)/.test(l) && !/\/\*/.test(l));
  ok('…and so does what a placed instance overrides on its component\'s root', /border-radius: 9px; \/\* no token/.test(css) && /box-shadow: inset 0 0 0 2px [^;]*; \/\* no token/.test(css) && !bare.length, css); }
// a text's colour and a stroke's with no variable (a raw #ae2a19) are written as themselves, as a fill's is: never as a
// token of that name, which no token build defines (a required asterisk drew black)
{ const r = declarations({ kind: 'text', color: '#ae2a19', typography: 'T' }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls, b = declarations({ kind: 'container', border: { color: 'rgb(1 2 3 / 1)', width: 1 } }, {}, { token: (n) => `var(--${n})` }).decls;
  // covers to-code: text-fill stroke-solid
  ok('a raw text colour or stroke colour is written as itself, with its reason', r.find((x) => x[0] === 'color')[1] === '#ae2a19' && r.find((x) => x[0] === 'color')[2] === 'no token in the design' && b.some((x) => /rgb\(1 2 3 \/ 1\)/.test(x[1])) && !b.some((x) => /var\(--rgb/.test(x[1]))
    && declarations({ kind: 'text', color: 'Text/strong' }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls.find((x) => x[0] === 'color')[1] === 'var(--Text/strong)'); }
// 2026-12-05 (F4c): a text's decoration face, indent, wrap and hanging settings (snapshot 0.114.0) are written as the CSS
// properties that hold them; a hanging list, which no property of one element holds, is said unwritten
{ const r = declarations({ kind: 'text', typography: 'literal 12/18 regular Glyphic Sans', textDecoration: 'underline', textDecorationStyle: 'wavy', textDecorationOffset: '3px', textDecorationThickness: '8%', textDecorationColor: '#ff0000', textDecorationSkipInk: false, paragraphIndent: 12, textWrapStyle: 'balance', hangingPunctuation: true, hangingList: true }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] });
  const d = Object.fromEntries(r.decls.map((x) => [x[0], x[1]]));
  // covers to-code: decoration-style
  ok('a text\'s decoration style is text-decoration-style', d['text-decoration-style'] === 'wavy', JSON.stringify(r));
  // covers to-code: decoration-offset
  ok('…its offset text-underline-offset, a length as written', d['text-underline-offset'] === '3px', JSON.stringify(r));
  // covers to-code: decoration-thickness
  ok('…its thickness text-decoration-thickness', d['text-decoration-thickness'] === '8%', JSON.stringify(r));
  // covers to-code: decoration-color
  ok('…its colour text-decoration-color', d['text-decoration-color'] === '#ff0000', JSON.stringify(r));
  // covers to-code: decoration-skip-ink
  ok('…ink not skipped text-decoration-skip-ink: none', d['text-decoration-skip-ink'] === 'none', JSON.stringify(r));
  // covers to-code: paragraph-indent
  ok('…its paragraph indent text-indent', d['text-indent'] === '12px', JSON.stringify(r));
  // covers to-code: wrap-balance
  ok('…a balanced wrap text-wrap-style', d['text-wrap-style'] === 'balance', JSON.stringify(r));
  // covers to-code: hanging-punctuation
  ok('…hanging punctuation hanging-punctuation: first', d['hanging-punctuation'] === 'first', JSON.stringify(r));
  // covers to-code: hanging-list
  ok('…a hanging list, which no CSS property of one element holds, is an unread entry, written as nothing', r.unread.some((u) => /^hangingList \(/.test(u)) && !Object.keys(d).some((k) => /hanging-list|list-style/.test(k)), JSON.stringify(r.unread));
  // covers to-code: wrap-pretty
  ok('…a pretty wrap', Object.fromEntries(declarations({ kind: 'text', typography: 'literal 12/18 regular Glyphic Sans', textWrapStyle: 'pretty' }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls.map((x) => [x[0], x[1]]))['text-wrap-style'] === 'pretty'); }
// 2026-12-11 (S2 F19): hanging punctuation is outside Baseline (Safari only, MDN browser-compat-data), so the sheet
// writes it behind a feature test (code-standard rule 68), where Chrome's reader still finds the rule by its condition
{ const css = toCss({ contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', content: 'Hi', typography: 'literal 12/18 regular Glyphic Sans', hangingPunctuation: true } }, variants: [] }, 'tag', { naming: { kind: 'class', prefix: '', part: '__' } });
  const guarded = /@supports \(hanging-punctuation: first\) \{\s*[^{}]*\.tag__label \{ hanging-punctuation: first; \}\s*\}/.test(css), bare = css.replace(/@supports[^{]*\{[^}]*\}\s*\}/g, '');
  // covers to-code: hanging-punctuation
  ok('hanging punctuation is written behind @supports, never bare', guarded && !/hanging-punctuation/.test(bare), css);
  // (a variant that only turns it off writes its test alone, no empty rule before it)
  const flip = toCss({ contract: 1, component: 'Tag', props: { size: { type: 'enum', values: ['m', 'l'], default: 'm' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', content: 'Hi', typography: 'literal 12/18 regular Glyphic Sans', hangingPunctuation: true } }, variants: [{ when: { size: 'l' }, set: { 'label.hangingPunctuation': null } }] }, 'tag', { naming: { kind: 'class', prefix: '', part: '__' } });
  // covers to-code: hanging-punctuation
  ok('…and a variant that only turns it off leaves no empty rule', /@supports \(hanging-punctuation: (unset|none)\)/.test(flip) && !/\{\s*\}/.test(flip), flip); }
// 2026-12-11 (S2 F19): a text drawn one block per paragraph (rules.mjs splitsParagraphs) is a grid whose row gap is
// its paragraph spacing, at every combination that spaces it (a message's title only at hover); its list spacing is said
// unwritten, as the snapshot records no list to space; a text spaced nowhere stays as it was
{ const lozenge = { contract: 1, component: 'Para tag', props: { label: { type: 'string', default: 'Label', figma: 'Label', sets: ['label'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', content: '{label}', width: 'hug', height: 'hug', autoResize: 'width_and_height', typography: 'literal 11/16 bold Glyphic Sans', paragraphSpacing: 8, listSpacing: 8 } }, variants: [] };
  const message = { contract: 1, component: 'Para message', props: { title: { type: 'string', default: 'Title', figma: 'Title', sets: ['title'] }, state: { type: 'enum', values: ['default', 'hover'], default: 'default', figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 } }, title: { kind: 'text', parent: 'root', content: '{title}', width: 'hug', height: 'hug', typography: 'literal 14/20 medium Glyphic Sans' } },
    variants: [{ when: { state: 'hover' }, set: { 'title.paragraphSpacing': 12, 'title.listSpacing': 12 } }] };
  const naming = { naming: { kind: 'class', prefix: '', part: '__' } };
  const a = toCss(lozenge, 'para-tag', naming), b = toCss(message, 'para-message', naming);
  const rule = (css, sel) => (new RegExp(`${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(css) || [])[1] || '';
  const has = ':has(> [data-paragraph])';
  const base = rule(b, `.para-message > .para-message__title${has}`), hover = (/\.para-message:where\([^{]*hover[^{]*\) > \.para-message__title:has\(> \[data-paragraph\]\) \{([^}]*)\}/.exec(b) || [])[1] || '';
  // covers to-code: paragraph-spacing
  ok('…set only where the text holds the blocks: its own rule, for markup whose words are one run, unchanged', !/display|row-gap/.test(rule(a, '.para-tag > .para-tag__label')) && !/display|row-gap/.test(rule(b, '.para-message > .para-message__title')), a + b);
  // covers to-code: paragraph-spacing
  ok('a text drawn one block per paragraph is a grid, its paragraph spacing the row gap', /display: grid;/.test(rule(a, `.para-tag > .para-tag__label${has}`)) && /row-gap: 0\.5rem;/.test(rule(a, `.para-tag > .para-tag__label${has}`)), a);
  // covers to-code: paragraph-spacing
  ok('…a grid at every state, spaced only where the design spaces it', /display: grid;/.test(base) && !/row-gap/.test(base) && /row-gap: 0\.75rem;/.test(hover), b);
  // covers to-code: list-spacing
  ok('…its list spacing said unwritten, a list\'s or one a walk before 0.138.0 says nothing of the list of', /Not written[^\n]*listSpacing[^\n]*label/.test(a) && /Not written[^\n]*listSpacing[^\n]*title/.test(b), a + b);
  // (review: a part a pointer state takes away is hidden in the generated markup and in markup written by hand alike, the
  // none repeated under :has, which outweighs the plain rule; an empty paragraph keeps its line, on the blocks alone)
  const gone = toCss({ ...lozenge, props: { ...lozenge.props, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, variants: [{ when: { state: 'hover' }, remove: ['label'] }] }, 'para-tag', naming);
  const goneRules = [...gone.matchAll(/([^\n{}]*hover[^\n{}]*\.para-tag__label[^\n{]*)\{([^}]*)\}/g)].map((m) => [m[1].trim(), m[2]]);
  // covers to-code: paragraph-spacing
  ok('…a part a pointer state takes away is none for hand-written markup and for the blocks alike', goneRules.some(([sel, d]) => !/:has/.test(sel) && /display: none/.test(d)) && goneRules.some(([sel, d]) => /:has\(> \[data-paragraph\]\)/.test(sel) && /display: none/.test(d)), gone);
  // covers to-code: css-has css-pseudo-elements
  ok('…and an empty paragraph keeps its line', /:has\(> \[data-paragraph\]\) > \[data-paragraph\]:empty::before \{ content: "\\200b"; \}/.test(a), a);
  // (review: words a pointer state changes are a span per state, which no grid of blocks holds: one run, the spacing said unwritten)
  const worded = toCss({ ...lozenge, props: { ...lozenge.props, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, variants: [{ when: { state: 'hover' }, set: { 'label.content': 'Go' } }] }, 'para-tag', naming);
  ok('…words a pointer state changes stay one run, their spacing said unwritten', !/data-paragraph|row-gap/.test(worded) && /Not written[^\n]*paragraphSpacing/.test(worded), worded);
  const plain = toCss({ ...lozenge, anatomy: { ...lozenge.anatomy, label: { ...lozenge.anatomy.label, paragraphSpacing: undefined, listSpacing: undefined } } }, 'para-tag', naming);
  ok('…and a text spaced nowhere is no grid', !/display: grid/.test(plain), plain); }
// 2026-11-22: a text with no style, its values known (snapshot 0.82.0 on), is written as values, never a var() no token
// defines; its spacing, case and decoration too, which css.mjs left unread
// what a text's field holds in no form its writer reads is said, never dropped
{ const said = (e) => declarations({ kind: 'text', ...e }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] });
  const each = [[{ typography: { fontWeight: { token: 'w' } } }, /^typography\.fontWeight \(w: /], [{ typography: { fontSize: { token: 's' } } }, /^typography\.fontSize \(s: /], [{ typography: { lineHeight: {} } }, /^typography\.lineHeight \(\{\}: /], [{ typography: { fontFamily: ['A'] } }, /^typography\.fontFamily \(\["A"\]: /], [{ color: [] }, /^color \(/]];
  ok('a text field in a form its writer does not read, and a colour of no paint, are said unread', each.every(([e, re]) => { const r = said(e); return !r.decls.length && r.unread.length === 1 && re.test(r.unread[0]); }), JSON.stringify(each.map(([e]) => said(e))));
  const held = said({ typography: { fontSize: 14, fontWeight: 'w', lineHeight: { token: 'l' }, fontFamily: { token: 'f' } } });
  ok('…and those it does read are written, none said', held.decls.length === 4 && !held.unread.length, JSON.stringify(held)); }
{ const r = declarations({ kind: 'text', typography: 'literal 12/18 semibold italic Glyphic Sans', letterSpacing: 0.16, textCase: 'upper', textDecoration: 'underline' }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] });
  const d = Object.fromEntries(r.decls.map((x) => [x[0], x[1]]));
  // covers to-code: font-family font-style-name font-size line-height-px font-weight letter-spacing-px case-upper decoration-underline
  ok('a text with no style writes its own size, line height and weight, spacing, case and decoration, as values with their reason',
    d['font-family'] === '"Glyphic Sans"' && d['font-style'] === 'italic' && d['font-size'] === '0.75rem' && d['line-height'] === '1.125rem' && d['font-weight'] === '600' && d['letter-spacing'] === '0.16px' && d['text-transform'] === 'uppercase' && d['text-decoration-line'] === 'underline'
    && !r.decls.some((x) => /var\(/.test(x[1])) && r.decls.find((x) => x[0] === 'font-size')[2] === 'no text style in the design' && !r.unread.length);
  ok('…their reason is the true one: the snapshot records no binding of theirs, so none says there is no token', !r.decls.some((x) => x[2] === 'no token in the design'));
  const a = Object.fromEntries(declarations({ kind: 'text', typography: 'literal 14/0 regular', letterSpacing: '2%', textCase: 'small_caps' }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls.map((x) => [x[0], x[1]]));
  const family = (f) => Object.fromEntries(declarations({ kind: 'text', typography: `literal 14/20 regular ${f}` }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls.map((x) => [x[0], x[1]]))['font-family'];
  // covers to-code: font-family
  ok('…a generic or system family is a keyword, written bare (quoted, it names another font); a family called as a CSS-wide word stays quoted',
    ['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'math', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', '-apple-system', 'BlinkMacSystemFont'].every((f) => family(f) === f)
    && family('"serif"') === '"serif"' && family('generic(fangsong)') === '"generic(fangsong)"' && family('generic(foo)') === '"generic(foo)"' && family('Inter') === '"Inter"' && family('inherit') === '"inherit"' && family('Noto Sans-serif') === '"Noto Sans-serif"' && family('Foo, Bar') === '"Foo, Bar"');
  const upright = (x) => Object.fromEntries(declarations({ kind: 'text', typography: 'literal 14/20 regular Inter', ...x }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls.map((y) => [y[0], y[1]]));
  const plain = upright({}), small = upright({ textCase: 'small_caps' }), big = upright({ textCase: 'upper', letterSpacing: 0.5 });
  // covers to-code: case-small-caps case-upper letter-spacing-px
  ok('…one that says no slant, spacing or case writes none of them, or it takes its host\'s',
    plain['font-style'] === 'normal' && plain['letter-spacing'] === 'normal' && plain['text-transform'] === 'none' && plain['font-variant-caps'] === 'normal'
    && small['font-variant-caps'] === 'small-caps' && small['text-transform'] === 'none' && big['text-transform'] === 'uppercase' && big['font-variant-caps'] === 'normal' && big['letter-spacing'] === '0.5px'
    && !declarations({ kind: 'text', typography: 'literal' }, {}, { token: (n) => n, textStyle: () => [] }).decls.length && declarations({ kind: 'text', typography: 'Body' }, {}, { token: (n) => n, textStyle: () => [['font-size', 'var(--body)']] }).decls.length === 1);
  const spaced = (letterSpacing) => declarations({ kind: 'text', letterSpacing }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] }).decls[0];
  ok('…a letter spacing that is a token, or 0, carries no reason', spaced('Type/tracking').length === 2 && spaced(0).length === 2 && spaced('0').length === 2 && spaced(0.2).length === 3 && spaced('2%').length === 3);
  // covers to-code: line-height-auto letter-spacing-percent case-small-caps
  ok('…the font\'s own line height is normal, a share of the size em, small caps a variant', a['line-height'] === 'normal' && a['letter-spacing'] === '0.02em' && a['font-variant-caps'] === 'small-caps');
  const aligned = (textAlign) => Object.fromEntries(declarations({ kind: 'text', textAlign }, {}, { token: (n) => n, textStyle: () => [] }).decls.map((y) => [y[0], y[1]]))['text-align'];
  // covers to-code: align-left-center-right
  ok('…its alignment is written whatever it is, start too: text-align is inherited, so one left out takes its host\'s (a <button>\'s centre, 2026-12-10)',
    aligned('start') === 'start' && aligned('center') === 'center' && aligned('end') === 'end' && aligned(undefined) === undefined);
  const odd = declarations({ kind: 'text', typography: 'literal 12/16 450 Inter' }, {}, { token: (n) => `var(--${n})`, textStyle: (n) => [['font-size', `var(--${n}-font-size)`]] });
  ok('…a value no form parses (a weight with no name) is said unread, never written as a style no token defines', !odd.decls.length && odd.unread.some((u) => /^typography \(literal 12\/16 450/.test(u))); }
// covers to-code: radius-uniform css-relative-units
ok('a radius stays px, a length goes rem (code-standard rule 54)', decl({ radius: 6 })['border-radius'] === '6px' && decl({ width: 8 })['inline-size'] === '0.5rem');
// a design length of six decimals is written whole: rounded to four rem decimals (0.0008px) it crossed the reader's
// two-decimal px at 127.405167 (7.9628rem renders 127.4048, read 127.40, more than half a hundredth off the design's)
ok('…a length goes rem whole, every decimal the design gives it (127.405167 is 7.9628229375rem), and px whole too',
  decl({ width: 127.405167 })['inline-size'] === '7.9628229375rem' && decl({ width: 14.666667 })['inline-size'] === '0.9166666875rem' && decl({ width: 11.375 })['inline-size'] === '0.7109375rem' && decl({ radius: 6.123456 })['border-radius'] === '6.123456px'
  // (never in exponent form, which the readers' length patterns do not take)
  && decl({ width: 0.00001 })['inline-size'] === '0.000000625rem' && decl({ width: 1e-12 })['inline-size'] === '0rem' && decl({ width: -8 })['inline-size'] === '-0.5rem');
// covers to-code: stroke-inside stroke-outside stroke-per-side strokes-in-layout var-color stroke-style
ok('an inside stroke out of layout is an inset ring; in layout, a border per side; outside, an outline taking no room (rule 63)',
  decl({ border: { color: 'C/line', width: 'Stroke/1' } })['box-shadow'] === 'inset 0 0 0 var(--stroke-1) var(--c-line)'
  && decl({ border: { color: 'C/line', width: [0, 0, 'Stroke/1', 0], sides: { top: 0, end: 0, bottom: 1, start: 0 }, inLayout: true } })['border-bottom'] === 'var(--stroke-1) solid var(--c-line)'
  && decl({ border: { color: 'C/line', width: 2, align: 'outside' } }).outline === '2px solid var(--c-line)');
// covers to-code: stroke-per-side stroke-weight
ok('a side\'s weight with no one width stated is the weight its side records, never 1', decl({ border: { color: 'C/line', sides: { top: 0, end: 0, bottom: 3, start: 0 } } })['box-shadow'] === 'inset 0 -3px 0 0 var(--c-line)');
// covers to-code: stroke-inside stroke-per-side effect-style
ok('one inside edge is one inset shadow shifted from that edge, beside the effect style', decl({ border: { color: 'C/line', width: [0, 0, 1, 0], sides: { bottom: 1 } }, shadow: 'Elevation/Raised' })['box-shadow'] === 'inset 0 -1px 0 0 var(--c-line), var(--elevation-raised)');
// a ring drawn as a box-shadow vanishes in forced colours, which keep borders and outlines: a transparent outline of its
// width beside it, where the shadow lands, which forced colours paint (figma-handoff, States the design lacks; 2026-12-03)
{ const inset = decl({ border: { color: 'C/line', width: 'Stroke/1' } });
  const halves = decl({ kind: 'graphic', width: 20, height: 20, border: { color: 'C/arc', width: 1.4933, align: 'center' } }, {});
  const outer = decl({ border: { color: 'C/line', width: 2, align: 'outside' }, shadow: 'Elevation/Raised' });
  // covers to-code: css-calc-tokens
  ok('a ring drawn as a box-shadow has a transparent outline of its width where it lands, for forced colours',
    inset.outline === 'var(--stroke-1) solid transparent' && inset['outline-offset'] === 'calc(-1 * var(--stroke-1))'
    && halves.outline === '1.4933px solid transparent' && halves['outline-offset'] === 'calc(1.4933px / -2)'
    && outer.outline === '2px solid transparent' && outer['outline-offset'] === '0', JSON.stringify([inset, halves, outer]));
  const edge = decl({ border: { color: 'C/line', width: [0, 0, 1, 0], sides: { bottom: 1 } } });
  ok('…never beside a ring on some sides (an outline draws all four) or an effect style alone',
    !('outline' in edge) && !('outline' in decl({ shadow: 'Elevation/Raised' })) && decl({ border: { color: 'C/line', width: 2, align: 'outside' } }).outline === '2px solid var(--c-line)'); }
const centred = decl({ position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'center', vertical: 'center' } });
// covers to-code: constraint-center
ok('a part centred out of the flow is pinned at the middle and moved back by half its size', centred['inset-inline-start'] === '50%' && centred.translate === 'calc(-50% * var(--inline-sign, 1)) -50%');
// right to left (report a2920d15): the inline inset is logical and translate physical, so the shift back on the inline axis
// is -50% by the direction's sign, which the base sets by :dir(); the block axis's stays -50%, and none where neither is centred
{ const { BASE, centresAcross } = await import('./to-code.mjs'), { INLINE_SIGNS } = await import('./rules.mjs');
  // (the sign in the component's own sheet, as a project includes that and nothing else of the toolkit's; where the
  // contract centres a layer across, in its anatomy, added or set by a variant, never elsewhere)
  const k = (anatomy, variants = []) => ({ contract: 1, component: 'Sg', props: {}, anatomy: { root: { kind: 'container', width: 40, height: 40 }, ...anatomy }, variants });
  const dot = (h) => ({ dot: { kind: 'graphic', parent: 'root', width: 8, height: 8, position: 'absolute', absolute: { x: 16, y: 16 }, constraints: { horizontal: h, vertical: 'center' } } });
  const sheet = (x) => toCss(x, 'sg', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // covers to-code: constraint-center
  ok('…the component\'s sheet sets the sign by :dir() where it centres a layer across, by its anatomy, a variant\'s add or set; the base and other sheets never',
    sheet(k(dot('center'))).includes(INLINE_SIGNS) && !sheet(k(dot('min'))).includes(INLINE_SIGNS) && !BASE.includes('--inline-sign')
    && centresAcross(k({}, [{ when: {}, add: dot('center') }])) && centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints.horizontal': 'center' } }]))
    && centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints': { horizontal: 'center', vertical: 'min' } } }])) && !centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints.vertical': 'center' } }])));
  const across = decl({ position: 'absolute', absolute: { x: 0, y: 4, end: 0 }, constraints: { horizontal: 'center', vertical: 'min' } }), down = decl({ position: 'absolute', absolute: { x: 4, y: 0, bottom: 0 }, constraints: { horizontal: 'min', vertical: 'center' } });
  // covers to-code: constraint-center
  ok('…on the inline axis by the direction\'s sign the base sets (1 left to right, -1 right to left), on the block axis -50% as it is',
    across.translate === 'calc(-50% * var(--inline-sign, 1)) 0' && down.translate === '0 -50%' && !('translate' in decl({ position: 'absolute', absolute: { x: 4, y: 4 } }))
    && INLINE_SIGNS.includes(':dir(ltr) { --inline-sign: 1; }') && INLINE_SIGNS.includes(':dir(rtl) { --inline-sign: -1; }'), JSON.stringify([across, down])); }
{ const sub = decl({ layout: { direction: 'column', gap: 0, padding: { top: 4, end: 0, bottom: 0, start: 0 } }, width: 0.001, height: 0.001 }, { holds: true, flow: true, row: false }), fits = decl({ layout: { direction: 'column', padding: { top: 4, bottom: 4 } }, height: 40 }, { holds: true, flow: true, row: false });
  ok('a size below its padding (a legacy frame 0.001 tall in 4 of padding) gives the excess back by its far margin, so its parent hugs its size, not its padding (figma-fact:fixed-size-clamped-to-padding)', sub['margin-block-end'] === '-0.2499375rem' && !('margin-inline-end' in sub) && !('margin-block-end' in fits), JSON.stringify(sub)); }
{ const neg = Object.fromEntries(declarations({ layout: { direction: 'row', gap: 0, padding: { start: 'space/negative-100', end: 4 } }, width: 2 }, { holds: true, flow: true, row: true }, { ...names, belowZero: ['space/negative-100'] }).decls);
  ok('…a padding side a token below 0 holds counts as 0 there, as it is written (that token at the start, 4 at the end, width 2: 2 given back)', neg['margin-inline-end'] === '-0.125rem', JSON.stringify(neg)); }
ok('smoothing is written to CSS as nothing, and is not unread either: a design-only finish (figma-fact:smoothing-drawn-closest-by-radius)', !('corner-shape' in decl({ radius: 8, smoothing: 0.6 })) && !('corner-shape' in decl({ smoothing: 0.6 })) && !declarations({ radius: 8, smoothing: 0.6 }, {}, names).unread.some((f) => /smoothing/.test(f)) && decl({ radius: 8, smoothing: 0.6 })['border-radius'] === decl({ radius: 8 })['border-radius']);
// covers to-code: absolute-in-auto-layout
ok('a box holding a part out of the flow is its containing block', decl({}, { anchors: true }).position === 'relative');
const { unread } = declarations({ background: 'GRADIENT_RADIAL', mystery: 1, parent: 'root', order: 2 }, {}, names);
ok('what CSS cannot say is named, the markup\'s own fields are not', unread.some((f) => /radial/.test(f)) && unread.includes('mystery') && !unread.includes('parent') && !unread.includes('order'));
// covers to-code: fill-image-fill fill-image-fit fill-image-tile css-fallback
ok('an image fill is the project\'s --image, sized as Figma fits it, over its colour; a clear pixel until it is given',
  /^var\(--image, url\("data:image\/gif;base64,[^"]+"\)\) center \/ contain no-repeat$/.test(decl({ background: 'IMAGE:FIT' }).background)
  && /cover no-repeat, var\(--c-soft\)$/.test(decl({ background: ['C/soft', 'IMAGE:FILL'] }).background) && / repeat$/.test(decl({ background: 'IMAGE:TILE' }).background));

// 2026-12-19: a text whose fills stack (an opaque one under a translucent token) wrote nothing, so the page read black:
// its fills are background layers (fillCss) clipped to the glyphs, the text itself clear (browser-fact:background-clip-text-unprefixed)
{ const t = decl({ kind: 'text', color: ['#d9d9d9', 'C/soft'] });
  ok('a text whose fills stack is written as their layers clipped to its glyphs, the text clear; one fill stays its colour',
    t.background === 'linear-gradient(var(--c-soft), var(--c-soft)), #d9d9d9' && t['background-clip'] === 'text' && t.color === 'transparent'
    && decl({ kind: 'text', color: 'C/soft' }).color === 'var(--c-soft)' && !('background-clip' in decl({ kind: 'text', color: 'C/soft' })), JSON.stringify(t)); }
// the rules: one per layer, saying only what it changes, the cascade rebuilding every combination
const chip = { contract: 1, component: 'Chip',
  props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md' }, selected: { type: 'boolean', default: false, axis: true },
    state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] }, disabled: { type: 'boolean', default: false, axis: true } },
  anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 'S/4' }, background: 'C/rest' }, label: { kind: 'text', parent: 'root', order: 0, typography: 'Label/md', color: 'T/base' } },
  variants: [{ when: { size: 'sm' }, set: { 'label.typography': 'Label/sm' } }, { when: { selected: true }, set: { 'root.background': 'C/on' } },
    { when: { state: 'hover' }, set: { 'root.background': 'C/hover' } }, { when: { disabled: true }, set: { 'root.opacity': 'State/Disabled/opacity' } },
    { when: { selected: true, state: 'hover' }, set: { 'root.background': 'C/on-hover' } }],
  invalid: [{ disabled: true, state: 'hover' }] };
under(chip, { checkedAxis: 'selected' });
// a part turned a quarter (a slider's track stood upright): Figma lays out its turned box and keeps its own width and
// height, so code wraps it in a box that takes its place in the parent's flow, sized on the parent's axes, and draws the
// part inside at its own size, centred and turned (a transform lays out nothing); unturned, the wrapper is no box at all
const upright = { contract: 1, component: 'Upright', props: { orientation: { type: 'enum', values: ['horizontal', 'vertical'], default: 'horizontal', figma: 'Orientation' } },
  anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 200, height: 16 }, track: { kind: 'container', parent: 'root', order: 0, width: 'fill', height: 16, background: 'C/x' } },
  variants: [{ when: { orientation: 'vertical' }, set: { 'root.layout': { direction: 'column' }, 'root.width': 16, 'root.height': 200, 'track.rotation': 90 } }] };
{ const t = toCss(upright, 'upright', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const base = ruleAt(t, '.ds-upright > [data-turn="track"]'), wrap = ruleAt(t, '.ds-upright:where([data-orientation="vertical"]) > [data-turn="track"]'), part = ruleAt(t, '.ds-upright:where([data-orientation="vertical"]) > [data-turn="track"] > .ds-upright__track');
  // covers to-code: rotation
  ok('a part turned a quarter is drawn in a wrapper that takes its place, sized on the parent\'s axes (its own width down a column), the part inside at its own size, centred and turned; unturned the wrapper is no box',
    base.display === 'contents' && wrap.display === 'block' && wrap['container-type'] === 'size' && wrap.flex === '1 1 0' && wrap['inline-size'] === '1rem'
    && part.position === 'absolute' && part['inline-size'] === '100cqh' && part.rotate === '-90deg' && part.translate === 'calc(-50% * var(--inline-sign, 1)) -50%'
    && selfCheck(upright).length === 0);
  // its own minimum goes to the wrapper on the swapped axis (its own width, down the column), where the zero minimum a fill
  // takes (bc39d74c) does not overwrite it; and a pointer state that takes the part away takes its wrapper too
  { const least = toCss({ ...upright, anatomy: { ...upright.anatomy, track: { ...upright.anatomy.track, minWidth: 100 } } }, 'upright', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
    const w = ruleAt(least, '.ds-upright:where([data-orientation="vertical"]) > [data-turn="track"]');
    ok('a turned part\'s own minimum is its wrapper\'s on the swapped axis, never written over by the zero minimum',
      w['min-block-size'] === '6.25rem' && selfCheck({ ...upright, anatomy: { ...upright.anatomy, track: { ...upright.anatomy.track, minWidth: 100 } } }).length === 0); }
  { const hover = { ...upright, props: { ...upright.props, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
      variants: [...upright.variants, { when: { state: 'hover' }, remove: ['track'] }] };
    const t2 = toCss(hover, 'upright', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
    ok('a pointer state that takes a turned part away hides its wrapper too, so no box keeps its room',
      has(t2, /:hover.*> \[data-turn="track"\]$/, { display: 'none' }) && selfCheck(hover).length === 0); }
  const slant = { ...upright, variants: [{ when: { orientation: 'vertical' }, set: { 'track.rotation': 45 } }] };
  ok('any other turn is turned in place, as before: no wrapper', !sheetRules(toCss(slant, 'upright')).some((r) => /data-turn/.test(r.sel))); }
// 2026-12-17 (report 143b6516): a part placed out of the flow, turned a quarter and stretched between its parent's edges
// (a vertical slider's row of stops, 354 by 4 turned 90, centred across and stretched top to bottom in a 44 by 354 box):
// Figma stretches it on its parent's axes, so its length grows with the parent (figma-fact:turned-stretch-grows-length),
// where both insets on the unturned box grew its thickness (a transform lays out nothing, css-transforms-1 §3). Its
// wrapper is placed instead, its box the one Figma measures (the walk's x and y, its far edges by its turned sizes),
// a size container, and the part inside sized by it, centred and turned; the same part placed but stretched nowhere, or
// unturned, is placed itself, as before
{ const stops = { kind: 'container', parent: 'root', order: 0, position: 'absolute', width: 'fill', height: 4, absolute: { x: 0, y: 20, end: 0, bottom: 20 }, constraints: { horizontal: 'stretch', vertical: 'center' }, background: 'C/x' };
  const rail = { contract: 1, component: 'Rail', props: { orientation: { type: 'enum', values: ['horizontal', 'vertical'], default: 'horizontal', figma: 'Orientation' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 354, height: 44 }, stops },
    variants: [{ when: { orientation: 'vertical' }, set: { 'root.layout': { direction: 'column' }, 'root.width': 44, 'root.height': 354, 'stops.rotation': 90, 'stops.width': 354, 'stops.height': 4, 'stops.absolute': { x: 20, y: 0, end: -330, bottom: 350 }, 'stops.constraints': { horizontal: 'center', vertical: 'stretch' } } }] };
  const t = toCss(rail, 'rail', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const base = ruleAt(t, '.ds-rail > [data-turn="stops"]'), wrap = ruleAt(t, '.ds-rail:where([data-orientation="vertical"]) > [data-turn="stops"]'), part = ruleAt(t, '.ds-rail:where([data-orientation="vertical"]) > [data-turn="stops"] > .ds-rail__stops');
  ok('a placed part turned a quarter and stretched is drawn in a wrapper placed as Figma measures it (its far edge its turned length\'s), a size container, the part inside at the wrapper\'s swapped sizes, centred and turned; unturned the wrapper is no box',
    base.display === 'contents' && wrap.display === 'block' && wrap['container-type'] === 'size' && wrap.position === 'absolute'
    && wrap['inset-block-start'] === '0' && wrap['inset-block-end'] === '0' && !('block-size' in wrap) && wrap['inline-size'] === '0.25rem' && wrap['inset-inline-start'] === 'round(50%, 1px)' && wrap.translate === 'calc(-50% * var(--inline-sign, 1)) 0'
    && ruleAt(t, '.ds-rail > [data-turn="stops"] > .ds-rail__stops').position === 'absolute' && !('position' in part) && part['inline-size'] === '100cqh' && part['block-size'] === '100cqw' && part.rotate === '-90deg' && part.translate === 'calc(-50% * var(--inline-sign, 1)) -50%'
    && part['inset-inline-start'] === '50%' && part['inset-block-start'] === '50%' && part['inset-inline-end'] === 'unset' && !('inset-block-end' in part)
    && selfCheck(rail).length === 0, JSON.stringify([base, wrap, part]));
  // (its own minimum goes to the wrapper on the swapped axis, as the flow's wrapper takes it, never dropped)
  const least = { ...rail, variants: [{ when: { orientation: 'vertical' }, set: { ...rail.variants[0].set, 'stops.minWidth': 300 } }] };
  ok('…its own minimum is its wrapper\'s on the swapped axis', ruleAt(toCss(least, 'rail', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), '.ds-rail:where([data-orientation="vertical"]) > [data-turn="stops"]')['min-block-size'] === '18.75rem');
  const unstretched = { ...rail, variants: [{ when: { orientation: 'vertical' }, set: { ...rail.variants[0].set, 'stops.constraints': { horizontal: 'center', vertical: 'center' } } }] };
  ok('…placed and turned but stretched nowhere, it is placed itself, as before: no wrapper', !sheetRules(toCss(unstretched, 'rail')).some((r) => /data-turn/.test(r.sel))); }
// 2026-12-17 (report c0995e3f): every constraint of a layer turned a quarter acts on its turned box on its parent's axes
// (figma-fact:turned-constraints-on-parent-axes): scaled, the turned box's share of the parent, so its wrapper takes
// the shares, the part inside sized by it; and turned by one variant (an orientation) and stretched or scaled by
// another (a fit), the combination holding both draws the wrapper, the part alone placed itself in each other one
{ const stops = { kind: 'container', parent: 'root', order: 0, position: 'absolute', width: 'fill', height: 4, absolute: { x: 0, y: 20, end: 0, bottom: 20 }, constraints: { horizontal: 'stretch', vertical: 'center' }, background: 'C/x' };
  const props = { orientation: { type: 'enum', values: ['horizontal', 'vertical'], default: 'horizontal', figma: 'Orientation' }, fit: { type: 'enum', values: ['hug', 'fill'], default: 'hug', figma: 'Fit' } };
  const turn = { when: { orientation: 'vertical' }, set: { 'root.layout': { direction: 'column' }, 'root.width': 44, 'root.height': 354, 'stops.rotation': 90, 'stops.width': 300, 'stops.height': 4, 'stops.absolute': { x: 20, y: 27, end: -276, bottom: 323 }, 'stops.constraints': { horizontal: 'center', vertical: 'min' } } };
  const rail = (vertical, split = true) => ({ contract: 1, component: 'Rail', props, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 354, height: 44 }, stops },
    variants: split ? [turn, { when: { fit: 'fill' }, set: { 'stops.constraints': { horizontal: 'center', vertical } } }] : [{ ...turn, set: { ...turn.set, 'stops.constraints': { horizontal: 'center', vertical } } }] });
  const N = { naming: { kind: 'class', prefix: 'ds-', part: '__' } }, both = '.ds-rail:where([data-orientation="vertical"]):where([data-fit="fill"]) > [data-turn="stops"]';
  const scaled = toCss(rail('scale', false), 'rail', N), wrap = ruleAt(scaled, '.ds-rail:where([data-orientation="vertical"]) > [data-turn="stops"]');
  ok('a placed part turned a quarter and scaled is drawn in a wrapper that takes the turned box\'s shares of the parent (27 and 300 of 354), the part inside at its swapped sizes',
    wrap.display === 'block' && wrap['container-type'] === 'size' && wrap.position === 'absolute' && wrap['inset-block-start'] === '7.627119%' && wrap['block-size'] === '84.745763%' && wrap['inline-size'] === '0.25rem'
    && ruleAt(scaled, '.ds-rail:where([data-orientation="vertical"]) > [data-turn="stops"] > .ds-rail__stops')['inline-size'] === '100cqh' && selfCheck(rail('scale', false)).length === 0, JSON.stringify(wrap));
  for (const v of ['stretch', 'scale']) {
    const c = rail(v), t = toCss(c, 'rail', N), w = ruleAt(t, both), part = ruleAt(t, `${both} > .ds-rail__stops`);
    ok(`…turned by one variant and ${v === 'stretch' ? 'stretched' : 'scaled'} by another: the combination holding both draws the wrapper, placed, the part inside; the turned one alone stays placed itself`,
      w.display === 'block' && w.position === 'absolute' && (v === 'stretch' ? w['inset-block-end'] === '1.6875rem' : w['block-size'] === '84.745763%') && part['block-size'] === '100cqw'
      && ruleAt(t, '.ds-rail > [data-turn="stops"]').display === 'contents' && !sheetRules(t).some((r) => /data-orientation="vertical"\]\) > \[data-turn="stops"\]$/.test(r.sel) && r.d.display === 'block') && selfCheck(c).length === 0, JSON.stringify([w, part]));
  }
  // (two variants whose props never meet, one turning it and one stretching it at another value of the same prop: no
  // combination holds both, so no wrapper)
  const apart = { ...rail('stretch'), variants: [turn, { when: { orientation: 'horizontal' }, set: { 'stops.constraints': { horizontal: 'center', vertical: 'stretch' } } }] };
  ok('…turned at one value of a prop and stretched at another: never both, no wrapper', !sheetRules(toCss(apart, 'rail')).some((r) => /data-turn/.test(r.sel)));
  // (and where a third variant, holding at both, undoes the stretch, the combination drawn whole is not stretched: no
  // wrapper, the part's rules where markup with none reaches them; review of 2026-12-17)
  const undone = { ...rail('stretch'), variants: [...rail('stretch').variants, { when: { orientation: 'vertical', fit: 'fill' }, set: { 'stops.constraints': { horizontal: 'center', vertical: 'min' } } }] };
  ok('…a third variant undoing the stretch where both hold: no wrapper', !sheetRules(toCss(undone, 'rail')).some((r) => /data-turn/.test(r.sel)));
  // (the turn, the place and the stretch each said by a variant of its own: the one combination holding all three draws the
  // wrapper, as it does where a fourth undoes the stretch at another value alone; never where the contract says that
  // combination is not drawn, and still where it says so of one value of a prop that has nothing to do with the part;
  // report a5ed64d7)
  const { position, absolute, constraints, ...flowing } = stops, over = { x: 20, y: 27, end: -276, bottom: 323 };
  const three = { ...rail('stretch'), props: { ...props, place: { type: 'enum', values: ['flow', 'over'], default: 'flow', figma: 'Place' }, tone: { type: 'enum', values: ['plain', 'loud'], default: 'plain', figma: 'Tone' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 354, height: 44 }, stops: { ...flowing, width: 300 } },
    variants: [{ when: { orientation: 'vertical' }, set: { 'root.width': 44, 'root.height': 354, 'stops.rotation': 90 } },
      { when: { place: 'over' }, set: { 'stops.position': 'absolute', 'stops.absolute': over, 'stops.constraints': { horizontal: 'center', vertical: 'min' } } },
      { when: { fit: 'fill' }, set: { 'stops.constraints': { horizontal: 'center', vertical: 'stretch' } } },
      { when: { tone: 'loud' }, set: { 'root.background': 'C/y' } }] };
  const wraps = (c) => sheetRules(toCss(c, 'rail', N)).some((r) => /data-turn/.test(r.sel)), all3 = { orientation: 'vertical', place: 'over', fit: 'fill' };
  const w3 = ruleAt(toCss(three, 'rail', N), '.ds-rail:where([data-fit="fill"]):where([data-orientation="vertical"]):where([data-place="over"]) > [data-turn="stops"]');
  ok('…turned, placed and stretched each by a variant of its own: the combination holding all three draws the wrapper', w3.position === 'absolute' && w3['inset-block-end'] === '1.6875rem' && selfCheck(three).length === 0, JSON.stringify(w3));
  ok('…and none where the contract never draws that combination, whatever another prop says', !wraps({ ...three, invalid: [all3] }) && !wraps({ ...three, invalid: [{ ...all3, tone: 'plain' }, { ...all3, tone: 'loud' }] }));
  ok('…but one where it is left out at the default of a prop that says nothing of the part, and drawn at its other value', wraps({ ...three, invalid: [{ ...all3, tone: 'plain' }] })); }
// 2026-12-20: a holder that resizes a placed component's part turned a quarter, scaled across and centred down (a
// button's spinner arc drawn 21.76 where its component's is 14.5): the wrapper is the box that lays the part out, so its
// sizes read the part's hooks, the holder's value on the parent's axes (turnedBox, its own width the wrapper's height),
// and the part inside stays at the wrapper's swapped sizes; the hook reached only the part, the wrapper kept 14.5
{ const spin = { contract: 1, component: 'Spin', folder: 'spin', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 },
    arc: { kind: 'graphic', parent: 'root', order: 0, width: 12, height: 4, rotation: 90, position: 'absolute', absolute: { x: 6, y: 2, end: -2, bottom: 10 }, constraints: { horizontal: 'scale', vertical: 'center' }, background: '#000' } }, variants: [] };
  const hold = { contract: 1, component: 'Hold', folder: 'hold', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } },
    sp: { kind: 'instance', parent: 'root', order: 0, component: 'Spin', key: 's', width: 24, height: 24 },
    'sp/arc': { kind: 'graphic', parent: 'sp', order: 0, width: 18, height: 6, rotation: 90, background: '#000' } }, variants: [] };
  const library = { Spin: spin, Hold: hold }, N = { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library };
  const own = toCss(spin, 'spin', N), held = toCss(hold, 'hold', N);
  const rawAt = (css, sel) => Object.assign({}, ...sheetRules(css).filter((r) => r.sel === sel).map((r) => r.raw));
  const wrap = rawAt(own, '.ds-spin > [data-turn="arc"]'), part = rawAt(own, '.ds-spin > [data-turn="arc"] > .ds-spin__arc'), sp = rawAt(held, '.ds-hold > .ds-hold__sp');
  ok('a holder resizing a placed component\'s turned, scaled part resizes its wrapper: the wrapper reads the part\'s size hook, set to the part\'s width on the parent\'s block axis; the part inside keeps the wrapper\'s swapped sizes',
    wrap['block-size'] === 'var(--ds-spin__arc__block-size, 0.75rem)' && wrap['inline-size'] === '25%' && part['block-size'] === '100cqw' && part['inline-size'] === '100cqh'
    && sp['--ds-spin__arc__block-size'] === 'var(--ds-hold__sp-arc__block-size, 1.125rem)' && !('--ds-spin__arc__inline-size' in sp), JSON.stringify([wrap, part]) + held);
  // (review of 4ab274473: only where the combination places the turn; one that turns the part in the flow keeps the
  // part's own hooks on the part, its wrapper on swapped axes reading none, or a holder's value sized both, crossed;
  // and the part inside a placed turn reads none in either)
  const both = { ...spin, props: { mode: { type: 'enum', values: ['flow', 'placed'], default: 'flow', figma: 'Mode' } },
    anatomy: { root: { kind: 'container', width: 16, height: 16, layout: { direction: 'row' } }, arc: { kind: 'graphic', parent: 'root', order: 0, width: 12, height: 4, rotation: 90, background: '#000' } },
    variants: [{ when: { mode: 'placed' }, set: { 'arc.position': 'absolute', 'arc.absolute': spin.anatomy.arc.absolute, 'arc.constraints': spin.anatomy.arc.constraints } }] };
  const css2 = toCss(both, 'spin', { ...N, library: { Spin: both, Hold: hold } });
  const fw = rawAt(css2, '.ds-spin > [data-turn="arc"]'), fp = rawAt(css2, '.ds-spin > [data-turn="arc"] > .ds-spin__arc');
  const pw = rawAt(css2, '.ds-spin:where([data-mode="placed"]) > [data-turn="arc"]'), pp = rawAt(css2, '.ds-spin:where([data-mode="placed"]) > [data-turn="arc"] > .ds-spin__arc');
  const sizes = (r) => Object.entries(r).filter(([q]) => /(inline|block)-size$/.test(q)).map(([, v]) => v);
  ok('…turned in the flow in one combination and placed in another: the flow\'s wrapper reads no hook of the part, the part does; the placed one\'s wrapper reads it, the part inside none',
    sizes(fw).length && !sizes(fw).some((v) => /--ds-spin__arc/.test(v)) && sizes(fp).some((v) => /--ds-spin__arc/.test(v))
    && /--ds-spin__arc__block-size/.test(pw['block-size'] || '') && !sizes(pp).some((v) => /--ds-spin__arc/.test(v)), JSON.stringify([fw, fp, pw, pp])); }
// an overlapping group (a gap below 0) the design stacks first on top: each child says its place by z-index, the first
// highest, the box isolated; the same group stacked last on top writes none
// 2026-12-10: and a group apart (a gap of 0 or more) stacked first on top says it the same way, so the reading reads its
// stacking rather than take it from the design (from-code stackLikeDesign); a box of one child has no order to say it by
{ const pile = (gap, top) => ({ contract: 1, component: 'Pile', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap, ...(top && { firstOnTop: true }) } },
    a: { kind: 'graphic', parent: 'root', order: 0, width: 8, height: 8 }, b: { kind: 'graphic', parent: 'root', order: 1, width: 8, height: 8 }, c: { kind: 'graphic', parent: 'root', order: 2, width: 8, height: 8 } } });
  const css = (g, top) => toCss(pile(g, top), 'pile', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const rule = ruleAt;
  const top = css(-4, true);
  // covers to-code: reverse-z-index css-z-index
  ok('an overlapping group stacked first on top says it by z-index, the first highest; last on top says none',
    rule(top, '.ds-pile > .ds-pile__a')['z-index'] === '3' && rule(top, '.ds-pile > .ds-pile__c')['z-index'] === '1' && rule(top, '.ds-pile').isolation === 'isolate' && !sets(top, 'firstOnTop')
    && !sets(css(-4, false), 'z-index') && !sets(css(4, false), 'z-index'));
  { const apart = css(4, true), one = { ...pile(4, true) }; one.anatomy = { root: one.anatomy.root, a: one.anatomy.a };
    const lone = toCss(one, 'pile', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
    ok('…a group apart stacked first on top says it by z-index all the same, the first highest; a box of one child says none, its stacking named unwritten',
      rule(apart, '.ds-pile > .ds-pile__a')['z-index'] === '3' && rule(apart, '.ds-pile > .ds-pile__c')['z-index'] === '1' && rule(apart, '.ds-pile').isolation === 'isolate' && !sets(apart, 'firstOnTop')
      && !sets(lone, 'z-index') && /layout\.firstOnTop on root\b/.test(lone)); }
  // (review of 2026-12-10: two layers that each add one child draw both at once, so the box is restacked by its children
  // in any form, never by one layer's count)
  { const g = (o) => ({ kind: 'graphic', parent: 'root', order: o, width: 8, height: 8 });
    const pair = { contract: 1, component: 'Pile', props: { a: { type: 'boolean', default: false }, b: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4, firstOnTop: true } } },
      variants: [{ when: { a: true }, add: { x: g(0) } }, { when: { b: true }, add: { y: g(1) } }] };
    const { restacked } = await import('./to-code.mjs');
    ok('…a box whose two children two layers add, drawn together at one combination, is restacked', restacked(pair).has('root'));
    // (S2 I9: a tab's indicator out of the flow, which one prop adds, under a badge in the flow another adds, the two
    // ranked by a variant of both props: the browser paints the indicator over the badge, so the box is restacked)
    const tab = { contract: 1, component: 'Tab', props: { sel: { type: 'boolean', default: false }, badge: { type: 'boolean', default: false } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 } }, label: { kind: 'text', parent: 'root', order: 0 } },
      variants: [{ when: { sel: true }, add: { ind: { kind: 'container', parent: 'root', order: 1, position: 'absolute', width: 8, height: 2, absolute: { x: 0, y: 0 } } } },
        { when: { badge: true }, add: { b: { kind: 'container', parent: 'root', order: 1, width: 8, height: 8 } } },
        { when: { sel: true, badge: true }, set: { 'b.order': 2 } }] };
    ok('…a box whose part out of the flow one layer adds, ranked under a part in the flow another adds by a variant of both, is restacked', restacked(tab).has('root')); }
  // 2026-11-30: a gap bound to a token is read by its value, the token build's (settings belowZero), never by its name:
  // one below 0 restacks the group as a number would, its name saying no number (space/negative-100); one the build does
  // not give below 0 does not; and derive's overlaps reads it the same way, by the names given or the contract's library's
  { const neg = 'space/negative-100', own = { ...HOUSE, belowZero: [neg] }, tok = toCss(pile(neg, true), 'pile', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: own });
    const { overlaps } = createRequire(import.meta.url)('./derive.cjs');
    // covers to-code: negative-gap
    // (2026-12-10: a group stacked first on top is restacked whatever its gap, so the restack no longer tells the token's
    // value; the sheet's pull-backs below do, and derive's overlaps here)
    ok('a gap token the token build gives below 0 is read by its value, its name saying none; not one it does not, nor by default',
      rule(tok, '.ds-pile > .ds-pile__a')['z-index'] === '3'
      && overlaps({}, 'root', pile(neg, true), [neg]) && !overlaps({}, 'root', pile(neg, true), []) && !overlaps({}, 'root', pile(neg, true)), tok);
    // (and the sheet says that gap as a number below 0 is said: no gap line, which CSS drops as invalid, but each child
    // after the first pulling back by it, the first by 0; review of 2026-11-30)
    const sheet = (names) => toCss(pile(neg, false), 'pile', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: { ...HOUSE, belowZero: names } });
    const pulled = sheet([neg]), spaced = sheet([]);
    // covers to-code: negative-gap
    ok('a gap token the token build gives below 0 is said by pull-backs, never a gap line; one it does not by a gap line',
      !('gap' in rule(pulled, '.ds-pile')) && rule(pulled, '.ds-pile > .ds-pile__b')['margin-inline-start'] === 'var(--space-negative-100)' && rule(pulled, '.ds-pile > .ds-pile__a')['margin-inline-start'] === '0'
      && rule(spaced, '.ds-pile').gap === 'var(--space-negative-100)' && !sets(spaced, 'margin-inline-start'), pulled);
    // (and from the settings handed in alone, never a module's state: the CLI's self-check reads the rules outside the
    // token-name wrapper, so they are the same in it and out; review of 2026-11-30)
    { const { withTokenNames } = await import('./to-code.mjs'), own2 = { ...HOUSE, belowZero: [neg], prefixedTokens: [] }, c2 = pile(neg, false);
      const flat = (r) => JSON.stringify(r, (k, v) => (v instanceof Map ? [...v] : v instanceof Set ? [...v] : v));
      const out = flat(rulesOf(c2, undefined, own2)), inside = flat(withTokenNames(c2, own2, () => rulesOf(c2, undefined, own2)).out);
      ok('rulesOf gives the same rules inside the token-name wrapper and outside it, a gap token below 0 as pull-backs either way',
        out === inside && !/"gap"/.test(out) && /margin-inline-start/.test(out), out.slice(0, 400)); }
    // (a placed component's override says the gap by its own library's settings (placedSettings), an instance the library
    // does not hold by this sheet's; review of 2026-11-30)
    { const stack = { contract: 1, component: 'Stack', folder: 'stack', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 } }, a: { kind: 'graphic', parent: 'root', order: 0, width: 8, height: 8 }, b: { kind: 'graphic', parent: 'root', order: 1, width: 8, height: 8 } }, variants: [] };
      const host = (comp) => ({ contract: 1, component: 'Host', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, inst: { kind: 'instance', parent: 'root', order: 0, component: comp, key: 'k', layout: { direction: 'row', gap: neg } } }, variants: [] });
      const mains = (theirs) => Object.assign((q) => (q === 'Stack' ? stack : null), { settingsOf: () => theirs });
      const naming = { kind: 'class', prefix: 'ds-', part: '__' };
      const placed = (theirs) => toCss(host('Stack'), 'host', { naming, mains: mains(theirs), settings: { ...HOUSE } });
      const unheld = (mine) => toCss(host('Ghost'), 'host', { naming, mains: mains(HOUSE), settings: mine });
      ok('a placed component\'s override says a gap token below 0 by that component\'s library\'s settings, an unheld instance by the sheet\'s: no gap line',
        !has(placed({ ...HOUSE, belowZero: [neg] }), '.ds-host > .ds-host__inst', { gap: /^var\(--space-negative-100\)/ }) && has(placed({ ...HOUSE }), '.ds-host > .ds-host__inst', { gap: /^var\(--space-negative-100\)/ })
        && !has(unheld({ ...HOUSE, belowZero: [neg] }), '.ds-host > .ds-host__inst', { gap: /^var\(--space-negative-100\)/ }) && has(unheld({ ...HOUSE }), '.ds-host > .ds-host__inst', { gap: /^var\(--space-negative-100\)/ }), placed({ ...HOUSE }) + unheld({ ...HOUSE })); }
    // (an instance the library does not hold, inside a placed component, overridden here: said by that placed component's
    // library's settings, whose sheet it sits in; and what a placed part's override ever changes, by the settings asked
    // under, never the first answer kept; review of 2026-11-30)
    { const { everInside } = await import('./to-code.mjs'), naming = { kind: 'class', prefix: 'ds-', part: '__' };
      const stack = { contract: 1, component: 'Stack', folder: 'stack', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, g: { kind: 'instance', parent: 'root', order: 0, component: 'Ghost', key: 'g', layout: { direction: 'row', gap: 4 } } }, variants: [] };
      const host = () => ({ contract: 1, component: 'Host', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, inst: { kind: 'instance', parent: 'root', order: 0, component: 'Stack', key: 'k' }, 'inst/g': { kind: 'instance', parent: 'inst', order: 0, component: 'Ghost', key: 'g', layout: { direction: 'row', gap: neg } } }, variants: [] });
      const mains = (theirs) => Object.assign((q) => (q === 'Stack' ? stack : null), { settingsOf: () => theirs });
      const css = (theirs, mine) => toCss(host(), 'host', { naming, mains: mains(theirs), settings: mine });
      ok('an unheld instance inside a placed component, overridden, says its gap by the placed component\'s library\'s settings',
        !holds(css({ ...HOUSE, belowZero: [neg] }, { ...HOUSE }), 'gap', /^var/) && holds(css({ ...HOUSE }, { ...HOUSE, belowZero: [neg] }), 'gap', /^var/));
      const boxed = { ...stack, anatomy: { root: stack.anatomy.root, box: { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row', gap: neg } }, a: { kind: 'graphic', parent: 'box', order: 0, width: 8, height: 8 } } };
      const over = { contract: 1, component: 'Host', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, inst: { kind: 'instance', parent: 'root', order: 0, component: 'Stack', key: 'k' }, 'inst/box': { kind: 'container', parent: 'inst', order: 0, layout: { direction: 'row', gap: -4 } } }, variants: [] };
      const m2 = (q) => (q === 'Stack' ? boxed : null);
      ok('what a placed part\'s override ever changes is answered per settings: the same contract under two, each its own',
        [...everInside(over, 'inst/box', m2, { ...HOUSE, belowZero: [neg] })].length === 0 && [...everInside(over, 'inst/box', m2, { ...HOUSE })].includes('gap')); }
    // (a glyph that scales both ways in a placed component, the instance drawn smaller and the glyph at the share of it the
    // component gives, its place left out as the design leaves it: the same share, never a fixed size the instance overrides)
    { const { everInside } = await import('./to-code.mjs');
      const av = { contract: 1, component: 'Av', folder: 'av', props: {}, anatomy: { root: { kind: 'container', width: 40, height: 40 }, glyph: { kind: 'graphic', parent: 'root', order: 0, width: 28, height: 20, constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 6, y: 10 }, background: '#000' } }, variants: [] };
      const chip = { contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, av: { kind: 'instance', parent: 'root', order: 0, component: 'Av', key: 'a', width: 24, height: 24 }, 'av/glyph': { kind: 'graphic', parent: 'av', order: 0, width: 16.8, height: 12, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#000' } }, variants: [] };
      const ps = [...everInside(chip, 'av/glyph', (q) => (q === 'Av' ? av : null))];
      ok('a glyph scaling both ways in a placed component, drawn at the instance\'s size, overrides no size of it', !ps.includes('inline-size') && !ps.includes('block-size'), ps.join(' ')); }
    // (and the instance's size its own: one that fills has no number known here, so a part it draws narrower than the component's
    // keeps its own length, never a share of the component's size; one that states none is at its component's size, as Figma
    // draws it, so a part scaling with it keeps the component's share and is overridden in no size)
    { const naming = { kind: 'class', prefix: 'ds-', part: '__' };
      const row = { contract: 1, component: 'Row', folder: 'row', props: {}, anatomy: { root: { kind: 'container', width: 360, height: 56, layout: { direction: 'row' } }, wash: { kind: 'graphic', parent: 'root', order: 0, width: 360, height: 56, position: 'absolute', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: '#000' } }, variants: [] };
      const listOf = (width, wash) => ({ contract: 1, component: 'List', props: {}, anatomy: { root: { kind: 'container', width: 312, layout: { direction: 'column' } }, r: { kind: 'instance', parent: 'root', order: 0, component: 'Row', key: 'r', ...(width && { width }) }, 'r/wash': { kind: 'graphic', parent: 'r', order: 0, height: 56, constraints: { horizontal: 'scale', vertical: 'scale' }, ...wash } }, variants: [] });
      const out = toCss(listOf('fill', { width: 312, background: '#000' }), 'list', { naming, mains: (q) => (q === 'Row' ? row : null) });
      ok('a part of a placed component that fills, drawn narrower than the component\'s, keeps its own length', /19\.5rem/.test(out) && !/86\.66/.test(out));
      const at = toCss(listOf(null, { width: 360, background: '#f00' }), 'list', { naming, mains: (q) => (q === 'Row' ? row : null) });
      ok('…one in an instance stating no size, at its component\'s, recoloured, is overridden in its colour alone', /wash__background/.test(at) && !/wash__(inline|block)-size/.test(at), at);
      // (but a part the instance states pinned flush to both edges of a scaling parent, offsets and far edges 0, is the whole
      // of it however the instance is sized: 100%, the component's own share, never the length it measured)
      const flush = toCss(listOf('fill', { width: 312, height: 56, position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, background: '#000' }), 'list', { naming, mains: (q) => (q === 'Row' ? row : null) });
      ok('a part a filling instance states flush to its parent on both edges is no fixed length', !/wash__inline-size/.test(flush), flush);
      const third = toCss(listOf('fill', { width: 333.333333, height: 56, position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, background: '#000' }), 'list', { naming, mains: (q) => (q === 'Row' ? row : null) });
      ok('…and its share is not drifted by rounding the parent\'s size', !/100\.0001%/.test(third) && !/wash__inline-size/.test(third), third); }
    const { belowZeroOf, tokenRangeOf } = createRequire(import.meta.url)('../snapshot/projects.cjs');
    ok('tokenRangeOf: each number token\'s least and most across modes, a colour never',
      JSON.stringify(tokenRangeOf({ collections: { a: { values: { light: { 'space/100': 8, 'c/x': '#000' }, dense: { 'space/100': 4 } } }, b: { values: { one: { 'size/x': -2 } } } } })) === JSON.stringify({ 'space/100': [4, 8], 'size/x': [-2, -2] }));
    ok('the settings\' belowZero: the number tokens a snapshot gives below 0 in some mode, by name, a colour or a positive one never',
      JSON.stringify(belowZeroOf({ collections: { a: { values: { light: { [neg]: -4, 'space/100': 8, 'c/x': '#000' }, dense: { 'space/050': -2, 'space/100': 4 } } } } })) === JSON.stringify(['space/050', neg])); }
  // (a variant that sets only the gap, by a dotted path, makes the group overlap there: said so too)
  const tight = { ...pile(4, true), props: { tight: { type: 'boolean', default: false, figma: 'Tight' } }, variants: [{ when: { tight: true }, set: { 'root.layout.gap': -4 } }] };
  // covers to-code: negative-gap
  ok('a gap a variant sets below 0 by a dotted path restacks the group as a whole layout would', holds(toCss(tight, 'pile', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), 'z-index', '3'));
  // (and each child says its place in the design by order too, a part out of the flow as well: the one reference a
  // reading has for which way the z-index counts where the flow holds a single child)
  const lone = { ...pile(0, true), anatomy: { ...pile(0, true).anatomy, b: { ...pile(0, true).anatomy.b, position: 'absolute' }, c: { ...pile(0, true).anatomy.c, position: 'absolute' } } };
  const lcss = toCss(lone, 'pile', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('a restacked box\'s children say their place in the design by order as well, those out of the flow too',
    rule(lcss, '.ds-pile > .ds-pile__a')['order'] === '1' && rule(lcss, '.ds-pile > .ds-pile__c')['order'] === '3' && rule(lcss, '.ds-pile > .ds-pile__c')['z-index'] === '1', lcss);
  const g = (parent, o, abs) => ({ kind: 'graphic', parent, order: o, width: 8, height: 8, ...(abs && { position: 'absolute', absolute: { x: 0, y: 0 } }) });
  // (one child left in the flow only where two variants combine is lone there too: judged by combination, as drawn)
  const both = { contract: 1, component: 'Both', props: { x: { type: 'boolean', default: false, figma: 'X' }, y: { type: 'boolean', default: false, figma: 'Y' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4, firstOnTop: true } }, a: g('root', 0), b: g('root', 1), c: g('root', 2), bg: g('root', 3, true) },
    variants: [{ when: { x: true }, remove: ['a'] }, { when: { y: true }, remove: ['b'] }] };
  ok('a box two variants together leave one child in the flow says each child\'s place by order', rule(toCss(both, 'both', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), '.ds-both > .ds-both__bg')['order'] === '4');
  // (a box stacked first on top whose children can overlap says it by z-index though the browser would paint them so
  // already: the only way a reading tells which way the design numbers them)
  const over = { contract: 1, component: 'Over', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', firstOnTop: true } }, icon: { kind: 'graphic', parent: 'root', order: 0, width: 8, height: 8, position: 'absolute', absolute: { x: 0, y: 0 } }, text: { kind: 'graphic', parent: 'root', order: 1, width: 8, height: 8 } } };
  const ocss = toCss(over, 'over', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('a box stacked first on top whose children can overlap says so by z-index where the browser already paints them so', rule(ocss, '.ds-over > .ds-over__icon')['z-index'] === '2' && rule(ocss, '.ds-over > .ds-over__text')['z-index'] === '1', ocss);
  // (so does a holder where it takes a part out of a box a placed component restacks, leaving one child in its flow: a
  // field that hides its icons at open, between its text and its background)
  const lay = { direction: 'row', gap: 4, firstOnTop: true };
  const held = { contract: 1, component: 'Held', folder: 'held', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', layout: lay }, 'box/a': g('box', 0), 'box/i': g('box', 1), 'box/bg': g('box', 2, true) } };
  const field = { contract: 1, component: 'Field', props: { open: { type: 'boolean', default: false, figma: 'Open' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, p: { kind: 'instance', parent: 'root', order: 0, component: 'Held', key: 'k' }, 'p/box': { kind: 'container', parent: 'p', order: 0, layout: lay }, 'p/box/a': g('p/box', 0), 'p/box/i': g('p/box', 1), 'p/box/bg': g('p/box', 2, true) },
    variants: [{ when: { open: true }, remove: ['p/box/i'] }] };
  const fcss = toCss(field, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : null) });
  // (and a copy the holder draws itself where a variant opens the instance into a container of its own: stacked as the
  // holder's own box, by the same z-index and order, never left to a sheet that no longer reaches it)
  const opened = { ...field, props: { ...field.props, ro: { type: 'boolean', default: false, figma: 'Read only' } }, variants: [...field.variants, { when: { ro: true }, set: { 'p.kind': 'container', 'p.component': null, 'p.key': null } }] };
  const rcss = toCss(opened, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : null) });
  const roRule = (part) => rule(rcss, `.ds-field:where([data-ro]:not([data-ro="false"])) > .ds-field__p > .ds-held__box > .ds-held__${part}`);
  ok('a copy the holder draws itself stacks its first-on-top box by z-index as its own', roRule('a')['z-index'] === '3' && roRule('bg')['z-index'] === '1' && rule(rcss, '.ds-field:where([data-ro]:not([data-ro="false"])) > .ds-field__p > .ds-held__box')['isolation'] === 'isolate', rcss);
  // (one a variant adds, its parts too, and a later variant opens: the copy read whole at that combination)
  const late = { ...opened, props: { ...opened.props, inl: { type: 'boolean', default: false, figma: 'Inline' } }, anatomy: { root: opened.anatomy.root },
    variants: [{ when: { inl: true }, add: Object.fromEntries(Object.entries(opened.anatomy).filter(([k]) => k !== 'root')) }, { when: { inl: true, ro: true }, set: { 'p.kind': 'container', 'p.component': null, 'p.key': null } }] };
  const lcss2 = toCss(late, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : null) });
  // (and a variant that does not open the instance itself, but draws where another does: the copy is read whole there
  // too, its background set out of the flow only there)
  const plain = { contract: 1, component: 'Held', folder: 'held', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', layout: { direction: 'row', gap: 4 } }, 'box/bg': g('box', 0), 'box/a': g('box', 1) } };
  const shut = { contract: 1, component: 'Field', props: { ro: { type: 'boolean', default: false, figma: 'Read only' }, x: { type: 'boolean', default: false, figma: 'X' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, p: { kind: 'instance', parent: 'root', order: 0, component: 'Held', key: 'k' }, 'p/box': { kind: 'container', parent: 'p', order: 0, layout: { direction: 'row', gap: 4 } }, 'p/box/bg': g('p/box', 0), 'p/box/a': g('p/box', 1) },
    variants: [{ when: { ro: true }, set: { 'p.kind': 'container', 'p.component': null, 'p.key': null } }, { when: { ro: true, x: true }, set: { 'p/box/bg.position': 'absolute', 'p/box/bg.absolute': { x: 0, y: 0 } } }] };
  const scss = toCss(shut, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? plain : null) });
  ok('a copy another variant opens is restacked where a variant of its own sets a part out of the flow there', has(scss, /> \.ds-held__box$/, { isolation: 'isolate' }) && has(scss, /> \.ds-held__box > \.ds-held__bg$/, { 'z-index': '1' }), scss);
  // (a part set out of the flow under one prop, in a copy another prop opens: read at the combination of the two)
  const pair = { ...shut, variants: [shut.variants[0], { when: { x: true }, set: { 'p/box/bg.position': 'absolute', 'p/box/bg.absolute': { x: 0, y: 0 } } }] };
  const pcss = toCss(pair, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? plain : null) });
  ok('a copy one prop opens is restacked where another prop sets a part of it out of the flow, at the two together', has(pcss, /> \.ds-held__box$/, { isolation: 'isolate' }) && sets(pcss, 'z-index', /> \.ds-held__box/), pcss);
  // (a child of the copy positioned to anchor a part another layer adds there paints with the positioned ones: read off
  // the copy as drawn, so a background already under it is not restacked)
  const anchor = { ...shut, anatomy: { ...shut.anatomy, 'p/box/bg': g('p/box', 0, true) }, variants: [shut.variants[0], { when: { ro: true }, add: { 'p/box/a/dot': g('p/box/a', 0, true) } }] };
  const acss = toCss(anchor, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? { ...plain, anatomy: { ...plain.anatomy, 'box/bg': g('box', 0, true) } } : null) });
  ok('a copy\'s child that anchors a part another layer adds there is positioned, so nothing is restacked', !sets(acss, 'z-index', /data-ro/), acss);
  // (a copy opened into a container whose first-on-top box holds a part spilling deeper down: its parts are all inside
  // the placed component, and spill as this contract's own do)
  const deep = { contract: 1, component: 'Held', folder: 'held', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, box: { kind: 'container', parent: 'root', layout: lay }, 'box/a': { kind: 'container', parent: 'box', order: 0 }, 'box/b': g('box', 1) } };
  const spillIn = { ...shut, anatomy: { root: shut.anatomy.root, p: shut.anatomy.p, 'p/box': { kind: 'container', parent: 'p', order: 0, layout: lay }, 'p/box/a': { kind: 'container', parent: 'p/box', order: 0 }, 'p/box/b': g('p/box', 1) },
    variants: [shut.variants[0], { when: { ro: true }, add: { 'p/box/a/menu': { kind: 'graphic', parent: 'p/box/a', order: 0, position: 'absolute', absolute: { x: 0, y: 40 }, width: 8, height: 80 } } }] };
  const dcss = toCss(spillIn, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? deep : null) });
  ok('a copy opened into a container restacks its box where a part spills from deeper down', has(dcss, /\[data-ro\][^{]*\.ds-held__box$/, { 'isolation': 'isolate' }) && has(dcss, /\[data-ro\][^{]*\.ds-held__a$/, { 'z-index': '2' }), dcss);
  ok('a copy a later variant opens of an instance another variant adds stacks by z-index as its own', has(lcss2.split('[data-ro]').slice(1).join(''), /\.ds-held__a$/, { 'z-index': '3' }), lcss2);
  ok('a holder that leaves one child in the flow of a box a placed component restacks says each one\'s place by order, at every combination',
    rule(fcss, '.ds-field > .ds-field__p > .ds-held__a')['order'] === '1' && rule(fcss, '.ds-field > .ds-field__p > .ds-held__i')['order'] === '2' && rule(fcss, '.ds-field:where([data-open]:not([data-open="false"])) > .ds-field__p > .ds-held__bg')['order'] === '2', fcss);
  // (but a child the holder leaves unsaid is still the placed component's own, in the same flow: a holder listing one
  // of two leaves the box two, so no order moves the placed component's parts; 2026-12-19, a reading's base that left
  // out a part only other states add)
  const unsaid = { ...field, anatomy: Object.fromEntries(Object.entries(field.anatomy).filter(([k]) => k !== 'p/box/i')), variants: [] };
  const ucss = toCss(unsaid, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : null) });
  ok('…a child the holder leaves unsaid counts in the placed component\'s flow: no order where the box holds two', !sets(ucss, 'order'), ucss);
  // (a layer the instance renames is still the part it matches (placedMatch), so it is counted once: the box is lone at
  // open, where the holder takes it out)
  const renamed = { ...field, anatomy: Object.fromEntries(Object.entries(field.anatomy).map(([k, v]) => [k === 'p/box/i' ? 'p/box/icon' : k, v])), variants: [{ when: { open: true }, remove: ['p/box/icon'] }] };
  const rncss = toCss(renamed, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : null) });
  ok('…a child the instance renames is the placed component\'s part it matches, counted once: the box lone at open says its order',
    rule(rncss, '.ds-field > .ds-field__p > .ds-held__a')['order'] === '1' && rule(rncss, '.ds-field:where([data-open]:not([data-open="false"])) > .ds-field__p > .ds-held__bg')['order'] === '2', rncss);
  // (each combination counts the children of the component it places: a variant that swaps in one whose box holds a
  // single child in the flow leaves the box lone there, though the base's component holds two)
  const single = { ...held, component: 'Single', folder: 'single', anatomy: Object.fromEntries(Object.entries(held.anatomy).filter(([k]) => k !== 'box/i')) };
  const swapIn = { ...unsaid, props: { alt: { type: 'boolean', default: false, figma: 'Alt' } }, variants: [{ when: { alt: true }, set: { 'p.component': 'Single', 'p.key': 's' } }] };
  const swcss = toCss(swapIn, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : n === 'Single' ? single : null) });
  // (a box an unsaid child shares at any combination keeps the placed component's own stacking: an order on the parts the
  // holder draws alone would leave the unsaid one at order 0, in front of them; review D1, 2026-12-19)
  ok('…a box whose base leaves a child unsaid writes no order, even where a swapped-in component leaves it lone', !sets(swcss, 'order'), swcss);
  const swapAll = { ...field, props: { alt: { type: 'boolean', default: false, figma: 'Alt' } }, variants: [{ when: { alt: true }, set: { 'p.component': 'Single', 'p.key': 's' }, remove: ['p/box/i'] }] };
  const sacss = toCss(swapAll, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : n === 'Single' ? single : null) });
  ok('…a combination that swaps in a component whose box holds one child in the flow says each child\'s order, at the base too',
    sets(sacss, 'order', /data-alt/) && ['a', 'i', 'bg'].every((k) => rule(sacss, `.ds-field > .ds-field__p > .ds-held__${k}`)['order']), sacss);
  const dropA = { ...unsaid, variants: [{ when: { open: true }, remove: ['p/box/a'] }] };
  const dacss = toCss(dropA, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : null) });
  ok('…a holder that takes out a part, leaving one unsaid in the flow, writes no order on the parts it lists', !sets(dacss, 'order'), dacss);
  // (a combination placing a component the library does not hold: its children are not known, so the box is not lone; D2)
  const foreign = { ...field, props: { alt: { type: 'boolean', default: false, figma: 'Alt' } }, variants: [{ when: { alt: true }, set: { 'p.component': 'Foreign', 'p.key': 'f' }, remove: ['p/box/i'] }] };
  const fgcss = toCss(foreign, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Held' ? held : null) });
  ok('…a combination that swaps in a component the library does not hold leaves the box not lone: no order', !sets(fgcss, 'order'), fgcss); }
// a turned part in a restacked box: its wrapper is what the box lays out and stacks (a size container, its own stacking
// context: css-contain-3 §3), so its place by z-index is said on the wrapper, beside its order, and not on the part inside
{ const row = { contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } },
    badge: { kind: 'graphic', parent: 'root', order: 0, position: 'absolute', absolute: { x: 0, y: 0 }, width: 4, height: 4 },
    icon: { kind: 'graphic', parent: 'root', order: 1, rotation: 90, width: 16, height: 8 },
    label: { kind: 'graphic', parent: 'root', order: 2, width: 8, height: 8 } } };
  const css = toCss(row, 'row', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const rule = (sel) => ruleAt(css, sel);
  ok('a turned part in a restacked box says its z-index on its wrapper, not on the part it turns',
    rule('.ds-row > [data-turn="icon"]')['z-index'] === '2' && !('z-index' in rule('.ds-row > [data-turn="icon"] > .ds-row__icon')) && rule('.ds-row > .ds-row__label')['z-index'] === '3' && selfCheck(row).length === 0); }
const css = toCss(chip, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('every combination the grid draws is rebuilt by the cascade', selfCheck(chip).length === 0);
// covers to-code: variant state-hover state-disabled
ok('a value is an attribute, a state its pseudo-class, disabled the control\'s own or the attribute where there is none (code-standard rule 9)',
  css.includes('.ds-chip:where([data-size="sm"]) > .ds-chip__label') && css.includes('.ds-chip:where(:hover:not(:is([data-disabled]:not([data-disabled="false"]), :disabled, :has(> :disabled)))) {') && css.includes('.ds-chip:where(:is([data-disabled]:not([data-disabled="false"]), :disabled, :has(> :disabled)))') && !sets(css, 'data-state'));
ok('a pair is one rule over its two conditions, after the singles, each condition weighing nothing so order decides', css.indexOf('.ds-chip:where(:is([data-selected]:not([data-selected="false"]), :has(> :checked))):where(:hover') > css.indexOf('.ds-chip:where(:hover:not('));
ok('a layer says only what it changes: the label\'s colour is written once', sheetRules(css).flatMap((r) => Object.values(r.d)).filter((v) => /var\(--t-base\)/.test(v)).length === 1);
ok('DELIBERATE (the spelling of a selector is the contract, no declaration to read): parts are reached by child combinators only (code-standard rule 5)', !/\.ds-chip(\[[^\]]*\]|:[a-z-]+(\([^)]*\))?)* \.ds-chip__/.test(css));
ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): the file says it is generated and how it is chosen', /Do not edit/.test(css) && /Chosen by: size: data-size="md\|sm"/.test(css));
ok('element naming: the element, its parts by data-part, a prop that is an HTML attribute kept off it',
  namer('chip', { kind: 'element', prefix: 'ds-' }).root === 'ds-chip' && namer('chip', { kind: 'element', prefix: 'ds-' }).part('label') === '[data-part="label"]'
  && namer('chip', { kind: 'element', prefix: 'ds-' }).attr('size') === 'data-size' && namer('chip', { kind: 'element', prefix: 'ds-' }).attr('tone') === 'tone');
// a layer before a pair in contract order that CSS would rank under it: a combination rule settles it
const order = { ...chip, variants: [{ when: { selected: true, size: 'sm' }, set: { 'root.background': 'C/a' } }, { when: { selected: true }, set: { 'root.background': 'C/b' } }] };
ok('where specificity and the contract\'s order disagree, a rule for that combination makes the cascade exact', selfCheck(order, rulesOf(order).rules).length === 0);
// a look that two props decide, recorded at every combination of a third: one rule on the two, not one per value of the third
// (to-code mergeAxes), the cascade still rebuilt; a third value left out of the group keeps the rules apart
{ const wide = { ...chip, props: { ...chip.props, tone: { type: 'enum', values: ['a', 'b', 'c'], default: 'a' } }, invalid: [],
    variants: ['a', 'b', 'c'].map((tone) => ({ when: { selected: true, size: 'sm', tone }, combination: true, set: { 'label.typography': 'Label/xs' } })) };
  const lean = rulesOf(wide).rules, said = (r) => Object.keys(r.parts).includes('label') && r.when.size === 'sm';
  ok('rules that differ only in the value of one prop, every value of it said alike, are one rule without that prop; the cascade is still rebuilt',
    lean.filter(said).length === 1 && !('tone' in lean.find(said).when) && selfCheck(wide, lean).length === 0, JSON.stringify(lean.map((r) => r.when)));
  const part = { ...wide, variants: wide.variants.slice(0, 2) };
  ok('a value of the prop left out of the group keeps the rules apart', rulesOf(part).rules.filter(said).length === 2 && selfCheck(part).length === 0);
  // a merged rule keeps its members' weight, so an earlier rule of that weight does not rank above it
  const rank = { ...wide, props: { ...wide.props, on: { type: 'boolean', default: false, axis: true } }, invalid: [],
    variants: [{ when: { on: true, tone: 'b' }, combination: true, set: { 'label.color': 'C/x' } }, ...['a', 'b', 'c'].map((tone) => ({ when: { size: 'sm', tone }, combination: true, set: { 'label.color': 'C/y' } }))] };
  ok('a merged rule is still ranked where its members were, the cascade rebuilt', selfCheck(rank, rulesOf(rank).rules).length === 0);
  // a prop that lists no values cannot be known to be covered: its rules stay apart
  const open = { ...wide, props: { ...wide.props, tone: { type: 'enum', default: 'a' } }, variants: ['a', 'b'].map((tone) => ({ when: { size: 'sm', tone }, combination: true, set: { 'label.typography': 'Label/xs' } })) };
  ok('a prop with no listed values is never merged away', rulesOf(open).rules.filter(said).length === 2); }

// a text entry: the placeholder and the value Figma draws are one input and its ::placeholder, chosen by the input's own state
const field = { contract: 1, component: 'Search',
  props: { placeholder: { type: 'string', default: 'Search', sets: ['field/placeholder'] }, value: { type: 'string', sets: ['field/value'] }, hasValue: { type: 'boolean', default: false, axis: true },
    state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'] }, disabled: { type: 'boolean', default: false, axis: true } },
  anatomy: { root: { kind: 'container', layout: {} }, field: { kind: 'container', parent: 'root', layout: { direction: 'row' }, background: 'C/field' },
    'field/placeholder': { kind: 'text', parent: 'field', order: 0, color: 'T/soft', typography: 'Label/md', content: '{placeholder}' } },
  variants: [{ when: { hasValue: true }, add: { 'field/value': { kind: 'text', parent: 'field', order: 0, width: 'fill', color: 'T/strong', typography: 'Label/md', content: '{value}' } }, remove: ['field/placeholder'] },
    { when: { state: 'focus' }, set: { 'field.background': 'C/focus' } }, { when: { disabled: true }, set: { 'root.opacity': 'State/Disabled/opacity' } }] };
under(field, { textEntry: { placeholder: 'placeholder', value: 'value' } });
const fcss = toCss(field, 'search', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
// covers to-code: css-placeholder state-focus state-disabled
ok('DELIBERATE (the spelling of a selector is the contract, no declaration to read): a text entry is one input with its ::placeholder, focus and disabled reached down to it, no attribute for holding a value',
  fcss.includes('.ds-search > .ds-search__field > .ds-search__input {') && fcss.includes('.ds-search__input::placeholder {') && fcss.includes(':has(> .ds-search__field > .ds-search__input:focus-visible)')
  && fcss.includes(':has(> .ds-search__field > .ds-search__input:disabled)') && !sets(fcss, 'data-has-value') && selfCheck(field).length === 0);
// a boolean whose default is on is on with no attribute; Selected is a native control's :checked as well
const req = { ...chip, props: { ...chip.props, required: { type: 'boolean', default: true, axis: true } }, variants: [...chip.variants, { when: { required: false }, set: { 'label.color': 'T/soft' } }] };
const qcss = toCss(req, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('a boolean on by default is off only when the attribute says false', qcss.includes('.ds-chip:where([data-required="false"]) > .ds-chip__label') && selfCheck(req).length === 0);
// covers to-code: state-checked state-focus
ok('Selected is the attribute or a checked control in the box; a box naming no control is focused when what it holds is', css.includes(':has(> :checked)') && toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', 'focus'], pointer: ['focus'] } }, variants: [{ when: { state: 'focus' }, set: { 'root.background': 'C/f' } }] }, 'chip').includes(':is(:focus-visible, :has(:focus-visible))'));
// an outer box that hugs keeps its own width where a parent would stretch it; an instance a parent fills across drops its own
// covers to-code: size-hug size-fill-cross
// (2026-12-11, S2 NG-b, no-guess row 15: an outer box laid out at a drawn width was written inline-size 100%, the width the
// design states replaced; it keeps that width)
{ const fixed = toCss({ ...chip, anatomy: { ...chip.anatomy, root: { ...chip.anatomy.root, width: 48 } } }, 'chip');
  ok('an outer box laid out at a drawn width keeps that width, never 100% of its room', holds(fixed, 'inline-size', '3rem') && !holds(fixed, 'inline-size', '100%'), fixed); }
// (2026-12-11, S2 NG-b, no-guess row 21: a state drawn by its fill alone took, in forced colours, an outline 2px wide and
// -2px out, values no one stated; its style and the system's colour, width and offset left at CSS's initial values)
{ const hover = sheetRules(css).filter((r) => r.at === '@media (forced-colors: active)');
  ok('in forced colours a state drawn by its fill alone takes an outline of the system colour, its width and offset no one\'s',
    hover.length > 0 && hover.every((r) => r.d.outline === 'solid Highlight' && !('outline-offset' in r.d)), JSON.stringify(hover)); }
// (2026-12-11, S2 NG-b, no-guess row 91: a stroke whose weight nothing records was drawn 1px wide, on a box and a vector)
ok('a stroke whose weight the contract does not record is said, never drawn at 1px',
  ['outline', 'border', 'border-top', 'stroke-width', 'box-shadow'].every((p) => !(p in decl({ border: { color: 'C/line' } }))) && declarations({ border: { color: 'C/line' } }, {}, names).unread.some((u) => /weight the contract does not record/.test(u))
  && !('stroke-width' in decl({ kind: 'graphic', border: { color: 'C/line' } }, { vector: true })) && declarations({ kind: 'graphic', border: { color: 'C/line' } }, { vector: true }, names).unread.some((u) => /weight/.test(u))
  && decl({ border: { color: 'C/line', sides: { top: 2, end: 2, bottom: 2, start: 2 } } })['box-shadow'] === 'inset 0 0 0 2px var(--c-line)');
// a stroke's join (snapshot 0.144.0, report 469ef619): on a vector the path's own; on a box it shows only where a square
// corner's stroke reaches outside it, ROUND drawn by the outline of a corner all but square, any other said; none
// recorded, or Figma's default, writes what it did
{ const at = (border, more = {}, how = {}) => declarations({ kind: 'graphic', width: 80, height: 40, ...more, border: { color: 'C/line', width: 2, ...border } }, how, names);
  const d = (r) => Object.fromEntries(r.decls), said = (r) => r.unread.filter((u) => /^border\.join/.test(u)).length, same = (b, more, how) => JSON.stringify(at({ ...b, join: 'round' }, more, how)) === JSON.stringify(at(b, more, how));
  const v = (join) => at({ join }, {}, { vector: true });
  // covers to-code: stroke-join
  ok('a vector\'s stroke turns its corners as the design\'s do, and a join no one word says is said', d(v('round'))['stroke-linejoin'] === 'round' && d(v('bevel'))['stroke-linejoin'] === 'bevel' && !('stroke-linejoin' in d(v('miter'))) && !('stroke-linejoin' in d(v('mixed'))) && said(v('mixed')) === 1 && !said(v('round')));
  const round = at({ align: 'center', join: 'round' });
  ok('a round join on a square box is its outline round a corner all but square', d(round)['border-radius'] === '0.01px' && d(round).outline === '2px solid var(--c-line)' && !said(round), JSON.stringify(round));
  ok('…a stroke inside, a round corner and an ellipse draw no join, so say none', same({}) && same({ align: 'outside' }, { radius: 4 }) && same({ align: 'outside' }, { shape: 'ellipse' }) && same({ align: 'outside' }, { radius: [1, 2, 3, 4] }));
  ok('…and one CSS draws otherwise is said, the stroke drawn as it was', [at({ align: 'outside', join: 'bevel' }), at({ align: 'center', width: 1.5, join: 'round' }), at({ align: 'outside', join: 'round' }, { radius: [0, 4, 4, 0] }), at({ align: 'outside', join: 'round' }, { radius: 'Radius/s' }), at({ align: 'outside', dash: [2, 2], join: 'round' })].every((r) => said(r) === 1 && !/0\.01px/.test(JSON.stringify(r.decls)))
    && JSON.stringify(at({ align: 'outside', join: 'bevel' }).decls) === JSON.stringify(at({ align: 'outside' }).decls) && JSON.stringify(at({ align: 'outside', join: 'miter' })) === JSON.stringify(at({ align: 'outside' }))); }
// a stroke's miter limit, Figma's the same ratio as SVG's: on a vector its own property; on a box, whose corners are right
// angles, said only where it is below the root of 2 and the corner shows
{ const at = (border, more = {}, how = {}) => declarations({ kind: 'graphic', width: 80, height: 40, ...more, border: { color: 'C/line', width: 2, ...border } }, how, names);
  const v = (strokeMiterLimit) => at({ strokeMiterLimit }, {}, { vector: true }), said = (r) => r.unread.filter((u) => /^border\.strokeMiterLimit/.test(u)).length, limit = (r) => Object.fromEntries(r.decls)['stroke-miterlimit'];
  const box = (strokeMiterLimit, b = {}, more = {}) => at({ align: 'outside', strokeMiterLimit, ...b }, more);
  // covers to-code: stroke-miter
  ok('a vector\'s miter limit is stroke-miterlimit, the same ratio; none stated writes none, and a negative one is said', limit(v(10)) === '10' && limit(v(0.5)) === '0.5' && !said(v(10)) && limit(v(undefined)) === undefined && !said(v(undefined)) && limit(v(-1)) === undefined && said(v(-1)) === 1, JSON.stringify([v(10), v(-1)]));
  ok('...a box\'s is said where it cuts a right angle that shows, and nothing changes where it cuts none', said(box(1.2)) === 1 && said(box(10, {}, { paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 9 0 L 0 9 Z' }] })) === 1
    && JSON.stringify(box(1.2).decls) === JSON.stringify(box(undefined).decls) && [box(10), box(1.2, { align: 'inside' }), box(1.2, { join: 'round' }, { radius: 4 }), box(1.2, {}, { radius: 4 }), box(1.2, {}, { shape: 'ellipse' })].every((r) => !said(r) && !limit(r)), JSON.stringify([box(1.2), box(10)])); }
// a variable made of a colour and an opacity (Figma's VariableComposedColor) is one variable: every paint takes it by its
// own name, its opacity its value's and never written again here; the same colour stated in code, a relative colour, as it is
{ const at = (e) => { const d = declarations({ kind: 'container', ...e }, {}, names); return { v: Object.fromEntries(d.decls.map(([p, x]) => [p, x])), unread: d.unread }; };
  const name = 'Color/scrim 40%', css = names.token(name), relative = 'rgb(from var(--color-ink) r g b / var(--opacity-scrim))';
  const each = (c) => [at({ background: c }).v.background, at({ kind: 'text', color: c }).v.color, at({ border: { color: c, width: 1, align: 'inside' } }).v['box-shadow']];
  const faded = at({ background: { type: 'SOLID', color: name, opacity: 0.5 } });
  // covers to-code: var-composed-color
  ok('a variable of a colour and an opacity is its var() on a fill, a text and a stroke; its paint\'s own opacity is over it; a relative colour stands as stated',
    /^var\(--/.test(css) && isDeepStrictEqual(each(name), [css, css, `inset 0 0 0 1px ${css}`]) && faded.v.background.includes(`color-mix(in srgb, ${css} 50%, transparent)`) && !faded.unread.length
    && isDeepStrictEqual(each(relative), [relative, relative, `inset 0 0 0 1px ${relative}`]), JSON.stringify([each(name), faded, each(relative)])); }
// (2026-12-11, S2 NG-b review: an absolute part with neither constraints nor a point was drawn centred; none, said)
{ const free = declarations({ kind: 'container', position: 'absolute' }, {}, names);
  ok('a part out of the flow with neither constraints nor a point is placed at no inset and said, never centred',
    free.decls.some(([p, v]) => p === 'position' && v === 'absolute') && !free.decls.some(([p]) => /^inset|translate/.test(p)) && free.unread.some((u) => /none recorded, nor a point/.test(u))); }
{ const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const f = (props, variants, t) => P.recordSettings({ component: 'F', props, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' }, ph: { kind: 'text', parent: 'box', content: 'Find' } }, variants }, { ...HOUSE, textEntry: t });
  const props = { hint: { type: 'string', figma: 'Hint', sets: ['ph'] }, val: { type: 'string', figma: 'Val', sets: ['v'] }, on: { type: 'boolean', default: false, figma: 'On' }, full: { type: 'boolean', default: false, figma: 'Full' } };
  const swap = (k) => ({ when: { [k]: true }, add: { v: { kind: 'text', parent: 'box', content: k } }, remove: ['ph'] });
  ok('a text entry is read only where one variant swaps its value in, and its setting names props exactly: two such variants, or a name only its camel case meets, none',
    !!entryOf(f(props, [swap('on')], { placeholder: 'Hint', value: 'Val' })) && entryOf(f(props, [swap('on'), swap('full')], { placeholder: 'Hint', value: 'Val' })) === null && entryOf(f(props, [swap('on')], { placeholder: 'HINT', value: 'VAL' })) === null);
  const one = f(props, [swap('on')], { placeholder: 'Hint', value: 'Val' }), two = f(props, [swap('on'), { when: { full: true }, add: { v: { kind: 'text', parent: 'box', content: 'other' } } }], { placeholder: 'Hint', value: 'Val' });
  ok('a value\'s sample is the words its forms draw where all draw the same; forms drawing different words, refused', entrySample(one) === 'on' && /no sample/.test((() => { try { entrySample(two, entryOf(one)); return ''; } catch (e) { return e.message; } })())); }
ok('a hugging outer box is fit-content, and a placed instance filled across is auto', holds(toCss({ ...chip, anatomy: { ...chip.anatomy, root: { ...chip.anatomy.root, width: 'hug' } } }, 'chip'), 'inline-size', /^fit\-content/)
  && decl({ kind: 'instance', width: 'fill' }, { row: false })['inline-size'] === 'auto');
// covers to-code: stroke-outside effect-style
ok('an outside ring beside an effect style is the first box-shadow layer', decl({ border: { color: 'C/line', width: 1, align: 'outside' }, shadow: 'Elevation/Raised' })['box-shadow'] === '0 0 0 1px var(--c-line), var(--elevation-raised)');
// covers to-code: vector-shape stroke-weight
ok('a line no wide is a border on its leading edge, no outline', (() => { const d = decl({ kind: 'graphic', width: 0, height: 'fill', border: { color: 'C/line', width: [1, 1, 1, 1], sides: { top: 1, end: 1, bottom: 1, start: 1 }, align: 'center' } }); return d['border-left'] === '1px solid var(--c-line)' && !('outline' in d) && !('box-shadow' in d); })()
  && decl({ kind: 'graphic', width: 'fill', height: 0, border: { color: 'C/line', width: 1 } })['border-top'] === '1px solid var(--c-line)');
// covers to-code: fill-solid
ok('a fill with no variable is written as its colour, never a made-up token', decl({ background: 'rgb(0 0 0 / 0.5)' }).background === 'rgb(0 0 0 / 0.5)');
// covers to-code: item-spacing-auto
ok('spaced between, the gap Figma sets aside is not written', !('gap' in decl({ layout: { direction: 'row', gap: 'S/16', align: 'space-between' } }, { holds: true })));
const placed = toCss({ ...chip, anatomy: { ...chip.anatomy, badge: { kind: 'instance', parent: 'root', order: 1, component: 'Badge', width: 'fill', background: 'C/x', radius: 4, shadow: 'E/1' } } }, 'chip');
ok('a placed component is given its place and size, never its look', has(placed, /__badge$/, { 'flex': '1 1 0', 'min-inline-size': '0' }) && !setsValue(placed, /var\(--c-x\)|var\(--e-1\)/));
// a variant that puts a box's children in another order: each child says its place, in the defaults and the variant
const rev = { ...chip, props: { ...chip.props, reversed: { type: 'boolean', default: false, axis: true } }, anatomy: { ...chip.anatomy, texts: { kind: 'container', parent: 'root', order: 1, layout: { direction: 'column' } }, 'texts/a': { kind: 'text', parent: 'texts', order: 0 }, 'texts/b': { kind: 'text', parent: 'texts', order: 1 } },
  variants: [...chip.variants, { when: { reversed: true }, set: { 'texts/a.order': 1, 'texts/b.order': 0 } }] };
const rcss2 = toCss(rev, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
// covers to-code: children-order css-order
ok('a reordering variant writes each child\'s order', has(rcss2, /__texts > \.ds-chip__a$/, { 'order': '0' }) && has(rcss2, /:where\(\[data-reversed\]:not\(\[data-reversed="false"\]\)\) > \.ds-chip__texts > \.ds-chip__a$/, { 'order': '1' }) && selfCheck(rev).length === 0);
// two variants that each add a box's children, in different orders (a caret before the words, then after them): each
// child says its place there too, so the order follows the props, not the one the markup writes them in
{ const CLS = { kind: 'class', prefix: 'ds-', part: '__' };
  // what the browser draws in a box at one condition: its children in markup order, then by the CSS order the sheet gives
  // each, the defaults' rule and then the condition's (the later winning), as a flex box lays them out
  const drawn = (markup, css, kids, cond) => {
    const orderOf = (k) => { let o = 0; for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) { const sel = m[1].trim(), v = /(?:^|\s)order: (-?\d+);/.exec(m[2]);
      if (!v || !sel.endsWith(`[data-part="${k}"]`) || (sel.includes(':where(') && !(cond && sel.includes(cond)))) continue; o = +v[1]; } return o; };
    const at = (k) => markup.indexOf(`"data-part": "${k}"`);
    return kids.filter((k) => at(k) >= 0).sort((x, y) => orderOf(x) - orderOf(y) || at(x) - at(y));
  };
  const box = { kind: 'container', parent: 'root', order: 0, layout: { direction: 'row' } };
  const at = (kind, n) => ({ kind, parent: 'box', order: n, ...(kind === 'text' ? { content: 'Find' } : { width: 1, height: 16 }) });
  const typed = { ...chip, props: { ...chip.props, mode: { type: 'enum', values: ['idle', 'armed', 'typed'], default: 'idle' } }, anatomy: { ...chip.anatomy, box, 'box/lead': at('graphic', 0) },
    variants: [...chip.variants, { when: { mode: 'armed' }, add: { 'box/caret': at('graphic', 1), 'box/words': at('text', 2) } }, { when: { mode: 'typed' }, add: { 'box/words': at('text', 1), 'box/caret': at('graphic', 2) } }] };
  const tcss = toCss(typed, 'chip', { naming: CLS }), tmk = toElement(typed, 'chip', { naming: ELEMENT, library: {} }), tel = toCss(typed, 'chip', { naming: ELEMENT });
  // covers to-code: children-order css-order
  ok('two variants adding a box\'s children in other orders write each child\'s order, the defaults\' children theirs',
    has(tcss, /\.ds-chip > \.ds-chip__box > \.ds-chip__lead$/, { 'order': '0' })
    && has(tcss, /:where\(\[data-mode="armed"\]\) > \.ds-chip__box > \.ds-chip__caret$/, { 'order': '1' }) && has(tcss, /:where\(\[data-mode="typed"\]\) > \.ds-chip__box > \.ds-chip__caret$/, { 'order': '2' })
    && has(tcss, /:where\(\[data-mode="typed"\]\) > \.ds-chip__box > \.ds-chip__words$/, { 'order': '1' }) && selfCheck(typed).length === 0);
  ok('and the browser draws each in the design\'s order, whatever order the markup writes them in',
    drawn(tmk, tel, ['lead', 'caret', 'words'], '[mode="armed"]').join() === 'lead,caret,words' && drawn(tmk, tel, ['lead', 'caret', 'words'], '[mode="typed"]').join() === 'lead,words,caret');
  // a part two variants add under different boxes is in another order in neither: neither box says orders
  const tip = (parent, n) => ({ kind: 'graphic', parent, order: n, width: 1, height: 1 });
  const moved = { ...chip, props: typed.props, anatomy: { ...chip.anatomy, box, other: { ...box, order: 1 }, 'box/a': tip('box', 0), 'other/b': tip('other', 0), 'other/c': tip('other', 1) },
    variants: [...chip.variants, { when: { mode: 'armed' }, add: { tip: tip('box', 1) } }, { when: { mode: 'typed' }, add: { tip: tip('other', 2) } }] };
  ok('places are compared within one box: a part two variants add under different boxes at one place there reorders neither', !sets(toCss(moved, 'chip', { naming: CLS }), 'order'));
  // a part whose place only shifts as others come and go (a tail after the lead, then after an extra too) is never
  // before what it was after: the box keeps the markup's order, no child says one
  const shifted = { ...chip, props: typed.props, anatomy: { ...chip.anatomy, box, 'box/lead': at('graphic', 0) },
    variants: [...chip.variants, { when: { mode: 'armed' }, add: { 'box/tail': at('graphic', 1) } }, { when: { mode: 'typed' }, add: { 'box/extra': at('graphic', 1), 'box/tail': at('graphic', 2) } }] };
  ok('a place that only shifts as parts come and go writes no order', !sets(toCss(shifted, 'chip', { naming: CLS }), 'order') && selfCheck(shifted).length === 0);
  // three children no two of which any variant puts oppositely, yet no one order keeps every variant's (a before b,
  // b before c in one, c before a in another): the markup cannot write it, so each child says its place
  const cycle = { ...chip, props: typed.props, anatomy: { ...chip.anatomy, box, 'box/a': at('graphic', 1), 'box/b': at('graphic', 2) },
    variants: [...chip.variants, { when: { mode: 'armed' }, remove: ['box/a'], add: { 'box/c': at('graphic', 3) } }, { when: { mode: 'typed' }, remove: ['box/b'], add: { 'box/c': at('graphic', 0) } }] };
  const cmk = toElement(cycle, 'chip', { naming: ELEMENT, library: {} }), ccss = toCss(cycle, 'chip', { naming: ELEMENT });
  ok('children no one markup order keeps are each given their place: the browser draws every variant\'s',
    drawn(cmk, ccss, ['a', 'c'], '[mode="typed"]').join() === 'c,a' && drawn(cmk, ccss, ['b', 'c'], '[mode="armed"]').join() === 'b,c' && drawn(cmk, ccss, ['a', 'b'], null).join() === 'a,b' && selfCheck(cycle).length === 0);
  // a ring only a pointer state draws, among the children a variant reorders: the markup holds no element for it, and
  // the box the sheet orders is the one the markup orders, both from the same parts
  const ringed = { ...typed, variants: [...typed.variants, { when: { state: 'hover' }, add: { 'box/ring': { kind: 'graphic', parent: 'box', order: 3, position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'C/focus', width: 2 } } } }] };
  const gmk = toElement(ringed, 'chip', { naming: ELEMENT, library: {} }), gcss = toCss(ringed, 'chip', { naming: ELEMENT });
  ok('a ring only a pointer state draws leaves the reordered box\'s order as the browser draws it',
    drawn(gmk, gcss, ['lead', 'caret', 'words'], '[mode="typed"]').join() === 'lead,words,caret' && drawn(gmk, gcss, ['lead', 'caret', 'words'], '[mode="armed"]').join() === 'lead,caret,words' && selfCheck(ringed).length === 0);
  // a part of the defaults a variant puts in another box is not in its own box there, at the other box's place
  const away = { ...chip, props: typed.props, anatomy: { ...chip.anatomy, box, other: { ...box, order: 1 }, 'box/x': at('graphic', 0), 'box/y': at('graphic', 1), 'other/z': { ...at('graphic', 0), parent: 'other' } },
    variants: [...chip.variants, { when: { mode: 'armed' }, add: { 'box/x': { ...at('graphic', 5), parent: 'other' } } }] };
  ok('a part of the defaults a variant moves to another box reorders neither box', !sets(toCss(away, 'chip', { naming: CLS }), 'order'));
  // a box no auto layout lays out takes no order: CSS order moves nothing there
  const flat = { ...typed, anatomy: { ...typed.anatomy, box: { kind: 'container', parent: 'root', order: 0 } } };
  ok('order is written only where an auto layout lays the child out', !sets(toCss(flat, 'chip', { naming: CLS }), 'order'));
  // numbered copies of one placed component in a reordered box, a sibling between them: each says its own place
  const tagAt = (n) => ({ kind: 'instance', parent: 'box', order: n, component: 'Tag', key: 't1' });
  const list = { ...chip, props: typed.props, anatomy: { ...chip.anatomy, box, 'box/item': tagAt(0), 'box/sep': at('graphic', 1), 'box/item_2': tagAt(2) },
    variants: [...chip.variants, { when: { mode: 'armed' }, add: { 'box/badge': at('graphic', 3), 'box/note': at('graphic', 4) } }, { when: { mode: 'typed' }, add: { 'box/note': at('graphic', 3), 'box/badge': at('graphic', 4) } }] };
  const lmk = toElement(list, 'chip', { naming: ELEMENT, library: {} }), lcss = toCss(list, 'chip', { naming: ELEMENT });
  ok('copies in a reordered box each keep their own place between the siblings that part them',
    drawn(lmk, lcss, ['item', 'sep', 'item-2', 'badge', 'note'], '[mode="typed"]').join() === 'item,sep,item-2,note,badge' && selfCheck(list).length === 0);
  // side by side they stay one part, a list of any length: tied at the first's place, in the order they are written
  const rows = { ...list, anatomy: { ...list.anatomy, 'box/sep': at('graphic', 2), 'box/item_2': tagAt(1) } };
  const rmk = toElement(rows, 'chip', { naming: ELEMENT, library: {} });
  ok('copies side by side in a reordered box keep the first\'s one rule', !rmk.includes('"data-part": "item-2"') && (rmk.match(/"data-part": "item"/g) || []).length === 2 && selfCheck(rows).length === 0);
  // a text entry in a reordered box: the input stands where its value text does, not at 0 before the parts ahead of it
  const entry = { ...field, props: { ...field.props, mode: typed.props.mode },
    anatomy: { ...field.anatomy, 'field/lead': { kind: 'graphic', parent: 'field', order: 0, width: 1, height: 1 }, 'field/prefix': { kind: 'text', parent: 'field', order: 1, content: '$' },
      'field/placeholder': { ...field.anatomy['field/placeholder'], order: 2 }, 'field/clear': { kind: 'graphic', parent: 'field', order: 3, width: 1, height: 1 } },
    variants: [{ ...field.variants[0], add: { 'field/value': { ...field.variants[0].add['field/value'], order: 2 } } }, ...field.variants.slice(1),
      { when: { mode: 'armed' }, add: { 'field/hint': { kind: 'graphic', parent: 'field', order: 4, width: 1, height: 1 }, 'field/err': { kind: 'graphic', parent: 'field', order: 5, width: 1, height: 1 } } },
      { when: { mode: 'typed' }, add: { 'field/err': { kind: 'graphic', parent: 'field', order: 4, width: 1, height: 1 }, 'field/hint': { kind: 'graphic', parent: 'field', order: 5, width: 1, height: 1 } } }] };
  const ecss = toCss(entry, 'search', { naming: CLS });
  ok('a text entry\'s input in a reordered box takes its value text\'s place', has(ecss, /\.ds-search__field > \.ds-search__input$/, { 'order': '2' }) && has(ecss, /__prefix$/, { 'order': '1' }) && selfCheck(entry).length === 0); }
// a part out of the flow paints where the browser stacks it, never where a CSS order would put it (CSS Flexbox 4.1): the
// markup writes it in the design's order, and where that is not over every child in the flow, or variants put two such
// parts in other orders, each child of the box says its place by z-index, the box isolated so nothing outside it interleaves
{ const { siblingOrder } = await import('./rules.mjs');
  // what the browser paints in a box at one condition: each part's markup place, and the position, order and z-index the
  // sheet gives it there (the defaults' rule, then the condition's), stacked as rules.mjs reads them
  const paints = (markup, css, kids, cond) => {
    const last = (k, prop) => { let o = null; for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) { const sel = m[1].trim(), v = new RegExp(`(?:^|\\s)${prop}: ([^;]+);`).exec(m[2]);
      if (!v || !sel.endsWith(`[data-part="${k}"]`) || (sel.includes(':where(') && !(cond && sel.includes(cond)))) continue; o = v[1]; } return o; };
    const at = (k) => markup.indexOf(`"data-part": "${k}"`);
    const xs = kids.filter((k) => at(k) >= 0).sort((x, y) => at(x) - at(y)).map((k) => { const pos = last(k, 'position'), out = pos === 'absolute', z = last(k, 'z-index');
      return { id: k, cssOrder: out ? 0 : +(last(k, 'order') || 0), stack: { ...(out && { out: true }), ...(pos === 'relative' && { lifted: true }), ...(z != null && { z: +z }) } }; });
    return siblingOrder(xs).map((e) => e.id).join();
  };
  const flowAt = (n) => ({ kind: 'graphic', parent: 'root', order: n, width: 8, height: 8 });
  const absAt = (n) => ({ kind: 'graphic', parent: 'root', order: n, position: 'absolute', absolute: { x: 0, y: 0 }, width: 4, height: 4 });
  const pin = { contract: 1, component: 'Pin', props: { swapped: { type: 'boolean', default: false, axis: true } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, a: flowAt(0), x: absAt(1), y: absAt(2), b: flowAt(3) },
    variants: [{ when: { swapped: true }, set: { 'x.order': 2, 'y.order': 1 } }] };
  const css = toCss(pin, 'pin', { naming: ELEMENT }), mk = toElement(pin, 'pin', { naming: ELEMENT, library: {} });
  ok('a part out of the flow says no CSS order: it moves nothing there', !sheetRules(css).some((r) => /\[data-part="[xy]"\]$/.test(r.sel) && 'order' in r.d), css);
  ok('two parts out of the flow between two in it, which a variant swaps: the browser paints each variant in the design\'s order',
    paints(mk, css, ['a', 'x', 'y', 'b'], null) === 'a,x,y,b' && paints(mk, css, ['a', 'x', 'y', 'b'], '[swapped]') === 'a,y,x,b' && selfCheck(pin).length === 0);
  // covers to-code: css-z-index
  ok('the box whose children say a z-index is isolated, so they stack within it', sheetRules(css).some((r) => /ds-pin$/.test(r.sel) && r.d.isolation === 'isolate'), css);
  // over every child in the flow, in the markup's order: the browser paints it so with nothing said
  const over = { ...pin, anatomy: { ...pin.anatomy, x: absAt(2), y: absAt(3), b: flowAt(1) }, variants: [] };
  const ocss = toCss(over, 'pin', { naming: ELEMENT });
  ok('parts out of the flow already over the flow, in markup order, say no z-index', !['z-index', 'isolation'].some((p) => sets(ocss, p)) && paints(toElement(over, 'pin', { naming: ELEMENT, library: {} }), ocss, ['a', 'x', 'y', 'b'], null) === 'a,b,x,y');
  // a child in the flow that holds a part of its own out of it is positioned (its containing block), so it paints over
  // a part out of the flow written before it: under it in the design, that is said too
  const held = { ...over, anatomy: { ...over.anatomy, 'b/dot': { kind: 'graphic', parent: 'b', order: 0, position: 'absolute', absolute: { x: 0, y: 0 }, width: 2, height: 2 }, x: absAt(0), a: flowAt(1), b: { ...flowAt(2), kind: 'container' } } };
  const hcss = toCss(held, 'pin', { naming: ELEMENT });
  ok('a part under a positioned child in the flow is drawn under it', paints(toElement(held, 'pin', { naming: ELEMENT, library: {} }), hcss, ['a', 'x', 'y', 'b'], null) === 'x,a,b,y' && selfCheck(held).length === 0);
  // copies of one placed component with a part out of the flow between them: the copy is a part of its own, or it
  // would take its first's z-index and paint beside it, under the part between
  const tagAt = (n) => ({ kind: 'instance', parent: 'root', order: n, component: 'Tag', key: 't1' });
  const copies = { ...pin, props: {}, anatomy: { root: pin.anatomy.root, item: tagAt(0), x: absAt(1), item_2: tagAt(2) }, variants: [] };
  const kmk = toElement(copies, 'pin', { naming: ELEMENT, library: {} }), kcss = toCss(copies, 'pin', { naming: ELEMENT });
  ok('a copy with a part out of the flow between it and its first is a part of its own, painted over that part',
    kmk.includes('"data-part": "item-2"') && paints(kmk, kcss, ['item', 'x', 'item-2'], null) === 'item,x,item-2' && selfCheck(copies).length === 0);
  // a child in the flow that the browser paints with the positioned (see-through, or a placed component whose own root
  // holds a part out of the flow, so is positioned) already paints over a part written before it: nothing to say
  const seen = { ...pin, props: {}, anatomy: { root: pin.anatomy.root, b: flowAt(0), x: absAt(1), a: { ...flowAt(2), opacity: 0.5 } }, variants: [] };
  ok('a see-through child after a part out of the flow already paints over it: no z-index', !['z-index', 'isolation'].some((p) => sets(toCss(seen, 'pin', { naming: ELEMENT }), p)));
  const badge = { contract: 1, component: 'Badge', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, dot: { ...absAt(0), parent: 'root' } }, variants: [] };
  const placed = { ...seen, anatomy: { ...seen.anatomy, a: { kind: 'instance', parent: 'root', order: 2, component: 'Badge', key: 'b1' } } };
  ok('so does a placed component whose own root holds a part out of the flow', !['z-index', 'isolation'].some((p) => sets(toCss(placed, 'pin', { naming: ELEMENT, mains: (n) => (n === 'Badge' ? { ...badge, folder: 'badge' } : null) }), p)));
  // (at the props it is placed at: a disabled one see-through there, though not at its defaults)
  const dim = { contract: 1, component: 'Dim', props: { state: { type: 'enum', values: ['rest', 'disabled'], figmaValues: ['Rest', 'Disabled'], default: 'rest', figma: 'State' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } } },
    variants: [{ when: { state: 'disabled' }, set: { 'root.opacity': 0.4 } }] };
  const dimmed = { ...seen, anatomy: { ...seen.anatomy, a: { kind: 'instance', parent: 'root', order: 2, component: 'Dim', key: 'd1', with: { State: 'Disabled' } } } };
  ok('a placed component see-through at the props it is placed at paints over it too', !['z-index', 'isolation'].some((p) => sets(toCss(dimmed, 'pin', { naming: ELEMENT, mains: (n) => (n === 'Dim' ? { ...dim, folder: 'dim' } : null) }), p)));
  // (an opacity said by a token, whose value the sheet does not know: drawn either way, z-index where either needs it)
  const tokened = { ...pin, props: {}, anatomy: { root: pin.anatomy.root, x: absAt(0), a: { ...flowAt(1), opacity: 'Opacity/soft' } }, variants: [] };
  ok('an opacity by a token the sheet cannot resolve is drawn right whichever value it holds', sets(toCss(tokened, 'pin', { naming: ELEMENT }), 'z-index'));
  // a variant that takes a part between two copies out of the flow: the copy is a part of its own there too
  const moved = { ...copies, props: { loose: { type: 'boolean', default: false, axis: true } }, anatomy: { ...copies.anatomy, x: flowAt(1) }, variants: [{ when: { loose: true }, set: { 'x.position': 'absolute', 'x.absolute': { x: 0, y: 0 } } }] };
  const mmk = toElement(moved, 'pin', { naming: ELEMENT, library: {} }), mcss = toCss(moved, 'pin', { naming: ELEMENT });
  ok('a copy whose sibling between a variant takes out of the flow is a part of its own',
    mmk.includes('"data-part": "item-2"') && paints(mmk, mcss, ['item', 'x', 'item-2'], '[loose]') === 'item,x,item-2' && selfCheck(moved).length === 0);
  // a part out of the flow held deeper (a menu a header opens, placed past the header's box): the header can be drawn over
  // the content after it, so the box holding both says the design's order by z-index; isolating the header alone (it is
  // restacked itself) would trap the menu at the header's place, under the content's positioned rows after it
  const box = (parent, order, extra = {}) => ({ kind: 'container', parent, order, layout: { direction: 'column' }, ...extra });
  const menuOf = (parent) => ({ kind: 'graphic', parent, order: 1, position: 'absolute', absolute: { x: 0, y: 40 }, width: 8, height: 80 });
  const side = { contract: 1, component: 'Side', props: { open: { type: 'boolean', default: false, axis: true } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column', firstOnTop: true } }, head: box('root', 0, { layout: { direction: 'column', firstOnTop: true } }), 'head/trigger': { ...flowAt(0), parent: 'head' }, body: box('root', 1), 'body/row': { ...flowAt(0), parent: 'body', opacity: 0.5 } },
    variants: [{ when: { open: true }, add: { 'head/menu': menuOf('head') } }] };
  const scss = toCss(side, 'side', { naming: ELEMENT }), zOf = (k) => +(ruleAt(scss, new RegExp(`\\[data-part="${k}"\\]$`))['z-index'] ?? NaN);
  ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): a box whose child holds a part out of the flow, a variant\'s, says its children\'s order by z-index, the first on top as the design stacks it',
    zOf('head') > zOf('body') && has(scss, /ds-side$/, { 'isolation': 'isolate' }) && !/layout\.firstOnTop on root\b/.test(scss) && selfCheck(side).length === 0, scss);
  // (not where the child clips what it holds: the part cannot leave it, so nothing it holds reaches a sibling; the box
  // stacked last on top here, as one stacked first on top says it by z-index whatever its children can do, 2026-12-10)
  const lastOnTop = { ...side, anatomy: { ...side.anatomy, root: { kind: 'container', layout: { direction: 'column' } } } };
  const clipped = { ...lastOnTop, anatomy: { ...lastOnTop.anatomy, head: { ...side.anatomy.head, overflow: 'hidden' } } };
  ok('…and not where that child clips it', sets(toCss(lastOnTop, 'side', { naming: ELEMENT }), 'z-index', /\[data-part="(head|body)"\]$/) && !sets(toCss(clipped, 'side', { naming: ELEMENT }), 'z-index', /\[data-part="(head|body)"\]$/));
  // (nor where it clips by scrolling: auto, scroll and clip cut what it holds as hidden does)
  const scrolled = { ...lastOnTop, anatomy: { ...lastOnTop.anatomy, head: { ...side.anatomy.head, overflow: 'auto' } } };
  ok('…nor where it scrolls', !sets(toCss(scrolled, 'side', { naming: ELEMENT }), 'z-index', /\[data-part="(head|body)"\]$/));
  // (a placed component whose own contract puts a part out of the flow, its size unknown here: a dropdown's menu below
  // its trigger, its sheet's own; it can spill as one of this contract's parts can, so the box above says the order; the
  // box stacked last on top, so only the spill restacks it)
  const drop = { contract: 1, component: 'Drop', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, trigger: flowAt(0), menu: { ...menuOf('root'), parent: 'root' } }, variants: [] };
  const placing = { ...lastOnTop, props: {}, anatomy: { ...lastOnTop.anatomy, 'head/trigger': { kind: 'instance', parent: 'head', order: 0, component: 'Drop', key: 'd1' } }, variants: [] };
  const pcss2 = toCss(placing, 'side', { naming: ELEMENT, mains: (n) => (n === 'Drop' ? { ...drop, folder: 'drop' } : null) });
  const zIn = (css, k) => +(ruleAt(css, new RegExp(`\\[data-part="${k}"\\]$`))['z-index'] ?? NaN);
  ok('a placed component whose own contract sets a part out of the flow, its size unknown, spills as a part does', zIn(pcss2, 'body') > zIn(pcss2, 'head'), pcss2);
  // (but a glyph placed inside a frame of known size, by the numbers drawn, leaves nothing)
  const glyph = { contract: 1, component: 'Glyph', props: {}, anatomy: { root: { kind: 'container', width: 20, height: 20 }, v: { kind: 'graphic', parent: 'root', absolute: { x: 2, y: 1 }, width: 16, height: 17 } }, variants: [] };
  const iconed = { ...placing, anatomy: { ...placing.anatomy, 'head/trigger': { kind: 'instance', parent: 'head', order: 0, component: 'Glyph', key: 'g1' } } };
  ok('…and one whose part lies wholly inside its frame does not', !sets(toCss(iconed, 'side', { naming: ELEMENT, mains: (n) => (n === 'Glyph' ? { ...glyph, folder: 'glyph' } : null) }), 'z-index', /\[data-part="(head|body)"\]$/));
  // (last on top, as Figma draws a box by default: the body after the header paints over the header's menu, though the
  // browser paints a part out of the flow over every child in the flow after its holder; so said by z-index)
  const lastOn = { ...side, anatomy: { ...side.anatomy, root: { kind: 'container', layout: { direction: 'column' } } } };
  const lcss = toCss(lastOn, 'side', { naming: ELEMENT });
  ok('a box drawn last on top whose first child holds a part spilling over the next says the next is on top', zIn(lcss, 'body') > zIn(lcss, 'head'), lcss);
  // (a box with one child has no sibling for a spill to cross: not restacked by it, its first-on-top note kept)
  const lone = { ...side, anatomy: { root: side.anatomy.root, head: side.anatomy.head, 'head/trigger': side.anatomy['head/trigger'] } };
  const lonecss = toCss(lone, 'side', { naming: ELEMENT });
  ok('a box whose one child spills is not restacked by it', !sets(lonecss, 'isolation', /ds-side$/) && !sets(lonecss, 'z-index', /\[data-part="head"\]$/), lonecss);
  // (the deepest boxes judged first: a sibling restacked itself under one prop (its own menu, first on top) is isolated
  // at every prop, so at another prop it already paints over the spilling child before it, as the design stacks them;
  // judged before it, it would read as unlifted there and the box holding both restacked for nothing)
  const foot = { kind: 'container', parent: 'root', order: 1, layout: { direction: 'column', firstOnTop: true } };
  const twoMenus = { ...side, props: { open: side.props.open, more: { type: 'boolean', default: false, axis: true } }, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, head: box('root', 0), 'head/trigger': { ...flowAt(0), parent: 'head' }, foot, 'foot/a': { ...flowAt(0), parent: 'foot' } },
    variants: [{ when: { open: true }, add: { 'head/menu': menuOf('head') } }, { when: { more: true }, add: { 'foot/menu': menuOf('foot') } }] };
  const tcss = toCss(twoMenus, 'side', { naming: ELEMENT });
  ok('boxes are judged deepest first: one isolated for a prop of its own paints over a spilling sibling before it at every prop', !sets(tcss, 'isolation', /ds-side$/) && has(tcss, /\[data-part="foot"\]$/, { 'isolation': 'isolate' }), tcss);
  // (a placed component whose own root clips: nothing it holds leaves it)
  const clippedDrop = { ...drop, anatomy: { ...drop.anatomy, root: { ...drop.anatomy.root, overflow: 'hidden' } } };
  ok('a placed component whose own root clips spills nothing', !sets(toCss(placing, 'side', { naming: ELEMENT, mains: (n) => (n === 'Drop' ? { ...clippedDrop, folder: 'drop' } : null) }), 'z-index', /\[data-part="(head|body)"\]$/));
  // (and by the props it is placed at: its menu drawn only where it is open)
  const openDrop = { ...drop, props: { open: { type: 'boolean', default: false, figma: 'Open' } }, anatomy: { root: drop.anatomy.root, trigger: drop.anatomy.trigger }, variants: [{ when: { open: true }, add: { menu: drop.anatomy.menu } }] };
  const at = (w) => toCss({ ...placing, anatomy: { ...placing.anatomy, 'head/trigger': { ...placing.anatomy['head/trigger'], ...(w && { with: w }) } } }, 'side', { naming: ELEMENT, mains: (n) => (n === 'Drop' ? { ...openDrop, folder: 'drop' } : null) });
  const shut2 = at(null), open2 = at({ Open: true });
  ok('a placed component spills by the props it is placed at: open, the box above restacked; shut, not', zIn(open2, 'body') > zIn(open2, 'head') && !sets(shut2, 'z-index', /\[data-part="(head|body)"\]$/), shut2 + open2);
}
// a placed control the Selected layer names is the one the state reaches, at its depth; another control is not
const card = { ...chip, anatomy: { ...chip.anatomy, top: { kind: 'container', parent: 'root', order: 1, layout: { direction: 'row' } }, 'top/check': { kind: 'instance', parent: 'top', order: 0, component: 'Checkbox', with: { Selected: 'False' } }, foot: { kind: 'instance', parent: 'root', order: 2, component: 'Button' } },
  variants: [...chip.variants, { when: { selected: true }, set: { 'top/check.with': { Selected: 'True' } } }] };
const ccss = toCss(card, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('DELIBERATE (the spelling of a selector is the contract, no declaration to read): a placed control the contract names drives the state, and no other', ccss.includes(':has(> .ds-chip__top > .ds-chip__check :checked)') && ccss.includes(':has(> .ds-chip__top > .ds-chip__check :disabled)') && !ccss.includes('__foot :') && !/:has\(:/.test(ccss) && !ccss.includes(':has(> :disabled)') && !ccss.includes(':has(> :checked)') && selfCheck(card).length === 0);
// where Figma draws no disabled hover, a disabled box under the pointer is drawn at rest: rest admits it
const restDis = toCss({ ...chip, props: { ...chip.props, state: { ...chip.props.state, values: ['rest', 'hover', 'press'], pointer: ['hover', 'press'] } }, variants: [...chip.variants, { when: { state: 'press' }, set: { 'root.background': 'C/p' } }, { when: { state: 'rest', disabled: true }, set: { 'root.background': 'C/r' } }] }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('rest is also a disabled box hovered, where disabled hover is not drawn', condition(chip, namer('chip'), 'state', 'rest').includes(':not(:hover:not(:is([data-disabled]') && !restDis.includes('undefined'));
// rest, where the product sets states of its own (disabled, read-only, active), is none of them: a rule naming rest never
// reaches a disabled box (a library's slider: a rest rule's display: none hid its handle at disabled and active)
{ const sl = { contract: 1, component: 'Slide', props: { state: { type: 'enum', values: ['rest', 'hover', 'disabled'], default: 'rest', role: 'interaction', pointer: ['hover'] } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const r = condition(sl, namer('slide'), 'state', 'rest');
  ok('rest, beside states the product sets, excludes them by its attribute', r.includes(':not(:hover)') && /:is\(\[data-state="rest"\], :not\(\[data-state\]\)\)/.test(r) && !/data-state/.test(condition(chip, namer('chip'), 'state', 'rest'))); }
// numbered copies of a placed component in one box are rows of one kind: the first's class and rule, no numbered parts
const rows = toCss({ ...chip, anatomy: { ...chip.anatomy, nav: { kind: 'container', parent: 'root', order: 1, layout: { direction: 'column' } }, 'nav/item': { kind: 'instance', parent: 'nav', order: 0, component: 'Row', width: 'fill' }, 'nav/item_2': { kind: 'instance', parent: 'nav', order: 1, component: 'Row', width: 'fill' } } }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
const odd = toCss({ ...chip, anatomy: { ...chip.anatomy, nav: { kind: 'container', parent: 'root', order: 1, layout: { direction: 'column' } }, 'nav/day': { kind: 'instance', parent: 'nav', order: 0, component: 'Day', opacity: 'O/dim' }, 'nav/day_2': { kind: 'instance', parent: 'nav', order: 1, component: 'Day', width: 'fill' } } }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('a copy drawn otherwise than its first stays a part of its own', has(odd, /__day-2$/, { 'align-self': 'stretch' }) && sets(odd, 'opacity', /__day$/));
const texts = toCss({ ...chip, anatomy: { ...chip.anatomy, title: { kind: 'text', parent: 'root', order: 1, color: 'C/a' }, title_2: { kind: 'text', parent: 'root', order: 2, color: 'C/b' } } }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('DELIBERATE (the spelling of a selector is the contract, no declaration to read; the class a copy takes): numbered copies of a placed component take their first\'s class; two texts stay two parts', rows.includes('.ds-chip__nav > .ds-chip__item {') && !/item-2/.test(rows) && texts.includes('__title-2 {') && texts.includes('var(--c-b)'));
// a slot's children are its sample, drawn while the caller passes nothing: one rule places any child a caller puts there,
// placed and no more, and each part of the sample is written by its own class, as the design draws it (what the
// rule for any child says that a sample's child does not, unset on it)
const slotted = toCss({ ...chip, anatomy: { ...chip.anatomy, slot: { kind: 'slot', parent: 'root', order: 1, layout: { direction: 'column' } }, 'slot/item': { kind: 'container', parent: 'slot', order: 0, width: 'fill', background: 'C/x', layout: { direction: 'row' } }, 'slot/item/label': { kind: 'text', parent: 'slot/item', order: 0, color: 'C/y' }, 'slot/item_2': { kind: 'instance', parent: 'slot', order: 1, component: 'Badge', width: 'fill' } } }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
// covers to-code: slot
ok('a slot\'s rule for any child places it and no more', has(slotted, /\.ds-chip__slot > \*$/, { 'align-self': 'stretch' }));
// covers to-code: slot
ok('a slot\'s sample is written part by part, as the design draws it', has(slotted, /\.ds-chip__slot > \.ds-chip__item$/, { 'background': 'var(--c-x)' }) && has(slotted, /\.ds-chip__item > \.ds-chip__slot-item-label$/, { 'color': 'var(--c-y)' }));
// a focus ring drawn as a layer of its own is the parent's outline, offset by its clear less its width
const ringed = { ...chip, variants: [...chip.variants, { when: { state: 'hover' }, add: {} }], props: { ...chip.props, state: { ...chip.props.state, values: ['rest', 'hover', 'focus'], pointer: ['hover', 'focus'] } } };
ringed.variants.push({ when: { state: 'focus' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus/colour', width: [2, 2, 2, 2] } } } });
const rcss = toCss(ringed, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
// covers to-code: state-focus css-outline-focus
ok('a ring layer is an outline on what it rings, offset 4 less 2, read through the ring knob, and no element of its own', has(rcss, /\.ds-chip:where\(:is\(:focus-visible, :has\(:focus-visible\)\)\)$/, { 'outline': 'var(--ds-ring, 2px solid var(--focus-colour))', 'outline-offset': '2px' }) && !sheetRules(rcss).some((r) => /__ring/.test(r.sel)));
// the ring's corners: a box that paints nothing takes them less the clearance while focused; one that paints keeps its own
const cornered = (root, painted = false) => { const r = JSON.parse(JSON.stringify(ringed)); for (const v of r.variants) if (v.set) for (const k of Object.keys(v.set)) if (/^root\.(background|border|shadow|overflow|shape|mask)$/.test(k)) delete v.set[k]; if (painted) r.variants.unshift({ when: { size: 'sm' }, set: { 'root.background': 'C/x' } }); r.anatomy.root = { ...r.anatomy.root, ...root }; delete r.anatomy.root.background; Object.assign(r.anatomy.root, root); r.variants.at(-1).add.ring.radius = 'Corner/16'; return toCss(r, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: RANGED }); };
// (the corner token's least known over the clearance, the settings' tokenRange: else its corner less the clearance may be
// below 0, and the ring takes a box at its own edge, report 6b692eed)
const RANGED = { ...HOUSE, tokenRange: { 'Corner/16': [16, 16] } };
// a painted one keeps its own, and the ring is a box of its own over it (::after) with the ring's corners; one that
// clips, with the ring outside it, would cut that box off: it keeps the outline and says so
const painted = cornered({ background: 'C/x' }), clipped = cornered({ overflow: 'hidden' });
{
  // ringed by a box of its own while focused: a box whose stroke is a shadow ring keeps that ring's transparent outline
  // (forced colours still draw its stroke at focus); a box with no outline of its own turns the browser's off with 0
  const stroked = cornered({ background: 'C/x', border: { color: 'C/line', width: 1, align: 'inside' } });
  const focused = (css) => sheetRules(css).filter((r) => /:focus-visible/.test(r.sel) && r.d.position === 'relative');
  ok('a painted box ringed by a box of its own keeps its stroke\'s transparent outline at focus; one with none says outline: 0', !focused(stroked).some((r) => 'outline' in r.d) && has(stroked, '.ds-chip', { outline: /^1px solid transparent/ }) && focused(painted).some((r) => r.d.outline === '0') && !holds(painted, 'outline', /^none/));
}
{
  // 2026-12-03 review: a gradient stroke is border-image, no outline, so the browser's focus outline is turned off at
  // focus beside the box ringing it; whether a box has an outline is css.mjs's own reading (outlineOf), one owner
  const graded = cornered({ background: 'C/x', border: { color: 'GRADIENT_LINEAR', width: 1, align: 'outside' } });
  const focused = (css) => sheetRules(css).filter((r) => /:focus-visible/.test(r.sel) && r.d.position === 'relative');
  ok('a painted box with a gradient stroke ringed by a box of its own turns the browser\'s outline off at focus', focused(graded).some((r) => r.d.outline === '0'));
  // and by the same widths and shapes as the sheet: a side's own weight where no width is said; a 0-wide graphic is a line
  const sided = { border: { color: 'C/x', align: 'outside', sides: { top: 2, end: 2, bottom: 2, start: 1 } } };
  ok('outlineOf: a stroke drawn as the outline, a shadow ring\'s transparent one, and none for a gradient, a line, a border or sides of two weights',
    outlineOf({ border: { color: 'C/x', align: 'outside' } }) === 'stroke' && outlineOf({ border: { color: 'C/x', align: 'inside' } }) === 'transparent'
    && outlineOf({ border: { color: { type: 'GRADIENT_LINEAR', stops: [] }, align: 'outside' } }) === null && outlineOf({ border: { color: 'GRADIENT_LINEAR', align: 'outside' } }) === null
    && outlineOf({ kind: 'graphic', width: 0, height: 24, border: { color: 'C/x', align: 'outside' } }) === null && outlineOf(sided) === null
    && outlineOf({ border: { color: 'C/x', align: 'inside', inLayout: true } }) === null && !/outline/.test(declarations(sided, {}, { token: (t) => t }).decls.map(([p]) => p).join(' ')));
}
ok('a bare box takes the ring\'s corners less its clearance while focused; a painted one keeps its own, ringed by a box of its own; a clipping one, the ring outside, says so', has(cornered({}), /./, { 'outline-offset': '2px', 'border-radius': 'calc(var(--corner-16) - 4px)' }) && has(painted, /\)\)\)$/, { 'position': 'relative' }) && has(painted, /::after$/, { content: '""', position: 'absolute', inset: '0', 'border-radius': 'calc(var(--corner-16) - 4px)', 'pointer-events': 'none', outline: /^var\(--ds-ring/ }) && !/focus ring's corners/.test(painted) && /focus ring's corners/.test(clipped) && !has(clipped, /::after$/, { outline: /./ }) && has(clipped, /::after$/, { 'content': 'none' }));
// a box with a border in the layout: its own box covers the border box, out past the border
const bordered = cornered({ border: { color: 'C/x', width: [1, 1, 2, 1], inLayout: true } });
ok('a ring\'s own box stands over a border in the layout, its border box', has(bordered, /::after$/, { 'inset': '-1px -1px -2px -1px' }));
// a box that clips at rest and not while focused is bare where its ring is drawn: it takes the ring's corners
const unclipped = (() => { const r = JSON.parse(JSON.stringify(ringed)); for (const v of r.variants) if (v.set) for (const k of Object.keys(v.set)) if (/^root\.(background|border|shadow|overflow|shape|mask)$/.test(k)) delete v.set[k]; delete r.anatomy.root.background; r.anatomy.root.overflow = 'hidden'; r.variants.at(-1).add.ring.radius = 'Corner/16'; r.variants.push({ when: { state: 'focus' }, set: { 'root.overflow': null } }); return toCss(r, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, settings: RANGED }); })();
ok('a box that stops clipping when focused takes the ring\'s corners there, no box of its own', has(unclipped, /^\.ds-chip:where\(:is\(:focus-visible/, { 'border-radius': /^calc\(var\(--corner-16\) - 4px\)/ }) && !has(unclipped, /::after$/, { outline: /./ }));
// a box bare at one size and painted at another: its own box at the second, its outline at the first and no box beside
// it there, which the ::after rule would otherwise double; the ring knob kept in every rule
const once = cornered({}, true);
ok('a box painted in one combination is ringed by a box of its own there, and draws none where its outline rings it', has(once, /::after$/, { 'outline': /^var\(--ds-ring/ }) && has(once, /::after$/, { 'content': 'none' }) && !sheetRules(once).some((r) => /^2px solid/.test(r.d.outline || '')));
ok('a bare box that clips what it holds keeps its corners at focus', !/calc\(var\(--corner-16\)/.test(cornered({ overflow: 'hidden' })));
// (report 6b692eed, 2026-12-17: a ring whose corner is no more than its clearance, ring 4 clear 4 about a square box, was
// the box's outline, square, the design 4; an outline's corner is its box's grown by the clearance, and a square one stays
// square (knowledge/code/figma-handoff.md, Focus rings, Corners). Where no corner on a box at the ringed box's edge draws
// the ring's, it is drawn on a box at the ring layer's own edge with its own corner, the outline inside that edge)
{ const state = { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const box = (root, ring, settings = undefined) => toCss({ component: 'Sq', props: { state }, anatomy: { root: { kind: 'container', width: 80, height: 40, ...root } },
    variants: [{ when: { state: 'focus' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', ...ring } } }] }, 'sq', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, ...(settings && { settings: { ...HOUSE, ...settings } }) });
  const after = (css, d) => has(css, /::after$/, { content: '""', position: 'absolute', 'pointer-events': 'none', outline: /^var\(--ds-ring/, ...d });
  const square = box({}, { radius: 4 });
  ok('a ring of corner 4, 4 clear of a square box, is drawn on a box at its own edge with its corner: inset -4, corner 4, the outline inside that edge; the box\'s own outline off',
    after(square, { inset: '-4px', 'border-radius': '4px', 'outline-offset': '-2px' }) && has(square, /:focus-visible/, { position: 'relative', outline: '0' }) && !holds(square, 'border-radius', /^0px$|calc/), square);
  ok('…a corner under its clearance, on a painted box too, the same; a square ring about a rounded box is drawn square',
    after(box({}, { radius: 2 }), { inset: '-4px', 'border-radius': '2px' }) && after(box({ background: 'Bg' }, { radius: 3 }), { 'border-radius': '3px', 'outline-offset': '-2px' })
    && after(box({ background: 'Bg', radius: 8 }, {}), { inset: '-4px', 'border-radius': '0', 'outline-offset': '-2px' }));
  ok('…a ring of the box\'s own corner standing clear of it is the box\'s corner less the clearance, not the box\'s grown by it',
    after(box({ background: 'Bg', radius: 8 }, { radius: 8 }), { inset: '0', 'border-radius': '4px', 'outline-offset': '2px' }));
  ok('…its outline across the layer\'s edge or outside it starts there: minus half the width, or 0',
    after(box({}, { radius: 4, border: { color: 'Focus', width: 2, align: 'center' } }), { 'outline-offset': '-1px', 'border-radius': '4px' }) && after(box({}, { radius: 4, border: { color: 'Focus', width: 2, align: 'outside' } }), { 'outline-offset': '0', inset: '-4px' }));
  ok('…over a border in the layout, past it by the clearance',
    after(box({ border: { color: 'Line', width: [1, 1, 2, 1], inLayout: true } }, { radius: 4 }), { inset: '-5px -5px -6px -5px' }));
  const clips = box({ overflow: 'hidden' }, { radius: 4 });
  ok('…a box that clips, the ring outside it, would cut that box off: it keeps the outline and says so', !has(clips, /::after$/, { outline: /./ }) && /focus ring's corners \(4\)/.test(clips), clips);
  ok('…a ring rounder than its clearance about a bare box, or square about a square box, stays the box\'s outline',
    !has(box({}, { radius: 8 }), /::after$/, { outline: /./ }) && has(box({}, { radius: 8 }), /:focus-visible/, { 'border-radius': '4px' }) && !has(box({}, {}), /::after$/, { outline: /./ }) && !has(box({ background: 'Bg' }, {}), /::after$/, { outline: /./ }));
  // (review: a corner token is less its clearance only where the least it takes is known over it; else, or at no more, a box
  // at the ring's own edge with the token; an explicit square corner is square, as an unsaid one)
  ok('a ring\'s corner token, its least unknown or no more than its clearance, is drawn on a box at its own edge with the token; known over it, the box\'s corner less the clearance',
    after(box({}, { radius: 'Corner/4' }), { inset: '-4px', 'border-radius': 'var(--corner-4)', 'outline-offset': '-2px' }) && after(box({}, { radius: 'Corner/4' }, { tokenRange: { 'Corner/4': [4, 8] } }), { 'border-radius': 'var(--corner-4)' })
    && has(box({}, { radius: 'Corner/8' }, { tokenRange: { 'Corner/8': [6, 8] } }), /:focus-visible/, { 'border-radius': 'calc(var(--corner-8) - 4px)' }) && !has(box({}, { radius: 'Corner/8' }, { tokenRange: { 'Corner/8': [6, 8] } }), /::after$/, { outline: /./ }));
  ok('…a square ring said 0 about a box said 0 is the box\'s outline', !has(box({ radius: 0 }, { radius: 0 }), /::after$/, { outline: /./ }) && !has(box({ background: 'Bg', radius: 0 }, { radius: 0 }), /::after$/, { outline: /./ }));
  { // a bare box ringed at its own edge at one size and by its outline at another: the second draws no box beside its outline
    const two = toCss({ component: 'Sq', props: { state, size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' } }, anatomy: { root: { kind: 'container', width: 80, height: 40 } },
      variants: [{ when: { state: 'focus', size: 'sm' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', radius: 4 } } },
        { when: { state: 'focus', size: 'lg' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', radius: 12 } } }] }, 'sq', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
    ok('…a box ringed at its own edge in one combination and by its outline in another is never ringed twice: no box of its own beside the outline', after(two, { 'border-radius': '4px' }) && has(two, /::after$/, { content: 'none' }) && has(two, /:focus-visible/, { 'border-radius': '8px' }), two); }
  // in Chrome, the ring the sheet draws at focus is pixel for pixel the ring layer the design draws: a border of the ring's
  // width and corner on a box at the layer's own edge (markup as a project writes it by hand: one element, no ring part)
  const { findChrome, launch, pageTarget, attach, navigate, viewport, screenshot, forceState } = await import('../shared/cdp.mjs');
  const { png } = await import('../parity/shots.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to draw the ring in (none found: install Chrome, the one browser these tests use)', false);
  else {
    const browser = await launch({});
    try {
      const tab = await attach(await pageTarget(browser.endpoint));
      await viewport(tab, 160, 120);
      const pixels = async (css, focus, ref = '') => {
        await navigate(tab, `data:text/html,${encodeURIComponent(`<!doctype html><style>:root{--focus:#000;--bg:#ccc;--corner-4:4px}body{margin:0;background:#fff}.ds-sq{position:absolute;left:40px;top:40px}${css}${ref}</style><div class="ds-sq" tabindex="0"></div><i class="ref"></i>`)}`);
        if (focus) await forceState(tab, [{ selector: '.ds-sq', pseudo: 'focus-visible' }]);
        return png(Buffer.from(await screenshot(tab), 'base64')).data;
      };
      // [box, ring, the layer as the design draws it: its border's alignment, the stroke's outer edge and corner]
      // (a stroke across the layer's edge or outside it: Figma's outer corner is the layer's grown by the stroke's reach,
      // its inner the layer's less what reaches in, never below 0, and a square one stays square (figma-fact:ring-stroke-corner-grows,
      // probed in Figma 126.13.5): a 2px border at the outer edge with that corner draws both)
      const centre = { color: 'Focus', width: 2, align: 'center' }, outside = { color: 'Focus', width: 2, align: 'outside' };
      const cases = [[{}, { radius: 4 }, 4, 4], [{}, { radius: 2 }, 4, 2], [{ background: 'Bg' }, { radius: 4 }, 4, 4], [{ background: 'Bg', radius: 8 }, {}, 4, 0],
        [{ background: 'Bg', radius: 8 }, { radius: 8 }, 4, 8], [{}, { radius: 'Corner/4' }, 4, 4], [{}, { radius: 4, border: centre }, 5, 5], [{}, { radius: 4, border: outside }, 6, 6],
        [{}, { radius: 1, border: centre }, 5, 2], [{}, { radius: 1, border: outside }, 6, 3], [{}, { border: centre }, 5, 0], [{}, { border: outside }, 6, 0],
        [{}, { radius: 8, border: centre }, 5, 9], [{}, { radius: 8, border: outside }, 6, 10], [{ background: 'Bg', radius: 8 }, { border: outside }, 6, 0]];
      const off = [];
      for (const [root, ring, edge, corner] of cases) {
        const css = box(root, ring);
        const ref = `.ref{position:absolute;left:${40 - edge}px;top:${40 - edge}px;width:${80 + 2 * edge}px;height:${40 + 2 * edge}px;box-sizing:border-box;border:2px solid #000;border-radius:${corner}px}`;
        const [got, want] = [await pixels(css, true), await pixels(css, false, ref)];
        const diff = got.reduce((t, v, i) => t + (Math.abs(v - want[i]) > 8 ? 1 : 0), 0);
        if (diff) off.push(`${JSON.stringify([root, ring])}: ${diff} channels off`);
      }
      ok('in Chrome the ring drawn at focus is the design\'s layer pixel for pixel: corner 4 or 2 clear 4 of a square box, bare or painted; square about a rounded box; the box\'s own corner 4 clear; across or outside its edge, a border at the stroke\'s outer edge grown by its reach', !off.length, off.join('; '));
      // a round join on a square box: Figma's outer corner a quarter circle of the stroke's reach, its inner square
      // (figma-fact:ring-stroke-corner-grows)
      const turned = [];
      for (const [align, edge] of [['outside', 8], ['center', 4]]) {
        const { decls } = declarations({ kind: 'graphic', width: 80, height: 40, border: { color: '#000000', width: 8, align, join: 'round' } }, {}, names);
        const got = await pixels(`.ds-sq{width:80px;height:40px;${decls.filter(([p]) => /^(outline|border)/.test(p)).map(([p, v]) => `${p}:${v}`).join(';')}}`, false);
        const want = await pixels('', false, `.ref{position:absolute;left:${40 - edge}px;top:${40 - edge}px;width:${80 + 2 * edge}px;height:${40 + 2 * edge}px;box-sizing:border-box;border:8px solid #000;border-radius:${edge}px}`);
        const diff = got.reduce((t, v, i) => t + (Math.abs(v - want[i]) > 8 ? 1 : 0), 0);
        if (diff) turned.push(`${align}: ${diff} channels off`);
      }
      ok('in Chrome a square box\'s stroke with a round join is round outside by its reach and square inside, across its edge and outside it', !turned.length, turned.join('; '));
    } finally { await browser.close(); }
  } }
// (2026-12-11, S2 NG-b, no-guess row 91: a ring stroked at a weight per side, all one, and no one width said was drawn
// 1px, a width taken; its sides' weight is the ring's, and a ring no weight is recorded for is no outline)
const bySides = JSON.parse(JSON.stringify(ringed)); Object.assign(bySides.variants.at(-1).add.ring.border, { width: undefined, sides: { top: 3, end: 3, bottom: 3, start: 3 } });
const noWeight = JSON.parse(JSON.stringify(ringed)); delete noWeight.variants.at(-1).add.ring.border.width;
under(bySides, { checkedAxis: 'selected' }); under(noWeight, { checkedAxis: 'selected' });
ok('a ring stroked by its sides\' weight is an outline of that weight; one whose weight nothing records is drawn at none taken for it',
  has(toCss(bySides, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), /:focus-visible/, { 'outline': 'var(--ds-ring, 3px solid var(--focus-colour))', 'outline-offset': '1px' })
  && !sheetRules(toCss(noWeight, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } })).some((r) => /\b1px solid var\(--focus-colour\)/.test(Object.values(r.d).join(' '))));
const outside = JSON.parse(JSON.stringify(ringed)); outside.variants.at(-1).add.ring.border.align = 'outside';
ok('a ring stroked outside its layer starts at the layer\'s edge: offset 4, not 6', holds(toCss(outside, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), 'outline-offset', '4px'));
// 2026-12-23: a ring at its box's own edge, its width a token: worked out from that token alone, no length written beside it
{ const flush = (align, width = 'Focus/width') => { const x = JSON.parse(JSON.stringify(ringed)), ring = x.variants.at(-1).add.ring; Object.assign(ring.absolute, { x: 0, y: 0, end: 0, bottom: 0 }); Object.assign(ring.border, { width, align });
    return toCss(x, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }); };
  ok('a ring at its box\'s own edge is offset by its stroke alone: a width a token names leaves no literal, a number\'s is as it was',
    holds(flush('inside'), 'outline-offset', 'calc(-1 * var(--focus-width))') && holds(flush('center'), 'outline-offset', 'calc(var(--focus-width) / -2)') && holds(flush('outside'), 'outline-offset', '0')
    && !/outline-offset: [^;]*\dpx/.test(flush('inside') + flush('center') + flush('outside')) && holds(flush('inside', 2), 'outline-offset', '-2px'), flush('inside')); }
// a ring layer another combination draws as a box (a library's focusBorder, shown open and drawn at focus): where its outline
// rings, the box draws nothing, or a rule of that combination reaches there and the layer is drawn twice
const boxed = JSON.parse(JSON.stringify(ringed)); boxed.variants.push({ when: { selected: true }, add: { ring: boxed.variants.at(-1).add.ring } });
const bcss = toCss(boxed, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('a ring layer drawn as a box at another combination draws nothing where its outline rings it, and the cascade replays it',
  has(bcss, /:focus-visible[^{]*> \.ds-chip__ring$/, { 'display': 'none' }) && has(bcss, /^\.ds-chip:where\(:is\(:focus-visible/, { outline: /^var\(--ds-ring/ }) && selfCheck(boxed).length === 0 && !has(rcss, /__ring$/, { 'display': 'none' }));
// the disabled dim on the root reads the dim knob, so a holder that dims sets it to 1 and its parts dim once (code-standard rule 62)
const dimmed = toCss(chip, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
// covers to-code: state-disabled opacity
ok('the disabled dim on the root reads the dim knob first, and sets it on what the root holds', holds(dimmed, 'opacity', 'var(--ds-dim, var(--state-disabled-opacity))') && has(dimmed, /\) > \*$/, { '--ds-dim': '1' }));
// a later disabled rule that undoes the dim takes the knob back, so a disabled part inside dims itself again
const undim = toCss({ ...chip, variants: [...chip.variants, { when: { selected: true, disabled: true }, set: { 'root.opacity': null } }] }, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
ok('a disabled rule that undoes the dim sets the knob back to initial', has(undim, /> \*$/, { '--ds-dim': 'initial' }));
ok('a stroke with no paint draws nothing', !('box-shadow' in decl({ border: { width: 'Stroke/1' } })) && !('border' in decl({ border: { width: 1, inLayout: true } })));

// many axes, a pointer state, a pair, a combination's own and a combination left out: the rules that hold, found by the
// index, are those a one-by-one scan finds, in order; and the check that checks each case once (selfCheck) finds what
// checking every combination on its own finds, a seeded wrong value at every combination it reaches
// (seeded by hand, this cannot find a gap in what the check groups combinations by: the sample of stored contracts
// below compares the two on real contracts)
{ const many = { contract: 1, component: 'Many',
    props: { a: { type: 'boolean', default: false, axis: true }, b: { type: 'boolean', default: false, axis: true }, d: { type: 'boolean', default: true, axis: true },
      size: { type: 'enum', values: ['md', 'sm', 'lg'], default: 'md' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 'S/4' }, background: 'C/rest' }, icon: { kind: 'container', parent: 'root', order: 0, width: 16, height: 16, background: 'C/icon' },
      label: { kind: 'text', parent: 'root', order: 1, typography: 'Label/md', color: 'T/base' } },
    variants: [{ when: { a: true }, remove: ['icon'] }, { when: { b: true }, set: { 'icon.background': 'C/b' } }, { when: { d: false }, set: { 'label.color': 'T/off' } },
      { when: { size: 'sm' }, set: { 'label.typography': 'Label/sm' } }, { when: { size: 'lg' }, set: { 'label.typography': 'Label/lg' } }, { when: { state: 'hover' }, set: { 'root.background': 'C/hover' } },
      { when: { b: true, state: 'hover' }, set: { 'icon.background': 'C/b-hover' } },
      { combination: true, when: { a: false, b: true, d: true, size: 'lg', state: 'hover' }, set: { 'root.background': 'C/lg-hover' } }],
    invalid: [{ d: false, state: 'hover' }] };
  const { rules } = rulesOf(many), dflt = { a: false, b: false, d: true, size: 'md', state: 'rest' };
  const scan = (full) => rules.filter((r) => Object.entries(r.when).every(([k, v]) => full[k] === v));
  ok('the rules that hold at a combination, found by the index, are those a one-by-one scan finds, in order',
    combinations(many).every((m) => { const full = { ...dflt, ...m }; const x = rulesAt(rules, full), y = scan(full); return x.length === y.length && x.every((r, i) => r === y[i]); }) && rules.length > 5);
  const k = rules.findIndex((r) => Object.keys(r.when).length === 1 && r.parts.label);
  // (and a rule of a prop whose layer changes nothing drawn where the icon is gone: the same anatomy, other rules)
  const seeded = [...rules.map((r, i) => (i === k ? { ...r, parts: { ...r.parts, label: new Map([...r.parts.label].map(([p, d]) => [p, { ...d, v: 'var(--wrong)' }])) } } : r)),
    { when: { b: true }, weight: 1, parts: { label: new Map([['letter-spacing', { v: '1px' }]]) } }];
  const said = (list) => new Set(list.map((o) => JSON.stringify([o.when, o.part, o.property, o.want, o.got])));
  const once = said(selfCheck(many, seeded)), each = said(selfCheck(many, seeded, undefined, HOUSE, null, { each: true }));
  ok('the check that checks each case once finds what checking every combination on its own finds: a seeded wrong value, wherever it reaches',
    selfCheck(many, rules).length === 0 && each.size > 1 && once.size === each.size && [...each].every((x) => once.has(x)) && [...each].some((x) => x.includes('letter-spacing') && x.includes('"a":true'))); }

// every contract stored on this machine: check-rebuild.mjs, which bin/check runs on each project's store (s_rebuild), its
// red judged against main's toolkit so a project's own contract never turns this suite red; here on stand-in stores:
// one that rebuilds, one whose contract does not parse, one whose rebuild crashes
const require = createRequire(import.meta.url);
{ const { spawnSync } = await import('node:child_process');
  const script = new URL('./check-rebuild.mjs', import.meta.url).pathname;
  const store = (name, body) => { const d = path.join(STAND_IN, 'stores', name); fs.mkdirSync(path.join(d, 'chip'), { recursive: true }); fs.writeFileSync(path.join(d, 'chip', 'contract.json'), body); return d; };
  const chip = { contract: 1, component: 'Chip', props: { size: { type: 'enum', values: ['sm', 'md'], default: 'md' } }, anatomy: { root: { kind: 'container', background: 'C/rest' } }, variants: [{ when: { size: 'sm' }, set: { 'root.background': 'C/sm' } }] };
  const run = (d) => spawnSync(process.execPath, [script, d], { encoding: 'utf8' });
  const good = run(store('good', JSON.stringify(chip)));
  ok('a store whose contracts rebuild every variant passes, and says how many it read and sampled', good.status === 0 && /^1 contracts, 1 sampled, 0 problems$/m.test(good.stdout), good.stdout + good.stderr);
  const unread = run(path.join(STAND_IN, 'sample', 'figma-design-system', 'snapshot', 'components'));
  ok("a stored contract that does not parse is named as the store's problem, never a crash", unread.status === 1 && /^chip: its contract does not parse/m.test(unread.stdout), unread.stdout + unread.stderr);
  const crash = run(store('crash', JSON.stringify({ ...chip, variants: 7 })));
  ok('a stored contract that crashes the rebuild is a problem named, never "not read" and a skip', crash.status === 1 && /^chip: the rebuild crashed/m.test(crash.stdout), crash.stdout + crash.stderr); }

// a part inside a placed component a pointer state and a selection put in (a row's cell padding at hover and selected):
// at rest the component draws it in its own values, so the sheet never hides it there; nor is a hide flagged as a display
// the combination lacks where it is hidden (a glyph in it)
{ const pad = { kind: 'container', layout: { direction: 'column', gap: 0, padding: { top: 16, end: 16, bottom: 16, start: 16 } } };
  const cell = { contract: 1, component: 'Cell', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, pad: { ...pad, parent: 'root' }, 'pad/label': { kind: 'text', parent: 'pad', content: 'x', color: 'T/base' } }, variants: [] };
  const inside = { 'col/pad': { ...pad, parent: 'col' }, 'col/pad/icon': { kind: 'instance', parent: 'col/pad', component: 'Icon', with: { '<icon>': 'Chevron' } } };
  const row = { contract: 1, component: 'Row', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] }, selected: { type: 'boolean', default: false, axis: true } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' }, background: 'C/rest' }, col: { kind: 'instance', parent: 'root', component: 'Cell' } },
    variants: [{ when: { state: 'hover' }, set: { 'root.background': 'C/hover' }, add: inside }, { when: { selected: true }, set: { 'root.background': 'C/on' }, add: inside }] };
  ok('a placed component\'s own part a pointer state puts in is never hidden where the component draws it, and the cascade rebuilds the row', selfCheck(row, null, require('./derive.cjs').byComponentName([cell, row])).length === 0); }

// a contract not stored yet (the contract editor's Push to code): its own stylesheet, under the folder name the store
// would give it, in the repo's styles folder by its naming, and nothing else there touched
{
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-draft-'));
  try {
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    fs.mkdirSync(path.join(repo, 'styles'));
    fs.writeFileSync(path.join(repo, 'styles', 'kept.css'), '/* by hand */\n');
    const draft = { component: 'Fresh tag', props: {}, anatomy: { root: { kind: 'container', order: 0, layout: { direction: 'row', gap: 4 } } }, variants: [] };
    fs.writeFileSync(path.join(repo, 'draft.json'), JSON.stringify(draft));
    execFileSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo, '--contract', path.join(repo, 'draft.json')], { stdio: 'pipe' });
    const css = fs.readFileSync(path.join(repo, 'styles', 'fresh-tag.css'), 'utf8');
    ok('a contract not stored yet is generated on its own, named as the store would name its folder', /\.ds-fresh-tag/.test(css) && fs.existsSync(path.join(repo, 'styles', 'kept.css')));
    const run = (...a) => { try { execFileSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo, ...a], { stdio: 'pipe' }); return 0; } catch (e) { return e.status; } };
    ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): its sheet says it is a draft\'s, so no check holds it as generated', !css.includes("Do not edit") && /from a draft contract/.test(css));
    run('--contract', path.join(repo, 'draft.json'), '--platform', 'web');
    ok('a library routed with a platform names it as the store does', fs.existsSync(path.join(repo, 'styles', 'web-fresh-tag.css')));
    fs.writeFileSync(path.join(repo, 'styles', 'kept.css'), '/* by hand */\n');
    fs.writeFileSync(path.join(repo, 'draft.json'), JSON.stringify({ ...draft, component: 'Kept' }));
    // the CLI on a stored library reads every contract under its library's settings, the draft's too
    fs.mkdirSync(path.join(repo, 'components', 'fresh-tag'), { recursive: true });
    fs.writeFileSync(path.join(repo, 'components', 'fresh-tag', 'contract.json'), JSON.stringify(draft));
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    const { spawnSync } = await import('node:child_process');
    const said = (...a) => spawnSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo, ...a], { encoding: 'utf8' }).stderr;
    ok('the to-code CLI reads each stored contract, and a draft, under its library\'s settings', ![said(), said('--contract', path.join(repo, 'draft.json'))].some((x) => /handed in with no library's settings/.test(x)));
    ok('a draft never replaces a sheet it did not write', run('--contract', path.join(repo, 'draft.json')) === 1 && fs.readFileSync(path.join(repo, 'styles', 'kept.css'), 'utf8') === '/* by hand */\n');
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}

// (S2 F31, review) a placer written alone writes the components it sets hooks on too, so they read them: a card's sheet
// written on its own, the tag's written with it, reading the colour hook the card sets
{
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-hooks-'));
  try {
    const put = (f, x) => { fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true }); fs.writeFileSync(path.join(repo, f), JSON.stringify(x)); };
    put('snapshot.config.json', { paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } });
    put('components/tag/contract.json', { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, text: { kind: 'text', parent: 'root', color: 'C/strong', content: 'x' } }, variants: [] });
    put('components/card/contract.json', { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container' }, tag: { kind: 'instance', parent: 'root', component: 'Tag', with: {} }, 'tag/text': { kind: 'text', parent: 'tag', color: 'C/danger', content: 'x' } }, variants: [] });
    execFileSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo, 'card'], { stdio: 'pipe' });
    const tag = fs.existsSync(path.join(repo, 'styles', 'tag.css')) ? fs.readFileSync(path.join(repo, 'styles', 'tag.css'), 'utf8') : '';
    ok('a placer written alone writes the components it sets hooks on too, each reading them', /color: var\(--ds-tag__text__color, var\(--c-strong\)\)/.test(tag) && /--ds-tag__text__color: var\(--[\w-]+, var\(--c-danger\)\)/.test(fs.readFileSync(path.join(repo, 'styles', 'card.css'), 'utf8')), tag);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}

// a ring code draws as an element of its own (ringCovered) only where the markup the sheet serves holds that element: the
// toolkit's own (to-markup's banner) or a project's whose parity mapping names the ring's hook. Markup written by hand
// holds none, and there the sheet turned the box's outline off for an element that is not there: no focus ring at all,
// 432 parity rows of a project's ring at 0px (S2 F23, 2026-12-11). There the ring stays the box's outline
{
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const { MARKUP_BANNER } = await import('./to-code.mjs');
  const state = { type: 'enum', values: ['default', 'focus'], default: 'default', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const btn = { contract: 1, component: 'Ring btn', props: { state }, anatomy: {
      root: { kind: 'container', layout: { direction: 'column', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 'hug', height: 'hug' },
      container: { kind: 'container', parent: 'root', order: 1, width: 'hug', height: 'hug', radius: 16, background: 'Fill', shadow: 'Elevation/raised', layout: { direction: 'row', gap: 0, padding: { top: 16, end: 16, bottom: 16, start: 16 } } } },
    variants: [{ when: { state: 'focus' }, add: { focusRing: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, radius: 20, border: { color: 'Focus', width: 2 }, shape: 'rectangle', order: 0 } } }] };
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-ring-'));
  try {
    // (its parity mappings declared as a project declares them, a module per folder: what each markup holds)
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } }, parity: { mappings: { components: { module: 'components/*/parity.mjs' } } } }));
    const own = path.join(repo, 'components', 'ring-btn');
    fs.mkdirSync(own, { recursive: true });
    fs.writeFileSync(path.join(own, 'contract.json'), JSON.stringify(btn));
    const sheet = () => { execFileSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo], { stdio: 'pipe' }); return fs.readFileSync(path.join(repo, 'styles', 'ring-btn.css'), 'utf8'); };
    const outlined = (css) => /\.ds-ring-btn:where\([^{]*focus-visible[^{]*\{[^}]*outline: [^;]*solid/.test(css) && !/outline: 0;/.test(css) && !/__focus-ring \{/.test(css);
    const element = (css) => /outline: 0;/.test(css) && /__focus-ring \{/.test(css);
    fs.writeFileSync(path.join(own, 'ring-btn.tsx'), 'export const RingBtn = () => <button className="ds-ring-btn"><span className="ds-ring-btn__container" /></button>;\n');
    const hand = sheet();
    ok('a covered ring under markup written by hand, which holds no ring element, stays its box\'s outline: no outline turned off', outlined(hand));
    fs.writeFileSync(path.join(own, 'parity.mjs'), "export const parity = { root: '.ds-ring-btn', layers: { 'Focus ring': '.ds-ring-btn' } };\nexport default parity;\n");
    ok('…and a parity mapping that names the ring by its box keeps it the outline', outlined(sheet()));
    fs.writeFileSync(path.join(own, 'parity.mjs'), "export const parity = { root: '.ds-ring-btn', layers: { 'Focus ring': '.ds-ring-btn__focus-ring' } };\nexport default parity;\n");
    ok('a project mapping that names the ring part\'s hook holds the element: the ring is drawn as one, the box\'s outline off', element(sheet()));
    fs.rmSync(path.join(own, 'parity.mjs'));
    fs.writeFileSync(path.join(own, 'ring-btn.tsx'), `/* ${MARKUP_BANNER} */\nexport const RingBtn = () => null;\n`);
    ok('the toolkit\'s own markup (to-markup\'s banner) holds the element: the ring is drawn as one', element(sheet()));
    // (the one decision, ringSettings, which from-code's reading of a project's code takes too: review, 2026-12-11), read
    // off the project's own parity mapping by each part's layer path, never off the markup's text (no-guess row 82)
    const { ringSettings } = await import('./to-code.mjs');
    const cls = { kind: 'class', prefix: 'ds-', part: '__' }, el = { kind: 'element', prefix: 'ds-' }, paths = { focusRing: 'Focus ring' };
    const held = (mapping, o = {}) => { fs.rmSync(own, { recursive: true, force: true }); fs.mkdirSync(own, { recursive: true }); fs.writeFileSync(path.join(own, 'ring-btn.tsx'), 'export const B = 1;\n'); return ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'ring-btn', contract: btn, naming: cls, mapping, paths, ...o }).ringElements !== false; };
    const at = (sel) => ({ root: '.ds-ring-btn', layers: { 'Focus ring': sel } });
    ok('…markup written by hand holds the element where its mapping reads the ring part\'s layer by that part\'s own hook, ending there',
      held(at('.ds-ring-btn__focus-ring')) && held(at('.ds-ring-btn > .ds-ring-btn__focus-ring')) && !held(at('.ds-ring-btn')) && !held(at('.ds-ring-btn__focus-ring-glow')) && !held(at('.my-ds-ring-btn__focus-ring'))
      && !held(at('.ds-ring-btn__focus-ring path')) && !held(at(null)) && !held({ root: '.ds-ring-btn', layers: {} }));
    ok('…a compound that chains the hook holds it too (review)', held(at('.ds-ring-btn > span.ds-ring-btn__focus-ring')) && held(at('.x.ds-ring-btn__focus-ring')));
    ok('…element naming alike: a mapping as to-markup writes it names the hook, in any quotes or none', held(at('ds-ring-btn > [data-part="focus-ring"]'), { naming: el }) && held(at("ds-ring-btn > [data-part='focus-ring']"), { naming: el }) && held(at('ds-ring-btn > [data-part=focus-ring]'), { naming: el }) && !held(at('ds-ring-btn > [data-part="focus-ring-x"]'), { naming: el }));
    ok('…a ruling names its selector; a layer each layersWhen also reads holds only where every one of them ends at the hook (review)',
      held(at({ selector: '.ds-ring-btn__focus-ring', why: 'x' })) && held({ ...at('.ds-ring-btn__focus-ring'), layersWhen: [{ when: {}, layers: { 'Focus ring': '.ds-ring-btn > .ds-ring-btn__focus-ring' } }] })
      && !held({ ...at('.ds-ring-btn__focus-ring'), layersWhen: [{ when: {}, layers: { 'Focus ring': '.ds-ring-btn' } }] }));
    ok('…no mapping of its own keeps the ring the box\'s outline; none handed in at all, or no paths beside one, is the caller\'s fault, thrown',
      !held(null) && /needs the project's parity mapping/.test((() => { try { held(undefined); return ''; } catch (e) { return e.message; } })()) && /needs/.test((() => { try { held(at('.x'), { paths: null }); return ''; } catch (e) { return e.message; } })()));
    ok('…a draft where the repo names a framework is drawn for the markup to-markup writes next; one where it names none is not', (fs.rmSync(own, { recursive: true, force: true }), ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'ring-btn', contract: btn, naming: cls, draft: true, framework: 'react' }).ringElements !== false)
      && ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'ring-btn', contract: btn, naming: cls, draft: true, mapping: null, paths: null }).ringElements === false);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}

// a vector the toolkit's markup draws as an SVG of its paths (vectorSvgOf, S2 F25) only where the markup the sheet serves
// is the toolkit's own: markup written by hand holds no such svg, and a sheet that gave its element the path's fill and
// stroke would paint nothing there, so its sheet draws the vector as before, the box's paint and stroke (hand-written
// markup guard, as F10's focus rings taught)
{
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const { MARKUP_BANNER, ringSettings } = await import('./to-code.mjs');
  const pin = { contract: 1, component: 'Vec pin', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 }, width: 40, height: 10 },
    wave: { kind: 'graphic', parent: 'root', order: 0, width: 20, height: 4, paths: [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], border: { color: 'Line', width: 2 } } }, variants: [] };
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-vector-'));
  try {
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    const own = path.join(repo, 'components', 'vec-pin');
    fs.mkdirSync(own, { recursive: true });
    fs.writeFileSync(path.join(own, 'contract.json'), JSON.stringify(pin));
    const sheet = () => { execFileSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo], { stdio: 'pipe' }); return fs.readFileSync(path.join(repo, 'styles', 'vec-pin.css'), 'utf8'); };
    const rule = (css) => (css.match(/\.ds-vec-pin__wave \{[^}]*\}/) || [''])[0];
    fs.writeFileSync(path.join(own, 'vec-pin.tsx'), 'export const VecPin = () => <div className="ds-vec-pin"><span className="ds-vec-pin__wave" /></div>;\n');
    const hand = rule(sheet());
    // covers to-code: vector-shape
    ok('under markup written by hand a vector the toolkit would draw as an SVG keeps the box\'s stroke: no fill or stroke for a path that is not there', !!hand && /outline|box-shadow/.test(hand) && !/(^|[\s;{])(fill|stroke)(-[a-z]+)?:/.test(hand), hand);
    fs.writeFileSync(path.join(own, 'vec-pin.tsx'), `/* ${MARKUP_BANNER} */\nexport const VecPin = () => null;\n`);
    const mine = rule(sheet());
    ok('…under the toolkit\'s own markup the sheet gives the svg\'s path its fill and stroke, and no box stroke', /fill: none/.test(mine) && /stroke: var\(/.test(mine) && /stroke-width: 2px/.test(mine) && !/outline|box-shadow/.test(mine), mine);
    ok('…one decision, ringSettings, which from-code\'s reading of a project\'s code takes too', ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'vec-pin', contract: pin, naming: { kind: 'class', prefix: 'ds-', part: '__' } }).vectorSvg !== false
      && (fs.writeFileSync(path.join(own, 'vec-pin.tsx'), 'export const X = 1;\n'), ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'vec-pin', contract: pin, naming: { kind: 'class', prefix: 'ds-', part: '__' }, mapping: null, paths: null }).vectorSvg === false));
    // (review: no markup yet where the repo names a framework is to-markup's, written next; with none named, hand-written)
    fs.rmSync(own, { recursive: true, force: true });
    ok('…and a component with no markup yet where the repo names a framework is drawn for to-markup\'s, written next', ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'vec-pin', contract: pin, naming: { kind: 'class', prefix: 'ds-', part: '__' }, framework: 'react' }).vectorSvg !== false
      && ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'vec-pin', contract: pin, naming: { kind: 'class', prefix: 'ds-', part: '__' }, mapping: null, paths: null }).vectorSvg === false);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}

{ // (review, S2 F25) a vector a held component draws as an SVG, its stroke overridden by the component placing it: the
  // override is the path's stroke, never a box outline round the svg
  const line = { kind: 'graphic', parent: 'root', width: 20, height: 4, paths: [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], border: { color: 'Line/a', width: 2 } };
  const arrow = { component: 'Arrow', folder: 'arrow', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, line }, variants: [] };
  const host = { component: 'Host', folder: 'host', props: { off: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, arrow: { kind: 'instance', parent: 'root', component: 'Arrow' }, 'arrow/line': { ...line, parent: 'arrow' } },
    variants: [{ when: { off: true }, set: { 'arrow/line.border': { color: 'Line/b', width: 2 } } }] };
  const css = toCss(host, 'host', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Arrow: arrow, Host: host } });
  const off = css.split('}').filter((r) => /data-off/.test(r) && /arrow__line/.test(r)).join('}');
  // covers to-code: vector-shape
  // (set through the held component's hook, S2 F31: its own sheet reads it as the path's stroke)
  const theirs = toCss(arrow, 'arrow', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Arrow: arrow, Host: host } });
  ok('an override of a held component\'s SVG vector\'s stroke is the path\'s stroke, no outline round its box', /--ds-arrow__line__stroke: var\(--[\w-]+, var\(--line-b\)\)/.test(off) && !/outline|box-shadow/.test(off) && /stroke: var\(--ds-arrow__line__stroke, var\(--line-a\)\)/.test(theirs), off || css);
}
/* The states and the disabled axis are read through the settings (§C F), never by the house's words. */
{
  const own = { ...HOUSE, pseudoClasses: { Hovered: ':hover', Pressed: ':active' }, disabledAxis: 'Inactive' };
  const lib = { ...chip, props: { state: { type: 'enum', values: ['idle', 'hovered', 'pressed'], default: 'idle', role: 'interaction', pointer: ['hovered', 'pressed'] }, inactive: { type: 'boolean', default: false, axis: true } },
    variants: [{ when: {}, set: { 'root.background': 'C/rest' } }, { when: { state: 'pressed' }, set: { 'root.background': 'C/press' } }, { when: { inactive: true }, set: { 'root.opacity': 'State/Disabled/opacity' } }] };
  // covers to-code: state-pressed state-hover
  ok('a library that names its states its own way is drawn by the pseudo-classes its settings give them', /:active/.test(condition(lib, namer('chip'), 'state', 'pressed', own)) && /:hover/.test(condition(lib, namer('chip'), 'state', 'idle', own)));
  // covers to-code: state-disabled
  ok('and its disabled axis, by the name its settings give it, is the control\'s disabled', /:disabled/.test(condition(lib, namer('chip'), 'inactive', true, own)) && !/:disabled/.test(condition(lib, namer('chip'), 'inactive', true, HOUSE)));
  ok('a state the settings give no pseudo-class is none: no house word stands in', !/:hover/.test(condition(lib, namer('chip'), 'state', 'hovered', { ...own, pseudoClasses: {} })));
  // one library, one word, two meanings: settled per component (projects.cjs componentSettings), never by the word
  const P = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const two = P.flatSettings({ variants: { stateAxis: 'State', pseudoClasses: { Focus: ':focus-visible', Hover: ':hover', Press: ':active' } } }, { variants: { stateValues: { Act: { 'State=Active': { pseudo: ':active', source: 'a.scss#L1' } }, Item: { 'State=Active': { pseudo: null, source: 'b.ts#L1' } } } } });
  const drawn = (component) => { const c = P.recordSettings({ ...chip, component, props: { state: { type: 'enum', values: ['enabled', 'active'], figmaValues: ['Enabled', 'Active'], default: 'enabled', role: 'interaction', pointer: [] } }, variants: [{ when: { state: 'active' }, set: { 'root.background': 'C/press' } }] }, two); return condition(c, namer('chip'), 'state', 'active', P.contractSettings(c)); };
  ok('one word is a press in one component and a state the product holds in another, each as its settings rule it', /:active/.test(drawn('Act')) && !/:active/.test(drawn('Item')) && /state/.test(drawn('Item')));
}

// a gap below 0 (rules.mjs): CSS has none, so every child after the first pulls back, the first in the flow and a
// placed part set back to 0; a variant whose gap is not below 0 says 0 for the pull, never keeps the base's
{
  const box = { kind: 'container', layout: { direction: 'row', gap: -8, align: 'start', crossAlign: 'start' } };
  const c = { contract: 1, component: 'Stack', props: { loose: { type: 'boolean', default: false } }, anatomy: { root: box, dot: { kind: 'container', parent: 'root', order: 0, position: 'absolute', absolute: { x: 0, y: 0 }, width: 4, height: 4 }, a: { kind: 'container', parent: 'root', order: 1, width: 8, height: 8 }, b: { kind: 'container', parent: 'root', order: 2, width: 8, height: 8 } }, variants: [{ when: { loose: true }, set: { 'root.layout': { ...box.layout, gap: 8 } } }] };
  const sheet = toCss(c, 'stack');
  // covers to-code: negative-gap
  ok('a gap below 0 is no gap: every child after the first in the flow pulls back by it, on its own rule', !holds(sheet, 'gap', /^\-/) && has(sheet, /\.stack > \.stack__b$/, { 'margin-inline-start': '-0.5rem' }));
  ok('the first in the flow and a placed part say 0', has(sheet, /\.stack > \.stack__a$/, { 'margin-inline-start': '0' }) && has(sheet, /\.stack > \.stack__dot$/, { 'margin-inline-start': '0' }));
  ok('a variant back to a gap of 0 or more says 0 for the pull, never unset, and replays the same', has(sheet, /data-loose[^{]*> \.stack__b$/, { 'margin-inline-start': '0' }) && !sets(sheet, 'unset') && selfCheck(c).length === 0);
}

// a padding below 0 (Figma lays it out as a negative inset: the box hugs that much less, its layers stand out past it;
// CSS has none): written 0, its children in the flow say it as margins, the first at the start along the flow, the last
// at the end, every one across it; a variant whose padding is not below 0 says 0 for each, never keeps the base's
{
  const box = { kind: 'container', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: -2, end: -4, bottom: 0, start: 0 } } };
  const c = { contract: 1, component: 'Chip', props: { flat: { type: 'boolean', default: false } }, anatomy: { root: box, dot: { kind: 'container', parent: 'root', order: 0, position: 'absolute', absolute: { x: 0, y: 0 }, width: 4, height: 4 }, a: { kind: 'container', parent: 'root', order: 1, width: 8, height: 8 }, b: { kind: 'container', parent: 'root', order: 2, width: 8, height: 8 } }, variants: [{ when: { flat: true }, set: { 'root.layout': { ...box.layout, padding: { top: 0, end: 0, bottom: 0, start: 0 } } } }] };
  const sheet = toCss(c, 'chip');
  ok('a padding below 0 is written 0, never below it', !holds(sheet, 'padding', /-/));
  ok('its children say it: the last in the flow its end, every one its top, the first its start of 0, a placed part nothing',
    has(sheet, /\.chip > \.chip__b$/, { 'margin-inline-end': '-0.25rem', 'margin-block-start': '-0.125rem' }) && has(sheet, /\.chip > \.chip__a$/, { 'margin-block-start': '-0.125rem', 'margin-inline-start': '0' })
    && !has(sheet, /\.chip > \.chip__a$/, { 'margin-inline-end': '-0.25rem' }) && !has(sheet, /\.chip > \.chip__dot$/, { 'margin-block-start': '-0.125rem' }));
  ok('a variant back to a padding of 0 says 0 for each margin, never unset, and replays the same', has(sheet, /data-flat[^{]*> \.chip__b$/, { 'margin-inline-end': '0', 'margin-block-start': '0' }) && !sets(sheet, 'unset') && selfCheck(c).length === 0);
}

// a padding below 0 no child's margin can say is drawn 0 and said in the sheet's unread line, never dropped quietly:
// no child in the flow (childless, or placed parts only), a grid, a wrapping flow (a first or last child's margin
// reaches its own line only: no margin written), a first or last a mode variable hides (its margin goes with it), an
// override of a placed component's own padding (its children its own sheet's)
{
  const { insetLost } = await import('./to-code.mjs');
  const pad = { top: 0, end: -4, bottom: 0, start: 0 }, lay = (x = {}) => ({ direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: pad, ...x });
  const said = (c) => (/Not written, as CSS cannot say it: [^*]*layout\.padding below 0 \(([^)]*)\) on root/.exec(toCss(c, 'chip')) || [])[1];
  const chip = (layout, kids = {}) => ({ contract: 1, component: 'Chip', props: {}, anatomy: { root: { kind: 'container', layout }, ...kids } });
  const k = (order, x = {}) => ({ kind: 'container', parent: 'root', order, width: 8, height: 8, ...x });
  ok('childless, or with placed parts only, a padding below 0 is said: no child in its flow',
    /no child in its flow/.test(said(chip(lay())) || '') && /no child in its flow/.test(said(chip(lay(), { dot: k(0, { position: 'absolute', absolute: { x: 0, y: 0 } }) })) || ''));
  ok('…on a grid, said', /a grid/.test(said(chip({ direction: 'grid', padding: pad, grid: { rows: 1, columns: 1, rowSizes: [{ type: 'FIXED', value: 8 }], columnSizes: [{ type: 'FIXED', value: 8 }] } }, { a: k(0) })) || ''));
  const wrap = chip(lay({ wrap: true }), { a: k(0), b: k(1) });
  ok('…in a wrapping flow, said, and no margin below 0 written on its last', /wrapping flow/.test(said(wrap) || '') && !holds(toCss(wrap, 'chip'), 'margin-inline-end', /-/));
  const hid = chip(lay(), { a: k(0), b: k(1, { visible: 'Show/End' }) });
  ok('…where its last is shown per mode by a variable, said, the margin still on it where it shows', /per mode/.test(said(hid) || '') && has(toCss(hid, 'chip'), /\.chip > \.chip__b$/, { 'margin-inline-end': '-0.25rem' }));
  ok('…a middle child shown per mode, nothing said: the first and last still carry it', !said(chip(lay(), { a: k(0), m: k(1, { visible: 'Show/Mid' }), b: k(2) })));
  // (a child sized below its own padding gives the excess back on its far margin, css.mjs: where the box's inset falls on
  // that margin too, the two add up, nothing said: a row's end, a column's bottom, a row's bottom across)
  const clampW = { width: 0.001, layout: lay({ padding: { top: 0, end: 0, bottom: 0, start: 8 } }) }, clampH = { height: 0.001, layout: lay({ padding: { top: 8, end: 0, bottom: 0, start: 0 } }) };
  const rowEnd = chip(lay(), { a: k(0), b: k(1, clampW) });
  const colEnd = chip(lay({ direction: 'column', padding: { top: 0, end: 0, bottom: -4, start: 0 } }), { a: k(0), b: k(1, clampH) });
  const across = chip(lay({ padding: { top: 0, end: 0, bottom: -4, start: 0 } }), { a: k(0, clampH), b: k(1) });
  const calc = /^calc\(-0\.4999375rem \+ -0\.25rem\)$/;
  ok('…where a child in its flow is sized below its own padding on that margin, nothing said, the two added on it: a row\'s end, a column\'s bottom, a row\'s bottom across',
    !said(rowEnd) && holds(toCss(rowEnd, 'chip'), 'margin-inline-end', calc) && !said(colEnd) && holds(toCss(colEnd, 'chip'), 'margin-block-end', calc)
    && !said(across) && holds(toCss(across, 'chip'), 'margin-block-end', calc) && has(toCss(across, 'chip'), /\.chip > \.chip__b$/, { 'margin-block-end': '-0.25rem' }), [toCss(rowEnd, 'chip'), toCss(colEnd, 'chip'), toCss(across, 'chip')].join('\n'));
  const main = { contract: 1, component: 'Btn', props: {}, anatomy: { root: { kind: 'container', layout: lay({ padding: { top: 0, end: 0, bottom: 0, start: 0 } }) } } };
  const inst = { root: { kind: 'container', layout: lay() }, btn: { kind: 'instance', parent: 'root', order: 0, component: 'Btn', layout: lay() } };
  ok('…an instance overriding its component\'s padding to below 0, said; one whose component has it too, not',
    /placed component/.test((insetLost({ anatomy: inst }, inst, 'btn', [], () => main) || {}).why || '') && insetLost({ anatomy: inst }, inst, 'btn', [], () => ({ ...main, anatomy: { root: { ...main.anatomy.root, layout: lay() } } })) === null
    && insetLost({ anatomy: { ...inst, a: k(0) } }, { ...inst, a: k(0) }, 'root', []) === null);
}

// a placed icon whose insides are its component's (derive drops them) takes its glyph's colour from that component
// at the instance's props, per variant, as an opened one's recorded glyph gives it
{
  const spin = { contract: 1, component: 'Spinner', props: { inverse: { type: 'boolean', default: false, axis: true, figma: 'Inverse' } },
    anatomy: { root: { kind: 'container' }, spinner: { kind: 'graphic', parent: 'root', background: 'C/medium' } },
    variants: [{ when: { inverse: true }, set: { 'spinner.background': 'C/inverse' } }] };
  const btn = { contract: 1, component: 'Button', props: { loud: { type: 'boolean', default: false, axis: true, figma: 'Loud' } },
    anatomy: { root: { kind: 'container', background: 'C/bg' }, spinner: { kind: 'instance', parent: 'root', component: 'Spinner', with: { Inverse: 'False' } } },
    variants: [{ when: { loud: true }, set: { 'spinner.with': { Inverse: 'True' } } }] };
  const mains = (n) => (n === 'Spinner' ? spin : null);
  const sheet = toCss(btn, 'button', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an instance with no recorded glyph draws in its component\'s glyph colour at its props, each variant its own',
    has(sheet, /> \.ds-button__spinner$/, { 'color': 'var(--c-medium)' }) && has(sheet, /data-loud[^{]*> \.ds-button__spinner$/, { 'color': 'var(--c-inverse)' }) && selfCheck(btn, undefined, mains).length === 0);
  ok('without the library, no colour is guessed', !sets(toCss(btn, 'button', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), 'color'));
}

// report c1c8926b: an icon the store keeps no spec of (an icon page's), placed bare, draws in the colour the contracts
// placing it record (derive's glyphs, the walk's glyph, snapshot 0.134.0), at its props, named by its collection
{
  const sel = { contract: 1, component: 'Select', props: { big: { type: 'boolean', default: false, axis: true, figma: 'Big' } },
    anatomy: { root: { kind: 'container' }, chevron: { kind: 'instance', parent: 'root', component: 'Icon/chevron-down', key: 'kc', with: { Size: '16' } } },
    variants: [{ when: { big: true }, set: { 'chevron.with': { Size: '20' } } }],
    glyphs: [{ component: 'Icon/chevron-down', key: 'kc', with: { Size: '16' }, glyph: 'Icon/strong' }, { component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, glyph: 'Icon/soft' }] };
  const naming = { kind: 'class', prefix: 'ds-', part: '__' }, sheet = toCss(sel, 'select', { naming, library: { Select: sel } });
  ok('a bare icon the store keeps no spec of draws in the glyph colour its placing contracts record, each variant at its props',
    has(sheet, /> \.ds-select__chevron$/, { 'color': 'var(--icon-strong)' }) && has(sheet, /data-big[^{]*> \.ds-select__chevron$/, { 'color': 'var(--icon-soft)' }), sheet);
  ok('…through mains handed in alone too (byComponentName\'s glyphOf)', has(toCss(sel, 'select', { naming, mains: createRequire(import.meta.url)('./derive.cjs').byComponentName([sel]) }), /> \.ds-select__chevron$/, { 'color': 'var(--icon-strong)' }));
  const { glyphs: _, ...bare } = sel;
  ok('…and with no record, no colour is guessed', !sets(toCss(bare, 'select', { naming, library: { Select: bare } }), 'color'));
}

// an instance of a component the store does not hold (an icon of another library: one library's checkbox draws its Checkbox
// icon with a focus stroke): no sheet of its own draws its box, so its stroke and corners are written here, placed
// directly or inside a placed component the store holds; with no store given, nothing is taken to be missing
{
  const note = { contract: 1, component: 'Note', props: {}, anatomy: { root: { kind: 'container' }, warn: { kind: 'instance', parent: 'root', component: 'Warn', key: 'aa11', width: 16, height: 16 } }, variants: [] };
  const box = { contract: 1, component: 'Box', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', figma: 'State', role: 'interaction', pointer: ['focus'] } },
    anatomy: { root: { kind: 'container' }, check: { kind: 'instance', parent: 'root', component: 'Check', key: 'bb22', width: 20, height: 20 }, note: { kind: 'instance', parent: 'root', component: 'Note', key: 'cc33' } },
    variants: [{ when: { state: 'focus' }, set: { 'check.border': { color: 'Focus/focus', align: 'center', width: 2 }, 'check.radius': 4 }, add: { 'note/warn': { kind: 'instance', parent: 'note', component: 'Warn', key: 'aa11', width: 16, height: 16, border: { color: 'C/clear', width: 1 } } } }] };
  const mains = (n) => (n === 'Note' ? note : null);
  const sheet = toCss(box, 'box', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): an instance the store does not hold draws its own stroke and corners, placed directly or inside a held one',
    has(sheet, /focus-visible[^{]*> \.ds-box__check$/, { 'border-radius': '4px', outline: '2px solid var(--focus-focus)' }) && has(sheet, /focus-visible[^{]*> \.ds-box__note > \.ds-note__warn$/, { 'box-shadow': 'inset 0 0 0 1px var(--c-clear)' })
    && selfCheck(box, rulesOf(box, mains).rules, mains).length === 0 && !/key on/.test(sheet));
  // (and its layout, the room about its glyph an icon's frame keeps: written on its mark as a box's, so the reading finds it)
  const framed = { contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Glyph', key: 'dd44', layout: { direction: 'row', gap: 0, align: 'center', crossAlign: 'center', padding: { top: 4, end: 4, bottom: 4, start: 4 } } } }, variants: [] };
  ok('an instance the store does not hold writes its own layout on its mark',
    has(toCss(framed, 'bar', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains }), /\.ds-bar__icon$/, { display: 'flex', padding: '0.25rem', 'justify-content': 'center' }));
  // (fourth review of 2026-11-27: the glyph code paints on the mark kept inside that room, its content box, and a mark that
  // hugs as big as the design's frame: its content the glyph's size, the padding round it)
  const withGlyph = { ...framed, anatomy: { ...framed.anatomy, 'icon/glyph': { kind: 'instance', parent: 'icon', component: 'Warn', width: 16, height: 16 } } };
  const roomSheet = toCss(withGlyph, 'bar', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  const block = (sheet, sel) => ruleAt(sheet, new RegExp(`${sel.replace(/\./g, '\\.')}$`));
  // (fifth: never through ::before, which an icon font draws its glyph in: a minimum over the content box, which still hugs)
  const unpadded = toCss({ ...withGlyph, anatomy: { ...withGlyph.anatomy, icon: { ...withGlyph.anatomy.icon, layout: { direction: 'row' } } } }, 'bar', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('a padded mark keeps the glyph painted on it inside its content box, and hugging, holds the glyph\'s size as its content\'s minimum, its own size unwritten and no pseudo element',
    Object.entries({ 'mask-origin': 'content-box', 'background-origin': 'content-box', 'box-sizing': 'content-box', 'min-inline-size': '1rem', 'min-block-size': '1rem' }).every(([k, v]) => block(roomSheet, '.ds-bar__icon')[k] === v)
    && !('inline-size' in block(roomSheet, '.ds-bar__icon')) && !sheetRules(roomSheet).some((r) => /::before/.test(r.sel))
    && !sets(unpadded, 'min-inline-size'), roomSheet);
  // a host each variant adds at its own props (a library's text input adds Status notification per state): a part inside it
  // is named by the variant that draws it there, whichever variant comes first (the first reading lists error's first)
  const stat = { contract: 1, component: 'Stat', props: { status: { type: 'enum', values: ['alt', 'failed'], default: 'alt', figma: 'Status' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { status: 'alt' }, add: { warnAlt: { kind: 'instance', parent: 'root', component: 'WarnAlt', key: 'a1', order: 0 } } }, { when: { status: 'failed' }, add: { warn: { kind: 'instance', parent: 'root', component: 'Warn', key: 'a2', order: 0 } } }] };
  const field = { contract: 1, component: 'Field', props: { state: { type: 'enum', values: ['rest', 'warning', 'error'], default: 'rest', figma: 'State' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { state: 'error' }, add: { stat: { kind: 'instance', parent: 'root', component: 'Stat', key: 's1', with: { Status: 'Failed' }, order: 0 } } },
      { when: { state: 'warning' }, add: { stat: { kind: 'instance', parent: 'root', component: 'Stat', key: 's1', with: { Status: 'Alt' }, order: 0 }, 'stat/warnAlt': { kind: 'instance', parent: 'stat', component: 'WarnAlt', key: 'a1', order: 0, border: { color: 'C/clear', width: 1 } } } }] };
  const fsheet = toCss(field, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Stat' ? { ...stat, folder: 'stat' } : null) });
  ok('a part inside a host each variant adds is named by the variant that draws it, not the first to add the host',
    has(fsheet, /data-state="warning"[^{]*> \.ds-field__stat > \.ds-stat__warn-alt$/, { 'box-shadow': 'inset 0 0 0 1px var(--c-clear)' }));
  ok('with no store given, a placed instance is given only its place', !['outline', 'box-shadow', 'border-radius'].some((p) => sets(toCss(box, 'box', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), p)));
}

// a placed component the store holds that sets its component's blend back (rules.mjs UNBLENDED, `normal`: a library's
// number input over its action item's darkened divider) is written so over the component's mode, directly and as a
// nested instance inside a held one; a layer kept inside it too
{
  const item = { contract: 1, component: 'Item', props: {}, anatomy: { root: { kind: 'container', blend: 'darken' }, divider: { kind: 'container', parent: 'root', order: 0, width: 1, height: 20, background: 'C/line', blend: 'darken' } }, variants: [] };
  const pair = { contract: 1, component: 'Pair', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', order: 0, component: 'Item', key: 'i1' } }, variants: [] };
  const input = { contract: 1, component: 'Input', props: {}, anatomy: { root: { kind: 'container' },
    item: { kind: 'instance', parent: 'root', order: 0, component: 'Item', key: 'i1', blend: 'normal' },
    'item/divider': { kind: 'container', parent: 'item', order: 0, width: 1, height: 20, background: 'C/line', blend: 'normal' },
    pair: { kind: 'instance', parent: 'root', order: 1, component: 'Pair', key: 'p1' },
    'pair/item': { kind: 'instance', parent: 'pair', order: 0, component: 'Item', key: 'i1', blend: 'normal' } }, variants: [] };
  const mains = (n) => (n === 'Item' ? { ...item, folder: 'item' } : n === 'Pair' ? { ...pair, folder: 'pair' } : null);
  const sheet = toCss(input, 'input', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  // covers to-code: blend-standard instance-overrides
  ok('a held instance said unblended is mix-blend-mode normal over its component\'s mode, placed directly, nested in a held one, and a layer kept inside it',
    has(sheet, /\.ds-input__item$/, { 'mix-blend-mode': 'normal' }) && has(sheet, /> \.ds-input__pair > \.ds-pair__item-root$/, { 'mix-blend-mode': 'normal' }) /* (Pair's forward for its item's root: S2 F31) */
    && has(sheet, /> \.ds-input__item > \.ds-item__divider$/, { 'mix-blend-mode': 'normal' }) && selfCheck(input, rulesOf(input, mains).rules, mains).length === 0);
}

// a part a placed component draws only at the props a variant places it with (Icon button's focus ring at state focus,
// overridden inside a library's split button): the mapping reads it where the sheet writes it, the host placed at those
// props, never at its base ones, where the part is not, nor matched by place to another part there (its tooltip)
{
  const ib = { contract: 1, component: 'IB', props: { state: { type: 'enum', values: ['default', 'focus'], default: 'default' } }, anatomy: { root: { kind: 'container' } },
    variants: [{ when: { state: 'focus' }, add: { ring: { kind: 'container', parent: 'root', order: 1, name: 'Ring', radius: 'R/F' } } }] };
  const split = { contract: 1, component: 'Split', props: { state: { type: 'enum', values: ['default', 'focus'], default: 'default' } }, anatomy: { root: { kind: 'container' }, btn: { kind: 'instance', parent: 'root', component: 'IB', with: { state: 'default' } } },
    variants: [{ when: { state: 'focus' }, set: { 'btn.with': { state: 'focus' } }, add: { 'btn/ring': { kind: 'container', parent: 'btn', order: 1, name: 'Ring', radius: [0, 'R/F', 'R/F', 0] } } }] };
  const mains = (n) => (n === 'IB' ? { ...ib, folder: 'ib' } : null);
  ok('a part a placed component draws only at a variant\'s props is mapped through the host placed at those props',
    nestedSelector(split, namer('split'), 'btn/ring', mains) === '.split > .split__btn > .ib__ring');
}

// a part a variant adds inside a placed instance it swaps to another component (a status icon swapped to an Error
// component of its own, holding the error glyph, whose colour is overridden): mapped through the component swapped in,
// which holds the part, never the base one, which does not, so the reading reads the override there
{
  const glyph = (name) => ({ contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root', order: 0, background: 'Own' } } });
  const status = { contract: 1, component: 'Status', props: {}, anatomy: { root: { kind: 'container' }, info: { kind: 'instance', parent: 'root', order: 0, component: 'Info', name: 'Info' } } };
  const error = { contract: 1, component: 'Status error', props: {}, anatomy: { root: { kind: 'container' }, err: { kind: 'instance', parent: 'root', order: 0, component: 'Err', name: 'Err' } } };
  const note = { contract: 1, component: 'Note', props: { tone: { type: 'enum', values: ['info', 'error'], default: 'info' } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', order: 0, component: 'Status' }, 'icon/info': { kind: 'instance', parent: 'icon', order: 0, component: 'Info', name: 'Info' } },
    variants: [{ when: { tone: 'error' }, set: { 'icon.component': 'Status error' }, remove: ['icon/info'],
      add: { 'icon/err': { kind: 'instance', parent: 'icon', order: 0, component: 'Err', name: 'Err' }, 'icon/err/vector': { kind: 'graphic', parent: 'icon/err', order: 0, background: 'Inverse' } } }] };
  const lib = { Status: { ...status, folder: 'status' }, 'Status error': { ...error, folder: 'status-error' }, Info: { ...glyph('Info'), folder: 'info' }, Err: { ...glyph('Err'), folder: 'err' } };
  const mains = (n) => lib[n] || null;
  ok('a part a variant adds inside a placed instance it swaps to another component is mapped through the component swapped in',
    nestedSelector(note, namer('note'), 'icon/err/vector', mains) === '.note > .note__icon > .status-error__err > .err__vector', nestedSelector(note, namer('note'), 'icon/err/vector', mains));
  // and where a later combination drops that override again (its quiet tone, the swapped component's own colour): its
  // rule sets the part back to that component's own, never leaves the error tone's override standing
  const quiet = { ...note, props: { ...note.props, quiet: { type: 'boolean', default: false } },
    variants: [...note.variants, { when: { tone: 'error', quiet: true }, set: { 'root.background': 'Soft' }, remove: ['icon/err', 'icon/err/vector'] }] };
  const sheet = toCss(quiet, 'note', { naming: { kind: 'class', prefix: '', part: '__' }, mains });
  const rule = sheet.split('\n  }').find((r) => /data-quiet/.test(r) && /data-tone="error"/.test(r) && /--status-error__err-vector__background/.test(r)) || '';
  ok('a part inside a swapped-in component a later combination drops the override of goes back to that component\'s own there',
    !!rule && !/var\(--inverse\)/.test(rule), sheet.split('\n').filter((l) => /quiet|err-vector/.test(l)).join('\n'));
}

// a placed instance this component puts in a placed component's slot (a list item's content) is placed as its own: its
// own styling over its component's root (an alignment) written on it, reached through the slot by this component's hook
{
  const content = { contract: 1, component: 'Content', folder: 'content', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', align: 'center' } } }, variants: [] };
  const item = { contract: 1, component: 'Item', folder: 'item', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, body: { kind: 'slot', parent: 'root', layout: { direction: 'column' } } }, variants: [] };
  const swipe = { contract: 1, component: 'Swipe', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, item: { kind: 'instance', parent: 'root', component: 'Item' }, 'item/body': { kind: 'slot', parent: 'item', layout: { direction: 'column' } },
    'item/body/text': { kind: 'instance', parent: 'item/body', component: 'Content', layout: { direction: 'column', align: 'start' } } }, variants: [] };
  const mains = (n) => ({ Content: content, Item: item })[n] || null;
  const sheet = toCss(swipe, 'swipe', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  // covers to-code: slot instance-overrides
  ok('a placed instance put in a placed component\'s slot writes its own override on itself, under the slot',
    has(sheet, /\.ds-swipe > \.ds-swipe__item > \.ds-item__body > \.ds-swipe__text$/, { 'justify-content': 'flex-start' }), sheet);
}

// a part the placed component draws turned a quarter in its turn's wrapper (turnedParts: a min-height line upright in a
// column): reached through that wrapper, as the placed component's markup and sheet draw it, never as a child it is not
{
  const spacer = { contract: 1, component: 'Spacer', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' }, width: 0, height: 102 }, line: { kind: 'graphic', parent: 'root', order: 0, width: 102, height: 0, rotation: -90 } }, variants: [] };
  const area = { contract: 1, component: 'Area', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, sizer: { kind: 'instance', parent: 'root', component: 'Spacer' }, 'sizer/line': { kind: 'graphic', parent: 'sizer', order: 0, width: 102, height: 0, rotation: -90 } }, variants: [] };
  const mains = (n) => (n === 'Spacer' ? { ...spacer, folder: 'spacer' } : null);
  ok('a part a placed component draws in its turn\'s wrapper is reached through that wrapper',
    nestedSelector(area, namer('area'), 'sizer/line', mains) === '.area > .area__sizer > [data-turn="line"] > .spacer__line', nestedSelector(area, namer('area'), 'sizer/line', mains));
}

// a part inside a numbered copy the placed component draws, which shares its first's hook (copyOf): named by that hook,
// counted among the copies, as the placed component's markup draws it, never by a number no markup writes
{
  const day = { contract: 1, component: 'Day', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '1' } }, variants: [] };
  const week = { contract: 1, component: 'Week', props: {}, anatomy: { root: { kind: 'container' }, day: { kind: 'instance', parent: 'root', order: 0, component: 'Day' }, day_2: { kind: 'instance', parent: 'root', order: 1, component: 'Day' } }, variants: [] };
  const cal = { contract: 1, component: 'Cal', props: {}, anatomy: { root: { kind: 'container' }, week: { kind: 'instance', parent: 'root', component: 'Week' }, 'week/day_2': { kind: 'instance', parent: 'week', order: 1, component: 'Day' }, 'week/day_2/label': { kind: 'text', parent: 'week/day_2', content: '9' } }, variants: [] };
  const mains = (n) => ({ Day: { ...day, folder: 'day' }, Week: { ...week, folder: 'week' } })[n] || null;
  ok('a part inside a placed component\'s numbered copy is named by the hook the copies share, counted among them',
    nestedSelector(cal, namer('cal'), 'week/day_2', mains) === '.cal > .cal__week > .week__day:nth-child(2 of .week__day)', nestedSelector(cal, namer('cal'), 'week/day_2', mains));
  // (and the first of them counted the first, or a rule for it alone holds for every copy: 2026-11-28, a picker's
  // calendar drew its first week's disabled day disabled in every week)
  const cal1 = { ...cal, anatomy: { ...cal.anatomy, 'week/day': { kind: 'instance', parent: 'week', order: 0, component: 'Day' } }, variants: [{ when: {}, set: {} }] };
  ok('the first of a placed component\'s numbered copies is counted the first among them',
    nestedSelector(cal1, namer('cal'), 'week/day', mains) === '.cal > .cal__week > .week__day:nth-child(1 of .week__day)', nestedSelector(cal1, namer('cal'), 'week/day', mains));
  // (and a part inside that copy, the copy a held component's own: its selector the one the chain counts it by, never
  // spliced a second time at no index. 2026-12-18: a table's second cell of a held column, every reading of it refused)
  const sel = copySelector(cal1, namer('cal'), 'week/day_2/label', mains);
  ok('a part inside a placed component\'s own numbered copy is named once, counted by that component\'s hook',
    sel === '.cal > .cal__week > .week__day:nth-child(2 of .week__day) > .day__label', sel);
}
// a numbered copy counted among the elements that share its first's hook, never by its id's number: a sibling numbered
// between them that is drawn otherwise (selected, wider) has its own hook (S2, 2026-12-21: a library's tabs, the selected second
// tab its own part, mapped its third to the fourth element and its eighth to none, so the reading named them by order)
{
  const tab = (order, sel) => ({ kind: 'instance', parent: 'root', order, component: 'Tab', with: { selected: sel } });
  const tabs = { contract: 1, component: 'Tabs', props: {}, anatomy: { root: { kind: 'container' }, tab: tab(0, 'false'), tab_2: { ...tab(1, 'true'), width: 80 }, tab_3: tab(2, 'false'), tab_4: tab(3, 'false') }, variants: [] };
  const { partSelector } = await import('./to-markup.mjs');
  ok('a numbered copy is counted among its first\'s copies in the order drawn, a sibling drawn otherwise between them left out',
    copyPlace(tabs, 'tab') === 1 && copyPlace(tabs, 'tab_3') === 2 && copyPlace(tabs, 'tab_4') === 3 && partSelector(tabs, namer('tabs'), 'tab_4') === '.tabs > .tabs__tab:nth-child(3 of .tabs__tab)', partSelector(tabs, namer('tabs'), 'tab_4'));
  // (a copy ordered before its first: the first ranked in the same list, so each takes its own place, never both the first)
  const early = { ...tabs, anatomy: { root: { kind: 'container' }, tab: tab(1, 'false'), tab_2: tab(0, 'false') } };
  ok('…a copy drawn before its first takes the first place, the first the second, at every site',
    copyPlace(early, 'tab_2') === 1 && copyPlace(early, 'tab') === 2 && partSelector(early, namer('tabs'), 'tab') === '.tabs > .tabs__tab:nth-child(2 of .tabs__tab)'
    && partSelector(early, namer('tabs'), 'tab_2') === '.tabs > .tabs__tab:nth-child(1 of .tabs__tab)', [partSelector(early, namer('tabs'), 'tab'), partSelector(early, namer('tabs'), 'tab_2')].join(' '));
}
// a part two deep inside a numbered copy (a page's copied cell, the icon tile it places, the tile's box): counted under
// the copied cell, never left unread because the tile between has no copies of its own (2026-12-20: a column page's
// first five cells' icon glyphs written by the markup and never read)
{
  const tile = { contract: 1, component: 'Tile', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' } }, variants: [] };
  const cell = { contract: 1, component: 'Cell', props: {}, anatomy: { root: { kind: 'container' }, tile: { kind: 'instance', parent: 'root', component: 'Tile' } }, variants: [] };
  const page = { contract: 1, component: 'Page', props: {}, anatomy: { root: { kind: 'container' },
    cell: { kind: 'instance', parent: 'root', order: 0, component: 'Cell' }, 'cell/tile': { kind: 'instance', parent: 'cell', component: 'Tile' }, 'cell/tile/box': { kind: 'container', parent: 'cell/tile' },
    cell_2: { kind: 'instance', parent: 'root', order: 1, component: 'Cell' }, 'cell_2/tile': { kind: 'instance', parent: 'cell_2', component: 'Tile' }, 'cell_2/tile/box': { kind: 'container', parent: 'cell_2/tile' } }, variants: [] };
  const mains = (n) => ({ Tile: { ...tile, folder: 'tile' }, Cell: { ...cell, folder: 'cell' } })[n] || null;
  const first = copySelector(page, namer('page'), 'cell/tile/box', mains), second = copySelector(page, namer('page'), 'cell_2/tile/box', mains);
  ok('a part two deep inside a numbered copy is counted under that copy, the first and the second',
    first === '.page > .page__cell:nth-child(1 of .page__cell) > .cell__tile > .tile__box' && second === '.page > .page__cell:nth-child(2 of .page__cell) > .cell__tile > .tile__box', `${first} | ${second}`);
  // (and copies inside copies, a row's copied cell in a copied row: each counted among its own, the row's and the cell's)
  const row = { contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', order: 0, component: 'Cell2' }, cell_2: { kind: 'instance', parent: 'root', order: 1, component: 'Cell2' } }, variants: [] };
  const cell2 = { contract: 1, component: 'Cell2', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' } }, variants: [] };
  const grid = { contract: 1, component: 'Page', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  for (const r of ['row', 'row_2']) {
    grid.anatomy[r] = { kind: 'instance', parent: 'root', order: r === 'row' ? 0 : 1, component: 'Row' };
    for (const c of ['cell', 'cell_2']) { grid.anatomy[`${r}/${c}`] = { kind: 'instance', parent: r, order: c === 'cell' ? 0 : 1, component: 'Cell2' }; grid.anatomy[`${r}/${c}/box`] = { kind: 'container', parent: `${r}/${c}` }; }
  }
  const gm = (n) => ({ Row: { ...row, folder: 'row' }, Cell2: { ...cell2, folder: 'row__cell' } })[n] || null;
  const deep = copySelector(grid, namer('page'), 'row_2/cell_2/box', gm);
  ok('a part in a numbered copy inside a numbered copy is counted among the row\'s copies and the cell\'s',
    /\.page__row:nth-child\(2 of \.page__row\)/.test(deep || '') && /:nth-child\(2 of [^)]*cell\)/.test(deep || ''), deep);
}

// a placed icon whose lone glyph a variant fades (a library's disabled chip: 0.38 on the glyph, the instance faded too where
// it is elevated): code colours the instance, so the glyph's opacity is written there, times the instance's own
{
  const chip = { contract: 1, component: 'Chip', props: { off: { type: 'boolean', default: false, axis: true, figma: 'Disabled' }, raised: { type: 'boolean', default: false, axis: true, figma: 'Raised' } },
    anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Check', width: 18, height: 18 }, 'icon/vector': { kind: 'graphic', parent: 'icon', background: 'C/on' } },
    variants: [{ when: { off: true }, set: { 'icon/vector.opacity': 0.38 } }, { when: { off: true, raised: true }, set: { 'icon.opacity': 0.38 } }] };
  const sheet = toCss(chip, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // covers to-code: opacity
  ok('a lone glyph\'s opacity is written on its instance, times the instance\'s own',
    has(sheet, /data-off[^{]*> \.ds-chip__icon$/, { 'opacity': '0.38' }) && has(sheet, /data-off[^{]*data-raised[^{]*> \.ds-chip__icon$/, { opacity: '0.144' }) && selfCheck(chip, rulesOf(chip).rules).length === 0);
  // (only a glyph the comparison folds up: one that also overrides its size keeps its opacity to itself, said as it is)
  const sized = { ...chip, anatomy: { ...chip.anatomy, 'icon/vector': { ...chip.anatomy['icon/vector'], width: 12 } } };
  ok('a glyph that overrides more than its colour and opacity gives the instance no opacity', !holds(toCss(sized, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), 'opacity', '0.144'));
  // a lone glyph painted with nothing (its fills emptied) in an icon the library does not hold: the icon transparent,
  // where it would take the colour around it; one a variant paints takes that colour there
  const bare = { ...chip, variants: [{ when: { off: true }, set: { 'icon/vector.background': 'C/on' } }], anatomy: { ...chip.anatomy, 'icon/vector': { kind: 'graphic', parent: 'icon' } } };
  const bareSheet = toCss(bare, 'chip', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('a lone glyph painted with nothing makes its icon transparent; a variant that paints it colours it there',
    has(bareSheet, /\.ds-chip__icon$/, { 'color': 'transparent' }) && has(bareSheet, /data-off[^{]*> \.ds-chip__icon$/, { 'color': /^var\(/ }), bareSheet);
}

// an icon placed inside a placed component, which a variant recolours there (a library's disabled Toggletip icon): the
// instance differs from the component's part only in its glyph's colour, and that colour is written on the part
{
  const tip = { contract: 1, component: 'Tip', props: {}, anatomy: { root: { kind: 'container' }, info: { kind: 'instance', parent: 'root', component: 'Info', width: 16, height: 16 }, 'info/vector': { kind: 'graphic', parent: 'info', background: 'C/secondary' } }, variants: [] };
  const field = { contract: 1, component: 'Field', props: { off: { type: 'boolean', default: false, axis: true, figma: 'Disabled' } },
    anatomy: { root: { kind: 'container' }, tip: { kind: 'instance', parent: 'root', component: 'Tip' } },
    variants: [{ when: { off: true }, add: { 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', width: 16, height: 16 }, 'tip/info/vector': { kind: 'graphic', parent: 'tip/info', background: 'C/disabled' } } }] };
  const mains = (n) => (n === 'Tip' ? tip : null);
  const sheet = toCss(field, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('a placed icon recoloured inside a placed component takes the colour on that component\'s part',
    has(sheet, /data-off[^{]*> \.ds-field__tip > \.ds-tip__info$/, { 'color': 'var(--c-disabled)' }) && selfCheck(field, rulesOf(field, mains).rules, mains).length === 0);
  // an inner icon recorded with none of its glyph (it differs in size only) draws in the colour the placed component
  // gives it, never its own component's (Info's C/primary, where Tip recolours it C/secondary)
  const info = { contract: 1, component: 'Info', props: {}, anatomy: { root: { kind: 'container' }, vector: { kind: 'graphic', parent: 'root', background: 'C/primary' } }, variants: [] };
  const mains2 = (n) => (n === 'Tip' ? tip : n === 'Info' ? info : null);
  const sized = { ...field, variants: [{ when: { off: true }, add: { 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', width: 20, height: 20 } } }] };
  const ss = toCss(sized, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: mains2 });
  ok('an inner icon recorded without its glyph takes no colour of its own component\'s over the placed one\'s', !sets(ss, 'c-primary') && selfCheck(sized, rulesOf(sized, mains2).rules, mains2).length === 0);
  // recoloured at the defaults: elsewhere it goes back to the placed component's own colour, never unset (inherited)
  const atBase = { ...field, props: { on: { type: 'boolean', default: true, axis: true, figma: 'Enabled' } }, variants: [{ when: { on: true }, add: field.variants[0].add }] };
  const bs = toCss(atBase, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an inner recolour at the defaults goes back to the placed component\'s colour elsewhere, not unset',
    has(bs, /> \.ds-tip__info$/, { 'color': 'var(--c-disabled)' }) && has(bs, /data-on="false"[^{]*> \.ds-tip__info$/, { 'color': 'var(--c-secondary)' }) && !sets(bs, 'unset') && selfCheck(atBase, rulesOf(atBase, mains).rules, mains).length === 0);
  // and back to the colour the placed component gives at this combination's own props (Tip's Danger tone), not its defaults' (review)
  const toned = { ...tip, props: { tone: { type: 'enum', values: ['Neutral', 'Danger'], default: 'Neutral', axis: true, figma: 'Tone' } }, variants: [{ when: { tone: 'Danger' }, set: { 'info/vector.background': 'C/danger' } }] };
  const mainsT = (n) => (n === 'Tip' ? toned : null);
  const loud = { ...atBase, props: { ...atBase.props, loud: { type: 'boolean', default: false, axis: true, figma: 'Loud' } }, variants: [...atBase.variants, { when: { loud: true }, set: { 'tip.with': { Tone: 'Danger' } } }] };
  const ls = toCss(loud, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: mainsT });
  ok('a recolour that stops holding goes back to the placed component\'s colour at the combination\'s own props',
    has(ls, /data-on="false"\]\):where\(\[data-loud\]:not\(\[data-loud="false"\]\)\) > \.ds-field__tip > \.ds-tip__info$/, { 'color': 'var(--c-danger)' }));
  // recorded in the placed component's own colour: nothing to write
  const same = { ...field, variants: [{ when: { off: true }, add: { 'tip/info': field.variants[0].add['tip/info'], 'tip/info/vector': { kind: 'graphic', parent: 'tip/info', background: 'C/secondary' } } }] };
  ok('an inner icon in the placed component\'s own colour gets no rule', !sheetRules(toCss(same, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains })).some((r) => /ds-tip__info/.test(r.sel)));
  // (2026-12-17: a variant that places the component at another key, its name kept, where no library holds that key (a
  // carbon time picker's Select menu at Warning): the base's main is held, this combination's is not, so nothing of a
  // main is drawn there; it threw, reading the props of none)
  const keyed = { ...tip, figma: { key: 'K1' } }, mainsK = (n, k) => (n === 'Tip' && (!k || k === 'K1') ? keyed : null);
  const rekeyed = { ...field, anatomy: { ...field.anatomy, tip: { ...field.anatomy.tip, key: 'K1' } }, variants: [{ ...field.variants[0], set: { 'tip.key': 'K2' } }] };
  let ks = null, kerr = null;
  try { ks = toCss(rekeyed, 'field', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: mainsK }); } catch (e) { kerr = e; }
  ok('a placed component a variant places at a key no library holds draws nothing of a main there, and does not throw',
    !kerr && !sheetRules(ks).some((r) => /data-off/.test(r.sel) && /ds-tip__info/.test(r.sel) && r.d.color), kerr ? kerr.stack : ks);
}

// (review of 34e44c67: a prop whose key code cannot use is never set by the markup, so no rule is written on its other
// value, and its default's condition is left out of the rest)
{ const c = { component: 'Ratio', props: { '50Height': { type: 'enum', values: ['no', 'yes'], default: 'yes', figma: '50% height' } },
    anatomy: { root: { kind: 'container', height: 100 } }, variants: [{ when: { '50Height': 'no' }, set: { 'root.height': 50 } }] };
  const css = toCss(c, 'ratio', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('a prop whose key code cannot use gets no selector: no rule for its other value, its default no condition', !/50-height/.test(css) && /6\.25rem/.test(css) && !/3\.125rem|50px/.test(css), css); }

// an override inside a placed component is written on that component's own part, through the instance, and only what
// differs from the component at the instance's props; a layer it has under no such name is said, not guessed
{
  const tag = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container' }, text: { kind: 'text', parent: 'root', color: 'C/strong', typography: 'Label/sm' } }, variants: [] };
  const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container' }, tag: { kind: 'instance', parent: 'root', component: 'Tag', with: {} }, 'tag/text': { kind: 'text', parent: 'tag', color: 'C/danger', typography: 'Label/sm' }, 'tag/gone': { kind: 'text', parent: 'tag', color: 'C/x', order: 1 } }, variants: [] };
  const mains = (n) => (n === 'Tag' ? tag : null);
  const sheet = toCss(card, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  // covers to-code: instance-overrides nested-instance
  ok('an override inside a placed component is its own part\'s, through the instance, only what differs',
    has(sheet, /\.ds-card > \.ds-card__tag > \.ds-tag__text$/, { 'color': 'var(--c-danger)' }) && selfCheck(card, rulesOf(card, mains).rules, mains).length === 0);
  ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): a layer the placed component has under no such name is said', /an override on gone, a layer Tag has under no such name/.test(sheet));
  // a variant where the override is gone says the component's own value, not the base's override
  const loud = { ...card, props: { loud: { type: 'boolean', default: false, axis: true, figma: 'Loud' } }, anatomy: { ...card.anatomy }, variants: [{ when: { loud: true }, set: { 'tag/text.color': 'C/strong' } }] };
  delete loud.anatomy['tag/gone'];
  const ls = toCss(loud, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an override a variant drops gives the property back to the component\'s value there', has(ls, /data-loud[^{]*> \.ds-tag__text$/, { 'color': 'var(--c-strong)' }) && selfCheck(loud, rulesOf(loud, mains).rules, mains).length === 0);
  const gone = { ...loud, variants: [{ when: { loud: true }, remove: ['tag/text'] }] };
  ok('an override on a layer a variant drops (drawn as its component) gives the property back there', has(toCss(gone, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains }), /data-loud[^{]*> \.ds-tag__text$/, { 'color': 'var(--c-strong)' }) && selfCheck(gone, rulesOf(gone, mains).rules, mains).length === 0);
  const two2 = { ...loud, props: { ...loud.props, big: { type: 'boolean', default: false, axis: true, figma: 'Big' } }, variants: [{ when: { loud: true }, set: { 'tag/text.color': 'C/x' } }, { when: { loud: true, big: true }, remove: ['tag/text'] }] };
  const t2 = toCss(two2, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('what a variant rule gave a layer a later combination drops goes back to the component\'s own; nowhere else is it restated', selfCheck(two2, rulesOf(two2, mains).rules, mains).length === 0 && has(t2, /data-big[^{]*> \.ds-tag__text$/, { 'color': 'var(--c-strong)' }) && sheetRules(t2).filter((r) => /\.ds-tag__text$/.test(r.sel)).length === 3);
  // an override on a layer of an instance placed in another placed component, where a variant drops the instance's listing
  // too (a slider's stop in Stops at value 0, its dot cleared at the defaults): the outer component's own value there
  { const dot = { contract: 1, component: 'Dot', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'graphic', parent: 'root', background: 'C/on', shape: 'ellipse', width: 4, height: 4 } }, variants: [] };
    const stops = { contract: 1, component: 'Stops', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, stop: { kind: 'instance', parent: 'root', component: 'Dot', with: {} } }, variants: [] };
    const slider = { contract: 1, component: 'Slider', props: { zero: { type: 'boolean', default: false, axis: true, figma: 'Zero' } }, anatomy: { root: { kind: 'container' }, stops: { kind: 'instance', parent: 'root', component: 'Stops', with: {} }, 'stops/stop': { kind: 'instance', parent: 'stops', component: 'Dot', with: {} }, 'stops/stop/dot': { kind: 'graphic', parent: 'stops/stop', background: 'none', shape: 'ellipse', width: 4, height: 4 } }, variants: [{ when: { zero: true }, remove: ['stops/stop', 'stops/stop/dot'] }] };
    const mainsS = (n) => ({ Dot: dot, Stops: stops }[n] || null);
    const ss = toCss(slider, 'slider', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: mainsS });
    // (through Stops' forward for its stop's dot, on that one instance: S2 F31)
    ok('an override inside an instance placed in another, both dropped by a variant, goes back to the outer component\'s value there',
      has(ss, /data-zero[^{]*> \.ds-stops__stop-dot$/, { 'background': 'var(--c-on)' }) && has(ss, /\.ds-slider > \.ds-slider__stops > \.ds-stops__stop-dot$/, { 'background': 'none' }));
    // (two levels down: a stop in a pair in Stops, the pair and the stop both dropped by the variant)
    const pair = { contract: 1, component: 'Pair', props: {}, anatomy: { root: { kind: 'container' }, stop: { kind: 'instance', parent: 'root', component: 'Dot', with: {} } }, variants: [] };
    const stops2 = { ...stops, component: 'Stops2', anatomy: { root: stops.anatomy.root, pair: { kind: 'instance', parent: 'root', component: 'Pair', with: {} } } };
    const deep = { ...slider, anatomy: { root: { kind: 'container' }, stops: { kind: 'instance', parent: 'root', component: 'Stops2', with: {} }, 'stops/pair': { kind: 'instance', parent: 'stops', component: 'Pair', with: {} }, 'stops/pair/stop': { kind: 'instance', parent: 'stops/pair', component: 'Dot', with: {} }, 'stops/pair/stop/dot': { kind: 'graphic', parent: 'stops/pair/stop', background: 'none', shape: 'ellipse', width: 4, height: 4 } }, variants: [{ when: { zero: true }, remove: ['stops/pair', 'stops/pair/stop', 'stops/pair/stop/dot'] }] };
    const mainsD = (n) => ({ Dot: dot, Pair: pair, Stops2: stops2 }[n] || null);
    const ds = toCss(deep, 'slider', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: mainsD });
    ok('…and two levels down, both instances dropped, the same', has(ds, /data-zero[^{]*> \.ds-stops2__pair-stop-dot$/, { 'background': 'var(--c-on)' }), ds);
    // (and where the outer component adds the instance only at some props, a variant of its own (a status icon's glyph,
    // drawn at Status=Info in that variant's colour): the outer component's own value at the props it is placed with, never
    // the inner one's alone, which no combination of the host draws there (S2: carbon notification-inline, low contrast)
    const status = { contract: 1, component: 'Status', props: { kind: { type: 'enum', values: ['off', 'on'], figmaValues: ['Off', 'On'], default: 'off', figma: 'Kind' } }, anatomy: { root: { kind: 'container' } },
      variants: [{ when: { kind: 'on' }, add: { icon: { kind: 'instance', parent: 'root', component: 'Dot', with: {} }, 'icon/dot': { kind: 'graphic', parent: 'icon', background: 'C/info', shape: 'ellipse', width: 4, height: 4 } } }] };
    const banner = { contract: 1, component: 'Banner', props: { quiet: { type: 'boolean', default: false, axis: true, figma: 'Quiet' } }, anatomy: { root: { kind: 'container' }, status: { kind: 'instance', parent: 'root', component: 'Status', with: { Kind: 'On' } }, 'status/icon': { kind: 'instance', parent: 'status', component: 'Dot', with: {} }, 'status/icon/dot': { kind: 'graphic', parent: 'status/icon', background: 'C/inverse', shape: 'ellipse', width: 4, height: 4 } }, variants: [{ when: { quiet: true }, remove: ['status/icon', 'status/icon/dot'] }] };
    const bs = toCss(banner, 'banner', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => ({ Dot: dot, Status: status }[n] || null) });
    ok('an override inside an instance placed in another, where the outer one adds it at its props, goes back to the outer one\'s value at those props',
      has(bs, /data-quiet[^{]*> \.ds-status__icon-dot$/, { 'background': 'var(--c-info)' }) && !sheetRules(bs).some((r) => /data-quiet/.test(r.sel) && /var\(--c-on\)/.test(r.raw)), bs);
    ok('a glyph cleared inside a placed component colours its instance transparent, never an undefined token', !/var\(--none\)/.test(ss) && has(ss, /\.ds-slider > \.ds-slider__stops > \.ds-stops__stop-root$/, { 'color': 'transparent' })); }
  // a variant that places another component there: the base's override, set through the recorded component's hook, goes
  // back there; where the variant keeps the layer, its value is set through the placed component's own hook, which its
  // sheet reads (a selected menu item's trailing element; a menu's chevron swapped up when open, its colour lost, S2 M2)
  const tagSel = { ...tag, component: 'Tag selected' };
  const mains2 = (n) => (n === 'Tag' ? tag : n === 'Tag selected' ? tagSel : null);
  const swapped = { ...loud, variants: [{ when: { loud: true }, set: { 'tag.component': 'Tag selected' }, remove: ['tag/text'] }] };
  const kept = { ...loud, variants: [{ when: { loud: true }, set: { 'tag.component': 'Tag selected' } }] };
  const at = (x) => Object.assign({}, ...sheetRules(toCss(x, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: mains2 })).filter((r) => /data-loud[^{]*> \.ds-card__tag$/.test(r.sel)).map((r) => r.raw));
  ok('an override a variant drops where it places another component goes back there; where it keeps the layer, it is set through the placed component\'s own hook',
    at(swapped)['--ds-tag__text__color'] === 'var(--ds-card__tag-text__color,)' && !('--ds-tag-selected__text__color' in at(swapped))
    && at(kept)['--ds-tag__text__color'] === 'var(--ds-card__tag-text__color)' && at(kept)['--ds-tag-selected__text__color'] === 'var(--ds-card__tag-text__color, var(--c-danger))'
    && [swapped, kept].every((x) => selfCheck(x, rulesOf(x, mains2).rules, mains2).length === 0), JSON.stringify([at(swapped), at(kept)]));
  // an override a variant adds where the defaults have none, which a combination sets back to the component's own value:
  // that value is written there, never unset, which would undo the component's own (a library's slider, disabled and
  // large, its active track's corners 0, 2026-11-24)
  const added = { ...loud, props: { ...loud.props, big: { type: 'boolean', default: false, axis: true, figma: 'Big' } }, anatomy: { root: card.anatomy.root, tag: card.anatomy.tag },
    variants: [{ when: { loud: true }, add: { 'tag/text': { kind: 'text', parent: 'tag', color: 'C/x', typography: 'Label/sm' } } }, { when: { loud: true, big: true }, set: { 'tag/text.color': 'C/strong' } }] };
  const ad = toCss(added, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('a combination that sets an added override back to the component\'s value writes that value, never unset',
    has(ad, /data-big[^{]*> \.ds-tag__text$/, { 'color': 'var(--c-strong)' }) && !holds(ad, 'color', /^unset/) && selfCheck(added, rulesOf(added, mains).rules, mains).length === 0);
  // a size a variant takes from a part (a fixed height, its fill's flex unset) that a further combination fills again:
  // the fill's flex is written there, never left to the earlier unset (a library's vertical slider, disabled, its
  // track 0 tall, 2026-11-28)
  { const Bar = { component: 'Bar', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'column' }, height: 40 }, fillbar: { kind: 'container', parent: 'root', width: 'fill', height: 'fill', background: 'C/x' } } };
    const host = { component: 'Holder', props: { thin: { type: 'boolean', default: false, axis: true, figma: 'Thin' }, off: { type: 'boolean', default: false, axis: true, figma: 'Off' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, bar: { kind: 'instance', parent: 'root', component: 'Bar', width: 40, height: 40 } },
      variants: [{ when: { off: true }, add: { 'bar/fillbar': { kind: 'container', parent: 'bar', width: 'fill', height: 'fill', background: 'C/y' } } },
        { when: { thin: true }, add: { 'bar/fillbar': { kind: 'container', parent: 'bar', width: 'fill', height: 16, background: 'C/x' } } },
        { when: { thin: true, off: true }, set: { 'bar/fillbar.height': 'fill', 'bar/fillbar.background': 'C/y' } }] };
    const ms = (n) => (n === 'Bar' ? Bar : null);
    const d = drawn(host, { thin: true, off: true }, ms)['bar/fillbar'], decls = d ? Object.fromEntries([...d.decls].map(([p, x]) => [p, x.v])) : {};
    ok('a fill a combination gives back after a variant\'s fixed size says its flex there, as the component draws it', decls.flex === '1 1 0', JSON.stringify(decls)); }
  // the component's own value is given only where some combination overrides that property otherwise: a part that
  // matches its component at the defaults, which a variant recolours, says its colour there as given and nothing else
  const plain = { ...loud, anatomy: { root: card.anatomy.root, tag: card.anatomy.tag, 'tag/text': { kind: 'text', parent: 'tag', color: 'C/strong', typography: 'Label/sm' } },
    props: { loud: loud.props.loud, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
    variants: [{ when: { loud: true }, set: { 'tag/text.color': 'C/x' } }, { when: { state: 'hover' }, remove: ['tag/text'] }] };
  const at0 = drawn(plain, { loud: false, state: 'rest' }, mains)['tag/text'];
  ok('a part as its component draws it gives only what a combination overrides otherwise, as given', !!at0 && [...at0.decls].length === 1 && at0.decls.get('color').given === true, JSON.stringify(at0 && [...at0.decls]));
  // a pointer state that drops such a part draws it as its component: never hidden
  const ps = toCss(plain, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('a part a pointer state drops that matched its component at rest is drawn as the component there, never hidden',
    !sheetRules(ps).filter((r) => /:hover[^{]*> \.ds-tag__text$/.test(r.sel)).some((r) => !/data-loud/.test(r.sel) && r.d.display === 'none') && selfCheck(plain, rulesOf(plain, mains).rules, mains).length === 0);
  // a part a pointer state takes away (an override at rest) stays hidden in every combination that drops it, whatever a
  // later rule resets, and shows where a combination draws it again (a danger press puts it back): a glyph of another
  // library placed in a holder this one keeps, recoloured
  const holder = { contract: 1, component: 'Holder', props: { size: { type: 'enum', values: ['12', '20'], default: '12', figma: 'Size', figmaValues: ['12', '20'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, glyph: { kind: 'instance', parent: 'root', component: 'Glyph', width: 12, height: 12, order: 0 } },
    variants: [{ when: { size: '20' }, set: { 'glyph.width': 20, 'glyph.height': 20 } }] };
  const held = (n) => (n === 'Holder' ? holder : null);
  const glyph = { kind: 'instance', parent: 'holder', component: 'Glyph', width: 20, height: 20, order: 0 }, shape = { kind: 'graphic', parent: 'holder/glyph', width: 13, height: 13, background: 'C/icon', order: 0 };
  const fb = { contract: 1, component: 'Row', props: { feedback: { type: 'enum', values: ['neutral', 'danger'], default: 'neutral' }, disabled: { type: 'boolean', default: false, axis: true },
    state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, holder: { kind: 'instance', parent: 'root', component: 'Holder', with: { Size: '20' }, order: 0 }, 'holder/glyph': glyph, 'holder/glyph/shape': shape },
    variants: [{ when: { disabled: true }, set: { 'root.opacity': 0.5 } }, { when: { state: 'press' }, remove: ['holder/glyph', 'holder/glyph/shape'] }, { when: { feedback: 'danger', state: 'press' }, add: { 'holder/glyph': glyph, 'holder/glyph/shape': shape } }] };
  const fs2 = toCss(fb, 'row', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: held });
  const pressed = sheetRules(fs2).filter((r) => /active[^{]*> \.ds-holder__glyph$/.test(r.sel));  ok('a part a pointer state takes away keeps its hide against a later reset, and shows where a combination draws it again',
    selfCheck(fb, rulesOf(fb, held).rules, held).length === 0 && pressed.some((r) => r.d.display === 'none' && !/danger/.test(r.sel)) && pressed.some((r) => /danger/.test(r.sel) && r.d.display === 'unset') && !pressed.some((r) => !/danger/.test(r.sel) && r.d.display === 'unset'), JSON.stringify(pressed));
  // what the component declares that the instance does not is unset
  const bare ={ ...card, anatomy: { root: card.anatomy.root, tag: card.anatomy.tag, 'tag/text': { kind: 'text', parent: 'tag', color: 'C/strong' } } };
  ok('a declaration the instance takes away is unset', sheetRules(toCss(bare, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains })).some((r) => /\.ds-tag__text$/.test(r.sel) && Object.entries(r.d).some(([k, v]) => /^font/.test(k) && v === 'unset')));
  // an override inside one of several copies is said, never written on every copy
  const two = { ...card, anatomy: { root: card.anatomy.root, tag: card.anatomy.tag, 'tag/text': card.anatomy['tag/text'], tag_2: { ...card.anatomy.tag, order: 1 } } };
  const ts = toCss(two, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an override inside one of several copies is said, not written on all', !sheetRules(ts).some((r) => /\.ds-tag__text/.test(r.sel)) && /inside one of several copies of Tag/.test(ts));
}

// fills as CSS's background layers (rules.mjs fillCss): Figma's bottom-up list top first, a colour above another layer a
// gradient of itself, an image the project's --image; a linear gradient by its transform (parity's formula)
{
  const tk = (x) => `var(--${x.toLowerCase().replace(/\W+/g, '-')})`;
  // covers to-code: fill-multiple fill-image-fill fill-opacity
  ok('stacked fills are background layers, top first, the bottom one a bare colour, an image the project\'s --image between',
    /^linear-gradient\(rgb\(0 0 0 \/ 0\.5\), rgb\(0 0 0 \/ 0\.5\)\), var\(--image, url\([^)]+\)\) center \/ cover no-repeat, var\(--c-soft\)$/.test(fillCss(['C/soft', 'IMAGE:FILL', 'rgb(0 0 0 / 0.5)'], {}, (f) => (f.startsWith('rgb') ? f : tk(f))).value));
  // covers from-code: fill-image-fill fill-image-fit
  ok('and back: an image layer is Figma\'s image fill by how it is sized', JSON.stringify(fillsFromCss('rgb(1, 2, 3)', 'url("a"), url("b")', {}, undefined, { size: 'contain, cover', repeat: 'no-repeat' }).fills) === '["rgb(1, 2, 3)","IMAGE:FILL","IMAGE:FIT"]');
  const g = (t) => ({ type: 'GRADIENT_LINEAR', transform: t, stops: [{ position: 0, color: 'A' }, { position: 1, color: 'B' }] });
  // covers to-code: fill-linear bound-gradient-stop
  ok('a top-to-bottom gradient is 180deg on any box', fillCss([g([[0, 1, 0], [-1, 0, 1]])], {}, tk).value === 'linear-gradient(180deg, var(--a) 0%, var(--b) 100%)');
  // covers to-code: fill-linear
  ok('a corner-to-corner one is a corner keyword, the same on any box', fillCss([g([[0.5, -0.5, 0.5], [0.5, 0.5, 0]])], {}, tk).value === 'linear-gradient(to top right, var(--a) 0%, var(--b) 100%)');
  // covers to-code: fill-linear
  ok('another diagonal takes its angle on the box drawn', /^linear-gradient\(\d/.test(fillCss([g([[1, 0.5, 0], [0, 1, 0]])], { w: 200, h: 100 }, tk).value || ''));
  const hug = fillCss([g([[1, 0.5, 0], [0, 1, 0]])], { w: 'hug', h: 40 }, tk);
  ok('and on a box its content sizes it is not said, and says why', hug.value === undefined && /not a fixed number/.test(hug.unread[0]) && fillCss(['GRADIENT_RADIAL'], {}, tk).value === undefined);
}

// and back (rules.mjs fillsFromCss, from-code's reader): what fillCss wrote comes back as the fills it was written from
{
  const id = (x) => x;
  const G = (t, st) => ({ type: 'GRADIENT_LINEAR', angle: Math.round(((Math.atan2(t[0][1], t[0][0]) * 180) / Math.PI + 90 + 360) % 360), transform: t, stops: st });
  const two = [{ position: 0, color: 'rgb(1, 2, 3)' }, { position: 1, color: 'rgb(4, 5, 6)' }];
  for (const [label, f, box] of [['a corner-to-corner gradient', [G([[0.5, -0.5, 0.5], [0.5, 0.5, 0]], two)], { w: 'hug', h: 186 }],
    ['a top-to-bottom one with a middle stop', [G([[0, 1, 0], [-1, 0, 1]], [two[0], { position: 0.5, color: 'rgb(9, 9, 9)' }, two[1]])], {}]]) {
    const css = fillCss(f, box, id).value;
    // covers to-code,from-code: fill-linear gradient-stops
    ok(`${label} comes back from its CSS as Figma recorded it`, JSON.stringify(fillsFromCss('', css, box).fills) === JSON.stringify(f));
  }
  // covers from-code: gradient-stops
  ok('a stop the browser gives no position sits where CSS puts it; a hint, a turn, stripes, a stop past the ends and one placed by a length are left unread, never drawn wrong',
    JSON.stringify(fillsFromCss('', 'linear-gradient(rgb(255, 0, 0), rgb(255, 255, 255), rgb(0, 0, 255))', {}).fills[0].stops.map((st) => st.position)) === '[0,0.5,1]'
    && ['linear-gradient(rgb(255, 0, 0), 30%, rgb(0, 0, 255))', 'linear-gradient(0.25turn, rgb(1, 1, 1), rgb(2, 2, 2))', 'repeating-linear-gradient(rgb(1, 1, 1) 0px, rgb(2, 2, 2) 4px)', 'linear-gradient(rgb(1, 1, 1) -20%, rgb(2, 2, 2) 120%)', 'linear-gradient(rgb(1, 1, 1) 0px, rgb(2, 2, 2) 40px)']
      .every((x) => fillsFromCss('', x, {}).fills.length === 0 && fillsFromCss('', x, {}).unread.length === 1));
  const diag = [G([[0.6, 0.4, 0], [-0.4, 0.6, 0.4]], two)];
  const back = fillsFromCss('', fillCss(diag, { w: 200, h: 100 }, id).value, { w: 200, h: 100 }).fills[0];
  // covers to-code,from-code: fill-linear
  ok('another diagonal comes back on the box it was written for, its first row the same within the angle\'s rounding',
    !!back && back.transform[0].every((v, i) => Math.abs(v - [0.6, 0.4, 0][i]) < 2e-3) && JSON.stringify(back.stops) === JSON.stringify(two));
  const stack = fillCss(['rgb(7, 7, 7)', 'rgba(0, 0, 0, 0.5)'], {}, id).value;
  // covers to-code,from-code: fill-multiple
  ok('a colour laid over another comes back as two fills, bottom up', JSON.stringify(fillsFromCss('rgb(7, 7, 7)', stack.replace(/, rgb\(7, 7, 7\)$/, ''), {}).fills) === JSON.stringify(['rgb(7, 7, 7)', 'rgba(0, 0, 0, 0.5)']));
}

// a text field draws none of the browser's own face: the contract states its border, padding and background
{ const { BASE, centresAcross } = await import('./to-code.mjs'), { INLINE_SIGNS } = await import('./rules.mjs');
  // (the sign in the component's own sheet, as a project includes that and nothing else of the toolkit's; where the
  // contract centres a layer across, in its anatomy, added or set by a variant, never elsewhere)
  const k = (anatomy, variants = []) => ({ contract: 1, component: 'Sg', props: {}, anatomy: { root: { kind: 'container', width: 40, height: 40 }, ...anatomy }, variants });
  const dot = (h) => ({ dot: { kind: 'graphic', parent: 'root', width: 8, height: 8, position: 'absolute', absolute: { x: 16, y: 16 }, constraints: { horizontal: h, vertical: 'center' } } });
  const sheet = (x) => toCss(x, 'sg', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // covers to-code: constraint-center
  ok('…the component\'s sheet sets the sign by :dir() where it centres a layer across, by its anatomy, a variant\'s add or set; the base and other sheets never',
    sheet(k(dot('center'))).includes(INLINE_SIGNS) && !sheet(k(dot('min'))).includes(INLINE_SIGNS) && !BASE.includes('--inline-sign')
    && centresAcross(k({}, [{ when: {}, add: dot('center') }])) && centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints.horizontal': 'center' } }]))
    && centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints': { horizontal: 'center', vertical: 'min' } } }])) && !centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints.vertical': 'center' } }])));
  const rule = ruleAt(BASE, 'textarea'), inputs = ruleAt(BASE, 'input:not([type=checkbox], [type=radio])');
  ok('the base sheet takes a text field\'s own border, padding and background away, leaves a checkbox or radio its mark, and keeps the focus outline', [rule, inputs].every((r) => r.border === '0' && r.padding === '0' && r.background === 'none' && !('outline' in r))); }
{ const { placeFromCss } = await import('./rules.mjs');
  const p = placeFromCss({ position: 'absolute', 'inset-block-start': 'unset', 'inset-block-end': '0px', 'inset-inline-start': '0px' });
  ok('an inset a variant sets to unset is no pin: the part is pinned by the other edge', p && p.constraints && p.constraints.vertical === 'max'); }
ok('a root with no auto layout is a box: a custom element is inline and 0 wide', decl({ kind: 'container', width: 40, height: 40 }, { root: true }).display === 'block');
// covers to-code: blend-standard instance-overrides
ok('an instance that sets its component\'s blend back is mix-blend-mode normal, and a blend is its mode',
  decl({ kind: 'instance', blend: 'normal' }, { row: true })['mix-blend-mode'] === 'normal' && decl({ kind: 'container', blend: 'color_burn' }, { row: true })['mix-blend-mode'] === 'color-burn'
  && !('mix-blend-mode' in decl({ kind: 'container' }, { row: true })));
// covers to-code: clips-content instance-overrides
ok('an instance that stops its component\'s clip is overflow visible, a clip is hidden, and neither paints a box of its own',
  decl({ kind: 'instance', overflow: 'visible' }, { row: true }).overflow === 'visible' && decl({ kind: 'container', overflow: 'hidden' }, { row: true }).overflow === 'hidden'
  && !('overflow' in decl({ kind: 'container' }, { row: true }))
  && !paintsAny({ anatomy: { root: { kind: 'container' }, a: { kind: 'instance', parent: 'root', overflow: 'visible' } }, variants: [] }, 'a')
  && paintsAny({ anatomy: { root: { kind: 'container' }, a: { kind: 'container', parent: 'root', overflow: 'hidden' } }, variants: [] }, 'a'));
// covers to-code: instance-overrides
ok('a shadow an instance clears is box-shadow none; a ring it draws stays, and none is never a token', decl({ kind: 'instance', shadow: 'none' }, { row: true })['box-shadow'] === 'none'
  && !/var\(--none/.test(JSON.stringify(decl({ kind: 'instance', shadow: 'none', border: { color: 'Line', width: 1, align: 'outside' } }, { row: true }))));
ok('a placed component that hugs keeps its own size against its main\'s sheet', decl({ kind: 'instance', width: 'hug' }, { row: true })['inline-size'] === 'fit-content' && decl({ kind: 'instance', width: 'hug' }, { row: true }).flex === 'none');
// (a list's item that hugs down, its main fixed at 56 at those props: Figma's instance hugs what it holds, so the main's
// own block size gives way, as its width does)
ok('a placed component that hugs down keeps its own height against its main\'s sheet', decl({ kind: 'instance', height: 'hug' }, { row: false })['block-size'] === 'fit-content' && decl({ kind: 'instance', height: 'hug' }, { row: false }).flex === 'none' && !('flex' in decl({ kind: 'instance', height: 'hug' }, { row: true })));
ok('a placed component stretched by its insets takes no size from its main', decl({ kind: 'instance', width: 200, absolute: { x: 0, y: 0, end: 0 }, constraints: { horizontal: 'stretch', vertical: 'min' } }, {})['inline-size'] === 'auto');
// an arc (Figma's ArcData: 0 at the x axis, clockwise) as a mask: a conic sweep 90° on from CSS's top, a hollow one cut by a radial
{ const ring = declarations({ kind: 'graphic', shape: 'ellipse', arc: { start: 270, end: 0, inner: 0.75 } }, {}, names), pie = decl({ kind: 'graphic', shape: 'ellipse', arc: { start: 270, end: 90, inner: 0 } });
  const R = Object.fromEntries(ring.decls.map(([p, v]) => [p, v]));
  // covers to-code: vector-shape
  ok('an arc is a conic mask from Figma\'s start, a ring cut at its inner ratio, and nothing left unread',
    R.mask === 'conic-gradient(from 0deg, #000 90deg, #0000 0), radial-gradient(closest-side, #0000 75%, #000 75%)' && R['mask-composite'] === 'intersect'
    && !ring.unread.some((f) => /arc/.test(f)) && pie.mask === 'conic-gradient(from 0deg, #000 180deg, #0000 0)' && !('mask-composite' in pie)); }
// a vector's own outline (derive's paths) as a clip of its filled box, its fill rule said; an open path stays unread
{ const v = declarations({ kind: 'graphic', background: 'C/s', paths: [{ windingRule: 'EVENODD', data: 'M 0 0 L 4 0 L 4 4 Z' }] }, {}, names), open = declarations({ kind: 'graphic', paths: [{ windingRule: 'NONE', data: 'M 0 0 L 4 4' }] }, {}, names);
  // covers to-code: vector-shape
  ok('a vector\'s one path is its box\'s clip-path, nothing unread; an open one is unread, never dropped', Object.fromEntries(v.decls)['clip-path'] === 'path(evenodd, "M 0 0 L 4 0 L 4 4 Z")' && !v.unread.length
    && !open.decls.some(([p]) => p === 'clip-path') && open.unread.some((f) => /^paths/.test(f))); }
// (a clip is fixed pixels: a vector that scales, stretches, fills or hugs, or one with a stroke or a shadow the clip
// would cut, keeps its box and says its paths unread)
{ const P = [{ windingRule: 'NONZERO', data: 'M 0 0 L 4 0 L 4 4 Z' }], none = (e) => { const d = declarations({ kind: 'graphic', background: 'C/s', width: 4, height: 4, paths: P, ...e }, {}, names); return !d.decls.some(([p]) => p === 'clip-path') && d.unread.some((f) => /^paths/.test(f)); };
  const masked = (e) => { const d = declarations({ kind: 'graphic', background: 'C/s', width: 4, height: 4, paths: P, ...e }, {}, names); return !d.decls.some(([p]) => p === 'clip-path') && d.decls.some(([p, v]) => p === 'mask' && /^url\("data:image\/svg\+xml,/.test(v)) && !d.unread.some((f) => /^paths/.test(f)); };
  // covers to-code: vector-shape
  ok('a vector drawn at another size than its paths\' is never clipped to them: one that scales or stretches is masked by them at its own size (rules.mjs pathsToMask), one that fills or hugs, of no set size, unread',
    masked({ constraints: { horizontal: 'scale', vertical: 'min' }, absolute: { x: 0, y: 0 } }) && masked({ constraints: { horizontal: 'min', vertical: 'stretch' }, absolute: { x: 0, y: 0 } }) && none({ width: 'fill' }) && none({ height: 'hug' }));
  ok('…nor one whose stroke or shadow the clip would cut', none({ border: { color: 'C/s', width: 1, align: 'outside' } }) && none({ border: { color: 'C/s', width: 1, align: 'center' } }) && none({ shadow: 'Elevation/1' })); }
// a dashed line (a divider no tall): its one edge dashed, nothing unread
{ const l = declarations({ kind: 'graphic', width: 160, height: 0, border: { color: 'C/s', align: 'center', dash: [2, 2], width: 1 } }, {}, names);
  // covers to-code: stroke-dash
  ok('a dashed line draws its one edge dashed, and leaves nothing unread', Object.fromEntries(l.decls)['border-top'] === '1px dashed var(--c-s)' && !l.unread.length); }
// a dashed stroke all round: an outline dashed, pulled in by an inside stroke's width; on some sides, named, not dropped
{ const d = declarations({ kind: 'container', border: { color: 'C/s', width: 1, dash: [2, 2] } }, {}, names), D = Object.fromEntries(d.decls.map(([p, v]) => [p, v]));
  const side = declarations({ kind: 'container', border: { color: 'C/s', width: [1, 0, 0, 0], dash: [2, 2] } }, {}, names);
  // covers to-code: stroke-dash
  ok('a dashed stroke all round is a dashed outline where the stroke stands; on some sides it is named as unread',
    /dashed/.test(D.outline) && /^calc\(-1 \* /.test(D['outline-offset']) && !('box-shadow' in D) && side.unread.some((f) => /dash/.test(f))
    && /dashed/.test(Object.fromEntries(declarations({ kind: 'container', border: { color: 'C/s', width: 1, dash: 'dashed' } }, {}, names).decls).outline)
    // (one that takes room in the layout is a dashed border: it keeps its room, and nothing is unread)
    && (() => { const L = declarations({ kind: 'container', border: { color: 'C/s', width: 1, dash: [2, 2], inLayout: true } }, {}, names); const M = Object.fromEntries(L.decls);
      return /1px dashed/.test(M['border-top']) && !('outline' in M) && !L.unread.some((f) => /dash/.test(f)); })()); }
// a focus ring on a box whose own stroke is a dashed outline: drawn by a box of its own, so the dash stays at focus
{ const dc = { contract: 1, component: 'Drop', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'] } },
    anatomy: { root: { kind: 'container', radius: 8, border: { color: 'C/s', width: 1, dash: [2, 2] } } },
    variants: [{ when: { state: 'focus' }, add: { focusRing: { kind: 'graphic', shape: 'rectangle', parent: 'root', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'C/f', width: 2, align: 'inside' }, radius: 8 } } }] };
  const css = toCss(dc, 'drop', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // (its corner the ring's less its clearance, 6: `inherit` drew the box's 8 grown by the 2 clear, 10, where the design says 8;
  // report 6b692eed)
  ok('a ring on a box with a dashed stroke is drawn by a box of its own; the box keeps its dash and its own outline', has(css, /::after$/, { 'border-radius': '6px', outline: /./ }) && !has(css, /:focus-visible/, { outline: 'none' }) && sheetRules(css).some((r) => /^1px dashed/.test(r.d.outline || '')));
  // (review, report 6b692eed: a ring of mixed corners there takes the box's own, and says so)
  const mixed = JSON.parse(JSON.stringify(dc)); mixed.variants[0].add.focusRing.radius = 'mixed';
  const mcss = toCss(mixed, 'drop', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('…a ring of mixed corners there takes the box\'s own, and says so', has(mcss, /::after$/, { 'border-radius': 'inherit' }) && /focus ring's corners \(mixed\): its box takes the box's own/.test(mcss), mcss); }
{ const c = { contract: 1, component: 'Pick', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, down: { kind: 'container', parent: 'root', width: 20, height: 20, order: 0 }, 'down/dot': { kind: 'container', parent: 'down', width: 4, height: 4 } },
    variants: [{ when: { state: 'focus' }, remove: ['down', 'down/dot'], add: { up: { kind: 'container', parent: 'root', width: 20, height: 20, order: 0 } } }] };
  const css = toCss(c, 'pick');
  const lg = { ...c, props: { ...c.props, size: { type: 'enum', values: ['md', 'lg'], default: 'md' } }, variants: [...c.variants, { when: { size: 'lg' }, set: { 'down.layout': { direction: 'row' } } }] };
  ok('and stays hidden where a rule of the same weight gives the part a display of its own (a layout at a size)', selfCheck(lg, rulesOf(lg).rules).length === 0);
  // covers to-code: state-focus hidden-layer
  ok('a part a pointer state takes away is hidden by the sheet at that state, its insides with it, once',
    has(css, /:focus-visible[^{]*> \.pick__down$/, { 'display': 'none' }) && !has(css, /pick__dot$/, { 'display': 'none' }) && sheetRules(css).filter((r) => /__down$/.test(r.sel) && r.d.display === 'none').length === 1);
  // a part only a pointer state draws (the up arrow at focus): the markup holds it, so the sheet hides it at rest and
  // draws it at that state's pseudo-class, where a page forced to the state reads it
  // covers to-code: state-focus
  ok('a part only a pointer state draws is hidden by the sheet at rest and drawn at that state alone',
    has(css, /\.pick > \.pick__up$/, { 'display': 'none' }) && has(css, /:where\(:is\(:focus-visible[^{]*\) > \.pick__up$/, { 'display': 'unset' }) && has(css, /:where\(:is\(:focus-visible[^{]*\) > \.pick__up$/, { 'inline-size': /./ }) && selfCheck(c, rulesOf(c).rules).length === 0); }
// a part only a pointer state draws takes its place among the parts another variant places at that state's combination:
// a grip a variant puts after the icons a hover adds stands after them in the markup, though that variant adds none
{ const c = { contract: 1, component: 'Btn', props: { grip: { type: 'boolean', default: false }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', content: 'Go', order: 0 } },
    variants: [{ when: { grip: true }, add: { grip: { kind: 'container', parent: 'root', order: 1 } } }, { when: { state: 'hover' }, add: { icon: { kind: 'container', parent: 'root', order: 1 } } }, { when: { grip: true, state: 'hover' }, set: { 'grip.order': 2 } }] };
  const ids = markupOrder(c, childrenOf(partsOf(c)).get('root')).order.map((p) => p.id);
  ok('a part only a pointer state draws is placed among the parts its combination places', JSON.stringify(ids) === JSON.stringify(['label', 'icon', 'grip']));
  // (and stacked by that place: out of the flow, it would paint over the grip the design puts above it)
  const out = { ...c, variants: c.variants.map((v) => (v.add && v.add.icon ? { ...v, add: { icon: { ...v.add.icon, position: 'absolute', absolute: { x: 2, y: 2 } } } } : v)) };
  const css = toCss(out, 'btn');
  ok('and is stacked by that place where it stands out of the flow', has(css, '.btn', { isolation: 'isolate' }) && has(css, /:where\(:hover\) > \.btn__grip$/, { 'z-index': '3' })); }
// two parts a combination numbers alike (each placed by a variant of its own) stack as they are listed, as the compare
// ranks them, never both at one z-index left to the markup's order
{ const c = { contract: 1, component: 'Btn', props: { grip: { type: 'boolean', default: false }, big: { type: 'boolean', default: false }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', content: 'Go', order: 0 } },
    variants: [{ when: { grip: true }, add: { grip: { kind: 'container', parent: 'root', order: 1, width: 4, height: 4 } } }, { when: { state: 'hover' }, add: { icon: { kind: 'container', parent: 'root', order: 1, width: 4, height: 4, position: 'absolute', absolute: { x: 0, y: 0 } } } },
      { when: { grip: true, big: true, state: 'hover' }, set: { 'grip.order': 3 }, combination: true }] };
  const css = toCss(c, 'btn');
  ok('two parts a combination numbers alike stack in the order they are listed', has(css, '.btn', { isolation: 'isolate' }) && has(css, /\[data-grip\][^{]*:hover[^{]*> \.btn__icon$/, { 'z-index': '3' }) && selfCheck(c, rulesOf(c).rules).length === 0); }
// a part the rest of the grid draws that a pointer state also puts in (a tile's border, framed or hovered): the markup
// holds it, so the sheet hides it where the contract draws none and shows it at the pointer state (a library's tile, 2026-11-21)
{ const border = { kind: 'graphic', shape: 'rectangle', parent: 'root', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'C/s', width: 1 } };
  const c = { contract: 1, component: 'Tile', props: { kind: { type: 'enum', values: ['plain', 'framed'], default: 'plain' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, label: { kind: 'text', parent: 'root', content: 'Tile' } },
    variants: [{ when: { kind: 'framed' }, add: { border } }, { when: { state: 'hover' }, add: { border } }] };
  const css = toCss(c, 'tile', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('a part a pointer state also puts in is hidden by the sheet where the contract draws none, shown at that state',
    has(css, /\.ds-tile:where\(:is\(\[data-kind="plain"\], :not\(\[data-kind\]\)\)\):where\([^{]*:not\(:hover\)[^{]*\) > \.ds-tile__border$/, { 'display': 'none' })
    // (hidden by a rule naming its whole combination alone, so no rule shows it again: nothing to undo a display with)
    && sheetRules(css).filter((r) => 'display' in r.d).length === 2 && selfCheck(c, rulesOf(c).rules).length === 0);
  // (a placed component is hidden the same way, and never shown again by a display of this sheet's: its own sheet's holds,
  // whatever its props make it; a library's dropdown's read-only tag, whose content read as filling under display: unset)
  const tag = { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } } }, variants: [] };
  const held = { ...c, variants: [{ when: { kind: 'framed' }, add: { tag: { kind: 'instance', parent: 'root', component: 'Tag' } } }, { when: { state: 'hover' }, add: { tag: { kind: 'instance', parent: 'root', component: 'Tag' } } }] };
  const hm = (n) => (n === 'Tag' ? tag : null), hc = toCss(held, 'tile', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: hm });
  ok('a placed component a pointer state also puts in is hidden where the contract draws none and its own display left alone', has(hc, /__tag$/, { 'display': 'none' }) && !has(hc, /__tag$/, { 'display': /^(?!none)$/ }) && selfCheck(held, rulesOf(held, hm).rules, hm).length === 0);
  // (a pseudo part, `::`, is no element the markup holds: never hidden this way)
  const ps = { ...c, variants: [{ when: { kind: 'framed' }, add: { 'label::after': { kind: 'graphic', parent: 'label' } } }, { when: { state: 'hover' }, add: { 'label::after': { kind: 'graphic', parent: 'label' } } }] };
  ok('a pseudo part a pointer state also puts in is not hidden by display', !has(toCss(ps, 'tile', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), /::after$/, { 'display': 'none' })); }
  // (one a pointer state draws as a ring, focus's outline on the box it rings, stays that outline: no element held for it
  // there, none hidden; a library's dropdown, whose focus border came back as a second ring)
  const ringAdd = { contract: 1, component: 'Pick', props: { open: { type: 'boolean', default: false }, state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'] } },
    anatomy: { root: { kind: 'container', radius: 8 } },
    variants: ['open', 'state'].map((k) => { const fb = { kind: 'graphic', shape: 'rectangle', parent: 'root', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'C/f', width: 2, align: 'inside' }, radius: 8 }; return { when: { [k]: k === 'open' ? true : 'focus' }, add: { focusBorder: fb } }; }) };
  const rc = toCss(ringAdd, 'pick', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('a part a pointer state draws as a ring stays the ring there, never held and hidden', !has(rc, /\.ds-pick > \.ds-pick__focus-border$/, { 'display': 'none' }) && has(rc, /:focus-visible[^{]*\)$/, { outline: /./ }));
{
  const c = { component: 'Sheet', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } },
    body: { kind: 'slot', parent: 'root', layout: { direction: 'column' }, width: 'fill', height: 'hug', minHeight: 172, whileEmpty: ['minHeight'] } }, variants: [] };
  const css = toCss(c, 'sheet');
  ok('a size kept only while empty is written for the empty box alone, never as the filled box\'s minimum',
    has(css, /sheet__body:not\(:has\(\*\)\)$/, { 'min-block-size': '10.75rem' }) && !sets(css, 'min-block-size', /sheet__body$/));
}
{
  const c = { component: 'Sheet', props: { size: { type: 'enum', values: ['md', 'lg'], default: 'md', figma: 'Size' } }, anatomy: { root: { kind: 'container', layout: { direction: 'column' } },
    body: { kind: 'slot', parent: 'root', layout: { direction: 'column' }, width: 'fill', height: 'hug', minHeight: 172, whileEmpty: ['minHeight'] },
    'body/sample': { kind: 'container', parent: 'body', layout: { direction: 'column' }, width: 'fill', height: 'hug', minHeight: 200, whileEmpty: ['minHeight'] } },
    variants: [{ when: { size: 'lg' }, set: { 'body.whileEmpty': null, 'body.minHeight': 100, 'body/sample.whileEmpty': null } }] };
  const css = toCss(c, 'sheet');
  ok('a slot\'s sample frame gives its empty size to nothing a caller places, only to itself', !sets(css, 'min-block-size', /> \*(:not\(:has\(\*\)\))?$/) && has(css, /sheet__sample:not\(:has\(\*\)\)$/, { 'min-block-size': '12.5rem' }));
  ok('a combination that sets its own minimum keeps it when empty, never unset', has(css, /lg[^{]*sheet__body:not\(:has\(\*\)\)$/, { 'min-block-size': '6.25rem' }) && !holds(css, 'min-block-size', /^unset/));
}
// a size a placed component keeps only while its part is empty (derive's whileEmpty, written under :not(:has(*))) reads the
// placer's hook too: a placer that takes the size away has it gone while empty as well (report f0002698: a menu's empty
// footer kept its minimum inside a sidebar that draws none, the hook rule losing to the empty one by source order)
{ const menu = { contract: 1, component: 'Menu', folder: 'menu', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } },
    footer: { kind: 'container', parent: 'root', layout: { direction: 'row' }, minHeight: 45, whileEmpty: ['minHeight'] } }, variants: [] };
  const bar = { contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container' }, menu: { kind: 'instance', parent: 'root', component: 'Menu', with: {} },
    'menu/footer': { kind: 'container', parent: 'menu', layout: { direction: 'row' } } }, variants: [] };
  const library = { Menu: menu, Bar: bar }, naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const theirs = toCss(menu, 'menu', { naming, library }), mine = toCss(bar, 'bar', { naming, library });
  const empty = sheetRules(theirs).find((r) => r.sel.endsWith('.ds-menu__footer:not(:has(*))'));
  ok('a size kept only while empty reads the placer\'s hook, its own value the fallback, where a placer sets that hook',
    /--ds-menu__footer__min-block-size/.test(mine) && !!empty && empty.raw['min-block-size'] === 'var(--ds-menu__footer__min-block-size, 2.8125rem)', `${mine}\n${theirs}`);
  ok('…and the rule that reads it where nothing else does holds only while the part holds an element, so its revert-layer never rolls the empty size back',
    sheetRules(theirs).some((r) => r.sel.endsWith('.ds-menu__footer:has(*)') && r.raw['min-block-size'] === 'var(--ds-menu__footer__min-block-size, revert-layer)')
    && !sheetRules(theirs).some((r) => r.sel.endsWith('.ds-menu__footer') && 'min-block-size' in r.raw), theirs);
  ok('…and a component no one places writes it plain', /min-block-size: 2\.8125rem/.test(toCss(menu, 'menu', { naming, library: { Menu: menu } })));
}
// a placed instance sized by its own number: Figma draws it at that size, so the size its component's root keeps only
// while empty is unset on it while empty (a ring 20 wide placed from a component 69 wide empty drew 69 in code, off centre)
{ const ring = { contract: 1, component: 'Ring', folder: 'ring', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 'hug', height: 'hug', minWidth: 69, minHeight: 40, whileEmpty: ['minWidth', 'minHeight'] } }, variants: [] };
  const thumb = { contract: 1, component: 'Thumb', folder: 'thumb', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 },
    ring: { kind: 'instance', parent: 'root', component: 'Ring', with: {}, width: 20, height: 'hug', constraints: { horizontal: 'center', vertical: 'center' }, absolute: { x: -2, y: -2, end: -2, bottom: -2 } } }, variants: [] };
  const naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const css = toCss(thumb, 'thumb', { naming, mains: (n) => (n === 'Ring' ? ring : null) });
  const empty = sheetRules(css).find((r) => /ds-thumb__ring:not\(:has\(\*\)\)$/.test(r.sel));
  ok('a placed instance sized by its own number unsets its component\'s empty-only minimum on that axis, and only there',
    !!empty && empty.raw['min-inline-size'] === 'unset' && !('min-block-size' in empty.raw), css);
  // …and one stretched on an axis between numeric insets on both edges states its size there as surely (Figma draws
  // it at its parent's size less the insets), so the empty-only minimum is unset on that axis too (a radio's focus ring,
  // stretched 4 outside its 16 box, drew at the ring component's 69×40 empty minimum)
  const box = { contract: 1, component: 'Box', folder: 'box', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 },
    ring: { kind: 'instance', parent: 'root', component: 'Ring', with: {}, constraints: { horizontal: 'stretch', vertical: 'stretch' }, absolute: { x: -4, y: -4, end: -4, bottom: -4 } } }, variants: [] };
  const boxEmpty = (b) => sheetRules(toCss(b, 'box', { naming, mains: (n) => (n === 'Ring' ? ring : null) })).find((r) => /ds-box__ring:not\(:has\(\*\)\)$/.test(r.sel));
  const half = JSON.parse(JSON.stringify(box)); half.anatomy.ring.constraints.vertical = 'top'; delete half.anatomy.ring.absolute.bottom;
  const be = boxEmpty(box), he = boxEmpty(half);
  ok('a placed instance stretched between numeric insets on both edges unsets its component\'s empty-only minimum on that axis, and only there',
    !!be && be.raw['min-inline-size'] === 'unset' && be.raw['min-block-size'] === 'unset' && !!he && he.raw['min-inline-size'] === 'unset' && !('min-block-size' in he.raw), JSON.stringify([be, he]));
  // …and where the placement states one inset alone, the far one is a gap, never the near one's value taken for it: one side
  // is written, so the minimum stays, as it does pinned to one side (report bb0c76d2; toolkit-standard §D 15)
  const near = JSON.parse(JSON.stringify(box)); near.anatomy.ring.constraints.vertical = 'min'; near.anatomy.ring.absolute = { x: -4, y: -4 };
  const nearCss = toCss(near, 'box', { naming, mains: (n) => (n === 'Ring' ? ring : null) }), ne = boxEmpty(near), nr = ruleAt(nearCss, '.ds-box > .ds-box__ring');
  ok('a placed instance stretched on an axis with its near inset alone stated has that side written and the far one named as a gap, its empty-only minimum kept',
    'inset-inline-start' in nr && !('inset-inline-end' in nr) && !('inset-block-end' in nr) && !(ne && 'min-inline-size' in ne.raw) && /Not recorded by the contract, so not written \(1\): ring\.absolute\.end /.test(nearCss), JSON.stringify([nr, ne]));
}
// a placed component's root that is the part of the one holding it: where the holder's own base rule writes the property
// on that part, its part rule (a child chain) always outweighs the root's own rule, so the root's hook is neither demanded
// nor set (report f0002698: an avatar inside a switcher inside a sidebar given its order twice, the root's always beaten)
{ const { edgeDemandsOf } = await import('./to-code.mjs');
  const leaf = { contract: 1, component: 'Leaf', folder: 'leaf', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 20, height: 20, background: 'C/a' } }, variants: [] };
  const mid = { contract: 1, component: 'Mid', folder: 'mid', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, av: { kind: 'instance', parent: 'root', component: 'Leaf', with: {}, width: 20, height: 20 } }, variants: [] };
  const out = { contract: 1, component: 'Out', folder: 'out', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mid: { kind: 'instance', parent: 'root', component: 'Mid', with: {} }, 'mid/av': { kind: 'instance', parent: 'mid', component: 'Leaf', with: {}, width: 32, height: 32 } }, variants: [] };
  const library = { Leaf: leaf, Mid: mid, Out: out }, naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const rows = edgeDemandsOf(out, library), css = toCss(out, 'out', { naming, library }), midCss = toCss(mid, 'mid', { naming, library });
  ok('a placed root\'s hook its holder\'s base part rule always outweighs is not demanded, nor set; the holder\'s part hook is',
    JSON.stringify(rows) === '[["place","mid","av","inline-size"],["place","mid","av","block-size"]]' && !/av-root__/.test(css) && /--ds-mid__av__inline-size: var\(--ds-out__mid-av__inline-size, 2rem\)/.test(css) && !/--ds-leaf__root__/.test(midCss), `${JSON.stringify(rows)}\n${css}`);
}
// a part a host places that the page placing that host swaps to another component the library holds: the page sets the
// swapped component's own hook, which it reads, never the host's forward to the one it records, which no sheet of the
// swapped one reads (a page layout's app switcher, its tooltip's padding read as the tooltip's own)
{ const { edgeDemandsOf } = await import('./to-code.mjs');
  const pad = (n) => ({ top: n, end: 6, bottom: n, start: 6 });
  const tip = { contract: 1, component: 'Tip', folder: 'tip', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', padding: pad(4) } } }, variants: [] };
  const prim = { contract: 1, component: 'Prim', folder: 'prim', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', padding: pad(2) } } }, variants: [] };
  const host = { contract: 1, component: 'Host', folder: 'host', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tip: { kind: 'instance', parent: 'root', component: 'Prim', with: {}, layout: { direction: 'row', padding: pad(2) } } }, variants: [] };
  const page = { contract: 1, component: 'Page', folder: 'page', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, host: { kind: 'instance', parent: 'root', component: 'Host', with: {} }, 'host/tip': { kind: 'instance', parent: 'host', component: 'Tip', with: {}, layout: { direction: 'column', padding: pad(2) } } }, variants: [] };
  const library = { Tip: tip, Prim: prim, Host: host, Page: page }, naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const rows = edgeDemandsOf(page, library), css = toCss(page, 'page', { naming, library });
  // covers to-code: instance-swap
  ok('a host\'s part its page swaps to another held component is given that component\'s own hook, never the host\'s forward to the one it records',
    rows.some((r) => JSON.stringify(r) === '["part","tip","root","padding-block"]') && !rows.some((r) => r[0] === 'forward' || r[1] === 'prim')
      && /--ds-tip__root__padding-block: var\(--ds-page__host-tip-root__padding-block, 0\.125rem\)/.test(css) && !/--ds-host__tip-root__|--ds-prim__/.test(css), `${JSON.stringify(rows)}\n${css}`);
}
// each swapped part takes its values on its own element: two of one host's parts the page swaps to one component, each
// with its own padding, and a third the host itself places as that component, which keeps its own; and a value equal to
// what the host records of the component swapped out is written too, as that component's sheet draws nothing there (a
// page's app switcher tooltip, its padding the replaced primitive's: read back as the tooltip's own)
{ const pad = (n) => ({ top: n, end: 6, bottom: n, start: 6 }), row = (n) => ({ direction: 'row', padding: pad(n) });
  const one = (component, n) => ({ contract: 1, component, folder: component.toLowerCase(), props: {}, anatomy: { root: { kind: 'container', layout: row(n) } }, variants: [] });
  const at = (parent, component, n) => ({ kind: 'instance', parent, component, with: {}, ...(n !== undefined && { layout: row(n) }) });
  const tip = one('Tip', 4), prim = one('Prim', 2);
  const bar = { contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, a: at('root', 'Prim', 2), b: at('root', 'Prim', 2), help: at('root', 'Tip') }, variants: [] };
  const nav = { contract: 1, component: 'Nav', folder: 'nav', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, bar: at('root', 'Bar'), 'bar/a': at('bar', 'Prim', 2) }, variants: [] };
  const page = (inner) => ({ contract: 1, component: 'Page', folder: 'page', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ...inner }, variants: [] });
  const css = (c) => toCss(c, 'page', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: tip, Prim: prim, Bar: bar, Nav: nav, Page: c } });
  const two = css(page({ bar: at('root', 'Bar'), 'bar/a': at('bar', 'Tip', 1), 'bar/b': at('bar', 'Tip', 9) }));
  const set = (s, sel) => ((new RegExp(`${sel.replace(/[.*]/g, '\\$&')} \\{([^}]*)\\}`).exec(s) || [])[1] || '').match(/--ds-tip__root__padding-block: var\([^,]+, ([\d.]+rem)\)/);
  ok('a part a page swaps in its host is given its value on its own element, never on the host, where every such component would inherit it',
    (set(two, '.ds-page__bar > .ds-bar__a') || [])[1] === '0.0625rem' && (set(two, '.ds-page__bar > .ds-bar__b') || [])[1] === '0.5625rem' && !set(two, '.ds-page > .ds-page__bar'), two);
  const deep = css(page({ nav: at('root', 'Nav'), 'nav/bar': at('nav', 'Bar'), 'nav/bar/a': at('nav/bar', 'Tip', 2) }));
  ok('…and a value equal to what the host records of the component swapped out is written, as no sheet draws it on the one swapped in',
    (set(deep, '.ds-nav__bar > .ds-bar__a') || [])[1] === '0.125rem', deep);
}
// a part swapped is told by its component, never by its name alone
{ const pad = (n) => ({ top: n, end: 6, bottom: n, start: 6 }), row = (n) => ({ direction: 'row', padding: pad(n) });
  const one = (component, n, folder = component.toLowerCase(), key) => ({ contract: 1, component, folder, ...(key && { figma: { key } }), props: {}, anatomy: { root: { kind: 'container', layout: row(n) } }, variants: [] });
  const at = (parent, component, n, key) => ({ kind: 'instance', parent, component, ...(key && { key }), with: {}, ...(n !== undefined && { layout: row(n) }) });
  const host = (a) => ({ contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, a }, variants: [] });
  const page = (a, variants = []) => ({ contract: 1, component: 'Page', folder: 'page', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, bar: at('root', 'Bar'), 'bar/a': a }, variants });
  const naming = { kind: 'class', prefix: 'ds-', part: '__' };
  // (two components sharing a name are two, told by folder: the host overrides the recorded one's gap alone, so the padding
  // its record holds is that one's, drawn by no sheet on the other)
  const gapped = (x) => ({ ...x, layout: { ...x.layout, gap: 3 } }), p = page(gapped(at('bar', 'Tip', 2, 'k2')));
  const twin = toCss(p, 'page', { naming, library: { a: one('Tip', 2, 'tip-a', 'k1'), b: one('Tip', 8, 'tip-b', 'k2'), Bar: host(gapped(at('root', 'Tip', 2, 'k1'))), Page: p } });
  ok('a part swapped for another component of the same name is a swap: its value equal to the replaced one\'s is written', /__a__padding-block: var\([^,]+, 0\.125rem\)/.test(twin) && !/__gap: /.test(twin), twin);
}
// a variant that swaps a host's part sets the hooks of the component that stands there in that variant, never the base's:
// the swapped-in one's own on its own element, the recorded one's through its host; what the base set goes back to no
// value there, and the host's hook for the part, which both share, is said once
{ const pad = (n) => ({ top: n, end: 6, bottom: n, start: 6 }), row = (n) => ({ direction: 'row', padding: pad(n) });
  const one = (component, n, folder = component.toLowerCase(), key) => ({ contract: 1, component, folder, ...(key && { figma: { key } }), props: {}, anatomy: { root: { kind: 'container', layout: row(n) } }, variants: [] });
  const at = (parent, component, n, key) => ({ kind: 'instance', parent, component, ...(key && { key }), with: {}, ...(n !== undefined && { layout: row(n) }) });
  const host = (a) => ({ contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, a }, variants: [] });
  const page = (a, variants = []) => ({ contract: 1, component: 'Page', folder: 'page', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, bar: at('root', 'Bar'), 'bar/a': a }, variants });
  const naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const swap = (from, to) => { const p = page(at('bar', from, 5), [{ when: { on: true }, set: { 'bar/a.component': to, 'bar/a.layout': row(9) } }]);
    const css = toCss(p, 'page', { naming, library: { Tip: one('Tip', 4), Prim: one('Prim', 2), Bar: host(at('root', 'Prim')), Page: p } });
    const lines = (sel) => sheetRules(css).filter((r) => !r.hook && /data-on/.test(r.sel) && r.sel.endsWith(sel)).map((r) => r.raw);
    return { css, bar: Object.assign({}, ...lines('> .ds-page__bar')), a: Object.assign({}, ...lines('> .ds-bar__a')) }; };
  const to = swap('Prim', 'Tip'), from = swap('Tip', 'Prim');
  ok('a variant swapping a host\'s part sets the hook of the component swapped in, on its element, and gives the recorded one\'s back',
    /, 0\.5625rem\)$/.test(to.a['--ds-tip__root__padding-block'] || '') && to.bar['--ds-bar__a-root__padding-block'] === 'var(--ds-page__bar-a-root__padding-block)', to.css);
  ok('…and one swapping it back to the component the host records sets that one\'s, and gives the swapped one\'s back',
    /, 0\.5625rem\)$/.test(from.bar['--ds-bar__a-root__padding-block'] || '') && from.a['--ds-tip__root__padding-block'] === 'var(--ds-page__bar-a-root__padding-block)', from.css);
  ok('…the host\'s hook for the part, which both read, is said once a rule', [to, from].every(({ css, bar }) => /, 0\.5625rem\)$/.test(bar['--ds-bar__a__padding-block'] || '') && css.split('}').every((r) => (r.match(/--ds-bar__a__padding-block:/g) || []).length < 2)), `${to.css}\n${from.css}`);
  // (the host placed at its own hover, which restyles that part: the page's value on the one swapped in stands over it)
  const state = { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' };
  const hovering = { ...host(at('root', 'Prim')), props: { state }, variants: [{ when: { state: 'hover' }, set: { 'a.layout': row(7) } }] };
  const held = page(at('bar', 'Prim', 5), [{ when: { on: true }, set: { 'bar/a.component': 'Tip', 'bar/a.layout': row(9) } }]); held.anatomy.bar.with = { State: 'hover' };
  const heldCss = toCss(held, 'page', { naming, library: { Tip: one('Tip', 4), Prim: one('Prim', 2), Bar: hovering, Page: held } });
  ok('…and the look of a state the host is placed at never writes over the value set on the one swapped in', /, 0\.5625rem\)/.test(heldCss) && !/, 0\.4375rem\)/.test(heldCss), heldCss);
  // the cascade settled per hook name: every pair of the swap and a second axis, whichever sets the later value, read back
  // from the sheet as the browser would (the last rule that holds, by hook) on the element that stands there
  const b = { type: 'boolean', default: false, axis: true, figma: 'B' }, lib = (p, ...more) => ({ Tip: one('Tip', 4), Prim: one('Prim', 2), Bar: host(at('root', 'Prim')), Page: p, ...Object.fromEntries(more.map((x) => [x.folder, x])) });
  const two = (first, variants, bar) => { const p = page(first, variants); p.props.b = b; if (bar) p.anatomy = Object.fromEntries(Object.entries(p.anatomy).filter(([k]) => k !== 'bar/a')); return p; };
  const readBack = (p, library, bar = library.Bar) => {
    const { rules } = rulesOf(p, Object.assign((n, k) => Object.values(library).find((m) => (k ? (m.figma || {}).key === k : m.component === n)) || null, { library })), css = toCss(p, 'page', { naming, library }), wrong = [];
    for (const on of [false, true]) for (const bb of [false, true]) {
      const hooks = new Map(), now = expand(p, { on, b: bb })['bar/a'];
      for (const x of sheetRules(css).filter((y) => !y.hook)) {
        const is = (k, v) => { const at = [...x.sel.matchAll(new RegExp(`:where\\((:not\\()?\\[data-${k}\\]`, 'g'))]; return at.every((m) => v === !m[1]); };
        if (!is('on', on) || !is('b', bb)) continue;
        const el = /__a$/.test(x.sel) ? 'a' : /__bar$/.test(x.sel) ? 'bar' : null;
        if (el) for (const [k, v] of Object.entries(x.raw)) if (/padding-block$/.test(k)) hooks.set(`${el} ${k}`, v);
      }
      const said = (k) => (/, ([\d.]+)rem\)$/.exec(hooks.get(k) || '') || [])[1];
      const got = now && [said('bar --ds-bar__a__padding-block'), said(now.component === 'Tip' ? 'a --ds-tip__root__padding-block' : 'bar --ds-bar__a-root__padding-block')];
      const want = now && now.layout && String(now.layout.padding.top / 16);
      if (now && want && got.some((g) => g !== want)) wrong.push(`${JSON.stringify({ on, b: bb })}: ${got} for ${want}`);
    }
    return { wrong, css, unsaid: selfCheck(p, rules, Object.assign((n, k) => Object.values(library).find((m) => (k ? (m.figma || {}).key === k : m.component === n)) || null, { library })) };
  };
  const swapSet = (to, n) => ({ when: { on: true }, set: { 'bar/a.component': to, ...(n && { 'bar/a.layout': row(n) }) } }), bSet = (n) => ({ when: { b: true }, set: { 'bar/a.layout': row(n) } });
  for (const [name, p] of Object.entries({
    'the same value on both axes': two(at('bar', 'Prim', 5), [swapSet('Tip', 9), bSet(9)]),
    'the second axis\'s value later': two(at('bar', 'Prim', 5), [swapSet('Tip', 9), bSet(7)]),
    'the swap later': two(at('bar', 'Prim', 5), [bSet(7), swapSet('Tip', 9)]),
    'a swap that sets no value of its own': two(at('bar', 'Prim', 5), [swapSet('Tip'), bSet(9)]),
    'the swap the other way': two(at('bar', 'Tip', 5), [swapSet('Prim', 9), bSet(9)]),
    'a swap swapped back by the second axis': two(at('bar', 'Prim', 5), [swapSet('Tip', 9), { when: { on: true, b: true }, set: { 'bar/a.component': 'Prim', 'bar/a.layout': row(7) } }]),
  })) { const got = readBack(p, lib(p)); ok(`a swapped part's padding is the design's at every combination, by hook: ${name}`, !got.wrong.length && !got.unsaid.length, `${got.wrong.join('; ')} ${JSON.stringify(got.unsaid.slice(0, 3))}\n${got.css}`); }
  // two variants adding different components at one part
  { const p = two(at('bar', 'Prim', 5), [{ when: { on: true }, add: { 'bar/a': at('bar', 'Tip', 9) } }, { when: { b: true }, add: { 'bar/a': at('bar', 'Prim', 7) } }], true), got = readBack(p, lib(p));
    ok('…and where two variants add different components there', !got.wrong.length && !got.unsaid.length, `${got.wrong.join('; ')} ${JSON.stringify(got.unsaid.slice(0, 3))}\n${got.css}`); }
  // a change of key alone, both keys the one component the library holds: no swap, the recorded one's hook throughout
  { const prim = one('Prim', 2, 'prim', 'k1'), p = two(at('bar', 'Prim', 5, 'k1'), [{ when: { on: true }, set: { 'bar/a.key': 'k2', 'bar/a.layout': row(9) } }]), byKey = Object.assign((n) => ({ Prim: prim, Bar: host(at('root', 'Prim', undefined, 'k1')) })[n] || null, { library: { Prim: prim, Page: p } });
    ok('a change of key alone, the same component there, is no swap', !Object.keys(Object.assign({}, ...rulesOf(p, byKey).rules.map((r) => r.parts))).some((k) => k.includes('::at=')), JSON.stringify(rulesOf(p, byKey).rules.map((r) => Object.keys(r.parts)))); }
  // the check itself: a rule that gives the holder's hook another value, by whichever key wrote it, is found
  { const p = two(at('bar', 'Prim', 5), [swapSet('Tip', 9), bSet(9)]), library = lib(p), mains = Object.assign((n) => library[n] || null, { library }), { rules } = rulesOf(p, mains);
    const spoilt = [...rules, { when: { on: true, b: true }, weight: 2, parts: { 'bar/a::edge': new Map([['padding', { v: 'unset', given: true }]]) } }];
    ok('the check finds a give-back that erases a hook the standing component\'s value is on', !selfCheck(p, rules, mains).length && selfCheck(p, spoilt, mains).some((o) => o.property === 'padding' && o.when.on && o.when.b), JSON.stringify(selfCheck(p, spoilt, mains))); }
}
// what a page passes where its host draws a placeholder drawing replaces it, under the page's own name (to-markup), so
// no rule of the host's reaches it: its size there is written though equal to the placeholder's, and per combination (a
// page's side navigation, its header, content and footer read back 240 and 293 wide where the design fills)
{ const slot = { contract: 1, component: 'Slot', figma: { key: 'k-slot' }, folder: 'slot', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 204, height: 40 } }, variants: [] };
  const menu = { contract: 1, component: 'Menu', figma: { key: 'k-menu' }, folder: 'menu', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' }, width: 240, height: 'hug' }, words: { kind: 'text', parent: 'root', content: 'Menu' } }, variants: [] };
  const side = { contract: 1, component: 'Side', figma: { key: 'k-side' }, folder: 'side', props: { slot: { type: 'instance', figma: 'slot', default: 'Slot', swaps: ['slot'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'column' }, width: 300, height: 'hug' }, slot: { kind: 'instance', parent: 'root', component: 'Slot', key: 'k-slot', width: 'fill', height: 20 } }, variants: [] };
  const page = { contract: 1, component: 'Page', folder: 'page', props: { fit: { type: 'enum', values: ['wide', 'snug'], default: 'wide' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, side: { kind: 'instance', parent: 'root', component: 'Side', key: 'k-side', with: { slot: 'Menu' }, withKeys: { slot: 'k-menu' } }, 'side/menu': { kind: 'instance', parent: 'side', component: 'Menu', key: 'k-menu', width: 'fill', height: 'hug' } },
    variants: [{ when: { fit: 'snug' }, set: { 'side/menu.width': 'hug' } }] };
  const css = toCss(page, 'page', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { slot, menu, side, page } });
  const widths = [...css.matchAll(/([^{}\n]*__menu) \{[^}]*?inline-size: ([^;]+);/g)].map((m) => [/snug/.test(m[1]), m[2]]);
  ok('content a page passes into its host takes the width the page states, though equal to the placeholder\'s, and each combination\'s own',
    JSON.stringify(widths) === '[[false,"auto"],[true,"fit-content"]]', css);
}
// a holder that swaps a placed icon for another library's (an item's icon passed as a string, drawn as to-markup's mark,
// data-icon) and colours it: the placed component's sheet reads its holder's hook on that mark, as no sheet of the icon's
// draws the mark and the forward to its root lands nowhere (atlassian page layout, a side navigation item's icon read black)
{ const { edgeDemandsOf } = await import('./to-code.mjs');
  const icon = { contract: 1, component: 'Icon', folder: 'icon', props: { size: { type: 'variant', values: ['s', 'm'], default: 's' } }, anatomy: { root: { kind: 'container', width: 16, height: 16 }, glyph: { kind: 'graphic', parent: 'root', width: 16, height: 16 } }, variants: [] };
  const item = { contract: 1, component: 'Item', folder: 'item', props: { icon: { type: 'instance', default: 'Icon', swaps: ['av'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, av: { kind: 'instance', parent: 'root', component: 'Icon', with: {}, width: 16, height: 16 } }, variants: [] };
  const out = { contract: 1, component: 'Out', folder: 'out', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mid: { kind: 'instance', parent: 'root', component: 'Item', with: { icon: 'Other/queues' } },
    'mid/av': { kind: 'instance', parent: 'mid', component: 'Other/queues', width: 16, height: 16 }, 'mid/av/vector': { kind: 'graphic', parent: 'mid/av', width: 12, height: 12, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/b' } }, variants: [] };
  const library = { Icon: icon, Item: item, Out: out }, naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const rows = edgeDemandsOf(out, library), css = toCss(out, 'out', { naming, library }), itemCss = toCss(item, 'item', { naming, library });
  const plain = toCss({ ...item, props: {} }, 'item', { naming, library });
  ok('a swapped placed icon\'s colour its holder sets is read on the mark the swap draws, with no fallback, and only where a swap draws one',
    rows.some((r) => JSON.stringify(r) === '["place","item","av","color"]') && /--ds-item__av__color: var\(--ds-out__mid-av__color, var\(--c-b\)\)/.test(css)
      && sheetRules(itemCss).some((r) => r.sel === ':where(.ds-item > .ds-item__av[data-icon])' && r.raw.color === 'var(--ds-item__av__color, revert-layer)') && !/data-icon\]\)/.test(plain), `${JSON.stringify(rows)}\n${css}\n${itemCss}`);
  // (only what a mark draws, its colour: the size rows the same holder sets there write no mark rule; the rule weighs
  // nothing and comes before every rule of the sheet, so a state rule on the part comes after it and a project's own
  // [data-icon] rule outweighs it)
  // (its own size unsaid, so no base rule of its own writes one there: the holder's size rows stand on the part alone)
  const hug = { ...item, anatomy: { ...item.anatomy, av: { kind: 'instance', parent: 'root', component: 'Icon', with: {} } } };
  const outSized = { ...out, anatomy: { ...out.anatomy, 'mid/av': { ...out.anatomy['mid/av'], width: 20, height: 20 } } }, libSized = { ...library, Item: hug, Out: outSized };
  const sizedCss = toCss(hug, 'item', { naming, library: libSized }), sized = edgeDemandsOf(outSized, libSized);
  const marks = sheetRules(sizedCss).filter((r) => /data-icon\]/.test(r.sel)), sheet = sheetRules(sizedCss);
  const stated = { ...item, props: { ...item.props, on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, variants: [{ when: { on: true }, set: { 'av.opacity': 0.5 } }] };
  const sr = sheetRules(toCss(stated, 'item', { naming, library: { ...library, Item: stated } })), mi = sr.findIndex((r) => /data-icon\]/.test(r.sel)), si = sr.findIndex((r) => /data-on/.test(r.sel) && /ds-item__av$/.test(r.sel));
  ok('a swapped mark reads its holder\'s colour alone, at no weight, before the part\'s own rules and its states\'',
    sized.some((r) => r[0] === 'place' && r[2] === 'av' && r[3] === 'inline-size') && marks.length === 1 && Object.keys(marks[0].raw).join() === 'color' && mi >= 0 && si > mi
      && sheet.findIndex((r) => r.sel === '.ds-item > .ds-item__av') > sheet.indexOf(marks[0]), `${JSON.stringify([sized, marks, mi, si])}\n${sizedCss}`);
  // (a held swap draws the held component's element, no data-icon: no rule of this one's writes its colour; a numbered
  // copy's hook is given by its own nth-child rule, never a mark rule)
  ok('a held swap is untouched by the mark rule', !sheet.some((r) => !/data-icon/.test(r.sel) && /ds-item__av$/.test(r.sel) && 'color' in r.raw), itemCss);
  const twin = { ...item, props: { icon: { type: 'instance', default: 'Icon', swaps: ['av', 'av_2'] } }, anatomy: { ...item.anatomy, av_2: { ...item.anatomy.av } } };
  const outTwin = { ...out, anatomy: { ...out.anatomy, 'mid/av_2': { ...out.anatomy['mid/av'] }, 'mid/av_2/vector': { ...out.anatomy['mid/av/vector'], parent: 'mid/av_2' } } };
  const libTwin = { ...library, Item: twin, Out: outTwin }, twinCss = toCss(twin, 'item', { naming, library: libTwin });
  ok('numbered copies write no mark rule', edgeDemandsOf(outTwin, libTwin).some((r) => r[2] === 'av_2' && r[3] === 'color') && !/data-icon\]/.test(twinCss), twinCss);
  // (a part no prop swaps whose component the library does not hold is drawn as a mark too, to-markup's data-icon: it is
  // this one's own drawing, a `part` row, its hook read on its own rule, never the place rows' mark rule)
  const loose = { ...item, props: {}, anatomy: { ...item.anatomy, av: { ...item.anatomy.av, component: 'Other/queues' } } };
  const outLoose = { ...out, anatomy: { ...out.anatomy, mid: { ...out.anatomy.mid, with: {} } } }, libLoose = { ...library, Item: loose, Out: outLoose };
  const looseCss = toCss(loose, 'item', { naming, library: libLoose });
  ok('an unheld placed instance no prop swaps reads its holder\'s colour on its own rule, as a part of this one\'s',
    JSON.stringify(edgeDemandsOf(outLoose, libLoose)) === '[["part","item","av","color"]]' && sheetRules(looseCss).some((r) => r.sel === '.ds-item > .ds-item__av' && r.raw.color === 'var(--ds-item__av__color, revert-layer)') && !/data-icon/.test(looseCss), `${JSON.stringify(edgeDemandsOf(outLoose, libLoose))}\n${looseCss}`);
  // (and, as a swapped mark's hook, taken back to initial on its own root at no weight: an Item nested in one its holder
  // colours takes none of it)
  ok('…and its hook is taken back to initial on the component\'s own root, at no weight', sheetRules(looseCss).some((r) => r.sel === ':where(.ds-item)' && r.raw['--ds-item__av__color'] === 'initial'), looseCss);
}
// a held drawing a swap draws by name (to-markup's mark, data-icon) keeps its own colour where its holder sets none, and
// takes its holder's where one is set: the hook's value is the glyph colour the holder's own contract draws under that
// instance (here the default drawing, no swap), so no carry of an override across a swap is relied on
{ const dot = { contract: 1, component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, shape: { kind: 'graphic', parent: 'root', width: 16, height: 16, background: 'C/e' } }, variants: [] };
  const item = { contract: 1, component: 'Item', folder: 'item', props: { icon: { type: 'instance', default: 'Dot', swaps: ['av'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, av: { kind: 'instance', parent: 'root', component: 'Dot', with: {}, width: 16, height: 16 } }, variants: [] };
  const out = { contract: 1, component: 'Out', folder: 'out', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mid: { kind: 'instance', parent: 'root', component: 'Item', with: {} },
    'mid/av': { kind: 'instance', parent: 'mid', component: 'Dot', width: 16, height: 16 }, 'mid/av/shape': { kind: 'graphic', parent: 'mid/av', width: 16, height: 16, background: 'C/b' } }, variants: [] };
  const library = { Dot: dot, Item: item, Out: out }, naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const r = sheetRules(toCss(item, 'item', { naming, library })).find((x) => /data-icon="Dot"/.test(x.sel));
  ok('a held drawing\'s own mark colour gives way to its holder\'s hook', !!r && r.raw.color === 'var(--ds-item__av__color, var(--c-e))', JSON.stringify(r));
}
// a hook inherits: an Item nested inside an Item its holder colours (a side navigation's children) would take the holder's
// mark colour. The sheet takes each hook a mark reads back to unset on its own root, at no weight, so a holder's rule on
// that instance outweighs it and an instance nested further in reads its own holder's or none
{ const icon = { contract: 1, component: 'Icon', folder: 'icon', props: { size: { type: 'variant', values: ['s', 'm'], default: 's' } }, anatomy: { root: { kind: 'container', width: 16, height: 16 }, glyph: { kind: 'graphic', parent: 'root', width: 16, height: 16 } }, variants: [] };
  const dot = { contract: 1, component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, shape: { kind: 'graphic', parent: 'root', width: 16, height: 16, background: 'C/e' } }, variants: [] };
  const item = { contract: 1, component: 'Item', folder: 'item', props: { icon: { type: 'instance', default: 'Icon', swaps: ['av'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, av: { kind: 'instance', parent: 'root', component: 'Icon', with: {}, width: 16, height: 16 } }, variants: [] };
  const out = { contract: 1, component: 'Out', folder: 'out', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mid: { kind: 'instance', parent: 'root', component: 'Item', with: { icon: 'Other/queues' } },
    'mid/av': { kind: 'instance', parent: 'mid', component: 'Other/queues', width: 16, height: 16 }, 'mid/av/vector': { kind: 'graphic', parent: 'mid/av', width: 12, height: 12, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/b' } }, variants: [] };
  const naming = { kind: 'class', prefix: 'ds-', part: '__' };
  const swapped = sheetRules(toCss(item, 'item', { naming, library: { Icon: icon, Item: item, Out: out } }));
  const heldItem = { ...item, props: { icon: { type: 'instance', default: 'Dot', swaps: ['av'] } }, anatomy: { ...item.anatomy, av: { ...item.anatomy.av, component: 'Dot' } } };
  const heldOut = { ...out, anatomy: { ...out.anatomy, mid: { ...out.anatomy.mid, with: {} }, 'mid/av': { ...out.anatomy['mid/av'], component: 'Dot' }, 'mid/av/shape': { kind: 'graphic', parent: 'mid/av', width: 16, height: 16, background: 'C/b' } } };
  delete heldOut.anatomy['mid/av/vector'];
  const held = sheetRules(toCss(heldItem, 'item', { naming, library: { Dot: dot, Item: heldItem, Out: heldOut } }));
  const plain = sheetRules(toCss({ ...item, props: {} }, 'item', { naming, library: { Icon: icon, Item: { ...item, props: {} } } }));
  ok('a mark\'s colour hook is taken back to unset on the component\'s own root, at no weight: an instance nested in one its holder colours takes none of it',
    swapped.some((x) => x.sel === ':where(.ds-item)' && x.raw['--ds-item__av__color'] === 'initial') && held.some((x) => x.sel === ':where(.ds-item)' && x.raw['--ds-item__av__color'] === 'initial')
      && !plain.some((x) => x.sel === ':where(.ds-item)'), JSON.stringify([swapped, held, plain]));
}
// code-standard rule 5 (S2 F31): an override inside a placed component is set through that component's hooks, custom
// properties on the instance's own element under this one's conditions, and the placed component's own sheet reads each
// at its part, `var(<hook>, <its own value>)`; no selector of this sheet goes past the instance. A padding is two hooks
// (block, inline), as the part reads it; one the instance takes away is empty (drawn as unset), one back to the placed
// component's own `initial`; a hook a part draws nothing for itself falls back to revert-layer, as no declaration
{ const tag = { contract: 1, component: 'Tag', folder: 'tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, text: { kind: 'text', parent: 'root', color: 'C/strong', typography: 'Label/sm' }, box: { kind: 'container', parent: 'root', background: 'C/box', layout: { direction: 'row', padding: { top: 1, end: 2, bottom: 3, start: 4 } } } }, variants: [] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: { loud: { type: 'boolean', default: false, axis: true, figma: 'Loud' } }, anatomy: { root: { kind: 'container' }, tag: { kind: 'instance', parent: 'root', component: 'Tag', with: {} },
    'tag/text': { kind: 'text', parent: 'tag', color: 'C/danger', typography: 'Label/sm', opacity: 0.5 }, 'tag/box': { kind: 'container', parent: 'tag', layout: { direction: 'row', padding: { top: 8, end: 8, bottom: 8, start: 8 } } } }, variants: [{ when: { loud: true }, set: { 'tag/text.color': 'C/strong' } }] };
  const library = { Tag: tag, Card: card }, naming = { kind: 'element', prefix: 'ds-' };
  const mine = toCss(card, 'card', { naming, library }), theirs = toCss(tag, 'tag', { naming, library });
  const own = sheetRules(mine).filter((r) => !r.hook), raw = (css, sel) => Object.assign({}, ...sheetRules(css).filter((r) => !r.hook && r.sel === sel).map((r) => r.raw));
  ok('no rule of a placing component\'s sheet goes past a placed instance: every one stops at its element',
    own.length > 0 && own.every((r) => !/\[data-part="tag"\][^,]* > /.test(r.sel)), mine);
  const at = raw(mine, 'ds-card > [data-part="tag"]');
  ok('…it sets the placed component\'s hooks on the instance, each giving way to its own forward: a colour, a padding as block and inline, a background taken away',
    /^var\(--ds-card__tag-text__color, var\(--c-danger\)\)$/.test(at['--ds-tag__text__color']) && /, 0\.5\)$/.test(at['--ds-tag__text__opacity'])
    && /, 0\.5rem\)$/.test(at['--ds-tag__box__padding-block']) && /, 0\.5rem\)$/.test(at['--ds-tag__box__padding-inline']) && /^var\(--[\w-]+,\)$/.test(at['--ds-tag__box__background']), JSON.stringify(at));
  const text = raw(theirs, 'ds-tag > [data-part="text"]'), box = raw(theirs, 'ds-tag > [data-part="box"]');
  ok('…and the placed component\'s own sheet reads each at its part, its own value the fallback, or revert-layer where it draws none',
    text.color === 'var(--ds-tag__text__color, var(--c-strong))' && box.background === 'var(--ds-tag__box__background, var(--c-box))'
    && box['padding-block'] === 'var(--ds-tag__box__padding-block, 0.0625rem 0.1875rem)' && box['padding-inline'] === 'var(--ds-tag__box__padding-inline, 0.25rem 0.125rem)'
    && sheetRules(theirs).some((r) => r.sel === 'ds-tag > [data-part="text"]' && r.raw.opacity === 'var(--ds-tag__text__opacity, revert-layer)'), theirs);
  ok('…a component no one places reads no hook', !/__/.test(toCss(tag, 'tag', { naming, library: { Tag: tag } }).replace(/\/\*[\s\S]*?\*\//g, '')));
  ok('…the rules still rebuild every combination', selfCheck(openForeign(card, library), undefined, heldOf(library)).length === 0);
  // (a hook as the part draws it: rules.mjs throughHooks, the reader's one way through, external.mjs hooksThrough)
  const vals = { '--a__b__color': 'var(--c-x)', '--m__h-a-b__color': 'var(--c-y)', '--e__b__color': '', '--i__b__color': 'initial', '--f__b__color': 'var(--m__h-a-b__color, var(--c-z))', '--g__b__color': 'var(--nope__h-a-b__color, var(--c-z))' };
  const through = (v) => throughHooks(v, (k) => vals[k] ?? null);
  ok('throughHooks: a set hook its value, a forward taken first, an empty one unset, `initial` or unset the fallback, revert-layer none',
    through('var(--a__b__color, var(--c-own))') === 'var(--c-x)' && through('var(--f__b__color, var(--c-own))') === 'var(--c-y)' && through('var(--g__b__color, var(--c-own))') === 'var(--c-z)'
    && through('var(--e__b__color, var(--c-own))') === 'unset' && through('var(--i__b__color, var(--c-own))') === 'var(--c-own)' && through('var(--zz__b__color, var(--c-own))') === 'var(--c-own)'
    && through('var(--zz__b__color)') === 'unset' && through('var(--zz__b__color, revert-layer)') === null && through('var(--c-own)') === 'var(--c-own)');
  // (and where it was written: the rule that gave the value, past a middle's forward that only passes it on)
  const set = { '--a__b__color': { value: 'var(--m__f__color)', from: 'middle' }, '--m__f__color': { value: 'var(--o__f__color, var(--c-x))', from: 'outer' }, '--i__b__color': { value: 'initial', from: 'x' } };
  const from = (v) => hookFrom(v, (k) => set[k] ?? null);
  ok('hookFrom: the rule that gave a hook\'s value, past a forward that passes it on; none where the part draws its own',
    from('var(--a__b__color, red)') === 'outer' && from('var(--i__b__color, red)') === null && from('var(--zz__b__color, red)') === null && from('var(--c-own)') === null); }
// (S2 F45) a placeholder drawing a placed component's swap takes (a Slot) is drawn as that component's own mark (to-markup
// swapOf, data-icon), never as the drawing's element: no sheet of the drawing's reads a hook there. So an override a
// placer sets on it (a page's dashed stroke on a banner's slot) is that component's own part's hook, read by its own
// sheet at the mark, never the drawing's root hook, which nothing reads (2026-12-12: a page's slot border read back none)
{ const slot = { contract: 1, component: 'Slot', folder: 'slot', props: {}, anatomy: { root: { kind: 'container', width: 204, height: 40 } }, variants: [] };
  const banner = { contract: 1, component: 'Banner', folder: 'banner', props: { slot: { type: 'instance', swaps: ['slot'], figma: 'slot' } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, slot: { kind: 'instance', parent: 'root', component: 'Slot', width: 'fill', height: 20 } }, variants: [] };
  const page = { contract: 1, component: 'Page', folder: 'page', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, banner: { kind: 'instance', parent: 'root', component: 'Banner', with: { slot: 'Slot' } },
    'banner/slot': { kind: 'instance', parent: 'banner', component: 'Slot', width: 'fill', height: 20, border: { color: 'C/edge', dash: [1, 2], width: 1 } } }, variants: [] };
  const library = { Slot: slot, Banner: banner, Page: page }, naming = { kind: 'element', prefix: 'ds-' };
  const pageCss = toCss(page, 'page', { naming, library }), bannerCss = toCss(banner, 'banner', { naming, library });
  const at = Object.assign({}, ...sheetRules(pageCss).filter((r) => !r.hook && r.sel === 'ds-page > [data-part="banner"]').map((r) => r.raw));
  const reads = sheetRules(bannerCss).filter((r) => /\[data-part="slot"\]$/.test(r.sel)).map((r) => r.raw);
  ok('an override on a swapped placeholder drawing is set as the placing component\'s own part\'s hook, which its sheet reads at the mark; never the drawing\'s root hook',
    /var\(--c-edge\)/.test(at['--ds-banner__slot__outline'] || '') && reads.some((x) => /^var\(--ds-banner__slot__outline, /.test(x.outline || ''))
    && !/--ds-slot__root__/.test(pageCss + bannerCss), JSON.stringify([at, reads])); }
// a part reached through a placing a variant changes (placingAt): the override set through the hook of the component that
// combination places, never refused, and never on a box the variant detaches (a menu item's chevron swapped up when
// open, a select's chevron inside a base the read-only state detaches: their colour lost, S2 M2)
{ const dot = { contract: 1, component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', background: 'C/a', width: 4, height: 4 } }, variants: [] };
  const box = { contract: 1, component: 'Box', folder: 'box', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', with: {} } }, variants: [] };
  const library = { Dot: dot, Up: { ...dot, component: 'Up', folder: 'up' }, Box: box }, naming = { kind: 'element', prefix: 'ds-' }, mains = (x) => library[x] || null;
  const on = { type: 'boolean', default: false, axis: true, figma: 'On' };
  const item = { contract: 1, component: 'Item', folder: 'item', props: { on }, anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', with: {} }, 'dot/mark': { kind: 'graphic', parent: 'dot', background: 'C/b', width: 4, height: 4 } }, variants: [{ when: { on: true }, set: { 'dot.component': 'Up', 'dot/mark.background': 'C/c' } }] };
  const field = { contract: 1, component: 'Field', folder: 'field', props: { on }, anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Box', with: {} }, 'box/dot': { kind: 'instance', parent: 'box', component: 'Dot', with: {} }, 'box/dot/mark': { kind: 'graphic', parent: 'box/dot', background: 'C/b', width: 4, height: 4 } }, variants: [{ when: { on: true }, set: { 'box.kind': 'container', 'box/dot/mark.background': 'C/c' } }] };
  const hooks = (x) => Object.assign({}, ...sheetRules(toCss(x, x.folder, { naming, library })).filter((r) => !r.hook && /\[on\]/.test(r.sel)).map((r) => r.raw));
  const i = hooks(item), f = hooks(field), itemCss = toCss(item, 'item', { naming, library });
  ok('an override inside a drawing a variant swaps is set through the swapped-in component\'s hook, never refused', i['--ds-up__mark__background'] === 'var(--ds-item__dot-mark__background, var(--c-c))' && !/Not written/.test(itemCss), JSON.stringify(i));
  ok('…and one inside a drawing whose holder a variant detaches, on the drawing\'s own element, never through the detached box\'s hook, its forward the one a placer of the holder sets by the records', f['--ds-dot__mark__background'] === 'var(--ds-field__box-dot-mark__background, var(--c-c))' && !/c-c/.test(f['--ds-box__dot-mark__background'] || ''), JSON.stringify(f));
  ok('…both read back as drawn', [item, field].every((x) => selfCheck(x, rulesOf(x, mains).rules, mains).length === 0));
  // (the recorded component's hook there goes back to no value, so a drawing of it inside the swapped-in one keeps its
  // own colour, never an empty one inherited; and the swapped-in drawing's geometry is its own, its mask never emptied
  // by a record stating no paths: a checkbox's check drawn as a solid box, review)
  ok('…the recorded component\'s hook there unset to no value, never emptied', i['--ds-dot__mark__background'] === 'var(--ds-item__dot-mark__background)', JSON.stringify(i));
  const paths = [{ windingRule: 'NONZERO', data: 'M 0 0 L 4 0 L 4 4 Z' }];
  const scaled = (x) => ({ contract: 1, component: x, folder: x.toLowerCase(), props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, mark: { kind: 'graphic', parent: 'root', background: 'C/a', width: 12, height: 8, constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 2, y: 4 }, paths } }, variants: [] });
  const sized = { ...item, anatomy: { ...item.anatomy, dot: { ...item.anatomy.dot, width: 12, height: 12 }, 'dot/mark': { kind: 'graphic', parent: 'dot', background: 'C/b', width: 9, height: 6 } }, variants: [{ when: { on: true }, set: { 'dot.component': 'Up' } }] };
  const pc = toCss(sized, 'item', { naming, library: { Dot: scaled('Dot'), Up: scaled('Up') } });
  ok('…and the drawing placed there keeps its own geometry: its mask never emptied', !/__mask: var\(--[\w-]+,\)/.test(pc) && /--ds-up__mark__background: var\(--ds-item__dot-mark__background, var\(--c-b\)\)/.test(pc), pc);
  // (a pointer state that takes the part away where that placing stands is hidden through the same hooks, review)
  const state = { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' };
  const hovered = { ...item, props: { on, state }, variants: [...item.variants, { when: { on: true, state: 'hover' }, remove: ['dot/mark'] }] };
  const h = Object.assign({}, ...sheetRules(toCss(hovered, 'item', { naming, library })).filter((r) => !r.hook && /\[on\].*:hover/.test(r.sel)).map((r) => r.raw));
  ok('…and a pointer state that takes the part away there hides it through the swapped-in component\'s hook', h['--ds-up__mark__display'] === 'var(--ds-item__dot-mark__display, none)', JSON.stringify(h)); }
// two deep: the outer sets the middle component's forward for the one instance it means, and the middle sets the inner
// hook on that instance from it, `var(<its forward>, <its own value>)` where it overrides there too, so the outer's
// override stands as its crossing rule did (figma-fact:override-back-kept, below) and reaches no other instance of the
// inner component the middle places (review, 2026-12-11: a hook set on the outer instance reached the middle's every one)
{ const dot = { contract: 1, component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', background: 'C/a', width: 4, height: 4 } }, variants: [] };
  const row = { contract: 1, component: 'Row', folder: 'row', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', with: {} }, end: { kind: 'instance', parent: 'root', component: 'Dot', with: {} }, 'dot/mark': { kind: 'graphic', parent: 'dot', background: 'C/b', width: 4, height: 4 } }, variants: [] };
  const bar = { contract: 1, component: 'Bar', folder: 'bar', props: {}, anatomy: { root: { kind: 'container' }, row: { kind: 'instance', parent: 'root', component: 'Row', with: {} }, 'row/dot': { kind: 'instance', parent: 'row', component: 'Dot', with: {} }, 'row/dot/mark': { kind: 'graphic', parent: 'row/dot', background: 'C/c', width: 4, height: 4 }, 'row/end': { kind: 'instance', parent: 'row', component: 'Dot', with: {} } }, variants: [] };
  const library = { Dot: dot, Row: row, Bar: bar }, naming = { kind: 'element', prefix: 'ds-' };
  const at = (css, sel) => Object.assign({}, ...sheetRules(css).filter((x) => !x.hook && x.sel === sel).map((x) => x.raw));
  const rowCss = toCss(row, 'row', { naming, library }), barCss = toCss(bar, 'bar', { naming, library });
  const r = at(rowCss, 'ds-row > [data-part="dot"]'), b = at(barCss, 'ds-bar > [data-part="row"]'), end = at(rowCss, 'ds-row > [data-part="end"]');
  ok('two deep, the outer sets the middle component\'s forward alone, and the middle sets the inner hook from it on that one instance, its own value the fallback',
    r['--ds-dot__mark__background'] === 'var(--ds-row__dot-mark__background, var(--c-b))' && /^var\(--ds-bar__row-dot-mark__background, var\(--c-c\)\)$/.test(b['--ds-row__dot-mark__background'])
    && !('--ds-dot__mark__background' in b) && !('--ds-dot__mark__background' in end), JSON.stringify([r, b, end]));
  // (as the part draws it, its element's levels nearest first: the dot's, then the row's)
  const near = (k) => r[k] ?? b[k] ?? null;
  ok('…read as the part draws it: the outer\'s value', throughHooks('var(--ds-dot__mark__background, var(--c-a))', near) === 'var(--c-c)'); }
// an override two placed components deep is the innermost one's part, named level by level; a graphic directly under a
// placed component is its part too (a slider's stop dot, a track's line)
{
  const dot = { contract: 1, component: 'Dot', props: {}, anatomy: { root: { kind: 'container' }, mark: { kind: 'graphic', parent: 'root', background: 'C/soft', width: 4, height: 4 } }, variants: [] };
  const row = { contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', with: {} }, line: { kind: 'graphic', parent: 'root', background: 'C/soft', width: 10, height: 2 } }, variants: [] };
  const bar = { contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, row: { kind: 'instance', parent: 'root', component: 'Row', with: {} },
    'row/dot': { kind: 'instance', parent: 'row', component: 'Dot', with: {} }, 'row/dot/mark': { kind: 'graphic', parent: 'row/dot', background: 'C/strong', width: 4, height: 4 },
    'row/line': { kind: 'graphic', parent: 'row', background: 'C/strong', width: 10, height: 2 } }, variants: [] };
  const mains = (x) => ({ Dot: dot, Row: row })[x] || null;
  const sheet = toCss(bar, 'bar', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an override two placed components deep is written on the innermost one\'s part, level by level',
    has(sheet, /\.ds-bar > .ds-bar__row > \.ds-row__dot-mark$/, { 'background': 'var(--c-strong)' }));
  // the middle component's own override is the base two deep: set back to the inner's value, it is written (figma-fact:override-back-kept)
  const row2 = { ...row, anatomy: { ...row.anatomy, 'dot/mark': { kind: 'graphic', parent: 'dot', background: 'C/strong', width: 4, height: 4 } } };
  const bar2 = { ...bar, anatomy: { ...bar.anatomy, 'row/dot/mark': { ...bar.anatomy['row/dot/mark'], background: 'C/soft' } } };
  const sheet2 = toCss(bar2, 'bar', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (x) => ({ Dot: dot, Row: row2 })[x] || null });
  ok('two deep, what the middle component draws there is the base: set back to the inner\'s value, it is written',
    has(sheet2, /\.ds-bar > .ds-bar__row > \.ds-row__dot-mark$/, { 'background': 'var(--c-soft)' }));
  // where a layer sits inside a placed component is the component's: a record that leaves its place out never unsets it
  const pin = { contract: 1, component: 'Pin', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 }, mark: { kind: 'graphic', parent: 'root', background: 'C/soft', width: 8, height: 10, constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 4, y: 3 } } }, variants: [] };
  const note = { contract: 1, component: 'Note', props: {}, anatomy: { root: { kind: 'container' }, pin: { kind: 'instance', parent: 'root', component: 'Pin', with: {} },
    'pin/mark': { kind: 'graphic', parent: 'pin', background: 'C/strong', width: 8, height: 10, constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [] };
  const ns = toCss(note, 'note', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (x) => (x === 'Pin' ? pin : null) });
  const markRule = ruleAt(ns, /\.ds-pin__mark$/);
  ok('a layer\'s place inside a placed component is never unset by a record that leaves it out', markRule.background === 'var(--c-strong)' && !Object.keys(markRule).some((k) => /^(position|inset)/.test(k)));
  ok('a graphic directly under a placed component takes its override', has(sheet, /\.ds-bar > \.ds-bar__row > \.ds-row__line$/, { 'background': 'var(--c-strong)' }));
  // a layer scaled inside a placed component whose root hugs (a list item's overlay, 0,0 and as big as the item): the host
  // restating it at its drawn size is that share, the component's own, never a length that pins it (a dialog's list items
  // each 312 by 57, written 19.5rem, read back as no scale at all)
  const item = { contract: 1, component: 'Item', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 }, width: 'hug', height: 'hug' },
    overlay: { kind: 'graphic', parent: 'root', background: 'C/soft', width: 360, height: 88, position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [] };
  const list = { contract: 1, component: 'List', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 } }, item: { kind: 'instance', parent: 'root', component: 'Item', with: {}, width: 'fill', height: 'hug' },
    'item/overlay': { kind: 'graphic', parent: 'item', background: 'C/soft', width: 312, height: 56, position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [] };
  const ls = toCss(list, 'list', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (x) => (x === 'Item' ? item : null) }), over = ruleAt(ls, /\.ds-item__overlay$/) || {};
  // covers to-code: constraint-scale
  ok('a layer scaled inside a placed component, restated at its drawn size, is its share there: no length written over it', !/19\.5rem|3\.5625rem/.test(ls) && !/^[\d.]+rem$/.test(over['inline-size'] || ''), ls);
}
// an override set on a placed instance itself (a fill on a library's toggle item, per state) is written on the instance,
// against its component's root at its props; where a variant drops it, the component's own value there; a nested
// instance's own override likewise, through its holder
{
  const knob = { contract: 1, component: 'Knob', props: { state: { type: 'enum', values: ['enabled', 'read-only'], default: 'enabled', figmaValues: ['Enabled', 'Read-only'], figma: 'State' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start' }, background: 'C/soft', width: 48 } }, variants: [{ when: { state: 'read-only' }, set: { 'root.background': null } }] };
  const sw = { contract: 1, component: 'Switch', props: { on: { type: 'boolean', default: true, axis: true, figma: 'On' }, state: { type: 'enum', values: ['enabled', 'read-only'], default: 'enabled', figmaValues: ['Enabled', 'Read-only'], figma: 'State' } },
    anatomy: { root: { kind: 'container' }, knob: { kind: 'instance', parent: 'root', component: 'Knob', with: { State: 'Enabled' }, width: 48, background: 'C/success', layout: { direction: 'row', gap: 0, align: 'end', crossAlign: 'start' } } },
    variants: [{ when: { on: false }, set: { 'knob.background': 'C/off', 'knob.layout': null } }, { when: { state: 'read-only' }, set: { 'knob.with': { State: 'Read-only' }, 'knob.background': null } }] };
  const mains = (x) => (x === 'Knob' ? knob : null);
  const sheet = toCss(sw, 'switch', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  // covers to-code: instance-overrides
  ok('an override on a placed instance itself is written on it: its fill and its layout, only what differs from its component',
    has(sheet, /\.ds-switch > \.ds-switch__knob$/, { 'justify-content': 'flex-end', background: 'var(--c-success)' }) && !sheetRules(sheet).some((r) => r.sel === '.ds-switch > .ds-switch__knob' && ('gap' in r.d || 'flex-direction' in r.d))
    && has(sheet, /data-on="false"[^{]*> \.ds-switch__knob$/, { 'background': 'var(--c-off)' }) && selfCheck(sw, rulesOf(sw, mains).rules, mains).length === 0);
  ok('where a variant drops the instance\'s override, the component\'s own value there (none: unset)', has(sheet, /read-only[^{]*> \.ds-switch__knob$/, { 'background': 'unset' }));
  // the padding an instance with no auto layout has bound on itself (derive's element-level `padding`, OWN), over a
  // component root that has none: written on the instance by its bound sides, never dropped as not its own
  {
    const glyph = { contract: 1, component: 'Glyph', props: {}, anatomy: { root: { kind: 'container', width: 16, height: 16 } }, variants: [] };
    const holder = { contract: 1, component: 'Holder', props: {}, anatomy: { root: { kind: 'container' }, glyph: { kind: 'instance', parent: 'root', component: 'Glyph', width: 12, height: 12, padding: { start: 'S/1', end: 'S/1' } } }, variants: [] };
    const hs = toCss(holder, 'holder', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (x) => (x === 'Glyph' ? glyph : null) });
    ok('a placed instance\'s own padding, with no auto layout, is written on it by its bound sides', has(hs, /\.ds-holder > \.ds-holder__glyph$/, { 'padding-inline': 'var(--s-1)' }) && !holds(hs, 'padding-block', /./), hs);
  }
  // one a variant adds (a small toggle's), where a further combination drops its override: the component's own value, never unset
  const small = { ...sw, props: { ...sw.props, small: { type: 'boolean', default: false, axis: true, figma: 'Small' } }, anatomy: { root: sw.anatomy.root },
    variants: [{ when: { small: true }, add: { knob: sw.anatomy.knob } }, { when: { small: true, on: false }, set: { 'knob.background': 'C/off', 'knob.layout': null } }] };
  const ss = toCss(small, 'switch', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an instance a variant adds, its override dropped further on, goes back to its component\'s own value, never unset',
    has(ss, /data-on="false"[^{]*> \.ds-switch__knob$/, { 'justify-content': 'flex-start' }) && !holds(ss, 'justify-content', /^unset/) && selfCheck(small, rulesOf(small, mains).rules, mains).length === 0);
  // the component's own value where no rule before sets the property otherwise is not written: its own sheet, its
  // pointer states included, holds there (an override only a variant makes leaves the defaults' rule without it)
  const late = { ...sw, anatomy: { root: sw.anatomy.root, knob: { kind: 'instance', parent: 'root', component: 'Knob', with: { State: 'Enabled' }, width: 48 } }, variants: [{ when: { on: false }, set: { 'knob.background': 'C/off' } }] };
  const lt = toCss(late, 'switch', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an override only a variant makes is written there alone: the defaults\' rule restates nothing, so the component\'s own states hold',
    !sets(lt, 'background', /\.ds-switch > \.ds-switch__knob$/) && has(lt, /data-on="false"[^{]*> \.ds-switch__knob$/, { 'background': 'var(--c-off)' }) && selfCheck(late, rulesOf(late, mains).rules, mains).length === 0);
  // (a guard, not a fix's case: the old sheet wrote no styling on an instance at all; this holds that the new path needs the library)
  ok('without the library, an instance is placed only', !sets(toCss(sw, 'switch', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), 'background'));
  const rail = { contract: 1, component: 'Rail', props: {}, anatomy: { root: { kind: 'container' }, knob: { kind: 'instance', parent: 'root', component: 'Knob', with: { State: 'Enabled' } } }, variants: [] };
  const slider = { contract: 1, component: 'Slider', props: {}, anatomy: { root: { kind: 'container' }, rail: { kind: 'instance', parent: 'root', component: 'Rail', with: {} }, 'rail/knob': { kind: 'instance', parent: 'rail', component: 'Knob', with: { State: 'Enabled' }, background: 'C/strong' } }, variants: [] };
  const m2 = (x) => ({ Knob: knob, Rail: rail })[x] || null;
  // (a guard against the first version of this fix, which held a nested instance to its holder's record's props)
  const other = { ...slider, anatomy: { ...slider.anatomy, 'rail/knob': { kind: 'instance', parent: 'rail', component: 'Knob', with: { State: 'Read-only' } } } };
  ok('a nested instance at other props, with no styling of its own, is left to its own sheet', !sets(toCss(other, 'slider', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: m2 }), 'background', /\.ds-rail__knob(-root)?$/));
  const quiet = { ...slider, anatomy: { ...slider.anatomy, 'rail/knob': { ...slider.anatomy['rail/knob'], with: { State: 'Read-only' } } }, props: { quiet: { type: 'boolean', default: false, axis: true, figma: 'Quiet' } }, variants: [{ when: { quiet: true }, set: { 'rail/knob.background': null } }] };
  const qs = toCss(quiet, 'slider', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: m2 });
  ok('a nested override a variant takes away, where neither the instance nor its component draws one there, is unset',
    has(qs, /data-quiet[^{]*> \.ds-rail__knob-root$/, { 'background': 'unset' }) && selfCheck(quiet, rulesOf(quiet, m2).rules, m2).length === 0);
  // covers to-code: nested-instance instance-overrides
  ok('a nested instance\'s own override is written through its holder', has(toCss(slider, 'slider', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: m2 }), /\.ds-slider > \.ds-slider__rail > \.ds-rail__knob-root$/, { 'background': 'var(--c-strong)' })); // (Rail's forward for its knob's root: S2 F31)
}
// a placed component is reached as its own sheet draws it: one whose name says button but which places a Button is a
// box, no host wrapping a <button>, though its holder's record keeps none of its insides (a library's code snippet ghost button)
{
  const EL = { kind: 'element', prefix: 'ds-' };
  const ghost = { contract: 1, component: 'Ghost button', props: {}, anatomy: { root: { kind: 'container' }, button: { kind: 'instance', parent: 'root', component: 'Button', with: {} } }, variants: [] };
  const holder = { contract: 1, component: 'Snippet', props: { copy: { type: 'boolean', default: true, axis: true, figma: 'Copy' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start' } }, spacer: { kind: 'container', parent: 'root', order: 0, width: 8 }, ghost: { kind: 'instance', parent: 'root', component: 'Ghost button', with: {}, order: 1 } },
    variants: [{ when: { copy: false }, set: { 'ghost.order': 0, 'spacer.order': 1 } }] };
  const own = toCss(ghost, 'ghost-button', { naming: EL }), held = toCss(holder, 'snippet', { naming: EL, mains: (x) => (x === 'Ghost button' ? ghost : null) });
  ok('a placed component is reached through its control only where its own sheet makes its host draw no box',
    !holds(own, 'display', 'contents') && has(held, /\[data-part="ghost"\]$/, { 'order': '1' }) && !sheetRules(held).some((r) => /\[data-part="ghost"\] > button/.test(r.sel)));
}
// a state chosen by a placed control (a tile's Selected sets its pick's props) reaches that control as the part rules
// do: through its <button> only where the library holds it, never through one a mark of a component it does not hold
// lacks
{
  const EL = { kind: 'element', prefix: 'ds-' };
  const tile = { contract: 1, component: 'Tile', props: { selected: { type: 'boolean', default: false, axis: true, figma: 'Selected' } },
    anatomy: { root: { kind: 'container', background: 'C/off' }, pick: { kind: 'instance', parent: 'root', component: 'Pick button', with: { On: false }, order: 0 } },
    variants: [{ when: { selected: true }, set: { 'pick.with': { On: true }, 'root.background': 'C/on' } }] };
  under(tile, { checkedAxis: 'Selected' });
  const pick = under({ contract: 1, component: 'Pick button', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, { elements: { 'Pick button': 'button' } });
  const foreign = toCss(tile, 'tile', { naming: EL, mains: () => null }), held = toCss(tile, 'tile', { naming: EL, mains: (x) => (x === 'Pick button' ? pick : null), library: { 'Pick button': pick } });
  ok('a state a placed control chooses reaches it as its part rules do: through its button only where the library holds it',
    sheetRules(foreign).some((r) => /:has\(> \[data-part="pick"\]:checked\)/.test(r.sel)) && !sheetRules(foreign).some((r) => /\[data-part="pick"\] > button/.test(r.sel)) && sheetRules(held).some((r) => /:has\(> \[data-part="pick"\] > button:checked\)/.test(r.sel)));
  // with no library given, the sheet holds no placed component, as the markup draws each as a mark then
  // a holder's flex-item values on a placed control's host, which draws no box (display: contents), reach its button
  // by inheritance, at no weight so the button's own size stands (a select's chevron button, else at order 0)
  const own = sheetRules(toCss(pick, 'pick-button', { naming: EL })).find((r) => /^:where\(ds-pick-button:not\(\[hidden\]\) > button\)$/.test(r.sel));
  ok('a host that draws no box passes its holder\'s flow place, size and limits, grid cell, offsets and margin to its control, at no weight',
    !!own && ['order', 'flex', 'align-self', 'justify-self', 'z-index', 'inline-size', 'block-size', 'min-inline-size', 'max-inline-size', 'min-block-size', 'max-block-size', 'grid-row', 'grid-column', 'position', 'inset', 'translate', 'margin'].every((q) => own.d[q] === 'inherit'));
  ok('with no library given, no placed control is reached through a button', !sheetRules(toCss(tile, 'tile', { naming: EL })).some((r) => /> button/.test(r.sel)));
  // a root that hugs behind that host: the hug is the host's at no weight, so the size a holder sets on the host reaches
  // the button by inheritance (a date picker's chevron button, 24 wide on hover, read back hugging: its own fit-content
  // outweighed the inherited 24, 2026-12-20); markup with no holder still hugs, the host's fit-content inherited; with
  // class naming the control is the root and keeps it
  const hugger = under({ contract: 1, component: 'Hug button', props: {}, anatomy: { root: { kind: 'container', width: 'hug', layout: { direction: 'row', gap: 0 } }, label: { kind: 'text', parent: 'root', order: 0, text: 'Go' } }, variants: [] }, { elements: { 'Hug button': 'button' } });
  const hugEl = sheetRules(toCss(hugger, 'hug-button', { naming: EL })), hugClass = toCss(hugger, 'hug-button');
  ok('a root that hugs behind a host that draws no box hugs on the host, at no weight, so its holder\'s size reaches the control',
    hugEl.some((r) => r.sel === ':where(ds-hug-button:not([hidden]))' && r.d['inline-size'] === 'fit-content')
    && !hugEl.some((r) => /> button$/.test(r.sel) && !/^:where/.test(r.sel) && 'inline-size' in r.d)
    && hugEl.some((r) => /^:where\(ds-hug-button:not\(\[hidden\]\) > button\)$/.test(r.sel) && r.d['inline-size'] === 'inherit')
    && has(hugClass, /^\.hug-button$/, { 'inline-size': 'fit-content' }), hugEl);
}
// a part scaled with a parent that is stretched between its own parent's edges takes its share of that parent's size, the
// grandparent's less both offsets (a library's skeleton shimmer, scaled inside a fill stretched over the box)
{
  const sk = { contract: 1, component: 'Skel', props: {}, anatomy: { root: { kind: 'container', width: 160, height: 16, overflow: 'hidden' },
    fill: { kind: 'container', parent: 'root', background: 'C/soft', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' } },
    'fill/shine': { kind: 'graphic', parent: 'fill', background: 'C/strong', width: 160, height: 16, position: 'absolute', absolute: { x: -160, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [] };
  const css = toCss(sk, 'skel', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const shine = declaredAt(css, /__shine$/);
  // covers to-code: constraint-scale
  ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): a part scaled in a stretched parent is a share of that parent\'s size: the grandparent\'s less both offsets',
    shine['inset-inline-start'] === '-100%' && shine['inline-size'] === '100%' && shine['inset-block-start'] === '0%' && shine['block-size'] === '100%' && !/is no number/.test(css));
}
// a part scaled in a parent that hugs: a share of the size a part placed by both its edges gives that parent, else of
// the size its auto layout's padding and parts in the flow give it
{
  const hug = (dot) => ({ contract: 1, component: 'Hug', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, align: 'center', crossAlign: 'center', padding: { top: 11, end: 11, bottom: 11, start: 11 } }, width: 'hug', height: 'hug' },
    box: { kind: 'graphic', parent: 'root', width: 18, height: 18, order: 0 },
    ...(dot && { dot: { kind: 'graphic', parent: 'root', width: 24, height: 24, position: 'absolute', absolute: { x: 8, y: 8, end: 8, bottom: 8 }, constraints: { horizontal: 'center', vertical: 'center' }, order: 1 } }),
    ripple: { kind: 'graphic', parent: 'root', background: 'C/strong', width: 50, height: 35, position: 'absolute', absolute: { x: -10, y: 5 }, constraints: { horizontal: 'scale', vertical: 'scale' }, order: 2 } }, variants: [] });
  const rule = (c) => { const css = toCss(c, 'hug', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }); return [ruleAt(css, /\.ds-hug__ripple$/), css]; };
  const [a, ca] = rule(hug(true)), [b, cb] = rule(hug(false));
  ok('a part scaled in a parent that hugs is a share of the size a part placed by both edges, or its padding and parts in the flow, give it',
    [a, b].every((r) => r['inset-inline-start'] === '-25%' && r['inline-size'] === '125%' && r['inset-block-start'] === '12.5%' && r['block-size'] === '87.5%') && ![ca, cb].some((c) => /is no number/.test(c)));
  const wrapped = hug(false); wrapped.anatomy.root.layout.wrap = true;
  const [w] = rule(wrapped);
  ok('…never in one that wraps, whose lines, not one, set its size', w['block-size'] !== '87.5%' && w['inset-block-start'] !== '12.5%', w);
}
// a part scaled in a parent that fills, which states no number: a share of the size its own far edges give (derive.cjs
// writes them there: a tab's ripple 56 by 120 at 18.66, -36 in a 56 by 48 state layer), never its static place unread
{
  const tab = { contract: 1, component: 'Tab', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0 }, width: 'hug', height: 48 },
    layer: { kind: 'container', parent: 'root', layout: { direction: 'column', gap: 0 }, width: 'fill', height: 'fill', order: 0 },
    'layer/ripple': { kind: 'graphic', parent: 'layer', background: 'C/strong', width: 56, height: 120, position: 'absolute', absolute: { x: 18.664063, y: -36, end: -18.664063, bottom: -36 }, constraints: { horizontal: 'scale', vertical: 'scale' }, order: 0 } }, variants: [] };
  const css = toCss(tab, 'tab', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), r = ruleAt(css, /\.ds-tab__ripple$/);
  // covers to-code: constraint-scale
  ok('a part scaled in a parent that fills is a share of the size its own far edges give it',
    r['inset-inline-start'] === '33.328684%' && r['inline-size'] === '100%' && r['inset-block-start'] === '-75%' && r['block-size'] === '250%' && !/is no number/.test(css), r);
}
// and a part centred in such a parent keeps its centre's distance from that parent's, as with a parent of a number's size
{
  const ct = { contract: 1, component: 'Ctr', props: {}, anatomy: { root: { kind: 'container', width: 160, height: 16 },
    fill: { kind: 'container', parent: 'root', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' } },
    'fill/dot': { kind: 'graphic', parent: 'fill', background: 'C/strong', width: 8, height: 8, position: 'absolute', absolute: { x: 12, y: 4 }, constraints: { horizontal: 'center', vertical: 'center' } } }, variants: [] };
  const rule = ruleAt(toCss(ct, 'ctr', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }), /\.ds-ctr__dot$/);
  // covers to-code: constraint-center
  ok('a part centred in a stretched parent keeps its centre\'s distance from that parent\'s middle rounded to whole px (its size the grandparent\'s less both offsets)',
    rule['inset-inline-start'] === 'calc(round(50%, 1px) - 4rem)' && rule['inset-block-start'] === 'round(50%, 1px)', rule);
}
// a part placed out of the flow in a parent whose stroke is a border (inside, in the layout): CSS places it inside that
// border, the padding box (CSS 2.2 §10.1), Figma from the frame's outer edge, so each inset takes its side's border off
// (report 90c0015b: a modal's header at 0, 0 sat 1px in; a part centred between uneven borders sat half their difference off)
{
  const bordered = (border, extra = {}) => ({ contract: 1, component: 'Brd', props: { open: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', width: 81, height: 40, border },
    head: { kind: 'container', parent: 'root', height: 8, position: 'absolute', absolute: { x: 0, y: 0, end: 0 }, constraints: { horizontal: 'stretch', vertical: 'min' } },
    foot: { kind: 'container', parent: 'root', height: 8, position: 'absolute', absolute: { x: 0, y: 32, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'max' } },
    dot: { kind: 'graphic', parent: 'root', background: 'C/strong', width: 10, height: 10, position: 'absolute', absolute: { x: 40, y: 15, end: 31, bottom: 15 }, constraints: { horizontal: 'center', vertical: 'center' } } }, variants: [], ...extra });
  const rules = (c) => { const css = toCss(c, 'brd', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }); return [Object.fromEntries(['head', 'foot', 'dot'].map((k) => [k, ruleAt(css, new RegExp(`\\.ds-brd__${k}$`))])), css]; };
  const uneven = { color: 'C/line', width: [1, 2, 1, 1], sides: { top: 1, end: 2, bottom: 1, start: 1 }, inLayout: true };
  const [u, cu] = rules(bordered(uneven));
  // covers to-code: constraint-stretch
  ok('a part pinned in a bordered parent takes each side\'s border off its inset: at the outer edge, it stands out over the border',
    u.head['inset-inline-start'] === '-0.0625rem' && u.head['inset-block-start'] === '-0.0625rem' && u.head['inset-inline-end'] === '-0.125rem'
    && u.foot['inset-block-end'] === '-0.0625rem' && !/not taken off/.test(cu), JSON.stringify(u));
  // covers to-code: constraint-center
  ok('…and a part centred between uneven borders keeps its centre off the outer box\'s rounded middle: the padding box\'s half and half both borders, less the near one',
    u.dot['inset-inline-start'] === 'calc(round(50% + 0.09375rem, 1px) + 0.1875rem)' && u.dot['inset-block-start'] === 'round(50%, 1px)'
    && centreInset(1, (v) => `${v}px`, 1, 2) === 'round(50% + 1.5px, 1px)' && centredInset(centreInset(1, (v) => `${v}px`, 1, 2)), JSON.stringify(u.dot));
  const [e] = rules(bordered({ color: 'C/line', width: 1, inLayout: true }));
  ok('…between even whole-px borders, the middle as without them (the same box), its edges still taken off',
    e.dot['inset-inline-start'] === 'calc(round(50%, 1px) + 0.25rem)' && e.head['inset-inline-start'] === '-0.0625rem', JSON.stringify(e));
  const [n, cn] = rules(bordered({ color: 'C/line', width: 1 }));
  ok('…a stroke not in the layout takes no room, and nothing is taken off', n.head['inset-inline-start'] === '0' && n.head['inset-inline-end'] === '0' && !/not taken off/.test(cn), JSON.stringify(n));
  const [t, ct] = rules(bordered({ color: 'C/line', width: 'Stroke/1', inLayout: true }));
  ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): …a border whose width is a token leaves the inset as Figma states it, said not taken off',
    t.head['inset-inline-start'] === '0' && /border on the inline axis is a token or not whole px: not taken off/.test(ct), JSON.stringify(t));
  // (a parent bordered in one state only: the part's insets follow it there, and the sheet rebuilds every combination)
  const some = bordered({ color: 'C/line', width: 1 }, { variants: [{ when: { open: true }, set: { 'root.border': { color: 'C/line', width: 1, inLayout: true } } }] });
  const css = toCss(some, 'brd', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('…a parent bordered in one state only moves its part\'s insets there alone, and the sheet rebuilds every combination',
    has(css, /data-open.*\.ds-brd__head$/, { 'inset-inline-start': '-0.0625rem', 'inset-inline-end': '-0.0625rem' }) && has(css, '.ds-brd > .ds-brd__head', { 'inset-inline-start': '0' }) && selfCheck(some).length === 0, css);
  // (report 511854bd: the insets are logical and the borders were physical, so right to left the inline-start inset took
  // the left border off while it measured from the right; the start and end borders are logical too, so each flips with
  // its inset: the Chrome case in test-from-code.mjs places them)
  // covers to-code: constraint-stretch
  ok('a border\'s start and end are written as the inline axis\'s, as the insets measured inside them are; top and bottom as they are',
    has(cu, /\.ds-brd$/, { 'border-inline-end': '2px solid var(--c-line)', 'border-inline-start': '1px solid var(--c-line)', 'border-top': '1px solid var(--c-line)', 'border-bottom': '1px solid var(--c-line)' }) && !/border-(left|right)\b/.test(cu), cu);
  // (report 6bf3810f: a gradient stroke declarations says unread draws no border, so takes no room, and nothing is taken
  // off a part's insets, scaled ones included; one it draws as border-image is a border, taken off)
  const grad = { type: 'GRADIENT_LINEAR', angle: 90, transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: 'rgb(255 0 0)' }, { position: 1, color: 'rgb(0 0 255)' }] };
  const [gr, cgr] = rules(bordered({ color: grad, width: 2, inLayout: true }, {}));
  const roundAnat = bordered({ color: grad, width: 2, inLayout: true }); roundAnat.anatomy.root.radius = 4;
  const [gu, cgu] = rules(roundAnat);
  const scaled = { kind: 'container', width: 20, height: 8, position: 'absolute', absolute: { x: 10, y: 0, end: 70, bottom: 32 }, constraints: { horizontal: 'scale', vertical: 'min' } };
  const scaleIn = (P) => decl(scaled, { box: { width: 100, height: 40, border: borderBox(P) } });
  // covers to-code: stroke-gradient
  ok('a gradient stroke the sheet draws as border-image is a border its parts are placed inside; one said unread (round corners) draws none and takes nothing off, a scaled part\'s share included',
    /border-image:/.test(cgr) && gr.head['inset-inline-start'] === '-0.125rem' && !/border-image:/.test(cgu) && gu.head['inset-inline-start'] === '0' && gu.head['inset-inline-end'] === '0' && gu.foot['inset-block-end'] === '0'
    && JSON.stringify(borderBox({ radius: 4, border: { color: grad, width: 2, inLayout: true } })) === JSON.stringify({ start: 0, end: 0, top: 0, bottom: 0 })
    && JSON.stringify(borderBox({ border: { color: 'GRADIENT_ANGULAR', width: 1, inLayout: true } })) === JSON.stringify({ start: 0, end: 0, top: 0, bottom: 0 })
    && borderBox({ border: { color: grad, width: 2, inLayout: true } }).start === 2
    // (a caller resolving a stop's name as declarations will, the editor's sketch by a token's value: one it leaves no colour draws no border)
    && borderBox({ border: { color: { ...grad, stops: [{ position: 0, color: 'C/gone' }, { position: 1, color: 'rgb(0 0 255)' }] }, width: 2, inLayout: true } }, { token: () => undefined }).start === 0
    && borderBox({ border: { color: { ...grad, stops: [{ position: 0, color: 'C/here' }, { position: 1, color: 'rgb(0 0 255)' }] }, width: 2, inLayout: true } }, { token: () => 'red' }).start === 2
    && scaleIn({ width: 100, radius: 4, border: { color: grad, width: 2, inLayout: true } })['inset-inline-start'] === '10%' && scaleIn({ width: 100, border: { color: grad, width: 2, inLayout: true } })['inset-inline-start'] !== '10%', JSON.stringify([gu, scaleIn({ width: 100, radius: 4, border: { color: grad, width: 2, inLayout: true } })]));
}
{
  // 2026-11-23: a colour style is the colour beside it, which the sheet already writes: nothing more, nothing unread
  const r = declarations({ kind: 'container', background: 'C/error', fillStyle: 'Sys/error' }, {}, { token: (n) => `var(--${n})`, textStyle: () => [] });
  // covers to-code: fill-style
  ok('a colour style writes its colour alone and is never said unread', r.decls.length === 1 && r.decls[0][1] === 'var(--C/error)' && !r.unread.length);
}
{
  // a placed component whose stroke or colour style the contract clears (`none`, rules.mjs CLEARED): its stroke's
  // channel written back to none, its component's shadow kept; a cleared colour style writes nothing
  const box = (align, shadow) => ({ contract: 1, component: 'Box', props: {}, anatomy: { root: { kind: 'container', width: 10, height: 10, fillStyle: 'Clear/Clear', border: { color: 'Line/strong', width: 1, align }, ...(shadow && { shadow }) } }, variants: [] });
  const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } } }, box: { kind: 'instance', parent: 'root', order: 0, component: 'Box', border: 'none', fillStyle: 'none' } }, variants: [] };
  const sheet = (align, shadow) => { const B = box(align, shadow), mains = (n) => (n === 'Box' ? B : null); return { css: toCss(card, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains }), ok: selfCheck(card, rulesOf(card, mains).rules, mains).length === 0 }; };
  const rule = (css) => ruleAt(css, '.ds-card > .ds-card__box');
  const inside = sheet('inside', 'Effect/sm'), outside = sheet('outside');
  // covers to-code: instance-cleared
  ok('a cleared stroke takes its channel back to none: an inside ring off the shadow, the component\'s effect kept; an outline unset',
    inside.ok && outside.ok && rule(inside.css)['box-shadow'] === 'var(--effect-sm)' && !('inset' in rule(inside.css))
    && rule(outside.css)['outline'] === 'unset' && ![...Object.values(rule(inside.css)), ...Object.values(rule(outside.css))].some((v) => /none|Clear/.test(v)));
}
{
  const c = { anatomy: { a: { kind: 'instance', border: 'none', fillStyle: 'none' }, b: { kind: 'instance', border: { color: 'x' } } }, variants: [{ set: { 'c.border': 'none' } }] };
  ok('a stroke cleared (`none`) paints nothing; a stroke paints', !paintsAny(c, 'a') && paintsAny(c, 'b') && !paintsAny(c, 'c'));
}
// the rest state rules out only the pointer states the component has: hovering one with no Hover value draws it at rest
{
  const c = { contract: 1, component: 'Pin', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'] } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const r = condition(c, namer('pin'), 'state', 'rest');
  ok('the rest state rules out only the component\'s own pointer states, never a hover it has no value for', /:not\(:is\(:focus-visible/.test(r) && !/:hover/.test(r), r);
}
// a part only focus draws stays shown while the box is also hovered: hidden by the base, shown by focus, never hidden at hover
{
  const c = { contract: 1, component: 'Pik', props: { state: { type: 'enum', values: ['rest', 'hover', 'focus'], default: 'rest', role: 'interaction', pointer: ['hover', 'focus'] } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } } }, variants: [{ when: { state: 'focus' }, add: { menu: { kind: 'container', parent: 'root', layout: { direction: 'column' } } } }] };
  const css = toCss(c, 'pik', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // covers to-code: state-focus hidden-layer
  ok('a part only focus draws is hidden by the base and shown at focus, never hidden at hover (CSS holds both at once)', has(css, /\.ds-pik > \.ds-pik__menu$/, { 'display': 'none' }) && has(css, /:focus-visible[^{]*> \.ds-pik__menu$/, { 'display': 'flex' }) && !sheetRules(css).some((r) => /:hover[^{]*> \.ds-pik__menu/.test(r.sel)), css);
  const odd = { ...c, props: { state: { ...c.props.state, values: ['rest', 'hovered'], pointer: ['hovered'] } }, variants: [{ when: { state: 'hovered' }, add: { hint: { kind: 'text', parent: 'root', content: 'Hi' } } }] };
  ok('…and a state with no pseudo-class leaves such a part a gap, never hidden for good', !partsOf(odd).get('hint').pointerHeld);
  // (drawn also at hover at one size: the hover combination that does not draw it hides it only while focus does not hold)
  const both = { ...c, props: { ...c.props, size: { type: 'enum', values: ['md', 'sm'], default: 'md' } }, variants: [...c.variants, { when: { state: 'hover', size: 'md' }, add: { menu: c.variants[0].add.menu } }] };
  const bc = toCss(both, 'pik', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('…and hidden at a combination of another pointer state that does not draw it only while its own state does not hold', has(bc, /:where\(:hover\):where\(\[data-size="sm"\]\):where\(:not\(:is\(:focus-visible[^{]*> \.ds-pik__menu$/, { 'display': 'none' }) && selfCheck(both, rulesOf(both).rules).length === 0, bc);
}
{ // a focus ring placed as a component, given a stroke at one focus variant: drawn as that component, never the box's
  // outline (an outline in its place lost which component the design draws there); a frame drawn so stays an outline
  const { ringOf } = await import('./to-code.mjs');
  const state = { type: 'enum', values: ['default', 'focus'], default: 'default', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const ringed = (kind) => ({ kind, parent: 'root', position: 'absolute', absolute: { x: -2, y: -2, end: -2, bottom: -2 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, ...(kind === 'instance' && { component: 'Ring' }) });
  const c = (kind) => ({ component: 'B', props: { state }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { state: 'focus' }, add: { ring: ringed(kind) } }] });
  ok('a placed component is never drawn as a ring; a stroke-only frame is', !ringOf(c('instance'), { state: 'focus' }, 'ring', ringed('instance'), {}) && !!ringOf(c('container'), { state: 'focus' }, 'ring', ringed('container'), {}));
  // (a stroke on some sides only is no ring: an outline draws all four, a focus border open at its bottom read back closed, 2026-11-28)
  const open = { ...ringed('container'), border: { color: 'Focus', sides: { top: 1, end: 1, bottom: 0, start: 1 } } };
  const uneven = { ...ringed('container'), border: { color: 'Focus', width: [2, 2, 1, 2] } };
  ok('a stroke on some sides, or of a width per side, is never drawn as a ring', !ringOf(c('container'), { state: 'focus' }, 'ring', open, {}) && !ringOf(c('container'), { state: 'focus' }, 'ring', uneven, {})); }
{ // a ring the code draws as its box's outline paints where Chrome paints an outline: over the box's children in the flow,
  // under those it positions or stacks by z-index (Blink's paint layers; an absolute part, every child of a restacked
  // box). Where a sibling that may reach the ring's band is painted otherwise in the design, the ring is a layer of its
  // own at its place (ringCovered); else the outline (S2 F10, 2026-12-10; the review's Chrome probe)
  const { ringOf, ringCovered, paintReach, drawn: drawnOf } = await import('./to-code.mjs');
  const state = { type: 'enum', values: ['default', 'focus'], default: 'default', role: 'interaction', pointer: ['focus'], figma: 'State' };
  // (a box of 48 high, padded 15 and 16, an 18-high box clipping its words centred in it; a filled layer `fill` at an inset)
  const c = ({ pad = 15, top = false, ringAt = 1, wordsAt = 0, fill = null, text = {}, words = {}, width = 2, layout = {} } = {}) => ({ component: 'In', props: { state }, anatomy: {
    root: { kind: 'container', width: 200, height: 48, layout: { direction: 'row', gap: 16, crossAlign: 'center', padding: { top: pad, end: 16, bottom: pad, start: 16 }, ...(top && { firstOnTop: true }), ...layout } },
    words: { kind: 'container', parent: 'root', width: 'fill', height: 18, overflow: 'hidden', order: wordsAt, layout: { direction: 'row', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, ...words },
    'words/text': { kind: 'text', parent: 'words', width: 'fill', height: 'hug', autoResize: 'height', maxLines: 1, order: 0, ...text },
    ...(fill && { fill: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: fill.inset ?? 0, y: fill.inset ?? 0, end: fill.inset ?? 0, bottom: fill.inset ?? 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, background: 'Field', order: fill.at } }) },
  variants: [{ when: { state: 'focus' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width }, order: ringAt } } }] });
  const isRing = (x, t) => !!ringOf(x, { state: 'focus' }, 'ring', x.variants[0].add.ring, { ...x.anatomy, ...x.variants[0].add }, t);
  const flush = { pad: 0, layout: { crossAlign: 'start' } };
  ok('a ring in a plain box is the outline where content the design paints over it stands clear of its band, or where content reaching it is under it in the design too; content over it reaching its band makes it a layer of its own',
    isRing(c({ wordsAt: 2 })) && !ringCovered(c({ wordsAt: 2 })).has('ring') && isRing(c({ ...flush, wordsAt: 0 })) && !isRing(c({ ...flush, wordsAt: 2 })));
  ok('…centred in the room its lengths leave, content with no padding stands clear; content that may grow past the box (words that set its length) reaches the band',
    isRing(c({ pad: 0, wordsAt: 2 })) && !isRing(c({ wordsAt: 2, words: { width: 'hug', height: 'hug', overflow: undefined }, text: { width: 'hug', autoResize: 'width_and_height', maxLines: undefined } })));
  ok('…a filled part out of the flow is painted over the outline in code: the ring stays the outline where the design paints it over the ring, never where under; in a box stacking first on top, restacked, every child is over',
    isRing(c({ fill: { at: 2 } })) && !isRing(c({ ringAt: 3, fill: { at: 2 } })) && !isRing(c({ top: true, ringAt: 1, fill: { at: 2 } })) && isRing(c({ top: true, ringAt: 2, fill: { at: 1 } }))
    // (a tie in order as listed, as to-figma's ranked holds it: the base's layer before the one a variant adds)
    && !isRing(c({ ringAt: 1, fill: { at: 1 } })) && isRing(c({ top: true, ringAt: 1, fill: { at: 1 } })));
  ok('…content in the flow of a box that may be restacked (a part out of the flow under it), reaching the band: where code paints it is not known here, so a layer of its own',
    isRing(c({ ...flush, wordsAt: 0 })) && !isRing(c({ ...flush, wordsAt: 0, fill: { at: 2, inset: 10 } })));
  ok('…a shadow or a turn on the content stands out past its box (a clip holds its insides\' in): a drop shadow by its offset, blur and spread; one by a style, anywhere; a turned part is lifted over the outline, as the design paints it over the ring or not',
    isRing(c({ wordsAt: 2, words: { shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0 }] } } }))
    && !isRing(c({ wordsAt: 2, words: { shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 4, blur: 8, spread: 2 }] } } }))
    && !isRing(c({ wordsAt: 2, words: { shadow: 'Elevation/raised' } })) && !isRing(c({ wordsAt: 0, words: { rotation: 45 } })) && isRing(c({ wordsAt: 2, words: { rotation: 45 } })));
  ok('…a slot\'s paint is its caller\'s, which the contract does not hold: one over the ring reaches its band wherever it stands; a placed component is held to its box',
    (() => { const placed = (kind) => { const x = c({ wordsAt: 2, words: { kind, component: 'Chip', background: 'X', overflow: undefined, layout: undefined } }); delete x.anatomy['words/text']; return isRing(x); };
      return placed('container') && placed('instance') && !placed('slot'); })());
  ok('…in a box the code surely restacks (two or more stacked first on top), content in the flow is over the outline: the ring stays the outline where the design paints it over the ring too',
    (() => { const box = (n) => { const x = c({ ...flush, top: true, wordsAt: 0, ringAt: 1 }); if (n > 1) x.anatomy.tail = { kind: 'container', parent: 'root', width: 10, height: 10, order: 2 }; return isRing(x); };
      // (one child is no restacking: in the flow of a plain box it is under the outline, the design's over it)
      return box(2) && !box(1); })());
  const R2 = { root: { kind: 'container', width: 200, height: 48, layout: { direction: 'row', gap: 8, padding: { top: 15, end: 16, bottom: 15, start: 16 } } },
    a: { kind: 'graphic', parent: 'root', width: 80, height: 18, background: 'X', order: 0 }, b: { kind: 'graphic', parent: 'root', width: 80, height: 18, background: 'X', order: 1 } };
  ok('paintReach: a flow its children at their most, a gap between, may outgrow is anywhere on its far side; one that fits keeps the bound',
    paintReach(R2, 'root', 'b', HOUSE) === 15 && paintReach({ ...R2, b: { ...R2.b, width: 120 } }, 'root', 'b', HOUSE) === -Infinity && paintReach({ ...R2, b: { ...R2.b, width: 120 } }, 'root', 'a', HOUSE) === -Infinity);
  // (second review, 2026-12-11: a ring the sheet draws as its box's ::after, ringBox, a painted box ringed rounder,
  // paints over the box's parts out of the flow too; a placed component or slot in the flow may be positioned by its own
  // sheet or caller; a flip or a vector's paths lift a child as a turn does)
  // (content flush with the box and flipped, so lifted: over an outline, under an ::after drawn after it)
  const lift = (after, wordsAt) => { const x = c({ ...flush, wordsAt, words: { background: 'X', flip: 'x' } }); delete x.anatomy['words/text']; if (after) { x.anatomy.root.background = 'Bg'; x.anatomy.root.radius = 8; x.variants[0].add.ring.radius = 11; } return isRing(x); };
  ok('…a ring drawn as its box\'s ::after paints over a lifted part that stacks by no z-index, where an outline paints under it',
    lift(false, 2) && !lift(false, 0) && lift(true, 0) && !lift(true, 2));
  ok('…a placed component or a slot in the flow of a plain box, reaching the band: where code paints it is not known, so a layer of its own; a flipped or clipped-to-paths part is lifted as a turn is',
    (() => { const at = (words) => { const x = c({ ...flush, wordsAt: 0, words }); delete x.anatomy['words/text']; return isRing(x); };
      return at({ background: 'X' }) && !at({ kind: 'instance', component: 'Btn', overflow: undefined, layout: undefined }) && !at({ kind: 'slot', overflow: undefined, layout: undefined })
        && !at({ background: 'X', flip: 'x' }) && !at({ background: 'X', paths: [] }); })());
  // (a placed component under the box may hold a part out of the flow of its own, which restacks the box: to-code's
  // restacked reads it through the component's main, not held here)
  ok('…content in the flow of a box holding a placed component at any depth: where code paints it is not known, so a layer of its own',
    isRing(c({ ...flush, wordsAt: 0 })) && !isRing((() => { const x = c({ ...flush, wordsAt: 0 }); x.anatomy['words/chip'] = { kind: 'instance', component: 'Chip', parent: 'words', width: 8, height: 8, order: 1 }; return x; })()));
  // (land refused, 2026-12-11: a project's button, its ring covered, drew it as a layer but left the browser's own focus
  // outline on the box, which the reading took for the ring: -1 out, the browser's blue. The box's outline goes off where
  // its ring is drawn as a layer, as where it is drawn as an ::after. Here the design paints the box's shadowed content
  // over the ring, which code would paint under an outline)
  { const btn = { component: 'Btn', props: { state }, anatomy: {
      root: { kind: 'container', layout: { direction: 'column', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 'hug', height: 'hug' },
      container: { kind: 'container', parent: 'root', order: 1, width: 'hug', height: 'hug', radius: 16, background: 'Fill', shadow: 'Elevation/raised', layout: { direction: 'row', gap: 0, padding: { top: 16, end: 16, bottom: 16, start: 16 } } } },
    variants: [{ when: { state: 'focus' }, add: { focusRing: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, radius: 20, border: { color: 'Focus', width: 2 }, shape: 'rectangle', order: 0 } } }] };
    const at = (w) => (drawnOf(btn, w).root || { decls: new Map() }).decls.get('outline');
    ok('…a box whose ring is drawn as a layer of its own turns its own focus outline off where the ring shows, never elsewhere',
      ringCovered(btn).has('focusRing') && (at({ state: 'focus' }) || {}).v === '0' && !at({ state: 'rest' })); }
  // (S2, 2026-12-21: a library's remove button keys its ring as a placed focus ring component, which is never an outline;
  // the box kept the browser's focus outline beside it, a second ring the design does not draw, which the reading could
  // key to no part. A placed component at `<box>/focusRing` at a focus is that box's ring: its outline off there alone)
  { const btn = { component: 'Btn', props: { state }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, padding: { top: 2, end: 2, bottom: 2, start: 2 } }, width: 'hug', height: 'hug' } },
    variants: [{ when: { state: 'focus' }, add: { focusRing: { kind: 'instance', component: 'Focus ring', parent: 'root', order: 0, position: 'absolute', absolute: { x: 2, y: 2, end: 2, bottom: 2 }, constraints: { horizontal: 'center', vertical: 'center' }, width: 16, height: 16 } } }] };
    const at = (x, w) => (drawnOf(x, w).root || { decls: new Map() }).decls.get('outline');
    const other = JSON.parse(JSON.stringify(btn)); other.variants[0].add = { badge: other.variants[0].add.focusRing };
    ok('…a placed component keyed as its box\'s focus ring turns the box\'s own focus outline off where it is drawn; one under another key leaves it',
      (at(btn, { state: 'focus' }) || {}).v === '0' && !at(btn, { state: 'rest' }) && !at(other, { state: 'focus' }));
    // (review: only a ring over the whole box and shown there: a small marker of that name, or a ring a variant hides at
    // disabled and focus, leaves the box's outline on)
    const marker = JSON.parse(JSON.stringify(btn)); Object.assign(marker.variants[0].add.focusRing, { absolute: { x: 0, y: 0, end: 12, bottom: 12 }, width: 8, height: 8 });
    const hid = JSON.parse(JSON.stringify(btn)); hid.props = { state, off: { type: 'boolean', default: false } }; hid.variants.push({ when: { state: 'focus', off: true }, set: { 'focusRing.visible': false } });
    const bound = JSON.parse(JSON.stringify(btn)); bound.variants[0].add.focusRing.visible = 'showRing';
    ok('…a ring a prop shows (no answer at a combination) keeps the box\'s focus outline', !at(bound, { state: 'focus' }));
    ok('…a small marker under that key, or the ring hidden at disabled and focus, keeps the box\'s focus outline',
      !at(marker, { state: 'focus' }) && !at(hid, { state: 'focus', off: true }) && (at(hid, { state: 'focus', off: false }) || {}).v === '0'); }
  // (a ring a variant of another prop adds, drawn wherever focus also holds: judged too, never passed unchecked)
  const bySize = (() => { const x = c({ ...flush, wordsAt: 2 }); x.props.size = { type: 'enum', values: ['md', 'lg'], default: 'md' }; x.variants[0].when = { size: 'lg' }; return x; })();
  ok('…a ring a variant of another prop adds, drawn where focus holds too, is judged at those combinations',
    ringCovered(bySize).has('ring') && !ringOf(bySize, { size: 'lg', state: 'focus' }, 'ring', bySize.variants[0].add.ring, { ...bySize.anatomy, ...bySize.variants[0].add }));
  const capped = { root: { kind: 'container', width: 'hug', maxWidth: 50, height: 28, layout: { direction: 'row', gap: 0, crossAlign: 'center', padding: { top: 4, end: 4, bottom: 4, start: 4 } } },
    a: { kind: 'graphic', parent: 'root', width: 80, height: 20, background: 'X', order: 0 } };
  ok('paintReach: a box that hugs up to a most size lets children past its cap spill; under it, the bound holds',
    paintReach(capped, 'root', 'a', HOUSE) === -Infinity && paintReach({ ...capped, a: { ...capped.a, width: 30 } }, 'root', 'a', HOUSE) === 4);
  // (a ring 3 out from a box whose content paints flush with it, over the ring: the band is outside the box at a width of 2, inside at 4)
  const out = (width, t) => { const x = c({ ...flush, wordsAt: 2, width }); x.variants[0].add.ring.absolute = { x: -3, y: -3, end: -3, bottom: -3 }; return isRing(x, t); };
  ok('…a band outside the box is clear of content inside it; a stroke width bound to a token is held at the most it takes (the settings\' tokenRange), unknown as reaching anywhere',
    out(2) && !out(4) && out('W', { ...HOUSE, tokenRange: { W: [1, 2] } }) && !out('W', { ...HOUSE, tokenRange: { W: [2, 4] } }) && !out('W'));
  const A = { box: { kind: 'container', width: 100, height: 'hug', layout: { direction: 'column', gap: 4, padding: { top: 'P', end: 50, bottom: 50, start: 50 } } },
    a: { kind: 'container', parent: 'box', width: 'fill', height: 'hug', order: 0, layout: { direction: 'column', gap: 0, padding: { top: 10, end: 0, bottom: 10, start: 0 } } },
    'a/t': { kind: 'text', parent: 'a', width: 'fill', height: 12, order: 0 },
    b: { kind: 'text', parent: 'box', width: 'fill', height: 'hug', order: 1 } };
  const R = { tokenRange: { P: [6, 12] } }, { 'a/t': _, ...bare } = A;
  ok('paintReach: a child in the flow stands past the padding (a token\'s at its least, an unknown one 0), and on the main axis the siblings before it at their least lengths and a gap each; a box that hugs at least around its children',
    paintReach(A, 'box', 'b', R) === 6 + 32 + 4 && paintReach(bare, 'box', 'b', R) === 6 + 20 + 4 && paintReach({ ...A, b: { ...A.b, order: -1 } }, 'box', 'b', R) === 6
    && paintReach({ ...A, b: { ...A.b, order: -1 } }, 'box', 'b', {}) === 0 && paintReach(bare, 'box', 'a', R) === Infinity && paintReach(A, 'box', 'a', R) === 6 + 10);
}
{ // a glyph inside another library's instance, drawn open: derive keeps its point (a share of its frame says it), so the
  // sheet writes it as one, its offset and its size each a percentage of the frame's (2026-11-27)
  const d = declarations({ kind: 'graphic', width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } }, { box: { width: 16, height: 16 } }, { token: (t) => `var(--${t})` });
  const at = (p) => (d.decls.find(([q]) => q === p) || [])[1];
  // covers to-code: constraint-scale
  ok('a scaled glyph with its point inside a 16 frame is written as shares: 6.25% in, 87.5% wide and high',
    at('position') === 'absolute' && at('inset-inline-start') === '6.25%' && at('inset-block-start') === '6.25%' && at('inline-size') === '87.5%' && at('block-size') === '87.5%');
  // (with a parent box of no number, a placed component's own part restyled inside an instance (ownOverride): the parent's
  // size its own far edges give, x + w + end, which derive.cjs writes where the parent hugs or fills, inside the border
  // the box says; with no far edges, or no box given (its border unknown), unread)
  const own = (absolute, box) => { const r = declarations({ kind: 'instance', width: 312, height: 57, absolute, constraints: { horizontal: 'scale', vertical: 'scale' } }, { box }, { token: (t) => `var(--${t})` }); return [Object.fromEntries(r.decls.map(([p, v]) => [p, v])), r.unread.join()]; };
  const noNumber = { width: null, height: null, border: { start: 0, end: 0, top: 0, bottom: 0 } };
  const [edged, edgedU] = own({ x: 0, y: 0, end: 0, bottom: 0 }, noNumber), [bare, bareU] = own({ x: 0, y: 0 }, noNumber), [unboxed, unboxedU] = own({ x: 0, y: 0, end: 0, bottom: 0 }, null);
  // covers to-code: constraint-scale
  ok('…in a parent of no number, a scaled part is a share of the size its own far edges give; with none, or no box given, said unread',
    edged['inset-inline-start'] === '0%' && edged['inline-size'] === '100%' && edged['block-size'] === '100%' && !/is no number/.test(edgedU)
    && bare['inline-size'] !== '100%' && /is no number/.test(bareU) && unboxed['inline-size'] !== '100%' && /is no number/.test(unboxedU), [edged, edgedU, bare, bareU, unboxed, unboxedU]);
  // (in a parent whose inside stroke is a CSS border, 2 all round: CSS takes the percentage of the 12 inside it, and the
  // offset from inside it, Figma's 2 from the outer edge; through toCss, as the sheet reads the parent)
  const c = { component: 'Badge', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 16, height: 16, border: { color: 'C/line', width: 2, align: 'inside', inLayout: true } },
    glyph: { kind: 'graphic', parent: 'root', width: 6, height: 6, absolute: { x: 5, y: 5 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/fill' } } };
  const css = toCss(c, 'badge');
  ok('…and in a parent with a 2 border, of the 12 inside it, from inside it: 25% in, 50% wide', declaredAt(css, /__glyph$/)['inset-inline-start'] === '25%' && declaredAt(css, /__glyph$/)['inline-size'] === '50%' && (declaredAt(css, /^\.badge$/)["border-top"] || "").startsWith('2px solid'), css);
  // (review: a border on one side only comes off that axis alone; one whose width is a token leaves no number, said
  // unwritten; a stroke that is no CSS border (outside, or not in the layout) takes nothing off)
  const glyphIn = (border, g = { x: 2, y: 4, w: 7, h: 8 }) => toCss({ ...c, anatomy: { root: { ...c.anatomy.root, border }, glyph: { ...c.anatomy.glyph, width: g.w, height: g.h, absolute: { x: g.x, y: g.y } } } }, 'badge');
  // (the glyph's own rule: the last that names it, after the sheet's list of parts)
  const decl = (css, p) => (css.slice(css.lastIndexOf('.badge__glyph')).match(new RegExp(`\\n\\s*${p}: ([^;]+);`)) || [])[1];
  const oneSide = glyphIn({ color: 'C/line', sides: { top: 0, end: 0, bottom: 0, start: 2 }, align: 'inside', inLayout: true });
  ok('…a border on the start side alone comes off the width only: 0% in, 50% wide; 25% down, 50% high', decl(oneSide, 'inset-inline-start') === '0%' && decl(oneSide, 'inline-size') === '50%' && decl(oneSide, 'inset-block-start') === '25%' && decl(oneSide, 'block-size') === '50%', oneSide);
  const tokenW = glyphIn({ color: 'C/line', width: 'border/thick', align: 'inside', inLayout: true });
  ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): …a border whose width is a token leaves no share written, said unwritten', decl(tokenW, 'inline-size') !== '50%' && !sheetRules(tokenW).some((r) => /^[\d.]+%$/.test(r.d['inset-inline-start'] ?? '')) && /constraints \(scale: its parent's width inside its border/.test(tokenW), tokenW);
  const outside = glyphIn({ color: 'C/line', width: 2, align: 'outside' }, { x: 4, y: 4, w: 8, h: 8 }), none = glyphIn(undefined, { x: 4, y: 4, w: 8, h: 8 });
  ok('…an outside stroke, or none, takes nothing off: 25% in, 50% wide', [outside, none].every((x) => decl(x, 'inset-inline-start') === '25%' && decl(x, 'inline-size') === '50%'), outside + none);
}
{ // a held component that draws another library's icon open paints its lone glyph currentColor, the icon's color: an override
  // of that glyph's colour, from the component placing it, is written as the icon's color, which the glyph's box takes and an
  // icon a project renders as its own svg takes too (a checkbox's toggletip info icon at disabled, 2026-11-27; on the icon
  // since 2026-12-01, when the glyph's box stopped taking only its own background)
  const box = { width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const tip = { component: 'Tip', folder: 'tip', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, info: { kind: 'instance', parent: 'root', component: 'Info', width: 16, height: 16 }, 'info/v': { kind: 'graphic', parent: 'info', background: 'Icon/soft', ...box } }, variants: [] };
  const box2 = { component: 'Box', folder: 'box', props: { off: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tip: { kind: 'instance', parent: 'root', component: 'Tip' }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', width: 16, height: 16 }, 'tip/info/v': { kind: 'graphic', parent: 'tip/info', background: 'Icon/soft', ...box } },
    variants: [{ when: { off: true }, set: { 'tip/info/v.background': 'Icon/off' } }] };
  const css = toCss(box2, 'box', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: tip, Box: box2 } });
  ok('an override of an opened icon\'s glyph colour inside a held component is written as the icon\'s color, the glyph left to paint it',
    has(css, /data-off[^{]*> \.ds-tip__info$/, { 'color': 'var(--icon-off)' }) && !sets(css, 'background', /ds-tip__v$/), css.split('\n').filter((l) => /off|tip__/.test(l)).join('\n'));
  const tipCss = toCss(tip, 'tip', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: tip, Box: box2 } });
  ok('…and the held component\'s own sheet colours the icon, its glyph painting currentColor', has(tipCss, /\.ds-tip__info$/, { 'color': 'var(--icon-soft)' }) && has(tipCss, /\.ds-tip__v$/, { 'background': 'currentColor' }), tipCss);
  // (where a variant swaps the held component for another, the icon's colour is set through the swapped-in one's hook,
  // keyed by that placing as the glyph is, never under the recorded one's names: S2 M2 review)
  const swapped = { ...box2, variants: [{ when: { off: true }, set: { 'tip.component': 'Hint', 'tip/info/v.background': 'Icon/off' } }] };
  const sw = toCss(swapped, 'box', { naming: { kind: 'element', prefix: 'ds-' }, library: { Tip: tip, Hint: { ...tip, component: 'Hint', folder: 'hint' }, Box: swapped } });
  const offAt = Object.assign({}, ...sheetRules(sw).filter((r) => !r.hook && /\[off\]/.test(r.sel)).map((r) => r.raw));
  ok('…and inside a held component a variant swaps, through the swapped-in component\'s hook', offAt['--ds-hint__info__color'] === 'var(--ds-box__tip-info__color, var(--icon-off))' && !/--icon-off/.test(offAt['--ds-tip__info__color'] || ''), JSON.stringify(offAt));
}
{ // another library's icon drawn open, its one glyph saying only its colour beside the box it scales in: the colour is the
  // icon's own (color on the icon's element), the glyph painting currentColor, so a project that renders the icon as its own
  // svg in currentColor draws it in the design's colour, and the box to-markup draws takes it too (2026-12-01: a re-derived
  // contract gave the glyph its box, the icon opened, and its colour moved to a glyph no project markup renders)
  const box = { width: 9, height: 6.5, absolute: { x: 1.5, y: 2.75 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const tick = { component: 'Tick', folder: 'tick', props: { on: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mark: { kind: 'instance', parent: 'root', component: 'Glyph/check', key: 'k1', width: 12, height: 12 }, 'mark/icon': { kind: 'graphic', parent: 'mark', background: 'Icon/strong', order: 0, ...box } },
    variants: [{ when: { on: true }, set: { 'mark/icon.background': 'Icon/inverse' } }] };
  const css = toCss(tick, 'tick', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tick: tick } });
  const rule = (sel) => ruleAt(css, sel);
  // covers to-code: css-currentcolor
  ok('an opened icon\'s lone glyph colours the icon (color), and paints currentColor; a variant\'s colour goes on the icon too',
    rule('.ds-tick > .ds-tick__mark')['color'] === 'var(--icon-strong)' && rule('.ds-tick > .ds-tick__mark > .ds-tick__icon')['background'] === 'currentColor'
    && rule('.ds-tick:where([data-on]:not([data-on="false"])) > .ds-tick__mark')['color'] === 'var(--icon-inverse)' && !sheetRules(css).some((r) => /^var\(--icon/.test(r.d.background || ''))
    && selfCheck(tick, undefined, undefined).length === 0, css);
  // (2026-12-15: a variant that lists nothing inside it hands the glyph back to its component: the icon is drawn in that
  // component's own colour there, as the contracts placing it record it (`glyphs`), never `unset` to the colour around it)
  const back = { ...tick, variants: [{ when: { on: true }, remove: ['mark/icon'] }], glyphs: [{ component: 'Glyph/check', key: 'k1', glyph: 'Icon/neutral' }] };
  const backCss = toCss(back, 'tick', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tick: back } });
  ok('…and where a variant hands its glyph back to its component, the icon takes that component\'s own colour, never unset',
    ruleAt(backCss, '.ds-tick:where([data-on]:not([data-on="false"])) > .ds-tick__mark')['color'] === 'var(--icon-neutral)', backCss);
}
{ // another library's icon drawn open is the toolkit's stand-in (to-markup's box, a frontend-build gap: draw it as the
  // project draws that library's): markup written by hand renders the icon as its own svg, its paths no element of the
  // glyph's hook, so there the sheet writes no rule for the layers inside the icon, only the icon's own (its colour); the
  // toolkit's markup keeps them (report 35a3674b: nine sheets gained rules for a glyph no element carries)
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const { MARKUP_BANNER, ringSettings } = await import('./to-code.mjs');
  const box = { width: 9, height: 6.5, absolute: { x: 1.5, y: 2.75 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const tick = { contract: 1, component: 'Tick', props: { on: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mark: { kind: 'instance', parent: 'root', component: 'Glyph/check', key: 'k1', width: 12, height: 12 }, 'mark/icon': { kind: 'graphic', parent: 'mark', background: 'Icon/strong', order: 0, ...box } },
    variants: [{ when: { on: true }, set: { 'mark/icon.background': 'Icon/inverse' } }] };
  const N = { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tick: tick } };
  const off = toCss(tick, 'tick', { ...N, settings: { ...HOUSE, foreignLayers: false } });
  ok('under markup that holds no stand-in, an opened icon\'s glyph gets no rule; the icon keeps its colour, each variant\'s too',
    !/__icon\b/.test(off) && ruleAt(off, '.ds-tick > .ds-tick__mark')['color'] === 'var(--icon-strong)' && ruleAt(off, '.ds-tick:where([data-on]:not([data-on="false"])) > .ds-tick__mark')['color'] === 'var(--icon-inverse)'
    && selfCheck(openForeign(tick, N.library), undefined, heldOf(N.library), { ...HOUSE, foreignLayers: false }).length === 0, off);
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-standin-'));
  try {
    const own = path.join(repo, 'components', 'tick');
    fs.mkdirSync(own, { recursive: true });
    // (what the markup holds, its own parity mapping by each part's layer path: never its text; no-guess row 82)
    const { toParity } = await import('./to-markup.mjs');
    const paths = toParity(tick, 'tick', { naming: N.naming, library: N.library }).paths, glyphAt = paths['mark/icon'], markAt = paths.mark;
    const held = (mapping) => { fs.rmSync(own, { recursive: true, force: true }); fs.mkdirSync(own, { recursive: true }); fs.writeFileSync(path.join(own, 'tick.tsx'), 'export const T = 1;\n'); return ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'tick', contract: tick, naming: N.naming, library: N.library, mapping, paths }).foreignLayers !== false; };
    ok('…ringSettings: markup written by hand whose mapping reads no stand-in by its hook holds none; one whose mapping does, or the toolkit\'s own, holds them',
      !!glyphAt && !held({ layers: { [markAt]: '.ds-tick__mark', [glyphAt]: '.ds-tick__mark svg' } }) && held({ layers: { [markAt]: '.ds-tick__mark', [glyphAt]: '.ds-tick__mark > .ds-tick__icon' } })
      && (fs.writeFileSync(path.join(own, 'tick.tsx'), `/* ${MARKUP_BANNER} */\nexport const T = 1;`), ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'tick', contract: tick, naming: N.naming, library: N.library }).foreignLayers !== false), JSON.stringify(paths));
    ok('…no mapping of its own keeps the stand-ins: a rule that matches nothing draws nothing, one dropped that matches loses the glyph (review)', held(null));
    // (the mapping, never the markup's text: a file naming the stand-in's hook in a string holds nothing the mapping does not)
    fs.rmSync(own, { recursive: true, force: true }); fs.mkdirSync(own, { recursive: true }); fs.writeFileSync(path.join(own, 'tick.tsx'), 'const x = "ds-tick__icon"; // <span className="ds-tick__icon" />\n');
    ok('…a hook the markup\'s text names, which its mapping does not read the layer by, holds nothing (review)', ringSettings(HOUSE, { dir: path.join(repo, 'components'), folder: 'tick', contract: tick, naming: N.naming, library: N.library, mapping: { layers: { [markAt]: '.ds-tick__mark', [glyphAt]: '.ds-tick__mark svg' } }, paths }).foreignLayers === false);
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'components', componentStyles: 'styles' }, styles: { naming: N.naming }, parity: { mappings: { components: { module: 'components/*/parity.mjs' } } } }));
    held(null);
    fs.writeFileSync(path.join(own, 'contract.json'), JSON.stringify(tick));
    fs.writeFileSync(path.join(own, 'parity.mjs'), `export const parity = { root: '.ds-tick', layers: ${JSON.stringify({ [markAt]: '.ds-tick__mark', [glyphAt]: '.ds-tick__mark svg' })} };\nexport default parity;\n`);
    execFileSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo], { stdio: 'pipe' });
    const hand = fs.readFileSync(path.join(repo, 'styles', 'tick.css'), 'utf8');
    ok('…and the command writes the hand-written markup\'s sheet so, reading the project\'s mapping', !/__icon\b/.test(hand) && /\.ds-tick__mark \{[^}]*color: var\(--icon-strong\)/.test(hand), hand);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}
{ // a part the project's parity mapping maps to no element gets no rule, nor any layer under it, as none would match; said
  // in the sheet (report f0002698). Decided by the mapping alone, never the markup's text, and only by its null
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const { MARKUP_BANNER, ringSettings } = await import('./to-code.mjs');
  const { toParity } = await import('./to-markup.mjs');
  const card = { contract: 1, component: 'Card', props: { open: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' }, background: 'Bg' }, title: { kind: 'text', parent: 'root', color: 'Ink' },
      status: { kind: 'container', parent: 'root', layout: { direction: 'row' }, background: 'Warn' }, 'status/label': { kind: 'text', parent: 'status', color: 'Ink' } },
    variants: [{ when: { open: true }, set: { 'status.background': 'Ok', 'title.color': 'Bright' } }] };
  const N = { naming: { kind: 'class', prefix: 'ds-', part: '__' } };
  const paths = toParity(card, 'card', { naming: N.naming }).paths, T = paths.title, S = paths.status, L = paths['status/label'];
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-absent-'));
  try {
    const dir = path.join(repo, 'components'), own = path.join(dir, 'card');
    fs.mkdirSync(own, { recursive: true }); fs.writeFileSync(path.join(own, 'card.tsx'), 'x = <div className="ds-card"><p className="ds-card__status" /></div>;');
    const held = (mapping, x = {}) => ringSettings(HOUSE, { dir, folder: 'card', contract: card, naming: N.naming, mapping, paths, ...x }).absentParts || null;
    ok('a part the mapping maps to no element is absent, and the layers under it with it',
      !!T && !!S && !!L && JSON.stringify(held({ layers: { [T]: '.ds-card__title', [S]: null, [L]: null } })) === '["status","status/label"]'
      && JSON.stringify(held({ layers: { [T]: '.ds-card__title', [S]: null } })) === '["status"]', JSON.stringify(paths));
    ok('…one read by any selector is there, its own hook or another (a selector says nothing of the element\'s other classes); one the mapping names nowhere, or maps to none in one combination only, is not decided',
      held({ layers: { [T]: '.ds-card__title', [S]: '.ds-card > .ds-card__status', [L]: '.ds-card__status > .ds-card__label' } }) === null
      && held({ layers: { [T]: '.ds-card__title', [S]: '.ds-card__note', [L]: '.ds-card__note > b' } }) === null
      && held({ layers: { [T]: '.ds-card__title' } }) === null
      && held({ layers: { [T]: '.ds-card__title', [S]: null }, layersWhen: [{ layers: { [S]: '.ds-card__status' } }] }) === null);
    ok('…no mapping, or the toolkit\'s own markup, decides nothing',
      held(null) === null && (fs.writeFileSync(path.join(own, 'card.tsx'), `/* ${MARKUP_BANNER} */\nexport const C = 1;`), held(undefined, { paths: undefined })) === null);
    fs.writeFileSync(path.join(own, 'card.tsx'), 'x = <div className="ds-card"><p className="ds-card__title" /></div>;');
    const css = (absentParts) => toCss(card, 'card', { ...N, settings: { ...HOUSE, ...(absentParts && { absentParts }) } });
    const all = css(null), off = css(['status', 'status/label']);
    ok('…its sheet writes no rule naming it or a layer under it, says so, and every other rule as before (the hand-written markup draws the same)',
      !/__status|__label \{/.test(off.replace(/\/\*[\s\S]*?\*\//g, '')) && /Not in the markup, so no rule for them or the layers under them: status \.ds-card__status, status\/label \.ds-card__label\./.test(off)
      && ruleAt(off, '.ds-card > .ds-card__title').color === ruleAt(all, '.ds-card > .ds-card__title').color && ruleAt(off, '.ds-card:where([data-open]:not([data-open="false"])) > .ds-card__title').color === 'var(--bright)'
      && /__status/.test(all) && selfCheck(card, undefined, undefined, { ...HOUSE, absentParts: ['status', 'status/label'] }).length === 0, off);
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ paths: { components: 'components', componentStyles: 'styles' }, styles: N, parity: { mappings: { components: { module: 'components/*/parity.mjs' } } } }));
    fs.writeFileSync(path.join(own, 'contract.json'), JSON.stringify(card));
    fs.writeFileSync(path.join(own, 'parity.mjs'), `export const parity = { root: '.ds-card', layers: ${JSON.stringify({ [T]: '.ds-card__title', [S]: null, [L]: null })} };\nexport default parity;\n`);
    execFileSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--repo', repo], { stdio: 'pipe' });
    const sheet = fs.readFileSync(path.join(repo, 'styles', 'card.css'), 'utf8');
    ok('…and the command writes the hand-written markup\'s sheet so, reading the project\'s mapping', !/\.ds-card__status \{/.test(sheet) && /\.ds-card__title \{[^}]*color/.test(sheet) && /Not in the markup/.test(sheet), sheet);
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}
{ // the project's own icon, drawn whole by the markup (its stored SVG, or its icon component): no element carries a hook of
  // the layers under it, so the sheet writes no rule for them (report 577bd909), decided by the markup's own test
  // (to-markup ownIconParts). Every rule the markup does hold stays: the icon's own, an empty image's (3112f751), and the
  // layers of an icon whose place a holder's content can take, drawn open while nothing is passed
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const box = { width: 14, height: 13, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const icon = (component, key, Size = '16') => ({ kind: 'instance', parent: 'root', component, key, with: { Size }, width: 16, height: 16, order: 0 });
  const glyph = { kind: 'graphic', parent: 'icon', background: 'Icon/soft', order: 0, ...box };
  const one = (component, x) => ({ contract: 1, component, props: {}, variants: [], ...x, anatomy: { root: { kind: 'container', width: 48, height: 48, layout: { direction: 'row' } }, ...x.anatomy } });
  const stored = {
    avatar: one('Avatar', { props: { size: { type: 'enum', values: ['sm', 'md'], figmaValues: ['sm', 'md'], default: 'sm', figma: 'Size' } },
      anatomy: { icon: icon('Icon/pin', 'kp'), 'icon/icon': glyph, image: { kind: 'graphic', parent: 'root', width: 48, height: 48, shape: 'rectangle', constraints: { horizontal: 'scale', vertical: 'scale' }, absolute: { x: 0, y: 0 }, order: 1 } },
      variants: [{ when: { size: 'md' }, set: { 'icon.with': { Size: '20' }, 'icon/icon.background': 'Icon/strong' } }] }),
    // (a file paths.icons does not hold: drawn from its layers)
    badge: one('Badge', { anatomy: { icon: icon('Icon/pin', 'kp', '24'), 'icon/icon': glyph } }),
    // (a swap a holder fills with a component of the library's: content, the design's own icon drawn open without it)
    field: one('Field', { props: { iconSwap: { type: 'instance', figma: 'Icon swap', swaps: ['icon'] } }, anatomy: { icon: { ...icon('Icon/pin', 'kp'), swappedBy: 'iconSwap' }, 'icon/icon': glyph } }),
    form: one('Form', { anatomy: { field: { kind: 'instance', parent: 'root', component: 'Field', key: 'kf', with: { 'Icon swap': 'Avatar' }, withKeys: { 'Icon swap': 'ka' }, order: 0 }, 'field/icon': { kind: 'instance', parent: 'field', component: 'Avatar', key: 'ka', order: 0 } } }),
  };
  stored.avatar.figma = { key: 'ka' }; stored.field.figma = { key: 'kf' };
  const css = (repo, f) => fs.readFileSync(path.join(repo, 'styles', `${f}.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const run = (framework, naming, extra = () => {}) => {
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'to-code-own-icons-')), comps = path.join(repo, 'components');
    const icons = path.join(comps, 'icon', 'icons');
    fs.mkdirSync(icons, { recursive: true });
    for (const s of ['16', '20']) fs.writeFileSync(path.join(icons, `pin-${s}.svg`), '<svg viewBox="0 0 16 16"><path d="M1 1h14v13H1z"/></svg>');
    fs.writeFileSync(path.join(comps, 'icon', 'icon.php'), "<?php\n$size = (string)($size ?? '20');\n$name = (string)($name ?? '');\n$file = __DIR__ . '/icons/' . $name . '-' . $size . '.svg';\n?>\n");
    fs.writeFileSync(path.join(repo, 'tokens.json'), JSON.stringify({ _meta: { sources: { L: { file: 'UI library', owns: { icons: ['pin'], iconPage: 'Icon' } } } } }));
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ ...(framework && { framework }), paths: { tokens: 'tokens.json', components: 'components', componentStyles: 'styles', icons: 'components/icon/icons' }, styles: { naming } }));
    for (const [f, c] of Object.entries(stored)) { fs.mkdirSync(path.join(comps, f)); fs.writeFileSync(path.join(comps, f, 'contract.json'), JSON.stringify(c)); }
    extra(comps);
    const tool = (x) => execFileSync(process.execPath, [new URL(`./${x}.mjs`, import.meta.url).pathname, '--repo', repo], { stdio: 'pipe' });
    tool('to-code'); if (framework) tool('to-markup');
    return repo;
  };
  const CLS = { kind: 'class', prefix: 'ds-', part: '__' }, EL = { kind: 'element', prefix: 'ds-' };
  for (const [framework, naming, file] of [['react', CLS, (f) => `${f}.tsx`], ['web-components', EL, (f) => `${f}.js`], ['kirby', EL, (f) => `${f}.php`]]) {
    const repo = run(framework, naming);
    try {
      const has = (f, id) => new RegExp(naming === CLS ? `ds-${f}__${id}(?![\\w-])` : `data-part["']?\\s*[=:,]\\s*["']${id}["']`);
      const sheet = (f) => css(repo, f), markup = (f) => fs.readFileSync(path.join(repo, 'components', f, file(f)), 'utf8');
      const all = (f) => (naming === CLS ? [...sheet(f).matchAll(new RegExp(`ds-${f}__([\\w-]+)`, 'g'))] : [...sheet(f).matchAll(/data-part=["']?([\w-]+)/g)]).map((m) => m[1]);
      const glyphs = (f) => all(f).filter((id) => id === 'icon-icon');
      ok(`${framework}: the sheet writes no rule under the project's own icon, which the markup draws whole; the icon's own and the empty image's stay`,
        glyphs('avatar').length === 0 && has('avatar', 'icon').test(sheet('avatar')) && has('avatar', 'image').test(sheet('avatar'))
        && all('avatar').every((id) => has('avatar', id).test(markup('avatar').replace(/\/\*[\s\S]*?\*\//g, ''))), sheet('avatar'));
      ok(`${framework}: an icon paths.icons holds no file for is drawn from its layers, and keeps their rules`, glyphs('badge').length > 0 && has('badge', 'icon-icon').test(markup('badge')), sheet('badge') + markup('badge'));
      if (framework !== 'kirby') ok(`${framework}: one whose place a holder's content takes is drawn open while nothing is passed, and keeps its layers' rules`, glyphs('field').length > 0 && has('field', 'icon-icon').test(markup('field')), sheet('field') + markup('field'));
    } finally { fs.rmSync(repo, { recursive: true, force: true }); }
  }
  const repo = run(null, CLS), hand = run('react', CLS, (comps) => fs.writeFileSync(path.join(comps, 'avatar', 'avatar.tsx'), 'export const Avatar = 1;\n'));
  try {
    ok('a repo that names no framework, and markup written by hand no mapping reads: nothing says the icon is drawn whole, so its layers\' rules stay',
      /ds-avatar__icon-icon\b/.test(css(repo, 'avatar')) && /ds-avatar__icon-icon\b/.test(css(hand, 'avatar')), css(repo, 'avatar'));
  } finally { for (const r of [repo, hand]) fs.rmSync(r, { recursive: true, force: true }); }
}
{ // a layer scaled with its parent is written as shares of it (rules.mjs share); a variant whose shares differ from the
  // base's only by the design's float noise (1.9999994 of 24 against 2.6666667 of 32: 8.333331% and 8.333333%) is still
  // written at its own (rules.mjs sameDecl, exact), as is one that moves the box by more
  const mk = (x) => ({ kind: 'graphic', parent: 'root', background: 'Fill', absolute: { x, y: x }, width: 20, height: 20, constraints: { horizontal: 'scale', vertical: 'scale' } });
  const c = { component: 'Dot', folder: 'dot', props: { size: { type: 'enum', values: ['sm', 'lg', 'xl'], default: 'sm' } },
    anatomy: { root: { kind: 'container', width: 24, height: 24 }, g: mk(1.9999994) },
    variants: [{ when: { size: 'lg' }, set: { 'root.width': 32, 'root.height': 32, 'g.absolute': { x: 2.6666667, y: 2.6666667 }, 'g.width': 26.666666, 'g.height': 26.666666 } },
      { when: { size: 'xl' }, set: { 'root.width': 32, 'root.height': 32, 'g.absolute': { x: 2.7, y: 2.7 }, 'g.width': 26.666666, 'g.height': 26.666666 } }] };
  const css = toCss(c, 'dot', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const lg = ruleAt(css, '.ds-dot:where([data-size="lg"]) > .ds-dot__g'), xl = ruleAt(css, '.ds-dot:where([data-size="xl"]) > .ds-dot__g');
  // (no-guess row 89: the design's own number is written, never dropped as near enough to the base's)
  ok('a variant whose shares differ from the base\'s by float noise alone writes them as the design states them; one that moves the box does too', /^8\.333333%$/.test(lg['inset-inline-start'] || '') && /^8\.4375%$/.test(xl['inset-inline-start'] || '') && selfCheck(c).length === 0, css);
}
{ // review of the opened icon's colour (2026-12-01): a glyph's literal colour stays a literal on the icon, open or closed; its
  // opacity goes on the icon too, times the icon's own (rules.mjs heldOpacity), and off the glyph, so a project's svg takes it
  const box = { width: 9, height: 6.5, absolute: { x: 1.5, y: 2.75 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const mk = (g, i = {}) => ({ component: 'Tock', folder: 'tock', props: {}, variants: [],
    anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, mark: { kind: 'instance', parent: 'root', component: 'Glyph/check', key: 'k1', width: 12, height: 12, ...i }, 'mark/icon': { kind: 'graphic', parent: 'mark', order: 0, ...box, ...g } } });
  const N = { naming: { kind: 'class', prefix: 'ds-', part: '__' } };
  const rule = ruleAt;
  const hex = mk({ background: '#ff0000' }), open = toCss(hex, 'tock', { ...N, library: { Tock: hex } }), closed = toCss(hex, 'tock', { ...N, mains: () => null });
  ok('a glyph\'s literal colour is the icon\'s color as a literal, drawn open or closed', rule(open, '.ds-tock > .ds-tock__mark')['color'] === '#ff0000' && rule(closed, '.ds-tock > .ds-tock__mark')['color'] === '#ff0000' && !setsValue(open, /var\(--ff0000\)/) && !setsValue(closed, /var\(--ff0000\)/), open + closed);
  const dim = mk({ background: 'Icon/strong', opacity: 0.5 }, { opacity: 0.8 }), dcss = toCss(dim, 'tock', { ...N, library: { Tock: dim } });
  ok('an opened icon\'s glyph opacity goes on the icon, times its own, and off the glyph', rule(dcss, '.ds-tock > .ds-tock__mark')['opacity'] === '0.4' && !('opacity' in rule(dcss, '.ds-tock > .ds-tock__mark > .ds-tock__icon')) && selfCheck(dim).length === 0, dcss);
}
{ // and an override of that glyph's opacity from a component placing the held one goes on the icon too, times the icon's
  // own, never on the glyph (review, 2026-12-01)
  const box = { width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const tip = { component: 'Tip', folder: 'tip', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, info: { kind: 'instance', parent: 'root', component: 'Info', width: 16, height: 16, opacity: 0.8 }, 'info/v': { kind: 'graphic', parent: 'info', background: 'Icon/soft', opacity: 0.5, ...box } }, variants: [] };
  const host = { component: 'Box', folder: 'box', props: { off: { type: 'boolean', default: false }, dim: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tip: { kind: 'instance', parent: 'root', component: 'Tip' }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', width: 16, height: 16, opacity: 0.8 }, 'tip/info/v': { kind: 'graphic', parent: 'tip/info', background: 'Icon/soft', opacity: 0.5, ...box } },
    variants: [{ when: { off: true }, set: { 'tip/info/v.opacity': 0.3 } }, { when: { off: true, dim: true }, set: { 'tip/info.opacity': 0.6 } }] };
  const N = { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: tip, Box: host } };
  const css = toCss(host, 'box', N), tcss = toCss(tip, 'tip', N);
  ok('a held icon\'s glyph opacity overridden by its placer goes on the icon, times the icon\'s own (one on the icon times the glyph\'s); the held sheet\'s icon says the product',
    has(css, /data-off[^{]*> \.ds-tip__info$/, { 'opacity': '0.24' }) && has(css, /data-dim[^{]*> \.ds-tip__info$/, { 'opacity': '0.18' }) && !sets(css, 'opacity', /ds-tip__v$/) && has(tcss, /\.ds-tip__info$/, { 'opacity': '0.4' }) && !sets(tcss, 'opacity', /\.ds-tip__v$/), css + tcss);
}
{ // one answer for both sheets (review round 2, 2026-12-01): a glyph's opacity moves onto its icon only where every opacity
  // involved (the icon's, the glyph's, an override's) is a number; else it stays where it is on both, and the sheet says so
  const box = { width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const STAYS = /a glyph's opacity stays on the glyph: a project's svg won't render it on [^;.]*v/;
  const pair = (iconOp, set) => {
    const tip = { component: 'Tip', folder: 'tip', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, info: { kind: 'instance', parent: 'root', component: 'Info', width: 16, height: 16, opacity: iconOp }, 'info/v': { kind: 'graphic', parent: 'info', background: 'Icon/soft', opacity: 0.5, ...box } }, variants: [] };
    const host = { component: 'Box', folder: 'box', props: { off: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tip: { kind: 'instance', parent: 'root', component: 'Tip' }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', width: 16, height: 16, opacity: iconOp }, 'tip/info/v': { kind: 'graphic', parent: 'tip/info', background: 'Icon/soft', opacity: 0.5, ...box } },
      variants: [{ when: { off: true }, set }] };
    const N = { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: tip, Box: host } };
    const M = heldOf(N.library), opened = (x) => openForeign(x, N.library);
    ok(`…the sheets rebuild every declaration (${JSON.stringify(set)})`, selfCheck(opened(tip), undefined, M).length === 0 && selfCheck(opened(host), undefined, M).length === 0, JSON.stringify([selfCheck(opened(tip), undefined, M), selfCheck(opened(host), undefined, M)]));
    return { tip: toCss(tip, 'tip', N), box: toCss(host, 'box', N) };
  };
  // (through the held component's hook on the instance: its part named alone, sheetRules' reading of the hook)
  const off = (css, sel) => (ruleAt(css, new RegExp(`:where\\(\\[data-off\\]:not\\(\\[data-off="false"\\]\\)\\) > \\.ds-box__tip > ${sel.split(' > ').pop().replace(/[.>]/g, '\\$&')}$`)));
  const own = (css, sel) => ruleAt(css, `.ds-tip > ${sel}`);
  // (1) a token on the held icon, a number override on the glyph: nothing moves on either sheet; both say so
  const p1 = pair('Opacity/80', { 'tip/info/v.opacity': 0.3 });
  ok('a held icon whose opacity is a token keeps its glyph\'s opacity on the glyph, on its own sheet and its placer\'s, and both say so',
    own(p1.tip, '.ds-tip__info').opacity === 'var(--opacity-80)' && own(p1.tip, '.ds-tip__info > .ds-tip__v').opacity === '0.5' && off(p1.box, '.ds-tip__info > .ds-tip__v').opacity === '0.3' && !('opacity' in off(p1.box, '.ds-tip__info')) && STAYS.test(p1.tip) && STAYS.test(p1.box), p1.tip + p1.box);
  // (2) the same, the icon overridden with a number too: still nothing moves (the held sheet's glyph keeps its own)
  const p2 = pair('Opacity/80', { 'tip/info/v.opacity': 0.3, 'tip/info.opacity': 0.6 });
  ok('…and with the icon overridden by a number: the icon 0.6, the glyph 0.3, each where it is, said',
    off(p2.box, '.ds-tip__info').opacity === '0.6' && off(p2.box, '.ds-tip__info > .ds-tip__v').opacity === '0.3' && STAYS.test(p2.box), p2.box);
  // (3) a number on the held icon (its sheet moved the glyph's), a token override on the glyph: the icon back to its own
  // number, the token on the glyph, said
  const p3 = pair(0.8, { 'tip/info/v.opacity': 'Opacity/30' });
  ok('…a number on the held icon, a token override on its glyph: the icon its own 0.8, the token on the glyph, said',
    own(p3.tip, '.ds-tip__info').opacity === '0.4' && !('opacity' in own(p3.tip, '.ds-tip__info > .ds-tip__v')) && off(p3.box, '.ds-tip__info').opacity === '0.8' && off(p3.box, '.ds-tip__info > .ds-tip__v').opacity === 'var(--opacity-30)' && STAYS.test(p3.box), p3.tip + p3.box);
}
{ // review round 3 (2026-12-01): the pair is read from the held component at the props the instance places it at, so an
  // icon opacity a variant of it sets is the one multiplied, never its defaults'
  const box = { width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const tip = { component: 'Tip', folder: 'tip', props: { quiet: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, info: { kind: 'instance', parent: 'root', component: 'Info', width: 16, height: 16, opacity: 0.8 }, 'info/v': { kind: 'graphic', parent: 'info', background: 'Icon/soft', opacity: 0.5, ...box } },
    variants: [{ when: { quiet: true }, set: { 'info.opacity': 0.4 } }] };
  const host = { component: 'Box', folder: 'box', props: { off: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tip: { kind: 'instance', parent: 'root', component: 'Tip', with: { quiet: true } }, 'tip/info': { kind: 'instance', parent: 'tip', component: 'Info', width: 16, height: 16, opacity: 0.4 }, 'tip/info/v': { kind: 'graphic', parent: 'tip/info', background: 'Icon/soft', opacity: 0.5, ...box } },
    variants: [{ when: { off: true }, set: { 'tip/info/v.opacity': 0.3 } }] };
  const css = toCss(host, 'box', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: tip, Box: host } });
  ok('a held icon\'s glyph opacity overridden by its placer is multiplied by the icon\'s opacity at the props it is placed at, not its defaults\'',
    has(css, /data-off[^{]*> \.ds-tip__info$/, { 'opacity': '0.12' }) && !holds(css, 'opacity', '0.24'), css.split('\n').filter((l) => /opacity|tip__info/.test(l)).join('\n'));
}
{ // review round 3, second pass: an icon whose layer name is not its id (info, named `Status icon`, placed as statusIcon) is
  // paired by the component's own id, so its glyph's overridden opacity still goes on the icon, times the icon's
  const box = { width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const tip = { component: 'Tip', folder: 'tip', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, info: { kind: 'instance', parent: 'root', name: 'Status icon', component: 'Info', width: 16, height: 16, opacity: 0.5 }, 'info/v': { kind: 'graphic', parent: 'info', background: 'Icon/soft', opacity: 0.5, ...box } }, variants: [] };
  const host = { component: 'Box', folder: 'box', props: { off: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, tip: { kind: 'instance', parent: 'root', component: 'Tip' }, 'tip/info': { kind: 'instance', parent: 'tip', name: 'Status icon', component: 'Info', width: 16, height: 16, opacity: 0.5 }, 'tip/info/v': { kind: 'graphic', parent: 'tip/info', background: 'Icon/soft', opacity: 0.5, ...box } },
    variants: [{ when: { off: true }, set: { 'tip/info/v.opacity': 0.2 } }] };
  const css = toCss(host, 'box', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: tip, Box: host } });
  ok('a renamed held icon\'s glyph opacity override goes on the icon, times the icon\'s own', has(css, /^\.ds-box:where\(\[data-off\][^{]*> \.ds-box__tip > \.ds-tip__info$/, { opacity: '0.1' }), css);
}
{ // another library's instance drawn open keeps its fixed size along its parent's flow, as Figma's fixed size does: it holds
  // only placed layers, so CSS's automatic minimum is 0 and it would shrink (a tile's radio icon drawn 4 wide, 2026-11-27)
  const d = (e) => new Map(declarations(e, { root: false, holds: true, row: true }, { token: (t) => t }).decls.map(([p, v]) => [p, v]));
  const open = d({ kind: 'container', foreign: true, width: 16, height: 16 }), own = d({ kind: 'container', width: 16, height: 16 });
  ok('an instance drawn open does not shrink below its size in its parent\'s flow; a frame of this component\'s is left as it was', open.get('flex-shrink') === '0' && !own.has('flex-shrink'), JSON.stringify([...open]));
}
// a fill the design names `currentColor` is CSS's own keyword, the colour the box inherits, never a token's custom property
{ const { tokenNames } = await import('./to-code.mjs');
  // covers to-code: css-currentcolor
  ok('a colour named currentColor is written as the keyword; a token as its custom property', tokenNames.token('currentColor') === 'currentColor' && tokenNames.token('color/currentcolor') === 'var(--color-currentcolor)');
  // (report 205c4d61: a filled button's chevron, bound to a library variable of that very name with a value per mode, drew black)
  const { withTokenNames: under } = await import('./to-code.mjs'), { currentColorTokenOf } = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const names = (s) => under({ anatomy: {} }, s, () => tokenNames.token('currentColor')).out;
  ok('…but where the library holds a variable of that very name, it is that variable, and the next component is not told so',
    names({ ...HOUSE, currentColorToken: 'currentColor' }) === 'var(--current-color)' && names({ ...HOUSE, currentColorToken: 'currentColor', prefixedTokens: ['x'] }) === 'var(--current-color)' && names(HOUSE) === 'currentColor' && tokenNames.token('currentColor') === 'currentColor');
  ok('currentColorTokenOf: the variable of any collection named as the keyword, whole; none otherwise',
    currentColorTokenOf({ collections: { a: { values: { m: { 'color/x': '#000' } } }, h: { values: { primary: { currentColor: '#fff' } } } } }) === 'currentColor' && currentColorTokenOf({ collections: { a: { values: { m: { 'color/currentcolor': '#000' } } } } }) === null && currentColorTokenOf(null) === null); }
// a placeholder a slot swaps, a drawing alone the library holds (a Slot), is drawn as the mark to-markup leaves for it:
// no sheet of the drawing's own lays that mark out, so the layout the instance states is written on it whole, its
// direction and alignment beside its padding (a banner's slot read back with no direction, 2026-11-28)
{ const { byComponentName } = require('./derive.cjs');
  const slot = { contract: 1, component: 'Slot', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'center', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 204, height: 40 }, background: { kind: 'graphic', parent: 'root', background: 'C/slot' } }, variants: [] };
  const lay = { direction: 'row', gap: 0, align: 'start', crossAlign: 'center', padding: { top: 6, end: 12, bottom: 6, start: 12 } };
  const host = { contract: 1, component: 'Banner', props: { slot: { type: 'instance', swaps: ['slot'] } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 } }, slot: { kind: 'instance', parent: 'root', component: 'Slot', layout: lay, width: 'fill', height: 20 } }, variants: [] };
  const d = drawn(host, {}, byComponentName([slot, host])).slot.decls, v = (p) => (d.get(p) || {}).v;
  ok('a slot\'s placeholder drawing, drawn as a mark, is laid out as its instance states', v('display') === 'flex' && v('flex-direction') === 'row' && v('justify-content') === 'flex-start' && v('align-items') === 'center', JSON.stringify([...d]));
  const placed = { ...host, props: {} };
  const d2 = drawn(placed, {}, byComponentName([slot, placed])).slot.decls;
  ok('a drawing placed by no swap is its own component, laid out by its own sheet: no layout written on the instance', !d2.has('display'), JSON.stringify([...d2]));
  // (its own colour, the drawing's glyph: said on a rule keyed to its mark, never on the part's own rule, so a reading
  // tells the drawing's own colour from an override this component writes on the part; 2026-12-10, a library's Slot in
  // eight components' slots read back as the holder's colour)
  const sheet = toCss(host, 'banner', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: byComponentName([slot, host]) });
  ok('a swapped drawing\'s own glyph colour is written on a rule keyed to its mark (data-icon), not on the part\'s own rule',
    has(sheet, /> \.ds-banner__slot:where\(\[data-icon="Slot"\]\)$/, { color: 'var(--c-slot)' }) && !sets(sheet, 'color', /> \.ds-banner__slot$/) && selfCheck(host, undefined, byComponentName([slot, host])).length === 0, sheet);
  // (an override of that colour, the design's own glyph colour recorded on the part, stays on the part's rule)
  const over = { ...host, anatomy: { ...host.anatomy, 'slot/background': { kind: 'graphic', parent: 'slot', background: 'C/other' } } };
  const sheetO = toCss(over, 'banner', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: byComponentName([slot, over]) });
  ok('…and an override of it stays on the part\'s own rule', has(sheetO, /> \.ds-banner__slot$/, { color: 'var(--c-other)' }) && !/data-icon/.test(sheetO), sheetO);
  // (a variant's override of it on the part beats the drawing's own, its key weighing nothing: review of 2026-12-10)
  { const toned = { ...host, props: { ...host.props, tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } }, variants: [{ when: { tone: 'b' }, add: { 'slot/background': { kind: 'graphic', parent: 'slot', background: 'C/other' } } }] };
    const css = toCss(toned, 'banner', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: byComponentName([slot, toned]) });
    const rules = sheetRules(css), own = rules.findIndex((r) => /data-icon/.test(r.sel) && r.d.color === 'var(--c-slot)'), over = rules.findIndex((r) => /data-tone="b"/.test(r.sel) && r.d.color === 'var(--c-other)');
    ok('…and a variant\'s override, written after the drawing\'s own colour, wins over it: the mark\'s key adds no weight',
      own >= 0 && over > own && /:where\(\[data-icon="Slot"\]\)/.test(rules[own].sel), css); }
  // (a combination whose glyph keeps no colour, where another gives it one (from-code --second draws an icon's colour on
  // its one glyph), is the drawing's own colour there: said on the mark's rule, so a reading reads no override there;
  // 2026-12-19, a tag's icon read back as its drawing's colour taken from the design)
  { const toned = { ...host, props: { ...host.props, tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } }, anatomy: { ...host.anatomy, 'slot/background': { kind: 'graphic', parent: 'slot', background: 'C/other' } }, variants: [{ when: { tone: 'b' }, set: { 'slot/background.background': null } }] };
    const css = toCss(toned, 'banner', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: byComponentName([slot, toned]) });
    const rules = sheetRules(css), own = rules.findIndex((r) => /data-tone="b"/.test(r.sel) && /data-icon="Slot"/.test(r.sel) && r.d.color === 'var(--c-slot)');
    ok('…and a combination whose glyph keeps no colour where another gives it one says the drawing\'s own colour on the mark\'s rule there',
      own >= 0 && rules.some((r) => !/data-icon/.test(r.sel) && r.d.color === 'var(--c-other)'), css); } }
// an icon of another library inside a held component, its room about the glyph changed by this one (a split button's
// chevron padded 6 where the icon button pads it 4): that room is the mark's layout, which the held component's sheet
// writes on it, so the override is written too, never dropped as the placed instance's own look (2026-11-28)
{ const { byComponentName } = require('./derive.cjs');
  const pad = (n) => ({ direction: 'row', gap: 0, align: 'center', crossAlign: 'center', padding: { top: n, end: n, bottom: n, start: n } });
  const btn = { contract: 1, component: 'Btn', props: {}, anatomy: { root: { kind: 'container', layout: pad(0) }, icon: { kind: 'instance', parent: 'root', component: 'Mark', layout: pad(4), width: 'hug', height: 'hug' } }, variants: [] };
  const host = { contract: 1, component: 'Split', props: {}, anatomy: { root: { kind: 'container', layout: pad(0) }, btn: { kind: 'instance', parent: 'root', component: 'Btn' }, 'btn/icon': { kind: 'instance', parent: 'btn', component: 'Mark', layout: pad(6), width: 'hug', height: 'hug' } }, variants: [] };
  const d = drawn(host, {}, byComponentName([btn, host]))['btn/icon'], v = d && (d.decls.get('padding') || {}).v;
  ok('an unheld icon\'s room changed inside a held component is written on it', v === '0.375rem', JSON.stringify(d && [...d.decls])); }
// a line's square cap: its stroke runs half its weight past each end, drawn as the edge's box shadowed that far along
// the line each way (a text field's caret, 16 tall in the box and 17 inked, 2026-11-28); a round one no CSS draws, said
{ const v = decl({ kind: 'graphic', width: 0, height: 16, border: { color: 'C/caret', width: 1, align: 'center', cap: 'square' } }, {});
  const h = decl({ kind: 'graphic', width: 16, height: 0, border: { color: 'C/caret', width: 2, cap: 'square' } }, {});
  ok('a line\'s square cap is its edge shadowed half its weight along the line each way',
    v['border-left'] === '1px solid var(--c-caret)' && v['box-shadow'] === '0 calc(1px / -2) 0 0 var(--c-caret), 0 calc(1px / 2) 0 0 var(--c-caret)'
    && h['box-shadow'] === 'calc(2px / -2) 0 0 0 var(--c-caret), calc(2px / 2) 0 0 0 var(--c-caret)');
  const r = declarations({ kind: 'graphic', width: 0, height: 16, border: { color: 'C/caret', width: 1, cap: 'round' } }, {}, names);
  ok('…and a round one is said unread, no shadow drawn for it', r.unread.some((u) => /cap/.test(u)) && !r.decls.some(([p]) => p === 'box-shadow')); }
// a centred stroke all round at a width not whole: two rings, half each, never an outline Chrome snaps to whole px (a
// spinner's 1.4933 arc drawn 1, 2026-11-28); a whole one stays the outline
{ const f = decl({ kind: 'graphic', width: 20, height: 20, border: { color: 'C/arc', width: 1.4933, align: 'center' } }, {});
  const whole = decl({ kind: 'graphic', width: 20, height: 20, border: { color: 'C/arc', width: 2, align: 'center' } }, {});
  // covers to-code: stroke-center
  ok('a centred stroke of a width not whole is an inset and an outer ring of half its width; a whole one an outline',
    f['box-shadow'] === 'inset 0 0 0 calc(1.4933px / 2) var(--c-arc), 0 0 0 calc(1.4933px / 2) var(--c-arc)' && f.outline === '1.4933px solid transparent'
    && whole.outline === '2px solid var(--c-arc)' && !('box-shadow' in whole), JSON.stringify(f)); }
// an override inside a placed component one layer sets and a later one drops, where the component draws none there:
// the later combination says it back (unset), or the earlier rule's override stands (a dropdown's list item kept its
// focus ring where the design drops it, 2026-11-28)
{ const { byComponentName } = require('./derive.cjs');
  const ring = { color: 'L/sel', sides: { top: 0, end: 0, bottom: 1, start: 0 }, align: 'outside' };
  const item = { contract: 1, component: 'Item', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const list = { contract: 1, component: 'List', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, item: { kind: 'instance', parent: 'root', component: 'Item' } }, variants: [] };
  const m = { contract: 1, component: 'M', props: { open: { type: 'boolean', default: false }, size: { type: 'enum', values: ['md', 'xs'], default: 'md' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'column' } }, list: { kind: 'instance', parent: 'root', component: 'List' }, 'list/item': { kind: 'instance', parent: 'list', component: 'Item' } },
    variants: [{ when: { open: true }, set: { 'list/item.border': ring } }, { when: { open: true, size: 'xs' }, set: { 'list/item.border': null } }] };
  const mains = byComponentName([item, list, m]);
  const css = toCss(m, 'm', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains });
  ok('an override inside a placed component a later combination drops is said back there', has(css, /\[data-size="xs"\]\) > \.ds-m__list > \.ds-list__item-root$/, { 'box-shadow': 'unset' }) && selfCheck(m, rulesOf(m, mains).rules, mains).length === 0, css); }
// an effect with no style, its layers recorded: each shadow a box-shadow layer, inset for an inner one, in px, its colour a
// token where it names one; a blur its filter at half its radius (2026-12-11, S2 F26; said unread before)
{ const d = declarations({ kind: 'container', shadow: { layers: [{ type: 'INNER_SHADOW', x: 0, y: 1, blur: 3, spread: 2, color: 'Shadow/inner' }, { type: 'DROP_SHADOW', x: 0, y: 2.5, blur: 6, spread: 0, color: 'rgb(0 0 0 / 0.25)' }, { type: 'LAYER_BLUR', blur: 4 }] } }, {}, names);
  const v = Object.fromEntries(d.decls.map(([p, x]) => [p, x]));
  // covers to-code: drop-shadow inner-shadow shadow-multiple shadow-spread
  ok('an effect with no style is drawn layer by layer as box-shadow, a blur as its filter',
    v['box-shadow'] === '0 2.5px 6px 0 rgb(0 0 0 / 0.25), inset 0 1px 3px 2px var(--shadow-inner)' && v.filter === 'blur(2px)' && !d.unread.length, JSON.stringify(d)); }
// a shadow layer blended other than NORMAL (snapshot 0.135.0's effect blendMode): drawn, and its blend said unread, as no
// box-shadow layer carries a blend mode (CSS Backgrounds 3 box-shadow); NORMAL, Figma's default, says nothing (2026-12-20)
{ const lay = (blendMode) => declarations({ kind: 'container', shadow: { layers: [{ type: 'INNER_SHADOW', x: 0, y: 0, blur: 4, spread: 0, color: 'rgb(0 0 0 / 0.05)', ...(blendMode && { blendMode }) }] } }, {}, names);
  const m = lay('MULTIPLY'), n = lay('NORMAL');
  ok('a shadow layer\'s blend mode no box-shadow draws is said, the shadow drawn', m.decls.some(([p, x]) => p === 'box-shadow' && x === 'inset 0 0 4px 0 rgb(0 0 0 / 0.05)') && m.unread.some((u) => /^shadow\.blendMode \(multiply/.test(u)) && !n.unread.length, JSON.stringify([m, n])); }
// an angular gradient stroke outside, all round, is drawn by the part's ::after as a conic ring, drawn square on a box
// width / height times taller and scaled back (figma-fact:angular-gradient-sweep), the seam's blend at 0 and 360deg;
// two paints, two layers; a stretched transform stays said (2026-12-20)
{ const paint = { type: 'GRADIENT_ANGULAR', transform: [[0, 1, 0], [-1, 0, 1]], stops: [{ position: 0.12, color: '#82b536' }, { position: 0.93, color: '#ffa900' }] };
  const e = (p) => ({ kind: 'graphic', width: 200, height: 100, radius: 8, absolute: { x: 0, y: 0 }, border: { color: [p, p], align: 'outside', width: 2 } });
  const d = declarations(e(paint), { pseudo: true }, names), a = Object.fromEntries(d.after || []);
  const bad = declarations(e({ ...paint, transform: [[2, 0, 0], [0, 1, 0]] }), { pseudo: true }, names);
  ok('an angular gradient stroke outside is a conic ring on the ::after, square and scaled back', a.background === 'conic-gradient(from 180deg at 50% 50%, #d1ad14 0deg, #82b536 12%, #ffa900 93%, #d1ad14 360deg) border-box, conic-gradient(from 180deg at 50% 50%, #d1ad14 0deg, #82b536 12%, #ffa900 93%, #d1ad14 360deg) border-box'
    && a.transform === 'scaleY(0.5)' && a.padding === '4px 2px' && a['border-radius'] === '10px / 20px' && a.height === '208px' && a.top === '-54px' && a['mask-composite'] === 'exclude' && !d.unread.length && !Object.fromEntries(d.decls).outline
    && !bad.after && bad.unread.some((u) => /stretches/.test(u)), JSON.stringify([d, bad])); }
// 2026-12-23: every length and colour that ring writes says what made it, as any other the sheet works out
{ const paint = { type: 'GRADIENT_ANGULAR', transform: [[0, 1, 0], [-1, 0, 1]], stops: [{ position: 0.12, color: '#82b536' }, { position: 0.93, color: '#ffa900' }] };
  const css = (p) => toCss({ component: 'Lit', props: {}, anatomy: { root: { kind: 'container', width: 300, height: 200 }, glow: { kind: 'graphic', parent: 'root', order: 0, width: 200, height: 100, radius: 8, absolute: { x: 40, y: 50 }, border: { color: p, align: 'outside', width: 2 } } }, variants: [] }, 'lit');
  const ring = (p) => (/::after \{([^}]*)\}/.exec(css(p)) || [])[1] || '', bare = ring(paint).split('\n').filter((l) => /\dpx|#[0-9a-f]{3}/.test(l) && !/\/\*/.test(l));
  const whole = { ...paint, stops: [{ position: 0, color: '#82b536' }, { position: 1, color: '#ffa900' }] };
  ok('an angular stroke\'s ring says why each of its lengths and colours is one, the seam\'s blend only where it adds one', /left: -2px; \/\* out by the stroke's width/.test(ring(paint)) && !bare.length
    && /background: [^;]*; \/\*[^*]*blend/.test(ring(paint)) && /background: [^;]*; \/\* no token in the design \*\//.test(ring(whole)), css(paint)); }
// review of e0245c162 (2026-12-20): a box that clips cuts its own ::after away, so its ring outside stays said; the
// reader drops each seam stop the writer added on its own, written in degrees (a first stop at 0 and a last short of 1:
// one at 360deg alone)
{ const { angularRingRead } = await import('./rules.mjs');
  const p = { type: 'GRADIENT_ANGULAR', transform: [[0, 1, 0], [-1, 0, 1]], stops: [{ position: 0, color: '#82b536' }, { position: 0.9, color: '#ffa900' }] };
  const e = { kind: 'graphic', width: 200, height: 100, radius: 8, absolute: { x: 0, y: 0 }, border: { color: p, align: 'outside', width: 2 } };
  const clipped = declarations({ ...e, overflow: 'hidden' }, { pseudo: true }, names), a = Object.fromEntries(declarations(e, { pseudo: true }, names).after || []);
  const back = angularRingRead({ image: a.background.replace(/ border-box$/, ''), left: -2, padLeft: 2, padTop: 4, transform: 'matrix(1, 0, 0, 0.5, 0, 0)' }, 200, 100);
  ok('…a box that clips keeps its angular stroke said; a lone seam stop at 100% is dropped on reading',
    !clipped.after && clipped.unread.some((u) => /clips/.test(u)) && /#82b536 0%, #ffa900 90%, #82b536 360deg\)/.test(a.background) && !!back && JSON.stringify(back.color.stops) === JSON.stringify(p.stops), JSON.stringify([clipped, a.background, back])); }
// a box ringed at focus by a box of its own (its ::after) beside its own conic ring there: the focus ring keeps the
// ::after, whichever part is drawn first, the conic said, and nothing of the ring's ::after carries into focus (its unsets
// written before the ring's own, so `inset` sets the `left` and `top` they unset: review of aefbb87b1)
{ const state = { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const ang = { type: 'GRADIENT_ANGULAR', transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }] };
  const css = toCss({ component: 'Sq', props: { state }, anatomy: { root: { kind: 'container', width: 80, height: 40, background: 'Bg', border: { color: ang, align: 'outside', width: 2 } } },
    variants: [{ when: { state: 'focus' }, add: { ring: { kind: 'graphic', parent: 'root', position: 'absolute', absolute: { x: -4, y: -4, end: -4, bottom: -4 }, constraints: { horizontal: 'stretch', vertical: 'stretch' }, border: { color: 'Focus', width: 2 }, shape: 'rectangle', radius: 4 } } }] }, 'sq', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  ok('…an angular stroke on a box a focus ring rings by its ::after is said there; the ring\'s ::after keeps nothing of the conic\'s',
    has(css, /^\.ds-sq::after$/, { 'mask-composite': 'exclude' }) && has(css, /focus-visible\)+::after$/, { outline: /^var\(--ds-ring/, padding: 'unset', mask: 'unset', background: 'unset', transform: 'unset', height: 'unset', left: 'unset', top: 'unset' })
    && /focus-visible\)+::after \{[^}]*left: unset;[^}]*top: unset;[^}]*inset: -4px;/.test(css) && /angular gradient stroke on a part whose ::after is the focus ring/.test(css), css); }
// where the caller draws a ::before (pseudo), the blended layers on top go there under mix-blend-mode, the box's own
// box-shadow keeps the rest and the box is positioned for it; a blend under a NORMAL layer stays said (2026-12-20)
{ const sh = (blendMode) => ({ type: 'INNER_SHADOW', x: 0, y: 0, blur: 4, spread: 0, color: 'rgb(0 0 0 / 0.05)', ...(blendMode && { blendMode }) });
  const d = declarations({ kind: 'container', shadow: { layers: [sh(), sh('MULTIPLY')] } }, { pseudo: true }, names);
  const v = Object.fromEntries(d.decls), b = Object.fromEntries(d.before || []);
  const under = declarations({ kind: 'container', shadow: { layers: [sh('MULTIPLY'), sh()] } }, { pseudo: true }, names);
  // covers to-code: shadow-blend
  ok('a blended shadow layer on top is drawn by a ::before in its blend', v['box-shadow'] === 'inset 0 0 4px 0 rgb(0 0 0 / 0.05)' && v.position === 'relative' && b['box-shadow'] === 'inset 0 0 4px 0 rgb(0 0 0 / 0.05)' && b['mix-blend-mode'] === 'multiply' && b.inset === '0' && !d.unread.length
    && !under.before && under.unread.some((u) => /^shadow\.blendMode/.test(u)), JSON.stringify([d, under])); }
// a gradient stroke: a border painted by border-image where it takes room, all round, square; any other said, never one
// colour or a var(--object-object) (2026-11-28)
{ const g = { type: 'GRADIENT_LINEAR', angle: 90, transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: 'rgb(255 0 0)' }, { position: 1, color: 'rgb(0 0 255)' }] };
  const v = (d) => Object.fromEntries(d.decls.map(([p, x]) => [p, x]));
  const inLayout = declarations({ kind: 'container', width: 40, height: 20, border: { color: g, width: 2, inLayout: true } }, {}, names);
  const ring = declarations({ kind: 'container', width: 40, height: 20, border: { color: g, width: 2 } }, {}, names);
  const word = declarations({ kind: 'container', border: { color: 'GRADIENT_ANGULAR', width: 1 } }, {}, names);
  // covers to-code: stroke-gradient
  ok('a gradient stroke in the layout is a border painted by border-image; off it, or one with no stops, is said',
    v(inLayout).border === '2px solid transparent' && v(inLayout)['border-image'] === 'linear-gradient(90deg, rgb(255 0 0) 0%, rgb(0 0 255) 100%) 1'
    && !('box-shadow' in v(ring)) && !('outline' in v(ring)) && ring.unread.some((u) => /gradient stroke/.test(u))
    && word.unread.some((u) => /angular stroke recorded without its stops/.test(u)) && !JSON.stringify(word.decls).includes('object'), JSON.stringify([inLayout, ring, word])); }
// two overlapping shadows, red under blue in Figma (its array bottom first): box-shadow lists blue first, on top (2026-11-28)
{ const d = declarations({ kind: 'container', shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 0, spread: 2, color: 'rgb(255 0 0)' }, { type: 'DROP_SHADOW', x: 0, y: 2, blur: 0, spread: 2, color: 'rgb(0 0 255)' }] } }, {}, names);
  const v = Object.fromEntries(d.decls.map(([p, x]) => [p, x]));
  // covers to-code: shadow-multiple
  ok('overlapping shadows keep Figma\'s stacking: its last layer is box-shadow\'s first', v['box-shadow'] === '0 2px 0 2px rgb(0 0 255), 0 2px 0 2px rgb(255 0 0)', v['box-shadow']); }
// a gradient stroke a stop of which names no colour is said, never dropped silently (2026-11-28)
{ const d = declarations({ kind: 'container', width: 4, height: 4, border: { color: { type: 'GRADIENT_LINEAR', angle: 90, transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: 'rgb(255 0 0)' }, { position: 1, color: undefined }] }, width: 1, inLayout: true } }, {}, names);
  ok('a gradient stroke whose stop names no colour is said unread', !d.decls.some(([p]) => /^border/.test(p)) && d.unread.some((u) => /names no colour/.test(u)), JSON.stringify(d)); }
// variable modes a pointer state sets (ruled 2026-11-28): the token build's declarations of each mode re-declared under
// the state's pseudo-class, `inherit` where the state takes the mode away; a mode the build declares nothing for stays
// the markup's gap
{ const c = { contract: 1, component: 'Lnk', props: { state: { type: 'enum', values: ['rest', 'press'], default: 'rest', role: 'interaction', pointer: ['press'], figma: 'State' }, tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } },
    anatomy: { root: { kind: 'container', modes: { ink: 'link' } } },
    variants: [{ when: { state: 'press' }, set: { 'root.modes': { ink: 'pressed' } } }, { when: { state: 'press', tone: 'b' }, set: { 'root.modes': null } }] };
  const t = { ...HOUSE, modeTokens: { ink: { link: [['--ink', 'var(--blue)']], pressed: [['--ink', 'var(--navy)']] } } };
  const css = toCss(c, 'lnk', { naming: ELEMENT, settings: t });
  // covers to-code: explicit-mode state-pressed var-alias
  ok('a mode a pointer state sets is the build\'s declarations under that state\'s pseudo-class; one it takes away, inherit',
    has(css, /:where\(:active\)$/, { '--ink': 'var(--navy)' }) && has(css, /:where\(:active\):where\(\[tone="b"\]\)$/, { '--ink': 'inherit' }) && !holds(css, '--ink', 'var(--blue)'), css);
  ok('…only where the build declares every mode the state sets', pointerModesOf(c, t).has('root') && !pointerModesOf(c, HOUSE).has('root')
    && !pointerModesOf(c, { ...HOUSE, modeTokens: { ink: { link: [['--ink', 'x']] } } }).has('root'));
  // (a key of the part's the build declares nothing under at any mode, a boolean collection's, draws nothing, so the
  // sheet states it instead: the part's modes of such keys at that state as its own custom property, key=mode as URL
  // search parameters in a CSS string, empty where the state takes them away; none where they are the rest's. 2026-12-18, a tile's focus)
  const two = { ...c, anatomy: { root: { kind: 'container', modes: { ink: 'link', flag: 'on' } } }, variants: [c.variants[0], { when: { state: 'press', tone: 'b' }, set: { 'root.modes': { ink: 'pressed', flag: 'off' } } }] };
  const twoCss = toCss(two, 'lnk', { naming: ELEMENT, settings: t }), mk = figmaModesProperty('root');
  ok('…a key the build declares nothing under is stated at the state as the part\'s own custom property, key=mode',
    mk === '--figma-modes-root' && holds(twoCss, '--ink', 'var(--navy)') && has(twoCss, /:where\(:active\)$/, { [mk]: '""' }) && has(twoCss, /:where\(:active\):where\(\[tone="b"\]\)$/, { [mk]: '"flag=off"' })
    && !sets(twoCss, mk, /^(?!.*:active)/) && JSON.stringify(pointerModesOf(two, t).get('root').stated) === '["flag"]' && pointerModesOf({ ...two, variants: c.variants }, t).has('root'), twoCss);
  ok('…and the markup names no gap there, but does where the build declares none', !/variable modes change/.test(toElement(c, 'lnk', { naming: ELEMENT, settings: t })) && /variable modes change/.test(toElement(c, 'lnk', { naming: ELEMENT })));
  // (a mode the build declares only under a media query, a theme's, would lose it re-declared: left the gap)
  const media = { ...HOUSE, modeTokens: { ink: { link: [['--ink', 'var(--blue)', null]], pressed: [['--ink', 'var(--navy)', '@media screen']] } } };
  ok('…never a mode the build declares under an at-rule, which a re-declaration would drop', !pointerModesOf(c, media).has('root') && !sets(toCss(c, 'lnk', { naming: ELEMENT, settings: media }), '--ink'));
  // (the sheet re-declares the build's own values, so a token rebuild that changes them changes the sheet: to-code
  // --check, project-check's componentStyles gate after its tokens gate, fails until the sheets are written again)
  const moved = { ...HOUSE, modeTokens: { ink: { link: [['--ink', 'var(--blue)']], pressed: [['--ink', 'var(--teal)']] } } };
  ok('…and a mode the token build declares otherwise is a sheet that differs, which the generated-sheet check sees', toCss(c, 'lnk', { naming: ELEMENT, settings: moved }) !== css);
}
// the layers in the order code-standard rule 4 gives them, declared before any rule, so the tokens lose to a component
{ const { BASE, centresAcross } = await import('./to-code.mjs'), { INLINE_SIGNS } = await import('./rules.mjs');
  // (the sign in the component's own sheet, as a project includes that and nothing else of the toolkit's; where the
  // contract centres a layer across, in its anatomy, added or set by a variant, never elsewhere)
  const k = (anatomy, variants = []) => ({ contract: 1, component: 'Sg', props: {}, anatomy: { root: { kind: 'container', width: 40, height: 40 }, ...anatomy }, variants });
  const dot = (h) => ({ dot: { kind: 'graphic', parent: 'root', width: 8, height: 8, position: 'absolute', absolute: { x: 16, y: 16 }, constraints: { horizontal: h, vertical: 'center' } } });
  const sheet = (x) => toCss(x, 'sg', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  // covers to-code: constraint-center
  ok('…the component\'s sheet sets the sign by :dir() where it centres a layer across, by its anatomy, a variant\'s add or set; the base and other sheets never',
    sheet(k(dot('center'))).includes(INLINE_SIGNS) && !sheet(k(dot('min'))).includes(INLINE_SIGNS) && !BASE.includes('--inline-sign')
    && centresAcross(k({}, [{ when: {}, add: dot('center') }])) && centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints.horizontal': 'center' } }]))
    && centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints': { horizontal: 'center', vertical: 'min' } } }])) && !centresAcross(k(dot('min'), [{ when: {}, set: { 'dot.constraints.vertical': 'center' } }])));
  ok('the base every sheet assumes declares the tokens layer first, then base, then components', /^@layer tokens, base, components;/.test(BASE)); }
{ // a name the token build writes per collection, named layer by layer by the collection the contract records; the
  // build's own names, from a real build of a snapshot (tools/tokens names.mjs prefixedIn)
  const { sheetAndGaps, withTokenNames } = await import('./to-code.mjs');
  const { writeDtcg } = await import('../tokens/from-snapshot.mjs');
  const { prefixedIn } = await import('../tokens/names.mjs');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const os = await import('node:os');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dtcg-'));
  writeDtcg({ _meta: { file: 'x', fileId: 'x' }, collections: {
    'Shades 1': { modes: ['Value'], values: { Value: { 'pill-fill': '#000000', 'pill-edge': '#111111' } }, alias: {} },
    'Shades 2': { modes: ['Value'], values: { Value: { 'pill-fill': '#ffffff', 'pill-edge': '#eeeeee' } }, alias: {} },
    Base: { modes: ['Value'], values: { Value: { 'Radius/sm': 4 } }, alias: {} },
  }, textStyles: [], paintStyles: [], effects: [] }, dir);
  const settings = { ...HOUSE, prefixedTokens: [...prefixedIn(dir)].sort() };
  fs.rmSync(dir, { recursive: true, force: true });
  // a pill whose fill comes from one collection when warm and the other when cool, and whose dot's edge from one only
  const v = (tone, col, rec = true) => ({ name: `Tone=${tone}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', fills: ['pill-fill'], ...(rec && { collections: { 'pill-fill': col } }),
    children: [{ name: 'Dot', type: 'ELLIPSE', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['pill-edge'], ...(rec && { collections: { 'pill-edge': 'Shades 2' } }) }] });
  const pill = (rec) => ({ ...derive({ name: 'Pill', id: '3:1', props: { Tone: ['Warm', 'Cool'] }, variants: [v('Warm', 'Shades 1', rec), v('Cool', 'Shades 2', rec)] }), folder: 'pill' });
  const named = sheetAndGaps(pill(true), 'pill', { settings });
  ok('variants binding one name from two collections are each named by their own layer\'s, and none is missing',
    /var\(--shades-1-pill-fill\)/.test(named.css) && /var\(--shades-2-pill-fill\)/.test(named.css) && /var\(--shades-2-pill-edge\)/.test(named.css) && !/var\(--pill-(fill|edge)\)/.test(named.css) && !named.missing.size, named.css);
  const old = sheetAndGaps(pill(false), 'pill', { settings });
  ok('…one whose stored spec records no collection is said, naming the component and the token, with the re-snapshot as the fix, never named by a guess',
    old.missing.get('pill-fill') === 'no collection recorded' && /Not named: Pill binds pill-fill, which the token build writes per collection, and its stored spec says no collection: take the snapshot again/.test(old.css) && !/shades-\d-pill/.test(old.css));
  ok('…a value written with no layer to hand takes the one collection the component binds the name from, and says two as two',
    withTokenNames(pill(true), settings, () => [tokenNames.token('pill-edge'), tokenNames.token('pill-fill')]).out.join() === 'var(--shades-2-pill-edge),var(--pill-fill)'
    && /Shades 1 and Shades 2/.test(withTokenNames(pill(true), settings, () => tokenNames.token('pill-fill')).missing.get('pill-fill')));
  { // 2026-11-28: a placed icon's glyph colour is named by the collection its own component's glyph layer records,
    // which the placing component's layers never do; each variant's own
    const dot = { contract: 1, component: 'Dot', props: { cool: { type: 'boolean', default: false, axis: true, figma: 'Cool' } },
      anatomy: { root: { kind: 'container' }, glyph: { kind: 'graphic', parent: 'root', background: 'pill-fill', collections: { 'pill-fill': 'Shades 1' } } },
      variants: [{ when: { cool: true }, set: { 'glyph.collections': { 'pill-fill': 'Shades 2' } } }] };
    const tag = { contract: 1, component: 'Tag', folder: 'tag', props: { cool: { type: 'boolean', default: false, axis: true, figma: 'Cool' } },
      anatomy: { root: { kind: 'container' }, dot: { kind: 'instance', parent: 'root', component: 'Dot', with: { Cool: 'False' } } },
      variants: [{ when: { cool: true }, set: { 'dot.with': { Cool: 'True' } } }] };
    const got = sheetAndGaps(tag, 'tag', { settings, naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Dot' ? dot : null) });
    ok('a placed icon\'s glyph colour takes the collection its component\'s glyph records, at the instance\'s props, and none is missing',
      has(got.css, /> \.ds-tag__dot$/, { 'color': 'var(--shades-1-pill-fill)' }) && has(got.css, /data-cool[^{]*> \.ds-tag__dot$/, { 'color': 'var(--shades-2-pill-fill)' }) && !got.missing.size, got.css); }
  { // 2026-12-19: an instance that binds its component root's fill name from another collection (derive's ownStyling
    // keeps it as the instance's own) is drawn by its own layer's collection, never the root's
    const chip = { contract: 1, component: 'Chip', props: {}, variants: [], anatomy: { root: { kind: 'container', background: 'pill-fill', collections: { 'pill-fill': 'Shades 2' } } } };
    const card = (cols) => ({ contract: 1, component: 'Card', folder: 'card', props: {}, variants: [], anatomy: { root: { kind: 'container' }, chip: { kind: 'instance', parent: 'root', component: 'Chip', background: 'pill-fill', collections: cols } } });
    const got = sheetAndGaps(card({ 'pill-fill': 'Shades 1' }), 'card', { settings, naming: { kind: 'class', prefix: 'ds-', part: '__' }, mains: (n) => (n === 'Chip' ? chip : null) });
    ok('an instance rebinding its component root\'s fill name from another collection is drawn by its own layer\'s, and none is missing',
      /background(-color)?: var\(--shades-1-pill-fill\)/.test(got.css) && !got.missing.size, got.css); }
  { // the same on a part the page swaps in its host: the swapped component's fill name rebound is written, as unswapped
    const fill = (component, col) => ({ contract: 1, component, folder: component.toLowerCase(), props: {}, variants: [], anatomy: { root: { kind: 'container', background: 'pill-fill', collections: { 'pill-fill': col } } } });
    const inst = (parent, component, own) => ({ kind: 'instance', parent, component, with: {}, ...own });
    const bar = { contract: 1, component: 'Bar', folder: 'bar', props: {}, variants: [], anatomy: { root: { kind: 'container' }, a: inst('root', 'Prim') } };
    const got = (component) => { const page = { contract: 1, component: 'Page', folder: 'page', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: inst('root', 'Bar'), 'bar/a': inst('bar', component, { background: 'pill-fill', collections: { 'pill-fill': 'Shades 1' } }) } };
      return sheetAndGaps(page, 'page', { settings, naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tip: fill('Tip', 'Shades 2'), Prim: fill('Prim', 'Shades 2'), Bar: bar, Page: page } }).css; };
    ok('a swapped part rebinding its component\'s fill name from another collection is written, as an unswapped one is',
      ['Prim', 'Tip'].every((x) => /__background(-color)?: var\([^,]+, var\(--shades-1-pill-fill\)\)/.test(got(x))), `${got('Prim')}\n${got('Tip')}`); }
  { // a collection the build numbered, and another library's copy it left out, named as the build writes them: the
    // slugs and prefixed names both from a real build (writeDtcg, then names.mjs slugsOf and prefixedIn)
    const { slugsOf } = await import('../tokens/names.mjs');
    const snap = { _meta: { file: 'x', fileId: 'x' }, collections: {
      Shades: { modes: ['Value'], values: { Value: { 'pill-edge': '#000000', 'pill-fill': '#000000' } }, alias: {} },
      'Shades 1': { modes: ['Value'], values: { Value: { 'pill-fill': '#ffffff' } }, alias: {} },
      '🌮 Shades': { remote: true, modes: ['Value'], values: { Value: { 'pill-edge': '#ff0000', 'pill-fill': '#000000' } }, alias: {} },
    }, textStyles: [], paintStyles: [], effects: [] };
    const d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'dtcg-'));
    writeDtcg(snap, d2);
    const built = { ...HOUSE, prefixedTokens: [...prefixedIn(d2)].sort(), collectionSlugs: slugsOf(snap, true) };
    fs.rmSync(d2, { recursive: true, force: true });
    const rv = (tone) => ({ ...v(tone, '🌮 Shades'), children: [{ ...v(tone, '🌮 Shades').children[0], collections: { 'pill-edge': '🌮 Shades' } }] });
    const remote = { ...derive({ name: 'Pill', id: '3:1', props: { Tone: ['Warm', 'Cool'] }, variants: [rv('Warm'), rv('Cool')] }), folder: 'pill' };
    const got = sheetAndGaps(remote, 'pill', { settings: built });
    ok('…a collection the build numbered is named by its number, and a copy it left out by the collection holding it (settings collectionSlugs)', built.collectionSlugs['🌮 Shades'] === 'shades-2' && /var\(--shades-2-pill-edge\)/.test(got.css) && /var\(--shades-pill-fill\)/.test(got.css) && !got.missing.size, got.css + JSON.stringify(built)); }
  { // the markup writes a token inline for a layer added inside a placed instance: by its layer's collection, and one it
    // could not name is a gap
    const badge = { component: 'Badge', folder: 'badge', props: {}, variants: [], anatomy: { root: { kind: 'container' } } };
    const added = (cols) => ({ component: 'Pill', folder: 'pill', props: {}, variants: [], anatomy: { root: { kind: 'container' }, badge: { kind: 'instance', parent: 'root', component: 'Badge' }, 'badge/extra': { kind: 'container', parent: 'badge', background: 'pill-fill', width: 4, height: 4, ...(cols && { collections: cols }) } } });
    const bad = toElement(added(null), 'pill', { settings, library: { Badge: badge } }), good = toElement(added({ 'pill-fill': 'Shades 1' }), 'pill', { settings, library: { Badge: badge } });
    ok('DELIBERATE (the markup\'s inline style and a gap note, which are element text, no sheet to read): …the markup names an inline token by its layer\'s collection, and carries one it could not name into its gaps',
      /background: var\(--shades-1-pill-fill\)/.test(good) && !/Pill binds/.test(good) && /frontend-build: Pill binds pill-fill, which the token build writes per collection/.test(bad), bad); }
  { const { selfDrawn } = await import('./site.mjs');
    const said = [], was = console.error; console.error = (x) => said.push(String(x));
    let second = [], cached = null;
    try {
      const c = pill(false), once = new Set();
      selfDrawn(c, { library: { Pill: c }, settings, said: once }); selfDrawn(c, { library: { Pill: c }, settings, said: once });
      const first = said.length;
      // (a second build in the same process says it again: one set per build, never one for the module)
      const { drawnAll } = await import('./site.mjs');
      drawnAll({ Pill: c }, { settingsOf: () => settings, dir: null }); second = said.slice(first);
      // (and a drawing taken from the cache says it too: drawn once into a cache, then taken from it)
      const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'drawn-'));
      drawnAll({ Pill: c }, { settingsOf: () => settings, dir: cache });
      const before = said.length, again = drawnAll({ Pill: c }, { settingsOf: () => settings, dir: cache });
      cached = { lines: said.slice(before), files: fs.readdirSync(cache).length, sheet: again.pill.sheet };
      fs.rmSync(cache, { recursive: true, force: true });
    } finally { console.error = was; }
    ok('…a drawing taken from the cache says it as a fresh one does', cached.files === 1 && cached.lines.length >= 1 && cached.lines.every((l) => /^site: Pill binds/.test(l)) && /Not named/.test(cached.sheet), JSON.stringify(cached));
    ok('…the self leg says it on stderr too, as to-code does, once a build however often it draws the component, and again in the next build', said.length >= 2 && said.every((l) => /^site: Pill binds pill-(fill|edge), which the token build writes per collection/.test(l)) && second.length >= 1 && new Set(second).size === second.length, said.join('\n')); }
  ok('…and without prefixed names a sheet is what it always was', toCss(pill(false), 'pill') === toCss(pill(true), 'pill')); }
// (last review of 2026-11-28: one reading of a variant's swap, its part, component and key, every variant's in order)
{ const { swapsOf, swapIn } = await import('./layers.mjs');
  const v1 = { when: { a: true }, set: { 'x.component': 'Button', 'x.key': 'k1', 'y.with': {} } }, v2 = { when: { b: true }, set: { 'y.component': 'Dot', 'z.component': null } };
  const got = swapsOf({ variants: [v1, v2] }).map(({ id, component, key }) => [id, component, key]);
  ok('a variant\'s swap is read once: its part, component and key, every variant\'s in order, a null set no swap',
    JSON.stringify(got) === '[["x","Button","k1"],["y","Dot",null]]' && swapIn(v1, 'x').key === 'k1' && swapIn(v2, 'z') === null && swapIn(v1, 'y') === null, JSON.stringify(got)); }
// (last review of 2026-11-28: a placed component the settings lookup gives nothing for is named by the holder's settings)
{ const { drawnAsOf, heldOf, HOUSE } = await import('./to-code.mjs');
  const GLOW = { ...HOUSE, pseudoClasses: { ...(HOUSE.pseudoClasses || {}), glow: ':hover' } };
  const link = { component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'glow'], default: 'rest', figmaValues: ['Rest', 'Glow'], role: 'interaction', pointer: ['glow'], figma: 'State' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const card = { component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' } }, anatomy: { root: { kind: 'container' }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } }, variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Glow' } } }] };
  ok('a placed component the settings lookup says nothing for is named by the holder\'s settings',
    JSON.stringify(drawnAsOf(card, { shown: true }, heldOf({ Card: card, Link: link }, () => undefined), GLOW).map((x) => x.pseudo)) === '["hover"]'); }
// (last review of 2026-11-28: a variant's swap is followed by its key: two contracts share a name, the key picking the
// one that holds a button; that row is never copied, the one the other key picks is)
{ const { pointerWithOf, heldOf } = await import('./to-code.mjs');
  const actionA = { component: 'Action', folder: 'action-a', figma: { key: 'kA' }, props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [] };
  const actionB = { component: 'Action', folder: 'action-b', figma: { key: 'kB' }, props: {}, anatomy: { root: { kind: 'container' }, d: { kind: 'instance', parent: 'root', component: 'Dot' } }, variants: [] };
  const dot = { component: 'Dot', folder: 'dot', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] };
  const button = under({ component: 'Button', folder: 'button', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, { elements: { Button: 'button' } });
  const row = (key) => ({ component: 'Row', folder: 'row', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' } }, anatomy: { root: { kind: 'container' }, s: { kind: 'instance', parent: 'root', component: 'Dot' } }, variants: [{ when: { on: true }, set: { 's.component': 'Action', 's.key': key } }] });
  const card = { component: 'Card', folder: 'card', props: { state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' } }, anatomy: { root: { kind: 'container' }, row: { kind: 'instance', parent: 'root', component: 'Row', with: { On: 'False' } } }, variants: [{ when: { state: 'focus' }, set: { 'row.with': { On: 'True' } } }] };
  const copied = (key) => { const c = { ...card }; return pointerWithOf(c, undefined, heldOf({ Card: c, Row: row(key), Action: actionA, 'Action#b': actionB, Dot: dot, Button: button })).has('row'); };
  ok('a variant\'s swap is followed by its key: the contract that key picks holding a button is never copied, the other is', !copied('kA') && copied('kB'), JSON.stringify([copied('kA'), copied('kB')])); }
// 2026-11-28: a placed component whose props a pointer state changes (pointerWithOf): copied per such state, its own
// pointer state aside (the browser's), an override inside it its copy's, never one swapped for another component
{ const { pointerWithOf, heldOf } = await import('./to-code.mjs');
  const link = { component: 'Link', folder: 'link', props: { on: { type: 'boolean', default: false, axis: true, figma: 'On' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const list = { component: 'List', folder: 'list', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Link' } }, variants: [] };
  const state = { type: 'enum', values: ['rest', 'hover', 'focus', 'held'], default: 'rest', role: 'interaction', pointer: ['hover', 'focus', 'held'], figma: 'State' };
  const card = (variants, extra = {}) => ({ component: 'Card', folder: 'card', props: { state }, anatomy: { root: { kind: 'container' }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { On: 'False' } }, menu: { kind: 'instance', parent: 'root', component: 'List' }, 'menu/item': { kind: 'instance', parent: 'menu', component: 'Link', with: { On: 'False' } }, ...extra }, variants });
  const lib = (c) => heldOf({ Card: c, Link: link, List: list });
  const of = (c) => JSON.stringify([...pointerWithOf(c, HOUSE, lib(c))].map(([id, x]) => [id, x.key, [...x.at]]));
  const a = card([{ when: { state: 'hover' }, set: { 'link.with': { On: 'True' } } }, { when: { state: 'focus' }, set: { 'link.with': { On: 'True' } } }]);
  ok('props a pointer state gives a placed component: a copy for each state that gives them', of(a) === '[["link","state",["hover","focus"]]]', of(a));
  ok('its own pointer state alone is no copy\'s (the browser\'s); a state with no pseudo-class leaves it uncopied', of(card([{ when: { state: 'hover' }, set: { 'link.with': { On: 'False', State: 'Hover' } } }])) === '[]'
    && of(card([{ when: { state: 'held' }, set: { 'link.with': { On: 'True' } } }])) === '[]');
  ok('an override a pointer state gives inside a placed component is the copy of the outermost one', of(card([{ when: { state: 'focus' }, set: { 'menu/item.with': { On: 'True' } } }])) === '[["menu","state",["focus"]]]');
  ok('one a variant swaps for another component is not copied', of(card([{ when: { state: 'hover' }, set: { 'link.with': { On: 'True' } } }, { when: { state: 'focus' }, set: { 'link.component': 'List' } }])) === '[]');
  ok('asked again of the same contract, with or without the library, it answers from its memo', pointerWithOf(a) === pointerWithOf(a) && pointerWithOf(a, HOUSE, lib(a)) !== pointerWithOf(a) && ((m) => pointerWithOf(a, HOUSE, m) === pointerWithOf(a, HOUSE, m))(lib(a))); }
// 2026-11-28: a placed component the design gives a pointer value of its own where nothing forwards one (a definition
// tooltip's item at Hover while shown): this sheet draws that value's look over its own at rest, under the combination
// that gives it (drawnAsOf), never where this one is at a pointer state itself (the browser's there)
{ const { drawnAsOf, heldOf } = await import('./to-code.mjs');
  const link = { component: 'Link', folder: 'link', props: { state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', figmaValues: ['Rest', 'Hover'], role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container', background: 'C/lo' }, label: { kind: 'text', parent: 'root', content: 'x', color: 'C/ink' } }, variants: [{ when: { state: 'hover' }, set: { 'root.background': 'C/hi', 'label.color': 'C/ink-hi' } }] };
  const card = { component: 'Card', folder: 'card', props: { shown: { type: 'boolean', default: false, axis: true, figma: 'Shown' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'], figma: 'State' } }, anatomy: { root: { kind: 'container' }, link: { kind: 'instance', parent: 'root', component: 'Link', with: { State: 'Rest' } } }, variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' } } }] };
  const lib = { Card: card, Link: link }, css = toCss(card, 'card', { naming: { kind: 'element', prefix: 'ds-' }, library: lib });
  ok('a placed component\'s own pointer value nothing forwards is drawn by this sheet under the combination that gives it, while this one and the placed one are at none of their own pointer states',
    has(css, /ds-card:where\(\[shown\]:not\(\[shown="false"\]\)\):where\(:not\(:hover\)\) > \[data-part="link"\]:where\(:not\(:hover\)\)$/, { 'background': 'var(--c-hi)' }) && has(css, /> \[data-part="link"\]:where\(:not\(:hover\):not\(:has\(:hover\)\)\) > \[data-part="label"\]$/, { 'color': 'var(--c-ink-hi)' }), css);
  ok('…named with its pseudo-class there, and none at rest or where this one is at a pointer state (forwarded)',
    JSON.stringify(drawnAsOf(card, { shown: true, state: 'rest' }, heldOf(lib)).map((x) => [x.id, x.pseudo])) === '[["link","hover"]]'
    && !drawnAsOf(card, { shown: false, state: 'rest' }, heldOf(lib)).length && !drawnAsOf(card, { shown: true, state: 'hover' }, heldOf(lib)).length);
  // (an override the design sets on the instance there stands over that look, as in Figma: a selected split button's
  // menu button filled its own way)
  const own = { ...card, variants: [{ when: { shown: true }, set: { 'link.with': { State: 'Hover' }, 'link.background': 'C/mine' } }] }, ownCss = toCss(own, 'card', { naming: { kind: 'element', prefix: 'ds-' }, library: { Card: own, Link: link } });
  ok('…an override the design sets on the instance there stands over that look', setsValue(ownCss, /--c-mine/) && !setsValue(ownCss, /--c-hi(?![\w-])/) && setsValue(ownCss, /--c-ink-hi/), ownCss); }
{ // a part placed at a point here no tree records in its variant's frame (derive's placeUnrecorded: a boolean's tree walked
  // from a copy of another width, with no constraint to rebase it by) is drawn out of the flow at no inset, and said by
  // name, never a guessed point
  const { createRequire } = await import('node:module');
  const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const { centredGroupSpec } = await import('./fixtures/centred-group-spec.mjs');
  const css = toCss(derive(centredGroupSpec({ wideFlip: true, unconstrained: true })), 'panel');
  const at = sheetRules(css).filter((r) => /\[data-show-trail="false"\]\) > \.panel__group$/.test(r.sel)).map((r) => r.d)[0];
  ok('DELIBERATE (a note the sheet says in a comment, no declaration to read): a part placed nowhere recorded is drawn at no inset there, and said by name',
    !!at && at['inset-inline-start'] === 'unset' && at['inset-block-start'] === 'unset' && /group\.absolute \(placeUnrecorded[^)]*\)/.test(css), css); }
// report b423ea43: each run of a text's colours (to-markup's data-run spans) is coloured with its token by a child
// combinator, at each combination; a combination of one colour hands the runs back to the text's; markup with no
// spans, a project's own, draws as before (no rule but the runs' names a run)
{ const runs = (ranges = true) => ({ component: 'Count', folder: 'count', props: { muted: { type: 'boolean', default: false, figma: 'Muted' } }, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: '50 jobs of 586', color: 'Text/primary', ...(ranges && { colorRanges: [{ start: 0, end: 7, color: 'Text/primary' }, { start: 7, end: 14, color: 'Text/muted' }] }) } }, variants: [{ when: { muted: true }, set: { 'label.colorRanges': null } }] });
  const css = toCss(runs(), 'count', { naming: ELEMENT });
  const rules = sheetRules(css), run = (i) => rules.filter((r) => r.sel.endsWith(`> [data-part="label"] > [data-run="${i}"]`));
  ok('each run is coloured with its token, the text\'s own part by a child combinator', run(0).some((r) => /--text-primary/.test(r.d.color || '')) && run(1).some((r) => /--text-muted/.test(r.d.color || '')), css);
  ok('…and where a combination draws one colour, its runs take the text\'s again', run(1).some((r) => /\[data-muted\]|muted/.test(r.sel) && r.d.color === 'unset'), css);
  const strip = (x) => sheetRules(x).filter((r) => !/data-run/.test(r.sel)).map((r) => `${r.sel}{${JSON.stringify(r.d)}}`).join('\n');
  ok('…a project\'s own markup, with no spans, draws as before: every other rule the same as for a text of one colour', strip(css) === strip(toCss(runs(false), 'count', { naming: ELEMENT })), css); }
// 2026-12-11 (S2 F26): a part a boolean variable shows or hides per mode (contract `visible`): the token build writes no
// boolean (DTCG has none), so the sheet declares it under each mode's attribute as the part's display, none where it
// hides, initial (the guaranteed-invalid value, so the var()'s fallback, the part's own display, applies: CSS Variables 1
// §2.2, §3) where it shows; the base mode on :root, as the build writes its base
{ const settings = { ...HOUSE, booleanModes: { 'Breakpoint/XL+L+M': { key: 'responsive', base: 'xl-1768', modes: { 'xl-1768': true, 's-768': false } } } };
  const spec = (visible) => ({ contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, spacer: { kind: 'graphic', parent: 'root', width: 36, height: 32, ...(visible && { visible }) }, end: { kind: 'container', parent: 'root', layout: { direction: 'row', gap: 4 }, ...(visible && { visible }) } }, variants: [] });
  const css = toCss(spec('Breakpoint/XL+L+M'), 'bar', { naming: { kind: 'class', prefix: '', part: '__' }, settings });
  const d = (sel) => (sheetRules(css).find((r) => r.sel === sel) || {}).d || {};
  // covers to-code: var-boolean
  ok('a part a boolean variable shows per mode takes its display from the variable, its own display the fallback', d('.bar > .bar__spacer').display === 'var(--breakpoint-xl-l-m--display, inline)' && d('.bar > .bar__end').display === 'var(--breakpoint-xl-l-m--display, flex)', css);
  // covers to-code: var-boolean var-modes
  ok('…declared none in each mode that hides it and initial where it shows, the base on :root too', d(':root').display === undefined && /:root \{\s*--breakpoint-xl-l-m--display: initial;\s*\}/.test(css) && /\[data-responsive="xl-1768"\] \{\s*--breakpoint-xl-l-m--display: initial;\s*\}/.test(css) && /\[data-responsive="s-768"\] \{\s*--breakpoint-xl-l-m--display: none;\s*\}/.test(css) && !/Not written[^\n]*visible/.test(css), css);
  // a variable no mode axis holds as a boolean the sheet can set (a page-wide switch moves its axis): said unwritten, as before
  const off = toCss(spec('Show/Glow'), 'bar', { naming: { kind: 'class', prefix: '', part: '__' }, settings });
  ok('…one the settings hold no modes for stays unwritten and said', /Not written[^\n]*visible on spacer/.test(off) && !/--display/.test(off), off);
  // (a slot is a div, a block, by its own display: to-markup)
  const slot = toCss({ contract: 1, component: 'Bar', props: {}, anatomy: { root: { kind: 'container' }, s: { kind: 'slot', parent: 'root', width: 40, height: 20, visible: 'Breakpoint/XL+L+M' } }, variants: [] }, 'bar', { naming: { kind: 'class', prefix: '', part: '__' }, settings });
  ok('…a slot with no display of its own falls back to a block', ((sheetRules(slot).find((r) => r.sel === '.bar > .bar__s') || {}).d || {}).display === 'var(--breakpoint-xl-l-m--display, block)', slot);
  // (a variable a variant sets on a placed component, wherever the component is drawn, declares nothing)
  const placed = toCss({ contract: 1, component: 'Bar', props: { on: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } } }, variants: [{ when: { on: true }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon' } } }, { when: { on: true }, set: { 'icon.visible': 'Breakpoint/XL+L+M' } }] }, 'bar', { naming: { kind: 'class', prefix: '', part: '__' }, settings });
  ok('…one a variant sets on a placed component a variant adds declares no mode blocks', !/--display/.test(placed), placed);
  // hand-written markup guard: a sheet whose parts bind no such variable is the sheet it was, byte for byte
  ok('…a contract binding none writes the same sheet with the settings as without', toCss(spec(null), 'bar', { naming: { kind: 'class', prefix: '', part: '__' }, settings }) === toCss(spec(null), 'bar', { naming: { kind: 'class', prefix: '', part: '__' } }));
}
// 2026-12-12 (S2 F43): a part's design name a pointer state gives (a placed icon renamed at hover, per another prop): the
// name at that state written under the state's pseudo-class as the part's own custom property, a string; none at rest,
// where the markup's attribute says it; a state with no pseudo-class, or two pointer props, stays eval's gap
{ const c = { contract: 1, component: 'Lnk', props: { state: { type: 'enum', values: ['rest', 'hover', 'drag'], default: 'rest', role: 'interaction', pointer: ['hover', 'drag'], figma: 'State' }, tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, 'box/icon': { kind: 'instance', parent: 'root', component: 'Icon', name: 'Icon' } },
    variants: [{ when: { state: 'hover' }, set: { 'box/icon.name': 'Icon "Beta"' } }, { when: { state: 'hover', tone: 'b' }, set: { 'box/icon.name': 'Icon – Core' } }] };
  const css = toCss(c, 'lnk', { naming: ELEMENT }), key = figmaNameProperty('box/icon');
  // covers to-code: pointer-name
  ok('a name a pointer state gives is the part\'s own custom property under that state\'s pseudo-class, per the other props; none at rest',
    key === '--figma-name-box_2f_icon' && has(css, /:where\(:hover\)/, { [key]: '"Icon \\"Beta\\""' }) && has(css, /:where\(:hover\):where\(\[tone="b"\]\)/, { [key]: '"Icon – Core"' })
    && !sets(css, key, /^(?!.*:hover)/) && pointerNamesOf(c).has('box/icon'), css);
  ok('…a state with no pseudo-class names nothing, and stays the gap', !pointerNamesOf({ ...c, variants: [...c.variants, { when: { state: 'drag' }, set: { 'box/icon.name': 'Dragged' } }] }).has('box/icon'));
  // (review: a combination whose anatomy another shares, the rest apart, is drawn for its own rest: hover names the part
  // H at every tone, tone b names it H at rest too, so only tone a's hover states it)
  const shared = { ...c, variants: [{ when: { tone: 'b' }, set: { 'box/icon.name': 'H' } }, { when: { state: 'hover' }, set: { 'box/icon.name': 'H' } }] }, sh = toCss(shared, 'lnk', { naming: ELEMENT });
  ok('…each combination held to its own rest, whatever anatomy another shares', has(sh, /:where\(:hover\)/, { [key]: '"H"' }) && has(sh, /^(?=.*:hover)(?=.*\[tone="b"\])/, { [key]: 'unset' }), sh);
  // (review: never the root, a part inside a placed component, or one in a slot: their names stay the gap)
  const inside = { ...c, anatomy: { ...c.anatomy, 'box/icon/glyph': { kind: 'container', parent: 'box/icon', name: 'Glyph' } }, variants: [...c.variants, { when: { state: 'hover' }, set: { 'box/icon/glyph.name': 'G', 'root.name': 'R' } }] };
  ok('…never the root nor a part inside a placed component', !pointerNamesOf(inside).has('box/icon/glyph') && !pointerNamesOf(inside).has('root') && pointerNamesOf(inside).has('box/icon'));
  // hand-written markup guard: what the names add is custom properties alone, which draw nothing; a sheet with no
  // pointer rename is the sheet it was
  const plain = toCss({ ...c, variants: [] }, 'lnk', { naming: ELEMENT });
  ok('…the names add custom properties alone, and nothing where no pointer state renames',
    sheetRules(css).every((r) => Object.keys(r.d).every((k) => k.startsWith('--figma-name-') || sheetRules(plain).some((p) => p.sel === r.sel && p.d[k] === r.d[k]))) && !/--figma-name-/.test(plain), css);
  // 2026-12-21: a part only the pointer state draws (a placed focus ring a focus variant adds), renamed at that state per
  // another prop: held to the name the markup's attribute gives it (its own, under the variants no pointer state holds),
  // so the rename is stated, and a combination that names it back is unset
  const ring = { ...c, anatomy: { root: c.anatomy.root }, variants: [{ when: { state: 'hover' }, add: { ring: { kind: 'instance', parent: 'root', component: 'Ring', name: '<Ring>' } } }, { when: { state: 'hover', tone: 'b' }, set: { 'ring.name': '❖ Ring' } }, { when: { state: 'hover', tone: 'b' }, set: { 'ring.name': '<Ring>' }, combination: true }] };
  const rc = toCss({ ...ring, variants: ring.variants.slice(0, 2) }, 'lnk', { naming: ELEMENT }), rk = figmaNameProperty('ring');
  // covers to-code: pointer-name
  ok('…a part only the state draws is held to the markup\'s own name for it: its rename stated, none where it keeps it', has(rc, /:where\(:hover\):where\(\[tone="b"\]\)/, { [rk]: '"❖ Ring"' }) && !sets(rc, rk, /^(?!.*tone="b")/), rc); }
// 2026-12-11 (S2 F26): a blur: a layer blur as filter: blur() (Baseline widely available), a background blur as
// backdrop-filter: blur() behind its feature test (Baseline newly available 2024-09-16: code-standard rule 68), each at
// half Figma's radius, as Figma's own Dev Mode writes it (its radius is effectively twice CSS blur()'s standard deviation)
{ const spec = (layers) => ({ contract: 1, component: 'Pane', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 }, background: '#ffffff80', shadow: { layers } } }, variants: [] });
  const css = toCss(spec([{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#00000040' }, { type: 'LAYER_BLUR', blur: 10 }, { type: 'BACKGROUND_BLUR', blur: 85 }]), 'pane', { naming: { kind: 'class', prefix: '', part: '__' } });
  const bare = css.replace(/@supports[^{]*\{[^}]*\}\s*\}/g, ''), root = (sheetRules(bare).find((r) => r.sel === '.pane') || {}).d || {};
  // covers to-code: layer-blur
  ok('a layer blur is filter: blur() at half the radius, beside the shadow', root.filter === 'blur(5px)' && root['box-shadow'] === '0 2px 4px 0 #00000040', css);
  // covers to-code: background-blur
  ok('a background blur is backdrop-filter: blur() at half the radius, behind @supports, never bare', /@supports \(backdrop-filter: blur\(42\.5px\)\) \{\s*\.pane \{ backdrop-filter: blur\(42\.5px\); \}\s*\}/.test(css) && !/backdrop-filter/.test(bare) && !/Not written[^\n]*shadow/.test(css), css);
  // a progressive blur (beta) is a mask no single blur() draws: said, never drawn flat
  const prog = toCss(spec([{ type: 'BACKGROUND_BLUR', blur: 20, blurType: 'PROGRESSIVE' }]), 'pane', { naming: { kind: 'class', prefix: '', part: '__' } });
  ok('…a progressive one stays said unwritten', /Not written[^\n]*progressive/.test(prog) && !/backdrop-filter/.test(prog), prog);
}
// 2026-12-11 (S2 F36, report cb43f2be): a frame in Figma's grid layout is a CSS grid: each track as Figma defines it
// (GridTrackSize: FIXED px, FLEX a share with no content minimum, minmax(0, <n>fr), as probed, HUG fit-content(100%)),
// each gap its longhand, each layer
// placed in its cell by its lines (css-grid-1 §8.3) and aligned in it (justify-self, align-self); never a flex item's sizing
{ const naming = { naming: { kind: 'class', prefix: '', part: '__' } };
  const spec = (over = {}) => ({ contract: 1, component: 'Board', props: {}, anatomy: {
    root: { kind: 'container', width: 800, height: 'hug', layout: { direction: 'grid', grid: { columns: 3, rows: 2, columnGap: 16, rowGap: 'Spacing/24', columnSizes: [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 2 }, { type: 'HUG' }], rowSizes: [{ type: 'HUG' }, { type: 'FLEX', value: 1 }] }, padding: { top: 8, end: 8, bottom: 8, start: 8 } } },
    a: { kind: 'container', parent: 'root', order: 0, width: 'fill', height: 'fill', cell: { row: 0, column: 1, rowSpan: 1, columnSpan: 2 } },
    b: { kind: 'container', parent: 'root', order: 1, width: 'hug', height: 40, cell: { row: 1, column: 0, rowSpan: 1, columnSpan: 1, alignX: 'CENTER', alignY: 'MAX' } },
    ...over }, variants: [] });
  const css = toCss(spec(), 'board', naming), d = (sel) => declaredAt(css, sel);
  // covers to-code: layout-grid grid-track-sizes grid-gap
  ok('a grid frame is display: grid, its tracks each as Figma sizes it, its gaps as longhands, a bound one by its token',
    d('.board').display === 'grid' && d('.board')['grid-template-columns'] === '7.5rem minmax(0, 2fr) fit-content(100%)' && d('.board')['grid-template-rows'] === 'fit-content(100%) minmax(0, 1fr)'
    && d('.board')['column-gap'] === '1rem' && /^var\(--spacing-24\b/.test(d('.board')['row-gap'] || '') && !('flex-direction' in d('.board')) && !('justify-content' in d('.board')) && !/Not written[^\n]*(layout|cell)/.test(css), css);
  // covers to-code: grid-child-span grid-child-anchor grid-child-align
  ok('…each layer in its cell by its lines, a span said as one, and aligned in it where the design aligns it',
    d('.board > .board__a')['grid-row'] === '1' && d('.board > .board__a')['grid-column'] === '2 / span 2' && !('justify-self' in d('.board > .board__a'))
    && d('.board > .board__b')['grid-row'] === '2' && d('.board > .board__b')['grid-column'] === '1' && d('.board > .board__b')['justify-self'] === 'center' && d('.board > .board__b')['align-self'] === 'end', css);
  // covers to-code: fill-in-grid
  ok('…a fill is 100% of its cell on any kind (normal does not stretch a box with an aspect ratio), a hug fit-content, never a flex item\'s sizing',
    d('.board > .board__a')['inline-size'] === '100%' && d('.board > .board__a')['block-size'] === '100%' && !Object.keys(d('.board > .board__a')).some((k) => /^(flex|min-inline-size|align-self)/.test(k)) && d('.board > .board__b')['inline-size'] === 'fit-content' && d('.board > .board__b')['block-size'] === '2.5rem' && !Object.keys(d('.board > .board__b')).some((k) => /^flex/.test(k)), css);
  // (a fill aligned in its cell keeps the cell's size, as Figma's fill does: 100% of the grid area, css-grid-1 §6.2)
  const aligned = toCss(spec({ a: { kind: 'container', parent: 'root', order: 0, width: 'fill', height: 40, cell: { row: 0, column: 0, rowSpan: 1, columnSpan: 1, alignX: 'MIN' } } }), 'board', naming);
  ok('…a fill aligned in its cell is 100% of it', declaredAt(aligned, '.board > .board__a')['inline-size'] === '100%' && declaredAt(aligned, '.board > .board__a')['justify-self'] === 'start', aligned);
  // (no guesses, 2026-12-11: a track list the design does not state whole is never filled in, and AUTO, Figma's unprobed
  // default alignment, is never taken for CSS's normal: each not written, said)
  const grid = (g) => toCss({ ...spec(), anatomy: { root: { kind: 'container', width: 800, height: 400, layout: { direction: 'grid', grid: { columns: 2, rows: 1, columnGap: 0, rowGap: 0, ...g } } } } }, 'board', naming);
  const none = grid({}), unfactored = grid({ columnSizes: [{ type: 'FLEX' }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }] }), short = grid({ columnSizes: [{ type: 'HUG' }], rowSizes: [{ type: 'HUG' }] });
  ok('…tracks with no sizes, a FLEX track with no factor, or fewer sizes than tracks are not written, said',
    !('grid-template-columns' in declaredAt(none, '.board')) && /so not written[^\n]*layout\.grid\.columnSizes \(none recorded\)/.test(none)
    && !('grid-template-columns' in declaredAt(unfactored, '.board')) && declaredAt(unfactored, '.board')['grid-template-rows'] === 'fit-content(100%)' && /layout\.grid\.columnSizes \(a track whose size/.test(unfactored)
    && !('grid-template-columns' in declaredAt(short, '.board')) && /layout\.grid\.columnSizes \(1 sizes for 2 tracks\)/.test(short), [none, unfactored, short].join('\n'));
  const below = grid({ columnSizes: [{ type: 'HUG' }, { type: 'HUG' }], rowSizes: [{ type: 'HUG' }], columnGap: -4 });
  ok('…a gap below 0, which no CSS gap says, is said, never written', !('column-gap' in declaredAt(below, '.board')) && /Not written[^\n]*layout\.grid\.columnGap \(below 0/.test(below), below);
  const auto = toCss(spec({ b: { kind: 'container', parent: 'root', order: 1, width: 'hug', height: 'fill', cell: { row: 1, column: 0, rowSpan: 1, columnSpan: 1 } } }), 'board', naming);
  // (AUTO places a sized layer at its cell's start and a filling one across it, as CSS's normal: probed,
  // figma-fact:grid-auto-align-hug-at-start, so nothing is written and nothing said)
  ok('…a layer at AUTO writes no self-alignment and says none unwritten', !('justify-self' in declaredAt(auto, '.board > .board__b')) && !('align-self' in declaredAt(auto, '.board > .board__b')) && !/cell\.align/.test(auto), auto);
  // (review: a part turned a quarter is laid out by its wrapper, which takes its cell; a placed component that fills its cell
  // sets its main's own size aside, auto, as in a flex row)
  const turned = toCss({ contract: 1, component: 'Board', props: {}, anatomy: {
    root: { kind: 'container', width: 800, height: 400, layout: { direction: 'grid', grid: { columns: 2, rows: 1, columnGap: 0, rowGap: 0, columnSizes: [{ type: 'FLEX', value: 1 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }] } } },
    t: { kind: 'container', parent: 'root', order: 0, width: 40, height: 20, rotation: 90, background: '#ff0000', cell: { row: 0, column: 1, rowSpan: 1, columnSpan: 1, alignX: 'CENTER' } },
    i: { kind: 'instance', parent: 'root', order: 1, component: 'Chip', width: 'fill', height: 'hug', cell: { row: 0, column: 0, rowSpan: 1, columnSpan: 1 } } }, variants: [] }, 'board', naming);
  const wrap = declaredAt(turned, '.board > [data-turn="t"]', { any: true }), inner = declaredAt(turned, '.board > [data-turn="t"] > .board__t', { any: true });
  ok('…a turned part\'s wrapper takes its cell and alignment, the part inside none', wrap['grid-column'] === '2' && wrap['justify-self'] === 'center' && !Object.keys(inner).some((k) => /^(grid-|justify-self)/.test(k)), turned);
  ok('…a placed component filling its cell is 100% of it, its main\'s size set aside', declaredAt(turned, '.board > .board__i')['inline-size'] === '100%' && declaredAt(turned, '.board > .board__i')['grid-column'] === '1', turned);
  // hand-written markup guard: a contract with no grid writes no grid declaration
  const flex = toCss({ contract: 1, component: 'Row', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 4 } }, x: { kind: 'container', parent: 'root', width: 'fill', height: 10 } }, variants: [] }, 'row', naming);
  ok('…a contract with no grid writes no grid declaration', !/grid|justify-self/.test(flex.replace(/\/\*[\s\S]*?\*\//g, '')) && declaredAt(flex, '.row > .row__x').flex === '1 1 0', flex);
}
// an inside ring a child covers (report 80790276): a logo filling its avatar painted over an inset box-shadow, so the ring
// is repeated over the children by the box's ::after, which takes the box's own box-shadow (the paint: test-from-code.mjs);
// a box no child covers keeps its inset ring alone
{ const naming = { naming: { kind: 'element', prefix: 'ds-' } };
  const avatar = (image, more = {}) => under({ contract: 1, component: 'Avatar', props: { size: { type: 'enum', values: ['sm', 'md'], default: 'sm' } },
    anatomy: { root: { kind: 'container', width: 48, height: 48, radius: 'Corner radius/full', background: 'Background/soft', border: { color: 'Stroke/soft', width: 'Stroke/1' }, overflow: 'hidden', ...more },
      ...(image && { image: { kind: 'graphic', parent: 'root', shape: 'rectangle', order: 1, ...image } }) },
    variants: [{ when: { size: 'md' }, set: { 'root.width': 64, 'root.height': 64, ...(image && image.width === 48 && { 'image.width': 64, 'image.height': 64 }) } }] });
  const root = (css) => sheetRules(css).find((r) => r.sel === 'ds-avatar' && !r.at && !r.when.length) || { d: {}, raw: {} };
  const after = (css) => sheetRules(css).find((r) => r.sel === 'ds-avatar::after' && !r.at) || { d: {}, raw: {} };
  const inset = (css) => root(css).d['box-shadow'] === 'inset 0 0 0 var(--stroke-1) var(--stroke-soft)' && root(css).d.outline === 'var(--stroke-1) solid transparent';
  const repeated = (css) => after(css).d['box-shadow'] === 'inherit' && after(css).d.position === 'absolute' && after(css).d.inset === '0' && after(css).d['border-radius'] === 'inherit' && after(css).d.content === '""' && root(css).d.position === 'relative';
  const filled = toCss(avatar({ width: 48, height: 48, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } }), 'avatar', naming);
  ok('a child at its box\'s whole size covers the box\'s inside ring: the box keeps its inset ring, and its ::after takes it over the children',
    inset(filled) && repeated(filled), filled);
  const pinned = toCss(avatar({ width: 40, height: 40, absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'stretch' } }), 'avatar', naming);
  ok('…and so does one pinned to both edges on both axes', inset(pinned) && repeated(pinned), pinned);
  for (const [why, image, more] of [['no child', null], ['a child short of an edge', { width: 40, height: 40, absolute: { x: 4, y: 4 } }], ['a child with no point recorded', { width: 48, height: 48 }],
    ['an effect style, whose box-shadow the ::after would paint twice', { width: 48, height: 48, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } }, { shadow: 'Shadow/sm' }]]) {
    const css = toCss(avatar(image, more), 'avatar', naming);
    ok(`…a box with ${why} keeps its inset ring alone, no ::after`, root(css).d['box-shadow'].startsWith('inset 0 0 0 var(--stroke-1) var(--stroke-soft)') && !/::after/.test(css), css);
  }
  // (review, finding 1) an instance overriding a covered ring's colour writes the channel the placed component's sheet
  // draws it in, the box-shadow, which its ::after takes: the outline the commit before drew kept the old colour
  const image = { kind: 'graphic', parent: 'root', shape: 'rectangle', order: 1, width: 48, height: 48, background: 'Img/a', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  const ava = { contract: 1, component: 'Avatar', folder: 'avatar', props: {}, anatomy: { root: { kind: 'container', width: 48, height: 48, radius: 24, background: 'Bg/soft', border: { color: 'Stroke/soft', width: 2 }, overflow: 'hidden' }, image }, variants: [] };
  const card = { contract: 1, component: 'Card', folder: 'card', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, ava: { kind: 'instance', parent: 'root', component: 'Avatar', border: { color: 'Stroke/hot', width: 2 } }, 'ava/image': { ...image, parent: 'ava' } }, variants: [] };
  const lib = { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Avatar: ava, Card: card } };
  const theirs = toCss(ava, 'avatar', lib), placed = (sheetRules(toCss(card, 'card', lib)).find((r) => r.sel === '.ds-card > .ds-card__ava') || { d: {} }).d;
  const drawnIn = (d) => ('box-shadow' in d && /inset/.test(d['box-shadow']) ? 'box-shadow' : /solid (?!transparent)/.test(d.outline || '') ? 'outline' : null);
  ok('an instance overriding a covered ring\'s colour writes it where the placed component\'s sheet draws that ring, which its ::after takes',
    drawnIn(placed) === 'box-shadow' && /var\(--stroke-hot\)/.test(placed['box-shadow']) && drawnIn(sheetRules(theirs).find((r) => r.sel === '.ds-avatar').d) === 'box-shadow'
    && (sheetRules(theirs).find((r) => r.sel === '.ds-avatar::after') || { d: {} }).d['box-shadow'] === 'inherit', JSON.stringify(placed) + theirs);
  // and a size a variant chooses is read through the root's own hook, the design's value its fallback, so a page sizes it
  // per breakpoint (code-standard rule 38): at the defaults and in the variant's rule
  const md = sheetRules(filled).find((r) => r.sel === 'ds-avatar:where([data-size="md"])' && !r.at) || { raw: {} };
  ok('a root size a variant chooses reads the root\'s hook, its own value the fallback, in every rule writing it',
    root(filled).raw['inline-size'] === 'var(--ds-avatar__root__inline-size, 3rem)' && root(filled).raw['block-size'] === 'var(--ds-avatar__root__block-size, 3rem)'
    && md.raw['inline-size'] === 'var(--ds-avatar__root__inline-size, 4rem)' && md.raw['block-size'] === 'var(--ds-avatar__root__block-size, 4rem)', filled);
  const hug = toCss(under({ ...avatar(null), anatomy: { root: { kind: 'container', width: 'hug', height: 48 } }, variants: [{ when: { size: 'md' }, set: { 'root.width': 'fill' } }] }), 'avatar', naming);
  ok('…and a root no variant gives another fixed length reads no hook', !/__root__/.test(hug), hug);
}
// a group's child is drawn in the group's box, which its own point already places (derive's inGroup): an icon's glyph at
// 1,1 in a group at 1,1 was drawn 2px in, at the group's point twice (2026-12-17)
{ const { derive } = createRequire(import.meta.url)('./derive.cjs');
  const c = derive({ name: 'Image', id: '9:7', props: {}, variants: [{ name: 'Image', type: 'COMPONENT', w: 16, h: 16, sizing: 'FIXED/FIXED', children: [
    { name: 'Icon', type: 'GROUP', w: 14, h: 14, x: 1, y: 1, sizing: 'FIXED/FIXED', children: [
      { name: 'Glyph', type: 'VECTOR', w: 14, h: 14, x: 1, y: 1, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/icon'], paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 14 0 L 14 14 Z' }] }] }] }] });
  const css = toCss(c, 'image'), rule = (sel) => (css.split(sel + ' {')[1] || '').split('}')[0];
  // covers to-code: group position-xy
  // (2026-12-18: the group scaling with its frame as its glyph does, derive's groupConstraints, its point and size a share
  // of the frame's: 1 of 16, 14 of 16, so an instance drawn smaller draws the glyph smaller, as Figma does)
  ok('a group\'s child is drawn in the group\'s box at its own point there, the group at its point in the frame, scaled with it',
    /inset-inline-start: 6\.25%;/.test(rule('.image > .image__icon')) && /inline-size: 87\.5%;/.test(rule('.image > .image__icon')) && /inset-inline-start: 0%;/.test(rule('.image > .image__icon > .image__glyph')) && /inset-block-start: 0%;/.test(rule('.image > .image__icon > .image__glyph')), css); }
// 2026-12-19: a placed component a pointer state gives other props that holds what takes focus (a tag's dismiss button in a
// dropdown at focus): never copied, drawn once and restyled under the state's pseudo-class, what its own sheet draws at
// those props and not the rest's, and those props stated as its own custom property (pointerRestyledOf)
{ const { pointerWithOf, pointerRestyledOf, heldOf, figmaWithProperty } = await import('./to-code.mjs');
  const button = under({ component: 'Button', folder: 'button', props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }, { elements: { Button: 'button' } });
  const tag = { component: 'Tag', folder: 'tag', props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md', figmaValues: ['Medium', 'Small'], axis: true, figma: 'Size' } }, anatomy: { root: { kind: 'container', height: 32, padding: { top: 8, bottom: 8 } }, close: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [{ when: { size: 'sm' }, set: { 'root.height': 24, 'root.padding': { top: 4, bottom: 4 } } }] };
  const state = { type: 'enum', values: ['rest', 'focus'], default: 'rest', role: 'interaction', pointer: ['focus'], figma: 'State' };
  const box = { component: 'Box', folder: 'box', props: { state }, anatomy: { root: { kind: 'container' }, tag: { kind: 'instance', parent: 'root', component: 'Tag', with: { Size: 'Medium' } } }, variants: [{ when: { state: 'focus' }, set: { 'tag.with': { Size: 'Small' } } }] };
  const lib = { Box: box, Tag: tag, Button: button }, mains = heldOf(lib);
  ok('one that holds what takes focus is never copied, it is restyled at that state', !pointerWithOf(box, HOUSE, mains).has('tag') && JSON.stringify([...pointerRestyledOf(box, HOUSE, mains)].map(([id, x]) => [id, x.key, [...x.at]])) === '[["tag","state",["focus"]]]');
  const css = toCss(box, 'box', { naming: { kind: 'element', prefix: 'ds-' }, library: lib });
  ok('…its own sheet\'s look at the props the state gives drawn under the state\'s pseudo-class, and those props stated as its own custom property',
    has(css, /focus-visible.*> \[data-part="tag"\]$/, { "block-size": "1.5rem" }) && has(css, /focus-visible.*> \[data-part="tag"\]$/, { [figmaWithProperty('tag')]: '"Size=Small"' }) && !sheetRules(css).some((r) => /data-pointer/.test(r.sel)), css);
  // 2026-12-19: a property the holder leaves to the placed component's own value there (`given`, a tag content's height
  // an override set at another combination gives back) is no override of its own: the restyle draws it, the content
  // hugging at Small through its emptied hook, never the markup's Medium height (a dropdown's tag read 24 at focus)
  const tag2 = { ...tag, anatomy: { ...tag.anatomy, content: { kind: 'container', parent: 'root', height: 24 } }, variants: [...tag.variants, { when: { size: 'sm' }, set: { 'content.height': 'hug' } }] };
  const box2 = { ...box, props: { ...box.props, dense: { type: 'boolean', default: false, axis: true, figma: 'Dense' } }, anatomy: { ...box.anatomy, 'tag/content': { kind: 'container', parent: 'tag', height: 24 } }, variants: [{ when: { dense: true }, set: { 'tag/content.height': 20 } }, { when: { state: 'focus' }, set: { 'tag.with': { Size: 'Small' }, 'tag/content.height': 'hug' } }] };
  const lib2 = { Box: box2, Tag: tag2, Button: button };
  const css2 = toCss(box2, 'box', { naming: { kind: 'element', prefix: 'ds-' }, library: lib2 });
  ok('…a property it leaves to the placed component\'s own value is the restyle\'s to draw',
    has(css2, 'ds-box:where(:is(:focus-visible, :has(:focus-visible))) > [data-part="tag"]', { '--ds-tag__content__block-size': 'var(--ds-box__tag-content__block-size,)' }), css2); }
// 2026-12-19: partsOf is built once per contract and settings: to-markup asked for it once per part and per ancestor
// (unexposed, overrideHost), each build running drawLayers at every combination, and an eval read hung at 100% CPU
// (a tag's remove button: 3413 builds, 193 s)
{
  const c = { contract: 1, component: 'Once', props: { on: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { on: true }, add: { dot: { kind: 'container', parent: 'root' } } }] };
  ok('partsOf is built once per contract and settings, every later ask handed the same parts', partsOf(c) === partsOf(c) && partsOf(c, HOUSE) === partsOf(c) && partsOf({ ...c }) !== partsOf(c));
}
// 2026-12-20: swap siblings inside a placed instance, its one layer named by each component swapped in (a status icon's
// Error at error, its Success at confirmation, which a pointer state also puts in), are one element of that component's:
// the hide on the one a pointer state puts in elsewhere never reaches it where the other is drawn, in any variant order
{ const glyph = (name) => ({ contract: 1, component: name, props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root', order: 0 }, 'icon/glyph': { kind: 'graphic', parent: 'icon', order: 0, background: 'Own' } } });
  const icon = { contract: 1, component: 'Icon', props: { icon: { type: 'instance', default: 'Status info', swaps: ['icon'] } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', order: 0, component: 'Status info' } }, variants: [] };
  const at = (name, id, bg) => ({ ic: { kind: 'instance', parent: 'root', order: 0, component: 'Icon' }, [`ic/${id}`]: { kind: 'instance', parent: 'ic', order: 0, component: name }, [`ic/${id}/icon`]: { kind: 'container', parent: `ic/${id}`, order: 0 }, [`ic/${id}/icon/glyph`]: { kind: 'graphic', parent: `ic/${id}/icon`, order: 0, background: bg } });
  const state = { type: 'enum', values: ['rest', 'hover', 'focus'], default: 'rest', role: 'interaction', pointer: ['hover', 'focus'] };
  const vs = [{ when: { type: 'error' }, add: at('Status error', 'statusError', 'Bad') }, { when: { type: 'ok', state: 'focus' }, add: at('Status success', 'statusSuccess', 'Good') },
    { when: { type: 'ok', state: 'rest' }, add: at('Status success', 'statusSuccess', 'Good') }, { when: { type: 'error', state: 'hover' }, remove: ['ic', 'ic/statusError', 'ic/statusError/icon', 'ic/statusError/icon/glyph'] }];
  const msg = (variants) => ({ contract: 1, component: 'Msg', folder: 'msg', props: { type: { type: 'enum', values: ['plain', 'error', 'ok'], default: 'plain' }, state }, anatomy: { root: { kind: 'container' } }, variants });
  const hides = [vs, [vs[0], vs[2], vs[1], vs[3]]].map((order) => { const c = msg(order), mains = createRequire(import.meta.url)('./derive.cjs').byComponentName([icon, glyph('Status error'), glyph('Status success'), glyph('Status info'), c]);
    return rulesOf(c, mains).rules.flatMap((r) => Object.entries(r.parts).filter(([id, d]) => /^ic\//.test(id) && (d.get('display') || {}).v === 'none' && r.when.type === 'error').map(([id]) => `${JSON.stringify(r.when)} ${id}`)); });
  ok('a hide on a swap sibling a pointer state puts in never reaches the element the sibling drawn at that combination is on, in either variant order', hides.every((h) => !h.length), JSON.stringify(hides));
  // the rule a layer writes at its own combination never hides the element a swap sibling is drawn on there (the
  // reviewer's input: a type swaps the info icon for the error one at a pointer state, which takes the info icon away),
  // and the replay leaves the error icon shown where a state-only layer's hide reaches it (error at hover)
  const base = msg([{ when: { type: 'error' }, remove: ['ic/statusInformation', 'ic/statusInformation/icon', 'ic/statusInformation/icon/glyph'], add: at('Status error', 'statusError', 'Bad') },
    { when: { state: 'hover' }, remove: ['ic/statusInformation/icon/glyph'] },
    { when: { type: 'ok', state: 'focus' }, remove: ['ic/statusInformation/icon/glyph'], add: at('Status error', 'statusError', 'Bad') }]);
  base.anatomy = { root: { kind: 'container' }, ...at('Status info', 'statusInformation', 'Info') };
  const mains3 = createRequire(import.meta.url)('./derive.cjs').byComponentName([icon, glyph('Status error'), glyph('Status success'), glyph('Status info'), base]);
  const rs = rulesOf(base, mains3).rules, none = (r) => Object.entries(r.parts).filter(([id, d]) => /^ic\//.test(id) && (d.get('display') || {}).v === 'none').map(([id]) => `${JSON.stringify(r.when)} ${id}`);
  const own = rs.filter((r) => r.when.type === 'ok' && r.when.state === 'focus').flatMap(none);
  const css3 = toCss(base, 'msg', { naming: { kind: 'element', prefix: 'ds-' }, mains: mains3 });
  ok('a layer\'s own hide spares the element a swap sibling is drawn on at its combination, and a state-only hide reaching it is reset there',
    !own.length && selfCheck(base, rs, mains3).length === 0 && has(css3, 'ds-msg:where([data-type="error"]):where(:hover) > [data-part="ic"]', { '--ds-icon__icon-glyph__display': 'var(--ds-msg__ic-icon-glyph__display,)' }), JSON.stringify(own) + css3); }
// (the facts a contract does not record, counted in the sheet's banner and in the one shape: toolkit-standard §D 15)
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const c = { contract: 1, component: 'Pin', folder: 'pin', props: { on: { type: 'boolean', default: false, figma: 'On' } }, anatomy: { root: { kind: 'container', width: 40, height: 40 },
    dot: { kind: 'container', parent: 'root', width: 4, height: 4, position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x: 1 }, border: { color: '#ff0000' } },
    ill: { kind: 'container', parent: 'root', width: 4, height: 4, background: ['VIDEO'] } }, variants: [{ when: { on: true }, set: { 'dot.background': '#00ff00' } }] };
  const got = sheetAndGaps(c, 'pin', {}), at = got.unstated.gaps.map((g) => g.at).sort();
  ok('a fact the contract does not record is a gap: not written, counted once in the banner whatever the variants, apart from what CSS cannot say, and returned in the one shape',
    JSON.stringify(at) === '["dot.absolute.y","dot.border"]' && got.unstated.gaps.every((g) => g.kind === 'not-recorded' && g.why) && JSON.stringify(got.unstated.assisted) === '{}'
    && /Not recorded by the contract, so not written \(2\): /.test(got.css) && /CSS cannot say it: background \(a video paint\) on ill\. /.test(got.css) && !/inset-block-start/.test(got.css), JSON.stringify(got.unstated) + got.css);
  const whole = JSON.parse(JSON.stringify(c)); whole.anatomy.dot.absolute.y = 2; whole.anatomy.dot.border.width = 1;
  const none = sheetAndGaps(whole, 'pin', {});
  ok('a contract that records them has no gap, and its sheet says none', !none.unstated.gaps.length && !/Not recorded by/.test(none.css) && /inset-block-start: 0\.125rem/.test(none.css), none.css); }
// one row per capability the sheet writes and nothing above asserts: its id, the page its value is read from, what the
// contract holds, and what a browser is to be given for each property the capability names (capabilities.json `css`, as the
// logical property it is on a horizontal page, css-logical-1 §4.1); null, not declared. A last cell names the property where the
// capability names none, or its longhands. Each is written twice and is the same both times
{
  const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
  const css = new Map(read('./capabilities.json').map((c) => [c.id, cssNames(c)])), standard = new Set(read('./css-properties.json').properties);
  const properties = (id) => css.get(id).filter((p) => standard.has(p)).map((p) => p.replace(/width$/, 'inline-size').replace(/height$/, 'block-size'));
  const mdn = 'https://developer.mozilla.org/en-US/docs/Web/CSS/', figma = 'https://developers.figma.com/docs/plugins/api/';
  const row = (l) => () => decl({ kind: 'container', layout: { direction: 'row', wrap: true, gap: 8, ...l } }, { holds: true }), box = (e) => () => decl({ kind: 'container', ...e }, {}), text = (e) => () => decl({ kind: 'text', ...e }, {});
  // covers to-code: layout-none counter-axis-spacing max-width text-autoresize-none align-justified decoration-strikethrough css-decoration-double-dashed radius-per-corner radius-full color-space css-color-mix css-cursor
  for (const [id, source, write, expected, on = properties(id)] of [
    ['layout-none', `${mdn}position`, () => ({ ...decl({ kind: 'container', width: 40, height: 40 }, { root: true }), ...decl({ kind: 'graphic', position: 'absolute', absolute: { x: 4, y: 6 } }, {}) }), ['block', 'absolute']],
    ['counter-axis-spacing', `${mdn}row-gap`, row({ crossGap: 12 }), ['0.75rem', null]],
    ['counter-axis-spacing', `${figma}properties/nodes-counteraxisspacing (null syncs with itemSpacing)`, row({}), ['0.5rem', null], ['gap', 'row-gap']],
    ['max-width', `${mdn}max-inline-size`, box({ maxWidth: 240, maxHeight: 'Size/max' }), ['15rem', 'var(--size-max)']],
    ['text-autoresize-none', `${figma}properties/TextNode-textautoresize (NONE: fixed size, independent of its content)`, text({ width: 80, height: 20, autoResize: 'none' }), ['5rem', '1.25rem', null]],
    ['align-justified', `${mdn}text-align`, text({ textAlign: 'justify' }), ['justify']],
    ['decoration-strikethrough', `${mdn}text-decoration-line`, text({ textDecoration: 'strikethrough' }), ['line-through']],
    ['css-decoration-double-dashed', `${mdn}text-decoration-style`, text({ textDecoration: 'underline', textDecorationStyle: 'double' }), ['double']],
    ['css-decoration-double-dashed', `${mdn}text-decoration-style`, text({ textDecoration: 'underline', textDecorationStyle: 'dashed' }), ['dashed']],
    ['radius-per-corner', 'css-backgrounds-3 §4.1 (top-left, top-right, bottom-right, bottom-left)', box({ radius: [1, 2, 3, 'R/4'] }), ['1px 2px 3px var(--r-4)'], ['border-radius']],
    ['radius-full', `${mdn}border-radius`, box({ radius: 9999 }), ['9999px']],
    ['color-space', `${mdn}color_value/color`, box({ background: 'color(display-p3 1 0 0)' }), ['color(display-p3 1 0 0)'], ['background']],
    ['color-space', `${mdn}color_value/oklch`, box({ background: 'oklch(0.7 0.1 200)' }), ['oklch(0.7 0.1 200)'], ['background']],
    ['css-color-mix', `${mdn}color_value/color-mix`, box({ background: 'color-mix(in oklab, #ff0000 50%, #0000ff)' }), ['color-mix(in oklab, #ff0000 50%, #0000ff)'], ['background']],
    ['css-color-mix', `${mdn}CSS_colors/Relative_colors`, box({ background: 'rgb(from #ff0000 r g b / 0.5)' }), ['rgb(from #ff0000 r g b / 0.5)'], ['background']],
    ['css-cursor', `${mdn}cursor`, () => ruleAt(BASE, 'button'), ['pointer']],
  ]) {
    const got = write(), said = on.map((p) => got[p] ?? null);
    ok(`${id} is written as ${source} says`, isDeepStrictEqual(said, expected) && isDeepStrictEqual(write(), got), JSON.stringify({ on, said, expected }));
  }
}
// a size stated as CSS states one (a contract started in code): the value as it is, on each size property, never a var()
// of its text (https://developer.mozilla.org/en-US/docs/Web/CSS/width, its syntax: <percentage>, max-content,
// min-content, fit-content, fit-content(<length-percentage>), a math function); a token keeps its var()
{ const each = (v) => ['width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight'].map((k, i) => decl({ kind: 'container', [k]: v }, {})[['inline-size', 'block-size', 'min-inline-size', 'min-block-size', 'max-inline-size', 'max-block-size'][i]]);
  const wrong = (vs) => vs.filter((v) => !each(v).every((x) => x === v)).map((v) => [v, each(v)]);
  // covers to-code: css-percent-size
  ok('a percentage or a calc() stated as a size is written as it is, a token by its variable', !wrong(['50%', '33.5%', 'calc(100% - 16px)']).length && each('Size/50%').every((x) => x === 'var(--size-50-)')
    && decl({ kind: 'container', width: '50%' }, { grid: true })['inline-size'] === '50%', JSON.stringify([wrong(['50%', '33.5%', 'calc(100% - 16px)']), each('Size/50%')]));
  // covers to-code: css-intrinsic-keywords
  ok('min-content, max-content, fit-content and fit-content(200px) stated as a size are written as they are', !wrong(['min-content', 'max-content', 'fit-content', 'fit-content(200px)']).length, JSON.stringify(wrong(['min-content', 'max-content', 'fit-content', 'fit-content(200px)']))); }
// a token on a part of an effect with no style (https://developers.figma.com/docs/plugins/api/VariableBindableEffectField/:
// color, offsetX, offsetY, radius, spread; a blur's radius) is that part's var(), a blur's halved as its number is
{ const d = declarations({ kind: 'container', shadow: { layers: [{ type: 'DROP_SHADOW', x: 'Space/1', y: 'Space/2', blur: 'Blur/m', spread: 'Space/3', color: 'Shade' }, { type: 'LAYER_BLUR', blur: 'Blur/m' }] } }, {}, names), v = Object.fromEntries(d.decls);
  // covers to-code: bound-effect
  ok('a token on a shadow\'s offset, blur or spread, or on a blur, is written by its variable',
    v['box-shadow'] === 'var(--space-1) var(--space-2) var(--blur-m) var(--space-3) var(--shade)' && v.filter === 'blur(calc(var(--blur-m) / 2))' && !d.unread.length, JSON.stringify(d)); }
// a token nothing names is said, a gap, and only the layer it is on is left out
{ const none = { ...names, token: (t) => (/^No/.test(t) ? undefined : names.token(t)) }, drop = { type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000' };
  const wrong = [['x', 'offset'], ['y', 'offset'], ['blur', 'blur'], ['spread', 'spread'], ['color', 'colour']].filter(([k, what]) => {
    const d = declarations({ kind: 'container', shadow: { layers: [drop, { ...drop, [k]: 'No/1' }] } }, {}, none), v = Object.fromEntries(d.decls);
    return !(v['box-shadow'] === '0 1px 2px 0 #000000' && d.unstated?.gaps.some((g) => g.at === 'shadow' && g.why === `its ${what} No/1, no token named`)); });
  const blur = declarations({ kind: 'container', shadow: { layers: [{ type: 'LAYER_BLUR', blur: 'No/1' }] } }, {}, none), style = declarations({ kind: 'container', shadow: 'No/1' }, {}, none);
  // covers to-code: bound-effect
  ok('a token on an effect that nothing names is a gap, said, the other shadows still drawn', !wrong.length && [blur, style].every((d) => !d.decls.length && d.unstated?.gaps.some((g) => g.at === 'shadow')), JSON.stringify([wrong, blur, style])); }
// a shadow on words is their glyphs', not their box's: text-shadow, its blur read as box-shadow's, the first on top, no
// spread and no inset (https://www.w3.org/TR/css-text-decor-4/#text-shadow-property; no spread or inset in the property MDN documents, https://developer.mozilla.org/en-US/docs/Web/CSS/text-shadow); a style, a box-shadow list whose
// layers the contract does not hold, is a gap there
{ const drop = (o) => ({ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#00000040', ...o }), on = (e) => { const d = declarations(e, {}, names); return { ...d, v: Object.fromEntries(d.decls) }; };
  const t = on({ kind: 'text', shadow: { layers: [drop({ y: 'Space/1' }), drop({ x: 1, blur: 0, color: 'Shade' })] } }), odd = on({ kind: 'text', shadow: { layers: [drop({ spread: 3 }), drop({ type: 'INNER_SHADOW' })] } });
  const style = on({ kind: 'text', shadow: 'Elevation/1' }), none = on({ kind: 'text', shadow: 'none' });
  // covers to-code: shadow-on-text
  ok('a drop shadow on a text is text-shadow, top first; its spread and an inner one said; a style on it a gap; cleared, none',
    t.v['text-shadow'] === '1px 2px 0 var(--shade), 0 var(--space-1) 4px #00000040' && !('box-shadow' in t.v) && !t.unread.length
    && odd.v['text-shadow'] === '0 2px 4px #00000040' && odd.unread.some((u) => /spread/.test(u)) && odd.unread.some((u) => /inner/.test(u))
    && !style.decls.length && style.unstated.gaps.some((g) => g.at === 'shadow') && none.v['text-shadow'] === 'none' && !('box-shadow' in none.v), JSON.stringify([t, odd, style, none]));
  // a vector's follows its outline: filter: drop-shadow(), its third length the standard deviation, half box-shadow's blur
  // (https://www.w3.org/TR/filter-effects-1/#funcdef-filter-drop-shadow), before the layer's own blur; two are chained,
  // the second drawn of the first too, said; a rectangle's stays its box's
  const paths = [{ data: 'M 0 0 L 10 0 L 10 10 Z', windingRule: 'NONZERO' }], v = on({ kind: 'graphic', paths, shadow: { layers: [drop(), { type: 'LAYER_BLUR', blur: 6 }] } });
  const svg = Object.fromEntries(declarations({ kind: 'graphic', paths, shadow: { layers: [drop({ blur: 'Blur/m' })] } }, { vector: true }, names).decls);
  const two = on({ kind: 'graphic', paths, shadow: { layers: [drop(), drop({ y: 1, blur: 0 })] } }), box = on({ kind: 'graphic', shape: 'rectangle', shadow: { layers: [drop()] } });
  // covers to-code: shadow-on-vector
  ok('a drop shadow on a vector is filter: drop-shadow() at half the blur, before its layer blur; two chained, said; a rectangle\'s is box-shadow',
    v.v.filter === 'drop-shadow(0 2px 2px #00000040) blur(3px)' && !('box-shadow' in v.v) && svg.filter === 'drop-shadow(0 2px calc(var(--blur-m) / 2) #00000040)'
    && two.v.filter === 'drop-shadow(0 1px 0 #00000040) drop-shadow(0 2px 2px #00000040)' && two.unread.some((u) => /^shadow \(2 drop shadows/.test(u))
    && box.v['box-shadow'] === '0 2px 4px 0 #00000040' && !('filter' in box.v), JSON.stringify([v, svg, two, box])); }
// the three modes CSS names otherwise (https://developer.mozilla.org/en-US/docs/Web/CSS/mix-blend-mode, its values: normal,
// …, plus-darker, plus-lighter; https://developers.figma.com/docs/plugins/api/BlendMode/ LINEAR_BURN, LINEAR_DODGE and
// PASS_THROUGH, a layer's own default, which blends nothing: normal, CSS's initial)
for (const [id, mode, css] of [
  // covers to-code: blend-plus-lighter blend-plus-darker blend-pass-through
  ['blend-plus-lighter', 'linear_dodge', 'plus-lighter'], ['blend-plus-darker', 'linear_burn', 'plus-darker'], ['blend-pass-through', 'pass_through', 'normal']]) {
  const got = decl({ kind: 'container', blend: mode }, {})['mix-blend-mode'];
  ok(`${id}: Figma's ${mode} is written ${css}`, got === css, got); }
// a blend whose support the capability's note holds in doubt is written and said, and no other is
{ const said = (e) => declarations({ kind: 'container', ...e }, { pseudo: true }, names).unread.filter((u) => /blend/.test(u));
  const cast = said({ width: 10, height: 10, shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#00000040', blendMode: 'LINEAR_BURN' }] } });
  ok('plus-darker is written and said to be drawn by no browser the repo can name; plus-lighter and a standard blend say nothing', /^blend \(plus-darker: .*formal syntax.*no browser support data/.test(said({ blend: 'linear_burn' })[0] || '')
    && cast.some((u) => /^shadow\.blendMode \(plus-darker: .*formal syntax/.test(u)) && !said({ blend: 'linear_dodge' }).length && !said({ blend: 'multiply' }).length && !said({ blend: 'pass_through' }).length, JSON.stringify([said({ blend: 'linear_burn' }), cast])); }
// a text's bound face fields as derive holds them, { token }: a family and a line height by their variables, the typed family
// beside one a family and never a variable; a style name's token holds a name no CSS property takes, so it is said
{ const t = (typography) => { const d = declarations({ kind: 'text', typography }, {}, names); return { v: Object.fromEntries(d.decls), unread: d.unread }; }, face = { fontFamily: 'Inter', fontSize: 14, fontWeight: 600, lineHeight: 20 };
  const both = t({ ...face, fontFamily: { token: 'Font/sans' }, fontSize: 'Font/size', lineHeight: { token: 'Font/line' } }), line = t({ ...face, lineHeight: { token: 'Font/line' } }), style = t({ ...face, fontStyle: { token: 'Font/style' } });
  // covers to-code: bound-text-fields
  ok('a bound family and a bound line height are their variables, a typed family beside one is that family, a bound style name is said',
    both.v['font-family'] === 'var(--font-sans)' && both.v['line-height'] === 'var(--font-line)' && both.v['font-size'] === 'var(--font-size)' && !both.unread.length
    && line.v['font-family'] === '"Inter"' && line.v['line-height'] === 'var(--font-line)' && !line.unread.length
    && style.v['font-family'] === '"Inter"' && !('font-style' in style.v) && style.v['font-weight'] === '600' && style.unread.length === 1 && /^typography\.fontStyle \(Font\/style: /.test(style.unread[0]), JSON.stringify([both, line, style])); }
// a token on a text's own field (https://developers.figma.com/docs/plugins/api/VariableBindableTextField/) is its var(), a
// number its px
{ const t = decl({ kind: 'text', paragraphIndent: 'Space/2', letterSpacing: 'Track/1' }, {}), n = decl({ kind: 'text', paragraphIndent: 12 }, {});
  // covers to-code: bound-text-fields
  ok('a token on a paragraph indent or a letter spacing is written by its variable, a number in px', t['text-indent'] === 'var(--space-2)' && t['letter-spacing'] === 'var(--track-1)' && n['text-indent'] === '12px', JSON.stringify([t, n])); }
// a fact the contract does not record is a gap: said, and nothing written for it, never 0, 50%, unset or a token's name made
// of what it holds (toolkit-standard §D 15)
{ const read = (e, at = {}) => { const d = declarations(e, at, names); return { v: Object.fromEntries(d.decls), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.at), whys: (d.unstated?.gaps || []).map((g) => `${g.at}: ${g.why}`) }; };
  const box = { width: 100, height: 50, border: { start: 0, end: 0, top: 0, bottom: 0 } };
  // an override on a placed instance, and on a part inside one: the component's own fill stands, the gap is named
  const { sheetAndGaps } = await import('./to-code.mjs');
  const tag = { contract: 1, component: 'Tag', folder: 'tag', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 20, height: 20, background: 'C/soft' }, pic: { kind: 'container', parent: 'root', width: 8, height: 8, background: 'C/line' } } };
  const card = (over, inside, variants = []) => ({ contract: 1, component: 'Card', folder: 'card', props: { on: { type: 'boolean', default: false, figma: 'On' } }, variants, anatomy: { root: { kind: 'container', width: 40, height: 40 },
    tag: { kind: 'instance', component: 'Tag', parent: 'root', ...over }, ...(inside && { 'tag/pic': { kind: 'container', parent: 'tag', width: 8, height: 8, ...inside } }) } });
  const placed = (c) => { const r = sheetAndGaps(c, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tag: tag, Card: c } }); return { css: r.css.replace(/\/\*[\s\S]*?\*\//g, ''), at: r.unstated.gaps.map((g) => g.at) }; };
  const own = placed(card({ background: 'IMAGE' })), deep = placed(card({}, { background: 'IMAGE' })), whole = placed(card({ background: 'IMAGE:FILL' }));
  ok('an image fill of no scale mode set on a placed instance is a gap, its component\'s own fill never unset', own.at.join() === 'tag.background' && !/background[a-z_-]*:/.test(own.css) && !whole.at.length && /background[a-z_-]*:/.test(whole.css), JSON.stringify([own, whole]));
  ok('…and on a part inside a placed component', deep.at.join() === 'tag/pic.background' && !/background[a-z_-]*:/.test(deep.css), JSON.stringify(deep));
  const turned = placed(card({ background: 'C/one' }, { background: 'C/one' }, [{ when: { on: true }, set: { 'tag.background': 'IMAGE', 'tag/pic.background': 'IMAGE' } }]));
  ok('…and in a variant over the defaults\' own override: back to the component\'s own fill, never unset', turned.at.sort().join() === 'tag.background,tag/pic.background' && !/background[a-z_-]*: (unset|initial|;)/.test(turned.css) && /var\(--c-soft\)/.test(turned.css) && /var\(--c-line\)/.test(turned.css), JSON.stringify(turned));
  // centred by its near offset alone, its size or its parent's not known: where its centre sits is not known
  const mid = (o, at) => read({ kind: 'container', position: 'absolute', absolute: { x: 10, y: 10 }, constraints: { horizontal: 'center', vertical: 'center' }, ...o }, at);
  const lone = [mid({}, { box }), mid({ width: 8, height: 8 }, {}), mid({ width: 8, height: 8 }, { box: { ...box, width: null, height: null } })], known = mid({ width: 8, height: 8 }, { box });
  ok('a part centred with its near offset alone, its size or its parent\'s not known, is written at no inset and said', lone.every((d) => d.gaps.join() === 'absolute.end,absolute.bottom' && !Object.keys(d.v).some((p) => /^inset|^translate/.test(p))) && !known.gaps.length && 'inset-inline-start' in known.v, JSON.stringify([lone, known]));
  // a variable the snapshot could not name, wherever a name is written
  const V = 'VariableID:1:2', stops = [{ position: 0, color: '#ff0000' }, { position: 1, color: V }], turn = [[1, 0, 0], [0, 1, 0]];
  const unnamed = { 'a vector\'s fill': [{ kind: 'graphic', background: V }, { vector: true }, 'background'], 'a vector\'s stroke': [{ kind: 'graphic', border: { color: V, width: 1 } }, { vector: true }, 'border'], 'a text\'s colour': [{ kind: 'text', color: V }, {}, 'color'],
    'a text\'s stacked colours': [{ kind: 'text', color: ['C/one', V] }, {}, 'color'], 'a stroke': [{ kind: 'container', border: { color: V, width: 1, align: 'inside', inLayout: true } }, {}, 'border'], 'a ring': [{ kind: 'container', border: { color: V, width: 1 } }, {}, 'border'],
    'a fill\'s stop': [{ kind: 'container', background: { type: 'GRADIENT_LINEAR', transform: turn, stops } }, {}, 'background'], 'a stroke\'s stop': [{ kind: 'container', border: { color: { type: 'GRADIENT_LINEAR', transform: turn, stops }, width: 1, inLayout: true } }, {}, 'border'],
    'a radius': [{ kind: 'container', radius: V }, {}, 'radius'], 'a corner': [{ kind: 'container', radius: [V, 0, 0, 0] }, {}, 'radius'], 'a gap': [{ kind: 'container', layout: { direction: 'row', gap: V } }, { holds: true }, 'layout'], 'an opacity': [{ kind: 'container', opacity: V }, {}, 'opacity'],
    'a width': [{ kind: 'container', width: V }, {}, 'width'], 'a shadow\'s colour': [{ kind: 'container', shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: V }] } }, {}, 'shadow'] };
  const bad = Object.entries(unnamed).map(([what, [e, at, field]]) => [what, field, read(e, at)]).filter(([, field, d]) => /variableid|undefined/i.test(JSON.stringify(d.v)) || d.whys.join() !== `${field}: a variable the snapshot could not name`);
  ok('a variable the snapshot could not name is a gap on its field, once, never a token named after its id', !bad.length, JSON.stringify(bad));
  const lit = read({ kind: 'container', border: { color: V, width: 1 }, shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000' }] } });
  ok('…and a ring with no name leaves the shadow beside it drawn', lit.v['box-shadow'] === '0 1px 2px 0 #000000' && lit.gaps.join() === 'border', JSON.stringify(lit));
  // a grid cell's line and span, a scaled part's offset and size
  const cell = read({ kind: 'container', cell: { column: 1, columnSpan: 1, rowSpan: 1 } }, { grid: true }), span = read({ kind: 'container', cell: { row: 0, rowSpan: 1, column: 1 } }, { grid: true });
  ok('a grid cell whose line or span is not recorded is a gap, the other axis written', cell.gaps.join() === 'cell.row' && cell.v['grid-column'] === '2' && !('grid-row' in cell.v) && span.gaps.join() === 'cell.column' && span.v['grid-row'] === '1', JSON.stringify([cell, span]));
  const scaled = (o, at = { box }) => read({ kind: 'container', position: 'absolute', constraints: { horizontal: 'scale', vertical: 'min' }, absolute: { x: 10, y: 0 }, width: 20, height: 10, ...o }, at);
  const noOffset = scaled({ absolute: { y: 0 } }), noSize = scaled({ width: undefined }), hug = scaled({ width: 'hug' }), noBox = scaled({}, {});
  ok('a scaled part with no offset or no size recorded is a gap; one whose size or parent is no number, what CSS cannot say',
    noOffset.gaps.join() === 'absolute.x' && noSize.gaps.join() === 'width' && [hug, noBox].every((d) => !d.gaps.length && d.unread.some((u) => /is no number/.test(u))), JSON.stringify([noOffset, noSize, hug, noBox]));
  const inGrid = placed({ ...card({ cell: { column: 0, columnSpan: 1, rowSpan: 1 } }), anatomy: { ...card({ cell: { column: 0, columnSpan: 1, rowSpan: 1 } }).anatomy, root: { kind: 'container', width: 40, height: 40, layout: { direction: 'grid', grid: { columns: 1, rows: 1, columnSizes: [{ type: 'FLEX', value: 1 }], rowSizes: [{ type: 'FLEX', value: 1 }] } } } } });
  ok('…and a placed component\'s own place in a grid says it too', inGrid.at.join() === 'tag.cell.row', JSON.stringify(inGrid.at));
  // a gradient's stop with no colour, and a transform recorded apart from one CSS cannot draw
  const paint = (type, o) => read({ kind: 'container', width: 10, height: 10, background: { type, transform: turn, stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }], ...o } });
  const bare = ['GRADIENT_LINEAR', 'GRADIENT_RADIAL'].map((t) => paint(t, { stops: [{ position: 0, color: '#ff0000' }, { position: 1 }] }));
  ok('a gradient stop with no colour recorded is a gap', bare.every((d) => d.whys.join() === 'background: a gradient a stop of which names no colour' && !('background' in d.v)), JSON.stringify(bare));
  const flat = paint('GRADIENT_RADIAL', { transform: undefined }), askew = paint('GRADIENT_RADIAL', { transform: [[0.7, 0.4, 0], [-0.4, 0.9, 0]] });
  ok('a radial gradient recorded without its transform is a gap; one turned off the axes is what CSS cannot say', flat.whys.join() === 'background: a radial gradient recorded without its transform' && !askew.gaps.length && askew.unread.some((u) => /turned off the box's axes/.test(u)), JSON.stringify([flat, askew]));
  // a shadow's every part, and a blur's radius
  const drop = { type: 'DROP_SHADOW', x: 1, y: 1, blur: 2, spread: 0, color: '#000000' };
  const parts = [['x', 'offset'], ['y', 'offset'], ['blur', 'blur'], ['spread', 'spread'], ['color', 'colour']].map(([k, what]) => [k, what, read({ kind: 'container', shadow: { layers: [drop, { ...drop, [k]: undefined }] } })]).filter(([, what, d]) => d.whys.join() !== `shadow: its ${what} not recorded` || d.v['box-shadow'] !== '1px 1px 2px 0 #000000');
  ok('a shadow whose offset, blur, spread or colour is not recorded is a gap, never 0, the other shadows still drawn', !parts.length, JSON.stringify(parts));
  const vec = read({ kind: 'graphic', paths: [{ data: 'M 0 0 L 10 0 L 10 10 Z' }], shadow: { layers: [{ ...drop, blur: undefined }] } }), words = read({ kind: 'text', shadow: { layers: [{ ...drop, spread: undefined }] } });
  ok('…a vector\'s blur too; a text\'s spread, which text-shadow has none of, is none', vec.gaps.join() === 'shadow' && !('filter' in vec.v) && !words.gaps.length && words.v['text-shadow'] === '1px 1px 2px #000000', JSON.stringify([vec, words]));
  const soft = ['LAYER_BLUR', 'BACKGROUND_BLUR'].map((type) => read({ kind: 'container', shadow: { layers: [{ type }] } }));
  ok('a blur whose radius is not recorded is a gap', soft.every((d) => d.whys.join() === 'shadow: its blur not recorded' && !Object.keys(d.v).length), JSON.stringify(soft));
  const corner = read({ kind: 'container', radius: [4, undefined, 4, 4] });
  ok('a corner whose radius is not recorded is a gap, never 0', corner.gaps.join() === 'radius' && !('border-radius' in corner.v), JSON.stringify(corner)); }
// a variant whose own value is a gap leaves the defaults' standing, as an override on a placed instance does, never unset;
// what CSS cannot say of an override on a placed instance, or on a part inside one, is said
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const own = (over) => sheetAndGaps({ contract: 1, component: 'Pin', folder: 'pin', props: { on: { type: 'boolean', default: false, figma: 'On' }, big: { type: 'boolean', default: false, figma: 'Big' } }, anatomy: { root: { kind: 'container', width: 40, height: 40, background: 'C/soft', radius: 4 } },
    variants: [{ when: { big: true }, set: { 'root.background': 'C/line' } }, { when: { on: true }, set: over }] }, 'pin', {});
  const fill = own({ 'root.background': 'IMAGE' }), corner = own({ 'root.radius': [4, null, 4, 4] }), crop = own({ 'root.background': 'IMAGE:CROP' });
  ok('a part\'s own value that is a gap in a variant is said, and the defaults\' stands: never unset', fill.unstated.gaps.map((g) => g.at).join() === 'root.background' && !/background[a-z-]*: (unset|initial)/.test(uncommented(fill.css)) && /var\(--c-soft\)/.test(fill.css)
    && corner.unstated.gaps.map((g) => g.at).join() === 'root.radius' && !/border-radius: unset/.test(uncommented(corner.css)), fill.css + corner.css);
  ok('…one CSS cannot say is said as that', !crop.unstated.gaps.length && /CSS cannot say it: background \(an image fill at CROP[^)]*\) on root/.test(crop.css), crop.css);
  const tag = { contract: 1, component: 'Tag', folder: 'tag', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 20, height: 20, background: 'C/soft' }, pic: { kind: 'container', parent: 'root', width: 8, height: 8, background: 'C/line' } } };
  const card = (over, inside) => { const c = { contract: 1, component: 'Card', folder: 'card', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 40, height: 40 }, tag: { kind: 'instance', component: 'Tag', parent: 'root', ...over }, ...(inside && { 'tag/pic': { kind: 'container', parent: 'tag', width: 8, height: 8, ...inside } }) } }; return sheetAndGaps(c, 'card', { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { Tag: tag, Card: c } }); };
  // covers to-code: fill-video
  const wrong = [['IMAGE:CROP', 'an image fill at CROP'], ['VIDEO', 'a video paint']].flatMap(([bg, why]) => [[card({ background: bg }), 'tag'], [card({}, { background: bg }), 'tag/pic']].filter(([r, id]) => r.unstated.gaps.length || !new RegExp(`CSS cannot say it: background \\(${why}[^)]*\\) on ${id}\\. `).test(r.css)).map(([r]) => r.css));
  ok('…and on a placed instance, or a part inside one, it is said too', !wrong.length, wrong.join('\n'));
  ok('…an override CSS can write says nothing', !/CSS cannot say it/.test(card({ background: 'C/one' }, { background: 'C/one', filled: true }).css)); }
// a wrapped layout's lines, a grid's flow, a ratio, a trimmed text, its features and its link
{ const read = (e, at = {}) => { const d = declarations(e, at, names); return { v: Object.fromEntries(d.decls), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.at) }; };
  const wrap = (l) => read({ kind: 'container', layout: { direction: 'row', wrap: true, gap: 4, crossGap: 8, ...l } }, { holds: true });
  const auto = wrap({}), spread = wrap({ counterAxisAlignContent: 'SPACE_BETWEEN' }), one = wrap({ wrap: undefined, counterAxisAlignContent: 'SPACE_BETWEEN' });
  // Figma divides the free space between the lines and respects counterAxisSpacing only at AUTO (@figma/plugin-typings,
  // counterAxisAlignContent); align-content takes space-between (mdn-data)
  // covers to-code: align-content
  ok('wrapped lines spread apart are align-content: space-between, their gap set aside; on a layout that does not wrap, said', spread.v['align-content'] === 'space-between' && !('row-gap' in spread.v) && !spread.unread.length && auto.v['row-gap'] === '0.5rem' && !('align-content' in auto.v)
    && !('align-content' in one.v) && one.unread.some((u) => /^layout\.counterAxisAlignContent/.test(u)), JSON.stringify([auto, spread, one]));
  const grid = (g) => read({ kind: 'container', layout: { direction: 'grid', grid: { columns: 1, rows: 1, columnSizes: [{ type: 'FLEX', value: 1 }], rowSizes: [{ type: 'FIXED', value: 20 }], ...g } } }, { holds: true });
  const flow = grid({ gridItemsPositioning: 'ROW_AUTO_FLOW' }), rows = grid({ gridAutoTracks: 'ROWS' }), still = grid({});
  // covers to-code: grid-auto-flow
  ok('a grid whose items flow by order is grid-auto-flow: row; one placed by hand says none', flow.v['grid-auto-flow'] === 'row' && !flow.unread.length && !('grid-auto-flow' in still.v) && !still.unread.length, JSON.stringify([flow, still]));
  // (Figma's typings state no size for a row it adds)
  // covers to-code: grid-auto-tracks
  ok('a grid that adds rows by itself: the size of an added row is recorded nowhere, so grid-auto-rows is not written but said, the rows it has written', !('grid-auto-rows' in rows.v) && rows.gaps.join() === 'layout.grid.gridAutoTracks' && rows.v['grid-template-rows'] === '1.25rem', JSON.stringify(rows));
  const ratio = (o, at) => read({ kind: 'container', width: 160, height: 90, targetAspectRatio: { x: 16, y: 9 }, ...o }, at), sized = ratio({}), across = ratio({ width: 'fill' }, { row: false, flow: true }), down = ratio({ height: 'fill' }, { row: false, flow: true }), odd = ratio({ targetAspectRatio: { x: 16 } });
  // covers to-code: aspect-ratio
  ok('a locked ratio is aspect-ratio, a size the ratio gives beside a side that fills left to it; one side of it missing is a gap', sized.v['aspect-ratio'] === '16 / 9' && sized.v['block-size'] === '5.625rem' && !sized.unread.length
    && across.v['aspect-ratio'] === '16 / 9' && !('block-size' in across.v) && across.v.flex === 'none' && !('inline-size' in down.v) && !('aspect-ratio' in odd.v) && odd.gaps.join() === 'targetAspectRatio', JSON.stringify([sized, across, down, odd]));
  const put = ratio({ kind: 'instance', component: 'Tag', width: 'fill' }, { row: false, flow: true });
  ok('…a placed component\'s own size there gives way to the ratio', put.v['aspect-ratio'] === '16 / 9' && put.v['block-size'] === 'auto' && put.v.flex === 'none', JSON.stringify(put));
  const trim = read({ kind: 'text', leadingTrim: 'CAP_HEIGHT' }), mixed = read({ kind: 'text', leadingTrim: 'mixed' });
  // covers to-code: leading-trim
  ok('a text trimmed to its cap height is text-box: trim-both cap alphabetic; a mixed one is said', trim.v['text-box'] === 'trim-both cap alphabetic' && !trim.unread.length && !('text-box' in mixed.v) && mixed.unread.some((u) => /^leadingTrim/.test(u)), JSON.stringify([trim, mixed]));
  const ot = read({ kind: 'text', openTypeFeatures: { CALT: false, SS01: true } }), some = read({ kind: 'text', openTypeFeatures: 'mixed' });
  // covers to-code: opentype
  ok('OpenType features are font-feature-settings, each tag in the case fonts register it, on or off; mixed ones are said', ot.v['font-feature-settings'] === '"calt" off, "ss01" on' && !ot.unread.length && !('font-feature-settings' in some.v) && some.unread.some((u) => /^openTypeFeatures/.test(u)), JSON.stringify([ot, some]));
  const url = read({ kind: 'text', hyperlink: { type: 'URL', value: 'https://example.com' } }), node = read({ kind: 'text', hyperlink: { type: 'NODE', value: '1:2' } });
  // covers to-code: hyperlink
  ok('a link is the markup\'s, said in the sheet; one to a layer says it has no address', !Object.keys(url.v).length && /^hyperlink \(.*<a href>/.test(url.unread.join()) && !Object.keys(node.v).length && /^hyperlink \(.*a layer/.test(node.unread.join()), JSON.stringify([url, node])); }
// a paint's own facts, a scrolling frame, a blur that grows and a percent line height
{ const read = (e, at = {}) => { const d = declarations(e, at, names); return { v: Object.fromEntries(d.decls), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.why) }; };
  const box = (background, o) => read({ kind: 'container', width: 40, height: 40, background, ...o }), solid = (o) => ({ type: 'SOLID', color: 'C/top', ...o });
  const spread = ['space-evenly', 'space-around'].map((align) => read({ kind: 'container', layout: { direction: 'row', align } }, { holds: true }));
  // covers to-code: main-align-space-evenly main-align-space-around
  ok('items spread evenly or around are justify-content by the same word', spread[0].v['justify-content'] === 'space-evenly' && spread[1].v['justify-content'] === 'space-around' && !spread.some((d) => d.unread.length), JSON.stringify(spread));
  const over = box(['C/low', solid({ blendMode: 'COLOR_BURN' })]), low = box(solid({ blendMode: 'MULTIPLY' })), none = ['LINEAR_DODGE', 'LINEAR_BURN'].map((blendMode) => box(['C/low', solid({ blendMode })]));
  // covers to-code: fill-blend
  ok('a paint\'s blend is background-blend-mode, a word a layer; with nothing under it, or in a mode that property has no word for, it is said, never swapped',
    over.v['background-blend-mode'] === 'color-burn, normal' && over.v.background === 'linear-gradient(var(--c-top), var(--c-top)), var(--c-low)' && !over.unread.length
    && low.v.background === 'var(--c-top)' && !('background-blend-mode' in low.v) && low.unread.some((u) => /^background \(a paint's blend multiply with nothing under it/.test(u))
    && none.every((d) => !('background-blend-mode' in d.v) && d.v.background) && /no plus-lighter\)$/.test(none[0].unread.join()) && /no plus-darker\)$/.test(none[1].unread.join()), JSON.stringify([over, low, none]));
  const hidden = [box(undefined), box([]), box(['C/low'])];
  ok('a hidden paint, which the contract leaves out of the list, draws no layer: none at all where it was the only one', hidden.slice(0, 2).every((d) => !Object.keys(d.v).some((p) => /^background/.test(p)) && !d.unread.length) && hidden[2].v.background === 'var(--c-low)', JSON.stringify(hidden));
  const word = read({ kind: 'text', color: solid({ blendMode: 'MULTIPLY' }) }), words = read({ kind: 'text', color: ['C/low', solid({ blendMode: 'SCREEN' })] }), vec = read({ kind: 'graphic', paths: [{ data: 'M 0 0 L 9 0 L 9 9 Z' }], background: solid({ opacity: 0.5 }) }, { vector: true });
  ok('…on a text and a vector too, a paint\'s opacity a share of its colour, a colour not named a gap', word.v.color === 'var(--c-top)' && word.unread.some((u) => /^color \(a paint's blend multiply/.test(u)) && words.v['background-blend-mode'] === 'screen, normal'
    && vec.v.fill === 'color-mix(in srgb, var(--c-top) 50%, transparent)' && box(solid({ color: undefined })).gaps.join() === 'a solid paint that names no colour', JSON.stringify([word, words, vec]));
  const turn = [[0, 1, 0], [-1, 0, 1]], sweep = (o, size) => box({ type: 'GRADIENT_ANGULAR', transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: 'C/top' }], ...o }, size);
  const square = sweep({}), turned = sweep({ transform: turn }), wide = sweep({}, { width: 80 }), bare = sweep({ transform: undefined }), askew = sweep({ transform: [[1, 0, 0], [0, 2, 0]] }), part = sweep({ stops: [{ position: 0.25, color: '#ff0000' }, { position: 0.75, color: '#0000ff' }] });
  // covers to-code: fill-angular
  ok('an angular gradient on a square box is a conic-gradient from its handle, its seam blended; on any other box, or stretched, it is said; with no transform a gap',
    square.v.background === 'conic-gradient(from 90deg at 50% 50%, #ff0000 0%, var(--c-top) 100%)' && !square.unread.length && turned.v.background !== square.v.background && /^conic-gradient\(from \d+deg at 50% 50%/.test(turned.v.background)
    && part.v.background === 'conic-gradient(from 90deg at 50% 50%, #800080 0deg, #ff0000 25%, #0000ff 75%, #800080 360deg)' && ![wide, bare, askew].some((d) => d.v.background) && /unit square/.test(wide.unread.join()) && bare.gaps.length === 1 && /stretches or mirrors/.test(askew.unread.join()), JSON.stringify([square, turned, part, wide, bare, askew]));
  const image = (o) => box({ type: 'IMAGE', scaleMode: 'FILL', ...o }), toned = image({ filters: { contrast: 0.4 } }), crop = image({ scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 0.5, 0.25]] });
  // covers to-code: image-filters
  ok('an image\'s filters are said by name, the image still drawn', / center \/ cover no-repeat$/.test(toned.v.background) && toned.unread.join() === 'background (an image fill\'s filters, contrast: CSS filters the whole element, not one background layer)', JSON.stringify(toned));
  const tiled = image({ scaleMode: 'TILE', scalingFactor: 0.5 });
  ok('…and a tile\'s own scale', / repeat$/.test(tiled.v.background) && /scalingFactor: not written/.test(tiled.unread.join()), JSON.stringify(tiled));
  // covers to-code: fill-image-crop
  ok('a cropped image is said, never drawn at a fit it does not have', !('background' in crop.v) && /^background \(an image fill at CROP/.test(crop.unread.join()), JSON.stringify(crop));
  const pattern = box({ type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 0, y: 0 } });
  // covers to-code: fill-pattern
  ok('a pattern is said, never taken for a colour', !('background' in pattern.v) && pattern.unread.join() === 'background (a pattern paint)', JSON.stringify(pattern));
  const off = read({ kind: 'container', width: 40, height: 40, hiddenFills: [{ at: 0, paint: '#00ff00' }] });
  // covers to-code: fill-visible
  ok('a fill switched off is said, and nothing painted for it', !Object.keys(off.v).some((p) => /^background/.test(p)) && off.unread.join() === 'hiddenFills', JSON.stringify(off));
  const strokes = read({ kind: 'container', width: 40, height: 40, border: { color: ['C/low', 'C/top'], width: 1, align: 'inside' } });
  // covers to-code: stroke-multiple
  ok('several strokes on one box are said, none drawn for the others', !Object.keys(strokes.v).some((p) => /^(border|outline|box-shadow)/.test(p)) && /^border \(a list of stroke paints/.test(strokes.unread.join()), JSON.stringify(strokes));
  const grows = read({ kind: 'container', shadow: { layers: [{ type: 'BACKGROUND_BLUR', blurType: 'PROGRESSIVE', blur: 8, startRadius: 0, startOffset: { x: 0, y: 0 }, endOffset: { x: 0, y: 1 } }] } });
  ok('a blur that grows across the box is said, never drawn as one even blur', !('backdrop-filter' in grows.v) && /^shadow \(a progressive background blur/.test(grows.unread.join()), JSON.stringify(grows));
  const tall = read({ kind: 'text', typography: typeFromFigma({ fontSize: 16, lineHeight: '150%', fontFamily: 'Inter', fontStyle: 'Regular' }) });
  // covers to-code: line-height-percent
  ok('a percent line height is the length it comes to at its own size', tall.v['line-height'] === '1.5rem' && !tall.unread.length, JSON.stringify(tall));
  const scroll = (overflowDirection, o = { overflow: 'hidden' }) => read({ kind: 'container', overflowDirection, ...o }), across = scroll('HORIZONTAL'), down = scroll('VERTICAL'), both = scroll('BOTH'), open = scroll('VERTICAL', {}), still = scroll('NONE');
  // covers to-code: css-overflow-scroll
  ok('a frame that scrolls is overflow auto on its axis, the other cut; one open on the other axis is said', across.v.overflow === 'auto hidden' && down.v.overflow === 'hidden auto' && both.v.overflow === 'auto' && still.v.overflow === 'hidden'
    && ![across, down, both, still].some((d) => d.unread.length) && open.v.overflow === 'hidden auto' && /^overflow \(open on the axis/.test(open.unread.join()), JSON.stringify([across, down, both, open, still])); }
// a mask: the parts after it cut to its outline, each in its own box; what no clip-path states is said on the mask
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const pin = (x, y, width, height, o) => ({ kind: 'container', parent: 'root', width, height, position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x, y }, background: 'C/line', ...o });
  const css = (m, photo) => sheetAndGaps({ contract: 1, component: 'Pic', folder: 'pic', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 40, height: 40 }, under: pin(0, 0, 40, 40), shade: pin(10, 5, 20, 20, { mask: true, maskType: 'VECTOR', ...m }), photo: pin(0, 0, 40, 30, photo) } }, 'pic', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }).css;
  const square = css({ radius: 4 }), round = css({ shape: 'ellipse' }), others = [css({ maskType: 'ALPHA' }), css({ maskType: undefined }), css({}, { width: 'C/w' })];
  // covers to-code: mask
  ok('a mask cuts the parts after it to its outline and paints nothing; one no clip states is said with the parts it cuts, and cuts none',
    has(square, '.ds-pic > .ds-pic__photo', { 'clip-path': 'inset(5px 10px 5px 10px round 4px)' }) && has(square, '.ds-pic > .ds-pic__shade', { visibility: 'hidden' }) && !/mask/.test(square) && (square.match(/clip-path/g) || []).length === 1
    && has(round, '.ds-pic > .ds-pic__photo', { 'clip-path': 'ellipse(10px 10px at 20px 15px)' }) && others.every((c) => !/clip-path:|visibility:/.test(c) && /mask \(it cuts photo: /.test(c)), [square, ...others].join('\n')); }
// a text whose parts differ in more than their fills: a span each, every field the part holds written on it by the text's
// own writer; what only a block takes, and a link, said; colorRanges beside it, an older contract's, unchanged above
{ const { sheetAndGaps, runCuts } = await import('./to-code.mjs');
  const seg = (o, text) => ({ contract: 1, component: 'Note', folder: 'note', props: {}, variants: [], anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Read the terms', color: 'Text/primary', ...text, styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 14, ...o }] } } });
  const run = (o, text) => { const c = seg(o, text), css = sheetAndGaps(c, 'note', { naming: ELEMENT }).css; return { cuts: runCuts(c, 'label'), css, d: Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('> [data-run="1"]')).map((r) => r.d)) }; };
  const all = run({ typography: 'literal 14/20 semibold Brand Sans', letterSpacing: 1, textCase: 'upper', textDecoration: 'underline', openTypeFeatures: { SS01: true }, color: 'Text/link', fillStyle: 'Link' });
  const block = run({ paragraphIndent: 8, textWrapStyle: 'balance', hyperlink: { type: 'URL', value: 'https://example.com' } }), face = run({ typography: 'literal' });
  const two = run({ color: [{ type: 'SOLID', color: '#ff0000' }, { type: 'SOLID', color: '#0000ff', opacity: 0.5 }] });
  const spaced = run({ typography: 'literal 14/20 semibold Brand Sans' }, { typography: 'literal 14/20 regular italic Brand Sans', letterSpacing: 2 });
  ok('a part keeps what it shares with its text and hands back what it does not: only its weight and slant are its own', JSON.stringify(spaced.d) === '{"font-weight":"600","font-style":"normal"}', JSON.stringify(spaced.d));
  // covers to-code: mixed-ranges
  ok('a text of several styles is cut at each part and each part takes every field it holds; what a span cannot hold is said',
    JSON.stringify(all.cuts) === '[0,5,14]' && all.d['font-weight'] === '600' && /Brand Sans/.test(all.d['font-family']) && 'font-size' in all.d && 'line-height' in all.d && 'letter-spacing' in all.d && all.d['text-transform'] === 'uppercase' && /underline/.test(Object.entries(all.d).filter(([k]) => /decoration/.test(k)).join()) && all.d['font-feature-settings'] === '"ss01" on' && /--text-link/.test(all.d.color)
    && !('text-indent' in block.d) && !('text-wrap-style' in block.d) && ['paragraphIndent (', 'textWrapStyle (', 'hyperlink ('].every((f) => block.css.includes(f)) && !('font-size' in face.d) && /typography/.test(face.css) && two.d['background-clip'] === 'text' && two.d.color === 'transparent', JSON.stringify([all.d, block, face, two], null, 1)); }
// a part that hands back a case or a decoration its text does not have, or takes its text's case off, is no gap; what CSS
// draws under every part of a text, its decoration, is one where a part has another; features taken off are written off
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const at = (text, o) => { const css = sheetAndGaps({ contract: 1, component: 'Note', folder: 'note', props: {}, variants: [], anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Read the terms', typography: 'literal 14/20 regular Brand Sans', ...text, styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 14, ...o }] } } }, 'note', { naming: ELEMENT }).css; return { css, d: Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('> [data-run="1"]')).map((r) => r.d)), said: /Not written/.test(css) }; };
  const upper = [at({ textCase: 'upper' }, { textCase: 'none' }), at({ textCase: 'upper' }, { textCase: 'original' })], caps = at({ textCase: 'small_caps' }, { textCase: 'none' }), plain = [at({}, { textCase: 'none' }), at({}, { textDecoration: 'none' })], space = at({ letterSpacing: 2 }, { letterSpacing: 0 });
  ok('a part of a text whose case is none is written so and said nowhere, nor is a decoration of none on a text of none, nor a spacing of 0', upper.every((x) => x.d['text-transform'] === 'none' && !x.said) && caps.d['font-variant-caps'] === 'normal' && !caps.said && plain.every((x) => !Object.keys(x.d).length && !x.said) && space.d['letter-spacing'] === '0' && !space.said, JSON.stringify([upper, caps, plain, space], null, 1));
  const lined = [at({ textDecoration: 'underline' }, { textDecoration: 'none' }), at({ textDecoration: 'underline' }, { textDecoration: 'strikethrough' })], same = at({ textDecoration: 'underline' }, { textDecoration: 'underline' });
  ok('a part whose decoration is not its text\'s is said: CSS draws the text\'s under every part of it', lined.every((x) => /textDecoration \(the underline of the whole text/.test(x.css)) && !same.said && lined[1].d['text-decoration-line'] === 'line-through', JSON.stringify([lined, same], null, 1));
  const off = at({ openTypeFeatures: { SS01: true } }, { openTypeFeatures: {} });
  ok('a part with none of its text\'s font features has them off', off.d['font-feature-settings'] === 'normal' && !off.said, JSON.stringify(off)); }
// a part that fills its row's height up to a cap, through the sheet (browser-fact:percent-height-resolves): stretched in a row
// its content sizes, 100% of one with a height, by what the row says of itself and, where the row fills or takes a share, by
// what holds it; in the one variant or state that hugs, there alone; where nothing says, 100% and said
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const row = (o, crossAlign = 'center') => ({ kind: 'container', layout: { direction: 'row', gap: 0, crossAlign }, ...o }), bar = (o) => ({ kind: 'container', order: 0, width: 20, height: 'fill', maxHeight: 40, background: 'C/line', ...o });
  const sheet = (anatomy, more = {}) => sheetAndGaps({ contract: 1, component: 'Row', folder: 'row', props: {}, variants: [], anatomy, ...more }, 'row', { naming: ELEMENT }).css;
  const of = (css, end = '[data-part="bar"]') => Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith(end)).map((r) => r.d)), said = (css) => /maxHeight \(/.test(css);
  const stretched = (css, end) => { const x = of(css, end); return x['align-self'] === 'stretch' && !/100%/.test(x['block-size'] || ''); }, whole = (css, end) => { const x = of(css, end); return x['block-size'] === '100%' && !('align-self' in x); };
  const one = (o, at) => sheet({ root: row(o, at), bar: bar({ parent: 'root' }) });
  const hugs = [one({ height: 'hug' }), one({ height: 'hug' }, 'start')], fixed = [one({ height: 60 }), one({ height: 'C/h' })], start = one({ height: 60 }, 'start');
  ok('a capped fill down is stretched in a row that hugs or starts its items, and 100% of a row of a stated height; the cap a hugging row cannot centre is said', hugs.every((c) => stretched(c)) && said(hugs[0]) && !said(hugs[1]) && stretched(start) && fixed.every((c) => whole(c) && !said(c)), [...hugs, ...fixed, start].join('\n'));
  const held = (outer, height, o) => sheet({ root: outer, box: row({ parent: 'root', order: 0, height, ...o }), bar: bar({ parent: 'box' }) });
  const column = (o) => ({ kind: 'container', layout: { direction: 'column', gap: 0 }, ...o });
  const given = [held(row({ height: 'hug' }), 'fill'), held(column({ height: 'hug' }), 'fill'), held(row({ height: 60 }), '50%'), held(row({ height: 60 }), 'fill', { maxHeight: 50 })], none = [held(row({ height: 'hug' }), '50%'), held(column({ height: 'hug' }), '50%')];
  ok('a row that fills has the height its parent gives it, and one that takes a share has one only where its parent does', given.every((c) => whole(c) && !said(c)) && none.every((c) => stretched(c) && said(c)), [...given, ...none].join('\n'));
  const unsaid = [one({ height: 'fill' }), one({}), held({ kind: 'container', height: 60 }, 'fill'), held(row({}), '50%')];
  ok('…and where the contract does not say what gives the row its height, 100% is written and said', unsaid.every((c) => whole(c) && said(c)), unsaid.join('\n'));
  const props = { size: { type: 'enum', values: ['tall', 'snug'], default: 'tall' }, state: { type: 'enum', values: ['rest', 'hover'], default: 'rest', role: 'interaction', pointer: ['hover'] } };
  const tree = { root: row({ height: 60 }), bar: bar({ parent: 'root' }) };
  for (const [k, v, cond] of [['size', 'snug', /size="?snug/], ['state', 'hover', /:hover/]]) { const css = sheet(tree, { props: { [k]: props[k] }, variants: [{ when: { [k]: v }, set: { 'root.height': 'hug' } }] });
    const rest = Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('[data-part="bar"]') && !cond.test(r.sel)).map((r) => r.d)), there = Object.assign({}, ...sheetRules(css).filter((r) => r.sel.endsWith('[data-part="bar"]') && cond.test(r.sel)).map((r) => r.d));
    ok(`a row that hugs only at ${k} ${v} stretches it there alone, and hands back its 100%`, rest['block-size'] === '100%' && !('align-self' in rest) && there['align-self'] === 'stretch' && 'block-size' in there && there['block-size'] !== '100%', css); }
  const turned = (height) => sheet({ root: row({ height }), bar: { ...bar({ parent: 'root' }), width: 'fill', height: 20, maxHeight: undefined, maxWidth: 40, rotation: 90 } }), wrap = (css) => sheetRules(css).filter((r) => /bar/.test(r.sel) && r.d['container-type'] === 'size').map((r) => r.d)[0] || {};
  const T = [turned('hug'), turned(60)];
  ok('a part turned a quarter in a row that hugs has its wrapper stretched so, and the cap said as its width\'s', wrap(T[0])['align-self'] === 'stretch' && !('block-size' in wrap(T[0])) && /maxWidth \(/.test(T[0]) && wrap(T[1])['block-size'] === '100%' && !/max(Width|Height) \(/.test(T[1]), T.join('\n'));
  const across = sheet({ root: row({ height: 'hug' }), bar: { ...bar({ parent: 'root' }), rotation: 90, width: 20 } });
  ok('…and its own height, which lies along the row once turned, is said nowhere', !/max(Width|Height) \(/.test(across), across);
  // (a part may bear any name, `undefined` too, a value a library's own icon is given: the root is in none, so never in it)
  const named = sheet({ root: row({ height: 60 }), undefined: bar({ parent: 'root' }) });
  ok('a part named undefined holds nothing: the root has no box above it', whole(named, '[data-part="undefined"]'), named);
  // a placed component whose row the placer lets hug: the part inside is stretched there, over its own sheet's 100%
  const slab = { contract: 1, component: 'Slab', folder: 'slab', props: {}, variants: [], anatomy: { root: row({ height: 60 }), box: row({ parent: 'root', order: 0, height: 60 }), 'box/bar': bar({ parent: 'box' }) } };
  const host = { contract: 1, component: 'Row', folder: 'row', props: {}, variants: [], anatomy: { root: row({ height: 60 }), slab: { kind: 'instance', component: 'Slab', parent: 'root', order: 0 }, 'slab/box': row({ parent: 'slab', order: 0, height: 'hug' }), 'slab/box/bar': bar({ parent: 'slab/box' }) } };
  const placed = sheetAndGaps(host, 'row', { naming: ELEMENT, library: { slab, row: host } }).css;
  ok('a part of a placed component whose row the placer lets hug is stretched there', /align-self: stretch/.test(placed), placed); }
// a layer at Figma's NORMAL composites as one group; any other blend, or none recorded, writes no isolation
{ const at = (blend) => decl({ kind: 'container', ...(blend && { blend }) }, {});
  ok('a part at normal is isolated, one at another blend or none recorded is not', at('normal').isolation === 'isolate' && !('isolation' in at('multiply')) && !('isolation' in at()), JSON.stringify([at('normal'), at('multiply'), at()])); }
// a text's paint that is no one colour is clipped to its glyphs, or said on the colour; never dropped, never a token's name
{ const say = (e) => { const d = declarations({ kind: 'text', width: 100, height: 20, ...e }, {}, names); return { v: Object.fromEntries(d.decls.map(([p, v]) => [p, v])), said: [...d.unread, ...((d.unstated || {}).gaps || []).map((g) => g.at)].join() }; };
  const g = { type: 'GRADIENT_LINEAR', transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }] };
  const one = say({ color: g }), list = say({ color: [g] }), named = say({ color: 'GRADIENT_RADIAL' }), video = say({ color: { type: 'VIDEO' } }), over = say({ color: g, background: '#ffffff' });
  ok('a gradient as a text\'s colour is its background clipped to the glyphs, one no CSS draws is said', [one, list].every((x) => /linear-gradient/.test(x.v.background) && x.v['background-clip'] === 'text' && x.v.color === 'transparent') && [named, video, over].every((x) => !('color' in x.v) && /^color/.test(x.said)), JSON.stringify([one, list, named, video, over])); }
// what the contract does not state is said, never a number or a side taken for it
{ const say = (e) => { const d = declarations({ kind: 'container', ...e }, { holds: true }, names); return { v: Object.fromEntries(d.decls.map(([p, v]) => [p, v])), gaps: ((d.unstated || {}).gaps || []).map((g) => g.at).join() }; };
  const pad = say({ layout: { direction: 'row', gap: 0, padding: { top: 4, bottom: 4, start: 8 } } }), dir = say({ layout: { gap: 0 } }), arc = say({ shape: 'ellipse', arc: { start: 0, end: 90 } });
  ok('a padding side, a direction or an arc\'s hollow not recorded is said, the rest written', !('padding' in pad.v) && 'padding-inline-start' in pad.v && 'padding-block-start' in pad.v && !('padding-inline-end' in pad.v) && /layout\.padding\.end/.test(pad.gaps)
    && !('flex-direction' in dir.v) && /layout\.direction/.test(dir.gaps) && !('mask' in arc.v) && /arc\.inner/.test(arc.gaps), JSON.stringify([pad, dir, arc])); }
// a stroke's reach is the weight its sides record, not 1; an unrecorded shadow length reaches anywhere
{ const { paintReach } = await import('./to-code.mjs');
  const A = (o) => ({ root: { kind: 'container', width: 100, height: 100 }, a: { kind: 'container', parent: 'root', position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x: 10, y: 10, end: 70, bottom: 70 }, width: 20, height: 20, ...o } });
  const reach = (o) => paintReach(A(o), 'root', 'a'), line = (o) => ({ border: { color: 'C/line', align: 'outside', ...o } });
  ok('an outside stroke reaches as far as its sides say, one of no recorded weight anywhere, and a shadow of no recorded blur anywhere', reach(line({ sides: { top: 4, end: 4, bottom: 4, start: 4 } })) === 6 && reach(line({})) === -Infinity
    && reach({ shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 0, spread: 0 }] } }) === -Infinity && reach({ shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 0, blur: 3, spread: 0 }] } }) === 7, JSON.stringify([reach(line({ sides: { top: 4, end: 4, bottom: 4, start: 4 } })), reach(line({}))])); }
// a mask hidden in one variant cuts nothing there: the parts after it whole again
{ const { sheetAndGaps } = await import('./to-code.mjs');
  const pin = (o) => ({ kind: 'container', parent: 'root', width: 20, height: 20, position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x: 0, y: 0 }, background: 'C/line', ...o });
  const css = sheetAndGaps({ contract: 1, component: 'Pic', folder: 'pic', props: { bare: { type: 'boolean', default: false, figma: 'Bare' } }, variants: [{ when: { bare: true }, remove: ['shade'] }], anatomy: { root: { kind: 'container', width: 40, height: 40 }, shade: pin({ mask: true, maskType: 'VECTOR' }), photo: pin({ width: 40, height: 40 }) } }, 'pic', { naming: { kind: 'class', prefix: 'ds-', part: '__' } }).css;
  const photo = sheetRules(css).filter((r) => /__photo$/.test(r.sel) && 'clip-path' in r.d);
  ok('a mask one variant hides cuts there nothing', photo.length === 2 && /^inset/.test(photo[0].d['clip-path']) && /unset|none/.test(photo[1].d['clip-path']) && /bare/.test(photo[1].sel), css); }
// the facts CSS states and Figma has no field for (a contract started in code), each written as the contract holds it
{ const read = (e, at = {}) => { const d = declarations({ kind: 'container', ...e }, at, names); return { v: Object.fromEntries(d.decls.map(([p, v]) => [p, v])), unread: d.unread, gaps: (d.unstated?.gaps || []).map((g) => g.at) }; };
  const is = (d, v) => Object.entries(v).every(([p, x]) => d.v[p] === x), clean = (...ds) => ds.every((d) => !d.unread.length);
  const { sheetAndGaps } = await import('./to-code.mjs');
  const cleared = read({ blend: 'none' });
  ok('a blend an instance set back writes no blend and no isolation, and says nothing', !Object.keys(cleared.v).length && clean(cleared), JSON.stringify(cleared));
  const pin = { constraints: { horizontal: 'min', vertical: 'max' }, absolute: { x: 8, y: 0, end: 0, bottom: 16 } }, fixed = read({ position: 'fixed', ...pin });
  // covers to-code: css-fixed
  ok('a fixed part is position: fixed at the insets its constraints pin', is(fixed, { position: 'fixed', 'inset-inline-start': '0.5rem', 'inset-block-end': '1rem' }) && clean(fixed) && is(read({ position: 'absolute', ...pin }), { position: 'absolute' })
    && read({ position: 'fixed', ...pin }, { box: { width: 90, height: 90, border: { start: 2, end: 2, top: 2, bottom: 2 } } }).v['inset-inline-start'] === '0.375rem', JSON.stringify(fixed));
  const sticky = read({ position: 'sticky' }, { anchors: true, flow: true });
  // covers to-code: css-sticky
  ok('a sticky part is position: sticky at the top edge, where Figma\'s stops, never relative or absolute, and nothing is said', is(sticky, { position: 'sticky', 'inset-block-start': '0' }) && !sticky.gaps.length && clean(sticky), JSON.stringify(sticky));
  const line = (o, at) => read({ border: { color: '#ff0000', width: 4, inLayout: true, ...o } }, at), styles = ['double', 'groove', 'ridge', 'inset', 'outset'];
  const ring = line({ borderStyle: 'double', inLayout: false }), around = line({ borderStyle: 'ridge', align: 'outside', inLayout: false });
  // covers to-code: css-border-style
  ok('a stroke\'s line style is its border\'s or its outline\'s; one drawn as a shadow says it', styles.every((s) => is(line({ borderStyle: s }), { 'border-top': `4px ${s} #ff0000`, 'border-inline-start': `4px ${s} #ff0000` }) && clean(line({ borderStyle: s })))
    && around.v.outline === '4px ridge #ff0000' && /^border\.borderStyle \(double/.test(ring.unread.join()) && line({}).v['border-top'] === '4px solid #ff0000', JSON.stringify([ring, around]));
  const four = { top: '#ff0000', end: 'C/line', bottom: '#0000ff', start: '#00ff00' }, sides = line({ color: four }), shade = line({ color: four, inLayout: false }), lost = line({ color: { ...four, end: null } });
  // covers to-code: css-per-side-color
  ok('a stroke of a colour per side draws each side in its own, as a border or a shadow; a side with none recorded is said, the others drawn',
    is(sides, { 'border-top': '4px solid #ff0000', 'border-inline-end': '4px solid var(--c-line)', 'border-bottom': '4px solid #0000ff', 'border-inline-start': '4px solid #00ff00' }) && clean(sides)
    && shade.v['box-shadow'] === 'inset 0 4px 0 0 #ff0000, inset -4px 0 0 0 var(--c-line), inset 0 -4px 0 0 #0000ff, inset 4px 0 0 0 #00ff00' && clean(shade)
    && !('border-inline-end' in lost.v) && 'border-top' in lost.v && lost.gaps.join() === 'border.color.end', JSON.stringify([sides, shade, lost]));
  const round = (radius) => read({ radius }).v['border-radius'];
  // covers to-code: css-elliptical-radius
  ok('an elliptical radius is written as it is, one corner of four in the two lists CSS takes', round('10px / 20px') === '10px / 20px' && round('50% 0 / 20% 10px') === '50% 0 / 20% 10px' && round(['10px / 20px', 4, 0, 'Radius/m']) === '10px 4px 0 var(--radius-m) / 20px 4px 0 var(--radius-m)', JSON.stringify([round('10px / 20px'), round(['10px / 20px', 4, 0, 'Radius/m'])]));
  // covers to-code: css-percent-radius
  ok('a percentage radius is written as it is, a token by its variable', round('50%') === '50%' && round(['50%', 0, 4, 0]) === '50% 0 4px 0' && round('Radius/50%') === 'var(--radius-50-)' && round('Radius / 4') === names.token('Radius / 4'), JSON.stringify([round('50%'), round('Radius/50%'), round('Radius / 4')]));
  const cuts = ['bevel', 'scoop', 'notch', 'square'];
  // covers to-code: css-corner-shape-other
  ok('a corner\'s shape is corner-shape by the same word', cuts.every((s) => is(read({ radius: 8, cornerShape: s }), { 'corner-shape': s, 'border-radius': '8px' }) && clean(read({ radius: 8, cornerShape: s }))) && !('corner-shape' in read({ radius: 8 }).v));
  const tone = read({ filter: 'grayscale(1) contrast(1.2)' }), soft = read({ filter: 'grayscale(1)', shadow: { layers: [{ type: 'LAYER_BLUR', blur: 8 }] } });
  // covers to-code: css-filter-misc
  ok('CSS\'s other filters are filter as stated, beside a layer blur on the same property, their order said', tone.v.filter === 'grayscale(1) contrast(1.2)' && clean(tone) && soft.v.filter === 'grayscale(1) blur(4px)' && /^filter \(its order/.test(soft.unread.join()), JSON.stringify([tone, soft]));
  const stripes = 'repeating-linear-gradient(45deg, #ff0000 0 10px, #0000ff 10px 20px)';
  // covers to-code: css-repeating-gradient
  ok('a repeating gradient is its background as stated, alone or over another paint', read({ background: stripes }).v.background === stripes && read({ background: ['#ffffff', stripes] }).v.background === `${stripes}, #ffffff` && clean(read({ background: stripes })), JSON.stringify(read({ background: ['#ffffff', stripes] })));
  const flow = (direction, o) => read({ layout: { direction, gap: 8, ...o } }, { holds: true }), kid = (direction) => sheetAndGaps({ contract: 1, component: 'Rev', folder: 'rev', props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction, gap: 0 } }, a: { kind: 'container', parent: 'root', width: 'fill', height: 20 } } }, 'rev', { naming: ELEMENT }).css;
  // covers to-code: css-direction-reverse
  ok('a reversed flow is flex-direction as stated, a child filling it sized along the same axis as one that is not', ['row-reverse', 'column-reverse'].every((d) => flow(d).v['flex-direction'] === d && clean(flow(d)) && kid(d).replaceAll(d, d.split('-')[0]) === kid(d.split('-')[0]))
    && flow('row-reverse', { gap: -4 }).v.gap === undefined && !flow('row-reverse', { gap: -4 }).unread.length, kid('column-reverse'));
  const auto = read({ margin: '0 auto' });
  // covers to-code: css-margin-auto
  ok('a margin is written as stated', auto.v.margin === '0 auto' && clean(auto), JSON.stringify(auto));
  const areas = '"head head" "nav main"', grid = read({ layout: { direction: 'grid', grid: { columns: 1, rows: 1, columnSizes: [{ type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }], gridTemplateAreas: areas } } }, { holds: true });
  // covers to-code: css-grid-areas
  ok('a grid\'s areas are grid-template-areas as stated', grid.v['grid-template-areas'] === areas && clean(grid), JSON.stringify(grid));
  const type = (typography) => read({ kind: 'text', typography }), vary = type({ fontSize: 16, lineHeight: 24, fontWeight: 'Weight/m', variationSettings: { opsz: 14, GRAD: -25 } }), fluid = type({ fontSize: 'clamp(1rem, 2vw, 2rem)' });
  // covers to-code: css-font-variation
  ok('a text\'s axes are font-variation-settings, its other fields each their own property', is(vary, { 'font-variation-settings': '"opsz" 14, "GRAD" -25', 'font-size': '1rem', 'line-height': '1.5rem', 'font-weight': 'var(--weight-m)' }) && clean(vary), JSON.stringify(vary));
  // covers to-code: css-fluid-type
  ok('a CSS function as a size of type is font-size as stated, a token by its variable; a family alone is itself', fluid.v['font-size'] === 'clamp(1rem, 2vw, 2rem)' && clean(fluid) && type({ fontSize: 'Size/m' }).v['font-size'] === 'var(--size-m)' && type({ fontFamily: 'Inter' }).v['font-family'] === '"Inter"' && clean(type({ fontFamily: 'Inter' })), JSON.stringify(fluid));
  const timed = read({ transition: 'opacity var(--time-fast) var(--ease-in)' });
  // covers to-code: var-easing-timing
  ok('a transition naming a time\'s and an easing\'s properties keeps both, as the token build names them (test-build-tokens.mjs)', is(timed, { transition: 'opacity var(--time-fast) var(--ease-in)' }) && clean(timed) && tokenNames.token('Time/fast') === 'var(--time-fast)', JSON.stringify(timed));
  const move = read({ transition: 'opacity 200ms ease-in', animation: 'spin 1s linear infinite' });
  // covers to-code: css-transition
  ok('a transition and an animation are written as stated, the animation\'s keyframes said', is(move, { transition: 'opacity 200ms ease-in', animation: 'spin 1s linear infinite' }) && move.gaps.join() === 'animation' && clean(read({ transition: 'none' })), JSON.stringify(move)); }
// a pull back on a reversed flow, a word of alignment its axis does not take, a text held by its fields, a blend set
// back, and a value no token names in a rule selfCheck writes
{
  const read = (e, at = {}) => { const d = declarations(e, at, tokenNames); return { v: Object.fromEntries(d.decls), unread: d.unread.join(' | '), notes: Object.fromEntries(d.decls.map(([p, , note]) => [p, note])) }; };
  const kid = (order) => ({ kind: 'container', parent: 'root', order, width: 8, height: 8 }), lay = (direction, gap) => ({ direction, gap, align: 'start', crossAlign: 'start' });
  const stack = (direction, gap, variants = []) => ({ contract: 1, component: 'Stack', props: { turned: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: lay(direction, gap) }, a: kid(0), b: kid(1) }, variants });
  for (const [d, side] of [['row-reverse', 'margin-inline-end'], ['column-reverse', 'margin-block-end']]) {
    const css = toCss(stack(d, -8), 'stack');
    // covers to-code: negative-gap
    ok(`a gap below 0 on a ${d} pulls each child after the first back on its ${side}`, has(css, /\.stack > \.stack__b$/, { [side]: '-0.5rem' }) && has(css, /\.stack > \.stack__a$/, { [side]: '0' }) && !/-start: -/.test(css), css);
  }
  const turned = stack('row', -8, [{ when: { turned: true }, set: { 'root.layout': lay('row-reverse', -8) } }]), tcss = toCss(turned, 'stack');
  ok('a variant that reverses the flow moves the pull back to the other side', has(tcss, /data-turned[^{]*> \.stack__b$/, { 'margin-inline-start': 'unset', 'margin-inline-end': '-0.5rem' }) && selfCheck(turned).length === 0, tcss);
  const aligned = (o) => read({ kind: 'container', layout: { direction: 'row', ...o } }, { holds: true });
  ok('an alignment word no CSS names is said, never dropped', /layout\.align \(sideways:/.test(aligned({ align: 'sideways' }).unread) && /layout\.crossAlign \(sideways:/.test(aligned({ crossAlign: 'sideways' }).unread));
  ok('a word the axis does not take is said, never written as a declaration CSS refuses', aligned({ align: 'baseline', crossAlign: 'space-between' }).v['justify-content'] === undefined && aligned({ crossAlign: 'space-between' }).v['align-items'] === undefined && /layout\.align \(baseline:.*layout\.crossAlign \(space-between:/.test(aligned({ align: 'baseline', crossAlign: 'space-between' }).unread) && aligned({ crossAlign: 'baseline' }).v['align-items'] === 'baseline');
  const face = (typography, o) => read({ kind: 'text', typography, ...o }), own = { fontFamily: { token: 'font/body' }, fontSize: 16, fontWeight: 500, lineHeight: 24 };
  // covers to-code: var-string
  ok('a family bound to a string variable is font-family by its custom property', face(own).v['font-family'] === 'var(--font-body)' && !face(own).unread, JSON.stringify(face(own)));
  ok('a family held as a plain string is that family\'s own name, whatever is bound beside it, never a variable', [{}, { fontSize: 'font/x' }, { fontWeight: 'font/x' }, { lineHeight: { token: 'font/x' } }, { variationSettings: { opsz: 14 } }].every((o) => { const r = face({ ...own, fontFamily: 'Brand Sans', ...o }); return r.v['font-family'] === '"Brand Sans"' && !r.unread; }), JSON.stringify(face({ ...own, fontFamily: 'Brand Sans' })));
  ok('a line height of 0 in a text held by its fields is Auto: normal', face({ ...own, lineHeight: 0 }).v['line-height'] === 'normal' && face({ ...own, lineHeight: '150%' }).v['line-height'] === '150%');
  ok('an italic text held by its fields is font-style', face({ ...own, italic: true }).v['font-style'] === 'italic' && face(own).v['font-style'] === undefined);
  ok('a bound size, weight and line height are each their custom property', [['fontSize', 'font-size'], ['fontWeight', 'font-weight'], ['lineHeight', 'line-height']].every(([k, p]) => face({ ...own, [k]: 'font/x' }).v[p] === 'var(--font-x)'));
  ok('a style name\'s token is said: no property takes a style name', /typography\.fontStyle \(font\/x/.test(face({ ...own, fontStyle: 'font/x' }).unread));
  ok('a bound letter spacing and indent are their custom property, a bound paragraph spacing said', face(own, { letterSpacing: 'l/s' }).v['letter-spacing'] === 'var(--l-s)' && face(own, { paragraphIndent: 'p/i' }).v['text-indent'] === 'var(--p-i)' && /paragraphSpacing/.test(face(own, { paragraphSpacing: 'p/s' }).unread));
  // mix-blend-mode and isolation do not inherit, so unset is their initial normal and auto (Compositing 1; css-cascade-4 §7.3)
  const blended = toCss({ contract: 1, component: 'Mix', props: { plain: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: lay('row', 4) }, a: { ...kid(0), blend: 'multiply' }, b: { ...kid(1), blend: 'normal' } }, variants: [{ when: { plain: true }, set: { 'a.blend': 'none', 'b.blend': 'none' } }] }, 'mix');
  // covers to-code: blend-standard
  ok('a blend set back to none is unset, its isolation with it', has(blended, /data-plain[^{]*\.mix__a$/, { 'mix-blend-mode': 'unset' }) && has(blended, /data-plain[^{]*\.mix__b$/, { 'mix-blend-mode': 'unset', isolation: 'unset' }), blended);
  // one value sets a size back to hug before another gives it a number: the pair's own rule is selfCheck's
  const part = (w) => ({ 'a.width': w, 'a.height': w }), pair = { contract: 1, component: 'Dot', props: { big: { type: 'boolean', default: false }, dot: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { ...lay('row'), gap: 'g' } }, a: { ...kid(0), width: 6, height: 6 } }, variants: [{ when: { big: true }, set: part('hug') }, { when: { dot: true }, set: part(6) }] };
  const pcss = toCss(pair, 'dot'), both = pcss.split('\n').filter((l) => /(inline|block)-size: 0\.375rem/.test(l));
  ok('a size no token names says so in the rule selfCheck writes for a pair of values too', both.length >= 4 && both.every((l) => /no token in the design/.test(l)), both.join('\n'));
  // a gap or a padding the contract does not record is not 0: a sum of lengths missing one is not known
  const room = (inner) => ({ root: { kind: 'container', width: 200, height: 48, layout: { direction: 'row', gap: 8, padding: { top: 4, end: 4, bottom: 4, start: 4 } } }, a: { kind: 'container', parent: 'root', order: 0, width: 'hug', height: 20, layout: inner }, k: { ...kid(0), parent: 'a' }, l: { ...kid(1), parent: 'a' }, b: { ...kid(1), background: 'C/b' } });
  const told = { direction: 'row', gap: 2, padding: { top: 1, end: 1, bottom: 1, start: 1 } }, far = (inner) => paintReach(room(inner), 'root', 'b');
  ok('a hugging box\'s most length is its parts, gaps and padding where all are recorded, and has no bound where one is not', far(told) === 4 && far({ ...told, gap: undefined }) === -Infinity && far({ ...told, padding: { top: 1, bottom: 1, start: 1 } }) === -Infinity, [far(told), far({ ...told, gap: undefined }), far({ ...told, padding: { top: 1, bottom: 1, start: 1 } })].join());
  ok('a flow whose own gap is not recorded has no bound on its far side', paintReach({ ...room(told), root: { ...room(told).root, layout: { ...room(told).root.layout, gap: undefined } } }, 'root', 'b') === -Infinity);
  // (seen where a part centred in the hugging box is placed by the sum: css.mjs `box`)
  const hugged = (layout) => toCss({ contract: 1, component: 'Hug', props: {}, anatomy: { root: { kind: 'container', width: 'hug', height: 20, layout }, a: kid(0), b: kid(1), mark: { kind: 'container', parent: 'root', order: 2, position: 'absolute', absolute: { x: 3, y: 0 }, constraints: { horizontal: 'center', vertical: 'min' }, width: 4, height: 4 } }, variants: [] }, 'hug').split('\n').filter((l) => /inset-inline/.test(l)).join();
  ok('a hugging box\'s size is summed from its layout only where every gap and padding is recorded', hugged(told) !== hugged({ ...told, gap: undefined }) && hugged({ ...told, gap: undefined }) === hugged({ ...told, padding: { top: 1, bottom: 1, start: 1 } }), [hugged(told), hugged({ ...told, gap: undefined }), hugged({ ...told, padding: { top: 1, bottom: 1, start: 1 } })].join(' / '));
  const held = (o) => sheetAndGaps({ contract: 1, component: 'Held', props: {}, anatomy: { root: { kind: 'container', width: 90, height: 90, layout: lay('column', 4), ...o }, bar: { ...kid(0), position: 'fixed', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'min', vertical: 'min' } } }, variants: [] }, 'held');
  const thing = { contract: 1, component: 'Item', folder: 'item', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 20, height: 20 } } };
  const placed = (o) => { const c = { contract: 1, component: 'Hold', folder: 'hold', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 90, height: 90 }, it: { kind: 'instance', parent: 'root', order: 0, component: 'Item', width: 40, height: 40, ...o } } }; return sheetAndGaps(c, 'hold', { mains: (n) => (n === 'Item' ? thing : null), library: { Item: thing, Hold: c } }).css; };
  // a part fixed in a frame is fixed to that frame, never the viewport: layout containment makes it the containing block
  // (css-contain-1); one that scrolls puts what scrolls in its `[data-scroll]`, the fixed part outside
  const N3 = { naming: { kind: 'class', prefix: 'ds-', part: '__' } }, pad8 = { top: 8, end: 8, bottom: 8, start: 8 };
  const pinned = (o, at) => ({ kind: 'container', parent: 'root', width: 90, height: 10, position: 'fixed', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x: 0, y: 0, ...at }, ...o });
  const page = (o = {}, variants = [], more = {}) => ({ contract: 1, component: 'Held', folder: 'held', props: { long: { type: 'boolean', default: false, figma: 'Long' } }, variants,
    anatomy: { root: { kind: 'container', width: 90, height: 90, overflow: 'hidden', background: 'C/bg', layout: { ...lay('column', 4), padding: pad8 }, ...o }, a: kid(0), b: kid(1), head: pinned({ order: 2 }), foot: pinned({ order: 3, constraints: { horizontal: 'min', vertical: 'max' } }, { y: 80, bottom: 0 }), ...more } });
  const sheet = (c) => toCss(c, 'held', N3), at = ruleAt;
  const DOWN = { overflowDirection: 'VERTICAL' }, IN = '.ds-held > [data-scroll]';
  { const c = page(DOWN), css = sheet(c), root = at(css, '.ds-held'), box = at(css, IN);
    ok('a fixed header and footer beside scrolling content: the frame contains them, its scroll box carries overflow, layout and padding', root.contain === 'layout' && root.overflow === 'hidden' && !('padding' in root) && !('gap' in root) && root.display === 'flex' && root['flex-direction'] === 'column' && root.background
      && box.overflow === 'hidden auto' && box.padding === '0.5rem' && box.gap === '0.25rem' && box.display === 'flex' && box['flex-direction'] === 'column' && box.position === 'relative' && box.flex === '1 1 auto'
      && at(css, '.ds-held > .ds-held__head').position === 'fixed' && at(css, '.ds-held > .ds-held__foot')['inset-block-end'] === '0' && 'flex' in at(css, `${IN} > .ds-held__a`) && !('flex' in at(css, '.ds-held > .ds-held__a')) && !/fixed in a frame/.test(css) && selfCheck(c).length === 0, css); }
  { const c = page({}, [{ when: { long: true }, set: { 'root.overflowDirection': 'VERTICAL' } }]), css = sheet(c), L = '.ds-held:where([data-long]:not([data-long="false"]))', rest = at(css, '.ds-held');
    ok('one variant scrolls and another does not: the scroll box is no box where it does not, and the frame keeps its layout', at(css, IN).display === 'contents' && rest.padding === '0.5rem' && rest.contain === 'layout'
      && at(css, `${L} > [data-scroll]`).overflow === 'hidden auto' && at(css, `${L} > [data-scroll]`).padding === '0.5rem' && at(css, `${L} > [data-scroll]`).display === 'flex' && at(css, L).padding === 'unset' && at(css, L).gap === 'unset' && selfCheck(c).length === 0, css); }
  { const c = page(), css = sheet(c);
    ok('a frame that never scrolls contains its fixed part and holds no scroll box', at(css, '.ds-held').contain === 'layout' && !/data-scroll/.test(css) && at(css, '.ds-held').padding === '0.5rem' && selfCheck(c).length === 0, css);
    const bordered = page({ border: { color: 'C/line', width: 2, inLayout: true } }), i2 = at(sheet(bordered), '.ds-held > .ds-held__head');
    ok('a fixed part\'s insets are measured inside its frame\'s border, as an absolute one\'s', i2['inset-inline-start'] === at(sheet(page({ border: { color: 'C/line', width: 2, inLayout: true } }, [], { head: pinned({ order: 2, position: 'absolute' }) })), '.ds-held > .ds-held__head')['inset-inline-start'], JSON.stringify(i2)); }
  { const c = page(DOWN, [], { list: { kind: 'container', parent: 'root', order: 4, width: 'fill', height: 40, overflow: 'hidden', overflowDirection: 'HORIZONTAL', layout: lay('row', 4) }, in: { ...kid(0), parent: 'list' }, tag: pinned({ parent: 'list', order: 1 }) }), css = sheet(c);
    ok('a scroller inside a scroller has its own scroll box, each fixed part outside its own frame\'s', at(css, `${IN} > .ds-held__list > [data-scroll]`).overflow === 'auto hidden' && at(css, `${IN} > .ds-held__list`).contain === 'layout' && 'flex' in at(css, `${IN} > .ds-held__list > [data-scroll] > .ds-held__in`) && at(css, `${IN} > .ds-held__list > .ds-held__tag`).position === 'fixed' && selfCheck(c).length === 0, css); }
  { const c = page(DOWN, [], { bar: { ...kid(4), position: 'sticky' } }), css = sheet(c);
    ok('a sticky part beside a fixed one sticks inside the scroll box', at(css, `${IN} > .ds-held__bar`).position === 'sticky' && selfCheck(c).length === 0, css); }
  { const c = page(DOWN); delete c.anatomy.head; delete c.anatomy.foot; const css = sheet(c);
    ok('a scrolling frame with no fixed part is written as before: no containment, no scroll box', !/contain:|data-scroll/.test(css) && at(css, '.ds-held').overflow === 'hidden auto' && at(css, '.ds-held').padding === '0.5rem', css); }
  { const c = page(DOWN, [{ when: { long: true }, set: { 'head.position': null, 'head.absolute': null, 'head.constraints': null } }]);
    ok('a part fixed in one variant and in the flow of another is said: the markup holds it outside the scroll box', /in the flow here, fixed at another variant/.test(sheet(c)), sheet(c)); }
  { const inner = page(DOWN), holder = { contract: 1, component: 'Wrap', folder: 'wrap', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 90, height: 90 }, it: { kind: 'instance', parent: 'root', order: 0, component: 'Held', width: 90, height: 90, layout: { ...lay('column', 4), padding: { ...pad8, top: 20 } } }, 'it/a': { ...kid(0), parent: 'it', background: 'C/other' } } };
    const css = toCss(holder, 'wrap', { ...N3, mains: (x) => (x === 'Held' ? inner : null), library: { Held: inner, Wrap: holder } });
    const held3 = (x) => (x === 'Held' ? inner : null);
    ok('a placer reaches a part through the placed frame\'s scroll box, and writes the room it changes there on that box', nestedSelector(holder, namer('wrap'), 'it/a', held3) === '.wrap > .wrap__it > [data-scroll] > .held__a'
      && at(css, '.ds-wrap > .ds-wrap__it > [data-scroll]').padding === '1.25rem 0.5rem 0.5rem 0.5rem' && !('padding' in at(css, '.ds-wrap > .ds-wrap__it')) && selfCheck(holder, undefined, held3).length === 0, css); }
  // a sticky part paints as a positioned one, over the flow (CSS 2 Appendix E), where the design scrolls the layers above it in front
  const list = (bar, row, mid = {}) => sheetAndGaps({ contract: 1, component: 'List', props: {}, anatomy: { root: { kind: 'container', width: 90, height: 90, overflow: 'hidden', overflowDirection: 'VERTICAL', layout: lay('column', 4) }, in: { kind: 'container', parent: 'root', order: 0, layout: lay('column', 4), ...mid }, bar: { ...kid(bar), parent: 'in', position: 'sticky' }, row: { ...kid(row), parent: 'in' } }, variants: [] }, 'list').css;
  const z = (css) => ['bar', 'row'].map((k) => ((css.match(new RegExp(`__${k} \\{[^}]*?z-index: (\\d+)`)) || [])[1])), under = z(list(0, 1)), over = z(list(1, 0));
  ok('a sticky part under a later layer says both places by z-index, so that layer scrolls in front as designed; one drawn last says none', +under[0] < +under[1] && over.every((v) => v === undefined), list(0, 1));
  const caught = (mid) => /sticky inside in, which clips and does not scroll/.test(list(1, 0, mid));
  ok('a sticky part under a box that clips and does not scroll is said by that box, as CSS sticks it there; under none, nothing', caught({ overflow: 'hidden' }) && !caught({}) && !caught({ overflow: 'hidden', overflowDirection: 'VERTICAL' }), list(1, 0, { overflow: 'hidden' }));
  // covers to-code: css-anchor
  ok('a part\'s anchor is written as the contract holds it, a plain part and a placed component alike; none, nothing', read({ position: 'absolute', positionAnchor: '--menu-button' }).v['position-anchor'] === '--menu-button' && !/positionAnchor/.test(read({ position: 'absolute', positionAnchor: '--menu-button' }).unread) && !('position-anchor' in read({}).v)
    && /\.hold__it[^}]*position-anchor: --menu-button;/.test(placed({ positionAnchor: '--menu-button' })), placed({ positionAnchor: '--menu-button' }));
  // covers to-code: instance-scale
  ok('an instance scaled as a whole keeps its scaled size and says what it holds is drawn unscaled, no scale or zoom written; one not scaled, nothing', /scaleFactor \(2: /.test(placed({ scaleFactor: 2 })) && /inline-size: 2\.5rem/.test(placed({ scaleFactor: 2 })) && !/^\s*(scale|zoom):/m.test(placed({ scaleFactor: 2 })) && !/scaleFactor/.test(placed({})), placed({ scaleFactor: 2 }));
  const quarter = toCss({ contract: 1, component: 'Turn', props: {}, variants: [], anatomy: { root: { kind: 'container', width: 40, height: 40, layout: { direction: 'row', gap: 0 } }, bar: { kind: 'container', parent: 'root', order: 0, width: 40, height: 4, rotation: 90 } } }, 'turn');
  // covers to-code: css-container-query css-property-registered
  ok('no field holds a container query or a registered property, so a sheet writes no @container and no @property', !/@container|@property/.test(quarter) && /container-type/.test(quarter), quarter);
  // what CSS alone says of a part, held to mdn-data's words for the property: one it does not take is said, never written
  const alone = (e, at = {}) => { const d = declarations({ kind: 'text', ...e }, at, tokenNames); return { v: Object.fromEntries(d.decls.map(([p, v]) => [p, v])), unread: d.unread }; };
  const clean = (...ds) => ds.every((d) => !d.unread.length), said = (d, field, p) => !(p in d.v) && d.unread.length === 1 && d.unread[0].startsWith(`${field} (`);
  const hands = ['not-allowed', 'inherit', 'url("https://example.com/a,b.png") 4 4, grab'].map((cursor) => [cursor, alone({ cursor })]), noHand = ['hand', 'url("a.png")', 'none, grab', 4].map((cursor) => alone({ cursor }));
  // covers to-code: css-cursor
  ok('a cursor is written as the contract holds it, an image with the word after it; one CSS has no word for is said', hands.every(([v, d]) => d.v.cursor === v && clean(d)) && noHand.every((d) => said(d, 'cursor', 'cursor')) && !('cursor' in alone({}).v), JSON.stringify([hands, noHand]));
  const upright = alone({ writingMode: 'vertical-rl' }), flat = alone({ writingMode: 'horizontal-tb', width: 40 }), wide = alone({ writingMode: 'vertical-rl', width: 40 }), boxed = alone({ kind: 'container', writingMode: 'vertical-rl' }, { holds: true }), odd = alone({ writingMode: 'tb-rl' });
  // covers to-code: css-logical-direction
  ok('a text\'s writing mode is written; a vertical one is said where it would turn the sizes or the parts written by the flow, and so is a word CSS has not', upright.v['writing-mode'] === 'vertical-rl' && clean(upright, flat) && flat.v['writing-mode'] === 'horizontal-tb' && flat.v['inline-size'] === '2.5rem'
    && said(wide, 'writingMode', 'writing-mode') && wide.v['inline-size'] === '2.5rem' && said(boxed, 'writingMode', 'writing-mode') && said(odd, 'writingMode', 'writing-mode'), JSON.stringify([upright, flat, wide, boxed, odd]));
  const flexed = (e, at = { flow: true, row: true }) => alone(e, at), flexes = [[{ flexShrink: 0 }, '0 0 auto'], [{ flexShrink: 1, width: 40 }, '0 1 auto'], [{ flexShrink: 0, width: 40 }, 'none'], [{ flexShrink: 0, width: 'fill' }, '1 0 0'], [{ flexShrink: 2.5, width: 'fill' }, '1 2.5 0'], [{ width: 40 }, 'none']].map(([e, v]) => [v, flexed(e)]), noFlex = [-1, '1', 'none'].map((flexShrink) => flexed({ flexShrink }));
  // covers to-code: css-flex-basis-shrink
  ok('how far a part shrinks is written in the one flex its size gives it; below 0, or no number, it is said', flexes.every(([v, d]) => d.v.flex === v && !('flex-shrink' in d.v) && clean(d)) && noFlex.every((d) => said(d, 'flexShrink', 'flex')) && flexed({ kind: 'instance', foreign: true, width: 40, flexShrink: 1 }, { row: true }).v.flex === '0 1 auto', JSON.stringify([flexes, noFlex]));
  const rowOf = (o, variants = []) => toCss({ contract: 1, component: 'Row', props: { big: { type: 'boolean', default: false, figma: 'Big' } }, variants, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, bar: { kind: 'container', parent: 'root', order: 0, width: 40, height: 4, ...o } } }, 'row', { naming: { kind: 'class', prefix: 'ds-', part: '__' } });
  const spun = rowOf({ rotation: 90, flexShrink: 1 }), grown = rowOf({ flexShrink: 1 }, [{ when: { big: true }, set: { 'bar.width': 'fill' } }]), flexOf = (css, sel) => sheetRules(css).filter((r) => sel.test(r.sel) && 'flex' in r.d).map((r) => r.d.flex);
  ok('…on a turned part\'s wrapper, which is what the row lays out, and kept where a variant sizes the part another way', flexOf(spun, /data-turn="bar"\]$/).join() === '0 1 auto' && !flexOf(spun, /__bar$/).length && flexOf(grown, /__bar$/).join() === '0 1 auto,1 1 0', spun + grown);
  // covers to-code: css-z-index css-flex-basis-shrink
  ok('a z-index and a flex basis are no field of their own: each is said with the field that holds it', said(alone({ zIndex: 2 }), 'zIndex', 'z-index') && /order.*firstOnTop/.test(alone({ zIndex: 2 }).unread[0]) && said(alone({ flexBasis: '25%' }), 'flexBasis', 'flex-basis') && /width or height/.test(alone({ flexBasis: '25%' }).unread[0]) && alone({ width: '25%' }, { flow: true }).v['inline-size'] === '25%', JSON.stringify([alone({ zIndex: 2 }), alone({ flexBasis: '25%' })]));
}
// a grid's gaps are its own two; one stated as an auto layout's, which names no axis of a grid, is said, never dropped
{
  const { declarations } = await import('./css.mjs'), names = { token: (x) => `var(--${x})` };
  const read = (l) => declarations({ kind: 'container', layout: { direction: 'grid', grid: { columns: 1, rows: 1, columnSizes: [{ type: 'HUG' }], rowSizes: [{ type: 'HUG' }], rowGap: 'a', columnGap: 'b' }, ...l } }, { holds: true }, names);
  const own = read({}), stray = read({ gap: 8, crossGap: 'c' }), has = (d, p, v) => d.decls.some(([q, w]) => q === p && w === v);
  ok('a grid writes its row and column gaps, tokens kept, and says a gap stated outside them', has(own, 'row-gap', 'var(--a)') && has(own, 'column-gap', 'var(--b)') && !own.unread.length
    && has(stray, 'row-gap', 'var(--a)') && ['gap', 'crossGap'].every((k) => stray.unread.some((u) => u.startsWith(`layout.${k} (`))), JSON.stringify([own, stray]));
}
// one value that states a pointer state and one the product holds (a tile's "Hover (expanded)"): its settings give each half,
// so its rule is the hover of a box held open; the plain hover, the rest and the held rest each leave the others alone
{
  const P = createRequire(import.meta.url)('../snapshot/projects.cjs'), open = '[aria-expanded="true"]';
  const t = P.flatSettings({ variants: { stateAxis: 'State', pseudoClasses: { Focus: ':focus-visible', Hover: ':hover' } } }, { variants: { stateValues: { Act: {
    'State=Rest (open)': { pseudo: null, attribute: open, source: 'a.tsx#L1' }, 'State=Hover (open)': { pseudo: ':hover', attribute: open, source: { pseudo: 'a.scss#L1', attribute: 'a.tsx#L1' } } } } } });
  const c = P.recordSettings({ ...chip, component: 'Act', props: { state: { type: 'enum', values: ['rest', 'hover', 'rest-open', 'hover-open'], figmaValues: ['Rest', 'Hover', 'Rest (open)', 'Hover (open)'], default: 'rest', role: 'interaction', pointer: ['hover'] } }, variants: [{ when: { state: 'hover-open' }, set: { 'root.background': 'C/press' } }] }, t);
  const at = (v) => condition(c, namer('chip'), 'state', v, P.contractSettings(c)), is = `:is(${open}, [${namer('chip').attr('state')}="rest-open"])`;
  ok('a value that states a pointer state and a held one is drawn as both, and each state beside it leaves it alone',
    at('hover-open') === `:hover${is}` && at('hover') === `:hover:not(${is})` && at('rest-open') === `${is}:not(:hover${is})` && at('rest').endsWith(`:not(${is})`) && at('rest').includes(`:not(:hover${is})`), JSON.stringify(['rest', 'hover', 'rest-open', 'hover-open'].map(at)));
}
// a state value ruled for one component (audit-settings variants.stateValues) that the design has not: the CLI writes no
// sheet and ends 2, each reason a line; ruled as the design has it, the press is its :active
{
  const { spawnSync } = await import('node:child_process');
  const root = fs.mkdtempSync(path.join((await import('node:os')).tmpdir(), 'to-code-states-')); // projects-path: the run's own root
  try {
    const repo = path.join(root, 'sample'), home = path.join(repo, 'figma-design-system'), store = path.join(home, 'snapshot');
    fs.mkdirSync(path.join(store, 'components', 'act'), { recursive: true });
    fs.mkdirSync(path.join(repo, 'styles'));
    fs.writeFileSync(path.join(repo, 'snapshot.config.json'), JSON.stringify({ toolkit: '~/Projects/toolkit', project: 'sample', paths: { components: 'figma-design-system/snapshot/components', index: 'index.json', componentStyles: 'styles' }, styles: { naming: { kind: 'class', prefix: 'ds-', part: '__' } } }));
    fs.writeFileSync(path.join(repo, 'index.json'), JSON.stringify({ components: { act: { name: 'Act', file: 'LIB1' } } }));
    fs.writeFileSync(path.join(store, 'components', 'act', 'contract.json'), JSON.stringify({ contract: 1, component: 'Act', props: { state: { type: 'enum', values: ['enabled', 'active'], figmaValues: ['Enabled', 'Active'], default: 'enabled', role: 'interaction', pointer: [], figma: 'State' } }, anatomy: { root: { kind: 'container', order: 0, opacity: 1, layout: { direction: 'row', gap: 4 } } }, variants: [{ when: { state: 'active' }, set: { 'root.opacity': 0.5 } }] }));
    const sheet = path.join(repo, 'styles', 'act.css');
    const run = (stateValues) => {
      fs.rmSync(sheet, { force: true });
      fs.writeFileSync(path.join(home, 'design-system-context.md'), `# Sample\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { LIB1: { name: 'Sample', variants: { stateAxis: 'State', stateValues } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'LIB1', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      const r = spawnSync(process.execPath, [new URL('./to-code.mjs', import.meta.url).pathname, '--project', 'sample'], { encoding: 'utf8', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
      return { status: r.status, err: r.stderr, css: fs.existsSync(sheet) ? fs.readFileSync(sheet, 'utf8') : null };
    };
    const press = { pseudo: ':active', source: 'https://example.com/a.scss#L1' };
    const good = run({ Act: { 'State=Active': press } }), gone = run({ Act: { 'State=Active': press }, Lost: { 'State=Active': press } }), noValue = run({ Act: { 'State=Pressed': press } });
    ok('a stateValues entry the design has is drawn by the CLI as its pseudo-class', good.status === 0 && sheetRules(good.css || '').some((r) => /:active/.test(r.sel) && !/\[(data-)?state/.test(r.sel)), JSON.stringify(good));
    const none = run({ Act: { 'State=Active': null } }), typo = run({ Act: { 'State=Active': { ...press, pseudo: ':activ' } } });
    ok('…and one that is no object, or names no pseudo-class of CSS, ends it at 2 in words', none.status === 2 && none.css === null && /^to-code: audit-settings variants\.stateValues: Act, State=Active: a ruling is an object[^\n]*\n$/.test(none.err)
      && typo.status === 2 && typo.css === null && /pseudo is one pseudo-class/.test(typo.err), JSON.stringify([none, typo]));
    ok('a stateValues entry naming a component or a value the design has not ends the CLI at 2, saying which, no sheet written', gone.status === 2 && gone.css === null && /stateValues: Lost: the design has no such component/.test(gone.err)
      && noValue.status === 2 && noValue.css === null && /stateValues: Act, State=Pressed: the design has no such value \(Enabled, Active\)/.test(noValue.err), JSON.stringify([gone, noValue]));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}
console.log(`${n} passed`);
