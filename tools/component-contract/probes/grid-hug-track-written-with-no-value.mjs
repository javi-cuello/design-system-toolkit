/* figma-fact:grid-hug-track-written-with-no-value — a grid's HUG track reads back with a value of 1, and written with that
   value it is kept FIXED at it; written with none it hugs. A FLEX track with none reads 1. Run by probe.mjs. */
export const code = `
const g = figma.createFrame(); page.appendChild(g); g.resize(300, 100); g.layoutMode = 'GRID'; g.gridRowCount = 2; g.gridColumnCount = 2;
const read = () => g.gridRowSizes.map((t) => t.type + ' ' + t.value).join(', ');
g.gridRowSizes = [{ type: 'HUG' }, { type: 'FLEX' }]; const none = read();
g.gridRowSizes = JSON.parse(JSON.stringify(g.gridRowSizes)); const back = read();
return { none, back };`;

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  return { holds: s.none === 'HUG 1, FLEX 1' && s.back === 'FIXED 1, FLEX 1', said: `written HUG, FLEX with no value it reads ${s.none}; those written back read ${s.back}` };
}
