/*
 * A contract's variants drawn: the anatomy one combination of prop values
 * draws, from the layers over it. One module for every reader, Node
 * (derive.cjs, which requires it) and the contract editor's page alike, so
 * the editor never draws a variant otherwise than the contract says.
 */
import { slug, SEP, composed } from '../shared/slug.mjs';

/*
 * Each prop's default, as the props that choose a variant: a text prop's
 * default is the words the design shows, sample copy, never a key a variant
 * is chosen by, a setting code must match, or a story's argument. Every
 * reader of a contract's defaults asks here.
 */
export function variantDefaults(contract) {
  return Object.fromEntries(Object.entries((contract && contract.props) || {}).filter(([, p]) => 'default' in p && p.type !== 'string').map(([k, p]) => [k, p.default]));
}

/** Every value a component's layers and variants state, as [property, value, where]. */
export const statedIn = (x) => {
  const out = [], walk = (o, at) => { for (const [k, v] of Object.entries(o || {})) { out.push([k, v, `${at}.${k}`]); if (v && typeof v === 'object' && k !== 'props') walk(v, `${at}.${k}`); } };
  walk(x.anatomy, 'anatomy');
  for (const v of x.variants || []) {
    walk(v.add, 'variant');
    for (const [k, val] of Object.entries(v.set || {})) { if (/\.props?\./.test(k)) continue; out.push([k.split('.').at(-1), val, `variant ${k}`]); if (val && typeof val === 'object') walk(val, `variant ${k}`); }
  }
  return out;
};
/** The names the layers of `contracts` state for one property, each once: the tokens it is bound to. */
export const namesAt = (contracts, key) => [...new Set(contracts.flatMap((c) => statedIn(c).filter(([k, v]) => k === key && typeof v === 'string').map(([, v]) => v)))];
/* The part of a name before its last segment, its slash kept (`a/b/` of `a/b/c`; none of a name of one). */
export const groupOf = (name) => name.slice(0, name.lastIndexOf('/') + 1);

/* Whether a combination (a contract's `invalid` entry, a `clipFolded` or `hugHeld` one: props by their values, a key left out any
   value) holds at a point of the grid: every key it names alike. */
export const holdsAt = (c, at) => Object.entries(c).every(([k, v]) => at[k] === v);

/* Which combinations of its props a contract draws, the one owner of the question: every reader asks it here, none reads
   `invalid` for itself. Said one of two ways by derive.cjs: `invalid`, the combinations not drawn, or past 4,096 of them
   `invalid: null` (not listed) and `drawn`, those that are, each entry a set of them: a value or a list of values a prop,
   one left out being any. Both may stand (a combination ruled out beside `drawn`): drawn is then what `drawn` holds and
   `invalid` does not. No `invalid` at all is all of them drawn; a null with no `drawn` says neither, and is refused here:
   read as an empty list, it made a sheet promise 14,400 combinations of a set that draws 453 (report e4e47068). */
export const drawnKnown = (c) => !c || c.invalid !== null || Array.isArray(c.drawn);
// (what settles it: a stored contract is derived again, and an official one takes them from that, official.mjs withDrawn)
const SAYS_NONE = (c) => `${c.component || 'a contract'}: it does not say which combinations are drawn (\`invalid: null\`, no \`drawn\`), so none is read as drawn or as not. Derive the library's stored contracts again: node tools/component-contract/write.cjs <the snapshot's components folder>. If it is an official contract${c.figma && c.figma.key ? ` (contracts/${c.figma.key}.json)` : ''} and is still refused, its props are not Figma's: open it in the contract editor (node tools/contract-editor/serve.mjs) and take Figma's version, or write its \`drawn\` in that file`;
/* → whether the contract draws a combination `m`. One that names only some props is drawn where some combination of the
   others is by `drawn`, and is not where an entry of `invalid` naming no other holds (drawnSomewhere asks it whole). Made
   once a contract, for as long as its two lists are the ones it was made of: a list is replaced, never written into. */
const DRAWN_IN = new WeakMap();
export function drawnIn(c) {
  if (!drawnKnown(c)) throw Object.assign(new Error(SAYS_NONE(c)), { code: 'DRAWN_UNKNOWN' });
  const { invalid, drawn } = c || {}, had = c && DRAWN_IN.get(c);
  if (had && had.invalid === invalid && had.drawn === drawn) return had.ask;
  const key = (vs) => JSON.stringify(vs.map(String)), groups = new Map(), cells = Array.isArray(drawn) ? drawn.map((w) => Object.entries(w).map(([k, v]) => [k, new Set([].concat(v).map(String))])) : null;
  // (the entries of `invalid` by the props they name, so a long list is one look-up each: 245,760 combinations against 242)
  for (const w of invalid || []) {
    const ks = Object.keys(w).sort(), g = ks.join('\0');
    if (!groups.has(g)) groups.set(g, { ks, not: new Set() });
    for (const vs of ks.reduce((rows, k) => rows.flatMap((r) => [].concat(w[k]).map((v) => [...r, v])), [[]])) groups.get(g).not.add(key(vs));
  }
  const ask = (m) => (!cells || cells.some((x) => x.every(([k, vs]) => !(k in m) || vs.has(String(m[k])))))
    && ![...groups.values()].some(({ ks, not }) => ks.every((k) => k in m) && not.has(key(ks.map((k) => m[k]))));
  if (c) DRAWN_IN.set(c, { invalid, drawn, ask });
  return ask;
}
/* The combinations of `axes` ([[prop, its values]]) a contract draws, in the axes' order: never the whole product of a set
   whose `drawn` says few. */
export function drawnGrid(c, axes) {
  const drawn = drawnIn(c), few = Array.isArray((c || {}).drawn);
  const out = axes.reduce((acc, [k, vs]) => { const next = acc.flatMap((m) => vs.map((v) => ({ ...m, [k]: v }))); return few ? next.filter(drawn) : next; }, [{}]);
  return few ? out : out.filter(drawn);
}
/* Every value a contract's prop is drawn at. */
export const valuesOf = (c, k) => { const p = (c.props || {})[k] || {}; return p.type === 'boolean' ? [false, true] : p.values || [p.default]; };
/* Whether a contract draws some combination holding `m`, over the props its undrawn ones name beside m's. */
export function drawnSomewhere(c, m) {
  if (!drawnIn(c)(m)) return false;
  const names = new Set((c.invalid || []).filter((w) => Object.entries(w).every(([k, v]) => !(k in m) || [].concat(v).includes(m[k]))).flatMap((w) => Object.keys(w).filter((k) => !(k in m))));
  return !names.size || drawnGrid(c, [...Object.entries(m).map(([k, v]) => [k, [v]]), ...[...names].map((k) => [k, valuesOf(c, k)])]).length > 0;
}
/* The kinds a contract draws at one value of prop `key` and not at another: { axes, kinds }, each kind a combination of the
   axes, the other props the contract's undrawn or drawn combinations tell those two by (`tells`: which props can). */
