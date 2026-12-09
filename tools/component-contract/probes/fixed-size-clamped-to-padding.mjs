/* figma-fact:fixed-size-clamped-to-padding — an auto layout frame fixed on an axis is never smaller than its padding
   there: resized below it, before or after the padding is set, with layers in its flow or none, whatever the other
   axis. A frame without auto layout is the control: it takes the size asked. Run by probe.mjs. */
export const code = `
const pads = (f, t, r, b, l) => { f.paddingTop = t; f.paddingRight = r; f.paddingBottom = b; f.paddingLeft = l; };
const auto = (dir, other) => { const f = figma.createFrame(); page.appendChild(f); f.layoutMode = dir; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = other; return f; };
const out = {};
let f = auto('VERTICAL', 'FIXED'); pads(f, 10, 10, 10, 10); f.resize(8, 8); out.paddedThenResized = [f.width, f.height];
f = auto('VERTICAL', 'FIXED'); f.resize(8, 8); pads(f, 10, 10, 10, 10); out.resizedThenPadded = [f.width, f.height];
f = auto('HORIZONTAL', 'AUTO'); pads(f, 10, 10, 10, 10); f.resize(8, 8); out.otherAxisHugs = [f.width, f.height];
f = auto('VERTICAL', 'FIXED'); const r = figma.createRectangle(); r.resize(50, 30); f.appendChild(r); pads(f, 0, 0, 8, 0); f.resize(0.01, 0.01); out.withLayerBottom8 = [f.width, f.height];
f = figma.createFrame(); page.appendChild(f); pads(f, 10, 10, 10, 10); f.resize(8, 8); out.noAutoLayout = [f.width, f.height];
return out;`;

const near = (a, b) => Math.abs(a - b) < 0.01;
export function holds(s) {
  const ok = [s.paddedThenResized, s.resizedThenPadded, s.otherAxisHugs].every(([w, h]) => w === 20 && h === 20)
    && near(s.withLayerBottom8[0], 0.01) && s.withLayerBottom8[1] === 8 && s.noAutoLayout[0] === 8 && s.noAutoLayout[1] === 8;
  return { holds: ok, said: `padding 10 a side resized to 8 by 8 reads ${s.paddedThenResized.join(' by ')} (padding set after: ${s.resizedThenPadded.join(' by ')}; the other axis hugging: ${s.otherAxisHugs.join(' by ')}); a 50 by 30 layer in its flow, paddingBottom 8, resized to 0.01 reads ${s.withLayerBottom8.map((x) => +x.toFixed(2)).join(' by ')}; no auto layout, ${s.noAutoLayout.join(' by ')}` };
}
