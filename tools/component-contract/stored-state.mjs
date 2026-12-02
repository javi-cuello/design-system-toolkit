/* What a library's stored file holds that no drawing from its contract gives (eval.mjs's library tier, `stored-*`
   gaps): what Figma itself will not draw again, and what draws nothing that a contract could say.
   Each predicate reads the library's stored spec (snapshot `figma.json`) and its contract alone, and holds only where a
   probed Figma fact says no drawing through the plugin API can give the library's value, and the drawing gave the
   value Figma gives instead. A row it excuses is counted apart, beside the count, never in it (eval.mjs LIBRARY). */
import { createRequire } from 'node:module';
import { seg } from './geometry.mjs';
const { resolve, layerPaths, variantKey } = createRequire(import.meta.url)('../snapshot/spec.cjs');

export const STORED_GAPS = {
  'stored-below-padding': 'an empty auto layout frame fixed on an axis smaller than its padding, which Figma draws at its padding\'s size whatever the order (figma-fact:fixed-size-clamped-to-padding): the library\'s stored size, not one a drawing can give',
  'stored-line-room': 'room of at most a 1 px stroke that a hugging frame including strokes in layout keeps for its unturned centre-stroked lines, which no frame drawn through the plugin API gives (figma-fact:line-stroke-room-not-drawable): the library\'s stored layout',
  'stored-unstroked-dash': 'a dash pattern stored on a layer with no stroke: it draws nothing, so the contract, which says what a layer draws, holds none and the drawing sets none (the user\'s ruling, 2026-11-26: what Figma allows and no code can express is counted apart)',
  'stored-unstroked-weight': 'a stroke weight, or the variable it binds, stored on a layer with no stroke: it draws nothing, so the contract holds none and the drawing sets none (the user\'s ruling, 2026-11-26: what Figma allows and no code can express is counted apart)',
  'stored-lone-centred': 'a lone child a frame spacing its children between stores centred, which Figma now places at the start of any frame drawn (figma-fact:space-between-lone-child-stored-centred): the library\'s stored layout',
  'stored-text-measure': 'an auto-width text an instance stores at a width its words no longer take, which Figma measures anew, as the component\'s own layers store the same words, once a drawing sets them (figma-fact:instance-text-keeps-stale-measure): the library\'s stored measure',
  'stored-slot-link': 'a text inside a slot linked to a text property, which Figma refuses on a slot\'s sublayer and drops on a move into one (figma-fact:slot-sublayer-refuses-links, figma-fact:slot-property-on-frame-drops-links), so the drawing holds the property\'s default words',
};

