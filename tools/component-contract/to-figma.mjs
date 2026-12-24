#!/usr/bin/env node
/*
 * tools/component-contract/to-figma.mjs — a component contract drawn as a Figma
 * component set, in the house's conventions. The last step of
 * code → contract (from-code.mjs) → conventions (asFigma) → Figma.
 *
 *   node tools/component-contract/to-figma.mjs <contract> <keys.json>  > plugin.js
 *   node tools/component-contract/to-figma.mjs <contract> --run --project <label> --into <scratch fileKey>
 *   node tools/component-contract/to-figma.mjs <contract> --verify --project <label> --into <scratch fileKey>
 *   node tools/component-contract/to-figma.mjs <contract>… --lookup <keys file> --project <label> --into <scratch fileKey>
 *
 * prints plugin code for the Desktop Bridge, or runs it through the project's
 * docs service (figma-audit services.mjs): the set drawn on a page of the
 * component's own name in the scratch file, one drawing at a time. Keys come
 * from the snapshot (text styles, the components it places); what it lacks
 * is looked up by name in the library file (LOOKUP: over REST where the library is not the file drawn
 * into, read-only, else through the plugin in it: libraryLookup), once for a whole run with
 * `--lookup` (a `--run` given `--looked <keys file>` takes its own from it);
 * `keys.json` names them when the code is only printed. `--verify` reads the drawing back and holds
 * it to the contract.
 *
 *   plan(contract) → { name, axes, booleans, text, variants }
 *
 * A Figma boolean can only show or hide a layer, so a prop whose layer
 * changes anything else (a padding, a colour) is a variant axis, True/False;
 * one that only adds or removes layers (and the order they leave) is a
 * boolean bound to their visibility. Every enum is an axis. Each variant is
 * expand() at its axis values with every boolean on, so every layer exists
 * to be shown or hidden. A graphic is an instance of the library's Icon
 * container at its size, its swap set to the icon the code names (rule:
 * the house's icons are Icon container instances); its exposed props are
 * the component's (Figma's nested instance properties).
 *
 * What is drawn and what still differs from the library it came from is the
 * README's account (held to it on 2026-10-20 over one library's 63 components).
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SCREEN_SETS, PROP_FIELD, resetOverridesOf, fontsUnder } from '../shared/overrides.mjs';
import { partName, figmaWord, camel, sentence, variantDefaults, holdsAt, bareProp, propNamed, figmaNames, keyMatches, hiddenFromPublishing, componentOfInstance, stacked as stackedCombos, booleanRoles, layerName, ownLayerId, slotLayerName, everyLayer } from './layers.mjs';
import { WEIGHTS, parseColour } from '../parity/values.mjs';
import { radialOf, ALIGN_DATA, SIZE_ROWS, centreOffset, heldOpacity, heldGlyph, bareGlyph, GLYPH_BOX, looksLikeValue, CLEARED, noPaintEither, belowZero, sameAsRead, inWordsOf, UNBLENDED, FAMILY_KEYWORD, familyNamed } from './rules.mjs';
export { inWordsOf };
import { variantValues } from '../shared/names.js';
import { turnedParts, ringOf, ringOver, runsUncarried, isDrawing } from './to-code.mjs';
import { geometry, TOLERANCE, knownOf, mainsIn, glyphsIn, releaseOf, openedAs, oldestRelease, pathsAtRead, collectionAliases } from './geometry.mjs';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { sharedOf } from '../tokens/names.mjs';
import { NS as DATA_NS, LAPSE } from './cloud-draw.mjs';
import { hiddenStyleKeys, hiddenVarKeys, lendable, lentSince, preferredKeys } from './lend.mjs';
import { drawRefusal, keptCleared, keyRefusal, patchRefusal, targetFileRefusal, registeredFiles, registeredRefusal } from './draw-target.mjs';
import { lookupFigma, unreadVars, lookupOverRest } from './rest-lookup.mjs';
import { COLOUR_FUNCTION } from '../shared/colour.js';
import { declarations } from './css.mjs';
import FEATURES from './capabilities.json' with { type: 'json' };
import { FEATURE_FIELDS, noFigmaFieldAt } from './feature-fields.mjs';
import CONTRACT_FIELDS from './contract-fields.json' with { type: 'json' };

import { realpathSync } from 'node:fs';
const req = createRequire(import.meta.url);
/* The shared plugin data namespace of what a drawing keeps in a file, written into the code that runs there (private
   plugin data is refused in Figma's cloud): DQ in a code string, DATA_NS in a function's own source. */
const DQ = JSON.stringify(DATA_NS);
/* A node's private plugin data under `key`, as code: where a drawing by code from before the move to shared plugin data
   left its record or its hold, read too, so every route sees the same; '' where it is refused (Figma's cloud). */
/* A reading written whole and renamed into place: a kill mid-write leaves the old file whole, never half of the new one. */
/* The reading's write at --verify: unchanged ones are left alone, a changed one is replaced whole (writeKept). */
export function writeReading(file, body) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) writeKept(file, body); }
export function writeKept(file, body) {
  const tmp = `${file}.${process.pid}.tmp`;
  try { fs.writeFileSync(tmp, body); fs.renameSync(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
}
/* What a drawing of a set leaves unwritten because the stored set does not say it (the set's own look, its arrangement):
   said in `missing`, never a look or a grid of the drawing's own. An update in place keeps the library's own set, so it
   is no refusal there (PATCH_AFTER). */
export const SET_LOOK = "the set's own", SET_UNARRANGED = "the set's arrangement";
/* The refusal of a page that holds a node this tool did not record, as the drawing's code words it: 'the <page> page holds
   something this tool did not draw: <names>'. eval.mjs reads it by this wording, so the drawing and its reader share one. */
export const PAGE_HOLDS = 'page holds something this tool did not draw';
export const PRIVATE = (node, key) => `(() => { try { return ${node}.getPluginData(${JSON.stringify(key)}); } catch (e) { return ''; } })()`;
const { nameOf } = req('../snapshot/graph.cjs');
const { expand } = req('./derive.cjs');

/* A drawing from code held to the library's own component: each combination the library draws (its enums and booleans,
   every one: 1,440 take 0.1 s; a caller's `limit` cuts them, and the cut is said), expanded from both contracts and compared field by field, so how a contract is worded (its default,
   its order of values) does not count and what a variant draws does; then the props' names and kinds and the
   component's name. Rows: { at, library, drawn, in } where `in` counts the combinations it differs in. */
/* A root that fills the room it is given, or takes a share of it in per cent, is, in the room it was drawn or read in, that room's width (a ruling: a
   Figma component's own frame has no parent to fill, so a fixed width is how Figma says what code says as a fill
   of its container, and from-code reads the code in a room as wide as Figma's). Compared as that length. */
function room(x) {
  const r = x && x.root;
  if (!r || !r.canvas) return x;
  const canvas = { ...r.canvas }, root = { ...r };
  for (const k of ['width', 'height']) if ((root[k] === 'fill' || String(root[k]).endsWith('%')) && typeof canvas[k] === 'number') { root[k] = canvas[k]; delete canvas[k]; }
  if (Object.keys(canvas).length) root.canvas = canvas; else delete root.canvas;
  return { ...x, root };
}

/* An anatomy's geometry at the two decimals a reading keeps (oracle-figma's r2, which every drawn value is read at): the
   walk stores what places and sizes a layer at six (code.js `exact`), so the library's 33.7768 and a drawing's read 33.78
   are held at the same digits, and what is worked out from edges (a centred part's offset) is worked out from the digits
   each side holds, not from the library's finer ones. The sizes, a part's point and edges, its turn and the points of
   its paths; nothing else is touched. */
const r2 = (v) => (typeof v === 'number' ? +v.toFixed(2) + 0 : v);
function atRead(x) {
  const out = {};
  for (const [id, e] of Object.entries(x)) {
    if (!e || typeof e !== 'object') { out[id] = e; continue; }
    const o = { ...e };
    for (const k of ['width', 'height', 'rotation']) if (typeof o[k] === 'number') o[k] = r2(o[k]);
    for (const k of ['absolute', 'group']) if (o[k] && typeof o[k] === 'object') o[k] = Object.fromEntries(Object.entries(o[k]).map(([f, v]) => [f, r2(v)]));
    if (o.paths) o.paths = pathsAtRead(o.paths);
    // (a vertex network's order is Figma's to make from the paths, not the drawing's to keep: the rounded vertices as a set)
    if (Array.isArray(o.vertexRadii)) o.vertexRadii = o.vertexRadii.map((t) => (Array.isArray(t) ? t.map(r2) : t)).sort((p, q) => (p[0] - q[0]) || (p[1] - q[1]) || (p[2] - q[2]));
    out[id] = o;
  }
  return out;
}

/* A placed part's position by what pins it: Figma stores x, y, end and bottom for every part, but only the pinned
   edge is a value: pinned to the far edge (max), the distance to it, x or y following from the parent's size; to the
   near edge (min), the distance from it. Centred in a parent that hugs, the offset follows from what the parent holds
   (a spinner over a button's words): no value; in a parent of fixed size, or one that fills, its near offset stays (its
   far one, which derive writes so code can centre it, follows from the sizes). Where the sides pin an axis
   differently, the constraints row is the difference and that axis's offsets are not repeated. Tested by
   test-to-figma.mjs. */
// (`oneSided`, a set the far edges a scaled part states on one side only are added to, as `<part>.absolute.<edge>`: counted
// in notCompared by the caller, never dropped in silence)
// (`wholeOf`, the drawn side's alone: the size of the parent each part scales with, on the library's side, scaledWhole)
// (`restated`, a map each such parent's two sizes are added to where they differ: said by the caller, never lost)
function pinned(x, other, oneSided = null, wholeOf = null, restated = null) {
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || !e.absolute || !e.constraints) continue;
    const at = { ...e.absolute }, own = {}, up = x[e.parent] || {}, theirs = ((other[id] || {}).constraints) || {};
    for (const [to, near, far, size, ax] of [[e.constraints.horizontal, 'x', 'end', 'width', 'horizontal'], [e.constraints.vertical, 'y', 'bottom', 'height', 'vertical']]) {
      if (theirs[ax] !== to) { delete at[near]; delete at[far]; }
      else if (to === 'max') delete at[near];
      else if (to === 'min') delete at[far];
      // scaled, its far edge is the parent's size it is a share of, said where that parent states no number (derive.cjs)
      // and read as measured (from-code centredEdges): compared where both sides say it; one side saying none leaves its
      // point and size to compare
      else if (to === 'scale' && !(typeof at[far] === 'number' && typeof ((other[id] || {}).absolute || {})[far] === 'number')) {
        // (unless the side that states none gives it by its own numbers, its parent's size less its point and size: a
        // parent fixed on that axis, as derive.cjs writes no far edge there, so nothing there is unstated)
        const mineSaid = typeof at[far] === 'number', theirsE = other[id] || {}, theirsAt = theirsE.absolute || {};
        const [lackE, lackAt, lackUp] = mineSaid ? [theirsE, theirsAt, other[theirsE.parent] || {}] : [e, e.absolute, up];
        const given = [lackUp[size], lackAt[near], lackE[size]].every((v) => typeof v === 'number');
        if (oneSided && mineSaid !== (typeof theirsAt[far] === 'number') && !given) oneSided.add(`${id}.absolute.${far}`);
        delete at[far];
      }
      else if (to === 'scale' && wholeOf) {
        const mine = scaledWhole(x, id, near, far, size), whole = wholeOf(id, near, far, size);
        if (mine && whole && mine !== whole && restated) { const k = `${e.parent}.${size}: ${whole} → ${mine}`; restated.set(k, (restated.get(k) || new Set()).add(id)); }
        if (mine && whole) for (const [o, k, v] of [[at, near, at[near]], [at, far, at[far]], [own, size, e[size]]]) o[k] = +(v * whole / mine).toFixed(6);
      }
      else if (to === 'center' && (up[size] === 'hug' || up[size] === undefined)) { delete at[near]; delete at[far]; }
      // centred, what the constraint keeps is its centre's distance from the parent's, (near - far) / 2, where both sides
      // say both edges (derive writes them, from-code reads them): x alone moves with any width either box renders at;
      // else the near offset, its far one following from it and the sizes (one difference, one row)
      else if (to === 'center') {
        const num = (a) => !!a && typeof a[near] === 'number' && typeof a[far] === 'number';
        if (num(at) && num((other[id] || {}).absolute)) {
          at[`${near}FromCentre`] = centreOffset(at[near], at[far]);
          // and the room about it, near + far (its parent's size less its own), where no other row says that difference:
          // neither its own size nor its parent's differs as written (a 24 icon centred alike in a state layer that fills,
          // 40 tall in Figma, 44 in code); a size that differs is that size's row alone
          const said = (a, b) => a !== undefined && b !== undefined && JSON.stringify(a) !== JSON.stringify(b);
          // (where both sizes are numbers on both sides and the same, they fix the room: nothing it could add)
          const fixed = [e, up, other[id], other[e.parent]].every((x) => typeof (x || {})[size] === 'number');
          if (!fixed && !said(e[size], (other[id] || {})[size]) && !said(up[size], (other[e.parent] || {})[size])) at[`${near}Room`] = +(at[near] + at[far]).toFixed(2);
          delete at[near];
        }
        delete at[far];
      }
    }
    out[id] = { ...e, ...own, absolute: at };
  }
  return out;
}
/* The largest difference in px among what roundTrip restated (its `restated` lines, `<parent>.<side>: <size> → <size>, by
   …`, each size as the walk or the browser gave it, unrounded, so none reads as no difference); 0 for none. */
export const restatedBy = (lines = []) => +Math.max(0, ...lines.map((l) => { const [, a, b] = /: ([\d.]+) → ([\d.]+), by /.exec(l); return Math.abs(a - b); })).toFixed(6);
/* The size of the parent a part scales with, where what that parent holds makes it (it hugs, or fills a parent that
   does): the part's point, size and far edge together (derive.cjs writes the far edge for it), else null. What the
   constraint keeps is each one's share of it (figma-fact:absolute-follows-constraints-in-instance: SCALE scales by the
   ratio), never its px: those move with the words, which a browser lays out at another width than Figma, and which the
   self story writes in another order (from-code standIn: a kerned pair is narrower one way round). So a browser's
   reading is stated at the library's size of that parent, the ratio derive.cjs rebases one by, and a share that differs stays a row. The parent hugs on both sides,
   so no row holds its own size: each restatement is said with both (roundTrip's `restated`), whatever the ratio, since no
   side states the width of the words that made it. Tested by test-to-figma.mjs. */
function scaledWhole(x, id, near, far, size) {
  const e = x[id], v = [e.absolute[near], e[size], e.absolute[far]];
  let up = x[e.parent];
  for (let i = 0; up && up[size] === 'fill' && i < 20; i++) up = x[up.parent];
  const whole = v.every((n) => typeof n === 'number') ? +(v[0] + v[1] + v[2]).toFixed(6) : 0;
  return up && up[size] === 'hug' && whole > 0 ? whole : null;
}

/* An icon's colour, said two ways: Figma colours the one glyph inside an instance (Icon/house's vector), code colours
   the instance (an svg filled with currentColor). Compared as the instance's: the glyph's colour moves up to an
   instance that has none, and the glyph, whose shape is its component's, goes. Only where the instance holds that one
   graphic and nothing else. Its opacity goes up with it, times the instance's own (rules.mjs heldOpacity). `opened`:
   the icons drawn open (layers.mjs foreignOpened), where the glyph's box stays; in any instance left closed, an icon or not, the glyph goes whole, its
   component's, its drawing too (a shape or paths a reading gives it: GLYPH_DRAWING) (null: every icon keeps it). A stroke
   that draws nothing past its own fill goes first (ownFillStroke, `opaque` the colours known opaque), so its glyph folds. */
const GLYPH_DRAWING = new Set(['shape', 'paths']);
function glyph(x, mains = null, opened = null, opaque = () => false) {
  if (!x) return x;
  x = ownFillStroke(x, mains, opaque);
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || e.kind !== 'instance') continue;
    const inside = Object.keys(x).filter((k) => k.startsWith(`${id}/`));
    // (inside an icon left closed, `opened` given without it, the glyph's box is its component's, whatever a reading says
    // of it: only its colour counts, as glyph goes whole below)
    // (an icon of the library's whose glyph is left out, as its component draws it (derive cuts such a copy), is coloured
    // as that glyph is: the colour a side reading the drawn icon states on it. Inside a held instance, as that instance's
    // component draws its icon there (a toggletip's info icon in the toggletip's colour), its own glyph's never)
    if (!inside.length && e.background == null && mains) {
      const { atProps } = req('./derive.cjs');
      let host = null;
      for (let p = e.parent; p && x[p]; p = x[p].parent) if (x[p].kind === 'instance') { host = p; break; }
      const H = host && mains(x[host].component, x[host].key);
      if (host && !H) continue;
      const M = host ? atProps(H, x[host].with || {}) : (mains(e.component, e.key) && atProps(mains(e.component, e.key), e.with || {}));
      const rel = host ? id.slice(host.length + 1) : 'root', ks = M ? Object.keys(M).filter((k) => k.startsWith(rel === 'root' ? '' : `${rel}/`) && k !== 'root' && k !== rel) : [];
      const g = ks.length === 1 && (M[ks[0]].parent || 'root') === rel ? M[ks[0]] : null;
      const colour = host && M && M[rel] && M[rel].background != null ? M[rel].background : g && g.kind === 'graphic' ? g.background : null;
      if (colour != null) out[id] = { ...e, background: colour };
      continue;
    }
    const lone = inside.length === 1 && x[inside[0]].parent === id ? x[inside[0]] : null;
    const kid = lone && opened && !opened.has(id) ? Object.fromEntries(Object.entries(lone).filter(([k]) => !GLYPH_BOX.has(k) && !GLYPH_DRAWING.has(k))) : lone;
    // only a colour (and its opacity) moves up: a glyph that also overrides another field than its scaled box, or an instance with a colour of its own, is compared as it is (rules.mjs heldGlyph)
    // (one painted with nothing in an icon the library does not hold goes, said as its instance's no colour: rules.mjs
    // bareGlyph)
    if (bareGlyph(x, id, mains)) { delete out[inside[0]]; continue; }
    if (!heldGlyph(e, kid, !!kid)) {
      // (to-code colours the instance with the colour of a coloured graphic straight under it (its color, the glyph in
      // currentColor), whatever else the glyph says: a lone one's colour folded the same here, one rule both sides; the
      // rest stays the glyph's, compared as it is, its opacity too (to-code moves that only where heldGlyph holds), but a
      // closed icon's shape and box, which are its component's)
      if (!lone || lone.kind !== 'graphic' || typeof lone.background !== 'string' || e.background != null) continue;
      const { background, fillStyle, collections: _c, ...rest } = lone;
      out[id] = { ...e, background, ...(fillStyle && { fillStyle }) };
      const keep = opened && !opened.has(id) ? Object.fromEntries(Object.entries(rest).filter(([k]) => !GLYPH_BOX.has(k) && !GLYPH_DRAWING.has(k))) : rest;
      if (Object.keys(keep).every((k) => ['kind', 'parent', 'name', 'order'].includes(k))) delete out[inside[0]]; else out[inside[0]] = keep;
      continue;
    }
    const opacity = heldOpacity(e, kid);
    out[id] = { ...e, background: kid.background, ...(kid.fillStyle && { fillStyle: kid.fillStyle }), ...(opacity !== undefined && { opacity }) };
    // (its box, where it scales with the icon (layers.mjs glyphOnly), stays the glyph's, compared as it is: the icon
    // drawn open draws it at its share)
    const box = Object.fromEntries(Object.entries(kid).filter(([k]) => GLYPH_BOX.has(k)));
    if (Object.keys(box).length && (!opened || opened.has(id))) out[inside[0]] = { kind: kid.kind, parent: kid.parent, ...(kid.name !== undefined && { name: kid.name }), ...(kid.order !== undefined && { order: kid.order }), ...box };
    else delete out[inside[0]];
  }
  return out;
}


/* A shadow layer's blend mode NORMAL and its showShadowBehindNode false are Figma's defaults for an effect
   (plugin-api.d.ts DropShadowEffect: showShadowBehindNode "Defaults to `false`"; to-figma draws NORMAL where none is
   said), which CSS's box-shadow has no word for: compared as unsaid. Any other value stays, a row where a side lacks it. */
function shadowDefaults(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    const ls = e && e.shadow && typeof e.shadow === 'object' && Array.isArray(e.shadow.layers) ? e.shadow.layers : null;
    if (!ls || !ls.some((l) => l && (l.blendMode === 'NORMAL' || l.showShadowBehindNode === false))) continue;
    out[id] = { ...e, shadow: { ...e.shadow, layers: ls.map((l) => { if (!l) return l; const { blendMode, showShadowBehindNode, ...r } = l; return { ...r, ...(blendMode !== undefined && blendMode !== 'NORMAL' && { blendMode }), ...(showShadowBehindNode !== undefined && showShadowBehindNode !== false && { showShadowBehindNode }) }; }) } };
  }
  return out;
}

/* An instance's clip that its component's root has at its props (an icon's frame clips) is that component's own, which
   a reading may state or not: compared as unsaid on either side. One that differs from its component's stays. */
function ownClip(x, mains) {
  if (!x || !mains) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || e.kind !== 'instance' || e.overflow == null) continue;
    const m = mains(e.component, e.key), root = m && (req('./derive.cjs').atProps(m, e.with || {}).root || {});
    if (root && (root.overflow ?? 'visible') === e.overflow) { const { overflow: _, ...rest } = e; out[id] = rest; }
  }
  return out;
}

/* A line's stroke (a shape no wide or no tall, a divider): Figma draws it whatever its alignment, and code draws the one
   edge (css.mjs), so the alignment shows nowhere and is said by neither: compared without it. */
function line(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || e.kind !== 'graphic' || !(e.width === 0 || e.height === 0) || !e.border || e.border.align == null) continue;
    const { align: _, ...border } = e.border;
    out[id] = { ...e, border };
  }
  return out;
}

/* An open path's stroke (a vector none of whose paths closes): Figma strokes it centred on the path whatever alignment it
   records (figma-fact:open-path-stroke-centred), and code draws it so (an SVG's stroke, rules.mjs vectorAsSvg), so the
   alignment shows nowhere: compared without it, as a line's is. */
const PATH_CLOSED = (d) => String(d).trim().split(/(?=M)/i).every((sub) => /Z\s*$/i.test(sub));
/* A shape's outline inside an instance equal to its component's own there (at the instance's props) is that component's:
   a reading drawing the instance open lists it, a contract cutting the copy does not, so it is compared as unsaid on
   either side, before any reading of the outline (openStroke, glyph). Another outline stays, a row against a side
   lacking it. `layoutUnit` (one side a browser's reading): the component's outline as a browser serialises it (pathsAsServed,
   six significant digits) is that outline too, as roundTrip's compare holds it, or a reading drawn through a clip-path
   keeps the outline the other side's exact copy drops; both sides are served so before the test, the same on either,
   or a contract's override differing past six digits keeps a row against a reading that drops it. */
function ownOutline(x, mains, layoutUnit = false) {
  if (!x || !mains) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || e.kind !== 'graphic' || !Array.isArray(e.paths)) continue;
    const own = placedOwn(x, id, mains), at = JSON.stringify(e.paths);
    if (own && own.kind === 'graphic' && Array.isArray(own.paths) && (JSON.stringify(own.paths) === at || (layoutUnit && JSON.stringify(pathsAsServed(own.paths)) === JSON.stringify(pathsAsServed(e.paths))))) { const { paths: _, ...rest } = e; out[id] = rest; }
  }
  return out;
}
/* A layer inside an instance as that instance's component holds it there (at the instance's props), or null: its nearest
   instance its parent, or one above a frame of that component's own it sits in. */
function placedOwn(x, id, mains) {
  if (!mains) return null;
  let at = x[id] && x[id].parent; while (at && x[at] && x[at].kind !== 'instance') at = x[at].parent;
  if (!at || !x[at]) return null;
  const h = x[at], m = mains(h.component, h.key);
  return (m && req('./derive.cjs').atProps(m, h.with || {})[id.slice(at.length + 1)]) || null;
}

/* A closed outline stroked inside in its own fill's paint, opaque, draws its fill's pixels alone
   (figma-fact:inside-stroke-under-own-fill), and code draws that fill and no stroke: compared without the stroke. Only
   one paint both, a colour `opaque` holds (a raw one, or a token's value in force there, a bound paint's opacity being
   its variable's: figma-fact:bound-paint-opacity-is-its-variables; one not stated stays), its outline known closed and
   filled (its own paths, else its component's there: the walk records none inside an instance; windingRule NONE fills
   nothing; a holed one folds, probed), the layer blending normally (no other mode was probed), and nothing more said of
   the stroke than its weight. The layer's own opacity does not matter: Figma composites the layer whole. A paint's own
   blend mode the walk does not record (paintNames keeps its colour alone), so a blended paint is not seen here. */
const BORDER_PLAIN = new Set(['color', 'width', 'sides']);
function ownFillStroke(x, mains, opaque) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    const b = e && e.kind === 'graphic' && (e.blend == null || e.blend === UNBLENDED || e.blend === CLEARED) ? e.border : null;
    if (!b || typeof b !== 'object' || typeof b.color !== 'string' || b.color !== e.background || !(typeof b.width === 'number' && b.width > 0) || !Object.keys(b).every((k) => BORDER_PLAIN.has(k)) || (b.sides && Object.values(b.sides).some((w) => w !== b.width))) continue;
    const p = Array.isArray(e.paths) ? e.paths : (placedOwn(x, id, mains) || {}).paths;
    if (!Array.isArray(p) || !p.length || !p.every((q) => q && q.windingRule !== 'NONE' && PATH_CLOSED(q.data)) || !opaque(b.color, id)) continue;
    const { border: _, ...rest } = e;
    out[id] = rest;
  }
  return out;
}

function openStroke(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || e.kind !== 'graphic' || !Array.isArray(e.paths) || !e.paths.length || e.paths.some((p) => !p || PATH_CLOSED(p.data)) || !e.border || typeof e.border !== 'object' || e.border.align == null) continue;
    const { align: _, ...border } = e.border;
    out[id] = { ...e, border };
  }
  return out;
}

/* A stroke outside or across its edge: Figma lays it out as an outline, out of the layout, whatever the frame's
   "include stroke in layout" says (help.figma.com, "Use auto layout with CSS Flexbox in mind"; only an inside stroke
   takes room), so its inLayout shows nowhere: compared without it. */
function outer(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || !e.border || !e.border.inLayout || !['outside', 'center'].includes(e.border.align)) continue;
    const { inLayout: _, ...border } = e.border;
    out[id] = { ...e, border };
  }
  return out;
}

/* A dash said two ways: the design's pattern ([2, 2]), and code's dashed outline, whose length CSS does not state (the
   user's ruling, 2026-11-17): compared as dashed or not. Its cap with it: on a dashed stroke the cap shapes each dash's
   ends, part of the pattern CSS does not state (no border property says a cap). */
// the page a drawing goes on: the component's name, or in the library's own file (where a page of that name is the
// library's own, which a drawing must never touch) that name marked as the round trip's. Every reader of a drawing asks
// this, never the bare name
// (the prefix is the store's too, which drops what sits on such a page from every snapshot: payload.cjs)
const { DRAWING_PAGE } = req('../snapshot/payload.cjs');
export const drawingPage = (name, own) => (own ? `${DRAWING_PAGE}${name}` : name);

export function dashes(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) if (e && e.border && e.border.dash) { const { cap: _, ...border } = e.border; out[id] = { ...e, border: { ...border, dash: 'dashed' } }; }
  return out;
}

/* An arc said two ways: Figma keeps its angles as drawn (a ring's track 0 to 360, an arc from -90 or past 360), code
   keeps where it starts on the turn and how far it sweeps: compared as that, its end its start and sweep, a whole
   turn 360. */
const turnOf = (a) => +((((a % 360) + 360) % 360).toFixed(2));
export function arcs(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || !e.arc) continue;
    const start = turnOf(e.arc.start), sweep = turnOf(e.arc.end - e.arc.start) || 360;
    out[id] = { ...e, arc: { ...e.arc, start, end: +(start + sweep).toFixed(2) } };
  }
  return out;
}

/* A paint said two ways: a raw colour in either notation (rgb(255 255 255 / 0.9), rgba(255, 255, 255, 0.9)) is one
   colour, written one way; a linear gradient that states its angle is that angle, its transform (Figma's matrix,
   scaled by the box it was drawn in) said by it. */
function paint(x) {
  if (!x) return x;
  const one = (v) => {
    if (typeof v === 'string') { if (!/^rgba?\(/i.test(v)) return v; const c = parseColour(v); return c ? `rgb(${c[0]} ${c[1]} ${c[2]} / ${+(+c[3]).toFixed(3)})` : v; }
    if (Array.isArray(v)) return v.map(one);
    if (v && typeof v === 'object') {
      const o = Object.fromEntries(Object.entries(v).map(([k, w]) => [k, one(w)]));
      if (o.type === 'GRADIENT_LINEAR' && o.angle != null) delete o.transform;
      // (a radial one, its ellipse in percentages of the box, as CSS says it and reads it back: rules.mjs radialOf)
      if (o.type === 'GRADIENT_RADIAL' && radialOf(o.transform)) { o.ellipse = radialOf(o.transform); delete o.transform; }
      return o;
    }
    return v;
  };
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) if (e && (e.background != null || (e.border && typeof e.border === 'object' && e.border.color != null))) out[id] = { ...e, ...(e.background != null && { background: one(e.background) }), ...(e.border && typeof e.border === 'object' && e.border.color != null && { border: { ...e.border, color: one(e.border.color) } }) };
  return out;
}

/* A stroke of no width on every side draws nothing (Figma's individual stroke weights all 0): no stroke, on both sides, as
   a reading reads none there. Tested by test-to-figma.mjs. */
function unstroked(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    const b = e && e.border;
    if (b && typeof b === 'object' && b.sides && Object.values(b.sides).every((w) => w === 0) && !(b.width > 0)) { const { border: _, ...rest } = e; out[id] = rest; }
  }
  return out;
}

/* A text's words with a space at either end: HTML collapses it (css-text-3 §4.1.1, white-space: normal), so code shows
   the words alone. Compared trimmed, on both sides; a space inside the words still counts. */
function words(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) if (e && e.kind === 'text' && typeof e.content === 'string' && e.content !== e.content.trim()) out[id] = { ...e, content: e.content.trim() };
  return out;
}


/* An icon's size, said two ways: Figma takes the variant of its set at that size (with Size "20"), code sets the width
   (20). Compared as the size: a Size that is the instance's own width and height goes, so the width says it. */
function iconSize(x) {
  if (!x) return x;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    if (!e || e.kind !== 'instance' || !e.with || e.with.Size === undefined || String(e.width) !== String(e.with.Size) || String(e.height) !== String(e.with.Size)) continue;
    const { Size, ...rest } = e.with;
    const { with: _, ...bare } = e;
    out[id] = Object.keys(rest).length ? { ...bare, with: rest } : bare;
  }
  return out;
}


/* A part the library keeps inside a placed instance and the drawn side does not hold: a reading keeps a layer inside a
   placed component only where it differs from that component's own there (derive's ownInsides, from-code's alike), so
   to it the part is its component's own at the instance's props, and is compared as that, field by field: an override
   the library states there is a row of that field (a look code leaves to the component's own sheet, eval's leftToCode),
   never the whole part missing. An instance the drawn side places above it, its library held, says what it
   draws there (the outermost that holds it); a part with no such instance above it, one none of them draws (or draws
   as another kind or component), or one inside an instance the library keeps whole, stays missing. Only the
   drawn side is filled: a part the library lacks may be one its instance hides. Tested by test-to-figma.mjs. */
/* The instances a contract keeps whole: derive's wholeHosts, the one source from-code's reading keeps them by. */
export const wholeHosts = (contract, mains) => req('./derive.cjs').wholeHosts(contract, mains);

/* A layer inside a placed instance whose variable modes are its component's part's there, said without them: the walk
   records a placed layer's modes only where overridden, and derive leaves a reading's equal ones out alike, so a side that
   says the component's own (a layer filled from its component, ownInPlaced) and one that leaves them unsaid are the same.
   Its nearest placed instance the library holds decides; an instance's own modes stay, as derive keeps them. Tested by
   test-to-figma.mjs. */
export function ownModes(side, mains) {
  if (!mains || !side) return side;
  const { placedAs, placedMatch } = req('./derive.cjs');
  const out = { ...side }, seen = new Map();
  for (const [id, e] of Object.entries(side)) {
    if (!e || e.kind === 'instance' || !e.modes || !id.includes('/')) continue;
    const segs = id.split('/');
    for (let i = segs.length - 1; i > 0; i--) {
      const h = segs.slice(0, i).join('/'), he = side[h], m = he && he.kind === 'instance' && he.component && mains(he.component, he.key);
      if (!m) continue;
      // (its layers matched to its component's parts as derive matches them, placedMatch: a layer the instance names or
      // places otherwise is still that part)
      if (!seen.has(h)) { const { M } = placedAs(side, h, m, mains); seen.set(h, { M, match: placedMatch(M, Object.fromEntries(Object.keys(side).filter((k) => k.startsWith(`${h}/`)).map((k) => [k.slice(h.length + 1), side[k]]))) }); }
      const { M, match } = seen.get(h), x = M[match[id.slice(h.length + 1)]];
      if (x && req('../tokens/modes.cjs').sameModes(x.modes, e.modes)) { const { modes: _, modeIn: __, ...rest } = e; out[id] = rest; }
      break;
    }
  }
  return out;
}

// (`byPlace`: the drawn side names no layer (a reading from code), so a part the library names otherwise than its
// component (the instance's own name, kept as an override: derive's own, figma-fact:swap-keeps-layer-name) is its
// component's part at its place, filled under the library's name: a name is no fact code can say)
/* A component's direct part `x`, by its constraints, at the size the instance `h` in `side` resizes it to from the
   component's root `root`: scale by the ratio, stretch by the difference; { } where a size is not known or none moves.
   The instance's size is the one it states, else the room between the insets a stretch places it at in a parent of a
   stated size. Only a direct part (its parent the root): a deeper one is resized by its own parent, which this does not
   follow. Nor one in an auto layout flow: Figma ignores the constraints of a child an auto layout root places, only an
   absolutely placed one keeps them. */
function resized(x, side, h, root) {
  const e = side[h] || {}, out = {};
  if (root.layout && root.layout.direction && x.position !== 'absolute') return out;
  for (const [k, axis, a, b] of [['width', 'horizontal', 'x', 'end'], ['height', 'vertical', 'y', 'bottom']]) {
    const c = ((x.constraints || {})[axis]), own = root[k], up = side[e.parent || 'root'] || {}, at = e.absolute || {};
    const size = typeof e[k] === 'number' ? e[k] : (e.constraints || {})[axis] === 'stretch' && typeof at[a] === 'number' && typeof at[b] === 'number' && typeof up[k] === 'number' ? up[k] - at[a] - at[b] : null;
    // (a part the component pins to both edges of its root states no size of its own: its size is the root's between its
    // insets, the number the walk records it at, Figma laying it out so; the same where the instance draws it at the
    // component's own size, said then as the component's)
    const pin = x.absolute || {}, xk = typeof x[k] === 'number' ? x[k] : c === 'stretch' && typeof own === 'number' && typeof pin[a] === 'number' && typeof pin[b] === 'number' ? +(own - pin[a] - pin[b]).toFixed(2) : null;
    if (xk == null || typeof own !== 'number' || !own || size == null) continue;
    if (size === own) { if (typeof x[k] !== 'number') out[k] = xk; continue; }
    if (c === 'scale') out[k] = +(xk * size / own).toFixed(2);
    else if (c === 'stretch') out[k] = +(xk + size - own).toFixed(2);
  }
  return out;
}

/* A part `rel` of a placed component's anatomy `M` (placedAs, the instance `h` in `side`, of `m`) that sits inside a
   drawing, `m` itself or one placed in it (an instance of a component of boxes and graphics alone, to-code isDrawing: a 16 icon swapped into an
   icon's 12 slot), at the box that drawing is placed at: its size as the drawing states it, each way by the box's share
   of the drawing's root, as the mark that draws it in code scales the whole drawing to its box (to-markup markSays: an
   SVG's viewBox scales its content so). The box as `side` states it, else as `M` does; { } where the part sits in no
   drawing, a size is not known, or the box is the drawing's own. From the drawing's own part, never `M`'s, so a scale
   placedAs gave a direct part of it is not taken twice. */
/* Corners `radii` ([x, y, radius] each) of a part drawn at `was`'s size, at `now`'s: scaled by the one ratio both ways
   (within 0.01 of a pixel), as Figma scales an instance's part (ownInPlaced); unscaled, as they are; scaled unevenly,
   undefined (a circular corner stretched is no one radius). */
function radiiScaled(radii, was, now) {
  const W = was.width, H = was.height, w = now.width, h = now.height;
  if (![W, H, w, h].every((n) => typeof n === 'number' && n > 0) || (Math.abs(w - W) <= 0.01 && Math.abs(h - H) <= 0.01)) return radii;
  const k = w / W;
  return Math.abs(k * H - h) > 0.01 ? undefined : radii.map((t) => (Array.isArray(t) ? t.map((n) => +(n * k).toFixed(2) + 0) : t));
}
function drawingAt(M, rel, h, side, mains, m) {
  let nk = null;
  for (let p = (M[rel] || {}).parent; p && p !== 'root'; p = (M[p] || {}).parent) if ((M[p] || {}).kind === 'instance') { nk = p; break; }
  const D = nk ? mains(M[nk].component, M[nk].key) : m, out = {};
  if (!D || !isDrawing(D)) return out;
  const own = (D.anatomy || {})[nk ? rel.slice(nk.length + 1) : rel], R = (D.anatomy || {}).root || {}, placed = side[nk ? `${h}/${nk}` : h] || {};
  // (only one no auto layout places: Figma ignores the constraints of a child an auto layout places, resized's limit)
  if (!own) return out;
  for (let p = own.parent || 'root'; p; p = p === 'root' ? null : ((D.anatomy || {})[p] || {}).parent || 'root') if ((((D.anatomy || {})[p] || {}).layout || {}).direction) return out;
  // (nor a way it, or a box above it in the drawing, holds otherwise than by scale: a box that keeps its size resizes
  // nothing in it, and no constraint stated is MIN, which the walk omits and which keeps the size, figma-fact
  // resize-moves-absolute-by-constraint)
  const chain = []; for (let x = own, k = nk ? rel.slice(nk.length + 1) : rel; x && k !== 'root'; k = x.parent || 'root', x = (D.anatomy || {})[k]) chain.push(x);
  const scales = { width: chain.every((x) => (x.constraints || {}).horizontal === 'scale'), height: chain.every((x) => (x.constraints || {}).vertical === 'scale') };
  for (const f of ['width', 'height']) {
    if (!scales[f]) continue;
    const box = typeof placed[f] === 'number' ? placed[f] : nk ? M[nk][f] : null;
    if (typeof box === 'number' && typeof R[f] === 'number' && R[f] && typeof own[f] === 'number' && box !== R[f]) out[f] = +(own[f] * box / R[f]).toFixed(6);
  }
  return out;
}

export function ownInPlaced(library, drawn, mains, whole = new Set(), { byPlace = false, opened = null, opaque = undefined } = {}) {
  if (!mains || !library || !drawn) return drawn;
  const { placedAs, atProps } = req('./derive.cjs');
  const out = { ...drawn }, seen = new Map();
  // (each part filled by place, by host: the library's path there to its component's key, so a part under it is looked
  // for under that key, the parts of a swapped-in icon its host colours, content/arrowRight/icon as content/icon/icon)
  const byPlaceAt = new Map();
  // (each part's fill an outer host overrides on a layer an inner swap replaced, the layer's name kept: carried onto it)
  const carried = new Map();
  // an instance whose insides the library keeps whole (it hides a layer, in any variant: `whole`, wholeHosts over the
  // whole contract) is one the reading keeps whole too (from-code's wholeIn): a part missing there is one code did
  // not draw, never filled
  let foldedLib = null; const folded = (l) => (foldedLib = foldedLib || glyph(l, mains, opened, opaque));
  const missing = Object.keys(library).filter((id) => id.includes('/') && !(id in drawn)).sort((x, y) => x.split('/').length - y.split('/').length);
  for (const id of missing) {
    const segs = id.split('/'), ups = segs.slice(0, -1).map((_, i) => segs.slice(0, i + 1).join('/'));
    if (ups.some((h) => whole.has(h))) continue;
    // (a lone glyph the library colours, inside an icon the drawn side colours itself, is that colour said on the icon, as
    // glyph() compares the two: never filled with its component's own colour beside it, an extra vector)
    const y0 = library[id], icon = drawn[y0.parent], lone = Object.keys(library).filter((k) => k.startsWith(`${y0.parent}/`)).length === 1;
    if (icon && icon.kind === 'instance' && icon.background != null && heldGlyph(library[y0.parent], y0, lone)) continue;
    // (nor one glyph() folds into its icon's colour on the library's side, a lone vector of an icon left closed that says
    // its box beside the colour: the drawn icon says that colour itself, and the glyph is its component's)
    if (icon && icon.kind === 'instance' && icon.background != null && lone && !(id in folded(library))) continue;
    // (one glyph() keeps for what it says beside its colour, a stroke, is filled as glyph() folds the library's: its colour
    // said on the icon, the drawn side's own, and in an icon left closed its box and drawing its component's, so only what
    // the library's glyph says beyond them is compared, never the component's own colour and box beside the icon's)
    const asFolded = icon && icon.kind === 'instance' && icon.background != null && lone && y0.kind === 'graphic' && typeof y0.background === 'string' && library[y0.parent] && library[y0.parent].background == null;
    // the outermost instance that draws the part wins, as Figma's outermost override does (an Item that restyles its
    // Head's label says that label, not Head's own); an inner one only where no outer one holds the part
    // (an inner one is taken at the props it is placed with, its `with` here, else as the outer one's own places it;
    // a prop neither states is its component's default: the limit, as derive's atProps reads one)
    for (const h of ups) {
      const e = out[h], m = e && e.kind === 'instance' && e.component && mains(e.component, e.key);
      if (!m) continue;
      // (a swap the drawn side states at the very value the library's same instance there states, its key beside it
      // (derive's withKeys), is that key: the design's own record of what that value names at this instance, as Figma's
      // swap property names its key (figma-fact:swap-property-names-its-key); a reading that draws the placed component
      // whole reads no child to key it by, and the swap's target is then the key's, never a bare value no part matches.
      // A value the library states otherwise, or keys nowhere, gives none: the part is compared, or left missing)
      if (!seen.has(h)) {
        const l = library[h], lk = (l && l.kind === 'instance' && (l.key && e.key ? l.key === e.key : String(l.component).toLowerCase() === String(e.component).toLowerCase()) && l.withKeys) || {};
        const add = Object.fromEntries(Object.entries(lk).filter(([f]) => !((e.withKeys || {})[f]) && (e.with || {})[f] != null && String((e.with || {})[f]) === String((l.with || {})[f])));
        seen.set(h, placedAs(Object.keys(add).length ? { ...out, [h]: { ...e, withKeys: { ...(e.withKeys || {}), ...add } } } : out, h, m, mains).M);
      }
      const M = seen.get(h), y = library[id], moved = byPlaceAt.get(h) || new Map();
      // (under a part filled by place, its path in the component: its key there, the rest of the path after it)
      const rel0 = id.slice(h.length + 1), from = [...moved.keys()].filter((p) => rel0.startsWith(`${p}/`)).sort((p, q) => q.length - p.length)[0];
      const rel = from ? `${moved.get(from)}${rel0.slice(from.length)}` : rel0;
      // (an instance between them drawn as another component than this one places there was swapped, and a swap replaces
      // its children with its new component's (figma-fact:swap-replaces-children): this one's part at that path is its own
      // component's, never the one drawn, so the inner one fills it. Which by key where both state one, else by name; a
      // library's table column's icon tile swapped for another tile, its box read at its cell's own tile's padding)
      // (one the drawn side misses is the library's there: a part under it is filled from neither, left missing)
      const other = (u) => { const p = M[u.slice(h.length + 1)], d = out[u] || library[u]; return !!p && !!d && p.kind === 'instance' && d.kind === 'instance' && (p.key && d.key ? p.key !== d.key : String(p.component).toLowerCase() !== String(d.component).toLowerCase()); };
      // (but a fill this one overrides on a layer there is kept on the
      // swapped-in one's layer of the same name, as Figma keeps an override across a swap where the layers' names match
      // (help.figma.com/hc/en-us/articles/360039150733), derive placedAs's own carry: carried onto the inner one's fill.
      // An app bar's leading icon colour, kept over its icon button's own after the button's icon was swapped)
      if (!from && ups.some((u) => u.length > h.length && other(u))) {
        // (an override: the outer one's fill there differs from what the nearest instance between them, the one that
        // places the swapped layer, draws there of its own; one equal to it says nothing of the outer one)
        const u = ups.filter((w) => w.length > h.length && other(w)).pop(), x0 = M[rel];
        const nm = (e, k) => (e && e.name != null ? e.name : k.split('/').pop());
        const v = ups.filter((w) => w.length > h.length && w.length < u.length && out[w] && out[w].kind === 'instance').pop();
        const vm = v && mains(out[v].component, out[v].key), own = vm ? (placedAs(out, v, vm, mains).M[id.slice(v.length + 1)] || null) : null;
        if (x0 && y && x0.kind === 'graphic' && y.kind === 'graphic' && x0.background !== undefined && nm(x0, rel) === nm(y, id) && own && own.kind === 'graphic'
          && (own.background !== x0.background || own.fillStyle !== x0.fillStyle) && !carried.has(id))
          carried.set(id, Object.fromEntries(['background', 'fillStyle', 'collections'].filter((k) => x0[k] !== undefined).map((k) => [k, x0[k]])));
        continue;
      }
      const upRel = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : 'root';
      // (only where the drawn side holds no layer of its own at that place: one it holds is that part, said its own way)
      const placedAt = byPlace && !M[rel] && y ? Object.keys(M).filter((mk) => mk !== 'root' && (M[mk].parent || 'root') === upRel && M[mk].kind === y.kind && (M[mk].order ?? 0) === (y.order ?? 0)) : [];
      const x = M[rel] || (placedAt.length === 1 && !(`${h}/${placedAt[0]}` in drawn) ? { ...M[placedAt[0]], ...(y.name != null && { name: y.name }) } : undefined);
      if (!x) continue;
      // (the same part: of its kind, and an instance of the same component, by key where both state one, else by name
      // (a swap derive's placedAs names as its value states it, Page, the library's instance of that key); another under that name stays missing, but
      // where an instance between them states a prop the outer one places it at otherwise: there the inner one draws it,
      // an app bar's leading icon button given Icon: account_circle drawing that icon, its swap applied)
      if (!(y && x.kind === y.kind && (x.kind !== 'instance' || (x.key && y.key ? x.key === y.key : String(x.component).toLowerCase() === String(y.component).toLowerCase())))) {
        // (only the prop of the inner one's component that swaps this part, or a part above it in that one)
        const restated = ups.filter((u) => u.length > h.length && out[u] && out[u].kind === 'instance').some((u) => {
          const um = mains(out[u].component, out[u].key), rel = id.slice(u.length + 1), w = (M[u.slice(h.length + 1)] || {}).with || {}, all = figmaNames(um && um.props);
          const names = Object.entries((um && um.props) || {}).filter(([, q]) => q.type === 'instance' && (q.swaps || []).some((sid) => rel === sid || rel.startsWith(`${sid}/`))).map(([pk, q]) => String(q.figma || pk));
          return Object.entries(out[u].with || {}).some(([k, v]) => names.includes(propNamed(all, k, true)) && k in w && String(w[k]) !== String(v));
        });
        if (restated) continue;
        break;
      }
      // and as an instance draws it: in a box with no auto layout it keeps no place nor constraints, which the
      // component's own contract states and no instance can override (figma-fact: no-nested-position-override; derive
      // keeps none there); one placed absolutely in an auto layout, or a glyph scaled both ways, keeps them
      const up = M[x.parent || 'root'] || {}, um = up.kind === 'instance' && mains(up.component, up.key);
      const flow = ((um ? atProps(um, up.with).root : up) || {}).layout;
      // (under the library's own path where its parts were found by place: its parent there)
      const f = { ...x, parent: from ? y.parent : !x.parent || x.parent === 'root' ? h : `${h}/${x.parent}` };
      if (!(flow && flow.direction)) delete f.absolute;
      // (a glyph's scale both ways kept only below another instance inside this one, left to that one's turn: a part whose
      // nearest instance is this one has its constraints, the component's own, left out as derive's inherit leaves them;
      // a library's dropdown chevron's Chevron--down, filled with a scale the library keeps none of)
      // (and only where the other side's layer states constraints: one that states none (derive's inherit left a glyph's
      // scale, its component's own, out at that instance's turn, a glyph in a box of a swapped-in icon kept for a colour)
      // is filled with none, else the fill read scale against none; a reading stating the scale keeps it)
      const nested = (() => { for (let p = x.parent; p && p !== 'root'; p = (M[p] || {}).parent) if ((M[p] || {}).kind === 'instance') return true; return false; })()
        && !!y && y.constraints !== undefined;
      if (!f.absolute && !(nested && f.constraints && f.constraints.horizontal === 'scale' && f.constraints.vertical === 'scale')) delete f.constraints;
      // (nor a vector's paths, which the walk records inside no instance (derive's ownInsides holds its layers without
      // them): the library's part stating none says nothing of them)
      if (f.paths && !y.paths) delete f.paths;
      if (f.vertexRadii && !y.vertexRadii) delete f.vertexRadii;
      // (a direct part of the component that scales or stretches with it is the size Figma resizes it to in the instance,
      // as the walk records it: the instance's size, stated or between the insets it is stretched by, against the
      // component's own)
      // (else, one inside a drawing placed at another box than its own, this one or one placed in it: drawingAt)
      { const r = !x.parent || x.parent === 'root' ? resized(x, out, h, atProps(m, out[h].with || {}).root || m.anatomy.root || {}) : {};
        // (each way: what resized says, a constraint's own size, wins; drawingAt fills the way it leaves unsaid)
        Object.assign(f, drawingAt(M, rel, h, out, mains, m), r); }
      // (a vector's corners rounded vertex by vertex, scaled evenly with it, in the instance's pixels, as the walk records
      // a scaled instance's part: a 14 by 24 flag's [14, 0, 2] at 10.5 by 18 walks [10.5, 0, 1.5]; unevenly, no one
      // radius, left out: rules.mjs maskScale)
      if (f.vertexRadii) { const vr = radiiScaled(f.vertexRadii, x, f); if (vr) f.vertexRadii = vr; else delete f.vertexRadii; }
      if (asFolded) { delete f.background; delete f.fillStyle; delete f.collections; if (opened && !opened.has(y0.parent)) for (const k of Object.keys(f)) if (GLYPH_BOX.has(k) || GLYPH_DRAWING.has(k)) delete f[k]; }
      if (carried.has(id) && f.kind === 'graphic' && !asFolded) Object.assign(f, carried.get(id));
      out[id] = f;
      if (!M[rel]) byPlaceAt.set(h, moved.set(rel0, placedAt[0]));
      break;
    }
  }
  // and a part both sides hold there whose look field the drawn side leaves unsaid: a reading says a field of a layer
  // inside a placed component only where this component writes it, so unsaid it is that component's own there, compared
  // as that (a focus ring's stroke and corners its placed radio icon draws, kept on the design's side beside a place of
  // its own): the outermost instance that holds the part, as above. Only a nested instance in an instance kept whole: a
  // reading reads every other layer there as drawn, but a nested instance's styling still only where this component
  // writes it (from-code's INSTANCE_CSS)
  const LOOKS = ['layout', 'radius', 'background', 'border', 'shadow', 'overflow', 'opacity'], theirs = new Map();
  const SIZES = ['width', 'height'];
  for (const id of Object.keys(library).filter((k) => k.includes('/') && k in drawn && drawn[k] && library[k] && (LOOKS.some((f) => library[k][f] !== undefined && drawn[k][f] === undefined) || SIZES.some((f) => typeof library[k][f] === 'number' && drawn[k][f] === undefined)))) {
    const segs = id.split('/'), ups = segs.slice(0, -1).map((_, i) => segs.slice(0, i + 1).join('/'));
    if (library[id].kind !== 'instance' && ups.some((h) => whole.has(h))) continue;
    // (at the props the library places it with: where the reading's differ, that is a row of its own)
    for (const h of ups) {
      const e = library[h], m = e && e.kind === 'instance' && e.component && mains(e.component, e.key);
      if (!m) continue;
      if (!theirs.has(h)) theirs.set(h, placedAs(library, h, m, mains).M);
      const x = theirs.get(h)[id.slice(h.length + 1)], y = library[id];
      if (!x) continue;
      if (x.kind === y.kind && (x.kind !== 'instance' || (x.key && y.key ? x.key === y.key : String(x.component).toLowerCase() === String(y.component).toLowerCase()))) {
        const f = { ...out[id] };
        for (const k of LOOKS) if (y[k] !== undefined && f[k] === undefined && x[k] !== undefined) f[k] = x[k];
        // (and a size, where the part is the component's direct one: its own at the instance's size, as Figma resizes it)
        if (!x.parent || x.parent === 'root') for (const [k, v] of Object.entries(resized(x, library, h, atProps(m, library[h].with || {}).root || (m.anatomy || {}).root || {}))) if (typeof y[k] === 'number' && f[k] === undefined) f[k] = v;
        out[id] = f;
      }
      break;
    }
  }
  return out;
}

/* A placed instance's prop at its own component's default is that prop unstated: the library's contract states every
   prop of an instance, a reading only the ones it reads. `mains` is derive's byComponentName (name → contract, a
   name two components share none, as the pipeline resolves them); a prop is
   dropped from `with` where it equals the main's default (its code word or Figma's), on both sides alike. */
function atDefault(x, mains) {
  if (!x || !mains) return x;
  const low = (v) => String(v).toLowerCase();
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    const main = e && e.kind === 'instance' && e.with && mains(e.component, e.key);
    if (!main) continue;
    const byFigma = Object.fromEntries(Object.values(main.props || {}).map((q) => [low(q.figma || ''), q]));
    // (a swap with no layer it swaps, none swapped by it, at any props; and none drawn inside this instance here, where the
    // design would say what it swapped in, compared as such: one at a layer another of its props swaps is that prop's, a
    // shortcut's first icon its Icon 1's, and says nothing of this swap)
    // (every copy of a layer, the base's and each variant's add of it: one id a variant adds again keeps the base's tie)
    const drawsOf = [main.anatomy || {}, ...(main.variants || []).map((v) => v.add || {})];
    const layers = drawsOf.flatMap((a) => Object.values(a)).filter(Boolean);
    const copiesOf = (rel) => drawsOf.map((a) => a[rel]).filter(Boolean);
    const another = (rel, key) => Object.entries(main.props || {}).some(([k2, q2]) => k2 !== key && (q2.swaps || []).includes(rel)) || copiesOf(rel).some((y) => y.swappedBy && y.swappedBy !== key);
    // (only where the library's snapshot records what its props drive, `mains.linked`: an older one records it for none)
    const swapsNothing = (q, key) => mains.linked !== false && !(q.swaps || []).length && !layers.some((y) => y.swappedBy === key)
      && !(main.variants || []).some((v) => Object.entries(v.set || {}).some(([sk, y]) => sk.endsWith('.swappedBy') && y === key))
      && !Object.entries(x).some(([k, y]) => k.startsWith(`${id}/`) && y && y.kind === 'instance' && !another(k.slice(id.length + 1), key));
    const onNothing = new Set();
    const rest = Object.fromEntries(Object.entries(e.with).filter(([k, v]) => {
      const q = byFigma[low(k)];
      // a swap at the icon its component draws there (Icon (16): house where the part is Icon/house) is its default too
      if (q && q.type === 'instance' && q.default === undefined) {
        // the icon the main draws there at the instance's own props; a part those props hide, the one any variant draws
        const part = (q.swaps || [])[0], M = part && req('./derive.cjs').atProps(main, e.with);
        const key = Object.keys(main.props).find((kk) => main.props[kk] === q);
        // a swap that drives no layer draws nothing, whatever it names: an override on nothing, which no code can say
        if (swapsNothing(q, key)) { onNothing.add(k); return false; }
        // (a layer said to be its own at these props is the one it drives)
        const mine = (q.swaps || []).filter((sp) => M[sp] && M[sp].swappedBy === key);
        // a swap another prop drives the layer for at these props (Icon (20) on a button drawn at xs, whose icon Icon (16)
        // swaps) draws nothing: Figma keeps its override, which no code can say
        if (!mine.length && part && M[part] && M[part].swappedBy && M[part].swappedBy !== key) { onNothing.add(k); return false; }
        // (a swap the design ties to several layers, none of them said to be its alone: the icon any of them draws there,
        // as which layer it drives at these props is the design's own tie, no value code reads back; a later layer only
        // as drawn at these props)
        const first = part && ((M[part] || {}).component || ([main.anatomy || {}, ...(main.variants || []).map((w) => w.add || {})].map((a) => a[part]).find((y) => y && y.component) || {}).component);
        const drawn = mine.length ? mine.map((sp) => M[sp].component)
          : [first, ...(q.swaps || []).slice(1).filter((sp) => !(M[sp] && M[sp].swappedBy && M[sp].swappedBy !== key)).map((sp) => (M[sp] || {}).component)];
        return !drawn.filter(Boolean).length || !drawn.filter(Boolean).some((d) => low(d) === low(v) || low(d).endsWith(`/${low(v)}`));
      }
      // a text prop none of whose layers is drawn at the instance's props (a select's placeholder at hydrate, where it
      // shows the value it holds) shows nothing: an override on nothing, which no code can say. Only where each of its
      // layers is one its component holds somewhere, so not drawn there is known. Not drawn is a variant's `remove` alone,
      // expand's: the snapshot keeps no hidden layer (the walk records a variant's visible layers, and derive says one
      // hidden there as removed), so a contract has no other way to say it
      if (q && q.type === 'string' && mains.linked !== false && (q.sets || []).length && q.sets.every((l) => copiesOf(l).length)) {
        const M = req('./derive.cjs').atProps(main, e.with);
        if (!q.sets.some((l) => M[l])) return false;
      }
      if (!q || q.default === undefined) return true;
      const words = [q.default, (q.figmaValues || [])[(q.values || []).indexOf(q.default)]].filter((w) => w !== undefined).map(low);
      // a word of an option is one in any case; a text's words are its own
      return q.type === 'enum' || q.type === 'boolean' ? !words.includes(low(v)) : String(v) !== String(q.default);
    }));
    // (a swap that draws nothing takes its key with it, derive's withKeys: the key says by key what its value says, so a
    // reading that keys such a swap by the glyph another swap draws inside says no more of it than its value does; a swap
    // at its default keeps its key, which still tells two components of one name apart)
    const { with: _, ...bare } = e;
    if (onNothing.size && e.withKeys && typeof e.withKeys === 'object') {
      const keys = Object.fromEntries(Object.entries(e.withKeys).filter(([k]) => !onNothing.has(k)));
      if (Object.keys(keys).length) bare.withKeys = keys; else delete bare.withKeys;
    }
    out[id] = Object.keys(rest).length ? { ...bare, with: rest } : bare;
  }
  return out;
}

/* A vector's paths as Chrome serves a computed clip-path: each number held as a 32-bit float, then written at six
   significant digits (probed 2026-12-10: path("M 75 2.454481 … 1234.56789 …") read back as path("M 75 2.45448 …
   1234.57 …"), and 6.470905, the float 6.4709048, as 6.4709). A number already served so is unchanged. */
const pathsAsServed = (paths) => paths.map((p) => (p && typeof p.data === 'string' ? { ...p, data: p.data.replace(/-?\d*\.?\d+(e[-+]?\d+)?/gi, (x) => String(+Math.fround(+x).toPrecision(6))) } : p));
// a field the contract holds in px: a corner, a size and its limits, a gap either way, a side's padding, a place, a
// stroke's, an outline's offset or a shadow's width (roundTrip holds such a number a browser read to its two decimals: sameAsRead)
const PX_FIELD = /(^|\.)(radius|topLeft|topRight|bottomRight|bottomLeft|width|height|minWidth|maxWidth|minHeight|maxHeight|gap|crossGap|offset|top|end|bottom|start|x|y|blur|spread|weight)$/;

/* An effect's layers with its blurs after its shadows, the shadows in their order, then a layer blur, then a background
   blur: the one order code can hold them in (css.mjs writes a blur as its own property). Tested by test-from-code.mjs. */
export const blursLast = (ls) => [...ls.filter((l) => !/_BLUR$/.test((l && l.type) || '')), ...ls.filter((l) => l && l.type === 'LAYER_BLUR'), ...ls.filter((l) => l && l.type === 'BACKGROUND_BLUR')];
/* A token's value at a part, for the compare to hold a raw value to (roundTrip's `tokens`, the snapshot's tokens.json):
   the value the token holds in the mode in force there (the nearest of the part and its parents in `A`, the design
   expanded at the combination, that sets its collection's axis, `modes` as derive keys them, tokens/modes.cjs; none
   set, the collection's default mode, Figma's defaultModeId as the snapshot records it). Undefined where that is not
   stated: a name no collection holds, a mode no collection names, no default mode recorded, or several collections
   holding the name at different values there. Tested by test-to-figma.mjs. */
const axesSeen = new WeakMap();
export function tokenValueAt(tokens, name, A, id) {
  const MODES = req('../tokens/modes.cjs'), cols = Object.entries((tokens && tokens.collections) || {});
  // (the axes once per tokens file)
  if (tokens && !axesSeen.has(tokens)) axesSeen.set(tokens, MODES.axesOfTokens(tokens));
  const axes = (tokens && axesSeen.get(tokens)) || [];
  const vals = new Set();
  for (const [k, c] of cols) {
    const cname = k, held = Object.values(c.values || {}).some((m) => m && name in m);
    if (!held) continue;
    const axis = axes.find((a) => (a.names || []).includes(cname)) || axes.find((a) => a.members.includes(MODES.slug(cname)));
    let mode;
    for (let at = id, n = 0; at != null && A && A[at] && n < 64 && mode === undefined; at = A[at].parent, n++) {
      const set = axis && A[at].modes && typeof A[at].modes === 'object' ? A[at].modes[axis.key] : undefined;
      // (an axis several collections share: the one the layer sets it on, its `modeIn` (derive.cjs); another's mode is not this one's)
      const on = A[at].modeIn && typeof A[at].modeIn === 'object' ? A[at].modeIn[axis && axis.key] : undefined;
      if (typeof set === 'string' && set !== CLEARED && (on === undefined || on === cname)) { const ms = (c.modes || []).filter((m) => MODES.slug(m) === set); mode = ms.length === 1 ? ms[0] : null; }
    }
    // (none set: the collection's default mode, Figma's defaultModeId as the snapshot records it, which the token build writes
    // on :root; a collection of one mode has that one as its default, Figma's every collection having one)
    if (mode === undefined) mode = (c.modes || []).includes(c.defaultMode) ? c.defaultMode : (c.modes || []).length === 1 ? c.modes[0] : null;
    const v = mode == null ? undefined : ((c.values || {})[mode] || {})[name];
    if (v === undefined) return undefined;
    vals.add(JSON.stringify(v));
  }
  return vals.size === 1 ? JSON.parse([...vals][0]) : undefined;
}

/* A design's layer inside an instance it keeps open (derive's `open`: one mains did not resolve when derived, its layers
   stated as walked, never cut to their overrides) that states no fill has none, as to-figma draws it (unpaintOpen clears
   its component's): said `none` where its component's own part there has one, so a reading of no fill is the same and
   one of the component's colour a difference. Its part by the same path in the component at the instance's props. A
   reading from code, or a design keeping nothing open, is returned as is. Its limit: only the base anatomy's layers and
   those a variant adds (`v.add`), each held to its component at the base instance's props (its `with` there); a
   variant that sets the instance's props (`<id>.with`) or a layer's fill (`set`) is not asked again at that variant, so
   a part its component fills only at such props reads as the design states it, unchanged. Tested by test-to-figma.mjs. */
function openUnpainted(contract, mains) {
  if (!mains || !contract || !contract.open || (contract.code || {}).from) return contract;
  const { atProps } = req('./derive.cjs');
  const fill = (anat, all) => {
    let out = null;
    for (const [id, e] of Object.entries(anat || {})) {
      if (!e || !id.includes('/') || e.kind === 'instance' || e.kind === 'text' || e.background != null || e.fillStyle != null) continue;
      const segs = id.split('/');
      for (let i = segs.length - 1; i > 0; i--) {
        const h = segs.slice(0, i).join('/'), he = all[h];
        if (!he || he.kind !== 'instance') continue;
        if (!(contract.open[h] || []).includes(he.key ? `${he.component}#${he.key}` : he.component)) break;
        const m = mains(he.component, he.key), own = m && (atProps(m, he.with || {}) || {})[segs.slice(i).join('/')];
        if (own && own.background != null && own.background !== 'none') (out = out || { ...anat })[id] = { ...e, background: 'none' };
        break;
      }
    }
    return out || anat;
  };
  const all = everyLayer(contract);
  const anatomy = fill(contract.anatomy, all);
  const variants = (contract.variants || []).map((v) => (v.add ? (() => { const add = fill(v.add, all); return add === v.add ? v : { ...v, add }; })() : v));
  return anatomy === contract.anatomy && variants.every((v, i) => v === contract.variants[i]) ? contract : { ...contract, anatomy, variants };
}

export function roundTrip(library, drawn, { limit = Infinity, mains = null, layoutUnit = false, pointerFrom = null, whens = false, opened = null, belowZero: below = undefined, settings = undefined, tokens = null, libraryRelease = undefined } = {}) {
  const design = library.code?.from !== 'code';
  // (the walk that recorded no literal text's size and face, geometry.mjs's own line; a release not told excuses nothing)
  const sizeless = libraryRelease !== undefined && (!libraryRelease || req('../snapshot/spec.cjs').versionLess(libraryRelease, '0.82.0'));
  // (the texts whose colour runs the markup cannot carry, which a browser's reading does not hold: counted and said,
  // never compared, never silent)
  const runsUnread = new Set(), farOnce = new Set(), restated = new Map(), uncarriedMemo = new Map(), runsLibrary = library;
  const uncarried = (id) => { if (!uncarriedMemo.has(id)) uncarriedMemo.set(id, runsUncarried(runsLibrary, id, ringSettings || undefined)); return uncarriedMemo.get(id); };
  // (the library's settings, which name its focus state: as given, else those the library or the pointer's contract carries)
  const ringSettings = settings ?? [library, pointerFrom].map((x) => x && x[Symbol.for('toolkit.librarySettings')]).find(Boolean);
  // (the gap tokens below 0, rules.mjs belowZero: as given, else the settings the library or the contract the pointer
  // states come from carries; a reading parsed from JSON, the second leg's library, carries none)
  const belowNames = below ?? ([library, pointerFrom].map((x) => x && x[Symbol.for('toolkit.librarySettings')]).find(Boolean) || {}).belowZero;
  library = openUnpainted(figmaSide(library), mains); drawn = figmaSide(drawn);
  const rows = new Map();
  let adds = 0; // every row added, a repeat too (diff reads it to tell whether a component differed)
  // (a row found only where pointer states' variants, a hover's or a focus's, alone set that field says so, `pointer`, where
  // one side is a browser's reading: what such a variant draws no markup holds, eval's leftToCode)
  // (and, for such a row, what the design holds at rest there, `rest`: the same combination with each pointer state at
  // its rest, as the markup draws it, which holds no pointer state; the reading's own value where it is that rest at
  // every combination the row was found in, as diff() holds two values the same, else the one rest there, else none.
  // eval's gapOf excuses the row only where the reading drew it)
  // (and, asked `whens`, the combinations each row was found in, the design's, so eval's gapOf holds a row to what code is
  // entitled to there, never at some other combination)
  let byPointer = () => false, restAt = () => [null, false], probe = null, comboNow = null;
  // (the design at the combination being compared, for the mode a token is held at: tokenValueAt; and the places a raw value
  // was held to the design's token by value, counted)
  let anatNow = null; const byValue = new Set();
  // (a colour with no alpha below 1: a raw one as written, a token at its value in the mode in force there (tokenValueAt);
  // a token with no tokens given, or no value stated there, is not known opaque)
  const opaque = (c, id) => { const v = /^(#|rgba?\()/i.test(c) ? c : tokens && anatNow ? tokenValueAt(tokens, c, anatNow, id) : undefined; const p = typeof v === 'string' && parseColour(v); return !!p && p[3] === 1; };
  const add = (at, a, b) => { if (probe) { probe.n++; return; } adds++; if (whens && comboNow) { const k0 = JSON.stringify([at, a, b]), r0 = rows.get(k0); if (r0) { if (r0.whens.at(-1) !== comboNow) r0.whens.push(comboNow); } else rows.set(k0, { at, library: a ?? null, drawn: b ?? null, in: 0, pointer: true, rests: new Set(), drawnAtRest: true, whens: [comboNow] }); } const k = JSON.stringify([at, a, b]); const r = rows.get(k) || { at, library: a ?? null, drawn: b ?? null, in: 0, pointer: true, rests: new Set(), drawnAtRest: true }; r.in++; r.pointer = r.pointer && byPointer(at); if (r.pointer) { const [key, same] = restAt(at, b); r.rests.add(key); r.drawnAtRest &&= same; } rows.set(k, r); };
  // (whether diff() holds two values the same at a place: it runs adding nothing)
  const sameAt = (a, b, at) => { const was = probe; probe = { n: 0 }; try { diff(a, b, at); return probe.n === 0; } finally { probe = was; } };
  const diff = (a, b, at) => {
    if (JSON.stringify(a) === JSON.stringify(b)) return;
    // a placed instance's key is which component it is, compared only where both sides hold one (a reading from code
    // may hold none): two that differ are two components of one name
    if (/^[^.]+\.key$/.test(at) && (a == null || b == null)) return;
    // (and the keys of its swaps, derive's withKeys, alike: which component each swap puts in, by key, where both say)
    if (/^[^.]+\.withKeys(\.[^.]+)?$/.test(at) && (a == null || b == null)) return;
    // whether a nested instance is exposed is the Figma component's API, which a reading from code does not hold:
    // never compared
    if (/^[^.]+\.exposed$/.test(at)) return;
    // which collection a bound name came from (snapshot 0.96.0) is how code names the token, read from the library's own
    // file: a drawing in another file or a reading from code holds none, and the value bound is compared by its name
    if (/^[^.]+\.collections(\.|$)/.test(at)) return;
    // a corner's smoothing is the design's alone, CSS writes none (capabilities.json corner-smoothing, figma-only): where one
    // side is a browser's reading (`layoutUnit`), it is never compared, a row on neither side of the counts
    if (layoutUnit && /^[^.]+\.smoothing$/.test(at)) return;
    // a colour style, a fill's or a stroke's, is Figma's alone: where one side is a browser's reading (`layoutUnit`), it is not held to one
    if (layoutUnit && /^[^.]+\.(fillStyle|border\.strokeStyle)$/.test(at)) return;
    // a text's colour runs (the walk's fillRanges; code's data-run spans, from-code runsAsDrawn): run by run, each field
    // as any is (a raw colour in any spelling); a run's colour style is Figma's alone, never held to on a browser's reading
    if (/^[^.]+\.colorRanges$/.test(at) && Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
      const own = (r) => (layoutUnit && r && typeof r === 'object' ? Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'fillStyle')) : r);
      a.forEach((x, i) => diff(own(x), own(b[i]), `${at}.${i}`)); return;
    }
    // fills stacked (a box's background layers, a text's colour layers), one by one, as many on each side: each layer a
    // colour in any spelling as a single fill is, never the list's text (Figma's #d9d9d9 under a token, read rgba(217, 217, 217, 1))
    if (/^[^.]+\.(color|background)$/.test(at) && Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.length > 1) { a.forEach((x, i) => diff(x, b[i], `${at}.${i}`)); return; }
    // another library component, named in the drawing's file by its set alone (house): the library's stored name
    // carries the path it sits under in its own file (Icon/house), which no other file can read
    // a placed instance's prop at a boolean word is that boolean in any spelling: the design's variant says true where a
    // reading from code names the axis True (to-markup's word for a boolean axis), or a boolean prop says true itself
    // a place a browser lays out in its own unit, 1/64 px (Blink's LayoutUnit, FixedPoint<6>: chromium
    // third_party/blink/renderer/platform/geometry/layout_unit.h), read back to two decimals: within that unit, the same place
    // (only where one side is a browser's reading, `layoutUnit`: Figma's own numbers are exact)
    // (the room about a centred part sums two such places: within two units; so does a far edge, which a browser gives as the
    // parent less the near offset and the size, each snapped to the unit: up to two off, as 38.875 read 38.91 on a part scaled with its parent)
    // (and so is an element's size the browser lays out: a mark drawn 8.65 wide is 553/64 px, read 8.64)
    if (layoutUnit && /(\.absolute\.(x|y|end|bottom|xFromCentre|yFromCentre|xRoom|yRoom)|^[^.]+\.(width|height))$/.test(at) && typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= (/(Room|\.absolute\.(end|bottom))$/.test(at) ? 2 : 1) / 64 + 0.005) return;
    // and any size in px a browser's reading gives, which it reads to two decimals (from-code's px): within half its last
    // digit, the same (a corner Figma stores as 7.800317, read 7.8); never an opacity, read as it is
    // (and a turn, which from-code's unturn reads to two decimals too: the walk's -90.000003 is a browser's -90)
    if (layoutUnit && (PX_FIELD.test(at) || /(^|\.)rotation$/.test(at)) && sameAsRead(a, b)) return;
    // a vector's paths a browser serialises at six significant digits (Chrome's computed clip-path: 2.454481 is
    // 2.45448, 1234.56789 is 1234.57), which from-code reads as written: the reading the same where it is exactly the
    // library's served so, the commands as they are; one read at finer digits (a mask's, as written) is held to them
    if (layoutUnit && /(^|\.)paths$/.test(at) && Array.isArray(a) && Array.isArray(b) && JSON.stringify(pathsAsServed(a)) === JSON.stringify(b)) return;
    // an effect with no style, its layers in order: each compared field by field (a colour in any spelling, a px to its read)
    // (a blur beside the shadows in any order: CSS draws it in its own property, filter or backdrop-filter, which keeps no
    // order with box-shadow's layers, so code holds none; the shadows in theirs, then a layer blur, then a background one)
    if (/(^|\.)shadow\.layers$/.test(at) && Array.isArray(a) && Array.isArray(b) && a.length === b.length) { const [ca, cb] = [a, b].map(blursLast); ca.forEach((x, i) => diff(x, cb[i], `${at}.${i}`)); return; }
    // a size the library holds at 0 is drawn at 0.01, the least the plugin API resizes to (@figma/plugin-typings
    // plugin-api.d.ts, LayoutMixin.resize: "Must be >= 0.01"): the same, on Figma's side only (a browser lays out a 0)
    if (!layoutUnit && /^[^.]+\.(width|height)$/.test(at) && a === 0 && b === 0.01) return;
    // a text of a walk that recorded no literal's face or size (`sizeless`) says `literal` alone,
    // no style and nothing more: a drawing of it in any values, with no style either, says all it can be held to (Figma's
    // side only: code that read a browser's default there is the very difference the snapshot records sizes to catch)
    if (!layoutUnit && sizeless && /^[^.]+\.typography$/.test(at) && a === 'literal' && (looksLikeValue(b) || (b && typeof b === 'object'))) return;
    // a raw colour in any spelling is that colour (Figma's #ae2a19, a browser's rgba(174, 42, 25, 1)): channel for channel
    const raw = (v) => typeof v === 'string' && /^(#|rgba?\()/i.test(v.trim()) && parseColour(v);
    if (raw(a) && raw(b) && JSON.stringify(raw(a)) === JSON.stringify(raw(b))) return;
    // a token one side names and a raw value the other reads (code that wrote the value, no var naming the token: from-code
    // keeps it raw, never names a token by value): held to the token's value in the mode in force there (tokenValueAt),
    // a colour channel for channel, a number as any is; the same, counted in `byValue`. A token whose value there is not
    // stated, or two token names, stay a row
    if (tokens && anatNow) {
      const named = (v) => typeof v === 'string' && !raw(v) && !looksLikeValue(v);
      const [t, v] = named(a) && (raw(b) || typeof b === 'number') ? [a, b] : named(b) && (raw(a) || typeof a === 'number') ? [b, a] : [];
      const held = t !== undefined && tokenValueAt(tokens, t, anatNow, at.split('.')[0]);
      // (a colour's alpha as both store it, a byte: Figma's 0.1216 is the 31/255 a browser serialises 0.12)
      const byte = (c) => c && [c[0], c[1], c[2], Math.round(c[3] * 255)].join();
      if (held !== undefined && (typeof v === 'number' ? typeof held === 'number' && (held === v || (layoutUnit && PX_FIELD.test(at) && sameAsRead(held, v))) : !!raw(held) && byte(raw(held)) === byte(raw(v)))) { if (!probe) byValue.add(at); return; }
      // (and a stroke's weight per side the code wrote raw, which derive's normalForm keeps as its sides alone, plain numbers
      // as Figma says a weight no variable binds, against a weight the other side binds per side: each side's token held to
      // that side's number the same way, the weight then compared no further; any side another, a row as before)
      if (/(^|\.)border$/.test(at) && a && b && typeof a === 'object' && typeof b === 'object') {
        const perSide = (x) => ['top', 'end', 'bottom', 'start'].map((k) => x.sides[k] ?? 0);
        const [w, s] = Array.isArray(a.width) && a.width.length === 4 && b.width === undefined && b.sides ? [a.width, perSide(b)] : Array.isArray(b.width) && b.width.length === 4 && a.width === undefined && a.sides ? [b.width, perSide(a)] : [];
        if (w && w.every((t, i) => t === s[i] || (typeof t === 'string' && tokenValueAt(tokens, t, anatNow, at.split('.')[0]) === s[i]))) {
          if (!probe) byValue.add(`${at}.width`);
          const { width: _a, ...ra } = a, { width: _b, ...rb } = b;
          diff(ra, rb, at); return;
        }
      }
    }
    const bool = (v) => (typeof v === 'boolean' ? v : typeof v === 'string' && /^(true|false)$/i.test(v) ? v.toLowerCase() === 'true' : undefined);
    if (/\.with\.[^.]+$/.test(at) && bool(a) !== undefined && bool(a) === bool(b)) return;
    if (/(^|\.)component$/.test(at) && typeof a === 'string' && typeof b === 'string' && !b.includes('/') && a.split('/').pop() === b) return;
    // a padding drawn in another value on every side the same way (a zero token drawn as 0 all round) is one difference,
    // one row at the padding; split per side only where its sides differ apart (report 871fe503)
    if (/(^|\.)layout\.padding$/.test(at) && a && b && typeof a === 'object' && typeof b === 'object') {
      const sides = ['top', 'end', 'bottom', 'start'], pair = (s) => JSON.stringify([a[s] ?? null, b[s] ?? null]);
      if (Object.keys({ ...a, ...b }).every((k) => sides.includes(k)) && sides.every((s) => pair(s) === pair('top')) && !sameAt(a.top ?? null, b.top ?? null, `${at}.top`)) { add(at, a.top, b.top); return; }
    }
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
      // (an instance's component before its key: where the components already differ, a key that differs with them is the
      // same difference, counted once)
      const ks = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort((x, y) => (y === 'component') - (x === 'component'));
      let other = false;
      // (a part the library places nowhere recorded here, placeUnrecorded: its place is no check, so the drawing's point,
      // which moves with each combination, the constraints it is read back from and a size its stretched insets give
      // are not compared; one row says it, the same at every combination, so it is counted once with the combinations it
      // holds in, never excused)
      // (only where that row is added: a drawing that says placeUnrecorded too is held as usual; the row names what it
      // leaves unchecked, a stretched size among it, in the same words at every combination, so it merges where the
      // constraints differ)
      const stretched = (k) => ((a.constraints || {})[k === 'width' ? 'horizontal' : 'vertical']) === 'stretch';
      const unplaced = !!(a.placeUnrecorded && (a.kind || b.kind)) && b.placeUnrecorded !== true;
      if (unplaced) add(at ? `${at}.placeUnrecorded` : 'placeUnrecorded', { placeUnrecorded: true, notChecked: ['absolute', 'constraints', 'a width or height its stretched insets give'] }, null);
      for (const k of ks) {
        if (k === 'key' && other) continue;
        // (a text's colour runs the markup cannot carry, to-code runsUncarried: on a prop's words, the caller's, or on words
        // a variant or a pointer state changes; code draws them in the text's one colour, to-markup's gap, so a browser's
        // reading holds none there: counted in notCompared, never a row, never silent)
        if (k === 'colorRanges' && layoutUnit && b[k] == null && uncarried(at)) { runsUnread.add(at); continue; }
        // (the collection a mode names, derive's modeIn: what the drawing sets it on, never a field the two readings are held to)
        if (k === 'modeIn') continue;
        // (the cursor the page gives any bare element of the part's kind, from-code bareCursor: a difference on neither side alone,
        // and what a cursor the other side states is held to where this one's part sets none of its own)
        if (k === 'elementCursor' && (a.kind || b.kind)) continue;
        if (k === 'cursor' && (a.kind || b.kind)) { diff(a[k] ?? a.elementCursor, b[k] ?? b.elementCursor, at ? `${at}.${k}` : k); continue; }
        // (a swap's key, derive's withKeys, where the swap's value itself differs (`with`, a row or a gap of its own, such
        // as an unexposed override the code cannot pass): the same difference, said once there, never again by its key)
        if (k === 'withKeys' && a[k] && b[k] && typeof a[k] === 'object' && typeof b[k] === 'object') {
          const moved = Object.keys({ ...a[k], ...b[k] }).filter((p) => a[k][p] !== b[k][p]);
          if (moved.length && moved.every((p) => JSON.stringify((a.with || {})[p] ?? null) !== JSON.stringify((b.with || {})[p] ?? null))) continue;
        }
        // (a slot's `filled`, derive's word from what the slot holds: those layers are compared themselves, so a fill
        // is never counted twice)
        if (k === 'filled' && (a.kind || b.kind) === 'slot') continue;
        if (unplaced && (['absolute', 'placeUnrecorded', 'constraints'].includes(k) || ((k === 'width' || k === 'height') && stretched(k)))) continue;
        // (a fill a browser's reading says none on a placed component of no known main, where the library records none: the
        // reader writes none for one the design never colours, from-code unstatedHere, and both draw nothing, rules
        // noPaintEither; never on Figma's own leg, where an unrecorded paint is the main's own, nor for a main either side's
        // name and key find, a review found)
        if (k === 'background' && layoutUnit && (a.kind || b.kind) === 'instance' && !(mains && ((a.component && mains(a.component, a.key)) || (b.component && mains(b.component, b.key)))) && noPaintEither(a[k], b[k])) continue;
        // (an instance's border stated `none` against a walk that records none there: the walk records an instance's own stroke
        // wherever it has one, so a drawing that cleared its component's stroke reads back as no border; Figma's own leg
        // only, where the paint rule above does not reach)
        if (k === 'border' && !layoutUnit && (a.kind || b.kind) === 'instance' && noPaintEither(a[k], b[k])) continue;
        // (a cross gap spaces a wrapping stack's lines: on a stack either side does not wrap it draws nothing there, and
        // the wrap row says the difference once; report cd3ae23b)
        if (k === 'crossGap' && /(^|\.)layout$/.test(at) && !(a.wrap === true && b.wrap === true)) continue;
        const before = adds;
        diff(a[k], b[k], at ? `${at}.${k}` : k);
        // (an element's own fields only, one with a kind: never a map of parts that names one `component`)
        if (k === 'component' && (a.kind || b.kind)) other = adds > before;
      }
    }
    else add(at, a, b);
  };
  const axes = Object.entries(library.props).filter(([, q]) => q.type === 'enum' || q.type === 'boolean').map(([k, q]) => [k, q.type === 'enum' ? q.values : [true, false]]);
  let combos = [{}];
  for (const [k, vs] of axes) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  // a combination the library does not draw (its `invalid`: a disabled button has no hover) has nothing to compare
  const notDrawn = (c) => (library.invalid || []).some((w) => Object.entries(w).every(([k, v]) => String(c[k]) === String(v)));
  const invalid = combos.filter(notDrawn).length; combos = combos.filter((c) => !notDrawn(c));
  // past the limit the rest are not compared, and said: a cut that is not said reads as the same
  const cut = Math.max(0, combos.length - limit); combos = combos.slice(0, limit);
  const whole = wholeHosts(library, mains), inTheirs = inWordsOf(library, drawn);
  // what each combination lists inside a host kept whole: a layer one of them leaves out is one the design hides there
  // (only a combination listing the host whole: one listing only its overrides left the rest out as its component's)
  // (a reading's equivalences only where the library is a reading from code, as derive cut it; worked out only where
  // some host is kept whole)
  const expanded = combos.map((c) => expand(library, { ...variantDefaults(library), ...c }));
  const listedWholeAt = expanded.map((A) => (mains && whole.size ? req('./derive.cjs').wholeIn(A, mains, { reading: !design }) : new Set()));
  const listed = new Map([...whole].map((h) => [h, expanded.map((A, i) => (listedWholeAt[i].has(h) ? Object.keys(A).filter((k) => k.startsWith(`${h}/`)) : [])).filter((ks) => ks.length).map((ks) => new Set(ks))]));
  const hidden = (h, k) => (listed.get(h) || []).some((ks) => !ks.has(k));
  // (the pointer states are `pointerFrom`'s, the design's, matched by Figma name and word: a reading held as the library on
  // the second leg names a state it forces, disabled among them, a pointer state of its own)
  // (by its Figma name exactly, and a pointer state by its value or its Figma word exactly, as eval's gapOf matches them:
  // never lowercased, no-guess audit row 87's leftover here)
  const P = pointerFrom || library, pq = (k) => { const q = library.props[k] || {}; return P === library ? q : Object.values(P.props || {}).find((d) => (d.figma || '') === (q.figma || k)) || {}; };
  const wordOf = (q, x) => { const i = (q.values || []).indexOf(x); return i >= 0 && Array.isArray(q.figmaValues) ? q.figmaValues[i] : undefined; };
  const pointerAt = (w) => Object.entries(w || {}).some(([k, v]) => { const q = pq(k); return q.role === 'interaction' && (q.pointer || []).some((x) => x === v || (wordOf(q, x) !== undefined && wordOf(q, x) === v)); });
  // (as expand() reads a variant's `when`: over the props' defaults, so one naming a prop no axis varies still applies)
  const defaults = variantDefaults(library);
  const applies = (w, c) => Object.entries(w || {}).every(([k, v]) => String({ ...defaults, ...c }[k]) === String(v));
  for (const [i, c] of combos.entries()) {
    comboNow = c;
    const theirs = inTheirs(c);
    // (every variant that sets the field there a pointer state's: where another that applies sets it too, a focus and a
    // selected both saying Search, the markup holds the words through that one)
    const atC = (library.variants || []).filter((v) => applies(v.when, c));
    // (or the part itself put there last by a pointer state's variant, as expand() layers them, the combinations last in
    // the order they stack: a press drawn from another layer, which carries none of what the rest set on the part)
    const layered = [...atC.filter((v) => !v.combination), ...stackedCombos(atC.filter((v) => v.combination))];
    // (a set touches the row where one names the other or holds it: `icon.modes` a row at `icon.modes.theme`)
    const touches = (v, at) => Object.keys(v.set || {}).some((k) => k === at || at.startsWith(`${k}.`) || k.startsWith(`${at}.`));
    // (the anatomy without each last variant, once per combination; the combination entries that hold stack, the more
    // specific last, as expand applies them)
    const withoutOf = new Map();
    let hereFolded = null, restSide = null;
    // (the value at rest, the design's side made as the rows' is, sidesOf below, from the rest's anatomy against this
    // combination's drawing: its equivalences, the parts it fills from the drawing, its order and swaps; keys sorted, and
    // an empty map none, as a reading leaves out a map it holds nothing in; and whether diff() holds the drawn value that)
    restAt = (at, b) => {
      if (!restSide) { const restWhen = { ...defaults, ...c, ...Object.fromEntries(Object.keys(c).filter((k) => pointerAt({ [k]: c[k] })).map((k) => [k, library.props[k].default])) }, R = expand(library, restWhen); restSide = sidesOf(R, mains && whole.size ? req('./derive.cjs').wholeIn(R, mains, { reading: !design }) : new Set(), restWhen)[0]; }
      const v = at.split('.').reduce((y, q) => (y == null ? undefined : y[q]), restSide);
      return [restKey(v), sameAt(v ?? null, b ?? null, at)];
    };
    byPointer = (at) => {
      const ss = atC.filter((v) => touches(v, at));
      // (whatever else holds, the last variant to touch the row or put its part there decides it: a pointer state's set
      // that a later state's adding the part again wipes is not the pointer state's; review of 2026-11-27)
      const el = at.split('.')[0], last = layered.filter((v) => (v.add || {})[el] || touches(v, at)).pop();
      if (!last || !pointerAt(last.when)) return false;
      // (and only where that variant changes the value at the row: drawn without it, the row's value the same, the rest
      // already says it, a press repeating its mode or leaving out one it never had; review of 2026-11-27)
      // (read keys sorted; a field only the later forms hold, xFromCentre, is in neither and left to the rules below)
      const raw = (anat) => at.split('.').slice(1).reduce((y, q) => (y == null ? undefined : y[q]), anat[el]);
      const sorted = (v) => JSON.stringify(v ?? null, (_, w) => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : w));
      // (both read through the named equivalences the rows come from, same(): a glyph's opacity folded onto its instance, an
      // icon's Size at its own width, a default prop said or not; order, ranked against the drawing, is not folded; review)
      if (!withoutOf.has(last)) { const w = expand(library, { ...defaults, ...c }, { skip: last }); withoutOf.set(last, { w, f: same(structuredClone(w)) }); }
      // (not folded either: parts ownInPlaced fills from the drawing for a loose host, and diff()'s own equivalences, a
      // colour spelt hex or rgb() or a prop True or true: a press repeating the rest in another spelling stays the press's)
      if (!hereFolded) hereFolded = same(structuredClone(expanded[i]));
      const without = withoutOf.get(last).w, folded = withoutOf.get(last).f, here = hereFolded;
      // (a part only that variant draws there is its change, whatever the field reads)
      // (a key a stored map does not hold, a mode or a prop, is none there: only those read as such when absent)
      const stored = /^[^.]+\.(modes|with)(\.|$)/.test(at) || raw(folded) !== undefined || raw(here) !== undefined;
      if (without[el] && stored && sorted(raw(folded)) === sorted(raw(here))) return false;
      if (ss.every((v) => pointerAt(v.when))) return true;
      if ((last.add || {})[el]) return true;
      // (a pointer state's set, last, whose value no other state there gives: a link's colour mode at press, over the one
      // it has at rest; where another state gives the same, the markup holds it through that one)
      // (the value at the row itself: a set of `root.modes` read at its key `c` for a row at `root.modes.c`, so a sibling
      // key the press changes does not make the row the press's; a set keys `el.field`, layers.mjs applyTo)
      const said = (v) => {
        for (const [k, x] of Object.entries(v.set || {})) {
          if (k === at) return JSON.stringify(x ?? null);
          if (at.startsWith(`${k}.`)) return JSON.stringify(at.slice(k.length + 1).split('.').reduce((y, q) => (y == null ? undefined : y[q]), x) ?? null);
        }
        return JSON.stringify(Object.entries(v.set || {}).filter(([k]) => k.startsWith(`${at}.`)));
      };
      return !ss.some((v) => !pointerAt(v.when) && said(v) === said(last));
    };
    // the named equivalences, each the same on both sides
    const same = (x) => spread(atDefault(iconSize(glyph(ownClip(shadowDefaults(line(openStroke(dashes(arcs(outer(words(paint(unstroked(room(ownOutline(x, mains, layoutUnit))))))))))), mains), mains, opened, opaque)), mains));
    const A = expanded[i];
    anatNow = A;
    // (both sides as compared, from an anatomy of the design's at this combination and this combination's drawing, made
    // afresh: a rest's too, restAt above)
    const sidesOf = (A, listedWhole, when) => {
      const B = expand(drawn, { ...variantDefaults(drawn), ...theirs });
      // a host kept whole over the whole contract (the reading keeps it so in every combination) that this combination
      // may hide no layer in: derive's own test of a hidden layer (ownInsides `found`: a part of its component not drawn
      // there), the one derive keeps a host whole by. Only a host listing nothing inside passes it (it draws its component
      // as is: a radio's icon box at focus and checked); one that lists insides and lacks a part may hide it, as a
      // contract keeps no difference between a layer hidden and one left out as its component's (beside overrides only,
      // the two read alike), so nothing is filled there and a part drawn there stays a difference. The design left the
      // parts of the first out as its component's, so a part the drawing keeps there is held to that component's own, as
      // the other way round below. Not a layer another combination hides: a combination listing nothing may hide every layer
      // of the instance (the walk opens one with a hidden layer and lists what still shows, 0.101.0 on: here none). One whose walk
      // records the hide says so (`hidesAll`, below); one of an older walk reads as one hiding nothing, so a layer the
      // design is seen to hide elsewhere is never filled, and drawn there it stays a difference
      const here = new Set();
      if (mains) req('./derive.cjs').ownInsides(JSON.parse(JSON.stringify(A)), mains, { found: here });
      // (only a host this combination lists whole, some layer it lists its component's own (wholeIn: a partial cut would
      // shrink it): one listing only what it overrides had its unchanged layers left out as its component's, derive's
      // cut, so a layer missing there is its component's, not hidden (a library's group label, shown by Label, beside an
      // overridden row)). A host that hides a layer while every layer it shows is overridden lists alike, and is read so
      // too: the contract keeps no word for which, and a layer the code draws there is then taken as its component's)
      for (const h of [...here]) if (!listedWhole.has(h)) here.delete(h);
      // (and one that says it hides every layer, `hidesAll`: nothing is filled there, so a layer code draws in it is a row)
      for (const h of whole) if (A[h] && A[h].hidesAll) here.add(h);
      const loose = [...whole].filter((h) => !here.has(h));
      // (and an instance the contract never keeps whole: it hides nothing (derive keeps a host whole by a hidden layer), so a
      // part the drawing reads in it that this combination leaves out is its component's own there, as derive left it out:
      // a tag's content another combination overrides, read wherever the tag is placed). Only a part its component has
      // there is filled: one it lacks stays an extra part. One layer hidden by visibility alone is
      // recorded by the walk, 0.101.0 on, so its host is kept whole; every layer hidden says `hidesAll`)
      const open = mains ? Object.keys(A).filter((h) => A[h] && A[h].kind === 'instance' && !whole.has(h)) : [];
      const theirsIn = Object.fromEntries(Object.entries(B).filter(([k]) => loose.some((h) => k.startsWith(`${h}/`) && !hidden(h, k)) || open.some((h) => k.startsWith(`${h}/`))));
      // (the drawn side held to the library as filled, so a part filled there is the library's to compare a field of too)
      const A2 = loose.length || open.length ? ownInPlaced(theirsIn, A, mains, here) : A;
      // (each side's layers inside a placed instance at their component's own modes, said as the walk says them: none)
      const a = same(ownModes(A2, mains)), b = unaligned(same(ownModes(ownInPlaced(A2, B, mains, whole, { byPlace: (drawn.code || {}).from === 'code', opened, opaque }), mains)), a, layoutUnit);
      if (layoutUnit) lone(a, b, belowNames);
      if (layoutUnit) ungrouped(a, b, mains, tokens, [blendUnsaid(library, A2), blendUnsaid(drawn, B)]);
      unstacked(a, b, mains);
      ringUnplaced(a, b, A, library, when, ringSettings);
      emptyOnly(a, b);
      // (each side at the two decimals a reading keeps, atRead, before the centred offsets are worked out from the edges;
      // not against a browser's reading, whose own units the tolerances below hold the library's finer digits to)
      const ra = layoutUnit ? a : atRead(a), rb = layoutUnit ? b : atRead(b);
      // (a centred offset is half its edges' difference on every side, rules.mjs centreOffset: no pixel grid assumed)
      // (a browser's reading of a part scaled in a parent its words size, stated at the library's size of it: scaledWhole)
      const wholeOf = layoutUnit ? (id, ...on) => (ra[id] && ra[id].absolute && ((ra[id].constraints || {})[on[0] === 'x' ? 'horizontal' : 'vertical'] === 'scale') ? scaledWhole(ra, id, ...on) : null) : null;
      return [unswapped(pinned(ranked(ra, rb), rb, farOnce), rb), unswapped(pinned(ranked(rb, ra), ra, farOnce, wholeOf, probe ? null : restated), ra)];
    };
    diff(...sidesOf(A, listedWholeAt[i], { ...defaults, ...c }), '');
  }
  // (by name and type, two of one name each counted: Figma's key, which tells those two apart, is another in each file)
  const kinds = (x) => JSON.stringify(Object.entries(x.props).map(([k, q]) => [bareProp(q.figma || k), q.type]).sort());
  byPointer = () => false; restAt = () => [null, false]; comboNow = null;
  if (kinds(library) !== kinds(drawn)) add('props', kinds(library), kinds(drawn));
  // each slot both sides have, by its settings and its preferred instances (keys sorted: Figma keeps their order, the
  // panel does not show it): a drawing that left a preferred instance out reads the same by kind alone. Settings by the
  // keys the library states only: Figma reports none on a slot never set, and all five, defaults filled, once one is
  // set (figma-fact:slot-settings-all-or-none), so a key the library leaves out is no claim; one stating none beside a
  // drawing stating some is said not compared, never read as null; both stating none are the same, each slot never set
  // (2026-12-09: three slots of one library, drawn from a contract with no settings, were refused as not compared)
  // (two slots of one name are told apart by their contract ids, numbered alike on both sides)
  const slotsOf = (x) => new Map(Object.entries(x.props || {}).filter(([, q]) => q.type === 'slot').map(([k, q]) => [q.figma && q.figma === bareProp(q.figma) ? q.figma : k, q]));
  const ls = slotsOf(library), ds = slotsOf(drawn), notCompared = [];
  if (runsUnread.size) notCompared.push(`colour runs code draws in one colour (a prop's words, or words a variant or state changes): ${runsUnread.size}`);
  if (farOnce.size) notCompared.push(`a scaled part's far edge stated on one side only (the parent's size it is a share of, which derive.cjs writes where that parent hugs or fills): ${farOnce.size}`);
  for (const [name, q] of ls) {
    const d = ds.get(name);
    if (!d) continue;
    const stated = Object.keys(q.settings || {});
    if (!stated.length) { if (Object.keys(d.settings || {}).length) notCompared.push(`props.${name}.settings (the library states none)`); }
    else { const of = (x) => restKey(Object.fromEntries(stated.map((k) => [k, (x || {})[k] ?? null]))); if (of(q.settings) !== of(d.settings)) add(`props.${name}.settings`, of(q.settings), of(d.settings)); }
    const preferred = (x) => JSON.stringify([...(x.preferred || [])].sort());
    if (preferred(q) !== preferred(d)) add(`props.${name}.preferred`, preferred(q), preferred(d));
  }
  if (library.component !== drawn.component) add('name', library.component, drawn.component);
  return { combinations: combos.length, ...(invalid && { invalid }), ...(cut && { cut }), ...(notCompared.length && { notCompared }), ...(byValue.size && { byValue: [...byValue].sort() }), ...(restated.size && { restated: [...restated].map(([k, ids]) => `${k}, by ${[...ids].sort().join(', ')}`).sort() }), rows: [...rows.values()].map(({ pointer, rests, drawnAtRest, ...r }) => (pointer && layoutUnit ? { ...r, pointer, ...(drawnAtRest ? { rest: r.drawn } : rests.size === 1 && { rest: JSON.parse([...rests][0]) }) } : r)) };
}
/* A value as a pointer row's `rest` holds it, to compare: keys sorted, an empty map or none null. Used by eval's gapOf. */
export const restKey = (v) => JSON.stringify(v == null || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length) ? null : v, (_, w) => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : w));

/* A gap Figma does not draw: with space-between it spaces the children itself, its stored item spacing unused (css.mjs
   writes none), so it is no value of either side. Tested by test-to-figma.mjs. */
function spread(x) {
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) if (e && e.layout && e.layout.align === 'space-between' && 'gap' in e.layout) { const { gap: _, ...l } = e.layout; out[id] = { ...e, layout: l }; }
  return out;
}
/* Which child paints on top (firstOnTop) of a box drawing fewer than two children on either side (derive's drawnChildren:
   a placed instance's own as its component draws them) orders nothing: no code can say it, no drawing shows it, so it is
   no value of either side there, the contract's normal form, never held to a guess (2026-12-10: a placed pill's and a
   toggletip's, one child each, were taken from the design by the reader). Not a slot, whose callers put more children
   in at run time. Both sides at once, on every leg: Figma stores the flag on such a box as well. Tested by
   test-to-figma.mjs. */
function unstacked(a, b, mains) {
  const { drawnChildren, atProps } = req('./derive.cjs');
  for (const id of Object.keys(a)) {
    const ea = a[id], eb = b[id];
    if (!ea || !eb || ea.kind === 'slot' || eb.kind === 'slot' || !((ea.layout || {}).firstOnTop || (eb.layout || {}).firstOnTop)) continue;
    if (drawnChildren(a, id, mains).size > 1 || drawnChildren(b, id, mains).size > 1) continue;
    for (const x of [a, b]) if (x[id].layout && 'firstOnTop' in x[id].layout) { const { firstOnTop: _, ...l } = x[id].layout; x[id] = { ...x[id], layout: l }; }
    // (a placed instance's layout left then as its component's root lays out at its props is that component's own, as
    // derive cuts it, so the side whose stacking alone kept it states none: a toggletip's, read from code as its own)
    const m = mains && ea.kind === 'instance' && eb.kind === 'instance' && ea.component && mains(ea.component, ea.key), R = m && atProps(m, ea.with || {}).root;
    const bare = (l) => l && JSON.stringify(Object.entries({ padding: { top: 0, end: 0, bottom: 0, start: 0 }, ...l }).filter(([k]) => k !== 'firstOnTop').map(([k, v]) => [k, v && typeof v === 'object' ? Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1)) : v]).sort(([p], [q]) => (p < q ? -1 : 1)));
    if (R && R.layout && !!a[id].layout !== !!b[id].layout) for (const x of [a, b]) if (x[id].layout && bare(x[id].layout) === bare(R.layout)) { const { layout: _, ...rest } = x[id]; x[id] = rest; }
  }
}
/* Whether a part paints otherwise as a group (Figma's NORMAL, CSS's `isolation: isolate`) than passed through, or may: only
   where something in it blends with what is under it, or it is itself below full opacity (figma-fact:normal-isolates-blends-alone;
   Compositing 1, https://www.w3.org/TR/compositing-1/#isolation). A background blur sees through both alike: that fact, and
   isolation forms no Backdrop Root (Filter Effects 2, https://drafts.csswg.org/filter-effects-2/#BackdropRoot). True too for
   what is not known: a slot's content, a placed component with no known main, an effect style whose layers or their blend
   are not recorded, an effect recorded by its kind alone or with no layers, one the fact did not probe, a shadow on the
   layer itself with no blend mode recorded (blendUnsaid). `A` one side's anatomy at the combination compared, `unsaid` its
   layers holding such a shadow, asked before the comparison leaves a NORMAL one out (shadowDefaults). */
const blendUnsaid = (c, anatomy) => new Set((c.code || {}).from === 'code' ? [] : Object.keys(anatomy).filter((k) => { const ls = ((anatomy[k] || {}).shadow || {}).layers; return Array.isArray(ls) && ls.some((l) => l && /_SHADOW$/.test(l.type || '') && typeof l.blendMode !== 'string'); }));
function groupMatters(A, id, mains, tokens, unsaid) {
  const { atProps } = req('./derive.cjs');
  const passes = (m) => m == null || /^(none|normal|pass_through)$/i.test(m);
  const painted = (v) => !!v && typeof v === 'object' && (!passes(v.blendMode) || Object.values(v).some(painted));
  const probed = (l) => !!l && /_(SHADOW|BLUR)$/.test(l.type || '');
  const effects = (s) => {
    if (s == null || s === CLEARED) return false;
    // (its kinds alone, a list of them, say no blend: only a blur, which has none, is known; one with no layers says nothing)
    if (Array.isArray(s)) return !s.every((x) => /_BLUR$/.test((x && x.type) || x));
    if (typeof s !== 'string') return !Array.isArray(s.layers) || !s.layers.length || !s.layers.every(probed);
    const style = ((tokens && tokens.effects) || []).find((x) => x.name === s);
    return !style || !(style.layers || []).length || !style.layers.every((l) => probed(l) && (/_BLUR$/.test(l.type) || (typeof l.blendMode === 'string' && passes(l.blendMode))));
  };
  // (a part's own paints and shadows, and what a placed component draws, its root's own blend apart)
  const holds = (e, seen) => {
    if (e.kind === 'slot' || painted(e) || effects(e.shadow)) return true;
    if (e.kind !== 'instance') return false;
    const m = mains && e.component && mains(e.component, e.key);
    if (!m || seen.includes(m)) return !m;
    const inside = atProps(m, e.with || {});
    return blendUnsaid(m, inside).size > 0 || Object.entries(inside).some(([k, x]) => (k !== 'root' && !passes(x.blend ?? rootOf(x).blend)) || holds(x, [...seen, m]));
  };
  const rootOf = (e) => { const m = e.kind === 'instance' && mains && e.component && mains(e.component, e.key); return (m && atProps(m, e.with || {}).root) || {}; };
  const under = (k) => { for (let up = (A[k] || {}).parent, n = 0; up != null && n < 64; up = (A[up] || {}).parent, n++) if (up === id) return true; return false; };
  const e = A[id], opacity = e.opacity ?? rootOf(e).opacity;
  return (opacity != null && opacity !== 1) || !passes(e.blend ?? rootOf(e).blend) || unsaid.has(id) || holds(e, [])
    || Object.entries(A).some(([k, x]) => x && under(k) && (unsaid.has(k) || !passes(x.blend ?? rootOf(x).blend) || holds(x, [])));
}
/* A group blend one side says and the other does not (`normal`, from code its `isolation: isolate`, mostly written to keep a
   pseudo-element in order), where on neither side it paints anything otherwise (groupMatters): no value of either side.
   Both sides at once, only against a reading from code (`layoutUnit`): Figma's own drawing is held to the mode it stores.
   Tested by test-to-figma.mjs. */
function ungrouped(a, b, mains, tokens, unsaid) {
  for (const id of Object.keys(a)) {
    if (!a[id] || !b[id] || (a[id].blend === UNBLENDED) === (b[id].blend === UNBLENDED)) continue;
    if (groupMatters(a, id, mains, tokens, unsaid[0]) || groupMatters(b, id, mains, tokens, unsaid[1])) continue;
    for (const x of [a, b]) if ('blend' in x[id]) { const { blend: _, ...rest } = x[id]; x[id] = rest; }
  }
}
/* A focus ring's place among its box's children where code draws it as the box's outline (to-code ringOf, at this
   combination of the design's): only the siblings that may paint inside its band show where it is (to-code ringOver), so
   where each side, at its own place for the ring, paints the same of them over it, its place paints nothing different and
   no code says it (an outline holds no place): no value of either side, the contract's normal form, never a row nor a
   guess. Where they differ, the order stays compared, as it does for a ring to-code draws as a layer of its own (ringOf
   none: something the code paints otherwise than the design may reach the band). `A` the design's anatomy at the
   combination `when`, its geometry the one both sides are held to; `c` its contract, `t` its settings. Both sides at
   once, on every leg. Tested by test-to-figma.mjs. */
function ringUnplaced(a, b, A, c, when, t) {
  for (const [id, e] of Object.entries(A)) {
    if (!e || e.position !== 'absolute' || !ringOf(c, when, id, e, A, t ?? undefined)) continue;
    const ring = (k) => A[k].position === 'absolute' && !!ringOf(c, when, k, A[k], A, t ?? undefined);
    const sa = ringOver(a, A, id, t ?? undefined, ring), sb = ringOver(b, A, id, t ?? undefined, ring);
    if (!sa || !sb || sa.size !== sb.size || [...sa].some((k) => !sb.has(k))) continue;
    for (const x of [a, b]) if (x[id] && 'order' in x[id]) { const { order: _, ...rest } = x[id]; x[id] = rest; }
  }
}
/* A gap below 0 on a box with fewer than two children in the flow draws nothing, and CSS says such a gap only as the
   second child's pull back (rules.mjs), which has no child to say it on: no value of either side there. Both sides at
   once, as the other reads it back as no pull (0); only against a reading from code (`layoutUnit`), as Figma stores
   such a gap. Tested by test-to-figma.mjs. */
function lone(a, b, names) {
  const flow = (x) => { const n = {}; for (const e of Object.values(x)) if (e && e.parent && !(e.position === 'absolute' || e.absolute || e.placeUnrecorded)) n[e.parent] = (n[e.parent] || 0) + 1; return n; };
  const fa = flow(a), fb = flow(b);
  for (const [id, e] of Object.entries(a)) {
    // (not a slot, whose callers put more children in at run time, nor a placed component, whose children its component
    // draws and this contract lists only where overridden; and only where the code's side says no gap of its own)
    if (!(e && e.layout && e.kind !== 'slot' && e.kind !== 'instance' && e.layout.gap != null && belowZero(e.layout.gap, names) && (fa[id] || 0) < 2 && (fb[id] || 0) < 2)) continue;
    const g = b[id] && b[id].layout && b[id].layout.gap;
    if (g != null && g !== 0 && !belowZero(g, names)) continue;
    for (const x of [a, b]) if (x[id] && x[id].layout && 'gap' in x[id].layout) { const { gap: _, ...l } = x[id].layout; x[id] = { ...x[id], layout: l }; }
  }
}
/* A size the design keeps only while a part is empty (derive's whileEmpty: Figma's empty frame keeps the size it was
   drawn at) shows only while the part is empty: where the drawn part holds a child, neither side's empty-only size
   draws anything, so each side's, and the list of them, are no value there; a child one side holds and the other does
   not is its own row (report 9026bfd4). Where the drawn part holds none and the design's holds some (code drawing every
   child as none) the rule is still compared: the size the design keeps is what the drawing lacks, as from-code reads
   an empty-only rule at every combination. A size a side keeps whatever the part holds stays. Both sides at once.
   Tested by test-to-figma.mjs. */
function emptyOnly(a, b) {
  const holding = new Set(Object.values(b).map((e) => e && e.parent).filter(Boolean));
  for (const x of [a, b]) for (const [id, e] of Object.entries(x)) {
    if (!(e && Array.isArray(e.whileEmpty)) || !holding.has(id)) continue;
    const r = { ...e };
    for (const f of e.whileEmpty) delete r[f];
    delete r.whileEmpty;
    x[id] = r;
  }
}
/* A text's vertical alignment where it shows nowhere: where the design's text grows to its words css.mjs writes none, so a
   browser's reading (`layoutUnit`) takes the design's there, as from-code takes its horizontal one where the width hugs;
   a design box of its own height stays held to it (a reading that hugs there too: its alignment row beside its height
   row), and Figma's own drawing always. Per combination, so a variant's alignment too. Tested by test-to-figma.mjs. */
function unaligned(x, design, layoutUnit) {
  if (!layoutUnit) return x;
  // (a text with no resizing said grows where it hugs or states no height; one at the top is where a reading that says
  // none places it, whatever its box)
  const grows = req('./derive.cjs').textGrows;
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) {
    const d = design[id];
    if (e && d && e.kind === 'text' && d.kind === 'text' && d.verticalAlign && e.verticalAlign !== d.verticalAlign && (grows(d) || (d.verticalAlign === 'start' && e.verticalAlign == null))) out[id] = { ...e, verticalAlign: d.verticalAlign };
  }
  return out;
}
/* Which swap prop drives a layer (swappedBy) is how the design ties a layer to its prop, used above (atDefault) and
   ignored by derive's own comparison: code has no such tie to read back, so where one side says none it is no value;
   where both say one (a drawing read back from Figma), a different one is a difference. */
function unswapped(x, other) {
  const out = { ...x };
  for (const [id, e] of Object.entries(x)) if (e && e.swappedBy != null && !(other[id] && other[id].swappedBy != null)) { const { swappedBy: _, ...rest } = e; out[id] = rest; }
  return out;
}

/* A child's order as its place among its siblings: Figma's numbers can tie or skip where variants combine (an icon and
   an avatar both 0, the texts 1), a reading's run 0..n; the place is what is drawn. Ties keep their listed order. Only
   the siblings both sides draw are placed: one missing on one side is its own row, not a shift of every place after it.
   A box whose stacking the reading could not tell (from-code's `stackUnknown`: its children read as painted, bottom
   first) takes the other side's direction, its children's places turned to match and its firstOnTop the other's: the
   one row is its stackUnknown, never one per child; a wrong order is still a row each. A child placed absolutely on one
   side and in the flow on the other is out of the ranking on both, and its order not compared: the place it differs by is
   its position's row, never a second row of its order, nor a shift of its siblings' places (a date input's hidden field
   laid over the box in code, beside the chevron after it). */
function ranked(x, other) {
  const out = { ...x }, by = {};
  // (placed as lone()'s flow count takes it: absolutely, at a point, or with no place recorded)
  const placed = (e) => !!e && (e.position === 'absolute' || !!e.absolute || !!e.placeUnrecorded);
  Object.entries(x).forEach(([id, e], i) => {
    if (!e || e.parent == null || typeof e.order !== 'number' || !other[id]) return;
    if (placed(e) !== placed(other[id])) { const { order: _, ...rest } = e; out[id] = rest; return; }
    (by[e.parent] ||= []).push([id, e.order, i]);
  });
  const turned = (pid) => !!(x[pid] && x[pid].stackUnknown && other[pid] && (other[pid].layout || {}).firstOnTop);
  for (const [pid, xs] of Object.entries(by)) {
    xs.sort((a, b) => a[1] - b[1] || a[2] - b[2]);
    (turned(pid) ? xs.reverse() : xs).forEach(([id], k) => { out[id] = { ...out[id], order: k }; });
  }
  for (const [pid, e] of Object.entries(x)) if (e && e.stackUnknown && e.layout && other[pid] && other[pid].layout) {
    const { firstOnTop: _, ...layout } = e.layout;
    out[pid] = { ...out[pid], layout: other[pid].layout.firstOnTop ? { ...layout, firstOnTop: true } : layout };
  }
  return out;
}


/* The contract as Figma holds it: a prop the contract says is code's alone (`only: 'code'`, the contract editor's
   "Exists in") is no property or axis of the drawing, so the combinations it moves are drawn at its default and the
   rest of them go. Tested by test-to-figma.mjs. */
export function figmaSide(contract) {
  const gone = Object.entries(contract.props || {}).filter(([, p]) => p && p.only === 'code');
  if (!gone.length) return contract;
  const def = Object.fromEntries(gone.map(([k, p]) => [k, p.default]));
  const props = Object.fromEntries(Object.entries(contract.props).filter(([k]) => !(k in def)));
  const variants = (contract.variants || []).flatMap((v) => {
    const keys = Object.keys(v.when || {}).filter((k) => k in def);
    if (!keys.length) return [v];
    if (keys.some((k) => v.when[k] !== def[k])) return [];
    // one that named only code-only props at their defaults holds for every combination drawn
    return [{ ...v, when: Object.fromEntries(Object.entries(v.when).filter(([k]) => !(k in def))) }];
  });
  // a combination not drawn that names one: as for a variant
  const invalid = Array.isArray(contract.invalid) ? contract.invalid.flatMap((x) => (Object.keys(x).some((k) => k in def && x[k] !== def[k]) ? [] : [Object.fromEntries(Object.entries(x).filter(([k]) => !(k in def)))])).filter((x) => Object.keys(x).length) : contract.invalid;
  // and an icon's folded clip (derive's clipFolded): a combination as an invalid one, but one emptied holds everywhere
  const atDefault = (x) => (Object.keys(x).some((k) => k in def && x[k] !== def[k]) ? [] : [Object.fromEntries(Object.entries(x).filter(([k]) => !(k in def)))]);
  // (and a hug kept at a size, derive's hugHeld, alike)
  const atDefaults = (m) => (m && typeof m === 'object' ? Object.fromEntries(Object.entries(m).map(([id, cs]) => [id, (Array.isArray(cs) ? cs : []).flatMap(atDefault)]).filter(([, cs]) => cs.length)) : undefined);
  const clipFolded = atDefaults(contract.clipFolded), hugHeld = atDefaults(contract.hugHeld);
  return { ...contract, props, variants, ...(invalid !== undefined && { invalid }), ...(clipFolded && { clipFolded }), ...(hugHeld && { hugHeld }) };
}

/* Which of Figma's sizing properties each of a part's own sizes is set by: its width the horizontal one, its height the
   vertical; turned a quarter, the other way round, as Figma lays out the turned box and says its sizing on the parent's
   axes (derive.cjs QUARTER reads them so). Run in the drawing (passed as source). */
export function sizingAxes(e, turned) {
  // (as derive swaps them: a part code draws in a wrapper (to-code.mjs, `turned`: P.turned), in the flow, no axis hugging;
  // placed out of it, a fill is not drawn, and a number sizes its own axis)
  const q = turned && typeof e.rotation === 'number' && Math.abs(Math.abs(e.rotation) - 90) < 0.01 && e.width !== 'hug' && e.height !== 'hug' && !e.absolute && e.position !== 'absolute';
  return q ? [['width', 'layoutSizingVertical'], ['height', 'layoutSizingHorizontal']] : [['width', 'layoutSizingHorizontal'], ['height', 'layoutSizingVertical']];
}

/* Whether a plan writes none of the text fields a REST answer leaves out, so its silence is Figma's own default (rest-walk
   `textDefaults`: a trim read as NONE, LeadingTrim's one word for no trim).
   Which they are: https://developers.figma.com/docs/rest-api/file-property-types/ (TypeStyle names no wrap, hanging or trim,
   and of a decoration its line alone, never its face, offset, thickness or colour). */
export const writesNoTextFace = (p) => !/"(textWrapStyle|hangingPunctuation|hangingList|leadingTrim|textDecoration\w*)"/.test(JSON.stringify(p));

/* What a part of the contract states that Figma has no field for, each said with its part, field and value: a field every
   feature naming it gives no Figma field (capabilities.json, whose Figma side is held to the plugin typings), at its place
   in the part; and a field of the part's own that no reading of Figma writes (contract-fields.json `fields`) and no
   feature gives a Figma field, where css.mjs writes CSS from it or says it does not know it, and the drawing's own code
   (RUNTIME) reads no such field either (drawnFields: what it reads of a part, less what it reads of an error it caught).
   Inside a part's field the same lists say it (inner), at each place whose fields they name. */
const UNHELD = [...FEATURE_FIELDS].filter(([k]) => noFigmaFieldAt(k)).map(([k, fs]) => ({ path: k.replace(/^part\./, '').split('.'), by: fs.map((f) => f.id).join(', ') }));
const OWN_FIELDS = new Set(CONTRACT_FIELDS.fields.part), TEXT_PROPS = new Set(req('./figma-nodes.json').types.TEXT.props);
// (the fields a padding is in Figma, the feature's own)
const PADDED = FEATURES.find((f) => f.id === 'padding').figma.map((g) => g.field);
let drawnFields = null;
const fieldsRead = (src) => {
  const caught = (at) => { let i = at, deep = 0; do { if ('({'.includes(src[i])) deep++; else if (')}'.includes(src[i])) deep--; i++; } while (deep > 0 && i < src.length); return i; };
  let out = '', from = 0;
  for (const m of src.matchAll(/\bcatch \(e\) (?=\{)|\.catch(?=\(\(?e\)? =>)/g)) if (m.index >= from) { out += src.slice(from, m.index); from = caught(m.index + m[0].length); }
  return new Set([...(out + src.slice(from)).matchAll(/(?<![.\w])e\.([A-Za-z]\w*)/g)].map((m) => m[1]));
};
/* The places inside a part and what the lists hold there: { fields, css }, `fields` those Figma holds, `css` those only
   CSS is written from. A place is one a feature names fields at, or css.mjs reads more at than derive.cjs writes; one a
   feature holds whole (a font's axes, a part's modes) is keyed by data, not by fields, and is none. Two places one
   feature gives the same Figma field by the same name, or by two names at one place, hold one kind of value (a paint's
   `type` as a background, a text's colour or a border's; a grid's rows and columns), so what one's fields are, the other's are. */
const INNER = (() => {
  const under = (at, field) => (at === 'part' || at === 'text part' ? field : `${at}.${field}`), named = FEATURES.flatMap((f) => (f.contract || []).map((c) => ({ ...c, f })));
  const at = new Set(named.map((c) => c.at)), whole = new Set(named.filter((c) => (c.f.figma || []).length).map((c) => under(c.at, c.field)));
  const places = [...new Set([...at, ...Object.keys(CONTRACT_FIELDS.read), ...Object.keys(CONTRACT_FIELDS.fields).filter((k) => at.has(k.split('.').slice(0, -1).join('.')))])]
    .filter((k) => !/^(part|text part|prop|variant)$/.test(k) && (at.has(k) || CONTRACT_FIELDS.read[k] && !whole.has(k) || (CONTRACT_FIELDS.fields[k] || []).includes('type')));
  const kin = new Map(places.map((k) => [k, new Set([k])])), join = (a, b) => { if (a === b || !kin.has(a) || !kin.has(b)) return; const all = new Set([...kin.get(a), ...kin.get(b)]); for (const x of all) kin.set(x, all); };
  const paints = named.filter((c) => c.field === 'type' && (c.f.figma || []).some((g) => /Paint$/.test(g.on))).map((c) => c.at);
  for (const x of paints) join(paints[0], x);
  for (const f of FEATURES) { const cs = f.contract || []; for (const a of cs) for (const b of cs) if (a.at === b.at && (f.figma || []).some((g) => g.on !== 'FRAME' && g.field === 'type')) join(under(a.at, a.field), under(b.at, b.field)); }
  // (a part's own padding is its layout's, held where it has no layout; and what is inside two of one kind is of one kind)
  for (const k of places) if (!k.includes('.')) for (const x of places) if (x.endsWith(`.${k}`)) join(k, x);
  for (const k of places) for (const x of [...kin.get(k)]) for (const y of places) if (y.startsWith(`${x}.`)) join(y, k + y.slice(x.length));
  const of = (k, from) => [...kin.get(k)].flatMap((x) => from[x] || []);
  return new Map(places.map((k) => [k, { fields: new Set([...of(k, CONTRACT_FIELDS.fields), ...named.filter((c) => kin.get(k).has(c.at)).map((c) => c.field)]), css: new Set(of(k, CONTRACT_FIELDS.read)) }]));
})();
const innerOf = (v, at, say) => {
  if (Array.isArray(v)) { for (const x of v) innerOf(x, at, say); return; }
  if (!v || typeof v !== 'object') return;
  const place = INNER.get(at);
  for (const [k, x] of Object.entries(v)) {
    if (x === undefined) continue;
    if (place && !place.fields.has(k)) say(`${at}.${k}`, x, place.css.has(k) ? 'only CSS is written from it, and no feature names a Figma field for it' : 'no field of the contract');
    else innerOf(x, `${at}.${k}`, say);
  }
};
/* What a run of a text holds: what a reading writes of one (contract-fields.json) and what the drawing's own code reads of
   one (RUNTIME typeRun and its painting); a field a run shares with its part (its type, colour, link) is held as there. */
let runFields = null;
const runsRead = () => { const src = String(RUNTIME), code = src.slice(src.indexOf('const typeRun ='), src.indexOf('const reachIn ='));
  return new Set([...CONTRACT_FIELDS.fields.styledTextSegments, ...[...code.matchAll(/(?<![.\w])r\.([A-Za-z]\w*)/g)].map((m) => m[1]), ...[...code.matchAll(/const k of \[([^\]]*)\]\) if \(r\[k\]\)/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]))]); };
/* What a reaction holds at each place, by the plugin typings' own objects (figma-nodes.json), an id there named in the
   contract by what it is the id of (contract-fields.json reactions.*). */
const REACTION = (() => { const { objects } = req('./figma-nodes.json'), of = (names, at) => new Set([...names.flatMap((n) => objects[n].props), ...Object.entries(CONTRACT_FIELDS.fields).filter(([k]) => k.startsWith('reactions') && k.split('.').pop() === at).flatMap(([, v]) => v)].filter((f) => !/^(\w+Id|id)$/.test(f)));
  const value = of(['VariableData', 'Expression', 'VariableAlias', 'RGBA'], 'value'); value.add('variable');
  return { reactions: of(['Reaction'], 'reactions'), trigger: of(['Trigger'], 'trigger'), actions: of(['Action'], 'actions'), transition: of(['SimpleTransition', 'DirectionalTransition'], 'transition'), easing: of(['Easing'], 'easing'), conditionalBlocks: of(['ConditionalBlock'], 'conditionalBlocks'),
    condition: value, variableValue: value, value, expressionArguments: value, destination: of([], 'destination') }; })();
const reactionOf = (v, at, path, say) => {
  if (Array.isArray(v)) { for (const x of v) reactionOf(x, at, path, say); return; }
  if (!v || typeof v !== 'object') return;
  for (const [k, x] of Object.entries(v)) if (x !== undefined) { if (REACTION[at] && !REACTION[at].has(k)) say(`${path}.${k}`, x, 'no field of the contract'); else reactionOf(x, k === 'action' ? 'actions' : k, `${path}.${k}`, say); }
};
export function unheldIn(id, e) {
  drawnFields ||= fieldsRead(String(RUNTIME)); runFields ||= runsRead();
  const out = [], say = (field, v, why) => out.push(`${id}'s ${field} (${typeof v === 'string' ? v : JSON.stringify(v)}): ${why}, not drawn`);
  for (const { path: at, by } of UNHELD) {
    let xs = [e]; for (const k of at) xs = xs.flat().flatMap((x) => (x && typeof x === 'object' && Object.hasOwn(x, k) && x[k] !== undefined ? [x[k]] : []));
    for (const v of xs) say(at.join('.'), v, `Figma has no field for it (${by})`);
  }
  for (const [k, v] of Object.entries(e)) if (!/^(styledTextSegments|colorRanges|reactions)$/.test(k)) innerOf(v, k, say);
  for (const at of ['styledTextSegments', 'colorRanges']) for (const r of Array.isArray(e[at]) ? e[at] : []) for (const [k, v] of Object.entries(r)) if (v !== undefined) { if (runFields.has(k)) innerOf(v, k, (p, x, why) => say(`${at}.${p}`, x, why)); else say(`${at}.${k}`, v, 'no field of the contract'); }
  reactionOf(e.reactions, 'reactions', 'reactions', say);
  // (the collection a mode is set on, by the mode's axis: one of an axis the part sets no mode on sets nothing)
  if (e.modeIn && typeof e.modeIn === 'object') for (const [k, v] of Object.entries(e.modeIn)) if (v !== undefined && !(e.modes && typeof e.modes === 'object' && Object.hasOwn(e.modes, k))) say(`modeIn.${k}`, v, 'the part sets no mode of that axis');
  // (its own padding is drawn on a frame with no auto layout alone, RUNTIME padNone; a text layer has none, figma-nodes.json)
  const unpadded = e.kind === 'text' && !PADDED.some((f) => TEXT_PROPS.has(f)) ? 'a Figma text has no padding' : e.layout ? "its layout's padding is the one drawn" : null;
  if (unpadded) for (const [k, v] of Object.entries(e.padding && typeof e.padding === 'object' ? e.padding : {})) if (v !== undefined && INNER.get('padding').fields.has(k)) say(`padding.${k}`, v, unpadded);
  const css = (x) => declarations(x, {}, { token: String, textStyle: () => [] }), base = { kind: e.kind };
  for (const [k, v] of Object.entries(e)) {
    if (v === undefined || OWN_FIELDS.has(k) || FEATURE_FIELDS.has(`part.${k}`) || drawnFields.has(k)) continue;
    const got = css({ ...base, [k]: v }), said = got.unread.find((u) => u === k || u.startsWith(`${k} (`));
    if (said) say(k, v, said === k ? 'no field of the contract' : said.slice(k.length + 2, -1));
    else if (got.decls.length > css(base).decls.length) say(k, v, 'only CSS is written from it, and no feature names a Figma field for it');
  }
  return out;
}

export function plan(contract, { axisOrder = [] } = {}) {
  contract = figmaSide(contract);
  const props = contract.props;
  const AXES = axisOrder.map(camel);
  // a boolean is an axis where the contract says so, or where a layer of its own styles beyond adding, removing and
  // ordering, which a boolean property cannot; one that only shares a layer with an axis stays a property
  // nor one that hides a layer when on (button's Loading takes its label away): a boolean shows layers, and every
  // variant is drawn with every boolean on, so that layer was drawn nowhere
  // (layers.mjs booleanRoles)
  // a prop that takes the whole component away (a dialog's Open, off) draws nothing to show or hide (figma-fact:component-root-not-hidden, believed): Figma cannot hide
  // a component's own root, so the drawing is at its default and the prop is not drawn
  // an enum loses only the values that do (a State's hidden), and keeps its axis
  // (a boolean the library made a property (derive's axis: true marks its True/False axes) stays one where all its own
  // variants do beyond its layers is place them: a layer's place or order, which follows the layer it shows, as Figma
  // reflows a property's. Carbon's Button Resizer, whose variant moves the icon pinned to the end as the Resizer widens
  // the set, was drawn as an axis and its layer read back as no boolean's, 2026-12-08. A size, a fill, a padding, or a
  // layer taken away when on, keeps the axis: a property cannot draw them, and a contract edited by hand keeps the
  // library's key, so the key alone proves nothing, an independent review found)
  const fromFigma = !!(contract.figma && contract.figma.key) && !(contract.code && contract.code.from === 'code');
  // (a place only where the layer's own constraints put it there once drawn: the base's place is the one drawn, and
  // the variant's comes back only by them, its end kept where pinned to the end, its start where pinned to the start, an
  // independent review found; centred or stretched, both its offsets kept, as Figma holds both there; scaled, or a place
  // taken away, keeps the axis. Kept within the measure's tolerance (geometry.mjs TOLERANCE): the walk reads a pinned
  // end at 16.001999 where the base says 16 (one library's Button Resizer, read as an axis again, 2026-12-10))
  const keeps = (f, at) => {
    const [id] = f.split('.'), base = (contract.anatomy || {})[id] || {}, b = base.absolute, con = base.constraints || {};
    if (!b || !at || typeof at !== 'object') return false;
    const h = { max: ['end'], min: ['x'], undefined: ['x'], center: ['x', 'end'], stretch: ['x', 'end'] }[con.horizontal], v = { max: ['bottom'], min: ['y'], undefined: ['y'], center: ['y', 'bottom'], stretch: ['y', 'bottom'] }[con.vertical];
    return !!h && !!v && [...h, ...v].every((q) => typeof at[q] === 'number' && typeof b[q] === 'number' ? Math.abs(at[q] - b[q]) <= TOLERANCE + 1e-9 : at[q] === b[q]);
  };
  const placesOnly = (k) => (contract.variants || []).filter((v) => !v.combination && Object.keys(v.when || {}).join() === k)
    .every((v) => !(v.when[k] === true && (v.remove || []).length) && Object.entries(v.set || {}).every(([f, at]) => /\.order$/.test(f) || (/\.absolute$/.test(f) && keeps(f, at))));
  const roles = booleanRoles(contract), styles = (k) => roles.styles(k) && !(fromFigma && props[k].type === 'boolean' && props[k].axis !== true && placesOnly(k));
  const { gone, whole } = roles;
  // (off by default as booleanRoles says it, with the styles read here)
  const offByDefault = new Set(Object.entries(props).filter(([k, p]) => p.type === 'boolean' && !whole(k) && !styles(k) && p.default === false).map(([k]) => k));
  const booleans = Object.entries(props).filter(([k, p]) => p.type === 'boolean' && !whole(k) && !styles(k)).map(([k, p]) => ({ key: k, figma: p.figma, default: p.default, shows: p.shows || [] }));
  const axes = Object.entries(props).filter(([k, p]) => !whole(k) && (p.type === 'enum' || (p.type === 'boolean' && styles(k))))
    .map(([k, p]) => ({ key: k, figma: p.figma, values: p.type === 'enum' ? [p.default, ...p.values.filter((v) => v !== p.default && !gone(k).includes(v))] : [p.default, !p.default], boolean: p.type === 'boolean' }))
    // figma-standard rule 1: props and booleans first, then the axes in the house's order (audit-settings axisOrder)
    .sort((a, b) => (AXES.includes(a.key) ? AXES.indexOf(a.key) : a.boolean ? -1 : AXES.length) - (AXES.includes(b.key) ? AXES.indexOf(b.key) : b.boolean ? -1 : AXES.length));
  const text = Object.entries(props).filter(([, p]) => p.type === 'string').map(([k, p]) => ({ key: k, figma: p.figma, default: p.default }));
  // an instance swap property and the instances it may swap: the one a part names where several swap it, else each
  // that lists it (the drawing links it to the one whose default is its component)
  const swaps = Object.entries(props).filter(([, p]) => p.type === 'instance' && p.figma).map(([k, p]) => ({ key: k, figma: p.figma, parts: p.swaps || [] }));
  // a value as the library writes it: its own spelling where the contract keeps one, else the house's
  // (a False/True axis's by its word: its figmaValues are the library's two, in its order)
  const show = (a, v) => { const q = props[a.key]; return q.figmaValues && q.values ? q.figmaValues[q.values.indexOf(v)] ?? figmaWord(v) : (a.boolean && (q.figmaValues || []).find((x) => x.toLowerCase() === String(v))) || figmaWord(v); };
  // every combination of the axes, less those the contract says are not drawn (its invalid list, a canvas fact)
  const notDrawn = Array.isArray(contract.invalid) ? contract.invalid : [];
  const grid = axes.reduce((acc, a) => acc.flatMap((w) => a.values.map((v) => ({ ...w, [a.key]: v }))), [{}])
    .filter((w) => !notDrawn.some((x) => holdsAt(x, w)));
  // where each is placed in the set's grid: a row per combination of the axes but the last, a column per value of
  // the last, so a combination not drawn leaves its cell empty rather than shifting the rest of its row
  const last = axes[axes.length - 1];
  const rowKeys = [...new Set(grid.map((w) => JSON.stringify(axes.slice(0, -1).map((a) => w[a.key]))))];
  const cellOf = (w) => (last ? [rowKeys.indexOf(JSON.stringify(axes.slice(0, -1).map((a) => w[a.key]))), last.values.indexOf(w[last.key])] : [0, 0]);
  // a boolean that takes a layer away somewhere: where it leaves it, the layer is not its
  // (a remove that also asks another boolean is off is one a Figma boolean cannot say: not counted)
  const axisKeys = new Set(axes.map((a) => a.key));
  const hides = (key, id) => (contract.variants || []).some((v) => v.when && v.when[key] === false && Object.keys(v.when).every((k) => k === key || axisKeys.has(k)) && (v.remove || []).includes(id));
  const unheld = new Set();
  const variants = grid.map((w) => {
    const on = Object.fromEntries(booleans.map((b) => [b.key, true]));
    const anatomy = expand(contract, { ...w, ...on });
    for (const [id, e] of Object.entries(anatomy)) for (const x of unheldIn(id, e)) unheld.add(x);
    // (an absolute part rests where the booleans' defaults put it: Figma moves it by its constraints only on a resize,
    // not when a sibling a boolean shows comes and goes, so a main drawn with every boolean on kept the place one of
    // them gives, a loading button's spinner beside an icon it does not show)
    const rest = expand(contract, { ...w });
    for (const [id, e] of Object.entries(anatomy)) if (e.absolute && rest[id] && rest[id].absolute) e.absolute = rest[id].absolute;
    // each element a boolean shows: there with it on, gone with it off
    // not where the contract has it stay with the boolean off that elsewhere takes it away (a label's Optional, there
    // whatever its Indicator says, when not required); a layer one boolean names is its; one gone only with its parent goes by that parent's (a button by its own
    // Show secondary button, not the Show buttons of the row it is in)
    for (const b of booleans) { const off = expand(contract, { ...w, ...on, [b.key]: false }); for (const id of Object.keys(anatomy)) if ((b.shows.includes(id) && !(off[id] && hides(b.key, id))) || (!off[id] && !anatomy[id].shownBy)) anatomy[id] = { ...anatomy[id], shownBy: b.figma, shownKey: b.key }; }
    // a boolean shows the topmost of what it shows: the layers inside go with it (one boolean by its key: two props
    // may share a Figma name, Title the boolean and Title the words)
    for (const e of Object.values(anatomy)) if (e.shownKey && e.parent && anatomy[e.parent] && anatomy[e.parent].shownKey === e.shownKey) e.under = true;
    for (const e of Object.values(anatomy)) if (e.under) { delete e.shownBy; delete e.shownKey; delete e.under; }
    // (a layer such a boolean shows may hold the boolean's name in its id, and derive records the layer's own name beside it;
    // one recorded without is drawn by its id's words, and said: which of them are the boolean's is not known)
    for (const [id, e] of Object.entries(anatomy)) if (e.shownBy && e.name == null && offByDefault.has(e.shownKey) && ownLayerId(id, e, offByDefault) !== id && slotLayerName(e, props) == null) unheld.add(`${id}'s name: the contract records none, and its id may hold its boolean's (${e.shownBy}), drawn as ${partName(id)}`);
    // (a graphic no asset names keeps none: a swap prop's default is not taken for it, no-guess audit row 91)
    for (const [id, e] of Object.entries(anatomy)) if (e.kind === 'instance') { const by = e.swappedBy ? swaps.filter((x) => x.key === e.swappedBy) : swaps.filter((x) => x.parts.includes(id)); if (by.length) anatomy[id] = { ...e, swapProps: by.map((x) => x.key) }; }
    // (its words the prop's default, as its property's, so a text Figma refuses to link, one inside a slot, still reads so)
    for (const e of Object.values(anatomy)) if (e.kind === 'text') { const t = text.find((x) => e.content === `{${x.key}}`); if (t) { if (t.default != null) e.text = t.default; e.textKey = t.key; } }
    // an instance whose styling stays as walked (derive's asWalked: its main not resolved), as that component: its unsaid
    // clip is none, as the walk records a clip wherever one is (the drawing clears its main's). Not an icon whose clip
    // derive's ownGlyph folded into it as its own (the contract's clipFolded, at the combinations it holds at): it clips
    const at = { ...w, ...on }, foldedHere = (id) => ((contract.clipFolded || {})[id] || []).some((c) => holdsAt(c, at));
    for (const [id, e] of Object.entries(anatomy)) if (e.kind === 'instance' && foldedHere(id)) anatomy[id] = { ...e, folded: true };
    // (and, folded or not, open where derive says (the contract's `open`: every instance mains did not resolve): its
    // layers are stated as walked, never cut to their overrides, so one stating no fill has none; to-figma's override)
    for (const [id, e] of Object.entries(anatomy)) if (e.kind === 'instance' && !(contract.code || {}).from && ((contract.open || {})[id] || []).includes(e.key ? `${e.component}#${e.key}` : e.component)) anatomy[id] = { ...e, open: true };
    // a size Figma keeps while hugging what it holds out of its flow only (derive's hugHeld, at the combinations it
    // holds at): drawn hugging at it
    const heldHere = (id) => ['width', 'height'].filter((ax) => ((contract.hugHeld || {})[`${id}.${ax}`] || []).some((c) => holdsAt(c, at)));
    for (const [id, e] of Object.entries(anatomy)) { const ax = heldHere(id); if (ax.length) anatomy[id] = { ...e, hugHeld: ax }; }
    for (const [id, e] of Object.entries(anatomy)) if (e.kind === 'instance' && !e.folded && ((contract.asWalked || {})[id] || []).includes(e.key ? `${e.component}#${e.key}` : e.component)) anatomy[id] = { ...e, walked: true };
    return { name: axes.map((a) => `${a.figma}=${show(a, w[a.key])}`).join(', '), cell: cellOf(w), anatomy: Object.fromEntries(Object.entries(anatomy).map(([id, e]) => [id, { ...e, name: layerName(id, e, contract.props || {}) }])) };
  });
  const slots = Object.values(contract.props || {}).filter((p) => p.type === 'slot' && p.figma).map((p) => ({ figma: p.figma, settings: p.settings || null, description: p.description || '', preferred: p.preferred || [], ...(p.preferredTypes && { types: p.preferredTypes }) }));
  // (two properties of one name on a placed instance, whose values the contract says as its gap alone, derive's twin-props:
  // set by no `with`, so the drawing says them too)
  const twinProps = ((contract.unstated || {}).gaps || []).filter((g) => g.kind === 'twin-props').map((g) => g.at);
  return { name: /^[a-z][A-Za-z0-9-]*$/.test(contract.component) ? sentence(contract.component) : contract.component, ...(twinProps.length && { twinProps }), slots, axes: axes.map((a) => a.figma), asSet: (contract.code || {}).from !== 'code' && axes.some((a) => props[a.key].figmaValues), booleans: booleans.map((b) => ({ key: b.key, figma: b.figma, default: b.default })), axisDefaults: Object.fromEntries(axes.map((a) => [a.figma, show(a, a.values[0])])), swaps: swaps.map((x) => ({ key: x.key, figma: x.figma, ...(typeof props[x.key].default === 'string' && { default: props[x.key].default }) })), text: text.map((t) => ({ key: t.key, figma: t.figma, default: t.default })), unplaced: variants.flatMap((v) => Object.entries(v.anatomy).filter(([, e]) => e.placeUnrecorded).map(([id]) => `${id} at ${v.name}: no point recorded (placeUnrecorded), not placed`)), unheld: [...unheld], notDrawn: Object.keys(props).filter((k) => gone(k).length).map((k) => (whole(k) ? `${props[k].figma || k} (it takes the whole component away)` : `${props[k].figma || k}=${gone(k).join(', ')} (takes the whole component away)`)), order: Object.entries(props).filter(([, p]) => p.figma).map(([k]) => k), fromCode: (contract.code || {}).from === 'code', walked: !!(contract.figma && contract.figma.id) && (contract.code || {}).from !== 'code', align: ALIGN_DATA.toFigma, size: Object.fromEntries(SIZE_ROWS), cleared: CLEARED, rows: Math.max(rowKeys.length, 1), cols: last ? last.values.length : 1, variants };
}

/* An instance's property a contract's `with` sets, by its name and the value's type: two of one name (Title the
   boolean, Title the words) are told apart by what the value is; a number is words. An instance's properties carry no
   variant options, so in the plugin a variant is taken only as the one property of its name;
   a `with` that states the property's own key (Label#1:3, Figma's name and id; an axis's is its name) sets that one and no other; by its bare name,
   of several of one name, the one the value fits; where none or more than one does, none is (undefined, said by the caller). Inlined into the plugin. Tested by
   test-to-figma.mjs. */
export function propKeyFor(defs, name, v) {
  const named = Object.keys(defs).filter((x) => bareProp(x) === name), own = defs[name];
  // (a true or a false is never an axis of other words, whose bare name a boolean may share)
  const otherWords = own && own.type === 'VARIANT' && typeof v === 'boolean' && named.length > 1 && !(own.variantOptions || [own.value]).some((o) => /^(true|false)$/i.test(String(o)));
  if ((own && !otherWords) || bareProp(name) !== name) return own ? name : undefined;
  if (named.length === 1) return named[0];
  const yesNo = typeof v === 'boolean' || /^(true|false)$/i.test(String(v));
  const words = (typeof v === 'string' || typeof v === 'number') && !(yesNo && named.some((x) => defs[x].type === 'BOOLEAN'));
  const fits = (d) => d.type === 'BOOLEAN' ? yesNo : d.type === 'VARIANT' ? (d.variantOptions || []).some((o) => o === String(v) || (yesNo && o.toLowerCase() === String(v).toLowerCase())) : (d.type === 'TEXT' || d.type === 'INSTANCE_SWAP') && words;
  const fit = named.filter((x) => fits(defs[x]));
  return fit.length === 1 ? fit[0] : undefined;
}

/* A value as a variant axis of these options spells it: a boolean word by its letters (a reading says True where the axis
   says true), any other as it is. Inlined into the plugin. */
export function axisWord(options, v) {
  return options.includes(String(v)) ? String(v) : options.find((o) => /^(true|false)$/i.test(o) && o.toLowerCase() === String(v).toLowerCase()) || String(v);
}

/* The variant (of `names`) a placed component `e` states: the one whose axis values hold every value its props state, the
   size axis its width where an option is that number, the image axis its image. What it leaves unstated is the set's
   default variant's (`dflt`, its name), as Figma places a set (ComponentSetNode.defaultVariant: "the variant that would be
   inserted when dragging in a component set") and keeps a property not set (InstanceNode.setProperties: "Existing
   properties that are non-specified in the function will maintain their current value"). { name }, else { said }: why
   none is taken; never the first of several, whose order is the store's (33c99169). Inlined into the plugin. Tested by
   test-to-figma.mjs. */
export function variantFor(names, e, { dflt = null, sizeAxis = null, imageOf = () => null } = {}) {
  const all = names.map((name) => [name, variantValues(name)]), stated = {}, not = {};
  for (const k of new Set(all.flatMap(([, vv]) => Object.keys(vv)))) {
    const options = [...new Set(all.map(([, vv]) => vv[k]).filter((x) => x !== undefined))];
    const image = imageOf(k, options);
    if (e.with && k in e.with) stated[k] = axisWord(options, e.with[k]);
    else if (sizeAxis && k.toLowerCase() === sizeAxis.toLowerCase() && options.every((o) => /^\d+$/.test(o)) && options.includes(String(e.width))) stated[k] = String(e.width);
    else if (image) (e.image ? stated : not)[k] = image;
    if (k in stated && !options.includes(stated[k])) return { said: `no variant has ${k}=${stated[k]}` };
  }
  const words = (o) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join(', ');
  const fit = all.filter(([, vv]) => Object.entries(stated).every(([k, v]) => vv[k] === v) && Object.entries(not).every(([k, v]) => vv[k] !== v));
  if (fit.length === 1) return { name: fit[0][0] };
  if (!fit.length) return { said: `no variant has ${[words(stated), ...Object.entries(not).map(([k, v]) => `${k} other than ${v}`)].filter(Boolean).join(', ')} together` };
  const open = [...new Set(fit.flatMap(([, vv]) => Object.keys(vv)))].filter((k) => !(k in stated)), d = dflt ? variantValues(dflt) : null;
  const filled = d ? fit.filter(([, vv]) => open.every((k) => vv[k] === d[k])) : [];
  return filled.length === 1 ? { name: filled[0][0] } : { said: `${fit.length} variants fit, ${open.join(', ')} not stated and ${d ? `none at the default's ${words(Object.fromEntries(open.map((k) => [k, d[k]])))}` : 'its set\'s default variant not known'}` };
}

/* A property added under the name the contract gives it, and its key. Figma numbers one added under a name another has
   (Icon2) and lets it be renamed to that name (figma-fact:two-properties-can-share-a-name). Inlined into the plugin. */
export function addNamed(set, figma, type, value, more) {
  const name = bareProp(figma), key = set.addComponentProperty(name, type, value, more), got = bareProp(key);
  return got !== name && got.startsWith(name) && /^\d+$/.test(got.slice(name.length)) ? set.editComponentProperty(key, { name }) : key;
}

/* A set's text, boolean and swap properties, made in the plan's order and kept by the contract key (`refs`), never by
   name: two props of one name are two properties. Each made with the default the contract states, as Figma requires one
   (addComponentProperty's defaultValue); a prop with none is not made, and said (no-guess audit rows 20 and 91: a text's
   default was its name, a swap's the first drawn instance's main). A swap's default is the component the contract names
   by key (`default`), made from the drawn instance of that main (`mainOf`: each instance's main, { id, key }); the walk
   records no swap property's default yet (props.<name>.defaultValue, a component key), so a swap from a stored spec is
   said. Inlined into the plugin. Tested by test-to-figma.mjs. */
export function makeProps(P, set, comps, mainOf, refs, defaults, missing, recorded = null, idsRecorded = false) {
  for (const key of P.order || []) {
    const t = P.text.find((x) => x.key === key), b = P.booleans.find((x) => x.key === key), sw = (P.swaps || []).find((x) => x.key === key);
    if (t) { if (typeof t.default === 'string' || typeof t.default === 'number') refs[t.key] = addNamed(set, t.figma, 'TEXT', String(t.default)); else missing.say('unstated', `${t.figma} (a text property with no default stated: not made)`); }
    else if (b) { if (typeof b.default === 'boolean') refs[b.key] = addNamed(set, b.figma, 'BOOLEAN', b.default); else missing.say('unstated', `${b.figma} (a boolean property with no default stated: not made)`); }
    // (a walked contract's swap default is the component its walk recorded, `recorded` (sw.key → { id }, reached by id or
    // key before this runs, the walk's swapDefaults, snapshot 0.135.0 on); none reached, not made, said)
    else if (sw && recorded) {
      const r = recorded.get(sw.key);
      if (r) { defaults.set(sw.key, r.id); refs[sw.key] = addNamed(set, sw.figma, 'INSTANCE_SWAP', r.id); }
      else missing.say('unstated', `${sw.figma} (an instance swap property whose default ${idsRecorded ? 'its walk does not record, or whose component was not reached' : 'is not recorded by key: retake at 0.135.0'}: not made)`);
    }
    else if (sw) {
      if (typeof sw.default !== 'string') { missing.say('unstated', `${sw.figma} (an instance swap property whose default is not recorded: not made; the walk's props.<name>.defaultValue, a component key)`); continue; }
      const placed = comps.flatMap((c) => Object.entries(c.anatomy).filter(([id]) => !(c.inner && c.inner.has(id))).map(([id, e]) => [c.nodes[id], e])).filter(([n, e]) => e.swapProps && e.swapProps.includes(sw.key) && mainOf.get(n));
      // (a default from a reading of code names a glyph, not a component's key: no instance is matched to it by name)
      if (!/^[0-9a-f]{40}$/.test(sw.default)) { missing.say('unstated', `${sw.figma} (its default ${sw.default} is a name, not a component's key: not made)`); continue; }
      const at = placed.find(([n]) => mainOf.get(n).key === sw.default);
      if (at) { defaults.set(sw.key, mainOf.get(at[0]).id); refs[sw.key] = addNamed(set, sw.figma, 'INSTANCE_SWAP', mainOf.get(at[0]).id); } else missing.say('undrawn', `${sw.figma} (no instance of its default ${sw.default} drawn)`);
    }
  }
}

/* The dash and gap a dashed CSS border draws at, by its width: what the code states as `dashed` and no length (a computed
   style holds `border-style: dashed` and no dash array, so no length can be read) is drawn as the browser draws it.
   Measured, not chosen: headless Chrome, `border: Npx dashed` on a 200px box, the top edge's pixel runs read from a
   screenshot (probe 2026-12-05, tools/component-contract/probe-dash.mjs): width 1 -> dash 3, gap 2; 2 -> 6, 4; 3 -> 6, 3; 4 -> 8, 4;
   6 -> 12, 6 (5); 8 -> 16, 9. So under 3px a dash is 3x the width and a gap 2x, from 3px a dash is 2x and a gap 1x (Chrome
   stretches the gap to fit the edge, +-1px at 200px, which a nominal pattern does not). Inlined into the plugin. */
// (one pattern for the box, the widest side wins: Figma has one dash pattern a node, where CSS dashes each side by its own width)
export function dashedFor(width) {
  const w = width > 0 ? width : 1;
  return w < 3 ? [3 * w, 2 * w] : [2 * w, w];
}

/* An update in place: each drawn property (`fresh`, beyond the variants) paired with the library's one (`target`) of
   its name and type. Two or more of one name and type, on either side, are never paired by their order (no-guess audit
   row 52): they are `ambiguous`, told apart by the layers they link to or refused (PATCH_AFTER); `gone`, the library's that none pairs. Inlined into the plugin. Tested by
   test-to-figma.mjs. */
export function pairProps(target, fresh) {
  const paired = new Map(), used = new Set(), ambiguous = new Set();
  const of = (defs, k, d) => Object.keys(defs).filter((x) => bareProp(x) === bareProp(k) && defs[x].type === d.type);
  for (const [k, d] of Object.entries(fresh)) {
    if (d.type === 'VARIANT') continue;
    const was = of(target, k, d);
    // (none of the library's to pair with: new, whatever the drawing holds of that name)
    if (was.length > 1 || (was.length && of(fresh, k, d).length > 1)) { ambiguous.add(`${bareProp(k)} (${d.type})`); for (const x of was) used.add(x); continue; }
    if (was.length) { used.add(was[0]); paired.set(k, was[0]); }
  }
  return { paired, gone: Object.keys(target).filter((k) => target[k].type !== 'VARIANT' && !used.has(k)), ambiguous: [...ambiguous] };
}

/* The kinds of gap a drawing says (toolkit-standard §D 15), each in one line; the two marked `assisted` are drawn by less
   than an exact key, so they are counted by rule and are no gap. A row's words are `missing`'s, as its readers take them. */
export const GAP_KINDS = {
  unstated: { is: 'neither the contract nor the snapshot states it' },
  ambiguous: { is: 'several answer to what is stated, and which one is not' },
  unreached: { is: 'stated, and not found, not answered or not loaded in Figma' },
  refused: { is: 'Figma refused the write, or kept another value' },
  'no-figma-form': { is: 'Figma or its plugin API holds no such thing there' },
  unlinked: { is: 'drawn at its value, without the style it names' },
  kept: { is: 'the library holds it and the drawing states none: the update in place left it' },
  undrawn: { is: 'stated, and not in the drawing as stated: its layer is not there, was made again, or came out otherwise' },
  'by-name': { is: 'a variable bound by its name, its collection not reached or not stated', assisted: true },
  'lowest-id': { is: 'one of several copies of a variable in the file, taken by the lowest id', assisted: true },
};
/* What a drawing, an update in place and a text's ranges could not write (`missing`): a Set of rows, each said with its kind
   (`say`) and every place it was met (`at`, the part being drawn unless handed in); `again` adds this place to the rows a
   test finds, false where it finds none. `unstated` is the rows still held in the one shape, { gaps: [{ at, kind, why }],
   assisted }, `at` the first place; a row met at more than one carries their `count` and `paths` (none for `unstated(false)`).
   A row taken back is in neither. Written into the plugin code. */
export function gapList(at = () => 'the drawing') {
  const missing = new Set(), said = new Map();
  missing.say = (kind, why, where = at()) => {
    if (!Object.prototype.hasOwnProperty.call(GAP_KINDS, kind)) throw new Error(`no gap kind ${kind}`);
    if (!missing.has(why)) said.set(why, { at: new Set(), kind });
    said.get(why).at.add(where);
    return missing.add(why);
  };
  missing.again = (test) => { const rows = [...missing].filter((why) => test(String(why))); for (const why of rows) said.get(why).at.add(at()); return rows.length > 0; };
  missing.kindOf = (why) => said.get(why).kind;
  missing.unstated = (paths = true) => {
    const gaps = [], assisted = {};
    for (const why of missing) { const { at: met, kind } = said.get(why), all = [...met]; if (GAP_KINDS[kind].assisted) assisted[kind] = (assisted[kind] || 0) + 1; else gaps.push({ at: all[0], kind, why: String(why), ...(all.length > 1 && { count: all.length, ...(paths && { paths: all }) }) }); }
    return { gaps, assisted };
  };
  return missing;
}

/* What the plugin runs: the plan drawn, every value bound to the variable,
   style or component the contract names; what it could not bind, listed.
   Drawn on `page`, the run's own, whichever page Figma shows meanwhile. */
const RUNTIME = async (P, K, page = figma.currentPage, made = [], started = globalThis.__drawingStarted) => {
  // where the drawing is: its variant, part and call (`step`); a gap's `at` is the first two
  const doing = { variant: '', part: '', what: '' };
  const missing = gapList(() => [doing.variant, doing.part].filter(Boolean).join(' › ') || 'the drawing');
  // (a walked contract draws by the ids and keys its walk recorded, never a name or a place: no-guess audit rows 4, 55, 57,
  // 58, 60; a screen's are toolkit-general's)
  const byIds = !!P.walked && !P.screen;
  // (each name the tokens or the library file give two styles or sets of, keyed by neither: said, no-guess audit row 58)
  const unkeyedSaid = (u) => missing.say('unstated', `${u} (the walk records it by name alone, and no name is looked up in the library file: not drawn until the walk keys it)`);
  for (const u of K.unkeyed || []) unkeyedSaid(u);
  for (const at of P.twinProps || []) missing.say('undrawn', `${at} (properties of one name, which the contract states as a gap: none of them set)`, at.slice(0, at.indexOf(' #')));
  for (const n of P.ownUnmatched || []) missing.say('undrawn', `${n.ids.join(', ')}, cut as a component's own in ${n.name || 'its one variant'} (no variant drawn shows them: not drawn)`);
  for (const a of K.ambiguous || []) missing.say('ambiguous', `${a} (two of that name with different keys: which one is not stated, none taken)`);
  // what this run made, kept here and not in the page's record alone: a run the runner gave up on records nothing
  // there, and its parts were left on the page for the next drawing to refuse
  // and its recorder passed in, not read from a global a newer run would have replaced
  // each variant it makes asks the token again, so a run given up on mid-build stops at its next variant too
  const gone = () => typeof __token !== 'undefined' && figma.root.getSharedPluginData(DATA_NS, 'to-figma-running') !== String(__token);
  const mine = (id) => { made.push(id); if (started) started(id); if (gone()) throw new Error('this drawing was given up on; it stopped'); };
  /* A screen drawn in place (P.screen.into): the frame it is carried onto, and the carrying. Every property a frame has
     (P.frameProps, figma-nodes.json) is written from the drawn frame, the ones only Figma writes refused and passed by;
     its variables bound or unbound to match, its styles, then its children moved in. So the frame equals a new drawing,
     whatever it held before (an auto layout, a padding, a binding the screen does not state). Its prototype reactions,
     annotations and export settings are the file's, kept; a frame on Figma's legacy auto layout keeps that version. */
  let screenTarget = null;
  // (a screen's slot samples the design did not put there: hidden while the drawing runs, taken out at its end)
  const screenSamples = [];
  const SCREEN_KEEP = new Set(['id', 'name', 'parent', 'children', 'removed', 'x', 'y', 'relativeTransform', 'absoluteTransform', 'absoluteBoundingBox', 'absoluteRenderBounds', 'boundVariables', 'fillStyleId', 'strokeStyleId', 'effectStyleId', 'gridStyleId', 'backgroundStyleId', 'backgrounds', 'width', 'height', 'devStatus', 'locked', 'expanded', 'reactions', 'exportSettings', 'annotations']);
  const screenInto = async (from, to) => {
    // everything that can wait on Figma first (the variables and modes the drawn frame binds), so the frame in place is
    // only touched once nothing more can fail: then its children go, the drawn ones move in, and each property is written
    // in the order Figma takes them (a wrap before its spacing, a grid before its counts, the sizing modes last, after the
    // children, so a hugging axis is never fixed by a resize)
    const LATER = new Set(['layoutMode', 'layoutWrap', 'gridRowCount', 'gridColumnCount', 'layoutSizingHorizontal', 'layoutSizingVertical', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'explicitVariableModes']);
    const PAINTED = ['fills', 'strokes', 'effects', 'layoutGrids'];
    const bound = from.boundVariables || {};
    const vars = [];
    for (const [k, a] of Object.entries(bound)) if (!PAINTED.includes(k) && a && a.id) vars.push([k, await read(`the variable ${a.id} the frame's ${k} is bound to`, () => figma.variables.getVariableByIdAsync(a.id), true)]);
    const modes = [];
    for (const [cid, mid] of Object.entries(from.explicitVariableModes || {})) modes.push([await read(`the collection ${cid} the frame sets a mode of`, () => figma.variables.getVariableCollectionByIdAsync(cid), true), mid]);
    // (a mode the old frame sets and the screen does not, cleared by its collection object: the id form throws under
    // dynamic page access)
    const unset = [];
    for (const cid of Object.keys(to.explicitVariableModes || {})) if (!(cid in (from.explicitVariableModes || {}))) unset.push(await read(`the collection ${cid} the frame sets a mode of`, () => figma.variables.getVariableCollectionByIdAsync(cid), true));
    // (a value Figma refuses on the frame is said, never dropped: only a read-only property is passed over in silence)
    const held = new Set(vars.filter(([k, v]) => !v && (to.boundVariables || {})[k]).map(([k]) => k));
    const write = (k) => { if (held.has(k)) return; let v; try { v = from[k]; } catch (e) { return; } if (v === undefined || v === figma.mixed || typeof v === 'function') return; try { to[k] = v; } catch (e) { const m = String(e && e.message || e); if (!/read.?only|no setter|cannot set/i.test(m)) missing.say('refused', `the frame's ${k} (Figma refused it: ${m.split('\n')[0]})`); } };
    for (const c of [...to.children]) c.remove();
    // (a binding the screen does not state, undone before any value is written where it was)
    for (const k of Object.keys(to.boundVariables || {})) if (!(k in bound) && !PAINTED.includes(k)) try { to.setBoundVariable(k, null); } catch (e) { /* not unbindable */ }
    for (const k of ['layoutMode', 'layoutWrap', 'gridRowCount', 'gridColumnCount']) write(k);
    for (const k of P.frameProps || []) if (!SCREEN_KEEP.has(k) && !LATER.has(k)) write(k);
    to.name = from.name;
    for (const c of [...from.children]) to.appendChild(c);
    // (a fixed axis takes the drawn size; a hugging one sizes itself once its children are in)
    // (each axis by its own sizing, which every auto layout has, a grid's included)
    const fixedW = from.layoutMode === 'NONE' || from.layoutSizingHorizontal === 'FIXED';
    const fixedH = from.layoutMode === 'NONE' || from.layoutSizingVertical === 'FIXED';
    if ((fixedW && to.width !== from.width) || (fixedH && to.height !== from.height)) to.resize(fixedW ? from.width : to.width, fixedH ? from.height : to.height);
    for (const k of ['primaryAxisSizingMode', 'counterAxisSizingMode']) write(k);
    // (each axis's sizing through the one setter, sizeAs, as every other sizing in the drawing: written only where Figma
    // takes it, else said; write(k) passed it past the setter, a refusal said only in Figma's words)
    for (const axis of ['layoutSizingHorizontal', 'layoutSizingVertical']) { let v; try { v = from[axis]; } catch (e) { continue; } if (typeof v === 'string') sizeAs(to, axis, v, `the frame ${to.name}`); }
    for (const [k, v] of vars) if (v) try { to.setBoundVariable(k, v); } catch (e) { /* said by the readback */ }
    for (const col of unset) if (col) try { to.clearExplicitVariableModeForCollection(col); } catch (e) { /* said by the readback */ }
    for (const [col, mid] of modes) if (col) try { to.setExplicitVariableModeForCollection(col, mid); } catch (e) { /* said by the readback */ }
    for (const [k, set_] of [['fillStyleId', 'setFillStyleIdAsync'], ['strokeStyleId', 'setStrokeStyleIdAsync'], ['effectStyleId', 'setEffectStyleIdAsync'], ['gridStyleId', 'setGridStyleIdAsync']]) {
      const id = typeof from[k] === 'string' ? from[k] : '';
      if ((to[k] || '') !== id && typeof to[set_] === 'function') try { await tried(`the ${k} of ${to.name}`, () => to[set_](id), 'local'); } catch (e) { /* said by the readback */ }
    }
  };

  // a node Figma puts on the page as it makes it (each figma.create…, each createInstance: parented under
  // figma.currentPage) is marked, until it is placed in the drawing, with its own id (a copy someone makes has another):
  // a run stopped before it placed one (its token taken back, a newer run's sweep) left it on the page, recorded
  // nowhere, and the next drawing refused the page for it; marked, the next one knows it for this tool's and sweeps it
  // (BEFORE, MADE). Its words are MADE's, which this function cannot import
  const unplaced = (x) => { x.setSharedPluginData(DATA_NS, 'to-figma-made', `${typeof __token !== 'undefined' ? __token : ''}:${x.id}`); return x; };
  const placed = (x) => { x.setSharedPluginData(DATA_NS, 'to-figma-made', ''); return x; };
  // a Figma call that never returns (seen mid-run: one text style call in twenty, while the same call alone
  // took 8 ms) is given 8 s and one retry; still nothing, it is reported as not bound and the drawing goes on
  // a run whose token is gone (the runner gave up on it, or a newer drawing took the file) stops at its next call to
  // Figma: left going, one crawled through its imports for an hour and held the file
  // where the drawing is, kept in memory (`doing`: the phase or variant, the part, the call) and written to the file
  // (to-figma-step, with the beat) for the runner, which reads it while the drawing runs and says it when the drawing
  // outruns its time (a timeout with no hint of where cost three redraws): written just before each call that waits on
  // Figma, and otherwise at most every half second, so a drawing of thousands of parts is not thousands of writes; a
  // drawing given up on writes nothing more
  let written = 0;
  const step = (what = '', now = false) => {
    doing.what = what;
    if (gone() || (!now && Date.now() - written < 500)) return;
    written = Date.now();
    figma.root.setSharedPluginData(DATA_NS, 'to-figma-step', `${new Date().toISOString().slice(11, 19)} ${[doing.variant, doing.part, what].filter(Boolean).join(' › ')}`);
    figma.root.setSharedPluginData(DATA_NS, 'to-figma-beat', String(written));
  };
  // a call to Figma that can wait, bounded by its kind (WAITS): a library's import IMPORT_WAIT and one retry; a read of what the
  // file holds (a main component, a node, a collection, a style, a page) one wait of a minute, its silence Figma busy,
  // which no retry helps; a font half a minute. Its answer returned, its failure thrown as Figma threw it, its silence
  // said in `missing` and thrown as `silent`, never taken for an answer (a font left unanswered, taken as loaded, threw
  // "unloaded font"): an import's `(no answer)` refuses the drawing (AFTER), a font's is a row of the reading, and a read
  // of the file's own stops the drawing at once (`busy`, the breaker): nothing after it waits its minute again, the
  // drawing is refused, and the last good one stays, never one drawn from part of the file's answers
  // (its timer cleared once it answers: a drawing makes thousands of these calls)
  // (a slot's preferred instance is imported only to learn its type, and its silence is a row that refuses nothing:
  // `preference`, worded apart from an import's `no answer` so AFTER does not refuse the drawing over it)
  // (the pause before an import's retry: 2 s is a choice, unmeasured; no source gives Figma's throttle window, report 5977a55f)
  const IMPORT_BACKOFF = 2000;
  const WAITS = { import: { ms: IMPORT_WAIT, tries: 2, said: 'no answer' }, local: { ms: 60000, tries: 1, said: 'no answer: Figma busy' }, font: { ms: 30000, tries: 1, said: 'no answer' }, preference: { ms: IMPORT_WAIT, tries: 1, said: `its type unknown: no import gave it in ${IMPORT_WAIT / 1000} s (one may have failed, the other not answered), so it is left out` } };
  let busy = null;
  const busyError = () => Object.assign(new Error(`Figma busy: refused at ${busy.at}`), { busy: busy.row });
  // three library imports in a row left unanswered: the library, or Figma's servers, are not answering, and each more
  // costs 16 s; a drawing of many parts, each importing, outran its nine minutes (2026-12-04). The rest are not asked,
  // said as no answer as the variables' breaker below says it, so the drawing is still refused. Only an import asked with
  // none other in flight counts: a burst asked side by side (the style sets, a set's styles) is slow together, and four
  // of it waiting is not the library silent four times
  let importSilence = 0, importsOut = 0;
  const answer = async (what, f, kind = 'import') => {
    if (gone()) throw new Error('this drawing was given up on; it stopped');
    if (busy) throw busyError();
    if (kind === 'import' && importSilence >= 3) { missing.say('unreached', `${what} (no answer: the library answered none of the last three)`); throw Object.assign(new Error(`${what}: not asked, the library answered none of the last three`), { silent: true }); }
    const w = WAITS[kind];
    const alone = kind === 'import' && importsOut === 0;
    if (kind === 'import') importsOut++;
    try {
      for (let i = 0; i < w.tries; i++) {
        // (an import's retry asked after a pause, never at once: Figma throttles a plugin's library imports asked in a
        // burst, answering 429, https://forum.figma.com/report-a-problem-6/rate-limiting-429-too-many-requests-error-39412;
        // whether the pause lets a hung import answer is unproven, report 5977a55f)
        step(what, true);
        if (i && kind === 'import') await __after(IMPORT_BACKOFF);
        // (no beat on a timer while it waits: the claim's lapse (cloud-draw.mjs) outlasts a call, and a timer inside a cloud call broke
        // it, 2026-12-07)
        const r = await __bounded(Promise.resolve().then(f).then((v) => ({ v }), (e) => ({ e })), w.ms, null);
        if (r && 'v' in r) { if (kind === 'import') importSilence = 0; return r.v; } if (r) { if (kind === 'import' && !(r.e && r.e.refused)) importSilence = 0; throw r.e; }
      }
    } finally { if (kind === 'import') importsOut--; }
    if (alone) importSilence++;
    if (kind === 'local') { if (!busy) busy = { row: `${what} (${w.said})`, at: [doing.variant, doing.part, what].filter(Boolean).join(' › ') }; throw busyError(); }
    missing.say('unreached', `${what} (${w.said})`);
    throw Object.assign(new Error(`${what}: Figma gave no answer`), { silent: true });
  };
  // a read of the file's own whose failure is nothing: said as a row and taken as null (its silence, the breaker, and a
  // drawing given up on stop the drawing)
  // (`held`: what an id a layer holds names; one Figma answers with nothing is said too, never passed over)
  const read = (what, f, held = false) => answer(what, f, 'local').then((x) => { if (!x && held) missing.say('unreached', `${what} (Figma gave none: left as it was)`); return x; }).catch((e) => { if (gone() || (e && e.busy)) throw e; missing.say('refused', `${what} (${String(e && e.message || e)})`); return null; });
  // one whose failure is said too, and taken as null, as its silence is
  const tried = (what, f, kind = 'import') => answer(what, f, kind).catch((e) => { if (gone() || (e && e.busy)) throw e; if (!(e && e.silent)) missing.say('refused', `${what} (${String(e && e.message || e)})`); return null; });
  // a frame on Figma's legacy auto layout, for a part whose stored state only that version holds (derive's `legacy`,
  // marked on the part): a frame of it smaller than its padding (figma-fact:fixed-size-clamped-to-padding), or one centring
  // a lone layer it spaces between (figma-fact:space-between-lone-child-stored-centred), or giving its centre-stroked lines
  // room (figma-fact:line-stroke-room-not-drawable). The plugin API makes every frame
  // on the new version and reads and sets neither, but a clone keeps its original's, a clone of a clone too, through a
  // turn of direction, a parent component and a set (probed live 2026-12-09; set to no layout and back, it takes the new
  // one, so its layout is never taken off). So the library's own frame the stored spec proves legacy (K.legacySeeds: the
  // set's id, a variant's name and the place of each layer down to it, by name too) is cloned once onto the page, its
  // layers removed and every property a frame made here has set to that frame's, its bindings, styles, reactions and
  // this tool's records taken off, held to that frame property by property, then proved legacy (a clone of it padded 10
  // and sized 8 stays 8); each part is a clone of that blank. None found, or none that holds both, the part is made as
  // any frame, on the new version, and said. (Another plugin's shared data on the library's frame, which no call lists,
  // is not read)
  const LEGACY_PROPS = ['name', 'visible', 'locked', 'opacity', 'blendMode', 'isMask', 'maskType', 'effects', 'fills', 'strokes', 'strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'strokeAlign', 'strokeCap', 'strokeJoin', 'strokeMiterLimit', 'dashPattern', 'topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius', 'cornerSmoothing', 'clipsContent', 'layoutGrids', 'guides', 'constraints', 'rotation', 'layoutMode', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'primaryAxisAlignItems', 'counterAxisAlignItems', 'counterAxisAlignContent', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing', 'itemReverseZIndex', 'strokesIncludedInLayout', 'layoutWrap', 'layoutPositioning', 'layoutGrow', 'layoutAlign', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'exportSettings', 'overflowDirection', 'numberOfFixedChildren', 'width', 'height', 'boundVariables', 'fillStyleId', 'strokeStyleId', 'effectStyleId', 'gridStyleId', 'reactions', 'componentPropertyReferences'];
  let legacyBlank;
  // (a property as read, a mixed one so named, one Figma will not read here so named too: never a throw that ends the drawing)
  const legacyRead = (x, k) => { try { const v = x[k]; return typeof v === 'symbol' ? 'mixed' : JSON.stringify(v); } catch (err) { return 'unreadable'; } };
  const legacyOf = async () => {
    const L = K.legacySeeds, said = (why) => { missing.say('refused', `a legacy auto layout frame (${why}): its parts drawn on the new version`); return null; };
    if (!L || !L.set || !(L.seeds || []).length) return said('the library\'s own frames are not in this file');
    const top = await read('the library\'s own component, for a legacy auto layout frame', () => figma.getNodeByIdAsync(L.set));
    if (!top) return said('the library\'s own component was not found in this file');
    const fresh = figma.createFrame(); page.appendChild(fresh); fresh.layoutMode = 'HORIZONTAL';
    const take = (k) => legacyRead(fresh, k);
    try {
      for (const s of L.seeds) {
        const v = top.type === 'COMPONENT_SET' ? top.children.find((c) => c.name === s.variant) : top.type === 'COMPONENT' && top.name === s.variant ? top : null;
        let n = v;
        for (const [i, at] of s.at.entries()) n = n && 'children' in n && n.children[at] && n.children[at].name === s.names[i] ? n.children[at] : null;
        if (!n || (n.type !== 'FRAME' && n.type !== 'COMPONENT') || n.layoutMode === 'NONE') continue;
        // (a clone, put on the page Figma shows as a made node is, moved onto the drawing's page in the same step, nothing
        // waiting between; a component's own frame, an instance of it detached, a frame on its version (probed live 2026-12-09))
        let b;
        if (n.type === 'FRAME') { b = n.clone(); page.appendChild(b); } else { const i = n.createInstance(); page.appendChild(i); b = i.detachInstance(); }
        unplaced(b);
        for (const k of [...b.children]) k.remove();
        b.layoutMode = 'HORIZONTAL';
        for (const f of Object.keys(b.boundVariables || {})) { try { b.setBoundVariable(f, null); } catch (x) { /* held below */ } }
        for (const [f, set] of [['fillStyleId', 'setFillStyleIdAsync'], ['strokeStyleId', 'setStrokeStyleIdAsync'], ['effectStyleId', 'setEffectStyleIdAsync'], ['gridStyleId', 'setGridStyleIdAsync']]) if (b[f]) { try { await tried(`the ${f} of ${b.name}`, () => b[set](''), 'local'); } catch (x) { /* held below */ } }
        try { if ((b.reactions || []).length) await tried(`the reactions of ${b.name}`, () => b.setReactionsAsync([]), 'local'); } catch (x) { /* held below */ }
        try { if ('annotations' in b && (b.annotations || []).length) b.annotations = []; } catch (x) { /* held below */ }
        for (const k of b.getPluginDataKeys()) b.setPluginData(k, '');
        for (const k of b.getSharedPluginDataKeys(DATA_NS)) if (k !== 'to-figma-made') b.setSharedPluginData(DATA_NS, k, '');
        b.resize(fresh.width, fresh.height);
        for (const k of LEGACY_PROPS) if (!['width', 'height', 'boundVariables', 'fillStyleId', 'strokeStyleId', 'effectStyleId', 'gridStyleId', 'reactions', 'componentPropertyReferences'].includes(k) && k in fresh && legacyRead(b, k) !== take(k)) { try { b[k] = fresh[k]; } catch (x) { /* held below */ } }
        const off = LEGACY_PROPS.filter((k) => (k in fresh || k in b) && legacyRead(b, k) !== take(k));
        // (legacy: padded 10 a side and sized 8, it stays 8, where a frame of the new version reads 20)
        const t = b.clone(); t.layoutMode = 'HORIZONTAL'; t.primaryAxisSizingMode = 'FIXED'; t.counterAxisSizingMode = 'FIXED'; t.paddingTop = 10; t.paddingRight = 10; t.paddingBottom = 10; t.paddingLeft = 10; t.resize(8, 8);
        const legacy = t.width < 10 && t.height < 10; t.remove();
        if (!off.length && legacy) return b;
        b.remove();
        if (off.length) missing.say('refused', `a legacy auto layout frame from ${s.names.join(' › ')} (its ${off.join(', ')} not those of a frame made here: not used)`);
      }
      return said('none of the library\'s frames the stored file proves legacy is, in this file');
    } finally { fresh.remove(); }
  };
  const legacyFrame = async () => { if (legacyBlank === undefined) legacyBlank = await legacyOf(); return legacyBlank ? unplaced(legacyBlank.clone()) : null; };
  // (a component's own frame: a clone of that blank made a component, which keeps its version (probed live 2026-12-09), and
  // every property a component made here has set to that one's, held to it as the blank is)
  const legacyComponent = async () => {
    const f = await legacyFrame();
    if (!f) return null;
    const c = unplaced(figma.createComponentFromNode(f)), fresh = figma.createComponent();
    try {
      fresh.layoutMode = 'HORIZONTAL'; c.resize(fresh.width, fresh.height);
      const take = (k) => legacyRead(fresh, k), has = legacyRead;
      const own = LEGACY_PROPS.concat(['description', 'documentationLinks']);
      for (const k of own) if (k in fresh && !['width', 'height', 'boundVariables', 'fillStyleId', 'strokeStyleId', 'effectStyleId', 'gridStyleId', 'reactions', 'componentPropertyReferences'].includes(k) && has(c, k) !== take(k)) { try { c[k] = fresh[k]; } catch (x) { /* held below */ } }
      const off = own.filter((k) => (k in fresh || k in c) && has(c, k) !== take(k));
      if (!off.length) return c;
      missing.say('refused', `a legacy auto layout component (its ${off.join(', ')} not those of a component made here: not used)`); c.remove(); return null;
    } finally { fresh.remove(); }
  };
  // a main imported once per key, its answer kept: each instance asking again made a key that would not answer cost
  // sixteen seconds per instance, and a side navigation of many items outran the drawing's time
  const mains = new Map();
  // a drawing made inside the library's own file, which need not be published (K.ownFile, said by the runner when
  // the scratch file is the library file): a key the file holds is taken from the file, as an import by key answers
  // only a published one. Filled below, one kind at a time and each under `tried`, before any import is asked
  const ownKeys = new Map();
  // (every copy the file holds of one key, as the own-file walk meets them: two copies of a library's collection give
  // one variable two copies under one key, an older one renamed ("color/text/subtlest ⚠️ Potential deprecation") beside
  // the current one. The token asked for by its name takes the copy of that name, never whichever copy the walk met
  // first: a library's page layout drew its text in the renamed copy, 2026-12-08)
  // (variables only: a style or a component under one key is no copy of this kind)
  const sameKey = new Map(), meet = (x) => { if (x && x.key && 'resolvedType' in x) sameKey.set(x.key, [...(sameKey.get(x.key) || []).filter((y) => y.id !== x.id), x]); };
  // the variable collections the library's own component sets explicit modes of, on any of its layers (an instance's
  // too), in its own file: a mode whose collection the tokens do not hold (one another library publishes, its variables
  // hidden) is found there by its name, as the library itself sets it. atlassian's Link set its icon's "Icon color
  // helper" mode and the drawing found no collection under the icon to set it on, 2026-12-07
  let ownModeCols = [];
  // a lent text style's copy can withhold its font (a symbol where the font is) until its library answers: the font
  // of a text that uses it, by the style's key, else the font the snapshot recorded for it by its name (K.styleFonts, styleFontsOf);
  // neither, none, which the loading below says
  const lentFont = new Map(), fontOf = (st) => (typeof st.fontName === 'symbol' ? lentFont.get(st.key) || (K.styleFonts || {})[st.name] || null : st.fontName);
  // (in another file on the Desktop Bridge, a component's, style's or variable's key the cloud imported for the drawing,
  // K.lent: key → what it made in this file, taken by its id; Figma's desktop app can stop answering every import of a
  // plugin, even of a key that does not exist, while it still answers a lookup by id and the cloud answers the import in
  // under a second, 2026-12-07. A key the cloud did not answer is imported here, as before)
  const lent = (key, f) => { const x = K.lent && K.lent[key]; return x ? (x.variable ? figma.variables.getVariableByIdAsync(x.id) : x.style ? figma.getStyleByIdAsync(x.id) : figma.getNodeByIdAsync(x.id)).then((n) => (n && n.key === key ? n : f()), f) : f(); };
  const own = (key, f) => (ownKeys.has(key) ? Promise.resolve(ownKeys.get(key)) : lent(key, f));
  // (a variable hidden from publishing, K.hiddenVars by its key, is never imported (its refusal not the library's answer): no file can, and in Figma's desktop
  // app that import never answers; one the file holds is taken from it, own, and any other is refused at once and said,
  // its token's own value drawn. atlassian's Banner waited on its spacing's space/075 until the drawing gave up, 2026-12-08)
  const importVar = (key) => ((K.hiddenVars || []).includes(key) ? Promise.reject(Object.assign(new Error('hidden from publishing: no file can import it'), { refused: true })) : figma.variables.importVariableByKeyAsync(key));
  // (a text style that binds a variable hidden from publishing, K.hiddenStyles by its key, is refused the same way: its
  // import never answered on desktop, Label/md-medium 55.9 s while variables before and after it answered in under a
  // second, report 74af6cbe, 2026-12-16; one the file holds is taken from it, own, and a text whose style is refused is
  // drawn in the style's recorded values, K.styleValues)
  const importStyle = (key) => ((K.hiddenStyles || []).includes(key) ? Promise.reject(Object.assign(new Error('binds a variable hidden from publishing: its import never answers'), { refused: true })) : figma.importStyleByKeyAsync(key));
  // a key is a set's or a component's: both asked at once, the first that answers taken (asked one after the other, a
  // set import given a component's key was seen never to answer, neither resolving nor failing, and held the drawing)
  const either = (key) => own(key, () => new Promise((ok, no) => { let failed = 0; for (const f of [() => figma.importComponentSetByKeyAsync(key), () => figma.importComponentByKeyAsync(key)]) f().then(ok, () => { if (++failed === 2) no(new Error('neither a set nor a component by that key')); }); }));
  // (a component hidden from publishing, `comp` named _ or ., is never imported outside its own file: no other file can,
  // and in Figma's desktop app that import never answers, and every import the plugin asks after it waits behind it for
  // good: a project's _Dialog modal held the bridge so until the plugin was reopened, while the cloud refused it in 14 ms,
  // 2026-12-07)
  const importMain = (what, key, comp) => {
    if (!mains.has(key)) mains.set(key, !K.ownFile && comp && hiddenFromPublishing(comp) ? (missing.say('unreached', `${what} (hidden from publishing: another file cannot import it)`), Promise.resolve(null)) : tried(what, () => either(key)));
    return mains.get(key);
  };
  // an instance the contract says is exposed, of a lone main that references none of its properties and exposes no instance:
  // Figma refuses to expose a new one and keeps an exposure a clone carries into
  // a component, not onto a page (figma-fact:expose-needs-property-reference), so it is born as a clone of an exposed instance
  // of that main already in this file (the library's own, or another drawing's), held in the variant's root until its place,
  // every other state of it taken back to the main's: its overrides reset, its properties at the main's defaults, its
  // constraints at the start; the contract sets the rest as for any instance. None in the file to clone: a fresh instance,
  // and its exposure is said when it is refused
  const seeds = new Map();
  const seedOf = (main) => {
    if (!seeds.has(main.id)) seeds.set(main.id, read(`the exposed instances of ${main.name}`, () => main.getInstancesAsync()).then((xs) => (xs || []).find((i) => i.isExposedInstance && !i.removed && !i.getSharedPluginData(DATA_NS, 'to-figma-made')) || null));
    return seeds.get(main.id);
  };
  const born = async (main, e, root) => {
    const lone = P.walked && e && e.exposed === true && main.type === 'COMPONENT' && !(main.parent && main.parent.type === 'COMPONENT_SET');
    if (!lone || main.findAll((x) => (x.componentPropertyReferences && Object.keys(x.componentPropertyReferences).length) || (x.type === 'INSTANCE' && x.isExposedInstance)).length) return main.createInstance();
    const seed = await seedOf(main);
    if (!seed) return main.createInstance();
    const n = seed.clone();
    root.appendChild(n);
    resetOverridesOf(n);
    // (shown, as a new instance is: a seed the library hides keeps its own visibility through the clone and the reset,
    // figma-fact:clone-keeps-own-visibility; a split button's menu slot was cloned from a text field's hidden one and drawn
    // hidden, its menu empty, 2026-12-10)
    if (!n.visible) n.visible = true;
    // (at the start, as the contract states it where it states none: the walk omits MIN/MIN as Figma's default (code.js,
    // snapshot 0.61.0), so none stated is MIN; one stated is set with the contract's other values)
    n.constraints = { horizontal: 'MIN', vertical: 'MIN' };
    const defs = main.componentPropertyDefinitions, back = Object.fromEntries(Object.entries(n.componentProperties).filter(([k, v]) => defs[k] && defs[k].type !== 'VARIANT' && v.value !== defs[k].defaultValue).map(([k]) => [k, defs[k].defaultValue]));
    if (Object.keys(back).length) n.setProperties(back);
    return n;
  };
  // every call to Figma is made up front, side by side, then the layers are built without waiting on it:
  // with Figma in the background each call waits its turn for a slow tick, and a drawing that made its
  // hundreds of calls one after another took minutes
  // variables by the keys the runner looked up in the library file (listing a library's variables from
  // here hung for a minute at a time)
  const els = P.variants.flatMap((v) => Object.values(v.anatomy));
  const names = new Set();
  // (and the variables the library's set binds its stroke's weight to, setStroke's `bound`)
  // (a token is a name the keys or values the store gave hold, never a string because it holds "/": no-guess audit row 62)
  const isToken = (t) => (byIds && !!K.varTable && t in K.varTable) || (!!K.vars && t in K.vars) || (!!K.values && t in K.values) || Object.keys(K.held || {}).some((h) => h.endsWith(`\0${t}`));
  for (const t of ((P.setSize || {}).stroke || {}).bound || []) if (typeof t === 'string') names.add(t);
  // (and the paints the library's set strokes with, as the walk names them)
  for (const t of (P.setSize || {}).strokes || []) if (typeof t === 'string' && isToken(t)) names.add(t);
  // (and the set's own fills and the variables its corners, padding and gap bind, as a walk from 0.135.0 records them)
  for (const t of [...((P.setSize || {}).fills || []), ...Object.values((P.setSize || {}).bindings || {}).flat()]) if (typeof t === 'string' && isToken(t)) names.add(t);
  for (const e of els) for (const t of [...[e.background, e.color, e.border && e.border.color, ...(Array.isArray(e.hiddenFills) ? e.hiddenFills.map((h) => h.paint) : []), ...(e.styledTextSegments || e.colorRanges || []).map((r) => r.color)].flat().flatMap((p) => (p && p.stops ? p.stops.map((st) => st.color) : [p && p.color ? p.color : p])), ...[].concat((e.border && e.border.width) || []), ...[].concat(e.radius ?? []), e.opacity, e.visible, e.layout && e.layout.gap, e.layout && e.layout.crossGap, e.layout && e.layout.grid && e.layout.grid.rowGap, e.layout && e.layout.grid && e.layout.grid.columnGap, ...Object.values((e.layout && e.layout.padding) || {}), ...Object.values(e.padding || {}), ...Object.values(e.bound || {}), ...((e.shadow && e.shadow.layers) || []).flatMap((l) => [l.color, l.secondaryColor, l.x, l.y, l.blur, l.spread]), e.width, e.height, e.minWidth, e.maxWidth, e.minHeight, e.maxHeight, ...[e, ...(e.styledTextSegments || [])].flatMap((x) => typeRead(x).bound.map(([, n]) => n))].flat()) if (typeof t === 'string' && isToken(t)) names.add(t);
  // (and each variable a reaction sets or reads)
  const inReaction = (v) => { if (!v || typeof v !== 'object') return; if (typeof v.variable === 'string' && isToken(v.variable)) names.add(v.variable); Object.values(v).forEach(inReaction); };
  for (const e of els) inReaction(e.reactions);
  // in the library's own file, each variable its own component binds, by name: the one to draw with, over the snapshot's
  // key, which can name another variable of that name (two collections of one name, from two copies of a library)
  // and, where it is hidden from publishing, one no import reaches
  // (and every candidate of each name, for a mode's collection, which its collection's name decides)
  const bound = new Map(), boundAll = new Map();
  if (K.ownFile) {
    // (the most layers a walk of the library's own component reads before it stops, said)
    const LAYERS = 100000;
    // each kind on its own, so one listing that stalls or fails (listing a library's variables has hung) costs only
    // its own keys, which are then imported as before
    const keep = (xs) => { for (const x of xs || []) if (x && x.key) { meet(x); ownKeys.set(x.key, x); } };
    // not under `tried`: a listing is never a token unbound, which refuses a patch. Each runs to its end: one cut short at
    // a time drew with what it had reached, which a slower machine reached less of (two copies of a variable, a mode's
    // collection, chosen by machine speed). One that fails stops the drawing and names itself; one Figma leaves
    // unanswered for a minute is a read of the file's own (answer, 'local'): the breaker refuses the drawing, Figma busy,
    // and the last good one stays. The beat is kept and a given-up drawing still stops. (`whole` false: a listing made of
    // many calls, each batch bound on its own, never the whole: a big component in a slow Figma is no stall)
    const answered = (what, f) => answer(what, f, 'local').catch((e) => { if (gone() || (e && e.busy)) throw e; throw new Error(`${what} failed: ${e && e.message || e}`); });
    const listing = async (what, f, whole = true) => { if (gone()) throw new Error('this drawing was given up on; it stopped'); step(what, true); keep(await (whole ? answered(what, f) : f())); };
    // the library's own component in its own file: a walked contract's by the node id its walk recorded (the contract's
    // figma.id), held to its key, never one of its name (no-guess audit row 54); any other contract's by its name
    const ownRoots = async () => {
      if (!P.figmaId) return figma.root.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).filter((n) => (n.name === P.name || P.name.endsWith('/' + n.name)) && !drawnPageOf(n));
      const n = await answered(`its own component ${P.figmaId}`, () => figma.getNodeByIdAsync(P.figmaId));
      if (n && (n.type === 'COMPONENT_SET' || n.type === 'COMPONENT') && !drawnPageOf(n) && (!P.figmaKey || n.key === P.figmaKey)) return [n];
      missing.say('unreached', `its own component ${P.figmaId} (${n ? 'not the walked set: another node, or another key' : 'not in this file'}: what it binds is not taken from it)`);
      return [];
    };
    await listing("this file's components", () => figma.root.findAllWithCriteria({ types: ['COMPONENT', 'COMPONENT_SET'] }));
    await listing("this file's text styles", () => figma.getLocalTextStylesAsync());
    await listing("this file's effect styles", () => figma.getLocalEffectStylesAsync());
    await listing("this file's colour styles", () => figma.getLocalPaintStylesAsync());
    await listing("this file's variables", () => figma.variables.getLocalVariablesAsync());
    // what the library's own component takes from other libraries (a text style, an icon, a colour published
    // elsewhere): the file holds a copy of each, which an import by key may never reach (a copy of a community file
    // reaches none of the libraries it was made with), so the keys asked for are taken from the copies its own
    // component uses. Its own set only, never a drawing of it (on a page the drawings record)
    await listing('what its own component takes from other libraries', async () => {
      // (every key the drawing may ask for: a held variable's, a mode's variable, a literal text's typography variable, the
      // library's images, beside the rest)
      const want = new Set([K.styles, K.fillStyles, K.icons, K.vars, K.effects, K.sets, K.held, ...Object.values(K.variants || {})].flatMap((m) => Object.values(m || {}))
        .concat(K.iconContainer || [], K.image || [], Object.values(K.modes || {}).flat().map((m) => m.key), Object.values(K.textVars || {}).map((t) => t.key)).filter((k) => k && !ownKeys.has(k)));
      // each found copy kept as it comes; the lookups stop once every key asked for is found, never at a time
      // (and a literal text's typography variables, each found by its own key or collection below: textVar)
      const wantNames = new Set([...names, ...Object.values(K.modes || {}).flat().map((m) => m.name), ...Object.keys(K.textVars || {})].filter(Boolean));
      // (a name the component does not bind is never found: it keeps the walk going, not the key lookups' waits)
      // (the walk's one bound is its layers: past it the drawing fails, naming it, never binds from the part it reached)
      const keysDone = () => !want.size, done = () => keysDone() && !wantNames.size;
      const take = (x) => { meet(x); if (x && want.has(x.key)) { ownKeys.set(x.key, x); want.delete(x.key); } };
      // (each name's candidates among the component's own layers, never a placed instance or its insides, which can bind
      // another library's variable of that name; two of one name is one the snapshot's key decides, else left to it)
      const seen = boundAll;
      const takeBound = (x) => { if (x && ownVarIds.has(x.id) && wantNames.has(x.name)) { seen.set(x.name, new Map([...(seen.get(x.name) || []), [x.id, x]])); } };
      // (a set named under its page, Page/Set, is found by its own name)
      const roots = !done() ? await ownRoots() : [];
      // (colIds: the collections its layers reach, by a variable bound or a mode set, any layer: a variable key they leave
      // wanted is looked for among their variables below)
      const styleIds = new Set(), varIds = new Set(), ownVarIds = new Set(), insts = [], placed = [], textFont = new Map(), colIds = new Set();
      let mine = false;
      const alias = (v) => { if (!v) return; if (Array.isArray(v)) v.forEach(alias); else if (typeof v === 'object') { if (v.type === 'VARIABLE_ALIAS' && v.id) { varIds.add(v.id); if (mine) ownVarIds.add(v.id); } else Object.values(v).forEach(alias); } };
      const inside = (n, r) => { for (let q = n.parent; q && q !== r; q = q.parent) if (q.type === 'INSTANCE') return true; return false; };
      let walked = 0;
      for (const r of roots) for (const n of [r, ...r.findAll(() => true)]) {
        if (++walked > LAYERS) throw new Error(`${P.name}: its own component has over ${LAYERS} layers, the own-file scan's bound (LAYERS in to-figma.mjs); the drawing stopped rather than bind from part of it`);
        try {
          for (const id of styleIdsOf(n)) styleIds.add(id);
          if (n.type === 'TEXT' && typeof n.textStyleId === 'string' && n.textStyleId && typeof n.fontName !== 'symbol' && !textFont.has(n.textStyleId)) textFont.set(n.textStyleId, n.fontName);
          // (a placed instance's own bindings are its main component's, another library's: never the component's; one the
          // component overrides on the instance, a field its main binds otherwise, is told apart below: its overrides)
          mine = n.type !== 'INSTANCE' && !inside(n, r);
          alias(n.boundVariables);
          for (const paint of [].concat(Array.isArray(n.fills) ? n.fills : [], Array.isArray(n.strokes) ? n.strokes : [])) alias(paint.boundVariables);
          if (n.type === 'INSTANCE') insts.push(n);
          if (n.type === 'INSTANCE' && !inside(n, r)) placed.push(n);
          for (const id of Object.keys(n.explicitVariableModes || {})) colIds.add(id);
        } catch { /* a layer inside another library's instance can need Figma's servers to read: skipped */ }
      }
      const settle = async (what, xs, get, stop = keysDone) => { for (let k = 0; k < xs.length && !stop(); k += 100) { for (const x of await answered(what, () => Promise.all(xs.slice(k, k + 100).map((v) => get(v).catch(() => null))))) for (const y of [].concat(x || [])) take(y); } };
      // a variable the component binds on an instance it places (a slot's padding), on a field that instance's main binds
      // otherwise or not at all: the component's own override, taken as a layer's of its own is. What the main binds is
      // another component's and stays out, and so does anything inside a placed instance, which another main can have
      // set. A library's Banner bound its slot's padding to a spacing variable hidden from publishing: drawn unbound, 2026-12-08
      // (a main not read, or read with no bindings to compare, cannot tell an override from its own binding: none taken.
      // The instance's own fields only: a paint's binding (a fill, a stroke) is left out, its colour drawn as before)
      // (each main read once: the placed instances' are asked again below, among every instance's, and answered from here)
      const mainOfInst = new Map();
      const overrides = (n, m) => { if (!m || !m.boundVariables || typeof m.boundVariables !== 'object') return null; const its = m.boundVariables; mine = true; for (const [f, v] of Object.entries(n.boundVariables || {})) if (JSON.stringify(v) !== JSON.stringify(its[f])) alias(v); mine = false; return null; };
      await settle("its own component's overrides", placed, async (n) => { const m = await n.getMainComponentAsync(); mainOfInst.set(n, m); return overrides(n, m); }, () => false);
      await settle("its own component's styles", [...styleIds], async (id) => { const st = await figma.getStyleByIdAsync(id); if (st && typeof st.fontName === 'symbol' && textFont.has(id)) lentFont.set(st.key, textFont.get(id)); return st; });
      await settle("its own component's variables", [...varIds], async (id) => { const v = await figma.variables.getVariableByIdAsync(id); takeBound(v); if (v) colIds.add(v.variableCollectionId); return v; }, () => false);
      for (const [n, xs] of seen) { const vs = [...xs.values()], one = vs.length === 1 ? vs[0] : vs.find((v) => v.key === (K.vars || {})[n]); if (one) bound.set(n, one); }
      await settle("its own component's placed components", insts, async (n) => { const m = mainOfInst.has(n) ? mainOfInst.get(n) : await n.getMainComponentAsync(); return m ? [m, m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : null] : null; });
      // a variable key its layers leave wanted (bound only on another component, or a mode's variable no layer binds, hidden
      // from publishing): looked for among the variables of the collections its layers reach, which the file holds; one not
      // there is imported as before (an import Figma's servers never answered failed a drawing on every try, the variable
      // in the file all along). Never a walk of the whole file: 160,000 layers took a minute
      // (a name its own layers bind is drawn from that binding, never its snapshot key: that key is not waited for)
      const varKeys = new Set([...Object.entries(K.vars || {}).filter(([n]) => !bound.has(n)).map(([, k]) => k), ...Object.values(K.held || {}), ...Object.values(K.modes || {}).flat().map((m) => m.key), ...Object.values(K.textVars || {}).map((t) => t.key)]);
      const varsDone = () => ![...want].some((k) => varKeys.has(k));
      if (!varsDone() && colIds.size) {
        const cols = await answered('the collections its component reaches', () => Promise.all([...colIds].map((id) => figma.variables.getVariableCollectionByIdAsync(id).catch(() => null))));
        const ids = [...new Set(cols.flatMap((c) => (c && c.variableIds) || []))].filter((id) => !varIds.has(id));
        await settle("the variables of the collections its component reaches", ids, (id) => figma.variables.getVariableByIdAsync(id), varsDone);
      }
      return [];
    }, false);
    await listing('the collections its own component sets modes of', async () => {
      const ids = new Set();
      // (only for a drawing that sets a mode: the walk is a second pass over the component)
      const wantsModes = (P.variants || []).some((v) => Object.values(v.anatomy || {}).some((e) => e && e.modes));
      const roots = wantsModes ? await ownRoots() : [];
      let walked = 0;
      for (const r of roots) for (const n of [r, ...r.findAll(() => true)]) {
        if (++walked > LAYERS) throw new Error(`${P.name}: its own component has over ${LAYERS} layers, the own-file scan's bound; the drawing stopped rather than set modes from part of it`);
        try { for (const id of Object.keys(n.explicitVariableModes || {})) ids.add(id); } catch { /* a layer Figma cannot read now: passed by */ }
      }
      ownModeCols = (await answered('the collections its own component sets modes of', () => Promise.all([...ids].map((id) => figma.variables.getVariableCollectionByIdAsync(id).catch(() => null))))).filter(Boolean);
      return [];
    }, false);
  }
  const lib = K.vars || {};
  // a literal text's typography variable (textVarsOf), in its own map, never the name's key the rest share: the one of
  // the collection the layer names, by its key, among those the component binds (own file), else imported by its key
  // (two bound of that name in collections of that name, with no key to tell them apart: said, never the first taken)
  // a variable's collection, asked as any call that can wait; one that fails or never answers is none
  const collectionOf = (name, v) => read(`the collection of ${name}`, () => figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId));
  const textVar = async (name) => {
    const t = K.textVars[name], cands = [...(boundAll.get(name) || new Map()).values()];
    const byKey = t.key && cands.find((v) => v.key === t.key);
    if (byKey) return byKey;
    const ofCol = [];
    for (const v of cands) { const c = await collectionOf(name, v); if (c && c.name === t.collection) ofCol.push(v); }
    if (ofCol.length === 1) return ofCol[0];
    if (!t.key) { missing.say((ofCol.length ? 'ambiguous' : 'unstated'), ofCol.length ? `${name} (of ${t.collection}: ${ofCol.length} bound here in collections of that name, and no key the snapshot holds tells them apart)` : `${name} (of ${t.collection}: no key the snapshot holds, and the component binds none of that collection here)`); return null; }
    return tried(name, () => own(t.key, () => importVar(t.key)));
  };
  const vars = {};
  // side by side, then once more one at a time for any that went unanswered side by side
  // (two copies or more and not exactly one of the name asked for: the one of the lowest id, its numbers compared as
  // numbers, whatever order the file lists them in, and said: which copy the library means is not known, §D 15)
  const idOrder = (a, b) => { const x = String(a.id).match(/\d+/g) || [], y = String(b.id).match(/\d+/g) || []; for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = Number(x[i] ?? -1) - Number(y[i] ?? -1); if (d) return d; } return 0; };
  // (said where a part takes the name's copy by the lowest id, V: a part that names its collection takes that collection's copy instead, heldVars)
  const copyNote = new Map();
  const named = (n) => {
    const xs = sameKey.get(lib[n]) || [], hits = xs.filter((x) => x.name === n);
    if (hits.length === 1 || (!hits.length && xs.length < 2)) return hits[0];
    const pool = hits.length ? hits : xs, pick = [...pool].sort(idOrder)[0];
    copyNote.set(n, `${n} (${xs.length} copies in this file under its key, ${hits.length ? `${hits.length} of that name` : `none of that name (${xs.map((x) => x.name).join(', ')})`}: bound to the lowest id, ${pick.id})`);
    return pick;
  };
  // a walked contract's variable is the one its walk's table names (K.varTable, the spec's `variables`: id, key and
  // collection), by its id in the library's own file, else imported by its key; of a collection the part names, that
  // collection's; two of the name with nothing to tell them apart, none of it, or none recorded at all, said and unbound
  // (no-guess audit row 55: by name over the snapshot key, the lowest id of several copies, the first of a collection's name)
  const tableCache = new Map();
  const tableVar = (n, col = null) => {
    const at = `${col}\0${n}`;
    if (!tableCache.has(at)) tableCache.set(at, (async () => {
      if (!K.idsRecorded) { missing.say('unstated', `${n} (not recorded by id and key: retake at 0.135.0)`); return null; }
      const all = (K.varTable || {})[n] || [], xs = col ? all.filter((x) => x.collection === col) : all;
      if (xs.length !== 1) { missing.say((!all.length ? 'unstated' : 'ambiguous'), `${n}${col ? ` from ${col}` : ''} (${!all.length ? 'not in its walk\'s table of variables' : `${xs.length} variables of that name in its walk's table${col ? ' of that collection' : ''}: which one is not stated`})`); return null; }
      const x = xs[0];
      if (K.ownFile) { const v = await read(`the variable ${x.id}`, () => figma.variables.getVariableByIdAsync(x.id)); if (v && (!x.key || v.key === x.key)) return v; }
      if (!x.key) { missing.say('unreached', `${n} (no key recorded and not in this file by its id: another file cannot import it)`); return null; }
      // (three in a row with no answer: the library is not answering this file, and the rest are said, as by name below)
      if (tableSilent >= 3) { missing.say('unreached', `${n} (no answer: the library answered none of the last three)`); return null; }
      const v = await tried(n, () => own(x.key, () => importVar(x.key)));
      tableSilent = v ? 0 : missing.has(`${n} (no answer)`) ? tableSilent + 1 : 0;
      return v;
    })());
    return tableCache.get(at);
  };
  let tableSilent = 0;
  const imp = (n) => (bound.has(n) ? Promise.resolve(bound.get(n)) : named(n) ? Promise.resolve(named(n)) : own(lib[n], () => importVar(lib[n])));
  // (a walked contract's each found as a part binds it, V: the part may name the collection, which decides between two)
  if (!byIds) await Promise.all([...names].map(async (n) => { vars[n] = lib[n] || bound.has(n) ? await __bounded(imp(n).catch(() => null), IMPORT_WAIT, null) : null; }));
  // three in a row with no answer: the library is not answering this file, and each more would cost 16 s (a drawing of
  // thirty variables outran its nine minutes); the rest are said as not bound
  let silent = 0;
  for (const n of byIds ? [] : names) {
    if (!(lib[n] || bound.has(n)) || vars[n]) continue;
    if (silent >= 3) { missing.say('unreached', `${n} (no answer: the library answered none of the last three)`); continue; }
    vars[n] = await tried(n, () => imp(n));
    // (one that failed outright is that variable's, not the library's silence)
    // (a refusal of one hidden from publishing is the plugin's, not the library answering: the count stands)
    silent = vars[n] ? 0 : missing.has(`${n} (no answer)`) ? silent + 1 : (K.hiddenVars || []).includes(lib[n]) ? silent : 0;
  }
  // each text variable found up front too, under the same count of a library not answering
  const textVars = {};
  for (const n of Object.keys(K.textVars || {}).filter((x) => K.textVars[x].field)) {
    if (silent >= 3) { missing.say('unreached', `${n} (no answer: the library answered none of the last three)`); textVars[n] = null; continue; }
    textVars[n] = byIds ? await tableVar(n, K.textVars[n].collection || null) : await textVar(n);
    silent = textVars[n] ? 0 : missing.has(`${n} (no answer)`) ? silent + 1 : 0;
  }
  // a name the part being drawn binds from a collection it names (`held`, set per part; K.held: `collection\0name` → key,
  // where that collection's variable is another than the one by name): that collection's, the component's own first
  // (the file's, by its collection's name), else imported by its key; one not reached falls back to the name's, said
  const heldVars = {};
  const ofHolding = async (c, n) => { for (const v of (boundAll.get(n) || new Map()).values()) { const col = await collectionOf(n, v); if (col && col.name === c) return v; } return null; };
  // (or, of the copies the file holds under that key, the one in that collection: two collections of the library's tokens
  // hold one key, and the file a copy in each; of several in it, the lowest id, as named)
  const copyIn = async (c, key) => { const hit = []; for (const x of sameKey.get(key) || []) { const col = await collectionOf(x.name, x); if (col && col.name === c) hit.push(x); } return hit.sort(idOrder)[0] || null; };
  await Promise.all(Object.entries(byIds ? {} : K.held || {}).map(async ([h, key]) => { const [c, n] = h.split('\0'); heldVars[h] = (await ofHolding(c, n)) || (await copyIn(c, key)) || await __bounded(own(key, () => importVar(key)).catch(() => null), IMPORT_WAIT, null); if (!heldVars[h]) missing.say('by-name', `${n} from ${c} (not reached: bound by its name)`); }));
  let held = null;
  // (a part that binds the name from several collections (a list) cannot say which field took which: bound by its name, said)
  const V = async (n) => { if (byIds) return typeof n === 'string' && isToken(n) ? tableVar(n, held && typeof held[n] === 'string' ? held[n] : null) : null; if (typeof n !== 'string' || !((n.includes('/') && !COLOUR_FUNCTION.test(n)) || n in lib)) return null; const h = held && typeof held[n] === 'string' && heldVars[`${held[n]}\0${n}`]; if (h) return h; if (held && Array.isArray(held[n])) missing.say('by-name', `${n} from ${held[n].join(' and ')} (which field from which unsaid: bound by its name)`); if (!vars[n]) missing.say('unreached', n); else if (copyNote.has(n)) missing.say('lowest-id', copyNote.get(n)); return vars[n] || null; };
  // a layer's variable modes, set on every collection of its axis (K.modes: { axis: [{ collection, key, names }] },
  // `key` one variable of that collection, imported to reach it; `names` its modes by the contract's spelling)
  const cols = {};
  const modeSets = byIds ? [] : [...new Set(els.flatMap((e) => Object.keys(e.modes || {})))].flatMap((a) => (K.modes || {})[a] || []);
  // (a bound variable of that name reaches it only where it is of that collection: a name is unique within one alone;
  // the one the snapshot's key names first, then the one bound alone, then any, so two copies of a library each with a
  // collection of that name set the modes on the copy the variables come from)
  const ofCollection = async (m) => { const vs = [...(boundAll.get(m.name) || new Map()).values()], pick = bound.get(m.name); for (const v of [...vs.filter((x) => x.key === m.key), ...(pick ? [pick] : []), ...vs]) { const c = await collectionOf(m.name, v); if (c && c.name === m.collection) return c; } return null; };
  await Promise.all(modeSets.filter((m) => m.key).map(async (m) => { const c = await ofCollection(m); if (c) { cols[m.key] = c; return; } const v = await tried(`a variable of ${m.collection}`, () => own(m.key, () => importVar(m.key))); cols[m.key] = v ? await answer(`the collection of ${m.collection}`, () => figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId), 'local') : null; }));
  // (each collection on its own, a failure said and the rest still set; a layer that cannot hold a mode, said)
  // every mode is set once the variant is drawn, on the collection of that name the layer's own bindings use (the
  // variables bound on it and what it holds, an instance's main only where those bind none of that name): two
  // collections can share a name (two copies of a library's helper, each with its own modes), and the one the tokens'
  // key reaches, `hint`, is only the one to set where the layer binds none of that name. A collection its key does not
  // reach (none of its variables published, or not in the tokens at all: an icon's colour helper) is found the same way
  // (a placed icon's glyph binds the helper's colour, so the file holds that collection): `laterModes`, by its name,
  // else by its name and the mode's as the contract spells them (a slug: letters and digits compared alone)
  const laterModes = [];
  // (a mode the layer already has, from its main where it sits in an instance, is not set again: one set equal still
  // marks it overridden, and the walk then records its instance's layers on the drawn side alone, 2026-12-01)
  // a collection by the id the walk recorded: in the library's own file that collection itself; in another, the one a
  // variable of it reaches (K.collections' `via`, by its key), held to the collection's own key; none said why
  const colsById = new Map();
  const collectionById = (cid) => {
    if (!colsById.has(cid)) colsById.set(cid, (async () => {
      const k = (K.collections || {})[cid] || {};
      if (K.ownFile) { const col = await read(`the collection ${cid}`, () => figma.variables.getVariableCollectionByIdAsync(cid)); return col && (!k.key || col.key === k.key) ? { col } : { why: col ? `the collection ${cid} is not the one of key ${k.key}` : `the collection ${cid} was not found` }; }
      // (in another file by its key, never its id, which the importing file gives as <key>/<id>; its mode ids are the
      // library's own, figma-fact:library-ids-carry-across-files)
      if (!k.key || !k.via) return { why: `the collection ${cid} (no key the tokens hold for it, or no variable of it to reach it by: another file cannot set it)` };
      const v = await tried(`a variable of the collection ${cid}`, () => own(k.via, () => importVar(k.via)));
      const col = v && await read(`the collection of ${v.name}`, () => figma.variables.getVariableCollectionByIdAsync(v.variableCollectionId));
      return col && col.key === k.key ? { col } : { why: col ? `the variable ${k.via} reached the collection of key ${col.key}, not ${k.key}` : `the collection of key ${k.key} was not reached` };
    })());
    return colsById.get(cid);
  };
  const hasMode = (n, c, mode) => { try { return !!n.explicitVariableModes && n.explicitVariableModes[c.id] === mode.modeId; } catch { return false; } };
  const setModes = (n, e, id) => {
    // (a layer that holds no modes has none to clear: only a mode to set is said there)
    if (!('setExplicitVariableModeForCollection' in n)) { if (Object.values(e.modes || {}).some((v) => v !== P.cleared)) missing.say('no-figma-form', `${e.name || id} (its modes: a ${n.type} holds none)`); return; }
    // a walked contract's layer takes the modes its walk recorded by collection and mode id (modeIds, snapshot 0.135.0 on),
    // never a collection or mode matched by name (no-guess audit row 4); an older walk's, or a layer with none recorded,
    // said, none set
    if (byIds) {
      const setting = Object.values(e.modes || {}).some((v) => v !== P.cleared), clearing = Object.values(e.modes || {}).some((v) => v === P.cleared);
      if (!K.idsRecorded) { if (setting || clearing) missing.say('unstated', `${e.name || id}'s modes (not recorded by collection and mode id: retake at 0.135.0)`); return; }
      if (e.rec === null) { missing.say('ambiguous', `${e.name || id}'s modes (two layers of the variant answer to it with different records: which one's is not stated)`); return; }
      const ids = (e.rec && e.rec.modeIds) || {};
      if (setting && !Object.keys(ids).length) { missing.say('unstated', `${e.name || id}'s modes (no collection and mode id recorded on its layer)`); return; }
      laterModes.push({ id, ids, clear: clearing, said: `${e.name || id} (its modes)` });
      return;
    }
    for (const [a, val] of Object.entries(e.modes || {})) {
      // (a mode the instance cleared, `none` (P.cleared): the layer's own explicit mode of that collection cleared, so it
      // inherits the one above it, found by name among those the layer sets, setLaterModes)
      if (val === P.cleared) { for (const m of (K.modes || {})[a] || [null]) laterModes.push({ id, a, val, m, clear: true, said: `${e.name || id} (its ${m ? m.collection : a} mode cleared)` }); continue; }
      const sets = (K.modes || {})[a];
      if (!sets || !sets.length) { laterModes.push({ id, a, val, m: null, said: `${e.name || id} (its ${a} mode ${val}: no collection the tokens hold, nor one a variable it binds is of)` }); continue; }
      // (the collection the library set, where the contract names one the tokens hold: only that one; else every one of the axis)
      const want = e.modeIn && e.modeIn[a];
      const named1 = want ? sets.filter((m) => m.collection === want) : null;
      for (const m of named1 && named1.length ? named1 : sets) {
        // a collection none of whose variables is published cannot be reached by a key from another file
        const hint = (m.key && cols[m.key]) || null;
        laterModes.push({ id, a, val, m, hint, byName: !!(named1 && named1.length), others: named1 && named1.length ? sets.map((x) => x.collection).filter((x) => x !== m.collection) : [], said: hint ? `${e.name || id} (its mode ${m.collection}: ${val})` : m.key ? `${e.name || id} (its mode ${m.collection}: ${val}, not reached)` : `${e.name || id} (its mode ${m.collection}: ${val}; the collection publishes no variable, and none it binds is of it, so another file cannot set it)` });
      }
    }
  };
  const loose = (x) => String(x).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const colOfVar = new Map();
  // the collections of the variables a layer binds, [its own (it and what it holds), its instance's main's] (the main's
  // layers too: what it binds there stays bound whatever the drawing overrode here, a glyph's fill it cleared)
  // (and those a text's style binds, the style it is given (toStyle, set once every variant is drawn) or the one it has:
  // a mode reaches them through the frame above the text (figma-fact:explicit-mode-reaches-style-variables), and a
  // collection only text styles bind, its variables hidden from publishing, is reached by no other way. 2026-12-02: a
  // card's type pinned to Mobile on its root, drawn at Desktop)
  const textStyles = new Map();
  const styleOfText = (x) => {
    const queued = toStyle.find((q) => q[0] === x);
    if (queued) return queued[1];
    const id = typeof x.textStyleId === 'string' ? x.textStyleId : '';
    if (!id) return null;
    if (!textStyles.has(id)) textStyles.set(id, read(`the text style of ${x.name}`, () => figma.getStyleByIdAsync(id)));
    return textStyles.get(id);
  };
  const collectionsUnder = async (n) => {
    const ofLayers = async (xs) => {
      const ids = new Set();
      const take = (v) => { if (!v) return; if (Array.isArray(v)) v.forEach(take); else if (typeof v === 'object') { if (v.type === 'VARIABLE_ALIAS' && v.id) ids.add(v.id); else Object.values(v).forEach(take); } };
      for (const x of xs) {
        try { take(x.boundVariables); for (const p of [].concat(Array.isArray(x.fills) ? x.fills : [], Array.isArray(x.strokes) ? x.strokes : [])) take(p.boundVariables); } catch { /* a layer of another library's instance Figma cannot read now: passed by */ }
        try { if (x.type === 'TEXT') { const st = await styleOfText(x); if (st) take(st.boundVariables); } } catch { /* a style Figma cannot read now: passed by */ }
      }
      const out = new Map();
      for (const vid of ids) {
        if (!colOfVar.has(vid)) colOfVar.set(vid, (async () => { const v = await read(`the variable ${vid}`, () => figma.variables.getVariableByIdAsync(vid)); return v ? collectionOf(v.name, v) : null; })());
        const c = await colOfVar.get(vid);
        if (c) out.set(c.id, c);
      }
      return [...out.values()];
    };
    const main = n.type === 'INSTANCE' ? await read(`the main component of ${n.name}`, () => n.getMainComponentAsync()) : null;
    return [await ofLayers([n, ...('findAll' in n ? n.findAll(() => true) : [])]), main ? await ofLayers([main, ...main.findAll(() => true)]) : []];
  };
  // (a collection the tokens name, by its name exactly; only one they do not, by the contract's spelling: and only one
  // collection, and one mode of it, answering, never the first of two. Of two of that name its layers bind, the one
  // holding the mode, else the one the tokens' key reaches; a mode the collection does not hold, said with the ones it does)
  const setLaterModes = async (at, gone) => {
    for (const { id, a, val, m, hint, said, clear, byName, others, ids } of laterModes.splice(0)) {
      // (the layer as it is now: a sibling's props set since may have rebuilt it; gone, said, never its parent set)
      const n = at(id);
      if (!n) { gone(id); continue; }
      const fail = (why) => missing.say('unstated', `${said.replace(/\)$/, '')}: ${String(why)})`);
      // (by id: each recorded collection reached by its id (the library's own file) or its key, and its recorded mode by
      // its id; a mode the collection does not hold by that id refused, never one of its name. Where the contract says
      // a mode cleared, the layer keeps the explicit modes its walk recorded and no other, in the library's own file,
      // where the ids are the walk's)
      if (ids) {
        for (const [cid, mid] of Object.entries(ids)) {
          const c = await collectionById(cid);
          if (!c.col) { fail(c.why); continue; }
          if (!(c.col.modes || []).some((x) => x.modeId === mid)) { fail(`${c.col.name} holds no mode of the recorded id ${mid}`); continue; }
          try { if (!hasMode(n, c.col, { modeId: mid })) n.setExplicitVariableModeForCollection(c.col, mid); } catch (x) { fail(x?.message ?? x); }
        }
        // (a collection the layer holds a mode of is the recorded one by its id in the library's own file, and by its key in
        // another, where an imported collection's id is the importing file's, <key>/<id>, and its mode ids the library's
        // own: figma-fact:library-ids-carry-across-files; one of neither the record states, cleared; one with no key to tell, said)
        if (clear) {
          const keptKeys = new Set(Object.keys(ids).map((cid) => ((K.collections || {})[cid] || {}).key).filter(Boolean));
          for (const cid of Object.keys(n.explicitVariableModes || {})) {
            if (cid in ids) continue;
            const col = await read(`the collection ${cid}`, () => figma.variables.getVariableCollectionByIdAsync(cid));
            if (!col) { fail(`the collection ${cid} was not found`); continue; }
            if (!K.ownFile && !col.key) { fail(`${col.name} has no key to hold it to the recorded collections: not cleared`); continue; }
            if (!K.ownFile && keptKeys.has(col.key)) continue;
            try { n.clearExplicitVariableModeForCollection(col); } catch (x) { fail(String(x?.message ?? x)); }
          }
        }
        continue;
      }
      const named = (x) => (m ? x.name === m.collection : loose(x.name) === loose(a));
      if (clear) {
        for (const cid of Object.keys(n.explicitVariableModes || {})) {
          const col = await read(`the collection ${cid}`, () => figma.variables.getVariableCollectionByIdAsync(cid));
          if (!col) { fail(`the collection ${cid} was not found`); continue; }
          if (named(col)) { try { n.clearExplicitVariableModeForCollection(col); } catch (x) { fail(String(x?.message ?? x)); } }
        }
        continue;
      }
      const want = m ? m.names[val] : null;
      const modesOf = (c) => c.modes.filter((x) => (m ? x.name === want : loose(x.name) === loose(val)));
      const under = await collectionsUnder(n);
      const [own, main] = under.map((cs) => cs.filter(named));
      // (an axis of several collections, the layer's own bindings reaching one of them and not this: this one is not the
      // library's to set, the layer's modes name one collection of the axis, not all; where they reach none, all are set)
      const reaches = (s) => under.some((cs) => cs.some((x) => x.name === s.collection));
      const axisSets = (K.modes || {})[a] || [];
      if (m && !byName && axisSets.length > 1 && !reaches(m) && axisSets.some(reaches)) continue;
      if (m && want === undefined) { fail(`the tokens' ${m.collection} holds no mode ${val}`); continue; }
      // (the key's collection only where it is of the name the tokens give: one of another name is said, never set)
      const keyed = hint && named(hint) ? hint : null;
      let cs = own.length ? own : main;
      // (in the library's own file, two copies of a collection of one name, an older one its layers' bindings still reach:
      // the one its own component sets modes of is the one to set, as the library sets it; atlassian's Button set its
      // icon's mode on an old copy of its colour helper, read back as another mode or none, 2026-12-07)
      const used = ownModeCols.filter(named).filter((x) => modesOf(x).length);
      const moved = cs.length > 0 && used.length > 0 && !cs.some((x) => used.some((u) => u.id === x.id));
      if (moved) cs = used;
      // (none under the layer: in the library's own file, the collection of that name its own component sets modes of)
      if (!cs.length) cs = ownModeCols.filter(named);
      if (!cs.length) { if (!keyed) { if (hint) fail(`the tokens' key reaches ${hint.name}, not ${m.collection}`); else missing.say('unstated', said); continue; } cs = [keyed]; }
      const shared = moved || cs.length > 1 || (keyed && cs[0].id !== keyed.id);
      if (cs.length > 1) {
        const holding = cs.filter((c) => modesOf(c).length);
        if (!holding.length) { fail(`no collection named ${cs[0].name} its layers bind holds mode ${m ? want : val}; they hold ${[...new Set(cs.flatMap((c) => c.modes.map((x) => x.name)))].join(', ') || 'none'}`); continue; }
        cs = holding.length > 1 && keyed && holding.some((c) => c.id === keyed.id) ? [keyed] : holding;
      }
      if (cs.length > 1) { fail(`two collections answer to ${m ? m.collection : a}`); continue; }
      const c = cs[0], modes = modesOf(c);
      if (!modes.length) { fail(`${c.name} holds no mode ${m ? want : val}; it holds ${c.modes.map((x) => x.name).join(', ') || 'none'}`); continue; }
      if (modes.length > 1) { fail(`two modes answer to ${val}`); continue; }
      // (a failure another variant said in the same words stays: nothing set here takes one back)
      // (the collection the library set, named: its siblings on the axis the layer's main brought, a variant it was made from
      // holding other modes, are cleared, so the layer holds the one the library does)
      if (byName) for (const cid of Object.keys(n.explicitVariableModes || {})) { if (cid === c.id) continue; const col = await read(`the collection ${cid} ${n.name} sets a mode of`, () => figma.variables.getVariableCollectionByIdAsync(cid), true); if (col && (others || []).includes(col.name)) { try { n.clearExplicitVariableModeForCollection(col); } catch (x) { fail(String(x?.message ?? x)); } } }
      try { if (!hasMode(n, c, modes[0])) n.setExplicitVariableModeForCollection(c, modes[0].modeId); } catch (x) { fail(x?.message ?? x); continue; }
      // (two of that name: which one was set is said, as a reader of the layer's modes by name cannot tell them apart)
      if (shared) fail(`two collections share the name ${c.name}: set on ${c === keyed ? 'the one the tokens\' key reaches' : moved ? 'the one the library\'s own component sets use' : 'the one its layers bind'}`);
    }
  };
  // unbound, a value is drawn as the token's own value from the snapshot (K.values), never grey or square:
  // the drawing looks right, and the report still says what is not bound
  // read as the parity engine reads a colour (its parseColour, written into the plugin code beside this, as the
  // shared variant-name reader is)
  // (a Display P3 colour is given to Figma as one, which turns it into the file's own profile: figma.util.rgb takes a
  // ColorWithColorSpace, plugin-api.d.ts:2925)
  const P3 = /^color\(\s*display-p3\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/i;
  const colourOf = (c) => {
    const p3 = P3.exec(String(c ?? ''));
    if (p3) { const x = figma.util.rgb({ space: 'DISPLAY_P3', r: +p3[1], g: +p3[2], b: +p3[3] }); return { rgb: [x.r, x.g, x.b], a: p3[4] === undefined ? 1 : +p3[4] / (p3[5] ? 100 : 1) }; }
    const x = parseColour(c); return x ? { rgb: x.slice(0, 3).map((v) => v / 255), a: x[3] } : null;
  };
  const rgbaOf = (c) => { const x = typeof c === 'string' ? colourOf((K.values || {})[c] ?? c) : null; return x && { r: x.rgb[0], g: x.rgb[1], b: x.rgb[2], a: x.a }; };
  // an effect with no style as Figma's effects: each shadow at its offset, blur, spread and colour (a raw colour, or the
  // token's own value from the snapshot, K.values, as an unbound fill is drawn); null where a layer cannot be painted.
  // The contract keeps Figma's order, bottom first, so the layers go in as they are (values.mjs shadowOrder)
  // (each value a token names is drawn at the token's own and bound to it: setBoundVariableForEffect, whose fields are
  // VariableBindableEffectField. Its `boundVariables` alone are taken, the values standing as stated; a blur is the
  // typings' BlurEffectNormal, or BlurEffectProgressive where its start and end are stated, refused where one is not)
  const EFFECT_FIELDS = { color: 'color', x: 'offsetX', y: 'offsetY', blur: 'radius', spread: 'spread' };
  const boundEffect = async (fx, l) => {
    for (const [k, f] of Object.entries(EFFECT_FIELDS)) { const v = typeof l[k] === 'string' ? await V(l[k]) : null; if (v) fx = { ...fx, boundVariables: figma.variables.setBoundVariableForEffect(fx, f, v).boundVariables }; }
    return fx;
  };
  // (a noise, a texture and a glass, each field Figma requires as the contract states it (plugin-api.d.ts NoiseEffect,
  // TextureEffect, GlassEffect); one it does not state refuses the effect, said. A grain of two sizes is noiseSizeVector,
  // whose x noiseSize must equal)
  const grainOf = (s) => (typeof s === 'number' ? { noiseSize: s } : s && typeof s.x === 'number' && typeof s.y === 'number' ? { noiseSize: s.x, noiseSizeVector: { x: s.x, y: s.y } } : {});
  const SURFACE = {
    NOISE: (l) => [['noiseType', 'noiseSize', 'density', 'color', 'blendMode', ...(l.noiseType === 'DUOTONE' ? ['secondaryColor'] : l.noiseType === 'MULTITONE' ? ['opacity'] : [])], { noiseType: l.noiseType, density: l.density, color: rgbaOf(l.color), blendMode: l.blendMode, ...(l.noiseType === 'DUOTONE' && { secondaryColor: rgbaOf(l.secondaryColor) }), ...(l.noiseType === 'MULTITONE' && { opacity: l.opacity }) }],
    TEXTURE: (l) => [['noiseSize', 'radius', 'clipToShape'], { radius: l.blur, clipToShape: l.clipToShape }],
    GLASS: (l) => [['radius', 'lightIntensity', 'lightAngle', 'refraction', 'depth', 'dispersion'], { radius: l.blur, lightIntensity: l.lightIntensity, lightAngle: l.lightAngle, refraction: l.refraction, depth: l.depth, dispersion: l.dispersion }],
  };
  const surfaceOf = (l) => {
    const [required, fields] = SURFACE[l.type](l), fx = { type: l.type, visible: true, ...(l.type !== 'GLASS' && grainOf(l.noiseSize)), ...fields };
    const unsaid = required.filter((k) => fx[k] == null);
    return unsaid.length ? { refused: `${l.type.toLowerCase()} (its ${unsaid.join(', ')} not stated)` } : fx;
  };
  const effectsOf = async (layers) => {
    const out = [];
    for (const stated of layers || []) {
      if (stated.type === 'SHADER') return { refused: 'shader effect (its shader is not stated: not drawn)' };
      if (SURFACE[stated.type]) {
        const blur = typeof stated.blur === 'string' ? (K.values || {})[stated.blur] : stated.blur, fx = surfaceOf({ ...stated, blur });
        if (fx.refused) return fx;
        out.push(stated.type === 'NOISE' ? fx : await boundEffect(fx, stated.type === 'GLASS' ? { blur: stated.blur } : {}));
        for (const k of ['color', 'secondaryColor', ...(stated.type === 'TEXTURE' ? ['blur'] : [])]) if (typeof stated[k] === 'string' && await V(stated[k])) missing.say('no-figma-form', `${stated[k]} on a ${stated.type.toLowerCase()} (drawn at its value: Figma binds no variable there, plugin-api.d.ts ${stated.type === 'NOISE' ? 'NoiseEffectBase' : 'TextureEffect'}.boundVariables)`);
        continue;
      }
      const blurs = stated.type === 'LAYER_BLUR' || stated.type === 'BACKGROUND_BLUR';
      if (!blurs && stated.type !== 'DROP_SHADOW' && stated.type !== 'INNER_SHADOW') return null;
      const l = { ...stated };
      for (const k of ['x', 'y', 'blur', 'spread']) if (typeof l[k] === 'string') { l[k] = (K.values || {})[l[k]]; if (typeof l[k] !== 'number') return { refused: `${blurs ? 'blur' : 'shadow'} (the value of ${stated[k]} is not known)` }; }
      if (blurs) {
        const point = (q) => (q && typeof q.x === 'number' && typeof q.y === 'number' ? { x: q.x, y: q.y } : null), ends = l.blurType === 'PROGRESSIVE' && { startRadius: l.startRadius, startOffset: point(l.startOffset), endOffset: point(l.endOffset) };
        if (ends && !(typeof ends.startRadius === 'number' && ends.startOffset && ends.endOffset)) return { refused: 'blur (progressive: where it starts and ends is not stated)' };
        if (typeof l.blur !== 'number') return { refused: 'blur (its radius is not stated)' };
        out.push(await boundEffect({ type: l.type, blurType: ends ? 'PROGRESSIVE' : 'NORMAL', visible: true, radius: l.blur, ...ends }, stated));
        continue;
      }
      const c = colourOf(/^(#|rgba?\()/i.test(String(l.color)) ? l.color : (K.values || {})[l.color]);
      if (!c) return null;
      // (its blend mode as recorded; a reading from code's NORMAL, as CSS paints by simple alpha compositing, source-over,
      // and blends nothing a mix-blend-mode does not ask (Compositing and Blending 1, w3.org/TR/compositing-1/#advancedcompositing:
      // "Simple alpha compositing uses the source-over Porter Duff compositing operator"; #mix-blend-mode, initial `normal`);
      // spread unstated is 0, "When left unspecified, the default value is 0" (plugin-api.d.ts DropShadowEffect.spread); a Figma walk records
      // none (the walk's effect layer, blendMode), and Figma requires one (plugin-api.d.ts DropShadowEffect.blendMode,
      // "the typical default", no default): refused, said, no-guess audit row 32. Visible: the walk records only visible
      // effects. showShadowBehindNode left out: "Defaults to `false`" (plugin-api.d.ts DropShadowEffect))
      // (its offset and blur as stated, which the walk records on every shadow (code.js effectLayer); one not stated refuses it)
      if (![l.x, l.y, l.blur].every((q) => typeof q === 'number')) return { refused: 'shadow (its offset or blur is not stated)' };
      const blend = typeof l.blendMode === 'string' ? l.blendMode : P.fromCode ? 'NORMAL' : null;
      if (!blend) return { refused: `shadow (its blend mode is not recorded: the walk's effect layer blendMode)` };
      out.push(await boundEffect({ type: l.type, visible: true, blendMode: blend, offset: { x: l.x, y: l.y }, radius: l.blur, spread: l.spread || 0, color: { r: c.rgb[0], g: c.rgb[1], b: c.rgb[2], a: c.a }, ...(typeof l.showShadowBehindNode === 'boolean' && l.type === 'DROP_SHADOW' && { showShadowBehindNode: l.showShadowBehindNode }) }, stated));
    }
    return out;
  };
  // a fill or stroke as the contract says it: a token, a gradient whose stops are tokens, or a list of either
  // an image is not in the contract (its picture is the library's asset): said, not painted grey
  // the library's image paints, from its own component imported by the contract's key: an image is its asset, so a layer
  // the library holds one on takes that one, found by its path of names under the same variant; another is said, not
  // painted grey (two layers of one name with two pictures took the first's)
  let images = null;
  const cellOf = (name) => String(name || '').split(',').map((x) => x.trim()).sort().join(', ');
  const imagePlace = (n) => { const names = []; let x = n; while (x && x.type !== 'COMPONENT' && x.parent) { names.unshift(x.name); x = x.parent; } return { variant: x && x.type === 'COMPONENT' ? cellOf(x.name) : null, path: names.join('/'), name: names.length ? n.name : 'root' }; };
  // (a layer's path of names under its variant as the contract says it: a layer is painted before it is placed)
  const contractPath = (anatomy, id) => { const names = []; for (let x = id; x && x !== 'root' && anatomy[x]; x = anatomy[x].parent) names.unshift(anatomy[x].name); return { path: names.join('/'), name: id === 'root' ? 'root' : (anatomy[id] || {}).name }; };
  const imageOf = async (n) => {
    if (!K.image || !n) return null;
    // (read once, every caller awaiting the one read)
    if (!images) images = (async () => {
      const out = [];
      // (asked apart from the library's imports, 15 s at most: a picture the library refuses to give is that image's row
      // and the drawing is kept; one Figma leaves unanswered is an import's silence, `(no answer)`, so the drawing is
      // refused and drawn again, never measured with its pictures missing by machine speed)
      const SILENT = {}, m = await __bounded(either(K.image).catch(() => null), 15000, SILENT);
      if (m === SILENT) { missing.say('unreached', `the library's images (no answer)`); return out; }
      // every variant, the default first: an image layer one variant alone draws takes its picture too
      const mains = !m ? [] : m.type === 'COMPONENT_SET' ? [...new Set([m.defaultVariant, ...m.children])].filter(Boolean) : [m];
      for (const main of mains) {
        // (a component that is no set is its own one variant: every variant drawn of it is that one)
        const variant = m.type === 'COMPONENT_SET' ? cellOf(main.name) : null;
        const walk = (x, path) => { const f = 'fills' in x && Array.isArray(x.fills) && x.fills.find((q) => q.type === 'IMAGE'); if (f) out.push({ variant, path, name: path ? x.name : 'root', fill: f }); for (const c of x.children || []) walk(c, path ? `${path}/${c.name}` : c.name); };
        walk(main, '');
      }
      return out;
    })();
    // (a node placed in its variant, or the place the contract gives a layer the drawing has not placed yet)
    // (Figma's own node has no `place`, and refuses the read: "node.place: no such property", run 5, 2026-12-07)
    const list = await images, at = n.type ? imagePlace(n) : n.place || imagePlace(n);
    // (the layer at the same path of names in the same variant alone: another variant's, or one found by its name, may
    // hold another picture, no-guess audit row 18)
    const same = list.filter((x) => (x.variant === null || x.variant === at.variant) && x.path === at.path);
    return same.length === 1 ? same[0].fill : null;
  };
  // (a paint whose content the contract does not hold: Figma refuses one without it)
  const NOT_HELD = { VIDEO: 'its video is the library\'s own, VideoPaint.videoHash, which the contract does not hold', PATTERN: 'the layer it repeats, PatternPaint.sourceNodeId, is not stated', SHADER: 'its shader is not stated' };
  const paintedOn = (n) => (n && (n.name || (n.place && n.place.name))) || 'a layer';
  // (a pattern's source is a layer, which may not be drawn yet: `on`, [node, field], has the whole list painted again once
  // every layer is (latePaints), `reach` then finding the layer; a paint with neither is said)
  const latePaints = [];
  const paints = async (x, layer = null, on = null, reach = null) => (await Promise.all([].concat(x).filter((p) => p != null).map(async (p) => {
    if (typeof p === 'string' && /^IMAGE/.test(p)) { const img = await imageOf(layer); if (!img) missing.say('unreached', `an image fill (${p})`); return img ? { ...img, scaleMode: p.split(':')[1] || img.scaleMode } : null; }
    // (a paint that carries more than its string says: its own blend and opacity, as Figma's paint holds them)
    const own = p && typeof p === 'object' ? { ...(p.blendMode && { blendMode: p.blendMode }), ...(typeof p.opacity === 'number' && { opacity: p.opacity }) } : {};
    if (p && p.type === 'SOLID') { const sp = await solid(p.color); return sp && { ...sp, ...own }; }
    if (p && p.type === 'IMAGE') { const [img] = await paints(`IMAGE${p.scaleMode ? `:${p.scaleMode}` : ''}`, layer); return img ? { ...img, ...own } : null; }
    if (p && p.type === 'PATTERN' && p.source) {
      const what = `${paintedOn(on ? on[0] : layer)}'s pattern fill`;
      if (!reach) { if (on) { if (!latePaints.some((l) => l.on === on)) latePaints.push({ on, x, layer }); } else missing.say('no-figma-form', `${what} (a pattern is not drawn on a part of a text or a set: not painted)`); return null; }
      const from = await reach(p.source);
      if (!from.node) { missing.say('unreached', `${what} (${from.why}: not painted)`); return null; }
      const { source, ...rest } = p;
      return { ...rest, sourceNodeId: from.node.id };
    }
    if (p && NOT_HELD[p.type || p]) { missing.say('no-figma-form', `${paintedOn(layer)}'s ${String(p.type || p).toLowerCase()} fill (${NOT_HELD[p.type || p]}: not painted)`); return null; }
    if (!p || typeof p !== 'object' || !/^GRADIENT_/.test(p.type || '')) return solid(p);
    const stops = await Promise.all((p.stops || []).map(async (st) => {
      const v = await V(st.color); const c = colourOf((K.values || {})[st.color] ?? st.color);
      return { position: st.position, color: c ? { r: c.rgb[0], g: c.rgb[1], b: c.rgb[2], a: c.a } : { r: 0.5, g: 0.5, b: 0.5, a: 1 }, ...(v ? { boundVariables: { color: figma.variables.createVariableAlias(v) } } : {}) };
    }));
    return { type: p.type, gradientTransform: p.transform || [[1, 0, 0], [0, 1, 0]], gradientStops: stops, ...own };
  }))).filter(Boolean);
  // (bound, the variable gives its colour; neither a variable nor a colour, no paint: said, never grey, no-guess audit row 56
  // where the set's stroke reached it)
  const solid = async (n) => { const v = await V(n); const c = colourOf((K.values || {})[n] ?? n); if (!v && !c) { if (!missing.again((m) => m.startsWith(`${n} (`))) missing.say('unreached', `${n} (neither a colour nor a variable found: not painted)`); return null; } const p = { type: 'SOLID', color: c ? { r: c.rgb[0], g: c.rgb[1], b: c.rgb[2] } : { r: 0.5, g: 0.5, b: 0.5 }, opacity: c && !v ? c.a : 1 }; return v ? figma.variables.setBoundVariableForPaint(p, 'color', v) : p; };
  // a size in pixels: a contract also says one as fill, hug or a token, which are set once the part is placed
  const px = (x) => (typeof x === 'number' ? Math.max(x, 0.01) : null);
  // (each box standing in, so the layers derive cut as its component's own (`own`) are drawn in it, and in no instance)
  const standIns = new Set();
  // a box standing in for a component not drawn, at the size the contract states on each axis; an axis it states none for
  // is left at Figma's new frame's 100 ("width and height both at 100", plugin-api.d.ts createFrame) and said, never a
  // size of the drawing's own (24, or its width for its height: no-guess audit rows 42 and 65)
  const standIn = (n, e) => {
    standIns.add(n);
    const w = px(e.width), h = px(e.height);
    if (w || h) n.resize(w || n.width, h || n.height);
    const unsaid = ['width', 'height'].filter((k) => e[k] == null);
    if (unsaid.length) missing.say('unstated', `${e.name || e.component}'s stand-in ${unsaid.length === 2 ? 'size' : unsaid[0]} (none stated: left at Figma's own)`);
  };
  // two sizes that read back apart, at the hundredth a reading keeps: a vector Figma sized to its paths at 33.574 against
  // 33.58 is under 0.01 apart and was never resized, so it read back 33.57 (material3's loading indicator, 2026-12-08)
  // (toFixed(2), as the reader rounds: oracle-figma's r2)
  const apart = (a, b) => Math.abs(a - b) > 0.01 || a.toFixed(2) !== b.toFixed(2);
  // a size wanted against the one drawn: as px draws it, save a 0 Figma already reads 0 (a straight vector's height),
  // which a resize would make 0.01
  const off = (want, live) => !(want === 0 && live === 0) && apart(px(want), live);
  // a resize on one axis that keeps the other's sizing: Figma fixes an auto layout's axis a resize changes (figma-fact
  // resize-pins-fixed-sizing), so the other's is said again where it moved
  // a layer's sizing, written only where Figma takes it: "Applicable only on auto-layout frames, their children, and text
  // nodes … Setting these values when they don't apply will throw an error" (developers.figma.com, layoutSizingHorizontal),
  // a fill only under an auto layout and a hug only on one or a text; elsewhere the layer is left fixed and said, never
  // thrown (report e8c8e429). True where it holds what was asked
  const sizeAs = (n, axis, want, label = n.name) => {
    if (!want || !(axis in n) || n[axis] === want) return true;
    const flowing = (x) => !!x && 'layoutMode' in x && x.layoutMode !== 'NONE', own = flowing(n) || n.type === 'TEXT', under = flowing(n.parent) && n.layoutPositioning !== 'ABSOLUTE';
    const why = !own && !under ? 'it is neither an auto layout, nor in one, nor a text' : want === 'FILL' && !under ? (n.layoutPositioning === 'ABSOLUTE' ? 'it is placed absolutely in its auto layout' : 'its parent has no auto layout') : want === 'HUG' && !own ? 'it has no auto layout of its own' : null;
    if (!why) { n[axis] = want; return true; }
    missing.say('no-figma-form', `${label}'s ${axis === 'layoutSizingHorizontal' ? 'width' : 'height'} set ${want.toLowerCase()} (${why}: Figma refuses any sizing there; drawn at its size)`);
    return false;
  };
  const resizeKeeping = (n, k, at) => { const other = k === 'width' ? 'layoutSizingVertical' : 'layoutSizingHorizontal', was = other in n ? n[other] : null; n.resize(k === 'width' ? at : n.width, k === 'height' ? at : n.height); if (was && n[other] !== was) sizeAs(n, other, was); };
  // (an opacity variable holds a percent, 50, where a layer's opacity is 0 to 1: a token's value drawn unbound is scaled;
  // a raw number in the contract is already 0 to 1)
  // (a number written where a variable is bound unbinds it first: the number is the value, not the variable's)
  // a vector's corners rounded vertex by vertex (derive's vertexRadii, [x, y, radius]): its network, as Figma made it from
  // the paths, written back with each radius on the vertex in its place (within a hundredth, the walk's rounding); a
  // network Figma does not hand over, or a radius no vertex is at, is said, the vertex left square
  const roundVertices = async (node, e, missing) => {
    const vn = node.vectorNetwork;
    if (!vn || !Array.isArray(vn.vertices)) { missing.say('no-figma-form', `${e.name || 'a vector'}'s corner radii (no vector network to round)`); return; }
    const at = (v) => e.vertexRadii.find(([x, y]) => Math.abs(x - v.x) <= 0.01 && Math.abs(y - v.y) <= 0.01);
    const unplaced = e.vertexRadii.filter(([x, y]) => !vn.vertices.some((v) => Math.abs(x - v.x) <= 0.01 && Math.abs(y - v.y) <= 0.01));
    if (unplaced.length) missing.say('undrawn', `${e.name || 'a vector'}'s corner radius at ${unplaced.map(([x, y]) => `${x},${y}`).join(' ')} (no vertex there)`);
    await answer(`${e.name || 'a vector'}'s corner radii`, () => node.setVectorNetworkAsync({ ...vn, vertices: vn.vertices.map((v) => { const r = at(v); return r ? { ...v, cornerRadius: r[2] } : v; }) }), 'local');
  };
  // (a name with neither a variable reached nor a value, one V does not take for a token's (no slash, not in the
  // tokens: a split button's padding named "⚠️ Space025"), is said, never passed in silence, the field left as it is)
  // a binding Figma refuses on that node (a text's maxWidth: "invalid field for text node", though it takes the number,
  // probed live 2026-12-11): the variable's value for that node drawn in its place, so the layer lays out as the design
  // does, and said, the binding being what is lost
  const refusedBinding = (node, field, name, v, err) => {
    const why = String(err && err.message || err).split('\n')[0];
    // (a screen only: a component's drawing keeps its refusal as before, its value left to its layout)
    if (P.screen) try { const r = v.resolveForConsumer(node); if (r && typeof r.value === 'number') { node[field] = r.value; return `${name} on ${node.name}'s ${field} (${why}): its value ${r.value} drawn unbound`; } } catch (x) { /* no value to draw */ }
    return `${name} on ${node.name}'s ${field} (${why})`;
  };
  const num = async (node, field, n) => { const v = await V(n); const raw = typeof n === 'number' ? n : (K.values || {})[n]; if (v) { try { node.setBoundVariable(field, v); } catch (err) { missing.say('refused', refusedBinding(node, field, n, v, err)); } } else if (typeof raw === 'number') { if (node.boundVariables && node.boundVariables[field]) node.setBoundVariable(field, null); node[field] = field === 'opacity' && typeof n === 'string' ? raw / 100 : raw; } else if (typeof n === 'string' && !missing.has(n)) missing.say('unreached', `${n} (${field}: no variable of that name in the tokens, nor a value)`); };
  // alignment and sizing words, from the one table every direction reads (rules.mjs), handed in as data
  const ALIGN = P.align, SIZE = P.size;
  const styles = {}, fonts = {}, icons = {}, sets = {}, effects = {}, toEffect = [], toSpread = [], fillStyles = {}, toFill = [];
  // (a colour style an instance clears, `none` (P.cleared), is no style's name)
  const fillNames = [...new Set(els.flatMap((e) => [e.fillStyle, e.border && e.border.strokeStyle, ...(e.styledTextSegments || e.colorRanges || []).map((r) => r.fillStyle)]).filter((x) => x && x !== P.cleared))];
  // each font loaded once a run, its answer kept (true, or false where it failed or never answered), and said by its
  // own name: asked again per text per variant, a font Figma never answered waited its half minute at every one, and a
  // drawing of 120 variants outran its time at variant 86 on one label's font
  const fontLoads = new Map();
  const loadFont = (f) => {
    const k = JSON.stringify(f);
    if (!fontLoads.has(k)) fontLoads.set(k, tried(`font of ${f.family} ${f.style}`, () => figma.loadFontAsync(f), 'font').then((v) => v !== null));
    return fontLoads.get(k);
  };
  // whether the font a new text is made in loaded: where it did not, a new text's words and sizing are written in its
  // own style's or literal's font where that loaded, else not at all (Figma refuses them, "unloaded font")
  let newFont = false;
  const typeOf = new Map(els.flatMap((e) => [e, ...(e.styledTextSegments || [])]).map((x) => typeRead(x, P.weights)).filter((t) => t.key).map((t) => [t.key, t])), typos = [...typeOf.keys()], assets = [...new Set(els.map((e) => e.asset).filter(Boolean))];
  const [container] = await Promise.all([
    K.iconContainer ? tried('icon container', () => own(K.iconContainer, () => figma.importComponentSetByKeyAsync(K.iconContainer))) : null,
    ...typos.map(async (t) => { const key = K.styles && K.styles[t]; if (key) styles[key] = await tried(t, () => own(key, () => importStyle(key))); }),
    // (an icon imported as a component, once per key in the drawing's cache of mains: one the library lacks is its one
    // row, never a refusal. The icons fill the cache first, so a set reaches here only from the library's own file
    // (own, ownKeys), a key it holds as a set's: its default variant placed, a defensive branch)
    ...assets.map(async (a) => { const key = K.icons && K.icons[a]; if (!key) return; if (!mains.has(key)) mains.set(key, tried(`icon ${a}`, () => own(key, () => figma.importComponentByKeyAsync(key)))); const m = await mains.get(key); if (m && m.type === 'COMPONENT_SET') missing.say('ambiguous', `icon ${a} (its key is a set's: which variant is not stated)`); else icons[a] = m; }),
    // the font a new text is made in, as Figma gives it (no font named here): loaded before any text is written
    (async () => { const f = await tried('the font of a new text', () => { const t = figma.createText(), f = t.fontName; t.remove(); return f; }, 'font'); newFont = !!f && await loadFont(f); })(),
    // a component Figma never publishes (`_`, `.`) has no key that imports: placed from this file's own page instead
    ...Object.entries(K.sets || {}).filter(([name]) => !hiddenFromPublishing(name)).map(async ([name, key]) => { sets[name] = await tried(name, () => own(key, () => figma.importComponentSetByKeyAsync(key))); }),
    ...Object.entries(K.effects || {}).map(async ([name, key]) => { effects[name] = await tried(name, () => own(key, () => figma.importStyleByKeyAsync(key))); }),
    ...fillNames.map(async (t) => { const key = K.fillStyles && K.fillStyles[t]; if (key) fillStyles[key] = await tried(t, () => own(key, () => figma.importStyleByKeyAsync(key))); }),
  ]);
  await Promise.all(Object.values(styles).filter(Boolean).map(async (st) => {
    const f = fontOf(st);
    // (a font withheld and found nowhere: said, never drawn silently in the font a new text is made in)
    if (!f) { missing.say('unstated', `font of ${st.name} (its copy withholds its font, and neither a text using it nor the snapshot's tokens name one)`); fonts.null = false; return; }
    fonts[JSON.stringify(f)] = await loadFont(f);
  }));
  // a text no style names, by its values (rules.mjs typeValue: `literal 14/20 semibold italic Glyphic Sans`): its
  // family's face for that weight, as Figma lists the faces it has (listAvailableFontsAsync, faceFor); none listed, or
  // none that loads, is the text's typography not drawn
  const literals = {}, parsed = new Set();
  // a text whose style was refused (importStyle) is drawn in that style's recorded values, said (styleValuesOf)
  for (const t of typos) {
    const key = K.styles && K.styles[t], v = key && !styles[key] && K.styleValues && K.styleValues[key];
    if (!v) continue;
    if (await loadFont(v.fontName)) { literals[t] = v; missing.say('unlinked', `${t} (its style binds a variable hidden from publishing: drawn in its recorded values, unlinked)`); }
    else missing.say('unreached', `${t} (its style binds a variable hidden from publishing, and its face ${v.fontName.family} ${v.fontName.style} does not load: not written)`);
  }
  let listed = null;
  for (const [t, { values: v, fields }] of typeOf) {
    if (!v) continue;
    parsed.add(t);
    if (!listed) listed = (await tried('the fonts Figma lists', () => figma.listAvailableFontsAsync())) || [];
    // (a field a token names is drawn at the value the tokens hold for it, then bound: typeBind; one they hold none for is
    // left as the new text has it, said, its variable bound all the same)
    const at = (x) => (x && x.token ? (K.values || {})[x.token] : x), why = [];
    const family = at(v.family), weight = at(v.weight), named = at(v.style), size = at(v.size), leading = at(v.lineHeight);
    const word = typeof weight === 'number' ? Object.keys(P.weights).find((k) => P.weights[k] === weight) : typeof weight === 'string' && P.weights[weight] != null ? weight : null;
    const face = typeof family !== 'string' ? null : typeof named === 'string' ? (listed.map((f) => f.fontName).find((f) => f.family === family && f.style === named) || null) : word ? faceFor(listed, family, word, v.italic, P.weights) : null;
    const loads = !!face && await loadFont(face);
    if (!loads) why.push(typeof family !== 'string' ? `no value held for its family${v.family && v.family.token ? ` ${v.family.token}` : ''}` : `no face of ${family} for ${typeof named === 'string' ? named : `${word || weight || 'a weight not stated'}${v.italic ? ' italic' : ''}`} loads`);
    // (a literal with no face is not drawn at all, as its one value; a text held by its fields keeps the ones that need none)
    if (!fields) { if (loads) literals[t] = { fontName: { family: face.family, style: face.style }, size, lineHeight: leading }; else missing.say('unreached', `${t} (${why[0]})`); continue; }
    if (typeof size !== 'number') why.push(`no size ${v.size && v.size.token ? `held for ${v.size.token}` : 'stated'}`);
    if (leading === undefined && v.lineHeight) why.push(`no line height held for ${v.lineHeight.token}`);
    const axes = Object.entries(v.axes || {}).filter(([, x]) => typeof x === 'number');
    for (const [a, x] of Object.entries(v.axes || {})) if (typeof x !== 'number') why.push(`no number recorded for its axis ${a}`);
    literals[t] = { fontName: loads ? { family: face.family, style: face.style } : null, ...(axes.length && { axes: Object.fromEntries(axes) }), ...(typeof size === 'number' && { size }), ...(leading !== undefined && { lineHeight: leading }) };
    for (const w of why) missing.say('unreached', `${t} (${w})`);
  }
  const leadingValue = (v) => (!v || v === 'auto' ? { unit: 'AUTO' } : /%$/.test(String(v)) ? { unit: 'PERCENT', value: parseFloat(v) } : { unit: 'PIXELS', value: +v });
  // of a text's own values, those the layer does not hold already (a placed text: a value written again is an override);
  // a line height in px over one in percent, compared as the walk's literal states it (rules.mjs typeFromFigma); numbers as Figma's 32-bit floats
  const typeUnheld = (n, lit) => {
    const f = n.fontName, l = n.lineHeight, want = leadingValue(lit.lineHeight), axes = f && f.variationSettings || {}, near = (a, b) => typeof a === 'number' && Math.fround(a) === Math.fround(b);
    const { fontName, size, lineHeight, axes: own, ...rest } = lit;
    const faced = !!fontName && !!f && f.family === fontName.family && f.style === fontName.style && Object.entries(own || {}).every(([a, x]) => near(axes[a], x));
    const led = !!l && (l.unit === want.unit ? want.unit === 'AUTO' || near(l.value, want.value) : l.unit === 'PERCENT' && want.unit === 'PIXELS' && typeof (size ?? n.fontSize) === 'number' && near(+(((size ?? n.fontSize) * l.value) / 100).toFixed(2), want.value));
    return { ...rest, ...(!faced && fontName && { fontName }), ...(!faced && own && { axes: own }), ...(size !== undefined && !near(n.fontSize, size) && { size }), ...('lineHeight' in lit && !led && { lineHeight }) };
  };
  // a text's own values, on all its words or on a run of them (`at`, [start, end]); an axis its font has not, said
  const typeValues = (n, lit, who, at = null) => {
    const face = (f) => { if (at) n.setRangeFontName(...at, f); else n.fontName = f; };
    if (lit.fontName) {
      if (!lit.axes) face(lit.fontName);
      else try { face({ ...lit.fontName, variationSettings: lit.axes }); } catch (x) { missing.say('refused', `${who}'s axes ${Object.keys(lit.axes).join(', ')} (${String((x && x.message) || x).split('\n')[0]})`); face(lit.fontName); }
    } else if (lit.axes) missing.say('unreached', `${who}'s axes ${Object.keys(lit.axes).join(', ')} (no face of it loaded: not set)`);
    if (lit.size !== undefined) { if (at) n.setRangeFontSize(...at, lit.size); else n.fontSize = lit.size; }
    if ('lineHeight' in lit) { const v = leadingValue(lit.lineHeight); if (at) n.setRangeLineHeight(...at, v); else n.lineHeight = v; }
  };
  // each text field a token names (typeRead's `bound`), bound to its variable over the value just set, one the layer holds
  // already left; a token no variable is found for, or that Figma refuses, is said
  const typeBind = async (n, x, who, at = null) => {
    for (const [field, name] of typeRead(x).bound) {
      const v = await V(name);
      if (!v) { if (!missing.again((m) => m === name || m.startsWith(`${name} (`))) missing.say('unreached', `${name} (${who}'s ${field}: no variable of that name in the tokens)`); continue; }
      // (held on every word: boundVariables lists one a part alone binds too, figma-fact:part-bound-reads-as-bound)
      const now = !at && n.boundVariables && n.boundVariables[field] && n.characters ? n.getRangeBoundVariable(0, n.characters.length, field) : null;
      if (now && now.id === v.id) continue;
      try { if (at) n.setRangeBoundVariable(...at, field, v); else n.setBoundVariable(field, v); } catch (err) { missing.say('refused', `${name} on ${who}'s ${field} (${String((err && err.message) || err).split('\n')[0]})`); }
    }
  };
  // a text's style is applied at the end, all at once (it is the one call per layer left)
  const toStyle = [];
  // a part centred on its parent, once text styles have given every box its final size
  const toCentre = [];
  // (a group's layer's point and constraints are in the frame that holds the group, as Figma states them)
  const frameOf = (n) => { let up = n.parent; while (up && up.type === 'GROUP') up = up.parent; return up; };
  // placed at a point and sized, then how it follows its parent's size, once its parent has its own: a constraint
  // set while the parent was still shrinking to hug what it holds stretched the part past nothing, and Figma
  // flipped it (a focus ring mirrored, off its box)
  const toPlace = [];
  // (each layer of a group an auto layout places, with that group: its point, in the group's box, restated in the frame
  // holding the group by the point the layout gave the group, read before any of its layers is placed)
  const inFlow = [];
  // (a mirrored layer's matrix, set where it was made at its point in the group's box, moves with it)
  const moveMirror = ([n, e], dx, dy) => { if (!e.flip || !(dx || dy) || !('relativeTransform' in n)) return; const m = n.relativeTransform; try { n.relativeTransform = [[m[0][0], m[0][1], +(m[0][2] + dx).toFixed(6)], [m[1][0], m[1][1], +(m[1][2] + dy).toFixed(6)]]; } catch { /* placed by x and y below */ } };
  // (the layers of a grid, each placed in its cell once its grid's tracks are written)
  const toCells = [];
  // a size an instance binds while it hugs or fills (derive's `bound`): bound once everything has its size, as Figma keeps a bound
  // width on an instance that hugs only when it is set after its sizing (a frame loses it, probed 2026-12-10)
  const toBound = [];
  // a size Figma hugs at while holding only layers placed out of its flow (derive's hugHeld): drawn fixed at it while
  // its layers are added (a hugging frame takes the size of a layer in its flow, and keeps it once that layer is placed
  // absolutely: figma-fact:hug-follows-flow-child), then hugging again once they are all placed, before they are sized
  // to it (figma-fact:empty-hug-keeps-size): [node, its size's field, the size, its sizing property]
  const toHold = [];
  // an icon's colour: its strokes where it is drawn in strokes, else its fills
  // an instance's own props as the contract sets them (a feedback message's Danger, a label's words), by Figma's names;
  // a swap is said by the part inside it, which swapTo draws
  // every font a placed instance's words use, loaded before it is changed or appended: Figma refuses either over a
  // font not loaded ("in appendChild: unloaded font"), which a library's own components in its own file meet first
  // (which fonts: tools/shared/overrides.mjs fontsUnder, the repair's and the screens judge's too)
  const fontsOf = async (n) => {
    let all = true;
    for (const f of fontsUnder(n, figma.mixed)) if (!(await loadFont(f))) all = false;
    return all;
  };
  const withProps = async (n, e) => {
    // (a font of its words not loaded: its props, which rebuild those words, are not set, said)
    if (!(await fontsOf(n))) { missing.say('unreached', `${e.component || n.name}'s props (a font of its words did not load: not set)`); return; }
    const defs = n.componentProperties;
    // its props set in one call, not one a prop: each call rebuilds the instance, and a slider's 1,560 placed instances
    // took 4,262. Set in the contract's order, a swap's before what follows it; a call Figma refuses, made again a prop at
    // a time, so the one refused is said
    let props = {};
    const set = (list) => {
      if (!list.length) return;
      step(`setProperties on ${n.name}`);
      try { n.setProperties(Object.fromEntries(list.map(([key, [, , val]]) => [key, val]))); } catch { for (const [key, [k, v, val]] of list) try { n.setProperties({ [key]: val }); } catch (err) { missing.say('refused', `${e.component} ${k}=${v} (${err.message})`); } }
    };
    // (only a value that differs from the one it has now: one set equal still marks the instance overridden, and the walk
    // then records its layers on the drawn side alone, 2026-12-01. A variant that changes may change the rest (a text
    // each variant words its own way): set first, alone, and the rest compared with the props read again after it)
    const now = () => { try { return n.componentProperties || {}; } catch { return {}; } };
    const differs = (list) => { const at = now(); return list.filter(([key, [, , val]]) => !at[key] || at[key].value !== val); };
    const flush = () => {
      const all = Object.entries(props); props = {};
      // (two calls only where a variant changes and something else is set beside it: each call rebuilds the instance)
      const variants = differs(all.filter(([key]) => defs[key].type === 'VARIANT')), rest = all.filter(([key]) => defs[key].type !== 'VARIANT');
      if (variants.length && rest.length) { set(variants); set(differs(rest)); } else set(differs(all));
    };
    // (its variant first, so a swap's component is chosen against the variant it lands in: an icon's size)
    const given = Object.entries(e.with || {}), variantOf = ([k, v]) => { const key = propKeyFor(defs, k, v); return !!key && defs[key].type === 'VARIANT'; };
    for (const [k, v] of [...given.filter(variantOf), ...given.filter((x) => !variantOf(x))]) {
      const key = propKeyFor(defs, k, v);
      if (!key) { missing.say((Object.keys(defs).some((x) => bareProp(x) === k) ? 'ambiguous' : 'unreached'), Object.keys(defs).some((x) => bareProp(x) === k) ? `${e.component} ${k}=${v} (several properties of that name, not one alone of its value's type, and the contract does not state which by its key: not set)` : `${e.component} ${k}=${v} on ${e.name || n.name} (it has no property of that name: not set)`); continue; }
      // a swap names the component by its last name ("x" for Icon/x), and by the key the library's walk found it by where
      // it found one (e.withKeys): set to the component of that key, else of that name, a set's at the variant now in
      // place (a 16 for a 16), even where the variant drawn hides it
      if (defs[key].type === 'INSTANCE_SWAP') {
        // (the props before it set first, and the one in place read after them: a variant set may have swapped it)
        flush();
        // a walked contract's swap is the component its walk recorded (the instance's `swaps`: id, key, set key and variant,
        // snapshot 0.135.0 on), by its id in the library's own file, else imported by its key; never by the last name, the
        // first variant or the key derive found by name below it (no-guess audit row 57). None recorded, said
        if (byIds) {
          const sw = e.rec && e.rec.swaps && e.rec.swaps[k];
          if (!K.idsRecorded) { missing.say('unstated', `${e.component} ${k}=${v} (its swap not recorded by key: retake at 0.135.0)`); continue; }
          if (!sw || (!sw.key && !K.ownFile)) { missing.say((sw ? 'unreached' : 'unstated'), `${e.component} ${k}=${v} (${sw ? 'its component has no key: another file cannot import it' : 'no component recorded for its swap'})`); continue; }
          const cur = await answer(`the component ${k} swaps in now`, () => figma.getNodeByIdAsync((now()[key] || defs[key]).value), 'local');
          if (cur && (K.ownFile ? cur.id === sw.id : !!sw.key && cur.key === sw.key)) continue;
          const byId = K.ownFile ? await read(`the component ${sw.id}`, () => figma.getNodeByIdAsync(sw.id)) : null;
          const to = byId && byId.type === 'COMPONENT' && (!sw.key || byId.key === sw.key) ? byId : sw.key ? await importMain(`${k}=${v}`, sw.key, v) : null;
          if (to && to.type === 'COMPONENT') { step(`setProperties on ${n.name}`); try { n.setProperties({ [key]: to.id }); } catch (err) { missing.say('refused', `${e.component} ${k}=${v} (${err.message})`); } } else missing.say('unreached', `${e.component} ${k}=${v} (its recorded component ${sw.key || sw.id} was not reached)`);
          continue;
        }
        const cur = await answer(`the component ${k} swaps in now`, () => figma.getNodeByIdAsync((now()[key] || defs[key]).value), 'local');
        const curName = cur && (cur.parent && cur.parent.type === 'COMPONENT_SET' ? cur.parent.name : cur.name);
        const is = (name) => name === String(v) || String(name).endsWith('/' + v);
        // (in place already, one comparison by key: the key the library's walk found it by, where it found one (e.withKeys):
        // two components of a library can share a last name, and the first by name was another's; else the keys the library
        // gives the component of that name, any of its variants; by name only where neither keys it)
        const byKey = (e.withKeys || {})[k];
        const cname = byKey ? String(v) : Object.keys(K.variants || {}).find(is);
        const keys = byKey ? [byKey] : cname ? Object.values(K.variants[cname]) : null;
        const keyed = (c) => !!c && ((!!c.key && keys.includes(c.key)) || (!!c.parent && c.parent.type === 'COMPONENT_SET' && !!c.parent.key && keys.includes(c.parent.key)));
        if (keys ? keyed(cur) : is(curName)) continue;
        if (!byKey && e.swapUnkeyed) missing.say('unstated', `${e.component} ${k}=${v} (no key for it: ${e.swapUnkeyed}; drawn by its name)`);
        if (!cname) { missing.say('unreached', `${k}=${v} (not found in the library)`); continue; }
        const first = byKey || Object.values(K.variants[cname])[0];
        // (imported once per key, importMain: each instance asking again made a key Figma never answers cost every instance
        // its two waits, and one variant of three dozen nested icon buttons outran the drawing's nine minutes, 74eb0ecf)
        const got = await importMain(cname, first, cname);
        const same = (c) => cur && cur.variantProperties && c.variantProperties && Object.entries(cur.variantProperties).every(([pk, pv]) => c.variantProperties[pk] === pv);
        const to = got && got.type === 'COMPONENT_SET' ? got.children.find(same) || got.defaultVariant : got;
        if (to) { step(`setProperties on ${n.name}`); try { n.setProperties({ [key]: to.id }); } catch (err) { missing.say('refused', `${e.component} ${k}=${v} (${err.message})`); } } else missing.say('unreached', `${k}=${v} (its key would not import)`);
        continue;
      }
      // (a boolean word as the axis spells it: a reading says True where the design's axis says true; the same value)
      const word = axisWord(defs[key].variantOptions || [], v);
      props[key] = [k, v, defs[key].type === 'BOOLEAN' ? v === true || v === 'True' || v === 'true' : word];
    }
    flush();
  };
  // an instance inside another made the component the contract names, at the variant its props choose
  // a component drawn in this file, at the top of the page of its name
  // (never on the page being drawn: that is this component's own last drawing)
  const locals = new Map();
  const localOf = async (name) => {
    if (locals.has(name)) return locals.get(name);
    // on the page of its name, where this tool draws it: one page loaded, not the file's every page
    let hit = null;
    // a screen's template, or any main the screens file holds itself (K.localMains, screenContract: the node id its
    // snapshot recorded, the same in a copy of that file): taken there, never imported, never redrawn
    const at = K.localMains && K.localMains[name];
    if (at) {
      const n = await read(`the main ${name} (${at})`, () => figma.getNodeByIdAsync(at));
      hit = n && n.parent && n.parent.type === 'COMPONENT_SET' ? n.parent : n && (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') ? n : null;
      // (only the file's own: a remote main is an earlier library's the copy still holds, never a stand-in for the source's)
      if (hit && !hit.remote) { locals.set(name, hit); return hit; }
      hit = null;
    }
    const pg = figma.root.children.find((x) => x.name === name && x !== page);
    if (pg && await read(`the page ${name}`, () => pg.loadAsync().then(() => true))) { hit = pg.children.find((c) => (c.type === 'COMPONENT_SET' || c.type === 'COMPONENT') && c.name === name) || null; }
    locals.set(name, hit);
    return hit;
  };
  // a walked contract's component whose key does not import (one the library hides from publishing): the drawing this
  // tool made of it in this file, by the library key it stamped on it ('library-key'), never one of its name. Looked for
  // on the page of its name, where this tool draws it; of two stamped there (one superseded but in use), the one that
  // page's record holds as current. None, or two the record does not tell apart: null, the stand-in said
  const stamped = new Map();
  // (an instance placed from such a drawing names its layers by the drawing's own ids, never the library's, which its walk
  // recorded: the drawing keeps the library's id of each part it drew beside its own ('library-ids', a variant's: the
  // library's id → this drawing's, each without its leading I), and a layer inside the instance is found through it.
  // drawnIds: the placed instance's id → that map, or null where the drawing keeps none (drawn before it did))
  // (the drawing's own root left out: an instance is that root, and no layer inside it)
  const drawnIds = new Map();
  const idsOf = (m) => { try { const j = JSON.parse(m.getSharedPluginData(DATA_NS, 'library-ids') || 'null'); return j && typeof j === 'object' && !Array.isArray(j) ? Object.fromEntries(Object.entries(j).filter(([, v]) => v !== m.id)) : null; } catch (err) { return null; } };
  // (the recorded address below the instance, `a;b;c`, by its longest start the map holds: a layer inside a nested
  // instance of the drawing keeps that instance's own ids after it, a library component's carrying across files)
  // (false where two parts of the drawing answer to that start, the map keeping null: which one is not stated)
  const throughDrawn = (map, rest) => { const segs = rest.split(';'); for (let k = segs.length; k > 0; k--) { const at = segs.slice(0, k).join(';'); if (at in map && map[at] === null) return false; const to = map[at]; if (typeof to === 'string') return [to, ...segs.slice(k)].join(';'); } return null; };
  const stampedOf = async (e) => {
    if (stamped.has(e.key)) return stamped.get(e.key);
    let hit = null;
    // (every page of its name: two pages may share one, and the stamp, never the page, says which drawing it is)
    for (const pg of figma.root.children.filter((x) => x.name === e.component && x !== page)) {
      if (hit || !await read(`the page ${e.component}`, () => pg.loadAsync().then(() => true))) continue;
      let xs = pg.children.filter((c) => (c.type === 'COMPONENT_SET' || c.type === 'COMPONENT') && c.getSharedPluginData(DATA_NS, 'library-key') === e.key);
      if (xs.length > 1) { let rec = {}; try { rec = JSON.parse(pg.getSharedPluginData(DATA_NS, 'drawings') || '{}'); } catch (err) { rec = {}; } const cur = Object.values(rec.by || {}); xs = xs.filter((c) => cur.includes(c.id)); }
      if (xs.length === 1) hit = xs[0];
      else if (xs.length > 1) missing.say('ambiguous', `${e.component} (${xs.length} drawings in this file stamped with its key ${e.key}: which one is not stated)`);
    }
    stamped.set(e.key, hit);
    return hit;
  };
  // (a component the library hides from publishing imports nowhere: one drawn here is placed without trying,
  // hiddenFromPublishing)
  // a placed component's set and variants, as its name finds them, where its key does not say it is another (an icon
  // named Checkbox beside the Checkbox set: layers.mjs keyMatches); a key the snapshot met nowhere else is its own entry
  const setOf = (e) => (sets[e.component] && keyMatches(sets[e.component].key, e.key) ? sets[e.component] : null);
  const variantsOf = (e) => {
    const vs = (K.variants || {})[e.component] || {};
    if (!e.key) return vs;
    const mine = Object.fromEntries(Object.entries(vs).filter(([, k]) => k === e.key));
    return Object.keys(mine).length ? mine : { [e.component]: e.key };
  };
  // the variants (by name) whose every axis value the part's props state, as its walk recorded them on the instance
  const exactVariants = (names, e) => names.filter((nm) => { const vv = Object.entries(variantValues(nm)); return vv.every(([k, v]) => e.with && k in e.with && String(e.with[k]) === v); });
  // a part's variant among a set's, by variantFor; the image axis is the settings', one unsaid is said once
  const imageAxis = (e) => (k, options) => {
    const img = imageOptionOf(k, options, P.imageVariants && Object.prototype.hasOwnProperty.call(P.imageVariants, e.component) ? P.imageVariants[e.component] : undefined);
    if (img.said && e.image) missing.say('unreached', `${e.component}: ${img.said}`);
    return img.option;
  };
  const chosenOf = (names, e, dflt) => variantFor(names, e, { dflt, sizeAxis: P.sizeAxis, imageOf: imageAxis(e) });
  const chosenIn = (set, e) => { const c = chosenOf(set.children.map((x) => x.name), e, set.defaultVariant && set.defaultVariant.name); return c.name ? { main: set.children.find((x) => x.name === c.name) } : c; };
  // (of a component the store knows by its variants' keys: its set, imported by any of them, says every variant and the
  // default; a variant imported alone says the default by the set it is in. { main }, else { said }, or neither: no import)
  const chosenMain = async (vs, e) => {
    const names = Object.keys(vs).sort(), one = chosenOf(names, e, null), at = one.name || names[0];
    const got = await importMain(`${e.component} ${at}`, vs[at], e.component);
    if (!got || got.type === 'COMPONENT_SET') return got ? chosenIn(got, e) : {};
    if (one.name) return { main: got };
    const c = chosenOf(names, e, got.parent && got.parent.type === 'COMPONENT_SET' && got.parent.defaultVariant ? got.parent.defaultVariant.name : null);
    return c.name ? { main: await importMain(`${e.component} ${c.name}`, vs[c.name], e.component) } : c;
  };
  const unchosen = (e, said) => `${e.component} on ${e.name || 'a part'} (${said})`;
  const swapTo = async (n, e) => {
    const main = await answer(`the main component of ${n.name}`, () => n.getMainComponentAsync(), 'local');
    const owner = main && (main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent : main);
    // the one it should be by key where both say one (two libraries' Buttons share a name), else by name
    if (owner && (e.key && owner.key ? owner.key === e.key : owner.name === e.component)) return;
    const vs = K.variants && K.variants[e.component] && variantsOf(e);
    if (!vs) { missing.say('unreached', `${e.component} (not found in the library)`); return; }
    // (a walked contract's: the one variant whose every value its props state, never the most matching or the first of a
    // tie, no-guess audit row 57)
    const exact = byIds ? exactVariants(Object.keys(vs), e) : null;
    if (exact && exact.length !== 1) { missing.say((exact.length ? 'ambiguous' : 'unreached'), `${e.component} (${exact.length ? `${exact.length} variants` : 'no variant'} of the values its props state: not swapped)`); return; }
    // the key is the component set's when the main is a variant, the component's when it stands alone
    const got = exact ? await importMain(`${e.component} ${exact[0]}`, vs[exact[0]], e.component) : null, pick = exact ? null : await chosenMain(vs, e);
    if (pick && pick.said) { missing.say('ambiguous', `${unchosen(e, pick.said)}: not swapped`); return; }
    const comp = pick ? pick.main : got && got.type === 'COMPONENT_SET' ? got.children.find((c) => c.name === exact[0]) || got.defaultVariant : got, name = comp ? comp.name : '';
    if (comp) { step(`swapComponent on ${n.name}`); try { n.swapComponent(comp); } catch (err) { missing.say('refused', `${e.component} ${name} (the swap was refused: ${String(err && err.message || err).split('\n')[0]})`); } } else missing.say('unreached', `${e.component} (its key would not import)`);
  };
  // a value the contract gives a layer inside an instance, set only where the instance draws another: a value it
  // already draws is no override
  // a variable the layer already binds that is the one the contract names, or another of its name that holds the same value
  // in the layer's modes (the file holds the library's tokens twice, a main binding its own library's `Spacing` copy where the
  // drawing binds the `🌮 Spacing` one): the library made no override there, and one written would be one it never had
  // (unless its part names the collection, and the layer's is another: that is the override)
  const sameVar = async (n, curId, v) => {
    if (!curId || !v) return false;
    if (curId === v.id) return true;
    const o = await read(`the variable ${curId} bound on ${n.name}`, () => figma.variables.getVariableByIdAsync(curId));
    if (!o || o.name !== v.name) return false;
    // (a part that names the collection its token is of (`held`) says an override that moves a layer from one collection to another)
    const want = held && typeof held[v.name] === 'string' ? held[v.name] : null;
    if (want) { const col = await collectionOf(o.name, o); if (!col || col.name !== want) return false; }
    const a = o.resolveForConsumer(n), b = v.resolveForConsumer(n);
    return a.resolvedType === b.resolvedType && JSON.stringify(a.value) === JSON.stringify(b.value);
  };
  const boundTo = (paints) => (Array.isArray(paints) && paints[0] && paints[0].boundVariables && paints[0].boundVariables.color ? paints[0].boundVariables.color.id : null);
  // a paint the contract names on a layer inside an instance is set even where the main already has it: the library
  // read it as an override (set there by hand), and one left unset reads back as no override, so as the part gone
  // a layer's colour style, as the library paints it: set once the layer is painted (the style's paints are the colour
  // already drawn), all at once at the end with the text styles; one whose key was not found is said, not dropped
  // (a layer that already carries the style, as a placed instance's component gives it: never painted over, which would
  // strip the style, nor styled again. `same`: the style the drawing imports by its key, its colour still held to the
  // contract's (said where it no longer matches, the style kept). `carried`: one of that name of another key (a time
  // picker's Select menu, its component's style a remote Transparent/Transparent that paints white, the library's own one
  // a variable-bound transparent), kept only where its own paints, read as the walk reads them, say the contract's colours:
  // a hidden or clear paint none, 8-bit channels and alpha, a bound paint by its variable alone (no opacity), no blend
  // mode; a lookup refused reads as none, and the colour is drawn)
  // (`none`, a layer whose only paint shows nothing, is no colour: the style's recorded colours leave out a clear paint
  // (styleColours), so a style painting only clear matched none of a layer that says none, and was refused, 2026-12-07:
  // a dropdown's read-only tag left unstyled where the library's Transparent style sits)
  const saidOf = (paint) => [].concat(paint ?? []).filter((q) => q !== 'none').map((q) => (typeof q === 'string' && /^IMAGE/.test(q) ? 'IMAGE' : q));
  const paintsSay = async (paints, said) => {
    if (!Array.isArray(paints)) return false;
    // (as the walk records them, not exactly as Figma paints them: a hidden paint, or one at no opacity, is none; a
    // paint's blend mode is not read; a bound paint's opacity is its variable's, figma-fact:bound-paint-opacity-is-its-variables)
    const shown = paints.filter((p) => p.visible !== false && (p.opacity ?? 1) >= 0.5 / 255);
    if (shown.length !== said.length) return false;
    for (const [i, p] of shown.entries()) {
      const t = said[i], v = typeof t === 'string' ? await V(t) : null, bound = p.boundVariables && p.boundVariables.color;
      if (bound || v) { if (!(bound && v && bound.id === v.id)) return false; continue; }
      const c = p.type === 'SOLID' && typeof t === 'string' && colourOf(t); if (!c) return false;
      const a = (p.color.a ?? 1) * (p.opacity ?? 1);
      if ([p.color.r, p.color.g, p.color.b].some((x, k) => Math.round(x * 255) !== Math.round(c.rgb[k] * 255)) || Math.abs(a - c.a) > 0.0005) return false;
    }
    return true;
  };
  const styledAs = async (n, e) => {
    if (!e.fillStyle || e.fillStyle === P.cleared || !('fillStyleId' in n) || typeof n.fillStyleId !== 'string' || !n.fillStyleId) return null;
    const key = K.fillStyles && K.fillStyles[e.fillStyle], st = key && fillStyles[key];
    if (st && n.fillStyleId === st.id) return 'same';
    const has = await read(`the colour style of ${n.name}`, () => figma.getStyleByIdAsync(n.fillStyleId));
    return has && has.name === e.fillStyle && await paintsSay(n.fills, saidOf(e.background)) ? 'carried' : null;
  };
  const styleFill = (n, e, paint, kept = null) => {
    if (!e.fillStyle || !('fillStyleId' in n) || kept === 'carried') return;
    // (an instance that clears its component's colour style: detached, with the others at the end)
    { const c = clearedLook(n, { fillStyle: e.fillStyle }, P.cleared); if (c.detach) toFill.push([n, { id: '' }, 'clearing a colour style']); if (c.handled.fill) return; }
    const rec = K.fillStyleColours && K.fillStyleColours[e.fillStyle];
    // (an image by its kind alone, as the style records it; a part that holds no colour of its own takes the style alone,
    // derive's: a paint its layer shows at no opacity)
    const said = saidOf(paint);
    if (rec && (said.length || [].concat(paint ?? []).includes('none')) && JSON.stringify(rec) !== JSON.stringify(said)) { missing.say('unlinked', `colour style ${e.fillStyle} (it no longer matches its colour: ${kept ? 'the style kept, as its component has it' : 'the colour drawn'})`); return; }
    if (kept) return;
    const key = K.fillStyles && K.fillStyles[e.fillStyle], st = key && fillStyles[key]; if (!st) missing.say('unreached', `colour style ${e.fillStyle}`); else if (n.fillStyleId !== st.id) toFill.push([n, st, e.fillStyle]); };
  // a stroke's colour style, as a fill's: one that no longer matches the stroke drawn is said and left off
  const styleStroke = (n, e) => {
    const name = e.border && typeof e.border === 'object' && e.border.strokeStyle;
    if (!name || !('strokeStyleId' in n)) return;
    const rec = K.fillStyleColours && K.fillStyleColours[name], key = K.fillStyles && K.fillStyles[name], st = key && fillStyles[key];
    if (rec && JSON.stringify(rec) !== JSON.stringify(saidOf(e.border.color))) missing.say('unlinked', `colour style ${name} (it no longer matches its stroke: the colour drawn)`);
    else if (!st) missing.say('unreached', `colour style ${name}`); else if (n.strokeStyleId !== st.id) toFill.push([n, st, name, 'setStrokeStyleIdAsync']);
  };
  // (a paint an instance clears, `none` (P.cleared): emptied; an image, the library's picture of the layer's name, as a
  // layer the drawing makes takes it (paints), else the layer's own left as it is, said, never a solid painted grey)
  const paintIf = async (n, field, token, force = false) => { if (token === P.cleared) { if (field in n && n[field].length) n[field] = []; return; } if (!(field in n)) return;
    if (token && typeof token === 'object') { const drawn = await paints(token, n, [n, field]); if (drawn.length) n[field] = drawn; return; }
    if (typeof token !== 'string') return;
    if (/^IMAGE/.test(token)) { const img = await paints(token, n); if (img.length) n[field] = img; return; }
    const v = await V(token); if (v && await sameVar(n, boundTo(n[field]), v)) { if (!force) return; n[field] = [{ type: 'SOLID', color: { r: 1, g: 0, b: 1 } }]; } const sp = await solid(token); if (sp) n[field] = [sp]; };
  // an instance's own layout where the design overrides it there (a pill's content centred in one block): its
  // alignment, gap and padding, on the auto layout its component gives it; a frame inside a placed instance too
  // (`inside`), whose layout the contract states as walked (a resize handle's frame padded 2.5 at its bottom, read back 2)
  // (a raw number where a variable is bound differs, though the number is the same: the library overrode the binding
  // with it, an icon's `space/0` padding set to a literal 0, which a drawing that kept the binding holds no override
  // of; a reading from code states numbers, never bindings, so there the binding stands)
  const differs = async (n, f, t) => { const v = await V(t); const on = n.boundVariables && n.boundVariables[f]; if (v) return !(on && await sameVar(n, on.id, v)); const raw = typeof t === 'number' ? t : K.values && K.values[t]; return raw == null || n[f] !== raw || (typeof t === 'number' && !!on && !P.fromCode); };
  const SIDES = [['top', 'paddingTop'], ['end', 'paddingRight'], ['bottom', 'paddingBottom'], ['start', 'paddingLeft']];
  // the padding of a frame with no auto layout (derive's `padding`, the sides bound to a token): Figma keeps it there,
  // read back from the frame as the library holds it
  const padNone = async (n, e) => { if (e.padding && n.layoutMode === 'NONE') for (const [side, f] of SIDES) if (e.padding[side] != null && f in n && await differs(n, f, e.padding[side])) await num(n, f, e.padding[side]); };
  // a grid's tracks as the design has them: each count, gap (its token where bound) and track sizing on its own, after
  // the frame's sizing modes (an empty box's resize and its bounds come after), read back and a difference said; only a field that differs from what the layer has (an
  // instance's own grid keeps the main's where the design states the same)
  const gridTracks = async (n, e, id = '') => {
    const g = e.layout && e.layout.grid; if (!g) return;
    const field = async (k, v, set) => { try { if (JSON.stringify(n[k]) !== JSON.stringify(v)) await set(); } catch (err) { missing.say('refused', `${e.name || id || 'a grid'}'s ${k} (${String(err && err.message || err).split('\n')[0]})`); } };
    if (g.rows) await field('gridRowCount', g.rows, () => { n.gridRowCount = g.rows; });
    if (g.columns) await field('gridColumnCount', g.columns, () => { n.gridColumnCount = g.columns; });
    // (a gap by the rule every gap is held to, differs: its token where the design binds one, the same token left as it is)
    for (const [k, v] of [['gridRowGap', g.rowGap], ['gridColumnGap', g.columnGap]]) if (v != null) { try { if (await differs(n, k, v)) await num(n, k, v); } catch (err) { missing.say('refused', `${e.name || id || 'a grid'}'s ${k} (${String(err && err.message || err).split('\n')[0]})`); } }
    for (const [k, xs, count] of [['gridColumnSizes', g.columnSizes, g.columns], ['gridRowSizes', g.rowSizes, g.rows]]) {
      if (!Array.isArray(xs) || xs.length !== count) continue;
      if (JSON.stringify(trackSizes(n[k] || [])) !== JSON.stringify(trackSizes(xs))) await field(k, trackSizes(xs), () => { n[k] = trackSizes(xs); });
      try { const said = (ts) => ts.map((t) => `${t.type}${typeof t.value === 'number' ? ` ${t.value}` : ''}`).join(', '), back = said(trackSizes(n[k] || [])), want = said(trackSizes(xs)); if (back !== want) missing.say('refused', `${e.name || id || 'a grid'}'s ${k} (Figma kept ${back} for ${want})`); } catch (x) { /* none to read */ }
    }
    // (the counts read back too: one Figma kept otherwise is said)
    for (const [k, v] of [['gridRowCount', g.rows], ['gridColumnCount', g.columns]]) if (v && n[k] !== v) missing.say('refused', `${e.name || id || 'a grid'}'s ${k} (Figma kept ${n[k]} for ${v})`);
    // (last: under gridAutoTracks ROWS Figma counts the rows itself and refuses a gridRowCount written)
    for (const k of ['gridAutoTracks', 'gridItemsPositioning']) if (g[k]) await field(k, g[k], () => { n[k] = g[k]; });
  };
  // how a wrap's tracks share the room across (counterAxisAlignContent, only where it wraps: Figma refuses it elsewhere)
  const tracksShare = (n, e) => {
    const v = e.layout.counterAxisAlignContent; if (!v || n.counterAxisAlignContent === v) return;
    if (n.layoutWrap === 'WRAP') n.counterAxisAlignContent = v; else missing.say('no-figma-form', `${e.name || n.name}'s tracks' spacing across, ${v} (its layout does not wrap: not set)`);
  };
  const layoutOver = async (n, e, inside = false) => {
    if (n.type !== 'INSTANCE' && !inside) return;
    if (n.layoutMode === 'NONE') { await padNone(n, e); return; }
    if (!e.layout || !n.layoutMode) return;
    // only what differs from what the instance already has: a value written again would stand as an override where the
    // design made none, and a raw number over a bound token would lose the token
    const dir = e.layout.direction === 'grid' ? 'GRID' : e.layout.direction === 'column' ? 'VERTICAL' : 'HORIZONTAL';
    if (n.layoutMode !== dir) n.layoutMode = dir;
    if (dir === 'GRID') await gridTracks(n, e, e.name);
    // (an alignment the contract does not state is not written, said: the walk records one on every auto layout
    // (code.js autoLayout, `align`), never leaving MIN out as a default, and the plugin typings give none)
    const pa = ALIGN[e.layout.align], ca = ALIGN[e.layout.crossAlign];
    if (pa && n.primaryAxisAlignItems !== pa) n.primaryAxisAlignItems = pa;
    if (ca && n.counterAxisAlignItems !== ca) n.counterAxisAlignItems = ca;
    if (!pa || !ca) missing.say('unstated', `${e.name || n.name}'s alignment (not stated: left as it is)`);
    // (which child paints on top, where the design turns it there: a toggletip instance's first layer on top, its
    // component's last. Only that way: a contract that says none cannot tell false from a walk before the snapshot
    // recorded stacking (0.62.0), so a component's own first-on-top is left as it is)
    if (e.layout.firstOnTop && 'itemReverseZIndex' in n && !n.itemReverseZIndex) { try { n.itemReverseZIndex = true; } catch (err) { missing.say('refused', `${n.name}'s first layer on top (refused: ${String(err && err.message || err).split('\n')[0]})`); } }
    if (e.layout.gap != null && await differs(n, 'itemSpacing', e.layout.gap)) await num(n, 'itemSpacing', e.layout.gap);
    tracksShare(n, e);
    const pad = e.layout.padding || {};
    for (const [side, f] of SIDES) if (pad[side] != null && await differs(n, f, pad[side])) await num(n, f, pad[side]);
  };
  // a placed layer's own look where the design overrides it there (a focus ring's stroke on a placed checkbox, a field's
  // bottom border on a menu's inner box): its stroke's weights, side by side, and where it is drawn, its corners, its
  // shadow and whether it clips, each only where it differs from what the layer already has. A stroke's colour alone
  // left the main's weight (a 2 px focus read back 1, one bottom side read back all four)
  // (a token named that the drawing neither reaches nor has a value for is never the same: num says it)
  const sameNum = async (n, f, t) => { const v = await V(t); if (v) return !!(n.boundVariables && n.boundVariables[f] && await sameVar(n, n.boundVariables[f].id, v)); const raw = typeof t === 'number' ? t : K.values && K.values[t]; return raw == null ? typeof t !== 'string' : n[f] === raw; };
  // (an instance as walked (plan's `walked`) that says none does not clip: the walk records every clip; one whose clip
  // derive's ownGlyph folded in (plan's `folded`) clips)
  // whether a placed layer clips, where the contract says (hidden, or UNCLIPPED's visible) and it differs: a reading from
  // code states it too, as it read it
  // (a look the contract states that this kind of layer holds none of is said, never skipped in silence)
  const holds = (n, e, field, what) => { if (field in n) return true; missing.say('no-figma-form', `${e.name || n.name}'s ${what} (a ${n.type.toLowerCase()} holds none)`); return false; };
  const clipOver = (n, e) => { const want = e.overflow != null ? e.overflow === 'hidden' : e.folded ? true : e.walked && n.type === 'INSTANCE' ? false : null; if (want != null && 'clipsContent' in n && n.clipsContent !== want) n.clipsContent = want; };
  // a kept layer's opacity where the design sets one there (a disabled state's glyph at 0.38, inside its icon): set where
  // it differs, as its other looks are, a value written again standing as an override the design never made; unsaid, its
  // component's stands (a token's percent compared as num draws it, a fraction; compared at the two decimals the walk
  // records an opacity to, so a part at 0.333 read 0.33 is the same, never overridden to what the library never set)
  const opacityOver = async (n, e) => { if (e.opacity == null || !('opacity' in n)) return; const v = await V(e.opacity); const at2 = (x) => Math.round(x * 100); const has = v ? !!(n.boundVariables && n.boundVariables.opacity && await sameVar(n, n.boundVariables.opacity.id, v)) : at2(typeof e.opacity === 'number' ? e.opacity : ((K.values || {})[e.opacity] ?? NaN) / 100) === at2(n.opacity); if (!has) await num(n, 'opacity', e.opacity); };
  // (one read from code is compared as painted first, a colour in the 8 bits a channel CSS reads: the page shows its
  // component's own there too, and one it draws already is not written again)
  const painted = (list) => JSON.stringify(list.filter((f) => f.visible !== false).map((f) => (/_SHADOW$/.test(f.type) ? [f.type, f.blendMode, f.offset && [f.offset.x, f.offset.y], f.radius, f.spread || 0, f.color && [f.color.r, f.color.g, f.color.b, f.color.a ?? 1].map((c) => Math.round(c * 255))] : f)));
  // (a spread is kept on a rectangle, an ellipse, or a filled frame that clips alone, figma-fact:inner-shadow-spread-contracts:
  // told once every fill, clip and style is on, `from` the effects written or the style that holds them)
  const spreadLost = (n, from) => (from.effects || []).some((f) => /_SHADOW$/.test(f.type) && f.visible !== false && f.spread) && !['RECTANGLE', 'ELLIPSE'].includes(n.type) && !(n.clipsContent && Array.isArray(n.fills) && n.fills.some((f) => f.visible !== false));
  const shadowOver = async (n, e) => {
    if (e.shadow && e.shadow !== P.cleared && !holds(n, e, 'effects', 'shadow')) return;
    // (a shadow an instance clears, `none` (P.cleared): its effects emptied, the style with them)
    if (e.shadow === P.cleared) { if ('effects' in n && n.effects.length) n.effects = []; }
    else if (e.shadow && typeof e.shadow === 'object' && 'effects' in n) { const fx = await effectsOf(e.shadow.layers); if (Array.isArray(fx)) { if (!P.fromCode || painted(fx) !== painted(n.effects)) { n.effects = fx; toSpread.push([n, { effects: fx }, e.name || n.name]); } } else missing.say('no-figma-form', `${e.name || 'a layer'}'s ${fx ? fx.refused : 'shadow (an effect with no style, a layer of which this drawing cannot paint)'}`); }
    else if (e.shadow && 'effectStyleId' in n) { if (!effects[e.shadow]) missing.say('unreached', `shadow ${e.shadow}`); else if (n.effectStyleId !== effects[e.shadow].id) { toEffect.push([n, effects[e.shadow], e.shadow]); toSpread.push([n, effects[e.shadow], e.name || n.name]); } }
  };
  // what a layer holds under Figma's own name for it, written as stated where it differs, on a layer made and on one inside
  // a placed instance; one its kind of layer has not, or Figma refuses, is said
  const factsOn = async (n, e) => {
    const put = (field, value, what) => {
      if (value === undefined) return;
      if (!holds(n, e, field, what)) return;
      try { if (JSON.stringify(n[field]) !== JSON.stringify(value)) n[field] = value; } catch (x) { missing.say('refused', `${e.name || n.name}'s ${what} (${String(x && x.message || x).split('\n')[0]})`); }
    };
    // (`none` (P.cleared): what its component holds and this one took off)
    if (e.targetAspectRatio === P.cleared && n.targetAspectRatio) n.unlockAspectRatio();
    put('cornerSmoothing', n.type === 'LINE' ? undefined : e.smoothing, 'corner smoothing'); put('isMask', e.mask, 'mask'); put('layoutGrids', e.layoutGrids === P.cleared ? [] : e.layoutGrids, 'layout grids'); put('maskType', e.maskType, 'mask type'); put('overflowDirection', e.overflowDirection === P.cleared ? 'NONE' : e.overflowDirection, 'scrolling');
    if (e.border && typeof e.border === 'object') put('variableWidthStrokeProperties', e.border.variableWidthStrokeProperties, 'stroke width profile');
    if (e.leadingTrim) { if (n.type === 'TEXT' && (n.fontName === figma.mixed || !(await loadFont(n.fontName)))) missing.say('unreached', `${e.name || n.name}'s leading trim (its font did not load: not set)`); else put('leadingTrim', e.leadingTrim, 'leading trim'); }
    // (a link to a layer names one of the library's own file: written where this file holds it)
    if (e.hyperlink) { if (e.hyperlink.type === 'NODE' && !(await read(`the layer ${e.hyperlink.value}`, () => figma.getNodeByIdAsync(e.hyperlink.value)))) missing.say('unreached', `${e.name || n.name}'s link (to the layer ${e.hyperlink.value}, which this file does not hold)`); else put('hyperlink', e.hyperlink, 'link'); }
    // (TextNode.openTypeFeatures is readonly, plugin-api.d.ts:9832, with no setter beside it)
    if (e.openTypeFeatures) missing.say('no-figma-form', `${e.name || n.name}'s OpenType features ${Object.entries(e.openTypeFeatures).map(([k, on]) => `${k} ${on ? 'on' : 'off'}`).join(', ')} (the plugin API reads them and writes none)`);
    if (e.annotations) {
      if (!noteKinds) noteKinds = tried('the note categories', () => figma.annotations.getAnnotationCategoriesAsync());
      const kinds = (await noteKinds) || [];
      put('annotations', e.annotations.map((a) => {
        const kind = a.category ? kinds.filter((c) => c.label === a.category) : [];
        if (a.category && kind.length !== 1) missing.say((kind.length ? 'ambiguous' : 'unreached'), `${e.name || n.name}'s note category ${a.category} (${kind.length ? 'several' : 'none'} of that name in this file: the note written without it)`);
        return { ...(a.text && { labelMarkdown: a.text }), ...(a.properties && { properties: a.properties.map((type) => ({ type })) }), ...(kind.length === 1 && { categoryId: kind[0].id }) };
      }), 'notes');
    }
  };
  let noteKinds = null;
  // a stroke's join and miter limit, as Figma names them (StrokeJoin, strokeMiterLimit), where the contract states one the
  // layer has not; joins that differ by vertex are not told apart in the contract, said
  const joinOn = (n, e) => {
    const { join, strokeMiterLimit: limit } = e.border;
    if (join === 'mixed') missing.say('unstated', `${e.name || n.name}'s stroke join (mixed: which vertex has which is not stated)`);
    else if (join && 'strokeJoin' in n && n.strokeJoin !== join.toUpperCase()) n.strokeJoin = join.toUpperCase();
    if (typeof limit === 'number' && 'strokeMiterLimit' in n && n.strokeMiterLimit !== limit) n.strokeMiterLimit = limit;
  };
  const lookOver = async (n, e) => {
    const b = e.border;
    clearedLook(n, { border: b }, P.cleared);
    // (an instance the contract states no border of draws its main's: one a swap left holding the stroke its slot's
    // placeholder had overridden, which a swap carries over (figma-fact:swap-carries-stroke-override), its main painting
    // none, is emptied. A page layout's side navigation drew its header, content and footer in the placeholder's
    // magenta, 2026-12-10)
    if (b === undefined && n.type === 'INSTANCE' && Array.isArray(n.strokes) && n.strokes.length && (n.overrides || []).some((o) => o.id === n.id && o.overriddenFields.includes('strokes'))) {
      const main = await read(`the main component of ${n.name}`, () => n.getMainComponentAsync());
      if (main && Array.isArray(main.strokes) && !main.strokes.length) n.strokes = [];
    }
    if (b && typeof b === 'object' && holds(n, e, 'strokes', 'stroke')) {
      // (a stroke painted on a layer that had none, its main's weights read but unset: a side written alone then zeroes all four on an
      // instance, 1,1,1,1 read back 0,0,0,0 for one side 0 (probed 2026-12-10); written together they hold, as the library's own do)
      const bare = Array.isArray(n.strokes) && !n.strokes.length;
      if (b.color) await paintIf(n, 'strokes', b.color);
      const fresh = bare && Array.isArray(n.strokes) && n.strokes.length > 0;
      const align = (b.align || 'inside').toUpperCase();
      if ('strokeAlign' in n && n.strokeAlign !== align) n.strokeAlign = align;
      joinOn(n, e);
      // (a side whose weight the contract does not state is not written, said: no-guess audit row 91)
      const side = (i) => (Array.isArray(b.width) ? b.width[i] : b.width ?? (b.sides || {})[['top', 'end', 'bottom', 'start'][i]] ?? null);
      if ([0, 1, 2, 3].some((i) => side(i) == null)) missing.say('unstated', `${e.name || n.name}'s stroke weight (not stated on every side: those not written)`);
      const fields = 'strokeTopWeight' in n ? ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'] : ['strokeWeight'];
      // (a text has one weight, so one that differs by side is said; a vector or a line read with one side takes that side's)
      const sides = [0, 1, 2, 3].map(side), one = sides.find((w) => w !== 0 && w != null) ?? side(0);
      if (fields.length === 1 && n.type === 'TEXT' && sides.some((w) => w !== one)) { if (sides.every((w) => w != null)) missing.say('no-figma-form', `${e.name || n.name}'s stroke weight (${sides.join(', ')}: a text has one for every side, not written)`); }
      else if (fields.length === 1) { if (one != null && (fresh || !(await sameNum(n, 'strokeWeight', one)))) await num(n, 'strokeWeight', one); }
      else for (const [i, f] of fields.entries()) if (side(i) != null && (fresh || !(await sameNum(n, f, side(i))))) await num(n, f, side(i));
      if (b.dash && 'dashPattern' in n && !Array.isArray(b.dash) && [0, 1, 2, 3].every((i) => side(i) == null)) missing.say('unstated', `${e.name || n.name}'s dash (dashed, with no weight stated to draw it at: not written)`);
      else if (b.dash && 'dashPattern' in n) { const d = Array.isArray(b.dash) ? b.dash : dashedFor(Math.max(...[0, 1, 2, 3].map(side).filter((w) => w != null))); if (JSON.stringify(n.dashPattern) !== JSON.stringify(d)) n.dashPattern = d; }
    }
    // (an ellipse and a line have no corners to round, and a vector's one radius is its own, as on a layer drawn here)
    if (e.radius != null && !('topLeftRadius' in n)) { if (n.type === 'VECTOR' && !Array.isArray(e.radius) && e.radius !== 'mixed' && !e.vertexRadii) { if (!(await sameNum(n, 'cornerRadius', e.radius))) await num(n, 'cornerRadius', e.radius); } else if (!['ELLIPSE', 'LINE'].includes(n.type) && !e.vertexRadii) holds(n, e, 'topLeftRadius', 'corner radius'); }
    else if (e.radius != null) for (const [i, f] of ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'].entries()) { const t = Array.isArray(e.radius) ? e.radius[i] : e.radius; if (!(await sameNum(n, f, t))) await num(n, f, t); }
    // (a text that cuts its words says so by its truncation, which is its clipping)
    if (e.overflow === 'hidden' && !(n.type === 'TEXT' && e.truncate)) holds(n, e, 'clipsContent', 'clipping');
    clipOver(n, e);
    await shadowOver(n, e);
  };
  // a placed text's style as it is, each id read once
  const placedStyles = new Map();
  const styleNow = (n) => { const id = typeof n.textStyleId === 'string' ? n.textStyleId : ''; if (!id) return null; if (!placedStyles.has(id)) placedStyles.set(id, read(`the text style of ${n.name}`, () => figma.getStyleByIdAsync(id))); return placedStyles.get(id); };
  // a layer of an instance drawn open (its component not in the library, so derive states its layers as walked, never
  // cut to their overrides) that states no fill has none: emptied where its component paints one (a glyph's fill an
  // icon clears, drawn in its component's colour)
  // (not a nested instance, whose fill is its own component's; nor a layer painted by a colour style, which the walk
  // records apart from its colour: a transparent style's)
  // (only the paints that show: one the walk dropped as unseen, hidden or at no opacity, is left as it is)
  // (after override, which paints only what a layer states: none here)
  const unpaintOpen = (n, e) => { if (e.background === undefined && e.fillStyle === undefined && e.kind !== 'instance' && !(e.kind === 'text' && n.type === 'TEXT') && 'fills' in n && Array.isArray(n.fills) && n.fills.some((f) => f.visible !== false && (f.opacity ?? 1) > 0)) n.fills = n.fills.filter((f) => f.visible === false || (f.opacity ?? 1) === 0); };
  // and one that states no colour style has none, the walk recording one wherever a layer has it: its component's detached
  // with the others at the end (a time picker's option text whose fills the library set by hand kept its component's
  // style, 2026-12-01); not a nested instance, whose style is its own component's
  const unstyleOpen = (n, e) => { if (e.fillStyle === undefined && e.kind !== 'instance' && n.type !== 'INSTANCE' && 'fillStyleId' in n && typeof n.fillStyleId === 'string' && n.fillStyleId) toFill.push([n, { id: '' }, 'an open layer\'s colour style']); };
  // texts whose words differ along them (styledTextSegments, or the colorRanges of one that differs in its fills alone): each run painted once the words are written (rangeFills)
  const toRanges = [];
  // (words a screen set by hand on a text inside a library instance that no text prop of it drives (`byRef`, the
  // screens audit's test): never drawn, their ids listed for the comparison)
  const handWords = [];
  const override = async (n, e, id) => {
    // (the swap first: a layout written before it lands on the old main, then the new main's own values show through it)
    if (e.kind === 'instance' && e.component && n.type === 'INSTANCE') { await swapTo(n, e); await withProps(n, e); }
    await layoutOver(n, e, true);
    if (e.kind === 'text' && n.type === 'TEXT') {
      await paintIf(n, 'fills', e.color);
      if ((e.styledTextSegments || e.colorRanges || []).length) toRanges.push([n, e, e.styledTextSegments || e.colorRanges]);
      let words = typeof e.content === 'string' && !/^\{.*\}$/.test(e.content) ? e.content : null;
      if (words !== null && P.screen && e.byRef && e.byRef.content) { let refs = null; try { refs = n.componentPropertyReferences; } catch (x) { refs = null; } if (!(refs && refs[e.byRef.content])) { if (n.characters !== words && id) handWords.push(id); words = null; } }
      if (words !== null && n.characters !== words && n.fontName !== figma.mixed) { if (await loadFont(n.fontName)) n.characters = words; }
      // a text style the design sets on the placed text over its main's (a cell's body text in another size): set at the
      // end with the others, only where the instance's differs; one with no key, or whose font does not load, said
      // (the instance's style compared by id and by name: a lent copy of the style has another id; a literal typography
      // over a styled main, the design's own values on the placed text, is not drawn: said)
      const ty = typeRead(e);
      if (ty.key) {
        const st = ty.style && K.styles && styles[K.styles[ty.style]], cur = await styleNow(n);
        if (!ty.style) {
          const who = e.name || n.name, lit = literals[ty.key], own = lit ? typeUnheld(n, lit) : {}, sets = Object.keys(own).length > 0;
          if (cur) missing.say('undrawn', `${who} (${ty.key} over its main's style ${cur.name}: a placed text's own values are not drawn)`);
          else {
            if (!lit && !typeRead(e, P.weights).values) missing.say('undrawn', `${who} (${ty.key}: not drawn)`);
            if (sets || ty.bound.length) {
              const loads = await fontsOf(n);
              if (sets && loads) { try { typeValues(n, own, who); } catch (err) { missing.say('refused', `${who}'s own type values (${String((err && err.message) || err).split('\n')[0]})`); } }
              else if (sets) missing.say('unreached', `${who} (${ty.key}: a font of it did not load: not drawn)`);
              if (ty.bound.length) { if (loads && (!lit || lit.fontName || !ty.bound.some(([f]) => f === 'fontFamily'))) await typeBind(n, e, who); else missing.say('unreached', `${who}'s ${ty.bound.map(([f, t]) => `${f} ${t}`).join(', ')} (a font of it did not load: not bound)`); }
            }
          }
        }
        else if (cur && ((st && cur.id === st.id) || cur.name === ty.style)) { /* the main's already */ }
        else if (st && fonts[JSON.stringify(fontOf(st))]) toStyle.push([n, st, ty.style]);
        else missing.say('unreached', ty.style);
      }
    }
    // (a vector inside an instance painted where its main paints it: its strokes where it has strokes and no fill, its
    // fills where it has no stroke; one with both is not told which the contract's colour is, said, no-guess audit row 59)
    else if (e.kind === 'graphic' && n.type === 'VECTOR') {
      if (e.background === P.cleared || !paintsOn(n, 'strokes')) await paintIf(n, 'fills', e.background, true);
      else if (!paintsOn(n, 'fills')) await paintIf(n, 'strokes', e.background, true);
      else if (e.background != null) missing.say('ambiguous', `${e.name || n.name}'s colour (its vector has both a fill and a stroke: which one the colour is not stated)`);
    }
    else if (e.kind !== 'text') await paintIf(n, 'fills', e.background);
    styleFill(n, e, e.kind === 'text' ? e.color : e.background);
    await opacityOver(n, e);
    blendLook(n, e);
    await factsOn(n, e); styleStroke(n, e);
    await lookOver(n, e);
    // how it is sized where the contract says otherwise than the instance (a label hugging its words in a message)
    const flowing = (x) => x && 'layoutMode' in x && x.layoutMode !== 'NONE';
    // (a layer inside an instance: never drawn in a wrapper by to-code.mjs)
    const sizes = sizingAxes(e, false).map(([k, axis]) => [axis, SIZE[e[k]]])
      .filter(([axis, want]) => want && axis in n && n[axis] !== want && (want === 'FILL' ? flowing(n.parent) : flowing(n) || n.type === 'TEXT'));
    const resize = n.type === 'TEXT' && e.autoResize && n.textAutoResize !== e.autoResize.toUpperCase();
    // a text's font is loaded only where something about it changes: a library's text is a slow load where one fails
    if (n.type === 'TEXT' && (sizes.length || resize) && n.fontName === figma.mixed) return;
    if (n.type === 'TEXT' && (sizes.length || resize) && !(await loadFont(n.fontName))) { missing.say('unreached', `${e.name || n.name}'s sizing (its font did not load: not set)`); return; }
    for (const [axis, want] of sizes) sizeAs(n, axis, want, e.name || n.name);
    if (resize) n.textAutoResize = e.autoResize.toUpperCase();
    // a length the design gives the layer there that its component's differs from (a focus ring 24 across, its
    // component's 16): resized, as a size override is; a text's box is its words', a line's its path's, a turned
    // layer's its turn's, each left as it is; and an axis its constraints stretch or scale, which its parent's size
    // sets (a glyph scaled with its icon)
    if (n.type !== 'TEXT' && n.type !== 'LINE' && !e.rotation && 'resize' in n) {
      const free = (axis) => !['stretch', 'scale'].includes((e.constraints || {})[axis]);
      const w = typeof e.width === 'number' && free('horizontal') ? e.width : null, h = typeof e.height === 'number' && free('vertical') ? e.height : null;
      // (a number pins its axis even at the size the layer has: a hug left there follows its layers once they change,
      // 2026-12-01; the axes as sizingAxes names them for width and height)
      const [[, ax], [, ay]] = sizingAxes(e, false), loose = (v, axis) => v != null && axis in n && n[axis] !== 'FIXED';
      const offW = w != null && off(w, n.width), offH = h != null && off(h, n.height);
      if (offW || offH || loose(w, ax) || loose(h, ay)) {
        // (Figma pins both axes a resize sizes: the one not sized here goes back to how it was sized, and one the
        // contract says hugs or fills is said so again, as a part drawn here is)
        const was = { layoutSizingHorizontal: n.layoutSizingHorizontal, layoutSizingVertical: n.layoutSizingVertical };
        // (only where a size is off: an axis loose at the size it is given, 0 read 0 among them, is set fixed below, never
        // resized to the 0.01 a resize to 0 gives)
        if (offW || offH) n.resize(px(w ?? n.width), px(h ?? n.height));
        for (const [k, axis] of sizingAxes(e, false)) {
          if (!(axis in n)) continue;
          // (a fill only under a parent with auto layout, a hug only on an auto layout or a text, as the size pass above
          // asks: Figma refuses either elsewhere, which would stop the variant; else the axis as it was)
          const said = SIZE[e[k]], fits = (v) => (v === 'FILL' ? flowing(n.parent) : v === 'HUG' ? flowing(n) || n.type === 'TEXT' : true);
          // (an axis sized here that Figma hugs at that size, derive's hugHeld, stays fixed: it hugs once the layers
          // the drawing hides are hidden, heldInside)
          // (one sized here is set fixed too: a resize to the size the layer has may leave its hug, figma-fact:resize-pins-fixed-sizing)
          const want = (k === 'width' ? w : h) != null ? 'FIXED' : said && fits(said) ? said : was[axis];
          sizeAs(n, axis, want, e.name || n.name);
        }
      }
    }
  };
  // an icon's colour on each of its vectors, where that vector paints: its strokes where it has strokes and no fill, else
  // its fills; one with both is not told which, said (no-guess audit row 59)
  const paintsOn = (v, k) => Array.isArray(v[k]) && v[k].some((q) => q.visible !== false);
  const recolour = (n, paint) => { if (!paint) return; for (const v of 'findAll' in n ? n.findAll((x) => x.type === 'VECTOR') : n.type === 'VECTOR' ? [n] : []) { if (paintsOn(v, 'strokes') && paintsOn(v, 'fills')) missing.say('ambiguous', `${v.name} in ${n.name}: its colour (a vector with both a fill and a stroke: which one is not stated)`); else if (paintsOn(v, 'strokes')) v.strokes = [paint]; else v.fills = [paint]; } };
  const comps = [];
  for (const [vi, variant] of P.variants.entries()) {
    doing.variant = `variant ${vi + 1} of ${P.variants.length} (${variant.name})`; doing.part = ''; step('', true);
    const nodes = {};
    // the parts that are an instance's own layers, and, by the layer each is in, those of its layers the contract
    // lists: one it does not list was hidden where it was read (a snapshot skips hidden layers inside an instance)
    // (`inSlots`: a placed instance's slots the contract lists layers in, held to them once every part is drawn where it
    // lists all they hold: one derive marks `filled`, or one in an instance kept whole)
    const inner = new Set(), levels = new Map(), inSlots = new Set();
    // a layer the contract does not list is hidden only inside an instance it keeps whole (keptWhole): elsewhere it is
    // the component's own, left as it shows (a text input's field beside its overridden label); and so inside a nested
    // instance derive cut to its overrides (`cut`), though one above it is kept whole: the nearest of the two above decides
    const cutAt = (pid) => { for (let x = pid, n = 0; x && n < 50; x = (variant.anatomy[x] || {}).parent, n++) { if (variant.whole.includes(x)) return false; if (variant.cut.includes(x)) return true; } return false; };
    const wholeAt = (pid) => !variant.whole || (variant.whole.some((w) => pid === w || pid.startsWith(w + '/')) && !(Array.isArray(variant.cut) && cutAt(pid)));
    // an instance's layer as it is now: props set on an instance rebuild its descendants, never its siblings
    // (figma-fact:nested-props-rebuild-descendants), so a layer found before props are set on an instance above it is
    // gone; found again by its name and number below its parent
    const alive = (n) => { try { return !!n && n.removed !== true && (!('children' in n) || Array.isArray(n.children)); } catch { return false; } };
    // (a name holding `#` (a layer named "#Item list") takes its number inside derive's id, itemList2Layer, where no `_2`
    // ends it: its number is then its place among the listed layers of its name under its parent, all eight such lists
    // found as the first otherwise, live 2026-12-11)
    const placeAmong = new Map();
    if (P.screen) { const seen = new Map(); for (const [k, x] of Object.entries(variant.anatomy)) if (String(x.name || '').includes('#')) { const at = `${x.parent}\0${x.name}`; const i = seen.get(at) || 0; placeAmong.set(k, i); seen.set(at, i + 1); } }
    const nthOf = (id) => (placeAmong.has(id) ? placeAmong.get(id) : +((/_(\d+)$/.exec(id.split('/').pop()) || [])[1] || 1) - 1);
    // a layer inside a placed instance Figma hugs at the size the design gives it (derive's hugHeld), or a container whose
    // layers the drawing hides: [id, its size's field, the size where the hide pass gives it], hugging only once the layers this drawing hides are hidden (a hug takes a layer in its flow that still
    // shows, figma-fact:hug-follows-flow-child; with none, it keeps its size, figma-fact:empty-hug-keeps-size)
    const heldInside = [];
    // (a layer inside an instance not found there, or not found again: its parent stands in its place in nodes, for the
    // parts under it to know they are inside, but live never answers it)
    const lost = new Set();
    // the layer or null, never a stand-in: a mode, a hug, a hide or a paint meant for it would land on its parent. Each
    // caller says a null once (gone) and leaves what depended on it
    // a screen's layers of one name under one parent, as its snapshot numbers them: the walk records the layers that show
    // alone, so a hidden one (a button only a boolean shows, the library's first) would take the first's number; with
    // its props set, the drawn instance shows what the screen showed, so the count is of those that show, and of all
    // where that finds none (a layer the original showed by hand). A component's drawing counts all, as derive does there
    const sameNamed = (up, name) => {
      const all = 'children' in up ? up.children.filter((c) => c.name === name) : [];
      if (!P.screen) return all;
      const shown = all.filter((c) => c.visible);
      return shown.length ? shown : all;
    };
    // a walked contract's layer inside a placed instance is the one its walk recorded by id (snapshot 0.135.0 on: Figma's
    // `I<instance>;<layer>`, the layers after the instance's own id its main's, so `I<drawn instance>;<the same>` here),
    // in the library's own file and in any file importing from it alike: a placed instance names its layers by the library
    // file's own layer ids, a nested instance's too (figma-fact:library-ids-carry-across-files); never by its name and
    // number (no-guess audit row 60). Where its walk recorded no id, none, said why (whyUnfound)
    const hostOf = (id) => { let h = variant.anatomy[id].parent; while (h && inner.has(h)) h = variant.anatomy[h].parent; return h; };
    const byRecord = (id) => {
      if (!K.idsRecorded) return null;
      const e = variant.anatomy[id], h = hostOf(id), he = h && variant.anatomy[h], H = h && nodes[h];
      const mine = e.rec && e.rec.id, theirs = he && he.rec && he.rec.id;
      if (typeof mine !== 'string' || typeof theirs !== 'string' || !H || H.type !== 'INSTANCE') return null;
      const pre = `I${theirs.replace(/^I/, '')};`;
      if (!mine.startsWith(pre)) return null;
      const rest = mine.slice(pre.length), there = drawnIds.has(H.id) ? drawnIds.get(H.id) && throughDrawn(drawnIds.get(H.id), rest) : rest;
      if (!there) return null;
      const want = `I${String(H.id).replace(/^I/, '')};${there}`;
      return H.findOne((x) => x.id === want);
    };
    const whyUnfound = (id) => {
      const e = variant.anatomy[id], h = hostOf(id), he = h && variant.anatomy[h];
      if (!K.idsRecorded) return 'its layer id not recorded: retake at 0.135.0';
      if (e.rec === null || (he && he.rec === null)) return 'two layers of the variant answer to it or its instance with different records: which one is not stated';
      if (!(e.rec && typeof e.rec.id === 'string') || !(he && he.rec && typeof he.rec.id === 'string')) return 'no layer id recorded for it or its instance';
      const H = nodes[h];
      if (H && drawnIds.has(H.id) && !drawnIds.get(H.id)) return `its instance is placed from the drawing of ${he.component} in this file, which keeps no library layer ids: draw ${he.component} again`;
      if (H && drawnIds.has(H.id)) {
        const there = throughDrawn(drawnIds.get(H.id), e.rec.id.replace(/^I/, '').slice(he.rec.id.replace(/^I/, '').length + 1));
        if (there === false) return `two layers of the drawing of ${he.component} in this file answer to the recorded id ${e.rec.id}: which one is not stated`;
        // (its map names a layer the drawing no longer holds: one replaced, or a nested instance swapped, since it was drawn)
        if (there) return `the drawing of ${he.component} in this file no longer holds the layer its library ids name for ${e.rec.id}, changed since it was drawn: draw ${he.component} again`;
        return `the drawing of ${he.component} in this file holds no layer of the recorded id ${e.rec.id}`;
      }
      return `no layer of the recorded id ${e.rec.id} in the drawn instance`;
    };
    const live = (id) => {
      if (lost.has(id)) return null;
      if (!inner.has(id) || alive(nodes[id])) return nodes[id];
      const e = variant.anatomy[id], up = live(e.parent);
      const found = up && (byIds ? byRecord(id) : sameNamed(up, e.name)[nthOf(id)]);
      if (found) nodes[id] = found;
      return found || null;
    };
    // (said by the instance whose props rebuilt it: the nearest above it)
    const gone = (id) => {
      if (lost.has(id)) return;
      lost.add(id);
      let up = variant.anatomy[id].parent; while (up && variant.anatomy[up] && variant.anatomy[up].kind !== 'instance') up = variant.anatomy[up].parent;
      missing.say('undrawn', `${variant.anatomy[id].name || id} (not found again after props set on ${up ? variant.anatomy[up].name || up : 'an instance above it'} rebuilt it)`);
    };
    // (where each queued style's queue stood when this variant began, and the layer each node inside an instance was
    // found as, for those queued on one rebuilt since)
    const queued = new Map([toStyle, toEffect, toSpread, toFill].map((q) => [q, q.length])), foundAs = new Map();
    // parents first, by the parent chain, not the id's segments: a mapping's ids need not follow the tree
    // (multiselect input's field sits inside div, both one segment deep)
    const depth = (id, n = 0) => { const up = variant.anatomy[id] && variant.anatomy[id].parent; return up && n < 50 ? depth(up, n + 1) : n; };
    const ids = Object.keys(variant.anatomy).sort((a, b) => depth(a) - depth(b) || (variant.anatomy[a].order ?? 0) - (variant.anatomy[b].order ?? 0));
    // (a placed instance Figma would not place for a font of its words not loaded, a box in its place: its parts, which
    // are its layers, are not drawn, never drawn loose inside the box)
    const boxed = new Set();
    // (a layer derive cut as its component's own, `own`: that component draws it where it is placed, so it is drawn only
    // where the nearest instance above it is a box standing in for it; elsewhere it is no part of this variant, nor in a
    // box Figma left for a font not loaded, where the instance is the part said, and nothing of it is drawn)
    const ownElsewhere = new Set();
    for (const id of variant.ownClash || []) missing.say('ambiguous', `${id} in ${variant.name} (cut as a component's own differently where its booleans are shown: not drawn)`);
    for (const id of ids) {
      const e = variant.anatomy[id];
      if (e.own) { let h = e.parent; while (h && variant.anatomy[h] && variant.anatomy[h].kind !== 'instance') h = variant.anatomy[h].parent; if (!h || !nodes[h] || !standIns.has(nodes[h]) || boxed.has(h)) { ownElsewhere.add(id); continue; } for (const u of [typeRead(e).key && `text style ${typeRead(e).key}`, e.asset && `icon ${e.asset}`]) if (u && (K.ownUnkeyed || []).includes(u)) unkeyedSaid(u); }
      if (boxed.has(e.parent)) { boxed.add(id); let b = e.parent; while (boxed.has(variant.anatomy[b].parent)) b = variant.anatomy[b].parent; missing.say('undrawn', `${variant.anatomy[b].name || b}'s parts (inside a box: not drawn)`); nodes[id] = nodes[e.parent]; lost.add(id); inner.add(id); continue; }
      doing.part = id; step();
      // (the collections its bound names come from, for V: each part drawn whole before the next)
      held = e.collections || null;
      // a part inside another component's instance is that component's own layer, found by its name (a repeat by
      // its number), so what the contract says of it is an override
      if (id !== 'root' && nodes[e.parent] && (inner.has(e.parent) || nodes[e.parent].type === 'INSTANCE')) {
        inner.add(id);
        // (under one never found, or not found again: not looked for in the layer above that, which is another's; said)
        const up = live(e.parent);
        // (named by the layer not found: walked up while the one above it is not found either)
        if (!up) {
          let miss = e.parent; while (inner.has(miss) && variant.anatomy[miss].parent && inner.has(variant.anatomy[miss].parent) && !live(variant.anatomy[miss].parent)) miss = variant.anatomy[miss].parent;
          if (inner.has(miss)) gone(miss);
          lost.add(id); nodes[id] = nodes[e.parent]; missing.say('undrawn', `${e.name} inside ${variant.anatomy[miss].name || miss} (that layer was not found)`); continue;
        }
        const kids = 'children' in up ? up.children : [];
        // (a walked contract's by its recorded id, byRecord; any other's by its name and its number among the layers of that
        // name that show)
        let at = byIds ? byRecord(id) : sameNamed(up, e.name)[nthOf(id)];
        if (up.type === 'SLOT') inSlots.add(e.parent);
        // an instance a swap renamed after its new component ("x" for an Icon): the instance at its place, named back
        const named = (c) => Object.values(variant.anatomy).some((x) => x.parent === e.parent && x.name === c.name);
        // (never in a slot: what fills one is the caller's, never a sample renamed, as derive's placedMatch holds it)
        // (by its place among the layers that show: `order` counts the contract's listed layers, which the walk records shown
        // alone, and the drawn instance's kids hold its hidden ones too: a select menu's chevron at its ninth, eight hidden
        // dividers among them, 2026-12-09)
        const byPlace = kids.filter((c) => c.visible)[e.order ?? 0];
        // (a screen's alone: outside one, an instance at that place is not taken for the part and renamed, no-guess audit row 60)
        if (P.screen && !at && up.type !== 'SLOT' && e.kind === 'instance' && byPlace && byPlace.type === 'INSTANCE' && !named(byPlace)) { at = byPlace; at.name = e.name; }
        if (!levels.has(e.parent)) levels.set(e.parent, new Set());
        // a placed instance's slot holds what the design put in it, not its component's samples: a layer the design adds
        // there that the samples do not hold (a component, a text, a frame and what it holds) is drawn in it, as a caller
        // fills a slot; the samples it does not list go once every part is drawn (slotsHeld)
        const placeIn = !at && up.type === 'SLOT';
        // (a graphic not there is said, its colour never put on every vector of the instance instead, no-guess audit row 59)
        if (!at && !placeIn) { missing.say('undrawn', byIds ? `${e.name} inside ${up.name} (${whyUnfound(id)})` : `${e.name} inside ${up.name}`); nodes[id] = up; lost.add(id); continue; }
        levels.get(e.parent).add(id);
        // (placed in a slot the contract does not list whole, neither filled nor in a host kept whole: said. Where the
        // contract says which hosts are kept whole and the slot's instance is placed directly, the design's layer there
        // overrides a sample the drawn instance lacks; with no such word, or under a nested instance, only that it is not there)
        // (a screen's slot holds what the screen lists, its design: never a sample to say)
        if (placeIn && !P.screen && !variant.anatomy[e.parent].filled && !(Array.isArray(variant.whole) && wholeAt(e.parent))) {
          const hostOf = (k) => { for (let x = variant.anatomy[k].parent; x && variant.anatomy[x]; x = variant.anatomy[x].parent) if (variant.anatomy[x].kind === 'instance') return x; return null; };
          const host = hostOf(e.parent), direct = !!host && !hostOf(host);
          missing.say('undrawn', `${e.name} in ${up.name} (placed: ${Array.isArray(variant.whole) && direct ? 'the drawn instance has no such sample' : 'not in the drawn instance'})`);
        }
        if (at) {
          // (its nearest instance above, one drawn open: the plan's `open`, the contract's)
          let host = e.parent; while (host && variant.anatomy[host] && variant.anatomy[host].kind !== 'instance') host = variant.anatomy[host].parent;
          foundAs.set(at, id);
          nodes[id] = at;
          shownInside(at, e, P.booleans, missing);
          // (a layer of an instance's grid the design moves to another cell: placed there as one the drawing makes is)
          if (e.cell) toCells.push([at, e, id]);
          // (a screen's layer Figma rebuilt while it was being set (props on an instance inside it rebuild its layers, a
          // phone screen's nested cards, 2026-12-11): found again once and set again; still gone, said, the screen drawn on)
          if (P.screen) {
            try { await override(at, e, id); } catch (err) {
              if (gone() || (err && err.busy) || !/does not exist/.test(String(err && err.message))) throw err;
              lost.delete(id); const again = live(id);
              try { if (again && again !== at) await override(again, e, id); else throw err; } catch (err2) { if (gone() || (err2 && err2.busy)) throw err2; missing.say('refused', `${e.name || id} (rebuilt by Figma while it was set: ${String(err2 && err2.message || err2).split('\n')[0]})`); }
            }
          } else await override(at, e);
          if (host && (variant.anatomy[host] || {}).open) { unpaintOpen(at, e); unstyleOpen(at, e); }
          for (const k of e.hugHeld || []) heldInside.push([id, k]);
          if (e.modes) setModes(at, e, id);
          continue;
        }
        inner.delete(id);
      }
      let n;
      // recorded the moment it exists, so a drawing that fails partway is this tool's to clear, not a stranger
      // a screen (P.screen, screenStored) is a frame, not a component: drawn into the frame it names, in place, its id
      // kept and its insides drawn again, or a new one; the frame in place is never this drawing's to clear
      if (id === 'root' && P.screen) {
        const into = P.screen.into ? await read(`the screen's frame ${P.screen.into}`, () => figma.getNodeByIdAsync(P.screen.into)) : null;
        if (P.screen.into && !into) throw new Error(`the screen's frame ${P.screen.into} is not in this file`);
        // (a screen's frame; or an empty template main, a component the screens file holds, redrawn from what its
        // instances recorded: one with content is never rebuilt inside, its instances' overrides hang on its layers)
        if (into && into.type !== 'FRAME' && into.type !== 'COMPONENT') throw new Error(`the screen's node ${P.screen.into} is a ${into.type}, not a frame or a template's component`);
        if (into && into.type === 'COMPONENT' && into.children.length && !P.screen.rebuild) throw new Error(`refused: the template ${into.name} (${into.id}) has content: a template with instances is changed only through its props and contents, never rebuilt inside`);
        // always drawn into a new frame, every property at a new frame's own; in place, carried onto the frame of that id
        // only once the drawing has finished (screenInto, at the end), so a drawing that fails leaves that frame as it was
        // (a template the file does not hold yet, P.screen.template: drawn as a new component, the main its screens' instances take)
        // (a new one on the page the screens file held it on, P.screen.page, made where the file has none: a template
        // reads as `<page>/<name>`, as the original did)
        let onPage = page;
        if (!into && P.screen.page) { onPage = figma.root.children.find((g) => g.name === P.screen.page) || null; if (!onPage) { onPage = figma.createPage(); onPage.name = P.screen.page; } if (onPage.loadAsync) await read(`the page ${P.screen.page}`, () => onPage.loadAsync()); }
        n = unplaced(!into && P.screen.template ? figma.createComponent() : figma.createFrame()); onPage.appendChild(n); mine(n.id);
        // beside what the page holds, never on top of it
        n.x = onPage.children.filter((c) => c !== n).reduce((x, c) => Math.max(x, c.x + c.width + 100), 0); n.y = 0;
        n.name = P.screen.name;
        screenTarget = into;
      } else if (id === 'root') { n = (e.legacy && e.layout && await legacyComponent()) || unplaced(figma.createComponent()); page.appendChild(n); n.name = variant.name; mine(n.id); }
      else if (e.kind === 'text') {
        n = unplaced(figma.createText()); nodes[e.parent].appendChild(n); placed(n);
        const ty = typeRead(e), key = K.styles && K.styles[ty.key];
        const st = key && styles[key];
        const lit = literals[ty.key];
        const styled = st && fonts[JSON.stringify(fontOf(st))];
        if (styled) { toStyle.push([n, st, ty.key]); if (!newFont) n.fontName = fontOf(st); }
        else if (lit) { if (lit.fontName || newFont) typeValues(n, lit, e.name || 'a text'); }
        else if (!parsed.has(ty.key)) missing.say('unreached', ty.key || e.typography);
        // (no font it can be written in: its words and sizing not written, said)
        const written = newFont || !!styled || !!(lit && lit.fontName);
        if (!written) missing.say('unreached', `${e.name || 'a text'}'s words and sizing (no font of it loaded: not written)`);
        if (written) {
          // the prop's sample where a prop sets it, else the words code drew (a required mark's *)
          // (no words stated, neither a default nor its own: none written, said, never a word of the drawing's own)
          const words = e.text ?? (typeof e.content === 'string' && !/^\{.*\}$/.test(e.content) ? e.content : null);
          if (words != null) n.characters = String(words); else missing.say('unstated', `${e.name || 'a text'}'s words (none stated: not written)`);
          if (e.textAlign) n.textAlignHorizontal = { center: 'CENTER', end: 'RIGHT', justify: 'JUSTIFIED' }[e.textAlign] || 'LEFT';
          // how the box follows the words and where they sit; spacing and case where no style gives them
          if (e.autoResize) n.textAutoResize = e.autoResize.toUpperCase();
          // a length it is given: its box at that size, the resizing said again after (resize sets it to fixed)
          if (typeof e.width === 'number' || typeof e.height === 'number') { n.resize(typeof e.width === 'number' ? Math.max(e.width, 0.01) : n.width, typeof e.height === 'number' ? Math.max(e.height, 0.01) : n.height); if (e.autoResize) n.textAutoResize = e.autoResize.toUpperCase(); }
          if (e.verticalAlign) n.textAlignVertical = { center: 'CENTER', end: 'BOTTOM' }[e.verticalAlign] || 'TOP';
          if (e.truncate) n.textTruncation = 'ENDING';
          if (e.maxLines) n.maxLines = e.maxLines;
          const unit = (v) => (v === 'auto' ? { unit: 'AUTO' } : /%$/.test(String(v)) ? { value: parseFloat(v), unit: 'PERCENT' } : { value: +v, unit: 'PIXELS' });
          const tokened = new Set(ty.bound.map(([f]) => f));
          if (e.letterSpacing != null && !tokened.has('letterSpacing')) n.letterSpacing = unit(e.letterSpacing);
          if (e.lineHeight != null) n.lineHeight = unit(e.lineHeight);
          if (e.paragraphSpacing != null && !tokened.has('paragraphSpacing')) n.paragraphSpacing = e.paragraphSpacing;
          if (e.listSpacing != null) n.listSpacing = e.listSpacing;
          if (e.textCase) n.textCase = e.textCase.toUpperCase();
          if (e.textDecoration) n.textDecoration = e.textDecoration.toUpperCase();
          // the decoration's face over it (it reads null on a text with none), the paragraph indent, the wrap and the hanging
          // settings, each only where the contract states one (derive's textFace); a length is `3px` or `8%`
          const span = (v) => (/%$/.test(String(v)) ? { value: parseFloat(v), unit: 'PERCENT' } : { value: parseFloat(v), unit: 'PIXELS' });
          if (e.textDecorationStyle) n.textDecorationStyle = e.textDecorationStyle.toUpperCase();
          if (e.textDecorationOffset) n.textDecorationOffset = span(e.textDecorationOffset);
          if (e.textDecorationThickness) n.textDecorationThickness = span(e.textDecorationThickness);
          if (e.textDecorationColor && await solid(e.textDecorationColor)) { const { type, color, opacity } = await solid(e.textDecorationColor); n.textDecorationColor = { value: { type, color, ...(opacity !== undefined && { opacity }) } }; }
          if (e.textDecorationSkipInk === false) n.textDecorationSkipInk = false;
          if (e.paragraphIndent != null && !tokened.has('paragraphIndent')) n.paragraphIndent = e.paragraphIndent;
          if (e.textWrapStyle) n.textWrapStyle = e.textWrapStyle.toUpperCase();
          if (e.hangingPunctuation) n.hangingPunctuation = true;
          if (e.hangingList) n.hangingList = true;
          await typeBind(n, e, e.name || 'a text');
        }
        if (e.color) n.fills = await paints(e.color, null, [n, 'fills']);
        if ((e.styledTextSegments || e.colorRanges || []).length) toRanges.push([n, e, e.styledTextSegments || e.colorRanges]);
        styleFill(n, e, e.color);
        // its typography variables, bound on the layer where no style gives them (K.textVars: the field each one's scopes
        // name), over the values just set; one whose field its scopes do not tell, not found, or that Figma refuses, said;
        // none handed in (code printed without the runner's tokens), each name it binds beside its colours said
        if (ty.own) for (const name of Object.keys(e.collections || {})) {
          const t = K.textVars && K.textVars[name];
          if (!K.textVars) { if (!names.has(name)) missing.say('unreached', `${name} on ${e.name || 'a text'} (no text variables handed in: not bound)`); continue; }
          if (!t) { if (!names.has(name)) missing.say('unstated', `${name} on ${e.name || 'a text'} (its collection or scopes not in the snapshot's tokens: not bound)`); continue; }
          if (!t.field) { missing.say('unstated', `${name} (bound on ${e.name || 'a text'}: its scopes name no one text field)`); continue; }
          const v = textVars[name];
          if (!v) continue;
          try { n.setBoundVariable(t.field, v); } catch (x) { missing.say('refused', `${name} on ${e.name || 'a text'}'s ${t.field} (${x && x.message || x})`); }
        }
      } else if (e.kind === 'graphic' && container && e.asset && P.sizeAxis && !container.children.some((c) => c.name === `${P.sizeAxis}=${e.width}`)) {
        // (no variant of the icon container at its size: a stand-in, said, never the container's default at another size)
        n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say('unreached', `icon ${e.asset} (the icon container has no ${P.sizeAxis}=${e.width})`);
      } else if (e.kind === 'graphic' && container && e.asset) {
        // (a walked contract's icon at a size the settings name only: with no size axis said, the container's default
        // variant is no statement, refused below)
        const ofIcon = P.sizeAxis ? container.children.find((c) => c.name === `${P.sizeAxis}=${e.width}`) : byIds ? null : container.defaultVariant;
        if (!ofIcon) { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say('unstated', `icon ${e.asset} (no size axis in the settings to choose the icon container's variant by: tokens.sizeAxis)`); }
        else n = unplaced(ofIcon.createInstance());
        if (n.type !== 'INSTANCE') { /* a stand-in, said above */ }
        else if (e.asset && K.icons && K.icons[e.asset]) {
          const swapKey = Object.keys(n.componentProperties).find((k) => n.componentProperties[k].type === 'INSTANCE_SWAP');
          if (swapKey && icons[e.asset]) { try { n.setProperties({ [swapKey]: icons[e.asset].id }); } catch (err) { missing.say('refused', `icon ${e.asset} (the swap was refused: ${String(err && err.message || err).split('\n')[0]})`); } }
        } else if (e.asset) missing.say('unreached', `icon ${e.asset}`);
        if (e.background && n.type === 'INSTANCE') recolour(n, await solid(e.background));
      } else if (e.kind === 'instance' && e.component && byIds && !e.key) {
        // a walked contract's component with no published key (a local one): its main by the id its walk recorded
        // (instanceOfId, the set's where the main is a variant), in the library's own file; never one found by its name
        // or a page of its name (no-guess audit row 54); elsewhere, or none recorded, a stand-in, said
        const mid = e.rec && typeof e.rec.instanceOfId === 'string' ? e.rec.instanceOfId : null;
        const m = K.ownFile && mid ? await read(`the main ${mid}`, () => figma.getNodeByIdAsync(mid)) : null;
        const picked = m && m.type === 'COMPONENT_SET' ? exactVariants(m.children.map((c) => c.name), e) : null;
        const main = m && m.type === 'COMPONENT' ? m : picked && picked.length === 1 ? m.children.find((c) => c.name === picked[0]) : null;
        if (main) { n = unplaced(await born(main, e, nodes.root)); await withProps(n, e); }
        else { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say((!K.idsRecorded || !mid ? 'unstated' : picked && picked.length ? 'ambiguous' : 'unreached'), `${e.component} (${!K.idsRecorded ? 'not recorded by id: retake at 0.135.0' : !mid ? 'no main id recorded and no key' : !K.ownFile ? 'a local component, reached by its id in the library\'s own file alone' : !m ? `its main ${mid} not in this file` : picked ? `${picked.length ? `${picked.length} variants` : 'no variant'} of the values its props state` : `its main ${mid} is no component`})`); }
      } else if (e.kind === 'instance' && e.component) {
        // another component of the library: its instance, at the size nearest the code's (the settings' size axis,
        // valued in pixels), a photo where the code shows an image (the settings' imageVariant for it); not in the library, a plain frame
        // the library's, else one drawn in this file (a component the library hides from publishing, `_`, imports
        // nowhere; drawn from its own code on its own page here, it is placed rather than a frame standing in)
        // (a walked contract's never by a page or component of its name: by its key, or above by its main's id)
        const local = !byIds && !setOf(e) && (hiddenFromPublishing(e.component) || !Object.keys(variantsOf(e)).length) ? await localOf(e.component) : null;
        const set = setOf(e) || (local && local.type === 'COMPONENT_SET' ? local : null);
        if (local && local.type === 'COMPONENT') { n = unplaced(await born(local, e, nodes.root)); await withProps(n, e); }
        else if (set) {
          // (a walked contract's: the one variant its props state every value of, else none, said; never the default)
          const picked = byIds ? exactVariants(set.children.map((c) => c.name), e) : null;
          const pick = picked ? null : chosenIn(set, e);
          const chosen = picked ? (picked.length === 1 ? set.children.find((c) => c.name === picked[0]) : null) : pick.main;
          if (chosen) { n = unplaced(chosen.createInstance()); await withProps(n, e); }
          else { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say((pick || picked.length ? 'ambiguous' : 'unreached'), pick ? unchosen(e, pick.said) : `${e.component} (${picked.length ? `${picked.length} variants` : 'no variant'} of the values its props state)`); }
          if (chosen && typeof e.width === 'number' && Math.round(n.width) !== Math.round(e.width)) missing.say('undrawn', `${e.component} at ${e.width}px (the library's is ${Math.round(n.width)})`);
        } else if (Object.keys(variantsOf(e)).length) {
          // a component the snapshot met by its variants: the one its props state (chosenMain)
          const vs = variantsOf(e);
          // (a walked contract's: the one its props state every value of, never the nearest size or the first, no-guess audit row 57)
          // (its set imported by the key its walk recorded, e.key, the set's where the main is a variant: every variant of it
          // is there to choose from by name, not only those the store's instances met)
          // (what is said from here on, the key's refusal among it, taken back where a drawing in this file is placed instead)
          const before = new Set(missing);
          const whole = byIds && e.key ? await importMain(`${e.component}`, e.key, e.component) : null;
          const unreached = byIds && !!e.key && !whole;
          const exact = byIds && !unreached ? exactVariants(whole.type === 'COMPONENT_SET' ? whole.children.map((c) => c.name) : [whole.name], e) : null;
          const pick = byIds ? null : await chosenMain(vs, e);
          const name = exact && exact.length === 1 ? exact[0] : null;
          // the key is the component set's when the main is a variant, the component's when it stands alone
          const got = name === null ? null : whole || await importMain(`${e.component} ${name}`, vs[name], e.component);
          const main = pick ? pick.main || null : got && got.type === 'COMPONENT_SET' ? got.children.find((c) => c.name === name) : got;
          if (main) n = unplaced(await born(main, e, nodes.root));
          // its own props as the contract sets them (a feedback message's Danger, a label's words), by Figma's names
          if (main) { await withProps(n, e); if (pick && typeof e.width === 'number' && Math.round(n.width) !== Math.round(e.width)) missing.say('undrawn', `${e.component} at ${e.width}px (the library's is ${Math.round(n.width)})`); }
          else if (pick && pick.said) { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say('ambiguous', unchosen(e, pick.said)); }
          else if (byIds && name === null && !unreached) { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say((exact.length ? 'ambiguous' : 'unreached'), `${e.component} (${exact.length ? `${exact.length} variants` : 'no variant'} of the values its props state)`); }
          // (a walked contract's: the drawing stamped with its key, at the variant its props state every value of; never one
          // of its name, nor that drawing's default)
          else if (byIds && e.key && unreached && await stampedOf(e)) {
            const l = await stampedOf(e), ex = l.type === 'COMPONENT_SET' ? exactVariants(l.children.map((c) => c.name), e) : null;
            const m = l.type === 'COMPONENT' ? l : ex.length === 1 ? l.children.find((c) => c.name === ex[0]) : null;
            if (m) { for (const x of [...missing]) if (!before.has(x)) missing.delete(x); n = unplaced(await born(m, e, nodes.root)); drawnIds.set(n.id, idsOf(m)); await withProps(n, e); }
            else { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say((ex.length ? 'ambiguous' : 'unreached'), `${e.component} (${ex.length ? `${ex.length} variants` : 'no variant'} of the values its props state, in the drawing stamped with its key)`); }
          }
          else if (!byIds && await localOf(e.component)) { for (const m of [...missing]) if (!before.has(m)) missing.delete(m); const l = await localOf(e.component), c = l.type === 'COMPONENT_SET' ? chosenIn(l, e) : { main: l }; if (c.main) { n = unplaced(await born(c.main, e, nodes.root)); await withProps(n, e); } else { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say('ambiguous', unchosen(e, c.said)); } }
          else { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say('unreached', `${e.component} (its key would not import)`); }
        } else { n = unplaced(figma.createFrame()); n.fills = []; standIn(n, e); missing.say('unreached', `${e.component} (not found in the library)`); }
      // a slot: Figma's own, its property made with it and named after it; the variants' slots of one name are one property
      // a slot with no property of this component's (one inside an instance drawn as a stand-in) is a frame
      } else if (e.kind === 'slot' && (P.slots || []).some((sl) => bareProp(sl.figma) === e.name)) { n = nodes.root.createSlot(); n.fills = []; }
      // a vector with its own outline (derive's paths, snapshot 0.86.0 on) is drawn with it, never its box: a dot stays round
      else if (e.kind === 'graphic' && e.paths && !ids.some((x) => variant.anatomy[x].parent === id)) { n = unplaced(figma.createVector()); n.strokes = []; n.vectorPaths = e.paths; if (e.vertexRadii) await roundVertices(n, e, missing); }
      // a shape no icon names: a line (no width or no height, a divider) is Figma's vector, an ellipse its ellipse
      // (a vector is made with a black stroke of its own: taken off, so only the contract's border strokes it; a line a
      // stretch sizes is given its length once placed)
      // a line the library drew as Figma's line (derive's shape) is one, its length its width, no height; a rectangle
      // stays one whatever its size (a hairline frame edge), before a box of no width or height is taken for a line
      else if (e.kind === 'graphic' && e.shape === 'line' && !ids.some((x) => variant.anatomy[x].parent === id)) { n = unplaced(figma.createLine()); n.strokes = []; if (px(e.width) || e.width === 'fill') n.resize(px(e.width) || 1, 0); else missing.say('unstated', `${e.name || id}'s length (a line with none stated: left at Figma's own)`); }
      else if (e.kind === 'graphic' && e.shape === 'rectangle') n = unplaced(figma.createRectangle());
      else if (e.kind === 'graphic' && (e.width === 0 || e.height === 0)) { // (one whose length its layout fills is drawn a pixel long and stretched to it once placed: its length the fill's)
        const along = e.width === 0 ? e.height : e.width, len = px(along) || (along === 'fill' ? 1 : null); n = unplaced(figma.createVector()); n.strokes = []; if (len) n.vectorPaths = [{ windingRule: 'NONE', data: e.width === 0 ? `M 0 0 L 0 ${len}` : `M 0 0 L ${len} 0` }]; else missing.say('unstated', `${e.name || id}'s path (a line with no length stated: not drawn)`); }
      else if (e.kind === 'graphic' && e.shape === 'ellipse') { n = unplaced(figma.createEllipse()); if (e.arc) n.arcData = { startingAngle: (e.arc.start * Math.PI) / 180, endingAngle: (e.arc.end * Math.PI) / 180, innerRadius: e.arc.inner || 0 }; }
      // any other graphic that holds no part (a glyph's path, a line a rotation stands up) is a vector too, never a frame,
      // which reads back as a container: its box as its path, or a line where it has a length one way only. A Figma
      // contract's only, with no icon or corners: a code reading's mark or an icon with no container stays a box
      else if (e.kind === 'graphic' && !P.fromCode && !e.asset && e.radius == null && !e.full && !ids.some((x) => variant.anatomy[x].parent === id)) {
        const w = px(e.width), h = px(e.height);
        n = unplaced(figma.createVector()); n.strokes = [];
        if (w || h) n.vectorPaths = [{ windingRule: w && h ? 'NONZERO' : 'NONE', data: w && h ? `M 0 0 L ${w} 0 L ${w} ${h} L 0 ${h} Z` : h ? `M 0 0 L 0 ${h}` : `M 0 0 L ${w} 0` }];
        else missing.say('unstated', `${e.name || id}'s path (no size stated: not drawn)`);
      }
      else { n = (e.legacy && e.layout && await legacyFrame()) || unplaced(figma.createFrame()); n.fills = []; }
      if (n.type === 'INSTANCE') await fontsOf(n);
      if (id !== 'root') n.name = e.name;
      // shown per mode by a boolean variable (contract `visible`): bound to it, as the library's layer is
      if (e.visible) await num(n, 'visible', e.visible);
      if (e.opacity != null) await num(n, 'opacity', e.opacity);
      blendLook(n, e);
      await factsOn(n, e); styleStroke(n, e);
      // an icon placed as an instance (a button's Icon/house) takes its colour on its paths, as one drawn as a graphic
      // does: the instance itself has no fill, and the code's colour went nowhere
      // read from code only (a Figma contract's instance background is its own fill override); a token, not a gradient;
      // only one with no fill of its own: another component's box fill (an avatar's circle) is its background, not its paths'
      // else its own fill; and its stroke, corners, shadow and clipping, where the design or the page overrides its
      // component's (derive keeps on an instance only what differs from its component: ownStyling)
      if (e.kind === 'instance' && n.type === 'INSTANCE') {
        const onPaths = P.fromCode && typeof e.background === 'string' && e.background !== P.cleared && !(Array.isArray(n.fills) && n.fills.some((f) => f.visible !== false && (f.opacity ?? 1) > 0)) && n.findAll((x) => x.type === 'VECTOR').length;
        if (onPaths) recolour(n, await solid(e.background));
        else { const kept = await styledAs(n, e); if (!kept) await paintIf(n, 'fills', e.background); styleFill(n, e, e.background, kept); }
        await lookOver(n, e);
      }
      if (e.rotation) n.rotation = e.rotation;
      // a placed instance's own bounds (a dialog's modal at most 556 wide): a frame drawn here takes them with its layout
      if (n.type === 'INSTANCE') for (const f of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) if (e[f] != null) await num(n, f, e[f]);
      // (a screen's template instance states its own bounds: one its template took from another screen, which this one
      // has not, is cleared on it, so a screen of no maximum height is not held to the first screen's)
      else if (P.screen && hiddenFromPublishing(String(e.component || '')) && n[f] != null) { try { if (n.boundVariables && n.boundVariables[f]) n.setBoundVariable(f, null); n[f] = null; } catch (err) { missing.say('refused', `${e.component}'s ${f} (${String(err && err.message || err).split('\n')[0]})`); } }
      await layoutOver(n, e);
      // (a line too: its stroke is all it shows)
      // a box no auto layout lays out that holds parts with no point (derive's absolute): their places are not stated, so
      // they are not placed, said; never laid out side by side and centred "as inline content does" (no-guess audit row 30)
      if (!e.layout && ['FRAME', 'COMPONENT', 'SLOT', 'RECTANGLE'].includes(n.type) && ids.some((x) => variant.anatomy[x].parent === id && !variant.anatomy[x].absolute)) missing.say('unstated', `${e.name || id}'s parts' places (a box with no auto layout whose parts carry no point: not placed)`);
      const filled = ['FRAME', 'COMPONENT', 'SLOT', 'VECTOR', 'ELLIPSE', 'RECTANGLE', 'LINE'].includes(n.type);
      if (filled) {
        if (e.layout) {
          n.layoutMode = e.layout.direction === 'grid' ? 'GRID' : e.layout.direction === 'column' ? 'VERTICAL' : 'HORIZONTAL';
          n.primaryAxisSizingMode = 'AUTO'; n.counterAxisSizingMode = 'AUTO';
          // (an alignment the contract does not state is not written, said: the walk records one on every auto layout
          // (code.js autoLayout, `align`), never leaving MIN out as a default, and the plugin typings give none)
          if (ALIGN[e.layout.align]) n.primaryAxisAlignItems = ALIGN[e.layout.align];
          if (ALIGN[e.layout.crossAlign]) n.counterAxisAlignItems = ALIGN[e.layout.crossAlign];
          if (!ALIGN[e.layout.align] || !ALIGN[e.layout.crossAlign]) missing.say('unstated', `${e.name || id}'s alignment (not stated: left at Figma's own)`);
          if (e.layout.direction === 'grid') await gridTracks(n, e, id);
          if (e.layout.gap != null) await num(n, 'itemSpacing', e.layout.gap);
          if (e.layout.firstOnTop) n.itemReverseZIndex = true;
          if (e.layout.wrap) { n.layoutWrap = 'WRAP'; if (e.layout.crossGap != null) await num(n, 'counterAxisSpacing', e.layout.crossGap); }
          tracksShare(n, e);
          const pad = e.layout.padding || {};
          for (const [side, f] of SIDES) if (pad[side] != null) await num(n, f, pad[side]);
          // a box with nothing inside: its measured size, not Figma's 100 for an empty auto layout
          if (px(e.width) && !ids.some((x) => variant.anatomy[x].parent === id)) { n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'FIXED'; n.resize(px(e.width), px(e.height) || n.height); if (!px(e.height)) missing.say('unstated', `${e.name || id}'s height (an empty box with none stated: left at Figma's own)`); }
          // a size kept only while empty (derive's whileEmpty) is no minimum: the empty frame is drawn at it and keeps
          // hugging, as the source's empty slot does (a filled one hugs what it holds)
          const onlyEmpty = new Set(e.whileEmpty || []);
          for (const f of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) if (e[f] != null && !onlyEmpty.has(f)) await num(n, f, e[f]);
          // (an empty one that hugs with no size kept is at its padding, as the source's is: derive keeps every other; one
          // with no padding either keeps Figma's size, so a frame drawn by hand or in the editor is still there to drop into)
          if ((onlyEmpty.size || e.width === 'hug' || e.height === 'hug') && !ids.some((x) => variant.anatomy[x].parent === id)) {
            const modes = [n.primaryAxisSizingMode, n.counterAxisSizingMode];
            const side = (f, v, room) => (onlyEmpty.has(f) ? px(e[f]) : v === 'hug' && room > 0 ? room : null);
            n.resize(side('minWidth', e.width, n.paddingLeft + n.paddingRight) ?? n.width, side('minHeight', e.height, n.paddingTop + n.paddingBottom) ?? n.height);
            [n.primaryAxisSizingMode, n.counterAxisSizingMode] = modes;
          }
        // a line's length is its path's, and it has no width to give
        // (a box that fills one way still takes its length the other: the fill is set with the parent's layout)
        } else if ((px(e.width) || px(e.height)) && n.type !== 'VECTOR' && n.type !== 'LINE') { n.resize(px(e.width) || n.width, px(e.height) || n.height); for (const k of ['width', 'height']) if (e[k] == null) missing.say('unstated', `${e.name || id}'s ${k} (none stated: left at Figma's own)`); }
        // a vector drawn with its own paths at a size that is not theirs (a variant's larger dot): sized to it, which
        // scales its paths
        else if (n.type === 'VECTOR' && e.paths && px(e.width) > 0 && px(e.height) > 0 && (apart(px(e.width), n.width) || apart(px(e.height), n.height))) n.resize(px(e.width), px(e.height));
        await padNone(n, e);
        // (a line has no fill to show: Figma offers it none)
        if (n.type !== 'LINE') {
          n.fills = e.background && e.background !== P.cleared ? await paints(e.background, { place: { variant: cellOf(variant.name), ...contractPath(variant.anatomy, id) } }, [n, 'fills']) : [];
          styleFill(n, e, e.background);
        }
        // one radius, or one per corner in Figma's order: top left, top right, bottom right, bottom left
        // an ellipse has no corners: a radius a variant kept from a rectangle is not drawn
        // (a line has no corners, smoothing or clip of its own)
        if (e.radius != null && n.type !== 'LINE' && 'topLeftRadius' in n) for (const [i, f] of ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'].entries()) await num(n, f, Array.isArray(e.radius) ? e.radius[i] : e.radius);
        // a vector has no box corners (no topLeftRadius): one radius is its own, which Figma gives every vertex of its network;
        // corners rounded vertex by vertex (vertexRadii) are written on the network, not here
        else if (e.radius != null && e.radius !== 'mixed' && !Array.isArray(e.radius) && !e.vertexRadii && n.type === 'VECTOR') await num(n, 'cornerRadius', e.radius);
        if (e.border && typeof e.border === 'object') {
          n.strokes = e.border.color ? await paints(e.border.color, null, [n, 'strokes']) : [];
          // where the contract says (a divider's on its centre), else inside; taking room in the layout only where it says
          n.strokeAlign = (e.border.align || 'inside').toUpperCase();
          if ('layoutMode' in n && n.layoutMode !== 'NONE') n.strokesIncludedInLayout = !!e.border.inLayout;
          if (e.border.cap && 'strokeCap' in n) n.strokeCap = e.border.cap.toUpperCase();
          joinOn(n, e);
          // (a side whose weight the contract does not state is not written, said: no-guess audit row 91)
          const side = (i) => (Array.isArray(e.border.width) ? e.border.width[i] : e.border.width ?? (e.border.sides || {})[['top', 'end', 'bottom', 'start'][i]] ?? null);
          if ([0, 1, 2, 3].some((i) => side(i) == null)) missing.say('unstated', `${e.name || id}'s stroke weight (not stated on every side: those not written)`);
          // (a dash code reads only as dashed, CSS stating no length: drawn as Chrome draws a dashed border of that width, dashedFor)
          if (e.border.dash && !Array.isArray(e.border.dash) && [0, 1, 2, 3].every((i) => side(i) == null)) missing.say('unstated', `${e.name || id}'s dash (dashed, with no weight stated to draw it at: not written)`);
          else if (e.border.dash) n.dashPattern = Array.isArray(e.border.dash) ? e.border.dash : dashedFor(Math.max(...[0, 1, 2, 3].map(side).filter((w) => w != null)));
          // a vector has one weight, a box one a side (a line read with one side, a bottom border, takes that side's)
          // (its overall weight set first: a box whose overall weight is 0 draws an outside stroke on one side and leaves it
          // out of what renders, a list item's bottom line gone)
          if ('strokeTopWeight' in n) { if ([0, 1, 2, 3].every((i) => side(i) != null)) n.strokeWeight = 1; for (const [i, f] of ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].entries()) if (side(i) != null) await num(n, f, side(i)); } else { const one = [0, 1, 2, 3].map(side).find((w) => w !== 0 && w != null); if ((one ?? side(0)) != null) await num(n, 'strokeWeight', one ?? side(0)); }
        }
        // Figma's frames clip by default; the contract says which do
        if (n.type !== 'LINE' && 'clipsContent' in n) n.clipsContent = e.overflow === 'hidden';
      }
      if (filled || n.type === 'TEXT') {
        // its shadow: the library's effect style, bound at the end with the text styles; an unmatched one, said
        await shadowOver(n, e);
        if (n.type === 'TEXT' && e.overflow === 'hidden' && !e.truncate) holds(n, e, 'clipsContent', 'clipping');
      }
      if (id !== 'root' && n.parent !== nodes[e.parent]) {
        step('appendChild');
        // a placed instance Figma refuses for a font of its words not loaded ("unloaded font"): a box of its size in its
        // place, said, its parts not drawn
        try { nodes[e.parent].appendChild(n); placed(n); } catch (err) {
          if (n.type !== 'INSTANCE' || !/unloaded font/i.test(String(err && err.message || err))) throw err;
          const was = n;
          was.remove(); n = unplaced(figma.createFrame()); n.fills = []; n.name = e.name; standIn(n, e);
          nodes[e.parent].appendChild(n); placed(n); boxed.add(id);
          missing.say('unreached', `${e.component} (a font of its words did not load: drawn as a box)`);
          // (what the instance itself was given, given the box: shown per mode, its opacity, blend, turn, layout and fill;
          // a style queued for it, queued for the box)
          if (e.visible) await num(n, 'visible', e.visible);
          if (e.opacity != null) await num(n, 'opacity', e.opacity);
          blendLook(n, e);
          if (e.rotation) n.rotation = e.rotation;
          await layoutOver(n, e);
          if (!P.fromCode) { await paintIf(n, 'fills', e.background); styleFill(n, e, e.background); }
          for (const q of [toStyle, toEffect, toSpread, toFill]) for (const x of q) if (x[0] === was) x[0] = n;
        }
      }
      // its bounds where it has no auto layout of its own but sits in one (an image tile at least 128 wide in a wrapping
      // row): Figma takes a minimum or maximum on an auto layout and on its direct children only (plugin-api.d.ts,
      // DimensionAndPositionMixin.minWidth: "Applicable only to auto-layout frames and their direct children"), so set once it is placed
      // (and kept once it is placed absolutely after, figma-fact:min-kept-when-absolute); an auto layout and an instance set
      // theirs above. One with neither, below; one that holds layers already, or is no frame, cannot hold one, and says so
      const bounds = ['minWidth', 'maxWidth', 'minHeight', 'maxHeight'].filter((f) => e[f] != null);
      if (bounds.length && !e.layout && n.type !== 'INSTANCE' && 'minWidth' in n) {
        const up = id === 'root' ? null : nodes[e.parent];
        const flowing = (x) => !!x && 'layoutMode' in x && x.layoutMode !== 'NONE';
        if (flowing(up) || flowing(n)) { for (const f of bounds) await num(n, f, e[f]); }
        // a frame with neither (a block's root): set while auto layout is on, which Figma keeps once it is off again
        // (figma-fact:min-needs-auto-layout, figma-fact:min-kept-after-layout-off); only while it holds nothing yet, as
        // an auto layout turned on moves the layers it holds, and at the size it had
        else if ('layoutMode' in n && !(n.children || []).length) {
          const w = n.width, h = n.height;
          n.layoutMode = 'VERTICAL';
          for (const f of bounds) await num(n, f, e[f]);
          n.layoutMode = 'NONE';
          if (apart(n.width, w) || apart(n.height, h)) n.resize(w, h);
        }
        else missing.say('no-figma-form', `${e.name || id}'s ${bounds.join(', ')} (no auto layout holds it or is its own, nor can be turned on for it: Figma sets none there)`);
      }
      // a size said as intent, set once the part has its parent: fill the parent's flow, hug what it holds, a fixed
      // number, or a token's value, bound
      const flows = (x) => x && 'layoutMode' in x && x.layoutMode !== 'NONE';
      // an instance the library scaled with Figma's Scale tool (every length and font at one ratio of its main's): its texts
      // read at one ratio of its main's (a resize never changes a font) say a scale the walk does not record
      // (a walk from 0.135.0 records it, InstanceNode.scaleFactor where it is not 1: drawn with the Scale tool's own call,
      // rescale ("the equivalent of using the Scale Tool", plugin-api.d.ts LayoutMixin.rescale), from the scale the drawn
      // instance has; one it leaves out is 1, the walk's omission)
      const sf = byIds && K.idsRecorded && e.rec && typeof e.rec.scaleFactor === 'number' ? e.rec.scaleFactor : null;
      if (sf !== null && n.type === 'INSTANCE' && 'rescale' in n) { const was = typeof n.scaleFactor === 'number' && n.scaleFactor > 0 ? n.scaleFactor : 1; if (Math.abs(was - sf) > 1e-9) { try { n.rescale(sf / was); } catch (x) { missing.say('refused', `${e.name || id}'s scale ${sf} (${String((x && x.message) || x).split('\n')[0]})`); } } }
      else if (byIds && K.idsRecorded && e.rec && typeof e.rec === 'object') { /* recorded, with no scale: 1, the walk's omission */ }
      else if (byIds && K.idsRecorded && n.type === 'INSTANCE') missing.say('unstated', `${e.name || id}'s scale (no record of its layer for this variant: its scale is not stated)`);
      else if (n.type === 'INSTANCE' && 'rescale' in n && typeof e.width === 'number' && typeof e.height === 'number' && n.width > 0 && n.height > 0) {
        const fonts = ids.filter((x) => { for (let u = variant.anatomy[x].parent; u; u = (variant.anatomy[u] || {}).parent) if (u === id) return true; return false; }).filter((x) => variant.anatomy[x].kind === 'text' && typeof (typeRead(variant.anatomy[x], P.weights).values || {}).size === 'number')
          .map((x) => { const t = n.findAll((c) => c.type === 'TEXT' && c.name === variant.anatomy[x].name); return t.length === 1 && typeof t[0].fontSize === 'number' && t[0].fontSize > 0 ? typeRead(variant.anatomy[x], P.weights).values.size / t[0].fontSize : null; })
          .filter((s) => s != null);
        const r = fonts.length ? [e.width / n.width, e.height / n.height].find((q) => Math.abs(q - 1) > 0.005 && q > 0.01 && q < 100 && fonts.every((s) => Math.abs(s - q) <= 0.02 * q)) : null;
        // (said, never rescaled by a ratio read off its texts: the walk records no instance's scale (InstanceNode.scaleFactor,
        // plugin-api.d.ts: "if the instance is resized via the scale tool ... the scale factor is stored in this property"),
        // no-guess audit row 61)
        if (r) missing.say('unstated', `${e.name || id}'s scale (its texts read at ${+r.toFixed(3)} of its main's, a scale not recorded: the walk's scaleFactor${byIds ? '; retake at 0.135.0' : ''}; resized instead)`);
      }
      for (const [k, axis] of sizingAxes(e, P.turned.includes(id))) {
        const sz = e[k];
        if (sz === 'fill') { if (id !== 'root' && flows(nodes[e.parent]) && !e.absolute && e.position !== 'absolute') sizeAs(n, axis, SIZE.fill, e.name || id); else if (n.type === 'LINE' || n.type === 'VECTOR') missing.say('no-figma-form', `${e.name || id}'s ${k} (it fills where no auto layout gives it room: left at its placeholder)`); }
        else if (sz === 'hug') { if (flows(n) || n.type === 'TEXT') sizeAs(n, axis, SIZE.hug, e.name || id); }
        // a number in an auto layout, which would hug what it holds: fixed at that size
        // (one Figma hugs at that size, holding only layers placed out of its flow (derive's hugHeld), a token's value
        // too, unbound: fixed until its layers are placed, then hugging, toHold)
        else if ((e.hugHeld || []).includes(k) && flows(n) && (typeof sz === 'number' || typeof (K.values || {})[sz] === 'number')) {
          const at = typeof sz === 'number' ? px(sz) : K.values[sz];
          sizeAs(n, axis, 'FIXED', e.name || id); n.resize(k === 'width' ? at : n.width, k === 'height' ? at : n.height); toHold.push([n, k, at, axis]);
        }
        else if (typeof sz === 'number' && flows(n)) { sizeAs(n, axis, 'FIXED', e.name || id); n.resize(k === 'width' ? px(sz) : n.width, k === 'height' ? px(sz) : n.height); }
        // an instance at another size than its component's (a 16 icon drawn at 12): resized, its layers following
        else if (typeof sz === 'number' && n.type === 'INSTANCE' && off(sz, n[k])) resizeKeeping(n, k, px(sz));
        else if (typeof sz === 'string') { const v = await V(sz); const raw = (K.values || {})[sz]; if (v) { try { n.setBoundVariable(k, v); } catch (err) { missing.say('refused', refusedBinding(n, k, sz, v, err)); } } else if (typeof raw === 'number') { n.resize(k === 'width' ? raw : n.width, k === 'height' ? raw : n.height); if (n.type === 'TEXT' && e.autoResize) n.textAutoResize = e.autoResize.toUpperCase(); } }
      }
      // placed at a point in its parent (a thumb over its track): absolute in Figma's auto layout, kept at its order
      // among its siblings, which is what it paints over (a spinner under the content it sits behind)
      if (id !== 'root' && e.absolute && nodes[e.parent].layoutMode && nodes[e.parent].layoutMode !== 'NONE') { n.layoutPositioning = 'ABSOLUTE'; n.x = e.absolute.x; n.y = e.absolute.y; }
      // in a box no layout places, at its point
      else if (id !== 'root' && e.absolute) {
        // placed absolutely in a box no layout places (position 'absolute' is the design's: Figma refuses ABSOLUTE there, and keeps it,
        // at the same point, once its parent's auto layout is turned off: set under a layout, then the parent's back to none, its size
        // and its other layers' places as they were)
        const up = nodes[e.parent];
        // (only where the contract gives the parent no layout, a frame or component the drawing makes, never an instance or a
        // layer inside one: a parent whose layout is set later in the drawing reads none here though the design lays it out,
        // and an instance takes its layout from its main, 2026-12-10)
        const pe = variant.anatomy[e.parent] || {}, own = up && (up.type === 'FRAME' || up.type === 'COMPONENT') && pe.kind !== 'instance' && !pe.layout && !(() => { for (let a = up.parent; a; a = a.parent) if (a.type === 'INSTANCE') return true; return false; })();
        if (e.position === 'absolute' && own && 'layoutMode' in up && up.layoutMode === 'NONE' && 'layoutPositioning' in n) {
          const was = (up.children || []).filter((c) => c !== n).map((c) => [c, c.x, c.y, c.width, c.height]), w = up.width, h = up.height;
          try { up.layoutMode = 'HORIZONTAL'; n.layoutPositioning = 'ABSOLUTE'; } catch { missing.say('refused', `${e.name || id} (placed absolutely: Figma refused it in its parent)`); } finally { up.layoutMode = 'NONE'; }
          if (apart(up.width, w) || apart(up.height, h)) up.resize(w, h);
          for (const [c, x, y, cw, ch] of was) { if (apart(c.width, cw) || apart(c.height, ch)) c.resize(cw, ch); if (apart(c.x, x) || apart(c.y, y)) { c.x = x; c.y = y; } }
        }
        n.x = e.absolute.x; n.y = e.absolute.y;
      }
      // a mirror about the layer's own point, as Figma's matrix keeps it (its x stays where the snapshot read it)
      // (the contract's x and y are the box's near edge, as CSS's; Figma's matrix takes the far one as its origin)
      // (mirrored and turned: the matrix of a flip in the layer's own frame, then the turn, as the snapshot reads it back (its
      // rotation is the matrix's atan2(b, -a)); the origin is where the layer stands now, set at its point once placed, placeOf)
      if (e.flip === 'x' && e.rotation && 'relativeTransform' in n) { const t = e.rotation * Math.PI / 180; try { n.relativeTransform = [[-Math.cos(t), Math.sin(t), n.x], [Math.sin(t), Math.cos(t), n.y]]; } catch { missing.say('refused', `${e.name || id} (its mirror)`); } }
      if (e.flip && !e.rotation && 'relativeTransform' in n) { try { n.relativeTransform = e.flip === 'x' ? [[-1, 0, n.x + n.width], [0, 1, n.y]] : [[1, 0, n.x], [0, -1, n.y + n.height]]; } catch { missing.say('refused', `${e.name || id} (its mirror)`); } }
      if (e.modes) setModes(n, e, id);
      if (id !== 'root' && (e.absolute || e.constraints)) toPlace.push([n, e]);
      if (id !== 'root' && e.cell) toCells.push([n, e, id]);
      if (e.bound && n.type === 'INSTANCE') toBound.push([n, e]);
      nodes[id] = n;
    }
    if (ownElsewhere.size) { for (let i = ids.length; i--;) if (ownElsewhere.has(ids[i])) ids.splice(i, 1); for (const id of ownElsewhere) delete variant.anatomy[id]; }
    // a layer the library drew as a group (`group`): drawn as a frame to hold its layers, then made a group of them where
    // the frame stood (figma-fact:group-in-component), deepest first, its look given it and the frame gone. Its box is its
    // layers'; their points, which the contract states in the group's box (derive's inGroup, as code draws it), are
    // restated in the frame that holds the group, as Figma states a group's layers', by the group's own point (none
    // recorded, placed by an auto layout: none added, the layout placing the group's box), and set once the set is built
    // (toPlace), so it is never placed itself (one placed absolutely in an auto layout stays so); a far edge, measured
    // from the group's box, is dropped, a stretched layer keeping the size it gives. One holding nothing, turned or
    // mirrored, or with what only a frame holds (its own layout, fill, stroke, corners, clip or bounds: a group derive
    // marked in another variant, or a library's own), stays a frame, said, its layers' points already in it: Figma makes no empty group
    // (a constraint other than min on either axis, an axis left out being min, as placing reads it)
    const pinned = (c) => !!c && ((c.horizontal || 'min') !== 'min' || (c.vertical || 'min') !== 'min');
    const FRAME_ONLY = ['layout', 'background', 'border', 'radius', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'];
    for (const id of [...ids].reverse()) {
      const e = variant.anatomy[id], f = nodes[id];
      if (!e.group || id === 'root' || !f || f.type !== 'FRAME' || inner.has(id) || lost.has(id)) continue;
      const own = [...FRAME_ONLY.filter((k) => e[k] != null && e[k] !== P.cleared), ...(e.overflow === 'hidden' ? ['clip'] : [])];
      const why = !f.children.length ? 'holding nothing' : e.rotation || e.flip ? 'turned or mirrored' : own.length ? `with a frame's own ${own.join(', ')}` : null;
      if (why) {
        // (a turned or mirrored frame turns its layers again, which restating their points does not undo; how Figma turns
        // a group's layers is not probed, so said, never claimed kept)
        missing.say('no-figma-form', `${e.name || id} (a group ${why}: drawn as a frame${e.rotation || e.flip ? "; its layers' turn not carried: the frame turns them again" : ''})`);
        // (its layers' constraints were Figma's, for the frame that holds the group)
        if (toPlace.some(([k, ke]) => ke.absolute && frameOf(k) === f && pinned(ke.constraints))) missing.say('no-figma-form', `${e.name || id}'s layers' constraints (stated for the frame that holds the group: they now follow this frame)`);
        continue;
      }
      // (every layer whose point is in this group's box: its own, and an inner group's, made already and restated in it;
      // in a group an auto layout places, by the point the layout gives the group, read once it is made, inFlow)
      const [ox, oy] = e.absolute ? [e.absolute.x, e.absolute.y] : [0, 0], mine = [];
      for (const q of toPlace) {
        if (!q[1].absolute || frameOf(q[0]) !== f) continue;
        const { end, bottom, ...at } = q[1].absolute, c = q[1].constraints || {}, kept = {};
        if (c.horizontal === 'stretch' && end != null) { if (typeof e.width === 'number') kept.width = +(e.width - at.x - end).toFixed(6); else missing.say('unstated', `${q[1].name || q[0].name}'s width (stretched across a group whose width is no number: its end edge, which a group cannot pin, not drawn)`); }
        if (c.vertical === 'stretch' && bottom != null) { if (typeof e.height === 'number') kept.height = +(e.height - at.y - bottom).toFixed(6); else missing.say('unstated', `${q[1].name || q[0].name}'s height (stretched across a group whose height is no number: its bottom edge, which a group cannot pin, not drawn)`); }
        q[1] = { ...q[1], ...kept, absolute: { ...at, x: +(at.x + ox).toFixed(6), y: +(at.y + oy).toFixed(6) } };
        moveMirror(q, ox, oy);
        mine.push(q);
      }
      const up = f.parent, absolute = f.layoutPositioning === 'ABSOLUTE', g = figma.group([...f.children], up, up.children.indexOf(f));
      if (!e.absolute) for (const q of mine) inFlow.push([q, g]);
      if (absolute) g.layoutPositioning = 'ABSOLUTE';
      // (none lost where every layer of it states the group's word on both axes: derive took the group's from theirs,
      // groupConstraints, and Figma's group follows them)
      const theirs = (q) => { const c = q[1].constraints || {}; return c.horizontal === e.constraints.horizontal && c.vertical === e.constraints.vertical; };
      if (pinned(e.constraints) && !(mine.length && mine.length === g.children.length && mine.every(theirs))) missing.say('no-figma-form', `${e.name || id}'s constraints (a group has none: its layers' own are kept)`);
      for (const k of ['width', 'height']) if (typeof e[k] === 'string' && e[k] !== 'hug' && e[k] !== 'fill') missing.say('no-figma-form', `${e.name || id}'s ${k} ${e[k]} (a group's size is its layers': not bound)`);
      g.name = f.name; if (f.blendMode !== g.blendMode) g.blendMode = f.blendMode; if (f.isMask) g.isMask = true; if (f.effects.length) g.effects = f.effects;
      if (e.visible) await num(g, 'visible', e.visible);
      if (e.opacity != null) await num(g, 'opacity', e.opacity);
      if (e.modes) setModes(g, e, id);
      f.remove(); nodes[id] = g;
      // (what was queued for the frame: its effect style the group's, the rest, a place or a fill, its layers' or none)
      for (const q of [toPlace, toStyle, toEffect, toSpread, toFill, toCentre, toHold]) for (let i = q.length - 1; i >= 0; i--) if (q[i][0] === f) { if (q === toEffect || q === toSpread) q[i][0] = g; else q.splice(i, 1); }
    }
    // (slotsHeld) a placed instance's slot the contract lists all the layers of holds those, in the contract's order: one
    // derive marks `filled` (it lists all such a slot holds, fillsSlot) or one in an instance the contract says is kept
    // whole (derive lists every layer that shows there; none said, as code printed alone, is no word either way). A sample of its component's it does not list is taken out, as the library's instance had it
    // taken out; one Figma will not take out is hidden, said. Elsewhere an unlisted sample is its component's, left as it
    // shows. 2026-12-02: a menu placed with five samples where the design held three, a tab bar with six where it held
    // four, each drawn with its component's samples
    // a screen's slot the design left empty (an empty state's job list): its samples all go, as one the design filled
    // keeps only what it put there (a product's empty states drew three sample items where the design held none)
    if (P.screen) for (const [sid, x] of Object.entries(variant.anatomy)) {
      if (x.kind !== 'slot' || inSlots.has(sid) || ids.some((k) => variant.anatomy[k].parent === sid)) continue;
      const slot = live(sid);
      if (slot && slot.type === 'SLOT') for (const c of [...slot.children]) { c.visible = false; screenSamples.push([c, slot.name]); }
    }
    for (const sid of inSlots) {
      if (!P.screen && !variant.anatomy[sid].filled && !(Array.isArray(variant.whole) && wholeAt(sid))) continue;
      const slot = live(sid);
      if (!slot || slot.type !== 'SLOT') continue;
      const want = ids.filter((k) => variant.anatomy[k].parent === sid).sort((a, b) => (variant.anatomy[a].order ?? 0) - (variant.anatomy[b].order ?? 0)).map(live);
      if (want.some((x) => !x || !alive(x))) { missing.say('undrawn', `${variant.anatomy[sid].name || sid}'s content (a layer it lists is gone: its samples left as they were)`); continue; }
      const keep = new Set(want.map((x) => x.id));
      // (a screen's samples hidden here, as later steps still hold their nodes, and taken out once the drawing is done
      // (screenSamples): a clean instance holds what the design put in its slot, nothing hidden besides)
      for (const c of [...slot.children]) if (!keep.has(c.id)) { if (P.screen) { c.visible = false; screenSamples.push([c, slot.name]); continue; } try { c.remove(); } catch (err) { c.visible = false; missing.say('refused', `${c.name} in ${slot.name} (Figma would not take it out: ${String(err && err.message || err).split('\n')[0]}; hidden)`); } }
      want.forEach((x, i) => { if ((slot.children[i] || {}).id !== x.id) slot.insertChild(i, x); });
    }
    // (each found again: the parent, or a layer it lists, rebuilt away is said and that parent left as it is, as which
    // of its layers is the listed one is no longer known)
    for (const [pid, kids] of levels) {
      if (!wholeAt(pid)) continue;
      const up = live(pid);
      if (!up) { gone(pid); continue; }
      const found = [...kids].map((k) => [k, live(k)]), lostKids = found.filter(([, x]) => !x);
      // (its other layers then show where the design hides them: said apart from each layer's own line)
      if (lostKids.length) { for (const [k] of lostKids) gone(k); missing.say('undrawn', `${variant.anatomy[pid].name || pid}'s layers the design hides are left showing (${lostKids.map(([k]) => variant.anatomy[k].name || k).join(', ')} not found again)`); continue; }
      const kept = new Set(found.map(([, x]) => x.id));
      for (const c of up.children) if (!kept.has(c.id)) c.visible = false;
    }
    // and one kept whole that lists nothing inside (derive's found: walked, its every layer hidden there, a search field's
    // base under its skeleton): each of its layers hidden
    for (const w of variant.whole || []) {
      // (found again before its type is read: a node rebuilt away throws on any read)
      if (levels.has(w) || !nodes[w] || ids.some((x) => variant.anatomy[x].parent === w)) continue;
      const up = live(w);
      if (!up) { gone(w); continue; }
      if (up.type !== 'INSTANCE') continue;
      for (const c of up.children) c.visible = false;
    }
    // and a container inside an instance kept whole that lists no layer (the walk drops a hidden one, and a container whose
    // layers are all hidden lists none: a status frame holding two hidden instances): each of its layers hidden, as the
    // instance's own are, where the library's main shows them. A hugging axis is fixed first at the size its layers give it
    // while they show, and hugs again once they are hidden (heldInside), keeping that size as the library stores it: hidden
    // one after another while it hugs, it would keep only the size its last one gave (figma-fact:hidden-children-keep-size)
    if (Array.isArray(variant.whole)) for (const id of ids) {
      const e = variant.anatomy[id];
      if (!inner.has(id) || e.kind !== 'container' || !wholeAt(id) || levels.has(id) || ids.some((x) => variant.anatomy[x].parent === id) || lost.has(id)) continue;
      const up = live(id);
      if (!up) { gone(id); continue; }
      if (up.type !== 'FRAME') continue;
      if (up.layoutMode && up.layoutMode !== 'NONE') for (const k of ['width', 'height']) {
        const axis = k === 'width' ? 'layoutSizingHorizontal' : 'layoutSizingVertical';
        if (up[axis] === SIZE.hug && sizeAs(up, axis, 'FIXED', e.name || id)) heldInside.push([id, k, up[k]]);
      }
      for (const c of up.children) c.visible = false;
    }
    await setLaterModes(live, gone);
    // (found again, as setting props may have rebuilt it; sized first, as toHold, though only its hug is overridden; one
    // with no auto layout of its own, or a layer in its flow still showing, stays fixed at that size, said; not one
    // override leaves unsized: a text, a line, a turned layer, an axis its constraints stretch or scale)
    // (an entry may carry its size: a container whose layers the hide pass above hid, at the size they gave it)
    for (const [id, k, given] of heldInside) {
      const e = variant.anatomy[id], axis = k === 'width' ? 'layoutSizingHorizontal' : 'layoutSizingVertical';
      if (e.rotation || ['stretch', 'scale'].includes((e.constraints || {})[k === 'width' ? 'horizontal' : 'vertical'])) continue;
      const n = live(id);
      if (!n) { gone(id); continue; }
      const at = typeof given === 'number' ? given : typeof e[k] === 'number' ? px(e[k]) : (K.values || {})[e[k]];
      if (n.type === 'TEXT' || n.type === 'LINE' || !(axis in n) || typeof at !== 'number') continue;
      if (!n.layoutMode || n.layoutMode === 'NONE') { missing.say('no-figma-form', `${e.name || id}'s ${k} hugging (no auto layout of its own: Figma hugs none there; drawn fixed)`); continue; }
      if ((n.children || []).some((x) => x.visible !== false && x.layoutPositioning !== 'ABSOLUTE')) { missing.say('no-figma-form', `${e.name || id}'s ${k} hugging (a layer in its flow still shows, which it would take: drawn fixed)`); continue; }
      if (apart(n[k], at)) resizeKeeping(n, k, at);
      sizeAs(n, axis, SIZE.hug, e.name || id);
    }
    // placed out of the flow with no point given (a focus ring round its box, read from code): centred on its parent,
    // above the rest; one whose point the walk did not record (placeUnrecorded) out of the flow, not placed
    for (const id of ids) {
      const e = variant.anatomy[id], n = nodes[id], up = nodes[e.parent];
      if (id === 'root' || inner.has(id) || e.absolute || (e.position !== 'absolute' && !e.placeUnrecorded) || n === up || !up) continue;
      // (in a frame no auto layout places, already where its point puts it)
      // (a group's layer on the frame that holds the group, which its point is stated in)
      // (one whose point is not recorded is not placed, said and counted, never centred: no-guess audit row 65)
      if (e.placeUnrecorded) missing.say('unstated', `${e.name || id}'s place (no point recorded: not placed)`);
      if (!up.layoutMode || up.layoutMode === 'NONE') continue;
      up.appendChild(n); n.layoutPositioning = 'ABSOLUTE'; if (!e.placeUnrecorded) toCentre.push([n, up]);
    }
    held = null;
    // (a text style, effect or colour style queued for a layer inside an instance that props set since rebuilt: queued
    // again on the layer found again, or said, never set on a node Figma has removed)
    for (const q of [toStyle, toEffect, toSpread, toFill]) for (let i = queued.get(q); i < q.length; i++) {
      const id = foundAs.get(q[i][0]);
      if (!id || q[i][0].removed !== true) continue;
      const again = live(id);
      if (again) q[i] = [again, ...q[i].slice(1)]; else { gone(id); q.splice(i--, 1); }
    }
    // (the library's id of each part drawn, as its walk recorded it, beside this drawing's: an instance placed from this
    // drawing finds a layer inside it by the library's id through this map, drawnIds. Written once the set is done, after
    // every swap, prop and link the drawing makes, each part found again (live): one props rebuilt is kept by the id it
    // has then, one not found again left out. Two parts of one recorded id keep null, never the last: which one an
    // instance placed from it means is not stated, and its lookup says so)
    const libraryIds = !K.idsRecorded || P.screen ? null : () => {
      const map = {};
      for (const id of ids) {
        const r = (variant.anatomy[id].rec || {}).id;
        if (typeof r !== 'string' || lost.has(id) || boxed.has(id)) continue;
        const n = live(id), at = r.replace(/^I/, '');
        if (!n || !alive(n)) continue;
        map[at] = at in map ? null : String(n.id).replace(/^I/, '');
      }
      // (then the parts of each drawing it places, by that drawing's own map: a layer two drawings deep is found through this
      // one too. After every listed part, whose own entry stands. Report 545d2247)
      for (const id of ids) {
        const r = (variant.anatomy[id].rec || {}).id, n = typeof r === 'string' && !lost.has(id) && !boxed.has(id) && live(id);
        if (!n || !alive(n)) continue;
        for (const [k, v] of Object.entries(drawnIds.get(n.id) || {})) { const deep = `${r.replace(/^I/, '')};${k}`; if (!(deep in map)) map[deep] = v === null ? null : `${String(n.id).replace(/^I/, '')};${v}`; }
      }
      if (Object.keys(map).length) nodes.root.setSharedPluginData(DATA_NS, 'library-ids', JSON.stringify(map));
    };
    comps.push({ node: nodes.root, anatomy: variant.anatomy, nodes, inner, cell: variant.cell, place: variant.place, order: variant.order, libraryIds });
  }
  doing.variant = 'the set'; doing.part = ''; step('text, effect and colour styles', true);
  await Promise.all([...toStyle.map(([n, st, t]) => tried(t, () => n.setTextStyleIdAsync(st.id))), ...toEffect.map(([n, st, t]) => tried(t, () => n.setEffectStyleIdAsync(st.id))), ...toFill.map(([n, st, t, set = 'setFillStyleIdAsync']) => tried(t, () => n[set](st.id)))]);
  for (const [n, from, name] of toSpread) if (!n.removed && spreadLost(n, from)) missing.say('no-figma-form', `${name}'s shadow spread (Figma keeps one on a rectangle, an ellipse or a filled frame that clips alone)`);
  // where it stands in its parent: pinned to the end or bottom, from there; centred, as code read it (centred within
  // 0.75 px), at the centre; a Figma contract's layer where it sat. Set again once the set is built: a parent that
  // hugs its words still changes size after (its properties made), and a centre constraint moves the layer with it
  // (a spinner left of its button)
  const placeOf = (n, e) => {
    const c = e.constraints || {}, up = frameOf(n), at = e.absolute;
    const x = c.horizontal === 'center' && P.fromCode ? Math.round((up.width - n.width) / 2) : c.horizontal === 'max' && at.end != null ? up.width - at.end - n.width : at.x;
    const y = c.vertical === 'center' && P.fromCode ? Math.round((up.height - n.height) / 2) : c.vertical === 'max' && at.bottom != null ? up.height - at.bottom - n.height : at.y;
    // a turned layer's point is its box's near edges, as the snapshot's absolute bounding box says them (one rule for both
    // axes, in the frame holding it): the matrix's origin is that edge less how far the turned box reaches before it
    // (the matrix of a turn r, a mirror across x first where there is one, over the layer's size)
    if (e.rotation && !P.fromCode) {
      const t = e.rotation * Math.PI / 180, a = e.flip === 'x' ? -Math.cos(t) : Math.cos(t), b = e.flip === 'x' ? Math.sin(t) : -Math.sin(t), c = Math.sin(t), d = Math.cos(t);
      return [x - (Math.min(0, a * n.width) + Math.min(0, c * n.height)), y - (Math.min(0, b * n.width) + Math.min(0, d * n.height))];
    }
    // a mirrored layer's x (or y) is its matrix's origin, its box's far edge
    return [e.flip === 'x' && !e.rotation ? x + n.width : x, e.flip === 'y' && !e.rotation ? y + n.height : y];
  };
  const at_ = (n, e) => { const [x, y] = placeOf(n, e); n.x = x; n.y = y; };
  for (const [g, x, y] of [...new Set(inFlow.map(([, g]) => g))].map((g) => [g, g.x || 0, g.y || 0])) for (const [q, of] of inFlow) if (of === g) { q[1] = { ...q[1], absolute: { ...q[1].absolute, x: +(q[1].absolute.x + x).toFixed(6), y: +(q[1].absolute.y + y).toFixed(6) } }; moveMirror(q, x, y); }
  // (sized again first: a frame fixed holds it, but nothing else may have moved it since)
  for (const [n, k, at, axis] of toHold) { if (apart(n[k], at)) resizeKeeping(n, k, at); sizeAs(n, axis, SIZE.hug); }
  for (const [n, e] of toPlace) {
    if (e.absolute) {
      // its size: stretched, its parent's less both offsets; else its own
      const c = e.constraints || {}, up = frameOf(n), at = e.absolute;
      const w = c.horizontal === 'stretch' && at.end != null ? up.width - at.x - at.end : typeof e.width === 'number' ? e.width : n.width;
      const h = c.vertical === 'stretch' && at.bottom != null ? up.height - at.y - at.bottom : typeof e.height === 'number' ? e.height : n.height;
      // (resize sets a text's resizing to fixed: said again after, as where it is first sized)
      // (a vector with its own paths too, which the resize scales; a line or a box drawn as a path keeps its path)
      // (a line has no height: its length alone, its width)
      if (n.type === 'LINE') { if (w > 0 && apart(w, n.width)) n.resize(w, 0); }
      else if ('resize' in n && (n.type !== 'VECTOR' || (e.paths && w > 0 && h > 0)) && (off(w, n.width) || off(h, n.height))) {
        n.resize(px(w), px(h)); if (n.type === 'TEXT' && e.autoResize) n.textAutoResize = e.autoResize.toUpperCase();
        // (and an auto layout's axis that hugs, and is not stretched, hugs again: a resize fixes both, so a popover stretched across its tag kept
        // the 0.01 its empty content hugged to, fixed, where the library's hugs (carbon's Tag operational, 2026-12-08))
        if (n.layoutMode && n.layoutMode !== 'NONE') for (const [k, axis] of [['width', 'layoutSizingHorizontal'], ['height', 'layoutSizingVertical']]) if (e[k] === 'hug' && !(k === 'width' ? c.horizontal === 'stretch' && at.end != null : c.vertical === 'stretch' && at.bottom != null)) sizeAs(n, axis, SIZE.hug, e.name || n.name);
      }
      // a line unturned that stretches along its length: its path that long (a divider across its box, drawn 1 px long
      // and read back 159 px short of its end)
      else if (n.type === 'VECTOR' && !e.rotation && (e.height === 0 || e.width === 0)) {
        const along = e.height === 0 ? (c.horizontal === 'stretch' && at.end != null ? w : null) : (c.vertical === 'stretch' && at.bottom != null ? h : null);
        if (along > 0) n.vectorPaths = [{ windingRule: 'NONE', data: e.height === 0 ? `M 0 0 L ${along} 0` : `M 0 0 L 0 ${along}` }];
      }
      // pinned to its parent's end or bottom: from there; centred, as code read it (centred within 0.75 px): at the centre;
      // a Figma contract's centred layer where it sat, as its centre constraint keeps it
      at_(n, e);
    }
    if (e.constraints && 'constraints' in n) n.constraints = { horizontal: (e.constraints.horizontal || 'min').toUpperCase(), vertical: (e.constraints.vertical || 'min').toUpperCase() };
  }
  for (const [n, up] of toCentre) { n.x = Math.round((up.width - n.width) / 2); n.y = Math.round((up.height - n.height) / 2); }
  // (the variable alone: a value written in its place would fix the size it is meant to leave hugging; one not reached is said by V)
  // (a field Figma will not bind on that node, a text's maxWidth, is said and the drawing goes on: one refusal left a
  // whole screen template undrawn, 2026-12-11)
  for (const [n, e] of toBound) for (const [k, t] of Object.entries(e.bound)) { const v = await V(t); if (v && await differs(n, k, t)) { try { n.setBoundVariable(k, v); } catch (err) { missing.say('refused', refusedBinding(n, k, t, v, err)); } } }
  // one variant is a component, unless the library gave the contract an axis: its enum of one value is its set of one
  // variant (P.asSet: spelt by the library, not read from code), drawn as a set; one Figma refuses to combine stays a component, and is said
  step('combineAsVariants', true);
  let single = comps.length === 1 && !P.asSet, set = single ? comps[0].node : null;
  if (!set) try { set = figma.combineAsVariants(comps.map((c) => c.node), page); } catch (err) { if (comps.length !== 1) throw err; single = true; set = comps[0].node; missing.say('refused', `the set of one variant (${String(err.message || err).split('\n')[0]}): drawn as a component`); }
  // (a screen keeps its stored name verbatim)
  set.name = P.screen ? P.screen.name : P.name;
  // (stamped with the library key its contract records, 'library-key' in the shared data: a component hidden from
  // publishing imports nowhere, so a walked contract placing it finds this drawing by that key, never by its name)
  if (P.figmaKey && !P.screen) set.setSharedPluginData(DATA_NS, 'library-key', P.figmaKey);
  // (the variants placed in it; the set itself loose until the drawing returns it, recorded)
  unplaced(set); if (!single) for (const c of comps) placed(c.node);
  mine(set.id);
  // the library's own arrangement where its stored spec records one for every variant (placeVariants); else the grid
  // the plan placed each variant in, as Figma's grid auto layout lays it out, 24 apart and 24 in; a Figma without grid
  // layout gets the same grid by hand, and the result says which, and why
  let layout = 'one variant';
  // a variant that fills the room it is given, or takes a share of it in per cent, where no auto layout gives it: fixed at that room (its canvas), as a
  // set's track would hold it
  const fitRoom = (n, root) => { for (const [k, axis] of [['width', 'layoutSizingHorizontal'], ['height', 'layoutSizingVertical']]) {
    const room = (root[k] === 'fill' || String(root[k]).endsWith('%')) && (root.canvas || {})[k];
    if (!room) continue;
    const other = k === 'width' ? 'layoutSizingVertical' : 'layoutSizingHorizontal', was = n.layoutMode && n.layoutMode !== 'NONE' ? n[other] : null;
    if (was) sizeAs(n, axis, 'FIXED');
    n.resize(k === 'width' ? room : n.width, k === 'height' ? room : n.height);
    // a resize fixes both axes: the other goes back to what it was (a hug stays a hug)
    if (was) sizeAs(n, other, was);
  } };
  if (single) fitRoom(set, comps[0].anatomy.root);
  step('placing the variants', true);
  if (!single && P.setSize) {
    for (const c of comps) fitRoom(c.node, c.anatomy.root);
    placeVariants(set, comps, P.setSize);
    layout = 'as the library arranges it';
    // (a gap the walk leaves out is Figma's 0, which it omits as a default (code.js DEFAULTS itemSpacing); a sizing it
    // leaves out is not known: the set stays fixed at its stored size, as its resize leaves it, and that is said)
    if ((P.setSize.layout === 'HORIZONTAL' || P.setSize.layout === 'VERTICAL') && !P.setSize.sizing) missing.say('unstated', `${SET_UNARRANGED}'s sizing (not recorded: the walk's set.sizing): drawn fixed at its stored size`);
  } else if (!single) {
    // no arrangement stored for every variant (its places and the set's size, the walk's variants[].place and set): the
    // variants are left where they were made, said, never laid out on a grid of the drawing's own (no-guess audit row 31)
    layout = 'not arranged';
    missing.say('unstated', `${SET_UNARRANGED} (no stored place for every variant: the walk's variants[].place and set; snapshot the library again)`);
  }
  // a set's own look, in either arrangement, as the library's stored set says it (no-guess audit row 11): its stroke's
  // paints as the walk records them from 0.108.0 (`strokes`, a colour or a variable's name each, drawn as any layer's
  // paint), none where that walk records the set's stroke fields and no paint; the weight of each side, alignment and
  // room in the layout the library's (arrangementOf's `stroke`, setStroke), so a variant sits where the library's does
  // and a hug is the library's (2026-12-02: a project's 38 sets drawn 2 px short, each variant 1 px off, their stroke
  // taking room in the library's), out of the layout where it says nothing; room said only of a set in auto layout, as
  // Figma refuses it on one without (2026-11-30: every set arranged as the library's threw, and went undrawn); its
  // minimum and maximum the library's. The walk records none of a set's fills, dash or corners: left as Figma makes the
  // set and said, never a look of the drawing's own (the purple #9647FF, dash 10 5 and corner 5 it wrote, 2026-12-11)
  if (!single) {
    const S = P.setSize || {}, st = S.stroke || {}, auto = set.layoutMode !== 'NONE';
    if (Array.isArray(S.strokes)) set.strokes = await paints(S.strokes);
    else if (['strokeSides', 'strokeAlign', 'strokesInLayout'].some((k) => k in S)) set.strokes = [];
    else missing.say('unstated', `${SET_LOOK} stroke paint (not recorded: the walk's set.strokes, snapshot 0.108.0)`);
    // (each side's weight bound to the variable the library's binds it to, through the same import as every binding, else its number)
    if (st.sides) { set.strokeWeight = Math.max(...st.sides); for (const [i, f] of ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'].entries()) await num(set, f, (st.bound || [])[i] || st.sides[i]); }
    if (st.align) set.strokeAlign = st.align;
    if (auto && 'inLayout' in st) set.strokesIncludedInLayout = !!st.inLayout;
    if (S.strokeUnread) missing.say('unstated', `${SET_LOOK} stroke: ${S.strokeUnread}`);
    if (auto) for (const k of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) if (typeof S[k] === 'number') set[k] = S[k];
    // (its fills, dash and corners as a walk from 0.135.0 records them, each left out where it is none, Figma's own: no
    // fill, no dash, square, as the walk writes a frame's; a corner, padding or gap bound to a variable, bound so. An older
    // walk's set records none: said, left as Figma makes the set)
    if (K.idsRecorded) {
      // (what these say is the set's, which an update in place keeps: each line said with SET_LOOK, setOnly)
      const was = new Set(missing);
      set.fills = Array.isArray(S.fills) ? await paints(S.fills) : [];
      set.dashPattern = Array.isArray(S.dashed) ? S.dashed : [];
      // (each corner its variable where one binds it, else its recorded number, else 0, the walk's omission)
      const b = S.bindings || {}, at = (x, i) => (Array.isArray(x) ? x[i] : x);
      for (const [i, f] of ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'].entries()) await num(set, f, at(b.radius, i) ?? at(S.radius, i) ?? 0);
      // (padding and gap bound on a set with no auto layout too: Figma keeps both there, and a library's Button set binds
      // them so; left unbound, its Figma leg counted a row, report 369a9c15)
      if (Array.isArray(b.pad)) for (const [i, f] of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].entries()) if (typeof b.pad[i] === 'string') await num(set, f, b.pad[i]);
      if (typeof b.gap === 'string') await num(set, 'itemSpacing', b.gap);
      if (auto && typeof b.crossGap === 'string' && set.layoutWrap === 'WRAP') await num(set, 'counterAxisSpacing', b.crossGap);
      // (a binding of the set's own the drawing does not write, said: its size, opacity or a grid's gaps)
      for (const k of ['w', 'h', 'opacity', 'gridRowGap', 'gridColumnGap', 'visible']) if (b[k] != null) missing.say('undrawn', `${SET_LOOK} ${k} bound to ${[].concat(b[k]).filter(Boolean).join(', ')} (not drawn)`);
      for (const m of [...missing]) if (!was.has(m) && typeof m === 'string' && !m.startsWith(SET_LOOK)) { missing.delete(m); missing.say(missing.kindOf(m), `${SET_LOOK}: ${m}`, 'the set'); }
    } else missing.say('unstated', `${SET_LOOK} fills, dash and corner radius (not recorded: the walk's set.fills, set.dashed, set.radius; retake at 0.135.0)`);
  }
  // properties in the contract's order, which the panel keeps (figma-standard rules 1 and 5: a boolean, then what it
  // reveals); a variant axis is placed by Figma, and only a drag in its panel moves one
  const refs = {};
  // each instance swap property, its default the component of the first instance it may swap that no property before
  // it has: Figma swaps a linked instance to its property's default, so each size's icon has its own (Icon (16), (20))
  const mainOf = new Map(), defaults = new Map();
  for (const c of comps) for (const [id, e] of Object.entries(c.anatomy)) if (e.swapProps && !c.inner.has(id) && c.nodes[id].type === 'INSTANCE') { const m = await answer(`the main component of ${c.nodes[id].name}`, () => c.nodes[id].getMainComponentAsync(), 'local'); if (m) mainOf.set(c.nodes[id], { id: m.id, key: m.key }); }
  step('its properties', true);
  // (a walked contract's swap defaults, each the component its walk recorded: by its id in the library's own file, else
  // imported by its key; makeProps' `recorded`)
  let recorded = null;
  if (byIds) {
    recorded = new Map();
    for (const sw of K.idsRecorded ? P.swaps || [] : []) {
      const d = (K.swapDefaults || {})[sw.figma];
      if (!d || (!d.key && !K.ownFile)) continue;
      const byId = K.ownFile && d.id ? await read(`the component ${d.id}`, () => figma.getNodeByIdAsync(d.id)) : null;
      const m = byId && byId.type === 'COMPONENT' && (!d.key || byId.key === d.key) ? byId : d.key ? await importMain(`${sw.figma}'s default`, d.key, d.name || sw.figma) : null;
      if (m && m.type === 'COMPONENT') recorded.set(sw.key, { id: m.id, key: m.key });
    }
  }
  makeProps(P, set, comps, mainOf, refs, defaults, missing, recorded, !!K.idsRecorded);
  // the words and the link the library's component is documented by, as its stored spec holds them (describedBy)
  if (K.described) for (const [f, x] of Object.entries(K.described)) await tried(`the component's ${f}`, async () => { set[f] = x; return true; }, 'local');
  // each slot's property, made with its layer, given the slot's settings and description
  for (const sl of P.slots || []) {
    const made = Object.keys(set.componentPropertyDefinitions).filter((k) => bareProp(k) === bareProp(sl.figma) && set.componentPropertyDefinitions[k].type === 'SLOT'), key = made[0];
    // (two slots of one name: which of the drawn ones is this one is not stated, so neither's settings are given)
    if (key && P.slots.filter((x) => bareProp(x.figma) === bareProp(sl.figma)).length > 1) { missing.say('ambiguous', `slot ${sl.figma} (${made.length} drawn of its name: its settings and preferred instances not given)`); continue; }
    if (!key) { missing.say('undrawn', `slot ${sl.figma} (no layer of it drawn)`); continue; }
    // a preferred instance is the snapshot's key of a component set or a component, which Figma takes with its type,
    // the walk's own (`types`) since snapshot 0.105.0; before it, the walk kept no type. Figma stores any type and key unchecked, a wrong type or an unpublished key alike
    // (figma-fact:slot-preferred-unchecked), so a guessed type would be written as the library's: the import is asked
    // only to learn it. A preference is no part the drawing draws, so an import that never answers leaves that one
    // out, said as a row, and the drawing stands (2026-12-01: one library's preferred set answered neither import in
    // 66 s, and its `no answer` refused the whole drawing, so the component was never drawn again)
    const preferred = [];
    for (const k of sl.preferred) {
      // (one whose type the walk recorded, Figma's own, is written as given, importing nothing: snapshot 0.105.0)
      const known = (sl.types || {})[k];
      if (known === 'COMPONENT' || known === 'COMPONENT_SET') { preferred.push({ type: known, key: k }); continue; }
      // (a key a part imported is taken from its answer; one answered here is kept for the next slot. A silence is not
      // kept: a preference's silence refuses nothing, which a part's must)
      const n = mains.has(k) ? await mains.get(k) : await tried(`${sl.figma}'s preferred instance ${k}`, () => either(k), 'preference');
      if (n && !mains.has(k)) mains.set(k, Promise.resolve(n));
      const got = n && n.type;
      if (got) preferred.push({ type: got, key: k });
    }
    const edit = { ...(sl.settings ? { slotSettings: sl.settings } : {}), ...(sl.description ? { description: sl.description } : {}), ...(preferred.length ? { preferredValues: preferred } : {}) };
    if (Object.keys(edit).length) set.editComponentProperty(key, edit);
  }
  step('linking layers to its properties', true);
  for (const c of comps) for (const [id, e] of Object.entries(c.anatomy)) {
    // a layer inside an instance is the other component's: Figma links none of them to this one's props
    if (c.inner.has(id)) continue;
    const n = c.nodes[id];
    // a link Figma refuses is reported with its layer, as an update in place reports it, and the drawing goes on
    const link = (r) => { try { n.componentPropertyReferences = { ...(n.componentPropertyReferences || {}), ...r }; return true; } catch (err) { missing.say('refused', `${e.name}'s link to ${Object.keys(r)[0]} (${String(err.message || err).split('\n')[0]})`); return false; } };
    if (e.textKey && refs[e.textKey]) link({ characters: refs[e.textKey] });
    // (a visible link Figma refuses, one on a layer inside a slot (figma-fact:slot-sublayer-refuses-links): the layer
    // shown or hidden as its boolean's default, never left shown as every boolean is drawn on)
    if (e.shownKey && refs[e.shownKey] && !link({ visible: refs[e.shownKey] })) { const b = (P.booleans || []).find((x) => x.key === e.shownKey); if (b) { n.visible = !!b.default; missing.say('no-figma-form', `${e.name} (${b.default ? 'shown' : 'hidden'} for good: ${b.figma} cannot show or hide it)`); } }
    const swappedBy = e.swapProps && n.type === 'INSTANCE' && e.swapProps.find((f) => refs[f] && mainOf.get(n) && defaults.get(f) === mainOf.get(n).id);
    if (swappedBy) link({ mainComponent: refs[swappedBy] });
    else if (e.swapProps && n.type === 'INSTANCE') missing.say('undrawn', `${e.name}'s swap (${e.swapProps.map((k) => ((P.swaps || []).find((x) => x.key === k) || {}).figma || k).join(' or ')}: no default is its component)`);
    // a slot's default contents are the person's to replace, and Figma exposes none of them
    const inSlot = (x) => { for (let up = x.parent; up && up.type !== 'COMPONENT'; up = up.parent) if (up.type === 'SLOT') return true; return false; };
    // exposed as the contract says where it was read from a walk (`walked`: derive keeps the walk's `exposed`): the
    // library's own API, whatever props the instance has (an icon with none, exposed, is listed so). A contract that
    // says none (one read from code, or made in the editor) offers one with props beyond its variants; one Figma
    // refuses could be exposed in no file
    const exposes = (e, props, walked) => (walked ? e.exposed === true : Object.values(props).some((x) => x.type !== 'VARIANT'));
    // (one the walked contract says is exposed that Figma refuses, its props referencing none of its layers, or leaves
    // unexposed, is said with why: passed in silence, its exposure read back as a difference no one named, 2026-12-01;
    // a contract not read from a walk only tries one with props, and says nothing where it will not take)
    const expose = (n, e, missing, said) => { try { n.isExposedInstance = true; } catch (err) { if (said) missing.say('refused', `${e.name || n.name}'s exposure (${String((err && err.message) || err).split('\n')[0]})`); return; } if (said && n.isExposedInstance !== true) missing.say('refused', `${e.name || n.name}'s exposure (Figma left it unexposed)`); };
    if (n.type === 'INSTANCE' && !inSlot(n) && exposes(e, n.componentProperties, P.walked)) { if (n.isExposedInstance !== true) expose(n, e, missing, P.walked && e.exposed === true); }
    // (a clone's exposure the contract does not give it, or inside a slot, taken off)
    else if (n.type === 'INSTANCE' && n.isExposedInstance === true) n.isExposedInstance = false;
  }
  // (the legacy blank each such part was cloned from, drawn nowhere)
  if (legacyBlank) legacyBlank.remove();
  // the set at the page's origin, where it is looked for (a screen stays where it is or was placed)
  if (!P.screen) { set.x = 0; set.y = 0; page.selection = [set]; }
  // (every place read, then every one set: a size read after each write lays the set out again for each, and a set of
  // 120 variants places hundreds. A part placed out of the flow moves nothing its parent's size reads)
  step('placing parts at their points', true);
  // a part stretched between its parent's edges is sized once more by the parent as it settled: placed while a layer the
  // booleans hide afterwards still counted in its hugging parent (a select's label row 0.001 high with its toggletip,
  // the library's 24), it kept that size once the parent was left at its own, and a flip that shrank the parent then left
  // it 0.001 where the library's, exactly 24, stays (Figma gives a stretched layer no size of 0 on a resize: 2026-12-10)
  // each layer of a grid in its cell, once the grid's tracks are written, in reading order (row, then column) so none is
  // moved into a cell a later sibling still holds; positions first, then spans and alignment where they differ (an
  // instance's main may span or align otherwise); each skip or refusal said
  const placeable = [];
  for (const [n, e, id] of toCells) {
    let why = null; try { why = !n || n.removed ? 'its layer was rebuilt since' : !n.parent || n.parent.layoutMode !== 'GRID' ? 'its parent is not a grid in the drawing' : null; } catch (x) { why = 'its layer was rebuilt since'; }
    if (why) missing.say('undrawn', `${e.name || id}'s cell in its grid (${why}: not placed)`); else placeable.push([n, e, id]);
  }
  placeable.sort(([, a], [, b]) => a.cell.row - b.cell.row || a.cell.column - b.cell.column);
  for (const [n, e, id] of placeable) {
    // (a grid that flows its layers places each by its order and refuses a position: one that landed elsewhere is said)
    if (n.parent.gridItemsPositioning === 'ROW_AUTO_FLOW') { if (typeof n.gridRowAnchorIndex === 'number' && (n.gridRowAnchorIndex !== e.cell.row || n.gridColumnAnchorIndex !== e.cell.column)) missing.say('refused', `${e.name || id}'s cell in its grid (its grid flows its layers: at ${n.gridRowAnchorIndex}, ${n.gridColumnAnchorIndex} for ${e.cell.row}, ${e.cell.column})`); continue; }
    try { if (n.gridRowAnchorIndex !== e.cell.row || n.gridColumnAnchorIndex !== e.cell.column) n.setGridChildPosition(e.cell.row, e.cell.column); } catch (err) { missing.say('refused', `${e.name || id}'s cell in its grid (${String(err && err.message || err).split('\n')[0]})`); }
  }
  for (const [n, e, id] of placeable) {
    try {
      // (a span the walk did not record is left as drawn and counted as a gap, never taken as 1: the typings state no default)
      const rs = e.cell.rowSpan, cs = e.cell.columnSpan, ax = e.cell.alignX || 'AUTO', ay = e.cell.alignY || 'AUTO';
      for (const [k, v, f] of [['row', rs, 'gridRowSpan'], ['column', cs, 'gridColumnSpan']]) { if (typeof v !== 'number') missing.say('unstated', `${e.name || id}'s ${k} span in its grid (not recorded: left as drawn)`); else if (n[f] !== v) n[f] = v; }
      if ((n.gridChildHorizontalAlign || 'AUTO') !== ax) n.gridChildHorizontalAlign = ax; if ((n.gridChildVerticalAlign || 'AUTO') !== ay) n.gridChildVerticalAlign = ay;
    } catch (err) { missing.say('refused', `${e.name || id}'s span or alignment in its grid (${String(err && err.message || err).split('\n')[0]})`); }
  }
  // each run of a text's words painted with its own fill, the words written by now (a count in dark, its total in grey:
  // drawn all in Figma's default black before, report dab3a7cf); a run Figma refuses is said
  // (what a run has beside its fill: its style or its literal face first, then its own spacing, case, line and link over them)
  const typeRun = async (n, e, r) => {
    const at = [r.start, r.end], who = `${e.name || 'a text'}'s run ${r.start}-${r.end}`;
    const ty = typeRead(r), tokened = new Set(ty.bound.map(([f]) => f));
    if (ty.key) {
      const st = K.styles && K.styles[ty.key] && styles[K.styles[ty.key]], lit = literals[ty.key];
      if (st && fonts[JSON.stringify(fontOf(st))]) await tried(`the text style of ${who}`, () => n.setRangeTextStyleIdAsync(...at, st.id), 'local');
      else if (lit) typeValues(n, lit, who, at);
      else missing.say('undrawn', `${who} (${ty.key}: not drawn)`);
    }
    // (its tokens in the collections its text's part names, `held`, which the parts' own pass has let go of by now)
    if (ty.bound.length) { const was = held; held = e.collections || null; try { await typeBind(n, r, who, at); } finally { held = was; } }
    if (r.letterSpacing != null && !tokened.has('letterSpacing')) n.setRangeLetterSpacing(...at, /%$/.test(String(r.letterSpacing)) ? { value: parseFloat(r.letterSpacing), unit: 'PERCENT' } : { value: +r.letterSpacing, unit: 'PIXELS' });
    if (r.textCase) n.setRangeTextCase(...at, r.textCase.toUpperCase());
    if (r.textDecoration) n.setRangeTextDecoration(...at, r.textDecoration.toUpperCase());
    if (r.paragraphSpacing != null && !tokened.has('paragraphSpacing')) n.setRangeParagraphSpacing(...at, r.paragraphSpacing);
    if (r.paragraphIndent != null && !tokened.has('paragraphIndent')) n.setRangeParagraphIndent(...at, r.paragraphIndent);
    if (r.listSpacing != null) n.setRangeListSpacing(...at, r.listSpacing);
    if (r.hyperlink) { if (r.hyperlink.type === 'NODE' && !(await read(`the layer ${r.hyperlink.value}`, () => figma.getNodeByIdAsync(r.hyperlink.value)))) missing.say('unreached', `${who} (its link, to a layer this file does not hold)`); else n.setRangeHyperlink(...at, r.hyperlink); }
    for (const k of ['textWrapStyle', 'openTypeFeatures']) if (r[k]) missing.say('no-figma-form', `${who} (its ${k}: the plugin API writes none on a part of a text)`);
  };
  for (const [n, e, runs] of toRanges) {
    // (a layer an instance's props rebuilt since: said, never skipped in silence)
    let len;
    try { len = n.removed || n.type !== 'TEXT' ? null : n.characters.length; } catch (x) { len = null; }
    if (len === null) { missing.say('undrawn', `${e.name || 'a text'}'s colour runs (its layer was rebuilt since: not painted)`); continue; }
    // (only on the words they were recorded on: runs are places in those words, and a text whose words are another's (an
    // instance's text prop, a main's sample) would be painted at the wrong places)
    const last = runs[runs.length - 1].end;
    const recorded = typeof e.content === 'string' && !/^\{.*\}$/.test(e.content) ? e.content : null;
    if (len !== last || (recorded !== null && n.characters !== recorded)) { missing.say('undrawn', `${e.name || 'a text'}'s colour runs (its words are not the ones they were recorded on: not painted)`); continue; }
    for (const r of runs) {
      // (each run on its own: one refused leaves the rest; a drawing given up on, or Figma busy, stops here as anywhere)
      try {
        await typeRun(n, e, r);
        if (r.color === undefined && r.fillStyle === undefined) continue;
        // (a run of a colour style takes the style, as a layer does; else its paint, an empty one too)
        const st = r.fillStyle && K.fillStyles && fillStyles[K.fillStyles[r.fillStyle]];
        // (a style refused (said by tried, null) leaves the run its own paint)
        if (st && (await tried(`the colour style of ${e.name || 'a text'}'s run ${r.start}-${r.end}`, () => n.setRangeFillStyleIdAsync(r.start, r.end, st.id), 'local')) !== null) continue;
        if (r.fillStyle) missing.say('unreached', `colour style ${r.fillStyle}`);
        n.setRangeFills(r.start, r.end, await paints(r.color));
      } catch (err) { if (gone() || (err && err.busy)) throw err; missing.say('refused', `${e.name || 'a text'}'s colour run ${r.start}-${r.end} (${String(err && err.message || err).split('\n')[0]})`); }
    }
  }
  // what names another layer is written once every layer is drawn: a pattern's source, a reaction's destination, each by
  // its component's key (its variant by name) or by its layers' names under its own variant's root, a repeated path
  // counted (`#2`) and an instance's insides not entered, as the walk names them (tools/snapshot/spec.cjs layerPaths)
  const sameNames = (a, b) => { const by = (x) => String(x).split(',').map((v) => v.trim()).sort().join(','); return by(a) === by(b); };
  const reachIn = (root) => async (ref) => {
    if (ref.layer) {
      const shown = (n) => ({ name: n.name, n, children: (n.type === 'INSTANCE' ? [] : n.children || []).filter((c) => c.visible !== false).map(shown) }), found = [];
      layerPaths(shown(root), (x, path) => { if (path === ref.layer) found.push(x.n); });
      return found.length ? { node: found[0] } : { why: `no layer of its variant is at ${ref.layer}` };
    }
    const mine = !ref.component || ref.component === P.figmaKey;
    if (mine && !ref.variant) return ref.component ? { node: set } : { why: 'the layer it names is not stated' };
    const from = mine ? set : await tried(`the component ${ref.component}`, () => either(ref.component));
    if (!from) return { why: `the component ${ref.component} is not reached` };
    if (!ref.variant) return { node: from };
    const node = (from.type === 'COMPONENT_SET' ? from.children : []).find((c) => sameNames(c.name, ref.variant));
    return node ? { node } : { why: `${from.name} has no variant ${ref.variant}` };
  };
  const compOf = (n) => { let x = n; while (x && !comps.some((c) => c.node === x)) x = x.parent; return x || set; };
  for (const { on: [n, field], x, layer } of latePaints) {
    if (n.removed) { missing.say('undrawn', 'a pattern fill (its layer was rebuilt since: not painted)'); continue; }
    const list = await paints(x, layer, [n, field], reachIn(compOf(n)));
    if (list.some((p) => p.type === 'PATTERN')) await tried(`${n.name}'s pattern fill`, async () => { await (field === 'strokes' ? n.setStrokesAsync(list) : n.setFillsAsync(list)); return true; }, 'local');
  }
  // a reaction as Figma's plugin API takes it: each layer, variable, collection and mode the contract names, by its id
  const namedCollection = async (name) => {
    const local = ((await read('the collections of this file', () => figma.variables.getLocalVariableCollectionsAsync())) || []).filter((c) => c.name === name);
    if (local.length) return local.length === 1 ? local[0] : null;
    const m = Object.values(K.modes || {}).flat().find((x) => x.collection === name && x.key), v = m && await tried(`a variable of ${name}`, () => own(m.key, () => importVar(m.key)));
    return v ? collectionOf(name, v) : null;
  };
  const asFigma = async (v, reach) => {
    if (Array.isArray(v)) { const out = []; for (const x of v) out.push(await asFigma(x, reach)); return out; }
    if (!v || typeof v !== 'object') return v;
    const { destination, variable, collection, mode, ...rest } = v, out = {};
    const lacks = (what) => { throw new Error(`${what} is not stated`); };
    if (/^(NODE|UPDATE_MEDIA_RUNTIME)$/.test(v.type) && destination === undefined) lacks('where it goes');
    if ((v.type === 'SET_VARIABLE' || (v.type === 'VARIABLE_ALIAS' && !rest.value)) && variable === undefined) lacks('the variable it names');
    if (v.type === 'SET_VARIABLE_MODE' && (collection === undefined || mode === undefined)) lacks('the mode it sets');
    for (const [k, x] of Object.entries(rest)) out[k] = await asFigma(x, reach);
    if (destination !== undefined) { const to = destination && await reach(destination); if (to && !to.node) throw new Error(to.why); out.destinationId = to && to.node.id; }
    if (variable !== undefined) { const x = variable && await V(variable); if (variable && !x) throw new Error(`the variable ${variable} is not reached`); out[v.type === 'VARIABLE_ALIAS' ? 'id' : 'variableId'] = x && x.id; }
    if (collection !== undefined) {
      const col = collection && await namedCollection(collection), m = col && (col.modes || []).filter((x) => x.name === mode);
      if (collection && !col) throw new Error(`the collection ${collection} is not reached`);
      if (mode && !(m && m.length === 1)) throw new Error(`${collection} has no one mode ${mode}`);
      out.variableCollectionId = col && col.id; out.variableModeId = mode && m[0].modeId;
    }
    return out;
  };
  // (each layer whose contract says it has no reaction, for a patch: an empty list on a new layer says nothing of it)
  const unreacted = [];
  for (const { node: root, anatomy, nodes } of comps) for (const [id, e] of Object.entries(anatomy)) {
    const n = nodes[id], who = e.name || id;
    if (e.reactions !== undefined) {
      const list = [];
      if (!n || n.removed) missing.say('undrawn', `${who}'s reactions (its layer is not one this drawing makes: not written)`);
      else if (!Array.isArray(e.reactions) && e.reactions !== P.cleared) missing.say('unstated', `${who}'s reactions (${e.reactions}: not written)`);
      else {
        if (e.reactions !== P.cleared) for (const r of e.reactions) {
          try { list.push(await asFigma(r, reachIn(root))); } catch (x) { if (gone() || (x && x.busy)) throw x; missing.say('refused', `${who}'s ${String((r.trigger || {}).type || 'untriggered').toLowerCase()} reaction (${String(x && x.message || x).split('\n')[0]}: left out)`); }
        }
        if (list.length || e.reactions === P.cleared) await tried(`${who}'s reactions`, async () => { await n.setReactionsAsync(list); return true; }, 'local');
        if (e.reactions === P.cleared) unreacted.push(n.id);
      }
    }
    // a paint switched off, put back unseen at its place in Figma's list of them all; `none` (P.cleared) drops the ones an
    // instance's component has. A layer on its colour style has the style's own
    if (e.hiddenFills !== undefined) {
      const what = `${who}'s paints switched off`;
      if (!n || n.removed) missing.say('undrawn', `${what} (its layer is not one this drawing makes: not drawn)`);
      else if (!Array.isArray(e.hiddenFills) && e.hiddenFills !== P.cleared) missing.say('unstated', `${what} (${e.hiddenFills}: not drawn)`);
      else if (!('fills' in n) || !Array.isArray(n.fills)) missing.say('no-figma-form', `${what} (it has no one list of paints: not drawn)`);
      else if (!n.fillStyleId) {
        const list = n.fills.filter((p) => p.visible !== false);
        for (const h of e.hiddenFills === P.cleared ? [] : [...e.hiddenFills].sort((x, y) => x.at - y.at)) {
          const [p] = await paints(h.paint, n, [n, 'fills'], reachIn(root));
          if (p) list.splice(h.at, 0, { ...p, visible: false });
        }
        await tried(what, async () => { if (list.some((p) => p.type === 'PATTERN')) await n.setFillsAsync(list); else n.fills = list; return true; }, 'local');
      }
    }
    // the children that stay while the rest scrolls are Figma's last ones, counted (numberOfFixedChildren); under an auto
    // layout it reads 0 whatever is written, and fixed ones that are not the last are said, never put in another order
    const held = Object.entries(anatomy).filter(([, c]) => c.parent === id);
    for (const [cid, c] of held) if (c.position === 'sticky') missing.say('no-figma-form', `${c.name || cid} (it sticks as its parent scrolls: the plugin API writes no such behaviour)`);
    const fixed = held.filter(([, c]) => c.position === 'fixed');
    if (!fixed.length) continue;
    const names = fixed.map(([cid, c]) => c.name || cid).join(', '), kept = fixed.map(([cid]) => nodes[cid]);
    if (!n || n.removed || !('numberOfFixedChildren' in n)) missing.say('no-figma-form', `${names} (fixed as its parent scrolls: its parent is no frame this drawing makes)`);
    else if (n.layoutMode !== 'NONE') missing.say('no-figma-form', `${names} (fixed as its parent scrolls: Figma keeps no fixed child in an auto layout)`);
    else if (n.children.slice(-kept.length).some((c) => !kept.includes(c))) missing.say('no-figma-form', `${names} (fixed as its parent scrolls: not the last of its layers, the only ones Figma fixes)`);
    else n.numberOfFixedChildren = kept.length;
  }
  // (a screen's slot samples taken out before the absolute layers are placed: taking them out later shrinks the frames
  // that hug them, and Figma moves no layer pinned to a bottom when a frame hugs smaller (a page's footer left
  // 900 px above its screen's end, live 2026-12-11))
  // a template drawn new takes the properties its screens set on their instances: a boolean shows the layer of its name
  // (a modal a template holds hidden, shown by the screens that open it), as the original template's did
  if (P.screen && P.screen.template && P.screen.props && set.type === 'COMPONENT' && !screenTarget) {
    for (const [name, x] of Object.entries(P.screen.props)) {
      if (x.type !== 'BOOLEAN') continue;
      try {
        // (only the layers the original bound it to: one by its name alone is a guess, so none known leaves it unbound, said)
        if (!Array.isArray(x.layers) || !x.layers.length) { missing.say('unstated', `${name} (a property its screens set: the template's layer it shows is not known, left unbound)`); continue; }
        const key = set.addComponentProperty(name, 'BOOLEAN', x.default);
        // (the layers the original template bound it to, by name and same-named sibling at each level (x.layers, read from
        // the screens file); where none is known, the one layer of the property's name)
        const byPath = (at) => { let n = set; for (const [nm, k] of at) n = n && (n.children || []).filter((c) => c.name === nm)[k] || null; return n; };
        const layers = x.layers.map(byPath);
        for (const layer of layers) if (layer) layer.componentPropertyReferences = { ...(layer.componentPropertyReferences || {}), visible: key };
        if (!layers.some(Boolean)) missing.say('undrawn', `${name} (a property its screens set: the layer it shows is not in the drawing)`);
      } catch (err) { missing.say('refused', `${name} (the template's property: ${String(err && err.message || err).split('\n')[0]})`); }
    }
  }
  for (const [c, slotName] of screenSamples) { try { if (!c.removed) c.remove(); } catch (err) { missing.say('refused', `${c.name} in ${slotName} (Figma would not take it out: ${String(err && err.message || err).split('\n')[0]}; left hidden)`); } }
  for (const [n, e] of toPlace) {
    if (!e.absolute || n.removed || !['FRAME', 'RECTANGLE', 'INSTANCE', 'ELLIPSE'].includes(n.type)) continue;
    const c = e.constraints || {}, up = frameOf(n), at = e.absolute;
    // (only an axis the contract stretches, and only where the drawing is off its size by under a hundredth: a larger
    // difference is the design's, a part that hugs or fills is sized by its layout)
    const want = (stretched, size, cur) => { if (!stretched) return cur; return Math.abs(size - cur) < 0.01 ? size : cur; };
    const w = want(c.horizontal === 'stretch' && at.end != null, up.width - at.x - (at.end ?? 0), n.width), h = want(c.vertical === 'stretch' && at.bottom != null, up.height - at.y - (at.bottom ?? 0), n.height);
    if (w > 0 && h > 0 && (Math.abs(w - n.width) > 0.0001 || Math.abs(h - n.height) > 0.0001)) {
      // (a resize by less than a thousandth is ignored, figma-fact:resize-ignores-a-thousandth: a layer left that far off is
      // taken a unit off first, then to its size)
      if (Math.abs(w - n.width) < 0.001 && Math.abs(h - n.height) < 0.001) n.resize(px(w) + 1, px(h) + 1);
      n.resize(px(w), px(h));
    }
  }
  for (const [n, [x, y]] of toPlace.filter(([n, e]) => e.absolute && !n.removed).map(([n, e]) => [n, placeOf(n, e)])) { n.x = x; n.y = y; }
  // in place: the finished drawing carried onto the screen's own frame, which keeps its id, page and place; the new
  // frame it was drawn in goes. The frame in place is never recorded as made, so no sweep can take it
  // a screen's pictures (a company's logo, a photo) are its content, as its texts are: the snapshot keeps only that one is
  // there (IMAGE:FILL), so each comes read over REST from the screens file (the contract's pictures: its place by name and which
  // same-named sibling at each level, its paints), put where the drawing agrees by place and name; one with no such place stays a row
  if (P.screen && Array.isArray(P.screen.pictures) && P.screen.pictures.length) {
    let put = 0;
    for (const pic of P.screen.pictures) {
      let n = set;
      for (const [name, k] of pic.at) n = n && (n.children || []).filter((c) => c.name === name)[k] || null;
      if (n && 'fills' in n) { try { n.fills = pic.fills; put++; } catch (x) { /* refused: a row */ } }
    }
    for (const m of [...missing]) if (/^an image fill/.test(m)) missing.delete(m);
    if (put < P.screen.pictures.length) missing.say('undrawn', `${P.screen.pictures.length - put} picture(s) with no place in the drawing`);
  }
  // a part's proportions locked, every size settled: Figma locks the ones the layer has (lockAspectRatio), so a layer
  // drawn at others than the contract's is said, never locked to them
  for (const c of comps) for (const [id, e] of Object.entries(c.anatomy)) {
    const n = e.targetAspectRatio ? c.nodes[id] : null; if (!n || n.removed) continue;
    if (e.targetAspectRatio === P.cleared) continue;
    const { x, y } = e.targetAspectRatio, has = n.targetAspectRatio;
    if (has && !apart(has.x * y / x, has.y)) continue;
    if (apart(n.width * y / x, n.height)) { missing.say('undrawn', `${e.name || id}'s aspect ratio ${x}:${y} (drawn ${n.width} by ${n.height}: not locked)`); continue; }
    try { n.lockAspectRatio(); } catch (err) { missing.say('refused', `${e.name || id}'s aspect ratio (${String(err && err.message || err).split('\n')[0]})`); }
  }
  for (const c of comps) if (c.libraryIds) c.libraryIds();
  if (screenTarget) {
    await screenInto(set, screenTarget); set.remove(); set = screenTarget;
  } else placed(set);
  // (on the drawn frame too, where whoever opens the file reads it; one Figma will not hold is said, and the answer has it whole)
  // (Figma's cap on one entry is 100 kB: a record over it keeps each row's count, its paths only in what the run returns)
  const record = (paths) => set.setSharedPluginData(DATA_NS, 'unstated', JSON.stringify(missing.unstated(paths)));
  try { try { record(true); } catch { record(false); } } catch (err) { missing.say('refused', `the record of its gaps on the drawn frame (${String((err && err.message) || err).split('\n')[0]})`, 'the set'); }
  return { unstated: missing.unstated(), set: set.id, parts: comps.map((c) => c.node.id), variants: comps.length, layout, props: Object.keys(set.componentPropertyDefinitions || {}), missing: [...missing], setOnly: [...missing].filter((m) => typeof m === 'string' && (m.startsWith(SET_LOOK) || m.startsWith(SET_UNARRANGED))), ...(handWords.length && { handWords: [...new Set(handWords)] }), ...(unreacted.length && { unreacted }) };
};

/* Each named component's variants, as the snapshot's specs met them: an
   instance records its main component ("Icon/check / Size=20") and its key,
   which imports without the library file open. */
export function variantKeys(dir, names, tails = [], specsOf = () => req('../snapshot/store.cjs').readSpecs(dir, { compact: true }), { own = false } = {}) {
  const out = {};
  const wanted = (n) => names.includes(n) || tails.includes(n.split('/').pop());
  const walk = (v) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    if (typeof v.instanceOf === 'string' && v.instanceOfKey) {
      // the set as every reader of `instanceOf` resolves it (graph.cjs nameOf), asked for by name or by its last
      // name, as a swap names it ("x" for Icon/x); the variant's name is what follows it
      const set = nameOf(v.instanceOf, wanted);
      if (wanted(set)) (out[set] = out[set] || {})[set === v.instanceOf ? set : v.instanceOf.slice(set.length + 3)] = v.instanceOfKey;
    }
    Object.values(v).forEach(walk);
  };
  const specs = names.length || tails.length ? specsOf() : [];
  for (const { spec } of specs) walk(spec);
  // (a component no other component of the library places, a select list a screen uses on its own: keyed by its own
  // stored spec, the key the library publishes it under, the set's or the lone component's; drawn as a frame before,
  // "not found in the library", 2026-12-11)
  // (a screen's only: a component drawing keeps the keys its library's components place, so its draw never moves)
  if (own) for (const { spec } of specs) if (spec && names.includes(spec.name) && spec.key && !out[spec.name]) out[spec.name] = { [spec.name]: spec.key };
  return out;
}

/* The library's own arrangement of a set, from its stored figma.json (snapshot 0.84.0 on): each variant's place in the
   set and the set's size, by the drawn variant's name (`names`, the plan's), matched by its sorted axis values. A
   drawing fact, not a contract one: it is how designers find a variant in the library, and code has no set to place,
   so it is read from the spec at draw time as the update in place keeps the library's set as it stands. null where
   the spec records no set or leaves any drawn variant unplaced (a contract from the editor, a value the library lacks):
   the plan's grid then places them all, never part on one arrangement and part on another. */
export function arrangementOf(stored, names) {
  if (!stored || !stored.set) return null;
  const axes = (n) => String(n).split(',').map((x) => x.trim()).filter((x) => x.includes('=')).sort().join(', ');
  // (a spec whose variants cannot be read, a broken delta, places nothing)
  let vs; try { vs = req('../snapshot/spec.cjs').resolve(stored).variants || []; } catch { return null; }
  // (and each variant's place among the set's own (the walk's order, the set's children): an auto layout set lays its
  // variants out in that order, whatever their places read as)
  const at = new Map(), nth = new Map();
  vs.forEach((v, i) => { if (v.place) { at.set(axes(v.name), v.place); nth.set(axes(v.name), i); } });
  const places = {}, order = {};
  for (const n of names) { const pl = at.get(axes(n)); if (!pl) return null; places[n] = pl; order[n] = nth.get(axes(n)); }
  const stroke = setStroke(stored.set, vs.filter((v) => v.place && !v.absolute && v.visible !== false));
  return { set: Object.keys(stroke).length ? { ...stored.set, ...stroke } : stored.set, places, order };
}

/* How a drawing strokes a set the library arranges (placeVariants' set look): the paint and dash are the drawing's own,
   the weight of each side, alignment and room in the layout the library's. Recorded by the walk from 0.108.0, read as
   Figma draws by them (spec.cjs strokeEffect: no room where it paints nothing). An older walk's auto layout set records
   none: a room its places keep round its variants is said, `strokeUnread`, never read as a stroke's weight (no-guess
   audit row 11: a weight "a stroke plausibly has" was a guess). Variants placed
   absolutely or hidden (`placed`, those in its flow) say nothing of it. A recorded weight's variables, `bound`, one a side.
   { stroke: { sides, align, bound, inLayout } } | { strokeUnread } | {} */
export function setStroke(set, placed) {
  if (!set) return {};
  const { drawsStroke, strokeEffect } = req('../snapshot/spec.cjs');
  if (['strokes', 'strokeSides', 'strokeAlign', 'strokesInLayout'].some((k) => k in set)) {
    const draws = drawsStroke(set);
    const bound = draws && (set.bindings || {}).strokeWeight;
    return { stroke: { ...(draws && { sides: set.strokeSides, align: set.strokeAlign }), ...(bound && { bound: [].concat(bound) }), inLayout: strokeEffect(set, 'strokesInLayout') === true } };
  }
  if ((set.layout !== 'HORIZONTAL' && set.layout !== 'VERTICAL') || !placed.length) return {};
  const [t, r, b, l] = set.pad || [0, 0, 0, 0], [h, v] = String(set.sizing || '').split('/');
  const lo = (k) => Math.min(...placed.map((p) => p.place[k])), hi = (k, d) => Math.max(...placed.map((p) => p.place[k] + (p[d] || 0)));
  const at = (x) => Math.round(x * 100) / 100;
  const sides = [...(h === 'HUG' ? [['start', lo('x') - l], ['end', set.w - r - hi('x', 'w')]] : []), ...(v === 'HUG' ? [['top', lo('y') - t], ['bottom', set.h - b - hi('y', 'h')]] : [])].map(([k, x]) => [k, at(x)]);
  if (!sides.length || sides.every(([, x]) => Math.abs(x) < 0.01)) return {};
  // (a room is no stroke's weight: an older walk's set says none, so the room is said and its stroke never inferred from
  // it, no-guess audit row 11)
  return { strokeUnread: `the room the library's set keeps round its variants (${sides.map(([k, x]) => `${k} ${x}`).join(', ')}), not read as its stroke: the walk before snapshot 0.108.0 records no set stroke (snapshot the library again)` };
}

/* Each variant at its place, in a set laid out by hand at the library's size: the plugin's own, written into its code.
   A set the library lays out itself (the walk records its auto layout beside its size, snapshot 0.102.0) is laid out so,
   its variants in the set's own order (arrangementOf's `order`), at its size and sizing, and a variant whose root fills fills
   it: by hand, a FILL variant could only be drawn FIXED (two components, 2026-11-30).
   Its sizing writes go past RUNTIME's setter, sizeAs, out of scope here, and are exempt by name in test-to-figma (report
   e8c8e429's review): Figma takes each here, the set an auto layout from the line above them (layoutMode HORIZONTAL or
   VERTICAL, a FIXED or a HUG on its own), each variant its child (a FILL under it). */
export const placeVariants = (set, comps, size) => {
  // (the layouts DRAWN_LAYOUTS names; any other, a grid, placed by hand at its size)
  if (size.layout !== 'HORIZONTAL' && size.layout !== 'VERTICAL') {
    set.layoutMode = 'NONE';
    for (const c of comps) { c.node.x = c.place.x; c.node.y = c.place.y; }
    set.resizeWithoutConstraints(size.w, size.h);
    return;
  }
  set.layoutMode = size.layout;
  const [t, r, b, l] = size.pad || [0, 0, 0, 0];
  set.paddingTop = t; set.paddingRight = r; set.paddingBottom = b; set.paddingLeft = l;
  set.itemSpacing = typeof size.gap === 'number' ? size.gap : 0;
  set.layoutWrap = size.wrap ? 'WRAP' : 'NO_WRAP';
  if (size.wrap && typeof size.crossGap === 'number') set.counterAxisSpacing = size.crossGap;
  if (size.align) { const [main, cross] = size.align.split('/'); set.primaryAxisAlignItems = main; set.counterAxisAlignItems = cross; }
  if (size.firstOnTop) set.itemReverseZIndex = true;
  // (in the set's own order, as the walk read its children: by place, a wrapping row centred or packed to its end read
  // out of order)
  [...comps].sort((p, q) => (p.order ?? 0) - (q.order ?? 0)).forEach((c, i) => set.insertChild(i, c.node));
  // fixed while it is resized, then its own sizing: resized while a side still hugged, Figma gave it its variants' size,
  // and FIXED after kept that (a set 100 wide for the library's 498); a side that hugs hugs again after
  const [h, v] = String(size.sizing || 'FIXED/FIXED').split('/');
  set.layoutSizingHorizontal = 'FIXED'; set.layoutSizingVertical = 'FIXED';
  set.resizeWithoutConstraints(size.w, size.h);
  set.layoutSizingHorizontal = h === 'HUG' ? 'HUG' : 'FIXED'; set.layoutSizingVertical = v === 'HUG' ? 'HUG' : 'FIXED';
  for (const c of comps) { if (c.anatomy.root.width === 'fill') c.node.layoutSizingHorizontal = 'FILL'; if (c.anatomy.root.height === 'fill') c.node.layoutSizingVertical = 'FILL'; }
};

/* The instances whose insides a contract keeps whole: derive lists an instance's layers that equal its component's
   own only where one of the component's layers is hidden there (a layer not listed is then hidden); elsewhere it keeps
   only the overrides, and a layer not listed is the component's own, showing. Told apart by trimming again: the insides
   lose a layer only where they were kept whole. */
export function keptWhole(anatomy, mains) {
  // derive's wholeIn, the one cut: a drawing draws the design, so the design's own equivalences (no reading's)
  return [...req('./derive.cjs').wholeIn(anatomy, mains)];
}

/* The layers derive cut as an instance's component's own (its `ownCut`, by the variant's name as groupsByName gives it),
   added to a plan's variants marked `own`: the drawing draws one only where the nearest instance above it is a box standing
   in for that component, which draws nothing of its own, so a part the design draws is drawn; where the component is
   placed it draws them. One the variant states is its own. Named as the plan names a part (its id's name where it
   carries none). A plan variant, drawn with every boolean shown (plan), takes derive's variant of its own name and each
   that differs from it only by booleans shown (true), as the drawing reads derive's whole and cut (wholeOf's shownAt);
   never one with a boolean off, whose layers no state shows beside those (a hint and a badge at once). A layer two of
   those cut differently is taken from none with every layer under it, and said (`ownClash`). */
const ownNorm = (n) => String(n).split(',').map((y) => y.trim()).sort().join(', ');
const ownPairs = (s) => Object.fromEntries(String(s).split(',').map((x) => x.trim()).filter(Boolean).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
const ownNamesOf = (p, v, ownParts) => {
  const here = ownPairs(v.name), bools = new Set((p.booleans || []).map((b) => b.figma));
  return Object.keys(ownParts || {}).filter((k) => {
    if (k === ownNorm(v.name)) return true;
    const w = ownPairs(k), extra = Object.keys(w).filter((a) => !(a in here));
    return extra.length > 0 && extra.every((a) => bools.has(a) && /^true$/i.test(w[a])) && Object.entries(here).every(([a, x]) => (w[a] ?? (p.axisDefaults || {})[a]) === x);
  });
};
export function withOwnParts(p, ownParts) {
  if (!ownParts) return p;
  return { ...p, variants: p.variants.map((v) => {
    const by = {}, clash = new Set();
    for (const k of ownNamesOf(p, v, ownParts)) for (const [id, e] of Object.entries(ownParts[k])) {
      if (id in v.anatomy) continue;
      if (id in by && JSON.stringify(by[id]) !== JSON.stringify(e)) clash.add(id); else by[id] = e;
    }
    // (with every layer under one: a part cut as a component's own with its parent gone is drawn nowhere, asked for nothing)
    const under = (id) => { for (let up = by[id] && by[id].parent; up; up = by[up] && by[up].parent) if (clash.has(up)) return true; return false; };
    for (const id of Object.keys(by).filter((x) => clash.has(x) || under(x))) delete by[id];
    return { ...v, anatomy: { ...v.anatomy, ...Object.fromEntries(Object.entries(by).map(([id, e]) => [id, { ...e, name: e.name ?? partName(id), own: true }])) }, ...(clash.size && { ownClash: [...clash] }) };
  }) };
}

/** derive's variants a component's own layers were cut in that no plan variant takes (one with a boolean off, or of
   values the plan draws none of), each with the layers of it no plan variant of the same values draws: drawn nowhere, so
   the drawing says so, never drops them unsaid. { name, ids } each. */
export const ownUnmatched = (p, ownParts) => {
  if (!ownParts) return [];
  const bools = new Set((p.booleans || []).map((b) => b.figma)), drawn = withOwnParts(p, ownParts);
  const valuesOf = (k) => Object.fromEntries(Object.entries(ownPairs(k)).filter(([a]) => !bools.has(a)));
  return Object.keys(ownParts).filter((k) => !p.variants.some((v) => ownNamesOf(p, v, { [k]: 1 }).length)).flatMap((k) => {
    const w = valuesOf(k), at = drawn.variants.find((v) => { const here = ownPairs(v.name); return Object.keys(w).every((a) => a in here) && Object.entries(here).every(([a, x]) => (w[a] ?? (p.axisDefaults || {})[a]) === x); });
    const ids = Object.keys(ownParts[k]).filter((id) => !(at && at.anatomy[id]));
    return ids.length ? [{ name: k, ids }] : [];
  });
};

/** Of the text styles and icons a walk records by name alone (`unkeyed`), those only a layer cut as a component's own
   needs, `own`: said where such a layer is drawn, never for a drawing that draws none (it draws them in a box alone). */
export function ownUnkeyed(unkeyed, bare) {
  const has = new Set([...bare.styles.map((n) => `text style ${n}`), ...bare.icons.map((n) => `icon ${n}`)]);
  return { unkeyed: unkeyed.filter((u) => has.has(u)), own: unkeyed.filter((u) => !has.has(u)) };
}
/* The plan as the plugin gets it: each distinct element once, a variant's anatomy its indices. */
/* The option of a placed component's variant axis `k` that shows an image where the code does: the settings'
   `imageVariant` for that component ([axis, option]; null, none) where they say; unsaid, none, and a Content axis with
   a photo or image option is said with the setting to add. Run in the drawing (pluginCode): { option, said }. */
export function imageOptionOf(k, options, given) {
  if (given === null) return { option: null };
  if (given) return { option: k === given[0] && options.includes(given[1]) ? given[1] : null };
  // (unsaid, none: an option is never taken for an image by its name, no-guess audit row 65)
  const imgs = /^content$/i.test(k) ? options.filter((o) => /photo|image/i.test(o)) : [];
  return imgs.length ? { option: null, said: `${k} has ${imgs.join(' and ')}, but no image variant is taken unsaid: say which in audit-settings variants.imageVariant` } : { option: null };
}
export function pluginCode(contract, keys, { before = '', after = '', failed = '', axisOrder = [], sizeAxis = null, imageVariant = null, mains = null, whole = null, cut = null, arrangement = null, screen = null } = {}) {
  const p = plan(contract, { axisOrder }), table = [], at = new Map();
  // the library's arrangement (arrangementOf) only where it places every variant drawn: else the grid places them all
  // (a set of one variant too, which the library spells as a set (P.asSet): its one variant at its place, the set at its
  // size; a single component has no set to arrange)
  const placed = arrangement && (p.variants.length > 1 || p.asSet) && p.variants.every((v) => arrangement.places[v.name]) ? arrangement : null;
  const norm = (n) => String(n).split(',').map((x) => x.trim()).sort().join(', ');
  const ref = (e) => { const j = JSON.stringify(e); if (!at.has(j)) { at.set(j, table.length); table.push(e); } return at.get(j); };
  // each swap's component by key where the library's walk found it (derive's swapKeys, given as keys.swapKeys: the part's
  // id → { prop: { value: key } }), on the part as `withKeys`, { prop: key }; the rest of the keys go to the drawing as given
  // (and each layer the library drew as a group in a variant, derive's groups given as keys.groups, by the variant's
  // name as the plan gives it: its part marked `group` there alone)
  // (and each frame the library holds on the legacy auto layout in a variant, derive's legacy given as keys.legacy, by the
  // variant's name likewise: its part marked `legacy` there alone, drawn from keys.legacySeeds, which go to the drawing)
  // (and what the library's walk recorded of each part's layer in a variant, derive's records given as keys.records by
  // the variant's name likewise: its node id, explicit modes by id, swaps by key and scale, on the part as `rec`; a part
  // two layers answer to with different records, null. A variant drawn with a boolean on that restyles, an axis of the
  // plan the library's variant has as a boolean, takes the one record whose pairs its own hold and whose other pairs are
  // those booleans' alone, as the library has it: that variant's component, its layers the same by id)
  const { swapKeys = null, groups = null, legacy = null, records = null, ownParts = null, ...K } = keys || {};
  const recordsFor = (v) => {
    if (!records) return null;
    if (records[norm(v.name)]) return records[norm(v.name)];
    const here = pairsOf(v.name), bools = new Set(Object.values(contract.props || {}).filter((q) => q && q.type === 'boolean' && q.figma).map((q) => q.figma));
    const hits = Object.keys(records).filter((k) => { const w = pairsOf(k); return Object.entries(w).every(([a, x]) => here[a] === x) && Object.keys(here).every((a) => a in w || bools.has(a)); });
    return hits.length === 1 ? records[hits[0]] : null;
  };
  const keyed = (id, e, v) => {
    const rs = recordsFor(v);
    if (rs && id in rs) e = { ...e, rec: rs[id] };
    if (groups && (groups[norm(v.name)] || []).includes(id) && e.kind === 'container') e = { ...e, group: true };
    if (legacy && (legacy[norm(v.name)] || []).includes(id) && e.kind === 'container' && !e.group) e = { ...e, legacy: true };
    const s = swapKeys && swapKeys[id];
    if (!s || !e.with) return e;
    // (and why none was found where derive says, `$unkeyed`: the swap is drawn by name, and says so)
    if (typeof s.$unkeyed === 'string') return { ...e, swapUnkeyed: s.$unkeyed };
    const w = Object.fromEntries(Object.entries(e.with).map(([k, v]) => [k, typeof v === 'string' && s[k] && typeof s[k] === 'object' ? s[k][v] : null]).filter(([, key]) => key));
    return Object.keys(w).length ? { ...e, withKeys: w } : e;
  };
  // the size axis by the library's settings' name (sizeAxis), carried to the drawing; none named, no variant is picked by size
  // (and the variant a placed component takes where the code shows an image, `Axis=Option`, where the settings say)
  // the instances each variant keeps whole: derive's found, by each `when` it read (`whole`, its pairs as Axis=Value),
  // the variant's own and every boolean's on at its axes (an entry's unsaid axes at their defaults), since a variant is
  // drawn with every boolean on; none of them read, the drawing's own cut (keptWhole). 2026-12-02: a sidebar's menus,
  // each shown by a boolean and kept whole there, read under the variant's own name alone, drew their component's five
  // samples where the design held three and two
  const pairsOf = (s) => Object.fromEntries(String(s).split(',').map((x) => x.trim()).filter(Boolean).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
  const booleanNames = new Set(p.booleans.map((b) => b.figma));
  const wholeOf = (v) => {
    // (a screen keeps no instance whole: its walk leaves out what an instance shows unchanged, a text its props set
    // among it, so a layer it does not list is the instance's own, shown, never hidden: job cards drew empty, 2026-12-11)
    // (an empty list, not none: none reads as every instance kept whole, wholeAt)
    // (but a screen's template instance (a component the screens file holds, `_`-named) is kept whole: the template holds
    // every layer its screens show, and each screen shows its own and hides the rest by hand, as the original was built;
    // a library instance inside it stays cut to what the screen lists)
    if (screen) {
      const an = v.anatomy || {}, tmpl = Object.keys(an).filter((k) => an[k].kind === 'instance' && hiddenFromPublishing(String(an[k].component || '')));
      return { whole: tmpl, cut: Object.keys(an).filter((k) => an[k].kind === 'instance' && !tmpl.includes(k) && tmpl.some((t) => k.startsWith(`${t}/`))) };
    }
    const own = whole && whole[norm(v.name)], here = pairsOf(v.name);
    const shownAt = whole ? Object.keys(whole).filter((k) => { const w = pairsOf(k), extra = Object.keys(w).filter((a) => !(a in here));
      return extra.length > 0 && extra.every((a) => booleanNames.has(a) && /^true$/i.test(w[a])) && Object.entries(here).every(([a, x]) => (w[a] ?? p.axisDefaults[a]) === x); }) : [];
    const shown = shownAt.flatMap((k) => whole[k]);
    const base = own || (mains ? keptWhole(v.anatomy, mains) : null);
    if (!base && !shown.length) return {};
    const kept = [...new Set([...(base || []), ...shown])];
    // (and the instances nested in one kept whole that derive cut to their overrides at their own turn: derive's `cut`,
    // by the same names as `whole`, never guessed here with mains (the drawing's resolve more components than derive's).
    // A layer under one the contract does not list is that component's own, showing, as anywhere else. Not one kept whole
    // itself, nor one the contract keeps open (its layers listed as walked). Only where derive read this variant: the
    // drawing's own cut (keptWhole) says nothing of what is nested, so all under one kept whole stays held to its list.
    // 2026-12-02: a sidebar's menu, kept whole, had its items' label, texts and check hidden, each item cut to its avatar)
    const cutHere = own && cut ? [...new Set([norm(v.name), ...shownAt].flatMap((k) => cut[k] || []))]
      .filter((k) => !kept.includes(k) && v.anatomy[k] && v.anatomy[k].kind === 'instance' && !v.anatomy[k].open) : [];
    return { whole: kept, ...(cutHere.length && { cut: cutHere }) };
  };
  const pOwn = withOwnParts(p, ownParts);
  const packed = { ...p, ...(screen && { screen: { ...screen, name: contract.component, ...(Array.isArray(contract.pictures) && { pictures: contract.pictures }), ...(contract.screenPage && { page: contract.screenPage }), ...(contract.templateProps && { props: contract.templateProps }) }, frameProps: req('./figma-nodes.json').types.FRAME.props }), weights: req('../tokens/dtcg.js').WEIGHTS, sizeAxis, ...(!screen && contract.figma && typeof contract.figma.id === 'string' && { figmaId: contract.figma.id, ...(contract.figma.key && { figmaKey: contract.figma.key }) }), turned: [...turnedParts(contract)], elements: table, ...(placed && { setSize: placed.set }), variants: p.variants.map((v, i) => ({ name: v.name, cell: v.cell, ...(placed && { place: placed.places[v.name], order: placed.order[v.name] }), ...wholeOf(v), anatomy: Object.fromEntries(Object.entries(pOwn.variants[i].anatomy).map(([id, e]) => [id, ref(keyed(id, e, v))])), ...(pOwn.variants[i].ownClash && { ownClash: pOwn.variants[i].ownClash }) })), ...(ownUnmatched(p, ownParts).length && { ownUnmatched: ownUnmatched(p, ownParts) }) };
  // the image variant of each component placed, [axis, option] (null, none), as its library states it for that
  // component (projects.cjs forComponent); one it leaves unsaid is not listed
  if (imageVariant) {
    const shown = Object.entries(Object.fromEntries(table.filter((e) => e.kind === 'instance' && e.component).map((e) => [e.component, req('../snapshot/projects.cjs').forComponent(imageVariant, e.component)])))
      .filter(([, v]) => v !== undefined);
    // (each an `Axis=Option` or null, else refused naming the setting: never a crash in the plugin, nor an entry that picks nothing)
    const bad = shown.filter(([, v]) => v !== null && !(typeof v === 'string' && /^[^=]+=[^=]+$/.test(v)));
    if (bad.length) throw new Error(`audit-settings variants.imageVariant: ${bad.map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(', ')}, each must be "Axis=Option" or null`);
    if (shown.length) packed.imageVariants = Object.fromEntries(shown.map(([k, v]) => [k, v && v.split('=').map((x) => x.trim())]));
  }
  // a layer hidden inside an instance is one to draw and match too: the snapshot's walk, run in the same plugin
  // before (the update's live read, the audit), leaves Figma skipping them
  return `figma.skipInvisibleInstanceChildren = false;\n${DEADLINES}\nconst DATA_NS = ${DQ};\n${before}const P = ${JSON.stringify(packed)}; for (const v of P.variants) for (const id in v.anatomy) v.anatomy[id] = P.elements[v.anatomy[id]];\nconst parseColour = ${parseColour.toString()};
const variantValues = ${variantValues.toString()};
const layerPaths = ${req('../snapshot/spec.cjs').layerPaths.toString()};
const imageOptionOf = ${imageOptionOf.toString()};
const bareProp = ${bareProp.toString()};
const dashedFor = ${dashedFor.toString()};
${propKeyFor.toString()}
${axisWord.toString()}
${variantFor.toString()}
${addNamed.toString()}
${makeProps.toString()}
${pairProps.toString()}
const styleIdsOf = ${styleIdsOf.toString()};
const resetOverridesOf = ${resetOverridesOf.toString()};
const fontsUnder = ${fontsUnder.toString()};
const DRAWING_PAGE = ${JSON.stringify(DRAWING_PAGE)}, IMPORT_WAIT = ${IMPORT_WAIT};
const SET_LOOK = ${JSON.stringify(SET_LOOK)}, SET_UNARRANGED = ${JSON.stringify(SET_UNARRANGED)};
const drawnPageOf = ${drawnPageOf.toString()};
const COLOUR_FUNCTION = ${COLOUR_FUNCTION};
const clearedLook = ${clearedLook.toString()};
const trackSizes = ${trackSizes.toString()};
const faceFor = ${faceFor.toString()};
const FAMILY_KEYWORD = ${FAMILY_KEYWORD};
const familyNamed = ${familyNamed.toString()};
const typeRead = ${typeRead.toString()};
const blendLook = ${blendLook.toString()};
const GAP_KINDS = ${JSON.stringify(GAP_KINDS)};
const gapList = ${gapList.toString()};
const shownInside = ${shownInside.toString()};
const keyMatches = ${keyMatches.toString()};
const hiddenFromPublishing = ${hiddenFromPublishing.toString()};
const sizingAxes = ${sizingAxes.toString()};
const placeVariants = ${placeVariants.toString()};
let __res; try { __res = await (${RUNTIME.toString()})(P, ${JSON.stringify(K)}${before ? ', __page, typeof __given !== \'undefined\' ? __given : [], typeof __started !== \'undefined\' ? __started : globalThis.__drawingStarted' : ''});\n${after}} catch (e) { if (e && e.busy && typeof __drop !== 'undefined') await __drop(); ${failed} if (e && e.busy) return { refused: e.message, unanswered: [e.busy] }; throw e; }\nreturn __res;`;
}

/* The names a plan needs keys for: its text styles and icons. */
/* A value names a variable where it has a group (Colour/Primary) or is one of the project's variables by name (a
   library whose variables sit at the top of their collection: "layer-hover (contextual)"); anything else is a literal,
   a CSS colour function among them, whose "/" is its alpha. */
// (a CSS colour function's "/" sets its alpha: rgb(0 0 0 / 0.5) is a colour, never a group, 2026-12-11; the drawing's
// RUNTIME is given it too, so the plugin code takes a value for a variable by the same rule)
// (a name the snapshot's tokens hold, and only that: a string holding "/" is not taken for a token's name, no-guess audit
// row 62)
export const varNamer = (names = []) => { const known = new Set(names); return (t) => typeof t === 'string' && known.has(t); };

/* A colour style or stroke a placed instance clears (`none`, rules.mjs CLEARED, passed as `cleared`): its strokes emptied
   here; `detach` where it holds a style still, which the drawing detaches with the other styles at the end; `handled`, the
   ones said cleared, so nothing else draws them. Written into the plugin code. */
/* A text's typography, read: the one reader of a part's or a run's (`x`), which holds a style's name, `literal …` (rules.mjs
   typeValue), or an object of its fields (derive.cjs textBindings). `key`, the name or value it goes by (null: none stated);
   `style`, the style it names; `own`, a text held to values of its own; `values`, those values (family, size, weight,
   style, lineHeight, italic, axes; one a token names as { token }), null where the words hold none; `fields`, read from an
   object; `bound`, each text field a token names, [field, token], its spacings among them. A family or a style name is
   a token only as { token }; a size, a weight, a line height or a spacing, whose values are numbers, by its plain name too.
   A family is the font's own name (rules.mjs familyNamed). Runs in Figma too (pluginCode), so it names nothing outside itself but that. Tested by test-to-figma.mjs. */
export function typeRead(x, weights = null) {
  const t = x && x.typography, number = /^-?(\d+\.?\d*|\.\d+)(px|%)?$/, held = (v) => (v && typeof v === 'object' ? v : typeof v === 'string' && v !== 'auto' && !number.test(v) ? { token: v } : v);
  const pairs = (o) => Object.entries(o).filter(([, v]) => v && typeof v === 'object' && typeof v.token === 'string').map(([f, v]) => [f, v.token]);
  const spaced = pairs({ letterSpacing: held(x && x.letterSpacing), paragraphSpacing: held(x && x.paragraphSpacing), paragraphIndent: held(x && x.paragraphIndent) });
  if (t && typeof t === 'object') {
    const size = held(t.fontSize), weight = weights && typeof t.fontWeight === 'string' && weights[t.fontWeight] != null ? t.fontWeight : held(t.fontWeight), lineHeight = held(t.lineHeight);
    return { key: JSON.stringify(t), style: null, own: true, fields: true, values: { family: familyNamed(t.fontFamily), size, weight, style: t.fontStyle, lineHeight, italic: t.italic === true, axes: t.variationSettings || null },
      bound: [...pairs({ fontFamily: t.fontFamily, fontStyle: t.fontStyle, fontWeight: weight, fontSize: size, lineHeight }), ...spaced] };
  }
  if (typeof t !== 'string' || !t) return { key: null, style: null, own: false, fields: false, values: null, bound: spaced };
  const own = /^(literal|mixed)\b/.test(t), m = /^literal (\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?) ([a-z]+)( italic)?(?: (.+))?$/.exec(t);
  const values = m && m[5] && (!weights || weights[m[3]] != null) ? { family: familyNamed(m[5]), size: +m[1], weight: m[3], lineHeight: +m[2], italic: !!m[4], axes: null } : null;
  return { key: t, style: own ? null : t, own, fields: false, values, bound: spaced };
}
/* A family's face for a weight and slant, from the fonts Figma lists (listAvailableFontsAsync's { fontName }): the one whose
   style names that weight as the token build reads one (`weights`, dtcg.js WEIGHTS: `Semi Bold`, `SemiBold` and `DemiBold`
   alike, a bare `Italic` regular; of several, the one the weight's own word names) and is italic or oblique exactly when asked; null where the family lists none. Runs in
   Figma too (pluginCode), so it names nothing outside itself. Tested by test-to-figma.mjs. */
export function faceFor(listed, family, weight, italic, weights) {
  const slanted = (s) => /italic|oblique/i.test(s), word = (s) => s.replace(/italic|oblique/ig, '').replace(/[\s_-]+/g, '').toLowerCase() || 'regular';
  // (the face whose style is the weight's own word first, Extra Bold for extrabold where Ultra Bold weighs the same)
  const same = listed.map((f) => f.fontName).filter((f) => f.family === family && slanted(f.style) === italic && weights[word(f.style)] != null && weights[word(f.style)] === weights[weight]);
  // (of several of the weight none of which its word names, none: which face is not stated, no-guess audit row 63)
  const hit = same.find((f) => word(f.style) === word(weight)) || (same.length === 1 ? same[0] : null);
  return hit ? { family: hit.family, style: hit.style } : null;
}
/* A grid's tracks as Figma is written them and as two are compared: a track that hugs reads back with a value of 1 and,
   written with one, is kept FIXED at it, so it goes without; a share with none stated is 1
   (figma-fact:grid-hug-track-written-with-no-value). The drawing's and the patch's, written into the plugin code. */
export const trackSizes = (ts) => ts.map((t) => ({ type: t.type, ...(t.type !== 'HUG' && (typeof t.value === 'number' ? { value: t.value } : t.type === 'FLEX' && { value: 1 })) }));
export const clearedLook = (n, e, cleared) => {
  const handled = { fill: e.fillStyle === cleared, stroke: e.border === cleared };
  if (handled.stroke && 'strokes' in n && n.strokes.length) n.strokes = [];
  return { handled, detach: handled.fill && 'fillStyleId' in n && !!n.fillStyleId };
};

/* A layer the contract keeps inside a placed instance (`n`, its element `e`): listed, it was shown where it was read,
   as the walk skips a hidden one there, so it is shown where its component hides it (a handle's state layer). One a
   boolean of this component shows (`shownBy`) cannot be linked to it inside an instance, so it takes that boolean's
   default as drawn (`booleans`, the plan's); one Figma will not show is said in `missing`. Written into the plugin code. */
export const shownInside = (n, e, booleans, missing) => {
  const b = e.shownBy ? (booleans || []).find((x) => x.figma === e.shownBy || (e.shownKey && x.key === e.shownKey)) : null;
  const want = b ? b.default !== false : true;
  if (n.visible === want) return;
  try { n.visible = want; } catch (err) { missing.say('refused', `${e.name || n.name} (its visibility: ${err && err.message})`); }
};

/* A layer's blend mode, where the contract says one and it differs, in the plugin API's own words (BlendMode): `none`
   (rules.mjs CLEARED, over its component's mode) is PASS_THROUGH, any other word that mode, `normal` NORMAL. Written into
   the plugin code. */
export const blendLook = (n, e) => {
  if (!e.blend || !('blendMode' in n)) return;
  const want = e.blend === 'none' ? 'PASS_THROUGH' : e.blend.toUpperCase().replace(/-/g, '_');
  if (n.blendMode !== want) n.blendMode = want;
};

/* The first line of what a refusal says. Sent into Figma by its source. */
export const reasonOf = (err) => String((err && err.message) || err).split('\n')[0];

/* A text's ranges given their library text styles back, where a swap left only its fills (report 9ab420f0): `wants` is
   [[words, [[start, end, styleKey, decoration]]]], each on every text of the current page that reads exactly those words,
   since a range is a place in them. Each style is imported by key once; one that does not import is said and its ranges
   left as drawn, never another style put in its place. The style first, then the decoration (null: as the style has it).
   Each failure is said with Figma's reason. An import is waited for as the drawing's is (IMPORT_WAIT), its silence said;
   a style in `hidden` (hiddenStyleKeys) is never asked for, as the drawing's importStyle refuses it. Runs in Figma
   (rangeStylesSource), so it names nothing outside itself but the gap list, the deadline and the wait written in with it. */
export const rangeStyles = async (figma, wants, hidden) => {
  const missing = gapList(() => 'the page'), styles = new Map();
  for (const key of new Set(wants.flatMap(([, rs]) => rs.map((r) => r[2]).filter(Boolean)))) {
    if (hidden.includes(key)) { missing.say('unreached', `text style ${key} (binds a variable hidden from publishing, so its import never answers: its ranges left as drawn)`); continue; }
    try { const late = {}, st = await __bounded(figma.importStyleByKeyAsync(key), IMPORT_WAIT, late); if (st === late) missing.say('unreached', `text style ${key} (no answer: its ranges left as drawn)`); else if (st && st.type === 'TEXT') styles.set(key, st); else missing.say('unreached', `text style ${key} (not a text style: its ranges left as drawn)`); } catch (err) { missing.say('unreached', `text style ${key} (${reasonOf(err)}: its ranges left as drawn)`); }
  }
  // (a font or a style that never answers is said and its range left, half a minute at most as a drawing's font: RUNTIME's WAITS)
  const inTime = async (p) => { const none = {}; if (await __bounded(p, 30000, none) === none) throw new Error('no answer'); };
  const texts = figma.currentPage.findAllWithCriteria({ types: ['TEXT'] });
  let applied = 0;
  for (const [words, all] of wants) {
    const inWords = ([start, end]) => Number.isInteger(start) && Number.isInteger(end) && start >= 0 && start < end && end <= words.length;
    for (const [start, end] of all.filter((r) => !inWords(r))) missing.say('refused', `range ${start}-${end} of "${words.slice(0, 40)}" (outside its words: not set)`, words.slice(0, 40));
    const ranges = all.filter(inWords);
    const hits = texts.filter((n) => !n.removed && n.characters === words);
    if (!hits.length) { missing.say('unreached', `no text on the page reads "${words.slice(0, 40)}" (its ranges not set)`); continue; }
    for (const n of hits) for (const [start, end, key, decoration] of ranges) {
      // (a range whose style did not import is left whole as drawn, its decoration too: said above)
      const st = key ? styles.get(key) : null;
      if ((key && !st) || (!st && !decoration)) continue;
      try {
        if (st) { await inTime(figma.loadFontAsync(st.fontName)); await inTime(n.setRangeTextStyleIdAsync(start, end, st.id)); }
        if (decoration) { for (const f of n.getRangeAllFontNames(start, end)) await inTime(figma.loadFontAsync(f)); n.setRangeTextDecoration(start, end, decoration); }
        applied++;
      } catch (err) { missing.say('refused', `range ${start}-${end} of ${n.id} (${reasonOf(err)})`, n.id); }
    }
  }
  return { applied, missing: [...missing], unstated: missing.unstated() };
};
/* rangeStyles as a plugin runs it: the bridge or the cloud, by the route figma-route chooses (figma-standard rule 63).
   `tokenFile` the library's stored tokens, which say the styles the bridge must not import; none for the cloud, which
   answers their import. */
export const rangeStylesSource = (wants, tokenFile) => `${DEADLINES}\nconst reasonOf = ${reasonOf}; const IMPORT_WAIT = ${IMPORT_WAIT}; const GAP_KINDS = ${JSON.stringify(GAP_KINDS)}; const gapList = ${gapList.toString()}; return (${rangeStyles.toString()})(figma, ${JSON.stringify(wants)}, ${JSON.stringify(hiddenStyleKeys(tokenFile, wants.flatMap(([, rs]) => rs.map((r) => r[2]))))});`;

/* The styles a layer uses, any kind of layer: its text style, effect, fill and stroke styles, a text's per run where
   they are mixed. One reading for both walks that look for them, the drawing's own-file scan (RUNTIME) and the library
   lookup (LOOKUP), written into each one's plugin code. */
/* Whether a layer sits on a page of drawings, never the library's: the page named with the round trip's prefix
   (DRAWING_PAGE, payload.cjs) or one whose record of drawings it holds. One reading for the drawing's own-file scan
   (RUNTIME) and the library lookup (LOOKUP), written into each one's plugin code with DRAWING_PAGE. */
export const drawnPageOf = (n) => { while (n && n.type !== 'PAGE') n = n.parent; return !!n && ((typeof n.name === 'string' && n.name.startsWith(DRAWING_PAGE)) || !!((n.getSharedPluginData && n.getSharedPluginData(DATA_NS, 'drawings')) || (() => { try { return n.getPluginData('drawings'); } catch (e) { return ''; } })())); };
export const styleIdsOf = (n) => {
  const out = [];
  for (const f of ['textStyleId', 'effectStyleId', 'fillStyleId', 'strokeStyleId']) {
    if (!(f in n) || (f === 'textStyleId' && n.type !== 'TEXT')) continue;
    if (typeof n[f] === 'string') { if (n[f]) out.push(n[f]); }
    else if (n.type === 'TEXT' && (f === 'textStyleId' || f === 'fillStyleId')) for (const seg of n.getStyledTextSegments([f])) if (seg[f]) out.push(seg[f]);
  }
  return out;
};

/* Each colour style's colour as the snapshot records it, in the contract's words: its paints, a colour clear in every
   mode left out (derive leaves a fill that paints nothing out, the style kept alone). The drawing sets a style only where
   this equals the part's colour: one edited since is drawn as its colour and said, never the style's old colour. */
export function styleColours(tokenFile, names) {
  const clear = (c) => { const x = parseColour(String(c)); return !!x && x[3] < 0.5 / 255; };
  const modes = (n) => { const vs = Object.values((tokenFile && tokenFile.collections) || {}).flatMap((col) => Object.values(col.values || {}).filter((m) => m && Object.hasOwn(m, n)).map((m) => m[n])); return vs.length ? vs : [n]; };
  return Object.fromEntries(((tokenFile && tokenFile.paintStyles) || []).filter((x) => names.includes(x.name))
    .map((x) => [x.name, (x.paints || []).map((q) => (q.type === 'SOLID' ? q.color : q.type === 'IMAGE' ? 'IMAGE' : q)).filter((c) => !(typeof c === 'string' && modes(c).every(clear)))]));
}

/* Each wanted text style's font as the snapshot records it (tokens textStyles: its family, and its face as `weight`,
   Figma's fontName.style): the font the drawing loads where a lent style's copy withholds its own (a symbol where the
   font is) and no text using it says one. { name: { family, style } }, by the style's name, which a lent copy keeps where
   its key can be another. Of two styles of one name, the entry whose key the drawing imports (`styles`, storeKeys' name →
   key); with none chosen, the font they agree on, and none where they disagree; a style recorded with no family is left
   out. Left out, the drawing says it rather than guess. */
export function styleFontsOf(tokenFile, names, styles = {}) {
  const out = {}, fontOf = (x) => (typeof x.family === 'string' && x.family && typeof x.weight === 'string' && x.weight ? { family: x.family, style: x.weight } : null);
  for (const name of names) {
    const all = ((tokenFile && tokenFile.textStyles) || []).filter((x) => x.name === name), chosen = all.find((x) => styles[name] && x.key === styles[name]);
    const fonts = chosen ? [fontOf(chosen)] : all.map(fontOf);
    if (fonts.length && fonts.every((f) => f && JSON.stringify(f) === JSON.stringify(fonts[0]))) out[name] = fonts[0];
  }
  return out;
}

/* A text with no style that binds its typography to variables on the layer (a family, a weight: snapshot 0.96.0's
   `collections`, each name with the collection it came from): each name's field, the one text field its variable's
   scopes name (tokens `scopes`), its key in that collection and the collection. { name: { field, key, collection } };
   field null where the scopes name no text field, several, or all (ALL_SCOPES), which the drawing says rather than guess
   from the name. A
   name the part paints or strokes with is its colour, bound as one; a styled text takes its variables from its style. */
const TEXT_SCOPES = { FONT_FAMILY: 'fontFamily', FONT_STYLE: 'fontStyle', FONT_WEIGHT: 'fontWeight', FONT_SIZE: 'fontSize', LINE_HEIGHT: 'lineHeight', LETTER_SPACING: 'letterSpacing', PARAGRAPH_SPACING: 'paragraphSpacing', PARAGRAPH_INDENT: 'paragraphIndent' };
export function textVarsOf(p, tokenFile) {
  const cols = (tokenFile && tokenFile.collections) || {}, out = {};
  const said = (x) => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(said) : []);
  for (const e of p.variants.flatMap((v) => Object.values(v.anatomy))) {
    if (e.kind !== 'text' || !typeRead(e).own) continue;
    const own = new Set(said({ ...e, collections: null }));
    for (const [name, from] of Object.entries(e.collections || {})) {
      const col = typeof from === 'string' && cols[from], scopes = col && (col.scopes || {})[name];
      if (own.has(name) || !Array.isArray(scopes) || out[name]) continue;
      const fields = [...new Set(scopes.map((s) => (s === 'ALL_SCOPES' ? '*' : TEXT_SCOPES[s])).filter(Boolean))];
      out[name] = { field: fields.length === 1 && fields[0] !== '*' ? fields[0] : null, key: (col.keys || {})[name] || null, collection: from };
    }
  }
  return out;
}

/* Each token's own value, for where its variable cannot be bound: `{ name: value }`, read in the collection the layers the
   plan `p` draws bind it in; one they do not settle, or the library's `set` binds too (its walk records no collection),
   is left out, never drawn as another collection's (toolkit-standard §D 15). Tested by test-to-figma.mjs. */
export function drawnValues(tokenFile, names, mode, p, set) {
  const { valueOf, homesOf } = req('../snapshot/tokens.cjs');
  const from = homesOf(...p.variants.map(({ anatomy }) => ({ anatomy })), { anatomy: { set: { set } } });
  return Object.fromEntries(names.map((n) => [n, valueOf(tokenFile, n, mode, from(n))]).filter(([, v]) => v != null));
}

/* What a drawing wants from the library, by name. `mains` (derive's byComponentName over the library) types each placed
   instance's props: a value is a swap's component only for a prop its main types as a swap (instance); a text's words or
   a variant's value is no component, and looked up as one it was said unfound and keyed by any set of that last name
   (2026-12-02). An instance whose main the library does not hold keeps every word as a possible swap, drawn by name. */
export function needs(p, isVar = varNamer(), mains = null, set = null) {
  const els = p.variants.flatMap((v) => Object.values(v.anatomy));
  const swapsOf = (e) => {
    const m = mains && e.kind === 'instance' && e.component ? mains(e.component, e.key || null) : null;
    const typed = m && Object.entries(m.props || {}).filter(([, q]) => q && q.type === 'instance').map(([pk, q]) => q.figma || pk), names = figmaNames(m && m.props);
    return Object.entries(e.with || {}).filter(([k, v]) => typeof v === 'string' && (!typed || typed.includes(propNamed(names, k, true)))).map(([, v]) => v);
  };
  const vars = new Set();
  for (const e of els) for (const t of [...[e.background, e.color, e.border && e.border.color, ...(Array.isArray(e.hiddenFills) ? e.hiddenFills.map((h) => h.paint) : []), ...(e.styledTextSegments || e.colorRanges || []).map((r) => r.color)].flat().flatMap((p) => (p && p.stops ? p.stops.map((st) => st.color) : [p && p.color ? p.color : p])), ...[].concat((e.border && e.border.width) || []), ...[].concat(e.radius ?? []), e.opacity, e.visible, e.layout && e.layout.gap, e.layout && e.layout.crossGap, e.layout && e.layout.grid && e.layout.grid.rowGap, e.layout && e.layout.grid && e.layout.grid.columnGap, ...Object.values((e.layout && e.layout.padding) || {}), ...Object.values(e.padding || {}), ...Object.values(e.bound || {}), ...((e.shadow && e.shadow.layers) || []).flatMap((l) => [l.color, l.secondaryColor, l.x, l.y, l.blur, l.spread]), e.width, e.height, e.minWidth, e.maxWidth, e.minHeight, e.maxHeight, ...[e, ...(e.styledTextSegments || [])].flatMap((x) => typeRead(x).bound.map(([, n]) => n))].flat()) if (isVar(t)) vars.add(t);
  // (and the variables the library's set binds its stroke's weight to, as arrangementOf gives the set: setStroke's `bound`)
  for (const t of ((set && set.stroke) || {}).bound || []) if (isVar(t)) vars.add(t);
  for (const t of (set && set.strokes) || []) if (isVar(t)) vars.add(t);
  // (and the set's own fills and the variables its own fields bind, as a walk from 0.135.0 records them)
  for (const t of [...((set && set.fills) || []), ...Object.values((set && set.bindings) || {}).flat()]) if (isVar(t)) vars.add(t);
  // (and each variable a reaction sets or reads)
  const namedIn = (v) => { if (!v || typeof v !== 'object') return; if (typeof v.variable === 'string') vars.add(v.variable); Object.values(v).forEach(namedIn); };
  for (const e of els) namedIn(e.reactions);
  // (and each name a part binds from the collection it says, `collection\0name`: a name two collections hold)
  const held = [...new Set(els.flatMap((e) => Object.entries(e.collections || {}).filter(([n, c]) => typeof c === 'string' && vars.has(n)).map(([n, c]) => `${c}\0${n}`)))];
  return { held, styles: [...new Set(els.flatMap((e) => [e, ...(e.styledTextSegments || [])]).map((x) => typeRead(x).key).filter((k) => k && !k.startsWith('{')))], icons: [...new Set(els.map((e) => e.asset).filter(Boolean))], vars: [...vars], components: [...new Set(els.filter((e) => e.kind === 'instance' && e.component).map((e) => e.component))], swaps: [...new Set(els.flatMap(swapsOf))], effects: [...new Set(els.map((e) => e.shadow).filter((x) => x && x !== CLEARED && !/\(/.test(x)))], fillStyles: [...new Set(els.flatMap((e) => [e.fillStyle, e.border && e.border.strokeStyle, ...(e.styledTextSegments || e.colorRanges || []).map((r) => r.fillStyle)]).filter((x) => x && x !== CLEARED))] };
}

/** Each mode axis's collections, as the drawing sets a layer's mode on them: { axis: [{ collection, key, name, names }] },
 *  `key` (and `name`) one variable of the collection, imported to reach it (one hidden from publishing cannot be, but
 *  in the library's own file, `ownFile`, it is taken from the file; never one of another library's collection, whose
 *  hidden variable the desktop app never answers for, holding every import after it: atlassian's Icon color helper), `names` its modes by the contract's spelling. */
export function modeSets(tokenFile, { ownFile = false } = {}) {
  const MODES = createRequire(import.meta.url)('../tokens/modes.cjs');
  const cols = Object.entries((tokenFile && tokenFile.collections) || {});
  return Object.fromEntries(MODES.axesOfTokens(tokenFile).map((a) => [a.key, cols.filter(([n]) => (a.names || []).includes(n) || a.members.includes(MODES.slug(n)))
    .map(([n, col]) => { const ks = Object.entries(col.keys || {}), [name, key] = ks.find(([v]) => !(col.hidden || []).includes(v)) || (ownFile && !col.remote && ks[0]) || []; return { collection: n, key, ...(name && { name }), names: Object.fromEntries((col.modes || []).map((m) => [MODES.slug(m), m])) }; })
    ]));
}

/* In the library file: the keys of the text styles, icons and icon container
   named, found where the library uses them (a text node in that style, an
   instance of that icon), since a style or icon another library owns is not
   among this file's own. Passed to the service's /exec. Each name takes the first layer that carries it in the file's
   order, whatever else is wanted, so one walk over a run's every want (lookupWants) finds each component's own keys
   (keptFor). */
export const LOOKUP = async (want) => {
  await __pages();
  const styles = {}, icons = {}, vars = {}, sets = {}, swaps = {}, fillStyles = {}, ambiguous = [];
  let container = null;
  // a variable's key from what the library's own layers are bound to (listing a library's variables hung)
  const ids = new Set();
  const collectIds = (v) => { if (!v) return; if (Array.isArray(v)) v.forEach(collectIds); else if (typeof v === 'object') { if (v.type === 'VARIABLE_ALIAS' && v.id) ids.add(v.id); else Object.values(v).forEach(collectIds); } };
  if (want.vars && want.vars.length) {
    for (const n of figma.root.findAll((x) => x.type === 'COMPONENT' || x.type === 'FRAME' || x.type === 'TEXT' || x.type === 'INSTANCE' || x.type === 'VECTOR')) {
      collectIds(n.boundVariables);
      if (Array.isArray(n.fills)) for (const f of n.fills) collectIds(f.boundVariables);
      if (Array.isArray(n.strokes)) for (const f of n.strokes) collectIds(f.boundVariables);
    }
    for (const v of await __asked(Promise.all([...ids].map((id) => figma.variables.getVariableByIdAsync(id))), 'the variables the layers are bound to')) if (v && want.vars.includes(v.name) && !vars[v.name]) vars[v.name] = v.key;
  }
  // a colour style's key: the file's own by name, then one lent by another library where a layer here paints with it
  if (want.fillStyles && want.fillStyles.length) {
    // (two of one name keyed by neither: which one is not stated, no-guess audit row 58)
    const localPaints = (await __asked(figma.getLocalPaintStylesAsync(), 'the paint styles of the file')).filter((ps) => want.fillStyles.includes(ps.name));
    for (const ps of localPaints) if (localPaints.filter((x) => x.name === ps.name).length === 1) fillStyles[ps.name] = ps.key; else fillStyles[ps.name] = fillStyles[ps.name] === undefined ? null : fillStyles[ps.name];
    for (const k of Object.keys(fillStyles)) if (fillStyles[k] === null) { delete fillStyles[k]; ambiguous.push(`fillStyles ${k}`); }
    // (every layer of the file, any kind, read as the drawing reads a layer's styles: styleIdsOf)
    // (every lent style of a wanted name over the whole file, so two of one name key neither: no first met, no-guess audit
    // row 58; each style read once)
    const seen = new Set(), lentKeys = new Map(), open = want.fillStyles.filter((x) => !fillStyles[x] && !ambiguous.includes(`fillStyles ${x}`));
    for (const n of open.length ? figma.root.findAll(() => true) : []) {
      for (const id of styleIdsOf(n)) {
        if (seen.has(id)) continue;
        seen.add(id);
        const st = await __asked(figma.getStyleByIdAsync(id), 'a paint style');
        if (st && st.type === 'PAINT' && open.includes(st.name)) lentKeys.set(st.name, new Set([...(lentKeys.get(st.name) || []), st.key]));
      }
    }
    for (const [nm, ks] of lentKeys) { if (ks.size === 1) fillStyles[nm] = [...ks][0]; else ambiguous.push(`fillStyles ${nm}`); }
  }
  // (a set on a page of drawings is a drawing, never the library's: drawn again, its key is gone, and an import of it
  // never answers; never taken as a swap's set, the Icon container or a component's set)
  const drawn = drawnPageOf;
  // a swap's value no instance in the snapshot carries the key of (a toggle's sun, set by its prop alone): its set
  // (one name two sets answer to keys neither, said: no-guess audit row 58)
  if (want.swaps && want.swaps.length) {
    const hits = figma.root.findAllWithCriteria({ types: ['COMPONENT_SET'] }).filter((n) => want.swaps.some((t) => n.name === t || n.name.endsWith('/' + t)) && !drawn(n));
    // (by the value wanted: `A/Close` and `B/Close` both answer to Close, so neither is keyed for it)
    for (const t of want.swaps) { const its = hits.filter((n) => n.name === t || n.name.endsWith('/' + t)); if (new Set(its.map((n) => n.key)).size > 1) { if (!ambiguous.includes(`swaps ${t}`)) ambiguous.push(`swaps ${t}`); } else if (its.length) swaps[its[0].name] = its[0].key; }
  }
  // (where in this walk each was found, so a run's one walk hands a component only what its own walk, which stops
  // sooner, would have reached: keptFor)
  const atStyles = {}, atIcons = {}, atSets = {};
  let atContainer;
  let i = -1;
  for (const n of figma.root.findAllWithCriteria({ types: ['TEXT', 'INSTANCE', 'COMPONENT_SET'] })) {
    i++;
    if (n.type === 'COMPONENT_SET' && n.name === want.container && !container && !drawn(n)) { container = n.key; atContainer = i; }
    if ((n.type === 'COMPONENT_SET') && (want.components || []).includes(n.name) && !sets[n.name] && !drawn(n)) { sets[n.name] = n.key; atSets[n.name] = i; }
    if (n.type === 'TEXT' && typeof n.textStyleId === 'string' && n.textStyleId) { const st = await __asked(figma.getStyleByIdAsync(n.textStyleId), 'a text style'); if (st && want.styles.includes(st.name) && !styles[st.name]) { styles[st.name] = st.key; atStyles[st.name] = i; } }
    if (n.type === 'INSTANCE' && want.icons.length) { const mc = await __asked(n.getMainComponentAsync(), 'the main component of an instance'); if (mc && want.icons.includes(mc.name) && !icons[mc.name]) { icons[mc.name] = mc.key; atIcons[mc.name] = i; } }
    if (container && Object.keys(styles).length === want.styles.length && Object.keys(icons).length === want.icons.length) break;
  }
  return { styles, icons, iconContainer: container, vars, sets, swaps, fillStyles, at: { styles: atStyles, icons: atIcons, sets: atSets, ...(atContainer !== undefined && { container: atContainer }) }, ...(ambiguous.length && { ambiguous }) };
};

const LISTS = ['styles', 'fillStyles', 'icons', 'vars', 'components', 'swaps'];
/* What a drawing takes from the project's settings (libraryOf's): the library file, its Icon container, the mode its
   code is compared in (code.parity's first tier), and its axis order and size axis. A Figma reading is keyed on them
   (eval.mjs figmaInputs). */
export const drawSettings = ({ libKey = null, lib = {} } = {}) => ({ libKey: libKey || null, iconContainer: ((lib || {}).draw || {}).iconContainer || null,
  mode: ((((lib || {}).code || {}).parity || {}).tiers || [])[0] || null, axisOrder: ((lib || {}).tokens || {}).axisOrder || [], sizeAxis: ((lib || {}).tokens || {}).sizeAxis || null,
  ...(((lib || {}).tokens || {}).imageVariant && { imageVariant: lib.tokens.imageVariant }) });
/* A run's wants, every component's in one: each list's names once; the icon container is the library's, one for all. */
export const lookupWants = (wants) => ({ ...Object.fromEntries(LISTS.map((k) => [k, [...new Set(wants.flatMap((w) => w[k] || []))]])), container: (wants.find((w) => w.container) || {}).container || null });
/* The lookup's code as it is sent: run in the library file by a plugin, or over its REST answer in Node (rest-lookup.mjs),
   the one LOOKUP either way. */
export const lookupSource = (missing, ms = 60000) => `${waiting(ms)}
const DATA_NS = ${DQ};\nconst styleIdsOf = ${styleIdsOf.toString()};\nconst DRAWING_PAGE = ${JSON.stringify(DRAWING_PAGE)};\nconst drawnPageOf = ${drawnPageOf.toString()};\nreturn (${LOOKUP.toString()})(${JSON.stringify(missing)});`;
/* Where the lookup runs: a plugin runs only in the file drawn into (`into`), so the library's own file, drawn into, is
   asked through it (`plugin()`); any other library file is read over REST (`rest()`), read-only, published or not, and
   where REST cannot read it the lookup is refused, named, never opened with a plugin: a library another file is drawn
   from may be the project's production file (2026-12-11). */
export async function libraryLookup({ into, libKey, rest, plugin }) {
  if (libKey && into === libKey) { try { return await plugin(); } catch (e) { throw new Error(`the library file (${libKey}) is not open with the Desktop Bridge: ${e.message.split('\n')[0]}`); } }
  try { return await rest(); } catch (e) { throw Object.assign(new Error(`no plugin is run in the library file ${libKey}, which is not the file drawn into${into ? ` (${into})` : ''}, and its lookup over REST failed: ${e.message.split('\n')[0]}`), { refused: true }); }
}
/* Whether a run's lookup was made for everything this component wants. */
export const covers = (run, want) => (run.container || null) === (want.container || null) && LISTS.every((k) => (want[k] || []).every((n) => (run[k] || []).includes(n)));
/* What LOOKUP would have found for this component alone, from what it found for the run: its names only, and of the
   sets only those before where its own walk stops (the icon container and every style and icon it wants found; the
   other walks never stop short of a name they want). */
export const keptFor = (found, want) => {
  const pick = (o, names) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => (names || []).includes(k)));
  const at = found.at || {}, reached = [at.container, ...(want.styles || []).map((n) => (at.styles || {})[n]), ...(want.icons || []).map((n) => (at.icons || {})[n])];
  const stop = found.iconContainer && want.container && reached.every((x) => typeof x === 'number') ? Math.max(...reached) : Infinity;
  return { styles: pick(found.styles, want.styles), icons: pick(found.icons, want.icons), iconContainer: found.iconContainer, vars: pick(found.vars, want.vars), sets: Object.fromEntries(Object.entries(pick(found.sets, want.components)).filter(([n]) => ((at.sets || {})[n] ?? -1) <= stop)),
    swaps: Object.fromEntries(Object.entries(found.swaps || {}).filter(([n]) => (want.swaps || []).some((t) => n === t || n.endsWith('/' + t)))), fillStyles: pick(found.fillStyles, want.fillStyles),
    // (and the names of its own the library file answers twice to, as its own lookup says them)
    ...((amb) => (amb.length ? { ambiguous: amb } : {}))((found.ambiguous || []).filter((a) => { const [k, ...rest] = a.split(' '), nm = rest.join(' '); return (want[k] || []).includes(nm); })) };
};

/* What a component's stored spec says by id and key, for a drawing that looks nothing up by name (no-guess audit rows 4,
   55, 57, 58): `idsRecorded`, whether its walk recorded node ids at all (snapshot 0.135.0 on gives every layer one, each
   variant's root among them; an older walk none, and a drawing then refuses what it would take by id, saying retake at
   0.135.0); `varTable`, each variable the drawing wants by its name in the spec's table (the walk's `variables`: id, key
   and collection id, a list where two variables share the name), each entry's collection named where the tokens hold
   that id once; `swapDefaults`, each instance swap property's default as the walk records it (id, key, set key,
   variant); `collections`, each collection a layer's recorded modes name by id: its key, and a key of one of its
   variables to reach it from another file (the component's own binding first, else one the tokens hold of it, sorted;
   the collection reached is held to the key before a mode is set, so which variable reaches it decides nothing). */
export function byIds(stored, tokenFile, want = {}, textVars = {}) {
  // (a spec that cannot be resolved refuses the drawing, said with why: never read from its base tree alone)
  let spec; try { spec = req('../snapshot/spec.cjs').resolve(structuredClone(stored)); } catch (e) { throw new Error(`${(stored && stored.name) || 'a component'}: not drawn, its stored spec could not be resolved (${String((e && e.message) || e).split('\n')[0]})`); }
  const vs = spec.variants || [], roots = vs.length ? vs : spec.default ? [spec.default] : [];
  if (!roots.length || !roots.every((v) => typeof v.id === 'string')) return { idsRecorded: false };
  const cols = Object.entries((tokenFile && tokenFile.collections) || {});
  const colOf = (cid) => { const hit = cols.filter(([, c]) => c.id === cid || (c.copies || []).includes(cid)); return hit.length === 1 ? hit[0] : null; };
  const table = (stored && stored.variables) || {};
  const names = new Set([...(want.vars || []), ...(want.held || []).map((h) => String(h).split('\0')[1]), ...Object.keys(textVars || {})]);
  const varTable = {};
  for (const n of names) if (table[n]) varTable[n] = [].concat(table[n]).map((x) => { const c = colOf(x.collectionId); return { ...x, collection: c ? c[0] : null }; });
  const cids = new Set();
  const look = (n) => { if (!n || typeof n !== 'object') return; if (n.modeIds && typeof n.modeIds === 'object') for (const cid of Object.keys(n.modeIds)) cids.add(cid); for (const c of n.children || []) look(c); };
  for (const r of roots) look(r);
  const collections = {};
  for (const cid of cids) {
    const c = colOf(cid), own = c && c[1].id === cid ? c[1] : null;
    // (never one hidden from publishing, which no other file imports: the tokens' hidden names of the collection)
    const hiddenKeys = new Set(cols.flatMap(([, col]) => (col.hidden || []).map((nm) => (col.keys || {})[nm]).filter(Boolean)));
    const bound = Object.values(table).flatMap((x) => [].concat(x)).filter((x) => x.collectionId === cid && x.key && !hiddenKeys.has(x.key)).map((x) => x.key).sort();
    const held = own ? Object.entries(own.keys || {}).filter(([n]) => !(own.hidden || []).includes(n)).map(([, k]) => k).sort() : [];
    collections[cid] = { key: own && own.key ? own.key : null, via: bound[0] || held[0] || null };
  }
  return { idsRecorded: true, varTable, ...(stored.swapDefaults && { swapDefaults: stored.swapDefaults }), collections };
}

/* What the stored snapshot keys for a drawing's wants (its text styles from plugin 0.51.0 on, its variables from 0.52.0
   on, each placed component's variants as an instance's `instanceOfKey` met them), and what is left to look up in the
   library file (`missing`, LOOKUP's want): one reading for a drawing and for its run's lookup. */
export function storeKeys(want, tokenFile, components, container = null, specsOf = undefined, { screen = false } = {}) {
  // (a name the tokens give two styles of distinct keys keys neither: which one is not stated, never the last listed,
  // no-guess audit row 58; it is looked up no further, and said by the drawing as not found)
  const once = (xs) => { const by = new Map(); for (const x of xs) by.set(x.name, [...new Set([...(by.get(x.name) || []), x.key])]); return Object.fromEntries([...by].filter(([, ks]) => ks.length === 1).map(([n, [k]]) => [n, k])); };
  const twice = (xs) => { const by = new Map(); for (const x of xs) by.set(x.name, new Set([...(by.get(x.name) || []), x.key])); return [...by].filter(([, ks]) => ks.size > 1).map(([n]) => n); };
  const styleList = (tokenFile.textStyles || []).filter((x) => x.key && want.styles.includes(x.name));
  const styles = once(styleList);
  const vars = {};
  for (const col of Object.values(tokenFile.collections || {})) for (const [n, k] of Object.entries(col.keys || {})) if (want.vars.includes(n) && !vars[n]) vars[n] = k;
  // (a name a part binds from a named collection, where that collection's variable is another than the one by name)
  // (or one key two collections of the tokens both hold: the file then holds a copy of it in each, told apart by their collection)
  const shared = (n, k) => Object.values(tokenFile.collections || {}).filter((col) => ((col || {}).keys || {})[n] === k).length > 1;
  const held = Object.fromEntries((want.held || []).map((h) => { const [c, n] = h.split('\0'), k = (((tokenFile.collections || {})[c] || {}).keys || {})[n]; return k && (k !== vars[n] || shared(n, k)) ? [h, k] : null; }).filter(Boolean));
  const variants = variantKeys(components, want.components, want.swaps, specsOf, { own: screen });
  return { styles, vars, held, variants, ambiguous: twice(styleList).map((n) => `styles ${n}`), missing: { styles: want.styles.filter((n) => !styles[n] && !twice(styleList).includes(n)), fillStyles: want.fillStyles, icons: want.icons, container, vars: want.vars.filter((n) => !vars[n]), components: want.components,
    swaps: (want.swaps || []).filter((t) => !Object.keys(variants).some((n) => n === t || n.endsWith('/' + t))) } };
}

/* The plugin data key a drawing marks a node with while it is made and not yet placed (RUNTIME's unplaced, which spells it
   out: a function run in Figma imports nothing). */
export const MADE = 'to-figma-made';
/* A file's pages, each one loaded, as one wait. */
const LOAD_PAGES = `(async () => { try { await figma.loadAllPagesAsync(); } catch (e) { for (const p of figma.root.children) await p.loadAsync(); } })()`;
/* A deadline inside Figma that a minimised Figma still keeps. Its timer alone stalls there: a font load given 30 s
   waited 543 s and lost its component, Figma minimised (2026-12-07). Each wait is also kept in globalThis.__due, and
   the runner's HEARD beat, a message every few seconds that a minimised Figma still delivers, ends every one overdue
   (globalThis.__wake). Defined once a file, so each call's code and HEARD share it. __bounded(p, ms, late) is `p`'s
   answer, or `late` where none came in `ms`; the deadline goes with the answer, its timer and its place in __due:
   left running, each read answered at once kept a timer for up to a minute after the drawing was done (2026-12-23). */
export const DEADLINES = `if (!globalThis.__bounded) {
  globalThis.__due = globalThis.__due || [];
  globalThis.__wake = () => { const now = Date.now(); globalThis.__due = globalThis.__due.filter((d) => (d.at <= now ? (d.end(), false) : true)); };
  const drop = (d) => { clearTimeout(d.timer); globalThis.__due = globalThis.__due.filter((x) => x !== d); };
  const due = (ms) => { const d = { at: Date.now() + ms }; d.ended = new Promise((end) => { d.end = end; }); globalThis.__due.push(d); d.timer = setTimeout(() => { drop(d); d.end(); }, ms); return d; };
  globalThis.__after = (ms) => due(ms).ended;
  globalThis.__bounded = async (p, ms, late) => { const d = due(ms); try { return await Promise.race([p, d.ended.then(() => late)]); } finally { drop(d); } };
}
const __after = globalThis.__after, __bounded = globalThis.__bounded;`;
/* The waits of a call that is no drawing (a lookup, a read back, the records adopted), `ms` the time the call is given:
   __asked(p, what) is `p`'s answer, or, once 5 s of that time are left, an error that names what did not answer and says it
   timed out, as the call's own time running out does (busyRead), so nothing is left running in Figma after the caller gave
   up. __late(e): whether `e` is that error. __pages(): the pages of the file, loaded. */
const waiting = (ms) => `${DEADLINES}
const __end = Date.now() + ${ms - 5000}, __late = (e) => !!e && e.late === true;
const __asked = async (p, what) => { const none = {}, r = await __bounded(p, Math.max(0, __end - Date.now()), none); if (r === none) throw Object.assign(new Error(what + ' timed out: no answer from Figma'), { late: true }); return r; };
const __pages = () => __asked(${LOAD_PAGES}, 'the pages of the file');`;
/* The migration of what this tool recorded in the Desktop Bridge plugin's private plugin data (before the records moved to
   shared plugin data, 2026-12-04), which only the bridge reads, to shared, which Figma's cloud reads too: run through
   the bridge (eval.mjs --adopt-legacy). Copies, never moves, and only where the shared one is empty: each page's
   `drawings` record, each page child's MADE marker, the file's owner claim. Nothing else is read or written, no name
   is matched, and a second run copies nothing. Returns { owner, pages, nodes } (what it copied). */
export const ADOPT = `${waiting(120000)}
await __pages();
const NS = ${DQ};
const copy = (node, key) => { if (node.getSharedPluginData(NS, key)) return 0; let v = ''; try { v = node.getPluginData(key); } catch (e) { v = ''; } if (!v) return 0; node.setSharedPluginData(NS, key, v); return 1; };
const out = { owner: copy(figma.root, 'round-trip-project'), pages: 0, nodes: 0 };
for (const pg of figma.root.children) { out.pages += copy(pg, 'drawings'); for (const n of pg.children) out.nodes += copy(n, ${JSON.stringify(MADE)}); }
return out;`;
/* A file's pages loaded, a minute at most, before anything is changed or claimed: a silence refuses the drawing or the update. */
const PAGES_LOADED = `{ const none = {}, pages = ${LOAD_PAGES}; if (await __bounded(pages, 60000, none) === none) return { refused: 'Figma busy: refused at the pages of the file; nothing was changed', unanswered: ['the pages of the file (no answer: Figma busy)'] }; }`;
/* A file with no owner claim the cloud can read, that holds a page with content and no shared record of drawings: where
   the claim and the records would be private ones (drawn before they moved) the cloud cannot see, so it would claim the
   file and refuse each page as a person's. Decided by that absence alone, never by names: the pages' names that hold
   content with no shared record, or none. A page the host will not load is counted too (named "(not loaded)"): what it holds is unknown, so the file is never claimed over it. */
export const UNRECORDED = `${waiting(60000)}
const __u = []; for (const pg of figma.root.children) { try { await __asked(pg.loadAsync(), 'a page of the file'); } catch (e) { if (__late(e)) throw e; __u.push(pg.name + ' (not loaded)'); continue; } if (pg.children.length && !pg.getSharedPluginData(${DQ}, 'drawings')) __u.push(pg.name); }`;
/* Where a drawing goes: a page of the component's own name in the scratch file,
   made if missing and put in alphabetical order, at 0,0, so nothing on another page is touched. The page records
   the drawings this tool made, by node id (a copy someone makes keeps the
   name, never the id), and anything on it this tool did not draw refuses the
   run. The last drawing of the component is replaced only once the new one
   is drawn; one an instance in this file still uses is kept, renamed as
   superseded. Instances in other files are not visible from here, so one that is published, or not known to be
   unpublished (PUBLISHED), is neither removed nor superseded: the drawing is refused. */
/* What Figma says of a set's publishing, asked before anything of it is removed or superseded: null where it answers
   UNPUBLISHED, else its status, the error or the silence in words, each taken as published. A variant is asked by its set:
   its own status reads UNPUBLISHED in a published one (figma-fact:variant-status-reads-unpublished). A minute at most, as
   the reads before a drawing. `__redrawn` is the refusal: a set drawn again is another component
   (figma-fact:same-name-redraw-is-a-new-component), what uses the old one stays on it
   (figma-fact:instance-stays-on-deleted-main), and an update in place keeps its keys and what instances override
   (figma-fact:edit-in-place-keeps-keys, figma-fact:publish-keeps-keys, figma-fact:accepted-update-keeps-overrides). */
const PUBLISHED = `const __published = async (set) => { const s = await __bounded(Promise.resolve().then(() => set.getPublishStatusAsync()).catch((e) => 'not read, ' + (e && e.message || e)), 60000, 'no answer'); return s === 'UNPUBLISHED' ? null : String(s); };
  const __redrawn = (set, status) => ({ refused: set.name + ' (' + set.id + ') is published, or not known to be unpublished (publish status: ' + status + '), and is left as it is: a set drawn again is a new component with a new key, so files that use this one are never offered it as an update and stay on the old one. To go on: ' + (/^(no answer|not read)/.test(status) ? 'Figma did not say whether it is published, so first draw again to ask once more; else ' : '') + 'update this set in place, with --patch ' + set.id + ', which files using it are offered once the library is published; or, if no file needs it, unpublish it in Figma or delete it there, then draw again', ...(status === 'no answer' && { unanswered: ['the publish status of ' + set.name + ' (no answer: Figma busy)'] }) });`;
export const BEFORE = (name, token = null) => `${PAGES_LOADED}
  // one drawing at a time in the file, asked before any page is made or shown: a run the runner gave up on goes on in
  // Figma, and two at once tangled the record. A run is alive while it beats (each Figma call it makes); one silent
  // past the claim's lapse (cloud-draw.mjs) is taken as stalled. The token is taken at once, so no run starts between the asking and the taking
  const __beat = Math.max(+figma.root.getSharedPluginData(${DQ}, 'to-figma-beat') || 0, +${PRIVATE('figma.root', 'to-figma-beat')} || 0);
  const __running = Math.max(+figma.root.getSharedPluginData(${DQ}, 'to-figma-running') || 0, +${PRIVATE('figma.root', 'to-figma-running')} || 0);
  if (__running && Date.now() - Math.max(__beat, __running) < ${LAPSE}) return { refused: 'another drawing is still running in this file (last heard ' + Math.round((Date.now() - Math.max(__beat, __running)) / 1000) + ' s ago); wait for it' };
  // this run's token: a stalled run that wakes after a newer one began finds the token changed and records nothing
  const __token = ${token === null ? 'Date.now()' : Number(token)}; figma.root.setSharedPluginData(${DQ}, 'to-figma-running', String(__token));
  // where it is, for the runner (the drawing's own steps follow, RUNTIME's step)
  const __step = (what) => { if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') !== String(__token)) return; figma.root.setSharedPluginData(${DQ}, 'to-figma-step', new Date().toISOString().slice(11, 19) + ' ' + what); figma.root.setSharedPluginData(${DQ}, 'to-figma-beat', String(Date.now())); };
  __step('its page and its record, before the drawing');
  // a read of the file's own before the drawing, a minute at most, inside the claim's lapse (so no other drawing
  // takes the file for a stalled one): its answer, __SILENT, or __FAIL where Figma refused it (never taken for a node
  // that is gone: a drawing whose read failed stays recorded, neither removed nor forgotten)
  const __SILENT = {}, __FAIL = {};
  const __within = (p) => __bounded(Promise.resolve(p).catch(() => __FAIL), 60000, __SILENT);
  // each node of a list, asked at once and bounded as one (one refused is __FAIL, never its siblings' failure)
  const __nodes = (ids) => __within(Promise.all(ids.map((id) => figma.getNodeByIdAsync(id).catch(() => __FAIL))));
  ${PUBLISHED}
  // one node, bounded: the node, null where it is gone, undefined where Figma left it unanswered or refused it
  const __node = async (id) => { const n = await __within(figma.getNodeByIdAsync(id)); return n === __SILENT || n === __FAIL ? undefined : n; };
  // one left unanswered refuses the drawing, Figma busy, as a read of the drawing's does (RUNTIME's breaker): nothing
  // was changed, and the runner's unanswered line says what
  const __release = () => { if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') === String(__token)) figma.root.setSharedPluginData(${DQ}, 'to-figma-running', ''); };
  // (a run a newer one took over while it waited is refused as that, never as Figma busy: the token is the newer run's;
  // one this run gave back itself, FAILED's, is no newer run)
  const __busy = (what) => { const by = figma.root.getSharedPluginData(${DQ}, 'to-figma-running'); if (by && by !== String(__token)) return { refused: 'a newer drawing began while this one waited on Figma; nothing was changed' }; __release(); return { refused: 'Figma busy: refused at ' + what, unanswered: [what + ' (no answer: Figma busy)'] }; };
  // whether a drawing is in use: its components' instances asked twenty at a time, each batch a minute at most; true,
  // false, null where Figma left a batch unanswered or a newer run took the file over (never false: a run taken over
  // removes nothing), undefined where Figma refused one (the drawing is then neither removed nor taken as used: a
  // silence or a loss ends the asking for the run, a refusal only this drawing's)
  const __inUse = async (d) => {
    const cs = d.type === 'COMPONENT' ? [d] : d.findAll((x) => x.type === 'COMPONENT');
    for (let i = 0; i < cs.length; i += 20) {
      // (a run a newer one took over asks nothing more: its answer would change nothing)
      if (__lost()) return null;
      __step('the instances of ' + d.name + ', ' + (i + 1) + ' to ' + Math.min(i + 20, cs.length) + ' of ' + cs.length);
      const n = await __within(Promise.all(cs.slice(i, i + 20).map((c) => c.getInstancesAsync().then((xs) => xs.length))));
      if (n === __FAIL) return undefined;
      if (!n || n === __SILENT) return null;
      if (n.some((x) => x > 0)) return true;
    }
    return false;
  };
  // each component on a page of its own name, put after the last page whose name comes before it
  let __page = figma.root.children.find((p) => p.name === ${JSON.stringify(name)});
  if (!__page) { __page = figma.createPage(); __page.name = ${JSON.stringify(name)}; const __before = figma.root.children.filter((p) => p !== __page && p.name.localeCompare(${JSON.stringify(name)}, 'en') < 0 /* the locale pinned, as compareNames (tools/shared/output.mjs) pins it: this runs in Figma, which cannot import it */).pop(); figma.root.insertChild(__before ? figma.root.children.indexOf(__before) + 1 : 0, __page); }
  if (await __bounded(figma.setCurrentPageAsync(__page), 60000, __SILENT) === __SILENT) return __busy('the page it is drawn on');
  // (a page recorded before the record moved to shared plugin data, 2026-12-04, read from its private one once:
  // only the bridge holds that, and the next write moves it)
  const __rec = JSON.parse(__page.getSharedPluginData(${DQ}, 'drawings') || ${PRIVATE('__page', 'drawings')} || '{"by":{},"all":[]}');
  const __lost = () => figma.root.getSharedPluginData(${DQ}, 'to-figma-running') !== String(__token);
  // the record holds only drawings that still exist, once each
  __rec.all = [...new Set(__rec.all)];
  __step('its record, the drawings it names');
  { const ns = await __nodes(__rec.all.map((x) => x.replace(/^(kept|unsure):/, ''))); if (ns === __SILENT) return __busy("its page's record of drawings"); if (Array.isArray(ns)) __rec.all = __rec.all.filter((x, i) => ns[i]); }
  for (const [k, v] of Object.entries(__rec.by)) if (!__rec.all.includes(v)) delete __rec.by[k];
  // a drawing that failed partway: recorded when it began, finished by none, so cleared
  { const ids = __rec.all.filter((x) => !Object.values(__rec.by).includes(x) && !/^(kept|unsure):/.test(x)), ns = await __nodes(ids);
    if (ns === __SILENT) return __busy('a drawing that failed partway');
    if (__lost()) return { refused: 'a newer drawing began while this one cleared a failed one; nothing was changed' };
    // (one whose read Figma refused stays recorded, for the next drawing to sweep)
    const kept = Array.isArray(ns) ? ids.filter((x, i) => ns[i] === __FAIL) : ids;
    if (Array.isArray(ns)) for (const n of ns) if (n && n !== __FAIL && !n.removed) n.remove();
    __rec.all = __rec.all.filter((x) => Object.values(__rec.by).includes(x) || /^(kept|unsure):/.test(x) || kept.includes(x)); }
  // a superseded drawing, kept as in use (kept:) or its use left unanswered (unsure:): asked again by its recorded id,
  // removed once it has no instances, so superseded drawings never pile up; the first batch Figma leaves silent ends the asking for
  // this run (one wait at most), and a run a newer one took over from while it waited changes nothing; one whose read
  // Figma refuses is left as it is, and the rest still asked
  for (const x of __rec.all.filter((y) => /^(kept|unsure):/.test(y))) {
    const id = x.replace(/^(kept|unsure):/, ''), n = await __within(figma.getNodeByIdAsync(id)), used = n === __SILENT ? null : n === __FAIL ? undefined : n ? await __inUse(n) : false;
    if (__lost()) return { refused: 'a newer drawing began while this one asked about its superseded drawings; nothing was changed' };
    if (used === null) break;
    if (used === undefined) continue;
    if (used === false) {
      const status = n && await __published(n);
      if (__lost()) return { refused: 'a newer drawing began while this one asked about its superseded drawings; nothing was changed' };
      // (published, or not known to be unpublished: left where it stands and recorded still, as nothing of this drawing
      // goes over it; one Figma leaves unanswered ends the asking, as above)
      if (status === 'no answer') break;
      if (status) continue;
      if (n) n.remove(); __rec.all = __rec.all.filter((y) => y !== x);
    } else __rec.all = __rec.all.map((y) => (y === x ? 'kept:' + id : y));
  }
  // an instance of one of this tool's drawings, placed to look at it, is a person's and stays; anything else refuses
  const __mine = (id) => __rec.all.includes(id) || __rec.all.includes('kept:' + id) || __rec.all.includes('unsure:' + id);
  // a node a drawing made and never placed, left by a run stopped first (RUNTIME's unplaced: marked with its own id, which
  // a copy someone makes does not keep), is this tool's: swept, never refused, whatever its record says
  for (const n of __page.children.filter((x) => !__mine(x.id) && ((x.getSharedPluginData && x.getSharedPluginData(${DQ}, ${JSON.stringify(MADE)})) || ${PRIVATE('x', MADE)}).endsWith(':' + x.id))) n.remove();
  const __other = [];
  { const xs = __page.children.filter((n) => !__mine(n.id)), ins = xs.filter((n) => n.type === 'INSTANCE');
    __step('what else its page holds');
    const mcs = await __within(Promise.all(ins.map((n) => n.getMainComponentAsync().catch(() => null))));
    if (mcs === __SILENT) return __busy('the components of the instances on its page');
    for (const n of xs) {
      if (n.type === 'INSTANCE') { let a = (mcs || [])[ins.indexOf(n)]; while (a && a.parent && a.parent.type !== 'PAGE') a = a.parent; if (a && __mine(a.id)) continue; }
      __other.push(n);
    } }
  if (__lost()) return { refused: 'a newer drawing began while this one read its page; nothing was changed' };
  if (__other.length) { __release(); return { refused: 'the ' + __page.name + ' ${PAGE_HOLDS}: ' + __other.map((n) => n.name).slice(0, 5).join(', ') }; }
  __page.setSharedPluginData(${DQ}, 'drawings', JSON.stringify(__rec));
  // the last drawing, which this one would replace: a published one refuses it here, before anything is drawn (AFTER asks
  // again before it replaces it, as it may be published while this one draws)
  if (__rec.by[${JSON.stringify(name)}]) {
    __step('whether the last drawing is published');
    const last = await __node(__rec.by[${JSON.stringify(name)}]), status = last && await __published(last);
    if (__lost()) return { refused: 'a newer drawing began while this one asked about the last drawing; nothing was changed' };
    if (last === undefined) return __busy('the last drawing');
    if (status) { __release(); return __redrawn(last, status); }
  }
  // each node the drawing makes, recorded as it is made, so a run that fails partway is cleared by the next
  const __given = [];
  const __started = (id) => { if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') !== String(__token)) return; __rec.all.push(id); __page.setSharedPluginData(${DQ}, 'drawings', JSON.stringify(__rec)); };
  // what the page held before this run: a part made but never placed when the run fails is left on the page, so cleared
  const __pre = new Set(__page.children.map((n) => n.id));
  // a drawing refused as Figma busy: what this run made and did not finish removed now, not left for the next run to
  // sweep. It asks Figma for those parts, so it can wait up to a minute before FAILED records the page and gives the
  // token back; left unanswered, or a run given up on meanwhile, they stay recorded and the next run's sweep clears them
  // (a part whose read Figma refused stays recorded so too)
  const __drop = async () => {
    if (__lost()) return;
    const by = Object.values(__rec.by), xs = __given.filter((id) => !by.includes(id)), ns = await __nodes(xs);
    if (!Array.isArray(ns) || __lost()) return;
    for (const n of ns) if (n && n !== __FAIL && !n.removed) n.remove();
    __rec.all = __rec.all.filter((x) => !xs.some((id, i) => id === x && ns[i] !== __FAIL));
  };
`;
/* A run that throws: what it made and never placed is cleared, its record kept, the token given back; a run a newer
   one took over from touches nothing, the page and the record being that run's now. */
export const FAILED = `if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') === String(__token)) { __page.setSharedPluginData(${DQ}, 'drawings', JSON.stringify(__rec)); for (const n of [...__page.children]) if (!__pre.has(n.id) && !__rec.all.includes(n.id)) n.remove(); __release(); } else { const ns = await __nodes(__given); if (Array.isArray(ns)) for (const n of ns) if (n && n !== __FAIL && !n.removed) n.remove(); }`;
/* What of a drawing's `missing` is an import Figma left unanswered (tried's `(no answer)`), a font's aside: a font that
   never loads is the machine's, and stays a row of the reading. One such import fails the drawing (AFTER), and eval.mjs
   keeps the last reading and draws it again. (A read of the file's own left unanswered, `(no answer: Figma busy)`,
   never reaches `missing`: the breaker refuses the drawing at once, and the refusal carries the row.) */
export const unansweredOf = (missing) => missing.filter((m) => /\(no answer/.test(m) && !/^font of /.test(m.trim()));
/* What a run refused for silence printed (the runner's one `unanswered: <JSON array>` line), read by eval.mjs: the rows
   as data, never cut from prose, where a layer's name holds commas and colons. None printed, none. */
export const UNANSWERED = 'unanswered: ';
export const unansweredFrom = (out) => { const l = String(out).split('\n').reverse().find((x) => x.startsWith(UNANSWERED)); try { const a = l ? JSON.parse(l.slice(UNANSWERED.length)) : []; return Array.isArray(a) ? a.map(String) : []; } catch { return []; } };
export const AFTER = (name) => `{
  if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') !== String(__token)) { ${FAILED} return { refused: 'a newer drawing began while this one was stalled; this one was discarded' }; }
  // (everything it made, the set with it, swept as FAILED sweeps a run a newer one took over from: one bounded read)
  // an import left unanswered drew its values unbound: the drawing is removed, never kept partial (the last one stays)
  const __silent = (${unansweredOf})(__res.missing || []);
  // (the set and its parts dropped from the record, then FAILED, whose page sweep removes the set without asking Figma
  // for it, with what it made but never placed, and which records the page and frees the token)
  if (__silent.length) { __rec.all = __rec.all.filter((x) => x !== __res.set && !__res.parts.includes(x)); ${FAILED} return { refused: 'an import went unanswered, so the drawing was removed rather than kept with it unbound: ' + __silent.join(', '), unanswered: __silent }; }
  __step('the last drawing, replaced');
  // (the last drawing's read bounded: one Figma leaves unanswered or refuses refuses the drawing, Figma busy, and the
  // last drawing stays the one recorded; the new set and its parts dropped from the record, FAILED's page sweep removes
  // the set without asking Figma for it. Left beside it unrenamed, a lookup by name would take either)
  const __oldId = __rec.by[${JSON.stringify(name)}], old = __oldId && await __node(__oldId);
  // (a newer drawing took the file while it waited, answered or not: refused as that, the last drawing and the record
  // left to the newer run, what this one made swept as FAILED sweeps such a run; asked again after every wait below)
  const __taken = { refused: 'a newer drawing began while this one was stalled; this one was discarded' };
  if (__lost()) { ${FAILED} return __taken; }
  if (__oldId && old === undefined) { __rec.all = __rec.all.filter((x) => x !== __res.set && !__res.parts.includes(x)); ${FAILED} return __busy('the last drawing'); }
  if (old) {
    // (a published one is left as it is, and this drawing discarded as one refused for silence is)
    const __status = await __published(old);
    if (__lost()) { ${FAILED} return __taken; }
    if (__status) { __rec.all = __rec.all.filter((x) => x !== __res.set && !__res.parts.includes(x)); ${FAILED} return __redrawn(old, __status); }
    // (asked twenty components at a time, __inUse: one Figma leaves unanswered keeps the drawing, superseded, as one in
    // use is, recorded unsure: so the next drawing asks again, never removes what may be in use)
    const __used = await __inUse(old), used = __used !== false;
    if (__lost()) { ${FAILED} return __taken; }
    // kept above everything on the page, so drawings superseded in turn never overlap
    if (used) { old.name += ' (superseded ' + new Date().toISOString().slice(0, 10) + ')'; old.y = Math.min(...__page.children.map((n) => n.y)) - old.height - 200; const tag = (__used ? 'kept:' : 'unsure:') + old.id; __rec.all = __rec.all.filter((x) => x !== old.id && x !== tag).concat(tag); }
    else { old.remove(); __rec.all = __rec.all.filter((x) => x !== __rec.by[${JSON.stringify(name)}]); }
  }
  __rec.all = __rec.all.filter((x) => !__res.parts.includes(x)); __rec.by[${JSON.stringify(name)}] = __res.set; if (!__rec.all.includes(__res.set)) __rec.all.push(__res.set);
  __page.setSharedPluginData(${DQ}, 'drawings', JSON.stringify(__rec)); __release(); }
`;

/* What an update in place says of the layers it took out of the library's set, a line each; none, nothing. */
export const removedSaid = ({ removed = [] }) => (removed.length ? [`${removed.length} thing(s) removed, as the contract does not draw them. The file does not record what this tool drew, so one a person added may be among them; the version saved before this update, in Figma's version history, holds each that stood at Figma's last autosave:`, ...removed.map((x) => `  removed: ${x}`)] : []);
/* A library component updated in place (the editor's "Update the library component", which it offers, not
   recommends): the contract drawn as for a new one, beside it, then copied onto the existing set node by node and
   the drawing removed. The set and every variant that stays keep their node and key, so each instance in every file
   stays linked and takes the change when the library publishes; a layer that stays keeps its node, so an
   instance's override on it stays too. A variant matches by its values, a layer by its name (and its number among
   those of that name); one the contract does not draw is removed, and named in the update's output (`removed`),
   whoever made it: nothing in the file records which layers this tool drew. A variant or a property the contract no longer draws is removed (a variant's instances in this
   file counted) only where the set is unpublished, and named there with the layers: in a published one it stays, said, since other files may use it; a renamed option is such a
   variant and a new one; a renamed, added or removed axis is refused. */
/* The version an update in place asks Figma to save first, by who asked: the contract editor (`editor`), or a command line. */
export const versionBefore = (name, editor = false) => `Before ${editor ? 'the contract editor' : 'to-figma --patch'} updated ${name}`;
/* How a set changed partway is put back, and what that costs: the title may sit on an autosave older than the update
   (figma-fact:save-version-labels-last-checkpoint). */
const goBack = (title) => `restore the version named ${title} from the version history, or a later autosave from before the update where there is one: Figma can put that name on its last autosave, and what was changed between that and the update is then not in it`;
/* `drawn`: a file drawn in place, a toolkit copy of a public library that is its own scratch file: only a set this tool drew
   there, by its page's record of drawings, is updated, never one of the library's own. */
export const PATCH_BEFORE = (target, { editor = false, drawn = false } = {}) => `// (each wait before the change a minute at most, as a drawing's reads of its file are; nothing is changed yet, so a silence refuses)
  const __SILENT = {}, __busyAt = (what) => ({ refused: 'Figma busy: refused at ' + what + '; nothing was changed', unanswered: [what + ' (no answer: Figma busy)'] });
  ${PAGES_LOADED}
  const __beat = Math.max(+figma.root.getSharedPluginData(${DQ}, 'to-figma-beat') || 0, +${PRIVATE('figma.root', 'to-figma-beat')} || 0);
  const __running = Math.max(+figma.root.getSharedPluginData(${DQ}, 'to-figma-running') || 0, +${PRIVATE('figma.root', 'to-figma-running')} || 0);
  if (__running && Date.now() - Math.max(__beat, __running) < ${LAPSE}) return { refused: 'another drawing is still running in this file; wait for it' };
  const __token = Date.now(); figma.root.setSharedPluginData(${DQ}, 'to-figma-running', String(__token));
  figma.root.setSharedPluginData(${DQ}, 'to-figma-step', new Date().toISOString().slice(11, 19) + ' the set to update, before the drawing'); figma.root.setSharedPluginData(${DQ}, 'to-figma-beat', String(Date.now()));
  const __release = () => { if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') === String(__token)) figma.root.setSharedPluginData(${DQ}, 'to-figma-running', ''); };
  ${PUBLISHED}
  const __quiet = (what) => { __release(); return __busyAt(what); };
  const __target = await __bounded(figma.getNodeByIdAsync(${JSON.stringify(target)}), 60000, __SILENT);
  if (__target === __SILENT) return __quiet('the set to update');
  if (!__target || (__target.type !== 'COMPONENT_SET' && __target.type !== 'COMPONENT')) { __release(); return { refused: 'no component or component set ' + ${JSON.stringify(target)} + ' in this file' }; }
  let __page = __target; while (__page.type !== 'PAGE') __page = __page.parent;${drawn ? `
  if (!Object.values(JSON.parse(__page.getSharedPluginData(${DQ}, 'drawings') || ${PRIVATE('__page', 'drawings')} || '{}').by || {}).includes(__target.id)) { __release(); return { refused: __target.name + ' (' + __target.id + ') is not a set this tool drew: in this library only its own drawings are updated from here; nothing was changed' }; }` : ''}
  // a point in the file's version history to go back to, named, before anything changes: a patch that fails partway
  // leaves the set half changed, and Figma's history is how it is undone (goBack: as far as Figma's name can be trusted)
  const __saved = ${JSON.stringify(versionBefore('', editor))} + __target.name;
  try { const v = await __bounded(figma.saveVersionHistoryAsync(__saved, 'to-figma --patch'), 60000, __SILENT); if (v === __SILENT) return __quiet('the version to go back to'); if (!v || !v.id) throw new Error('it named none'); } catch (e) { __release(); return { refused: 'Figma would not save a version to go back to (' + e.message + '); nothing was changed' }; }
  if (await __bounded(figma.setCurrentPageAsync(__page), 60000, __SILENT) === __SILENT) return __quiet('the page of the set');
  // each node the new drawing makes, so a run that fails partway leaves nothing of it behind
  const __made = []; globalThis.__drawingStarted = (id) => __made.push(id);
  // set once the library's set begins to change, so a failure after it says how to go back
  let __patching = false;
`;
// what the drawing made, less what was moved into the library's set: removing that would empty the set, and Figma
// would remove it
export const PATCH_FAILED = "for (const id of __made) { const n = await __bounded(figma.getNodeByIdAsync(id), 60000, null); let up = n; while (up && up !== __target) up = up.parent; if (n && !n.removed && !up) n.remove(); } __release(); if (__patching) throw new Error('the library set was changed partway, then this failed (' + (e && e.message || e) + '): ' + (" + goBack.toString() + ")(__saved));";
/* What a part of a text may hold on its own, each with the setter that writes it over a run: the typings' own
   (figma-nodes.json), a setter's awaited form where it has two. The text style goes first, as it sets the values after
   it, and the fill style after the fills. A decoration's details are not here: the patch writes them on the whole text once its
   runs are decorated. */
const RUN_SETTERS = (() => { const { props, readonly, methods } = req('./figma-nodes.json').types.TEXT, by = new Map(), at = (f) => (f === 'textStyleId' ? -1 : f === 'fillStyleId' ? 1 : 0);
  for (const m of methods) { const [, name, awaited] = /^setRange(\w+?)(Async)?$/.exec(m) || [], f = name && name[0].toLowerCase() + name.slice(1); if (f && props.includes(f) && !readonly.includes(f) && !/^textDecoration./.test(f) && (awaited || !by.has(f))) by.set(f, m); }
  return [...by].sort(([a], [b]) => at(a) - at(b)); })();
/* What a layer is, copied by the patch: each field a feature gives Figma (capabilities.json, whose order is the one layout
   needs: the direction before what lies in it, one stroke weight before the sides', the corners before their smoothing) that a
   layer lets be written (figma-nodes.json), less those the patch writes by a step of its own (OWN_STEP: which). Beside them the
   two sizing modes, which the features say as layoutSizing, and an arc and a layer's constraints, which no feature names.
   test-to-figma.mjs holds the whole to what the draw writes. */
const OWN_STEP = {
  layoutPositioning: 'copy, with the sizes', layoutGrow: 'layoutSizing says it', layoutAlign: 'layoutSizing says it', x: 'copy, last', y: 'copy, last', rotation: 'copy', relativeTransform: 'copy, the mirror', scaleFactor: 'copy, rescale',
  numberOfFixedChildren: 'settle', cornerRadius: "copy, a vector's", characters: 'copy', reactions: 'acted', explicitVariableModes: 'copy, by collection', componentPropertyReferences: 'the links', mainComponent: 'the swap', name: 'the pairing',
  description: "the set's", descriptionMarkdown: "the set's", documentationLinks: "the set's",
};
const PATCH_LISTS = (() => {
  const types = Object.entries(req('./figma-nodes.json').types).filter(([t]) => t !== 'PAGE'), lets = (f, of = types) => of.some(([, x]) => x.props.includes(f) && !x.readonly.includes(f));
  const all = [...new Set(FEATURES.flatMap((x) => (x.figma || []).map((g) => g.field)))].filter((f) => lets(f)), grid = all.filter((f) => /^grid(?!\w+Gap$)/.test(f)), PLACE = grid.filter((f) => lets(f, types.filter(([t]) => t === 'TEXT')));
  const plain = all.filter((f) => !grid.includes(f) && !Object.hasOwn(OWN_STEP, f) && !/^layoutSizing|StyleId$/.test(f)), [first, ...rest] = plain;
  return { FIELDS: [first, 'primaryAxisSizingMode', 'counterAxisSizingMode', ...rest, ...['arcData', 'constraints']], PLACE, TRACKS: grid.filter((f) => !PLACE.includes(f)) };
})();
export const PATCH_AFTER = `{
const RUNS = ${JSON.stringify(RUN_SETTERS)};
${Object.entries(PATCH_LISTS).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};`).join('\n')}
const DATA_NS = ${DQ}; const smoothingEffect = ${req('../snapshot/spec.cjs').smoothingEffect}; const sameDrawnSmoothing = ${req('../snapshot/spec.cjs').sameDrawnSmoothing}; __res = await (${(async (res, target, token, patching, published) => {
  // a wait of the update's own, a minute at most: the first one Figma leaves unanswered ends the update (PATCH_FAILED says
  // how to go back, where the set had begun to change), and none is waited on after it
  let silent = null;
  const inTime = async (ask, what) => { const none = {}, r = silent ? none : await __bounded(Promise.resolve().then(ask), 60000, none); if (r !== none) return r; silent = silent || what; throw Object.assign(new Error('Figma busy: no answer at ' + silent), { silent: true }); };
  const fresh = await inTime(() => figma.getNodeByIdAsync(res.set), 'the new drawing');
  // a run a newer one took over from, or a set that would change kind, changes nothing in the library
  if (figma.root.getSharedPluginData(DATA_NS, 'to-figma-running') !== String(token)) { fresh.remove(); return { refused: 'a newer drawing began while this one was stalled; nothing was changed' }; }
  // a run its caller may have given up on (it waits nine minutes, the patch given the last four): it reports a
  // failure, so it changes nothing
  if (Date.now() - token > 300000) { fresh.remove(); return { refused: 'the drawing took too long, and its caller may have stopped waiting; nothing was changed' }; }
  if ((fresh.type === 'COMPONENT_SET') !== (target.type === 'COMPONENT_SET')) { fresh.remove(); return { refused: `the library's ${target.type === 'COMPONENT_SET' ? 'set' : 'component'} would become a ${fresh.type === 'COMPONENT_SET' ? 'set' : 'single component'}: draw it as a new component instead` }; }
  // an axis renamed, added or removed: a variant moved into a set takes the set's axes, so the change would not take
  const axes = (n) => n.type === 'COMPONENT_SET' ? Object.entries(n.componentPropertyDefinitions).filter(([, d]) => d.type === 'VARIANT').map(([k]) => k).sort().join(', ') : '';
  if (axes(fresh) !== axes(target)) { fresh.remove(); return { refused: `the variants' properties would change (${axes(target)} to ${axes(fresh)}), which Figma does not take in place: rename them in Figma first, or draw it as a new component` }; }
  // what the drawing could not draw as the contract says (a value it could not bind, copied raw over the library's
  // bound one; a layer inside an instance it could not find)
  // (not the drawn set's own look or arrangement: the library's set is kept, only its variants' layers change)
  const unDrawn = res.missing.filter((m) => !(res.setOnly || []).includes(m));
  if (unDrawn.length) { fresh.remove(); return { refused: `the drawing could not draw ${unDrawn.join(', ')}; nothing was changed` }; }
  // (each row said at its layer: the variant's name, then the layers down to it)
  const missing = gapList(() => 'the library set');
  const whereIs = (n) => { const up = []; for (let x = n; x && x.type !== 'COMPONENT_SET' && x.type !== 'PAGE'; x = x.type === 'COMPONENT' ? null : x.parent) up.unshift(x.name); return up.join(' › '); };
  // each font loaded once, bounded as the drawing's are (half a minute), its answer kept: one Figma never answers is
  // said once and never hung on (the drawing's loader is not in scope here, in the library's set)
  const fontLoads = new Map();
  const loadFont = (f) => {
    const k = JSON.stringify(f);
    if (!fontLoads.has(k)) fontLoads.set(k, (async () => {
      const r = await __bounded(Promise.resolve().then(() => figma.loadFontAsync(f)).then(() => true, (e) => { missing.say('unreached', `font of ${f.family} ${f.style} (${String(e && e.message || e)})`); return false; }), 30000, null);
      if (r === null) missing.say('unreached', `font of ${f.family} ${f.style} (no answer)`);
      return !!r;
    })());
    return fontLoads.get(k);
  };
  const DETAIL = /^textDecoration./, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const unlisted = (t) => { const segs = t.characters && typeof t.getStyledTextSegments === "function" ? t.getStyledTextSegments(['listOptions']) : []; return Array.isArray(segs) && segs.length > 0 && segs.every((x) => x.listOptions && x.listOptions.type === 'NONE'); };
  const fontsOfText = (t) => (t.characters ? t.getRangeAllFontNames(0, t.characters.length) : [t.fontName]).filter((f) => f && f !== figma.mixed);
  // every font of every text in the drawing and in the library's set, loaded all at once before the set changes (two
  // silent fonts half a minute, not a minute): a swap brings in the drawing's texts, a prop set rewrites them, a size or
  // a binding changes them, each over its font; the beat kept while they load, so long as this run still holds the
  // file; a run taken over, or one its caller may have stopped waiting for, after the wait changes nothing
  const textsOf = (n) => [...(n.type === 'TEXT' ? [n] : []), ...(n.findAllWithCriteria ? n.findAllWithCriteria({ types: ['TEXT'] }) : [])];
  const wanted = [fresh, target].flatMap(textsOf).flatMap(fontsOfText);
  figma.root.setSharedPluginData(DATA_NS, 'to-figma-step', new Date().toISOString().slice(11, 19) + ' the library set, its fonts'); figma.root.setSharedPluginData(DATA_NS, 'to-figma-beat', String(Date.now()));
  // (no beat on a timer while the fonts load: the claim's lapse outlasts a call, and a timer inside a cloud call broke it)
  const answered = await Promise.all(wanted.map(loadFont));
  // (after a wait: a run a newer one took over, or one its caller may have stopped waiting for, changes nothing)
  const overtaken = (what) => (figma.root.getSharedPluginData(DATA_NS, 'to-figma-running') !== String(token) ? `a newer drawing began while ${what}; nothing was changed`
    : Date.now() - token > 300000 ? `the drawing took too long while ${what}, and its caller may have stopped waiting; nothing was changed` : null);
  { const late = overtaken('its fonts loaded'); if (late) { fresh.remove(); return { refused: late }; } }
  // a font that did not load refuses the update before anything changes: a swap, a prop or a text written over it is
  // refused by Figma midway ("unloaded font"), which would leave the library's set half changed
  const unloaded = [...new Set(wanted.filter((f, i) => !answered[i]).map((f) => `${f.family} ${f.style}`))];
  if (unloaded.length) { fresh.remove(); return { refused: `a font would not load (${unloaded.join(', ')}); nothing was changed`, missing: [...missing], unstated: missing.unstated() }; }
  // (two or more properties of one name and type are not paired by order, pairProps)
  const { paired, gone, ambiguous } = pairProps(target.componentPropertyDefinitions, fresh.componentPropertyDefinitions);
  // one variant each: a set's, matched by its values; a component of one variant, itself
  const vOf = (n) => JSON.stringify(Object.entries(n.variantProperties || {}).sort());
  // (layers of one name side by side are told apart by their order alone, so neither they nor what they hold say anything)
  // (told apart by what they drive: a layer's field links to one property, so a drawn one linked where one of the
  // library's is linked, and where no other of that name is, is that one. The library's others are no longer drawn; a drawn one
  // linked nowhere they are is new only where each of the library's is taken. Else refused, before anything changes)
  const linksOf = (set) => { const at = {}, go = (n, path) => { for (const [f, k] of Object.entries(n.componentPropertyReferences || {})) (at[k] = at[k] || []).push(`${path} ${f}`); if (n.type !== 'INSTANCE') for (const c of n.children || []) { const twins = n.children.filter((x) => x.name === c.name).length > 1; if (!twins) go(c, `${path}/${c.name}`); } }; for (const v of set.type === 'COMPONENT_SET' ? set.children : [set]) go(v, vOf(v)); return (k) => at[k] || []; };
  const untold = [];
  if (ambiguous.length) {
    const [mine, theirs] = [fresh, target].map(linksOf), named = (n, what) => Object.entries(n.componentPropertyDefinitions).filter(([k, d]) => `${bareProp(k)} (${d.type})` === what).map(([k]) => k);
    for (const what of ambiguous) {
      const ts = named(target, what), told = named(fresh, what).map((k) => [k, ts.filter((t) => theirs(t).some((x) => mine(k).includes(x)))]), taken = told.flatMap(([, t]) => t);
      if (told.some(([, t]) => t.length > 1 || (!t.length && taken.length < ts.length)) || new Set(taken).size < taken.length) { untold.push(`${what}: ${ts.length} in the library's set, ${told.length} drawn`); continue; }
      for (const [k, [t]] of told) if (t) paired.set(k, t);
      gone.push(...ts.filter((t) => !taken.includes(t)));
    }
  }
  if (untold.length) { fresh.remove(); return { refused: `two or more properties of one name and type (${untold.join(', ')}), and the layers they link to do not tell which of the library's each is; nothing was changed. To go on: give each a name of its own, one the library has in Figma (then take a snapshot), a new one in the contract, then make the change again` }; }
  const freshV = fresh.type === 'COMPONENT_SET' ? [...fresh.children] : [fresh];
  const targetV = target.type === 'COMPONENT_SET' ? [...target.children] : [target];
  const matched = new Set(), matchOf = new Map();
  for (const f of freshV) { const t = targetV.find((x) => !matched.has(x) && vOf(x) === vOf(f)); if (t) { matched.add(t); matchOf.set(f, t); } }
  // what is no longer drawn: removed below where the set is unpublished, else it stays, said. The set is asked once for
  // all of it, before anything changes (a slot's property is left to Figma whatever the answer, so asks nothing)
  const undrawn = targetV.filter((t) => !matched.has(t)), dropped = gone.filter((k) => target.componentPropertyDefinitions[k].type !== 'SLOT');
  let status = null;
  if (undrawn.length || dropped.length) {
    figma.root.setSharedPluginData(DATA_NS, 'to-figma-step', new Date().toISOString().slice(11, 19) + ' whether the library set is published'); figma.root.setSharedPluginData(DATA_NS, 'to-figma-beat', String(Date.now()));
    status = await published(target);
    const late = overtaken('it asked whether the library set is published'); if (late) { fresh.remove(); return { refused: late }; }
  }
  const stays = (what, where, then = '') => missing.say('kept', `${what} (no longer drawn, and kept: its set is published, or not known to be unpublished, publish status ${status}, so other files may use it${then})`, where);
  patching();
  const changed = { kept: 0, added: 0, removed: 0, layers: 0 };
  // each thing taken out of the library's set: a property, a variant, and a layer by where it was, with what it held (an
  // instance's layers are its main's)
  const removed = [], within = (n) => [n, ...(n.type !== 'INSTANCE' && 'children' in n ? n.children.flatMap(within) : [])];
  // a property's own name, Figma's id less its #suffix
  const nameOf = (k) => bareProp(k);
  const defsOf = (n) => n.componentPropertyDefinitions;
  // the properties made the drawing's: removed, added and given their defaults; a variant's are its values, set below
  const ids = {};
  // a slot new to the set: made with its layer below, in each variant that draws it, then given the drawing's settings
  // (a slot property new to the set, by the drawing's id: its key on the set is ids[], once a slot layer made it)
  const newSlots = [], merged = new Set();
  // each drawn property is paired above with the library's one of its name and type (two of one name and type, where the
  // library holds one, refused there: never paired by order). Deleting one drops its values from every instance
  // (figma-fact:deleted-property-drops-its-values), and other files' are not seen from here. One kept with no layer linked to it
  // keeps them unshown, and a layer linked to it later shows them (figma-fact:unlinked-property-keeps-its-values)
  for (const k of gone) {
    if (!dropped.includes(k)) missing.say('kept', `slot ${nameOf(k)} (removing a slot is left to Figma)`);
    else if (status) {
      // (a variant that stays, no longer drawn, keeps its layers' links: its instances show the value still)
      const linked = undrawn.filter((t) => [t, ...t.findAll(() => true)].some((x) => Object.values(x.componentPropertyReferences || {}).includes(k))).map((t) => t.name);
      stays(`property ${nameOf(k)}`, undefined, linked.length ? `; only layers of ${linked.join(' and ')}, kept too, link to it, so an instance of another variant that set it keeps the value but shows what the set draws instead` : '; no layer drawn links to it, so an instance that set it keeps the value but shows what the set draws instead');
    }
    else { removed.push(`property ${nameOf(k)} (${defsOf(target)[k].type}, with the value any instance gave it)`); target.deleteComponentProperty(k); }
  }
  for (const [k, d] of Object.entries(defsOf(fresh))) {
    if (d.type === 'VARIANT') continue;
    const was = paired.get(k);
    // (a slot is not added here but with its layer, whose name its property takes and keeps beside another of that name,
    // unnumbered (figma-fact:slot-property-follows-layer-name, figma-fact:two-properties-can-share-a-name): the next
    // update pairs it by name and type, so the check below, against a numbered one, has nothing to stop)
    if (!was && d.type === 'SLOT') { newSlots.push([k, d]); continue; }
    // a kept property holds the name: Figma would number the new one (Label2, figma-fact:two-properties-can-share-a-name),
    // which no later update pairs with the drawing's, so each would add another. Not added, and said
    const holder = was ? null : gone.find((x) => nameOf(x) === nameOf(k) && defsOf(target)[x]);
    if (holder) { missing.say('undrawn', `property ${nameOf(k)} (${d.type}, not added: the set keeps its ${defsOf(target)[holder].type} property of that name, and Figma would add this one under another; what it would change is drawn at its default. To go on: rename either one, the kept one in Figma or the new one in the contract, or delete the kept one in Figma if no file needs it, then update again)`); continue; }
    if (!was) { ids[k] = addNamed(target, k, d.type, d.defaultValue, d.preferredValues ? { preferredValues: d.preferredValues } : undefined); continue; }
    ids[k] = was;
    if (d.type !== 'SLOT' && JSON.stringify(defsOf(target)[was].defaultValue) !== JSON.stringify(d.defaultValue)) target.editComponentProperty(was, { defaultValue: d.defaultValue });
    if (d.preferredValues && JSON.stringify(defsOf(target)[was].preferredValues) !== JSON.stringify(d.preferredValues)) target.editComponentProperty(was, { preferredValues: d.preferredValues });
  }
  const refs = (r) => (r ? Object.fromEntries(Object.entries(r).filter(([, v]) => ids[v]).map(([f, v]) => [f, ids[v]])) : null);
  // (a pattern repeats a layer by its id, and the drawing's layers go with it: its paint is written once every variant is
  // in the set, on the library's layer that took the drawn one's place (`twins`), and only where it is not that already)
  const twins = new Map(), tiled = [], tiles = (ps) => Array.isArray(ps) && ps.some((q) => q.type === 'PATTERN');
  // (a reaction goes to a layer by its id, as a pattern's paint: written last, on the library's layer in the drawn one's place)
  twins.set(fresh.id, target.id);
  const acted = [], goes = (v) => !!v && typeof v === 'object' && (typeof v.destinationId === 'string' || Object.values(v).some(goes));
  const moved = (v) => (Array.isArray(v) ? v.map(moved) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'destinationId' && twins.has(x) ? twins.get(x) : moved(x)])) : v);
  // one write where the two differ, a refusal said with its layer and the value: 1 written, 0 not
  const refused = (to, what, value, e) => missing.say('refused', `${to.name} ${what} ${value === undefined || value === null ? 'none' : typeof value === 'string' ? value : JSON.stringify(value)} (${e.message})`, whereIs(to));
  // what Figma gives for an id, asked once; an id it answers with nothing throws, so no null is ever written as a value let go
  const gave = new Map(), given = (kind, id) => { if (!gave.has(id)) gave.set(id, inTime(() => (kind === 'variable' ? figma.variables.getVariableByIdAsync(id) : figma.variables.getVariableCollectionByIdAsync(id)), `the ${kind} ${id}`).then((v) => { if (!v) throw new Error(`Figma gave no ${kind} of that id: left as it was`); return v; })); return gave.get(id); };
  const put = async (to, what, value, differs, write) => { if (!differs) return 0; try { await inTime(write, `${whereIs(to)} ${what}`); return 1; } catch (e) { if (e && e.silent) throw e; refused(to, what, value, e); return 0; } };
  // a text whose parts differ (Figma reads such a field as mixed), or whose type is bound (by run: a text's bindings are
  // lists): each field's runs, written where the library's are not the drawing's; then what each run is bound to
  const runs = async (from, to, kept) => {
    let n = 0;
    const end = from.characters.length, list = (x) => Object.values(x.boundVariables || {}).some(Array.isArray), cut = (t, f) => t.getStyledTextSegments([f]).map((x) => [x.start, x.end, x[f]]);
    if (!end) return 0;
    for (const [f, setter] of RUNS) {
      if ((from[f] !== figma.mixed && to[f] !== figma.mixed) || kept(f)) continue;
      const a = cut(from, f);
      if (!same(a, cut(to, f))) for (const [i, j, v] of a) n += await put(to, `${f} of ${i}-${j}`, v, true, () => to[setter](i, j, v));
    }
    if (!list(from) && !list(to)) return n;
    const at = (segs, i) => (segs.find(([a, b]) => a <= i && i < b) || [0, 0, {}])[2] || {}, a = cut(from, 'boundVariables'), b = cut(to, 'boundVariables');
    const edges = [...new Set([...a, ...b].flatMap(([i, j]) => [i, j]))].sort((x, y) => x - y);
    for (const [k, i] of edges.slice(0, -1).entries()) {
      const want = at(a, i), has = at(b, i);
      for (const f of new Set([...Object.keys(want), ...Object.keys(has)])) n += await put(to, `${f} of ${i}-${edges[k + 1]} bound to`, (want[f] || {}).id, f !== 'fills' && (want[f] || {}).id !== (has[f] || {}).id, async () => to.setRangeBoundVariable(i, edges[k + 1], f, want[f] ? await given('variable', want[f].id) : null));
    }
    return n;
  };
  // a grid's tracks: room for the drawing's before its layers change (Figma moves what is in a track it cuts, or refuses: figma-fact:grid-cut-track-moves-its-layers), and once they
  // are the drawing's, each in its cell and the tracks exactly its own (settle)
  const settles = new Map();
  const COUNTS = ['gridRowCount', 'gridColumnCount'], counted = (to, f) => f === 'gridRowCount' && to.gridAutoTracks === 'ROWS';
  const tracks = async (from, to) => {
    let n = 0;
    const g = { fixed: from.layoutMode === 'NONE' ? from.numberOfFixedChildren : undefined };
    settles.set(to, g);
    if (from.layoutMode !== 'GRID') return n;
    for (const f of TRACKS) g[f] = from[f];
    for (const f of ['gridRowSizes', 'gridColumnSizes']) g[f] = g[f] && trackSizes(g[f]);
    g.cells = new Map(from.children.map((c) => [c.id, { row: c.gridRowAnchorIndex, column: c.gridColumnAnchorIndex, ...Object.fromEntries(PLACE.map((f) => [f, c[f]])) }]));
    for (const [f, v] of [['gridAutoTracks', 'NONE'], ['gridItemsPositioning', 'MANUAL']]) n += await put(to, f, v, g[f] === v && to[f] !== v, () => { to[f] = v; });
    for (const f of COUNTS) n += await put(to, f, g[f], !counted(to, f) && to[f] < g[f], () => { to[f] = g[f]; });
    return n;
  };
  // (`kids`: each of the drawing's layers by its id, with the layer of the library's that is it now)
  const settle = async (to, kids) => {
    let n = 0;
    const g = settles.get(to); if (!g) return n;
    if (g.cells) {
      const all = kids.map(([id, c]) => [g.cells.get(id), c]).filter(([w, c]) => w && typeof w.row === 'number' && c.layoutPositioning !== 'ABSOLUTE');
      let left = g.gridItemsPositioning === 'ROW_AUTO_FLOW' ? [] : all.filter(([w, c]) => c.gridRowAnchorIndex !== w.row || c.gridColumnAnchorIndex !== w.column || w.gridRowSpan !== c.gridRowSpan || w.gridColumnSpan !== c.gridColumnSpan);
      // (a cell another layer is in is refused, so each goes once its cell is free; layers that hold each other's wait in a row added for them)
      const at = (c, r, k) => c.gridRowAnchorIndex <= r && r < c.gridRowAnchorIndex + (c.gridRowSpan || 1) && c.gridColumnAnchorIndex <= k && k < c.gridColumnAnchorIndex + (c.gridColumnSpan || 1);
      for (const [, c] of left) for (const f of ['gridRowSpan', 'gridColumnSpan']) n += await put(to, `${c.name} ${f}`, 1, c[f] > 1, () => { c[f] = 1; });
      let spare = left.length;
      left = left.filter(([w, c]) => c.gridRowAnchorIndex !== w.row || c.gridColumnAnchorIndex !== w.column);
      while (left.length) {
        const free = left.find(([w, c]) => !to.children.some((x) => x !== c && x.layoutPositioning !== 'ABSOLUTE' && at(x, w.row, w.column)));
        const [w, c] = free || left[0];
        if (!free && !(spare-- > 0 && !counted(to, 'gridRowCount') && await put(to, 'gridRowCount', to.gridRowCount + 1, true, () => { to.gridRowCount += 1; }))) { missing.say('undrawn', `${left.map(([, x]) => x.name).join(', ')} (its cell in ${to.name} is another layer's)`, whereIs(to)); break; }
        const [r, k] = free ? [w.row, w.column] : [to.gridRowCount - 1, 0], ok = await put(to, `${c.name}'s cell`, [r, k], true, () => c.setGridChildPosition(r, k));
        n += ok; if (free || !ok) left = left.filter(([, x]) => x !== c);
      }
      for (const [w, c] of all) for (const f of PLACE) n += await put(to, `${c.name} ${f}`, w[f], w[f] !== undefined && w[f] !== c[f], () => { c[f] = w[f]; });
      for (const f of COUNTS) n += await put(to, f, g[f], !counted(to, f) && to[f] !== g[f], () => { to[f] = g[f]; });
      for (const f of TRACKS.filter((x) => !COUNTS.includes(x))) n += await put(to, f, g[f], g[f] !== undefined && !same(g[f], /Sizes$/.test(f) ? trackSizes(to[f] || []) : to[f]), () => { to[f] = g[f]; });
    }
    // (the last children stay as the rest scrolls, counted once they are the drawing's: figma-fact:fixed-children-are-the-last;
    // under an auto layout it reads 0 whatever is written, figma-fact:fixed-children-count-reads-0-in-auto-layout)
    n += await put(to, 'numberOfFixedChildren', g.fixed, g.fixed !== undefined && to.layoutMode === 'NONE' && to.numberOfFixedChildren !== g.fixed, () => { to.numberOfFixedChildren = g.fixed; });
    return n;
  };
  // (a style the drawing has none of let go, a text's as a colour's; one mixed over a text's parts is its runs')
  const restyle = (from, to, f, write) => put(to, f, from[f], f in from && typeof from[f] === 'string' && from[f] !== to[f], () => write(from[f]));
  const copy = async (from, to) => {
    let n = 0;
    twins.set(from.id, to.id);
    if (typeof from.scaleFactor === 'number' && to.scaleFactor > 0) n += await put(to, 'scale', from.scaleFactor, Math.abs(from.scaleFactor / to.scaleFactor - 1) > 1e-6, () => to.rescale(from.scaleFactor / to.scaleFactor));
    // (a ratio locked holds one side to the other: let go before the size, locked again at it)
    const ratio = (x) => (x.targetAspectRatio ? x.targetAspectRatio.x / x.targetAspectRatio.y : 0), relock = 'targetAspectRatio' in from && Math.abs(ratio(from) - ratio(to)) > 1e-4;
    if (relock && ratio(to)) n += await put(to, 'aspect ratio', null, true, () => to.unlockAspectRatio());
    // (a field whose variable Figma does not give keeps the binding the library's layer holds, and the value under it: a
    // value written on a bound field unbinds it, figma-fact:bound-radius-reads-its-variable. The refusal is said where the binding is written)
    const idsAt = (x, f) => [].concat((x.boundVariables || {})[f] || []).map((v) => v.id).filter(Boolean), held = new Set();
    for (const f of Object.keys(from.boundVariables || {})) if (idsAt(to, f).length && !same(idsAt(from, f), idsAt(to, f)) && !['fills', 'strokes', 'effects', 'componentProperties'].includes(f)) for (const id of idsAt(from, f)) await given('variable', id).catch(() => held.add(f));
    // (a font's name is given up with any field of its face held, its size apart: https://developers.figma.com/docs/plugins/api/VariableBindableTextField/)
    const kept = (f) => held.has(f) || (f === 'fontName' && ['fontFamily', 'fontStyle', 'fontWeight'].some((x) => held.has(x)));
    // (a text's fonts all loaded above, before anything changed: its style before its words)
    if (from.type === 'TEXT') {
      n += await restyle(from, to, 'textStyleId', (id) => to.setTextStyleIdAsync(id));
      if (to.characters !== from.characters) { to.characters = from.characters; n++; }
    }
    for (const f of FIELDS) {
      if (!(f in from) || !(f in to) || from[f] === figma.mixed || DETAIL.test(f) || same(from[f], to[f]) || kept(f)) continue;
      if ((f === 'fills' || f === 'strokes') && tiles(from[f])) { tiled.push([to, f, from[f]]); continue; }
      // (a smoothing that draws alike is kept as the library stores it: Figma cuts it to the side's room, so a drawing's
      // 0 on a pill and the library's 0.6 are one corner, figma-fact:smoothing-capped-by-side)
      if (f === 'cornerSmoothing' && sameDrawnSmoothing(from, to)) continue;  // (the library's at the drawing's size, which it takes below)
      // (a list spacing on a text of the library's that holds no list, read here off its segments' listOptions, spaces
      // nothing (Figma: the spacing between list items): kept as the library stores it, where a contract leaves it out)
      if (f === 'listSpacing' && to.type === 'TEXT' && unlisted(to)) continue;
      try { to[f] = from[f]; n++; } catch (e) { refused(to, f, from[f], e); }
    }
    // (a vector's one radius, where Figma gives it no four corners; what its paths cannot say, a point's own cap, join and radius)
    if ('cornerRadius' in from && !('topLeftRadius' in from) && 'cornerRadius' in to && from.cornerRadius !== figma.mixed) n += await put(to, 'cornerRadius', from.cornerRadius, from.cornerRadius !== to.cornerRadius, () => { to.cornerRadius = from.cornerRadius; });
    if ('vectorNetwork' in from && 'vectorNetwork' in to) { const own = (x) => ((x.vectorNetwork || {}).vertices || []).map((v) => [v.strokeCap, v.strokeJoin, v.cornerRadius]); n += await put(to, 'vector network', own(from), !same(own(from), own(to)), () => to.setVectorNetworkAsync(from.vectorNetwork)); }
    if ('layoutMode' in from && 'layoutMode' in to) n += await tracks(from, to);
    // the size on an axis that is fixed (one that hugs or fills is its contents' or its parent's), then how each
    // axis follows its parent and its contents, which a resize had made fixed
    const fixed = (f) => !(f in from) || from[f] === 'FIXED';
    const w = fixed('layoutSizingHorizontal') && !kept('width') ? from.width : to.width, h = fixed('layoutSizingVertical') && !kept('height') ? from.height : to.height;
    // (apart at the hundredth a reading keeps, as the drawing's own resizes are)
    const apart = (a, b) => Math.abs(a - b) > 0.01 || a.toFixed(2) !== b.toFixed(2);
    if ((apart(w, to.width) || apart(h, to.height)) && 'resize' in to && to.type !== 'COMPONENT_SET') n += await put(to, 'size', `${w} x ${h}`, true, () => to.resize(w, h));
    // (the drawing's own value, which Figma took on the drawn node, written on the library's node in its place; one Figma
    // refuses there, a parent with no auto layout, is said, never swallowed: report e8c8e429's review. The drawing's
    // setter, sizeAs, is RUNTIME's, out of this patch's scope)
    for (const f of ['layoutPositioning', 'layoutSizingHorizontal', 'layoutSizingVertical', 'primaryAxisSizingMode', 'counterAxisSizingMode', 'textAutoResize']) if (f in from && f in to && to.parent && from[f] !== to[f]) { try { to[f] = from[f]; n++; } catch (e) { refused(to, f, from[f], e); } }
    if (relock && ratio(from)) n += await put(to, 'aspect ratio', from.targetAspectRatio, true, () => to.lockAspectRatio());
    // (a turn, then a mirror, which only the whole transform says; the place it gives is the drawing's, set below)
    if ('rotation' in from && 'rotation' in to) n += await put(to, 'rotation', from.rotation, apart(from.rotation, to.rotation), () => { to.rotation = from.rotation; });
    { const [a, b] = [from, to].map((x) => ('relativeTransform' in x && Array.isArray(x.relativeTransform) ? x.relativeTransform : null)), turn = (m) => (m ? [m[0][0], m[0][1], m[1][0], m[1][1]] : [1, 0, 0, 1]);
      if (a || b) n += await put(to, 'mirror', turn(a), turn(a).some((v, i) => Math.abs(v - turn(b)[i]) > 1e-3), () => { const t = turn(a); to.relativeTransform = [[t[0], t[1], a ? a[0][2] : to.x], [t[2], t[3], a ? a[1][2] : to.y]]; }); }
    if (to.parent && to.parent.type !== 'COMPONENT_SET' && (!('layoutMode' in to.parent) || to.parent.layoutMode === 'NONE' || to.layoutPositioning === 'ABSOLUTE') && (to.x !== from.x || to.y !== from.y)) { to.x = from.x; to.y = from.y; n++; }
    // what each field is bound to, the bound one's variable, an unbound one let go (a paint carries its own)
    const bound = (x) => Object.fromEntries(Object.entries(x.boundVariables || {}).filter(([f, v]) => !['fills', 'strokes', 'effects', 'componentProperties'].includes(f) && v && v.id));
    const bf = bound(from), bt = bound(to);
    for (const f of new Set([...Object.keys(bf), ...Object.keys(bt)])) {
      if ((bf[f] && bf[f].id) === (bt[f] && bt[f].id)) continue;
      const v = bf[f] ? await given('variable', bf[f].id).catch(() => null) : null;
      n += await put(to, `${f} bound to`, v ? v.name : bf[f] && bf[f].id, true, async () => to.setBoundVariable(f, bf[f] ? await given('variable', bf[f].id) : null));
    }
    if (from.type === 'TEXT') n += await runs(from, to, kept);
    // (a decoration's details once the runs have theirs: a text none of which is decorated has none and refuses them,
    // figma-fact:decoration-details-need-a-decoration)
    if (from.type === 'TEXT') for (const f of FIELDS.filter((x) => DETAIL.test(x))) if (f in from && f in to && from[f] !== figma.mixed && from[f] !== null && !same(from[f], to[f])) n += await put(to, f, from[f], true, () => { to[f] = from[f]; });
    // (each collection's mode set on the layer, by its collection: the drawing's, and one it does not set let go)
    { const a = from.explicitVariableModes || {}, b = to.explicitVariableModes || {};
      for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) n += await put(to, `mode of ${id}`, a[id], a[id] !== b[id], async () => { const col = await given('collection', id); if (a[id]) to.setExplicitVariableModeForCollection(col, a[id]); else to.clearExplicitVariableModeForCollection(col); }); }
    if ('reactions' in from && 'reactions' in to && ((from.reactions || []).length || (to.reactions || []).length)) acted.push([to, from.reactions || [], (res.unreacted || []).includes(from.id)]);
    n += await restyle(from, to, 'effectStyleId', (id) => to.setEffectStyleIdAsync(id));
    // (a colour style after the paints copied above, which it keeps; a text's mixed one is left as it is)
    n += await restyle(from, to, 'fillStyleId', (id) => to.setFillStyleIdAsync(id));
    n += await restyle(from, to, 'strokeStyleId', (id) => to.setStrokeStyleIdAsync(id));
    return n;
  };
  // a layer brought over whole into the set: Figma drops a layer's links to properties as it leaves the drawing, and
  // lets one be set only inside the set, so they are read before the move and set, as the set's, after it
  // (a variant moved over has its slots relinked to the set's property of their name, figma-fact:slot-merges-on-move:
  // one whose drawn property the set has no key for yet takes that as its key, unless another drawn property already
  // holds it, two never folded into one; one left the set's unheld is deleted, and the one the move leaves behind on
  // the drawing too, once nothing there references it)
  const slotsIn = (n) => [n, ...('findAll' in n ? n.findAll(() => true) : [])].filter((x) => x.type === 'SLOT').map((x) => (x.componentPropertyReferences || {}).slotContentId);
  // (a variant moved has its name rewritten, figma-fact:slot-merges-on-move: set back at once, before anything else)
  const bring = (n, move) => {
    const from = n.parent, name = n.name;
    for (const x of [n, ...('findAll' in n ? n.findAll(() => true) : [])]) for (const f of ['fills', 'strokes']) if (tiles(x[f])) tiled.push([x, f, x[f]]);
    for (const x of [n, ...('findAll' in n ? n.findAll(() => true) : [])]) if ('reactions' in x && goes(x.reactions)) acted.push([x, x.reactions]);
    const links = [n, ...('findAll' in n ? n.findAll(() => true) : [])].map((x) => [x, x.componentPropertyReferences]).filter(([, r]) => r && Object.keys(r).length);
    move();
    if (n.type === 'COMPONENT' && n.name !== name) { try { n.name = name; } catch (e) { missing.say('refused', `variant ${name}'s name (Figma made it ${n.name}: ${e.message})`, name); } }
    for (const [x, r] of links) {
      const now = (x.componentPropertyReferences || {}).slotContentId, k = r.slotContentId;
      let taken = false;
      if (x.type === 'SLOT' && k && !ids[k] && now && defsOf(target)[now]) { if (!Object.values(ids).includes(now)) ids[k] = now; else { merged.add(k); taken = true; } }
      try { x.componentPropertyReferences = refs(r); } catch (e) { missing.say('refused', `${x.name}'s link (${e.message})`, whereIs(x)); }
      // (a slot's links cleared reads back empty, figma-fact:slot-references-cleared: said by what it reads)
      const then = (x.componentPropertyReferences || {}).slotContentId;
      if (taken) missing.say('refused', `slot ${nameOf(k)} (Figma linked it on the move to ${now}, another of the drawing's properties; ${then ? `still linked to ${then}` : 'left unlinked'})`, whereIs(x));
      try {
        if (x.type === 'SLOT' && now && now !== then && defsOf(target)[now] && !slotsIn(target).includes(now)) target.deleteComponentProperty(now);
        if (x.type === 'SLOT' && k && from && from.type === 'COMPONENT_SET' && from !== target && !from.removed && defsOf(from)[k] && !slotsIn(from).includes(k)) from.deleteComponentProperty(k);
      } catch (e) { missing.say('refused', `slot ${nameOf(k || now)}'s property left by the move (${e.message})`, whereIs(x)); }
    }
  };
  // a layer and what it holds made the drawing's, matched by name and number; an instance's layers are overrides,
  // never added or removed
  const patch = async (from, to, inInstance) => {
    changed.layers += await copy(from, to);
    if (to.type === 'INSTANCE') {
      const [fm, tm] = await inTime(() => Promise.all([from.getMainComponentAsync(), to.getMainComponentAsync()]), `the main component of ${whereIs(to)}`);
      if (fm && (!tm || fm.id !== tm.id)) { to.swapComponent(fm); changed.layers++; }
      const props = Object.fromEntries(Object.entries(from.componentProperties).filter(([k, v]) => k in to.componentProperties && !same(v.value, to.componentProperties[k].value)).map(([k, v]) => [k, v.value]));
      if (Object.keys(props).length) { to.setProperties(props); changed.layers++; }
    }
    if (!inInstance && to.type !== 'COMPONENT' && !same(refs(from.componentPropertyReferences) || {}, to.componentPropertyReferences || {})) { to.componentPropertyReferences = refs(from.componentPropertyReferences) || {}; changed.layers++; }
    if (!('children' in from) || !('children' in to)) return;
    const drawnIds = [];
    const key = (kids) => { const seen = {}; return kids.map((c) => `${c.name}#${(seen[c.name] = (seen[c.name] || 0) + 1)}`); };
    const fk = key(from.children), tk = key(to.children);
    const fromKids = [...from.children], toKids = [...to.children];
    const kept = [];
    for (const [i, c] of fromKids.entries()) {
      const j = tk.indexOf(fk[i]);
      // a layer of another type (a frame where a text was) is replaced, not reshaped
      const t = j >= 0 && toKids[j].type === c.type ? toKids[j] : null, had = kept.length;
      if (t) { await patch(c, t, inInstance || to.type === 'INSTANCE'); kept.push(t); }
      // a new layer moved over, then linked to the set's properties, which Figma lets only a layer inside it name
      // a new slot is made in the variant, as Figma makes a slot's property with its layer; what it holds moved in
      else if (!inInstance && to.type !== 'INSTANCE' && c.type === 'SLOT') {
        let comp = to; while (comp && comp.type !== 'COMPONENT') comp = comp.parent;
        const sl = comp.createSlot(); sl.name = c.name; to.appendChild(sl);
        // each createSlot makes a property of its own, on the set (figma-fact:slot-on-variant-goes-to-set), never merged
        // by name: a slot whose drawn property the set already has a key for (paired with the library's, or made by an
        // earlier variant's slot) is linked to it and its own deleted; else its own is that property's key. By the
        // drawing's id, never the name: two slots of one name are two properties (figma-fact:slot-same-name-in-component-kept-apart)
        const made = sl.componentPropertyReferences.slotContentId, drawn = (c.componentPropertyReferences || {}).slotContentId;
        if (drawn && ids[drawn] && ids[drawn] !== made) {
          try { sl.componentPropertyReferences = { slotContentId: ids[drawn] }; target.deleteComponentProperty(made); }
          catch (e) { sl.componentPropertyReferences = { slotContentId: made }; missing.say('refused', `slot ${c.name}'s link to ${ids[drawn]} (${e.message}; kept on its own ${made})`, whereIs(sl)); }
        } else if (drawn) ids[drawn] = made;
        await copy(c, sl);
        const held = [...c.children];
        for (const kid of held) bring(kid, () => sl.appendChild(kid));
        changed.layers += await settle(sl, held.map((kid) => [kid.id, kid]));
        kept.push(sl); changed.layers++;
      }
      else if (!inInstance && to.type !== 'INSTANCE') { bring(c, () => to.appendChild(c)); kept.push(c); changed.layers++; }
      if (kept.length > had) drawnIds.push([c.id, kept[had]]);
    }
    if (inInstance || to.type === 'INSTANCE') { changed.layers += await settle(to, drawnIds); return; }
    for (const [j, c] of toKids.entries()) if (!kept.includes(c)) {
      const now = fk.indexOf(tk[j]);
      removed.push(...within(c).map((x) => whereIs(x) + (x === c && now >= 0 ? ` (${c.type}, drawn again as ${fromKids[now].type})` : '')));
      c.remove(); changed.layers++;
    }
    // in the drawing's order
    for (const [i, c] of kept.entries()) if (to.children[i] !== c) to.insertChild(i, c);
    changed.layers += await settle(to, drawnIds);
  };
  // the set keeps the library's own layout: a variant that stays stays where it is; a new one goes in its cell of a
  // grid, after the rest in an auto layout, else in a row under them, the set grown to hold it
  const cells = new Map(freshV.map((f) => [f, [f.gridRowAnchorIndex, f.gridColumnAnchorIndex]]));
  const added = [];
  for (const f of freshV) {
    figma.root.setSharedPluginData(DATA_NS, 'to-figma-step', new Date().toISOString().slice(11, 19) + ' the library set, variant ' + f.name); figma.root.setSharedPluginData(DATA_NS, 'to-figma-beat', String(Date.now()));
    const t = matchOf.get(f);
    if (t) { await patch(f, t, false); changed.kept++; }
    else { added.push(f); changed.added++; }
  }
  // (a variant that stays, no longer drawn, is one a new one goes round)
  const standing = status ? targetV : [...matched];
  if (status) for (const t of undrawn) stays(`variant ${t.name}`, whereIs(t));
  // the new variants in before the old ones go: a set left with none is removed by Figma, and its key with it
  if (target.type === 'COMPONENT_SET') {
    const bottom = Math.max(0, ...standing.map((c) => c.y + c.height));
    let x = 24;
    for (const f of added) {
      const [row, col] = cells.get(f);
      const free = () => !standing.some((c) => c.gridRowAnchorIndex === row && c.gridColumnAnchorIndex === col);
      bring(f, () => { try { if (target.layoutMode === 'GRID' && free()) { target.appendChildAt(f, row, col); return; } } catch { /* outside the library's grid: after the rest */ } target.appendChild(f); });
      if (target.layoutMode === 'NONE') { f.x = x; f.y = bottom + 24; x += f.width + 24; }
    }
  }
  for (const [k, d] of newSlots) {
    // (the key its first slot layer gave it on the set, by the drawing's id: never another the set holds of that name)
    const key = ids[k] && defsOf(target)[ids[k]] ? ids[k] : null, name = nameOf(k);
    if (merged.has(k)) continue;
    if (!key) { missing.say('refused', `slot ${name} (Figma made no property for it)`); continue; }
    const edit = Object.fromEntries(['slotSettings', 'description', 'preferredValues'].filter((f) => d[f] != null && !(Array.isArray(d[f]) && !d[f].length)).map((f) => [f, d[f]]));
    if (Object.keys(edit).length) try { target.editComponentProperty(key, edit); } catch (e) { missing.say('refused', `slot ${name}'s settings (${e.message})`); }
  }
  let orphaned = 0;
  if (!status) for (const t of undrawn) { const used = (await inTime(() => t.getInstancesAsync(), `the instances of ${t.name}`)).length; orphaned += used; removed.push(`variant ${t.name}, with its layers${used ? ` (${used} instance(s) in this file used it)` : ''}`); t.remove(); changed.removed++; }
  if (target.type === 'COMPONENT_SET' && target.layoutMode === 'NONE' && (added.length || changed.removed)) target.resizeWithoutConstraints(Math.max(...target.children.map((c) => c.x + c.width)) + 24, Math.max(...target.children.map((c) => c.y + c.height)) + 24);
  for (const [to, f, paints] of tiled) {
    const now = paints.map((q) => (twins.has(q.sourceNodeId) ? { ...q, sourceNodeId: twins.get(q.sourceNodeId) } : q));
    if (same(now, to[f])) continue;
    changed.layers += await put(to, f, now, true, () => (f === 'strokes' ? to.setStrokesAsync(now) : to.setFillsAsync(now)));
  }
  for (const [to, list, cleared] of acted) {
    const now = moved(list);
    if (same(now, to.reactions)) continue;
    // (`none` clears them, said by the drawing (`unreacted`): Figma stated none)
    // (a drawing that states none leaves the library's own, as a screen drawn in place does: a contract read from code
    // names no prototype, so its silence takes none away; said, with what stays)
    if (!now.length && !cleared) { missing.say('kept', `${to.name}'s ${to.reactions.length} prototype reaction(s) (${to.reactions.map((r) => (r.trigger || {}).type || 'no trigger').join(', ')}: the contract states none, the library's kept)`, whereIs(to)); continue; }
    changed.layers += await put(to, 'reactions', now, true, () => to.setReactionsAsync(now));
  }
  // a drawing whose every variant was moved over is gone already, Figma removing an empty set
  if (!fresh.removed) fresh.remove();
  return { set: target.id, variants: target.type === 'COMPONENT_SET' ? target.children.length : 1, changed, removed, orphaned, props: Object.keys(defsOf(target)), missing: [...missing], unstated: missing.unstated(), layout: res.layout };
}).toString()})(__res, __target, __token, () => { __patching = true; }, __published);
  __release(); }
`;

/* In the scratch file: the drawing recorded for a component, read back as
   each variant's layers with what each is bound to (variable names, the text
   style, the component an instance is of), for verify(). */
/* The library's components by published key, each under the name the snapshot gives it in the library (its page's
   folder with it: Graphic/gold cup): `names`, key → name. `placedOnly`, the keys held only as a main some spec places
   (an icon, or another library's component: its name may be a spec's, its key is not), which namedByKey reads as
   another library's. */
export function keyedNames(dir) {
  const names = {}, placedOnly = new Set();
  let folders = [];
  try { folders = fs.readdirSync(dir).sort(); } catch { return { names, placedOnly }; }
  // each component's own key, and each main its specs place (an icon, which has no spec of its own: Icon/x), named as
  // the library's walk names it there, where the main is the library's own and so has its page
  const placed = {};
  const walk = (o) => { if (!o || typeof o !== 'object') return; if (typeof o.instanceOfKey === 'string' && typeof o.instanceOf === 'string') placed[o.instanceOfKey] ||= componentOfInstance(o.instanceOf); for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v); };
  for (const f of folders) { try { const s = JSON.parse(fs.readFileSync(path.join(dir, f, 'figma.json'), 'utf8')); if (s.key && s.name) names[s.key] = s.name; walk(s); } catch { /* no spec */ } }
  for (const [k, n] of Object.entries(placed)) if (!names[k]) { names[k] = n; placedOnly.add(k); }
  return { names, placedOnly };
}
/* A drawing places the library's components as remote mains, which have no page: the snapshot's walk names one by
   its own name alone (gold cup), where the library names it with its page's folder (Graphic/gold cup), so no reader
   finds its main. Each instance is named back by its key, where the library holds that key and the walk's name is the
   library's less its folder. `keyed` is keyedNames': { names, placedOnly }.
   Ours or another library's is told by key alone, never by name (two libraries share names: a Dialog, an Icon button):
   - a key a spec of the library holds is the library's own;
   - a key held only as a placed main (`placedOnly`) is another library's, whatever its name;
   - a key the library does not hold at all is the drawing's own stand-in where its name is a spec's (placed from its
     page in the scratch file: a component hidden from publishing imports nowhere, and a published one whose import
     failed is drawn there too), else another library's.
   An instance's component is its `instanceOf` cut at the variant (layers.mjs componentOfInstance: a name may hold
   ` / ` of its own, _Label / Default). Below another library's instance nothing is keyed back: a hidden name there is
   that component's own part. A stand-in
   of a hidden name (layers.mjs hiddenFromPublishing) is keyed back to the library's one spec of that name, by its whole
   name or its last part (the walk names a stand-in bare, _Panel for Drawer/_Panel; a name two specs hold, by either, is
   left out), and named as the library names it, its variant kept: the walk's componentName (the snapshot plugin's
   code.js) sets a leading `_` aside where it compares a name with its page but not a `.`, so a .Label on a page Label is
   walked as Label/.Label (a stand-in's key read as another component left its props and layout unheld, 2026-12-02).
   What the walk cannot tell: another library's hidden component placed directly, under its own key, whose name this
   library's one spec bears, is keyed as this one's (the walk records no remote flag). */
export function namedByKey(node, keyed, foreign = false, keyOf = null) {
  if (!keyed || typeof keyed.names !== 'object' || !(keyed.placedOnly instanceof Set)) throw new Error('namedByKey: keyed must be keyedNames\' { names, placedOnly }');
  const { names, placedOnly } = keyed;
  keyOf ||= specKeysByName(names, placedOnly);
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) { for (const x of node) namedByKey(x, keyed, foreign, keyOf); return node; }
  const unheld = !!node.instanceOfKey && !names[node.instanceOfKey] && typeof node.instanceOf === 'string';
  const base = unheld ? componentOfInstance(node.instanceOf) : null, named = unheld ? keyOf.whole.get(base) || keyOf.last.get(lastPart(base)) : null;
  if (!foreign && named && hiddenFromPublishing(names[named])) { node.instanceOfKey = named; node.instanceOf = names[named] + node.instanceOf.slice(base.length); }
  const inner = foreign || (unheld && !named) || (!!node.instanceOfKey && placedOnly.has(node.instanceOfKey));
  const full = node.instanceOfKey && names[node.instanceOfKey];
  if (full && typeof node.instanceOf === 'string' && node.instanceOf !== full) {
    // (its own name may hold a slash: Icon/arrow on a page Icons is the library's Icons/Icon/arrow)
    const b = componentOfInstance(node.instanceOf);
    if (full.endsWith(`/${b}`)) node.instanceOf = full + node.instanceOf.slice(b.length);
  }
  for (const v of Object.values(node)) if (v && typeof v === 'object') namedByKey(v, keyed, inner, keyOf);
  return node;
}
/* A name's last folder part: its page's folders are joined by a bare `/` (Drawer/_Panel), a name's own parts by ` / `
   (_Label / Default), which stay whole. */
const lastPart = (n) => String(n).split(/(?<! )\/(?! )/).pop();
/* The library's specs' names (no key held only by placement), by the whole name (`whole`) and by its last part
   (`last`): name → key, a name two keys hold left out (namedByKey's stand-ins). */
const specKeysByName = (names, placedOnly) => {
  const own = Object.entries(names).filter(([k]) => !placedOnly.has(k));
  const of = (nameOf) => { const keys = new Map(); for (const [k, n] of own) { const x = nameOf(String(n)); keys.set(x, keys.has(x) && keys.get(x) !== k ? null : k); } return new Map([...keys].filter(([, k]) => k)); };
  return { whole: of((n) => n), last: of(lastPart) };
};

/* With no project, the house's own settings (audit-defaults, derived as for a library): its axis order and size axis. */
export const houseSettings = () => req('../snapshot/projects.cjs').flatSettings(JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../standards/audit-settings.json'), 'utf8'))['audit-defaults'], {});

/* A drawing run through the bridge: the one path every drawing takes (the runner's --run and --patch, the battery).
   `exec(code, timeout)` reaches the file `into`. A new drawing goes on drawingPage(name, own), and the file is claimed
   for `project`: a scratch file draws one project's components, as a private one (_Label) is placed from the file's
   own page of that name, so a file two projects draw into places one project's part in the other's drawing
   (2026-11-17). The first project to draw claims it and another is refused; with no project, a file any project claims
   is refused and none is taken. An update in place (`patch`, a set id) is neither placed nor claimed. Returns
   { res, p, ms, notes }; throws a refusal (`refused: …`) or the failure. */
/* The plugin code drawRun runs: an update in place (`patch`, a set id, or { set, editor, drawn }) under PATCH_BEFORE, a new drawing on
   drawingPage(name, own) under the run's `token`. drawingKey hashes it, with token 0, as what a drawing would be. */
const SCREEN_FAILED = `for (const id of __given) { try { const n = await __bounded(figma.getNodeByIdAsync(id), 60000, null); if (n && !n.removed) n.remove(); } catch (x) { /* gone */ } }`;
export function runCode(contract, keys, { own = false, patch = null, token = 0, axisOrder = [], sizeAxis = null, imageVariant = null, mains = null, whole = null, cut = null, arrangement = null, screen = null } = {}) {
  // a screen (the screens leg) is a frame in a copy of a screens file: no drawing page of its own and no record of one
  // (what a screen's drawing made is taken back when it fails: the frame it drew in, the loose parts; never the frame in
  // place, which it never records as made)
  if (screen) return pluginCode(contract, keys, { axisOrder, sizeAxis, imageVariant, mains, screen, before: 'const __page = figma.currentPage; const __given = []; ', failed: SCREEN_FAILED });
  const p = plan(contract, { axisOrder });
  return patch ? pluginCode(contract, keys, { before: typeof patch === 'object' ? PATCH_BEFORE(patch.set, patch) : PATCH_BEFORE(patch), after: PATCH_AFTER, failed: PATCH_FAILED, axisOrder, sizeAxis, imageVariant, mains, whole, cut })
    : pluginCode(contract, keys, { before: BEFORE(drawingPage(p.name, own), token), after: AFTER(p.name), failed: FAILED, axisOrder, sizeAxis, imageVariant, mains, whole, cut, arrangement });
}
/* The fonts a drawing in Figma's cloud could not load because the cloud does not hold them (its loadFontAsync says the
   family or style does not exist there), from the drawing's `missing`: each "family style", once. Another failure to
   load (no answer) is not this. */
export const cloudFontsAbsent = (missing = []) => [...new Set(missing.map((m) => /^font of (.+?) \((?:[^)]*?)could not be loaded/.exec(m)).filter(Boolean).map((x) => x[1]))];
/* What a drawing that cannot be measured prints, its reason after it: eval.mjs keeps the reason as the reading. */
export const UNMEASURED = 'unmeasured: ';
/* The route a drawing goes by and the choice once the bridge was probed: tools/shared/figma-route.mjs owns both (report
   4067e459: one owner for the route to Figma), re-exported here so every caller keeps its import. */
import { drawRoute, chooseRoute } from '../shared/figma-route.mjs';
// (imported for main's own call, the route of a run, and re-exported for the tests and the tools that read it here)
export { drawRoute, chooseRoute };
// a command's end, said: its `stop`
export const endRun = (why, status = 2) => { console.error(why); process.exit(status); };
/* How a command of this folder sends plugin code to Figma: this one's --run and to-figma-tokens.mjs's. By the bridge, or,
   with TOOLKIT_DRAW_ROUTE=cloud, by Figma's cloud with no Figma app open, each scratch file's parts kept once (drawRoute).
   Answers { cloud, exec(code, fileKey, timeout, say), cloudFor }, `say` what the call does there, asked again where it passes (draw-target.mjs sendRefusal); whatever refuses is said to `stop`, which ends the run.
   `libKey` is asked as a call is sent; `long` is why a call may outlast the bridge's budget (services.mjs LONG_MS). */
export async function figmaSender({ where, label, into, libKey, long, stop }) {
  let route; try { route = drawRoute(); } catch (e) { stop(e.message); }
  const cloud = route === 'cloud';
  // (one cloud session per file, shared with the lend and the readback's names: lend.mjs cloudRunner; `keep` false: a
  // short call that needs no kept parts, into a file that may be a project's own, §D 29)
  const cloudFor = async (fileKey, { keep = null } = {}) => {
    try { return await (await import('./lend.mjs')).cloudRunner(where.repo, fileKey, { libKey: libKey(), into, keep }); } catch (e) { return stop(/^refused:/.test(e.message) ? e.message.replace(/^refused: the cloud/, 'refused: the cloud route') : `refused: ${e.message}`); }
  };
  if (cloud) return { cloud, cloudFor, exec: async (code, fileKey, timeout, say) => (await cloudFor(fileKey))(code, timeout, say) };
  const { drawServiceFor, ensureServiceFor, figmaExec, LONG_MS } = await import('../figma-audit/services.mjs');
  // (the service a run started for every library it draws, TOOLKIT_BRIDGE_PORT; else the project's dashboard, started if it
  // is stopped, as the dashboards run on demand; never with a run's port named)
  const svc = drawServiceFor(where.audit) || (process.env.TOOLKIT_BRIDGE_PORT ? null : await ensureServiceFor(where.audit, { fileKey: into, borrow: true }).catch((e) => stop(`refused: ${e.message}`)));
  if (!svc) stop(`refused: the bridge route, and no Desktop Bridge service runs for ${label}: draw through node tools/component-contract/eval.mjs --projects ${label} --draw, or set TOOLKIT_DRAW_ROUTE=cloud to draw through Figma's cloud`);
  return { cloud, cloudFor, exec: (code, fileKey, timeout = LONG_MS, say) => figmaExec(svc, fileKey, code, timeout, { long, ...say }) };
}
/* A lookup's code answering one page of its answer, { page, n }: each page's JSON at most 7 000 characters, so the
   answer is inline (cloud-draw INLINE) in a file where nothing is kept. The walk is the same each time, so the pages
   join into the one answer. */
export const lookupPaged = (code, i) => `const __t = JSON.stringify(await (async () => {\n${code}\n})());
const __p = [];
for (let at = 0; at < __t.length;) { let n = 7000; while (JSON.stringify(__t.slice(at, at + n)).length > 7000) n = Math.floor(n * 0.9); __p.push(__t.slice(at, at + n)); at += n; }
return { page: __p[${Number(i)}] || '', n: Math.max(1, __p.length) };`;
/* What the runner reads while a drawing runs: where it says it is (RUNTIME's step, BEFORE's, AFTER's), when it said so,
   and whose token the file holds. */
/* How long a library's import is waited for, in ms: a choice, unmeasured. The drawing's (WAITS) and the variables writer's (to-figma-tokens.mjs). */
export const IMPORT_WAIT = 8000;
/* How a read is sent through `send` (figmaSender's exec): each names the kind of read it is, by the caller that
   knows its code (draw-target.mjs KINDS), and one that names none is judged by its code (draw-target.mjs sendRefusal), so a write never passes as
   a read. LEAVES: the kinds of the reads here whose code builds something as it reads. */
export const readsBy = (send) => (code, fileKey, timeout, says) => send(code, fileKey, timeout, { does: 'reads', ...says });
export const LEAVES = { lookup: 'memory', readback: 'memory', found: 'wait', walk: 'snapshot' };
export const HEARD = `if (globalThis.__wake) globalThis.__wake(); return [figma.root.getSharedPluginData(${DQ}, 'to-figma-step'), +figma.root.getSharedPluginData(${DQ}, 'to-figma-beat') || 0, figma.root.getSharedPluginData(${DQ}, 'to-figma-running')];`;
/* Where a drawing that outran its time stopped, in words: the step it last said (`heard`, HEARD's answer), how long before
   the end, and whether Figma was answering at all (`silentMs` since it last did): silent, the drawing was busy in calls
   that do not wait (a loop of changes); answering, it waited on a call that never came back. A step said before the run
   began is an earlier run's: this one said none. A file holding another run's token (`token`, this run's; tokens are
   start times) was taken over when that token is later, and held by an earlier run still when it is earlier: either
   way the step it holds is the other run's, never named as this one's. */
export function stalledAt(heard, startedAt, silentMs, now = Date.now(), token = null) {
  const [what, beat, running] = Array.isArray(heard) ? heard : ['', 0, ''];
  if (token != null && running && running !== String(token)) return Number(running) > Number(token) ? 'Where it stopped: it was taken over by a newer run, so where it stopped is not known (the step the file holds is the newer run\'s).' : 'Where it stopped: an earlier run still held the file; this one never began.';
  const busy = silentMs >= 15000 ? `; Figma answered nothing in its last ${Math.round(silentMs / 1000)} s, so it was busy in calls that do not wait, not waiting on one` : '';
  if (!what || !beat || beat < startedAt) return `Where it stopped: it said no step of its own, so before its first (the file's pages loaded, the claim checked)${busy}.`;
  return `Where it stopped: ${what} (its last step, said ${Math.round((now - beat) / 1000)} s before it was given up on)${busy}.`;
}
/* What a refusal says where Figma answered neither the read nor the read of where the file stood after it: eval.mjs
   stops after three in a row, and its retry pass at the first (a frozen Figma cost some 140 s a component, unstopped). */
export const NOT_ANSWERING = 'Figma not answering';
/* What the file held when read once more after a read went unanswered (`heard`, HEARD's answer, null where that went
   unanswered too), said after a refusal: Figma not answering, or a drawing still holding the file named with its last
   step in the words eval.mjs waits out (`still running in this file`); a step no run holds is a finished run's: none. */
const heldBy = (heard, now) => {
  if (!Array.isArray(heard)) return `; ${NOT_ANSWERING}: the read of where the file stood went unanswered too`;
  const [step, beat, running] = heard;
  return running ? `; another drawing is still running in this file, last at ${step || 'no step'} (${Math.round((now - (beat || +running)) / 1000)} s before)` : '';
};
/* The drawing's first read, the file's owner, left unanswered: refused as Figma busy, nothing changed, with the row
   eval.mjs draws again after the rest, and where it stopped said: before its first step, and what the file held (heldBy). */
export function ownerSilent(heard, now = Date.now()) {
  const what = "the scratch file's owner, before the drawing";
  return Object.assign(new Error(`refused: Figma busy: refused at ${what}; nothing was changed. Where it stopped: at its first read of the file, before any step of its own${heldBy(heard, now)}.`), { unanswered: [`${what} (no answer: Figma busy)`] });
}
/* A read of --verify's (`what`: the drawing read back, the drawn set found, the walk of it), through exec(code, ms),
   timed out: where the file stands read once, bounded (HEARD, a read that does not wait). Unanswered too, or a drawing
   holding the file, it was Figma busy: refused with the row eval.mjs keeps the last reading for and draws again after
   the rest, which read stopped said (the silence after a large drawing's readback, 2026-12-01). Answered with the file
   free, the read itself outran its time: thrown as that (`outran`), a failure read back, so a read too slow for its
   bound is named, never taken for a busy Figma on every run. A value Figma's host threw that no text can hold (the
   cloud's guard says it so; Figma's own answer was "[unsupported type]") is read once more: it came and went on the
   same read of the same set, 2026-12-07 (failed in a run, the same by hand), and a read changes nothing. Any other
   failure is thrown as it was. */
export const HOST_THREW = /a value that cannot be said|\[unsupported type\]|An unexpected error occurred/;
/* Figma's own failure of a call, "An unexpected error occurred" (with its debug id): not the drawing's. Run 5,
   2026-12-07: a drawing and a read back each failed so once, and drew and read whole by hand twice after. Marked as
   gone unanswered, it takes the path a silent import takes: eval.mjs keeps the last reading and draws it again after
   the rest. → the error, marked, or as it was. */
export const FIGMA_FAULT = /An unexpected error occurred/;
export const figmaFault = (e, what) => {
  if (!e || e.unanswered || !FIGMA_FAULT.test(e.message || '')) return e;
  const id = ((e.message || '').match(/Debug UUID: ([0-9a-f-]+)/i) || [])[1];
  return Object.assign(e, { unanswered: [`${what} (no answer: Figma's own error, "An unexpected error occurred"${id ? `, debug id ${id}` : ''})`] });
};
/* The walk of a drawn set read whole: one that gave up on a layer (the walk's `unanswered`, a main or a layer Figma left
   unanswered past its wait) recorded it as nothing there, and the readback scored those as differences: 111 instance rows
   of carbon's Accordion item and 62 of atlassian's said "drawn: none" while the drawing held every one, read whole once
   asked again (2026-12-07). It is read once more; given up on again, it is refused as Figma busy, never measured. */
export const walkedWhole = async (once, settle) => {
  let live = await once();
  if (live && live.unanswered) live = await once();
  // a component lookup by key the desktop app never answered is asked once of Figma's REST API (settleWalk): a key it
  // names or says is gone is an answer, and the reading stands
  let why = '';
  if (live && live.unanswered && settle) { const r = await settle(live); live = r.live; why = r.why || ''; }
  if (live && live.unanswered) {
    const where = (live.unread || []).slice(0, 3).map((u) => `${u.kind} ${u.id}`).join(', ');
    throw Object.assign(new Error(`refused: Figma busy: the walk of the drawn set left ${live.unanswered} read(s) unanswered twice (${where}); it was not measured${why ? `: ${why}` : ''}`), { unanswered: [`the walk of the drawn set (no answer: ${live.unanswered} read(s) given up on, twice${where ? `: ${where}` : ''}${why ? `; ${why}` : ''})`] });
  }
  return live;
};
/* The component lookups a walk gave up on, settled through settleUnseen (the snapshot's own: GET /v1/components/:key,
   404 = gone, an answer): the walk's `unanswered`/`unread` stand as a snapshot payload's meta, so the same code names
   (preferredNames) and counts them. What REST cannot answer stays unread, with Figma's own words when the token was
   refused (`why`). */
export const settleWalk = async (live, { token, send, sleep } = {}) => {
  const unread = live.unread || [];
  if (!unread.some((u) => u.kind === 'component')) return { live };
  if (!token) return { live, why: 'no Figma token to ask the REST API' };
  const { settleUnseen } = await import('../snapshot/mcp.mjs');
  const meta = { variablesUnanswered: live.unanswered, unansweredLookups: unread };
  const payload = { tokens: { _meta: meta }, components: live.components };
  payload.lookups = unread;
  await settleUnseen(payload, { token, ...(send && { send }), ...(sleep && { sleep }) });
  const left = (payload.lookups || []).slice(0, 40), n = meta.variablesUnanswered || 0;
  const out = { ...live, unanswered: n, unread: left };
  if (!n) { delete out.unanswered; delete out.unread; }
  return { live: out, why: meta.restRefused };
};
export const busyRead = (exec, what, now = Date.now) => async (code, ms) => {
  try { return await exec(code, ms); } catch (first) {
    let e = first;
    if (HOST_THREW.test(e.message)) { try { return await exec(code, ms); } catch (again) { e = again; } }
    if (!/timed out|plugin_timeout|held: the file is busy/i.test(e.message)) throw e;
    const heard = await exec(HEARD, 10000).catch(() => null), s = Math.round(ms / 1000);
    if (Array.isArray(heard) && !heard[2]) throw Object.assign(new Error(`${what} outran its ${s} s: Figma answered a read at once after it, with no drawing holding the file, so the read is too slow for its time, not Figma busy`), { outran: true });
    throw Object.assign(new Error(`refused: Figma busy: refused at ${what}, reading the drawing back; nothing was changed. Where it stopped: ${what}, unanswered in ${s} s${heldBy(heard, now())}.`), { unanswered: [`${what} (no answer: Figma busy)`] });
  }
};
/* Whether a screen may be drawn into `into`, the one gate of the screens leg (eval.mjs --screens and to-figma --screen
   both ask it): a project's library is never drawn into (the user, 2026-12-10); its registered screens file only in
   place, asked so (--in-place, the screens skill's ask); any other file it or another project registers never; a copy
   always. `facts`: the registered files (draw-target.mjs). The refusal's words, or null. */
export function screenTargetRefusal(where, label, into, { inPlace = false, facts = registeredFiles() } = {}) {
  const keysOf = (f) => [].concat(f || []).map((x) => x && x.key).filter(Boolean);
  const files = where.files || {}, bad = keyRefusal(into);
  if (bad) return bad;
  if (keysOf(files.library).includes(into)) return `${into} is ${label}'s library: the screens leg never draws into a library`;
  if (keysOf(files.screens).includes(into)) return inPlace ? null : `${into} is ${label}'s registered screens file (production): the screens leg draws into a copy of it; drawing in place is the screens skill's, asked with --in-place`;
  if (Object.values(files).flatMap(keysOf).includes(into)) return `${into} is one of ${label}'s registered files (production), not its screens file: never drawn into`;
  return registeredRefusal(into, facts);
}
/* The scratch file's owner as a file claimed before the claim moved to shared plugin data (2026-12-04) holds it: its
   private plugin data, which only the bridge reads; the claim is written shared from then on. */
const LEGACY_OWNER = "(() => { try { return figma.root.getPluginData('round-trip-project'); } catch (e) { return ''; } })()";
export async function drawRun(exec, contract, keys, { into = 'the file', project = null, own = false, patch = null, axisOrder = [], sizeAxis = null, imageVariant = null, mains = null, whole = null, cut = null, arrangement = null, cloud = false, screen = null } = {}) {
  const p = plan(contract, { axisOrder });
  // (a screen in a copy claims it as any scratch file is claimed; in place, the project's own screens file, none is written)
  if (!patch && !(screen && screen.inPlace)) {
    // the file's owner, the drawing's first read of the file's own: a minute, as any such read (RUNTIME's `local`), its
    // silence Figma busy, refused with nothing changed and the row eval.mjs draws again after the rest, where the file
    // stands read once more, bounded (ownerSilent). Thirty seconds with no step named failed the component drawn after
    // an 840-variant one, Figma still busy for 35 s after that drawing's readback (2026-12-01)
    const owner = await exec(project ? `const p = figma.root.getSharedPluginData(${DQ}, 'round-trip-project') || ${LEGACY_OWNER};${cloud && !screen ? ` if (!p) { ${UNRECORDED} if (__u.length) return { unrecorded: __u }; }` : ''} if (!p) figma.root.setSharedPluginData(${DQ}, 'round-trip-project', ${JSON.stringify(project)}); return p || null;` : `return figma.root.getSharedPluginData(${DQ}, 'round-trip-project') || ${LEGACY_OWNER} || null;`, 60000).catch(async (e) => {
      if (!/timed out|plugin_timeout|held: the file is busy/i.test(e.message)) throw e;
      throw ownerSilent(await exec(HEARD, 10000).catch(() => null));
    });
    if (owner && owner.unrecorded) throw new Error(`refused: ${into} has no owner claim the cloud can read, and ${owner.unrecorded.length === 1 ? 'a page holds' : `${owner.unrecorded.length} pages hold`} content with no shared record (${owner.unrecorded.slice(0, 5).join(', ')}): drawings made before the records moved to shared plugin data keep theirs where only the Desktop Bridge reads, so run eval.mjs --adopt-legacy through the Bridge first (a file this tool never drew in has nothing to adopt: draw through the Bridge once to claim it)`);
    if (owner && owner !== project) throw new Error(`refused: ${into} is ${owner}'s scratch file; draw ${project || p.name} into a file of its own (a private component is placed from the file's own page by name, so two projects in one file mix their parts)`);
  }
  const t0 = Date.now();
  // importing the library's variables and components is most of a drawing's time
  // the plugin runs a long execution only while a message is in flight: with none, it sat at one call
  // for a minute, and advanced only while another call ran. A no-op every 2 s keeps it going
  // (and each one reads where the drawing says it is, to-figma-step, kept with when Figma last answered: said if it
  // outruns its time, which with no hint of where cost three redraws of one component, 2026-11-30)
  // (in Figma's cloud a call runs to its end with nothing in flight, and each read is an agent's session: none is sent)
  let drawing = !cloud, heard = null, answered = Date.now(), rested = () => {};
  const awake = (async () => { while (drawing) { const r = await exec(HEARD, 5000).catch(() => null); if (Array.isArray(r)) { heard = r; answered = Date.now(); } if (drawing) await new Promise((r) => { const t = setTimeout(r, 2000); rested = () => { clearTimeout(t); r(); }; }); } })();
  // this run's token, chosen here so the runner can take back its own and no other
  const token = Date.now();
  const code = runCode(contract, keys, { own, patch, token, axisOrder, sizeAxis, imageVariant, mains, whole, cut, arrangement, screen });
  // nine minutes for either: a drawing of 300 variants that import their graphics outran two in a background Figma, and a
  // run the runner gives up on goes on in Figma, holding the file; one that times out here may still be changing it
  let res;
  try { res = await exec(code, 540000); } catch (e) {
    // a drawing given up on has its token taken back, so it stops at its next call to Figma and clears what it made
    // (an update in place keeps its own), and where it stopped is read once more and said with the failure
    if (/timed out|plugin_timeout/i.test(e.message)) {
      const silent = Date.now() - answered;
      const last = await exec(`${patch ? '' : `if (figma.root.getSharedPluginData(${DQ}, 'to-figma-running') === '${token}') figma.root.setSharedPluginData(${DQ}, 'to-figma-running', ''); `}${HEARD}`, 10000).catch(() => null);
      if (Array.isArray(last)) heard = last;
      // (an update in place holds a token of its own, so is never said taken over)
      e.message = `${e.message} ${stalledAt(heard, t0, silent, Date.now(), patch ? null : token)}`;
    }
    throw e;
  } finally { drawing = false; rested(); await awake; }
  if (res && res.refused) throw Object.assign(new Error(`refused: ${res.refused}`), res.unanswered ? { unanswered: res.unanswered } : {});
  // a prop or value Figma cannot draw: the library's combinations at it stay a difference, said by the caller
  return { res, p, ms: Date.now() - t0, notes: [...p.notDrawn.map((x) => `not drawn: ${x}`), ...p.unplaced, ...p.unheld] };
}

/* The set last drawn for a component, as code Figma runs: the one its page's record names, or null. Never found by its
   name, which any set on the page may have. */
export const DRAWN_SET = (name, pageName = name) => `(await (async () => {
  ${waiting(60000)}
  await __pages();
  const page = figma.root.children.find((p) => p.name === ${JSON.stringify(pageName)});
  const id = page && JSON.parse(page.getSharedPluginData(${DQ}, 'drawings') || ${PRIVATE('page', 'drawings')} || '{"by":{}}').by[${JSON.stringify(name)}];
  return id ? __asked(figma.getNodeByIdAsync(id), 'the drawn set') : null;
})())`;

const READBACK = async (name, id = null, pageName = name) => {
  await __pages();
  const page = figma.root.children.find((p) => p.name === pageName);
  const rec = page && JSON.parse(page.getSharedPluginData(DATA_NS, 'drawings') || (() => { try { return page.getPluginData('drawings'); } catch (e) { return ''; } })() || '{"by":{}}');
  // a set patched in place is read by its own id, wherever it is
  const drawing = (id || (rec && rec.by[name])) && await __asked(figma.getNodeByIdAsync(id || rec.by[name]), 'the drawn set');
  if (!drawing) return { missing: `no recorded drawing of ${name}` };
  const ids = new Set(), out = [], mainOf = new Map();
  const varOf = (b) => (b && b.type === 'VARIABLE_ALIAS' ? b.id : null);
  // a component of one variant is its own; a set's are inside it
  for (const comp of drawing.type === 'COMPONENT' ? [drawing] : drawing.findAll((n) => n.type === 'COMPONENT')) {
    const layers = {};
    const mains = [];
    const walk = (n, inInstance) => {
      const fill = Array.isArray(n.fills) && n.fills[0]; const stroke = Array.isArray(n.strokes) && n.strokes[0];
      const e = { type: n.type, visible: n.visible,
        fill: fill ? varOf(fill.boundVariables && fill.boundVariables.color) : null,
        stroke: stroke ? varOf(stroke.boundVariables && stroke.boundVariables.color) : null,
        radius: varOf(n.boundVariables && n.boundVariables.topLeftRadius), gap: varOf(n.boundVariables && n.boundVariables.itemSpacing),
        paddingLeft: varOf(n.boundVariables && n.boundVariables.paddingLeft), textStyleId: n.type === 'TEXT' ? n.textStyleId : null, effectStyleId: typeof n.effectStyleId === 'string' && n.effectStyleId ? n.effectStyleId : null };
      for (const k of ['fill', 'stroke', 'radius', 'gap', 'paddingLeft']) if (e[k]) ids.add(e[k]);
      // (what a text's own fields are bound to, run by run: the text's own list says a field part bound as one bound whole,
      // figma-fact:part-bound-reads-as-bound; a run not bound is said beside the others)
      if (n.type === 'TEXT') { const bound = e.bound = {}, runs = n.getStyledTextSegments(['boundVariables']).map((r) => r.boundVariables || {});
        for (const f of new Set(runs.flatMap(Object.keys))) if (f !== 'fills') { bound[f] = [...new Set(runs.map((b) => varOf(b[f])))]; for (const x of bound[f]) if (x) ids.add(x); } }
      if (n.type === 'INSTANCE') mains.push([e, n]);
      // an instance's own drawn colour is on its vector, inside it
      if (n.type === 'INSTANCE') { const v = n.findOne((x) => x.type === 'VECTOR'); const p = v && ((v.strokes && v.strokes[0]) || (v.fills && v.fills[0])); e.inner = p ? varOf(p.boundVariables && p.boundVariables.color) : null; if (e.inner) ids.add(e.inner); }
      layers[n === comp ? '(root)' : n.name] = e;
      if (n.type !== 'INSTANCE' && 'children' in n) for (const c of n.children) walk(c, inInstance);
    };
    walk(comp, false);
    // what an instance is of, read after the walk (dynamic-page access: asynchronously)
    for (const [e, n] of mains) { const mc = await __asked(n.getMainComponentAsync(), 'the main component of an instance'); mainOf.set(e, mc ? (mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent.name : mc.name) : null); }
    out.push({ variant: comp.name, layers });
  }
  const names = {};
  for (const v of await __asked(Promise.all([...ids].map((id) => figma.variables.getVariableByIdAsync(id))), 'the variables the drawing is bound to')) if (v) names[v.id] = v.name;
  const styles = {};
  for (const sid of new Set(out.flatMap((v) => Object.values(v.layers).map((e) => e.textStyleId).filter((x) => typeof x === 'string' && x)))) { const st = await __asked(figma.getStyleByIdAsync(sid), 'a style of the drawing'); if (st) styles[sid] = st.name; }
  for (const sid of new Set(out.flatMap((v) => Object.values(v.layers).map((e) => e.effectStyleId).filter(Boolean)))) { const st = await __asked(figma.getStyleByIdAsync(sid), 'a style of the drawing'); if (st) styles[sid] = st.name; }
  // (each layer told anew, with names for its ids: a read sets nothing on what it read)
  const named = (e) => {
    const { textStyleId, effectStyleId, ...own } = e, read = (x) => (x ? names[x] || x : x);
    return { ...own, fill: read(e.fill), stroke: read(e.stroke), radius: read(e.radius), gap: read(e.gap), paddingLeft: read(e.paddingLeft), ...(e.inner && { inner: read(e.inner) }),
      ...(e.bound && { bound: Object.fromEntries(Object.entries(e.bound).map(([f, xs]) => [f, xs.map((x) => read(x) || 'none').join(', ')])) }),
      ...(mainOf.has(e) && { instanceOf: mainOf.get(e) }), ...(textStyleId && { textStyle: styles[textStyleId] || null }), ...(effectStyleId && { effect: styles[effectStyleId] || null }) };
  };
  return { variants: out.map((v) => ({ variant: v.variant, layers: Object.fromEntries(Object.entries(v.layers).map(([name, e]) => [name, named(e)])) })) };
};

/* READBACK as a plugin runs it, in a call given `ms`. */
export const readbackSource = (name, id = null, pageName = name, ms = 60000) => `${waiting(ms)}\nconst DATA_NS = ${DQ}; return (${READBACK.toString()})(${JSON.stringify(name)}, ${JSON.stringify(id)}, ${JSON.stringify(pageName)});`;

/* The drawing against the contract it was drawn from, value by value: each
   variant's layers, by name, against what the plan says they carry. The
   third side of contract (Figma's), contract (code's) and drawing. */
export function verify(p, drawn, isVar = varNamer()) {
  // a variant's name, its values in one order: a library may order its axes otherwise
  const byValues = (n) => String(n).split(', ').sort().join(', ');
  const rows = [];
  for (const v of p.variants) {
    // a component of one variant is drawn under the component's name, not a variant's
    const d = (drawn.variants || []).find((x) => byValues(x.variant) === byValues(v.name)) || (p.variants.length === 1 && (drawn.variants || []).length === 1 ? drawn.variants[0] : null);
    if (!d) { rows.push({ variant: v.name, what: 'the variant', verdict: 'not drawn' }); continue; }
    // the instance a part sits inside, if any: such a part is that component's own layer, drawn as an override at most
    const host = (id) => { for (let up = v.anatomy[id].parent; up && v.anatomy[up]; up = v.anatomy[up].parent) if (v.anatomy[up].kind === 'instance') return up; return null; };
    for (const [id, e] of Object.entries(v.anatomy)) {
      const inside = host(id);
      if (inside) {
        const at = d.layers[v.anatomy[inside].name];
        if (e.kind === 'graphic' && e.background && at) rows.push({ variant: v.name, what: `${e.name} colour`, want: e.background, got: at.inner || null, verdict: e.background === at.inner ? 'same' : at.inner ? 'differs' : 'not bound' });
        continue;
      }
      const layer = d.layers[id === 'root' ? '(root)' : e.name];
      if (!layer) { rows.push({ variant: v.name, what: e.name, verdict: 'not drawn' }); continue; }
      const checks = [];
      const tok = (t) => (isVar(t) ? t : null);
      // (its style by name; a type of its own fields has none, and is held by each field a token names)
      if (e.kind === 'text') { const t = typeRead(e, WEIGHTS); checks.push(['text style', t.style, layer.textStyle], ...t.bound.map(([f, token]) => [f, token, (layer.bound || {})[f]]), ['colour', e.color, layer.fill]); }
      if (e.kind === 'graphic') checks.push(['colour', e.background, layer.inner || layer.fill]);
      if (e.kind === 'instance') checks.push(['component', e.component, layer.instanceOf]);
      if (e.kind === 'container') {
        checks.push(['fill', e.background, layer.fill], ['radius', tok(e.radius), layer.radius], ['border', tok(e.border && e.border.color), layer.stroke], ['shadow', e.shadow && e.shadow !== CLEARED && !/\(/.test(e.shadow) ? e.shadow : null, layer.effect]);
        if (e.layout) checks.push(['gap', tok(e.layout.gap), layer.gap], ['padding', tok(e.layout.padding && e.layout.padding.start), layer.paddingLeft]);
      }
      // only what the contract names: a value it does not give is nothing to check
      // a component by its name or, as a swap names it, its last name ("check" for Icon/check)
      const is = (what, want, got) => want === got || (what === 'component' && typeof got === 'string' && want.split('/').pop() === got);
      for (const [what, want, got] of checks) if (want) rows.push({ variant: v.name, what: `${e.name} ${what}`, want, got: got || null, verdict: is(what, want, got) ? 'same' : got ? 'differs' : 'not bound' });
    }
  }
  return rows;
}

/* verify's record, `<report>.drawn.json`: written when its rows changed, else
   left as it is, so a run that found what the last one found changes no file. */
export function writeDrawn(out, rows) {
  try { if (JSON.stringify(JSON.parse(fs.readFileSync(out, 'utf8')).rows) === JSON.stringify(rows)) return false; } catch { /* none yet, or unreadable: write it */ }
  fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), rows }, null, 2) + '\n');
  return true;
}

/* The index's entry for a component of that name. Where two libraries hold one (web and iOS), the one in the file
   asked of, else the one of its published key (`keyAt`: an entry's); none where neither tells, never the first. */
export function entryOf(index, name, { file, key, keyAt = () => null } = {}) {
  const named = Object.keys(index).filter((k) => index[k].name === name);
  if (named.length < 2) return named[0];
  const only = [named.filter((k) => file && index[k].file === file), key ? named.filter((k) => keyAt(k) === key) : []].find((xs) => xs.length === 1);
  return only && only[0];
}

/* The library component --verify holds a drawing to: { folder, file }, nothing where the library has none of that
   name, `refused` where it has several and none is told apart. An explicit --library is always the one held to, and
   chooses among several by its own key. */
export function heldTo(index, name, { folder, library, libraryKey, key, keyAt, fileOf, exists = () => true }) {
  const at = folder || entryOf(index, name, { key: libraryKey || key, keyAt });
  if (at) {
    const file = library || fileOf(at);
    return exists(file) ? { folder: at, file } : { refused: `refused: no contract at ${file}, so the drawing cannot be held to it; check --folder, or snapshot the library again` };
  }
  if (Object.values(index).some((x) => x.name === name)) return { refused: `refused: the library has several components called ${name} and none is told apart, so the drawing cannot be held to one; pass --folder <its folder>` };
  return library ? { file: library } : {};
}

/* The live walk as the stored snapshot recorded it, so the same library is never a change: a field a later walk began
   to record is left out of the live read where the stored snapshot does not record it. Which fields it records is the
   store's one version gate (store.cjs knownFor, as geometry's knownOf asks it), per file: every field where the
   component's own file was snapshotted by the walk's own release, else those any spec of that file records. The fields: a text with no style's size and
   face (0.82.0 on; derive then says its values, spacing and case), each layer's place among all its parent's children
   (`index`, 0.83.0 on; derive orders two layers two booleans show by it), a vector's outline and paths (0.85.0, 0.86.0).
   `comp` is the walk's, its variants whole; `known` null (no stored snapshot to ask) leaves nothing out. */
const SIZED = ['fontSize', 'fontFamily', 'fontStyle'];
/* The Figma leg's compare, one function for --verify and for mutate.mjs: the walk's reading of a drawn set (`comp`), as
   the stored snapshot records it (walkedAs), derived and held to the library's contract (`held`, its contract.json), and
   the reading itself, before derive drops what it does not keep, held to the stored figma.json (`snap`) layer by layer
   (geometry.mjs), against the fields the library's snapshot records anywhere (`known`), an instance's unrecorded layers
   its main's in the store where the other side recorded them (`mainOf`, geometry's mainsIn), in the contract compare too
   (geometry's openedAs: an instance the library recorded the layers of and the drawing left bare, opened from its main
   at the instance's text props before it is derived, 2026-12-01), and a drawn instance's glyph, which the walk reads only
   of the file's own mains, the store's for its key (`glyphOf`, geometry's glyphsIn). */
export function heldToLibrary(held, comp, snap, { names, deriveOptions, mains, known, mainOf = null, libraryRelease, tokens = null, glyphOf = null }) {
  // (a library walked before 0.127.0 stored what places and sizes a layer at two decimals: the drawing's layers held at
  // those two before they are derived, as the geometry pass holds them, or a layer Figma keeps 0.001 wide, which the
  // library stored 0, was no longer its main's own and read as a layer of the instance: a slider's rail, 2026-12-10)
  const walked = atWalked(walkedAs(comp, known), libraryRelease !== undefined && (!libraryRelease || req('../snapshot/spec.cjs').versionLess(libraryRelease, '0.127.0')));
  const read = mainOf && snap ? openedAs(snap, walked, mainOf) : walked;
  const now = req('./derive.cjs').derive(req('../snapshot/spec.cjs').compact(read), names, deriveOptions);
  return { rt: roundTrip(held, now, { mains, libraryRelease }), geo: snap ? geometry(snap, walked, { known, mainOf, libraryRelease, aliases: collectionAliases(tokens), glyphOf }) : null };
}
const atWalked = (comp, two) => (!two ? comp : JSON.parse(JSON.stringify(comp), (k, v) => {
  if (v && typeof v === 'object' && typeof v.type === 'string') {
    for (const f of ['w', 'h', 'x', 'y', 'rotation']) if (typeof v[f] === 'number') v[f] = r2(v[f]);
    if (v.visual && typeof v.visual === 'object') for (const f of ['x', 'y', 'w', 'h']) if (typeof v.visual[f] === 'number') v.visual[f] = r2(v.visual[f]);
  }
  return v;
}));
export function walkedAs(comp, known) {
  if (!known) return comp;
  const keep = (f) => known.has(f);
  if ([...SIZED, 'index', 'outline', 'paths', 'listType'].every(keep)) return comp;
  // (a node is a layer by its type: a prop or a link named index is not one)
  return JSON.parse(JSON.stringify(comp), (k, v) => {
    if (v && v.textStyle === 'literal') for (const f of SIZED) if (!keep(f)) delete v[f];
    if (v && !keep('index') && typeof v.type === 'string' && typeof v.index === 'number') delete v.index;
    if (v && v.type === 'VECTOR') for (const f of ['outline', 'paths']) if (!keep(f)) delete v[f];
    // (whether a list-spaced text holds a list, walk 0.138.0: a library walked before it keeps the spacing in its contract,
    // derive.cjs dropUnlistedSpacing, so the drawing's walk is held to it without the type, as the library would be)
    if (v && v.type === 'TEXT' && !keep('listType')) delete v.listType;
    return v;
  });
}

/* What the Figma leg's compare reads of the store, read once for every component held to it: the tokens, the index,
   every stored spec (lazily: the version gate and an instance's main), the names placed instances are keyed by, each
   component's derive settings, and the library's components by name (`mains`, as eval.mjs measures with them).
   `walkVersion` is the snapshot walk's VERSION, which read the drawing. */
export function storeContext(where, { mains, walkVersion }) {
  const tokens = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8'));
  let index = {}; try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index: no names, no files */ }
  let specs = null, keyed = null, mainOf = null, glyphs = null;
  const specsOf = () => (specs ||= Object.fromEntries(req('../snapshot/store.cjs').readSpecs(where.paths.components, { compact: true }).map((x) => [x.folder, x.spec])));
  return { where, tokens, index, names: Object.values(index).map((x) => x.name), mains, walkVersion, specsOf,
    keyed: () => (keyed ||= keyedNames(where.paths.components)), mainOf: () => (mainOf ||= mainsIn(specsOf(), { release: oldestRelease(tokens) })),
    glyphOf: () => (glyphs ||= glyphsIn(specsOf())).of,
    deriveOptions: req('../snapshot/projects.cjs').deriveOptionsFor(where.paths.components) };
}
/* Where the library recorded an instance's layers, in its stored figma.json: each tree's name → the places (each layer's
   number among its parent's recorded ones, from the root, dotted; the places joined by a comma) of its instances that hold
   layers. The reading of a drawing is given it (the walk's WHOLE_AT) and records the layers of the instance at each
   place alike: the library's holds one wherever Figma lists an override on it or inside it, same-value ones included, and a
   drawing made without them recorded none there, its layers read as missing (a menu's list items, a form's checkboxes).
   {} where nothing is stored. A lone component (no set) is its own tree, named by the layer's name, and the drawing
   names it `drawn` (its page's name before it: Page/Name), so its trees, flipped ones beside it (`Name, X=True`), are keyed
   by the drawn name: under the stored one, no tree of the drawing's walk matched and none of its places was read alike (a
   page layout's create button read with no layers, 2026-12-10). */
export function wholeAtOf(snap, drawn = null) {
  const out = {};
  if (!snap) return out;
  // (null where a stored one cannot be resolved: given, even empty, the walk opens another file's main only where it names one)
  let spec; try { spec = req('../snapshot/spec.cjs').resolve(structuredClone(snap)); } catch { return null; }
  const base = !('set' in snap) && drawn && snap.default && snap.default.name;
  const named = (k) => (base && (k === base || k.startsWith(`${base}, `)) ? drawn + k.slice(base.length) : k);
  for (const v of spec.variants || []) {
    const at = [];
    (function go(n, trail) { (n.children || []).forEach((c, i) => { const here = [...trail, i]; if (c.instanceOf && (c.children || []).length) at.push(here.join('.')); go(c, here); }); })(v, []);
    if (at.length) out[named(v.name)] = at.join(',');
  }
  return out;
}

/* The walk's MODE_COPIES for the drawing of `name`, as code run in Figma before the walk: the collections the library's own
   component of that name (`Page/Name` or its last part, on no page a drawing is on) sets explicit modes on, by id. Figma
   keeps a mode the drawing sets on a version of a remote collection of its own choosing (probed 2026-12-10: asked on the
   version of nine modes, kept on another of the key; on a frame, the one of two), which may hold no mode of that id, so the
   walk of the drawing alone could not name it; the snapshot walk names it by these (laterModeVersions). */
export const modeCopiesCode = (name, ms = 120000) => ` const MODE_COPIES = await (async () => { const DATA_NS = ${DQ}; const DRAWING_PAGE = ${JSON.stringify(DRAWING_PAGE)}; const drawnPageOf = ${drawnPageOf.toString()}; const name = ${JSON.stringify(name)}; ${waiting(ms)}
 await __pages(); const ids = new Set(); for (const r of figma.root.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).filter((n) => (n.name === name || name.endsWith('/' + n.name)) && !drawnPageOf(n))) for (const n of [r, ...r.findAll(() => true)]) { try { for (const id of Object.keys(n.explicitVariableModes || {})) ids.add(id); } catch (e) { /* a layer Figma cannot read now: passed by */ } } return [...ids]; })();`;
/* The walked drawing of `folder` (`comp`, as --verify read it, before its instances are named by key) held to the
   library's contract (`held`) and to the store as it stands (ctx, storeContext): heldToLibrary with every input read
   from the store now. --verify calls it as it draws, eval.mjs measure each time it reports, so a re-snapshot or a change
   to the compare is measured again without drawing again. `comp` is left as given. { rt, geo } */
export function heldInStore(ctx, folder, held, comp) {
  const { compact } = req('../snapshot/spec.cjs');
  let snap = null; try { snap = JSON.parse(fs.readFileSync(path.join(ctx.where.paths.components, folder, 'figma.json'), 'utf8')); } catch { /* none stored: the walk as read */ }
  const named = namedByKey(structuredClone(comp), ctx.keyed());
  const file = (ctx.index[folder] || {}).file;
  // (per file: the release that recorded this component's own file, over every spec that file recorded)
  const known = snap && knownOf(ctx.tokens, { ...ctx.specsOf(), [folder]: compact(snap) }, ctx.walkVersion, { file, fileOf: (k) => (ctx.index[k] || {}).file });
  return heldToLibrary(held, named, snap, { names: ctx.names, deriveOptions: ctx.deriveOptions(folder), mains: ctx.mains, known, mainOf: ctx.mainOf(), libraryRelease: releaseOf(ctx.tokens, file), tokens: ctx.tokens, glyphOf: ctx.glyphOf && ctx.glyphOf() });
}
/* The walked drawing as <component>.roundtrip.json keeps it (`walked`): gzipped JSON, base64. A walk of a large set is
   megabytes; gzip takes it to a few per cent. */
export const packWalked = (comp) => gzipSync(JSON.stringify(comp), { level: 9 }).toString('base64');
export const unpackWalked = (s) => JSON.parse(gunzipSync(Buffer.from(s, 'base64')).toString('utf8'));

/* What a drawing of contract `c` takes from the project before the library file is asked (the --run path's own
   preparation): its plan and wants, the page it goes on, the keys and values the store gives (storeKeys, the styles'
   colours, effects, each wanted token's value in the compared mode, the modes, text variables), what is left to look
   up in the library file (`missing`), and the options pluginCode draws with (the library's arrangement of the set and
   the instances its spec keeps whole, by `folder`). `settings` drawSettings, `into` the file drawn into, `mains` the
   library's components by name; `specsOf` (the store's compact specs) and `deriveOptions` (the library's derive
   settings) given where many drawings share them, read here where not. */
/* What a text style records, by key, for a text drawn without it: its face ({ family, style: its weight as Figma names
   it }), size and line height in pixels (a ratio below 4 is of its size, as oracle-dom reads it; none recorded: auto). */
export function styleValuesOf(tokenFile, keys) {
  const want = new Set(keys || []), out = {};
  for (const t of (tokenFile && tokenFile.textStyles) || []) if (t && want.has(t.key) && t.family && t.weight && t.size) {
    const lh = typeof t.lineHeight === 'number' ? (t.lineHeight < 4 ? Math.round(t.lineHeight * t.size * 100) / 100 : t.lineHeight) : null;
    out[t.key] = { fontName: { family: t.family, style: t.weight }, size: t.size, lineHeight: lh };
  }
  return out;
}
export { hiddenStyleKeys, hiddenVarKeys, lendable, lentSince, preferredKeys };
/* derive's groups (the variant's `when` as JSON → its ids) by the variant's name as the plan gives it, as `whole` is. */
/* derive's records (a `when` as JSON → part id → record) by the variant's name as the plan gives it: keys.records. */
export const recordsByName = (records) => Object.fromEntries([...records].map(([when, m]) => [Object.entries(JSON.parse(when)).map(([k, v]) => `${k}=${v}`).sort().join(', '), Object.fromEntries(m)]));
/* derive's ownCut (the variant's `when` as JSON → { id: the layer cut }) by the variant's name likewise. */
export const ownPartsByName = (cut) => Object.fromEntries([...cut].map(([when, parts]) => [Object.entries(JSON.parse(when)).map(([k, v]) => `${k}=${v}`).sort().join(', '), parts]));
export const groupsByName = (groups) => Object.fromEntries([...groups].map(([when, ids]) => [Object.entries(JSON.parse(when)).map(([k, v]) => `${k}=${v}`).sort().join(', '), [...ids].sort()]));
/* A stored screen (store.cjs readScreen: { name, id, page, tree }) as a contract the drawing draws (the screens leg,
   eval.mjs --screens): its tree is the snapshot's walk, the same as a lone component's `default`, so derive reads it as
   one, and pluginCode draws it as a frame (`screen`). Its instances are found in the source library by their published
   name alone: a screen's snapshot may name an earlier library's keys (taken before a library swap), so every key it
   recorded is dropped, never imported, and a name the library does not publish is drawn as a stand-in and said. */
export function screenContract(screen, { known = [], options = {}, keepAll = false } = {}) {
  const stored = { name: screen.name, id: screen.figmaId || screen.id, page: screen.page, props: {}, key: null, default: screen.tree, variants: [] };
  const c = req('./derive.cjs').derive(stored, known, options);
  const keyless = Object.fromEntries(Object.entries(c.anatomy).map(([id, e]) => {
    if (e.kind !== 'instance' || !('key' in e)) return [id, e];
    const { key, ...rest } = e;
    return [id, rest];
  }));
  // inside a library instance (none of the screens file's own components, its templates, `_`-named) a screen draws only
  // what the component lets it set: its props, swaps, slot content and words, and where the instance sits; every other
  // field the walk recorded there is the library's own or a change made by hand, never drawn: what differs from the
  // library comes back as the original's hand override, listed (handMade), never a blocking row (the user, 2026-12-11)
  // (the outermost library instance the layer is in, up to a slot, whose content is the screen's own: a nested instance
  // is that instance's inner layer, never an instance of its own)
  // (what a screen may set there is the screens audit's test too, one table: tools/shared/overrides.mjs SCREEN_SETS,
  // its contract fields. A field only a prop may set that the contract carries on the layer is kept,
  // the contract naming no prop: compareScreen lists a layer hidden by hand. Words on a text are kept with `byRef`, the
  // reference the drawing reads on the drawn layer: no text prop drives it, the words are not drawn, listed as the
  // original's hand override, as the audit names them (the user's ruling, 2026-12-12). A nested instance's component is
  // set by a prop of the instance above it (byHost): one swapped by hand is never drawn, listed)
  const BY_REF = Object.fromEntries(SCREEN_SETS.filter((r) => r.byRef).flatMap((r) => r.contract.map((f) => [f, PROP_FIELD[r.inner]])));
  const libraryAt = (id) => { let host = null; for (let x = id; x && keyless[x]; x = keyless[x].parent) { const e = keyless[x]; if (x !== id && e.kind === 'slot') return host; if (e.kind === 'instance' && !hiddenFromPublishing(String(e.component || ''))) host = x; } return host; };
  const ROOT_KEEPS = new Set(SCREEN_SETS.filter((r) => r.root !== 'hand').flatMap((r) => r.contract));
  const INNER_KEEPS = new Set(SCREEN_SETS.filter((r) => r.inner !== 'hand' && !r.byHost).flatMap((r) => r.contract));
  const handMade = {};
  const anatomy = Object.fromEntries(Object.entries(keyless).map(([id, e]) => {
    const host = keepAll ? null : libraryAt(id);
    if (!host) return [id, e];
    const keeps = host === id ? ROOT_KEEPS : INNER_KEEPS, out = {}, dropped = [];
    for (const [k, v] of Object.entries(e)) if (keeps.has(k)) out[k] = v; else dropped.push(k);
    if (dropped.length) handMade[id] = dropped;
    const byRef = host === id ? [] : Object.keys(BY_REF).filter((k) => k in out);
    if (byRef.length) out.byRef = Object.fromEntries(byRef.map((k) => [k, BY_REF[k]]));
    return [id, out];
  }));
  // every instance's main as the screens file holds it, by name: its recorded node id (the set's for a variant), so a
  // template or a main the file keeps itself is placed from there in a copy of the file (localOf)
  const localMains = {};
  const { nameOf } = req('../snapshot/graph.cjs');
  const walkMains = (n) => { if (n.type === 'INSTANCE' && n.instanceOf && n.instanceOfId) { const name = nameOf(n.instanceOf, known); localMains[name] ||= n.instanceOfId; } (n.children || []).forEach(walkMains); };
  walkMains(screen.tree || {});
  // (and the parts derive lists open or as walked by Component#key, read by name too)
  const bare = (xs) => (Array.isArray(xs) ? [...new Set(xs.map((x) => String(x).replace(/#.*$/, '')))] : xs);
  return { ...c, anatomy, ...('open' in c && { open: bare(c.open) }), ...('asWalked' in c && { asWalked: bare(c.asWalked) }), screen: true, localMains, ...(Object.keys(handMade).length && { handMade }) };
}

/* What a stored component is documented by, { description, documentationLinks }, each only where its spec says one; null
   where neither does. Figma takes one link and refuses more itself (the typings' PublishableMixin.documentationLinks). */
export function describedBy(spec) {
  const { description, documentationLinks: links } = spec || {};
  const out = { ...(description && { description }), ...((links || []).length && { documentationLinks: links.map(({ uri }) => ({ uri })) }) };
  return Object.keys(out).length ? out : null;
}

export function drawingOf(c, where, { settings, into, folder = null, mains, tokenFile, index = {}, specsOf = undefined, deriveOptions = req('../snapshot/projects.cjs').deriveOptionsFor(where.paths.components) }) {
  const { libKey, axisOrder, sizeAxis, imageVariant } = settings;
  const isVar = varNamer(Object.values(tokenFile.collections || {}).flatMap((col) => [...Object.keys(col.keys || {}), ...Object.values(col.values || {}).flatMap((m) => Object.keys(m || {}))]));
  const read = (f) => { try { return folder && JSON.parse(fs.readFileSync(path.join(where.paths.components, folder, f), 'utf8')); } catch { return null; } };
  const p = plan(c, { axisOrder });
  // a new drawing takes the library's arrangement of the set where its stored spec places every variant
  const arrangement = arrangementOf(read('figma.json'), p.variants.map((v) => v.name));
  // (derive's word on the library's own contract, run once: the instances it keeps whole and cut, and what the drawing
  // is handed beside, `derived`, set on the keys below)
  const { whole, cut, derived } = (() => {
    const stored = read('figma.json'), own = read('contract.json');
    // only for the library's own contract: another (a report from code) names its parts its own way
    if (!stored || !own || JSON.stringify(own) !== JSON.stringify(c)) return { whole: null, cut: null, derived: {} };
    const derived = {}, found = new Map(), cutBy = new Map(), swapKeys = new Map(), groups = new Map(), legacy = new Map(), ownCut = new Map();
    // (a derive that throws refuses the drawing, said with its throw: drawn without what it finds, the drawing would cut
    // instances its own way, no-guess audit row 64)
    try { req('./derive.cjs').derive(stored, Object.values(index).map((x) => x.name), { ...deriveOptions(folder), found, cut: cutBy, ownCut, swapKeys, groups, legacy }); } catch (e) { throw new Error(`${c.component}: not drawn, deriving its stored spec threw (${String((e && e.message) || e).split('\n')[0]})`); }
    if (swapKeys.size) derived.swapKeys = Object.fromEntries(swapKeys);
    // (and the parts the library drew as groups, drawn as groups: keys.groups)
    if (groups.size) derived.groups = groupsByName(groups);
    // (and the layers it cut as an instance's component's own, drawn where a box stands in for that component: keys.ownParts)
    if (ownCut.size) derived.ownParts = ownPartsByName(ownCut);
    // (and the frames the library holds on the legacy auto layout, drawn from a clone of one: keys.legacy, and the library's
    // own such frames to clone, by the stored set's id, in the library's own file alone, where that id is its node)
    const seeds = legacy.get('$seeds') || []; legacy.delete('$seeds');
    if (legacy.size) { derived.legacy = groupsByName(legacy); derived.legacySeeds = !!libKey && into === libKey && stored.id ? { set: stored.id, seeds } : null; }
    // by the variant's name as the plan gives it (Breakpoint=md, State=Initial)
    return { whole: Object.fromEntries([...found].map(([when, ids]) => [Object.entries(JSON.parse(when)).map(([k, v]) => `${k}=${v}`).sort().join(', '), ids])), cut: groupsByName(cutBy), derived };
  })();
  // (the layers cut as a component's own are drawn where a box stands in for it: their styles, variables and components
  // are wanted too)
  const want = needs(withOwnParts(p, derived.ownParts), isVar, mains, arrangement && arrangement.set);
  const pageName = drawingPage(p.name, !!libKey && into === libKey);
  const inStore = storeKeys(want, tokenFile, where.paths.components, settings.iconContainer, specsOf, { screen: !!c.screen });
  const described = describedBy(read('figma.json'));
  const keys = { styles: inStore.styles, icons: {}, iconContainer: null, ...(described && { described }) };
  // (a contract read from a walk asks the library file for no text style or icon by its name: the walk records a layer's
  // text style and an icon's component by name alone, and the lookup takes the first layer of that name in the file's
  // order, a guess where two answer (no-guess audit row 58). Refused and said instead, `unkeyed`, until the walk keys them)
  if (c.figma && c.figma.id && (c.code || {}).from !== 'code' && !c.screen) {
    keys.unkeyed = [...inStore.missing.styles.map((n) => `text style ${n}`), ...inStore.missing.icons.map((n) => `icon ${n}`)];
    if (derived.ownParts) { const { unkeyed, own } = ownUnkeyed(keys.unkeyed, needs(p, isVar, mains, arrangement && arrangement.set)); keys.unkeyed = unkeyed; if (own.length) keys.ownUnkeyed = own; }
    inStore.missing.styles = []; inStore.missing.icons = [];
  }
  // an image fill is the library's asset, not the contract's: the library's own component of this name, by its key, so
  // the drawing paints each image layer with the picture the library's layer of the same name holds
  // (by the contract's own key, never a component found by its name, no-guess audit row 18)
  if (/"IMAGE[:"]/.test(JSON.stringify(c))) keys.image = (c.figma && typeof c.figma.key === 'string' && c.figma.key) || null;
  // a colour style's key, looked up where the library uses it (the snapshot records none); its colour from the snapshot
  keys.fillStyles = {};
  keys.fillStyleColours = styleColours(tokenFile, want.fillStyles);
  // each text style's font as the snapshot recorded it, for a lent copy that withholds its own
  keys.styleFonts = styleFontsOf(tokenFile, want.styles, inStore.styles);
  keys.vars = inStore.vars;
  keys.held = inStore.held;
  // each token's own value, drawn where its variable cannot be bound
  // an effect style's key from the snapshot, which has always recorded it
  // (one name two effect styles of distinct keys share keys neither, said by the drawing as not found: no-guess audit row 58)
  const effectsWanted = Object.groupBy((tokenFile.effects || []).filter((fx) => fx.key && want.effects.includes(fx.name)), (fx) => fx.name);
  keys.ambiguous = [...(inStore.ambiguous || []), ...Object.entries(effectsWanted).filter(([, xs]) => new Set(xs.map((x) => x.key)).size > 1).map(([n]) => `effects ${n}`)];
  keys.effects = Object.fromEntries(Object.entries(Object.groupBy((tokenFile.effects || []).filter((fx) => fx.key && want.effects.includes(fx.name)), (fx) => fx.name)).filter(([, xs]) => new Set(xs.map((x) => x.key)).size === 1).map(([n, xs]) => [n, xs[0].key]));
  keys.values = drawnValues(tokenFile, want.vars, settings.mode, withOwnParts(p, derived.ownParts), arrangement && arrangement.set);
  // the scratch file is the library's own file: what it holds is taken from it (RUNTIME's ownKeys), published or not
  keys.ownFile = !!libKey && into === libKey;
  keys.modes = modeSets(tokenFile, { ownFile: keys.ownFile });
  keys.variants = inStore.variants;
  // a literal text's typography variables, each on the one field its scopes name, keyed from the collection the layer
  // took it from
  keys.textVars = textVarsOf(withOwnParts(p, derived.ownParts), tokenFile);
  // the keys of the variables hidden from publishing, which the drawing never imports (importVar)
  keys.hiddenVars = hiddenVarKeys(tokenFile, [...Object.values(keys.vars || {}), ...Object.values(keys.held || {}), ...Object.values(keys.textVars || {}).map((t) => t && t.key)]);
  // the instances the library's own spec keeps whole (a layer hidden in them), as derive found them reading it: where
  // the component has a spec, the drawing hides what the contract does not list there and nowhere else
  // (and, with them, the component each placed instance's swap puts in by key, as derive found it in the walk: keys.swapKeys;
  // and the instances nested in them derive cut to their overrides, `cut`, by the same names)
  // what the walk recorded of each part's layer (its node id, explicit modes by id, swaps by key, scale, its main's id:
  // derive's records, by the variant's name, keys.records) and the stored spec's own tables the drawing takes by id or
  // key (byIds), for any contract read from a walk: a part's id is its layer's address in the walk, so a contract edited
  // since names the same layer by it. A derive that throws refuses the drawing, as below
  if (c.figma && c.figma.id && (c.code || {}).from !== 'code' && !c.screen) {
    const stored = read('figma.json');
    if (stored) {
      const records = new Map();
      try { req('./derive.cjs').derive(stored, Object.values(index).map((x) => x.name), { ...deriveOptions(folder), records }); } catch (e) { throw new Error(`${c.component}: not drawn, deriving its stored spec threw (${String((e && e.message) || e).split('\n')[0]})`); }
      if (records.size) keys.records = recordsByName(records);
      Object.assign(keys, byIds(stored, tokenFile, want, keys.textVars));
    } else keys.idsRecorded = false;
  }
  Object.assign(keys, derived);
  return { p, want, isVar, pageName, keys, missing: inStore.missing, opts: { axisOrder, sizeAxis, imageVariant, mains, whole, cut, arrangement } };
}
/* What a Figma reading was drawn from, as one hash: the plugin code a new drawing of `c` runs, less what the library
   file is asked (drawingOf; that file is not keyed: a change made there is seen only by drawing again) and the run's
   token, with the draw settings. It holds the contract, the drawing's own code (pluginCode and the runtime it carries),
   the keys and values the store gives the drawing, the arrangement and the instances kept whole, so a reading is stale
   only when what a drawing would be has moved; the compare (roundTrip, derive of the read-back, geometry) and the store's
   other fields are measured again at report time (eval.mjs measure). The code that asks the library file and merges
   what it answers into the keys (LOOKUP and what shapes its answer for a drawing, LOOKED_UP) is hashed by its source. */
export const drawingKey = (c, where, o) => createHash('sha1').update(drawingSource(c, where, o)).digest('hex');
/* The text drawingKey hashes: the draw settings, the plugin code drawRun runs (runCode), and the source of what shapes
   a drawing outside that code (LOOKED_UP). */
export function drawingSource(c, where, o) {
  const d = drawingOf(c, where, o);
  // (the code drawRun runs, as it builds it, with the run's token 0, into the file drawingOf was told)
  const code = runCode(c, d.keys, { own: d.keys.ownFile, token: 0, ...d.opts });
  // (and the house's settings, which a contract with none of its library's is read under)
  // (the REST lookup's own code where the library is not the file drawn into: libraryLookup)
  return [JSON.stringify(o.settings), JSON.stringify(houseSettings()), code, LOOKED_UP(!!(o.settings || {}).libKey && o.into !== o.settings.libKey)].join('\0');
}
/* A contract read from a file, given the settings of the library its folder is in (projects.cjs librarySettingsFor, as
   official.mjs records them), so the drawing reads its conventions as eval.mjs keys it; none with no folder. */
export const withLibrarySettings = (c, folder, settingsOf) => (folder ? req('../snapshot/projects.cjs').recordSettings(c, settingsOf(folder)) : c);
/* What a drawing's keys are given from the library file, merged into those the store gave (drawingOf): its styles,
   colour styles, icons, the icon container, variables, sets and the swaps no stored instance keys. `keys` changed in
   place and returned. */
export function mergeFound(keys, found) {
  Object.assign(keys.styles, found.styles); Object.assign(keys.fillStyles, found.fillStyles || {}); keys.icons = found.icons; keys.iconContainer = found.iconContainer;
  Object.assign(keys.vars, found.vars); keys.sets = found.sets;
  // (and the names the library file answers twice to, said by the drawing)
  if ((found.ambiguous || []).length) keys.ambiguous = [...new Set([...(keys.ambiguous || []), ...found.ambiguous])];
  for (const [n, k] of Object.entries(found.swaps || {})) keys.variants[n] ||= { [n]: k };
  return keys;
}
/* The names a drawing wanted from the library file (`missing`, storeKeys) its answer did not hold: [`<list> <name>`].
   A run's walk stops once it holds the icon container, every style and every icon (keptFor), so a set is unfound there
   where the library has it too; and a name the library lacks is never found: recorded, not a failed lookup. */
export function unfoundOf(missing, found) {
  const has = (o, n) => !!(o && o[n]);
  return [...['styles', 'fillStyles', 'icons', 'vars'].flatMap((k) => (missing[k] || []).filter((n) => !has(found[k], n)).map((n) => `${k} ${n}`)),
    ...(missing.components || []).filter((n) => !has(found.sets, n)).map((n) => `components ${n}`),
    ...(missing.swaps || []).filter((t) => !Object.keys(found.swaps || {}).some((n) => n === t || n.endsWith('/' + t))).map((n) => `swaps ${n}`),
    ...(missing.container && !found.iconContainer ? [`container ${missing.container}`] : [])];
}
/* The source of the code that asks the library file and shapes its answer into a drawing's keys, for drawingKey. */
// (drawRun among them: the claim, the token and what it hands runCode. What plan does, holdsAt among it, and what the
// drawing runs inside Figma, shownInside among it, are in the plugin code itself, as its data and its text)
const LOOKED_UP = (overRest = false) => [LOOKUP, styleIdsOf, keptFor, covers, lookupWants, mergeFound, drawRun, ...(overRest ? [lookupFigma, unreadVars, lookupOverRest] : [])].map(String).join('\0') + JSON.stringify(LISTS);

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  // a refused call (a file to reopen, a service gone) is its message, not a stack trace
  // (a library's settings that cannot be followed, wherever they are read, a line each and exit 2, as to-code and to-markup say them)
  process.on('uncaughtException', (e) => { if (e && e.code === 'STATE_VALUES') { for (const line of e.message.split('\n')) console.error(`to-figma: ${line}`); process.exit(2); } console.error(e && e.message || e); process.exit(1); });
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  let run = argv.includes('--run'); if (run) argv.splice(argv.indexOf('--run'), 1);
  const check = argv.includes('--verify'); if (check) argv.splice(argv.indexOf('--verify'), 1);
  const label = opt('--project'), into = opt('--into');
  // the component set to update in place, by its node id in the file `into` names (the library's, for the editor)
  const target = opt('--patch');
  // the contract the update was made from: the library's component, read live, must still be it
  const baseFile = opt('--base');
  // (read once: opt takes a flag from argv, so a second read of it finds none; told apart by --screen, below)
  const libraryArg = opt('--library'), libraryFolder = opt('--folder');
  // the keys every component of a run wants, looked up once in the library file and written to this file (eval.mjs
  // --draw); a drawing given it (--looked) takes its own from there
  const lookupOut = opt('--lookup'), lookedFile = opt('--looked');
  // the set the draw made (its `drawn set` line, eval.mjs hands it on): what --verify waits for in Figma's saved copy before it reads over REST
  const drew = opt('--drew');
  // the screens leg (eval.mjs --screens): the contract is a screen's (screenContract), drawn as the frame of this id in
  // a copy of the screens file ('new' for a frame of its own), with no drawing page and no read back here
  const screenAt = opt('--screen');
  // (a template with content drawn again: in a copy only, eval.mjs --redraw-templates, refused there with --in-place)
  const rebuild = argv.includes('--redraw-template'); if (rebuild) argv.splice(argv.indexOf('--redraw-template'), 1);
  // (drawing in the project's own screens file, the screens skill's ask: the gate lets only that file through so)
  const inPlaceAsked = argv.includes('--in-place'); if (inPlaceAsked) argv.splice(argv.indexOf('--in-place'), 1);
  // (a template drawn new, into a file that does not hold it yet)
  const asTemplate = argv.includes('--template'); if (asTemplate) argv.splice(argv.indexOf('--template'), 1);
  // (the source library a screen takes everything from, by published name, where it is not the project's registered one:
  // the screens skill's first answer, a library replaced or duplicated since the snapshot was taken); a component's
  // --library is the contract its read-back is held to: the official one, where the caller has it (eval.mjs)
  const sourceLib = screenAt ? libraryArg : null, libraryFile = screenAt ? null : libraryArg;
  if (target && !check) run = true;
  const [report, keysFile] = argv;
  if (!report || (!run && !check && !lookupOut && !keysFile) || ((run || check) && (!label || !into)) || (lookupOut && (!label || !into))) { console.error('usage: to-figma.mjs <from-code report> <keys.json>            prints the plugin code\n       to-figma.mjs <from-code report> --run --project <label> --into <scratch fileKey>   draws it through the project\'s docs service\n       to-figma.mjs <screen contract> --run --project <label> --into <fileKey> --screen <frame id|new> [--template] [--redraw-template] [--in-place] [--library <fileKey>]   one screen, as eval.mjs --screens draws each\n       to-figma.mjs <contract> --patch <set id> [--base <contract>] --project <label> --into <fileKey>   updates that component set in place, refused where the set is no longer the base\n       to-figma.mjs <contract> --verify --project <label> --into <scratch fileKey> [--patch <set id>] [--drew <set id>] [--library <contract> --folder <component folder>]   reads the drawing back and holds it to the contract, and to the library\'s own (its contract.json, or the one --library names)\n       to-figma.mjs <contract>… --lookup <keys file> --project <label> --into <scratch fileKey>   looks up in the library file, once, the keys every one of them wants; a --run given --looked <keys file> takes its own from there'); process.exit(2); }
  // --verify writes its reading beside the contract it is given, --lookup the file it names: into a real project only from
  // a toolkit checkout on its upstream (shared/trial.cjs); a drawing goes to Figma, never the tree
  { const { refuseProjectWrite } = req('../shared/trial.cjs'); if (check) refuseProjectWrite(path.resolve(report)); if (lookupOut) refuseProjectWrite(path.resolve(lookupOut)); }
  const r = JSON.parse(fs.readFileSync(report, 'utf8'));
  const c = r.asFigma || r;
  // with no project, the house's own axis order (the exit waits for the write: a pipe takes 64 KB at a time, and the code cut
  // short there was a different length each run)
  if (!run && !check && !lookupOut) { const house = houseSettings(); const code = pluginCode(c, JSON.parse(fs.readFileSync(keysFile, 'utf8')), { axisOrder: house.axisOrder || [], sizeAxis: house.sizeAxis || null }); await new Promise((done) => process.stdout.write(code, done)); process.exit(0); }
  // through the project's own docs service, which holds the Figma bridge
  const contractRouter = req('../snapshot/projects.cjs');
  const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const where = contractRouter.layout(null, label);
  if (where.error) { console.error(where.error); process.exit(2); }
  const { libraryOf } = await import('../parity/project.mjs');
  if (screenAt) { const no = screenTargetRefusal(where, label, into, { inPlace: inPlaceAsked }); if (no) { console.error(`refused: ${no}`); process.exit(2); } }
  // (a component drawn new, the scratch file's alone; one updated in place, there or as the editor's confirmed update.
  // --verify and --lookup are held alike: through the cloud each keeps its parts in the file it runs in)
  // (a toolkit copy that is its own scratch file is drawn in place, so what was drawn there is updated from here too, once
  // published: never the library's own sets, which PATCH_BEFORE tells by the page's record of drawings)
  const { libKey: ownLibrary } = libraryOf(label), refusal = target ? patchRefusal(label, into, { base: baseFile, target, contract: report, readBack: check }) : null;
  const drawnHere = !!refusal && into === ownLibrary && !drawRefusal(label, into), byEditor = !!target && into === ownLibrary && !drawnHere;
  if (target || !screenAt) { const no = target ? !drawnHere && refusal : drawRefusal(label, into); if (no) { console.error(`refused: ${no}`); process.exit(2); } }
  // (the source library is never drawn in)
  if (sourceLib && sourceLib === into) { console.error('refused: --library names the file the screen would be drawn into: the source library is never drawn in'); process.exit(2); }
  // (what Figma says the file is, once a run, before a service starts or anything is written)
  { const no = await targetFileRefusal(into, { token: req('../snapshot/version.cjs').tokenFor(where.repo, {}) }); if (no) { console.error(`refused: ${label}: ${no}`); process.exit(2); } }
  // (a component is drawn from its project's own library; eval.mjs names the official contract on a draw as on its read-back)
  if (run && libraryFile && !fs.existsSync(libraryFile)) { console.error(`refused: --library ${libraryFile} is no contract file: a library's file key goes with --screen, and a component is drawn from its project's own library`); process.exit(2); }
  // (the key of the contract a read-back is held to, read before anything is asked of Figma)
  let lent; if (check && libraryFile && !target) try { lent = (JSON.parse(fs.readFileSync(libraryFile, 'utf8')).figma || {}).key; } catch (e) { console.error(`refused: --library ${libraryFile} cannot be read (${e.message})`); process.exit(2); }
  // an entry's published key, as its stored figma.json has it (entryOf)
  const keyAt = (k) => { try { return JSON.parse(fs.readFileSync(path.join(where.paths.components, k, 'figma.json'), 'utf8')).key; } catch { return null; } };
  // (allowed past the bridge's budget, services.mjs LONG_MS: a component's drawing runs whole in one call, nine minutes for
  // 300 variants importing their graphics (drawRun), and the library lookup three (lookIn); a screen is a component here)
  const { cloud, cloudFor, exec: send } = await figmaSender({ where, label, into, libKey: () => libKey, stop: endRun,
    long: 'a drawing runs whole in one call (drawRun, up to 540 s), and the library lookup in one (lookIn, 180 s)' });
  // (what each call says it does, asked again where it passes, draw-target.mjs sendRefusal: every one here reads (readsBy) but the
  // drawing; that one is asked for in a registered file only where the gates above let it: the editor's confirmed update
  // of the library, and a screen the person had drawn in place)
  const exec = readsBy(send), { lookup, readback, found, walk: walking } = Object.fromEntries(Object.entries(LEAVES).map(([k, leaves]) => [k, { leaves }]));
  const draws = (code, fileKey, timeout) => send(code, fileKey, timeout, { does: 'writes', asked: byEditor ? "the contract editor's confirmed update" : screenAt && inPlaceAsked ? 'the screen drawn in place, --in-place' : null });
  // the library the drawing takes its components, styles and variables from, as every tool chooses it (libraryOf)
  const settings = drawSettings(libraryOf(label)); if (sourceLib) settings.libKey = sourceLib; const { libKey } = settings;
  // (a run that would keep its parts in a project's own registered file, through the cloud or a lend, runs only under a
  // caller that clears them when it ends: eval.mjs and the contract editor say so, draw-target.mjs clearsKept, §D 29)
  if (into && (cloud || into !== libKey) && !keptCleared(into)) {
    const { productionFile } = await import('./cloud-draw.mjs');
    if (productionFile(into)) { console.error(`refused: ${into} is a project's own registered file, and this run would keep its parts there with nothing to clear them: ${target ? `update it from the contract editor, which clears them when it ends${into === libKey ? ', or on the bridge route (TOOLKIT_DRAW_ROUTE=bridge), which keeps none there' : ''}` : 'run it through eval.mjs or the contract editor, which clear them when they end'}`); process.exit(2); }
  }
  // the house's axis order, as that library's settings derive it (figma-standard rule 1)
  const { axisOrder, sizeAxis, imageVariant } = settings;
  // every variable the project's tokens name (by key, or by value where a snapshot older than 0.52 kept no keys), so
  // one at the top of its collection is a variable too
  // the project's stored tokens, read once: the check below and the drawing both name variables from them
  const tokenFile = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8'));
  const isVar = varNamer(Object.values(tokenFile.collections || {}).flatMap((col) => [...Object.keys(col.keys || {}), ...Object.values(col.values || {}).flatMap((m) => Object.keys(m || {}))]));
  const p = plan(c, { axisOrder });
  const pageName = drawingPage(p.name, !!libKey && into === libKey);
  const container = settings.iconContainer;
  // the lookup in the library file (libraryLookup): over REST where the library is not the file drawn into (rest-lookup.mjs,
  // read-only); in the library's own file through the plugin, where in the cloud, which keeps nothing in that file and
  // answers at most INLINE, its answer is read in pages (lookupPaged), the same walk made once a page
  const lookIn = (missing, ms) => libraryLookup({ into, libKey,
    rest: () => lookupOverRest({ fileKey: libKey, token: req('../snapshot/version.cjs').tokenFor(where.repo, {}), want: missing, source: lookupSource(missing, ms), tokens: tokenFile, timeout: ms }),
    plugin: async () => {
      if (!cloud) return exec(lookupSource(missing, ms), libKey, ms, lookup);
      const pages = [];
      for (let i = 0, n = 1; i < n; i++) { const r = await exec(lookupPaged(lookupSource(missing, ms), i), libKey, ms, lookup); n = r.n; pages.push(r.page); }
      return JSON.parse(pages.join(''));
    } });
  if (lookupOut) {
    if (!libKey) { console.log('no library file to look keys up in: each drawing takes what the snapshot keys'); process.exit(0); }
    const tokenFile = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8'));
    // (each placed instance's props typed by the library's own components: only a swap's value is looked up as one)
    const mains = req('./derive.cjs').byComponentName((await import('./official.mjs')).contracts(where).map(({ contract }) => contract));
    // (and each set's own bound stroke weight, from the spec beside its contract: drawingOf's arrangement)
    const wants = lookupWants(argv.map((f) => { const x = JSON.parse(fs.readFileSync(f, 'utf8')), q = plan(x.asFigma || x, { axisOrder }); let spec = null; try { spec = JSON.parse(fs.readFileSync(path.join(path.dirname(f), 'figma.json'), 'utf8')); } catch { /* no spec beside it */ } const arr = arrangementOf(spec, q.variants.map((v) => v.name)); return storeKeys(needs(q, isVar, mains, arr && arr.set), tokenFile, where.paths.components, container).missing; }));
    const t = Date.now();
    // (a refusal over REST is the run's answer, kept for every drawing, which would only be refused again: libraryLookup)
    let refused = null;
    const found = await lookIn(wants, 180000).catch((e) => { if (!e.refused) { console.error(`not looked up: the library file (${libKey}) did not answer: ${e.message.split('\n')[0]}`); process.exit(1); } refused = e.message.split('\n')[0]; return null; });
    fs.writeFileSync(lookupOut, JSON.stringify({ wants, ...(refused ? { refused } : { found }) }));
    if (refused) { console.log(`keys not looked up for ${argv.length} component(s): ${refused}`); process.exit(0); }
    console.log(`keys looked up once for ${argv.length} component(s) in ${((Date.now() - t) / 1000).toFixed(1)}s`);
    process.exit(0);
  }
  if (check) {
    // the drawing read back and held to the contract it was drawn from; with the code contract held to
    // Figma's by from-code.mjs, that is all three sides
    // each step timed: the reads in Figma, and the derive, compare and geometry in Node
    let tr = Date.now(), readMs = 0, geoMs = 0;
    // (each read bounded: one Figma leaves unanswered refused as Figma busy, its row printed for eval.mjs, busyRead)
    const read = (what, says) => { const r = busyRead((code, ms) => exec(code, into, ms, says), what); return (code, ms) => r(code, ms).catch((e) => { figmaFault(e, what); if (!e.unanswered && !e.outran) throw e; return stop(e); }); };
    const stop = (e) => new Promise(() => process.stderr.write(`${e.message}\n`, () => process.stdout.write(e.unanswered ? `${UNANSWERED}${JSON.stringify(e.unanswered)}\n` : '', () => process.exit(1))));
    const drawn = await read('the drawing read back', readback)(readbackSource(p.name, target, pageName, 60000), 60000);
    readMs += Date.now() - tr;
    if (drawn.missing) { console.error(drawn.missing); process.exit(1); }
    const rows = verify(p, drawn, isVar);
    const n = (v) => rows.filter((r) => r.verdict === v).length;
    const out = path.join(path.dirname(report), `${path.basename(report, '.json')}.drawn.json`);
    const wrote = writeDrawn(out, rows);
    console.log(`${p.name} as drawn, against its contract: ${n('same')} the same, ${n('not bound')} not bound, ${n('differs')} differ, ${n('not drawn')} not drawn (${rows.length}) — ${path.relative(process.cwd(), out)}${wrote ? '' : ' (unchanged)'}`);
    // and held to the library's own component of that name, where it has one: the drawing read by the snapshot plugin's
    // own walk and derived as the snapshot derives it, every combination the library draws compared (roundTrip). Bindings
    // alone passed a Badge whose label was an empty 100 px slot (2026-11-12)
    let back = 0;
    let index = {};
    try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index: no library component to hold it to */ }
    const { folder, file: libFile, refused } = target ? {} : heldTo(index, p.name, { folder: libraryFolder, library: libraryFile, libraryKey: lent, key: (c.figma || {}).key, keyAt, fileOf: (k) => path.join(where.paths.components, k, 'contract.json'), exists: fs.existsSync });
    if (refused) { console.error(refused); process.exit(2); }
    if (libFile && fs.existsSync(libFile)) {
      tr = Date.now();
      const walk = fs.readFileSync(path.join(TOOLKIT, 'plugins/design-system-snapshot/code.js'), 'utf8');
      const shared = sharedOf(tokenFile.collections);
      // on the cloud route the set is read over REST where it gives all of it (rest-read.mjs: the same walk, run in Node
      // on Figma's saved copy once it names the set just drawn); a set it cannot give all of, or a copy that does not catch
      // up, is read through use_figma as before: one reading of each set, from the walk's code
      // on the Desktop Bridge, the names of the keys the contract prefers, asked of the cloud first and given to the walk
      // (PREF_NAMES), kept per library for an hour (lend.mjs namesOf): a deleted component's key is answered "not found"
      // there at once, where the desktop app left its import unanswered and the walk of the drawn set was given up on
      // (2026-12-07)
      let prefNames = {};
      if (!cloud) {
        const L = await import('./lend.mjs');
        // (the names lookup fits one call, so it keeps nothing in the drawn file: on the bridge route nothing else clears it)
        prefNames = await L.namesOf(preferredKeys(c), { at: L.namesFile(libKey), cloud: await cloudFor(into, { keep: false }) });
      }
      // (where the library recorded an instance's layers, wholeAtOf: the drawing's read alike)
      let stored = null; try { stored = JSON.parse(fs.readFileSync(path.join(where.paths.components, folder, 'figma.json'), 'utf8')); } catch { /* none stored: the walk as before */ }
      // (null where none is stored: given at all, even empty, the walk opens another file's main only where it names one,
      // code.js 0.130.9, so both routes give it alike, the bridge as REST)
      const wholeAt = stored ? wholeAtOf(stored, p.name) : null;
      // (where the drawing sets modes, the versions of each collection the library's own component sets them on, found in
      // this file (none in another): its walk names a drawn mode by them, modeCopiesCode)
      const copies = JSON.stringify(p).includes('"modes":{') ? modeCopiesCode(p.name) : '';
      const bridgeToken = !cloud && !target ? (() => { try { return req('../snapshot/version.cjs').tokenFor(where.repo, {}); } catch { return null; } })() : null;
      const viaFigma = async () => {
        const id = drew || await read('the drawn set, as its page records it', found)(`const s = ${DRAWN_SET(p.name, pageName)}; return s ? s.id : null;`, 60000);
        // (with the names the stored tokens share, so the walk reads no tokens of its own: names.mjs sharedOf)
        return id && { id, live: await walkedWhole(() => read("the snapshot's walk of the drawn set", walking)(`const SCOPE = ${JSON.stringify([id])}; const SHARED = ${JSON.stringify(shared)};${wholeAt ? ` const WHOLE_AT = ${JSON.stringify(wholeAt)};` : ''}${Object.keys(prefNames).length ? ` const PREF_NAMES = ${JSON.stringify(prefNames)};` : ''}${copies}\n${walk}\nreturn __headless();`, 120000), (lv) => settleWalk(lv, { token: bridgeToken })).catch(stop) };
      };
      const { readDrawn, readOverRest, saidOf } = await import('./rest-read.mjs');
      const token = cloud && drew && !target ? req('../snapshot/version.cjs').tokenFor(where.repo, {}) : null;
      const got = await readDrawn({ cloud, drew, target, figma: viaFigma, rest: () => readOverRest({ fileKey: into, token, pageName, name: p.name, drew, tokens: tokenFile, shared, libraryKey: (tokenFile._meta || {}).fileKey, wholeAt, textDefaults: writesNoTextFace(p) }) });
      for (const line of saidOf(p.name, got, 'use_figma')) console.log(line);
      const { id: setId, live } = got.read || {};
      const comp = live && (live.components || []).find((x) => x.id === setId);
      readMs += Date.now() - tr; tr = Date.now();
      // the snapshot walk names a set after its page where the two differ (Page/Set); in the library's own file the page
      // is the round trip's (drawingPage), never the design's, so only that exact prefix is taken off
      if (comp && comp.name === `${pageName}/${p.name}`) comp.name = p.name;
      if (comp) {
        const held = JSON.parse(fs.readFileSync(libFile, 'utf8'));
        // held to the store as it stands (heldInStore, the compare eval.mjs runs again at each report): the snapshot it
        // was derived from, the store's version gate, derived under the library's own settings (its stateAxis,
        // pointerStates), as its contract was, never the file drawn into's; the library's components by name, as
        // eval.mjs compares with them: the same rules on every leg
        const { contracts } = await import('./official.mjs');
        const ctx = storeContext(where, { mains: req('./derive.cjs').byComponentName(contracts(where).map(({ contract }) => contract)), walkVersion: (walk.match(/const VERSION = '([^']+)'/) || [])[1] });
        const { rt, geo } = heldInStore(ctx, folder, held, comp);
        // (a geometry row on a field the drawing does not draw is set aside by its name, geometry.mjs UNDRAWN: said, no failure)
        const aside = (geo || []).filter((r) => r.undrawn).length;
        back = rt.rows.length + (geo ? geo.length - aside : 0);
        const rtOut = path.join(path.dirname(report), `${path.basename(report, '.json')}.roundtrip.json`);
        // (the walked drawing kept beside the rows, so a report measures it again against the store as it is then)
        const body = JSON.stringify({ component: p.name, route: cloud ? 'cloud' : 'bridge', combinations: rt.combinations, ...(rt.invalid && { invalid: rt.invalid }), ...(rt.cut && { cut: rt.cut }), ...(rt.notCompared && { notCompared: rt.notCompared }), rows: rt.rows, ...(geo && { geometry: geo }), walked: packWalked(comp) }, null, 2) + '\n';
        writeReading(rtOut, body);
        geoMs = Date.now() - tr;
        console.log(`${p.name} as drawn, against the library's own: ${rt.rows.length ? `${rt.rows.length} difference(s)` : 'the same'} over ${rt.combinations} combination(s), ${!geo ? 'geometry not compared (no stored figma.json)' : geo.length ? `${geo.length} geometry row(s)${aside ? ` (${aside} on what the drawing does not draw, set aside)` : ''}` : 'geometry the same'} — ${path.relative(process.cwd(), rtOut)}`);
        for (const r of rt.rows.slice(0, 12)) console.log(`  ${r.at}: library ${JSON.stringify(r.library)}, drawn ${JSON.stringify(r.drawn)} (${r.in}/${rt.combinations})`);
        for (const r of (geo || []).slice(0, 12)) console.log(`  geometry ${r.at}: library ${JSON.stringify(r.library)}, drawn ${JSON.stringify(r.drawn)}`);
      } else { back = 1; const stale = path.join(path.dirname(report), `${path.basename(report, '.json')}.roundtrip.json`); if (fs.existsSync(stale)) fs.unlinkSync(stale); console.log(`${p.name}: not found drawn in ${into}, so it could not be held to the library's own: failed`); }
    }
    console.log(`${p.name} timed: readback ${(readMs / 1000).toFixed(1)}s, geometry ${(geoMs / 1000).toFixed(1)}s`);
    // not bound is a failure too: a drawing is held to its contract, and a value it could not bind is not held
    process.exit(n('differs') + n('not drawn') + n('not bound') + back ? 1 : 0);
  }
  if (target && baseFile) {
    // the library's component as it is now, read by the snapshot's own walk (the shape the snapshot stores) and its
    // contract derived as the snapshot derives it: a draft made before someone changed the component would undo
    // their change. The last snapshot is not enough, being only as new as whoever last took one
    const walk = fs.readFileSync(path.join(TOOLKIT, 'plugins/design-system-snapshot/code.js'), 'utf8');
    const live = await exec(`const SCOPE = ${JSON.stringify([target])}; const SHARED = ${JSON.stringify(sharedOf(tokenFile.collections))};\n${walk}\nreturn __headless();`, into, 120000, walking);
    const comp = live && (live.components || []).find((x) => x.id === target);
    if (!comp) { console.error(`refused: ${target} could not be read from the library; nothing was changed`); process.exit(1); }
    const { compact } = req('../snapshot/spec.cjs');
    const { derive } = req('./derive.cjs');
    let index = {};
    try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index: only its own name is known */ }
    const at = entryOf(index, comp.name, { file: into, key: comp.key, keyAt }), entry = index[at] || {};
    let snap = null; try { snap = JSON.parse(fs.readFileSync(path.join(where.paths.components, at, 'figma.json'), 'utf8')); } catch { /* none stored: the walk as read */ }
    // (per file: the release that recorded this component's own file, over every spec that file recorded)
    const known = snap && (await import('./geometry.mjs')).knownOf(JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8')), { ...Object.fromEntries(req('../snapshot/store.cjs').readSpecs(where.paths.components, { compact: true }).map((x) => [x.folder, x.spec])), [at]: compact(snap) }, (walk.match(/const VERSION = '([^']+)'/) || [])[1], { file: entry.file, fileOf: (k) => (index[k] || {}).file });
    const walked = compact(walkedAs(comp, known)), spec = entry.platform ? { ...walked, platform: entry.platform } : walked;
    const base = JSON.parse(fs.readFileSync(baseFile, 'utf8'));
    const now = derive(spec, [...Object.values(index).map((x) => x.name), comp.name], contractRouter.deriveOptionsFor(where.paths.components)(at));
    if (process.env.DEBUG) console.error('live', JSON.stringify(now));
    const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
    if (JSON.stringify(sorted(now)) !== JSON.stringify(sorted(base))) {
      // a snapshot whose contracts an older toolkit derived differs from any read now, changed or not: said so, as
      // opening it again from the library would bring the same old contract back
      const folder = at;
      const read = (f) => { try { return JSON.parse(fs.readFileSync(path.join(where.paths.components, folder, f), 'utf8')); } catch { return null; } };
      const stored = folder && read('figma.json'), kept = folder && read('contract.json');
      const older = stored && kept && JSON.stringify(sorted(derive(stored, Object.values(index).map((x) => x.name), contractRouter.deriveOptionsFor(where.paths.components)(at)))) !== JSON.stringify(sorted(kept));
      console.error(older ? `refused: ${comp.name}'s snapshot is older than the toolkit's contracts, so it cannot be told whether the library changed; take a snapshot, then open it again and make the change; nothing was changed` : `refused: ${comp.name} has changed in the library since this draft was made; nothing was changed`);
      process.exit(1);
    }
  }
  // (the drawing prepared, and the library file asked, once the update's base is known to hold)
  // the library's components by name, and its component of this name: its folder, the arrangement and the instances
  // kept whole read from it
  const mainsOf = req('./derive.cjs').byComponentName((await import('./official.mjs')).contracts(where).map(({ contract }) => contract));
  let index = {}; try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index */ }
  const folder = libraryFolder || entryOf(index, p.name, { key: (c.figma || {}).key, keyAt });
  // (drawn under its library's settings, as eval.mjs keys it: read from a file, the contract carries none, and to-code's
  // conventions (a text entry, what turns) would take the house's)
  withLibrarySettings(c, folder, contractRouter.librarySettingsFor(where.paths.components));
  // what the snapshot keys (storeKeys) and gives the drawing (drawingOf, the one preparation eval.mjs keys a reading
  // by); the rest looked up where the library uses them
  const prepared = drawingOf(c, where, { settings, into, folder, mains: mainsOf, tokenFile, index });
  const { keys, missing } = prepared;
  // (a source library named for a screen: none of the store's keys, which are another library's; every component, style
  // and variable looked up there by the name it publishes it under)
  if (sourceLib) { for (const k of LISTS) if (Array.isArray(prepared.want[k])) { missing[k] = [...prepared.want[k]]; if (keys[k] && typeof keys[k] === 'object') keys[k] = {}; } keys.variants = {}; }
  const tl = Date.now();
  const notOpen = [], unfound = [];
  // the run's one lookup, where it was made for everything this drawing wants (covers); else this drawing's own
  let shared = null;
  if (lookedFile) { try { shared = JSON.parse(fs.readFileSync(lookedFile, 'utf8')); } catch { /* none: looked up here */ } }
  const once = !!(libKey && shared && (shared.found || shared.refused) && shared.wants && covers(shared.wants, missing));
  // (a drawing that wants nothing the snapshot does not key asks nothing of the library file)
  if (libKey && (LISTS.some((k) => (missing[k] || []).length) || missing.container)) {
    // the rest where the library uses them, in the library file (libraryLookup: over REST, or through the plugin in the
    // library's own file)
    if (once && shared.refused) notOpen.push(`only what the snapshot names was found: ${shared.refused}`);
    const found = once ? shared.found && keptFor(shared.found, missing) : await lookIn(missing, 60000).catch((e) => { notOpen.push(`only what the snapshot names was found: ${e.message.split('\n')[0]}`); return null; });
    // (a wanted variable REST could not tell absent: this drawing's own, or the run's where this drawing wants it)
    const unread = once ? shared.found && shared.found.unread && { ...shared.found.unread, vars: shared.found.unread.vars.filter((v) => (missing.vars || []).includes(v)) } : found && found.unread;
    if (unread && unread.vars.length) notOpen.push(`variable(s) ${unread.vars.join(', ')} not told absent over REST: ${unread.why}`);
    if (found) { mergeFound(keys, found); unfound.push(...unfoundOf(missing, found).filter((x) => !(unread && unread.vars.some((v) => x === `vars ${v}`)))); }
  }
  // a variable the library hides from publishing cannot be imported here: its name, said with why it is not bound
  const hidden = new Set(Object.values(tokenFile.collections || {}).flatMap((col) => col.hidden || []));
  const looked = ((Date.now() - tl) / 1000).toFixed(1);
  // the text styles that bind a variable hidden from publishing, which the bridge never imports (importStyle), each with
  // its recorded values to draw instead; the cloud answers their import, so it is given none (after mergeFound, so a
  // style the lookup found is held to it too)
  keys.hiddenStyles = cloud ? [] : hiddenStyleKeys(tokenFile, Object.values(keys.styles || {}));
  keys.styleValues = styleValuesOf(tokenFile, keys.hiddenStyles);
  if (process.env.DEBUG) console.error('keys', JSON.stringify(keys));
  // the instances the library's own spec keeps whole, and a new drawing takes the library's arrangement of the set
  // (drawingOf; an update in place keeps the set's own)
  const { whole: wholeFrom, cut: cutFrom, arrangement: arranged } = prepared.opts, arrangement = target ? null : arranged;
  // on the Desktop Bridge, in a file not the library's: the components, styles and variables imported through the cloud
  // first, each taken by its id in the drawing (lendable; lend.mjs keeps them per file, checked alive in the desktop
  // app's copy before they are taken)
  let lentSaid = '';
  if (!cloud && !(libKey && into === libKey)) {
    const L = await import('./lend.mjs');
    const want = lendable(c, keys, new Set(Object.values(tokenFile.collections || {}).flatMap((col) => col.hidden || [])));
    // (a screen waits up to three minutes for the app's copy to hold what the cloud imported: drawn without them, its
    // text styles answered nothing and the props of the instances set in them were skipped, 2026-12-11)
    // (an id lent before its library's last version, as its snapshot records it per source, is lent again: lend's `since`)
    const since = lentSince(want, keys, tokenFile, index);
    const r = await L.lend(want, { at: L.lentFile(into), exec: (code, timeout, says) => exec(code, into, timeout, says), cloud: await cloudFor(into), since: since.since, ...(screenAt && { tries: 36 }) });
    r.said.unshift(...since.said);
    // (a key the cloud imported that the desktop app's copy still does not hold is refused here: its import in the
    // drawing is the one that may never answer)
    // (a screen draws on: the few keys the app's copy has not caught up on are imported in the drawing itself, each
    // bounded, and said if one does not answer; a screen of hundreds of parts was refused whole for five)
    if (r.missing.length && screenAt) console.log(`note: ${r.missing.length} key(s) the cloud imported are not yet in the Figma app's copy: imported in the drawing instead`);
    // (a copy that never answered the check is said as that, with its error: no proof the keys have not arrived)
    else if (r.missing.length) { const ks = `${r.missing.slice(0, 3).join(', ')}${r.missing.length > 3 ? ', …' : ''}`; console.log(r.unread ? `refused: ${p.name}: the Figma app's copy of ${into} did not answer whether it holds the ${r.missing.length} key(s) the cloud imported (${ks}): ${r.unread}` : `refused: ${p.name}: ${r.missing.length} key(s) the cloud imported into ${into} are not yet in the Figma app's copy of it after half a minute (${ks}): draw again once it has caught up`); process.exit(1); }
    keys.lent = r.lent;
    if (want.length) lentSaid = `${Object.keys(r.lent).length} of ${want.length} import(s) through the cloud (${r.asked} asked now), taken here by id${r.said.length ? ` (${r.said.join('; ')})` : ''}`;
  }
  if (screenAt && c.localMains) keys.localMains = c.localMains;
  // (a screen drawn over the file's own: a version of the file is saved first, one for all the screens of a run)
  if (screenAt && inPlaceAsked) {
    const { runTitle, versionFirst, NO_VERSION } = await import('../shared/screens-session.mjs'), { labelled, tokenFor } = req('../snapshot/version.cjs');
    const v = await versionFirst((code) => draws(code, into, 60000), runTitle(), (title) => labelled(into, title, tokenFor(where.repo, {})));
    if (!v) { console.error(`refused: ${NO_VERSION(into)}: nothing was drawn`); process.exit(2); }
    // (its title may go on the last autosave, older than the call: figma-fact:save-version-labels-last-checkpoint)
    if (v !== true) console.log(`a version of ${into} was saved first: ${v}. Figma may have put it on its last autosave: what was changed after that autosave is then not in it, and restoring it undoes that too. The run's next screen finds it by its title in the file's history; where Figma does not show it there, one more is saved`);
  }
  const { res, ms, notes } = await drawRun((code, timeout) => draws(code, into, timeout), c, keys, { into, project: label, own: !!libKey && into === libKey, patch: target && { set: target, editor: byEditor, drawn: drawnHere }, axisOrder, sizeAxis, imageVariant, mains: mainsOf, whole: wholeFrom, cut: cutFrom, arrangement, cloud, screen: screenAt ? { ...(screenAt !== 'new' && { into: screenAt }), ...(rebuild && { rebuild: true }), ...(inPlaceAsked && { inPlace: true }), ...(asTemplate && { template: true }) } : null }).catch((e) => {
    if (target && !/^refused:/.test(e.message)) console.error(`failed: ${e.message.split('\n')[0]}${/version history|given up on/.test(e.message) ? '' : `; the library set may have been changed partway: ${goBack(versionBefore(p.name, byEditor))}`}`);
    else console.error(e.message);
    // (both written, then the exit: a pipe on macOS is written later, and an exit at once can cut the line)
    // (Figma's own failure of a new drawing: drawn again after the rest; an update in place is left to its own refusal)
    if (!target) figmaFault(e, 'the drawing');
    return new Promise(() => process.stderr.write('', () => process.stdout.write(e.unanswered ? `${UNANSWERED}${JSON.stringify(e.unanswered)}\n` : '', () => process.exit(1))));
  });
  for (const x of notes) console.log(`note: ${x}`);
  if (screenAt) {
    // (what it could not draw from the source library, as eval.mjs --screens reads it: one line, JSON)
    console.log(`drawn screen ${res.set} in ${(ms / 1000).toFixed(1)}s`);
    console.log(`screen missing: ${JSON.stringify(res.missing || [])}`);
    if ((res.handWords || []).length) console.log(`screen hand words: ${JSON.stringify(res.handWords)}`);
    if (unfound.length) console.log(`lookup unfound: ${unfound.join(', ')}`);
    process.exit(0);
  }
  if (!target && res.set) console.log(`drawn set ${res.set}`);
  // (and as lines eval.mjs draw records with the reading, said once: a lookup unanswered makes it stale, what it did not
  // find is kept beside it)
  if (notOpen.length) console.log(`lookup unanswered: ${notOpen.join('; ')}`);
  if (unfound.length) console.log(`lookup unfound: ${unfound.join(', ')}`);
  if (target) {
    const ch = res.changed;
    console.log(`${p.name} updated in place (${res.set}): ${ch.kept} variant(s) kept, ${ch.added} added, ${ch.removed} removed${res.orphaned ? ` (${res.orphaned} instance(s) in this file used a removed one)` : ''}, ${ch.layers} change(s) to layers; props ${res.props.map((k) => bareProp(k)).join(', ')}; ${res.missing.length ? `not bound or not changed: ${res.missing.join(', ')}` : 'every value bound'}; in ${Math.round(ms / 1000)}s`);
    for (const x of removedSaid(res)) console.log(x);
    process.exit(0);
  }
  // a font Figma's cloud does not hold leaves words unwritten: never measured, its reason said for eval.mjs (UNMEASURED)
  const absent = cloud ? cloudFontsAbsent(res.missing) : [];
  if (absent.length) { console.log(`${UNMEASURED}font not in the cloud: ${absent.join(', ')}; upload it to the Figma account`); process.exit(1); }
  console.log(`${p.name}: ${res.variants} variants into ${into}, laid out ${res.layout}, props ${res.props.join(', ')}; ${res.missing.length ? `not bound: ${res.missing.map((n) => (hidden.has(n) ? `${n} (hidden from publishing in the library: choose a published token)` : n)).join(', ')}` : 'every value bound'}; keys looked up: ${Object.keys(keys.vars || {}).length} variable(s), ${Object.keys(keys.styles).length} style(s), ${Object.keys(keys.icons).length} icon(s)${keys.iconContainer ? ', the icon container' : ''} in ${looked}s${once ? ' (once for the run)' : ''}${lentSaid ? `; ${lentSaid}` : ''}; drawn in ${(ms / 1000).toFixed(1)}s`);
}
