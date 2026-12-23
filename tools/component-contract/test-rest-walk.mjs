#!/usr/bin/env node
/*
 * node tools/component-contract/test-rest-walk.mjs — the snapshot plugin's walk over REST JSON (rest-walk.mjs), offline: a
 * set of two variants read from a hand-made REST answer gives the walk's own shape, and each fact REST cannot give refuses
 * the reading with it said, never guessed. The exactness against stored walks of real drawings is compare-rest-walk.mjs's.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { walkRest, restFigma, variablesOf } from './rest-walk.mjs';
import { readOverRest, readSet, readDrawn, saidOf } from './rest-read.mjs';
import { differences, oneSided, rowLine } from './compare-rest-walk.mjs';
import { packWalked } from './to-figma.mjs';
import { NS } from './cloud-draw.mjs';

let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };

const tokens = { collections: { Spacing: { modes: ['Default'], defaultMode: 'Default', keys: { 'Spacing/8': 'k8' }, values: { Default: { 'Spacing/8': '8' } }, alias: {} },
  Colour: { modes: ['Light'], defaultMode: 'Light', keys: { 'Colour/Clear': 'kc', 'Colour/Ink': 'ki' }, values: { Light: { 'Colour/Clear': 'rgb(0 0 0 / 0)', 'Colour/Ink': '#111111' } }, alias: {} } } };
// what REST gives on every layer, with no default stated for it
const laid = { blendMode: 'PASS_THROUGH', constraints: { horizontal: 'LEFT', vertical: 'TOP' } };
const box = (id, name, extra = {}) => ({ id, name, type: 'COMPONENT', layoutMode: 'HORIZONTAL', layoutWrap: 'NO_WRAP', paddingLeft: 8, paddingRight: 8, itemSpacing: 4, size: { x: 40, y: 20 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [],
  boundVariables: { paddingLeft: { type: 'VARIABLE_ALIAS', id: 'VariableID:k8/1:1' } }, children: [
    { id: `${id}:t`, name: 'Label', type: 'TEXT', characters: 'Hi', size: { x: 10, y: 12 }, ...laid, relativeTransform: [[1, 0, 8], [0, 1, 4]], fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:ki/2:2' } } }], style: { fontFamily: 'Inter', fontStyle: 'Medium', fontWeight: 500, fontSize: 12, textAlignHorizontal: 'LEFT', lineHeightUnit: 'INTRINSIC_%', letterSpacing: 0 }, styles: { text: 'S:1' } }], ...extra });
const set = (children, defs = { Size: { type: 'VARIANT', defaultValue: 'sm', variantOptions: ['sm'] } }) => ({ id: '9:1', name: 'Tag', type: 'COMPONENT_SET', componentPropertyDefinitions: defs, size: { x: 40, y: 20 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [], children });
const read = (doc, extra = {}) => walkRest({ doc, components: { '9:2': { key: 'ck', name: 'Size=sm' } }, componentSets: { '9:1': { key: 'sk', name: 'Tag' } }, styles: { 'S:1': { name: 'Label/xs', styleType: 'TEXT' } }, pageName: 'Tag', tokens, textDefaults: true, ...extra });

const got = await read(set([box('9:2', 'Size=sm')]));
const v = got.comp && got.comp.variants[0];
ok('a set reads as the walk shapes it: its page, key, default variant, a layer by its bound names and its text style', got.comp && got.comp.name === 'Tag' && got.comp.key === 'sk' && got.comp.defaultVariant === 'Size=sm' && v.bindings.pad[3] === 'Spacing/8' && v.children[0].textStyle === 'Label/xs' && v.children[0].fills[0] === 'Colour/Ink', got);
ok('…and the same walk of the same JSON is the same', JSON.stringify((await read(set([box('9:2', 'Size=sm')]))).comp) === JSON.stringify(got.comp));

const why = async (doc, re, name, extra) => { const r = await read(doc, extra); ok(name, r.unmeasured && r.unmeasured.some((x) => re.test(x)), r); };
await why(set([box('9:2', 'Size=sm')], { Show: { type: 'BOOLEAN', defaultValue: true } }), /boolean property/, 'a boolean property is refused, its flipped trees named as what REST cannot give');
await why(set([box('9:2', 'Size=sm', { boundVariables: { paddingLeft: { type: 'VARIABLE_ALIAS', id: 'VariableID:nope/1:1' } } })]), /do not hold/, 'a variable the stored tokens do not hold is refused, never named by its id');
await why(set([box('9:2', 'Size=sm', { fills: [{ type: 'GRADIENT_LINEAR', gradientStops: [] }] })]), /gradient/, 'a gradient is refused');
await why(set([box('9:2', 'Size=sm', { explicitVariableModes: { c: 'm' } })]), /another mode/, 'a layer set to another mode is refused');
await why(set([box('9:2', 'Size=sm', { children: [{ id: '9:v', name: 'Icon', type: 'VECTOR', size: { x: 4, y: 4 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], fillGeometry: [{ path: 'M0 0L10.065 4Z', windingRule: 'NONZERO' }] }] })]), /rounding tie/, 'a path coordinate on a rounding tie is refused');
{ const r = await read(set([box('9:2', 'Size=sm', { fills: [{ type: 'GRADIENT_LINEAR', gradientStops: [] }] })]));
  ok('what REST cannot give is a gap each in the one shape, at the set, beside the list its callers read; none where it gives all', r.unstated && r.unmeasured.length > 0
    && JSON.stringify(r.unstated.gaps.map((g) => g.why)) === JSON.stringify(r.unmeasured) && r.unstated.gaps.every((g) => g.at === 'Tag' && g.kind === 'rest-unmeasured')
    && Object.keys(r.unstated.assisted).length === 0 && !('unstated' in await read(set([box('9:2', 'Size=sm')]), { documentColorProfile: 'SRGB' })), r); }
const t = box('9:2', 'Size=sm'); t.children[0].style.letterSpacing = 0.5;
await why(set([t]), /letter spacing/, 'a letter spacing, whose unit REST drops, is refused');
const hidden = box('9:2', 'Size=sm', { children: [{ id: '9:i', name: 'Icon', type: 'INSTANCE', componentId: '9:2', size: { x: 4, y: 4 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [], componentProperties: {}, overrides: [{ id: '9:i', overriddenFields: ['sharedPluginData'] }], children: [{ id: '9:h', name: 'Hidden', type: 'FRAME', visible: false, size: { x: 1, y: 1 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], children: [] }] }] });
const inst = await read(set([hidden]));
ok('a plugin-data override is no override, and an instance walks as its main: no hidden layer inside it', inst.comp && inst.comp.variants[0].children[0].type === 'INSTANCE' && !inst.comp.variants[0].children[0].children, inst);

{ const joined = (extra) => { const { figma } = restFigma({ doc: set([box('9:2', 'Size=sm', { children: [{ id: '9:r', name: 'Edge', type: 'RECTANGLE', size: { x: 4, y: 4 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [], ...extra }] })]), components: { '9:2': { key: 'ck', name: 'Size=sm' } }, pageName: 'Tag', tokens });
    return figma.getNodeByIdAsync('9:r').then((x) => x && x.strokeJoin); };
  const [round, none] = [await joined({ strokeJoin: 'ROUND' }), await joined({})];
  ok('a stroke\'s join passes through as REST gives it, and one REST leaves out is its default, MITER', round === 'ROUND' && none === 'MITER', [round, none]); }

// (2026-12-23) what REST leaves out with no default stated was taken as one, and a gradient with no transform in silence
{ const lacks = async (k, more = {}) => { const b = box('9:2', 'Size=sm', more); delete b[k]; const r = await read(set([b]), { documentColorProfile: 'SRGB' }); return [r.unread || [], r.comp]; };
  for (const k of ['blendMode', 'constraints', 'layoutWrap']) { const [said, comp] = await lacks(k); ok(`a layer REST gives no ${k} for is said unread, the rest read`, !!comp && said.length === 1 && said[0].includes(`${k}, which REST leaves out`), said); }
  const [none, comp] = await lacks('layoutMode', { layoutWrap: undefined });
  ok('…one with no layoutMode is laid by hand, the default its docs state, and nothing is said', !none.length && comp.variants[0].layout === undefined, [none, comp]);
  const fill = (...h) => read(set([box('9:2', 'Size=sm', { fills: [{ type: 'GRADIENT_LINEAR', blendMode: 'NORMAL', gradientStops: [{ position: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } }], gradientHandlePositions: h.map(([x, y]) => ({ x, y })) }] })]), { partial: true });
  const [flat, wide] = [await fill([0, 0.5], [1, 0.5], [0.4, 0.5]), await fill([0, 0.5], [1, 0.5], [0, 1])], area = (r) => r.unmeasured.some((x) => /handles span no area \(Size=sm\)/.test(x));
  ok('a gradient whose handles lie on one line is said to have no transform; one whose handles span an area reads', area(flat) && !area(wide) && !!wide.comp, [flat, wide]); }

// an alias is asked for by its variable's key, in the collection the snapshot recorded by id: two hold one name here
{ const col = (id, key, ink, more) => ({ id, modes: ['V'], defaultMode: 'V', modeIds: { V: `${id}.0` }, keys: { Ink: key }, values: { V: { Ink: ink } }, alias: {}, ...more });
  const led = async (aliasTo) => { const { figma, unmeasured } = restFigma({ doc: set([box('9:2', 'Size=sm')]), pageName: 'Tag', tokens: { collections: { A: col('a', 'ka', '#111111'), B: col('b', 'kb', '#222222', { copies: ['b2'] }), Use: { ...col('u', 'ku', '#222222'), keys: { Text: 'kt' }, values: { V: { Text: '#222222' } }, alias: { V: { Text: 'Ink' } }, ...(aliasTo && { aliasTo: { V: { Text: aliasTo } } }) } } } });
    const v = await figma.variables.getVariableByIdAsync('VariableID:kt/1:1'), to = await figma.variables.getVariableByIdAsync(Object.values(v.valuesByMode)[0].id);
    return [to && to.name, to && to.variableCollectionId, unmeasured.filter((x) => /alias/.test(x))]; };
  const rows = [await led({ id: 'V:1', collection: 'B', collectionId: 'b', modeId: 'b.0', modes: 1 }), await led({ id: 'V:1', collection: 'B', collectionId: 'b2', modeId: 'x', modes: 1 }), await led({ id: 'V:1', collection: null, collectionId: 'gone', modeId: 'x', modes: 1 }), await led(null)];
  const other = await led({ id: 'VariableID:kz/1:9', collection: 'B', collectionId: 'b2', modeId: 'x', modes: 1 });
  ok('an alias leads to the variable of the collection the snapshot recorded, and one it does not hold or an older one did not record is said, never another of the name',
    JSON.stringify(rows.slice(0, 2)) === '[["Ink","col:B",[]],["Ink","col:B",[]]]' && rows[2][0] === null && /alias to Ink.*holds no entry/.test(rows[2][2][0]) && rows[3][0] === null && /alias to Ink.*before 0\.151\.0.*retake/.test(rows[3][2][0]), rows);
  // two files' collections under one local id: each alias keeps its own reason
  { const { lost } = variablesOf({ collections: { A: { ...col('u', 'ka', 1), alias: { V: { Ink: 'Gone' } }, aliasTo: { V: { Ink: { id: 'VariableID:1:3', collection: 'P', collectionId: 'c' } } } }, B: { ...col('w', 'kb', 1), alias: { V: { Ink: 'Lost' } }, aliasTo: { V: { Ink: { id: 'VariableID:1:3', collection: 'Q', collectionId: 'c' } } } } } });
    const said = [...lost.values()]; ok('two files\' aliases of one local id are each said with their own reason', said.length === 2 && /Gone.*\(P\)/.test(said[0]) && /Lost.*\(Q\)/.test(said[1]), said); }
  ok('an alias into a joined collection that kept another library variable of its name leads nowhere, and is said', other[0] === null && /alias to Ink, another library's than the one B holds/.test(other[2][0]), other); }

// a slot layer's link to its property: REST gives componentPropertyReferences.slotContentId on a SLOT layer
// (figma-fact:rest-gives-slot-content-id), and the readback keeps it, so the slot reads by its record, no REST-only gap
{ const slotted = box('9:2', 'Size=sm', { children: [{ id: '9:s', name: 'Items', type: 'SLOT', layoutMode: 'VERTICAL', size: { x: 40, y: 10 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [], componentPropertyReferences: { slotContentId: 'Content#4:2' }, children: [] }] });
  const r = await read(set([slotted], { Size: { type: 'VARIANT', defaultValue: 'sm', variantOptions: ['sm'] }, 'Content#4:2': { type: 'SLOT', description: '', preferredValues: [] } }));
  ok('a slot layer\'s slotContentId passes through the REST readback: the slot names the layer it is', r.comp && r.comp.slots && JSON.stringify(r.comp.slots.Content.layers) === JSON.stringify([['Items']]) && !(r.unmeasured || []).length, JSON.stringify([r.comp && r.comp.slots, r.unmeasured])); }

// each fact the walk records that REST cannot give faithfully is refused; each refusal has a twin without the fact that reads
const rot = (r) => [[Math.cos(r), -Math.sin(r), 0], [Math.sin(r), Math.cos(r), 0]];
const withText = (f) => { const b = box('9:2', 'Size=sm'); f(b.children[0], b); return set([b]); };
const withKid = (kid) => set([box('9:2', 'Size=sm', { children: [{ size: { x: 4, y: 4 }, ...laid, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [], ...kid }] })]);
const refusals = [
  ['an underlined text', (x) => { x.style.textDecoration = 'UNDERLINE'; }, /underlined or struck/],
  ['a text that resizes with its words, outside a sizing REST states', (x) => { x.style.textAutoResize = 'WIDTH_AND_HEIGHT'; }, /sizing REST leaves out/],
  ['a text with several styles', (x) => { x.characterStyleOverrides = [0, 1]; }, /several styles/],
];
for (const [name, f, re] of refusals) {
  await why(withText(f), re, `${name} is refused`);
  ok(`…its twin without it reads (control for: ${name})`, !!(await read(withText(() => {}))).comp);
}
await why(withKid({ id: '9:r', name: 'Turned', type: 'RECTANGLE', relativeTransform: rot(0.5), rotation: 0.5 }), /turned or mirrored/, 'a turned layer is refused');
await why(withKid({ id: '9:r', name: 'Mirrored', type: 'RECTANGLE', relativeTransform: [[-1, 0, 0], [0, 1, 0]] }), /turned or mirrored/, 'a mirrored layer is refused');
await why(withKid({ id: '9:v', name: 'Open', type: 'VECTOR', strokeGeometry: [{ path: 'M0 0L4 4', windingRule: 'NONZERO' }], fillGeometry: [] }), /open vector/, 'an open vector is refused');
await why(withKid({ id: '9:v', name: 'Big', type: 'VECTOR', fillGeometry: [{ path: 'M0 0L1234.5 4Z', windingRule: 'NONZERO' }] }), /1000 or more/, 'a path coordinate of a thousand or more is refused');
await why(withKid({ id: '9:v', name: 'Note', type: 'RECTANGLE', annotations: [{ label: 'x' }] }), /annotations/, 'a layer with annotations is refused');
await why(withKid({ id: '9:w', name: 'Star', type: 'STAR' }), /never read over REST/, 'a layer type no stored walk met is refused');
await why(withKid({ id: '9:i', name: 'Lost', type: 'INSTANCE', componentId: '0:0', componentProperties: {}, overrides: [] }), /does not list/, 'an instance whose component REST does not list is refused');
await why(withKid({ id: '9:i', name: 'Swap', type: 'INSTANCE', componentId: '9:2', componentProperties: { Icon: { type: 'INSTANCE_SWAP', value: '7:7' } }, overrides: [] }), /does not list/, 'an instance swap naming a component nobody lists is refused');
await why(withKid({ id: '9:i', name: 'Odd', type: 'INSTANCE', componentId: '9:2', componentProperties: {}, overrides: [{ id: '9:i', overriddenFields: ['strokeWeight'] }] }), /override REST names strokeWeight/, 'an override field no stored walk has met is refused');
{
  const odd = { ...tokens, collections: { ...tokens.collections, Colour: { ...tokens.collections.Colour, values: { Light: { 'Colour/Clear': 'oklch(0.5 0.1 20)', 'Colour/Ink': 'oklch(0.2 0.1 20)' } } } } };
  await why(set([box('9:2', 'Size=sm')]), /notation not read/, 'a stored colour in a notation not read is refused', { tokens: odd });
}
// 0.135.0: a layer's export settings are read as REST gives them, and an instance's scale-tool factor, no REST field, read
// as 1 only where the caller says the drawing writes none
{
  const ex = await read(set([box('9:2', 'Size=sm', { exportSettings: [{ suffix: '@2x', format: 'PNG', constraint: { type: 'SCALE', value: 2 } }, { suffix: '', format: 'SVG', constraint: { type: 'SCALE', value: 1 } }] })]));
  ok('a layer\'s export settings read as the walk records them: an SVG\'s constraint left out, as the plugin gives none', ex.comp && JSON.stringify(ex.comp.variants[0].exports) === JSON.stringify([{ format: 'PNG', constraint: 'SCALE', value: 2, suffix: '@2x' }, { format: 'SVG' }]), ex);
  const placed = { id: '9:i', name: 'Icon', type: 'INSTANCE', componentId: '9:2', componentProperties: {}, overrides: [], children: [] };
  { const r = await read(withKid(placed)); ok('…an instance in a drawing that writes no scale factor reads none', !!r.comp, r); }
  await why(withKid(placed), /does not give \(INSTANCE\.scaleFactor/, '…and anywhere else its scale factor, which REST gives no field for, is refused', { textDefaults: false });
}
await why(set([box('9:2', 'Size=sm')]), /does not give \(TEXT\.textWrapStyle/, 'a text whose wrapping and hanging REST gives no field for is refused unless the caller says the drawing writes none', { textDefaults: false });
{
  const { restFigma } = await import('./rest-walk.mjs');
  const { figma, unmeasured } = restFigma({ doc: set([box('9:2', 'Size=sm')]), pageName: 'Tag', tokens });
  let thrown = 0; for (const f of ['importComponentByKeyAsync', 'importComponentSetByKeyAsync']) { try { await figma[f]('abc'); } catch { thrown++; } }
  ok('a component placed from another file by key is no node here: it throws, and the reading says it', thrown === 2 && unmeasured.some((x) => /from another file by key/.test(x)), unmeasured);
  (await figma.getNodeByIdAsync('9:2:t')).getStyledTextSegments(['fontName']);
  ok('a text asked for its faces says it cannot give them', unmeasured.some((x) => /several faces/.test(x)), unmeasured);
  ok('control: a fresh shim that is asked for none says none', restFigma({ doc: set([box('9:2', 'Size=sm')]), pageName: 'Tag', tokens }).unmeasured.length === 0);
}
{ // a text with list spacing: its list formatting is REST's lineTypes, read as the plugin's listOptions; absent, refused
  const spaced = (lineTypes) => withText((x) => { x.style.listSpacing = 8; if (lineTypes) x.lineTypes = lineTypes; });
  const of = async (lineTypes) => { const r = await read(spaced(lineTypes)); return r.comp && JSON.stringify(r.comp).match(/"listType":"(\w+)"/); };
  ok('a text with list spacing whose lines REST types NONE reads listType NONE', ((await of(['NONE'])) || [])[1] === 'NONE');
  ok('…lines of two types read MIXED', ((await of(['NONE', 'UNORDERED'])) || [])[1] === 'MIXED');
  await why(spaced(null), /list formatting, which REST names in lineTypes/, 'a text with list spacing and no lineTypes is refused, never read as no list');
}
{ // the file's colour profile: taken from a caller that holds it, else said unread beside a reading that stands
  const red = () => set([box('9:2', 'Size=sm', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } }] })]);
  const plain = await read(red()), wide = await read(red(), { documentColorProfile: 'DISPLAY_P3' });
  ok('with no colour profile handed over the reading stands and says so', !!plain.comp && !plain.unmeasured && plain.unread.length === 1 && plain.unstated.gaps[0].kind === 'rest-unread', plain.unstated);
  ok('with one, nothing is unread and colours are written in its space', !!wide.comp && !wide.unread && !wide.unstated && /display-p3/.test(JSON.stringify(wide.comp)) && !/display-p3/.test(JSON.stringify(plain.comp)), wide.unstated);
}
{ // each fact the walk reads since 0.145.0, from the REST field that states it (a value each), its absence as nothing recorded
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const one = async (doc) => { const r = await read(doc); assert.ok(r.comp, JSON.stringify(r.unmeasured)); return r.comp; };
  const layer = async (extra) => (await one(set([box('9:2', 'Size=sm', extra)]))).variants[0];
  const words = async (style) => (await one(withText((x) => Object.assign(x.style, style)))).variants[0].children[0];
  const kid = async (extra) => (await one(withKid({ id: '9:r', name: 'Edge', type: 'RECTANGLE', ...extra }))).variants[0].children[0];
  const bare = await layer({}), text = await words({});
  ok('a layer REST gives none of them for records none', !['targetAspectRatio', 'layoutGrids', 'overflowDirection', 'numberOfFixedChildren', 'reactions', 'blendMode', 'counterAxisAlignContent'].some((k) => k in bare) && !['hyperlink', 'openTypeFeatures', 'leadingTrim'].some((k) => k in text), [bare, text]);
  ok('a locked ratio', eq((await layer({ preserveRatio: true, targetAspectRatio: { x: 32, y: 20 } })).targetAspectRatio, { x: 32, y: 20 }));
  await why(set([box('9:2', 'Size=sm', { preserveRatio: true })]), /COMPONENT\.targetAspectRatio/, '…a layer locked with no ratio given is said unread');
  const color = { r: 1, g: 0, b: 0, a: 0.1 }, all = { visible: true, color, alignment: 'MIN', gutterSize: 8, offset: 4, sectionSize: 10, count: 3 };
  const grids = (await layer({ layoutGrids: [{ ...all, pattern: 'GRID', count: -1 }, { ...all, pattern: 'COLUMNS', alignment: 'STRETCH' }, { ...all, pattern: 'ROWS', alignment: 'CENTER' }] })).layoutGrids;
  ok('layout grids keep the fields each kind has in the plugin', eq(grids.map((g) => [g.pattern, g.sectionSize, g.count, g.offset]), [['GRID', 10, undefined, undefined], ['COLUMNS', undefined, 3, 4], ['ROWS', 10, 3, undefined]]), grids);
  await why(set([box('9:2', 'Size=sm', { layoutGrids: [{ ...all, pattern: 'COLUMNS', count: -1 }] })]), /layout grid's count/, '…a count that is no plain number is said, never guessed Auto');
  ok('which way it scrolls, in the plugin\'s words', eq(await Promise.all(['HORIZONTAL_SCROLLING', 'VERTICAL_SCROLLING', 'HORIZONTAL_AND_VERTICAL_SCROLLING', 'NONE'].map(async (overflowDirection) => (await layer({ overflowDirection })).overflowDirection)), ['HORIZONTAL', 'VERTICAL', 'BOTH', undefined]));
  await why(set([box('9:2', 'Size=sm', { overflowDirection: 'SIDEWAYS' })]), /COMPONENT\.overflowDirection/, '…a word not known is said unread');
  const pinned = box('9:2', 'Size=sm'); pinned.children[0].scrollBehavior = 'FIXED';
  ok('the layers that stay put are counted on their parent', (await one(set([pinned]))).variants[0].numberOfFixedChildren === 1);
  const first = box('9:2', 'Size=sm', { children: [box('9:7', 'Bar', { scrollBehavior: 'FIXED' }), box('9:8', 'Body')] });
{ const r = await read(set([first])), v = r.comp && r.comp.variants[0];
    ok('layers that stay put before one that scrolls are each marked as REST marks them, their count said and never given as the last, the rest read', !!v && !r.unmeasured && eq(v.children.map((c) => [c.name, c.scrollBehavior]), [['Bar', 'FIXED'], ['Body', undefined]]) && !('numberOfFixedChildren' in v) && r.unread.some((x) => /not the last ones/.test(x)), r); }
  { const back = { type: 'BACK' }, r = await read(set([box('9:2', 'Size=sm', { interactions: [{ trigger: { type: 'AFTER_TIMEOUT', timeout: 800 }, actions: [back] }, { trigger: { type: 'MOUSE_ENTER', delay: 100 }, actions: [{ type: 'CONDITIONAL', conditionalBlocks: [{ actions: [{ type: 'BACK', transition: { type: 'DISSOLVE', duration: 300 } }] }] }] }] })]));
    // (milliseconds on both sides: the plugin's Trigger page, "Both timeout and delay are stored in milliseconds")
    ok('…a trigger\'s timeout and delay as they stand, and a duration inside a condition in seconds', !!r.comp && eq(r.comp.variants[0].reactions, [{ trigger: { type: 'AFTER_TIMEOUT', timeout: 800 }, actions: [back] }, { trigger: { type: 'MOUSE_ENTER', delay: 100 }, actions: [{ type: 'CONDITIONAL', conditionalBlocks: [{ actions: [{ type: 'BACK', transition: { type: 'DISSOLVE', duration: Math.fround(0.3) } }] }] }] }]) && !JSON.stringify(r.unread || []).includes('prototype'), r); }
  { const r = await read(set([box('9:2', 'Size=sm', { overflowDirection: 'VERTICAL_SCROLLING', children: [box('9:7', 'Head', { scrollBehavior: 'STICKY_SCROLLS' }), box('9:8', 'Body', { scrollBehavior: 'SCROLLS' })] })])), v = r.comp && r.comp.variants[0];
    // covers walk: css-sticky
    ok('a layer that sticks while its frame scrolls is recorded by REST\'s word, counted in no fixed ones and not said unread', !!v && eq(v.children.map((c) => c.scrollBehavior), ['STICKY_SCROLLS', undefined]) && !('numberOfFixedChildren' in v) && r.unread.length === 1, r);
    // the same set as the plugin gives it, which has no word for sticky, and one that differs in a fact both state
    const stored = JSON.parse(JSON.stringify(r.comp)); delete stored.variants[0].children[0].scrollBehavior;
    const wrong = JSON.parse(JSON.stringify(stored)); wrong.variants[0].children[0].scrollBehavior = 'FIXED';
    ok('a layer only REST can call sticky is no difference between the two walks, and is said', eq(differences(r.comp, stored), []) && eq(oneSided(r.comp, stored), ['.variants.0.children.0.scrollBehavior: rest "STICKY_SCROLLS", stored undefined']), [differences(r.comp, stored), oneSided(r.comp, stored)]);
    ok('…one the plugin calls fixed is a difference', differences(r.comp, wrong).length === 1 && !oneSided(r.comp, wrong).length); }
  { const at = (layout, more, kid) => ({ layout, overflowDirection: 'VERTICAL', ...more, children: [{ name: 'Bar', ...kid }] }), fixed = [{ numberOfFixedChildren: 1 }, { scrollBehavior: 'FIXED' }];
    ok('a scrolling auto layout\'s fixed layers, whose count the plugin reads as 0, are no difference; a frame laid by hand\'s are', differences(at('VERTICAL', ...fixed), at('VERTICAL')).length === 0 && oneSided(at('VERTICAL', ...fixed), at('VERTICAL')).length === 2 && differences(at(undefined, ...fixed), at(undefined)).length === 2);
    const lasts = (duration) => ({ reactions: [{ actions: [{ transition: { type: 'DISSOLVE', ...(duration && { duration }) } }] }] });
    ok('a transition\'s duration one walk lacks, or gives as another number, is a difference', [[undefined, 0.3], [0.2, 0.3]].every(([a, b]) => differences(lasts(a), lasts(b)).length === 1 && !oneSided(lasts(a), lasts(b)).length)); }
  { const r = await read(set([box('9:2', 'Size=sm', { children: [box('9:7', 'Bar', { scrollBehavior: 'ELSEHOW' })] })]));
    ok('a way of scrolling not known is said by its word, the rest read', !!r.comp && r.unread.some((x) => /ELSEHOW \(Bar\)/.test(x)), r); }
  { const to = (destinationId) => [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId, navigation: 'NAVIGATE' }] }];
    const leads = (id) => set([box('9:2', 'Size=sm', { interactions: to(id) })]), asked = [];
    const far = await read(leads('77:1'), { lookup: async (ids) => { asked.push(...ids); return { components: {}, componentSets: {} }; } });
    ok('a reaction that leads outside the set is asked for once, then said unread, the rest read', !!far.comp && !far.unmeasured && eq(asked, ['77:1']) && far.unread.some((x) => /77:1/.test(x)) && !('destination' in far.comp.variants[0].reactions[0].actions[0]) && !JSON.stringify(far.comp).includes('77:1'), far);
    const named = await read(leads('77:2'), { lookup: async () => ({ components: { '77:2': { key: 'other', name: 'Other' } }, componentSets: {} }) });
    ok('…and one that leads to a component there is named by its key', !!named.comp && eq(named.comp.variants[0].reactions[0].actions[0].destination, { component: 'other' }) && named.unread.length === 1, named); }
  ok('a prototype\'s reactions', eq((await layer({ interactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }] })).reactions, [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }]));
  { const r = await read(set([box('9:2', 'Size=sm', { interactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK', transition: { type: 'DISSOLVE', duration: 200, easing: { type: 'LINEAR' } } }] }] })]));
    // (0.20000000298023224: what the plugin prints for 0.2 s, plugin-typings 1.142.0, ReactionMixin's own example)
    ok('…a transition\'s duration, REST\'s 200 milliseconds, is the number the plugin prints for it, not said unread', !!r.comp && !r.unmeasured && !JSON.stringify(r.unread || []).includes('prototype') && eq(r.comp.variants[0].reactions, [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK', transition: { type: 'DISSOLVE', duration: 0.20000000298023224, easing: { type: 'LINEAR' } } }] }]), r); }
  await why(set([box('9:2', 'Size=sm', { transitionNodeID: '1:1' })]), /COMPONENT\.reactions/, '…a layer that leads somewhere with no interactions given is said unread');
  ok('a link, to an address or a layer', eq([(await words({ hyperlink: { type: 'URL', url: 'https://example.com/' } })).hyperlink, (await words({ hyperlink: { type: 'NODE', nodeID: '1:2' } })).hyperlink], [{ type: 'URL', value: 'https://example.com/' }, { type: 'NODE', value: '1:2' }]));
  ok('OpenType features, by either spelling', eq([(await words({ opentypeFlags: { CALT: 0, TNUM: 1 } })).openTypeFeatures, (await words({ openTypeFlags: { ZERO: 1 } })).openTypeFeatures], [{ CALT: false, TNUM: true }, { ZERO: true }]));
  await why(withText((x) => { x.style.opentypeFlags = { SALT: 2 }; }), /more than on or off/, '…one set to an alternate by number is said');
  ok('a trim the answer names', (await words({ leadingTrim: 'CAP_HEIGHT' })).leadingTrim === 'CAP_HEIGHT');
  await why(set([box('9:2', 'Size=sm')]), /TEXT\.leadingTrim/, '…and none named is said unread unless the caller says the drawing writes none', { textDefaults: false });
  await why(withText((x) => { delete x.style.fontWeight; }), /TEXT\.fontWeight/, 'a text REST gives no weight for is said unread');
  const seen = async (x, extra) => { const { figma } = restFigma({ doc: set([box('9:2', 'Size=sm')]), components: { '9:2': { key: 'ck', name: 'Size=sm', ...extra } }, componentSets: { '9:1': { key: 'sk', name: 'Tag', ...extra } }, pageName: 'Tag', tokens }); return (await figma.getNodeByIdAsync(x)).documentationLinks; };
  const links = [{ uri: 'https://example.com/tag' }];
  ok('documentation links, from the maps beside the nodes; a component\'s missing is unread, a set\'s is none', eq([await seen('9:1', { documentationLinks: links }), await seen('9:2', { documentationLinks: links }), await seen('9:1'), await seen('9:2')], [links, links, [], undefined]));
  ok('a blend mode, NORMAL too, and passing through as nothing', (await layer({ blendMode: 'NORMAL' })).blendMode === 'NORMAL' && !('blendMode' in await layer({ blendMode: 'PASS_THROUGH' })));
  ok('a mask\'s kind', (await kid({ isMask: true, maskType: 'LUMINANCE' })).maskType === 'LUMINANCE');
  await why(withKid({ id: '9:r', name: 'Edge', type: 'RECTANGLE', isMask: true }), /RECTANGLE\.maskType/, '…a mask whose kind is not given is said unread');
  const line = { strokes: [{ type: 'SOLID', blendMode: 'NORMAL', color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:ki/2:2' } } }], strokeWeight: 1 };
  ok('a miter angle as the plugin\'s limit, its default as nothing', (await kid({ ...line, strokeMiterAngle: 11.478341102600098 })).strokeMiterLimit === 10 && !('strokeMiterLimit' in await kid(line)));
  const sides = async (x) => (await kid({ strokes: line.strokes, ...x })).strokeSides;
  ok('a stroke width REST leaves out is its default, 1; one it gives as 0 is 0', eq([await sides({}), await sides({ strokeWeight: 0 })], [[1, 1, 1, 1], [0, 0, 0, 0]]));
  await why(withKid({ id: '9:r', name: 'Brush', type: 'VECTOR', ...line, fillGeometry: [], variableWidthPoints: [{ segment: 0, position: 0, width: 1 }] }), /VECTOR\.variableWidthStrokeProperties/, 'a stroke whose width varies is said unread');
  const cropped = (await kid({ fills: [{ type: 'IMAGE', blendMode: 'NORMAL', scaleMode: 'STRETCH', imageRef: 'h', imageTransform: [[0.5, 0, 0], [0, 1, 0]] }] })).fills[0];
  ok('an image REST calls stretched is the plugin\'s cropped, its transform kept', cropped.scaleMode === 'CROP' && eq(cropped.imageTransform, [[0.5, 0, 0], [0, 1, 0]]), cropped);
  await why(withKid({ id: '9:r', name: 'Clip', type: 'RECTANGLE', fills: [{ type: 'VIDEO' }] }), /VIDEO paint/, 'a paint of a kind never compared is said');
  await why(withKid({ id: '9:r', name: 'Pane', type: 'RECTANGLE', effects: [{ type: 'GLASS' }] }), /GLASS effect/, 'an effect of a kind never compared is said');
}
for (const [what, bound, re] of [['a bound corner radius REST names by a field not known', { rectangleCornerRadii: { WHAT: { type: 'VARIABLE_ALIAS', id: 'VariableID:k8/1:1' } } }, /bound corner radius/],
  ['a bound stroke weight REST names by a field not known', { individualStrokeWeights: { WHAT: { type: 'VARIABLE_ALIAS', id: 'VariableID:k8/1:1' } } }, /bound stroke weight/],
  ['a binding REST gives as a group', { fills: { WHAT: 1 } }, /as a group/]]) {
  await why(set([box('9:2', 'Size=sm', { boundVariables: bound })]), re, `${what} is refused`);
}

// the cloud route's --verify: REST first, use_figma where REST refuses or Figma's copy does not catch up (rest-read.mjs)
const served = (doc, record) => async (url) => {
  const json = /plugin_data/.test(url) ? { document: { children: [{ name: 'Tag', sharedPluginData: { 'toolkit.roundtrip': { drawings: JSON.stringify({ by: { Tag: typeof record === 'function' ? record() : record } }) } } }] } }
    : { nodes: { [doc.id]: { document: doc, components: { '9:2': { key: 'ck', name: 'Size=sm' } }, componentSets: { '9:1': { key: 'sk', name: 'Tag' } }, styles: { 'S:1': { name: 'Label/xs', styleType: 'TEXT' } } } } };
  return { ok: true, status: 200, json: async () => json };
};
const sleep = () => new Promise((r) => setTimeout(r, 2));
const through = (fetch, extra = {}) => { const asked = []; return readSet({ rest: () => readOverRest({ fileKey: 'f', token: 't', pageName: 'Tag', name: 'Tag', drew: '9:1', tokens, textDefaults: true, fetch, sleep, every: 2, within: 60, ...extra }), figma: async () => { asked.push(1); return { id: '9:1', live: 'figma' }; } }).then((r) => ({ ...r, asked: asked.length })); };
const plain = set([box('9:2', 'Size=sm')]);
{
  const r = await through(served(plain, '9:1'));
  ok('REST taken: the record names the drawn set, the walk is the same as the stand-in\'s, and use_figma is not asked', r.via === 'rest' && r.asked === 0 && JSON.stringify(r.comp) === JSON.stringify(got.comp), r);
  const b = await through(served(set([box('9:2', 'Size=sm')], { Show: { type: 'BOOLEAN', defaultValue: true } }), '9:1'));
  ok('REST refused (a boolean property): the set falls back to use_figma, read once, with why', b.via === 'figma' && b.asked === 1 && /boolean property/.test(b.why), b);
  const st = await through(served(plain, '8:8'));
  ok('a record that never names the drawn set: waited for, then use_figma, naming the set it still holds', st.via === 'figma' && st.asked === 1 && /names 8:8/.test(st.why), st);
  let polls = 0; const late = () => (++polls > 2 ? '9:1' : '8:8');
  const w = await through(served(plain, late));
  ok('a stale record that catches up within the wait is waited for, then taken over REST', w.via === 'rest' && polls > 2, { w, polls });
  polls = 0;
  const c = await through(served(plain, late), { within: 0 });
  ok('control: the same catch-up with no wait falls back to use_figma, so the wait is what takes it', c.via === 'figma' && c.asked === 1, c);
  // the tokens' age: a library edited after the stored tokens is read through use_figma
  const lib = (at) => async (url) => (/\/LIB/.test(url) ? { ok: true, status: 200, json: async () => ({ lastModified: at }) } : served(plain, '9:1')(url));
  const old = { ...tokens, _meta: { fileKey: 'LIB', snapshotAt: '2026-01-01T00:00:00Z' } };
  const edited = await through(lib('2026-02-01T00:00:00Z'), { tokens: old, libraryKey: 'LIB' });
  ok('a library edited after the stored tokens is read through use_figma', edited.via === 'figma' && /edited/.test(edited.why), edited);
  const kept = await through(lib('2025-12-01T00:00:00Z'), { tokens: old, libraryKey: 'LIB' });
  ok('control: a library not edited since is read over REST', kept.via === 'rest', kept);
  ok('a reading over REST carries what it leaves unread to its caller', kept.unread && /colour profile/.test(kept.unread[0]), kept.unread);
  const none = await readSet({ rest: () => readOverRest({ fileKey: 'f', token: 't', pageName: 'Tag', name: 'Tag', drew: null, tokens }), figma: async () => 'f' });
  ok('a draw that named no set id is read through use_figma', none.via === 'figma' && /no set id/.test(none.why), none);
}
// what a reading leaves unread is printed by both callers: to-figma --verify (saidOf) and the comparison (rowLine)
ok('--verify prints the route, then a line for each fact left unread', JSON.stringify(saidOf('Tag', { via: 'rest', unread: ['one', 'two'] })) === JSON.stringify(['Tag read over REST', 'Tag unread: one', 'Tag unread: two']));
ok('…the reason where use_figma was asked, and nothing on the bridge', JSON.stringify([saidOf('Tag', { via: 'figma', why: 'gone' }, 'use_figma'), saidOf('Tag', { read: {} })]) === JSON.stringify([['Tag read through use_figma (gone)'], []]));
ok('the comparison\'s row prints what REST left unread and what one route alone states, beside its verdict', rowLine({ label: 'p', folder: 'tag', verdict: 'equal', ms: 3, unread: ['one', 'two'], alone: ['x'] }) === 'p/tag\tequal\t3 ms\tstated by one route alone: x\tunread: one; two' && rowLine({ label: 'p', folder: 'tag', verdict: 'equal', ms: 3 }) === 'p/tag\tequal\t3 ms');
// to-figma --verify's choice of route: REST only on the cloud with a drawn id and no target; the bridge never asks it
{
  const asks = { rest: 0, figma: 0 };
  const rest = async () => { asks.rest++; return { comp: { id: '9:1' } }; }, figma = async () => { asks.figma++; return { id: '9:1', live: { components: [{ id: '9:1' }] } }; };
  const go = async (o) => { asks.rest = asks.figma = 0; const r = await readDrawn({ rest, figma, ...o }); return { r, ...asks }; };
  const c = await go({ cloud: true, drew: '9:1' });
  ok('--verify on the cloud with a drawn set id reads over REST, use_figma not asked', c.r.via === 'rest' && c.rest === 1 && c.figma === 0 && c.r.read.id === '9:1', c);
  for (const [name, o] of [['on the bridge', { cloud: false, drew: '9:1' }], ['with no drawn set id', { cloud: true, drew: null }], ['against a target file', { cloud: true, drew: '9:1', target: 'T' }]]) {
    const b = await go(o);
    ok(`--verify ${name} reads through use_figma alone: REST is never called`, b.rest === 0 && b.figma === 1 && b.r.read.id === '9:1', b);
  }
}
// the two commands themselves print what REST left unread: the real runs over a made-up project, only Figma's answers stood in
// for (its REST, and for --verify the cloud's session, which reads the drawing back)
{ const HERE = path.dirname(fileURLToPath(import.meta.url)), req = createRequire(import.meta.url), R = fs.mkdtempSync(path.join(os.tmpdir(), 'rest-unread-')), home = path.join(R, 'projects', 'good', 'figma-design-system'), at = path.join(home, 'snapshot', 'components', 'tag');
  try {
    const doc = set([box('9:2', 'Size=sm', { children: [box('9:7', 'Bar', { scrollBehavior: 'ELSEHOW' })] })]), stored = (await read(doc)).comp;
    fs.mkdirSync(at, { recursive: true }); fs.mkdirSync(path.join(home, 'round-trip'));
    const put = (f, x) => fs.writeFileSync(path.join(home, f), typeof x === 'string' ? x : JSON.stringify(x));
    put('snapshot/components/tag/figma.json', stored); put('snapshot/components/tag/contract.json', req('./derive.cjs').derive(req('../snapshot/spec.cjs').compact(stored), ['Tag']));
    put('snapshot/tokens.json', { _meta: { snapshotAt: '2026-12-01T00:00:00Z' }, textStyles: [], effects: [], ...tokens }); put('snapshot/index.json', { components: { tag: { name: 'Tag', page: 'Tag' } } });
    put('design-system-context.md', `# good\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { GOODLIB: { name: 'good', draw: { scratch: 'GOODSCRATCH' } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'GOODLIB', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
    put('round-trip/tag.roundtrip.json', { rows: [], walked: packWalked(stored) });
    const report = path.join(R, 'tag.json'), stand = path.join(R, 'stand.mjs'); fs.copyFileSync(path.join(at, 'contract.json'), report);
    const node = { document: doc, components: { '9:2': { key: 'ck', name: 'Size=sm' } }, componentSets: { '9:1': { key: 'sk', name: 'Tag' } }, styles: { 'S:1': { name: 'Label/xs', styleType: 'TEXT' } } };
    const page = { name: 'Tag', sharedPluginData: { [NS]: { drawings: JSON.stringify({ by: { Tag: '9:1' } }) } } };
    fs.writeFileSync(stand, `import { registerHooks } from 'node:module';
globalThis.fetch = async (u) => new Response(JSON.stringify(/nodes[?]/.test(String(u)) ? { nodes: { '9:1': ${JSON.stringify(node)} } } : { meta: { components: [], styles: [] }, name: 'Scratch', lastModified: '2026-11-01T00:00:00Z', document: { children: [${JSON.stringify(page)}] } }));
registerHooks({ resolve: (s, c, next) => (s === './lend.mjs' ? { url: 'data:text/javascript,' + encodeURIComponent("export * from '${new URL('./lend.mjs', import.meta.url)}'; export const cloudRunner = async () => async () => ({ variants: [] });"), shortCircuit: true } : next(s, c)) });
`);
    const run = (file, ...args) => { const r = spawnSync(process.execPath, ['--import', stand, path.join(HERE, file), ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(R, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'none'), TOOLKIT_LOCK_DIR: path.join(R, 'lock'), TOOLKIT_DRAW_ROUTE: 'cloud', FIGMA_TOKEN: 't' } }); return { lines: r.stdout.split('\n'), all: r.stdout + r.stderr }; };
    const compared = run('compare-rest-walk.mjs', '--projects', 'good');
    ok('compare-rest-walk, run: its row says what REST leaves unread, beside the verdict', compared.lines.some((l) => /^good\/tag\tequal\t.*\tunread: .*ELSEHOW \(Bar\)/.test(l)), compared.all);
    const verified = run('to-figma.mjs', report, '--verify', '--project', 'good', '--into', 'GOODSCRATCH', '--drew', '9:1');
    ok('to-figma --verify, run: the route, then each fact REST leaves unread, a line each', verified.lines.includes('Tag read over REST') && verified.lines.some((l) => /^Tag unread: .*ELSEHOW \(Bar\)/.test(l)), verified.all);
  } finally { fs.rmSync(R, { recursive: true, force: true }); } }
console.log(`${n} ok`);