export function drawnApart(c, key, at, not, tells) {
  const two = (w) => key in w && [].concat(w[key]).some((v) => v === at || v === not), drawn = drawnIn(c);
  const names = new Set([...(c.invalid || []).filter(two), ...(c.drawn || [])].flatMap(Object.keys));
  const axes = [...names].filter((k) => k !== key && tells(k)).sort().map((k) => [k, valuesOf(c, k)]);
  return { axes, kinds: drawnGrid(c, [[key, [at]], ...axes]).filter((m) => !drawn({ ...m, [key]: not })) };
}
/* Combinations said in as few entries as merge exactly: those alike but for one of `axes` are one, with the values they have
   there as a list, and one at every value is left out. Never more entries than combinations. */
export function fewest(rows, axes) {
  let out = [...new Map(rows.map((r) => { const e = axes.map(([k]) => [r[k]]); return [JSON.stringify(e), e]; })).values()];
  axes.forEach(([, values], i) => {
    const by = new Map();
    for (const r of out) { const k = JSON.stringify(r.filter((_, j) => j !== i)); if (!by.has(k)) by.set(k, r.map((vs, j) => (j === i ? [] : vs))); by.get(k)[i].push(...r[i]); }
    out = [...by.values()].map((r) => r.map((vs, j) => (j === i ? values.filter((v) => vs.includes(v)) : vs)));
  });
  return out.map((r) => Object.fromEntries(axes.map(([k, values], i) => [k, r[i], values.length]).filter(([, vs, n]) => vs.length < n).map(([k, vs]) => [k, vs])));
}
/* Whether two combinations can hold at one point: no prop both name at two values. */
export const meets = (a, b) => Object.entries(a).every(([k, v]) => !(k in b) || b[k] === v);

/* Every layer of a contract by id: its base's, and those each variant adds (a later add over an earlier). */
export const everyLayer = (c) => ({ ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) });

// one layer over a flat anatomy, as a new one: what it removes, adds and sets
export function apply(flat, d) {
  return applyTo(structuredClone(flat), d);
}
// the same, on an anatomy that is already the caller's copy
function applyTo(out, d) {
  // a part removed takes its parts with it, here and not only in what expand() returns: left in, a later layer adding
  // the part back brought them back too, which no layer said (derive fits each layer to expand()'s output, where they
  // were gone)
  const gone = new Set(d.remove || []);
  const under = (id) => { for (let up = out[id] && out[id].parent; up; up = out[up] && out[up].parent) if (gone.has(up)) return true; return false; };
  if (gone.size) for (const id of Object.keys(out).filter((x) => gone.has(x) || under(x))) delete out[id];
  for (const [id, e] of Object.entries(d.add || {})) out[id] = { ...e };
  for (const [k, v] of Object.entries(d.set || {})) {
    const i = k.indexOf('.'); const id = k.slice(0, i), f = k.slice(i + 1);
    if (!out[id]) continue;
    const x = setValue(v);
    if (x === undefined) delete out[id][f]; else out[id][f] = x;
  }
  return out;
}
/* What a layer's `set` leaves a field at: null unsets it (no parent; the name the layer's id says), anything else is the
   value. The one rule every reader of a set's field takes (applyTo here, to-markup's bound on where a part can go). */
export const setValue = (v) => (v === null ? undefined : v);

/* The anatomy one combination draws: the default, every layer whose props
   all match (one-prop layers before pairs, in the order derive() wrote them),
   then every combination entry that holds, matched on the props it names
   (derive's name every axis; the editor's default one, its variant props
   alone), the least specific first (fewest props named, the contract's order
   among equals), so a more specific entry's field wins: `stacked`. `skip`, a
   layer left out: what the others draw without it. */
export function expand(contract, when = {}, { skip = null } = {}) {
  const full = { ...variantDefaults(contract), ...when };
  const vs = (contract && contract.variants) || [];
  const holds = (v) => v !== skip && Object.entries(v.when || {}).every(([k, val]) => full[k] === val);
  return drawLayers(contract, vs.filter((v) => !v.combination && holds(v)), vs.filter((v) => v.combination && holds(v)));
}
/* The combination entries that hold, in the order they are applied: fewest props named first, the given order among
   equals. The one order for every reader (expand, to-figma, to-code, to-markup). */
export const stacked = (combos) => combos.map((v, i) => [v, i]).sort((a, b) => Object.keys(a[0].when || {}).length - Object.keys(b[0].when || {}).length || a[1] - b[1]).map(([v]) => v);
/* The same from the layers already found to hold, in the contract's order, and the combination entries that hold (one,
   a list, or none): for a reader that finds them by an index (to-code's selfCheck, over every combination). */
export function drawLayers(contract, layers, combo) {
  // one copy, every layer applied to it in turn
  // a copy of each part, its field values shared with the contract, a layer's as the base's: applyTo replaces a field
  // whole, so only the parts need copying (a whole-anatomy clone was a read's largest cost, a clone of each layer's
  // values a quarter of a large library's sheets). A reader that writes inside a value writes in the contract itself:
  // from-code-figma.mjs means to, on the layouts it marks
  const out = Object.fromEntries(Object.entries((contract && contract.anatomy) || {}).map(([id, e]) => [id, { ...e }]));
  for (const v of layers) prune(applyTo(out, v));
  for (const c of stacked(Array.isArray(combo) ? combo : combo ? [combo] : [])) prune(applyTo(out, c));
  return rooted(out);
}

// whether a part's every parent up to the root is there, each part's answer kept for the pass (walked again for every
// part below it, it was a reading's second-slowest step)
function rootedIn(flat) {
  const memo = new Map();
  const there = (id) => { if (memo.has(id)) return memo.get(id); const p = flat[id].parent, y = !p || (!!flat[p] && there(p)); memo.set(id, y); return y; };
  return there;
}
// after each layer, the parts whose parent is gone go too, so the working copy is what is drawn at every step: left
// in, a later layer putting the parent back revived them, which no layer said (derive fits each layer to what is drawn)
function prune(out) {
  const there = rootedIn(out);
  for (const id of Object.keys(out).filter((x) => !there(x))) delete out[id];
  return out;
}

// a part goes with its parent: one a layer adds inside a part another layer removes is not drawn
function rooted(flat) {
  const there = rootedIn(flat);
  return Object.keys(flat).every(there) ? flat : Object.fromEntries(Object.entries(flat).filter(([id]) => there(id)));
}

/* The words a contract and a drawing share, one way each (the editor's page imports this module too):
   an id from a name (`Show icon` → `showIcon`, `Größe` → `größe`, nothing left → `layer`; split where slug.mjs splits, its SEP), a file or class name (`Show icon` →
   `show-icon`), and a code identifier in the house's words (`selectionGroup` → `Selection group`, `size2` →
   `Size 2`; figma-standard rule 18). to-figma, from-code, derive and the editor each kept their own: one split
   a number off its word and one did not, so `icon20` drew as "Icon 20" and read back as "Icon20". */
