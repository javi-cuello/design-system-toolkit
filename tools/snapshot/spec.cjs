/*
 * The shape a component spec has on disk, and the only code that reads or
 * writes it — in the toolkit and in every project repo, which require this
 * file rather than keep a copy. There were two copies, one per repo, already
 * diverging in comments and one guard; a third for the toolkit's own store
 * would have been the drift this module exists to prevent.
 *
 * A component has many variants and they are nearly identical: a Hover variant
 * differs from its Rest sibling by a fill. Stored in full, a library of 25
 * components is tens of thousands of lines in which a one-property change reads
 * as thirty changed variants, and the diff — the thing the loop exists to make
 * legible — becomes the thing nobody can read.
 *
 * So: one full `default` variant, and every other variant as only what differs
 * from it, layer by layer. A variant whose layer TREE is a different shape (a
 * layer added, removed or reordered) cannot be a delta against the default and
 * is kept in full; later variants of that same shape delta against it, naming
 * it in `base`.
 *
 * Readers call resolve() and always see full trees. Writers call compact().
 * test-spec.cjs round-trips both, because a compressed form whose reader and
 * writer disagree corrupts the diff everyone trusts, silently.
 */

// Identity, never a difference: a variant is named by its own axes, and every
// node keeps its own name and type so a delta can be applied positionally.
const KEEP = new Set(['name', 'type']);
// A layer's node id (snapshot 0.135.0) is its own in every variant, never the base's, so in a delta it differed on every
// layer and the delta listed the whole tree. A delta variant keeps its ids apart, in `ids`: every node's, in the order
// `preorder` visits them (the variant's root first, then each child's subtree in turn), null where a node has none;
// left out where no node has one (a spec walked before 0.135.0). A variant kept in full keeps its own inline.
const preorder = (n, out = []) => { out.push(n); for (const c of n.children || []) preorder(c, out); return out; };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/*
 * Two trees have the same shape when their children line up by name and type,
 * all the way down. `root` skips the name check at the top, because the root is
 * named for its variant (`Size=lg, State=Rest`) and would never match.
 */
const sameShape = (a, b, root) =>
  (root || a.name === b.name) &&
  a.type === b.type &&
  (a.children || []).length === (b.children || []).length &&
  (a.children || []).every((c, i) => sameShape(c, b.children[i]));

/*
 * What `node` has that `base` does not, recursed. Returns null when nothing
 * differs, so an untouched branch costs nothing on disk.
 *
 * A key present in base and absent from node is recorded as `null` — "delete
 * this" — because absence is a real difference: a variant that drops the
 * default's shadow is not a variant that says nothing about shadows.
 */
function diffNode(base, node) {
  const out = {};
  let any = false;
  for (const k of new Set([...Object.keys(base), ...Object.keys(node)])) {
    if (k === 'children' || k === 'id' || KEEP.has(k)) continue;
    if (!same(base[k], node[k])) { out[k] = k in node ? node[k] : null; any = true; }
  }
  const kids = (node.children || []).map((c, i) => diffNode(base.children[i], c));
  if (kids.some(Boolean)) { out.children = kids; any = true; }
  return any ? out : null;
}

function applyNode(base, delta) {
  const out = { ...base };
  if (base.children) out.children = base.children.map((c, i) => applyNode(c, delta && delta.children ? delta.children[i] : null));
  if (!delta) return out;
  for (const [k, v] of Object.entries(delta)) {
    if (k === 'children') continue;
    if (v === null) delete out[k]; else out[k] = v;
  }
  return out;
}

/** Full variants → default + deltas. Idempotent: an already-compact spec is returned as-is. */
function compact(spec) {
  if (!spec.variants || spec.default) return spec;
  const [first, ...rest] = spec.variants;
  if (!first) return spec;
  const anchors = [first];
  const variants = rest.map((v) => {
    const base = anchors.find((a) => sameShape(a, v, true));
    if (!base) { anchors.push(v); return v; }          // a new shape stays in full
    const delta = diffNode(base, v) || {};
    const own = preorder(v).map((n) => (typeof n.id === 'string' ? n.id : null));
    const ids = own.some((x) => x !== null) ? { ids: own } : {};
    return base === first ? { name: v.name, delta, ...ids } : { name: v.name, base: base.name, delta, ...ids };
  });
  const { variants: _drop, ...head } = spec;
  return { ...head, default: first, variants };
}

