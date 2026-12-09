/* figma-fact:slot-sublayer-refuses-links — a layer inside a component's slot cannot be linked to a component property
   (text or visibility). Run by probe.mjs. */
export const code = `
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const tried = (f) => { try { f(); return 'linked'; } catch (e) { return 'threw: ' + String(e.message || e); } };
const c = figma.createComponent(); page.appendChild(c); c.layoutMode = 'VERTICAL';
const tk = c.addComponentProperty('Text', 'TEXT', 'hi'), bk = c.addComponentProperty('Show', 'BOOLEAN', true);
const slot = c.createSlot(), t = figma.createText(); t.characters = 'hi'; slot.appendChild(t);
const out = { slot: slot.type, text: tried(() => { t.componentPropertyReferences = { characters: tk }; }), visible: tried(() => { t.componentPropertyReferences = { visible: bk }; }) };
const ctl = figma.createText(); ctl.characters = 'hi'; c.appendChild(ctl); out.control = tried(() => { ctl.componentPropertyReferences = { characters: tk }; });
return out;`;

const REFUSED = /^threw: .*Cannot set component property references on slot sublayer/;
export function holds(s) {
  const ok = s.slot === 'SLOT' && REFUSED.test(s.text) && REFUSED.test(s.visible) && s.control === 'linked';
  return { holds: ok, said: `a text in a slot linked to a TEXT property: ${s.text}; to a BOOLEAN: ${s.visible}; the same text beside the slot: ${s.control}` };
}
