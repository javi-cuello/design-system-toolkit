/* A layer's paints as CSS draws them, and each read back: fills, linear, radial and conic gradients, an angular
   gradient stroke's ring, and the blend words, a layer's and a paint's. Part of rules.mjs, which hands on every name here: import them from there. */
import { splitTop, parseGradient, COLOUR, radialOf, parseRadial } from '../parity/values.mjs';
import { stopPositions } from '../parity/schema.mjs';
import capabilities from './capabilities.json' with { type: 'json' };

/* A blend mode: Figma's (the snapshot's, lower case, color_dodge) is CSS's mix-blend-mode with a hyphen (color-dodge);
   normal draws none, as the walk records none. The modes the two name apart (linear_dodge is plus-lighter) are
   capabilities.json's: each row that gives a layer's one blendMode a mix-blend-mode of another name. */
/* What a capability says CSS writes, one { property: word } per row: a word alone is every property's it lists. */
export const cssNames = (c) => c.css.map((x) => x.property ?? x.experimental).filter(Boolean);
export const cssRows = (c) => (c.rows || []).map(([, , v]) => (v === null ? {} : typeof v === 'object' ? v : Object.fromEntries(cssNames(c).map((p) => [p, v]))));
const hyphened = (b) => String(b).toLowerCase().replace(/_/g, '-');
const BLENDS = capabilities.filter((c) => c.figma.length === 1 && c.figma[0].on === 'FRAME' && c.figma[0].field === 'blendMode')
  .flatMap((c) => c.rows.map(([mode], i) => [mode.toLowerCase(), cssRows(c)[i]['mix-blend-mode'], c.doubt])).filter(([f, w]) => w !== hyphened(f));
export const blendToCss = (b) => { const own = BLENDS.find(([f]) => f === String(b).toLowerCase()); return own ? own[1] : String(b).replace(/_/g, '-'); };
/* Why a blend's word is in doubt, its capability's own `doubt`; undefined where it has none. Which browsers draw it is not
   in the repo: no browser support data is kept. */
export const blendDoubt = (b) => { const w = blendToCss(b).toLowerCase(), doubt = BLENDS.find(([, c]) => c === w)?.[2]; return doubt && `${w}: ${doubt}; which browsers draw it is not known here, no browser support data is kept`; };
/* A paint's own blend, over the paints below it in its box: background-blend-mode, whose words are mix-blend-mode's less the two
   of its own (mdn-data: `<blend-mode>#` beside `<blend-mode> | plus-darker | plus-lighter`), which are the ones BLENDS holds. The
   word, or { why } where it has none. */
const paintBlend = (b) => { const w = blendToCss(b).toLowerCase(); return BLENDS.some(([, c]) => c === w) || w === 'pass-through' ? { why: `${String(b).toLowerCase()}: background-blend-mode has no ${w}` } : { word: w }; };
export const blendFromCss = (v) => { if (!v || v === 'normal') return undefined; const own = BLENDS.find(([, c]) => c === v); return own ? own[0] : String(v).replace(/-/g, '_'); };

/* A CSS number as the tokenizer reads one (CSS Syntax 3 §4.3.13, https://www.w3.org/TR/css-syntax-3/#consume-number):
   digits with an optional fraction, or a fraction alone, and an optional exponent. Chrome hands an authored length back in
   exponent form below 1e-4 (a 0.001 px frame Figma keeps for a layer it never sizes to 0, written 0.0000625rem, comes back
   from CSS.getMatchedStylesForNode as 6.25e-05rem, probed in Chrome 2026-12-11), so a reader of lengths takes this, never
   [\d.]+, which reads that one as no length (a size then read as hug). */
export const NUMBER = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
const STOP = new RegExp(`^(${NUMBER}%)?$`);

/* A fill as CSS paints it. Figma lists a layer's paints bottom up; CSS's background layers go top first, and only the
   bottom one may be a bare colour, so a colour above another layer is a gradient of that colour alone (the synonym
   capabilities.json names fill-multiple). An image is the project's, set as --image on the component; the sheet holds its place and its fit.
   A linear gradient: Figma's colour at a point (u, v) of the layer's unit square is t = a·u + b·v + c, the first row
   of the paint's transform; on a w×h box that runs along (a/w, b/h), so CSS's angle is atan2(a/w, −b/h), and CSS
   stretches its line corner to corner, so a stop at t falls at (t − t₀)/(t₁ − t₀) of it (parity's schema.mjs
   `gradient`, which measures it the same way). An axis-aligned one is the same on every box; a diagonal needs the
   box's size, unless it runs corner to corner (a corner keyword, the same on every box); otherwise, on a box whose
   size is not a fixed number (its content's, its parent's, a token's), it is not said.
   `colour(name)` says a stop's colour. Returns { value, unread: [why] }. */
