/* The reading as Figma would hold it (asFigma), and the pages it is taken from. Reached through from-code.mjs only. */
import { createRequire } from 'node:module';
import { isColourFunction } from '../shared/colour.js';
import { shadowOrder } from '../parity/values.mjs';
import { sentence, camel } from './layers.mjs';
import { ringOf, ownPointerOf } from './to-code.mjs';
import { spillingParts, clipsOverflow, inWordsOf } from './rules.mjs';
import { pageCode } from './read-cache.mjs';
import { createHash } from 'node:crypto';
import { atProps, variantDefaults, expand, drawnChildren, changedPaths, NONE, noneGuess, isSlotMark } from './from-code-boxes.mjs';
import { JOINED, compatible, standIn } from './from-code-props.mjs';
import { statedIn, restOf } from './from-code-places.mjs';
const req = createRequire(import.meta.url);

/* A flex box's direction and gaps from its computed style: the gap along the flow (a row's the column gap, a column's
   the row gap; the gap shorthand computes as both, row first) and, wrapped, the one between its lines, the contract's
   crossGap; normal is 0. Self-contained: run in the page (from-code's walk). Tested by test-from-code.mjs. */
export function flowOf(s, px) {
  const col = /column/.test(s.flexDirection), g = (v) => (v === 'normal' ? 0 : px(v));
  return { direction: col ? 'column' : 'row', gap: g(col ? s.rowGap : s.columnGap), ...(/^wrap/.test(s.flexWrap) && { crossGap: g(col ? s.columnGap : s.rowGap) }) };
}
export const paddingCss = (rtl) => ({ top: 'padding-top', end: rtl ? 'padding-left' : 'padding-right', bottom: 'padding-bottom', start: rtl ? 'padding-right' : 'padding-left' });

/* The effect style a whole box-shadow is: the one the code names, where it draws the layers read (their offsets, blur,
   spread and insetness) in colours its layers' variables take in some mode (the style's record holds one mode's only:
   `coloursOf(layer)`, every colour a style layer can take, its own where it binds none), else the first whose layers
   draw the same, colour and all. A named style drawn in a colour none of its modes give (a custom property of the
   code's own over it) is matched by value, so the difference shows. `layers`: the shadow read, as cssShadows gives it;
   `key`: shadowKey. Tested by test-from-code.mjs. */
export function wholeShadowStyle(layers, named, effects, key, coloursOf = (l) => [l.color]) {
  // (a style's layers in box-shadow's order, top first, as `layers` are read: values.mjs shadowOrder)
  const of = (fx) => shadowOrder((fx.layers || []).filter((l) => /SHADOW/.test(l.type))).map((l) => ({ inset: l.type === 'INNER_SHADOW', x: l.x, y: l.y, blur: l.blur, spread: l.spread, color: l.color, ...(l.bound && { bound: l.bound }) }));
  if (named) {
    const own = of(named);
    const fits = own.length && own.length === layers.length && own.every((l, i) => coloursOf(l).some((c) => key([{ ...l, color: c }]) === key([layers[i]])));
    if (fits) return named;
  }
  return effects.find((fx) => key(of(fx)) === key(layers));
}

/* Whether any of a field's properties is this component's own to write, asked in turn (`asks`: each answers whether it is,
   given where to say what it cannot tell). What one cannot tell is said (`say`) only where no later one settles the field:
   settled, it is read, and nothing about it is unknown. Tested by test-from-code.mjs. */
export async function anyWrites(asks, say) {
  const untold = [];
  for (const ask of asks) if (await ask((why) => untold.push(why))) return true;
  untold.forEach(say);
  return false;
}
/* Whether a placed instance's field is this component's own drawing: a rule of this component's, or of a host
   placed in it, reaching the instance (`byHolder`, holderOf over the winning rule, its `selector`), or an
   opacity written inline on it (`inline`, the winning declaration's value where no rule's selector won), which no placed component's own sheet writes. */
export function instanceWrites(field, selector, byHolder, inline = null) {
  return !!(selector && byHolder) || (field === 'opacity' && !selector && inline != null);
}

// (`here`: the part as the design draws it at the combination read, where it draws it there: a variant that takes its
// rectangle away leaves a shape of no kind, as derive reads a vector; `fa`, the design's part, still says whether to ask)
// (`drawn`: the code itself said the part is a drawing, drawnShape, which names a rectangle by its structure: then only
// a pathless vector is the design's, the rectangle's name dropped where the design draws a vector with no path, a
// rectangle and a pathless vector being one box to CSS; and the rectangle named a line where the design draws Figma's
// LINE, which CSS draws as the same hairline box; and the line drawnShape named the rectangle where the design draws
// one (Figma keeps it 0.0001, read as 0), or no shape where it draws a pathless vector: that `.shape` the round trip's complement, eval.mjs COMPLEMENT, its
// witness in test-eval.mjs; the kind and `full` this changes on a project's code stay guesses. The drawing's name is
// taken only from `here`: where the design draws the part nowhere at the combination read (one it marks invalid, which
// the page still renders as each prop alone, a multiselect's open without its focus), it names nothing, and the code's
// own name holds, never one borrowed from another combination)
export function asShape(x, fa, hasChildren, here = null, drawn = false) {
  if (drawn) {
    if (x.kind === 'graphic' && (x.shape === 'rectangle' || x.shape === 'line') && here && here.kind === 'graphic') { if (here.shape === 'line' || here.shape === 'rectangle') x.shape = here.shape; else if (!here.shape && !here.paths) delete x.shape; }
    return x;
  }
  if (fa && here) fa = here;
  if (x.kind !== 'container' || !fa || fa.kind !== 'graphic' || hasChildren) return x;
  if (fa.shape === 'ellipse') { if (x.full) { x.kind = 'graphic'; x.shape = 'ellipse'; delete x.radius; delete x.full; delete x.layout; } }
  else if (!fa.icon && !x.layout) { x.kind = 'graphic'; if (fa.shape) x.shape = fa.shape; delete x.layout; }
  return x;
}

/* A part the code draws as a drawing rather than a frame, by its own markup: an element hidden from assistive technology
   (`unspoken`, aria-hidden="true", as to-markup writes a graphic) that holds no part and lays nothing out is a graphic;
   with all four corners 50% of its box or more (`ellipse`, cornersOf: CSS's ellipse, css.mjs's border-radius: 50%), an
   ellipse. Else, by its structure, a rectangle: no child element, no flex layout and nothing clipped (overflow
   visible) is a RECTANGLE, as html-to-figma reads any element (@builder.io/html-to-figma 0.0.3, dist/lib/html-to-figma
   index.js: every styled element a RECTANGLE; helpers/frames.js: one holding others a FRAME, clipsContent where overflow
   is not visible; a vector only from an svg), Figma's RectangleNode holding no children where a FrameNode clips and lays
   out (Plugin API, RectangleNode and FrameNode); a box clipped to a path (`clipBox`, read as paths: pathsOfBox) is a
   vector, never a rectangle. One 0 tall with a length (`along`: pinned to both sides counts) and a stroke across its height
   (`strokedAcross`: its top or bottom side drawn, neither end, a colour that paints) is a LINE: Figma keeps a rectangle 0.0001 tall at least, a LINE 0 (figma-fact:rectangle-never-zero),
   and css.mjs strokeChannel draws such a layer as the line's one edge. One 0 wide stays a rectangle: Figma keeps a LINE
   0 wide at 0.0001 too, a vertical one being drawn long by 0 and turned 90 degrees (read 16 by 0), so asShape takes the
   design's line there. A filled bar or a spacer with no such stroke stays a rectangle too. A length however long is a rounded box's, so a pill stays a graphic with its radius. Only
   on the toolkit's own page (`self`), whose markup says which parts are drawings: a project's empty aria-hidden spacer
   or caret is its own convention, read there as the design draws it (asShape, design-kind). The code's word, so no
   assist; returns whether it read the part as a drawing. Tested by test-from-code.mjs. */
