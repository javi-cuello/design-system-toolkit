#!/usr/bin/env node
/*
 * A component contract as markup: the component for React, as a web component's markup or as a Kirby snippet, its parity mapping and its
 * stories, generated from the contract the snapshot derived, beside the stylesheet to-code writes (toolkit-standard
 * §D 23: what the source determines is generated). How each is written is knowledge/code/react.md's and
 * knowledge/code/web-components.md's: the native element carries the behaviour (code-standard rule 8), the rest of the
 * native props and the ref reach it, a variant is an attribute, a state the browser's (code-standard rule 9), nothing
 * is parsed as HTML. What the contract cannot say (an element other than a button or a text entry, a role, an icon's
 * drawing, what only a pointer state draws, when an event fires) is written into the file as a marked gap,
 * `frontend-build:`, for that skill to fill; the file is then the project's own (its banner taken out, it is never
 * written over).
 *
 *   node tools/component-contract/to-markup.mjs --project <label> [--framework react|web-components|kirby] [component…]
 *   node tools/component-contract/to-markup.mjs --project <label> --contract <file> [--platform <p>]
 *   node tools/component-contract/to-markup.mjs --repo <dir> [component…]
 *   node tools/component-contract/to-markup.mjs --project <label> --check   writes nothing: fails on a generated file that differs, and on anything left where Figma renamed or deleted a component
 *
 * A folder whose component Figma renamed or deleted (store.cjs goneFolders) generates nothing: a write removes the
 * files there that carry the banner and names each one written by hand with its fix, never touching it.
 *
 * Where: the repo's `paths.components`, one folder per component, beside its spec: `<folder>.tsx` (React) or
 * `<folder>.js` (a function that builds the markup, through the one `dom.js` the folder above holds), `parity.mjs`,
 * and `<folder>.stories.tsx|js`; for Kirby, the snippet `<folder>.php` that frontend-build's scaffold registers as
 * snippet('<prefix>/<folder>'), the same markup as the web component's, its mapping and the gallery's
 * `<folder>.stories.php`. Framework: `--framework`, else the repo's snapshot.config.json `framework`. Names:
 * `styles.naming`, as to-code names the hooks (`namer`): React takes class naming (`.ds-chip`, `.ds-chip__label`),
 * web components and Kirby element naming (`ds-chip`, `[data-part="label"]`), so the generated sheet styles what is
 * written.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { declarations, borderBox } from './css.mjs';
import { entryProps, entrySample, combinations, condition, tokenNames, namesFor, withTokenNames, missingSaid, namer, partSeg, copyOf, markupOrder, partsOf, stepOf, pointerAt, pointerWordsOf, pointerWithOf, ownPointerOf, placedPseudo, heldOf, paragraphed, pointerModesOf, childrenOf, entryOf, controlOf, boundRoleOf, checkedKey, selectorOf, nestedSelector, runCuts, runsUncarried, sampleSelector, copySelector, copyPlace, ringOf, placedIn, PREFIX, said, HOUSE, pseudoClasses, disabledKey, turnedParts, isDrawing, placedSettings, vectorSvgOf, unsaidSettings, settingsOfContract, wordsOf as sheetWords } from './to-code.mjs';
import { officials, homeIn } from './official.mjs';
import { PARAGRAPH_BREAK, roundPaths, typeOfValue } from './rules.mjs';
import { partName, figmaWord, camel, argId, placedOf, contractLibrary, expand, variantDefaults, bareProp, openForeign, foreignOpened, swapsOf, swapIn, stacked, booleanRoles, layerName, setValue } from './layers.mjs';
// (another library's instance whose insides the contract records is drawn open, its layers this component's own:
// layers.mjs openForeign, asked only of a library the markup is given, as no library holds nothing)
const require = createRequire(import.meta.url);
// (the attributes that say another library's instance drawn open: never on its mark, which says only the glyph passed)
const FOREIGN_ATTRS = new Set(['data-component', 'data-key', 'data-with']);
const opened = (c, library) => (library && Object.keys(library).length ? openForeign(c, library) : c);
const MODES = require('../tokens/modes.cjs');
const { atProps, asPlaced, placedAs, placedMatch, wholeIn } = require('./derive.cjs');
import { IDENT } from '../shared/prop-attr.mjs';
export { MARKUP_BANNER as BANNER } from './to-code.mjs';
import { MARKUP_BANNER as BANNER } from './to-code.mjs';
export const FRAMEWORKS = ['react', 'web-components', 'kirby'];
// the naming each framework's markup is written to: a React root is the native element, a class its hook; a web
// component is a custom element, its parts by data-part
export const NAMING = { react: 'class', 'web-components': 'element', kirby: 'element' };

const str = JSON.stringify;
/* How the tree spells a prop and a literal: JavaScript's, or a PHP snippet's (a variable, a single-quoted string that
   nothing in it is read in), with the names a Kirby snippet is handed already (kirby, site, page, slot, slots) and the
   ones it binds itself taken. */
const phpStr = (s) => `'${String(s).replace(/[\\']/g, (m) => `\\${m}`)}'`;
const JS = { ref: (n) => n, str, taken: new Set() };
const PHP = { ref: (n) => `$${n}`, str: phpStr, php: true, taken: new Set(['kirby', 'site', 'page', 'slot', 'slots', 'attrs', 'host', 'restAttrs', 'hostAttrs', 'GLOBALS']) };
const cap = (s) => camel(s).replace(/^./, (x) => x.toUpperCase());
// a name code can use: a component's, from its words (one that starts with a digit is given a letter)
const pascal = (s) => { const p = cap(s); return /^[A-Za-z_$]/.test(p) ? p : `C${p}`; };
// a component that holds no box of its own is phrasing content (a span), so it may sit in a button or a line of text
// (a swap's default drawn open as its fallback (layers.mjs openForeign) is the mark it was: no box of this component's)
const phrasing = (c) => ![...Object.entries(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.entries(v.add || {}))].some(([id, e]) => id !== 'root' && !e.fallback && (e.kind === 'container' || e.kind === 'slot'));
// (the folder the store holds it under, where the library says it; else the one its name makes)
const placedFolder = (placed) => placed.folder || require('../snapshot/store.cjs').folderOf(placed.component, placed.platform || null);
// the name code knows a component by: its own, and the key suffix of its folder where another of its library shares
// it (store.cjs foldersOf), so two of one name never export or import one identifier
// (whether a placed contract is the component itself: by its folder, as two of one name are two components)
const isSelf = (m, c) => !!m && placedFolder(m) === placedFolder(c);
const codeName = (c) => { const s = c.folder && require('../snapshot/store.cjs').clashSuffixOf(c.folder, c.component, c.platform || null); return s ? `${c.component} ${s}` : c.component; };
// a control that draws no words of its own: its name is the caller's to give, and its type requires it
// (code-standard rule 18; knowledge/code/react.md, *Icon-only needs a name, by type*)
// (a group drawn in its ARIA role, an optgroup outside a select, has no native label: its own words, a visible title, name it
// by aria-labelledby, titlePartOf; one with none takes its name from its caller as an icon-only control does)
const titlePartOf = (c) => [...partsOf(c).values()].find((x) => x.e.kind === 'text' && !x.inside && !x.slotted) || null;
const iconOnlyOf = (c) => !!controlOf(c) && !titlePartOf(c);
/* The accessible names a component requires from its caller, in code (figma-standard rule 40; Figma states none: delegated
   by the person, agreed between the round-trip session and a project's session, 2026-12-17): an icon-only control's own, `label`,
   its aria-label; and, for each control (or holder of one) it places itself, one named camelCase(part id) + the placed
   one's name (`iconButton_2Label`, a holder's holder `toolbarCloseLabel`), passed down as that one's (`passes`, at
   `part`). Only the component each part places in the base: one a variant swaps in requires none here. React's type
   requires each, so none is a gap (eval lists them, requiredIn); the snippet, untyped, says them. Tested by test-to-markup.mjs. */
