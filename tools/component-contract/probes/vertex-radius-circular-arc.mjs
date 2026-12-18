/* figma-fact:vertex-radius-circular-arc — a vector vertex rounded by its cornerRadius (corner smoothing 0) is drawn by
   Figma as a circular arc: each of its two straight sides cut back by r / tan(θ/2), θ the angle between them, and the cut
   points joined by one cubic Bézier whose handles run along the sides 4/3 · tan(φ/4) · r long (φ = π − θ, the arc's
   sweep), the usual cubic for a circular arc. Read off fillGeometry, which draws the rounding (vectorPaths keeps the
   square vertex). An acute and an obtuse vertex; and a vertex the outline passes through smoothly (a line into a curve
   along its handle, a curve into a curve), where that cut is nothing and the fill is the path as it stands, beside a
   corner of the same path that does round. Run by probe.mjs. */
export const code = `
const draw = async (pts, at, r) => {
  const v = figma.createVector(); page.appendChild(v);
  await v.setVectorNetworkAsync({ vertices: pts.map(([x, y], i) => ({ x, y, ...(i === at ? { cornerRadius: r } : {}) })), segments: pts.map((_, i) => ({ start: i, end: (i + 1) % pts.length })), regions: [{ windingRule: 'NONZERO', loops: [pts.map((_, i) => i)] }] });
  v.fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }];
  return { pts, at, r, smoothing: v.cornerSmoothing, fill: v.fillGeometry.map((g) => g.data), paths: v.vectorPaths.map((p) => p.data) };
};
const smooth = async (radii) => {
  const v = figma.createVector(); page.appendChild(v);
  v.vectorPaths = [{ windingRule: 'NONZERO', data: 'M 0 0 L 40 0 C 60 0 80 20 80 40 C 80 60 60 80 40 80 L 0 80 Z' }];
  v.fills = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }];
  const bare = v.fillGeometry.map((g) => g.data).join(' ');
  const net = JSON.parse(JSON.stringify(v.vectorNetwork));
  net.vertices = net.vertices.map((x) => { const r = radii.find(([vx, vy]) => Math.abs(vx - x.x) < 0.01 && Math.abs(vy - x.y) < 0.01); return r ? { ...x, cornerRadius: r[2] } : x; });
  await v.setVectorNetworkAsync(net);
  return { smooth: true, radii, set: net.vertices.filter((x) => x.cornerRadius > 0).length, bare, fill: v.fillGeometry.map((g) => g.data).join(' '), smoothing: v.cornerSmoothing };
};
return [await draw([[0, 0], [40, 0], [20, 30]], 1, 6), await draw([[0, 0], [40, 0], [60, 10], [0, 30]], 1, 8), await smooth([[40, 0, 30], [80, 40, 30]]), await smooth([[0, 0, 10]])];`;

/* The corner as the fact says it: the two cut points and the cubic's two handles. */
export function expected({ pts, at, r }) {
  const n = pts.length, [vx, vy] = pts[at], unit = ([x, y]) => { const l = Math.hypot(x - vx, y - vy); return [(x - vx) / l, (y - vy) / l]; };
  const a = unit(pts[(at + n - 1) % n]), b = unit(pts[(at + 1) % n]), theta = Math.acos(a[0] * b[0] + a[1] * b[1]);
  const cut = r / Math.tan(theta / 2), k = (4 / 3) * Math.tan((Math.PI - theta) / 4) * r;
  const p1 = [vx + a[0] * cut, vy + a[1] * cut], p2 = [vx + b[0] * cut, vy + b[1] * cut];
  return [p1, [p1[0] - a[0] * k, p1[1] - a[1] * k], [p2[0] - b[0] * k, p2[1] - b[1] * k], p2];
}

export function holds(all) {
  const said = [], cases = all.filter((c) => !c.smooth), [joins, corner] = all.filter((c) => c.smooth);
  // (the smooth joins' radii leave the fill as it was; the same path's corner changes it, so a rounding is seen at all)
  const still = !!joins && !!corner && joins.set === 2 && joins.fill === joins.bare && corner.set === 1 && corner.fill !== corner.bare && joins.smoothing === 0;
  said.push(`r 30 at the smooth joins (40,0) and (80,40): fill ${joins && joins.fill === joins.bare ? 'unchanged' : joins && joins.fill}; r 10 at that path's corner (0,0): fill ${corner && corner.fill}`);
  const ok = still && cases.every((c) => {
    const want = expected(c), nums = (c.fill[0].match(/C\s*([-\d.e\s]+)/) || [])[1];
    const got = nums ? nums.trim().split(/\s+/).map(Number) : [];
    // (the cubic's start is the L before it: the first cut point)
    const before = (c.fill[0].split('C')[0].match(/(-?[\d.]+)\s+(-?[\d.]+)\s*$/) || []).slice(1).map(Number);
    const seen = [before, [got[0], got[1]], [got[2], got[3]], [got[4], got[5]]];
    const off = Math.max(...seen.flatMap((p, i) => p.map((x, j) => Math.abs(x - want[i][j]))));
    said.push(`r ${c.r} at (${c.pts[c.at]}): fill ${c.fill[0]}, the circular cut's corner within ${+off.toFixed(5)}`);
    return c.smoothing === 0 && got.length === 6 && before.length === 2 && off < 0.001;
  });
  return { holds: ok, said: said.join('; ') };
}
