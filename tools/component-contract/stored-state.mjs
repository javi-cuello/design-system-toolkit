/* What a library's stored file holds that Figma itself will not draw again (eval.mjs's library tier, `stored-*` gaps).
   Each predicate reads the library's stored spec (snapshot `figma.json`) and its contract alone, and holds only where a
   probed Figma fact says no drawing through the plugin API can give the library's value, and the drawing gave the
   value Figma gives instead. A row it excuses is counted apart, beside the count, never in it (eval.mjs LIBRARY). */
import { createRequire } from 'node:module';
import { seg } from './geometry.mjs';
const { resolve, layerPaths, variantKey } = createRequire(import.meta.url)('../snapshot/spec.cjs');

export const STORED_GAPS = {
  'stored-below-padding': 'an empty auto layout frame fixed smaller than its padding, which Figma draws at its padding\'s size whatever the order (figma-fact:fixed-size-clamped-to-padding): the library\'s stored size, not one a drawing can give',
  'stored-line-room': 'room a frame including strokes in layout keeps for a centre-stroked line, which no frame drawn through the plugin API gives (figma-fact:line-stroke-room-not-drawable): the library\'s stored layout',
  'stored-slot-link': 'a layer inside a slot linked to a component property, which Figma refuses on a slot\'s sublayer and drops on a move into one (figma-fact:slot-sublayer-refuses-links, figma-fact:slot-property-on-frame-drops-links)',
};

const close = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.01;
const AXIS = { h: { sizing: 1, pad: [0, 2] }, w: { sizing: 0, pad: [3, 1] }, height: { pad: ['top', 'bottom'] }, width: { pad: ['start', 'end'] } };

/* The stored layers by the place a geometry row names them (geometry.mjs `at`), each with its ancestors. */
function placesOf(spec) {
  const out = new Map();
  for (const v of resolve(spec).variants || []) {
    const vk = seg(variantKey(v.name) || v.name);
    out.set(vk, { node: v, up: [] });
    layerPaths(v, (node, p, up) => { out.set(`${vk}/${p.split(' > ').map(seg).join('/')}`, { node, up }); });
  }
  return out;
}
/* Every element of a contract by its id, the base's and each variant's adds. */
const elementsOf = (contract) => Object.assign({}, ...[contract.anatomy || {}, ...((contract.variants || []).map((v) => v.add || {}))]);

/* (at, row) -> the stored gap that excuses it, or null. */
export function storedGap(spec, contract) {
  if (!spec || !contract) return () => null;
  const places = placesOf(spec), els = elementsOf(contract);
  const padSum = (pad, ix) => (Array.isArray(pad) && ix.every((i) => typeof pad[i] === 'number') ? pad[ix[0]] + pad[ix[1]] : null);
  return (at, row) => {
    const dot = at.lastIndexOf('.'), where = at.slice(0, dot), field = at.slice(dot + 1);
    const p = places.get(where);
    if (p && (field === 'h' || field === 'w')) {
      const n = p.node, ax = AXIS[field], sizing = String(n.sizing || '').split('/')[ax.sizing];
      // (an empty frame laid out and fixed on the axis, below its padding: drawn at the padding)
      const sum = padSum(n.pad, ax.pad);
      if (n.layout && sizing === 'FIXED' && !(n.children || []).length && sum !== null && row.library < sum && close(row.drawn, sum)) return 'stored-below-padding';
      // (a frame including strokes, every layer of it a centre-stroked line along the other axis: drawn with no room)
      const kids = n.children || [];
      if (field === 'h' && n.strokesInLayout === true && kids.length && kids.every((c) => c.type === 'LINE' && c.h === 0 && c.strokeAlign === 'CENTER') && row.drawn === 0 && row.library > 0) return 'stored-line-room';
    }
    if (p && field === 'y' && p.node.type === 'LINE' && p.node.strokeAlign === 'CENTER') {
      const parent = p.up.at(-1);
      if (parent && parent.strokesInLayout === true && (parent.children || []).every((c) => c.type === 'LINE' && c.h === 0 && c.strokeAlign === 'CENTER') && row.drawn === 0 && row.library > 0) return 'stored-line-room';
    }
    // (a stored layer inside a slot that the library links to a property, read as not drawn: Figma hid it for good)
    if (p && row.library && row.library.kind && row.drawn === null && p.up.some((u) => u.type === 'SLOT') && linked(spec, p)) return 'stored-slot-link';
    // the contract's own rows, by element id
    const e = els[where];
    if (e && (field === 'height' || field === 'width') && e.kind === 'container' && e.layout && e.layout.padding) {
      const [a, b] = AXIS[field].pad.map((k) => e.layout.padding[k]);
      if (typeof a === 'number' && typeof b === 'number' && typeof row.library === 'number' && row.library < a + b && close(row.drawn, a + b) && !Object.values(els).some((x) => x && x.parent === where)) return 'stored-below-padding';
    }
    if (e && field === 'content' && typeof row.library === 'string' && /^\{[^{}]+\}$/.test(row.library) && typeof row.drawn === 'string' && inSlot(els, where)) return 'stored-slot-link';
    return null;
  };
}
const inSlot = (els, id) => { for (let up = (els[id] || {}).parent; up; up = (els[up] || {}).parent) if ((els[up] || {}).kind === 'slot') return true; return false; };
/* Whether the spec's links name this stored layer (its path under the variant, by layer names). */
function linked(spec, p) {
  const names = [...p.up.slice(1).map((u) => u.name), p.node.name];
  return Object.values(spec.links || {}).some((l) => (l.layers || []).some((ls) => ls.length === names.length && ls.every((s, i) => s === names[i])));
}
