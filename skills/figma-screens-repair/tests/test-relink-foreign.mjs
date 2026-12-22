// Step 2's component swaps (scripts/relink-foreign.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the
// audit's own finder and the shared walk: a foreign instance swapped for the official one of its name only when a clone
// shows the same after Figma's swap.
//   node skills/figma-screens-repair/tests/test-relink-foreign.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as OVERRIDES from '../../../tools/shared/overrides.mjs';
import { offersOf } from '../scripts/offers.mjs';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const src = fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink-foreign.js'), 'utf8');
const RELINK = new Function(fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink-book.js'), 'utf8'))();
const lookSrc = fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink-look.js'), 'utf8');
const walkSrc = fs.readFileSync(path.join(ROOT, 'tools/shared/screens-walk.js'), 'utf8');
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const copy = (v) => JSON.parse(JSON.stringify(v));
const solid = (r, id) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0, b: 0 }, ...(id ? { boundVariables: { color: { type: 'VARIABLE_ALIAS', id } } } : {}) }];
const box = { x: 0, y: 0, width: 100, height: 40, opacity: 1, strokes: [], effects: [] };
const F = (type, name, id, extra = {}) => FAKE.L(type, name, id, { ...box, fills: [], ...extra });

// a component as a library publishes it: its set, the props an instance of it starts with, the layers it brings (its
// text at `pad`, in `fill` bound to its own library's variable)
const component = (key, { name = 'Size=md, State=Default', set = 'Button', pad = 12, fill = 0, props = { ['Label#' + key]: { type: 'TEXT', value: 'Label' } }, kids, more = {} } = {}) => {
  const c = { type: 'COMPONENT', id: 'c' + key, key, name, remote: true, description: '', children: [], findAll: () => [], props, ...more };
  const definitions = Object.fromEntries(Object.entries(props).map(([k, p]) => [k, { type: p.type, defaultValue: p.value }]));
  c.parent = set ? { type: 'COMPONENT_SET', id: 's' + key, key: 's' + key, name: set, description: '', children: [], componentPropertyDefinitions: definitions } : null;
  if (!set) c.componentPropertyDefinitions = definitions;
  c.kids = kids || ((id) => [F('TEXT', 'Label', `I${id};${key}`, { x: pad, characters: 'Label', fontName: { family: 'Inter', style: 'Bold' }, fills: undefined, ranges: [{ start: 0, end: 5, fontName: { family: 'Inter', style: 'Bold' }, fontSize: 14, fills: solid(fill, 'V' + key) }] })]);
  return c;
};
// (as Figma: a swap keeps the instance's own name, fills and size, figma-fact:swap-replaces-children, and gives the
// component's own props, swapping back the instance's earlier ones; a text property writes its layer; set again on each clone)
const wire = (i) => {
  const swap = i.swapComponent, set = i.setProperties;
  i.kept = new Map();
  i.swapComponent = function (m) {
    if (m.throws) throw new Error('in swapComponent: refused');
    this.kept.set(this.comp.id, copy(this.componentProperties));
    swap.call(this, m);
    this.componentProperties = copy(this.kept.get(m.id) || m.props);
    if (this.onSwap) this.onSwap(m);
  };
  i.setProperties = function (p) { set.call(this, p); for (const [k, v] of Object.entries(p)) if (k.startsWith('Label')) { const t = this.findOne((x) => x.name === 'Label'); if (t) t.characters = v; } };
};
const wireAll = (root) => { for (const x of [root, ...root.findAll()]) if (x.type === 'INSTANCE') { wire(x); x.cloneHook = wireAll; } };
const instance = (id, main, { props = {}, words = 'Save' } = {}) => {
  const children = main.kids(id);
  for (const c of children) if (c.type === 'TEXT') { c.characters = words; c.ranges = [{ ...c.ranges[0], end: words.length }]; }
  const own = copy(main.props); for (const [k, v] of Object.entries(own)) if (k.startsWith('Label')) v.value = words;
  for (const [k, v] of Object.entries(props)) own[k].value = v;
  return F('INSTANCE', 'Button', id, { comp: main, componentProperties: own, children, fills: solid(0.5) });
};
const listed = (c) => ({ key: c.key, name: c.name, set: c.parent ? { key: c.parent.key, name: c.parent.name } : null });
const setUp = (children, officials, { hangs = false } = {}) => {
  const screen = F('FRAME', 'Home', '1:1', { children }), P = F('PAGE', 'Flows', 'P1', { children: [screen] });
  const fig = FAKE.figmaWith([P]);
  wireAll(screen);
  fig.imports = 0;
  fig.importComponentByKeyAsync = (key) => { fig.imports++; return hangs ? new Promise(() => {}) : Promise.resolve(officials.find((c) => c.key === key)); };
  globalThis.figma = fig;
  const W = new Function('FCA', 'figma', 'OVERRIDES', walkSrc)(FCA, fig, OVERRIDES);
  const LOOK = new Function('figma', 'W', lookSrc)(fig, W);
  const L = new Function('FCA', 'figma', 'W', 'RELINK', 'LOOK', src)(FCA, fig, W, RELINK, LOOK);
  const sources = { components: new Set(officials.flatMap((c) => [c.key, ...(c.parent ? [c.parent.key] : [])])) };
  const run = (opts = {}) => L.relinkForeign(screen, officials.map(listed), { sources, ...opts });
  // (only the file's own page is left)
  const clean = () => fig.root.children.length === 1 && fig.root.children[0] === P;
  return { screen, fig, run, clean };
};
const first = (r) => r.offered[0] || {};
{
  const old = component('old'), i = instance('1:2', old), t = setUp([i], [component('new')]), r = await t.run({ write: true, picks: { 'screen-foreign|1:2|': { take: 'keep', shown: 'something else' } } });
  const oldB = component('old'), b = instance('1:2', oldB), u = setUp([b], [component('new')]), q = await u.run({ write: true, picks: { [`screen-text|${b.children[0].id}|`]: { take: 'keep', shown: '' } } });
  ok('a part holding a layer the person kept is offered, never swapped', !q.swapped.length && /^holds Label, kept/.test(first(q).why) && b.comp === oldB && u.clean(), JSON.stringify(q));
  ok('kept by the person: never swapped, though the library\'s looks the same', !r.swapped.length && /^kept as it is/.test(first(r).why) && i.comp === old && t.clean(), JSON.stringify(r));
}

