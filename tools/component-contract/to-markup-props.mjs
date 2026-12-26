/* What to-markup.mjs reads off a contract before it writes: the component's names in code, its icons and where they come from,
   its props, what it cannot say, and what a placed component is given. Reached through to-markup.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { partsOf, controlOf, nativeOf, wrappedOf, kindAsks, rolesOf, checkedKey, boundRoleOf, unsaidSettings, HOUSE, layerElement, cellOf, heldOf, entryOf, disabledKey, busyIn, settingsOfContract, pseudoClasses, combinations, pointerAt, isDrawing, MARKUP_BANNER as BANNER } from './to-code.mjs';
import { interactive } from './component-facts.mjs';
import { typeOfValue, PARAGRAPH_BREAK } from './rules.mjs';
import { openForeign, camel, placedOf, partName, swapIn, bareProp, isProp, figmaNames, argId, expand, swapsOf, variantDefaults, everyLayer, booleanRoles, ownLayerId, slotLayerName } from './layers.mjs';
import { IDENT, USABLE } from '../shared/prop-attr.mjs';
import { optionName, takes, isElement, VOID } from '../shared/web-names.mjs';
import { htmlContent, kindNames } from './html-content.mjs';
import { implicitRole } from '../shared/kb-facts.mjs';
import { JS, PHP, phpStr, HANDLERS, passable, heldName, takenFrom, mergedSwaps, literalRe } from '../shared/code-names.mjs';
import { slotPartOf, swapOf, slotParts, sampled, keyOfSwap, heldByKey, twiceWhy, unkeyedWhy } from './to-markup-insides.mjs';
import { snippetBase } from './to-markup-write.mjs';
import { ICONS, SVG_TAGS, svgTree, svgNode, iconNamed, storedIcons, sharedIcons } from './to-markup-icons.mjs';
import { tiesOf } from './to-markup-ties.mjs';
// (another library's instance whose insides the contract records is drawn open, its layers this component's own:
// layers.mjs openForeign, asked only of a library the markup is given, as no library holds nothing)
const require = createRequire(import.meta.url);
const str = JSON.stringify;

// (the attributes that say another library's instance drawn open: never on its mark, which says only the glyph passed)
export const FOREIGN_ATTRS = new Set(['data-component', 'data-key', 'data-with']);
export const opened = (c, library) => (library && Object.keys(library).length ? openForeign(c, library) : c);
export const MODES = require('../tokens/modes.cjs');
export const { keyIndex, atProps, asPlaced, placedAs, innerMatch, wholeIn } = require('./derive.cjs');
export const FRAMEWORKS = ['react', 'web-components', 'kirby'];
// the naming each framework's markup is written to: a React root is the native element, a class its hook; a web
// component is a custom element, its parts by data-part
export const NAMING = { react: 'class', 'web-components': 'element', kirby: 'element' };
/* How the tree spells a prop and a literal, and the names a generated function binds: code-names.mjs, for every reader too. */
export { JS, PHP, phpStr, kindAsks };
export const cap = (s) => camel(s).replace(/^./, (x) => x.toUpperCase());
// a name code can use: a component's, from its words (one that starts with a digit is given a letter)
export const pascal = (s) => { const p = cap(s); return /^[A-Za-z_$]/.test(p) ? p : `C${p}`; };
// a component that holds no box of its own is phrasing content (a span), so it may sit in a button or a line of text
// (a swap's default drawn open as its fallback (layers.mjs openForeign) is the mark it was: no box of this component's)
export const phrasing = (c) => ![...Object.entries(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.entries(v.add || {}))].some(([id, e]) => id !== 'root' && !e.fallback && (e.kind === 'container' || e.kind === 'slot'));
// (the folder the store holds it under, where the library says it; else the one its name makes)
export const placedFolder = (placed) => placed.folder || require('../snapshot/store.cjs').folderOf(placed.component, placed.platform || null);
// the name code knows a component by: its own, and the key suffix of its folder where another of its library shares
// it (store.cjs foldersOf), so two of one name never export or import one identifier
// (whether a placed contract is the component itself: by its folder, as two of one name are two components)
export const isSelf = (m, c) => !!m && placedFolder(m) === placedFolder(c);
export const codeName = (c) => { const s = c.folder && require('../snapshot/store.cjs').clashSuffixOf(c.folder, c.component, c.platform || null); return s ? `${c.component} ${s}` : c.component; };
// a control that draws no words of its own: its name is the caller's to give, and its type requires it
// (code-standard rule 18; knowledge/code/react.md, *Icon-only needs a name, by type*)
// (a group drawn in its ARIA role, an optgroup outside a select, has no native label: its own words, a visible title, name it
// by aria-labelledby, titlePartOf, the first of its texts and said where it has several; one with none takes its name from its caller as an icon-only control does)
const titlePartsOf = (c) => [...partsOf(c).values()].filter((x) => x.e.kind === 'text' && !x.inside && !x.slotted);
export const titlePartOf = (c) => titlePartsOf(c)[0] || null;
/* What WAI-ARIA says of naming an element: the roles HTML-AAM gives it (aria-query's elementRoles, aria-roles.json; its
   bound role where it is drawn in one), those WAI-ARIA prohibits a name on left out (its nameFrom,
   https://www.w3.org/TR/wai-aria-1.2/#namefromprohibited): a <div>, a <p> or a <code> has none. Read once, and only where asked. */
const nameableRoles = (el) => {
  const { roles, elements } = rolesOf(), of = boundRoleOf(el) ? [boundRoleOf(el)] : elements.filter(([e]) => e.name === el).flatMap(([, r]) => r);
  return [...new Set(of)].filter((r) => roles[r] && !roles[r].nameFrom.includes('prohibited')).map((r) => ({ role: r, ...roles[r] }));
};
/* Whether an element can be given a name: one with no role of its own can (a <summary>, an <iframe>), but for those
   HTML-ARIA prohibits a name on (https://www.w3.org/TR/html-aria/#docconformance, "Naming Prohibited"). */
const UNNAMED = new Set(['label', 'legend', 'figcaption']);
export const takesName = (el) => !UNNAMED.has(el) && (nameableRoles(el).length > 0 || (!boundRoleOf(el) && !rolesOf().elements.some(([e]) => e.name === el)));
/* Whether a reader is told nothing of what an element holds: ARIA's children presentational, of its one role. */
export const hidesInside = (el) => { const xs = nameableRoles(el); return xs.length > 0 && xs.every((r) => r.childrenPresentational); };
/* Whether HTML names an element by its alt: one it embeds that takes it, an <img>
   (https://html.spec.whatwg.org/multipage/images.html#alt). */
export const namedByAlt = (el) => !!contentOf()[el] && takes(el, 'alt') && kindNames(contentOf()[el].categories).includes('embedded');
/* Whether an element must have a name and its content gives none (a dialog, a meter, a progress bar), one that holds a
   value of its own (a select, a textarea: HTML's submittable elements) aside, as what is drawn in it is that value. */
const namedApart = (el) => !!contentOf()[el] && !VOID.has(el) && !kindNames(contentOf()[el].categories).includes('submittable')
  && nameableRoles(el).some((r) => r.accessibleNameRequired && !r.nameFrom.includes('contents'));
const ownParts = (c) => [...partsOf(c).values()].filter((x) => !x.inside && !x.slotted);
/* The components it places that its library says are a heading or a <label>. */
const titlesIn = (c, library) => ownParts(c).filter((x) => { const m = x.e.kind === 'instance' && placedOf(library, x.e), said = m && nativeOf(m); return !!said && (said === 'label' || nameableRoles(said).some((r) => r.role === 'heading')); });
/* The part that names such an element, or a group drawn in its role: { id }, with `first`, of how many texts it is the first; or { many }, the ids where several could and
   the contract states none; or null. Stated: the one placed component its library says is a heading or a <label>, else the
   only text of its own. Tested by test-markup-kinds-display.mjs. */
