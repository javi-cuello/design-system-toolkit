/*
 * tools/parity/adapt-data.mjs — which sizes and places follow the data a "#" layer holds, part of the adapter (adapt.mjs).
 */
export const inFlow = (n) => (n.children || []).filter((c) => c.hidden !== true && c.absolute !== true);
export const sizingOn = (n, axis) => String(n.sizing || '/').split('/')[axis === 'w' ? 0 : 1];

/* A layer whose name starts with "#" holds data: the sample the frame shows
   is one day's, and the page shows whatever the data is (the convention the
   Google Sheets Sync plugin reads, so designers know it). What follows from
   it is judged as data rather than design, and reported, never dropped:
   the size of a box that hugs data on that axis, and the place of a layer
   the data pushes along its parent's run. On the reference project ~250
   waivers said "content-driven" one frame at a time (2026-11-09). */
const isData = (n) => /^#/.test(String(n.name || ''));
const holdsData = (n) => isData(n) || inFlow(n).some(holdsData);
export const DATA = 'follows the data a # layer holds';
// the size on one axis follows data: the box hugs on it and holds data, or
// sits inside a # layer, whose insides are the data's own (a brief's sections)
export const dataSized = (n, axis, ancestors = []) => sizingOn(n, axis) === 'HUG' && (holdsData(n) || ancestors.some(isData));
/* the place on one axis follows data: in the run of some layer between it
   and its nearest mapped ancestor, a layer before it is sized by data along
   that run, or the run is not packed from the start and a layer in it, the
   node itself included, is sized by data along it. `between` is the node,
   then each unmapped ancestor, innermost first, each with its parent and the
   parent's own ancestors, so a layer inside a # layer counts as data. */
export function dataPlaced(between, axis) {
  const run = axis === 'x' ? 'HORIZONTAL' : 'VERTICAL';
  const dim = axis === 'x' ? 'w' : 'h';
  return between.some(([n, p, above = []]) => {
    if (!p || n.absolute === true) return false;
    const along = p.layout === run || (p.wrap === true);
    if (!along) return false;
    const sized = (c) => dataSized(c, dim, above);
    const kids = inFlow(p);
    const before = kids.slice(0, Math.max(0, kids.indexOf(n)));
    if (before.some(sized)) return true;
    const primary = String(p.align || '/').split('/')[0];
    const packed = !primary || primary === 'MIN';
    return !packed && kids.some(sized);
  });
}
