/* figma-fact:space-between-lone-child-stored-centred — an auto layout frame spacing its children between places a lone
   child at its start when drawn through the plugin API (with or without a hidden sibling): new frames take Figma's new
   auto layout version, where a single child aligns to the start; the legacy version, which a library's frame can still
   be on, centred it (help.figma.com/hc/articles/42031586813719). Run by probe.mjs. */
export const code = `
const out = {};
for (const dir of ['HORIZONTAL', 'VERTICAL']) {
  const f = figma.createFrame(); page.appendChild(f); f.layoutMode = dir; f.primaryAxisAlignItems = 'SPACE_BETWEEN'; f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.resize(48, 48);
  const a = figma.createRectangle(); a.resize(32, 32); f.appendChild(a); out[dir] = [dir === 'HORIZONTAL' ? a.x : a.y];
  const h = figma.createRectangle(); h.resize(10, 10); h.visible = false; f.appendChild(h); out[dir].push(dir === 'HORIZONTAL' ? a.x : a.y);
}
return out;`;

export function holds(s) {
  const ok = [...s.HORIZONTAL, ...s.VERTICAL].every((x) => x === 0);
  return { holds: ok, said: `a 32 px child in a 48 px SPACE_BETWEEN frame sits at ${s.HORIZONTAL[0]} across (${s.HORIZONTAL[1]} with a hidden sibling) and ${s.VERTICAL[0]} down (${s.VERTICAL[1]}), not centred at 8` };
}
