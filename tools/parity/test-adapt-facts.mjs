#!/usr/bin/env node
// node tools/parity/test-adapt-facts.mjs — from the toolkit root.
//
// The facts the walk records since it reads the whole design (paint objects, several strokes, an effect's bound numbers,
// scrolling, isolation), each as the adapter reads it: a comparison where CSS states the same thing, said where it cannot.
import assert from 'node:assert/strict';
import { adapt, SPEC_KEYS } from './adapt.mjs';
import { diff } from './diff.mjs';
import { KINDS } from './schema.mjs';
import { REASONS } from './spec-keys.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const SNAPSHOT = { collections: { c: { modes: ['Dark'], values: { Dark: { 'Shadow/y': 6, 'Shadow/blur': 12, 'Shadow/spread': 1, 'Ink': '#112233' } } } }, textStyles: [], effects: [], paintStyles: [], _meta: { components: [] } };
const run = (node) => adapt({ name: 'F', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', ...node }, { layers: { $root: '.root' } }, { snapshot: SNAPSHOT, tier: 'Dark' }).find((d) => d.layer === '$root').assertions;
const T = (o) => ({ type: 'TEXT', name: 'L', ...o });
const get = (node, prop) => run(node).filter((a) => a.prop === prop);
const one = (node, prop) => get(node, prop)[0] || {};
const said = (node, prop, re) => get(node, prop).some((a) => a.kind === 'unresolved' && re.test(a.from));
// does what the browser reports meet what the design says: undefined where the design asserts nothing there
const meets = (node, prop, record) => { const a = get(node, prop).find((x) => x.kind !== 'unresolved'); if (!a) return undefined; const K = KINDS[a.kind]; return K.compare(a.expected, K.read ? K.read({ record, assertion: a }) : record[prop], a, {}); };

// https://www.w3.org/TR/css-fonts-4/#font-variant-caps-prop: all-small-caps is small capitals for both cases, small-caps for the lower case alone
// covers parity: case-small-caps-forced
ok('small caps forced on every letter is all-small-caps, never small-caps', meets(T({ textCase: 'SMALL_CAPS_FORCED' }), 'font-variant-caps', { 'font-variant-caps': 'all-small-caps' }) === true
  && meets(T({ textCase: 'SMALL_CAPS_FORCED' }), 'font-variant-caps', { 'font-variant-caps': 'small-caps' }) === false);
// https://www.w3.org/TR/compositing-1/#isolation: anything that makes a stacking context isolates the group
// covers parity: blend-pass-through
ok('a group that passes its layers\' blending through isolates nothing; a normal one does', (() => {
  const g = (blendMode, kid = 'MULTIPLY') => ({ blendMode, children: [{ name: 'K', type: 'FRAME', w: 1, h: 1, sizing: 'FIXED/FIXED', blendMode: kid }] });
  const open = { isolation: 'auto', opacity: '1' }, shut = { isolation: 'isolate', opacity: '1' };
  return meets(g('PASS_THROUGH'), '-isolated', open) === true && meets(g('PASS_THROUGH'), '-isolated', shut) === false && meets(g('NORMAL'), '-isolated', shut) === true && meets(g('NORMAL'), '-isolated', open) === false
    && meets(g('NORMAL'), '-isolated', { ...open, opacity: '0.5' }) === true && meets(g('PASS_THROUGH'), 'mix-blend-mode', { 'mix-blend-mode': 'normal' }) === true
    && get(g(undefined), '-isolated').length === 0 && get(g('NORMAL', null), '-isolated').length === 0;
})());
// https://www.w3.org/TR/compositing-1/#background-blend-mode: background layers do not blend with what is behind the element
// covers parity: fill-blend
ok('a fill\'s own blend is said, its colour still compared', meets({ fills: [{ type: 'SOLID', color: 'Ink', blendMode: 'MULTIPLY' }] }, 'background-color', { 'background-color': 'rgb(17, 34, 51)' }) === true
  && said({ fills: [{ type: 'SOLID', color: 'Ink', blendMode: 'MULTIPLY' }] }, 'background-blend-mode', /MULTIPLY/));
const image = (o) => ({ fills: [typeof o === 'string' ? o : { type: 'IMAGE', ...o }] });
const bg = (size, repeat = 'no-repeat', position = '50% 50%') => ({ 'background-image': 'url("a.png")', 'background-size': size, 'background-repeat': repeat, 'background-position': position, attrs: {} });
const img = (fit) => ({ 'background-image': 'none', 'object-fit': fit, attrs: { src: 'a.png' } });
// https://www.w3.org/TR/css-backgrounds-3/#background-size; https://www.w3.org/TR/css-images-3/#the-object-fit
// covers parity: fill-image-fill fill-image-fit
ok('an image that fills covers its box and one that fits is contained in it, as a background or an img', ['cover', 'contain'].every((css, i) => {
  const node = image(['IMAGE:FILL', { scaleMode: 'FIT', blendMode: 'MULTIPLY' }][i]), other = i ? 'cover' : 'contain';
  return meets(node, '-image-fit', bg(css)) === true && meets(node, '-image-fit', img(css)) === true && meets(node, '-image-fit', bg(other)) === false && meets(node, '-image-fit', img(other)) === false;
}));
// https://www.w3.org/TR/css-backgrounds-3/#background-position: a percentage places that point of the image on the same point of the box
// covers parity: fill-image-crop
ok('a cropped image is as large and as far moved as its transform says; a turned one is said', (() => {
  const crop = (m) => image({ scaleMode: 'CROP', imageTransform: m });
  const half = [[0.5, 0, 0.25], [0, 0.5, 0.5]];
  return meets(crop(half), '-image-fit', bg('200% 200%', 'no-repeat', '50% 100%')) === true && meets(crop(half), '-image-fit', bg('200% 200%', 'no-repeat', '0% 100%')) === false
    && meets(crop(half), '-image-fit', bg('cover')) === false && said(crop([[0.5, 0.1, 0], [0, 0.5, 0]]), '-image-fit', /turned/) && said(image('IMAGE:CROP'), '-image-fit', /transform/);
})());
// https://www.w3.org/TR/css-backgrounds-3/#background-repeat
// covers parity: fill-image-tile
ok('a tiled image repeats both ways; an img, which cannot, is a difference', meets(image({ scaleMode: 'TILE', scalingFactor: 0.5 }), '-image-fit', bg('auto', 'repeat')) === true
  && meets(image({ scaleMode: 'TILE', scalingFactor: 0.5 }), '-image-fit', bg('auto', 'no-repeat')) === false && meets(image({ scaleMode: 'TILE' }), '-image-fit', img('fill')) === false
  && /size is unread/.test(one(image({ scaleMode: 'TILE', scalingFactor: 0.5 }), '-image-fit').from));
// https://developers.figma.com/docs/plugins/api/Paint/#imagefilters: each -1 to 1, with no formula given
// covers parity: image-filters
ok('an image\'s own adjustments are said by name', said(image({ scaleMode: 'FILL', filters: { contrast: 0.2, shadows: -0.1 } }), 'filter', /contrast 0\.2, shadows -0\.1/));
const edge = (...strokes) => ({ strokes, strokeAlign: 'INSIDE', strokesInLayout: true, strokeSides: [1, 1, 1, 1] });
// https://developers.figma.com/docs/plugins/api/properties/nodes-strokes: paints, the first at the bottom, as fills
// covers parity: stroke-multiple
ok('of several strokes an opaque top one is the edge\'s colour; under a see-through one the stack is said', meets(edge('#ff0000', '#0000ff'), 'border-top-color', { 'border-top-color': 'rgb(0, 0, 255)' }) === true
  && meets(edge('#ff0000', '#0000ff'), 'border-top-color', { 'border-top-color': 'rgb(255, 0, 0)' }) === false && said(edge('#ff0000', 'rgb(0 0 255 / 0.5)'), 'border-top-color', /stack/));
// https://developers.figma.com/docs/plugins/api/properties/nodes-strokestyleid: a name; code holds the colour alone
// covers parity: stroke-style
ok('a stroke\'s style name changes nothing compared: its colour is', JSON.stringify(run({ ...edge('#ff0000'), strokeStyle: 'Edge/soft' })) === JSON.stringify(run(edge('#ff0000'))) && !!SPEC_KEYS.strokeStyle.why);
// https://developers.figma.com/docs/plugins/api/Paint/#patternpaint
// covers parity: fill-pattern
ok('a pattern fill is said, its source layer being one no page states', said({ fills: [{ type: 'PATTERN', tileType: 'RECTANGULAR' }] }, 'background-color', /PATTERN/) && said({ fills: ['PATTERN'] }, 'background-color', /PATTERN/));
const shadow = (o) => ({ effect: 'literal', effectLayers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 8, spread: 0, color: '#000000', ...o }] });
// https://developers.figma.com/docs/plugins/api/Effect/: VariableBindableEffectField, 'color' | 'radius' | 'spread' | 'offsetX' | 'offsetY'
// covers parity: bound-effect
ok('a shadow\'s bound numbers are their variables\', in the mode measured; one that resolves to nothing is said', (() => {
  const b = shadow({ bound: { offsetY: { name: 'Shadow/y' }, radius: { name: 'Shadow/blur' }, spread: { name: 'Shadow/spread' } } });
  return meets(b, 'box-shadow', { 'box-shadow': 'rgb(0, 0, 0) 0px 6px 12px 1px' }) === true && meets(b, 'box-shadow', { 'box-shadow': 'rgb(0, 0, 0) 0px 2px 8px 0px' }) === false && said(shadow({ bound: { offsetX: { name: 'Gone' } } }), 'box-shadow', /Gone/);
})());
// https://www.w3.org/TR/css-text-4/#text-wrap-style
// covers parity: wrap-balance wrap-pretty
ok('balanced and pretty line breaking is text-wrap-style', ['BALANCE', 'PRETTY'].every((v, i) => meets(T({ textWrapStyle: v }), '-wrap-style', { 'text-wrap-style': ['balance', 'pretty'][i] }) === true && meets(T({ textWrapStyle: v }), '-wrap-style', { 'text-wrap-style': 'auto' }) === false));
// https://www.w3.org/TR/css-overflow-3/#overflow-properties
// covers parity: css-overflow-scroll
ok('a frame that scrolls does on the axes it says, and on no other', (() => {
  const xy = (x, y) => ({ 'overflow-x': x, 'overflow-y': y }), d = (v) => ({ overflowDirection: v, clips: true });
  return meets(d('VERTICAL'), '-scrolls', xy('hidden', 'auto')) === true && meets(d('VERTICAL'), '-scrolls', xy('auto', 'auto')) === false && meets(d('HORIZONTAL'), '-scrolls', xy('scroll', 'hidden')) === true
    && meets(d('BOTH'), '-scrolls', xy('auto', 'scroll')) === true && meets(d('BOTH'), '-scrolls', xy('hidden', 'hidden')) === false && get({ ...d('BOTH'), children: [{ name: 'K', type: 'FRAME', x: 0, y: 0, w: 300, h: 10 }] }, 'overflow').length === 0;
})());
// https://drafts.fxtf.org/compositing-2/#mix-blend-mode: plus-darker is there; Chrome's list lacks it (MDN mix-blend-mode)
// covers parity: blend-plus-darker
ok('LINEAR_BURN is said, never compared with a mode the browser drops', said({ blendMode: 'LINEAR_BURN' }, 'mix-blend-mode', /LINEAR_BURN/) && meets({ blendMode: 'LINEAR_BURN' }, 'mix-blend-mode', {}) === undefined);
// https://developers.figma.com/docs/plugins/api/InstanceNode/: an override that empties a list of paints paints nothing
// covers parity: instance-cleared
ok('an instance that clears its component\'s fill and stroke owes none of either', meets({ type: 'INSTANCE', fills: [], strokes: [] }, 'background-color', { 'background-color': 'rgba(0, 0, 0, 0)' }) === true
  && meets({ type: 'INSTANCE', fills: [], strokes: [] }, 'background-color', { 'background-color': 'rgb(1, 2, 3)' }) === false && one({ type: 'INSTANCE', fills: [], strokes: [] }, '-stroke').expected === 'none');