export const camel = (s) => composed(s).trim().replace(new RegExp(`(?:${SEP.source})(.)?`, 'gu'), (_, c) => (c ? c.toUpperCase() : '')).replace(/^\p{Lu}/u, (c) => c.toLowerCase()) || 'layer';
/* The prop id a code argument names: the argument as it is where it is already an id (camel's output, or propIds' with
   its number: a second Title's title_2), else its name camel-cased (is-open is isOpen). to-markup names each argument
   by its prop's id (propsOf) and every reader keys an argument by this, so the two agree; camel alone drops the
   underscore, and title_2 came back title2, a prop the design lacks. Tested by test-from-code.mjs. */
export const argId = (s) => (/^(?!\p{Lu})\p{L}[\p{L}\p{M}\p{N}]*(?:_\d+)?$/u.test(composed(s)) ? composed(s) : camel(s));
/* Each prop's contract id, one rule for derive and the editor: its Figma name camel-cased. Two names that camel-case
   alike (a boolean `title` beside its text `↳ ✏️ title`, one community library's habit) would be one id, the second
   written over the first; the one that is not a boolean keeps the name, the boolean is `show<Name>`, and any still alike
   take a number. `list` is [{ name, flag }] (flag: a boolean that is not a variant axis), in the props' order; the ids
   come back in that order. */
export function propIds(list) {
  const c = list.map((x) => camel(bareProp(x.name))), count = new Map();
  for (const x of c) count.set(x, (count.get(x) || 0) + 1);
  const used = new Set(c.filter((x) => count.get(x) === 1)), out = c.map((x) => (count.get(x) === 1 ? x : null));
  const claim = (i, want) => { let id = want, n = 2; while (used.has(id)) id = `${want}_${n++}`; used.add(id); out[i] = id; };
  list.forEach((x, i) => { if (!out[i] && !x.flag) claim(i, c[i]); });
  list.forEach((x, i) => { if (!out[i]) claim(i, `show${c[i][0].toUpperCase()}${c[i].slice(1)}`); });
  return out;
}
/* A draft's contract id among its drafts, by the rule derive names props by (layers.mjs propIds): two whose names
   camel-case alike are told apart as derive told them apart, so a contract opened and saved keeps both. */
export function propKey(drafts, d) {
  const i = drafts.findIndex((x) => x === d || (d && d.uid && x.uid === d.uid));
  if (i < 0) return camel(d.name);
  return propIds(drafts.map((x) => ({ name: x.name, flag: x.type === 'boolean' && !x.axis })))[i];
}
/* Each option's contract value, one rule for derive and the editor: its Figma spelling kebab-cased. Two that kebab
   alike (a slider's `-50` and `+50`, both `50`) would be one value; those have their signs spelled (`minus-50`,
   `plus-50`), and any still alike take a number. In the options' order. */
// a Figma property key without the id Figma appends (`Label#12:3`); a `#` of the name's own (`# of lines`) stays
/* Whether a placed instance's key allows it to be the component that carries `own`: either says no key (a local
   component, a contract authored by hand or read from code), or the two are one. The one rule for every reader that
   places a component by name: a name is a fallback, never a match the key contradicts. */
export const keyMatches = (own, key) => !own || !key || own === key;
/* The colour a placed component the library holds no contract for (one of its own icons: the store keeps no spec of an
   icon page) draws its glyph in, as the contracts that place it record it (derive's `glyphs`, the walk's `glyph`, snapshot
   0.134.0): { token, cols } (cols, as derive's glyphCollections says it, null where no collection is stated). Only what
   the records state: by the instance's published key, which both sides must hold (a local component has none: no answer,
   never one by its name), at exactly the props it is placed with (String-equal, every prop; none recorded there, no
   answer, never another size's), and only where those records agree on the colour and its collection; else null, the
   colour left unmeasured as before. `library`: the contracts, a list or by name, read as it stands at each ask. */
export function placedGlyphIn(library, component, key = null, withProps = null) {
  if (!library || typeof library !== 'object' || !component || !key) return null;
  const all = (Array.isArray(library) ? library : Object.values(library)).flatMap((c) => (c && Array.isArray(c.glyphs) ? c.glyphs : []));
  const form = (w) => JSON.stringify(Object.entries(w || {}).map(([k, v]) => [k, String(v)]).sort());
  const at = all.filter((g) => g && typeof g.glyph === 'string' && g.key === key && form(g.with) === form(withProps));
  const said = [...new Set(at.map((g) => JSON.stringify([g.glyph, g.collection ?? null])))];
  if (said.length !== 1) return null;
  const [token, col] = JSON.parse(said[0]);
  return { token, cols: col ? { [token]: col } : null };
}
/* The colour such an icon draws its glyph in at its set's own defaults (the walk's `glyphAtDefault`, Figma's defaultValue
   on every variant prop, snapshot 0.136.0): what a mark that states no props draws, by its published key alone, where
   the records at the defaults agree; else null, never another props' colour. Shaped as placedGlyphIn's. */
export function defaultGlyphIn(library, component, key = null) {
  if (!library || typeof library !== 'object' || !component || !key) return null;
  const all = (Array.isArray(library) ? library : Object.values(library)).flatMap((c) => (c && Array.isArray(c.glyphs) ? c.glyphs : []));
  const said = [...new Set(all.filter((g) => g && typeof g.glyph === 'string' && g.key === key && g.atDefault === true).map((g) => JSON.stringify([g.glyph, g.collection ?? null])))];
  if (said.length !== 1) return null;
  const [token, col] = JSON.parse(said[0]);
  return { token, cols: col ? { [token]: col } : null };
}
// whether a component's name hides it from publishing: tools/shared/overrides.mjs owns the rule
export { hiddenFromPublishing } from '../shared/overrides.mjs';
/* Whether a text's box cuts its words: Figma's truncation, or TRUNCATE, its older word for a fixed box that does so.
   One rule for the contract and the comparison. */
export const cutsWords = (n) => !!n.truncate || n.textAutoResize === 'TRUNCATE';
/* The component an instance's `instanceOf` names, its variant cut off: the walk writes a set's variant after its name
   as ` / Prop=Value, …`, and a component's own name may hold ` / ` too (`_Label / Default`), so the cut is at the
   first ` / ` part holding `=`, everything after it the variant (a value with a slash of its own, `Ratio=16/_9`,
   included); never the first part. The cut to-figma, propose and parity's skip scope share (graph.cjs nameOf resolves against
   known names instead). */
export const componentOfInstance = (instanceOf) => { const parts = String(instanceOf || '').split(' / '), at = parts.findIndex((x, i) => i > 0 && /^[^=,/]+=/.test(x)); return (at < 0 ? parts : parts.slice(0, at)).join(' / '); };
/* The component a placed instance `e` is, in a library keyed by name: by its key where the library holds it, else by
   its name where the key does not say otherwise. (Looked up each time: a reader replaces a library's entries as it goes.) */
