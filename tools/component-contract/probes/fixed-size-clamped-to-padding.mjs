/* figma-fact:fixed-size-clamped-to-padding — an auto layout frame fixed on an axis is never smaller than its padding
   there: resized below it, before or after the padding is set, with layers in its flow or none, whatever the other
   axis, and one held at a size with its layers hidden, then hugging, keeps the clamped size. A frame without auto layout is the control: it takes the size asked.
   The legacy route, in a file that holds a frame on the legacy version (a library's): a clone of it, emptied, padded 10 a side
   and sized 8 by 8, reads 8 by 8, a clone of that clone too, and so does one turned to a column; taken off auto layout and
   laid out again, it is new and reads 20 by 20; in a file without one (the probe file) that part does not run, and says so.
   Run by probe.mjs. */
import seed from './legacy-seed.cjs';
const { LEGACY_SEED } = seed;
export const code = `${LEGACY_SEED}
const pads = (f, t, r, b, l) => { f.paddingTop = t; f.paddingRight = r; f.paddingBottom = b; f.paddingLeft = l; };
const auto = (dir, other) => { const f = figma.createFrame(); page.appendChild(f); f.layoutMode = dir; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = other; return f; };
const out = {};
let f = auto('VERTICAL', 'FIXED'); pads(f, 10, 10, 10, 10); f.resize(8, 8); out.paddedThenResized = [f.width, f.height];
f = auto('VERTICAL', 'FIXED'); f.resize(8, 8); pads(f, 10, 10, 10, 10); out.resizedThenPadded = [f.width, f.height];
f = auto('HORIZONTAL', 'AUTO'); pads(f, 10, 10, 10, 10); f.resize(8, 8); out.otherAxisHugs = [f.width, f.height];
f = auto('VERTICAL', 'FIXED'); const r = figma.createRectangle(); r.resize(50, 30); f.appendChild(r); pads(f, 0, 0, 8, 0); f.resize(0.01, 0.01); out.withLayerBottom8 = [f.width, f.height];
f = figma.createFrame(); page.appendChild(f); pads(f, 10, 10, 10, 10); f.resize(8, 8); out.noAutoLayout = [f.width, f.height];
// a component's own frame padded 10 a side, its two layers hidden while fixed at 40 by 16, then hugging: clamped alike
const c = figma.createComponent(); page.appendChild(c); c.layoutMode = 'HORIZONTAL'; c.primaryAxisSizingMode = 'AUTO'; c.counterAxisSizingMode = 'AUTO';
f = figma.createFrame(); c.appendChild(f); f.layoutMode = 'HORIZONTAL'; f.itemSpacing = 8; pads(f, 10, 10, 10, 10);
for (let i = 0; i < 2; i++) { const k = figma.createRectangle(); k.resize(16, 16); f.appendChild(k); }
f.layoutSizingHorizontal = 'FIXED'; f.layoutSizingVertical = 'FIXED'; f.resize(40, 16); f.children.forEach((k) => { k.visible = false; });
f.layoutSizingHorizontal = 'HUG'; f.layoutSizingVertical = 'HUG'; out.heldThenHugging = [f.width, f.height, f.layoutSizingVertical];
const s8 = (x) => { pads(x, 10, 10, 10, 10); x.resize(8, 8); return [x.width, x.height]; };
// (a clone is put on the page Figma shows, never beside its original: each moved onto the probe's own page at once)
const cl = (x) => { const c = x.clone(); page.appendChild(c); return c; };
const seed = await legacySeed();
if (seed) {
  out.seed = { from: seedName(), clone: s8(cl(seed)), cloneOfClone: s8(cl(cl(seed))) };
  let k = cl(seed); k.layoutMode = 'VERTICAL'; out.seed.column = s8(k);
  k = cl(seed); k.layoutMode = 'NONE'; k.layoutMode = 'HORIZONTAL'; k.primaryAxisSizingMode = 'FIXED'; k.counterAxisSizingMode = 'FIXED'; out.seed.offAndOn = s8(k);
}
return out;`;

const near = (a, b) => Math.abs(a - b) < 0.01;
export function holds(s) {
  const ok = [s.paddedThenResized, s.resizedThenPadded, s.otherAxisHugs].every(([w, h]) => w === 20 && h === 20)
    && near(s.withLayerBottom8[0], 0.01) && s.withLayerBottom8[1] === 8 && s.noAutoLayout[0] === 8 && s.noAutoLayout[1] === 8
    && s.heldThenHugging[0] === 40 && s.heldThenHugging[1] === 20 && s.heldThenHugging[2] === 'HUG'
    && (!s.seed || ([s.seed.clone, s.seed.cloneOfClone, s.seed.column].every(([w, h]) => w === 8 && h === 8) && s.seed.offAndOn.join() === '20,20'));
  const route = s.seed ? `; a clone of the file's legacy frame ${JSON.stringify(s.seed.from)}, padded 10 a side and sized 8 by 8, reads ${s.seed.clone.join(' by ')} (its clone ${s.seed.cloneOfClone.join(' by ')}, turned to a column ${s.seed.column.join(' by ')}; off auto layout and on again ${s.seed.offAndOn.join(' by ')})` : '; the legacy route did not run (no legacy frame in this file)';
  return { holds: ok, said: `padding 10 a side resized to 8 by 8 reads ${s.paddedThenResized.join(' by ')} (padding set after: ${s.resizedThenPadded.join(' by ')}; the other axis hugging: ${s.otherAxisHugs.join(' by ')}); a 50 by 30 layer in its flow, paddingBottom 8, resized to 0.01 reads ${s.withLayerBottom8.map((x) => +x.toFixed(2)).join(' by ')}; no auto layout, ${s.noAutoLayout.join(' by ')}; held at 40 by 16 with its layers hidden, then hugging, ${s.heldThenHugging.slice(0, 2).join(' by ')}${route}` };
}
