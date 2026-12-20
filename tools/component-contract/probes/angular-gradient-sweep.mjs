/* figma-fact:angular-gradient-sweep — where a GRADIENT_ANGULAR paint starts its sweep, which way it turns, and in which
   space its stops spread. Frames filled with one angular paint of hard-edged bands (red around 0, blue around 0.25,
   green around 0.5, yellow around 0.75: each edge at an eighth of the turn), exported to PNG at 4x and read on a ring
   around the centre: each band's middle, as an angle clockwise on screen from the x axis, both in the layer's unit
   square (x / width, y / height) and on screen. A square frame and a 200x100 one with the identity transform, and a
   square one whose transform is turned a quarter, to tell the transform from its inverse. Then: smooth stops at 0.12
   red, 0.5 blue, 0.93 green, read at points of the turn before the first and after the last (held at the end colour, or
   blended round the seam: blended, Figma 126.13.5); the same paint twice against once (whether two equal opaque paints draw as one); and an
   outside 20px stroke on a 200x100 frame, its red-to-blue edge (at an eighth of the turn) read along the stroke, to tell
   whether a stroke's paint spreads over the layer's box or the stroke's own bounds. Run by probe.mjs. */
import { decodePng } from '../looks.mjs';

// [w, h, gradientTransform]
export const CASES = [
  [100, 100, [[1, 0, 0], [0, 1, 0]]],
  [200, 100, [[1, 0, 0], [0, 1, 0]]],
  [100, 100, [[0, 1, 0], [-1, 0, 1]]],
];
const BANDS = [[1, 0, 0], [0, 0, 1], [0, 1, 0], [1, 1, 0]];

export const code = `
const CASES = ${JSON.stringify(CASES)}, BANDS = ${JSON.stringify(BANDS)};
const c = (k) => ({ r: BANDS[k][0], g: BANDS[k][1], b: BANDS[k][2], a: 1 });
const stops = [[0, 0], [0.125, 0], [0.125, 1], [0.375, 1], [0.375, 2], [0.625, 2], [0.625, 3], [0.875, 3], [0.875, 0], [1, 0]].map(([position, k]) => ({ position, color: c(k) }));
const out = [];
for (const [w, h, t] of CASES) {
  const f = figma.createFrame(); page.appendChild(f); f.resize(w, h);
  f.fills = [{ type: 'GRADIENT_ANGULAR', gradientTransform: t, gradientStops: stops }];
  const png = await f.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 4 } });
  out.push({ w, h, t, read: f.fills[0].gradientTransform, png: figma.base64Encode(png) });
}
const I = [[1, 0, 0], [0, 1, 0]];
const smooth = { type: 'GRADIENT_ANGULAR', gradientTransform: I, gradientStops: [{ position: 0.12, color: c(0) }, { position: 0.5, color: c(1) }, { position: 0.93, color: c(2) }] };
const shot = async (fills, strokes, w = 100, h = 100) => {
  const f = figma.createFrame(); page.appendChild(f); f.resize(w, h); f.fills = fills;
  if (strokes) { f.strokes = strokes; f.strokeWeight = 20; f.strokeAlign = 'OUTSIDE'; f.clipsContent = false; }
  return figma.base64Encode(await f.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 4 } }));
};
const once = await shot([smooth]), twice = await shot([smooth, smooth]);
const stroke = await shot([], [{ type: 'GRADIENT_ANGULAR', gradientTransform: I, gradientStops: stops }], 200, 100);
return { bands: out, smooth: { once, twice }, stroke: { w: 200, h: 100, weight: 20, png: stroke } };`;

const near = ([r, g, b]) => { let best = -1, d = 1e9; BANDS.forEach((c, k) => { const e = Math.hypot(r - c[0] * 255, g - c[1] * 255, b - c[2] * 255); if (e < d) { d = e; best = k; } }); return best; };
const norm = (a) => ((a % 360) + 360) % 360;

/* Each band's middle on a ring at 0.35 of the unit square: its unit angle and its screen angle (degrees, clockwise on
   screen from +x), and the arc it spans in unit degrees. */
