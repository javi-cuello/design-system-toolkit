/* What a library's stored file holds that no drawing from its contract gives (eval.mjs's library tier, `stored-*`
   gaps): what Figma itself will not draw again, and what draws nothing that a contract could say.
   Each predicate reads the library's stored spec (snapshot `figma.json`) and its contract alone, and holds only where a
   probed Figma fact says no drawing through the plugin API can give the library's value, and the drawing gave the
   value Figma gives instead. A row it excuses is counted apart, beside the count, never in it (eval.mjs LIBRARY). */
import { createRequire } from 'node:module';
import { seg } from './geometry.mjs';
import { layerName } from './layers.mjs';
const { resolve, layerPaths, variantKey } = createRequire(import.meta.url)('../snapshot/spec.cjs');

export const STORED_GAPS = {
  'stored-text-measure': 'an auto-width text an instance stores at a width its words no longer take, which Figma measures anew, as the component\'s own layers store the same words, once a drawing sets them (figma-fact:instance-text-keeps-stale-measure): the library\'s stored measure',
  'stored-bound-value': 'a corner an instance stores bound to a variable at a value the variable does not hold, which Figma reads as the variable\'s once a drawing binds it, in whatever order (figma-fact:bound-radius-reads-its-variable): the library\'s stored value',
  'hug-binding': 'a size the design binds to a token on an instance that hugs on every axis it binds (derive `bound`), which Figma keeps and draws nothing of, the instance the size of its contents or its minimum whatever the variable holds (figma-fact:hug-ignores-bound-size): the library\'s stored binding, which no sheet writes',
  'stored-slot-link': 'a text inside a slot linked to a text property, which Figma refuses on a slot\'s sublayer and drops on a move into one (figma-fact:slot-sublayer-refuses-links, figma-fact:slot-property-on-frame-drops-links), so the drawing holds the property\'s default words, and a part a boolean shows there its default visibility (with the slot\'s hug and centred place that move by it)',
};

const close = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.01;

/* The stored layers by the place a geometry row names them (geometry.mjs `at`), each with its ancestors. */
function placesOf(spec) {
  // (a place two variants share a name for is ambiguous: it excuses nothing)
  const out = new Map(), seen = new Set(), put = (k, v) => { if (seen.has(k)) out.delete(k); else { seen.add(k); out.set(k, v); } };
  for (const v of resolve(spec).variants || []) {
    const vk = seg(variantKey(v.name) || v.name);
    put(vk, { node: v, up: [] });
    layerPaths(v, (node, p, up) => { put(`${vk}/${p.split(' > ').map(seg).join('/')}`, { node, up }); });
  }
  return out;
}
/* Every element of a contract by its id, the base's and each variant's adds. */
const elementsOf = (contract) => Object.assign({}, ...[contract.anatomy || {}, ...((contract.variants || []).map((v) => v.add || {}))]);

