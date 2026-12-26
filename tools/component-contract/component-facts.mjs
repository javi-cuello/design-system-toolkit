/* What the stylesheet and the markup both ask of a component before either is written: its library's settings and names, the
   element and the control it is, the kind its row gives it, its placed parts, and the focus ring it draws. Read by to-code.mjs,
   which hands these names on, so whatever imports the generator finds them there; it imports nothing of it. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { drawnIn, drawnGrid, expand, variantDefaults, kebab, openForeign, swapsOf, valuesOf } from './layers.mjs';
import { holds, NOTE, MADE, outlineOf, strokeWidths, isRow, leavesFlow } from './css.mjs';
import { blendToCss, vectorAsSvg, belowZero, clipsOverflow, CLEARED, UNCLIPPED } from './rules.mjs';
import { cssName } from '../tokens/names.mjs';
import { attrWords, propAttr, USABLE } from '../shared/prop-attr.mjs';
import { cssWide } from '../shared/web-names.mjs';
import { literalRe } from '../shared/code-names.mjs';
import CSS_VALUES from './css-values.json' with { type: 'json' };
import { htmlContent, kindNames } from './html-content.mjs';
import { ariaRoles, componentBlocks, implicitRole, kindRow, variants } from '../shared/kb-facts.mjs';
import { controlKinds, partFacts } from './control-kinds.mjs';
import { textStyleFields } from '../tokens/build-tokens.mjs';
const require = createRequire(import.meta.url);

/* to-markup's banner, owned here so the sheet's command can tell the toolkit's markup from a project's own without
   importing to-markup, which imports this module (to-markup re-exports it as its BANNER). */
export const MARKUP_BANNER = "Generated from the component's contract by the toolkit's to-markup. A gap marked frontend-build: is that skill's to fill; once filled, take this line out and the file is the project's.";
// a prop's key as its words (showIcon → show-icon) and as its attribute: one rule, parity's -attr check's too
export const words = attrWords;
/* The settings a sheet is written under: a CLI passes its library's (librarySettingsFor), a caller that names none
   (a test, the contract editor's draft) gets the house's from audit-settings, never a literal of its own (§C F). */
export const HOUSE = require('../snapshot/projects.cjs').flatSettings(require('../../standards/audit-settings.json')['audit-defaults'], {});
/* What draws each pointer state in CSS, keyed by the contract's value (the state option, kebab-cased): the settings'
   `pseudoClasses`, one owner for the stylesheet and the parity mapping (to-markup). A state with none is a prop's. */
export const pseudoClasses = (t = HOUSE) => Object.fromEntries(Object.entries(t.pseudoClasses || {}).map(([state, ps]) => [kebab(state), ps]));
// whether a pseudo-class is the focus state's: a project draws it by either, `:focus` or `:focus-visible`, as its own code does
export const drawsFocus = (ps) => ps === ':focus' || ps === ':focus-visible';
export const ELEMENTS = new Set(Object.keys(htmlContent().elements).filter((el) => /^[a-z][a-z0-9]*$/.test(el)));

