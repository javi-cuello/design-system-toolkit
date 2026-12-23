/* figma-fact:cleared-mode-leaves-nothing — a mode cleared on a frame leaves no entry in explicitVariableModes: it reads as
   one never set. Run by probe.mjs. */
export const code = `
const col = figma.variables.createVariableCollection('probe: cleared mode');
try {
  const mode = col.modes[0].modeId, read = (n) => Object.keys(n.explicitVariableModes).length, f = figma.createFrame(); page.appendChild(f);
  const frame = [read(f)]; f.setExplicitVariableModeForCollection(col, mode); frame.push(read(f)); f.clearExplicitVariableModeForCollection(col); frame.push(read(f));
  return { frame };
} finally { col.remove(); }`;

export function holds(s) {
  if (s.error) return { holds: false, said: s.error };
  return { holds: s.frame.join() === '0,1,0', said: `modes a frame reads before, set and cleared: ${s.frame.join(', ')}` };
}
