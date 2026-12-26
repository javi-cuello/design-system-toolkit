// Step 2's detached frames (scripts/relink-detached.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the
// audit's own finder and the shared walk: a frame replaced by an instance of the component Figma says it was detached
// from, only when a clone shows the same.
//   node skills/figma-screens-repair/tests/test-relink-detached.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as OVERRIDES from '../../../tools/shared/overrides.mjs';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import { offersOf, picksOf } from '../scripts/offers.mjs';
import { commentedNodes, foreignGiven, relinkRules, relinkScript } from '../scripts/session.mjs';
import { publishedKeys } from '../../../tools/shared/screens-session.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const script = (f) => fs.readFileSync(path.join(HERE, '..', 'scripts', f), 'utf8');
const walkSrc = fs.readFileSync(path.join(ROOT, 'tools/shared/screens-walk.js'), 'utf8');
const RELINK = new Function(script('relink-book.js'))();
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const solid = (r) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0, b: 0 } }];
const box = { x: 0, y: 0, width: 100, height: 40, opacity: 1, strokes: [], effects: [] };
const F = (type, name, id, extra = {}) => FAKE.L(type, name, id, { ...box, fills: [], ...extra });
const font = { family: 'Inter', style: 'Bold' };
const text = (name, id, words, extra = {}) => F('TEXT', name, id, { characters: words, fontName: font, fills: undefined, ranges: [{ start: 0, end: words.length, fontName: font, fontSize: 14, fills: solid(0) }], ...extra });

