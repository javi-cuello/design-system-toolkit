/* figma-fact:normal-isolates-blends-alone — what a frame at NORMAL paints otherwise than the same frame at PASS_THROUGH:
   a gradient behind it, two overlapping half-clear squares in it, one thing changed per case, exported at each mode and the
   first again (`repeat`). Only a blend inside (a layer's, a paint's, a shadow's, the frame's own paint's) and the frame's
   own opacity below 1 change a pixel; a background blur, a shadow, a layer blur, a child's opacity and a mask do not.
   Needs no library file. Run by probe.mjs. */
export const code = `
const back = figma.createFrame(); page.appendChild(back); back.resize(120, 120);
const solid = (r, g, b, opacity = 1, blendMode = 'NORMAL') => [{ type: 'SOLID', color: { r, g, b }, opacity, blendMode }];
back.fills = [{ type: 'GRADIENT_LINEAR', gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { r: 1, g: 0.2, b: 0, a: 1 } }, { position: 0.5, color: { r: 0, g: 0.9, b: 0.3, a: 1 } }, { position: 0.52, color: { r: 0.1, g: 0, b: 0.9, a: 1 } }, { position: 1, color: { r: 1, g: 1, b: 0, a: 1 } }] }];
const shadow = (type, more) => ({ type, visible: true, blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0, a: 0.6 }, offset: { x: 4, y: 4 }, radius: 8, spread: 0, ...more });
const blur = (type) => ({ type, visible: true, radius: 12, blurType: 'NORMAL' });
const cases = {
  plain: () => {},
  childBlend: (g, k) => { k.blendMode = 'MULTIPLY'; },
  childPaintBlend: (g, k) => { k.fills = solid(0.3, 0.6, 0.9, 1, 'MULTIPLY'); },
  ownPaintBlend: (g) => { g.fills = solid(0.3, 0.6, 0.9, 1, 'MULTIPLY'); },
  childShadowBlend: (g, k) => { k.effects = [shadow('DROP_SHADOW', { blendMode: 'MULTIPLY', color: { r: 0.9, g: 0.3, b: 0.3, a: 1 } })]; },
  ownOpacity: (g) => { g.opacity = 0.5; },
  childShadow: (g, k) => { k.effects = [shadow('DROP_SHADOW', { showShadowBehindNode: true })]; },
  childInnerShadow: (g, k) => { k.effects = [shadow('INNER_SHADOW')]; },
  childLayerBlur: (g, k) => { k.effects = [blur('LAYER_BLUR')]; },
  childBackgroundBlur: (g, k) => { k.fills = solid(1, 1, 1, 0.3); k.effects = [blur('BACKGROUND_BLUR')]; },
  ownBackgroundBlur: (g) => { g.fills = solid(1, 1, 1, 0.3); g.effects = [blur('BACKGROUND_BLUR')]; },
  ownShadow: (g) => { g.fills = solid(1, 1, 1, 0.3); g.effects = [shadow('DROP_SHADOW', { showShadowBehindNode: true })]; },
  ownLayerBlur: (g) => { g.effects = [blur('LAYER_BLUR')]; },
  childOpacity: (g, k) => { k.opacity = 0.5; },
  mask: (g, k) => { k.isMask = true; },
};
const out = {};
for (const [name, change] of Object.entries(cases)) {
  const g = figma.createFrame(); back.appendChild(g); g.resize(90, 90); g.x = 15; g.y = 15; g.fills = []; g.clipsContent = false;
  const [k] = [0, 1].map((i) => { const n = figma.createRectangle(); g.appendChild(n); n.resize(50, 50); n.x = n.y = 8 + 24 * i; n.fills = i ? solid(0.9, 0.4, 0.6, 0.7) : solid(0.3, 0.6, 0.9, 0.7); return n; });
  change(g, k);
  const png = [];
  for (const mode of ['PASS_THROUGH', 'NORMAL', 'PASS_THROUGH']) { g.blendMode = mode; png.push(figma.base64Encode(await back.exportAsync({ format: 'PNG' }))); }
  out[name] = { same: png[0] === png[1], repeat: png[0] === png[2] };
  g.remove();
}
return out;`;

const CHANGES = ['childBlend', 'childPaintBlend', 'ownPaintBlend', 'childShadowBlend', 'ownOpacity'];
export function holds(s) {
  const all = Object.entries(s || {}), at = (same) => all.filter(([, x]) => x.same === same).map(([k]) => k);
  return { holds: all.length === 15 && all.every(([k, x]) => x.repeat && x.same === !CHANGES.includes(k)),
    said: `NORMAL and PASS_THROUGH export the same PNG with ${at(true).join(', ') || 'none'}; another with ${at(false).join(', ') || 'none'}; the first mode again exports the first PNG: ${all.every(([, x]) => x.repeat)}` };
}
