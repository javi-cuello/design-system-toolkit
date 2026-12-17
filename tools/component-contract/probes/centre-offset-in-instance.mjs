/* exploratory: how an absolute CENTER-constrained hugging frame sits in an instance resized by an odd change, and how wide
   auto-width texts are stored. Run by probe.mjs. */
export const code = `
const r2 = (v) => Math.round(v * 1000) / 1000;
const make = (name, y, h2) => {
  const main = figma.createComponent(); main.name = name; page.appendChild(main);
  main.layoutMode = 'VERTICAL'; main.paddingLeft = main.paddingRight = main.paddingTop = main.paddingBottom = 16;
  main.primaryAxisAlignItems = 'CENTER'; main.counterAxisAlignItems = 'CENTER';
  main.primaryAxisSizingMode = 'FIXED'; main.counterAxisSizingMode = 'FIXED'; main.resize(360, 379);
  const t = figma.createFrame(); t.name = 'text'; main.appendChild(t); t.layoutMode = 'VERTICAL'; t.itemSpacing = 4;
  t.primaryAxisSizingMode = 'AUTO'; t.counterAxisSizingMode = 'AUTO'; t.fills = [];
  const a = figma.createRectangle(); a.name = 'a'; t.appendChild(a); a.resize(29, 16);
  const b = figma.createRectangle(); b.name = 'b'; t.appendChild(b); b.resize(40, h2);
  t.layoutPositioning = 'ABSOLUTE'; t.constraints = { horizontal: 'CENTER', vertical: 'CENTER' }; t.x = 160; t.y = y;
  return main;
};
const read = (n) => { const t = n.findOne((x) => x.name === 'text'); return { y: r2(t.y), h: r2(t.height), bottom: r2(n.height - t.y - t.height) }; };
const out = {};
for (const [name, y, h2, to, hide] of [
  ['odd+0.5 to 80', 134, 92, 80, false], ['odd+0.5 to 80 hidden', 134, 92, 80, true], ['odd+0.5 to 81', 134, 92, 81, false],
  ['odd-0.5 to 80', 133, 92, 80, false], ['exact 133.5 to 80', 133.5, 92, 80, false], ['offset+2.5 to 80', 136, 92, 80, false],
  ['even 0 to 80 (h111)', 134, 91, 80, false], ['odd+0.5 to 80.5', 134, 92, 80.5, false]]) {
  const m = make(name, y, h2); const i = m.createInstance(); page.appendChild(i);
  if (hide) i.findOne((x) => x.name === 'b').visible = false;
  i.resize(360, to);
  out[name] = { main: read(m), inst: read(i) };
}
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
out.texts = {};
for (const [s, ls] of [['slot', 0], ['M', 0], ['M', 0.5], ['Typography', 0], ['See design guideline', 0], ['10', 0.1], ['il', 0], ['iiii', 0]]) {
  const t = figma.createText(); page.appendChild(t); t.fontSize = 12; t.characters = s; t.letterSpacing = { unit: 'PIXELS', value: ls }; t.textAutoResize = 'WIDTH_AND_HEIGHT';
  out.texts[s + '@' + ls] = t.width;
}
return out;`;

export function holds(s) {
  return { holds: true, said: JSON.stringify(s) };
}
