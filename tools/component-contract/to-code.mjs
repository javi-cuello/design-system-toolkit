#!/usr/bin/env node
/*
 * A component contract as CSS: each component's stylesheet, generated from
 * the contract the snapshot derived, as the token build generates the tokens
 * (code-standard rules 23 and 51). The markup is to-markup's for React, web
 * components and Kirby, hand-written elsewhere, and its behaviour frontend-build's
 * (the gaps to-markup names); this writes what the
 * contract says exactly — layout, sizing, fills, strokes, type, and what each
 * prop value changes — and the parity run measures the result.
 *
 *   node tools/component-contract/to-code.mjs --project <label> [component…]           write
 *   node tools/component-contract/to-code.mjs --project <label> --check [component…]   regenerate beside and diff
 *   node tools/component-contract/to-code.mjs --project <label> --out <dir> [component…]
 *   node tools/component-contract/to-code.mjs --repo <dir> [--check] [component…]       a checkout named by path, as a project's bin/component-styles runs it
 *   node tools/component-contract/to-code.mjs --project <label> --contract <file> [--platform <p>]  one contract not stored yet (the contract editor's Push to code), its sheet a draft's: never over another, never removed
 *
 * Where: the repo's snapshot.config.json `paths.componentStyles` (one `<folder>.css` per component), else `--out`.
 * A component Figma renamed or deleted (store.cjs goneFolders) generates no sheet: a write removes the one generated
 * before, and a sheet of its name written by hand is kept and named, --check failing on it with its fix.
 * Names: `styles.naming` there — `{ kind: 'class', prefix, part }` gives `.ds-chip` and `.ds-chip__label`,
 * `{ kind: 'element', prefix }` gives `ds-chip` and `[data-part="label"]` — and the token build's for tokens
 * (`tools/tokens/names.mjs`, the text style's fields from build-tokens' `textStyleFields`).
 * A focus ring code cannot paint as its box's outline (ringCovered) is drawn as an element of its own only for markup
 * that holds it: to-markup's (its banner in `<folder>.tsx|jsx|js|php`) or one whose `parity.mjs` names the ring's hook;
 * for markup written by hand it stays the box's outline (S2 F23).
 *
 * A prop value is an attribute on the root (`data-tone="info"` with class naming, `tone="info"` with element naming,
 * `data-size` there too where the name is an HTML attribute's: tools/shared/prop-attr.mjs,
 * the default also the bare element); a State value is its pseudo-class and Disabled the control's own
 * (code-standard rule 9). Each variant layer of the contract is one rule, what it changes from what the rules
 * before it already give; `selfCheck` replays the cascade at every combination the grid draws and names any
 * whose declarations differ, so the stylesheet is proven to rebuild every variant. What CSS cannot say is listed
 * at the top of the file, never dropped.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { officials, homeIn } from './official.mjs';
import { expand, drawLayers, stacked, variantDefaults, kebab, camel, placedOf as heldBy, contractLibrary, openForeign, foreignOpened, takenByPlace, swapsOf, placedGlyphIn, defaultGlyphIn, everyLayer } from './layers.mjs';
import { foldedDraft, foldedLibrary, unfolded, plainOf } from './fold-states.mjs';
import { declarations, holds, rem, NOTE, MADE, borderBox, fractional, outlineOf, strokeWidths, strokeChannel, isColumn, isRow, isReversed, leavesFlow } from './css.mjs';
import { FIGMA_STACKS, blendToCss, CENTRE_SHIFT, INLINE_SIGNS, vectorAsSvg, belowZero, splitsParagraphs, heldOpacity, heldGlyph, loneGlyph, bareGlyph, glyphOnly, rawColour, siblingOrder, liftsAlone, clipsOverflow, spillingParts, CLEARED, UNCLIPPED, hookName, sameDecl, maskCuts, INLINE_SIGN, topWords } from './rules.mjs';
const { atProps, propsAt, asPlaced, placedAs, ownGlyphOf, OWN, RUN_OWN, innerMatch } = createRequire(import.meta.url)('./derive.cjs');
const { folderOf } = createRequire(import.meta.url)('../snapshot/store.cjs');
import { cssName, tokenProperty } from '../tokens/names.mjs';
import { attrWords, propAttr, IDENT } from '../shared/prop-attr.mjs';
import { cssWide } from '../shared/web-names.mjs'; import { literalRe } from '../shared/code-names.mjs';
import CSS_VALUES from './css-values.json' with { type: 'json' };
import RENDERING from './html-rendering.json' with { type: 'json' };
import { htmlContent, kindNames } from './html-content.mjs';
import { ariaRoles, componentBlocks, implicitRole, kindRow, variants } from '../shared/kb-facts.mjs';
import { controlKinds, partFacts } from './control-kinds.mjs';
import { textStyleFields } from '../tokens/build-tokens.mjs';

const require = createRequire(import.meta.url);
const BANNER = "Generated from the component's contract by the toolkit's to-code. Do not edit: change Figma, snapshot, and this regenerates.";
// a draft's sheet is not one of the generated set: no check holds it and no write removes it, and once its component
// is in the snapshot the generated sheet is written over it
/* to-markup's banner, owned here so the sheet's command can tell the toolkit's markup from a project's own without
   importing to-markup, which imports this module (to-markup re-exports it as its BANNER). */
export const MARKUP_BANNER = "Generated from the component's contract by the toolkit's to-markup. A gap marked frontend-build: is that skill's to fill; once filled, take this line out and the file is the project's.";
const DRAFT = "Written by the toolkit's to-code from a draft contract. Once the component is in the snapshot, to-code generates this file over it.";
// a prop's key as its words (showIcon → show-icon) and as its attribute: one rule, parity's -attr check's too
const words = attrWords;
/* The settings a sheet is written under: a CLI passes its library's (librarySettingsFor), a caller that names none
   (a test, the contract editor's draft) gets the house's from audit-settings, never a literal of its own (§C F). */
export const HOUSE = require('../snapshot/projects.cjs').flatSettings(require('../../standards/audit-settings.json')['audit-defaults'], {});
/* What draws each pointer state in CSS, keyed by the contract's value (the state option, kebab-cased): the settings'
   `pseudoClasses`, one owner for the stylesheet and the parity mapping (to-markup). A state with none is a prop's. */
export const pseudoClasses = (t = HOUSE) => Object.fromEntries(Object.entries(t.pseudoClasses || {}).map(([state, ps]) => [kebab(state), ps]));
// whether a pseudo-class is the focus state's: a project draws it by either, `:focus` or `:focus-visible`, as its own code does
const drawsFocus = (ps) => ps === ':focus' || ps === ':focus-visible';
/* A pointer state by the pseudo-class name CDP forces and a mapping's `pseudo` holds (the class without its colon), from the same settings; a state they give none is its own word. */
export const pseudoName = (state, t = HOUSE) => (pseudoClasses(t)[state] || ':' + state).replace(/^:/, '');
/* The value the product holds under a pointer state whose ruling states both (a tile's "Hover (expanded)", a field focused
   with its value chosen): the one no pointer reaches, ruled by the same attribute (`stateAttributes`). Undefined where
   the state holds nothing, or what it holds is no value of the prop. */
export const heldValue = (p, key, v, t = HOUSE) => {
  const { held } = heldStates(p, key, t), ps = pseudoClasses(t);
  return held[v] && ps[v] ? (p.values || []).find((w) => !ps[w] && held[w] === held[v]) : undefined;
};
/* The attribute each value of a state prop holds: the one its ruling gives (`stateAttributes`), and for a value no ruling
   covers its own attribute at its own name (`[data-state="rest"]`), where a pointer state is ruled over exactly that and no
   other value is. `named` lists the second kind: the box's own attribute says those, never something it holds. */
const heldStates = (p, key, t) => {
  const held = Object.fromEntries(Object.entries(t.stateAttributes || {}).map(([k, x]) => [kebab(k), x])), ps = pseudoClasses(t);
  const values = p.values || [], ruled = (x, pointer) => values.some((w) => !!ps[w] === pointer && held[w] === x);
  const own = (w) => `[${propAttr(key, { kind: 'class' })}="${w}"]`;
  const named = values.filter((w) => !ps[w] && !held[w] && ruled(own(w), true) && !ruled(own(w), false));
  return { held: { ...held, ...Object.fromEntries(named.map((w) => [w, own(w)])) }, named };
};
/* The values of a state prop the library rules as the control's own `disabled` (`[disabled]`): the markup writes it there. */
export const disabledValues = (p, key, t = HOUSE) => { const { held } = heldStates(p, key, t); return p.role === 'interaction' ? (p.values || []).filter((v) => held[v] === '[disabled]') : []; };
/* The contract key of the disabled axis, read by its setting (`disabledAxis`), not by the word, in any letter case
   (a library's `dIsabled` is still its disabled axis): null where the settings name none or the contract has no such boolean. */
export const disabledKey = (c, t = HOUSE) => {
  const want = t.disabledAxis && camel(t.disabledAxis).toLowerCase();
  return (want && Object.keys((c && c.props) || {}).find((k) => k.toLowerCase() === want && c.props[k].type === 'boolean')) || null;
};
/* Whether a value of a component's state axis is busy, by the settings' busyStates, in any case or spacing, in any script
   (letters, their marks and digits compared, in compatibility form, NFKC: a full-width name is its letters, and a mark
   that makes another word, a vowel sign or a voicing mark, is kept): the control stays focusable and refuses the action
   (knowledge/code/react.md, *The native element first*). A list, or one name, taken as a list of one; anything else is
   refused by name. A value the library rules (stateValues) is what its ruling says, never what the house's own list calls
   it: only a busyStates the library states makes it busy, and the two together are a gap (unsaidSettings). The markup and unsaidSettings both read it here. */
const wordKey = (v) => String(v).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const statedIn = (t, key) => (t.stated || []).includes(key);
export const busyIn = (c, t = HOUSE) => {
  const b = t.busyStates ?? [];
  if (typeof b !== 'string' && !Array.isArray(b)) throw new Error(`audit-settings variants.busyStates is ${JSON.stringify(b)}: give a list of state names`);
  const said = new Set((typeof b === 'string' ? [b] : b).map(wordKey).filter(Boolean)), ruled = statedIn(t, 'busyStates') ? {} : PROJECTS.ruledStates(c, t);
  return (v) => { const k = wordKey(v); return !!k && said.has(k) && !Object.prototype.hasOwnProperty.call(ruled, kebab(v)); };
};
// what a component placing another says of it: its place and size, nothing of its look
const PLACED = /^(flex|align-self|justify-self|grid-row|grid-column|order|(min-|max-)?(inline|block)-size|position(-anchor)?|inset.*|aspect-ratio|translate|rotate|scale|opacity|z-index|margin.*|--figma-scale)$/;
// the fields css.mjs names a gap at that PLACED's insets are written from
const PLACE_FIELD = new Set(['constraints', 'absolute', 'absolute.x', 'absolute.y', 'absolute.end', 'absolute.bottom', 'width', 'height', 'cell.row', 'cell.column']);
// (the field a gap is on: `layout.grid.rowSizes` is the layout's)
const gapField = (g) => g.at.split('.')[0];
/* What CSS cannot say of the fields a layer changes over its component's own (`changed`), from its declarations `d`: each
   unread line but the gaps, said apart, and what the component's own sheet (`theirs`, its declarations) says already. */
const limitsOf = (d, theirs, changed) => {
  const apart = new Set([...((d.unstated || {}).gaps || []).map((g) => `${g.at} (${g.why})`), ...theirs.unread]);
  return d.unread.filter((u) => !apart.has(u) && changed(u.split(/[. ]/)[0]));
};

/* How the stylesheet names things: the component, its parts and its props, from the project's naming. */
// a custom element's prefix: lower case, ending in the hyphen its name needs (ds-, my-ds-)
/* What every sheet here assumes and none says: Figma's box is the border box, and a pressable component is a bare frame
   (its root draws no fill, padding, border or face of its own) around what the contract paints, where the browser gives a
   <button> all of them, and a text field its border, padding and background. Layered below the components' sheets, so any value a contract states wins, and above the tokens (code-standard rule 4's order), so a mode a pointer state re-declares in a component's sheet wins over the token build's (pointerModesOf). A project includes it
   once, before the sheets (the toolkit's own rendering of a library does: site.mjs).
   What the hooks rest on (report f0002698): a hook a placer empties, `var(<hook>,)`, substitutes nothing, so the property
   is invalid at computed-value time and computes as `unset` (https://www.w3.org/TR/css-variables-1/#invalid-at-computed-value-time):
   the base layer below is passed over, not gone back to. That draws as this layer does only where each value here is the
   property's initial value, or `inherit` on an inherited one: padding 0, border 0, background none, margin 0, appearance
   none (https://www.w3.org/TR/css-ui-4/#appearance-switching), font and color inherit. Not so for `box-sizing:
   border-box` (initial content-box, https://www.w3.org/TR/css-sizing-3/#box-sizing) and `cursor: pointer` (inherited:
   unset takes the parent's); the sheets write no cursor, and box-sizing only on a mark keeping room about its glyph
   (markRoom), so a placer emptying that one hook draws the mark's box content-box, not border-box. A hook's `revert-layer`
   fallback does go back to this layer (https://www.w3.org/TR/css-cascade-5/#revert-layer), so what is set here stands
   there. A value added here that is neither initial nor inherited is checked against what the sheets hook.
   The reduced-motion block is the knowledge base's own (code/accessibility.md, *The base block*), the one place a
   transition or an animation a contract states takes its reduced form: `!important`, as in an earlier layer that alone
   stands over the sheets' (CSS Cascade 5 §6.4.4, https://drafts.csswg.org/css-cascade-5/#cascade-layering). */
export const BASE = `@layer tokens, base, components;
@layer base {
  *, *::before, *::after { box-sizing: border-box; }
  button { appearance: none; padding: 0; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }
  input:not([type=checkbox], [type=radio]), textarea { appearance: none; margin: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; }
  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
  }
}
`;

// the elements the base above takes the browser's own face from
const IN_BASE = new Set([...BASE.matchAll(/^ {2}([a-z].*) \{/gm)].flatMap(([, sel]) => [...sel.matchAll(/(?:^|, )([a-z]+)/g)].map((m) => m[1])));
// what BASE takes back of a text control: the face a browser gives every form control, its font and colours among them, which
// the standard's sheet leaves to the browser, so html-rendering.json has none for the ones BASE does not name (a <select>)
const CONTROL_FACE = [...(/^ {2}input[^{]*\{([^}]*)\}/m.exec(BASE) || [])[1].matchAll(/([a-z-]+):/g)].map((m) => m[1]);
const ELEMENTS = new Set(Object.keys(htmlContent().elements).filter((el) => /^[a-z][a-z0-9]*$/.test(el)));
/* What the browser gives the element a component is drawn in and its contract does not say (HTML Standard, Rendering,
   https://html.spec.whatwg.org/multipage/rendering.html, read into html-rendering.json): a link's colour and underline, a
   list's margin and padding, a fieldset's border. Each is taken back in the component's own sheet, in the base layer, on
   its element alone, so a link or a heading in the project's prose keeps its look; `unset` is the property's initial value,
   or its parent's where it inherits, which is what BASE's rule on a value there asks. Left as the browser has them: the
   display (the sheet writes it), box-sizing (BASE does), the direction and the list counter (what the text means, not how
   it looks), a link's pointer, as BASE gives a button; and where the browser places the element itself, a dialog, its place
   and size. */
const OF_THE_ELEMENT = /^(display|display-outside|box-sizing|unicode-bidi|counter-reset|cursor)$/;
export function browserLook(el) {
  if (!el || IN_BASE.has(el) || boundRoleOf(el)) return [];
  const own = (Object.prototype.hasOwnProperty.call(RENDERING.elements, el) && RENDERING.elements[el]) || [], places = own.includes('position');
  // (first, so a longhand of the element's own after it stands beside its shorthand)
  const face = own.includes('appearance') ? CONTROL_FACE.filter((p) => !own.includes(p)) : [];
  return [...face, ...own.filter((p) => !OF_THE_ELEMENT.test(p) && !(places && (PLACED.test(p) || p === 'width' || p === 'height')))];
}

export const PREFIX = /^[a-z][a-z0-9]*(-[a-z0-9]+)*-$/;
// words from the design said in a comment: one line, and never the comment's end, so nothing after it is code
/* The properties a sheet writes that are outside Baseline widely available, each written behind @supports of its own
   value (code-standard rule 68): hanging-punctuation is Safari's alone (MDN browser-compat-data, 2026-12). from-code
   reads it back from the rule's condition where the browser lacks it (textTypeOf). backdrop-filter is Baseline newly
   available since 2024-09-16 (web-features `backdrop-filter`), not yet widely. */
const UNDER_TEST = new Set(['hanging-punctuation', 'backdrop-filter']);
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
let writing = null, colourToken = null;
// (a colour the design names currentColor is CSS's own keyword, the colour the box inherits, never a custom property;
// save where the library holds a variable of that very name (the settings' currentColorToken), which is what it binds)
const tokenAt = (name, cols) => (/^currentcolor$/i.test(String(name)) && name !== colourToken ? 'currentColor' : `var(${writing ? writing(name, cols) : cssName('', name)})`);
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
  at: (cols) => (cols && writing ? { ...tokenNames, token: (name) => tokenAt(name, cols) } : tokenNames),
};
/* The names for a sheet written under settings `t`: tokenNames, with the token names the build gives below 0 in some mode
   (the settings' belowZero), so css.mjs says a gap bound to one by pull-backs, by its value, never its name (rules.mjs
   belowZero), and each colour token's least alpha (tokenAlpha). `t` a contract's library's settings; a placed component's are its own library's (placedSettings). */
export const namesFor = (t) => (t && (t.belowZero || t.booleanModes || t.tokenAlpha || t.booleansLeftOut) ? { ...tokenNames, ...(t.belowZero && { belowZero: t.belowZero }), ...(t.tokenAlpha && { tokenAlpha: t.tokenAlpha }), ...(t.booleanModes && { visibility: (name) => visibilityProperty(t, name) }), ...(t.booleansLeftOut && { visibilityLost: (name) => visibilityLost(t, name) }) } : tokenNames);
/* The custom property a part's display is read through where a boolean variable shows or hides it per mode (settings
   `booleanModes`, tokens/modes.cjs): the variable's own name with `--display`, which no token's name can be (the build
   joins slugged segments by one hyphen, shared/slug.mjs SEP collapsing every run of separators). Undefined where no mode axis the sheet can set holds it. */
export const visibilityName = (name) => `${cssName('', name)}--display`;
export const visibilityProperty = (t, name) => (t && t.booleanModes && Object.prototype.hasOwnProperty.call(t.booleanModes, name) ? visibilityName(name) : undefined);
/* Why the value of a boolean variable is not known (settings `booleansLeftOut`, `not-known: <why>`), or undefined. */
const visibilityLost = (t, name) => { const why = Object.hasOwn(t.booleansLeftOut, name) ? /^not-known: (.*)$/s.exec(t.booleansLeftOut[name]) : null; return why ? `the snapshot does not hold the value of ${why[1]}` : undefined; };
const MODES = createRequire(import.meta.url)('../tokens/modes.cjs');
/* Each boolean variable a part of `c` shows or hides by that the sheet declares, in name order. */
function booleansIn(c, t) {
  const names = new Set(), take = (v) => { if (typeof v === 'string' && visibilityProperty(t, v)) names.add(v); };
  // (a part a variant sets it on by its kind wherever it is drawn, the base or a variant's add: a placed one writes none)
  const kindOf = (id) => ((c.anatomy || {})[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean) || {}).kind;
  for (const e of Object.values(c.anatomy || {})) if (e && e.kind !== 'instance') take(e.visible);
  for (const v of c.variants || []) {
    for (const [k, x] of Object.entries(v.set || {})) if (/\.visible$/.test(k) && kindOf(k.slice(0, -'.visible'.length)) !== 'instance') take(x);
    for (const e of Object.values(v.add || {})) if (e && e.kind !== 'instance') take(e.visible);
  }
  return [...names].sort();
}
/* The declarations a sheet makes for each boolean variable a part of `c` shows or hides by (`visible`, on a part or set by a
   variant): [selector, property, value], the base mode on :root and every mode under its attribute (tokens/modes.cjs
   attribute), as the token build writes a mode's tokens; `none` where the variable is false, `initial` where true. */
export function booleanDecls(c, t) {
  const out = [];
  for (const name of booleansIn(c, t)) {
    const { key, base, modes } = t.booleanModes[name], p = visibilityProperty(t, name), at = (on) => (on ? 'initial' : 'none');
    if (base in modes) out.push([':root', p, at(modes[base])]);
    for (const [m, on] of Object.entries(modes)) out.push([`[${MODES.attribute(key)}="${m}"]`, p, at(on)]);
  }
  return out;
}
/* Every collection a component's layers record each bound name from: its anatomy's, and its variants' (a change, or a
   layer one adds), name → Set. */
export function collectionsIn(c) {
  const all = new Map(), take = (cols) => { for (const [k, v] of Object.entries(cols || {})) for (const x of [].concat(v)) all.set(k, (all.get(k) || new Set()).add(x)); };
  for (const e of Object.values((c && c.anatomy) || {})) take(e && e.collections);
  for (const v of (c && c.variants) || []) {
    for (const [k, x] of Object.entries(v.set || {})) if (/\.collections$/.test(k)) take(x);
    for (const e of Object.values(v.add || {})) take(e && e.collections);
  }
  return all;
}
/* `fn` run with the token names of component `c` under `settings` (its `prefixedTokens`, the token build's names
   written with their collection, and `collectionSlugs`, the collections it numbered: projects.cjs librarySettingsFor),
   and what it could not name: { out, missing }, each
   missing token with why. A missing one is written by its bare name, which the build does not write, so the value is
   invalid and the run says so; never a guessed collection. Synchronous, so one component's names never reach
   another's. */
export function withTokenNames(c, settings, fn) {
  const kept = new Set((settings && settings.prefixedTokens) || []), missing = new Map();
  const was = writing, wasColour = colourToken;
  if (settings) colourToken = settings.currentColorToken || null;
  if (!kept.size) try { return { out: fn(), missing }; } finally { colourToken = wasColour; }
  const slugs = (settings && settings.collectionSlugs) || null;
  // (a layer's own record first; where a value is written with no layer to hand, the one collection the component binds
  // the name from anywhere, and two are said as two, never one picked)
  const all = collectionsIn(c);
  const anywhere = (name) => { const s = all.get(name); return !s ? undefined : s.size === 1 ? [...s][0] : [...s].sort(); };
  writing = (name, cols) => {
    const r = tokenProperty(name, cols && cols[name] !== undefined ? cols[name] : anywhere(name), kept, slugs);
    if (r.missing) { missing.set(name, r.missing); return cssName('', name); }
    return r.css;
  };
  try { return { out: fn(), missing }; } finally { writing = was; colourToken = wasColour; }
}
/* What a component's sheet says of the tokens it could not name, and the fix. */
export const missingSaid = (component, missing) => [...missing].map(([name, why]) => `${component} binds ${name}, which the token build writes per collection, and its stored spec says ${why === 'no collection recorded' ? 'no collection' : why}: take the snapshot again (plugin 0.96.0 on)`);
/* The layers sheetAndGaps took for a placed component's part by their place, as lines the same two say. */
export const placedSaid = (component, { assisted }) => [...(assisted['by-place'] ? [`${component}: taken for a placed component's part by its place, no part there having its name and several it could be: ${assisted['by-place'].join(', ')}`] : []),
  ...(assisted['by-place-past'] ? [`${component}: more ways of drawing what is inside than are looked at, so a pick only more than ${THREE} props off their default make together is not said: ${assisted['by-place-past'].join(', ')}`] : [])];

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
const elementSaid = (c) => { const said = settingsOfContract(c).elements; return (said && Object.prototype.hasOwnProperty.call(said, c.component) && said[c.component]) || null; };
const PROJECTS = createRequire(import.meta.url)('../snapshot/projects.cjs');
/* A component's library settings, as its loader recorded them (projects.cjs contractSettings): the house's, said, for a
   contract handed in with none. */
export const settingsOfContract = (c) => PROJECTS.contractSettings(c);
/* One of those settings for this component (projects.cjs forComponent): its entry where the library states the setting
   by component name, else the library-wide value. */
export const settingFor = (c, key, byName) => PROJECTS.forComponent(settingsOfContract(c)[key], c.component, byName);
/* The prop a library convention names (`given`, a Figma prop name or its key, from the settings): its key, or null.
   Unsaid, none: a prop is never taken by its name (the person's rule, 2026-12-11: no guess); `re`, the name the house
   would have read, is what unsaidOf asks to name the setting that decides it. */
function conventionProp(c, given, re, setting, keep = () => true) {
  const keys = Object.keys(c.props || {}).filter((k) => keep(c.props[k]));
  // (by its Figma name or its key exactly: a spelling camel-cased into another key is none, no-guess review)
  if (given) { const hit = keys.filter((k) => k === given || c.props[k].figma === given); return hit.length === 1 ? hit[0] : null; }
  return null;
}
// (the prop a setting would decide, unsaid: what unsaidOf names, never what is drawn)
const namedLike = (c, re, keep = () => true) => Object.keys(c.props || {}).find((k) => keep(c.props[k]) && (re.test(k) || re.test(String(c.props[k].figma || '')))) || null;
/* A component's text entry (audit-settings variants.textEntry): `{ placeholder, value }` for the library, or by
   component name `{ "Search input": { placeholder, value }, "Select input": null }` (null, none; a map's entries are
   objects or null, the library's own form strings); undefined where nothing states it. A map is one keyed by anything
   but `placeholder` and `value`: the library's own form may leave either null (review 2026-12-15). */
const textEntryOf = (c) => settingFor(c, 'textEntry', (v) => Object.keys(v).some((k) => k !== 'placeholder' && k !== 'value'));
/* A text entry's two props (unsaid, none: unsaidOf names the setting): { ph, val }, each a key or null. */
export function entryProps(c) {
  const t = textEntryOf(c) || {}, filled = (p) => (p.sets || []).length > 0;
  return { ph: conventionProp(c, t.placeholder, /^placeholder$/i, 'variants.textEntry', filled), val: conventionProp(c, t.value, /^value$/i, 'variants.textEntry', filled) };
}
const ENTRY = new WeakMap();
/* The texts a <select> (one closed over its choice: a combobox by HTML-AAM, never a list drawn open, whose page asks another role) its kind's row states shows its choice in: { value, placeholder, flag, on }, each layer and prop as
   entryOf finds them, the one text its value prop sets where the design draws no placeholder; or null, where it is no
   select or no setting names that text (audit-settings variants.textEntry). */
const isSelect = (c) => { const row = kindRow(c.component, settingsOfContract(c).componentKinds), { root } = row && row.kind ? kindAsks(c).parts : {}; return !!root && root.element.value === 'select' && root.role.value === implicitRole('select', rolesOf()); };
export function choiceOf(c) {
  if (!isSelect(c)) return null;
  const { ph, val } = entryProps(c), sets = val ? c.props[val].sets : [];
  return entryTexts(c) || (!ph && sets.length === 1 ? { value: sets[0], placeholder: null, flag: null } : null);
}
export const entryOf = (c) => (isSelect(c) ? null : entryTexts(c));
function entryTexts(c) {
  const t = settingsOfContract(c);
  if (ENTRY.has(c) && ENTRY.get(c).t === t) return ENTRY.get(c).e;
  const { ph, val } = entryProps(c);
  // (each the one text its prop sets; a prop setting several names no one text: no entry, never the first; no-guess row 81)
  const one = (k) => (k && c.props[k].sets.length === 1 ? c.props[k].sets[0] : null);
  const placeholder = one(ph), value = one(val);
  const parentOf = (id) => (c.anatomy[id] || findAdded(c, id) || {}).parent;
  // (the one variant that swaps the value in for the placeholder, by one prop; two such, none taken: no-guess review)
  const flags = value ? (c.variants || []).filter((v) => v.add && v.add[value] && Object.keys(v.when || {}).length === 1 && (v.remove || []).includes(placeholder)) : [], flag = flags.length === 1 ? flags[0] : null;
  const flagKey = flag && Object.keys(flag.when)[0];
  const element = elementSaid(c);
  const e = placeholder && value && parentOf(placeholder) === parentOf(value) && flagKey && c.props[flagKey].type === 'boolean'
    ? { placeholder, value, box: parentOf(value), flag: flagKey, on: flag.when[flagKey], input: `${parentOf(value)}/input`, ...(ENTRY_ELEMENTS.has(element) ? { element } : {}) } : null;
  ENTRY.set(c, { t, e });
  return e;
}

/* The sample a text entry's value holds: the value prop's default, else the words the design draws in the value text
   (the variant that adds it). Neither said, refused, never words taken for it (no-guess row 91: it was `Value`). One
   owner for the oracle, the parity mapping and the reading. */
export const entrySample = (c, entry = entryOf(c)) => {
  const said = (c.props[Object.keys(c.props).find((k) => (c.props[k].sets || []).includes(entry.value))] || {}).default;
  if (typeof said === 'string' && said !== '') return said;
  // (the one set of words every form draws there; forms drawing different words, none taken: no-guess review)
  const words = [...new Set([(c.anatomy || {})[entry.value], ...(c.variants || []).map((v) => (v.add || {})[entry.value])].map((e) => e && e.content).filter((w) => typeof w === 'string' && w !== '' && !/^\{.*\}$/.test(w)))];
  if (words.length === 1) return words[0];
  throw new Error(`${c.component}: its value text holds no words the design states and its prop no default, so no sample of a value can be shown`);
};

/* The part a numbered copy repeats: `item_2` beside `item`, the same component in the same box, drawn alike (its
   values, words and place in the box aside) and changed by no variant, so one rule says both. One that differs (a
   day drawn disabled, a button of another hierarchy) stays a part of its own. */
const SAME = (e) => JSON.stringify({ ...e, order: undefined, name: undefined, with: undefined, withKeys: undefined, inner: undefined, content: undefined, text: undefined, swappedBy: undefined, figma: undefined });
/* A part as one variant layer draws it: its entry (`base`), what the layer adds for it, and the fields the layer sets on it. */
function partAtVariant(v, id, base) {
  const e = { ...(base || {}), ...((v.add || {})[id] || {}) };
  for (const [k, x] of Object.entries(v.set || {})) if (k.startsWith(`${id}.`) && !k.slice(id.length + 1).includes('.')) e[k.slice(id.length + 1)] = x;
  return e;
}
// (one answer per contract and part, as the module's other readings of a whole contract keep theirs: drawn asks it of
// every part at every combination)
const COPY_OF = new WeakMap();
export function copyOf(c, id) {
  const memo = COPY_OF.get(c) || new Map(); COPY_OF.set(c, memo);
  if (!memo.has(id)) memo.set(id, copyOfNow(c, id));
  return memo.get(id);
}
function copyOfNow(c, id) {
  const a = c.anatomy, m = /^(.*)_\d+$/.exec(id);
  const first = m && a[m[1]], e = a[id];
  if (!first || !e || first.kind !== 'instance' || e.kind !== 'instance' || first.parent !== e.parent || first.component !== e.component || SAME(first) !== SAME(e)) return null;
  // (in a box a variant reorders, each child says its place, and a copy says the first's: where another child stands
  // between the two, at the defaults or in a variant, the copy is a part of its own there, or it would be drawn beside
  // the first; copies side by side keep the one rule, tied at one place in the order they are written)
  const lo = Math.min(first.order ?? 0, e.order ?? 0), hi = Math.max(first.order ?? 0, e.order ?? 0);
  // (a part out of the flow between the two, at the defaults or in a variant: the copy may paint over it where the first
  // paints under, so each says its own place by z-index where the box is restacked; a part of its own, never the first's rule)
  // (each part as the layer draws it, a variant's sets on it too: partAtVariant, as restacked reads it)
  const outBetween = (x) => x && x.parent === e.parent && (leavesFlow(x.position) || x.absolute) && typeof x.order === 'number' && x.order > lo && x.order < hi;
  const ids = (v) => new Set([...Object.keys(a), ...Object.keys(v.add || {}), ...Object.keys(v.set || {}).map((k) => k.slice(0, k.lastIndexOf('.')))]);
  if ([{}, ...(c.variants || [])].some((v) => [...ids(v)].some((k) => outBetween(partAtVariant(v, k, a[k] || findAdded(c, k)))))) return null;
  if (reordered(c).has(e.parent)) {
    const family = new RegExp(`^${m[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(_\\d+)?$`);
    const between = (k, o, parent) => parent === e.parent && !family.test(k) && typeof o === 'number' && o > lo && o < hi;
    if (Object.entries(a).some(([k, x]) => between(k, x.order, x.parent))) return null;
    for (const v of c.variants || []) {
      if (Object.entries(v.add || {}).some(([k, x]) => between(k, x.order, x.parent))) return null;
      if (Object.entries(v.set || {}).some(([k, o]) => k.endsWith('.order') && between(k.slice(0, -'.order'.length), o, (a[k.slice(0, -'.order'.length)] || findAdded(c, k.slice(0, -'.order'.length)) || {}).parent))) return null;
    }
  }
  const touched = (k) => (c.variants || []).some((v) => (v.remove || []).includes(k) || k in (v.add || {}) || Object.keys(v.set || {}).some((x) => x.startsWith(`${k}.`)));
  return touched(id) || touched(m[1]) ? null : m[1];
}

/* Whether a prop's value is a pointer state (a hover, a press): an interaction prop's value its `pointer` list names. The
   one test every reader of pointer states asks (to-markup's pointerWords too). */
export const pointerAt = (c, k, v) => ((c.props || {})[k] || {}).role === 'interaction' && (((c.props || {})[k] || {}).pointer || []).includes(v);

/* The step each of partsOf's adds and removes was made at, its variant's place in the order expand applies them (a when, held aside so the contract's own
   when is never written on): to-markup's conditionOf reads a put-back as an add after the removal it covers, never one
   before it. A when stepped twice keeps its first, as one variant's when is one step. */
export const stepOf = new WeakMap();
const stepAt = (w, vi) => { if (!stepOf.has(w)) stepOf.set(w, vi); return w; };

/* Each part, base and added, with its parent and the conditions it is drawn under: the variants that add it and those
   that take it away, a pointer state's left to the stylesheet. A part only a pointer state draws is a gap; a focus ring
   drawn as a layer of its own is the ringed element's outline; a part inside a placed component is that component's;
   one inside a slot is its sample, drawn while the caller passes nothing (`slotted`).
   Built once per contract and settings, as the memos below it are (a contract is never changed once read, and no
   caller changes the parts it is handed): to-markup asked for it once per part and per ancestor (unexposed,
   overrideHost), each build running drawLayers at every combination, and a read of 40 components ran for half an hour. */
const PARTS = new WeakMap();
export function partsOf(c, t = HOUSE) {
  const memo = PARTS.get(c) || new Map(); PARTS.set(c, memo);
  if (memo.has(t)) return memo.get(t);
  const props = c.props || {};
  const pointer = (k, v) => pointerAt(c, k, v);
  const parts = new Map();
  const swapsIn = (w, id) => { const k = (/^\{(.+)\}$/.exec(w) || [])[1]; return !!k && (props[k] || {}).type === 'string' && (props[k].sets || []).includes(id); };
  for (const [id, e] of Object.entries(c.anatomy || {})) parts.set(id, { id, e, base: true, adds: [], removes: [], pointerOnly: false, rings: [], words: [] });
  // (a part pruned as it lands, held until every variant is seen: one a later variant of its own adds there is back)
  const landed = new Map(), addedAt = new Map();
  // (the combinations, each a when, at which the part variant vi adds is not drawn just after it: expand's drawLayers
  // over the layers up to vi in expand's order, those that touch a box above the part only, at every combination of the
  // props they name; joined where every value of a prop agrees. A text prop counts the values its layers name and one
  // other, and where only that other is pruned the prune is left out, as no when says it)
  const vs = c.variants || [], order = [...vs.filter((x) => !x.combination), ...stacked(vs.filter((x) => x.combination))];
  const parentsOf = (id) => [c.anatomy || {}, ...vs.map((x) => x.add || {})].map((a) => (a[id] || {}).parent).filter(Boolean);
  const landedAt = (vi, id) => {
    const v = order[vi], chain = new Set(), todo = parentsOf(id);
    while (todo.length) { const x = todo.pop(); if (!chain.has(x)) { chain.add(x); todo.push(...parentsOf(x)); } }
    const prefix = order.slice(0, vi + 1).filter((x) => x === v || (x.remove || []).some((k) => chain.has(k)) || Object.keys(x.add || {}).some((k) => chain.has(k)));
    if (!prefix.some((x) => x !== v) && [...chain].every((k) => (c.anatomy || {})[k] && !(v.remove || []).some((r) => r === k))) return [];
    const OTHER = Symbol('other'), named = new Map();
    for (const x of prefix) for (const [k, val] of Object.entries(x.when || {})) (named.get(k) || named.set(k, new Set()).get(k)).add(val);
    const values = (k) => ((props[k] || {}).type === 'boolean' ? [true, false] : (props[k] || {}).type === 'enum' ? props[k].values : [...named.get(k), OTHER]);
    const keys = [...named.keys()].filter((k) => !(k in (v.when || {})));
    // (each when's props in the order the layers first name them, as the prune is said)
    let cubes = [{}];
    for (const k of named.keys()) cubes = cubes.flatMap((w) => (k in (v.when || {}) ? [{ ...w, [k]: v.when[k] }] : values(k).map((x) => ({ ...w, [k]: x }))));
    const base = variantDefaults(c);
    const all = cubes, key = (w) => JSON.stringify([...named.keys()].map((k) => w[k]));
    const pruned = new Set(all.filter((w) => {
      const full = { ...base, ...w }, holds = (x) => Object.entries(x.when || {}).every(([k, val]) => full[k] === val);
      return !drawLayers(c, prefix.filter((x) => !x.combination && holds(x)), prefix.filter((x) => x.combination && holds(x)))[id];
    }).map(key));
    // (each pruned combination widened a prop at a time while every combination it then covers is pruned too, and one
    // another covers dropped: the fewest props each prune can be said by)
    const covers = (w) => all.filter((x) => Object.entries(w).every(([k, val]) => x[k] === val));
    const out = [];
    for (const w of all.filter((x) => pruned.has(key(x)))) {
      if (out.some((o) => Object.entries(o).every(([k, val]) => w[k] === val))) continue;
      let wide = w;
      for (const k of keys) { const { [k]: _, ...rest } = wide; if (covers(rest).every((x) => pruned.has(key(x)))) wide = rest; }
      out.push(wide);
    }
    cubes = out.filter((w, i) => !out.some((o, j) => j !== i && Object.keys(o).length < Object.keys(w).length && Object.entries(o).every(([k, val]) => w[k] === val)));
    return cubes.filter((w) => !Object.values(w).includes(OTHER));
  };
  // (in expand's order, never the list's: of two combinations, the one naming fewer props is applied first wherever it stands)
  for (const [vi, v] of order.entries()) {
    const when = v.when || {};
    const byPointer = Object.entries(when).some(([k, x]) => pointer(k, x));
    if (!byPointer) for (const id of Object.keys(v.add || {})) (addedAt.get(id) || addedAt.set(id, []).get(id)).push([when, vi]);
    for (const [id, e] of Object.entries(v.add || {})) {
      if (!parts.has(id)) parts.set(id, { id, e, base: false, adds: [], removes: [], pointerOnly: true, rings: [], words: [] });
      // (a pointer state's add drawn as a ring is the ringed element's outline there, never an element the markup holds)
      if (byPointer) { const ring = !!ringOf(c, when, id, e, { ...c.anatomy, ...v.add }, t); parts.get(id).rings.push(ring); if (!ring) parts.get(id).pointerAdds = [...(parts.get(id).pointerAdds || []), when]; if (!ring && typeof e.content === 'string') (parts.get(id).pointerSays ||= []).push([when, e.content]); continue; }
      parts.get(id).pointerOnly = false;
      parts.get(id).adds.push(stepAt(when, vi));
      const at = parts.get(id);
      // (words of its own, or another string prop that sets this text put in its place, as a set does below: a value
      // where the placeholder was, a field's inline style when filled)
      if (at.base && typeof e.content === 'string' && (!/^\{.*\}$/.test(e.content) || swapsIn(e.content, id)) && (e.content !== at.e.content || at.words.length)) at.words.push([when, e.content]);
      // (a part only variants draw: each one's words, set out below)
      if (!at.base && typeof e.content === 'string') (at.texts = at.texts || []).push([when, e.content]);
    }
    // (and a part a variant adds lands in a box that combination may not draw at that step: pruned there as it lands, as
    // expand prunes after each layer, never revived by a later layer putting the box back alone. Where, expand's own
    // drawLayers says, run over the layers up to this one at each combination of the props they name: landedAt)
    if (!byPointer) for (const id of Object.keys(v.add || {})) for (const r of landedAt(vi, id)) (landed.get(id) || landed.set(id, []).get(id)).push([r, vi, false]);
    // (a part removed takes its parts with it, as expand applies a removal (layers.mjs): one met so far under a removed
    // part, and not put back by this same variant, is gone there too, so a later variant that puts back only the box (a
    // field's trigger at inline and open) does not bring back what it left out (the focus border open added))
    const gone = new Set(v.remove || []);
    const under = (id) => { for (let up = ((parts.get(id) || {}).e || {}).parent; up; up = ((parts.get(up) || {}).e || {}).parent) if (gone.has(up)) return true; return false; };
    const swept = gone.size ? [...parts.keys()].filter((id) => !gone.has(id) && !(v.add || {})[id] && under(id)) : [];
    // (one swept with its box comes back only where a later add of its own draws it, as one pruned as it lands: held there,
    // but for an add narrower than the sweep, which to-markup's conditionOf already reads as a put-back over it)
    for (const id of [...(v.remove || []), ...swept]) if (parts.has(id)) { if (byPointer) parts.get(id).pointerGone = true; else if (gone.has(id)) parts.get(id).removes.push(stepAt(when, vi)); else (landed.get(id) || landed.set(id, []).get(id)).push([when, vi, true]); }
    // words a pointer state sets on a base text (a field's "Search" at focus): marked, for textOf's gap
    // (and each one's words, by the state that draws them: pointerWordsOf)
    if (byPointer) for (const [k, w] of Object.entries(v.set || {})) { const m = /^(.+)\.content$/.exec(k); if (m && parts.has(m[1])) { parts.get(m[1]).pointerWords = true; if (typeof w === 'string') (parts.get(m[1]).pointerSays ||= []).push([when, w]); } }
    // words a variant sets on a text (a label's * that reads Optional where it is not required; a read-only label that
    // says its own words until filled, where only variants draw it)
    if (!byPointer) for (const [k, w] of Object.entries(v.set || {})) {
      const m = /^(.+)\.content$/.exec(k), at = m && parts.get(m[1]);
      // (or another string prop that sets this text, put in its place: a value text where a placeholder was)
      const swap = typeof w === 'string' && (/^\{(.+)\}$/.exec(w) || [])[1], swaps = swap && ((c.props || {})[swap] || {}).type === 'string' && ((c.props[swap].sets || []).includes(m && m[1]));
      if (at && typeof w === 'string' && (swaps || !/^\{.*\}$/.test(w)) && (w !== at.e.content || at.words.length)) at.words.push([when, w]);
    }
  }
  // (pruned exactly where no later add of its own covers it: each such add taken out of the prune, the rest said by the
  // values of the props it names that it does not hold; where one of those is a prop whose values are not listed (a
  // text), the prune stays whole and where both hold is an add of its own, which puts it back there: to-markup's backs)
  const valuesOf = (k) => ((props[k] || {}).type === 'boolean' ? [true, false] : (props[k] || {}).type === 'enum' ? props[k].values : null);
  const minus = (r, a, backs, ai) => {
    if (Object.entries(a).some(([k, x]) => k in r && r[k] !== x)) return [r];
    const free = Object.keys(a).filter((k) => !(k in r));
    if (free.some((k) => !valuesOf(k))) { backs.push(stepAt({ ...r, ...a }, ai)); return [r]; }
    const out = []; let held = r;
    for (const k of free) { for (const x of valuesOf(k)) if (x !== a[k]) out.push({ ...held, [k]: x }); held = { ...held, [k]: a[k] }; }
    return out;
  };
  const narrowerThan = (a, r) => Object.keys(a).length > Object.keys(r).length && Object.entries(r).every(([k, x]) => a[k] === x);
  for (const [id, list] of landed) for (const [r, vi, swept] of list) {
    let left = [r]; const backs = [];
    for (const [a, ai] of addedAt.get(id) || []) if (ai > vi && !(swept && narrowerThan(a, r))) left = left.flatMap((x) => minus(x, a, backs, ai));
    // (a prune as it lands comes after its own variant's add, half a step on; a sweep, its variant's removal, before it)
    parts.get(id).removes.push(...left.map((x) => stepAt(x === r ? { ...x } : x, swept ? vi : vi + 0.5))); parts.get(id).adds.push(...backs);
  }
  for (const part of parts.values()) {
    // a part only variants draw, each with its own words (a message at error says the error text, at warning the warning
    // text): in an order no listing changes, the broader variant first and a narrower one over it, so its words are
    // the first's and each other's where it draws them, a prop's that sets this text or words of its own
    if (part.texts && part.texts.length > 1) {
      // (each when said with its props sorted, so the order they are written in changes nothing)
      const said = (w) => JSON.stringify(Object.keys(w).sort().map((k) => [k, w[k]]));
      const ts = [...part.texts].sort(([a], [b]) => Object.keys(a).length - Object.keys(b).length || (said(a) < said(b) ? -1 : said(a) > said(b) ? 1 : 0));
      part.e = { ...part.e, content: ts[0][1] };
      for (const [when, w] of ts.slice(1)) if ((!/^\{.*\}$/.test(w) || swapsIn(w, part.id)) && (w !== part.e.content || part.words.length)) part.words.push([when, w]);
    }
    delete part.texts;
    // a ring where to-code makes it the ringed element's outline at every focus that draws it (to-code's ringOf, the one rule)
    part.ring = !part.base && part.pointerOnly && part.rings.length > 0 && part.rings.every(Boolean);
    for (let up = part.e.parent; up && up !== 'root'; up = ((parts.get(up) || {}).e || {}).parent) {
      const k = ((parts.get(up) || {}).e || {}).kind;
      if (k === 'instance') part.inside = up;
      if (k === 'slot') part.slotted = up;
    }
    // a part only a pointer state draws, as an element (a header's hover fill, a menu open at focus): held by the markup
    // as one the rest draw too (below), so the sheet shows it under that state's pseudo-class and hides it at rest, and
    // a page forced to that state draws it; `pointerHeld` says no other value draws it. One inside a placed component
    // or a slot is that component's or a caller's, so stays a gap
    // (and only where each state that draws it has a pseudo-class the sheet can show it under: else it stays a gap)
    const showable = (w) => Object.entries(w).some(([k, x]) => pointer(k, x) && pseudoClasses(t)[x]);
    if (part.pointerOnly && !part.ring && part.pointerAdds && part.pointerAdds.every(showable) && !part.inside && !part.slotted) { part.pointerOnly = false; part.pointerHeld = true; }
    // a part the rest of the grid draws that a pointer state also puts in where the rest take it out (a tile's border at
    // hover, a search's clear icon at focus): the markup holds it wherever that state's combination draws it, the
    // pointer value aside, and the sheet hides it where the contract draws none (to-code's pointerShown)
    if (!part.pointerOnly && part.pointerAdds) {
      part.pointerShown = part.pointerAdds.map((w) => Object.fromEntries(Object.entries(w).filter(([k, x]) => !pointer(k, x))));
    }
  }
  memo.set(t, parts);
  return parts;
}

/* The texts whose words a pointer state changes (a search's query typed at focus, a field's "Search" there), each with
   the pointer prop and, by each of its values that does, the words its variants give, the pointer value taken out of
   their when: the markup draws one span of words per such value beside the rest's (data-words), and the sheet shows the
   one the state draws, under its pseudo-class. Only a text of the component's own (outside a placed component or a
   slot, and not an entry's input), whose every such state has a pseudo-class: any other stays to-markup's gap. Tested
   by test-to-markup.mjs. */
const POINTER_WORDS = new WeakMap();
/* Whether a text part is drawn one block per paragraph: rules.mjs splitsParagraphs, but for one whose words a pointer
   state changes (pointerWordsOf: its words in a span per state, which no sheet lays out as the blocks' grid), whose
   spacing is then said unwritten. The one decision to-markup's blocks and this sheet's grid both take. */
export const paragraphed = (c, id, t = HOUSE) => splitsParagraphs(c, id) && !pointerWordsOf(c, t).has(id);
export function pointerWordsOf(c, t = HOUSE) {
  const memo = POINTER_WORDS.get(c) || new Map(); POINTER_WORDS.set(c, memo);
  if (memo.has(t)) return memo.get(t);
  const out = new Map(), ps = pseudoClasses(t), entry = entryOf(c), pointer = (k, v) => pointerAt(c, k, v);
  for (const part of partsOf(c, t).values()) {
    if (!part.pointerSays || part.inside || part.slotted || part.e.kind !== 'text' || (entry && [entry.value, entry.placeholder].includes(part.id))) continue;
    const at = new Map();
    let key = null, ok = true;
    for (const [when, w] of part.pointerSays) {
      const ks = Object.keys(when).filter((k) => pointer(k, when[k]));
      if (ks.length !== 1 || (key && ks[0] !== key) || !ps[when[ks[0]]]) { ok = false; break; }
      key = ks[0];
      const v = when[key];
      (at.get(v) || at.set(v, []).get(v)).push([Object.fromEntries(Object.entries(when).filter(([k]) => k !== key)), w]);
    }
    if (ok && at.size) out.set(part.id, { key, at });
  }
  memo.set(t, out);
  return out;
}

/* A text's colour runs (the walk's fillRanges, derive's colorRanges) as the markup cuts its words: the places its words
   are cut at, 0 first and their length last, where any combination's runs start or end (to-markup draws a span per
   piece, data-run, and the sheet colours each piece with the run it lies in at each combination: drawn, `::run=<i>`).
   Only a text of the component's own whose words are its own literal, the same at every variant, and whose every run
   lies in those words (UTF-16 places, as Figma's and JavaScript's lengths count): a prop's words are the caller's, and
   words a variant or a pointer state changes are other words than the runs were recorded on; nor a text drawn one block
   per paragraph (paragraphed), whose blocks the pieces would cut across. Else null, and to-markup
   says the runs as a gap where any are recorded (runsGap). Tested by test-to-markup.mjs and test-to-code.mjs. */
const RUNS = new WeakMap();
// a text's recorded parts: those that differ in more than their fills (derive's styledTextSegments), else its colour runs
const runsOf = (e) => [e.styledTextSegments, e.colorRanges].find((r) => Array.isArray(r) && r.length > 1) || [];
// what a span takes, each inherited from the text where the part does not differ
const RUN_TEXT = ['typography', ...Object.keys(RUN_OWN).filter((f) => !RUN_OWN[f].block), 'openTypeFeatures', 'color'];
// what only a block of text takes (CSS Text: an inline box has no indent or wrap), so no span in one can hold it
const RUN_BLOCK = Object.keys(RUN_OWN).filter((f) => RUN_OWN[f].block);
export function runCuts(c, id, t = HOUSE) {
  const memo = RUNS.get(c) || new Map(), k = JSON.stringify([id, pseudoClasses(t)]); RUNS.set(c, memo);
  if (memo.has(k)) return memo.get(k);
  const D = variantDefaults(c), each = [expand(c, D), ...(c.variants || []).map((v) => expand(c, { ...D, ...(v.when || {}) }))].map((a) => a[id]).filter(Boolean);
  const words = each.length && each[0].content, cuts = new Set([0]);
  let ok = each.some((e) => runsOf(e).length) && each.every((e) => e.kind === 'text') && typeof words === 'string' && !/^\{.*\}$/.test(words) && each.every((e) => e.content === words)
    && !(c.props && Object.values(c.props).some((p) => p.type === 'string' && (p.sets || []).includes(id))) && !pointerWordsOf(c, t).has(id) && !paragraphed(c, id, t);
  for (const e of ok ? each : []) for (const r of runsOf(e).length ? runsOf(e) : e.colorRanges || []) { if (!(r.start >= 0 && r.end <= words.length && r.start < r.end)) ok = false; cuts.add(r.start); cuts.add(r.end); }
  const out = ok ? [...cuts, words.length].filter((x, i, xs) => xs.indexOf(x) === i).sort((x, y) => x - y) : null;
  memo.set(k, out);
  return out;
}
/* Whether a text's colour runs are recorded somewhere and the markup cannot carry them (runCuts null): to-markup says
   them as a gap, and roundTrip counts them in notCompared on a browser's reading, never a row. */
export function runsUncarried(c, id, t = HOUSE) {
  const D = variantDefaults(c), recorded = [expand(c, D), ...(c.variants || []).map((v) => expand(c, { ...D, ...(v.when || {}) }))].some((a) => a[id] && runsOf(a[id]).length);
  return recorded && !runCuts(c, id, t);
}

/* The placed components (the library's own, `mains`) whose props a pointer state changes (a checkbox's icon given
   Focused at focus, a slider's item Active at hover): a prop the markup passes is an attribute, which no pseudo-class
   sets, so the markup draws one copy of the placed component per such state beside the rest's (`data-pointer`, each
   given the props its state draws), and the sheet shows the one the state drawn here gives, under its pseudo-class,
   and hides the rest (the copies share the part's own rules). Each with the pointer prop and the values of it whose
   variants give it other props than the same combination at rest. Only a part of the component's own (outside a placed
   component or a slot), placed whole (no variant swaps its component), at states that each have a pseudo-class, and
   never one the markup holds for one state alone (partsOf `pointerHeld` at one state: its props are that state's
   already). A placed component's own pointer state (a radio's icon at State Hover) is no copy's: the reader forces its
   pseudo-class beside the holder's (from-code forwardedAt). Tested by test-to-code.mjs. */
/* The display a component's own sheet gives its root at its defaults (`inline-flex` for one that hugs, drawn): what a
   holder shows a copy of it at (pointerWithOf), `revert-layer` where it draws none. */
// (once per component, library and settings, as drawnAt keeps its looks)
/* The settings a placed component `m` is drawn under: its own, where the library's lookup carries them (heldOf's
   `settingsOf`), so its pointer states are named by its own pseudo-classes as its own sheet names them; else `t`. */
export const placedSettings = (m, mains, t) => (m && mains && mains.settingsOf ? mains.settingsOf(m.folder || folderOf(m.component)) ?? t : t);
/* The pseudo-class a placed component `m` draws its pointer value `v` by: its own settings', by folder (`settingsOf`),
   the holder's `t` where none is given. One answer for the sheet, the markup, the reader and the gaps. */
export const placedPseudo = (m, v, settingsOf, t = HOUSE) => pseudoClasses(placedSettings(m, { settingsOf }, t))[v];
const ROOT_DISPLAY = new WeakMap();
function rootDisplay(m, mains, t) {
  if (!m) return 'revert-layer';
  const byLib = ROOT_DISPLAY.get(m) || new WeakMap(); ROOT_DISPLAY.set(m, byLib);
  const memo = byLib.get(mains) || new Map(); byLib.set(mains, memo);
  const k = t === HOUSE ? null : JSON.stringify(t);
  if (!memo.has(k)) memo.set(k, ((drawn(m, variantDefaults(m), mains, t).root || { decls: new Map() }).decls.get('display') || {}).v || 'revert-layer');
  return memo.get(k);
}
/* The pointer value a placed component's own State is at in its props `w` (by Figma's names), with that prop: `{ q, v }`,
   or null where it is at none of its pointer values. */
export function ownPointerOf(m, w) {
  const q = m && Object.values(m.props || {}).find((y) => y.role === 'interaction');
  if (!q || !w || w[q.figma] === undefined) return null;
  const low = (x) => String(x).toLowerCase(), i = (q.figmaValues || []).map(low).indexOf(low(w[q.figma])), v = i >= 0 ? q.values[i] : w[q.figma];
  return (q.pointer || []).includes(v) ? { q, v } : null;
}
/* The placed components (the library's own, `mains`) the design gives a pointer value of their own at this combination
   `when` where nothing forwards one, this component not at a pointer state there (a definition tooltip's item at Hover
   while it is shown, a selected split button's menu button at Press): real hover or focus never lands in them, so this
   sheet draws that value's look over theirs at rest (drawn), under this combination's own condition, and from-code reads
   it back as that value. Each with its part id, the placed contract, its props at that value and at rest, and the
   value's pseudo-class without its colon; one inside another placed component is that one's to draw. Tested by
   test-to-code.mjs. */
export function drawnAsOf(c, when, mains = NO_MAINS, t = HOUSE, a = expand(c, when), pseudoFor = (m, v) => placedPseudo(m, v, mains.settingsOf, t)) {
  const pk = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  if (pk && (c.props[pk].pointer || []).includes(when[pk]) && pseudoClasses(t)[when[pk]]) return [];
  const out = [];
  for (const [id, e] of Object.entries(a)) {
    if (!e || e.kind !== 'instance' || !e.with) continue;
    let up = e.parent;
    while (up && !(a[up] && a[up].kind === 'instance')) up = a[up] && a[up].parent;
    if (up) continue;
    const m = mains(e.component, e.key ?? null), { q, v } = ownPointerOf(m, e.with) || {}, ps = q && pseudoFor(m, v);
    if (!ps) continue;
    out.push({ id, m, w: e.with, rest: { ...e.with, [q.figma]: (q.figmaValues || [])[(q.values || []).indexOf(q.default)] ?? q.default }, pseudo: ps.replace(/^:/, ''), ...(plainOf(m, ps, pseudoFor) && { plain: true }) });
  }
  return out;
}
// (a placed component drawn at one set of props once per library and settings: drawnAsOf's looks, asked at every
// combination that places it so)
const DRAWN_AT = new WeakMap();
function drawnAt(m, w, mains, t) {
  const byLib = DRAWN_AT.get(m) || new WeakMap(); DRAWN_AT.set(m, byLib);
  const memo = byLib.get(mains) || new Map(); byLib.set(mains, memo);
  const k = JSON.stringify([w, t === HOUSE ? null : t]);
  if (!memo.has(k)) memo.set(k, drawn(m, propsAt(m, w), mains, t));
  return memo.get(k);
}
// (what takes focus or a press: this one's own control (a field's input and its box, a placed control its Selected
// layer names), or a placed component that is a control or holds one, a field or a button in it)
const holdsTarget = (c, id, mains) => {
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
/* The layers `inner` records inside a placed instance (by their path in it) that its component has no part for, under a
   part of its own (`match` pairs them, `M` that component as placed): no sheet names one, so the markup draws it there
   with its look (to-markup-insides.mjs), and a state that draws one is a copy's (pointerWithOf). */
export const lackedInside = (inner, match, M) => Object.keys(inner).filter((rel) => {
  if (match[rel]) return false;
  const up = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : null, mk = up ? match[up] : 'root';
  return !!mk && !['instance', 'slot'].includes((M[mk] || {}).kind);
});
// what the sheet's note of such a layer ends in: no part of the component it is in, so no rule, said apart from what CSS cannot say
// a placed layer the markup draws itself, from a prop that swaps it: its component is none the library draws, or a drawing
const markSwapped = (c, id, e, mains) => !!e && e.kind === 'instance' && (!mains(e.component, e.key ?? null) || isDrawing(mains(e.component, e.key ?? null))) && Object.values(c.props || {}).some((q) => q.type === 'instance' && (q.swaps || []).includes(id));
const POINTER_WITH = new WeakMap();
export function pointerWithOf(c, t = HOUSE, mains = NO_MAINS) {
  const memo = POINTER_WITH.get(c) || new Map(); POINTER_WITH.set(c, memo);
  const by = mains.library || mains;
  if (memo.has(t) && memo.get(t).has(by)) return memo.get(t).get(by);
  const out = new Map(), ps = pseudoClasses(t), pointer = (k, v) => pointerAt(c, k, v), dflt = variantDefaults(c), parts = partsOf(c, t);
  const key = (w) => JSON.stringify(w ?? null, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, x[k]])) : x));
  const bad = new Set(), at = new Map(), restyled = new Map();
  // (its props less its own state where the state gives it a pointer value of its own, which is the browser's: from-code
  // forwardedAt)
  const ownPointer = (e) => ((e.kind === 'instance' && ownPointerOf(mains(e.component, e.key ?? null), e.with)) || { q: {} }).q.figma || null;
  const without = (w, k) => (!k || !w ? w : Object.fromEntries(Object.entries(w).filter(([x]) => x !== k)));
  for (const v of c.variants || []) {
    const when = v.when || {}, ks = Object.keys(when).filter((k) => pointer(k, when[k]));
    if (!ks.length) continue;
    // (one inside a placed component, its props an override there, is that component's copy's: the outermost)
    const named = [...Object.keys(v.set || {}).map((k) => (/^(.+)\.with$/.exec(k) || [])[1]).filter(Boolean), ...Object.keys(v.add || {}).filter((id) => v.add[id] && v.add[id].with)];
    // (and one the state draws a layer inside of, or draws it otherwise, that its component has no part for)
    const A = expand(c, { ...dflt, ...when }), R = expand(c, { ...dflt, ...when, ...Object.fromEntries(ks.map((k) => [k, dflt[k]])) });
    const lacks = (a, id) => {
      const m = a[id] && a[id].kind === 'instance' && mains(a[id].component, a[id].key ?? null);
      if (!m) return {};
      const { M } = placedAs(a, id, m, mains), inner = Object.fromEntries(Object.keys(a).filter((k) => k.startsWith(`${id}/`)).map((k) => [k.slice(id.length + 1), a[k]]));
      const at = lackedInside(inner, placedOf(a, id, M), M);
      return Object.fromEntries(Object.keys(inner).filter((k) => at.some((x) => k === x || k.startsWith(`${x}/`))).sort().map((k) => [k, inner[k]]));
    };
    // a layer whose content is another prop's there (an icon button's two layers trade their icons while it is selected):
    // the markup names one prop per element, so the state's prop is a copy's
    const reglyphed = Object.keys(A).filter((id) => [A[id], R[id]].every((e) => e && e.swappedBy && markSwapped(c, id, e, mains)) && A[id].swappedBy !== R[id].swappedBy);
    const hosts = [...new Set([...Object.keys(v.set || {}), ...Object.keys(v.add || {})].map((k) => (parts.get(k.split('.')[0]) || {}).inside).filter(Boolean))];
    const drawnIn = new Set(hosts.filter((id) => A[id] && R[id] && key(lacks(A, id)) !== key(lacks(R, id))));
    const ids = [...new Set([...named.map((id) => (parts.get(id) || {}).inside || id), ...drawnIn, ...reglyphed])];
    for (const id of ids) {
      if (ks.length !== 1 || !ps[when[ks[0]]] || ((at.get(id) || {}).key && at.get(id).key !== ks[0])) { bad.add(id); continue; }
      const here = A[id];
      // (its props and those of each instance inside it, less its own pointer state)
      const props = (a) => [id, ...Object.keys(a).filter((k) => k.startsWith(`${id}/`)).sort()].map((k) => [k, a[k] && (a[k].kind === 'instance' || a[k].foreign) ? (k === id ? without(a[k].with, ownPointer(here)) : a[k].with) : null]);
      if (!here || (!drawnIn.has(id) && !reglyphed.includes(id) && R[id] && key(Object.fromEntries(props(A))) === key(Object.fromEntries(props(R))))) continue;
      const x = at.get(id) || at.set(id, { key: ks[0], at: new Set() }).get(id);
      x.at.add(when[ks[0]]);
    }
  }
  for (const [id, x] of at) {
    const part = parts.get(id), e = part && part.e;
    // (placed whole, or another library's drawn open, layers.mjs openForeign: its props on its frame, to-markup's data-with)
    if (bad.has(id) || !e || !(e.foreign === true || (e.kind === 'instance' && mains(e.component, e.key ?? null)) || markSwapped(c, id, e, mains)) || part.inside || part.slotted || part.ring) continue;
    if (!markSwapped(c, id, e, mains) && swapsOf(c).some((x) => x.id === id)) continue;
    // (held for one state alone: that state's props are its own already, to-markup's heldAt)
    const heldAt = new Set((part.pointerHeld && part.pointerAdds || []).flatMap((w) => Object.entries(w).filter(([k, v]) => pointer(k, v)).map(([k, v]) => `${k}=${v}`)));
    if (part.pointerHeld && heldAt.size === 1) continue;
    // (never a copy of one that is or holds what takes focus or a press, this one's control or a native one inside it: a
    // copy focused would be hidden by the focus it takes, and flipped back, and copies of a field would each submit. It is
    // drawn once and restyled at that state instead, pointerRestyledOf)
    if (holdsTarget(c, id, mains)) { restyled.set(id, x); continue; }
    out.set(id, x);
  }
  (memo.get(t) || memo.set(t, new Map()).get(t)).set(by, out);
  RESTYLED.set(out, restyled);
  return out;
}
/* The placed components pointerWithOf would copy but for what takes focus or a press inside them (a tag's dismiss
   button in a dropdown at focus): drawn once, the sheet re-declares at that state, under its pseudo-class, each
   declaration their own sheet draws otherwise at the props the state gives than at the rest's (drawnAt, the two
   diffed), and states the props it gives as the part's own custom property, figmaWithProperty, which from-code reads at
   the state it forces. A look the state gives by other markup (a layer only those props draw) is no declaration's and
   stays the rest's. Each as pointerWithOf's: the pointer prop and its values. Tested by test-to-code.mjs. */
const RESTYLED = new WeakMap();
export const pointerRestyledOf = (c, t = HOUSE, mains = NO_MAINS) => RESTYLED.get(pointerWithOf(c, t, mains));

/* The parts whose variable modes a pointer state's variant sets (a card's at focus, a link's at press), where the sheet
   can set them as the mode's attribute would: the token build's declarations under each mode (settings `modeTokens`,
   tokens/sheet.cjs blocksOf), re-declared under the state's pseudo-class, and `inherit` where the state takes a mode
   away. Each with the pointer prop, the values of it that set modes there, and every mode value the part takes under
   each key (for the names a mode taken away gives back). A part whose every such mode the build declares, at states that
   each have a pseudo-class; any other stays to-markup's gap. A key the build declares nothing under at any mode (a
   collection of booleans alone, which no CSS value carries) changes nothing the sheet draws, so it is stated instead
   (`stated`, its keys): the part's modes of those keys at that state written as its own custom property, figmaModesProperty,
   which from-code reads at the state it forces (stateModes beside it), as a design name is (pointerNamesOf). Tested by
   test-to-code.mjs. */
const POINTER_MODES = new WeakMap();
export function pointerModesOf(c, t = HOUSE) {
  const memo = POINTER_MODES.get(c) || new Map(); POINTER_MODES.set(c, memo);
  if (memo.has(t)) return memo.get(t);
  const out = new Map(), ps = pseudoClasses(t), blocks = t.modeTokens || {}, pointer = (k, v) => pointerAt(c, k, v);
  const none = (k) => Object.keys(blocks).length > 0 && !Object.hasOwn(blocks, k);
  const seen = new Map(), note = (id, m) => { const x = seen.get(id) || seen.set(id, {}).get(id); for (const [k, v] of Object.entries(m || {})) (x[k] ||= new Set()).add(v); };
  for (const [id, e] of Object.entries(c.anatomy || {})) note(id, e.modes);
  for (const v of c.variants || []) {
    for (const [k, m] of Object.entries(v.set || {})) { const x = /^(.+)\.modes$/.exec(k); if (x) note(x[1], m); }
    for (const [id, e] of Object.entries(v.add || {})) note(id, e.modes);
  }
  const bad = new Set();
  for (const v of c.variants || []) {
    const ks = Object.keys(v.when || {}).filter((k) => pointer(k, v.when[k]));
    if (!ks.length) continue;
    for (const [k, m] of Object.entries(v.set || {})) {
      const x = /^(.+)\.modes$/.exec(k);
      if (!x) continue;
      const id = x[1], at = out.get(id) || out.set(id, { key: ks[0], at: new Set(), values: {} }).get(id);
      if (ks.length !== 1 || ks[0] !== at.key || !ps[v.when[ks[0]]]) bad.add(id);
      at.at.add(v.when[ks[0]]);
      // (each mode it sets declared by the build; one it takes away, null, needs its names: some mode of that key declared)
      // (and only one declared outside any at-rule: one under a media query, a theme's, would be re-declared without it)
      // (a key the build declares nothing under at any mode, a boolean collection's, is stated as the part's own custom
      // property instead, figmaModesProperty: only where there is a build to ask, as with none every key would read so)
      for (const [mk, mv] of Object.entries(m || {})) if (!none(mk) && (!(blocks[mk] || {})[mv] || blocks[mk][mv].some((d) => d[2]))) bad.add(id);
      if (m == null || !Object.keys(m).length) for (const mk of Object.keys(seen.get(id) || {})) if (!blocks[mk] && !none(mk)) bad.add(id);
    }
  }
  for (const [id, at] of out) {
    if (bad.has(id)) { out.delete(id); continue; }
    for (const [k, vs] of Object.entries(seen.get(id) || {})) at.values[k] = [...vs].filter((v) => v != null);
    at.stated = Object.keys(at.values).filter(none);
  }
  memo.set(t, out);
  return out;
}

/* The parts whose design name a pointer state's variant gives (the design renaming a placed icon at hover), where the
   sheet can state it: each part's name at that state written under the state's pseudo-class as a custom property of
   its own (figmaNameProperty), which from-code reads at the state it forces (statedName); the markup's data-figma-name
   stays the rest's, as no pointer state changes an attribute. Each with the pointer prop. Only where every variant naming
   it there is under one pointer prop at values that each have a pseudo-class (as pointerModesOf); any other stays
   eval's gap (`pointer-name`). Sources: a custom property is any property whose name starts with two dashes and its
   value any token sequence, a string among them (w3.org/TR/css-variables-1/#defining-variables), and a custom property
   draws nothing of itself, so a sheet holding one renders as without it. Tested by test-to-code.mjs. */
const POINTER_NAMES = new WeakMap();
export function pointerNamesOf(c, t = HOUSE) {
  const memo = POINTER_NAMES.get(c) || new Map(); POINTER_NAMES.set(c, memo);
  if (memo.has(t)) return memo.get(t);
  const out = new Map(), bad = new Set(), ps = pseudoClasses(t), parts = partsOf(c, t), entry = entryOf(c);
  // (never a part inside a placed component or in a slot, whose name its own component's sheet and markup say, nor the
  // root, whose hooks the markup may put on a host the root's rule does not reach, nor an entry field's box or input,
  // whose rules are written whole apart: each stays the gap)
  const held = (id) => { const x = parts.get(id); return id === 'root' || !x || !!x.inside || !!x.slotted || (!!entry && (id === entry.input || id === entry.box)); };
  for (const v of c.variants || []) {
    const ks = Object.keys(v.when || {}).filter((k) => pointerAt(c, k, v.when[k]));
    if (!ks.length) continue;
    const ids = [...Object.keys(v.set || {}).map((k) => /^(.+)\.name$/.exec(k)).filter(Boolean).map((m) => m[1]), ...Object.keys(v.add || {})];
    for (const id of ids) {
      const at = out.get(id) || out.set(id, { key: ks[0] }).get(id);
      if (ks.length !== 1 || ks[0] !== at.key || !ps[v.when[ks[0]]] || held(id)) bad.add(id);
    }
  }
  for (const id of bad) out.delete(id);
  memo.set(t, out);
  return out;
}
/* The custom property a part's design name at a pointer state is written under: its id, every character but a letter,
   a digit or a dash written as `_<hex code point>_`, so two ids never meet in one name (a custom property's name is
   case-sensitive, w3.org/TR/css-variables-1/#defining-variables). Read in the page as written: plain source, no import. */
export function figmaNameProperty(id) { return `--figma-name-${String(id).replace(/[^A-Za-z0-9-]/gu, (ch) => `_${ch.codePointAt(0).toString(16)}_`)}`; }
/* The custom property a part's variable modes of keys the token build declares nothing under are stated in at a pointer
   state (pointerModesOf `stated`): figmaNameProperty's, under `--figma-modes-`; its value one CSS string of the modes as
   URL search parameters, key=mode, keys sorted, a key the state takes away left out (no brace, which a sheet's readers
   split rules at). Read in the page with figmaNameProperty beside it. */
export function figmaModesProperty(id) { return figmaNameProperty(id).replace(/^--figma-name-/, '--figma-modes-'); }
/* The custom property the props a pointer state gives a placed component drawn once are stated in (pointerRestyledOf):
   figmaNameProperty's, under `--figma-with-`; its value one CSS string of the props that differ from the rest's as URL
   search parameters, by Figma's names, sorted. Read in the page with figmaNameProperty beside it. */
export function figmaWithProperty(id) { return figmaNameProperty(id).replace(/^--figma-name-/, '--figma-with-'); }
/* A name as a CSS string: a quote and a backslash escaped, a control character as its hex escape with the space that
   ends it (w3.org/TR/css-syntax-3/#consume-escaped-code-point). */
const cssString = (s) => `"${String(s).replace(/[\\"]/g, '\\$&').replace(/[\u0000-\u001f\u007f]/g, (ch) => `\\${ch.codePointAt(0).toString(16)} `)}"`;

/* partsOf's parts by the box they sit in (`root` for one with no parent), the root aside: the lists to-markup writes
   in markupOrder, and reordered reads. */
export function childrenOf(parts) {
  const kids = new Map();
  for (const part of parts.values()) if (part.id !== 'root') { const up = part.e.parent || 'root'; kids.set(up, [...(kids.get(up) || []), part]); }
  return kids;
}

/* A variant that sets a place is read against the parts only a pointer state draws that its whole combination draws
   (partsOf `pointerHeld`), which no variant of its own places among the rest: a resizer put after the icons a hover adds
   is after them, and over them. `drawnHere(p)`, whether it is one; `orderAt(p)`, its place there. */
function heldAt(c, v, parts) {
  const whole = Object.keys(v.set || {}).some((k) => k.endsWith('.order')) && parts.some((p) => p.pointerHeld) ? expand(c, { ...variantDefaults(c), ...(v.when || {}) }) : null;
  const drawnHere = (p) => !!whole && !!p.pointerHeld && !!whole[p.id] && (whole[p.id].parent ?? null) === (p.e.parent ?? null);
  return { drawnHere, orderAt: (p) => (drawnHere(p) ? whole[p.id].order : undefined) };
}

/* Which of a box's children comes before which, in the defaults and every variant: for each child (`parts`, each
   { id, e, base }: its id, its entry, whether the defaults draw it), the children some variant draws before it. A part a
   variant adds under another box (a part of the defaults among them) is not in this one there. */
function beforeOf(c, parts) {
  const before = new Map(parts.map((p) => [p.id, new Set()]));
  for (const v of [{}, ...(c.variants || [])]) {
    const gone = new Set(v.remove || []), set = v.set || {}, add = v.add || {};
    const away = (p) => p.id in add && (add[p.id].parent ?? p.e.parent) !== p.e.parent;
    const { drawnHere, orderAt } = heldAt(c, v, parts);
    const here = parts.filter((p) => !away(p) && ((p.base && !gone.has(p.id)) || p.id in add || (`${p.id}.order` in set && !gone.has(p.id)) || drawnHere(p)));
    const at = (p) => set[`${p.id}.order`] ?? (add[p.id] || {}).order ?? orderAt(p) ?? p.e.order ?? 0;
    for (const a of here) for (const b of here) if (at(a) < at(b)) before.get(b.id).add(a.id);
  }
  return before;
}

/* A box's children in the one order every variant draws them (to-markup writes them so): a part a variant adds takes
   the place that variant gives it among the rest, not the end; they are put in an order that keeps every variant's
   (beforeOf), the defaults' order breaking ties. `placed` is false where no one order keeps them all (two variants
   disagree, or three or more go round): the defaults' order stands, and a CSS order says the rest (reordered). */
export function markupOrder(c, list) {
  const base = [...list].sort((a, b) => (a.e.order ?? 0) - (b.e.order ?? 0));
  const ids = base.map((p) => p.id), rank = new Map(ids.map((id, i) => [id, i]));
  const before = beforeOf(c, base);
  const out = [], done = new Set();
  while (out.length < ids.length) {
    const next = ids.find((id) => !done.has(id) && [...before.get(id)].every((x) => done.has(x)));
    if (!next) return { order: base, placed: false };
    done.add(next); out.push(next);
  }
  return { order: out.map((id) => base[rank.get(id)]), placed: true };
}

/* The boxes whose children a variant puts in another order: one it sets an order in, or one whose children no one
   markup order draws as every variant does (markupOrder), so each child says its place. */
const REORDERED = new WeakMap();
function reordered(c) {
  if (!REORDERED.has(c)) {
    const ids = (c.variants || []).flatMap((v) => Object.keys(v.set || {}).filter((k) => k.endsWith('.order')).map((k) => k.slice(0, -'.order'.length)));
    const boxes = new Set(ids.map((id) => (c.anatomy[id] || findAdded(c, id) || {}).parent).filter(Boolean));
    // and a box whose children the markup cannot write in one order every variant keeps (markupOrder, the pass to-markup
    // writes them by): a place that only shifts as parts come and go is no reorder
    // (over the very lists the markup orders: partsOf's parts, by box, childrenOf)
    for (const [box, list] of childrenOf(partsOf(c))) if (!boxes.has(box) && list.length > 1 && !markupOrder(c, list).placed) boxes.add(box);
    REORDERED.set(c, boxes);
  }
  return REORDERED.get(c);
}

/* The boxes whose children the browser would paint in another order than the design's, as from-code reads it
   (rules.mjs siblingOrder): a part out of the flow paints over the box's unpositioned children and in markup order
   among the positioned, whatever CSS order says (CSS Flexbox 4.1). A child in the flow paints with the positioned where
   the declarations drawn writes on it say so, by the reader's own rule (rules.mjs liftsAlone): positioned (holding a part
   of its own out of the flow: css.mjs `anchors`; a placed component whose own root does), see-through, transformed,
   isolated (a box restacked itself: so found until no more are). Where some variant's design order is not that, each
   child of the box says its place by z-index (drawn), the box isolated. Compared per variant, as beforeOf; a ring the
   markup holds no element for, and a box inside a placed component or a slot, aside. `mains` as drawn's. */
const RESTACKED = new WeakMap();
const SCROLLS = /^(HORIZONTAL|VERTICAL|BOTH)$/;
// (the box a sticky part at `id`'s place is caught by: the nearest that is a scroll container, where it clips and does not
// scroll, and one further out does; null where the nearest scrolls, or none does)
const caughtBy = (a, id) => {
  const held = []; for (let up = id; up && a[up] && !held.includes(up); up = a[up].parent) held.push(up);
  const scrolls = (k) => SCROLLS.test(a[k].overflowDirection || ''), near = held.find((k) => scrolls(k) || a[k].overflow === 'hidden');
  return near && !scrolls(near) && held.some(scrolls) ? near : null;
};
export function restacked(c, t = HOUSE, mains = NO_MAINS) {
  if (!RESTACKED.has(c)) RESTACKED.set(c, new Map());
  // (per set of mains and per settings: the declarations that lift a child are written under them, namesFor)
  const byMains = RESTACKED.get(c);
  if (!byMains.has(mains)) byMains.set(mains, new Map());
  const memo = byMains.get(mains);
  if (!memo.has(t)) {
    const boxes = new Set(), parts = partsOf(c, t), kids = childrenOf(parts);
    const outOf = (e) => leavesFlow(e.position) || !!e.absolute;
    // (every combination the sheet draws, whole, as expand draws it (combinations, as selfCheck walks them): each once)
    const D = variantDefaults(c);
    const everyDrawn = () => everyCombination(c);
    // (whether declarations lift a box: true, false, or null where an opacity by a token decides it, its value unknown here)
    const lifts = (decls) => {
      const d = new Map(decls), o = d.get('opacity');
      if (o == null || !/var\(/.test(o)) return liftsAlone((k) => d.get(k));
      const one = liftsAlone((k) => (k === 'opacity' ? '1' : d.get(k))), less = liftsAlone((k) => (k === 'opacity' ? '0' : d.get(k)));
      return one === less ? one : null;
    };
    const either = (...xs) => (xs.includes(true) ? true : xs.includes(null) ? null : false);
    // (the deepest boxes first: whether a box is restacked turns on whether its children are, so a box is never judged
    // while a child it holds is still undecided, a sibling's isolation not yet seen)
    const depth = (id) => { let d = 0; for (let x = id; x && x !== 'root' && d < 256; d++) x = ((parts.get(x) || {}).e || c.anatomy[x] || findAdded(c, x) || {}).parent; return d; };
    const deepFirst = [...kids].sort(([a], [b]) => depth(b) - depth(a));
    for (let grew = true; grew;) {
    grew = false;
    for (const [box, list] of deepFirst) {
      const B = parts.get(box);
      if (boxes.has(box) || (B && (B.slotted || B.e.kind === 'slot'))) continue;
      const dom = new Map(markupOrder(c, list).order.map((p, i) => [p.id, i]));
      // (a box inside a placed instance, or one, is that component's sheet's to stack; but at a combination that opens the
      // instance into a container, the copy is this component's own drawing: read at every combination the sheet draws,
      // whole, its parts set or added by any variant there; the rest by each variant, as it says)
      const inPlaced = !!B && (B.inside || B.e.kind === 'instance');
      for (const v of inPlaced ? everyDrawn() : [{}, ...(c.variants || [])]) {
        const gone = new Set(v.remove || []), set = v.set || {}, add = v.add || {};
        const W = inPlaced ? v.whole : null;
        const placedAt = (id) => { for (let up = id; up && W[up]; up = W[up].parent) if (W[up].kind === 'instance') return true; return false; };
        if (W && (!W[box] || placedAt(box))) continue;
        const asAt = (p) => (W && W[p.id]) || partAtVariant(v, p.id, p.e);
        const { drawnHere, orderAt } = heldAt(c, v, list);
        // (a variant that sets a place is read against every part its whole combination draws in the box, one another
        // layer adds there among them: a tab's indicator out of the flow, which selecting adds, under the badge a variant
        // of both props ranks over it, S2 I9; heldAt takes only the parts a pointer state draws, for the markup's order)
        const V = !W && Object.keys(set).some((k) => k.endsWith('.order')) ? expand(c, { ...D, ...(v.when || {}) }) : null;
        const alsoHere = (p) => !!V && !!V[p.id] && (V[p.id].parent || 'root') === box && (asAt(p).parent || 'root') === box;
        const here = W ? list.filter((p) => !p.ring && W[p.id] && (W[p.id].parent || 'root') === box)
          : list.filter((p) => !p.ring && (asAt(p).parent || 'root') === box && ((p.base && !gone.has(p.id)) || p.id in add || (`${p.id}.order` in set && !gone.has(p.id)) || drawnHere(p) || alsoHere(p)));
        // (children that can overlap: one out of the flow; and the design's paint order there, first on top where the
        // box's layout says so, as Figma reverses the stack, firstOnTop)
        // (its layout as the variant draws it: set whole, or a field of it by a dotted path, layout.gap)
        const boxAt = B ? asAt(B) : { ...(c.anatomy[box] || {}), ...(set[`${box}.layout`] && { layout: set[`${box}.layout`] }) };
        const dotted = W ? [] : Object.entries(set).filter(([k]) => k.startsWith(`${box}.layout.`) && !k.slice(box.length + 8).includes('.')).map(([k, x]) => [k.slice(box.length + 8), x]);
        // (a gap below 0 restacks nothing of itself: children in the flow paint in their order however they meet, which is
        // the design's unless it stacks them first on top, restacked below whatever their gap)
        const L = { ...(boxAt.layout || {}), ...Object.fromEntries(dotted) };
        // (or a child holding, at any depth, a part out of the flow that can leave it (rules.mjs spillingParts: a menu a
        // header opens, placed past the header's box): it can be drawn over a sibling, so the box's own order must say the
        // design's, or isolating the child (restacked itself) traps the part at the child's place, under later siblings'
        // positioned boxes (CSS 2 Appendix E). Its nodes: this contract's parts as drawn here, and a placed component's own
        // parts by its contract at the props it is placed at (atProps), its frame's size the instance's or its root's)
        const present = (q) => !q.ring && (W ? !!W[q.id] : (q.base && !gone.has(q.id)) || q.id in add);
        const placedOf = (e) => { const m = e.kind === 'instance' && e.component && mains(e.component, e.key); return m ? atProps(m, e.with) || {} : null; };
        const entry = (n) => (n.p ? asAt(n.p) : n.A[n.id]);
        const sized = (n) => { const e = entry(n), R = n.p ? (placedOf(e) || {}).root || {} : {}, num = (x) => typeof x === 'number';
          return { w: num(e.width) ? e.width : R.width, h: num(e.height) ? e.height : R.height }; };
        const tree = {
          kids: (n) => {
            const A = n.p ? placedOf(asAt(n.p)) : n.A, up = n.p && !A ? n.p.id : n.p ? 'root' : n.id;
            if (!A) return (kids.get(up) || []).filter((q) => present(q) && (asAt(q).parent || 'root') === up).map((q) => ({ p: q }));
            return Object.keys(A).filter((k) => k !== 'root' && A[k] && (A[k].parent || 'root') === up).map((id) => ({ A, id }));
          },
          out: (n) => outOf(entry(n)),
          // (a containing block, as the sheet writes it: placed itself, or holding a part placed (css.mjs anchors), or a
          // placed component, whose own root may)
          positioned: (n) => outOf(entry(n)) || tree.kids(n).some((q) => outOf(entry(q))) || (!!n.p && !!placedOf(entry(n))),
          within: (q, n) => {
            const e = entry(q), a = e.absolute || {}, { w, h } = sized(n), num = (x) => typeof x === 'number';
            return num(w) && num(h) && num(e.width) && num(e.height) && num(a.x) && num(a.y) && a.x >= 0 && a.y >= 0 && a.x + e.width <= w && a.y + e.height <= h;
          },
          clips: (n) => clipsOverflow(entry(n).overflow) || (!!n.p && clipsOverflow(((placedOf(entry(n)) || {}).root || {}).overflow)),
        };
        const spills = (p) => spillingParts({ p }, tree).length > 0;
        // (a spill crosses a sibling only where there is one: a box of one child is not restacked by it, as from-code's
        // stackLikeDesign takes a box of one child as apart)
        // (a sticky part moves over its siblings as the frame scrolls, and paints with the positioned ones: liftsAlone)
        // (a box of two or more the design stacks first on top is restacked though they cannot meet: its children's
        // z-index is the one way the code says the stacking, so the reading reads it rather than take it from the design,
        // rules.mjs stackedFirst; two or more in any form, as two layers that each add one draw both at once, eval.mjs
        // lone's count; a box of one has no order to say it by)
        if (!(L.firstOnTop && (here.length > 1 || list.filter((p) => !p.ring).length > 1)) && !here.some((p) => outOf(asAt(p)) || (here.length > 1 && (asAt(p).position === 'sticky' || spills(p))))) continue;
        const at = (p) => (W ? W[p.id].order ?? 0 : set[`${p.id}.order`] ?? (add[p.id] || {}).order ?? orderAt(p) ?? (alsoHere(p) ? V[p.id].order : undefined) ?? p.e.order ?? 0);
        // (it holds a part out of the flow here, not a ring: positioned, its containing block)
        // (in a copy read whole, what that combination draws: a part another variant adds there too)
        const anchors = (p) => (kids.get(p.id) || []).some((q) => !q.ring && (W ? !!W[q.id] : (q.base && !gone.has(q.id)) || q.id in add) && (asAt(q).parent || 'root') === p.id && outOf(asAt(q)));
        const lifted = (p) => {
          if (boxes.has(p.id)) return true;
          // (a part turned in a wrapper that is a box: the wrapper is the child, positioned (drawn), so it lifts)
          if (turnedParts(c).has(p.id) && turnBoxed(asAt(p), B ? asAt(B) : c.anatomy[box])) return true;
          const e = asAt(p), m = e.kind === 'instance' && e.component && mains(e.component, e.key);
          // (a placed component this library holds is placed here, its look its own sheet's: what drawn keeps, PLACED)
          const own = lifts(declarations(e, { root: false, holds: holds(e.kind), row: true, anchors: e.kind !== 'instance' && anchors(p), box: null, pull: null }, namesFor(t)).decls.filter(([k]) => !m || PLACED.test(k)));
          if (!m) return own;
          // (its root as drawn at the props it is placed at, as placedDecls and ownOverride draw it: atProps)
          const A = atProps(m, e.with) || {}, R = A.root || {}, rootAnchors = Object.values(A).some((x) => x && x.parent === 'root' && outOf(x));
          return either(own, lifts(declarations(R, { root: true, holds: holds(R.kind), row: true, anchors: rootAnchors, box: null, pull: null }, namesFor(placedSettings(m, mains, t))).decls));
        };
        const lift = new Map(here.map((p) => [p.id, outOf(asAt(p)) ? false : lifted(p)]));
        const ranked = [...here].sort((x, y) => at(x) - at(y) || dom.get(x.id) - dom.get(y.id)), want = (L.firstOnTop ? ranked.reverse() : ranked).map((p) => p.id).join();
        // (an unknown one drawn both ways: the box is restacked where either paints out of the design's order)
        const paints = (unknown) => siblingOrder([...here].sort((x, y) => dom.get(x.id) - dom.get(y.id)).map((p) => { const out = outOf(asAt(p)) || spills(p), l = lift.get(p.id) ?? unknown; return { id: p.id, cssOrder: out ? 0 : at(p), stack: { ...(out && { out: true }), ...(l && { lifted: true }) } }; })).map((e) => e.id).join();
        // (and a box stacked first on top, though the browser paints them so already: its z-index is the one way a
        // reading tells which way the design numbers them, rules.mjs stackedFirst)
        // (and a sticky part under a later layer of the flow that nothing lifts: Figma scrolls that layer in front of it
        // (https://help.figma.com/hc/en-us/articles/360039818734), the browser behind; siblingOrder tells a flow's layout alone)
        const byOrder = L.firstOnTop ? [] : ranked, stuck = byOrder.some((p, i) => asAt(p).position === 'sticky' && byOrder.slice(i + 1).some((q) => !outOf(asAt(q)) && lift.get(q.id) !== true));
        if (L.firstOnTop || stuck || paints(true) !== want || paints(false) !== want) { boxes.add(box); grew = true; break; }
      }
    }
    }
    memo.set(t, boxes);
  }
  return memo.get(t);
}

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
const ASKED = new WeakMap(), KB_ROOT = fileURLToPath(new URL('../../', import.meta.url));
let ROLES = null, BLOCKS = null;
export const rolesOf = () => (ROLES ||= ariaRoles());
export function kindAsks(c) {
  const t = settingsOfContract(c), was = ASKED.get(c);
  if (was && was.t === t) return was.asks;
  const row = kindRow(c.component, t.componentKinds), blocks = row && row.kind ? (BLOCKS ||= componentBlocks(KB_ROOT)) : {};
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
/* The keys the browser itself gives a native element: those its own kind's page states, the page whose part of the kind's own
   name is that element in the role HTML gives it (a <button>, button.md; an <input type=checkbox>, checkbox.md). An element
   whose role takes aria-placeholder is typed in (WAI-ARIA: a hint "to aid the user with data entry"), and Tab leaves and
   enters any (HTML's sequential focus navigation). None, no page of the element's own. */
export function nativeKeys(el, type = null) {
  const role = implicitRole(type ? `${el}[type=${type}]` : el === 'a' ? 'a[href]' : el, rolesOf());
  const own = Object.entries(BLOCKS ||= componentBlocks(KB_ROOT)).flatMap(([kind, b]) => b.parts.filter((p) => p.part === kind && p.role === role && p.element && selectorTag(p.element) === `${el}${type && type !== el ? `[type=${type}]` : ''}`));
  return [...own.flatMap((p) => p.keys), ...(((rolesOf().roles[role] || {}).props || []).includes('aria-placeholder') ? ['Printable'] : []), 'Tab', 'Shift+Tab'];
}
// (a page's selector by its tag and its type, a link's href aside)
const selectorTag = (s) => s.replace(/\[(?!type=)[^\]]*\]/g, '');
/* The layers of a component that are a popover and what works it, as its kind's page says it by HTML's own attributes:
   { popover: [ids], triggers: [ids] }, or null where either is missing (a popover alone is opened by its holder). */
export function popoverOf(c) {
  const at = Object.entries(kindAsks(c).parts).filter(([id]) => id !== 'root'), having = (attr) => at.filter(([, p]) => Object.hasOwn(p.attributes.value || {}, attr)).map(([id]) => id);
  const popover = having('popover'), triggers = [...having('popovertarget'), ...having('popovertargetaction')];
  return popover.length && triggers.length ? { popover, triggers } : null;
}
/* Whether HTML's index has `up` hold `el` by name, and nothing of its text or flow kind: a <ul> its li, a <tr> its th and td. */
const holdsByName = (up, el) => {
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
/* Every property a holder's part rule writes on a placed part as a box among its siblings (css.mjs and placedRules): its place
   in the flow, its size and limits, its grid cell, its offsets and the margin that spaces it. */
const PLACES = ['order', 'flex', 'align-self', 'justify-self', 'z-index', 'inline-size', 'block-size', 'min-inline-size', 'max-inline-size', 'min-block-size', 'max-block-size', 'grid-row', 'grid-column', 'position', 'inset', 'translate', 'margin'];
const PLACING_PROP = new RegExp(`^(${PLACES.join('|')})(-(start|end|inline|block|top|bottom|left|right).*)?$`);
/* Whether an element is one of a <table>'s own, held by name from it down: what a sheet's own display takes out of the
   browser's table, and its role with it in some browsers and readers (knowledge/code/html-semantics.md, knowledge/ui/components/table.md
   *Build*), so its role is written in so many words. */
let OF_TABLE = null;
export function ofTable(el) {
  if (!OF_TABLE) { OF_TABLE = new Set(['table']); for (const up of OF_TABLE) for (const x of ELEMENTS) if (holdsByName(up, x)) OF_TABLE.add(x); }
  return OF_TABLE.has(el);
}
/* The element written round a placed component, where its holder is one that holds its children by name (a <tr>) and the
   placed one's own element is none of them: the one the page states for its part (a cell round a badge), or null. The
   wrapper, `[data-cell]`, is the item its holder lays out (`::cell`, drawn) and the component fills it. One drawn turned is
   not wrapped twice: misplacedIn says it. `mains`, the library's lookup. */
export function cellOf(c, id, mains) {
  const e = allOf(c)[id], el = e && e.kind === 'instance' && layerElement(c, id), m = el && !turnedParts(c).has(id) && mains(e.component, e.key ?? null);
  if (!m) return null;
  const up = layerElement(c, e.parent) || controlOf(c), own = controlOf(m);
  return own && (own === el || holdsByName(up, own)) ? null : el;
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
/* The rows standing straight in a component that is a <table>, each by the row group the markup writes round it: a page's
   parser puts a <tbody> there (https://html.spec.whatwg.org/multipage/parsing.html#parsing-main-intable), so the page read
   would not be the one written. The first rows whose every cell is a column header are the <thead>
   (https://html.spec.whatwg.org/multipage/tables.html#the-thead-element), the rest the <tbody>; a row sharing its hook with one
   of the body stays with it, as they are counted among their siblings (copyPlace). One group per run, drawn as no box, so the
   table lays out its rows as before. A row in a custom element is none the parser lets there, so none is written round it. */
const ROWS = new WeakMap();
export function rowGroupsOf(c, n, mains) {
  if (controlOf(c) !== 'table') return new Map();
  const memo = ROWS.get(c) || ROWS.set(c, new Map()).get(c), k = !!n.element, was = memo.get(k);
  if (was && was.mains === mains) return was.groups;
  const a = allOf(c), held = (x) => (x && x.kind === 'instance' && mains && mains(x.component, x.key ?? null)) || null;
  const own = (id) => { const m = held(a[id]); return m ? (n.element ? null : controlOf(m)) : layerElement(c, id); };
  const byOrder = (x, up) => Object.entries(x).filter(([, e]) => e && e.parent === up).sort((p, q) => (p[1].order ?? 0) - (q[1].order ?? 0)).map(([id]) => id);
  const heads = (x, id) => { const m = held(allOf(x)[id]), part = (m && kindAsks(m).parts.root) || kindAsks(x).parts[id]; return !!part && part.role.value === 'columnheader'; };
  const rows = byOrder(a, 'root').filter((id) => own(id) === 'tr');
  const headed = (id) => { const m = held(a[id]), [x, up] = m ? [m, 'root'] : [c, id], cells = byOrder(allOf(x), up); return cells.length > 0 && cells.every((k2) => heads(x, k2)); };
  const first = rows.findIndex((id) => !headed(id)), hook = (id) => partSeg(c, copyOfOnce(c, id) || id), body = new Set((first < 0 ? [] : rows.slice(first)).map(hook));
  const groups = new Map(rows.map((id, i) => [id, (first < 0 || i < first) && !rows.slice(0, i + 1).some((x) => body.has(hook(x))) ? 'thead' : 'tbody']));
  memo.set(k, { mains, groups });
  return groups;
}
/* The columns of a table, in one combination's anatomy `a`: { rows, boxes, tracks } where its rows are to share them, { why }
   where they cannot, null where nothing is to line up. The contract records a frame a row, each cell with a width of its own:
   where every cell of a column fills, or is one length, in rows alike, the rows line up as flex rows do; a column whose cells
   are as wide as what they hold is as wide as its widest cell in no flex row, so the rows take their columns from the table,
   as subgrids of its grid (https://drafts.csswg.org/css-grid-2/#subgrids; Baseline widely available, since September 2023,
   https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout/Subgrid). A cell that fills takes a share of what is left
   (1fr), any other its own width (auto). Rows and groups are told by the element their kind's page gives the part, whatever
   element the library draws them as. */
export function columnsOf(c, a, mains) {
  const held = (x, tree) => (x && x.kind === 'instance' && mains && mains(x.component, x.key ?? null)) || null;
  const asks = kindAsks(c).parts, el = (id) => { const m = held(a[id]); return ((m ? kindAsks(m).parts.root : asks[id]) || { element: {} }).element.value || null; };
  if (!a.root || (el('root') || controlOf(c)) !== 'table') return null;
  const flowing = (tree, up) => Object.entries(tree).filter(([, e]) => e && e.parent === up && e.position !== 'absolute' && !e.absolute).sort((p, q) => (p[1].order ?? 0) - (q[1].order ?? 0)).map(([id]) => id);
  // (the boxes the rows stand in: the table and its row groups, never one a component placed there draws)
  const rows = [], boxes = ['root'], loose = [];
  for (const up of boxes) for (const id of flowing(a, up)) { if (el(id) === 'tr') rows.push(id); else if (!held(a[id]) && el(id) && holdsByName(el(id), 'tr')) boxes.push(id); else loose.push(id); }
  if (rows.length < 2) return null;
  const name = (id) => said(id);
  const seen = rows.map((id) => {
    const m = held(a[id]), M = m ? placedAs(a, id, m, mains).M : a, up = m ? 'root' : id, e = M[up], cells = flowing(M, up);
    const wide = (k) => { const x = M[k], mm = x.width === undefined && held(x); return (mm ? placedAs(M, k, mm, mains).M.root.width : x.width) ?? 'hug'; };
    return { id, width: a[id].width ?? e.width ?? 'hug', layout: e.layout || {}, cells: cells.map(wide) };
  });
  const [first] = seen, count = first.cells.length, off = seen.find((r) => r.cells.length !== count);
  if (!seen.some((r) => r.cells.includes('hug'))) return off ? { why: `its rows have not one count of cells (${name(first.id)} ${count}, ${name(off.id)} ${off.cells.length}): each cell keeps the size the design gives it` } : null;
  const no = (why) => ({ why: `${why}, so the browser lines up no column: each cell keeps the size the design gives it` });
  if (off) return no(`its rows have not one count of cells (${name(first.id)} ${count}, ${name(off.id)} ${off.cells.length})`);
  for (let i = 0; i < count; i++) { const x = seen.find((r) => r.cells[i] !== first.cells[i]); if (x) return no(`column ${i + 1} has not one width (${name(first.id)} ${first.cells[i]}, ${name(x.id)} ${x.cells[i]})`); }
  const other = seen.find((r) => !/^row$/.test(r.layout.direction || '') || r.layout.wrap || r.layout.align === 'space-between'); if (other) return no(`${name(other.id)} is not laid out as one row of cells side by side`);
  const box = boxes.find((id) => !isColumn((a[id].layout || {}).direction) || a[id].layout.wrap || scrollBoxes(c).has(id)); if (box) return no(`${name(box)} does not lay its rows one under the other in a box of its own`);
  const like = (r) => JSON.stringify([r.width, r.layout.gap ?? 0, (r.layout.padding || {}).start ?? 0, (r.layout.padding || {}).end ?? 0, r.layout.align ?? 'start']), unlike = seen.find((r) => like(r) !== like(first));
  if (unlike) return no(`${name(first.id)} and ${name(unlike.id)} differ in their width, gap, inline padding or alignment`);
  if (!['fill', 'hug'].includes(first.width)) return no(`its rows are ${first.width} wide of themselves, which a row that takes its columns from its table cannot be`);
  const fills = first.cells.filter((x) => x === 'fill').length, p = first.layout.padding || {};
  if (fills > 1 && (p.start || p.end)) return no('its rows are padded beside more than one column that fills, whose shares would differ');
  if (first.cells.some((x) => typeof x === 'string' && /%$/.test(x))) return no('a column is a share of its row');
  const tall = [...rows, ...boxes.slice(1), ...loose].find((id) => a[id].height === 'fill'); if (tall) return no(`${name(tall)} fills the height left in the table`);
  return { rows, boxes, loose, tracks: first.cells.map((x) => (x === 'fill' ? '1fr' : 'auto')).join(' '), align: fills ? null : first.layout.align || 'start', gap: first.id };
}
/* What keeps a table's columns from lining up, over every combination: one line a cause (columnsOf). */
export function columnsUnsaid(c, mains) {
  const at = [{}, ...(c.variants || []).map((v) => v.when || {})].map((w) => columnsOf(c, expand(c, { ...variantDefaults(c), ...w }), mains));
  return [...new Set(at.filter((x) => x && x.why).map((x) => x.why))];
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
/* The element a component's state is: the input inside its label (wrappedOf), else the control it is. */
export const nativeOf = (c) => (wrappedOf(c) || {}).element || controlOf(c);
/* An element HTML allows only inside a parent the drawing never gives it (an option or optgroup outside a select,
   datalist or optgroup: its host, or its caller, holds it), by the ARIA role it has there: Chrome draws such an option
   with its own label and none of its children (2026-12-17: a select's menu items, text 0 px wide), so it is drawn as
   a div in that role (to-markup) and reached by it (controlSel). Not here, checked the same day: li, dt, dd,
   figcaption, legend and summary draw their children anywhere; table parts are dropped by the HTML parser outside a
   table, and no library names one. */
const BOUND = { option: 'option', optgroup: 'group' };
export const boundRoleOf = (el) => (el && Object.prototype.hasOwnProperty.call(BOUND, el) ? BOUND[el] : null);
export const controlSel = (el) => (boundRoleOf(el) ? `[role="${boundRoleOf(el)}"]` : el);
/* Whether a component's name reads as a button (IconButton, Button_Primary and Icon button alike; never a radio button,
   a group or bar of buttons, or one that places a button): only ever to name the setting that decides its element
   (unsaidOf), never to draw one. */
export function buttonByName(c) {
  const words = (s) => String(s || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[^\p{L}\p{N}/]+/gu, ' ').toLowerCase();
  const all = words(c.component), own = all.split('/').pop().trim();
  if (!/\bbutton\b/.test(own) || /\bradio\b/.test(all) || /\b(buttons|groups?|bar|toolbar|segmented|split)\b/.test(own)) return false;
  return !placedIn(c).some((x) => /button/i.test(String(x)));
}
/* The settings a component's drawing needs that its library leaves unsaid, each where the component gives the house a
   reason to ask (a name that reads as a button, a boolean named Selected or Checked, texts named Placeholder and Value):
   { at, kind, why }, drawn without what the setting would give and said, never taken by the name (the person's rule,
   2026-12-11). to-markup's unsaidOf, one list with the rest. */
export function unsaidSettings(c) {
  const t = settingsOfContract(c), out = [];
  if (!(t.elements && Object.prototype.hasOwnProperty.call(t.elements, c.component)) && buttonByName(c)) out.push({ at: 'root', kind: 'element', why: 'its element: its name reads as a button, which says no element; drawn as a box until audit-settings components.elements says which' });
  const el = elementSaid(c);
  if (el && !ELEMENTS.has(el)) out.push({ at: 'root', kind: 'element', why: `its element: audit-settings components.elements says "${el}", which is no element of HTML, so what the browser draws for it is not known and not taken back` });
  const fig = (k) => c.props[k].figma || k;
  // a value of the state axis is what a setting says of it, never what its word says, in any language: a pseudo-class, a
  // state the product holds, a busy one, or the default
  // (and a word the house alone says, its Hover or its Loading, is a word like any other: drawn as the house has it, and
  // asked of a library that states neither the setting nor the value)
  const ps = pseudoClasses(t), ruled = PROJECTS.ruledStates(c), has = (o, v) => Object.prototype.hasOwnProperty.call(o, v), busy = busyIn(c, t);
  const isStated = (key) => statedIn(t, key), housePs = isStated('pseudoClasses') ? {} : pseudoClasses(HOUSE), houseBusy = isStated('busyStates') ? () => false : busyIn(c, HOUSE);
  // (a component with no state axis, an option of which is a word the library gives the pointer: whether that axis is its
  // state axis is the setting's to say, never the words'; once a component, every such axis named. One such word among
  // several others is a name like them, a product called Focus in a list of logos, and asks nothing)
  if (PROJECTS.forComponent(t.stateAxes || undefined, c.component) === undefined && !Object.values(c.props || {}).some((p) => p.role === 'interaction')) {
    const words = new Set((t.pointerStates || []).map(kebab)), held = Object.entries(c.props || {}).map(([k, p]) => [k, p, p.type === 'enum' ? (p.values || []).flatMap((v, i) => (words.has(v) ? [(p.figmaValues || [])[i] ?? v] : [])) : []]).filter(([, p, vs]) => vs.length > 1 || (vs.length && p.values.length === 2));
    if (held.length) out.push({ at: `props.${held[0][0]}`, kind: 'state-axis', why: `${held.map(([k, , vs]) => `${fig(k)} (${vs.join(', ')})`).join('; ')}: options the library's pointerStates name, on an axis no setting says is a state axis; audit-settings variants.stateAxes says it, for ${JSON.stringify(c.component)}: ${held.map(([k]) => JSON.stringify(fig(k))).join(' or ')}, or null for none; drawn as an ordinary option until it does` });
  }
  for (const [k, p] of Object.entries(c.props || {})) if (p.role === 'interaction') (p.values || []).forEach((v, i) => {
    const spelt = `${t.stateAxis || fig(k)}=${(p.figmaValues || [])[i] ?? v}`;
    // (busyIn lets the library's own list win over its own ruling: said with both, save where the ruling's attribute says busy too)
    if (has(ruled, v) && isStated('busyStates') && busy(v) && !/^\[aria-busy\b/.test(ruled[v].attribute || '')) out.push({ at: `props.${k}`, kind: 'state-value', value: v, why: `${spelt}: the library says two things of it, audit-settings variants.busyStates that it is busy and variants.stateValues that it is ${ruled[v].pseudo || 'one the product holds (null)'}; drawn busy until one of the two goes` });
    if (v === p.default || has(ruled, v)) return;
    const drawn = has(ps, v) ? (housePs[v] === ps[v] ? ps[v] : null) : busy(v) ? (houseBusy(v) ? 'busy' : null) : '';
    if (drawn === null) return;
    const where = `audit-settings variants.stateValues says, for ${c.component} ("${spelt}", its pseudo-class, or null for one the product holds) or for every component (under "*")`;
    out.push({ at: `props.${k}`, kind: 'state-value', value: v, why: drawn ? `${spelt}: ${drawn} is the house's word for it, and the library states none: what it means ${where}, or variants.${drawn === 'busy' ? 'busyStates' : 'pseudoClasses'} for the whole library; drawn as ${drawn} until one does` : `${spelt}: what this state means ${where}, or variants.pseudoClasses for the whole library; drawn as an attribute until one does` });
  });
  // a boolean that draws a variant of a control, and does more than show a layer, may be the control's own state
  // (:checked, :disabled): asked by what it does, whatever its name; a text entry's filled one is its value's
  const entry = entryOf(c), settled = new Set([disabledKey(c, t), checkedKey(c), entry && entry.flag]), own = !!(controlOf(c) || entry);
  const states = !own ? [] : Object.keys(c.props || {}).filter((k) => c.props[k].type === 'boolean' && !settled.has(k) && !(c.props[k].shows || []).length && (c.variants || []).some((v) => k in (v.when || {})));
  if (checkedAxisOf(c) === undefined) { const k = namedLike(c, /^(selected|checked)$/i, (p) => p.type === 'boolean'), ks = [...new Set([...(k ? [k] : []), ...states])]; if (ks.length) out.push({ at: `props.${ks[0]}`, kind: 'checked-axis', why: `${ks.map(fig).join(', ')}: whether ${ks.length > 1 ? 'one of them' : 'it'} is the checked state (:checked, the control's own) audit-settings variants.checkedAxis says (for the library, or by component name, null for none); drawn as an attribute until it does` }); }
  // (the house's word for the disabled axis is a name like any other: only a library that states one, the same word or
  // not, has said that a component without it has none)
  if (states.length && !disabledKey(c, t) && !isStated('disabledAxis') && t.disabledAxis === HOUSE.disabledAxis) out.push({ at: `props.${states[0]}`, kind: 'disabled-axis', why: `${states.map(fig).join(', ')}: whether ${states.length > 1 ? 'one of them' : 'it'} is the disabled state (:disabled, the control's own) audit-settings variants.disabledAxis says, by the library's own name for it (null for none); drawn as an attribute until it does` });
  // (and one the house's word alone makes the control's disabled is asked for as a state the house names is, drawn so till then)
  const dk = own && !isStated('disabledAxis') && t.disabledAxis === HOUSE.disabledAxis ? disabledKey(c, t) : null;
  if (dk) out.push({ at: `props.${dk}`, kind: 'disabled-axis', why: `${fig(dk)}: disabled is the house's word for it, and the library states none: whether it is the disabled state (:disabled, the control's own) audit-settings variants.disabledAxis says, by the library's own name for it (null for none); drawn as :disabled until it does` });
  const filled = (p) => (p.sets || []).length > 0;
  const te = textEntryOf(c);
  if (te === undefined || (te && !te.placeholder && !te.value)) { const ph = namedLike(c, /^placeholder$/i, filled), val = namedLike(c, /^value$/i, filled); if (ph && val) out.push({ at: `props.${ph}`, kind: 'text-entry', why: `${fig(ph)} and ${fig(val)}: whether they are a text entry's placeholder and value (an <input>) audit-settings variants.textEntry says (for the library, or by component name, null for none); drawn as texts until it does` }); }
  return out;
}
export const placedIn = (c) => Object.values(c.anatomy || {}).filter((e) => e.kind === 'instance').map((e) => e.component);
// what a placed instance holds: the components its own sheet's controlOf is given, so a holder reaches it as its own
// sheet draws it (its placedIn, where the library holds it: a holder's record may keep none of its insides), else as
// its holder stores it
const heldIn = (c, id, mains = () => null) => {
  const e = (c.anatomy || {})[id] || findAdded(c, id) || {}, m = e.kind === 'instance' && mains(e.component, e.key);
  return m ? placedIn(m) : Object.entries(c.anatomy || {}).filter(([k, x]) => k.startsWith(`${id}/`) && x.kind === 'instance').map(([, x]) => x.component);
};
/* With element naming the host is a custom element wrapping the native control (code-standard rule 8): the host has no
   box of its own (display: contents) and carries the attributes, and the control is the box the contract draws
   (`ds-button > button`). A component placed in another is reached the same way. With class naming the control is the
   root itself, and nothing is added. */
const through = (n, x, placed = [], main = null) => { const el = n.element && (hostedCell(n, main || x) ? 'div' : controlOf(main || x, placed)); const form = el && formOf(main || x); return el ? ` > ${form ? `:is(${el}, ${form.element})` : controlSel(el)}` : ''; };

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
function controlsOf(c) {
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

/* The kinds `these` names and `those` does not, as few as they merge to: each names some props (a value or a list), a prop
   left out being any value. Worked out kind by kind over the props either names, so two lists told by other props are one
   question; then those alike but for one prop are one, and a prop with all its values is left out. */
function kindsLess(these, those, props) {
  if (!these.length) return [];
  const names = [...new Set([...these, ...those].flatMap(Object.keys))].sort(), all = (k) => (props[k].type === 'boolean' ? [false, true] : props[k].values || []);
  const each = (kinds) => new Map(kinds.flatMap((x) => names.reduce((rows, k) => rows.flatMap((r) => (k in x ? [].concat(x[k]) : all(k)).map((y) => [...r, y])), [[]])).map((r) => [JSON.stringify(r), r]));
  const gone = each(those);
  let left = [...each(these)].filter(([id]) => !gone.has(id)).map(([, r]) => r.map((y) => [y]));
  names.forEach((k, i) => { left = [...groupBy(left, (r) => JSON.stringify(r.filter((_, j) => j !== i))).values()].map((g) => g[0].map((vs, j) => (j === i ? g.flatMap((r) => r[i]) : vs))); });
  return left.map((r) => Object.fromEntries(names.map((k, i) => [k, r[i]]).filter(([k, vs]) => vs.length < all(k).length)));
}
/* The selector a prop's value is chosen by, on the root. `mains` and `library` as chain takes them, so a placed control
   is reached as the part rules reach it. */
export function condition(c, n, key, value, t = HOUSE, mains = null, library = {}) {
  const p = c.props[key] || {};
  const entry = entryOf(c);
  // the input's own state, reached down the anatomy by child combinators (code-standard rules 5 and 62)
  const control = entry && `${chain(c, n, entry.input, '', mains, library).slice(n.root.length + 3)}`;
  // where a state reaches: the box itself, a native control directly in it, a text entry's input, and a placed
  // control the contract names (its Selected layer sets that instance's props: a card's checkbox two boxes down),
  // the control or one inside it; never any control at all, so a card's footer button does not dim the card
  const placed = controlsOf(c).map((id) => chain(c, n, id, '', mains, library).slice(n.root.length + 3));
  // a box that names its control is that control's alone: a button beside it in the box is not it
  // (the input inside the label it is, wrappedOf: from the host or, by class, from the label itself)
  const inner = wrappedOf(c) && (n.element ? `${controlOf(c)} > ${nativeOf(c)}` : nativeOf(c));
  const reach = (x) => inner ? [`:has(> ${inner}${x})`] : [...(control || placed.length ? [] : [`:has(> ${x})`]), ...(control ? [`:has(> ${control}${x})`] : []), ...placed.flatMap((k) => [`:has(> ${k}${x})`, `:has(> ${k} ${x})`])];
  const dis = disabledKey(c, t);
  // disabled: the control's own, or the attribute where the box has no control to disable (code-standard rule 9)
  // (a control drawn in its ARIA role, boundRoleOf, has no :disabled: its aria-disabled, which to-markup sets from it)
  // (the root itself under class naming, the control in the host under element naming)
  const ariaDis = !boundRoleOf(controlOf(c)) ? [] : n.element ? [`:has(> ${controlSel(controlOf(c))}[aria-disabled="true"])`] : ['[aria-disabled="true"]'];
  // (the link a control is at a destination, formOf: disabled, an <a> with no href, code-standard rule 62)
  const form = formOf(c); if (form) ariaDis.push(n.element ? `:has(> ${form.element}:not([${form.ask.when}]))` : `${form.element}:not([${form.ask.when}])`);
  const disabled = `:is(${[...(dis ? [`[${n.attr(dis)}]:not([${n.attr(dis)}="false"])`] : []), ':disabled', ...reach(':disabled'), ...ariaDis].join(', ')})`;
  if (p.role === 'interaction') {
    // a box that names no control is focused when what it holds is (a card's own button or link stands for it)
    const focused = (ps) => (control || inner || placed.length ? reach(ps) : [`:has(${ps})`]);
    // each pointer state by the pseudo-class the settings give it: focus reaches what the box holds, a press its control
    const PS = Object.fromEntries(Object.entries(pseudoClasses(t)).map(([v, ps]) => [v, drawsFocus(ps) ? `:is(${[ps, ...focused(ps)].join(', ')})`
      : ps === ':active' && control ? `:is(:active, :has(> ${control}:active))` : ps]));
    // a state the contract draws no disabled variant of does not reach a disabled control: there, a disabled box
    // hovered or focused is still drawn at rest
    const notDrawn = (v) => dis && (c.invalid || []).some((w) => w[dis] === true && [].concat(w[key]).includes(v) && Object.keys(w).length === 2);
    // a value's held half, where its settings give one (`stateAttributes`, a tile's "Hover (expanded)"): the attribute on
    // the box or its own control, or the state attribute at the value the settings rule held by it (the markup's own
    // spelling); a pointer state with none is the box's while none of those it shares a pseudo-class with holds
    const { held: HELD, named } = heldStates(p, key, t), native = n.element && controlOf(c);
    // (a value only named, by no ruling of its own, is the box's own attribute, or none where it is the default: a placed
    // control's attribute of the same name says its own state, not this box's)
    const isNamed = (v) => (v === p.default ? `:is([${n.attr(key)}="${v}"], :not([${n.attr(key)}]))` : `[${n.attr(key)}="${v}"]`);
    const holds = (x) => named.some((v) => HELD[v] === x) ? isNamed(named.find((v) => HELD[v] === x)) : `:is(${[x, ...(control || inner || placed.length ? reach(x) : []), ...(native && !inner ? [`:has(> ${form ? `:is(${native}, ${form.element})` : controlSel(native)}${x})`] : []), ...(p.values || []).filter((v) => HELD[v] === x && !PS[v]).map((v) => `[${n.attr(key)}="${v}"]`)].join(', ')})`;
    const others = (v) => [...new Set((p.values || []).filter((w) => HELD[w] && HELD[w] !== HELD[v] && (!PS[v] || PS[w] === PS[v])).map((w) => HELD[w]))].map((x) => `:not(${holds(x)})`).join('');
    // (keyboard focus is `:focus` too, https://www.w3.org/TR/selectors-4/#the-focus-visible-pseudo: a design that draws the
    // two apart has one state at a time, so the wider gives way where the narrower holds; and a box pressed is hovered too:
    // which yields to which is projects.cjs YIELDS, never the order the design lists them in)
    const raw = pseudoClasses(t), over = (v) => (raw[v] ? (p.values || []).filter((w) => PROJECTS.YIELDS[raw[w]] === raw[v]) : []);
    // (only where the design draws the winner: a kind with no press keeps its hover while pressed, and the press's own rule
    // gives way there. Such kinds are the design's undrawn combinations with this state, each by all its other props; where
    // that is `disabled` alone, `notDrawn` has it. One naming a second pointer state is not read: there the winner's rule holds)
    const undrawn = (w) => (c.invalid || []).filter((x) => [].concat(x[key] ?? []).includes(w)).flatMap((x) => { const { [key]: _, ...kind } = x, ks = Object.keys(kind);
      return !ks.length || (ks.length === 1 && ks[0] === dis && x[dis] === true) || ks.some((k) => !c.props[k] || c.props[k].role === 'interaction') ? [] : [kind]; });
    const only = (v, w) => { const at = kindsLess(undrawn(w), undrawn(v), c.props).flatMap((kind) => Object.entries(kind).reduce((all, [k, vs]) => all.flatMap((a) => vs.map((y) => a + condition(c, n, k, y, t, mains, library))), ['']));
      return at.length ? `:where(${at.join(', ')})` : ''; }; // the kinds drawn in v and not in w
    const holding = (v) => PS[v] + (HELD[v] ? holds(HELD[v]) : others(v)) + (notDrawn(v) ? `:not(${disabled})` : '');
    const live = (v) => holding(v) + over(v).map((w) => `:not(${holding(w)}${only(v, w) && `:not(${only(v, w)})`})`).join('')
      + (p.values || []).filter((x) => over(x).includes(v) && only(x, v)).map((x) => `:not(${holding(x)}${only(x, v)})`).join('');
    if (PS[value]) return live(value);
    if (HELD[value] && !(value === p.default && named.includes(value))) return holds(HELD[value]) + (p.values || []).filter((v) => PS[v] && HELD[v] === HELD[value]).map((v) => `:not(${live(v)})`).join('');
    // (and where the product sets values of its own too, a disabled or read-only state, the default is not those:
    // its attribute at the default, or none; a rule for the rest state would otherwise reach a disabled box)
    const set = (p.values || []).filter((v) => v !== p.default && !PS[v]);
    // (the rest state is not only this prop's own pointer states: one it has no value for, hovering a box with no Hover,
    // draws it at rest)
    if (value === p.default) return Object.keys(PS).filter((v) => (p.values || []).includes(v)).map((v) => `:not(${live(v)})`).join('') + (set.length ? `:is([${n.attr(key)}="${value}"], :not([${n.attr(key)}]))` : '') + others(value);
  }
  if (entry && key === entry.flag) return (value === entry.on) ? `:has(> ${control}:not(:placeholder-shown))` : `:has(> ${control}:placeholder-shown)`;
  if (key === dis) return value ? disabled : `:not(${disabled})`;
  const a = n.attr(key);
  // a box holding a native checkbox or radio, directly or as the control it places, is checked as the control is
  // (code-standard rule 9: the control's own)
  if (p.type === 'boolean' && key === checkedKey(c)) {
    // (a label's input alone says it: the markup writes no attribute, which would stay as a click changes the input)
    if (inner) return value ? `:has(> ${inner}:checked)` : `:not(:has(> ${inner}:checked))`;
    const placed = controlsOf(c).map((id) => chain(c, n, id, '', mains, library).slice(n.root.length + 3));
    const on = `:is(${[`[${a}]:not([${a}="false"])`, ...(placed.length ? [] : [':has(> :checked)']), ...placed.flatMap((k) => [`:has(> ${k}:checked)`, `:has(> ${k} :checked)`])].join(', ')})`;
    return value ? on : `:not(${on})`;
  }
  // a missing attribute is the default, whichever it is
  if (p.type === 'boolean') return (value === (p.default === true)) ? (value ? `:not([${a}="false"])` : `:not([${a}]:not([${a}="false"]))`) : value ? `[${a}]:not([${a}="false"])` : `[${a}="false"]`;
  return value === p.default ? `:is([${a}="${value}"], :not([${a}]))` : `[${a}="${value}"]`;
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
const focusedAt = (c, when, t) => { const ps = pseudoClasses(t); return Object.entries(c.props).some(([k, p]) => p.role === 'interaction' && drawsFocus(ps[when[k]])); };
/* Whether part `id` is a placed component the design keys as its box's focus ring (`<box>/focusRing`, the key from-code's
   ringKeyOf gives a box's own ring) at a focus combination: the ring the design draws there, never an outline (ringShape
   takes no placed component), so the box's own outline is off: only one placed out of the flow over the whole box, as
   ringShape takes a ring layer (its four edges one distance from the box's: the design keys it the box's ring and draws no outline there, whatever
   its inset), and shown at `when`; or, under any key and at any inset, one drawn at a focus alone whose own contract is a
   stroke stretched over the box (ringAlone, focusOnly; S3, 2026-12-23: a library's `Focus indicator`) (a visibility a prop or mode sets is no answer there); a small marker of that name, or a ring hidden there, leaves the outline on. Tested by test-to-code.mjs. */
export function placedRing(c, when, id, e, t = HOUSE, mains = NO_MAINS) {
  if (!(e && e.kind === 'instance' && e.parent && focusedAt(c, when, t)) || !(e.visible === undefined || e.visible === true)) return false;
  const x = e.absolute, edges = x ? [x.x, x.y, x.end, x.bottom] : [];
  if (e.position !== 'absolute' || !edges.every((v) => typeof v === 'number') || !edges.length) return false;
  const m = mains(e.component, e.key ?? null);
  if (unseen(m, e)) return false;
  if (id === `${e.parent === 'root' ? '' : `${e.parent}/`}focusRing`) return edges.every((v) => v === edges[0]);
  return ringAlone(m, e) && focusOnly(c, when, id, t);
}
/* Whether placed component `m`, at the props `e` gives it, is known to paint no stroke: hidden, at no opacity, or with a
   stroke 0 wide on every side. It rings nothing, so the browser's own outline stays (a keyboard user would have none). A
   width bound to a token, or a component the library does not hold, is not known to: it answers no. */
function unseen(m, e) {
  const root = m && atProps(m, e.with || {}).root;
  return e.opacity === 0 || !!root && (root.visible === false || root.opacity === 0 || (!!root.border && strokeWidths(root.border).every((w) => w === 0)));
}
/* Whether placed component `m` at the props `e` gives it is a ring by what it draws: a stroke and nothing else, stretched
   with the box it stands over. Read from its own contract, never its name; one the library does not hold is no ring. */
function ringAlone(m, e) {
  const k = e.constraints || {}, a = m ? atProps(m, e.with || {}) : {}, root = a.root;
  return k.horizontal === 'stretch' && k.vertical === 'stretch' && !!root && Object.keys(a).length === 1 && !!root.border && !root.background && !root.backgroundImage;
}
/* Whether part `id`, drawn at `when`, is drawn at none of the states that are no focus, the other props kept. */
function focusOnly(c, when, id, t) {
  const ps = pseudoClasses(t);
  return Object.entries(c.props).filter(([k, p]) => p.role === 'interaction' && drawsFocus(ps[when[k]]))
    .every(([k, p]) => p.values.filter((v) => !drawsFocus(ps[v])).every((v) => !expand(c, { ...when, [k]: v })[id]));
}
function ringShape(c, when, id, e, a, t) {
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
function ringBox(e, P, ring, t = HOUSE) {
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
    const invalid = (w) => (c.invalid || []).some((x) => Object.entries(x).every(([k, v]) => String(w[k]) === String(v)));
    for (const m of combinations(c).flatMap((m) => (focus({ ...D, ...m }) ? [m] : foci.filter(([k]) => !(k in m)).map(([k, v]) => ({ ...m, [k]: v }))))) {
      const when = { ...D, ...m };
      if (!focus(when) || invalid(when)) continue;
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
const lifted = (x) => (x.opacity != null && !(isNum(x.opacity) && x.opacity >= 1)) || !!x.rotation || (x.blend != null && x.blend !== CLEARED && blendToCss(x.blend) !== 'normal') || !!x.mask || x.flip === 'x' || x.flip === 'y' || x.paths != null;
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
const SIDES4 = ['top', 'end', 'bottom', 'start'];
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
  // and what the contract says of it; what its own component draws past its box is not read here, which needs the
  // library's mains: a known limit)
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

// whether the markup draws a layer as an element of its own: anything but a ring only pointer states add, each a ring
// there (to-markup's partsOf `ring`, read the same way)
function boxedSomewhere(c, id, t) {
  if (c.anatomy[id]) return true;
  const pointer = ([k, v]) => pointerAt(c, k, v);
  return (c.variants || []).some((v) => v.add && v.add[id] && (!Object.entries(v.when || {}).some(pointer) || !ringOf(c, v.when || {}, id, v.add[id], { ...c.anatomy, ...v.add }, t)));
}

// where a box out of the flow stands to cover another's border box: an absolute box is placed in its parent's padding
// box, so out past the border css.mjs draws as one (an inside stroke in the layout; any other is a shadow or an
// outline, which takes no room), side by side
const OVER = ['top', 'end', 'bottom', 'start'];
// whether css.mjs draws a box's stroke as its outline (all round, one width, outside beside no effect style, centred,
// or dashed), and whether it gives the box an outline at all: that, or a ring drawn as a box-shadow with its transparent
// outline beside it; either stands in the browser's focus outline. css.mjs's own reading (outlineOf), never a copy
const strokeOutline = (P) => outlineOf(P) === 'stroke';
const ownOutline = (P) => !!outlineOf(P);
/* The parts whose inside ring (a stroke inside, off the layout, all round at one width: css.mjs strokeChannel's 'inset')
   a child of theirs covers at some combination the contract draws: a child recorded at the box's whole extent on both
   axes, placed at its corner at the box's own size, or pinned to both edges (stretch, at 0 each side). Figma paints a
   frame's stroke over its children (tools/parity/adapt.mjs, INSIDE); an inset box-shadow paints under them (CSS
   Backgrounds 3 §7.1.3, with the box's background), so a logo filling an avatar hid its ring (report 80790276). There
   drawn repeats the ring over the children: the box's ::after, placed last and positioned, takes the box's own
   box-shadow (`inherit`), so every rule that writes the ring, the component's or an instance's override, reaches it, and
   the box keeps the one channel css.mjs draws it in. Chrome paints that ::after over a child in the flow and over one
   the sheet positions (measured headless 2026-12-17: the ring's colour 1px in from the edge both ways; the outline
   pulled in, the commit before, paints under a positioned child). A box with an effect style is left out: its
   box-shadow holds the shadow too, which the ::after would paint twice (left open, said in the commit). Decided from
   what the contract records alone: a child with no point or size recorded, or one in an auto layout's flow, is never
   taken to fill. Every box no child covers keeps its inset ring alone. Memoised per contract. Tested by test-to-code.mjs
   (the sheet) and test-from-code.mjs (the paint, and the reading back). */
const STROKES_COVERED = new WeakMap();
export function strokesCovered(c) {
  if (STROKES_COVERED.has(c)) return STROKES_COVERED.get(c);
  const out = new Set();
  // (only a contract where some layer records an inside stroke off the layout: the rest have nothing to judge)
  const inside = (b) => b && typeof b === 'object' && (b.align || 'inside') === 'inside' && !b.inLayout;
  const vs = c.variants || [];
  const any = Object.values(c.anatomy || {}).some((e) => e && inside(e.border)) || vs.some((v) => Object.values(v.add || {}).some((e) => e && inside(e.border)) || Object.entries(v.set || {}).some(([k, x]) => k.endsWith('.border') && inside(x)));
  if (any) {
    const D = variantDefaults(c);
    const fills = (x, P, at, size, end) => {
      const a = x.absolute || {}, k = (x.constraints || {})[at === 'x' ? 'horizontal' : 'vertical'];
      return a[at] === 0 && ((typeof x[size] === 'number' && x[size] === P[size]) || (k === 'stretch' && a[end] === 0));
    };
    const whens = [D, ...vs.map((v) => ({ ...D, ...(v.when || {}) }))];
    for (const when of whens) {
      const A = expand(c, when);
      for (const [id, P] of Object.entries(A)) {
        if (out.has(id) || !P || strokeChannel(P) !== 'inset') continue;
        if (Object.values(A).some((x) => x && x.parent === id && x.absolute && fills(x, P, 'x', 'width', 'end') && fills(x, P, 'y', 'height', 'bottom'))) out.add(id);
      }
    }
    // (a box with an effect style at any combination: its box-shadow is the shadow's too)
    for (const id of [...out]) if (whens.some((w) => { const P = expand(c, w)[id]; return P && P.shadow; })) out.delete(id);
  }
  STROKES_COVERED.set(c, out);
  return out;
}
function overBorder(P, edge = 0) {
  const b = P.border;
  const out = edge ? `-${edge}px` : '0';
  // (css.mjs's own reading: no paint draws nothing, a side its weight where no width says it, strokeWidths; one neither says, none)
  // (`edge`: that far past it, a ring layer's own edge, ringBox's layer)
  if (!b || b.color === undefined || (b.align || 'inside') !== 'inside' || !b.inLayout) return out;
  const W = strokeWidths(b);
  const at = W.map((x, i) => {
    if ((b.sides ? !b.sides[OVER[i]] : x === 0) || x === 0) return out;
    const v = x ?? (b.sides && typeof b.sides[OVER[i]] === 'number' ? b.sides[OVER[i]] : null);
    return v == null ? out : typeof v === 'number' ? `-${v + edge}px` : `calc(-1 * ${tokenNames.token(v)}${edge ? ` - ${edge}px` : ''})`;
  });
  return at.every((x) => x === out) ? out : at.join(' ');
}
/* That inset as a declaration, a length in it with where it comes from. */
const overStroke = (P, edge = 0) => { const v = overBorder(P, edge); return { v, ...(/\dpx/.test(v) && { note: edge ? MADE.ringEdge : MADE.overStroke }) }; };

// whether a box paints (a fill, a stroke, a shadow, a clip, a shape, a mask) in the base or any variant
const PAINTS = ['background', 'border', 'shadow', 'shape', 'mask', 'overflow', 'overflowDirection'];
// whether a box can be ringed by a box of its own in some combination: it paints somewhere, and a ring over it has
// corners somewhere that its own differ from
function ownable(c, id, t = HOUSE) {
  const vs = c.variants || [], adds = vs.flatMap((v) => Object.entries(v.add || {}));
  // (any part a variant adds under it, or moves there: a set can make one a ring after the add, as ringOf reads it
  // expanded; too many only writes a box that draws nothing)
  const rings = new Set([...adds.filter(([, e]) => e && e.parent === id).map(([k]) => k), ...vs.flatMap((v) => Object.entries(v.set || {}).filter(([k, x]) => k.endsWith('.parent') && x === id).map(([k]) => k.slice(0, -'.parent'.length)))]);
  const sets = (k) => vs.filter((v) => v.set && `${k}.radius` in v.set).map((v) => v.set[`${k}.radius`]);
  const R = [...rings].flatMap((k) => [...adds.filter(([j]) => j === k).map(([, e]) => e.radius), ...sets(k)]).filter((r) => r != null);
  // (the box's own corners in any combination, none among them where its base or an add says none)
  const Q = [(c.anatomy[id] || {}).radius, ...adds.filter(([j]) => j === id).map(([, e]) => e.radius), ...sets(id)];
  // (or where its own stroke can be drawn as its outline, whose ring then takes a box of its own)
  const strokes = [(c.anatomy[id] || {}).border, ...adds.filter(([j]) => j === id).map(([, e]) => e.border), ...vs.map((v) => (v.set || {})[`${id}.border`])].filter(Boolean);
  // (or, painted or not, where a ring there takes a box at its own edge against some corner of the box's, ringBox's layer)
  const layered = [...rings].some((k) => [...adds.filter(([j]) => j === k).map(([, e]) => e), ...sets(k).map((r) => ({ radius: r }))].some((e) => {
    const x = (adds.find(([j, f]) => j === k && f && f.absolute) || [])[1], clear = x && typeof x.absolute.x === 'number' ? -x.absolute.x : null;
    return clear !== null && [...Q, undefined].some((q) => ringBox({ radius: e.radius }, { radius: q }, { clear }, t).layer);
  }));
  return layered || (paintsAny(c, id) && (R.some((r) => Q.some((q) => q !== r)) || strokes.some((b) => strokeOutline({ ...(c.anatomy[id] || {}), border: b }))));
}
// (a stroke or style an instance clears, `none` (rules.mjs CLEARED), paints nothing; nor does a clip it stops, UNCLIPPED)
const paints = (v) => !!v && v !== CLEARED && v !== UNCLIPPED;
export const paintsAny = (c, id) => PAINTS.some((k) => [c.anatomy[id], ...(c.variants || []).map((v) => (v.add || {})[id])].some((e) => e && paints(e[k])) || (c.variants || []).some((v) => v.set && paints(v.set[`${id}.${k}`])));

// the boxes whose gap is below 0 in the base or any variant (rules.mjs: CSS says it as pull-backs); with `test` and
// `memo`, the boxes whose layout meets that test instead (insetting: a padding below 0)
const PULLS = new WeakMap(), INSETS = new WeakMap();
const gapBelow = (l, below) => l.gap != null && belowZero(l.gap, below);
// a flex layout with a side of padding below 0 (css.mjs says it as its children's margins: insetOf)
const padBelow = (l, below) => !!(l.padding && l.direction && l.direction !== 'grid' && SIDES4.some((k) => belowZero(l.padding[k], below)));
function everPulls(c, below, test = gapBelow, memo = PULLS) {
  const known = memo.get(c);
  if (known && known.below === below) return known.ids;
  const ids = new Set();
  const look = (id, l) => { if (l && test(l, below)) ids.add(id); };
  const kind = (id) => ((c.anatomy || {})[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean) || {}).kind;
  for (const [id, e] of Object.entries(c.anatomy || {})) look(id, e.layout);
  for (const v of c.variants || []) {
    for (const [id, e] of Object.entries(v.add || {})) look(id, e.layout);
    // a variant sets a layout whole (layers.mjs applies one level)
    for (const [f, x] of Object.entries(v.set || {})) { const m = /^(.+)\.layout$/.exec(f); if (m) look(m[1], x); }
  }
  // an instance's insides are its own sheet's
  for (const id of [...ids]) if (kind(id) === 'instance') ids.delete(id);
  memo.set(c, { below, ids });
  return ids;
}
/* The margins a child in the flow of box `p` says for p's padding below 0 (CSS has none: css.mjs `inset`): across the
   flow, both sides on every child; along it, the start on the first and the end on the last. Each side the box's padding
   where it is below 0, else 0, so a combination back to 0 or more unsets the base's. Tested by test-to-code.mjs. */
export function insetOf(p, first, last, below, lost = false) {
  const l = p.layout || {}, pad = l.padding || {}, row = !isColumn(l.direction);
  // (`lost`: a combination whose padding no margin says, insetLost: 0 for each, so the base's is unset there too)
  const at = (k) => (!lost && belowZero(pad[k], below) ? pad[k] : 0);
  const [crossA, crossB, mainA, mainB] = row ? [['margin-block-start', 'top'], ['margin-block-end', 'bottom'], ['margin-inline-start', 'start'], ['margin-inline-end', 'end']] : [['margin-inline-start', 'start'], ['margin-inline-end', 'end'], ['margin-block-start', 'top'], ['margin-block-end', 'bottom']];
  const out = { [crossA[0]]: at(crossA[1]), [crossB[0]]: at(crossB[1]) };
  if (first) out[mainA[0]] = at(mainA[1]);
  if (last) out[mainB[0]] = at(mainB[1]);
  return out;
}

/* Why part `id`'s padding below 0, in the anatomy `a` one combination of `c` draws, is not said by its children's margins
   (insetOf), or null where it is, or none is below 0: CSS has no padding below 0 (css-box-4 §3), so a box it cannot be
   moved onto its children for is drawn at 0 and said unread. { why, skip }: `skip`, the margins are not written there
   (they would be wrong: a wrapping flow's later lines, a rule several children share); else written, right where the
   child they stand on is shown. Tested by test-to-code.mjs. */
export function insetLost(c, a, id, below, mains = NO_MAINS) {
  const p = a[id], l = p && p.layout, pad = (l && l.padding) || {};
  const lows = SIDES4.filter((k) => belowZero(pad[k], below));
  if (!lows.length || !l.direction) return null;
  if (p.kind === 'instance') {
    // (an override of the placed component's own padding: its children are its own sheet's to lay out)
    const m = p.component && mains(p.component, p.key), R = m && (atProps(m, p.with) || {}).root, own = (R && R.layout && R.layout.padding) || {};
    return lows.some((k) => own[k] !== pad[k]) ? { why: 'on a placed component, whose children its own sheet lays out', skip: true } : null;
  }
  if (l.direction === 'grid') return { why: 'a grid, whose cells no child\'s margin moves', skip: true };
  if (isReversed(l.direction)) return { why: 'a reversed flow, whose first child stands at its end', skip: true };
  if (l.wrap) return { why: 'a wrapping flow, where a first or last child\'s margin reaches its own line only', skip: true };
  if (p.kind === 'slot') return { why: 'a slot, whose children share one rule', skip: true };
  const flow = Object.entries(a).filter(([, x]) => x && x.parent === id && !(leavesFlow(x.position) || x.absolute)).sort((x, y) => (x[1].order ?? 0) - (y[1].order ?? 0));
  if (!flow.length) return { why: 'no child in its flow to stand it as a margin', skip: true };
  const row = !isColumn(l.direction), ends = [[flow[0], row ? 'start' : 'top'], [flow[flow.length - 1], row ? 'end' : 'bottom']].filter(([, k]) => lows.includes(k));
  const copied = (k) => !!copyOf(c, k) || flow.some(([j]) => j !== k && copyOf(c, j) === k);
  if (ends.some(([[k]]) => copied(k))) return { why: 'its first or last in the flow one of several copies of a part, which share one rule', skip: true };
  // (a part a mode variable hides, css.mjs `visible`: in that mode the next one is first, and carries no margin)
  if (ends.some(([[, x]]) => typeof x.visible === 'string')) return { why: 'its first or last in the flow shown per mode by a variable, so in a mode that hides it the margin goes with it', skip: false };
  return null;
}

/* The nearest placed instance a part is inside, where none above it sits in a slot: the component whose own part it is
   (one placed inside another is reached through both: hostIn, chain). `sample`: one in a slot's sample too, a slot of
   this component's own above the instance (what it draws there while the caller passes nothing), never one below the
   instance nor one a placed instance holds (what this component puts in that one's slot: its fill's). */
function hostOf(a, id, sample = false) {
  let host = null;
  if ((a[(a[id] || {}).parent] || {}).kind === 'slot') return null;
  const own = (slot) => { for (let q = (a[slot] || {}).parent; q; q = (a[q] || {}).parent) if ((a[q] || {}).kind === 'instance') return false; return true; };
  for (let p = a[id] && a[id].parent; p; p = a[p] && a[p].parent) {
    if (!a[p]) return null;
    if (sample && a[p].kind === 'instance' && !host) host = p;
    if ((a[a[p].parent] || {}).kind === 'slot' && !(sample && host && own(a[p].parent))) return null;
    if (a[p].kind === 'instance' && !host) host = p;
  }
  return host;
}

/* Whether an icon inside a held component is one that component draws open (another library's, whose glyph it paints as
   a box: layers.mjs foreignOpened over the library `mains` keeps, heldOf); and the host a layer is that component's own
   part of: the held one above such an icon, else hostOf's. `sample`: through a slot's sample too, as hostOf. */
const openedAt = (a, icon, mains, sample = false) => { const h = hostOf(a, icon, sample), m = h && mains && mains.library && mains(a[h].component, a[h].key); return !!m && foreignOpened(m, mains.library).has(icon.slice(h.length + 1)); };
const hostThrough = (a, id, mains, sample = false) => { const near = hostOf(a, id, sample); return near && openedAt(a, near, mains, sample) ? hostOf(a, near, sample) : near; };
/* Every layer any combination records, as chain names it: the base's, else the first variant's that adds it (findAdded). */
const allOf = (c) => Object.assign({}, ...[...(c.variants || [])].reverse().map((v) => v.add || {}), c.anatomy);
/* Whether box `id` of the parts `a` is sized down by words in its flow, its own or a placed component's (`mains`, at the
   props it is placed at): true; false, it holds none, or they stand out of the flow, where no size of the box follows
   them; null, where something between cuts or scrolls what it holds at no height of its own, so the box's content is
   longer than the design shows it. Tested by test-to-code.mjs. */
export function wordsSize(a, id, mains, depth = 0) {
  if (depth > 32) return null;
  let out = false;
  for (const [k, x] of Object.entries(a)) {
    if (x.parent !== id || leavesFlow(x.position) || x.absolute) continue;
    const m = x.kind === 'instance' && mains && mains !== NO_MAINS && x.component ? mains(x.component, x.key) : null, R = m ? atProps(m, x.with) || {} : null;
    const e = R && R.root ? { ...R.root, ...x } : x;
    if (e.kind === 'text') { out = true; continue; }
    if (typeof e.height !== 'number' && (e.overflow === 'hidden' || SCROLLS.test(e.overflowDirection || ''))) return null;
    const inside = R ? wordsSize(R, 'root', mains, depth + 1) : wordsSize(a, k, mains, depth + 1);
    if (inside === null) return null;
    out ||= inside;
  }
  return out;
}
/* The frames whose markup holds a box for what scrolls, `[data-scroll]`, by id, each with its parts fixed in some variant,
   which stay outside that box: a frame of this component's own that scrolls in some variant and holds a part fixed in some
   variant beside one never fixed. CSS fixes a part to the box that contains it (css.mjs, `contain: layout` on the frame),
   and one inside a scroll container moves with what scrolls (css-overflow-3 §2.2), so the frame contains and its box
   scrolls (drawn). Never one inside a placed component (its own sheet's), a slot (its content is the caller's), a numbered
   copy or its first (they share one rule) or a field's box: said there (css.mjs `box.scrolls`). A limit: a frame that is
   itself the screen scrolls in its box too, never the page, as nothing in the design tells the two apart. Read by the
   markup (to-markup-build) and each selector (chain). Tested by test-to-code.mjs and test-to-markup.mjs. */
const SCROLL_BOXES = new WeakMap();
export function scrollBoxes(c) {
  // (kept under the settings it was read with, as turnedParts keeps its answer)
  const t = settingsOfContract(c), kept = SCROLL_BOXES.get(c);
  if (kept && kept.t === t) return kept.out;
  const ever = (f, is) => new Set([...[c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})].flatMap((a) => Object.entries(a).filter(([, e]) => e && is(e[f])).map(([id]) => id)),
    ...(c.variants || []).flatMap((v) => Object.entries(v.set || {}).filter(([k, x]) => k.endsWith(`.${f}`) && is(x)).map(([k]) => k.slice(0, -f.length - 1)))]);
  const out = new Map(), fixed = ever('position', (x) => x === 'fixed'), scrolls = fixed.size ? ever('overflowDirection', (x) => SCROLLS.test(x || '')) : new Set();
  if (scrolls.size) {
    const all = allOf(c), entry = entryOf(c), ids = Object.keys(all);
    const inside = (id) => { for (let p = all[id].parent, n = 0; p && all[p] && n < 64; p = all[p].parent, n++) if (all[p].kind === 'instance') return true; return false; };
    for (const id of scrolls) {
      if (!all[id] || all[id].kind !== 'container' || inside(id) || (entry && entry.box === id) || (id !== 'root' && (copyOf(c, id) || ids.some((k) => k !== id && copyOf(c, k) === id)))) continue;
      const kids = ids.filter((k) => all[k].parent === id), held = kids.filter((k) => fixed.has(k));
      if (held.length && held.length < kids.length) out.set(id, new Set(held));
    }
  }
  SCROLL_BOXES.set(c, { t, out });
  return out;
}
// (the step down to a part through its frame's scroll box, where it has one and the part is in it)
const scrollStep = (c, id) => { const B = scrollBoxes(c); if (!B.size) return ''; const e = allOf(c)[id], held = e && B.get(e.parent); return held && !held.has(id) ? '[data-scroll] > ' : ''; };
// (what a frame's scroll box carries of the frame's own: its overflow, how it lays out what scrolls, and the room round it)
const SCROLLED = /^(display|overflow|flex-direction|flex-wrap|(row-|column-)?gap|padding.*|(align|justify)-(items|content)|grid-(template|auto).*)$/;

/* A part turned a quarter, either way, in some combination, in its parent's flow, that this component draws itself (not a
   placed component's inside, a slot's sample, a numbered copy or a field's text): drawn inside a wrapper, `[data-turn]`.
   Figma keeps a turned node's own width and height and lays out its turned box (derive.cjs QUARTER: its sizing words
   said of its own axes); a transform lays out nothing (css-transforms-1 §3), so the wrapper takes the part's place in
   the flow, on the parent's axes, as a size container (css-contain-3 §4.1), and the part inside is drawn at its own
   size (cqw, cqh: css-contain-3 §6), centred and turned. Where a combination does not turn it a quarter, or one of its
   own sizes hugs (a box sized by what it holds cannot be a size container's), the wrapper is display: contents and the
   part turns in place as before. Read back by from-code.mjs (the wrapper's sizes, the part's own box).
   So too a part placed out of the flow, turned a quarter and stretched between its parent's edges on an axis: Figma
   applies its constraints on its parent's axes, so the parent's change grows its length there
   (figma-fact:turned-stretch-grows-length), where insets on the unturned box would grow its thickness. Its wrapper is
   placed instead (placedTurn), at the box Figma measures, and the part drawn inside it. */
export const quarter = (r) => typeof r === 'number' && Math.abs(Math.abs(r) - 90) < 0.01;
const TURNED = new WeakMap();
const placedPart = (e) => !!e && (leavesFlow(e.position) || !!e.absolute);
/* Whether a turned part's wrapper is a box where the part is `e` in a parent `up` (drawn writes it so; restacked stacks it
   as the child): turned a quarter in the parent's auto layout, neither own size hugging; or placed so (placedTurn). */
const sizedTurn = (v) => v === 'fill' || typeof v === 'number' || (typeof v === 'string' && v !== 'hug');
export const turnBoxed = (e, up) => quarter(e.rotation) && (placedPart(e) ? placedTurn(e) : !!(up && up.layout && up.layout.direction) && sizedTurn(e.width) && sizedTurn(e.height));
/* Whether a part placed out of the flow is drawn in its turn's wrapper, placed: turned a quarter, stretched between its
   parent's edges or scaled with it on an axis (Figma applies every constraint to the turned box on the parent's axes,
   figma-fact:turned-constraints-on-parent-axes: a share of the parent is the turned box's too), both own sizes numbers
   (its far edges are restated by them) and its point recorded. Where not, it is placed itself, as before (pinned or
   centred, its size never changes with the parent's). */
const GROWS = ['stretch', 'scale'];
export const placedTurn = (e) => quarter(e.rotation) && placedPart(e) && !!e.absolute && !!e.constraints && typeof e.width === 'number' && typeof e.height === 'number'
  && [e.constraints.horizontal, e.constraints.vertical].some((k) => GROWS.includes(k));
// a size's field on the other axis (`minWidth`, `minHeight`), any other field as it is
const acrossOf = (k) => k.replace(/^(width|height)$|(?<=^(?:min|max))(Width|Height)$/, (w) => ({ width: 'height', height: 'width', Width: 'Height', Height: 'Width' })[w]);
/* The box Figma measures for a part turned a quarter, as its wrapper is placed: the walk records its point as the turned
   box's corner (the snapshot's visual box) and derive its far edges by its own sizes (derive.cjs place: the parent's
   size less the point less its own width or height), so on the parent's axes its width is its own height and its far
   edges move by the difference. Inverse of from-code.mjs's turnedBack. */
export const turnedBox = (e) => {
  const d = e.width - e.height, at = { ...e.absolute };
  if (typeof at.end === 'number') at.end = +(at.end + d).toFixed(6);
  if (typeof at.bottom === 'number') at.bottom = +(at.bottom - d).toFixed(6);
  // (its own minimum and maximum too, on the swapped axis, as the flow's wrapper takes them)
  const bounds = Object.fromEntries(Object.keys(e).filter((k) => /^(min|max)/.test(k) && acrossOf(k) !== k && e[k] !== undefined).map((k) => [acrossOf(k), e[k]]));
  return { position: 'absolute', absolute: at, constraints: e.constraints, width: e.height, height: e.width, ...bounds };
};
/* The contract cut to what decides placedTurn for part `id`: it and the boxes above it, and of each variant what it adds,
   takes away or moves of those and sets of the fields placedTurn reads. So `combinations` of it are those of the props
   that say where the part stands, however many variants say it together, never the component's whole grid. */
const PLACING = ['rotation', 'position', 'absolute', 'constraints', 'width', 'height'];
function placingOf(c, id) {
  const vs = c.variants || [], chain = new Set([id]);
  // (every parent a record gives one of them, a set growing as it is walked)
  for (const x of chain) for (const p of [c.anatomy || {}, ...vs.map((v) => v.add || {})].map((a) => a[x] && a[x].parent).concat(vs.map((v) => (v.set || {})[`${x}.parent`]))) if (p) chain.add(p);
  const pick = (o, keep) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => keep(k)));
  const says = new Set([...PLACING.map((f) => `${id}.${f}`), ...[...chain].map((x) => `${x}.parent`)]), held = (k) => chain.has(k);
  const variants = vs.map((v) => ({ ...v, add: pick(v.add, held), remove: (v.remove || []).filter(held), set: pick(v.set, (k) => says.has(k)) }))
    .filter((v) => v.remove.length || Object.keys(v.add).length || Object.keys(v.set).length);
  return { props: c.props || {}, anatomy: pick(c.anatomy, held), variants, invalid: c.invalid };
}
/* Whether the contract draws some combination holding `m`: one the entries it never draws leave, over the props they name
   beside m's. */
function drawnSomewhere(c, m) {
  const left = (c.invalid || []).filter((w) => Object.entries(w).every(([k, x]) => !(k in m) || m[k] === x)).map((w) => Object.fromEntries(Object.entries(w).filter(([k]) => !(k in m))));
  return !left.length || combinations({ props: c.props || {}, variants: left.map((when) => ({ when })), invalid: left }).length > 0;
}
export function turnedParts(c) {
  // (kept per contract under the settings it was read with, as entryOf keeps its answer: settings recorded on it since
  // are read again)
  const t = settingsOfContract(c);
  if (TURNED.has(c) && TURNED.get(c).t === t) return TURNED.get(c).out;
  const all = allOf(c), ids = new Set(), out = new Set();
  for (const a of [c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) if (e && quarter(e.rotation)) ids.add(id);
  for (const v of c.variants || []) for (const [k, x] of Object.entries(v.set || {})) { const m = /^(.+)\.rotation$/.exec(k); if (m && quarter(x)) ids.add(m[1]); }
  // (placed in some combination: drawn in a wrapper only where a combination the contract draws places it turned and
  // stretched or scaled, placedTurn)
  const turnsPlaced = (id) => { const cut = placingOf(c, id); return combinations(cut).some((m) => { const e = expand(cut, m)[id]; return !!e && placedTurn(e) && drawnSomewhere(c, m); }); };
  const placedAt = (id) => ([c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})].some((a) => a[id] && (leavesFlow(a[id].position) || a[id].absolute))
    || (c.variants || []).some((v) => leavesFlow((v.set || {})[`${id}.position`]) || (v.set || {})[`${id}.absolute`]))
    && !turnsPlaced(id);
  const entry = entryOf(c);
  for (const id of ids) {
    if (id === 'root' || !all[id] || placedAt(id) || copyOf(c, id) || Object.keys(all).some((k) => k !== id && copyOf(c, k) === id)) continue;
    if (entry && [entry.value, entry.placeholder, entry.input].includes(id)) continue;
    let held = false;
    for (let p = all[id].parent; p && all[p]; p = all[p].parent) if (all[p].kind === 'instance' || all[p].kind === 'slot') { held = true; break; }
    if (!held) out.add(id);
  }
  TURNED.set(c, { t, out });
  return out;
}

/* The boxes of tree `a` holding `box`, the nearest first (css.mjs `above`); a root names no parent, never a part named so. */
const boxesOver = (a, box) => { const out = []; for (let p = box; p && p.parent && a[p.parent];) out.push(p = a[p.parent]); return out; };

/* What a text bound to a text property of `contract` shows: that property's default (css.mjs `words`, which says its
   white space from it); null for any other layer. Shared with to-markup, which says what an instance's override changes
   against the sheet this writes. */
export const wordsOf = (contract, x) => {
  const b = x && x.kind === 'text' && typeof x.content === 'string' && /^\{(.+)\}$/.exec(x.content), d = b && contract && contract.props && contract.props[b[1]] ? contract.props[b[1]].default : null;
  return typeof d === 'string' ? d : null;
};

/* A layer inside a placed instance against its component's own part at the instance's props: the declarations each
   writes, what differs, and what the component draws that the instance takes away; null where no part matches. */
function overrideOf(a, host, rel, m, mains, B = a, c = null, t = HOUSE) {
  if (!a[host]) return null;
  // the component as placed (swaps applied, as derive compares it); a layer derive dropped here (equal to the
  // component's) is matched by its name at the defaults (B), and draws as the component does
  const { M, back } = placedAs(a, host, m, mains), e = a[`${host}/${rel}`];
  // placed inside another placed component (a stop's dot in Stops): what that one draws there is the base, its own
  // override where it keeps one, else the inner component's part; never the inner one's alone, or the middle's rule
  // (painted over the inner's) would stand where this one goes back to the inner's value
  let mid = null;
  for (let p = a[host] && a[host].parent; p && !mid; p = a[p] && a[p].parent) if (a[p] && a[p].kind === 'instance') { const om = mains(a[p].component, a[p].key), OA = om && om.anatomy && atProps(om, a[p].with); const r2 = `${host.slice(p.length + 1)}/${rel}`; if (OA && OA[r2]) mid = { e: OA[r2], up: OA, of: om }; }
  const inner = M[placedOf(e ? a : B, host, M)[rel]];
  const own = mid ? { ...inner, ...mid.e } : inner, ownUp = mid ? mid.up : M;
  if (!own || !inner) return null;
  // (a bound text's words from the contract whose property it names: the host's for its own layer, the middle
  // component's where it binds the part, else the placed component's, as for a name the host has no property for; `c`, the host)
  // (the placed part's own words: what it shows at the instance's props, a literal there, else its binding's default; the
  // middle component's are read at its instance's props (atProps), so a binding left there names no property it has)
  const lit = (x) => (x && typeof x.content === 'string' && !/^\{.+\}$/.test(x.content) ? x.content : null);
  let placed = null;
  const ownWords = lit(own) ?? (mid && mid.e.content !== undefined ? null : wordsOf(m, own)), wordsAt = (x) => (x === own ? ownWords : x === e || x === placed ? wordsOf(c, e) ?? ownWords : wordsOf(m, x));
  // (the parent's border, and its size where it states a number: a part scaled in it is that share of it, so a glyph the
  // instance draws at its own size, the component's scaled, is the same share as the component's, never an override)
  const num = (v) => (typeof v === 'number' ? v : null);
  const ctx = (x, par) => ({ root: false, holds: holds(x.kind), row: !par || !isColumn((par.layout || {}).direction), reversed: !!par && isReversed((par.layout || {}).direction), wrap: !!(par && par.layout && par.layout.wrap), flow: !!(par && par.layout && par.layout.direction), grid: !!(par && par.layout && par.layout.direction === 'grid'), anchors: false, box: par ? { width: num(par.width), height: num(par.height), border: borderBox(par) } : null, pull: null, words: wordsAt(x), up: par, above: boxesOver(par === ownPar ? ownUp : a, par) });
  // a nested instance is placed, never restyled here: where it sits and how big (PLACED), as any placed instance
  // (and its own styling over its component's root, drawn whole on both sides: an override set on the nested instance itself)
  // (a vector the placed component's markup draws as an SVG of its paths, vectorSvgOf: its fill and stroke the path's here too)
  const mk = placedOf(e ? a : B, host, M)[rel], vector = !!mk && vectorSvgOf(m, (back || {})[mk] || mk, placedSettings(m, mains, t));
  // (a part the placed component draws in a placed turn's wrapper (placedTurn): its sizes are the wrapper's, which reads
  // its size hooks, on the parent's axes (turnedBox), so a resize reaches the box that lays it out, never the part alone)
  const SIZE = /^(min-|max-)?(inline|block)-size$/, turnedSizes = placedTurn(own);
  // (`lacking`: what the last part read holds that the contract does not record)
  let lacking = [], last = null;
  const plain = (x, par) => {
    const d = declarations(x, { ...ctx(x, par), vector: vector && x.kind !== 'instance' }, namesFor(placedSettings(m, mains, t)));
    lacking = d.unstated ? d.unstated.gaps : []; last = d;
    return x.kind === 'instance' ? placedDecls(x, ctx(x, par), mains, e && e.kind === 'instance' ? e : x, placedSettings(m, mains, t)) : d.decls;
  };
  const styled = (x, par) => (turnedSizes && x.kind !== 'instance'
    ? [...plain(x, par).filter(([p]) => !SIZE.test(p)), ...declarations(turnedBox(x), ctx(x, par), namesFor(placedSettings(m, mains, t))).decls.filter(([p]) => SIZE.test(p))]
    : plain(x, par));
  const ownPar = mid ? ownUp[mid.e.parent] : M[own.parent];
  let theirs = new Map(styled(own, ownPar).map(([p, v]) => [p, v]));
  const ownRead = last;
  // (an instance this component puts there in place of the recorded one: what a sheet really draws on it, never the whole
  // record of the one it replaces, whose component's sheet is not there. Its own component's root; and, where it takes the
  // recorded one's name, where the holder places that and what it overrides on it. One passed for a placeholder drawing
  // takes this component's name (passedAsContent), so no rule of the holder's reaches it, its place among them. Replaced
  // is told by folder, as hookFrom does, since two components may share a name; and the collections this component's layer
  // binds from are its own override, never that root's)
  const there = e && e.kind === 'instance' && own.kind === 'instance' && mains(e.component, e.key ?? null);
  const passed = !!there && !(mid && mid.e.component === e.component) && passedAsContent(m, (back || {})[mk] || mk, e, mains.library);
  const ownMain = there && mains(own.component, own.key ?? null);
  if (passed || (ownMain && folderOfC(ownMain) !== folderOfC(there))) {
    const whole = new Map(placedDecls({ ...e, ...Object.fromEntries([...OWN, 'collections'].map((f) => [f, undefined])) }, ctx(e, ownPar), mains, e, placedSettings(m, mains, t)).filter(([p]) => !PLACED.test(p)));
    if (!passed) for (const [p, v] of [...[...theirs].filter(([q]) => PLACED.test(q)), ...ownOverride(own, ctx(own, ownPar), mains, t).changed]) whole.set(p, v);
    theirs = whole;
  }
  if (!e) return { mine: [...theirs], theirs, removed: [], changed: [], gaps: [], limits: [] };
  // the instance lays its insides out as its component's root does, where it states no layout of its own
  // where a layer sits inside a placed component is never the instance's to change (figma-fact:no-nested-position-override; Figma's help, "Apply changes to
  // instances": no override of the position of any layer within the component, its constraints or its order): neither
  // what a record says of it is written, nor what it leaves out (derive keeps no place for a layer two deep) unset
  // (one passed in stands where no rule of that component's places it: its place is written with it)
  const fixed = (p) => !passed && /^(position|inset.*|top|right|bottom|left|translate|order|z-index)$/.test(p);
  // (styled at the component's place too, which the instance cannot change: a glyph scaling both ways, drawn at the
  // instance's size, is then the same share of its box as the component's)
  placed = { ...e }; for (const f of ['position', 'absolute', 'constraints']) { if (own[f] !== undefined) placed[f] = own[f]; else delete placed[f]; }
  // (its parent's size the instance's own: one that fills is drawn at no number known here, so a part it draws narrower
  // keeps its own length; one that states none is at its component's, as Figma draws it, so a part scaling with it keeps
  // the component's share)
  // (a part the instance states by both edges on an axis the component scales with it, its near offset
  // and far edge together with its size the parent's, is the whole of the parent there however it is sized, so that sum is
  // the parent's size: a share of it, the component's own, where the parent's own is no number, a fill)
  const flush = (k, near, far) => { const at = e.absolute || {}, sc = (own.constraints || {})[k === 'width' ? 'horizontal' : 'vertical'] === 'scale'; return sc && [at[near], at[far], e[k]].every((v) => typeof v === 'number') ? +(at[near] + e[k] + at[far]).toFixed(6) : null; };
  const parent = e.parent === host ? { ...M.root, ...a[host], layout: (a[host] || {}).layout || M.root.layout } : a[e.parent];
  const wholes = e.parent === host ? Object.fromEntries([['width', 'x', 'end'], ['height', 'y', 'bottom']].map(([k, n, f]) => [k, typeof parent[k] === 'number' ? null : flush(k, n, f)]).filter(([, v]) => v !== null)) : {};
  const mine = styled(placed, { ...parent, ...wholes }).filter(([p]) => !fixed(p));
  // (what the instance changes here that the contract does not record: a gap, the component's own value standing)
  const gaps = lacking.filter((g) => JSON.stringify(placed[gapField(g)]) !== JSON.stringify(own[gapField(g)]));
  // (what it changes that CSS cannot say; which component is placed, its key and props, are the markup's)
  const limits = limitsOf(last, ownRead, (f) => !/^(key|component|with|swappedBy)$/.test(f) && JSON.stringify(placed[f]) !== JSON.stringify(own[f]));
  mine.push(...stands(theirs, gaps, new Set(mine.map(([p]) => p)), own, (x) => styled(x, ownPar)));
  const said = new Set(mine.map(([p]) => p));
  // (nor what the component's paths draw, its mask or clip, where the record states no paths: a drawing's geometry is its
  // own, which a record of the layer, a swapped-in drawing's among them, states none of; its mask never emptied there,
  // a checkbox's check and minus drawn as solid boxes, S2 M2 review)
  const geometry = (p) => !e.paths && /^(mask|clip-path)$/.test(p);
  const removed = [...theirs.keys()].filter((p) => !said.has(p) && !fixed(p) && !geometry(p));
  return { mine, theirs, removed, gaps, limits, changed: [...mine.filter(([p, v]) => theirs.get(p) !== v), ...removed.map((p) => [p])] }; // (unlike ownOverride below, whose changed list carries 'unset': here a dropped one is only named, as its 'unset' is written from `removed` at the caller)
}

/* What a mark (an instance the library does not hold) that keeps room about its glyph (its layout's padding) declares
   so the glyph sits inside that room: the glyph's paint kept to the content box; and where the mark hugs, its content box
   at least the size of the glyph the design draws in it (its one child's: min sizes over a content box, never a pseudo
   element an icon font may draw its glyph in), so it is as big as the frame, the padding round it, and still hugs.
   `a`: the combination's anatomy. Tested by test-to-code.mjs and test-from-code.mjs. */
export function markRoom(e, a, id) {
  const pad = (e.layout || {}).padding;
  if (!pad || !Object.values(pad).some((v) => v && v !== 0)) return null;
  const decls = [['background-origin', 'content-box'], ['background-clip', 'content-box'], ['mask-origin', 'content-box'], ['mask-clip', 'content-box']];
  const kids = Object.values(a).filter((x) => x && x.parent === id);
  const g = kids.length === 1 ? kids[0] : null;
  const sized = [['width', 'min-inline-size'], ['height', 'min-block-size']].filter(([k]) => (e[k] === undefined || e[k] === 'hug') && e[k === 'width' ? 'minWidth' : 'minHeight'] === undefined && g && typeof g[k] === 'number');
  if (sized.length) decls.push(['box-sizing', 'content-box'], ...sized.map(([k, prop]) => [prop, rem(g[k])]));
  return { decls };
}

/* A component's root `R` with an instance's own styling `x` over it: its OWN fields, and the collection its own layer
   binds each name from over the root's (a fill rebound to another collection's variable of that name is the instance's
   override, derive's ownStyling, so it is named by the instance's record, never the root's). */
const ownOver = (R, x) => {
  const own = Object.fromEntries(OWN.filter((f) => x[f] != null).map((f) => [f, x[f]]));
  return { ...R, ...own, ...((R.collections || x.collections) && { collections: { ...(R.collections || {}), ...(x.collections || {}) } }) };
};

/* A placed instance's declarations drawn whole: where it sits and how big (PLACED), and its own styling over its
   component's root at its props (derive's ownStyling keeps on an instance only a field that differs from that root: a
   fill, stroke or layout set on the instance itself, an override), said as that root with those fields over it; only
   PLACED where the library does not hold the component. `ctx` is the instance's own (where it sits); `at`, the instance
   whose component and props give the root (the record compared with, so a nested instance's other props, which its own
   sheet draws, never read as an override). */
function placedDecls(x, ctx, mains, at = x, t = HOUSE) {
  const m = at.component && mains(at.component, at.key), R = m && atProps(m, at.with).root;
  // (the instance's own box in the sheet it is placed by, `t`'s; its component's root by that component's library's)
  const all = declarations(x, ctx, namesFor(t)).decls, placed = all.filter(([p]) => PLACED.test(p));
  // (one the store does not hold, an icon of another library, has no sheet to draw its box: all it states is its own,
  // its layout too, the room about its glyph, as drawn writes it on such a mark)
  if (!m && at.component && mains && mains !== NO_MAINS) return declarations(x, { ...ctx, holds: true }, namesFor(t)).decls;
  if (!R) return placed;
  const whole = ownOver(R, x);
  return [...placed, ...declarations(whole, { ...ctx, holds: holds(R.kind), words: wordsOf(m, whole) }, namesFor(placedSettings(m, mains, t))).decls.filter(([p]) => !PLACED.test(p))];
}

/* What a component draws from each field an override of it has a gap on, `[property, its own value]`: written nowhere by the
   override (`said`), it stands, never unset for a value nobody recorded. `own` the component's part, `read` its declarations. */
const stands = (theirs, gaps, said, own, read) => [...new Set(gaps.map(gapField))].flatMap((f) => {
  const rest = new Set(read({ ...own, [f]: undefined }).map(([p]) => p));
  return read(own).map(([p]) => p).filter((p) => !rest.has(p) && !said.has(p) && theirs.has(p)).map((p) => [p, theirs.get(p)]);
});

/* An instance's own styling against its component's root at its props: what it writes that the root does not (or
   unsets), each beside the root's own value (`theirs`), so a combination where the instance no longer overrides a
   property the base rule writes says the component's own value. `gaps`: what its own fields hold that the contract does not
   record, not written. */
function ownOverride(x, ctx, mains, t = HOUSE) {
  const m = x.component && mains(x.component, x.key), R = m && atProps(m, x.with).root;
  if (!R) return { changed: [], theirs: new Map(), whys: new Map(), gaps: [], limits: [] };
  const read = (y) => declarations(y, { ...ctx, holds: holds(R.kind), words: wordsOf(m, y) }, namesFor(placedSettings(m, mains, t)));
  const styled = (d) => d.decls.filter(([p]) => !PLACED.test(p));
  const root = read(R), theirs = new Map(styled(root)), whole = read(ownOver(R, x)), mine = new Map(styled(whole));
  // (each value's note, why it is no token, goes with it: `whys` the root's own)
  const notes = (d) => new Map(styled(d).map(([p, , note]) => [p, note])), whys = notes(root), own = notes(whole);
  const gaps = (whole.unstated ? whole.unstated.gaps : []).filter((g) => OWN.includes(gapField(g)) && x[gapField(g)] != null);
  for (const [p, v] of stands(theirs, gaps, new Set(mine.keys()), R, (y) => styled(read(y)))) mine.set(p, v);
  const limits = limitsOf(whole, root, (f) => OWN.includes(f) && x[f] != null);
  return { theirs, whys, gaps, limits, changed: [...[...mine].filter(([p, v]) => theirs.get(p) !== v).map(([p, v]) => [p, v, own.get(p)]), ...[...theirs.keys()].filter((p) => !mine.has(p)).map((p) => [p, 'unset'])] };
}

/* The properties an instance's own styling overrides at any combination that places it (the defaults', and each
   variant's that adds it or sets a field of it, at the defaults' other values): each combination says every one, its
   override or its component's own value, so no rule of another combination's reaches it, nor an `unset` the cascade
   would write where one drops it (which would undo the component's own value). */
/* The properties any combination overrides on a part inside a placed component (its own differing from the
   component's there): at the defaults and at each variant that adds or sets the part. */
const EVER_IN = new WeakMap();
export function everInside(c, id, mains, t = HOUSE) {
  // (per library and per settings, as restacked: a gap token's value is the settings')
  const byLib = EVER_IN.get(c) || new WeakMap(); EVER_IN.set(c, byLib);
  const bySet = byLib.get(mains) || new Map(); byLib.set(mains, bySet);
  const memo = bySet.get(t) || new Map(); bySet.set(t, memo);
  if (memo.has(id)) return memo.get(id);
  const ps = new Set(), d = variantDefaults(c), B = expand(c, d);
  for (const when of [d, ...(c.variants || []).filter((v) => (v.add || {})[id] || Object.keys(v.set || {}).some((k) => k.startsWith(`${id}.`))).map((v) => ({ ...d, ...v.when }))]) {
    const a = expand(c, when), host = a[id] && hostThrough(a, id, mains, true), m = host && a[host].component && mains(a[host].component, a[host].key);
    const over = m && overrideOf(a, host, id.slice(host.length + 1), m, mains, B, c, t);
    if (over) for (const [p, v] of over.mine) if (over.theirs.get(p) !== v) ps.add(p);
    // (and what it takes away, unset there: a fixed size unsets the fill's flex, which a later fill says again)
    if (over) for (const p of over.removed) ps.add(p);
  }
  memo.set(id, ps);
  return ps;
}
const EVER = new WeakMap();
export function everOverrides(c, id, mains, ctx, t = HOUSE) {
  // (per library too: the same contract read against another set of mains overrides otherwise)
  const byLib = EVER.get(c) || new WeakMap(); EVER.set(c, byLib);
  const bySet = byLib.get(mains) || new Map(); byLib.set(mains, bySet);
  const memo = bySet.get(t) || new Map(); bySet.set(t, memo);
  if (memo.has(id)) return memo.get(id);
  const ps = new Set(), d = variantDefaults(c);
  for (const when of [d, ...(c.variants || []).filter((v) => (v.add || {})[id] || Object.keys(v.set || {}).some((k) => k.startsWith(`${id}.`))).map((v) => ({ ...d, ...v.when }))]) {
    const x = expand(c, when)[id];
    if (x && x.kind === 'instance') for (const [p] of ownOverride(x, ctx, mains, t).changed) ps.add(p);
  }
  memo.set(id, ps);
  return ps;
}

/* The colour a placed component draws the glyph of an icon it places in (its part at `rel` inside the instance at
   `host`): that part's own glyph's, else the icon's component's own at the props it is given, as { token, cols }, the
   collections the layer that binds it records (what names the token, tokenNames.at); null for none. */
function placedGlyph(a, host, rel, m, mains) {
  const { M } = placedAs(a, host, m, mains), at = placedOf(a, host, M)[rel], part = at && M[at];
  if (!part || part.kind !== 'instance') return null;
  const g = Object.values(M).find((x) => x && x.parent === at && x.kind === 'graphic');
  if (g) return typeof g.background === 'string' ? { token: g.background, cols: g.collections || null } : null;
  return ownGlyphOf(mains, part.component, part.key, part.with);
}

/* The layers recorded inside a placed instance, each matched to the part of its component it is (layers.mjs placedMatch).
   What each match leaves unsure is said once for the contract, pickedByPlace, for the sheet and the markup alike. */
const placedOf = (a, host, M) => innerMatch(a, host, M).match;
/* The combinations of a contract's props that draw what is inside the instance at `host` in different ways, none the contract
   never draws (`invalid`, drawnSomewhere): of the props whose layers add, remove or place a part there or change what is placed,
   the values those layers name, the default and one no layer names (any other draws as that one); one for each set of those
   layers that holds, found a prop at a time so that values no layer tells apart are never multiplied. Past MANY such sets (props
   that each move a layer of their own), those with up to THREE props off their default alone: a pick takes the layer, what
   places it and one beside it. → { ways, past }, `past` true where some were left so. */
// (what a match reads of a part, layers.mjs placedMatch and derive's placedAs: its style moves no match, nor does the host's
// own place)
const MATCHED_BY = new Set(['kind', 'parent', 'order', 'component', 'key', 'with', 'asset']), PLACED_BY = new Set(['kind', 'component', 'key', 'with']), MANY = 1024, THREE = 3;
export function combosAt(c, host) {
  const inside = (k) => k === host || k.startsWith(`${host}/`);
  const moves = (k) => { const [id, f] = k.split('.'); return inside(id) && (id === host ? PLACED_BY : MATCHED_BY).has(f); };
  const vs = (c.variants || []).filter((v) => [...(v.remove || []), ...Object.keys(v.add || {})].some(inside) || Object.keys(v.set || {}).some(moves));
  const d = variantDefaults(c), by = new Map(), whens = [...vs.map((v) => v.when || {}), ...(c.invalid || [])];
  for (const k of new Set(vs.flatMap((v) => Object.keys(v.when || {})))) by.set(k, new Set([d[k], ...whens.filter((w) => k in w).map((w) => w[k])]));
  for (const [k, xs] of by) { const q = (c.props || {})[k] || {}, other = (q.type === 'boolean' ? [true, false] : q.values || []).find((x) => !xs.has(x)); if (other !== undefined) xs.add(other); }
  // (each way so far by the layers and the undrawn combinations that can still hold in it: two alike in those go on alike)
  let ways = [{ w: {}, on: whens.map((_, i) => i), off: 0 }], past = false;
  for (const [k, xs] of by) {
    const next = new Map();
    for (const { w, on, off } of ways) for (const x of xs) {
      const still = on.filter((i) => !(k in whens[i]) || whens[i][k] === x), n = off + (x === d[k] ? 0 : 1), had = next.get(still.join());
      if (!had || had.off > n) next.set(still.join(), { w: { ...w, [k]: x }, on: still, off: n });
    }
    ways = [...next.values()];
    if (ways.length > MANY) { const near = ways.filter((x) => x.off <= THREE); past ||= near.length < ways.length; ways = near; }
  }
  const out = new Map();
  for (const { w, on } of ways) { const sig = on.filter((i) => i < vs.length).join(); if (!out.has(sig) && drawnSomewhere(c, w)) out.set(sig, { ...d, ...w }); }
  return { ways: [...out.values()], past };
}
/* The layers of a contract inside a placed component that are taken for one of its parts by their place where more than one
   could be meant (layers.mjs placedMatch, `unsure`), at every combination that draws them another way (combosAt): what the sheet
   and the markup say in `assisted`. One layers.mjs opens as such a pick (takenByPlace, read over all the component's variants) is
   said where no combination here matches it at all: matched at the props it is placed with, that match is the answer. As the
   sheet's `assisted`: { 'by-place': [part id], 'by-place-past': [the instances combosAt left some ways of] }, each where there is any.
   Tested by test-placed-match.mjs. */
export function pickedByPlace(c, library = {}, mains = heldOf(library || {})) {
  if (!c.anatomy) return {};
  const out = new Set(), cut = new Set(), met = new Set(), o = openForeign(c, library), vs = o.variants || [];
  // (an instance in the base, in any variant that adds it, or where a variant's set makes it one)
  const drawn = [o.anatomy, ...vs.map((v) => v.add || {})].flatMap(Object.entries), all = drawn.map(([id]) => id);
  const hosts = new Set([...drawn.filter(([, e]) => e && e.kind === 'instance').map(([id]) => id), ...vs.flatMap((v) => Object.entries(v.set || {})).filter(([k, x]) => x === 'instance' && k.endsWith('.kind')).map(([k]) => k.slice(0, -5))]);
  for (const h of hosts) if (all.some((k) => k.startsWith(`${h}/`))) { const { ways, past } = combosAt(o, h); if (past) cut.add(h); for (const w of ways) {
    const a = expand(o, w), e = a[h], m = e && e.kind === 'instance' && Object.keys(a).some((k) => k.startsWith(`${h}/`)) && mains(e.component, e.key);
    if (!m) continue;
    const { match, unsure } = innerMatch(a, h, placedAs(a, h, m, mains).M);
    for (const r of Object.keys(match)) met.add(`${h}/${r}`);
    for (const r of unsure) out.add(`${h}/${r}`);
  } }
  for (const id of takenByPlace(c, library)) if (!met.has(id)) out.add(id);
  return { ...(out.size && { 'by-place': [...out].sort() }), ...(cut.size && { 'by-place-past': [...cut].sort() }) };
}

/* Whether a part is inside a placed component this library holds, so named as that component's own: a part of it at
   any props the instance is placed with (a status icon's Warning--filled at Failed, though another variant places it
   at Warning alt, which draws none). */
// (one answer per contract, library, part and reading, as copyOf keeps its)
const HOST_IN = new WeakMap();
const hostIn = (c, id, mains, copies = false, sample = false) => {
  const byLib = HOST_IN.get(c) || new WeakMap(); HOST_IN.set(c, byLib);
  const lib = mains || NO_MAINS, memo = byLib.get(lib) || new Map(); byLib.set(lib, memo);
  const k = `${copies ? 1 : 0}${sample ? 1 : 0}${id}`;
  if (!memo.has(k)) memo.set(k, hostInNow(c, id, mains, copies, sample));
  return memo.get(k);
};
const hostInNow = (c, id, mains, copies = false, sample = false) => { const a = allOf(c); const h = sample ? hostOf(a, id, sample) : hostThrough(a, id, mains), m = h && a[h].component && mains(a[h].component, a[h].key);
  if (!m || (!copies && (copyOf(c, h) || Object.keys(a).some((k) => k !== h && copyOf(c, k) === h))) || (hostOf(a, h, sample) && !hostIn(c, h, mains, copies, sample))) return false;
  const withs = [a[h].with, ...(c.variants || []).flatMap((v) => [((v.add || {})[h] || {}).with, (v.set || {})[`${h}.with`]])].filter((w, i) => i === 0 || w);
  // (or among what the combination that draws the part draws alone: a base part beside a layer another combination draws
  // in its place, a picker's chevron and the clear icon at rest, matched there; drawnWhere), by the component placed
  // there, which that combination may swap to another (a status icon's Error, a component of its own, holding Error--filled)
  const at = drawnWhere(c, id), atM = at && at[h] && ((at[h].component && mains(at[h].component, at[h].key)) || m);
  return withs.some((w) => !!placedOf(a, h, placedAs({ ...a, [h]: { ...a[h], with: w } }, h, m, mains).M)[id.slice(h.length + 1)])
    || !!(atM && placedOf(at, h, placedAs(at, h, atM, mains).M)[id.slice(h.length + 1)]); };
/* The anatomy of the combination that draws a part: the defaults' for a base part, else that of the first variant adding
   it (expand); null where neither draws it. */
const drawnWhere = (c, id) => { const adds = (c.variants || []).find((v) => !v.combination && v.add && v.add[id]); const at = adds ? expand(c, { ...variantDefaults(c), ...adds.when }) : c.anatomy[id] ? expand(c, variantDefaults(c)) : null; return at && at[id] ? at : null; };

/* Each part's declarations at one combination, as a map property → value (with its note). */
// no store given: what a placed component draws is not known, so none is taken to be missing from it
const NO_MAINS = () => null;
/* A part's place among its siblings in an expanded anatomy: by order, a tie kept in the order they are listed (to-figma
   ranked, the compare's rule), 0 first. */
// (whether a box's flow holds one child or none at any combination the sheet draws (combinations, as selfCheck walks
// them); then its children say their place by order wherever it is restacked, every combination alike, as their
// z-index is said, so no rule layered over another leaves one child of it with an order and one without)
const LONE = new WeakMap();
/* Every combination the sheet draws (combinations) with its anatomy whole, as expand draws it, once per contract: each
   distinct anatomy drawn once (drawnOnce) and only read. restacked and loneSomewhere each drew them all. */
const EVERY = new WeakMap();
function everyCombination(c) {
  if (!EVERY.has(c)) { const D = variantDefaults(c), draw = drawnOnce(c); EVERY.set(c, combinations(c).map((m) => ({ when: m, whole: draw.expand(c, { ...D, ...m }) }))); }
  return EVERY.get(c);
}
// (a box inside a placed component, at `host`: its flow holds that component's own children too, the component each
// combination places there (mains) at the props it is placed at (placedAs), wherever this contract draws them or leaves
// them unsaid, as a part a variant adds only where it restyles it; a layer the holder lists, renamed or not, is the part
// it matches (placedOf), so one its base lists and a combination does not draw is taken away there, and a host a
// combination opens or leaves out places none: an order written on a box thought lone moves the placed component's
// own parts and what paints on top, browser-fact:flex-order-sorts-layout-and-paint)
function loneSomewhere(c, box, host = null, mains = NO_MAINS) {
  if (!LONE.has(c)) LONE.set(c, { drawn: [...new Set(everyCombination(c).map((x) => x.whole))], byMains: new WeakMap() });
  const memo = LONE.get(c);
  if (!memo.byMains.has(mains)) memo.byMains.set(mains, new Map());
  const boxes = memo.byMains.get(mains), key = host ? `${box}\0${host}` : box;
  if (!boxes.has(key)) {
    const out = (y) => leavesFlow(y.position) || !!y.absolute;
    const rel = host && (box === host ? 'root' : box.slice(host.length + 1)), listed = Object.keys(c.anatomy || {}).filter((k) => k.startsWith(`${host}/`));
    // (the placed component's own children in the box's flow that no layer here matches, the holder leaving them unsaid;
    // Infinity where this combination places a component the library does not hold, whose children are not known)
    const own = (A) => {
      const e = host && A[host], m = e && e.kind === 'instance' && e.component && mains(e.component, e.key);
      if (!m) return e && e.kind === 'instance' ? Infinity : 0;
      // (the parts the layers here match, those this combination draws and those the base lists that it does not)
      const inner = { ...Object.fromEntries(listed.map((k) => [k, c.anatomy[k]])), ...Object.fromEntries(Object.keys(A).filter((k) => k.startsWith(`${host}/`)).map((k) => [k, A[k]])) };
      const { M } = placedAs(A, host, m, mains), match = placedOf(inner, host, M), at = rel === 'root' ? 'root' : match[rel];
      if (!at) return 0;
      const taken = new Set(Object.values(match));
      return Object.entries(M).filter(([k, y]) => k !== 'root' && y && (y.parent || 'root') === at && !out(y) && !taken.has(k)).length;
    };
    // (a box is lone only where no combination drawing it holds a child the holder leaves unsaid, or children not known: an
    // order goes on the parts the holder draws alone, so an unsaid child left at order 0 would jump to the front; such a box
    // keeps the placed component's own stacking, as its own sheet draws it)
    const drawsIt = memo.drawn.filter((A) => !!A[box]), kids = (A) => Object.values(A).filter((y) => y.parent === box && !out(y)).length;
    boxes.set(key, drawsIt.every((A) => own(A) === 0) && drawsIt.some((A) => kids(A) < 2));
  }
  return boxes.get(key);
}
function rankIn(a, id) {
  const up = a[id].parent, sibs = Object.keys(a).map((k, i) => [k, a[k].order ?? 0, i]).filter(([k]) => a[k].parent === up);
  return sibs.sort((x, y) => x[1] - y[1] || x[2] - y[2]).findIndex(([k]) => k === id);
}
// its place in paint, bottom first, from 1: its rank, or the reverse where its parent stacks first on top (firstOnTop)
function paintRankIn(a, id) {
  const up = a[id].parent, n = Object.values(a).filter((x) => x.parent === up).length, r = rankIn(a, id);
  return ((a[up] || {}).layout || {}).firstOnTop ? n - r : r + 1;
}
/* The one glyph of another library's icon drawn open (layers.mjs openForeign: its frame `foreign`), at `id` in anatomy `A`,
   saying only its colour beside the box it scales in (glyphOnly), a colour token or none: its colour is the icon's own,
   written as color on the icon's element while the glyph paints currentColor, as a closed icon's is (heldGlyph). A project
   renders such an icon as its own drawing in currentColor (an svg), never the glyph's box; to-markup's box takes it too. */
const openGlyph = (A, id) => {
  const e = A[id], P = e && A[e.parent];
  return !!e && e.kind === 'graphic' && !!P && P.foreign === true && glyphOnly(e) && Object.values(A).filter((x) => x && x.parent === e.parent).length === 1
    && (typeof e.background === 'string' || (e.background == null && e.fillStyle == null));
};
/* The one glyph of another library's icon a swap drives, drawn open as that swap's fallback (layers.mjs openForeign's
   `fallback`), painted with a colour token, that says more than its colour (openGlyph's otherwise). */
const fallbackGlyph = (A, id) => {
  const e = A[id], P = e && A[e.parent];
  return !!e && e.kind === 'graphic' && !!P && P.foreign === true && P.fallback === true && !openGlyph(A, id) && typeof e.background === 'string' && Object.values(A).filter((x) => x && x.parent === e.parent).length === 1;
};
/* Whether such a glyph's opacity moves onto its icon, times the icon's (rules.mjs heldOpacity): only where every opacity
   involved, the icon's, the glyph's and any override's, is a number or none, as a product of a token cannot be said. One
   answer the icon's own sheet and a component placing it both take, so the two never disagree on where it is; where it
   does not move it stays on the glyph on both, said (GLYPH_OPACITY_STAYS) once per sheet. */
const glyphOpacityMoves = (...ops) => ops.every((o) => o == null || typeof o === 'number');
const GLYPH_OPACITY_STAYS = "a glyph's opacity stays on the glyph: a project's svg won't render it";
export function drawn(c, when, mains = NO_MAINS, t = HOUSE, known = {}) {
  mains ||= NO_MAINS;
  // (`known`: the anatomies already drawn there and at the defaults, as drawnOnce keeps them; only read here)
  const a = known.a || expand(c, when);
  // (each part's children, in the anatomy's order: sizeOf asks it of every parent up every part's chain)
  const KIDS = new Map();
  for (const x of Object.values(a)) if (x) { if (!KIDS.has(x.parent)) KIDS.set(x.parent, []); KIDS.get(x.parent).push(x); }
  const kidsOf = (pid) => KIDS.get(pid) || [];
  const out = {}, extra = [], partNotes = {}, glyphUp = [], glyphPairs = new Map(), markColours = [];
  // the component at its defaults: what the base rule writes, which every other combination inherits
  const B = known.B || expand(c, variantDefaults(c));
  // every layer any combination records, as chain names it (the base's, and what variants add)
  const ALL = allOf(c);
  // (inside a placed component: its glyph's colour is that component's, or an override there: recolour, below)
  const insideAny = (id) => { for (let p = a[id].parent; p; p = a[p] && a[p].parent) if (a[p] && a[p].kind === 'instance') return true; return false; };
  const recolour = new Map();
  // (a glyph's colour as the instance's color: a token, named by the collections the layer binding it records (`cols`,
  // that layer's, which may be another component's), or transparent where the glyph is cleared, `none` (rules.mjs
  // CLEARED), which names no token)
  // (a literal colour, one no variable names (rules.mjs rawColour), stays the literal it is)
  const glyphCss = (v, cols = null) => (v === CLEARED ? 'transparent' : rawColour(v) ? v : tokenNames.at(cols).token(v));
  // an instance whose insides are its component's (derive drops them) draws its glyph in the colour that component
  // gives it at the instance's props: the same colour, said the same way, as an opened instance's recorded glyph
  // (and another library's icon drawn open, layers.mjs openForeign, where this combination lists nothing inside it: its
  // glyph handed back to its component there, so drawn in that component's own colour, never the colour around it
  // (2026-12-15: a button's icon at Secondary drew the inherited black where the design leaves it its own colour))
  for (const [id, e] of Object.entries(a)) {
    const handedBack = e.foreign === true && !Object.values(a).some((x) => x && x.parent === id);
    // (a swapped drawing whose glyph is recorded with no colour at this combination, the colour it is given elsewhere
    // left off here (from-code --second draws an icon's colour on its one glyph), is that drawing's own colour here too:
    // its mark's rule says it, so a reading tells it from an override, never the part's own rule's colour)
    const glyphs = Object.values(a).filter((x) => x.parent === id && x.kind === 'graphic');
    if ((e.kind !== 'instance' && !handedBack) || (glyphs.length && !(glyphs.length === 1 && glyphs[0].background == null && swappedDrawing(c, id, e, mains))) || insideAny(id)) continue;
    // (its main's own, else, for an icon the library holds no contract for, the colour the contracts placing it record)
    const glyph = ownGlyphOf(mains, e.component, e.key, e.with);
    if (!glyph) continue;
    const colour = ['color', glyphCss(glyph.token, glyph.cols)];
    // (a drawing alone a swap takes, drawn as to-markup's mark of it (data-icon, swapOf): no sheet of the drawing's own
    // draws that mark, so its colour is said here, on a rule of its own keyed to the mark, the drawing's own wherever
    // it is drawn; an override of it, the part's recorded glyph, goes on the part's own rule, so a reading tells the two
    // apart: from-code's markOwn)
    if (swappedDrawing(c, id, e, mains)) markColours.push([id, `${id}::icon=${e.component}`, colour]); else extra.push([id, [colour]]);
  }
  // a gap below 0 is said by pull-backs (rules.mjs): each child's start margin on its own rule (an instance's
  // insides are its own sheet's)
  const pulls = (p) => !!(p && p.kind !== 'instance' && p.layout && p.layout.gap != null && belowZero(p.layout.gap, t.belowZero) && p.layout.align !== 'space-between');
  // a box that pulls in any combination says its pull-back in every one (0 where it does not), so a variant back to a
  // gap of 0 or more unsets it rather than keeping the base's
  const pulling = everPulls(c, t.belowZero);
  const turned = turnedParts(c);
  const inFlow = (pid) => Object.entries(a).filter(([, x]) => x.parent === pid && !(leavesFlow(x.position) || x.absolute)).sort((x, y) => (x[1].order ?? 0) - (y[1].order ?? 0));
  const firstInFlow = (pid) => inFlow(pid)[0]?.[0];
  // a box whose padding is below 0 in any combination: its children in the flow say it as margins in every one (insetOf)
  const insetting = everPulls(c, t.belowZero, padBelow, INSETS);
  // a placed component's insides are its own stylesheet's (code-standard rule 5): this one stops at the instance
  // (a slot's sample is this one's own drawing, its fallback: to-markup draws it while the caller passes nothing)
  const inside = (id) => { for (let p = a[id].parent; p; p = a[p] && a[p].parent) if (a[p] && a[p].kind === 'instance') return true; return false; };
  // a slot's first child is met twice: once for the rule that places any child a caller puts there (`slot/*`, `any`),
  // once for its own, as the sample's every part is drawn
  const anyOf = new Set();
  const each = Object.entries(a).flatMap(([id, e]) => ((a[e.parent] || {}).kind === 'slot' && !anyOf.has(e.parent) && anyOf.add(e.parent) ? [[id, e, true], [id, e, false]] : [[id, e, false]]));
  for (let [id, e, any] of each) {
    if (inside(id)) {
      // save the colour the instance's glyph is drawn in, which the placing component sets on it: an icon draws
      // in its element's color (currentColor), so the colour is the instance's
      // (a component this library holds draws it as its own part: an override on that part, below)
      if (a[e.parent] && a[e.parent].kind === 'instance' && e.kind === 'graphic' && typeof e.background === 'string') {
        // (a glyph said as its instance gives it its opacity too, times the instance's own: rules.mjs heldGlyph, heldOpacity)
        const lone = !Object.keys(a).some((k) => k !== id && k.startsWith(`${e.parent}/`)), opacity = heldGlyph(a[e.parent], e, lone) ? heldOpacity(a[e.parent], e) : undefined;
        // (an icon this library does not hold is drawn in one colour: of glyphs of several, the last one's, and that is said)
        const glyphs = Object.values(a).filter((x) => x.parent === e.parent && x.kind === 'graphic' && typeof x.background === 'string'), colours = new Set(glyphs.map((x) => x.background));
        if (colours.size > 1 && e === glyphs.at(-1) && !mains(a[e.parent].component, a[e.parent].key)) (partNotes[e.parent] ||= []).push(`color (its glyphs are drawn in ${colours.size} colours, ${[...colours].join(', ')}: an icon takes one, here ${e.background})`);
        if (inside(e.parent)) recolour.set(e.parent, { token: e.background, cols: e.collections || null }); else extra.push([e.parent, [['color', glyphCss(e.background, e.collections)], ...(opacity !== undefined ? [['opacity', String(opacity)]] : [])]]);
      }
      // (one painted with nothing in an icon the library does not hold, which code draws by name in its colour: none,
      // transparent, or it takes the colour around it; rules.mjs bareGlyph)
      else if (bareGlyph(a, e.parent, mains)) extra.push([e.parent, [['color', 'transparent']]]);
      // an override inside a placed component this library holds (derive keeps only a part that differs from that
      // component drawn at the instance's props): what it changes there, on that component's own part, reached through
      // the instance (chain); at any depth of placing (each placed component names its own parts down to the next it holds), a part the placed component no longer has said, not guessed
      // a placed instance this component puts in a placed component's slot (its fill) is placed as any of its own: its
      // own styling over its component's root at its props written on it (ownOverride), the slot's selector its way in
      if (e.kind === 'instance' && (a[e.parent] || {}).kind === 'slot' && hostOf(a, e.parent) && mains(e.component, e.key) && !copyOf(c, id)) {
        const par = a[e.parent], over = ownOverride(e, { root: false, holds: holds(e.kind), row: !isColumn((par.layout || {}).direction), reversed: isReversed((par.layout || {}).direction), wrap: !!(par.layout && par.layout.wrap), flow: !!(par.layout && par.layout.direction), grid: !!(par.layout && par.layout.direction === 'grid'), anchors: false, box: null, pull: null }, mains, t);
        if (over.changed.length || over.gaps.length || over.limits.length) out[id] = { decls: new Map(over.changed.map(([p, v, note]) => [p, { v, note }])), unread: over.limits, ...(over.gaps.length && { gaps: over.gaps }) };
        continue;
      }
      // (a layer of an icon its held component draws open is that component's own part, the icon a frame of it: hostThrough;
      // its glyph's colour written there too, beside the icon's color above, which the glyph's box does not take)
      // (and one inside a held component this one draws in its own slot's sample, a rail's items: the sample is this
      // component's own drawing, so an override the design keeps there is written, reached as sampleSelector maps it)
      const host = hostThrough(a, id, mains, true), m = host && a[host].component && mains(a[host].component, a[host].key);
      // (inside one placed inside another: the inner one is reached as the outer one's own part, or not at all)
      if (!m || (hostOf(a, host, true) && !hostIn(c, host, mains, false, true))) continue;
      const rel = id.slice(host.length + 1);
      // the selector names the part by what the contract records placing it (chain): where this combination places a box
      // up its chain otherwise, a variant swapping the instance for another component or detaching one around it, the
      // part is keyed by this combination's placing (placingAt), so its hooks are the ones the element drawn here reads;
      // one that placing cannot reach is said, not written under the recorded one's names
      const placing = placingAt(c, a, id, mains);
      if (placing && !placingReaches(c, `${id}${placing}`, mains)) { out[id] = { decls: new Map(), unread: [`an override on ${rel}, inside ${a[host].component}, placed here otherwise than the contract records it`] }; continue; }
      // a numbered copy takes its first's class and place (nth-child), and its first's rule styles every copy: an
      // override on one of them is said, not written on all
      if (copyOf(c, host) || Object.keys(a).some((k) => k !== host && copyOf(c, k) === host)) { out[id] = { decls: new Map(), unread: [`an override on ${rel}, inside one of several copies of ${a[host].component}`] }; continue; }
      const over = overrideOf(a, host, rel, m, mains, a, c, t);
      // (a layer that component has no part for, or one under such a layer: the markup is to draw it there with its look on
      // it (React's passes no parts and draws none of them), lackedInside; any other this sheet can reach under no name, as in that component's slot)
      if (!over) {
        const inner = Object.fromEntries(Object.keys(a).filter((k) => k.startsWith(`${host}/`)).map((k) => [k.slice(host.length + 1), a[k]])), { M } = placedAs(a, host, m, mains);
        const noPart = lackedInside(inner, placedOf(a, host, M), M).some((x) => rel === x || rel.startsWith(`${x}/`));
        out[id] = { decls: new Map(), unread: noPart ? [] : [`an override on ${rel}, which matches no part of ${a[host].component}`], ...(noPart && { noPart: a[host].component }) }; continue;
      }
      // what differs here, and what differs at the defaults (the base rule writes it, so every combination says it: where
      // it no longer differs, the placed component's own value, not the base's override)
      // (a part keyed by this combination's placing is no part the base rule writes: nothing of the defaults' to restate)
      const at = !placing && B[id] && overrideOf(B, host, rel, m, mains, B, c, t), base = new Set(at ? at.changed.map(([p]) => p) : []);
      // what the component declares that the instance does not goes back to what an undeclared property is (unset)
      // (and what the defaults override that neither draws here, a fill the base sets and this combination takes away
      // where the component has none: unset, or the base's override would stand)
      const said = new Set([...over.mine.map(([p]) => p), ...over.removed]);
      // (a value only the defaults' override makes it say, the component's own here, is `given`: said where a rule sets it)
      // (and the component's own value, given, where any combination overrides that property otherwise, a variant's add
      // among them: a rule before this one that does is answered with that value, never left to the cascade's unset,
      // which would undo the component's own; elsewhere nothing is written)
      const ever = everInside(c, id, mains, t);
      // (where a combination leaves a box that component restacks with one child in the flow or none, each child says its
      // place in the design by order at every combination, as that component's own sheet does where it draws so
      // (loneSomewhere): the reference a reading has for which way its z-index counts)
      const heldOrder = (A) => {
        const x = A[id], P = x && A[x.parent];
        if (!P || !P.layout || !restacked(m, placedSettings(m, mains, t), mains).has(x.parent === host ? 'root' : x.parent.slice(host.length + 1))) return null;
        return loneSomewhere(c, x.parent, host, mains) ? String(rankIn(A, id) + 1) : null;
      };
      const ord = heldOrder(a), ordAt = B[id] ? heldOrder(B) : null, order = ord ? [['order', ord]] : ordAt ? [['order', 'unset']] : [];
      const decls = [...order, ...over.mine.filter(([p, v]) => over.theirs.get(p) !== v || base.has(p) || ever.has(p)).map(([p, v, note]) => [p, v, note, over.theirs.get(p) === v]), ...over.removed.map((p) => [p, 'unset']), ...[...new Set([...base, ...ever])].filter((p) => !said.has(p) && !over.theirs.has(p)).map((p) => [p, 'unset', undefined, true])];
      // (the lone glyph of an icon the held component draws open, which paints currentColor there (below): its colour
      // overridden here is the icon's color, never the glyph's, so an icon a project renders as its own drawing takes it)
      // (and its opacity, times the icon's, on the icon, as the held component's own sheet says it (below); an opacity
      // overridden on the icon itself is said times its glyph's: the icon's element carries both)
      // (the held component opened and drawn at the props the instance places it at, so an icon's or glyph's opacity a
      // variant of it sets is the one paired, never its defaults': review round 3)
      // (placedAs keys a part by its name in the instance (a renamed icon, statusIcon); the opened contract by the component's
      // own id (info): `back` takes one to the other, and the glyph's placed key is found back the same way)
      const PA = placedAs(a, host, m, mains), pk = placedOf(a, host, PA.M)[rel], mk = pk && ((PA.back || {})[pk] || pk);
      const OA = mains.library && atProps(openForeign(m, mains.library), a[host].with);
      const og = !!OA && openGlyph(OA, mk), gk = OA && !og && OA[mk] && OA[mk].foreign === true && Object.keys(OA).find((k) => OA[k] && OA[k].parent === mk && openGlyph(OA, k));
      const placedKey = (k) => Object.keys(PA.back || {}).find((x) => PA.back[x] === k) || k;
      // (the pair, icon and glyph, settled once both are met, after this loop: glyphPairs)
      // (each keyed by this combination's placing, as the glyph is below: the icon's colour set through the hooks of the
      // component drawn here, never the recorded one's; review)
      const iconKey = og ? `${e.parent}${placingAt(c, a, e.parent, mains)}` : null;
      if (og) glyphPairs.set(iconKey, { glyph: `${id}${placing}`, icon: OA[OA[mk].parent], own: OA[mk] });
      else if (gk) glyphPairs.set(`${id}${placing}`, { glyph: `${id}/${placedKey(gk).slice(pk.length + 1)}${placing}`, icon: OA[mk], own: OA[gk] });
      const up = og ? decls.filter(([p]) => p === 'background') : [];
      if (up.length) {
        glyphUp.push([iconKey, up.map(([, v, note, given]) => ['color', v === 'none' ? 'transparent' : v, note, given])]);
        if (iconKey !== e.parent) out[e.parent] ||= { decls: new Map(), unread: [], back: true };
      }
      const rest = up.length ? decls.filter(([p]) => p !== 'background') : decls;
      // (and the recorded placing's own key, drawn here with nothing: what a rule before this one set through it goes back
      // to no value, `back`, so the hook falls to each reader's own, never an empty one inherited by what the element
      // holds: a drawing of the recorded component inside the swapped-in one keeps its own colour, S2 M2 review)
      if (placing) out[id] ||= { decls: new Map(), unread: [], back: true };
      if (rest.length || over.gaps.length || over.limits.length) out[`${id}${placing}`] = { decls: new Map(rest.map(([p, v, note, given]) => [p, { v, note, ...(given && { given: true }) }])), unread: over.limits, ...(over.gaps.length && { gaps: over.gaps }) };
      continue;
    }
    // a slot's first child says where any child a caller puts there sits, as the slot's every child (`> *`), and not
    // how it looks; its own rule, and its siblings', are the sample's, drawn while the caller passes nothing
    const slotted = any;
    // a numbered copy of a placed component beside its first (item, item_2, item_3: rows of a list) is one more of
    // it: it takes the first's class and rule, so a list of any length is styled
    if (copyOf(c, id)) continue;
    // the two texts are one input: it takes the value's box and type whichever is drawn, and ::placeholder the
    // placeholder's text alone (its box is the input's)
    const entry = entryOf(c);
    if (entry && (id === entry.value || id === entry.placeholder)) continue;
    const ring = ringOf(c, when, id, e, a, t);
    // (a ring drawn as a layer of its own, its place painting something, ringCovered: its box's own outline off there, as
    // for an ::after ring (code-standard rule 40), or the browser's focus outline shows beside it and is read as the ring)
    if (!ring && e.position === 'absolute' && e.parent && ringCovered(c, t).has(id) && ringShape(c, when, id, e, a, t) && !ownOutline(a[e.parent] || {})) extra.push([e.parent, [['outline', '0']]]);
    // (and a placed component the design keys as its box's ring, `<box>/focusRing` drawn at a focus, is that box's ring:
    // the box's own outline off there too, or the browser's focus outline draws a second ring the design does not)
    if (placedRing(c, when, id, e, t, mains) && !ownOutline(a[e.parent] || {})) extra.push([e.parent, [['outline', '0']]]);
    // (a layer the markup draws as an element of its own, a box at another combination, draws nothing where its outline
    // rings: a rule of that combination would otherwise reach here and draw the layer twice, the box and the outline)
    if (ring && boxedSomewhere(c, id, t)) out[id] = { decls: new Map([['display', { v: 'none' }]]), unread: [] };
    if (ring) {
      // an outline follows its box's corners: a box that paints nothing (a bare frame around what it holds) takes the
      // ring's corners less the ring's clearance while focused, which shows only as the ring; one that paints keeps its own
      // (nor clips what it holds, nor is drawn as a shape or a mask: rounding those would show); a ring rounder by no more
      // than its clearance, or of mixed corners, keeps the note
      const P = a[ring.parent], { corners, cornerNote, box, layer, differs } = ringBox(e, P, ring, t);
      if (box) {
        // (the box's own outline off, `outline: 0` (code-standard rule 40), or the browser's focus outline would show beside
        // the ring; unless the box has an outline of its own, its stroke or a shadow ring's transparent one, which stays
        // and stands in the browser's stead, so forced colours still draw the stroke at focus)
        extra.push([ring.parent, [...(!leavesFlow(P.position) && P.position !== 'sticky' && !P.absolute ? [['position', 'relative']] : []), ...(ownOutline(P) ? [] : [['outline', '0']])]]);
        // (a box of its own taking the box's corners, `inherit`, where the ring's differ (mixed): said, as for an outline)
        if (box === 'inherit' && differs) (partNotes[ring.parent] ||= []).push(`the focus ring's corners (${e.radius ?? 0}): its box takes the box's own`);
        // (a conic ring css.mjs drew there first, the box's angular stroke, yields: that stroke a row, whichever is drawn first)
        if ((out[`${ring.parent}::after`] || {}).conic) (partNotes[ring.parent] ||= []).push('border (an angular gradient stroke on a part whose ::after is the focus ring\'s)');
        out[`${ring.parent}::after`] = { decls: new Map([['content', { v: '""' }], ['position', { v: 'absolute' }], ['inset', overStroke(P, layer ? ring.clear : 0)], ['border-radius', { v: box, ...(box !== 'inherit' && { note: cornerNote }) }], ['pointer-events', { v: 'none' }], ...ring.decls.map(([p, v, note, knob]) => [p, layer && p === 'outline-offset' ? { v: ring.own, note: ring.ownNote, knob } : { v, note, knob }])]), unread: [] };
        continue;
      }
      // (where another combination could ring this box by a box of its own, that box draws nothing here: the cascade
      // unsets only what a combination draws, so its rule would otherwise reach this one beside the outline; so one box
      // is never ringed twice, whichever way each combination rings it)
      // (never over the box's own conic ring, its angular stroke, drawn there at this combination)
      if (ownable(c, ring.parent, t) && !(out[`${ring.parent}::after`] || {}).conic) out[`${ring.parent}::after`] = { decls: new Map([['content', { v: 'none' }]]), unread: [] };
      extra.push([ring.parent, corners ? [...ring.decls, ['border-radius', corners, cornerNote]] : ring.decls]);
      if (differs && !corners) (partNotes[ring.parent] ||= []).push(`the focus ring's corners (${e.radius ?? 0}): an outline follows its box's own`);
      continue;
    }
    const parent = e.parent ? a[e.parent] : null;
    // an outer box laid out at a drawn width keeps that width, the design's; one that takes its container's instead (a
    // parent that stretches it obeyed) is the library's ruling, audit-settings components.rootWidth "fill" (for the library,
    // or by component name), never taken unsaid (no-guess row 15: it was written so for every such root)
    // (read from the contract's own library settings, as its element, checked state and text entry are, and as eval reads it)
    const fluid = id === 'root' && settingFor(c, 'rootWidth') === 'fill' && e.layout && e.layout.direction && typeof e.width === 'number';
    if (fluid) e = { ...e, width: 'fill' };
    const anchors = Object.values(a).some((x) => x.parent === id && (leavesFlow(x.position) || x.absolute) && !ringOf(c, when, Object.keys(a).find((k) => a[k] === x), x, a, t));
    // the parent's own size, where it is a number: what a part that scales with it is a share of
    // (or one stretched between its own parent's edges, placed out of the flow: that parent's size less both offsets,
    // as a skeleton's shimmer scales inside a fill stretched over its box)
    const sizeOf = (pid, k, depth = 0) => {
      const p = a[pid];
      if (!p || depth > 32) return null;
      if (typeof p[k] === 'number') return p[k];
      const [axis, near, far] = k === 'width' ? ['horizontal', 'x', 'end'] : ['vertical', 'y', 'bottom'];
      const at = p.absolute || {};
      if (p.parent && (p.constraints || {})[axis] === 'stretch' && typeof at[near] === 'number' && typeof at[far] === 'number') {
        const whole = sizeOf(p.parent, k, depth + 1);
        return typeof whole === 'number' ? +(whole - at[near] - at[far]).toFixed(6) : null;
      }
      // (or one that states no number, a hug: the size a part of its own placed by both its edges gives, its near offset,
      // its size and its far offset, as derive records them for a part centred or pinned to both edges at the design's size)
      const kid = kidsOf(pid).find((x) => x.absolute && typeof x.absolute[near] === 'number' && typeof x.absolute[far] === 'number' && typeof x[k] === 'number' && !(x.whileEmpty || []).includes(k));
      if (kid) return +(kid.absolute[near] + kid[k] + kid.absolute[far]).toFixed(2);
      // (else, hugging what its auto layout holds, every number: its padding, and its parts in the flow, summed along
      // with the gaps between them, the largest across)
      const l = p.layout, flow = kidsOf(pid).filter((x) => !leavesFlow(x.position) && !x.absolute);
      // (never one that wraps: its lines, not one, set its size)
      if (p[k] !== 'hug' || !l || !l.direction || l.wrap || !flow.length) return null;
      const along = (isRow(l.direction)) === (k === 'width'), pad = l.padding || {}, ends = k === 'width' ? [pad.start, pad.end] : [pad.top, pad.bottom];
      const nums = [...flow.map((x) => x[k]), ...ends, ...(along && flow.length > 1 ? [l.gap] : []), p[k === 'width' ? 'minWidth' : 'minHeight'] ?? 0];
      if (!nums.every((v) => typeof v === 'number') || (along && l.align === 'space-between' && flow.length > 1)) return null;
      const content = along ? flow.reduce((t, x) => t + x[k], 0) + (flow.length > 1 ? (flow.length - 1) * l.gap : 0) : Math.max(...flow.map((x) => x[k]));
      return +Math.max(content + ends[0] + ends[1], p[k === 'width' ? 'minWidth' : 'minHeight'] ?? 0).toFixed(2);
    };
    // (and the border its stroke draws, which a share of it is measured inside: css.mjs borderBox)
    const box = parent ? { width: sizeOf(e.parent, 'width'), height: sizeOf(e.parent, 'height'), border: borderBox(parent), scrolls: SCROLLS.test(parent.overflowDirection || '') && !scrollBoxes(c).has(e.parent), caught: e.position === 'sticky' ? caughtBy(a, e.parent) : null } : null;
    // in a box whose gap is below 0 in any combination, every child says its pull back in every one: the gap after
    // the first in the flow, 0 for the first and for a placed part, 0 where the gap is not below 0 (a variant's own
    // value, never an unset that would leave the base's)
    const pull = e.parent && pulling.has(e.parent) ? (leavesFlow(e.position) || e.absolute || firstInFlow(e.parent) === id || !pulls(parent) ? 0 : parent.layout.gap) : null;
    const flowOf = e.parent && insetting.has(e.parent) && !(leavesFlow(e.position) || e.absolute) ? inFlow(e.parent) : null;
    const inset = flowOf && flowOf.length ? insetOf(parent, flowOf[0][0] === id, flowOf[flowOf.length - 1][0] === id, t.belowZero, !!(insetLost(c, a, e.parent, t.belowZero, mains) || {}).skip) : null;
    // a size Figma keeps only while the part is empty (derive's whileEmpty): written under `::empty` (chain: while it holds
    // no element), never as a minimum the filled part keeps
    // (a slot's sample frame says nothing of what a caller puts there: its empty size is the sample's, written on its own
    // rule alone, never on the rule for any child, or every leaf a caller places, a <p> or an <img>, would take it)
    // (and a combination that drops the sample's mark but keeps its size has the defaults' kept size still: dropped too)
    const empty = [...new Set([...(e.whileEmpty || []), ...(slotted && B[id] ? (B[id].whileEmpty || []).filter((f) => e[f] === B[id][f]) : [])])].filter((f) => e[f] !== undefined);
    if (empty.length) { e = { ...e }; for (const f of empty) delete e[f]; delete e.whileEmpty; }
    // a placed component is placed here and looks as its own sheet says (code-standard rule 5): where it sits and
    // how big, never its fill, stroke, corners or type, which a prop changes in code
    // (but an instance of a component the store does not hold, an icon of another library: no sheet of its own draws
    // its box, and derive kept every field it states, so its fill, stroke, corners and layout (the room about its glyph,
    // the padding of an icon's frame) are written here, as a box's, on the mark to-markup leaves for it)
    // (known only where the store was given: with none, every placed component is taken to be held)
    // (one a swap drives, drawn open as that swap's fallback (layers.mjs openForeign): its own box is the mark's, which
    // shares its hook (the caller's glyph, or a project's own mark written by hand), so it is styled as that mark is;
    // only its insides are this component's own parts)
    if (e.fallback) e = { ...e, kind: 'instance' };
    const unheld = e.kind === 'instance' && mains !== NO_MAINS && !(e.component && mains(e.component, e.key));
    // (asked of every layer any combination records, so a state that hides the words does not take the minimum back)
    const holdsWords = (x, at) => { const m = x.kind === 'instance' && !unheld && mains !== NO_MAINS ? mains(x.component, x.key) : null; return (m ? wordsSize(atProps(m, x.with) || {}, 'root', mains) : wordsSize({ ...allOf(c), ...a }, at, mains)) === true; };
    let asked;
    const { decls, unread, unstated, rooms, before, after } = declarations(e, asked = { picture: (e.kind === 'instance' ? unheld : !!e.foreign) && !!loneGlyph(a, id), pseudo: !slotted && !(e.kind === 'instance' && !unheld), vector: vectorSvgOf(c, id, t), root: id === 'root', paragraphs: paragraphed(c, id, t), holds: holds(e.kind) || unheld, row: !parent || !isColumn((parent.layout || {}).direction), reversed: !!parent && isReversed((parent.layout || {}).direction), wrap: !!(parent && parent.layout && parent.layout.wrap), flow: !!(parent && parent.layout && parent.layout.direction), grid: !!(parent && parent.layout && parent.layout.direction === 'grid'), anchors, box, pull, inset, words: wordsOf(c, e), up: turnBoxed(e, parent) ? null : parent, above: boxesOver(a, parent) }, namesFor(t));
    const kept = (e.kind === 'instance' && !unheld) || slotted ? decls.filter(([p]) => PLACED.test(p)) : decls;
    // a mask of its frame: the parts after it cut to its shape, the mask itself not painted (rules.mjs maskCuts)
    const cut = parent && maskCuts(a, e.parent)[id];
    if (cut) { if (cut.why || cut.drawn) for (const f of ['mask', 'maskType']) if (unread.includes(f)) unread.splice(unread.indexOf(f), 1); if (cut.why) unread.push(`mask (${cut.why})`); if (cut.decl) kept.push(cut.decl); }
    // a field this combination changes whose value the contract does not record leaves the defaults' standing, never unset
    // (`stands`, as on a placed instance): what the part draws with that field at the defaults and not without it
    if (unstated && kept === decls) {
      const base = expand(c, variantDefaults(c))[id] || {}, has = new Set(decls.map(([p]) => p)), at = (f, v) => declarations({ ...e, [f]: v }, asked, namesFor(t)).decls;
      for (const f of new Set(unstated.gaps.map(gapField))) {
        if (base[f] === undefined || JSON.stringify(base[f]) === JSON.stringify(e[f])) continue;
        const without = new Set(at(f, undefined).map(([p]) => p));
        for (const d of at(f, base[f])) if (!has.has(d[0]) && !without.has(d[0])) { has.add(d[0]); decls.push(d); }
      }
    }
    // save an override set on the instance itself (derive keeps only what differs from its component's root at its
    // props: a library's toggle fills its toggle item per state): written on the instance, and where the defaults' override
    // no longer holds, the component's own value, as an override inside one is
    const overGaps = [], overLimits = [];
    if (e.kind === 'instance' && !unheld && !slotted) {
      const ictx = { root: false, holds: holds(e.kind), row: !parent || !isColumn((parent.layout || {}).direction), reversed: !!parent && isReversed((parent.layout || {}).direction), wrap: !!(parent && parent.layout && parent.layout.wrap), flow: !!(parent && parent.layout && parent.layout.direction), grid: !!(parent && parent.layout && parent.layout.direction === 'grid'), anchors: false, box: null, pull: null };
      const over = ownOverride(e, ictx, mains, t), said = new Set(over.changed.map(([p]) => p));
      // (what places it that CSS does not draw is this sheet's to say, as its placing is)
      overGaps.push(...over.gaps); overLimits.push(...unread.filter((f) => /^(scaleFactor|position|maxHeight)\b/.test(f)), ...over.limits);
      // (the component's own value said only where a rule before this one sets it otherwise, `given`: elsewhere nothing,
      // so the component's own sheet, its pointer states included, holds there)
      kept.push(...over.changed, ...[...everOverrides(c, id, mains, ictx, t)].filter((p) => !said.has(p)).map((p) => [p, over.theirs.get(p) ?? 'unset', over.whys.get(p), true]));
      // (a placeholder a swap takes, a drawing alone the library holds (a Slot), is the mark to-markup leaves for it
      // (swapOf): no sheet of the drawing's own lays that mark out, so the layout the instance states goes on it whole)
      if (e.layout && swappedDrawing(c, id, e, mains)) kept.push(...declarations({ layout: e.layout }, { ...ictx, holds: true }, namesFor(t)).decls);
    }
    if (fluid) kept.push(['inline-size', '100%']);
    // a box the design gives a height that holds words keeps that height and grows past it where they need more, a reader's
    // larger text or a longer translation (knowledge: ui/design/accessibility.md, *Zoom, reflow and text spacing*): its
    // height stays definite, so a share of it still resolves (browser-fact:percent-height-resolves), and its minimum is
    // its content's. Not one that cuts or scrolls what it holds, nor one whose least or most the design states
    if (!slotted && e.kind !== 'text' && kept.some(([p, v]) => p === 'block-size' && !/%|^(auto|unset|fit-content)$/.test(v)) && !kept.some(([p]) => /^(min|max)-block-size$/.test(p))
      && e.overflow !== 'hidden' && !SCROLLS.test(e.overflowDirection || '') && !turned.has(id) && holdsWords(e, id)) {
      // (one whose contents outgrow it in the design, the contract's outgrown, stays as drawn at every combination, and says so)
      if (!(c.outgrown || {})[id]) kept.push(['min-block-size', 'fit-content', MADE.grows]);
      else for (const d of kept) if (d[0] === 'block-size') d[2] = d[2] ? `${d[2]}; ${MADE.outgrown}` : MADE.outgrown;
    }
    // (a button's parts are spans, phrasing inside its <button> (to-markup): a frame of no auto layout, or a mark, in a
    // box that lays out none either is inline there and keeps no size; a box all the same, as a div would be)
    if (id !== 'root' && !slotted && (e.kind === 'container' || unheld) && controlOf(c) && !kept.some(([p]) => p === 'display') && !(parent && parent.layout && parent.layout.direction) && !(leavesFlow(e.position) || e.absolute)) kept.push(['display', 'block']);
    // (a mark padded so, the room its frame keeps about the glyph: the glyph code paints on it (a mask, a background) is
    // kept to its content box, inside that room, and a mark that hugs is as big as the design's frame, its content the
    // glyph's own size, its padding round it: markRoom)
    const room = unheld && !slotted ? markRoom(e, a, id) : null;
    if (room) kept.push(...room.decls);
    // where a variant reorders a box's children (a Reversed), each child says its place, so the order follows the props
    // (only where an auto layout lays it out, and never on a part out of the flow: order moves neither, CSS Flexbox 4.1)
    // (but in a box restacked, below, whose flow holds one child or none at some combination, every child says its place
    // by order, one out of the flow too, where it moves nothing: the one reference a reading has for which way the
    // z-index counts there, rules.mjs stackedFirst; a flow of two or more is that reference itself; loneSomewhere)
    const restack = e.parent && restacked(c, t, mains).has(e.parent) && !slotted;
    const lone = restack && loneSomewhere(c, e.parent);
    if (parent && parent.layout && lone) kept.push(['order', String(rankIn(a, id) + 1)]);
    else if (parent && parent.layout && reordered(c).has(e.parent) && typeof e.order === 'number' && !(leavesFlow(e.position) || e.absolute)) kept.push(['order', String(e.order)]);
    // where the browser would paint the box's children in another order than the design (restacked), each says its place
    // by z-index, one over its order (above the box's unpositioned children, which take none); the box is isolated, below
    // (its place, as the design ranks it: by order, a tie kept in the order the layers are listed, as the compare ranks
    // them (to-figma ranked), so two a variant numbers alike paint as listed, never by the markup's order)
    if (restack) kept.push(['z-index', String(paintRankIn(a, id))]);
    if (restacked(c, t, mains).has(id)) kept.push(['isolation', 'isolate'], [FIGMA_STACKS, 'true']);
    // (a box restacked says which child paints on top by its children's z-index: its firstOnTop written so)
    if (restacked(c, t, mains).has(id) && unread.includes('layout.firstOnTop')) unread.splice(unread.indexOf('layout.firstOnTop'), 1);
    // (a placed component's own fields are its own sheet's to say; where it is placed is this one's (PLACED), and what is overridden on it)
    const stated = unstated ? unstated.gaps : [], lacks = slotted ? [] : e.kind === 'instance' && !unheld ? [...stated.filter((g) => PLACE_FIELD.has(g.at)), ...overGaps] : stated;
    out[slotted ? `${e.parent}/*` : id] = { decls: new Map(kept.map(([p, v, note, given]) => [p, { v, note, ...(given && { given: true }) }])), unread: slotted ? [] : e.kind === 'instance' && !unheld ? overLimits : unheld ? unread.filter((f) => !/^(key|component|with|swappedBy)\b/.test(f)) : unread, ...(lacks.length && { gaps: lacks }) };
    // (a layer css.mjs draws over the box, its blended shadow: the box's ::before)
    if (before) out[`${id}::before`] = { decls: new Map(before.map(([p, v, note]) => [p, { v, note }])), unread: [] };
    // (an angular gradient stroke css.mjs draws as a conic ring: the box's ::after)
    // (one whose ::after another ring already holds, the focus ring's, keeps its stroke a row: never two rings in one)
    // (a focus ring's box drawn there first keeps it, whichever comes first; a `content: none` there, no box, gives way)
    const held = out[`${id}::after`], none = held && held.decls.size === 1 && (held.decls.get('content') || {}).v === 'none';
    if (after && held && !none) (partNotes[id] ||= []).push('border (an angular gradient stroke on a part whose ::after is the focus ring\'s)');
    else if (after) out[`${id}::after`] = { decls: new Map(after.map(([p, v, note]) => [p, { v, note }])), unread: [], conic: true };
    // the one glyph of another library's icon drawn open (layers.mjs openForeign), saying only its colour beside the box it
    // scales in (glyphOnly): its colour is the icon's own, color on the icon's element, and the glyph paints currentColor,
    // so a project that renders that icon as its own drawing in currentColor (an svg) draws it in the design's colour, and
    // the box to-markup draws takes it too; one painted with nothing colours the icon transparent (rules.mjs bareGlyph)
    if (!slotted && openGlyph(a, id)) {
      // (and its opacity, times the icon's own, as a closed icon's (rules.mjs heldOpacity), off the glyph; never over an
      // icon whose own opacity is a token, which a product cannot say)
      const op = e.opacity != null && glyphOpacityMoves(parent.opacity, e.opacity) ? heldOpacity(parent, e) : undefined, note = (out[id].decls.get('opacity') || {}).note;
      if (e.opacity != null && op === undefined) out[id].unread.push(GLYPH_OPACITY_STAYS);
      extra.push([e.parent, [['color', e.background == null ? 'transparent' : glyphCss(e.background, e.collections)], ...(op !== undefined ? [['opacity', String(op), note]] : [])]]);
      out[id].decls.set('background', { v: 'currentColor' });
      if (op !== undefined) out[id].decls.delete('opacity');
    } else if (!slotted && fallbackGlyph(a, id)) {
      // (the one glyph of an icon a swap drives, drawn open as that swap's fallback (layers.mjs openForeign), saying more
      // than its colour (a stroke): its colour stays the icon's color too, as the closed icon's is (heldGlyph), so the mark
      // of what the caller passes, which shares the icon's hook, is coloured as before)
      extra.push([e.parent, [['color', glyphCss(e.background, e.collections)]]]);
    }
    // a part turned a quarter (turnedParts): its wrapper takes its place in the flow on the parent's axes, its own width
    // the wrapper's height and its own height the wrapper's width, and the part is drawn inside at its own size, centred
    // (its turn, css.mjs's rotate, as it is); where this combination does not turn it so, the wrapper is no box
    if (!slotted && turned.has(id)) {
      const own = out[id].decls;
      if (placedTurn(e)) {
        // (placed, turned and stretched: the wrapper is placed as Figma measures the turned box (turnedBox), on the
        // parent's axes, so a stretch grows the part's length; the part inside takes the wrapper's sizes swapped, its own
        // width the wrapper's height (cqh, cqw: css-contain-3 §6), centred (its inline shift signed by direction, as its
        // logical inset is: rules.mjs CENTRE_SHIFT) and turned)
        const at = declarations(turnedBox(e), { root: false, holds: false, row: true, anchors: false, box, pull: null }, namesFor(t)).decls;
        // (the wrapper's sizes read the part's size hooks (`hook`), a placer's turned sizes (overrideOf), and the part's
        // own inside it, the wrapper's swapped, read none: so in this combination alone, as sheetOf writes them)
        const SIZE = /^(min-|max-)?(inline|block)-size$/;
        out[`${id}::turn`] = { decls: new Map([['display', { v: 'block' }], ['container-type', { v: 'size' }], ...at.map(([p, v, note]) => [p, { v, note, ...(SIZE.test(p) && { hook: id }) }]), ...['z-index'].filter((p) => own.has(p)).map((p) => [p, own.get(p)])]), unread: [] };
        for (const p of [...own.keys()]) if (/^(position|inset.*|translate|z-index|(min-|max-)?(inline|block)-size|margin.*)$/.test(p)) own.delete(p);
        for (const [p, v] of [['position', 'absolute'], ['inset-inline-start', '50%'], ['inset-block-start', '50%'], ['translate', `${CENTRE_SHIFT} -50%`], ['inline-size', '100cqh'], ['block-size', '100cqw']]) own.set(p, { v, ...(SIZE.test(p) && { hook: '' }) });
      } else if (turnBoxed(e, parent)) {
        const ctx = { root: false, holds: false, row: !isColumn((parent.layout || {}).direction), reversed: isReversed((parent.layout || {}).direction), wrap: !!parent.layout.wrap, flow: !!parent.layout.direction, grid: parent.layout.direction === 'grid', anchors: false, box: null, pull, inset, words: null, up: parent, above: boxesOver(a, parent) };
        // (its own minimum and maximum too, on the swapped axis: its own width's are the wrapper's height's; said there, so
        // the zero minimum a fill takes is not written over them)
        const swapped = Object.fromEntries(Object.entries(e).filter(([k, v]) => v !== undefined && (acrossOf(k) !== k || k === 'cell' || k === 'flexShrink')).map(([k, v]) => [acrossOf(k), v]));
        const { decls: flow, unread: unsaid } = declarations(swapped, ctx, namesFor(t));
        // (what the wrapper cannot say of the swapped sizes is the part's own, on its other axis: its cap down is its width's)
        out[id].unread.push(...unsaid.filter((f) => f.startsWith('maxHeight (')).map((f) => f.replace('maxHeight', 'maxWidth')));
        const length = (v) => declarations({ width: v }, { row: false }, namesFor(t)).decls.find(([p]) => p === 'inline-size');
        out[`${id}::turn`] = { decls: new Map([['display', { v: 'block' }], ['position', { v: 'relative' }], ['container-type', { v: 'size' }], ...flow.map(([p, v, note]) => [p, { v, note }]), ...['order', 'z-index'].filter((p) => own.has(p)).map((p) => [p, own.get(p)])]), unread: [] };
        // (its place among its siblings, order and z-index, is the wrapper's: the wrapper is what the box lays out and, a size
        // container, its own stacking context (css-contain-3 §3), what it stacks; so is its cell in a grid, `swapped` above)
        for (const p of [...own.keys()]) if (/^(flex|align-self|justify-self|grid-row|grid-column|order|z-index|(min-|max-)?(inline|block)-size|margin.*)$/.test(p)) own.delete(p);
        const w = e.width === 'fill' ? ['100cqh'] : length(e.width).slice(1), h = e.height === 'fill' ? ['100cqw'] : length(e.height).slice(1);
        for (const [p, v, note] of [['position', 'absolute'], ['inset-inline-start', '50%'], ['inset-block-start', '50%'], ['translate', `${CENTRE_SHIFT} -50%`], ['inline-size', ...w], ['block-size', ...h]]) own.set(p, { v, ...(note && { note }) });
      } else out[`${id}::turn`] = { decls: new Map([['display', { v: 'contents' }]]), unread: [] };
    }
    if (slotted) { /* the sample's: above */ } else if (empty.length) {
      const only = declarations(Object.fromEntries(empty.map((f) => [f, a[id][f]])), { root: false, holds: false, row: true, anchors: false, box: null, pull: null }, namesFor(t));
      out[`${slotted ? `${e.parent}/*` : id}::empty`] = { decls: new Map(only.decls.map(([p, v, note]) => [p, { v, note }])), unread: [] };
    } else if (B[id] && (B[id].whileEmpty || []).length) {
      // a combination where the design fills it: the defaults' empty size does not hold, whatever the page leaves in it
      // (a size this combination sets itself is its own minimum, empty or not: written again there, never unset)
      const SIZE = { minWidth: 'min-inline-size', minHeight: 'min-block-size', maxWidth: 'max-inline-size', maxHeight: 'max-block-size' };
      const own = declarations(Object.fromEntries(B[id].whileEmpty.filter((f) => SIZE[f] && e[f] !== undefined).map((f) => [f, e[f]])), { root: false, holds: false, row: true, anchors: false, box: null, pull: null }, namesFor(t)).decls;
      out[`${id}::empty`] = { decls: new Map(B[id].whileEmpty.filter((f) => SIZE[f]).map((f) => { const o = own.find(([p]) => p === SIZE[f]); return o ? [SIZE[f], { v: o[1], note: o[2] }] : [SIZE[f], { v: 'unset' }]; })), unread: [] };
    }
    // a placed instance sized on an axis by its own number or fill: Figma draws it at that size, empty or not, so the
    // size its component's root keeps only while empty (its sheet's `::empty` minimum) is unset on it there, or a ring
    // 20 wide placed from a component left 69 wide empty draws 69 in code; one its declarations pin to both edges on the
    // axis (css.mjs writes both insets for a stretch whose placement records both; one not recorded is said, and pins nothing) is sized there as
    // surely (its parent's size less the insets), so it is freed there too
    if (e.kind === 'instance' && !unheld && !slotted && !out[`${id}::empty`]) {
      const m = e.component && mains(e.component, e.key), R = m && atProps(m, e.with).root;
      const pinned = (axis) => ['start', 'end'].every((side) => decls.some(([p]) => p === `inset-${axis}-${side}`));
      const sized = (k) => (e[k] !== undefined && e[k] !== 'hug') || pinned(k === 'width' ? 'inline' : 'block');
      const free = [['minWidth', 'width', 'min-inline-size'], ['minHeight', 'height', 'min-block-size']].filter(([f, k]) => [].concat((R || {}).whileEmpty || []).includes(f) && sized(k) && e[f] == null);
      if (free.length) out[`${id}::empty`] = { decls: new Map(free.map(([, , p]) => [p, { v: 'unset' }])), unread: [] };
    }
  }
  // an override the defaults write on a layer this combination no longer records (derive dropped it, as it draws as its
  // component does): the component's own value here, so the base rule's override does not hold where it is gone
  // whatever a rule gave it goes back to the component's own value (`given`: written only where a rule set it), the rest
  // to unset (rulesOf); nowhere set, nothing is written, so the component's own sheet, its states included, holds
  // (and one whose instance this combination no longer records either, itself placed, at any depth, in a placed component that it does
  // record (a stop in Stops, which a slider's value drops from its list): drawn as that outer component draws it there,
  // reached through the instance as the defaults place it)
  for (const id of Object.keys(ALL)) {
    if (id in a || out[id]) continue;
    // (each level up the combination dropped, to the nearest placed component it keeps)
    // (through a slot's sample too, as an override there is written: one a variant drops goes back to the component's own)
    const near = hostThrough(ALL, id, mains, true), miss = [];
    let up = near;
    while (up && !a[up] && ALL[up]) { miss.push(up); up = hostOf(ALL, up, true); }
    const at = miss.length && up && a[up] && mains(a[up].component, a[up].key) ? { ...a, ...Object.fromEntries(miss.map((k) => [k, ALL[k]])) } : a;
    const host = near, m = host && at[host] && mains(at[host].component, at[host].key);
    if (!m || (hostOf(ALL, host, true) && !hostIn(c, host, mains, false, true)) || copyOf(c, host) || Object.keys(ALL).some((k) => k !== host && copyOf(c, k) === host)) continue;
    // (where a variant places another component there, the part is that one's own drawing: nothing of the base's
    // override holds, as a part it records there says nothing either, above)
    if (ALL[host].component !== at[host].component) { out[id] = { decls: new Map(), unread: [] }; continue; }
    const now = overrideOf(at, host, id.slice(host.length + 1), m, mains, ALL, c, t);
    // (keyed by this combination's placing, as the rule that overrode it keys it (placingAt): a part inside a component a
    // variant swaps in, whose override another combination writes there, goes back to that component's own)
    const k = `${id}${placingAt(c, { ...at, [id]: ALL[id] }, id, mains)}`;
    if (now) out[k] = { decls: new Map([...now.theirs].map(([p, v]) => [p, { v, given: true }])), unread: [] };
    // (an icon's colour too: back to the one the placed component draws it in, not unset, which would inherit)
    const own = now && ALL[id].kind === 'instance' && placedGlyph({ ...ALL, [host]: at[host] || ALL[host] }, host, id.slice(host.length + 1), m, mains);
    if (own) out[k].decls.set('color', { v: glyphCss(own.token, own.cols), given: true });
  }
  // the sample's own children are reached by the rule for any child too: what it says that theirs does not is unset on
  // theirs, so each is drawn as the design draws it
  for (const [id, e] of Object.entries(a)) {
    const all = (a[e.parent] || {}).kind === 'slot' && out[`${e.parent}/*`];
    if (all && out[id]) for (const p of all.decls.keys()) if (!out[id].decls.has(p)) out[id].decls.set(p, { v: 'unset' });
  }
  // copies of one part and a slot's children share one rule, so one pull back cannot be said for all but the first
  for (const id of pulling) if (out[id] && pulls(a[id]) && Object.keys(a).some((k) => a[k].parent === id && (copyOf(c, k) || a[id].kind === 'slot'))) out[id].unread.push('layout.gap below 0 between copies of one part or a slot\'s children (each pulls back on its own rule; theirs is shared)');
  // a padding below 0 no child's margin says (insetLost): drawn at 0, said (one inside a placed component, its own sheet's)
  for (const id of Object.keys(a)) { const lost = !inside(id) && insetLost(c, a, id, t.belowZero, mains); if (lost) (out[id] ||= { decls: new Map(), unread: [] }).unread.push(`layout.padding below 0 (${lost.why})`); }
  // an inside ring a child covers (strokesCovered): repeated over the children by the box's ::after, which takes the box's
  // own box-shadow, so an instance's override of the ring reaches it too; the box positioned, the ::after's containing
  // block. Where a focus ring already draws that ::after, the ring is left under the children, said
  for (const id of strokesCovered(c)) {
    if (!out[id] || !a[id]) continue;
    if (out[`${id}::after`]) { (partNotes[id] ||= []).push('its inside stroke paints under the child covering it: its ::after is the focus ring\'s'); continue; }
    out[`${id}::after`] = { decls: new Map([['content', { v: '""' }], ['position', { v: 'absolute' }], ['inset', overStroke(a[id])], ['border-radius', { v: 'inherit' }], ['box-shadow', { v: 'inherit' }], ['pointer-events', { v: 'none' }]]), unread: [] };
    if (!out[id].decls.has('position') && a[id].position !== 'sticky' && !leavesFlow(a[id].position) && !a[id].absolute) extra.push([id, [['position', 'relative']]]);
  }
  for (const [id, decls] of extra) if (out[id]) for (const [p, v, note, knob] of decls) out[id].decls.set(p, { v, note, knob });
  // a frame holding a part fixed in it contains it (css.mjs, `fixed`); at the cost CSS gives containment, a stacking context
  // and no baseline of its own (css-contain-1 §3.1). Where it scrolls here, its scroll box (scrollBoxes) takes its layout,
  // its room and its overflow, and the frame lays out that box alone, filled by it, still cutting what it cuts; where it
  // does not, the box is none (display: contents)
  const boxes = scrollBoxes(c);
  for (const id of new Set(Object.values(a).filter((e) => e.position === 'fixed').map((e) => e.parent))) if (out[id] && a[id] && !inside(id) && (a[id].kind !== 'instance' || a[id].foreign)) out[id].decls.set('contain', { v: 'layout' });
  for (const [id, held] of boxes) {
    if (!out[id] || !a[id]) continue;
    if (!SCROLLS.test(a[id].overflowDirection || '')) { out[`${id}::scroll`] = { decls: new Map([['display', { v: 'contents' }]]), unread: [] }; continue; }
    const own = out[id].decls, box = new Map([['display', { v: 'block' }], ['position', { v: 'relative' }], ['flex', { v: '1 1 auto' }]]), was = (own.get('display') || {}).v;
    for (const [p, d] of [...own]) if (SCROLLED.test(p)) { box.set(p, d); own.delete(p); }
    if (was) box.set('display', { v: was.replace(/^inline-/, '') });
    own.set('display', { v: /^inline-/.test(was || '') ? 'inline-flex' : 'flex' }); own.set('flex-direction', { v: 'column' });
    if (a[id].overflow === 'hidden') own.set('overflow', { v: 'hidden' });
    out[`${id}::scroll`] = { decls: box, unread: [] };
    for (const k of held) if (out[k] && a[k] && a[k].position !== 'fixed') out[k].unread.push('position (in the flow here, fixed at another variant: the markup holds it outside the box that scrolls, so it neither scrolls nor is laid out with the rest)');
  }
  for (const [id, key, [p, v]] of markColours) if (out[id]) out[key] = { decls: new Map([[p, { v }]]), unread: [] };
  // an opened icon's glyph inside a held component, as its placer overrides the opacity of either: where the held
  // component's own sheet moved the glyph's opacity onto the icon (glyphOpacityMoves of its own), the placer says the
  // product on the icon where every opacity here is a number, else the icon's and the glyph's each where it is; where
  // that sheet moved nothing, nothing moves here either. Read from what is written (`unset`, back to none; a number; else
  // a token's value)
  for (const [iconId, { glyph, icon, own }] of glyphPairs) {
    const iD = out[iconId] && out[iconId].decls.get('opacity'), gD = out[glyph] && out[glyph].decls.get('opacity');
    if (!iD && !gD) continue;
    const now = (d, mine) => (!d ? mine : d.v === 'unset' ? undefined : Number.isFinite(+d.v) ? +d.v : d.v);
    const io = (icon || {}).opacity, go = (own || {}).opacity, iN = now(iD, io), gN = now(gD, go);
    const at = (pid) => (out[pid] ||= { decls: new Map(), unread: [] });
    if (go != null && glyphOpacityMoves(io, go)) {
      if (glyphOpacityMoves(iN, gN)) {
        const v = iN == null && gN == null ? 'unset' : String(+((iN ?? 1) * (gN ?? 1)).toFixed(3));
        at(iconId).decls.set('opacity', { v, note: (iD || gD).note });
        if (gD) out[glyph].decls.delete('opacity');
        continue;
      }
      // (a token among them: the held sheet's icon carries the product, so the icon is set back to its own and the glyph
      // says its own beside it)
      if (!iD) at(iconId).decls.set('opacity', { v: io == null ? 'unset' : String(io) });
      if (!gD) at(glyph).decls.set('opacity', { v: String(go) });
    }
    if (gN != null) at(glyph).unread.push(GLYPH_OPACITY_STAYS);
  }
  for (const [id, decls] of glyphUp) { out[id] ||= { decls: new Map(), unread: [] }; for (const [p, v, note, given] of decls) out[id].decls.set(p, { v, note, ...(given && { given: true }) }); }
  // an icon inside a placed component this library holds draws its glyph in the colour that component gives it, or in
  // the one this component recolours it to there: the recolour is written (a rule of its own where nothing else differs),
  // the component's own colour only where a rule set another (`given`), so it never falls back to inherit
  for (const [id, e] of Object.entries(a)) {
    // (one in a held component of a slot's sample too, as its overrides are written)
    if (e.kind !== 'instance' || !inside(id) || !(hostIn(c, id, mains) || hostIn(c, id, mains, false, true))) continue;
    const host = hostThrough(a, id, mains, true), m = mains(a[host].component, a[host].key);
    // (none where this combination places the component at a key no library holds, though hostIn, reading the base,
    // found it: a variant setting only `.key`, a carbon time picker's Select menu at Warning, 2026-12-17; nothing drawn
    // from a main is known there, and to-markup's unread-library says the key)
    if (!m || (ALL[host] || {}).component !== a[host].component) continue;
    const own = placedGlyph(a, host, id.slice(host.length + 1), m, mains), mine = recolour.get(id);
    if (mine == null && own == null) continue;
    out[id] ||= { decls: new Map(), unread: [] };
    out[id].decls.set('color', mine != null && mine.token !== (own && own.token) ? { v: glyphCss(mine.token, mine.cols) } : { v: glyphCss(own.token, own.cols), given: true });
  }
  for (const [id, notes] of Object.entries(partNotes)) if (out[id]) out[id].unread.push(...notes);
  // a text whose words a pointer state changes: the span of words the state drawn here gives shown, the rest hidden
  // (pointerWordsOf; the markup draws each)
  for (const [id, { key, at }] of pointerWordsOf(c, t)) {
    if (!a[id]) continue;
    const shown = at.has(when[key]) ? when[key] : 'rest';
    for (const u of ['rest', ...at.keys()]) out[`${id}::words=${u}`] = { decls: new Map([['display', { v: u === shown ? 'inline' : 'none' }]]), unread: [] };
  }
  // a text's colour runs: each piece of its words the markup cuts (runCuts, a span each) in the colour of the run it lies
  // in here, its token's; where this combination draws the text in one colour, the pieces set none, so they take the
  // text's again (rulesOf unsets what an earlier rule gave them)
  for (const [id, e] of Object.entries(a)) {
    const cuts = e && e.kind === 'text' && runCuts(c, id, t);
    if (!cuts) continue;
    const ranges = runsOf(e), styled = ranges.length > 0 && ranges === e.styledTextSegments;
    for (let i = 0; i + 1 < cuts.length; i++) {
      const r = ranges.find((x) => x.start <= cuts[i] && x.end >= cuts[i + 1]), decls = new Map(), unread = [];
      // (a part that differs in more than its fill: each field it holds written as the text's own is, declarations the one
      // writer, over the text's own fields, so only what differs from the text stands on the span and a value the two
      // share is inherited, never reset; what only a block takes is said)
      if (r && styled) {
        const { start, end, ...own } = r, block = RUN_BLOCK.filter((f) => own[f] !== undefined), at = (x) => declarations(x, {}, namesFor(t));
        for (const f of block) delete own[f];
        const text = { kind: 'text', ...Object.fromEntries(RUN_TEXT.filter((f) => e[f] !== undefined).map((f) => [f, e[f]])) }, base = at(text), d = at({ ...text, ...own });
        // (its text's features taken off: none is what the font draws by itself, mdn-data font-feature-settings: normal)
        if (own.openTypeFeatures && !Object.keys(own.openTypeFeatures).length && base.decls.some(([p]) => p === 'font-feature-settings')) d.decls.push(['font-feature-settings', 'normal']);
        // (the text's own line is drawn under every part in it, whatever a part's own says: css-text-decor-3 §2)
        const line = e.textDecoration && e.textDecoration !== 'none' && own.textDecoration && own.textDecoration !== e.textDecoration ? [`textDecoration (the ${e.textDecoration} of the whole text: CSS draws it under this part too)`] : [];
        const had = new Map(base.decls.map(([p, v]) => [p, v]));
        // (a letter spacing in em is handed on as the length it came to at the text's size, CSS Text 3 §7.2: a part of
        // another size writes its own, never the same words left to inherit)
        if (d.decls.some(([p, v]) => p === 'font-size' && had.get(p) !== v) && /em$/.test(had.get('letter-spacing')) && !/rem$/.test(had.get('letter-spacing'))) had.delete('letter-spacing');
        const known = ((base.unstated || {}).gaps || []).map((g) => g.at), gaps = ((d.unstated || {}).gaps || []).filter((g) => !known.includes(g.at));
        out[`${id}::run=${i}`] = { decls: new Map(d.decls.filter(([p, v]) => had.get(p) !== v).map(([p, v, note]) => [p, { v, note }])), unread: [...d.unread.filter((u) => !base.unread.includes(u)), ...block.map((f) => `${f} (of a part of the text: only a block of text takes it)`), ...line], ...(gaps.length && { gaps }) };
        continue;
      }
      // (a run of several fills is no one colour: said, the text's own colour drawn there)
      if (r && typeof r.color === 'string') decls.set('color', { v: rawColour(r.color) ? r.color : namesFor(t).token(r.color) });
      else if (r) unread.push('colorRanges (a run of several fills)');
      out[`${id}::run=${i}`] = { decls, unread };
    }
  }
  // a placed component whose props a pointer state changes: the copy the state drawn here gives shown, the others
  // hidden; all of them where the part is not drawn here (pointerWithOf; the markup draws each)
  // (the one shown at the display its component's own sheet gives its root, as the placed component draws itself: a
  // display this sheet left unset would be an element's initial, inline)
  for (const [id, { key, at }] of pointerWithOf(c, t, mains)) {
    const shown = !a[id] ? null : at.has(when[key]) ? when[key] : 'rest';
    // (one drawn open, the frame's own display here, `revert` to the element's where this sheet writes it none)
    // (one turned a quarter, its wrapper's display here: turnedParts)
    const display = !a[id] ? null : turned.has(id) ? ((out[`${id}::turn`] || { decls: new Map() }).decls.get('display') || {}).v || 'revert' : a[id].foreign || markSwapped(c, id, a[id], mains) ? ((out[id] && out[id].decls.get('display')) || {}).v || 'revert' : ((pm) => rootDisplay(pm, mains, placedSettings(pm, mains, t)))(mains(a[id].component, a[id].key ?? null));
    for (const u of ['rest', ...at]) out[`${id}::pointer=${u}`] = { decls: new Map([['display', { v: u === shown ? display : 'none' }]]), unread: [] };
  }
  // a placed component a pointer state gives other props, drawn once as it holds what takes focus or a press: at that
  // state, what its own sheet draws at those props and not at the rest's, over its own (pointerRestyledOf), each property
  // the rest's writes and those do not unset, and the props it gives stated as its own custom property
  // (never a property this one writes on that part itself, which stands, as drawnAsOf's below, though one it leaves to
  // the placed component's own value, `given`, is that component's to draw, so the restyle's; written after the
  // instance's own rules, under this combination's condition, the holder's state among it)
  for (const [id, { key, at }] of pointerRestyledOf(c, t, mains)) {
    if (!a[id] || !at.has(when[key]) || a[id].kind !== 'instance') continue;
    const r = expand(c, { ...when, [key]: variantDefaults(c)[key] })[id], m = mains(a[id].component, a[id].key ?? null);
    if (!m || !r || r.component !== a[id].component) continue;
    const own = placedSettings(m, mains, t), own0 = ownPointerOf(m, a[id].with), skip = own0 ? own0.q.figma : null;
    const w = Object.fromEntries(Object.entries(a[id].with || {}).filter(([k]) => k !== skip)), rw = { ...(r.with || {}), ...(skip && a[id].with && { [skip]: a[id].with[skip] }) };
    const P = drawnAt(m, { ...rw, ...w }, mains, own), R = drawnAt(m, rw, mains, own);
    const match = placedOf(a, id, placedAs(a, id, m, mains).M), mine = (k) => new Set(Object.keys(out).filter((y) => { const x = y.split(AT)[0]; return !x.includes('::') && (k === 'root' ? x === id : x.startsWith(`${id}/`) && match[x.slice(id.length + 1)] === k); }).flatMap((x) => [...out[x].decls].filter(([, d]) => !d.given).map(([q]) => q))); // (a write that is only the placed component's own value, `given`, leaves the property to the restyle)
    for (const k of new Set([...Object.keys(P), ...Object.keys(R)])) {
      if (k.includes('::')) continue;
      const p = (P[k] || {}).decls || new Map(), q0 = (R[k] || {}).decls || new Map(), taken = mine(k);
      const decls = new Map([...[...p].filter(([q, x]) => !q0.has(q) || !sameDecl(q0.get(q), x)), ...[...q0.keys()].filter((q) => !p.has(q)).map((q) => [q, { v: 'unset' }])].filter(([q]) => !taken.has(q)));
      if (decls.size) out[`${id}::as=|>${k}`] = { decls, unread: [] };
    }
    const given = new URLSearchParams(Object.entries(w).filter(([k, v]) => typeof v !== 'object' && String(v) !== String((r.with || {})[k])).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))).toString();
    if (given) { out[id] ||= { decls: new Map(), unread: [] }; out[id].decls.set(figmaWithProperty(id), { v: cssString(given) }); }
  }
  // a placed component the design gives a pointer value of its own where nothing forwards one: what its own sheet draws
  // at that value and not at its rest, over its own (drawnAsOf), each property its rest writes and that value does not
  // unset
  // (never a property this one writes on that part itself, an override the design sets on the instance there, which
  // stands over the state's look as it does in Figma: a selected split button's menu button filled its own way; one it
  // leaves to the placed component's own value, `given`, is no override, so the state's look draws there)
  // (scoped to this one at none of its pointer states, `as=<their pseudo-classes>`: there the browser's own state stands,
  // which a rule of this combination's would otherwise outrank, a link drawn hovered over its own :active)
  // (and the placed one at none of its own, `|<its pseudo-classes>`: there too its own state stands, whatever order the two
  // sheets come in)
  const statesOf = (x, xt = t) => ((pk) => (!pk ? [] : (x.props[pk].pointer || []).map((v) => pseudoClasses(xt)[v]).filter(Boolean).map((y) => y.replace(/^:/, ''))))(Object.keys(x.props || {}).find((k) => x.props[k].role === 'interaction'));
  const restOf = statesOf(c);
  for (const { id, m, w, rest } of drawnAsOf(c, when, mains, t, a)) {
    const own = placedSettings(m, mains, t), P = drawnAt(m, w, mains, own), R = drawnAt(m, rest, mains, own);
    const match = placedOf(a, id, placedAs(a, id, m, mains).M), mine = (k) => new Set(Object.keys(out).filter((y) => { const x = y.split(AT)[0]; return !x.includes('::') && (k === 'root' ? x === id : x.startsWith(`${id}/`) && match[x.slice(id.length + 1)] === k); }).flatMap((x) => [...out[x].decls].filter(([, d]) => !d.given).map(([q]) => q)));
    for (const k of new Set([...Object.keys(P), ...Object.keys(R)])) {
      if (k.includes('::')) continue;
      const p = (P[k] || {}).decls || new Map(), r = (R[k] || {}).decls || new Map(), taken = mine(k);
      const decls = new Map([...[...p].filter(([q, x]) => !r.has(q) || !sameDecl(r.get(q), x)), ...[...r.keys()].filter((q) => !p.has(q)).map((q) => [q, { v: 'unset' }])].filter(([q]) => !taken.has(q)));
      if (decls.size) out[`${id}::as=${restOf.join(',')}|${statesOf(m, own).join(',')}>${k}`] = { decls, unread: [] };
    }
  }
  // a part whose variable modes a pointer state sets: at that state, the mode's declarations the attribute would give
  // (pointerModesOf), each key the part holds a mode under here or at rest; `inherit` where the state takes one away
  for (const [id, { key, at, values, stated }] of pointerModesOf(c, t)) {
    if (!a[id] || !at.has(when[key])) continue;
    const rest = (expand(c, { ...when, [key]: (c.props[key] || {}).default })[id] || {}).modes || {}, here = a[id].modes || {};
    // (a key the build declares nothing under, or a mode of it it declares nothing for, is the attribute's alone: nothing
    // of it is re-declared, so nothing of it is undone)
    for (const k of Object.keys(values)) {
      const of = t.modeTokens[k] || {};
      if (here[k] == null && rest[k] == null) continue;
      const decls = here[k] != null ? of[here[k]] || [] : [...new Set(values[k].flatMap((v) => (of[v] || []).map(([nm]) => nm)))].map((nm) => [nm, 'inherit']);
      if (!decls.length) continue;
      out[id] ||= { decls: new Map(), unread: [] };
      for (const [nm, v] of decls) out[id].decls.set(nm, { v });
    }
    // (the keys stated instead, where the state's modes of them are other than the rest's)
    const of = (m) => new URLSearchParams(Object.entries(m).filter(([k, v]) => stated.includes(k) && v != null).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))).toString();
    if (stated.length && of(here) !== of(rest)) { out[id] ||= { decls: new Map(), unread: [] }; out[id].decls.set(figmaModesProperty(id), { v: cssString(of(here)) }); }
  }
  // a part whose design name a pointer state gives: at that state, where the name differs from the rest's (the markup's
  // attribute), the name as its own custom property (pointerNamesOf); an empty string where the state takes the name away
  // (a part only pointer states draw, a placed focus ring the markup holds all the same, against the attribute the markup
  // names it by: its own name under the variants no pointer state holds, which are the markup's conditions; one no markup
  // holds is pointer-only-part's, where the property draws nothing and names nothing)
  for (const [id, { key }] of pointerNamesOf(c, t)) {
    if (!a[id] || !pointerAt(c, key, when[key])) continue;
    let rest = expand(c, { ...when, [key]: variantDefaults(c)[key] })[id];
    if (!rest) {
      const own = (partsOf(c, t).get(id) || {}).e;
      rest = own && expand({ ...c, anatomy: { ...c.anatomy, [id]: own }, variants: (c.variants || []).filter((v) => !Object.entries(v.when || {}).some(([k, x]) => pointerAt(c, k, x))) }, when)[id];
    }
    if (!rest || (a[id].name ?? null) === (rest.name ?? null)) continue;
    out[id] ||= { decls: new Map(), unread: [] };
    out[id].decls.set(figmaNameProperty(id), { v: cssString(a[id].name ?? '') });
  }
  // a layout or room this one changes on a placed component's frame whose scroll box carries it there (scrollBoxes): written
  // on that box, as its component's own sheet writes it. A way to scroll changed there is said: its component's sheet
  // decides at its own props whether its box is one
  for (const [id, o] of Object.entries(out)) {
    if (id.includes('::') || ![...o.decls.keys()].some((p) => SCROLLED.test(p))) continue;
    let h = id; while (h && a[h] && a[h].kind !== 'instance') h = a[h].parent;
    const m = h && a[h] && a[h].kind === 'instance' && mains(a[h].component, a[h].key ?? null), B = m && scrollBoxes(m);
    if (!B || !B.size) continue;
    const { M } = placedAs(a, h, m, mains), at = h === id ? 'root' : placedOf(a, h, M)[id.slice(h.length + 1)];
    if (!B.has(at) || !M[at]) continue;
    if (/auto/.test((o.decls.get('overflow') || {}).v || '')) o.unread.push('overflowDirection (changed on a frame its component draws with a box for what scrolls: written on the frame, which does not make that box scroll)');
    if (!SCROLLS.test(M[at].overflowDirection || '')) continue;
    const box = new Map();
    for (const [p, d] of [...o.decls]) if (p !== 'overflow' && SCROLLED.test(p)) { box.set(p, p === 'display' ? { ...d, v: d.v.replace(/^inline-/, '') } : d); o.decls.delete(p); }
    if (box.size) out[`${id}::scroll`] = { decls: box, unread: [] };
  }
  const entry = entryOf(c);
  if (entry && out[entry.box]) {
    const at = (on) => expand(c, { ...when, [entry.flag]: on ? entry.on : !entry.on });
    const strip = (e) => ({ ...e, parent: undefined, order: undefined, content: undefined });
    const box = !isColumn((a[entry.box].layout || {}).direction);
    const value = at(true)[entry.value], placeholder = at(false)[entry.placeholder];
    const put = (key, e, keep) => {
      if (!e) return;
      const { decls, unread, unstated } = declarations(strip(e), { holds: false, row: box, grid: (a[entry.box].layout || {}).direction === 'grid' }, namesFor(t));
      out[key] = { decls: new Map(decls.filter(([p]) => keep(p)).map(([p, v, note]) => [p, { v, note }])), unread, ...(unstated && { gaps: unstated.gaps }) };
    };
    put(entry.input, value, () => true);
    // (in a box a variant reorders, the input stands where its value text does, or the placeholder where that is drawn)
    const own = value || placeholder, P = a[entry.box];
    if (out[entry.input] && own && P && P.layout && reordered(c).has(entry.box) && typeof own.order === 'number') out[entry.input].decls.set('order', { v: String(own.order) });
    // (and its place by z-index where the box's children say theirs so)
    if (out[entry.input] && own && restacked(c, t, mains).has(entry.box)) out[entry.input].decls.set('z-index', { v: String((own.order ?? 0) + 1) });
    put(`${entry.input}::placeholder`, placeholder, (p) => p === 'color' || /^(font|line-height|letter-spacing|text-)/.test(p));
  }
  // a placed component in a cell of its own (cellOf): the cell is the item its row lays out, so it takes every property
  // that places and sizes the part among its siblings, and the component fills it
  for (const [id, e] of Object.entries(a)) {
    if (!out[id] || !e || e.kind !== 'instance' || !cellOf(c, id, mains)) continue;
    const own = out[id].decls, moved = [...own].filter(([p]) => PLACING_PROP.test(p)), least = own.get('min-inline-size');
    out[`${id}::cell`] = { decls: new Map([['display', { v: 'flex' }], ...moved.map(([p, d]) => [p, /-size$/.test(p) ? { ...d, hook: d.hook ?? id } : d])]), unread: [] };
    for (const [p] of moved) own.delete(p);
    own.set('flex', { v: '1 1 auto' });
    // (across it too, where the cell is given a height: a size of its own would keep the component from stretching to it)
    if (moved.some(([p]) => p === 'block-size')) own.set('block-size', { v: 'auto' });
    if (least) own.set('min-inline-size', { ...least, hook: '' });
  }
  // a table whose columns are as wide as their widest cell (columnsOf): its grid's, each row a subgrid of it. What places a
  // row or a caption across the column it stood in is its justify-self, down it the table's own rows
  const columns = columnsOf(c, a, mains);
  if (columns && columns.tracks) {
    const at = (id) => (out[id] ||= { decls: new Map(), unread: [] }).decls, item = (id) => (out[`${id}::cell`] ? out[`${id}::cell`].decls : at(id));
    const across = (id) => { const d = item(id), s = d.get('align-self'); d.delete('align-self'); d.set('grid-column', { v: '1 / -1' }); if (s) d.set('justify-self', s); return d; };
    for (const id of columns.boxes) {
      const d = id === 'root' ? at(id) : across(id), gap = d.get('gap'), pack = d.get('justify-content'), cross = d.get('align-items');
      d.set('display', { ...(d.get('display') || {}), v: /^inline/.test((d.get('display') || {}).v || '') ? 'inline-grid' : 'grid' });
      for (const p of ['flex-direction', 'gap', 'justify-content', 'align-items']) d.delete(p);
      if (gap) d.set('row-gap', gap);
      d.set('grid-template-columns', { v: id === 'root' ? columns.tracks : 'subgrid' });
      d.set('align-content', pack || { v: 'start' });
      if (cross) d.set('justify-items', cross);
      if (id !== 'root') d.set('justify-self', { v: 'stretch' });
      else { const m = a[columns.gap].kind === 'instance' && mains(a[columns.gap].component, a[columns.gap].key ?? null), g = (at(columns.gap).get('gap')) || (m && drawn(m, propsAt(m, a[columns.gap].with || {}), mains, t).root.decls.get('gap')); if (g) d.set('column-gap', g); if (columns.align) d.set('justify-content', { v: columns.align === 'start' ? 'start' : columns.align }); }
    }
    for (const id of columns.rows) { const d = across(id); d.set('display', { v: 'grid' }); d.delete('flex-direction'); d.set('grid-template-columns', { v: 'subgrid' }); d.set('justify-self', { v: 'stretch' }); }
    for (const id of columns.loose) across(id);
  }
  // the layers inside another library's icon drawn open are the toolkit's stand-in for that icon (standIn): where the
  // markup the sheet serves holds none of them (ringSettings' foreignLayers), no rule for them, as none would match; the
  // icon's own rule, its colour, stays
  if (t && t.foreignLayers === false) for (const k of Object.keys(out)) if (standIn(a, k.split('::')[0].replace(/\/\*$/, ''))) delete out[k];
  return hooked(out, a, t);
}
/* `parts` (keyed by part) without those no element of the markup carries a hook of, as no rule of theirs would match: the
   layers under a part drawn whole as the project's own icon (`ownIcons`, to-markup's ownIconParts; the icon's own rule, its
   place and colour, stays), and a part the markup written by hand has not (ringSettings' absentParts) with all under it. */
const hooked = (parts, a, t) => {
  const whole = new Set((t && t.ownIcons) || []), gone = new Set((t && t.absentParts) || []);
  if (whole.size || gone.size) for (const k of Object.keys(parts)) { const id = k.split('::')[0].replace(/\/\*$/, ''); if ((whole.size && !whole.has(id) && underAbsent(a, id, whole)) || (gone.size && underAbsent(a, id, gone))) delete parts[k]; }
  return parts;
};
/* Whether a part, or a layer it lies under, is one of `gone`: up its parent chain in anatomy `a`, and for a part no layer
   records there (a text entry's input, `<box>/input`), up its id's own path. */
const underAbsent = (a, id, gone) => {
  for (let p = id; p; p = a[p] ? a[p].parent : (p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : null)) if (gone.has(p)) return true;
  return false;
};
/* Whether a layer lies inside another library's instance drawn open (layers.mjs openForeign, its frame `foreign`), at
   any depth, in anatomy `a` (one combination's, or every layer any combination records): to-markup draws such layers as
   a stand-in (a glyph as a box of its size and colour) and asks frontend-build to draw the icon as the project draws
   that library's; markup written by hand renders it so, an svg whose paths carry no hook of these layers. */
const standIn = (a, id) => { for (let p = a[id] && a[id].parent; p && a[p]; p = a[p].parent) if (a[p].foreign === true) return true; return false; };

/* The rules that hold at one combination, in their order, once for every part read there. Found by an index, not by
   testing each rule: rules grouped by the props they name, then by those props' values, so a combination looks up one
   entry per group (a contract with thousands of combinations has as many rules: testing each at each was most of its
   check, over two minutes). The index follows the list as rulesOf adds to it; a rule's `when` is never changed. */
const RULE_INDEX = new WeakMap();
const valueKey = (keys, w) => keys.map((k) => `${typeof w[k]}:${String(w[k])}`).join('\u0000');
export function rulesAt(rules, full) {
  return indicesAt(rules, full).map((i) => rules[i]);
}
// (the same of any list of `when`s, a contract's variants too: the indices of those that hold, in order)
function indicesAt(rules, full) {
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
/* drawn, and expand, once per case within one rulesOf and the selfCheck after it (each reads a combination as itself
   and as the rest of a pointer state; a list item's fourteen axes multiply to a quarter of a million combinations,
   drawing under two thousand anatomies). A case is what drawn reads of a combination (`key`): the anatomy drawn there,
   as a number (the layers that hold, found by an index, drawn once per set, written out once per anatomy); the props it
   reads itself, the interaction state (a ring) and an entry field's flag; and the anatomy with that flag turned either
   way. Their results are only read. One per contract, library and settings. */
const drawnOnce = (c) => {
  const vs = c.variants || [], entry = entryOf(c), bySet = new Map(), byText = new Map(), anatomies = [], memo = new Map();
  const direct = Object.keys(c.props || {}).filter((k) => c.props[k].role === 'interaction' || (entry && k === entry.flag));
  const A = (w) => {
    const ids = indicesAt(vs, w), key = ids.join();
    if (!bySet.has(key)) {
      const a = drawLayers(c, ids.map((i) => vs[i]).filter((v) => !v.combination), ids.map((i) => vs[i]).filter((v) => v.combination)), text = JSON.stringify(a);
      if (!byText.has(text)) { byText.set(text, anatomies.length); anatomies.push(a); }
      bySet.set(key, byText.get(text));
    }
    return bySet.get(key);
  };
  // (and the anatomy at the rest of each pointer state it is at, which drawn reads for what the state alone gives: the
  // modes it sets and the names it gives, pointerModesOf and pointerNamesOf)
  const rest = (w) => direct.filter((k) => pointerAt(c, k, w[k])).map((k) => A({ ...w, [k]: variantDefaults(c)[k] }));
  const key = (w) => [A(w), ...(entry ? [true, false].map((on) => A({ ...w, [entry.flag]: on ? entry.on : !entry.on })) : []), JSON.stringify(direct.map((k) => w[k])), ...rest(w)].join('|');
  // (only for the contract it was made for: another's drawing would be read from this one's memo)
  const mine = (c2) => { if (c2 !== c) throw new Error('drawnOnce: asked to draw a contract it was not made for'); };
  const draw = (c2, full, mains, t) => { mine(c2); const k = key(full); if (!memo.has(k)) memo.set(k, edgeKeyed(c, drawn(c, full, mains, t, { a: anatomies[A(full)], B: anatomies[A(variantDefaults(c))] }), anatomies[A(full)], mains)); return memo.get(k); };
  draw.expand = (c2, full) => { mine(c2); return anatomies[A(full)]; };
  draw.key = key;
  return draw;
};
/* A drawing with each part inside a placed component this library holds, at that combination, keyed `<id>::edge`: what
   the sheet sets on that component's own part it says through the component's hooks, on the instance (sheetOf;
   code-standard rules 5 and 38), never by a selector inside it. Keyed apart from the part itself, so where a combination draws that
   layer as this component's own (the instance drawn open there), the cascade of the one never stands for the other. A
   part this component passes into a placed component's slot is its own, and stays as it is. */
export const EDGE = '::edge';
// (a part's key at the combination whose anatomy is `a`: its edge key where a placed component it is inside is drawn
// there, as a part is hidden by too where a pointer state takes it away or puts it in)
// (never one this component passes into the placed one, nor one chain names by no placed component: those are its own,
// written as they are, in one cascade with the part at every combination; chain's `passed`, once per contract and part)
const OWN_INSIDE = new WeakMap(), NO_LIB = {};
const passedIn = (c, id, mains) => {
  // (per contract and library lookup, as hostIn keeps its)
  const byLib = OWN_INSIDE.get(c) || OWN_INSIDE.set(c, new WeakMap()).get(c), key = mains || NO_LIB;
  const memo = byLib.get(key) || byLib.set(key, new Map()).get(key);
  // (chain's own refusal is never read as "its own": it throws on, as to-markup's does; no-guess row 82)
  if (!memo.has(id)) { const info = {}; chain(c, namer(c.folder || folderOf(c.component)), id, '', mains, (mains && mains.library) || {}, info); memo.set(id, !info.m || !!info.passed); }
  return memo.get(id);
};
export function edgeKey(c, id, a, mains) {
  if (id.includes('::')) return id;
  if (passedIn(c, id, mains)) return id;
  const ALL = allOf(c), up = (x) => (a[x] || ALL[x] || {}).parent;
  for (let p = up(id); p; p = up(p)) { const e = a[p] || ALL[p]; if (e.kind === 'slot') return id; if (a[p] && e.kind === 'instance' && !e.foreign && e.component && mains && mains(e.component, e.key ?? null)) return `${id}${EDGE}`; }
  return id;
}
function edgeKeyed(c, out, a, mains) {
  let moved = null;
  for (const id of Object.keys(out)) if (!id.includes('::') && edgeKey(c, id, a, mains) !== id) (moved ||= []).push(id);
  if (!moved) return out;
  const keyed = {};
  for (const [id, x] of Object.entries(out)) keyed[moved.includes(id) ? `${id}${EDGE}` : id] = x;
  return keyed;
}
// (the one rulesOf drew its rules with, kept for the selfCheck of those rules)
const DRAWN_FOR = new WeakMap();
const drawnFor = (rules, c, mains, t) => { const x = rules && DRAWN_FOR.get(rules); return x && x.c === c && x.mains === mains && x.t === t ? x.draw : drawnOnce(c); };
/* What the rules that hold at one combination give one part there: per property, the winner by specificity then order. */
function cascadeOf(held, id) {
  const won = new Map();
  for (const r of held) {
    const ps = r.parts[id];
    if (!ps) continue;
    for (const [p, d] of ps) {
      const had = won.get(p);
      if (!had || had.weight <= r.weight) won.set(p, { ...d, weight: r.weight });
    }
  }
  return won;
}

/* The parts a variant swaps for another component inside a placed one, by the keys that say so (AT, placingAt): each such
   part has a key per component that stands there, and two of them can write one hook (the holder's for the part). */
const swapsSelf = (id) => { const i = id.indexOf(AT); return i > 0 && JSON.parse(id.slice(i + AT.length)).some(([p]) => p === id.slice(0, i)); };
const partOfKey = (id) => (id.includes(AT) ? id.slice(0, id.indexOf(AT)) : id.endsWith(EDGE) ? id.slice(0, -EDGE.length) : null);
const swappedParts = (keys) => new Set(keys.filter(swapsSelf).map(partOfKey));
/* The hooks a part's key writes, each by the element it is set on and its name, the property aside. */
const HOOKS_OF = new WeakMap();
function hooksOf(c, id, mains) {
  const byLib = HOOKS_OF.get(c) || HOOKS_OF.set(c, new WeakMap()).get(c), memo = byLib.get(mains) || byLib.set(mains, new Map()).get(mains);
  if (!memo.has(id)) { const E = edgeOf(c, namer(c.folder || folderOf(c.component)), id, '', mains, mains.library || {}); memo.set(id, E ? E.paths.map(([P]) => `${E.selOf(P)} ${nextHook('', P.slice(hookFrom(P, mains)), 'q')}`) : []); }
  return memo.get(id);
}
/* What a combination must still write of a swapped part (swappedParts) after the rules that hold there, settled per hook
   name, never per key: each hook's last write, whichever key made it, against what the component standing there draws; and
   what a component no longer there was given, given back. The give-backs first, and a value they share a hook with said
   again after them, so the last line of a rule is the one that stands. `{ part, property, d, got }`. */
function swapMisses(c, part, now, held, mains) {
  const mine = (o) => Object.keys(o).filter((k) => partOfKey(k) === part);
  const live = mine(now).find((k) => swapsSelf(k)) || `${part}${EDGE}`, keys = [...new Set([...held.flatMap((r) => mine(r.parts)), ...mine(now), live])];
  const reset = { v: 'unset', given: true }, isReset = (d) => !d || (d.v === 'unset' && !!d.given);
  const wants = (now[live] || { decls: new Map() }).decls, own = new Set(hooksOf(c, live, mains)), won = new Map();
  // (a rule writes one combination's component last, so of two keys one rule names, a value stands over a give-back)
  for (const r of [...held].map((x, i) => [x, i]).sort((x, y) => x[0].weight - y[0].weight || x[1] - y[1]).map(([x]) => x)) {
    for (const k of keys.filter((x) => r.parts[x]).sort((x, y) => (swapsSelf(x) ? 1 : 0) - (swapsSelf(y) ? 1 : 0))) for (const [p, d] of r.parts[k]) for (const h of hooksOf(c, k, mains)) {
      const at = won.get(p) || won.set(p, new Map()).get(p), had = at.get(h);
      if (!had || had.rule !== r || !isReset(d)) at.set(h, { ...d, rule: r });
    }
  }
  const back = [], said = [];
  for (const p of new Set([...won.keys(), ...wants.keys()])) {
    const at = won.get(p) || new Map(), want = wants.get(p);
    let shared = false;
    for (const k of keys) {
      if (k === live) continue;
      const hs = hooksOf(c, k, mains), stale = hs.filter((h) => !own.has(h)).map((h) => at.get(h)).find((d) => !isReset(d));
      if (stale) { back.push({ part: k, property: p, d: reset, got: stale.v }); shared ||= hs.some((h) => own.has(h)); }
    }
    const got = [...own].map((h) => at.get(h)), bad = !want ? got.find((d) => !isReset(d)) : want.given ? got.find((d) => d && !isReset(d) && !sameDecl(d, want)) : got.some((d) => !d || !sameDecl(d, want));
    if (bad || (want && !want.given && shared)) said.push({ part: live, property: p, d: want || reset, got: (got.find((d) => !want || !d || !sameDecl(d, want)) || {}).v });
  }
  return [...back, ...said];
}

/* The contract's rules: the defaults, then each variant layer, each saying only what it changes. */
// the parts a pointer state takes away at this combination (outermost only): drawn with the state at its default, gone
// at this one
// a part hidden at a pointer state, and, where it is drawn in a turn's wrapper (turnedParts), the wrapper too, so no box
// keeps its room and its share of the gap
const withTurns = (c, ids, mains) => { const T = turnedParts(c); return ids.flatMap((id) => (T.has(id) ? [id, `${id}::turn`] : cellOf(c, id, mains) ? [id, `${id}::cell`] : [id])); };
function pointerGone(c, full, dflt, mains, t = HOUSE, draw = drawn) {
  const pk = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  if (!pk || full[pk] === dflt[pk] || !(c.props[pk].pointer || []).includes(full[pk])) return [];
  const ex = draw.expand || expand, at = { ...full, [pk]: dflt[pk] }, rest = draw(c, at, mains, t), restA = ex(c, at), nowA = ex(c, full);
  // (a part inside a placed component is drawn at rest only where it overrides the component: one that says only the
  // component's own values, given, is the component's part, and a pointer state that drops it draws it as the component)
  // (one inside a placed component by its edge key, EDGE, said there too: hidden through that component's hooks)
  // (one keyed by its placing, AT, said there too where this combination places its boxes alike: hidden through the hooks
  // of the component that placing draws)
  const own = (id) => (id.includes(AT) ? id.slice(0, id.indexOf(AT)) : id.replace(EDGE, ''));
  const placedAlike = (id) => id.includes(AT) && placingAt(c, { ...nowA, [own(id)]: restA[own(id)] }, own(id), mains) === id.slice(id.indexOf(AT));
  return Object.keys(rest).filter((id) => [...rest[id].decls.values()].some((d) => !d.given) && restA[own(id)] && !nowA[own(id)] && (!id.includes('::') || id.endsWith(EDGE) || placedAlike(id)) && (!restA[own(id)].parent || restA[own(id)].parent === 'root' || nowA[restA[own(id)].parent]));
}

// the parts a pointer state puts in (to-markup's partsOf `pointerShown`), whether the rest of the grid draws them too or
// not: the markup holds each wherever a pointer state of that combination draws it, so the sheet hides it at this
// combination where the contract draws none (outermost only, its insides with it). A ring is the ringed element's outline
const shownMemo = new WeakMap();
function shownParts(c, t = HOUSE) {
  const k = shownMemo.get(c); if (k && k.t === t) return k.ids;
  const ids = shownPartsOf(c, t); shownMemo.set(c, { t, ids }); return ids;
}
function shownPartsOf(c, t) {
  // (partsOf's own reading: a ring is no element, and a part inside a placed component or a slot only pointer states
  // draw is no element this markup holds)
  return [...partsOf(c, t).values()].filter((p) => p.pointerShown && !p.id.includes('::')).map((p) => p.id);
}
/* The parts of `ids` a hide may reach at a combination whose anatomy is `nowA`: never one on the element a part drawn
   there is on. Swap siblings inside a placed instance, its one layer named by each component swapped in (a status icon's
   Error at error, its Success at confirmation), are one element of that component's, so a hide on the one a pointer
   state puts in elsewhere would hide the one this combination draws, as variant order decided. */
const ELEMENT = new WeakMap();
const elementOf = (c, id, mains) => {
  const byLib = ELEMENT.get(c) || ELEMENT.set(c, new WeakMap()).get(c), key = mains || NO_LIB;
  const memo = byLib.get(key) || byLib.set(key, new Map()).get(key);
  if (!memo.has(id)) { const info = {}; chain(c, namer(c.folder || folderOf(c.component)), id, '', mains, (mains && mains.library) || {}, info); memo.set(id, info.m && !info.passed ? JSON.stringify([info.host, info.path.map((x) => x.key)]) : id); }
  return memo.get(id);
};
function sparingDrawn(c, ids, nowA, mains) {
  if (!ids.some((id) => id.endsWith(EDGE))) return ids;
  const drawnOn = new Set(Object.keys(nowA).filter((x) => edgeKey(c, x, nowA, mains).endsWith(EDGE)).map((x) => elementOf(c, x, mains)));
  return ids.filter((id) => !id.endsWith(EDGE) || !drawnOn.has(elementOf(c, id.slice(0, -EDGE.length), mains)));
}
function pointerShown(c, full, t = HOUSE, ex = expand) {
  const ids = shownParts(c, t);
  if (!ids.length) return [];
  const nowA = ex(c, full), all = { ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})), ...c.anatomy };
  return ids.filter((id) => { const p = all[id].parent; return !nowA[id] && (!p || p === 'root' || nowA[p]); });
}

export function rulesOf(c, mains, t = HOUSE) {
  const dflt = variantDefaults(c);
  const layers = [{ when: {} }, ...(c.variants || []).filter((v) => !v.combination), ...(c.variants || []).filter((v) => v.combination)]
    .map((v, i) => ({ v, i })).sort((x, y) => Object.keys(x.v.when || {}).length - Object.keys(y.v.when || {}).length || x.i - y.i).map((x) => x.v);
  const rules = [], unread = new Map(), noParts = new Map(), gaps = new Map(), draw = drawnOnce(c);
  DRAWN_FOR.set(rules, { c, mains, t, draw });
  const whenOf = (v) => (v.combination ? { ...v.when } : Object.fromEntries(Object.entries(v.when || {}).filter(([k, x]) => x !== dflt[k] || v.combination)));
  const swapped = swappedParts(layers.flatMap((v) => Object.keys(draw(c, { ...dflt, ...whenOf(v) }, mains, t))));
  for (const v of layers) {
    const when = whenOf(v);
    const full = { ...dflt, ...when }, held = rulesAt(rules, full);
    const now = draw(c, full, mains, t);
    // (the parts a pointer state takes away here, hidden below)
    const gone = new Set(withTurns(c, sparingDrawn(c, pointerGone(c, full, dflt, mains, t, draw), draw.expand(c, full), mains), mains));
    const parts = {};
    for (const [id, { decls, unread: u, gaps: lacks = [], back, noPart }] of Object.entries(now)) {
      // (what the contract does not record, by the part's own id: said apart from what CSS cannot say, and once)
      for (const g of lacks) { const at = `${id.replace(EDGE, '')}.${g.at}`; gaps.set(`${at} (${g.why})`, { ...g, at }); }
      // (a layer the component it is in has no part for, by that component: no rule, said apart from what CSS cannot say)
      if (noPart) noParts.set(noPart, new Set([...(noParts.get(noPart) || []), id]));
      const lacked = new Set(lacks.map((g) => `${g.at} (${g.why})`));
      for (const f of u) { if (lacked.has(f)) continue; if (!unread.has(f)) unread.set(f, new Set()); unread.get(f).add(id); }
      if (swapped.has(partOfKey(id))) continue;
      const given = cascadeOf(held, id);
      const own = new Map();
      // a property the rules before it set that this combination does not draw goes back to the element's own
      // (to no value at all, `initial`, where the part is keyed afresh by another placing there: drawn's `back`)
      // (written first, so a shorthand this combination draws, `inset`, sets the longhands an unset names, `left`, after it)
      for (const [p] of given) if (!decls.has(p) && given.get(p).v !== 'unset') own.set(p, back ? { v: 'unset', given: true } : { v: 'unset' });
      for (const [p, d] of decls) if (d.given ? given.has(p) && !sameDecl(given.get(p), d) : !given.has(p) || !sameDecl(given.get(p), d)) own.set(p, d);
      if (own.size) parts[id] = own;
    }
    for (const part of swapped) for (const o of swapMisses(c, part, now, held, mains)) (parts[o.part] ||= new Map()).set(o.property, o.d);
    // (two pointer states can hold at once, a control focused from the keyboard is `:focus` and `:focus-visible`: the rule
    // that shows one state's copy hides every other's, so the last state written is the one copy drawn, never two)
    for (const [k, own] of Object.entries(parts)) {
      const copies = (/^.+::pointer=(?!rest$)/.exec(k) || [])[0], d = own.get('display');
      if (copies && d && d.v !== 'none') for (const o of Object.keys(now)) if (o !== k && o.startsWith(copies)) (parts[o] ||= new Map()).set('display', { v: 'none' });
    }
    // a part a pointer state takes away (a field's chevron at focus, where another stands): the markup holds it at every
    // state, so the sheet hides it there (to-markup names it pointerGone); the outermost part gone, its insides with it
    for (const id of gone) if ((cascadeOf(held, id).get('display') || {}).v !== 'none') (parts[id] ||= new Map()).set('display', { v: 'none' });
    // (one a pointer state puts in, held by the markup beyond where the contract draws it, is hidden by selfCheck's rules
    // alone, each naming its whole combination: a hide on a layer would reach combinations that draw it, and showing it
    // again there would take a display this sheet cannot know, a placed component's own)
    if (Object.keys(parts).length || !rules.length) rules.push({ when, weight: Object.keys(when).length, parts });
  }
  // CSS decides by specificity where the contract applies its layers in order, so a combination the two read
  // differently gets a rule of its own, naming every prop the grid is chosen by, which outranks every layer's
  // (as derive's per-combination entries do)
  // a part only a pointer state draws (partsOf `pointerHeld`) is hidden by the base, whatever else holds, and shown by
  // the combinations that draw it (the check below unsets its display there): never hidden at another pointer state,
  // which CSS can hold at once with its own (a menu open at focus stays open while the box is also hovered)
  // (one inside a placed component by its edge key there: hidden through that component's hooks)
  const atRest = draw.expand(c, dflt);
  const held = [...partsOf(c, t).values()].filter((x) => x.pointerHeld && !x.id.includes('::') && !(partsOf(c, t).get(x.e.parent) || {}).pointerHeld).map((x) => edgeKey(c, x.id, atRest, mains));
  if (held.length) {
    const base = rules.find((r) => !Object.keys(r.when).length);
    for (const id of withTurns(c, held, mains)) (base.parts[id] ||= new Map()).set('display', { v: 'none' });
  }
  for (const [key, miss] of groupBy(selfCheck(c, rules, mains, t, draw), (o) => JSON.stringify([o.when, o.except || []]))) {
    const [when, except] = JSON.parse(key), parts = {};
    // (unsets first, as the rules above write them: a shorthand drawn after an unset longhand sets it)
    for (const o of [...miss].sort((a, b) => (a.want == null ? 0 : 1) - (b.want == null ? 0 : 1))) (parts[o.part] ||= new Map()).set(o.property, { v: o.want ?? 'unset', ...(o.note && { note: o.note }), ...(o.given && { given: true }), ...(o.knob && { knob: o.knob }), ...(o.hook !== undefined && { hook: o.hook }) });
    rules.push({ when, weight: Object.keys(when).length, parts, ...(except.length && { except }) });
  }
  const lean = mergeAxes(c, rules);
  DRAWN_FOR.set(lean, { c, mains, t, draw });
  return { rules: lean, unread, noParts, gaps: [...gaps.values()] };
}
/* The rules with each prop dropped from a condition where the rules that differ only in that prop's value all say the
   same: a part's look that only two props decide was one rule per combination of the others too (a component's 13,855;
   every matched-styles answer of a reading weighs the whole sheet). The rules join where the last of them stood, only
   where no rule between them names a part of theirs under a condition that can hold together with theirs, so no
   rule's place in the cascade moves, and each value the prop has is in the group, so the same combinations are reached.
   A new list: the index rulesAt keeps follows the list it was built on. Proven by selfCheck, which replays the cascade. */
function mergeAxes(c, rules) {
  // (a swapped part's keys one, as they can write one hook)
  const swapped = swappedParts(rules.flatMap((r) => Object.keys(r.parts))), placeOf = (id) => (swapped.has(partOfKey(id)) ? partOfKey(id) : id);
  const tag = (v) => `${typeof v}:${String(v)}`, byName = ([a], [b]) => (a < b ? -1 : 1);
  const values = (k) => { const p = (c.props || {})[k] || {}; return (p.type === 'boolean' ? [false, true] : p.values || [Symbol('unlisted')]).map(tag); };
  const sigOf = (r) => JSON.stringify([Object.entries(r.parts).sort(byName).map(([id, m]) => [id, [...m]]), r.except || []]);
  let out = rules, changed = true;
  while (changed) {
    changed = false;
    for (const k of [...new Set(out.flatMap((r) => Object.keys(r.when)))].sort()) {
      const want = values(k), groups = new Map();
      out.forEach((r, i) => {
        if (!(k in r.when) || (r.except || []).some(([x]) => x === k) || !Object.keys(r.parts).length) return;
        const rest = Object.fromEntries(Object.entries(r.when).filter(([x]) => x !== k).sort(byName));
        const key = JSON.stringify([sigOf(r), rest]);
        if (!groups.has(key)) groups.set(key, { rest, at: [], seen: new Set() });
        const g = groups.get(key); g.at.push(i); g.seen.add(tag(r.when[k]));
      });
      const drop = new Set(), put = new Map();
      for (const g of groups.values()) {
        if (g.at.length < 2 || g.at.length !== g.seen.size || !want.every((v) => g.seen.has(v))) continue;
        const first = g.at[0], last = g.at[g.at.length - 1], mine = new Set(g.at), r0 = out[last], ids = new Set(Object.keys(r0.parts).map(placeOf));
        let safe = true;
        for (let i = first + 1; i < last && safe; i++) {
          if (mine.has(i)) continue;
          if (drop.has(i) || put.has(i)) { safe = false; continue; }
          const o = out[i];
          if (Object.keys(o.parts).some((id) => ids.has(placeOf(id))) && Object.entries(g.rest).every(([x, v]) => !(x in o.when) || o.when[x] === v)) safe = false;
        }
        if (!safe) continue;
        for (const i of g.at) drop.add(i);
        drop.delete(last);
        put.set(last, { when: g.rest, weight: r0.weight, parts: r0.parts, ...(r0.except && { except: r0.except }) });
      }
      if (put.size) { out = out.flatMap((r, i) => (drop.has(i) ? [] : [put.get(i) || r])); changed = true; }
    }
  }
  return out;
}
const groupBy = (list, f) => list.reduce((m, x) => m.set(f(x), [...(m.get(f(x)) || []), x]), new Map());

/* Every combination the grid draws: each prop a layer is chosen by, across its values, less those not drawn. */
const INVALID = new WeakMap();
export function combinations(c) {
  const keys = [...new Set((c.variants || []).flatMap((v) => Object.keys(v.when || {})))];
  const values = (k) => { const p = c.props[k] || {}; return p.type === 'boolean' ? [false, true] : p.values || [p.default]; };
  // (by an index, as rulesAt finds rules: a list item's 245,760 against its 242 left out took five seconds one by one)
  const out = INVALID.get(c) || (c.invalid || []).map((w) => ({ when: w })); INVALID.set(c, out);
  const invalid = (m) => indicesAt(out, m).length > 0;
  return keys.reduce((acc, k) => acc.flatMap((m) => values(k).map((v) => ({ ...m, [k]: v }))), [{}]).filter((m) => !invalid(m));
}

/* The combinations whose drawn declarations the cascade does not rebuild: none, or it is a defect. */
export function selfCheck(c, rules, mains, t = HOUSE, draw = null, { each = false } = {}) {
  rules ||= rulesOf(c, mains, t).rules;
  draw ||= drawnFor(rules, c, mains, t);
  const dflt = variantDefaults(c);
  const out = [], P = partsOf(c, t);
  // (a part a variant swaps inside a placed component, checked by the hook names the sheet writes: swapMisses)
  const swapped = swappedParts(rules.flatMap((r) => Object.keys(r.parts))), naming = new Set(rules.map((r, i) => (Object.keys(r.parts).some((id) => swapped.has(partOfKey(id))) ? i : -1)));
  // Two combinations that differ in nothing this check reads are one check: what drawn reads of each (draw.key), the
  // same at the pointer state's rest (pointerGone), and what the rules that hold there give, part by part. Each is
  // checked once and its findings said of every combination that shares it. `each`: every combination checked on its
  // own (the test that the two agree).
  const pk = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  // (and what the rules give there, part by part, all this check reads of them: rules that differ but give the same)
  // (each part's by the rules that name it and hold, once per such set)
  const said = new Map();
  const given = (ids) => {
    const naming = new Map(), out = [];
    for (const i of ids) for (const id of Object.keys(rules[i].parts)) { if (!naming.has(id)) naming.set(id, []); naming.get(id).push(i); }
    for (const id of [...naming.keys()].sort()) {
      const h = naming.get(id), k = `${id}|${h.join()}`;
      if (!said.has(k)) said.set(k, [...cascadeOf(h.map((i) => rules[i]), id)].map(([p, g]) => `${p}:${g.v}`).sort().join(';'));
      out.push(`${id}=${said.get(k)}`);
    }
    return out.join('\n');
  };
  const seen = new Map();
  for (const m of combinations(c)) {
    const full = { ...dflt, ...m }, ids = indicesAt(rules, full), held = ids.map((i) => rules[i]);
    const sig = each ? null : [draw.key(full), pk ? draw.key({ ...full, [pk]: dflt[pk] }) : '', given(ids), ...(swapped.size ? [ids.filter((i) => naming.has(i)).join()] : [])].join('#');
    if (sig != null && seen.has(sig)) { for (const o of seen.get(sig)) out.push({ ...o, when: m }); continue; }
    const from = out.length;
    // the parts a pointer state takes away or puts in, hidden here (below), so never a display this one lacks; less one
    // inside a placed component that drawn draws here in that component's own values alone (given): the component's own
    // part, there whatever the contract records, as pointerGone reads a part the state drops
    const now = draw(c, full, mains, t), own = (id) => !!now[id] && now[id].decls.size > 0 && [...now[id].decls.values()].every((d) => d.given);
    const nowA = draw.expand(c, full), hidden = sparingDrawn(c, [...pointerGone(c, full, dflt, mains, t, draw), ...pointerShown(c, full, t, draw.expand).map((id) => edgeKey(c, id, nowA, mains)).filter((id) => !own(id))], nowA, mains);
    const gone = new Set(withTurns(c, hidden, mains));
    const here = new Set([...swapped, ...swappedParts(Object.keys(now))]);
    for (const part of here) for (const o of swapMisses(c, part, now, held, mains)) if (!(o.property === 'display' && [...gone].some((id) => partOfKey(id) === part))) out.push({ when: m, part: o.part, property: o.property, want: o.d.v, got: o.got, ...(o.d.note && { note: o.d.note }), ...(o.d.given && { given: true }), ...(o.d.knob && { knob: o.d.knob }) });
    for (const [id, { decls }] of Object.entries(now)) {
      if (here.has(partOfKey(id))) continue;
      const got = cascadeOf(held, id);
      for (const [p, d] of decls) if (d.given ? got.has(p) && !sameDecl(got.get(p), d) : !got.has(p) || !sameDecl(got.get(p), d)) out.push({ when: m, part: id, property: p, want: d.v, got: got.get(p)?.v, ...(d.note && { note: d.note }), ...(d.knob && { knob: d.knob }), ...(d.hook !== undefined && { hook: d.hook }) });
      // (a pointer state's hide is the check below's, never a declaration this one lacks)
      for (const [p, g] of got) if (!decls.has(p) && g.v !== 'unset' && !(p === 'display' && gone.has(id))) out.push({ when: m, part: id, property: p, want: undefined, got: g.v });
    }
    // and a part a pointer state takes away stays hidden there, whatever a rule of the same weight gives it
    // (one only a pointer state draws is hidden here except while its own state holds, which the browser can match at once
    // with this combination's: a menu open at focus stays open while the box is also hovered)
    const ptr = (k, v) => (c.props[k] || {}).role === 'interaction' && ((c.props[k] || {}).pointer || []).includes(v);
    const exceptOf = (id) => { const x = P.get(id.replace(/::(turn|cell)$/, '').replace(EDGE, '')); return x && x.pointerHeld ? [...new Set(x.pointerAdds.flatMap((w) => Object.entries(w).filter(([k, v]) => ptr(k, v) && full[k] !== v).map(([k, v]) => `${k}=${v}`)))].map((kv) => kv.split('=')) : []; };
    for (const id of withTurns(c, hidden, mains)) { const g = cascadeOf(held, id).get('display'); if (!g || g.v !== 'none') { const ex = exceptOf(id); out.push({ when: m, part: id, property: 'display', want: 'none', got: g?.v, ...(ex.length && { except: ex }) }); } }
    if (sig != null) seen.set(sig, out.slice(from));
  }
  return out;
}

// a part's state written after its id (`::after`); `::empty`, the part while it holds no element (Figma's empty frame,
// which keeps its size there: a text alone in it does not count, a limit named in the README)
// (`words=<value>`, a text's span of words that pointer value draws, `rest` the one drawn otherwise: pointerWordsOf)
// (`pointer=<value>`, a placed component's copy that pointer value gives its props, `rest` the one drawn otherwise:
// pointerWithOf)
// (`icon=<component>`, the mark of a drawing a swap takes while it draws that component, its own colour's rule: drawn;
// keyed at no weight, so a variant's override on the part, written later, wins)
// (the condition a size kept only while empty is written under: the box holding no element; from-code reads it back)
export const EMPTY_ONLY = ':not(:has(*))';
// (a label holding its own input, wrappedOf, is empty of what the design draws while it holds that alone)
const emptySel = (m) => (m && wrappedOf(m) ? `:not(:has(> :not(${nativeOf(m)})))` : EMPTY_ONLY);
const pseudoSel = (p) => (!p || p === 'turn' || p === 'cell' ? '' : p === 'scroll' ? ' > [data-scroll]' : p === 'empty' ? EMPTY_ONLY : p.startsWith('words=') ? ` > [data-words="${p.slice(6)}"]` : p.startsWith('run=') ? ` > [data-run="${p.slice(4)}"]` : p.startsWith('pointer=') ? `[data-pointer="${p.slice(8)}"]` : p.startsWith('icon=') ? `:where([data-icon=${JSON.stringify(p.slice(5))}])` : `::${p}`);
// (the steps down to a part through what is written round it that is no part: its frame's box for what scrolls, the row group
// round a table's own rows, rowGroupsOf, and the cell round a placed component, cellOf and hostCellOf)
// (a numbered copy's cell takes its first's name, as its hook does)
/* A numbered copy that stands in a cell of its own is alone there: it is its cell that is counted among the cells of that name. */
export const countedByCell = (s) => s.replace(/(\[data-cell="[^"]*"\]) > ((?:\[data-part="[^"]*"\]|\.[\w-]+)):nth-child\((\d+) of [^)]*\)/g, '$1:nth-child($3 of $1) > $2');
const cellSel = (c, s) => `[data-cell="${partSeg(c, copyOfOnce(c, s) || s)}"]`, cellStep = (c, s, n, mains) => `${scrollStep(c, s)}${rowGroupsOf(c, n, mains).has(s) ? '[data-rows] > ' : ''}${cellOf(c, s, mains) || hostCellOf(c, s, n, mains) ? `${cellSel(c, s)} > ` : ''}`;
/* A part's selector: the root, then each part on its way down, by child combinators (code-standard rule 5). */
// (copyOf once per placed component and part: chain names every nested part through it, and a contract does not change)
const COPIES = new WeakMap();
const copyOfOnce = (m, k) => { if (!COPIES.has(m)) COPIES.set(m, new Map()); const got = COPIES.get(m); if (!got.has(k)) got.set(k, copyOf(m, k)); return got.get(k); };
// (the first of a placed component's numbered copies, which shares its hook with them: a rule for it alone counts it the
// first among those, or it holds for every copy, a calendar's first week's disabled day drawn so in every week)
const FIRSTS = new WeakMap();
/* A numbered copy's place among the elements that share its first's hook, `:nth-child(<place> of …)`: its rank among the
   first and the first's every copy in the order the markup draws them, never the number its id ends with, which counts
   a sibling drawn otherwise between them (`tab_2` selected, its own hook: `tab_3` is the second `tab`). The first is
   ranked in the same list (a copy drawn before it takes its own place); a part with no copies is 1. Tested by
   test-to-code.mjs. */
export const copyPlace = (m, k) => {
  const first = (/_\d+$/.test(k) && copyOfOnce(m, k)) || (hasCopies(m, k) ? k : null), a = m.anatomy || {};
  if (!first) return 1;
  const all = [first, ...Object.keys(a).filter((x) => /_\d+$/.test(x) && copyOfOnce(m, x) === first)];
  const n = (x) => Number((/_(\d+)$/.exec(x) || [0, 1])[1]);
  all.sort((x, y) => (a[x].order ?? 0) - (a[y].order ?? 0) || n(x) - n(y));
  return all.indexOf(k) + 1;
};
const hasCopies = (m, k) => { if (!FIRSTS.has(m)) FIRSTS.set(m, new Set(Object.keys(m.anatomy || {}).map((x) => /_\d+$/.test(x) && copyOfOnce(m, x)).filter(Boolean))); return FIRSTS.get(m).has(k); };
function chain(c, n, id, rootCond, given = null, library = {}, info = null) {
  const mains = given || (() => null);
  const [own, pseudo = ''] = id.split('::');
  // (a part of a placed component's own, drawnAsOf's look on it: the instance's selector, then the part's own names
  // under that component's root)
  if (pseudo.startsWith('as=')) {
    // (this one at none of its pointer states: each pseudo-class not on it, focus not within it either)
    // (and the placed one at none of its own, on its own element)
    const [states, k] = [pseudo.slice(3, pseudo.indexOf('>')), pseudo.slice(pseudo.indexOf('>') + 1)], [holder, placed = ''] = states.split('|');
    const none = (list) => { const x = list.split(',').filter(Boolean).map((y) => `:not(:${y})${/^focus/.test(y) ? `:not(:has(:${y}))` : ''}`).join(''); return x ? `:where(${x})` : ''; };
    const e = allOf(c)[own], m = e && e.component && mains(e.component, e.key ?? null), base = chain(c, n, own, rootCond + none(holder), given, library) + none(placed);
    if (!m || k === 'root') return base;
    const n2 = namer(m.folder || folderOf(m.component), n.naming), pre = n2.root + through(n2, m);
    return base + chain(m, n2, k, '', given, library).slice(pre.length);
  }
  const entry = entryOf(c);
  const segs = [];
  let at = own;
  if (entry && own === entry.input) { segs.push('input'); at = entry.box; }
  if (own.endsWith('/*')) { segs.push('*'); at = own.slice(0, -2); }
  for (; at && at !== 'root'; at = (c.anatomy[at] || findAdded(c, at) || {}).parent) segs.unshift(at);
  // (an instance of a component the library does not hold is drawn as a mark, to-markup's data-icon: no control inside
  // it to reach, whatever its name says. Held or not is the markup's own question, layers.mjs placedOf of the library
  // the markup is given, never `mains`, a lookup of its own that reads names case-blind and holds none two contracts
  // share; with no library given, none is held, as the markup draws every placed instance then)
  const markOnly = (e) => e.kind === 'instance' && !heldBy(library || {}, e);
  // (a part drawn in a wrapper, turnedParts, is reached through it; `::turn` is the wrapper itself)
  const turned = turnedParts(c), wrapper = (s) => `[data-turn="${partSeg(c, s)}"]`, copyMark = pseudo.startsWith('pointer='), tailSel = copyMark ? '' : pseudo === 'empty' ? emptySel(own === 'root' ? c : (({ kind, component, key = null }) => kind === 'instance' && mains(component, key))(allOf(c)[own] || {})) : pseudoSel(pseudo);
  const seg = (s, i) => { const e = c.anatomy[s] || findAdded(c, s) || {};
    if (pseudo === 'turn' && i === segs.length - 1) return cellStep(c, s, n, mains) + wrapper(s);
    if (pseudo === 'cell' && i === segs.length - 1) return scrollStep(c, s) + cellSel(c, s);
    // (a copy's own `[data-pointer]` on its hook, the host the markup puts it on, before the control inside: a placed
    // button's native <button>)
    // (one turned a quarter is shown and hidden at its turn's wrapper, which the markup marks too: a hidden copy's
    // wrapper would keep its box)
    if (copyMark && i === segs.length - 1 && turned.has(s)) return `${cellStep(c, s, n, mains)}${wrapper(s)}${pseudoSel(pseudo)}`;
    const mark = copyMark && i === segs.length - 1 ? pseudoSel(pseudo) : '';
    return cellStep(c, s, n, mains) + (turned.has(s) ? `${wrapper(s)} > ` : '') + (s === '*' ? '*' : n.part(s === 'input' && entry && own === entry.input ? 'input' : partSeg(c, s)) + mark + (markOnly(e) ? '' : through(n, e.kind === 'instance' && e.component, heldIn(c, s, mains), e.kind === 'instance' && mains ? mains(e.component, e.key ?? null) : null))); };
  // a part inside a placed component is that component's own: named as its own sheet names it, under the instance
  const hostAt = segs.findIndex((s) => (c.anatomy[s] || findAdded(c, s) || {}).kind === 'instance');
  const host = hostAt >= 0 && hostAt < segs.length - 1 && segs[hostAt], m = host && (() => { const he = c.anatomy[host] || findAdded(c, host); return mains(he.component, he.key); })();
  // what this component puts in that placed component's slot (its fill: a list item's content) is this component's own,
  // under the slot as the placed component names it, by this component's own hooks, as the markup draws it (to-markup's
  // fillSelector)
  const upOf = (s) => (c.anatomy[s] || findAdded(c, s) || {}).parent;
  const fillAt = m ? segs.findIndex((s, i) => i > hostAt && (c.anatomy[upOf(s)] || findAdded(c, upOf(s)) || {}).kind === 'slot') : -1;
  if (fillAt > 0) return [chain(c, n, upOf(segs[fillAt]), rootCond, given, library), ...segs.slice(fillAt).map((s, i) => seg(s, fillAt + i))].join(' > ') + pseudoSel(pseudo);
  if (m) {
    // (the placed component as the combination that adds this part draws it: a host each variant adds at its own props
    // names the part by the variant that draws it there, never by whichever variant allOf meets first)
    const adds = (c.variants || []).find((v) => !v.combination && v.add && v.add[own]);
    // (and matched to the placed component's parts among what is drawn there alone: a base part by the defaults, never
    // beside a layer only another combination draws in its place, a picker's chevron and the clear icon at rest)
    const here = drawnWhere(c, own);
    const all = here || (adds ? { ...allOf(c), ...expand(c, { ...variantDefaults(c), ...adds.when }) } : allOf(c)), inner = [];
    // (the component placed there as that combination places it, which may swap to another: hostIn's)
    const hm0 = (all[host] && all[host].component && mains(all[host].component, all[host].key)) || m;
    // each placed component names its own parts, down to the next one placed in it, which names the rest
    for (let h = host, hm = hm0, rest = segs.slice(hostAt + 1); rest.length && hm;) {
      const n2 = namer(hm.folder || folderOf(hm.component), n.naming);
      // (a layer's path under the instance: its id past the instance's, or, for an id that does not start with it, its
      // boxes' down from the instance, its own last: never an id cut at the instance's length, which names nothing)
      const rel = (s) => (s.startsWith(`${h}/`) ? s.slice(h.length + 1) : (((all[s] || {}).parent === h || !(all[s] || {}).parent) ? s.split('/').pop() : `${rel(all[s].parent)}/${s.split('/').pop()}`));
      const { M, back } = placedAs(all, h, hm, mains), match = placedOf(all, h, M), own = (s) => back[match[rel(s)]] || rel(s);
      const next = rest.slice(0, -1).findIndex((s) => all[s] && all[s].kind === 'instance' && mains(all[s].component, all[s].key));
      const take = next >= 0 ? rest.slice(0, next + 1) : rest;
      // (a numbered copy of the placed component's, which shares its first's hook, counted among those: partSelector's)
      // (and one the placed component draws in its turn's wrapper, turnedParts, reached through that wrapper, as its own
      // sheet reaches it)
      const hmTurned = turnedParts(hm), ownSeg = (k) => { const first = /_\d+$/.test(k) && copyOfOnce(hm, k), p = n2.part(partSeg(hm, first || k)), w = hmTurned.has(first || k) ? `[data-turn="${partSeg(hm, first || k)}"] > ` : ''; return countedByCell(cellStep(hm, k, n2, mains) + w + (first || hasCopies(hm, k) ? `${p}:nth-child(${copyPlace(hm, k)} of ${p})` : p)); };
      // (a component of the library's this one puts where the placed one draws a placeholder drawing, a picker's options
      // slot holding a grid, is passed to it as content: drawn under this one's own hook for it, to-markup's placedItem)
      const passed = (s) => passedAsContent(hm, own(s), all[s], library);
      inner.push(...take.map((s, i) => ((i === next || i === take.length - 1) && passed(s) ? n.part(partSeg(c, s)) : ownSeg(own(s))) + (i === next ? through(n, all[s].component, heldIn(hm, own(s), mains), mains ? mains(all[s].component, all[s].key ?? null) : null) : '')));
      // (`info`: the instance this component places, and the component whose own part the last one is, by that one's key:
      // what edgeOf sets a hook for; `passed`, one this component passes in, its own)
      // (and `path`, each placed component down to it with the key of what it places next, or of the part: a middle one's
      // forward, edgeOf)
      // (`passed` at any level: a part of what this component passes in, or inside it, is its own)
      if (info) { (info.path ||= []).push({ m: hm, key: own(take[take.length - 1]), id: take[take.length - 1], e: all[take[take.length - 1]] }); info.passed ||= take.some((s, i) => (i === next || i === take.length - 1) && passed(s)); }
      if (info && take.length === rest.length) Object.assign(info, { host, m: hm, k: own(take[take.length - 1]) });
      rest = rest.slice(take.length);
      if (rest.length) { h = take[take.length - 1]; hm = mains(all[h].component, all[h].key); }
    }
    return [n.root + rootCond + through(n, c), ...segs.slice(0, hostAt + 1).map(seg), ...inner].join(' > ') + pseudoSel(pseudo);
  }
  return [n.root + rootCond + through(n, c), ...segs.map(seg)].join(' > ') + tailSel;
}
/* Whether the instance `x`, put where component `m` records its part `k`, is passed to it as content: a component of the
   library's in the place of a placeholder drawing an instance swap of `m`'s takes, drawn under the passing one's own
   name (to-markup's placedItem). */
const passedAsContent = (m, k, x, library) => {
  const X = m.anatomy[k] || findAdded(m, k), mx = X && X.kind === 'instance' && heldBy(library || {}, X), mine = x && heldBy(library || {}, x);
  return !!(X && X.kind === 'instance' && Object.values(m.props || {}).some((q) => q.type === 'instance' && (q.swaps || []).includes(k)) && X.component !== x.component && (!mx || isDrawing(mx)) && mine && !isDrawing(mine));
};
// the selector the sheet styles a part by, at no condition: what the markup's parity mapping names it by
/* A part inside a placed component this library holds, by that component's own names under the instance; else null. */
/* A component that is a drawing alone: no props, nothing but boxes and shapes (a placeholder slot, a mark). */
/* A placed drawing alone the library holds (isDrawing) that an instance swap of `c`'s takes at `id` (a slot's
   placeholder): to-markup draws it as a mark (data-icon, swapOf), which no sheet of the drawing's own draws. */
export const swappedDrawing = (c, id, e, mains) => e.kind === 'instance' && isDrawing(mains(e.component, e.key)) && Object.values(c.props || {}).some((q) => q.type === 'instance' && (q.swaps || []).includes(id));
/* Where a combination places a part's boxes otherwise than the contract records them (chain reads each box's record,
   the anatomy's or the variant's that adds it): a variant that swaps a placed instance for another component, or
   detaches one around the part (layers.mjs expand), or swaps the part itself, an instance a placed component draws. The part is then keyed by that placing, `::at=` and each such box
   as this combination draws it, so its hooks are named as the element drawn there reads them (edgeOf); '' where every
   box is placed as recorded. */
export const AT = '::at=';
function placingAt(c, a, id, mains) {
  const moved = [], said = () => (moved.length ? `${AT}${JSON.stringify(moved)}` : '');
  // (the part itself, first: another component there, told by folder as hookFrom tells it, a change of key alone none;
  // left out where no hook reaches it so, one passed in as content its own element whatever stands there)
  const x = a[id], r = x && x.kind === 'instance' && (c.anatomy[id] || findAdded(c, id));
  if (r && r.kind === 'instance') {
    const [mx, mr] = [x, r].map((y) => mains && mains(y.component, y.key ?? null));
    if (mx && mr && folderOfC(mx) !== folderOfC(mr)) { moved.push([id, x.kind, x.component, x.key ?? null]); if (!placingReaches(c, `${id}${said()}`, mains)) moved.pop(); }
  }
  for (let p = a[id] && a[id].parent; p && p !== 'root' && a[p]; p = a[p].parent) {
    const x = a[p], r = c.anatomy[p] || findAdded(c, p);
    if (r && (x.kind !== r.kind || (x.kind === 'instance' && (x.component !== r.component || (x.key ?? null) !== (r.key ?? null))))) moved.push([p, x.kind, x.kind === 'instance' ? x.component : null, x.kind === 'instance' ? x.key ?? null : null]);
  }
  return said();
}
/* The contract with each such box recorded as that placing draws it, once per contract and placing. */
const PLACED_AT = new WeakMap();
function placedAt(c, moved) {
  const memo = PLACED_AT.get(c) || PLACED_AT.set(c, new Map()).get(c);
  if (!memo.has(moved)) {
    const anatomy = { ...c.anatomy }, variants = (c.variants || []).map((v) => ({ ...v, ...(v.add && { add: { ...v.add } }), ...(v.set && { set: { ...v.set } }) }));
    for (const [p, kind, component, key] of JSON.parse(moved)) {
      const as = (r) => { const x = { ...r, kind }; delete x.component; delete x.key; return kind === 'instance' ? { ...x, component, ...(key != null && { key }) } : x; };
      if (anatomy[p]) anatomy[p] = as(anatomy[p]);
      // (the box as this placing draws it at every combination: no variant swaps or detaches it again)
      for (const v of variants) { if (v.add && v.add[p]) v.add[p] = as(v.add[p]); if (v.set) for (const k of ['kind', 'component', 'key']) delete v.set[`${p}.${k}`]; }
    }
    memo.set(moved, { ...c, anatomy, variants });
  }
  return memo.get(moved);
}
/* Whether a part keyed by its placing (AT) is reached through a placed component's hooks there: else it is said. */
const placingReaches = (c, id, mains) => !!edgeOf(c, namer(c.folder || folderOf(c.component)), id, '', mains, (mains && mains.library) || {});
export const isDrawing = (m) => !!m && !Object.keys(m.props || {}).length && Object.values(m.anatomy || {}).every((x) => x && ['container', 'graphic'].includes(x.kind));
export const nestedSelector = (c, n, id, mains, library = {}) => (hostIn(c, id, mains) ? chain(c, n, id, '', mains, library) : null);
/* The same for a part inside a placed component this one draws in its own slot's sample (a card's avatar, a rail's
   items): no sheet rule of this one's reaches it, its component's own sheet draws it, but a reading finds it there. */
export const sampleSelector = (c, n, id, mains, library = {}) => (!hostIn(c, id, mains) && hostIn(c, id, mains, false, true) ? chain(c, n, id, '', mains, library) : null);
/* The same for a part inside a placed component that has numbered copies (copyOf), which share its hook: no sheet rule
   reaches it (a rule would hold for every copy), but the markup sets it through `parts`, and a reading finds it under
   its own copy, counted among those that share the hook (partSelector's :nth-child). */
export const copySelector = (c, n, id, mains, library = {}) => {
  const a = allOf(c), h0 = hostOf(a, id);
  if (!h0 || hostIn(c, id, mains) || !hostIn(c, id, mains, true)) return null;
  // (the copy is the outermost placed instance above it that has numbered copies: a part two deep, an icon tile's box
  // inside a copied cell, is counted under that cell, never under the tile, which has none of its own)
  const copied = (k) => !!copyOf(c, k) || Object.keys(a).some((x) => x !== k && copyOf(c, x) === k);
  let h = h0; for (let q = h0; q && q !== 'root' && a[q]; q = a[q].parent) if (a[q].kind === 'instance' && copied(q)) h = q;
  const s = chain(c, n, id, '', mains, library), own = n.part(partSeg(c, h)), seg = n.part(partSeg(c, copyOf(c, h) || h)), i = s.indexOf(own);
  // (a chain that names the copy by no hook of this component's has counted it already, by the placed component's own
  // (chain's ownSeg: a copy of a held host's): that is the selector. Spliced at no index, it was no selector at all
  // (2026-12-18: a table's second cell of a held column, every reading of the table refused by the page))
  if (i < 0) return s;
  return countedByCell(`${s.slice(0, i)}${seg}:nth-child(${copyPlace(c, h)} of ${seg})${s.slice(i + own.length)}`);
};
export const selectorOf = (c, n, id, mains = null, library = {}) => (id === 'root' ? n.root + through(n, c) : chain(c, n, id, '', mains, library));
// (the library kept on it, `library`, for what a placed component draws open: layers.mjs foreignOpened)
// (`settingsOf`, by folder: each placed component's own settings, its pointer states' pseudo-classes among them, where the
// caller has them; the holder's otherwise, placedSettings)
export const heldOf = (library, settingsOf = null) => Object.assign((name, key = null) => heldBy(library, { component: name, key }), { library, glyphOf: (name, key = null, w = null) => placedGlyphIn(library, name, key, w), glyphDefault: (name, key = null) => defaultGlyphIn(library, name, key), ...(settingsOf && { settingsOf }) });
const findAdded = (c, id) => (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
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

/* The stylesheet. */
export const toCss = (c, folder, opts = {}) => sheetAndGaps(c, folder, opts).css;
/* Whether the contract centres any layer on the inline axis: its constraints, in the anatomy, added by a variant, or set
   by one (as `<id>.constraints` or `<id>.constraints.horizontal`). */
export const centresAcross = (c) => [c.anatomy, ...(c.variants || []).map((v) => v.add)].some((a) => Object.values(a || {}).some((e) => ((e || {}).constraints || {}).horizontal === 'center'))
  || (c.variants || []).some((v) => Object.entries(v.set || {}).some(([k, x]) => (/\.constraints$/.test(k) && (x || {}).horizontal === 'center') || (/\.constraints\.horizontal$/.test(k) && x === 'center')));
/* ── hooks across a placed component's edge (code-standard rules 5, 38) ─── */

/* Where a rule's part `id` is inside a placed component (its edge key, EDGE, or a placed component's own part at a
   pointer state, `::as=…>part`): the instance it sets a hook on (`sel`, under `rootCond`; `host`, its key here), and
   `path`, each placed component down to the part with its key there, the last the component and part the hook is
   for: a part that is itself a placed instance, its component's root. Null for any other part, and for one this
   component passes in (its own). `selOf`: the element a path's hook is set on, `sel` but for one this component swaps in
   (hookFrom). */
// (the instance's own element, never the control inside it a component wrapping one draws, `through`: that is its own)
function hostSel(c, n, host, rootCond, mains, library) {
  const sel = chain(c, n, host, rootCond, mains, library), e = allOf(c)[host] || {};
  const thr = e.kind === 'instance' ? through(n, e.component, heldIn(c, host, mains), mains ? mains(e.component, e.key ?? null) : null) : '';
  return thr && sel.endsWith(thr) ? sel.slice(0, -thr.length) : sel;
}
// (a part that is a placed instance is drawn by two sheets: the one placing it, which writes where it sits and what it
// overrides on it, and its component's own, its root's look. Both are set, each read where its sheet declares it: the
// placing one's part (`place`, only where it writes that property, as its rule outweighs the root's) and the root
// (`part`); review and a project's option pills, 2026-12-11. `[path, kind]` pairs.)
// (but a drawing alone a swap of that component takes, swappedDrawing: drawn as its own mark (to-markup swapOf), which no
// sheet of the drawing's draws, so it is that component's own part, read there alone; S2 F45, a page's slot border)
// (each leg as the page placing it draws it, `e`: an instance it swaps there to another component the library holds is
// that one, never the one its host records; one it does not hold is the host's mark, its own part, read as recorded)
const pathsOf = (path, mains) => {
  const last = path[path.length - 1], pe = last.e && last.e.kind === 'instance' && mains && mains(last.e.component, last.e.key ?? null) && last.e;
  const e = last.key !== 'root' && (pe || allOf(last.m)[last.key]), m = e && e.kind === 'instance' && mains && mains(e.component, e.key ?? null);
  return m && !swappedDrawing(last.m, last.key, e, mains) ? [[path, 'place'], ...pathsOf([...path, { m, key: 'root' }], mains)] : [[path, 'part']];
};
/* Where a path's hooks start: at the last leg whose component its holder does not record there (one the page swaps it
   to), by folder, whose hooks these are: no holder's sheet forwards to a component it does not place, so the page sets
   that one's own hooks, on that one's own element (edgeOf's `selOf`): on the holder's, every such component in it would
   inherit them. */
const hookFrom = (P, mains) => {
  for (let i = P.length - 1; i > 0; i--) { const r = allOf(P[i - 1].m)[P[i - 1].key], m = r && r.kind === 'instance' && mains(r.component, r.key ?? null); if (!m || folderOfC(m) !== folderOfC(P[i].m)) return i; }
  return 0;
};
const swappedSel = (sel, at, mains) => (P) => { const i = hookFrom(P, mains); return i ? at(P[i - 1].id) : sel; };
function edgeOf(c, n, id, rootCond, mains, library) {
  // (a part keyed by its placing, placingAt: its hooks those of the components that placing draws, set on the instance's
  // element as the markup names it, by the records: a box detached around it keeps the names its component gave it)
  const at = id.indexOf(AT);
  // (its forwards named as the recorded placing names them, `named`, the deepest legs alike: a component placing this
  // one sets the forward of the layer as its records reach it, whatever box this combination draws around it)
  if (at >= 0) {
    const E = edgeOf(placedAt(c, id.slice(at + AT.length)), n, `${id.slice(0, at)}${EDGE}`, rootCond, mains, library);
    if (!E) return null;
    const O = edgeOf(c, n, `${id.slice(0, at)}${EDGE}`, rootCond, mains, library);
    const named = (P) => { const o = O && O.paths[O.paths.length - E.paths.length + E.paths.findIndex(([x]) => x === P)]; return o ? [O.host, o[0]] : [E.host, P]; };
    const sel = hostSel(c, n, E.host, rootCond, mains, library);
    return { ...E, sel, selOf: swappedSel(sel, (k) => chain(c, n, k, rootCond, mains, library), mains), named };
  }
  if (id.endsWith(EDGE)) {
    const info = {};
    chain(c, n, id.slice(0, -EDGE.length), '', mains, library, info);
    if (!info.m || info.passed) return null;
    const sel = hostSel(c, n, info.host, rootCond, mains, library);
    return { sel, selOf: swappedSel(sel, (k) => chain(c, n, k, rootCond, mains, library), mains), host: info.host, paths: pathsOf([...info.path], mains) };
  }
  const as = /^([^:]+)::as=([^|>]*)\|?([^>]*)>(.+)$/.exec(id);
  if (!as || as[4] === 'root') return null;
  const e = allOf(c)[as[1]], m0 = e && e.component && mains && mains(e.component, e.key ?? null);
  if (!m0) return null;
  // (this one at none of its pointer states, and the instance at none of its own, on its element or within it: chain's
  // `as=` reading, held on the instance's element)
  const none = (list, within) => { const x = list.split(',').filter(Boolean).map((y) => `:not(:${y})${within || /^focus/.test(y) ? `:not(:has(:${y}))` : ''}`).join(''); return x ? `:where(${x})` : ''; };
  const sel = hostSel(c, n, as[1], rootCond + none(as[2]), mains, library) + none(as[3], true), info = {};
  chain(m0, namer(m0.folder || folderOf(m0.component), n.naming), as[4], '', mains, library, info);
  const deep = info.m && !info.passed, inside = (k) => chain(c, n, `${as[1]}::as=${as[2]}|${as[3]}>${k}`, rootCond, mains, library);
  return { sel, selOf: swappedSel(sel, inside, mains), host: as[1], paths: pathsOf(deep ? [{ m: m0, key: info.host, id: info.host }, ...info.path] : [{ m: m0, key: as[4] }], mains) };
}
/* The names of the hooks (rules.mjs hookName). A part's, by its component (`X`) and key there (`p`), a numbered copy (or
   the first where copies follow) by its place among them, so one copy is set alone, as a crossing rule's nth-child did;
   and a forward: the name a component `X` reads where it places another in its part `p`, for the part at `rest` below
   it (each placed component down to it with its key there, edgeOf's path), and sets the next one down with, so a
   component placing it sets that one instance's part, never a middle component's every instance of the inner one (an
   instance of the same component nested further in, or put in a slot there, still inherits it: REFERENCE says so), and
   its own value gives way there as a crossing rule's did. */
const folderOfC = (X) => X.folder || folderOf(X.component);
const copyAt = (X, p) => { const first = /_\d+$/.test(p) && copyOfOnce(X, p); return first ? { first, at: copyPlace(X, p) } : p !== 'root' && hasCopies(X, p) ? { first: p, at: copyPlace(X, p) } : null; };
const segOf = (X, p) => { const cp = copyAt(X, p); return p === 'root' ? 'root' : cp ? `${partSeg(X, cp.first)}-${cp.at}` : partSeg(X, p); };
const partHook = (prefix, X, p, q) => hookName(prefix, folderOfC(X), segOf(X, p), q);
const forwardHook = (prefix, X, p, rest, q) => hookName(prefix, folderOfC(X), [segOf(X, p), ...rest.map((x) => segOf(x.m, x.key))].join('-'), q);
// (the next name down a middle component sets: the inner one's hook, or the next middle's forward)
const nextHook = (prefix, rest, q) => (rest.length === 1 ? partHook(prefix, rest[0].m, rest[0].key, q) : forwardHook(prefix, rest[0].m, rest[0].key, rest.slice(1), q));
/* A declaration set through a hook: its value as the hook carries it. `unset` that the component's own value gives
   (`given`) is `initial`, the hook unset, so its own draws; one that takes the component's away is empty, which leaves
   the property invalid at computed-value time, drawn as unset (CSS Variables 1 §3,
   https://www.w3.org/TR/css-variables-1/#guaranteed-invalid: an empty value is valid and not the guaranteed-invalid
   one; CSS Values 5, https://drafts.csswg.org/css-values-5/#invalid-substitution). A padding is two hooks, its block and
   its inline sides, as the part reads it (logicalPadding); a radius is one, or four (`split`, splitsCorners), a corner each
   (cornersOf). */
function hookValues(p, d, knob, split = false) {
  const text = d.v === 'unset' ? (d.given ? 'initial' : '') : d.knob ? knob(d.knob, d.v) : d.v;
  return p === 'padding' ? logicalPadding(text) : p === 'border-radius' && split ? cornersOf(text) : [[p, text]];
}
/* Whether a component sets corners inside what it places that are not all alike: it sets each on a hook of its own, in every
   rule, so they turn with the reading direction as its own do (radiusLines) and a hook of the whole radius always holds one
   value, which any corner can take. */
const splitsCorners = (rules) => rules.some((r) => Object.entries(r.parts || {}).some(([id, decls]) => /::as=/.test(id) || id.endsWith(EDGE) || id.includes(AT) ? decls.has('border-radius') && topWords(decls.get('border-radius').v).length > 1 : false));
/* A padding as its block and inline sides, logically (as paddingLines writes one), from one to four values; a keyword or
   an empty value on both. */
export function logicalPadding(value) {
  const words = []; let depth = 0, cur = '';
  for (const ch of String(value)) { if (ch === '(') depth++; if (ch === ')') depth--; if (!depth && ch === ' ') { if (cur) words.push(cur); cur = ''; } else cur += ch; }
  if (cur) words.push(cur);
  const [t, e = t, b = t, st = e] = words;
  if (!words.length) return [['padding-block', value], ['padding-inline', value]];
  return [['padding-block', t === b ? t : `${t} ${b}`], ['padding-inline', st === e ? st : `${st} ${e}`]];
}
/* An interaction state's rule that differs from the box before it by its fill alone: it takes an outline in forced
   colours (sheetOf). */
/* The outline a state that differs by its fill alone takes in forced colours (knowledge/code/accessibility.md, *An
   outline, never only a shadow*): its style and the system's colour, Highlight (CSS Color 4 §6.2,
   https://drafts.csswg.org/css-color-4/#css-system-colors), and nothing the design does not state: the shorthand leaves
   its width at the initial `medium` (CSS UI 4 §3.2, https://drafts.csswg.org/css-ui-4/#propdef-outline-width; a
   shorthand sets each longhand it omits to its initial value, CSS Cascade 4 §1.2,
   https://drafts.csswg.org/css-cascade-4/#shorthand) and writes no offset, whose initial is 0 (CSS UI 4 §3.5). The 2px
   and -2px it was written with before were no one's (S2 NG-b, no-guess row 21). */
export const FORCED_OUTLINE = 'solid Highlight';
const forcedOutline = (c, r, decls) => Object.keys(r.when).some((k) => (c.props[k] || {}).role === 'interaction') && [...decls].every(([p, { v }]) => /^background/.test(p) && v !== 'unset');
/* The frame a part takes in forced colours where only paint tells the checked state (checkedKey, the library's own word):
   every fill is the canvas's colour there, every text's and border's one system colour, and no shadow is drawn, so the
   state would show nothing (knowledge/code/accessibility.md, *Forced colours: what else the palette takes*). Drawn as a
   border's image, which forced colours leave (CSS Color Adjustment 1 §3.1,
   https://drafts.csswg.org/css-color-adjust-1/#forced-colors-properties), as wide as `medium` is (CSS Backgrounds 3
   §3.3, https://drafts.csswg.org/css-backgrounds-3/#border-width): it takes no room, so nothing moves; the outline stays
   hover's and the focus ring's, so a checked control still shows its focus; and what the part holds keeps its own
   ground, where a fill of Highlight would put a glyph in the text's colour on it. A text's own stands outside its box
   (border-image-outset, CSS Backgrounds 3 §5.4, https://drafts.csswg.org/css-backgrounds-3/#border-image-outset): forced
   colours paint a plate behind each line, over what the box draws (CSS Color Adjustment 1 §3.1), which hides one inside. */
export const FORCED_FRAME = 'linear-gradient(Highlight, Highlight) 1 / 3px';
/* The rules that frame it, each { when, parts, frame }, read by comparing the component checked and not, whichever is its
   default, at every combination of its other props that changes it (a pointer's states left out: the state's look at rest
   stands under them). A part whose fill is not the unchecked one's is framed; where no part is and nothing but paint
   differs, the parts painted otherwise are (the root, where the unchecked state alone draws them). A border or a part that
   comes or goes, a size, words or a placed component's own props still show there, and take none. */
const FRAMES = new WeakMap();
// (the contract's own field names, though CSS has some of them too: the paint forced colours replace, and what is no look)
const LOST_PAINT = new Set(['background', 'color', 'shadow']), NOT_DRAWN = new Set(['name', 'collections', 'order', 'withKeys']);
const checkedFrames = (c, t) => framesOf(c).map((r) => ({ ...r, parts: hooked({ ...r.parts }, expand(c, { ...variantDefaults(c), ...r.when }), t) })).filter((r) => Object.keys(r.parts).length);
const framesOf = (c) => {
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
/* What a glyph drawn as a box cut to its shape (a mask, a clip-path) takes in forced colours, where every fill is the
   canvas's colour and a gradient is dropped, so it would vanish (knowledge/code/accessibility.md, *Forced colours: what
   else the palette takes*): the colour of the text it stands with, a system colour, which forced colours keep. `null`
   for a part that is none. Alone in its frame, or beside glyphs of its own fill, it takes the text's colour; one of
   several fills laid over each other is a picture, and keeps its own colours, as an image does there. One laid out of
   the flow beside anything but glyphs is a ground, or a mark on one: a text's colour there would hide the words. */
const shapedParts = (c, rules) => new Set(rules.flatMap((r) => Object.entries(r.parts).filter(([id, d]) => (allOf(c)[id] || {}).kind === 'graphic' && [...d].some(([p, { v }]) => (p === 'mask' || p === 'clip-path') && v !== 'unset' && v !== 'none')).map(([id]) => id)));
const forcedGlyph = (c, id, shaped) => {
  if (!shaped.has(id)) return null;
  const all = allOf(c), e = all[id], up = all[e.parent], beside = Object.entries(all).filter(([k, x]) => k !== id && x.parent === e.parent).map(([, x]) => x);
  if (!up || (up.layout && !e.absolute && !leavesFlow(e.position)) || !beside.length) return 'text';
  if (beside.some((x) => x.kind !== 'graphic')) return null;
  return beside.every((x) => !x.background || JSON.stringify(x.background) === JSON.stringify(e.background)) ? 'text' : 'picture';
};
// (a control's words are its element's own system colour, CSS Color 4 §6.2: a button's, a disabled one's, a link's)
const GLYPH_INK = [['', 'CanvasText'], [':where(a[href] *)', 'LinkText'], [':where(button *)', 'ButtonText'], [':where(:disabled *)', 'GrayText']];
/* What a rule's part takes in forced colours, by property. */
const forcedMarks = (c, r, id, decls) => (r.frame ? [['border-image', (allOf(c)[id] || {}).kind === 'text' ? `${FORCED_FRAME} / 3px` : FORCED_FRAME]] : forcedOutline(c, r, decls) ? [['outline', FORCED_OUTLINE]] : []);

export const placesAny = (c) => JSON.stringify([c.anatomy, (c.variants || []).map((v) => [v.add, v.set])]).includes('"instance"') || /"[^"]*component":/.test(JSON.stringify(c.variants || []));
/* The hooks one component `c` of `library` sets on what it places, each as the component that reads it does:
   ['part', folder, key, property] for a part's own property (['place', …] for a placed instance's, read only where the
   component placing it writes that property: pathsOf), and ['forward', folder, key, property, rest] for a
   middle component's forward, `rest` each placed component below it down to the part, [folder, key].
   Read from its rules under `t`, the settings its sheet is written with (its library's, `settingsOf`, the house's where
   none), outside the token names (only parts and properties are read). `mains`, the one lookup (heldOf) of a build that
   asks it of many: what is worked out of a placed component is kept by it, so each is worked out once, not once per
   component placing it, and goes with the build. Tested by test-to-code.mjs. */
export function edgeDemandsOf(c, library, settingsOf = null, t = (settingsOf && settingsOf(c.folder)) ?? HOUSE, mains = heldOf(library, settingsOf)) {
  if (!placesAny(c)) return [];
  const opened = openForeign(c, library), n = namer(c.folder || folderOf(c.component));
  const out = new Map(), put = (row) => out.set(JSON.stringify(row), row);
  const plain = plainRules(c, mains, t), split = splitsCorners(plain);
  for (const r of [...plain, ...checkedFrames(opened, t)]) for (const [id, decls] of Object.entries(r.parts)) {
    const E = edgeOf(opened, n, id, '', mains, library);
    if (!E) continue;
    const qs = [...decls].flatMap(([p, d]) => hookValues(p, d, (k, v) => v, split).map(([q]) => q));
    for (const q of [...qs, ...forcedMarks(opened, r, id, decls).map(([q]) => q)]) for (const [P, kind] of E.paths) {
      const I = P[P.length - 1];
      // (a placed component's root that is the part of the one holding it, which writes that property on the part in
      // its own base rule: the holder's part rule, a child chain, always outweighs the root's own, so the root's hook is
      // never what draws; not demanded (report f0002698: an avatar given an order twice, the root's always beaten). Kept
      // where the root draws on a control inside its host (through), another element)
      if (P.length > 1 && I.key === 'root' && !controlOf(I.m, []) && baseWrites(P[P.length - 2].m, P[P.length - 2].key, q, mains)) continue;
      put([kind, folderOfC(I.m), I.key, q]);
      for (let i = hookFrom(P, mains); i < P.length - 1; i++) put(['forward', folderOfC(P[i].m), P[i].key, q, P.slice(i + 1).map((x) => [folderOfC(x.m), x.key])]);
    }
  }
  return [...out.values()];
}
/* A component's rules as its own sheet has them, opened (openForeign) and outside any sheet's token names (asked while
   another component's sheet is written, a name it cannot give would be said as that one's; review, 2026-12-11), once per
   lookup (`mains`, which holds the library and its settings) and settings: its own demands and its holders' (baseWrites)
   read the same ones. Only read. */
const PLAIN_RULES = new WeakMap();
function plainRules(c, mains, t) {
  const byC = PLAIN_RULES.get(mains) || PLAIN_RULES.set(mains, new Map()).get(mains), byT = byC.get(c) || byC.set(c, new Map()).get(c);
  if (!byT.has(t)) {
    const was = writing; writing = null;
    // (a list of its own, so the drawings rulesOf keeps by the list it made, DRAWN_FOR, are let go)
    try { byT.set(t, [...rulesOf(openForeign(c, mains.library), mains, t).rules]); } finally { writing = was; }
  }
  return byT.get(t);
}
/* The lookup the last build of a library's hooks asked (edgeHooks), by its settings, which the sheets written after it ask
   for the same rules (baseWrites): a new build makes its own, so nothing is carried from one to the next. */
const PLAIN_LOOKUP = new WeakMap();
const plainLookup = (library, settingsOf, fresh = false) => {
  const by = PLAIN_LOOKUP.get(library) || PLAIN_LOOKUP.set(library, new Map()).get(library), key = settingsOf || null;
  if (fresh || !by.has(key)) by.set(key, heldOf(library, settingsOf));
  return by.get(key);
};
/* Whether component `m`'s own base rule (no condition) writes property `q` on its part `key`, as its sheet would. */
const BASE_WRITES = new WeakMap();
function baseWrites(m, key, q, mains) {
  const L = BASE_WRITES.get(mains) || BASE_WRITES.set(mains, new Map()).get(mains);
  if (!L.has(m)) {
    const base = plainRules(m, mains, (mains.settingsOf && mains.settingsOf(m.folder)) ?? HOUSE).find((r) => !Object.keys(r.when).length && !r.except), by = new Map();
    for (const [id, decls] of Object.entries((base && base.parts) || {})) by.set(id, new Set([...decls].flatMap(([p, d]) => hookValues(p, d, (k, v) => v).map(([x]) => x))));
    L.set(m, by);
  }
  return !!(L.get(m).get(key) || new Set()).has(CORNERS.includes(q) ? 'border-radius' : q);
}
/* Every hook a library's components set, by the folder of the component that reads it: its edgeDemandsOf rows.
   `demands`, each component's where the caller keeps them (edge-store.mjs), given the one lookup all of them share. */
const EDGE_HOOKS = new WeakMap();
export function edgeHooks(library, settingsOf = null, demands = null) {
  const memo = !demands && (EDGE_HOOKS.get(library) || EDGE_HOOKS.set(library, new Map()).get(library));
  if (memo && memo.has(settingsOf)) return memo.get(settingsOf);
  const out = new Map(), mains = plainLookup(library, settingsOf, true);
  for (const c of Object.values(library)) for (const row of (demands ? demands(c, mains) : edgeDemandsOf(c, library, settingsOf, undefined, mains))) {
    if (!out.has(row[1])) out.set(row[1], new Map());
    out.get(row[1]).set(JSON.stringify(row), row);
  }
  const done = new Map([...out].map(([f, rows]) => [f, [...rows.values()].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b), 'en'))]));
  if (memo) memo.set(settingsOf, done);
  return done;
}

/* The sheet, the tokens it could not name and every fact the contract does not record ({ css, missing, unstated }): each
   said at the top of the sheet. The command fails on a token not named, and counts the rest on stderr. `unstated` is the
   one shape a translator counts its gaps in (derive.cjs), the tokens not named among them; `assisted`, by
   rule, each layer taken for a placed component's part by its place where several could be (pickedByPlace), said on stderr. */
export function sheetAndGaps(c, folder, opts = {}) {
  const { out: { css, gaps }, missing } = withTokenNames(c, opts.settings, () => sheetOf(c, folder, opts));
  const said = missingSaid(c.component, missing), all = [...gaps, ...[...missing.keys()].map((name, i) => ({ at: name, kind: 'token-collection', why: said[i] }))];
  const assisted = opts.library ? pickedByPlace(c, opts.library, heldOf(opts.library, opts.settingsOf)) : opts.mains ? pickedByPlace(c, {}, opts.mains) : {};
  return { css: said.length ? css.replace('\n', `\n/* Not named: ${said.join('; ').replace(/\*\//g, '* /')}. */\n`) : css, missing, unstated: { gaps: all, assisted } };
}
/* A padding of four values that differ at start and end, as the model holds it (top end bottom start), written logically:
   the physical shorthand's right is the design's end only left to right. One of fewer values is symmetric: as it was. */
function paddingLines(value) {
  const words = topWords(value);
  if (words.length !== 4 || words[1] === words[3]) return null;
  const [t, e, b, st] = words;
  return [['padding-block', t === b ? t : `${t} ${b}`], ['padding-inline', `${st} ${e}`]];
}
/* Corners that differ at start and end, as the model holds them (`border-radius`: top start, top end, bottom end, bottom
   start, then the same down after a `/`), each written by its own flow-relative longhand, so they turn with the reading
   direction as the padding and a border's sides do: CSS has no logical shorthand of them (CSS Logical 1 §4.6,
   https://www.w3.org/TR/css-logical-1/#border-radius-properties). Corners alike at both sides: as they were. */
function radiusLines(value) {
  const [[, a], [, b], [, d], [, e]] = cornersOf(value);
  return a === b && d === e ? null : cornersOf(value);
}
const CORNERS = ['start-start', 'start-end', 'end-end', 'end-start'].map((k) => `border-${k}-radius`);
/* A radius as its four corners, each by its longhand: across, then down where they differ; a keyword or an empty value on each. */
function cornersOf(value) {
  const words = topWords(value), cut = words.indexOf('/');
  const halves = (cut < 0 ? [words] : [words.slice(0, cut), words.slice(cut + 1)]).map(([a = value, b = a, d = a, e = b]) => [a, b, d, e]);
  return CORNERS.map((q, i) => [q, halves.map((h) => h[i]).join(' ')]);
}
function sheetOf(c, folder, { naming, layer = 'components', settings = HOUSE, mains: given, library, settingsOf = null, hooks: read = null } = {}) {
  const n = namer(folder, naming);
  // every question of a placed instance (held or a mark, what it draws inside, its own parts' names) is asked of the one
  // library the markup is given, as the markup asks it (layers.mjs placedOf); `mains` only where no library is given
  const mains = library ? heldOf(library, settingsOf) : given;
  // the hooks this component reads: those the components placing it set (edgeHooks, of the whole library; `hooks`
  // where the caller has them), as edgeDemandsOf rows
  let rows = read || (library && Object.keys(library).length ? edgeHooks(library, settingsOf).get(folder) : null) || [];
  // and the root's size where a variant chooses it: fixed (a number or a token, never hug or fill) at the defaults and in
  // every variant that sets it, one of them to another length. A size the caller chooses, read through the root's own
  // hook with the design's value as its fallback, so a page can choose it per breakpoint, which an attribute cannot (one
  // value) and a page rule cannot (an earlier layer loses to this one): a knob, code-standard rule 38
  // (knowledge/code/css-architecture.md, Custom properties, "A knob") (report 80790276)
  for (const [f, q] of [['width', 'inline-size'], ['height', 'block-size']]) {
    const fixed = (v) => typeof v === 'number' || (typeof v === 'string' && v !== 'hug' && v !== 'fill');
    const base = ((c.anatomy || {}).root || {})[f], sets = (c.variants || []).filter((v) => v.set && `root.${f}` in v.set).map((v) => v.set[`root.${f}`]);
    if (fixed(base) && sets.length && sets.every(fixed) && sets.some((v) => v !== base) && !rows.some((r) => r[0] === 'part' && r[2] === 'root' && r[3] === q)) rows = [...rows, ['part', folder, 'root', q]];
  }
  library ||= {};
  // (another library's instance whose insides the contract records is drawn open, as the markup draws it: openForeign)
  if (Object.keys(library).length) c = openForeign(c, library);
  const { rules, unread, noParts, gaps } = rulesOf(c, mains, settings);
  const lines = [`/* ${BANNER} */`];
  // (never a prop whose key code cannot use: no markup sets it, and no rule is written on it)
  const keys = [...new Set(rules.flatMap((r) => Object.keys(r.when)))].filter((k) => IDENT.test(k));
  const hooks = keys.map((k) => {
    const p = c.props[k] || {};
    if (p.role === 'interaction') return `${k}: ${Object.entries(pseudoClasses(settings)).filter(([x]) => (p.pointer || []).includes(x)).map(([, ps]) => ps).join(', ')}`;
    if (entryOf(c) && k === entryOf(c).flag) return `${k}: the input's own :placeholder-shown`;
    if (k === disabledKey(c, settings)) return `${k}: the control's disabled`;
    if (wrappedOf(c) && k === checkedKey(c)) return `${k}: the input's own :checked`;
    return `${k}: ${n.attr(k)}${p.type === 'boolean' ? '' : `="${(p.values || []).join('|')}" (default ${p.default}, or none)`}`;
  });
  if (hooks.length) lines.push(`/* Chosen by: ${said(hooks.join('; '))}. */`);
  const parts = [...new Set(rules.flatMap((r) => Object.keys(r.parts)))].filter((id) => id.split('::')[0] !== 'root');
  const nested = (id) => chain(c, n, id, '', mains, library).split(' > ').pop();
  const named = (id) => (hostIn(c, id, mains) || hostIn(c, id, mains, false, true) ? `${nested(id)} (the placed component's own part)` : id.endsWith('/*') ? `${n.part(partSeg(c, id.slice(0, -2)))} > * (any child)` : entryOf(c) && id.startsWith(entryOf(c).input) ? `${n.part('input')} (${entryOf(c).element === 'textarea' ? 'a <textarea>' : 'an <input>'}; ${entryOf(c).placeholder} is its ::placeholder)` : n.part(partSeg(c, id)));
  if (parts.length) lines.push(`/* Parts: ${said([...new Set(parts.map((id) => id.split('::')[0]))].map((id) => `${id} ${named(id)}`).join(', '))}. */`);
  // (the parts the markup written by hand carries no hook of, ringSettings' absentParts: said, as no rule names them)
  if (settings && (settings.absentParts || []).length) lines.push(`/* Not in the markup, so no rule for them or the layers under them: ${said(settings.absentParts.map((id) => `${id} ${n.part(partSeg(c, id))}`).join(', '))}. */`);
  // (the parts the markup draws whole as the project's own icon, `ownIcons`: said, as no rule names the layers under them)
  if (settings && (settings.ownIcons || []).length) lines.push(`/* Drawn whole as the project's own icon, so no rule for the layers under it: ${said(settings.ownIcons.map((id) => `${id} ${n.part(partSeg(c, id))}`).join(', '))}. */`);
  const at = (ids) => [...new Set([...ids].map((id) => id.replace(EDGE, '')))].join(', ');
  if (noParts.size) lines.push(`/* No part of the component it is in, so no rule here (the markup is to draw it, with a style of its own): ${said([...noParts].map(([inside, ids]) => `${at(ids)} (inside ${inside}, which has none for it)`).join('; '))}. */`);
  if (unread.size) lines.push(`/* Not written, as CSS cannot say it: ${said([...unread].map(([f, ids]) => `${f} on ${at(ids)}`).join('; '))}. */`);
  if (gaps.length) lines.push(`/* Not recorded by the contract, so not written (${gaps.length}): ${said(gaps.map((g) => `${g.at} (${g.why})`).join('; '))}. */`);
  const held = [], ordered = statesInOrder(rules, c, settings, held);
  if (held.length) lines.push(`/* Drawn in the design's own order where both states hold, as moving one would change what it draws alone: ${said(heldPairs(held, c).join('; '))}. */`);
  // (a boolean variable another collection's mode moves is written as that collection's default mode has it: tokens/modes.cjs)
  const moved = booleansIn(c, settings).filter((x) => settings.booleanModes[x].otherwise);
  if (moved.length) lines.push(`/* Shown or hidden as the default mode of the collection it points into has it; another mode there says otherwise, and is not written: ${said(moved.map((x) => `${x} (${settings.booleanModes[x].otherwise.join(', ')})`).join('; '))}. */`);
  const face = [...new Set([...browserLook(hostedCell(n, c) ? 'div' : controlOf(c)), ...(formOf(c) ? browserLook(formOf(c).element) : [])])];
  if (face.length) lines.push('', '@layer base {', `  ${n.root}${through(n, c)} { ${face.map((p) => `${p}: unset;`).join(' ')} }`, '}');
  for (const id of Object.keys(everyLayer(c))) {
    const look = [...new Set([...browserLook(layerElement(c, id)), ...((popoverOf(c) || { popover: [] }).popover.includes(id) ? browserLook('[popover]') : [])])];
    // (a cell written round a placed component is the page's element, not the component: cellOf)
    if (look.length) lines.push('', '@layer base {', `  ${n.element ? `${n.root} ` : ''}${cellOf(c, id, mains) ? cellSel(c, id) : n.part(partSeg(c, id))} { ${look.map((p) => `${p}: unset;`).join(' ')} }`, '}');
  }
  // (a cell and a row group written round what is no part of theirs, hostCellOf and rowGroupsOf: no box, and none of the look
  // the browser gives them passed down)
  const bare = [...Object.keys(everyLayer(c)).map((id) => [hostCellOf(c, id, n, mains), `${n.root} ${cellSel(c, id)}`]), ...[...new Map([...rowGroupsOf(c, n, mains)].map(([id, el]) => [`${n.root}${through(n, c)} > ${scrollStep(c, id)}${el}[data-rows]`, el]))].map(([q, el]) => [el, q])].filter(([el]) => el);
  for (const [el, q] of bare) if (browserLook(el).length) lines.push('', '@layer base {', `  ${q} { ${browserLook(el).map((p) => `${p}: unset;`).join(' ')} }`, '}');
  lines.push('', `@layer ${layer} {`, ...bare.map(([, q]) => `  ${q} { display: contents; }`));
  // (a cell whose component its holder takes away, dom.js `hidden`, is no cell of the row)
  if (n.element) for (const id of Object.keys(everyLayer(c))) if (cellOf(c, id, mains) || hostCellOf(c, id, n, mains)) lines.push(`  ${chain(c, n, `${id}::cell`, '', mains, library)}:empty { display: none; }`);
  const signAt = lines.length;
  // each boolean variable a part shows or hides by, declared per mode (booleanDecls)
  for (const [sel, p, v] of booleanDecls(c, settings)) lines.push(`  ${sel} {`, `    ${p}: ${v};`, '  }');
  // (PLACES passed through a box-less host by inheritance, browser-fact:display-contents-passes-inheritance)
  if (through(n, c)) lines.push(`  ${n.root}:not([hidden]) { display: contents; }`);
  // (a host with no box drops what its holder sets on it as a flex item; the control takes it by inheritance, which flows
  // through display: contents (CSS Display 3, https://drafts.csswg.org/css-display-3/#valdef-display-contents; CSS
  // Cascade 4, https://drafts.csswg.org/css-cascade-4/#inheriting). :where weighs nothing, so a value the component's own
  // rule sets on its control stands, and a holder that sets none passes the initial value, as before)
  if (through(n, c)) lines.push(`  :where(${n.root}:not([hidden])${through(n, c)}) { ${PLACES.map((q) => `${q}: inherit;`).join(' ')} }`);
  // (the native input a label holds, wrappedOf: over the whole of what is drawn, seen through, so a press, a drag and a file
  // dropped anywhere on it are its own; what it lies in is the label, positioned at no weight, on the host where there is
  // one, which passes it on, so a holder's own position for it stands. Its focus ring, unseen with it, is the label's till
  // the design's own rule says another)
  if (wrappedOf(c)) {
    const box = n.root + through(n, c), input = nativeOf(c);
    // (last in the label it paints over every layer that says no place; where they say theirs (restacked, the label isolated), one over the last)
    const over = Math.max(0, ...rules.flatMap((r) => Object.values(r.parts)).map((x) => Number((x.get('z-index') || {}).v) || 0));
    lines.push(`  :where(${n.root}) { position: relative; }`, `  :where(${box}:has(> ${input}:focus-visible)) { outline: auto; }`,
      `  ${box} > ${input} { position: absolute; inset: 0; inline-size: 100%; block-size: 100%; margin: 0; opacity: 0; cursor: inherit;${over ? ` z-index: ${over + 1};` : ''} }`);
  }
  // a popover: shut, the browser draws none, which the display written here would undo; open, its place is the browser's
  for (const id of (popoverOf(c) || { popover: [] }).popover) lines.push(`  ${n.element ? `${n.root} ` : ''}${n.part(partSeg(c, id))}[popover]:not(:popover-open) { display: none; }`);
  // a knob is read before the value it stands in for: the ring a part gives way to its holder's, and the disabled dim a
  // holder sets to 1 on what it holds so it dims once (code-standard rule 62), named as the scaffold names them
  const knob = (k, v) => `var(--${(naming && naming.prefix) || ''}${k}, ${v})`;
  const dis = disabledKey(c, settings);
  // (a text drawn one block per paragraph, rules.mjs splitsParagraphs: its grid and row gap only where it holds the
  // blocks, so markup written by hand, its words one run, renders as it did; :has is Baseline widely available)
  const blocked = new Set(rules.flatMap((r) => Object.keys(r.parts)).filter((id) => paragraphed(c, id, settings)));
  // a hook this component's part reads: the value it draws itself as the fallback, or none where it draws nothing there
  // (`unset`: the hook unset, the property invalid at computed-value time, which draws as unset; CSS Values 5,
  // https://drafts.csswg.org/css-values-5/#invalid-substitution)
  const prefix = (naming && naming.prefix) || '';
  // (a part's own rule reads its hook by the part's name, every copy of it alike; a numbered copy's own hook, which a
  // placer sets for that copy alone, is given to that one on a rule of its own, nth-child as chain counts copies; a
  // placed instance's (`place`) only where a rule of this one writes it, never declared on the base)
  const reads = new Map(), placeOnly = new Set(), copies = [], put = (id, q) => (reads.get(id) || reads.set(id, new Set()).get(id)).add(q);
  for (const [kind, , key, q] of rows) if (kind === 'part' || kind === 'place') { const cp = copyAt(c, key), first = cp ? cp.first : key; put(first, q); if (kind === 'place') placeOnly.add(`${first}\0${q}`); if (cp) copies.push([cp, key, q]); }
  // (every name by the folder this sheet is written for: `me`, the contract under it)
  const me = c.folder === folder ? c : { ...c, folder };
  const split = splitsCorners(rules);
  const sameHook = (id, q) => hookName(prefix, folder, id === 'root' ? 'root' : partSeg(c, id), q);
  const readOf = (id, p) => !id.includes('::') && reads.has(id) && (reads.get(id).has(p) || (p === 'padding' && (reads.get(id).has('padding-block') || reads.get(id).has('padding-inline'))) || (p === 'border-radius' && readsCorner(id)));
  const readsCorner = (id) => CORNERS.some((q) => (reads.get(id) || new Set()).has(q));
  const hooked = (id, q, text) => (text === 'unset' ? `var(${sameHook(id, q)})` : `var(${sameHook(id, q)}, ${text})`);
  // (a radius a holder sets corner by corner, or its own uneven one: each corner by its hook, then the whole radius's)
  const cornersRead = (id, text) => (readsCorner(id) || radiusLines(text) ? cornersOf(text).map(([q, t]) => { const whole = reads.get(id).has('border-radius') ? hooked(id, 'border-radius', t) : t; return [q, readsCorner(id) ? hooked(id, q, whole) : whole]; }) : [['border-radius', hooked(id, 'border-radius', text)]]);
  const partSel = (id) => (id === 'root' ? n.root + through(n, c) : chain(c, n, id, '', mains, library));
  const nth = (cp) => `:nth-child(${cp.at} of ${n.part(partSeg(c, cp.first))})`;
  for (const [cp, key, q] of copies) lines.push(`  ${countedByCell(`${hostSel(c, n, cp.first, '', mains, library)}${nth(cp)}`)} {`, `    ${sameHook(cp.first, q)}: var(${partHook(prefix, me, key, q)});`, '  }');
  // (a forward this component reads where it places another, as a middle one: it sets the next hook down on that one
  // instance from it, one numbered copy alone by nth-child as chain counts copies, which a rule of its own that sets the same writes as var(<forward>, <its value>), after)
  const byFolder = (f) => Object.values(library).find((x) => folderOfC(x) === f);
  for (const [kind, , key, q, below] of rows) {
    const rest = kind === 'forward' && below.map(([f, k]) => ({ m: byFolder(f), key: k }));
    if (!rest || rest.some((x) => !x.m)) continue;
    const cp = copyAt(c, key), sel = countedByCell(hostSel(c, n, cp ? cp.first : key, '', mains, library) + (cp ? nth(cp) : ''));
    lines.push(`  ${sel} {`, `    ${nextHook(prefix, rest, q)}: var(${forwardHook(prefix, me, key, rest, q)});`, '  }');
  }
  // (every one it reads declared on the base rule, so a hook stands where no rule of its own writes that property)
  const baseRule = rules.find((r) => !Object.keys(r.when).length && !r.except);
  // (a placed instance's own colour hook its holder sets where a swap of this one's draws the caller's component there as
  // a mark (to-markup's data-icon, a string passed). An instance of a component the library does not hold, drawn as a
  // mark whatever prop swaps it, is this one's own drawing (a `part` row, edgeDemandsOf), its hook read on its own rule
  // below, never a `place` row. The mark is that instance's element, and no sheet of the placed component's draws it, so its
  // forward to that component's root lands nowhere; read on the mark, the one property a mark draws for itself (its
  // glyph's colour; its size and place are the part's own rules'). The whole selector weighs nothing (:where), before
  // every rule, so any other rule writing the colour there, this one's states or a project's own [data-icon], outweighs
  // it. Where it wins, no other rule of this layer sets the colour, so its fallback, revert-layer, rolls back to the
  // layers below exactly as no declaration would. A var() fallback may be a CSS-wide keyword: CSS Values 5, substitution,
  // https://drafts.csswg.org/css-values-5/#substitution. Revert-layer: CSS Cascade 5, https://drafts.csswg.org/css-cascade-5/#revert-layer.
  // Read in Chrome: browser-fact:var-fallback-revert-layer.
  // a hook unset with no fallback would not: the property invalid at computed-value time computes as unset, passing over
  // the layers below (CSS Values 5, https://drafts.csswg.org/css-values-5/#invalid-substitution))
  const swapped = (id) => Object.values(c.props || {}).some((p) => p.type === 'instance' && (p.swaps || []).includes(id));
  const markHooks = new Set();
  for (const [kind, , key, q] of rows) {
    if (kind !== 'place' || q !== 'color' || copyAt(c, key) || !swapped(key) || (((baseRule || {}).parts || {})[key] || new Map()).has(q)) continue;
    markHooks.add(sameHook(key, q));
    lines.push(`  :where(${partSel(key)}[data-icon]) {`, `    ${q}: var(${sameHook(key, q)}, revert-layer);`, '  }');
  }
  // (and the hook a held drawing's own mark colour reads, `::icon=`, below; and an unheld placed instance's, a `part` row
  // on an instance (pathsOf: no component the library holds, or a drawing alone a swap takes), drawn as a mark too and
  // read on the part's own base rule, var(<hook>, revert-layer))
  for (const [kind, , key, q] of rows) { const cp = copyAt(c, key), first = cp ? cp.first : key; if (kind === 'part' && q === 'color' && (allOf(c)[first] || {}).kind === 'instance') markHooks.add(sameHook(first, q)); }
  for (const r of rules) for (const id of Object.keys(r.parts || {})) { const mk = id.indexOf('::icon='); if (mk > 0 && r.parts[id].has('color') && readOf(id.slice(0, mk), 'color')) markHooks.add(sameHook(id.slice(0, mk), 'color')); }
  // (a hook inherits, so an instance of this component nested in one its holder colours (a side navigation item's
  // children, nested or in a slot) would take that holder's mark colour. Each hook a mark reads is taken back to its
  // initial value, the guaranteed-invalid value (CSS Variables 1, https://www.w3.org/TR/css-variables-1/#guaranteed-invalid;
  // browser-fact:var-fallback-revert-layer, read in Chrome), on this component's own root, the element a holder sets it on, at no weight (:where), so a holder's rule on that one
  // instance in this layer (or an unlayered one) outweighs it and every other instance reads its own holder's or none; a
  // rule of an earlier layer setting the hook on the root loses to it, the limit REFERENCE names. Not a registered property with
  // inherits: false (CSS Properties and Values 1, https://drafts.css-houdini.org/css-properties-values-api-1/#inherits-descriptor):
  // the hook is set on the root and read a level down, on the mark, which inheritance alone carries; and the sheet
  // registers no hook. The other hooks keep inheriting, the limit REFERENCE names)
  if (markHooks.size) lines.push(`  :where(${n.root}) {`, ...[...markHooks].map((h) => `    ${h}: initial;`), '  }');
  // (each part and property a rule sizes while the part is empty)
  const emptied = new Set(rules.flatMap((r) => Object.entries(r.parts).filter(([k]) => k.endsWith('::empty')).flatMap(([k, d]) => [...d.keys()].map((q) => `${k.slice(0, -'::empty'.length)}\0${q}`))));
  const unsaid = [...reads].flatMap(([id, ps]) => [...ps].filter((q) => !placeOnly.has(`${id}\0${q}`)).filter((q) => { const has = (((baseRule || {}).parts || {})[id] || new Map()); return !has.has(q) && !(/^padding-(block|inline)$/.test(q) && has.has('padding')) && !(CORNERS.includes(q) && has.has('border-radius')) && !(q === 'border-radius' && readsCorner(id)); }).map((q) => [id, q]));
  // (a prop whose key code cannot use is never set by the markup (to-markup's unusable-name): it is at its default, so a
  // condition on its default always holds and is left out, and a rule on another value never applies and is not written)
  // (the root's axes it hugs on in every rule that sizes them, behind a host that draws no box: written on the host)
  const hugsOnHost = new Set(through(n, c) ? ['inline-size', 'block-size'].filter((q) => { const vs = rules.map((r) => (r.parts.root || new Map()).get(q)).filter(Boolean); return vs.length && vs.every((d) => d.v === 'fit-content'); }) : []);
  const unusable = (k) => !IDENT.test(k), atDefault = (k, v) => v === ((c.props || {})[k] || {}).default;
  const shaped = shapedParts(c, rules);
  for (const r0 of [...ordered, ...checkedFrames(c, settings)]) {
    if (Object.entries(r0.when).some(([k, v]) => unusable(k) && !atDefault(k, v)) || (r0.except || []).some(([k, v]) => unusable(k) && atDefault(k, v))) continue;
    const r = Object.entries(r0.when).some(([k]) => unusable(k)) || (r0.except || []).some(([k]) => unusable(k))
      ? { ...r0, when: Object.fromEntries(Object.entries(r0.when).filter(([k]) => !unusable(k))), ...(r0.except ? { except: r0.except.filter(([k]) => !unusable(k)) } : {}) } : r0;
    // each condition weighs nothing (:where), so rules meet by source order alone, the order selfCheck replays: a
    // condition reaching a control two boxes down would otherwise outweigh an attribute and reorder the cascade
    // (and not while a state it is kept from holds: a part only that state draws, which the browser matches with this one)
    const rootCond = Object.entries(r.when).map(([k, v]) => `:where(${condition(c, n, k, v, settings, mains, library)})`).join('')
      + (r.except || []).map(([k, v]) => `:where(:not(${condition(c, n, k, v, settings, mains, library)}))`).join('');
    const ruleAt = lines.length;
    // what this rule sets inside a placed component, through that component's hooks on the instance (code-standard rules 5, 38),
    // one block per instance, after the rule's own
    const edges = new Map();
    for (const [id, decls] of Object.entries(r.parts)) {
      const E = edgeOf(c, n, id, rootCond, mains, library);
      if (E) {
        // (one hook once in a block: a swapped part's give-back and the value of the one that stands there share the holder's
        // hook for it, the later line's the one that holds: swapMisses)
        const put = (kind, [sel, line]) => { const e = edges.get(sel) || edges.set(sel, { own: [], forced: [] }).get(sel), name = line.trim().split(':')[0]; e[kind] = [...e[kind].filter((x) => x.trim().split(':')[0] !== name), line]; };
        // (the placed component's hook for its part, or, two deep, its forward for the inner one's; each value giving way
        // to this component's own forward, which a component placing this one sets: forwardHook)
        // (never a placed root's hook its holder's own part rule always outweighs: edgeDemandsOf)
        const set = (q, text) => E.paths.filter(([P]) => !(P.length > 1 && P[P.length - 1].key === 'root' && !controlOf(P[P.length - 1].m, []) && baseWrites(P[P.length - 2].m, P[P.length - 2].key, q, plainLookup(library, settingsOf)))).map(([P]) => { const fwd = (y) => forwardHook(prefix, me, ...(E.named ? E.named(P) : [E.host, P]), y), over = (y, t) => (t === '' ? `var(${fwd(y)},)` : t === 'initial' ? `var(${fwd(y)})` : `var(${fwd(y)}, ${t})`);
          // (a corner's gives way to a holder's own for it, then to one for the whole radius)
          const v = over(q, CORNERS.includes(q) ? over('border-radius', text) : text);
          return [E.selOf(P), `${nextHook(prefix, P.slice(hookFrom(P, mains)), q)}: ${v};`]; });
        for (const [p, d] of decls) for (const [q, text] of hookValues(p, d, knob, split)) for (const [sel, x] of set(q, text)) put('own', [sel, `    ${x}${d.note ? ` /* ${said(d.note)} */` : ''}`]);
        // (forced colours: what a state's fill takes, through the same hooks: edgeDemandsOf asks them)
        for (const [q, v] of forcedMarks(c, r, id, decls)) for (const x of set(q, v)) put('forced', x);
        continue;
      }
      // (a part keyed by its placing, AT, that no placed component reaches with this library: no selector names it, and
      // drawn says it unread where its own library cannot reach it either, placingReaches)
      if (id.includes(AT)) continue;
      // (a part inside a placed component this one passes in, its own: keyed apart, written as it is)
      const selector = id === 'root' ? n.root + rootCond + through(n, c) : chain(c, n, id.replace(EDGE, ''), rootCond, mains, library);
      // (the rule's own lines, written only where it holds any: one that only sets a property under test writes none)
      const own = [], onHost = [];
      let dimmed = false, undimmed = false;
      const tested = [], blocks = [];
      for (const [p, { v, note, knob: k, hook }] of decls) {
        if (UNDER_TEST.has(p)) { tested.push([p, v]); continue; }
        // (what the blocks' grid sets, under :has alone; a part taken away, display: none, in both, as the :has rule
        // outweighs the plain one)
        const line = `    ${p}: ${v};${note ? ` /* ${said(note)} */` : ''}`;
        if (blocked.has(id) && ((p === 'display' && v === 'grid') || p === 'row-gap')) { blocks.push(line); continue; }
        if (blocked.has(id) && p === 'display' && v === 'none') blocks.push(line);
        const dims = id === 'root' && p === 'opacity' && dis && r.when[dis] === true && v !== 'unset';
        dimmed ||= dims;
        // only where disabled: elsewhere the knob a holder set is the holder's dim, and its parts keep it
        undimmed ||= id === 'root' && p === 'opacity' && dis && r.when[dis] === true && v === 'unset';
        const text = k && v !== 'unset' ? knob(k, v) : dims ? knob('dim', v) : v;
        // (a size kept only while the part is empty, `::empty`, is the part's own and reads its hook too: a placer that
        // sets it, or takes it away, has it so while empty as well (report f0002698))
        // (and a size drawn says whose hook it reads where it is routed apart (`hook`, a placed turn's: drawn), none for '')
        const hid = hook !== undefined ? hook : id.endsWith('::empty') ? id.slice(0, -'::empty'.length) : id;
        // (a root that hugs behind a host that draws no box: the hug is the host's, at no weight, and the control takes it
        // by the inherit rule above, so a size its holder sets on the host stands over it, as Figma's instance takes the
        // size its holder gives it; markup with no holder hugs as before. Only where no root rule sizes that axis otherwise,
        // whose own value on the control would outweigh the inherited hug)
        if (id === 'root' && hugsOnHost.has(p) && v === 'fit-content') { onHost.push(`    ${p}: ${hid && readOf(hid, p) ? hooked(hid, p, text) : text};${note ? ` /* ${said(note)} */` : ''}`); continue; }
        // (a held drawing's own colour on its mark, `::icon=`: the holder's hook on the part first, the drawing's own where
        // none is set. The hook's value is what the holder's own design draws there, read from the glyph under that
        // instance in the holder's contract (edgeDemandsOf), whichever drawing is drawn: no Figma carry of an override
        // across a swap is relied on)
        const mk = id.indexOf('::icon=');
        if (mk > 0 && p === 'color' && readOf(id.slice(0, mk), p)) { own.push(`    ${p}: ${hooked(id.slice(0, mk), p, text)};${note ? ` /* ${said(note)} */` : ''}`); continue; }
        if (hid && readOf(hid, p)) { for (const [q, t] of (p === 'border-radius' ? cornersRead(hid, text) : (p === 'padding' ? logicalPadding(text) : [[p, text]]).map(([x, y]) => [x, hooked(hid, x, y)]))) own.push(`    ${q}: ${t};${note ? ` /* ${said(note)} */` : ''}`); continue; }
        const logical = p === 'padding' ? paddingLines(text) : p === 'border-radius' ? radiusLines(text) : null;
        if (logical) { for (const [lp, lv] of logical) own.push(`    ${lp}: ${lv};${note ? ` /* ${said(note)} */` : ''}`); continue; }
        own.push(`    ${p}: ${text};${note ? ` /* ${said(note)} */` : ''}`);
      }
      if (onHost.length) lines.push(`  :where(${n.root}${rootCond}:not([hidden])) {`, ...onHost, '  }');
      if (own.length || !(tested.length || blocks.length || r.frame)) lines.push(`  ${selector} {`, ...own, '  }');
      const paragraphs = `${selector.includes(',') ? `:is(${selector})` : selector}:has(> [data-paragraph])`;
      if (blocks.length) lines.push(`  ${paragraphs} {`, ...blocks, '  }');
      // (an empty paragraph keeps its line, as Figma draws one: a zero-width space in it, on the blocks alone)
      if (blocked.has(id) && blocks.some((l) => /display: grid/.test(l))) lines.push(`  ${paragraphs} > [data-paragraph]:empty::before { content: "\\200b"; }`);
      // a property outside Baseline widely available, behind its feature test (code-standard rule 68)
      for (const [p, v] of tested) lines.push(`  @supports (${p}: ${v}) {`, `    ${selector} { ${p}: ${readOf(id, p) ? hooked(id, p, v) : v}; }`, '  }');
      // an interaction state (hover, press, focus) that differs from the box before it by its fill alone: forced colours replace every fill, so the
      // state would show nothing; it takes an outline in the system's colour there (set by its own rule, so the rules after
      // it, a focus ring's among them, still outrank it); a checked one its frame
      // (a glyph's fill written here, by the colour of the words it stands with)
      const fill = decls.get('background'), glyph = fill && !/^(unset|none|transparent)$/.test(fill.v) ? forcedGlyph(c, id, shaped) : null;
      if (glyph === 'picture') lines.push('  @media (forced-colors: active) {', `    ${selector} { forced-color-adjust: none; }`, '  }');
      if (glyph === 'text') lines.push('  @media (forced-colors: active) {', ...GLYPH_INK.map(([within, ink]) => `    ${within && selector.includes(',') ? `:is(${selector})` : selector}${within} { background: ${ink}; }`), '  }');
      const marks = forcedMarks(c, r, id, decls);
      if (marks.length) lines.push('  @media (forced-colors: active) {', `    ${selector} { ${marks.map(([p, v]) => `${p}: ${v};`).join(' ')} }`, '  }');
      // and sets it on what it holds, so a dimmed component inside does not dim again (to a quarter)
      // and takes it back where a later rule undoes the dim (initial: the knob unset, so the token stands)
      if (dimmed || undimmed) lines.push(`  ${n.root + rootCond + through(n, c)} > * { --${(naming && naming.prefix) || ''}dim: ${dimmed ? '1' : 'initial'}; }`);
    }
    for (const [sel, { own, forced }] of edges) {
      if (own.length) lines.push(`  ${sel} {`, ...own, '  }');
      if (forced.length) lines.push('  @media (forced-colors: active) {', `    ${sel} { ${forced.join(' ')} }`, '  }');
    }
    // (the hooks no rule of the base writes, after it)
    // (falling back to revert-layer, a CSS-wide keyword a var()'s fallback may give, CSS Values 5,
    // https://drafts.csswg.org/css-values-5/#substitution, browser-fact:var-fallback-revert-layer: the property as if this layer said nothing of it, so an
    // element's own, the user agent's, stands where no hook is set)
    // (where a rule sizes the part while it is empty, that rule reads the hook there, and this one holds only while it
    // holds an element: as one selector weight, the later would roll the empty size back, revert-layer undoing every
    // declaration of this layer, https://drafts.csswg.org/css-cascade-5/#revert-layer)
    if (r === baseRule) for (const [id, q] of unsaid) lines.push(`  ${partSel(id)}${emptied.has(`${id}\0${q}`) ? (id === 'root' && wrappedOf(c) ? `:has(> :not(${nativeOf(c)}))` : ':has(*)') : ''} {`, `    ${q}: ${hooked(id, q, CORNERS.includes(q) && reads.get(id).has('border-radius') ? hooked(id, 'border-radius', 'revert-layer') : 'revert-layer')};`, '  }');
    hoverOnly(lines, ruleAt, r, c, settings);
  }
  // the inline axis's sign by direction, where a part is centred across (rules.mjs CENTRE_SHIFT) or an edge of one side is
  // drawn as an inset shadow (css.mjs alongInline): in the sheet itself, as a
  // project includes the component's sheet and nothing else of the toolkit's; also where the contract centres a layer
  // across that the markup draws with its own style (to-markup addedOf: a layer of an instance drawn open)
  if (lines.some((l) => l.includes(`var(${INLINE_SIGN}`)) || centresAcross(c)) lines.splice(signAt, 0, `  ${INLINE_SIGNS}`);
  lines.push('}', '');
  return { css: lines.join('\n'), gaps };
}

/* The rules in the order a sheet writes them: where two pointer states the browser holds at once set one property, the
   later in projects.cjs STACKED is drawn, whichever the design lists first. No drawing of the design moves by it: it holds
   one state at a time, so a rule passes only rules of its other states, and no rule that may hold beside it and sets a
   property of the same family (its first word), on any part, as two parts can be one element. One held back by such a rule
   stays where it was, and is `held` beside the state that draws over it: the sheet says each pair (heldPairs). */
export function statesInOrder(rules, c, t = HOUSE, held = []) {
  const PS = pseudoClasses(t), key = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  const rank = (r) => (r.except ? -1 : PROJECTS.STACKED.findIndex((x) => x.includes(PS[r.when[key]])));
  const sets = (r) => new Set(Object.values(r.parts).flatMap((d) => [...d.keys()].map((p) => (/^(inset|left|right|top|bottom)/.test(p) ? 'inset' : /gap$/.test(p) ? 'gap' : p.split('-')[0]))));
  const meets = (a, b) => Object.entries(a.parts).some(([id, d]) => b.parts[id] && [...d.keys()].some((p) => b.parts[id].has(p)));
  const out = [...rules];
  for (let i = out.length - 1; i >= 0; i--) {
    const r = out[i], mine = rank(r); if (mine < 1) continue;
    const under = (x) => { const its = rank(x); return its >= 0 && its < mine && meets(r, x); };
    const last = out.findLastIndex((x, j) => j > i && under(x)); if (last < 0) continue;
    const own = sets(r), stops = out.slice(i + 1, last + 1).some((x) => (rank(x) < 0 || x.when[key] === r.when[key]) && [...sets(x)].some((p) => own.has(p)));
    if (stops) held.push([r, out[last]]); else { out.splice(i, 1); out.splice(last, 0, r); }
  }
  return out;
}

/* Each pair of states statesInOrder left as the design lists them, with the parts and properties both set: `press under
   hover (root background)`. */
function heldPairs(held, c) {
  const key = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction'), pairs = new Map();
  for (const [r, over] of held) {
    const at = `${r.when[key]} under ${over.when[key]}`, both = pairs.get(at) || pairs.set(at, new Set()).get(at);
    for (const [id, d] of Object.entries(r.parts)) for (const p of d.keys()) if (over.parts[id] && over.parts[id].has(p)) both.add(`${id} ${p}`);
  }
  return [...pairs].map(([at, both]) => `${at} (${[...both].join(', ')})`);
}

/* The lines a rule wrote (from `at` on), held to where the pointer hovers (knowledge/code/css-architecture.md, Interaction
   states): a tap leaves the box matching :hover until the next one, on a device that has no hover to leave. A rule that
   asks for the hover stands inside `@media (hover: hover)`; one that asks for its absence (the rest look's) is written
   again where nothing hovers, :hover there never true, or a tapped box would match neither and lose its rest look; one that
   may ask for either (`except`) takes both. Right after it, so the rules' order is the one selfCheck replays. */
const HOVERS = '@media (hover: hover)', NO_HOVER = '@media not (hover: hover)';
function hoverOnly(lines, at, r, c, t) {
  const own = lines.slice(at);
  if (!own.some((l) => l.includes(':hover'))) return;
  const PS = pseudoClasses(t), asks = Object.entries(r.when).some(([k, v]) => ((c.props || {})[k] || {}).role === 'interaction' && PS[v] === ':hover');
  const block = (query, ls) => [`  ${query} {`, ...ls.map((l) => `  ${l}`), '  }'], still = block(NO_HOVER, own.map((l) => l.replaceAll(':hover', ':not(*)')));
  if (asks || (r.except || []).length) lines.splice(at, own.length, ...block(HOVERS, own));
  if (!asks) lines.push(...still);
}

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

/* ── the command ─────────────────────────────────────────────────────── */

const isMain = (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url));
// (run once the module has loaded: the command reads to-markup's toParity, and to-markup imports this module)
if (isMain) (async () => {
  // (first of all: it hashes the code it keys by as it loads, so a file saved while the library is read changes no key)
  const { edgeStore } = await import('./edge-store.mjs');
  const args = process.argv.slice(2);
  const flag = (k) => { const i = args.indexOf(`--${k}`); return i < 0 ? null : args.splice(i, 2)[1]; };
  const label = flag('project'), repoFlag = flag('repo'), outFlag = flag('out'), contractFlag = flag('contract'), platform = flag('platform');
  const check = args.includes('--check');
  // a contract not stored yet is its own one component, under the folder name the store would give it
  const draft = contractFlag && JSON.parse(fs.readFileSync(path.resolve(contractFlag), 'utf8'));
  const only = draft ? [require('../snapshot/store.cjs').folderOf(draft.component, platform)] : args.filter((a) => !a.startsWith('--'));
  if (!label && !repoFlag) { console.error('to-code: --project <label> or --repo <dir>'); process.exit(2); }
  // a repo named is read where it is (a second checkout, a worktree); a label, where the registry routes it
  let where;
  if (repoFlag) {
    const repo = path.resolve(repoFlag);
    where = { repo, paths: require('../snapshot/store.cjs').paths(repo, require('../shared/repo-config.cjs').repoConfig(repo, 'to-code').paths || {}) };
    // its project's home, for its official contracts
    Object.assign(where, homeIn(repo));
  } else {
    where = require('../snapshot/projects.cjs').layout(null, label);
    if (where.error) { console.error(`to-code: ${where.error}`); process.exit(2); }
    if (!where.repo) { console.error(`to-code: ${label} has no code repo to write a stylesheet for`); process.exit(2); }
  }
  const config = require('../shared/repo-config.cjs').repoConfig(where.repo, 'to-code');
  const styles = config.styles || {};
  const out = outFlag ? path.resolve(outFlag) : where.paths.componentStyles;
  if (!out) { console.error(`to-code: no paths.componentStyles in ${path.join(where.repo, 'snapshot.config.json')}, and no --out`); process.exit(2); }
  const dir = where.paths.components;
  // a folder the store kept for the code beside it, though the library no longer has its component (store.cjs
  // goneFolders): no sheet is generated from it, the one generated before goes, and one written by hand is named
  const gone = new Map(require('../snapshot/store.cjs').goneFolders(where.paths).map((g) => [g.folder, g.to]));
  const folders = draft ? only : fs.readdirSync(dir).filter((f) => !gone.has(f) && fs.existsSync(path.join(dir, f, 'contract.json')) && (!only.length || only.includes(f))).sort();
  const files = new Map();
  let broken = 0;
  // the official contract: Figma's reading, or the project's own where it takes the contract as its source
  const { of } = officials(where);
  // each sheet under its library's settings (its state names, its disabled axis), the house's where none
  const settingsOf = require('../snapshot/projects.cjs').librarySettingsFor(dir);
  // the store by name, in folder order, as to-markup's own run gives it to the markup: every question of a placed
  // instance the sheet asks is the markup's own, of the same library (toCss)
  const held = [];
  for (const d of fs.existsSync(dir) ? fs.readdirSync(dir).sort().filter((x) => !gone.has(x)) : []) {
    // (a folder with no contract is no component; one whose contract does not read is refused by name, never left out, so
    // its instances elsewhere are never drawn as marks of a library not read: no-guess row 82)
    if (!fs.existsSync(path.join(dir, d, 'contract.json'))) continue;
    let x;
    try { x = of(JSON.parse(fs.readFileSync(path.join(dir, d, 'contract.json'), 'utf8')), d); } catch (e) { console.error(`to-code: ${d}/contract.json does not read (${e.message}): refused, as the library would be drawn without it`); process.exit(2); }
    x.folder ||= d; held.push([d, x]);
  }
  // (two of one name, filed apart by key, both held: layers.mjs contractLibrary)
  const library = foldedLibrary(contractLibrary(held), settingsOf);
  const mains = heldOf(library, settingsOf);
  // (each component's own parity mapping, as parity reads the project's (tools/parity/project.mjs): what its markup
  // written by hand holds, ringSettings; read only where some component's markup is (markupByHand), none declared none;
  // and each part's layer path the mapping keys, toParity's, which no framework moves)
  const parityMaps = Object.keys(library).some((k) => markupByHand(dir, library[k].folder, config.framework)) ? await (await import('../parity/project.mjs')).componentMappings(where.repo) : new Map();
  const { toParity, withProjectIcons, ownIconParts } = await import('./to-markup.mjs');
  // (the project's own icons, as to-markup's run takes them: what the markup draws whole as one, the sheet writes no rule
  // under (ownIconParts); a repo that names no framework says no way an icon is drawn, and markup written by hand is
  // ringSettings' to read)
  withProjectIcons(library, where, { framework: config.framework || null, naming: styles.naming });
  const withIcons = (s, x) => { const ids = draft || !markupByHand(dir, x.folder, config.framework) ? ownIconParts(x, library, { framework: config.framework, settings: s }) : []; return ids.length ? { ...s, ownIcons: ids } : s; };
  const handMap = (x, s) => { const mapping = parityMaps.get(x.folder) || null; return { mapping, paths: mapping ? toParity(x, x.folder, { naming: styles.naming, library, settings: s }).paths : null }; };
  // the hooks each component reads, which its placers set (edgeHooks), each placer's under the settings its sheet is
  // written with; a placer written alone writes the components it sets hooks on too, so they read them (S2 F31)
  // (the hooks a placed component reads stay as they were where its placer's part is absent: its sheet is the same
  // whichever placer's markup draws it, and a hook nothing sets reads its own value)
  const sheetSettings = (x) => { const { absentParts, ...kept } = ringSettings(settingsOf(x.folder), { dir, folder: x.folder, contract: x, naming: styles.naming, library, framework: config.framework, ...handMap(x, settingsOf(x.folder)) }); return kept; };
  // (asked of the components written and those that place them alone, and kept between runs: edge-store.mjs)
  const store = edgeStore(library, { settingsOf, sheetSettings });
  if (only.length && !draft) for (const f of [...folders]) { const x = Object.values(library).find((y) => y.folder === f); for (const row of x ? store.of(x, mains) : []) if (!folders.includes(row[1]) && !gone.has(row[1]) && fs.existsSync(path.join(dir, row[1], 'contract.json'))) folders.push(row[1]); }
  const hooks = store.hooks(only.length ? new Set(folders) : null);
  // (a draft's own hooks are read once it is stored: said)
  const drafted = draft && foldedDraft(PROJECTS.recordSettings(draft, settingsOf(only[0])), library);
  if (draft) { const own = { ...drafted, folder: only[0] }, set = [...new Set(edgeDemandsOf(own, { ...library, [draft.component]: own }, settingsOf).map((r) => r[1]))]; if (set.length) console.log(`to-code: the draft sets hooks that ${set.join(', ')} read once it is stored and their sheets written again`); }
  for (const f of folders) {
    // (a draft, read by no loader, under the settings of the folder the store would give it)
    const c = drafted || Object.values(library).find((x) => x.folder === f);
    const own = draft ? PROJECTS.contractSettings(draft) : settingsOf(f), left = unfolded(c);
    if (left) console.error(`to-code: ${f}: ${left}`);
    const s = withIcons(ringSettings(own, { dir, folder: f, contract: c, naming: styles.naming, library, draft: !!draft, framework: config.framework, ...handMap({ ...c, folder: f }, own) }), { ...c, folder: f });
    const { rules } = rulesOf(c, mains, s);
    const off = selfCheck(c, rules, mains, s);
    if (off.length) { broken++; console.error(`to-code: ${f}: ${off.length} declaration(s) the stylesheet does not rebuild, first ${JSON.stringify(off[0])}`); }
    const { css, missing: unnamed, unstated } = sheetAndGaps(c, f, { naming: styles.naming, layer: styles.componentsLayer || 'components', settings: s, library, settingsOf, hooks: hooks.get(f) || [] });
    // a token the build writes per collection that the stored spec gives none for: written invalid, said, and the run fails
    if (unnamed.size) { broken++; for (const line of missingSaid(f, unnamed)) console.error(`to-code: ${line}`); }
    const lacks = unstated.gaps.filter((g) => g.kind === 'not-recorded').length;
    if (lacks) console.error(`to-code: ${f}: ${lacks} fact(s) the contract does not record, not written, named at the top of ${f}.css`);
    for (const line of placedSaid(f, unstated)) console.error(`to-code: ${line}`);
    files.set(`${f}.css`, draft ? css.replace(BANNER, DRAFT) : css);
  }
  // a write replaces only what it wrote (code-standard rule 58): its own files, known by the banner
  const ours = (d) => (fs.existsSync(d) ? fs.readdirSync(d).sort().filter((x) => x.endsWith('.css') && fs.readFileSync(path.join(d, x), 'utf8').includes(BANNER)) : []);
  // what became of a sheet's component the library no longer has, and what to do with the sheet
  const fate = (x) => { const to = gone.get(x.slice(0, -4)); return to ? `its component is renamed, now ${to}` : 'its component is deleted from the library'; };
  const fix = (x) => { const to = gone.get(x.slice(0, -4)); return to ? `move what it holds into ${to}.css` : 'delete it'; };
  // a sheet written by hand for a component the library no longer has: never removed, named with its fix
  const orphans = only.length ? [] : [...gone.keys()].map((g) => `${g}.css`).filter((x) => fs.existsSync(path.join(out, x)) && !fs.readFileSync(path.join(out, x), 'utf8').includes(BANNER) && !fs.readFileSync(path.join(out, x), 'utf8').includes(DRAFT));
  const orphanSaid = (x) => `${x} is hand-written and ${fate(x)}: ${fix(x)}`;
  // no sheet to-code did not write is replaced: a draft writes over a draft alone, a component's over its own or its draft
  const foreign = [...files.keys()].filter((f) => fs.existsSync(path.join(out, f)) && !(draft ? [DRAFT] : [BANNER, DRAFT]).some((b) => fs.readFileSync(path.join(out, f), 'utf8').includes(b)));
  const foreignSaid = (f) => (draft ? `${f} is there already, and not a draft's: rename the draft, or change the component where it is made` : `${f} is there already, and to-code did not write it: move or delete it, and to-code writes the component's own`);
  if (check) {
    const stale = [...files].filter(([f, body]) => !foreign.includes(f) && ( !fs.existsSync(path.join(out, f)) || fs.readFileSync(path.join(out, f), 'utf8') !== body)).map(([f]) => f);
    const left = only.length ? [] : ours(out).filter((x) => !files.has(x));
    if (foreign.length || stale.length || left.length || orphans.length) { console.error(`to-code: ${[...foreign.map(foreignSaid), ...stale.map((f) => `${f} differs from what the contract generates`), ...left.map((f) => (gone.has(f.slice(0, -4)) ? `${f} was generated and ${fate(f)}: to-code removes it` : `${f} has no contract`)), ...orphans.map(orphanSaid)].join('; ')} (code-standard rule 23)`); process.exit(1); }
    console.log(`to-code: ${files.size} stylesheet(s) match their contracts`);
  } else {
    // a toolkit branch writes no real project's sheets (shared/trial.cjs); --check only reads
    createRequire(import.meta.url)('../shared/trial.cjs').refuseProjectWrite(path.resolve(out));
    fs.mkdirSync(out, { recursive: true });
    if (foreign.length) { console.error(`to-code: ${foreign.map(foreignSaid).join('; ')}`); process.exit(1); }
    if (!only.length) for (const x of ours(out)) if (!files.has(x)) { fs.rmSync(path.join(out, x)); if (gone.has(x.slice(0, -4))) console.log(`removed ${x}: ${fate(x)}`); }
    for (const [f, body] of files) fs.writeFileSync(path.join(out, f), body);
    for (const x of orphans) console.log(`kept  ${orphanSaid(x)}`);
    const home = path.relative(os.homedir(), out);
    console.log(`to-code: ${files.size} stylesheet(s) in ${home.startsWith('..') ? out : `~/${home}`}`);
  }
  if (broken) process.exit(1);
  // (the library's state rulings, refused where its settings load, a line each: projects.cjs holdStateValues)
})().catch((e) => { if (e && e.code === 'STATE_VALUES') { for (const line of e.message.split('\n')) console.error(`to-code: ${line}`); process.exit(2); } console.error(e); process.exit(1); });
