/* figma-fact:open-path-stroke-centred — Figma strokes an open vector path centred on the path whatever strokeAlign it
   records: the same open path stroked 2 px with CENTER, INSIDE and OUTSIDE has one strokeGeometry, and its band runs a
   pixel either side of the path. Run by probe.mjs. */
export const code = `
const out = {};
for (const a of ['CENTER', 'INSIDE', 'OUTSIDE']) {
  const v = figma.createVector(); page.appendChild(v);
  await v.setVectorNetworkAsync({ vertices: [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 20, y: 10 }], segments: [{ start: 0, end: 1 }, { start: 1, end: 2 }] });
  v.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; v.strokeWeight = 2; v.strokeAlign = a;
  out[a] = { align: v.strokeAlign, geometry: v.strokeGeometry.map((g) => g.data) };
}
return out;`;

export function holds(s) {
  const g = (a) => JSON.stringify(s[a].geometry), nums = (s.CENTER.geometry.join(' ').match(/-?[\d.]+/g) || []).map(Number);
  // (centred: the band reaches a pixel above the first side, y -1, and below it, y 1)
  const ok = ['CENTER', 'INSIDE', 'OUTSIDE'].every((a) => s[a].align === a) && g('INSIDE') === g('CENTER') && g('OUTSIDE') === g('CENTER') && nums.includes(-1) && nums.includes(1);
  return { holds: ok, said: `an open path (0,0)-(20,0)-(20,10) stroked 2 px: CENTER, INSIDE and OUTSIDE each recorded, one strokeGeometry ${s.CENTER.geometry[0]}` };
}
