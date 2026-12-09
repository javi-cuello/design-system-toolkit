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
  'stored-below-padding': 'an auto layout frame fixed on an axis smaller than its padding, which Figma draws at its padding\'s size whatever the order (figma-fact:fixed-size-clamped-to-padding): the library\'s stored size, not one a drawing can give',
  'stored-line-room': 'room of at most a 1 px stroke that a hugging frame including strokes in layout keeps for its unturned centre-stroked lines, which no frame drawn through the plugin API gives (figma-fact:line-stroke-room-not-drawable): the library\'s stored layout',
  'stored-lone-centred': 'a lone child a frame spacing its children between stores centred, which Figma now places at the start of any frame drawn (figma-fact:space-between-lone-child-stored-centred): the library\'s stored layout',
  'stored-text-measure': 'an auto-width text an instance stores at a width its words no longer take, which Figma measures anew, as the component\'s own layers store the same words, once a drawing sets them (figma-fact:instance-text-keeps-stale-measure): the library\'s stored measure',
  'stored-unexposable': 'a nested instance the library stores exposed whose main references none of its own properties and exposes no instance, which Figma refuses to expose (figma-fact:expose-needs-property-reference): the library\'s stored exposure',
  'stored-hidden-hug': 'a frame hugging an axis whose children the library stores all hidden (none recorded: the walk drops them), at the size it had while they showed, which Figma measures again, at exactly the size of its padding, once a drawing hides them through the plugin API (figma-fact:hidden-children-keep-size): the library\'s stale size, and what moves by it',
  'stored-slot-link': 'a text inside a slot linked to a text property, which Figma refuses on a slot\'s sublayer and drops on a move into one (figma-fact:slot-sublayer-refuses-links, figma-fact:slot-property-on-frame-drops-links), so the drawing holds the property\'s default words, and a part a boolean shows there its default visibility (with the slot\'s hug and centred place that move by it)',
};

const close = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.01;
const AXIS = { h: { sizing: 1, pad: [0, 2] }, w: { sizing: 0, pad: [3, 1] }, height: { pad: ['top', 'bottom'] }, width: { pad: ['start', 'end'] } };

/* How far Figma's clamp of fixed frames below their padding (stored-below-padding) grows a layer on one axis ('h' or 'w'): a
   clamped frame by its excess; a laid-out layer hugging that axis by the sum of its layers' growth along its own flow, or the
   most of them across it; any other, none. */
const clampGrowth = (n, f, extra, up) => {
  // (`extra(n, f)`: a change the caller knows of one layer, a hidden-hug frame's own, else undefined; with it and the layer's
  // frame `up`, a layer filling along the flow takes what its siblings change, in the other direction, as the only one that fills)
  const e = extra && extra(n, f);
  if (e !== undefined) return e;
  if (extra && up && up.layout && !up.wrap && (up.layout === 'HORIZONTAL') === (f === 'w') && String(n.sizing || '').split('/')[AXIS[f].sizing] === 'FILL' && String(up.sizing || '').split('/')[AXIS[f].sizing] !== 'HUG') {
    const lay = (up.children || []).filter((c) => c.visible !== false && !c.absolute), fills = lay.filter((c) => String(c.sizing || '').split('/')[AXIS[f].sizing] === 'FILL');
    if (fills.length === 1 && fills[0] === n) return -lay.filter((c) => c !== n).reduce((t, c) => t + clampGrowth(c, f, extra, up), 0);
  }
  const ax = AXIS[f], sum = padSum(n.pad, ax.pad), sizing = String(n.sizing || '').split('/')[ax.sizing];
  if (!n.layout) return 0;
  if (sizing === 'FIXED') return sum !== null && typeof n[f] === 'number' && n[f] < sum ? sum - n[f] : 0;
  if (sizing !== 'HUG') return 0;
  const lay = (n.children || []).filter((c) => c.visible !== false && !c.absolute), kids = lay.map((c) => clampGrowth(c, f, extra, n));
  if ((n.layout === 'HORIZONTAL') === (f === 'w')) return kids.reduce((t, g) => t + g, 0);
  // (across: the widest after less the widest before; a layer only grown, as before, the most of the growth)
  return kids.every((g) => g >= 0) ? Math.max(0, ...kids) : Math.max(...lay.map((c, i) => c[f] + kids[i])) - Math.max(...lay.map((c) => c[f]));
};
const padSum = (pad, ix) => (Array.isArray(pad) && ix.every((i) => typeof pad[i] === 'number') ? pad[ix[0]] + pad[ix[1]] : null);
/* Whether a layer hugs its axis holding nothing the walk records shown: all its layers hidden, or none (the walk drops a hidden one). */
const hollowHug = (n, f) => !!n.layout && !n.wrap && String(n.sizing || '').split('/')[AXIS[f].sizing] === 'HUG' && !(n.children || []).some((c) => c.visible !== false && !c.absolute);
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
/* `mainOf(node)`: a stored instance's main's spec, or null; `linksKnown`: the store was walked by a release that records a
   prop's links (0.90.2 on), so a main with none references none of its properties. */
