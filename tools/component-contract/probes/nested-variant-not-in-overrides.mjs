/* figma-fact:nested-variant-not-in-overrides — a nested instance switched to another variant of its set (setProperties on
   a variant axis, or swapComponent) inside an instance is not in the enclosing instance's `overrides`, nor in its own;
   what tells it is the nested instance's main, another than its counterpart's in the enclosing instance's main. A
   boolean set on it the same way is listed. Built as one library's dropdown holds its menu: a set Item (Type=A, B), a
   component Menu holding an instance of Item A, and a component Host holding an instance of Menu whose item is switched
   to B; then an instance of Host. Run by probe.mjs. */
export const code = `
const item = (type) => { const c = figma.createComponent(); c.name = 'Type=' + type; c.resize(20 + (type === 'B' ? 20 : 0), 10); page.appendChild(c); return c; };
const a = item('A'), b = item('B');
const set = figma.combineAsVariants([a, b], page); set.name = 'Item';
const flag = set.addComponentProperty('Flag', 'BOOLEAN', true);
const dot = figma.createRectangle(); dot.resize(4, 4); a.appendChild(dot); dot.componentPropertyReferences = { visible: flag };
const dot2 = figma.createRectangle(); dot2.resize(4, 4); b.appendChild(dot2); dot2.componentPropertyReferences = { visible: flag };
const menu = figma.createComponent(); menu.name = 'Menu'; page.appendChild(menu);
const it = a.createInstance(); menu.appendChild(it);
const it2 = a.createInstance(); menu.appendChild(it2);
const host = (how) => { const h = figma.createComponent(); h.name = 'Host ' + how; page.appendChild(h); const m = menu.createInstance(); h.appendChild(m); return { h, m }; };
const ov = (n) => (n.overrides || []).map((o) => ({ id: o.id, fields: o.overriddenFields }));
const mainId = async (n) => (await n.getMainComponentAsync()).id;
const out = {};
for (const how of ['setProperties', 'swapComponent', 'boolean']) {
  const { h, m } = host(how);
  const nested = m.children[0];
  if (how === 'setProperties') nested.setProperties({ Type: 'B' });
  else if (how === 'swapComponent') nested.swapComponent(b);
  else nested.setProperties({ [flag]: false });
  const top = h.createInstance(); page.appendChild(top);
  const topMenu = top.children[0], topNested = topMenu.children[0];
  out[how] = {
    inHost: { menuOverrides: ov(m), nestedOverrides: ov(nested), nestedMain: (await mainId(nested)) === b.id ? 'B' : 'A', counterpartMain: (await mainId(it)) === b.id ? 'B' : 'A', nestedProps: nested.componentProperties.Type.value },
    inInstance: { hostOverrides: ov(top), menuOverrides: ov(topMenu), nestedOverrides: ov(topNested), nestedMain: (await mainId(topNested)) === b.id ? 'B' : 'A' },
  };
}
return out;`;

export function holds(s) {
  const sw = ['setProperties', 'swapComponent'];
  const silent = sw.every((k) => s[k].inHost.menuOverrides.length === 0 && s[k].inHost.nestedOverrides.length === 0 && s[k].inInstance.hostOverrides.length === 0 && s[k].inInstance.menuOverrides.length === 0 && s[k].inInstance.nestedOverrides.length === 0);
  const told = sw.every((k) => s[k].inHost.nestedMain === 'B' && s[k].inHost.counterpartMain === 'A' && s[k].inInstance.nestedMain === 'B');
  const listed = s.boolean.inHost.menuOverrides.length > 0;
  const fmt = (k) => `${k}: the menu's overrides ${JSON.stringify(s[k].inHost.menuOverrides)}, the item's ${JSON.stringify(s[k].inHost.nestedOverrides)}, in an instance of the host ${JSON.stringify(s[k].inInstance.hostOverrides)}; the item's main ${s[k].inHost.nestedMain}, its counterpart's ${s[k].inHost.counterpartMain}`;
  return { holds: silent && told && listed, said: `${fmt('setProperties')}; ${fmt('swapComponent')}; a boolean set the same way: the menu's overrides ${JSON.stringify(s.boolean.inHost.menuOverrides)}` };
}