const partArg = (id) => { const m = /^(.*?)(_\d+)?$/.exec(String(id)); return camel(m[1]) + (m[2] || ''); };
export function callerNamesOf(c, library = {}, seen = new Set()) {
  if (seen.has(placedFolder(c) || c.component)) return [];
  const out = iconOnlyOf(c) ? [{ name: 'label', part: null, passes: null }] : [];
  if (!library || !Object.keys(library).length) return out;
  const all = { ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) };
  const inside = (id) => { for (let up = (all[id] || {}).parent; up; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance' && placedOf(library, all[up])) return true; return false; };
  const deeper = new Set([...seen, placedFolder(c) || c.component]);
  for (const [id, e] of Object.entries(all)) {
    const m = e && e.kind === 'instance' && !inside(id) ? placedOf(library, e) : null;
    if (!m || isSelf(m, c)) continue;
    for (const x of callerNamesOf(opened(m, library), library, deeper)) out.push({ name: partArg(id) + x.name[0].toUpperCase() + x.name.slice(1), part: id, passes: x.name });
  }
  return out;
}
/* What eval lists as required from the caller beside a reading's `unsaid` (to-markup callerNamesOf): each name, at the part
   it passes to (`root`, its own). Tested by test-to-markup.mjs. */
export const requiredIn = (c, { library = {} } = {}) => callerNamesOf(opened(c, library), library).map((x) => ({ at: x.part || 'root', name: x.name }));
/* The project's own icons (report 3112f751), kept on the library under ICONS (a symbol: no reader of its components
   meets it): `named`, each icon component by the name an instance records for it (store.cjs iconComponentName: the
   page the store's `owns.iconPage` names and a set its `owns.icons` lists; a name two sets give, none), `names`, the
   same with those too, `keyed`, each set's files by its key (the store's `owns.iconFiles`: `{ stem, files }` by size,
   two sets of one name each `<slug>-<suffix of its key>-<size>.svg`, store.cjs iconFilesOf), `sizes`, each name's
   sizes as the store records them (`owns.iconSizes`), `files`, the SVGs paths.icons holds (the store writes each
   `<slug of its set>-<size>.svg`), `svg`, a file's elements as the markup draws them (svgTree; null where it holds
   anything else), and `call`, how the markup draws the project's icon, else `why` it is not known. Only what those
   state: a Kirby snippet in the component folder paths.icons sits in (its `<folder>.php`, called `<prefix>/<folder>`
   as every component's snippet is) that builds the file it reads as `'<icons>/' . $<name> . '-' . …$<size>… . '.svg'`,
   both variables its caller's (`$x ?? …`); web components and React draw the stored file itself in place (`inline`,
   the person's ruling of 2026-12-15: what ships is what the self leg measures); any other framework's call, or a
   snippet that says none, is unknown. No paths.icons, or no such folder: null, and no icon is taken for the project's.
   Tested by test-to-markup.mjs. */
export const ICONS = Symbol('the project\'s own icons');
/* Why Figma says a placed component is in no library the project reads (snapshot-standard: the store's tokens
   `_meta.unreadKeys`, written at each library delivery with a token, deliver.cjs unreadOrigins, by version.cjs
   componentOrigin): kept on the library under ORIGINS, key → { status: 200, file } | { status: 403 } | { status: 404 },
   read by `originsOf(tokens)`; none recorded, null, and the gap says no cause. Tested by test-to-markup.mjs. */
export const ORIGINS = Symbol('why Figma says a placed component is in no library the project reads');
export const originsOf = (tokens) => { const u = tokens && tokens._meta && tokens._meta.unreadKeys; return u && typeof u === 'object' ? new Map(Object.entries(u)) : null; };
const originSaid = (library, key) => {
  const o = key && library && library[ORIGINS] && library[ORIGINS].get(key);
  if (!o) return '';
  if (o.status === 200) return ` (Figma's REST API places its key in library file ${o.file}, which the project does not route)`;
  if (o.status === 403) return " (Figma's REST API refuses its key, 403: it is published in a library this Figma account cannot open)";
  if (o.status === 404) return " (Figma's REST API finds no published component with its key, 404: local to the file it sits in, unpublished or deleted)";
  return '';
};
export function projectIcons({ icons, components = null, tokens = null, naming = {}, framework = null } = {}) {
  if (!icons || !fs.existsSync(icons) || !fs.statSync(icons).isDirectory()) return null;
  const STORE = require('../snapshot/store.cjs'), named = new Map(), twice = new Set();
  for (const { name, page } of STORE.iconComponents(tokens).icons) {
    const k = STORE.iconComponentName(page, name);
    if (named.has(k) && named.get(k) !== name) twice.add(k);
    named.set(k, name);
  }
  const names = new Map(named);
  for (const k of twice) named.delete(k);
  const keyed = new Map();
  for (const src of Object.values((tokens && tokens._meta && tokens._meta.sources) || {})) {
    for (const [key, bySize] of Object.entries((src.owns && src.owns.iconFiles) || {})) {
      const xs = Object.values(bySize || {}), stem = xs.length && String(xs[0]).replace(/-\d+\.svg$/, '');
      if (stem) keyed.set(key, { stem, files: bySize });
    }
  }
  // (each set's sizes, one per component or variant of that name, as the store records them: owns.iconSizes, the
  // snapshot plugin's `Size=` of each variant, else its own frame's width)
  const sizes = new Map();
  // (two sources recording one name, as two routed files reading one icon page do, are one record, the longer kept: never
  // added up into two components of the name, review 2026-12-15)
  for (const src of Object.values((tokens && tokens._meta && tokens._meta.sources) || {})) for (const [name, xs] of Object.entries((src.owns && src.owns.iconSizes) || {})) { const l = [].concat(xs); if (l.length > (sizes.get(name) || []).length) sizes.set(name, l); }
  const files = new Set(fs.readdirSync(icons).filter((f) => f.endsWith('.svg'))), trees = new Map();
  const svg = (f) => { if (!trees.has(f)) trees.set(f, files.has(f) ? svgTree(fs.readFileSync(path.join(icons, f), 'utf8')) : null); return trees.get(f); };
  return { dir: icons, named, names, keyed, sizes, files, svg, ...iconCallOf({ icons, components, naming, framework }) };
}
/* The project's own icons on `library` (projectIcons, under ICONS), as `where` states them (its paths.icons, components
   and tokens), drawn for `framework`: the one way a reader of the generated code takes them, to-markup's command line
   (the project's framework), and eval.mjs and from-code's self source (the self leg's, web-components). Returns
   `library`. */
export function withProjectIcons(library, where, { framework = null, naming = {} } = {}) {
  const tokens = where.paths.tokens && fs.existsSync(where.paths.tokens) ? JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')) : null;
  const I = projectIcons({ icons: where.paths.icons, components: where.paths.components, tokens, naming, framework });
  if (I) Object.defineProperty(library, ICONS, { value: I });
  return library;
}
/* A stored icon's SVG as the markup's tree ({ tag, attrs: [[name, { lit }]], children }), each element one dom.js
   makes in SVG's namespace (SVG_TAGS) and each attribute a plain value: the file the snapshot exports, drawn as it is.
   Anything else in it (text, a style or on* attribute, an attribute named twice or by a name no markup takes, an href
   that points outside the file or a url() that does, an element not among those, markup that does not close), null:
   never drawn in part, the file being the store's, never trusted. Tested by test-to-markup.mjs. */
export const SVG_TAGS = ['svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect', 'defs', 'clipPath', 'mask', 'use', 'linearGradient', 'radialGradient', 'stop'];
export function svgTree(text) {
  const src = String(text).replace(/<\?xml[^>]*\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<!DOCTYPE[^>]*>/gi, '');
  const tag = /<(\/?)([A-Za-z][\w:-]*)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g, stack = [{ children: [] }];
  let at = 0, m;
  const unescape = (v) => v.replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  while ((m = tag.exec(src))) {
    if (src.slice(at, m.index).trim()) return null;
    at = tag.lastIndex;
    const [, close, name, rest, self] = m;
    if (close) { const top = stack.pop(); if (!top.tag || top.tag !== name || rest.trim()) return null; continue; }
    if (!SVG_TAGS.includes(name)) return null;
    const attrs = [...rest.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1], { lit: unescape(a[2] ?? a[3]) }]);
    // (a link only within the file: an href to a fragment, every url() one, so a stored file reaches nothing outside it)
    const outside = ([k, { lit }]) => (/(^|:)href$/i.test(k) && !lit.startsWith('#')) || [...lit.matchAll(/url\(\s*['"]?([^'")]*)/gi)].some((u) => !u[1].startsWith('#'));
    if (attrs.some(([k]) => k === 'style' || /^on/i.test(k) || !/^[A-Za-z_][\w.:-]*$/.test(k)) || new Set(attrs.map(([k]) => k)).size !== attrs.length || attrs.some(outside)) return null;
    const el = { tag: name, attrs, children: [] };
    stack[stack.length - 1].children.push(el);
    if (!self) stack.push(el);
  }
  if (src.slice(at).trim() || stack.length !== 1) return null;
  const [root] = stack[0].children;
  return stack[0].children.length === 1 && root.tag === 'svg' ? root : null;
}
function iconCallOf({ icons, components, naming, framework }) {
  if (framework === 'web-components' || framework === 'react') return { call: { inline: true }, why: null };
  if (framework !== 'kirby') return { call: null, why: `how ${framework || 'this framework'}'s markup calls the project's icon component no source states` };
  const rel = components ? path.relative(components, icons) : '..', folder = rel.split(path.sep)[0];
  if (!components || !rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).length < 2) return { call: null, why: 'paths.icons is in no component\'s folder, so no icon component is known to read it' };
  const file = path.join(components, folder, `${folder}.php`);
  if (!fs.existsSync(file)) return { call: null, why: `${folder}, the folder paths.icons is in, holds no snippet ${folder}.php` };
  const src = fs.readFileSync(file, 'utf8'), dir = path.relative(path.join(components, folder), icons).split(path.sep).join('/');
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), given = (v) => new RegExp(`\\$${v}\\s*\\?\\?`).test(src);
  const m = new RegExp(`['"]/?${esc(dir)}/['"]\\s*\\.\\s*\\$(\\w+)\\s*\\.\\s*['"]-['"]\\s*\\.\\s*([^;]*?)\\s*\\.\\s*['"]\\.svg['"]`).exec(src);
  const sizes = m ? [...new Set([...m[2].matchAll(/\$(\w+)/g)].map((x) => x[1]))] : [];
  if (!m || sizes.length !== 1 || !given(m[1]) || !given(sizes[0])) return { call: null, why: `${folder}.php names no file of paths.icons as <name>-<size>.svg by two variables its caller gives, so how it is called is not known` };
  return { call: { snippet: `${snippetBase(naming)}/${folder}`, name: m[1], size: sizes[0] }, why: null };
}
/* A part that is the project's own icon (projectIcons): an instance whose component, at the base and at each variant
   that swaps it, adds it or gives it other props, is one of `named`, or, by the key it records, one of `keyed` named on
   the icon page (`names`: two sets of one name told apart by key, never by name), each at the Size it is given there
   (the walk's rule for an icon's file, `/Size=(\d+)/`), or, given none anywhere, the one size the store records for it
   (the key's files where it has them, else owns.iconSizes for a set the icon page holds as one component: its own
   frame's, `stated`, no Size mark written); its file the key's where the store records one, else its set's name's.
   `{ at: [{ v, component, key, set, stem, size, file, stated }], call }` where paths.icons holds every file (each one
   svgTree reads, where the call draws it in place) and the call is known; `{ why, files }` where it is the project's
   and cannot be drawn so; null where it is
   not the project's (no ICONS, or a component that is not one of its icons at some variant). */
export function ownIconOf(c, id, library) {
  const I = library && library[ICONS], e = at(c, id);
  // (by its key first: a set the store files by key, of a name the icon page holds; else by its name, held once)
  const kept = (component, key) => (typeof key === 'string' && I.keyed && I.keyed.has(key) && I.names.has(component) ? I.keyed.get(key) : null);
  const setOf = (component, key) => (kept(component, key) ? I.names.get(component) : I.named.get(component));
  if (!I || !e || typeof e.component !== 'string' || setOf(e.component, e.key) == null) return null;
  const slug = require('../snapshot/spec.cjs').slug;
  const sizeIn = (w) => (w && typeof w === 'object' && w.Size != null ? String(w.Size) : null);
  const one = (v, component, key, size) => {
    const set = setOf(component, key), k = kept(component, key), stem = k ? k.stem : set != null && slug(set);
    return set == null ? null : { v, component, key: typeof key === 'string' ? key : null, set, stem, size, file: size == null ? null : (k && k.files[size]) || `${stem}-${size}.svg` };
  };
  const base = one(null, e.component, e.key, sizeIn(e.with)), list = [base];
  for (const v of c.variants || []) {
    const s = v.set || {}, a = (v.add || {})[id];
    if (!a && !Object.keys(s).some((k) => k === `${id}.component` || k === `${id}.with` || k.startsWith(`${id}.with.`))) continue;
    const comp = typeof s[`${id}.component`] === 'string' ? s[`${id}.component`] : a && typeof a.component === 'string' ? a.component : e.component;
    const size = `${id}.with.Size` in s ? (s[`${id}.with.Size`] == null ? null : String(s[`${id}.with.Size`])) : `${id}.with` in s ? sizeIn(s[`${id}.with`]) : a && a.with ? sizeIn(a.with) : base.size;
    const key = `${id}.component` in s ? s[`${id}.key`] : a && typeof a.component === 'string' ? a.key : e.key;
    const x = one(v, comp, key, size);
    if (!x) return null;
    list.push(x);
  }
  // (no Size given anywhere: a set the icon page holds as one component, at one size, is drawn at that size, its own
  // frame's as the store records it and names its one file; two of a name, one file holds one of them, and two
  // sizes, nothing says which: the gap)
  // (a set the store files by key: its own files' sizes, never its namesake's; else the name's, as the store records them)
  const sizesOf = (x) => { const k = kept(x.component, x.key); return k ? Object.keys(k.files || {}) : (I.sizes && I.sizes.get(x.set)) || []; };
  const soleSize = (x) => { const xs = sizesOf(x); return xs.length === 1 ? String(xs[0]) : null; };
  if (list.every((x) => x.size == null) && list.every(soleSize)) for (const x of list) { const size = soleSize(x), k = kept(x.component, x.key); Object.assign(x, { size, file: (k && k.files[size]) || `${x.stem}-${size}.svg`, stated: true }); }
  const files = [...new Set(list.map((x) => x.file).filter(Boolean))];
  // (two components of one name sharing one file: only a name the store does not file apart by key)
  const twice = list.find((x) => x.size == null && !kept(x.component, x.key) && ((I.sizes && I.sizes.get(x.set)) || []).length > 1 && new Set(I.sizes.get(x.set)).size === 1);
  const unsized = list.find((x) => x.size == null), missing = files.filter((f) => !I.files.has(f));
  const unread = I.call && I.call.inline ? files.filter((f) => !I.svg(f)) : [];
  const why = twice ? `${I.sizes.get(twice.set).length} components named ${twice.set} on the icon page and one ${slug(twice.set)}-${I.sizes.get(twice.set)[0]}.svg in paths.icons, which holds one of them, and no Size it is given says which` : unsized ? `no Size it is given${unsized.v ? ' at a variant' : ''} says which of its files draws it` : missing.length ? `no ${missing.join(', ')} in paths.icons` : unread.length ? `${unread.join(', ')} in paths.icons holds more than SVG elements the markup draws as they are` : I.call ? null : I.why;
  return why ? { why, files } : { at: list, call: I.call };
}
/* The project's own icon files a component draws in place (ownIconOf, `inline`), each { file, svg } as paths.icons
   holds it, by file: what of the project's a drawing of it reads beside its contract (eval.mjs selfKeys). */
export function ownIconFiles(c, library) {
  const I = library && library[ICONS];
  if (!I || !I.call || !I.call.inline) return [];
  const ids = new Set([...Object.keys(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.keys(v.add || {}))]);
  const files = new Set([...ids].flatMap((id) => (ownIconOf(c, id, library) || {}).at || []).map((x) => x.file));
  return [...files].sort().map((file) => ({ file, svg: fs.readFileSync(path.join(I.dir, file), 'utf8') }));
}
/* A shape the design draws nothing in (report 3112f751): a graphic the design records as a shape (its `shape`, a
   rectangle or an ellipse) and a box of some size, with no fill, stroke, effect, path or layer under it, at the base
   and every variant, only its box and place recorded. Drawn as the design states it, its box (from-code reads its size,
   place and radius back), and what it holds (an image a caller gives, or nothing), which no source says, a line in
   the file's gap list: never left out, which loses what the design does state, and not unsaidOf's, as nothing the
   contract states goes unwritten. */
const SHAPE_ONLY = new Set(['kind', 'parent', 'name', 'order', 'width', 'height', 'constraints', 'absolute', 'shape', 'position', 'radius']);
export function emptyShape(c, id) {
  const vs = c.variants || [], es = [(c.anatomy || {})[id], ...vs.map((v) => (v.add || {})[id])].filter(Boolean);
  if (!es.length || es.some((e) => e.kind !== 'graphic' || typeof e.shape !== 'string' || !(e.width > 0 && e.height > 0) || Object.keys(e).some((k) => !SHAPE_ONLY.has(k)))) return false;
  if (vs.some((v) => Object.keys(v.set || {}).some((k) => k.startsWith(`${id}.`) && !SHAPE_ONLY.has(k.slice(id.length + 1).split('.')[0])))) return false;
  return ![c.anatomy || {}, ...vs.map((v) => v.add || {})].some((A) => Object.values(A).some((x) => x && x.parent === id));
}
/* What the generated code could not read from the contract or its library's settings, and so does not write (the
   person's rule, 2026-12-11: no value the source does not state): each { at, kind, why }, said in the file's gap list
   (build) and counted by eval.mjs (its `unsaid`), which keeps the component out of the strict count. One owner: the
   markup's header and the count read this list. `library`: the store by component name (none known, no placed
   component is taken to be another library's). Kinds:
   - element, checked-axis, text-entry: a setting unsaid (to-code unsaidSettings);
   - unusable-name: a prop whose id (its Figma name camel-cased, `50% height` → `50Height`) is no name code can use: no
     argument is written for it (propsOf), never one renamed, which is the project's to rule (2026-12-17);
   - unread-library: a placed component no library the project reads holds, drawn closed: a mark of its name, never
     taken for an icon (it was, aria-hidden), as no icon library is declared to hold its key (no-guess row 9); its `key`
     kept, and the cause Figma's REST API gave for it said where the store records one (ORIGINS);
   - no-default: a string or number prop with no default and no words the design draws for it: none written (it was ''
     or 0; rows 44, 91);
   (a control with no words of its own, placed here or itself, is none: its name is required from its caller by the
   generated type, callerNamesOf, which eval lists apart, requiredIn; 2026-12-17, delegated by the person, agreed between
   the round-trip session and a project's session)
   - line-height: a text at Figma's Auto line height, written `normal`, the CSS initial value, which leaves the height to
     the browser, "a reasonable value based on the font" (CSS 2.1 §10.8.1, https://www.w3.org/TR/CSS2/visudet.html#leading),
     where Figma's Auto states no number either (https://developers.figma.com/docs/plugins/api/LineHeight/): the two need
     not draw one height (row 35);
   - unbound-slot: a slot prop no layer is bound to (`{key}`) nor named for: never one whose name only ends like it
     (row 81);
   - own-icon: the project's own icon (ownIconOf) that cannot be drawn through its icon component: a file paths.icons
     does not hold, no Size, a file holding more than the SVG elements drawn in place, or a call its markup does not
     say; drawn as the design records it (report 3112f751);
   Tested by test-to-markup.mjs. */
/* The words a string prop with no default draws: the one set every layer it sets draws in the design, base or added by a
   variant, never a binding's `{…}`; layers drawing different words, or none, undefined (never the first layer's). */
const wordsOfProp = (c, p) => {
  const all = [c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})], set = [];
  for (const id of p.sets || []) for (const A of all) if (A[id]) set.push(A[id].content);
  const ws = [...new Set(set)];
  return ws.length === 1 && typeof ws[0] === 'string' && !/^\{.+\}$/.test(ws[0]) ? ws[0] : undefined;
};
export function unsaidOf(c, library = {}) {
  // (as build draws it: another library's instance whose insides the contract records drawn open, layers.mjs openForeign)
  c = opened(c, library);
  const out = [...unsaidSettings(c)];
  // (a prop whose id is no name code can use: no argument is written for it (propsOf), so the component draws at its default
  // there; never renamed, as no setting names a prop's code name: its id is its Figma name camel-cased, layers.mjs propIds)
  for (const [key, p] of Object.entries(c.props || {})) if (!IDENT.test(key)) out.push({ at: `props.${key}`, kind: 'unusable-name', why: `${p.figma || key}: its code name, ${str(key)}, is no name code can use (ASCII letters, digits, _ and $, not starting with a digit), so no argument is written for it and the component draws at its default there; no setting names a prop's code name, which is its Figma name camel-cased (layers.mjs propIds): a Figma name starting with a letter gives one; frontend-build's to draw` });
  const all = { ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) };
  const held = library && Object.keys(library).length;
  // (an instance inside a held placed one is that component's file's to say, never this one's)
  const insideHeld = (id) => { for (let up = (all[id] || {}).parent; up; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance' && held && placedOf(library, all[up])) return true; return false; };
  for (const [id, e] of Object.entries(all)) {
    if (!e || e.kind !== 'instance' || insideHeld(id)) continue;
    const m = held ? placedOf(library, e) : null;
    if (held && !m && !ownIconOf(c, id, library) && !Object.keys(all).some((k) => k.startsWith(`${id}/`))) out.push({ at: id, kind: 'unread-library', component: e.component, key: e.key, why: `${partName(id)}: ${e.component}, a component no library the project reads holds${originSaid(library, e.key)}: drawn as a mark of its name, never taken for an icon (no icon library is declared to hold it); frontend-build's to draw` });
  }
  // (and a component a variant swaps in for a part, by its name and key, where no library holds it)
  if (held) for (const v of c.variants || []) for (const k of Object.keys(v.set || {})) {
    if (!k.endsWith('.component')) continue;
    const id = k.slice(0, -'.component'.length), sw = swapIn(v, id);
    if (sw && sw.component && !placedOf(library, sw) && !(library[ICONS] && library[ICONS].named.has(sw.component)) && !out.some((u) => u.kind === 'unread-library' && u.at === id && u.component === sw.component)) out.push({ at: id, kind: 'unread-library', component: sw.component, key: sw.key, why: `${partName(id)}: ${sw.component}, which a variant swaps in, a component no library the project reads holds${originSaid(library, sw.key)}: drawn as a mark of its name, never taken for an icon; frontend-build's to draw` });
  }
  // (and one a variant places by its key alone, the part's name kept: another set of that name no library holds, a carbon
  // time picker's Select menu at Warning, 2026-12-17; the part is drawn as the base places it, so the key is said)
  if (held) for (const v of c.variants || []) for (const [k, key] of Object.entries(v.set || {})) {
    if (!k.endsWith('.key') || typeof key !== 'string') continue;
    const id = k.slice(0, -'.key'.length), e = all[id];
    if (swapIn(v, id) || !e || e.kind !== 'instance' || insideHeld(id) || placedOf(library, { component: e.component, key }) || out.some((u) => u.kind === 'unread-library' && u.at === id && u.key === key)) continue;
    out.push({ at: id, kind: 'unread-library', component: e.component, key, why: `${partName(id)}: ${e.component}, which a variant places at another key, a component no library the project reads holds${originSaid(library, key)}: drawn as the base places it; frontend-build's to draw` });
  }
  // (a value this one gives a placed component for a prop of its whose code name is unusable: no argument there either
  // (givenOf, placedItem), so the placed one draws at its default; said where it is given, base or variant, review of 34e44c67)
  if (held) for (const [id, w] of [...Object.entries(all).map(([id, e]) => [id, e && e.with]), ...(c.variants || []).flatMap((v) => Object.entries(v.set || {}).filter(([k]) => k.endsWith('.with')).map(([k, w]) => [k.slice(0, -'.with'.length), w]))]) {
    const e = all[id], m = e && e.kind === 'instance' && !insideHeld(id) ? placedOf(library, e) : null;
    if (!m || !w || typeof w !== 'object') continue;
    for (const fig of Object.keys(w)) {
      const hit = Object.entries(m.props || {}).find(([key, p]) => !IDENT.test(key) && p.figma && p.figma === bareProp(fig));
      if (hit && !out.some((u) => u.kind === 'unusable-name' && u.at === `${id}.with.${hit[0]}`)) out.push({ at: `${id}.with.${hit[0]}`, kind: 'unusable-name', why: `${partName(id)}: ${m.component}'s ${hit[1].figma}, given ${str(w[fig])} here: its code name, ${str(hit[0])}, is no name code can use, so it is not passed and ${m.component} draws at its default there; frontend-build's to draw` });
    }
  }
  // (the project's own icon, where it cannot be drawn through the project's icon component: why, ownIconOf; drawn as
  // the design records it, as another library's is)
  for (const [id, e] of Object.entries(all)) {
    if (!e || !(e.kind === 'instance' || e.foreign) || insideHeld(id)) continue;
    const own = ownIconOf(c, id, library);
    if (own && own.why) out.push({ at: id, kind: 'own-icon', why: `${partName(id)}: ${e.component}, the project's own icon${own.files.length ? ` (${own.files.join(', ')})` : ''}, drawn as the design records it, as ${own.why}: frontend-build's to draw it through the project's icon component` });
  }
  // (a swap of this one's whose holders give it a value recorded by name alone: whether it takes a component of the
  // library's as content, or an icon, no key says: drawn as an icon, said; swappedIn)
  if (held) for (const x of propsOf(c, library)) if ((x.unkeyed || []).length) out.push({ at: `props.${x.key}`, kind: 'unkeyed', why: `${x.p.figma || x.key}: given ${x.unkeyed.join(', ')}; drawn as an icon` });
  for (const [k, p] of Object.entries(c.props || {})) {
    if (p.type === 'string' && p.default == null && wordsOfProp(c, p) === undefined) out.push({ at: `props.${k}`, kind: 'no-default', why: `${p.figma || k}: no default, and no words the design draws for it: none written` });
    if (p.type === 'boolean' && typeof p.default !== 'boolean') out.push({ at: `props.${k}`, kind: 'no-default', why: `${p.figma || k}: no default the design states: none written` });
    if (p.type === 'number' && !Number.isFinite(Number(p.default ?? NaN))) out.push({ at: `props.${k}`, kind: 'no-default', why: `${p.figma || k}: no default the design states: none written` });
  }
  for (const [k, p] of Object.entries(c.props || {})) if (p.type === 'slot' && !slotPartOf(c, k)) out.push({ at: `props.${k}`, kind: 'unbound-slot', why: `${p.figma || k}: no layer is bound to it, nor named for it: the slot it fills is frontend-build's to place` });
  const auto = new Set();
  for (const [id, e] of Object.entries(all)) if (e && (typeOfValue(e.typography) || {}).lineHeight === 0) auto.add(id);
  for (const v of c.variants || []) for (const [k, x] of Object.entries(v.set || {})) if (k.endsWith('.typography') && (typeOfValue(x) || {}).lineHeight === 0) auto.add(k.slice(0, -'.typography'.length));
  for (const id of [...auto].sort()) out.push({ at: id, kind: 'line-height', why: `${partName(id)}: Figma's Auto line height, written normal, which the browser takes from the font's metrics (CSS 2.1 §10.8.1): the two need not draw one height` });
  return out;
}
const at = (c, id) => (c.anatomy || {})[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
// the values a busy state is, by the settings' busyStates, in any case or spacing, in any script (letters, their marks
// and digits compared, in compatibility form, NFKC: a full-width name is its letters, and a mark that makes another
// word, a vowel sign or a voicing mark, is kept): the control stays focusable and refuses the action
// (knowledge/code/react.md, *The native element first*). A list, or one name, taken as a list of one; anything else is
// refused by name
const wordKey = (v) => String(v).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const busyIn = (settings) => {
  const b = settings.busyStates ?? [];
  if (typeof b !== 'string' && !Array.isArray(b)) throw new Error(`audit-settings variants.busyStates is ${JSON.stringify(b)}: give a list of state names`);
  const said = new Set((typeof b === 'string' ? [b] : b).map(wordKey).filter(Boolean));
  return (v) => { const k = wordKey(v); return !!k && said.has(k); };
};
// a prop spelt as an HTML or ARIA attribute says something else to a reader and to the element it reaches
// (code-standard rules 9 and 10): Role is a variant
// and the names the generated code binds itself: a prop spelt as one would be bound twice, or hide the helper
const TAKEN = new Set(['role', 'hidden', 'title', 'lang', 'dir', 'id', 'slot', 'style', 'className', 'class', 'tabIndex', 'type', 'name', 'form', 'ref', 'key', 'children', 'rest', 'host', 'cx', 'h', 'onClick', 'String',
  // and JavaScript's own words: a Figma boolean called New or Default is camel-cased into one
  ...'break case catch class const continue debugger default delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield await arguments eval undefined'.split(' ')]);
// the handlers React and the DOM both know: one is the element's own, passed with the rest; another on- name (onPress,
// onOpenChange) is the component's own event, a gap
const HANDLERS = new Set(['onClick', 'onDoubleClick', 'onChange', 'onInput', 'onFocus', 'onBlur', 'onKeyDown', 'onKeyUp', 'onSubmit', 'onMouseEnter', 'onMouseLeave', 'onMouseDown', 'onMouseUp', 'onPointerDown', 'onPointerUp', 'onPointerEnter', 'onPointerLeave', 'onContextMenu', 'onScroll', 'onWheel']);

/* Storybook's id for a story: its title and its export, each lower case, a run of what is not a letter or digit one
   hyphen (Storybook's `sanitize`). */
export const storyIdOf = (title, name) => [title, name].map((s) => String(s).toLowerCase().replace(/[ ’–—―′¿'`~!@#$%^&*()_|+\-=?;:'",.<>{}[\]\\/]/gi, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '')).join('--');
export const titleOf = (c, platform = null) => `Design system/${c.component}${platform ? ` (${platform})` : ''}`;

/* A swap whose every swapped layer a boolean of the component shows (a list item's divider type, its divider shown by
   "Show divider"): given where that boolean hides the layer, it draws nothing, and Figma keeps its value on the hidden
   layer, so the markup carries it on the element (propsOf `carried`, a drawing's swap only) and a reading takes it back
   from there (from-code). Tested by test-to-markup.mjs and test-from-code.mjs. */
export const hiddenSwap = (c, p) => !!p && p.type === 'instance' && (p.swaps || []).length > 0
  && p.swaps.every((l) => Object.values(c.props || {}).some((b) => b && b.type === 'boolean' && (b.shows || []).includes(l)));

/* What the markup knows of each prop: its name in code, how it reaches the element (an attribute the sheet keys on,
   the control's own disabled, a part's text, an input's placeholder, a placed component's prop) and its type. A
   pointer state is the browser's (a pseudo-class), so only the values the product sets (a Loading) are a prop. */
export function propsOf(c, library = {}, lang = JS, settings = HOUSE) {
  const control = controlOf(c), entry = entryOf(c), dis = disabledKey(c, settings);
  const out = [];
  for (const [key, p] of Object.entries(c.props || {})) {
    // (a prop whose id is no name code can use, `50% height` camel-cased `50Height`, is no argument: never renamed here,
    // which is the project's to rule, and said in the file's gap list, unsaidOf's unusable-name)
    if (!IDENT.test(key)) continue;
    // (each argument named as a reader keys it back, argId: a prop's id is its own name)
    const base = { key, p, name: argId(key) };
    if (p.role === 'interaction') {
      // (a pointer state the settings give no pseudo-class is the product's to set, as the sheet keys it: to-code
      // condition's attribute, toParity's axis)
      const ps = pseudoClasses(settings), own = (p.values || []).filter((v) => !((p.pointer || []).includes(v) && ps[v]));
      if (own.length > 1) out.push({ ...base, type: 'enum', values: own, default: p.default, attr: true, busy: own.filter(busyIn(settings)) });
      continue;
    }
    if (entry && key === entry.flag) continue;
    if (entry && (p.sets || []).includes(entry.value)) { out.push({ ...base, type: 'value', default: p.default ?? '' }); continue; }
    if (entry && (p.sets || []).includes(entry.placeholder)) { out.push({ ...base, type: 'string', default: p.default ?? wordsOfProp(c, p), input: 'placeholder' }); continue; }
    if (p.type === 'enum') out.push({ ...base, type: 'enum', values: p.values || [], default: p.default, attr: true });
    // (a boolean the design states no default for has none here, never false taken for it: unsaidOf's no-default)
    else if (p.type === 'boolean') out.push({ ...base, type: 'boolean', default: typeof p.default === 'boolean' ? p.default : undefined, native: key === dis && !!(control || entry), attr: !(key === dis && (control || entry)) });
    // a string with no default of its own draws the words its layers all draw (a placeholder's "Search")
    // (one that sets no layer, a prop the design declares and binds to nothing, is carried on the element as an attribute,
    // `carried`, so what it is given is in the code though it draws nothing, as in the design: S2 F45, a slider's value
    // indicator given its Label text)
    // (with no default of its own stated, it has none in code either: undefined, the caller's alone)
    else if (p.type === 'string' && !(p.sets || []).length) out.push({ ...base, type: 'string', default: p.default, carried: true });
    // (neither said, none: no words taken for it, unsaidOf's gap)
    else if (p.type === 'string') out.push({ ...base, type: 'string', default: p.default ?? wordsOfProp(c, p) });
    else if (p.type === 'number') out.push({ ...base, type: 'number', default: p.default != null && Number.isFinite(Number(p.default)) ? Number(p.default) : undefined });
    // (a drawing's swap a boolean of the component shows, hiddenSwap: carried as the string is, so what it is given is in
    // the code where that boolean hides its layer, as Figma keeps the value on the hidden layer: S2 I9's divider type)
    else if (p.type === 'instance') { const sw = swapOf(c, p, library, lang, key); out.push({ ...base, ...sw, ...(sw.type === 'icon' && hiddenSwap(c, p) && { carried: true }) }); }
    // (`sample`: the design holds something in it, which the markup draws while the caller passes nothing)
    else if (p.type === 'slot') { const slots = slotParts(c, key); out.push({ ...base, type: 'node', slot: slotPartOf(c, key), slots, ...(sampled(c, slots) && { sample: true }) }); }
    // an event: a DOM handler (onClick) is the element's own, typed by it and passed with the rest; another is a gap
    else if (p.type === 'event') { if (!HANDLERS.has(key)) out.push({ ...base, type: 'event' }); }
  }
  // one icon in code where Figma keeps a swap for each size of one part (Icon (16), Icon (20)): the first stays, named
  // without its size, and answers to each one's Figma name; the sheet sizes the icon. Never two swaps that each drive
  // a layer drawn at one combination (an Icon and an Icon (selected), each on its own layer, both drawn there; the
  // layers of a size each, drawn at their own sizes only, still merge): each stays its own prop. Every combination the
  // variants make (to-code's combinations, layers.mjs expand: where a layer is drawn and its swappedBy there), worked
  // out only where two swaps share a part
  const icons = new Map();
  let drivers = null;
  const together = (k1, k2) => (drivers || (drivers = combinations(c).map((w) => new Set(Object.values(expand(c, w)).map((e) => e && e.swappedBy).filter(Boolean))))).some((d) => d.has(k1) && d.has(k2));
  // (nor two whose layers draw different glyphs where each drives (an Icon and an Icon (selected) on one layer, the
  // selected variant handing it a filled glyph; one that drives no layer has no glyph to differ): one prop would draw the
  // first's glyph where the second's is the design's)
  let glyphs = null;
  const glyphsOf = (k) => { if (!glyphs) { glyphs = new Map(); for (const w of combinations(c)) for (const e of Object.values(expand(c, w))) if (e && e.swappedBy) glyphs.set(e.swappedBy, (glyphs.get(e.swappedBy) || new Set()).add(e.key || e.component)); } return [...(glyphs.get(k) || [])].sort().join('|'); };
  for (const x of [...out]) {
    const part = x.type === 'icon' && (x.p.swaps || [])[0];
    if (!part) continue;
    const first = icons.get(part);
    if (!first) { icons.set(part, x); continue; }
    const g1 = glyphsOf(first.key), g2 = glyphsOf(x.key);
    if (together(first.key, x.key) || (g1 && g2 && g1 !== g2)) continue;
    first.figmas = [...(first.figmas || [first.p.figma]), x.p.figma];
    // (each swap it stands for, by its contract key: what the module's label says it answers to)
    first.merged = [...(first.merged || [{ key: first.key, p: first.p }]), { key: x.key, p: x.p }];
    out.splice(out.indexOf(x), 1);
  }
  for (const x of icons.values()) { const bare = x.key.replace(/\d+$/, ''); if (x.figmas && bare && !out.some((y) => y.name === bare)) x.name = bare; }
  // Role is appearance (figma-standard rule 1; variant, where appearance is taken): its hook stays the attribute the sheet keys on
  const names = new Set(out.map((x) => x.name));
  // a rename never lands on a name another prop has (type beside typeOption)
  const free = (n, i = 2) => (names.has(n) ? (names.has(n + i) ? free(n, i + 1) : n + i) : n);
  for (const x of out) if (TAKEN.has(x.name) || lang.taken.has(x.name)) { x.renamed = x.name; x.name = x.name === 'role' && !names.has('appearance') ? 'appearance' : x.name === 'role' && !names.has('variant') ? 'variant' : free(`${x.name}Option`); names.add(x.name); }
  // (and off a name its caller gives an accessible name by, callerNamesOf: a Figma Label on an icon-only control is
  // labelOption, never taken for the name)
  const callers = new Set(callerNamesOf(c, library).map((x) => x.name));
  for (const n of callers) names.add(n);
  for (const x of out) if (callers.has(x.name)) { x.renamed = x.name; x.callerName = true; x.name = free(`${x.name}Option`); names.add(x.name); }
  return out;
}
/* The props of a placed instance whose value names the component placed straight inside it, in any variant (a wrapper's
   <icon>: Warning, placing Warning): its swaps, which say the glyph it draws. One source for the markup's
   mark of a component the library does not hold, the reading of it and eval's gapOf. Tested by test-to-markup.mjs. */
export function swapKeysOf(c, el) {
  const vs = c.variants || [], low = (v) => String(v).toLowerCase();
  const all = { ...(c.anatomy || {}), ...Object.assign({}, ...vs.map((v) => v.add || {})) };
  const inside = new Set([...Object.values(all).filter((e) => e && e.parent === el && e.kind === 'instance' && e.component).map((e) => low(e.component)),
    ...swapsOf(c).filter((x) => (all[x.id] || {}).parent === el).map((x) => low(x.component))]);
  const out = new Set();
  for (const w of [(all[el] || {}).with, ...vs.map((v) => (v.set || {})[`${el}.with`]), ...vs.map((v) => ((v.add || {})[el] || {}).with)]) for (const [k, x] of Object.entries(w && typeof w === 'object' ? w : {})) if (typeof x === 'string' && inside.has(low(x))) out.add(k);
  for (const v of vs) for (const [k, x] of Object.entries(v.set || {})) if (k.startsWith(`${el}.with.`) && typeof x === 'string' && inside.has(low(x))) out.add(k.slice(el.length + 6));
  return out;
}

/* A combination that is a pointer state (a hover, a focus; partsOf's own test): what is drawn there no markup holds. */
export const pointerWords = (c, when) => Object.entries(when || {}).some(([k, v]) => pointerAt(c, k, v));

/* A part inside a placed component that no prop of that component carries (an avatar's icon shown in a switcher
   that has no prop for it): an override the markup cannot pass, so the generated code leaves it to the developer,
   named as a gap. `mainOf` is a component's contract by its name. Tested by test-to-markup.mjs. */
/* The placed component a part is held to: outside any slot, the outermost it sits in; in a slot, the one placed in what
   fills it: what this component puts in a placed component's slot (a menu's items: an item, its avatar the override),
   or its own slot's sample, which it draws while the caller passes nothing (a card's avatar). */
export function overrideHost(c, id) {
  const parts = partsOf(c), part = parts.get(id);
  if (!part || !part.inside) return null;
  if (!part.slotted) return part.inside;
  let host = null;
  for (let up = part.e.parent; up && up !== part.slotted; up = ((parts.get(up) || {}).e || {}).parent) if ((((parts.get(up) || {}).e) || {}).kind === 'instance') host = up;
  return host;
}

export function unexposed(c, id, mainOf) {
  const parts = partsOf(c), part = parts.get(id);
  const host = overrideHost(c, id);
  if (!host) return false;
  const he = (parts.get(host) || {}).e || {};
  const main = mainOf(he.component, he.key);
  if (!main) return false;
  const rel = id.slice(host.length + 1);
  const props = Object.values(main.props || {});
  // a part the component draws in one of its variants is passed by that variant's prop, and a field a variant sets or
  // draws it with, by that field's; never a pointer state's (hover is no value markup passes)
  const passing = (main.variants || []).filter((v) => !pointerWords(main, v.when));
  // (one drawn only in a variant is held, as one of its base, to the part the component draws at the instance's props)
  const added = passing.some((v) => (v.add || {})[rel]);
  const placedAt = added ? atProps(main, he.with)[rel] : undefined;
  // (one inside a drawing (to-code isDrawing) a prop of this one swaps in, the instance placed there under that drawing's
  // name: held to that drawing's own, as the instance places it (placedAs), the swap the prop's to pass; at the first
  // combination, the default's or a variant's, where placedAs finds it so. One swapped in by a prop of an instance nested
  // in this one is held there the same way, one instance deeper each time, only where that instance's own override is
  // one the markup passes or one to forward (an exposed instance's): inside one overridden otherwise, it stays the override)
  const within = (A, h, hm, r) => {
    let P;
    try { P = placedAs(A, h, hm, mainOf); } catch { return undefined; }
    const inner = Object.fromEntries(Object.keys(A).filter((k) => k.startsWith(`${h}/`)).map((k) => [k.slice(h.length + 1), A[k]]));
    const mk = placedMatch(P.M, inner)[r], b = mk && (P.back[mk] || mk);
    const sw = b && Object.values(hm.props || {}).flatMap((q) => (q.type === 'instance' ? q.swaps || [] : [])).find((x) => b === x || b.startsWith(`${x}/`));
    if (sw) {
      const rk = mk.split('/').slice(0, sw.split('/').length).join('/'), X = P.M[rk] || {}, D = X.kind === 'instance' && mainOf(X.component, X.key);
      return D && isDrawing(D) ? { ...P.M[mk], name: P.M[mk].name ?? partName(mk) } : undefined;
    }
    const s = r.split('/'), i = s.findIndex((_, j) => j > 0 && (A[`${h}/${s.slice(0, j).join('/')}`] || {}).kind === 'instance');
    const at = i > 0 && `${h}/${s.slice(0, i).join('/')}`, nm = at && mainOf(A[at].component, A[at].key), hop = nm && unexposed(c, at, mainOf);
    return nm && (!hop || /^exposed/.test(hop)) ? within(A, at, nm, s.slice(i).join('/')) : undefined;
  };
  const swappedIn = () => {
    const d = variantDefaults(c);
    for (const w of [d, ...(c.variants || []).map((v) => ({ ...d, ...v.when }))]) {
      const A = expand(c, w), got = A[id] && A[host] && within(A, host, main, rel);
      if (got) return got;
    }
    return undefined;
  };
  const swap = !(main.anatomy || {})[rel] && !placedAt && !added ? swappedIn() : undefined;
  const own = (main.anatomy || {})[rel] || placedAt || swap;
  if (added && !own) return false;
  // (its layer named otherwise than the swap names it, a name no prop passes: a field only the web component's parts carry)
  if (swap && (part.e.name ?? partName(id)) !== swap.name) return 'field';
  // (a variant that adds the part draws a field it names only at that value: it passes this one only where it is ours)
  const varied = (f) => passing.some((v) => `${rel}.${f}` in (v.set || {}) || ((v.add || {})[rel] && JSON.stringify(v.add[rel][f] ?? null) === JSON.stringify(part.e[f] ?? null) && v.add[rel][f] !== undefined));
  // a part the component does not draw at all: nothing in the markup can pass it ('part', its insides with it)
  if (!own) return 'part';
  // else each field markup would have to pass, held to the prop that passes that field
  const by = (key) => props.some((q) => (q[key] || []).includes(rel));
  const differs = (k) => JSON.stringify(own[k] ?? null) !== JSON.stringify(part.e[k] ?? null);
  if (differs('kind')) return 'part';
  // a nested instance the component exposes (Figma's exposed instances) hands its own props and swaps to the caller:
  // an override of those is a prop the component declares, which the markup does not forward yet ('exposed-part', 'exposed-field', the
  // toolkit's to close); one on an instance it does not expose is the library's, which no markup can pass
  const exposed = !!(placedAt || own).exposed;
  if (differs('component') && !by('swaps') && !varied('component')) return exposed ? 'exposed-part' : 'part';
  if (differs('content') && !by('sets') && !varied('content')) return 'field';
  // a nested instance's own props reach it through a prop the component passes down to it
  // (each prop it is given on its own: one a variant of the component sets to that value is passed by that variant's
  // prop; one no variant ever sets so, a Type no prop of the list reaches, is not, though another prop of it varies)
  const mine = (part.e.with && typeof part.e.with === 'object') ? part.e.with : {}, theirs = (own.with && typeof own.with === 'object') ? own.with : {};
  const reached = (k) => passing.some((v) => { const w = (v.set || {})[`${rel}.with`] ?? ((v.add || {})[rel] || {}).with; return w && typeof w === 'object' && JSON.stringify(w[k]) === JSON.stringify(mine[k]); });
  const unreached = Object.keys(mine).some((k) => JSON.stringify(mine[k]) !== JSON.stringify(theirs[k] ?? null) && !reached(k));
  if (differs('with') && (!varied('with') || unreached) && !props.some((q) => [...(q.sets || []), ...(q.swaps || [])].some((l) => l.startsWith(`${rel}/`) || l === rel))) return exposed ? 'exposed-field' : 'field';
  return false;
}

/* A placed instance's props by its own names in code, from the design's (Figma's names and words): each the placed
   component takes as a value in code (a pointer state's, a field's value, a slot's, none). `keys`, the keys the
   instance records for its swaps (derive's withKeys); `refuse`, told why where a swap's value has none it needs (else
   that is thrown: never matched by its name). */
export function givenOf(placed, w, library = {}, lang = JS, settings = HOUSE, { keys = null, refuse = null } = {}) {
  const theirs = propsOf(placed, library, lang, settings), low = (v) => String(v).toLowerCase(), out = {};
  for (const [fig, v] of Object.entries(w || {})) {
    // (by its Figma name as the design spells it, the property id Figma appends aside; never in another case, no-guess row 81)
    const x = theirs.find((y) => (y.figmas || [y.p.figma]).some((f) => f && f === bareProp(fig)));
    // (a swap that takes content, given a drawing by name, not a component of the library's this holder passes as its
    // own instance (placedItem): that name, which the placed one draws as its mark, swapOf's `swapped`)
    // (by its key: one of the library's, not a drawing alone, is placedItem's; no key recorded, neither, said)
    if (x && x.type === 'node' && x.swapped && typeof v === 'string') {
      const key = keyOfSwap(keys, fig), m = heldByKey(library, key);
      // (a key none holds where some contract of the library states no key of its own, one the project takes as its own
      // source: that one may be it, so neither is taken)
      const keyless = key && !m && Object.values(library).filter((y) => y && !(y.figma && y.figma.key)).map((y) => y.component);
      if (!key || (keyless && keyless.length)) { const why = `${placed.component}'s ${x.p.figma}: ${v}, ${key ? `its key held by no component of the library, which holds ${keyless.join(', ')} with no key to tell` : unkeyedWhy(keys, fig)}: not passed`; if (refuse) refuse(why); else throw new Error(why); continue; }
      if (!m || isDrawing(m)) { out[x.name] = v; continue; }
    }
    if (!x || ['value', 'node', 'event'].includes(x.type)) continue;
    if (x.type === 'boolean') { out[x.name] = v === true || /^true$/i.test(String(v)); continue; }
    const i = (x.p.figmaValues || []).map(low).indexOf(low(v)), lit = i >= 0 ? x.p.values[i] : v;
    if (x.type === 'enum' && !x.values.includes(lit)) continue;
    out[x.name] = x.type === 'number' ? Number(lit) : lit;
  }
  return out;
}

/* What this component sets inside a placed instance that no prop of it carries, as the instance's render function takes
   it (its third argument, `parts`): by the placed component's own part names (data-part), each part's words (content),
   the props a nested instance is given (props) and what it sets inside that one (parts), another component swapped in
   where no prop swaps it (render: its contract), another icon (attrs: data-icon), and a part the instance hides (hidden:
   only where the design keeps the instance whole, so a part it does not list is not drawn). `a` is one combination's
   anatomy (expand), `hid` the instance there, `whole` the instances it keeps whole (derive's wholeIn); `seen` collects
   each layer so carried. Tested by test-to-markup.mjs. */
export function insideOf(a, hid, mainOf, { whole = new Set(), seen = new Set(), added = null, redrawn = null, library = {}, lang = JS, settings = HOUSE, sheet = true, opened = new Set(), modesTaken = new Set(), gaps = null, unsaid = null, refuse = null } = {}) {
  const e = a[hid], m = e && e.kind === 'instance' && mainOf(e.component, e.key);
  // (a swap's value with no key, givenOf's refusal: in the file's gap list and counted where they are kept, else thrown)
  const unkeyed = refuse || (gaps && unsaid ? (why) => { if (!gaps.includes(why)) { gaps.push(why); unsaid.push({ at: hid, kind: 'unkeyed', why }); } } : null);
  if (!m) return {};
  const { M, back, into } = placedAs(a, hid, m, mainOf);
  const inner = Object.fromEntries(Object.keys(a).filter((k) => k.startsWith(`${hid}/`)).map((k) => [k.slice(hid.length + 1), a[k]]));
  const match = placedMatch(M, inner);
  // (a swap whose target placedAs resolved by the key the instance states (withKeys) to a drawing of another name than
  // the value the prop passes: the placed component draws its mark by that value's name, which names no drawing, so the
  // keyed one is drawn in its place, as one placedAs leaves unresolved is. 2026-12-20: "Search" passed for a library's
  // "Search (remote …)", the icon drawn as nothing; and "Horizontal/Middle-inset" for "Dividers/Horizontal/Middle-inset",
  // a Figma name without its folder, which the mark's data-icon names no drawing by either)
  const low = (x) => String(x).toLowerCase();
  const keyedAway = (sid, Lm) => {
    if (!(into || {})[sid] || !Lm) return false;
    // (the prop the layer names at the instance's props, swappedBy, as placedAs reads it; else the one that swaps it)
    const sw = (y) => !!y && y.type === 'instance' && (y.swaps || []).includes(sid), by = (atProps(m, e.with)[sid] || {}).swappedBy;
    const q = (by && sw((m.props || {})[by]) ? m.props[by] : null) || Object.values(m.props || {}).find(sw), w = q && Object.entries(e.with || {}).find(([k]) => low(bareProp(k)) === low(q.figma));
    if (!!w && low(Lm.component) !== low(w[1])) return true;
    // (and one that is a component, not a drawing alone, in place of the placed one's own: its markup draws no component
    // from the value (givenOf passes it only as the holder's own instance, placedItem, which an instance placed inside
    // another never is), so it is drawn in that part's place, as one placedAs left unresolved was. 2026-12-20: a tag's
    // popover item's slot, swapped to a definition item by key, drawn as the empty slot)
    // (never for the holder's own instance, no instance above it, where the swap takes content (swapOf's `swapped`):
    // placedItem passes that component as the content already, so drawn here too it would be drawn twice, or replace it)
    const top = !(function up(p) { return !!p && !!a[p] && (a[p].kind === 'instance' || up(a[p].parent)); })(e.parent);
    const pk = Object.keys(m.props || {}).find((k) => m.props[k] === q), x = top && propsOf(m, library, lang, settings).find((y) => y.key === pk);
    if (x && x.type === 'node' && x.swapped) return false;
    const own = atProps(m, e.with)[sid], ownM = own && own.kind === 'instance' && mainOf(own.component, own.key);
    return !isDrawing(Lm) && ownM !== Lm;
  };
  // (a part of the component's own, not one inside a nested instance, which that instance's entry carries, nor its slot's
  // sample, which it draws itself as the slot's fallback, or which what this one puts there replaces)
  const own = (mk) => { for (let up = (M[mk] || {}).parent; up && up !== 'root'; up = (M[up] || {}).parent) if (['instance', 'slot'].includes((M[up] || {}).kind)) return false; const id = back[mk] || mk; return mk !== 'root' && !!(m.anatomy[id] || (m.variants || []).some((v) => (v.add || {})[id])); };
  // (a numbered copy by its own name, as its holder looks it up: each copy set apart)
  const segOf = (mk) => partSeg(m, back[mk] || mk);
  const same = (x, y) => JSON.stringify(x ?? null) === JSON.stringify(y ?? null);
  const out = {}, put = (mk, entry) => { if (Object.keys(entry).length) out[segOf(mk)] = { ...out[segOf(mk)], ...entry }; };
  for (const [rel, mk] of Object.entries(match)) {
    if (!own(mk)) continue;
    const L = inner[rel], X = M[mk], at = `${hid}/${rel}`, entry = {};
    const Lm = L.kind === 'instance' && mainOf(L.component, L.key), Xm = X.kind === 'instance' && mainOf(X.component, X.key);
    if (Lm) {
      const nested = insideOf(a, at, mainOf, { whole, seen, added, redrawn, library, lang, settings, sheet: false, opened, modesTaken, gaps, unsaid, refuse });
      // (another of the library's drawn in its place: given its props, and the modes the design sets on it, as placed gives a part's)
      const away = Lm === Xm && keyedAway(back[mk] || mk, Lm);
      if (Lm !== Xm || away) Object.assign(entry, { render: Lm, props: givenOf(Lm, L.with, library, lang, settings, { keys: L.withKeys, refuse: unkeyed }), ...(L.modes && Object.keys(L.modes).length && { host: MODES.attributesOf(L.modes) }) });
      else {
        const w = Object.fromEntries(Object.entries(L.with || {}).filter(([k, v]) => !same(v, (X.with || {})[k])));
        const props = givenOf(Lm, w, library, lang, settings, { keys: L.withKeys, refuse: unkeyed });
        if (Object.keys(props).length) entry.props = props;
      }
      // (a drawing the placed component's prop swaps by name (swapOf) is drawn as a mark, which has no part to set anything
      // on: what the design sets inside it that the mark says (markSays) is said on the mark; what the mark cannot say, the
      // drawing itself is drawn in the mark's place to carry, on the parts it draws)
      const isMark = Object.keys(nested).length && Lm === Xm && !away && isDrawing(Lm) && Object.values(m.props || {}).some((q) => q.type === 'instance' && (q.swaps || []).includes(back[mk] || mk));
      const onMark = isMark && markSays(Lm, boxOf(L, X, M, e), nested, Object.keys(a).filter((k) => k.startsWith(`${at}/`)).map((k) => a[k]));
      if (onMark) { if (Object.keys(onMark).length) entry.attrs = { ...entry.attrs, ...onMark }; }
      else if (Object.keys(nested).length) Object.assign(entry, { parts: nested, ...(isMark && { render: Lm }) });
    }
    // (another library's component swapped in where no prop swaps it, whose layers the design records: drawn open in that
    // part's place, as this component draws one of its own; which ones, layers.mjs openForeign says: `opened`)
    else if (L.kind === 'instance' && opened.has(at)) {
      entry.render = { node: addedOf(a, at, mainOf, { library, lang, settings, refuse: unkeyed }) };
      // (its layers read by their own hooks under the part's, as a layer added inside the instance is: toParity's `added`)
      for (const k of Object.keys(a)) if (k.startsWith(`${at}/`)) { seen.add(k); if (added) added.add(k); }
    }
    // (another library's one the placed component draws open, given other props here and its layers recorded: drawn open
    // in that part's place as the design draws it, its props said for the reading, as one it swaps in is; a glyph alone,
    // its data-icon, is no override of a part drawn open, which is read by its data-with: a split button's chevron in
    // an icon button's own icon)
    else if (L.kind === 'instance' && X.kind === 'instance' && !Lm && !Xm && L.component && L.component === X.component && !same(L.with, X.with) && foreignOpened(m, library).has(back[mk] || mk) && Object.keys(a).some((k) => k.startsWith(`${at}/`))) {
      entry.render = { node: addedOf(a, at, mainOf, { library, lang, settings, refuse: unkeyed }) };
      // (its layers read under it by the hooks it is drawn with, over the placed component's own parts there: `redrawn`)
      for (const k of Object.keys(a)) if (k.startsWith(`${at}/`)) { seen.add(k); if (added) added.add(k); if (redrawn) redrawn.add(k); }
    } else if (L.kind === 'instance' && X.kind === 'instance' && !Xm && L.component && L.component !== X.component) entry.attrs = { 'data-icon': L.component, ...swappedLook(L, inner, rel, e) };
    // (one the library does not hold, in place of one it does: marked where it goes, as this component marks its own)
    else if (L.kind === 'instance' && Xm && L.component) entry.render = { icon: L.component, attrs: swappedLook(L, inner, rel, e) };
    else if (L.kind === 'text' && X.kind === 'text' && typeof L.content === 'string' && !/^\{.*\}$/.test(L.content) && L.content !== X.content) entry.content = L.content;
    // (a mark the library does not hold, the placed one's own, given another glyph by the prop it names its glyph by: a
    // picker's chevron drawn as a clear icon where a value is held, as that mark's markup takes the glyph, swapKeysOf)
    else if (L.kind === 'instance' && X.kind === 'instance' && !Lm && !Xm && L.component && L.component === X.component) {
      // (the one prop that differs; two that do, neither taken: no-guess row 81)
      const ks = [...swapKeysOf(m, back[mk] || mk)].filter((q) => typeof (L.with || {})[q] === 'string' && L.with[q] !== (X.with || {})[q]);
      if (ks.length === 1) entry.attrs = { 'data-icon': L.with[ks[0]] };
      else if (ks.length > 1 && gaps && unsaid) { const why = `${partName(`${hid}/${back[mk] || mk}`)}: given ${ks.join(' and ')}, each naming another glyph, and nothing says which it draws: none drawn, frontend-build's to say`; if (!gaps.includes(why)) { gaps.push(why); unsaid.push({ at: `${hid}/${back[mk] || mk}`, kind: 'ambiguous', why }); } }
    }
    // its look, where no sheet reaches it (inside a component placed in the placed one, `sheet` false: to-code writes an
    // override one placed component deep): what the design draws there that the placed component's part does not
    if (!sheet && L.kind !== 'instance' && L.kind === X.kind) {
      // (its parent; the instance itself lays its insides out as its component's root does where it states no layout of
      // its own, derive's OWN leaving out one equal to it, as to-code places them: never a row taken from the absence)
      const up = (k) => inner[k.includes('/') ? k.slice(0, k.lastIndexOf('/')) : ''] || { ...e, layout: e.layout || (M.root || {}).layout };
      // (a vector the placed component's markup draws as an SVG of its paths: its fill and stroke the path's, vectorSvgOf)
      const vector = vectorSvgOf(m, back[mk] || mk, settings);
      const css = (y, par, words = y.kind === 'text' ? y.content : null) => new Map(declarations(y, { vector, holds: y.kind === 'container', row: !par.layout || par.layout.direction !== 'column', grid: !!(par.layout && par.layout.direction === 'grid'), words }, namesFor(settings)).decls.map(([k, v]) => [k, v]));
      // (the placed part as its own sheet writes it: words bound to its property are that property's default there, never
      // the words this instance passes, so white space the passed words keep and the default does not is this one's to say:
      // to-code wordsOf, css.mjs kept)
      const raw = X.kind === 'text' && [m.anatomy || {}, ...(m.variants || []).map((v) => v.add || {})].map((A) => A[back[mk] || mk]).find(Boolean);
      const bound = raw && raw.kind === 'text' && typeof raw.content === 'string' && /^\{.+\}$/.test(raw.content);
      const mine = css(L, up(rel)), theirs = bound ? css({ ...X, content: raw.content }, M[X.parent] || M.root || {}, sheetWords(m, raw)) : css(X, M[X.parent] || M.root || {});
      const placing = /^(position|inset|top|right|bottom|left|order|z-index|translate)/;
      // (and a paint the placed part draws that the design takes away, unset)
      const gone = [...theirs.keys()].filter((k) => !mine.has(k) && /^(background|border|box-shadow|outline)/.test(k) && !/radius/.test(k)).map((k) => `${k}: unset`);
      const style = [...[...mine].filter(([k, v]) => theirs.get(k) !== v && !placing.test(k)).map(([k, v]) => `${k}: ${v}`), ...gone].join('; ');
      if (style) entry.attrs = { ...entry.attrs, style };
    }
    // its variable modes, where the design sets others than the placed component's part has there (a checkbox's row
    // the group puts in another mode): each as the attribute the token build writes it as, over the part's own; one
    // drawn in its place takes them from `host` or its mark's look, above (derive leaves out modes the part's own)
    if (!entry.render && L.modes && Object.keys(L.modes).length && !MODES.sameModes(L.modes, X.modes)) entry.attrs = { ...entry.attrs, ...MODES.attributesOf(L.modes) };
    // (one the design takes them away from, where the placed component's part has its own: no attribute takes a mode
    // off, so the part keeps the component's; said, for the design or frontend-build to settle)
    else if (gaps && modesTaken.has(at) && X.modes && Object.keys(X.modes).length) { const g = `${partName(at)}: the design takes away the variable modes ${m.component}'s part has there, which no attribute can: frontend-build's to undo, or the design's to keep`; if (!gaps.includes(g)) gaps.push(g); }
    if (Object.keys(entry).length) seen.add(at);
    put(mk, entry);
  }
  // the name of a layer the holder swaps in by one of the placed component's instance props (a button's Add, its Swap
  // icon given Chevron--left, which the holder's design calls Chevron--left): the holder's design's, on the part the prop
  // swaps, so a reading names it from the code. Found by stated keys only: the prop's own swap target, and the one layer
  // under that target's parent whose component is the value the holder gives the prop; none or several, nothing said
  for (const q of Object.values(m.props || {})) {
    const low = (x) => String(x).toLowerCase(), v = q.type === 'instance' && Object.entries(e.with || {}).find(([k]) => low(bareProp(k)) === low(q.figma));
    if (!v || typeof v[1] !== 'string') continue;
    for (const t of q.swaps || []) {
      const mk = Object.keys(M).find((k) => (back[k] || k) === t), X = mk && M[mk];
      // (the part as the placed component draws it unswapped: M is expanded at the holder's props, the swap applied)
      // (as its base has it, else as every variant that adds it does, alike: two variants adding it otherwise say no one part)
      const adds = (m.variants || []).map((x) => (x.add || {})[t]).filter(Boolean), was = (m.anatomy || {})[t] || (adds.every((x) => x.component === adds[0].component && (x.name ?? null) === (adds[0].name ?? null)) ? adds[0] : null);
      if (!X || !was || X.kind !== 'instance' || was.component === v[1] || !own(mk)) continue;
      const up = Object.keys(match).find((r) => match[r] === (X.parent || 'root')) ?? (!X.parent || X.parent === 'root' ? '' : null);
      if (up == null) continue;
      const here = Object.keys(inner).filter((r) => (inner[r].parent || '') === (up ? `${hid}/${up}` : hid) && inner[r].kind === 'instance' && inner[r].component === v[1]);
      // (and one placedMatch pairs with no other part)
      if (here.length !== 1 || (here[0] in match && match[here[0]] !== mk)) continue;
      const name = inner[here[0]].name ?? partName(`${hid}/${here[0]}`);
      if (name === (was.name ?? partName(t))) continue;
      seen.add(`${hid}/${here[0]}`);
      put(mk, { attrs: { ...((out[segOf(mk)] || {}).attrs || {}), 'data-figma-name': name } });
    }
  }
  // a layer the placed component has no part for, under one of its own parts (a state layer over a handle, a headline
  // an app bar shows): drawn into that part at its place, with the look the design gives it (no sheet names it)
  for (const rel of Object.keys(inner)) {
    if (match[rel]) continue;
    // (one directly under the instance goes into its root, the entry named '')
    const up = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : 'root', mk = up === 'root' ? 'root' : match[up];
    if (!mk || (mk !== 'root' && !own(mk)) || ['instance', 'slot'].includes((M[mk] || {}).kind)) continue;
    const node = addedOf(a, `${hid}/${rel}`, mainOf, { library, lang, settings, refuse: unkeyed });
    if (!node) continue;
    for (const k of Object.keys(a)) if (k === `${hid}/${rel}` || k.startsWith(`${hid}/${rel}/`)) { seen.add(k); if (added) added.add(k); }
    const key = mk === 'root' ? '' : segOf(mk), was = out[key] || {};
    out[key] = { ...was, add: [...(was.add || []), { at: inner[rel].order ?? 0, node }] };
  }
  if (whole.has(hid)) {
    // (not a part a prop of it shows that the instance says is shown: hidden, a reading takes that prop to be off,
    // where the design says it is on; the design's own contradiction, left drawn)
    const drawn = new Set(Object.values(match)), shown = new Set(Object.values(m.props || {}).filter((q) => q.type === 'boolean' && q.shows).flatMap((q) => q.shows));
    for (const mk of Object.keys(M)) if (own(mk) && !shown.has(back[mk] || mk) && !drawn.has(mk) && (!M[mk].parent || M[mk].parent === 'root' || drawn.has(M[mk].parent))) put(mk, { hidden: true });
  }
  return out;
}

/* The box a placed part `L` (its placed component's own part `X`, in that one's anatomy `M`, placed as the instance `e`)
   is drawn at, each way: its own size, the placed component's where it states none, or where it fills its parent, the
   parent's between its padding (the root's, the instance's size); null a way none says. */
function boxOf(L, X, M, e) {
  const up = (X && X.parent) || 'root', P = M[up] || {}, pad = (P.layout && P.layout.padding) || {}, out = {};
  for (const [f, a, b] of [['width', 'start', 'end'], ['height', 'top', 'bottom']]) {
    const was = L[f] === undefined ? (X || {})[f] : L[f], room = up === 'root' && typeof (e || {})[f] === 'number' ? e[f] : P[f];
    // (a padding stated as a token, not a number, leaves the box unknown)
    const inset = [pad[a], pad[b]].every((x) => x === undefined || typeof x === 'number') ? (pad[a] || 0) + (pad[b] || 0) : NaN;
    const at = typeof was === 'number' ? was : was === 'fill' && typeof room === 'number' ? room - inset : null;
    out[f] = Number.isFinite(at) ? at : null;
  }
  return out;
}

/* What the design sets inside a drawing drawn as a mark (`Lm`, drawn at `box`, boxOf), as insideOf's `nested` says it by the
   drawing's part names, said on the mark instead, the one element it draws: the fill of its one graphic as the mark's
   colour (a token, or currentColor, the colour around it: CSS Color 4, currentcolor on `color` is the inherited value),
   a mode the design's layers under the instance set, as the mark's, with the layer it is set on (data-modes-in), and a size of a box or of the graphic that is only the drawing's own at
   the mark's box (the mark draws the whole drawing at that box, as an SVG's viewBox scales its content: a 16 icon
   placed at 12 draws each layer at 12/16). Attributes for the mark ({ } where nothing is left to say); null where
   anything else is set inside it, left to insideOf's parts and named as a gap. `layers` the design's layers under the
   instance, whose modes are the ones a mode attribute may name. Tested by test-to-markup.mjs. */
function markSays(Lm, box, nested, layers) {
  const A = Lm.anatomy || {}, R = A.root || {}, graphics = Object.keys(A).filter((k) => A[k] && A[k].kind === 'graphic');
  if (graphics.length !== 1) return null;
  const byPart = Object.fromEntries(Object.keys(A).filter((k) => k !== 'root').map((k) => [partSeg(Lm, k), k]));
  const modeAttrs = Object.assign({}, ...layers.map((y) => MODES.attributesOf(y && y.modes)));
  const px = (v) => { const n = /^(-?[\d.]+)(rem|px)$/.exec(String(v).trim()); return n ? +n[1] * (n[2] === 'rem' ? 16 : 1) : null; };
  const out = {}, sized = new Map(), inside = [];
  for (const [seg, x] of Object.entries(nested)) {
    const id = byPart[seg], own = id && A[id];
    if (!own || Object.keys(x).join() !== 'attrs') return null;
    for (const [k, v] of Object.entries(x.attrs)) {
      if (k === 'style') continue;
      if (id !== graphics[0] || modeAttrs[k] !== v) return null;
      out[k] = v; inside.push([k.replace(/^data-/, ''), id]);
    }
    for (const d of String(x.attrs.style || '').split(';').map((s) => s.trim()).filter(Boolean)) {
      const [p, ...rest] = d.split(':'), v = rest.join(':').trim(), prop = p.trim();
      const axis = { 'inline-size': ['width'], 'block-size': ['height'] }[prop];
      if (axis) {
        const [f] = axis, at = typeof box[f] === 'number' && typeof R[f] === 'number' && R[f] && typeof own[f] === 'number' ? own[f] * box[f] / R[f] : null;
        if (at == null || px(v) == null || Math.abs(px(v) - at) > 0.01) return null;
        sized.set(id, [...(sized.get(id) || []), f]);
      } else if (prop === 'background' && id === graphics[0] && /^(var\(--[^)]+\)|currentcolor)$/i.test(v)) out.style = `color: ${v}`;
      else return null;
    }
  }
  // (the mark scales both ways: a part sized one way only, its other a size the box rescales, is set otherwise than it draws)
  for (const [id, fs] of sized) for (const f of ['width', 'height']) if (!fs.includes(f) && typeof A[id][f] === 'number' && typeof box[f] === 'number' && typeof R[f] === 'number' && box[f] !== R[f]) return null;
  // (a mode said on the mark is the graphic's, not the mark's own: each key's layer, its path in the drawing, said beside
  // them (data-modes-in, URL search parameters key=path), so from-code's modesInside puts it back there)
  if (inside.length) out['data-modes-in'] = new URLSearchParams(inside).toString();
  return out;
}

/* What a component the library does not hold, swapped in where no prop swaps it, draws of its own that its mark does not
   (no sheet names it, no prop passes it): its look as an inline style, as its sheet would say it (its fill the mark's
   colour), and its modes, as this
   component's markup says a mode (modeAttrs). */
function swappedLook(L, inner, rel, host) {
  const par = inner[rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : ''] || host;
  const style = declarations({ ...L, kind: 'container' }, { holds: true, row: !par.layout || par.layout.direction !== 'column', grid: !!(par.layout && par.layout.direction === 'grid'), words: null }, tokenNames).decls
    // (its fill as a mark's: the glyph's colour, which a mark is read by, never a box behind it; and the limits the
    // design gives its size, as the sheet writes them where a variant adds it: an icon tile held to 24 both ways)
    .filter(([k]) => /^(background|border|box-shadow|outline|opacity|min-|max-)/.test(k)).map(([k, v]) => `${/^background(-color)?$/.test(k) ? 'color' : k}: ${v}`).join('; ');
  return { ...(style && { style }), ...MODES.attributesOf(L.modes) };
}

/* A layer added inside a placed instance (insideOf), as a tree to draw: its element, its name, its look as an inline
   style (css.mjs declarations, as its sheet would say it), its words, its own layers; a component of the library's
   its render function at its props, one it does not hold an icon's mark. */
function addedOf(a, id, mainOf, { library, lang, settings, refuse = null }) {
  const e = a[id], held = a[e.parent] || {};
  // (its parent a placed instance: that instance's layout is its main's root's, which the holder's record of it omits)
  const main = held.kind === 'instance' && !held.layout ? mainOf(held.component, held.key) : null;
  const up = main && ((main.anatomy || {}).root || {}).layout ? { ...held, layout: main.anatomy.root.layout } : held;
  const name = camel(id.split('/').pop()).replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`);
  // (and the variable modes the design sets on it, as a part's are said (modeAttrs))
  const attrs = { 'data-part': name, ...(e.name && { 'data-figma-name': e.name }), ...MODES.attributesOf(e.modes) };
  const open = e.kind === 'instance' && !mainOf(e.component, e.key) && Object.keys(a).some((k) => a[k].parent === id);
  // (another library's instance whose layers the design records: drawn open, as openForeign draws one of this
  // component's own, a frame of its layers, its component, key and props said for the reading, foreignAsInstance)
  if (open) Object.assign(attrs, { 'data-component': e.component, ...(typeof e.key === 'string' && { 'data-key': e.key }), ...(e.with && Object.keys(e.with).length && { 'data-with': JSON.stringify(e.with) }) });
  // (its box, for a share of it a scaled layer in it is placed by: css.mjs)
  const box = { width: up.width, height: up.height, border: borderBox(up) };
  // (a layer of its own out of the flow makes it the box that layer is placed in, as the sheet's css.mjs `anchors` does)
  const anchors = Object.keys(a).some((k) => a[k].parent === id && (a[k].position === 'absolute' || !!a[k].absolute));
  const { decls } = declarations(open ? { ...e, kind: 'container' } : e, { holds: open || e.kind === 'container', row: !up.layout || up.layout.direction !== 'column', grid: !!(up.layout && up.layout.direction === 'grid'), box, anchors, words: e.kind === 'text' ? e.content : null }, namesFor(settings));
  const style = decls.map(([k, v]) => `${k}: ${v}`).join('; ');
  if (e.kind === 'instance' && !open) {
    const m = mainOf(e.component, e.key);
    // (a placed component keeps its own place, as the sheet writes a placed instance's (css.mjs declarations))
    return m ? { render: m, props: givenOf(m, e.with, library, lang, settings, { keys: e.withKeys, refuse }), attrs: { ...attrs, ...(style && { style }) } } : { tag: 'span', attrs: { ...attrs, 'data-icon': e.component } };
  }
  const kids = Object.keys(a).filter((k) => a[k].parent === id).sort((x, y) => (a[x].order ?? 0) - (a[y].order ?? 0)).map((k) => addedOf(a, k, mainOf, { library, lang, settings, refuse })).filter(Boolean);
  return { tag: e.kind === 'container' || open ? 'div' : 'span', attrs: { ...attrs, ...(style && { style }), ...(e.kind === 'graphic' && { 'aria-hidden': 'true' }) }, text: e.kind === 'text' && typeof e.content === 'string' && !/^\{.*\}$/.test(e.content) ? e.content : undefined, kids };
}

/* A main that is a drawing alone (no props, no words, nothing placed: an empty state's ghost, a slot's placeholder): a
   swap of it is drawn by name, as an icon's mark (swapOf), so its own layout and clipping are its drawing's, as a
   component the library does not hold (eval.mjs gapOf). */
export { isDrawing };

/* A swap: among icons (a component the library does not hold), the icon's name; of a part inside a placed component,
   that component's own prop, passed to it; among the library's components, what is placed. */
/* A swap's component is told by its key alone (derive's withKeys, the walk's `swaps`, snapshot 0.135.0): a prop's value is
   the component's name without the page it sits under ("search" for Icons/search), which two components may share, so
   it is never matched by name. `keyOfSwap`, the key a layer of an instance records for its prop `fig` (a variant's own
   over the base's), else undefined; `heldByKey`, the library's component of that key; UNKEYED, why one with no key is
   refused. */
export const keyOfSwap = (keys, fig) => (keys && typeof keys === 'object' && typeof keys[bareProp(fig)] === 'string' ? keys[bareProp(fig)] : undefined);
// (why one has none: the walk recorded the swap with no published key, a local component (derive's withKeys null), or
// recorded no key at all, a walk before 0.135.0)
export const unkeyedWhy = (keys, fig) => (keys && typeof keys === 'object' && keys[bareProp(fig)] === null ? LOCAL : UNKEYED);
// (the keys a part has at a variant: its own where the variant states them, a whole object or null, else the base's;
// never one prop's taken from the base where the variant states its own)
export const keysStated = (set, add, id, base) => (set && `${id}.withKeys` in set ? set[`${id}.withKeys`] : add && 'withKeys' in add ? add.withKeys : add ? undefined : base);
export const heldByKey = (library, key) => (key ? Object.values(library || {}).find((m) => m && m.figma && m.figma.key === key) || null : null);
export const LOCAL = "recorded as a local component, with no published key to tell it by: frontend-build's to say";
export const UNKEYED = "recorded by its name alone, which names no one component (a walk records a swap's key from snapshot 0.135.0): retake the library at 0.135.0";
/* The components of the library's (none a drawing alone) that some holder in `library` swaps into `c`'s instance swap
   `p`: by the key of what the holder gives the prop on its instance of `c` (on the part, a variant that adds it or sets
   its props), where the holder draws an instance of that key beside the swapped layer. A value given with no key matches
   nothing and is listed on the result (`unkeyed`, each `<holder>: <value>`), never matched by its name. Tested by
   test-to-markup.mjs. */
const SWAPPED_IN = new WeakMap();
export function swappedIn(library, c, p) {
  if (!library || !c || !p || !p.figma) return Object.assign([], { unkeyed: [] });
  const memo = SWAPPED_IN.get(library) || new Map(); SWAPPED_IN.set(library, memo);
  const k = `${c.component}\u0000${p.figma}`;
  if (memo.has(k)) return memo.get(k);
  const out = new Set(), unkeyed = new Set(), dirs = (p.swaps || []).map((sp) => (sp.includes('/') ? sp.slice(0, sp.lastIndexOf('/')) : ''));
  for (const h of Object.values(library)) {
    if (!h || h.component === c.component) continue;
    const all = { ...(h.anatomy || {}), ...Object.assign({}, ...(h.variants || []).map((v) => v.add || {})) };
    for (const [hid, he] of Object.entries(all)) {
      if (!he || he.kind !== 'instance' || !isSelf(placedOf(library, he), c)) continue;
      // (each value with the keys stated beside it: the base's, a variant's whole props or one of them over the keys it
      // states, else the base's, or the props of a variant that adds the part with the keys it adds; keysStated)
      const pair = (v, keys) => (typeof v === 'string' ? [[v, keyOfSwap(keys, p.figma), keys]] : []);
      const given = [...pair((he.with || {})[p.figma], he.withKeys), ...(h.variants || []).flatMap((v) => { const s = v.set || {}, a = (v.add || {})[hid]; const ks = keysStated(s, null, hid, he.withKeys); return [...pair((s[`${hid}.with`] || {})[p.figma], ks), ...pair(s[`${hid}.with.${p.figma}`], `${hid}.withKeys.${p.figma}` in s ? { [p.figma]: s[`${hid}.withKeys.${p.figma}`] } : ks), ...(a ? pair((a.with || {})[p.figma], keysStated(null, a, hid)) : [])]; })];
      for (const [v, key, keys] of given) if (!key) unkeyed.add(`${h.component}: ${v} (${unkeyedWhy(keys, p.figma)})`);
      for (const [, ke] of Object.entries(all)) {
        if (!ke || ke.kind !== 'instance' || !ke.key || !dirs.some((d) => (ke.parent || '') === (d ? `${hid}/${d}` : hid))) continue;
        const m = placedOf(library, ke);
        if (m && !isDrawing(m) && given.some(([, key]) => key && key === ke.key)) out.add(m.component);
      }
    }
  }
  const list = Object.assign([...out], { unkeyed: [...unkeyed] });
  memo.set(k, list);
  return list;
}
function swapOf(c, p, library, lang, key) {
  // (the layer it drives where the layer says so, its default the component drawn there: an Icon (selected) on its own layer)
  const id = (p.swaps || []).find((x) => (at(c, x) || {}).swappedBy === key) || (p.swaps || [])[0];
  // (one drawn open as the swap's fallback, layers.mjs openForeign, is the instance it is to the prop)
  const e = id && ((x) => (x && x.fallback ? { ...x, kind: 'instance' } : x))(at(c, id));
  for (let up = id && id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : null; up; up = up.includes('/') ? up.slice(0, up.lastIndexOf('/')) : null) {
    const holder = at(c, up);
    if (!holder || holder.kind !== 'instance' || !placedOf(library, holder)) continue;
    const placed = placedOf(library, holder), rel = id.slice(up.length + 1);
    // the placed component's own swap: by the part it swaps, else by its name, as Figma surfaces a nested instance's
    // property under the name it has there
    const [to, q] = Object.entries(placed.props || {}).find(([, x]) => (x.swaps || []).includes(rel)) || Object.entries(placed.props || {}).find(([, x]) => x.type === 'instance' && x.figma && x.figma === p.figma) || [];
    if (!to) break;
    const theirs = propsOf(placed, library, lang).find((x) => x.key === to);
    const given = (holder.with || {})[q.figma];
    return { type: theirs ? theirs.type : 'node', default: given ?? (theirs && theirs.default) ?? '', pass: { part: up, to: theirs ? theirs.name : to } };
  }
  // a swap of a drawing the code takes by name, as an icon is: one no main in the library draws, or one whose main is a
  // drawing alone (isDrawing), where a component is the caller's to place; but one a holder in the library fills with a
  // component of the library's (a select's options slot, a placeholder by default, holding a calendar: swappedIn) is
  // content the caller passes, drawn as the slot it is
  // (`placed`: drawn at its placeholder where nothing is passed, as a component's swap is drawn at its instance: the
  // story says so, and a reading takes it back as the design's swap, not as a slot)
  // (a holder's value with no key beside it says nothing either way: the swap is drawn as the icon it is otherwise, and
  // `unkeyed` names each such value, unsaidOf's to say)
  // (the project's own icon, drawn through its icon component (ownIconOf): its default the set's name, which names its
  // file as the values holders give it do, where the two are one; else the component's name, as another library's; one
  // drawn in place (`inline`) keeps the component's name, the glyph a holder names by it)
  if (e && e.kind === 'instance' && (!placedOf(library, e) || isDrawing(placedOf(library, e)))) {
    const sw = swappedIn(library, c, p);
    if (sw.length) return { type: 'node', swapped: true, placed: { parts: (p.swaps || []).filter((x) => (at(c, x) || {}).kind === 'instance'), component: e.component } };
    const own = ownIconOf(c, id, library), set = own && own.at && own.at[0].set, drawn = !!set && !!own.call.snippet && set === own.at[0].stem;
    return { type: 'icon', default: drawn ? set : e.component || '', ...(drawn && { own: id }), ...(sw.unkeyed.length && { unkeyed: sw.unkeyed }) };
  }
  // a component of the library's, swapped: content the caller passes, the design's own instance where it passes none
  // (`placed`: each part it swaps drawn so, and the first's component, which a reading of the code takes as its default)
  if (e && e.kind === 'instance' && placedOf(library, e)) {
    const parts = (p.swaps || []).filter((x) => { const y = at(c, x); return y && y.kind === 'instance' && placedOf(library, y); });
    return { type: 'node', placed: { parts, component: e.component } };
  }
  return { type: 'node' };
}
// a slot prop's part: the slot whose content names it, else the slot part of its name, which a boolean that shows it
// may lead (Show extra content / Extra content slot), base or added by a variant; never a placed component's own slot
function slotPartOf(c, key) {
  const all = { ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) };
  const placedIn = (id) => { for (let e = all[id]; e && e.parent; e = all[e.parent]) if ((all[e.parent] || {}).kind === 'instance') return true; return false; };
  const slots = Object.entries(all).filter(([id, e]) => e.kind === 'slot' && !placedIn(id));
  const last = (id) => camel(id.split('/').pop());
  // (the slot the prop is bound to, `{key}`, else the one derive named it from (derive keys a slot prop by its layer's
  // name); a name that only ends like the key, or two of either, is no binding: none, no-guess row 81)
  // (several bound to it, a variant drawing it elsewhere, each is the prop's: the first in the contract's order stands for them)
  const bound = slots.filter(([, e]) => e.content === `{${key}}`), named = slots.filter(([id]) => last(id) === key);
  return bound.length ? bound[0][0] : named.length === 1 ? named[0][0] : null;
}
// whether the design holds anything in any of these slot parts, at any combination (its sample)
function sampled(c, slots) {
  const all = { ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) };
  return Object.values(all).some((e) => e && slots.includes(e.parent));
}
// every part that shows a slot prop: its own, and another a variant draws in its place (a dialog's content moved to
// the root when immersive: the variant takes the slot's own part away and adds one whose content names it), never a
// placed component's own slot, nor a second one drawn beside the first (the content would show twice)
function slotParts(c, key) {
  const own = slotPartOf(c, key);
  if (!own) return [];
  const all = { ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) };
  const placedIn = (id) => { for (let e = all[id]; e && e.parent; e = all[e.parent]) if ((all[e.parent] || {}).kind === 'instance') return true; return false; };
  const moved = (c.variants || []).flatMap((v) => ((v.remove || []).includes(own) ? Object.entries(v.add || {}) : []))
    .filter(([id, e]) => id !== own && e && e.kind === 'slot' && e.content === `{${key}}` && !placedIn(id)).map(([id]) => id);
  return [...new Set([own, ...moved])];
}


/* A box's children in the one order every variant draws them: to-code's markupOrder, the pass its CSS order is written
   by where no one order keeps every variant's (an icon added before a label, the label's order set after it). */
export { partsOf };

const inOrder = (c, list) => markupOrder(c, list).order;

/* The placed instance a part sits straight in (no nearer instance between them), where some variant detaches it (sets
   its kind to a frame, a field's menu at read-only); else null. Where it is detached, the part is this component's own,
   named as the sheet names it there (to-code's chain: as the placed component names its own parts). */
// (at the combination of a variant that detaches it, as expand draws it there: a narrower variant may set it back)
const detaches = (c, id) => (c.variants || []).some((v) => !pointerWords(c, v.when) && (v.set || {})[`${id}.kind`] && v.set[`${id}.kind`] !== 'instance' && ((expand(c, { ...variantDefaults(c), ...(v.when || {}) })[id] || {}).kind || 'instance') !== 'instance');
/* The root condition under which every detaching instance a layer sits in is a frame, as the sheet says a prop's value
   (to-code's condition): each variant that detaches one, but where a later one places it again. A layer read by its own
   hook only there; where the instance is placed it is the placed component's, which only its own mapping reads. */
// the kind a variant gives a part: the one it sets, else the one it adds the part again with (an add replaces the part
// whole, as expand applies it, so a narrower re-add of the instance places the component there again)
const kindIn = (v, id) => (v.set || {})[`${id}.kind`] ?? ((v.add || {})[id] || {}).kind;
/* Whether a frame is a drawing: some variant draws it as a shape (a graphic), and it and every layer inside it are a frame
   or a shape in every variant, never words, a placed component or a slot: a field's divider, a frame holding a line
   that becomes the line at read-only. The markup says it as it says a graphic (aria-hidden), so a reading takes the
   shape from the page (from-code drawnShape) where it holds no layer; never the root, and only where every combination
   drawing it as a frame holds a layer there or lays out. Tested by test-to-markup.mjs. */
export function redrawnAsShape(c, id) {
  const vs = c.variants || [], inside = (k) => k === id || k.startsWith(`${id}/`);
  const kinds = [...Object.entries(c.anatomy || {}).filter(([k]) => inside(k)).map(([, e]) => e && e.kind),
    ...vs.flatMap((v) => [...Object.entries(v.add || {}).filter(([k]) => inside(k)).map(([, e]) => e && e.kind), ...Object.entries(v.set || {}).filter(([k]) => /\.kind$/.test(k) && inside(k.slice(0, -'.kind'.length))).map(([, x]) => x)])];
  if (id === 'root' || !vs.some((v) => kindIn(v, id) === 'graphic') || !kinds.every((k) => k === 'container' || k === 'graphic')) return false;
  // (and at every combination drawing it as a frame, it holds a layer or lays out: an empty frame with no layout is the
  // markup's to say, a div, never a drawing, so it is read as one; past 4096 combinations, not said)
  const all = combinations(c);
  if (all.length > 4096) return false;
  const dflt = variantDefaults(c);
  return all.every((m) => { const M = expand(c, { ...dflt, ...m }), e = M[id]; return !e || e.kind !== 'container' || !!e.layout || Object.values(M).some((x) => x && x.parent === id); });
}
function detachedWhere(c, n, id, { settings, mains, library }) {
  const whenSel = (w) => Object.entries(w || {}).map(([k, v]) => condition(c, n, k, v, settings, mains, library)).join('');
  let out = '';
  for (let up = (at(c, id) || {}).parent; up && up !== 'root'; up = (at(c, up) || {}).parent) {
    if ((at(c, up) || {}).kind !== 'instance' || !detaches(c, up)) continue;
    const kinds = (c.variants || []).filter((v) => !pointerWords(c, v.when) && kindIn(v, up)), byOrder = [...kinds.filter((v) => !v.combination), ...stacked(kinds.filter((v) => v.combination))];
    const first = byOrder.findIndex((v) => kindIn(v, up) !== 'instance');
    out += `:is(${byOrder.filter((v) => kindIn(v, up) !== 'instance').map((v) => whenSel(v.when) || '*').join(', ')})` + byOrder.slice(first + 1).filter((v) => kindIn(v, up) === 'instance').map((v) => `:not(${whenSel(v.when)})`).join('');
  }
  return out;
}
export function detachedHost(c, id) {
  for (let up = (at(c, id) || {}).parent; up && up !== 'root'; up = (at(c, up) || {}).parent) if ((at(c, up) || {}).kind === 'instance') return detaches(c, up) ? up : null;
  return null;
}

/* A part's condition as code, over the props' names in code: null where it is always drawn, 'false' where never. */
function conditionOf(c, part, props, known = { yes: new Set(), no: new Set() }, lang = JS) {
  const byKey = new Map(props.map((x) => [x.key, x]));
  const entry = entryOf(c);
  let unknown = false;
  const term = (when) => {
    const out = [];
    for (const [k, v] of Object.entries(when)) {
      const x = byKey.get(k), p = (c.props || {})[k] || {};
      if (!x) {
        // a prop with no name in code: a field's has-value is its input's, an interaction prop with one value its default
        if (entry && k === entry.flag) { unknown = true; continue; }
        if (v !== p.default) return 'false';
        continue;
      }
      const ref = lang.ref(x.name);
      out.push(typeof v === 'boolean' ? (v ? ref : `!${ref}`) : `${ref} === ${lang.str(v)}`);
    }
    return out.length ? out.join(' && ') : 'true';
  };
  const terms = (list) => list.map(term).filter((x) => x !== 'false');
  const any = (t) => (!t.length ? 'false' : t.includes('true') ? 'true' : t.length === 1 ? t[0] : t.map((x) => `(${x})`).join(' || '));
  // what a box it sits in already says is not said again (`{a && (… {a && …})}` repeats itself, and TypeScript refuses
  // a comparison the outer one has already ruled out)
  let add = part.base ? 'true' : any(terms(part.adds));
  if (known.yes.has(add)) add = 'true';
  // what adds it, said once: a part Show icon adds and Show icon with Loading takes away is drawn at showIcon && !loading
  const one = !part.base && part.adds.length === 1 ? part.adds[0] : {};
  const no = terms(part.removes.map((w) => Object.fromEntries(Object.entries(w).filter(([k, v]) => one[k] !== v)))).filter((x) => !known.no.has(x));
  const gone = any(no);
  const wrap = (x) => (/^!?[\w$]+$/.test(x) ? x : `(${x})`);
  const not = (x) => (/^![\w$]+$/.test(x) ? x.slice(1) : `!${wrap(x)}`);
  let cond = gone === 'false' ? add : gone === 'true' ? 'false' : add === 'true' ? not(gone) : add === 'false' ? 'false' : `${wrap(add)} && ${not(gone)}`;
  // a base part one variant takes away and a later one puts back (a bar's menu gone at sm, back at sm with end): drawn
  // there too, but for a narrower removal stacked on it (gone again at sm, end and loading); and so a part only variants
  // draw, where an add narrower than a removal puts it back (a tag's close button gone at outline and disabled, back at
  // medium with them): only those adds, as the broader ones are what the removal takes away
  // (in the order the variants are applied, to-code's stepOf: a removal after an add is no put-back over it, and one
  // before a put-back takes nothing from it)
  // and one after it as broad as it, or broader, takes it away whole)
  const before = (r, w) => !(stepOf.get(r) > stepOf.get(w)), after = (r, w) => !(stepOf.get(r) < stepOf.get(w)), later = (r, w) => stepOf.get(r) > stepOf.get(w);
  const meets = (r, w) => Object.entries(r).every(([k, v]) => !(k in w) || w[k] === v);
  const narrower = (w) => part.removes.filter((r) => (later(r, w) && meets(r, w)) || (after(r, w) && Object.keys(r).length > Object.keys(w).length && Object.entries(w).every(([k, v]) => r[k] === v)));
  const takenAfter = (w) => part.removes.some((r) => later(r, w) && Object.keys(r).length < Object.keys(w).length && Object.entries(r).every(([k, v]) => w[k] === v));
  const putsBack = (w) => !takenAfter(w) && (part.base || part.removes.some((r) => (stepOf.has(r) && stepOf.has(w) ? before(r, w) && meets(r, w) : Object.keys(r).length < Object.keys(w).length && Object.entries(r).every(([k, v]) => w[k] === v))));
  const backs = part.adds.filter(putsBack).flatMap((w) => { const [t] = terms([w]); if (!t) return []; const rs = terms(narrower(w)); return [rs.length ? `${wrap(t)} && ${not(any(rs))}` : t]; });
  const back = any(backs);
  if (back !== 'false' && cond !== 'true') cond = cond === 'false' || back === 'true' ? back : `${wrap(cond)} || ${wrap(back)}`;
  // a pointer state that puts the part in (partsOf `pointerShown`, base or added) holds it wherever that state's
  // combination is, past any removal the rest make: the sheet hides it where the contract draws none
  const shown = any(terms(part.pointerShown || []));
  if (shown !== 'false' && cond !== 'true') cond = cond === 'false' || shown === 'true' ? shown : `${wrap(cond)} || ${wrap(shown)}`;
  // (a removal it is put back over rules nothing out for its children: they keep their own; one a removed box swept
  // away is among its removes, to-code partsOf)
  return { when: cond === 'true' ? null : cond, unknown, known: { yes: new Set([...known.yes, add]), no: new Set([...known.no, ...(back === 'false' ? no : [])]) } };
}

/* The tree, built once for both frameworks: each element as a tag, its attributes (a literal, or code) and its
   children, printed as JSX or as `h()` calls. */
function build(c, folder, { naming, library = {}, jsx, lang = JS, settings = HOUSE, settingsOf = null }) {
  c = opened(c, library);
  const n = namer(folder, naming);
  const props = propsOf(c, library, lang, settings), ref = lang.ref;
  // (the accessible names its caller gives, callerNamesOf: arguments of their own, required, with no default and no Figma
  // prop; the snippet, which no type makes its caller give them, says them)
  const names = callerNamesOf(c, library);
  for (const x of names) props.push({ key: x.name, p: {}, name: x.name, type: 'string', default: undefined, caller: x });
  const parts = partsOf(c, settings), spoken = pointerWordsOf(c, settings), copied = pointerWithOf(c, settings, heldOf(library || {}));
  const entry = entryOf(c);
  // (an element HTML allows only in a parent the markup never gives it, an option: a div in its ARIA role, boundRoleOf)
  const role = boundRoleOf(controlOf(c)), control = role ? 'div' : controlOf(c);
  const inline = phrasing(c);
  // (what no source states, so nothing is written for it: unsaidOf's, counted by eval)
  const unsaid = unsaidOf(c, library), gaps = [...new Set(unsaid.map((u) => u.why))];
  // (a refusal the drawing meets, said and counted as unsaidOf's are: one list, the file's and eval's)
  const refuse = (at, kind, why) => { if (!gaps.includes(why)) { gaps.push(why); unsaid.push({ at, kind, why }); } };
  const used = new Set(); // the placed components the markup draws, each imported once
  const kids = childrenOf(parts);
  for (const [up, list] of kids) kids.set(up, inOrder(c, list));
  const seg = (id) => partSeg(c, copyOf(c, id) || id);
  // a part's hook: its class (React) or its data-part (a web component)
  // and the design's own name for a layer whose name its id does not give back (Icon on a part called show-icon-icon), so
  // reading the code back names it as the design does
  // (and where a variant renames it, that variant's name there, the later variant first, as modeAttrs says a mode; one
  // a variant takes away, null, is empty there, which names nothing)
  // (and a part variants add under names of their own, a "Rectangle " in one and none in another: each add's; adds and
  // renames taken in the order expand applies them, every variant in its stored order and a combination last, a
  // variant's rename over its own add, so the later one is the name there as in the design)
  // (`copy`: a pointer state's copy of it, to-code's pointerWithOf: the name that state gives it said on that copy, the
  // variants at another value of it never holding there, as foreignAttrs says its props)
  const nameAttr = (id, copy = null) => {
    const nm = ((parts.get(id) || {}).e || {}).name, ck = copy && copy !== 'rest' && copied.get(id).key;
    const atCopy = (v) => (!copy ? v : pointerWords(c, v.when) && !(ck && ck in (v.when || {})) ? null : atCopyOf(ck, copy)(v));
    // (adds count where any add names the part otherwise or any variant renames it: an add after a rename gives back
    // its own name there)
    // (stacked before the copy takes its state key out of a `when`, as foreignAttrs: the design's order, not the copy's)
    const raw = c.variants || [], vs = [...raw.filter((v) => !v.combination), ...stacked(raw.filter((v) => v.combination))].map(atCopy).filter(Boolean);
    const addNamed = vs.some((v) => (v.add && v.add[id] && (v.add[id].name ?? '') !== (nm ?? '')) || (v.set && `${id}.name` in v.set));
    const sets = vs.filter((v) => (v.set && `${id}.name` in v.set) || (addNamed && v.add && v.add[id]));
    const code = byVariant(sets, (v) => lang.str((v.set && `${id}.name` in v.set ? v.set[`${id}.name`] : v.add[id].name) || ''), lang.str(nm || ''));
    return code ? [['data-figma-name', { code }]] : nm ? [['data-figma-name', { lit: nm }]] : [];
  };
  // (a part in an instance a variant detaches: the hook the sheet styles it by there, detachedHost)
  const detachedHook = (id) => {
    if (!detachedHost(c, id)) return null;
    const last = selectorOf(c, n, id, Object.assign((name, key = null) => placedOf(library, { component: name, key }), { library }), library).split(' > ').pop();
    // (a numbered copy's hook is its first's, the sheet counting it among those: partSelector's :nth-child)
    const m = n.element ? /^\[data-part="([^"]+)"\](?::nth-child\([^)]*\))?$/.exec(last) : /^\.([\w-]+)(?::nth-child\([^)]*\))?$/.exec(last);
    if (!m) gaps.push(`${partName(id)}: inside ${partName(detachedHost(c, id))}, which a variant detaches, the sheet reaches it by ${last}, no hook the markup can draw: drawn by its own name, which nothing styles or reads`);
    return m && [n.element ? 'data-part' : 'className', { lit: m[1] }];
  };
  const hook = (id, copy = null) => [detachedHook(id) || (n.element ? ['data-part', { lit: seg(id) }] : ['className', { lit: n.part(seg(id)).slice(1) }]), ...nameAttr(id, copy), ...modeAttrs(id), ...foreignAttrs(id, copy), ...(copy ? [['data-pointer', { lit: copy }]] : [])];
  // another library's instance drawn open (openForeign): the component it is, its key and the props it is given, as the
  // design places it, so a reading gives the instance back (from-code foreignAsInstance); each as the variants change them, in
  // the order expand applies them, a combination last
  // (`copy`: a pointer state's copy of it, to-code's pointerWithOf: the variants at that state said by their other props,
  // those at any other value of it never holding there)
  const foreignAttrs = (id, copy = null) => {
    const e = ((parts.get(id) || {}).e) || {}, ck = copy && copy !== 'rest' && copied.get(id).key;
    const atCopy = (v) => (pointerWords(c, v.when) && !(ck && ck in (v.when || {})) ? null : atCopyOf(ck, copy)(v));
    const vs = c.variants || [], order = [...vs.filter((v) => !v.combination), ...stacked(vs.filter((v) => v.combination))].map(atCopy).filter(Boolean);
    const at = (v, f) => (v.set && `${id}.${f}` in v.set ? { x: v.set[`${id}.${f}`] } : v.add && v.add[id] ? { x: v.add[id][f] } : null);
    if (!e.foreign) return [];
    const attr = (f, name, say) => {
      // (none where every variant gives the base's own: an instance only variants add says it once)
      const sets = order.filter((v) => at(v, f)), code = sets.some((v) => say(at(v, f).x) !== say(e[f])) && byVariant(sets, (v) => lang.str(say(at(v, f).x)), lang.str(say(e[f])));
      return code ? [[name, { code }]] : say(e[f]) ? [[name, { lit: say(e[f]) }]] : [];
    };
    return [...attr('component', 'data-component', (x) => (typeof x === 'string' ? x : '')), ...attr('key', 'data-key', (x) => (typeof x === 'string' ? x : '')), ...attr('with', 'data-with', (w) => (w && typeof w === 'object' && Object.keys(w).length ? JSON.stringify(w) : ''))];
  };
  const named = (key) => props.find((x) => x.key === key);
  // the code that holds at a variant's props (null: never in markup; 'true': always)
  const testOf = (when) => {
    const out = [];
    for (const [k, v] of Object.entries(when)) {
      const x = props.find((y) => y.key === k);
      if (!x) { if (v !== ((c.props || {})[k] || {}).default) return null; continue; }
      out.push(typeof v === 'boolean' ? (v ? ref(x.name) : `!${ref(x.name)}`) : `${ref(x.name)} === ${lang.str(v)}`);
    }
    return out.length ? out.join(' && ') : 'true';
  };
  // a value each variant says in turn over `base`, the later variant first: the code that picks it, null where no variant
  // the markup can test says one
  const byVariant = (sets, valueOf, base) => {
    let code = base, any = false;
    // (a variant that says what stands there already adds nothing: `t ? x : x` is x)
    for (const v of sets) { const t = testOf(v.when), w = valueOf(v); if (!t || w === code) continue; code = t === 'true' ? w : `${t.includes('&&') || t.includes('===') ? `(${t})` : t} ? ${w} : ${any ? `(${code})` : code}`; any = true; }
    return any ? code : null;
  };
  // the project's own icon drawn through its icon component (ownIconOf): the call, its glyph's name `name` where a prop
  // gives it (the caller's), else each variant's set's, and its size each variant's, the later variant first, as
  // foreignAttrs says the props
  // (each variant's value of `f`, the later variant first, as foreignAttrs says the props)
  const ownPick = (own, f) => {
    const vs = own.at.slice(1), byV = new Map(vs.map((x) => [x.v, x])), order = [...vs.filter((x) => !x.v.combination), ...stacked(vs.filter((x) => x.v.combination))].map((x) => x.v);
    const base = f(own.at[0]), code = byVariant(order, (v) => lang.str(f(byV.get(v))), lang.str(base));
    return code ? { code } : { lit: base };
  };
  const ownIconCall = (own, name = null) => {
    return { snippet: own.call.snippet, args: [[own.call.name, name ? { code: name } : ownPick(own, (x) => x.stem)], [own.call.size, ownPick(own, (x) => x.size)]] };
  };
  // the project's own icon drawn in place (ownIconOf, `inline`): its stored SVG, the file each variant's set and Size
  // name, under the mark that says the component, its key (data-key) and its Size (data-with), which a reading takes
  // back as that instance (from-code glyphBox, markWithRead); one tree for both languages, React's attribute names
  // camelCased as JSX spells them, the glyph hidden from assistive tech as a vector's is. Its size is the mark's, the
  // placed layer's box the sheet gives it as every placed instance's: the file's own width and height (its export's,
  // 24 where the design places it at 18, 20, 32 or 40) give way to the whole mark, a block so no line box moves it,
  // over the file's viewBox (its width and height where it states none), so the glyph scales to the box; marked
  // data-own-icon, which a reading takes as one mark drawn whole (from-code ownIconsRead, eval.mjs inPlaceOf)
  const jsxName = (k) => (/^(data|aria)-/.test(k) ? k : k === 'class' ? 'className' : k.replace(/[-:]([a-z])/g, (_, x) => x.toUpperCase()));
  const svgNode = (t, root = true) => {
    const own = new Map(t.attrs.map(([k, v]) => [k, v.lit])), box = !own.has('viewBox') && [own.get('width'), own.get('height')].every((x) => /^\d+(\.\d+)?$/.test(x || '')) ? [['viewBox', { lit: `0 0 ${own.get('width')} ${own.get('height')}` }]] : [];
    const attrs = root ? [...t.attrs.filter(([k]) => k !== 'width' && k !== 'height' && k !== 'display' && k !== 'aria-hidden' && k !== 'data-own-icon'), ...box, ['width', { lit: '100%' }], ['height', { lit: '100%' }], ['display', { lit: 'block' }], ['aria-hidden', { lit: 'true' }], ['data-own-icon', { lit: true }]] : t.attrs;
    return { tag: t.tag, attrs: attrs.map(([k, v]) => [jsx ? jsxName(k) : k, v]), children: t.children.map((x) => svgNode(x, false)) };
  };
  const ownIconInline = (own, I) => {
    const file = ownPick(own, (x) => x.file), files = [...new Set(own.at.map((x) => x.file))];
    const children = file.code ? files.map((f) => ({ when: `(${file.code}) === ${lang.str(f)}`, node: svgNode(I.svg(f)) })) : [svgNode(I.svg(file.lit))];
    const key = own.at.some((x) => x.key) ? ownPick(own, (x) => x.key || '') : null;
    return { key, children };
  };
  // a text's words: its property's, else its own, else, where a variant puts it back with other words (a label's * that
  // reads Optional when not required), those there, the later variant first
  // one text two string props set (a placeholder, and the value a variant shows instead): the one no variant swaps in,
  // and each variant's own where it is drawn (textOf, wordsFrom)
  const boundOf = (id, e, words = []) => {
    const xs = props.filter((y) => y.type === 'string' && !y.input && (y.p.sets || []).includes(id));
    if (!xs.length) return null;
    const swapped = (w) => xs.find((y) => `{${y.key}}` === w);
    const first = xs.find((y) => `{${y.key}}` === e.content) || xs.find((y) => !words.some(([, w]) => swapped(w) === y)) || xs[0];
    // (a literal the text holds where every prop setting it is swapped in by a variant, a date field's "Select a
    // date", is drawn as it stands where none is)
    // (and where a pointer state swaps it in, a label whose prop drives it only at one size's focus: pointerWordsOf, the
    // rest's span drawing the literal and that state's span the prop where it holds)
    const pointerSays = spoken.has(id) ? [...spoken.get(id).at.values()].flat() : [];
    const literal = e.content && !/^\{[^}]*\}$/.test(e.content) && xs.every((y) => [...words, ...pointerSays].some(([, w]) => swapped(w) === y));
    return { swapped, first, literal };
  };
  // which prop a text's words are, as textOf draws them, said on the text (data-words-of, the code prop's name), where
  // another string prop holds the same words by default (a field's value and its suffix, both Label): there the words
  // alone do not say which, and a reading took the design's word for it. None where the words are the text's own, or
  // no prop it draws shares its words. Where it cannot be said (a choice by variant in PHP, words a pointer state
  // changes), a gap: the reading binds those by the design's word
  const tiedGap = (id) => { const g = `${partName(id)}'s words are one of two props of the same words, and the markup cannot say which here: a reading binds them by the design's word`; if (!gaps.includes(g)) gaps.push(g); return []; };
  // (by the words each draws: its default, else its layer's own, else none, so two with no default stated, both drawing
  // no words, are tied too)
  // (none stated is none drawn, never '' taken for it: two such are tied as two of the same words are)
  const drawn = (y) => (typeof y.default === 'string' ? y.default : null);
  const tied = (y) => y.type === 'string' && props.some((z) => z !== y && z.type === 'string' && drawn(z) === drawn(y));
  const wordsFrom = (id, e, words = []) => {
    const bound = boundOf(id, e, words);
    if (!bound) return [];
    const { swapped, first, literal } = bound;
    if (![...(literal ? [] : [first]), ...words.map(([, w]) => swapped(w)).filter(Boolean)].some(tied)) return [];
    let code = literal ? 'null' : lang.str(first.name), nested = false;
    for (const [when, w] of words) { const y = swapped(w), t = (y || !/^\{.*\}$/.test(w)) && testOf(when); if (!t) continue; const say = y ? lang.str(y.name) : 'null'; if (say === code) continue; code = t === 'true' ? say : `${t.includes('&&') || t.includes('===') ? `(${t})` : t} ? ${say} : ${nested ? `(${code})` : code}`; nested = true; }
    if (code === 'null') return [];
    return nested ? (lang.php ? tiedGap(id) : [['data-words-of', { code }]]) : [['data-words-of', { lit: first.name }]];
  };
  const textOf = (id, e, words = []) => {
    // words a pointer state draws (a field's "Search" at focus) where the markup cannot hold them beside the rest's
    // (pointerWordsOf: a placed component's text, an input, a state with no pseudo-class): a gap, never a silent drop
    // (and words that change at a hover or a focus change what the control is called there: said, for frontend-build)
    if (spoken.has(id)) { const at = [...spoken.get(id).at.keys()].filter((v) => /hover|focus/.test(pseudoClasses(settings)[v] || '')); const g = `${partName(id)}'s words change at ${at.join(' and ')}, and its accessible name with them: frontend-build's to judge`; if (at.length && !gaps.includes(g)) gaps.push(g); }
    if ((parts.get(id) || {}).pointerWords && !spoken.has(id)) gaps.push(`${partName(id)}'s words change at a pointer state: frontend-build's to add, or the design's to drop`);
    const bound = boundOf(id, e, words);
    if (bound) {
      const { swapped, first, literal } = bound;
      let code = literal ? lang.str(e.content) : ref(first.name);
      let nested = false;
      // (and words of its own a variant gives it, a status label's "Incomplete" beside the props' words: a literal stays
      // one where it equals a prop's default too, as the design unbound the text there, so the caller's words do not
      // reach it; a choice between the same words is none)
      for (const [when, w] of words) { const y = swapped(w), t = (y || !/^\{.*\}$/.test(w)) && testOf(when); if (!t) continue; const say = y ? ref(y.name) : lang.str(w); if (say === code) continue; code = t === 'true' ? say : `${t.includes('&&') || t.includes('===') ? `(${t})` : t} ? ${say} : ${nested ? `(${code})` : code}`; nested = true; }
      return { code };
    }
    let code = lang.str(e.content || ''), any = false;
    for (const [when, w] of words) { const t = testOf(when); if (!t) continue; code = t === 'true' ? lang.str(w) : `${t.includes('&&') || t.includes('===') ? `(${t})` : t} ? ${lang.str(w)} : ${any ? `(${code})` : code}`; any = true; }
    return any ? { code } : { lit: e.content || '' };
  };
  // a part's variable modes, each under the attribute the token build writes it as (tools/tokens/modes.cjs): its own,
  // else what a variant sets, the later variant first; one a variant leaves unset is empty there, which no mode matches
  const modeAttrs = (id) => {
    const e = id === 'root' ? (c.anatomy || {}).root || {} : ((parts.get(id) || {}).e || {});
    // (as expand() layers them: a combination last, over the rest)
    // (and a part only variants draw, where they draw it with different modes, a flag's close button toned only at one
    // appearance: each variant's own, the modes its add gives, none where it gives none)
    // (a variant that adds the part again gives it the modes it names, none where it names none, a base part's too,
    // where no variant sets them as much: the add replaces the part whole, as expand applies it, a form message's icon
    // toned only where it is valid)
    const setAny = (c.variants || []).some((v) => v.set && `${id}.modes` in v.set && !pointerWords(c, v.when));
    const own = (v) => id !== 'root' && (v.add || {})[id] && !pointerWords(c, v.when);
    const apart = setAny || (c.variants || []).some((v) => own(v) && !MODES.sameModes(v.add[id].modes, e.modes));
    const named = (c.variants || []).filter((v) => (v.set && `${id}.modes` in v.set) || (apart && own(v)))
      .map((v) => (v.set && `${id}.modes` in v.set ? v : { ...v, set: { [`${id}.modes`]: v.add[id].modes || {} } }));
    const sets = [...named.filter((v) => !v.combination), ...stacked(named.filter((v) => v.combination))];
    // (modes a pointer state sets, a card's at focus: the markup's attributes, which no pointer state changes; the sheet
    // sets them there where the token build declares each (to-code's pointerModesOf), else a gap)
    if (sets.some((v) => pointerWords(c, v.when)) && !pointerModesOf(c, settings).has(id)) gaps.push(`${partName(id)}'s variable modes change at a pointer state: frontend-build's to add, or the design's to drop`);
    // (and a pointer state's variant that adds the part again where no other state draws it, a link's icon at press where
    // its tone takes the icon away: it carries only the modes it says, which the markup holds under the rest of its props,
    // as only that state draws the part there; where the rest draws it at any such combination, it stays the gap)
    const restAt = (w) => Object.fromEntries(Object.entries(w).filter(([k, v]) => !pointerWords(c, { [k]: v })));
    // (every combination of the props variants are chosen by, the variant's own fixed: an interaction prop at each value
    // no pointer state is, a disabled the product sets as much as the default; past 4096 of them, none read and the gap
    // kept)
    const onlyThere = (w) => {
      const fixed = restAt(w), P = c.props || {};
      const ks = [...new Set((c.variants || []).flatMap((v) => Object.keys(v.when || {})))].filter((k) => P[k] && !(k in fixed));
      const valuesOf = (k) => (P[k].type === 'boolean' ? [false, true] : P[k].values || [P[k].default]).filter((v) => !pointerWords(c, { [k]: v }));
      const xs = ks.reduce((acc, k) => (acc.length > 4096 ? acc : acc.flatMap((m) => valuesOf(k).map((v) => ({ ...m, [k]: v })))), [{}]);
      return xs.length <= 4096 && xs.every((x) => !expandAt({ ...D, ...x, ...fixed })[id]);
    };
    const readds = id === 'root' ? [] : (c.variants || []).filter((v) => (v.add || {})[id] && pointerWords(c, v.when) && Object.keys(restAt(v.when)).length && onlyThere(v.when))
      .map((v) => ({ when: restAt(v.when), set: { [`${id}.modes`]: v.add[id].modes || {} } }));
    sets.push(...readds);
    const keys = new Set([...Object.keys(e.modes || {}), ...sets.flatMap((v) => Object.keys(v.set[`${id}.modes`] || {}))]);
    // (on a placed instance, unset is no attribute at all (null, which h() leaves out): its component's own mode stands
    // there, as an instance with no mode override keeps its component's)
    const none = e.kind === 'instance' && !lang.php ? 'null' : lang.str('');
    const said = (m) => (m && m !== '' ? lang.str(m) : none);
    return [...keys].sort().map((k) => {
      const code = byVariant(sets, (v) => said((v.set[`${id}.modes`] || {})[k]), said((e.modes || {})[k]));
      return [MODES.attribute(k), code ? { code } : { lit: (e.modes || {})[k] || '' }];
    }).filter(([, v]) => !(e.kind === 'instance' && !lang.php && v.lit === ''));
  };
  // what this component sets inside a placed instance that no prop of it carries (insideOf), as each combination draws
  // it: the placed component's third argument, `parts` (a web component's alone: React and a snippet keep the gap)
  const withParts = !jsx && !lang.php;
  const carried = new Set(), mainOf = (name, key) => placedOf(library, { component: name, key });
  const D = variantDefaults(c), vs0 = c.variants || [];
  const expanded = new Map(), expandAt = (w) => { const k = JSON.stringify(w); if (!expanded.has(k)) expanded.set(k, expand(c, w)); return expanded.get(k); };
  const insideOfAt = (id, e, when) => {
    let a = expandAt({ ...D, ...when });
    // (one the markup holds only for a pointer state (partsOf `pointerHeld`: a menu list drawn while open, the design
    // opening it only at focus), at the values it holds: its insides as the design sets them at the state that places
    // it (its `pointerAdds`). Never where `when` names a pointer state already (a copy for that state, pointerWithOf):
    // what it draws there is that state's)
    const ptr = (k, x) => ((c.props || {})[k] || {}).role === 'interaction' && (c.props[k].pointer || []).includes(x);
    const held = (parts.get(id) || {}).pointerHeld && parts.get(id).pointerAdds;
    if (!a[id] && held && !Object.entries(when).some(([k, x]) => ptr(k, x))) {
      const at = held.flatMap((w) => Object.entries(w).filter(([k, x]) => ptr(k, x)).map(([k, x]) => ({ ...when, [k]: x }))).find((w) => expandAt({ ...D, ...w })[id]);
      if (at) { when = at; a = expandAt({ ...D, ...when }); }
    }
    if (!a[id] || a[id].kind !== 'instance' || placedOf(library, a[id]) !== placedOf(library, e)) return {};
    // (a numbered copy's look too: no sheet rule reaches inside one, to-code's copySelector)
    const copied = !!copyOf(c, id) || Object.keys(a).some((k) => k !== id && copyOf(c, k) === id);
    // (the layers inside it whose modes a variant drawn here takes away: set to none)
    const w = { ...D, ...when }, modesTaken = new Set((c.variants || []).filter((v) => Object.entries(v.when || {}).every(([k, x]) => w[k] === x))
      .flatMap((v) => Object.entries(v.set || {}).filter(([k, m]) => /\.modes$/.test(k) && (m == null || !Object.keys(m).length)).map(([k]) => k.slice(0, -'.modes'.length))));
    return insideOf(a, id, mainOf, { whole: wholeIn(a, mainOf), seen: carried, library, lang, settings, sheet: !copied, opened: foreignOpened(c, library), modesTaken, gaps, unsaid });
  };
  // (`host`: the attributes of the part it takes the place of, its hook, said first so the node's own name stays)
  const nodeLit = (x, host = null) => {
    const attrs = `{ ${[...(host ? [`...${host}`] : []), ...Object.entries(x.attrs || {}).filter(([k]) => !(host && k === 'data-part')).map(([k, v]) => `${str(k)}: ${str(v)}`)].join(', ')} }`;
    if (x.render) { const name = Object.keys(library).find((k2) => library[k2] === x.render) || x.render.component; if (!isSelf(x.render, c)) used.add(name); return `${fnOf(x.render)}({ ${Object.entries(x.props || {}).map(([p, l]) => `${IDENT.test(p) ? p : str(p)}: ${str(l)}`).join(', ')} }, ${attrs})`; }
    return `h(${str(x.tag)}, ${attrs}${x.text !== undefined ? `, ${str(x.text)}` : ''}${(x.kids || []).map((k) => `, ${nodeLit(k)}`).join('')})`;
  };
  const partsLit = (x) => `{ ${Object.entries(x).map(([k, v]) => `${str(k)}: { ${[
    ...(v.hidden ? ['hidden: true'] : []),
    ...(v.render && v.render.node ? [`render: (_, host) => ${nodeLit(v.render.node, 'host')}`] : []),
    ...(v.render && v.render.icon ? [`render: (_, host) => h("span", { ...host, "data-icon": ${str(v.render.icon)}, ${Object.entries(v.render.attrs || {}).map(([k, x]) => `${str(k)}: ${str(x)}, `).join('')} })`] : []),
    ...(v.render && !v.render.icon && !v.render.node ? (() => { const name = Object.keys(library).find((k2) => library[k2] === v.render) || v.render.component; if (!isSelf(v.render, c)) used.add(name); return [`render: ${fnOf(v.render)}`]; })() : []),
    ...(v.props ? [`props: { ${Object.entries(v.props).map(([p, l]) => `${IDENT.test(p) ? p : str(p)}: ${str(l)}`).join(', ')} }`] : []),
    ...(v.parts ? [`parts: ${partsLit(v.parts)}`] : []),
    ...(v.content !== undefined ? [`content: ${str(v.content)}`] : []),
    ...(v.add ? [`add: [${v.add.map((x) => `{ at: ${x.at}, node: ${nodeLit(x.node)} }`).join(', ')}]`] : []),
    ...(v.attrs ? [`attrs: { ${Object.entries(v.attrs).map(([p, l]) => `${str(p)}: ${str(l)}`).join(', ')} }`] : []),
    ...(v.host ? [`host: { ${Object.entries(v.host).map(([p, l]) => `${str(p)}: ${str(l)}`).join(', ')} }`] : []),
  ].join(', ')} }`).join(', ')} }`;
  // (the most particular variant that holds first, each as the whole combination draws there; the defaults' last; never a
  // pointer state's, which no markup holds)
  // every combination of the props a variant names, where they are few enough (a pointer state's values left out, which
  // no markup holds): each combination as it draws, since variants that hold together draw what neither does alone
  const axesOf = (() => {
    const keys = [...new Set(vs0.flatMap((v) => Object.keys(v.when || {})))].filter((k) => props.some((y) => y.key === k));
    const vals = (k) => { const p = c.props[k] || {}; return p.type === 'boolean' ? [false, true] : p.type === 'enum' ? (p.values || []).filter((v) => !(p.pointer || []).includes(v)) : null; };
    if (keys.some((k) => !vals(k))) return null;
    let combos = [{}];
    for (const k of keys) { combos = combos.flatMap((x) => vals(k).map((v) => ({ ...x, [k]: v }))); if (combos.length > 1024) return null; }
    return { keys, combos };
  })();
  // (`copy`: a pointer state's copy of it, to-code's pointerWithOf, whose insides are drawn at that state)
  const partsCode = (id, e, copy = null) => {
    const ck = copy && copy !== 'rest' && copied.get(id).key, insideAt = (i, x, w) => insideOfAt(i, x, ck ? { ...w, [ck]: copy } : w);
    const base = insideAt(id, e, {});
    // (a placed render compared by its component, an icon's mark by all it carries: its look and modes)
    const keyOf = (x) => JSON.stringify(x, (k, v) => (k === 'render' && v.component ? v.component : v)), same = (x, y) => keyOf(x) === keyOf(y);
    if (axesOf) {
      // (looked up by the combination, the one most combinations draw the fallback)
      const got = axesOf.combos.map((w) => [w, insideAt(id, e, w)]), counts = new Map();
      for (const [, x] of got) { const k = keyOf(x); counts.set(k, (counts.get(k) || 0) + 1); }
      const top = [...counts].sort((x, y) => y[1] - x[1])[0][0], most = got.find(([, x]) => keyOf(x) === top)[1];
      const rest = got.filter(([, x]) => !same(x, most));
      if (!rest.length) return Object.keys(most).length ? partsLit(most) : null;
      const names = axesOf.keys.map((k) => ref(props.find((y) => y.key === k).name));
      // (each different one written once, the combinations naming it by its place)
      const kinds = [most];
      const at = (x) => { let i = kinds.findIndex((y) => same(x, y)); if (i < 0) { kinds.push(x); i = kinds.length - 1; } return i; };
      const table = rest.map(([w, x]) => `${lang.str(axesOf.keys.map((k) => String(w[k])).join('|'))}: ${at(x)}`).join(', ');
      return `[${kinds.map(partsLit).join(', ')}][({ ${table} })[[${names.join(', ')}].join("|")] ?? 0]`;
    }
    let alts = [...vs0].sort((x, y) => Object.keys(y.when || {}).length - Object.keys(x.when || {}).length).filter((v) => !pointerWords(c, v.when)).map((v) => [testOf(v.when || {}), v]).filter(([t]) => t && t !== 'true' && t !== 'false').map(([t, v]) => [t, insideAt(id, e, v.when || {})]);
    alts = alts.filter(([, x], k) => !same(x, base) || alts.slice(k + 1).some(([, y]) => !same(y, base)));
    if (!alts.length && !Object.keys(base).length) return null;
    return alts.reduceRight((acc, [t, x]) => `${/^[\w$!.]+$/.test(t) ? t : `(${t})`} ? ${partsLit(x)} : ${acc}`, partsLit(base));
  };
  const busy = props.find((x) => x.busy && x.busy.length);
  const busyCode = busy && busy.busy.map((v) => `${ref(busy.name)} === ${lang.str(v)}`).join(' || ');
  // a part turned a quarter in some combination (to-code turnedParts) is drawn inside its wrapper, the box its turn is
  // laid out by, in every combination: where it is not turned so, the sheet makes the wrapper no box (display: contents)
  const turned = turnedParts(c);
  const node = (part, holds, fill = false) => {
    const got = drawnNode(part, holds, fill);
    if (!got || fill || !turned.has(part.id)) return got;
    // (a pointer state's copy's wrapper marked with its state too, the sheet showing and hiding it there: to-code's chain)
    const mark = (x) => (x.hook || x.attrs || []).filter(([k]) => k === 'data-pointer');
    const wrap = (x) => (!x || x.comment ? x : x.node && 'when' in x ? { ...x, node: wrap(x.node) } : { tag: control || inline ? 'span' : 'div', attrs: [['data-turn', { lit: partSeg(c, part.id) }], ...mark(x)], children: [x] });
    return Array.isArray(got) ? got.map(wrap) : wrap(got);
  };
  const drawnNode = (part, holds, fill = false) => {
    const { id, e } = part;
    // (`fill`: what this component puts in a placed component's slot, drawn as that slot's content)
    if (part.ring || ((part.inside || part.slotted) && !fill)) return null;
    // (a shape the design draws nothing in: drawn as its box, what it holds said in the gap list, emptyShape)
    if (e.kind === 'graphic' && emptyShape(c, id)) { const g = `${partName(id)}: a shape the design draws nothing in (no fill, stroke or effect): drawn as its box; what it holds (an image a caller gives, or nothing) no source says, frontend-build's to fill`; if (!gaps.includes(g)) gaps.push(g); }
    if (entry && (id === entry.value || id === entry.placeholder)) return id === entry.value || !at(c, entry.value) ? input() : null;
    // (`fill` 'swap': a component this one passes into a placed component's swap, drawn as that content at every
    // combination, the placed component's own sheet showing its swap where it draws it: a select's menu at focus)
    if (part.pointerOnly && fill !== 'swap') { gaps.push(`${partName(id)} is drawn only at a pointer state: the stylesheet's, or frontend-build's to add`); return { comment: `frontend-build: ${partName(id)}, drawn only at a pointer state` }; }
    const cond = conditionOf(c, part, props, holds, lang), { unknown, known } = cond, when = fill === 'swap' && cond.when === 'false' ? null : cond.when;
    if (part.pointerGone) gaps.push(`${partName(id)} is taken away at a pointer state: the stylesheet's, or frontend-build's to take away`);
    if (part.pointerHeld) gaps.push(`${partName(id)} is drawn only at a pointer state: held here, the stylesheet's to show there and hide elsewhere`);
    else if (part.pointerShown && (!part.base || part.removes.length)) gaps.push(`${partName(id)} is also drawn at a pointer state: held here, the stylesheet's to show there and hide elsewhere`);
    if (unknown) gaps.push(`${partName(id)} is drawn by whether the field holds a value: the input's own :placeholder-shown, or frontend-build's to say`);
    if (when === 'false') return null;
    // (of two swaps of this layer, the one that drives it, as the layer says: an Icon (selected) on its own layer)
    // (one alone, or the one the layer says drives it; several and none said, none taken: the mark's gap, no-guess row 81)
    const icons = props.filter((x) => x.type === 'icon' && (x.p.swaps || []).includes(id)), icon = icons.length === 1 ? icons[0] : icons.find((x) => x.key === e.swappedBy) || null;
    if (icons.length > 1 && !icon) refuse(id, 'ambiguous', `${partName(id)}: swapped by ${icons.map((x) => x.name).join(' and ')}, and the layer says which drives it by none: frontend-build's to say`);
    const slot = props.find((x) => x.type === 'node' && ((x.slots || [x.slot]).includes(id) || (x.p.swaps || []).includes(id)));
    const tag = e.kind === 'text' || control || inline ? 'span' : 'div';
    let out;
    // (a component the library does not hold that a variant swaps for one it holds: drawn as each alternative, the mark
    // where none swaps it, the held one where its variant holds: instanceOut)
    const toHeld = !icon && e.kind === 'instance' && !placedOf(library, e) && (c.variants || []).some((v) => { const sw = swapIn(v, id); return !!sw && placedOf(library, { ...e, component: sw.component, key: sw.key }); });
    // (the project's own icon, drawn through its icon component where its markup says how: ownIconOf; where it cannot
    // be, unsaidOf says why)
    // (in place, the glyph the design places, each variant's: where a prop gives it, only while the caller passes the
    // design's own, every variant placing that one component)
    const own = ownIconOf(c, id, library), ownDrawn = !!lang.php && !!own && !!own.at && !!own.call.snippet && icons.length <= 1 && (icon ? icon.own === id : true);
    const ownInline = !lang.php && !!own && !!own.at && !!own.call.inline && icons.length <= 1 && (!icon || own.at.every((x) => x.component === e.component));
    if (!toHeld && (icon || (e.kind === 'instance' && !placedOf(library, e)))) {
      // (one no prop swaps is unsaidOf's, said once there)
      if (icon && !own) gaps.push(`${partName(id)}: draw what its ${icon.name} names, a component of a library the project does not read, as the project draws that library's`);
      // the glyph a variant changes (an alert's error icon): the one its condition draws, else the part's own
      let glyph = icon ? { code: ref(icon.name) } : { lit: e.component };
      // (a variant that hands this layer to another of its swaps: that one's name where it holds)
      if (icons.length > 1) { const code = byVariant((c.variants || []).filter((v) => icons.some((x) => x.key === (v.set || {})[`${id}.swappedBy`])), (v) => ref(icons.find((x) => x.key === v.set[`${id}.swappedBy`]).name), glyph.code); if (code) glyph = { code }; }
      // (a wrapper the library does not hold, its glyph named by a prop of its own (a <icon>: Warning that places
      // Warning): that glyph, as its variants change it)
      const wrapped = !icon && [...swapKeysOf(c, id)].find((k) => e.with && typeof e.with[k] === 'string');
      if (wrapped) {
        glyph = { lit: e.with[wrapped] };
        for (const v of c.variants || []) {
          // (set by a variant, or the part added by one at props of its own: a status icon each type adds)
          const w = (v.set || {})[`${id}.with`] ?? ((v.add || {})[id] || {}).with, g = w && typeof w === 'object' ? w[wrapped] : (v.set || {})[`${id}.with.${wrapped}`], t = typeof g === 'string' && testOf(v.when);
          if (!t) continue;
          const prev = glyph.code ? `(${glyph.code})` : lang.str(glyph.lit);
          glyph = { code: t === 'true' ? lang.str(g) : `${t.includes('&&') || t.includes('===') ? `(${t})` : t} ? ${lang.str(g)} : ${prev}` };
        }
      }
      if (!icon && !wrapped) for (const v of c.variants || []) {
        const g = (swapIn(v, id) || {}).component, t = typeof g === 'string' && !library[g] && testOf(v.when);
        if (!t) continue;
        // (a nested choice bracketed: PHP 8 refuses an unbracketed one)
        const prev = glyph.code ? `(${glyph.code})` : lang.str(glyph.lit);
        glyph = { code: t === 'true' ? lang.str(g) : `${t.includes('&&') || t.includes('===') ? `(${t})` : t} ? ${lang.str(g)} : ${prev}` };
      }
      // the props it is given, each combination's (a component the library does not hold, placed by no prop: a search's
      // base at Large and Expanded), as the mark says them, so a reading reads them from the code (from-code markWith);
      // the glyph a wrapper's prop names is its data-icon already. One a prop swaps holds the caller's glyph, its props
      // the caller's, except where a variant hands the layer back from the prop (swappedBy none) and gives it props of
      // its own: a flag's status icon per appearance, said there alone
      const givenW = (w) => { const o = Object.fromEntries(Object.entries(w && typeof w === 'object' ? w : {}).filter(([k]) => k !== wrapped)); return Object.keys(o).length ? JSON.stringify(o) : ''; };
      const handedBack = (v) => (v.set || {})[`${id}.swappedBy`] === null;
      const withSets = (c.variants || []).filter((v) => (!icon || handedBack(v)) && (`${id}.with` in (v.set || {}) || ((v.add || {})[id] || {}).with));
      const base = icon ? '' : givenW(e.with);
      const withCode = withSets.length ? byVariant(withSets, (v) => lang.str(givenW(`${id}.with` in (v.set || {}) ? v.set[`${id}.with`] : v.add[id].with)), lang.str(base)) : null;
      const given = withCode ? { code: withCode } : base ? { lit: base } : null;
      out = { tag: 'span', attrs: [...hook(id).filter(([k]) => !FOREIGN_ATTRS.has(k)), ['data-icon', glyph], ...(given ? [['data-with', given]] : [])], children: [] };
      if (ownDrawn && !wrapped) { out.children = [ownIconCall(own, icon ? ref(icon.name) : null)]; return when ? { when, node: out } : out; }
      if (ownInline && !wrapped) {
        // (its Size said where the mark says no props, a prop giving the glyph: each variant's)
        const { key, children } = ownIconInline(own, library[ICONS]), sized = out.attrs.some(([k]) => k === 'data-with') || own.at.every((x) => x.stated) ? [] : [['data-with', ownPick(own, (x) => JSON.stringify({ Size: x.size }))]];
        const drawn = { ...out, attrs: [...out.attrs, ...(key ? [['data-key', key]] : []), ...sized], children };
        if (!icon) return when ? { when, node: drawn } : drawn;
        // (the caller's glyph, another than the design's: its mark, the caller's to draw, as another library's is)
        const r = ref(icon.name), mine = `${r} == null || ${r} === ${lang.str(e.component)}`, and = (t) => (when ? `(${when}) && (${t})` : t);
        const g = `${partName(id)}: draw what its ${icon.name} names where it is not ${e.component}, the project's own icon drawn here: as the project draws its icons`;
        if (!gaps.includes(g)) gaps.push(g);
        return [{ when: and(mine), node: drawn }, { when: and(`!(${mine})`), node: out }];
      }
      if (icon && own && own.at && !lang.php && !ownInline) { const g = `${partName(id)}: ${e.component}, the project's own icon, given by ${icon.name}, which a variant changes to another component: drawn as a mark of the name passed; frontend-build's to draw it as the project draws its icons`; if (!gaps.includes(g)) gaps.push(g); }
      if (icon && own && own.at && lang.php && !ownDrawn) { const g = `${partName(id)}: ${e.component}, the project's own icon, given by ${icon.name}, whose set's name is not its file's: drawn as a mark of the name passed; frontend-build's to draw it through the project's icon component`; if (!gaps.includes(g)) gaps.push(g); }
      // another library's instance a swap drives, its default's layers recorded (layers.mjs openForeign's `fallback`):
      // drawn open, a frame of this component's own saying the component, key and props, where the caller passes nothing
      // but that default, or a variant hands the layer back from the prop; the mark of what the caller passes elsewhere,
      // as a <slot>'s own content stands until something is assigned (HTML, the slot element)
      if (e.foreign && e.fallback && icon && !wrapped && icons.length === 1) {
        const r = ref(icon.name), wrapT = (x) => (/^!?[\w$]+$/.test(x) ? x : `(${x})`);
        const back = (c.variants || []).filter(handedBack).map((v) => testOf(v.when || {})).filter((t) => t && t !== 'false');
        const open = back.includes('true') ? 'true' : [...back.map(wrapT), `${r} == null`, `${r} === ${lang.str(icon.default ?? e.component)}`].join(' || ');
        const frame = { tag, attrs: hook(id), children: (kids.get(id) || []).flatMap((k) => node(k, known, fill)).filter(Boolean) };
        const and = (t) => (when ? `(${when}) && (${t})` : t);
        if (!own && !gaps.includes(`${partName(id)}: ${e.component}, another library's, drawn from the layers the design records where the caller passes its default (a glyph as a box of its size and colour): draw it as the project draws that library's`)) gaps.push(`${partName(id)}: ${e.component}, another library's, drawn from the layers the design records where the caller passes its default (a glyph as a box of its size and colour): draw it as the project draws that library's`);
        return open === 'true' ? (when ? { when, node: frame } : frame) : [{ when: and(open), node: frame }, { when: and(`!(${open})`), node: out }];
      }
    } else if (slot && slot.swapped && !lang.php) {
      // a swap that takes content (swapOf's `swapped`): what the caller passes stands in the swapped layer's place, as
      // the design swaps that layer for it; a drawing passed by name (a holder's own choice: givenOf), marked by that
      // name as an icon is; else the design's own placeholder, so marked
      const r = ref(slot.name), mark = { tag: 'span', attrs: [...hook(id).filter(([k]) => !FOREIGN_ATTRS.has(k)), ['data-icon', { code: `typeof ${r} === "string" ? ${r} : ${lang.str(e.component)}` }]], children: [] };
      const and = (t) => (when ? `(${when}) && (${t})` : t);
      // (another library's default, its layers recorded, drawn open as the swap's fallback (layers.mjs openForeign) where
      // the caller passes nothing or that default by name, as the icon branch draws it)
      if (e.foreign && e.fallback) {
        const open = `${r} == null || ${r} === ${lang.str(e.component)}`, frame = { tag, attrs: hook(id), children: (kids.get(id) || []).flatMap((k) => node(k, known, fill)).filter(Boolean) };
        return [{ when: and(`${r} != null && typeof ${r} !== "string"`), node: { code: r } }, { when: and(open), node: frame }, { when: and(`typeof ${r} === "string" && ${r} !== ${lang.str(e.component)}`), node: mark }];
      }
      return [{ when: and(`${r} != null && typeof ${r} !== "string"`), node: { code: r } }, { when: and(`${r} == null || typeof ${r} === "string"`), node: mark }];
    } else if (slot) {
      // marked as a slot, so a reading of a component that fills it finds it (from-code)
      const given = lang.php ? `$slots->${slot.name}()` : slot.name;
      // what the design holds in the slot, its sample, is the slot's fallback: drawn while the caller passes nothing, as a
      // <slot>'s own content is (a card's header and subhead, a rail's items), each part as the design draws it there
      const none = `${given} == null`, fallback = (e.kind === 'slot' ? kids.get(id) || [] : []).flatMap((k) => node(k, known, true)).filter(Boolean)
        .map((x) => (x.comment ? x : x.when ? { when: `${none} && (${x.when})`, node: x.node } : { when: none, node: x }));
      out = { tag, attrs: [...hook(id), ...((slot.slots || [slot.slot]).includes(id) ? [['data-slot', { lit: slot.key }]] : [])], children: [lang.php ? { code: given, raw: true } : { code: given }, ...fallback] };
      // a swapped component of the library's: what the caller passes, else the design's own instance, as Figma draws
      // the swap at its default (a snippet takes no markup from its caller: there the slot stays)
      // (each layer the swap drives, and as a variant swaps that instance for another of the library's: instanceOut)
      if (!lang.php && e.kind === 'instance' && slot.p.type === 'instance' && ((slot.placed || {}).parts || []).includes(id) && placedOf(library, e)) {
        // (a name passed, a holder's own swap to a drawing (placedItem's valueOf passes the component's name): marked by
        // that name in the layer's place, as a swap that takes content marks one, never written as the layer's words: an
        // instance swap's value is a component, so any string passed here is one's name, never text for it)
        const r = ref(slot.name), given = `${r} != null && typeof ${r} !== "string"`, gone = `${r} == null`, and = (t) => (when ? `(${when}) && ${/&&|\|\|/.test(t) ? `(${t})` : t}` : t);
        const mark = { tag: 'span', attrs: [...hook(id).filter(([k]) => !FOREIGN_ATTRS.has(k)), ['data-icon', { code: r }]], children: [] };
        return [{ when: and(given), node: out }, { when: and(`typeof ${r} === "string"`), node: mark }, ...instanceOut(and(gone))];
      }
    } else if (e.kind === 'instance') {
      // an instance a variant detaches (Figma's detach: a frame of its own with the layers listed under it, a field's
      // menu at read-only): that frame, its layers drawn as this component's own, where the variant holds; the placed
      // component elsewhere
      // (each variant that sets its kind, in the order expand applies them, the combinations last as they stack: a narrower one that sets it
      // back to an instance places the component again there)
      const kinds = (c.variants || []).filter((v) => !pointerWords(c, v.when) && kindIn(v, id)), byOrder = [...kinds.filter((v) => !v.combination), ...stacked(kinds.filter((v) => v.combination))];
      const detach = byOrder.filter((v) => kindIn(v, id) !== 'instance').map((v) => testOf(v.when || {})).filter(Boolean);
      if (!detach.length) return instanceOut(when);
      const wrap = (x) => (/^!?[\w$]+$/.test(x) ? x : `(${x})`);
      const d = byOrder.every((v) => kindIn(v, id) !== 'instance') ? (detach.includes('true') ? 'true' : detach.length === 1 ? detach[0] : detach.map(wrap).join(' || '))
        : byVariant(byOrder, (v) => String(kindIn(v, id) !== 'instance'), 'false');
      const and = (x, y) => (!x ? y : `${wrap(x)} && ${wrap(y)}`);
      // (one the library holds that a variant swaps another library's in for, opened there alone, layers.mjs openForeign:
      // its component, key and props said on the frame, as that variant gives them; where several do, each where it holds)
      const opens = byOrder.filter((v) => (v.set || {})[`${id}.foreign`] === true);
      const said = (f, name, say) => {
        const vals = opens.map((v) => say(`${id}.${f}` in v.set ? v.set[`${id}.${f}`] : e[f]));
        if (vals.every((x) => !x)) return [];
        return vals.every((x) => x === vals[0]) ? [[name, { lit: vals[0] }]] : [[name, { code: byVariant(opens, (v) => lang.str(say(`${id}.${f}` in v.set ? v.set[`${id}.${f}`] : e[f])), lang.str('')) }]];
      };
      const openAttrs = opens.length ? [...said('component', 'data-component', (x) => (typeof x === 'string' ? x : '')), ...said('key', 'data-key', (x) => (typeof x === 'string' ? x : '')), ...said('with', 'data-with', (w) => (w && typeof w === 'object' && Object.keys(w).length ? JSON.stringify(w) : ''))] : [];
      const frame = { tag: control || inline ? 'span' : 'div', attrs: [...hook(id), ...openAttrs], children: (kids.get(id) || []).flatMap((k) => node(k, { yes: new Set([...known.yes, d]), no: known.no }, true)).filter(Boolean) };
      return [...(d === 'true' ? [] : instanceOut(and(when, `!${wrap(d)}`))), d === 'true' && !when ? frame : { when: d === 'true' ? when : and(when, d), node: frame }];
    } else if (e.kind === 'graphic' && vectorSvgOf(c, id)) {
      // a vector no clip or mask of a box draws (an open path, a stroke along it: rules.mjs vectorAsSvg), as an SVG of its
      // own paths in its own pixels, its corners rounded vertex by vertex drawn as arcs (rules.mjs roundPaths), stretched
      // over its box; its stroke may run past the box, as Figma's does (overflow visible, over SVG's own hidden); the
      // sheet gives the path its fill and stroke (css.mjs); data-vector says the drawing is the design's, no icon's
      const ps = (e.vertexRadii && roundPaths(e.paths, e.vertexRadii)) || e.paths;
      out = { tag: 'svg', attrs: [...hook(id), ['data-vector', { lit: true }], ['viewBox', { lit: `0 0 ${e.width} ${e.height}` }], ['preserveAspectRatio', { lit: 'none' }], ['overflow', { lit: 'visible' }], ['aria-hidden', { lit: 'true' }]], children: ps.map((p) => ({ tag: 'path', attrs: [['d', { lit: p.data }]], children: [] })) };
    } else if (e.kind === 'graphic') {
      // (a shape a variant turns into a frame of shapes, a radio's circle that holds a dot once checked: those, inside it)
      out = { tag: 'span', attrs: [...hook(id), ['aria-hidden', { lit: 'true' }]], children: (kids.get(id) || []).flatMap((k) => node(k, known, fill)).filter(Boolean) };
    } else if (e.kind === 'text') {
      // (words a pointer state changes: a span of the rest's words and one of each such state's, the sheet showing the one
      // its state draws, to-code's pointerWordsOf; each state's over the rest's where its variants say nothing)
      const ws = spoken.get(id);
      // (on a text the design spaces between paragraphs, the words one block per paragraph: to-code paragraphed)
      const para = paragraphed(c, id, settings), wordsOf = (w) => (para ? { paragraphs: textOf(id, e, w) } : textOf(id, e, w));
      // (words of several colours: a span per piece the sheet colours, cut where any combination's runs start or end,
      // to-code's runCuts; where the words are not the design's own literal, a prop's, the runs are a gap)
      const cuts = !ws && !para && runCuts(c, id, settings), words = !ws ? textOf(id, e, part.words) : null;
      if ((!cuts || !(words && words.lit === e.content)) && runsUncarried(c, id, settings)) { const g = `${partName(id)}'s colour runs are drawn only on the design's own words, and these are not (a prop's, or a state's): drawn in its one colour, frontend-build's to colour`; if (!gaps.includes(g)) gaps.push(g); }
      if (cuts && words && words.lit === e.content) { out = { tag, attrs: hook(id), joined: true, children: cuts.slice(1).map((end, i) => ({ tag: 'span', attrs: [['data-run', { lit: String(i) }]], children: [{ lit: e.content.slice(cuts[i], end) }] })) }; return when ? { when, node: out } : out; }
      out = { tag, attrs: [...hook(id), ...(!ws ? wordsFrom(id, e, part.words) : wordsFrom(id, e, part.words).length ? tiedGap(id) : [])], children: !ws ? [para ? { paragraphs: words } : words] : [['rest', part.words], ...[...ws.at].map(([v, w]) => [v, [...part.words, ...w]])].map(([v, w]) => ({ tag: 'span', attrs: [['data-words', { lit: v }], ...(v !== 'rest' ? [['hidden', { lit: true }]] : [])], children: [wordsOf(w)] })) };
      // (each state's but the rest's hidden, which the sheet shows at its state: without the sheet, the rest's words alone)
    } else {
      // (another library's instance drawn open: its glyphs boxes of their size and colour, no path data being recorded)
      if (ownDrawn && e.foreign) { out = { tag, attrs: hook(id), children: [ownIconCall(own)] }; return when ? { when, node: out } : out; }
      // (drawn in place: its mark names the glyph (data-icon) where the frame says its component, the key and props kept)
      if (ownInline && e.foreign) { out = { tag: 'span', attrs: hook(id).map(([k, v]) => (k === 'data-component' ? ['data-icon', v] : [k, v])), children: ownIconInline(own, library[ICONS]).children }; return when ? { when, node: out } : out; }
      if (e.foreign && !own) { const gap = `${partName(id)}: ${e.component}, another library's, drawn from the layers the design records (a glyph as a box of its size and colour): draw it as the project draws that library's`; if (!gaps.includes(gap)) gaps.push(gap); }
      // (a frame of shapes a variant draws as a shape itself, a field's divider drawn as one line at read-only: a drawing,
      // said as a graphic is, so a reader takes its kind there from the page: redrawnAsShape)
      out = { tag, attrs: [...hook(id), ...(redrawnAsShape(c, id) ? [['aria-hidden', { lit: 'true' }]] : [])], children: (kids.get(id) || []).flatMap((k) => node(k, known, fill)).filter(Boolean) };
      // (props a pointer state gives it: a frame per such state beside the rest's, each saying its state's, the sheet
      // showing the one its state draws, to-code's pointerWithOf)
      if (e.foreign && copied.has(id)) { const kidsOut = out.children; const all = ['rest', ...copied.get(id).at].map((u) => ({ tag, attrs: hook(id, u), children: kidsOut })); return when ? all.map((x) => ({ when, node: x })) : all; }
    }
    return when ? { when, node: out } : out;
    // a placed instance under the condition `w`: each component a variant swaps in where it holds, the base's elsewhere
    // (a list either way)
    function instanceOut(w) {
      // a variant that places another of the library's components here (a card's Elevated state for its Outlined one,
      // an app bar's Text Large at Large): each drawn where its variant holds and no later one swaps it again, the
      // base's where none does, as expand layers them (a combination last)
      // (the combinations last, in the order they stack: of those that hold, the last swaps, as expand applies them)
      // (not one that detaches it there too, an instance opened in that variant, layers.mjs openForeign: the frame
      // stands there, so its swap is never drawn, and the instance is asked for only where that variant does not hold)
      // (and one that places it by its key alone, the part's name kept, where the library holds that key: another main of
      // that name, a copy deleted from the file, drawn there, and one that sets the base's key back, the base drawn again; one
      // it does not hold is drawn as the base, said by unsaidOf)
      const swapAt = (v) => { const sw = swapIn(v, id); if (sw) return sw; const k = (v.set || {})[`${id}.key`]; return typeof k === 'string' && placedOf(library, { component: e.component, key: k }) ? { component: e.component, key: k } : null; };
      const swaps = (c.variants || []).filter((v) => swapAt(v) && !(typeof v.set[`${id}.kind`] === 'string' && v.set[`${id}.kind`] !== 'instance'));
      const layers = [...swaps.filter((v) => !v.combination), ...stacked(swaps.filter((v) => v.combination))]
        .map((v) => ({ t: testOf(v.when || {}), e: { ...e, component: swapAt(v).component, key: swapAt(v).key } }))
        .filter((x) => x.t && x.t !== 'false');
      if (layers.some((x) => placedOf(library, x.e) !== placedOf(library, e))) {
        const wrap = (x) => (/^!?[\w$]+$/.test(x) || /^!\([^()]*\)$/.test(x) ? x : `(${x})`), not = (x) => (x === 'true' ? 'false' : /^[\w$]+$/.test(x) ? `!${x}` : `!(${x})`);
        const all = (ts) => { const xs = ts.filter((x) => x !== 'true'); return ts.includes('false') ? 'false' : !xs.length ? 'true' : xs.length === 1 ? xs[0] : xs.map(wrap).join(' && '); };
        // (a later layer at another value of the same prop never holds with this one: not said)
        const one = (t) => /^([\w$.]+) === ("[^"]*"|'[^']*')$/.exec(t), apart = (a, b) => { const x = one(a), y = one(b); return !!x && !!y && x[1] === y[1] && x[2] !== y[2]; };
        const alts = [{ t: all(layers.map((x) => not(x.t))), e }, ...layers.map((x, i) => ({ t: all([x.t, ...layers.slice(i + 1).filter((y) => !apart(x.t, y.t)).map((y) => not(y.t))]), e: x.e }))].filter((x) => x.t !== 'false');
        return alts.map((x) => { const t = all([...(w ? [w] : []), x.t]); const item = placedOf(library, x.e) ? placedItem(x.e) : foreignMark(x.e); return t === 'true' ? item : { when: t, node: item }; });
      }
      // (props a pointer state gives it: a copy per such state beside the rest's, each with its state's props, the sheet
      // showing the one its state draws, to-code's pointerWithOf)
      const copies = copied.get(id);
      const items = copies ? ['rest', ...copies.at].map((s) => placedItem(e, s)) : [placedItem(e)];
      return items.map((item) => (w ? { when: w, node: item } : item));
    }
    // a component the library does not hold that a variant swaps in (a status icon set of its own at the error state):
    // marked where it goes, as any such instance is, its drawing the project's; never the base's component drawn on
    function foreignMark(x) {
      // (said by unsaidOf, the base's and each a variant swaps in, once each)
      // (and the props it is given there, as any such mark says them: data-with, from-code markWithRead)
      const w = x.with && typeof x.with === 'object' && Object.keys(x.with).length ? JSON.stringify(x.with) : null;
      return { tag: 'span', attrs: [...hook(id), ['data-icon', { lit: x.component }], ...(w ? [['data-with', { lit: w }]] : [])], children: [] };
    }
    // a placed instance of the library's: the component, the props it is given and what this one puts in its slots
    function placedItem(e, copy = null) {
      const placed = placedOf(library, e), theirs = propsOf(placed, library, lang, settings);
      const valueOf = (fig, v, w = e.with || {}) => {
        const x = theirs.find((y) => (y.figmas || [y.p.figma]).includes(fig));
        if (!x) return null;
        if (v === undefined) return [x.name, { lit: undefined }];
        // Figma's word for it ("False", "Secondary") as the placed component's own value in code; a pointer state the browser's
        if (x.type === 'boolean') return [x.name, { lit: v === true || /^true$/i.test(String(v)) }];
        // a placed field's Value is its input's first text, and only where the instance is drawn holding one
        if (x.type === 'value') { const f = entryOf(placed), on = f && w[(placed.props[f.flag] || {}).figma]; return f && String(on).toLowerCase() === String(f.on) ? [jsx ? 'defaultValue' : 'value', { lit: v }] : null; }
        const i = (x.p.figmaValues || []).indexOf(v), lit = i >= 0 ? x.p.values[i] : v;
        return x.type === 'enum' && !x.values.includes(lit) ? null : [x.name, { lit }];
      };
      // a value a variant sets on the placed component (a selected list item selects its checkbox): the value at each of
      // those props, the base's elsewhere, said by this component's props; a variant at a prop code has no name for (a
      // pointer state) is the stylesheet's, not the markup's
      // each variant that states the instance's props (a whole `with`, one of them, or the `with` it adds the instance
      // with), in the order the props resolve them (expand: later layers over earlier, a combination's last): the first of
      // this list that holds wins
      // (a layer's `with` replaces the one before it whole, as expand applies it: a prop it leaves out is the placed
      // component's default there)
      // (every prop any layer gives it, the base's and each variant's: a whole `with` that leaves one out sets it back to
      // the placed component's default, even one the base leaves to that default too, which a reading never states)
      const vs = c.variants || [], wholeOf = (v) => (v.set || {})[`${id}.with`] ?? ((v.add || {})[id] || {}).with;
      const every = new Set([...Object.keys(e.with || {}), ...vs.flatMap((v) => { const w = wholeOf(v); return w && typeof w === 'object' ? Object.keys(w) : []; })]);
      const stated = (v) => {
        // (a variant that sets it to null draws the instance at its own defaults: every prop any layer gives it, unset; so
        // does one that adds it again with no `with`, as the add replaces the part whole)
        if ((v.set || {})[`${id}.with`] === null || ((v.add || {})[id] && !(v.add[id].with && typeof v.add[id].with === 'object') && !(`${id}.with` in (v.set || {})))) return { when: v.when || {}, w: {}, sets: every };
        const whole = wholeOf(v);
        if (!whole || typeof whole !== 'object') return { when: v.when || {}, w: {}, sets: new Set() };
        return { when: v.when || {}, w: whole, sets: every };
      };
      // (the combinations stack, the more specific last (layers.mjs expand): one that holds and states nothing here leaves
      // it to those under it)
      // (an instance only a pointer state draws, held by the markup and shown there alone (partsOf `pointerHeld`): a
      // variant at that state and other props (a radio's icon at focus and checked) is said by those props, as the
      // instance is drawn nowhere else; one at another pointer state stays untestable). Only where one pointer state
      // draws it: held at two (a hover and a focus), one element shows at both, so a value one state's variant gives it
      // would be drawn at the other too; there it stays untestable, and the gap below names props only a pointer state gives
      const heldAt = new Set(((parts.get(id) || {}).pointerHeld && (parts.get(id).pointerAdds || []).flatMap((w) => Object.entries(w).filter(([k, x]) => ((c.props || {})[k] || {}).role === 'interaction' && (c.props[k].pointer || []).includes(x)).map(([k, x]) => `${k}=${x}`))) || []);
      const unheld = (s) => (heldAt.size === 1 ? { ...s, when: Object.fromEntries(Object.entries(s.when).filter(([k, x]) => !heldAt.has(`${k}=${x}`))) } : s);
      // (a copy for one pointer state (`copy`, pointerWithOf): the variants at that state said by their other props, those
      // at any other value of it never holding there; the rest's copy, as any instance, tests none of them)
      const ck = copy && copy !== 'rest' && copied.get(id).key;
      const atCopy = atCopyOf(ck, copy);
      // (the most specific first, as they stack: of those that hold and state a value, that one is drawn)
      const combos = stacked(vs.filter((v) => v.combination)).reverse().map(stated).map(unheld).map(atCopy).filter(Boolean), varied = vs.filter((v) => !v.combination).reverse().map(stated).map(unheld).map(atCopy).filter((s) => s && s.sets.size);
      const litCode = (l) => (l === undefined ? (lang.php ? 'null' : 'undefined') : typeof l === 'boolean' || typeof l === 'number' ? String(l) : lang.str(String(l)));
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const figs = [...new Set([...Object.keys(e.with || {}), ...[...combos, ...varied].flatMap(({ sets }) => [...sets])])];
      // (a choice that always holds ends the chain: what follows it is never reached)
      const chain = (all, end) => { const k0 = all.findIndex(([t]) => t === 'true'), alts = k0 < 0 ? all : all.slice(0, k0), last = k0 < 0 ? end : (typeof all[k0][1] === 'string' ? all[k0][1] : litCode(all[k0][1][1].lit)); return alts.reduceRight((acc, [t, g], k) => `${/^[\w$!.]+$/.test(t) ? t : `(${t})`} ? ${typeof g === 'string' ? (/\?/.test(g) ? `(${g})` : g) : litCode(g[1].lit)} : ${k === alts.length - 1 && !/\?/.test(acc) ? acc : `(${acc})`}`, last); };
      // (each by the Figma prop it is given for, figOf: a swap's key is recorded by that name)
      const figOf = new Map();
      const given = figs.map((fig) => {
        const base = fig in (e.with || {}) ? valueOf(fig, e.with[fig]) : null, at0 = base ? base[1].lit : undefined;
        // (each as its value in code, so Figma's "False" and false are one value)
        let alts = varied.filter(({ sets }) => sets.has(fig)).map(({ when, w }) => [testOf(when), valueOf(fig, w[fig], w)]).filter(([t, g]) => t && g);
        // one that gives the base's value matters only where one after it, which it outranks, gives another
        alts = alts.filter(([, g], k) => !same(g[1].lit, at0) || alts.slice(k + 1).some(([, h]) => !same(h[1].lit, at0)));
        // the combinations that state this one first, the most specific first: the first that holds gives its value, else
        // the layers' below (one that holds and states nothing here leaves it to those under it)
        const gate = combos.filter(({ sets }) => sets.has(fig)).map(({ when, w }) => [testOf(when), valueOf(fig, w[fig], w)]).filter(([t, g]) => t && g);
        if (!alts.length && !gate.some(([, g]) => g)) return base;
        const name = (base || (alts[0] || [])[1] || gate.find(([, g]) => g)[1])[0];
        // a flag that follows this component's own: the test itself
        if (!gate.length && alts.length === 1 && alts[0][1][1].lit === true && (at0 === false || at0 === undefined)) return [name, { code: alts[0][0] }];
        // nested choices bracketed, as PHP 8 requires
        const below = chain(alts, litCode(at0));
        const code = gate.length ? chain(gate.map(([t, g]) => [t, g || below]), below) : below;
        return [name, { code }];
      }).map((g, i) => { if (g) figOf.set(g, figs[i]); return g; }).filter(Boolean);
      // one icon for a swap Figma keeps per size: the one the instance draws (its glyph's own name, where its insides are
      // stated), else the swap its component draws that part by at the instance's props (Size xs: Icon (16)), else the first
      for (const x of theirs.filter((y) => y.figmas)) {
        // (on any layer the swap drives that the instance states: a nav item swaps its icon and its icon_2, and a
        // selected one states only icon_2's)
        // (the one it draws by the key of the instance drawn there, as the swap's own key records it: derive's withKeys;
        // never by the drawn one's name, which names no one component)
        // (every layer stated there: two drawing different keys say no one, none taken)
        const drawns = x.p.swaps.map((s) => at(c, `${id}/${s}`)).filter((y) => y && y.component), drawnKeys = new Set(drawns.map((y) => y.key).filter(Boolean));
        const drawnKey = drawnKeys.size === 1 ? [...drawnKeys][0] : null;
        const by = (atProps(placed, e.with)[x.p.swaps[0]] || {}).swappedBy, byFigma = by && (placed.props[by] || {}).figma;
        // (neither said, and more than one given: none kept, never the first; no-guess row 81)
        const mine = given.filter(([k]) => k === x.name), keyOf = (g) => keyOfSwap(e.withKeys, figOf.get(g));
        // (by the key drawn there, else the one given for the prop that drives the layer, by its Figma name)
        // (or every one given the one component, by its key, and so one value: whichever drives the layer, that is it)
        const one = mine.length > 1 && keyOf(mine[0]) && mine.every((g) => keyOf(g) === keyOf(mine[0]) && same(g[1].lit, mine[0][1].lit));
        const keep = (drawnKey && mine.find((g) => keyOf(g) === drawnKey)) || (byFigma && mine.find((g) => bareProp(figOf.get(g) || '') === bareProp(byFigma))) || (mine.length === 1 || one ? mine[0] : null);
        for (const g of mine) if (g !== keep) given.splice(given.indexOf(g), 1);
        // (one drawn there, and a value with no key to hold it to: why, as the walk says it)
        const unkeyedG = drawns.length ? mine.find((g) => !keyOf(g)) : null;
        if (mine.length > 1 && !keep) refuse(id, unkeyedG ? 'unkeyed' : 'ambiguous', unkeyedG ? `${partName(id)}: ${x.name}, which Figma keeps one swap of per size, given ${mine.map(([, v]) => String(v.lit)).join(' and ')}, ${unkeyedWhy(e.withKeys, figOf.get(unkeyedG))}: none passed` : `${partName(id)}: ${x.name}, which Figma keeps one swap of per size, given ${mine.map(([, v]) => String(v.lit)).join(' and ')}, the instance drawing none of them: frontend-build's to say which`);
      }
      // (a placed control with no words of its own, or a holder of one, is given the name this one's caller gives for it,
      // callerNamesOf: never one of the design's, which states none, figma-standard rule 40)
      // (only where the one placed here requires it: a variant that swaps in another component, a worded link, is passed none)
      const takes = new Set(names.some((y) => y.part === id) ? callerNamesOf(opened(placed, library), library).map((y) => y.name) : []);
      for (const x of names.filter((y) => y.part === id && takes.has(y.passes))) given.push([x.passes, { code: ref(x.name) }]);
      // what this component puts in the placed one's slot (a menu's items): that slot's content, each drawn as its own
      // component; a snippet's slot takes no markup from its caller, so there it is frontend-build's
      for (const x of theirs.filter((y) => y.type === 'node' && y.slot)) {
        // (under any part that shows that slot: its own, or one a variant draws in its place)
        const { back } = asPlaced(atProps(placed, e.with));
        const under = [...new Set((x.slots || [x.slot]).flatMap((sp) => kids.get(`${id}/${Object.keys(back).find((k) => back[k] === sp) || sp}`) || []))];
        if (!under.length) continue;
        if (lang.php) { gaps.push(`${partName(id)}: what it puts in ${placed.component}'s ${x.name} (a snippet takes no markup there)`); continue; }
        // under the instance's own condition (known), so an item repeats none of it
        const items = under.flatMap((k) => node(k, known, true)).filter(Boolean);
        if (!items.length) continue;
        for (let i = given.length - 1; i >= 0; i--) if (given[i][0] === x.name) given.splice(i, 1);
        given.push([x.name, { nodes: items }]);
      }
      // a component of the library's this one swaps into the placed one's swap that takes content (swapOf's `swapped`: a
      // select's options slot holding a calendar): that component, drawn as the swap's content, never its name
      for (const x of theirs.filter((y) => y.type === 'node' && y.swapped && !lang.php)) {
        // (each value by its key, the variant's over the base's, as derive's withKeys records them: a value given with no
        // key draws nothing, said; never by its name)
        const keysAt = (v) => keysStated(v.set, (v.add || {})[id], id, e.withKeys);
        const pairs = [[(e.with || {})[x.p.figma], keyOfSwap(e.withKeys, x.p.figma), e.withKeys], ...vs.map((v) => [(stated(v).w || {})[x.p.figma], keyOfSwap(keysAt(v), x.p.figma), keysAt(v)])].filter(([g]) => typeof g === 'string');
        const unkeyedHere = [...new Set(pairs.filter(([, k]) => !k).map(([g, , ks]) => `${g} (${unkeyedWhy(ks, x.p.figma)})`))];
        if (unkeyedHere.length) refuse(id, 'unkeyed', `${partName(id)}: ${x.name} given ${unkeyedHere.join(', ')}: not drawn there`);
        const keys = new Set(pairs.map(([, k]) => k).filter(Boolean));
        const dirs = (x.p.swaps || []).map((sp) => (sp.includes('/') ? `${id}/${sp.slice(0, sp.lastIndexOf('/'))}` : id));
        // (never a drawing alone, which givenOf passes by its name, so the placed one draws its mark where its own part
        // is read; drawn here under this one's hook, no reading found it)
        // (a drawing at one combination and a component at another: one value cannot be both a name and markup, so said,
        // the name kept; splicing it out lost the drawing where it is given)
        const drawn = [...keys].map((k) => Object.values(library).find((m) => m.figma && m.figma.key === k)).filter(Boolean);
        if (drawn.some(isDrawing) && !drawn.every(isDrawing)) { refuse(id, 'ambiguous', `${partName(id)}: ${x.name} given a drawing at one combination and a component at another (${drawn.map((m) => m.component).join(', ')}): the component not drawn there`); continue; }
        const under = [...parts.values()].filter((k) => dirs.includes(k.e.parent) && k.e.kind === 'instance' && placedOf(library, k.e) && !isDrawing(placedOf(library, k.e)) && !!k.e.key && keys.has(k.e.key));
        const items = under.flatMap((k) => node(k, known, 'swap')).filter(Boolean);
        if (!items.length) continue;
        for (let i = given.length - 1; i >= 0; i--) if (given[i][0] === x.name) given.splice(i, 1);
        given.push([x.name, { nodes: items }]);
      }
      // props only a pointer state gives the instance: one of its own (a definition item drawn hovered), or ones this
      // component's pointer state alone sets on it (a slider's item active at hover): no markup holds them, so a gap
      const ownAt = (w) => !!ownPointerOf(placed, w);
      // (one with a pseudo-class this component's sheet draws where nothing forwards it, to-code's drawnAsOf: no gap)
      const ownUndrawn = (w) => { const o = ownPointerOf(placed, w); return !!o && !placedPseudo(placed, o.v, settingsOf, settings); };
      // (its own pointer state at one of this component's is the browser's: hovering or focusing this one lands inside it
      // too; one this component's other props give it, or props its pointer state gives that no copy draws, are not)
      // (held to the same combination with its pointer state at rest, as pointerWithOf holds it: a prop another of this
      // one's props gives there, a compact spacing, is that prop's attribute)
      const restWith = (when) => { const d = variantDefaults(c), w = { ...d, ...when }; for (const k of Object.keys(when)) if (pointerAt(c, k, when[k])) w[k] = d[k]; return (expand(c, w)[id] || {}).with || {}; };
      const byMine = !copied.has(id) && vs.some((v) => pointerWords(c, v.when) && ((r) => Object.entries(stated(v).w).some(([k, w]) => !same(w, r[k]) && !ownAt({ [k]: w })))(restWith(v.when)));
      const gap = `${partName(id)} is given props only a pointer state draws: the stylesheet's, or frontend-build's to add`;
      if ((ownUndrawn(e.with) || vs.map(stated).some(({ w, when }) => ownUndrawn(w) && !pointerWords(c, when)) || byMine) && !gaps.includes(gap)) gaps.push(gap);
      for (const x of props.filter((y) => y.pass && y.pass.part === id && y.type !== 'value')) { const i = given.findIndex(([k]) => k === x.pass.to); if (i >= 0) given.splice(i, 1); given.push([x.pass.to, { code: ref(x.name) }]); }
      used.add(Object.keys(library).find((k2) => library[k2] === placed) || placed.component);
      return { placed: placed, folder: placedFolder(placed), attrs: given, hook: hook(id, copy), own: theirs.map((x) => x.name), ...(withParts && { parts: partsCode(id, e, copy), key: partSeg(c, id) }) };
    }
  };
  // a text entry: one input, its own value the Value text and its ::placeholder the Placeholder (to-code's entryOf)
  const input = () => {
    const ph = props.find((x) => x.input === 'placeholder'), dis = props.find((x) => x.native);
    // a snippet has no rest to carry the field's value to its input: it is the snippet's own, left out while empty
    const value = lang.php && props.find((x) => x.type === 'value');
    return { tag: 'input', control: true, attrs: [...hook('input'), ...(ph ? [['placeholder', { code: ref(ph.name) }]] : []), ...(value ? [['value', { code: ref(value.name), filled: true }]] : []), ...(dis ? [['disabled', { code: ref(dis.name), bool: true }]] : [])], children: [] };
  };
  // the root's hooks: each prop value an attribute (a boolean "true" or "false", as the sheet reads both defaults),
  // Disabled the control's own, a busy state the control's aria-disabled
  // (and a string prop carried as an attribute, `carried`, wherever it is given otherwise than its stated default (one at
  // its default is unstated, as a reading holds it; with none stated, whenever a value is passed), and only on a custom element, whose attributes are its own (HTML, any
  // attribute of no namespace: https://html.spec.whatwg.org/multipage/custom-elements.html#autonomous-custom-element);
  // never as a data- attribute (a class-named element's, or a name HTML takes), which a reading takes for an axis's value)
  const given = (x) => (x.default === undefined ? `${ref(x.name)} != null` : `${ref(x.name)} !== ${lang.str(x.default)}`);
  const hooks = [...props.filter((x) => x.attr).map((x) => [n.attr(x.key), x.type === 'boolean' ? { code: lang.php ? `${ref(x.name)} ? 'true' : 'false'` : `String(${x.name})` } : { code: ref(x.name) }]),
    ...(n.element ? props.filter((x) => x.carried && !n.attr(x.key).startsWith('data-')).map((x) => [n.attr(x.key), lang.php ? { code: ref(x.name), when: given(x) } : { code: `${given(x)} ? ${ref(x.name)} : undefined` }]) : []), ...modeAttrs('root')];
  const own = [];
  const ariaDisabled = (code) => ['aria-disabled', lang.php ? { code, bool: 'true' } : { code: jsx ? `${code} || undefined` : `(${code}) ? 'true' : null` }];
  // busy, a submit button is a plain one, so the form it is in is not sent either
  if (control && !role) own.push(['type', { code: busyCode ? (lang.php ? `(${busyCode}) ? 'button' : $type` : `${busyCode} ? "button" : type`) : ref('type') }]);
  const dis = props.find((x) => x.native);
  // (one in its ARIA role, an option outside a select: the role, its checked state aria-selected, disabled or busy
  // aria-disabled, code-standard rules 9 and 62)
  const checked = role && checkedKey(c) && props.find((x) => x.key === checkedKey(c));
  // (an option focusable by script, tabindex -1, so its Focus variant's :focus-visible can match; the arrow keys its holder's)
  if (role) own.push(['role', { lit: role }], ...(role === 'option' ? [[jsx ? 'tabIndex' : 'tabindex', { lit: '-1' }]] : []), ...(checked ? [['aria-selected', { code: lang.php ? `${ref(checked.name)} ? 'true' : 'false'` : `${checked.name} ? "true" : "false"` }]] : []));
  if (role === 'option') gaps.push(`its listbox's script moves focus and selection by the arrow keys, this one focusable by script alone (tabindex -1): APG listbox, knowledge/code/accessibility.md, *Composite widgets and roving tabindex*`);
  if (role && (dis || busyCode)) own.push(ariaDisabled([dis && ref(dis.name), busyCode && (dis ? `(${busyCode})` : busyCode)].filter(Boolean).join(' || ')));
  if (dis && control && !role) own.push(['disabled', { code: ref(dis.name), bool: true }]);
  // (its accessible name, its caller's (figma-standard rule 40): the control's aria-label, a caller's own aria-label where
  // none is given (the snippet takes it from $attrs, toSnippet), left out where neither is)
  const nameArg = props.find((x) => x.caller && !x.caller.part);
  if (nameArg && control) own.push(["aria-label", lang.php ? { code: ref(nameArg.name), when: `${ref(nameArg.name)} != null` } : { code: `${ref(nameArg.name)} ?? rest["aria-label"]` }]);
  if (busyCode && control) {
    if (!role) own.push(ariaDisabled(busyCode));
    gaps.push(`${busy.name}: say it in the page's status region as it starts and ends (knowledge/code/react.md, *The native element first*)`);
    // a server's markup has no handler to refuse the click: the page's script does, as a busy control is not disabled
    if (lang.php) gaps.push(`${busy.name}: the page's script refuses the click while aria-disabled is "true", as a busy control stays enabled`);
  }
  const children = (kids.get('root') || []).flatMap((k) => node(k)).filter(Boolean);
  // an override a placed component has no prop for: the markup cannot pass it (only the outermost such part is named)
  const ancestors = (id) => { const out = []; for (let up = (at(c, id) || {}).parent; up && up !== 'root'; up = (at(c, up) || {}).parent) out.push(up); return out; };
  { const placed = (name, key) => placedOf(library, { component: name, key });
    // (a part inside one no prop passes as a whole is said once, as that part; one the component exposes, as its own)
    for (const part of partsOf(c).values()) {
      const u = !carried.has(part.id) && unexposed(c, part.id, placed);
      if (!u || ancestors(part.id).some((up) => /^(exposed-)?part$/.test(String(unexposed(c, up, placed))))) continue;
      gaps.push(/^exposed/.test(u) ? `${partName(part.id)}: inside ${partName(overrideHost(c, part.id))}, which exposes it in Figma: forward its props` : `${partName(part.id)}: drawn here inside ${partName(overrideHost(c, part.id))}, which has no prop for it — an override frontend-build adds, or a prop to give that component`);
    } }
  if (!control && !entry) gaps.push(`its element and role: a ${n.element ? 'custom element' : inline ? 'span' : 'div'} until frontend-build says what it is (code-standard rule 8)`);
  if (!entry && entryProps(c).ph) gaps.push('a field drawn with a Placeholder and no Value text: its <input>, and its text the input\'s ::placeholder (to-code reads a text entry from the two texts)');
  for (const x of props) if (x.type === 'event') gaps.push(`${x.name}: when it fires, frontend-build's to wire (taken here, so it reaches no element)`);
  for (const x of props) if (x.type === 'number') gaps.push(`${x.name}: what the number does`);
  for (const x of props.filter((y) => y.renamed && y.renamed !== 'role')) gaps.push(x.callerName ? `${x.name}: Figma's ${x.p.figma || x.renamed} shares its name with the accessible name its caller gives (figma-standard rule 40), so it is ${x.name} here` : `${x.name}: Figma's ${x.p.figma || x.renamed} is an HTML attribute's name, so it is ${x.name} here; name it for what it means`);
  // (a snippet's caller is made to give no name by any type: each said, as what it does no design says)
  if (lang.php) for (const x of names) gaps.push(`${x.name}: ${x.part ? `${partName(x.part)}'s accessible name, passed down as its ${x.passes}` : 'its accessible name, its caller\'s to give'} (figma-standard rule 40); nothing here requires it`);
  // (a group named by its visible title: aria-labelledby that part, by an id each drawing makes its own (`titleId`: dom.js
  // uid, React's useId, PHP's random_bytes), so two on a page never share one; code-standard rule 9)
  const title = role === 'group' && titlePartOf(c), titleHook = title && hook(title.id)[0];
  const titleNode = titleHook && (function find(list) { for (const x of list || []) { const y = x.node || x; if ((y.attrs || []).some(([k, v]) => k === titleHook[0] && v && v.lit === titleHook[1].lit)) return y; const z = find(y.children); if (z) return z; } return null; })(children);
  if (titleNode) { titleNode.attrs.push(['id', { code: ref('titleId') }]); own.push(['aria-labelledby', { code: ref('titleId') }]); }
  return { n, props, gaps, unsaid, hooks, own, children, control, typed: !!control && !role, entry, busy: busyCode, inline, placed: [...used].sort(), titled: !!titleNode, iconOnly: iconOnlyOf(c) && !nameArg, modeNames: new Set(modeAttrs('root').map(([k]) => k)) };
}

/* ── React ───────────────────────────────────────────────────────────── */

const tsType = (x) => (x.type === 'enum' ? x.values.map(str).join(' | ') : x.type === 'boolean' ? 'boolean' : x.type === 'number' ? 'number' : x.type === 'node' ? 'ReactNode' : x.type === 'event' ? '() => void' : 'string');
// (a string or number with no default said: none written, unsaidOf's gap)
const litOf = (x) => (x.type === 'node' || x.type === 'event' || x.type === 'value' || (['string', 'number', 'boolean'].includes(x.type) && x.default === undefined) ? null : x.type === 'boolean' ? String(x.default === true) : x.type === 'number' ? String(Number(x.default)) : str(x.default));

/* A text's words one block per paragraph (rules.mjs PARAGRAPH_BREAK, the one splitter), as each language spells it:
   the words' expression split, each paragraph a span the sheet lays out as a block (data-paragraph). */
// (words of its own split as they are generated, a list of literals)
const paragraphsJs = (w) => (w.code !== undefined ? `String(${w.code} ?? '').split(${PARAGRAPH_BREAK})` : `[${String(w.lit).split(PARAGRAPH_BREAK).map((x) => str(x)).join(', ')}]`);
// (a string PCRE cannot read as UTF-8 kept whole rather than dropped)
const paragraphsPhp = (w) => (w.code !== undefined ? `(preg_split(${phpStr(`/${PARAGRAPH_BREAK.source.replace(/\\u([0-9a-f]{4})/gi, '\\x{$1}')}/u`)}, (string) (${w.code} ?? '')) ?: [(string) (${w.code} ?? '')])` : `[${String(w.lit).split(PARAGRAPH_BREAK).map((x) => phpStr(x)).join(', ')}]`);

function jsxOf(item, depth) {
  const pad = '  '.repeat(depth);
  if (item.comment) return `${pad}{/* ${said(item.comment)} */}`;
  // an either-or is bracketed, or the && after it would bind to its last term alone
  if (item.when) return `${pad}{${/\|\|/.test(item.when) ? `(${item.when})` : item.when} && (\n${jsxOf(item.node, depth + 1)}\n${pad})}`;
  if (item.code !== undefined) return `${pad}{${item.code}}`;
  if (item.lit !== undefined) return `${pad}{${str(item.lit)}}`;
  if (item.paragraphs) return `${pad}{${paragraphsJs(item.paragraphs)}.map((p, i) => <span key={i} data-paragraph="">{p}</span>)}`;
  const attr = ([k, v]) => (v.nodes ? ` ${k}={<>\n${v.nodes.map((x) => jsxOf(x, depth + 2)).join('\n')}\n${pad}  </>}` : v.lit === true ? ` ${k}` : typeof v.lit === 'boolean' || typeof v.lit === 'number' ? ` ${k}={${v.lit}}` : v.lit !== undefined ? ` ${k}=${/^[^"{}<>&\\\n\r\t]*$/.test(v.lit) ? str(v.lit) : `{${str(v.lit)}}`}` : ` ${k}={${v.code}}`);
  if (item.placed) {
    // its class and its layer name; data-part is the element's own, and a placed component renders its own root
    const own = item.hook.filter(([k]) => k === 'className' || k === 'data-figma-name' || (k.startsWith('data-') && k !== 'data-part'));
    return `${pad}<${pascal(codeName(item.placed))}${own.map(attr).join('')}${item.attrs.map(attr).join('')} />`;
  }
  const open = `<${item.tag}${(item.spread || '')}${item.attrs.map(attr).join('')}`;
  if (item.tag === 'input' || !item.children.length) return `${pad}${open}${item.tag === 'input' ? ' />' : `></${item.tag}>`}`;
  const inline = item.children.length === 1 && (item.children[0].code !== undefined || item.children[0].lit !== undefined || !!item.children[0].paragraphs);
  if (inline) return `${pad}${open}>${jsxOf(item.children[0], 0)}</${item.tag}>`;
  if (item.joined) return `${pad}${open}>${item.children.map((x) => jsxOf(x, 0)).join('')}</${item.tag}>`;
  return `${pad}${open}>\n${item.children.map((x) => jsxOf(x, depth + 1)).join('\n')}\n${pad}</${item.tag}>`;
}

/* The React component: its own props typed and documented, the root element's other props, its ref and its events
   passed through, the root's hooks, the parts, the generated sheet imported. */
export function toReact(c, folder, { naming, library = {}, stylesheet = null, settings = HOUSE, settingsOf = null } = {}) {
  const name = pascal(codeName(c));
  // (a token the build writes per collection, by the collection the contract records: to-code withTokenNames)
  const { out: t, missing } = withTokenNames(c, settings, () => build(c, folder, { naming, library, jsx: true, settings, settingsOf }));
  // (and a token it could not name, a gap the markup's header says, as the sheet's does)
  t.gaps.push(...missingSaid(c.component, missing));
  const own = t.props.filter((x) => x.type !== 'value');
  // the element the rest of the props reach: the control, the field's input, else the root
  const target = t.entry ? 'input' : t.control || (t.inline ? 'span' : 'div');
  const placed = t.placed;
  const root = { tag: t.entry ? 'div' : target, attrs: [], children: t.children };
  const cls = ['className', { code: `cx(${str(t.n.root.slice(1))}, className)` }];
  if (t.entry) {
    root.attrs = [cls, ['style', { code: 'style' }], ...t.hooks];
    const fill = (x) => (x.tag === 'input' ? Object.assign(x, { spread: ' {...rest}' }) : (x.node && fill(x.node), (x.children || []).forEach(fill)));
    root.children.forEach(fill);
  } else {
    root.spread = ' {...rest}';
    root.attrs = [...t.own, cls, ...t.hooks, ...(t.busy ? [['onClick', { code: `${t.busy} ? undefined : onClick` }]] : [])];
  }
  const doc = (x) => {
    const what = x.caller ? (x.caller.part ? `${partName(x.caller.part)}'s accessible name, passed down as its ${x.caller.passes} (figma-standard rule 40).` : 'Its accessible name, the control\'s aria-label (figma-standard rule 40).') : x.type === 'icon' ? 'The icon\'s name.' : x.type === 'node' ? 'What a caller puts here.' : x.busy && x.busy.length ? `${x.busy.map(str).join(' or ')} keeps the control focusable and refuses its action.` : '';
    return `  /** ${said(`${what ? `${what} ` : ''}${litOf(x) != null ? `@default ${litOf(x)}` : ''}`.trim())} */`.replace('  /**  */', '').replace(/ \*\/$/, ' */').replace('/** @', '/** @');
  };
  const lines = [`/* ${BANNER} */`, ...(t.gaps.length ? ['/*', ...[...new Set(t.gaps)].map((g) => ` * frontend-build: ${said(g)}`), ' */'] : []),
    `import type { ComponentPropsWithRef${own.some((x) => x.type === 'node') ? ', ReactNode' : ''} } from 'react';`,
    ...(t.titled ? [`import { useId } from 'react';`] : []),
    ...placed.map((p) => `import { ${pascal(codeName(library[p]))} } from '../${placedFolder(library[p])}/${placedFolder(library[p])}';`),
    ...(stylesheet ? [`import ${str(stylesheet)};`] : []),
    '',
    `const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ');`,
    '',
    ...(own.length ? [
      `type Own = {`,
      // (an accessible name its caller gives, figma-standard rule 40, is required: no default, the caller's to give)
      ...own.flatMap((x) => [doc(x), `  ${x.name}${x.caller ? '' : '?'}: ${tsType(x)};`].filter((l) => l.trim())),
      `};`,
      '',
      `export type ${name}Props = Own & Omit<ComponentPropsWithRef<${str(target)}>, keyof Own>${t.iconOnly ? ` & { 'aria-label': string }` : ''};`,
    ] : [`export type ${name}Props = ComponentPropsWithRef<${str(target)}>${t.iconOnly ? ` & { 'aria-label': string }` : ''};`]),
    '',
    `export function ${name}({ ${[...own.map((x) => (x.type === 'event' ? `${x.name}: _${x.name}` : litOf(x) == null ? x.name : `${x.name} = ${litOf(x)}`)), ...(t.typed ? ['type = "button"'] : []), 'className', ...(t.entry ? ['style'] : []), ...(t.busy && !t.entry ? ['onClick'] : []), '...rest'].join(', ')} }: ${name}Props) {`,
    ...(t.titled ? ['  const titleId = useId();'] : []),
    `  return (`,
    jsxOf(root, 2),
    `  );`,
    `}`];
  return lines.join('\n').replace(/\n\n+/g, '\n\n') + '\n';
}

/* ── web components ──────────────────────────────────────────────────── */

const fnOf = (c) => `render${pascal(codeName(c))}`;
function hOf(item, depth) {
  const pad = '  '.repeat(depth);
  if (item.comment) return `${pad}/* ${said(item.comment)} */ null`;
  if (item.when) return `${pad}(${item.when}) && ${hOf(item.node, depth).trimStart()}`;
  if (item.code !== undefined) return `${pad}${item.code}`;
  if (item.lit !== undefined) return `${pad}${str(item.lit)}`;
  if (item.paragraphs) return `${pad}${paragraphsJs(item.paragraphs)}.map((p) => h('span', { 'data-paragraph': '' }, p))`;
  const obj = (list) => `{ ${list.map(([k, v]) => `${IDENT.test(k) ? k : str(k)}: ${v.nodes ? `[${v.nodes.map((x) => hOf(x, 0)).join(', ')}]` : v.lit !== undefined ? str(v.lit) : v.code}`).join(', ')} }`;
  // (a placed part as its holder sets it, `parts` by its data-part name: dom.js placed; the rest, dressed)
  const seg = (list) => (list.find(([k]) => k === 'data-part') || [])[1];
  const key = (list) => `parts[${str(seg(list).lit)}]`;
  // (a numbered copy by its own name: it shares its first's data-part, but a holder may set each apart)
  if (item.placed) return seg(item.hook) ? `${pad}placed(${item.key ? `parts[${str(item.key)}]` : key(item.hook)}, ${fnOf(item.placed)}, ${obj(item.attrs)}, ${obj(item.hook)}${item.parts ? `, ${item.parts}` : ''})` : `${pad}${fnOf(item.placed)}(${obj(item.attrs)}, ${obj(item.hook)}${item.parts ? `, ${item.parts}` : ''})`;
  // (`lead`: what a holder's own attributes override, written before them: the component's own variable modes, which an
  // instance's mode, set by the component placing it (the host), replaces, as Figma's instance override does)
  const lead = (item.lead || []).length ? `${obj(item.lead).slice(2, -2)}, ` : '';
  // (a holder's null for one of them, a mode it sets only in some variants, leaves the component's own standing: the host
  // spread without its nulls where something leads)
  const spread = lead && item.spread ? item.spread.replace(/\.\.\.host\b/, '...Object.fromEntries(Object.entries(host).filter(([, v]) => v != null))') : item.spread;
  const attrs = spread ? `{ ${lead}${spread}${item.attrs.length ? `, ${obj(item.attrs).slice(2, -2)}` : ''} }` : obj(item.attrs);
  if (!item.children.length) return `${pad}h(${str(item.tag)}, ${attrs})`;
  return `${pad}h(${str(item.tag)}, ${attrs},\n${item.children.map((x) => hOf(x, depth + 1)).join(',\n')})`;
}

/* The web component's markup, as a function that builds it: the host carries the variant, the native control inside
   it the behaviour (code-standard rule 8), the rest of the props given it reach the control, and every value is an
   attribute's text or a text node (dom.js `h`), never parsed as HTML. No class is registered: a visual or native
   interactive component is markup and its stylesheet (knowledge/code/web-components.md). */
/* Everything the generated markup leaves unwritten as no source states it: unsaidOf's, and each refusal the drawing meets
   (`ambiguous`: two values and nothing saying which), as build says them in the file's gap list. One list for the file
   and for eval.mjs's count (`unsaid`), so the two never disagree. Tested by test-to-markup.mjs. */
export function unsaidIn(c, { library = {}, settings = HOUSE } = {}) {
  const { out: t } = withTokenNames(c, settings, () => build(c, c.folder || 'x', { naming: { kind: 'element', prefix: 'ds-' }, library, jsx: false, settings }));
  return t.unsaid.map(({ at, kind, why }) => ({ at, kind, why }));
}
export function toElement(c, folder, { naming, library = {}, settings = HOUSE, settingsOf = null } = {}) {
  // (a token the build writes per collection, by the collection the contract records: to-code withTokenNames)
  const { out: t, missing } = withTokenNames(c, settings, () => build(c, folder, { naming, library, jsx: false, settings, settingsOf }));
  // (and a token it could not name, a gap the markup's header says, as the sheet's does)
  t.gaps.push(...missingSaid(c.component, missing));
  const tag = t.n.root;
  const own = t.props.filter((x) => x.type !== 'value');
  const placed = t.placed;
  let host;
  // a busy control is not given its click (React's onClick guard, the same): h() adds no listener for a null
  const guard = t.control && t.busy ? [['onClick', { code: `(${t.busy}) ? null : onClick` }]] : [];
  const lead = t.hooks.filter(([k]) => t.modeNames.has(k)), hooks = t.hooks.filter(([k]) => !t.modeNames.has(k));
  if (t.control) host = { tag, lead, attrs: hooks, spread: '...host', children: [{ tag: t.control, spread: '...rest', attrs: [...t.own, ...guard], children: t.children }] };
  else if (t.entry) {
    host = { tag, lead, attrs: hooks, spread: '...host', children: t.children };
    const fill = (x) => (x.tag === 'input' ? Object.assign(x, { spread: '...rest' }) : (x.node && fill(x.node), (x.children || []).forEach(fill)));
    host.children.forEach(fill);
  } else host = { tag, lead, attrs: hooks, spread: '...rest, ...host', children: t.children };
  const attrsSaid = own.filter((x) => x.attr).map((x) => `${t.n.attr(x.key)}${x.type === 'enum' ? ` (${x.values.map(str).join(' | ')}, default ${str(x.default)})` : ` ("true" | "false", default "${x.default}")`}`);
  const body = `dressed(parts, ${hOf(host, 1).trimStart()})`;
  // the design prop each argument answers to, by the design's own name, as Code Connect states it: a yes-or-no, a text,
  // a number or a slot (an enum is named by its values, a swap by the layers it swaps)
  // (a swap, as Code Connect's figma.instance says it: the design's instance prop and the layers it swaps, where one
  // argument answers to one swap; an icon merged from a swap per size answers to each, a list of them by contract key)
  // (a slot, by its name with the settings and preferred instances (and their kinds) the design gives it, Figma's own that
  // code has no word for: what the module says it answers to, read back as that slot, from-code labelSlots)
  const swapSaid = (x) => ({ instance: x.p.figma, swaps: x.p.swaps || [] });
  const answerOf = (x) => (x.merged ? (x.merged.every((y) => y.p && y.p.type === 'instance' && y.p.figma && (y.p.swaps || []).length) ? x.merged.map((y) => ({ ...swapSaid(y), key: y.key })) : null)
    : x.p.type === 'instance' ? swapSaid(x)
    : x.p.type === 'slot' && SLOT_SAID.some((f) => x.p[f]) ? { slot: x.p.figma, ...Object.fromEntries(SLOT_SAID.filter((f) => x.p[f]).map((f) => [f, x.p[f]])) }
    : x.p.figma);
  const answers = Object.fromEntries(t.props.filter((x) => ['boolean', 'string', 'number', 'value', 'node', 'icon'].includes(x.type) && x.p && x.p.figma)
    .map((x) => [x.name, answerOf(x)]).filter(([, v]) => typeof v === 'string' || Array.isArray(v) || (v && (v.slot || (v.swaps || []).length))));
  const glyphs = glyphKeys(c, library);
  const rings = ringKeys(c, settings);
  // each argument renamed off an HTML attribute's name or a reserved word (propsOf: typeOption for the contract's type), by
  // the contract key it stands for: what a reading keys that argument by (from-code declaredKeys)
  const renamed = Object.fromEntries(t.props.filter((x) => x.renamed && x.name !== x.key).map((x) => [x.name, x.key]));
  return [`/* ${BANNER} */`, ...(t.gaps.length ? ['/*', ...[...new Set(t.gaps)].map((g) => ` * frontend-build: ${said(g)}`), ' */'] : []),
    `import { ${['h', 'dressed', ...['placed'].filter((f) => new RegExp(`\\b${f}\\(`).test(body)), ...(t.titled ? ['uid'] : [])].join(', ')} } from '../dom.js';`,
    // (a variant that places a sibling of its own set calls this file's own function: no import of itself)
    ...placed.filter((p) => !isSelf(library[p], c)).map((p) => `import { ${fnOf(library[p])} } from '../${placedFolder(library[p])}/${placedFolder(library[p])}.js';`),
    '',
    `/**`,
    ` * ${said(`<${tag}>${attrsSaid.length ? `: ${attrsSaid.join('; ')}` : ''}.`)}`,
    ` * The first argument's other values reach the ${t.control ? `<${t.control}>` : t.entry ? '<input>' : 'host'}; the second's, the host (a holder's hook); the third, what a holder sets inside it, by part name (dom.js dressed and placed).`,
    ...(t.iconOnly ? [` * It draws no words: give it its name, its "aria-label" (code-standard rule 18).`] : []),
    ` */`,
    `export function ${fnOf(c)}({ ${[...own.map((x) => (x.type === 'event' ? `${x.name}: _${x.name}` : litOf(x) == null ? x.name : `${x.name} = ${litOf(x)}`)), ...(t.typed ? ['type = "button"'] : []), ...(guard.length ? ['onClick'] : []), '...rest'].join(', ')} } = {}, host = {}, parts = {}) {`,
    ...(t.titled ? ['  const titleId = uid();'] : []),
    `  return ${body};`,
    `}`, '',
    // which design component it draws, by the design's own name and key: what a reading of the code names it, and an
    // instance of it (from-code codeFigma, codeKeys), each prop's (codeFigma's props, propNames) and each renamed argument's
    // contract key (declaredKeys)
    `export const figma = ${str({ component: c.component, ...(c.figma && c.figma.key && { key: c.figma.key }), ...(Object.keys(answers).length && { props: answers }), ...(Object.keys(glyphs).length && { glyphs }), ...(Object.keys(rings).length && { rings }), ...(Object.keys(renamed).length && { renamed }) })};`, ''].join('\n');
}

/* The design layer each box draws as its focus ring, where code draws it as the box's outline (to-code's ringOf), which
   holds no layer, key or name of its own: by box id, that layer's key and its name where it has one, as Code Connect
   connects a code element to its layer. Found as ringOf finds a ring, among the layers a focus variant adds; a box two
   layers (or one layer under two names) ring says neither; a name one variant gives and another leaves out is said. What a reading of the code keys and names each ring read
   from an outline by (from-code placeRings), never the design's. Tested by test-to-markup.mjs. */
export function ringKeys(c, settings = undefined) {
  const out = {};
  for (const v of c.variants || []) {
    const a = { ...(c.anatomy || {}), ...(v.add || {}) };
    for (const [k, e] of Object.entries(v.add || {})) {
      if (!e || !ringOf(c, v.when || {}, k, e, a, settings)) continue;
      // (one key named in any variant that adds it: that name; two names, or two keys, say nothing)
      const was = out[e.parent];
      if (was === null) continue;
      if (was && (was.key !== k || (was.name && e.name && was.name !== e.name))) { out[e.parent] = null; continue; }
      out[e.parent] = { key: k, ...((e.name || (was && was.name)) && { name: e.name || was.name }) };
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, x]) => x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/* What Figma gives a slot beside its name that code has no word for (its settings, preferred instances and their kinds):
   what a module's label says of a slot it answers to (toElement's answers, from-code labelSlots). */
export const SLOT_SAID = ['settings', 'preferred', 'preferredTypes'];

/* The design components a module draws by name, as marks (an icon set's glyphs: a component the library holds none
   of, or holds as a drawing alone, isDrawing), each by its name to its key: in the base, a variant's added layers and
   a variant's swap. A name drawn under two keys, or keyed and keyless, says neither. What a reading of the code takes
   each mark to be, an instance of that component (from-code's labelGlyphs), as Code Connect connects each icon to its
   own component. Tested by test-to-markup.mjs. */
export function glyphKeys(c, library = {}) {
  const out = {};
  // (a placement with no key is one of its own: beside a keyed one of that name, neither is said)
  const put = (name, key) => { if (typeof name !== 'string' || !name) return; const k = key || ''; out[name] = name in out && out[name] !== k ? null : k; };
  const mark = (e) => { const m = placedOf(library, e); return !m || isDrawing(m); };
  for (const e of [...Object.values(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.values(v.add || {}))]) if (e && e.kind === 'instance' && mark(e)) put(e.component, e.key);
  for (const x of swapsOf(c)) if (mark(x)) put(x.component, x.key);
  return Object.fromEntries(Object.entries(out).filter(([, k]) => k).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/* The one helper every component's markup is built with: an element, its attributes and its children, nothing parsed
   as HTML (knowledge/code/web-components.md, *Rendering once, updating in place*). A null or false attribute or child
   is left out, true is an attribute with no value, a function on an on- name is a listener. */
export const DOM = `/* ${BANNER} */
/* An id unique to this page's drawings, for an attribute that names another element (aria-labelledby). */
let next = 0;
export const uid = () => \`ds-id-\${++next}\`;
export function h(tag, attrs = {}, ...children) {
  // (a vector's drawing and an icon's stored one, its svg and what it holds, in SVG's namespace: an svg made as HTML draws nothing)
  const e = ${JSON.stringify(SVG_TAGS)}.includes(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (typeof v === 'function' && /^on[A-Z]/.test(k)) e.addEventListener(k === 'onDoubleClick' ? 'dblclick' : k.slice(2).toLowerCase(), v);
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...children.flat(Infinity).filter((x) => x != null && x !== false && x !== true));
  return e;
}

/* A component's parts as its holder sets them (its render function's third argument, \`parts\`, by data-part name), on
   the element it built: each part taken away (hidden), another component drawn in its place (render, given props and
   parts), its words (content), attributes added (attrs), layers it has no part for added (add: each at its place). Not inside a placed component (an element of its own, ds-x),
   which takes its entry where it is placed (placed), nor a slot's content, the caller's. */
export function dressed(parts, root) {
  if (!parts || !Object.keys(parts).length) return root;
  // (its own root, by the name '')
  if (parts['']) dress(parts[''], root);
  const walk = (e) => {
    for (const k of [...e.children]) {
      const p = parts[k.getAttribute('data-part')];
      if (k.tagName.includes('-')) continue;
      if (p && p.hidden) { k.remove(); continue; }
      // (given the part's own names, its data-part and Figma name; never the mark's icon, modes or aria-hidden, the old drawing's; the design's own modes, p.host)
      if (p && p.render) { k.replaceWith(p.render(p.props || {}, { ...Object.fromEntries(['data-part', 'data-figma-name'].filter((a) => k.hasAttribute(a)).map((a) => [a, k.getAttribute(a)])), ...p.host }, p.parts || {})); continue; }
      if (p) dress(p, k);
      if (!k.hasAttribute('data-slot')) walk(k);
    }
  };
  walk(root);
  return root;
}
/* A placed component's part the same, its own props and parts given to it over what this one gives (own). */
export function placed(p, render, props, host, own = {}) {
  if (!p) return render(props, host, own);
  if (p.hidden) return null;
  if (p.render) return p.render(p.props || {}, { ...host, ...p.host }, p.parts || {});
  return dress(p, render({ ...props, ...p.props }, host, merge(own, p.parts)));
}
function dress(p, e) {
  // (words given a text drawn one block per paragraph, split as its own words are)
  if (p.content !== undefined) {
    if ([...e.children].some((x) => x.hasAttribute('data-paragraph'))) e.replaceChildren(...String(p.content ?? '').split(${PARAGRAPH_BREAK}).map((x) => h('span', { 'data-paragraph': '' }, x)));
    else e.textContent = p.content;
  }
  for (const { at, node } of p.add || []) e.insertBefore(node, e.children[at] || null);
  for (const [k, v] of Object.entries(p.attrs || {})) if (v == null || v === false) e.removeAttribute(k); else e.setAttribute(k, v === true ? '' : String(v));
  return e;
}
function merge(a = {}, b = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = out[k] && !v.render && !v.hidden ? { ...out[k], ...v, props: { ...out[k].props, ...v.props }, parts: merge(out[k].parts, v.parts) } : v;
  return out;
}
`;

/* ── a Kirby snippet ─────────────────────────────────────────────────── */

/* The web component's markup as a server writes it: one snippet, `snippet('<prefix>/<folder>', [...])`, as
   frontend-build's scaffold registers it, with the elements, attributes and text the web component builds (the test
   holds the two to one tree), every value through Kirby's esc() for where it lands (skills/kirby-cms, *Security*), a
   slot Kirby's own, and what a caller adds to the control in `attrs` and to the host in `host`, through the scaffold's
   `<prefix>_attrs()`. */
const PHPVAR = /^[A-Za-z_]\w*$/;
const snippetBase = (naming) => String(naming.prefix || '').replace(/-$/, '');
const phpLit = (v) => (typeof v === 'boolean' || typeof v === 'number' ? String(v) : phpStr(v));
// (a string or number with no default said: null, PHP's none, unsaidOf's gap; a field's value '', an input's own)
const phpDefault = (x) => (x.type === 'boolean' && x.default !== undefined ? String(x.default === true) : x.type === 'value' ? "''" : x.default === undefined ? 'null' : x.type === 'number' ? String(Number(x.default)) : phpStr(x.default));
// an attribute's literal as it stands where nothing in it can be read as markup or code, else through esc()
const attrLit = (v) => (/^[A-Za-z0-9 _.:/-]*$/.test(v) ? v : `<?= esc(${phpStr(v)}, 'attr') ?>`);

function phpOf(item, depth, base) {
  const pad = '  '.repeat(depth);
  if (item.comment) return `${pad}<?php /* ${said(item.comment)} */ ?>`;
  if (item.when) return `${pad}<?php if (${item.when}): ?>\n${phpOf(item.node, depth + 1, base)}\n${pad}<?php endif ?>`;
  if (item.code !== undefined) return `${pad}<?= ${item.raw ? item.code : `esc(${item.code})`} ?>`;
  if (item.lit !== undefined) return `${pad}<?= esc(${phpStr(item.lit)}) ?>`;
  if (item.paragraphs) return `${pad}<?php foreach (${paragraphsPhp(item.paragraphs)} as $__paragraph): ?><span data-paragraph><?= esc($__paragraph) ?></span><?php endforeach ?>`;
  const pairs = (list) => list.map(([k, v]) => `${phpStr(k)} => ${v.lit !== undefined ? phpLit(v.lit) : v.code}`).join(', ');
  // (the project's own icon component, called as its markup says: projectIcons)
  if (item.snippet) return `${pad}<?php snippet(${phpStr(item.snippet)}, [${pairs(item.args)}]) ?>`;
  if (item.placed) {
    // its own props by name; anything else (an aria-label, a field's value) reaches its control through its attrs
    const own = item.attrs.filter(([k]) => item.own.includes(k)), rest = item.attrs.filter(([k]) => !item.own.includes(k));
    const data = [...(own.length ? [pairs(own)] : []), ...(rest.length ? [`'attrs' => [${pairs(rest)}]`] : []), `'host' => [${pairs(item.hook)}]`];
    return `${pad}<?php snippet(${phpStr(`${base}/${item.folder}`)}, [${data.join(', ')}]) ?>`;
  }
  const attr = ([k, v]) => (v.bool === true ? `<?= ${v.code} ? ' ${k}' : '' ?>`
    : v.bool ? `<?= ${v.code} ? ' ${k}="${v.bool}"' : '' ?>`
    : v.filled ? `<?= ${v.code} !== '' ? ' ${k}="' . esc(${v.code}, 'attr') . '"' : '' ?>`
    : v.when ? `<?= ${v.when} ? ' ${k}="' . esc(${v.code}, 'attr') . '"' : '' ?>`
    : v.lit !== undefined ? ` ${k}="${attrLit(String(v.lit))}"` : ` ${k}="<?= esc(${v.code}, 'attr') ?>"`);
  const open = `<${item.tag}${item.attrs.map(attr).join('')}${item.spread ? `<?= ${item.spread} ?>` : ''}>`;
  if (item.tag === 'input') return `${pad}${open}`;
  if (!item.children.length) return `${pad}${open}</${item.tag}>`;
  const inline = item.children.length === 1 && (item.children[0].code !== undefined || item.children[0].lit !== undefined || !!item.children[0].paragraphs);
  if (inline) return `${pad}${open}${phpOf(item.children[0], 0, base)}</${item.tag}>`;
  // (words cut into runs, `joined`: written with nothing between them, as a line break there would be a space on the page)
  if (item.joined) return `${pad}${open}${item.children.map((x) => phpOf(x, 0, base)).join('')}</${item.tag}>`;
  return `${pad}${open}\n${item.children.map((x) => phpOf(x, depth + 1, base)).join('\n')}\n${pad}</${item.tag}>`;
}

export function toSnippet(c, folder, { naming, library = {}, settings = HOUSE, settingsOf = null } = {}) {
  const t = build(c, folder, { naming, library, jsx: false, lang: PHP, settings, settingsOf });
  const base = snippetBase(naming), tag = t.n.root;
  // a slot is Kirby's ($slots), an event no server's: the rest are the snippet's variables
  const own = t.props.filter((x) => x.type !== 'event' && x.type !== 'node');
  for (const x of own) if (!PHPVAR.test(x.name)) throw new Error(`${c.component}: ${str(x.name)} is not a name PHP can use`);
  let host;
  if (t.control) host = { tag, attrs: t.hooks, spread: '$hostAttrs', children: [{ tag: t.control, spread: '$restAttrs', attrs: t.own, children: t.children }] };
  else if (t.entry) {
    host = { tag, attrs: t.hooks, spread: '$hostAttrs', children: t.children };
    const fill = (x) => (x.tag === 'input' ? Object.assign(x, { spread: '$restAttrs' }) : (x.node && fill(x.node), (x.children || []).forEach(fill)));
    host.children.forEach(fill);
  } else host = { tag, attrs: t.hooks, spread: '$restAttrs', children: t.children };
  const attrsSaid = own.filter((x) => x.attr).map((x) => `${t.n.attr(x.key)}${x.type === 'enum' ? ` (${x.values.map(str).join(' | ')}, default ${str(x.default)})` : ` ("true" | "false", default "${x.default}")`}`);
  const slots = t.props.filter((x) => x.type === 'node').map((x) => x.name);
  const takes = t.control ? `<${t.control}>` : t.entry ? '<input>' : 'host';
  return ['<?php', `/* ${BANNER} */`, ...(t.gaps.length ? ['/*', ...[...new Set(t.gaps)].map((g) => ` * frontend-build: ${said(g)}`), ' */'] : []),
    '/**',
    ` * ${said(`<${tag}>${attrsSaid.length ? `: ${attrsSaid.join('; ')}` : ''}.`)}`,
    ` * $attrs reach the ${takes}; $host, the host (a holder's hook).${slots.length ? ` Slots: ${said(slots.join(', '))}.` : ''}`,
    ...(t.iconOnly ? [` * It draws no words: give it its name, 'aria-label' in $attrs (code-standard rule 18).`] : []),
    ' */',
    // (the accessible name, its caller's (figma-standard rule 40): a caller's own aria-label in $attrs where none is given,
    // taken out of what is spread, so the attribute is written once)
    ...own.map((x) => `$${x.name} = $${x.name} ?? ${x.caller && !x.caller.part && t.control ? "($attrs['aria-label'] ?? null)" : phpDefault(x)};`),
    ...(t.typed ? ["$type = $type ?? 'button';"] : []),
    ...(t.titled ? ["$titleId = 'ds-' . bin2hex(random_bytes(4));"] : []),
    t.control || t.entry ? `$restAttrs = ${base}_attrs(${own.some((x) => x.caller && !x.caller.part) && t.control ? "array_diff_key($attrs ?? [], ['aria-label' => true])" : '$attrs ?? []'});` : `$restAttrs = ${base}_attrs(array_merge($attrs ?? [], $host ?? []));`,
    ...(t.control || t.entry ? [`$hostAttrs = ${base}_attrs($host ?? []);`] : []),
    '?>',
    phpOf(host, 0, base), ''].join('\n');
}

/* The gallery's story file (frontend-build's scaffold): the controls the gallery renders the real snippet with (propsOf,
   under the component's settings, as its snippet is written), each at its default; what a server cannot be handed there (a slot, an event) is left out, as the stories leave it out. */
export function toGallery(c, { library = {}, settings = HOUSE } = {}) {
  const props = propsOf(c, library, PHP, settings).filter((x) => x.type !== 'event' && x.type !== 'node');
  const control = (x) => (x.type === 'enum' ? `['type' => 'select', 'options' => [${x.values.map(phpStr).join(', ')}], 'default' => ${phpDefault(x)}]`
    : x.type === 'boolean' ? `['type' => 'boolean', 'default' => ${phpDefault(x)}]`
    : `['type' => 'text', 'default' => ${x.type === 'number' && x.default !== undefined ? phpStr(phpDefault(x)) : phpDefault(x)}]`);
  const api = (x) => (x.type === 'enum' ? x.values.join(' · ') : x.type === 'boolean' ? 'true · false' : x.type === 'icon' ? "the icon's name" : x.type === 'value' ? "the field's value" : x.type === 'number' ? 'a number' : 'text');
  const tier = (controlOf(c) && !boundRoleOf(controlOf(c))) || entryOf(c) ? 'Native interactive' : 'Visual';
  return ['<?php', `/* ${BANNER} */`, 'return [',
    `    'title'    => ${phpStr(c.component)},`,
    `    'tier'     => ${phpStr(tier)},`,
    `    'api'      => [${props.map((x) => `${phpStr(x.name)} => ${phpStr(api(x))}`).join(', ')}],`,
    `    'controls' => [`, ...props.map((x) => `        ${phpStr(x.name)} => ${control(x)},`), '    ],',
    '];', ''].join('\n');
}

/* A variant, or a statement of one, as a pointer state's copy `copy` of a part holds it (to-code's pointerWithOf, its
   state's prop `ck`): at that state said by its other props, at any other value of it null, never holding there; one
   not chosen by that prop as it is. */
const atCopyOf = (ck, copy) => (s) => (!ck || !(ck in (s.when || {})) ? s : s.when[ck] === copy ? { ...s, when: Object.fromEntries(Object.entries(s.when).filter(([k]) => k !== ck)) } : null);

/* ── the mapping and the stories ─────────────────────────────────────── */

/* The element the markup draws a part as, by the selector the sheet styles it by (to-code's): a focus ring the ringed
   element, a field's two texts its input, a numbered copy its place among its own (`:nth-child(2 of …)`). */
export function partSelector(c, n, id, part = partsOf(c).get(id), library = {}) {
  const entry = entryOf(c), first = copyOf(c, id), mains = Object.assign((name, key = null) => placedOf(library, { component: name, key }), { library });
  if (id === 'root' || (part && part.ring)) return selectorOf(c, n, 'root');
  if (entry && (id === entry.value || id === entry.placeholder)) return selectorOf(c, n, entry.input, mains, library);
  // (a first its copies share a hook with, ranked among them: a copy drawn before it takes the first element, copyPlace)
  if (!first && copyPlace(c, id) === 1) return selectorOf(c, n, id, mains, library);
  const s = selectorOf(c, n, first || id, mains, library), seg = n.part(partSeg(c, first || id)), i = s.lastIndexOf(seg) + seg.length;
  return `${s.slice(0, i)}:nth-child(${copyPlace(c, id)} of ${seg})${s.slice(i)}`;
}

/* The parity mapping (tools/parity/REFERENCE.md, The mapping format), keyed by Figma's own names: every axis and its every
   option, so the run measures the whole set (code-standard rule 33), each by the args its story takes; every layer by
   the selector the sheet styles it by (to-code's). Beside it, not enumerated: `byId`, each part's selector by its id,
   `refused`, the refusals walking placed instances met (each build's too), and
   `paths`, each part's layer path as the mapping keys it, by its id (what a project's own mapping says of that part:
   to-code ringSettings). */
export function toParity(c, folder, { naming, library = {}, platform = null, framework = 'react', settings = HOUSE } = {}) {
  c = opened(c, library);
  // (a refusal met walking a placed instance's insides for the parts they carry: kept beside the mapping, `refused`, each
  // one build says over the same contract in the file's gap list, a test holds)
  const refusedIn = [];
  const n = namer(folder, naming);
  // each variant's args by the names its markup takes: a snippet's variables, where those differ
  const props = propsOf(c, library, framework === 'kirby' ? PHP : JS, settings);
  const byKey = new Map(props.map((x) => [x.key, x]));
  const entry = entryOf(c);
  // the mapping's `pseudo` is the class without its colon (tools/parity/REFERENCE.md, The mapping format)
  const PSEUDO = Object.fromEntries(Object.entries(pseudoClasses(settings)).map(([v, ps]) => [v, ps.replace(/^:/, '')]));
  const axes = {}, wordOf = {};
  for (const [key, p] of Object.entries(c.props || {})) {
    const fig = p.figma || key, x = byKey.get(key), name = x ? x.name : key;
    const word = (v, i) => (p.figmaValues || [])[i] ?? figmaWord(v);
    // a boolean's option as the design spells it, which variant names carry (isDisabled=false where Figma's are not
    // False, True): keyed False/True, a spec spelling them otherwise matched no variant, and no pointer state was forced.
    // Spellings that say neither (derive keeps figmaValues on a boolean only where they spell true and false) cannot be
    // told apart: refused, never left to match nothing
    const spelt = (on) => {
      if (!(p.figmaValues || []).length) return on ? 'True' : 'False';
      const w = p.figmaValues.find((y) => String(y).toLowerCase() === String(on));
      if (w === undefined) throw new Error(`${c.component}: ${fig}'s options ${JSON.stringify(p.figmaValues)} spell no true and false, so which variant is which cannot be known`);
      return w;
    };
    // (an interaction prop's default likewise, where its element carries the state as an attribute (propsOf: more than one
    // value no pointer forces); else the default is the absence of every other state)
    if (p.role === 'interaction') axes[fig] = Object.fromEntries((p.values || []).map((v, i) => [word(v, i), v === p.default ? (x && x.attr ? { [name]: v } : {}) : (p.pointer || []).includes(v) && PSEUDO[v] ? { pseudo: PSEUDO[v] } : { [name]: v }]));
    // (an enum's default too, by the arg its element always carries (h writes `name: value` whatever it is): a placed
    // component given its own default over a holder's other value (a logo set back to its set's default inside a part
    // that places another) is read off that attribute, never left absent to be held to the holder's)
    else if (p.type === 'enum') axes[fig] = Object.fromEntries((p.values || []).map((v, i) => [word(v, i), { [name]: v }]));
    else if (entry && key === entry.flag) {
      // has a value: the input holds the Value's sample text
      const value = props.find((y) => y.type === 'value'), arg = framework === 'react' ? 'defaultValue' : 'value';
      axes[fig] = { [spelt(entry.on === true)]: { [arg]: entrySample(c, entry) }, [spelt(entry.on !== true)]: {} };
    } else if (p.type === 'boolean' && (p.axis || (p.shows || []).length || key === disabledKey(c, settings))) {
      axes[fig] = { [spelt(false)]: p.default === true ? { [name]: false } : {}, [spelt(true)]: p.default === true ? {} : { [name]: true } };
    }
    // (each value as the variant names spell it, for a layer path that holds another part at some values: layersWhen)
    if (axes[fig]) wordOf[key] = { fig, of: (v) => (p.type === 'boolean' ? spelt(v === true) : word(v, (p.values || []).indexOf(v))), dflt: p.default };
  }
  const parts = partsOf(c, settings);
  const root = selectorOf(c, n, 'root');
  // a layer as the store spells its path (tools/parity layers.mjs): a repeat by its number, Item#2
  // (one a variant adds, under the names its holders take in the first variant that adds it, as the store spells it
  // there: an icon wrapper renamed at that value, `❖ Icon` for `<Icon>`, holds the glyph that value adds under its own
  // name, and a path of the base's names is no layer of the design)
  const D = variantDefaults(c), drawnAt = new Map();
  const drawnIn = (id) => {
    if ((c.anatomy || {})[id]) return null;
    const v = (c.variants || []).find((x) => (x.add || {})[id]);
    if (v && !drawnAt.has(v)) drawnAt.set(v, expand(c, { ...D, ...(v.when || {}) }));
    return v ? drawnAt.get(v) : null;
  };
  // (a layer's name as to-figma draws it, layers.mjs layerName: a bound slot's prop, its own, else the one its id says)
  const offShown = booleanRoles(c).off;
  const namedAs = (id, e) => layerName(id, e, c.props, offShown);
  const nameOf = (id, a = null) => { const e = (a && a[id]) || (parts.get(id) || {}).e || {}; const m = /_(\d+)$/.exec(id); return namedAs(id, e) + (m ? `#${m[1]}` : ''); };
  const parentOf = (id) => (parts.get(id) || {}).e?.parent;
  // two parts of one box under one name (a variant adds a second Button beside the first, under its own id): the store
  // numbers a box's namesakes by their order in each variant's tree (spec.cjs layerPaths: the first plain, the next #2),
  // so each takes its place among them where variants draw two or more, its insides following it; only where every such
  // variant puts them in one order, else the path stays one and the reading refuses it, never a guess. A variant that
  // draws fewer numbers them otherwise (the second alone is plain there): its paths are written for it (layersWhen).
  // Two never drawn together keep the one path, as the store spells it (each part's selector by its id beside it, byId)
  const baseOf = (id, a) => namedAs(id, (a && a[id]) || (parts.get(id) || {}).e);
  const stem = (id) => id.replace(/_\d+$/, '');
  const groups = new Map();
  for (const id of parts.keys()) if (id !== 'root') { const k = `${parentOf(id)}\n${baseOf(id, drawnIn(id))}`; groups.set(k, [...(groups.get(k) || []), id]); }
  const valuesOf = (k) => { const p = c.props[k] || {}; return p.type === 'boolean' ? [false, true] : p.values || [p.default]; };
  // (every combination of those props, as many as the stories are drawn at at most: past 4096, refused, never some of them)
  const everyWhen = (keys) => {
    const n = keys.reduce((x, k) => x * valuesOf(k).length, 1);
    if (n > 4096) throw new Error(`${c.component}: the props that move its namesakes (${keys.join(', ')}) draw them ${n} ways, past the 4096 a component is drawn at: their paths cannot be numbered`);
    return keys.reduce((acc, k) => acc.flatMap((m) => valuesOf(k).map((x) => ({ ...m, [k]: x }))), [{}]);
  };
  const placesIn = (a, box, name) => {
    const same = Object.keys(a).filter((k) => a[k].parent === box && baseOf(k, a) === name).sort((x, y) => (a[x].order ?? 0) - (a[y].order ?? 0));
    return new Set(same.map((k) => a[k].order ?? 0)).size === same.length ? same : null;
  };
  // (a drawing's order of a group: the namesakes it draws by their order there, then the rest in the order given)
  const placed = (group, same, base) => { const drawn = same.filter((k) => group.includes(k)); return [...drawn, ...group.filter((k) => !drawn.includes(k)).sort((x, y) => base.get(x) - base.get(y))]; };
  // every parent and name a part could be drawn with, from the contract alone (never from combinations, so no chain of
  // variants is missed): its own, each a variant adds it with, each a variant sets, a value set to null resolved as
  // expand resolves it (no parent; the name its id says), with the variants that give each (`edits`)
  const could = new Map([...parts.keys()].filter((id) => id !== 'root').map((id) => {
    const e = (parts.get(id) || {}).e || {}, edits = [];
    const parents = new Set([e.parent]), names = new Set([namedAs(id, e), baseOf(id, drawnIn(id))]);
    for (const v of c.variants || []) {
      const a = (v.add || {})[id], set = v.set || {}, x = { v };
      // (an add of a part the base does not draw makes it exist: blamed with the rest that bring it in)
      if (a) { x.parent = a.parent; x.name = namedAs(id, a); x.added = !(c.anatomy || {})[id]; }
      // (a set value as applyTo takes it, layers.mjs setValue: null unsets the field)
      if (`${id}.parent` in set) { x.parent = setValue(set[`${id}.parent`]); x.set = true; }
      if (`${id}.name` in set) { x.name = namedAs(id, { ...e, ...(a || {}), name: setValue(set[`${id}.name`]) }); x.set = true; }
      if ('parent' in x) parents.add(x.parent);
      if ('name' in x) names.add(x.name);
      if ('parent' in x || 'name' in x) edits.push(x);
    }
    return [id, { parents, names, edits }];
  }));
  const said = (k) => (wordOf[k] ? wordOf[k].fig : (c.props[k] || {}).figma || k);
  const repeats = new Map(), numbered = [], unnumbered = [];
  for (const group of groups.values()) {
    const box = parentOf(group[0]), name = baseOf(group[0], drawnIn(group[0]));
    // (a part from outside the group that could ever be drawn among them, or a namesake that could leave them: a part
    // is among them where it is the box's child under their name, so one that could be both, in any variant's edit,
    // together or not, is enough; left one path, refused, the part and the props that could put it there said. A group
    // of one, or one Figma numbers itself (item, item_2), keeps its paths, its cause said where a part could join it)
    const own = group.length < 2 || new Set(group.map(stem)).size === 1;
    // (the props said: for a namesake, those of the variants that take it away; for a part from outside, those whose
    // edits bring it in, into the box or under their name, and the adds that make it exist only where a move or a rename
    // brings it in: one added straight among them is that add's alone)
    const propsOf = (xs) => new Set(xs.flatMap((y) => Object.keys(y.v.when || {})));
    const loose = [...could].map(([id, x]) => {
      const inside = group.includes(id);
      if (inside && own) return null;
      if (inside) { const out = x.edits.filter((y) => ('parent' in y && y.parent !== box) || ('name' in y && y.name !== name)); return out.length || [...x.parents].some((y) => y !== box) || [...x.names].some((y) => y !== name) ? { id, inside, by: propsOf(out) } : null; }
      return x.parents.has(box) && x.names.has(name) ? { id, inside, by: propsOf(((ins) => (ins.some((y) => y.set) ? x.edits.filter((y) => ins.includes(y) || y.added) : ins))(x.edits.filter((y) => y.parent === box || y.name === name))) } : null;
    }).filter(Boolean);
    if (loose.length) unnumbered.push({ id: group[0], why: loose.map(({ id, inside, by }) => `${inside ? `a namesake (${id}) can leave them` : `a part from outside (${id}) can be drawn among them`}${by.size ? ` by ${[...by].map(said).join(', ')}` : ''}`).join('; ') });
    if (own || loose.length) continue;
    // the props that reorder its own namesakes, read from what is drawn: one counts where a value of it changes which of
    // them the box draws or their order, alone or with the others a variant names it with (each kept only where the
    // drawing needs it), at every combination of those already counted; an opacity moves nothing
    const sigs = new Map();
    const sigAt = (w) => { const k = JSON.stringify(w); if (!sigs.has(k)) sigs.set(k, JSON.stringify(placesIn(expand(c, { ...D, ...w }), box, name))); return sigs.get(k); };
    const candidates = [...new Set((c.variants || []).flatMap((v) => Object.keys(v.when || {})))].filter((k) => c.props[k]);
    // (and a variant's props with those of each variant that draws, drops or moves a part it sets: a Spacer one prop
    // adds and another renames Button moves them only with both, where no variant names the two)
    const V = c.variants || [], idOf = (k) => k.slice(0, k.lastIndexOf('.'));
    const placing = (u, id) => (u.add || {})[id] || (u.remove || []).includes(id) || `${id}.parent` in (u.set || {});
    const joined = V.flatMap((v) => [v.when || {}, ...V.filter((u) => u !== v && Object.keys(v.set || {}).some((k) => placing(u, idOf(k))))
      .filter((u) => Object.entries(u.when || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x)).map((u) => ({ ...u.when, ...v.when }))]);
    const keys = [];
    for (let grew = true; grew;) {
      grew = false;
      let whens;
      try { whens = everyWhen(keys); } catch (e) { throw new Error(`${e.message} (the props found so far: the search for more stopped there)`); }
      for (const w of whens) {
        const here = sigAt(w), open = (k) => !keys.includes(k);
        const flips = [...candidates.filter(open).flatMap((k) => valuesOf(k).filter((x) => x !== D[k]).map((x) => ({ [k]: x }))),
          ...joined.map((j) => Object.fromEntries(Object.entries(j).filter(([k]) => open(k) && c.props[k])))];
        for (const f of flips) {
          if (!Object.keys(f).length) continue;
          const there = sigAt({ ...w, ...f });
          if (there === here) continue;
          for (const k of Object.keys(f)) if (open(k)) { const g = { ...f }; delete g[k]; if (sigAt({ ...w, ...g }) !== there) { keys.push(k); grew = true; } }
        }
      }
    }
    const drawings = everyWhen(keys).map((w) => ({ w, same: placesIn(expand(c, { ...D, ...w }), box, name) }));
    // (one place for each namesake over every drawing of two or more, and one namesake for each place)
    const place = new Map(), at = new Map();
    let agreed = drawings.every((x) => x.same) && drawings.some((x) => x.same.length > 1);
    for (const { same } of agreed ? drawings : []) if (same.length > 1) same.forEach((k, i) => {
      if ((place.has(k) && place.get(k) !== i + 1) || (at.has(i + 1) && at.get(i + 1) !== k)) agreed = false;
      place.set(k, i + 1); at.set(i + 1, k);
    });
    if (!agreed || !group.every((k) => place.has(k))) continue;
    // (a drawing that numbers them otherwise needs its own paths, matched by the words its props are spelt with in
    // variant names: where one of them has none, they are left one path, refused, never numbered for some variants only)
    const moves = drawings.some((d) => placed(group, d.same, place).some((k, i) => place.get(k) !== i + 1));
    if (moves && !keys.every((k) => wordOf[k])) { unnumbered.push({ id: group[0], why: `they are moved by ${keys.filter((k) => !wordOf[k]).join(', ')}, which no variant name spells` }); continue; }
    for (const [k, i] of place) repeats.set(k, i);
    if (moves) numbered.push({ group, box, name, keys });
  }
  const pathWith = (id, places) => { const a = drawnIn(id), names = []; for (let up = id; up && up !== 'root'; up = parentOf(up)) names.unshift(places.has(up) ? `${baseOf(up, a)}${places.get(up) > 1 ? `#${places.get(up)}` : ''}` : nameOf(up, a)); return names.join(' > '); };
  const pathOf = (id) => pathWith(id, repeats);
  // why a path two namesakes keep is left one, for the reading to say where it refuses it
  // (two groups whose paths come to one, namesakes inside namesakes left one path, each say theirs)
  const whyOne = {};
  for (const { id, why } of unnumbered) { const p = pathOf(id); if (!(whyOne[p] || '').split('; ').includes(why)) whyOne[p] = whyOne[p] ? `${whyOne[p]}; ${why}` : why; }
  const layers = {}, byId = {}, vals = new Map();
  // (the library kept on it, as to-code's heldOf keeps it, for what a placed component draws open)
  const mains = Object.assign((name, key = null) => placedOf(library, { component: name, key }), { library });
  // what this component puts in a placed component's slot, at any depth there: that slot's selector, then each box's own
  // hook down to it; inside an instance it puts there, that instance's own (not read here)
  const fillSelector = (id) => {
    const chainUp = [];
    for (let up = id; up; up = (parts.get(up) || {}).e?.parent) {
      const e = (parts.get(up) || {}).e || {}, p = (parts.get(e.parent) || {}).e || {};
      chainUp.unshift(up);
      if (p.kind === 'slot') { const s = nestedSelector(c, n, e.parent, mains, library); if (!s) return null; if (chainUp.slice(0, -1).some((k) => ((parts.get(k) || {}).e || {}).kind === 'instance')) return null; return [s, ...chainUp.map((k) => n.part(partSeg(c, copyOf(c, k) || k)))].join(' > '); }
    }
    return null;
  };
  for (const x of parts.values()) {
    if (x.id === 'root') continue;
    // a part the contract keeps inside a placed component is an override there: read where the sheet writes it
    // and what it puts in a placed component's slot (a menu's items), by its own hook under that slot
    const nested = (x.inside && x.slotted && fillSelector(x.id)) || (x.inside && nestedSelector(c, n, x.id, mains, library)) || (x.inside && framework === 'web-components' && copySelector(c, n, x.id, mains, library)) || (x.inside && sampleSelector(c, n, x.id, mains, library));
    // (one in an instance a variant detaches is this component's own there: read by the hook the markup draws it with)
    // (only where the layer is drawn nowhere but there: elsewhere it is the placed component's, skipped as before)
    const free = x.inside && !nested && detachedHost(c, x.id);
    const own = free && partSelector(c, n, x.id, x, library);
    // (a layer of the project's own icon drawn through its icon component, ownIconOf: that component's, which draws as
    // one box)
    let iconUp = null;
    // (or drawn in place, its stored SVG, which a reading takes as one box: glyphBox)
    const drawnBy = (o) => !!o && !!o.at && (framework === 'kirby' ? !!o.call.snippet : !!o.call.inline);
    for (let up = x.e.parent; up && up !== 'root' && !iconUp; up = ((parts.get(up) || {}).e || {}).parent) if (drawnBy(ownIconOf(c, up, library))) iconUp = up;
    const at = iconUp ? { skip: `drawn by the project's ${framework === 'kirby' ? 'icon component' : 'stored icon'}, in ${partName(iconUp)}` } : nested ? nested : own && own.startsWith(`${root} > `) ? `${root}${detachedWhere(c, n, x.id, { settings, mains, library })}${own.slice(root.length)}` : x.inside ? { skip: `drawn by ${((parts.get(x.inside) || {}).e || {}).component}, compared in its own mapping` }
      // (a sample in a placed component's slot, where this one puts nothing there: that component's to draw)
      : x.slotted && (parts.get(x.slotted) || {}).inside ? { skip: 'a sample of what a caller puts in the slot' }
      : x.pointerOnly && !x.ring ? { skip: 'drawn only at a pointer state: frontend-build adds it' }
      : partSelector(c, n, x.id, x, library);
    // (a path another part already holds keeps that one, the first in the tree as the store spells it plainly: parts a
    // variant adds under the same name, a shortcut's second icon beside its first, never take the first one's path; but
    // a selector takes the place of a skip, which reads nothing there)
    if (!(pathOf(x.id) in layers) || (typeof at === 'string' && typeof layers[pathOf(x.id)] !== 'string')) layers[pathOf(x.id)] = at;
    // each part's selector by its id too (not in the mapping written): a stored path may be two parts never drawn
    // together, where the self leg needs each one's own (from-code swapPartsOf)
    if (typeof at === 'string') byId[x.id] = at; else vals.set(x.id, at);
  }
  // a layer the markup adds inside a placed instance, where that component has no part for it (insideOf's `add`): read
  // under the part it is added to, by the name it is drawn with (a web component's alone: React and a snippet keep the gap)
  if (framework === 'web-components') {
    const added = new Set(), redrawn = new Set(), mainOf = (name, key) => placedOf(library, { component: name, key });
    for (const when of [D, ...(c.variants || []).filter((v) => !pointerWords(c, v.when)).map((v) => ({ ...D, ...(v.when || {}) }))]) {
      const a = expand(c, when);
      for (const id of Object.keys(a)) { if (a[id].kind !== 'instance') continue; let up = a[id].parent; while (up && a[up] && a[up].kind !== 'instance') up = a[up].parent; if (!up || !a[up]) insideOf(a, id, mainOf, { whole: wholeIn(a, mainOf), added, redrawn, library, settings, opened: foreignOpened(c, library), refuse: (why) => refusedIn.push(why) }); }
    }
    // (one a variant also draws in the instance detached, a frame of this component's own (detachedHost), is read at
    // either hook: the frame's matches nothing where the instance is placed and the layer added inside it; the two are
    // never drawn at one combination, so the list matches one. Its added hook is built from its parent's added one)
    const both = new Set([...parts.values()].filter((x) => added.has(x.id) && !redrawn.has(x.id) && typeof layers[pathOf(x.id)] === 'string' && detachedHost(c, x.id)).map((x) => x.id));
    const addedAt = (id) => { const e = (parts.get(id) || {}).e || {}, up = e.parent && (both.has(e.parent) ? addedAt(e.parent) : selOf(e.parent)); return up ? `${up} > ${n.part(camel(id.split('/').pop()).replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`))}` : null; };
    const selOf = (id) => byId[id] || (added.has(id) && addedAt(id));
    // (a layer under a part the holder draws open in another's place is its, never the placed component's part there)
    for (const id of redrawn) delete byId[id];
    const framed = new Map([...both].map((id) => [id, addedAt(id)]));
    for (const x of parts.values()) if (added.has(x.id) && (typeof layers[pathOf(x.id)] !== 'string' || redrawn.has(x.id))) {
      const at = selOf(x.id);
      if (at) { layers[pathOf(x.id)] = at; byId[x.id] = at; }
      // (one with no hook to read it by keeps none of the placed component's part's either: said as a skip)
      else if (redrawn.has(x.id)) vals.set(x.id, layers[pathOf(x.id)] = { skip: 'drawn open by this component in a placed component\'s part, with no hook of its own to read it by' });
    }
    for (const [id, at] of framed) if (at && at !== layers[pathOf(id)]) layers[pathOf(id)] = byId[id] = `${layers[pathOf(id)]}, ${at}`;
  }
  // a part a placed component draws a copy of per pointer state of its own (to-code's pointerWithOf, of that component:
  // a select's caret at its focus), inside an instance of it here: read as the copy that component's own sheet shows,
  // by the state the instance is at (the reader forces it there where the design passes it, from-code forwardedAt), the
  // rest's where it is at none; never the first copy, hidden at that state. Its own sheet does the showing, so nothing
  // here styles past the instance (code-standard rule 5). One this component draws a copy of itself is read below.
  // (an instance inside one this component copies itself, or itself copied, stays read as below: its copy's rest copy
  // inside, a gap not closed here)
  const mine = pointerWithOf(c, settings, mains), openedOnce = new Map();
  const inMine = (h) => [...mine.keys()].some((k) => h === k || h.startsWith(`${k}/`));
  for (const h of Object.keys(byId)) {
    // (the placed one as its own mapping reads it: another library's instances in it drawn open, toParity's `opened`)
    const e = (parts.get(h) || {}).e || {}, held = e.kind === 'instance' && mains(e.component, e.key ?? null), hs = byId[h];
    const m = held && (openedOnce.get(held) || openedOnce.set(held, opened(held, library)).get(held));
    if (!m || inMine(h) || typeof hs !== 'string' || hs.includes(',')) continue;
    const tm = placedSettings(m, mains, settings), nm = namer(m.folder || placedFolder(m), n.naming);
    for (const [cp, { key, at: states }] of pointerWithOf(m, tm, mains)) {
      const all = [...states], at = (v) => condition(m, nm, key, v, tm, mains, library), hook = nm.part(partSeg(m, cp));
      const shown = (k, s) => {
        const rel = k.slice(h.length + 1);
        if (!k.startsWith(`${h}/`) || (rel !== cp && !rel.startsWith(`${cp}/`)) || typeof s !== 'string' || s.includes(',') || !s.startsWith(`${hs} `)) return s;
        // (the copy's hook where it stands in the tail, whatever sits between it and the instance: a control, a wrapper)
        const tail = s.slice(hs.length), i = tail.lastIndexOf(hook), end = i + hook.length;
        if (i < 0 || /[\w-]/.test(tail[end] || '')) return s;
        return ['rest', ...all].map((u) => `${hs}${u === 'rest' ? all.map((v) => `:not(${at(v)})`).join('') : at(u)}${tail.slice(0, end)}[data-pointer="${u}"]${tail.slice(end)}`).join(', ');
      };
      for (const k of Object.keys(byId)) {
        const was = byId[k], now = shown(k, was);
        if (now === was) continue;
        byId[k] = now;
        for (const L of Object.keys(layers)) if (layers[L] === was) layers[L] = now;
      }
    }
  }
  // a placed component the markup draws a copy of per pointer state (to-code's pointerWithOf): read as the copy the
  // sheet shows, the one whose state the root is at (the rest's where it is at none), it and every part inside it
  // (each state by the selector the sheet chooses it by, to-code's condition)
  for (const [cp, { key, at: states }] of pointerWithOf(c, settings, mains)) {
    const sel = byId[cp];
    if (typeof sel !== 'string' || !sel.startsWith(`${root} > `)) continue;
    // (`[data-pointer]` on the copy's hook, the host the markup puts it on, before the control inside it: a placed
    // button's native <button>)
    const tail = sel.slice(root.length), hookAt = ((h, i) => (i < 0 ? tail.length : i + h.length))(n.part(partSeg(c, cp)), tail.lastIndexOf(n.part(partSeg(c, cp)))), all = [...states], at = (v) => condition(c, n, key, v, settings, mains, library);
    const shown = (x) => (typeof x !== 'string' || (x !== sel && !x.startsWith(`${sel} `)) ? x
      : ['rest', ...all].map((u) => `${root}${u === 'rest' ? all.map((v) => `:not(${at(v)})`).join('') : at(u)}${tail.slice(0, hookAt)}[data-pointer="${u}"]${tail.slice(hookAt)}${x.slice(sel.length)}`).join(', '));
    for (const k of Object.keys(layers)) layers[k] = shown(layers[k]);
    for (const k of Object.keys(byId)) byId[k] = shown(byId[k]);
  }
  // the paths a variant that draws fewer namesakes numbers otherwise (the second alone is plain there), each by the part
  // the store puts at it there: the namesakes it draws by their order, then the rest in their own, so a path it leaves
  // undrawn names one it does not draw and its absence is measured. Matched by the props that move them, a value
  // the variant names leave out at the default ([null, word]). Every group that moves is placed in each drawing at once,
  // so namesakes inside namesakes (a Label a boolean adds inside a Button another moves) each have their place there,
  // where one entry per group wrote the other's paths at its default numbering and the last laid over the first
  const layersWhen = [];
  const valueAt = (id) => (typeof byId[id] === 'string' ? byId[id] : vals.get(id));
  const keysAll = [...new Set(numbered.flatMap((g) => g.keys))];
  const whensAll = numbered.length ? everyWhen(keysAll) : [];
  const moved = new Set(numbered.flatMap((g) => g.group));
  const under = [...parts.keys()].filter((id) => { for (let up = id; up && up !== 'root'; up = parentOf(up)) if (moved.has(up)) return true; return false; });
  for (const w of whensAll) {
    const a = expand(c, { ...D, ...w }), places = new Map(repeats);
    for (const { group, box, name } of numbered) placed(group, placesIn(a, box, name) || [], repeats).forEach((k, i) => places.set(k, i + 1));
    if ([...moved].every((k) => places.get(k) === repeats.get(k))) continue;
    const over = {};
    for (const id of under) { const p = pathWith(id, places), v = valueAt(id); if (v !== undefined && JSON.stringify(layers[p]) !== JSON.stringify(v)) over[p] = v; }
    if (Object.keys(over).length) layersWhen.push({ when: Object.fromEntries(keysAll.map((k) => { const x = w[k], o = wordOf[k]; return [o.fig, x === o.dflt ? [null, o.of(x)] : o.of(x)]; })), layers: over });
  }
  return Object.defineProperties({ storyId: storyIdOf(titleOf(c, platform), 'Default'), root, state: root, axes, layers, ...(layersWhen.length && { layersWhen }), ...(unnumbered.length && { unnumbered: whyOne }), waivers: {} }, { byId: { value: byId }, refused: { value: refusedIn }, paths: { value: Object.fromEntries([...parts.keys()].map((id) => [id, pathOf(id)])) } });
}

/* The stories: the component at its defaults, and one for each value and each yes-or-no the contract draws, the
   accessibility check failing the run (knowledge/code/react.md, *Stories in CSF3*). */
export function toStories(c, folder, framework, { library = {}, platform = null, storybook = '@storybook/react', settings = HOUSE } = {}) {
  const name = pascal(codeName(c));
  const props = propsOf(c, library, JS, settings);
  const shown = props.filter((x) => !['node', 'event', 'value'].includes(x.type));
  const args = Object.fromEntries(shown.map((x) => [x.name, x.default]));
  // (no aria-label for a control with no words: what it does no design says, unsaidOf's gap; never its name)
  const stories = [['Default', {}]];
  const seen = new Set(['Default']);
  const add = (id, a) => { let s = id.replace(/[^\w$]/g, ''); if (!IDENT.test(s)) s = `S${s}`; while (seen.has(s)) s += '_'; seen.add(s); stories.push([s, a]); };
  for (const x of shown) {
    if (x.type === 'enum') for (const v of x.values) { if (v !== x.default) add(`${cap(x.name)}${cap(String(v))}`, { [x.name]: v }); }
    else if (x.type === 'boolean') add(x.default ? `No${cap(x.name)}` : cap(x.name), { [x.name]: !x.default });
  }
  const title = titleOf(c, platform);
  const each = stories.map(([s, a]) => (framework === 'react' ? `export const ${s}: Story = ${Object.keys(a).length ? `{ args: ${str(a)} }` : '{}'};` : `export const ${s} = ${Object.keys(a).length ? `{ args: ${str(a)} }` : '{}'};`)).join('\n');
  if (framework === 'react') return [`/* ${BANNER} */`, `import type { Meta, StoryObj } from '${storybook}';`, `import { ${name} } from './${folder}';`, '',
    `const meta = { title: ${str(title)}, component: ${name}, args: ${str(args)}, parameters: { a11y: { test: 'error' } } } satisfies Meta<typeof ${name}>;`,
    `export default meta;`, `type Story = StoryObj<typeof meta>;`, '', each, ''].join('\n');
  return [`/* ${BANNER} */`, `import { ${fnOf(c)} } from './${folder}.js';`, '',
    `export default { title: ${str(title)}, render: (args) => ${fnOf(c)}(args), args: ${str(args)}, parameters: { a11y: { test: 'error' } } };`, '', each, ''].join('\n');
}

/* Why a framework's markup cannot be written to a naming, or null: the one check, the CLI's and the contract editor's
   Settings and Push to code alike. */
export function namingFault(framework, naming) {
  if (!naming || naming.kind !== NAMING[framework]) return `${framework} markup is written to ${NAMING[framework]} naming: set styles.naming's kind to "${NAMING[framework]}"`;
  if (framework === 'web-components' && !PREFIX.test(naming.prefix || '')) return 'a custom element\'s name needs a hyphen: set a prefix that ends in one, such as "ds-"';
  // the scaffold's snippet folder and helper are the prefix without its hyphen (snippet('ds/button'), ds_attrs())
  if (framework === 'kirby' && !/^[a-z][a-z0-9]*-$/.test(naming.prefix || '')) return 'a Kirby snippet\'s element is its prefix and folder, the prefix one word and a hyphen, as the scaffold\'s: such as "ds-"';
  return null;
}

/* Every file one component's folder gets, by name. */
/* Where a React project's story types come from: its Storybook framework's package (Storybook, *Writing stories in
   TypeScript*), as its .storybook/main says it (`main`, that file's source, or null where it has none: its `framework`,
   a name, a call around one, or an object whose `name` is either, read off the text with its comments out, never run;
   a name built at run time, `${…}`, is none); else one its package.json names, of the frameworks Storybook ships for
   React; else the renderer's own, @storybook/react. `from` says which, and `notice` what was not read where it was looked
   for, so a fallback is said, never silent. */
const STORYBOOK = ['@storybook/nextjs-vite', '@storybook/nextjs', '@storybook/react-vite', '@storybook/react-webpack5'];
// (the source with its comments blanked, strings kept: a `//` inside a string is no comment)
const uncommented = (src) => {
  let out = '', q = null;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) { out += ch; if (ch === '\\') { out += src[++i] || ''; } else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') { q = ch; out += ch; continue; }
    if (ch === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; out += '\n'; continue; }
    if (ch === '/' && src[i + 1] === '*') { const e = src.indexOf('*/', i + 2); i = e < 0 ? src.length : e + 1; out += ' '; continue; }
    out += ch;
  }
  return out;
};
// (where the bracket opened at `i` closes, strings skipped; -1 where it does not)
const closing = (s, i) => {
  let depth = 0, q = null;
  for (let k = i; k < s.length; k++) {
    const ch = s[k];
    if (q) { if (ch === '\\') k++; else if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'" || ch === '`') q = ch;
    else if ('({['.includes(ch)) depth++;
    else if (')}]'.includes(ch) && --depth === 0) return k;
  }
  return -1;
};
// (where the string opened at `i` closes, its escapes honoured; -1 where it does not. A template literal ends at its
// next backtick, one inside a `${…}` too: a main whose framework is built in one is not read, and says so)
const stringEnd = (s, i) => { for (let k = i + 1; k < s.length; k++) { if (s[k] === '\\') k++; else if (s[k] === s[i]) return k; } return -1; };
// (the package name a value at `i` says: a string, the first argument of a call, an object's top-level `name`)
const nameAt = (s, i) => {
  while (/\s/.test(s[i] || '')) i++;
  const q = s[i];
  if (q === '"' || q === "'" || q === '`') { const m = new RegExp(`^${q}((?:\\\\.|[^${q}\\\\])*)${q}`).exec(s.slice(i)); return m && !m[1].includes('${') ? m[1] : null; }
  const call = /^[\w$.]+\s*\(/.exec(s.slice(i));
  if (call) return nameAt(s, i + call[0].length);
  if (q !== '{') return null;
  const end = closing(s, i);
  if (end < 0) return null;
  for (let k = i + 1; k < end; k++) {
    // (a name key, quoted or bare, before a string is skipped as a value)
    const named = /^(["']?)name\1\s*:/.exec(s.slice(k));
    if (named && !/[\w$]/.test(s[k - 1] || '')) return nameAt(s, k + named[0].length);
    if ('({['.includes(s[k]) || s[k] === '"' || s[k] === "'" || s[k] === '`') { const e = '({['.includes(s[k]) ? closing(s, k) : stringEnd(s, k); if (e < 0) return null; k = e; continue; }
  }
  return null;
};
export function storybookOf(pkg = {}, main = null) {
  const src = main == null ? '' : uncommented(main), at = /["']?\bframework["']?\s*:/.exec(src), said = at && nameAt(src, at.index + at[0].length);
  if (said) return { name: said, from: '.storybook/main', notice: null };
  const deps = { ...pkg.dependencies, ...pkg.devDependencies }, dep = STORYBOOK.find((x) => deps[x]);
  const why = main == null ? 'no .storybook/main' : `.storybook/main names no framework it can read${at ? ' (one built at run time, or not a name)' : ''}`;
  return dep ? { name: dep, from: 'package.json', notice: `stories typed from ${dep}, which package.json names: ${why}` }
    : { name: '@storybook/react', from: null, notice: `stories typed from @storybook/react, the renderer's own: ${why}, and package.json names none of ${STORYBOOK.join(', ')}` };
}

export function filesFor(c, folder, { framework, naming, library = {}, stylesheet = null, platform = null, storybook, settings = HOUSE, settingsOf = null }) {
  const fault = namingFault(framework, naming);
  if (fault) throw new Error(fault);
  const parity = `/* ${BANNER} */\nexport const parity = ${JSON.stringify(toParity(c, folder, { naming, library, platform, framework, settings }), null, 2)};\nexport default parity;\n`;
  if (framework === 'kirby') return { [`${folder}.php`]: toSnippet(c, folder, { naming, library, settings, settingsOf }), 'parity.mjs': parity, [`${folder}.stories.php`]: toGallery(c, { library, settings }) };
  const ext = framework === 'react' ? 'tsx' : 'js';
  return {
    [`${folder}.${ext}`]: framework === 'react' ? toReact(c, folder, { naming, library, stylesheet, settings, settingsOf }) : toElement(c, folder, { naming, library, settings, settingsOf }),
    'parity.mjs': parity,
    [`${folder}.stories.${ext}`]: toStories(c, folder, framework, { library, platform, storybook, settings }),
  };
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (k) => { const i = args.indexOf(`--${k}`); return i < 0 ? null : args.splice(i, 2)[1]; };
  const label = flag('project'), repoFlag = flag('repo'), contractFlag = flag('contract'), platform = flag('platform'), fwFlag = flag('framework');
  const check = args.includes('--check');
  const fail = (why) => { console.error(`to-markup: ${why}`); process.exit(2); };
  if (!label && !repoFlag) fail('--project <label> or --repo <dir>');
  let where;
  if (repoFlag) {
    const repo = path.resolve(repoFlag);
    where = { repo, paths: require('../snapshot/store.cjs').paths(repo, require('../shared/repo-config.cjs').repoConfig(repo, 'to-markup').paths || {}), ...homeIn(repo) };
  } else {
    where = require('../snapshot/projects.cjs').layout(null, label);
    if (where.error) fail(where.error);
    if (!where.repo) fail(`${label} has no code repo to write components into`);
  }
  const config = require('../shared/repo-config.cjs').repoConfig(require('../snapshot/projects.cjs').expand(where.repo), 'to-markup');
  const framework = fwFlag || config.framework;
  if (!FRAMEWORKS.includes(framework)) fail(`name the framework: --framework ${FRAMEWORKS.join('|')}, or "framework" in snapshot.config.json`);
  const naming = config.styles && config.styles.naming;
  const pkg = path.join(require('../snapshot/projects.cjs').expand(where.repo), 'package.json');
  const sbMain = ['ts', 'mts', 'js', 'mjs', 'cjs'].map((x) => path.join(path.dirname(pkg), '.storybook', `main.${x}`)).find((f) => fs.existsSync(f));
  const { name: storybook, notice: storybookNotice } = storybookOf(fs.existsSync(pkg) ? JSON.parse(fs.readFileSync(pkg, 'utf8')) : {}, sbMain ? fs.readFileSync(sbMain, 'utf8') : null);
  const dir = where.paths.components;
  const { of } = officials(where);
  const settingsOf = require('../snapshot/projects.cjs').librarySettingsFor(dir);
  // a folder the store kept for the code beside it, though the library no longer has its component (store.cjs
  // goneFolders): nothing is generated from it, what was generated there goes, and what was written by hand is named
  const STORE = require('../snapshot/store.cjs'), gone = new Map(STORE.goneFolders(where.paths).map((g) => [g.folder, g.to]));
  const stored = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !gone.has(f) && fs.existsSync(path.join(dir, f, 'contract.json'))).sort() : [];
  const folderOf = {};
  for (const f of stored) { const x = of(JSON.parse(fs.readFileSync(path.join(dir, f, 'contract.json'), 'utf8')), f); x.folder ||= f; folderOf[f] = x; }
  // (two of one name, filed apart by key, both held: layers.mjs contractLibrary)
  const library = contractLibrary(Object.entries(folderOf));
  // (the project's own icons, as its store and its icon component state them: projectIcons)
  withProjectIcons(library, where, { framework, naming });
  // (and why Figma says each placed component no library the project reads holds is not in one: originsOf)
  const origins = originsOf(where.paths.tokens && fs.existsSync(where.paths.tokens) ? JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')) : null);
  if (origins) Object.defineProperty(library, ORIGINS, { value: origins });
  const draft = contractFlag && JSON.parse(fs.readFileSync(path.resolve(contractFlag), 'utf8'));
  const only = args.filter((a) => !a.startsWith('--'));
  // (a draft, read by no loader, under the settings of the folder the store would give it)
  const jobs = draft ? [((f) => [f, require('../snapshot/projects.cjs').recordSettings(draft, settingsOf(f))])(require('../snapshot/store.cjs').folderOf(draft.component, platform))] : stored.filter((f) => !only.length || only.includes(f)).map((f) => [f, folderOf[f]]);
  // what is in a gone folder besides the store's own record: generated (ours, by the banner) or the project's
  const rel = (f) => path.relative(where.repo, f);
  const generated = (f) => fs.readFileSync(f, 'utf8').includes(BANNER);
  const leftIn = (g) => fs.readdirSync(path.join(dir, g), { recursive: true }).map((f) => path.join(dir, g, f))
    .filter((f) => fs.statSync(f).isFile() && !['figma.json', 'contract.json'].includes(path.relative(path.join(dir, g), f)));
  const fate = (g) => (gone.get(g) ? `its component is renamed, now ${gone.get(g)}` : 'its component is deleted from the library');
  const fix = (g) => (gone.get(g) ? `move it into ${rel(path.join(dir, gone.get(g)))}` : 'delete it');
  const left = only.length || draft ? [] : [...gone.keys()].flatMap((g) => leftIn(g).map((f) => ({ g, f, ours: generated(f) })));
  const leftSaid = ({ g, f, ours }) => (ours ? `${rel(f)} was generated and ${fate(g)}: to-markup removes it` : `${rel(f)} is hand-written and ${fate(g)}: ${fix(g)}`);
  // --check reads only: red on a generated file that differs from what its contract generates now, and on anything
  // left in a gone folder (code-standard rule 23)
  if (check) {
    const stale = [];
    try {
      for (const [folder, c] of jobs) {
        const into = path.join(dir, folder);
        const sheet = where.paths.componentStyles && path.relative(into, path.join(where.paths.componentStyles, `${folder}.css`));
        const files = filesFor(c, folder, { framework, naming, library, platform: c.platform || platform, stylesheet: sheet && (sheet.startsWith('.') ? sheet : `./${sheet}`), storybook, settings: settingsOf(folder), settingsOf });
        for (const [f, body] of Object.entries(files)) { const file = path.join(into, f); if (fs.existsSync(file) && generated(file) && fs.readFileSync(file, 'utf8') !== body) stale.push(`${rel(file)} differs from what the contract generates`); }
      }
    } catch (e) { fail(e.message); }
    const problems = [...stale, ...left.map(leftSaid)];
    if (problems.length) { console.error(`to-markup: ${problems.join('; ')} (code-standard rule 23)`); process.exit(1); }
    console.log(`to-markup: ${jobs.length} component(s) match their contracts, ${framework}`);
    process.exit(0);
  }
  // every run writes the project's markup and stories: refused from a toolkit branch (shared/trial.cjs)
  require('../shared/trial.cjs').refuseProjectWrite(where);
  let wrote = 0, kept = 0;
  const write = (file, body) => {
    // the project's own file (one never generated, or one whose banner was taken out) is never written over
    if (fs.existsSync(file) && !generated(file)) { kept++; console.log(`kept  ${rel(file)}: the project's own`); return; }
    fs.writeFileSync(file, body);
    wrote++;
  };
  // a gone folder: what was generated there removed, what was written by hand named and kept; a folder left with only
  // the store's record goes by the store's own rule (pruneSpecs), as the next snapshot would take it
  let removed = 0;
  for (const x of left) {
    if (x.ours) { fs.rmSync(x.f); removed++; console.log(`removed ${rel(x.f)}: ${fate(x.g)}`); } else { kept++; console.log(`kept  ${leftSaid(x)}`); }
  }
  if (gone.size && !only.length && !draft) STORE.pruneSpecs(dir, new Set(fs.readdirSync(dir).filter((d) => !gone.has(d))));
  try {
    for (const [folder, c] of jobs) {
      if (!folder) fail(`${c.component}: its name makes no folder`);
      const into = path.join(dir, folder);
      const sheet = where.paths.componentStyles && path.relative(into, path.join(where.paths.componentStyles, `${folder}.css`));
      const files = filesFor(c, folder, { framework, naming, library, platform: c.platform || platform, stylesheet: sheet && (sheet.startsWith('.') ? sheet : `./${sheet}`), storybook, settings: settingsOf(folder), settingsOf });
      fs.mkdirSync(into, { recursive: true });
      for (const [f, body] of Object.entries(files)) write(path.join(into, f), body);
    }
    if (framework === 'web-components' && jobs.length) write(path.join(dir, 'dom.js'), DOM);
  } catch (e) { fail(e.message); }
  console.log(`to-markup: ${wrote} file(s) written, ${removed ? `${removed} removed, ` : ''}${kept} kept, ${framework}`);
  if (framework === 'react' && storybookNotice) console.log(`to-markup: ${storybookNotice}`);
}