export const PREFIX = /^[a-z][a-z0-9]*(-[a-z0-9]+)*-$/;
export const said = (x) => String(x).replace(/\*\//g, '* /').replace(/[\r\n\u2028\u2029]+/g, ' ');
export function namer(folder, naming = { kind: 'class', prefix: '', part: '__' }) {
  const block = `${naming.prefix || ''}${folder}`;
  const element = naming.kind === 'element';
  // a custom element's name has a hyphen, and the prefix is what gives it one: with none, `button` would be every button
  if (element && !PREFIX.test(naming.prefix || '')) throw new Error('element naming needs a prefix that ends in a hyphen, such as "ds-": a custom element\'s name has one');
  return {
    element, folder, naming,
    root: element ? block : `.${block}`,
    part: (seg) => (element ? `[data-part="${seg}"]` : `.${block}${naming.part || '__'}${seg}`),
    attr: (key) => propAttr(key, { ...naming, kind: element ? 'element' : 'class' }),
  };
}

/* A token by the custom property the token build writes; a text style by the fields its mixin applies. While one
   component is written (withTokenNames), a name the build writes with its collection takes the collection the layer
   records (an anatomy entry's `collections`, snapshot 0.96.0: `at`, which css.mjs declarations asks for each entry),
   and one it records none for is a finding. */
export const tokenWrites = { writing: null, colourToken: null };
// (a colour the design names currentColor is CSS's own keyword, the colour the box inherits, never a custom property;
// save where the library holds a variable of that very name (the settings' currentColorToken), which is what it binds)
const tokenAt = (name, cols) => (/^currentcolor$/i.test(String(name)) && name !== tokenWrites.colourToken ? 'currentColor' : `var(${tokenWrites.writing ? tokenWrites.writing(name, cols) : cssName('', name)})`);
/* Whether CSS has the value `v` for property `p`, by mdn-data's own words for it (css-values.json): one of its words or
   CSS's words for every property, a number where it takes one, or images, each a url() with or without its hot spot, before
   a word (cursor's grammar, css-ui-4 §5.1.1). Any other type a property takes is no word here, so not taken. */
export const cssTakes = (p, v) => {
  const of = CSS_VALUES.properties[p] || [], word = (x) => /^[a-z-]+$/i.test(x) && of.includes(x.toLowerCase());
  if (typeof v === 'number') return Number.isFinite(v) && of.includes('<number>');
  if (typeof v !== 'string') return false;
  if (cssWide()(v) || word(v.trim())) return true;
  const last = of.includes('<url>') && /^((?:\s*url\((?:"[^"]*"|'[^']*'|[^"'()\s]+)\)(?:\s+-?[\d.]+\s+-?[\d.]+)?\s*,)+)\s*([a-z-]+)\s*$/i.exec(v);
  return !!last && word(last[2]);
};
export const tokenNames = {
  takes: cssTakes,
  token: (name) => tokenAt(name, null),
  textStyle: (name) => textStyleFields(cssName('', name).slice(2)),
  // the names for one layer, by the collections it records
  at: (cols) => (cols && tokenWrites.writing ? { ...tokenNames, token: (name) => tokenAt(name, cols) } : tokenNames),
};

/*
 * A text entry: Figma draws its placeholder and its value as two texts in one box, a boolean swapping them; code
 * has one input, whose own text is the value and whose ::placeholder the placeholder, and whether it holds a value
 * is the input's :placeholder-shown, never an attribute. Found by the props the settings name for the two texts
 * (variants.textEntry). `element`, where the settings say which (components.elements: an input or a textarea), is the
 * entry's own, inside the box the design draws, never the component's root (controlOf); unsaid, an input, which is what
 * a text entry is written as, and to-markup says so. Null where the component has none.
 */
const ENTRY_ELEMENTS = new Set(['input', 'textarea']);
/* The element a component's library settings give it (components.elements, by component name), or null. */
export const elementSaid = (c) => { const said = settingsOfContract(c).elements; return (said && Object.prototype.hasOwnProperty.call(said, c.component) && said[c.component]) || null; };
export const PROJECTS = createRequire(import.meta.url)('../snapshot/projects.cjs');
/* A component's library settings, as its loader recorded them (projects.cjs contractSettings): the house's, said, for a
   contract handed in with none. */
export const settingsOfContract = (c) => PROJECTS.contractSettings(c);
/* One of those settings for this component (projects.cjs forComponent): its entry where the library states the setting
   by component name, else the library-wide value. */
export const settingFor = (c, key, byName) => PROJECTS.forComponent(settingsOfContract(c)[key], c.component, byName);
/* The prop a library convention names (`given`, a Figma prop name or its key, from the settings): its key, or null.
   Unsaid, none: a prop is never taken by its name (the person's rule, 2026-12-11: no guess); `re`, the name the house
   would have read, is what unsaidOf asks to name the setting that decides it. */
function conventionProp(c, given, re, setting, keep) {
  const keys = Object.keys(c.props || {}).filter((k) => !keep || keep(c.props[k]));
  // (by its Figma name or its key exactly: a spelling camel-cased into another key is none, no-guess review)
  if (given) { const hit = keys.filter((k) => k === given || c.props[k].figma === given); return hit.length === 1 ? hit[0] : null; }
  return null;
}
/* A component's text entry (audit-settings variants.textEntry): `{ placeholder, value }` for the library, or by
   component name `{ "Search input": { placeholder, value }, "Select input": null }` (null, none; a map's entries are
   objects or null, the library's own form strings); undefined where nothing states it. A map is one keyed by anything
   but `placeholder` and `value`: the library's own form may leave either null (review 2026-12-15). */
export const textEntryOf = (c) => settingFor(c, 'textEntry', (v) => Object.keys(v).some((k) => k !== 'placeholder' && k !== 'value'));
// whether a prop fills a text of the component
export const filled = (p) => (p.sets || []).length > 0;
// the layer that holds one of the component's, at rest or as a variant adds it
export const holderOf = (c, id) => (c.anatomy[id] || findAdded(c, id) || {}).parent;
/* A text entry's two props (unsaid, none: unsaidOf names the setting): { ph, val }, each a key or null. */
export function entryProps(c) {
  const t = textEntryOf(c) || {};
  return { ph: conventionProp(c, t.placeholder, /^placeholder$/i, 'variants.textEntry', filled), val: conventionProp(c, t.value, /^value$/i, 'variants.textEntry', filled) };
}
const ENTRY = new WeakMap();
/* The texts a <select> (one closed over its choice: a combobox by HTML-AAM, never a list drawn open, whose page asks another role) its kind's row states shows its choice in: { value, placeholder, flag, on }, each layer and prop as
   entryOf finds them, the one text its value prop sets where the design draws no placeholder; or null, where it is no
   select or no setting names that text (audit-settings variants.textEntry). */
export const isSelect = (c) => { const row = kindRow(c.component, settingsOfContract(c).componentKinds), { root } = row && row.kind ? kindAsks(c).parts : {}; return !!root && root.element.value === 'select' && root.role.value === implicitRole('select', rolesOf()); };
export const entryOf = (c) => (isSelect(c) ? null : entryTexts(c));
export function entryTexts(c) {
  const t = settingsOfContract(c);
  if (ENTRY.has(c) && ENTRY.get(c).t === t) return ENTRY.get(c).e;
  const { ph, val } = entryProps(c);
  // (each the one text its prop sets; a prop setting several names no one text: no entry, never the first; no-guess row 81)
  const one = (k) => (k && c.props[k].sets.length === 1 ? c.props[k].sets[0] : null);
  const placeholder = one(ph), value = one(val);
  // (the one variant that swaps the value in for the placeholder, by one prop; two such, none taken: no-guess review)
  const flags = value ? (c.variants || []).filter((v) => v.add && v.add[value] && Object.keys(v.when || {}).length === 1 && (v.remove || []).includes(placeholder)) : [], flag = flags.length === 1 ? flags[0] : null;
  const flagKey = flag && Object.keys(flag.when)[0];
  const element = elementSaid(c);
  const e = placeholder && value && holderOf(c, placeholder) === holderOf(c, value) && flagKey && c.props[flagKey].type === 'boolean'
    ? { placeholder, value, box: holderOf(c, value), flag: flagKey, on: flag.when[flagKey], input: `${holderOf(c, value)}/input`, ...(ENTRY_ELEMENTS.has(element) ? { element } : {}) } : null;
  ENTRY.set(c, { t, e });
  return e;
}
// (what takes focus or a press: this one's own control (a field's input and its box, a placed control its Selected
// layer names), or a placed component that is a control or holds one, a field or a button in it)
export const holdsTarget = (c, id, mains) => {
  const entry = entryOf(c), e = c.anatomy[id] || findAdded(c, id) || {}, m = e.kind === 'instance' && mains(e.component, e.key ?? null);
  // (at any depth: each instance it places, a variant's added ones too, by its own contract where the library holds one)
  const isControl = (x, seen = new Set()) => {
    if (!x || seen.has(x)) return false;
    seen.add(x);
    if (entryOf(x) || controlOf(x)) return true;
    // (and each component a variant swaps in for a part, with its key: `<part>.component`)
    const swapped = swapsOf(x).map(({ component, key }) => ({ kind: 'instance', component, key }));
    const placed = [...[x.anatomy || {}, ...(x.variants || []).map((v) => v.add || {})].flatMap((a) => Object.values(a)).filter((y) => y && y.kind === 'instance'), ...swapped];
    return placed.some((y) => { const ym = mains(y.component, y.key ?? null); return ym ? isControl(ym, seen) : !!controlOf(y.component); });
  };
  return (entry && (id === entry.input || id === entry.box)) || controlsOf(c).includes(id) || isControl(m) || (!m && e.kind === 'instance' && !!controlOf(e.component));
};

/* The native control a component is, as its library's settings say it (audit-settings components.elements, by
   component name: the element, or null for none): a contract is read under its own library's settings. The contract
   names no element, and a name is no statement (the person's rule, 2026-12-11): unsaid, or a bare name whose library is
   not known, none, a box, and unsaidOf names the setting where the name reads as a button (buttonByName). An input or a
   textarea said of a component that draws a text entry is that entry's element, inside its box (entryOf). A component whose
   stated kind is a native input that shows nothing inside it is the <label> round that input (wrappedOf). */
export function controlOf(name) {
  if (!name || typeof name !== 'object') return null;
  if (wrappedOf(name)) return 'label';
  const said = elementSaid(name);
  return ENTRY_ELEMENTS.has(said) && entryOf(name) ? null : said;
}
/* What the kind its project's Component kinds row states asks of a component's markup (control-kinds.mjs), each part with
   its page's `focus`, `keys` and `aria`, and the role it gives in so many words (`asRole`): the one reading of it, for the
   sheet here, the names (to-markup-props.mjs), the tree (to-markup-build.mjs) and what ties its parts (to-markup-ties.mjs). Read once for a contract and its settings, the pages only where a row names a kind. Tested by
   test-markup-kinds-controls.mjs. */
export const ASKED = new WeakMap(), KB_ROOT = fileURLToPath(new URL('../../', import.meta.url));
let ROLES = null, BLOCKS = null;
// (each kind's blocks from the knowledge base, read once)
export const kindBlocks = () => (BLOCKS ||= componentBlocks(KB_ROOT));
export const rolesOf = () => (ROLES ||= ariaRoles());
export function kindAsks(c) {
  const t = settingsOfContract(c), was = ASKED.get(c);
  if (was && was.t === t) return was.asks;
  const row = kindRow(c.component, t.componentKinds), blocks = row && row.kind ? kindBlocks() : {};
  const asks = controlKinds(c, t, blocks, row ? rolesOf() : null);
  for (const p of Object.values(asks.parts)) { const { focus, keys, aria, role } = blocks[asks.kind].parts.find((x) => x.part === p.part); Object.assign(p, { focus, keys, aria, asRole: role, others: [...new Set(blocks[asks.kind].parts.filter((x) => x.part !== p.part && x.role && x.role !== 'generic').map((x) => x.role))] }); }
  // (the root's other forms, kb-facts.mjs variants: what the part is where its `when` holds, a button with a destination a link)
  const { root } = asks.parts, mine = root && blocks[asks.kind].parts.find((x) => x.part === root.part);
  if (root) root.forms = variants(mine).map((v) => ({ ...root, ...partFacts(v, { from: root.element.from, roles: rolesOf(), stated: root.states.stated, gap: () => {} }), name: root.name, when: v.when, focus: v.focus, keys: v.keys, aria: v.aria, asRole: v.role }));
  ASKED.set(c, { t, asks });
  return asks;
}
/* The other element a component is where one of its own props holds a value, as its kind's page states it (`or`,
   kb-facts.mjs): { ask, key, element }, or null. The page names the condition by the attribute that makes it so, `href`, and
   the component gives it by a text prop of that name in code that no layer draws (a contract key, or the design's own word
   for it). None where the element the library draws is not the one the page's part is, nor where no prop gives it: a caller
   has no way to say it, and the component is the element it always was. */
const LINKS = new WeakMap();
export function formOf(c) {
  if (!c || typeof c !== 'object') return null;
  const t = settingsOfContract(c), was = LINKS.get(c);
  if (was && was.t === t) return was.form;
  let form = null;
  const { root } = kindAsks(c).parts;
  if (root && root.forms.length && !entryOf(c) && !wrappedOf(c) && root.element.value === controlOf(c) && !boundRoleOf(controlOf(c))) for (const ask of root.forms) {
    const key = Object.keys(c.props || {}).find((k) => c.props[k].type === 'string' && !(c.props[k].sets || []).length && [k, c.props[k].figma].some((x) => String(x || '').toLowerCase() === ask.when));
    if (key && ask.element.value && ask.element.value !== controlOf(c)) { form = { ask, key, element: ask.element.value }; break; }
  }
  LINKS.set(c, { t, form });
  return form;
}
/* Whether HTML's index has `up` hold `el` by name, and nothing of its text or flow kind: a <ul> its li, a <tr> its th and td. */
export const holdsByName = (up, el) => {
  if (!ELEMENTS.has(up) || !ELEMENTS.has(el)) return false;
  const kids = kindNames(htmlContent().elements[up].children);
  return kids.includes(el) && !['flow', 'phrasing', 'transparent'].some((k) => kids.includes(k));
};
/* The element a layer is drawn as where HTML lets the component's own hold it by name and nothing of its text or flow kind
   (html-content.mjs: a <dl>'s div, dt and dd, a <ul>'s li), or lets the layer it stands in, itself drawn as such an element
   (a table's tr its th and td, at any depth): the one its kind's page states for the part, or null, a box as any layer. Its
   look from the browser is taken back as the component's own is (browserLook). */
export function layerElement(c, id) {
  const want = id === 'root' ? null : ((kindAsks(c).parts[id] || {}).element || {}).value;
  if (!want || boundRoleOf(want)) return null;
  if (holdsByName(controlOf(c), want)) return want;
  const up = (allOf(c)[id] || {}).parent;
  return up && up !== 'root' && holdsByName(layerElement(c, up), want) ? want : null;
}
/* Whether an element is one of a <table>'s own, held by name from it down: what a sheet's own display takes out of the
   browser's table, and its role with it in some browsers and readers (knowledge/code/html-semantics.md, knowledge/ui/components/table.md
   *Build*), so its role is written in so many words. */
let OF_TABLE = null;
export function ofTable(el) {
  if (!OF_TABLE) { OF_TABLE = new Set(['table']); for (const up of OF_TABLE) for (const x of ELEMENTS) if (holdsByName(up, x)) OF_TABLE.add(x); }
  return OF_TABLE.has(el);
}
/* A table's own part that holds flow content (a cell, a caption), where a component's own element is one and the markup writes
   it in a custom element (element naming), or null. HTML lets a <tr> hold <td>, <th> and script-supporting elements alone
   (https://html.spec.whatwg.org/multipage/tables.html#the-tr-element), and its parser moves any other tag it meets there out
   of the table (https://html.spec.whatwg.org/multipage/parsing.html#parsing-main-intable); a custom element's name is one it
   has no rule for. A cell holds flow content, a custom element among it. So the holder writes the cell, with its role and
   states, and the component stands inside it as a plain box. */
export const hostedCell = (n, m) => { const el = n.element && m && controlOf(m); return el && ofTable(el) && kindNames(htmlContent().elements[el].children).includes('flow') ? el : null; };
/* The cell a holder writes round the component it places at `id` for that (hostedCell), where its own element there takes one
   by name; drawn as no box (`display: contents`), so the row lays out the component itself, by the rules it already has. */
export function hostCellOf(c, id, n, mains) {
  const e = allOf(c)[id], m = n.element && e && e.kind === 'instance' && mains && mains(e.component, e.key ?? null), el = m && hostedCell(n, m);
  return el && holdsByName(e.parent === 'root' ? controlOf(c) : layerElement(c, e.parent), el) ? el : null;
}
/* The checked state as a Component kinds row may write it: the input's own attribute, or the ARIA state that attribute says. */
export const CHECKED = /^(aria-)?checked$/;
/* The native input a component's stated kind asks for that shows nothing drawn inside it (a checkbox, a radio, a range, a
   file): { element, type, checks }, or null. The component is then a <label> (controlOf) holding what the design draws and
   the input, laid over it and seen through, so its words name it and its checked, disabled and focus are the browser's.
   Never one that shows what is typed in it: ARIA gives those a role that owes no state (textbox, searchbox, spinbutton),
   where a checkbox's or a slider's owes one the input itself holds; an input HTML-AAM gives no role is wrapped (the only
   one a page asks for is a file's). Nor one whose own layer is the same part of its kind (a field round a placed box: that
   one holds the input). `checks`: the state it owes is aria-checked, so the input is checked or not. A <select> is laid the
   same way over the words it shows its choice in (choiceOf), its list the browser's own. */
export function wrappedOf(c) {
  if (!c || typeof c !== 'object') return null;
  const row = kindRow(c.component, settingsOfContract(c).componentKinds);
  if (!row || !row.kind || entryOf(c)) return null;
  const { root, ...layers } = kindAsks(c).parts;
  if (!root || Object.values(layers).some((p) => p.part === root.part)) return null;
  if (isSelect(c)) return { element: 'select', type: null, checks: false };
  if (root.element.value !== 'input' || !root.type.value) return null;
  const own = implicitRole(`input[type=${root.type.value}]`, rolesOf()), owes = own ? rolesOf().roles[own].requiredProps : [];
  return own && !owes.length ? null : { element: 'input', type: root.type.value, checks: owes.includes('aria-checked') };
}
/* An element HTML allows only inside a parent the drawing never gives it (an option or optgroup outside a select,
   datalist or optgroup: its host, or its caller, holds it), by the ARIA role it has there: Chrome draws such an option
   with its own label and none of its children (2026-12-17: a select's menu items, text 0 px wide), so it is drawn as
   a div in that role (to-markup) and reached by it (controlSel). Not here, checked the same day: li, dt, dd,
   figcaption, legend and summary draw their children anywhere; table parts are dropped by the HTML parser outside a
   table, and no library names one. */
const BOUND = { option: 'option', optgroup: 'group' };
export const boundRoleOf = (el) => (el && Object.prototype.hasOwnProperty.call(BOUND, el) ? BOUND[el] : null);
export const controlSel = (el) => (boundRoleOf(el) ? `[role="${boundRoleOf(el)}"]` : el);
export const placedIn = (c) => Object.values(c.anatomy || {}).filter((e) => e.kind === 'instance').map((e) => e.component);
/* With element naming the host is a custom element wrapping the native control (code-standard rule 8): the host has no
   box of its own (display: contents) and carries the attributes, and the control is the box the contract draws
   (`ds-button > button`). A component placed in another is reached the same way. With class naming the control is the
   root itself, and nothing is added. */
export const through = (n, x, placed = [], main = null) => { const el = n.element && (hostedCell(n, main || x) ? 'div' : controlOf(main || x, placed)); const form = el && formOf(main || x); return el ? ` > ${form ? `:is(${el}, ${form.element})` : controlSel(el)}` : ''; };

/* The controls a component's state is its: the instances whose props its Selected (or Checked) layers set, and a
   field's Value text. */
/* The checked state's Figma prop name a component's library states (audit-settings variants.checkedAxis): one name for
   the library, or by component name `{ "Checkbox": "Selected", "Tabs item": null }` (null, none); undefined where
   nothing states it, the gap unsaidSettings names. A checkbox's or a radio's Component kinds row may say it too, its
   `Prop=True → checked`. */
export function checkedAxisOf(c) {
  const a = settingFor(c, 'checkedAxis');
  if (a !== null && !a && (wrappedOf(c) || {}).checks) { const said = kindAsks(c).parts.root.states.stated.filter((s) => CHECKED.test(s.attr) && /^(true)?$/i.test(s.value ?? '')); if (said.length === 1) return said[0].prop; }
  return a === null ? null : a || undefined;
}
/* The boolean a component's checked state is (audit-settings variants.checkedAxis; unsaid, none): its key, or null. */
export const checkedKey = (c) => conventionProp(c, checkedAxisOf(c), /^(selected|checked)$/i, 'variants.checkedAxis', (p) => p.type === 'boolean');
const CONTROLS = new WeakMap();
export function controlsOf(c) {
  const t = settingsOfContract(c);
  if (!CONTROLS.has(c) || CONTROLS.get(c).t !== t) {
    // (a component holding its own input is that input's: nothing it places is its control)
    const k0 = wrappedOf(c) ? null : checkedKey(c), keys = k0 ? [k0] : [];
    const ids = (c.variants || []).filter((v) => keys.some((k) => k in (v.when || {}))).flatMap((v) => Object.keys(v.set || {}).filter((k) => k.endsWith('.with')).map((k) => k.slice(0, -'.with'.length)));
    // a field with no placeholder text of its own (no text entry): the text its Value fills is the input
    const v0 = !entryOf(c) && entryProps(c).val, val = v0 && c.props[v0].type === 'string' ? v0 : null;
    CONTROLS.set(c, { t, v: [...[...new Set(ids)].filter((id) => (c.anatomy[id] || findAdded(c, id) || {}).kind === 'instance'), ...(val ? [c.props[val].sets[0]] : [])] });
  }
  return CONTROLS.get(c).v;
}

/* Whether the markup draws a vector as an inline SVG of its paths (rules.mjs vectorAsSvg): one owner, so the markup's
   element (to-markup) and the sheet's fill and stroke on it (declarations' `vector`) never disagree. At its defaults and
   at every variant that sets anything of it, an SVG, of the same paths and corners: the markup holds one drawing. */
const VECTOR_SVG = new WeakMap();
export function vectorSvgOf(c, id, t = null) {
  // (markup written by hand holds none: ringSettings)
  if (t && t.vectorSvg === false) return false;
  if (!VECTOR_SVG.has(c)) VECTOR_SVG.set(c, new Map());
  const memo = VECTOR_SVG.get(c);
  if (memo.has(id)) return memo.get(id);
  // (the defaults expanded once per contract, and a variant's only where it sets something of a vector drawn so)
  if (!memo.has(' D')) memo.set(' D', [variantDefaults(c), expand(c, variantDefaults(c))]);
  const [D, at] = memo.get(' D'), base = at[id], same = (x) => JSON.stringify([x.paths, x.vertexRadii, x.width, x.height]) === JSON.stringify([base.paths, base.vertexRadii, base.width, base.height]);
  const yes = !!base && vectorAsSvg(base) && (c.variants || []).filter((v) => Object.keys(v.set || {}).some((k) => k.startsWith(`${id}.`)) || (v.add || {})[id])
    .every((v) => { const x = expand(c, { ...D, ...(v.when || {}) })[id]; return !x || (vectorAsSvg(x) && same(x)); });
  memo.set(id, yes);
  return yes;
}

/*
 * A focus ring drawn as a layer of its own, present only on the focus variant: a box stretched past its parent by
 * the same amount on every side, a stroke and nothing else. In code it is the parent's outline, taking no room,
 * offset by how far its outer edge clears the box less its width (knowledge/code/figma-handoff.md, Focus rings).
 * Null for any other part.
 */
export function ringOf(c, when, id, e, a, t = HOUSE) {
  const r = ringShape(c, when, id, e, a, t);
  // (an outline paints over everything its box holds, so it is the ring only where nothing the design paints over the ring
  // can reach its band: elsewhere the ring is a layer of its own at its place, read back from the code: ringCovered)
  return r && !ringCovered(c, t).has(id) ? r : null;
}
// the focus state is the one the settings draw by a focus pseudo-class
export const focusedAt = (c, when, t) => { const ps = pseudoClasses(t); return Object.entries(c.props).some(([k, p]) => p.role === 'interaction' && drawsFocus(ps[when[k]])); };
/* A condition as code can ask it. A prop whose key code cannot use is never set by the markup (to-markup's unusable-name), so
   it is at its default: asked at it, it always holds and is left out; asked at another value, never, null. */
export const codeWhen = (c, when) => {
  const all = Object.entries(when), odd = all.filter(([k]) => !USABLE.test(k));
  return odd.some(([k, v]) => v !== ((c.props || {})[k] || {}).default) ? null : odd.length ? Object.fromEntries(all.filter(([k]) => USABLE.test(k))) : when;
};
/* Where a component's design draws its focus: null where nowhere, else what must hold beside the focus, a combination each
   variant at a focus state that changes anything, none where one asks nothing more. Elsewhere the browser's own ring stands
   (code-standard rule 40), which its sheet leaves standing and its markup says. */
export const focusDrawnAt = (c, t) => {
  const at = (c.props ? c.variants || [] : []).map((v) => ({ ...v, when: codeWhen(c, v.when || {}) })).filter((v) => v.when && focusedAt(c, v.when, t) && ['set', 'add', 'remove'].some((k) => Object.keys(v[k] || {}).length))
    .map((v) => Object.entries(v.when).filter(([k]) => (c.props[k] || {}).role !== 'interaction'));
  return !at.length ? null : at.some((w) => !w.length) ? [] : [...new Map(at.map((w) => [JSON.stringify(w), w])).values()];
};
/* Whether HTML's index says an element is interactive content: one a person works, which no role makes of a box
   (code-standard rule 8), not one that takes focus (a <label>, an <img>: focusable). Interactive content is flow content (https://html.spec.whatwg.org/multipage/dom.html#interactive-content):
   a <th>, which the index marks so under a condition and is no flow content, takes neither. */
export const interactive = (el) => { const x = htmlContent().elements[el]; return !!x && ['interactive', 'flow'].every((k) => kindNames(x.categories).includes(k)); };
/* Whether an element takes focus of its own, by the HTML Standard's list (html-content.mjs focusFrom). A condition the list sets
   (an <a> with an href, an <input> not hidden) is kept there and not asked here: the element is named without its attributes. */
export const focusable = (el) => Object.hasOwn(htmlContent().focusable, String(el));
/* Whether a layer takes focus: its element does, or its kind makes it a stop or a script's to move to (kb-facts `focus`), or
   it is an option. */
export const takesFocus = (c, id, el) => focusable(el) || ((kindAsks(c).parts[id] || {}).focus || []).some((f) => f !== 'active-descendant') || (id === 'root' && boundRoleOf(controlOf(c)) === 'option');
export function ringShape(c, when, id, e, a, t) {
  const focus = focusedAt(c, when, t);
  const b = e.border, x = e.absolute;
  // (a placed component is never a ring: its look is its own sheet's, and an outline in its place loses which component
  // the design draws there, a focus ring instance given a stroke at one variant read back as a bare frame)
  if (!focus || e.kind === 'instance' || c.anatomy[id] || !e.parent || e.position !== 'absolute' || !x || e.background || !b || typeof b.color !== 'string') return null;
  if (!e.constraints || e.constraints.horizontal !== 'stretch' || e.constraints.vertical !== 'stretch' || Object.values(a).some((k) => k.parent === id)) return null;
  const out = [x.x, x.y, x.end, x.bottom];
  if (!out.every((v) => typeof v === 'number' && v === out[0])) return null;
  // (an outline draws all four sides at one width: a stroke on some sides, or of a width per side, is the layer's own,
  // drawn by css.mjs as a ring per side)
  const SIDES = ['top', 'end', 'bottom', 'start'];
  if (b.sides && !SIDES.every((k) => b.sides[k] && b.sides[k] === b.sides.top)) return null;
  if (Array.isArray(b.width) && !b.width.every((v) => v === b.width[0])) return null;
  // (its width as recorded, a side's weight where no one width is said; none recorded, no outline: css.mjs says it)
  const width = strokeWidths(b)[0];
  if (width == null) return null;
  const w = typeof width === 'string' ? tokenNames.token(width) : `${width}px`;
  // the layer's edge stands `edge` outside the box; its stroke inside that edge, across it or outside it: the outline
  // starts where the stroke does (outline-offset), and its corners follow the box's grown by the edge
  const edge = -out[0], clear = edge;
  // the outline reads the ring knob first, which a component sets to 0 on a part it rings itself (the scaffold's focus.ring)
  // (and where it is drawn on a box at the layer's own edge, ringBox's `layer`: its stroke inside that edge, across it or
  // outside it, the offset from there)
  const own = b.align === 'outside' ? '0' : typeof width === 'number' ? `${b.align === 'center' ? -width / 2 : -width}px` : b.align === 'center' ? `calc(${w} / -2)` : `calc(-1 * ${w})`;
  // (at the box's own edge, that offset alone: there is no clearance to take the stroke from)
  const offset = !edge ? own : b.align === 'outside' ? `${edge}px` : typeof width === 'number' && b.align !== 'center' ? `${edge - width}px` : `calc(${edge}px - ${b.align === 'center' ? `${w} / 2` : w})`;
  // (its width a number no token names; the offset the clearance's, a number too, or worked out from that width alone)
  const plain = typeof width === 'number', inward = plain && b.align !== 'outside' ? (b.align === 'center' ? MADE.halfway : MADE.inward) : undefined;
  return { parent: e.parent, clear, own, ownNote: inward, decls: [['outline', `${w} solid ${tokenNames.token(b.color)}`, plain ? NOTE : undefined, 'ring'], ['outline-offset', offset, clear ? NOTE : inward]] };
}

/* How a ring is drawn on its box `P`: `corners` an outline takes where the box paints nothing (a bare frame around what
   it holds takes the ring's corners less its clearance while focused, which shows only as the ring); `box`, where the
   ring is drawn by a box of its own, the parent's `::after`, its corners: a box that paints or clips keeps its corners and
   the ring, rounder, is drawn over it so; and a box whose own stroke is drawn as its outline, a dashed one among them,
   keeps it, the ring taking a box of its own there too, its corners the box's own where no others are said. `layer`, where
   no corner on a box at the ringed box's edge draws the ring's: an outline's corner is its box's grown by the clearance,
   and a square one stays square (knowledge/code/figma-handoff.md, Focus rings, Corners: Chrome 159), so a ring whose
   corner is no more than its clearance, the clearance's own about a square box among them, or a square ring about a
   rounded box, is drawn on a box at the ring layer's own edge with its own corner written (an outline inside that edge
   draws a border's corner there: Chrome 159, 2026-12-17, test-to-code.mjs). One source for the sheet (drawn) and for
   where the ring paints (ringCovered). */
export function ringBox(e, P, ring, t = HOUSE) {
  const bare = !P.background && !P.border && !P.shadow && P.overflow !== 'hidden' && !P.shape && !P.mask, clips = P.overflow === 'hidden';
  const c = ring.clear, R = e.radius ?? 0, B = P.radius ?? 0;
  // (the outline draws the ring's corner where the ring's is the box's grown by the clearance, or both are square: a
  // ring of the box's own corner standing clear of it, or a square one about a rounded box, draws another)
  // (an unsaid corner is square: the walk records a radius only where it is not 0, derive.cjs)
  const differs = R !== B || (c > 0 && R !== 0);
  // (a token's corner less the clearance only where the least it takes in any mode is known to be over it (the settings'
  // tokenRange): a calc below 0 draws square, so where it is not known, the ring takes a box at its own edge)
  const token = typeof R === 'string' && R !== 'mixed', over = isNum(R) ? R > c : token && (!c || lengthOf(R, t, false) > c);
  const rounder = differs && over && (isNum(R) ? `${R - c}px` : c ? `calc(${tokenNames.token(R)} - ${c}px)` : tokenNames.token(R));
  // (a box that clips with the ring outside it would cut that box off: it keeps the outline and the note)
  const layer = differs && (isNum(R) || token) && !over && !(clips && c > 0) ? (isNum(R) ? (R ? `${R}px` : '0') : tokenNames.token(R)) : null;
  const corners = bare && !layer ? rounder : null;
  const own = !corners && !bare && !(clips && c > 0) && rounder;
  return { corners: corners || false, cornerNote: layer !== null ? (isNum(R) && R ? NOTE : undefined) : c ? MADE.ringCorner : isNum(R) ? NOTE : undefined, box: layer || own || (strokeOutline(P) ? corners || 'inherit' : null), layer: layer !== null, differs };
}

/* The ring layers (ringShape) the code's outline would draw in another place among their box's children than the design
   does, at some combination that draws the layer as a ring: a layer of its own at its place there, read back from the code,
   never an outline. Chrome paints a box's own outline over its children in the flow and under every child it positions or
   stacks by z-index (Blink's paint layers: an absolute part, every child of a box restacked, a see-through, turned or
   blended one), so the outline's place is not the last. Only a sibling that may paint inside the ring's band (paintReach
   short of ringDepth, a lower bound proved from the contract's geometry, whatever it does not say counting as reaching)
   can show the difference: the ring is covered where such a sibling is painted over the ring in the design and under the
   outline in code, or the other way round, or where which the code does is not known here (a child in the flow of a box
   that may be restacked, or lifted). Where none can, the ring's place paints nothing different, and the contract's normal
   form holds its order unstated (to-figma roundTrip's ringUnplaced, by ringOver on both sides). Only the combinations that
   draw a focus state are walked; memoised per contract and settings. Tested by test-to-code.mjs. */
const COVERED = new WeakMap();
const UNCOVERED = Object.freeze(new Set());
export function ringCovered(c, t = HOUSE) {
  // (a sheet for markup that holds no ring element, a project's own written by hand (the command's ringElements): there
  // the layer would be drawn on nothing and the box's outline turned off, so no ring shows; the outline stays the ring)
  if (t && t.ringElements === false) return UNCOVERED;
  if (!COVERED.has(c)) COVERED.set(c, new WeakMap());
  const memo = COVERED.get(c), key = t || HOUSE;
  if (memo.has(key)) return memo.get(key);
  const out = new Set();
  // (only a contract with some layer a focus variant adds as a ring: the rest have nothing to judge)
  const D = variantDefaults(c);
  // (only a contract that draws a focus state and some layer a variant adds ringed at it: the rest have nothing to judge)
  const any = ringCandidates(c, t).size > 0;
  if (any) {
    const ps = pseudoClasses(t), focus = (w) => Object.entries(c.props).some(([k, p]) => p.role === 'interaction' && drawsFocus(ps[w[k]]));
    const restacks = mayRestack(c, t);
    // (every combination the sheet draws, each at a focus state of a prop no variant names, where it holds none: such a
    // prop's states are the browser's, drawn over every combination)
    const foci = Object.entries(c.props || {}).flatMap(([k, p]) => (p.role === 'interaction' ? (p.values || []).filter((v) => drawsFocus(ps[v])).map((v) => [k, v]) : []));
    const drawn = drawnIn(c);
    for (const m of combinations(c).flatMap((m) => (focus({ ...D, ...m }) ? [m] : foci.filter(([k]) => !(k in m)).map(([k, v]) => ({ ...m, [k]: v }))))) {
      const when = { ...D, ...m };
      if (!focus(when) || !drawn(when)) continue;
      const A = expand(c, when);
      for (const [id, e] of Object.entries(A)) {
        if (out.has(id) || !e || e.position !== 'absolute' || !ringShape(c, when, id, e, A, t)) continue;
        const ring = (k) => A[k].position === 'absolute' && !!ringShape(c, when, k, A[k], A, t);
        const design = ringOver(A, A, id, t, ring), sure = restacks.get(e.parent);
        // (drawn as the box's ::after, ringBox: a part placed last, over its box's children in the flow and those out of it
        // that stack by no z-index, under those of a box restacked)
        const after = !!ringBox(e, A[e.parent] || {}, ringShape(c, when, id, e, A, t), t).box;
        // (in code: any child of a box surely restacked over the ring; a part out of the flow, or a lifted one, over an
        // outline whatever the box; else, under an ::after or in the flow, under the ring in a plain box and not known in
        // one that may be restacked; a placed component or slot, which its own sheet or caller may position, not known)
        for (const k of reaching(A, id, t, ring)) {
          const x = A[k], placed = x.kind === 'instance' || x.kind === 'slot';
          const raised = leavesFlow(x.position) || !!x.absolute || lifted(x);
          const code = sure === true ? true : placed ? null : raised && !after ? true : sure === null ? null : false;
          if (code === null || code !== design.has(k)) { out.add(id); break; }
        }
      }
    }
  }
  memo.set(key, out);
  return out;
}
// how far the ring's band reaches in from its box's edge: its stroke's inner edge less how far the layer stands out (a
// width bound to a token at the most it takes, lengthOf; Infinity where that is unknown: anything near it counts)
function ringDepth(e, t) {
  const b = e.border, w = lengthOf(strokeWidths(b)[0], t);
  return (b.align === 'outside' ? 0 : b.align === 'center' ? w / 2 : w) + e.absolute.x;
}
// the siblings of ring `id` that may paint inside its band, by the geometry of anatomy `A`; another ring there (`ring`)
// aside: one outline is drawn per box, the one expand lists last (from-code ringKeyOf)
function reaching(A, id, t, ring = () => false) {
  const e = A[id], depth = ringDepth(e, t);
  return Object.keys(A).filter((k) => k !== id && A[k] && A[k].parent === e.parent && !ring(k) && paintReach(A, e.parent, k, t) < depth);
}
/* Of the siblings that may paint inside ring `id`'s band by `A`'s geometry, those anatomy `X` paints over the ring: its
   children in their order, ties as listed (as to-figma's ranked places them), the last on top, or the first where the box
   stacks first on top. Two anatomies whose sets are one paint the ring alike, wherever each lists it. Tested by
   test-to-code.mjs. */
export function ringOver(X, A, id, t = HOUSE, ring = () => false) {
  const e = X[id];
  if (!e || !A[id]) return null;
  const P = X[e.parent] || {}, top = !!(P.layout || {}).firstOnTop;
  const sibs = Object.entries(X).filter(([, x]) => x && x.parent === e.parent).map(([k, x], i) => [k, x, i]).sort((p, q) => (p[1].order ?? 0) - (q[1].order ?? 0) || p[2] - q[2]).map(([k]) => k);
  const mine = sibs.indexOf(id), over = new Set(top ? sibs.slice(0, mine) : sibs.slice(mine + 1));
  return new Set(reaching(A, id, t, ring).filter((k) => over.has(k)));
}
// a child the browser lifts into its own paint layer whatever its order: see-through, turned, blended or masked
// (css.mjs: a flip by scale, a vector's paths by clip-path or mask)
export const lifted = (x) => (x.opacity != null && !(isNum(x.opacity) && x.opacity >= 1)) || !!x.rotation || (x.blend != null && x.blend !== CLEARED && blendToCss(x.blend) !== 'normal') || !!x.mask || x.flip === 'x' || x.flip === 'y' || x.paths != null;
// the layers some variant adds that ringShape takes at a focus state, whether or not that variant's own `when` names it
// (a variant of another prop whose layer is drawn wherever focus also holds)
function ringCandidates(c, t) {
  const ps = pseudoClasses(t), D = variantDefaults(c);
  const foci = Object.entries(c.props || {}).flatMap(([k, p]) => (p.role === 'interaction' ? (p.values || []).filter((v) => drawsFocus(ps[v])).map((v) => [k, v]) : []));
  const out = new Set();
  for (const v of c.variants || []) for (const [k, e] of Object.entries(v.add || {})) {
    if (!e || out.has(k)) continue;
    const at = (w) => ringShape(c, w, k, e, { ...c.anatomy, ...v.add }, t);
    if (at({ ...D, ...(v.when || {}) }) || foci.some(([p, f]) => !(p in (v.when || {})) && at({ ...D, ...(v.when || {}), [p]: f }))) out.add(k);
  }
  return out;
}
// by box: true where to-code surely restacks its children by z-index (restacked: a box of two or more, not rings, the
// design stacks first on top in some form), null where it may (a part out of the flow under it at any depth, in some
// form), false where it cannot. Read from the contract's forms, never restacked itself, which reads ringOf
function mayRestack(c, t) {
  const forms = [c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})];
  const all = Object.assign({}, ...forms.slice().reverse());
  const sets = (c.variants || []).map((v) => v.set || {});
  const ringIds = ringCandidates(c, t);
  const parentOf = (k) => { for (const st of sets) if (`${k}.parent` in st) return st[`${k}.parent`]; return (all[k] || {}).parent; };
  const out = new Map();
  for (const box of Object.keys(all)) {
    const kids = new Set(Object.keys(all).filter((k) => !ringIds.has(k) && (all[k] || {}).parent === box));
    const first = forms.some((f) => ((f[box] || {}).layout || {}).firstOnTop) || sets.some((st) => (st[`${box}.layout`] || {}).firstOnTop || st[`${box}.layout.firstOnTop`]);
    if (first && kids.size > 1) { out.set(box, true); continue; }
    const under = (k) => { for (let q = parentOf(k), n = 0; q && n < 256; q = parentOf(q), n++) if (q === box) return true; return false; };
    const outOfFlow = (k) => forms.some((f) => f[k] && (leavesFlow(f[k].position) || f[k].absolute)) || sets.some((st) => leavesFlow(st[`${k}.position`]) || st[`${k}.absolute`]);
    // (a placed component under it may hold a part out of the flow of its own, which restacked reads through its main)
    const placedIn = (k) => forms.some((f) => f[k] && f[k].kind === 'instance');
    out.set(box, Object.keys(all).some((k) => !ringIds.has(k) && under(k) && (outOfFlow(k) || placedIn(k))) || sets.some((st) => Object.keys(st).some((f) => f.endsWith('.parent') && st[f] === box)) ? null : false);
  }
  return out;
}
export const SIDES4 = ['top', 'end', 'bottom', 'start'];
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
// a length as a number: a token's the most it takes in any mode (the settings' tokenRange), or the least (`most` false);
// unknown, as far as it can be either way
const lengthOf = (v, t, most = true) => {
  if (isNum(v)) return v;
  const r = typeof v === 'string' && t && t.tokenRange ? t.tokenRange[v] : null;
  return Array.isArray(r) && isNum(r[most ? 1 : 0]) ? r[most ? 1 : 0] : most ? Infinity : -Infinity;
};
// a padding's least, never below 0 (Figma keeps none below), an unknown one 0
const padOf = (v, t) => Math.max(0, lengthOf(v, t, false));
/* The least distance in from box `pid`'s edges, on its nearest side, to anything its child `id` or that child's insides
   paint, a lower bound (negative: out past the edge; -Infinity: anywhere). Tested by test-to-code.mjs. */
export function paintReach(A, pid, id, t = HOUSE) {
  const at = standsIn(A, pid, id, t), cl = paintClear(A, id, t, 0);
  return Math.min(...at.map((v, i) => v + cl[i]));
}
// how far in from its own edges, per side (top, end, bottom, start), box `id` and its insides paint
function paintClear(A, id, t, depth) {
  const e = A[id];
  if (!e || depth > 64) return [-Infinity, -Infinity, -Infinity, -Infinity];
  // (its own paint at its edge, less how far a stroke stands out past it; a shadow, a turn or a mask anywhere)
  const b = e.border && e.border.color != null && e.border !== CLEARED ? e.border : null;
  const wide = b ? Math.max(...strokeWidths(b).map((v) => lengthOf(v, t))) : 0;
  const stroke = !b || (b.align || 'inside') === 'inside' ? 0 : b.align === 'center' ? wide / 2 : wide;
  // (a slot's paint is its caller's, which this contract does not hold: anywhere. A placed component is held to its box
  // and what the contract says of it: what it draws past its box is in the library's mains, which this is not given)
  const out = e.rotation || e.mask || e.kind === 'slot' ? Infinity : Math.max(stroke, shadowReach(e.shadow, t));
  const paints = ['text', 'instance', 'graphic', 'slot'].includes(e.kind) || (e.background != null && e.background !== CLEARED) || e.fillStyle != null || !!b || out > 0;
  const own = paints ? -out : Infinity;
  const kids = [Infinity, Infinity, Infinity, Infinity];
  for (const [k, x] of Object.entries(A)) {
    if (!x || x.parent !== id) continue;
    const at = standsIn(A, id, k, t), cl = paintClear(A, k, t, depth + 1);
    for (let i = 0; i < 4; i++) kids[i] = Math.min(kids[i], at[i] + cl[i]);
  }
  // (a box that clips holds its insides' paint within its own edges)
  const clips = clipsOverflow(e.overflow);
  return kids.map((v, i) => Math.min(own, clips ? Math.max(v, 0) : v));
}
// how far a shadow paints past its box: a drop shadow's offset, blur and spread at their most, an inner one nothing; one
// by an effect style, whose layers the contract does not hold, anywhere
function shadowReach(sh, t) {
  if (!sh || sh === CLEARED) return 0;
  if (!Array.isArray(sh.layers)) return Infinity;
  return Math.max(0, ...sh.layers.map((l) => (/inner/i.test(l.type || '') ? 0 : /drop/i.test(l.type || '') ? Math.max(Math.abs(lengthOf(l.x, t)), Math.abs(lengthOf(l.y, t))) + lengthOf(l.blur, t) + lengthOf(l.spread, t) : Infinity)));
}
// how far in from box `pid`'s edges, per side, its child `id`'s box stands: placed absolutely, its insets (or a point and
// a size against the box's own size); in the flow, the padding, the siblings in the flow before or after it on the main
// axis at their least lengths and the gap between, and on the cross axis its alignment where both lengths are numbers.
// A box that lays nothing out places it anywhere
function standsIn(A, pid, id, t) {
  const P = A[pid] || {}, x = A[id], L = P.layout;
  const none = [-Infinity, -Infinity, -Infinity, -Infinity];
  if (leavesFlow(x.position) || x.absolute) {
    const a = x.absolute || {};
    const far = (start, end, own, size) => (isNum(end) ? end : isNum(P[size]) && isNum(start) && isNum(x[size]) ? P[size] - start - x[size] : -Infinity);
    return [isNum(a.y) ? a.y : -Infinity, far(a.x, a.end, x, 'width'), far(a.y, a.bottom, x, 'height'), isNum(a.x) ? a.x : -Infinity];
  }
  if (!L || !L.direction) return none;
  const pad = SIDES4.map((s) => padOf((L.padding || {})[s], t));
  const row = isRow(L.direction), [ms, me, cs, ce] = row ? [3, 1, 0, 2] : [0, 2, 3, 1];
  const out = [...pad];
  // (the main axis: the siblings in the flow, in their order, each at least its least length, a gap between; a wrap, or
  // a gap below 0 the contract does not number, leaves the padding alone)
  // (a gap at its least; one bound to a token of no known range, 0 unless it can go below)
  const least = lengthOf(L.gap, t, false);
  const gap = L.align === 'space-between' ? 0 : isNum(least) ? least : !belowZero(L.gap, t.belowZero) ? 0 : null;
  const flow = Object.entries(A).filter(([, y]) => y && y.parent === pid && !(leavesFlow(y.position) || y.absolute)).sort(([, p], [, q]) => (p.order ?? 0) - (q.order ?? 0));
  const i = flow.findIndex(([k]) => k === id);
  // (a wrap's lines each start at the padding; an unnumbered pull leaves only the first and the last at it)
  if (L.wrap) return out;
  if (gap == null) { if (i > 0) out[ms] = -Infinity; if (i < flow.length - 1) out[me] = -Infinity; }
  else {
    const len = ([k]) => leastLength(A, k, row ? 'width' : 'height', t) + gap;
    out[ms] = pad[ms] + flow.slice(0, i).reduce((s, y) => s + len(y), 0);
    out[me] = pad[me] + flow.slice(i + 1).reduce((s, y) => s + len(y), 0);
  }
  // (an overfull flow spills past the box: where the box does not hug that axis and its children at their most, a gap
  // between, may outgrow it (any that grows with its words, or a sum past the box's number), the far side is anywhere, and
  // the near side too where they are not packed from the start)
  const main = row ? 'width' : 'height', cross = row ? 'height' : 'width', hugs = (v) => v == null || v === 'hug';
  // (a box that hugs up to a most size is capped there: its children may outgrow it)
  const capped = (size) => P[size === 'width' ? 'maxWidth' : 'maxHeight'] != null;
  // (the box's length where it is known at its least: its number, or the cap a hugging box stops at)
  const lengthAt = (size) => (isNum(P[size]) ? P[size] : capped(size) && hugs(P[size]) ? lengthOf(P[size === 'width' ? 'maxWidth' : 'maxHeight'], t, false) : null);
  if (!hugs(P[main]) || capped(main)) {
    const most = flow.map(([k]) => mostLength(A, k, main, t)), gapMost = L.align === 'space-between' ? 0 : lengthOf(L.gap, t);
    const total = most.reduce((q, v) => q + v, 0) + Math.max(0, gapMost) * Math.max(0, flow.length - 1);
    const room = isNum(lengthAt(main)) ? lengthAt(main) - pad[ms] - pad[me] : null;
    if (most.some((v) => v === Infinity) || (room != null && total > room)) { out[me] = -Infinity; if (L.align && L.align !== 'start') out[ms] = -Infinity; }
  }
  // (the cross axis: where the box's length is a number and the child's most is known, the room the alignment leaves
  // either side; a child that may outgrow a box that does not hug it, anywhere on the side or sides the alignment lets it
  // spill to)
  const k = L.crossAlign === 'center' ? 0.5 : L.crossAlign === 'end' ? 1 : L.crossAlign === 'start' || L.crossAlign == null ? 0 : null;
  const stretched = x[cross] === 'fill' || L.crossAlign === 'stretch';
  if (!stretched && (!hugs(P[cross]) || capped(cross))) {
    const most = mostLength(A, id, cross, t), room = isNum(lengthAt(cross)) && isNum(most) ? lengthAt(cross) - pad[cs] - pad[ce] - most : null;
    // (a hugging box stops at its cap only when its children reach it: there only a spill is known, never more room)
    if (room != null && k != null) { const r = hugs(P[cross]) ? Math.min(0, room) : room; out[cs] = pad[cs] + r * k; out[ce] = pad[ce] + r * (1 - k); }
    else if (!isNum(most) || k == null) { if (k == null || k > 0) out[cs] = -Infinity; if (k == null || k < 1) out[ce] = -Infinity; }
  }
  return out;
}
// the most length a box takes on an axis: its number (a token's most), capped by its most size; a text that grows with its
// words on that axis, or a box that holds no layout to bound it, any (Infinity); a box that hugs, around its children at
// their most; one that fills, nothing of its own (it takes what is left)
function mostLength(A, id, size, t) {
  const x = A[id], v = x[size], cap = (n) => { const m = x[size === 'width' ? 'maxWidth' : 'maxHeight']; return m != null ? Math.min(n, lengthOf(m, t)) : n; };
  if (v === 'fill') return 0;
  if (v != null && v !== 'hug') return cap(lengthOf(v, t));
  if (x.kind === 'text') { const r = x.autoResize; return cap(!r || r === 'width_and_height' || (r === 'height' && size === 'height') ? Infinity : 0); }
  const L = x.layout;
  if (!L || !L.direction || x.kind === 'instance' || x.kind === 'slot') return cap(Infinity);
  const p = L.padding || {}, [s, e] = size === 'width' ? ['start', 'end'] : ['top', 'bottom'];
  const kids = Object.entries(A).filter(([, y]) => y && y.parent === id && !(leavesFlow(y.position) || y.absolute)).map(([k]) => mostLength(A, k, size, t));
  const along = (isRow(L.direction)) === (size === 'width'), gap = Math.max(0, lengthOf(L.gap, t));
  const inner = !kids.length ? 0 : along ? (L.wrap ? Infinity : kids.reduce((q, w) => q + w, 0) + gap * (kids.length - 1)) : Math.max(...kids);
  return cap(lengthOf(p[s], t) + lengthOf(p[e], t) + inner);
}
// the least length a box takes on an axis: its number, else its least size (one kept only while empty, where it holds
// nothing), else its padding either side
function leastLength(A, id, size, t) {
  const x = A[id], least = size === 'width' ? 'minWidth' : 'minHeight', at = (v) => Math.max(0, lengthOf(v, t, false));
  if (typeof x[size] === 'number' || (typeof x[size] === 'string' && t && t.tokenRange && t.tokenRange[x[size]])) return at(x[size]);
  const holds = Object.values(A).some((y) => y && y.parent === id);
  const min = x[least] != null && !(holds && [].concat(x.whileEmpty || []).includes(least)) ? at(x[least]) : 0;
  const L = x.layout || {}, p = L.padding || {}, [s, e] = size === 'width' ? ['start', 'end'] : ['top', 'bottom'];
  // (a box that hugs its children lays out at least around them: summed on its main axis, a gap between, the widest across;
  // a wrap or a gap that can go below 0 only the widest)
  let inner = 0;
  if ((x[size] == null || x[size] === 'hug') && L.direction) {
    const kids = Object.entries(A).filter(([, y]) => y && y.parent === id && !(leavesFlow(y.position) || y.absolute)).map(([k]) => leastLength(A, k, size, t));
    const gap = lengthOf(L.gap, t, false), along = (isRow(L.direction)) === (size === 'width');
    inner = !kids.length ? 0 : along && !L.wrap && isNum(gap) && gap >= 0 ? kids.reduce((q, v) => q + v, 0) + gap * (kids.length - 1) : Math.max(...kids);
  }
  const most = x[size === 'width' ? 'maxWidth' : 'maxHeight'];
  const at0 = Math.max(min, padOf(p[s], t) + padOf(p[e], t) + inner);
  return most != null ? Math.min(at0, Math.max(0, lengthOf(most, t, false))) : at0;
}
// whether css.mjs draws a box's stroke as its outline (all round, one width, outside beside no effect style, centred,
// or dashed), and whether it gives the box an outline at all: that, or a ring drawn as a box-shadow with its transparent
// outline beside it; either stands in the browser's focus outline. css.mjs's own reading (outlineOf), never a copy
export const strokeOutline = (P) => outlineOf(P) === 'stroke';
// (a stroke or style an instance clears, `none` (rules.mjs CLEARED), paints nothing; nor does a clip it stops, UNCLIPPED)
export const paints = (v) => !!v && v !== CLEARED && v !== UNCLIPPED;
/* Every layer any combination records, as chain names it: the base's, else the first variant's that adds it (findAdded). */
export const allOf = (c) => Object.assign({}, ...[...(c.variants || [])].reverse().map((v) => v.add || {}), c.anatomy);
/* Whether a layer lies inside another library's instance drawn open (layers.mjs openForeign, its frame `foreign`), at
   any depth, in anatomy `a` (one combination's, or every layer any combination records): to-markup draws such layers as
   a stand-in (a glyph as a box of its size and colour) and asks frontend-build to draw the icon as the project draws
   that library's; markup written by hand renders it so, an svg whose paths carry no hook of these layers. */
export const standIn = (a, id) => { for (let p = a[id] && a[id].parent; p && a[p]; p = a[p].parent) if (a[p].foreign === true) return true; return false; };

/* The rules that hold at one combination, in their order, once for every part read there. Found by an index, not by
   testing each rule: rules grouped by the props they name, then by those props' values, so a combination looks up one
   entry per group (a contract with thousands of combinations has as many rules: testing each at each was most of its
   check, over two minutes). The index follows the list as rulesOf adds to it; a rule's `when` is never changed. */
const RULE_INDEX = new WeakMap();
const valueKey = (keys, w) => keys.map((k) => `${typeof w[k]}:${String(w[k])}`).join('\u0000');
// (the same of any list of `when`s, a contract's variants too: the indices of those that hold, in order)
export function indicesAt(rules, full) {
  let x = RULE_INDEX.get(rules);
  if (!x) RULE_INDEX.set(rules, (x = { n: 0, groups: new Map() }));
  for (; x.n < rules.length; x.n++) {
    const keys = Object.keys(rules[x.n].when).sort(), g = keys.join('\u0000');
    if (!x.groups.has(g)) x.groups.set(g, { keys, by: new Map() });
    const by = x.groups.get(g).by, v = valueKey(keys, rules[x.n].when);
    if (!by.has(v)) by.set(v, []);
    by.get(v).push(x.n);
  }
  const at = [];
  for (const { keys, by } of x.groups.values()) at.push(...(by.get(valueKey(keys, full)) || []));
  return at.sort((a, b) => a - b);
}

/* Every combination the grid draws: each prop a layer is chosen by, across its values, less those not drawn. */
export const chosenBy = (c) => {
  const keys = [...new Set((c.variants || []).flatMap((v) => Object.keys(v.when || {})))];
  return keys.map((k) => [k, valuesOf(c, k)]);
};
export const combinations = (c) => drawnGrid(c, chosenBy(c));
export const findAdded = (c, id) => (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
// a part's name in a selector: its id's last part, the whole id where two parts would share it (how many parts end in each
// name, kept per contract as copyOf's answer is: asked for every selector of every sheet that reaches the component)
const LAST_NAMES = new WeakMap(), lastName = (k) => words(k.split('/').pop());
export function partSeg(c, id) {
  if (!LAST_NAMES.has(c)) {
    const n = new Map();
    for (const k of new Set([...Object.keys(c.anatomy), ...(c.variants || []).flatMap((v) => Object.keys(v.add || {}))])) if (k !== 'root') n.set(lastName(k), (n.get(lastName(k)) || 0) + 1);
    LAST_NAMES.set(c, n);
  }
  const last = lastName(id);
  return LAST_NAMES.get(c).get(last) > 1 ? words(id.replace(/\//g, '-')) : last;
}
/* The rules that frame it, each { when, parts, frame }, read by comparing the component checked and not, whichever is its
   default, at every combination of its other props that changes it (a pointer's states left out: the state's look at rest
   stands under them). A part whose fill is not the unchecked one's is framed; where no part is and nothing but paint
   differs, the parts painted otherwise are (the root, where the unchecked state alone draws them). A border or a part that
   comes or goes, a size, words or a placed component's own props still show there, and take none. */
const FRAMES = new WeakMap();
// (the contract's own field names, though CSS has some of them too: the paint forced colours replace, and what is no look)
const LOST_PAINT = new Set(['background', 'color', 'shadow']), NOT_DRAWN = new Set(['name', 'collections', 'order', 'withKeys']);
export const framesOf = (c) => {
  if (FRAMES.has(c)) return FRAMES.get(c);
  const k = checkedKey(c), dflt = variantDefaults(c), out = [], same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const filled = (e) => !!e && e.background !== undefined && e.background !== null && !/^(none|transparent)$/.test(e.background);
  const unpainted = (b) => (b && typeof b === 'object' ? { ...b, color: 0 } : b);
  const contexts = k ? new Map([{}, ...(c.variants || []).filter((v) => k in (v.when || {})).map((v) => Object.fromEntries(Object.entries(v.when).filter(([p, x]) => p !== k && x !== dflt[p])))]
    .filter((w) => !Object.keys(w).some((p) => (c.props[p] || {}).role === 'interaction')).sort((a, b) => Object.keys(a).length - Object.keys(b).length).map((w) => [JSON.stringify(Object.entries(w).sort()), w])) : new Map();
  for (const w of contexts.values()) {
    const on = expand(c, { ...w, [k]: true }), off = expand(c, { ...w, [k]: false }), painted = new Set(), fills = [];
    let shows = false;
    for (const id of new Set([...Object.keys(on), ...Object.keys(off)])) {
      const a = on[id], b = off[id];
      if (!a || !b) { if (filled(a)) fills.push(id); else if (!a && filled(b)) painted.add('root'); else shows = true; continue; }
      if (filled(a) && !same(a.background, b.background)) fills.push(id);
      for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) if (!NOT_DRAWN.has(f) && !same(a[f], b[f])) { if (LOST_PAINT.has(f) || (f === 'border' && same(unpainted(a[f]), unpainted(b[f])))) painted.add(id); else shows = true; }
    }
    const given = out.filter((r) => Object.entries(r.when).every(([p, x]) => p === k || w[p] === x)).flatMap((r) => Object.keys(r.parts));
    const ids = (fills.length ? fills : shows ? [] : [...painted]).filter((id) => !given.includes(id));
    if (ids.length) out.push({ when: { ...w, [k]: true }, parts: Object.fromEntries(ids.map((id) => [id, new Map()])), frame: true });
  }
  FRAMES.set(c, out);
  return out;
};

/* The settings a sheet for a project's markup is written, and its code read, under. A ring code cannot paint as its box's
   outline (ringCovered) is drawn as an element of its own only where the markup holds that element: the toolkit's own
   (to-markup's banner in `<folder>.tsx|jsx|js|php`, or a draft where the repo names a framework, which to-markup then
   writes), or a project's whose parity mapping names a selector for the ring part (its `layers`, by the part's layer path,
   `paths`: to-markup toParity's), never its markup's text searched for a hook. Markup written by hand holds
   none, and a sheet that turned its box's outline off for an element that is not there shows no focus ring at all (S2
   F23, 2026-12-11: a project's icon button, 432 parity rows of a ring at 0px): there `ringElements: false`, and every
   ring stays the box's outline. So too a vector the toolkit's markup draws as an SVG of its paths (vectorSvgOf): markup
   written by hand holds no such svg, so there `vectorSvg: false` and the box draws it as before (S2 F25). And the layers
   inside another library's icon drawn open, to-markup's stand-in (standIn): markup written by hand renders the icon as
   its own drawing, so where it carries none of their hooks `foreignLayers: false` and no rule is written for them (report
   35a3674b: nine sheets of a project gained rules for a glyph no element carries). One owner for
   to-code's command and from-code's reading of a project's code. `mapping`, the project's own parity mapping of the
   component (null where it has none); `paths`, each part's layer path by its id. Tested by test-to-code.mjs. */
export function ringSettings(settings, { dir, folder, contract, naming, library = {}, draft = false, framework = null, mapping, paths }) {
  const c = Object.keys(library || {}).length ? openForeign(contract, library) : contract;
  const covered = ringCovered(c, settings), vectors = Object.keys(c.anatomy || {}).some((id) => vectorSvgOf(c, id, settings));
  // (the layers of another library's icon drawn open, standIn: every one any combination records, opened in a variant too)
  const all = { ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})), ...(c.anatomy || {}) };
  for (const v of c.variants || []) for (const [k, x] of Object.entries(v.set || {})) { const m = /^(.+)\.foreign$/.exec(k); if (m && x === true && all[m[1]]) all[m[1]] = { ...all[m[1]], foreign: true }; }
  const standIns = Object.keys(all).filter((id) => standIn(all, id));
  if (draft && framework) return settings;
  // (and a vector the toolkit's markup draws as an SVG of its paths, vectorSvgOf: markup written by hand holds no such
  // svg, and the sheet's fill and stroke on its element would draw nothing, so there the box draws it as before)
  // (and the stand-in layers of an icon drawn open, standIn: markup written by hand renders the icon as its own drawing,
  // so where it carries no hook of any of them the sheet writes none of their rules, `foreignLayers: false` (report
  // 35a3674b); one that carries a hook draws the stand-in, and keeps them)
  const handWritten = (ringOk, standInsOk) => { const add = { ...(covered.size && !ringOk && { ringElements: false }), ...(vectors && { vectorSvg: false }), ...(standIns.length && !standInsOk && { foreignLayers: false }) }; return Object.keys(add).length ? { ...settings, ...add } : settings; };
  if (!markupByHand(dir, folder, framework)) return settings;
  // (markup written by hand: what holds each part is what the project's parity mapping says, a selector for its layer
  // path, null where it says the code draws none; never its text searched for a hook name, which a hook built at run time
  // escapes and a word in a string matches. The caller hands the mapping it reads by: undefined is the caller's fault)
  if (mapping === undefined || (mapping && (!paths || typeof paths !== 'object'))) throw new Error(`to-code: ringSettings for ${folder}'s markup written by hand needs the project's parity mapping and the parts' layer paths`);
  // (none for this component: nothing says what the markup holds; the ring is left the box's outline, which draws, and
  // the stand-ins' rules kept, which match nothing where nothing carries their hooks (review, report 35a3674b); said)
  if (!mapping) { PROJECTS.saidOnce(`to-code: ${folder}'s markup is written by hand and has no parity mapping to say what it holds: its ring kept the box's outline, its stand-ins' rules kept; map it (tools/parity/REFERENCE.md)`); return handWritten(false, true); }
  // (held where every selector the mapping gives the part's layer, in `layers` and in each `layersWhen`, a ruling's by its
  // `selector`, ends at the part's own hook as the sheet names it: a ring layer the mapping reads off the root's box,
  // `Focus ring: .ds-icon-button`, has no element of its own; entries that disagree hold nothing, said)
  const n = namer(folder, naming), esc = literalRe;
  const hookOf = (id) => (n.element ? new RegExp(`\\[data-part=(["']?)${esc(partSeg(c, id))}\\1\\]`) : new RegExp(`${esc(n.part(partSeg(c, id)))}(?![\\w-])`));
  const sels = (id) => [mapping.layers || {}, ...(mapping.layersWhen || []).map((w) => (w && w.layers) || {})].filter((L) => paths[id] in L).map((L) => L[paths[id]]).map((x) => (x && typeof x === 'object' ? x.selector : x));
  const ends = (id, sel) => typeof sel === 'string' && hookOf(id).test(sel.trim().split(/\s*[>+~]\s*|\s+/).pop());
  const mapped = (id) => { const all = sels(id), held = all.map((x) => ends(id, x)); if (new Set(held).size > 1) PROJECTS.saidOnce(`to-code: ${folder}'s parity mapping reads ${paths[id]} by its own element in some combinations and not in others: held by none`); return held.length > 0 && held.every(Boolean); };
  const out = handWritten([...covered].every(mapped), standIns.some(mapped));
  // (and a part of its own the mapping reads by no element, null in `layers` and in every `layersWhen` that names it (the
  // code draws none): no rule for it, nor for any layer under it, as each chains through its hook and would match nothing
  // (report f0002698); `absentParts`, said in the sheet. Only null says so: a selector the mapping gives finds an element,
  // never says which classes it carries (a card's badge read as `__badge-container .ds-badge` carries `__badge` too), so a
  // part read by another selector keeps its rules. A part the mapping does not name is not decided, nor is one inside a
  // placed instance (that component's own hook), one inside a stand-in (foreignLayers'), or a text entry's value and
  // placeholder (its input's)
  const entry = entryOf(c), entered = new Set(entry ? [entry.value, entry.placeholder] : []);
  const absent = Object.keys(all).filter((id) => id !== 'root' && paths[id] && !entered.has(id) && !insidePlaced(all, id) && !standIn(all, id) && sels(id).length && sels(id).every((x) => x === null)).sort();
  return absent.length ? { ...out, absentParts: absent } : out;
}

/* Whether a component's markup is written by hand: some markup in its folder (`<folder>/*.tsx|jsx|js|php|mjs`, its stories
   and tests aside) and none of it to-markup's (its banner); none at all is to-markup's to write next where the repo names a
   framework (review, S2 F25), else by hand. ringSettings', and the command's, to know which mappings it reads. */
export function markupByHand(dir, folder, framework = null) {
  const own = dir && path.join(dir, folder);
  const files = own && fs.existsSync(own) ? fs.readdirSync(own).filter((x) => /\.(tsx|jsx|js|php|mjs)$/.test(x) && !/\.(stories|test)\./.test(x)).map((x) => fs.readFileSync(path.join(own, x), 'utf8')) : [];
  return !(files.some((x) => x.includes(MARKUP_BANNER)) || (!files.length && framework));
}
// (whether a layer lies inside a placed instance, at any depth, in anatomy `a`)
const insidePlaced = (a, id) => { for (let p = a[id] && a[id].parent; p && a[p]; p = a[p].parent) if (a[p].kind === 'instance') return true; return false; };