const strokedAcross = (b) => {
  // (a see-through colour draws nothing, a clear ring's included; a stroke on either end too is a box's sides, a
  // border-trick shape's; a stroke all round in the layout makes the box its two widths tall, a rectangle, where one
  // across or outside its edge, or off the layout, draws the hairline)
  if (!b || b.color == null || seeThrough(b.color)) return false;
  if (Array.isArray(b.width)) return !!(b.width[0] || b.width[2]) && !b.width[1] && !b.width[3];
  return b.width !== 0 && (b.align === 'center' || b.align === 'outside' || !b.inLayout);
};
// (a length: a number, fill, or no width where it is pinned to both sides, which sizes it: the sizing pass leaves none)
const along = (x) => x.width === 'fill' || x.width > 0 || (x.width == null && !!x.constraints && x.constraints.horizontal === 'stretch');
export function drawnShape(x, { self = false, unspoken = false, ellipse = false } = {}, hasChildren = false) {
  if (!self || x.kind !== 'container' || !unspoken || hasChildren || x.layout) return false;
  x.kind = 'graphic';
  if (ellipse) { x.shape = 'ellipse'; delete x.radius; delete x.full; }
  else if (x.overflow !== 'hidden' && !x.clipBox) x.shape = x.height === 0 && along(x) && strokedAcross(x.border) ? 'line' : 'rectangle';
  return true;
}

/* A part the design lists nowhere at the combination read, inside a placed instance it lists nothing inside there (it
   draws its component as is: a radio's icon at focus and checked), as that component draws it at the instance's props:
   the part as the design draws it there, for asShape (a dot's box, a container in its checked variant, is no rectangle
   for having no child the mapping reads). The outermost such instance; null where none is, or one lists a layer inside.
   `A` is the design's anatomy at the combination (expand). Tested by test-from-code.mjs. */
/* Each `with` a contract gives its layer `k`: in its anatomy, as a variant sets it and as a variant adds it. Tested by
   test-from-code.mjs. */
export function withsOf(c, k) { return [((c.anatomy || {})[k] || {}).with, ...(c.variants || []).flatMap((v) => [(v.set || {})[`${k}.with`], ((v.add || {})[k] || {}).with])]; }

/* A glyph the code draws in `id` (`e`, its reading, and each variant's `${id}.asset`), read as the wrapper the design
   places there, the library holding no contract for it, whose own prop names the glyph (a <icon>: Warning): the first
   of its swap props (`keys`, swapKeysOf) whose values among the design's `withs` (withsOf) cover every glyph drawn, in
   any case, gives `e.with` and each variant's `${id}.with` at that prop in the design's spelling, the variant's asset
   taken away. Returns whether it did; else nothing changes. Tested by test-from-code.mjs. */
export function wrapGlyph(id, e, variants, keys, withs) {
  const drawn = [e.asset, ...variants.map((v) => (v.set || {})[`${id}.asset`]).filter((g) => typeof g === 'string')];
  for (const wk of keys) {
    // (a glyph the markup names by its component, "Icon/warning", by its last name, as the design spells a swap)
    const low = (g) => String(g).split('/').pop().toLowerCase();
    // (a whole name first, so Icon/warning and Status/warning stay apart; a last name only where none is whole)
    const vals = withs.filter((w) => w && typeof w === 'object' && typeof w[wk] === 'string').map((w) => w[wk]);
    const spellOf = (g) => vals.find((x) => x.toLowerCase() === String(g).toLowerCase()) ?? vals.find((x) => low(x) === low(g));
    if (!drawn.every((g) => spellOf(g) !== undefined)) continue;
    e.with = { [wk]: spellOf(e.asset) };
    for (const v of variants) if (v.set && typeof v.set[`${id}.asset`] === 'string') { v.set[`${id}.with`] = { [wk]: spellOf(v.set[`${id}.asset`]) }; delete v.set[`${id}.asset`]; }
    return true;
  }
  return false;
}

export function placedHere(A, id, mainOf) {
  if (!A || !mainOf || A[id]) return null;
  const { placedAs } = req('./derive.cjs'), segs = id.split('/');
  for (let i = 1; i < segs.length; i++) {
    const h = segs.slice(0, i).join('/'), e = A[h], m = e && e.kind === 'instance' && mainOf(e.component, e.key);
    if (!m) continue;
    if (Object.keys(A).some((k) => k.startsWith(`${h}/`))) return null;
    return placedAs(A, h, m, mainOf).M[segs.slice(i).join('/')] || null;
  }
  return null;
}

// a token whose value paints nothing (rgba(…, 0), rgb(… / 0), #rrggbb00, transparent): the browser reads no fill there
// (`seeThrough` the colour itself, passed into the page as source; tested by test-from-code.mjs)
export function seeThrough(v) { v = String(v ?? ''); return /rgba?\((?:[^,)]*,){3}\s*0(\.0+)?%?\s*\)$|\/\s*0(\.0+)?%?\s*\)$|^\s*transparent\s*$/i.test(v) || /^#[0-9a-f]{6}00$/i.test(v) || /^#[0-9a-f]{3}0$/i.test(v); }
export const seeThroughIn = (value, t) => seeThrough(value(t));

/* Whether a name is a token: by its path, or, at the top of its collection (no group, so no slash: a radius named None),
   by having a value, as a word (mixed, hug) has none. `value` a token's value by its name (the name itself, or
   undefined, where it is none). One test for every reader here. */
export const isToken = (t, value) => typeof t === 'string' && ((t.includes('/') && !isColourFunction(t)) || ![undefined, t].includes(value(t)));

/* Whether a placed component draws a picture of its own at an instance's props (`w`, Figma's names) whatever its props
   the instance leaves unsaid: an image fill on its root or a part there, or inside a component it places (`mainOf`),
   at its props as given and at every value of each prop not given (derive's atProps). The reading's `image` on such an
   instance (the markup holds an img) is that component's drawing, which no design reading states, so it is left out as
   ownStyling leaves a field equal to the root's; where the component draws none, or a prop it is not given chooses
   whether it does (an avatar's Content=Photo), the picture is the placement's: to-figma picks the image variant by it.
   Tested by test-from-code.mjs. */
export function ownImage(m, w, mainOf = () => null) {
  if (!m) return false;
  const low = (x) => String(x).toLowerCase(), given = new Set(Object.keys(w || {}).map(low));
  const draws = (c, at, seen) => Object.values(atProps(c, at)).some((e) => !!e && (/"IMAGE:/.test(JSON.stringify(e.background ?? null))
    || (e.kind === 'instance' && !seen.has(e.component) && (() => { const n = mainOf(e.component, e.key); return !!n && draws(n, e.with || {}, new Set([...seen, e.component])); })())));
  const unsaid = Object.entries(m.props || {}).filter(([k, q]) => ['enum', 'boolean'].includes(q.type) && !given.has(low(q.figma || k)));
  const ats = [w || {}, ...unsaid.flatMap(([k, q]) => (q.type === 'boolean' ? [true, false] : q.figmaValues || q.values || []).map((v) => ({ ...(w || {}), [q.figma || k]: v })))];
  return ats.every((at) => draws(m, at, new Set([m.component])));
}

/* The whole combinations a component's mapping names, where it names no axes: { name: entry }, each the loader's entry
   (its `args`, and `pseudo` for a state sibling, which the reader sets aside), from the
   project loader's expanded variants (parity/project.mjs expand), so both spellings it reads, the list
   `[{ figma, props }]` and the object `{ name: args }`, come out alike; null where the mapping names axes or none. A
   listed variant's args are its own props: the mapping's `sample` (the story's content, a label's words) that the
   loader lays under each is no choice of combination, and an instance passes its own. Tested by test-from-code.mjs. */
export const combosFor = (t) => {
  if (!(t && t.mapping && !t.mapping.axes && t.mapping.variants && t.variants instanceof Map)) return null;
  const sample = t.mapping.sample || {}, { variants } = t.mapping;
  const own = (e) => (e.index === undefined ? e.args : Object.fromEntries(Object.entries(e.args || {}).filter(([k]) => !(k in sample) || k in (variants[e.index].props || {}))));
  return Object.fromEntries([...t.variants].map(([n, e]) => [n, { ...e, args: own(e) }]));
};