export function namingPartOf(c, library = {}) {
  const el = controlOf(c), ask = kindAsks(c).parts.root, rule = ask && roleRule(ask.role.value);
  // (an input inside its own <label> is named by the words there)
  if ((ask && ask.name.by === 'aria-label') || wrappedOf(c)) return null;
  // (the one part its row ties to a heading, where its page names it by another element)
  if (ask && ask.name.value.includes('aria-labelledby') && (el || rootRole(c))) { const t = Object.entries(kindAsks(c).parts).filter(([id, p]) => id !== 'root' && p.role.value === 'heading'); if (t.length === 1) return { id: t[0][0] }; }
  // (the one part its row ties to an element its page takes the name from, a table's caption)
  if (ask) { const t = Object.entries(kindAsks(c).parts).filter(([id, p]) => id !== 'root' && p.element.value && p.element.value === p.part && ask.name.value.includes(p.part)); if (t.length === 1) return { id: t[0][0] }; }
  // (a <fieldset> whose kind the project states, by the one <legend> placed straight in it)
  if (ask && el === 'fieldset' && ask.element.value === el) { const xs = Object.entries(c.anatomy || {}).filter(([, e]) => e.parent === 'root' && e.kind === 'instance' && placedOf(library, e) && controlOf(placedOf(library, e)) === 'legend'); if (xs.length === 1) return { id: xs[0][0], child: true }; }
  // (the text of the prop its Component kinds row says names it, where its role takes no name from its content)
  if (rule && ask.name.by && !entryOf(c) && !rule.nameFrom.includes('contents') && !rule.nameFrom.includes('prohibited') && (rootRole(c) || (el && ask.role.native))) {
    const p = Object.entries(c.props || {}).filter(([k, x]) => k === ask.name.by || x.figma === ask.name.by).map(([, x]) => x);
    if (p.length === 1 && (p[0].sets || []).length === 1) return { id: p[0].sets[0] };
  }
  // (a box in a role its page names by another element: by the one label or heading placed in it)
  if (!el) { const xs = rule && ask.name.value.includes('aria-labelledby') && !rule.nameFrom.includes('contents') && rootRole(c) ? titlesIn(c, library) : []; return xs.length === 1 ? { id: xs[0].id } : null; }
  if (boundRoleOf(el) === 'group') { const [t, ...rest] = titlePartsOf(c); return t ? { id: t.id, first: rest.length ? rest.length + 1 : 0 } : null; }
  if (boundRoleOf(el) || !namedApart(el)) return null;
  const heads = titlesIn(c, library), from = heads.length ? heads : ownParts(c).filter((x) => x.e.kind === 'text');
  return from.length > 1 ? { many: from.map((x) => x.id) } : from.length ? { id: from[0].id } : null;
}
export const iconOnlyOf = (c, library = {}) => (!!controlOf(c) && !titlePartOf(c) && takesName(nativeOf(c)) && !namingPartOf(c, library) && !unnamedKind(c, library)) || mustBeNamed(c, library);
/* Whether its kind asks no name of its caller. Only a role WAI-ARIA has stand in another (its required context role: a row, a
   cell, a column header), which a reader is told as part of that one; a role that stands alone (a nav, one of several on a
   page) is still asked for, whatever its page leaves out. Of those: its page states no source of a name and the role needs
   none (a table's row), or the name is its content and a component placed in it brings the words (a sort button in a header). */
const unnamedKind = (c, library) => {
  const ask = kindAsks(c).parts.root, rule = ask && !ask.name.by && roleRule(ask.role.value);
  if (!rule || !rule.context.length) return false;
  if (!ask.name.value.length) return !rule.accessibleNameRequired;
  return ask.name.value.includes('content') && rule.nameFrom.includes('contents') && ownParts(c).some((x) => { const m = x.e.kind === 'instance' && placedOf(library, x.e); return !!m && (!!titlePartOf(m) || !!controlOf(m)); });
};
export { interactive, SVG_TAGS, svgTree, svgNode, storedIcons, sharedIcons };
/* Whether a <label> can name it, one of HTML's labelable elements. */
export const labelable = (el) => !!contentOf()[el] && kindNames(contentOf()[el].categories).includes('labelable');
export const roleRule = (role) => rolesOf().roles[role] || null;
/* The role a part's kind asks, as the markup can say it on `el` (null: a box): { role }, written; {}, the element's own or
   none asked; { why }, not written, as the role alone would claim what the element does not do or lacks a state the role
   requires (`has`: the aria attributes it is given). */
export function roleFor(ask, el, has = []) {
  const { value: role } = ask.role, rule = roleRule(role), wants = ask.element.value;
  if (!role || role === 'generic' || (el && implicitRole(ask.type.value ? `${el}[type=${ask.type.value}]` : el, rolesOf()) === role)) return {};
  // (a link's role comes with its href, its caller's to give, so none is written over it; an <a> its page says has no href
  // has no role of its own, and says it)
  if (el === 'a' && (ask.attributes.value || {}).href !== false && implicitRole('a[href]', rolesOf()) === role) return {};
  // (a role that owns others, a listbox its options, is their box: its items are what a person works)
  // (HTML calls an <img> interactive for its usemap alone: a part its page gives no key and no focus is none)
  if (interactive(wants) && [...(ask.focus || []), ...(ask.keys || [])].length && !interactive(el) && !(rule && rule.owns.length)) return { why: `a ${role} is a <${wants}>, whose focus and keys no role gives a ${el ? `<${el}>` : 'box'}: name it in audit-settings components.elements, or place a component that is one` };
  const lacks = rule ? rule.requiredProps.filter((a) => !has.includes(a)) : [];
  if (lacks.length) return { why: `role ${role} requires ${lacks.join(', ')}, and the row's States give${lacks.length > 1 ? ' them' : ' it'} from no prop: not written` };
  // (a role that must own others, WAI-ARIA's required owned elements, where its page gives it children in roles and none is
  // one: a <dl>'s terms are no list items, so on its own element nothing is written, as the element says it)
  if (rule && rule.owns.length && ask.others && ask.others.length && !ask.others.some((r) => ownedBy(role).has(r))) return el === wants ? {} : { why: `a ${role} must hold ${rule.owns.join(' or ')}, and its page gives it ${ask.others.join(', ')}: not written; audit-settings components.elements naming ${wants} says it` };
  return { role };
}
// the roles a role must own, and those these must in turn (a grid's rows, their cells)
const ownedBy = (role, seen = new Set()) => { for (const r of (roleRule(role) || { owns: [] }).owns) if (!seen.has(r)) { seen.add(r); ownedBy(r, seen); } return seen; };
/* Whether a component draws no word at some combination of its props: no text, no component placed, no slot; the design
   then says nothing a reader is told. */
export const drawsNoWords = (c) => {
  const says = (all) => Object.entries(all).some(([id, e]) => id !== 'root' && e && ['text', 'instance', 'slot'].includes(e.kind)), D = variantDefaults(c);
  return Object.keys(c.anatomy || {}).length > 1 && combinations(c).some((w) => !says(expand(c, { ...D, ...w })));
};
/* The role an element has of itself, said on it where a web component's or a snippet's own element stands between it and the
   one HTML asks it to sit in or hold (a <ul> and its <li>): said in so many words a role reaches through a box of no role
   (WAI-ARIA 1.2, required owned elements), where the element alone does not (axe's `list` and `listitem`). Null for one
   HTML holds anywhere. */
export function roleApart(el) {
  if (!el || !contentOf()[el] || interactive(el)) return null;
  const role = implicitRole(el, rolesOf()), rule = roleRule(role);
  return rule && ((rule.context.length && !mayHold('body', el)) || (rule.owns.length && !mayHold(el, null))) ? role : null;
}
/* The role the kind writes on a component's own element, or null (a text entry's is its input's). */
export const asksInput = (c, ask) => !!ask && !!entryOf(c) && ['input', 'textarea'].includes(ask.element.value);
export const rootRole = (c) => { const ask = kindAsks(c).parts.root; return ask && !wrappedOf(c) && !asksInput(c, ask) && !boundRoleOf(controlOf(c)) ? roleFor(ask, controlOf(c), ask.states.stated.map((s) => s.attr.split('=')[0])).role || null : null; };
/* Whether its caller must name it: its row's Name says aria-label, a name set in code, and its role takes one; or the role
   written must have one (WAI-ARIA) and nothing drawn gives it. */
