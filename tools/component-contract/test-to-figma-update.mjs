#!/usr/bin/env node
// tools/component-contract/to-figma.mjs: a set that exists updated in place (--patch), what it may touch, what it says of the
// way back and of what Figma refused, and what a comparison is not told. test-to-figma.mjs holds the plan and the rest.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { pairProps, removedSaid, roundTrip, pluginCode, runCode, screenTargetRefusal } from './to-figma.mjs';
import { fakeFigma, runOffline } from './offline-figma.mjs';
import { clearsKept } from '../shared/draw-target.mjs';
import { NS } from '../shared/cloud-draw.mjs';
import { ok, passed, bare, noFacts, patchSource, saved } from './fixtures/drawn-offline.mjs';
import { always, never } from '../shared/fixtures/answers.mjs';

const text = (name, order, content) => ({ kind: 'text', parent: 'root', order, name, content, color: '#000000', typography: 'literal 14/20 regular Brand Sans' });
// a set drawn against the stand-in, then updated by `c`: what the run answers, or the error it ends with
const drawn = async (c) => { const fake = fakeFigma({ families: ['Brand Sans'] }), first = await runOffline(pluginCode(c, {}), fake); if (first.error) throw new Error(first.error); return { fake, set: fake.byId.get(first.set) }; };
const onto = async ({ fake, set }, c, { patch = set && set.id, save = saved } = {}) => {
  const was = globalThis.figma, titles = []; globalThis.figma = fake.figma; fake.figma.saveVersionHistoryAsync = async (t) => { titles.push(t); return save(t); }; fake.figma.root.setSharedPluginData(NS, 'to-figma-running', '');
  try { return { ...await new (async () => {}).constructor(runCode(c, {}, { patch }))(), titles }; } catch (e) { return { threw: e.message, titles }; } finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; } };
const keysOf = (set, type) => Object.entries(set.componentPropertyDefinitions).filter(([, d]) => d.type === type).map(([k]) => k);

