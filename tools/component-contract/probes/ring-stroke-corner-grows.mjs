/* figma-fact:ring-stroke-corner-grows — a rectangle's stroke centred on its edge or outside it follows the corner's
   offset curve: its outer corner is the layer's radius grown by how far the stroke reaches out (half the weight centred,
   the whole outside), its inner the radius less how far it reaches in, never below 0; a square corner stays square under
   a MITER join, Figma's default, and only a ROUND or BEVEL join rounds or cuts it. Read from outlineStroke(), Figma's own
   outline of the stroke as drawn: the corner is how far along the outer (or inner) top edge the straight run starts.
   Run by probe.mjs. */
export const code = `
const out = [];
const fresh = figma.createRectangle(); page.appendChild(fresh); const join = fresh.strokeJoin; fresh.remove();
const cases = [];
for (const r of [0, 1, 4, 8]) for (const a of ['INSIDE', 'CENTER', 'OUTSIDE']) for (const j of ['MITER', 'ROUND', 'BEVEL']) cases.push([r, a, j, 2]);
for (const a of ['CENTER', 'OUTSIDE']) cases.push([4, a, 'MITER', 4], [1, a, 'MITER', 4]);
for (const [r, a, j, w] of cases) {
  const n = figma.createRectangle(); page.appendChild(n); n.resize(40, 40); n.cornerRadius = r;
  n.fills = []; n.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }]; n.strokeWeight = w; n.strokeAlign = a; n.strokeJoin = j;
  const v = n.outlineStroke();
  out.push({ r, a, j, w, at: [+(v.x - n.x).toFixed(3), +(v.y - n.y).toFixed(3)], paths: v.vectorPaths.map((p) => p.data) });
  v.remove(); n.remove();
}
return { join, out };`;

const REACH = { INSIDE: [0, 1], CENTER: [0.5, 0.5], OUTSIDE: [1, 0] };
// the endpoints of a path's commands (a curve's last point), as [x, y]
const ends = (d) => d.match(/[MLCQZ][^MLCQZ]*/gi).flatMap((s) => { const n = (s.slice(1).match(/-?[\d.]+(?:e-?\d+)?/gi) || []).map(Number); return n.length >= 2 ? [[n[n.length - 2], n[n.length - 1]]] : []; });
// a corner from the outline: where the straight run along the top edge at `y` starts, past `x0`, the edge's left end
const corner = (pts, y, x0) => { const xs = pts.filter(([x, py]) => Math.abs(py - y) < 0.01 && x > x0 - 0.01 && x < x0 + 20).map(([x]) => x); return xs.length ? +(Math.min(...xs) - x0).toFixed(2) : null; };
export function measure(c) {
  const pts = c.paths.flatMap(ends), minX = Math.min(...pts.map(([x]) => x)), minY = Math.min(...pts.map(([, y]) => y));
  return { outer: corner(pts, minY, minX), inner: c.a === 'INSIDE' ? null : corner(pts, minY + c.w, minX + c.w), curved: c.paths.some((d) => /C/.test(d)) };
}
export function holds({ join, out: s }) {
  const off = join === 'MITER' ? [] : [`a new rectangle's join is ${join}, not MITER`], seen = [];
  for (const c of s) {
    const m = measure(c), [o, i] = REACH[c.a];
    const outer = c.r > 0 || c.j !== 'MITER' ? c.r + o * c.w : 0, inner = Math.max(0, c.r - i * c.w);
    // (a square corner under ROUND is a quarter circle of the reach, under BEVEL a straight cut of it: no curve)
    const curved = c.r > 0 || c.j === 'ROUND' ? (outer > 0) : false;
    const ok = m.outer === outer && (c.a === 'INSIDE' ? m.inner === null : m.inner === inner) && (c.r > 0 || c.a === 'INSIDE' || m.curved === curved);
    if (!ok) off.push(`${c.a} ${c.j} r${c.r} w${c.w}: outer ${m.outer} (want ${outer}), inner ${m.inner} (want ${inner}), curved ${m.curved}`);
    if (c.j === 'MITER' && c.a !== 'INSIDE') seen.push(`${c.a.toLowerCase()} r${c.r}${c.w === 2 ? '' : ` w${c.w}`}: ${m.outer}/${m.inner}`);
  }
  return { holds: !off.length, said: off.length ? off.join('; ') : `a new rectangle's join is MITER; a 40 px rectangle stroked 2 px (4 px where said), outer/inner corner by radius (MITER): ${seen.join(', ')}; the ROUND and BEVEL joins as claimed (the arc's end points read, not its shape; cornerSmoothing 0)` };
}
