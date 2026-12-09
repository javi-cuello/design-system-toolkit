/* figma-fact:hidden-children-keep-size — what a hugging auto layout frame measures when its children are hidden through
   the plugin API, and whether a library's frame stored hugging at its children's size with all of them hidden can be
   drawn. Run by probe.mjs. */
export const code = `
const sz = (f) => [f.width, f.height];
const hug = (pad, n) => { const f = figma.createFrame(); page.appendChild(f); f.layoutMode = 'HORIZONTAL'; f.itemSpacing = 8; f.fills = [];
  f.paddingTop = f.paddingRight = f.paddingBottom = f.paddingLeft = pad;
  for (let i = 0; i < n; i++) { const r = figma.createRectangle(); r.resize(16, 16); f.appendChild(r); }
  f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'AUTO'; return f; };
const out = {};
let f = hug(0, 2); out.shown = sz(f); f.children[1].visible = false; out.oneHidden = sz(f); f.children[0].visible = false; out.allHidden = sz(f);
f = hug(10, 2); out.paddedShown = sz(f); f.children.forEach((c) => { c.visible = false; }); out.paddedAllHidden = sz(f);
f = hug(0, 2); f.primaryAxisSizingMode = 'FIXED'; f.counterAxisSizingMode = 'FIXED'; f.children.forEach((c) => { c.visible = false; });
f.primaryAxisSizingMode = 'AUTO'; f.counterAxisSizingMode = 'AUTO'; out.fixedHiddenThenHug = sz(f);
// the library's case: a component's hugging frame whose layers a boolean hides, read in an instance with it off
const c = figma.createComponent(); page.appendChild(c); c.layoutMode = 'HORIZONTAL'; c.primaryAxisSizingMode = 'AUTO'; c.counterAxisSizingMode = 'AUTO';
const s = hug(0, 2); c.appendChild(s);
const k = c.addComponentProperty('Show', 'BOOLEAN', true); s.children.forEach((r) => { r.componentPropertyReferences = { visible: k }; });
const i = c.createInstance(); page.appendChild(i); i.setProperties({ [k]: false }); out.instanceHidden = sz(i.children[0]);
// a component's own frame, held fixed at its shown size while its layers are hidden, then hugging (derive's hugHeld)
const own = figma.createComponent(); page.appendChild(own); own.layoutMode = 'HORIZONTAL'; own.primaryAxisSizingMode = 'AUTO'; own.counterAxisSizingMode = 'AUTO';
const o = hug(0, 2); own.appendChild(o); o.layoutSizingHorizontal = 'FIXED'; o.layoutSizingVertical = 'FIXED'; o.children.forEach((x) => { x.visible = false; });
o.layoutSizingHorizontal = 'HUG'; o.layoutSizingVertical = 'HUG'; out.componentFrame = sz(o);
return out;`;

const is = (a, w, h) => a[0] === w && a[1] === h;
export function holds(s) {
  // the claim kept: a hugging frame keeps the size it had when its last shown child was hidden; it is not measured
  // again at its padding, so a frame stored at its shown size with every child hidden is drawable
  const ok = is(s.shown, 40, 16) && is(s.oneHidden, 16, 16) && is(s.allHidden, 16, 16) && is(s.paddedShown, 60, 36) && is(s.paddedAllHidden, 36, 36)
    && is(s.fixedHiddenThenHug, 40, 16) && is(s.instanceHidden, 40, 16) && is(s.componentFrame, 40, 16);
  return { holds: ok, said: `two 16 by 16 layers 8 apart, no padding, hug ${s.shown.join(' by ')}; one hidden ${s.oneHidden.join(' by ')}, both ${s.allHidden.join(' by ')} (the size at the last hide, not the padding's 0); padding 10, ${s.paddedShown.join(' by ')} then all hidden ${s.paddedAllHidden.join(' by ')}; fixed, hidden, then hugging ${s.fixedHiddenThenHug.join(' by ')}; an instance whose boolean hides both ${s.instanceHidden.join(' by ')}; a component's own frame held, hidden, then hugging ${s.componentFrame.join(' by ')}` };
}