/* Whether a part read from code and the design's same part are one kind to the design's zero tokens (zeroTokens): the
   same kind, or a slot and a container, both boxes with a layout and corners (a slot the code draws as a plain box keeps
   its kind as its one row, never a padding and a corner more). Tested by test-from-code.mjs. */
const BOXES = new Set(['container', 'slot']);
export const zeroKin = (a, b) => a === b || (BOXES.has(a) && BOXES.has(b));

/* Whether a variant layer (`when`) holds only combinations the design draws none of: each one its axes reach is one of
   the design's invalid ones (`design.invalid`), which the round trip leaves out (eval roundTrip). The design has no
   value there for a reader to take; no more than 4096 combinations are walked (stackLikeDesign's bound), past that
   false. Tested by test-from-code.mjs. */
export function undrawnLayer(when, design) {
  const invalid = (design && design.invalid) || [];
  if (!invalid.length) return false;
  // (over the axes an invalid entry names, the only ones that decide it)
  const named = new Set(invalid.flatMap((w) => Object.keys(w)));
  const axes = Object.entries(design.props || {}).filter(([k, q]) => named.has(k) && !(k in (when || {})) && (q.type === 'enum' || q.type === 'boolean')).map(([k, q]) => [k, q.type === 'enum' ? q.values || [] : [true, false]]);
  if (axes.reduce((n, [, vs]) => n * vs.length, 1) > 4096) return false;
  let combos = [{ ...when }];
  for (const [k, vs] of axes) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  return combos.length > 0 && combos.every((c) => invalid.some((w) => Object.entries(w).every(([k, v]) => String(c[k]) === String(v))));
}

export function zeroTokens(e, fe, value, { fill = false } = {}) {
  const token = (t) => isToken(t, value);
  const val = (t) => (token(t) ? value(t) : t);
  const unbound = (v) => v == null || typeof v === 'number';
  const zeroish = (t) => { const v = val(t); return v === 0 || v === '0'; };
  const at = (o, path) => path.reduce((x, k) => (x == null ? x : x[k]), o);
  const put = (o, path, v) => { let x = o; for (const k of path.slice(0, -1)) x = x[k] = x[k] || {}; x[path.at(-1)] = v; };
  // (a radius on a part whose corners draw nothing, derive's cornerless, is left as the code says none: normalForm drops it
  // on both sides)
  const { cornerless } = req('./derive.cjs');
  for (const path of [...(cornerless(e) ? [] : [['radius']]), ['layout', 'gap'], ['layout', 'crossGap'], ...['top', 'end', 'bottom', 'start'].map((k) => ['layout', 'padding', k])]) {
    const want = at(fe, path), have = at(e, path);
    if (path[0] === 'layout' && !e.layout) continue;
    // a 0 the design leaves unbound, where the code says none: 0 on that side (a slot's padding), as the code renders it
    if (want === 0 && have == null) {
      if (path[1] === 'padding' && !e.layout.padding) e.layout.padding = { top: 0, end: 0, bottom: 0, start: 0 };
      put(e, path, 0); continue;
    }
    if (!token(want) || !unbound(have)) continue;
    // a padding the code leaves unset is 0 on every side: each side said, not only those the design binds
    if (path[1] === 'padding' && !e.layout.padding) e.layout.padding = { top: 0, end: 0, bottom: 0, start: 0 };
    if (have == null ? zeroish(want) : val(want) === have) put(e, path, want);
  }
  // inside a placed component (`fill`), a fill its component binds to a see-through token (a ghost button's rest) the
  // browser reads as none: that token. (Not on this component's own parts, whose design may draw no fill at some props,
  // a drop area's while dragging: the compare rows say those)
  if (fill && e.background == null && token(fe.background) && seeThroughIn(value, fe.background)) e.background = fe.background;
  return e;
}

/* The boxes each part holds out of the flow that can leave it, at any depth (rules.mjs spillingParts, the one rule to-code
   restacks by), over the walk's parts (`out`: id, parent, `stack.out` where placed absolutely, `rect`, `overflow` or
   `clipped` where the page's computed overflow clips by any value, rules.mjs clipsOverflow), a placed component's own
   elements spilling past it (`spill`, placedSpills) as its parts out of the flow: a menu a header opens, placed past the
   header's box, can be drawn over the header's siblings, so their order shows there. A Map from part to rects; a part
   holding none is absent. Runs in the page (passed as source, with the two it calls); tested by test-from-code.mjs. */
export function spilledBoxes(out, spilling = spillingParts, clips = clipsOverflow) {
  const byParent = new Map();
  for (const e of out) if (e.parent != null) byParent.set(e.parent, [...(byParent.get(e.parent) || []), e]);
  const t = {
    kids: (e) => [...(e.id != null ? byParent.get(e.id) || [] : []), ...(e.spill || []).map((rect) => ({ rect, stack: { out: true } }))],
    out: (e) => !!(e.stack && e.stack.out),
    // (a part's own position the reading does not keep: placed, or anchoring one of its own, as to-code writes it)
    positioned: (e) => !!(e.stack && e.stack.out) || (e.id != null && (byParent.get(e.id) || []).some((q) => q.stack && q.stack.out)) || !!(e.spill && e.spill.length),
    within: (q, e) => !!q.rect && !!e.rect && q.rect[0] >= e.rect[0] - 0.5 && q.rect[1] >= e.rect[1] - 0.5 && q.rect[2] <= e.rect[2] + 0.5 && q.rect[3] <= e.rect[3] + 0.5,
    clips: (e) => !!e.clipped || clips(e.overflow),
  };
  const res = new Map();
  for (const e of out) { const rs = spilling(e, t).flatMap((q) => q.rects || (q.rect ? [q.rect] : [])); if (rs.length) res.set(e, rs); }
  return res;
}

/* A placed component's own elements that leave its box (`box`), as rules.mjs spillingParts finds them over the page's
   elements: placed absolutely or fixed (computed), not wholly inside their holder's box, none under one whose overflow
   clips (clipsOverflow); their boxes as [left, top, right, bottom], those of no size left out. `style` is
   getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function placedSpills(box, style, spilling = spillingParts, clips = clipsOverflow) {
  const r = (n) => { const b = n.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const t = {
    kids: (n) => [...n.children].filter((c) => { const x = style(c); return x.display !== 'none' && x.visibility !== 'hidden' && !(+x.opacity === 0); }),
    out: (n) => /^(absolute|fixed)$/.test(style(n).position),
    fixed: (n) => style(n).position === 'fixed',
    positioned: (n) => !!style(n).position && style(n).position !== 'static',
    within: (q, n) => { const a = r(q), b = r(n); return a[0] >= b[0] - 0.5 && a[1] >= b[1] - 0.5 && a[2] <= b[2] + 0.5 && a[3] <= b[3] + 0.5; },
    clips: (n) => clips(style(n).overflow),
  };
  return spilling(box, t).map(r).filter((b) => b[2] - b[0] > 0 && b[3] - b[1] > 0);
}

/* Whether anything a box holds draws past it: where its overflow would clip, the padding box. Past it is the box's scroll
   size beyond its own (a text run, or a pseudo-element, which no child's box says), or a part the page shows, of some
   size, its box with its outer shadows and outline lying outside by more than half a pixel, at any depth, never under a
   box of its own that clips (clipsOverflow); a part hidden by visibility draws nothing itself, but a child of it shown
   again does. A clip with nothing past the box draws nothing, so a placed component computing no clip where its
   component clips is no clip stopped unless this holds (report 6e4e7509). `style` is getComputedStyle. Runs in the page
   (passed as source); tested by test-from-code.mjs. */
