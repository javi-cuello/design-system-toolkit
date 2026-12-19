/* figma-fact:auto-line-height-is-hhea — a text at Auto line height draws each line at the font's hhea line box, fontSize ×
   (hhea ascender − hhea descender + hhea lineGap) / unitsPerEm, rounded to the nearest whole px, line by line. Each
   font's three candidate ratios are read from its own file (IBM Plex Sans from @fontsource's woff2, Geneva from macOS's
   /System/Library/Fonts/Geneva.ttf): Plex's hhea and OS/2 typo agree (1.3) and its win box differs (1.395); Geneva's
   hhea (1.3335), typo (1.0835) and win (1.1743) all differ, so it alone tells hhea from typo. Sizes whose products fall
   either side of a half rule out rounding up or down, a product on a half (5 px: 6.5, 25 px: 32.5) rules out rounding a half to even, and a two-line text rules out rounding the whole box once.
   Geneva is a macOS face: where Figma loads none, the run fails and does not hold. Run by probe.mjs. */
export const RATIOS = { 'IBM Plex Sans': { hhea: 1.3, typo: 1.3, win: 1.395 }, Geneva: { hhea: 2731 / 2048, typo: 2219 / 2048, win: 2405 / 2048 } };
export const CASES = [['IBM Plex Sans', 5, 1], ['IBM Plex Sans', 9, 1], ['IBM Plex Sans', 12, 1], ['IBM Plex Sans', 13, 1], ['IBM Plex Sans', 14, 1], ['IBM Plex Sans', 16, 1], ['IBM Plex Sans', 24, 1], ['IBM Plex Sans', 25, 1], ['IBM Plex Sans', 12, 2], ['IBM Plex Sans', 24, 2], ['Geneva', 12, 1], ['Geneva', 24, 1], ['Geneva', 100, 1]];
export const code = `
const CASES = ${JSON.stringify(CASES)};
// (each face loaded before the loop: an await inside the loop, in the probe's wrapper, hung the plugin, 2026-12-19; a
// face Figma cannot load throws, the run's error)
await Promise.all([...new Set(CASES.map(([family]) => family))].map((family) => figma.loadFontAsync({ family, style: 'Regular' })));
const out = {};
for (const [family, size, lines] of CASES) {
  const t = figma.createText(); page.appendChild(t); t.fontName = { family, style: 'Regular' }; t.fontSize = size; t.lineHeight = { unit: 'AUTO' };
  t.textAutoResize = 'WIDTH_AND_HEIGHT'; t.characters = Array(lines).fill('AI').join('\\n');
  out[family + '@' + size + 'x' + lines] = { height: t.height };
}
return out;`;
export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  const rows = CASES.map(([family, size, lines]) => [family, size, lines, s[`${family}@${size}x${lines}`]]);
  if (rows.some(([, , , v]) => !v)) return { holds: false, said: `unread: ${rows.filter(([, , , v]) => !v).map(([f, z, l]) => `${f}@${z}x${l}`).join(', ')}` };
  const at = (family, size, lines, k) => lines * Math.round(size * RATIOS[family][k]);
  const hhea = rows.every(([f, z, l, v]) => v.height === at(f, z, l, 'hhea'));
  // (and neither other box, nor the whole box rounded once, draws every case)
  const others = ['typo', 'win'].every((k) => rows.some(([f, z, l, v]) => v.height !== at(f, z, l, k)))
    && rows.some(([f, z, l, v]) => l > 1 && v.height !== Math.round(l * z * RATIOS[f].hhea));
  return { holds: hhea && others, said: rows.map(([f, z, l, v]) => `${f}@${z}x${l}: ${v.height} (hhea ${at(f, z, l, 'hhea')}, typo ${at(f, z, l, 'typo')}, win ${at(f, z, l, 'win')})`).join('; ') };
}
