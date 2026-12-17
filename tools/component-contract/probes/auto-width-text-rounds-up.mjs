/* figma-fact:auto-width-text-rounds-up — an auto-width text (WIDTH_AND_HEIGHT) is as wide as its words' advance rounded
   up to a whole px. The advance is measured from the same words in a fixed 300 box, left and then right aligned: their
   ink moves by 300 less the advance (absoluteRenderBounds against the layer's own x). Several words, sizes and letter
   spacings, fractions above and below a half among them, so rounding to the nearest px is ruled out. Run by probe.mjs. */
export const CASES = [['slot', 12, 0], ['M', 12, 0], ['M', 12, 0.5], ['Typography', 12, 0], ['See design guideline', 12, 0], ['10', 12, 0.1], ['il', 12, 0], ['iiii', 12, 0], ['Headline', 16, 0], ['Subhead', 14, 0.25], ['Supporting text', 14, 0.25]];
export const code = `
const CASES = ${JSON.stringify(CASES)};
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const make = (s, size, ls, auto, align) => { const t = figma.createText(); page.appendChild(t); t.fontSize = size; t.characters = s; t.letterSpacing = { unit: 'PIXELS', value: ls };
  if (auto) t.textAutoResize = 'WIDTH_AND_HEIGHT'; else { t.textAutoResize = 'HEIGHT'; t.resize(300, t.height); t.textAlignHorizontal = align; } return t; };
const out = {};
for (const [s, size, ls] of CASES) {
  const a = make(s, size, ls, true), l = make(s, size, ls, false, 'LEFT'), r = make(s, size, ls, false, 'RIGHT');
  const ink = (t) => t.absoluteRenderBounds.x - t.absoluteTransform[0][2];
  out[s + '@' + size + '/' + ls] = { auto: a.width, inkLeft: ink(l), inkRight: ink(r), box: 300 };
}
return out;`;
const advance = (v) => v.box - (v.inkRight - v.inkLeft);
export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  const rows = CASES.map(([t, size, ls]) => [`${t}@${size}/${ls}`, s[`${t}@${size}/${ls}`]]);
  if (rows.some(([, v]) => !v)) return { holds: false, said: 'a case went unread' };
  // (each auto width the advance rounded up; and some advance below a half past a whole px, where rounding to the nearest would differ)
  const up = rows.every(([, v]) => v.auto === Math.ceil(advance(v) - 0.001) && v.auto - advance(v) < 1);
  const telling = rows.some(([, v]) => advance(v) % 1 > 0.001 && advance(v) % 1 < 0.5);
  return { holds: up && telling, said: rows.map(([k, v]) => `${k}: auto ${v.auto}, advance ${+advance(v).toFixed(3)}`).join('; ') };
}
