/* figma-fact:absolute-follows-constraints-in-instance — a layer placed absolutely in an auto-layout component keeps to
   its constraints when an instance of the component is made another size, measured from the frame's own box, its
   padding aside: MIN stays, MAX moves by the change, CENTER by half of it, STRETCH grows by it, SCALE scales by the
   ratio; a layer mirrored on the axis (its x the far edge) alike, its box moved as an unmirrored one's. A text of a
   fixed box (TRUNCATE) filling the row takes the row's change in width and keeps its height. So does an
   instance resized by its parent, filling a column (a menu's item). Built as one library's list item holds its
   divider: a row with padding 16 and a flow layer filling it, and absolute layers, one per constraint, a line mirrored
   vertically and a rectangle mirrored horizontally among them. The vertical axis alike (review, 2026-12-10): a row
   with padding 4 above and below, its absolute layers one per vertical constraint, a rectangle mirrored vertically
   stretched and one held to the bottom, and a TRUNCATE text filling the row's height, its instance made taller, and
   taller and narrower at once. Run by probe.mjs. */
export const code = `
const main = figma.createComponent(); main.name = 'Row'; page.appendChild(main);
main.layoutMode = 'HORIZONTAL'; main.paddingLeft = 16; main.paddingRight = 16; main.itemSpacing = 8;
main.primaryAxisSizingMode = 'FIXED'; main.counterAxisSizingMode = 'FIXED'; main.resize(200, 32);
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const flow = figma.createText(); flow.name = 'flow'; main.appendChild(flow); flow.characters = 'Option'; flow.textAutoResize = 'TRUNCATE'; flow.resize(40, 18); flow.layoutSizingHorizontal = 'FILL';
const abs = (name, h, make = () => figma.createRectangle()) => {
  const n = make(); n.name = name; main.appendChild(n); n.layoutPositioning = 'ABSOLUTE';
  if (n.type === 'LINE') n.resize(168, 0); else n.resize(100, 4);
  n.x = 16; n.y = 4; n.constraints = { horizontal: h, vertical: 'MIN' }; return n;
};
for (const h of ['MIN', 'MAX', 'CENTER', 'STRETCH', 'SCALE']) abs(h, h);
const line = abs('line mirrored y, STRETCH', 'STRETCH', () => figma.createLine());
line.relativeTransform = [[1, 0, 16], [0, -1, 4]];
const mx = abs('rect mirrored x, STRETCH', 'STRETCH');
mx.relativeTransform = [[-1, 0, 116], [0, 1, 4]];
const read = (n) => Object.fromEntries(n.children.map((c) => [c.name, { x: Math.round(c.x * 100) / 100, w: Math.round(c.width * 100) / 100, h: Math.round(c.height * 100) / 100 }]));
const inst = main.createInstance(); page.appendChild(inst); inst.resize(120, 32);
const col = figma.createComponent(); col.name = 'Menu'; page.appendChild(col);
col.layoutMode = 'VERTICAL'; col.primaryAxisSizingMode = 'AUTO'; col.counterAxisSizingMode = 'FIXED'; col.resize(120, 32);
const item = main.createInstance(); col.appendChild(item); item.layoutSizingHorizontal = 'FILL';
const menuInst = col.createInstance(); page.appendChild(menuInst); menuInst.resize(150, menuInst.height);
const box = figma.createComponent(); box.name = 'Box'; page.appendChild(box);
box.layoutMode = 'HORIZONTAL'; box.paddingLeft = 16; box.paddingRight = 16; box.paddingTop = 4; box.paddingBottom = 4;
box.primaryAxisSizingMode = 'FIXED'; box.counterAxisSizingMode = 'FIXED'; box.resize(200, 40);
const vflow = figma.createText(); vflow.name = 'flow'; box.appendChild(vflow); vflow.characters = 'Option'; vflow.textAutoResize = 'TRUNCATE'; vflow.resize(40, 18);
vflow.layoutSizingHorizontal = 'FILL'; vflow.layoutSizingVertical = 'FILL';
const vabs = (name, v) => { const n = figma.createRectangle(); n.name = name; box.appendChild(n); n.layoutPositioning = 'ABSOLUTE'; n.resize(4, 20); n.x = 100; n.y = 10; n.constraints = { horizontal: 'MIN', vertical: v }; return n; };
for (const v of ['MIN', 'MAX', 'CENTER', 'STRETCH', 'SCALE']) vabs(v, v);
const my = vabs('rect mirrored y, STRETCH', 'STRETCH'); my.relativeTransform = [[1, 0, 100], [0, -1, 30]];
const myMax = vabs('rect mirrored y, MAX', 'MAX'); myMax.relativeTransform = [[1, 0, 120], [0, -1, 30]];
const readV = (n) => Object.fromEntries(n.children.map((c) => [c.name, { x: Math.round(c.x * 100) / 100, y: Math.round(c.y * 100) / 100, w: Math.round(c.width * 100) / 100, h: Math.round(c.height * 100) / 100 }]));
const taller = box.createInstance(); page.appendChild(taller); taller.resize(200, 64);
const both = box.createInstance(); page.appendChild(both); both.resize(150, 64);
return { main: read(main), resized: read(inst), inColumn: read(col.children[0]), inColumnInstance: read(menuInst.children[0]),
  box: readV(box), taller: readV(taller), both: readV(both) };`;