export function drawsPast(box, style, clips = clipsOverflow) {
  const r = (n) => { const b = n.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const px = (v) => parseFloat(v) || 0, bs = style(box), b = r(box);
  const at = [b[0] + px(bs.borderLeftWidth), b[1] + px(bs.borderTopWidth), b[2] - px(bs.borderRightWidth), b[3] - px(bs.borderBottomWidth)];
  if (box.scrollWidth > box.clientWidth + 0.5 || box.scrollHeight > box.clientHeight + 0.5) return true;
  // (a part's ink beyond its box, [left, top, right, bottom]: each outer shadow's offset, blur and spread, and its outline)
  const ink = (x) => {
    const out = [0, 0, 0, 0];
    for (const sh of String(x.boxShadow || 'none').replace(/\([^)]*\)/g, '').split(',')) {
      if (/none|inset/.test(sh)) continue;
      const [dx = 0, dy = 0, blur = 0, spread = 0] = (sh.match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px/g) || []).map(px), e = blur + spread;
      out[0] = Math.max(out[0], e - dx); out[1] = Math.max(out[1], e - dy); out[2] = Math.max(out[2], e + dx); out[3] = Math.max(out[3], e + dy);
    }
    if (x.outlineStyle && x.outlineStyle !== 'none') { const o = px(x.outlineWidth) + px(x.outlineOffset); for (let k = 0; k < 4; k++) out[k] = Math.max(out[k], o); }
    return out;
  };
  const past = (n) => [...n.children].some((c) => {
    const x = style(c);
    if (x.display === 'none' || +x.opacity === 0) return false;
    const q = r(c), e = ink(x);
    if (x.visibility !== 'hidden' && q[2] - q[0] > 0 && q[3] - q[1] > 0 && (q[0] - e[0] < at[0] - 0.5 || q[1] - e[1] < at[1] - 0.5 || q[2] + e[2] > at[2] + 0.5 || q[3] + e[3] > at[3] + 0.5)) return true;
    return !clips(x.overflow) && past(c);
  });
  return past(box);
}

/* Stacking first on top as the design does, where the code draws the box one child or none at a combination and the
   design two or more: then no code can say the order they paint in (to-code says it by z-index for two or more,
   restacked), so the reading takes the design's there; where both draw one child or none (derive's drawnChildren, a
   placed instance's own counted) the stacking orders nothing and is left as read, roundTrip's normal form holding it
   on neither side (to-figma unstacked); at a combination of two or more the stacking read is kept on the toolkit's own page (`ownPage`, the self
   and second legs), and on a project's only where the page drew them meeting (`overlap`). A box laid out with a gap below 0 at any
   combination (read by the number it leads with: 16px, a token written 16px (1rem)) is left as read. Held per combination the design draws, on what each combination expands to,
   so a part a variant adds, a layout a variant sets whole and one the design stacks at some props only all take the
   design's there and no other: each layout the contract writes takes what its combinations want, and a combination
   that wants otherwise than the rest of its layout's gets a layer of its own. `code` is changed in place. `settings`:
   the library's, which state is focus (the house's unless given). `ownPage`: the page is the toolkit's own drawing. */
export function stackLikeDesign(code, design, value, mains = null, settings = undefined, { ownPage = false } = {}) {
  const val = (t) => (isToken(t, value) ? value(t) : t);
  // (no more combinations than derive draws, 4096: past that the layouts are left as written, said by the rows)
  const axes = Object.entries(design.props || {}).filter(([, q]) => q.type === 'enum' || q.type === 'boolean').map(([k, q]) => [k, q.type === 'enum' ? q.values : [true, false]]);
  if (axes.reduce((n, [, vs]) => n * vs.length, 1) > 4096) return code;
  let combos = [{}];
  for (const [k, vs] of axes) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  combos = combos.filter((c) => !(design.invalid || []).some((w) => Object.entries(w).every(([k, v]) => String(c[k]) === String(v))));
  const vars = code.variants || (code.variants = []);
  // a box drawn with two children or more at a combination: how they stack is the code's as read there (by their
  // z-index, rules.mjs stackedFirst, or by paint), never copied; a box with one child there has nothing to stack
  // (a focus ring the reading makes of an outline, to-code's ringOf, is absolute but no child: it stacks with nothing;
  // read under the library's settings, as the reading made it, at the combination as expanded, each unset prop its default)
  // (which layer code draws as an outline is the design's to say where the design holds it, to-code ringOf on the design
  // at this combination: the reading's own contract has no say in how its rings were drawn, its ring read from an outline
  // and placed where the outline paints, which ringOf's coverage would judge afresh)
  const outlined = (x, k, c, i) => (D[i] && D[i][k] ? !!ringOf(design, { ...variantDefaults(design), ...combos[i] }, k, D[i][k], D[i], settings) : !!ringOf(code, { ...variantDefaults(code), ...theirs[i] }, k, c, x, settings));
  const several = (x, id, i) => Object.entries(x).filter(([k, c]) => c && c.parent === id && !outlined(x, k, c, i)).length > 1;
  // every layout the contract writes, marked so each combination's expanded layout names the one it came from
  const sources = [];
  const mark = (l) => { if (!l || typeof l !== 'object') return; if (!sources.includes(l)) sources.push(l); Object.defineProperty(l, '__src', { value: sources.indexOf(l), enumerable: true, configurable: true }); };
  for (const e of Object.values(code.anatomy)) mark(e.layout);
  for (const v of vars) { for (const e of Object.values(v.add || {})) mark(e.layout); for (const [k, l] of Object.entries(v.set || {})) if (k.endsWith('.layout')) mark(l); }
  // each combination in the code's words, as the round trip compares them (rules.mjs's inWordsOf)
  // (and on the toolkit's own page, across each prop the code has and the design none of, every value of it: a part
  // only such a prop draws is a child at those combinations, so the box is kept as read there, never stood in for by a
  // stacking the design gives at the rest; review of 2026-12-10. A project's reading takes the design's at combinations
  // apart either way, so it is walked as before, its layers as many)
  const mapped = combos.map(inWordsOf(design, code)), named = new Set(mapped.flatMap((m) => Object.keys(m)));
  let more = [{}];
  if (ownPage) for (const [k, q] of Object.entries(code.props || {})) if (!named.has(k) && (q.type === 'enum' || q.type === 'boolean')) more = more.flatMap((m) => (q.type === 'enum' ? q.values : [true, false]).map((v) => ({ ...m, [k]: v })));
  if (combos.length * more.length > 4096) { for (const l of sources) delete l.__src; return code; }
  combos = combos.flatMap((c) => more.map(() => c));
  const theirs = mapped.flatMap((m) => more.map((e) => ({ ...m, ...e })));
  const C = theirs.map((c) => expand(code, { ...variantDefaults(code), ...c })), D = combos.map((c) => expand(design, { ...variantDefaults(design), ...c }));
  // (inside a placed instance the design lists none of, the layers its own component draws at the instance's props, as
  // the round trip opens them (`mains`): a placed Button's content stacks as the Button's own reading does, never left
  // unread where the reading draws those insides, a mapping naming them)
  if (mains) D.forEach((x) => {
    for (const [hid, h] of Object.entries(x)) {
      if (!h || h.kind !== 'instance' || !h.component || Object.keys(x).some((k) => k.startsWith(`${hid}/`))) continue;
      const m = mains(h.component, h.key);
      if (!m) continue;
      // (each under its holder as keyed here, so a box counts the children it draws: drawnChildren below)
      for (const [k, e] of Object.entries(atProps(m, h.with || {}))) if (k !== 'root' && e) x[`${hid}/${k}`] = { ...e, ...(e.parent != null && { parent: e.parent === 'root' ? hid : `${hid}/${e.parent}` }) };
    }
  });
  const ids = [...new Set(C.flatMap((x) => Object.keys(x)))];
  const lone = (x, d, id) => x[id].kind !== 'slot' && (d[id] || {}).kind !== 'slot' && drawnChildren(x, id, mains).size < 2 && drawnChildren(d, id, mains).size < 2;
  const wants = new Map(); // source → [[combo index, id, want]]
  const kept = new Map(); // source → [[combo index, id, as read]], the combinations where the box draws two children or more
  const own = new Map(); // combo index → its own layer
  for (const id of ids) {
    if (C.some((x) => x[id] && x[id].layout && x[id].layout.gap != null && !(parseFloat(val(x[id].layout.gap)) >= 0))) continue;
    C.forEach((x, i) => {
      const l = x[id] && x[id].layout, dl = D[i][id] && D[i][id].layout;
      if (!l || !dl || l.__src == null) return;
      // (a box drawing fewer than two children on both sides there, a placed instance's own counted, orders nothing: its
      // stacking is no value of either side, roundTrip's normal form (to-figma unstacked), so it is left as read, never the
      // design's taken)
      if (lone(x, D[i], id)) return;
      // (a combination where the page drew them meeting there, `overlap`, spills included, keeps the stacking read there,
      // even where its layout is one the others share: a menu one prop opens past its box, the box apart at the rest)
      // (and on the toolkit's own page, `ownPage`, any combination where the box draws two children or more: to-code says
      // the stacking there by their z-index wherever the design stacks them first on top, and by their paint where it does
      // not (restacked, 2026-12-10), so the design's never stands in for it; a project's code need say none where its
      // children cannot meet, so there the design's is taken, a guess: only a combination of one child or none, whose
      // stacking no code can say, wants the design's on the toolkit's page)
      if (several(x, id, i) && (ownPage || (x[id] || {}).overlap)) { kept.set(l.__src, [...(kept.get(l.__src) || []), [i, id, !!l.firstOnTop]]); return; }
      wants.set(l.__src, [...(wants.get(l.__src) || []), [i, id, !!dl.firstOnTop]]);
    });
  }
  // a placed instance the design stacks first on top where its component, at the instance's props, lays its children out
  // the same but stacks none (an override of the stacking alone): the reading has no layout of its own for it (the
  // component's, ownStyling), and where the page draws its children so they cannot meet (childrenMeet, `overlap`), how
  // they stack shows nowhere, so it is the design's there (a whole layout taken, tagged so by stackPaths: a guess,
  // never eval.mjs's complement, which no placed instance's stacking is)
  const plain = (l) => JSON.stringify(Object.fromEntries(Object.entries({ padding: { top: 0, end: 0, bottom: 0, start: 0 }, ...l }).filter(([k]) => k !== 'firstOnTop' && k !== '__src').sort(([a], [b]) => (a < b ? -1 : 1))));
  const inst = new Map(); // combo index → [[id, layout]]
  if (mains) for (const id of ids) C.forEach((x, i) => {
    const e = x[id], d = D[i][id], dl = d && d.layout;
    if (!e || e.kind !== 'instance' || e.layout || e.overlap || !dl || !dl.firstOnTop || !d.component) return;
    if (lone(x, D[i], id)) return;
    const m = mains(d.component, d.key), R = m && atProps(m, d.with || {}).root;
    if (!R || !R.layout || R.layout.firstOnTop || plain(R.layout) !== plain(dl)) return;
    inst.set(i, [...(inst.get(i) || []), [id, dl]]);
  });
  for (const [i, list] of inst) {
    if (!own.has(i)) { const layer = { when: Object.fromEntries(Object.entries(theirs[i]).filter(([k]) => k in (code.props || {}))), set: {} }; vars.push(layer); own.set(i, layer); }
    for (const [id, dl] of list) { const { __src: _, ...l } = structuredClone(dl); own.get(i).set[`${id}.layout`] = l; }
  }
  const set = (l, w) => { if (w) l.firstOnTop = true; else delete l.firstOnTop; };
  for (const [s, list] of wants) {
    const yes = list.filter((x) => x[2]).length, w = yes * 2 >= list.length;
    set(sources[s], w);
    for (const [i, id, want] of [...list, ...(kept.get(s) || [])]) {
      if (want === w) continue;
      // (said in the code's props alone: a design prop the code has none for would match no combination)
      if (!own.has(i)) { const layer = { when: Object.fromEntries(Object.entries(theirs[i]).filter(([k]) => k in (code.props || {}))), set: {} }; vars.push(layer); own.set(i, layer); }
      const { __src: _, ...l } = structuredClone(C[i][id].layout);
      set(l, want);
      own.get(i).set[`${id}.layout`] = l;
    }
  }
  // the marks go last: an expanded layout shares its object with the contract's (layers.mjs drawLayers copies parts,
  // not their fields), so a mark taken off before C and D are read above would be gone from them too
  for (const l of sources) delete l.__src;
  return code;
}

