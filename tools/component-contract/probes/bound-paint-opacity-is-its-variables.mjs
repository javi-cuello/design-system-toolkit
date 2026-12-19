/* figma-fact:bound-paint-opacity-is-its-variables — a solid paint whose colour is bound to a variable has no opacity
   of its own: Figma draws it at the variable's alpha in the mode in force. A 10 px rectangle filled with a paint bound
   to an opaque #c6c6c6 variable reads opacity 1 and exports the same 4x PNG as the bound paint at 1, whether the paint
   was built at opacity 0.5 before binding or spread with opacity 0.5 after it; that PNG is not the raw #c6c6c6 at 0.5's.
   A variable translucent (alpha 0.5) in its collection's default mode and opaque in a second, bound and then set to the
   second mode on the rectangle's frame, draws the same PNG as the raw opaque grey; the reverse, opaque by default and set
   to the translucent mode, the same PNG as the raw grey at 0.5. Run by probe.mjs. */
export const code = `
const col = figma.variables.createVariableCollection('probe paint opacity'), A = col.modes[0].modeId, B = col.addMode('B');
const grey = { r: 198 / 255, g: 198 / 255, b: 198 / 255 };
const v = figma.variables.createVariable('Grey', col, 'COLOR'); v.setValueForMode(A, { ...grey, a: 1 }); v.setValueForMode(B, { ...grey, a: 1 });
const half = figma.variables.createVariable('Half then full', col, 'COLOR'); half.setValueForMode(A, { ...grey, a: 0.5 }); half.setValueForMode(B, { ...grey, a: 1 });
const full = figma.variables.createVariable('Full then half', col, 'COLOR'); full.setValueForMode(A, { ...grey, a: 1 }); full.setValueForMode(B, { ...grey, a: 0.5 });
try {
  const box = (x, paint, mode) => { const f = figma.createFrame(); page.appendChild(f); f.x = x; f.resize(10, 10); f.fills = []; if (mode) f.setExplicitVariableModeForCollection(col, mode);
    const r = figma.createRectangle(); f.appendChild(r); r.resize(10, 10); r.fills = [paint]; return r; };
  const bind = (opacity, w) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: grey, opacity }, 'color', w);
  const one = bind(1, v);
  const nodes = [box(0, bind(0.5, v)), box(20, { ...one, opacity: 0.5 }), box(40, one), box(60, bind(1, half), B), box(80, { type: 'SOLID', color: grey, opacity: 0.5 }), box(100, bind(1, full), B), box(120, { type: 'SOLID', color: grey, opacity: 1 })];
  const png = (await Promise.all(nodes.map((n) => n.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 4 } })))).map((b) => figma.base64Encode(b));
  const bound = (n, w) => !!(n.fills[0].boundVariables && n.fills[0].boundVariables.color && n.fills[0].boundVariables.color.id === w.id);
  return { before: nodes[0].fills[0].opacity, after: nodes[1].fills[0].opacity, bound: bound(nodes[0], v) && bound(nodes[1], v) && bound(nodes[3], half) && bound(nodes[5], full),
    drawsFull: png[0] === png[2] && png[1] === png[2], fullNotHalf: png[2] !== png[4],
    halfInForceOpaque: png[3] === png[6], fullInForceHalf: png[5] === png[4] };
} finally { col.remove(); }`;

export function holds(s) {
  if (!s || s.before === undefined) return { holds: false, said: `no reading: ${JSON.stringify(s)}` };
  const ok = s.before === 1 && s.after === 1 && s.bound && s.drawsFull && s.fullNotHalf && s.halfInForceOpaque && s.fullInForceHalf;
  const same = (b) => (b ? 'the same' : 'not the same');
  return { holds: ok, said: `a paint bound to an opaque grey, built at opacity 0.5 then bound, reads ${s.before}; bound then spread at 0.5, reads ${s.after}; both draw ${same(s.drawsFull)} 4x PNG as the bound paint at 1, which is ${s.fullNotHalf ? 'not the' : 'the same as the'} raw grey at 0.5's; bound to a grey translucent by default and opaque in the mode in force it draws ${same(s.halfInForceOpaque)} PNG as the raw opaque grey; opaque by default and translucent in force, ${same(s.fullInForceHalf)} PNG as the raw grey at 0.5; bindings kept: ${s.bound}` };
}
