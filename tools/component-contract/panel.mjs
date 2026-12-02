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

/* What the offline Figma gate draws of a library: its panel, else (a project's own library, measured whole, with no
   panel) every component its Figma leg has accepted, <home>/round-trip/accepted.json's `figma`, so a land guards the
   components a project holds at their accepted readings as it guards the panels. null where it has neither. */
export const acceptedFile = (home) => path.join(home, 'round-trip', 'accepted.json');
export const readDrawSet = (home) => {
  const panel = readPanel(home);
  if (panel) return panel;
  if (!fs.existsSync(acceptedFile(home))) return null;
  let a; try { a = JSON.parse(fs.readFileSync(acceptedFile(home), 'utf8')); } catch (e) { throw new Error(`${acceptedFile(home)} does not parse (${e.message}): mend it by hand`); }
  const c = Object.keys((a && a.figma) || {}).sort();
  return c.length ? c : null;
};

/* A library's held-out set: components beyond the panel, picked once by a seeded draw from those off it
   (eval.mjs --make-held-out), drawn and measured with the panel each redraw, reported on a line of their own and never
   accepted, nor fixed by name (a Figma-shape trailer naming one is refused): a guard that fixes are not fitted to the
   panel. Fixed once made, as the panel is; one that does not parse, or names a panel component, is refused. */
export const heldOutFile = (home) => path.join(home, 'round-trip', 'held-out.json');
export const readHeldOut = (home, given = null) => {
  if (!fs.existsSync(heldOutFile(home))) return null;
  const panel = given ?? readPanel(home) ?? [];
  let c; try { c = JSON.parse(fs.readFileSync(heldOutFile(home), 'utf8')).components; } catch (e) { throw new Error(`${heldOutFile(home)} does not parse (${e.message}): fix it by hand; a held-out set is fixed once made`); }
  if (!Array.isArray(c)) throw new Error(`${heldOutFile(home)} holds no components list`);
  const both = c.filter((x) => panel.includes(x));
  if (both.length) throw new Error(`${heldOutFile(home)} names panel components (${both.join(', ')}): a held-out component is never one the panel measures`);
  return c;
};