// https://developers.figma.com/docs/plugins/api/TextNode/#getstyledtextsegments
// covers parity: mixed-ranges
ok('a text of several styles is said with how many runs it has', said(T({ textStyle: 'mixed', styledTextSegments: [{ start: 0, end: 2, fontSize: 12 }, { start: 2, end: 5, fontSize: 14 }] }), 'font-family', /2 runs/));

// https://developers.figma.com/docs/plugins/api/properties/nodes-componentpropertyreferences: a boolean bound to visible; the walk leaves out a layer that is not
// covers parity: boolean-visibility
ok('a layer a boolean shows is measured while it is on, and a difference where the code draws it while it is off', (() => {
  const icon = { name: 'Icon', type: 'FRAME', w: 4, h: 4, sizing: 'FIXED/FIXED' };
  const at = (on) => adapt({ name: 'F', type: 'FRAME', w: 9, h: 9, sizing: 'FIXED/FIXED', props: { 'Show icon': on }, children: on ? [icon] : [] }, { layers: { Icon: '.icon' } }, { snapshot: SNAPSHOT, tier: 'Dark' });
  const drawn = { Icon: { '-rendered': 'yes', width: '4px', height: '4px' } }, row = (on, m) => diff(at(on), m).map((r) => r.kind).join();
  return row(true, drawn) === 'match,match' && row(false, drawn) === 'present' && row(false, { Icon: { '-rendered': 'no' } }) === 'absent';
})());

