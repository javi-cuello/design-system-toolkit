/* figma-fact:bound-radius-reads-its-variable — a corner radius bound to a variable reads the variable's value whatever the
   order of drawing: a value written on an instance's bound corner unbinds it, a binding set after the value (on the
   instance, or on its main after the instance's override) takes the variable's value, and a variable's value changed after
   the binding is followed. So a library's corner stored bound at a value its variable does not hold cannot be drawn.
   Run by probe.mjs. */
export const code = `
const col = figma.variables.createVariableCollection('probe radius'), m = col.modes[0].modeId;
const v = figma.variables.createVariable('Large', col, 'FLOAT'); v.setValueForMode(m, 16);
const corners = (r) => [r.topLeftRadius, r.topRightRadius, r.bottomRightRadius, r.bottomLeftRadius];
const bound = (r) => Object.keys(r.boundVariables || {}).filter((k) => /Radius$/.test(k)).sort();
const zero = (r) => { r.topLeftRadius = 0; r.topRightRadius = 0; r.bottomRightRadius = 0; r.bottomLeftRadius = 0; };
try {
  const out = {};
  // a main whose left corners bind the variable, its right corners 2
  const c = figma.createComponent(); page.appendChild(c); c.resize(100, 16);
  const r = figma.createRectangle(); c.appendChild(r); r.resize(100, 16); r.topRightRadius = 2; r.bottomRightRadius = 2;
  r.setBoundVariable('topLeftRadius', v); r.setBoundVariable('bottomLeftRadius', v);
  // 1: its instance's corners set to 0
  const i1 = c.createInstance(); page.appendChild(i1); zero(i1.children[0]); out.valueOnInstance = [corners(i1.children[0]), bound(i1.children[0])];
  // 2: set to 0, then bound again
  const i2 = c.createInstance(); page.appendChild(i2); const r2 = i2.children[0]; zero(r2); r2.setBoundVariable('topLeftRadius', v); r2.setBoundVariable('bottomLeftRadius', v); out.boundAfterValue = [corners(r2), bound(r2)];
  // 3: a main bound only after its instance's override to 0
  const c3 = figma.createComponent(); page.appendChild(c3); c3.resize(100, 16);
  const q = figma.createRectangle(); c3.appendChild(q); q.resize(100, 16); q.topLeftRadius = 16; q.bottomLeftRadius = 16; q.topRightRadius = 2; q.bottomRightRadius = 2;
  const i3 = c3.createInstance(); page.appendChild(i3); zero(i3.children[0]);
  q.setBoundVariable('topLeftRadius', v); q.setBoundVariable('bottomLeftRadius', v); out.mainBoundAfter = [corners(i3.children[0]), bound(i3.children[0])];
  // 4: bound while the variable holds 0, the variable then set to 16
  const w = figma.variables.createVariable('Zero', col, 'FLOAT'); w.setValueForMode(m, 0);
  const i4 = c.createInstance(); page.appendChild(i4); const r4 = i4.children[0]; zero(r4); r4.setBoundVariable('topLeftRadius', w); r4.setBoundVariable('bottomLeftRadius', w);
  w.setValueForMode(m, 16); out.variableChangedAfter = [corners(r4), bound(r4)];
  return out;
} finally { col.remove(); }`;

export function holds(s) {
  const B = 'bottomLeftRadius,topLeftRadius', at = (x) => JSON.stringify(x[0]);
  // (never a corner bound and reading other than 16)
  const ok = at(s.valueOnInstance) === '[0,0,0,0]' && s.valueOnInstance[1].length === 0
    && [s.boundAfterValue, s.mainBoundAfter, s.variableChangedAfter].every((x) => x[1].join() === B && x[0][0] === 16 && x[0][3] === 16);
  return { holds: ok, said: `a variable at 16 bound on the left corners: an instance's corners set to 0 read ${at(s.valueOnInstance)} bound [${s.valueOnInstance[1]}]; set to 0 then bound ${at(s.boundAfterValue)} bound [${s.boundAfterValue[1]}]; the main bound after the instance's 0 ${at(s.mainBoundAfter)} bound [${s.mainBoundAfter[1]}]; bound at 0, the variable then set to 16 ${at(s.variableChangedAfter)} bound [${s.variableChangedAfter[1]}]: no corner bound and stored at another value` };
}