/* The components a variant swaps in for a part: `<part>.component` set to a name, its `<part>.key` beside it, each
   `{ v, id, component, key }`: one variant's (swapsIn), a part's in one variant (swapIn), or every variant's, in order
   (swapsOf). The one reading of a swap. Tested by test-to-code.mjs. */
export const swapsIn = (v) => Object.entries((v && v.set) || {}).filter(([k, x]) => k.endsWith('.component') && typeof x === 'string')
  .map(([k, x]) => { const id = k.slice(0, -'.component'.length); return { v, id, component: x, key: v.set[`${id}.key`] ?? null }; });
export const swapIn = (v, id) => { const x = ((v && v.set) || {})[`${id}.component`]; return typeof x === 'string' ? { v, id, component: x, key: v.set[`${id}.key`] ?? null } : null; };
export const swapsOf = (c) => ((c && c.variants) || []).flatMap(swapsIn);
/* A library of contracts keyed as its readers look one up, by component name, from `[folder, contract]` pairs in order:
   where two share a name (two sets of one file, filed apart by key, store.cjs foldersOf; a web and a mobile Button), the
   later holds the name, as a plain object built by name always gave it, and the earlier is kept under its folder, so
   neither is lost; placedOf and byComponentName find either by its key. Each contract carries its `folder` (one that
   has none is copied with it, never changed). */
export function contractLibrary(pairs) {
  const out = {};
  for (const [folder, c] of pairs) { const x = c.folder ? c : { ...c, folder }; if (x.component in out) out[out[x.component].folder] = out[x.component]; out[x.component] = x; }
  return out;
}
/* A library's components by key, as every reader looks one up (placedOf, derive's byComponentName and mainsFrom, to-markup's heldByKey, the oracle's mains), from
   [name, key, component] rows: `get`, the one component that holds the key, and none where two do, in whatever order they
   are listed (Figma's key identifies one component, so nothing says which: report 828e6fd0); `twice`, the names of those
   two, sorted, else null. `prefer`, the names of the asker's own file: one it holds alone is its own. */
export function keyIndex(rows, prefer = null) {
  const at = new Map();
  for (const [name, key, x] of rows) if (key) at.set(key, [...(at.get(key) || []).filter((r) => r.x !== x), { name, x }]);
  const of = (key) => { const all = at.get(key) || [], own = prefer ? all.filter((r) => prefer(r.name)) : []; return own.length ? own : all; };
  return { get: (key) => { const l = of(key); return l.length === 1 ? l[0].x : null; }, twice: (key) => { const l = of(key); return l.length > 1 ? l.map((r) => r.name).sort() : null; } };
}
/* placedOf's index of a library (its one contract per key, keyIndex; its count per name), built once per library and rebuilt
   by whoever changes it after (libraryChanged: from-code swaps a held contract in place): a read looked a component up
   by scanning every contract, thousands of times a reading, its slowest step. */
const indexes = new WeakMap();
function indexOf(library) {
  let x = indexes.get(library);
  if (x) return x;
  const all = Object.values(library).filter(Boolean), byKey = keyIndex(all.map((c) => [c.folder || c.component, c.figma && c.figma.key, c])), names = new Map();
  for (const c of all) names.set(c.component, (names.get(c.component) || 0) + 1);
  indexes.set(library, x = { byKey, names });
  return x;
}
export const libraryChanged = (library) => { indexes.delete(library); };
export function placedOf(library, e) {
  if (!library || !e || !e.component) return null;
  const I = indexOf(library);
  const keyed = e.key && I.byKey.get(e.key);
  if (keyed) return keyed;
  const named = library[e.component];
  // (a name two contracts hold, and no key that says which: neither, as byComponentName and mainsFrom refuse it, never the later)
  if ((I.names.get(e.component) || 0) > 1) return null;
  return named && keyMatches(named.figma && named.figma.key, e.key) ? named : null;
}
/* A glyph a reading from code marks where a placed component draws an icon's instance (to-markup's data-icon="Information",
   read as a graphic naming its asset), held to that instance: from-code names it the instance (its asIcon) only after
   this cut, so compared as the graphic it was, it differed from its component's own in every combination and was kept as
   an override the design never states (a library's Toggletip's Information inside every field's label). The asset is the
   instance's component by its last name, as asIcon joins them; its mark's size is the icon's Size. Only for a reading. */
export function asGlyphOf(e, x, reading) {
  const last = (v) => String(v).split('/').pop().toLowerCase();
  if (!reading || !e || e.kind !== 'graphic' || !e.asset || !x || x.kind !== 'instance' || !x.component || last(e.asset) !== last(x.component)) return e;
  const { asset: _, iconSize, ...rest } = e;
  return { ...rest, kind: 'instance', component: x.component, ...(iconSize != null && { with: { ...(rest.with || {}), Size: iconSize } }) };
}
/* Whether an instance's layer `e` can be the part `x` of its name: a text is never an instance, nor an instance a text. Any other
   pair can: an instance drawn open or detached is a frame, and a reading takes a text with no words of its own for a box. */
export const canBe = (e, x) => !(e.kind === 'text' && x.kind === 'instance') && !(e.kind === 'instance' && x.kind === 'text');
/* Which of an instance's layers of one name (`there`, each { kind }, in their order) each of the layers asked for by that name
   is (`asked`, each { kind, nth }, its number among them all): where as many are asked for as there are, one of them of no kind left
   for it and each what the layer at its number can be, the one at its number; else one of its own kind, the only one or by its number among that kind,
   else the first it can be (canBe) of those no such one takes. A contract records only the layers an instance changes: where one
   before it is not asked for, its number among its kind is not known, so the one at its own number is it, where it can be. For each asked, { at, of, by }: its index in `there` or -1, the
   indexes it was told among, and how many asked for those. Written into the plugin code with canBe (to-figma.mjs), so it uses
   nothing else. Tested by test-screens.mjs. */