const close = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.01;
const AXIS = { h: { sizing: 1, pad: [0, 2] }, w: { sizing: 0, pad: [3, 1] }, height: { pad: ['top', 'bottom'] }, width: { pad: ['start', 'end'] } };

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
export function storedGap(spec, contract, { textWidth = () => null } = {}) {
  if (!spec || !contract) return () => null;
  const places = placesOf(spec), els = elementsOf(contract);
  const padSum = (pad, ix) => (Array.isArray(pad) && ix.every((i) => typeof pad[i] === 'number') ? pad[ix[0]] + pad[ix[1]] : null);
  return (at, row) => {
    const dot = at.lastIndexOf('.'), where = at.slice(0, dot), field = at.slice(dot + 1);
    // (a bound field's row names the layer, then `bindings`, then the field)
    const bound = where.endsWith('.bindings'), p = places.get(bound ? where.slice(0, -'.bindings'.length) : where);
    if (p && (field === 'h' || field === 'w')) {
      const n = p.node, ax = AXIS[field], sizing = String(n.sizing || '').split('/')[ax.sizing];
      // (an empty frame laid out and fixed on the axis, below its padding: drawn at the padding)
      const sum = padSum(n.pad, ax.pad);
      if (n.layout && sizing === 'FIXED' && !(n.children || []).length && sum !== null && row.library < sum && close(row.drawn, sum)) return 'stored-below-padding';
      // (a frame including strokes, every layer of it a centre-stroked line along the other axis: drawn with no room)
      if (field === 'h' && lineRoom(n) && row.drawn === 0 && row.library > 0 && row.library <= ROOM) return 'stored-line-room';
    }
    // (a lone child of a frame spacing between, stored centred on that axis, drawn at the start)
    if (p && (field === 'x' || field === 'y')) {
      const up = p.up.at(-1), main = up && (up.layout === 'HORIZONTAL' ? 'x' : up.layout === 'VERTICAL' ? 'y' : null);
      if (up && main === field && !up.wrap && !p.node.absolute && String(up.align || '').split('/')[0] === 'SPACE_BETWEEN' && (up.children || []).length === 1 && Array.isArray(up.pad)) {
        const [lead, trail] = field === 'x' ? [up.pad[3], up.pad[1]] : [up.pad[0], up.pad[2]], size = field === 'x' ? up.w : up.h, own = field === 'x' ? p.node.w : p.node.h;
        if ([lead, trail, size, own].every((v) => typeof v === 'number') && close(row.library, lead + (size - lead - trail - own) / 2) && close(row.drawn, lead) && !close(row.library, row.drawn)) return 'stored-lone-centred';
      }
    }
    // (an auto-width text an instance stores stale, drawn at the width its words take in the library's own layers; and a
    // frame hugging its width around one such text, moved by exactly that text's change)
    if (p && field === 'w') {
      const stale = staleTexts(p.node, p.up, textWidth);
      if (p.node.type === 'TEXT' ? stale.length === 1 && close(row.drawn, stale[0].own) && !close(row.library, stale[0].own)
        : stale.length === 1 && stale[0].up === p.node && p.node.type === 'INSTANCE' && !!p.node.layout && String(p.node.sizing || '').split('/')[0] === 'HUG'
          && close(row.drawn - row.library, stale[0].own - stale[0].w)) return 'stored-text-measure';
    }
    // (a dash on a layer stroking nothing, drawn without it)
    // (a stroke weight on a layer stroking nothing, bound or not, drawn without it)
    if (p && field === 'strokeWeight' && row.drawn === null && row.library !== null && !(p.node.strokes || []).length) return 'stored-unstroked-weight';
    if (p && !bound && field === 'dashed' && row.drawn === null && Array.isArray(p.node.dashed) && !(p.node.strokes || []).length) return 'stored-unstroked-dash';
    if (p && field === 'y' && p.node.type === 'LINE' && p.node.strokeAlign === 'CENTER') {
      const parent = p.up.at(-1);
      if (parent && lineRoom(parent) && !(Array.isArray(parent.pad) && parent.pad[0]) && row.drawn === 0 && row.library > 0 && row.library <= ROOM) return 'stored-line-room';
    }
    // the contract's own rows, by element id
    const e = els[where];
    // (only where no variant sets its layout or that size: the base's padding and size are then every variant's)
    if (e && (field === 'height' || field === 'width') && e.kind === 'container' && e.layout && e.layout.padding && !setsOf(contract, where, field)) {
      const [a, b] = AXIS[field].pad.map((k) => e.layout.padding[k]);
      if (typeof a === 'number' && typeof b === 'number' && typeof row.library === 'number' && typeof e[field] === 'number' && row.library < a + b && close(row.drawn, a + b) && !Object.values(els).some((x) => x && x.parent === where)) return 'stored-below-padding';
    }
    // (a text a property sets inside a slot, drawn with that property's default words: the link Figma would not keep)
    const prop = e && field === 'content' && typeof row.library === 'string' && (/^\{([^{}]+)\}$/.exec(row.library) || [])[1];
    if (prop && inSlot(els, where) && ((contract.props || {})[prop] || {}).type === 'string' && row.drawn === String(contract.props[prop].default)) return 'stored-slot-link';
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
/* The auto-width texts at or under a layer, inside an instance, stored at another width than the library's own: each
   with its stored width and the library's. */
function staleTexts(node, up, textWidth) {
  const out = [], inInstance = up.some((u) => u.type === 'INSTANCE');
  // (each with the layer holding it: only a hugging instance holding it directly was probed; an absolute text moves none)
  const walk = (n, inside, up) => { if (n.type === 'TEXT') { const own = inside && !n.absolute && n.textAutoResize === 'WIDTH_AND_HEIGHT' && typeof n.w === 'number' ? textWidth(n) : null; if (own !== null && !close(own, n.w)) out.push({ w: n.w, own, up }); } for (const k of n.children || []) walk(k, inside || n.type === 'INSTANCE', n); };
  walk(node, inInstance, up.at(-1));
  return out;
}
/* Whether any variant sets this element's layout or that size. */
const setsOf = (contract, id, field) => (contract.variants || []).some((v) => Object.keys(v.set || {}).some((k) => k === `${id}.${field}` || k === `${id}.layout` || k.startsWith(`${id}.layout.`)));
const inSlot = (els, id) => { for (let up = (els[id] || {}).parent; up; up = (els[up] || {}).parent) if ((els[up] || {}).kind === 'slot') return true; return false; };
/* A frame laid out and hugging its height, including strokes in layout, whose every layer is an unturned centre-stroked
   line (the walk records a turn other than 0 or 180 as `rotation`; a line's own height is always 0). */
const lineRoom = (n) => !!n.layout && String(n.sizing || '').split('/')[1] === 'HUG' && n.strokesInLayout === true && (n.children || []).length > 0
  && n.children.every((c) => c.type === 'LINE' && c.h === 0 && c.strokeAlign === 'CENTER' && !c.rotation);
// (the walk records no stroke weight it does not bind: the room is held to Figma's default 1 px, never more)
const ROOM = 1.01;
/* Every predicate's own text, for the measure's definition hash (eval.mjs definitionSource). */
export const STORED_SOURCE = [storedGap, lineRoom, inSlot, placesOf, elementsOf, close, setsOf, textSig, textWidths, staleTexts].map(String).concat(String(ROOM), JSON.stringify(AXIS));
