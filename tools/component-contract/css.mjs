/*
 * A contract part's fields as CSS declarations: the one translation from the
 * contract's words (layout, sizing, fills, strokes, type) to CSS, for every
 * reader that writes CSS from a contract: `to-code.mjs` writes a component's
 * stylesheet with it, its values named as the token build names them, and the
 * contract editor's preview draws its sketch with it, its values resolved.
 *
 *   declarations(e, at, names) → { decls: [[property, value, note?]], unread: [field], unstated? }
 *   e      a part's fields, as the contract's anatomy (or a variant layer's set) holds them
 *   at     { root, holds, row, flow, anchors }: the outer box, a part that lays out children, whether the part's
 *          parent lays them out in a row (fill along it is flex, across it stretch), whether it sits in that
 *          parent's auto layout flow (a hug or a size along it never shrinks), and whether a part inside
 *          it is placed out of the flow (it is then their containing block)
 *          `up`, the parent's own fields: its height and how it aligns across, by which a capped fill down is written;
 *          `above`, the boxes holding that parent, the nearest first: whether a parent that fills has a height at all
 *   names  how a value is said: { token(name) → css, textStyle(name) → [[property, value]], number?(n) → css,
 *          takes?(property, value) → whether CSS has that value for it (to-code cssTakes; without one, the browser drawing it says) }
 *          (a number not given is rem, or px where it must not scale); a token it cannot name is undefined, and a
 *          declaration with any part unnamed is not written
 *
 * The mapping is figma-handoff's (knowledge/code/figma-handoff.md, auto layout to flex and grid; strokes) and
 * code-standard's: a length in rem and a radius, stroke or shadow offset in px (code-standard rule 54), a stroke in the CSS
 * that takes the room Figma's takes (code-standard rule 63), a literal carrying its reason (code-standard rule 22). What the contract says
 * that CSS cannot (an image fill) is returned in `unread`, never dropped quietly; a value the contract does not record is
 * there too, and in `unstated`, the shape every translator counts its gaps in (derive.cjs): { gaps: [{ at, kind, why }],
 * assisted }, `at` the field, only where there is one. Nothing here is guessed, so `assisted` is empty.
 */

const SIDES = ['top', 'end', 'bottom', 'start'];
import { shadowOrder, blurOf, fillsHide } from '../parity/values.mjs';
import { cssInitial } from '../shared/web-names.mjs';
import { FIGMA_SCALE, SCALE_UNDRAWN, angularRingCss, alignToCss, centreOffset, centreInset, CENTRE_SHIFT, INLINE_SIGN, share, belowZero, pullProp, fillCss, UNRECORDED_PAINT, NO_NAME, unnamed, gradientCss, rawColour as raw, pathsToCss, pathsToMask, roundPaths, blendToCss, blendDoubt, typeOfValue, familyToCss, looksLikeValue, spacingToCss, cssSize, CASE_ROWS, DECORATION_ROWS, textToCss, CLEARED, UNCLIPPED, oneParagraph, PARAGRAPH_SPACING, shrinkGiven, leadingToCss, isShare } from './rules.mjs';
// what a part's markup says, not its styles: the template's, never a declaration
const STRUCTURE = new Set(['kind', 'parent', 'order', 'name', 'content', 'component', 'with', 'swappedBy', 'inner', 'text', 'autoResize', 'canvas', 'figma', 'foreign', 'fallback',
  // (which collection each bound name came from: how a token is named, read by names.at above, nothing CSS draws)
  'collections',
  // (the key of each component a swap puts in, derive's withKeys: which component it is, the markup's to tell, no style)
  'withKeys',
  // (the cursor the page gives any element of the part's kind, from-code bareCursor: the base sheet's or the browser's to draw)
  'elementCursor',
  // (a slot the instance fills, derive's `filled`: what stands in it, the markup's)
  'filled']);
// a fact CSS has a property for that the contract holds in another field: said with that field's name, never a second one
const HELD_IN = { zIndex: 'which child paints over which is order and layout.firstOnTop', flexBasis: 'a size along the flow is width or height' };
export const NOTE = 'no token in the design';
// what a length this sheet works out from the design's own says instead: where it comes from
export const MADE = { forced: 'the ring where forced colours drop the shadow', inward: 'inward by the stroke\'s width', halfway: 'inward by half the stroke\'s width', overBorder: 'its offset less its parent\'s border', overStroke: 'out over the border', ringEdge: 'out to the ring\'s own edge', ringCorner: 'the ring\'s corner less its clearance', centred: 'where its centre stands from its parent\'s middle', clipped: 'its padding past its size, given back', grows: 'and as tall as its words where they need more', outgrown: 'what it holds outgrows it in the design, so it stays as drawn', round: 'all but square, so the join draws round' };
// what each value of an angular stroke's ring is worked out from (rules-paint.mjs angularRingCss): its colours are the design's,
// but for the stops added where the paint's ends leave a seam, written in degrees
const RING_MADE = { left: 'out by the stroke\'s width', top: 'its taller box, centred on the part', width: 'the part\'s width and the stroke each side', height: 'the part\'s height and the stroke, as tall as its unit square needs', padding: 'the stroke\'s width, as it is before the scale', 'border-radius': 'the part\'s corner and the stroke, as it is before the scale', mask: 'opaque, to cut the ring out' };
const ringMade = (p, v) => (p === 'background' ? NOTE + (/ (0|360)deg[,)]/.test(v) ? ', and the blend of its end stops at the seam' : '') : /\dpx|#/.test(v) ? RING_MADE[p] : undefined);
// a text's own values say why they are values and no more: a variable may be bound to one, which the snapshot does not record
const TEXT_NOTE = 'no text style in the design';
// what a text with no style says by leaving it out, each inherited in CSS, so written or it takes its host's
// the longhand each side of a padding is, where one is written alone
const PADDING = { top: 'padding-block-start', end: 'padding-inline-end', bottom: 'padding-block-end', start: 'padding-inline-start' };
// Figma's words for a text drawn in no case and no decoration (@figma/plugin-typings, TextCase ORIGINAL, TextDecoration
// NONE): nothing to write, never a value CSS lacks
const UNCHANGED = ['original', 'none'];
/* CSS without its comments. */
export const uncommented = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
/* How a text held by its fields writes each (derive.cjs typeFields): the property; `token`, its value can be words, so its
   variable is named as { token }; `words`, its plain string is the value itself, not a token's name; `write`, what the
   value is in CSS where that is no length. */
const TYPE_FIELDS = {
  fontSize: { css: 'font-size' },
  lineHeight: { css: 'line-height', token: true, write: leadingToCss },
  fontWeight: { css: 'font-weight', write: (v) => (typeof v === 'number' ? String(v) : undefined) },
  fontFamily: { css: 'font-family', token: true, words: true, write: (v) => familyToCss(v) },
};
const UNSAID = [['font-style', 'normal'], ['letter-spacing', 'normal'], ['text-transform', 'none'], ['font-variant-caps', 'normal']];

// (whole: a design length holds six decimals, so its rem ten; rounded shorter, the sheet said another number than the
// design's, and a reader keeping two px decimals read 127.405167 written 7.9628rem as 127.40. Tested by test-to-code.mjs)
// (written out, never in exponent form; Chrome hands a reader a small one back in exponent form all the same, 6.25e-05rem
// for 0.0000625rem, which the readers take: rules.mjs NUMBER)
export const rem = (n) => `${(n / 16).toFixed(10).replace(/\.?0+$/, '').replace(/^-0$/, '0')}rem`;
/* Whether a stroke's width is a number Chrome draws otherwise as an outline or a border, which it snaps to whole px (a
   1.4933 outline painted and computed 1px, measured 2026-11-28), than as a shadow's spread, which it paints as written. */
export const fractional = (v) => typeof v === 'number' && v > 0 && v % 1 !== 0;
/* Whether a part that scales with its parent can be written as a share of it: the parent's size on that axis, its own
   offset and its own size, each a number (the parent's above 0). Where not (a parent that hugs or fills, a part with no
   size or point of its own there), the sheet says it unread. */
/* A stroke's width by side (top, end, bottom, start): its token or weight, else the weight the stroke records for that
   side (derive's `sides`); null where neither says one, never a width taken for it (no-guess row 91: it was 1). One
   owner for borderBox, strokeChannel and declarations. */
export const strokeWidths = (b) => (Array.isArray(b.width) ? b.width : SIDES.map((s) => b.width ?? (b.sides && typeof b.sides[s] === 'number' ? b.sides[s] : null)));
/* The widths a part's stroke takes as a CSS border, by side (start, end, top, bottom): only an inside stroke in the
   layout is one (declarations' border), else 0 all round; a side whose width is a token, null (no number to take off).
   A child placed in it is offset from inside that border (CSS's padding box), Figma's from the outer edge. */
export function borderBox(P, names = null) {
  const b = P && P.border, none = { start: 0, end: 0, top: 0, bottom: 0 };
  if (!b || b.color === undefined || (b.align || 'inside') !== 'inside' || !b.inLayout || unnamed(b.color)) return none;
  // (a gradient stroke is a border only where declarations draws it as one, border-image over it; one said unread draws
  // none, so takes no room in CSS)
  // (`names`, where the caller resolves a stop's colour as declarations will, the contract editor's sketch by a token's
  // value, which may be none: a stop it leaves with no colour draws no border either)
  if (strokeChannel(P) === 'gradient' && !gradientBorder(P, (f) => (raw(f) ? f : unnamed(f) ? undefined : names ? names.token(f) : 'c'))) return none;
  const widths = strokeWidths(b);
  return Object.fromEntries(SIDES.map((x, i) => [x, (b.sides ? !b.sides[x] : widths[i] === 0) ? 0 : typeof widths[i] === 'number' ? widths[i] : null]));
}
/* A gradient stroke as gradientCss paints it, each stop's colour by `colour` (a stop naming none, none). */
const gradientStroke = (e, colour) => {
  const b = e.border;
  return typeof b.color === 'object' ? gradientCss(b.color, { w: e.width, h: e.height }, (f) => (f == null ? undefined : colour(f))) : { unread: [`border (a ${b.color.toLowerCase().replace(/_/g, ' ')} stroke recorded without its stops)`] };
};
/* Whether a gradient stroke has the one shape border-image draws (CSS Backgrounds 3 §6, https://www.w3.org/TR/css-backgrounds-3/#border-images:
   it paints the border's room and clips no rounded corner): inside, in the layout, all round at one width, square, undashed. */
const gradientShape = (e) => {
  const b = e.border, W = Array.isArray(b.width) ? b.width : [b.width ?? null];
  const square = !e.radius || (Array.isArray(e.radius) ? e.radius.every((r) => !r) : false);
  return (b.align || 'inside') === 'inside' && !!b.inLayout && (!b.sides || SIDES.every((k) => b.sides[k])) && W[0] != null && W.every((x) => x === W[0]) && square && !b.dash;
};
/* Whether declarations draws a part's gradient stroke as a border: its shape border-image draws, and every stop a
   colour, as `colour` resolves a stop's name or value. One owner for declarations and borderBox. */
const gradientBorder = (e, colour) => gradientShape(e) && !!gradientStroke(e, colour).value;
/* The channel declarations draws a part's stroke in, read from the same conditions it writes by: null (no stroke: no
   colour given), 'gradient' (border-image, or said unread), 'dashed' (an outline dashed), 'line' (a 0-wide or 0-tall layer's
   one edge, a border), 'border' (an inside stroke in the layout), 'inset', 'split' or 'shadow' (a ring drawn as a
   box-shadow, a transparent outline beside it), 'outline' (the stroke as the outline), 'sides' (a shadow per side).
   One owner, so a caller asking how a stroke is drawn (to-code, which keeps or turns off a box's outline at focus)
   never disagrees with the sheet. */
export function strokeChannel(e) {
  const b = e && e.border;
  if (!b || b.color === undefined) return null;
  if ((b.color && typeof b.color === 'object' && !Array.isArray(b.color) && !sided(b.color)) || (typeof b.color === 'string' && b.color.startsWith('GRADIENT_'))) return 'gradient';
  // a side's width by its token, else the weight the stroke records for that side (derive's `sides` where the stroke
  // says no one width: a 3 on the bottom is 3, never the 1 an unstated width would be)
  const widths = strokeWidths(b);
  const on = SIDES.map((s, i) => (b.sides ? !!b.sides[s] : widths[i] !== 0) && widths[i] !== 0);
  const align = b.align || 'inside', laid = align === 'inside' && b.inLayout, round = on.every(Boolean) && widths.every((x) => x === widths[0]);
  // a line (a layer no wide or no tall, a divider): its stroke is the one edge it draws, its leading one, as parity reads it
  const line = e.kind === 'graphic' && (e.width === 0 || e.height === 0);
  // a dashed stroke all round, one width, off the layout (a stroke that takes room in the layout is a border, which
  // dashes as it is)
  if (b.dash && (!Array.isArray(b.dash) || b.dash.length > 0) && !laid && round && !line && !sided(b.color)) return 'dashed';
  if (line) return 'line';
  if (laid) return 'border';
  // (a colour a side: no outline and no one ring holds two, a shadow per side does)
  if (!round || sided(b.color)) return 'sides';
  if (align === 'inside') return 'inset';
  if (align === 'center' && fractional(widths[0])) return 'split';
  if (align === 'outside' && ((typeof e.shadow === 'string' && e.shadow !== 'literal') || (e.shadow && Array.isArray(e.shadow.layers)))) return 'shadow';
  return 'outline';
}
/* The outline declarations gives a part: 'stroke' (its stroke drawn as one), 'transparent' (beside a ring drawn as a
   box-shadow, for forced colours), or null (none). */