/* What constraints say, from the main's layers at a frame `d` wider (`r` its ratio). */
const expect = (m, d, r) => Object.fromEntries(Object.entries(m).map(([k, v]) => {
  if (k === 'flow') return [k, { x: v.x, w: Math.round((v.w + d) * 100) / 100, h: v.h }];
  const h = /STRETCH/.test(k) ? 'STRETCH' : k;
  const mirrored = /mirrored x/.test(k);
  const left = mirrored ? v.x - v.w : v.x;
  const box = h === 'MIN' ? { l: left, w: v.w } : h === 'MAX' ? { l: left + d, w: v.w } : h === 'CENTER' ? { l: left + d / 2, w: v.w } : h === 'STRETCH' ? { l: left, w: v.w + d } : { l: left * r, w: v.w * r };
  return [k, { x: Math.round((mirrored ? box.l + box.w : box.l) * 100) / 100, w: Math.round(box.w * 100) / 100 }];
}));
const agrees = (got, want) => Object.entries(want).every(([k, v]) => v === null || (got[k] && Math.abs(got[k].x - v.x) < 0.02 && Math.abs(got[k].w - v.w) < 0.02 && (v.h === undefined || Math.abs(got[k].h - v.h) < 0.02)));

/* The vertical axis, from the box's layers at a frame `dw` wider and `dh` taller: a layer's constraint is its name's
   (MIN horizontally), the flow text filling both axes grows by both. */
const expectV = (m, dw, dh, ry) => Object.fromEntries(Object.entries(m).map(([k, v]) => {
  if (k === 'flow') return [k, { x: v.x, y: v.y, w: step(v.w + dw), h: step(v.h + dh) }];
  const c = /STRETCH/.test(k) ? 'STRETCH' : /MAX/.test(k) ? 'MAX' : k, mirrored = /mirrored y/.test(k), top = mirrored ? v.y - v.h : v.y;
  const b = c === 'MIN' ? { t: top, h: v.h } : c === 'MAX' ? { t: top + dh, h: v.h } : c === 'CENTER' ? { t: top + dh / 2, h: v.h } : c === 'STRETCH' ? { t: top, h: v.h + dh } : { t: top * ry, h: v.h * ry };
  return [k, { x: v.x, y: step(mirrored ? b.t + b.h : b.t), w: v.w, h: step(b.h) }];
}));
const step = (v) => Math.round(v * 100) / 100;
const agreesV = (got, want) => Object.entries(want).every(([k, v]) => got[k] && ['x', 'y', 'w', 'h'].every((f) => Math.abs(got[k][f] - v[f]) < 0.02));

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  const cases = { resized: [s.resized, 120], inColumn: [s.inColumn, 120], inColumnInstance: [s.inColumnInstance, 150] };
  const ok = Object.values(cases).every(([got, w]) => agrees(got, expect(s.main, w - 200, w / 200)));
  const okV = agreesV(s.taller, expectV(s.box, 0, 24, 64 / 40)) && agreesV(s.both, expectV(s.box, -50, 24, 64 / 40));
  const fmt = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.x}+${v.w}${k === 'flow' ? 'x' + v.h : ''}`).join(', ');
  const fmtV = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.x}+${v.w} ${v.y}+${v.h}`).join(', ');
  return { holds: ok && okV, said: `main 200: ${fmt(s.main)}; an instance at 120: ${fmt(s.resized)}; filling a 120 column: ${fmt(s.inColumn)}; that column's instance at 150: ${fmt(s.inColumnInstance)}; vertically, the box 200x40: ${fmtV(s.box)}; an instance at 200x64: ${fmtV(s.taller)}; at 150x64: ${fmtV(s.both)}` };
}