{ // two properties of one name and type, told apart by the layers they link to, never by their order
  const words = (one, two) => bare({ title: text('Title', 0, '{label}'), note: text('Note', 1, '{label_2}') }, { props: { label: { type: 'string', default: one, figma: 'Label' }, label_2: { type: 'string', default: two, figma: 'Label' } } });
  const at = await drawn(words('One', 'Two')), layer = (n) => at.set.findAll((x) => x.name === n)[0], linked = (n) => layer(n).componentPropertyReferences.characters, was = [linked('Title'), linked('Note')];
  // (the same two, listed the other way round: by order each would take the other's)
  const turned = words('Uno', 'Dos'); turned.props = { label_2: turned.props.label_2, label: turned.props.label };
  const res = await onto(at, turned), defs = at.set.componentPropertyDefinitions;
  ok('two texts of one name are each updated on the property their own layer links to, whatever their order', !res.refused && !res.threw && was[0] !== was[1] && isDeepStrictEqual([linked('Title'), linked('Note')], was) && defs[was[0]].defaultValue === 'Uno' && defs[was[1]].defaultValue === 'Dos' && keysOf(at.set, 'TEXT').length === 2, JSON.stringify([res, was, defs]));
  const shows = (a, b) => bare({ title: text('Title', 0, 'T'), note: text('Note', 1, 'N') }, { props: { on: { type: 'boolean', default: a, figma: 'On', shows: ['title'] }, on_2: { type: 'boolean', default: b, figma: 'On', shows: ['note'] } } });
  const flags = await drawn(shows(true, true)), vis = (n) => flags.set.findAll((x) => x.name === n)[0].componentPropertyReferences.visible, before = [vis('Title'), vis('Note')];
  const cut = shows(true, true); delete cut.props.on; const gone = await onto(flags, cut);
  ok('…and of two booleans of one name, the one no longer drawn is the one that goes', !gone.refused && !gone.threw && isDeepStrictEqual(keysOf(flags.set, 'BOOLEAN'), [before[1]]) && vis('Note') === before[1] && gone.removed.length === 1, JSON.stringify([gone, before, flags.set.componentPropertyDefinitions]));
  const loose = await drawn(words('One', 'Two')), stood = JSON.stringify(loose.set.componentPropertyDefinitions); for (const n of loose.set.findAll((x) => x.type === 'TEXT')) n.componentPropertyReferences = {};
  const no = await onto(loose, words('Uno', 'Dos'));
  ok('two of one name whose layers do not tell them apart are refused with a way on, nothing changed', /Label \(TEXT\).*nothing was changed\. To go on: give each a name of its own/.test(no.refused || '') && JSON.stringify(loose.set.componentPropertyDefinitions) === stood, JSON.stringify(no));
}
{ // two slots of one name side by side: only their order tells them apart, so which is the library's is not known
  for (const where of ['before', 'after']) {
    const { figma: F } = fakeFigma(), one = () => { const c = F.createComponent(); c.name = 'Size=sm'; c.layoutMode = 'VERTICAL'; c.createSlot().name = 'Content'; return c; };
    const set = F.combineAsVariants([one()], F.currentPage), fresh = F.combineAsVariants([one()], F.currentPage), b = fresh.children[0].createSlot(), held = JSON.stringify(set.componentPropertyDefinitions), slot = set.children[0].children[0], link = JSON.stringify(slot.componentPropertyReferences);
    b.name = 'Content'; if (where === 'before') fresh.children[0].insertChild(0, b);
    const token = Date.now(), was = globalThis.figma; F.root.setSharedPluginData(NS, 'to-figma-running', String(token)); globalThis.figma = F; let r;
    try { r = await new Function('pairProps', 'bareProp', 'DATA_NS', 'return ' + patchSource)(pairProps, (k) => k.replace(/#.*$/, ''), NS)({ set: fresh.id, missing: [] }, set, token, () => {}); } finally { globalThis.figma = was; }
    ok(`a new slot of the library's slot's name, drawn ${where} it, is refused naming both, and the library's keeps its key`, /Content \(SLOT\): 1 in the library's set, 2 drawn.*nothing was changed/.test(r.refused || '') && JSON.stringify(set.componentPropertyDefinitions) === held && JSON.stringify(slot.componentPropertyReferences) === link, JSON.stringify(r)); }
}
{ // a call Figma never answers ends the update after one wait of a minute, saying where; before the change, with nothing changed
  const quick = async (f) => { const real = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => (real(g, ms === 60000 ? 0 : ms)); try { return await Promise.race([f(), new Promise((r) => { real(() => r('held'), 2000); })]); } finally { globalThis.setTimeout = real; } };
  const c = bare({ title: text('Title', 0, 'T') });
  for (const [what, hush] of [['the pages of the file', (F) => { F.loadAllPagesAsync = never; }], ['the set to update', (F, id) => { const real = F.getNodeByIdAsync; F.getNodeByIdAsync = (x) => (x === id ? never() : real(x)); }], ['the page of the set', (F) => { F.setCurrentPageAsync = never; }]]) {
    const at = await drawn(c); hush(at.fake.figma, at.set.id); const r = await quick(() => onto(at, c));
    ok(`Figma silent at ${what}: the update is refused there, nothing changed`, r !== 'held' && r.refused === `Figma busy: refused at ${what}; nothing was changed` && /no answer: Figma busy/.test(r.unanswered.join()), JSON.stringify(r)); }
  const at = await drawn(c), r = await quick(() => onto(at, c, { save: never }));
  ok('Figma silent at the version it is asked to save: the same', r !== 'held' && r.refused === 'Figma busy: refused at the version to go back to; nothing was changed', JSON.stringify(r));
  // (once the set has begun to change it cannot be refused: the update stops there, and its failure says how to go back)
  const { figma: F } = fakeFigma(), one = (size) => { const v = F.createComponent(); v.name = `Size=${size}`; return v; }, [sm, md, lg] = ['sm', 'md', 'lg'].map(one), set = F.combineAsVariants([sm, md, lg], F.currentPage), fresh = F.combineAsVariants([one('sm')], F.currentPage);
  for (const v of [md, lg]) v.__set('__instances', { filter: never });
  const token = Date.now(), was = globalThis.figma; F.root.setSharedPluginData(NS, 'to-figma-running', String(token)); globalThis.figma = F; let end;
  try { end = await quick(() => new Function('pairProps', 'bareProp', 'DATA_NS', 'return ' + patchSource)(pairProps, (k) => k.replace(/#.*$/, ''), NS)({ set: fresh.id, missing: [] }, set, token, () => {}, async () => null).then((r) => r, (e) => e.message)); } finally { globalThis.figma = was; }
  ok('…and silent as the set changes, the update ends at that call, never held', end === 'Figma busy: no answer at the instances of Size=md' && set.children.includes(md) && set.children.includes(lg), String(end));
  // (each other wait of the change itself, silent: the update ends there, after that one wait and no other)
  const hushed = (n, k) => new Proxy(n, { get: (o, x) => (x === k ? never : o[x]) });
  for (const [what, at, hush] of [
    ['a write', 'Size=sm reactions', ({ from, set }) => { from.__set('reactions', [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }]); set.children[0] = hushed(set.children[0], 'setReactionsAsync'); }],
    ['a variable it binds', 'the variable V:gap', ({ F, from, set }) => { for (const n of [from, set.children[0]]) n.layoutMode = 'HORIZONTAL'; const to = (a, b) => ({ itemSpacing: { type: 'VARIABLE_ALIAS', id: a }, paddingLeft: { type: 'VARIABLE_ALIAS', id: b } }); from.__set('boundVariables', to('V:gap', 'V:pad')); set.children[0].__set('boundVariables', to('V:was', 'V:old')); F.variables.getVariableByIdAsync = never; }],
    ["an instance's main component", 'the main component of Size=sm › Icon', ({ F, from, set }) => { const icon = F.createComponent(); icon.name = 'Icon'; for (const n of [from, set.children[0]]) n.appendChild(icon.createInstance()); set.children[0].children[0].__set('mainComponent', { then: () => {} }); }],
  ]) {
    const { figma: F } = fakeFigma(), one = () => { const v = F.createComponent(); v.name = 'Size=sm'; return v; }, set = F.combineAsVariants([one()], F.currentPage), fresh = F.combineAsVariants([one()], F.currentPage);
    hush({ F, from: fresh.children[0], set }); const token = Date.now(), was = globalThis.figma; F.root.setSharedPluginData(NS, 'to-figma-running', String(token)); globalThis.figma = F; let end, waits = 0;
    try { end = await quick(() => { const timed = globalThis.setTimeout; globalThis.setTimeout = (g, ms) => { return timed(ms === 60000 ? () => { waits++; g(); } : g, ms); }; return new Function('pairProps', 'bareProp', 'DATA_NS', 'return ' + patchSource)(pairProps, (k) => k.replace(/#.*$/, ''), NS)({ set: fresh.id, missing: [] }, set, token, () => {}, async () => null).then((r) => r, (e) => e.message); }); } finally { globalThis.figma = was; }
    ok(`Figma silent at ${what} as the set changes: the update ends there, naming it, nothing waited on after it`, end === `Figma busy: no answer at ${at}` && waits === 1, JSON.stringify([end, waits])); }
  { // the clean-up of an update that failed looks up what it drew, silent too
    const at = await drawn(c), F = at.fake.figma, real = F.getNodeByIdAsync; F.getNodeByIdAsync = (x) => (x === at.set.id ? real(x) : never());
    const r = await quick(() => onto(at, c)); ok("…and silent as a failed update clears up what it drew, it still ends, saying what failed", r !== 'held' && /no answer at the new drawing/.test(r.threw || ''), JSON.stringify(r)); }
  // a new drawing asks for the file's pages and its own before it draws: silent there, it is refused with nothing drawn
  for (const [what, k] of [['the pages of the file', 'loadAllPagesAsync'], ['the page it is drawn on', 'setCurrentPageAsync']]) {
    const fake = fakeFigma({ families: ['Brand Sans'] }); fake.figma.currentPage.name = c.component; fake.figma[k] = never; const r = await quick(() => onto({ fake, set: null }, c, { patch: null }));
    ok(`Figma silent at ${what}: a new drawing is refused there, nothing drawn`, r !== 'held' && String(r.refused).startsWith(`Figma busy: refused at ${what}`) && !fake.figma.currentPage.findAll(() => true).length, JSON.stringify(r)); }
}
{ // the version saved first: whose it is, whether there is one, and what it is good for
  const c = bare({ title: text('Title', 0, 'T') }), at = await drawn(c), set = at.set.id;
  const mine = await onto(at, c), editors = await onto(at, c, { patch: { set, editor: true } });
  ok('the version saved before a command-line update is not named as the contract editor\'s; the editor\'s is', isDeepStrictEqual([mine.titles, editors.titles], [['Before to-figma --patch updated X'], ['Before the contract editor updated X']]), JSON.stringify([mine, editors]));
  for (const [what, save] of [['no version', async () => undefined], ['a version with no id', async () => ({})]]) { const r = await onto(at, c, { save }); ok(`an update is refused where Figma answers the save with ${what}, nothing changed`, /would not save a version.*nothing was changed/.test(r.refused || ''), JSON.stringify(r)); }
  const failing = await onto(at, bare({ title: text('Title', 0, 'Other') }), { patch: { set, editor: true }, save: async () => { Object.defineProperty(at.set.findAll((x) => x.type === 'TEXT')[0], 'characters', { configurable: true, get: () => 'T', set: () => { throw new Error('stopped here'); } }); return { id: '1' }; } });
  // (figma-fact:save-version-labels-last-checkpoint)
  ok('an update that fails partway names the version to restore and says what may not be in it', /changed partway.*stopped here.*restore the version named Before the contract editor updated X.*last autosave.*not in it/s.test(failing.threw || ''), JSON.stringify(failing));
  ok('…and the layers removed are promised as far as the last autosave alone', /each that stood at Figma's last autosave/.test(removedSaid({ removed: ['a'] })[0]), removedSaid({ removed: ['a'] })[0]);
}
{ // a size Figma refuses on the library's layer
  const box = (width, height) => bare({ dot: { kind: 'container', parent: 'root', order: 0, name: 'Dot', width, height } });
  for (const [what, w, h] of [['width', 30, 10], ['height', 10, 30]]) {
    const at = await drawn(box(10, 10)), dot = at.set.findAll((x) => x.name === 'Dot')[0]; for (const k of ['width', 'height']) Object.defineProperty(dot, k, { configurable: true, get: () => 10, set: () => { throw new Error('no resize here'); } });
    const r = await onto(at, box(w, h));
    ok(`a ${what} Figma refuses in an update in place is said with its layer and the size, never taken as the contents' own`, (r.missing || []).some((m) => m.startsWith(`Dot size ${w} x ${h} (no resize here)`)), JSON.stringify(r)); }
}
{ // a library that is its own scratch file: this tool's own drawings are updated there, never the library's sets
  const c = bare({ title: text('Title', 0, 'T') }), at = await drawn(c), page = (() => { let p = at.set; while (p.type !== 'PAGE') p = p.parent; return p; })(), patch = { set: at.set.id, drawn: true };
  const theirs = await onto(at, c, { patch });
  page.setSharedPluginData(NS, 'drawings', JSON.stringify({ by: { X: 'another' }, all: ['another', at.set.id] })); const other = await onto(at, c, { patch });
  ok('in a library drawn in place, a set its page does not record as the drawing of a component is refused, no version saved', [theirs, other].every((r) => /is not a set this tool drew.*nothing was changed/.test(r.refused || '') && !r.titles.length), JSON.stringify([theirs, other]));
  page.setSharedPluginData(NS, 'drawings', JSON.stringify({ by: { X: at.set.id }, all: [at.set.id] })); at.set.__set('__publishStatus', 'CURRENT');
  const own = await onto(at, c, { patch });
  ok('…and the one it records is updated, published or not', !!own.changed && !own.refused, JSON.stringify(own));
}
{ // the command's own gate, over made-up projects; a preload ends the process where it would start a connection or reach Figma
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'to-figma-update-'));
  try {
    const open = path.join(R, 'public'), shut = path.join(R, 'shut'), contract = path.join(R, 'contract.json'), stop = path.join(R, 'stop.mjs');
    for (const root of [open, shut]) { const home = path.join(root, 'kit', 'figma-design-system'); fs.mkdirSync(home, { recursive: true });
      fs.writeFileSync(path.join(home, 'design-system-context.md'), `# kit\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { KITLIB: { name: 'kit', draw: { scratch: 'KITLIB' } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'KITLIB', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`); }
    fs.writeFileSync(path.join(open, '.round-trip-public'), ''); fs.writeFileSync(contract, '{"contract":1,"component":"Chip"}');
    fs.writeFileSync(stop, "import net from 'node:net'; net.Socket.prototype.connect = () => { console.error('STARTED'); process.exit(99); }; globalThis.fetch = async () => new Response(JSON.stringify({ document: {} }));");
    const patch = (root, roots, clears = clearsKept('KITLIB', 'eval')) => { fs.writeFileSync(path.join(R, 'roots'), roots); const r = spawnSync(process.execPath, ['--import', stop, fileURLToPath(new URL('./to-figma.mjs', import.meta.url)), contract, '--patch', '1:2', '--project', 'kit', '--into', 'KITLIB'], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root, TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_DRAW_ROUTE: 'cloud', TOOLKIT_CLEARS_KEPT: clears, FIGMA_TOKEN: 'none' } }); return r.stdout + r.stderr; };
    const goes = patch(open, `${open}\n`), held = patch(shut, ''), kept = patch(open, `${open}\n`, '');
    ok('a public copy that is its own scratch file is not refused --patch there: it goes on to the project\'s tokens', /ENOENT.*tokens\.json/.test(goes) && !/refused/.test(goes), goes);
    ok('…a private library named as its own scratch file still is', /refused: kit: KITLIB is its library/.test(held), held);
    ok('…and on the cloud route, where nothing would clear its parts, the refusal names the route that goes on', /refused: KITLIB .*on the bridge route \(TOOLKIT_DRAW_ROUTE=bridge\)/.test(kept) && !/eval\.mjs/.test(kept), kept);
  } finally { fs.rmSync(R, { recursive: true, force: true }); }
}
{ // a shadow whose blend no walk recorded: a group's blend beside it is a row, as it may paint otherwise
  const card = (blend, layer, from) => ({ contract: 1, component: 'P', ...(from && { code: { from } }), props: {}, anatomy: { root: { kind: 'container', ...(blend && { blend: 'normal' }) }, art: { kind: 'graphic', parent: 'root', shadow: { layers: [{ x: 0, y: 1, blur: 2, spread: 0, color: '#000000', ...layer }] } } }, variants: [] });
  const rows = (layer, from) => roundTrip(card(false, layer), card(true, layer, from), { layoutUnit: true }).rows.filter((r) => r.at === 'root.blend').length;
  for (const type of ['DROP_SHADOW', 'INNER_SHADOW']) ok(`a group's blend over a ${type} with no blend recorded stays a row; one recorded NORMAL, none`, rows({ type }) === 1 && rows({ type, blendMode: 'NORMAL' }) === 0, JSON.stringify([rows({ type }), rows({ type, blendMode: 'NORMAL' })]));
  const own = (blend, layer) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container' }, art: { kind: 'graphic', parent: 'root', ...(blend && { blend: 'normal' }), shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000', ...layer }] } } }, variants: [] }), selfRows = (layer) => roundTrip(own(false, layer), own(true, layer), { layoutUnit: true }).rows.filter((r) => r.at === 'art.blend').length;
  ok('…and so for the shadow of the layer that states the blend', selfRows({}) === 1 && selfRows({ blendMode: 'NORMAL' }) === 0, JSON.stringify([selfRows({}), selfRows({ blendMode: 'NORMAL' })]));
  const holder = (blend) => ({ contract: 1, component: 'P', props: {}, anatomy: { root: { kind: 'container', ...(blend && { blend: 'normal' }) }, pill: { kind: 'instance', component: 'Pill', parent: 'root' } }, variants: [] }), inside = (layer) => roundTrip(holder(false), holder(true), { layoutUnit: true, mains: (n) => (n === 'Pill' ? card(false, { type: 'DROP_SHADOW', ...layer }) : null) }).rows.filter((r) => r.at === 'root.blend').length;
  ok('…and so for a shadow inside a component placed in the group', inside({}) === 1 && inside({ blendMode: 'NORMAL' }) === 0, JSON.stringify([inside({}), inside({ blendMode: 'NORMAL' })]));
  const css = roundTrip(card(false, { type: 'DROP_SHADOW', blendMode: 'NORMAL' }), card(true, { type: 'DROP_SHADOW' }, 'code'), { layoutUnit: true }).rows.filter((r) => r.at === 'root.blend');
  ok('…and one read from code, whose box-shadow has no blend to say, is none', !css.length, JSON.stringify(css));
}
{ // a layer hidden in a placed component by its visibility alone, which the walk lists the rest of (snapshot 0.101.0 on)
  const { createRequire } = await import('node:module'), { derive, mainsFrom } = createRequire(import.meta.url)('./derive.cjs');
  const box = (name) => ({ name, type: 'FRAME', sizing: 'FIXED/FIXED', w: 6, h: 6 }), tree = (name, kids) => ({ name, id: `9:${name.length}`, props: {}, variants: [{ name, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: kids }] });
  const pill = tree('Pill', [box('Dot'), box('Bar')]), row = (more) => derive(tree('Row', [{ name: 'Pill', type: 'INSTANCE', instanceOf: 'Pill', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...more }]), ['Pill'], { mains: mainsFrom({ Pill: pill }) }), main = derive(pill, ['Pill']);
  const hides = row({ overrides: ['visible'], children: [box('Bar')] }), code = structuredClone(hides); code.anatomy['pill/dot'] = { ...main.anatomy.dot, parent: 'pill' };
  const at = roundTrip(hides, code, { mains: (n) => (n === 'Pill' ? main : null), layoutUnit: true }).rows.map((r) => r.at);
  ok('code drawing a layer the design hides by visibility alone in a placed component is a row', at.includes('pill/dot'), JSON.stringify([hides.anatomy, at]));
}
{ // an instance whose every layer is hidden, beside one that hides nothing (`hidesAll`): from the stored walk to the contract,
  // the drawing, the generated code, that code read back in Chrome, and each held to the other
  const { createRequire } = await import('node:module'), { derive, mainsFrom, expand } = createRequire(import.meta.url)('./derive.cjs'), { findChrome } = await import('../shared/cdp.mjs'), { put } = await import('./fixtures/page-stand-ins.mjs');
  const white = [{ type: 'SOLID', color: '#336699' }], box = (name) => ({ name, type: 'FRAME', sizing: 'FIXED/FIXED', w: 6, h: 6, fills: white }), part = (more) => ({ name: 'Pill', type: 'INSTANCE', instanceOf: 'Pill', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'FIXED/FIXED', w: 20, h: 10, ...more });
  const pill = { name: 'Pill', id: '9:1', props: {}, variants: [{ name: 'Pill', type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'FIXED/FIXED', w: 20, h: 10, children: [box('Dot'), box('Bar')] }] };
  const wide = (v, more) => ({ name: `Wide=${v}`, type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', gap: 0, sizing: 'FIXED/FIXED', w: 40, h: 20, children: [part(more)] }), none = { overrides: ['visible'], children: [] };
  const row = (f, t) => ({ name: 'Row', id: '9:2', props: { Wide: ['False', 'True'] }, variants: [wide('False', f), wide('True', t)] }), mains = mainsFrom({ Pill: pill }), of = (spec) => derive(spec, ['Pill', 'Row'], { mains });
  const main = derive(pill, ['Pill', 'Row']), held = of(row({}, none)), plain = of(row({}, {})), at = (c, w) => expand(c, { wide: w }).pill, by = (n) => (n === 'Pill' ? main : null);
  ok('an instance with every layer hidden says so in its variant, and in no other', at(held, true).hidesAll === true && !('hidesAll' in at(held, false)) && !JSON.stringify(plain).includes('hidesAll'), JSON.stringify([held, plain]));
  const base = of(row(none, {})); ok('…and where the default hides them and another shows them, the other says nothing', at(base, false).hidesAll === true && !at(base, true).hidesAll, JSON.stringify(base));
  const rows = (a, b) => roundTrip(a, b, { mains: by }).rows.map((r) => r.at);
  ok('…held to one that hides nothing it is a row, either way round, and to itself none', rows(held, plain).includes('pill.hidesAll') && rows(plain, held).includes('pill.hidesAll') && !rows(held, held).length, JSON.stringify([rows(held, plain), rows(plain, held), rows(held, held)]));
  const shown = structuredClone(plain); shown.anatomy['pill/dot'] = { ...main.anatomy.dot, parent: 'pill' };
  ok('…and code that draws a layer there is a row at that layer', rows(held, shown).includes('pill/dot'), JSON.stringify(rows(held, shown)));
  const partly = structuredClone(shown); partly.variants = [{ when: { wide: true }, set: { 'pill.hidesAll': true }, remove: ['pill/dot'] }];
  ok('…and one drawn as its component is, in the variant that hides nothing, is none', !rows(held, partly).length, JSON.stringify(rows(held, partly)));
  // (drawn from the contract alone, no walk beside it: the drawing's own cut reads the word)
  const drew = async (c) => { const fake = fakeFigma({ known: { 'k-pill': { name: 'Pill', layers: [{ type: 'FRAME', name: 'Dot' }, { type: 'FRAME', name: 'Bar' }] } } }), k = structuredClone(c); k.anatomy.pill.key = 'k-pill';
    const r = await runOffline(pluginCode(k, { variants: { Pill: { Pill: 'k-pill' } } }, { mains: by }), fake); if (r.error) throw new Error(r.error);
    return Object.fromEntries(fake.byId.get(r.set).children.map((v) => [v.name, v.findAll((x) => /^(Dot|Bar)$/.test(x.name)).map((x) => x.visible)])); };
  const seen = await drew(held);
  ok('…drawn, each layer of it is hidden in that variant and shown in the other', isDeepStrictEqual(seen, { 'Wide=False': [true, true], 'Wide=True': [false, false] }), JSON.stringify(seen));
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read the generated code in (none found: install Chrome, the toolkit\'s one browser)', false);
  else { const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hides-all-')), repo = path.join(home, 'p'), ds = path.join(repo, 'figma-design-system');
    try {
      put(path.join(repo, 'snapshot.config.json'), { toolkit: path.resolve(import.meta.dirname, '..', '..'), project: 'p', paths: { tokens: 'figma-design-system/snapshot/tokens.json', components: 'figma-design-system/snapshot/components', styles: 'styles', graphics: false } });
      put(path.join(repo, 'styles', '_tokens.scss'), ':root { --x: 0; }\n'); put(path.join(ds, 'snapshot', 'tokens.json'), {});
      put(path.join(ds, 'design-system-context.md'), `# p\n\n\`\`\`json audit-settings\n${JSON.stringify({ language: 'en-US', libraries: { K: { name: 'P', code: { parity: { tiers: ['Light'] } } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ repo, files: { library: [{ key: 'K', roles: ['tokens', 'components'] }] } })}\n\`\`\`\n`);
      for (const [f, spec, c] of [['pill', pill, main], ['row', row({}, none), held]]) { put(path.join(ds, 'snapshot', 'components', f, 'figma.json'), spec); put(path.join(ds, 'snapshot', 'components', f, 'contract.json'), c); }
      const r = spawnSync(process.execPath, [fileURLToPath(new URL('./from-code.mjs', import.meta.url)), '--project', 'p', 'row', '--self'], { encoding: 'utf8', timeout: 120000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: home, TOOLKIT_READ_CACHE: 'off' } });
      const out = path.join(ds, 'round-trip', 'self', 'from-code', 'row.json'), got = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).asFigma : null, back = got ? roundTrip(held, got, { layoutUnit: true, mains: by }).rows : null;
      ok('…and its generated code, read back in Chrome, hides them all in that variant alone: no row', r.status === 0 && !!got && at(got, true).hidesAll === true && !at(got, false).hidesAll && !back.length, JSON.stringify([r.status, back, got, (r.stderr.match(/^.*Error.*$/m) || [r.stderr.slice(-300)])[0]]));
    } finally { fs.rmSync(home, { recursive: true, force: true }); } }
}
{ // a class's cursor equal to the page's `*`
  const { findChrome, launch, newPage, attach, navigate, call } = await import('../shared/cdp.mjs'), { walkPage } = await import('./from-code-page.mjs');
  if (!fs.existsSync(findChrome())) ok('Chrome is here to read a cursor in (none found: install Chrome, the toolkit\'s one browser)', false);
  else { const browser = await launch({});
    try { const tab = await attach(await newPage(browser.endpoint));
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><style>@layer base { * { cursor: default } } .card { cursor: pointer } .press { cursor: default } @layer parts { .laid { cursor: default } } .nest { &.in { cursor: default } } @media (max-width: 1px) { .off { cursor: default } } .bar * { height: 20px }</style><div id="stage"><div class="bar"><div class="card"><b>Bare</b><b class="other">Other</b><b class="press">Press</b><b class="laid">Laid</b><b class="nest in">Nest</b><b class="in">In</b><b class="off">Off</b></div></div></div>' });
      const parts = await walkPage({ call, figmaContract: null, others: {}, partClass: null, partModifiers: null, iconClass: null, marks: [], shownSel: {}, zeroShown: {}, swapSel: {}, ownRoots: {}, named: [], designNames: null, L: { tab, container: '#stage', instancePattern: null, root: '.bar' }, rootAt: '.bar', drawnHere: always(null), entryIds: null, modeKeys: [], stateKeyed: null, glyphs: {} });
      const said = (w) => ((parts.find((x) => x.content === w) || {}).unsaid || []).filter((x) => /^`cursor: /.test(x)).length, all = Object.fromEntries(['Press', 'Laid', 'Nest', 'Bare', 'Other', 'In', 'Off'].map((w) => [w, said(w)]));
      ok('a class that sets the cursor the page\'s `*` sets is said, in a layer or nested too', all.Press === 1 && all.Laid === 1 && all.Nest === 1, JSON.stringify([all, parts]));
      ok('…and not where no rule of its own holds: no class, a class of no cursor, one nested under another\'s, one under media that does not match', !all.Bare && !all.Other && !all.In && !all.Off, JSON.stringify(all));
      // (an <svg> has no innerText: a placed icon with nothing in it threw, and the page went unread)
      await navigate(tab, 'http://round-trip.test/', { html: '<!doctype html><div id="stage"><div class="bar"><svg class="glyph" width="16" height="16"><title>Icon</title><path visibility="hidden" d="M0 0h16v16H0z"/></svg><svg class="mark" width="16" height="16"><path d="M0 0h16v16H0z"/></svg></div></div>' });
      const drawn = await walkPage({ call, figmaContract: null, others: { glyph: '.glyph', mark: '.mark' }, partClass: null, partModifiers: null, iconClass: null, marks: [], shownSel: {}, zeroShown: {}, swapSel: {}, ownRoots: {}, named: [], designNames: null, L: { tab, container: '#stage', instancePattern: '^(glyph|mark)$', root: '.bar' }, rootAt: '.bar', drawnHere: always(null), entryIds: null, modeKeys: [], stateKeyed: null, glyphs: {} });
      const of = (c) => drawn.find((x) => x.slug === c) || {};
      ok('a placed component drawn as an <svg> is read: one with nothing shown in it says so, whatever its title, one with a path does not', of('glyph').nothingIn === true && of('mark').kind === 'instance' && !of('mark').nothingIn, JSON.stringify(drawn));
      tab.close();
    } finally { await browser.close(); } }
}
{ // the command line's own refusals before it draws: a set updated from a base that is no longer the library's, or that
  // cannot be read, and a run that would leave its parts in a registered file. Run whole over a made-up project, the
  // Desktop Bridge a stand-in that answers the walk and says each call sent; any connection ends the run, said
  const { pathToFileURL } = await import('node:url'), { walkChip } = await import('./fixtures/walked-chip.mjs');
  const req = createRequire(import.meta.url), { compact } = req('../snapshot/spec.cjs'), { derive } = req('./derive.cjs'), router = req('../snapshot/projects.cjs');
  const R = fs.mkdtempSync(path.join(os.tmpdir(), 'to-figma-update-'));
  try {
    const home = path.join(R, 'projects', 'good', 'figma-design-system'), components = path.join(home, 'snapshot', 'components'), file = (rel, x) => { const at = path.join(R, rel); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, typeof x === 'string' ? x : JSON.stringify(x)); return at; };
    const services = pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../figma-audit/services.mjs')).href;
    file('projects/good/figma-design-system/design-system-context.md', `# good\n\n\`\`\`json audit-settings\n${JSON.stringify({ libraries: { LIB: { name: 'good', draw: { scratch: 'SCRATCH' } } } })}\n\`\`\`\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'LIB', roles: ['tokens', 'components'] }], screens: [{ key: 'SCREENS' }] } })}\n\`\`\`\n`);
    const tokens = file('projects/good/figma-design-system/snapshot/tokens.json', { collections: {}, textStyles: [], effects: [] }), index = (x) => file('projects/good/figma-design-system/snapshot/index.json', { components: x });
    index({});
    file('roots', '');
    const bridge = file('bridge.mjs', `import fs from 'node:fs'; export * from ${JSON.stringify(`${services}?real`)};
export const drawServiceFor = () => ({ port: 1 });
export const figmaExec = async (svc, key, code, ms, say) => { if (/saveVersionHistoryAsync/.test(code) && process.env.STAND_IN_VERSION) { fs.writeSync(2, 'SENT a version of ' + key + ', ' + say.does + ', ' + say.asked + '\\n'); return JSON.parse(process.env.STAND_IN_VERSION); } fs.writeSync(2, 'SENT ' + (/^const SCOPE = /.test(code) ? 'the walk' : 'another call') + '\\n'); if (/^const SCOPE = /.test(code)) return JSON.parse(fs.readFileSync(process.env.STAND_IN_LIVE, 'utf8')); process.exit(99); };`);
    const stand = file('stand.mjs', `import fs from 'node:fs'; import net from 'node:net'; import { registerHooks } from 'node:module';
registerHooks({ resolve: (s, c, next) => { const r = next(s, c); return r.url === ${JSON.stringify(services)} ? { ...r, url: ${JSON.stringify(pathToFileURL(bridge).href)} } : r; } });
const stop = (what) => { fs.writeSync(2, 'STARTED ' + what + '\\n'); process.exit(99); };
net.Socket.prototype.connect = () => stop('a connection');
globalThis.fetch = async (u) => { u = String(u); return /[?]depth=1&branch_data=true$/.test(u) ? new Response('{"document":{}}') : /\\/versions\\b/.test(u) ? new Response(JSON.stringify({ versions: await Promise.all(JSON.parse(process.env.STAND_IN_HISTORY || '[]').map(async (label) => ({ id: 'v0', label: label && label.replace('$TITLE', (await import(${JSON.stringify(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../shared/screens-session.mjs')).href)})).runTitle()) }))) })) : /\\/(components|styles)\\b/.test(u) ? new Response('{"meta":{"components":[],"styles":[]}}') : /\\/variables\\/published$/.test(u) ? new Response('{"meta":{"variables":{},"variableCollections":{}}}') : stop('a fetch of ' + u); };`);
    const cli = (args, env = {}) => { const r = spawnSync(process.execPath, ['--import', stand, fileURLToPath(new URL('./to-figma.mjs', import.meta.url)), ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(R, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_DRAW_ROUTE: 'bridge', TOOLKIT_CLEARS_KEPT: '', FIGMA_TOKEN: 'none', ...env } }); return { status: r.status, said: r.stdout + r.stderr }; };
    const chip = async (o) => (await walkChip(o)).components.find((x) => x.name === 'Chip'), now = await chip(), then = await chip({ radius: 8 }), read = (comp, names, at) => derive(compact(comp), names, router.deriveOptionsFor(components)(at));
    const update = (live, base, more) => cli([base, '--patch', now.id, '--base', base, '--project', 'good', '--into', 'SCRATCH'], { STAND_IN_LIVE: file('live.json', live), ...more });
    const base = file('base.json', read(now, ['Chip'])), sent = (r) => [...r.said.matchAll(/^SENT (.*)$/gm)].map((m) => m[1]).join(), onlyWalk = (r) => r.status === 1 && sent(r) === 'the walk' && !/STARTED/.test(r.said);

    const same = update({ components: [now] }, base);
    ok('control: to-figma --patch whose base is the component as the library holds it now goes on past it to the drawing', /^SENT the walk$/m.test(same.said) && /SENT another call|STARTED/.test(same.said) && !/refused/.test(same.said), same);
    for (const [what, live] of [['nothing', null], ['a file without it', { components: [{ ...now, id: '9:9' }] }]]) {
      const r = update(live, base);
      ok(`to-figma --patch is refused where the library answers the walk with ${what}, naming the set, and nothing more is sent`, onlyWalk(r) && r.said.includes(`refused: ${now.id} could not be read from the library; nothing was changed`), r);
    }
    for (const [what, live] of [['a layer\'s look', then], ['a property', await chip({ props: { label: false } })]]) {
      const r = update({ components: [live] }, base);
      ok(`to-figma --patch is refused where ${what} changed in the library since the draft was made, and nothing more is sent`, onlyWalk(r) && /refused: Chip has changed in the library since this draft was made; nothing was changed/.test(r.said), r);
    }
    // a stored snapshot whose contract today's code no longer derives: whether the library changed cannot be told, said as that
    index({ chip: { name: 'Chip', file: 'SCRATCH' } });
    const stored = file('projects/good/figma-design-system/snapshot/components/chip/figma.json', now), held = (c) => file('projects/good/figma-design-system/snapshot/components/chip/contract.json', c), asStored = read(JSON.parse(fs.readFileSync(stored, 'utf8')), ['Chip'], 'chip');
    held({ ...asStored, anatomy: {} }); const older = update({ components: [then] }, base);
    held(asStored); const changed = update({ components: [then] }, base);
    ok('…and where the stored snapshot\'s contract is an older toolkit\'s, it says that cannot be told, never that the library changed; where it is today\'s, that it changed',
      onlyWalk(older) && /refused: Chip's snapshot is older than the toolkit's contracts.*nothing was changed/.test(older.said) && onlyWalk(changed) && /refused: Chip has changed in the library/.test(changed.said), [older, changed]);

    const screen = file('screen.json', { contract: 1, component: 'Home', screen: true, props: {}, anatomy: { root: { kind: 'container' } }, variants: [] }), inPlace = (env) => cli([screen, '--run', '--screen', '1:2', '--in-place', '--project', 'good', '--into', 'SCREENS'], env);
    // a screen drawn over the file's own: the version is saved by the run itself, whatever a variable says
    const inHistory = (word) => inPlace({ TOOLKIT_CLEARS_KEPT: clearsKept('SCREENS', 'eval'), TOOLKIT_SCREEN_VERSION_SAVED: '1', STAND_IN_VERSION: word }), saved = inHistory('"v1"'), unnamed = inHistory('null');
    ok('to-figma --in-place saves a version of the file before anything is drawn there, sent as the act the person asked for; where Figma names none, nothing is drawn', /^a version of SCREENS was saved first: v1\./m.test(saved.said) && /SENT a version of SCREENS, writes, the screen drawn in place, --in-place\n[^]*SENT another call/.test(saved.said) && unnamed.status === 2 && sent(unnamed) === 'a version of SCREENS, writes, the screen drawn in place, --in-place' && /refused: Figma named no version when asked to save one of SCREENS.*nothing was drawn/.test(unnamed.said), [saved, unnamed]);

    // …once for all the screens of a run: the next one finds it by its title in the file's history
    // (its parent an eval.mjs, as a run's is, so the title is the run's)
    { const evals = file('eval.mjs', "import { spawnSync } from 'node:child_process'; process.exit(spawnSync(process.execPath, process.argv.slice(2), { stdio: 'inherit', env: { ...process.env, TOOLKIT_CLEARS_KEPT: `eval ${process.pid} SCREENS` } }).status);\n");
      const titled = (labels) => { const r = spawnSync(process.execPath, [evals, '--import', stand, fileURLToPath(new URL('./to-figma.mjs', import.meta.url)), screen, '--run', '--screen', '1:2', '--in-place', '--project', 'good', '--into', 'SCREENS'], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(R, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'roots'), TOOLKIT_DRAW_ROUTE: 'bridge', FIGMA_TOKEN: 'none', STAND_IN_VERSION: '"v2"', STAND_IN_HISTORY: JSON.stringify(labels) } }); return { status: r.status, said: r.stdout + r.stderr }; };
      const next = titled([null, '$TITLE ']), others = titled([null, 'Before the screens run 1, started Thu Jan  1 00:00:00 2026', '$TITLE, again']);
      ok('…and where the file\'s history holds a version by this run\'s title none is saved again, and the screen is drawn; a version of another title is not it', !/a version of SCREENS/.test(next.said) && sent(next) === 'another call' && /^a version of SCREENS was saved first: v2\./m.test(others.said), [next, others]); }
    // a run that would leave its parts in a project's registered file, with nothing to clear them (toolkit-standard §D 29)
    fs.rmSync(tokens);
    for (const route of ['bridge', 'cloud']) {
      const r = inPlace({ TOOLKIT_DRAW_ROUTE: route }), let_ = inPlace({ TOOLKIT_DRAW_ROUTE: route, TOOLKIT_CLEARS_KEPT: clearsKept('SCREENS', 'eval') }), left = ['eval', clearsKept('SCRATCH', 'eval')].map((w) => inPlace({ TOOLKIT_DRAW_ROUTE: route, TOOLKIT_CLEARS_KEPT: w }));
      ok(`a run by the ${route} that would keep its parts in a project's registered file is refused with nothing sent, unless its caller clears them there: a word left set, or another file's, is none`,
        left.every((x) => x.status === 2 && /nothing to clear them/.test(x.said) && !/SENT|STARTED/.test(x.said)) && r.status === 2 && /^refused: SCREENS is a project's own registered file, and this run would keep its parts there with nothing to clear them/m.test(r.said) && !/SENT|STARTED/.test(r.said) && /ENOENT.*tokens\.json/.test(let_.said) && !/refused/.test(let_.said), [r, let_, left]);
    }

    // the screens gate's own two rules, told apart from the rule on every registered file: here none is known as registered
    const where = { files: { library: [{ key: 'LIB' }, { key: 'LIB2' }], screens: [{ key: 'SCREENS' }], documentation: { key: 'DOCS' }, icons: [{ key: 'ICONS' }] } }, gate = (key) => screenTargetRefusal(where, 'good', key, { inPlace: true, facts: noFacts() });
    ok('a screen is never drawn into one of its project\'s libraries, said as that, each of several', ['LIB', 'LIB2'].every((k) => gate(k) === `${k} is good's library: the screens leg never draws into a library`), ['LIB', 'LIB2'].map(gate));
    ok('…nor into another file its project registers, whatever its kind; its screens file in place and a copy pass', ['DOCS', 'ICONS'].every((k) => (gate(k) || '').startsWith(`${k} is one of good's registered files (production), not its screens file`)) && gate('SCREENS') === null && gate('COPY') === null, ['DOCS', 'ICONS', 'SCREENS', 'COPY'].map(gate));
  } finally { fs.rmSync(R, { recursive: true, force: true }); }
}
passed();