const mustBeNamed = (c, library) => {
  const ask = kindAsks(c).parts.root;
  if (!ask) return false;
  const rule = roleRule(rootRole(c));
  if (ask.name.by === 'aria-label') { const own = rule || (controlOf(c) || asksInput(c, ask) ? roleRule(ask.role.value) : null); return !!own && !own.nameFrom.includes('prohibited'); }
  return !!rule && rule.accessibleNameRequired && !(rule.nameFrom.includes('contents') && titlePartOf(c)) && !namingPartOf(c, library);
};
/* The accessible names a component requires from its caller, in code (figma-standard rule 40; Figma states none: delegated
   by the person, agreed between the round-trip session and a project's session, 2026-12-17): an icon-only control's own, `label`,
   its aria-label; and, for each control (or holder of one) it places itself, one named camelCase(part id) + the placed
   one's name (`iconButton_2Label`, a holder's holder `toolbarCloseLabel`), passed down as that one's (`passes`, at
   `part`). Only the component each part places in the base: one a variant swaps in requires none here. React's type
   requires each, so none is a gap (eval lists them, requiredIn); the snippet, untyped, says them. Tested by test-to-markup.mjs. */
export const partArg = (id) => { const m = /^(.*?)(_\d+)?$/.exec(String(id)); return camel(m[1]) + (m[2] || ''); };
export function callerNamesOf(c, library = {}, seen = new Set()) {
  if (seen.has(placedFolder(c) || c.component)) return [];
  const words = codeWords(c), out = iconOnlyOf(c, library) && !words.has('label') ? [{ name: 'label', part: null, passes: null }] : [];
  // (and what a <select> chooses from, which no design states: at its own root, passed to no attribute)
  if ((wrappedOf(c) || {}).element === 'select' && !words.has('options')) out.push({ name: 'options', part: 'root', passes: 'options', type: 'options' });
  // (a name code gave a prop of its own is that prop's, never asked for a second time: unsaidOf's one-name)
  if (!library || !Object.keys(library).length) return out;
  const all = everyLayer(c);
  const inside = (id) => insidePlaced(all, id, library);
  const deeper = new Set([...seen, placedFolder(c) || c.component]);
  // (and what a part of its kind asks that nothing here gives, `attr` the attribute it is on that part: to-markup-ties.mjs)
  for (const x of tiesOf(c, library, deeper).asked) if (!words.has(x.name)) out.push({ name: x.name, part: x.part, passes: x.attr, attr: x.attr, type: x.type });
  for (const [id, e] of Object.entries(all)) {
    const m = e && e.kind === 'instance' && !inside(id) ? placedOf(library, e) : null;
    if (!m || isSelf(m, c)) continue;
    for (const x of callerNamesOf(opened(m, library), library, deeper)) { const name = partArg(id) + x.name[0].toUpperCase() + x.name.slice(1); if (!words.has(name)) out.push({ name, part: id, passes: x.name, ...(x.type && { type: x.type }) }); }
  }
  return out;
}
/* The destination of each link a component places, which only its caller knows, in React: `<part>Href`, passed down as that
   link's href, through a holder as a name is; the page's own to give in the other two (a web component's `parts`, a
   snippet's gap). `taken`: the names its props and names have, which one of these steps off. Tested by test-markup-kinds-display.mjs. */
export function callerLinksOf(c, library = {}, taken = new Set(), seen = new Set()) {
  if (seen.has(placedFolder(c)) || !Object.keys(library).length) return [];
  const all = everyLayer(c), out = [], deeper = new Set([...seen, placedFolder(c)]);
  for (const [id, e] of Object.entries(all)) {
    const m = e && e.kind === 'instance' && !insidePlaced(all, id, library) ? placedOf(library, e) : null;
    if (!m || isSelf(m, c)) continue;
    const within = opened(m, library), theirs = linkNamesOf(within, library, deeper);
    for (const passes of theirs) { const plain = partArg(id) + cap(passes), name = taken.has(plain) ? optionName(plain, taken) : plain; out.push({ name, part: id, passes, link: true }); }
  }
  return out;
}
/* The names a component takes its links' destinations by: its own `href`, where no prop of its own has that name in code, and
   each link's it places. */