/* The paths stackLikeDesign changed in a reading, `was` before and `now` after, said as finely as the change is: a layer
   it adds (`variants.<n>`) by each layout it sets (`variants.<n>.set.<id>.layout`), and a layout it sets whole where it
   is the code's own there but for its stacking, by that one field (`….layout.firstOnTop`), so eval.mjs's complement can
   tell the stacking it took from a layout it took. Tested by test-from-code.mjs. */
export function stackPaths(was, now) {
  const D = variantDefaults(was), out = [];
  const plain = (l) => JSON.stringify(Object.entries(l || {}).filter(([k]) => k !== 'firstOnTop').sort(([x], [y]) => (x < y ? -1 : 1)));
  // (a layout set at a layer: the field alone where the code draws that layout there but for its stacking)
  const said = (at, layer, k) => { const had = expand(was, { ...D, ...(layer.when || {}) })[k.slice(0, -'.layout'.length)];
    return had && had.layout && plain(had.layout) === plain(layer.set[k]) ? `${at}.firstOnTop` : at; };
  for (const at of changedPaths(was, now)) {
    const added = /^variants\.(\d+)$/.exec(at), layer = added && !(was.variants || [])[+added[1]] && now.variants[+added[1]];
    // (a layer it adds holding layouts alone: each layout it sets)
    if (layer && Object.keys(layer).every((k) => k === 'when' || k === 'set') && Object.keys(layer.set || {}).length && Object.keys(layer.set).every((k) => k.endsWith('.layout'))) {
      for (const k of Object.keys(layer.set)) out.push(said(`${at}.set.${k}`, layer, k));
      continue;
    }
    const set = /^variants\.(\d+)\.set\.(.+\.layout)$/.exec(at);
    out.push(set ? said(at, now.variants[+set[1]], set[2]) : at);
  }
  return out;
}

/* What a render changes against the default one, as a variant layer's set/add/remove. A field the default has and
   this render lacks (a tertiary button's fill and shadow) is set to null: left undefined, JSON dropped it and the
   drawing kept the default's. */
export function delta(base, other, def = base) {
  const set = {}, add = {}, remove = [];
  for (const [id, e] of Object.entries(other)) {
    if (!base[id]) { add[id] = e; continue; }
    // a corner the code rounds only to shape a focus outline belongs to the ring the design draws, not the box
    // (one the default render lacks: an outline it always has is the box's own, its corners included)
    // (a ring is one the focused render read from an outline, placeRings's `rings`, whatever it is called: never a part
    // the code names focusRing, which may be no ring)
    const ringed = Object.entries(other).some(([r, y]) => y.parent === id && !def[r] && (other.rings || []).includes(r));
    for (const k of new Set([...Object.keys(base[id]), ...Object.keys(e)])) if (!(ringed && k === 'radius') && (JSON.stringify(base[id][k]) !== JSON.stringify(e[k]))) set[`${id}.${k}`] = e[k] === undefined ? null : e[k];
  }
  for (const id of Object.keys(base)) if (!other[id]) remove.push(id);
  return { ...(Object.keys(set).length && { set }), ...(Object.keys(add).length && { add }), ...(remove.length && { remove }) };
}

/* Every layer of a reading, its base's and each variant's add, by id (a later add over an earlier, the base's last
   over all). Shared by asFigma and addedIn. */
export const everyLayer = (c) => ({ ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) });

