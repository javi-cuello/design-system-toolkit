/* figma-fact:space-between-lone-child-stored-centred — an auto layout frame spacing its children between places a lone
   child at its start when drawn through the plugin API (with or without a hidden sibling): new frames take Figma's new
   auto layout version, where a single child aligns to the start; the legacy version, which a library's frame can still
   be on, centred it (help.figma.com/hc/articles/42031586813719). The legacy route, in a file that holds a frame on the legacy
   version (a library's): a clone of it, emptied, spacing a lone 32 px child between in 48, centres it at 8; in a file without
   one (the probe file) that part does not run, and says so. Run by probe.mjs. */
import seed from './legacy-seed.cjs';
const { LEGACY_SEED } = seed;
export const code = `${LEGACY_SEED}
const out = {};
for (const dir of ['HORIZONTAL', 'VERTICAL']) {
  const f = figma.createFrame(); page.appendChild(f); f.layoutMode = dir; f.primaryAxisAlignItems = 'SPACE_BETWEEN'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.resize(48, 48);
  const a = figma.createRectangle(); a.resize(32, 32); f.appendChild(a); out[dir] = [dir === 'HORIZONTAL' ? a.x : a.y];
  const h = figma.createRectangle(); h.resize(10, 10); h.visible = false; f.appendChild(h); out[dir].push(dir === 'HORIZONTAL' ? a.x : a.y);
}
const seed = await legacySeed();
if (seed) { seed.primaryAxisAlignItems = 'SPACE_BETWEEN'; const a = figma.createRectangle(); a.resize(32, 32); seed.appendChild(a); out.seed = { from: seedName(), x: a.x }; }
return out;`;

export function holds(s) {
  const ok = [...s.HORIZONTAL, ...s.VERTICAL].every((x) => x === 0) && (!s.seed || s.seed.x === 8);
  const route = s.seed ? `; in a clone of the file's legacy frame ${JSON.stringify(s.seed.from)}, at ${s.seed.x}` : '; the legacy route did not run (no legacy frame in this file)';
  return { holds: ok, said: `a 32 px child in a 48 px SPACE_BETWEEN frame sits at ${s.HORIZONTAL[0]} across (${s.HORIZONTAL[1]} with a hidden sibling) and ${s.VERTICAL[0]} down (${s.VERTICAL[1]}), not centred at 8${route}` };
}