/* (at, row) -> the stored gap that excuses it, or null. */
export function storedGap(spec, contract, { textWidth = () => null, boundValue = () => null } = {}) {
  if (!spec || !contract) return () => null;
  const places = placesOf(spec), els = elementsOf(contract), measured = new Map();
  // (the stored layers a boolean shows or hides inside a slot, by the place a geometry row names them, and a slot's
  // own place: the walk's links, a layer path from each variant's root)
  // (each held to the boolean the contract declares for that link, by its Figma name: only where that boolean's default
  // hides the layer and the variant shows it, its name flipped True there, is the layer drawn at the default)
  const shownInSlot = new Set();
  for (const [k, l] of Object.entries((spec && spec.links) || {})) if (l && l.kind === 'visible' && Array.isArray(l.layers)) for (const [vk] of places) if (!vk.includes('/')) for (const segs of l.layers) {
    const at = `${vk}/${[].concat(segs).map(seg).join('/')}`, x = places.get(at);
    const prop = Object.values((contract && contract.props) || {}).find((q) => q && q.type === 'boolean' && q.figma === k);
    if (x && x.up.some((u) => u.type === 'SLOT') && atDefault(prop, true, false) && variantKey(vk).split(', ').some((a) => { const [n, v] = a.split('='); return seg(n).toLowerCase() === seg(k).toLowerCase() && String(v).toLowerCase() === 'true'; })) shownInSlot.add(at);
  }
  // (a hugging slot whose drawn size differs from the stored one by exactly those layers of it the stored side shows and
  // the drawing does not, each with the gap before it; and its place where its parent centres it, moved by half that)
  const slotShift = (where, row, field) => {
    const p = places.get(where), n = p && p.node;
    if (!n || n.type !== 'SLOT' || typeof row.library !== 'number' || typeof row.drawn !== 'number') return false;
    const main = n.layout === 'HORIZONTAL' ? 'w' : n.layout === 'VERTICAL' ? 'h' : null, size = field === 'x' || field === 'w' ? 'w' : 'h';
    if (main !== size || String(n.sizing || '').split('/')[size === 'w' ? 0 : 1] !== 'HUG') return false;
    const kids = (n.children || []).filter((c) => c.visible !== false), gone = kids.filter((c) => shownInSlot.has(`${where}/${seg(c.name)}`));
    if (!gone.length) return false;
    const lost = gone.reduce((t, c) => t + (typeof c[size] === 'number' ? c[size] : NaN), 0) + (typeof n.gap === 'number' ? n.gap : 0) * Math.min(gone.length, kids.length - 1);
    if (field === size) return close(row.library - row.drawn, lost);
    const up = p.up.at(-1), cross = up && String(up.align || '').split('/')[(up.layout === 'HORIZONTAL') === (size === 'w') ? 0 : 1];
    return !!up && !n.absolute && cross === 'CENTER' && close(row.drawn - row.library, lost / 2);
  };
  return (at, row) => {
    // (a row naming a whole layer or part has no field: no dot past its last `/`)
    const dot = at.lastIndexOf('.') > at.lastIndexOf('/') ? at.lastIndexOf('.') : -1, where = dot < 0 ? at : at.slice(0, dot), field = dot < 0 ? '' : at.slice(dot + 1);
    const p = places.get(where);
    // (a layer inside a slot a boolean shows: Figma will not link its visibility (figma-fact:slot-sublayer-refuses-links),
    // so the drawing holds it at its default; the layer stored shown and drawn absent, and the slot's hug and place that
    // moved by it)
    if (p && !field && shownInSlot.has(where) && row.library && row.drawn == null) return 'stored-slot-link';
    if (p && (field === 'h' || field === 'w' || field === 'x' || field === 'y') && slotShift(where, row, field)) return 'stored-slot-link';
    // (an auto-width text an instance stores stale, drawn at the width its words take in the library's own layers; and its
    // knock-ons, each held to exactly that change: a frame hugging around it grows by it (sum along the flow, the widest across),
    // a layer filling along the flow takes the difference, a later layer in the flow moves by what the layers before it changed,
    // and by the frame's alignment's share of the free room. Any other delta is a row)
    if (p && (field === 'w' || field === 'x') && typeof row.library === 'number' && typeof row.drawn === 'number') {
      const root = p.up[0] || p.node;
      if (!measured.has(root)) measured.set(root, measureDeltas(root, textWidth));
      const m = measured.get(root), d = (field === 'w' ? m.w : m.x).get(p.node);
      if (typeof d === 'number' && Number.isFinite(d) && Math.abs(d) >= 0.01 && close(row.drawn - row.library, d)
        && (p.node.type !== 'TEXT' || p.node.textAutoResize !== 'WIDTH_AND_HEIGHT' || (field === 'w' && close(row.drawn, textWidth(p.node)) && !close(row.library, row.drawn)))) return 'stored-text-measure';
    }
    // (a radius bound to a variable, stored inside an instance at another value than the variable's, drawn at the
    // variable's on each bound corner and the stored value on the others)
    if (p && field === 'radius' && p.up.some((u) => u.type === 'INSTANCE') && staleBound(p.node, row, boundValue)) return 'stored-bound-value';
    // the contract's own rows, by element id
    const e = els[where];
    // (a part inside a slot a boolean shows, drawn at that boolean's default: shown where the default hides it, or hidden
    // where it shows it; the visibility link Figma would not keep)
    const shows = e && !field && inSlot(els, where, contract.props) && Object.values(contract.props || {}).find((x) => x && x.type === 'boolean' && (x.shows || []).includes(where));
    if (shows && atDefault(shows, row.library != null, row.drawn != null)) return 'stored-slot-link';
    // (a text a property sets inside a slot, drawn with that property's default words: the link Figma would not keep)
    const prop = e && field === 'content' && typeof row.library === 'string' && (/^\{([^{}]+)\}$/.exec(row.library) || [])[1];
    if (prop && inSlot(els, where, contract.props) && ((contract.props || {})[prop] || {}).type === 'string' && row.drawn === String(contract.props[prop].default)) return 'stored-slot-link';
    return null;
  };
}
/* A radius as its four corners (top left, top right, bottom right, bottom left); a walk records none at 0. */
const corners = (r) => (Array.isArray(r) && r.length === 4 ? r : [0, 1, 2, 3].map(() => (r == null ? 0 : r)));
/* Whether a row on a layer's radius is its binding's stale value: the layer binds a corner to a variable whose value the
   library's own layers store (boundValue) and stores that corner at another value; the drawing reads the variable's value
   on every bound corner and the stored value on every other. */
