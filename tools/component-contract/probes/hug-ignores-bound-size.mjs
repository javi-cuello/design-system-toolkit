/* figma-fact:hug-ignores-bound-size — an instance that hugs on an axis keeps a width or height bound to a variable there,
   and draws nothing of it: it is the size of its contents (or its minimum), whatever the variable holds, bound before
   on one axis or both, alone or in an auto layout row; bound while fixed and then set to hug, it loses the binding,
   so the stored state is drawn by binding after the hug (to-figma's toBound). The controls: an axis the instance holds fixed
   takes the variable's value; a frame without auto layout takes it; a frame (a plain one, or a component's own) loses the binding
   when set to hug, and a layer set to fill loses it (figma-fact:size-binding-inert-under-fill).
   Run by probe.mjs. */
export const code = `
const col = figma.variables.createVariableCollection('probe hug'), m = col.modes[0].modeId;
const v = figma.variables.createVariable('Width', col, 'FLOAT'); v.setValueForMode(m, 120);
const hv = figma.variables.createVariable('Height', col, 'FLOAT'); hv.setValueForMode(m, 60);
const mv = figma.variables.createVariable('Min', col, 'FLOAT'); mv.setValueForMode(m, 300);
const read = (n) => ({ w: n.width, h: n.height, sizing: (n.layoutSizingHorizontal || '-') + '/' + (n.layoutSizingVertical || '-'), bound: Object.keys(n.boundVariables || {}).filter((k) => /width|height/i.test(k)).sort() });
// (a component hugging a 40 by 20 rectangle, and an instance of it on the page or in a frame)
const hugComp = () => { const c = figma.createComponent(); page.appendChild(c); c.layoutMode = 'HORIZONTAL'; c.primaryAxisSizingMode = 'AUTO'; c.counterAxisSizingMode = 'AUTO'; const r = figma.createRectangle(); r.resize(40, 20); c.appendChild(r); return c; };
const inst = (into = page) => { const i = hugComp().createInstance(); into.appendChild(i); return i; };
try {
  const out = {};
  // an instance hugging, its width bound: then set to hug again, then the variable changed
  let i = inst(); i.setBoundVariable('width', v); out.instBound = read(i);
  i.layoutSizingHorizontal = 'HUG'; out.instHugAgain = read(i);
  v.setValueForMode(m, 200); out.instVarChanged = read(i); v.setValueForMode(m, 120);
  // hug set after the binding: bound while fixed, then hugging
  i = inst(); i.layoutSizingHorizontal = 'FIXED'; i.setBoundVariable('width', v); out.fixedBound = read(i);
  i.layoutSizingHorizontal = 'HUG'; out.hugAfterBound = read(i);
  // both axes bound, both hugging
  i = inst(); i.setBoundVariable('width', v); i.setBoundVariable('height', hv); i.layoutSizingHorizontal = 'HUG'; i.layoutSizingVertical = 'HUG'; out.bothHug = read(i);
  // one axis hugging (width), the other fixed and bound (height)
  i = inst(); i.layoutSizingVertical = 'FIXED'; i.setBoundVariable('width', v); i.setBoundVariable('height', hv); i.layoutSizingHorizontal = 'HUG'; out.oneAxis = read(i);
  // in an auto layout row, hugging, its width bound
  const row = figma.createFrame(); page.appendChild(row); row.layoutMode = 'HORIZONTAL';
  i = inst(row); i.setBoundVariable('width', v); i.layoutSizingHorizontal = 'HUG'; out.inRow = read(i);
  // a library's shape: hugging, width bound and its minimum bound to 300, then the width's variable at 1
  i = inst(); i.setBoundVariable('width', v); i.setBoundVariable('minWidth', mv); i.layoutSizingHorizontal = 'HUG'; out.hugMin = read(i);
  v.setValueForMode(m, 1); out.hugMinVar1 = read(i); v.setValueForMode(m, 120);
  // controls: a component's own frame bound, then set to hug; a frame without auto layout bound; an instance filling, bound
  const c = hugComp(); c.setBoundVariable('width', v); out.compBound = read(c); c.layoutSizingHorizontal = 'HUG'; out.compHug = read(c);
  const af = figma.createFrame(); page.appendChild(af); af.layoutMode = 'HORIZONTAL'; const ar = figma.createRectangle(); ar.resize(40, 20); af.appendChild(ar);
  af.setBoundVariable('width', v); af.layoutSizingHorizontal = 'HUG'; out.frameHug = read(af);
  const f = figma.createFrame(); page.appendChild(f); f.resize(40, 20); f.setBoundVariable('width', v); out.noAutoLayout = read(f);
  const wide = figma.createFrame(); page.appendChild(wide); wide.layoutMode = 'HORIZONTAL'; wide.primaryAxisSizingMode = 'FIXED'; wide.resize(300, 40);
  i = inst(wide); i.setBoundVariable('width', v); i.layoutSizingHorizontal = 'FILL'; out.fill = read(i);
  return out;
} finally { col.remove(); }`;

const is = (r, w, h, sizing, bound) => r.w === w && r.h === h && r.sizing === sizing && r.bound.join() === bound;
export function holds(s) {
  const ok = is(s.instBound, 40, 20, 'HUG/HUG', 'width') && is(s.instHugAgain, 40, 20, 'HUG/HUG', 'width') && is(s.instVarChanged, 40, 20, 'HUG/HUG', 'width')
    && is(s.fixedBound, 120, 20, 'FIXED/HUG', 'width') && is(s.hugAfterBound, 40, 20, 'HUG/HUG', '')
    && is(s.bothHug, 40, 20, 'HUG/HUG', 'height,width') && is(s.oneAxis, 40, 60, 'HUG/FIXED', 'height,width')
    && is(s.inRow, 40, 20, 'HUG/HUG', 'width') && is(s.hugMin, 300, 20, 'HUG/HUG', 'minWidth,width') && is(s.hugMinVar1, 300, 20, 'HUG/HUG', 'minWidth,width')
    && is(s.compBound, 120, 20, 'FIXED/HUG', 'width') && is(s.compHug, 40, 20, 'HUG/HUG', '') && s.frameHug.w === 40 && s.frameHug.bound.length === 0
    && is(s.noAutoLayout, 120, 20, 'FIXED/FIXED', 'width') && is(s.fill, 300, 20, 'FILL/HUG', '');
  const r = (x) => `${x.w} by ${x.h} ${x.sizing} bound [${x.bound}]`;
  return { holds: ok, said: `a hugging instance of a 40 by 20 component, width bound to a variable at 120: ${r(s.instBound)}; hug set again ${r(s.instHugAgain)}; the variable at 200 ${r(s.instVarChanged)}; bound while fixed ${r(s.fixedBound)}, then hugging ${r(s.hugAfterBound)}; both axes bound (height 60) and hugging ${r(s.bothHug)}; height fixed and bound, width hugging ${r(s.oneAxis)}; in an auto layout row ${r(s.inRow)}; its minimum bound to 300 ${r(s.hugMin)}, the width's variable at 1 ${r(s.hugMinVar1)}; controls: a component's own frame bound ${r(s.compBound)}, then hugging ${r(s.compHug)}; an auto layout frame bound, then hugging ${r(s.frameHug)}; no auto layout ${r(s.noAutoLayout)}; filling a 300 row ${r(s.fill)}` };
}
