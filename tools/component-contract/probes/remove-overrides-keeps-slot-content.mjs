/* figma-fact:remove-overrides-keeps-slot-content — removeOverrides() on an instance clears its own direct overrides (a
   fill set by hand on a layer inside it) and keeps what was put in its slot. Until this holds, figma-screens-repair
   never resets an instance whose subtree holds slot content. Built as a screen holds a card: a component Card with a
   frame Panel and a slot Body; an instance of it with a red Panel and a frame Mine put in Body; then removeOverrides()
   on the instance. Run by probe.mjs, in a scratch file only. */
export const code = `
const card = figma.createComponent(); card.name = 'Card'; card.resize(200, 120); page.appendChild(card);
const panel = figma.createFrame(); panel.name = 'Panel'; panel.resize(100, 40); panel.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; card.appendChild(panel);
const body = card.createSlot(); body.name = 'Body';
const inst = card.createInstance(); page.appendChild(inst);
const iPanel = inst.findOne((n) => n.name === 'Panel'), iBody = inst.findOne((n) => n.type === 'SLOT' && n.name === 'Body');
iPanel.fills = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }];
const mine = figma.createFrame(); mine.name = 'Mine'; mine.resize(20, 20); iBody.appendChild(mine);
const before = { overrides: (inst.overrides || []).map((o) => ({ id: o.id, fields: o.overriddenFields })), slot: iBody.children.map((c) => c.name) };
(typeof inst.removeOverrides === 'function' ? inst.removeOverrides() : inst.resetOverrides());
const slotAfter = inst.findOne((n) => n.type === 'SLOT' && n.name === 'Body');
const panelAfter = inst.findOne((n) => n.name === 'Panel');
return { before, after: { overrides: (inst.overrides || []).map((o) => ({ id: o.id, fields: o.overriddenFields })), slot: slotAfter ? slotAfter.children.map((c) => c.name) : null, panelRed: !!(panelAfter && panelAfter.fills[0] && panelAfter.fills[0].color.g === 0) } };`;

export function holds(s) {
  const kept = Array.isArray(s.after.slot) && s.after.slot.includes('Mine'), reset = !s.after.panelRed;
  return { holds: kept && reset, said: `before: slot ${JSON.stringify(s.before.slot)}, overrides ${JSON.stringify(s.before.overrides)}; after removeOverrides: slot ${JSON.stringify(s.after.slot)}, the panel ${s.after.panelRed ? 'still red' : 'reset'}, overrides ${JSON.stringify(s.after.overrides)}` };
}