export function gradientCss(g, box, colour) {
  // (a stop's place is the design's own fact: with none recorded, or no stops at all, there is nothing to write)
  if (g && (g.type === 'GRADIENT_LINEAR' || g.type === 'GRADIENT_RADIAL')) {
    if (!Array.isArray(g.stops) || !g.stops.length) return { unread: ['background (a gradient recorded without its stops)'] };
    if (!g.stops.every((st) => Number.isFinite(st.position))) return { unread: ['background (a gradient recorded without a stop\'s position)'] };
  }
  // a radial one: CSS's ellipse at its centre, each radius a percentage of the box's side along it (CSS Images 3 §3.2.1),
  // a stop at t of the way out at t of the ray, as Figma's runs from the centre to the ellipse
  if (g && g.type === 'GRADIENT_RADIAL') {
    const r = radialOf(g.transform);
    if (!r) return { unread: [`background (${Array.isArray(g.transform) ? 'a radial gradient turned off the box\'s axes: no CSS radial draws a turned ellipse' : NO_RADIAL})`] };
    if (stopLack(g, colour)) return { unread: [`background (${stopLack(g, colour)})`] };
    return { value: `radial-gradient(${r.rx}% ${r.ry}% at ${r.x}% ${r.y}%, ${g.stops.map((st) => `${colour(st.color)} ${+(st.position * 100).toFixed(2)}%`).join(', ')})`, unread: [] };
  }
  // an angular one: Figma sweeps clockwise from its second handle with its stops spread over the turn in the layer's
  // unit square (figma-fact:angular-gradient-sweep); CSS's conic rays are geometric (CSS Images 4 §3.3: "the unique ray
  // anchored at the center ... that passes through the given point"), so only on a square box, its transform a turn,
  // would a conic-gradient draw the same bands: fillCss writes that one, and none here (a stretched box would need the
  // conic drawn square and scaled); a diamond one no CSS gradient draws (four linear ramps meeting along the diagonals)
  if (g && g.type === 'GRADIENT_ANGULAR') return { unread: ['background (an angular gradient: Figma spreads its stops over the layer\'s unit square and CSS\'s conic over the box\'s own angles, so no conic-gradient is written)'] };
  if (g && g.type === 'GRADIENT_DIAMOND') return { unread: ['background (a diamond gradient, which no CSS gradient draws)'] };
  if (!g || g.type !== 'GRADIENT_LINEAR') return { unread: ['background (a gradient other than linear)'] };
  const [a, b, c] = Array.isArray(g.transform) ? g.transform[0] : [null, null, null];
  let deg;
  if (a === null) { if (g.angle % 90 !== 0) return { unread: [`background (${NO_TURN})`] }; deg = g.angle; }
  // (along an axis exactly, the same angle on any box; a handle near an axis, not on it, is a diagonal and takes the box's
  // sizes below, never snapped to the axis: no-guess row 89)
  else if (a === 0 || b === 0) deg = (Math.atan2(a, -b) * 180) / Math.PI;
  // isolines along a corner-to-corner diagonal on every box: CSS's corner keyword draws them so on any box (CSS
  // Images 3 §3.1.1: the line perpendicular to the diagonal through the other two corners); exactly so, never near it
  else if (Math.abs(a) === Math.abs(b)) deg = `to ${b < 0 ? 'top' : 'bottom'} ${a > 0 ? 'right' : 'left'}`;
  else if (box && typeof box.w === 'number' && typeof box.h === 'number' && box.w > 0 && box.h > 0) deg = (Math.atan2(a / box.w, -b / box.h) * 180) / Math.PI;
  else return { unread: ['background (a diagonal gradient on a box whose size is not a fixed number)'] };
  const corners = a === null ? [0, 1] : [c, a + c, b + c, a + b + c], t0 = Math.min(...corners), t1 = Math.max(...corners);
  const at = (p) => (a === null ? p : (p - t0) / (t1 - t0 || 1));
  const n = (x) => +x.toFixed(2);
  // a stop whose colour cannot be said leaves the gradient unwritten, and says which
  if (stopLack(g, colour)) return { unread: [`background (${stopLack(g, colour)})`] };
  return { value: `linear-gradient(${typeof deg === 'string' ? deg : `${n(((deg % 360) + 360) % 360)}deg`}, ${g.stops.map((st) => `${colour(st.color)} ${n(at(st.position) * 100)}%`).join(', ')})`, unread: [] };
}
// a clear one-pixel image: an image layer's place held until the project gives the image
export const CLEAR = 'url("data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAIBAAA=")';
/* The reasons a paint is not written that are a fact nothing records, not one CSS cannot say: css.mjs counts them apart. */
const NO_MODE = 'an image fill whose scale mode the snapshot does not record', NO_TURN = 'a diagonal gradient recorded without its transform', NO_RADIAL = 'a radial gradient recorded without its transform';
const NO_STOP = 'a gradient a stop of which names no colour', NO_RING = 'an angular gradient stroke recorded without its transform or stops', NO_SWEEP = 'an angular gradient recorded without its transform or stops', NO_COLOUR = 'a solid paint that names no colour';
export const NO_NAME = 'a variable the snapshot could not name';
export const UNRECORDED_PAINT = [NO_MODE, NO_NAME, NO_TURN, NO_RADIAL, NO_STOP, NO_RING, NO_SWEEP, NO_COLOUR];
/* A variable the snapshot kept by its id, having no name for it: no token to write (NO_NAME). */
export const unnamed = (f) => typeof f === 'string' && f.startsWith('VariableID:');
/* Why a gradient's stops cannot all be said: one with no colour, or one of a variable with no name; null where they can. */
const stopLack = (g, colour) => { const st = g.stops.find((x) => x.color == null || unnamed(x.color) || colour(x.color) == null); return !st ? null : unnamed(st.color) ? NO_NAME : NO_STOP; };
export function fillCss(fills, box, colour) {
  const layers = [], unread = [], blends = [];
  const list = [].concat(fills ?? []);
  list.forEach((paint, i) => {
    let f = paint, said = colour;
    // a paint held as an object for a fact its string cannot say: its blend, its opacity, an image's crop or filters
    if (f && typeof f === 'object') {
      const o = f.opacity;
      if (typeof o === 'number' && o < 1) said = (c) => { const v = colour(c); return v == null ? v : `color-mix(in srgb, ${v} ${+(o * 100).toFixed(2)}%, transparent)`; };
      else if (o != null && o !== 1) unread.push(`background (a paint's opacity ${o}: no share of it can be written)`);
      if (f.type === 'IMAGE') {
        if (typeof o === 'number' && o < 1) unread.push(`background (an image fill at opacity ${o}: no CSS background layer has an opacity)`);
        // (CSS filters a whole element, never one background layer: mdn-data has filter and no background-filter)
        if (f.filters) unread.push(`background (an image fill's filters, ${Object.keys(f.filters).join(', ')}: CSS filters the whole element, not one background layer)`);
        // (any other fact of it, its turn or its tile's scale, is no layer's here: said, never dropped)
        const rest = Object.keys(f).filter((k) => !['type', 'scaleMode', 'imageTransform', 'filters', 'blendMode', 'opacity'].includes(k));
        if (rest.length) unread.push(`background (an image fill's ${rest.join(', ')}: not written on its layer)`);
        f = f.scaleMode ? `IMAGE:${f.scaleMode}` : 'IMAGE';
      } else if (f.type === 'SOLID') {
        if (f.color == null) { unread.push(`background (${NO_COLOUR})`); return; }
        f = f.color;
      // (a paint type with no layer here, Figma's VIDEO or PATTERN or one it adds: said by its type, never read as a colour of that name)
      } else if (!Array.isArray(f.stops) && typeof f.type === 'string' && !f.type.startsWith('GRADIENT_')) { unread.push(`background (a ${f.type.toLowerCase().replace(/_/g, ' ')} paint)`); return; }
    }
    const had = layers.length;
    layerOf(f, i, said);
    if (layers.length === had) return;
    const mode = paint && typeof paint === 'object' && paint.blendMode && paint.blendMode !== 'NORMAL' ? paint.blendMode : null, b = mode && paintBlend(mode);
    // (the lowest paint blends in Figma with what is under the layer; a background blends with the box's own layers only:
    // Compositing 1, https://www.w3.org/TR/compositing-1/#background-blend-mode)
    if (mode && !had) unread.push(`background (a paint's blend ${mode.toLowerCase()} with nothing under it in its box: background-blend-mode blends the box's own layers only)`);
    else if (b && b.why) unread.push(`background (a paint's blend ${b.why})`);
    blends.unshift(had && b && b.word ? b.word : 'normal');
  });
  function layerOf(f, i, colour) {
    // an image fill: the image is the project's, set as --image on the component (an illustration's own asset); until it
    // is, a clear pixel holds its place. Sized as Figma fits it: FIT inside the box, FILL and CROP over it, TILE repeated
    if (typeof f === 'string' && f.startsWith('IMAGE')) {
      // (its scale mode as recorded; none recorded, no size taken for it: said, no-guess row 91)
      const how = f.split(':')[1];
      if (!how) { unread.push(`background (${NO_MODE})`); return; }
      // (Figma's FILL is CSS's cover, FIT contain, TILE a repeat; a crop, placed by a transform the snapshot does not
      // record, and any other mode, no size of CSS's said for it: refused, said; no-guess review)
      const size = { FILL: 'center / cover no-repeat', FIT: 'center / contain no-repeat', TILE: 'repeat' }[how];
      if (!size) { unread.push(`background (an image fill at ${how}, which no CSS size draws as recorded)`); return; }
      layers.unshift(`var(--image, ${CLEAR}) ${size}`);
      return;
    }
    // a paint the snapshot names by its type (a radial, angular or diamond gradient, a video, a pattern) or a variable
    // it could not resolve is no colour to say
    if (typeof f === 'string' && /^(GRADIENT_|VIDEO|PATTERN|EMOJI|VariableID:)/.test(f)) { unread.push(`background (${unnamed(f) ? NO_NAME : `a ${f.toLowerCase().replace(/_/g, ' ')} paint`})`); return; }
    if (typeof f === 'string') { const v = colour(f); if (v == null) return; layers.unshift(i === 0 ? v : `linear-gradient(${v}, ${v})`); return; }
    // an angular one on a square box its size fixes, where the unit square and the box's own angles are the same
    // (gradientCss): the ring's conic (conicOf)
    if (f && f.type === 'GRADIENT_ANGULAR' && box && typeof box.w === 'number' && box.w > 0 && box.w === box.h) {
      if (Array.isArray(f.stops) && f.stops.length && stopLack(f, colour)) { unread.push(`background (${stopLack(f, colour)})`); return; }
      const c = conicOf(f, box.w, box.h, 0, colour);
      if (c.value) layers.unshift(c.value); else unread.push(`background (${c.lack || `an angular gradient ${c.why}`})`);
      return;
    }
    const g = gradientCss(f, box, colour);
    unread.push(...g.unread);
    if (g.value) layers.unshift(g.value);
  }
  // a bottom colour under an image stays a bare colour; one left above nothing is one too
  if (layers.length) { const last = layers[layers.length - 1], m = /^linear-gradient\((.+), \1\)$/.exec(last); if (m) layers[layers.length - 1] = m[1]; }
  return { value: layers.length ? layers.join(', ') : undefined, unread, ...(blends.some((b) => b !== 'normal') && { blend: blends.join(', ') }) };
}

