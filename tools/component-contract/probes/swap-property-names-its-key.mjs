/* figma-fact:swap-property-names-its-key — a nested instance an instance's own instance-swap property swaps keeps, read
   inside that instance, its `componentPropertyReferences.mainComponent`: the property's key, one of the instance's own
   `componentProperties`, whose value names the component it now is. Its main differs from its counterpart's in the
   instance's main, as a variant switched on it does (figma-fact:nested-variant-not-in-overrides), and the instance's
   `overrides` list only its own componentProperties. So a walk can tell a swap the instance's props already say from
   one they do not. Built as one library's list item holds its reveal button: an icon set Glyph (A, B), a component
   Button whose icon is an instance of A bound to an instance-swap property, a component Host holding an instance of
   Button whose property is set to B; then an instance of Host. Run by probe.mjs. */
export const code = `
const glyph = (name) => { const c = figma.createComponent(); c.name = name; c.resize(10, 10); page.appendChild(c); return c; };
const a = glyph('Glyph A'), b = glyph('Glyph B');
const button = figma.createComponent(); button.name = 'Button'; page.appendChild(button);
const icon = a.createInstance(); button.appendChild(icon);
const key = button.addComponentProperty('Icon', 'INSTANCE_SWAP', a.id);
icon.componentPropertyReferences = { mainComponent: key };
const host = figma.createComponent(); host.name = 'Host'; page.appendChild(host);
const inst = button.createInstance(); host.appendChild(inst);
inst.setProperties({ [key]: b.id });
const top = host.createInstance(); page.appendChild(top);
const read = async (n) => {
  const nested = n.children[0], m = await nested.getMainComponentAsync();
  const refs = nested.componentPropertyReferences || {};
  return { refKey: refs.mainComponent === key, inProps: !!(refs.mainComponent && refs.mainComponent in n.componentProperties),
    value: n.componentProperties[key] && n.componentProperties[key].value === b.id, main: m.id === b.id ? 'B' : m.id === a.id ? 'A' : '?',
    overrides: (n.overrides || []).map((o) => ({ own: o.id === n.id, fields: o.overriddenFields })) };
};
return { inHost: await read(inst), inInstance: await read(top.children[0]), counterpartMain: (await icon.getMainComponentAsync()).id === a.id ? 'A' : '?' };`;

export function holds(s) {
  const each = ['inHost', 'inInstance'].every((k) => s[k].refKey && s[k].inProps && s[k].value && s[k].main === 'B');
  const fmt = (k) => `${k}: the icon's reference names the button's key ${s[k].refKey}, among its componentProperties ${s[k].inProps}, set to B ${s[k].value}; the icon's main ${s[k].main}; the button's overrides ${JSON.stringify(s[k].overrides)}`;
  return { holds: each && s.counterpartMain === 'A', said: `${fmt('inHost')}; ${fmt('inInstance')}; its counterpart's main ${s.counterpartMain}` };
}
