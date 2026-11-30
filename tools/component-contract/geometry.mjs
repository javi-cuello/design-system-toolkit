/*
 * The Figma leg's geometry: the drawn set as the snapshot's walk reads it, held to the library's stored figma.json,
 * per variant and per layer path. The contract compare sees only what derive keeps; a layer moved, doubled, resized or
 * laid out the other way, a variant out of its place and a set of another size are what it drops, so a drawing that
 * looked broken came out "the same" (2026-11-23). Rows are `{ at, library, drawn, why? }` (why: a known reason, such as a vector past the walk's cap drawn as its box), eval's mechanisms() ranks them:
 *
 *   <variant>.<field>             a variant's own field (its size, layout, x and y in its set as recorded)
 *   <variant>/<layer>/….<field>   a layer's field, the path as spec.cjs's layerPaths names it, `/` between layers
 *   <variant>/<layer>/…           a layer only one side has, its side `{ kind: <type> }`
 *   <variant>                     a variant only one side has
 *   <set>.set                     the set's size
 *
 * Variants are matched by their sorted axis values (spec.cjs pairVariants; the drawing names axes in the house's order); every difference is
 * its own row, never deduped. A number is the same within TOLERANCE, parity's comparison (schema.mjs near) at the
 * walk's rounding step; everything else exactly. What a layer paints past its box is not read by the walk, so not here.
 */
import { createRequire } from 'node:module';
import { near } from '../parity/schema.mjs';

const req = createRequire(import.meta.url);
const { resolve, layerPaths, boxOnly, variantKey, pairVariants, versionLess } = req('../snapshot/spec.cjs');
const { knownFor } = req('../snapshot/store.cjs');

/* The walk keeps two decimals (code.js round()): one value read twice can land a step apart across a rounding edge. */
export const TOLERANCE = 0.01;
// how the store finds things, as specNotes ignores them, and what a row's place already says
const IDS = new Set(['id', 'key', 'instanceOfId', 'instanceOfKey', 'index', 'name', 'children',
  // an instance's overrides: the fields Figma marks as touched, names only, no values (code.js); a value set equal to
  // the main's still marks one, and every value it could hide is compared on its own field (parity's adapt.mjs agrees)
  'overrides']);
// (a row's place is read by `/` and `.`: a name holding them keeps one segment)
export const seg = (s) => String(s).replace(/[/.]/g, '_');

const same = (a, b, tol) => {
  if (typeof a === 'number' && typeof b === 'number') return near(a, b, tol + 1e-9);
  if (a && b && typeof a === 'object' && typeof b === 'object') return Array.isArray(a) === Array.isArray(b) && [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same(a[k], b[k], tol));
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
};

/* The fields to compare, as the store's grade picks them (knownFor): every one where the library's snapshot was taken by
   the walk's own release, since the walk leaves a default out and a field no library layer sets is recorded nowhere;
   else only those it records anywhere. tokens: the snapshot's tokens file (its _meta), specs: { folder: spec }. */
// `file`, `fileOf`: one file's gate, a component's own, as the release that recorded that file decides it (a two-file
// library snapshotted by two releases: a field only the newer file records is unknown for the older file's
// components), over every spec that file recorded (`fileOf(folder)`), library-wide within the file
export const knownOf = (tokens, specs, walkVersion, { file = null, fileOf = null } = {}) => {
  const own = file && tokens && tokens._meta && tokens._meta.sources && tokens._meta.sources[file];
  const t = own ? { _meta: { plugin: own.plugin || null } } : tokens;
  const s = file && fileOf ? Object.fromEntries(Object.entries(specs).filter(([f]) => fileOf(f) === file)) : specs;
  return knownFor({ tokens: t, specs: s }, { tokens: { _meta: { plugin: walkVersion } } });
};

