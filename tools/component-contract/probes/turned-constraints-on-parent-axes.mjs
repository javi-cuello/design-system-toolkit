/* figma-fact:turned-constraints-on-parent-axes — every constraint of a layer turned a quarter acts on its turned box (the
   box the eye sees, absoluteBoundingBox) on its parent's axes, as it acts on an unturned layer's box: in an instance made
   150 by 300 from a 100 by 200 main, the turned box of a 60 by 10 rectangle turned 90 or -90, standing 10 by 60 at 30, 50,
   stays (MIN), moves by the growth (MAX), moves by the move of the parent's middle (CENTER), grows by it (STRETCH) or
   scales by it (SCALE), on each axis; its own width is the turned box's height and its own height the turned box's
   width. Run by probe.mjs. */
export const code = `
const r2 = (v) => Math.round(v * 100) / 100;
const box = (c, n) => { const b = c.absoluteBoundingBox, p = n.absoluteBoundingBox; return { w: r2(c.width), h: r2(c.height), r: r2(c.rotation), vx: r2(b.x - p.x), vy: r2(b.y - p.y), vw: r2(b.width), vh: r2(b.height) }; };
const out = {};
const pairs = [['MIN', 'MIN'], ['MAX', 'MAX'], ['CENTER', 'CENTER'], ['STRETCH', 'STRETCH'], ['SCALE', 'SCALE'], ['CENTER', 'STRETCH'], ['STRETCH', 'SCALE'], ['SCALE', 'MAX']];
for (const rot of [90, -90]) for (const [H, V] of pairs) {
  const m = figma.createComponent(); page.appendChild(m); m.resize(100, 200);
  const r = figma.createRectangle(); m.appendChild(r); r.resize(60, 10); r.rotation = rot;
  const b = r.absoluteBoundingBox, mb = m.absoluteBoundingBox; r.x += 30 - (b.x - mb.x); r.y += 50 - (b.y - mb.y);
  r.constraints = { horizontal: H, vertical: V };
  const i = m.createInstance(); page.appendChild(i); i.resize(150, 300);
  out[rot + ' ' + H + '/' + V] = { main: box(r, m), inst: box(i.children[0], i) };
}
return out;`;

/* The turned box in the instance is where each axis's constraint puts an unturned box (the parent 100 to 150 wide, 200
   to 300 tall; a centred box moves by the move of the rounded middle, figma-fact:centre-follows-rounded-middle), and its
   own sizes are its turned box's swapped, its turn kept. */
export function holds(s) {
  const axis = (c, at, size, was, now) => (c === 'MIN' ? [at, size] : c === 'MAX' ? [at + now - was, size] : c === 'CENTER' ? [at + Math.round(now / 2) - Math.round(was / 2), size] : c === 'STRETCH' ? [at, size + now - was] : [at * now / was, size * now / was]);
  const near = (a, b) => Math.abs(a - b) < 0.02;
  const bad = Object.entries(s || {}).filter(([k, { main: m, inst: n }]) => {
    const [H, V] = k.split(' ')[1].split('/'), [x, w] = axis(H, m.vx, m.vw, 100, 150), [y, h] = axis(V, m.vy, m.vh, 200, 300);
    return !(near(n.vx, x) && near(n.vw, w) && near(n.vy, y) && near(n.vh, h) && near(n.w, n.vh) && near(n.h, n.vw) && n.r === m.r);
  }).map(([k]) => k);
  const said = Object.entries(s || {}).map(([k, { inst: n }]) => `${k}: ${n.vx},${n.vy} ${n.vw}x${n.vh} (own ${n.w}x${n.h})`).join('; ');
  return { holds: !!s && !s.error && Object.keys(s).length === 16 && bad.length === 0, said: (bad.length ? `off: ${bad.join(', ')}; ` : '') + said };
}
