/* figma-fact:space-between-overrun-stored-overlapped — an auto layout frame spacing its children between whose children
   overrun it along the flow stacks them from its start, none overlapping, when drawn through the plugin API: new frames
   take Figma's new auto layout version. The legacy version, which a library's frame can still be on, spaces them by the
   negative room, the first at the start and the last at the end, overlapping. The legacy route, in a file that holds a
   frame on the legacy version (a library's): a clone of it, emptied, spacing 48, 182 and 40 px children between in 182,
   places them at 0, 4 and 142; in a file without one (the probe file) that part does not run, and says so. Run by probe.mjs. */
import seed from './legacy-seed.cjs';
const { LEGACY_SEED } = seed;
const fill = (f) => `for (const h of [48, 182, 40]) { const r = figma.createRectangle(); r.resize(8, h); ${f}.appendChild(r); }`;
export const code = `${LEGACY_SEED}
const f = figma.createFrame(); page.appendChild(f); f.layoutMode = 'VERTICAL'; f.itemSpacing = 120; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.resize(48, 182); f.primaryAxisAlignItems = 'SPACE_BETWEEN';
${fill('f')}
const out = { fresh: f.children.map((k) => k.y) };
const seed = await legacySeed();
if (seed) { seed.layoutMode = 'VERTICAL'; seed.itemSpacing = 120; seed.resize(48, 182); seed.primaryAxisAlignItems = 'SPACE_BETWEEN'; ${fill('seed')} out.seed = { from: seedName(), at: seed.children.map((k) => k.y) }; }
return out;`;

export function holds(s) {
  const ok = JSON.stringify(s.fresh) === JSON.stringify([0, 48, 230]) && (!s.seed || JSON.stringify(s.seed.at) === JSON.stringify([0, 4, 142]));
  const route = s.seed ? `; in a clone of the file's legacy frame ${JSON.stringify(s.seed.from)}, at ${s.seed.at.join(', ')}` : '; the legacy route did not run (no legacy frame in this file)';
  return { holds: ok, said: `48, 182 and 40 px children spaced between in a 182 px column sit at ${(s.fresh || []).join(', ')}, stacked from the start${route}` };
}
