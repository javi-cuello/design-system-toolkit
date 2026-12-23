/*
 * tools/parity/adapt.mjs — Figma, translated once into expectations, part of
 * the design-to-code parity engine (README.md here; the method is
 * skills/design-code-parity/references/adapter.md).
 *
 *   adapt(tree, mapping, ctx) → Doc[]
 *   tree     a variant, or a screen frame, from the stored snapshot
 *   mapping  { root?: selector, layers: { [exact path | '$root']: selector | null } }
 *   ctx      { snapshot, tier, typeTier?, parity?, carried?, state?, children?, copy?, runtime?, library?, propLinks? }
 *            (`names`: each layer's own name at a pointer state, part-names.mjs partNames)
 *   Doc      { layer, selector, status: 'measure'|'structural'|'absent', assertions }
 *
 * This is the only code that knows a Figma term. Every expected value comes
 * out resolved for the tier (`12px`, `rgba(…)`, never a token name), so the
 * differ (diff.mjs) judges plain CSS against plain CSS. A token, style or
 * paint that cannot be resolved is an `unresolved` assertion, which the
 * differ reports as a finding: an expectation nobody can state must not read
 * as agreement. Two projects each wrote one of these and each skipped such a
 * name in silence (engine-design A12).
 *
 * Every rule is pinned by a fixture in test-adapt.mjs. The two adapters this
 * replaces disagreed on 22 points; where a rule below settles one, its comment
 * says which and why, in Figma's and CSS's own terms.
 *
 * What a project supplies comes in through `ctx.parity` (its parity block in
 * snapshot.config.json): `props` (instance props as attributes: `rename`,
 * `skip`, `swap`), `position` (where a layer sits against its nearest
 * measured ancestor), `canvas` (token prefixes that name the window a frame
 * was drawn in). Nothing here names a project.
 */
import { createRequire } from 'node:module';
import { layerIndex } from './layers.mjs';
import { parseColour, styleNamed, figmaWeight, faceWeight, radialOf, shadowOrder, blurOf, opaquePaint } from './values.mjs';
import { cssName, tokenProperty } from '../tokens/names.mjs';
import { atOpacity, isComposed, partHome } from '../tokens/from-snapshot.mjs';
import { propAttr } from '../shared/prop-attr.mjs';
import { css, KINDS } from './schema.mjs';
import { componentOfInstance, cutsWords } from '../component-contract/layers.mjs';
import { SPEC_KEYS } from './adapt-keys.mjs';
import { ASKED } from './page-only.mjs';
import { isPseudo, isFocus } from './states.mjs';
import { variantValues } from '../shared/names.js';
import { blendToCss, blendDoubt, conicOf } from '../component-contract/rules.mjs';

export { SPEC_KEYS };

const require = createRequire(import.meta.url);
const { strokeEffect, drawsStroke } = require('../snapshot/spec.cjs');
/* A stroke's width on each side as the snapshot records it, null where it records none: a width nobody stated is a finding,
   never 1px (toolkit-standard §D 15). */
const strokeWidths = (node) => [0, 1, 2, 3].map((i) => { const w = Array.isArray(node.strokeSides) ? node.strokeSides[i] : node.strokeWeight; return typeof w === 'number' ? w : null; });
const weightOf = (w) => (w === null ? { unresolved: 'a stroke whose width the snapshot does not record' } : { value: `${w}px` });
// what a side's width is asserted as: its token's value where one is bound, else the recorded one, unresolved where neither says it
const widthOf = (node, V, i) => { const name = bound(node, 'strokeWeight', i); return name ? V.length(name) : weightOf(strokeWidths(node)[i]); };
// and what it took of the box as walked: the recorded width, which the sizes beside it were read with, else its token's; null where neither says it
const takenBy = (node, V, i) => { const w = strokeWidths(node)[i], r = w === null ? widthOf(node, V, i) : null; return !r ? w : r.unresolved === undefined ? parseFloat(r.value) : null; };
/* Whether an INSIDE stroke is a CSS border (taking room) or a ring over the content: where the box holds children, as
   Figma lays them out (spec.cjs strokeEffect, figma-fact:stroke-room-own-inside-only: only an auto layout's own stroke,
   included); on a leaf the two draw alike at a border-box size, so a border, as the stroke says it unless left out. */
const borderRoom = (node) => ((node.children || []).length ? strokeEffect(node, 'strokesInLayout') === true : node.strokesInLayout !== false);
const { nameOf } = require("../snapshot/graph.cjs");
const { readToken } = require('../snapshot/tokens.cjs');
const { slug } = require('../snapshot/spec.cjs');

const SIDES = ['top', 'right', 'bottom', 'left'];
/* A size the snapshot stored, written to four places as a line height is: a library swapped in Figma stores float noise
   (a 4:3 preview 324.0000305 high), which no browser draws and no design meant. */
const px4 = (v) => (Number.isFinite(v) ? `${+v.toFixed(4)}px` : `${v}px`);
/* No extent on an axis at the store's precision: a divider stored 0.0001 high is a line. */
const flat = (v) => Math.abs(v) < 0.001;
/** The side a line's one border is on (a VECTOR with no extent on one axis: its leading edge), -1 for any other layer. */
const lineSide = (node) => (node.type !== 'VECTOR' ? -1 : flat(node.h) ? 0 : flat(node.w) ? 3 : -1);
// The custom property a token becomes, named by the token build (tools/tokens/names.mjs), for a builder's hint: by the
// collection the layer records (snapshot 0.96.0) where the build writes the name per collection (`prefixed`,
// names.mjs prefixedIn); one it records none for is said so, never given the bare name the build does not write.
const cssVar = (name, node = {}, prefixed = null, slugs = null) => {
  const r = tokenProperty(name, (node.collections || {})[name], prefixed, slugs);
  return r.missing ? `${name} (written per collection, and the stored spec says ${r.missing}: take the snapshot again)` : `var(${r.css})`;
};

/** A token name where the design bound one (per side, for a list), else undefined. */
const bound = (node, key, i) => {
  const b = node.bindings && node.bindings[key];
  if (Array.isArray(b)) return b[i];
  return typeof i === 'number' ? undefined : b;
};

/*
 * How far a hugged size may be from the browser's, in pixels: one per text
 * box laid end to end along that axis. Figma sizes a text box that hugs its
 * words to a whole pixel — every one of the 10,620 hugged text widths and
 * heights in two projects' snapshots is an integer, where fill widths and
 * paths are not — and a browser lays the same words out to a 64th of a pixel,
 * so each such box is up to a pixel off ("Label" is 37 in the file, 36.28 in
 * Chrome). Those pixels add up only where the boxes are in series: along a
 * row's width or a column's height. Across the axis a frame is as big as its
 * biggest child, so it carries that child's count, not the sum; a size the
 * design fixes carries none; and a frame that wraps is counted in series both
 * ways, its upper bound. An instance whose insides the snapshot did not record
 * counts as one box when a text prop gives it words, else none. Counting every text run below a frame on both axes let a
 * page's height pass 52 waivers' worth of real differences.
 */
/*
 * The library spec an instance places, read by the published key the snapshot
 * records beside the name (`instanceOfKey`: the set's key where there is one,
 * as a spec stores its own `key`). The name answers only where no key can: the
 * instance records none, or the spec of that name stores none. A key no spec
 * stores is a component this repo does not build, never matched by its name:
 * a frame's `p / After=h2` is the library's `Block/p`, and another `p` may
 * share the name (report 19788f79). One index per library, so the run says
 * what each set holds: `byName` every component the name answered, the
 * instance recording no key; `unkeyed` every one it answered because the
 * stored spec records none; `elsewhere` every name a spec has under another key than the instance's
 * (so left unresolved), `ambiguous` every key two specs store, which answers
 * neither; `missing` every name no spec has; `typed` every prop read by its
 * own name's ending, for want of a stored type.
 */
const INDEXES = new WeakMap();
export function libraryIndex(library) {
  if (!library) return null;
  if (INDEXES.has(library)) return INDEXES.get(library);
  const byKey = new Map(), ambiguous = new Set();
  for (const [name, spec] of library) {
    if (!spec || !spec.key) continue;
    if (byKey.has(spec.key)) ambiguous.add(spec.key); else byKey.set(spec.key, name);
  }
  const index = {
    byName: new Set(),
    unkeyed: new Set(),
    elsewhere: new Set(),
    missing: new Set(),
    typed: new Set(),
    ambiguous,
    /** → { name, spec, by: 'key' | 'name' }, or null where the library stores no spec the instance places */
    of(n) {
      if (!n || !(n.instanceOf || n.instanceOfKey)) return null;
      const k = n.instanceOfKey;
      if (k && ambiguous.has(k)) return null;
      if (k && byKey.has(k)) return { name: byKey.get(k), spec: library.get(byKey.get(k)), by: 'key' };
      const name = nameOf(n.instanceOf, (x) => library.has(x));
      const spec = library.get(name);
      if (spec && k && spec.key) index.elsewhere.add(name);
      if (!spec) index.missing.add(name);
      if (!spec || (k && spec.key)) return null;
      (k ? index.unkeyed : index.byName).add(name);
      return { name, spec, by: 'name' };
    },
    /** whether the library stores a spec this instance names but cannot be said to place: its key is another's, or two
        specs' — its props then have no type to read, and are left unasserted (never typed by their own names) */
    refused(n) {
      const k = n && n.instanceOfKey;
      if (!k || byKey.has(k) && !ambiguous.has(k)) return false;
      if (ambiguous.has(k)) return true;
      const name = nameOf(n.instanceOf, (x) => library.has(x)), spec = library.get(name);
      // (recorded here too: a refused instance's props are never read, so `of` may never be asked about it)
      if (spec && spec.key) index.elsewhere.add(name);
      return !!(spec && spec.key);
    },
  };
  INDEXES.set(library, index);
  return index;
}
/*
 * What the documents of a run could not state, in the one shape (toolkit-standard §D 15). A gap is an assertion with
 * nothing to compare, at its layer, or an instance whose library spec cannot be told, at its component; assisted is a
 * spec found by name and a prop typed by its own name's ending.
 */
export function unstated(docs, library) {
  const ix = libraryIndex(library), gaps = [], assisted = {};
  for (const d of docs) for (const a of d.assertions) if (a.kind === 'unresolved') gaps.push({ at: d.layer, kind: a.prop, why: `${a.from} does not resolve` });
  for (const d of docs) if ((d.tokens || []).some((t) => t.reactions)) gaps.push({ at: d.layer, kind: 'reactions', why: 'a prototype\'s reactions, which no CSS states' });
  if (!ix) return { gaps, assisted };
  for (const at of ix.elsewhere) gaps.push({ at, kind: 'library', why: 'the stored spec of the name has another key' });
  for (const at of ix.ambiguous) gaps.push({ at, kind: 'library', why: 'two stored specs carry the key' });
  for (const at of ix.missing) gaps.push({ at, kind: 'library', why: 'the library stores no spec of the name' });
  const named = [...ix.byName, ...ix.unkeyed];
  if (named.length) assisted['library-by-name'] = [...new Set(named)];
  if (ix.typed.size) assisted['prop-by-name'] = [...ix.typed];
  return { gaps, assisted };
}
/*
 * The variant of its spec an instance places, and what said so (`by`):
 *   stated   its recorded name is `<component> / <variant>`, so the one
 *            variant whose name ends it after " / "; or its own props give the
 *            value of each axis one variant has
 *   drawing  a component outside a set is its own drawing, stored under the
 *            component's name beside any the walk took with a boolean off
 *   default  it states neither, so it is what Figma places unasked: the set's
 *            default, where the walk records it (`defaultVariant`)
 * Null where none is so, and where it states a variant the spec does not hold:
 * never the first variant in place of a named one.
 */
export function placedVariant(n, found) {
  if (!found || !found.spec) return null;
  const { spec } = found, vs = spec.variants || [];
  const io = String(n.instanceOf || '');
  const by = (how, hits) => (hits.length === 1 ? { variant: hits[0], by: how } : null);
  const named = found.by === 'name' ? io.slice(found.name.length + 3) : '';
  const stated = by('stated', vs.filter((x) => (found.by === 'name' ? x.name === named : io.endsWith(` / ${x.name}`))));
  if (stated) return stated;
  const axes = Object.keys(spec.props || {}).filter((k) => Array.isArray(spec.props[k]));
  if (!spec.set && !spec.defaultVariant && !axes.length) {
    return by('drawing', vs.length === 1 ? vs : vs.filter((x) => x.name === spec.name || x.name === spec.figmaName));
  }
  if (named || io.includes(' / ')) return null;
  const said = axes.filter((k) => n.props && k in n.props);
  // (a variant drawn once more with a boolean the other way, `<variant>, <boolean>=False`, is no second variant)
  const again = (x) => Object.keys(spec.props).some((p) => spec.props[p] === 'BOOLEAN' && ['True', 'False'].some((b) => x.name.endsWith(`, ${p}=${b}`) && vs.some((y) => x.name === `${y.name}, ${p}=${b}`)));
  if (said.length) return by('stated', vs.filter((x) => { const at = variantValues(x.name); return !again(x) && said.every((k) => at[k] === String(n.props[k])); }));
  return by('default', vs.filter((x) => x.name === spec.defaultVariant));
}
export const variantOf = (n, found) => (placedVariant(n, found) || {}).variant || null;
/*
 * A property's type, read from the library component the instance places
 * (its spec's `props`: TEXT, BOOLEAN, INSTANCE_SWAP or a variant's values),
 * set for the run by adapt() from ctx.library. The name is the fallback, for
 * an instance of a component the project does not store: " text" and " swap"
 * were how a library said it until one renamed every property to house
 * standards (13 Oct: `Label text` became `Label`, `Icon swap (20)` became
 * `Icon (20)`), and a hugging button lost its text slack to the guess.
 */