{
  const old = component('old'), off = component('new'), i = instance('1:2', old), t = setUp([i], [off]);
  const d = await t.run();
  ok('dry: an equal one would be swapped, its variables\' other ids aside; nothing on the screen changed, the page gone', d.dry && d.swapped.length === 1 && d.swapped[0].from === 'Button / Size=md, State=Default' && !d.offered.length && i.comp === old && !i.setCalls && t.fig.made === 1 && t.clean(), JSON.stringify(d));
  const w = await t.run({ write: true });
  ok('write: swapped, its text property kept under the official one\'s own key', w.written && w.swapped.length === 1 && i.comp === off && i.componentProperties['Label#new'].value === 'Save' && i.children[0].characters === 'Save' && t.clean(), JSON.stringify(w));
  ok('…and a second run finds nothing foreign', (await t.run()).swapped.length === 0);
}
{
  const i = instance('1:2', component('old')), t = setUp([i], [component('new', { pad: 16 })]), r = await t.run({ write: true });
  const x = (first(r).differs || []).find((q) => q.field === 'x');
  ok('another padding: offered with the text\'s place, never swapped', !r.written && x && x.from === 12 && x.to === 16 && x.layer === 'Button / Label' && first(r).key === 'screen-foreign|1:1' && i.comp.key === 'old' && t.clean(), JSON.stringify(r));
}
{
  const t = setUp([instance('1:2', component('old'))], [component('new', { fill: 0.01 })]), r = await t.run();
  ok('another text fill, however near: offered with it', !r.swapped.length && first(r).differs.length === 1 && first(r).differs[0].field === 'text' && first(r).differs[0].layer === 'Button / Label', JSON.stringify(r));
  ok('…its place inside the part said, not the part\'s own name', first(r).differs[0].at === 'Label' && /^Label text /.test(offersOf({ rows: [{ rule: 'screen-foreign', ...r }] }, {}).groups[0].alternatives[0].off), JSON.stringify(r));
}
{
  const icon = (key, data) => component(key, { set: null, name: 'Icon', props: {}, kids: (id) => [F('VECTOR', 'Vector', `I${id};${key}`, { fillGeometry: [{ windingRule: 'NONZERO', data }] })] });
  const r = await setUp([instance('1:2', icon('old', 'M 0 0 L 8 8'))], [icon('new', 'M 0 0 L 8 9')]).run();
  ok('an icon of the same name and size with another drawing: offered', !r.swapped.length && first(r).differs[0].field === 'fillGeometry', JSON.stringify(r));
  const s = await setUp([instance('1:2', icon('old', 'M 0 0 L 8 8'))], [icon('new', 'M 0 0 L 8.00001 8')]).run();
  ok('…and the same drawing within float noise swapped, a component in no set matched by its name', s.swapped.length === 1 && s.swapped[0].to === 'Icon', JSON.stringify(s));
}
{
  const r = await setUp([instance('1:2', component('old'))], [component('new', { name: 'Size=lg, State=Default' }), component('n2', { set: 'Button new' })]).run();
  ok('no counterpart: another variant and a near name are none', first(r).why === 'no component of that name' && first(r).to === null, JSON.stringify(r));
  const s = await setUp([instance('1:2', component('old'))], [component('a'), component('b')]).run();
  const both = offersOf({ rows: [{ rule: 'screen-foreign', ...s }] }, {}).groups[0];
  ok('…both listed as alternatives, told apart by key', both.alternatives.length === 2 && /: a$/.test(both.alternatives[0].off) && /: b$/.test(both.alternatives[1].off) && !both.none, JSON.stringify(both));
  ok('two of one name: offered, naming both, neither picked', !s.swapped.length && /^2 components of that name \(a, b\)$/.test(first(s).why), JSON.stringify(s));
  const o = await setUp([instance('1:2', component('old'))], [component('new', { name: 'State=Default, Size=md' })]).run();
  ok('the order of a variant\'s properties ignored', o.swapped.length === 1, JSON.stringify(o));
}
{
  const props = { 'Label#old': { type: 'TEXT', value: 'Label' }, 'Loading#old': { type: 'BOOLEAN', value: false } };
  const r = await setUp([instance('1:2', component('old', { props }), { props: { 'Loading#old': true } })], [component('new')]).run();
  ok('a property with no counterpart, set by the screen: a difference', !r.swapped.length && first(r).differs[0].field === 'property Loading' && first(r).differs[0].from === true, JSON.stringify(r));
  const s = await setUp([instance('1:2', component('old', { props }))], [component('new')]).run();
  ok('…at its default, none', s.swapped.length === 1, JSON.stringify(s));
}
{
  const old = component('old'), a = instance('1:2', old), b = instance('1:3', old), t = setUp([a, b], [component('new')], { hangs: true });
  const t0 = Date.now(), r = await t.run({ write: true, importMs: 50 });
  ok('an import that hangs: left with the step by hand, waited for once', /enable the library/.test(r.left.why) && r.left.key === 'screen-foreign|1:1' && r.offered.length === 2 && !r.written && t.fig.imports === 1 && a.comp === old && Date.now() - t0 < 5000 && t.clean(), JSON.stringify(r));
}
{
  // (the clone swaps the same; on the screen the swap makes the button wider)
  const old = component('old'), i = instance('1:2', old), b = instance('1:3', old), t = setUp([b, i], [component('new')]);
  i.onSwap = function (m) { if (this.id === '1:2') this.width = m.key === 'new' ? 120 : 100; };
  const r = await t.run({ write: true });
  ok('a write whose read back misses: swapped back, its look and text as they were, the rest not reached', r.restored === true && !r.stop && !r.written && /Button width/.test(r.left.why) && i.comp === old && i.width === 100 && i.componentProperties['Label#old'].value === 'Save' && i.children[0].characters === 'Save' && b.comp === old && r.offered.length === 2 && t.clean(), JSON.stringify(r));
  i.onSwap = function () { if (this.id === '1:2') this.width = 120; };
  const s = await t.run({ write: true });
  ok('…one that does not come back says so and stops', s.restored === false && s.stop === true && t.clean(), JSON.stringify(s));
}
{
  const i = instance('1:2', component('old')), t = setUp([i], [component('new', { more: { throws: true } })]), r = await t.run({ write: true });
  ok('a step that throws: not judged, the throwaway page removed', /^not judged: in swapComponent/.test(first(r).why) && t.fig.made === 1 && t.clean(), JSON.stringify(r));
}
{
  const i = instance('1:2', component('old')), t = setUp([i], [component('new')]);
  Object.defineProperty(i.children[0], 'opacity', { configurable: true, get() { throw new Error('no'); } });
  const r = await t.run();
  ok('a look that cannot be read: not judged, never taken as equal', !r.swapped.length && first(r).why === 'not judged: Button / Label opacity cannot be read', JSON.stringify(r));
}
{
  // a panel with a slot: its content kept by the swap, or replaced by another component that looks the same
  const inner = component('in', { set: null, name: 'Row', props: {} }), other = component('dflt', { set: null, name: 'Row', props: {} });
  const panel = (key, held) => component(key, { set: null, name: 'Panel', props: {}, kids: (id) => [F('SLOT', 'Body', `I${id};s${key}`, { children: [F('INSTANCE', 'Row', `${id}r${key}`, { comp: held, componentProperties: {} })] })] });
  const go = (held) => setUp([instance('1:2', panel('old', inner))], [panel('new', held), inner]).run();
  const kept = await go(inner), lost = await go(other);
  ok('slot content the clone shows kept: swapped', kept.swapped.length === 1, JSON.stringify(kept));
  ok('…replaced by another component that looks the same: offered, saying so', !lost.swapped.length && /slot content/.test(first(lost).why) && first(lost).differs[0].field === 'component', JSON.stringify(lost));
}
{
  // a foreign button in a slot of an official card: judged on a clone of the card, written in its place
  const card = component('card', { set: null, name: 'Card', props: {}, kids: () => [] }), i = instance('1:5', component('old'));
  const host = F('INSTANCE', 'Card', '1:4', { comp: card, componentProperties: {}, children: [F('SLOT', 'Body', 'I1:4;s', { children: [i] })] });
  const t = setUp([host], [card, component('new')]), w = await t.run({ write: true });
  ok('one in another instance\'s slot: judged on a clone of the whole instance, swapped', w.swapped.length === 1 && i.comp.key === 'new' && i.children[0].characters === 'Save' && t.clean(), JSON.stringify(w));
}
{
  const was = FCA.composedFrame, t = setUp([], []);
  FCA.composedFrame = async () => ({ findings: [{ kind: 'foreign', what: 'text style', name: 'Body', path: 'Home / Note', id: '9' }] });
  const r = await t.run(); FCA.composedFrame = was;
  ok('a foreign text style: offered, not this step\'s, no page made', first(r).why === 'a foreign variable or text style: not swapped by this step' && t.fig.made === 0, JSON.stringify(r));
}
// ---- the review of 1.15.0
{
  // (finding 2: an icon property nobody touched carried the old library's icon into the official button)
  const props = (key, icon) => ({ ['Label#' + key]: { type: 'TEXT', value: 'Label' }, ['Icon#' + key]: { type: 'INSTANCE_SWAP', value: icon } });
  const go = async (set) => { const i = instance('1:2', component('old', { props: props('old', 'old-icon') }), { props: set ? { 'Icon#old': set } : {} }); await setUp([i], [component('new', { props: props('new', 'new-icon') })]).run({ write: true }); return i; };
  const plain = await go(), chosen = await go('star');
  ok('a property at its default takes the official one\'s own; one the screen set is carried', plain.comp.key === 'new' && plain.componentProperties['Icon#new'].value === 'new-icon' && plain.componentProperties['Label#new'].value === 'Save' && chosen.componentProperties['Icon#new'].value === 'star', JSON.stringify([plain.componentProperties, chosen.componentProperties]));
}
{
  // (finding 3: what the screen set and the look does not show was lost, and said swapped)
  const go = async (change) => { const i = instance('1:2', component('old')); change(i); return setUp([i], [component('new')]).run(); };
  const hidden = (i) => { i.children.push(F('TEXT', 'Hint', 'I1:2;h', { visible: false, characters: 'Mine', fontName: { family: 'Inter', style: 'Bold' } })); i.overrides = [{ id: 'I1:2;h', overriddenFields: ['characters'] }]; };
  const link = await go((i) => { i.children[0].ranges[0].hyperlink = { type: 'URL', value: 'https://example.com' }; });
  ok('a link on its words: offered', !link.swapped.length && link.offered.length === 1, JSON.stringify(link));
  const h = await go(hidden);
  ok('a hidden layer\'s words: offered, naming the layer', !h.swapped.length && /characters on Button \/ Hint, hidden/.test(first(h).why), JSON.stringify(h));
  const proto = await go((i) => { i.reactions = [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }]; });
  ok('a prototype link: offered', !proto.swapped.length && /prototype link/.test(first(proto).why), JSON.stringify(proto));
  const field = await go((i) => { i.overrides = [{ id: '1:2', overriddenFields: ['exportSettings'] }]; });
  ok('any listed field the look does not compare: offered with it', !field.swapped.length && /exportSettings on Button/.test(first(field).why), JSON.stringify(field));
  const seen = await go((i) => { i.overrides = [{ id: i.children[0].id, overriddenFields: ['characters'] }]; });
  ok('…one it does compare is judged by the look', seen.swapped.length === 1, JSON.stringify(seen));
}
{
  // (a part resized on the screen, as most are: figma-fact:instance-resize-lists-root-only)
  const go = async (onSwap) => {
    const i = instance('1:2', component('old', { more: { boundVariables: { width: { type: 'VARIABLE_ALIAS', id: 'Vw' } } } })), t = setUp([i], [component('new')]);
    Object.assign(i, { width: 320, primaryAxisSizingMode: 'FIXED', boundVariables: {}, overrides: [{ id: '1:2', overriddenFields: ['boundVariables', 'height', 'primaryAxisSizingMode', 'width'] }], onSwap });
    return { i, r: await t.run({ write: true }) };
  };
  const kept = await go();
  ok('resized by the screen, and the swap keeps its size and sizing: swapped', kept.r.swapped.length === 1 && kept.i.comp.key === 'new', JSON.stringify(kept.r));
  const hug = await go(function () { this.primaryAxisSizingMode = 'AUTO'; });
  ok('…its sizing lost: offered with it', !hug.r.swapped.length && first(hug.r).differs[0].field === 'primaryAxisSizingMode' && hug.i.comp.key === 'old', JSON.stringify(hug.r));
  const bound = await go(function () { this.boundVariables = { width: { type: 'VARIABLE_ALIAS', id: 'Vn' } }; });
  ok('…a binding the screen had taken off back: offered with it', !bound.r.swapped.length && first(bound.r).differs[0].field === 'binding of width', JSON.stringify(bound.r));
}
console.log(`pass — ${n} of ${n} assertions`);