export const outlineOf = (e) => ({ dashed: 'stroke', outline: 'stroke', inset: 'transparent', split: 'transparent', shadow: 'transparent' })[strokeChannel(e)] || null;
/* A layout's flow down the box, and one CSS runs backwards (row-reverse, column-reverse: css-flexbox-1 §5.1). */
export const isColumn = (d) => d === 'column' || d === 'column-reverse';
export const isRow = (d) => d === 'row' || d === 'row-reverse';
export const isReversed = (d) => d === 'row-reverse' || d === 'column-reverse';
/* A position that takes a part out of its parent's flow (CSS 2.2 §9.3; css-position-3 §2: a sticky one stays in it). */
export const leavesFlow = (p) => p === 'absolute' || p === 'fixed';
/* A stroke's colour by side, { top, end, bottom, start }: an object that is no paint (a paint has its `type`). */
const sided = (c) => !!c && typeof c === 'object' && !Array.isArray(c) && c.type === undefined && SIDES.some((s) => s in c);
/* A corner CSS states itself: a percentage, or its two radii `a / b` (css-backgrounds-3 §4.1), each length with its unit, so
   no token's name (`Radius / 4`) is taken for one. */
const CORNER = '(?:\\d+\\.?\\d*|\\.\\d+)(?:%|[a-z]+)|0', CORNERS = `(?:${CORNER})(?:\\s+(?:${CORNER})){0,3}`;
/* A length along the inline axis where CSS takes a physical x (a box-shadow's offset): times the direction's sign, which
   the sheet sets once (rules.mjs INLINE_SIGN), 1 left to right, so the edge drawn there is the start's or the end's in both. */
const alongInline = (v, by = 1) => `calc(${by < 0 ? '-1 * ' : ''}${v} * var(${INLINE_SIGN}, 1))`;
const cssCorner = (v) => typeof v === 'string' && /[%/]/.test(v) && new RegExp(`^${CORNERS}(?:\\s*/\\s*${CORNERS})?$`).test(v.trim());
/* A repeating gradient, a fill the contract holds as CSS says it (css-images-3 §3.6). */
const repeating = (f) => typeof f === 'string' && /^repeating-(linear|radial|conic)-gradient\(.+\)$/.test(f);
export const shareable = (whole, offset, own) => typeof whole === 'number' && whole > 0 && typeof offset === 'number' && typeof own === 'number';

/* Whether box `b`, held by `above` (nearest first), has a height a share of it resolves against
   (browser-fact:percent-height-resolves): true; false, it is as high as what it holds; null, the contract does not say. */
function givenHeight(b, [up, ...above] = []) {
  const h = b.height;
  if (typeof h === 'number') return true;
  if (h === 'hug') return false;
  if (h === 'fill') {
    const l = (up && up.layout) || {};
    // (grown along a column or stretched across a row it has one; capped in a row it does not start in, it is written 100%
    // of that row, stretchesCapped, so it has one where the row does, and is stretched where the row hugs)
    if (!l.direction || leavesFlow(b.position) || b.absolute) return null;
    return b.maxHeight === undefined || !isRow(l.direction) || startsAcross(up) || givenHeight(up, above) === false ? true : givenHeight(up, above);
  }
  if (typeof h !== 'string' || unnamed(h)) return null;
  // (a share is one of what holds it; a size by its content is none; any other CSS states, or a token, is a length)
  if (!cssSize(h)) return true;
  return /^(min|max|fit)-content/.test(h.trim()) ? false : !/%/.test(h) ? true : up ? givenHeight(up, above) : null;
}
const startsAcross = (up) => [undefined, 'start', 'stretch'].includes((up.layout || {}).crossAlign);