export function namedAmong(asked, there) {
  const gap = (a) => asked.filter((b) => b.nth < a.nth).length < a.nth, among = (xs, k) => xs.filter((x) => x.kind === k).length;
  if (asked.length === there.length && asked.some((a) => among(asked, a.kind) > among(there, a.kind)) && asked.every((a) => there[a.nth] && there[a.nth].kind && canBe(a, there[a.nth])))
    return asked.map((a) => ({ at: a.nth, of: there[a.nth].kind === a.kind && among(asked, a.kind) === 1 && among(there, a.kind) === 1 ? [a.nth] : there.flatMap((x, i) => (canBe(a, x) ? [i] : [])), by: 1 }));
  const out = asked.map((a) => {
    const of = there.flatMap((x, i) => (x.kind === a.kind ? [i] : [])), by = asked.filter((b) => b.kind === a.kind).length;
    return { at: of.length === 1 && by === 1 ? of[0] : gap(a) && of.includes(a.nth) ? a.nth : of[a.nth - asked.filter((b) => b.kind !== a.kind && b.nth < a.nth).length] ?? -1, of, by };
  });
  // (two that come to one layer, one before them not asked for: the later is told among what is left)
  out.forEach((x, i) => { if (x.at >= 0 && out.some((y, j) => j !== i && y.at === x.at && (asked[j].nth === x.at || (asked[i].nth !== x.at && asked[j].nth < asked[i].nth)))) x.at = -1; });
  const taken = new Set(out.map((x) => x.at)), free = there.map((_, i) => i).filter((i) => !taken.has(i)), left = asked.map((_, i) => i).filter((i) => out[i].at < 0).sort((i, j) => asked[i].nth - asked[j].nth);
  for (const i of left) {
    const of = free.filter((j) => there[j].kind && there[j].kind !== asked[i].kind && canBe(asked[i], there[j])), at = gap(asked[i]) && of.includes(asked[i].nth) && !taken.has(asked[i].nth) ? asked[i].nth : of.find((j) => !taken.has(j));
    if (at !== undefined) { taken.add(at); out[i] = { at, of, by: left.filter((k) => canBe(asked[k], there[at])).length }; }
  }
  return out;
}
/* Each layer an instance records inside it (`inner`, keyed by its address under the instance) matched to the part of
   its component it is (`M`, as derive's asPlaced keys it): under the part its parent matched, by its own name there, several of one
   name told apart as the drawing tells them (namedAmong), so what a renamed layer holds is still found by name; else, for a layer renamed in the instance, by its place: the one part of the same kind at the same order there that no
   layer names. A reading's glyph mark (`reading`) is of an icon instance's kind where it names that icon (asGlyphOf): the markup marks
   a placed icon so, under the design's own key for it (2026-12-03: a pager's icon the design renames arrow-right, read
   as a glyph at its place, unmatched, kept as an override with the colour its Icon button gives it).
   `match` with how it matched, so no caller takes one unsaid: `byPlace` the layers matched by their place, or by their name under
   one that was, and `unsure`, of those its place alone decided, each where more than one could be meant: several parts of its kind there that no layer names, or several
   layers there that name no part. One of each is the only pair there is, so it is certain. Unsure too is one of several of its name
   where a layer beside it names no part: that one may be another of them, renamed, and every number after it is then one less; and one of several of its
   name of another kind than its own, any of which it could be. Tested by test-placed-match.mjs. */
export function placedMatch(M, inner, { reading = false } = {}) {
  const match = {}, byPlace = new Set(), unsure = new Set(), named = new Set(), taken = new Set();
  const upOf = (k) => (k.includes('/') ? k.slice(0, k.lastIndexOf('/')) : 'root'), lastOf = (k) => k.slice(k.lastIndexOf('/') + 1), depth = (k) => k.split('/').length;
  const partsAt = (mp) => Object.keys(M).filter((mk) => mk !== 'root' && (M[mk].parent || 'root') === mp);
  // (the part a layer's parent matched, or the part at its address where the instance changes nothing of it; by place none under
  // a slot, whose children are what a caller puts there, never its sample renamed)
  const partOf = (k) => { const up = upOf(k); return up === 'root' ? 'root' : inner[up] ? match[up] : M[up] && up; };
  const under = (k) => { const mp = partOf(k); return mp && !(M[mp] && M[mp].kind === 'slot') ? mp : null; };
  // (a layer's address is its name, and its number where it is not the first of it: icon, icon_2)
  const nthOf = (k) => (+(/_(\d+)$/.exec(k) || [])[1] || 1) - 1, nameOf = (k) => lastOf(k).replace(/_\d+$/, '');
  const glyphKind = (e, there) => (there.some((mk) => mk && asGlyphOf(e, M[mk], reading).kind === 'instance') ? 'instance' : e.kind);
  const levels = new Map();
  for (const k of Object.keys(inner)) levels.set(depth(k), [...(levels.get(depth(k)) || []), k]);
  for (const [, keys] of [...levels].sort(([a], [b]) => a - b)) {
    const several = [];
    for (const ks of Object.values(Object.groupBy(keys.filter(partOf), (k) => `${upOf(k)}/${nameOf(k)}`))) {
      const there = [];
      for (const mk of partsAt(partOf(ks[0]))) if (nameOf(mk) === nameOf(ks[0])) there[nthOf(mk)] = mk;
      const parts = Array.from(there, (mk) => ({ kind: mk && M[mk].kind })), kinds = ks.map((k) => (parts.some((x) => x.kind === 'instance') ? glyphKind(inner[k], there) : inner[k].kind)), got = namedAmong(ks.map((k, i) => ({ kind: kinds[i], nth: nthOf(k) })), parts);
      ks.forEach((k, i) => {
        const mk = there[got[i].at];
        // (told by another number than its own only where each before it is there to count)
        if (!mk || (nthOf(mk) !== nthOf(k) && ks.filter((o) => nthOf(o) < nthOf(k)).length < nthOf(k))) return;
        match[k] = mk; named.add(k); taken.add(mk);
        if (byPlace.has(upOf(k))) byPlace.add(k);
        // (of none of its own kind there, one of several of another it could be: the first, as the drawing takes it and says)
        if (got[i].of.some((j) => parts[j].kind !== kinds[i]) && got[i].of.length > 1) { byPlace.add(k); unsure.add(k); }
        else if (parts.filter((x) => x.kind === M[mk].kind).length > 1) several.push(k);
      });
    }
    for (const k of several) if (keys.some((o) => !named.has(o) && upOf(o) === upOf(k) && canBe(inner[o], M[match[k]]))) { byPlace.add(k); unsure.add(k); }
    const byName = new Set(taken);
    for (const k of keys) {
      const mp = !named.has(k) && under(k);
      if (!mp) continue;
      const e = inner[k], like = (o, mk) => asGlyphOf(o, M[mk], reading).kind === M[mk].kind;
      const at = partsAt(mp).filter((mk) => like(e, mk) && (M[mk].order ?? 0) === (e.order ?? 0) && !taken.has(mk));
      if (at.length !== 1) continue;
      match[k] = at[0]; taken.add(at[0]); byPlace.add(k);
      const parts = partsAt(mp).filter((mk) => M[mk].kind === M[at[0]].kind && like(e, mk) && !byName.has(mk));
      const layers = keys.filter((o) => !named.has(o) && upOf(o) === upOf(k) && like(inner[o], at[0]));
      if (parts.length > 1 || layers.length > 1) unsure.add(k);
    }
  }
  return { match, byPlace, unsure };
}
/* The fields a glyph says nothing but its colour by (an icon's one vector): rules.mjs heldGlyph, to-figma glyph.
   `collections`, the collection its colour's variable came from (snapshot 0.96.0), is that colour's name and no more.
   Held here, as this module imports nothing (the contract editor's page loads it alone); rules.mjs re-exports it. */
