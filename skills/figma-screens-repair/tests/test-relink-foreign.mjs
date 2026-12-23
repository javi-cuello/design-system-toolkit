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
import { offersOf, picksOf } from '../scripts/offers.mjs';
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
  const L = new Function('FCA', 'figma', 'W', 'RELINK', 'LOOK', 'OVERRIDES', src)(FCA, fig, W, RELINK, LOOK, OVERRIDES);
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
  ok('no variant of its name: the nearest in the set of that name offered, judged; a set of a near name is none', /^no component has every property/.test(first(r).why) && first(r).to === null && first(r).candidates.length === 1 && first(r).candidates[0].key === 'new' && first(r).candidates[0].off === 'Size md → lg', JSON.stringify(r));
  const none = await setUp([instance('1:2', component('old'))], [component('n2', { set: 'Button new' })]).run();
  ok('…and with that near name alone, no component', first(none).why === 'no component of that name' && !first(none).candidates, JSON.stringify(none));
  const s = await setUp([instance('1:2', component('old'))], [component('a'), component('b')]).run();
  const both = offersOf({ rows: [{ rule: 'screen-foreign', ...s }] }, {}).groups[0];
  ok('…both listed as alternatives, told apart by key', both.alternatives.length === 2 && both.alternatives[0].key === 'a' && both.alternatives[1].key === 'b' && !both.none, JSON.stringify(both));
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
  let hid = false; const main = i.getMainComponentAsync; i.getMainComponentAsync = async function () { return hid ? null : main.call(this); };
  i.onSwap = function (m) { if (this.id === '1:2') hid = m.key === 'new'; };
  const u = await t.run({ write: true }); i.getMainComponentAsync = main;
  ok('…a component nobody can read once swapped: swapped back, and a gap of the run', u.restored === true && /component, which cannot be read/.test(u.left.why) && i.comp === old && u.unstated.gaps.some((g) => /component, which cannot be read/.test(g.why)), JSON.stringify(u));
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
  ok('…and a gap of the run', JSON.stringify(r.unstated) === JSON.stringify({ gaps: [{ at: '1:2', kind: 'layer', why: first(r).why }], assisted: {} }), JSON.stringify(r.unstated));
  const u = setUp([instance('1:2', component('old'))], [component('new', { pad: 16 })]), picks = await u.run();
  const near = await setUp([instance('1:2', component('old'))], [component('new', { more: { throws: true } }), component('new2', { more: { throws: true } })]).run();
  ok('two of its name and neither can be judged: a gap saying why', near.offered.length === 1 && /^2 components/.test(first(near).why) && near.unstated.gaps.length === 1 && /refused/.test(near.unstated.gaps[0].why), JSON.stringify(near));
  ok('…where one offered for the person to pick is none', picks.offered.length === 1 && JSON.stringify(picks.unstated) === JSON.stringify({ gaps: [], assisted: {} }), JSON.stringify(picks));
}
{
  // a panel with a slot: its content kept by the swap, or replaced by another component that looks the same
  const inner = component('in', { set: null, name: 'Row', props: {} }), other = component('dflt', { set: null, name: 'Row', props: {} });
  const panel = (key, held) => component(key, { set: null, name: 'Panel', props: {}, kids: (id) => [F('SLOT', 'Body', `I${id};s${key}`, { children: [F('INSTANCE', 'Row', `${id}r${key}`, { comp: held, componentProperties: {} })] })] });
  const go = (held) => setUp([instance('1:2', panel('old', inner))], [panel('new', held), inner]).run();
  const kept = await go(inner), lost = await go(other);
  ok('slot content the clone shows kept: swapped', kept.swapped.length === 1, JSON.stringify(kept));
  ok('…replaced by another component that looks the same: offered, saying so', !lost.swapped.length && /content on Button \/ Body/.test(first(lost).why) && first(lost).differs[0].field === 'component', JSON.stringify(lost));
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
  ok('a foreign text style: another step\'s, no row and no page made', !r.offered.length && !r.swapped.length && t.fig.made === 0, JSON.stringify(r));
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
  ok('a hidden layer\'s words: offered, naming the layer', !h.swapped.length && /characters on Button \/ Hint, hidden/.test(first(h).why) && first(h).lost.length === 1, JSON.stringify(h));
  const lost = await go((i) => { i.overrides = [{ id: 'I1:2;gone', overriddenFields: ['characters'] }]; });
  ok('what the screen set on a layer nobody can find: offered, and a gap of the run', !lost.swapped.length && /cannot be found/.test(first(lost).why) && lost.unstated.gaps.length === 1 && lost.unstated.gaps[0].why === first(lost).why, JSON.stringify(lost));
  const proto = await go((i) => { i.reactions = [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }]; });
  ok('a prototype link the swap keeps: swapped', proto.swapped.length === 1, JSON.stringify(proto));
  const cut = await go((i) => { i.reactions = [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }]; i.onSwap = function () { this.reactions = []; }; });
  ok('…one it loses: offered, naming it', !cut.swapped.length && first(cut).lost[0] === 'reactions on Button', JSON.stringify(cut));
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
// ---- a part that differs, picked
const ask = (r) => offersOf({ rows: [{ rule: 'screen-foreign', ...r }] }, {});
const pickOne = (r, name) => { const o = ask(r); for (const g of o.groups) g.pick = name; return picksOf(o); };
{
  const i = instance('1:2', component('old')), t = setUp([i], [component('new', { pad: 16 })]), picks = pickOne(await t.run(), 'Button / Size=md, State=Default');
  const d = await t.run({ picks }), w = await t.run({ picks, write: true });
  ok('a part that differs, picked: planned in the dry run with what changes, nothing written', d.swapped.length === 1 && d.swapped[0].pick === 'Button / Size=md, State=Default' && d.swapped[0].differs.length === 1 && d.dry, JSON.stringify(d));
  ok('…written, held to what the clone showed, its words kept', w.written && i.comp.key === 'new' && i.children[0].x === 16 && i.children[0].characters === 'Save' && t.clean(), JSON.stringify(w));
}
{
  // (the clone shows the text at 16; the screen's own swap widens the button too)
  const i = instance('1:2', component('old')), t = setUp([i], [component('new', { pad: 16 })]), picks = pickOne(await t.run(), 'new');
  i.onSwap = function (m) { if (this.id === '1:2') this.width = m.key === 'new' ? 120 : 100; };
  const w = await t.run({ picks, write: true });
  ok('a picked one that shows something else than its clone did: swapped back, said', !w.written && w.restored === true && i.comp.key === 'old' && i.width === 100 && i.children[0].x === 12, JSON.stringify(w));
}
{
  // (the screen centres it: the picked one is wider, so it stands elsewhere, which is no miss)
  const i = instance('1:2', component('old')), t = setUp([i], [component('new', { pad: 16 })]);
  const lay = (x) => { Object.defineProperty(x, 'width', { configurable: true, enumerable: true, get() { return this.comp.key === 'new' ? 120 : 100; }, set() {} }); Object.defineProperty(x, 'x', { configurable: true, enumerable: true, get() { return this.parent === t.screen ? (400 - this.width) / 2 : 0; }, set() {} }); };
  lay(i); i.cloneHook = (x) => { wireAll(x); lay(x); }; t.screen.layoutMode = 'VERTICAL';
  const w = await t.run({ picks: pickOne(await t.run(), 'new'), write: true });
  ok('a picked one of another size where the screen lays it out: written, moved by the layout', w.written && i.comp.key === 'new' && i.x === 140, JSON.stringify(w));
}
{
  const i = instance('1:2', component('old')), picks = pickOne(await setUp([i], [component('new', { pad: 16 })]).run(), 'new'), t = setUp([i], [component('new', { pad: 20 })]), w = await t.run({ picks, write: true });
  ok('the library\'s part changed since the pick: offered again, saying so', !w.swapped.length && /changed since the pick/.test(first(w).refused) && i.comp.key === 'old', JSON.stringify(w));
}
{
  // (nine layers differ: the ninth is past the eight a row lists, and only it changes after the pick)
  const many = (key, last) => component(key, { set: null, name: 'Many', props: {}, kids: (id) => Array.from({ length: 9 }, (_, k) => F('FRAME', 'L' + k, `I${id};${key}${k}`, { x: key === 'old' ? 0 : k === 8 ? last : 5 })) });
  const i = instance('1:2', many('old')), r = await setUp([i], [many('new', 5)]).run(), picks = pickOne(r, 'new'), w = await setUp([i], [many('new', 9)]).run({ picks, write: true });
  ok('a difference past the eighth changed since the pick: offered again', first(r).differs.length === 8 && first(r).more === 1 && !w.swapped.length && /changed since the pick/.test(first(w).refused), JSON.stringify(w));
}
{
  const i = instance('1:2', component('old')), t = setUp([i], [component('lg', { name: 'Size=lg, State=Default' }), component('sm', { name: 'Size=sm, State=Hover' })]), r = await t.run(), g = ask(r).groups[0];
  ok('no exact name: the variant with fewer unlike properties first, each keyed', g.alternatives.map((a) => a.key + a.rank).join() === 'lg1,sm2' && /^Size md → lg/.test(g.alternatives[0].off), JSON.stringify(g));
  const un = await t.run({ picks: pickOne(r, 'lg'), write: true, approved: {} });
  ok('…picked, but not in the dry run the go was given on: offered, nothing written', !un.swapped.length && /not in the dry run/.test(first(un).why) && i.comp.key === 'old', JSON.stringify(un));
  const w = await t.run({ picks: pickOne(r, 'lg'), write: true });
  ok('…one of them picked: swapped to it', w.swapped.length === 1 && w.swapped[0].to === 'Button / Size=lg, State=Default' && i.comp.key === 'lg' && i.children[0].characters === 'Save', JSON.stringify(w));
}
{
  const i = instance('1:2', component('old')), t = setUp([i], [component('a'), component('b')]), r = await t.run();
  ok('two of one name: a pick by name says to pick by key', (() => { try { pickOne(r, 'Button / Size=md, State=Default'); return false; } catch (e) { return /pick one by its key/.test(e.message); } })());
  const w = await t.run({ picks: pickOne(r, 'b'), write: true });
  ok('…by its key: swapped to that one', w.swapped.length === 1 && i.comp.key === 'b', JSON.stringify(w));
}
{
  // (what the screen set would go: no key to pick it by, and a pick written by hand is refused by the step too)
  const i = instance('1:2', component('old', { props: { 'Label#old': { type: 'TEXT', value: 'Label' }, 'Loading#old': { type: 'BOOLEAN', value: false } } }), { props: { 'Loading#old': true } });
  const t = setUp([i], [component('new')]), r = await t.run(), g = ask(r).groups[0];
  ok('a pick that would lose what the screen set: no key, by hand, the loss named', !g.alternatives[0].key && /would lose what the screen set: property Loading/.test(g.alternatives[0].off) && (() => { try { pickOne(r, g.alternatives[0].name); return false; } catch (e) { return /by hand/.test(e.message); } })(), JSON.stringify(g));
  const w = await t.run({ write: true, picks: { 'screen-foreign|1:2|': { take: 'new', name: 'x', shown: g.layers[0].shown, screen: '1:1' } } });
  ok('…and given by hand, refused', !w.swapped.length && /would lose/.test(first(w).refused) && i.comp.key === 'old', JSON.stringify(w));
}
{
  const old = component('old'), t = setUp([instance('1:2', old, { words: 'Save' }), instance('1:3', old, { words: 'Send' })], [component('new', { pad: 16 })]);
  ok('two buttons with other words, the same difference: one question', ask(await t.run()).groups.length === 1);
}
{
  // (picked before; the next run cannot reach the library: the answer is not lost)
  const old = component('old'), i = instance('1:2', old), picks = pickOne(await setUp([i], [component('new', { pad: 16 })]).run(), 'new'), r = await setUp([i], [component('new', { pad: 16 })], { hangs: true }).run({ picks, importMs: 20 });
  const o = offersOf({ answers: picks, rows: [{ rule: 'screen-foreign', ...r }] }, {});
  ok('a library that did not answer: the pick handed on', Object.values(picksOf(o))[0].take === 'new', JSON.stringify(o));
}
{
  // (met live: another library's button, its words set, its width hugging them: "width" and "Label" read as what a swap loses)
  const words = { 'Label text#new': { type: 'TEXT', value: 'Label' } }, relabelled = (more = {}) => { const i = instance('1:2', component('old')); return Object.assign(i, { layoutSizingHorizontal: 'HUG', overrides: [{ id: '1:2', overriddenFields: ['width'] }], ...more }); };
  const grows = function (m) { this.width = m.key === 'new' ? 120 : 100; };
  const i = relabelled({ onSwap: grows }), t = setUp([i], [component('new', { props: words, pad: 16 })]), r = await t.run();
  ok('the one text of a part goes to the one text of the other, whatever each calls it; a width that hugs the words is no loss, and is said', !first(r).lost && first(r).differs.some((d) => d.field === 'width') && !first(r).differs.some((d) => /^property/.test(d.field)), JSON.stringify(r));
  const w = await t.run({ picks: pickOne(r, 'new'), write: true });
  ok('…picked: swapped, its words kept', w.swapped.length === 1 && i.componentProperties['Label text#new'].value === 'Save' && i.children[0].characters === 'Save', JSON.stringify(w));
  const fixed = await setUp([relabelled({ layoutSizingHorizontal: 'FIXED', onSwap: grows })], [component('new', { props: words })]).run();
  ok('…a width the screen fixed is one', /^width on/.test((first(fixed).lost || [])[0] || ''), JSON.stringify(fixed));
  // (the other library's one text is a count beside a plain label: the words would show in the count)
  const count = component('new', { props: words, kids: (id) => [...component('old').kids(id), { ...component('old').kids(id)[0], id: `I${id};count`, name: 'Count', characters: '0' }] });
  const beside = await setUp([relabelled()], [count]).run();
  ok('…words that would show elsewhere than they did are a loss, named', /property Label/.test((first(beside).lost || [])[0] || ''), JSON.stringify(beside));
  const unseen = relabelled(); unseen.children[0].characters = 'Plain';
  const quiet = await setUp([unseen], [component('new', { props: words })]).run();
  ok('…and so are words the part did not show', !quiet.swapped.length && /property Label/.test((first(quiet).lost || [])[0] || ''), JSON.stringify(quiet));
  const two = await setUp([instance('1:2', component('old'))], [component('new', { props: { ...words, 'Hint#new': { type: 'TEXT', value: 'Hint' } } })]).run();
  ok('…and with two texts to choose from, none is guessed', /property Label/.test((first(two).lost || [])[0] || ''), JSON.stringify(two));
}
// (a run that must come back by itself: one that does not is said, not waited for)
const soon = (p) => { let t; return Promise.race([p, new Promise((r) => { t = setTimeout(() => r({ swapped: [], applied: [], offered: [], hung: true }), 1500); })]).finally(() => clearTimeout(t)); };
{
  // (a font load that hangs on the clone, then an answer that never comes on the live part)
  const old = component('old'), i = instance('1:2', old), t = setUp([i], [component('new')]); t.fig.loadFontAsync = () => new Promise(() => {});
  const r = await soon(t.run({ write: true, importMs: 20 }));
  ok('a font load that hangs on the clone: offered in time, the page gone', !r.hung && !r.written && /did not answer in time/.test(first(r).why) && i.comp === old && t.clean(), JSON.stringify(r));
  const live = (hangs) => { const p = instance('1:2', old), u = setUp([p], [component('new')]), main = p.getMainComponentAsync; p.getMainComponentAsync = function () { return this === p && hangs(p) ? new Promise(() => {}) : main.call(this); }; return { p, u }; };
  const a = live((p) => p.comp !== old), q = await soon(a.u.run({ write: true, importMs: 20 }));
  ok('an answer that never comes on the live part: swapped back, said', !q.hung && !q.swapped.length && q.restored && !q.stop && /did not answer in time, swapped back/.test(first(q).why) && a.p.comp === old && a.u.clean(), JSON.stringify(q));
  let swapped = false; const b = live((p) => (swapped = swapped || p.comp !== old)), s = await soon(b.u.run({ write: true, importMs: 20 }));
  ok('…nor once swapped back: the run stops, the part its old component again', !s.hung && s.restored === false && s.stop && /not back as it was/.test(first(s).why) && b.p.comp === old && b.u.clean(), JSON.stringify(s));
}
{
  const i = instance('1:2', component('old')), t = setUp([i], [component('new')]); let edits = 0;
  // (a person's edit while the clone is judged)
  i.onSwap = function () { if (this !== i && !edits++) { i.componentProperties['Label#old'].value = 'Send'; i.children[0].characters = 'Send'; } };
  const r = await t.run({ write: true });
  ok('a label edited while the clone was judged: offered to run again, the edit kept', edits > 0 && !r.written && /changed while it was being judged, run again/.test(first(r).why) && i.children[0].characters === 'Send' && i.comp.key === 'old' && t.clean(), JSON.stringify(r));
}
{
  // (as Figma's typings have it: setProperties takes a variable's alias, the binding is read back beside the value)
  const alias = { type: 'VARIABLE_ALIAS', id: 'V:words' }, bound = (x, key) => (((x.componentProperties[key] || {}).boundVariables || {}).value || {}).id;
  const world = (takes) => {
    const i = instance('1:2', component('old')); i.componentProperties['Label#old'].boundVariables = { value: alias };
    const t = setUp([i], [component('new')]);
    const binds = (x) => { const set = x.setProperties; x.setProperties = function (p) { set.call(this, Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v && v.type ? 'Save' : v]))); for (const [k, v] of Object.entries(p)) if (v && v.type && takes) this.componentProperties[k].boundVariables = { value: v }; }; x.cloneHook = (c) => { wireAll(c); binds(c); }; };
    binds(i); t.fig.variables = { ...t.fig.variables, getVariableByIdAsync: async (id) => ({ id }), createVariableAlias: (v) => ({ type: 'VARIABLE_ALIAS', id: v.id }) };
    return { i, t };
  };
  const a = world(true), r = await a.t.run({ write: true });
  ok('a property bound to a variable: bound on the official one too', r.written && a.i.comp.key === 'new' && bound(a.i, 'Label#new') === 'V:words' && a.i.componentProperties['Label#new'].value === 'Save', JSON.stringify(r));
  const b = world(false), q = await b.t.run({ write: true });
  ok('…where it does not take: a loss, named', !q.written && /binding of property Label/.test((first(q).lost || [])[0] || '') && bound(b.i, 'Label#old') === 'V:words' && b.t.clean(), JSON.stringify(q));
}
{
  // (a boolean and a swap of one name on a nested part)
  const row = component('row', { set: null, name: 'Row', props: {} });
  const holds = (key, ids, two) => component(key, { set: null, name: 'Card', props: {}, kids: (id) => [F('INSTANCE', 'Row', 'I' + id + ';' + key, { comp: row, componentProperties: { ['Icon#' + ids[0]]: { type: 'BOOLEAN', value: true }, ['Icon#' + ids[1]]: two ? { type: 'BOOLEAN', value: true } : { type: 'INSTANCE_SWAP', value: 'x' } } })] });
  const card = (two) => { const i = instance('1:2', holds('old', [1, 2], two)); i.children[0].componentProperties['Icon#1'].value = false; i.overrides = [{ id: i.children[0].id, overriddenFields: ['componentProperties'] }]; return i; };
  const i = card(), t = setUp([i], [holds('new', [3, 4])]), r = await t.run({ write: true });
  ok('a nested part\'s boolean beside a swap of the same name: its change is a loss, named', !r.written && /^property Icon on/.test((first(r).lost || [])[0] || '') && i.comp.key === 'old', JSON.stringify(r));
  const two = await setUp([card(true)], [holds('new', [3, 4], true)]).run();
  ok('…two of one name and kind: not judged, said', !two.swapped.length && /two of its properties are named Icon/.test(first(two).why), JSON.stringify(two));
}
{
  const panel = (key, more = {}) => component(key, { set: null, name: 'Panel', props: {}, kids: (id) => [F('SLOT', 'Body', 'I' + id + ';s' + key, { children: [F('RECTANGLE', 'Note', id + 'n' + key, { visible: false, fills: solid(0), ...more })] })] });
  const same = await setUp([instance('1:2', panel('old'))], [panel('new')]).run();
  ok('a slot\'s hidden layer the same in both: swapped', same.swapped.length === 1 && same.swapped[0].take === 'new' && same.swapped[0].mark === 'same', JSON.stringify(same));
  const i = instance('1:2', panel('old')); i.children[0].children[0].fills = solid(1);
  const r = await setUp([i], [panel('new')]).run({ write: true });
  ok('…its own fill set on the screen: a loss, said', !r.written && /^content on/.test((first(r).lost || [])[0] || ''), JSON.stringify(r));
}
{
  const i = instance('1:2', component('old')); i.children[0].ranges[0].openTypeFeatures = { TNUM: true };
  const r = await setUp([i], [component('new')]).run({ write: true });
  ok('a text\'s OpenType features the official one does not have: offered with them', !r.written && first(r).differs.some((d) => d.field === 'features'), JSON.stringify(r));
}
console.log(`pass — ${n} of ${n} assertions`);
