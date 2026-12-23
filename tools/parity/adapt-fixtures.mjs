// tools/parity/adapt-fixtures.mjs — the design and the readers the adapter's suites share (test-adapt.mjs, test-placed.mjs,
// test-adapt-facts.mjs): a small snapshot, a layer's defaults, and what `adapt` answers for one layer.
import assert from 'node:assert/strict';
import { adapt } from './adapt.mjs';

export const SNAPSHOT = {
  collections: {
    c: { modes: ['Dark', 'Light'], values: {
      Dark: { 'Spacing/12': 12, 'Colour/Text/inverse': '#121212', 'Colour/Stroke/soft': 'rgb(22 22 22 / 0.116)', 'State/Loading/opacity': 0, 'Stroke/2': 2, 'Radius/full': 999, 'Viewport/height': 900 },
      Light: { 'Spacing/12': 12, 'Colour/Text/inverse': '#fdfdfd', 'Colour/Stroke/soft': 'rgb(22 22 22 / 0.116)', 'State/Loading/opacity': 0, 'Stroke/2': 2, 'Radius/full': 999, 'Viewport/height': 900 },
    } },
    type: { modes: ['Desktop', 'Mobile'], values: { Desktop: { 'Body/md/size': 16, 'Prose/section-padding': 56 }, Mobile: { 'Body/md/size': 14, 'Prose/section-padding': 40 } } },
  },
  textStyles: [
    { name: 'Label/md-medium', family: 'Inter', weight: 'Medium', size: 16, lineHeight: 1, letterSpacing: 0 },
    { name: 'Heading/lg', family: 'Inter Display', weight: 'SemiBold', size: 48, lineHeight: 1.15, letterSpacing: -0.02 },
    { name: 'Body/md', family: 'Inter', weight: 'Regular', size: 16, lineHeight: 1.5, letterSpacing: 0, bound: { fontSize: { name: 'Body/md/size' } } },
  ],
  effects: [
    { name: 'Button/primary', layers: [{ type: 'DROP_SHADOW', x: 0, y: 0, blur: 0, spread: 3, color: 'rgb(22 22 22 / 0.116)' }] },
    { name: 'Elevation/raised', layers: [
      { type: 'INNER_SHADOW', x: 0, y: 0, blur: 0, spread: 1, color: 'rgb(22 22 22 / 0.116)' },
      { type: 'DROP_SHADOW', x: 0, y: 2, blur: 8, spread: 0, color: 'rgb(22 22 22 / 0.03)', bound: { color: { name: 'Colour/Text/inverse' } } },
    ] },
  ],
  paintStyles: [{ name: 'Background/brand', paints: [{ type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: 'Colour/Text/inverse' }, { position: 1, color: '#ffffff' }] }] }],
  _meta: { components: ['Button', 'Tag', 'Icon'] },
};
export const CTX = { snapshot: SNAPSHOT, tier: 'Dark' };
export const docs = (tree, layers, ctx = {}) => adapt(tree, { layers: { $root: '.root', ...layers } }, { ...CTX, ...ctx });
export const doc = (tree, layer = '$root', layers = {}, ctx) => docs(tree, layers, ctx).find((d) => d.layer === layer);
// prop → expected for one layer (the last assertion for a prop wins)
export const of = (node, ctx, layer, layers) => Object.fromEntries((doc(node, layer, layers, ctx) || { assertions: [] }).assertions.map((a) => [a.prop, a.kind === 'unresolved' ? `unresolved: ${a.from}` : a.expected]));
export const kindOf = (node, prop, ctx) => (doc(node, '$root', {}, ctx).assertions.find((a) => a.prop === prop) || {}).kind;
export const F = (o) => ({ name: 'F', type: 'FRAME', w: 1, h: 1, sizing: 'HUG/HUG', ...o });
export const two = [{ name: 'A', type: 'FRAME', x: 0, y: 0, w: 4, h: 4, sizing: 'FIXED/FIXED' }, { name: 'B', type: 'FRAME', x: 6, y: 0, w: 4, h: 6, sizing: 'FIXED/FIXED' }];

let n = 0;
/** One case of a suite, and its count at the end. */
export const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
export const passed = () => console.log(`\n${n} passed`);