export const GLYPH_WORDS = new Set(['kind', 'parent', 'name', 'order', 'background', 'fillStyle', 'opacity', 'collections']);
/* A glyph that says nothing but its colour and place: GLYPH_WORDS, and its box (its size, its scale, its point) where it
   scales with its icon both ways, as derive keeps it (ownGlyph) for the icon drawn open to say as a share. The one test
   rules.mjs heldGlyph and bareGlyph, to-figma's glyph fold and from-code's designSetsColour share. */
export const GLYPH_BOX = new Set(['width', 'height', 'constraints', 'absolute']);
export const glyphOnly = (g) => !!g && g.kind === 'graphic' && Object.keys(g).every((k) => GLYPH_WORDS.has(k) || (GLYPH_BOX.has(k) && !!g.constraints && g.constraints.horizontal === 'scale' && g.constraints.vertical === 'scale'));
/* The instances of a component the library does not hold (another library's) whose insides the contract records,
   opened: each a frame of this component's own, its layers drawn as this component's, as a detached instance is
   (to-markup's detach), its kind a container marked `foreign` and its component, key and props kept on it, for the
   markup to say (data-component, data-key, data-with) and the reading to give back. Not one a prop swaps or fills
   (what the caller passes draws there), one a variant detaches or swaps for a component the library holds, nor one
   inside an instance left closed (a held component's insides are its own sheet's). And one the library holds where a
   variant swaps another library's in, its layers recorded there (a status icon of its own at the error state): opened
   in that variant alone, its set saying kind a container and `foreign`. And one inside a held instance that is not
   what that component draws there (swapped where it has no prop for it), its layers recorded: listed, its kind kept,
   to-markup's insideOf drawing it open in that part's place (never one a prop of that component swaps: passed). The contract itself where none is opened,
   else a copy, one per contract and library (to-code's caches are keyed by the contract); `foreignOpened`, the ids
   opened. The one rule for to-markup, to-code and eval. Tested by test-to-markup.mjs. */
const OPENED = new WeakMap();
export function openForeign(c, library = {}) { return openedWith(c, library).c; }
export function foreignOpened(c, library = {}) { return openedWith(c, library).opened; }
/* The layers it took for a held component's part by their place, no part there having their name and several it could be: to-code
   pickedByPlace says each. */
