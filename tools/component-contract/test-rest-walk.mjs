#!/usr/bin/env node
/*
 * node tools/component-contract/test-rest-walk.mjs — the snapshot plugin's walk over REST JSON (rest-walk.mjs), offline: a
 * set of two variants read from a hand-made REST answer gives the walk's own shape, and each fact REST cannot give refuses
 * the reading with it said, never guessed. The exactness against stored walks of real drawings is compare-rest-walk.mjs's.
 */
import assert from 'node:assert/strict';
import { walkRest } from './rest-walk.mjs';
import { readOverRest, readSet } from './rest-read.mjs';

let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };

const tokens = { collections: { Spacing: { modes: ['Default'], defaultMode: 'Default', keys: { 'Spacing/8': 'k8' }, values: { Default: { 'Spacing/8': '8' } }, alias: {} },
  Colour: { modes: ['Light'], defaultMode: 'Light', keys: { 'Colour/Clear': 'kc', 'Colour/Ink': 'ki' }, values: { Light: { 'Colour/Clear': 'rgb(0 0 0 / 0)', 'Colour/Ink': '#111111' } }, alias: {} } } };
const box = (id, name, extra = {}) => ({ id, name, type: 'COMPONENT', layoutMode: 'HORIZONTAL', paddingLeft: 8, paddingRight: 8, itemSpacing: 4, size: { x: 40, y: 20 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [],
  boundVariables: { paddingLeft: { type: 'VARIABLE_ALIAS', id: 'VariableID:k8/1:1' } }, children: [
    { id: `${id}:t`, name: 'Label', type: 'TEXT', characters: 'Hi', size: { x: 10, y: 12 }, relativeTransform: [[1, 0, 8], [0, 1, 4]], fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: 'VariableID:ki/2:2' } } }], style: { fontFamily: 'Inter', fontStyle: 'Medium', fontSize: 12, textAlignHorizontal: 'LEFT', lineHeightUnit: 'INTRINSIC_%', letterSpacing: 0 }, styles: { text: 'S:1' } }], ...extra });
const set = (children, defs = { Size: { type: 'VARIANT', defaultValue: 'sm', variantOptions: ['sm'] } }) => ({ id: '9:1', name: 'Tag', type: 'COMPONENT_SET', componentPropertyDefinitions: defs, size: { x: 40, y: 20 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [], children });
const read = (doc, extra = {}) => walkRest({ doc, components: { '9:2': { key: 'ck', name: 'Size=sm' } }, componentSets: { '9:1': { key: 'sk', name: 'Tag' } }, styles: { 'S:1': { name: 'Label/xs', styleType: 'TEXT' } }, pageName: 'Tag', tokens, ...extra });

const got = await read(set([box('9:2', 'Size=sm')]));
const v = got.comp && got.comp.variants[0];
ok('a set reads as the walk shapes it: its page, key, default variant, a layer by its bound names and its text style', got.comp && got.comp.name === 'Tag' && got.comp.key === 'sk' && got.comp.defaultVariant === 'Size=sm' && v.bindings.pad[3] === 'Spacing/8' && v.children[0].textStyle === 'Label/xs' && v.children[0].fills[0] === 'Colour/Ink', got);
ok('…and the same walk of the same JSON is the same', JSON.stringify((await read(set([box('9:2', 'Size=sm')]))).comp) === JSON.stringify(got.comp));

const why = async (doc, re, name, extra) => { const r = await read(doc, extra); ok(name, r.unmeasured && r.unmeasured.some((x) => re.test(x)), r); };
await why(set([box('9:2', 'Size=sm')], { Show: { type: 'BOOLEAN', defaultValue: true } }), /boolean property/, 'a boolean property is refused, its flipped trees named as what REST cannot give');
await why(set([box('9:2', 'Size=sm', { boundVariables: { paddingLeft: { type: 'VARIABLE_ALIAS', id: 'VariableID:nope/1:1' } } })]), /do not hold/, 'a variable the stored tokens do not hold is refused, never named by its id');
await why(set([box('9:2', 'Size=sm', { fills: [{ type: 'GRADIENT_LINEAR', gradientStops: [] }] })]), /gradient/, 'a gradient is refused');
await why(set([box('9:2', 'Size=sm', { explicitVariableModes: { c: 'm' } })]), /another mode/, 'a layer set to another mode is refused');
await why(set([box('9:2', 'Size=sm', { children: [{ id: '9:v', name: 'Icon', type: 'VECTOR', size: { x: 4, y: 4 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], fillGeometry: [{ path: 'M0 0L10.065 4Z', windingRule: 'NONZERO' }] }] })]), /rounding tie/, 'a path coordinate on a rounding tie is refused');
const t = box('9:2', 'Size=sm'); t.children[0].style.letterSpacing = 0.5;
await why(set([t]), /letter spacing/, 'a letter spacing, whose unit REST drops, is refused');
const hidden = box('9:2', 'Size=sm', { children: [{ id: '9:i', name: 'Icon', type: 'INSTANCE', componentId: '9:2', size: { x: 4, y: 4 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], fills: [], strokes: [], effects: [], componentProperties: {}, overrides: [{ id: '9:i', overriddenFields: ['sharedPluginData'] }], children: [{ id: '9:h', name: 'Hidden', type: 'FRAME', visible: false, size: { x: 1, y: 1 }, relativeTransform: [[1, 0, 0], [0, 1, 0]], children: [] }] }] });
const inst = await read(set([hidden]));
ok('a plugin-data override is no override, and an instance walks as its main: no hidden layer inside it', inst.comp && inst.comp.variants[0].children[0].type === 'INSTANCE' && !inst.comp.variants[0].children[0].children, inst);

// the cloud route's --verify: REST first, use_figma where REST refuses or Figma's copy does not catch up (rest-read.mjs)
const served = (doc, record) => async (url) => {
  const json = /plugin_data/.test(url) ? { document: { children: [{ name: 'Tag', sharedPluginData: { 'toolkit.roundtrip': { drawings: JSON.stringify({ by: { Tag: typeof record === 'function' ? record() : record } }) } } }] } }
    : { nodes: { [doc.id]: { document: doc, components: { '9:2': { key: 'ck', name: 'Size=sm' } }, componentSets: { '9:1': { key: 'sk', name: 'Tag' } }, styles: { 'S:1': { name: 'Label/xs', styleType: 'TEXT' } } } } };
  return { ok: true, status: 200, json: async () => json };
};
const sleep = () => new Promise((r) => setTimeout(r, 2));
const through = (fetch, extra = {}) => { const asked = []; return readSet({ rest: () => readOverRest({ fileKey: 'f', token: 't', pageName: 'Tag', name: 'Tag', drew: '9:1', tokens, fetch, sleep, every: 2, within: 60, ...extra }), figma: async () => { asked.push(1); return { id: '9:1', live: 'figma' }; } }).then((r) => ({ ...r, asked: asked.length })); };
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
  const none = await readSet({ rest: () => readOverRest({ fileKey: 'f', token: 't', pageName: 'Tag', name: 'Tag', drew: null, tokens }), figma: async () => 'f' });
  ok('a draw that named no set id is read through use_figma', none.via === 'figma' && /no set id/.test(none.why), none);
}
console.log(`${n} ok`);