/* The way back: a box's painted background (its computed background-color and background-image) as Figma's fills,
   bottom up. A layer that is one colour throughout (linear-gradient(c, c)) is that colour; a linear gradient is a
   GRADIENT_LINEAR paint whose transform's first row runs t = a·u + b·v + c over the layer's unit square, the inverse
   of gradientCss: on a w×h box CSS's direction (sin θ, −cos θ) is (a/w, b/h), scaled so the corners span t 0 to 1, so a
   stop at p% is at p/100; a corner keyword runs corner to corner, |a| = |b|, on any box. The second row is the first
   turned a quarter, which Figma's colours never read, and the angle the snapshot keeps is the handles'. Stop colours stay as the browser gave them, for the caller to
   name. Null where a stop is no colour or not placed by one percentage (a hint, a turn, a length, calc()), a stop
   lies past the ends, or a diagonal needs a box it is not given: the caller says so. */
export function gradientFromCss(g, box) {
  // every stop a colour: a hint (red, 30%, blue), an angle in another unit or an interpolation clause read as a stop is
  // not one, and the layer is left unread rather than drawn wrong
  if (!g || g.stops.length < 2 || g.stops.some((st) => !st.colour)) return null;
  // a position in anything but one percentage (a length, calc(), a second position) is not placed on a guess
  if (g.stops.some((st) => !STOP.test(st.raw.replace(COLOUR, '').trim()))) return null;
  let a, b;
  if (typeof g.angle === 'string') {
    const w = g.angle.replace(/^to\s+/, '').split(/\s+/);
    const H = w.includes('right') ? 1 : w.includes('left') ? -1 : 0, V = w.includes('bottom') ? 1 : w.includes('top') ? -1 : 0;
    [a, b] = [H, V];
  } else {
    const r = (g.angle * Math.PI) / 180, axis = Math.abs(Math.sin(r)) < 1e-9 || Math.abs(Math.cos(r)) < 1e-9;
    if (!axis && !(box && box.w > 0 && box.h > 0)) return null;
    [a, b] = axis ? [Math.sin(r), -Math.cos(r)] : [box.w * Math.sin(r), -box.h * Math.cos(r)];
  }
  const k = Math.abs(a) + Math.abs(b);
  if (!k) return null;
  const n = (x) => { const v = +x.toFixed(6); return Object.is(v, -0) ? 0 : v; };
  [a, b] = [a / k, b / k];
  const c = -Math.min(0, a) - Math.min(0, b), c2 = -Math.min(0, -b) - Math.min(0, a);
  const at = placesOf(g.stops);
  if (!at) return null;
  const colourOf = (raw) => (raw.match(COLOUR) || [raw])[0];
  // the handles' angle as the snapshot records it beside the transform (its `gradient`: start to end through the
  // inverse transform, clockwise from up, whole degrees); here the handles run along (a, b)
  const angle = Math.round((Math.atan2(b, a) * 180) / Math.PI + 90 + 360) % 360;
  return { type: 'GRADIENT_LINEAR', angle, transform: [[n(a), n(b), n(c)], [n(-b), n(a), n(c2)]], stops: g.stops.map((st, i) => ({ position: at[i], color: colourOf(st.raw) })) };
}
/* Where a linear or a radial gradient's stops stand in Figma's 0 to 1: each where CSS puts it, one with no position
   placed and one before an earlier one's moved up to it (CSS Images 3 §3.4.3, parity's stopPositions); null where one
   lies past the ends, which Figma's do not. */
