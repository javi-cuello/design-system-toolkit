/* figma-fact:slot-property-on-frame-drops-links — a frame given a slot property keeps its node but its sublayers'
   links are dropped, as a move into a slot drops them. Run by probe.mjs. */
export const code = `
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const c = figma.createComponent(); page.appendChild(c); c.layoutMode = 'VERTICAL';
const tk = c.addComponentProperty('Text', 'TEXT', 'hi');
const fr = figma.createFrame(); c.appendChild(fr); const t = figma.createText(); t.characters = 'hi'; fr.appendChild(t);
t.componentPropertyReferences = { characters: tk };
const out = { before: t.componentPropertyReferences };
const sk = c.addComponentProperty('Content', 'SLOT', '');
fr.componentPropertyReferences = { slotContentId: sk };
out.frame = [fr.type, fr.removed, (fr.componentPropertyReferences || {}).slotContentId === sk]; out.after = t.componentPropertyReferences;
const slot = c.createSlot(), m = figma.createText(); m.characters = 'hi'; c.appendChild(m); m.componentPropertyReferences = { characters: tk };
out.movedBefore = m.componentPropertyReferences; slot.appendChild(m); out.movedAfter = m.componentPropertyReferences;
return out;`;

const linked = (r) => !!(r && r.characters), none = (r) => !r || !Object.keys(r).length;
export function holds(s) {
  const ok = linked(s.before) && s.frame[0] === 'FRAME' && !s.frame[1] && s.frame[2] && none(s.after) && linked(s.movedBefore) && none(s.movedAfter);
  return { holds: ok, said: `a linked text's references ${JSON.stringify(s.before)}, after its frame took the slot property (the frame kept, ${s.frame[0]}) ${JSON.stringify(s.after)}; a linked text moved into a slot ${JSON.stringify(s.movedBefore)} then ${JSON.stringify(s.movedAfter)}` };
}
