/* figma-fact:grid-flex-track-grows-with-content — what a FLEX track of Figma's grid layout does with a layer wider than its
   share: in a grid 300 wide of two FLEX 1 columns, no gap or padding, a 250-wide layer in the first and a 10-wide one in
   the second; where the second column starts says whether a FLEX track keeps a content minimum (CSS's bare fr,
   minmax(auto, 1fr), css-grid-1 §7.2.4: at 250) or none (minmax(0, 1fr): at 150). The fact: none, at 150. Controls: two
   10-wide layers (150 either way); a grid set to hug, holding the same two layers, which turns its FLEX tracks to HUG
   (260 wide, the second column at 250), said on its own. Each layer aligned MIN, so where it sits is its column's start
   whatever AUTO does (figma-fact:grid-auto-align-hug-at-start); each case run on its own, a refusal said by its case.
   Run by probe.mjs (first run 2026-12-14, Figma 126.13.5, held to the claim it then had, a content minimum, which it
   refuted; the claim is now what it found). */
export const code = `
const rect = (w, h) => { const r = figma.createRectangle(); r.resize(w, h); return r; };
const grid = (w) => { const f = figma.createFrame(); page.appendChild(f); f.layoutMode = 'GRID'; f.paddingLeft = f.paddingRight = f.paddingTop = f.paddingBottom = 0;
  f.gridRowCount = 1; f.gridColumnCount = 2; f.gridColumnGap = 0; f.gridRowGap = 0; f.gridColumnSizes = [{ type: 'FLEX', value: 1 }, { type: 'FLEX', value: 1 }]; f.gridRowSizes = [{ type: 'HUG' }];
  if (w) { f.resize(w, 100); f.layoutSizingHorizontal = 'FIXED'; } else f.layoutSizingHorizontal = 'HUG'; return f; };
const place = (f, n, c) => { f.appendChild(n); n.setGridChildPosition(0, c); n.gridChildHorizontalAlign = 'MIN'; return n; };
const read = (f, a, b) => ({ w: f.width, ax: a.x, aw: a.width, bx: b.x, sizes: (f.gridColumnSizes || []).map((t) => t.type + (t.value != null ? ' ' + t.value : '')).join(', ') });
const out = {};
const run = (k, w, a) => { try { const f = grid(w); out[k] = read(f, place(f, rect(a, 20), 0), place(f, rect(10, 20), 1)); } catch (e) { out[k] = { error: String(e && e.message || e) }; } };
run('wide', 300, 250); run('control', 300, 10); run('hug', 0, 250);
return out;`;

export function holds(s) {
  const r = (x) => (x.error ? `refused (${x.error})` : `the grid ${x.w} wide, the second column from ${x.bx} (tracks ${x.sizes})`);
  const share = !s.wide.error && !s.control.error && s.control.bx === 150 && s.wide.bx === 150, hug = !s.hug.error && s.hug.w === 260 && s.hug.bx === 250 && s.hug.sizes === 'HUG 1, HUG 1';
  return { holds: share && hug, said: `no content minimum ${share ? 'holds' : 'does not hold'}, the hugging grid's tracks turned HUG ${hug ? 'holds' : 'does not hold'}: two FLEX 1 columns of a 300 grid, a 250 layer in the first: ${r(s.wide)}; two 10 layers: ${r(s.control)}; the grid hugging the 250 and 10 layers: ${r(s.hug)}` };
}