// a button's layers as its component gives them, or as a frame detached from it holds them
const layers = ({ words = 'Label', icon = true, hint = 'Hint', refs = null } = {}) => (id) => [
  text('Label', id + ';l', words, refs ? { componentPropertyReferences: { characters: 'Label#1' } } : {}),
  F('RECTANGLE', 'Dot', id + ';d', { visible: icon, ...(refs ? { componentPropertyReferences: { visible: 'Dot#1' } } : {}) }),
  text('Hint', id + ';h', hint, { visible: false }),
];
const sizing = { layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', layoutGrow: 0, layoutAlign: 'INHERIT', layoutPositioning: 'AUTO' };
const component = (key, { name = 'Button', set = null, fill = 0.5, kids = layers({ refs: true }) } = {}) => ({
  type: 'COMPONENT', id: 'c' + key, key, name, remote: true, description: '', children: [], findAll: () => [], parent: set ? { type: 'COMPONENT_SET', id: 's' + set, key: set, name: 'Button', children: [] } : null,
  props: { 'Label#1': { type: 'TEXT', value: 'Label' }, 'Dot#1': { type: 'BOOLEAN', value: true } }, look: { ...box, ...sizing, fills: solid(fill) }, kids,
});
const detached = (id, info = 'btn', { words, icon, hint, ...extra } = {}) => F('FRAME', 'Button', id, { ...sizing, fills: solid(0.5), children: layers({ words, icon, hint })(id), detachedInfo: typeof info === 'string' ? { type: 'library', componentKey: info } : info, x: 20, y: 30, ...extra });
const listed = (c) => ({ key: c.key, name: c.name, set: c.parent ? { key: c.parent.key, name: c.parent.name } : null });
const setUp = (children, comps, { hangs = false, screenIs = {} } = {}) => {
  const screen = F('FRAME', 'Home', '1:1', { children, ...screenIs }), P = F('PAGE', 'Flows', 'P1', { children: [screen] }), fig = FAKE.figmaWith([P]);
  fig.currentPage = P; fig.imports = 0;
  for (const c of comps) FAKE.placeable(c, () => fig.currentPage);
  fig.importComponentByKeyAsync = (key) => { fig.imports++; return hangs ? new Promise(() => {}) : Promise.resolve(comps.find((c) => c.key === key)); };
  globalThis.figma = fig;
  const W = new Function('FCA', 'figma', 'OVERRIDES', walkSrc)(FCA, fig, OVERRIDES), RELINK = new Function(script('relink-book.js'))();
  const LOOK = new Function('figma', 'W', script('relink-look.js'))(fig, W);
  const L = new Function('FCA', 'figma', 'W', 'RELINK', 'LOOK', script('relink-detached.js'))(FCA, fig, W, RELINK, LOOK);
  // (only the file's own page is left, and on it only the screen: no instance forgotten on the open page)
  return { screen, fig, P, RELINK, run: (o = {}) => L.relinkDetached(screen, comps.map(listed), { comments: { ids: [] }, ...o }), clean: () => fig.root.children.length === 1 && P.children.length === 1 && P.children[0] === screen };
};
const first = (r) => r.offered[0] || {};
{
  // (a frame the person kept, whatever it shows since, though an instance would look the same)
  const f = detached('1:2'), t = setUp([f], [component('btn')]), picks = { 'screen-detached|1:2|': { take: 'keep', shown: 'something else' } }, r = await t.run({ write: true, picks });
  ok('kept by the person: never replaced, though an instance looks the same', !r.replaced.length && /^kept as it is/.test(first(r).why) && t.screen.children[0] === f && !f.removed && f.visible && t.clean(), JSON.stringify(r));
}
const btn = () => component('btn');
{
  // (a layer inside it, or a value of its own, answered on another step's row: the swap would take it away)
  for (const [k, why] of [['screen-text|1:2;l|', /^holds Label, kept/], ['screen-unbound|1:2|paddingTop', /^a value of it is kept/]]) {
    const f = detached('1:2'), t = setUp([f], [btn()]), r = await t.run({ write: true, picks: { [k]: { take: 'keep', shown: '' } } });
    ok('a frame holding what the person kept is offered, never replaced: ' + k, !r.replaced.length && why.test(first(r).why) && t.screen.children[0] === f && t.clean(), JSON.stringify(r));
  }
}

{
  const before = F('RECTANGLE', 'Before', '1:8'), after = F('RECTANGLE', 'After', '1:9'), f = detached('1:2'), t = setUp([before, f, after], [btn()]), d = await t.run();
  ok('dry: an exact one would be replaced, nothing on the screen touched', d.dry && d.replaced.length === 1 && d.replaced[0].to === 'Button' && !d.offered.length && t.screen.children[1] === f && f.visible === true && t.clean(), JSON.stringify(d));
  ok('…its row says what it takes, for the write to be held to', d.replaced[0].take === 'btn' && d.replaced[0].mark === 'same', JSON.stringify(d));
  const w = await t.run({ write: true }), i = t.screen.children[1];
  ok('write: an instance of it in the frame\'s place, the frame gone', w.written && w.replaced.length === 1 && i.type === 'INSTANCE' && i.comp.key === 'btn' && i.x === 20 && i.y === 30 && t.screen.children.map((c) => c.name).join() === 'Before,Button,After' && f.removed && t.clean(), JSON.stringify(w));
  const again = await t.run();
  ok('…and a second run finds nothing detached', !again.replaced.length && !again.offered.length);
}
{
  const f = detached('1:2', 'btn', { words: 'Save', icon: false }), t = setUp([f], [btn()]), w = await t.run({ write: true }), i = t.screen.children[0];
  ok('its words and a hidden part carried into the component\'s properties', w.written && i.componentProperties['Label#1'].value === 'Save' && i.componentProperties['Dot#1'].value === false && i.children[0].characters === 'Save' && i.children[1].visible === false, JSON.stringify(w));
}
{
  const f = detached('1:2', 'btn', { fills: solid(0.51) }), t = setUp([f], [btn()]), w = await t.run({ write: true });
  ok('a changed colour, however near: offered with it, the frame untouched', !w.written && !w.replaced.length && first(w).differs.length === 1 && first(w).differs[0].field === 'fills' && first(w).key === 'screen-detached|1:1' && t.screen.children[0] === f && f.visible === true && t.clean(), JSON.stringify(w));
}
{
  // (in auto layout, filling: the parent lays out what is visible, so the two are never both shown)
  const f = detached('1:2', 'btn', { layoutSizingHorizontal: 'FILL', layoutGrow: 1, width: 300, y: 0 }), t = setUp([f, F('RECTANGLE', 'After', '1:9')], [btn()], { screenIs: { layoutMode: 'HORIZONTAL' } });
  const flow = (s) => {
    const lay = (c, i) => { Object.defineProperty(c, 'x', { configurable: true, enumerable: true, get() { const k = this.parent.children; return k.slice(0, k.indexOf(this)).filter((y) => y.visible !== false).reduce((a, y) => a + y.width, 0); }, set() {} }); if (i) Object.defineProperty(c, 'width', { configurable: true, enumerable: true, get() { return this.layoutSizingHorizontal === 'FILL' ? 300 : 100; }, set() {} }); };
    s.children.forEach((c) => lay(c, c.type === 'FRAME'));
    const put = Object.getPrototypeOf(s).insertChild || s.insertChild; s.insertChild = function (k, c) { put.call(this, k, c); lay(c, true); };
    s.cloneHook = flow;
  };
  flow(t.screen);
  const w = await t.run({ write: true }), i = t.screen.children[0];
  ok('one that fills its parent: its sizing kept, what follows it still in place', w.written && i.type === 'INSTANCE' && i.layoutSizingHorizontal === 'FILL' && i.layoutGrow === 1 && t.screen.children[1].x === 300 && t.clean(), JSON.stringify(w));
}
{
  const why = async (f, comps = [btn()], more = []) => { const t = setUp([f, ...more], comps), r = await t.run({ write: true }); assert.ok(!r.replaced.length && t.screen.children[0] === f && f.visible === true && t.clean(), JSON.stringify(r)); return { ...first(r), imports: t.fig.imports, offers: r.offered }; };
  ok('a component of this file: offered', /component of this file/.test((await why(detached('1:2', { type: 'local', componentId: '9:9' }))).why));
  ok('a key the library lacks: offered, never matched by its name', /no component of the key .*\(gone\)/.test((await why(detached('1:2', 'gone'))).why));
  const link = (to) => [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: to }] }];
  const on = await why(detached('1:2', 'btn', { reactions: link('1:9') })), child = detached('1:2'); child.children[0].reactions = link('1:9');
  const at = await why(detached('1:2'), [btn()], [F('RECTANGLE', 'Go', '1:9', { reactions: link('1:2') })]);
  ok('a prototype link on it, in it, or pointing at it: offered before any import', /starts at Button,/.test(on.why) && /starts at Button \/ Label/.test((await why(child)).why) && /points at Button/.test(at.why) && at.imports === 0, JSON.stringify([on, at]));
  const h = await why(detached('1:2', 'btn', { hint: 'Mine' }));
  ok('a hidden layer with other words: offered, naming it', /^Button \/ Hint, hidden holds other words/.test(h.why), JSON.stringify(h));
  // (the class: every property in the table, on every layer, never a list of the cases met)
  const odd = async (name, change, said) => { const f = detached('1:2'); change(f); const r = await why(f); ok('offered: ' + name, said.test(r.why || ''), JSON.stringify(r)); };
  await odd('its own scrolling', (f) => { f.overflowDirection = 'VERTICAL'; }, /Button holds other overflowDirection/);
  await odd('its own padding', (f) => { f.paddingLeft = 12; }, /holds other paddingLeft/);
  await odd('a timeline of its own', (f) => { f.timelines = [{ id: 'own', duration: 1 }]; }, /holds other timelines/);
  await odd('an invisible paint', (f) => { f.fills = [...f.fills, { type: 'SOLID', visible: false, opacity: 1, color: { r: 1, g: 0, b: 0 } }]; }, /holds other fills/);
  await odd('a layer\'s constraints', (f) => { f.children[1].constraints = { horizontal: 'STRETCH', vertical: 'MIN' }; }, /Button \/ Dot holds other constraints/);
  await odd('a layer\'s least width', (f) => { f.children[0].minWidth = 80; }, /Button \/ Label holds other minWidth/);
  await odd('a hidden layer resized', (f) => { f.children[2].width = 55; }, /Button \/ Hint, hidden holds other width/);
  await odd('plugin data on a layer', (f) => { f.children[1].pluginData = { k: 'v' }; }, /Button \/ Dot holds other pluginData/);
  await odd('a property that cannot be read, on a hidden layer', (f) => { Object.defineProperty(f.children[2], 'exportSettings', { configurable: true, enumerable: true, get() { throw new Error('no'); } }); }, /^not judged: .*Hint, hidden exportSettings cannot be read/);
  await odd('a layer whose visibility is bound', (f) => { f.boundVariables = { visible: { type: 'VARIABLE_ALIAS', id: 'V1' } }; }, /holds other boundVariables/);
  const clicks = btn(); clicks.kids = (id) => { const k = layers({ refs: true })(id); k[1].reactions = link('9:9'); return k; };
  ok('a prototype link the component would bring: offered', /Button \/ Dot holds other reactions/.test((await why(detached('1:2'), [clicks])).why || ''));
  const grid = setUp([detached('1:2')], [btn()], { screenIs: { layoutMode: 'GRID' } });
  ok('in a grid: offered', /in a grid/.test(first(await grid.run({ write: true })).why) && grid.clean());
  const extra = detached('1:2'); extra.children.push(text('Old', '1:2;o', 'Old', { visible: false }));
  ok('…one the component lacks: offered', /Button \/ Old, hidden is not in the component/.test((await why(extra)).why));
  const bound = await why(detached('1:2', 'btn', { boundVariables: { opacity: { type: 'VARIABLE_ALIAS', id: 'V1' } } }));
  ok('a variable of its own, looking the same: offered', /holds other boundVariables than the component/.test(bound.why), JSON.stringify(bound));
  // (what no property of a layer shows)
  const beside = (words, extra) => text('See', '1:9', words, extra), aim = { type: 'NODE', value: '1:2' };
  ok('a text\'s link to it, on the whole text or a part of it: offered', /text's link points at Button,/.test((await why(detached('1:2'), [btn()], [beside('See', { hyperlink: aim })])).why) && /points at Button,/.test((await why(detached('1:2'), [btn()], [beside('See it', { hyperlink: Symbol('mixed'), ranges: [{ start: 0, end: 3 }, { start: 3, end: 6, hyperlink: aim }] })])).why));
  await odd('a layer of a kind the table does not cover', (f) => { f.children[1].type = 'MEDIA'; }, /a kind this step does not compare \(MEDIA, Dot\)/);
  await odd('a dev resource on a layer', (f) => { f.children[1].devResources = [{ name: 'Ticket', url: 'u' }]; }, /a dev resource is attached in it \(Ticket\)/);
  await odd('dev resources that cannot be read', (f) => { f.children[1].findAll = () => []; Object.defineProperty(f.children[1], 'devResources', { get() { throw new Error('no access'); } }); }, /^not judged: no access/);
  const onPath = (words) => (id) => [F('TEXT_PATH', 'Arc', id + ';p', { characters: words, getStyledTextSegments: () => [{ start: 0, end: words.length, fontSize: 14 }] })], arc = detached('1:2'); arc.children = onPath('Mine')('1:2');
  ok('text on a path with other words: offered', /Arc holds other words/.test((await why(arc, [component('btn', { kids: onPath('Label') })])).why || ''));
  const ruled = detached('1:2'), mt = setUp([ruled], [btn()]); mt.P.measurements = [{ start: { node: ruled.children[0] }, end: { node: mt.screen } }];
  ok('a measurement drawn on a layer of it: offered', /measurement is drawn on Button \/ Label/.test(first(await mt.run({ write: true })).why) && mt.screen.children[0] === ruled);
  const bar = detached('1:2'), scrolls = setUp([F('RECTANGLE', 'Body', '1:9'), bar], [btn()], { screenIs: { numberOfFixedChildren: 1 } });
  ok('fixed while its parent scrolls: offered', /fixed while Home scrolls/.test(first(await scrolls.run({ write: true })).why) && scrolls.screen.children[1] === bar);
  const low = setUp([detached('1:2'), F('RECTANGLE', 'Bar', '1:9')], [btn()], { screenIs: { numberOfFixedChildren: 1 } }), lowR = await low.run({ write: true });
  ok('…one that scrolls beside a fixed layer: replaced', lowR.written && low.screen.numberOfFixedChildren === 1, JSON.stringify(lowR));
  const moves = setUp([detached('1:2'), F('RECTANGLE', 'Bar', '1:9')], [btn()], { screenIs: { numberOfFixedChildren: 1 } });
  const drift = (s) => { const put = s.insertChild; s.insertChild = function (k, c) { put.call(this, k, c); this.numberOfFixedChildren = 2; }; s.cloneHook = drift; }; drift(moves.screen);
  ok('…offered where the replacement would move what is fixed', /keeps fixed when scrolling changes/.test(first(await moves.run({ write: true })).why) && moves.screen.numberOfFixedChildren === 1);
  const threw = detached('1:2'); Object.defineProperty(threw.children[0], 'opacity', { configurable: true, get() { throw new Error('no'); } });
  ok('a look that cannot be read: not judged', /^not judged: .*opacity cannot be read/.test((await why(threw)).why));
  const both = setUp([detached('1:2', 'gone'), threw], [btn()]); threw.id = '1:3';
  const r = await both.run({ write: true });
  ok('…and it alone is a gap of the run: a key the library lacks is the person\'s to pick', r.offered.length === 2 && JSON.stringify(r.unstated) === JSON.stringify({ gaps: [{ at: '1:3', kind: 'layer', why: r.offered.find((o) => o.id === '1:3').why }], assisted: {} }), JSON.stringify(r));
}
{
  // (inside an instance, and in its slot: each said for what it is; neither can take a new layer here)
  const at = async (box) => { const f = detached('1:5'), t = setUp([box(f)], [btn()]), FC = FCA.composedFrame; FCA.composedFrame = async () => ({ findings: [{ kind: 'detached', by: 'figma', id: '1:5', path: 'Home / Card / Button' }] }); try { return { r: await t.run({ write: true }), f, t }; } finally { FCA.composedFrame = FC; } };
  const own = await at((f) => F('INSTANCE', 'Card', '1:4', { comp: btn(), overrides: [], children: [f] }));
  ok('inside an instance: offered, its layers its component\'s', /inside the instance Card, whose layers are its component's/.test(first(own.r).why) && own.f.visible && !own.r.written && own.t.fig.imports === 0, JSON.stringify(own.r));
  const slot = await at((f) => F('INSTANCE', 'Card', '1:4', { comp: btn(), overrides: [], children: [F('SLOT', 'Content', '1:4;s', { children: [f] })] }));
  ok('…in its slot: offered as the screen\'s own content', /in a slot of a placed component \(Content\)/.test(first(slot.r).why) && !/its component's/.test(first(slot.r).why), JSON.stringify(slot.r));
}
{
  // (a button with an icon its Icon property swaps, the frame's swapped and renamed in the editor)
  const heart = { id: 'heart', name: 'heart', parent: null }, star = { id: 'star', name: 'star', parent: null };
  const icon = (id, comp, extra = {}) => F('INSTANCE', 'Icon', id, { comp, componentProperties: {}, overrides: [], ...extra });
  const C = () => { const c = component('btn', { kids: (id) => [icon(id + ';i', heart, { componentPropertyReferences: { mainComponent: 'Icon#1' } })] }); c.props = { 'Icon#1': { type: 'INSTANCE_SWAP', value: 'heart' } }; c.swaps = { star, heart }; return c; };
  const go = async (kid, c = C()) => { const f = detached('1:2'); f.children = [kid]; const t = setUp([f], [c]), w = await t.run({ write: true }); return { w, t, i: t.screen.children[0] }; };
  const a = await go(icon('1:2;i', star, { name: 'star' }));
  ok('a swapped icon, renamed with its component: carried', a.w.written && a.i.componentProperties['Icon#1'].value === 'star' && a.i.children[0].comp.id === 'star' && a.t.clean(), JSON.stringify(a.w));
  const b = await go(icon('1:2;i', star, { name: 'My icon' }));
  ok('…renamed by hand: offered', !b.w.replaced.length && b.t.screen.children[0].type === 'FRAME', JSON.stringify(b.w));
  const fixed = C(); fixed.kids = (id) => [icon(id + ';i', heart)]; fixed.props = {};
  const c = await go(icon('1:2;i', star), fixed);
  ok('a nested instance swapped with no property for it: offered', /Icon holds other component than/.test(first(c.w).why), JSON.stringify(c.w));
  const d = await go(icon('1:2;i', heart, { componentProperties: { On: { type: 'BOOLEAN', value: true } } }));
  ok('…its own properties: offered', /Icon holds other componentProperties/.test(first(d.w).why), JSON.stringify(d.w));
}
{
  // (two layers show one property)
  const twice = (a, b, refs) => (id) => [text('A', id + ';a', a, refs ? { componentPropertyReferences: { characters: 'Label#1' } } : {}), text('B', id + ';b', b, refs ? { componentPropertyReferences: { characters: 'Label#1' } } : {})];
  const go = async (a, b) => { const f = detached('1:2'); f.children = twice(a, b)('1:2'); const t = setUp([f], [component('btn', { kids: twice('Label', 'Label', true) })]); return t.run({ write: true }); };
  const no = await go('Save', 'Send'), yes = await go('Save', 'Save');
  ok('one property shown with two values: offered, naming it', /property Label two values/.test(first(no).why), JSON.stringify(no));
  ok('…with one: carried', yes.written && yes.replaced.length === 1, JSON.stringify(yes));
}
{
  const f = detached('1:2', 'btn', { explicitVariableModes: { c1: 'dark' } }), c = btn(); c.look.explicitVariableModes = {};
  const t = setUp([f], [c]), w = await t.run({ write: true });
  ok('its own mode: carried', w.written && JSON.stringify(t.screen.children[0].explicitVariableModes) === '{"c1":"dark"}', JSON.stringify(w));
  const g = detached('1:2'); g.children[1].explicitVariableModes = { c1: 'dark' };
  const r = await setUp([g], [btn()]).run({ write: true });
  ok('…on a layer inside it: offered', /Dot holds other explicitVariableModes/.test(first(r).why), JSON.stringify(r));
}
{
  // (the plugin closed at any await: none falls while the frame is hidden, so none is left hidden)
  const f = detached('1:2'), t = setUp([f], [btn()]); let v = true, hid = 0, left = 0;
  Object.defineProperty(f, 'visible', { configurable: true, enumerable: true, get() { return v; }, set(to) { v = to; if (!to) { hid++; Promise.resolve().then(() => { if (!v && !f.removed) left++; }); } } });
  const w = await t.run({ write: true });
  ok('no await between hiding the frame and its removal', w.written && hid === 1 && left === 0, JSON.stringify([hid, left, w]));
}
{
  // (someone edits the frame while it is judged)
  const f = detached('1:2'), c = btn(), t = setUp([f], [c]), make = c.createInstance; let n = 0; c.createInstance = function () { if (++n === 2) f.children[1].opacity = 0.3; return make.call(this); };
  const r = await t.run({ write: true });
  ok('changed while it was judged: not written', !r.written && !r.stop && /changed while it was being judged/.test(first(r).why) && t.screen.children[0] === f && f.visible && t.clean(), JSON.stringify(r));
}
{
  // (a second frame deleted while it is judged: the first one's write is still told)
  const g = detached('1:3'), c = btn(), t = setUp([detached('1:2'), g], [c]), make = c.createInstance; let n = 0;
  c.createInstance = function () { if (++n === 3) { g.remove(); g.parent = null; } return make.call(this); };
  const r = await t.run({ write: true });
  ok('a frame deleted while judged: offered, what was written before it still said', r.written === true && r.replaced.length === 1 && r.offered.length === 1, JSON.stringify(r));
}
{
  // (a page left by a stopped run goes; the person's own of the same name stays)
  const t = setUp([detached('1:2')], [btn()]), W = new Function('FCA', 'figma', 'OVERRIDES', walkSrc)(FCA, t.fig, OVERRIDES), left = W.throwaway(), mine = t.fig.createPage(); mine.name = left.name;
  ok('a sweep removes only the pages it made', await W.sweep() === 1 && left.removed && !mine.removed);
  ok('…one of its name and no mark: counted, never a screen page', W.unmarked() === 1 && (await W.pages([])).every((p) => p !== mine));
}
{
  // (time runs out in the trial)
  const f = detached('1:2'), t = setUp([f], [btn()]), make = t.fig.createPage; t.fig.createPage = function () { globalThis.__toolkitDeadline = Date.now() + 5000; return make.call(this); };
  globalThis.__toolkitDeadline = Date.now() + 60000; const r = await t.run({ write: true }); delete globalThis.__toolkitDeadline;
  ok('the time gone in the trial: not written, to run again', !r.written && /run again/.test(first(r).why) && t.screen.children[0] === f && t.clean(), JSON.stringify(r));
}
{
  // (the instance cannot be removed: the frame is shown all the same)
  const f = detached('1:2'), t = setUp([f], [btn()]), put = t.screen.insertChild;
  t.screen.insertChild = function (k, c) { put.call(this, k, c); if (this === t.screen) { c.opacity = 0.5; c.remove = () => { throw new Error('refused'); }; } };
  const r = await t.run({ write: true });
  ok('an instance that will not go: the frame shown, the run stopped', f.visible === true && !f.removed && r.stop === true && r.restored === false, JSON.stringify(r));
}
{
  const f = detached('1:2'), t = setUp([f], [btn()]), on = await t.run({ write: true, comments: { ids: ['1:2;l'] } });
  ok('a comment pinned in it: offered', /a comment is pinned to Button \/ Label/.test(first(on).why) && !on.unchecked && t.screen.children[0] === f, JSON.stringify(on));
  const named = detached('1:2'); named.name = 'not reached'; const known = await setUp([named], [btn()]).run({ write: true, comments: { ids: ['1:2;l'] } });
  ok('…and no gap of the run, whatever words the frame is named with', /a comment is pinned to not reached/.test(first(known).why) && !known.unstated.gaps.length, JSON.stringify(known));
  ok('comments not read: said, on every row', /not read, Figma answered 403/.test((await t.run({ comments: { why: 'not read, Figma answered 403' } })).unchecked) && /not given/.test((await t.run({ comments: null })).unchecked) && !(await t.run({ comments: { ids: [] } })).unchecked);
  const dry = await t.run({ comments: { why: 'not read, Figma answered 403' } });
  ok('…and a gap of a dry run, which plans the frame all the same', dry.replaced.length === 1 && dry.unstated.gaps.length === 1 && dry.unstated.gaps[0].kind === 'comments' && /403/.test(dry.unstated.gaps[0].why), JSON.stringify(dry));
  const blind = await t.run({ write: true, comments: { why: 'not read, Figma answered 403' } });
  ok('…a write then replaces nothing', !blind.written && /comment is pinned to it is not known.*403/.test(first(blind).why) && t.screen.children[0] === f, JSON.stringify(blind));
  ok('…and the comments nobody could read are a gap of the run', blind.unstated.gaps.length === 1 && blind.unstated.gaps[0].why === first(blind).why, JSON.stringify(blind.unstated));
  const send = (status, comments) => async () => ({ ok: status === 200, status, json: async () => ({ comments }) });
  const ids = await commentedNodes('K', { token: 't', fetch: send(200, [{ client_meta: { node_id: '1:2', node_offset: { x: 0, y: 0 } } }, { client_meta: { x: 1, y: 2 } }]) });
  ok('…read over REST by the node each names, a refusal said', JSON.stringify(ids) === '{"ids":["1:2"]}' && /403/.test((await commentedNodes('K', { token: 't', fetch: send(403) })).why), JSON.stringify(ids));
}
{
  const inner = detached('1:3', 'btn', { visible: false }), outer = detached('1:2'); outer.children.push(inner);
  const r = await setUp([outer], [btn()]).run({ write: true });
  ok('a hidden detached frame in it, on no row: never told to replace it first', r.offered.length === 1 && !/replace that one first/.test(first(r).why) && /Button \/ Button, hidden is not in the component/.test(first(r).why), JSON.stringify(r));
}
{
  const inner = detached('1:3'), outer = detached('1:2'); outer.children.push(inner);
  const t = setUp([outer], [btn()]), d = await t.run();
  ok('one holding another: the outer offered, the inner judged on its own', d.replaced.length === 1 && d.replaced[0].id === '1:3' && d.offered.length === 1 && /holds another detached/.test(first(d).why), JSON.stringify(d));
}
{
  const v = (key, name, fill) => component(key, { name, set: 'set', fill });
  const t = setUp([detached('1:2', 'set')], [v('a', 'Size=sm', 0.1), v('b', 'Size=md', 0.5)]), w = await t.run({ write: true });
  ok('a set\'s key: the one variant that looks the same', w.replaced.length === 1 && w.replaced[0].to === 'Button / Size=md' && t.screen.children[0].comp.key === 'b' && t.clean(), JSON.stringify(w));
  const two = await setUp([detached('1:2', 'set')], [v('a', 'Size=sm', 0.5), v('b', 'Size=md', 0.5)]).run({ write: true });
  ok('…two: offered, naming both', !two.replaced.length && /Button \/ Size=sm, Button \/ Size=md/.test(first(two).why), JSON.stringify(two));
  const bad = v('a', 'Size=sm', 0.1); const good = v('b', 'Size=md', 0.5), t3 = setUp([detached('1:2', 'set')], [bad, good]); bad.createInstance = () => { throw new Error('broken'); };
  const threw = await t3.run({ write: true });
  ok('…one that throws: offered, naming it', !threw.replaced.length && /Button \/ Size=sm: .*broken/.test(first(threw).why), JSON.stringify(threw));
  const none = await setUp([detached('1:2', 'set')], [v('a', 'Size=sm', 0.1), v('b', 'Size=md', 0.2)]).run();
  const each = offersOf({ rows: [{ rule: 'screen-detached', ...none }] }, {}).groups[0].alternatives;
  ok('…one alternative a variant, each with its own difference', each.map((x) => x.rank + ' ' + x.name + ' ' + x.key).join() === '1 Button / Size=md b,1 Button / Size=sm a' && each.every((x) => /^(Button )?fills /.test(x.off)), JSON.stringify(each));
  ok('…none: offered with how each differs', !none.replaced.length && /none of the 2 variants looks the same/.test(first(none).why) && first(none).candidates.map((c) => c.name + ' ' + c.unlike + ' ' + c.differs[0].field).join() === 'Button / Size=md 1 fills,Button / Size=sm 1 fills', JSON.stringify(none));
}
{
  // (one that differs, picked: the offer names the difference, the pick is held to it)
  const near = (extra) => detached('1:2', 'btn', { fills: solid(0.51), ...extra });
  const pickOn = (rows, take) => { const o = offersOf({ rows: [{ rule: 'screen-detached', ...rows }] }, {}); o.groups[0].pick = take; return picksOf(o); };
  const go = async (make, comps, take, { then = () => {}, write = true, stale = null } = {}) => {
    const dry = await setUp([make()], comps()).run(), picks = pickOn(dry, take), f = make(), t = setUp([f], comps()); if (stale) stale(f); then(t);
    return { dry, f, t, r: await t.run({ write, picks }) };
  };
  const one = () => [btn()], d = await go(near, one, 'btn', { write: false });
  ok('a near one picked, dry: would be replaced, saying what differs, nothing touched', d.r.dry && d.r.replaced.length === 1 && d.r.replaced[0].pick === 'Button' && d.r.replaced[0].differs[0].field === 'fills' && d.t.screen.children[0] === d.f && d.f.visible && d.t.clean(), JSON.stringify(d.r));
  const w = await go(() => near({ children: layers({ words: 'Save' })('1:2') }), one, 'btn'), i = w.t.screen.children[0];
  ok('…written: an instance in its place, the frame\'s words kept, its colour the component\'s', w.r.written && w.r.replaced[0].pick === 'Button' && i.type === 'INSTANCE' && i.children[0].characters === 'Save' && JSON.stringify(i.fills) === JSON.stringify(solid(0.5)) && w.f.removed && w.t.clean(), JSON.stringify(w.r));
  const s = await go(near, one, 'btn', { stale: (f) => { f.opacity = 0.4; } });
  ok('…the frame changed since: offered again, the pick refused', !s.r.replaced.length && /changed since the pick/.test(first(s.r).refused) && s.t.screen.children[0] === s.f && s.t.clean(), JSON.stringify(s.r));
  const u = await go(near, one, 'btn', { then: (t) => { const put = t.screen.insertChild; t.screen.insertChild = function (k, c) { put.call(this, k, c); if (this === t.screen) c.opacity = 0.5; }; } });
  ok('…one that shows more than was picked on the screen: undone, the frame back', u.r.restored === true && !u.r.written && !u.r.stop && /opacity/.test(u.r.left.why) && u.t.screen.children[0] === u.f && u.f.visible && u.t.clean(), JSON.stringify(u.r));
  const lost = async (make) => { const dry = await setUp([make()], one()).run(), a = offersOf({ rows: [{ rule: 'screen-detached', ...dry }] }, {}).groups[0].alternatives; const f = make(), t = setUp([f], one()), r = await t.run({ write: true, picks: { 'screen-detached|1:2|': { take: 'btn', name: 'Button', shown: RELINK.shown(first(dry)), screen: '1:1' } } }); return { dry, a, f, t, r }; };
  for (const [name, make, what] of [
    ['words no property carries', () => { const f = near(); f.children[2] = text('Hint', '1:2;h', 'Typed', { visible: true }); return f; }, /Hint/],
    ['a layer the component has not', () => { const f = near(); f.children.push(text('Extra', '1:2;x', 'Mine')); return f; }, /Extra/],
    ['a hidden layer the component has not', () => { const f = near(); f.children.push(text('Extra', '1:2;x', 'Mine', { visible: false })); return f; }, /Extra/],
  ]) {
    const l = await lost(make);
    ok('…' + name + ': offered with no key, said, and refused though picked by hand', first(l.dry).lost.some((x) => what.test(x)) && !l.a[0].key && /would lose/.test(l.a[0].off) && !l.r.replaced.length && /would lose what the frame holds/.test(first(l.r).refused) && l.t.screen.children[0] === l.f && l.f.visible && l.t.clean(), JSON.stringify([l.dry, l.a, l.r]));
  }
  // (every layer moved and faded, then one the component has not: the eight a row lists say that one first)
  const crowded = near(); for (const c of crowded.children) Object.assign(c, { x: 3, y: 5, width: 7, height: 9, opacity: 0.3 }); crowded.children.push(text('Extra', '1:2;x', 'Mine'));
  const cr = first(await setUp([crowded], one()).run());
  ok('…a layer that would go, among more differences than a row lists: said first, moves and sizes last', cr.more > 0 && cr.differs[0].field === 'layer' && /Extra/.test(JSON.stringify(cr.differs[0])) && !['x', 'y'].includes(cr.differs[1].field), JSON.stringify(cr));
  const v = (key, name, fill) => component(key, { name, set: 'set', fill }), ofSet = () => detached('1:2', 'set');
  // (its card hugs it and is centred by the screen: a wider component moves the card, which is no miss)
  const inCard = (...more) => {
    const f = near({ x: 0, y: 0, layoutSizingHorizontal: 'HUG' }), wide = btn(); wide.look.width = 120; wide.look.layoutSizingHorizontal = 'HUG';
    const lay = (c) => { Object.defineProperty(c, 'width', { configurable: true, enumerable: true, get() { return Math.max(0, ...this.children.filter((y) => y.visible !== false).map((y) => y.width)); }, set() {} }); Object.defineProperty(c, 'x', { configurable: true, enumerable: true, get() { return this.parent && this.parent.name === 'Home' ? (400 - this.width) / 2 : 0; }, set() {} }); c.cloneHook = lay; };
    const card = F('FRAME', 'Card', '1:4', { layoutMode: 'VERTICAL', layoutSizingHorizontal: 'HUG', children: [f, ...more] }); lay(card);
    return { card, t: setUp([card], [wide], { screenIs: { layoutMode: 'VERTICAL', width: 400 } }) };
  };
  const c1 = inCard(), c2 = inCard(), rc = await c2.t.run({ write: true, picks: pickOn(await c1.t.run(), 'btn') });
  ok('…one that makes its hugging parent wider, which the screen then centres: written', rc.written && c2.card.width === 120 && c2.card.x === 140 && c2.card.children[0].type === 'INSTANCE', JSON.stringify(rc));
  // (two in the one card, both picked: the first makes it wider before the second's turn comes)
  const pair = () => inCard(detached('1:3', 'btn', { fills: solid(0.51), x: 0, y: 40, layoutSizingHorizontal: 'HUG' }));
  const both = offersOf({ rows: [{ rule: 'screen-detached', ...(await pair().t.run()) }] }, {}); for (const q of both.groups) q.pick = 'btn';
  const p2 = pair(), rp = await p2.t.run({ write: true, picks: picksOf(both) });
  ok('…two picked in one card: the first moves the second, which is no change of it', rp.replaced.length === 2 && !rp.offered.length && p2.card.children.every((x) => x.type === 'INSTANCE'), JSON.stringify(rp));
  const bare = setUp([near()], one()), un = await bare.run({ write: true, picks: pickOn(d.dry, 'btn'), approved: {} });
  ok('…picked, but not in the dry run the go was given on: offered, nothing written', !un.replaced.length && /not in the dry run/.test(first(un).why) && bare.clean(), JSON.stringify(un));
  const far = await go(ofSet, () => [v('a', 'Size=sm', 0.1), v('b', 'Size=md', 0.2)], 'b');
  ok('a variant picked from its set', far.r.written && far.t.screen.children[0].comp.key === 'b' && far.r.replaced[0].to === 'Button / Size=md' && !far.r.replaced[0].candidates, JSON.stringify(far.r));
  const alike = await go(ofSet, () => [v('a', 'Size=sm', 0.5), v('b', 'Size=md', 0.5)], 'a');
  ok('…one of several that look the same', alike.r.written && alike.t.screen.children[0].comp.key === 'a', JSON.stringify(alike.r));
  const gone = setUp([ofSet()], [v('b', 'Size=md', 0.2)]), no = await gone.run({ write: true, picks: Object.fromEntries(Object.entries(pickOn(far.dry, 'a'))) });
  ok('…a variant no longer published: refused, nothing written', !no.replaced.length && !!first(no).refused && gone.clean(), JSON.stringify(no));
  const f = near(), t = setUp([f], one(), { hangs: true }), blind = await t.run({ write: true, importMs: 50, picks: pickOn(d.dry, 'btn') });
  ok('…one Figma never answered on: the answer stands, unread, not refused', !blind.replaced.length && first(blind).to === null && !first(blind).refused && t.screen.children[0] === f, JSON.stringify(blind));
}
{
  // (the instance looks the same on the clone, and shifts on the screen)
  const go = async (sticks) => {
    const f = detached('1:2'), g = detached('1:3'), t = setUp([f, g], [btn()]), put = t.screen.insertChild, off = t.screen.children;
    t.screen.insertChild = function (k, c) { put.call(this, k, c); if (this === t.screen) { c.opacity = 0.5; if (sticks) this.width = 90; } };
    return { f, g, t, off, r: await t.run({ write: true }) };
  };
  const { f, g, t, r } = await go(false);
  ok('a read back that misses: the instance gone, the frame as it was, the rest not reached', r.restored === true && !r.stop && !r.written && /Button opacity.*left as it was/.test(r.left.why) && t.screen.children.length === 2 && t.screen.children[0] === f && f.visible === true && t.screen.children[1] === g && r.offered.length === 2 && /not reached/.test(r.offered[1].why) && t.clean(), JSON.stringify(r));
  const s = await go(true);
  ok('…a screen that does not come back says so and stops, the frame kept', s.r.restored === false && s.r.stop === true && s.t.screen.children[0] === s.f && s.f.visible === true, JSON.stringify(s.r));
}
{
  const t = setUp([detached('1:2'), detached('1:3')], [btn()], { hangs: true }), r = await t.run({ write: true, importMs: 50 });
  ok('an import that hangs: every frame offered, waited for once', /enable the library/.test(r.left.why) && r.offered.length === 2 && t.fig.imports === 1 && !r.written && t.clean(), JSON.stringify(r));
  globalThis.__toolkitDeadline = Date.now() + 5000;
  const late = await setUp([detached('1:2')], [btn()]).run({ write: true }); delete globalThis.__toolkitDeadline;
  ok('past the call\'s time: offered, to run again', /run again/.test(first(late).why) && !late.written, JSON.stringify(late));
}
{
  // the printed script, whole: this step first, its findings counted
  const c = btn(), t = setUp([detached('1:2'), detached('1:3', 'gone')], [c]), run = (code) => new (Object.getPrototypeOf(async () => {}).constructor)('figma', code)(t.fig);
  const rules = relinkRules({ audited: [{ id: '1:1', candidates: [{ rule: 'screen-text' }, { rule: 'screen-foreign' }, { rule: 'screen-detached' }] }] });
  const r = await run(relinkScript({ only: ['1:1'], given: { comments: { ids: [] }, official: [listed(c)], sources: {}, styles: [] }, rules }));
  ok('the script runs it first and counts it', r.rows.map((x) => x.rule).join() === 'screen-detached,screen-foreign,screen-foreign,screen-foreign,screen-text' && r.rows[0].found === 2 && r.rows[0].replaced.length === 1 && r.rows[0].offered.length === 1 && !r.short && r.rows.every((x) => !x.error), JSON.stringify(r));
}
{
  // (a set's key reaches the step: the REST lists joined by the set's node id)
  const meta = { components: { components: [{ key: 'b', name: 'Size=md', containing_frame: { containingComponentSet: { name: 'Button', nodeId: '5:5' } } }, { key: 'c', name: 'Card' }] }, component_sets: { component_sets: [{ key: 'set', node_id: '5:5' }] } };
  const got = await publishedKeys(['L'], { token: 't', fetch: async (u) => ({ ok: true, json: async () => ({ meta: meta[u.split('/').pop()] || {} }) }) });
  ok('each published variant carries its set\'s key', JSON.stringify(foreignGiven(got).official) === JSON.stringify([{ key: 'b', name: 'Size=md', set: { name: 'Button', key: 'set' } }, { key: 'c', name: 'Card', set: null }]), JSON.stringify(got));
}
{
  // (every property the typings give a layer the table covers: compared, or named with why in layer-properties.json.
  // The list is kept beside the test, so it is held to the table where the typings are not installed, as on CI)
  const src = script('relink-look.js'), list = (name) => new Function('return ' + new RegExp('const ' + name + ' = (\\[[\\s\\S]*?\\]);').exec(src)[1])();
  const file = path.join(HERE, 'layer-properties.json'), kept = JSON.parse(fs.readFileSync(file, 'utf8'));
  const table = new Set(list('TABLE')), compared = new Set([...table, ...list('TYPE'), ...OVERRIDES.TEXT_RANGES]);
  // (a text's own lists settle only what no other kind has: a fill style is compared by the table on every shape)
  const loose = [...kept.properties.filter((k) => !table.has(k)), ...kept.texts.filter((k) => !compared.has(k))].filter((k) => !kept.left[k] && !(/^get/.test(k) && kept.reads[k]));
  ok('every property of a layer is compared or left out with why', !loose.length && !Object.keys(kept.left).some((k) => compared.has(k)), loose.join(', '));
  const idle = Object.keys({ ...kept.left, ...kept.reads }).filter((k) => !kept.properties.includes(k) && !kept.texts.includes(k));
  ok('…and nothing is named that no layer has', !idle.length, idle.join(', '));
  const at = path.join(ROOT, 'plugins/design-system-snapshot/node_modules/@figma/plugin-typings');
  if (!fs.existsSync(at)) console.log('the typings are not installed: the kept list was not compared with them');
  else {
    const dts = fs.readFileSync(path.join(at, 'plugin-api.d.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), known = new Map();
    for (const m of dts.matchAll(/^interface (\w+)(?:\s+extends\s+([\w\s,]+?))?\s*\{(\}|[\s\S]*?^\})/gm)) {
      const e = known.get(m[1]) || { from: [], own: [] }; known.set(m[1], e);
      e.from.push(...(m[2] || '').split(',').map((x) => x.trim()).filter(Boolean));
      for (const q of m[3].matchAll(/^  (?:readonly )?(\w+)\??(\(|:|<)/gm)) if (q[2] === ':' || /^get/.test(q[1])) e.own.push(q[1]);
    }
    const of = (name) => { const e = known.get(name); assert.ok(e, 'the typings have no ' + name); return [...e.own, ...e.from.flatMap(of)]; };
    const node = (k) => k.split('_').map((w) => w[0] + w.slice(1).toLowerCase()).join('') + 'Node';
    const allOf = (names) => [...new Set(names.flatMap(of))].filter((k) => !/^getRange/.test(k)).sort(), isText = (k) => list('TEXTS').includes(k);
    const properties = allOf(list('KNOWN').filter((k) => !isText(k)).map(node)), texts = allOf([...list('TEXTS').map(node), 'StyledTextSegment']).filter((k) => !properties.includes(k));
    const now = [...properties, ...texts], was = [...kept.properties, ...kept.texts];
    ok('…and the kept list is the typings\' (the red names what to add and drop)', JSON.stringify([properties, texts]) === JSON.stringify([kept.properties, kept.texts]), JSON.stringify({ more: now.filter((k) => !was.includes(k)), gone: was.filter((k) => !now.includes(k)), properties, texts }));
  }
}
{
  // (a component drawn on the screen: its property sets a layer the frame would take with it)
  const at = async (type) => { const f = detached('1:5', 'btn', { componentPropertyReferences: { visible: 'Show#1' } }), t = setUp([F(type, 'Card', '1:4', { children: [f] })], [btn()]); return { r: await t.run({ write: true }), f, t }; };
  const a = await at('COMPONENT');
  ok('inside a component drawn on the screen: offered', a.r.offered.length === 1 && /inside the component Card/.test(first(a.r).why) && !a.f.removed && a.t.fig.imports === 0, JSON.stringify(a.r));
}
{
  // (a text elsewhere in the file, or one that names the frame by its address)
  const go = async (hyperlink, far) => { const t = setUp(far ? [detached('1:2')] : [detached('1:2'), text('See', '1:9', 'See', { hyperlink })], [btn()]); if (far) { const p = t.fig.createPage(); p.name = 'Notes'; p.appendChild(text('See', '2:9', 'See', { hyperlink })); } return t.run({ write: true }); };
  const url = (id) => ({ type: 'URL', value: 'https://www.figma.com/design/<key>/File?node-id=' + id + '&t=x' });
  ok('a text on another page that links to it: offered', /text's link points at Button,/.test(first(await go({ type: 'NODE', value: '1:2' }, true)).why || ''));
  ok('…one by its address, written either way: offered', /points at Button,/.test(first(await go(url('1-2'))).why || '') && /points at Button,/.test(first(await go(url('1%3A2'), true)).why || ''));
  ok('…one with its dash encoded: offered', /points at Button,/.test(first(await go(url('1%2D2'))).why || ''));
  const act = (extra, far) => { const card = F('FRAME', 'Card', '3:9', { reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'CONDITIONAL', conditionalBlocks: [{ actions: [{ type: 'URL', url: url(extra).value }] }] }] }] }), t = setUp([detached('1:2')], [btn()]); const p = far ? t.fig.createPage() : t.P; if (far) p.name = 'Notes'; p.appendChild(card); return t.run({ write: true }); };
  ok('a prototype link that opens its address, on this page or another: offered', /prototype link's address points at Button,/.test(first(await act('1-2')).why || '') && /points at Button,/.test(first(await act('1-2', true)).why || '') && (await act('9-9')).written === true);
  ok('…one to another layer: replaced', (await go(url('9-9'))).written === true);
}
{
  // (Figma never answers for the dev resources of the second frame: the first one's write is told, one wait paid)
  const hangs = (id) => { const f = detached(id); f.waits = true; return f; };
  const t = setUp([detached('1:2'), hangs('1:3'), hangs('1:4')], [btn()]); let asked = 0;
  for (const f of t.screen.children) if (f.waits) f.getDevResourcesAsync = () => { asked++; return new Promise(() => {}); };
  const r = await t.run({ write: true, importMs: 60 });
  ok('dev resources never answered: offered after one wait, said late, the write before it told', t.RELINK.late() && r.written === true && r.replaced.length === 1 && r.offered.length === 2 && r.offered.every((o) => /did not say whether a dev resource/.test(o.why)) && asked === 1, JSON.stringify([asked, r]));
  const nested = F('INSTANCE', 'Icon', '1:8', { comp: { id: 'x' } });
  const two = setUp([detached('1:2'), F('FRAME', 'Row', '1:7', { children: [detached('1:3'), nested] })], [btn()]); nested.getMainComponentAsync = () => (two.screen.children[0].type === 'INSTANCE' ? new Promise(() => {}) : Promise.resolve(nested.comp)); // (answers until the first is written)
  const b = await two.run({ write: true, importMs: 60 });
  // (asked only of the frame's own parent, so the first is written)
  ok('a component never answered beside another frame: that one offered, the write told', b.written === true && b.offered.length === 1 && b.replaced.length === 1 && /did not answer in time/.test(first(b).why) && two.fig.root.children.length === 1, JSON.stringify(b));
  const late = setUp([detached('1:2')], [btn()]); late.screen.children[0].getDevResourcesAsync = () => new Promise(() => {});
  globalThis.__toolkitDeadline = Date.now() + 10000 + 150; const from = Date.now(), l = await late.run({ write: true, importMs: 4000 }); delete globalThis.__toolkitDeadline;
  ok('…never waited for past the call\'s time', Date.now() - from < 3000 && /run again/.test(first(l).why), JSON.stringify(l));
}
{
  // (the frame is gone when the two are found to differ: the instance is there, and the run says it wrote)
  const f = detached('1:2'), t = setUp([f], [btn()]), go = f.remove;
  f.remove = function () { go.call(this); const i = t.screen.children[0]; if (i) i.opacity = 0.5; };
  const r = await t.run({ write: true });
  ok('a difference found once the frame is gone: said as written, the run stopped', f.removed && r.written === true && r.stop === true && r.restored === false, JSON.stringify(r));
}
console.log(`pass — ${n} of ${n} assertions`);