/* The walk records an instance's layers only where something inside it is overridden (code.js: since snapshot 0.101.0
   an override of the instance's own props, name or visibility aside; before it, of those on any layer inside it too);
   else the instance is its main component's layers, unrecorded. Two files override
   differently for one drawing (a library's fill style set again to its own value, a lock, a prototype reaction), so
   one side's instance came with its layers and the other's without, and every layer read as missing (2026-11-30: 2,146
   rows in 29 components of three libraries). Where one side recorded an instance's layers and the other did not, the
   other's are its main's (`mainOf(node)`: the main's own variant as the store holds it, or null), so both are held
   layer by layer; where no main is found, as before. Paired by the walk's own names (layerPaths: a repeat is #2). */
// (the main's layers as the walk reads them inside an instance: no vector's paths and no place among hidden siblings,
// which it records only outside one, code.js walk's inInstance)
const asInside = (n) => { const { paths: _p, index: _i, ...rest } = n; return rest.children ? { ...rest, children: rest.children.map(asInside) } : rest; };
// (a side walked before 0.101.0, `older`, recorded no layers for an instance whose overrides were only of props, names
// or visibility, on any of its layers: where the other side overrides any of those, the older side's layers are unknown,
// not its main's (whatever else the other side overrides: a field the library never touched, a prototype link, may be
// the drawing's alone), and neither side's are compared there, as knownOf leaves out a field an older release never
// recorded)
export const OWN_ONLY = new Set(['componentProperties', 'name', 'visible']);
const touchesOwn = (n) => Array.isArray(n.overrides) && n.overrides.some((o) => String(o).split(',').some((f) => OWN_ONLY.has(f)));
// An instance inside an instance is recorded against the enclosing main's copy of it, not against its own main: Figma
// lists a nested instance's overrides relative to that copy (a library's nested icon recoloured records only the fill,
// the main's own copy its size and name too). So a bare nested instance is that copy's layers where the copy is of the
// same main and recorded, else its own main's (`at`: each side's copy in the enclosing main, null outside one; a copy
// itself bare goes to the instance's own main, the enclosing main's own context unread). Every icon whose main is no
// component the store holds read as missing inside an instance whose main is (2026-11-30: some 830 rows in 8 components).
// (the same main is the same variant by name, by key too where both have one, at the same props: a bare instance's own
// props are no override the walk records, so a variant swapped in the set, or a text or swap set, is not the copy)
const propsOf = (x) => JSON.stringify(Object.entries(x.props || {}).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0)));
const sameMain = (a, n) => !!a && a.type === 'INSTANCE' && !!a.instanceOf && a.instanceOf === n.instanceOf && (!a.instanceOfKey || !n.instanceOfKey || a.instanceOfKey === n.instanceOfKey) && propsOf(a) === propsOf(n);
const baseOf = (n, at, mainOf) => (n.type !== 'INSTANCE' ? at : sameMain(at, n) && Array.isArray(at.children) ? at : mainOf(n));
const named = (n) => { const seen = new Map(); return new Map((n.children || []).map((c) => { const k = seen.get(c.name) || 0; seen.set(c.name, k + 1); return [`${c.name}#${k}`, c]; })); };
export function openInsides(x, y, mainOf, older = { x: false, y: false }, at = { x: null, y: null }) {
  const bx = baseOf(x, at.x, mainOf), by = baseOf(y, at.y, mainOf);
  const fill = (n, m) => { if (m && Array.isArray(m.children)) n.children = m.children.map(asInside); };
  if (x.type === 'INSTANCE' && y.type === 'INSTANCE') {
    const bare = Array.isArray(x.children) && !Array.isArray(y.children) ? ['y', y, x, by] : Array.isArray(y.children) && !Array.isArray(x.children) ? ['x', x, y, bx] : null;
    if (bare && older[bare[0]] && touchesOwn(bare[2])) { delete x.children; delete y.children; return; }
    if (bare) fill(bare[1], bare[3]);
  }
  const ys = named(y), mx = bx ? named(bx) : null, my = by ? named(by) : null;
  for (const [k, c] of named(x)) if (ys.has(k)) openInsides(c, ys.get(k), mainOf, older, { x: (mx && mx.get(k)) || null, y: (my && my.get(k)) || null });
}
/* The release that walked a library file, as its tokens record it (knownOf's own reading): the file's, else the whole
   snapshot's. */
