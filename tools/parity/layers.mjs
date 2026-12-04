/*
 * tools/parity/layers.mjs — which spec node a mapping's layer path names, part
 * of the design-to-code parity engine (README.md here; the method is
 * skills/design-code-parity).
 *
 * A mapping names a layer by its EXACT path, as the store spells it
 * (tools/snapshot/spec.cjs `layerPaths`: `Content > Label`, and
 * `Aside#2` for the second of two layers at one path), or `$root` for the
 * variant or frame itself. Nothing else resolves.
 *
 * One project resolved a path by searching each segment at any depth below the
 * last, shallowest first: 1,799 of its 2,016 resolutions used a path that was
 * not the layer's own. A search like that rebinds silently when a designer
 * wraps a layer — the name now finds a different node and the run measures it
 * green. An exact path goes absent instead, and the stale-mapping gate says so.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { layerPaths, slug } = require('../snapshot/spec.cjs');
const { nameOf } = require('../snapshot/graph.cjs');

/*
 * Every exact path in `tree` → `{ node, parent, ancestors }`, with `$root` the tree itself.
 *
 * `links` (component name → its spec's `links`) adds the one path a swap moves: Figma renames a layer an
 * INSTANCE_SWAP prop swaps to the swapped-in component's name (`Content > Icon` becomes `Content > banknote`),
 * so the component's own path is also given to that layer, and to everything under it. The link is the
 * snapshot's: the prop's `mainComponent` link names the component's layer, the placed instance's prop value
 * names the component swapped in, and the one child at that place which is an instance of it is the layer.
 * Never by a name list (report 2d844883: 16 rows on two screens read a swapped icon as absent).
 */
export function layerIndex(tree, links = null) {
  const index = new Map([['$root', { node: tree, parent: undefined, ancestors: [] }]]);
  layerPaths(tree, (node, path, ancestors) => { index.set(path, { node, parent: ancestors[ancestors.length - 1], ancestors }); });
  if (!links || !links.size) return index;
  // each layer's own drawn path, before any is given another: a link's path may be one another layer was drawn at
  const drawn = [...index];
  const drawnAt = new Map();
  for (const [p, e] of drawn) if (!drawnAt.has(e.node)) drawnAt.set(e.node, p);
  const join = (...parts) => parts.filter((x) => x && x !== '$root').join(' > ');
  // pre-order, and a Map visits what is added while it is walked: a swap inside a swapped layer is resolved in turn
  for (const [path, { node }] of index) {
    const name = node.type === 'INSTANCE' && node.instanceOf ? nameOf(node.instanceOf, (x) => links.has(x)) : null;
    const comp = name && links.get(name);
    if (!comp) continue;
    // the variant placed, as the links name it (`Size=16`; a component outside a set, by its own name)
    const io = String(node.instanceOf).trim(), variant = io.startsWith(`${name} / `) ? io.slice(name.length + 3) : io;
    // every link of this placement at once, by the layer that holds its slot: path → the one child placing the
    // prop's component, or null where none or several do (the path is then left absent)
    const slots = new Map();
    for (const [prop, link] of Object.entries(comp)) {
      const value = (node.props || {})[prop];
      // a link that holds in some variants only (`variants`, and per layer `layerVariants`) is tried on those alone
      if (link.kind !== 'mainComponent' || typeof value !== 'string' || (link.variants && !link.variants.includes(variant))) continue;
      const glyph = slug(value);
      const places = (c) => c.type === 'INSTANCE' && c.instanceOf && slug(nameOf(c.instanceOf, (x) => slug(x) === glyph)) === glyph;
      for (const [i, segs] of (link.layers || []).entries()) {
        if (link.layerVariants && !(link.layerVariants[i] || []).includes(variant)) continue;
        const rel = segs.map((x) => x.replace(/\[(\d+)\]$/, '#$1'));
        const at = join(path, ...rel.slice(0, -1)) || '$root';
        const holder = index.get(at);
        if (!holder) continue;
        const hits = (holder.node.children || []).filter(places);
        if (!slots.has(at)) slots.set(at, { holder: holder.node, take: new Map() });
        slots.get(at).take.set(join(path, ...rel), hits.length === 1 ? hits[0] : null);
      }
    }
    for (const [at, { holder, take }] of slots) {
      // one child taken by two links is a match for neither
      const counts = new Map();
      for (const c of take.values()) if (c) counts.set(c, (counts.get(c) || 0) + 1);
      for (const [p, c] of take) if (c && counts.get(c) > 1) take.set(p, null);
      const taken = new Map([...take].filter(([, c]) => c).map(([p, c]) => [c, p]));
      // a child no link takes keeps its own drawn path, or the next free one of its name where a link's path is it
      // (by its own segment under this holder's path, which may itself be a link's path rather than the drawn one)
      const prefix = at === '$root' ? '' : `${at} > `;
      const home = drawnAt.get(holder), seg = (c) => drawnAt.get(c).slice(home === '$root' ? 0 : home.length + 3);
      const used = new Set(take.keys());
      const placed = new Map(taken);
      for (const c of holder.children || []) {
        if (placed.has(c) || !drawnAt.has(c)) continue;
        let p = prefix + seg(c);
        if (used.has(p)) { const base = p.replace(/#\d+$/, ''); let k = 2; while (used.has(`${base}#${k}`)) k++; p = `${base}#${k}`; }
        used.add(p);
        placed.set(c, p);
      }
      for (const p of [...index.keys()]) if (p !== at && p.startsWith(prefix) && p !== '$root') index.delete(p);
      for (const [c, p] of placed) {
        const from = drawnAt.get(c);
        for (const [q, e] of drawn) if (q === from || q.startsWith(`${from} > `)) index.set(p + q.slice(from.length), e);
        // a swapped child keeps its drawn name's path too, where nothing else holds it (`Content > banknote`)
        const own = prefix + seg(c);
        if (taken.has(c) && own !== p && !used.has(own)) for (const [q, e] of drawn) if (q === from || q.startsWith(`${from} > `)) index.set(own + q.slice(from.length), e);
      }
    }
  }
  return index;
}

/** The node at exactly `path` in `tree`, or null. */
export const layerAt = (tree, path) => (layerIndex(tree).get(path) || {}).node || null;

/** The exact path of `node` in `tree` (`$root` for the tree), or null when it is not in it. */
export function pathOf(tree, node) {
  for (const [path, entry] of layerIndex(tree)) if (entry.node === node) return path;
  return null;
}
