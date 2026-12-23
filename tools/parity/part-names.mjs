/*
 * tools/parity/part-names.mjs — the design's own name for a layer at a pointer state, against the page's: part of the
 * design-to-code parity engine (README.md here; the method is skills/design-code-parity).
 *
 * A hover variant can rename a layer. The stored spec holds each variant's name for it, and which layers of two variants
 * are one part is derive.cjs `bridge`'s to say, from that spec alone: no contract is read. A page the toolkit wrote states
 * the name as the part's custom property under the state's pseudo-class (to-code.mjs pointerNamesOf, figmaNameProperty).
 *
 *   partNames(spec, name, rendered)   → Map(layer path → { ask, name, rest }), for a variant held in a pointer state:
 *                                     the property to ask, its name there, and its name in the variant at rest (null
 *                                     where no variant at rest draws it)
 *   nameRow(named, values)            → a row less its layer: `ok` where the page states a name, `unseen` where the design
 *                                     renames the part and the page states none, null where neither says anything
 */
import { createRequire } from 'node:module';
import { layerIndex } from './layers.mjs';
import { figmaNameProperty } from '../component-contract/to-code.mjs';
import { statedName } from '../component-contract/from-code-boxes.mjs';

const { bridge } = createRequire(import.meta.url)('../component-contract/derive.cjs');
const BRIDGES = new WeakMap();
const idsOf = (spec) => { if (!BRIDGES.has(spec)) BRIDGES.set(spec, bridge(spec).ids); return BRIDGES.get(spec); };
const axesOf = (name) => String(name).split(',').map((x) => x.trim());

/* `rendered`: variant name → how the run renders it, `pseudo` its forced state (gates.mjs). */
export function partNames(spec, name, rendered) {
  const tree = spec.variants.find((v) => v.name === name), out = new Map();
  if (!tree || !(rendered.get(name) || {}).pseudo) return out;
  // the same variant at rest: held in no state, and one axis away
  const mine = axesOf(name), rest = spec.variants.find((v) => rendered.has(v.name) && !rendered.get(v.name).pseudo
    && axesOf(v.name).length === mine.length && axesOf(v.name).filter((x) => !mine.includes(x)).length === 1);
  const ids = idsOf(spec), was = new Map();
  for (const [p, { node }] of rest ? layerIndex(rest) : []) for (const id of ids[p] || []) if (!was.has(id)) was.set(id, node.name);
  for (const [p, { node }] of layerIndex(tree)) {
    // (the root's name is its variant's axes, no layer's; a path that is two parts across variants says neither)
    if (p === '$root' || (ids[p] || []).length !== 1) continue;
    out.set(p, { ask: figmaNameProperty(ids[p][0]), name: node.name, rest: was.get(ids[p][0]) ?? null });
  }
  return out;
}

export function nameRow({ ask, name, rest }, values = {}) {
  const stated = statedName(values[ask]);
  if (stated !== null) return { prop: ask, ok: stated === name, expected: name, actual: stated, from: 'the layer\'s name in this variant' };
  return rest !== null && rest !== name ? { unseen: true, token: name, actual: 'a layer\'s name at a pointer state', detail: 'the design renames the layer there and the page states no name for it' } : null;
}