function placesOf(stops) {
  const at = stopPositions(stops).map((st) => st.position);
  return at.some((x) => x < 0 || x > 100) ? null : at.map((x) => +(x / 100).toFixed(4));
}
/* A radial-gradient as gradientCss writes it, back to Figma's paint: `<rx>% <ry>% at <x>% <y>%`, each stop a colour at one
   percentage, the transform the one whose inverse puts the centre and the radii's ends where radialOf reads them. Null
   for any other shape (a circle, a keyword size, a length) or a stop past the ends, which the caller says unread. */
export function radialFromCss(css) {
  const g = parseRadial(css), at = g && placesOf(g.stops);
  if (!at || !g.rx || !g.ry) return null;
  const [rx, ry, x, y] = [g.rx, g.ry, g.x, g.y].map((v) => v / 100);
  const n = (v) => { const w = +v.toFixed(6); return Object.is(w, -0) ? 0 : w; };
  return { type: 'GRADIENT_RADIAL', transform: [[n(1 / (2 * rx)), 0, n(-(x - rx) / (2 * rx))], [0, n(1 / (2 * ry)), n(-(y - ry) / (2 * ry))]], stops: g.stops.map((st, i) => ({ position: at[i], color: st.raw })) };
}
/* A conic-gradient()'s parts: the angle it starts `from` (deg), its centre (`x`, `y`: %), and each stop's colour as written,
   place and unit (% or deg; Chrome keeps each stop's own: browser-fact:conic-stop-unit-kept). Null where a stop states no
   one place or the head says anything else (a centre by a length). Read by conicFromCss and angularRingRead. */