/** default + deltas → full variants. Idempotent for a spec that has no default. */
function resolve(spec) {
  if (!spec.default) return spec;
  const byName = { [spec.default.name]: spec.default };
  const variants = [spec.default];
  for (const v of spec.variants) {
    if (!('delta' in v)) { byName[v.name] = v; variants.push(v); continue; }
    const base = v.base ? byName[v.base] : spec.default;
    // A delta against a base that does not precede it cannot be resolved, and
    // guessing would produce a plausible wrong tree — which is worse than a stop.
    if (!base) throw new Error(`${spec.name || 'spec'}: variant "${v.name}" deltas against "${v.base}", which precedes nothing`);
    const full = applyNode(base, v.delta);
    full.name = v.name;
    // (its own ids where it keeps them, else none: never the base's, each layer's id being its own variant's)
    const nodes = preorder(full);
    nodes.forEach((n, i) => { const id = v.ids && v.ids[i]; if (typeof id === 'string') n.id = id; else delete n.id; });
    byName[v.name] = full;
    variants.push(full);
  }
  const { default: _drop, ...head } = spec;
  return { ...head, variants };
}

/** The one slug that names a component's folder — the receiver writes by it. */
const slug = (s) => require('../shared/slug.mjs').slug(s);

/*
 * One way to name a layer, for everything that walks a Figma tree.
 *
 * A path is the chain of names from the frame down — `Shape > check` — and a
 * repeat takes `#2`, `#3`, because a Nudger draws `Icon button` twice and
 * keyed on the name alone the second silently replaced the first: one of the
 * two was measured twice and the other not at all, with nothing to say so.
 * Two projects then wrote three conventions (`#2`, `[1]` counting from zero,
 * `[2]` counting from one), one of them disagreeing with itself; this is the
 * one, and `repeatOf` reads it back.
 *
 * `visit(node, path, ancestors)` is called for every node under `tree`, never
 * for the tree itself — the root's own name is the variant (`Size=lg,
 * State=Rest`) or the frame (`1-1 - Pool`), which is not a path segment
 * anybody writes. `ancestors` starts at the tree and ends at the node's
 * parent. Returning `false` stops the walk descending into that node.
 */
function layerPaths(tree, visit) {
  const seen = new Set();
  /** @type {(node: any, prefix: string, ancestors: any[]) => void} */
  const down = (node, prefix, ancestors) => {
    let path = prefix ? `${prefix} > ${node.name}` : node.name;
    if (seen.has(path)) {
      let i = 2;
      while (seen.has(`${path}#${i}`)) i++;
      path = `${path}#${i}`;
    }
    seen.add(path);
    if (visit(node, path, ancestors) === false) return;
    for (const child of node.children || []) down(child, path, [...ancestors, node]);
  };
  for (const child of tree.children || []) down(child, '', [tree]);
}

/** One path segment: `Aside#2` is the second `Aside`, `Aside` the first. */
function repeatOf(segment) {
  const m = /^(.*?)#(\d+)$/.exec(segment);
  return m ? { name: m[1], nth: +m[2] } : { name: segment, nth: 1 };
}

/*
 * Whether a vector's paths (the walk's `paths`, Figma's vectorPaths) say nothing beyond its box of w by h: one open
 * straight segment, either way, along a box with no height (or no width), a divider's line. The box and its stroke draw
 * it, so it is no shape of its own: derive carries no paths for it where to-figma draws it as its line, and geometry
 * holds two such readings of one box the same however each is written. Only a line: a closed box path fills under its
 * fill rule (NONE draws an outline only), which the box does not say.
 */
