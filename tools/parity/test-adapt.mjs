#!/usr/bin/env node
// node tools/parity/test-adapt.mjs — from the toolkit root.
//
// Every translation rule, pinned: a minimal Figma tree in, the expectations
// out. Each fixture names the old behaviour it rules out where one of the two
// adapters this replaced did otherwise (engine-design A1–A22).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adapt, plan, carriers, SLACK_CAP, SPEC_KEYS, unreadRules, libraryIndex, variantOf, unstated } from './adapt.mjs';
import { diff, BAD } from './diff.mjs';
import { KINDS } from './schema.mjs';
import { namer } from '../component-contract/to-code.mjs';
import { cssRows } from '../component-contract/rules.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

const SNAPSHOT = {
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
const CTX = { snapshot: SNAPSHOT, tier: 'Dark' };
const docs = (tree, layers, ctx = {}) => adapt(tree, { layers: { $root: '.root', ...layers } }, { ...CTX, ...ctx });
const doc = (tree, layer = '$root', layers = {}, ctx) => docs(tree, layers, ctx).find((d) => d.layer === layer);
// prop → expected for one layer (the last assertion for a prop wins)
const of = (node, ctx, layer, layers) => Object.fromEntries((doc(node, layer, layers, ctx) || { assertions: [] }).assertions.map((a) => [a.prop, a.kind === 'unresolved' ? `unresolved: ${a.from}` : a.expected]));
const kindOf = (node, prop, ctx) => (doc(node, '$root', {}, ctx).assertions.find((a) => a.prop === prop) || {}).kind;
const F = (o) => ({ name: 'F', type: 'FRAME', w: 1, h: 1, sizing: 'HUG/HUG', ...o });
const two = [{ name: 'A', type: 'FRAME', x: 0, y: 0, w: 4, h: 4, sizing: 'FIXED/FIXED' }, { name: 'B', type: 'FRAME', x: 6, y: 0, w: 4, h: 6, sizing: 'FIXED/FIXED' }];

// ---- text -----------------------------------------------------------------------
// covers probe: font-family font-size font-weight line-height
// covers parity: text-style font-family font-size font-weight
ok('a text style becomes family, size, weight and line height; 0 letter spacing says nothing', (() => {
  const g = of({ name: 'L', type: 'TEXT', w: 42, h: 16, sizing: 'HUG/HUG', textStyle: 'Label/md-medium' });
  return g['font-family'] === 'Inter' && g['font-size'] === '16px' && g['font-weight'] === '500' && g['line-height'] === '16px' && g['letter-spacing'] === undefined;
})());
// Review 2026-10-02 item 9: the plugin stores a style's letter spacing in em
// (a ratio of its size), and the adapter emitted it as px: -2% on a 48px
// heading expected -0.02px where Chrome computes -0.96px.
// covers probe: letter-spacing line-height
// covers parity: letter-spacing-percent letter-spacing-px line-height-percent
ok('a style\'s letter spacing is a ratio of its size, a layer\'s % is too, and a layer\'s px stays px; a fractional line height resolves',
  of({ name: 'H', type: 'TEXT', w: 100, h: 55, sizing: 'HUG/HUG', textStyle: 'Heading/lg' })['letter-spacing'] === '-0.96px'
  && of({ name: 'H', type: 'TEXT', w: 100, h: 55, sizing: 'HUG/HUG', textStyle: 'Heading/lg', letterSpacing: '5%' })['letter-spacing'] === '2.4px'
  && of({ name: 'H', type: 'TEXT', w: 100, h: 55, sizing: 'HUG/HUG', textStyle: 'Heading/lg', letterSpacing: 0.5 })['letter-spacing'] === '0.5px'
  && of({ name: 'H', type: 'TEXT', w: 100, h: 55, sizing: 'HUG/HUG', textStyle: 'Heading/lg' })['line-height'] === '55.2px');
// Project C's old adapter took the style's line height whatever the layer said
// covers probe: line-height
// covers parity: line-height-percent
ok('a layer\'s own line height overrides the style\'s', of({ name: 'L', type: 'TEXT', w: 42, h: 16, sizing: 'HUG/HUG', textStyle: 'Label/md-medium', lineHeight: '150%' })['line-height'] === '24px');
// covers probe: font-size line-height
// covers parity: var-modes bound-text-fields
ok('the type scale resolves in the type tier\'s mode, through the variable the style binds',
  of({ name: 'B', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', textStyle: 'Body/md' }, { typeTier: 'mobile' })['font-size'] === '14px'
  && of({ name: 'B', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', textStyle: 'Body/md' }, { typeTier: 'desktop' })['line-height'] === '24px');
ok('a text style the snapshot does not hold is a finding, not a skipped layer',
  of({ name: 'L', type: 'TEXT', w: 42, h: 16, sizing: 'HUG/HUG', textStyle: 'Label/gone' })['font-family'] === 'unresolved: text style Label/gone');
// Project C's old adapter asserted LEFT/CENTER only on FILL text (A17)
// covers probe: text-align
// covers parity: align-left-center-right
ok('text align needs room: a FIXED or FILL box aligns, a hugging one does not',
  of({ name: 'T', type: 'TEXT', w: 10, h: 10, sizing: 'FIXED/HUG', textAlign: 'CENTER' })['text-align'] === 'center'
  && of({ name: 'T', type: 'TEXT', w: 10, h: 10, sizing: 'HUG/HUG', textAlign: 'LEFT' })['text-align'] === undefined);
// A22: one row each, and the design's own cut exempts it
// covers parity: truncation-ending max-lines
ok('text owes a fits check unless the design cuts it',
  of({ name: 'T', type: 'TEXT', w: 10, h: 10, sizing: 'HUG/HUG' })['-clipped'] === 'no'
  && of({ name: 'T', type: 'TEXT', w: 10, h: 10, sizing: 'HUG/HUG', truncate: true })['-clipped'] === undefined
  && of({ name: 'T', type: 'TEXT', w: 10, h: 10, sizing: 'HUG/HUG', maxLines: 2 })['-max-lines'] === '2');

// ---- tokens (A12) -------------------------------------------------------------------
// both old adapters dropped a token they could not resolve, which read as agreement
ok('an unresolvable token is a finding, excused only by a waiver that names it', (() => {
  const d = doc(F({ fills: ['Colour/Nowhere'] }));
  const rows = diff([d], { $root: { 'background-color': 'rgb(0, 0, 0)' } });
  const waived = diff([d], { $root: {} }, { waivers: { '$root.background-color': 'the variable is renamed in the next release' } });
  const bg = (rs) => rs.find((r) => r.prop === 'background-color').kind;
  return bg(rows) === 'unresolved' && BAD.includes('unresolved') && bg(waived) === 'waived'
    && /^unresolved: a mixed/.test(of({ name: 'L', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', textStyle: 'mixed' })['font-family']);
})());

// ---- fills (A13, A14, A15) ------------------------------------------------------------
// covers probe: color background-color
// covers parity: fill-solid text-fill var-color var-modes
ok('a fill is color on text, background-color on a frame, and the tier decides the value',
  of({ name: 'L', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', fills: ['Colour/Text/inverse'] }).color === 'rgba(18, 18, 18, 1)'
  && of(F({ fills: ['Colour/Text/inverse'] }), { tier: 'Light' })['background-color'] === 'rgba(253, 253, 253, 1)');
// Project C's old adapter asserted background-color on a path (A14)
// covers probe: fill background-color
// covers parity: vector-shape
ok('a VECTOR has no CSS box and its paint is `fill`', (() => {
  const g = of({ name: 'Icon', type: 'VECTOR', w: 14, h: 14, sizing: 'FIXED/FIXED', fills: ['Colour/Text/inverse'] });
  return g.width === undefined && g.fill === 'rgba(18, 18, 18, 1)' && g['background-color'] === undefined;
})());
// Project C's old adapter skipped a literal (A13)
// covers probe: background-color
// covers parity: fill-solid
ok('a literal fill is still drawn, so it is still judged', of(F({ fills: ['#ff0000'] }))['background-color'] === 'rgba(255, 0, 0, 1)');
// covers probe: background-color
// covers parity: fill-multiple
ok('an image above the bottom paint is content; another stack is said, not guessed (A15)',
  of(F({ fills: ['Colour/Text/inverse', 'IMAGE:FILL'] }))['background-color'] === 'rgba(18, 18, 18, 1)'
  && /^unresolved: a stack/.test(of(F({ fills: ['Colour/Text/inverse', '#ffffff'] }))['background-color']));
// covers probe: background-image background-color
// covers parity: fill-style fill-linear
ok('a colour style is its gradient; one the snapshot lacks is a finding',
  of(F({ fillStyle: 'Background/brand', fills: [] }))['background-image'].angle === 90
  && /^unresolved: colour style/.test(of(F({ fillStyle: 'Background/gone' }))['background-color']));
// A16: Project C compared stops only; the first engine derived a diagonal's
// CSS angle from the handles' 135° and the box, as atan2(h·sin, w·cos). Figma's
// own frame export refutes it on Project C's Screens file: two gradients
// recorded at 135° render at CSS 110.9° (the header, 1728×660) and at CSS 135°
// (the newsletter block, 912×142) — every unoccluded sample within 5 of 765 in
// RGB under those angles, 29–74 off under the old formula. The direction is
// the transform's first row on the box; these transforms are the ones those
// two renders imply.
const grad = (transform, stops = [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }]) => of(F({ fills: [{ type: 'GRADIENT_LINEAR', angle: 135, ...(transform ? { transform } : {}), stops }] }))['background-image'];
const paints = (e, image, w, h) => KINDS.gradient.compare(e, { image, w, h }, {}, {});
const RB = (head, a = 0, b = 100) => `linear-gradient(${head}, rgb(255, 0, 0) ${a}%, rgb(0, 0, 255) ${b}%)`;
// covers probe: background-image
// covers parity: fill-linear
ok('a gradient\'s direction is its transform\'s on the box, as two real renders show', (() => {
  const [W, H] = [1728, 660], header = grad([[W * W / (W * W + H * H), H * H / (W * W + H * H), 0], [0, 1, 0]]);
  const [w, h] = [912, 142], block = grad([[w / (w + h), h / (w + h), 0], [0, 1, 0]]);
  return paints(header, RB('110.9deg'), W, H) && !paints(header, RB('135deg'), W, H) && !paints(header, RB('159.1deg'), W, H)
    && paints(block, RB('135deg'), w, h) && !paints(block, RB('to right bottom'), w, h) && !paints(block, RB('98.85deg'), w, h);
})());
// covers probe: background-image
// covers parity: fill-linear
ok('a corner keyword is resolved on the box, as CSS resolves it', (() => {
  const [w, h] = [1000, 100];
  const e = grad([[w * w / (w * w + h * h), h * h / (w * w + h * h), 0], [0, 1, 0]]);   // perpendicular on the box
  const corner = grad([[0.5, 0.5, 0], [0, 1, 0]]);                                        // perpendicular in the unit square
  return !paints(e, RB('to right bottom'), w, h) && paints(corner, RB('to right bottom'), w, h) && paints(corner, RB('to right bottom'), 100, 100) && paints(corner, RB('135deg'), 100, 100);
})());
// covers probe: background-image
// covers parity: gradient-stops
ok('stops fall where the transform puts them on CSS\'s corner-to-corner line', (() => {
  const e = grad([[0.5, 0, 0.25], [0, 1, 0]], [{ position: 0.25, color: '#ff0000' }, { position: 0.75, color: '#0000ff' }]);
  return paints(e, RB('90deg', 0, 100), 400, 100) && !paints(e, RB('90deg', 25, 75), 400, 100);
})());
// covers probe: background-image
// covers parity: fill-linear
ok('without a transform an axis-aligned angle is judged and a diagonal is said, not guessed', (() => {
  const flat = of(F({ fills: [{ type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }] }] }))['background-image'];
  return paints(flat, RB('90deg'), 900, 100) && paints(flat, RB('to right'), 900, 100) && !paints(flat, RB('270deg'), 900, 100)
    && /^unresolved: a 135° gradient recorded without its transform/.test(grad(null));
})());

// covers parity: fill-angular
// figma-fact:angular-gradient-sweep: Figma sweeps from its second handle, clockwise, the last stop blending round into the first
const ang = (transform, w = 40, h = 40, stops = [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }]) => adapt(F({ w, h, fills: [{ type: 'GRADIENT_ANGULAR', transform, stops }] }), { layers: { $root: '.r' } }, CTX)[0].assertions.find((a) => a.prop === 'background-image') || {};
const swept = (image, w, h) => KINDS.gradient.compare(ang([[1, 0, 0], [0, 1, 0]], w, h).expected, { image, w: 40, h: 40 }, null, {});
ok('an angular fill is the conic it draws, its default centre stated or dropped, a stop in degrees or percent; another turn or a stretched one is not it',
  swept('conic-gradient(from 90deg, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)') && swept('conic-gradient(from 90deg at 50% 50%, rgb(255, 0, 0) 0deg, rgb(0, 0, 255) 360deg)')
  && !swept('conic-gradient(rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)') && !swept('conic-gradient(from 90deg, rgb(255, 0, 0) 0%, rgb(0, 128, 0) 100%)')
  && ang([[2, 0, 0], [0, 1, 0]]).expected === null && ang([[1, 0, 0], [0, 1, 0]], 80, 40).expected === null, JSON.stringify(ang([[1, 0, 0], [0, 1, 0]])));

// a radial gradient: its ellipse in percentages of the box (values.mjs radialOf) against Chrome's computed radial, the
// middle left out; a turned one said (2026-11-28)
// covers probe: background-image
// covers parity: fill-radial gradient-stops
ok('a radial gradient is judged by its ellipse and stops; a turned one is said', (() => {
  const rad = (transform) => of(F({ fills: [{ type: 'GRADIENT_RADIAL', transform, stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }] }] }))['background-image'];
  const e = rad([[1, 0, 0], [0, 1, 0]]);
  return paints(e, 'radial-gradient(50% 50%, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)', 40, 20) && !paints(e, 'radial-gradient(40% 50%, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)', 40, 20)
    && !paints(e, 'radial-gradient(50% 50% at 30% 50%, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)', 40, 20)
    && /^unresolved: a radial gradient turned/.test(rad([[0.7071, 0.7071, 0], [-0.7071, 0.7071, 0.5]]));
})());

// an effect with no style is judged from the layers the snapshot records, top first as box-shadow lists them; an older
// snapshot's word alone is said (2026-11-28)
// covers probe: box-shadow
// covers parity: drop-shadow shadow-multiple shadow-spread
ok('an effect with no style is its recorded layers, Figma\'s last on top; without them it is said', (() => {
  const lit = of(F({ effect: 'literal', effects: ['DROP_SHADOW', 'DROP_SHADOW'], effectLayers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 0, spread: 2, color: 'rgb(255 0 0)' }, { type: 'DROP_SHADOW', x: 0, y: 2, blur: 0, spread: 2, color: 'rgb(0 0 255)' }] }))['box-shadow'];
  return lit === '0px 2px 0px 2px rgba(0, 0, 255, 1), 0px 2px 0px 2px rgba(255, 0, 0, 1)' && /^unresolved: an unbound effect, whose values this older snapshot/.test(of(F({ effect: 'literal', effects: ['DROP_SHADOW'] }))['box-shadow']);
})());
// a gradient stroke, as the contract paints it: in the layout, all round and square, a border whose border-image is the
// gradient; off the layout it is said, never "[object Object]" (2026-11-28)
// covers probe: border-image-source border-top-width
// covers parity: stroke-gradient
ok('a gradient stroke is judged as border-image where it takes room; off the layout it is said', (() => {
  const g = { type: 'GRADIENT_LINEAR', angle: 90, transform: [[1, 0, 0], [0, 1, 0]], stops: [{ position: 0, color: '#ff0000' }, { position: 1, color: '#0000ff' }] };
  const a = doc(F({ w: 40, h: 20, strokes: [g], strokeAlign: 'INSIDE', strokeSides: [2, 2, 2, 2] })).assertions;
  const img = a.find((x) => x.prop === 'border-image-source'), off = of(F({ w: 40, h: 20, strokes: [g], strokeAlign: 'OUTSIDE', strokeSides: [2, 2, 2, 2] }));
  return img && img.kind === 'borderGradient' && KINDS.borderGradient.compare(img.expected, { image: 'linear-gradient(90deg, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)', w: 40, h: 20 }, {}, {})
    && a.find((x) => x.prop === 'border-top-width').expected === '2px' && !JSON.stringify(a).includes('[object Object]')
    && /^unresolved: a gradient stroke off the layout/.test(off['border-image-source']) && !JSON.stringify(off).includes('[object Object]');
})());

// ---- layout ---------------------------------------------------------------------------------
// covers probe: padding-top padding-right
// covers parity: padding
// a layer's own modes, recorded on it or an ancestor, win for the collection each names (report ba6b626b: a Mobile
// section's spacing expected at Desktop); the window's tier for every other collection
// covers parity: padding explicit-mode
ok('a bound value resolves at the mode its layer or an ancestor sets for that collection; the tier for every other', (() => {
  const inner = F({ name: 'Section', pad: [56, 0, 56, 0], bindings: { pad: ['Prose/section-padding', null, 'Prose/section-padding', null] } });
  const mobile = F({ name: 'Wrap', modes: { type: 'Mobile' }, children: [inner] });
  const at = (tree) => of(tree, undefined, 'Section', { Section: '.section' })['padding-top'];
  const colour = of(F({ name: 'Wrap', modes: { type: 'Mobile' }, fills: ['Colour/Text/inverse'] }), undefined, '$root')['background-color'];
  return at(mobile) === '40px' && at(F({ name: 'Wrap', children: [inner] })) === '56px' && colour === 'rgba(18, 18, 18, 1)';
})());
// the walk writes a layer's pixel line height bare ('26'); it is the layer's own, never the style's ratio times the size
// (report 23878a2d: a Mobile heading expected at 26.7146 where the layer records 26)
// covers parity: line-height-px
ok('a layer\'s bare line height is pixels, over the style\'s ratio', (() => {
  const t = { name: 'T', type: 'TEXT', w: 10, h: 26, textStyle: 'Heading/lg', lineHeight: '26', text: 'x' };
  return of(t)['line-height'] === '26px' && of({ ...t, lineHeight: '26px' })['line-height'] === '26px' && of({ ...t, lineHeight: undefined })['line-height'] === '55.2px';
})());
ok('padding is four properties, each preferring its bound token',
  of(F({ pad: [12, 4, 12, 4], bindings: { pad: ['Spacing/12', null, 'Spacing/12', null] } }))['padding-top'] === '12px'
  && of(F({ pad: [12, 4, 12, 4] }))['padding-right'] === '4px');
// A5: Project D's adapter asserted row-gap whatever the axis, with one child,
// and never a gap of 0; Project C's read column-gap unless it was unset
// covers probe: column-gap row-gap
// covers parity: item-spacing
ok('a gap is the primary axis\'s, between two in-flow children, 0 included',
  of(F({ w: 40, h: 8, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MIN/MIN', gap: 12, children: two }))['column-gap'] === '12px'
  && of(F({ w: 8, h: 40, sizing: 'FIXED/FIXED', layout: 'VERTICAL', align: 'MIN/MIN', gap: 0, children: two }))['row-gap'] === '0px'
  && of(F({ w: 8, h: 40, sizing: 'FIXED/FIXED', layout: 'VERTICAL', align: 'MIN/MIN', gap: 12, children: [two[0]] }))['row-gap'] === undefined
  && of(F({ w: 40, h: 40, sizing: 'FIXED/FIXED', layout: 'GRID', gap: 8, children: two }))['row-gap'] === undefined);
// A6: Project C asserted space-between with no space to distribute
// Review 2026-10-02 item 40: the leftover itemSpacing of a SPACE_BETWEEN frame
// was taken as space its children use, so 2px between two boxes read as none.
// covers probe: justify-content column-gap
// covers parity: item-spacing-auto
ok('SPACE_BETWEEN distributes where there is free space, and never gaps; its leftover spacing takes none', (() => {
  const roomy = of(F({ w: 40, h: 8, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'SPACE_BETWEEN/CENTER', gap: 16, children: two }));
  const leftover = of(F({ w: 10, h: 8, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'SPACE_BETWEEN/CENTER', gap: 16, children: two }));
  const flush = of(F({ w: 8, h: 8, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'SPACE_BETWEEN/CENTER', gap: 16, children: two }));
  return roomy['justify-content'] === 'space-between' && roomy['column-gap'] === undefined && leftover['justify-content'] === 'space-between' && flush['justify-content'] === undefined;
})());
// covers probe: justify-content align-items
// covers parity: layout-direction main-align-start-center-end cross-align cross-align-baseline auto-layout-frame
ok('auto layout states a direction and an alignment on each axis', (() => {
  const col = of(F({ w: 1416, h: 109, sizing: 'FILL/FIXED', layout: 'VERTICAL', align: 'MIN/CENTER', children: two }));
  const row = of(F({ w: 40, h: 10, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MAX/BASELINE', wrap: false, children: two }));
  return col['-stacking'] === 'column' && col['align-items'] === 'center' && row['justify-content'] === 'flex-end' && row['align-items'] === 'baseline';
})());
// the first engine asserted flex-wrap on every frame: 240 rows on children that
// fit on one line, where `wrap` and `nowrap` draw the same line
// covers probe: flex-wrap
// covers parity: wrap
ok('wrapping is asserted only where the children do not fit on one line', (() => {
  const fits = of(F({ w: 40, h: 10, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', wrap: false, children: two }));
  const tight = of(F({ w: 8, h: 10, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', gap: 2, wrap: true, children: two }));
  return fits['flex-wrap'] === undefined && tight['flex-wrap'] === 'wrap';
})());
// covers probe: justify-content
// covers parity: item-spacing-auto
ok('SPACE_BETWEEN with one child is the start, as Figma and CSS both place it',
  of(F({ w: 200, h: 20, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'SPACE_BETWEEN/MIN', children: [two[0]] }))['justify-content'] === 'flex-start');
// covers probe: justify-content align-items
// covers parity: main-align-start-center-end cross-align
ok('alignment is asserted only where there is free space', (() => {
  const snug = of(F({ w: 16, h: 16, sizing: 'FIXED/FIXED', layout: 'VERTICAL', align: 'CENTER/CENTER', children: [{ name: 'T', type: 'VECTOR', x: 0, y: 0, w: 16, h: 16, sizing: 'FIXED/FIXED' }] }));
  const padded = of(F({ w: 200, h: 40, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'CENTER/CENTER', pad: [12, 68, 12, 68], children: [{ name: 'B', type: 'FRAME', x: 68, y: 12, w: 64, h: 16, sizing: 'FIXED/FIXED' }] }));
  return snug['justify-content'] === undefined && padded['align-items'] === undefined;
})());
// covers probe: overflow
// covers parity: clips-content
ok('a clip is asserted only where a child leaves the frame',
  of(F({ w: 100, h: 20, sizing: 'FIXED/FIXED', clips: true, children: [{ name: 'L', type: 'TEXT', x: 0, y: 0, w: 80, h: 20, sizing: 'HUG/HUG' }] })).overflow === undefined
  && of(F({ w: 100, h: 20, sizing: 'FIXED/FIXED', clips: true, children: [{ name: 'L', type: 'TEXT', x: 0, y: 0, w: 140, h: 20, sizing: 'HUG/HUG' }] })).overflow === 'hidden');

// ---- size (A7, A8) ----------------------------------------------------------------------------
// Project C asserted no hug width and no text height
// The first engine counted every text run below a box on both axes, so a page
// hugging 200 runs had 200px of slack on its height. Figma sizes a hugging text
// box to a whole pixel (all 10,620 such widths and heights in two projects'
// snapshots are integers; fill widths are not), so the slack is a pixel per
// text box in series along the axis: summed along a row's width or a column's
// height, the biggest child's across it, none through a fixed size.
const T = (o) => ({ name: 'T', type: 'TEXT', w: 30, h: 16, sizing: 'HUG/HUG', ...o });
const within = (node, prop, layer = '$root', layers = {}) => (doc(node, layer, layers).assertions.find((a) => a.prop === prop) || {}).within;
// covers probe: width height
// covers parity: size-fixed size-hug
ok('a FIXED axis is exact, and a hugging one is within a pixel per text box in series on that axis', (() => {
  const row = F({ w: 66, h: 16, layout: 'HORIZONTAL', children: [T(), T({ name: 'U' })] });
  const col = F({ w: 30, h: 32, layout: 'VERTICAL', children: [T(), T({ name: 'U' }), F({ name: 'Fixed', w: 30, h: 40, sizing: 'FIXED/FIXED', children: [T({ name: 'In' })] })] });
  return kindOf(row, 'width') === 'hugLength' && within(row, 'width') === 2 && within(row, 'height') === 1
    && within(col, 'height') === 2 && within(col, 'width') === 1
    && kindOf(F({ w: 66, h: 44, sizing: 'HUG/FIXED' }), 'height') === 'length'
    && within(F({ w: 24, h: 24, layout: 'HORIZONTAL', children: [{ name: 'I', type: 'VECTOR', w: 24, h: 24, sizing: 'FIXED/FIXED' }] }), 'width') === 0
    // a text box the design fixed is a snapped one frozen: 21 for an 18px line at 115%, where a browser sets 20.7
    && within(F({ w: 400, h: 21, layout: 'HORIZONTAL', children: [T({ h: 21, sizing: 'FILL/FIXED' })] }), 'height') === 1;
})());
// The first engine asserted a filled text box's width, and failed five
// components whose words sit exactly where Figma draws them in a box that hugs.
// covers probe: width height
// covers parity: size-fill-main
ok('a text box filling its row is asked its width only where its words are aligned in it', (() => {
  const row = (align) => F({ w: 300, h: 16, sizing: 'FIXED/HUG', layout: 'HORIZONTAL', children: [T({ name: 'L', w: 300, sizing: 'FILL/HUG', textAlign: align })] });
  return of(row('LEFT'), {}, 'L', { L: '.l' }).width === undefined && of(row('CENTER'), {}, 'L', { L: '.l' }).width === '300px'
    && of(row('LEFT'), {}, 'L', { L: '.l' }).height === '16px';
})());
// covers probe: width height
// covers parity: size-fill-main
ok('a filling box takes its parent\'s slack, and its siblings\' along the parent\'s run', (() => {
  const page = F({ w: 400, h: 100, sizing: 'FIXED/HUG', layout: 'HORIZONTAL', children: [T(), F({ name: 'Fill', w: 370, h: 16, sizing: 'FILL/HUG', layout: 'VERTICAL', children: [T({ name: 'A' }), T({ name: 'B' })] })] });
  return within(page, 'width', 'Fill', { Fill: '.fill' }) === 1 && within(page, 'height', 'Fill', { Fill: '.fill' }) === 2;
})());
// Project C asserted width == minWidth, wrong as soon as content grows
// covers probe: min-width width
// covers parity: min-width
ok('min-width is its own property, never the width', (() => {
  const g = of(F({ w: 120, h: 40, sizing: 'HUG/FIXED', minWidth: 40 }));
  return g['min-width'] === '40px' && g.width === '120px';
})());
// covers probe: max-height
// covers parity: max-width
ok('a token naming the window a frame was drawn in is the project\'s canvas, not a value',
  of(F({ maxHeight: 900, bindings: { maxHeight: 'Viewport/height' } }), { parity: { canvas: ['Viewport/'] } })['max-height'] === undefined
  && of(F({ maxHeight: 900, bindings: { maxHeight: 'Viewport/height' } }))['max-height'] === '900px');
ok('a layer on its ancestor\'s element has that ancestor\'s box', (() => {
  const tree = F({ w: 79, h: 44, sizing: 'HUG/FIXED', children: [{ name: 'Label', type: 'TEXT', w: 47, h: 18, sizing: 'HUG/HUG' }] });
  const label = doc(tree, 'Label', { Label: '.root' });
  return !label.assertions.some((a) => a.prop === 'width' || a.prop === 'height') && doc(tree, 'Label', { Label: '.label' }).assertions.some((a) => a.prop === 'width');
})());
// A9: Project D's adapter compared the string, so 999px against a drawn 22px pill differed
// covers probe: border-radius
// covers parity: radius-uniform radius-full css-percent-radius
ok('a radius is compared as CSS draws it, scaled to fit the box',
  KINDS.radius.compare('999px', { r: '22px', w: 80, h: 44 }, {}, {}) && KINDS.radius.compare('50%', { r: '999px', w: 40, h: 40 }, {}, {})
  && !KINDS.radius.compare('8px', { r: '4px', w: 80, h: 44 }, {}, {}) && of(F({ radius: 999, bindings: { radius: 'Radius/full' } }))['border-radius'] === '999px');
// A10 lives in the schema: an opacity of 0.4 against 1 differs whatever lengths allow
// covers probe: opacity
// covers parity: opacity
ok('an opacity bound to a token resolves through the token', of(F({ opacity: 0, bindings: { opacity: 'State/Loading/opacity' } })).opacity === '0');

// ---- strokes (A1–A4) ------------------------------------------------------------------------
const S = (o) => F({ strokes: ['Colour/Text/inverse'], strokeAlign: 'INSIDE', ...o });
ok('a stroke whose width the snapshot does not record is a finding, never 1px; a side of 0 draws none', (() => {
  const w = (o) => of(S({ layout: 'HORIZONTAL', strokesInLayout: true, children: [{ name: 'k', type: 'FRAME', w: 4, h: 4 }], ...o })), said = 'unresolved: a stroke whose width the snapshot does not record';
  return w({})['border-top-width'] === said && w({ strokeWeight: 2 })['border-top-width'] === '2px' && w({ strokeSides: [0, 0, 3, 0] })['border-bottom-width'] === '3px' && !['1px', said].includes(w({ strokeSides: [0, 0, 3, 0] })['border-top-width'])
    && Object.values(of(S({}))).includes(said);
})());
// strokes by what Figma draws (spec.cjs strokeEffect): a dash on a layer painting no stroke is no border style; a box
// with no auto layout holding children draws its inside stroke over them (a ring), with auto layout including strokes a border
{ const kid = [{ name: 'k', type: 'FRAME', w: 4, h: 4 }];
  // covers probe: border-top-width
  // covers parity: stroke-dash stroke-inside strokes-in-layout
  ok('a dash draws only where a stroke does; an inside stroke takes room only on an auto layout of its own, where children sit',
    !Object.keys(of(F({ dashed: [2, 2] }))).some((k) => /border-.*-style/.test(k)) && Object.keys(of(S({ dashed: [2, 2], strokeSides: [1, 1, 1, 1] }))).some((k) => /border-.*-style/.test(k))
    && of(S({ strokeSides: [1, 1, 1, 1], strokesInLayout: true, children: kid }))['-inner-ring-width'] === '1px'
    && of(S({ strokeSides: [1, 1, 1, 1], strokesInLayout: true, layout: 'HORIZONTAL', children: kid }))['border-top-width'] !== undefined); }
// A1: Project D's adapter read strokeSides as flags and asserted 1px
// covers probe: border-bottom-width border-left-width
// covers parity: stroke-per-side stroke-weight
ok('a side\'s stroke width is its weight, or its bound token', of(S({ strokeSides: [0, 0, 3, 0], strokesInLayout: true }))['border-bottom-width'] === '3px'
  && of(S({ strokeSides: [2, 2, 2, 2], strokesInLayout: true, bindings: { strokeWeight: ['Stroke/2', 'Stroke/2', 'Stroke/2', 'Stroke/2'] } }))['border-left-width'] === '2px');
// A3: Project C never compared a border's colour
// covers probe: border-top-color border-right-width border-right-color
// covers parity: stroke-per-side stroke-solid
ok('a border is asked its colour per side, where the side has a stroke', (() => {
  const g = of(S({ strokeSides: [1, 0, 1, 0], strokesInLayout: true }));
  return g['border-top-color'] === 'rgba(18, 18, 18, 1)' && g['border-right-width'] === '0px' && g['border-right-color'] === undefined;
})());
// covers parity: stroke-weight
ok('a stroke width is exact where lengths are not', !KINDS.strokeWidth.compare('1px', '0px', {}, { length: 1 }) && KINDS.length.compare('1px', '0px', {}, { length: 1 }));
// A2: Project C accepted a border or any ring whatever the flag said
// covers probe: box-shadow
// covers parity: stroke-inside strokes-in-layout
ok('an inside stroke is a border when Figma includes it in the layout', of(S({ strokeSides: [1, 1, 1, 1], strokesInLayout: true }))['box-shadow'] === undefined);
// The first engine demanded an inset shadow for a four-sided ring, and failed an
// avatar whose ring is an outline drawn 1px inward: the same ring, and the one
// that paints over an image child as Figma paints a frame's stroke over its
// content. A ring is asserted as the ring the probe reads, outline or shadow.
// covers probe: box-shadow border-top-width
// covers parity: stroke-inside stroke-per-side
ok('and drawn over the content when it is not — a ring on four sides, an inset edge on one', (() => {
  const ring = of(S({ strokeSides: [1, 1, 1, 1], strokesInLayout: false }));
  return ring['-inner-ring-width'] === '1px' && ring['-inner-ring-color'] === 'rgba(18, 18, 18, 1)' && ring['-ring-width'] === undefined
    && ring['box-shadow'] === undefined && ring['border-top-width'] === undefined
    && of(S({ strokeSides: [0, 0, 2, 0], strokesInLayout: false }))['box-shadow'] === 'inset 0px -2px 0px 0px rgba(18, 18, 18, 1)';
})());
// covers probe: box-shadow
// covers parity: stroke-inside effect-style
ok('a stroke ring and an effect style share the one box-shadow property',
  of(S({ strokeSides: [1, 1, 1, 1], strokesInLayout: false, effect: 'Button/primary' }))['box-shadow']
    === 'inset 0px 0px 0px 1px rgba(18, 18, 18, 1), 0px 0px 0px 3px rgba(22, 22, 22, 0.116)');
// Item 40 of the 2026-10-02 review: an OUTSIDE ring beside an effect was
// held to an outline, one spelling of two that paint the same.
// covers probe: box-shadow
// covers parity: stroke-outside stroke-center effect-style
ok('an OUTSIDE ring beside an effect style is one of box-shadow\'s layers, as an INSIDE ring is; a CENTER one stays an outline', (() => {
  const g = of(S({ strokeAlign: 'OUTSIDE', strokeSides: [1, 1, 1, 1], effect: 'Button/primary' }));
  const c = of(S({ strokeAlign: 'CENTER', strokeSides: [2, 2, 2, 2], effect: 'Button/primary' }));
  return g['box-shadow'] === '0px 0px 0px 1px rgba(18, 18, 18, 1), 0px 0px 0px 3px rgba(22, 22, 22, 0.116)' && g['-ring-width'] === undefined && c['-ring-offset'] === '-1px';
})());
// Item 40: the plugin listed counterAxisSpacing as recorded under `gap`, and never recorded it.
// covers probe: column-gap row-gap
// covers parity: wrap counter-axis-spacing
ok('a wrapping frame\'s line spacing is the cross-axis gap where the snapshot records one, and nothing where it does not', (() => {
  // 4 + 8 + 4 in 12 overruns, so the two lines and the 24 between them are drawn
  const wrapped = of(F({ w: 12, h: 40, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MIN/MIN', wrap: true, gap: 8, crossGap: 24, children: two }));
  const plain = of(F({ w: 12, h: 40, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MIN/MIN', wrap: true, gap: 8, children: two }));
  // S8 (round 3): 4 + 8 + 4 in 200 is one line, and no row-gap draws anything
  const oneLine = of(F({ w: 200, h: 40, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MIN/MIN', wrap: true, gap: 8, crossGap: 24, children: two }));
  return wrapped['column-gap'] === '8px' && wrapped['row-gap'] === '24px' && plain['row-gap'] === undefined && SPEC_KEYS.crossGap
    && oneLine['row-gap'] === undefined && oneLine['column-gap'] === '8px';
})());
// 2026-12-04: a library whose wrapping frames all fit on one line read crossGap as declared and never read
ok('gate 10 counts a rule read where it shows only past the drawn size, and still names a key nothing reads', (() => {
  const tree = F({ name: 'Root', w: 200, h: 40, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MIN/MIN', wrap: true, gap: 8, crossGap: 24, children: two });
  const asDrawn = unreadRules([tree], {});
  SPEC_KEYS.zzUnread = { rule: 'a rule the adapter never reads' };
  try {
    const dead = unreadRules([{ ...tree, zzUnread: 1 }], {});
    return !asDrawn.some((l) => l.startsWith('crossGap')) && dead.some((l) => l.startsWith('zzUnread'));
  } finally { delete SPEC_KEYS.zzUnread; }
})());
// covers probe: border-top-width border-right-width border-left-width stroke stroke-width
// covers parity: vector-shape stroke-weight
ok('a line is a border on its leading edge whatever its alignment; any other path has a stroke', (() => {
  const line = of(S({ type: 'VECTOR', w: 378, h: 0, sizing: 'FILL/FIXED', strokeSides: [1, 1, 1, 1], strokeAlign: 'CENTER' }));
  const upright = of(S({ type: 'VECTOR', w: 0, h: 40, sizing: 'FIXED/FILL', strokeSides: [1, 1, 1, 1] }));
  const path = of(S({ type: 'VECTOR', w: 10, h: 10, sizing: 'FIXED/FIXED', strokeSides: [2, 2, 2, 2], strokeAlign: 'CENTER' }));
  return line['border-top-width'] === '1px' && line['border-right-width'] === '0px' && upright['border-left-width'] === '1px'
    && path.stroke === 'rgba(18, 18, 18, 1)' && path['stroke-width'] === '2px' && path['border-left-width'] === undefined;
})());
// a library swapped so its stored sizes carry float noise: 22 assertions failed on 0.00003px, and a divider 0.0001 high
// stopped reading as a line (report 9d3cb84f)
ok('a size is written to four places, as a line height is; a vector under 0.001 on one axis is a line', (() => {
  const g = of(F({ w: 324.0000305, h: 243.00002, sizing: 'FIXED/FIXED', minWidth: 40.00001 }));
  const flat = of(S({ type: 'VECTOR', w: 378, h: 0.0001, sizing: 'FILL/FIXED', strokeSides: [1, 1, 1, 1], strokeAlign: 'CENTER' }));
  const thin = of(S({ type: 'VECTOR', w: 10, h: 0.001, sizing: 'FIXED/FIXED', strokeSides: [1, 1, 1, 1], strokeAlign: 'CENTER' }));
  return g.width === '324px' && g.height === '243px' && g['min-width'] === '40px' && of(F({ w: 12.34567, h: 1, sizing: 'FIXED/FIXED' })).width === '12.3457px' && of(F({ w: null, h: 1, sizing: 'FIXED/FIXED' })).width !== '0px'
    && flat['border-top-width'] === '1px' && flat['border-right-width'] === '0px' && flat.stroke === undefined && thin.stroke === 'rgba(18, 18, 18, 1)';
})());
// A4: Project D's adapter asserted nothing for OUTSIDE; Project C an inset edge
// covers probe: box-shadow
// covers parity: stroke-outside stroke-center stroke-per-side
ok('an OUTSIDE edge is an outer shadow, a four-sided one a ring, CENTER a ring half in', (() => {
  const edge = of(S({ strokeAlign: 'OUTSIDE', strokeSides: [0, 0, 1, 0] }));
  const ring = of(S({ strokeAlign: 'OUTSIDE', strokeSides: [2, 2, 2, 2] }));
  const centre = of(S({ strokeAlign: 'CENTER', strokeSides: [2, 2, 2, 2] }));
  return edge['box-shadow'] === '0px 1px 0px 0px rgba(18, 18, 18, 1)' && ring['-ring-width'] === '2px' && ring['-ring-offset'] === '0px' && centre['-ring-offset'] === '-1px';
})());
// covers probe: border-bottom-width box-shadow
// covers parity: stroke-outside clips-content
ok('an OUTSIDE stroke on an edge flush with a clipping ancestor is not drawn', (() => {
  const content = { name: 'Content', type: 'FRAME', x: 0, y: 0, w: 422, h: 40, sizing: 'FIXED/FIXED', strokes: ['Colour/Text/inverse'], strokeAlign: 'OUTSIDE', strokeSides: [0, 0, 1, 0] };
  const list = (clips, y) => F({ name: 'List', clips, w: 422, h: 120, sizing: 'FIXED/FIXED', children: [{ name: 'Row', type: 'FRAME', x: 0, y, w: 422, h: 40, sizing: 'FIXED/FIXED', children: [content] }] });
  const last = of(list(true, 80), {}, 'Row > Content', { 'Row > Content': '.c' });
  const mid = of(list(true, 0), {}, 'Row > Content', { 'Row > Content': '.c' });
  return last['border-bottom-width'] === '0px' && last['box-shadow'] === undefined && mid['box-shadow'] === '0px 1px 0px 0px rgba(18, 18, 18, 1)'
    && of(list(false, 80), {}, 'Row > Content', { 'Row > Content': '.c' })['border-bottom-width'] === undefined;
})());

// ---- effects (A19, A20) ------------------------------------------------------------------------
// covers probe: box-shadow
// covers parity: drop-shadow inner-shadow shadow-multiple effect-style var-color var-modes
ok('an effect style becomes a box-shadow, top layer first, a bound colour in the tier', (() => {
  const g = of(F({ effect: 'Elevation/raised', effects: ['INNER_SHADOW', 'DROP_SHADOW'] }), { tier: 'Light' });
  return g['box-shadow'] === '0px 2px 8px 0px rgba(253, 253, 253, 1), inset 0px 0px 0px 1px rgba(22, 22, 22, 0.116)'
    && of(F({ effects: ['DROP_SHADOW'] }))['box-shadow'] === undefined && /^unresolved/.test(of(F({ effect: 'Gone' }))['box-shadow']);
})());
// A20: Project D's adapter asserted nothing where the design has no effect
// covers probe: box-shadow
ok('an effect or stroke a sibling variant draws, dropped here, is an absence to hold', (() => {
  const carried = { effect: new Set(['$root']), stroke: new Set(['$root']) };
  const bare = of(F(), { carried });
  return bare['box-shadow'] === 'none' && bare['-stroke'] === 'none' && of(F(), { carried, state: 'focus' })['box-shadow'] === undefined
    && of(S({ strokeSides: [1, 1, 1, 1], strokesInLayout: true }), { carried })['box-shadow'] === undefined
    && carriers([F({ effect: 'X' }), F()], ['$root']).effect.has('$root');
})());

// ---- review 2026-10-02 -------------------------------------------------------------------------
// item 13: an INSIDE stroke in layout is inside the box, so 1px of "free" space
// beside a 1px stroke is no choice to observe
// covers probe: justify-content align-items
// covers parity: strokes-in-layout
ok('an INSIDE stroke that takes room leaves no free space to align in; one drawn over the content does', (() => {
  const kid = [{ name: 'A', type: 'FRAME', x: 1, y: 1, w: 8, h: 8, sizing: 'FIXED/FIXED' }];
  const box = (inLayout) => of(F({ w: 10, h: 10, sizing: 'HUG/HUG', layout: 'HORIZONTAL', align: 'CENTER/CENTER', strokes: ['Colour/Text/inverse'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', strokesInLayout: inLayout, children: kid }));
  return box(true)['justify-content'] === undefined && box(true)['align-items'] === undefined && box(false)['justify-content'] === 'center';
})());
ok('an INSIDE stroke in the layout whose width nothing records leaves an alignment unresolved where there may be space, and asks none where there is none', (() => {
  const box = (o) => of(F({ w: 10, h: 10, sizing: 'HUG/HUG', layout: 'HORIZONTAL', align: 'CENTER/CENTER', strokes: ['Colour/Text/inverse'], strokeAlign: 'INSIDE', strokesInLayout: true, children: [{ name: 'A', type: 'FRAME', x: 1, y: 1, w: 8, h: 10, sizing: 'FIXED/FIXED' }], ...o }));
  return box({})['justify-content'] === 'unresolved: a stroke whose width the snapshot does not record' && box({})['align-items'] === undefined
    && box({ strokeSides: [0, 0, 0, 0] })['justify-content'] === 'center' && box({ strokeWeight: 1 })['justify-content'] === undefined;
})());
// item 2: the slack reached 28 and 33 and absorbed defects that had been bounded waivers
ok('the hug slack is capped, however many text boxes run in series', (() => {
  const T = (i) => ({ name: `T${i}`, type: 'TEXT', w: 20, h: 16, sizing: 'HUG/HUG' });
  const row = F({ w: 400, h: 16, layout: 'HORIZONTAL', children: Array.from({ length: 30 }, (_, i) => T(i)) });
  return (doc(row).assertions.find((a) => a.prop === 'width') || {}).within === SLACK_CAP && SLACK_CAP < 30;
})());
// Review 2026-10-02 round 3, S7: every childless instance counted as a text
// box, so a row of hugging icons took a pixel of slack per glyph.
ok('an instance whose insides were not recorded is a text box only if a text prop gives it words', (() => {
  const I = (i, props) => ({ name: `I${i}`, type: 'INSTANCE', instanceOf: 'Icon', w: 20, h: 20, sizing: 'HUG/HUG', props });
  const row = (props) => F({ w: 400, h: 20, layout: 'HORIZONTAL', children: [I(1, props), I(2, props)] });
  const w = (props) => (doc(row(props)).assertions.find((a) => a.prop === 'width') || {});
  return w({}).within === 0 && w({ 'Label text': 'Go' }).within === 2;
})());
// 13 Oct: a library renamed `Label text` to `Label`; the type is read from the
// component's spec, so the house naming keeps its text slack.
ok('a text prop is known by its type in the library, not by " text" in its name', (() => {
  const I = (i) => ({ name: `B${i}`, type: 'INSTANCE', instanceOf: 'Button / lg', w: 60, h: 20, sizing: 'HUG/HUG', props: { Label: 'Go', Size: 'lg' } });
  const row = F({ w: 400, h: 20, layout: 'HORIZONTAL', children: [I(1), I(2)] });
  const w = (ctx) => (adapt(row, { layers: { $root: '.root' } }, { ...CTX, ...ctx })[0].assertions.find((a) => a.prop === 'width') || {});
  return w({}).within === 0 && w({ library: new Map([['Button', { name: 'Button', props: { Label: 'TEXT', Size: ['lg'] } }]]) }).within === 2;
})());
// report 19788f79: a placed `p` recorded as 'p / After=h2' is the library's `Block/p`, said by the key the snapshot
// records beside the name; resolved by its name, the spec was missed, its Text prop's type unknown, and the words an attribute
ok('an instance\'s spec is found by the key it records, not its name: a text prop is words where the names differ', (() => {
  const lib = new Map([['Block/p', { name: 'Block/p', key: 'K-p', props: { Text: 'TEXT', After: ['None', 'h2'] } }], ['p', { name: 'p', key: 'K-other', props: { Text: 'TEXT' } }]]);
  const attrs = (o) => doc(F({ children: [{ name: 'p', type: 'INSTANCE', instanceOf: 'p / After=h2', w: 10, h: 10, sizing: 'HUG/HUG', props: { Text: 'Most jobs arrive', After: 'h2' }, ...o }] }), 'p', { p: '.p' }, { parity: { props: {} }, library: lib })
    .assertions.filter((x) => x.prop.startsWith('-attr')).map((x) => x.prop).join();
  // keyed, Text is words and After an attribute; with no key recorded the name answers, and is said; a key no spec
  // stores is never matched by name to the other `p`, whose key differs, and that is said too
  const ix = libraryIndex(lib);
  return attrs({ instanceOfKey: 'K-p' }) === '-attr:after' && attrs({}) === '-attr:after' && [...ix.byName].join() === 'p'
    && ix.of({ instanceOf: 'p / After=h2', instanceOfKey: 'K-none' }) === null && [...ix.elsewhere].join() === 'p'
    // and its props, having no type to read, are not asserted at all
    && attrs({ instanceOfKey: 'K-none' }) === '';
})());
ok('an instance\'s missing library spec is a gap; a spec found by name and a prop typed by its name are assisted', (() => {
  const lib = new Map([['p', { name: 'p', props: { Text: 'TEXT' } }], ['q', { name: 'q', key: 'K-q', props: {} }]]);
  const I = (name, o) => ({ name, type: 'INSTANCE', instanceOf: name, w: 10, h: 10, sizing: 'HUG/HUG', props: {}, ...o });
  const run = (...children) => unstated(adapt(F({ children }), { layers: Object.fromEntries(children.map((c) => [c.name, `.${c.name}`])) }, { ...CTX, parity: { props: {} }, library: lib }), lib);
  const u = run(I('p', { props: { Text: 'a' } }), I('q', { instanceOfKey: 'K-z', props: { Text: 'a' } }), I('gone', { props: { 'Label text': 'a' } }));
  const at = (n) => u.gaps.filter((g) => g.kind === 'library' && g.at === n).map((g) => g.why).join();
  const text = adapt(F({ children: [{ name: 'L', type: 'TEXT', w: 4, h: 4, sizing: 'HUG/HUG', textStyle: 'Label/gone' }] }), { layers: { L: '.l' } }, CTX);
  return /another key/.test(at('q')) && /no spec/.test(at('gone')) && at('p') === '' && u.assisted['library-by-name'].join() === 'p'
    && u.assisted['prop-by-name'].join() === 'gone.Label text'
    && unstated(text, null).gaps.some((g) => g.at === 'L' && g.kind === 'font-family' && /Label\/gone/.test(g.why));
})());
ok('a keyed instance\'s variant is the one its recorded name ends in; a component outside a set its one drawing; else none', (() => {
  const lib = new Map([['Block/p', { name: 'Block/p', key: 'K-p', set: {}, variants: [{ name: 'After=None' }, { name: 'After=h2' }] }], ['Graphic/earth', { name: 'Graphic/earth', key: 'K-e', variants: [{ name: 'earth' }] }]]);
  const ix = libraryIndex(lib), v = (n) => (variantOf(n, ix.of(n)) || {}).name || null;
  return v({ instanceOf: 'p / After=h2', instanceOfKey: 'K-p' }) === 'After=h2' && v({ instanceOf: 'earth', instanceOfKey: 'K-e' }) === 'earth'
    && v({ instanceOf: 'p / After=h9', instanceOfKey: 'K-p' }) === null && v({ instanceOf: 'p', instanceOfKey: 'K-p' }) === null
    // by name with no variant named: a set's first variant is no answer, a component outside a set its one drawing
    && v({ instanceOf: 'Block/p' }) === null && v({ instanceOf: 'Graphic/earth' }) === 'earth' && variantOf({ instanceOf: 'x' }, null) === null;
})());
// item 40: silent skips are findings, and every CSS asserted is CSS
// covers probe: border-radius filter mix-blend-mode font-variant-caps text-transform border-bottom-style
// covers parity: blend-standard blend-plus-lighter case-small-caps stroke-dash
ok('a mixed radius, a blur and LINEAR_BURN are unresolved; small caps are font-variant-caps; LINEAR_DODGE is plus-lighter; dashed is on the side drawn', (() => {
  const snap = { ...SNAPSHOT, effects: [...SNAPSHOT.effects, { name: 'Blur/soft', layers: [{ type: 'LAYER_BLUR', radius: 8 }] }] };
  const blur = of(F({ effect: 'Blur/soft' }), { snapshot: snap });
  return /^unresolved: a mixed corner/.test(of(F({ radius: 'mixed' }))['border-radius']) && /^unresolved: a LAYER_BLUR/.test(blur.filter)
    && /^unresolved: LINEAR_BURN/.test(of(F({ blendMode: 'LINEAR_BURN' }))['mix-blend-mode']) && of(F({ blendMode: 'LINEAR_DODGE' }))['mix-blend-mode'] === 'plus-lighter'
    && of(F({ blendMode: 'COLOR_BURN' }))['mix-blend-mode'] === 'color-burn'
    && of({ name: 'L', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', textCase: 'SMALL_CAPS' })['font-variant-caps'] === 'small-caps'
    && of({ name: 'L', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', textCase: 'SMALL_CAPS' })['text-transform'] === undefined
    && of(F({ dashed: true, strokes: ['Colour/Text/inverse'], strokeSides: [0, 0, 1, 0], strokeAlign: 'INSIDE' }))['border-bottom-style'] === 'dashed';
})());

// the props a per-side or per-kind rule writes, each asserted on the expectation the adapter returns for it
// covers probe: padding-bottom padding-left
// covers parity: padding
ok('padding bottom and left are asserted, each from its own side of the pad', (() => {
  const p = of(F({ pad: [1, 2, 3, 4] }));
  return p['padding-bottom'] === '3px' && p['padding-left'] === '4px' && of(F({ pad: [1, 2, 3, 4], bindings: { pad: [null, null, 'Spacing/12', 'Spacing/12'] } }))['padding-left'] === '12px';
})());
// covers probe: min-height max-width
ok('a minimum height and a maximum width are asserted as their own properties, never the width or height', (() => {
  const m = of(F({ minHeight: 40, maxWidth: 320 }));
  return m['min-height'] === '40px' && m['max-width'] === '320px' && m['min-width'] === undefined && m['max-height'] === undefined;
})());
// covers probe: border-bottom-color border-left-color
// covers parity: stroke-per-side
ok('a border colour is asked of the bottom and left sides where they draw a stroke, and of no side that does not', (() => {
  const g = of(S({ strokeSides: [0, 0, 1, 1], strokesInLayout: true }));
  return g['border-bottom-color'] === 'rgba(18, 18, 18, 1)' && g['border-left-color'] === 'rgba(18, 18, 18, 1)' && g['border-top-color'] === undefined;
})());
// covers probe: border-top-style border-right-style border-left-style
// covers parity: stroke-dash
ok('a dash is asserted on the top, right or left side, whichever is the first the stroke draws', (() => {
  const d = (sides) => of(S({ dashed: true, strokeSides: sides, strokesInLayout: true }));
  const style = (o) => Object.keys(o).filter((k) => /^border-.*-style$/.test(k));
  return d([1, 0, 0, 0])['border-top-style'] === 'dashed' && d([0, 1, 0, 0])['border-right-style'] === 'dashed' && d([0, 0, 0, 1])['border-left-style'] === 'dashed'
    && style(d([0, 1, 1, 0])).join() === 'border-right-style';
})());
ok('a recorded stroke width is what the box was walked with: a token that resolves to nothing, or to another width, moves no alignment', (() => {
  const box = (o) => of(F({ w: 42, h: 10, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'CENTER/MIN', strokes: ['Colour/Text/inverse'], strokeAlign: 'INSIDE', strokesInLayout: true, children: [{ name: 'A', type: 'FRAME', x: 1, y: 1, w: 30, h: 8, sizing: 'FIXED/FIXED' }], ...o }))['justify-content'];
  const wide = { children: [{ name: 'A', type: 'FRAME', x: 1, y: 1, w: 40, h: 8, sizing: 'FIXED/FIXED' }] }, four = (n) => ({ bindings: { strokeWeight: [n, n, n, n] } });
  return box({ strokeSides: [1, 1, 1, 1], ...four('Stroke/none such') }) === 'center' && box({ strokeSides: [1, 0, 0, 0], ...wide, ...four('Stroke/2') }) === 'center' && box({ ...wide, ...four('Stroke/2') }) === undefined;
})());
ok('children that fit only if a stroke of no recorded width takes nothing leave the wrap unresolved, and its line gap to where it is known to break', (() => {
  const kid = (name, x) => ({ name, type: 'FRAME', x, y: 0, w: 50, h: 10, sizing: 'FIXED/FIXED' });
  const box = (o) => of(F({ w: 100, h: 40, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', wrap: true, gap: 0, crossGap: 4, strokes: ['Colour/Text/inverse'], strokeAlign: 'INSIDE', strokesInLayout: true, children: [kid('A', 0), kid('B', 50)], ...o }));
  const none = box({}), one = box({ strokeWeight: 1 }), flat0 = box({ strokeSides: [0, 0, 0, 0] });
  return /^unresolved: a stroke/.test(none['flex-wrap']) && none['row-gap'] === undefined && one['flex-wrap'] === 'wrap' && one['row-gap'] === '4px' && flat0['flex-wrap'] === undefined;
})());
ok('a dash whose first side has no recorded width is unresolved, never asserted on the top', (() => {
  const d = (o) => of(S({ dashed: true, strokesInLayout: true, ...o }))['border-top-style'];
  return d({}) === 'unresolved: a stroke whose width the snapshot does not record' && d({ strokeWeight: 1 }) === 'dashed' && d({ strokeSides: [1, null, 0, 0] }) === 'dashed'
    && d({ bindings: { strokeWeight: ['Stroke/2', 'Stroke/2', 'Stroke/2', 'Stroke/2'] } }) === 'dashed';
})());
ok('a gradient stroke with no recorded width says so, and one whose width is a token is painted at the token\'s', (() => {
  const paint = { type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: '#000000' }, { position: 1, color: '#ffffff' }] };
  const g = (o) => of(F({ strokes: [paint], strokeAlign: 'INSIDE', strokesInLayout: true, ...o }));
  const bound = g({ bindings: { strokeWeight: ['Stroke/2', 'Stroke/2', 'Stroke/2', 'Stroke/2'] } });
  return g({})['border-image-source'] === 'unresolved: a stroke whose width the snapshot does not record' && bound['border-top-width'] === '2px' && !/off the layout/.test(bound['border-image-source'])
    && JSON.stringify(g({ strokeSides: [2, 2, 2, 2], bindings: { strokeWeight: ['No/such', 'No/such', 'No/such', 'No/such'] } })['border-image-source']) === JSON.stringify(bound['border-image-source']);
})());
ok('a gradient stroke no width would make paintable says that, not that its width is missing', (() => {
  const paint = { type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: '#000000' }, { position: 1, color: '#ffffff' }] };
  const g = (o) => Object.entries(of(F({ strokes: [paint], strokeAlign: 'INSIDE', strokesInLayout: true, ...o }))).filter(([k]) => /border-image|box-shadow/.test(k)).map(([, v]) => String(v)).join();
  return !/whose width/.test(g({ strokeAlign: 'OUTSIDE' })) && /unresolved/.test(g({ strokeAlign: 'OUTSIDE' })) && !/whose width/.test(g({ strokeSides: [1, null, 0, 0] })) && /whose width/.test(g({}));
})());
ok('a dashed line is dashed on the one side its border is on', (() => {
  const d = (o) => of({ name: 'L', type: 'VECTOR', sizing: 'FIXED/FIXED', strokes: ['Colour/Text/inverse'], strokeAlign: 'CENTER', strokeSides: [1, 1, 1, 1], dashed: true, ...o });
  const v = d({ w: 0, h: 40 }), h = d({ w: 40, h: 0 });
  return v['border-left-style'] === 'dashed' && v['border-top-style'] === undefined && v['border-left-width'] === '1px' && h['border-top-style'] === 'dashed' && h['border-left-style'] === undefined;
})());
ok('a side whose width is a token is drawn at the token\'s, though it was walked at nothing in another mode', (() => {
  const g = of(S({ strokeSides: [0, 0, 0, 0], strokesInLayout: true, bindings: { strokeWeight: ['Stroke/2', 'Stroke/2', 'Stroke/2', 'Stroke/2'] } }));
  return g['border-top-width'] === '2px' && g['border-left-width'] === '2px';
})());
ok('a token two collections hold is read in the one the layer binds it from, and is unresolved, both named, where none is recorded', (() => {
  const both = { ...SNAPSHOT, collections: { ...SNAPSHOT.collections, other: { modes: ['Value'], values: { Value: { 'Colour/Text/inverse': '#0000ff', 'Spacing/12': 12 } } } } };
  const bg = (collections, ctx = { snapshot: both }) => of(F({ fills: ['Colour/Text/inverse'], pad: [12, 12, 12, 12], bindings: { pad: ['Spacing/12', 'Spacing/12', 'Spacing/12', 'Spacing/12'] }, ...(collections && { collections }) }), ctx);
  return bg({ 'Colour/Text/inverse': 'other' })['background-color'] === 'rgba(0, 0, 255, 1)' && bg({ 'Colour/Text/inverse': 'c' })['background-color'] === 'rgba(18, 18, 18, 1)'
    && /^unresolved: Colour\/Text\/inverse, which c and other each hold/.test(bg()['background-color']) && bg()['padding-top'] === '12px';
})());
// covers parity: bound-text-fields
ok('a style\'s binding is read in the collection it names itself, whatever the layer records for that name: a text style\'s size, an effect style\'s colour', (() => {
  const snap = { ...SNAPSHOT, collections: { ...SNAPSHOT.collections, other: { modes: ['Value'], values: { Value: { 'Body/md/size': 20, 'Colour/Text/inverse': '#0000ff' } } } },
    textStyles: [{ name: 'Own', family: 'Inter', weight: 'Regular', size: 16, lineHeight: 1.5, letterSpacing: 0, bound: { fontSize: { name: 'Body/md/size', collection: 'type' } } }],
    effects: [{ name: 'Own', layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 8, spread: 0, color: 'rgb(1 1 1 / 1)', bound: { color: { name: 'Colour/Text/inverse', collection: 'other' } } }] }] };
  const text = (collections) => of({ name: 'B', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', textStyle: 'Own', ...(collections && { collections }) }, { snapshot: snap, typeTier: 'mobile' });
  const shadow = (collections) => of(F({ effect: 'Own', ...(collections && { collections }) }), { snapshot: snap })['box-shadow'];
  return [undefined, { 'Body/md/size': 'other' }].every((c) => text(c)['font-size'] === '14px' && text(c)['line-height'] === '21px')
    && [undefined, { 'Colour/Text/inverse': 'c' }].every((c) => /0, 0, 255/.test(shadow(c)));
})());
// covers probe: backdrop-filter
ok('a background blur is unresolved on backdrop-filter, said, never a box-shadow', (() => {
  const snap = { ...SNAPSHOT, effects: [...SNAPSHOT.effects, { name: 'Blur/back', layers: [{ type: 'BACKGROUND_BLUR', radius: 8 }] }] };
  const e = of(F({ effect: 'Blur/back' }), { snapshot: snap });
  return /^unresolved: a BACKGROUND_BLUR/.test(e['backdrop-filter']) && e['box-shadow'] === undefined && e.filter === undefined;
})());
// covers probe: text-decoration-line
// covers parity: decoration-underline decoration-strikethrough
ok('an underline and a strikethrough are text-decoration-line, underline and line-through', (() => {
  const t = (d) => of({ name: 'L', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG', textDecoration: d })['text-decoration-line'];
  return t('UNDERLINE') === 'underline' && t('STRIKETHROUGH') === 'line-through' && of({ name: 'L', type: 'TEXT', w: 1, h: 1, sizing: 'HUG/HUG' })['text-decoration-line'] === undefined;
})());

// ---- focus ring (A21) ----------------------------------------------------------------------------
// Project C took the ring as INSIDE and against the variant root
// covers parity: state-focus css-outline-focus
ok('a focus ring is the ring the browser draws: width, offset from the box it rings, colour', (() => {
  const ring = (strokeAlign, w) => ({ name: 'Focus ring', type: 'RECTANGLE', w, h: 52, x: -4, y: -4, strokes: ['Colour/Text/inverse'], strokeSides: [2, 2, 2, 2], strokeAlign });
  const P = { parity: { variants: { focusRing: 'focus ring' } } };
  const at = (r) => of(F({ w: 66, h: 44, sizing: 'FIXED/FIXED', children: [r] }), P, 'Focus ring', { 'Focus ring': '.root' });
  return at(ring('INSIDE', 74))['-ring-offset'] === '2px' && at(ring('OUTSIDE', 74))['-ring-offset'] === '4px' && at(ring('CENTER', 74))['-ring-offset'] === '3px'
    && at(ring('INSIDE', 74))['-ring-color'] === 'rgba(18, 18, 18, 1)' && at(ring('INSIDE', 66))['-ring-offset'] === '-2px';
})());
// 2026-10-25: one project wrote the ring layer's radius on the box, and every
// offset ring drew 4px rounder than Figma; nothing measured a ring's corners.
// covers parity: state-focus
ok('a focus ring asserts its outer corners as the ring layer draws them, a pill capped at half its side', (() => {
  const ring = (radius) => ({ name: 'Focus ring', type: 'RECTANGLE', w: 74, h: 52, x: -4, y: -4, radius, strokes: ['Colour/Text/inverse'], strokeSides: [2, 2, 2, 2], strokeAlign: 'INSIDE' });
  const P = { parity: { variants: { focusRing: 'focus ring' } } };
  const at = (r) => of(F({ w: 66, h: 44, sizing: 'FIXED/FIXED', children: [r] }), P, 'Focus ring', { 'Focus ring': '.root' });
  const noisy = of(F({ w: 66.00002, h: 44, sizing: 'FIXED/FIXED', children: [{ ...ring(9999), w: 74.00003, h: 52.00001 }] }), P, 'Focus ring', { 'Focus ring': '.root' });
  return at(ring(16))['-ring-radius'] === '16px' && at(ring(9999))['-ring-radius'] === '26px' && at(ring(undefined))['-ring-radius'] === undefined
    && noisy['-ring-radius'] === '26px' && noisy['-ring-offset'] === '2px';
})());
// Review 2026-10-02 item 24: the adapter matched /focus ring/ while the gate
// that maps the layer honoured the project's own name for it.
ok('a focus ring is the layer the project names as one (parity.variants.focusRing), and no other', (() => {
  const ring = { name: 'Ring', type: 'RECTANGLE', w: 74, h: 52, x: -4, y: -4, strokes: ['Colour/Text/inverse'], strokeSides: [2, 2, 2, 2], strokeAlign: 'INSIDE' };
  const at = (ctx) => of(F({ w: 66, h: 44, sizing: 'FIXED/FIXED', children: [ring] }), ctx, 'Ring', { Ring: '.root' });
  return at({ parity: { variants: { focusRing: 'ring' } } })['-ring-offset'] === '2px' && at({ parity: { variants: { focusRing: 'focus ring' } } })['-ring-offset'] === undefined;
})());

// code-standard 66: a placed part ringing itself inside a ringed holder passed every assertion
// covers parity: state-focus
ok('a focus variant draws at most as many outlines in the ring\'s colour as Figma draws rings, counted on the root; no other variant counts', (() => {
  const ring = { name: 'Focus ring', type: 'RECTANGLE', w: 74, h: 52, x: -4, y: -4, strokes: ['Colour/Text/inverse'], strokeSides: [2, 2, 2, 2], strokeAlign: 'INSIDE' };
  const tree = F({ w: 66, h: 44, sizing: 'FIXED/FIXED', children: [ring] });
  const P = { parity: { variants: { focusRing: 'focus ring' } } };
  const rings = (state) => (doc(tree, '$root', { 'Focus ring': '.root' }, { ...P, state }).assertions.find((a) => a.prop === '-rings') || {});
  const r = rings('focus-visible');
  return r.kind === 'rings' && r.expected.count === 1 && r.expected.colours[0] === 'rgba(18, 18, 18, 1)' && rings('hover').prop === undefined
    && !doc(F({ w: 66, h: 44, sizing: 'FIXED/FIXED' }), '$root', {}, { state: 'focus' }).assertions.some((a) => a.prop === '-rings');
})());

// ---- presence (A18) ----------------------------------------------------------------------------
// Project D's adapter mapped an absent layer to no selector, so it could never be seen drawn
// covers parity: hidden-layer
ok('a layer this variant lacks is absent, and still measured unless another layer is drawn as its element or it sits in an instance whose insides were not recorded', (() => {
  const d = docs(F({ children: [{ name: 'Chevron', type: 'INSTANCE', w: 1, h: 1, sizing: 'FIXED/FIXED' }] }), { Check: '.check', Ring: '.root', 'Chevron > Icon': '.chevron path' });
  const check = d.find((x) => x.layer === 'Check'), ring = d.find((x) => x.layer === 'Ring');
  return check.status === 'absent' && check.selector === '.check' && plan(d).layers.Check.props.includes('-rendered') && ring.selector === null
    && d.find((x) => x.layer === 'Chevron > Icon').selector === null
    && diff([check], { Check: { '-rendered': 'yes' } })[0].kind === 'present' && diff([check], { Check: { '-rendered': 'no', width: '24px' } })[0].kind === 'absent';
})());
// Report 2d844883: a screen swapped a summary row's icon through its INSTANCE_SWAP prop, Figma renamed the layer to the
// glyph ("banknote"), and the component's own path `… > Content > Icon` read as absent while the code drew it (16 rows)
ok('a layer an INSTANCE_SWAP renamed to the swapped-in component is found at the component\'s own path, by the prop\'s link; no link, no match', (() => {
  const row = (glyph, size) => ({ name: 'List item - Summary', type: 'INSTANCE', w: 422, h: 40, sizing: 'FILL/HUG', instanceOf: 'List item - Summary',
    props: { Icon: glyph, Label: 'Fee' }, children: [{ name: 'Content', type: 'FRAME', w: 398, h: 40, x: 12, y: 0, layout: 'HORIZONTAL', gap: 12, sizing: 'FILL/HUG', children: [
      { name: glyph, type: 'INSTANCE', w: size, h: size, x: 0, y: 12, sizing: 'FIXED/FIXED', instanceOf: `${glyph} / Size=${size}`, props: { Size: `${size}` },
        children: [{ name: 'Icon', type: 'VECTOR', w: 14.67, h: 9.33, x: 0.67, y: 3.33, sizing: 'FIXED/FIXED' }] },
      { name: 'Label', type: 'TEXT', w: 370, h: 16, x: 28, y: 12, sizing: 'FILL/HUG', text: 'Fee' }] }] });
  const tree = F({ name: 'Content', layout: 'VERTICAL', children: [row('banknote', 16), row('calendar', 20)] });
  const layers = { 'List item - Summary > Content > Icon': '.a', 'List item - Summary > Content > Icon > Icon': '.a path', 'List item - Summary#2 > Content > Icon': '.b', 'List item - Summary > Content > Label > Icon': '.x' };
  const propLinks = new Map([['List item - Summary', { Icon: { kind: 'mainComponent', layers: [['Content', 'Icon']] }, Label: { kind: 'characters', layers: [['Content', 'Label']] } }]]);
  const at = (ctx) => Object.fromEntries(docs(tree, layers, ctx).map((d) => [d.layer, d]));
  const got = at({ propLinks }), none = at({});
  const w = (d) => (d.assertions.find((a) => a.prop === 'width') || {}).expected;
  return got['List item - Summary > Content > Icon'].status === 'measure' && w(got['List item - Summary > Content > Icon']) === '16px'
    && got['List item - Summary > Content > Icon > Icon'].status === 'measure' && w(got['List item - Summary#2 > Content > Icon']) === '20px'
    && got['List item - Summary > Content > Label > Icon'].status === 'absent'
    && none['List item - Summary > Content > Icon'].status === 'absent';
})());
ok('a null selector is structural; a path that skips a level resolves to nothing', (() => {
  const tree = F({ children: [{ name: 'Between', type: 'FRAME', w: 1, h: 1, sizing: 'HUG/HUG', children: [{ name: 'Leaf', type: 'FRAME', w: 1, h: 1, sizing: 'HUG/HUG' }] }] });
  const d = docs(tree, { Leaf: '.l', Between: null });
  return d.find((x) => x.layer === 'Leaf').status === 'absent' && d.find((x) => x.layer === 'Between').status === 'structural';
})());

// ---- what a project opts into: position, instance props, children, copy ----------------------------
const P = { parity: { position: true, props: { rename: { Role: 'variant' }, skip: ['State', 'Disabled', 'Breakpoint'], swap: 'icon' } } };
// covers parity: position-xy layout-none
ok('position is judged against the nearest measured ancestor, on the axis its layout leaves free', (() => {
  const leaf = { name: 'Leaf', type: 'FRAME', x: 5, y: 6, w: 10, h: 10, sizing: 'FIXED/FIXED' };
  const tree = F({ w: 500, h: 500, layout: 'VERTICAL', children: [{ name: 'Between', type: 'FRAME', x: 100, y: 200, w: 50, h: 50, layout: 'NONE', children: [leaf] }] });
  const d = docs(tree, { 'Between > Leaf': '.l' }, P);
  const rows = diff(d, { $root: { self: 0, left: 0, top: 0 }, 'Between > Leaf': { self: 1, left: 105, top: 300 } }, { tolerances: { position: 4 } }).filter((r) => r.layer === 'Between > Leaf' && r.prop.startsWith('-'));
  return rows.map((r) => `${r.prop}:${r.kind}`).join() === '-x:match' && docs(tree, { 'Between > Leaf': '.l' }).find((x) => x.layer !== '$root').assertions.every((a) => a.prop !== '-x');
})());
// covers probe: width height rotate
// covers parity: rotation
ok('a rotated layer answers with the box the eye sees, and its turn with the fill\'s', (() => {
  const g = of(F({ w: 500, h: 500, children: [{ name: 'Art', type: 'RECTANGLE', x: 10, y: 20, w: 100, h: 40, sizing: 'FIXED/FIXED', rotation: 180, fillRotation: 180, visual: { x: 60, y: 70, w: 40, h: 100 } }] }), P, 'Art', { Art: '.a' });
  return g.width === '40px' && g.height === '100px' && g['-x'] === 60 && g.rotate === 360 && KINDS.rotation.compare(360, 'none');
})());
ok('a # layer\'s data: the box that hugs it and the layer it pushes along the run are reported as data when they differ, and judged as design when they agree', (() => {
  const list = { name: '#Job list', type: 'FRAME', x: 0, y: 0, w: 400, h: 300, sizing: 'FILL/HUG', layout: 'VERTICAL', children: [{ name: 'Row', type: 'FRAME', x: 0, y: 0, w: 400, h: 20, sizing: 'FILL/HUG', layout: 'VERTICAL', children: [{ name: 'Words', type: 'FRAME', x: 0, y: 0, w: 400, h: 20, sizing: 'FILL/FIXED' }] }] };
  const button = { name: 'Button', type: 'FRAME', x: 150, y: 324, w: 100, h: 40, sizing: 'FIXED/FIXED' };
  // Column is not mapped and the page lays it out by hand, so the button's place in Column's run is read against the page
  const tree = F({ w: 400, h: 600, layout: 'NONE', children: [{ name: 'Column', type: 'FRAME', x: 0, y: 0, w: 400, h: 364, sizing: 'FIXED/HUG', layout: 'VERTICAL', children: [list, button] }] });
  const d = docs(tree, { 'Column > #Job list': '.l', 'Column > #Job list > Row': '.r', 'Column > Button': '.b' }, P);
  const a = (layer, prop) => d.find((x) => x.layer === layer).assertions.find((x) => x.prop === prop);
  // a box inside the # layer that hugs is the data's own; one inside that holds nothing is not
  const marked = !!a('Column > #Job list > Row', 'height').data && !a('Column > #Job list > Row', 'width').data
    && !!a('Column > #Job list', 'height').data && !a('Column > #Job list', 'width').data
    && !!a('Column > Button', '-y').data && !a('Column > Button', '-x').data && !a('Column > Button', 'height').data;
  const rows = diff(d, { $root: { self: 0, left: 0, top: 0 }, 'Column > #Job list': { self: 2, left: 0, top: 0, height: '436px', width: '400px' }, 'Column > Button': { self: 3, left: 150, top: 460, height: '40px', width: '100px' } }, { tolerances: { position: 4 } });
  const row = (layer, prop) => rows.find((r) => r.layer === layer && r.prop === prop);
  return marked && row('Column > #Job list', 'height').kind === 'waived' && row('Column > #Job list', 'height').data === true
    && row('Column > Button', '-y').kind === 'waived' && row('Column > Button', '-x').kind === 'match' && row('Column > Button', 'height').kind === 'match';
})());
ok('a layer in a run that is not packed from the start moves with any data in it, and a null-mapped layer between does not stop the walk', (() => {
  const title = { name: '#Title', type: 'TEXT', x: 0, y: 0, w: 120, h: 20, sizing: 'HUG/HUG' };
  const toggle = { name: 'Toggle', type: 'FRAME', x: 300, y: 0, w: 40, h: 20, sizing: 'FIXED/FIXED' };
  const header = { name: 'Header', type: 'FRAME', x: 0, y: 0, w: 340, h: 20, sizing: 'FIXED/HUG', layout: 'HORIZONTAL', align: 'SPACE_BETWEEN/CENTER', children: [title, toggle] };
  const tree = F({ w: 400, h: 400, layout: 'NONE', children: [{ name: 'Column', type: 'FRAME', x: 0, y: 0, w: 340, h: 20, sizing: 'FIXED/HUG', layout: 'NONE', children: [header] }] });
  const d = docs(tree, { Column: null, 'Column > Header > Toggle': '.t' }, P);
  const a = (prop) => d.find((x) => x.layer === 'Column > Header > Toggle').assertions.find((x) => x.prop === prop);
  return !!a('-x').data && !a('-y').data;
})());
ok('inside a # layer a hugging sibling pushes the next one; a layer\'s own data moves it in a centred run; a fixed layer that holds data pushes nothing', (() => {
  const minus = (tree, map, layer, prop) => d0(tree, map).find((x) => x.layer === layer).assertions.find((x) => x.prop === prop);
  const d0 = (tree, map) => docs(tree, map, P);
  const words = { name: 'Words', type: 'FRAME', x: 0, y: 0, w: 300, h: 20, sizing: 'FILL/FIXED' };
  const sections = { name: '#Sections', type: 'FRAME', x: 0, y: 0, w: 300, h: 60, sizing: 'FIXED/HUG', layout: 'VERTICAL', children: [{ name: 'A', type: 'FRAME', x: 0, y: 0, w: 300, h: 20, sizing: 'FILL/HUG', layout: 'VERTICAL', children: [words] }, { name: 'B', type: 'FRAME', x: 0, y: 20, w: 300, h: 40, sizing: 'FIXED/FIXED' }] };
  const inside = !!minus(F({ w: 400, h: 400, layout: 'NONE', children: [sections] }), { '#Sections > B': '.b' }, '#Sections > B', '-y').data;
  const header = (title, align) => F({ w: 400, h: 400, layout: 'NONE', children: [{ name: 'Header', type: 'FRAME', x: 0, y: 0, w: 340, h: 20, sizing: 'FIXED/HUG', layout: 'HORIZONTAL', align, children: [title, { name: 'Toggle', type: 'FRAME', x: 300, y: 0, w: 40, h: 20, sizing: 'FIXED/FIXED' }] }] });
  const own = !!minus(header({ name: '#Title', type: 'TEXT', x: 100, y: 0, w: 120, h: 20, sizing: 'HUG/HUG' }, 'CENTER/CENTER'), { 'Header > #Title': '.t' }, 'Header > #Title', '-x').data;
  const fixed = !minus(header({ name: '#Title', type: 'TEXT', x: 0, y: 0, w: 120, h: 20, sizing: 'FIXED/FIXED' }, 'SPACE_BETWEEN/CENTER'), { 'Header > Toggle': '.t' }, 'Header > Toggle', '-x').data;
  return inside && own && fixed;
})());
// covers parity: flip
ok('a mirrored layer asserts its mirror, not a turn: a horizontal one is -flip x and no rotate', (() => {
  const g = of(F({ w: 500, h: 500, children: [{ name: 'Art', type: 'INSTANCE', x: 0, y: 0, w: 72, h: 72, sizing: 'FIXED/FIXED', flip: 'x' }] }), P, 'Art', { Art: '.a' });
  return g['-flip'] === 'x' && g.rotate === undefined;
})());
// covers parity: variant instance-swap
ok('an instance prop is an attribute, off ones included; text, State, Disabled and Breakpoint are not', (() => {
  const inst = { name: 'Nav', type: 'INSTANCE', instanceOf: 'Button / lg', w: 10, h: 10, sizing: 'HUG/HUG', props: { 'Label text': 'Go', State: 'Rest', Disabled: 'False', Breakpoint: 'md', Role: 'Primary', Scroll: 'True', Menu: false, Big: true, 'Icon swap': 'House' } };
  const a = doc(F({ children: [inst] }), 'Nav', { Nav: '.n' }, P).assertions.filter((x) => /^-attr|^-swap/.test(x.prop));
  const read = (prop, record) => KINDS[a.find((x) => x.prop === prop).kind].read({ record, assertion: a.find((x) => x.prop === prop) });
  return a.map((x) => x.prop).join() === '-attr:variant,-attr:scroll,-attr:menu,-swap:icon-swap'
    && a.find((x) => x.prop === '-attr:menu').expected.mode === 'off-only' && read('-attr:scroll', { attrs: { scroll: '' } }) === 'set'
    && read('-swap:icon-swap', { children: [{ tag: 'icon', icon: 'house' }] }) === 'house' && typeof read('-swap:icon-swap', { children: [] }) === 'symbol';
})());
ok('a skip scoped as Component.Prop silences that component\'s prop alone', (() => {
  const Q = { parity: { props: { skip: ['_p.Position'] } } };
  const attrs = (instanceOf) => doc(F({ children: [{ name: 'N', type: 'INSTANCE', instanceOf, w: 10, h: 10, sizing: 'HUG/HUG', props: { Position: 'First' } }] }), 'N', { N: '.n' }, Q).assertions.filter((x) => x.prop.startsWith('-attr')).map((x) => x.prop).join();
  return attrs('_Text components/_p / Space above=0') === '' && attrs('Tooltip / Top') === '-attr:position';
})());
ok('a set named with " / " is matched by its whole name, its variant part cut', (() => {
  const Q = { parity: { props: { skip: ['Table - Cell / Fill.Position'] } } };
  const attrs = (instanceOf) => doc(F({ children: [{ name: 'N', type: 'INSTANCE', instanceOf, w: 10, h: 10, sizing: 'HUG/HUG', props: { Position: 'First' } }] }), 'N', { N: '.n' }, Q).assertions.filter((x) => x.prop.startsWith('-attr')).map((x) => x.prop).join();
  const Icon = (instanceOf) => doc(F({ children: [{ name: 'N', type: 'INSTANCE', instanceOf, w: 10, h: 10, sizing: 'HUG/HUG', props: { Position: 'First' } }] }), 'N', { N: '.n' }, { parity: { props: { skip: ['Icon.Position', 'Tooltip.Position'] } } }).assertions.filter((x) => x.prop.startsWith('-attr')).length;
  return attrs('Table - Cell / Fill / Size=sm, State=Rest') === '' && attrs('Table - Cell / Edge / Size=sm') === '-attr:position'
    // a variant value holding a slash, and a slash-named component with no set, still match as before
    && Icon('Icon / Name=arrow/left') === 0 && Icon('Tooltip / Top') === 0
    // a generic last segment reaches no other component
    && doc(F({ children: [{ name: 'N', type: 'INSTANCE', instanceOf: 'Table - Cell / Fill / Size=sm', w: 10, h: 10, sizing: 'HUG/HUG', props: { Position: 'First' } }] }), 'N', { N: '.n' }, { parity: { props: { skip: ['Fill.Position'] } } }).assertions.some((x) => x.prop === '-attr:position');
})());
// the attribute is to-code's (tools/shared/prop-attr.mjs): where to-code writes the sheets, by their naming; else the words
ok('an instance prop\'s attribute is the one to-code styles by where it writes the sheets, and the prop\'s words where markup is hand-written', (() => {
  const inst = { name: 'Nav', type: 'INSTANCE', instanceOf: 'Button / lg', w: 10, h: 10, sizing: 'HUG/HUG', props: { Size: 'Large', Tone: 'Info', showIcon: 'True', Role: 'Primary' } };
  const props = (attrNaming) => doc(F({ children: [inst] }), 'Nav', { Nav: '.n' }, { ...P, attrNaming }).assertions.filter((x) => x.prop.startsWith('-attr')).map((x) => x.prop).join();
  return props(undefined) === '-attr:size,-attr:tone,-attr:show-icon,-attr:variant'
    && props({ kind: 'class', prefix: 'ds-' }) === '-attr:data-size,-attr:data-tone,-attr:data-show-icon,-attr:variant'
    && props({ kind: 'element', prefix: 'ds-' }) === '-attr:data-size,-attr:tone,-attr:show-icon,-attr:variant'
    && namer('nav', { kind: 'class', prefix: 'ds-' }).attr('showIcon') === 'data-show-icon' && namer('nav', { kind: 'element', prefix: 'ds-' }).attr('size') === 'data-size';
})());
// 14 Oct 2026: once a prop's type came from the library, an empty state's
// `Graphic` swap was judged too, and the page's ds-graphic read as none
// covers parity: instance-swap
ok('a swap may place any of several elements: an icon or a graphic', (() => {
  const inst = { name: 'Empty', type: 'INSTANCE', instanceOf: 'Empty', w: 10, h: 10, sizing: 'HUG/HUG', props: { 'Icon swap': 'Folder' } };
  const Q = { parity: { props: { swap: ['icon', 'graphic'] } } };
  const a = doc(F({ children: [inst] }), 'Empty', { Empty: '.e' }, Q).assertions.find((x) => x.prop === '-swap:icon-swap');
  return KINDS.swap.read({ record: { children: [{ tag: 'graphic', icon: 'folder' }] }, assertion: a }) === 'folder';
})());
// Review 2026-10-02 round 3, S7: a page that dropped a glyph the design draws
// was skipped as if the boolean that shows it were off.
// covers parity: instance-swap
ok('a swap the design draws and the page leaves out is a difference; one the design hides is not judged', (() => {
  const inst = (kids) => ({ name: 'Nav', type: 'INSTANCE', instanceOf: 'Button / lg', w: 10, h: 10, sizing: 'HUG/HUG', props: { 'Icon swap': 'House' }, children: kids });
  const swapOf = (tree) => doc(F({ children: [tree] }), 'Nav', { Nav: '.n' }, P).assertions.find((x) => x.prop === '-swap:icon-swap');
  const shown = swapOf(inst([{ name: 'Icon', type: 'INSTANCE', instanceOf: 'house / Size=20', w: 1, h: 1 }])), hidden = swapOf(inst([]));
  const read = (a) => KINDS.swap.read({ record: { children: [] }, assertion: a });
  return read(shown) === 'none' && !KINDS.swap.compare('house', read(shown)) && typeof read(hidden) === 'symbol';
})());
// covers parity: nested-instance children-order
ok('the library instances a layer holds, outermost and in order, are its children', (() => {
  const tree = F({ children: [{ name: 'Row', type: 'FRAME', w: 1, h: 1, sizing: 'HUG/HUG', children: [
    { name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', w: 1, h: 1, props: { 'Label text': 'New' } },
    { name: 'Button', type: 'INSTANCE', instanceOf: 'Button / sm', w: 1, h: 1, props: { 'Label text': 'Label' }, children: [{ name: 'Icon', type: 'INSTANCE', instanceOf: 'Icon', w: 1, h: 1 }] }] }] });
  const label = { parity: { props: { label: { prop: 'Label text', placeholder: 'Label' } } } };
  const want = doc(tree, 'Row', { Row: '.r' }, { children: true, ...label }).assertions.find((a) => a.prop === '-children').expected;
  // item 24 of the 2026-10-02 review: the label prop's name was the engine's; now the project's, and none asserts no labels
  const unnamed = doc(tree, 'Row', { Row: '.r' }, { children: true }).assertions.find((a) => a.prop === '-children').expected;
  return JSON.stringify(want) === '[{"tag":"tag","label":"New"},{"tag":"button","label":""}]' && JSON.stringify(unnamed) === '[{"tag":"tag","label":""},{"tag":"button","label":""}]';
})());
ok('a runtime layer keeps its box and loses its state-dependent paint', (() => {
  const g = of(F({ name: 'Bar', type: 'INSTANCE', fills: ['Colour/Text/inverse'], strokes: ['Colour/Text/inverse'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', effect: 'Button/primary' }), { runtime: ['$root'] });
  return Object.keys(g).sort().join() === 'height,width';
})());

// snapshot 0.85.0 and 0.86.0: a vector's outline and paths are declared, so gate 10 holds a new snapshot's vectors
ok('a vector\'s outline, paths and each path\'s fill rule and data are declared, carried for the component contract', ['outline', 'paths', 'windingRule', 'data'].every((k) => SPEC_KEYS[k] && SPEC_KEYS[k].why && SPEC_KEYS[k].why.because === 'carried'));

{ // a builder's hint names a token the build writes per collection by the collection the layer records (snapshot 0.96.0)
  const hintOf = (node, ctx) => (doc(node, '$root', {}, { ...ctx, snapshot: snap }).assertions.find((a) => /gap/.test(a.prop)) || {}).hint;
  const node = (collections) => F({ layout: 'HORIZONTAL', gap: 12, bindings: { gap: 'Spacing/12' }, children: two, ...(collections && { collections }) });
  // (the prefixed names and the slugs from a real build of a snapshot: writeDtcg, then names.mjs prefixedIn and slugsOf)
  const { mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const { writeDtcg } = await import('../tokens/from-snapshot.mjs'), { prefixedIn, slugsOf } = await import('../tokens/names.mjs');
  // (they agree in the mode asked, so the value is read with no collection recorded, and differ in the other, so each is written)
  const snap = { _meta: { file: 'x', fileId: 'x' }, collections: {
    Primitives: { modes: ['Dark', 'Light'], values: { Dark: { 'Spacing/12': 12 }, Light: { 'Spacing/12': 12 } }, alias: {} },
    Brand: { modes: ['Dark', 'Light'], values: { Dark: { 'Spacing/12': 12 }, Light: { 'Spacing/12': 14 } }, alias: {} },
    '🌮 Brand': { remote: true, modes: ['Dark', 'Light'], values: { Dark: { 'Spacing/12': 12 }, Light: { 'Spacing/12': 16 } }, alias: {} },
  }, textStyles: [], paintStyles: [], effects: [] };
  const dir = mkdtempSync(join(tmpdir(), 'adapt-dtcg-'));
  writeDtcg(snap, dir);
  const prefixed = prefixedIn(dir), slugs = slugsOf(snap);
  rmSync(dir, { recursive: true, force: true });
  ok('a gap bound to a name written per collection is hinted with the collection the layer records; none recorded is said, never the bare name',
    hintOf(node({ 'Spacing/12': 'Brand' }), { prefixed, slugs }) === 'gap: var(--brand-spacing-12)' && /Spacing\/12 \(written per collection, and the stored spec says no collection recorded: take the snapshot again\)/.test(hintOf(node(null), { prefixed, slugs }))
    && hintOf(node(null), {}) === 'gap: var(--spacing-12)');
  ok('…a collection the build numbered by its number', slugs['🌮 Brand'] === 'brand-2' && hintOf(node({ 'Spacing/12': '🌮 Brand' }), { prefixed, slugs }) === 'gap: var(--brand-2-spacing-12)'); }
// ---- the capabilities, a row each: the smallest layer that states one, and what a browser shows for it -------------
{
  const caps = new Map(JSON.parse(readFileSync(new URL('../component-contract/capabilities.json', import.meta.url), 'utf8')).map((c) => [c.id, c]));
  const typed = SNAPSHOT.collections.type;
  const snapshot = { ...SNAPSHOT, collections: { ...SNAPSHOT.collections, type: { ...typed, values: { ...typed.values, Desktop: { ...typed.values.Desktop, 'Body/face': 'Georgia' } } } },
    textStyles: [...SNAPSHOT.textStyles, { name: 'Bound', family: 'Arial', weight: 'Regular', size: 16, lineHeight: 1, letterSpacing: 0, bound: { fontFamily: { name: 'Body/face' } } }] };
  const box = (o) => F({ w: 200, h: 200, sizing: 'FIXED/FIXED', ...o });
  const text = (o) => ({ name: 'T', type: 'TEXT', w: 80, h: 40, sizing: 'FIXED/FIXED', textStyle: 'Label/md-medium', ...o });
  const leaf = (o) => ({ name: 'L', type: 'FRAME', x: 5, y: 6, w: 10, h: 10, sizing: 'FIXED/FIXED', ...o });
  // [the capability, a layer stating it, what it comes out as, the address where that is said, the layer asked, the context, more of
  // the map]; an expectation of null is the capability's own CSS declaration in capabilities.json
  const rows = [
    ['align-justified', text({ textAlign: 'JUSTIFIED' }), null, 'https://www.w3.org/TR/css-text-3/#valdef-text-align-justify'],
    ['case-upper', text({ textCase: 'UPPER' }), null, 'https://www.w3.org/TR/css-text-3/#valdef-text-transform-uppercase'],
    ['case-lower', text({ textCase: 'LOWER' }), null, 'https://www.w3.org/TR/css-text-3/#valdef-text-transform-lowercase'],
    // (the two differ on a word with a capital after its first letter: Figma lowers it, https://developers.figma.com/docs/plugins/api/TextCase/,
    // and capitalize leaves it; this row's text has none)
    ['case-title', text({ textCase: 'TITLE' }), null, 'https://www.w3.org/TR/css-text-3/#valdef-text-transform-capitalize'],
    ['align-vertical', text({ textAlignVertical: 'TOP' }), { 'align-items': 'flex-start' }, 'https://www.w3.org/TR/css-flexbox-1/#valdef-align-items-flex-start'],
    ['align-vertical', text({ textAlignVertical: 'CENTER' }), { 'align-items': 'center' }, 'https://www.w3.org/TR/css-flexbox-1/#valdef-align-items-center'],
    ['align-vertical', text({ textAlignVertical: 'BOTTOM' }), { 'align-items': 'flex-end' }, 'https://www.w3.org/TR/css-flexbox-1/#valdef-align-items-flex-end'],
    ['text-autoresize-width-height', text({ sizing: 'HUG/HUG' }), { width: '80px', height: '40px', hugs: 'width,height' }, 'https://developers.figma.com/docs/plugins/api/properties/TextNode-textautoresize/#remarks: both sides follow the characters'],
    ['text-autoresize-height', text({ sizing: 'FIXED/HUG' }), { width: '80px', height: '40px', hugs: 'height' }, 'https://developers.figma.com/docs/plugins/api/properties/TextNode-textautoresize/#remarks: the width is fixed, the height follows'],
    ['text-autoresize-none', text({}), { width: '80px', height: '40px', hugs: '' }, 'https://developers.figma.com/docs/plugins/api/properties/TextNode-textautoresize/#remarks: the size is fixed'],
    ['text-autoresize-truncate', text({ textAutoResize: 'TRUNCATE' }), { '-truncate': 'ellipsis', '-clipped': undefined }, 'https://developers.figma.com/docs/plugins/api/properties/TextNode-textautoresize/#remarks: TRUNCATE is the older word for textTruncation ENDING'],
    ['text-autoresize-truncate', text({ truncate: 'ENDING' }), { '-truncate': 'ellipsis', '-clipped': undefined }, 'https://www.w3.org/TR/css-overflow-4/#text-overflow'],
    ['characters', text({ text: 'Save' }), { '-text': 'Save' }, 'https://developers.figma.com/docs/plugins/api/TextNode/#characters', '$root', { copy: ['$root'] }],
    ['text-prop', box({ children: [{ ...leaf({}), type: 'INSTANCE', instanceOf: 'Tag', props: { Label: 'Save' }, children: [text({ text: 'Save' })] }] }), { '-text': 'Save' }, 'https://developers.figma.com/docs/plugins/api/ComponentPropertyType/ TEXT: the property is the layer\'s characters', 'L > T', { copy: ['L > T'] }],
    ['var-string', text({ textStyle: 'Bound' }), { 'font-family': 'Georgia' }, 'https://developers.figma.com/docs/plugins/api/VariableBindableTextField/ fontFamily: the variable\'s string, not the style\'s own Arial', '$root', { typeTier: 'desktop' }],
    ['fill-opacity', box({ fills: ['rgb(255 0 0 / 0.5)'] }), { 'background-color': 'rgba(255, 0, 0, 0.5)' }, 'https://www.w3.org/TR/css-color-4/#css-serialization-of-srgb: rgba() where alpha is not 1'],
    ['bound-gradient-stop', box({ fills: [{ type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: 'Colour/Text/inverse' }, { position: 1, color: '#ffffff' }] }] }), { stop: 'rgba(253, 253, 253, 1)' }, 'https://developers.figma.com/docs/plugins/api/Paint/#colorstop boundVariables: the variable\'s colour in the mode, #fdfdfd in Light', '$root', { tier: 'Light' }],
    ['radius-per-corner', box({ radius: [1, 2, 3, 4] }), { 'border-radius': '1px 2px 3px 4px' }, 'https://www.w3.org/TR/css-backgrounds-3/#border-radius: top-left, top-right, bottom-right, bottom-left'],
    ['instance-overrides', box({ children: [{ ...leaf({}), type: 'INSTANCE', instanceOf: 'Tag', props: {}, fills: ['#ff0000'] }] }), { 'background-color': 'rgba(255, 0, 0, 1)' }, 'https://developers.figma.com/docs/plugins/api/InstanceNode/#overrides: an instance\'s own fill is the one drawn', 'L'],
    ['size-fill-cross', box({ layout: 'VERTICAL', align: 'MIN/MIN', children: [leaf({ x: 0, y: 0, w: 200, sizing: 'FILL/FIXED' })] }), { width: '200px' }, 'https://www.w3.org/TR/css-flexbox-1/#valdef-align-items-stretch: a stretched item is as wide as its line', 'L'],
    ['absolute-in-auto-layout', box({ layout: 'HORIZONTAL', align: 'MIN/MIN', children: [leaf({ name: 'A', x: 0, y: 0 }), leaf({ x: 150, y: 160, absolute: true })] }), { '-x': 150, '-y': 160 }, 'https://www.w3.org/TR/css-position-3/#valdef-position-absolute: it is placed by its own offsets, on both axes', 'L', P],
    ['group', box({ children: [{ name: 'G', type: 'GROUP', x: 20, y: 30, w: 50, h: 50, children: [leaf({ x: 25, y: 36 })] }] }), { '-x': 25, '-y': 36 }, 'https://developers.figma.com/docs/plugins/api/properties/nodes-relativetransform/#container-parent: a group\'s child is placed in the frame that holds the group', 'G > L', P, { G: null }],
  ];
  const read = ([, tree, , , layer = '$root', ctx = {}, more = {}]) => {
    const list = doc(tree, layer, { ...more, ...(layer === '$root' ? {} : { [layer]: '.l' }) }, { snapshot, ...ctx }).assertions;
    const out = Object.fromEntries(list.map((a) => [a.prop, a.expected]));
    return { ...out, hugs: list.filter((a) => a.kind === 'hugLength').map((a) => a.prop).join(), stop: out['background-image'] && out['background-image'].stops[0].colour };
  };
  // covers parity: align-justified case-upper case-lower case-title align-vertical text-autoresize-width-height text-autoresize-height text-autoresize-none text-autoresize-truncate
  // covers parity: characters text-prop var-string fill-opacity bound-gradient-stop radius-per-corner instance-overrides size-fill-cross absolute-in-auto-layout group
  for (const row of rows) {
    const [id, , stated, from] = row, want = stated || cssRows(caps.get(id))[0], got = read(row);
    ok(`${id}: ${JSON.stringify(want)} (${from})`, caps.has(id) && /^https:/.test(from) && Object.entries(want).every(([k, v]) => got[k] === v) && JSON.stringify(read(row)) === JSON.stringify(got));
  }
}
// https://www.w3.org/TR/css-backgrounds-3/#border-radius: the values before the slash are the horizontal radii, those after it the vertical
// covers parity: css-elliptical-radius
ok('an elliptical radius is compared on each axis', KINDS.radius.compare('20px / 10px', { r: '20px / 10px', w: 100, h: 100 }, {}, {})
  && !KINDS.radius.compare('20px / 10px', { r: '10px / 20px', w: 100, h: 100 }, {}, {}) && !KINDS.radius.compare('20px', { r: '20px / 10px', w: 100, h: 100 }, {}, {}));
// https://html.spec.whatwg.org/multipage/semantics-other.html#pseudo-classes: :disabled is the disabled attribute's, :checked a control's live checkedness, no attribute of it
// covers parity: state-disabled state-checked
ok('a disabled and a checked instance are the attribute, and the live checked state, on its element', (() => {
  const a = doc(F({ children: [{ name: 'C', type: 'INSTANCE', instanceOf: 'Tag', w: 10, h: 10, sizing: 'FIXED/FIXED', props: { Disabled: 'True', Checked: 'True' } }] }), 'C', { C: '.c' }, { parity: { props: {} } }).assertions;
  const judged = (prop, attrs) => { const x = a.find((y) => y.prop === prop), k = KINDS[x.kind]; return k.compare(x.expected, k.read({ record: { attrs }, assertion: x })); };
  return judged('-attr:disabled', { disabled: '' }) && !judged('-attr:disabled', {}) && judged('-attr:checked', { __checked: true }) && !judged('-attr:checked', {});
})());
// ---- grids, decorations, effects by what draws them, and the facts of snapshot 0.145.0 ------------------------------
{
  const T = (o) => ({ name: 'L', type: 'TEXT', w: 80, h: 40, sizing: 'FIXED/FIXED', ...o });
  const kid = (o) => ({ name: 'L', type: 'FRAME', w: 40, h: 20, sizing: 'FIXED/FIXED', ...o });
  const wide = (o) => F({ w: 200, h: 200, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MIN/MIN', children: [kid({ name: 'A' }), kid({})], ...o });
  const at = (tree, ctx = {}) => of(tree, ctx, 'L', { L: '.l' });
  const PULL = { snapshot: { ...SNAPSHOT, collections: { c: { modes: ['Dark'], values: { Dark: { 'Space/pull': -6 } } } } } };
  const is = (kind, e, a, asn = {}) => KINDS[kind].compare(e, a, asn, {});
  const effect = (...layers) => ({ effect: 'literal', effectLayers: layers });
  const drop = (o) => ({ type: 'DROP_SHADOW', x: 0, y: 2, blur: 8, spread: 0, color: '#000000', ...o });

  // the twelve keys snapshot 0.145.0 records, each a rule or a reason
  ok('every key snapshot 0.145.0 added is read, or says why not', ['gridAutoTracks', 'gridItemsPositioning', 'counterAxisAlignContent', 'targetAspectRatio', 'strokeMiterLimit', 'strokeStyle',
    'variableWidthStrokeProperties', 'maskType', 'layoutGrids', 'leadingTrim', 'openTypeFeatures', 'hyperlink'].every((k) => SPEC_KEYS[k]));
  // https://drafts.csswg.org/css-inline-3/#text-box-shorthand; https://www.w3.org/TR/css-fonts-4/#font-feature-settings-prop
  // covers parity: leading-trim opentype hyperlink
  ok('cap-height trim, OpenType features and a link are compared; a link to a layer is said', (() => {
    const g = of(T({ leadingTrim: 'CAP_HEIGHT', openTypeFeatures: { LIGA: false, SS01: true }, hyperlink: { type: 'URL', value: 'https://example.com/' } }));
    return g['text-box-trim'] === 'trim-both' && g['text-box-edge'] === 'cap alphabetic' && is('features', g['font-feature-settings'], '"ss01", "liga" 0') && !is('features', g['font-feature-settings'], '"ss01"')
      && g['-attr:href'].want === 'https://example.com/' && /^unresolved: a link to another layer/.test(of(T({ hyperlink: { type: 'NODE', value: '1:2' } }))['-attr:href']);
  })());
  // https://www.w3.org/TR/css-align-3/#column-row-gap: a gap below 0 is invalid
  // covers parity: negative-gap
  ok('a gap below 0 is no CSS gap: each child after the first pulls back by it, on the axis of the run',
    of(wide({ gap: -4 }))['column-gap'] === undefined && at(wide({ gap: -4 }))['margin-left'] === '-4px' && at(wide({ gap: -4, layout: 'VERTICAL' }))['margin-top'] === '-4px'
    && at(wide({ gap: -4, bindings: { gap: 'Space/pull' } }), PULL)['margin-left'] === '-6px'
    && at(wide({ gap: 4 }))['margin-left'] === undefined && of(wide({ gap: -4 }), {}, 'A', { A: '.a' })['margin-left'] === undefined);
  // https://www.w3.org/TR/css-inline-3/#valdef-line-height-normal
  // covers parity: line-height-auto
  ok('a layer whose line height is auto is normal, never its style\'s ratio', of(T({ textStyle: 'Heading/lg', lineHeight: 'auto' }))['line-height'] === 'normal');
  // https://www.w3.org/TR/css-text-3/#valdef-text-transform-capitalize: the other letters are not affected
  // covers parity: case-title
  ok('title case over a capital inside a word is said, as capitalize leaves it', /^unresolved: TITLE/.test(of(T({ textCase: 'TITLE', text: 'my eBAY' }))['text-transform']) && of(T({ textCase: 'TITLE', text: 'My label' }))['text-transform'] === 'capitalize');
  // https://www.w3.org/TR/css-text-decor-3/#text-shadow-property; https://www.w3.org/TR/filter-effects-1/#funcdef-filter-drop-shadow: a standard deviation, half a blur radius
  // covers parity: shadow-on-text shadow-on-vector
  ok('a shadow is asserted on what draws it: a text\'s glyphs, a path\'s outline; a spread or an inner one is said', (() => {
    const t = of(T(effect(drop()))), v = of({ name: 'V', type: 'VECTOR', w: 8, h: 8, ...effect(drop()) });
    return is('shadow', t['text-shadow'], 'rgb(0, 0, 0) 0px 2px 8px') && t['box-shadow'] === undefined && v['box-shadow'] === undefined
      && is('filter', v.filter, 'drop-shadow(rgb(0, 0, 0) 0px 2px 4px)') && !is('filter', v.filter, 'drop-shadow(rgb(0, 0, 0) 0px 2px 8px)')
      && /^unresolved: a shadow's spread/.test(of(T(effect(drop({ spread: 2 }))))['text-shadow']) && /^unresolved: an inner shadow/.test(of(T(effect(drop({ type: 'INNER_SHADOW' }))))['text-shadow']);
  })());
  // https://www.w3.org/TR/css-grid-1/#resolved-track-list: a computed track list is in px
  // covers parity: layout-grid grid-track-sizes grid-gap grid-auto-flow
  ok('a grid is its tracks as drawn and its two gaps; a list not recorded whole is said', (() => {
    const grid = { columns: 3, rows: 1, columnGap: 8, rowGap: 4, columnSizes: [{ type: 'FIXED', value: 40 }, { type: 'FLEX', value: 1 }, { type: 'FLEX', value: 2 }], rowSizes: [{ type: 'HUG' }] };
    const g = of(F({ layout: 'GRID', grid })), c = g['grid-template-columns'];
    return is('tracks', c, '40px 50px 100px') && !is('tracks', c, '40px 75px 75px') && !is('tracks', c, '44px 50px 100px') && !is('tracks', c, '40px 50px') && !is('tracks', c, 'none')
      && is('tracks', g['grid-template-rows'], '23px') && g['column-gap'] === '8px' && g['row-gap'] === undefined && of(F({ layout: 'GRID', grid: { ...grid, rows: 2, rowSizes: [{ type: 'HUG' }, { type: 'HUG' }] } }))['row-gap'] === '4px'
      && of(F({ layout: 'GRID', grid: { ...grid, gridItemsPositioning: 'ROW_AUTO_FLOW' } }))['grid-auto-flow'] === 'row' && g['grid-auto-flow'] === undefined
      && /^unresolved: a grid that adds rows/.test(of(F({ layout: 'GRID', grid: { ...grid, gridAutoTracks: 'ROWS' } }))['grid-auto-rows'])
      && /^unresolved: a grid whose columnSizes/.test(of(F({ layout: 'GRID', grid: { ...grid, columnSizes: undefined } }))['grid-template-columns']);
  })());
  // https://www.w3.org/TR/css-grid-1/#line-placement: lines count from 1; Figma's anchors from 0
  // covers parity: grid-child-span grid-child-anchor grid-child-align fill-in-grid
  ok('a layer in a grid is its lines, its span and its place in the cell; one that fills is stretched', (() => {
    const g = (o) => at(F({ layout: 'GRID', grid: { columns: 3, rows: 2 }, children: [kid({ cell: { row: 1, column: 0, rowSpan: 1, columnSpan: 2, alignX: 'CENTER', alignY: 'MAX' }, ...o })] }));
    const a = g({}), line = (prop, start, end) => is('gridLine', a[prop], KINDS.gridLine.read({ record: { [prop]: start, [prop.replace('start', 'end')]: end }, assertion: { prop } }));
    return line('grid-column-start', '1', 'span 2') && line('grid-column-start', '1', '3') && !line('grid-column-start', '1', 'auto') && !line('grid-column-start', '2', 'span 2') && line('grid-row-start', '2', 'auto')
      && a['justify-self'] === 'center' && a['align-self'] === 'end' && g({ sizing: 'FILL/FIXED' })['justify-self'] === 'stretch' && is('selfAlign', 'stretch', 'normal') && !is('selfAlign', 'stretch', 'center') && is('selfAlign', 'end', 'flex-end');
  })());
  // https://www.w3.org/TR/css-align-3/#valdef-align-content-space-evenly
  // covers parity: main-align-space-evenly main-align-space-around
  ok('space spread evenly or around is asserted as written, not read as centred', ['EVENLY', 'AROUND'].every((k) => of(wide({ align: `SPACE_${k}/MIN` }))['justify-content'] === `space-${k.toLowerCase()}` && kindOf(wide({ align: `SPACE_${k}/MIN` }), 'justify-content') === 'text'));
  // covers parity: align-content
  ok('lines spread apart are align-content: space-between, their gap set aside, where a second line forms', (() => {
    const w = (o) => of(wide({ w: 60, wrap: true, crossGap: 6, ...o }));
    return w({ counterAxisAlignContent: 'SPACE_BETWEEN' })['align-content'] === 'space-between' && w({ counterAxisAlignContent: 'SPACE_BETWEEN' })['row-gap'] === undefined && w({})['align-content'] === undefined && w({})['row-gap'] === '6px'
      && w({ w: 200, counterAxisAlignContent: 'SPACE_BETWEEN' })['align-content'] === undefined;
  })());
  // https://www.w3.org/TR/css-sizing-4/#aspect-ratio
  // covers parity: aspect-ratio
  ok('a held ratio is aspect-ratio, whatever its terms', (() => { const e = of(F({ targetAspectRatio: { x: 16, y: 9 } }))['aspect-ratio']; return is('aspect', e, '32 / 18') && is('aspect', e, 'auto 16 / 9') && !is('aspect', e, '4 / 3') && !is('aspect', e, 'auto'); })());
  // https://www.w3.org/TR/css-text-decor-4/
  // covers parity: decoration-style decoration-offset decoration-thickness decoration-color decoration-skip-ink
  ok('a decoration\'s style, offset, thickness, colour and ink are each compared', (() => {
    const g = of(T({ textDecoration: 'UNDERLINE', textDecorationStyle: 'WAVY', textDecorationOffset: '3px', textDecorationThickness: '10%', textDecorationColor: '#ff0000', textDecorationSkipInk: false })), none = of(T({ textDecoration: 'UNDERLINE' }));
    return g['text-decoration-style'] === 'wavy' && g['text-underline-offset'] === '3px' && g['text-decoration-thickness'] === '10%' && is('colour', g['text-decoration-color'], 'rgb(255, 0, 0)') && g['text-decoration-skip-ink'] === 'none'
      && Object.keys(none).filter((k) => /decoration|underline/.test(k)).join() === 'text-decoration-line';
  })());
  // https://www.w3.org/TR/css-text-3/#text-indent-property
  // covers parity: paragraph-indent
  ok('a paragraph\'s indent is text-indent', of(T({ paragraphIndent: 12 }))['text-indent'] === '12px' && of(T({}))['text-indent'] === undefined);
  // https://www.w3.org/TR/filter-effects-1/#funcdef-filter-blur: a standard deviation, half Figma's radius (forum.figma.com/t/81631)
  // covers parity: layer-blur background-blur
  ok('a blur is filter or backdrop-filter at half its radius; a progressive one, or two, is said', (() => {
    const g = of(F(effect({ type: 'LAYER_BLUR', blur: 8 }, { type: 'BACKGROUND_BLUR', blur: 20 })));
    return g.filter === 'blur(4px)' && g['backdrop-filter'] === 'blur(10px)' && /^unresolved: a progressive/.test(of(F(effect({ type: 'LAYER_BLUR', blur: 8, blurType: 'PROGRESSIVE' }))).filter)
      && /^unresolved: 2 LAYER_BLUR/.test(of(F(effect({ type: 'LAYER_BLUR', blur: 8 }, { type: 'LAYER_BLUR', blur: 2 }))).filter);
  })());
}
console.log(`\n${n} passed`);