function conicParts(css) {
  const parts = css.slice('conic-gradient('.length, -1).split(/,(?![^()]*\))/).map((s) => s.trim());
  const head = /^(from|at)\b/.test(parts[0]) ? new RegExp(`^(?:from (${NUMBER})deg)?\\s*(?:at (${NUMBER})% (${NUMBER})%)?$`).exec(parts.shift()) : [];
  const place = new RegExp(`^(.+?)\\s+(${NUMBER})(%|deg)$`), stops = parts.map((s) => { const m = place.exec(s); return m && !place.test(m[1]) ? { color: m[1], at: +m[2], unit: m[3] } : null; });
  return head && stops.length && stops.every(Boolean) ? { from: +(head[1] ?? 0), x: +(head[2] ?? 50), y: +(head[3] ?? 50), stops } : null;
}
/* Figma's angular paint whose sweep starts `from` degrees round (`cu`, `cv`), in its unit square: the inverse of conicOf's. */
function sweepOf(from, cu, cv) {
  const t = ((from - 90) * Math.PI) / 180, cs = Math.cos(t), sn = Math.sin(t), r = (x) => +x.toFixed(6) + 0;
  return [[r(cs), r(sn), r(0.5 - cs * cu - sn * cv)], [r(-sn), r(cs), r(0.5 + sn * cu - cs * cv)]];
}
/* A conic background layer as Figma's angular fill, over a square box alone: a conic sweeps the box's own angles, the
   fill its unit square. Figma blends the last stop round the seam into the first (figma-fact:angular-gradient-sweep) where
   CSS holds each end's colour, so the seam stops css.mjs adds (0deg, 360deg) are dropped only where they are that blend,
   and a conic without them has its end colours held by stops of their own. Null where its stops turn back or leave the
   turn. Tested by test-from-code.mjs. */
