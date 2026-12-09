/* (beside the probes, not one: probe.mjs runs every .mjs here; a probe importing probe.mjs, which awaits its run at the top,
   would never settle) The code a probe of the legacy auto layout route runs first: `legacySeed()`, a frame on Figma's legacy auto layout version
   (figma-fact:fixed-size-clamped-to-padding) cloned onto the probe's page, its layers removed, laid out in a row with no
   padding, fixed 48 by 48; null in a file that holds none, a probe file. The frame: the first in page order, laid out,
   inside no instance, whose size is below its padding on an axis, which no frame of the new version can be; found once. */
const LEGACY_SEED = `
let __seedSource;
const legacySeed = async () => {
  if (__seedSource === undefined) {
    await figma.loadAllPagesAsync(); __seedSource = null;
    const inInstance = (n) => { for (let u = n.parent; u; u = u.parent) if (u.type === 'INSTANCE') return true; return false; };
    for (const pg of figma.root.children) { if (pg === page) continue; const n = pg.findOne((x) => x.type === 'FRAME' && x.layoutMode !== 'NONE' && (x.width < x.paddingLeft + x.paddingRight - 0.01 || x.height < x.paddingTop + x.paddingBottom - 0.01) && !inInstance(x)); if (n) { __seedSource = n; break; } }
  }
  if (!__seedSource) return null;
  const c = __seedSource.clone(); page.appendChild(c);
  for (const k of [...c.children]) k.remove();
  c.layoutMode = 'HORIZONTAL'; c.paddingTop = 0; c.paddingRight = 0; c.paddingBottom = 0; c.paddingLeft = 0; c.itemSpacing = 0; c.primaryAxisSizingMode = 'FIXED'; c.counterAxisSizingMode = 'FIXED'; c.resize(48, 48);
  c.primaryAxisAlignItems = 'MIN'; c.counterAxisAlignItems = 'MIN'; c.strokes = []; c.fills = [];
  return c;
};
const seedName = () => __seedSource ? __seedSource.name : null;
`;
module.exports = { LEGACY_SEED };
