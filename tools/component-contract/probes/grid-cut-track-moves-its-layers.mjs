/* figma-fact:grid-cut-track-moves-its-layers — a grid's cell takes one layer: two cannot change places in one step, only
   through a free cell; and a track cut moves its layers to free cells, refused where a row's have none. Run by probe.mjs. */
export const code = `
const grid = (rows, columns, names) => { const g = figma.createFrame(); page.appendChild(g); g.resize(300, 100); g.layoutMode = 'GRID'; g.gridRowCount = rows; g.gridColumnCount = columns;
  for (const n of names) { const c = figma.createFrame(); c.name = n; c.resize(20, 20); g.appendChild(c); } return g; };
const at = (g) => g.children.map((c) => c.name + ' ' + c.gridRowAnchorIndex + ',' + c.gridColumnAnchorIndex).join(' ') + ' in ' + g.gridRowCount + 'x' + g.gridColumnCount;
const said = (g, f) => { try { f(g, ...g.children); return at(g); } catch (e) { return 'refused, ' + at(g); } };
return {
  swap: said(grid(2, 2, 'ab'), (g, a, b) => a.setGridChildPosition(0, 1)),
  through: said(grid(2, 2, 'ab'), (g, a, b) => { a.setGridChildPosition(1, 0); b.setGridChildPosition(0, 0); a.setGridChildPosition(0, 1); }),
  span: said(grid(2, 2, 'ab'), (g, a) => { a.gridColumnSpan = 2; }),
  full: at(grid(2, 2, 'abcde')),
  column: said(grid(2, 2, 'abcd'), (g) => { g.gridColumnCount = 1; }),
  row: said(grid(2, 2, 'ab'), (g, a, b) => { b.setGridChildPosition(1, 1); g.gridRowCount = 1; }),
  fullRow: said(grid(2, 2, 'abcd'), (g) => { g.gridRowCount = 1; }),
};`;

const WANT = { swap: 'refused, a 0,0 b 0,1 in 2x2', through: 'a 0,1 b 0,0 in 2x2', span: 'refused, a 0,0 b 0,1 in 2x2', full: 'a 0,0 b 0,1 c 1,0 d 1,1 e 2,0 in 3x2',
  column: 'a 0,0 b 1,0 c 2,0 d 3,0 in 4x1', row: 'a 0,0 b 0,1 in 1x2', fullRow: 'refused, a 0,0 b 0,1 c 1,0 d 1,1 in 2x2' };
export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  return { holds: Object.entries(WANT).every(([k, v]) => s[k] === v), said: Object.keys(WANT).map((k) => `${k}: ${s[k]}`).join('; ') };
}