function conicFromCss(css, box) {
  const c = box && box.w > 0 && Math.abs(box.w - box.h) <= 0.01 ? conicParts(css) : null;
  if (!c) return null;
  const all = c.stops.map((s) => ({ position: +(s.at / (s.unit === 'deg' ? 360 : 100)).toFixed(6), color: s.color, deg: s.unit === 'deg' ? s.at : null }));
  if (all.some((s, i) => s.position < 0 || s.position > 1 || (i && s.position < all[i - 1].position))) return null;
  const rgb = (v) => { const h = /^#([0-9a-f]{6})$/i.exec(v), m = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(v); return h ? [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)) : m && m.slice(1).map(Number); };
  const own = all.filter((s, i) => !(s.deg === 0 && i === 0) && !(s.deg === 360 && i === all.length - 1)), first = own[0], last = own[own.length - 1];
  const seamed = () => {
    const gap = 1 - last.position + first.position, a = rgb(last.color), b = rgb(first.color);
    if (!(gap > 0) || !a || !b || (first.position > 0) !== (all[0] !== first) || (last.position < 1) !== (all[all.length - 1] !== last)) return false;
    return all.filter((s) => !own.includes(s)).every((s) => { const v = rgb(s.color); return !!v && v.every((n, i) => Math.abs(n - (a[i] + (b[i] - a[i]) * ((1 - last.position) / gap))) <= 1); });
  };
  const kept = own.length && own.length < all.length && seamed() ? own : all, end = kept === all ? all[all.length - 1] : null;
  const stops = [...(end && all[0].position > 0 ? [{ ...all[0], position: 0 }] : []), ...kept, ...(end && end.position < 1 ? [{ ...end, position: 1 }] : [])];
  return { type: 'GRADIENT_ANGULAR', transform: sweepOf(c.from, c.x / 100, c.y / 100), stops: stops.map(({ position, color }) => ({ position, color })) };
}
export function fillsFromCss(color, image, box, clear = (c) => !c || /^(transparent|rgba\(0, 0, 0, 0\))$/.test(c), { size = '', repeat = '' } = {}) {
  const fills = [], unread = [], unsaid = [];
  if (!clear(color)) fills.push(color);
  const layers = !image || image === 'none' ? [] : splitTop(image).map((x) => x.trim()).reverse();
  // each layer's size and repeat, bottom up as the layers are (CSS repeats a shorter list)
  const per = (v, i, n) => { const xs = v ? splitTop(v).map((x) => x.trim()) : []; return xs.length ? xs[(n - 1 - i) % xs.length] : ''; };
  for (const [i, l] of layers.entries()) {
    // an image: Figma's image fill, by how it is sized (fillCss writes it so)
    // (a size neither contain nor cover, repeated nowhere, the initial auto among them (CSS Backgrounds 3 §2.9,
    // https://drafts.csswg.org/css-backgrounds-3/#background-size), is no scale mode Figma has: said, never FILL taken)
    // (a tile where it repeats both ways, as Figma's does, and in no other repeat: §3.4; one contained leaves room its
    // copies fill, one that covers leaves none)
    if (/^url\(/.test(l)) {
      const sz = per(size, i, layers.length), rp = per(repeat, i, layers.length), both = /^repeat( repeat)?$/.test(rp), once = !rp || /^no-repeat( no-repeat)?$/.test(rp);
      if (sz === 'cover') fills.push('IMAGE:FILL');
      else if (sz === 'contain') { fills.push('IMAGE:FIT'); if (!once) unsaid.push(`background (an image contained and repeated \`${rp}\`: its copies in the room it leaves are not read)`); }
      else if (both) { fills.push('IMAGE:TILE'); if (sz && !/^auto( auto)?$/.test(sz)) unsaid.push(`background (an image tiled at \`${sz}\`: the contract has no tile size)`); }
      else if (!once) unread.push(`background (an image repeated \`${rp}\`: Figma's tile repeats both ways, whole and with no space between)`);
      else unread.push(`background (an image sized \`${sz || 'auto'}\`: neither cover nor contain, and the contract keeps no crop)`);
      continue;
    }
    // (a gradient or a colour at a size of its own is a pattern of tiles, or a part of the box, never one fill over it)
    const own = per(size, i, layers.length); if (own && !/^(auto|100%|cover|contain)( (auto|100%))?$/.test(own)) { unread.push(`background (${l.slice(0, 40)}… sized \`${own}\`: a tile or a part of the box, no fill over it)`); continue; }
    // (a repeating gradient is stripes, never one Figma gradient; a conic, the angular fill over a square box, where the two sweep alike)
    if (/^conic-gradient\(/.test(l)) { const p = conicFromCss(l, box); if (p) fills.push(p); else unread.push(`background (${l.slice(0, 40)}…: a conic sweeps the box's own angles, Figma's angular gradient the layer's unit square, so no fill is read)`); continue; }
    // a radial one at a centre and two radii in percentages, as gradientCss writes it (and Chrome computes it)
    if (/^radial-gradient\(/.test(l)) { const p = radialFromCss(l); if (p) fills.push(p); else unread.push(`background (${l.slice(0, 40)}…: a layer no Figma paint reads)`); continue; }
    const g = /^linear-gradient\(/.test(l) ? parseGradient(l) : null;
    const solid = g && g.stops.length === 2 && g.stops[0].raw === g.stops[1].raw && g.stops.every((st) => st.position == null && st.colour);
    if (solid) { fills.push((g.stops[0].raw.match(COLOUR) || [g.stops[0].raw])[0]); continue; }
    const p = g && gradientFromCss(g, box);
    if (p) fills.push(p); else unread.push(/^url\(/.test(l) ? 'background (an image: content, the template\'s)' : `background (${l.slice(0, 40)}…: a layer no Figma paint reads)`);
  }
  return { fills, unread, ...(unsaid.length && { unsaid }) };
}

/* An angular gradient stroke all round, outside, one width, as a ring CSS draws exactly (figma-fact:angular-gradient-sweep:
   Figma sweeps clockwise from its second handle, its stops spread over the layer's unit square, a stroke's paint over
   the layer's own box, the last stop blending round the seam into the first). CSS's conic rays are geometric, so the
   conic is drawn on a box `k` = width / height times taller than the ring, where the layer's unit square is square, and
   scaled back by scaleY(1 / k): its angles are then the unit square's. The ring is that box's padding, its widths and
   corners taken `k` times taller so they scale back to the stroke's, the content box masked out (CSS Masking 1
   mask-composite: exclude); padding, not a border, as Chrome snaps a border's width to whole pixels (3.92 drew 3). Each paint a background layer, top first as CSS lists them (Figma's list is bottom up).
   Only a paint whose transform turns (no stretch, no mirror) and whose stops are opaque colours written raw is drawn: a
   token's colour leaves the seam's blend unsaid. Returns { after: [[prop, value]] } for the part's ::after, or
   { unread: [why] }; null where the stroke is not an angular one. Tested by test-to-code.mjs. */
/* One angular paint as a conic over a box `W` x `H` and the `sw` round it: { value }, { why } where no conic draws it, { lack }
   where its transform or stops are not recorded. `colour`, where the caller has one, says a stop that is a token or
   translucent, drawn only where the stops fill the turn: the blend at the seam is computed, from opaque colours. */
export function conicOf(p, W, H, sw, colour) {
  const n = (x) => +x.toFixed(4), hex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const T = p.transform, st = p.stops;
  if (!Array.isArray(T) || !Array.isArray(st) || !st.length) return { lack: NO_SWEEP };
  const [[a, bb, c], [d, f, g]] = T, det = a * f - bb * d;
  if (!(det > 0) || Math.abs(a - f) > 1e-6 || Math.abs(bb + d) > 1e-6) return { why: 'whose transform stretches or mirrors it, which no conic draws' };
  if (!colour && p.opacity != null && p.opacity !== 1) return { why: 'at a paint opacity' };
  const first = st[0], last = st[st.length - 1], gap = 1 - last.position + first.position, opaque = st.every((s) => typeof s.color === 'string' && /^#[0-9a-f]{6}$/i.test(s.color));
  if (!opaque && !(colour && gap === 0)) return { why: 'a stop of which is a token or translucent: the seam\'s blend is not said' };
  if (st.some((s, i) => i && s.position < st[i - 1].position)) return { why: 'whose stops are out of order' };
  const inv = (x, y) => [(f * x - bb * y + bb * g - c * f) / det, (-d * x + a * y + c * d - a * g) / det];
  const [cu, cv] = inv(0.5, 0.5), [hx, hy] = inv(1, 0.5), from = (((Math.atan2(hy - cv, hx - cu) * 180) / Math.PI + 90) % 360 + 360) % 360;
  const seam = gap > 0 ? hex(rgb(last.color).map((x, i) => x + (rgb(first.color)[i] - x) * ((1 - last.position) / gap))) : null;
  const say = (x) => (colour ? colour(x) : x.toLowerCase());
  // (a seam stop the writer adds written in degrees, 0deg and 360deg, the paint's own in %: the same place to CSS (CSS
  // Images 4 <angle-percentage> stops), told apart on reading, as a seam stop and a paint's own stop at 0 or 1 in its
  // colour draw the same)
  const stops = [...(seam && first.position > 0 ? [`${say(seam)} 0deg`] : []), ...st.map((s) => `${say(s.color)} ${n(s.position * 100)}%`), ...(seam && last.position < 1 ? [`${say(seam)} 360deg`] : [])];
  return { value: `conic-gradient(from ${n(from)}deg at ${n(((cu * W + sw) / (W + 2 * sw)) * 100)}% ${n(((cv * H + sw) / (H + 2 * sw)) * 100)}%, ${stops.join(', ')})` };
}
export function angularRingCss(e) {
  const b = e && e.border, paints = b ? (Array.isArray(b.color) ? b.color : [b.color]) : [];
  if (!paints.length || !paints.every((p) => p && typeof p === 'object' && p.type === 'GRADIENT_ANGULAR')) return null;
  const said = (why) => ({ unread: [`border (an angular gradient stroke ${why})`] });
  const sw = b.width, W = e.width, H = e.height, R = Array.isArray(e.radius) ? (e.radius.every((x) => x === e.radius[0]) ? e.radius[0] : null) : e.radius || 0;
  if (b.align !== 'outside' || typeof sw !== 'number' || !(sw > 0) || b.sides || b.dash) return said('other than outside, all round at one width, undashed: only that ring is drawn');
  if (typeof W !== 'number' || typeof H !== 'number' || !(W > 0) || !(H > 0) || typeof R !== 'number') return said('on a box whose size or corners are not one fixed number');
  // (a box that clips what it holds, overflow: hidden, clips its own ::after too, so the ring outside would be cut away)
  if (e.overflow === 'hidden') return said('on a box that clips: its ::after, outside the box, would be clipped away');
  const n = (x) => +x.toFixed(4), k = W / H;
  const layers = [];
  for (const p of paints) {
    const c = conicOf(p, W, H, sw);
    if (!c.value) return c.lack ? { unread: [`border (${NO_RING})`] } : said(c.why);
    layers.unshift(`${c.value} border-box`);
  }
  const out = R > 0 ? R + sw : 0, tall = (H + 2 * sw) * k;
  return { after: [['content', '""'], ['position', 'absolute'], ['left', `${n(-sw)}px`], ['top', `${n(H / 2 - tall / 2)}px`], ['box-sizing', 'border-box'], ['width', `${n(W + 2 * sw)}px`], ['height', `${n(tall)}px`],
    ['padding', `${n(sw * k)}px ${n(sw)}px`], ['border-radius', `${n(out)}px / ${n(out * k)}px`], ['background', layers.join(', ')],
    ['mask', 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)'], ['mask-composite', 'exclude'], ['transform', `scaleY(${n(1 / k)})`], ['pointer-events', 'none']] };
}

/* angularRingCss's ::after read back, as the page computes it ({ image: its background-image, left, top, width, height,
   padLeft, padTop: px numbers, transform: its computed matrix }) on a part `W` x `H`: the stroke's width, outside,
   and each conic layer back to Figma's angular paint (a seam stop the writer added, written 0deg or 360deg, dropped; a
   stop in % the paint's own, Chrome's computed background-image keeping each stop's unit: browser-fact:conic-stop-unit-kept). Null where it is not that ring. Tested by test-from-code.mjs. */
export function angularRingRead(o, W, H) {
  if (!o || !/conic-gradient/.test(o.image || '')) return null;
  const m = String(o.transform || '').match(/^matrix\(([^)]*)\)$/), mm = m && m[1].split(',').map(Number);
  if (!mm || mm[0] !== 1 || mm[1] || mm[2] || !(mm[3] > 0) || mm[4] || mm[5]) return null;
  const k = W / H, sw = o.padLeft;
  if (!(sw > 0) || Math.abs(o.padTop - sw * k) > 0.05 || Math.abs(mm[3] - 1 / k) > 1e-3 || Math.abs(o.left + sw) > 0.05) return null;
  const hex = (c) => { if (c[0] === '#') return c.toLowerCase(); const v = c.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(Number); return '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''); };
  const paints = [];
  for (const L of o.image.match(/conic-gradient\((?:[^()]|\([^()]*\))*\)/g) || []) {
    const c = conicParts(L);
    // (a stop in degrees is a seam stop the writer added, 0deg first or 360deg last, dropped; any other is not its ring)
    if (!c || !c.stops.every((s) => /^(rgba?\([^)]*\)|#[0-9a-f]+)$/i.test(s.color))) return null;
    const stops = c.stops.filter((s, i) => !(s.unit === 'deg' && ((s.at === 0 && i === 0) || (s.at === 360 && i === c.stops.length - 1)))).map((s) => (s.unit === '%' ? { position: +(s.at / 100).toFixed(4), color: hex(s.color) } : null));
    if (!stops.length || stops.some((s) => !s)) return null;
    paints.unshift({ type: 'GRADIENT_ANGULAR', transform: sweepOf(c.from, ((c.x / 100) * (W + 2 * sw) - sw) / W, ((c.y / 100) * (H + 2 * sw) - sw) / H), stops });
  }
  return paints.length ? { color: paints.length === 1 ? paints[0] : paints, width: +sw.toFixed(4), align: 'outside' } : null;
}