function staleBound(n, row, boundValue) {
  const b = n.bindings && n.bindings.radius;
  if (!b) return false;
  const names = corners(b), lib = corners(n.radius), drawn = corners(row.drawn);
  if (!corners(row.library).every((x, i) => close(x, lib[i]))) return false;
  let stale = false;
  for (let i = 0; i < 4; i++) {
    if (!names[i]) { if (!close(drawn[i], lib[i])) return false; continue; }
    const v = boundValue(names[i]);
    if (typeof v !== 'number' || !close(drawn[i], v)) return false;
    if (!close(lib[i], v)) stale = true;
  }
  return stale;
}
/* (specs) -> (variable name) -> the one value the library's own layers (outside any instance) store a corner bound to it
   at, or null. */
export function boundValues(specs) {
  const seen = new Map();
  const walk = (n, inside) => {
    const b = !inside && n.bindings && n.bindings.radius;
    if (b) { const names = corners(b), r = corners(n.radius); names.forEach((x, i) => { if (x && typeof r[i] === 'number') { if (!seen.has(x)) seen.set(x, new Set()); seen.get(x).add(Math.round(r[i] * 100) / 100); } }); }
    for (const k of n.children || []) walk(k, inside || n.type === 'INSTANCE');
  };
  for (const spec of specs) { let vs = []; try { vs = resolve(spec).variants || []; } catch { continue; } for (const v of vs) walk(v, false); }
  return (name) => { const w = seen.get(name); return w && w.size === 1 ? [...w][0] : null; };
}
/* The words, style, font, size, spacing and case that decide an auto-width text's measure; null where the walk does not
   record them (a text of mixed styles, or a literal one without its font). It records no OpenType feature or variable
   axis: two texts alike but in those are read alike. */
const textSig = (t) => (t.textStyle === 'mixed' || (t.textStyle === 'literal' && (t.fontSize == null || t.fontFamily == null)) ? null
  : JSON.stringify([t.text, t.textStyle, t.fontFamily, t.fontStyle, t.fontSize, t.letterSpacing, t.textCase || 'ORIGINAL']));
/* (specs) -> (text) -> the one width the library's own layers (outside any instance) store those words at, or null. */
export function textWidths(specs) {
  const seen = new Map();
  const walk = (n, inside) => { for (const k of n.children || []) { const s = k.type === 'TEXT' && k.textAutoResize === 'WIDTH_AND_HEIGHT' && typeof k.w === 'number' && !inside ? textSig(k) : null; if (s) { if (!seen.has(s)) seen.set(s, new Set()); seen.get(s).add(Math.round(k.w * 100) / 100); } walk(k, inside || k.type === 'INSTANCE'); } };
  // (a stored spec that does not resolve is left out of the index, never the whole library's reading)
  for (const spec of specs) { let vs = []; try { vs = resolve(spec).variants || []; } catch { continue; } for (const v of vs) walk(v, false); }
  return (t) => { const s = textSig(t), w = s && seen.get(s); return w && w.size === 1 ? [...w][0] : null; };
}
/* What an auto-width text stored stale inside an instance (stored at another width than the library's own) changes in the
   layers around it, from a variant's root down: each layer's width change `w` and its x change `x` (NaN where not known).
   A text takes its words' own width (an absolute one moves none); a laid-out frame hugging along the flow takes the sum of
   its layers' changes, across it the widest's; a layer filling along the flow takes the frame's change less the others' (one
   filling layer only); a layer's x moves by the changes before it in the flow, and by the frame's alignment's share. */
