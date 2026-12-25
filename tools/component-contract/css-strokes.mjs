/* A layer's stroke as CSS: its widths by side, the box it takes, a gradient stroke, and the outline it is drawn as. Read by
   css.mjs, which hands these names on. */
import { unnamed, gradientCss, rawColour as raw } from './rules.mjs';

export const SIDES = ['top', 'end', 'bottom', 'start'];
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
export const gradientStroke = (e, colour) => {
  const b = e.border;
  return typeof b.color === 'object' ? gradientCss(b.color, { w: e.width, h: e.height }, (f) => (f == null ? undefined : colour(f))) : { unread: [`border (a ${b.color.toLowerCase().replace(/_/g, ' ')} stroke recorded without its stops)`] };
};
/* Whether a gradient stroke has the one shape border-image draws (CSS Backgrounds 3 §6, https://www.w3.org/TR/css-backgrounds-3/#border-images:
   it paints the border's room and clips no rounded corner): inside, in the layout, all round at one width, square, undashed. */
export const gradientShape = (e) => {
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
/* A stroke's colour by side, { top, end, bottom, start }: an object that is no paint (a paint has its `type`). */
export const sided = (c) => !!c && typeof c === 'object' && !Array.isArray(c) && c.type === undefined && SIDES.some((s) => s in c);
