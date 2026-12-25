#!/usr/bin/env node
// node tools/parity/test-adapt-facts.mjs — from the toolkit root.
//
// The facts the walk records since it reads the whole design (paint objects, several strokes, an effect's bound numbers,
// scrolling, isolation), each as the adapter reads it: a comparison where CSS states the same thing, said where it cannot.
import { adapt, plan, SPEC_KEYS } from './adapt.mjs';
import { unstated } from './placed.mjs';
import { cssSaid, CSS_ONLY, UNREAD, ASKED, pageOnlyLines, tokenRows } from './page-only.mjs';
import { partNames } from './part-names.mjs';
import { judge as judgeRoles, blocks } from './ax.mjs';
import { diff } from './diff.mjs';
import { gridCell } from '../shared/page-place.mjs';
import { laidAt, stackBox as box, stacksAt as z, fixedTrack as px } from '../shared/fixtures/placed.mjs';
import { KINDS } from './schema.mjs';
import { REASONS } from './spec-keys.mjs';
import { SNAPSHOT as DESIGN, of, kindOf, F, ok, passed } from './adapt-fixtures.mjs';
import { colourPart, boundSize as b } from '../tokens/fixture-snapshot.mjs';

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
const kinds = (doc, prop, measured) => diff([{ ...doc, assertions: doc.assertions.filter((a) => a.prop === prop) }], measured).map((r) => r.kind).join();
// https://www.w3.org/TR/compositing-1/#isolation: anything that makes a stacking context isolates the group
// covers parity: blend-pass-through
ok('a group that passes its layers\' blending through isolates nothing; a normal one does', (() => {
  const g = (blendMode, kid = 'MULTIPLY') => ({ blendMode, children: [{ name: 'K', type: 'FRAME', w: 1, h: 1, sizing: 'FIXED/FIXED', blendMode: kid }] });
  const drawn = (own) => ({ '-stack': [{ at: [0], context: true, z: 0, level: 0 }, { at: [0], level: 0, ...own }] }), open = drawn({}), shut = drawn({ context: true, z: 0, lifted: true });
  return meets(g('PASS_THROUGH'), '-isolated', open) === true && meets(g('PASS_THROUGH'), '-isolated', shut) === false && meets(g('NORMAL'), '-isolated', shut) === true && meets(g('NORMAL'), '-isolated', open) === false
    && meets(g('NORMAL'), '-isolated', drawn({ lifted: true })) === false && meets(g('NORMAL'), '-isolated', drawn({ isolates: true })) === true && kinds({ assertions: get(g('NORMAL'), '-isolated'), layer: 'X', selector: '.x' }, '-isolated', { X: { '-stack': null } }) === 'unresolved' && meets(g('PASS_THROUGH'), 'mix-blend-mode', { 'mix-blend-mode': 'normal' }) === true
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
  const b = shadow({ bound: { y: { name: 'Shadow/y' }, blur: { name: 'Shadow/blur' }, spread: { name: 'Shadow/spread' } } });
  return meets(b, 'box-shadow', { 'box-shadow': 'rgb(0, 0, 0) 0px 6px 12px 1px' }) === true && meets(b, 'box-shadow', { 'box-shadow': 'rgb(0, 0, 0) 0px 2px 8px 0px' }) === false && said(shadow({ bound: { x: { name: 'Gone' } } }), 'box-shadow', /Gone/);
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
ok('LINEAR_BURN is said, never compared with a mode the browser drops', said({ blendMode: 'LINEAR_BURN' }, 'mix-blend-mode', /LINEAR_BURN, plus-darker: .*formal syntax/) && meets({ blendMode: 'LINEAR_BURN' }, 'mix-blend-mode', {}) === undefined);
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

// what the differ says of a layer: its rows, by kind
const rows = (node, record, prop) => diff([{ layer: 'X', selector: '.x', assertions: get(node, prop) }], { X: record });
ok('an image the element does not draw itself is said, never passed over', (() => { const [r, ...more] = rows(image('IMAGE:FILL'), { 'background-image': 'none', attrs: {} }, '-image-fit'); return !more.length && r.kind === 'unresolved' && /child element/.test(r.detail); })());
// one layer among its siblings, as the mapping addresses them
const among = (parent, kids, name) => adapt({ name: 'P', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', ...parent, children: kids.map((k) => ({ type: 'FRAME', sizing: 'FIXED/FIXED', x: 0, y: 0, w: 10, h: 10, ...k })) }, { layers: Object.fromEntries(kids.map((k) => [k.name, `.${k.name}`])) }, { snapshot: SNAPSHOT, tier: 'Dark', parity: { position: true } }).find((d) => d.layer === name);
// https://www.w3.org/TR/css-masking-1/#the-mask-mode; https://developers.figma.com/docs/plugins/api/properties/nodes-ismask: a mask masks its subsequent siblings
// covers parity: mask
ok('what follows a mask is cut by one, by luminance only where the mask is; a layer before it is not asked, and one that draws no cut is said', (() => {
  const of = (maskType, name = 'B') => among({}, [{ name: 'A' }, { name: 'M', mask: true, ...(maskType && { maskType }) }, { name: 'B' }], name), at = (t, B) => kinds(of(t), '-masked', { B });
  return at('LUMINANCE', { 'mask-image': 'url("m.svg")', 'mask-mode': 'luminance' }) === 'match' && at('LUMINANCE', { 'mask-image': 'url("m.svg")', 'mask-mode': 'alpha' }) === 'differs' && at('ALPHA', { 'mask-image': 'url("m.svg")', 'mask-mode': 'luminance' }) === 'differs'
    && at('VECTOR', { 'clip-path': 'circle(50%)', 'mask-image': 'none' }) === 'match' && at('ALPHA', { 'clip-path': 'none', 'mask-image': 'none' }) === 'unresolved' && at(undefined, { 'mask-image': 'url("m.svg")', 'mask-mode': 'luminance' }) === 'match' && !of('ALPHA', 'A').assertions.some((a) => a.prop === '-masked');
})());
// https://www.w3.org/TR/css-transforms-2/#individual-transforms; https://developers.figma.com/docs/plugins/api/InstanceNode/#scalefactor
// covers parity: instance-scale
ok('an instance resized with the scale tool is scaled as much by the code, by transform, scale or zoom', [{ transform: 'matrix(1.5, 0, 0, 1.5, 0, 0)' }, { transform: 'none', scale: '1.5' }, { transform: 'none', zoom: '1.5' }].every((r) => meets({ type: 'INSTANCE', scaleFactor: 1.5 }, '-scale', { '-fills-box': 'no', ...r }) === true)
  && meets({ type: 'INSTANCE', scaleFactor: 1.5 }, '-scale', { transform: 'none', scale: 'none', zoom: '1', '-fills-box': 'no' }) === false && get({ type: 'INSTANCE' }, '-scale').length === 0);
// covers parity: instance-scale
ok('a picture drawn to its box is scaled by the box it has, with any transform on it; an element that holds its own is asked its transform, and a size not known is said', (() => {
  const at = (picture, more, w = 12) => rows({ type: 'INSTANCE', scaleFactor: 0.75, w, h: w }, { transform: 'none', scale: 'none', zoom: '1', width: '12px', height: '12px', '-fills-box': picture, ...more }, '-scale')[0].kind, box = (w, h = w) => ({ w, h });
  return at(box(12)) === 'match' && at(box(16)) === 'differs' && at(box(16), { scale: '0.75' }) === 'match' && at(box(12), { scale: '0.75' }) === 'differs' && at('no') === 'differs' && at('no', { scale: '0.75' }) === 'match'
    && at(null) === 'unresolved' && at(box(NaN)) === 'unresolved' && at(box(12), {}, null) === 'unresolved' && at(box(24, 6)) === 'unresolved';
})());
// covers parity: instance-scale reverse-z-index grid-child-anchor
ok('a stored reading from before what scales, stacks or places an element was recorded is said, never judged', (() => {
  const old = (kind, prop, expected, more = {}) => diff([{ layer: 'X', selector: '.x', assertions: [{ kind, prop, expected, from: 'x', ...more }] }], { X: { transform: 'matrix(0.75, 0, 0, 0.75, 0, 0)', scale: 'none', zoom: '1', width: '12px', height: '12px', '-fills-box': 'yes' }, Y: {} })[0].kind;
  return old('scaled', '-scale', 0.75, { box: { w: 12, h: 12 } }) === 'unresolved' && old('gridLine', 'grid-row-start', { start: 1, span: 1 }) === 'unresolved' && old('stacked', '-on-top', 'over', { over: ['Y'] }) === 'unresolved' && old('isolated', '-isolated', 'isolate') === 'unresolved';
})());
// https://www.w3.org/TR/css-text-4/#hanging-punctuation-property
// covers parity: hanging-punctuation
ok('hung punctuation is hanging-punctuation: first; a browser without the property is said', (() => { const h = T({ hangingPunctuation: true }), at = (v) => rows(h, { 'hanging-punctuation': v }, 'hanging-punctuation')[0].kind; return at('first') === 'match' && at('none') === 'differs' && at('') === 'unresolved'; })());
// https://www.w3.org/TR/css-lists-3/#list-style-position-property
// covers parity: hanging-list
ok('a list whose markers hang has them outside; a text that is no list is not asked', (() => { const h = (listType) => T({ hangingList: true, listType }), at = (v) => rows(h('UNORDERED'), { '-item-position': v }, '-item-position')[0].kind; return at('outside') === 'match' && at('inside') === 'differs' && at(null) === 'unresolved' && get(h('NONE'), '-item-position').length === 0; })());
// https://developers.figma.com/docs/plugins/api/properties/TextNode-listspacing
// covers parity: list-spacing
ok('a list\'s items are as far apart as it says; a text that is no list is not asked', (() => { const h = (listType) => T({ listSpacing: 8, listType }), at = (v) => rows(h('ORDERED'), { '-item-gap': v }, '-item-gap')[0].kind; return at('8px') === 'match' && at('4px') === 'differs' && at(null) === 'unresolved' && get(h('NONE'), '-item-gap').length === 0; })());
// https://developers.figma.com/docs/plugins/api/properties/TextNode-paragraphspacing
// covers parity: paragraph-spacing
ok('paragraphs are as far apart as the text says; one alone has none to space', (() => { const h = (text) => T({ paragraphSpacing: 12, text }), at = (v) => rows(h('One\nTwo'), { '-paragraph-gap': v }, '-paragraph-gap')[0].kind; return at('12px') === 'match' && at('0px') === 'differs' && at(null) === 'unresolved' && get(h('One'), '-paragraph-gap').length === 0; })());
// https://www.w3.org/TR/CSS22/zindex.html; https://developers.figma.com/docs/plugins/api/properties/nodes-itemreversezindex
// covers parity: reverse-z-index
ok('of two layers that overlap the first is on top where the parent says so, by what stacks each from the root down', (() => {
  const doc = (parent, x = 5) => among(parent, [{ name: 'A' }, { name: 'B', x }], 'B'), root = { at: [0], context: true, z: 0, level: 0 };
  const at = (a, b) => kinds(doc({ firstOnTop: true }), '-on-top', { A: { '-stack': a && [root, ...a] }, B: { '-stack': b && [root, ...b] } }), top = { ...z(0), top: true };
  return at([box(0, z(2))], [box(1, z(1))]) === 'match' && at([box(0)], [box(1)]) === 'differs' && at([box(0, z(1))], [box(1, z(2))]) === 'differs' && at([box(1)], [box(0)]) === 'match'
    // inside a wrapper of z-index 2, over a z-index 1 beside the wrapper; in a modal dialog, over a z-index 5 outside it
    && at([box(0, z(2)), box(0)], [box(1, z(1))]) === 'match' && at([box(0, z(0)), box(0, z(9))], [box(1, z(1))]) === 'differs' && at([box(0, top), box(0, z(1))], [box(1, z(5))]) === 'match'
    && at([box(0, top)], [box(1, top)]) === 'unresolved' && at(null, [box(1)]) === 'unresolved' && kinds(doc({ firstOnTop: true }), '-on-top', { B: { '-stack': [root, box(1)] } }) === 'unresolved'
    && ![doc({}), doc({ firstOnTop: true }, 20)].some((d) => d.assertions.some((a) => a.prop === '-on-top'));
})());
// https://developers.figma.com/docs/plugins/api/Constraints/; https://www.w3.org/TR/cssom-1/#resolved-values: an inset resolves to its used value
// (each on a parent the code draws twice as wide, 200 against 100: the layer is 10 wide at 60, so 30 from the end;
// the stretched box, 60 to 170, also keeps each edge and the centre)
// covers parity: constraint-min constraint-max constraint-center constraint-stretch constraint-scale
for (const [pin, left, width] of [['MIN', 60, 10], ['MAX', 160, 10], ['CENTER', 110, 10], ['STRETCH', 60, 110], ['SCALE', 120, 20]]) {
  ok(`a layer pinned ${pin} keeps what that says when its parent is wider, and no other place`, (() => {
    const doc = among({}, [{ name: 'K', x: 60, constraints: `${pin}/MAX` }], 'K'), at = (l, w, more) => kinds(doc, '-pin-h', { K: { position: 'absolute', left: `${l}px`, right: `${200 - l - w}px`, width: `${w}px`, ...more } });
    return at(left, width) === 'match' && [[60, 10], [160, 10], [110, 10], [60, 110], [120, 20]].filter(([l, w]) => l !== left || w !== width).every(([l, w]) => at(l, w) === 'differs' || (w === 110 && /^(MIN|MAX|CENTER)$/.test(pin)) || (l === 60 && pin === 'MIN'))
      && at(left + width / 2, width, { translate: '-50%' }) === 'match' && at(left, width, { position: 'static' }) === 'unresolved';
  })());
}
// figma-fact:centre-follows-rounded-middle
ok('a centred layer half a pixel off its centre matches, two pixels off differs', (() => {
  const doc = among({}, [{ name: 'K', x: 60, constraints: 'CENTER/MAX' }], 'K'), at = (l) => kinds(doc, '-pin-h', { K: { position: 'absolute', left: `${l}px`, right: `${190 - l}px`, width: '10px' } });
  return at(110.5) === 'match' && at(112) === 'differs';
})());
ok('a layer pinned inside a stroked parent is said', among({ strokes: ['#ff0000'] }, [{ name: 'K', constraints: 'MAX/MIN' }], 'K').assertions.some((a) => a.kind === 'unresolved' && a.prop === '-pin-h' && /stroke/.test(a.from)));
ok('a prototype\'s reactions are one line said once, never a failing row', (() => {
  const reactions = [{ trigger: {}, actions: [] }], kid = (name, o) => ({ name, type: 'FRAME', w: 10, h: 10, sizing: 'FIXED/FIXED', ...o });
  const docs = adapt({ ...kid('F'), reactions, children: [kid('A', { reactions }), kid('B', { reactions: [] })] }, { layers: { $root: '.r', A: '.a', B: '.b' } }, { snapshot: SNAPSHOT, tier: 'Dark' });
  const rows = docs.flatMap((d) => tokenRows(d.tokens || [])), lines = pageOnlyLines(rows.map((r) => ({ ...r, target: 't' }))).filter((l) => /reaction/.test(l));
  return !docs.some((d) => d.assertions.some((a) => /reaction/.test(a.prop + a.from))) && rows.length === 2 && rows.every((r) => r.unseen) && lines.length === 1 && /: A, F$/.test(lines[0])
    && JSON.stringify(unstated(docs, null).gaps.filter((g) => g.kind === 'reactions').map((g) => g.at)) === '["$root","A"]' && Object.keys(plan(docs).layers).length === 3;
})());
ok('a shader is said', said({ fills: [{ type: 'SHADER' }] }, 'background-color', /SHADER/));
// https://developers.figma.com/docs/plugins/api/VariableBindableTextField/: fontStyle, the face by its name
ok('a face bound by its name is its weight and its slant; a name that says no weight is said, never 400', (() => {
  const at = (name) => adapt({ ...T({ textStyle: 'S' }), sizing: 'HUG/HUG' }, { layers: { $root: '.r' } }, { snapshot: { ...SNAPSHOT, collections: { c: { modes: ['Dark'], values: { Dark: { Face: name } } } }, textStyles: [{ name: 'S', family: 'A', size: 10, weight: 400, bound: { fontStyle: { name: 'Face' } } }] }, tier: 'Dark' })[0].assertions, of = (n, p) => at(n).find((a) => a.prop === p);
  return of('Semi Bold Italic', 'font-weight').expected === '600' && of('Semi Bold Italic', 'font-style').expected === 'italic' && of('Bold', 'font-style').expected === 'normal' && of('Fancy', 'font-weight').kind === 'unresolved';
})());

// https://www.w3.org/TR/css-fonts-4/#feature-variation-precedence: an axis is what font-variation-settings says, else what
// font-weight, font-stretch and font-style set it to
// covers parity: css-font-variation
ok('a text\'s font axes are the page\'s, by font-variation-settings or by the property that sets each; an axis with no value is said', (() => {
  const page = (o) => ({ 'font-variation-settings': 'normal', 'font-weight': '400', 'font-stretch': '100%', 'font-style': 'normal', ...o }), P = 'font-variation-settings';
  const lit = (variationSettings) => T({ textStyle: 'literal', variationSettings });
  return meets(lit({ GRAD: 80 }), P, page({ [P]: '"GRAD" 80, "wght" 650' })) === true && meets(lit({ GRAD: 80 }), P, page()) === false && meets(lit({ GRAD: 80 }), P, page({ [P]: '"GRAD" 81' })) === false
    && meets(lit({ wght: 650, wdth: 75 }), P, page({ 'font-weight': '650', 'font-stretch': '75%' })) === true && meets(lit({ wght: 650, wdth: 75 }), P, page({ 'font-weight': '650' })) === false
    && meets(lit({ slnt: -10, ital: 0 }), P, page({ 'font-style': 'oblique 10deg' })) === true && meets(lit({ slnt: -10 }), P, page()) === false && meets(lit({ ital: 1 }), P, page({ 'font-style': 'italic' })) === true
    && meets(lit({ wght: 650 }), P, page({ 'font-weight': '650', [P]: '"wght" 400' })) === false
    && said(lit({ opsz: null, GRAD: 80 }), P, /opsz/) && meets(lit({ opsz: null, GRAD: 80 }), P, page({ [P]: '"GRAD" 80' })) === true && get(lit({}), P).length === 0;
})());
// covers parity: css-font-variation
ok('a styled text\'s own weight axis stands for its style\'s weight; one that repeats it adds nothing', (() => {
  const page = (w) => ({ 'font-variation-settings': 'normal', 'font-weight': w, 'font-stretch': '100%', 'font-style': 'normal' }), P = 'font-variation-settings';
  const rows = (variationSettings) => adapt({ name: 'F', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', ...T({ textStyle: 'Body', variationSettings }) }, { layers: { $root: '.root' } }, { snapshot: { ...SNAPSHOT, textStyles: [{ name: 'Body', family: 'Inter', size: 16, weight: 400, lineHeight: 1.5 }] }, tier: 'Dark' }).find((d) => d.layer === '$root').assertions;
  const own = rows({ wght: 650 }), same = rows({ wght: 400 }), axis = own.find((a) => a.prop === P), K = KINDS[axis && axis.kind];
  return !own.some((a) => a.prop === 'font-weight') && K.compare(axis.expected, K.read({ record: page('650'), assertion: axis }), axis, {}) && !K.compare(axis.expected, K.read({ record: page('400'), assertion: axis }), axis, {})
    && same.some((a) => a.prop === 'font-weight' && a.expected === '400') && !same.some((a) => a.prop === P);
})());
// What the page holds and the design cannot state is said (page-only.mjs). Values as getComputedStyle serialises them
// (CSSOM §resolved-values), and those after `=` as computedStyleMap() does (CSS Typed OM).
const FACTS = [
  // covers parity: css-border-style
  ['css-border-style', { 'border-top-style': 'double' }, { 'border-top-style': 'solid' }],
  // covers parity: css-per-side-color
  ['css-per-side-color', { 'border-top-color': 'rgb(255, 0, 0)', 'border-top-width': '1px', 'border-top-style': 'solid', 'border-left-color': 'rgb(0, 0, 255)', 'border-left-width': '1px', 'border-left-style': 'solid' },
    { 'border-top-color': 'rgb(255, 0, 0)', 'border-top-width': '1px', 'border-top-style': 'solid', 'border-left-color': 'rgb(0, 0, 255)', 'border-left-width': '0px', 'border-left-style': 'none' }],
  // covers parity: css-corner-shape-other
  ['css-corner-shape-other', { 'corner-shape': 'superellipse(0)' }, { 'corner-shape': 'superellipse(2)' }],
  // covers parity: css-filter-misc
  ['css-filter-misc', { filter: 'grayscale(1)' }, { filter: 'blur(4px)' }],
  // covers parity: css-white-space
  ['css-white-space', { 'white-space': 'nowrap' }, { 'white-space': 'normal', 'word-break': 'normal', hyphens: 'manual' }],
  // covers parity: css-z-index
  ['css-z-index', { 'z-index': '10' }, { 'z-index': 'auto' }],
  ['css-margin-auto', { '=margin-left': 'auto' }, { '=margin-left': '8px' }],
  // covers parity: css-flex-basis-shrink
  ['css-flex-basis-shrink', { 'flex-shrink': '0' }, { 'flex-shrink': '1', 'flex-basis': 'auto' }],
  ['css-intrinsic-keywords', { '=width': 'min-content' }, { '=width': '120px' }],
  ['css-percent-size', { '=width': '50%' }, { '=width': '100%' }],
  // covers parity: css-direction-reverse
  ['css-direction-reverse', { 'flex-direction': 'row-reverse' }, { 'flex-direction': 'row' }],
  // covers parity: css-order
  ['css-order', { order: '2' }, { order: '0' }],
  // covers parity: css-logical-direction
  ['css-logical-direction', { direction: 'rtl' }, { direction: 'ltr', 'writing-mode': 'horizontal-tb' }],
  // covers parity: css-grid-areas
  ['css-grid-areas', { 'grid-template-areas': '"a b"' }, { 'grid-template-areas': 'none' }],
  // covers parity: css-sticky
  ['css-sticky', { position: 'sticky' }, { position: 'relative' }],
  // covers parity: css-fixed
  ['css-fixed', { position: 'fixed' }, { position: 'absolute' }],
  // covers parity: css-repeating-gradient
  ['css-repeating-gradient', { 'background-image': 'repeating-linear-gradient(45deg, rgb(0, 0, 0) 0px, rgb(0, 0, 0) 4px)' }, { 'background-image': 'linear-gradient(45deg, rgb(0, 0, 0) 0%, rgb(9, 9, 9) 100%)' }],
  // covers parity: css-cursor
  ['css-cursor', { cursor: 'pointer' }, { cursor: 'auto' }],
  // covers parity: css-font-variation
  ['css-font-variation', { 'font-variation-settings': '"GRAD" 80' }, { 'font-variation-settings': 'normal', 'font-optical-sizing': 'auto' }],
  // covers parity: css-anchor
  ['css-anchor', { 'position-anchor': '--menu' }, { 'position-anchor': 'none' }],
  // covers parity: css-decoration-double-dashed
  ['css-decoration-double-dashed', { 'text-decoration-style': 'dashed' }, { 'text-decoration-style': 'wavy' }],
  // covers parity: css-transition
  ['css-transition', { 'transition-duration': '0.2s, 0s' }, { 'transition-duration': '0s, 0s', 'animation-name': 'none' }],
  ['fill-visible', { 'background-color': 'rgb(255, 0, 0)' }, { 'background-color': 'rgba(0, 0, 0, 0)' }],
];
const facts = (values, node = {}) => {
  const docs = adapt({ name: 'F', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', opacity: 1, clipsContent: false, ...node }, { layers: { $root: '.root' } }, { snapshot: SNAPSHOT, tier: 'Dark' });
  return diff(docs.map((d) => ({ ...d, assertions: d.assertions.filter((a) => a.prop === 'position') })), { $root: { position: values.position, '-page-only': values } }).filter((r) => r.kind !== 'vacuous');
};
for (const [id, holds, not] of FACTS) {
  ok(`${id}: the page's is said by name, never a difference; one that holds none says nothing`, (() => {
    const at = facts(holds), row = at[0] || {}, lines = pageOnlyLines(at.map((r) => ({ ...r, target: 'button' }))).join('\n');
    return at.length === 1 && row.kind === 'pageOnly' && row.id === id && row.detail && lines.includes(Object.values(holds)[0]) && lines.includes('button $root') && !facts(not).length && Object.keys(holds).every((p) => ASKED.includes(p));
  })());
}
// What a computed value has lost (CSSOM §resolved-values: an absolute length, var() substituted): the run says the form is
// not seen, and what it came to is compared as any other. [id, words, the design, the property, what the page came to, what it did not]
const PX = [{ layout: 'HORIZONTAL', pad: [8, 0, 0, 0] }, 'padding-top', '8px', '9px'], INK = [{ fills: ['#ff0000'] }, 'background-color', 'rgb(255, 0, 0)', 'rgb(0, 0, 255)'];
for (const [id, words, node, prop, came, not] of [
  // covers parity: css-container-query
  ['css-container-query', /rule of the sheet, which is not read/, ...PX],
  // covers parity: css-relative-units
  ['css-relative-units', /pixels they came to.*unit is not seen/, ...PX],
  // covers parity: css-fluid-type
  ['css-fluid-type', /pixels it came to at the width measured.*clamp\(\) is not seen/, T({ textStyle: 'S' }), 'font-size', '10px', '12px'],
  // covers parity: css-calc-tokens
  ['css-calc-tokens', /var\(\) is substituted/, ...PX],
  // covers parity: css-property-registered
  ['css-property-registered', /declaration of the sheet, which is not read/, ...INK],
  // covers parity: css-has
  ['css-has', /selector of the sheet, which is not read/, ...INK],
  // covers parity: css-pseudo-elements
  ['css-pseudo-elements', /one no layer is mapped to is not seen/, ...INK],
]) {
  ok(`${id}: the run says its form is not seen, and what it came to is compared`, (() => {
    const [doc] = adapt({ name: 'F', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', ...node }, { layers: { $root: '.root::before' } }, { snapshot: { ...SNAPSHOT, textStyles: [{ name: 'S', family: 'A', size: 10, weight: 400 }] }, tier: 'Dark' });
    const css = cssSaid(CSS_ONLY.find((c) => c.id === id)), line = pageOnlyLines([]).find((l) => l.startsWith(`  ${css} (`)) || '';
    return words.test(line) && kinds(doc, prop, { $root: { [prop]: came } }) === 'match' && kinds(doc, prop, { $root: { [prop]: not } }) === 'differs'
      && plan([doc]).layers.$root.selector === '.root::before';
  })());
}
ok('what another comparison holds is not listed as unseen', !pageOnlyLines([]).some((l) => /focus ring|accessibility leg/.test(l)));
// https://developers.figma.com/docs/plugins/api/Paint/: visible, a paint switched off and kept; the walk's hiddenFills
// covers parity: fill-visible
ok('a fill the design switched off is told from none, by its paint; one beside a fill that shows says nothing', (() => {
  const red = { 'background-color': 'rgb(255, 0, 0)' }, at = (node) => facts(red, node).map((r) => r.detail).join();
  return /switched off: #00ff00$/.test(at({ hiddenFills: [{ at: 0, paint: '#00ff00' }] })) && /switched off: IMAGE$/.test(at({ hiddenFills: [{ at: 0, paint: { type: 'IMAGE' } }] })) && /records none switched off/.test(at({}))
    && at({ fills: ['#ff0000'], hiddenFills: [{ at: 1, paint: '#00ff00' }] }) === '' && ['hiddenFills', 'at', 'paint'].every((k) => SPEC_KEYS[k]);
})());
// https://developers.figma.com/docs/plugins/api/Variable/: codeSyntax, by platform; TIMING a number of seconds and EASING an
// object, as the walk records them (`types`); https://www.w3.org/TR/css-easing-1/#cubic-bezier-easing-functions
const curve = (x1, y1, x2, y2) => ({ type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1, y1, x2, y2 } });
const token = (values, page, { types = {}, codeSyntax = {} }) => {
  const snapshot = { ...SNAPSHOT, collections: { Motion: { modes: ['Dark'], values: { Dark: values }, types, codeSyntax } } };
  const docs = adapt({ name: 'F', type: 'FRAME', w: 1, h: 1, sizing: 'FIXED/FIXED' }, { layers: { $root: '.r' } }, { snapshot, tier: 'Dark', tokens: true });
  const asked = plan(docs).layers.$root.pageOnly, r = diff(docs.map((d) => ({ ...d, assertions: [] })), { $root: { '-page-only': page } }).filter((x) => x.kind !== 'vacuous');
  return { r, kinds: r.map((x) => x.kind).join(), asked, lines: pageOnlyLines(r.filter((x) => x.kind === 'pageOnly').map((x) => ({ ...x, target: 'button' }))).join('\n') };
};
ok('a time variable whose value the snapshot does not settle is said with why, never as a value two collections differ on', (() => {
  const Motion = { modes: ['Value'], values: { Value: { Fast: 0.1 } }, types: { Fast: 'TIMING' }, alias: { Value: { Fast: 'Slow' } }, aliasTo: { Value: { Fast: { id: 'v', collection: 'Brand', collectionId: 'C:Brand', modes: 2, further: [] } } } };
  const docs = adapt({ name: 'F', type: 'FRAME', w: 1, h: 1, sizing: 'FIXED/FIXED' }, { layers: { $root: '.r' } }, { snapshot: { ...SNAPSHOT, collections: { Motion } }, tier: 'Dark', tokens: true });
  return JSON.stringify(diff(docs.map((d) => ({ ...d, assertions: [] })), { $root: { '-page-only': {} } })).includes('its value is not known: Fast, which aliases Slow, whose collection (Brand)');
})());
// covers parity: var-easing-timing
ok('a time variable is its seconds on the page and an easing its curve, in any spelling CSS gives them; what no one curve states is said', (() => {
  const time = (v) => token({ 'Fast': 0.1 }, { '--fast': v }, { types: { Fast: 'TIMING' } }), ease = (value, v) => token({ Out: value }, v ? { '--out': v } : {}, { types: { Out: 'EASING' } });
  return time('100ms').kinds === 'match' && time('.1s').kinds === 'match' && time('200ms').kinds === 'differs' && time('100ms').asked.includes('--fast')
    && ease(curve(0, 0, 0.58, 1), 'ease-out').kinds === 'match' && ease(curve(0, 0, 0.58, 1), 'cubic-bezier(0, 0, .58, 1)').kinds === 'match' && ease(curve(0, 0, 0.58, 1), 'ease-in').kinds === 'differs'
    && /Out/.test(ease({ type: 'CUSTOM_SPRING', easingFunctionSpring: { bounce: 0.2 } }, 'ease').lines) && /writes --fast as calc/.test(time('calc(1s / 10)').lines) && /no custom property for it/.test(ease(curve(0, 0, 1, 1), '').lines);
})());
// https://developers.figma.com/docs/plugins/api/Variable/ (VariableValue): a preset reads back with its curve, LINEAR's 0, 0, 1, 1
// (read in Figma, 2026-12-23); one stored without it states none. Each CSS keyword's curve, and no other's: css-easing-1
ok('each CSS keyword is the curve its spec gives it and no other; a preset the design holds without its curve is said, never given one', (() => {
  const SPEC = { ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1], linear: [0, 0, 1, 1] };
  const at = (value, v) => token({ Out: value }, { '--out': v }, { types: { Out: 'EASING' } });
  return Object.entries(SPEC).every(([k, c]) => Object.keys(SPEC).every((w) => at(curve(...c), w).kinds === (w === k ? 'match' : 'differs')))
    && ['LINEAR', 'EASE_IN'].every((type) => { const r = at({ type }, 'linear'); return r.kinds === 'pageOnly' && /preset recorded without its curve/.test(r.lines); })
    && at({ ...curve(0, 0, 1, 1), type: 'LINEAR' }, 'linear').kinds === 'match';
})());
// toolkit-standard §D 0, principle B: the order a store lists variables, or a probe lists what it read, says nothing
ok('the same readings and design give the same rows and lines, byte for byte, twice and in either order', (() => {
  const flip = (o) => Object.fromEntries(Object.entries(o).reverse());
  const values = { Fast: 0.1, Out: curve(0, 0, 0.58, 1), Ink: '#112233', Gone: 0.4 }, types = { Fast: 'TIMING', Out: 'EASING', Gone: 'TIMING' }, codeSyntax = { Ink: { WEB: 'var(--ink-strong)' }, Fast: { WEB: '--fast' } };
  const page = { '--fast': '200ms', '--out': 'ease-out', '--ink': '#112233', cursor: 'pointer', 'z-index': '3', position: 'fixed' };
  const say = (f) => { const x = token(f(values), f(page), { types: f(types), codeSyntax: f(codeSyntax) }); return JSON.stringify([x.r, x.asked, x.lines]); };
  const once = say((o) => o), rows = token(values, page, { types, codeSyntax }).r.filter((r) => r.kind === 'pageOnly').map((r) => ({ ...r, target: 'button' }));
  return once === say((o) => o) && once === say(flip) && /differs/.test(once) && /pageOnly/.test(once) && rows.length > 2 && pageOnlyLines(rows).join() === pageOnlyLines([...rows].reverse()).join();
})());
// https://developers.figma.com/docs/plugins/api/properties/nodes-name/; https://www.w3.org/TR/css-variables-1/#defining-variables
// (a swap states the two names one part: derive.cjs pairing). `to` the hover's name, `page` what the sheet states there
const nameAt = (to, page, { state = 'hover' } = {}) => {
  const v = (name, k) => ({ name, type: 'COMPONENT', w: 50, h: 20, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', children: [{ name: k, type: 'INSTANCE', instanceOf: 'Glyph', instanceOfKey: 'g', w: 10, h: 10, sizing: 'FIXED/FIXED' }] });
  const spec = { name: 'Box', props: { State: ['Default', 'Hover'], Icon: 'INSTANCE_SWAP' }, links: { Icon: { kind: 'mainComponent', layers: [['Mark'], ...(to === 'Mark' ? [] : [[to]])] } }, variants: [v('State=Default', 'Mark'), v('State=Hover', to)] };
  const rendered = new Map([['State=Default', { pseudo: null }], ['State=Hover', { pseudo: 'hover' }]]), layer = state ? to : 'Mark', key = '--figma-name-mark';
  const docs = adapt(spec.variants[state ? 1 : 0], { layers: { [layer]: '.m' } }, { snapshot: SNAPSHOT, tier: 'Dark', names: partNames(spec, state ? 'State=Hover' : 'State=Default', rendered) });
  const r = diff(docs.map((d) => ({ ...d, assertions: [] })), { [layer]: { '-page-only': page === null ? {} : { [key]: page } } }).filter((x) => x.kind !== 'vacuous');
  return { kinds: r.map((x) => x.kind).join(), asks: plan(docs).layers[layer].pageOnly.includes(key), lines: pageOnlyLines(r.filter((x) => x.kind === 'pageOnly').map((x) => ({ ...x, target: 'box' }))).join('\n') };
};
// covers parity: pointer-name
ok('a layer the hover variant renames is held to the name the page states there; none stated is said; one that keeps its name says nothing', (() => {
  const said = nameAt('Mark (Beta)', null);
  return nameAt('Mark (Beta)', '"Mark (Beta)"').kinds === 'match' && nameAt('Mark (Beta)', '"Mark"').kinds === 'differs' && nameAt('Mark (Beta)', '"\\4d ark (Beta)"').kinds === 'match'
    && said.asks && said.kinds === 'pageOnly' && /renames the layer there and the page states no name for it\): Mark \(Beta\)/.test(said.lines)
    && nameAt('Mark', null).kinds === '' && !nameAt('Mark (Beta)', '"x"', { state: null }).asks && nameAt('Mark (Beta)', '"x"', { state: null }).kinds === '';
})());
// covers parity: var-code-syntax
ok('the name a variable gives code for the web is the custom property the page defines; another is a difference, none is said', (() => {
  const at = (WEB, page) => token({ Ink: '#112233' }, page, { codeSyntax: { Ink: { WEB } } });
  return at('var(--ink-strong)', { '--ink-strong': '#112233' }).kinds === 'match' && at('var(--ink-strong)', { '--ink': '#112233' }).kinds === 'differs' && at('--ink-strong', { '--ink-strong': '#112233' }).kinds === 'match'
    && /var\(\) a rule was written with is not read/.test(at('var(--ink-strong)', {}).lines) && /names no custom property/.test(at('$ink', { '--ink': '#112233' }).lines);
})());
ok('a design with neither asks the page nothing more', token({ Ink: '#112233' }, {}, {}).asked === ASKED);
ok('every css-only cell is read or says why not, never both', CSS_ONLY.length > 0 && CSS_ONLY.every((c) => { const p = plan([{ layer: 'X', selector: '.x', status: 'measure', assertions: [] }]).layers.X; return p.pageOnly === ASKED && (Object.hasOwn(UNREAD, c.id) ? UNREAD[c.id].length > 0 : true); }) && Object.keys(UNREAD).every((id) => CSS_ONLY.some((c) => c.id === id)));
ok('a layer the design holds while its frame scrolls is compared, and then not said besides', facts({ position: 'fixed' }, { scrollBehavior: 'FIXED' })[0].kind === 'match' && facts({ position: 'static' }, { scrollBehavior: 'FIXED' })[0].kind === 'differs' && facts({ position: 'fixed' }, { scrollBehavior: 'FIXED' }).length === 1);
ok('a layer with a fill is compared, its page\'s never said beside it', !facts({ 'background-color': 'rgb(255, 0, 0)' }, { fills: ['#ff0000'] }).length);
// covers parity: grid-auto-tracks
ok('a grid that adds its own rows is said, their size being nowhere in the stored layer', said({ layout: 'GRID', grid: { rows: 1, cols: 2, gridAutoTracks: 'ROWS' } }, 'grid-auto-rows', /adds rows/));
// covers parity: slot
ok('a slot is measured as the box it is', (() => {
  const doc = among({}, [{ name: 'S', type: 'SLOT', fills: ['#ff0000'] }], 'S');
  return kinds(doc, 'background-color', { S: { 'background-color': 'rgb(255, 0, 0)' } }) === 'match' && kinds(doc, 'background-color', { S: { 'background-color': 'rgb(0, 0, 255)' } }) === 'differs';
})());
const MODES = { ...SNAPSHOT, collections: { c: { modes: ['Dark', 'Light'], values: { Dark: { Fill: '#ff0000', Shown: false }, Light: { Fill: '#0000ff', Shown: true } } } } };
const inMode = (tier, kid) => adapt({ name: 'P', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', children: [{ type: 'FRAME', name: 'K', sizing: 'FIXED/FIXED', w: 10, h: 10, ...kid }] }, { layers: { K: '.k' } }, { snapshot: MODES, tier }).find((d) => d.layer === 'K');
// covers parity: var-alias
ok('a fill bound to a variable that names another is the colour it comes to in the mode measured', ['Dark', 'Light'].every((t) => kinds(inMode(t, { fills: ['Fill'] }), 'background-color', { K: { 'background-color': t === 'Dark' ? 'rgb(255, 0, 0)' : 'rgb(0, 0, 255)' } }) === 'match') && kinds(inMode('Light', { fills: ['Fill'] }), 'background-color', { K: { 'background-color': 'rgb(255, 0, 0)' } }) === 'differs');
// covers parity: var-boolean
ok('a layer whose visibility a variable turns off is absent in that mode alone', inMode('Dark', { bindings: { visible: 'Shown' } }).status === 'absent' && inMode('Light', { bindings: { visible: 'Shown' } }).status === 'measure');
// (2026-12-23: a visibility two collections hold at different values was unread and the layer measured as shown, nothing said)
{ const two = { ...SNAPSHOT, collections: { a: { modes: ['Dark'], values: { Dark: { On: true } } }, b: { modes: ['Dark'], values: { Dark: { On: false } } } } };
  const at = (more) => adapt({ name: 'F', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', fills: [], bindings: { visible: 'On' }, ...more }, { layers: { $root: '.r' } }, { snapshot: two, tier: 'Dark' })[0];
  const lost = at({}), said = (d) => d.assertions.filter((a) => a.prop === '-present' && a.kind === 'unresolved');
  ok('a visibility two collections hold is read in the one its layer binds it in, and said unread where none is recorded', at({ collections: { On: 'b' } }).status === 'absent' && at({ collections: { On: 'a' } }).status === 'measure' && !said(at({ collections: { On: 'a' } })).length
    && lost.status === 'measure' && said(lost).length === 1 && said(lost)[0].kind === 'unresolved' && /a and b each hold/.test(said(lost)[0].from), JSON.stringify(lost)); }
// covers parity: css-semantics
ok('an element of another role than the control\'s is said by the accessibility leg', (() => {
  const as = (role) => judgeRoles({ nodes: [{ path: 'button:nth-of-type(1)', role, name: 'Save', text: 'Save', states: {}, focusable: true }], tab: [{ path: 'button:nth-of-type(1)' }], axe: [] }, blocks().button);
  return !as('button').length && as('link').some((r) => r.rule === 'missing' && /none of button/.test(r.detail));
})());

ok('every key the whole-design walk writes on a layer is read or says why not', ['overflowDirection', 'numberOfFixedChildren', 'reactions', 'trigger', 'actions', 'styledTextSegments', 'fontWeight', 'imageTransform', 'scalingFactor', 'filters', 'scaleMode', 'tileType', 'spacing', 'horizontalAlignment',
  'noiseType', 'noiseSize', 'density', 'clipToShape', 'lightIntensity', 'lightAngle', 'refraction', 'depth', 'dispersion', 'secondaryColor', 'startRadius', 'startOffset', 'endOffset'].every((k) => SPEC_KEYS[k] && (SPEC_KEYS[k].rule || REASONS.includes(SPEC_KEYS[k].why.because))));
// toolkit-standard §D 0, principle B
ok('the same design read twice gives the same assertions, and is left as it was', (() => {
  const node = { ...edge('#ff0000', '#0000ff'), ...image({ scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 0.5, 0.5]] }), ...shadow({ bound: { blur: { name: 'Shadow/blur' } } }), overflowDirection: 'BOTH', blendMode: 'NORMAL' };
  const before = JSON.stringify(node);
  return JSON.stringify(run(node)) === JSON.stringify(run(node)) && JSON.stringify(node) === before;
})());
// https://www.w3.org/TR/css-backgrounds-3/#background-image: a background layer is an image; a video is an element of its own
// covers parity: fill-video
ok('a video fill is said by its type, however it fits', ['FILL', 'FIT', 'CROP', 'TILE'].every((scaleMode) => said({ fills: [{ type: 'VIDEO', scaleMode }] }, 'background-color', /a VIDEO paint/)));
// https://www.w3.org/TR/SVG2/painting.html#StrokeProperties: how a path's line ends and turns; a CSS border has neither
const path = (o) => ({ type: 'VECTOR', ...edge('#ff0000'), ...o }), css = (p, v) => ({ [p]: v });
// covers parity: stroke-cap
ok('a path\'s cap is its stroke-linecap; an arrow, and a border\'s end, are said', meets(path({ strokeCap: 'ROUND' }), 'stroke-linecap', css('stroke-linecap', 'round')) === true && meets(path({ strokeCap: 'ROUND' }), 'stroke-linecap', css('stroke-linecap', 'butt')) === false
  && meets(path({ strokeCap: 'SQUARE' }), 'stroke-linecap', css('stroke-linecap', 'square')) === true && said(path({ strokeCap: 'ARROW_LINES' }), 'stroke-linecap', /ARROW_LINES/)
  && said({ ...path({ strokeCap: 'ROUND' }), h: 0 }, 'stroke-linecap', /border/) && said({ ...edge('#ff0000'), dashed: [4, 4], strokeCap: 'ROUND' }, 'stroke-linecap', /border/)
  && get(path({}), 'stroke-linecap').length === 0 && get({ ...edge('#ff0000'), strokeCap: 'ROUND' }, 'stroke-linecap').length === 0);
// covers parity: stroke-join
ok('a path\'s join is its stroke-linejoin; corners that differ, and a box cut outside its edge, are said', ['ROUND', 'BEVEL'].every((j) => meets(path({ strokeJoin: j }), 'stroke-linejoin', css('stroke-linejoin', j.toLowerCase())) === true && meets(path({ strokeJoin: j }), 'stroke-linejoin', css('stroke-linejoin', 'miter')) === false)
  && said(path({ strokeJoin: 'MIXED' }), 'stroke-linejoin', /MIXED/) && said({ ...edge('#ff0000'), strokeAlign: 'OUTSIDE', strokeJoin: 'BEVEL' }, 'stroke-linejoin', /box/)
  && get({ ...edge('#ff0000'), strokeAlign: 'INSIDE', strokeJoin: 'BEVEL' }, 'stroke-linejoin').length === 0 && get({ ...edge('#ff0000'), strokeAlign: 'OUTSIDE', radius: 8, strokeJoin: 'BEVEL' }, 'stroke-linejoin').length === 0);
// https://developers.figma.com/docs/plugins/api/properties/VectorNode-strokemiterlimit/: "the same as the SVG miter limit", a ratio and never REST's angle
// covers parity: stroke-miter
ok('a path\'s miter limit is its stroke-miterlimit, a ratio', meets(path({ strokeMiterLimit: 10 }), 'stroke-miterlimit', css('stroke-miterlimit', '10')) === true && meets(path({ strokeMiterLimit: 10 }), 'stroke-miterlimit', css('stroke-miterlimit', '4')) === false
  && get(path({ strokeMiterLimit: 10, strokeJoin: 'ROUND' }), 'stroke-miterlimit').length === 0 && get(path({}), 'stroke-miterlimit').length === 0);
// https://www.w3.org/TR/css-backgrounds-3/#box-shadow: a shadow layer is lengths and a colour, no blend mode
// covers parity: shadow-blend
ok('a blended shadow is said, never compared as a plain one', ['FRAME', 'TEXT', 'VECTOR'].every((type) => {
  const at = (blendMode) => run({ type, ...shadow({ blendMode, spread: 0 }) }).filter((a) => /shadow|filter/.test(a.prop));
  return at('MULTIPLY').length === 1 && at('MULTIPLY')[0].kind === 'unresolved' && /MULTIPLY/.test(at('MULTIPLY')[0].from) && at('NORMAL').length === 1 && at('NORMAL')[0].kind !== 'unresolved' && JSON.stringify(at('NORMAL')) === JSON.stringify(at(undefined));
}));
// https://developers.figma.com/docs/plugins/api/VariableValue/: a colour of another variable's colour and an opacity, each part stored by its variable's name and collection (code.js composedOf)
{
  const c = (values, more) => ({ modes: ['Dark'], values: { Dark: values }, ...more }), of = colourPart;
  const twin = { 'Base (remote)': c({ Ink: '#00ff00' }, { remote: true }) };
  const by = (Soft, more = {}, plugin = '0.148.1') => adapt({ name: 'F', type: 'FRAME', w: 100, h: 50, sizing: 'FIXED/FIXED', fills: ['Soft'] }, { layers: { $root: '.r' } }, { snapshot: { ...SNAPSHOT, _meta: { components: [], plugin }, collections: { A: c({ Soft }), Base: c({ Ink: '#112233', Half: 50, Glass: '#11223380' }), ...more } }, tier: 'Dark' })[0].assertions.filter((a) => a.prop === 'background-color');
  const drawn = (a, want) => a.length === 1 && a[0].kind !== 'unresolved' && JSON.stringify(a[0]).includes(want), gap = (a, why) => a.length === 1 && a[0].kind === 'unresolved' && /^Soft, a colour composed/.test(a[0].from) && why.test(a[0].from);
  // covers parity: var-composed-color
  ok('a composed colour is its colour at its opacity, each part its value or the variable it names', drawn(by({ color: of('Ink', 'Base'), opacity: 40 }), 'rgba(17, 34, 51, 0.4)') && drawn(by({ color: 'rgb(255 0 0)', opacity: of('Half', 'Base') }), 'rgba(255, 0, 0, 0.5)'));
  ok('…the variable of the collection stated, where another library\'s has its name; a plain name an older snapshot gives both is said', drawn(by({ color: of('Ink', 'Base (remote)'), opacity: 40 }, twin), 'rgba(0, 255, 0, 0.4)') && drawn(by({ color: of('Ink', 'Base'), opacity: 40 }, twin), 'rgba(17, 34, 51, 0.4)') && gap(by({ color: of('Ink', 'Base'), opacity: 40 }, twin, '0.148.0'), /both hold/));
  ok('…and a part with no name, none found or a colour with an alpha of its own is said, never drawn by half', gap(by({ color: { type: 'VARIABLE_ALIAS', id: 'VariableID:1:2' }, opacity: 50 }), /VariableID:1:2/) && gap(by({ color: of('VariableID:1:2'), opacity: 50 }), /VariableID:1:2/) && gap(by({ color: of('Nope', 'Base'), opacity: 50 }), /Nope/) && gap(by({ color: of('Glass', 'Base'), opacity: 50 }), /opaque/));
}
// a style's bound size and a shadow's bound blur are their own variable's, told by its key or its stated collection, where another library's has its name
{
  const c = (v, k, more) => ({ modes: ['Dark'], values: { Dark: { Step: v } }, keys: { Step: k }, ...more }), cols = { Base: c(16, 'kn'), 'Base (remote)': c(20, 'kf', { remote: true }) };
  const by = (b, plugin = '0.148.2') => { const at = { layers: { $root: '.r' } }, snapshot = { ...SNAPSHOT, _meta: { components: [], plugin }, collections: cols, textStyles: [{ name: 'Body', family: 'Inter', weight: 'Regular', size: 9, lineHeight: 1.5, bound: { fontSize: b } }], effects: [{ name: 'Lift', layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 9, spread: 0, color: '#000000', bound: { blur: b } }] }] };
    const of = (node, prop) => adapt({ name: 'F', w: 100, h: 50, sizing: 'FIXED/FIXED', ...node }, at, { snapshot, tier: 'Dark', typeTier: 'Dark' })[0].assertions.filter((a) => a.prop === prop).map((a) => (a.kind === 'unresolved' ? `? ${a.from}` : a.expected)).join();
    return [of({ type: 'TEXT', text: 'Hi', textStyle: 'Body' }, 'font-size'), of({ type: 'FRAME', effect: 'Lift' }, 'box-shadow')]; };
  const is = (r, n) => r[0] === `${n}px` && r[1].includes(` ${n}px `), lost = (r) => r.every((x) => /^\? .*retake/.test(x));
  const got = [by(b('Base (remote)', 'kf')), by(b('Base', 'kf'), '0.148.1'), by(b('Base', 'kn'), '0.148.1'), by(b('Base'), '0.134.0')];
  ok('a style\'s bound value is its own variable\'s, where two collections hold its name; one an older snapshot does not tell apart is said', is(got[0], 20) && is(got[1], 20) && is(got[2], 16) && lost(got[3]));
}
// ---- grids, decorations, effects by what draws them, and the facts of snapshot 0.145.0 ------------------------------
{
  const T = (o) => ({ name: 'L', type: 'TEXT', w: 80, h: 40, sizing: 'FIXED/FIXED', ...o });
  const kid = (o) => ({ name: 'L', type: 'FRAME', w: 40, h: 20, sizing: 'FIXED/FIXED', ...o });
  const wide = (o) => F({ w: 200, h: 200, sizing: 'FIXED/FIXED', layout: 'HORIZONTAL', align: 'MIN/MIN', children: [kid({ name: 'A' }), kid({})], ...o });
  const at = (tree, ctx = {}) => of(tree, ctx, 'L', { L: '.l' });
  const PULL = { snapshot: { ...DESIGN, collections: { c: { modes: ['Dark'], values: { Dark: { 'Space/pull': -6 } } } } } };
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
  // https://www.w3.org/TR/css-grid-1/#auto-tracks, #grid-auto-flow-property
  // covers parity: grid-track-sizes
  ok('rows the page\'s content makes are held to the size the sheet gives them, the written ones as written, whatever their count; columns are counted as before, and a count the template does not tell is said', (() => {
    const HUG = { type: 'HUG' }, at = (expected, list, made, axis = 'row') => { const prop = `grid-template-${axis}s`;
      return diff([{ layer: 'X', selector: '.x', assertions: [{ kind: 'tracks', prop, expected, from: 'rowSizes' }] }], { X: { [prop]: list, '-tracks': made && { [axis]: { written: 0, auto: ['auto'], grows: true, before: false, empty: 0, ...made } } } })[0].kind; };
    return at([HUG, HUG], '20px 30px 20px', {}) === 'match' && at([HUG, HUG, HUG], '20px', {}) === 'match' && at([px(40), HUG], '40px 9px 9px', { written: 1 }) === 'match' && at([px(40), HUG], '44px 9px 9px', { written: 1 }) === 'differs'
      && at([HUG, HUG], '40px 40px 40px', { auto: ['40px'] }) === 'differs' && at([px(40), px(40)], '40px 40px 40px', { auto: ['40px'] }) === 'match' && at([px(40), px(30)], '40px 40px 40px', { auto: ['40px'] }) === 'differs'
      && at([HUG], '9px 9px', { written: 2 }) === 'differs' && at([HUG, HUG], '9px 9px 9px', { grows: false }, 'column') === 'differs'
      && at([HUG, HUG], '9px 9px 0px 9px', { empty: 1 }) === 'differs' && [null, { written: null }, { before: true }, { empty: null }, { empty: undefined }].every((m) => at([HUG, HUG], '9px 9px 9px', m) === 'unresolved') && at([HUG, { type: 'FLEX', value: 1 }], '9px 9px 9px', {}) === 'unresolved';
  })());
  // https://www.w3.org/TR/css-grid-1/#line-placement: lines count from 1; Figma's anchors from 0
  // covers parity: grid-child-span grid-child-anchor grid-child-align fill-in-grid
  // covers probe: grid-row-end grid-column-end
  const cellAt = (own, grid = {}, box = [0, 0, 338, 40]) => {
    const boxed = (at, st, more) => ({ st: { position: 'static', transform: 'none', justifySelf: 'auto', alignSelf: 'auto', gridRowStart: 'auto', gridRowEnd: 'auto', gridColumnStart: 'auto', gridColumnEnd: 'auto', ...st }, ...laidAt(...at), ...more });
    const el = boxed(box, own), up = boxed([0, 0, 692, 88], { display: 'grid', gridTemplateColumns: '338px 338px', gridTemplateRows: '40px 40px', columnGap: '16px', rowGap: '8px', justifyItems: 'normal', alignItems: 'normal', direction: 'ltr', ...grid }, { children: [el], scrollLeft: 0, scrollTop: 0 });
    el.parentElement = up;
    return { '-cell': gridCell(el, (x) => x.st) };
  };
  ok('a layer in a grid is its lines, its span and its place in the cell; one that fills is stretched', (() => {
    const g = (o) => at(F({ layout: 'GRID', grid: { columns: 3, rows: 2 }, children: [kid({ cell: { row: 1, column: 0, rowSpan: 1, columnSpan: 2, alignX: 'CENTER', alignY: 'MAX' }, ...o })] }));
    const a = g({}), line = (prop, start, end) => is('gridLine', a[prop], KINDS.gridLine.read({ record: cellAt({ [prop === 'grid-row-start' ? 'gridRowStart' : 'gridColumnStart']: start, [prop === 'grid-row-start' ? 'gridRowEnd' : 'gridColumnEnd']: end }), assertion: { prop } }));
    return line('grid-column-start', '1', 'span 2') && line('grid-column-start', '1', '3') && !line('grid-column-start', '1', 'auto') && !line('grid-column-start', '2', 'span 2') && line('grid-row-start', '2', 'auto')
      && a['justify-self'] === 'center' && a['align-self'] === 'end' && g({ sizing: 'FILL/FIXED' })['justify-self'] === 'stretch' && is('selfAlign', 'stretch', 'normal') && !is('selfAlign', 'stretch', 'center') && is('selfAlign', 'end', 'flex-end');
  })());
  ok('a layer the browser places in a grid is held to the line its box lands on, from the side its direction starts at; at no line\'s edge, or in no grid, it is said', (() => {
    const tree = (row, column) => F({ layout: 'GRID', grid: { columns: 2, rows: 2 }, children: [kid({ cell: { row, column, rowSpan: 1, columnSpan: 1 } })] });
    const at2 = (row, column, record) => { const d = adapt(tree(row, column), { layers: { L: '.l' } }, { snapshot: DESIGN, tier: 'Dark' }).find((x) => x.layer === 'L'); return diff([{ ...d, assertions: d.assertions.filter((a) => /^grid-/.test(a.prop)) }], { L: record }).map((r) => r.kind).join(); };
    const second = [354, 0, 338, 40];
    return at2(0, 1, cellAt({}, {}, second)) === 'match,match' && at2(0, 0, cellAt({}, {}, second)) === 'match,differs' && at2(0, 0, cellAt({}, { direction: 'rtl' }, second)) === 'match,match'
      && at2(1, 1, cellAt({}, {}, [354, 48, 338, 40])) === 'match,match' && at2(0, 0, cellAt({ gridColumnStart: '1' }, {}, second)) === 'match,match'
      && at2(0, 1, cellAt({}, {}, [300, 0, 338, 40])) === 'match,unresolved' && at2(0, 1, cellAt({}, { display: 'flex' }, second)) === 'unresolved,unresolved' && at2(0, 1, {}) === 'unresolved,unresolved';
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
passed();
