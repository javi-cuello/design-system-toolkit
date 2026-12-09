/* figma-fact:expose-needs-property-reference — a nested instance of a lone component can be exposed only when the
   component's layers reference one of its properties; one of a variant set's component is exposed whatever they
   reference. Run by probe.mjs. */
export const code = `
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const tried = (f) => { try { f(); return 'exposed'; } catch (e) { return 'threw: ' + String(e.message || e); } };
const inner = figma.createComponent(); page.appendChild(inner); const t = figma.createText(); t.characters = 'a'; inner.appendChild(t);
const k = inner.addComponentProperty('Label', 'TEXT', 'a');
const outer = figma.createComponent(); page.appendChild(outer); const n = inner.createInstance(); outer.appendChild(n);
const out = { unreferenced: tried(() => { n.isExposedInstance = true; }) };
t.componentPropertyReferences = { characters: k };
out.referenced = tried(() => { n.isExposedInstance = true; });
const a = figma.createComponent(), b = figma.createComponent(); a.name = 'Probe=A'; b.name = 'Probe=B';
for (const v of [a, b]) { const x = figma.createText(); x.characters = 'x'; v.appendChild(x); page.appendChild(v); }
const set = figma.combineAsVariants([a, b], page); set.addComponentProperty('Label', 'TEXT', 'x');
const outer2 = figma.createComponent(); page.appendChild(outer2); const m = a.createInstance(); outer2.appendChild(m);
out.variantUnreferenced = tried(() => { m.isExposedInstance = true; });
return out;`;

export function holds(s) {
  const ok = /^threw: .*Can only expose instances that have exposed nested instances or children with component property references/.test(s.unreferenced) && s.referenced === 'exposed' && s.variantUnreferenced === 'exposed';
  return { holds: ok, said: `a lone main declaring a TEXT property no layer references: ${s.unreferenced}; its text linked: ${s.referenced}; a variant set's with an unreferenced TEXT property: ${s.variantUnreferenced}` };
}
