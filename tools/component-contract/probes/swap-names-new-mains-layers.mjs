/* figma-fact:swap-names-new-mains-layers — a nested instance swapped, by an instance-swap property or by swapComponent,
   in a component or in an instance of it: whose layer each id under it names (the new main's), and which layer of the new
   main takes a fill, a text style and a visibility overridden before the swap. A slot's content replaced: the same
   question. Needs no library file. Run by probe.mjs. */
export const code = `
const c1 = (r) => [{ type: 'SOLID', color: { r, g: 0, b: 0 } }];
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const style = figma.createTextStyle(); style.name = 'probe swap'; style.fontName = { family: 'Inter', style: 'Regular' }; style.fontSize = 31;
try {
const make = (name, kids) => { const c = figma.createComponent(); page.appendChild(c); c.name = name; c.resize(100, 100);
  for (const k of kids) { const n = k === 'Label' || k === 'Other' ? figma.createText() : figma.createRectangle(); if (n.type === 'TEXT') { n.fontName = { family: 'Inter', style: 'Regular' }; n.characters = 'x'; } n.name = k; n.fills = c1(0); c.appendChild(n); } return c; };
const old = make('Old', ['Alpha', 'Beta', 'Label', 'Hidden']);
const moved = make('Moved', ['Hidden', 'Label', 'Beta', 'Alpha']);
const renamed = make('Renamed', ['One', 'Two', 'Other', 'Four']);
const ids = (m) => Object.fromEntries(m.children.map((n) => [n.id, m.name + '/' + n.name]));
const names = { ...ids(old), ...ids(moved), ...ids(renamed) };
const change = async (n) => { const k = (x) => n.children.find((c) => c.name === x); k('Alpha').fills = c1(0.25); k('Beta').fills = c1(0.75); await k('Label').setTextStyleIdAsync(style.id); k('Hidden').visible = false; };
const read = (n) => n.children.map((c) => ({ names: names[c.id.split(';').pop()] || null, under: c.id.startsWith('I' + n.id.replace(/^I/, '') + ';'), name: c.name,
  red: c.fills.length ? Math.round(c.fills[0].color.r * 100) : null, styled: c.type === 'TEXT' ? c.textStyleId === style.id : null, visible: c.visible }));
const out = {};
for (const [to, main] of [['moved', moved], ['renamed', renamed]]) for (const how of ['property', 'swapComponent']) for (const where of ['component', 'instance']) {
  const outer = figma.createComponent(); page.appendChild(outer); outer.name = 'Outer'; const held = old.createInstance(); outer.appendChild(held);
  const k = outer.addComponentProperty('icon', 'INSTANCE_SWAP', old.id); held.componentPropertyReferences = { mainComponent: k };
  let host = outer, inst = held;
  if (where === 'instance') { host = outer.createInstance(); page.appendChild(host); inst = host.children[0]; }
  await change(inst);
  if (how === 'swapComponent') inst.swapComponent(main); else if (where === 'instance') host.setProperties({ [k]: main.id }); else outer.editComponentProperty(k, { defaultValue: main.id });
  out[to + ' ' + how + ' ' + where] = read(host.children[0]);
}
const outer = figma.createComponent(); page.appendChild(outer); const slot = outer.createSlot(); const first = old.createInstance(); slot.appendChild(first); await change(first);
const host = outer.createInstance(); page.appendChild(host);
const before = host.children[0].children[0]; out.slotBefore = read(before); const was = before.id;
before.remove(); host.children[0].appendChild(moved.createInstance());
const now = host.children[0].children[0]; out.slot = read(now); out.slotIds = { slot: slot.id, inInstance: host.children[0].id, content: first.id, was, now: now.id };
out.slotLayerIds = now.children.map((c) => c.id);
const twins = make('Twins', ['Twin', 'Twin']), later = make('Later', ['First', 'Twin', 'Twin']), other = make('OtherKind', ['Label']); other.children[0].name = 'Alpha';
const t = twins.createInstance(); page.appendChild(t); t.children[0].fills = c1(0.25); t.children[1].fills = c1(0.75); t.swapComponent(later); out.twins = read(t).map((x) => [x.name, x.red]);
const a = old.createInstance(); page.appendChild(a); a.children[0].fills = c1(0.25); a.swapComponent(other); out.otherKind = a.children.map((c) => [c.type, c.name, Math.round(c.fills[0].color.r * 100)]);
return out;
} finally { style.remove(); }`;
export function holds(s) {
  const LEFT = { Alpha: [25, true], Beta: [75, true], Label: [0, true], Hidden: [0, false] };
  const swaps = Object.entries(s).filter(([k]) => /^(moved|renamed) /.test(k));
  const newIds = swaps.length === 8 && swaps.every(([k, v]) => v.length === 4 && v.every((c) => c.under && c.names === `${k.startsWith('moved') ? 'Moved' : 'Renamed'}/${c.name}`));
  const byName = swaps.filter(([k]) => k.startsWith('moved')).every(([, v]) => v.every((c) => c.red === LEFT[c.name][0] && c.visible === LEFT[c.name][1] && c.styled !== false));
  const noName = swaps.filter(([k]) => k.startsWith('renamed')).every(([, v]) => v.every((c) => c.red === 0 && c.visible && !c.styled));
  const slot = s.slot.every((c) => c.names === `Moved/${c.name}` && c.red === 0 && c.visible && !c.styled);
  const twins = JSON.stringify(s.twins) === '[["First",0],["Twin",25],["Twin",75]]', kind = JSON.stringify(s.otherKind) === '[["TEXT","Alpha",25]]';
  return { holds: newIds && byName && noName && slot && twins && kind,
    said: `${swaps.length} swaps: every id under the instance names the new main's own layer ${newIds}; a fill, a text style and a hiding are on the new layer of the same name, whatever its place ${byName}, and gone where no name matches ${noName}; a slot's content replaced: its ids name the new content's layers and nothing of the old is kept ${slot} (ids ${JSON.stringify(s.slotIds)}, layers ${s.slotLayerIds.join(' ')}); two layers of one name, changed 25 and 75, swapped to a main with one more before them: ${JSON.stringify(s.twins)}; a rectangle's fill to a text of its name: ${JSON.stringify(s.otherKind)}` };
}