export function bands({ w, h, png }) {
  const img = decodePng(Buffer.from(png, 'base64')), at = (x, y) => { const i = (Math.floor(y) * img.w + Math.floor(x)) * 4; return [img.px[i], img.px[i + 1], img.px[i + 2]]; };
  const seen = [];
  for (let i = 0; i < 1440; i++) {
    const a = i / 4 * Math.PI / 180;
    seen.push(near(at((0.5 + 0.35 * Math.cos(a)) * img.w, (0.5 + 0.35 * Math.sin(a)) * img.h)));
  }
  return BANDS.map((_, k) => {
    const idx = seen.map((s, i) => (s === k ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) return null;
    // the run's first index, wrapping round the ring
    let start = idx[0];
    for (let j = 0; j < idx.length; j++) { const prev = idx[(j + idx.length - 1) % idx.length]; if ((idx[j] - prev + 1440) % 1440 !== 1) { start = idx[j]; break; } }
    const mid = norm(start / 4 + idx.length / 8), r = mid * Math.PI / 180;
    return { unit: +mid.toFixed(1), screen: +norm(Math.atan2(Math.sin(r) * h, Math.cos(r) * w) * 180 / Math.PI).toFixed(1), span: idx.length / 4 };
  });
}

/* The second handle's direction from the centre in unit space: the inverse transform's image of (1, 0.5) seen from its
   image of (0.5, 0.5), as the fact says, or the transform's own, which the turned case tells apart. */
export function handle(t, inverse = true) {
  const [[a, b, c], [d, e, f]] = t, det = a * e - b * d;
  const m = inverse ? [[e / det, -b / det, (b * f - c * e) / det], [-d / det, a / det, (c * d - a * f) / det]] : t;
  const p = (x, y) => [m[0][0] * x + m[0][1] * y + m[0][2], m[1][0] * x + m[1][1] * y + m[1][2]];
  const [x0, y0] = p(0.5, 0.5), [x1, y1] = p(1, 0.5);
  return norm(Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI);
}

const off = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
/* The claim: each band's middle sits at the handle's direction plus its stop's share of a clockwise turn, measured in
   the unit square (so on the 200x100 frame the screen angles are not 90 apart). */
/* The smooth paint read at fractions of the turn from its start (+x, clockwise), on the ring. */
export const SAMPLES = [0.02, 0.06, 0.1, 0.31, 0.5, 0.715, 0.95, 0.98];
export function sampled(png) {
  const img = decodePng(Buffer.from(png, 'base64'));
  return SAMPLES.map((t) => { const a = t * 2 * Math.PI, x = Math.floor((0.5 + 0.35 * Math.cos(a)) * img.w), y = Math.floor((0.5 + 0.35 * Math.sin(a)) * img.h), i = (y * img.w + x) * 4; return [img.px[i], img.px[i + 1], img.px[i + 2]]; });
}
/* What the fact predicts at each sample: a straight blend in sRGB between neighbouring stops, the last stop blending
   on round the seam into the first (0.93 to 1.12). */
export function seamBlend(t) {
  const S = [[0.12, [255, 0, 0]], [0.5, [0, 0, 255]], [0.93, [0, 255, 0]], [1.12, [255, 0, 0]]], u = t < 0.12 ? t + 1 : t;
  const k = S.findIndex((x, i) => i < S.length - 1 && u >= x[0] && u <= S[i + 1][0]), f = (u - S[k][0]) / (S[k + 1][0] - S[k][0]);
  return S[k][1].map((x, j) => Math.round(x + (S[k + 1][1][j] - x) * f));
}
/* The screen angle (clockwise from +x) of the red-to-blue edge along an outside stroke's midline. */
export function strokeEdge({ w, h, weight, png }) {
  const img = decodePng(Buffer.from(png, 'base64')), k = img.w / (w + 2 * weight), hw = w / 2 + weight / 2, hh = h / 2 + weight / 2;
  let prev = null;
  for (let i = 0; i <= 3600; i++) {
    const a = i / 40 * Math.PI / 180, cx = Math.cos(a), cy = Math.sin(a), s = Math.min(hw / Math.abs(cx || 1e-9), hh / Math.abs(cy || 1e-9));
    const x = Math.floor((w / 2 + weight + cx * s) * k), y = Math.floor((h / 2 + weight + cy * s) * k), j = (y * img.w + x) * 4, b = near([img.px[j], img.px[j + 1], img.px[j + 2]]);
    if (prev === 0 && b === 1) return i / 40;
    prev = b;
  }
  return null;
}
export function holds(all) {
  const seen = all.bands;
  const said = [], ok = seen.map((s) => {
    const b = bands(s), start = handle(s.t), other = handle(s.t, false);
    const fits = b.every((x, k) => x && off(x.unit, norm(start + 90 * k)) <= 1.5 && Math.abs(x.span - 90) <= 3);
    said.push(`${s.w}x${s.h} transform ${JSON.stringify(s.t)} (read back ${JSON.stringify(s.read)}): band middles red, blue, green, yellow at unit ${b.map((x) => x && x.unit).join(', ')} (screen ${b.map((x) => x && x.screen).join(', ')}; spans ${b.map((x) => x && x.span).join(', ')}); the inverse's handle at ${start}, the transform's own at ${other}`);
    return fits;
  });
  const once = sampled(all.smooth.once), twice = sampled(all.smooth.twice), want = SAMPLES.map(seamBlend);
  const endsOff = Math.max(...once.map((p, i) => Math.max(...p.map((x, j) => Math.abs(x - want[i][j])))));
  const stackOff = Math.max(...once.map((p, i) => Math.max(...p.map((x, j) => Math.abs(x - twice[i][j])))));
  said.push(`stops 0.12 red, 0.5 blue, 0.93 green read at ${SAMPLES.join(', ')} of the turn: ${once.map((p) => p.join('/')).join(', ')} (a blend round the seam predicts ${want.map((p) => p.join('/')).join(', ')}; off by ${endsOff} at most); the paint twice against once: off by ${stackOff} at most`);
  const { w, h, weight } = all.stroke, edge = strokeEdge(all.stroke);
  const layer = Math.atan2(h, w) * 180 / Math.PI, bounds = Math.atan2(h + 2 * weight, w + 2 * weight) * 180 / Math.PI;
  said.push(`an outside ${weight} stroke on ${w}x${h}: its red-to-blue edge at ${edge} on screen (the layer's box predicts ${layer.toFixed(2)}, the stroke's bounds ${bounds.toFixed(2)})`);
  const strokeOk = edge != null && Math.abs(edge - layer) < Math.abs(edge - bounds) && Math.abs(edge - layer) <= 1;
  return { holds: ok.every(Boolean) && endsOff <= 6 && stackOff <= 2 && strokeOk, said: said.join('; ') };
}