export function storedGap(spec, contract, { textWidth = () => null, mainOf = () => null, linksKnown = false, rows = [] } = {}) {
  if (!spec || !contract) return () => null;
  const places = placesOf(spec), els = elementsOf(contract), measured = new Map();
  // (a hidden-hug frame's own change, as its row says it, held to Figma measuring it at its padding's size exactly, and the stored size the library's:
  // what the layers around it grow or move by is held to exactly that, with the clamp's own)
  const rowOf = new Map(rows.map((r) => [r.at, r])), atOf = new Map([...places].map(([k, v]) => [v.node, k]));
  const hidden = (n, f, r) => !!r && hollowHug(n, f) && typeof r.library === 'number' && typeof r.drawn === 'number' && close(r.library, n[f]) && !close(r.library, r.drawn) && close(r.drawn, padSum(n.pad, AXIS[f].pad));
  const extra = (n, f) => { const r = rowOf.get(`${atOf.get(n)}.${f}`); return hidden(n, f, r) ? r.drawn - r.library : undefined; };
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
    // (an instance stored exposed that Figma will not expose: its main references none of its properties, in no variant,
    // and exposes no instance of its own. A slider's value indicator, 2026-12-08)
    if (p && field === 'exposed' && row.library === true && !row.drawn && linksKnown && p.node.type === 'INSTANCE' && p.node.exposed === true && unexposable(mainOf(p.node))) return 'stored-unexposable';
    if (p && (field === 'h' || field === 'w' || field === 'x' || field === 'y') && slotShift(where, row, field)) return 'stored-slot-link';
    if (p && (field === 'h' || field === 'w')) {
      const n = p.node, ax = AXIS[field], sizing = String(n.sizing || '').split('/')[ax.sizing];
      // (a frame laid out and fixed on the axis, below its padding: drawn at the padding, its layers or none, the fact
      // checked on both, 2026-12-08)
      const sum = padSum(n.pad, ax.pad);
      if (n.layout && sizing === 'FIXED' && sum !== null && typeof row.library === 'number' && row.library < sum && close(row.drawn, sum)) return 'stored-below-padding';
      // (a frame hugging, its layers all hidden: Figma measured it again once the drawing hid them)
      if (hidden(n, field, row)) return 'stored-hidden-hug';
      // (a frame including strokes, every layer of it a centre-stroked line along the other axis: drawn with no room)
      if (field === 'h' && lineRoom(n) && row.drawn === 0 && row.library > 0 && row.library <= ROOM) return 'stored-line-room';
    }
    // (the knock-ons of that clamp: a layer hugging along the axis, drawn larger by exactly what its clamped layers grow;
    // and a layer later in the flow of a frame, moved by exactly what the layers before it grow. A delta of any other size
    // is not the clamp's)
    if (p && (field === 'h' || field === 'w') && typeof row.library === 'number' && typeof row.drawn === 'number') {
      const g = clampGrowth(p.node, field);
      if (g > 0 && p.node.layout && String(p.node.sizing || '').split('/')[AXIS[field].sizing] === 'HUG' && close(row.drawn - row.library, g)) return 'stored-below-padding';
      const ge = clampGrowth(p.node, field, extra, p.up.at(-1));
      if (ge !== 0 && ((p.node.layout && String(p.node.sizing || '').split('/')[AXIS[field].sizing] === 'HUG') || String(p.node.sizing || '').split('/')[AXIS[field].sizing] === 'FILL') && close(row.drawn - row.library, ge)) return 'stored-hidden-hug';
    }
    if (p && (field === 'x' || field === 'y') && typeof row.library === 'number' && typeof row.drawn === 'number') {
      const up = p.up.at(-1), size = field === 'x' ? 'w' : 'h', flow = field === 'x' ? 'HORIZONTAL' : 'VERTICAL';
      if (up && up.layout === flow && !up.wrap && !p.node.absolute) {
        const before = (up.children || []).slice(0, (up.children || []).indexOf(p.node)).filter((c) => c.visible !== false && !c.absolute);
        const shift = before.reduce((t, c) => t + clampGrowth(c, size), 0);
        if (shift > 0 && close(row.drawn - row.library, shift)) return 'stored-below-padding';
        const shiftE = before.reduce((t, c) => t + clampGrowth(c, size, extra, up), 0);
        if (shiftE !== 0 && close(row.drawn - row.library, shiftE)) return 'stored-hidden-hug';
      }
      // (a layer directly inside a clamped frame: moved by what the frame's alignment on that axis gives the excess, all of it
      // from the far edge (MAX), half centred, none from the near one; any other delta is not the clamp's)
      if (up && !p.node.absolute && clampGrowth(up, size) > 0 && !up.wrap && String(up.sizing || '').split('/')[AXIS[size].sizing] === 'FIXED') {
        const align = String(up.align || '').split('/')[(up.layout === 'HORIZONTAL') === (size === 'w') ? 0 : 1], k = align === 'MAX' ? 1 : align === 'CENTER' ? 0.5 : 0;
        if (k > 0 && close(row.drawn - row.library, clampGrowth(up, size) * k)) return 'stored-below-padding';
      }
    }
    // (a lone child of a frame spacing between, stored centred on that axis, drawn at the start)
    if (p && (field === 'x' || field === 'y')) {
      const up = p.up.at(-1), main = up && (up.layout === 'HORIZONTAL' ? 'x' : up.layout === 'VERTICAL' ? 'y' : null);
      if (up && main === field && !up.wrap && !p.node.absolute && String(up.align || '').split('/')[0] === 'SPACE_BETWEEN' && (up.children || []).length === 1 && Array.isArray(up.pad)) {
        const [lead, trail] = field === 'x' ? [up.pad[3], up.pad[1]] : [up.pad[0], up.pad[2]], size = field === 'x' ? up.w : up.h, own = field === 'x' ? p.node.w : p.node.h;
        if ([lead, trail, size, own].every((v) => typeof v === 'number') && close(row.library, lead + (size - lead - trail - own) / 2) && close(row.drawn, lead) && !close(row.library, row.drawn)) return 'stored-lone-centred';
      }
    }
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
    if (p && field === 'y' && p.node.type === 'LINE' && p.node.strokeAlign === 'CENTER') {
      const parent = p.up.at(-1);
      if (parent && lineRoom(parent) && !(Array.isArray(parent.pad) && parent.pad[0]) && row.drawn === 0 && row.library > 0 && row.library <= ROOM) return 'stored-line-room';
    }
    // the contract's own rows, by element id
    const e = els[where];
    // (every layout a variant gives it whole, and every size it is given that axis the library's: drawn at one of those
    // layouts' padding, above the library's size. A variant setting part of its layout excuses nothing: the padding
    // it draws is not read here. The row names no combination, so a drawing that took the wrong one of those layouts,
    // or kept one where a variant takes it away, passes here: the geometry rows, one per variant against its own
    // stored layer, are what hold each combination to its own padding, and the stored-layer branch above excuses none
    // without its layout)
    if (e && (field === 'height' || field === 'width') && e.kind === 'container' && typeof row.library === 'number' && typeof row.drawn === 'number') {
      const sets = (contract.variants || []).map((v) => v.set || {});
      const partial = sets.some((st) => Object.keys(st).some((k) => k.startsWith(`${where}.layout.`)));
      const layouts = [e.layout, ...sets.filter((st) => `${where}.layout` in st).map((st) => st[`${where}.layout`])].filter((l) => l && l.padding);
      const sizes = [e[field], ...sets.filter((st) => `${where}.${field}` in st).map((st) => st[`${where}.${field}`])];
      const sums = layouts.map((l) => AXIS[field].pad.map((k) => l.padding[k])).filter(([a, b]) => typeof a === 'number' && typeof b === 'number').map(([a, b]) => a + b);
      if (!partial && sizes.every((x) => close(x, row.library)) && sums.some((t) => row.library < t && close(row.drawn, t))) return 'stored-below-padding';
    }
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
/* A stored main no instance of which Figma exposes: walked whole, its links none, no layer of any variant an exposed
   instance. Null (not known) is never one. Only a lone component, no variant axis: an instance of a variant set's
   component exposes whatever its layers reference (probed 2026-12-08, the same fact). */
export const unexposable = (m) => { if (!m || !Array.isArray(resolve(m).variants) || Object.keys(m.links || {}).length || Object.values(m.props || {}).some(Array.isArray)) return false; let any = false; const walk = (n) => { if (n.exposed) any = true; for (const c of n.children || []) walk(c); }; for (const v of resolve(m).variants) for (const c of v.children || []) walk(c); return !any; };
const inSlot = (els, id, props = {}) => {
  const native = new Set(Object.values(props || {}).filter((p) => p && p.type === 'slot' && p.figma).map((p) => p.figma));
  for (let up = (els[id] || {}).parent; up; up = (els[up] || {}).parent) if ((els[up] || {}).kind === 'slot' && native.has(layerName(up, els[up], props))) return true;
  return false;
};
/* A frame laid out and hugging its height, including strokes in layout, whose every layer is an unturned centre-stroked
   line (the walk records a turn other than 0 or 180 as `rotation`; a line's own height is always 0). */
const lineRoom = (n) => !!n.layout && String(n.sizing || '').split('/')[1] === 'HUG' && n.strokesInLayout === true && (n.children || []).length > 0
  && n.children.every((c) => c.type === 'LINE' && c.h === 0 && c.strokeAlign === 'CENTER' && !c.rotation);
// (the walk records no stroke weight it does not bind: the room is held to Figma's default 1 px, never more)
const ROOM = 1.01;
/* Every predicate's own text, for the measure's definition hash (eval.mjs definitionSource). */
export const STORED_SOURCE = [storedGap, clampGrowth, hollowHug, padSum, atDefault, unexposable, lineRoom, inSlot, placesOf, elementsOf, close, textSig, textWidths, measureDeltas].map(String).concat(String(ROOM), JSON.stringify(AXIS));
