/* figma-fact:expose-needs-property-reference — a nested instance of a lone component can be exposed only when the
   component's layers reference one of its properties; one of a variant set's component is exposed whatever they
   reference; a clone of an exposed instance of such a component keeps its exposure into any component (not onto a page),
   which is how a drawing gives one the library stores exposed. The exposed instance the clone comes from is made here
   (exposed while a layer references a property, the link then taken off: the library's own state), so the probe needs
   the fresh probe file and no library file. Run by probe.mjs. */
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
// the route: a clone of an exposed instance of the lone main, its overrides reset, held in a component, then moved to another
const seedHost = figma.createComponent(); page.appendChild(seedHost); const seed = inner.createInstance(); seedHost.appendChild(seed);
t.componentPropertyReferences = { characters: k }; seed.isExposedInstance = true; t.componentPropertyReferences = {};
out.seedKept = seed.isExposedInstance;
out.freshAgain = tried(() => { const f = inner.createInstance(); outer.appendChild(f); f.isExposedInstance = true; });
const held = figma.createComponent(); page.appendChild(held); const c = seed.clone(); held.appendChild(c); c.resetOverrides();
out.cloneHeld = c.isExposedInstance;
const home = figma.createComponent(); page.appendChild(home); home.appendChild(c);
out.cloneMoved = c.isExposedInstance;
const top = home.createInstance(); page.appendChild(top);
out.listed = top.exposedInstances.length;
const c2 = seed.clone(); page.appendChild(c2);
out.cloneOnPage = c2.isExposedInstance;
return out;`;

export function holds(s) {
  const ok = /^threw: .*Can only expose instances that have exposed nested instances or children with component property references/.test(s.unreferenced) && s.referenced === 'exposed' && s.variantUnreferenced === 'exposed';
  const route = s.seedKept === true && /^threw: /.test(s.freshAgain) && s.cloneHeld === true && s.cloneMoved === true && s.listed === 1 && s.cloneOnPage === false;
  return { holds: ok && route, said: `a lone main declaring a TEXT property no layer references: ${s.unreferenced}; its text linked: ${s.referenced}; a variant set's with an unreferenced TEXT property: ${s.variantUnreferenced}; a lone main's instance exposed while linked, the link then taken off: ${s.seedKept ? 'still exposed' : 'unexposed'}, a new one on it: ${s.freshAgain}; its clone held in a component: ${s.cloneHeld ? 'exposed' : 'not'}, moved to another: ${s.cloneMoved ? 'exposed' : 'not'}, listed by the component's instance: ${s.listed}, put on a page: ${s.cloneOnPage ? 'exposed' : 'unexposed'}` };
}