let PROP_TYPES = null;
/** `library`: component name → its spec. Exported for the gates. */
export function propTypeIn(library, n, key) {
  const ix = libraryIndex(library);
  if (ix && ix.refused(n)) return null;
  const found = ix && (n.instanceOf || n.instanceOfKey) ? ix.of(n) : null;
  const props = found && found.spec.props;
  if (props && key in props) return props[key];
  const type = / text( \(\d+\))?$/i.test(key) ? 'TEXT' : / swap( \(\d+\))?$/i.test(key) ? 'INSTANCE_SWAP' : null;
  if (type && ix) ix.typed.add(`${componentOfInstance(String(n.instanceOf || '')) || n.name}.${key}`);
  return type;
}
const propType = (n, key) => propTypeIn(PROP_TYPES, n, key);
const inFlow = (n) => (n.children || []).filter((c) => c.hidden !== true && c.absolute !== true);
const sizingOn = (n, axis) => String(n.sizing || '/').split('/')[axis === 'w' ? 0 : 1];
function textBoxes(n, axis) {
  if (n.type === 'TEXT') return 1;
  // an instance whose insides were not recorded sets words only if a text
  // prop says so: an icon or a bare checkbox has none, and a hugging one took
  // a pixel of slack per glyph (review 2026-10-02 round 3, S7)
  if (n.type === 'INSTANCE' && !(n.children || []).length) return Object.keys(n.props || {}).some((k) => propType(n, k) === 'TEXT') ? 1 : 0;
  // a text box counts even where the design fixed it: a fixed text box is a
  // snapped one frozen (textAutoResize NONE), and the browser still sets the
  // words in its own line boxes
  const each = inFlow(n).map((c) => (c.type === 'TEXT' ? 1 : sizingOn(c, axis) === 'FIXED' ? 0 : textBoxes(c, axis)));
  const series = n.wrap === true || n.layout === (axis === 'w' ? 'HORIZONTAL' : 'VERTICAL');
  return series ? each.reduce((a, b) => a + b, 0) : Math.max(0, ...each);
}
/* The slack on one axis of a layer's size: none where the design fixes it;
   its own text boxes where it hugs; where it fills, its parent's slack plus,
   along the parent's run, what its siblings hug. `chain` is its ancestors,
   outermost first.

   Capped at SLACK_CAP. A pixel a box is an upper bound, and the boxes in a
   long run do not all round the same way. Measured uncapped across both
   projects on 2026-10-02: 302 rows the slack excused by a pixel or more, 260
   of them by under 3; the bound itself reached 25 and 33. Of the rows past
   3, two the rule genuinely explains (four tags, 3.36; six tab labels, 5.08)
   and the rest are defects it was absorbing — a dialog 4.00 short where its
   frame's text area is, a phone page 22.94 short. A difference past the cap
   is a waiver with its own `within` and owner, or a finding. A row the slack
   excuses by a pixel or more is reported as waived, never as a match
   (diff.mjs), so the slack is read, not trusted. A bound on the engine's
   own allowance, measured across the projects, not a value a project
   answers: it stays in code, and a project that needs more takes a waiver. */
export const SLACK_CAP = 3;

/* A layer whose name starts with "#" holds data: the sample the frame shows
   is one day's, and the page shows whatever the data is (the convention the
   Google Sheets Sync plugin reads, so designers know it). What follows from
   it is judged as data rather than design, and reported, never dropped:
   the size of a box that hugs data on that axis, and the place of a layer
   the data pushes along its parent's run. On the reference project ~250
   waivers said "content-driven" one frame at a time (2026-11-09). */
export const isData = (n) => /^#/.test(String(n.name || ''));
const holdsData = (n) => isData(n) || inFlow(n).some(holdsData);
export const DATA = 'follows the data a # layer holds';
// the size on one axis follows data: the box hugs on it and holds data, or
// sits inside a # layer, whose insides are the data's own (a brief's sections)
export const dataSized = (n, axis, ancestors = []) => sizingOn(n, axis) === 'HUG' && (holdsData(n) || ancestors.some(isData));
/* the place on one axis follows data: in the run of some layer between it
   and its nearest mapped ancestor, a layer before it is sized by data along
   that run, or the run is not packed from the start and a layer in it, the
   node itself included, is sized by data along it. `between` is the node,
   then each unmapped ancestor, innermost first, each with its parent and the
   parent's own ancestors, so a layer inside a # layer counts as data. */
export function dataPlaced(between, axis) {
  const run = axis === 'x' ? 'HORIZONTAL' : 'VERTICAL';
  const dim = axis === 'x' ? 'w' : 'h';
  return between.some(([n, p, above = []]) => {
    if (!p || n.absolute === true) return false;
    const along = p.layout === run || (p.wrap === true);
    if (!along) return false;
    const sized = (c) => dataSized(c, dim, above);
    const kids = inFlow(p);
    const before = kids.slice(0, Math.max(0, kids.indexOf(n)));
    if (before.some(sized)) return true;
    const primary = String(p.align || '/').split('/')[0];
    const packed = !primary || primary === 'MIN';
    return !packed && kids.some(sized);
  });
}
export function sizeSlack(n, axis, chain) {
  const s = sizingOn(n, axis);
  if (s === 'FIXED') return 0;
  if (s !== 'FILL' || !chain.length) return Math.min(SLACK_CAP, textBoxes(n, axis));
  const p = chain[chain.length - 1];
  const along = p.wrap === true || p.layout === (axis === 'w' ? 'HORIZONTAL' : 'VERTICAL');
  const siblings = along ? inFlow(p).filter((c) => c !== n && sizingOn(c, axis) !== 'FIXED').reduce((t, c) => t + textBoxes(c, axis), 0) : 0;
  return Math.min(SLACK_CAP, sizeSlack(p, axis, chain.slice(0, -1)) + siblings);
}

/* What is said of a style no one entry answers: the name alone where none holds it, else how many do. */
const twice = (held, kind) => (held > 1 ? `, a name ${held} ${kind} styles hold` : '');

/* A Figma line height as a multiplier of the size, or `{ px }`. The style
   carries a ratio; a layer states its own as `150%` or `24px`. */
