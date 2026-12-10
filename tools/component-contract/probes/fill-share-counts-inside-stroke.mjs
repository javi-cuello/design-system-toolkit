/* figma-fact:fill-share-counts-inside-stroke — an auto layout row sharing its room among layers filling it adds each
   layer's inside stroke weights along the flow (painted, not in layout) to its share, when drawn through the plugin API:
   new frames take Figma's new auto layout version. Four 640 px fills, the last stroked right 1 and left 0, share 159.75,
   159.75, 159.75 and 160.75. The legacy version, which a library's frame can still be on, shares the room equally, 160
   each. The legacy route, in a file that holds a frame on the legacy version (a library's): a clone of it, emptied, holding
   the same four; in a file without one (the probe file) that part does not run, and says so. Run by probe.mjs. */
import seed from './legacy-seed.cjs';
const { LEGACY_SEED } = seed;
const fill = (f) => `for (let j = 0; j < 4; j++) { const x = figma.createFrame(); x.resize(84, 48); ${f}.appendChild(x); x.layoutSizingHorizontal = 'FILL'; if (j === 3) { x.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; x.strokeAlign = 'INSIDE'; x.strokeTopWeight = 1; x.strokeRightWeight = 1; x.strokeBottomWeight = 1; x.strokeLeftWeight = 0; } }`;
export const code = `${LEGACY_SEED}
const f = figma.createFrame(); page.appendChild(f); f.layoutMode = 'HORIZONTAL'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.resize(640, 48);
${fill('f')}
const out = { fresh: f.children.map((k) => k.width) };
const seed = await legacySeed();
if (seed) { seed.resize(640, 48); ${fill('seed')} out.seed = { from: seedName(), at: seed.children.map((k) => k.width) }; }
return out;`;

export function holds(s) {
  const ok = JSON.stringify(s.fresh) === JSON.stringify([159.75, 159.75, 159.75, 160.75]) && (!s.seed || s.seed.at.every((w) => w === 160));
  const route = s.seed ? `; in a clone of the file's legacy frame ${JSON.stringify(s.seed.from)}, ${s.seed.at.join(', ')}` : '; the legacy route did not run (no legacy frame in this file)';
  return { holds: ok, said: `four fills of a 640 px row, the last stroked inside right 1 and left 0, share ${(s.fresh || []).join(', ')}${route}` };
}
