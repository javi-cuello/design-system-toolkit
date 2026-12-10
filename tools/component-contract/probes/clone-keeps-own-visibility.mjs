/* figma-fact:clone-keeps-own-visibility — a clone of a hidden instance is hidden, and stays hidden after its overrides
   are reset (resetOverrides takes back what is overridden inside it, never the instance's own visibility), where a new
   instance of the same main is shown; set shown, it shows. The drawing's exposed seed (to-figma born) is such a clone, so
   it is shown there. Needs no library file. Run by probe.mjs. */
export const code = `
const main = figma.createComponent(); page.appendChild(main); main.resize(20, 20);
const host = figma.createComponent(); page.appendChild(host);
const seed = main.createInstance(); host.appendChild(seed); seed.visible = false;
const held = figma.createComponent(); page.appendChild(held);
const c = seed.clone(); held.appendChild(c);
const out = { cloned: c.visible };
c.resetOverrides();
out.reset = c.visible;
const fresh = main.createInstance(); held.appendChild(fresh);
out.fresh = fresh.visible;
c.visible = true;
out.shown = c.visible;
return out;`;

export function holds(s) {
  return { holds: s.cloned === false && s.reset === false && s.fresh === true && s.shown === true,
    said: `a clone of a hidden instance: ${s.cloned ? 'shown' : 'hidden'}; its overrides reset: ${s.reset ? 'shown' : 'hidden'}; a new instance of its main: ${s.fresh ? 'shown' : 'hidden'}; the clone set shown: ${s.shown ? 'shown' : 'hidden'}` };
}
