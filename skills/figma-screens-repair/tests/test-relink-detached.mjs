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
import { foreignGiven, relinkRules, relinkScript } from '../scripts/session.mjs';
import { publishedKeys } from '../../../tools/shared/screens-session.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const script = (f) => fs.readFileSync(path.join(HERE, '..', 'scripts', f), 'utf8');
const walkSrc = fs.readFileSync(path.join(ROOT, 'tools/shared/screens-walk.js'), 'utf8');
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
  return { screen, fig, P, run: (o = {}) => L.relinkDetached(screen, comps.map(listed), o), clean: () => fig.root.children.length === 1 && P.children.length === 1 && P.children[0] === screen };
};
const first = (r) => r.offered[0] || {};
const btn = () => component('btn');

{
  const before = F('RECTANGLE', 'Before', '1:8'), after = F('RECTANGLE', 'After', '1:9'), f = detached('1:2'), t = setUp([before, f, after], [btn()]), d = await t.run();
  ok('dry: an exact one would be replaced, nothing on the screen touched', d.dry && d.replaced.length === 1 && d.replaced[0].to === 'Button' && !d.offered.length && t.screen.children[1] === f && f.visible === true && t.clean(), JSON.stringify(d));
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
  const extra = detached('1:2'); extra.children.push(text('Old', '1:2;o', 'Old', { visible: false }));
  ok('…one the component lacks: offered', /Button \/ Old, hidden is not in the component/.test((await why(extra)).why));
  const bound = await why(detached('1:2', 'btn', { boundVariables: { opacity: { type: 'VARIABLE_ALIAS', id: 'V1' } } }));
  ok('a variable of its own, looking the same: offered', /its own variable on opacity/.test(bound.why), JSON.stringify(bound));
  const threw = detached('1:2'); Object.defineProperty(threw.children[0], 'opacity', { configurable: true, get() { throw new Error('no'); } });
  ok('a look that cannot be read: not judged', /^not judged: .*opacity cannot be read/.test((await why(threw)).why));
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
  const none = await setUp([detached('1:2', 'set')], [v('a', 'Size=sm', 0.1), v('b', 'Size=md', 0.2)]).run();
  ok('…none: offered with how each differs', !none.replaced.length && first(none).differs.map((d) => d.variant + ' ' + d.field).join() === 'Button / Size=sm fills,Button / Size=md fills', JSON.stringify(none));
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
  const r = await run(relinkScript({ only: ['1:1'], given: { official: [listed(c)], sources: {}, styles: [] }, rules }));
  ok('the script runs it first and counts it', r.rows.map((x) => x.rule).join() === 'screen-detached,screen-foreign,screen-text' && r.rows[0].found === 2 && r.rows[0].replaced.length === 1 && r.rows[0].offered.length === 1 && !r.short && r.rows.every((x) => !x.error), JSON.stringify(r));
}
{
  // (a set's key reaches the step: the REST lists joined by the set's node id)
  const meta = { components: { components: [{ key: 'b', name: 'Size=md', containing_frame: { containingComponentSet: { name: 'Button', nodeId: '5:5' } } }, { key: 'c', name: 'Card' }] }, component_sets: { component_sets: [{ key: 'set', node_id: '5:5' }] } };
  const got = await publishedKeys(['L'], { token: 't', fetch: async (u) => ({ ok: true, json: async () => ({ meta: meta[u.split('/').pop()] || {} }) }) });
  ok('each published variant carries its set\'s key', JSON.stringify(foreignGiven(got).official) === JSON.stringify([{ key: 'b', name: 'Size=md', set: { name: 'Button', key: 'set' } }, { key: 'c', name: 'Card', set: null }]), JSON.stringify(got));
}
console.log(`pass — ${n} of ${n} assertions`);
