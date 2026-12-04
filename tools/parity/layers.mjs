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
  // pre-order, and a Map visits what is added while it is walked: a swap inside a swapped layer is aliased in turn
  for (const [path, { node }] of index) {
    const comp = node.type === 'INSTANCE' && node.instanceOf ? links.get(nameOf(node.instanceOf, (x) => links.has(x))) : null;
    if (!comp) continue;
    for (const [prop, link] of Object.entries(comp)) {
      const value = (node.props || {})[prop];
      if (link.kind !== 'mainComponent' || typeof value !== 'string') continue;
      for (const segs of link.layers || []) {
        const rel = segs.map((s) => s.replace(/\[(\d+)\]$/, '#$1'));
        const own = [path === '$root' ? null : path, ...rel].filter(Boolean).join(' > ');
        if (index.has(own)) continue;
        const holder = rel.length > 1 ? index.get([path === '$root' ? null : path, ...rel.slice(0, -1)].filter(Boolean).join(' > ')) : index.get(path);
        if (!holder) continue;
        const glyph = slug(value);
        const hits = (holder.node.children || []).filter((c) => c.type === 'INSTANCE' && c.instanceOf && slug(nameOf(c.instanceOf, (x) => slug(x) === glyph)) === glyph);
        if (hits.length !== 1) continue;
        const from = [...index].find(([, e]) => e.node === hits[0])[0];
        for (const [p, e] of [...index]) if (p === from || p.startsWith(`${from} > `)) index.set(own + p.slice(from.length), e);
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