function measureDeltas(root, textWidth) {
  const W = new Map(), X = new Map(), own = new Map(), live = (n) => (n.children || []).filter((c) => c.visible !== false && !c.absolute);
  const fill = (n) => String(n.sizing || '').split('/')[0] === 'FILL', hug = (n) => String(n.sizing || '').split('/')[0] === 'HUG';
  const natural = (n, inside) => {
    for (const k of n.children || []) natural(k, inside || n.type === 'INSTANCE');
    let d = 0;
    if (n.type === 'TEXT') { const t = inside && !n.absolute && n.textAutoResize === 'WIDTH_AND_HEIGHT' && typeof n.w === 'number' ? textWidth(n) : null; d = t !== null ? t - n.w : 0; }
    else if (n.layout && !n.wrap && hug(n)) {
      const ks = live(n).filter((k) => !fill(k)), ds = ks.map((k) => own.get(k)), ws = ks.map((k) => k.w);
      d = n.layout === 'HORIZONTAL' ? ds.reduce((t, x) => t + x, 0) : Math.max(...ws.map((w, i) => w + ds[i])) - Math.max(...ws);
      if (!Number.isFinite(d)) d = 0;
    }
    own.set(n, d);
  };
  natural(root, false);
  const down = (n, D) => {
    W.set(n, D);
    if (!n.layout || n.wrap) { for (const k of n.children || []) down(k, own.get(k)); return; }
    const kids = live(n), flow = n.layout === 'HORIZONTAL', fills = kids.filter(fill), g = kids.filter((k) => !fill(k)).reduce((t, k) => t + own.get(k), 0);
    const d = new Map(kids.map((k) => [k, !fill(k) ? own.get(k) : !flow ? D : fills.length === 1 ? D - g : close(D, g) ? 0 : NaN]));
    const free = D - [...d.values()].reduce((t, x) => t + x, 0), al = String(n.align || '').split('/');
    let before = 0;
    for (const k of kids) {
      const dk = d.get(k), a = flow ? al[0] : al[1];
      const share = flow ? (a === 'MAX' ? free : a === 'CENTER' ? free / 2 : a === 'SPACE_BETWEEN' && !close(free, 0) ? NaN : 0) : (a === 'MAX' ? D - dk : a === 'CENTER' ? (D - dk) / 2 : 0);
      X.set(k, (flow ? before : 0) + share);
      before += dk;
    }
    for (const k of n.children || []) down(k, d.has(k) ? d.get(k) : own.get(k));
  };
  down(root, fill(root) ? NaN : own.get(root));
  return { w: W, x: X };
}
/* Whether any variant sets this element's layout or that size. */
// (a native slot only: the drawing makes one where a slot property of the component names the layer (to-figma's
// createSlot, by layerName), and any other slot a frame, whose texts it links as any; a link missing there is the
// drawing's, never Figma's refusal. An independent review found the excuse covered those too, 2026-12-07)
/* A part a boolean shows, drawn at the boolean's default where the library shows it otherwise: the one shape both the
   contract's rows and the stored layers are held to (shown: present). */
const atDefault = (prop, libraryShown, drawnShown) => !!prop && typeof prop.default === 'boolean' && drawnShown === prop.default && libraryShown !== prop.default;
const inSlot = (els, id, props = {}) => {
  const native = new Set(Object.values(props || {}).filter((p) => p && p.type === 'slot' && p.figma).map((p) => p.figma));
  for (let up = (els[id] || {}).parent; up; up = (els[up] || {}).parent) if ((els[up] || {}).kind === 'slot' && native.has(layerName(up, els[up], props))) return true;
  return false;
};
/* Every predicate's own text, for the measure's definition hash (eval.mjs definitionSource). */
export const STORED_SOURCE = [storedGap, staleBound, corners, boundValues, atDefault, inSlot, placesOf, elementsOf, close, textSig, textWidths, measureDeltas].map(String);