export function declarations(e, { vector = false, picture = false, root = false, holds = false, row = true, reversed, wrap = false, flow = false, grid = false, anchors = false, box = null, pull = null, inset = null, words = null, paragraphs = false, pseudo = false, up = null, above = [] } = {}, names) {
  // (a token named by the collection this layer records, where the names know layers: to-code tokenNames.at)
  // (and the gap tokens below 0 the names carry, to-code namesFor, kept whichever layer names them)
  // (and each colour token's least alpha in any theme, whichever layer names it)
  const below = names && names.belowZero, alphas = (names && names.tokenAlpha) || {}, visibility = names && names.visibility, takes = (names && names.takes) || (() => true);
  if (names && names.at && e && e.collections) names = names.at(e.collections);
  const decls = [], unread = [], gaps = [];
  // (a value the contract does not record: a gap in the one shape, `unstated`, beside its line in `unread`)
  const lack = (at, why) => { if (gaps.some((g) => g.at === at && g.why === why)) return; unread.push(`${at} (${why})`); gaps.push({ at, kind: 'not-recorded', why }); };
  // (what a paint's reader could not write, on the field asked: a fact nothing records is a gap, the rest CSS's own limit)
  const unpainted = (us, field = 'background') => { for (const u of us) { const why = UNRECORDED_PAINT.find((w) => u.endsWith(` (${w})`)); if (why) lack(field, why); else unread.push(u.replace(/^background/, field)); } };
  const put = (prop, value, note) => { if (value !== undefined && value !== null && !/\bundefined\b/.test(String(value))) decls.push(note ? [prop, value, note] : [prop, value]); };
  // a value as a length: a token by its custom property, a number in rem (or px where it must not scale)
  const len = (v, px = false) => (typeof v === 'string' ? names.token(v) : typeof v === 'number' ? (v === 0 ? '0' : names.number ? names.number(v) : px ? `${+v.toFixed(6)}px` : rem(v)) : undefined);
  // a size: one CSS states itself (50%, min-content: rules.mjs cssSize) as it is, any other a length
  const size = (v) => (cssSize(v) ? v.trim() : len(v));
  const literal = (v) => (typeof v === 'number' && v !== 0 ? NOTE : undefined);
  const done = new Set();
  let field = 'layout'; // the field being written, the last one taken: where a value of it has no name, the gap is its own
  const take = (k) => { done.add(k); field = k; return e[k]; };
  // (a variable the snapshot could not name, on any field, is no token: a gap there, never a custom property made of its id)
  if (names) { const { token } = names; names = { ...names, token: (v) => (unnamed(v) ? lack(field, NO_NAME) : v == null ? undefined : token(v)) }; }

  // a parent's padding below 0, which no CSS padding says (css-box-4 §3: negative values are invalid), said on its
  // children in the flow as the margin on that side (`inset`, to-code insetOf): an item's negative margin shrinks the
  // room it takes in its flex line by as much (css-flexbox-1 §9.2, the margin box), so the parent hugs that much less
  // and the child stands out past its edge, as Figma lays a negative padding out. Where it says the side a pull back
  // says, it is that side's (the first in the flow pulls back by 0)
  // (a margin the contract states as CSS does, `auto` or a length: before any this sheet says for a gap or a padding)
  done.add('margin'); if (e.margin !== undefined) put('margin', typeof e.margin === 'number' ? len(e.margin) : e.margin);
  if (inset) for (const [prop, v] of Object.entries(inset)) put(prop, len(v), literal(v));
  // (a reversed flow runs from its far end, so the child before stands on this one's end side: css-flexbox-1 §5.1)
  const pullSide = reversed ? pullProp(!row).replace('start', 'end') : pullProp(!row);
  if (pull != null && !(inset && pullSide in inset)) put(pullSide, len(pull), literal(pull));
  const l = take('layout');
  // a layout's padding, top, end, bottom, start (the sheet writer says four that differ logically, to-code's sheetOf
  // paddingLines)
  const padding = (lay) => {
    const pad = lay.padding || {};
    if (!SIDES.some((s) => pad[s] !== undefined)) return;
    // (a side below 0 is written 0: its children say it, `inset`)
    // (a side the contract does not state is said, and the stated ones written each on its own: never a 0 taken for it)
    const bare = SIDES.filter((s) => pad[s] == null);
    if (bare.length) {
      for (const s of bare) lack(`layout.padding.${s}`, 'not recorded');
      for (const s of SIDES) if (pad[s] != null) put(PADDING[s], len(belowZero(pad[s], below) ? 0 : pad[s]), literal(pad[s]) ? NOTE : undefined);
      return;
    }
    const four = SIDES.map((s) => len(belowZero(pad[s], below) ? 0 : pad[s]));
    put('padding', four[0] === four[2] && four[1] === four[3] ? (four[0] === four[1] ? four[0] : `${four[0]} ${four[1]}`) : four.join(' '), SIDES.some((s) => literal(pad[s])) ? NOTE : undefined);
  };
  if (l && holds && l.direction === 'grid') {
    // Figma's grid layout is a CSS grid (figma-handoff: GRID is display: grid), each track as Figma's GridTrackSize defines
    // it: FIXED its px, FLEX a share with no content minimum, minmax(0, <n>fr) (probed: a FLEX track keeps none, so a wide
    // layer overflows its column rather than widening it, figma-fact:grid-flex-track-grows-with-content; the bare <n>fr
    // Figma's page likens it to is minmax(auto, <n>fr), css-grid-1 §7.2.4), HUG fit-content(100%)
    // (developers.figma.com/docs/plugins/api/GridTrackSize). A list the
    // design does not state whole (no sizes, a count they do not match, a FLEX track with no factor, which Figma's page
    // calls optional and gives no default for, a type it does not name) is never filled in: not written, said. Its gaps
    // as the two longhands (css-align-3 §8.1), so each is read back on its own.
    const g = l.grid || {};
    put('display', root && (e.width === undefined || e.width === 'hug') ? 'inline-grid' : 'grid');
    for (const [k, count, prop] of [['columnSizes', g.columns, 'grid-template-columns'], ['rowSizes', g.rows, 'grid-template-rows']]) {
      const xs = g[k];
      const track = (t) => (t.type === 'FIXED' && typeof t.value === 'number' ? len(t.value) : t.type === 'FLEX' && typeof t.value === 'number' ? `minmax(0, ${t.value}fr)` : t.type === 'HUG' ? 'fit-content(100%)' : undefined);
      if (Array.isArray(xs) && xs.length && xs.length === count && xs.every((t) => t && track(t))) put(prop, xs.map(track).join(' '), xs.some((t) => t.type === 'FIXED' && literal(t.value)) ? NOTE : undefined);
      else lack(`layout.grid.${k}`, `${!Array.isArray(xs) || !xs.length ? 'none recorded' : xs.length !== count ? `${xs.length} sizes for ${count} tracks` : 'a track whose size the design does not state'}`);
    }
    // (a gap below 0, which no CSS gap says, css-align-3 §8.1: said, never written)
    for (const [k, prop] of [['rowGap', 'row-gap'], ['columnGap', 'column-gap']]) if (g[k] !== undefined) { if (belowZero(g[k], below)) unread.push(`layout.grid.${k} (below 0: no CSS gap says it)`); else put(prop, len(g[k]), literal(g[k])); }
    // (an auto layout's gap, which names no axis of a grid: said, never taken for one of the two)
    for (const k of ['gap', 'crossGap']) if (l[k] !== undefined) unread.push(`layout.${k} (on a grid, whose gaps are layout.grid.rowGap and layout.grid.columnGap)`);
    // (the areas as CSS names them, css-grid-1 §7.3)
    if (g.gridTemplateAreas !== undefined) put('grid-template-areas', g.gridTemplateAreas);
    // items placed by their order, row by row, are CSS's own grid-auto-flow: row (Figma's typings, gridItemsPositioning, name
    // it so); each keeps the lines of the cell it is recorded in, so a span falls where Figma put it. A grid that adds rows
    // by itself: no source states the size it gives one, so grid-auto-rows is said, never written
    if (g.gridItemsPositioning === 'ROW_AUTO_FLOW') put('grid-auto-flow', 'row');
    else if (g.gridItemsPositioning !== undefined && g.gridItemsPositioning !== 'MANUAL') unread.push(`layout.grid.gridItemsPositioning (${g.gridItemsPositioning}: no CSS named for it)`);
    if (g.gridAutoTracks === 'ROWS') lack('layout.grid.gridAutoTracks', 'the size of a row it adds is not recorded');
    else if (g.gridAutoTracks !== undefined && g.gridAutoTracks !== 'NONE') unread.push(`layout.grid.gridAutoTracks (${g.gridAutoTracks}: no CSS named for it)`);
    padding(l);
    if (l.firstOnTop) unread.push('layout.firstOnTop');
  } else if (l && holds) {
    // an outer box that hugs sits in its line as a word does (figma-handoff: a hugging button is inline-flex)
    put('display', root && (e.width === undefined || e.width === 'hug') ? 'inline-flex' : 'flex');
    if (isRow(l.direction) || isColumn(l.direction)) put('flex-direction', l.direction);
    else lack('layout.direction', l.direction === undefined ? 'not recorded' : `${l.direction}, which is neither row nor column`);
    if (l.wrap) put('flex-wrap', 'wrap');
    // spaced between, Figma sets the gap aside (its auto spacing); CSS would add it to the space
    // a gap below 0 CSS cannot say: each child after the first pulls back by it (`pull`, rules.mjs)
    if (l.gap !== undefined && l.align !== 'space-between' && !belowZero(l.gap, below)) put('gap', len(l.gap), literal(l.gap));
    // wrapped lines spread apart (mdn-data align-content, space-between): the free space alone stands between them, as Figma respects the gap
    // between lines only at AUTO (@figma/plugin-typings, counterAxisAlignContent)
    const lines = l.counterAxisAlignContent, spread = !!l.wrap && lines === 'SPACE_BETWEEN';
    if (spread) put('align-content', 'space-between');
    else if (lines !== undefined && lines !== 'AUTO') unread.push(`layout.counterAxisAlignContent (${lines}${l.wrap ? ': no CSS named for it' : ' on a layout that does not wrap'})`);
    if (l.crossGap !== undefined && !spread) put(isColumn(l.direction) ? 'column-gap' : 'row-gap', len(l.crossGap), literal(l.crossGap));
    padding(l);
    // (css-align-3: justify-content takes no baseline, align-items no distribution of the free space; a word its axis
    // does not take, or no CSS names, is said)
    for (const [k, p, not] of [['align', 'justify-content', /^baseline$/], ['crossAlign', 'align-items', /^space-/]]) {
      const v = alignToCss(l[k]);
      if (v && !not.test(v)) put(p, v); else if (l[k] != null) unread.push(`layout.${k} (${l[k]}: no ${p} says it)`);
    }
    if (l.firstOnTop) unread.push('layout.firstOnTop');
  }
  // a root with no auto layout is a box all the same: a custom element is inline by default, 0 wide, so a part
  // centred at 50% of it lands at its start
  else if (root) put('display', e.width === undefined || e.width === 'hug' ? 'inline-block' : 'block');
  // a frame with no auto layout keeps the padding bound on it (derive's element-level `padding`, a cross glyph's frame bound
  // at its start and end): each bound side said by its logical longhand, two of one axis by that axis's shorthand, the
  // sides the design does not bind unwritten; written as declarations, so a placer's hook on them reads as any other's.
  // It moves nothing: the frame's size is its own (border-box, to-code's reset) and its layers are placed from its padding
  // edge (CSS 2.2 §10.1), as Figma keeps the padding of a frame with no layout and places nothing by it
  const ownPad = take('padding');
  if (ownPad && typeof ownPad === 'object') {
    for (const [axis, a, b] of [['block', 'top', 'bottom'], ['inline', 'start', 'end']]) {
      if (ownPad[a] !== undefined && ownPad[b] !== undefined) put(`padding-${axis}`, ownPad[a] === ownPad[b] ? len(ownPad[a]) : `${len(ownPad[a])} ${len(ownPad[b])}`, literal(ownPad[a]) || literal(ownPad[b]));
      else for (const [k, edge] of [[a, 'start'], [b, 'end']]) if (ownPad[k] !== undefined) put(`padding-${axis}-${edge}`, len(ownPad[k]), literal(ownPad[k]));
    }
  }

  // a ratio Figma holds the layer to (mdn-data aspect-ratio: auto || <ratio>, width over height). A size on one axis beside a side
  // that fills is what the ratio gave at the width drawn, so it is left to the ratio, which CSS applies only to a side
  // with no size of its own
  const ratio = take('targetAspectRatio'), ratioed = !!ratio && [ratio.x, ratio.y].every((n) => typeof n === 'number' && n > 0);
  if (ratioed) put('aspect-ratio', `${+ratio.x.toFixed(6)} / ${+ratio.y.toFixed(6)}`);
  else if (ratio != null) lack('targetAspectRatio', 'one side of the ratio not recorded');
  const stretchesCapped = () => {
    if (!up) return false;
    if (startsAcross(up)) return true;
    const at = up.layout.crossAlign, given = givenHeight(up, above);
    if (given === false) unread.push(`maxHeight (a fill capped in a row that hugs and aligns it ${at}: CSS stretches it from the start, so where the cap holds it short it stands there)`);
    else if (given === null) unread.push(`maxHeight (a fill capped in a row that aligns it ${at} and whose height the contract does not give: written 100% of the row, which is the part's own content where nothing gives the row one)`);
    return given === false;
  };
  // fill, hug or a size: hug is the box's own, fill grows along the parent's flow or stretches across it
  for (const [k, prop, along] of [['width', 'inline-size', row], ['height', 'block-size', !row]]) {
    const v = take(k);
    if (ratioed && typeof v === 'number' && e[k === 'width' ? 'height' : 'width'] === 'fill') {
      // (still never shrunk along the flow; a placed component's own size gives way to the ratio)
      if (e.kind === 'instance') put(prop, 'auto');
      if (along && flow && !root && !leavesFlow(e.position) && !e.absolute) put('flex', 'none');
      continue;
    }
    // a layer of a grid (`grid`: its parent lays out in one) sits in its cell: a fill is the cell's whole size; a hug its
    // content's, fit-content, which no stretch widens; a size its own. No flex item's sizing: a grid
    // item takes none (css-flexbox-1 §7 applies to flex items only)
    if (grid && !root && !leavesFlow(e.position) && !e.absolute) {
      if (v === 'hug') put(prop, 'fit-content');
      // (a fill is 100% of its grid area, css-grid-1 §6.2, on every kind: normal does not stretch a box with a preferred
      // aspect ratio, an svg or img, css-align-3 §6.1, and a placed component's own size gives way to it)
      else if (v === 'fill') put(prop, '100%');
      else if (v !== undefined) put(prop, size(v), literal(v));
      continue;
    }
    // an outer box that hugs keeps its own width where a parent would stretch it
    if (v === 'hug' && root && k === 'width' && l && holds) put('inline-size', 'fit-content');
    // a placed component that hugs takes its own main's size, never one the main's sheet gives it to fill or fixes
    // (down as across: a list's item that hugs, its main 56 high at those props, is as high as what it holds)
    if (v === 'hug' && !root && e.kind === 'instance') { put(prop, 'fit-content'); if (along) put('flex', 'none'); }
    // a part in its parent's flow that hugs or has a size along it keeps that size: Figma never shrinks one to make
    // room (an overfull column lets it overflow), nor grows it, where CSS's flex-shrink: 1 would squeeze it, to 0 for one
    // that clips or holds nothing of a size of its own
    const keeps = along && flow && !root && !leavesFlow(e.position) && !e.absolute && v !== undefined && v !== 'fill';
    if (v === 'hug' && keeps && e.kind !== 'instance') put('flex', 'none');
    if (v === undefined || v === 'hug') continue;
    // filled across and capped (a dialog's panel to 556): stretched, the cap would pin it to the start, so it takes
    // the full size instead and sits where its parent aligns it, as Figma has it
    // (down, 100% is nothing in a row its content sizes, browser-fact:percent-height-resolves: there it is stretched (figma-fact:fill-across-hug-stretches), and
    // wherever the row aligns at the start, where the cap would pin it anyway; `up` and `above` say which, givenHeight)
    // (along, its share and no more: Figma's fill does not grow to what it holds, a state layer 40 tall holding 44, so
    // CSS's automatic minimum, min-width: auto (css-flexbox-1 §4.5), is set to 0, unless the part has a minimum of its own,
    // or its parent wraps: there the content size is where a line breaks, and at 0 no item would ever wrap)
    if (v === 'fill') { if (root) continue; if (along) { put('flex', '1 1 0'); if (!wrap && e[k === 'width' ? 'minWidth' : 'minHeight'] === undefined) put(`min-${prop}`, '0'); } else if (e[k === 'width' ? 'maxWidth' : 'maxHeight'] !== undefined && !(k === 'height' && stretchesCapped())) put(prop, '100%'); else { put('align-self', 'stretch'); if (e.kind === 'instance') put(prop, 'auto'); } continue; }
    put(prop, size(v), literal(v));
    // a size below its padding on that axis, which a library's frame on Figma's legacy auto layout keeps
    // (figma-fact:fixed-size-clamped-to-padding: an overflow frame 0.001 tall in 4 of padding), takes up only its size
    // in its parent's flow: CSS's box cannot be smaller than its padding, so its far margin gives the excess back
    const pad = l && l.padding, ends = k === 'width' ? [pad?.start, pad?.end] : [pad?.top, pad?.bottom];
    const zero = (p) => p === undefined || belowZero(p, below); // (a side below 0, a number or a token, is written 0 and read 0)
    const over = typeof v === 'number' && ends.every((p) => zero(p) || typeof p === 'number') ? ends.reduce((a, p) => a + (zero(p) ? 0 : Math.max(0, p)), 0) - v : 0;
    // (where its parent's padding below 0 falls on the same margin, `inset`, the two add up: calc(-(over) + inset))
    const far = k === 'width' ? 'margin-inline-end' : 'margin-block-end', iv = inset && inset[far];
    if (over > 0 && !root && !leavesFlow(e.position) && !e.absolute) put(far, iv ? `calc(-${len(+over.toFixed(6))} + ${len(iv)})` : `-${len(+over.toFixed(6))}`, MADE.clipped);
    // (another library's instance drawn open holds only placed layers, so its automatic minimum is 0: along the flow it
    // keeps its size, as Figma's fixed size does, never shrunk to make room; layers.mjs openForeign marks it `foreign`)
    if (keeps) put('flex', 'none');
    else if (along && e.foreign) put('flex-shrink', '0');
  }
  // how far it gives way where its row or column is short of room (css-flexbox-1 §7.2), a number from 0, said in the one
  // `flex` its size gives it (none is 0 0 auto, nothing said the initial 0 1 auto: §7.1.1), never a longhand beside it,
  // which a variant writing `flex` alone would set back
  const shrink = take('flexShrink');
  if (shrink !== undefined && !(typeof shrink === 'number' && shrink >= 0 && takes('flex-shrink', shrink))) unread.push(`flexShrink (${shrink}: no number from 0, which CSS's flex-shrink takes)`);
  else if (shrink !== undefined) {
    const i = decls.findIndex(([p]) => p === 'flex' || p === 'flex-shrink'), had = i >= 0 && decls[i][0] === 'flex' ? decls[i][1] : '';
    if (i >= 0) decls.splice(i, 1);
    put('flex', had.startsWith('1 ') ? `1 ${shrink} 0` : shrink === shrinkGiven('hug') ? (had || '0 0 auto') : `0 ${shrink} auto`);
  }
  // its cell in the grid it sits in: the lines it starts at (Figma's 0-based anchors, CSS's lines counted from 1) and,
  // spanning more than one track, the span (css-grid-1 §8.3), on the layer's own rule, its markup order left as the
  // reading order (code-standard rule 2); aligned in it where the design aligns it (Figma's MIN, CENTER, MAX: start,
  // center, end). A line or span the cell does not state is not written, said. AUTO (left out by the walk) places a layer
  // with a size of its own at its cell's start and a filling one across it, as CSS's normal does (probed,
  // figma-fact:grid-auto-align-hug-at-start; css-align-3 §6.1): nothing written
  const cell = take('cell');
  if (cell && grid) {
    const line = (at, span) => (typeof at === 'number' && typeof span === 'number' ? (span > 1 ? `${at + 1} / span ${span}` : String(at + 1)) : undefined);
    for (const [prop, at, span, k] of [['grid-row', cell.row, cell.rowSpan, 'row'], ['grid-column', cell.column, cell.columnSpan, 'column']]) {
      if (line(at, span)) put(prop, line(at, span)); else lack(`cell.${k}`, 'its line or span not recorded');
    }
    const SELF = { MIN: 'start', CENTER: 'center', MAX: 'end' };
    for (const [k, prop] of [['alignX', 'justify-self'], ['alignY', 'align-self']]) {
      if (SELF[cell[k]]) put(prop, SELF[cell[k]]);
      else if (cell[k] !== undefined) unread.push(`cell.${k} (${cell[k]}: no CSS self-alignment named for it)`);
    }
  } else if (cell) unread.push('cell (its parent lays out no grid)');
  for (const [k, prop] of [['minWidth', 'min-inline-size'], ['minHeight', 'min-block-size'], ['maxWidth', 'max-inline-size'], ['maxHeight', 'max-block-size']]) {
    const v = take(k);
    if (v !== undefined) put(prop, size(v), literal(v));
  }

  // its fills, bottom up as Figma lists them, as CSS's background layers (rules.mjs fillCss): a colour with no variable
  // written as itself, said so; a name its token's
  const bg0 = take('background'), solid = (f) => (f && typeof f === 'object' && f.type === 'SOLID' ? f : null);
  // (a fill an instance clears, `none` (rules.mjs CLEARED): none drawn over its component's)
  if (bg0 === CLEARED) put('background', 'none');
  const bg = bg0 === CLEARED ? undefined : bg0;
  // (a colour style is Figma's name for the colour beside it, which background or color writes: nothing of its own)
  done.add('fillStyle');
  // (a text's colour runs: each its own span's colour, which to-code writes there (runCuts), never the text's)
  done.add('colorRanges'); done.add('styledTextSegments');
  // (a vector the markup draws as an SVG of its paths, to-code vectorSvgOf: its fill the path's, inherited by it, none
  // where it has none, as SVG paints black by default; its fill rule beside it, written only where Figma records one, so
  // NONE, an open path's, reads back as none written; rules.mjs vectorAsSvg)
  if (vector && solid(bg)) { const f = fillCss(bg, {}, (c) => (raw(c) ? c : names.token(c))); unpainted(f.unread); put('fill', f.value ?? 'none', raw(bg.color) ? NOTE : undefined); }
  if (vector) { if (!solid(bg)) put('fill', bg === undefined ? 'none' : raw(bg) ? bg : names.token(bg), raw(bg) ? NOTE : undefined); const rule = ((e.paths || [])[0] || {}).windingRule; if (rule === 'EVENODD' || rule === 'NONZERO') put('fill-rule', rule.toLowerCase()); }
  const fill = vector ? { value: undefined, unread: [] } : fillCss(bg, { w: e.width, h: e.height }, (f) => (raw(f) || repeating(f) ? f : names.token(f)));
  // (a repeating gradient is a layer as it is: fillCss wraps a string over another paint as the one colour it takes it for)
  for (const f of [].concat(bg ?? []).filter(repeating)) if (fill.value) fill.value = fill.value.replaceAll(`linear-gradient(${f}, ${f})`, f);
  put('background', fill.value, [].concat(bg ?? []).some((f) => raw(f) || repeating(f) || (solid(f) && raw(f.color)) || (f && Array.isArray(f.stops) && f.stops.some((st) => raw(st.color)))) ? NOTE : undefined);
  if (fill.blend) put('background-blend-mode', fill.blend);
  unpainted(fill.unread);
  const color0 = take('color'), color = Array.isArray(color0) && color0.length === 1 && solid(color0[0]) ? color0[0] : color0;
  // (a colour with no variable written as itself, as a fill's is: never as a token of its name)
  // (a paint named by its type, `GRADIENT_RADIAL`, `IMAGE:FILL`, is no colour's name)
  const paint = typeof color === 'string' ? /^(GRADIENT_|IMAGE(:|$)|VIDEO$|PATTERN$|EMOJI$)/.test(color) : color && typeof color === 'object' && !solid(color);
  if (typeof color === 'string' && !paint) put('color', raw(color) ? color : names.token(color), raw(color) ? NOTE : undefined);
  // a text's fills stacked (an opaque one under a translucent token): its fills as background layers (fillCss), the one
  // writer of fills, clipped to the glyphs, the text itself clear (browser-fact:background-clip-text-unprefixed); read
  // back as the list by from-code's fillsFromCss
  // (one solid paint held with its blend or opacity: the colour alone, its blend said, as a text's one fill has none under it)
  else if (solid(color)) { const f = fillCss(color, {}, (c) => (raw(c) ? c : names.token(c))); unpainted(f.unread, 'color'); if (f.value) put('color', f.value, raw(color.color) ? NOTE : undefined); }
  else if (paint && (bg !== undefined || (e.kind && e.kind !== 'text' && !Array.isArray(color)))) unread.push(`color (a paint that is no one colour, ${bg !== undefined ? 'over a background of its own' : 'on a part that is no text'})`);
  else if (Array.isArray(color) && !color.length) unread.push('color (no paint at all: CSS gives a text its parent\'s colour where none is written)');
  else if (paint) {
    const f = fillCss(color, { w: e.width, h: e.height }, (c) => (raw(c) ? c : names.token(c)));
    unpainted(f.unread, 'color');
    if (f.value) { put('background', f.value, [].concat(color).some((c) => raw(c) || (c && Array.isArray(c.stops) && c.stops.some((st) => raw(st.color)))) ? NOTE : undefined); if (f.blend) put('background-blend-mode', f.blend); put('background-clip', 'text'); put('color', 'transparent'); }
  }

  // (a vector's corners rounded vertex by vertex drawn in its paths below, the sides cut back and joined by an arc:
  // rules.mjs roundPaths; where they cannot be, or no clip or mask draws the paths, both said unread there)
  const vertexRadii = take('vertexRadii'), rounded = vertexRadii && e.paths !== undefined ? roundPaths(e.paths, vertexRadii) : null;
  const corner = (r) => (cssCorner(r) ? r.trim() : len(r, true));
  const radius = take('radius'), corners4 = Array.isArray(radius) ? radius.map(corner) : null;
  let cornersDrawn = false;
  if (radius === 'mixed') { /* said with the paths below */ } else if (corners4 && corners4.includes(undefined)) { if (!radius.some(unnamed)) lack('radius', 'a corner whose radius is not recorded'); }
  // (a corner of two radii, `a / b`: the four across, then the four down)
  else if (corners4) put('border-radius', radius.some((r) => cssCorner(r) && r.includes('/')) ? [0, 1].map((i) => radius.map((r, j) => (cssCorner(r) ? r.split('/')[i] ?? r : corners4[j]).trim()).join(' ')).join(' / ') : corners4.join(' '), radius.some(literal) ? NOTE : undefined);
  else if (radius !== undefined) put('border-radius', corner(radius), literal(radius));
  // a corner's shape other than round (css-borders-4, corner-shape; smoothing is Figma's own, below)
  const cut4 = take('cornerShape');
  if (['bevel', 'scoop', 'notch', 'square'].includes(cut4)) put('corner-shape', cut4);
  else if (cut4 !== undefined && cut4 !== 'round') unread.push(`cornerShape (${cut4}: no CSS keyword named for it)`);
  const shape = take('shape');
  if (shape === 'ellipse') put('border-radius', '50%');
  // an arc (part of an ellipse, a ring where it is hollow) as a mask: a conic sweep from Figma's start (0 at the x axis,
  // clockwise, as CSS's conic turns from the top, so 90 more) and, hollow, a radial cut at the inner ratio, intersected
  // (Figma's ArcData, developers.figma.com/docs/plugins/api/ArcData; read back by from-code)
  const arc = take('arc');
  const unsaidArc = arc ? ['start', 'end', 'inner'].filter((k) => typeof arc[k] !== 'number') : [];
  for (const k of unsaidArc) lack(`arc.${k}`, 'not recorded');
  if (arc && !unsaidArc.length) {
    const turn = (a) => +((((a % 360) + 360) % 360).toFixed(2));
    const sweep = turn(arc.end - arc.start) || 360, inner = +(100 * arc.inner).toFixed(2);
    put('mask', [`conic-gradient(from ${turn(arc.start + 90)}deg, #000 ${sweep}deg, #0000 0)`, ...(inner > 0 ? [`radial-gradient(closest-side, #0000 ${inner}%, #000 ${inner}%)`] : [])].join(', '));
    if (inner > 0) put('mask-composite', 'intersect');
  }

  // a vector's own outline as a clip of its box (rules.mjs pathsToCss): its fill drawn in the shape Figma draws; an open
  // path, or several, no clip says (unread)
  // (a clip is in fixed pixels: only on a vector drawn at its own size on both axes, and with no stroke or shadow the clip
  // would cut; elsewhere its box stays and the paths are said unread)
  const paths0 = take('paths'), paths = rounded || paths0;
  // (an SVG's own: its paths are the markup's, rounded there, to-markup)
  if (vector) cornersDrawn = !!rounded;
  else if (paths !== undefined) {
    const sized = ['width', 'height'].every((k) => e[k] === undefined || typeof e[k] === 'number') && !['horizontal', 'vertical'].some((k) => /^(scale|stretch)$/.test((e.constraints || {})[k] || ''));
    const painted = (e.border && e.border !== CLEARED) || (e.shadow && e.shadow !== CLEARED);
    const clip = sized && !painted ? pathsToCss(paths) : null;
    // (what no one clip says, several paths, a rule of none or a vector that scales, a mask of them stretched over the
    // box says, at the vector's own size: rules.mjs pathsToMask; not beside an arc's mask)
    const mask = !clip && !painted && !arc ? pathsToMask(paths, e.width, e.height) : null;
    if (clip) put('clip-path', clip);
    else if (mask) { put('mask', `${mask} 0 0 / 100% 100% no-repeat`); }
    cornersDrawn = !!rounded && !!(clip || mask);
    if (!clip && !mask) unread.push(`paths (${painted ? 'a clip would cut its stroke or shadow' : 'an open path, or one in a box of no set size'})`);
  }
  if (vertexRadii && !cornersDrawn) unread.push('vertexRadii (corners no arc in a clip or mask draws)');
  if (radius === 'mixed' && !cornersDrawn) lack('radius', 'mixed corners, unrecorded');

  // a stroke in the channel that takes the room Figma's takes (code-standard rule 63)
  // a stroke with no paint draws nothing, whatever its weight
  const b = take('border');
  // (its `strokeStyle`, as `fillStyle` above: Figma's name for the colour beside it, which the stroke's own writes)
  // (a path or a box alike: its one weight is still written)
  if (b?.variableWidthStrokeProperties && b.variableWidthStrokeProperties !== 'none') unread.push('border.variableWidthStrokeProperties (a width that changes along the stroke, which no CSS or SVG property states)');
  const rings = [], before = [], after = [];
  let ringNote; // why the box-shadow holds a value and no token
  // a gradient stroke: box-shadow and outline paint one colour, so its one channel is border-image over a border, which
  // takes room as a stroke Figma puts in the layout does, all round at one width with square corners (border-image draws
  // no rounded corner, CSS Backgrounds 3 §6); any other gradient stroke is said, not painted one colour
  // (on a vector drawn as an SVG, its stroke the path's, centred on it as Figma draws this one (rules.mjs vectorAsSvg):
  // its colour, width, ends and dashes, inherited by the path; none where it has none, as an ancestor's would reach it)
  if (vector) {
    if (!b || b === CLEARED) put('stroke', 'none');
    else {
      put('stroke', raw(b.color) ? b.color : names.token(b.color), raw(b.color) ? NOTE : undefined);
      // (its weight as recorded: none recorded, none written and said, never 1 taken for it)
      if (b.width == null) lack('border', 'a stroke whose weight the contract does not record');
      else put('stroke-width', len(b.width, true), literal(b.width));
      if (b.cap === 'round' || b.cap === 'square') put('stroke-linecap', b.cap);
      // (Figma's NONE is SVG's butt, its default: nothing written)
      else if (b.cap && b.cap !== 'none') unread.push(`border.cap (${b.cap}: no SVG line cap draws it)`);
      if (b.join === 'round' || b.join === 'bevel') put('stroke-linejoin', b.join);
      // (Figma's MITER is SVG's default: nothing written)
      else if (b.join && b.join !== 'miter') unread.push(`border.join (${b.join}: no one SVG line join draws it)`);
      // (Figma's miter limit is SVG's own ratio, miter length over stroke width (@figma/plugin-typings, strokeMiterLimit; SVG 2
      // §13.5.5, where a negative one is invalid): the number as it is, inherited by the path)
      if (typeof b.strokeMiterLimit === 'number' && b.strokeMiterLimit >= 0) put('stroke-miterlimit', String(+b.strokeMiterLimit.toFixed(6)));
      else if (b.strokeMiterLimit != null) unread.push(`border.strokeMiterLimit (${b.strokeMiterLimit}: no miter limit SVG takes)`);
      if (Array.isArray(b.dash) && b.dash.length) put('stroke-dasharray', b.dash.map((x) => len(x, true)).join(' '), b.dash.some(literal) ? NOTE : undefined);
      else if (b.dash) lack('border.dash', 'no pattern recorded');
    }
  }
  // an angular gradient stroke: a conic ring on the part's ::after where the caller draws one (rules.mjs angularRingCss),
  // else said; a list of paints any other stroke channel would take for one colour, said too
  const angular = vector || !b || b === CLEARED ? null : angularRingCss(e);
  const listed = !vector && b && b !== CLEARED && Array.isArray(b.color);
  if (angular && angular.after && pseudo) after.push(...angular.after.map(([p, v]) => [p, v, ringMade(p, v)]));
  else if (angular) unpainted(angular.unread || ['border (an angular gradient stroke on a part whose ::after is not its own)'], 'border');
  else if (listed) unread.push('border (a list of stroke paints, which no one CSS stroke channel draws)');
  const ch = vector || angular || listed ? null : strokeChannel(e);
  // how a box's stroke turns its corners, where that shows: a square corner whose stroke reaches outside it
  // (figma-fact:ring-stroke-corner-grows). ROUND is a quarter circle of the reach, which Chrome's outline draws round any
  // corner not square and never round a square one (browser-fact:outline-zero-radius-stays-square), so the box's is
  // written all but square; its box-shadow stays square there, and an outline's corner is each browser's own (CSS UI 4, https://drafts.csswg.org/css-ui-4/#outline-props). BEVEL is a straight cut, which
  // only corner-shape draws, not in every browser (https://developer.mozilla.org/docs/Web/CSS/corner-shape): said
  if (ch && b.join && b.join !== 'miter' && (b.align || 'inside') !== 'inside' && ch !== 'line' && shape !== 'ellipse') {
    const corners = Array.isArray(radius) ? radius : [radius ?? 0], square = corners.every((r) => r === 0);
    if (b.join === 'round' && square && ch === 'outline') put('border-radius', '0.01px', MADE.round);
    else if (!corners.every((r) => typeof r === 'number' && r > 0)) unread.push(`border.join (${b.join}: ${b.join === 'round' ? 'drawn only by a solid outline on a box square at every corner' : 'no CSS every browser has draws it'})`);
  }
  // its miter limit, which no CSS box takes: a box's corner is a right angle, its miter 1 / sin(45deg), the root of 2, as long
  // as its stroke is wide (SVG 2 §13.5.5), so a limit of that or more leaves it the miter CSS draws and one below cuts it to a
  // bevel, said where it shows; an outline of its own paths turns at angles no box has, so there it is always said
  if ((ch || angular) && b.strokeMiterLimit != null && (!b.join || b.join === 'miter' || b.join === 'mixed') && ch !== 'line' && shape !== 'ellipse') {
    const square = !(Array.isArray(radius) ? radius : [radius ?? 0]).every((r) => typeof r === 'number' && r > 0);
    if (paths0 !== undefined || (square && (b.align || 'inside') !== 'inside' && !(b.strokeMiterLimit >= Math.SQRT2))) unread.push(`border.strokeMiterLimit (${b.strokeMiterLimit}: only an SVG's stroke has a miter limit)`);
  }
  const hue = (v) => (raw(v) ? v : typeof v === 'string' ? names.token(v) : undefined), bySide = !!ch && ch !== 'gradient' && sided(b.color);
  // (a colour per side: a drawn side whose colour nothing names is said, that side alone not drawn)
  const hues = bySide ? SIDES.map((s) => hue(b.color[s])) : null, c = !ch || ch === 'gradient' ? undefined : bySide ? hues.find((x) => x !== undefined) : raw(b.color) ? b.color : names.token(b.color);
  // (a gradient recorded by its kind alone)
  if (ch === 'gradient' && typeof b.color === 'string') lack('border', `a ${b.color.toLowerCase().replace(/_/g, ' ')} stroke recorded without its stops`);
  else if (ch === 'gradient') {
    const g = gradientStroke(e, (f) => (raw(f) ? f : names.token(f)));
    if (!g.value) unpainted(g.unread, 'border');
    else if (gradientShape(e)) { put('border', `${len(Array.isArray(b.width) ? b.width[0] : b.width, true)} solid transparent`, literal(Array.isArray(b.width) ? b.width[0] : b.width)); put('border-image', `${g.value} 1`); }
    else unread.push('border (a gradient stroke off the layout, on some sides or round corners: border-image is the one CSS channel that paints a gradient edge, and it takes room and draws no rounded corner)');
  }
  // (a side drawn whose weight nothing records: said, never drawn at a width taken for it)
  else if (ch && strokeWidths(b).some((x, i) => x == null && (b.sides ? !!b.sides[SIDES[i]] : true))) lack('border', 'a stroke whose weight the contract does not record');
  // (one whose colour has no name is drawn by no channel: never a ring that takes the shadow beside it down)
  else if (ch && c === undefined) { if (!unnamed(b.color)) lack('border', bySide ? 'no side\'s colour named' : `its colour ${b.color}, no token named`); }
  else if (ch) {
    // (which channel is strokeChannel's; the widths as it reads them)
    const widths = strokeWidths(b);
    const on = SIDES.map((s, i) => (b.sides ? !!b.sides[s] : widths[i] !== 0) && widths[i] !== 0);
    const w = (i) => len(widths[i], true) ?? (b.sides && typeof b.sides[SIDES[i]] === 'number' ? len(b.sides[SIDES[i]], true) : undefined);
    // (a width that is a number, no token bound to it, and what is worked out from one)
    const plain = (i) => (typeof widths[i] === 'string' ? undefined : literal(widths[i] ?? (b.sides && b.sides[SIDES[i]]))), made = (i, why) => (plain(i) ? why : undefined);
    const align = b.align || 'inside';
    if (bySide) SIDES.forEach((s, i) => { if (on[i] && hues[i] === undefined) { on[i] = false; if (!unnamed(b.color[s])) lack(`border.color.${s}`, b.color[s] == null ? 'not recorded' : 'no colour CSS or a token names'); } });
    const of = (i) => (hues ? hues[i] : c), bare = (i) => raw(bySide ? b.color[SIDES[i]] : b.color) || !!plain(i);
    const ring = (i, ...list) => { rings.push(...list); if (bare(i)) ringNote = NOTE; };
    // a line style of CSS's own (mdn-data border-style; outline-style takes the same words): on a border or an outline as it
    // is; a ring or a side drawn as a box-shadow has no style, so it is said
    const styled = ['double', 'groove', 'ridge', 'inset', 'outset'].includes(b.borderStyle) ? b.borderStyle : null;
    if (b.borderStyle !== undefined && b.borderStyle !== 'solid' && (!styled || !['border', 'line', 'outline'].includes(ch))) unread.push(`border.borderStyle (${b.borderStyle}: ${styled ? 'a stroke drawn as a shadow or dashed has no such style' : 'no style named for it'})`);
    // a dashed stroke all round, one width: an outline dashed, pulled in as far as the stroke's alignment puts it (an inset
    // shadow cannot dash); CSS sets no dash's length, so the pattern is the browser's (the user's ruling, 2026-11-17)
    const dash = !!b.dash && (!Array.isArray(b.dash) || b.dash.length > 0);
    // (a line dashes that one edge: a border dashes as it is)
    if (dash && ch === 'sides') unread.push('border.dash (on some sides: CSS dashes a whole outline only)');
    if (ch === 'dashed') { put('outline', `${w(0)} dashed ${c}`, bare(0) ? NOTE : undefined); put('outline-offset', align === 'inside' ? `calc(-1 * ${w(0)})` : align === 'center' ? `calc(${w(0)} / -2)` : '0', align === 'inside' ? made(0, MADE.inward) : align === 'center' ? made(0, MADE.halfway) : undefined); }
    else if (ch === 'line') {
      const li = Math.max(0, on.findIndex(Boolean)), lw = w(li), c = of(li);
      put(e.width === 0 ? 'border-left' : 'border-top', `${lw} ${styled || (dash ? 'dashed' : 'solid')} ${c}`, bare(li) ? NOTE : undefined);
      // a square cap runs the stroke half its weight past each end: the edge's box shadowed that far along the line each
      // way (from-code reads the pair back as the cap); a round end no border draws (a dashed line's cap shapes its
      // dashes, the browser's pattern)
      if (b.cap === 'square' && !dash) ring(li, ...['-2', '2'].map((d) => (e.width === 0 ? `0 calc(${lw} / ${d}) 0 0 ${c}` : `calc(${lw} / ${d}) 0 0 0 ${c}`)));
      else if (b.cap === 'round' && !dash) unread.push('border.cap (round: no border draws a round end)');
    }
    else if (ch === 'border') {
      // (start and end as the inline axis's, border-inline-start and -end (CSS Logical 1 §6.3, https://drafts.csswg.org/css-logical-1/#border-width;
      // Baseline widely available since 2024-03-20, web-features logical-properties), as a placed part's insets and the
      // padding are written: in a right-to-left box each flips with the others, so the border every inset is measured
      // inside is the one on its own side (borderBox); left to right, the same as border-left and border-right)
      SIDES.forEach((s, i) => { if (on[i]) put(`border-${{ top: 'top', end: 'inline-end', bottom: 'bottom', start: 'inline-start' }[s]}`, `${w(i)} ${styled || (dash ? 'dashed' : 'solid')} ${of(i)}`, bare(i) ? NOTE : undefined); });
    } else if (ch !== 'sides') {
      // all round, one width: one ring, inward, outward or across the edge
      // (a ring drawn as a box-shadow has a transparent outline of its width beside it, where the shadow lands: forced
      // colours drop shadows and paint outlines, so the edge the design relies on stays; read back as no ring, a clear
      // outline drawing nothing (knowledge/code/figma-handoff.md, States the design lacks))
      const forced = (offset, why) => { put('outline', `${w(0)} solid transparent`, made(0, MADE.forced)); put('outline-offset', offset, made(0, why)); };
      if (ch === 'inset') { ring(0, `inset 0 0 0 ${w(0)} ${c}`); forced(`calc(-1 * ${w(0)})`, MADE.inward); }
      // centred at a width not whole: an inset ring and an outer one, half each, as an outline's width Chrome snaps to
      // whole px (1.49 drawn 1) while a shadow's spread it paints as written (from-code centreRing reads the pair back)
      else if (ch === 'split') { ring(0, `inset 0 0 0 calc(${w(0)} / 2) ${c}`, `0 0 0 calc(${w(0)} / 2) ${c}`); forced(`calc(${w(0)} / -2)`, MADE.halfway); }
      // beside an effect style, an outside ring is one of box-shadow's layers, first, as parity reads it
      else if (ch === 'shadow') { ring(0, `0 0 0 ${w(0)} ${c}`); forced('0'); }
      else { put('outline', `${w(0)} ${styled || 'solid'} ${c}`, bare(0) ? NOTE : undefined); put('outline-offset', align === 'center' ? `calc(${w(0)} / -2)` : '0', align === 'center' ? made(0, MADE.halfway) : undefined); }
    } else {
      // some sides: one offset shadow per side, inset for an inside stroke, outside the box otherwise
      // an inset shadow shifted toward the box's middle draws that edge inside it; an outer one, shifted out, outside
      const inset = align === 'inside';
      const neg = (v) => (/^[\d.]/.test(v) ? `-${v}` : `calc(-1 * ${v})`);
      // (its start and end by the direction's sign, as a shadow's offset is physical: alongInline)
      const IN = { top: (v) => `0 ${v}`, end: (v) => `${alongInline(v, -1)} 0`, bottom: (v) => `0 ${neg(v)}`, start: (v) => `${alongInline(v)} 0` };
      const OUT = { top: (v) => `0 ${neg(v)}`, end: (v) => `${alongInline(v)} 0`, bottom: (v) => `0 ${v}`, start: (v) => `${alongInline(v, -1)} 0` };
      SIDES.forEach((s, i) => { if (on[i]) ring(i, `${inset ? 'inset ' : ''}${(inset ? IN : OUT)[s](w(i))} 0 0 ${of(i)}`); });
      if (align === 'center') unread.push('border (a centre stroke on some sides only, which no CSS property draws)');
    }
  }
  const shadow = take('shadow');
  // (a shadow an instance clears, `none` (rules.mjs CLEARED): none drawn, unless a ring is)
  // (the property that draws it: a text's glyphs', a vector's outline, or the box's; none takes another's list)
  const shades = e.kind === 'text' ? 'text-shadow' : e.kind === 'graphic' && (vector || paths0) ? 'filter' : 'box-shadow', boxed = shades === 'box-shadow';
  // (a token nothing names is a fact not recorded: said, and that layer alone not drawn)
  const named = (v, what) => { const t = names.token(v); if (t !== undefined && !/\bundefined\b/.test(t)) return t; if (!unnamed(v)) lack('shadow', v == null ? `its ${what} not recorded` : `its ${what} ${v}, no token named`); };
  if (shadow === CLEARED && !(boxed && rings.length)) put(shades, 'none');
  if (shadow === 'literal') lack('shadow', 'an effect with no style');
  else if (typeof shadow === 'string' && shadow !== CLEARED) {
    if (!boxed) lack('shadow', `the style ${shadow}, a box-shadow list ${shades} does not take, its layers not held`);
    else { const t = named(shadow, 'style'); if (t) rings.push(t); }
  }
  // an effect with no style whose values the snapshot records (derive's `{ layers }`): each shadow a box-shadow layer in
  // the order Figma lists them, inset for an inner one, its offset, blur and spread in px (code-standard rule 54), its
  // colour a token where a variable binds it; a blur as its filter (below); any other layer no box-shadow draws, said
  else if (shadow && typeof shadow === 'object' && Array.isArray(shadow.layers)) {
    // (a part a variable binds by its token, never as a number)
    // (and one not recorded is a gap, never 0)
    const n = (v, what) => (typeof v !== 'number' ? named(v, what) : v ? `${+v.toFixed(2)}px` : '0');
    const half = (v) => { if (typeof v === 'number') return `${blurOf(v)}px`; const t = named(v, 'blur'); return t && `calc(${t} / 2)`; };
    // (top first, as box-shadow paints: the contract keeps Figma's order, bottom first; values.mjs shadowOrder)
    // a blur: a layer blur as filter: blur(), a background blur as backdrop-filter: blur() (to-code writes it behind its
    // feature test, code-standard rule 68), each at half Figma's radius: Figma's radius is effectively twice CSS blur()'s
    // standard deviation, and its own Dev Mode halves it (forum.figma.com/t/81631, Figma support, 2024-07-30); one of a
    // kind each, as one blur() in each property draws (a second, or a progressive one, a mask no blur() draws: said)
    let soft = null;
    const blurs = shadow.layers.filter((l) => l.type === 'LAYER_BLUR' || l.type === 'BACKGROUND_BLUR');
    for (const [type, prop] of [['LAYER_BLUR', 'filter'], ['BACKGROUND_BLUR', 'backdrop-filter']]) {
      const of = blurs.filter((l) => l.type === type);
      if (of.length === 1 && !of[0].blurType) { const b = half(of[0].blur); if (b && prop === shades) soft = `blur(${b})`; else if (b) put(prop, `blur(${b})`, literal(of[0].blur)); }
      else if (of.length) unread.push(`shadow (${of.some((l) => l.blurType) ? `a ${String(of.find((l) => l.blurType).blurType).toLowerCase()} ${type === 'LAYER_BLUR' ? 'layer' : 'background'} blur, a mask no blur() draws` : `${of.length} ${type === 'LAYER_BLUR' ? 'layer' : 'background'} blurs, where one blur() draws one`})`);
    }
    // a blend other than NORMAL no box-shadow layer carries (CSS Backgrounds 3, https://www.w3.org/TR/css-backgrounds-3/#box-shadow):
    // where the caller draws a ::before (`pseudo`), the blended layers, one mode, top of Figma's list, the box drawing no
    // border, go to that ::before over the box, its own box-shadow under mix-blend-mode, which blends the whole element
    // (Compositing 1, https://www.w3.org/TR/compositing-1/#mix-blend-mode); from-code reads them back off it
    const casts = shadow.layers.filter((l) => l.type === 'DROP_SHADOW' || l.type === 'INNER_SHADOW');
    const blendOf = (l) => (l.blendMode && l.blendMode !== 'NORMAL' ? l.blendMode : null);
    const k = casts.findIndex(blendOf), modes = new Set(casts.map(blendOf).filter(Boolean));
    const lifted = boxed && pseudo && k >= 0 && modes.size === 1 && casts.slice(k).every(blendOf) && !e.border ? new Set(casts.slice(k)) : null;
    // text-shadow reads its lengths as box-shadow does, the blur whole, the first on top (CSS Text Decoration 4,
    // https://www.w3.org/TR/css-text-decor-4/#text-shadow-property); that draft adds a spread and an inset, and the
    // property MDN documents takes two or three lengths and no inset (https://developer.mozilla.org/en-US/docs/Web/CSS/text-shadow).
    // drop-shadow() reads them so too, save the third, the standard deviation (Filter Effects 1,
    // https://www.w3.org/TR/filter-effects-1/#funcdef-filter-drop-shadow), which is half box-shadow's blur radius (CSS
    // Backgrounds 3, https://www.w3.org/TR/css-backgrounds-3/#shadow-blur); no spread, no inset, one shadow each, so
    // several are chained, the top one first, before the layer's own blur, which blurs them with it
    const top = [], drawn = [], own = (l) => ([l.x, l.y, l.blur, l.spread].some(literal) || raw(l.color) ? NOTE : undefined);
    let topNote, drawnNote;
    for (const l of shadowOrder(shadow.layers)) {
      if (l.type === 'LAYER_BLUR' || l.type === 'BACKGROUND_BLUR') continue;
      if (l.type !== 'DROP_SHADOW' && l.type !== 'INNER_SHADOW') { unread.push(`shadow (a ${String(l.type).toLowerCase().replace(/_/g, ' ')} layer, which no ${shades} draws)`); continue; }
      if (!boxed && l.type === 'INNER_SHADOW') { unread.push(`shadow (an inner shadow, which no ${shades} draws)`); continue; }
      const parts = [n(l.x, 'offset'), n(l.y, 'offset'), shades === 'filter' && l.blur ? half(l.blur) : n(l.blur, 'blur'), ...(boxed ? [n(l.spread, 'spread')] : []), raw(l.color) ? l.color : named(l.color, 'colour')];
      if (parts.includes(undefined)) continue;
      // (an inner shadow is an edge drawn inside the box, on the side its offset leaves: it turns with the box, where a drop
      // shadow falls from one light whatever the text's direction)
      if (boxed && l.type === 'INNER_SHADOW' && !/^-?0(px)?$/.test(parts[0])) parts[0] = alongInline(parts[0]);
      if (!boxed && l.spread) unread.push(`shadow (its spread ${l.spread}, which no ${shades} takes)`);
      if (own(l)) { if (!boxed) drawnNote = NOTE; else if (lifted && lifted.has(l)) topNote = NOTE; else ringNote = NOTE; }
      (!boxed ? drawn : lifted && lifted.has(l) ? top : rings).push(`${l.type === 'INNER_SHADOW' ? 'inset ' : ''}${parts.join(' ')}`);
      // (shown behind the layer too, Figma's showShadowBehindNode (plugin typings, DropShadowEffect: "behind translucent or
      // transparent pixels within the node's geometry"): an outer box-shadow "is clipped inside the border-box of the
      // element" (CSS Backgrounds 3, https://www.w3.org/TR/css-backgrounds-3/#shadow-shape), so it is said where the fill
      // may be seen through; a text-shadow is not clipped (CSS Text Decoration 3, https://www.w3.org/TR/css-text-decor-3/#text-shadow-property))
      const hides = !boxed || l.type !== 'DROP_SHADOW' || l.showShadowBehindNode !== true || fillsHide([].concat(bg ?? []), (name) => (Object.hasOwn(alphas, name) ? alphas[name] : undefined));
      if (!hides) unread.push(`shadow.showShadowBehindNode (true: a box-shadow is clipped inside the border box, ${hides === false ? 'so none shows behind a see-through fill' : `and whether its fill hides that is not known: the alpha of ${JSON.stringify(bg)} does not resolve in every theme`})`);
      if (lifted && lifted.has(l)) continue;
      // (a layer blended other than NORMAL, Figma's default (snapshot 0.135.0): no box-shadow layer carries a blend mode
      // (CSS Backgrounds 3, https://www.w3.org/TR/css-backgrounds-3/#box-shadow) and mix-blend-mode blends the whole
      // element (Compositing 1, https://www.w3.org/TR/compositing-1/#mix-blend-mode): drawn, its blend said, never dropped)
      if (l.blendMode && l.blendMode !== 'NORMAL') unread.push(`shadow.blendMode (${String(l.blendMode).toLowerCase()}: no ${shades} layer carries a blend mode)`);
    }
    if (shades === 'text-shadow' && drawn.length) put(shades, drawn.join(', '), drawnNote);
    if (shades === 'filter' && (drawn.length || soft)) put(shades, [...drawn.map((d) => `drop-shadow(${d})`), ...(soft ? [soft] : [])].join(' '), drawnNote || (soft && blurs.some((l) => l.type === 'LAYER_BLUR' && literal(l.blur)) ? NOTE : undefined));
    if (shades === 'filter' && drawn.length > 1) unread.push(`shadow (${drawn.length} drop shadows: chained, each is drawn of the ones before it too)`);
    if (top.length) before.push(['content', '""'], ['position', 'absolute'], ['inset', '0'], ['border-radius', 'inherit'], ['box-shadow', top.join(', '), topNote], ['mix-blend-mode', blendToCss([...modes][0]).toLowerCase()], ['pointer-events', 'none']);
    if (top.length && blendDoubt([...modes][0])) unread.push(`shadow.blendMode (${blendDoubt([...modes][0])})`);
  }
  if (rings.length) put('box-shadow', rings.join(', '), ringNote);
  if ((before.length || after.length) && !leavesFlow(e.position) && e.position !== 'sticky' && !e.absolute) put('position', 'relative');

  // CSS's other filter functions, before the blur or drop shadow the effects draw on the same property
  const tint = take('filter');
  if (tint !== undefined) {
    const i = decls.findIndex(([p]) => p === 'filter'), had = i >= 0 && decls[i][1] !== 'none' ? decls[i][1] : null, why = had ? decls[i][2] : undefined;
    if (i >= 0) decls.splice(i, 1);
    if (had && tint !== CLEARED) unread.push('filter (its order among the blur and drop shadows beside it: not recorded, written before them)');
    put('filter', tint === CLEARED ? had || CLEARED : [tint, had].filter(Boolean).join(' '), why);
  }
  // motion, as CSS says it; an animation's keyframes are no field of the contract
  for (const k of ['transition', 'animation']) { const v = take(k); if (v !== undefined) put(k, v); }
  if (e.animation !== undefined && e.animation !== CLEARED) lack('animation', 'its @keyframes not recorded');

  const opacity = take('opacity');
  if (opacity !== undefined) put('opacity', typeof opacity === 'string' ? names.token(opacity) : String(opacity), literal(opacity));
  // (a clip, or one an instance stops where its component clips: UNCLIPPED, rules.mjs, over the component's `hidden`)
  const overflow = take('overflow');
  // a frame its content scrolls in (Figma's overflowDirection): auto on that axis, the other cut as the frame cuts it. CSS
  // lets no axis stay open beside one that scrolls (CSS Overflow 3, https://www.w3.org/TR/css-overflow-3/#overflow-control:
  // visible computes to auto there), so a frame that does not clip is said
  const scrolls = take('overflowDirection'), across = { HORIZONTAL: 'auto hidden', VERTICAL: 'hidden auto', BOTH: 'auto' }[scrolls];
  if (across) { put('overflow', across); if (scrolls !== 'BOTH' && overflow !== 'hidden') unread.push(`overflow (open on the axis it does not scroll, ${scrolls}: CSS cuts both where one scrolls)`); }
  else if (overflow === 'hidden' || overflow === UNCLIPPED) put('overflow', overflow);
  if (scrolls !== undefined && scrolls !== 'NONE' && !across) unread.push(`overflowDirection (${scrolls}: no CSS named for it)`);
  // (set back on an instance, `none`: no blend of its own, so none written, and its component's unset by the caller)
  const blend = take('blend');
  if (blend && blend !== CLEARED) {
    put('mix-blend-mode', blendToCss(blend));
    if (blendDoubt(blend)) unread.push(`blend (${blendDoubt(blend)})`);
  }
  // Figma's NORMAL on a layer composites what it holds as one group, where PASS_THROUGH (which the contract leaves out)
  // lets each child blend with what is under it: CSS's isolation (Compositing 1, https://www.w3.org/TR/compositing-1/#isolation).
  // The mode beside it hands an instance's own blend back to normal
  if (blend === 'normal') put('isolation', 'isolate');
  const rotation = take('rotation');
  // Figma's rotation turns counter-clockwise on screen (figma-fact:rotation-direction; the Plugin API: atan2(-m10, m00), y down) and CSS's rotate
  // clockwise: the same turn is its negative. (Figma turns about the layer's top-left, CSS about its centre: a limit)
  if (rotation) put('rotate', `${-rotation}deg`);
  // a mirror: its own property, as rotate is, so neither undoes the other
  // a layer scaled as a whole (Figma's scaleFactor): its size here is the scaled one already, so scale would leave the
  // room the unscaled box takes and zoom would grow that size again: neither is written, and it is said, but of an icon that is
  // one glyph (`picture`), a drawing its box scales
  const scaled = take('scaleFactor');
  // (and carried raw, for from-code to read back: rules.mjs FIGMA_SCALE)
  if (typeof scaled === 'number') put(FIGMA_SCALE, String(scaled));
  if (scaled !== undefined && !picture) unread.push(`scaleFactor (${scaled}: ${SCALE_UNDRAWN})`);
  const flip = take('flip');
  if (flip === 'x' || flip === 'y') put('scale', flip === 'x' ? '-1 1' : '1 -1');
  if (take('mask')) unread.push('mask');
  // corner smoothing is a design-only finish (rules.mjs): the radius alone draws the corner, so none is written, and none is
  // unread either: capabilities.json says it figma-only, a field the design keeps
  take('smoothing');

  // the pointer over it, the CSS value as the contract holds it (css-ui-4 §5.1.1)
  const cursor = take('cursor');
  if (cursor !== undefined) { if (takes('cursor', cursor)) put('cursor', cursor); else unread.push(`cursor (${cursor}: no value of CSS's cursor)`); }

  // the anchor a positioned part is placed by, the CSS value as the contract holds it (css-anchor-position-1)
  const anchor = take('positionAnchor');
  if (anchor !== undefined) put('position-anchor', anchor);

  // a part out of its parent's flow, pinned as its constraints say (an edge, both edges, or the centre)
  const position = take('position'), cons = take('constraints'), unplaced = take('placeUnrecorded'), at = take('absolute'), out = position === 'fixed' ? 'fixed' : 'absolute';
  // (a part placed at a point here no tree records in its variant's frame, derive's placeUnrecorded: out of the flow, at
  // no inset, and said, never a point guessed)
  // (sticky stays in the flow and sticks at the top edge, the one place Figma's does, "Sticky (stops at top edge)", in a
  // frame that scrolls vertically (https://help.figma.com/hc/en-us/articles/360039818734): CSS's top inset of 0, held
  // to its parent's box as Figma's is, and never moved on a side left auto (css-position-3 §3.4,
  // https://www.w3.org/TR/css-position-3/#stickypos-insets). It is held to the nearest scroll container, which a box that
  // clips by `hidden` is too (css-overflow-3 §3, https://www.w3.org/TR/css-overflow-3/#overflow-properties): said there)
  if (position === 'sticky') { put('position', 'sticky'); put('inset-block-start', '0'); if (box && box.caught) unread.push(`position (sticky inside ${box.caught}, which clips and does not scroll: CSS sticks it to that box, not to the frame that scrolls)`); if (at) unread.push('absolute (a point on a part that is in the flow)'); }
  else if (unplaced) { put('position', out); lack('absolute', 'placeUnrecorded: no tree records its point here, so no inset is written'); }
  // (out of the flow with neither constraints nor a point recorded: out of the flow at no inset, and said, never centred
  // as a guess; no-guess row 91)
  else if ((leavesFlow(position) || at) && !cons && !at) { put('position', out); lack('constraints', 'none recorded, nor a point: no inset is written'); }
  else if (leavesFlow(position) || at) {
    put('position', out);
    // (Figma holds a fixed child to its frame (@figma/plugin-typings, numberOfFixedChildren), CSS to the viewport
    // (css-position-3 §2.1) unless an ancestor contains it: its parent says `contain: layout`, which makes it the containing
    // block of its fixed parts (css-contain-1 §3.1, https://www.w3.org/TR/css-contain-1/#containment-layout), and what scrolls
    // there goes in a box beside it (to-code.mjs scrollBoxes). `box.scrolls`: a frame that scrolls and takes no such box (a
    // slot, whose content is the caller's; a numbered copy; a field's box), where the part scrolls with what it holds)
    if (position === 'fixed' && box && box.scrolls) unread.push('position (fixed in a frame that scrolls and whose markup holds no box for what scrolls: it scrolls with the rest there)');
    // with no constraints recorded, pinned at its point: the walk leaves out MIN on both axes, Figma's default, and records
    // any other (snapshot plugin code.js, `constraints`, 0.61.0 on), so none recorded is MIN/MIN stated by omission
    const c = cons || { horizontal: 'min', vertical: 'min' };
    const shift = [];
    // the parent's border on each side, where its stroke is one (css.mjs borderBox): CSS places the part from inside it, its
    // padding box (CSS 2.2 §10.1, https://www.w3.org/TR/CSS22/visudet.html#containing-block-details: "the containing block
    // is formed by the padding edge of the ancestor"), Figma from the frame's outer edge (its x and y the node's
    // relativeTransform in its parent, https://developers.figma.com/docs/plugins/api/properties/nodes-relativetransform/;
    // an inside stroke is drawn within the frame's bounds and moves no child out of an auto layout, figma-fact:stroke-room-own-inside-only),
    // so each inset takes its side's border off. A side whose width is a token, or not whole px, which Chrome snaps as a
    // border width to the device's pixels (css-values-4, https://drafts.csswg.org/css-values-4/#snap-a-length-as-a-border-width),
    // has no number to take off: nothing is, and that is said
    const bd = (box && box.border) || {}, edge = (x) => (x in bd ? bd[x] : 0), wholePx = (v) => typeof v === 'number' && v % 1 === 0;
    for (const [to, near, far, o, f, size, k, sides] of [[c.horizontal, 'inset-inline-start', 'inset-inline-end', at?.x, at?.end, 'inline-size', 'width', ['start', 'end']], [c.vertical, 'inset-block-start', 'inset-block-end', at?.y, at?.bottom, 'block-size', 'height', ['top', 'bottom']]]) {
      let [b0, b1] = sides.map(edge);
      if (to !== 'scale' && !(wholePx(b0) && wholePx(b1))) { unread.push(`absolute (its parent's border on the ${k === 'width' ? 'inline' : 'block'} axis is a token or not whole px: not taken off the insets here, which CSS measures inside it)`); b0 = b1 = 0; }
      // (an offset the pin needs and the contract does not record: that inset is not written, and said, never 0 or the
      // middle taken for it; toolkit-standard §D 15)
      const [onear, ofar] = k === 'width' ? ['x', 'end'] : ['y', 'bottom'];
      // (centred, its centre is known by both offsets, or by the near one with its own size and its parent's: with neither,
      // it is the far offset that is missing, never the middle taken for it)
      const sized = typeof e[k] === 'number' && box && typeof box[k] === 'number';
      const lost = [...(o === undefined && to !== 'max' ? [onear] : []), ...(f === undefined && (to === 'max' || to === 'stretch' || (to === 'center' && o !== undefined && !sized)) ? [ofar] : [])];
      // (a share of its parent needs the part's own size too; one that is no number, a hug, is CSS's limit, below)
      if (to === 'scale' && e[k] === undefined) { lack(k, 'none recorded: no share of its parent is written for it'); if (!lost.length) { shift.push('0'); continue; } }
      for (const x of lost) lack(`absolute.${x}`, 'none recorded: no inset is written for it');
      // (the design's own offset, or that less the border it is measured inside)
      const from = (v, b) => (literal(v - b) ? (b ? MADE.overBorder : NOTE) : undefined);
      if (lost.length) { shift.push('0'); if (to === 'stretch') { if (o !== undefined) put(near, len(o - b0), from(o, b0)); if (f !== undefined) put(far, len(f - b1), from(f, b1)); } continue; }
      const off = len((o ?? 0) - b0), offFar = f !== undefined ? len(f - b1) : null;
      // (on the inline axis by its direction's sign, as its inset is logical and translate physical: rules.mjs CENTRE_SHIFT)
      shift.push(to === 'center' ? (k === 'width' ? CENTRE_SHIFT : '-50%') : '0');
      // centred keeps the distance of its centre from the parent's middle rounded to whole px, as Figma moves it when the
      // parent takes another size (figma-fact:centre-follows-rounded-middle; a card's text 112 tall at 134 in a 379 main,
      // -16 in an 80 instance, where calc(50% + 0.5px) put it at -15.5): centreInset, its distance from its near offset,
      // its own size and the parent's, that of its edges (derive.cjs writes both) else the parent's number, its own size
      // where it states none the parent's less both edges. Where neither size is known, its distance from the exact
      // middle as its edges say it (a value indicator 52 off the track's middle): `calc(50% ± d)`, d half the near offset
      // less the far; else at the middle. (Both of the parent's outer box, as Figma measures: its middle, inside a border
      // the parent draws, is the padding box's half and half the two borders, less the near one; centreInset)
      if (to === 'center') {
        const edges = typeof o === 'number' && typeof f === 'number', given = typeof e[k] === 'number' ? e[k] : null;
        const whole = edges && given !== null ? o + given + f : box && typeof box[k] === 'number' ? box[k] : null, own = given ?? (edges && whole !== null ? whole - o - f : null);
        if (typeof o === 'number' && own !== null && whole !== null) put(near, centreInset(+(o + own / 2 - Math.round(whole / 2)).toFixed(2), len, b0, b1), MADE.centred);
        else { const d = +((typeof o === 'number' && typeof f === 'number' ? centreOffset(o, f) : 0) + (b1 - b0) / 2).toFixed(2); put(near, d ? `calc(50% ${d < 0 ? '-' : '+'} ${len(Math.abs(d))})` : '50%', d ? MADE.centred : undefined); }
      }
      else if (to === 'max') put(far, offFar, from(f, b1));
      // pinned to both edges, it takes its size from them
      else if (to === 'stretch') { put(near, off, from(o ?? 0, b0)); put(far, offFar, from(f, b1)); for (let i = decls.length - 1; i >= 0; i--) if (decls[i][0] === size) decls.splice(i, 1); if (e.kind === 'instance') put(size, 'auto'); }
      // scaled with its parent: CSS has no such constraint, and its synonym (rules.mjs SCALE) is a share of the parent,
      // its offset and its size each a percentage of the parent's size
      else if (to === 'scale') {
        // (of the parent's padding box, as CSS takes a percentage: its border, where its stroke is one, taken off the
        // whole and the offset, Figma's both from the outer edge)
        const bd = (box && box.border) || {}, side = (x) => (x in bd ? bd[x] : 0), [b0, b1] = k === 'width' ? [side('start'), side('end')] : [side('top'), side('bottom')];
        // (where the parent states no number, the size its own far edges give, x + w + end, as derive.cjs writes them for a
        // part scaled in such a parent; only where the caller gave the parent's box, its border known: none given, unread)
        const outer = !box ? null : typeof box[k] === 'number' ? box[k] : box.border && typeof o === 'number' && typeof f === 'number' && typeof e[k] === 'number' ? o + e[k] + f : null;
        const whole = typeof outer === 'number' && typeof b0 === 'number' && typeof b1 === 'number' ? outer - b0 - b1 : null, own = e[k];
        if (shareable(whole, o, own)) {
          const at = share(o - b0, whole), of = share(own, whole);
          put(near, at);
          for (let i = decls.length - 1; i >= 0; i--) if (decls[i][0] === size) decls.splice(i, 1);
          put(size, of);
        } else { unread.push(`constraints (scale: its parent's ${k} inside its border, its own or its offset is no number, so no share of it can be written)`); }
      }
      else put(near, off, from(o ?? 0, b0));
    }
    if (shift.some((x) => x !== '0')) put('translate', shift.join(' '));
  } else if (anchors) put('position', 'relative');

  const ts = take('typography'), own = typeOfValue(ts);
  // a text with no style, by its values (rules.mjs typeValue), written as values, never a var() no token defines; one
  // whose values the contract does not hold (an older snapshot's literal, or mixed) is said, as an unstyled effect is
  if (own) {
    if (own.family) put('font-family', familyToCss(own.family), TEXT_NOTE);
    put('font-size', len(own.size), TEXT_NOTE); put('line-height', leadingToCss(own.lineHeight) ?? len(own.lineHeight), own.lineHeight ? TEXT_NOTE : undefined); put('font-weight', String(own.cssWeight), TEXT_NOTE);
    if (own.italic) put('font-style', 'italic');
  }
  else if (ts === 'literal' || ts === 'mixed') lack('typography', `a text with ${ts === 'mixed' ? 'several styles' : 'no style'}, whose values the contract does not hold`);
  else if (looksLikeValue(ts)) unread.push(`typography (${ts}: values no form writes)`);
  // a text by its fields, where one is a token or a CSS function: each as its own property, a length by `size`
  else if (ts && typeof ts === 'object') {
    // (a field whose value can be words names its variable as { token }, as every writer states it (derive.cjs textBindings,
    // from-code-looks.mjs typeBound), so a family held as a plain string is that family's own name)
    const held = (v) => (v && typeof v === 'object' && typeof v.token === 'string' ? v.token : undefined);
    const fields = Object.entries(TYPE_FIELDS), numbers = fields.filter(([, f]) => !f.words);
    for (const [k, f] of fields) if (f.token && held(ts[k]) !== undefined) put(f.css, names.token(held(ts[k]))); else if (f.words && typeof ts[k] === 'string') put(f.css, f.write(ts[k]), TEXT_NOTE);
    for (const [k, f] of numbers) if (ts[k] != null && held(ts[k]) === undefined) { const v = f.write && f.write(ts[k]); put(f.css, v ?? size(ts[k]), (typeof ts[k] === 'number' || isShare(ts[k])) && v !== 'normal' ? TEXT_NOTE : undefined); }
    // (a field held in a form none of these reads: said, never dropped)
    for (const [k, f] of fields) if (ts[k] != null && (held(ts[k]) !== undefined ? !f.token : typeof ts[k] !== 'string' && (f.words || typeof ts[k] !== 'number'))) unread.push(`typography.${k} (${held(ts[k]) ?? JSON.stringify(ts[k])}: in no form a text's ${k} is read in)`);
    const axes = Object.entries(ts.variationSettings || {});
    for (const [a, v] of axes) if (typeof v !== 'number') lack(`typography.variationSettings.${a}`, 'no number recorded');
    if (axes.some(([, v]) => typeof v === 'number')) put('font-variation-settings', axes.filter(([, v]) => typeof v === 'number').map(([a, v]) => `"${a}" ${v}`).join(', '));
    if (ts.italic === true) put('font-style', 'italic');
    // (a style name's token holds a name no CSS property takes: its weight and slant are their own fields, and it is said)
    for (const k of Object.keys(ts)) if (!Object.hasOwn(TYPE_FIELDS, k) && k !== 'variationSettings' && !(k === 'italic' && ts[k] === true)) unread.push(`typography.${k} (${held(ts[k]) ?? (typeof ts[k] === 'string' ? ts[k] : JSON.stringify(ts[k]))}: not written from a text held by its fields)`);
  }
  else if (typeof ts === 'string') for (const [p, v] of names.textStyle(ts)) put(p, v);
  // spacing, case and decoration no style gives (derive.cjs says them only then)
  const said = take('letterSpacing');
  // (a number the snapshot spells as words, `0.16`, kept so where no style is said at all, is that many px, not a token)
  const ls = typeof said === 'string' && said !== '' && !isNaN(said) ? +said : said;
  if (ls !== undefined) { const share = spacingToCss(ls); put('letter-spacing', share ?? len(ls, true), share || literal(ls) ? TEXT_NOTE : undefined); }
  for (const [k, rows] of [['textCase', CASE_ROWS], ['textDecoration', DECORATION_ROWS]]) {
    const w = take(k), d = w && textToCss(rows, w);
    if (d) put(d[0], d[1]); else if (w && !UNCHANGED.includes(w)) unread.push(`${k} (${w}: no CSS writes it)`);
  }
  // the decoration's face, the indent, the wrap and the hanging punctuation (snapshot 0.114.0), each as the property that
  // holds it; a hanging list is the list's own marker position, which no property of one text element sets: said unwritten
  for (const [k, p, f] of [['textDecorationStyle', 'text-decoration-style', (v) => v], ['textDecorationOffset', 'text-underline-offset', (v) => v], ['textDecorationThickness', 'text-decoration-thickness', (v) => v],
    ['textDecorationColor', 'text-decoration-color', (v) => v], ['textDecorationSkipInk', 'text-decoration-skip-ink', (v) => (v === false ? 'none' : 'auto')], ['paragraphIndent', 'text-indent', (v) => (typeof v === 'string' ? names.token(v) : `${v}px`)],
    ['textWrapStyle', 'text-wrap-style', (v) => v], ['hangingPunctuation', 'hanging-punctuation', (v) => (v ? 'first' : undefined)]]) {
    const w = take(k); if (unnamed(w)) lack(k, NO_NAME); else if (w !== undefined && f(w) !== undefined) put(p, f(w));
  }
  // the space above the capitals and below the baseline taken off (mdn-data text-box: trim-both, its edges cap and
  // alphabetic); any other value is said
  const trim = take('leadingTrim');
  if (trim === 'CAP_HEIGHT') put('text-box', 'trim-both cap alphabetic');
  else if (trim !== undefined && trim !== 'NONE') unread.push(`leadingTrim (${trim}: no CSS named for it)`);
  // the font's own features (mdn-data font-feature-settings: <string> [ on | off ]): Figma names each tag in capitals, OpenType registers
  // it in four small letters by convention (https://learn.microsoft.com/en-us/typography/opentype/spec/featuretags), and CSS
  // matches a tag by its case (CSS Fonts 4, https://www.w3.org/TR/css-fonts-4/#font-feature-settings-prop: "a case-sensitive OpenType
  // feature tag")
  const features = take('openTypeFeatures');
  if (features && typeof features === 'object') { if (Object.keys(features).length) put('font-feature-settings', Object.entries(features).map(([tag, on]) => `"${tag.toLowerCase()}" ${on ? 'on' : 'off'}`).join(', ')); }
  else if (features !== undefined) unread.push(`openTypeFeatures (${features}: which characters take which is not one text's to say)`);
  // where a text links to: an element and its attribute, which no property sets
  const link = take('hyperlink');
  if (link) unread.push(link.type === 'NODE' ? 'hyperlink (to a layer of the design, which has no address)' : 'hyperlink (the markup\'s <a href>, which no property sets)');
  if (take('hangingList')) unread.push('hangingList (no CSS property of one text element holds a list\'s marker position)');
  // spacing between paragraphs on words that are one paragraph draws nothing: taken, nothing written (rules.mjs
  // oneParagraph); on words of several, no CSS spaces one element's lines, so it stays said unwritten
  if (oneParagraph(e)) for (const k of PARAGRAPH_SPACING) take(k);
  // words drawn one block per paragraph (`paragraphs`, rules.mjs splitsParagraphs: to-markup's data-paragraph) are a grid
  // of them, the spacing its row gap, where the design spaces them (from-code reads it back off the gap, which a grid
  // computes whatever its paragraphs); a list spacing that reaches here is a list's, which the markup draws no items of,
  // or a text's a walk before 0.138.0 said nothing of the list of: derive leaves out one on a text that holds no list
  else if (paragraphs) {
    put('display', 'grid');
    const g = take('paragraphSpacing');
    if (g != null) put('row-gap', len(g), literal(g));
    if (take('listSpacing') != null) unread.push('listSpacing (between the items of a list the markup does not draw, or of a text a walk before 0.138.0 says nothing of the list of)');
  }
  if (own) for (const [p, v] of UNSAID) if (!decls.some(([q]) => q === p)) put(p, v);
  // the alignment, start too: text-align is inherited, so one left out takes its host's (a <button> centres its
  // words), and the text reads as aligned where the design says it is not (2026-12-10: every label in a <button>)
  const align = take('textAlign');
  if (align) put('text-align', align);
  const lines = take('maxLines'), cut = take('truncate');
  // a text's white space is drawn as typed (a code block's newlines and indents), where CSS collapses it: words that
  // hold a newline, a tab or a run of spaces keep them (`words`: what a text bound to a property shows, its default)
  // (a single trailing newline is a gap: Figma's hug draws its empty last line, a browser under pre draws none)
  const kept = e.kind === 'text' && /[\n\t]| {2}/.test(typeof e.content === 'string' && !/^\{.+\}$/.test(e.content) ? e.content : words || '');
  // (one cut to a single line stays nowrap, which its ellipsis needs: its newlines are spaces there)
  if (lines === 1 && cut) { put('overflow', 'hidden'); put('white-space', 'nowrap'); put('text-overflow', 'ellipsis'); }
  // (one cut at its box with no count of lines, a fixed box: its overflow hidden behind an ellipsis, which the browser
  // draws only on one line, so a taller box's words are cut with none; rules.mjs linesFromCss reads it back so)
  else if (cut && !lines && e.kind === 'text' && typeof e.height === 'number' && !/^(width_and_height|height)$/.test(e.autoResize || '') && e.width !== 'hug') { put('overflow', 'hidden'); put('text-overflow', 'ellipsis'); }
  else if (lines > 1) { put('display', '-webkit-box'); put('-webkit-box-orient', 'vertical'); put('-webkit-line-clamp', String(lines)); put('overflow', 'hidden'); if (kept) put('white-space', 'pre-wrap'); }
  // a text that hugs its width grows on one line and never wraps (Figma's WIDTH_AND_HEIGHT); CSS's shrink-to-fit
  // would wrap it at the room it has, so it is said with nowrap (rules.mjs autoResizeOf), one the design sizes all the
  // same too (a text placed by scale in a frame with no auto layout keeps the size it measured)
  // (kept white space: pre where the text hugs, still never wrapping; pre-wrap where it wraps)
  // (one with a max width wraps there, as Figma draws it: a walk's WIDTH_AND_HEIGHT text at its max width, as many lines
  // tall as its words need; sized to its words within that max, so a parent shrinking to fit at less room, one centred out
  // of the flow, never wraps it narrower; rules.mjs reads max-content back as a hug)
  else if (e.kind === 'text' && (e.width === 'hug' || e.autoResize === 'width_and_height') && e.maxWidth !== undefined) {
    if (kept) put('white-space', 'pre-wrap');
    if (!decls.some(([q]) => q === 'inline-size')) put('inline-size', 'max-content');
  }
  else if (kept) put('white-space', e.width === 'hug' || e.autoResize === 'width_and_height' ? 'pre' : 'pre-wrap');
  else if (e.kind === 'text' && (e.width === 'hug' || e.autoResize === 'width_and_height')) put('white-space', 'nowrap');
  // a text that grows down to its words (Figma's HEIGHT) at a height the design states all the same (no auto layout
  // sizes it): that height, never cutting its words, its minimum the words' own (rules.mjs autoResizeOf reads it back)
  if (e.kind === 'text' && e.autoResize === 'height' && typeof e.height === 'number' && !lines && e.minHeight === undefined) put('min-block-size', 'fit-content');
  // where its words sit in a taller box: align-content on the text's own block box (CSS Box Alignment 3, block
  // containers), which from-code's alignedOf reads back; one cut to lines is a -webkit-box, which it does not align, so
  // said. (a text that grows to its words has no room to place them in: nothing is lost there)
  const va = take('verticalAlign');
  if (va !== undefined && !/^(width_and_height|height)$/.test(e.autoResize || '')) {
    if (lines > 1) unread.push('verticalAlign (a text cut to lines, set in a taller box)');
    else if (va === 'center' || va === 'end') put('align-content', va);
    else if (va !== 'start') unread.push(`verticalAlign (${va}: no CSS writes it)`);
  }

  // a part a boolean variable shows or hides per mode (contract `visible`): its display read through the custom property
  // the sheet declares that variable as per mode (`names.visibility`, to-code booleanDecls): none where it hides, the
  // guaranteed-invalid initial where it shows, so the fallback, the part's own display, applies (CSS Variables 1 §2.2,
  // §3). Its own display is the one written above, else its element's (to-markup: a div for a box or a slot, else a span;
  // a box drawn as a span inside a control is made a block by to-code all the same, which this declaration stands for); a placed
  // component's is its own sheet's, which no fallback here can say, so it stays unread, as one no mode axis sets is
  const vis = e.visible, lost = typeof vis === 'string' && names && names.visibilityLost ? names.visibilityLost(vis) : undefined;
  // (one whose value the snapshot does not hold is a missing fact, no limit of CSS)
  if (lost) { take('visible'); lack('visible', lost); }
  const visProp = typeof vis === 'string' && visibility ? visibility(vis) : undefined;
  if (visProp && e.kind !== 'instance') {
    take('visible');
    let i = -1; decls.forEach(([q], j) => { if (q === 'display') i = j; });
    const own = i >= 0 ? decls[i][1] : e.kind === 'container' || e.kind === 'slot' ? 'block' : 'inline';
    if (i >= 0) decls.splice(i, 1);
    put('display', `var(${visProp}, ${own})`);
  }

  // the way a text's lines run (css-writing-modes-4 §3.2). A vertical one turns every flow-relative property of the part and
  // of what it holds (css-logical-1), which this sheet writes for lines that run across: so on a text alone, and only
  // where none is written on it
  const mode = take('writingMode');
  if (mode !== undefined) {
    if (!takes('writing-mode', mode)) unread.push(`writingMode (${mode}: no value of CSS's writing-mode)`);
    else if (mode !== cssInitial('writing-mode') && (e.kind !== 'text' || decls.some(([p]) => /(^|-)(inline|block)(-|$)|^-webkit-box-orient$/.test(p)))) unread.push(`writingMode (${mode}: it would turn the sizes and sides written on the part, or what it holds)`);
    else put('writing-mode', mode);
  }

  // (another library's instance drawn open, layers.mjs openForeign: its key is who it is, the markup's to say, no style)
  for (const k of Object.keys(e)) if (!done.has(k) && !STRUCTURE.has(k) && !(k === 'key' && e.foreign)) unread.push(HELD_IN[k] ? `${k} (${HELD_IN[k]})` : k);
  return { decls, unread, ...(gaps.length && { unstated: { gaps, assisted: {} } }), ...(before.length && { before }), ...(after.length && { after }) };
}

/* The kinds that hold parts: a container, and a slot, which Figma draws as a frame holding its default contents. */
export const holds = (kind) => kind === 'container' || kind === 'slot';