export function takenByPlace(c, library = {}) { return openedWith(c, library).byPlace; }
function openedWith(c, library) {
  if (!c || typeof c !== 'object') return { c, opened: new Set(), byPlace: new Set() };
  const lib = library || {};
  if (!OPENED.has(c)) OPENED.set(c, new WeakMap());
  const got = OPENED.get(c);
  if (!got.has(lib)) got.set(lib, opening(c, lib));
  return got.get(lib);
}
function opening(c, library) {
  const vs = (c && c.variants) || [], anatomy = (c && c.anatomy) || {};
  const all = { ...Object.assign({}, ...[...vs].reverse().map((v) => v.add || {})), ...anatomy };
  const driven = new Set(Object.values((c && c.props) || {}).flatMap((p) => [...(p.swaps || []), ...(p.slots || []), ...(p.slot ? [p.slot] : [])]));
  // (of those, one only an instance swap drives, never a slot's: its default drawn open where the caller passes nothing
  // but that default, as a <slot>'s own content is its fallback (HTML, the slot element:
  // html.spec.whatwg.org/multipage/scripting.html#the-slot-element), what the caller passes drawing there otherwise)
  const filled = new Set(Object.values((c && c.props) || {}).flatMap((p) => [...(p.slots || []), ...(p.slot ? [p.slot] : []), ...(p.type === 'instance' || p.type === 'swap' ? [] : p.swaps || [])]));
  const fallback = new Set();
  const held = (e) => !!placedOf(library, e);
  const opened = new Set(), inHeld = new Set(), taken = new Set();
  // (the nearest instance above a layer, if any)
  const nearOf = (id) => { for (let up = (all[id] || {}).parent; up && up !== 'root'; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') return up; return null; };
  // the variants a held instance of the base is opened in (below, `swappedIn`): each that swaps it for another library's
  // and records layers under it there; null where none does, or it is driven, or inside an instance left closed
  const swapOpened = (id) => {
    const e = anatomy[id];
    if (!e || e.kind !== 'instance' || !held(e) || driven.has(id)) return null;
    for (let up = e.parent; up && up !== 'root'; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance' && !opened.has(up)) return null;
    // (or places it by its key alone, the part's name kept, at a key no library holds, the layers the base records under
    // it drawn there: another set of that name, a time picker's nested select base at Warning, its words and layout the
    // design's there, never the held one's defaults; so too where that variant also names the component, a reading naming
    // the held one by the library's label and the unheld one by its own: the key no library holds decides, never the name)
    const under = Object.values(anatomy).some((x) => x && x.parent === id);
    const at = vs.filter((v) => { const s = v.set || {}, sw = swapIn(v, id); return !(`${id}.kind` in s) && (sw ? !held(sw) && (Object.values(v.add || {}).some((x) => x && x.parent === id) || (under && bare(sw.component) === bare(e.component) && keyOff(v, id, e))) : under && keyOff(v, id, e)); });
    return at.length ? new Set(at) : null;
  };
  // (a component's name without the label a store gives one held apart, another library's or a deleted main's
  // (store.cjs remoteKept): the same component, named either way)
  const bare = (n) => String(n || '').replace(/ \((?:remote|deleted) [^)]*\)$/, '');
  // (a variant that sets the part's key, no swap, at a key no library holds)
  const keyOff = (v, id, e) => { const k = ((v && v.set) || {})[`${id}.key`]; return typeof k === 'string' && !held({ component: e.component, key: k }); };
  for (const id of Object.keys(all).sort((a, b) => a.split('/').length - b.split('/').length)) {
    const es = [anatomy[id], ...vs.map((v) => (v.add || {})[id])].filter(Boolean);
    if (!es.length || es.some((e) => e.kind !== 'instance' || held(e)) || (driven.has(id) && filled.has(id))) continue;
    if (!Object.values(all).some((e) => e && e.parent === id)) continue;
    // (one a swap drives, at the top or inside one opened: its default's layers, the caller's otherwise)
    if (driven.has(id)) { const near = nearOf(id); if (near && !opened.has(near)) continue; if (vs.some((v) => `${id}.kind` in (v.set || {}) || !!swapIn(v, id))) continue; opened.add(id); fallback.add(id); continue; }
    if (vs.some((v) => { const sw = swapIn(v, id); return `${id}.kind` in (v.set || {}) || (!!sw && held(sw)); })) continue;
    const near = nearOf(id);
    // (one only variants add, under a held instance each of them swaps for another library's, is inside that opened
    // frame wherever it is drawn (a status icon's error glyph, added where the error state swaps the status icon): opened
    // as inside any opened one, never taken for the held component's part, which is not drawn there)
    const swapped = !anatomy[id] && near && swapOpened(near);
    if (!near || opened.has(near) || (swapped && vs.every((v) => !(v.add || {})[id] || swapped.has(v)))) { opened.add(id); if (near && inHeld.has(near)) inHeld.add(id); continue; }
    // (inside a held instance with no instance above it, one that is not what that component draws there (a cell's icon
    // tile swapped for another library's, where the cell has no prop for it): opened in that part's place, to-markup's
    // insideOf, its kind kept, as the held component's part it stands in)
    // (the part it stands for, matched as every layer inside an instance is, placedMatch; none, a layer added there, which
    // insideOf draws open too)
    const H = all[near], M = held(H) && !nearOf(near) && placedOf(library, H);
    if (!M) continue;
    // (what it draws there, at rest and in each of its variants, its part's name, kind and order as that one has them: a status
    // icon's info glyph at Status: Info. One variant that draws the layer's own name says which it is; else each may take it
    // for another by its place, and where they do not agree on one, that is said)
    const base = M.anatomy || {}, rel = id.slice(near.length + 1), inner = Object.fromEntries(Object.keys(all).filter((k) => all[k] && k.startsWith(`${near}/`)).map((k) => [k.slice(near.length + 1), all[k]]));
    const drawn = [base, ...(M.variants || []).map((v) => { const gone = new Set(v.remove || []), A = { ...Object.fromEntries(Object.entries(base).filter(([k]) => !gone.has(k))), ...(v.add || {}) }; for (const k of Object.keys(A)) for (const f of ['kind', 'order', 'parent']) if (`${k}.${f}` in (v.set || {})) A[k] = { ...A[k], [f]: v.set[`${k}.${f}`] }; return A; })];
    const each = drawn.map((A) => { const m = placedMatch(A, inner); return { X: A[m.match[rel]], part: m.match[rel], sure: !m.byPlace.has(rel), unsure: m.unsure.has(rel) }; }), named = each.filter((m) => m.part && m.sure), ways = named.length ? named : each.filter((m) => m.part);
    const parts = new Set(ways.map((m) => m.part));
    if (parts.size > 1 || ways.some((m) => m.unsure)) taken.add(id);
    // (one a prop of the held component swaps or fills is what the instance passes it there: never opened)
    if (Object.values(M.props || {}).some((p) => [...(p.swaps || []), ...(p.slots || []), ...(p.slot ? [p.slot] : [])].some((k) => parts.has(k)))) continue;
    const Xs = ways.map((m) => m.X);
    if (!Xs.some((X) => X.kind === 'instance' && X.component === all[id].component)) { opened.add(id); inHeld.add(id); }
  }
  // one the library holds that a variant swaps for another library's whose layers that variant records under it (a
  // status icon of its own at the error state): opened where that variant swaps it in, as a variant that detaches an
  // instance draws a frame there (to-markup's detach); the held one elsewhere
  const swappedIn = new Map();
  for (const id of Object.keys(anatomy)) {
    const at = swapOpened(id);
    if (at) { swappedIn.set(id, at); opened.add(id); }
  }
  // (one in the base listed inside a held instance, where a variant detaches that instance: opened in that variant, as
  // one of this component's own there, held at the rest; one a variant adds, `freed` below)
  for (const id of Object.keys(anatomy)) {
    if (!inHeld.has(id)) continue;
    let near = null;
    for (let up = (all[id] || {}).parent; up && up !== 'root' && !near; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') near = up;
    const at = vs.filter((v) => { const k = (v.set || {})[`${near}.kind`]; return typeof k === 'string' && k !== 'instance'; });
    if (at.length) swappedIn.set(id, new Set(at));
  }
  if (!opened.size) return { c, opened, byPlace: taken };
  const open = (o) => Object.fromEntries(Object.entries(o).map(([id, e]) => [id, opened.has(id) && !swappedIn.has(id) && !inHeld.has(id) && e ? { ...e, kind: 'container', foreign: true, ...(fallback.has(id) && { fallback: true }) } : e]));
  // (and a variant laid over an opener that swaps the held one back says it an instance again there, as expand keeps a
  // field no later variant sets; one beside it is left as the design says it)
  // (laid over: it holds wherever it does with an opener's props, as a combination narrower than that opener)
  const over = (v, o) => v !== o && Object.entries(o.when || {}).every(([k, x]) => (v.when || {})[k] === x);
  const backTo = (v, id) => { const sw = swapIn(v, id), k = ((v && v.set) || {})[`${id}.key`], e = anatomy[id] || {}; return (sw ? held(sw) : typeof k === 'string' && held({ component: e.component, key: k })) && [...swappedIn.get(id)].some((o) => over(v, o)); };
  const setOpen = (v, w) => {
    const ids = [...swappedIn].filter(([, at]) => at.has(v)).map(([id]) => id), back = [...swappedIn.keys()].filter((id) => backTo(v, id) && !(`${id}.kind` in (v.set || {})));
    if (!ids.length && !back.length) return w;
    return { ...w, set: { ...w.set, ...Object.fromEntries(ids.flatMap((id) => [[`${id}.kind`, 'container'], [`${id}.foreign`, true]])), ...Object.fromEntries(back.flatMap((id) => [[`${id}.kind`, 'instance'], [`${id}.foreign`, false]])) } };
  };
  // (one listed inside a held instance, where a variant detaches that instance: there the layers are this component's
  // own, so it is opened as one of its own is, a read-only field's open chevron in its detached menu)
  const D = variantDefaults(c), nearHeld = (id) => { for (let up = (all[id] || {}).parent; up && up !== 'root'; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') return up; return null; };
  const freed = (v, o) => { const ids = Object.keys(o).filter((id) => inHeld.has(id)); if (!ids.length) return o; const a = expand(c, { ...D, ...(v.when || {}) }); return Object.fromEntries(Object.entries(o).map(([id, e]) => [id, ids.includes(id) && e && a[nearHeld(id)] && a[nearHeld(id)].kind !== 'instance' ? { ...e, kind: 'container', foreign: true } : e])); };
  const out = { ...c, anatomy: open(anatomy), variants: vs.map((v) => setOpen(v, v.add ? { ...v, add: freed(v, open(v.add)) } : v)) };
  // (opened twice is opened once: a reader handed the opened contract opens nothing more)
  OPENED.set(out, new WeakMap([[library, { c: out, opened, byPlace: taken }]]));
  return { c: out, opened, byPlace: taken };
}
export const bareProp = (k) => String(k).replace(/#\d+:\d+$/, '');
/* What Figma calls each of a component's props: the names a key is told among (propNamed). */
export const figmaNames = (props) => Object.entries(props || {}).map(([k, q]) => String((q && q.figma) || k));
/* The one of a component's property names (figmaNames) that a key an instance's props are given by (`with`, `withKeys`)
   means, or null: that very name, else the only one it matches once Figma's id is set aside. A variant axis has no id, so
   `Icon` is the axis beside a boolean `Icon#60:35`; two ids that differ are two properties, and a bare name two share is
   neither's. `anyCase`: where none matches as spelled, the only one that does in another case. */
export function propNamed(names, k, anyCase = false) {
  const key = String(k), hasId = (x) => bareProp(x) !== x;
  for (const as of anyCase ? [(x) => x, (x) => x.toLowerCase()] : [(x) => x]) {
    const exact = names.filter((n) => as(n) === as(key));
    if (exact.length) return exact.length === 1 ? exact[0] : null;
    const alike = names.filter((n) => bareProp(as(n)) === bareProp(as(key)));
    if (alike.length) return alike.length === 1 && !(hasId(key) && hasId(alike[0])) ? alike[0] : null;
  }
  return null;
}
/* Whether such a key is the property a contract calls `figma`, among all its component's: every reader's of `with`. */
export const isProp = (k, figma, names, anyCase = false) => propNamed(names, k, anyCase) === String(figma);
export const spellValue = (v) => kebab(String(v).replace(/^\s*-/, 'minus ').replace(/\+/g, ' plus ').replace(/&/g, ' and '));
export function valueIds(list) {
  const k = list.map((v) => kebab(v)), count = (arr, x) => arr.filter((y) => y === x).length;
  const spelled = list.map((v, i) => (count(k, k[i]) > 1 ? spellValue(v) : k[i]));
  const seen = new Map();
  return spelled.map((x) => { if (count(spelled, x) === 1) return x; const n = (seen.get(x) || 0) + 1; seen.set(x, n); return n === 1 ? x : `${x}-${n}`; });
}
export const kebab = (s) => slug(s);
export const sentence = (k) => { const w = String(k).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([a-zA-Z])(\d)/g, '$1 $2').toLowerCase(); return w ? w[0].toUpperCase() + w.slice(1) : w; };

/* The booleans of a contract by what Figma makes of them: one that styles beyond adding, removing and ordering is an
   axis (`styles`), one that takes the whole component away is not drawn (`whole`, the values that do: `gone`), and the
   rest are properties, those off by default (`off`) naming the layers they show for the prop (ownLayerId).
   to-figma's plan reads them so, and to-markup names the layers the same way. */
export function booleanRoles(contract) {
  const props = (contract && contract.props) || {}, vs = (contract && contract.variants) || [];
  const styles = (k) => props[k].axis === true || vs.some((v) => !v.combination && Object.keys(v.when).join() === k && (Object.keys(v.set || {}).some((f) => !/\.order$/.test(f)) || (v.when[k] === true && (v.remove || []).length > 0)));
  const gone = (k) => vs.filter((v) => Object.keys(v.when).join() === k && (v.remove || []).includes('root')).map((v) => v.when[k]);
  const whole = (k) => props[k].type !== 'enum' && gone(k).length > 0;
  const off = new Set(Object.entries(props).filter(([k, p]) => p.type === 'boolean' && !whole(k) && !styles(k) && p.default === false).map(([k]) => k));
  return { styles, gone, whole, off };
}
// a boolean's own layer is named for the prop that shows it in its id (derive.cjs idOf: Show icon's Icon is
// showIconIcon): the layer is the name after it, else reading it back names it twice (showIconShowIconIcon). Only a
// boolean off by default (`off`, its keys: two booleans may share a name): derive's alignFlip names a layer for its prop only where the flip adds
// it, and a layer one on by default shows is in the base already, read back by its own name (a button's Icon spacer,
// under Icon, on by default, was drawn Spacer and read back as spacer, not iconSpacer)
// (derive records such a layer's own `name`, always, as its id cannot say it back: this reads only a contract that records
// none, which to-figma draws by its id's words and says)
export const ownLayerId = (id, e, off) => {
  if (!off || !e.shownBy || !off.has(e.shownKey)) return id;
  const segs = id.split('/'), last = segs.at(-1), pre = camel(e.shownBy);
  // at a word's edge only (showIconIcon, not showMore under Show)
  return last.startsWith(pre) && /^[A-Z]/.test(last.slice(pre.length)) ? [...segs.slice(0, -1), last[pre.length].toLowerCase() + last.slice(pre.length + 1)].join('/') : id;
};
// a slot's layer is named as its prop is in Figma: Figma names the slot property after it
export const slotLayerName = (e, props) => { const ref = e.kind === 'slot' && typeof e.content === 'string' && /^\{(.+)\}$/.exec(e.content); const name = ref ? (props[ref[1]] || {}).figma ?? null : null; return name === null ? null : bareProp(name); };
/* A layer's name as Figma draws it: a bound slot's prop, else its own name, else the one its id says. Missing or null
   falls through (a set to null unsets it, setValue); an empty name is a name. */
export const layerName = (id, e, props) => slotLayerName(e || {}, props || {}) ?? (e || {}).name ?? partName(id);
/* A part's name as its id says it: content/showIconIcon is "Show icon icon", a repeat's number dropped. A part whose
   Figma name this cannot say (a repeat, a name a boolean's link was folded into) carries its own `name`. */
export const partName = (id) => String(id).split('/').pop().replace(/_\d+$/, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, (c) => c.toUpperCase());

/* A value as a library drawn from the contract writes it (figma-standard rule 18: neutral → Neutral, a boolean
   True/False): an enum whose Figma spelling this would not give carries its own `figmaValues`. */
export const figmaWord = (v) => (typeof v === 'boolean' ? (v ? 'True' : 'False') : /^[a-z]/.test(v) ? v[0].toUpperCase() + v.slice(1) : v);

/*
 * A component's interaction states, by one rule for every reader: the state axis is the settings' `stateAxis` and,
 * of its values, the ones a browser or platform supplies are their `pointerStates` (figma-standard rule 4); derive.cjs
 * marks that axis on the contract, `role: 'interaction'` with its `pointer`. `interactionStates` reads the settings,
 * for a contract not written yet (the editor's Interaction states block); `statesOf` reads a written contract (the
 * docs site's States table), so neither guesses a state from a prop's name.
 */
export const interactionStates = (s = {}) => {
  const order = s.optionOrder || {};
  const t = s.settings || {};
  // the settings' words only (§C F): no state axis, or no options recorded for it, is no states, never the house's
  const pointer = t.pointerStates || [];
  // the rest state (the axis's first option) and those a pointer sets; a state the product sets (a loading) is a prop's
  const axis = (t.stateAxis && order[t.stateAxis]) || [];
  return { pointer, states: axis.filter((v, i) => i === 0 || pointer.includes(v)) };
};
// each state but the default (Rest), as Figma spells it: `pointer` where the browser sets it, else the product sets it through the axis
export function statesOf(contract) {
  const out = [];
  for (const p of Object.values((contract && contract.props) || {})) {
    if (p.role !== 'interaction') continue;
    const pointer = new Set(p.pointer || []);
    (p.values || []).forEach((v, i) => { if (v !== p.default) out.push({ name: (p.figmaValues || [])[i] ?? figmaWord(v), axis: p.figma, pointer: pointer.has(v) }); });
  }
  return out;
}
