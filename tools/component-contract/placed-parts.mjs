/* What the parts of a placed instance are read as, so a drawing and the library's own component are compared alike
   (to-figma.mjs roundTrip): an icon's colour folded to its instance, a part one side leaves to the component filled as
   that component draws it, and a placed part's modes. Moved out of to-figma.mjs whole (2026-12-25). Tested by
   test-to-figma.mjs. */
import { createRequire } from 'node:module';
import { propNamed, figmaNames, placedMatch } from './layers.mjs';
import { heldOpacity, heldGlyph, bareGlyph, GLYPH_BOX, CLEARED, UNBLENDED } from './rules.mjs';
import { isDrawing } from './to-code.mjs';
const req = createRequire(import.meta.url);

/* Whether every subpath of a vector's path `d` closes. */
export const PATH_CLOSED = (d) => String(d).trim().split(/(?=M)/i).every((sub) => /Z\s*$/i.test(sub));

/* A layer inside an instance as that instance's component holds it there (at the instance's props), or null: its nearest
   instance its parent, or one above a frame of that component's own it sits in. */
export function placedOwn(x, id, mains) {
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
    if (!Array.isArray(p) || !p.length || !p.every((q) => q && q.windingRule !== 'NONE' && PATH_CLOSED(q.data)) || !opaque?.(b.color, id)) continue;
    const { border: _, ...rest } = e;
    out[id] = rest;
  }
  return out;
}

/* An icon's colour, said two ways: Figma colours the one glyph inside an instance (Icon/house's vector), code colours
   the instance (an svg filled with currentColor). Compared as the instance's: the glyph's colour moves up to an
   instance that has none, and the glyph, whose shape is its component's, goes. Only where the instance holds that one
   graphic and nothing else. Its opacity goes up with it, times the instance's own (rules.mjs heldOpacity). `opened`:
   the icons drawn open (layers.mjs foreignOpened), where the glyph's box stays; in any instance left closed, an icon or not, the glyph goes whole, its
   component's, its drawing too (a shape or paths a reading gives it: GLYPH_DRAWING) (null: every icon keeps it). A stroke
   that draws nothing past its own fill goes first (ownFillStroke, `opaque` the colours known opaque), so its glyph folds. */
const GLYPH_DRAWING = new Set(['shape', 'paths']);
export function foldGlyph(x, mains = null, opened = null, opaque = null) {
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
   Its nearest placed instance the library holds decides; an instance's own modes stay, as derive keeps them. `unsure`, a Set,
   is given each layer so said of a part taken by its place where several could be meant. Tested by
   test-to-figma.mjs. */
export function ownModes(side, mains, unsure = null) {
  if (!mains || !side) return side;
  const { placedAs, innerMatch } = req('./derive.cjs');
  const out = { ...side }, seen = new Map();
  for (const [id, e] of Object.entries(side)) {
    if (!e || e.kind === 'instance' || !e.modes || !id.includes('/')) continue;
    const segs = id.split('/');
    for (let i = segs.length - 1; i > 0; i--) {
      const h = segs.slice(0, i).join('/'), he = side[h], m = he && he.kind === 'instance' && he.component && mains(he.component, he.key);
      if (!m) continue;
      // (its layers matched to its component's parts as derive matches them, placedMatch: a layer the instance names or
      // places otherwise is still that part)
      if (!seen.has(h)) { const { M } = placedAs(side, h, m, mains); seen.set(h, { M, ...innerMatch(side, h, M) }); }
      const { M, match, unsure: several } = seen.get(h), rel = id.slice(h.length + 1), x = M[match[rel]];
      if (x && req('../tokens/modes.cjs').sameModes(x.modes, e.modes)) { if (unsure && several.has(rel)) unsure.add(id); const { modes: _, modeIn: __, ...rest } = e; out[id] = rest; }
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

export function ownInPlaced(library, drawn, mains, whole = new Set(), { byPlace = false, opened = null, opaque = null, unsure = null } = {}) {
  if (!mains || !library || !drawn) return drawn;
  const { placedAs, atProps } = req('./derive.cjs');
  const out = { ...drawn }, seen = new Map();
  // (each part filled by place, by host: the library's path there to its component's key, so a part under it is looked
  // for under that key, the parts of a swapped-in icon its host colours, content/arrowRight/icon as content/icon/icon)
  const byPlaceAt = new Map();
  // (the library's layers in a host matched to the parts its component draws there, by the one rule, placedMatch)
  const matches = new Map(), matchedIn = (h, M) => matches.get(h) || matches.set(h, placedMatch(M, Object.fromEntries(Object.keys(library).filter((k) => k.startsWith(`${h}/`)).map((k) => [k.slice(h.length + 1), library[k]])))).get(h);
  // (each part's fill an outer host overrides on a layer an inner swap replaced, the layer's name kept: carried onto it)
  const carried = new Map();
  // an instance whose insides the library keeps whole (it hides a layer, in any variant: `whole`, wholeHosts over the
  // whole contract) is one the reading keeps whole too (from-code's wholeIn): a part missing there is one code did
  // not draw, never filled
  let foldedLib = null; const folded = (l) => (foldedLib = foldedLib || foldGlyph(l, mains, opened, opaque));
  const missing = Object.keys(library).filter((id) => id.includes('/') && !(id in drawn)).sort((x, y) => x.split('/').length - y.split('/').length);
  for (const id of missing) {
    const segs = id.split('/'), ups = segs.slice(0, -1).map((_, i) => segs.slice(0, i + 1).join('/'));
    if (ups.some((h) => whole.has(h))) continue;
    // (a lone glyph the library colours, inside an icon the drawn side colours itself, is that colour said on the icon, as
    // foldGlyph() compares the two: never filled with its component's own colour beside it, an extra vector)
    const y0 = library[id], icon = drawn[y0.parent], lone = Object.keys(library).filter((k) => k.startsWith(`${y0.parent}/`)).length === 1;
    if (icon && icon.kind === 'instance' && icon.background != null && heldGlyph(library[y0.parent], y0, lone)) continue;
    // (nor one foldGlyph() folds into its icon's colour on the library's side, a lone vector of an icon left closed that says
    // its box beside the colour: the drawn icon says that colour itself, and the glyph is its component's)
    if (icon && icon.kind === 'instance' && icon.background != null && lone && !(id in folded(library))) continue;
    // (one foldGlyph() keeps for what it says beside its colour, a stroke, is filled as foldGlyph() folds the library's: its colour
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
      // (only where the drawn side holds no layer of its own at that place: one it holds is that part, said its own way)
      const byRule = byPlace && !M[rel] && y ? matchedIn(h, M) : null, placedAt = byRule && byRule.byPlace.has(rel0) ? byRule.match[rel0] : null;
      const x = M[rel] || (placedAt && !(`${h}/${placedAt}` in drawn) ? { ...M[placedAt], ...(y.name != null && { name: y.name }) } : undefined);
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
      const f = { ...x, parent: from || !M[rel] ? y.parent : !x.parent || x.parent === 'root' ? h : `${h}/${x.parent}` };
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
      if (!M[rel]) { byPlaceAt.set(h, moved.set(rel0, placedAt)); if (unsure && byRule.unsure.has(rel0)) unsure.add(id); }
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