const lineHeightOf = (raw, fallback) => {
  if (typeof raw === 'number') return raw;
  // (the font's own, which the walk writes `auto`: CSS's `normal`, never the style's ratio)
  if (/^auto$/i.test(String(raw || ''))) return 'normal';
  const pct = /^([\d.]+)%$/.exec(String(raw || ''));
  if (pct) return Number(pct[1]) / 100;
  // (the walk writes a layer's pixel line height as a bare number, `round(value)` with no unit: code.js; report 23878a2d,
  // a Mobile layer's 26 read as nothing and the Desktop style's ratio taken in its place)
  const px = /^((?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(?:px)?$/.exec(String(raw || ''));
  if (px) return { px: Number(px[1]) };
  return fallback;
};

/*
 * Token values for one tier: `{ value }` or `{ unresolved: name }`. A colour
 * may be written literally (`#121212`, `rgb(255 255 255 / 0)`), which is a
 * value, not a name (A13: a literal is still drawn, so it is still judged).
 */
function resolver(snapshot, tier, typeTier, modes = null, collections = null) {
  // (a layer's own modes, recorded by the walk on it or an ancestor, win for the collection each names; the window's
  // tier for every other: a Mobile section's spacing resolves at Mobile on any screen, report ba6b626b)
  // (`collections`: the one a layer's token is bound in, where the walk recorded that several hold its name)
  // (`from`: a style's binding names its variable's collection itself, which the layer's record does not speak for)
  const token = (name, mode = tier, from = collections && Object.hasOwn(collections, name) ? collections[name] : undefined) => readToken(snapshot, name, modes ? { ...modes, default: mode } : mode, from);
  const colour = (name, from) => {
    const literal = parseColour(name);
    if (literal) return { value: css(literal) };
    const { value: v, unread } = token(name, tier, from);
    const c = typeof v === 'string' ? parseColour(v) : null;
    // (a colour at an opacity, each part its value or the variable it names, read as any other token's is)
    if (!unread && isComposed(v)) {
      const part = (x) => { if (!x || typeof x !== 'object') return { value: x }; const { home, why } = partHome(snapshot, x); return why ? { unread: why } : token(x.variable, tier, home); };
      const [ink, at] = [part(v.color), part(v.opacity)], lost = ink.unread || at.unread, made = lost ? { gap: lost } : atOpacity(ink.value, at.value);
      return made.gap ? { unresolved: `${name}, a colour composed of a colour and an opacity: ${made.gap}` } : { value: css([...[made.r, made.g, made.b].map((x) => Math.round(x * 255)), +made.a.toFixed(3)]) };
    }
    return c ? { value: css(c) } : { unresolved: unread || String(name) };
  };
  const length = (name, from) => {
    const { value: v, unread } = token(name, tier, from);
    return typeof v === 'number' ? { value: `${v}px` } : { unresolved: unread || String(name) };
  };
  /* A number bound to a layer's opacity is a percentage: Figma reads it so,
     whatever the library (in both projects' snapshots, 198 layers bind
     State/Disabled/opacity = 50 and record their own opacity as 0.5). A
     0-1 token bound there draws a near-transparent layer in Figma too, so
     0.005 is what the design says, not a misreading. CSS states a ratio. */
  const ratio = (name) => {
    const { value: v, unread } = token(name);
    return typeof v === 'number' ? { value: String(+(v / 100).toFixed(4)) } : { unresolved: unread || String(name) };
  };
  // a style's or an effect's binding read by `as`, in the collection partHome finds its variable in; one stored by its
  // name alone is read as a layer's is, only where every collection holding the name agrees (readToken)
  const bound = (b, as) => { const { home, why } = b.collection === undefined ? {} : partHome(snapshot, b); return why ? { unresolved: why } : as(b.name, home); };
  return { token, colour, length, bound, ratio, typeTier, at: (m, from) => resolver(snapshot, tier, typeTier, Object.keys(m).length ? { ...(modes || {}), ...m } : modes, from) };
}

/** The resolver at one layer: the modes it sits in (its ancestors' and its own, the nearest winning), its tokens' collections. */
const valuesAt = (values, node, ancestors) => (values && values.at
  ? values.at(Object.assign({}, ...ancestors.map((a) => (a && a.modes) || {}), node.modes || {}), node.collections) : values);

/** Which mapped layers draw an effect, or a stroke, in ANY of these variants. */
export function carriers(variants, paths) {
  const effect = new Set(), stroke = new Set();
  for (const v of variants) {
    const index = layerIndex(v);
    for (const p of paths) {
      const n = (index.get(p) || {}).node;
      if (!n) continue;
      if (n.effect) effect.add(p);
      if (n.strokes && n.strokes.length) stroke.add(p);
    }
  }
  return { effect, stroke };
}

/*
 * One node → its assertions. `at` is `{ node, parent, ancestors, layer }`
 * from layers.mjs; `ctx` as adapt's, with `values` (resolver) and `mapped`
 * (path → selector) and `index` filled in.
 */
export function assertionsFor(at, ctx) {
  const { node, parent, ancestors = [], layer = '$root' } = at;
  const V = valuesAt(ctx.values, node, ancestors);
  const out = [];
  const widthAt = (i) => widthOf(node, V, i), taken = SIDES.map((_, i) => takenBy(node, V, i));
  const add = (kind, prop, expected, from, extra) => {
    if (expected === undefined || expected === null) return;
    out.push({ kind, prop, expected, ...(from === undefined ? null : { from }), ...extra });
  };
  // A resolved `{ value }` becomes an assertion; `{ unresolved }` a finding.
  const put = (kind, prop, r, from, extra) => {
    if (r.unresolved !== undefined) out.push({ kind: 'unresolved', prop, expected: null, from: r.unresolved });
    else add(kind, prop, r.value, from, extra);
  };
  const hint = (prop, name, literal) => ({ hint: `${prop}: ${name ? cssVar(name, node, ctx.prefixed, ctx.slugs) : literal}` });
  const runtime = (ctx.runtime || []).includes(layer);

  // ---- auto layout ----------------------------------------------------------
  // In-flow children only: an absolutely positioned layer — a focus ring — is
  // out of the flow, so it neither makes a direction observable nor spaces.
  const kids = (node.children || []).filter((c) => c.hidden !== true && c.absolute !== true);
  const [hSizing, vSizing] = String(node.sizing || '/').split('/');
  const vertical = node.layout === 'VERTICAL';
  const auto = node.layout === 'HORIZONTAL' || vertical;

  // Padding: four properties, each preferring its bound token.
  if (Array.isArray(node.pad)) {
    node.pad.forEach((literal, i) => {
      const name = bound(node, 'pad', i);
      put('length', `padding-${SIDES[i]}`, name ? V.length(name) : { value: `${literal}px` }, name || literal, hint(`padding-${SIDES[i]}`, name, `${literal}px`));
    });
  }

  /*
   * An alignment is a choice about free space, so where there is none there
   * is no choice to observe (A6): what the frame is, less its padding, less
   * what its children and gaps take.
   */
  /* An INSIDE stroke that takes room is inside the box too, as a border is
     in CSS: 186 hugging frames in two snapshots have exactly 1px of "free"
     space and a 1px stroke, and asserting an alignment there judged a choice
     nobody can see (item 13 of the 2026-10-02 review). */
  const stroked = Array.isArray(node.strokes) && node.strokes.length && node.strokeAlign === 'INSIDE' && borderRoom(node)
    ? taken : [0, 0, 0, 0];
  // (a width not recorded takes room nobody can size: with none taken there may be free space, and with it none)
  const unsized = (axis) => (known(axis) ? (axis === 'v' ? [0, 2] : [1, 3])
    .filter((i) => stroked[i] === null).map(widthAt)[0] : undefined);
  const align = (prop, value, axis) => (unsized(axis) ? put('alignment', prop, unsized(axis)) : add('alignment', prop, value, node.align, { axis }));
  const pad = (Array.isArray(node.pad) ? node.pad : [0, 0, 0, 0]).map((p, i) => p + (stroked[i] || 0));
  const extent = (c, axis) => (axis === 'v' ? c.h : c.w);
  const inner = (axis) => (axis === 'v' ? node.h - pad[0] - pad[2] : node.w - pad[3] - pad[1]);
  const known = (axis) => node.w !== undefined && node.h !== undefined && kids.every((c) => extent(c, axis) !== undefined);
  const primaryAxis = vertical ? 'v' : 'h', counterAxis = vertical ? 'h' : 'v';
  const gapN = typeof node.gap === 'number' ? node.gap : 0;
  // a SPACE_BETWEEN frame's itemSpacing is a leftover, not space it takes
  const spacing = String(node.align || '').startsWith('SPACE_BETWEEN') ? 0 : gapN;
  const freeOnPrimary = known(primaryAxis)
    ? inner(primaryAxis) - kids.reduce((t, c) => t + extent(c, primaryAxis), 0) - spacing * (kids.length - 1) > 0.5
    : (vertical ? vSizing : hSizing) !== 'HUG';
  const freeOnCounter = known(counterAxis)
    ? kids.some((c) => inner(counterAxis) - extent(c, counterAxis) > 0.5)
    : (vertical ? hSizing : vSizing) !== 'HUG' || new Set(kids.map((c) => extent(c, counterAxis))).size > 1;
  const PRIMARY = { MIN: 'flex-start', CENTER: 'center', MAX: 'flex-end', SPACE_BETWEEN: 'space-between', SPACE_EVENLY: 'space-evenly', SPACE_AROUND: 'space-around' };
  const COUNTER = { MIN: 'flex-start', CENTER: 'center', MAX: 'flex-end', BASELINE: 'baseline' };
  // One child sits in the same place either way round; none, more so.
  if (auto && kids.length > 1) add('text', '-stacking', vertical ? 'column' : 'row', node.layout);
  const [primary, counter] = String(node.align || '/').split('/');
  // SPACE_BETWEEN with one child puts it at the start, in Figma as in CSS
  const run = primary === 'SPACE_BETWEEN' && kids.length < 2 ? 'MIN' : primary;
  // (evenly and around leave the same room at both ends, which the boxes read as centred: the computed value tells them apart)
  if (/^SPACE_(EVENLY|AROUND)$/.test(run) && kids.length && freeOnPrimary) put('text', 'justify-content', unsized(primaryAxis) || { value: PRIMARY[run] }, node.align);
  else if (PRIMARY[run] && kids.length && freeOnPrimary) align('justify-content', PRIMARY[run], primaryAxis);
  if (COUNTER[counter] && kids.length && freeOnCounter) align('align-items', COUNTER[counter], counterAxis);
  /* Wrapping is a choice about children that do not fit on one line, so it
     is observable only where they do not: where the in-flow children and
     their gaps run past the frame's inner extent. Where they fit, `wrap` and
     `nowrap` draw the same line (design-code-parity gate 14), as an alignment with no free space
     does. Geometry the snapshot does not record leaves it asserted. */
  const overruns = known(primaryAxis)
    ? kids.reduce((t, c) => t + extent(c, primaryAxis), 0) + spacing * (kids.length - 1) - inner(primaryAxis) > 0.5
    : true;
  // (children that fit only if that stroke takes nothing may form a second line or not)
  const mayOverrun = !overruns && unsized(primaryAxis);
  if (node.wrap !== undefined && auto && kids.length > 1 && (overruns || mayOverrun)) put('text', 'flex-wrap', mayOverrun || { value: node.wrap ? 'wrap' : 'nowrap' }, node.wrap);

  /*
   * Gap (A5). Figma's itemSpacing is the primary axis's spacing: between the
   * columns of a row, between the rows of a column. It is observable only
   * between two in-flow children, and a SPACE_BETWEEN frame distributes
   * rather than gaps: the spacing it still records is a leftover. A gap of 0
   * is a gap: the probe reads an unset one as 0px. A grid spaces its tracks
   * with gaps of its own, which the snapshot does not record: its itemSpacing
   * is a leftover too (one grid records 0 and draws 16).
   */
  const distributes = String(node.align || '').startsWith('SPACE_BETWEEN');
  if (auto && !distributes && typeof node.gap === 'number' && kids.length > 1) {
    const name = bound(node, 'gap');
    const prop = vertical ? 'row-gap' : 'column-gap';
    const space = name ? V.length(name) : { value: `${node.gap}px` };
    // (below 0 no CSS gap says it, css-align-3 §8.1: each child after the first pulls back by it, asserted on the child)
    if (!(parseFloat(space.value) < 0)) put('length', prop, space, name || node.gap, hint('gap', name, `${node.gap}px`));
  }
  if (parent && /^(HORIZONTAL|VERTICAL)$/.test(parent.layout) && typeof parent.gap === 'number' && !String(parent.align || '').startsWith('SPACE_BETWEEN') && inFlow(parent).indexOf(node) > 0) {
    const name = bound(parent, 'gap');
    // (the gap is the parent's: its token resolves in the parent's modes; none set, in the run's)
    const at0 = (ctx.values.at && ctx.values.at(Object.assign({}, ...ancestors.map((a) => (a && a.modes) || {})))) || ctx.values;
    const pull = name ? at0.length(name) : { value: `${parent.gap}px` };
    const side = parent.layout === 'VERTICAL' ? 'margin-top' : 'margin-left';
    if (parseFloat(pull.value) < 0) put('length', side, pull, name || parent.gap, { hint: `${side}: ${pull.value}, a gap below 0 between the children` });
  }
  /* And between the lines a wrapping frame breaks into, where Figma sets that
     apart from itemSpacing (`crossGap`, the plugin's record of
     counterAxisSpacing since 0.49.0; absent, the lines are spaced as the items).
     Only where a second line forms: children that fit on one line have no
     space between lines, and the gap a page sets there draws nothing (review
     2026-10-02 round 3, S8). */
  // (lines spread apart: the free space alone stands between them, as Figma respects crossGap only where they are not)
  const spread = auto && node.wrap === true && node.counterAxisAlignContent === 'SPACE_BETWEEN';
  if (spread && kids.length > 1 && overruns) put('text', 'align-content', { value: 'space-between' }, 'counterAxisAlignContent', { hint: 'align-content: space-between' });
  if (!spread && auto && node.wrap === true && typeof node.crossGap === 'number' && kids.length > 1 && overruns) {
    const name = bound(node, 'crossGap');
    put('length', vertical ? 'column-gap' : 'row-gap', name ? V.length(name) : { value: `${node.crossGap}px` }, name || node.crossGap, hint(vertical ? 'column-gap' : 'row-gap', name, `${node.crossGap}px`));
  }

  /*
   * A grid: its tracks as drawn (a computed track list is in px, css-grid-1 §7.2.6, so a FIXED track is its size, a FLEX
   * one its share of the FLEX tracks, a HUG one its content's, counted only), its two gaps, and each layer's lines in it
   * (Figma's 0-based anchors, CSS's lines from 1, §8.3) and place in its cell. A list not recorded whole is said.
   */
  const grid = node.layout === 'GRID' && node.grid;
  if (grid) {
    for (const [axis, field] of [['column', 'gridColumnGap'], ['row', 'gridRowGap']]) {
      const sizes = `${axis}Sizes`, count = grid[`${axis}s`], prop = `grid-template-${axis}s`, gap = `${axis}Gap`, between = `${axis}-gap`, xs = grid[sizes];
      const whole = Array.isArray(xs) && xs.length > 0 && xs.length === count && xs.every((t) => t && (t.type === 'HUG' || (/^(FIXED|FLEX)$/.test(t.type) && typeof t.value === 'number')));
      put('tracks', prop, whole ? { value: xs } : { unresolved: `a grid whose ${sizes} the snapshot does not record whole` }, sizes);
      if (typeof grid[gap] !== 'number' || !(count > 1)) continue;
      const name = bound(node, field), v = name ? V.length(name) : { value: `${grid[gap]}px` };
      put('length', between, parseFloat(v.value) < 0 ? { unresolved: `a grid ${gap} below 0, which no CSS gap says` } : v, name || grid[gap], hint(between, name, `${grid[gap]}px`));
    }
    if (grid.gridItemsPositioning === 'ROW_AUTO_FLOW') add('text', 'grid-auto-flow', 'row', 'gridItemsPositioning');
    if (grid.gridAutoTracks === 'ROWS') put('text', 'grid-auto-rows', { unresolved: 'a grid that adds rows by itself, whose size the snapshot does not record' });
  }
  if (node.cell && parent && parent.layout === 'GRID') {
    const c = node.cell;
    for (const [line, at0, span] of [['grid-row', c.row, c.rowSpan], ['grid-column', c.column, c.columnSpan]]) {
      put('gridLine', `${line}-start`, typeof at0 === 'number' && typeof span === 'number' ? { value: { start: at0 + 1, span } } : { unresolved: `a cell whose ${line} the snapshot does not record whole` }, 'cell', { hint: `${line}: ${at0 + 1} / span ${span}` });
    }
    for (const [prop, side, size] of [['justify-self', c.alignX, hSizing], ['align-self', c.alignY, vSizing]]) {
      const v = size === 'FILL' ? 'stretch' : { MIN: 'start', CENTER: 'center', MAX: 'end' }[side];
      if (v) add('selfAlign', prop, v, size === 'FILL' ? 'FILL' : side);
    }
  }

  /*
   * A clip, only where something is clipped: a child that leaves the frame,
   * or a rounded frame a child paints into the corner of (a square coloured
   * header at the top of a rounded column). Figma turns clipping on for
   * nearly every frame; asserting it everywhere put 554 differences on a
   * library that renders correctly.
   */
  const overflows = kids.some((c) =>
    (c.x !== undefined && c.w !== undefined && node.w !== undefined && (c.x < 0 || c.x + c.w > node.w)) ||
    (c.y !== undefined && c.h !== undefined && node.h !== undefined && (c.y < 0 || c.y + c.h > node.h)));
  const paintsIntoCorner = (c) => {
    if (!Array.isArray(c.fills) || c.fills.length === 0) return false;
    if (typeof c.radius === 'number' && c.radius >= node.radius) return false;
    if (c.w === undefined || c.h === undefined || node.w === undefined || node.h === undefined) return false;
    const x = c.x ?? 0, y = c.y ?? 0;
    return x <= 0 || y <= 0 || x + c.w >= node.w || y + c.h >= node.h;
  };
  const rounded = typeof node.radius === 'number' && node.radius > 0 && kids.some(paintsIntoCorner);
  // a frame that scrolls says the axes; its clipping is that scrolling's
  const SCROLLS = { HORIZONTAL: 'x', VERTICAL: 'y', BOTH: 'x y' };
  if (SCROLLS[node.overflowDirection]) add('scrolls', '-scrolls', SCROLLS[node.overflowDirection], 'overflowDirection');
  else if (node.clips === true && (overflows || rounded)) add('overflow', 'overflow', 'hidden', node.clips);

  // ---- size (A7) --------------------------------------------------------------
  /*
   * Every axis. FIXED is exact; HUG and FILL are within the pixel each
   * whole-pixel text box in series along that axis may add (sizeSlack). Declining
   * hug axes is how a 44-high button measured 68, in green. A VECTOR's box is
   * its path geometry, not a CSS box, so it is asserted on what holds it. A
   * rotated layer answers with the box the eye sees (`visual`). A layer the
   * mapping puts on the same element as a mapped ancestor (a label that is
   * the button's own text) has that ancestor's box: one element, one width.
   */
  if (node.type !== 'VECTOR' && !at.sharesBox) {
    const box = node.visual || node;
    /* A text box that fills its row and sets its words from the left draws
       them where a box hugging them would: a text layer paints no box of its
       own, so its filled width shows only through an alignment (asserted as
       text-align) or a sibling placed after it (asserted on that sibling).
       It is the one width with nothing to observe. */
    const unseen = node.type === 'TEXT' && hSizing === 'FILL' && (!node.textAlign || node.textAlign === 'LEFT' || node.textAlign === 'JUSTIFIED');
    const data = (axis) => (dataSized(node, axis, ancestors) ? { data: DATA } : null);
    if (!unseen) add(hSizing === 'FIXED' ? 'length' : 'hugLength', 'width', px4(box.w), node.sizing, hSizing === 'FIXED' ? undefined : { within: sizeSlack(node, 'w', ancestors), ...data('w') });
    add(vSizing === 'FIXED' ? 'length' : 'hugLength', 'height', px4(box.h), node.sizing, vSizing === 'FIXED' ? undefined : { within: sizeSlack(node, 'h', ancestors), ...data('h') });
  }
  // min/max are CSS properties of their own (A7: never `width == minWidth`).
  // A token that names the canvas a frame was drawn in (`parity.canvas`) is
  // the window the run sets, not a value the page carries.
  const canvas = (ctx.parity && ctx.parity.canvas) || [];
  for (const [key, prop] of [['minWidth', 'min-width'], ['minHeight', 'min-height'], ['maxWidth', 'max-width'], ['maxHeight', 'max-height']]) {
    if (typeof node[key] !== 'number') continue;
    const name = bound(node, key);
    if (name && canvas.some((c) => name.startsWith(c))) continue;
    put('length', prop, name ? V.length(name) : { value: px4(node[key]) }, name || node[key], hint(prop, name, px4(node[key])));
  }

  const held = node.targetAspectRatio;
  if (held) put('aspect', 'aspect-ratio', held.x > 0 && held.y > 0 ? { value: `${px4(held.x).replace(/px$/, '')} / ${px4(held.y).replace(/px$/, '')}` } : { unresolved: 'an aspect ratio with a side not recorded' }, 'targetAspectRatio');

  // ---- radius (A9) --------------------------------------------------------------
  // Both sides are scaled down as CSS scales overlapping corners (Backgrounds
  // 3 §5.5), against the box the browser drew: 999px on a 44-high pill is 22.
  if (node.radius === 'mixed') out.push({ kind: 'unresolved', prop: 'border-radius', expected: null, from: 'a mixed corner radius, whose corners the snapshot does not record' });
  else if (node.radius !== undefined) {
    const name = bound(node, 'radius');
    const literal = Array.isArray(node.radius) ? node.radius.map((r) => `${r}px`).join(' ') : `${node.radius}px`;
    put('radius', 'border-radius', name ? V.length(name) : { value: literal }, name || node.radius, hint('border-radius', name, literal));
  }

  if (node.opacity !== undefined && node.opacity < 1) {
    const name = bound(node, 'opacity');
    put('ratio', 'opacity', name ? V.ratio(name) : { value: String(node.opacity) }, name || node.opacity, hint('opacity', name, node.opacity));
  }

  // ---- fills (A13, A14, A15) ----------------------------------------------------
  /*
   * Figma lists paints bottom up. The bottom one is what CSS calls the
   * background (or a text's colour, or a path's `fill` — a path has no
   * background, A14); an image above it is content. Any other stack is not
   * one colour CSS can be asked about, so it is said rather than guessed.
   * A colour style the snapshot does not hold is a broken reference.
   */
  const paintProp = node.type === 'TEXT' ? 'color' : node.type === 'VECTOR' ? 'fill' : 'background-color';
  /*
   * A linear gradient (A16). The colour at a point of the layer is the first
   * row of the paint's transform applied to the point in the layer's unit
   * square, so on a w×h box the gradient runs along (a/w, b/h): the CSS angle
   * and where each stop falls on CSS's corner-to-corner line follow from the
   * transform and the box the browser drew (schema.mjs `gradient`). The angle
   * of the handles alone fixes that only when it is axis-aligned: two 135°
   * gradients in one Figma file render at CSS 135° and 110.9° on their boxes.
   * A diagonal recorded without its transform is said, not guessed.
   */
  const gradient = (g, from, kind = 'gradient', prop = 'background-image') => {
    const stops = g.stops.map((st) => ({ r: V.colour(st.color), position: +(st.position * 100).toFixed(2) }));
    const missing = stops.find((s) => s.r.unresolved !== undefined);
    if (missing) return put(kind, prop, missing.r, from);
    const resolved = stops.map((s) => ({ colour: s.r.value, position: s.position }));
    // an angular one, the conic the writer of the code gives it (rules.mjs conicOf); its sweep is over the layer's unit
    // square (figma-fact:angular-gradient-sweep) and a conic's rays are geometric, so only a square box draws both alike
    if (g.type === 'GRADIENT_ANGULAR') {
      const say = (why) => out.push({ kind: 'unresolved', prop, expected: null, from: `an angular gradient ${why}` });
      if (!(node.w > 0) || node.w !== node.h) return say('on a box that is not square, where a conic\'s rays fall elsewhere');
      const hex = (v) => { const c = parseColour(v); return c && c[3] === 1 ? `#${c.slice(0, 3).map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')}` : v; };
      const c = conicOf({ ...g, stops: g.stops.map((st, i) => ({ ...st, color: hex(stops[i].r.value) })) }, node.w, node.h, 0);
      return c.value ? add(kind, prop, c.value, from) : say(c.why || c.lack);
    }
    // a radial one, its ellipse in percentages of the box (values.mjs radialOf); turned off the axes, no CSS radial draws it
    if (g.type === 'GRADIENT_RADIAL') { const r = radialOf(g.transform); return r ? add(kind, prop, { radial: r, stops: resolved }, from) : out.push({ kind: 'unresolved', prop, expected: null, from: 'a radial gradient turned off the box\'s axes, or recorded without its transform: no CSS radial draws a turned ellipse' }); }
    if (Array.isArray(g.transform)) return add(kind, prop, { transform: g.transform, stops: resolved }, from);
    if (g.angle % 90 !== 0) return out.push({ kind: 'unresolved', prop, expected: null, from: `a ${g.angle}° gradient recorded without its transform, which alone fixes a diagonal's direction on this box: snapshot again with design-system-snapshot 0.48.0` });
    add(kind, prop, { angle: g.angle, stops: resolved }, from);
  };
  // a plain paint kept as an object for what its colour cannot say (its blend): the colour, as the string form
  const plain = (p) => (p && typeof p === 'object' && p.type === 'SOLID' ? p.color : p);
  /* An image, by how it fills its box. A crop's transform takes the box's unit square to the image's, so the image is
     1/a of the box and lies c/a of a box before its edge; as a background percentage (css-backgrounds-3
     §background-position) that place is c/(1 - a), and where the image is the box's own size any place is the same. */
  const image = (p) => {
    const mode = typeof p === 'string' ? p.slice('IMAGE:'.length) : p.scaleMode, m = p.imageTransform;
    const no = (prop, from) => out.push({ kind: 'unresolved', prop, expected: null, from });
    if (mode === 'FILL' || mode === 'FIT') add('imageFit', '-image-fit', { fit: mode === 'FILL' ? 'cover' : 'contain' }, `an image set to ${mode}`);
    else if (mode === 'TILE') add('imageFit', '-image-fit', { repeat: 'repeat' }, `an image set to TILE${p.scalingFactor === undefined ? '' : `, at ${p.scalingFactor} of its own size, which is not recorded: the tile's size is unread`}`);
    else if (mode === 'CROP' && !Array.isArray(m)) no('-image-fit', 'a cropped image recorded without its transform: snapshot again');
    else if (mode === 'CROP' && (Math.abs(m[0][1]) > 1e-4 || Math.abs(m[1][0]) > 1e-4)) no('-image-fit', 'a cropped image turned in its box, which no background-size and background-position place');
    else if (mode === 'CROP') {
      const axes = [[m[0][0], m[0][2]], [m[1][1], m[1][2]]];
      add('imageFit', '-image-fit', { size: axes.map(([a]) => +(100 / a).toFixed(3)), position: axes.map(([a, c]) => (Math.abs(1 - a) < 1e-4 ? null : +((100 * c) / (1 - a)).toFixed(3))) }, 'a cropped image\'s transform');
    }
    if (p.filters) no('filter', `an image's own adjustments (${Object.entries(p.filters).map(([k, v]) => `${k} ${v}`).join(', ')}), whose arithmetic Figma does not publish`);
  };
  if (!runtime) {
    const whole = (node.fills || []).length === 1 ? node.fills[0] : null;
    if (whole && !node.fillStyle && (typeof whole === 'string' ? whole.startsWith('IMAGE:') : whole.type === 'IMAGE')) image(whole);
    if (whole && !node.fillStyle && whole.blendMode) out.push({ kind: 'unresolved', prop: 'background-blend-mode', expected: null, from: `a fill blended ${whole.blendMode} with what is behind the layer, which no background does (compositing-1 §background-blend-mode)` });
    // an instance that clears its component's fill, or its stroke, draws none
    if (Array.isArray(node.fills) && !node.fills.length && node.type === 'INSTANCE') add('colour', 'background-color', 'rgba(0, 0, 0, 0)', 'the instance clears its component\'s fill');
    if (Array.isArray(node.strokes) && !node.strokes.length && node.type === 'INSTANCE') add('text', '-stroke', 'none', 'the instance clears its component\'s stroke');
    const { style, held } = node.fillStyle ? styleNamed(ctx.snapshot.paintStyles, node.fillStyle) : {};
    const pictured = (p) => (typeof p === 'string' ? p.startsWith('IMAGE') : !!p && p.type === 'IMAGE');
    const paints = (node.fills || []).filter((p) => !pictured(p)).map(plain);
    if (node.fillStyle && !style) out.push({ kind: 'unresolved', prop: paintProp, expected: null, from: `colour style ${node.fillStyle}${twice(held, 'colour')}` });
    else if (style && style.paints && style.paints.length === 1 && /^GRADIENT_(LINEAR|RADIAL|ANGULAR)$/.test(style.paints[0].type)) gradient(style.paints[0], node.fillStyle);
    else if (paints.length > 1 || (paints.length === 1 && pictured(node.fills[0]))) {
      out.push({ kind: 'unresolved', prop: paintProp, expected: null, from: `a stack of paints CSS has no one property for: ${JSON.stringify(node.fills)}` });
    } else if (paints.length === 1) {
      const p = paints[0];
      if (p && typeof p === 'object' && /^GRADIENT_(LINEAR|RADIAL|ANGULAR)$/.test(p.type)) gradient(p, 'gradient fill');
      else if (typeof p === 'string') put('colour', paintProp, V.colour(p), p, hint(paintProp, parseColour(p) ? null : p, p));
      else out.push({ kind: 'unresolved', prop: paintProp, expected: null, from: `a ${p && p.type} paint` });
    }
  }

  // ---- strokes (A1, A2, A3, A4) ---------------------------------------------------
  /*
   * `strokeSides` are per-side WEIGHTS (the plugin writes strokeTopWeight
   * and the rest), so a side's width is its bound token or its weight (A1).
   * Which CSS channel draws it follows Figma's own semantics:
   *   INSIDE, in layout     the stroke takes room from the box: a border, per
   *                         side, width and colour (A2, A3)
   *   INSIDE, not in layout drawn over the content, taking no room: a ring
   *                         (an outline offset inward, or an inset spread
   *                         shadow) when all four sides are one width, an
   *                         offset inset layer per side for an edge (A2)
   *   OUTSIDE               takes no room and paints outside the box: a ring
   *                         (outline or spread shadow) when all four sides
   *                         are one width, else an offset shadow per side;
   *                         a side flush with a clipping ancestor's edge is
   *                         cut off and not drawn at all (A4)
   *   CENTER                straddles the edge: a ring offset by half its
   *                         width (A4)
   * A line (a VECTOR with no extent on one axis) has no inside or outside: a
   * border on its leading edge. Any other VECTOR is a path: `stroke`.
   */
  const shadowLayers = [];
  let shadowUnresolved = null;
  let strokes = !runtime && Array.isArray(node.strokes) && node.strokes.length ? node.strokes : null, stacked = null;
  // several strokes, the first at the bottom: an opaque plain one on top is all that shows; any other stack is said
  if (strokes) {
    const top = strokes[strokes.length - 1], c = typeof plain(top) === 'string' ? V.colour(plain(top)) : {}, seen = c.value && parseColour(c.value);
    if (strokes.length > 1 && !(seen && seen[3] === 1 && !top.blendMode)) stacked = `a stack of strokes CSS has no one property for: ${JSON.stringify(strokes)}`;
    else if (top.blendMode) out.push({ kind: 'unresolved', prop: 'background-blend-mode', expected: null, from: `a stroke blended ${top.blendMode}, which no border does` });
    strokes = [plain(top)];
  }
  // a gradient stroke, as the contract's css.mjs paints one: a border painted by border-image where the stroke takes room
  // (INSIDE, in the layout), all round at one width with square corners; any other no CSS channel paints, said
  const gradedStroke = strokes && strokes[0] && typeof strokes[0] === 'object' && /^GRADIENT_/.test(strokes[0].type || '');
  if (gradedStroke) {
    const unsaid = taken.indexOf(null), said = taken.filter((x) => x !== null);
    const square = !node.radius || (Array.isArray(node.radius) ? node.radius.every((r) => !r) : false);
    const paints = node.strokeAlign === 'INSIDE' && borderRoom(node) && said.every((x) => x > 0 && x === said[0]) && square && !(node.dashed && node.dashed.length);
    if (paints && unsaid >= 0) put('text', 'border-image-source', widthAt(unsaid));
    else if (paints) {
      SIDES.forEach((side, i) => put('strokeWidth', `border-${side}-width`, widthAt(i), bound(node, 'strokeWeight', i) || strokeWidths(node)[i]));
      if (/^GRADIENT_(LINEAR|RADIAL)$/.test(strokes[0].type)) gradient(strokes[0], 'gradient stroke', 'borderGradient', 'border-image-source');
      else out.push({ kind: 'unresolved', prop: 'border-image-source', expected: null, from: `a ${strokes[0].type.toLowerCase().replace(/_/g, ' ')} stroke, which no CSS gradient draws as Figma does` });
    } else out.push({ kind: 'unresolved', prop: 'border-image-source', expected: null, from: 'a gradient stroke off the layout, on some sides or round corners: border-image is the one CSS channel that paints a gradient edge, and it takes room and draws no rounded corner' });
  }
  else if (strokes) {
    const colour = stacked ? { unresolved: stacked } : V.colour(strokes[0]);
    const weights = strokeWidths(node);
    const isLine = lineSide(node) >= 0;
    const align = isLine ? 'INSIDE' : node.strokeAlign;
    if (node.type === 'VECTOR' && !isLine) {
      put('colour', 'stroke', colour, strokes[0]);
      put('strokeWidth', 'stroke-width', widthAt(0), bound(node, 'strokeWeight', 0) || weights[0]);
      // what the walk leaves out is Figma's default or an older walk's silence, so only what it says is asked
      const { strokeCap: cap, strokeJoin: join, strokeMiterLimit: limit } = node;
      if (cap) put('text', 'stroke-linecap', /^(ROUND|SQUARE)$/.test(cap) ? { value: cap.toLowerCase() } : { unresolved: `a stroke ending ${cap}, which stroke-linecap has no word for` }, 'strokeCap');
      if (join) put('text', 'stroke-linejoin', /^(ROUND|BEVEL)$/.test(join) ? { value: join.toLowerCase() } : { unresolved: `a stroke joined ${join}, which no one stroke-linejoin says` }, 'strokeJoin');
      if (limit !== undefined && !join) put('text', 'stroke-miterlimit', { value: String(limit) }, 'strokeMiterLimit');
    } else {
      // a border has no caps, and its corners are the box's own: seen on a line's or a dash's ends, and on a square corner
      // the stroke turns outside the box (a right angle's miter is cut under a limit of √2, SVG 2 §13.5.5)
      const corners = [node.radius || 0].flat(), cut = node.strokeJoin || (node.strokeMiterLimit < Math.SQRT2 ? `MITER up to ${node.strokeMiterLimit}` : null);
      if (node.strokeCap && (isLine || (node.dashed && node.dashed.length))) out.push({ kind: 'unresolved', prop: 'stroke-linecap', expected: null, from: `a stroke ending ${node.strokeCap}, which no border does` });
      if (cut && !isLine && align !== 'INSIDE' && corners.some((r) => !r)) out.push({ kind: 'unresolved', prop: 'stroke-linejoin', expected: null, from: `a box's stroke joined ${cut}, which no border, outline or shadow does` });
      // (a token's width in the mode asked, which may draw a side the walk's own mode did not; one not recorded is a stroke
      // all the same, its width said unresolved)
      let on = weights.map((w, i) => { const r = widthAt(i); return r.value === undefined ? w === null || w > 0 : parseFloat(r.value) > 0; });
      if (isLine) on = SIDES.map((_, i) => i === lineSide(node));
      if (align === 'OUTSIDE' && ancestors.length) {
        // cut off at a clipping ancestor's edge, whichever generation it is
        let x = node.x || 0, y = node.y || 0;
        for (let k = ancestors.length - 1; k >= 0; k--) {
          const a = ancestors[k];
          if (a.clips === true && typeof a.w === 'number' && typeof a.h === 'number') {
            const flush = [y <= 0.5, x + node.w >= a.w - 0.5, y + node.h >= a.h - 0.5, x <= 0.5];
            on = on.map((drawn, i) => {
              if (drawn && flush[i]) { add('strokeWidth', `border-${SIDES[i]}-width`, '0px', 'an OUTSIDE stroke past the edge of a frame that clips is not drawn'); return false; }
              return drawn;
            });
          }
          x += a.x || 0; y += a.y || 0;
        }
      }
      const widths = on.map((d, i) => (d ? widthAt(i) : { value: '0px' }));
      const bad = [colour, ...widths].find((r) => r.unresolved !== undefined);
      const w = widths.map((r) => r.value);
      const ring = on.every(Boolean) && w.every((x) => x === w[0]);
      if (bad && (align !== 'INSIDE' || !borderRoom(node))) shadowUnresolved = bad;
      else if (align === 'INSIDE' && borderRoom(node)) {
        on.forEach((drawn, i) => {
          if (!drawn) { add('strokeWidth', `border-${SIDES[i]}-width`, '0px', 'no stroke on this side'); return; }
          put('strokeWidth', `border-${SIDES[i]}-width`, widths[i], bound(node, 'strokeWeight', i) || weights[i]);
          put('colour', `border-${SIDES[i]}-color`, colour, strokes[0]);
        });
      } else if (align === 'INSIDE') {
        /* A ring drawn over the content: Figma paints a frame's stroke above
           its children, so an outline offset inward by its width is the same
           ring as an inset spread shadow (which paints under an image child)
           and the ring is asserted as drawn, either way (`-inner-ring-*`,
           read apart from a focus ring outside the same element). Where an effect
           style shares box-shadow, the ring stays one of its layers. */
        if (ring && !(node.effect && !runtime)) {
          put('innerRingWidth', '-inner-ring-width', widths[0], bound(node, 'strokeWeight', 0) || weights[0]);
          put('colour', '-inner-ring-color', colour, strokes[0]);
        } else if (ring) shadowLayers.push(`inset 0px 0px 0px ${w[0]} ${colour.value}`);
        else {
          const into = [[0, 1], [-1, 0], [0, -1], [1, 0]];   // top, right, bottom, left
          on.forEach((drawn, i) => { if (drawn) { const n = parseFloat(w[i]); shadowLayers.push(`inset ${into[i][0] * n}px ${into[i][1] * n}px 0px 0px ${colour.value}`); } });
        }
      } else if (align === 'OUTSIDE' && ring && node.effect && !runtime) {
        /* Beside an effect style the ring is one of box-shadow's layers, as an
           INSIDE ring is: asserting an outline here held the code to one
           spelling of two that paint the same (item 40 of the 2026-10-02
           review). A CENTER ring straddles the edge, which a spread alone
           cannot draw, so it stays an outline. */
        shadowLayers.push(`0px 0px 0px ${w[0]} ${colour.value}`);
      } else if ((align === 'OUTSIDE' || align === 'CENTER') && ring) {
        put('ringWidth', '-ring-width', widths[0], bound(node, 'strokeWeight', 0) || weights[0]);
        add('length', '-ring-offset', align === 'CENTER' ? `${-parseFloat(w[0]) / 2}px` : '0px', `an ${align} stroke`);
        put('colour', '-ring-color', colour, strokes[0]);
      } else if (align === 'OUTSIDE') {
        const away = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        on.forEach((drawn, i) => { if (drawn) { const n = parseFloat(w[i]); shadowLayers.push(`${away[i][0] * n}px ${away[i][1] * n}px 0px 0px ${colour.value}`); } });
      } else if (on.some(Boolean)) {
        out.push({ kind: 'unresolved', prop: 'box-shadow', expected: null, from: `a ${align} stroke on some sides only, which no CSS property draws` });
      }
    }
  }

  // ---- effects (A19) ------------------------------------------------------------------
  /*
   * An effect style → box-shadow, the exact list in CSS paint order: CSS
   * paints its first shadow on top, Figma lists the bottom layer first. A
   * bound colour resolves in the tier being measured; the snapshot keeps an
   * effect style's colours in the default mode only. Blur layers are not
   * box-shadow: a layer's is filter: blur(), a background's backdrop-filter:
   * blur(), at half Figma's radius (CSS states a standard deviation). A shadow
   * is drawn by what draws the layer: a text's glyphs (text-shadow), a path's
   * outline (filter: drop-shadow(), its blur a standard deviation too), else
   * its box. An effect with no style ('literal') is stated from the
   * layers the snapshot records beside it (0.94.0's effectLayers, one
   * shape with a style's); an older snapshot recorded only its kinds, so
   * it cannot be stated. The order is turned by values.mjs shadowOrder.
   */
  const effect = node.effect && !runtime ? node.effect : null;
  if (effect) {
    const { style, held } = effect === 'literal' ? { style: Array.isArray(node.effectLayers) && node.effectLayers.length ? { layers: node.effectLayers } : null } : styleNamed(ctx.snapshot.effects, effect);
    if (!style) shadowUnresolved = shadowUnresolved || { unresolved: effect === 'literal' ? 'an unbound effect, whose values this older snapshot does not record' : `effect style ${effect}${twice(held, 'effect')}` };
    else {
      const said = (prop, from) => out.push({ kind: 'unresolved', prop, expected: null, from: `${from} in effect style ${effect}` });
      // a shadow's number: its variable's where it is bound (`bound`, by the layer's own field names, code.js effectLayer), else its own
      const num = (l, key) => (l.bound && l.bound[key] ? V.bound(l.bound[key], V.length) : { value: `${l[key]}px` });
      const half = (l) => {
        const r = l.bound && l.bound.blur ? V.bound(l.bound.blur, V.length) : typeof l.blur === 'number' ? { value: `${l.blur}px` } : { unresolved: `a ${l.type} whose radius the snapshot does not record` };
        return r.unresolved !== undefined ? r : { value: `${blurOf(parseFloat(r.value))}px` };
      };
      const filters = [];
      let filterSaid = false;
      const shade = node.type === 'TEXT' ? 'text-shadow' : node.type === 'VECTOR' ? 'filter' : 'box-shadow', drawn = [];
      for (const l of shadowOrder(style.layers.filter((x) => /SHADOW/.test(x.type)))) {
        const c = l.bound && l.bound.color ? V.bound(l.bound.color, V.colour) : V.colour(l.color);
        const [x, y, blur, spread] = ['x', 'y', 'blur', 'spread'].map((k) => num(l, k));
        const lost = l.blendMode && l.blendMode !== 'NORMAL' ? { unresolved: `a shadow blended ${l.blendMode}, which no ${shade} does` } : [x, y, blur, spread].find((r) => r.unresolved !== undefined);
        if (shade === 'box-shadow') {
          if (lost) { shadowUnresolved = shadowUnresolved || lost; continue; }
          if (c.unresolved !== undefined) { shadowUnresolved = shadowUnresolved || c; continue; }
          shadowLayers.push(`${l.type === 'INNER_SHADOW' ? 'inset ' : ''}${x.value} ${y.value} ${blur.value} ${spread.value} ${c.value}`);
          // (css-backgrounds-3 #shadow-shape: an outer box-shadow is clipped inside the border box; a text-shadow is not)
          if (l.type === 'DROP_SHADOW' && l.showShadowBehindNode === true && !(node.fills || []).some(opaquePaint)) out.push({ kind: 'unresolved', prop: '-shadow-behind', expected: null, from: `a drop shadow shown behind a see-through fill, where a box-shadow is clipped, in effect style ${effect}` });
          continue;
        }
        const no = c.unresolved !== undefined ? c.unresolved : lost ? lost.unresolved : l.type === 'INNER_SHADOW' ? `an inner shadow, which no ${shade} draws` : parseFloat(spread.value) ? `a shadow's spread, which no ${shade} takes` : null;
        if (no) { said(shade, no); filterSaid = filterSaid || shade === 'filter'; continue; }
        if (shade === 'text-shadow') drawn.push(`${x.value} ${y.value} ${blur.value} ${c.value}`);
        else filters.push(`drop-shadow(${x.value} ${y.value} ${blurOf(parseFloat(blur.value))}px ${c.value})`);
      }
      if (drawn.length) add('shadow', 'text-shadow', drawn.join(', '), effect);
      for (const [type, prop] of [['LAYER_BLUR', 'filter'], ['BACKGROUND_BLUR', 'backdrop-filter']]) {
        const of = style.layers.filter((l) => l.type === type);
        if (!of.length) continue;
        const r = of.length > 1 ? { unresolved: `${of.length} ${type} layers, where one blur() draws one` } : of[0].blurType ? { unresolved: `a ${String(of[0].blurType).toLowerCase()} ${type}, which no blur() draws` } : half(of[0]);
        if (r.unresolved !== undefined) { said(prop, r.unresolved); filterSaid = filterSaid || prop === 'filter'; }
        else if (prop === 'filter') filters.push(`blur(${r.value})`);
        else add('filter', prop, `blur(${r.value})`, effect);
      }
      // (a filter with a part said is not asserted without it: the whole list is one value)
      if (filters.length && !filterSaid) add('filter', 'filter', filters.join(' '), effect);
      for (const l of style.layers.filter((x) => !/SHADOW|^(LAYER|BACKGROUND)_BLUR$/.test(x.type))) said('filter', `a ${l.type}, which no rule translates`);
    }
  }
  // One property, one assertion: a stroke drawn as shadow and an effect
  // style share box-shadow, strokes first (they sit on the box's edge).
  if (shadowUnresolved) put('shadow', 'box-shadow', shadowUnresolved);
  else if (shadowLayers.length) add('shadow', 'box-shadow', shadowLayers.join(', '), effect || 'a stroke drawn as a shadow');

  /*
   * An absence (A20). A layer a sibling variant draws an effect or a stroke
   * on, drawn here with neither, owes an explicit none: a modal's header lost
   * its hairline in the library and the code kept drawing one, green,
   * because nothing asserts what a spec no longer carries. A variant held in
   * a pseudo-state is excused: its focus ring may land on the element as a
   * shadow or a ring, which the ring's own assertions judge.
   */
  const carried = ctx.carried || {};
  if (!runtime && !ctx.state && !effect && !strokes && carried.effect && carried.effect.has(layer)) add(node.type === 'VECTOR' ? 'text' : 'shadow', node.type === 'TEXT' ? 'text-shadow' : node.type === 'VECTOR' ? 'filter' : 'box-shadow', 'none', 'a sibling variant draws an effect here');
  if (!runtime && !ctx.state && !strokes && carried.stroke && carried.stroke.has(layer)) add('text', '-stroke', 'none', 'a sibling variant draws a stroke here');

  // ---- text -----------------------------------------------------------------------------
  /*
   * The text style: family, size, weight, line height, letter spacing, each
   * resolved through the variable the style binds where it binds one — in
   * the type tier's mode, for a type scale that changes with the window —
   * else the style's own value. A layer may state its own line height.
   */
  // Its variable font's axes, each held to what the page sets it to; one Figma states no value of is said. A styled text's
  // weight axis that is its style's weight adds nothing; another stands for it (figma-fact:axes-beside-the-style-name).
  const axes = Object.fromEntries(Object.entries(node.variationSettings || {}).filter(([, v]) => typeof v === 'number'));
  const putAxes = () => {
    if (Object.keys(axes).length) add('axes', 'font-variation-settings', axes, 'the layer\'s font axes');
    for (const [k, v] of Object.entries(node.variationSettings || {})) if (v === null) out.push({ kind: 'unresolved', prop: 'font-variation-settings', expected: null, from: `the font axis ${k}, which Figma states no value of` });
  };
  // A layer of several styles ('mixed') or none ('literal') has no one style
  // the snapshot records: said, not skipped.
  if (node.textStyle === 'mixed' || node.textStyle === 'literal') out.push({ kind: 'unresolved', prop: 'font-family', expected: null, from: `a ${node.textStyle} text style, ${Array.isArray(node.styledTextSegments) ? `of ${node.styledTextSegments.length} runs, each drawn by an element of its own that no mapping names` : 'which the snapshot records no values for'}` });
  else if (node.textStyle) {
    const { style, held } = styleNamed(ctx.snapshot.textStyles, node.textStyle);
    if (!style) out.push({ kind: 'unresolved', prop: 'font-family', expected: null, from: `text style ${node.textStyle}${twice(held, 'text')}` });
    else {
      const via = (key, fallback) => {
        const b = style.bound && style.bound[key];
        if (!b) return { value: fallback };
        return V.bound(b, (name, from) => { const { value: v, unread } = V.token(name, V.typeTier, from); return v === undefined ? { unresolved: unread || name } : { value: v }; });
      };
      const family = via('fontFamily', style.family);
      const size = via('fontSize', style.size);
      // (a face bound by its name says the weight and the slant: Figma's fontStyle, "Semi Bold Italic")
      const byName = style.bound && style.bound.fontStyle ? via('fontStyle') : null, face = byName && byName.unresolved === undefined ? faceWeight(byName.value) : null;
      const weightRaw = !byName ? via('fontWeight', style.weight) : !face ? byName : face.weight ? { value: face.weight } : { unresolved: `the face ${byName.value}, whose name says no weight` };
      const weight = weightRaw.unresolved !== undefined ? weightRaw
        : typeof weightRaw.value === 'number' ? { value: String(weightRaw.value) }
          : figmaWeight(weightRaw.value) ? { value: String(figmaWeight(weightRaw.value)) } : { unresolved: `font weight ${weightRaw.value}` };
      const sty = { hint: 'the text style, not a value: set font to the token this layer names' };
      put('family', 'font-family', family, node.textStyle);
      put('fontSize', 'font-size', size.unresolved !== undefined ? size : { value: `${size.value}px` }, node.textStyle, sty);
      if (axes.wght !== undefined && String(axes.wght) === weight.value) delete axes.wght;
      if (axes.wght === undefined) put('text', 'font-weight', weight, node.textStyle, sty);
      if (face) add('text', 'font-style', face.slant ? 'italic' : 'normal', node.textStyle, sty);
      if (size.unresolved === undefined) {
        // Chrome reports a resolved line height in px, and `normal` when the
        // font decides it, which is not a number the design ever stated.
        const lh = lineHeightOf(node.lineHeight, style.lineHeight);
        if (typeof lh === 'number') add('length', 'line-height', `${+(size.value * lh).toFixed(4)}px`, node.lineHeight || style.name, sty);
        else if (lh === 'normal') add('text', 'line-height', 'normal', node.lineHeight, sty);
        else if (lh && lh.px) add('length', 'line-height', `${lh.px}px`, node.lineHeight, sty);
      }
      /* A layer's own letter spacing, else the style's; 0 is the browser's
         `normal`, not `0px`, so it says nothing. The plugin records a style's
         as a ratio of its font size (em), and a layer's as px or `<n>%` of
         its size, so both are multiplied out by the resolved size: -2% on a
         48px heading is -0.96px, which Chrome computes, not -0.02px (item 9
         of the 2026-10-02 review). */
      if (size.unresolved === undefined) {
        const raw = node.letterSpacing;
        const pct = raw !== undefined && /%$/.test(String(raw));
        const own = raw === undefined ? undefined : pct ? (parseFloat(raw) / 100) * size.value : +String(raw).replace(/px$/, '');
        const ls = own !== undefined ? own : (style.letterSpacing || 0) * size.value;
        if (ls) add('length', 'letter-spacing', `${+ls.toFixed(4)}px`, own !== undefined ? 'the layer' : node.textStyle);
      }
    }
  }
  putAxes();
  // Text hugging its own width has no room to align in (A17): Figma records
  // LEFT on every such run.
  const TEXT_ALIGN = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'justify' };
  if (TEXT_ALIGN[node.textAlign] && hSizing !== 'HUG') add('textAlign', 'text-align', TEXT_ALIGN[node.textAlign], node.textAlign, { hint: `text-align: ${TEXT_ALIGN[node.textAlign]}` });
  // In a box taller than its words, where they sit is a choice.
  if (node.textAlignVertical && vSizing === 'FIXED') add('alignment', 'align-items', { CENTER: 'center', BOTTOM: 'flex-end' }[node.textAlignVertical] || 'flex-start', node.textAlignVertical, { axis: 'v' });
  // A line limit and an ellipsis are what a design says when a box must hold
  // its words; the browser says it with line-clamp or text-overflow.
  if (node.maxLines) add('text', '-max-lines', String(node.maxLines), 'maxLines');
  if (cutsWords(node)) add('text', '-truncate', 'ellipsis', 'truncate');
  // Text the box cuts is a defect, unless the design cuts it on purpose (A22).
  if (node.type === 'TEXT' && !cutsWords(node) && !node.maxLines) add('text', '-clipped', 'no', 'text fits its box');
  // small caps are a variant of the face, not a transform: `text-transform:
  // small-caps` is not CSS, and the browser drops it
  const CAPS = { SMALL_CAPS: 'small-caps', SMALL_CAPS_FORCED: 'all-small-caps' };
  if (CAPS[node.textCase]) add('text', 'font-variant-caps', CAPS[node.textCase], node.textCase, { hint: `font-variant-caps: ${CAPS[node.textCase]}` });
  else if (node.textCase) {
    const v = { UPPER: 'uppercase', LOWER: 'lowercase', TITLE: 'capitalize' }[node.textCase] || node.textCase.toLowerCase();
    // (Figma's title case lowers the letters after the first; capitalize leaves them as typed, css-text-3 §2.1)
    if (node.textCase === 'TITLE' && /\p{L}\p{M}*\p{Lu}/u.test(String(node.text || ''))) out.push({ kind: 'unresolved', prop: 'text-transform', expected: null, from: `TITLE on words with a capital past their first letter, which capitalize leaves` });
    else add('text', 'text-transform', v, node.textCase, { hint: `text-transform: ${v}` });
  }
  if (node.textDecoration) {
    const v = { UNDERLINE: 'underline', STRIKETHROUGH: 'line-through' }[node.textDecoration] || node.textDecoration.toLowerCase();
    add('text', 'text-decoration-line', v, node.textDecoration, { hint: `text-decoration: ${v}` });
  }
  if (node.textDecorationStyle) add('text', 'text-decoration-style', node.textDecorationStyle.toLowerCase(), node.textDecorationStyle);
  for (const [key, prop] of [['textDecorationOffset', 'text-underline-offset'], ['textDecorationThickness', 'text-decoration-thickness']]) if (node[key]) add(/%$/.test(node[key]) ? 'text' : 'length', prop, node[key], key);
  if (node.textDecorationColor) put('colour', 'text-decoration-color', V.colour(bound(node, 'textDecorationColor') || node.textDecorationColor), node.textDecorationColor);
  if (node.textDecorationSkipInk === false) add('text', 'text-decoration-skip-ink', 'none', 'textDecorationSkipInk');
  if (typeof node.paragraphIndent === 'number') {
    const name = bound(node, 'paragraphIndent');
    put('length', 'text-indent', name ? V.length(name) : { value: `${node.paragraphIndent}px` }, name || node.paragraphIndent);
  }
  // the space between paragraphs, where the words are more than one and no list (Figma spaces a list's items by listSpacing)
  const spaced = (key) => { const st = styleNamed(ctx.snapshot.textStyles, node.textStyle).style || {}, b = bound(node, key) || (node[key] === undefined && st.bound && st.bound[key]), v = node[key] === undefined ? st[key] : node[key]; return b ? (typeof b === 'string' ? V.length(b) : V.bound(b, V.length)) : v > 0 ? { value: `${v}px` } : null; };
  const listed = node.listType && node.listType !== 'NONE';
  if (node.type === 'TEXT' && !listed && /\n/.test(String(node.text || ''))) { const r = spaced('paragraphSpacing'); if (r) put('parts', '-paragraph-gap', r, 'the space between paragraphs'); }
  if (listed) { const r = spaced('listSpacing'); if (r) put('parts', '-item-gap', r, 'the space between list items'); }
  if (listed && node.hangingList) add('parts', '-item-position', 'outside', 'a list whose markers hang outside its text');
  if (node.hangingPunctuation) add('hangs', 'hanging-punctuation', 'first', 'hangingPunctuation', { hint: 'hanging-punctuation: first' });
  if (node.scaleFactor) add('scaled', '-scale', node.scaleFactor, 'scaleFactor', { hint: `transform: scale(${node.scaleFactor}), or zoom` });
  // how the layer stays while its frame scrolls, by the word Figma's REST gives it (HasFramePropertiesTrait scrollBehavior)
  if (node.scrollBehavior === 'FIXED') add('text', 'position', 'fixed', 'the layer stays put while its frame scrolls');
  if (node.scrollBehavior === 'STICKY_SCROLLS') add('text', 'position', 'sticky', 'the layer sticks while its frame scrolls');
  // ---- what its parent says of it beside its siblings ----------------------------------
  const kin = (parent && parent.children) || [], place = kin.indexOf(node);
  // Figma's mask cuts the siblings after it, up to the next mask
  const mask = node.mask || place < 0 ? null : kin.slice(0, place).reverse().find((k) => k.mask);
  if (mask) add('masked', '-masked', mask.maskType || 'of a type not recorded', `the mask ${mask.name}`);
  // itemReverseZIndex: the first child on top, seen where two overlap
  if (parent && parent.firstOnTop && ctx.pathOf && place >= 0) {
    const cross = (k) => [k, node].every((b) => ['x', 'y', 'w', 'h'].every((q) => typeof b[q] === 'number')) && k.x < node.x + node.w && node.x < k.x + k.w && k.y < node.y + node.h && node.y < k.y + k.h;
    const over = kin.slice(0, place).filter(cross).map((k) => ctx.pathOf.get(k) || k.name);
    if (over.length || kin.slice(place + 1).some(cross)) add('stacked', '-on-top', 'under', 'firstOnTop', { over });
  }
  if (ctx.parity && ctx.parity.position && node.constraints && parent) {
    const [h, v] = String(node.constraints).split('/');
    for (const [prop, pin, at, size] of [['-pin-h', h, 'x', 'w'], ['-pin-v', v, 'y', 'h']]) {
      const why = [node[at], node[size], parent[size]].some((q) => typeof q !== 'number') ? 'whose place or parent\'s size is not recorded' : node.rotation ? 'on a turned layer' : (parent.strokes || []).length ? 'inside a parent with a stroke: whether its insets start inside that edge is not read' : null;
      if (why) out.push({ kind: 'unresolved', prop, expected: null, from: `the constraint ${pin}, ${why}` });
      else add('pinned', prop, { pin, near: node[at], size: node[size], far: +(parent[size] - node[at] - node[size]).toFixed(4) }, `the constraint ${pin}`);
    }
  }
  if (node.textWrapStyle) add('wrapStyle', '-wrap-style', node.textWrapStyle.toLowerCase(), 'textWrapStyle');
  if (node.leadingTrim === 'CAP_HEIGHT') {
    const trim = { hint: 'text-box: trim-both cap alphabetic' };
    add('text', 'text-box-trim', 'trim-both', node.leadingTrim, trim);
    add('text', 'text-box-edge', 'cap alphabetic', node.leadingTrim, trim);
  }
  if (node.openTypeFeatures && Object.keys(node.openTypeFeatures).length) {
    const v = Object.entries(node.openTypeFeatures).map(([t, on]) => `"${t.toLowerCase()}" ${on ? 1 : 0}`).join(', ');
    add('features', 'font-feature-settings', v, 'openTypeFeatures', { hint: `font-feature-settings: ${v}` });
  }
  if (node.hyperlink) put('attr', '-attr:href', node.hyperlink.type === 'URL' && node.hyperlink.value ? { value: { mode: 'value', want: node.hyperlink.value } } : { unresolved: 'a link to another layer of the file, which no address of the page states' }, 'hyperlink');
  /* Figma's blend modes as the writer of the code says them (rules.mjs blendToCss); one whose support is in doubt
     (blendDoubt: plus-darker, which a browser may drop and report normal) is said, never compared. */
  if (node.blendMode && blendDoubt(node.blendMode)) out.push({ kind: 'unresolved', prop: 'mix-blend-mode', expected: null, from: `${node.blendMode}, ${blendDoubt(node.blendMode)}` });
  else if (node.blendMode) add('text', 'mix-blend-mode', blendToCss(node.blendMode).toLowerCase(), node.blendMode);
  // PASS_THROUGH lets what blends inside reach past the layer, NORMAL keeps it in: a difference only where something inside blends
  const blends = (k) => (k.children || []).some((c) => (c.blendMode && !/^(NORMAL|PASS_THROUGH)$/.test(c.blendMode)) || (c.blendMode !== 'NORMAL' && blends(c)));
  if (/^(NORMAL|PASS_THROUGH)$/.test(node.blendMode) && blends(node)) add('isolated', '-isolated', node.blendMode === 'NORMAL' ? 'isolate' : 'auto', node.blendMode);
  // dashed on the edge the stroke draws, the first side with a weight
  if (node.dashed && drawsStroke(node)) {
    const first = lineSide(node) >= 0 ? lineSide(node) : taken.findIndex((w) => w === null || w > 0);
    // (a side of no recorded width may draw none, so which side comes first is not known)
    if (taken[first] === null) put('text', `border-${SIDES[first]}-style`, widthAt(first));
    else if (first >= 0) add('text', `border-${SIDES[first]}-style`, 'dashed', 'dashed', { hint: 'border-style: dashed' });
  }
  if (node.type === 'TEXT' && (ctx.copy || []).includes(layer)) add('text', '-text', node.text, 'the copy the design decides');

  // ---- where it sits, and how it turns ------------------------------------------------
  /*
   * Against the nearest mapped ancestor that measures, on the axis that
   * ancestor's layout leaves free: a column positions its children down the
   * page by their heights, so x is the alignment and y the layout's own
   * arithmetic. The chain lists every mapped ancestor, nearest first, with
   * the offsets of the unmapped layers between already summed in.
   */
  if (ctx.parity && ctx.parity.position && node.x !== undefined && layer !== '$root') {
    const box = node.visual || node;
    const chain = [];
    let acc = { x: 0, y: 0 };
    for (let k = ancestors.length - 1; k >= 0; k--) {
      const p = ancestors[k];
      const name = ctx.pathOf.get(p);
      if (name !== undefined) chain.push({ layer: name, off: { ...acc }, layout: p.layout });
      const pb = p.visual || p;
      acc = { x: acc.x + (pb.x || 0), y: acc.y + (pb.y || 0) };
    }
    if (chain.length) {
      // the node and each unmapped layer up to the nearest mapped one, with its parent
      const between = [];
      for (let k = ancestors.length - 1, n = node; k >= 0; k--) {
        between.push([n, ancestors[k], ancestors.slice(0, k + 1)]);
        // the run stops at the first ancestor the read measures against: a
        // layer mapped to null measures nothing, so the walk goes through it
        if ((ctx.mappedNodes || new Set()).has(ancestors[k])) break;
        n = ancestors[k];
      }
      add('position', '-x', box.x, 'x', { chain, absolute: !!node.absolute, ...(dataPlaced(between, 'x') ? { data: DATA } : null) });
      add('position', '-y', box.y, 'y', { chain, absolute: !!node.absolute, ...(dataPlaced(between, 'y') ? { data: DATA } : null) });
    }
  }
  // a mirror, carried apart from the turn: recorded as a 180° turn, a mirrored
  // illustration's scaleX(-1) read as a difference and was waived for weeks
  if (node.flip) add('text', '-flip', node.flip, 'mirrored');
  // the image fill's own turn added in the layer's direction: figma-fact:image-fill-turn, unchecked
  if (node.rotation !== undefined || node.fillRotation !== undefined) {
    add('rotation', 'rotate', (node.rotation || 0) + (node.fillRotation || 0), 'rotation and the image fill\'s own turn');
  }

  // ---- what an instance says ----------------------------------------------------------
  /*
   * An instance's variant props, where the project asserts them
   * (`parity.props`): a swap is which glyph, a True/False axis an attribute
   * both ways, a boolean that is off an attribute that must be absent (a
   * true one only shows a layer, measured as content), any other value the
   * attribute's value. Text props are content; `skip` names the axes the
   * control answers some other way (a pseudo-class, a media query).
   */
  const P = ctx.parity && ctx.parity.props;
  // (an instance whose spec the library holds under another key, or two, has no prop types to read: left unasserted,
  // said by the run, libraryIndex)
  if (P && node.type === 'INSTANCE' && node.props && !runtime && !(PROP_TYPES && libraryIndex(PROP_TYPES).refused(node))) {
    for (const [key, value] of Object.entries(node.props)) {
      if (propType(node, key) === 'INSTANCE_SWAP' && typeof value === 'string') {
        /* whether the design draws the glyph at all (a boolean can hide it):
           only a swap it does not draw is left unjudged when the page has
           none, where every missing glyph was (review 2026-10-02 round 3, S7) */
        const glyph = slug(value);
        const drawn = (function has(n) { return (n.children || []).some((c) => (c.type === 'INSTANCE' && c.instanceOf && slug(nameOf(c.instanceOf, (x) => slug(x) === glyph)) === glyph) || has(c)); })(node);
        if (P.swap) add('swap', `-swap:${slug(key)}`, glyph, key, { tag: P.swap, drawn });
        continue;
      }
      /* `skip` names a prop everywhere, or one component's prop as
         `Component.Prop`: a prose page's private text components (_p, _h2)
         say through props what the code says through structure, and a bare
         "Text" or "Position" would also silence any other component's */
      // the names a skill may scope by: the set's whole name, cut at the first ` / ` that opens the variant part
      // (`Prop=Value, …`; a value may hold a slash), so `Table - Cell / Fill` stays whole; and, as before 1.70.1,
      // the first part's last folder segment. Never the whole name's last segment: `Fill` would reach every `… / Fill`
      const io = String(node.instanceOf || '');
      const full = componentOfInstance(io);
      const names = new Set([full, io.split(' / ')[0].split('/').pop()]);
      if (propType(node, key) === 'TEXT' || (P.skip || []).some((s) => s === key || [...names].some((n) => s === `${n}.${key}`))) continue;
      // the attribute to-code styles the prop by, where it writes the project's sheets (prop-attr.mjs), else the prop's words
      const attr = (P.rename || {})[key] || propAttr(key, ctx.attrNaming || null);
      if (typeof value === 'boolean') { if (!value) add('attr', `-attr:${attr}`, { mode: 'off-only', want: 'unset' }, key); }
      else if (value === 'True' || value === 'False') add('attr', `-attr:${attr}`, { mode: 'flag', want: value === 'True' ? 'set' : 'unset' }, key);
      else if (typeof value === 'string') add('attr', `-attr:${attr}`, { mode: 'value', want: value.toLowerCase() }, key);
    }
  }
  /*
   * The library instances a layer holds, outermost only and in order, with
   * the label the design gives each ("Label" is Figma's placeholder and
   * constrains nothing). An instance inside another mapped layer is that
   * layer's to report.
   */
  if (ctx.children === true || (Array.isArray(ctx.children) && ctx.children.includes(layer))) {
    /* The words an instance's label prop gives it, where the project names
       that prop and its placeholder (`parity.props.label`: one library calls
       it "Label text" and leaves "Label" as Figma's stand-in, which
       constrains nothing); a project that names none asserts no labels. The
       name was the engine's until 2 Oct (item 24 of that day's review). */
    const L = (ctx.parity && ctx.parity.props && ctx.parity.props.label) || null;
    const labelOf = (n) => { const v = L && n.props && n.props[L.prop]; return v && v !== L.placeholder ? v : ''; };
    const library = new Set(((ctx.snapshot._meta || {}).components || []).map(slug));
    const others = new Set([...ctx.mappedNodes].filter((n) => n !== node));
    const want = [];
    const visit = (n) => {
      const of = n.type === 'INSTANCE' && n.instanceOf ? slug(nameOf(n.instanceOf, (x) => library.has(slug(x)))) : null;
      if (others.has(n) && !(of && library.has(of))) return;
      if (of && library.has(of)) { want.push({ tag: of, label: labelOf(n) }); return; }
      (n.children || []).forEach(visit);
    };
    (node.children || []).forEach(visit);
    if (want.length) add('children', '-children', want, 'the library instances this layer holds', { library: [...library] });
  }
  return out;
}

/*
 * A focus ring. Figma draws it as a rectangle around the thing it rings; CSS
 * as that thing's outline or a spread shadow, so it is asserted as the ring
 * the probe reads (`-ring-*`) on the element the mapping names. The offset is
 * where the stroke starts outside the ringed box (its parent): the overhang on
 * each side, less the stroke where Figma draws it INSIDE the rectangle, less
 * half of it for CENTER (A21). The width is the side's weight or its token (A1).
 */
function ringAssertions({ node, parent, ancestors = [] }, ctx) {
  const V = valuesAt(ctx.values, node, ancestors);
  const name = bound(node, 'strokeWeight', 0);
  const width = widthOf(node, V, 0);
  const colour = V.colour((node.strokes || [])[0]);
  const out = [];
  const put = (kind, prop, r, from) => out.push(r.unresolved !== undefined ? { kind: 'unresolved', prop, expected: null, from: r.unresolved } : { kind, prop, expected: r.value, from });
  put('ringWidth', '-ring-width', width, name || 'strokeSides');
  if (width.unresolved === undefined) {
    const over = (node.w - parent.w) / 2, w = parseFloat(width.value);
    const offset = node.strokeAlign === 'OUTSIDE' ? over : node.strokeAlign === 'CENTER' ? over - w / 2 : over - w;
    out.push({ kind: 'length', prop: '-ring-offset', expected: px4(offset), from: `a ${node.strokeAlign} stroke on a ${node.w}-wide ring around ${parent.w}` });
  }
  put('colour', '-ring-color', colour, (node.strokes || [])[0]);
  // The ring's outer corners, as the ring layer draws them: the box under it
  // takes this radius less how far the ring reaches past it, and writing the
  // layer's radius on the box rounded one project's rings 4px too much.
  if (typeof node.radius === 'number')
    out.push({ kind: 'length', prop: '-ring-radius', expected: px4(Math.min(node.radius, Math.min(node.w, node.h) / 2)), from: `the ring layer's corner radius ${node.radius} on a ${node.w}×${node.h} ring` });
  return out;
}

/* The variables a page is held to as custom properties, in the mode measured: those the design gives code a name for
   (codeSyntax, WEB) and those that hold a time or an easing (`types`), which no layer binds. `web` is the custom property
   the code name is, null where it is none; `exported` the one the token build writes. A name two collections hold at
   different values, where nothing says which the page's is, states no value. */
function tokensOf(ctx) {
  const all = Object.entries((ctx.snapshot || {}).collections || {}), out = [];
  for (const [c, entry] of all) {
    const types = entry.types || {}, syntax = entry.codeSyntax || {};
    for (const name of [...new Set([...Object.keys(types), ...Object.keys(syntax)])].sort()) {
      const WEB = (syntax[name] || {}).WEB, type = /^(TIMING|EASING)$/.test(types[name]) ? types[name] : null;
      if (!WEB && !type) continue;
      const { value } = readToken(ctx.snapshot, name, ctx.tier, ctx.prefixed ? c : undefined);
      const web = /^(?:var\(\s*(--[^\s,()]+)\s*\)|(--[^\s,()]+))$/.exec(String(WEB || '').trim());
      out.push({ name, type, value, syntax: !!WEB, web: web ? web[1] || web[2] : null, exported: tokenProperty(name, c, ctx.prefixed || null, ctx.slugs || null).css || null });
    }
  }
  return out;
}

/* A layer's prototype reactions: no CSS states one, so page-only.mjs says them once, and no row is judged. */
const reactionsOf = (node, layer) => (node.reactions && node.reactions.length ? [{ name: layer === '$root' ? node.name : layer, reactions: true }] : []);

/** Walk a mapping of exact layer path → selector into expectation documents. */
export function adapt(tree, mapping, ctx) {
  PROP_TYPES = ctx.library || null;
  // `propLinks`: component name → its spec's `links`, so a layer a swap renamed answers at its component's path
  const index = layerIndex(tree, ctx.propLinks || null);
  const layers = { ...(mapping.layers || {}) };
  if (mapping.root !== undefined && !('$root' in layers)) layers.$root = mapping.root;
  const pathOf = new Map();
  for (const path of Object.keys(layers)) { const e = index.get(path); if (e) pathOf.set(e.node, path); }
  const measured = new Set([...pathOf].filter(([, p]) => layers[p]).map(([n]) => n));
  const full = { ...ctx, values: resolver(ctx.snapshot, ctx.tier, ctx.typeTier), pathOf, mappedNodes: measured };
  const docs = [], tokens = ctx.tokens ? tokensOf(ctx) : [];
  for (const [layer, selector] of Object.entries(layers)) {
    const found = index.get(layer);
    // A layer this variant does not draw: `absent`, and still measured, so a
    // code that draws it anyway is reported (A18). A mapping naming a layer
    // no variant draws is the stale-mapping gate's, not this.
    // An element another mapped layer is drawn as — a focus ring drawn as the
    // control's outline — is there either way, so it cannot tell an absence;
    // nor can a layer inside an instance whose insides the snapshot did not
    // record, which is unknown rather than absent.
    if (!found) {
      const shared = selector && Object.entries(layers).some(([p, sel]) => p !== layer && sel === selector && index.get(p));
      const parts = layer.split(' > ');
      let holder = null;
      for (let k = parts.length - 1; k > 0 && !holder; k--) holder = (index.get(parts.slice(0, k).join(' > ')) || {}).node || null;
      const unrecorded = holder && holder.type === 'INSTANCE' && !(holder.children || []).length;
      docs.push({ layer, selector: shared || unrecorded ? null : selector || null, status: 'absent', assertions: [] });
      continue;
    }
    // a visibility bound to a variable: hidden, itself or by what holds it, where the variable is false in the modes it sits in
    const line = [...found.ancestors, found.node];
    // (read in the collection each binds it in; one the snapshot does not settle is said below, never taken as shown)
    const seen = line.flatMap((n, i) => {
      const b = n.bindings && n.bindings.visible;
      return b ? [valuesAt(full.values, n, line.slice(0, i)).token(b.name || b, undefined, b.collection)] : [];
    });
    if (seen.some((x) => x.value === false)) { docs.push({ layer, selector: selector || null, status: 'absent', assertions: [] }); continue; }
    // Mapped to null on purpose: it exists, and no element answers for it.
    if (selector === null) { docs.push({ layer, selector: null, status: 'structural', assertions: [] }); continue; }
    // the nearest mapped ancestor that has an element: the same one is one box
    const owner = [...found.ancestors].reverse().map((n) => pathOf.get(n)).find((p) => p !== undefined && layers[p]);
    const at = { ...found, layer, sharesBox: owner !== undefined && layers[owner] === selector };
    // the layer Figma draws a focus ring as, by the project's name for it
    // (`parity.variants.focusRing`, the same name gates.mjs maps it by)
    const ringName = ((ctx.parity || {}).variants || {}).focusRing;
    const ring = ringName && layer !== '$root' && new RegExp(`^${ringName}$`, 'i').test(layer.split(' > ').pop().replace(/#\d+$/, '')) && found.parent;
    // (a fill the design holds switched off, the walk's hiddenFills, is told from none: page-only.mjs says which)
    const off = (found.node.hiddenFills || []).map(({ paint }) => (typeof paint === 'string' ? paint : paint.color || paint.type)).join(', ');
    const unpainted = !ring && !(found.node.fills || []).length && !found.node.fillStyle && (off ? { hidden: off } : true);
    const asked = [...(layer === '$root' ? tokens : []), ...reactionsOf(found.node, layer)];
    const unsettled = seen.filter((x) => x.unread).map((x) => ({ kind: 'unresolved', prop: '-present', expected: null, from: `whether it is shown: ${x.unread}` }));
    docs.push({ layer, selector, status: 'measure', assertions: [...(ring ? ringAssertions(at, full) : assertionsFor(at, full)), ...unsettled], ...(unpainted && { unpainted }), ...(ctx.names && ctx.names.has(layer) && { named: ctx.names.get(layer) }), ...(asked.length && { tokens: asked }) });
  }
  // A focused component draws as many outlines as Figma draws rings, at most:
  // a placed part ringing itself beside its holder is a second ring, and its
  // insides are left to its own audit, where it is never focused inside a holder
  const root = docs.find((d) => d.layer === '$root' && d.status === 'measure');
  // (a state's word that is no pseudo-class of CSS's says nothing of focus, so the count is a gap, not a pass)
  if (root && ctx.state && !isPseudo(ctx.state)) root.assertions.push({ kind: 'unresolved', prop: '-rings', expected: null, from: `the state "${ctx.state}", which is no pseudo-class of CSS's and which the settings' pseudoClasses do not name,` });
  if (root && isFocus(ctx.state)) {
    const rings = docs.filter((d) => d.assertions.some((a) => a.kind === 'ringWidth' && parseFloat(a.expected) > 0));
    const colours = [...new Set(rings.flatMap((d) => d.assertions.filter((a) => a.prop === '-ring-color' && a.kind === 'colour').map((a) => a.expected)))];
    const count = new Set(rings.map((d) => d.selector)).size;
    if (colours.length) root.assertions.push({ kind: 'rings', prop: '-rings', expected: { count, colours }, from: `the ${count} ring(s) this focus variant draws (code-standard 66)` });
  }
  return docs;
}

/*
 * What the probe must read for these documents: per layer, its selector and
 * the props its assertions name (or a kind reads instead), and whether any
 * kind reads the probe's fixed record (`core`). A layer this variant does not
 * draw is asked whether it renders a box, which is how its presence is told.
 */
export function plan(docs) {
  const layers = {};
  let core = false;
  for (const d of docs) {
    if (!d.selector) continue;
    const props = new Set(d.status === 'absent' ? ['-rendered'] : []);
    for (const a of d.assertions) {
      const k = KINDS[a.kind] || {};
      if (k.core) core = true;
      for (const p of k.reads || [a.prop]) props.add(p);
    }
    layers[d.layer] = { selector: d.selector, props: [...props], ...(d.status === 'measure' && { pageOnly: d.tokens || d.named ? [...new Set([...ASKED, ...(d.tokens || []).flatMap((t) => [t.web, t.exported]).filter(Boolean), ...(d.named ? [d.named.ask] : [])])] : ASKED }) };
  }
  return { layers, core };
}

/*
 * Gate 10's other half: a rule that is declared is a rule that runs. For
 * every key the corpus carries and SPEC_KEYS gives a rule, some layer that
 * carries it must assert something different without it — asked with every
 * capability on (every layer mapped, positions, instance props, children,
 * copy), because the question is whether the adapter reads the key, not
 * whether one project turns the rule on, and again with the layer's size
 * unrecorded, as a rule observable only past the drawn geometry is still a
 * rule the code reads. A declaration is prose and agrees
 * with whatever it sits beside; this asks the code. `absolute` and `hidden`
 * are read by the parent's flow rules, so a layer's own assertions cannot
 * show them. Returns one line per declared rule nothing reads.
 */
export function unreadRules(trees, snapshot) {
  const THROUGH_PARENT = new Set(['absolute', 'hidden', 'instanceOf']);
  const carriers = new Map();
  const contexts = [];
  for (const tree of trees) {
    const index = layerIndex(tree);
    const pathOf = new Map([...index].map(([p, e]) => [e.node, p]));
    const ctx = { snapshot, parity: { position: true, props: { swap: 'glyph' } }, children: true, pathOf, mappedNodes: new Set(pathOf.keys()), values: resolver(snapshot) };
    contexts.push(ctx);
    for (const [layer, e] of index) for (const k of Object.keys(e.node)) {
      if (!carriers.has(k)) carriers.set(k, []);
      carriers.get(k).push({ at: { ...e, layer }, ctx });
    }
  }
  const show = (at, ctx) => JSON.stringify([assertionsFor(at, { ...ctx, copy: [at.layer] }), reactionsOf(at.node, at.layer)]);
  const unread = [];
  for (const [key, d] of Object.entries(SPEC_KEYS)) {
    if (!d.rule || THROUGH_PARENT.has(key) || !carriers.has(key)) continue;
    const nodes = carriers.get(key);
    // asked as drawn, then with the layer's size unrecorded: a rule observable only past the drawn geometry
    // (a wrapping frame's line gap, where its children overrun) is read where no layer in this corpus overruns
    const differs = (at, ctx, node) => {
      const { [key]: _dropped, ...without } = node;
      return show({ ...at, node }, ctx) !== show({ ...at, node: without }, ctx);
    };
    const sizeless = ({ w: _w, h: _h, ...rest }) => rest;
    const read = nodes.some(({ at, ctx }) => differs(at, ctx, at.node)) || nodes.some(({ at, ctx }) => differs(at, ctx, sizeless(at.node)));
    if (!read) unread.push(`${key} — "${d.rule}" — removing it from any of the ${nodes.length} layers that carry it changes nothing`);
  }
  return unread;
}