/* The nearest placed instance a layer (`id`) is inside, among `all` (id → layer), or null. */
const nearestInstance = (all, id) => { for (let up = (all[id] || {}).parent; up; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') return up; return null; };

/* The layers of a reading inside a placed instance that its component does not have (statedIn): the design's own,
   added there, whose place asFigma keeps (`added`). Tested by test-from-code.mjs. */
export function addedIn(c, mainOf) {
  const all = everyLayer(c), out = new Set();
  for (const id of Object.keys(all)) { const q = nearestInstance(all, id), m = q && mainOf(all[q].component, all[q].key); if (m && !statedIn(all, q, id, m, mainOf)) out.add(id); }
  return out;
}

/* The code's contract in the house's Figma conventions (figma-standard), so
   that it reads as the one derive.cjs would read from a Figma component:
   - an enum's values and name take the token vocabulary (figma-standard rule 22): where each
     value's tokens share one path segment no other value's do (Danger, Info,
     Neutral), that segment is the value, and the segment the most of them
     share just before it the prop (Feedback). Not where that segment is a
     token's leaf (primary, secondary: an emphasis, never a category), and
     not otherwise: the code's words stay;
   - names in sentence case (figma-standard rule 18): showAvatar → Show avatar;
   - a swap that can show nothing is a boolean that shows the element and,
     beside it, the swap (figma-standard rule 5);
   - props first, then the axes in the order the house settings give (axisOrder, figma-standard rule 1).
   `renamed` lists every change, so a reader can see what the code said. `foreign`: the instances foreignAsInstance gave
   back (another library's, drawn open), whose glyph scaling both ways keeps its point, as derive keeps it there.
   `figmaNames`: each placed component's Figma name by the stored name the reading gives it, where the two differ. */
export function asFigma(contract, { axisOrder = [], foreign = new Set(), added = new Set(), figmaNames = {} } = {}) {
  const renamed = [];
  const props = {}, valueMap = {}, joined = [];
  // (a raw colour with an alpha carries a slash too: no token, colour.js isColourFunction)
  const tokenish = (t) => typeof t === 'string' && t.includes('/') && !isColourFunction(t);
  const tokensOf = (anatomy) => Object.values(anatomy).flatMap((e) => [e.background, e.color].filter(tokenish));
  for (const [k, p] of Object.entries(contract.props)) {
    // one that took the design's name (and so its values) keeps them: the token words are the code's guess at them
    if (p.type === 'enum' && p.role !== 'interaction' && !p.figma) {
      // each value's tokens: the default's from the anatomy, the others' from what their layer sets
      const of = (v) => (v === p.default ? tokensOf(contract.anatomy) : contract.variants.filter((x) => Object.keys(x.when).length === 1 && x.when[k] === v).flatMap((x) => Object.values(x.set || {}).filter(tokenish)));
      const segs = Object.fromEntries(p.values.map((v) => [v, of(v)]));
      const common = Object.fromEntries(p.values.map((v) => [v, segs[v].length ? segs[v].map((t) => new Set(t.split('/'))).reduce((a, b) => new Set([...a].filter((x) => b.has(x)))) : new Set()]));
      const own = Object.fromEntries(p.values.map((v) => [v, [...common[v]].filter((x) => p.values.filter((u) => u !== v).every((u) => !common[u].has(x)))]));
      // a value that is a token's leaf is an emphasis (primary, secondary), not a vocabulary word:
      // Brand/primary against Brand/secondary names no category, and the code's words stay
      const leaf = p.values.some((v) => segs[v].some((t) => t.split('/').at(-1) === own[v][0]));
      if (p.values.every((v) => own[v].length === 1) && !leaf) {
        const before = {};
        for (const v of p.values) for (const t of segs[v]) { const parts = t.split('/'); const i = parts.indexOf(own[v][0]); if (i > 0) before[parts[i - 1]] = (before[parts[i - 1]] || 0) + 1; }
        const name = Object.entries(before).sort((a, b) => b[1] - a[1])[0]?.[0] || sentence(k);
        valueMap[k] = Object.fromEntries(p.values.map((v) => [v, own[v][0].toLowerCase()]));
        for (const v of p.values) if (valueMap[k][v] !== v) renamed.push(`${k} ${v} → ${name} ${valueMap[k][v]}`);
        const key = name[0].toLowerCase() + name.slice(1).replace(/\s+(.)/g, (_, c) => c.toUpperCase());
        if (key !== k) renamed.push(`${k} → ${name}`);
        props[key] = { type: 'enum', values: p.values.map((v) => valueMap[k][v]), default: valueMap[k][p.default], figma: name, code: p.code };
        valueMap[k].__key = key;
        continue;
      }
    }
    if (p.type === 'swap' && p.shows) {
      // the design's names where it shows and swaps the same layer (Show icon, Icon (20)), else the layer's
      // a design name another prop already holds is not taken: two props under one key lose one
      const free = (key) => !props[key] && !(key !== k && contract.props[key]);
      const keyOf = (n) => n[0].toLowerCase() + n.slice(1).replace(/\s+(.)/g, (_, c) => c.toUpperCase());
      const own = sentence(p.shows[0].split('/').pop());
      const shown = p.showName && free(keyOf(p.showName)) ? p.showName : own;
      const bkey = keyOf(shown);
      const adopted = p.swapName && camel(p.swapName.replace(/[()]/g, ' ').trim());
      const named = adopted && adopted !== bkey && free(adopted);
      const swapName = named ? p.swapName : `${shown} swap`;
      const skey = named ? adopted : `${bkey}Swap`;
      // (shown at a value the reading found shows something: `empty`, the values it found show nothing (showsNothing);
      // a swap read with no such evidence, by the value's name)
      if (!p.empty && [p.default, ...(p.values || [])].some((v) => NONE.test(String(v)))) req('../snapshot/projects.cjs').saidOnce(noneGuess(contract.component, p.code || k));
      const shows = (v) => (p.empty ? !p.empty.includes(String(v)) : !NONE.test(v));
      props[bkey] = { type: 'boolean', default: shows(p.default), figma: shown, shows: p.shows, code: p.code };
      // under the design's swap name, as the design states it: an instance property naming the layers it swaps
      props[skey] = named ? { type: 'instance', default: p.glyph || p.default, figma: swapName, swaps: p.shows, code: p.code } : { type: 'swap', default: p.glyph || p.default, figma: swapName, code: p.code };
      renamed.push(`${k} → ${shown} (boolean) + ${swapName}`);
      valueMap[k] = { __key: bkey, __swap: true, __shows: shows };
      continue;
    }
    // an enum under the design's name (variant is the design's Hierarchy): keyed by it, its values as they are
    if (p.type === 'enum' && p.figma) {
      const key = p.figma[0].toLowerCase() + p.figma.slice(1).replace(/\s+(.)/g, (_, c) => c.toUpperCase());
      if (props[key] || (key !== k && contract.props[key])) { props[k] = { ...p, figma: sentence(k) }; continue; }
      if (key !== k) renamed.push(`${k} → ${p.figma}`);
      props[key] = { ...p };
      valueMap[k] = { ...Object.fromEntries(p.values.map((v) => [v, v])), __key: key };
      continue;
    }
    // a prop that took the design's own name keeps it; the rest are named by the house's convention
    props[k] = { ...p, figma: p.figma || sentence(k) };
    if (JOINED.has(p)) joined.push(k);
  }
  // a design name joinedNames gave that another prop is drawn under after all goes back to the convention, as before the
  // join: two props under one Figma name lose one when drawn (to-figma keys them by it)
  for (const k of joined) if (Object.entries(props).some(([o, q]) => o !== k && q.figma === props[k].figma)) props[k] = { ...props[k], figma: sentence(k) };
  // figma-standard rule 1's order: props and booleans, then the axes the house orders (audit-settings
  // axisOrder, by the contract's own spelling of them), then the rest of the enums
  const AXES = axisOrder.map(camel);
  const rank = ([k, p]) => (p.type !== 'enum' ? -1 : AXES.includes(k) ? AXES.indexOf(k) : AXES.length);
  const ordered = Object.fromEntries(Object.entries(props).map((e, i) => [e, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([e]) => e));
  const variants = contract.variants.map((x) => {
    const when = {};
    for (const [k, v] of Object.entries(x.when)) {
      const m = valueMap[k];
      if (m && m.__swap) when[m.__key] = m.__shows(v);
      else if (m) when[m.__key] = m[v];
      else when[k] = v;
    }
    return { ...x, when };
  });
  // a layer inside a placed component keeps no constraints, as derive keeps none in the design's
  // (figma-fact: no-nested-position-override); one placed absolutely, or a glyph's scale both ways, keeps them
  const all = everyLayer({ ...contract, variants });
  const nearest = (id) => nearestInstance(all, id);
  // (a layer the placed component does not have, the design's own added in the instance, `added`, keeps its place, as
  // derive keeps it: statedIn)
  const inside = (id) => !!nearest(id) && !added.has(id);
  // (nor a place in its frame: the component's too; one placed absolutely in an auto layout, position absolute, keeps it)
  const framed = (e) => e.position !== 'absolute';
  const loose = (e) => (framed(e) || !e.absolute) && !(e.constraints && e.constraints.horizontal === 'scale' && e.constraints.vertical === 'scale');
  // (nor a slot's binding: the placed component's own prop, which derive states only on its own slots)
  // (inside another library's instance drawn open, a glyph scaling both ways keeps its point too: derive's ownInsides)
  const scales = (e) => !!e.constraints && e.constraints.horizontal === 'scale' && e.constraints.vertical === 'scale';
  const one = (id, e) => { if (!inside(id)) return e; const { absolute, constraints, ...rest } = e; if (rest.kind === 'slot') delete rest.content; return { ...rest, ...(absolute && (!framed(e) || (scales(e) && foreign.has(nearest(id)))) && { absolute }), ...(constraints && !loose(e) && { constraints }) }; };
  const strip = (anatomy) => Object.fromEntries(Object.entries(anatomy).map(([id, e]) => [id, one(id, e)]));
  // (a variant's own: what it sets of the element, its parent, position and place, over the element as drawn where the
  // variant holds: the base's, else the adds of the variants in force there, never another variant's add of it, which
  // may draw it otherwise: a menu one ruled-out combination draws in flow)
  // (in force there: every value it names holds there; compatible, below labelGlyphs: both may hold at once)
  const holds = (u, v) => Object.entries(u.when || {}).every(([k, x]) => (v.when || {})[k] === x);
  const PLACE = ['parent', 'position', 'absolute', 'constraints'];
  const drawnAt = (v, id) => {
    // (in force, by specificity as the cascade and expand apply them: fewer props first, the list's order among equals,
    // the combinations last, stacked the same way)
    const rank = (u) => (u.combination ? 1e6 : 0) + Object.keys(u.when || {}).length;
    const force = variants.map((u, i) => [u, i]).filter(([u]) => u !== v && holds(u, v)).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map(([u]) => u);
    // (the base's and each add in force, in that order, with the place each variant in force sets over it; where neither
    // draws it, the adds of the variants that may hold with this one, never one it rules out)
    let e = contract.anatomy[id] ? { ...contract.anatomy[id] } : null;
    for (const u of force) {
      if ((u.add || {})[id]) e = { ...(e || {}), ...u.add[id] };
      for (const f of PLACE) if (e && `${id}.${f}` in (u.set || {})) e[f] = u.set[`${id}.${f}`];
    }
    if (e) return e;
    const maybe = variants.filter((u) => u !== v && (u.add || {})[id] && compatible(u, v));
    return maybe.length ? Object.assign({}, ...maybe.map((u) => u.add[id])) : null;
  };
  const asIn = (v, id) => { const e = { ...(drawnAt(v, id) || {}), ...((v.add || {})[id] || {}) }; for (const f of ['parent', 'position', 'absolute', 'constraints']) if (`${id}.${f}` in (v.set || {})) e[f] = v.set[`${id}.${f}`]; return e; };
  const nearestIn = (v, id) => { for (let up = asIn(v, id).parent; up; up = asIn(v, up).parent) if (asIn(v, up).kind === 'instance') return up; return null; };
  const gone = (v, k) => { const m = /^(.+)\.(constraints|absolute|content)(\.|$)/.exec(k), near = m && !added.has(m[1]) && nearestIn(v, m[1]); if (!near) return false; const e = asIn(v, m[1]); return m[2] === 'content' ? e.kind === 'slot' : m[2] === 'absolute' ? framed(e) && !(scales(e) && foreign.has(near)) : loose(e); };
  // (a placed component the store holds under a name apart, another library's `<name> (remote <key>)`, by its Figma name
  // (`figmaNames`, stored name → Figma name) where its key says which it is, as derive names an instance; one with no
  // key keeps the stored name, the only one it is found by; a variant that changes only the component reads the key
  // the part holds there, the base's or an add's)
  const figmaOf = (name, key) => (key && Object.hasOwn(figmaNames, name) ? figmaNames[name] : name);
  const named = (anatomy, v) => Object.fromEntries(Object.entries(anatomy).map(([id, e]) => [id, e && e.component && (e.kind === 'instance' || (v && asIn(v, id).kind === 'instance')) ? { ...e, component: figmaOf(e.component, e.key ?? (v && asIn(v, id).key)) } : e]));
  const namedSet = (set, v) => Object.fromEntries(Object.entries(set).map(([k, x]) => { const id = k.slice(0, -'.component'.length); return [k, k.endsWith('.component') ? figmaOf(x, set[`${id}.key`] ?? asIn(v, id).key) : x]; }));
  const kept = variants.map((v) => ({ ...v, ...(v.add && { add: named(strip(v.add), v) }), ...(v.set && { set: namedSet(Object.fromEntries(Object.entries(v.set).filter(([k]) => !gone(v, k))), v) }) }));
  return { contract: { ...contract, anatomy: named(strip(contract.anatomy)), props: ordered, variants: kept }, renamed };
}

/* asFigma's `figmaNames` from the official contracts: stored name → Figma name, only where the store named a component
   apart as another library's or a deleted main (store.cjs remoteKept: `<name> (remote|deleted <key's first 6>)`), which derive names by its Figma
   name. A local component stored under another name than its Figma one (`Art/cloud`, Figma `cloud`) derive names as
   stored, so it is left out. */
export const figmaNamesOf = (officials) => Object.fromEntries([...officials].filter((c) => c.figma && c.figma.name && (c.figma.key || c.figma.id)
  && c.component !== c.figma.name && ['remote', 'deleted'].some((w) => c.component.endsWith(` (${w} ${String(c.figma.key || c.figma.id).slice(0, 6)})`))).map((c) => [c.component, c.figma.name]));

/* ---- where the code is opened ---- */

/*
 * A component's code, opened the one way for every project (tools/parity:
 * loadParity, then the engine's session and its host), whoever governs it.
 * What the run below asks of it:
 *
 *   render(args, state)  the component on screen with those args, a pointer
 *                        state forced where one is asked; `container` holds it
 *   api()                the code's own props: { args, argTypes } — a story's
 *                        controls, or, where the host declares none, the
 *                        mapping's `controls`
 *   root, pseudoOf       where it starts, and each pointer state: its pseudo class and the element it is forced on
 *   elements(figma)      each Figma element the mapping (or the rule) places, by selector
 *   joins(figma, argTypes)  which code prop does each Figma prop's job
 *   argsOf(when)         the args that draw a combination of Figma's props
 *
 * A library built elsewhere is compared: its mapping is sparse and joined by
 * rule (tools/parity/external.mjs). A repo whose code follows the design is
 * governed: its mapping states every variant's args, so a combination's args
 * are read off it and nothing is guessed.
 */
/* A pointer state forced where the mapping says that state is taken (`on`, a selector in the page), then
   held until its transitions have run: what both kinds of source do after a render. */
export async function forceAt(tab, at, also = []) {
  // a render at rest releases what the last one forced (shared/cdp.mjs releaseStates)
  const { forceState, releaseStates } = await import('../shared/cdp.mjs');
  if (!at || !at.on) { await releaseStates(tab); return { missed: [] }; }
  // (and on each placed component the design passes a pointer state of its own at this combination, `also`
  // (forwardedAt): real focus or hover lands inside it, so its own pseudo-class fires beside the holder's; one the page
  // does not draw here is passed over and answered as missed)
  const got = await forceState(tab, [{ selector: at.on, pseudo: at.pseudo }, ...also.map((x) => ({ ...x, optional: true }))]);
  await (await import('../parity/hosts.mjs')).settled(tab, `${at.pseudo} on ${at.on}`);
  return got || { missed: [] };
}

/* The placed components the holder's sheet draws at a pointer value of their own with nothing forced (to-code's
   drawnAsOf), each `{ selector, pseudo }`, that the page shows so: each one's look, it and every element in it, the same
   unforced as forced to that pseudo-class. Only those are read at that value; one the page draws otherwise stays a
   difference. Lets go of what it forced. Tested by test-from-code.mjs. */
export async function drawnAsSeen(tab, targets) {
  const { forceState, releaseStates, call } = await import('../shared/cdp.mjs');
  // (its computed look, its ::before and ::after's too, never its custom properties: one alone draws nothing,
  // css-variables-1 §2, and the holder's sheet gives the placed one's own at rest what its pointer rule takes as its
  // fallback, so forced the property goes and the look stays, a definition tooltip's item at Hover while shown)
  const look = (q) => call(tab, (sel) => [...document.querySelectorAll(sel)].flatMap((n) => [n, ...n.querySelectorAll('*')]).flatMap((n) => [null, '::before', '::after'].map((pe) => { const s = getComputedStyle(n, pe); return [...s].filter((p) => !p.startsWith('--')).map((p) => `${p}:${s.getPropertyValue(p)}`).join(';'); })).join('|'), q);
  const out = [];
  for (const x of targets) {
    const before = await look(x.selector);
    if (!before) continue;
    // (the placed element and those around it up to its own host, never its holder: a holder forced along with it would
    // take its own state's rules into what is compared, and the placed one's own sheet keys its look on its host's state,
    // a button's `ds-button:hover > button`)
    let after;
    try {
      await forceState(tab, [{ selector: x.selector, pseudo: x.pseudo, toHost: true }]);
      await (await import('../parity/hosts.mjs')).settled(tab, `${x.pseudo} on ${x.selector}`);
      after = await look(x.selector);
    } finally { await releaseStates(tab); }
    if (after === before) out.push(x);
  }
  return out;
}

/* The placed components the design passes a pointer state of their own at this combination `combo` of this one's
   props, itself at a pointer state (a radio's icon given State Focus at focus, a picker's select at hover): each part id
   with the pseudo-class, without its colon, that draws that state in its own sheet. Read from the anatomy the variants
   make at that combination (derive's expand), so a later variant giving the instance its rest takes it out, and one the
   anatomy draws at a pointer value of its own is in; never at rest. `mainOf(component, key)` finds the placed contract,
   `pseudoFor(main, value)` its pseudo-class for one of its pointer values. Real focus or hover lands inside such a
   component, so its own pseudo-class and the holder's both fire: the reader forces both (forceAt). Tested by
   test-from-code.mjs. */
export function forwardedAt(c, combo, mainOf, pseudoFor) {
  const pk = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  if (!pk || !(c.props[pk].pointer || []).includes(combo[pk])) return [];
  const out = [];
  for (const [id, e] of Object.entries(expand(c, { ...variantDefaults(c), ...combo }))) {
    if (!e || e.kind !== 'instance' || !e.with || typeof e.with !== 'object') continue;
    const main = mainOf(e.component, e.key ?? null), own = ownPointerOf(main, e.with);
    const ps = own && pseudoFor(main, own.v);
    if (ps) out.push({ id, pseudo: ps.replace(/^:/, '') });
  }
  return out;
}

/* Whether the self page can take the next render without loading again (run in the page): loaded, and nothing left
   outside its stage. A pointer state the last render forced is no reason (the render lets it go). Tested by
   test-from-code.mjs. */
export const pageReusable = () => !!window.ready && document.body.childElementCount === window.bodyAt;

/* What a self render draws at `all` (a combination's args, its pointer state as `__state`), from the contract `c` and
   the markup's props `own` (to-markup's propsOf): `args`, the story's, each string the reading leaves unsaid at its
   stand-in, a state no pointer reaches as the markup's own prop (`stateArg`), the has-value `flag` folded into its
   input's value (on, the sample where none is given); `at`, the pointer state forced (`pseudoOf[__state]`), and `also`,
   the placed components forced with it (`forwarded(combo)`); `combo`, the design's combination it draws. The read cache
   keeps a render by it (planLabel), never by `all`: a contract change that alters what is drawn (a string's default, a
   forwarded state) misses. Tested by test-from-code.mjs. */
export function selfPlan(all, { c, own, flag = null, entry = null, pseudoOf = {}, stateArg = null, forwarded = () => [] }) {
  const { __state, ...args } = all;
  for (const x of own) if (x.type === 'string' && args[x.name] === undefined) args[x.name] = standIn(x.default);
  const combo = Object.fromEntries(own.filter((x) => x.key && args[x.name] !== undefined).map((x) => [x.key, args[x.name]]));
  if (flag && flag.name in args && entry) combo[entry.flag] = args[flag.name];
  const pk = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  if (pk && __state !== undefined && __state !== restOf(c)) combo[pk] = __state;
  const at = pseudoOf[__state] || null, also = at ? forwarded(combo) : [];
  // a state no pointer reaches is the markup's own prop (state="loading")
  if (__state !== undefined && __state !== restOf(c) && !at && stateArg) args[stateArg] = __state;
  // the has-value flag is the input's: on, it holds its value (the sample where none is given); off, it is left as given,
  // empty unless the mapping's own has-value state gives it one (the story's value starts empty)
  if (flag && flag.name in args) { if (args[flag.name] === flag.on && !args[flag.value]) args[flag.value] = flag.sample; delete args[flag.name]; }
  return { __state, args, combo, at, also };
}
/* A planned render as the read cache keeps it: what reaches the page (args, the state forced, the components forced with
   it), an arg left undefined said so (the render tells it from one not given only by its value). */
export const planLabel = ({ args, at, also }) => JSON.stringify([args, at, also], (k, v) => (v === undefined ? '\u0000undefined' : v));
/* A self render through the read cache (`rec`, read-cache.mjs recorder): planned once (`planOf`), kept by its plan's
   label, and drawn from that same plan on a miss. Tested by test-from-code.mjs. */
export const cachedRender = (rec, planOf, draw) => (all) => { const plan = planOf(all); return rec.reset(planLabel(plan), () => draw(plan)); };

/* The node code a self reading's page key holds beside read-cache's pageCode: what draws a render and forces its state
   (`draw`, forceAt, pageReusable), what launches the page (`live`), the test of which text is the reader's own that the
   faces check is given (isSlotMark: it moves the faces-lack answer, report 23c3d2bb), the faces that check reads, by
   their bytes (siteFiles serves them too, so the files' key holds them already: kept here as the check's own input),
   and the colour scheme `live` pins the tab to (hosts.mjs schemeOf of the tier and the project's modes: the modes are
   the project's, in no file served); then the component, its tier and its container. A function the page's answers
   depend on and this leaves out is a stale answer kept as current. Tested by test-from-code.mjs. */
export const selfPageCode = ({ draw, live, faces, scheme, name, tier, container }) => [pageCode(), forceAt.toString(), pageReusable.toString(), isSlotMark.toString(), draw.toString(), live.toString(),
  JSON.stringify({ name, tier, container, scheme, faces: Object.keys(faces.files || {}).sort().map((f) => [f, createHash('sha1').update(faces.files[f]).digest('hex')]) })].join('\0');
/* The read cache's line for one reading (a recorder's stats), and its numbers read back from a reading's output, or null
   where it says none: one format, which eval.mjs sums over a leg (cacheLine). */
export const cacheSaid = (c) => `read cache: ${c.hits} answers kept, ${c.misses} combination(s) asked of the page, ${c.kept} answer(s) newly kept; Chrome ${c.launched ? 'launched' : 'not launched'}${c.byState ? `; ${c.byState} of the kept found by the page's state` : ''}${c.verified ? `; ${c.verified} kept by the page's state asked again and the same (verify)` : ''}${c.pruned ? `; the daily prune started beside it (pid ${c.pruned.background})` : ''}`;
export function cacheStatsOf(output) {
  const m = /^read cache: (\d+) answers kept, (\d+) combination\(s\) asked of the page, (\d+) answer\(s\) newly kept; Chrome (launched|not launched)/m.exec(output || '');
  return m && { hits: +m[1], misses: +m[2], kept: +m[3], launched: m[4] === 'launched' };
}
