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
 * `links` (component name → its spec's `links`): Figma renames a layer an INSTANCE_SWAP prop swaps to the
 * swapped-in component's name (`Content > Icon` becomes `Content > banknote`). Each placement's links are read
 * at once: a child that is the one match of a link (an instance of the component the prop's value names, at the
 * place the prop's `mainComponent` link names) is walked under its component-side name, every other child
 * (an ambiguous match included) under its own, and the sibling numbering is the one layerPaths gives, run once
 * over those names. A renamed child also answers at its Figma name where that path is free. Never by a name
 * list (report 2d844883: 16 rows on two screens read a swapped icon as absent).
 */
export function layerIndex(tree, links = null) {
  const index = new Map([['$root', { node: tree, parent: undefined, ancestors: [] }]]);
  if (!links || !links.size) {
    layerPaths(tree, (node, path, ancestors) => { index.set(path, { node, parent: ancestors[ancestors.length - 1], ancestors }); });
    return index;
  }
  const renamed = new Map();
  // child → the link path it was renamed for, from its placement (`Content > Icon#2`); and the children whose
  // rename did not land there, walked under their own name
  const wanted = new Map(), refused = new Set();
  const nameOfNode = (n) => (renamed.has(n) ? renamed.get(n) : n.name);
  // the child a path segment names, by the same numbering (`Icon#2`, or the plugin's `Icon[2]`: the second Icon)
  const childAt = (n, segment) => {
    const m = /^(.*?)(?:#(\d+)|\[(\d+)\])?$/.exec(segment);
    return (n.children || []).filter((c) => nameOfNode(c) === m[1])[(+(m[2] || m[3] || 1)) - 1] || null;
  };
  const place = (node) => {
    const name = node.type === 'INSTANCE' && node.instanceOf ? nameOf(node.instanceOf, (x) => links.has(x)) : null;
    const comp = name && links.get(name);
    if (!comp) return;
    // the variant placed, as the links name it (`Size=16`; a component outside a set, by its own name)
    const io = String(node.instanceOf).trim(), variant = io.startsWith(`${name} / `) ? io.slice(name.length + 3) : io;
    const match = new Map();  // child → its component-side name, or null where two links take it
    for (const [prop, link] of Object.entries(comp)) {
      const value = (node.props || {})[prop];
      // a link that holds in some variants only (`variants`, and per layer `layerVariants`) is tried on those alone
      if (link.kind !== 'mainComponent' || typeof value !== 'string' || (link.variants && !link.variants.includes(variant))) continue;
      const glyph = slug(value);
      const places = (c) => c.type === 'INSTANCE' && c.instanceOf && slug(nameOf(c.instanceOf, (x) => slug(x) === glyph)) === glyph;
      for (const [i, segs] of (link.layers || []).entries()) {
        if (link.layerVariants && !(link.layerVariants[i] || []).includes(variant)) continue;
        let holder = node;
        for (const seg of segs.slice(0, -1)) holder = holder && childAt(holder, seg);
        const hits = holder ? (holder.children || []).filter(places) : [];
        if (hits.length !== 1) continue;
        if (refused.has(hits[0])) continue;
        const own = segs[segs.length - 1].replace(/\[\d+\]$/, '');
        match.set(hits[0], match.has(hits[0]) && match.get(hits[0]) !== own ? null : own);
        if (match.get(hits[0]) !== null) wanted.set(hits[0], { placement: node, rel: segs.map((x) => x.replace(/\[(\d+)\]$/, (_, k) => (k === '1' ? '' : `#${k}`))) });
      }
    }
    for (const [c, own] of match) if (own !== null) renamed.set(c, own); else wanted.delete(c);
  };
  // layerPaths' own walk and numbering, over each layer's name as its placement's links give it; a rename kept only
  // where the one numbering puts the child exactly at its link's numbered path (a `[2]` is the second of its name),
  // else undone and the walk run again, the link's path left absent
  let seen;
  const walk = (node, prefix, ancestors) => {
    let path = prefix ? `${prefix} > ${nameOfNode(node)}` : nameOfNode(node);
    if (seen.has(path)) { let i = 2; while (seen.has(`${path}#${i}`)) i++; path = `${path}#${i}`; }
    seen.add(path);
    index.set(path, { node, parent: ancestors[ancestors.length - 1], ancestors });
    place(node);
    for (const child of node.children || []) walk(child, path, [...ancestors, node]);
  };
  for (;;) {
    seen = new Set();
    renamed.clear(); wanted.clear();
    for (const k of [...index.keys()]) if (k !== '$root') index.delete(k);
    place(tree);
    for (const child of tree.children || []) walk(child, '', [tree]);
    const at = new Map();
    for (const [p, e] of index) if (!at.has(e.node)) at.set(e.node, p);
    const off = [...wanted].filter(([c, { placement, rel }]) => at.get(c) !== [at.get(placement), ...rel].filter((x) => x && x !== '$root').join(' > '));
    if (!off.length) break;
    for (const [c] of off) refused.add(c);
  }
  // a renamed layer also answers at its Figma name, with what is under it, where nothing holds that path
  for (const [path, e] of [...index]) {
    if (!renamed.has(e.node) || renamed.get(e.node) === e.node.name) continue;
    const cut = path.lastIndexOf(' > '), alias = `${cut < 0 ? '' : `${path.slice(0, cut)} > `}${e.node.name}`;
    if (index.has(alias)) continue;
    for (const [q, f] of [...index]) if (q === path || q.startsWith(`${path} > `)) index.set(alias + q.slice(path.length), f);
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
