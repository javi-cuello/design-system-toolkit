/* figma-fact:inside-stroke-under-own-fill — a closed vector stroked INSIDE with the same opaque paint as its fill draws
   the same pixels as the vector filled alone: a 10 px square and a 10 px right triangle, filled #c6c6c6 and stroked
   inside 1 px in that colour, export the same PNG bytes at 4x as the same shapes unstroked, and the same render bounds.
   At paint opacity 0.5 they differ. At layer opacity 0.5 (the paint opaque) they are the same: the layer is composited
   whole, so its stroke still adds nothing past its fill. A 10 px square with a 4 px square hole, cut by EVENODD and by
   NONZERO with the inner contour reversed, is the same stroked and unstroked too, its hole showing (its PNG another than
   the plain square's). The exports run side by side
   (Promise.all). Run by probe.mjs. */
export const code = `
const shapes = { square: 'M 0 0 L 10 0 L 10 10 L 0 10 Z', triangle: 'M 0 0 L 10 0 L 0 10 Z' };
const holed = { evenodd: ['EVENODD', 'M 0 0 L 10 0 L 10 10 L 0 10 Z M 3 3 L 7 3 L 7 7 L 3 7 Z'], nonzero: ['NONZERO', 'M 0 0 L 10 0 L 10 10 L 0 10 Z M 3 3 L 3 7 L 7 7 L 7 3 Z'] };
const make = (d, opacity, stroked, x, y, layer = 1, rule = 'NONZERO') => {
  const v = figma.createVector(); page.appendChild(v); v.x = x; v.y = y; v.opacity = layer;
  v.vectorPaths = [{ windingRule: rule, data: d }];
  const paint = { type: 'SOLID', color: { r: 198 / 255, g: 198 / 255, b: 198 / 255 }, opacity };
  v.fills = [paint];
  if (stroked) { v.strokes = [paint]; v.strokeAlign = 'INSIDE'; v.strokeWeight = 1; } else v.strokes = [];
  return v;
};
const pairs = [];
let y = 0;
for (const [name, d] of Object.entries(shapes)) {
  for (const opacity of [1, 0.5]) { pairs.push([\`\${name}@\${opacity}\`, make(d, opacity, false, 0, y), make(d, opacity, true, 20, y)]); y += 20; }
  pairs.push([\`\${name}@layer0.5\`, make(d, 1, false, 0, y, 0.5), make(d, 1, true, 20, y, 0.5)]); y += 20;
}
for (const [name, [rule, d]] of Object.entries(holed)) { pairs.push([\`holed-\${name}@1\`, make(d, 1, false, 0, y, 1, rule), make(d, 1, true, 20, y, 1, rule)]); y += 20; }
const nodes = pairs.flatMap(([, a, b]) => [a, b]);
const pngs = await Promise.all(nodes.map((n) => n.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 4 } })));
const png = new Map(nodes.map((n, i) => [n, figma.base64Encode(pngs[i])]));
const rb = (n) => { const r = n.absoluteRenderBounds; return [r.x - n.absoluteTransform[0][2], r.y - n.absoluteTransform[1][2], r.width, r.height].join(','); };
const out = {};
for (const [k, a, b] of pairs) out[k] = { pngSame: png.get(a) === png.get(b), boundsSame: rb(a) === rb(b), bounds: rb(b) };
const first = (k) => png.get(pairs.find(([n]) => n === k)[1]);
out.holesShow = first('holed-evenodd@1') !== first('square@1') && first('holed-nonzero@1') !== first('square@1');
return out;`;

export function holds(s) {
  const keys = ['square@1', 'triangle@1', 'square@0.5', 'triangle@0.5', 'square@layer0.5', 'triangle@layer0.5', 'holed-evenodd@1', 'holed-nonzero@1'];
  if (!s || !keys.every((k) => s[k])) return { holds: false, said: `no reading: ${JSON.stringify(s)}` };
  const ok = s.holesShow && ['square@1', 'triangle@1', 'square@layer0.5', 'triangle@layer0.5', 'holed-evenodd@1', 'holed-nonzero@1'].every((k) => s[k].pngSame) && keys.every((k) => s[k].boundsSame) && !s['square@0.5'].pngSame && !s['triangle@0.5'].pngSame;
  const say = (k) => `${k} ${s[k].pngSame ? 'same' : 'differs'}`;
  return { holds: ok, said: `a closed vector stroked inside 1 px in its own fill's paint against it unstroked, 4x PNG (@ paint opacity, @layer the layer's; holed: a square with a square hole, EVENODD and NONZERO reversed, the hole ${s.holesShow ? 'showing' : 'NOT showing'} against the plain square): ${keys.map(say).join(', ')}; render bounds ${keys.every((k) => s[k].boundsSame) ? 'the same in each' : 'differ'}` };
}
