/* figma-fact:decoration-details-need-a-decoration — a text's decoration style, offset, thickness and colour read null and
   are refused while none of it is underlined. Run by probe.mjs. */
export const code = `
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const F = { textDecorationStyle: 'WAVY', textDecorationOffset: { value: 3, unit: 'PIXELS' }, textDecorationThickness: { value: 8, unit: 'PERCENT' }, textDecorationColor: { value: { type: 'SOLID', color: { r: 1, g: 0, b: 0 } } }, textDecorationSkipInk: false };
const out = {};
for (const how of ['none', 'part', 'whole']) {
  const t = figma.createText(); page.appendChild(t); t.fontName = { family: 'Inter', style: 'Regular' }; t.characters = 'abcdefghij';
  if (how === 'whole') t.textDecoration = 'UNDERLINE'; if (how === 'part') t.setRangeTextDecoration(0, 5, 'UNDERLINE');
  out[how] = {};
  for (const [f, v] of Object.entries(F)) { const say = () => (t[f] === figma.mixed ? 'mixed' : JSON.stringify(t[f])), before = say(); let wrote = 'taken'; try { t[f] = v; } catch (e) { wrote = 'refused'; } out[how][f] = [before, wrote, say()]; }
}
return out;`;

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  const four = ['textDecorationStyle', 'textDecorationOffset', 'textDecorationThickness', 'textDecorationColor'];
  return { holds: four.every((f) => s.none[f][0] === 'null' && s.none[f][1] === 'refused' && s.whole[f][0] !== 'null' && s.whole[f][1] === 'taken'),
    said: Object.entries(s).map(([how, x]) => `${how}: ${Object.entries(x).map(([f, [a, w, b]]) => `${f.replace('textDecoration', '')} ${a} ${w} ${b}`).join(', ')}`).join('; ') };
}
