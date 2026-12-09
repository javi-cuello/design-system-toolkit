/* figma-fact:instance-text-keeps-stale-measure — an auto-width text drawn through the plugin API always takes the width
   its words take: resizing it, in an instance or its main, or turning it fixed, resizing and turning it back, leaves
   no auto-width text at another width, and its words set again in an instance read the main's width. So a library's
   instance text stored auto-width at a width its words no longer take cannot be drawn. Run by probe.mjs. */
export const code = `
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const c = figma.createComponent(); page.appendChild(c); c.layoutMode = 'HORIZONTAL'; c.primaryAxisSizingMode = 'AUTO'; c.counterAxisSizingMode = 'AUTO';
const t = figma.createText(); t.characters = '••••••••'; t.fontSize = 16; t.textAutoResize = 'WIDTH_AND_HEIGHT'; c.appendChild(t);
const measure = t.width, out = { measure };
const i = c.createInstance(); page.appendChild(i); const it = i.children[0];
try { it.resize(measure * 0.6, it.height); } catch (e) { out.instanceResizeThrew = String(e.message || e); }
out.instanceResized = [it.width, it.textAutoResize];
it.characters = '••••••••'; out.instanceWordsSet = [it.width, it.textAutoResize, i.width];
t.textAutoResize = 'NONE'; t.resize(measure * 0.6, t.height); t.textAutoResize = 'WIDTH_AND_HEIGHT'; out.mainFixedResizedBack = [t.width, t.textAutoResize];
const u = figma.createText(); page.appendChild(u); u.characters = '••••••••'; u.fontSize = 16; u.textAutoResize = 'WIDTH_AND_HEIGHT'; u.resize(measure * 0.6, u.height); out.freeResized = [u.width, u.textAutoResize];
return out;`;

export function holds(s) {
  const auto = (a) => a[1] !== 'WIDTH_AND_HEIGHT' || a[0] === s.measure; // (an auto-width one at another width is the refused state)
  const ok = [s.instanceResized, s.instanceWordsSet, s.mainFixedResizedBack, s.freeResized].every(auto) && s.instanceWordsSet[0] === s.measure;
  return { holds: ok, said: `eight bullets at 16 measure ${s.measure}; an instance's copy resized to 60% reads ${s.instanceResized.join(', ')}${s.instanceResizeThrew ? ` (threw: ${s.instanceResizeThrew})` : ''}; its words set again ${s.instanceWordsSet[0]}; the main's turned fixed, resized and back ${s.mainFixedResizedBack.join(', ')}; a free one resized ${s.freeResized.join(', ')}: no auto-width text at another width` };
}