ok('every key the whole-design walk writes on a layer is read or says why not', ['overflowDirection', 'numberOfFixedChildren', 'reactions', 'trigger', 'actions', 'styledTextSegments', 'fontWeight', 'imageTransform', 'scalingFactor', 'filters', 'scaleMode', 'tileType', 'spacing', 'horizontalAlignment',
  'noiseType', 'noiseSize', 'density', 'clipToShape', 'lightIntensity', 'lightAngle', 'refraction', 'depth', 'dispersion', 'secondaryColor', 'startRadius', 'startOffset', 'endOffset'].every((k) => SPEC_KEYS[k] && (SPEC_KEYS[k].rule || REASONS.includes(SPEC_KEYS[k].why.because))));
// toolkit-standard §D 0, principle B
ok('the same design read twice gives the same assertions, and is left as it was', (() => {
  const node = { ...edge('#ff0000', '#0000ff'), ...image({ scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 0.5, 0.5]] }), ...shadow({ bound: { radius: { name: 'Shadow/blur' } } }), overflowDirection: 'BOTH', blendMode: 'NORMAL' };
  const before = JSON.stringify(node);
  return JSON.stringify(run(node)) === JSON.stringify(run(node)) && JSON.stringify(node) === before;
})());
console.log(`\n${n} passed`);
