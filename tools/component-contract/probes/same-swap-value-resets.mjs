/* figma-fact:same-swap-value-resets — setProperties on an instance with an instance-swap property set to the component
   it already holds resets that swapped instance's own overrides as its main sets them (a button's icon glyph the
   button's main colours inverse comes back as the icon's own default), where removeOverrides alone keeps them. The
   ground truth (truth.js, which sets every instance's props back after a reset) called real three clusters whose value
   every main's copy holds (a sidebar's avatar icon purple, a dialog's back-button icon, a page header's hidden primary
   button icon): this settles whether that is Figma's reset or the truth's own setProperties. Built as a button whose
   main recolours its nested icon's glyph; an instance of it; then setProperties with the same icon, then
   removeOverrides. Run by probe.mjs, in a scratch file only. */
export const code = `
const icon = figma.createComponent(); icon.name = 'house'; icon.resize(20, 20); page.appendChild(icon);
const glyph = figma.createRectangle(); glyph.name = 'Icon'; glyph.resize(16, 16); glyph.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }]; icon.appendChild(glyph);
const button = figma.createComponent(); button.name = 'Button'; button.resize(100, 40); page.appendChild(button);
const nested = icon.createInstance(); button.appendChild(nested);
const key = button.addComponentProperty('Icon', 'INSTANCE_SWAP', icon.id);
nested.componentPropertyReferences = { mainComponent: key };
nested.children[0].fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
const inst = button.createInstance(); page.appendChild(inst);
const read = () => Math.round(inst.children[0].children[0].fills[0].color.r * 255);
const before = read();
inst.setProperties({ [key]: icon.id });
const afterSameSwap = read();
inst.removeOverrides();
const afterReset = read();
return { before, afterSameSwap, afterReset };`;

export function holds(s) {
  return { holds: s.before === 255 && s.afterSameSwap !== 255, said: `the glyph: ${s.before} before, ${s.afterSameSwap} after setProperties with the same icon, ${s.afterReset} after removeOverrides (255 is the button's inverse, 26 the icon's own)` };
}