function boxOnly(paths, w, h, tol = 0.01) {
  if (!Array.isArray(paths) || paths.length !== 1 || typeof w !== 'number' || typeof h !== 'number') return false;
  const m = /^\s*M\s*(-?[\d.]+)\s+(-?[\d.]+)\s*L\s*(-?[\d.]+)\s+(-?[\d.]+)\s*$/.exec(String(paths[0].data || ''));
  if (!m) return false;
  const [x0, y0, x1, y1] = m.slice(1).map(Number);
  const eq = (a, b) => Math.abs(a - b) <= tol;
  if (eq(h, 0) && w > tol) return eq(y0, 0) && eq(y1, 0) && eq(Math.min(x0, x1), 0) && eq(Math.max(x0, x1), w);
  if (eq(w, 0) && h > tol) return eq(x0, 0) && eq(x1, 0) && eq(Math.min(y0, y1), 0) && eq(Math.max(y0, y1), h);
  return false;
}

/*
 * One way to pair a drawing's variants with the library's, for every reader that holds one to the other (the round
 * trip's geometry, looks): by their sorted axis values, `Size=md, State=Rest` whichever order each side names its axes
 * in. A segment with no `=` is no axis: a single component's own name leads its flipped variants' (`_Badge, Dot=false`),
 * and the drawing names them after the contract's. Two matchers, one by axes and one by every segment, paired the same
 * drawing two ways (review of 2026-11-24).
 */
const variantKey = (name) => String(name).split(',').map((s) => s.trim()).filter((s) => s.includes('=')).sort().join(', ');

/** `{ pairs: [[library, drawn | null]…] in the library's order, extra: [drawn…] the library has none of }`; a single
 *  component, or a set of one, is its one variant whatever each side names it. `nameOf` reads a variant's name. */
function pairVariants(library, drawn, nameOf = (v) => v.name) {
  if (library.length === 1 && drawn.length === 1) return { pairs: [[library[0], drawn[0]]], extra: [] };
  const byKey = new Map(drawn.map((v) => [variantKey(nameOf(v)), v]));
  const met = new Set();
  const pairs = library.map((a) => { const b = byKey.get(variantKey(nameOf(a))) || null; if (b) met.add(b); return [a, b]; });
  return { pairs, extra: drawn.filter((b) => !met.has(b)) };
}

/* Whether a plugin release (`0.100.5`) is older than another, by number: the one comparator every release gate reads
   (the store's grade, the Figma leg's geometry, the REST twin). */
const versionLess = (r, v) => {
  const a = String(r).split('.').map(Number), b = String(v).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) < (b[i] || 0);
  return false;
};

/* The release of the walk that took a library's file (`file`, a key in tokens._meta.sources), else the snapshot's
   own: null where none is recorded. */
const releaseOf = (tokens, file = null) => { const m = (tokens && tokens._meta) || {}; const own = file && m.sources && m.sources[file]; return (own ? own.plugin : m.plugin) || null; };

/* The oldest release any of a store's files was walked at (a gate never reads a store as newer than it is): null where
   one file records none. */
const oldestRelease = (tokens) => {
  const m = (tokens && tokens._meta) || {}, all = [m.plugin, ...Object.values(m.sources || {}).map((x) => x && x.plugin)];
  if (all.slice(1).some((r) => !r) || (!m.sources && !m.plugin)) return null;
  return all.filter(Boolean).reduce((a, b) => (versionLess(b, a) ? b : a), all.filter(Boolean)[0] || null);
};

/* The corner smoothing Figma draws (figma-fact:smoothing-capped-by-side): a smoothed corner reaches r·(1 + s) along
   each side, cut where it would pass half the shorter side, so the smoothing drawn is min(s, (min(w,h)/2)/r − 1) and a
   corner at half the side or more (a pill) is a plain arc. Kept as stored where the radius is not one number or the
   size is not known (per-corner radii are not probed), and where the layer's size is not fixed on both axes (`sizing`,
   the walk's "H/V") or it is constrained to grow with its parent (`constraints`, "H/V" in the plugin's words as the
   walk records them, on a placed layer only, STRETCH or SCALE on an axis; a REST reader maps LEFT_RIGHT first):
   a hug, a fill or a stretch can grow the side, and the stored smoothing draws more there, so it is the one value that
   holds at every size; undefined where none is drawn. */