export const releaseOf = (tokens, file = null) => { const m = (tokens && tokens._meta) || {}; const own = file && m.sources && m.sources[file]; return (own ? own.plugin : m.plugin) || null; };

/* An instance's main as a store holds it (`specs`: { folder: spec }, compact or full): the component of its key, else
   of its name (the walk's `Set / Variant`, a page's prefix on the set's name allowed; two of the longest such name, one
   in each of two files, are no answer), and of that the variant its name gives (by its axes, as variants pair), or a
   single component's own, at the instance's props (`props`, as the walk records them): a boolean at the value the
   store walked it flipped to takes that flip's variant (`…, Close=False`), and one the store never flipped, two
   flipped at once, or a text or swap whose value the main's layers do not show is no answer, since the main's layers
   are not that instance's. null where the store holds none. */
export function mainsIn(specs) {
  const all = Object.values(specs || {}).filter((x) => x && x.name).map((x) => ({ spec: x, name: x.name, key: x.key || null }));
  const cache = new Map();
  const variantsOf = (x) => { if (!cache.has(x.spec)) cache.set(x.spec, resolve(x.spec).variants || []); return cache.get(x.spec); };
  return (n) => {
    const of = String(n.instanceOf || '');
    if (!of) return null;
    const named = all.filter((x) => of === x.name || of.startsWith(`${x.name} / `) || of.endsWith(`/${x.name}`) || of.includes(`/${x.name} / `)).sort((a, b) => b.name.length - a.name.length);
    const hit = all.find((x) => x.key && n.instanceOfKey && x.key === n.instanceOfKey)
      || (named.length > 1 && named[1].name.length === named[0].name.length ? null : named[0]);
    if (!hit) return null;
    const vs = variantsOf(hit);
    // (the variant is what follows the set's name, its axes after the last ` / `; a name with none is a single
    // component's: its own layers, the default the store leads with. By key, the set's name may have changed since)
    const at = of.lastIndexOf(' / '), axes = at < 0 ? '' : variantKey(of.slice(at + 3));
    const types = hit.spec.props || {}, props = n.props || {}, flips = [];
    const word = (v) => (v === true ? 'True' : v === false ? 'False' : String(v));
    for (const [k, t] of Object.entries(types)) {
      if (t !== 'BOOLEAN' || !(k in props)) continue;
      // (the value the store walked it flipped to, read from a flip's name: the other is its default)
      const flip = vs.map((v) => variantKey(v.name).split(', ').find((a) => a.startsWith(`${k}=`))).find(Boolean);
      if (!flip) return null;
      if (flip.toLowerCase() === `${k}=${word(props[k])}`.toLowerCase()) flips.push(flip);
    }
    if (flips.length > 1) return null;
    const want = [axes, ...flips].filter(Boolean).join(', ');
    const main = !want ? vs[0] || null : vs.find((v) => variantKey(v.name) === variantKey(want)) || null;
    if (!main) return null;
    // (a text or a swap at a value the main's layers do not show: its layers are not the main's)
    const shown = [];
    const walk = (x) => { if (x.type === 'TEXT' && x.text != null) shown.push(String(x.text)); if (x.instanceOf) shown.push(String(x.instanceOf)); for (const c of x.children || []) walk(c); };
    walk(main);
    for (const [k, t] of Object.entries(types)) {
      if ((t !== 'TEXT' && t !== 'INSTANCE_SWAP') || !(k in props) || props[k] == null) continue;
      const v = String(props[k]);
      if (!shown.some((x) => (t === 'TEXT' ? x === v : x === v || x.startsWith(`${v} / `) || x.endsWith(`/${v}`) || x.includes(`/${v} / `)))) return null;
    }
    return main;
  };
}

/* The set layouts the drawing repeats (to-figma placeVariants, which, sent to the plugin as text, cannot import this). */
export const DRAWN_LAYOUTS = ['HORIZONTAL', 'VERTICAL'];
/* library, drawn: specs as figma.json holds them (compact or full). known: the fields the library's snapshot recorded
   anywhere (knownOf), so one an older plugin never recorded is not a row; null, every field. mainOf: an instance's main
   (mainsIn), so one side's unrecorded layers are its main's where the other side recorded them (openInsides).
   libraryRelease: the release that walked the library (releaseOf), so what an older walk never recorded is not read as
   absent; unsaid, the walk's own (the drawing is always walked by today's). */