export function linkNamesOf(c, library = {}, seen = new Set()) {
  const taken = namesTaken(c, library);
  return [...(controlOf(c) === 'a' && !taken.has('href') ? ['href'] : []), ...callerLinksOf(c, library, taken, seen).map((x) => x.name)];
}
export const namesTaken = (c, library) => new Set([...argsOf(c, library, JS, settingsOfContract(c)).props, ...callerNamesOf(c, library)].map((x) => x.name));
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
export { ICONS };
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
function iconCallOf({ icons, components, naming, framework }) {
  if (framework === 'web-components' || framework === 'react') return { call: { inline: true }, why: null };
  if (framework !== 'kirby') return { call: null, why: `how ${framework || 'this framework'}'s markup calls the project's icon component no source states` };
  const rel = components ? path.relative(components, icons) : '..', folder = rel.split(path.sep)[0];
  if (!components || !rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.split(path.sep).length < 2) return { call: null, why: 'paths.icons is in no component\'s folder, so no icon component is known to read it' };
  const file = path.join(components, folder, `${folder}.php`);
  if (!fs.existsSync(file)) return { call: null, why: `${folder}, the folder paths.icons is in, holds no snippet ${folder}.php` };
  const src = fs.readFileSync(file, 'utf8'), dir = path.relative(path.join(components, folder), icons).split(path.sep).join('/');
  const given = (v) => new RegExp(`\\$${v}\\s*\\?\\?`).test(src);
  const m = new RegExp(`['"]/?${literalRe(dir)}/['"]\\s*\\.\\s*\\$(\\w+)\\s*\\.\\s*['"]-['"]\\s*\\.\\s*([^;]*?)\\s*\\.\\s*['"]\\.svg['"]`).exec(src);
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
   `{ at: [{ v, component, key, set, name, stem, size, file, stated }], call }` where paths.icons holds every file (each one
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
    return set == null ? null : { v, component, key: typeof key === 'string' ? key : null, set, name: iconNamed(library, component, key), stem, size, file: size == null ? null : (k && k.files[size]) || `${stem}-${size}.svg` };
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
/* How the markup draws a part that may be the project's own icon (ownIconOf), `part` one of partsOf's: { own, icons, icon,
   slot, toHeld, snippet, inline }. `icons`, the props that swap it by name, `icon` the one that drives it (one alone, or
   the one the layer says); `slot`, the prop whose content it takes; `toHeld`, one the library does not hold that a variant
   swaps for one it holds. `snippet` or `inline`, where the part is drawn whole as that icon, by the project's icon
   component or in place, so none of its own layers is drawn: never where a caller's content takes its place, where a
   prop of its own names the glyph (swapKeysOf), or where one drawing would not do for every variant. One owner for the
   markup, its parity mapping and the sheet's rules (ownIconParts). `props`, propsOf's in the same language; `php`, a
   snippet's. */
export function ownIconDrawn(c, { id, e }, library, props, php = false) {
  // (one alone, or the one the layer says drives it; several and none said, none taken: the mark's gap, no-guess row 81)
  const icons = props.filter((x) => x.type === 'icon' && (x.p.swaps || []).includes(id)), icon = icons.length === 1 ? icons[0] : icons.find((x) => x.key === e.swappedBy) || null;
  const slot = props.find((x) => x.type === 'node' && ((x.slots || [x.slot]).includes(id) || (x.p.swaps || []).includes(id))) || null;
  const unheld = e.kind === 'instance' && !placedOf(library, e);
  // (a component the library does not hold that a variant swaps for one it holds: drawn as each alternative, the mark
  // where none swaps it, the held one where its variant holds: the markup's instanceOut)
  const toHeld = !icon && unheld && (c.variants || []).some((v) => { const sw = swapIn(v, id); return !!sw && !!placedOf(library, { ...e, component: sw.component, key: sw.key }); });
  const own = ownIconOf(c, id, library), taken = icon || unheld ? !toHeld : e.kind === 'container' && !!e.foreign && !slot;
  const whole = !!own && !!own.at && taken && icons.length <= 1 && !(!icon && unheld && [...swapKeysOf(c, id)].some((k) => e.with && typeof e.with[k] === 'string'));
  // (in place, the glyph the design places, each variant's; where a prop gives it, the one it names (`stored`, swapOf),
  // every variant placing that one component)
  return { own, icons, icon, slot, toHeld, snippet: whole && php && !!own.call.snippet && (!icon || icon.own === id), inline: whole && !php && !!own.call.inline && (!icon || (!!icon.stored && own.at.every((x) => x.component === e.component))) };
}
/* The parts of a component the markup draws whole as the project's own icon (ownIconDrawn), by id: no element carries a
   hook of a layer under one, at any combination. One kept inside a placed component is that component's to draw, layers
   and all (to-markup-insides), so one of them only where asked (`placed`: a mapping says what its page holds, not what
   its own markup draws), wherever the project's icon component or file draws that glyph. Asked by to-code's command,
   for the sheet's rules, and by toParity. */
export function ownIconParts(c, library, { framework = null, settings = HOUSE, placed = false } = {}) {
  if (!library || !library[ICONS]) return [];
  c = opened(c, library);
  const php = framework === 'kirby', props = propsOf(c, library, php ? PHP : JS, settings);
  const whole = (x) => { if (!x.inside) { const d = ownIconDrawn(c, x, library, props, php); return d.snippet || d.inline; } const own = placed && ownIconOf(c, x.id, library); return !!own && !!own.at && !!(php ? own.call.snippet : own.call.inline); };
  return [...partsOf(c, settings).values()].filter((x) => x.id !== 'root' && !x.ring && whole(x)).map((x) => x.id);
}
const noneAt = (sizes) => `an icon the project stores no drawing of at ${sizes.join(' or ')}`;
/* Which drawing a name means to a prop that takes one by name (`x`, propsOf's, of type icon), as a holder gives it, `v`,
   and the key it states beside it: { name, why }. `name`, the one it has in code: a stored icon's (iconNamed), or that
   of the library's own drawing of that key; any other, itself; a snippet's, its file's stem, which the icon component is called by. `why`, where the prop draws stored icons (`x.stored`, the
   sizes it draws them at) and none of that name is stored at each of them, which is what its type refuses (to-markup-write
   ownIconsFile) and what would draw nothing: not passed, said. `unsure`, a name two of the project's icons share
   (sharedIcons): passed, never the placed one's default for it, and said: drawn in place it is a mark with that name and no
   drawing, and a snippet's icon component opens the one file stored. One answer for a default (swapOf), what a holder passes
   (to-markup-part placedItem, givenOf) and its gap. Tested by test-to-markup-icons.mjs. */
export function drawingNamed(library, x, v, key = null) {
  if (!x.stored) { const m = heldByKey(library, key); return { name: m && isDrawing(m) ? m.component : codeValueOf(x, v), why: null }; }
  const name = iconNamed(library, v, key), files = storedIcons(library).get(name), lacks = x.stored.filter((size) => !(files || {})[size]);
  if (sharedIcons(library).has(name)) {
    const I = library[ICONS], stem = I.call.inline ? null : require('../snapshot/spec.cjs').slug(name), none = stem ? x.stored.filter((size) => !I.files.has(`${stem}-${size}.svg`)) : [];
    if (none.length) return { name: stem, why: noneAt(none) };
    return { name: stem || name, why: null, unsure: `a name two of the project's icons share, their store holding one drawing, and nothing says of which: passed by its name, ${stem ? 'which draws the one stored' : 'its mark left empty for the project to draw'}` };
  }
  const file = files && !library[ICONS].call.inline && Object.entries(files)[0];
  return { name: file ? file[1].slice(0, -`-${file[0]}.svg`.length) : name, why: !files ? "no icon the project's stored icons draw by that name" : lacks.length ? noneAt(lacks) : null };
}
/* The project's own icon files a component draws in place (ownIconOf, `inline`), each { file, svg } as paths.icons
   holds it, by file: what of the project's a drawing of it reads beside its contract (eval.mjs selfKeys). One that takes
   an icon by name draws any of them. */
export function ownIconFiles(c, library) {
  const I = library && library[ICONS];
  if (!I || !I.call || !I.call.inline) return [];
  const ids = new Set([...Object.keys(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.keys(v.add || {}))]);
  const files = new Set([...ids].flatMap((id) => (ownIconOf(c, id, library) || {}).at || []).map((x) => x.file));
  if (propsOf(c, library, JS, settingsOfContract(c)).some((x) => x.stored)) for (const bySize of storedIcons(library).values()) for (const f of Object.values(bySize)) files.add(f);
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
   - element, checked-axis, text-entry, state-axis: a setting unsaid (to-code unsaidSettings);
   - unusable-name: a prop whose id (its Figma name camel-cased, `a}b`) is no name code can use: no
     argument is written for it (propsOf), never one renamed, which is the project's to rule (2026-12-17);
   - no-such-prop, no-such-value: what this component gives a placed one that the placed one's contract does not have
     (lackOf), at the base, a variant or inside another placed one: not passed, so it draws at its default there;
   - content-model: the element stated for it stands, or holds a part, where HTML does not allow it (misplacedIn);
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
export const wordsOfProp = (c, p) => {
  const all = [c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})], set = [];
  for (const id of p.sets || []) { for (const A of all) if (A[id]) set.push(A[id].content); for (const v of c.variants || []) { const said = (v.set || {})[`${id}.content`]; if (said !== undefined && !/^\{.+\}$/.test(said)) set.push(said); } } // (one that gives the layer another prop's words says none of this one's)
  const ws = [...new Set(set)];
  return ws.length === 1 && typeof ws[0] === 'string' && !/^\{.+\}$/.test(ws[0]) ? ws[0] : undefined;
};
/* What a gap over a mark, or an icon drawn from its layers, adds where the project has no folder of its own icons (no
   ICONS on `library`): the setting that has such an icon drawn from its file (withProjectIcons). '' where it has one. */
export const iconsUnset = (library) => (library[ICONS] ? '' : '; an icon of the project\'s own is drawn from its file once snapshot.config.json paths.icons names the folder that holds it');
/* A mark of a component no library the project reads holds, as the gap that says it: one owner, for a part of this
   component's own (unsaidOf) and one it sets inside a placed component (to-markup-insides insideOf). */
export const unreadMark = (library, id, e) => ({ at: id, kind: 'unread-library', component: e.component, key: e.key, why: `${partName(id)}: ${e.component}, a component no library the project reads holds${originSaid(library, e.key)}: drawn as a mark of its name, never taken for an icon (no icon library is declared to hold it); frontend-build's to draw${iconsUnset(library)}` });
export function unsaidOf(c, library = {}, lang = JS, settings = HOUSE) {
  // (as build draws it: another library's instance whose insides the contract records drawn open, layers.mjs openForeign)
  c = opened(c, library);
  const out = [...unsaidSettings(c)];
  // (a prop whose id is no name code can use: no argument is written for it (propsOf), so the component draws at its default
  // there; never renamed, as no setting names a prop's code name: its id is its Figma name camel-cased, layers.mjs propIds)
  for (const [key, p] of Object.entries(c.props || {})) if (!USABLE.test(key)) out.push({ at: `props.${key}`, kind: 'unusable-name', why: `${p.figma || key}: its code name, ${str(key)}, is no name code can use (letters, digits, _ and $), so no argument is written for it and the component draws at its default there; no setting names a prop's code name, which is its Figma name camel-cased (layers.mjs propIds): a Figma name of letters and digits gives one; frontend-build's to draw` });
  // (a prop whose name another has, or no caller can say, argsOf: no argument either, never renamed)
  const figmaOf = (x) => x.p.figma || x.key;
  for (const x of argsOf(c, library, lang, settings).left) out.push({ at: `props.${x.key}`, kind: x.by ? 'one-name' : 'unusable-name', why: x.by
    ? `${figmaOf(x)} and ${figmaOf(x.by)}: both are ${x.name} in code, and one argument answers to one prop: it is ${figmaOf(x.by)}'s${x.by.coded ? ', which code named it' : ''}, and none is written for ${figmaOf(x)}, drawn at its default; rename either in its source`
    : `${figmaOf(x)}: no caller can pass a ${lang.php ? 'snippet' : 'component'} a prop named ${x.name}, so no argument is written for it and the component draws at its default there; rename it in its source` });
  // (a layer a boolean off by default shows, its own name not recorded, or unset by a variant: its id may hold the
  // boolean's name, so its id's words are its name in the parity mapping's paths, as to-figma draws it, and said)
  const off = booleanRoles(c).off;
  for (const key of off) for (const id of c.props[key].shows || []) {
    const fig = figmaOf({ p: c.props[key], key }), held = [(c.anatomy || {})[id], ...(c.variants || []).map((v) => (v.add || {})[id])].filter(Boolean);
    const nameless = held.some((e) => e.name == null && slotLayerName(e, c.props) == null) || (c.variants || []).some((v) => (v.set || {})[`${id}.name`] === null);
    if (nameless && ownLayerId(id, { shownBy: fig, shownKey: key }, off) !== id && !out.some((u) => u.kind === 'unnamed' && u.at === id)) out.push({ at: id, kind: 'unnamed', why: `${id}'s name: the contract records none, and its id may hold its boolean's (${fig}): read as ${partName(id)}` });
  }
  // (a swap whose every layer says another swap drives it, wherever it is drawn: kept as its own prop, swapsApart, and what
  // it draws said by nothing; a layer that says no driver at all is said where it is drawn, build's `ambiguous`)
  const driven = Object.entries({ ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) }).map(([id, e]) => [id, new Set([(e || {}).swappedBy, ...(c.variants || []).flatMap((v) => [(v.set || {})[`${id}.swappedBy`], ((v.add || {})[id] || {}).swappedBy])].filter(Boolean))]);
  for (const [key, p] of Object.entries(c.props || {})) {
    const on = p.type === 'instance' ? driven.filter(([id]) => (p.swaps || []).includes(id)) : [];
    if (on.length && on.every(([, by]) => by.size && !by.has(key))) out.push({ at: `props.${key}`, kind: 'ambiguous', why: `${p.figma || key}: linked to ${on.map(([id]) => partName(id)).join(' and ')}, which another swap drives at every combination: its argument draws nothing, and what it swaps is frontend-build's to say` });
  }
  // (names the design tells apart that code spells alike, a space for a dash, or two properties of one name: propIds numbers
  // one of them, so both are said; a name code gave stands. Both are written, so nothing is left out: unsaidIn's WRITTEN)
  const alike = new Map();
  for (const [key, p] of Object.entries(c.props || {})) if (p.figma && !codeWord(c, p)) { const word = camel(bareProp(p.figma)); alike.set(word, [...(alike.get(word) || []), [key, p]]); }
  for (const [word, xs] of alike) if (xs.length > 1) out.push({ at: `props.${xs[0][0]}`, kind: 'numbered-name', why: `${xs.map(([, p]) => str(p.figma)).join(' and ')}: ${xs.length} properties in the design and one name in code, ${word}, so they are ${xs.map(([k, p]) => `${k} (${str(p.figma)}${p.type === 'boolean' ? ', a boolean' : ''})`).join(' and ')} here: rename either in the design` });
  if (iconOnlyOf(c, library) && codeWords(c).has('label')) out.push({ at: 'root', kind: 'one-name', why: 'its accessible name: label is a prop of its own in code, so its caller is not asked for a second one: whether that prop is the name, frontend-build\'s to say' });
  // (an element the settings name that HTML does not have: its props are named as any element's)
  for (const el of elementsOf(c)) if (!isElement(el) && !el.includes('-')) out.push({ at: 'root', kind: 'no-element', why: `its element: audit-settings components.elements says <${el}>, which HTML does not have: correct it there` });
  const all = everyLayer(c);
  const held = library && Object.keys(library).length;
  out.push(...misplacedIn(c, all, library));
  // (an instance inside a held placed one is that component's file's to say, never this one's)
  const insideHeld = (id) => !!held && insidePlaced(all, id, library);
  for (const [id, e] of Object.entries(all)) {
    if (!e || e.kind !== 'instance' || insideHeld(id)) continue;
    const m = held ? placedOf(library, e) : null;
    if (held && !m && !ownIconOf(c, id, library) && !Object.keys(all).some((k) => k.startsWith(`${id}/`))) out.push(unreadMark(library, id, e));
  }
  // (and a component a variant swaps in for a part, by its name and key, where no library holds it)
  if (held) for (const v of c.variants || []) for (const k of Object.keys(v.set || {})) {
    if (!k.endsWith('.component')) continue;
    const id = k.slice(0, -'.component'.length), sw = swapIn(v, id);
    if (sw && sw.component && !placedOf(library, sw) && !(library[ICONS] && library[ICONS].named.has(sw.component)) && !out.some((u) => u.kind === 'unread-library' && u.at === id && u.component === sw.component)) out.push({ at: id, kind: 'unread-library', component: sw.component, key: sw.key, why: `${partName(id)}: ${sw.component}, which a variant swaps in, a component no library the project reads holds${originSaid(library, sw.key)}: drawn as a mark of its name, never taken for an icon; frontend-build's to draw${iconsUnset(library)}` });
  }
  // (and one a variant places by its key alone, the part's name kept: another set of that name no library holds, a carbon
  // time picker's Select menu at Warning, 2026-12-17; the part is drawn as the base places it, so the key is said)
  if (held) for (const v of c.variants || []) for (const [k, key] of Object.entries(v.set || {})) {
    if (!k.endsWith('.key') || typeof key !== 'string') continue;
    const id = k.slice(0, -'.key'.length), e = all[id];
    if (swapIn(v, id) || !e || e.kind !== 'instance' || insideHeld(id) || placedOf(library, { component: e.component, key }) || out.some((u) => u.kind === 'unread-library' && u.at === id && u.key === key)) continue;
    out.push({ at: id, kind: 'unread-library', component: e.component, key, why: `${partName(id)}: ${e.component}, which a variant places at another key, a component no library the project reads holds${originSaid(library, key)}: drawn as the base places it; frontend-build's to draw` });
  }
  // (a value this one gives a placed component that it cannot take, base or variant: not passed, so the placed one draws at
  // its default, said where it is given (lackOf; review of 34e44c67, report 35b223f5). Each variant's held to the
  // component drawn there, which it may swap in with its own props; one given inside a placed one, givenOf's to say)
  if (held) {
    // (each placed component's props read once, however many variants give it a value)
    const asked = new Map(), D = variantDefaults(c), gives = (v) => Object.values(v.add || {}).some((e) => e && e.kind === 'instance') || Object.keys(v.set || {}).some((k) => /\.(with|component|key)(\.|$)/.test(k));
    for (const A of [c.anatomy || {}, ...(c.variants || []).filter(gives).map((v) => expand(c, { ...D, ...v.when }))]) for (const [id, e] of Object.entries(A)) {
      if (!e || e.kind !== 'instance' || !e.with || typeof e.with !== 'object' || insidePlaced(A, id, library)) continue;
      const m = placedOf(library, e);
      if (m && !asked.has(m)) asked.set(m, { left: argsOf(m, library, lang, settings).left, said: new Map() });
      if (m) for (const [fig, v] of Object.entries(e.with)) {
        const { left, said } = asked.get(m), k = JSON.stringify([fig, v]);
        if (!said.has(k)) said.set(k, lackOf(m, fig, v, library, lang, settings, left));
        const l = said.get(k), at = l && `${id}.with.${l.at}`;
        if (l && !out.some((u) => u.kind === l.kind && u.at === at && (l.kind !== 'no-such-value' || u.why === `${partName(id)}: ${l.why}`))) out.push({ at, kind: l.kind, why: `${partName(id)}: ${l.why}` });
      }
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
  // (a text's type is one string, or its fields where one is bound, derive.cjs textBindings: Auto is a line height of 0 in both)
  const auto = new Set(), isAuto = (t) => (t && typeof t === 'object' ? t : typeOfValue(t) || {}).lineHeight === 0;
  for (const [id, e] of Object.entries(all)) if (e && isAuto(e.typography)) auto.add(id);
  for (const v of c.variants || []) for (const [k, x] of Object.entries(v.set || {})) if (k.endsWith('.typography') && isAuto(x)) auto.add(k.slice(0, -'.typography'.length));
  for (const id of [...auto].sort()) out.push({ at: id, kind: 'line-height', why: `${partName(id)}: Figma's Auto line height, written normal, which the browser takes from the font's metrics (CSS 2.1 §10.8.1): the two need not draw one height` });
  return out;
}
/* Whether HTML's index of elements lets `up` hold `el` (html-content.mjs, its conditions not read), and the parents that
   name it. */
let CONTENT = null;
const contentOf = () => CONTENT || (CONTENT = htmlContent().elements);
// (`el` null: a custom element, in every flow and phrasing place, https://html.spec.whatwg.org/multipage/custom-elements.html#custom-elements-core-concepts)
export const mayHold = (up, el) => { const kids = kindNames(contentOf()[up].children); return kids.includes(el) || (el ? kindNames(contentOf()[el].categories) : ['flow', 'phrasing', 'transparent']).some((k) => kids.includes(k)); };
const namedBy = (el) => Object.keys(contentOf()).filter((up) => kindNames(contentOf()[up].children).includes(el)).sort();
/* Where the element the settings state for a component stands or holds what HTML does not allow (report ab361a84; HTML
   Standard, 4.10.7 select, 4.10.10 option, 4.9.8 tr, 4.9.9 td, their content models and contexts): said, as the file still
   writes it. One in a role of its own (boundRoleOf) is drawn as a div, so it stands anywhere. Its children only where the
   element names each it takes (a tr, a select): what flow or phrasing content allows is counted on the page drawn,
   ships.mjs `content`. */
function misplacedIn(c, all, library) {
  const el = controlOf(c), out = [], add = (at, why) => out.push({ at, kind: 'content-model', why });
  if (!el || boundRoleOf(el) || !contentOf()[el] || VOID.has(el)) return out;
  const names = (xs) => xs.map((x) => `<${x}>`).join(', ');
  if (!mayHold('body', el)) add('root', `its element: HTML allows <${el}> only in ${names(namedBy(el))}, and this file does not write one round it, so the parser drops it wherever its holder is no such element; frontend-build's to place`);
  const closedOf = (up) => { const kids = kindNames(contentOf()[up].children); return ['flow', 'phrasing', 'transparent'].some((k) => kids.includes(k)) ? null : kids; }, closed = closedOf(el);
  if (closed) for (const [id, e] of Object.entries(all)) {
    if (!e || id === 'root' || insidePlaced(all, id, library)) continue;
    const m = e.kind === 'instance' ? placedOf(library, e) : null, said = m && controlOf(m);
    if (said && boundRoleOf(said) && mayHold(el, said)) { add(id, `${partName(id)}: ${m.component} is an <${said}>, which <${el}> holds, and is drawn as a <div> in its role: no <${said}> of the <${el}>, which has none to choose; frontend-build's to write`); continue; }
    // (its holder: the component's own element, or a layer drawn as one of that element's, a table's <tr>)
    const up = e.parent === 'root' ? el : layerElement(c, e.parent), kids = up && closedOf(up);
    if (!kids) continue;
    // (a layer inside an element is a span, to-markup-build.mjs drawnNode, where it is none of that element's own)
    const drawn = m ? cellOf(c, id, heldOf(library)) || elementsOf(m).at(-1) : layerElement(c, id) || 'span';
    if (contentOf()[drawn] && !mayHold(up, drawn)) add(id, `${partName(id)}: drawn as a <${drawn}>, which HTML does not allow in <${up}> (it holds ${kids.join(', ')}); frontend-build's to write`);
  }
  return out;
}
/* Whether a layer, of `all` (everyLayer), sits inside a placed component the library holds. */
export const insidePlaced = (all, id, library) => { for (let up = (all[id] || {}).parent; up; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance' && placedOf(library, all[up])) return true; return false; };
export const at = (c, id) => (c.anatomy || {})[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
/* The elements a component's props reach: its native control (an option is a div in its role, boundRoleOf), a text
   entry's box and its input, else the box or span it is. A name any of them keeps is a clash. */
export const elementsOf = (c) => {
  const control = controlOf(c), entry = entryOf(c), wrapped = wrappedOf(c);
  return wrapped ? [wrapped.element, control] : control ? [boundRoleOf(control) ? 'div' : control] : entry ? [entry.element || 'input', 'div'] : [phrasing(c) ? 'span' : 'div'];
};
/* What a prop's name would take from the elements this component's props reach (code-names.mjs takenFrom), or null. */
export const takenBy = (c, x, lang = JS) => takenFrom(x, elementsOf(c), lang);
/* Whether the component's names are code's own: read from the library's own code (toolkit-standard §D 27), where code
   built from the design is read back under the source's names (from-code readFrom, `governed`). A contract read before
   that was recorded is judged by its library's own source setting: ruled Figma's, the names are Figma's. */
const namedByCode = (c) => !!c.code && c.code.from === 'code' && !(c.code.governed ?? settingsOfContract(c).source === 'figma');
/* The name code itself gave a prop, or null: one read from code is code's own, whatever Figma spells it. A name two props
   carry, a swap and the boolean that shows it, names neither; a pointer state's is the reading's own marker, `__state`, no
   name of code's. */
const codeWord = (c, p) => (namedByCode(c) && p.role !== 'interaction' && typeof p.code === 'string' && IDENT.test(p.code) && Object.values(c.props).filter((q) => q.code === p.code).length === 1 ? p.code : null);
const codeWords = (c) => new Set(Object.values(c.props || {}).map((p) => codeWord(c, p)).filter(Boolean));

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
export const propsOf = (c, library = {}, lang = JS, settings = HOUSE) => argsOf(c, library, lang, settings).props;
/* The part an icon's swap fills, by which two are one prop in code; null for any other prop. */
const swapPart = (x) => (x.type === 'icon' && (x.p.swaps || [])[0]) || null;
/* Which two swaps of one part each stay their own prop (code-names.mjs mergedSwaps), as a test of two contract keys.
   Two that each drive a layer drawn at one combination (an Icon and an Icon (selected), each on its own layer, both drawn
   there; the layers of a size each, drawn at their own sizes only, still merge), at every combination the variants make
   (to-code's combinations, layers.mjs expand: where a layer is drawn and its swappedBy there). And two whose layers draw
   different glyphs where each drives (an Icon and an Icon (selected) on one layer, the selected variant handing it a
   filled glyph): one prop would draw the first's glyph where the second's is the design's. And one that drives no layer
   anywhere: nothing states its glyph, so nothing proves the two one (report 7592d09a). Worked out only when asked,
   where two swaps share a part. */
function swapsApart(c) {
  let drivers = null, glyphs = null;
  const read = () => {
    drivers = []; glyphs = new Map();
    for (const w of combinations(c)) {
      const es = Object.values(expand(c, w)).filter((e) => e && e.swappedBy);
      drivers.push(new Set(es.map((e) => e.swappedBy)));
      for (const e of es) glyphs.set(e.swappedBy, (glyphs.get(e.swappedBy) || new Set()).add(e.key || e.component));
    }
  };
  const glyphsOf = (k) => [...(glyphs.get(k) || [])].sort().join('|');
  return (k1, k2) => {
    if (!drivers) read();
    const g1 = glyphsOf(k1), g2 = glyphsOf(k2);
    return drivers.some((d) => d.has(k1) && d.has(k2)) || !g1 || g1 !== g2;
  };
}
/* The same, with each prop no argument is written for because of its name (`left`): { key, p, name, by }, `by` the prop
   that has the name, or null where the language can take none by it. unsaidOf says each. */
export function argsOf(c, library = {}, lang = JS, settings = HOUSE) {
  const entry = entryOf(c), dis = disabledKey(c, settings);
  // (on an element with no disabled of its own, a <nav>, it is an attribute the sheet keys on, as a box's is)
  const disables = !!entry || takes(nativeOf(c), 'disabled'), checks = (wrappedOf(c) || {}).checks ? checkedKey(c) : null;
  // (code is the source where it is the library's own; code built from the design is read back under the source's names: readFrom)
  const out = [], own = namedByCode(c);
  for (const [key, p] of Object.entries(c.props || {})) {
    // (a prop whose id is no name code can use, `a}b`, is no argument: never renamed here,
    // which is the project's to rule, and said in the file's gap list, unsaidOf's unusable-name)
    if (!USABLE.test(key)) continue;
    // (each argument named as a reader keys it back, argId: a prop's id is its own name)
    const said = codeWord(c, p), word = said || argId(key);
    const base = { key, p, name: word, ...(said && { coded: true }), ...(word !== argId(key) && { renamed: argId(key) }) };
    if (p.role === 'interaction') {
      // (a pointer state the settings give no pseudo-class is the product's to set, as the sheet keys it: to-code
      // condition's attribute, toParity's axis)
      const ps = pseudoClasses(settings), own = (p.values || []).filter((v) => !((p.pointer || []).includes(v) && ps[v]));
      if (own.length > 1) out.push({ ...base, type: 'enum', values: own, default: p.default, attr: true, busy: own.filter(busyIn(c, settings)) });
      continue;
    }
    if (entry && key === entry.flag) continue;
    if (entry && (p.sets || []).includes(entry.value)) { out.push({ ...base, type: 'value', default: p.default ?? '' }); continue; }
    if (entry && (p.sets || []).includes(entry.placeholder)) { out.push({ ...base, type: 'string', default: p.default ?? wordsOfProp(c, p), input: 'placeholder' }); continue; }
    if (p.type === 'enum') out.push({ ...base, type: 'enum', values: p.values || [], default: p.default, attr: true });
    // (a boolean the design states no default for has none here, never false taken for it: unsaidOf's no-default)
    // (the checked state of a native input its kind asks for is the input's own, never an attribute that a click leaves behind)
    else if (p.type === 'boolean' && key === checks) out.push({ ...base, type: 'boolean', default: typeof p.default === 'boolean' ? p.default : undefined, checks: true, attr: false });
    else if (p.type === 'boolean') out.push({ ...base, type: 'boolean', default: typeof p.default === 'boolean' ? p.default : undefined, native: key === dis && disables, attr: !(key === dis && disables) });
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
    else if (p.type === 'event') { if (!HANDLERS.has(word)) out.push({ ...base, type: 'event' }); }
  }
  // one icon in code where Figma keeps a swap for each size of one part (code-names.mjs mergedSwaps, the contract
  // editor's warning asks it too): the first stays, answers to each one's Figma name, and the sheet sizes the icon
  const byKey = new Map(out.map((x) => [x.key, x]));
  for (const m of mergedSwaps(out.map((x) => ({ key: x.key, name: x.name, part: swapPart(x), coded: x.coded })), swapsApart(c))) {
    const first = byKey.get(m.key), rest = m.others.map((k) => byKey.get(k));
    first.figmas = [first, ...rest].map((x) => x.p.figma);
    // (each swap it stands for, by its contract key: what the module's label says it answers to)
    first.merged = [first, ...rest].map((x) => ({ key: x.key, p: x.p }));
    // (drawn by name at every size any of them draws)
    if (first.stored) first.stored = [...new Set([first, ...rest].flatMap((x) => x.stored || []))];
    first.name = m.name;
    for (const x of rest) out.splice(out.indexOf(x), 1);
  }
  // one that clashes is <name>Option, for every name alike (code-standard rule 9), but one code
  // already has, which is never renamed (one the function binds for itself is bound beside it, JS.ref): its hook stays the attribute the sheet keys on
  const names = new Set(out.map((x) => x.name));
  for (const x of out) { const clash = takenBy(c, x, lang); if (!clash || own) continue; x.renamed = x.name; x.clash = clash; x.name = optionName(x.name, names); names.add(x.name); }
  // (and off a name its caller gives an accessible name by, callerNamesOf: a Figma Label on an icon-only control is
  // labelOption, never taken for the name)
  const callers = new Set(callerNamesOf(c, library).map((x) => x.name));
  for (const n of callers) names.add(n);
  for (const x of out) if (callers.has(x.name) && !x.coded) { x.renamed = x.name; x.callerName = true; x.name = optionName(x.name, names); names.add(x.name); }
  // (two props under one name: the one code gave it keeps it, else the first; a name the language takes no argument by, none)
  for (const x of out) { const to = heldName(x.name, lang); if (to !== x.name) { x.renamed = x.name; x.name = to; } }
  const left = [], drop = (x, by) => { left.push({ key: x.key, p: x.p, name: x.name, by }); out.splice(out.indexOf(x), 1); };
  for (const x of [...out]) if (x.type !== 'event' && !passable(x.name, lang)) drop(x, null);
  for (const x of [...out]) { const same = out.filter((y) => y.name === x.name), keep = same.find((y) => y.coded) || same[0]; if (x !== keep) drop(x, keep); }
  return { props: out, left };
}
/* What of a component decides whether a prop's name is taken, for a page that has the drafts and not the converters (the
   contract editor's warning, props.mjs nameClash, which asks takenFrom with it): its `elements`; the names its `callers`
   give an accessible name by; the id a boolean disables it by, lower case (`disabled`), or null; the props that are a
   text entry's own words (`input`: id to `placeholder` or `value`); those no argument is written for whatever they are
   named (`none`: a pointer state, an entry's flag); its icons' swaps (`swaps`: id to the `part` each fills, and `coded`
   where code named it) and which two of one part each stay their own prop (`apart`), so the page merges them by the same
   mergedSwaps, in the order its drafts are in; and whether its names are code's own.
   Its settings recorded on it. Tested by contract-editor/test-props.mjs, name by name against argsOf. */
export function nameFactsOf(c, library = {}) {
  const settings = settingsOfContract(c), { props, left } = argsOf(c, library, JS, settings), all = [...props, ...left], elements = elementsOf(c);
  const icons = all.flatMap((x) => (x.merged || [x]).map(({ key, p }) => ({ key, part: swapPart({ type: x.type, p }), coded: !!codeWord(c, p) }))).filter((x) => x.part), apart = swapsApart(c);
  const axis = settings.disabledAxis && camel(settings.disabledAxis).toLowerCase(), has = new Set([...all, ...all.flatMap((x) => x.merged || [])].map((x) => x.key));
  return {
    elements, callers: callerNamesOf(c, library).map((x) => x.name), coded: namedByCode(c),
    disabled: axis && (entryOf(c) || takes(nativeOf(c), 'disabled')) ? axis : null,
    input: Object.fromEntries(all.filter((x) => x.input || x.type === 'value').map((x) => [x.key, x.input || 'value'])),
    none: Object.entries(c.props || {}).filter(([k, p]) => p.type !== 'event' && !has.has(k)).map(([k]) => k),
    swaps: Object.fromEntries(icons.map(({ key, part, coded }) => [key, { part, coded }])),
    apart: icons.flatMap((x, i) => icons.slice(i + 1).filter((y) => y.part === x.part && apart(x.key, y.key)).map((y) => [x.key, y.key])),
  };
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
    const mk = innerMatch(A, h, P.M).match[r], b = mk && (P.back[mk] || mk);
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
  // (one the component draws only at other props than this one places it at, at any combination that draws it here: its own
  // variant draws none of it there, so no prop passes it and it is this one's to add, as one it never draws; carbon's
  // toggletip body, a link of the standalone type holding the inline type's text, report 338d5d93)
  if (added && !own) {
    const d = variantDefaults(c), drawn = [{}, ...(c.variants || []).map((v) => v.when).filter((w) => !pointerWords(c, w))].map((w) => expand(c, { ...d, ...w })).filter((A) => A[id] && A[host] && mainOf(A[host].component, A[host].key) === main);
    return drawn.some((A) => !atProps(main, A[host].with)[rel]) ? 'part' : false;
  }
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

/* A value of a placed component's enum, as Figma spells it, as its own in code; one its code spells so, itself. */
export const codeValueOf = (x, v) => { const i = (x.p.figmaValues || []).findIndex((y) => String(y) === String(v)); return i >= 0 ? x.p.values[i] : (x.p.values || []).find((y) => String(y) === String(v)) ?? v; };
/* Why a value a holder gives a placed component (`fig`, its Figma name there, and `v`) has no argument to go to, or null:
   { at, kind, why }. The contract has no prop of that name, or no such value of it, each held as the design spells it,
   the property id Figma appends aside (never in another case, no-guess row 81); or the prop has no name code can use.
   `unpassed`: the placed one's props no argument is written for (argsOf's `left`), where its caller has read them.
   One owner for every way a value reaches one: unsaidOf says it of this component's own, givenOf of one inside. */
export function lackOf(placed, fig, v, library = {}, lang = JS, settings = HOUSE, unpassed = null) {
  if (v === undefined || v === null) return null;
  const hit = Object.entries(placed.props || {}).find(([, p]) => isProp(fig, p.figma, figmaNames(placed.props))), name = hit ? hit[1].figma : bareProp(fig), given = `${placed.component}'s ${name}, given ${str(v)} here`, at = `${placed.component} draws at its default there; frontend-build's to draw`;
  if (!hit) return { at: name, kind: 'no-such-prop', why: `${given}: ${placed.component} has no prop of that name, so it is not passed and ${at}` };
  const [key, p] = hit;
  if (!USABLE.test(key)) return { at: key, kind: 'unusable-name', why: `${given}: its code name, ${str(key)}, is no name code can use, so it is not passed and ${at}` };
  const left = (unpassed || argsOf(placed, library, lang, settings).left).find((x) => x.key === key);
  if (left) return { at: key, kind: left.by ? 'one-name' : 'unusable-name', why: `${given}: ${left.by ? `its code name, ${left.name}, is ${left.by.p.figma || left.by.key}'s` : `no caller can pass a prop named ${left.name}`}, so it is not passed and ${at}` };
  const has = p.type === 'enum' ? [...(p.figmaValues || []), ...(p.values || [])].some((x) => String(x) === String(v)) : p.type !== 'boolean' || /^(true|false)$/i.test(String(v));
  return has ? null : { at: name, kind: 'no-such-value', why: `${given}: ${placed.component} has no such value, so it is not passed and ${at}` };
}

/* The gap over a name a holder gives that its placed component draws no icon by (drawingNamed's `why`), or may draw another's by (`unsure`). */
export const notDrawn = (x, { name, why, unsure }, placed) => unsure ? `${x.name} given ${name}, ${unsure}` : `${x.name} given ${name}, ${why}: not passed, so ${placed.component} draws at its default there`;
/* A placed instance's props by its own names in code, from the design's (Figma's names and words): each the placed
   component takes as a value in code (a pointer state's, a field's value, a slot's, none). `keys`, the keys the
   instance records for its swaps (derive's withKeys); `refuse`, told why, and its kind and prop, where a swap's value has
   none it needs or the placed one cannot take a value (lackOf) (else that is thrown: never matched by its name). */
export function givenOf(placed, w, library = {}, lang = JS, settings = HOUSE, { keys = null, refuse = null } = {}) {
  const theirs = propsOf(placed, library, lang, settings), names = figmaNames(placed.props), out = {}, { left } = argsOf(placed, library, lang, settings);
  for (const [fig, v] of Object.entries(w || {})) {
    const lack = lackOf(placed, fig, v, library, lang, settings, left);
    if (lack) { if (refuse) refuse(lack.why, lack); else throw new Error(lack.why); continue; }
    // (by its Figma name as the design spells it, the property id Figma appends aside; never in another case, no-guess row 81)
    const x = theirs.find((y) => (y.figmas || [y.p.figma]).some((f) => isProp(fig, f, names)));
    // (a swap that takes content, given a drawing by name, not a component of the library's this holder passes as its
    // own instance (placedItem): that name, which the placed one draws as its mark, swapOf's `swapped`)
    // (by its key: one of the library's, not a drawing alone, is placedItem's; no key recorded, neither, said)
    if (x && x.type === 'node' && x.swapped && typeof v === 'string') {
      const key = keyOfSwap(keys, fig, names), m = heldByKey(library, key), two = twiceWhy(library, key);
      if (two) { const why = `${placed.component}'s ${x.p.figma}: ${v}, ${two}: not passed`; if (refuse) refuse(why); else throw new Error(why); continue; }
      // (a key none holds where some contract of the library states no key of its own, one the project takes as its own
      // source: that one may be it, so neither is taken)
      const keyless = key && !m && Object.values(library).filter((y) => y && !(y.figma && y.figma.key)).map((y) => y.component);
      if (!key || (keyless && keyless.length)) { const why = `${placed.component}'s ${x.p.figma}: ${v}, ${key ? `its key held by no component of the library, which holds ${keyless.join(', ')} with no key to tell` : unkeyedWhy(keys, fig, names)}: not passed`; if (refuse) refuse(why); else throw new Error(why); continue; }
      if (!m || isDrawing(m)) { out[x.name] = v; continue; }
    }
    if (!x || ['value', 'node', 'event'].includes(x.type)) continue;
    if (x.type === 'boolean') { out[x.name] = v === true || /^true$/i.test(String(v)); continue; }
    const drawn = x.type === 'icon' ? drawingNamed(library, x, v, keyOfSwap(keys, fig, names)) : null, lit = drawn ? drawn.name : codeValueOf(x, v);
    if (drawn && drawn.why) { const why = notDrawn(x, drawn, placed); if (refuse) refuse(why); else throw new Error(why); continue; }
    // (the contract says which icon; it is the project's store that cannot: a note, and nothing the contract leaves unsaid)
    if (drawn && drawn.unsure && refuse) refuse(notDrawn(x, drawn, placed), { note: true });
    // (one it has, no argument's: a pointer state the browser draws)
    if (x.type === 'enum' && !x.values.includes(lit)) continue;
    out[x.name] = x.type === 'number' ? Number(lit) : lit;
  }
  return out;
}

/* The one helper every component's markup is built with: an element, its attributes and its children, nothing parsed
   as HTML (knowledge/code/web-components.md, *Rendering once, updating in place*). A null or false attribute or child
   is left out, true is an attribute with no value, a function on an on- name is a listener. */
const OWN_CAPTURE = [...HANDLERS].filter((k) => k.endsWith('Capture') && !HANDLERS.has(k.slice(0, -7)));
export const DOM = `/* ${BANNER} */
/* An id unique to this page's drawings, for an attribute that names another element (aria-labelledby). */
let next = 0;
export const uid = () => \`ds-id-\${++next}\`;
export function h(tag, attrs = {}, ...children) {
  // (a vector's drawing and an icon's stored one, its svg and what it holds, in SVG's namespace: an svg made as HTML draws nothing)
  const e = ${JSON.stringify(SVG_TAGS)}.includes(tag) ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (typeof v === 'function' && /^on[A-Z]/.test(k)) {
      // (React's …Capture names listen as the event goes down; the pointer-capture events' own names end so too)
      const down = k.endsWith('Capture') && !${JSON.stringify(OWN_CAPTURE)}.includes(k), on = down ? k.slice(0, -7) : k;
      e.addEventListener(on === 'onDoubleClick' ? 'dblclick' : on.slice(2).toLowerCase(), v, down);
    }
    else e.setAttribute(k, v === true ? '' : String(v));
  }
  e.append(...children.flat(Infinity).filter((x) => x != null && x !== false && x !== true));
  return e;
}

/* A component's parts as its holder sets them (its render function's third argument, \`parts\`, by data-part name), on
   the element it built: each part taken away (hidden; 'room': unseen, its room kept), another component drawn in its place (render, given props and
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
      if (p && p.hidden) { if (p.hidden === 'room') k.style.visibility = 'hidden'; else k.remove(); continue; }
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
  if (p.hidden === 'room') { const e = render(props, host, own); e.style.visibility = 'hidden'; return e; }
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
  // (at its place among the parts the design counts: a table's rows, not the groups they are written in)
  for (const { at, node } of p.add || []) {
    const kids = [...e.children].flatMap((x) => (x.hasAttribute('data-part-rows') ? [...x.children] : [x])), next = kids[at];
    ((next || kids.at(-1))?.parentNode || e).insertBefore(node, next || null);
  }
  for (const [k, v] of Object.entries(p.attrs || {})) if (v == null || v === false) e.removeAttribute(k); else e.setAttribute(k, v === true ? '' : String(v));
  return e;
}
function merge(a = {}, b = {}) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = out[k] && !v.render && !v.hidden ? { ...out[k], ...v, props: { ...out[k].props, ...v.props }, parts: merge(out[k].parts, v.parts) } : v;
  return out;
}
`;