function smoothingEffect(s, radius, w, h, sizing, constraints) {
  if (!(s > 0)) return undefined;
  if (sizing && String(sizing) !== 'FIXED/FIXED') return s;
  if (constraints && /STRETCH|SCALE/.test(String(constraints))) return s;
  if (Array.isArray(radius) && radius.length && radius.every((x) => x === radius[0])) radius = radius[0];
  if (!(typeof radius === 'number' && radius > 0 && typeof w === 'number' && typeof h === 'number')) return s;
  const e = Math.min(s, Math.min(w, h) / 2 / radius - 1);
  return e > 0.005 ? +e.toFixed(2) : undefined;
}

/* What a walked layer's stroke draws, by Figma's mechanics (figma-fact:stroke-draws-where-painted,
   figma-fact:stroke-room-own-inside-only): a stroke draws where a visible paint and a side's weight both are (the walk
   keeps visible paints only); it takes room only as an auto layout frame's own inside stroke, included in layout,
   where it is a CSS border; a child's stroke never does. Every other stroke field is inert where it draws nothing. */
const drawsStroke = (n) => !!n && Array.isArray(n.strokes) && n.strokes.length > 0 && !(Array.isArray(n.strokeSides) && n.strokeSides.every((w) => !w));
// Figma's stroke fields (https://unpkg.com/@figma/plugin-typings@1.142.0/plugin-api.d.ts) as the snapshot's walk writes them: strokeSides the four weights, dashed a dashPattern, strokesInLayout strokesIncludedInLayout
const STROKE_FIELDS = ['strokes', 'strokeSides', 'strokeAlign', 'dashed', 'strokeCap', 'strokeJoin', 'strokesInLayout'];
/* (node, field) -> what Figma draws by for a stroke field: the value where it draws, undefined where it draws nothing
   (a field another kind of field, the node's own value). bindings.strokeWeight reads as `strokeWeight`. */
function strokeEffect(n, k) {
  if (!n) return undefined;
  const draws = drawsStroke(n);
  if (k === 'strokesInLayout') return draws && !!n.layout && n.layout !== 'NONE' && (n.strokeAlign || 'INSIDE') === 'INSIDE' ? n.strokesInLayout === true : undefined;
  if (k === 'strokeWeight') return draws ? (n.bindings || {}).strokeWeight : undefined;
  return STROKE_FIELDS.includes(k) ? (draws ? n[k] : undefined) : n[k];
}

/* Two plugin nodes' corner smoothing drawn alike, on the first's size, sizing and constraints (to-figma's patch keeps a
   library's stored smoothing where a drawing's draws the same corner). Runs inside the plugin: it is injected there by
   its source, so it reads only its arguments and smoothingEffect, which is injected beside it. */
function sameDrawnSmoothing(from, to) {
  const sz = 'layoutSizingHorizontal' in from ? from.layoutSizingHorizontal + '/' + from.layoutSizingVertical : undefined;
  const p = from.parent, placed = from.layoutPositioning === 'ABSOLUTE' || !(p && 'layoutMode' in p && p.layoutMode !== 'NONE');
  const cs = placed && from.type !== 'COMPONENT' && from.constraints ? from.constraints.horizontal + '/' + from.constraints.vertical : undefined;
  const a = smoothingEffect(from.cornerSmoothing, from.cornerRadius, from.width, from.height, sz, cs), b = smoothingEffect(to.cornerSmoothing, to.cornerRadius, from.width, from.height, sz, cs);
  return a === b || (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) < 0.01);
}

// The snapshot release that began recording a text property's default (`textDefaults`) and each slot's layers
// (`slots[p].layers`): the one place it is named, read by the store's arrival step and by derive's gaps.
const DEFAULTS_RELEASE = '0.137.0';
module.exports = { DEFAULTS_RELEASE, sameDrawnSmoothing, smoothingEffect, versionLess, drawsStroke, strokeEffect, STROKE_FIELDS, releaseOf, oldestRelease, compact, resolve, slug, sameShape, layerPaths, repeatOf, boxOnly, variantKey, pairVariants };
