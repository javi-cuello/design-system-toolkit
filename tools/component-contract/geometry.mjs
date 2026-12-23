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
 *   <set>.set.<field>             the set's own look or a binding the drawing does not draw (`undrawn`, UNDRAWN)
 *
 * A row on a field the drawing does not draw, or the drawn side cannot state, carries `undrawn`, its UNDRAWN name: set
 * aside by it, counted, never a difference. Ids are the file's own and never compared; a swap is compared by its keys.
 * Variants are matched by their sorted axis values (spec.cjs pairVariants; the drawing names axes in the house's order); every difference is
 * its own row, never deduped. A number is the same within TOLERANCE, parity's comparison (schema.mjs near) at the
 * walk's rounding step; everything else exactly. What a layer paints past its box is not read by the walk, so not here.
 */
import { createRequire } from 'node:module';
import { near } from '../parity/schema.mjs';

const req = createRequire(import.meta.url);
const { resolve, layerPaths, boxOnly, variantKey, pairVariants, versionLess, releaseOf, oldestRelease, strokeEffect, drawsStroke, STROKE_FIELDS, smoothingEffect } = req('../snapshot/spec.cjs');
const { knownFor } = req('../snapshot/store.cjs');
import { cornersDrawn } from './rules.mjs';

/* The walk keeps two decimals (code.js round()): one value read twice can land a step apart across a rounding edge. */
export const TOLERANCE = 0.01;
// how the store finds things, as specNotes ignores them, and what a row's place already says
const IDS = new Set(['id', 'key', 'instanceOfId', 'instanceOfKey', 'index', 'name', 'children',
  // an instance's overrides: the fields Figma marks as touched, names only, no values (code.js); a value set equal to
  // the main's still marks one, and every value it could hide is compared on its own field (parity's adapt.mjs agrees)
  'overrides',
  // the walk's mark on an instance of another library's component it walked inside for that alone (code.js 0.124.0)
  'foreign',
  // the ids of the modes a layer sets, by its collection's id (code.js 0.135.0): ids are the file's own, a drawing in
  // another file never shares one, and the same modes are compared by name in `modes`
  'modeIds', 'unread',
  // what the instance's component is, not how the instance looks (code.js 0.153.0): its properties' types, and how many
  // variants its set has in the other library
  'propTypes', 'instanceOfVariants']);
/* What the walk records that the drawing does not draw, or that the drawn side cannot state, each a row set aside by its
   name (eval.mjs's Figma leg puts a row's `undrawn` among its left rows and counts it by name, never as a difference and
   never dropped): test-walk-keys.mjs NOT_DRAWN lists the keys the drawing never reads. */
export const UNDRAWN = {
  'undrawn-set-look': 'a set\'s fills, dash, corners and bindings beyond its stroke weight\'s (snapshot 0.135.0): the drawing gives the set its own look (to-figma\'s set look), the frame the library arranges the variants in, never the component',
  'undrawn-scale': 'an instance\'s scale-tool factor (snapshot 0.135.0): the drawing places the instance at the recorded size, at factor 1',
  'undrawn-exports': 'a layer\'s export settings (snapshot 0.135.0): what an export of it makes, which the drawing sets none of',
  'undrawn-notes': 'a designer\'s Dev Mode annotations on a layer: behaviour to build, which the drawing writes none of',
  'undrawn-twin-props': 'the values of two properties of one name on an instance (snapshot 0.153.0): the contract states neither, a gap of its own (derive twin-props), so the drawing sets neither',
  'unstored-glyph': 'the one colour an instance\'s main paints (snapshot 0.134.0), with its collection and whether it sits at its set\'s defaults (0.136.0), which the walk records only where the main is the file\'s own: a drawing\'s main is the library\'s, imported by its key, so its glyph is the one the library\'s store records on its instances of that key and variant (glyphsIn), and here the store records none for them, or two that disagree',
};
const UNDRAWN_FIELD = { scaleFactor: 'undrawn-scale', exports: 'undrawn-exports', notes: 'undrawn-notes', propValues: 'undrawn-twin-props' };
/* How the comparison holds a layer's field the drawing does not draw: `never compared` (how the store finds a layer, or
   an id of the file's own), its UNDRAWN name, or null where it is compared. test-walk-keys.mjs holds every key its
   NOT_DRAWN lists to it, so a key the drawing never draws is never a row of every redraw. */
export const heldAside = (k) => (IDS.has(k) ? 'never compared' : UNDRAWN_FIELD[k] || null);
// (a set's own look the drawing does not draw: SET_LOOK in store.cjs, its bindings apart)
const SET_UNDRAWN = ['fills', 'dashed', 'radius'];
/* An instance's swaps (code.js 0.135.0: by the property's name, { id, key, setKey, variant }) by what another file shares
   with the library: the component's key, its set's key and its variant, never its id, the file's own. A swap recorded by
   its id alone (a component with no key) says nothing another file can match: left out. */
export const swapsByKey = (s) => {
  if (!s || typeof s !== 'object') return s;
  const out = {};
  for (const [k, v] of Object.entries(s)) { if (!v || typeof v !== 'object') { out[k] = v; continue; } const { id: _id, ...rest } = v; if (Object.keys(rest).length) out[k] = rest; }
  return Object.keys(out).length ? out : undefined;
};
// (a row's place is read by `/` and `.`: a name holding them keeps one segment)
export const seg = (s) => String(s).replace(/[/.]/g, '_');

/* A vector's paths at the two decimals a reading keeps: the walk stores their points at six (code.js 0.127.0), a library
   snapshot taken before at two, so a drawing read back today and a library stored then hold the same points at different
   digits; compared at two, as every other number the comparison reads (2026-12-10: 225 rows on ten components of one
   library, `248.370003` against `248.37`, after the walk's precision rose). */
const r2 = (v) => +v.toFixed(2) + 0;
/* A vector's rounded vertices ([x, y, radius] each) as a set: the network's order is Figma's to make from the paths, so
   two walks of one outline may list them in another order (to-figma atRead holds the contract compare to the same). */
export const verticesAtRead = (vs) => (Array.isArray(vs) ? [...vs].sort((p, q) => (Array.isArray(p) && Array.isArray(q) ? (p[0] - q[0]) || (p[1] - q[1]) || (p[2] - q[2]) : 0)) : vs);
export const pathsAtRead = (paths) => (Array.isArray(paths) ? paths.map((p) => (p && typeof p.data === 'string' ? { ...p, data: p.data.replace(/-?\d*\.?\d+(e-?\d+)?/g, (x) => String(r2(+x))) } : p)) : paths);

const same = (a, b, tol) => {
  // (both at the two decimals a reading keeps: the walk stores six since 0.127.0, a library snapshot taken before two, and
  // 287.98999 against 288 is one step of the old rounding but 0.01001 apart, 2026-12-10)
  if (typeof a === 'number' && typeof b === 'number') return near(r2(a), r2(b), tol + 1e-9);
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
// (a layer a prop of `types` could set, each only its own kind: a text prop a text, or one inside an instance whose
// layers are unrecorded (a nested instance's exposed text); a swap an instance. A container with no `children` recorded
// was cut by the walk's depth, its layers unknown, so it may hold either. A text unshown where the main holds no text,
// only a recorded icon, sets nothing there: 2026-12-01, a search field's icon read as missing where its value was typed)
const HOLDS = new Set(['FRAME', 'GROUP', 'COMPONENT', 'COMPONENT_SET', 'SECTION', 'BOOLEAN_OPERATION']);
const SETTERS = new Set(['TEXT', 'INSTANCE_SWAP']);
const settable = (m, types = SETTERS) => (m.children || []).some((c) => (c.type === 'TEXT' && types.has('TEXT'))
  || (c.type === 'INSTANCE' && (types.has('INSTANCE_SWAP') || !Array.isArray(c.children))) || (HOLDS.has(c.type) && !Array.isArray(c.children)) || settable(c, types));
const propsOf = (x) => JSON.stringify(Object.entries(x.props || {}).sort(([p], [q]) => (p < q ? -1 : p > q ? 1 : 0)));
const sameMain = (a, n) => !!a && a.type === 'INSTANCE' && !!a.instanceOf && a.instanceOf === n.instanceOf && (!a.instanceOfKey || !n.instanceOfKey || a.instanceOfKey === n.instanceOfKey) && propsOf(a) === propsOf(n);
// A main refused for a text or a swap its layers do not show (mainsIn) still holds the copies of its nested instances,
// and a nested instance bare there is that copy's layers where the copy holds no text and no instance, nothing such a
// prop could set (a check icon in a segment whose icon swap is set to a glyph its main hides; the icon's own main no
// component the store holds). Each side's base is `{ node, loose }`: loose under a refused main, the kinds of prop it was
// refused for (a set, settable's `types`), `refused` the main itself, whose own layers are never filled in.
const baseOf = (n, at, mainOf) => {
  if (n.type !== 'INSTANCE') return at;
  if (at && sameMain(at.node, n) && Array.isArray(at.node.children) && !(at.loose && settable(at.node, at.loose))) return at;
  const m = mainOf(n);
  if (m) return { node: m, loose: false };
  const c = mainOf.copies && mainOf.copies(n);
  return c ? { node: c, loose: (mainOf.unshown && mainOf.unshown(n)) || SETTERS, refused: true } : null;
};
const named = (n) => { const seen = new Map(); return new Map((n.children || []).map((c) => { const k = seen.get(c.name) || 0; seen.set(c.name, k + 1); return [`${c.name}#${k}`, c]; })); };
// (an instance's own layout, recorded on it, the same as its base's: what relaying its layers takes as given)
const LAID = ['layout', 'pad', 'gap', 'wrap', 'align'];
export function openInsides(x, y, mainOf, older = { x: false, y: false }, at = { x: null, y: null }) {
  const bx = baseOf(x, at.x, mainOf), by = baseOf(y, at.y, mainOf);
  // (at the instance's own size where the base was another: relaid, else at the base's, as the walk could not say)
  // (and at its own padding, an override of the copy's: relaid inside it, a check box's left side 0 in its main's 4)
  const fill = (n, b) => {
    if (!b || b.refused || !Array.isArray(b.node.children)) return;
    const m = b.node, same = LAID.every((k) => k === 'pad' || n[k] === undefined || JSON.stringify(n[k]) === JSON.stringify(m[k]));
    n.children = ((same && typeof n.w === 'number' && typeof n.h === 'number' && relaid(m, n.w, n.h, n.pad)) || m.children).map(asInside);
  };
  if (x.type === 'INSTANCE' && y.type === 'INSTANCE') {
    const bare = Array.isArray(x.children) && !Array.isArray(y.children) ? ['y', y, x, by] : Array.isArray(y.children) && !Array.isArray(x.children) ? ['x', x, y, bx] : null;
    if (bare && older[bare[0]] && touchesOwn(bare[2])) { delete x.children; delete y.children; return; }
    if (bare) fill(bare[1], bare[3]);
  }
  const ys = named(y), mx = bx ? named(bx.node) : null, my = by ? named(by.node) : null;
  const copy = (m, b, k) => { const c = m && m.get(k); return c ? { node: c, loose: b.loose } : null; };
  for (const [k, c] of named(x)) if (ys.has(k)) openInsides(c, ys.get(k), mainOf, older, { x: copy(mx, bx, k), y: copy(my, by, k) });
}
/* A main's layers at an instance's other size, where its auto layout fixes them exactly: a row or a column, unwrapped,
   its gap a number, its size on a changed axis not its content's (HUG), every layer placed by the layout, unturned and
   unflipped, at most one filling the changed main axis (the rest moved on by its growth, or by the alignment's share
   of it where none fills), and every layer that grows a frame, a rectangle or an instance with no bound of its own,
   its own layers relaid the same way, none shrunk below nothing and no group anywhere below. A text grows only where its
   box is fixed (TRUNCATE or NONE), its words reflowing nothing. A layer placed absolutely follows its constraints
   against the frame's own box, its padding aside: MIN stays, MAX moves by the change, CENTER by the change of the
   frame's middle rounded to whole px, half up (figma-fact:centre-follows-rounded-middle: 379 to 80, -150, never -149.5),
   STRETCH grows by it, SCALE scales by the ratio, a mirrored axis's x its far edge
   (figma-fact:absolute-follows-constraints-in-instance; 2026-12-10: a list item's divider and value, 256 and 232 in its 288 main,
   read at the main's size in a 164 item). Anything else is null:
   the walk cannot say, and the layers stay at the main's size (2026-11-30: a skeleton's title line 256 wide in its 320
   main, 336 in the 400 instance). The main is left as it is. `pad`, the instance's own padding where it has one: the
   layers laid out in the box inside it, which moves by its leading sides' change and grows by both sides' (2026-12-01:
   a check box whose copy's left padding is 0, its main's 4, read 4 along). */
const SHARE = { MIN: 0, CENTER: 0.5, MAX: 1 };
const BOUNDS = ['minWidth', 'maxWidth', 'minHeight', 'maxHeight'];
const step = (v) => Math.round(v * 100) / 100;
// (a layer that can take another size as given, its layers relaid inside it: a text only where its box is fixed)
const GROWS = new Set(['FRAME', 'RECTANGLE', 'INSTANCE']);
const grows = (c) => !BOUNDS.some((k) => c[k] != null) && (GROWS.has(c.type) || (c.type === 'TEXT' && (c.textAutoResize === 'TRUNCATE' || c.textAutoResize === 'NONE')));
const POS = { w: 'x', h: 'y' };
// (an absolutely placed layer at a frame `D` larger, its middle `M` further on, `r` its ratio: its box by its constraints, or null)
const constrained = (c, D, M, r, moved) => {
  const n = { ...c }, cons = String(c.constraints || 'MIN/MIN').split('/');
  for (const [i, k] of [[0, 'w'], [1, 'h']]) {
    if (!moved(k)) continue;
    const p = POS[k], mirrored = c.flip === p, size = c[k], lead = mirrored ? c[p] - size : c[p];
    const box = { MIN: [lead, size], MAX: [lead + D[k], size], CENTER: [lead + M[k], size], STRETCH: [lead, size + D[k]], SCALE: [lead * r[k], size * r[k]] }[cons[i]];
    if (!box || box[1] < 0) return null;
    n[p] = step(mirrored ? box[0] + box[1] : box[0]);
    if (!near(box[1], size, TOLERANCE + 1e-9)) {
      if (!(grows(c) || c.type === 'LINE')) return null;
      n[k] = step(box[1]);
    }
  }
  if (Array.isArray(c.children) && (n.w !== c.w || n.h !== c.h)) { const inner = relaid(c, n.w, n.h); if (!inner) return null; n.children = inner; }
  return n;
};
export function relaid(m, w, h, pad = m.pad) {
  const was = Array.isArray(m.pad) ? m.pad : [0, 0, 0, 0], now = Array.isArray(pad) && pad.length === 4 ? pad : was;
  // (the box inside the padding: where it starts, and how much it grew)
  const o = { w: now[3] - was[3], h: now[0] - was[0] };
  const kids = m.children || [], d = { w: w - m.w - (now[1] + now[3] - was[1] - was[3]), h: h - m.h - (now[0] + now[2] - was[0] - was[2]) };
  // (the frame's own change, what an absolute layer's constraints follow)
  const D = { w: w - m.w, h: h - m.h }, r = { w: m.w ? w / m.w : 1, h: m.h ? h / m.h : 1 };
  // (and its middle's move, each middle rounded to whole px, half up as Math.round takes it: what CENTER follows)
  const M = { w: Math.round(w / 2) - Math.round(m.w / 2), h: Math.round(h / 2) - Math.round(m.h / 2) };
  const moved = (k) => !near(d[k], 0, TOLERANCE + 1e-9), shifted = (k) => !near(o[k], 0, TOLERANCE + 1e-9), resized = (k) => !near(D[k], 0, TOLERANCE + 1e-9);
  if ((!moved('w') && !moved('h') && !shifted('w') && !shifted('h') && !resized('w') && !resized('h')) || !kids.length) return kids;
  if ((m.layout !== 'HORIZONTAL' && m.layout !== 'VERTICAL') || m.wrap || typeof m.gap !== 'number') return null;
  const axis = (c, k) => String(c.sizing || '').split('/')[k === 'w' ? 0 : 1];
  if (['w', 'h'].some((k) => moved(k) && axis(m, k) === 'HUG')) return null;
  if (kids.some((c) => c.rotation || c.visual || (c.flip && !c.absolute) || !c.sizing || typeof c.x !== 'number' || typeof c.y !== 'number')) return null;
  const flow = kids.filter((c) => !c.absolute);
  // (a group anywhere below: its box is its layers', which no layout places)
  const grouped = (x) => (x.children || []).some((c) => c.type === 'GROUP' || grouped(c));
  if (grouped(m)) return null;
  const P = m.layout === 'HORIZONTAL' ? 'w' : 'h', C = P === 'w' ? 'h' : 'w';
  const [pa, ca] = String(m.align || '').split('/');
  const fills = moved(P) ? flow.filter((c) => axis(c, P) === 'FILL') : [];
  if (fills.length > 1 || (moved(P) && flow.length && !fills.length && !(pa in SHARE))) return null;
  if (moved(C) && flow.some((c) => axis(c, C) !== 'FILL') && !(ca in SHARE)) return null;
  const out = [];
  let past = false;
  for (const c of kids) {
    if (c.absolute) { const n = constrained(c, D, M, r, resized); if (!n) return null; out.push(n); continue; }
    const grow = { w: 0, h: 0 }, by = { w: 0, h: 0 };
    if (moved(P)) { if (c === fills[0]) grow[P] = d[P]; else by[P] = fills.length ? (past ? d[P] : 0) : d[P] * SHARE[pa]; }
    if (c === fills[0]) past = true;
    if (moved(C)) { if (axis(c, C) === 'FILL') grow[C] = d[C]; else by[C] = d[C] * SHARE[ca]; }
    const n = { ...c, x: step(c.x + o.w + by.w), y: step(c.y + o.h + by.h) };
    if (grow.w || grow.h) {
      if (!grows(c)) return null;
      if (c.w + grow.w < 0 || c.h + grow.h < 0) return null;
      n.w = step(c.w + grow.w); n.h = step(c.h + grow.h);
      if (Array.isArray(c.children)) { const inner = relaid(c, n.w, n.h); if (!inner) return null; n.children = inner; }
    }
    out.push(n);
  }
  return out;
}
/* The release that walked a library file, as its tokens record it (knownOf's own reading): the file's, else the whole
   snapshot's. */
/* The oldest release that walked any file of the store (a main may be in any of them), as mainsIn's `release`; null
   where one says none. */
export { oldestRelease };
export { releaseOf };

/* The glyph each main paints, as the library's store records it on its instances (the walk records it only where the
   main is the file's own, on an icon page, code.js 0.134.0), by the main's key and variant: an instance's key is its
   set's (code.js instanceOfKey), its variant the axes its name gives after the set's (`Icon/x / Size=16`, as mainsIn
   reads them), so a variant that paints another colour, or sits off its set's defaults, is its own. → { glyph,
   glyphCollection?, glyphAtDefault? }; the default flag (0.136.0) true where any instance of that variant records it (a
   walk before 0.136.0 recorded none, and the walk never writes false). Two that name another glyph or collection for one
   variant are no answer. `of(node)`, an instance as the walk records it: the answer or null; `size` the variants answered. */
const glyphKey = (n) => { const of = String(n.instanceOf || ''), at = of.lastIndexOf(' / '); return typeof n.instanceOfKey === 'string' ? `${n.instanceOfKey}|${at < 0 ? '' : variantKey(of.slice(at + 3))}` : null; };
export function glyphsIn(specs) {
  const by = new Map(), torn = new Set();
  const go = (n) => {
    if (!n || typeof n !== 'object') return;
    const k = n.type === 'INSTANCE' && n.glyph !== undefined && glyphKey(n);
    if (k) {
      const was = by.get(k), g = { glyph: n.glyph, ...(n.glyphCollection && { glyphCollection: n.glyphCollection }) };
      if (!was) by.set(k, { ...g, ...(n.glyphAtDefault && { glyphAtDefault: true }) });
      else if (was.glyph !== g.glyph || (was.glyphCollection || null) !== (g.glyphCollection || null)) torn.add(k);
      else if (n.glyphAtDefault) was.glyphAtDefault = true;
    }
    for (const c of n.children || []) go(c);
  };
  // (a spec that does not resolve answers nothing: it is said where it is read)
  for (const spec of Object.values(specs || {})) { let vs = []; try { vs = (spec && resolve(spec).variants) || []; } catch { /* said by its readers */ } for (const v of vs) go(v); }
  for (const k of torn) by.delete(k);
  return { of: (n) => { const k = n && glyphKey(n); return (k && by.get(k)) || null; }, size: by.size };
}
/* An instance's main as a store holds it (`specs`: { folder: spec }, compact or full): the component of its key, else
   of its name (the walk's `Set / Variant`, a page's prefix on the set's name allowed; two of the longest such name, one
   in each of two files, are no answer), and of that the variant its name gives (by its axes, as variants pair), or a
   single component's own, at the instance's props (`props`, as the walk records them): a boolean at the value the
   store walked it flipped to takes that flip's variant (`…, Close=False`), and one the store never flipped, two
   flipped at once, or a text or swap whose value the main's layers do not show is no answer, since the main's layers
   are not that instance's, unless they hold no text and no instance it could set (its layer hidden there: a dot badge's
   label). null where the store holds none. Its `copies` is the variant even so, for its nested instances (baseOf).
   `release`: the walk's release that took the store (releaseOf), which decides what a link left out says. */
// (a layer by its path of names, `name[2]` the second shown of that name, a hidden one not counted, as the walk's
// propLinks writes it; one not found is hidden there, where it sets nothing. `here`: a link's variants, none for all)
// (the layer a property link reaches: the first SHOWN of its name at each step, `Name[2]` the second; not parity's
// layerAt, which finds the store's exact path, hidden layers counted)
const linkedLayer = (root, segs) => segs.reduce((x, s) => { if (!x) return null; const m = /^(.*)\[(\d+)\]$/.exec(s), name = m ? m[1] : s, i = m ? +m[2] - 1 : 0; return (x.children || []).filter((c) => c.name === name && c.visible !== false)[i] || null; }, root);
const here = (mine, vs) => !Array.isArray(vs) || vs.some((v) => variantKey(v).split(', ').every((a) => mine.has(a)));
export function mainsIn(specs, { release = null } = {}) {
  const all = Object.values(specs || {}).filter((x) => x && x.name).map((x) => ({ spec: x, name: x.name, key: x.key || null }));
  const cache = new Map();
  const variantsOf = (x) => { if (!cache.has(x.spec)) cache.set(x.spec, resolve(x.spec).variants || []); return cache.get(x.spec); };
  // (the variant the instance's name and booleans pick, and whether a text or a swap it sets shows nowhere in it)
  const pick = (n) => {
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
    // (unless its layers hold no text and no instance for it to set: the prop's layer hidden there, it shows nowhere)
    // (the kinds of such prop, each only where its kind can set a layer of the main, settable, and, where the spec
    // records its props' links (the walk's propLinks: a prop linked in some variants only lists them), only where it
    // drives a layer in the main's variant: a field's value prop in its empty state, whose placeholder is a layer of its
    // own, sets nothing there, 2026-12-01)
    // (a variant the store walked a boolean flipped in names one more axis than the set's own: its axes include them)
    // (a prop the links leave out drives none only where the store was walked by 0.90.2 on, which reads a prop only a
    // nested layer takes; before it, or at no known release, it may drive one: review of 2026-12-01)
    const links = hit.spec.links || {}, linked = Object.keys(links).length > 0, mine = new Set(variantKey(main.name).split(', '));
    const unlinkedDrive = !release || versionLess(release, '0.90.2');
    const drives = (k) => !linked || (!links[k] ? unlinkedDrive : !Array.isArray(links[k].variants) || links[k].variants.some((v) => variantKey(v).split(', ').every((a) => mine.has(a))));
    // (and, where the links name the layers a prop drives, only where one of them shows in the main's variant: a caption
    // the variant hides, its words the instance's, sets nothing there. 2026-12-02: a menu's rows in its slot, each
    // hiding its caption, were refused their main and read as missing their layers, 76 rows over two components)
    // (a path running into a layer whose own the walk did not record, a bare instance or a cut frame, may reach one)
    const shows = (segs) => { for (let j = 0; j < segs.length; j++) { const up = linkedLayer(main, segs.slice(0, j)); if (!up) return false; if (!Array.isArray(up.children)) return true; } return !!linkedLayer(main, segs); };
    const reaches = (k) => { const l = links[k]; return !l || !Array.isArray(l.layers) || l.layers.some((segs, i) => here(mine, (l.layerVariants || [])[i]) && shows([].concat(segs))); };
    const off = Object.entries(types).filter(([k, t]) => SETTERS.has(t) && k in props && props[k] != null && drives(k) && reaches(k) && settable(main, new Set([t]))
      && !shown.some((x) => { const v = String(props[k]); return t === 'TEXT' ? x === v : x === v || x.startsWith(`${v} / `) || x.endsWith(`/${v}`) || x.includes(`/${v} / `); }));
    const unshown = new Set(off.map(([, t]) => t));
    return { main, unshown: unshown.size ? unshown : null, off, links, props };
  };
  // (`copies`: the variant even where a text or a swap is unshown, read only for its nested instances' copies, baseOf)
  // (a main whose only unshown props are texts, each driving only texts of a fixed box in that variant (NONE, TRUNCATE:
  // their words move no layer), is the instance's layers all the same, with its words (withText). A calendar's days, each
  // its own number, refused their main and read as missing their text on the side that left them bare: 116 rows, 2026-12-08)
  // (every linked path that applies in the variant resolves to such a text, one into a layer the walk did not record
  // included: that is unknown, so no answer)
  const FIXED = new Set(['NONE', 'TRUNCATE']);
  const mainOf = (n) => { const p = pick(n); return !p ? null : !p.unshown ? p.main : mainOf.withText(n, { fixedOnly: true }); };
  mainOf.copies = (n) => { const p = pick(n); return p ? p.main : null; };
  // (and the kinds of prop it was refused for, which alone can set a layer of a copy: settable's `types`)
  mainOf.unshown = (n) => { const p = pick(n); return p ? p.unshown : null; };
  // (`withText`: the main as well where only text props are unshown and the spec's links name the layers each drives in
  // that variant, those layers' words the instance's; a copy, the store's main left as it is. For the contract compare,
  // which reads a text's words and its sizing words, never its measured box, which the main's words gave)
  // (`fixedOnly`: only where every text the props set is of a fixed box, its every applicable link resolving to one: the
  // geometry's answer, mainOf above)
  mainOf.withText = (n, { fixedOnly = false } = {}) => {
    const p = pick(n);
    if (!p || !p.unshown) return p ? p.main : null;
    if (p.unshown.has('INSTANCE_SWAP')) return null;
    const mine = new Set(variantKey(p.main.name).split(', '));
    const copy = JSON.parse(JSON.stringify(p.main));
    for (const [k] of p.off) {
      const l = p.links[k];
      if (!l || l.kind !== 'characters' || !Array.isArray(l.layers)) return null;
      const xs = l.layers.map((segs, i) => (here(mine, (l.layerVariants || [])[i]) ? { x: linkedLayer(copy, [].concat(segs)) } : null)).filter(Boolean);
      if (fixedOnly && (!xs.length || !xs.every(({ x }) => x && x.type === 'TEXT' && FIXED.has(x.textAutoResize)))) return null;
      for (const { x } of xs) if (x && x.type === 'TEXT') x.text = String(p.props[k]);
    }
    return copy;
  };
  return mainOf;
}
/* The drawing's walk (`drawn`, a spec as the walk reads it) with every instance the library's (`library`, its stored
   figma.json) recorded the layers of and the drawing left bare opened from its main, as geometry opens it (openInsides),
   so the contract compare derives both sides from layers alike (2026-12-01: a radio's icon, recorded in the library for
   an override of its padding, compared by its layers on one side alone). `mainOf` mainsIn's (its `withText` where it has
   one: the instance's text props applied). Only the drawing's bare instances are filled: its recorded layers are never
   taken away, whatever release walked the library (geometry's own `older` rule would delete them, hiding the drawing's
   overrides). A deep copy, resolved; both left as given, the store's mains too. */
export function openedAs(library, drawn, mainOf) {
  const d = JSON.parse(JSON.stringify(resolve(drawn)));
  if (!mainOf || !library) return d;
  const fill = Object.assign((n) => (mainOf.withText || mainOf)(n), mainOf);
  const lv = JSON.parse(JSON.stringify(resolve(library).variants || []));
  for (const [a, b] of pairVariants(lv, d.variants || []).pairs) if (b) openInsides(a, b, fill, { x: false, y: false });
  // (the layers filled in are the store's mains' own objects: copied, so nothing that reads the result reaches them)
  return JSON.parse(JSON.stringify(d));
}

/* The set layouts the drawing repeats (to-figma placeVariants, which, sent to the plugin as text, cannot import this). */
export const DRAWN_LAYOUTS = ['HORIZONTAL', 'VERTICAL'];
/* library, drawn: specs as figma.json holds them (compact or full). known: the fields the library's snapshot recorded
   anywhere (knownOf), so one an older plugin never recorded is not a row; null, every field. mainOf: an instance's main
   (mainsIn), so one side's unrecorded layers are its main's where the other side recorded them (openInsides).
   libraryRelease: the release that walked the library (releaseOf), so what an older walk never recorded is not read as
   absent; unsaid, the walk's own (the drawing is always walked by today's). glyphOf: an instance → the glyph the
   library's store records for its key and variant (glyphsIn's `of`), for a drawn instance whose main, the library's, the walk reads no glyph of. */
/* Collections the file holds as two that Figma treats as one: those the tokens give a variable key in common (a library's
   collection imported twice under two names, "Icon tile color helper" and "Color/Icon tile": a mode set on one reads back as
   the other, whichever the walk names). name → the one name each is read as, the first of the group by name; collections
   alone with their keys are left out. Another key, or another mode, stays a row. (A collection's own key is not in the
   tokens: the variable keys it holds are what the two copies share.) */
export function collectionAliases(tokens) {
  const cols = Object.entries((tokens && tokens.collections) || {}), byKey = new Map(), up = new Map();
  const find = (x) => { while (up.get(x) !== x) { up.set(x, up.get(up.get(x))); x = up.get(x); } return x; };
  for (const [name, c] of cols) { up.set(name, name); for (const k of Object.values((c && c.keys) || {})) { if (byKey.has(k)) up.set(find(name), find(byKey.get(k))); else byKey.set(k, name); } }
  const groups = new Map();
  for (const [name] of cols) { const r = find(name); groups.set(r, [...(groups.get(r) || []), name]); }
  const out = new Map();
  for (const names of groups.values()) if (names.length > 1) { const first = [...names].sort()[0]; for (const n of names) out.set(n, first); }
  return out;
}
/* A spec with each layer's `modes` keyed by the name its collection is read as (collectionAliases); a copy, unchanged where none is aliased. */
export function aliasModes(spec, aliases) {
  if (!aliases || !aliases.size || !spec) return spec;
  return JSON.parse(JSON.stringify(spec), (k, v) => {
    if (k === 'modes' && v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).some((c) => aliases.has(c))) return Object.fromEntries(Object.entries(v).map(([c, m]) => [aliases.get(c) || c, m]));
    return v;
  });
}
export function geometry(library, drawn, { known = null, tolerance = TOLERANCE, mainOf = null, libraryRelease, aliases = null, glyphOf = null } = {}) {
  library = aliasModes(library, aliases); drawn = aliasModes(drawn, aliases);
  const rows = [];
  const row = (at, l, d, why, undrawn) => rows.push({ at, library: l ?? null, drawn: d ?? null, ...(why && { why }), ...(undrawn && { undrawn }) });
  // (a loose vector the walk recorded an outline for and no paths, past its cap: the drawing had only its box to draw)
  const fields = (x, y, at, loose = false) => {
    // (corners as Figma draws them: vertex radii that round nothing, and a radius read mixed for such alone, are none)
    x = cornersDrawn(x); y = cornersDrawn(y);
    // (an instance whose main is the library's, imported by key, states no glyph: the library's store says it by that key and variant, glyphsIn)
    if (y.type === 'INSTANCE' && y.glyph === undefined && x.glyph !== undefined && glyphOf) { const g = glyphOf(y); if (g) y = { ...y, ...g }; }
    // (paths that say nothing beyond each side's box, a line along it, are that box however each
    // is written, so neither they nor their digest is a row: the box's own size is, spec.cjs boxOnly)
    const boxes = boxOnly(x.paths, x.w, x.h) && boxOnly(y.paths, y.w, y.h);
    for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) {
      // (a stroke's fields by what Figma draws with them, spec.cjs strokeEffect: none where it paints nothing, strokes in
      // layout only where it takes room; what an older walk never recorded there is then never asked)
      if (STROKE_FIELDS.includes(k) && !(known && !known.has(k) && x[k] === undefined)) { const a = strokeEffect(x, k), b = strokeEffect(y, k); if (!same(a, b, tolerance)) row(`${at}.${k}`, a, b); continue; }
      // (a corner's smoothing by what Figma draws with it, spec.cjs smoothingEffect: cut to the side's room, none on a pill;
      // so a library's stored 0.6 and a drawing's 0.33 on one corner are one corner, figma-fact:smoothing-capped-by-side)
      if (k === 'smoothing' && !(known && !known.has(k) && x[k] === undefined)) { const a = smoothingEffect(x.smoothing, x.radius, x.w, x.h, x.sizing, x.constraints), b = smoothingEffect(y.smoothing, y.radius, y.w, y.h, y.sizing, y.constraints); if (!same(a, b, tolerance)) row(`${at}.${k}`, a, b); continue; }
      if (IDS.has(k) || (known && !known.has(k) && x[k] === undefined) || (boxes && (k === 'outline' || k === 'paths'))) continue;
      // (a field the drawing does not draw: its difference set aside by name, UNDRAWN)
      if (k in UNDRAWN_FIELD) { if (!same(x[k], y[k], tolerance)) row(`${at}.${k}`, x[k], y[k], undefined, UNDRAWN_FIELD[k]); continue; }
      // (a glyph the drawn side cannot state, its main another file's: the store's for its key (glyphsIn), compared; set
      // aside by name only where the store records none for that key, its collection and default flag with it)
      if ((k === 'glyph' || k === 'glyphCollection' || k === 'glyphAtDefault') && y.glyph === undefined && x.glyph !== undefined) { row(`${at}.${k}`, x[k], y[k], undefined, 'unstored-glyph'); continue; }
      if (k === 'swaps') { const a = swapsByKey(x[k]), b = swapsByKey(y[k]); if (!same(a, b, tolerance)) row(`${at}.${k}`, a, b); continue; }
      if (k === 'bindings') {
        const bx = x.bindings || {}, by = y.bindings || {};
        // (a bound stroke weight by what draws it: none on a layer painting no stroke)
        // (and a bound width or height by what draws it: none where the layer fills on that axis, as its parent sizes it
        // whatever variable the field holds, figma-fact:size-binding-inert-under-fill; a hug is compared, a rotated
        // layer, its axes turned, as stored)
        const sized = (n, b) => { if (!(b === 'w' || b === 'h') || n.rotation || !n.sizing) return true; const [sw, sh] = String(n.sizing).split('/'); return (b === 'w' ? sw : sh) !== 'FILL'; };
        const of = (n, side, b) => (b === 'strokeWeight' ? strokeEffect(n, 'strokeWeight') : sized(n, b) ? side[b] : undefined);
        for (const b of new Set([...Object.keys(bx), ...Object.keys(by)])) if (!(known && !known.has(`bindings.${b}`) && bx[b] === undefined) && !same(of(x, bx, b), of(y, by, b), tolerance)) row(`${at}.bindings.${b}`, of(x, bx, b), of(y, by, b));
      } else if (!(k === 'paths' ? same(pathsAtRead(x[k]), pathsAtRead(y[k]), tolerance) : k === 'vertexRadii' ? same(verticesAtRead(x[k]), verticesAtRead(y[k]), tolerance) : same(x[k], y[k], tolerance))) row(`${at}.${k}`, x[k], y[k], (k === 'outline' || k === 'paths') && loose && x.type === 'VECTOR' && x.outline && !x.paths ? 'paths past the walk\'s cap: drawn as its box' : undefined);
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
    // (a variant's place in its set's grid, its `cell`, is the canvas arrangement, as its x and y are, never a fact of
    // the component: derive drops it from the contract's roots and the drawing lays its variants out its own way, so it
    // is no row; a cell inside a component's own grid frame is compared as ever, d30f0a6e)
    const { cell: _ca, ...ra } = a, { cell: _cb, ...rb } = b;
    fields(ra, rb, vk);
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
  // (and a set that fills on an axis fills the frame it is documented in, which the drawing does not draw: there it is
  // its size, held as a number, as FIXED, figma-fact:size-binding-inert-under-fill; a hug is the set's own and compared)
  // (a set's stroke paint is the drawing's own, to-figma's set look: never compared; its sides, alignment and room in the
  // layout only where the library's set paints a stroke, as Figma draws by them (spec.cjs strokeEffect), a walk before
  // snapshot 0.108.0 recording none of them)
  const placed = (x) => (x && x.sizing ? { ...x, sizing: String(x.sizing).split('/').map((a) => (a === 'FILL' ? 'FIXED' : a)).join('/') } : x);
  // (its fills, dash, corners and every binding but its stroke weight's (which the drawing binds where the set paints a
  // stroke, and which draws nothing where it paints none) are the drawing's own look or not drawn: each set aside by name where it differs, `undrawn-set-look`, and only where the library's walk
  // records them, snapshot 0.135.0 on, an older one having recorded none of them)
  const draws = drawsStroke(library.set);
  const look = (s) => {
    if (!s) return s;
    const { strokes, ...rest } = s;
    for (const k of ['strokeSides', 'strokeAlign', 'strokesInLayout']) { if (draws && strokeEffect(s, k) !== undefined) rest[k] = strokeEffect(s, k); else delete rest[k]; }
    for (const k of SET_UNDRAWN) delete rest[k];
    if (rest.bindings) { const sw = draws ? rest.bindings.strokeWeight : undefined; if (sw !== undefined) rest.bindings = { strokeWeight: sw }; else delete rest.bindings; }
    return rest;
  };
  const own = (s) => { if (!s) return {}; const o = {}; for (const k of SET_UNDRAWN) if (s[k] !== undefined) o[k] = s[k]; const { strokeWeight: _w, ...b } = s.bindings || {}; if (Object.keys(b).length) o.bindings = b; return o; };
  const grid = library.set && !DRAWN_LAYOUTS.includes(library.set.layout) && library.set.layout;
  const held = grid ? { w: library.set.w, h: library.set.h } : look(placed(library.set));
  const got = grid && drawn.set ? { w: drawn.set.w, h: drawn.set.h } : look(placed(drawn.set));
  if (held && !same(held, got, tolerance)) row(`${seg(library.name)}.set`, held, got);
  if (library.set && drawn.set && !(libraryRelease !== undefined && (!libraryRelease || versionLess(libraryRelease, '0.135.0')))) {
    const a = own(library.set), b = own(drawn.set);
    for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort()) if (!same(a[k], b[k], tolerance)) row(`${seg(library.name)}.set.${k}`, a[k], b[k], undefined, 'undrawn-set-look');
  }
  return rows;
}
