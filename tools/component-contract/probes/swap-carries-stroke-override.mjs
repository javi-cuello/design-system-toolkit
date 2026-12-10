/* figma-fact:swap-carries-stroke-override — a nested instance whose stroke its component overrides (a slot's placeholder
   given a border), swapped through an instance-swap property to a component that paints no stroke, keeps that stroke:
   the swap carries the override over, listed among the swapped instance's own overrides. Emptied (strokes = []), it
   paints none, as its new main. Needs no library file. Run by probe.mjs. */
export const code = `
const holder = figma.createComponent(); page.appendChild(holder); holder.name = 'Placeholder'; holder.resize(40, 20);
const target = figma.createComponent(); page.appendChild(target); target.name = 'Header'; target.resize(40, 20);
const outer = figma.createComponent(); page.appendChild(outer); outer.name = 'Nav';
const slot = holder.createInstance(); outer.appendChild(slot);
slot.strokes = [{ type: 'SOLID', color: { r: 1, g: 0, b: 1 } }];
const k = outer.addComponentProperty('slot', 'INSTANCE_SWAP', holder.id);
slot.componentPropertyReferences = { mainComponent: k };
const nav = outer.createInstance(); page.appendChild(nav);
nav.setProperties({ [k]: target.id });
const swapped = nav.children[0];
const main = await swapped.getMainComponentAsync();
const out = { swappedTo: main && main.name, mainStrokes: main ? main.strokes.length : null, strokes: swapped.strokes.length,
  listed: swapped.overrides.filter((o) => o.id === swapped.id).flatMap((o) => o.overriddenFields).includes('strokes') };
swapped.strokes = [];
out.emptied = swapped.strokes.length;
return out;`;

export function holds(s) {
  return { holds: s.swappedTo === 'Header' && s.mainStrokes === 0 && s.strokes === 1 && s.listed === true && s.emptied === 0,
    said: `a placeholder with its stroke overridden, swapped to ${s.swappedTo} (its main painting ${s.mainStrokes} stroke(s)): ${s.strokes} stroke(s), ${s.listed ? 'listed' : 'not listed'} among its own overrides; emptied: ${s.emptied}` };
}
