/*
 * A library's round-trip panel: the fixed list of components each round measures, <home>/round-trip/panel.json, made
 * once by eval.mjs --make-panel. Its own module so the offline drawing (offline-figma.mjs) reads it inside the code its
 * land gate keys, without eval.mjs's whole closure.
 */
import fs from 'node:fs';
import path from 'node:path';

export const panelFile = (home) => path.join(home, 'round-trip', 'panel.json');
// (a file there that does not parse is refused, never taken for no panel: a fixed panel is never silently replaced)
export const readPanel = (home) => { if (!fs.existsSync(panelFile(home))) return null; let c; try { c = JSON.parse(fs.readFileSync(panelFile(home), 'utf8')).components; } catch (e) { throw new Error(`${panelFile(home)} does not parse (${e.message}): mend it by hand`); } return Array.isArray(c) && c.length ? c : null; };
