/* figma-fact:line-stroke-room-not-drawable — a centre-stroked LINE takes no room in a hugging auto layout frame that
   includes strokes in layout, nor an outside stroke, when drawn through the plugin API: new frames take Figma's new
   auto layout version, where only inside strokes count (help.figma.com/hc/articles/42031586813719). The legacy route, in a
   file that holds a frame on the legacy version (a library's): a clone of it, emptied, hugging a column including strokes in
   layout, gives a fresh 1 px centre-stroked line 1 px of room; in a file without one (the probe file) that part does not
   run, and says so. Run by probe.mjs. */
import seed from './legacy-seed.cjs';
const { LEGACY_SEED } = seed;
export const code = `${LEGACY_SEED}
const frame = () => { const f = figma.createFrame(); page.appendChild(f); f.layoutMode = 'VERTICAL'; f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'AUTO'; f.strokesIncludedInLayout = true; f.fills = []; return f; };
const stroke = (n, align, w) => { n.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; n.strokeWeight = w; n.strokeAlign = align; };
const out = {};
let f = frame(); const l = figma.createLine(); l.resize(100, 0); stroke(l, 'CENTER', 1); f.appendChild(l); out.centreLine = [f.width, f.height, f.strokesIncludedInLayout];
f = frame(); let r = figma.createRectangle(); r.resize(20, 20); stroke(r, 'OUTSIDE', 4); f.appendChild(r); out.outsideRect = [f.width, f.height];
f = frame(); r = figma.createRectangle(); r.resize(20, 20); stroke(r, 'INSIDE', 4); f.appendChild(r); out.insideRect = [f.width, f.height];
const seed = await legacySeed();
if (seed) { seed.layoutMode = 'VERTICAL'; seed.primaryAxisSizingMode = 'AUTO'; seed.strokesIncludedInLayout = true; const k = figma.createLine(); k.resize(40, 0); stroke(k, 'CENTER', 1); seed.appendChild(k); out.seed = { from: seedName(), h: seed.height }; }
return out;`;

export function holds(s) {
  const ok = s.centreLine[1] === 0 && s.centreLine[2] === true && s.outsideRect[0] === 20 && s.outsideRect[1] === 20 && (!s.seed || Math.abs(s.seed.h - 1) < 0.01);
  const route = s.seed ? `; in a clone of the file's legacy frame ${JSON.stringify(s.seed.from)}, ${+s.seed.h.toFixed(2)} tall` : '; the legacy route did not run (no legacy frame in this file)';
  return { holds: ok, said: `strokes in layout on, a 1 px centre-stroked line: the frame ${s.centreLine[0]} by ${s.centreLine[1]}; a 20 by 20 rectangle with a 4 px outside stroke: ${s.outsideRect.join(' by ')} (inside: ${s.insideRect.join(' by ')})${route}` };
}
