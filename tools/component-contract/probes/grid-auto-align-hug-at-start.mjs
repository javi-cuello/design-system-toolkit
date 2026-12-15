/* figma-fact:grid-auto-align-hug-at-start — where a layer of Figma's grid layout sits in its cell at AUTO alignment (its
   default, "the default alignment": developers.figma.com/docs/plugins/api/properties/nodes-gridchildhorizontalalign/),
   and whether a layer that fills keeps filling where it is aligned. A grid 300 by 100 of two FLEX 1 columns and one
   FIXED 100 row, no gap or padding: a hugging frame (40 by 20 of content) at AUTO in the first cell sits at its start
   (0, 0), as CSS's normal places an item with a size of its own (css-align-3 §6.1); the controls at CENTER and MAX sit at
   55 and 110 across, 40 and 80 down; a frame filling across is the cell's 150 wide at AUTO and at CENTER. Run by
   probe.mjs. */
export const code = `
const rect = (w, h) => { const r = figma.createRectangle(); r.resize(w, h); return r; };
const grid = () => { const f = figma.createFrame(); page.appendChild(f); f.layoutMode = 'GRID'; f.paddingLeft = f.paddingRight = f.paddingTop = f.paddingBottom = 0;
  f.gridRowCount = 1; f.gridColumnCount = 2; f.gridColumnGap = 0; f.gridRowGap = 0; f.gridColumnSizes = [{ type: 'FLEX', value: 1 }, { type: 'FLEX', value: 1 }]; f.gridRowSizes = [{ type: 'FIXED', value: 100 }];
  f.resize(300, 100); f.layoutSizingHorizontal = 'FIXED'; f.layoutSizingVertical = 'FIXED'; return f; };
const hugger = () => { const h = figma.createFrame(); h.layoutMode = 'HORIZONTAL'; h.paddingLeft = h.paddingRight = h.paddingTop = h.paddingBottom = 0; h.appendChild(rect(40, 20)); h.primaryAxisSizingMode = 'AUTO'; h.counterAxisSizingMode = 'AUTO'; return h; };
// (alignment set before sizing and both read back after: a reading that lost either says which, never the order of the calls)
const put = (f, n, x, y, fill) => { f.appendChild(n); n.setGridChildPosition(0, 0); if (x) n.gridChildHorizontalAlign = x; if (y) n.gridChildVerticalAlign = y; if (fill) n.layoutSizingHorizontal = 'FILL'; else { n.layoutSizingHorizontal = 'HUG'; n.layoutSizingVertical = 'HUG'; } return { x: n.x, y: n.y, w: n.width, h: n.height, sizing: n.layoutSizingHorizontal + '/' + n.layoutSizingVertical, align: (n.gridChildHorizontalAlign || '-') + '/' + (n.gridChildVerticalAlign || '-') }; };
const out = {};
const run = (k, ...a) => { try { out[k] = put(grid(), hugger(), ...a); } catch (e) { out[k] = { error: String(e && e.message || e) }; } };
run('auto', null, null); run('center', 'CENTER', 'CENTER'); run('max', 'MAX', 'MAX'); run('fillAuto', null, null, true); run('fillCenter', 'CENTER', null, true);
return out;`;

export function holds(s) {
  const at = (r, x, y, w, h) => !r.error && r.x === x && r.y === y && r.w === w && r.h === h;
  const ok = at(s.auto, 0, 0, 40, 20) && at(s.center, 55, 40, 40, 20) && at(s.max, 110, 80, 40, 20) && !s.fillAuto.error && s.fillAuto.w === 150 && s.fillAuto.x === 0 && !s.fillCenter.error && s.fillCenter.w === 150 && s.fillCenter.x === 0 && /^FILL\//.test(s.fillCenter.sizing) && /^CENTER\//.test(s.fillCenter.align);
  const r = (x) => (x.error ? `refused (${x.error})` : `at ${x.x}, ${x.y}, ${x.w} by ${x.h} (${x.sizing}, ${x.align})`);
  return { holds: ok, said: `a 40 by 20 hugging frame in a 150 by 100 cell: AUTO ${r(s.auto)}; CENTER ${r(s.center)}; MAX ${r(s.max)}; filling across at AUTO ${r(s.fillAuto)}; filling across at CENTER ${r(s.fillCenter)}` };
}