export function geometry(library, drawn, { known = null, tolerance = TOLERANCE, mainOf = null, libraryRelease } = {}) {
  const rows = [];
  const row = (at, l, d, why) => rows.push({ at, library: l ?? null, drawn: d ?? null, ...(why && { why }) });
  // (a loose vector the walk recorded an outline for and no paths, past its cap: the drawing had only its box to draw)
  const fields = (x, y, at, loose = false) => {
    // (paths that say nothing beyond each side's box, a line along it, are that box however each
    // is written, so neither they nor their digest is a row: the box's own size is, spec.cjs boxOnly)
    const boxes = boxOnly(x.paths, x.w, x.h) && boxOnly(y.paths, y.w, y.h);
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      if (IDS.has(k) || (known && !known.has(k) && x[k] === undefined) || (boxes && (k === 'outline' || k === 'paths'))) continue;
      if (k === 'bindings') {
        const bx = x.bindings || {}, by = y.bindings || {};
        for (const b of new Set([...Object.keys(bx), ...Object.keys(by)])) if (!(known && !known.has(`bindings.${b}`) && bx[b] === undefined) && !same(bx[b], by[b], tolerance)) row(`${at}.bindings.${b}`, bx[b], by[b]);
      } else if (!same(x[k], y[k], tolerance)) row(`${at}.${k}`, x[k], y[k], (k === 'outline' || k === 'paths') && loose && x.type === 'VECTOR' && x.outline && !x.paths ? 'paths past the walk\'s cap: drawn as its box' : undefined);
    }
  };
  const paths = (v) => { const m = new Map(); layerPaths(v, (node, p) => { m.set(p, node); }); return m; };
  const at = (vk, p) => `${vk}/${p.split(' > ').map(seg).join('/')}`;
  const copy = (vs) => (mainOf ? JSON.parse(JSON.stringify(vs)) : vs);
  const lv = copy(resolve(library).variants || []), dv = copy(resolve(drawn).variants || []);
  // (by their axes, as every reader pairs them: spec.cjs pairVariants)
  const { pairs, extra } = pairVariants(lv, dv);
  const older = { x: libraryRelease !== undefined && (!libraryRelease || versionLess(libraryRelease, '0.101.0')), y: false };
  if (mainOf) for (const [a, b] of pairs) if (b) openInsides(a, b, mainOf, older);
  for (const [a, b] of pairs) {
    const vk = seg(variantKey(a.name) || a.name);
    if (!b) { row(vk, { kind: 'variant' }, null); continue; }
    fields(a, b, vk);
    const pa = paths(a), pb = paths(b);
    // (a layer inside an instance is its component's drawing: no paths recorded there, by design)
    const loose = (p) => !p.split(' > ').slice(0, -1).some((_, i, s) => (pa.get(s.slice(0, i + 1).join(' > ')) || {}).type === 'INSTANCE');
    for (const [p, x] of pa) { const y = pb.get(p); if (!y) row(at(vk, p), { kind: x.type }, null); else fields(x, y, at(vk, p), loose(p)); }
    for (const [p, y] of pb) if (!pa.has(p)) row(at(vk, p), null, { kind: y.type });
  }
  for (const b of extra) row(seg(variantKey(b.name) || b.name), null, { kind: 'variant' });
  // (an older snapshot never recorded the set's size: nothing to hold the drawing to)
  // (a set laid out in a mode the drawing does not lay out, a grid, is placed by hand at its size (to-figma placeVariants):
  // its size is held, its layout the drawing never claims to repeat)
  const held = library.set && !DRAWN_LAYOUTS.includes(library.set.layout) && library.set.layout ? { w: library.set.w, h: library.set.h } : library.set;
  const got = held !== library.set && drawn.set ? { w: drawn.set.w, h: drawn.set.h } : drawn.set;
  if (held && !same(held, got, tolerance)) row(`${seg(library.name)}.set`, held, got);
  return rows;
}
