// The Screens stage's candidates, from stand-in walk results and a stand-in `figma`, with the real probes.
//   node skills/figma-screens-audit/tests/test-screens.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const src = fs.readFileSync(path.join(HERE, '..', 'scripts', 'screens.js'), 'utf8');
import { keeps } from '../../../tools/shared/fixtures/answers.mjs';
import * as OVERRIDES from '../../../tools/shared/overrides.mjs';
// (the stage over the shared screens walk, tools/shared/screens-walk.js, as the sessions and Audit lite carry it)
const walkSrc = fs.readFileSync(path.join(ROOT, 'tools/shared/screens-walk.js'), 'utf8');
const loadWith = (fca, figma) => new Function('FCA', 'figma', 'OVERRIDES', 'W', src)(fca, figma, OVERRIDES, new Function('FCA', 'figma', 'OVERRIDES', walkSrc)(fca, figma, OVERRIDES));
const load = (figma) => loadWith(FCA, figma);

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };

const { candidatesOf } = load(undefined);
const result = {
  findings: [
    { kind: 'detached', path: 'Checkout / Card', by: 'figma' },
    { kind: 'detached', path: 'Checkout', by: 'figma', root: true },
    { kind: 'detached', path: 'Checkout / Panel', by: 'name' },
    { kind: 'orphan', path: 'Checkout / Gone' },
    { kind: 'raw', path: 'Checkout / Divider', type: 'RECTANGLE' },
    { kind: 'raw', path: 'Checkout / Buttons', type: 'GROUP' },
    { kind: 'raw', path: 'Checkout / Title', type: 'TEXT', styled: true },
    { kind: 'raw', path: 'Checkout / Note', type: 'TEXT', styled: false },
    ...Array.from({ length: 10 }, (_, i) => ({ kind: 'unbound', path: 'Checkout / Row ' + i, prop: 'itemSpacing', id: '9:' + i })),
  ],
  uses: {
    k1: { name: 'Button', count: 3, variants: { 'Variant=Primary': 2, 'Variant=Ghost': 1 }, descriptions: ["Usage\nThe main action of a view\n\nDon't\nTwo primaries in one view"] },
    k2: { name: 'Badge', count: 1, variants: {}, descriptions: ['Shows a count.'] },
  },
};
const s = candidatesOf({ screen: 'Checkout', id: '1:2', page: 'Flows', result });
const by = Object.fromEntries(s.candidates.map((c) => [c.rule, c]));
ok('a screen is the row\'s set, with its node id and page', s.set === 'Checkout' && s.id === '1:2' && s.page === 'Flows');
ok('one candidate per kind of defect on the screen, plus a usage row for the component with guidelines',
  JSON.stringify(Object.keys(by).sort()) === JSON.stringify(['screen-detached', 'screen-orphan', 'screen-raw', 'screen-text', 'screen-unbound', 'screen-usage']), Object.keys(by).join());
ok('a detach Figma marks inside the screen counts; the screen itself, detached from a template, and a frame only named like a component do not',
  by['screen-detached'].text.startsWith('1 detached copy of a component on Checkout: Checkout / Card.'));
ok('a styled text is the designer\'s own; an unstyled one is a row', by['screen-text'].text.includes('Checkout / Note') && !by['screen-text'].text.includes('Title'));
ok('a hand-drawn layer names its type; a group, which only holds layers, is not one', by['screen-raw'].text.includes('Checkout / Divider (rectangle)') && !by['screen-raw'].text.includes('Buttons'));
ok('a long list still carries every layer\'s node id, for a fix to reach them all', by['screen-unbound'].nodes.length === 10 && by['screen-unbound'].nodes[9] === '9:9');
ok('a long list keeps eight and counts the rest', /^10 values not bound to tokens on Checkout: .*Row 7 itemSpacing; and 2 more\./.test(by['screen-unbound'].text), by['screen-unbound'].text);
const u = by['screen-usage'];
ok('a usage row carries the count, the variants, the guidelines and the neighbours',
  u.text === "Button is placed 3 times on Checkout (Variant=Primary ×2, Variant=Ghost ×1). Its description's Usage: The main action of a view. Its Don't: Two primaries in one view. Also on the screen: Badge ×1.", u.text);
ok('a component whose description has no guidelines gets no usage row', !s.candidates.some((c) => c.key.endsWith('|Badge')));
ok('the missing component leads, the usage row comes last', s.candidates[0].rule === 'screen-orphan' && s.candidates[s.candidates.length - 1].rule === 'screen-usage');
ok('every candidate has what the report needs', s.candidates.every((c) => c.sev && c.rule && c.key && c.text && c.advice));
const twinUses = { b: { name: 'Button', count: 2, variants: {}, descriptions: ["Don't\nY"] }, a: { name: 'Button', count: 1, variants: {}, descriptions: ["Don't\nX"] } };
const twin = candidatesOf({ screen: 'Cart', id: '4:1', page: 'Flows', result: { findings: [], uses: twinUses } });
const swapped = candidatesOf({ screen: 'Cart', id: '4:1', page: 'Flows', result: { findings: [], uses: { a: twinUses.a, b: twinUses.b } } });
ok('two components of one name are told apart in their rows and keys, numbered by key whatever the order met',
  twin.candidates.map((c) => c.text.split(' on ')[0]).join() === 'Button #1 is placed 1 time,Button #2 is placed 2 times' && new Set(twin.candidates.map((c) => c.key)).size === 2
  && JSON.stringify(twin.candidates) === JSON.stringify(swapped.candidates), JSON.stringify(twin.candidates.map((c) => c.text)));
// one variant's Don't never claims the next variant's plain prose
const kept2 = candidatesOf({ screen: 'Cart', id: '4:1', page: 'Flows', result: { findings: [], uses: { c: { name: 'Chip', count: 2, variants: {}, descriptions: ["Don't\n- Nest in a card", 'Compact chip for dense tables.', "Don't\nNest in a card"] } } } });
ok('each description is read on its own: prose after another variant\'s Don\'t stays out of it, and a line two share is said once', kept2.candidates[0].text.includes("Its Don't: Nest in a card.") && !kept2.candidates[0].text.includes('card; Nest') && !kept2.candidates[0].text.includes('Compact chip'), kept2.candidates[0].text);
const alone = candidatesOf({ screen: 'Cart', id: '4:1', page: 'Flows', result: { findings: [], uses: { b: twinUses.b } } });
ok('a usage row keeps its key when a component of the same name joins the screen', alone.candidates[0].key === twin.candidates.find((c) => c.text.startsWith('Button #2')).key);
// what a screen takes from outside its source library (report aab05a29): the file's own, another library's
const outsideRows = candidatesOf({ screen: 'Jobs', id: '5:1', page: 'Flows', result: { uses: {}, findings: [
  { kind: 'local', what: 'component', name: '_h2', path: 'Jobs / Title', id: '5:2' },
  { kind: 'local', what: 'variable', name: 'gap/local', path: 'Jobs / Row', id: '5:3' },
  { kind: 'foreign', what: 'text style', name: 'Body/other', path: 'Jobs / Note', id: '5:4' },
] } });
const ob = Object.fromEntries(outsideRows.candidates.map((c) => [c.rule, c]));
ok('a part that is the file\'s own is one screen-local row, naming what it is', ob['screen-local'] && /^2 parts that are the file's own on Jobs: Jobs \/ Title \(component _h2\); Jobs \/ Row \(variable gap\/local\)\./.test(ob['screen-local'].text) && ob['screen-local'].nodes.join() === '5:2,5:3', ob['screen-local'] && ob['screen-local'].text);
ok('…and one from another library a screen-foreign row', ob['screen-foreign'] && ob['screen-foreign'].text.startsWith('1 part from another library on Jobs: Jobs / Note (text style Body/other).'), ob['screen-foreign'] && ob['screen-foreign'].text);
// the walk itself, over stand-in nodes: a local main, a library main not among the source's keys, a library main that
// is, a local variable bound, a foreign text style; with no sources, only the file's own is said
{
  const vars = { 'V:local': { id: 'V:local', name: 'gap/local', remote: false, key: 'vl' }, 'V:local2': { id: 'V:local2', name: 'gap/local', remote: false, key: 'vl2' }, 'V:lib': { id: 'V:lib', name: 'gap/m', remote: true, key: 'vk' } };
  const styles = { 'S:other': { name: 'Body/other', remote: true, key: 'sx' }, 'S:lib': { name: 'Body/md', remote: true, key: 'sk' } };
  const prev = globalThis.figma;
  globalThis.figma = { variables: { getVariableByIdAsync: async (id) => vars[id] || null }, getStyleByIdAsync: async (id) => styles[id] || null };
  try {
    const mains = { a: { name: '_h2', remote: false, key: 'lk', parent: { type: 'PAGE' }, description: '' }, b: { name: 'Chip', remote: true, key: 'fk', parent: null, description: '' }, c: { name: 'Button', remote: true, key: 'ck', parent: null, description: '' } };
    const inst = (id, m) => ({ type: 'INSTANCE', name: mains[m].name, id, visible: true, children: [], _m: m });
    const root = { type: 'FRAME', name: 'Jobs', id: '1', visible: true, layoutMode: 'VERTICAL', itemSpacing: 8, boundVariables: { itemSpacing: { id: 'V:local' } }, fills: [], strokes: [],
      children: [inst('2', 'a'), inst('3', 'b'), inst('4', 'c'),
        { type: 'TEXT', name: 'Note', id: '5', visible: true, textStyleId: 'S:other', children: [] }, { type: 'TEXT', name: 'Body', id: '6', visible: true, textStyleId: 'S:lib', children: [] },
        { type: 'FRAME', name: 'Row', id: '7', visible: true, layoutMode: 'VERTICAL', itemSpacing: 4, boundVariables: { itemSpacing: { id: 'V:lib' } }, fills: [], strokes: [], children: [] },
        { type: 'FRAME', name: 'Pad', id: '8', visible: true, layoutMode: 'VERTICAL', paddingLeft: 8, paddingRight: 8, itemSpacing: 4, boundVariables: { paddingLeft: { id: 'V:local' }, paddingRight: { id: 'V:local' }, itemSpacing: { id: 'V:local2' } }, fills: [], strokes: [], children: [] }] };
    const mainOf = async (n) => mains[n._m];
    const said = (r) => r.findings.filter((x) => (x.kind === 'local' || x.kind === 'foreign') && x.id !== '8').map((x) => `${x.kind}:${x.what}:${x.name}`).sort().join(',');
    const onPad = (r) => r.findings.filter((x) => x.kind === 'local' && x.id === '8').length;
    const unasked = await FCA.composedFindings(root, mainOf, undefined, {});
    ok('the walk: a caller that never asks (a prototype\'s grade, the components audit) is told nothing of outside parts', said(unasked) === '', said(unasked));
    const bare = await FCA.composedFindings(root, mainOf, undefined, { sources: {} });
    ok('the walk: with no sources, only what is the file\'s own (a local main, a local variable)', said(bare) === 'local:component:_h2,local:variable:gap/local', said(bare));
    ok('…one finding per layer and part: two paddings on one variable are one, two variables of one name stay two', onPad(bare) === 2, String(onPad(bare)));
    const judged = await FCA.composedFindings(root, mainOf, undefined, { sources: { components: new Set(['ck']), variables: new Set(['vk']), styles: new Set(['sk']) } });
    ok('…with the source\'s keys, a main, variable or text style of another library is foreign; the source\'s own are not', said(judged) === 'foreign:component:Chip,foreign:text style:Body/other,local:component:_h2,local:variable:gap/local', said(judged));
  } finally { globalThis.figma = prev; }
}
// a change inside a placed component that no prop of it sets (FCA.screenSets, the screens draw's test too): the row
{
  const rows = candidatesOf({ screen: 'Home', id: '6:1', page: 'Flows', result: { uses: {}, findings: [
    { kind: 'override', path: 'Home / Button', layer: '', id: '10:1', fields: ['fills'] },
    { kind: 'override', path: 'Home / Button', layer: 'Label', id: 'I10:1;m:4', fields: ['characters'] },
  ] } });
  const o = rows.candidates.find((c) => c.rule === 'screen-override');
  ok('a change no prop sets is one screen-override warning per screen, naming the layer and its fields', o && o.sev === 'warning' && o.text.startsWith('2 changes inside placed components that no property sets on Home: Home / Button: fills, not a prop; Home / Button > Label: characters, not a prop.') && o.nodes.join() === '10:1,I10:1;m:4', o && o.text);
}
// …and the walk, given Figma's verdicts (judgeScreen's): each listed field takes its class first, props, what sets
// nothing seen, a placed instance's own size (a slot item's too), a picture; every other field its verdict. A real
// one is a row with the reset's value and the screen's, a stale one goes to the placed instance for the repair, one
// Figma could not judge is counted; with no verdicts, nothing is told.
{
  const L = (type, name, id, extra = {}) => ({ type, name, id, visible: true, children: [], ...extra });
  const solid = (r) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0, b: 0 } }];
  const card = { type: 'COMPONENT', id: 'm:1', key: 'kc', name: 'Card', remote: true, parent: null, description: '', children: [], findAll: () => [] };
  const chip = L('INSTANCE', 'Chip', 'I10:1;m:6;c', { main: card, width: 40, overrides: [{ id: 'I10:1;m:6;c', overriddenFields: ['width'] }] });
  const placed = L('INSTANCE', 'Card', '10:1', { main: card, width: 200, children: [
    L('FRAME', 'Title', 'I10:1;m:2', { fills: solid(1) }), L('FRAME', 'Panel', 'I10:1;m:3', { fills: solid(0.5) }), L('FRAME', 'Photo', 'I10:1;m:4', { fills: [{ type: 'IMAGE', visible: true, imageHash: 'h' }] }),
    L('FRAME', 'Extra', 'I10:1;m:5'), L('SLOT', 'Content', 'I10:1;m:6', { children: [chip] }), L('INSTANCE', 'Icon', 'I10:1;m:7', { main: card })],
    overrides: [{ id: '10:1', overriddenFields: ['componentProperties', 'width', 'pluginData'] }, { id: 'I10:1;m:2', overriddenFields: ['fills'] }, { id: 'I10:1;m:3', overriddenFields: ['fills'] },
      { id: 'I10:1;m:4', overriddenFields: ['fills'] }, { id: 'I10:1;m:5', overriddenFields: ['opacity'] }] });
  const screen = L('FRAME', 'Home', '9:1', { fills: [], strokes: [], children: [placed] });
  const verdicts = new Map([
    ['I10:1;m:2|fills', { verdict: 'real', now: solid(1), truth: solid(0) }], ['I10:1;m:3|fills', { verdict: 'stale', now: solid(0.5), truth: solid(0.5) }],
    ['I10:1;m:4|fills', { verdict: 'real', now: placed.children[2].fills, truth: [] }], ['I10:1;m:7|mainComponent', { verdict: 'real', now: 'Close', truth: 'Arrow' }]]);
  const walk = async (opts) => (await FCA.composedFindings(screen, async (x) => x.main, undefined, { overrides: OVERRIDES, ...opts })).findings.filter((x) => /override|stale/.test(x.kind));
  ok('without Figma\'s verdicts the walk tells no override', (await walk({})).length === 0);
  const got = await walk({ verdicts }), by = (k) => got.filter((x) => x.kind === k);
  ok('given them: a recolour and a swap by hand are rows with the reset\'s value and the screen\'s; props, plugin data, the instance\'s own width, a slot item\'s own width and a picture are not',
    JSON.stringify(by('override').map((x) => [x.layer, x.fields, x.values])) === JSON.stringify([['Title', ['fills'], { fills: ['#000000', '#ff0000'] }], ['Icon', ['mainComponent'], { mainComponent: ['Arrow', 'Close'] }]]), JSON.stringify(by('override')));
  ok('…a stale field goes to the placed instance', by('stale').length === 1 && by('stale')[0].id === '10:1' && by('stale')[0].fields.join() === 'Panel: fills', JSON.stringify(by('stale')));
  ok('…a field Figma could not judge is counted apart, never told', by('override-unread').length === 1 && by('override-unread')[0].layer === 'Extra', JSON.stringify(by('override-unread')));
  const rows = candidatesOf({ screen: 'Home', id: '9:1', page: 'Flows', result: { uses: {}, findings: got } }).candidates, row = (r) => rows.find((c) => c.rule === r);
  ok('…the row names each field with the reset\'s value and the screen\'s, and counts what was not judged', row('screen-override').text.includes('Home / Card > Title: fills (#000000 → #ff0000), not a prop') && /1 other listed change could not be judged by Figma's reset/.test(row('screen-override').text), row('screen-override').text);
  // (a card sized by its grid, its width's variable unbound: the binding's only moved key is the screen's own size, so
  // it is the screen's, never a row; the repair's plan holds the same, OVERRIDES.bindingOwn. Met live 2026-12-14: 180
  // such cards were rows the repair rightly never reverted)
  placed.overrides.push({ id: '10:1', overriddenFields: ['boundVariables'] });
  const sized = new Map([...verdicts, ['10:1|boundVariables', { verdict: 'real', now: { topLeftRadius: { type: 'VARIABLE_ALIAS', id: 'r' } }, truth: { topLeftRadius: { type: 'VARIABLE_ALIAS', id: 'r' }, width: { type: 'VARIABLE_ALIAS', id: 'w' } } }]]);
  const gotSized = await walk({ verdicts: sized });
  ok('a binding whose only moved key is the instance\'s own width is the screen\'s: no row', !gotSized.some((x) => x.kind === 'override' && x.fields.includes('boundVariables')), JSON.stringify(gotSized.filter((x) => x.kind === 'override')));
  placed.overrides.pop();
  const trace = [];
  await walk({ verdicts, trace });
  const v = Object.fromEntries(trace.map((t) => [t.id + ' ' + t.field, t.verdict]));
  ok('with opts.trace, each listed field\'s class or verdict', v['10:1 width'] === 'own' && v['10:1 componentProperties'] === 'props' && v['10:1 pluginData'] === 'ignored' && v['I10:1;m:6;c width'] === 'own' && v['I10:1;m:2 fills'] === 'real' && v['I10:1;m:3 fills'] === 'stale' && v['I10:1;m:4 fills'] === 'content' && v['I10:1;m:5 opacity'] === 'unread', JSON.stringify(v));
}

// the walk over a stand-in file. A library (a page with components at its top or in a section there) holds no
// screens, its cover and docs pages included; a product file's pages all do, but those the project exempts, and a
// component made inside a screen leaves its page a product page.
const node = (type, name, extra = {}) => ({ type, name, id: name, visible: true, children: [], ...extra });
const page = (name, children) => ({ type: 'PAGE', name, children });
const fakeFigma = (pages) => ({ root: { children: pages }, loadAllPagesAsync: async () => {} });
const cover = page('Cover', [node('FRAME', 'Thumbnail')]);
const lib = page('❖ Button', [node('SECTION', 'Button', { children: [node('COMPONENT_SET', 'Button')] }), node('FRAME', 'Doc frame')]);
const flows = page('Flows', [node('FRAME', 'Checkout', { fills: [], children: [node('COMPONENT', 'List item')] }), node('SECTION', 'Onboarding', { children: [node('FRAME', 'Welcome')] })]);
ok('a library holds no screens: its cover and docs pages are not read', (await load(fakeFigma([cover, lib, page('Changelog', [node('FRAME', 'Notes')])])).pages()).length === 0);
ok('…and it says which page made it one; a product file says nothing', /page "❖ Button" holds components/.test(await load(fakeFigma([cover, lib, flows])).asLibrary()) && await load(fakeFigma([cover, flows])).asLibrary() === null);
ok('a library has no screens fact', await load(fakeFigma([cover, lib])).hasScreens() === false);
const api = load(fakeFigma([cover, flows]));
ok('in a product file every page is read but an exempt one, a component made inside a screen notwithstanding', (await api.pages(['Cover'])).map((p) => p.name).join() === 'Flows');
ok('the screens fact: a product page with a screen', await api.hasScreens(['Cover']) === true);
const ran = await api.run(['Cover']);
ok('run: every screen walked, on the pages read', ran.screens === 2 && ran.pages === 1 && ran.failed.length === 0, JSON.stringify(ran));
// the screen is removed mid-walk: after the walk starts, even its name throws
const brokenFCA = Object.assign({}, FCA, { composedFrame: async (s) => { if (s.name === 'Checkout') { Object.defineProperty(s, 'name', { get() { throw new Error('removed'); } }); throw new Error('gone'); } return FCA.composedFrame(s); } });
const partial = await loadWith(brokenFCA, fakeFigma([flows])).run();
ok('a screen that cannot be read is named with its node id and why, and the rest still walked', JSON.stringify(partial.failed) === JSON.stringify([{ screen: 'Checkout', id: 'Checkout', why: 'not walked: gone' }]) && partial.screens === 1, JSON.stringify(partial));

// a selection scopes the run to the screens it covers (parents linked as Figma's are)
const link = (n, parent) => { n.parent = parent; for (const c of n.children || []) link(c, n); return n; };
const flows2 = link(page('Flows', [node('FRAME', 'Checkout', { fills: [], children: [node('FRAME', 'Row', { children: [node('TEXT', 'Label')] })] }),
  node('SECTION', 'Onboarding', { children: [node('FRAME', 'Welcome'), node('FRAME', 'Sign in'), node('SECTION', 'Inner', { children: [node('FRAME', 'Deep')] })] }),
  node('SECTION', 'Old', { visible: false, children: [node('FRAME', 'Gone')] }), node('FRAME', 'Draft', { visible: false }), node('TEXT', 'Note')]), null);
const archive = link(page('Archive', [node('FRAME', 'Legacy')]), null);
const api2 = load(fakeFigma([flows2, archive]));
const [checkout, onboarding, old, draft, note] = flows2.children, label = checkout.children[0].children[0];
const names = (xs) => JSON.stringify(xs.map((x) => x.name));
ok('a selected screen covers itself', names(api2.covered([onboarding.children[0]])) === '["Welcome"]');
ok('a selected layer covers the screen it sits in', names(api2.covered([label])) === '["Checkout"]');
ok('a selected section covers every screen in it, a nested section too', names(api2.covered([onboarding])) === '["Welcome","Sign in","Deep"]');
ok('a hidden frame, a loose text and nothing selected cover no screen', !api2.covered([draft]).length && !api2.covered([note]).length && !api2.covered([]).length);
const kept = await api2.selected([onboarding.children[1], old.children[0], archive.children[0]], ['Archive']);
ok('selected keeps only the screens the audit walks, naming the rest: an exempt page, a hidden section', JSON.stringify(kept) === JSON.stringify({ screens: [{ id: 'Sign in', name: 'Sign in' }], dropped: ['Gone', 'Legacy'] }), JSON.stringify(kept));
const libPage = link(page('❖ Button', [node('COMPONENT_SET', 'Button'), node('FRAME', 'Doc frame')]), null);
ok('in a library a selected docs frame scopes nothing and drops nothing, exempt pages given or not', JSON.stringify(await load(fakeFigma([libPage])).selected([libPage.children[1]], ['Cover'])) === '{"screens":[],"dropped":[]}');
ok('a hidden frame selected is named as dropped, not silently nothing', JSON.stringify((await api2.selected([draft], [])).dropped) === '["Draft"]');
{ const icon = link(node('INSTANCE', 'Icon', { visible: false }), checkout);
  const r2 = await api2.selected([icon], []);
  const inHidden = link(node('FRAME', 'Card'), draft);
  ok('a layer inside a hidden screen names that screen as dropped', JSON.stringify(await api2.selected([inHidden], [])) === '{"screens":[],"dropped":["Draft"]}');
  ok('a hidden layer inside a visible screen keeps the screen and drops nothing', JSON.stringify(r2) === '{"screens":[{"id":"Checkout","name":"Checkout"}],"dropped":[]}', JSON.stringify(r2)); }
const scoped = await api2.run(['Archive'], ['Sign in']);
ok('run on a selection walks those screens alone and names them', scoped.screens === 1 && JSON.stringify(scoped.names) === '["Sign in"]', JSON.stringify(scoped));
ok('run with no selection walks every screen', (await api2.run(['Archive'], [])).screens === 4);

// the session's script: the real probes and screens.js, run as the bridge's execute tool runs code
{
  const { sessionScript } = await import('../scripts/session.mjs');
  const n2 = (type, name, extra = {}) => ({ type, name, id: name, visible: true, children: [], fills: [], strokes: [], ...extra });
  const pg = link({ type: 'PAGE', name: 'Flows', id: 'P', children: [n2('FRAME', 'Checkout', { children: [n2('RECTANGLE', 'Box', { fills: [{ type: 'SOLID', visible: true, color: { r: 1, g: 0, b: 0 }, opacity: 1 }] })] }), n2('FRAME', 'Welcome')] }, null);
  const fig = { root: { children: [pg] }, loadAllPagesAsync: async () => {}, currentPage: Object.assign(pg, { selection: [pg.children[1]] }), mixed: Symbol('mixed') };
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const whole = await new AF('figma', sessionScript())(fig);
  ok('the session script walks every screen with the real probes and finds the hand-drawn layer', whole.screens === 2 && whole.scope.whole === true && whole.audited.some((a) => a.set === 'Checkout' && a.candidates.some((c) => c.rule === 'screen-raw')), JSON.stringify(whole.scope));
  const sel = await new AF('figma', sessionScript({ selection: true }))(fig);
  ok('with --selection it walks the selected screen alone and names it', sel.screens === 1 && JSON.stringify(sel.scope.screens) === '["Welcome"]');
  const { houseExempt } = await import('../../../tools/shared/screens-session.mjs');
  const settings = JSON.parse(fs.readFileSync(new URL('../../../standards/audit-settings.json', import.meta.url), 'utf8'));
  ok('the session\'s default exempt pages are the house\'s, Cover among them', houseExempt().includes('Cover') && JSON.stringify(houseExempt()) === JSON.stringify(settings['audit-defaults'].pages.exemptPages));
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const cli = (...a) => { const r = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/session.mjs', import.meta.url)), ...a], { encoding: 'utf8' }); return { code: r.status, exempt: (r.stdout.match(/^const exempt = (.*);$/m) || [])[1] }; };
  ok('the CLI reads --exempt=X, --exempt= as none, and --exempt X', cli('--exempt=Old').exempt === '["Old"]' && cli('--exempt=').exempt === '[]' && cli('--exempt', 'A, B').exempt === '["A","B"]' && cli('--exempt=--Old').exempt === '["--Old"]');
  ok('the CLI refuses an unknown argument, a missing value and a second --exempt', cli('--bogus').code === 2 && cli('stray').code === 2 && cli('--exempt', '--selection').code === 2 && cli('--exempt=A', '--exempt', 'B').code === 2);
  const withCover = { root: { children: [link({ type: 'PAGE', name: 'Cover', id: 'C', children: [n2('FRAME', 'Thumbnail')] }, null), pg] }, loadAllPagesAsync: async () => {}, currentPage: pg, mixed: Symbol('mixed') };
  ok('with no --exempt, the house\'s Cover page is left out', (await new AF('figma', sessionScript())(withCover)).screens === 2);
  ok('--exempt reaches the walk', (await new AF('figma', sessionScript({ exempt: ['Flows'] }))(fig)).screens === 0);
  ok('without --go the override check does not run and says so; --go reaches the run', /person's go/.test((await new AF('figma', sessionScript())(fig)).overrides.notRun) && /S\.run\(.*, true, false\);/.test(sessionScript({ go: true })) && /, true, false\);/.test(spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/session.mjs', import.meta.url)), '--go'], { encoding: 'utf8' }).stdout.match(/^const out = .*$/m)[0]));
  // one screen a call (--file): the parts merged equal one call over the file, the missing libraries read once at the end
  const { auditBatches } = await import('../scripts/session.mjs');
  const os = await import('node:os');
  // (each run's state in its own folder, every folder removed when the suite ends: they were left behind, hundreds of them)
  const dirs = [], tmpState = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-audit-')); dirs.push(d); return path.join(d, 'state.json'); };
  process.on('exit', () => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); });
  const state = tmpState();
  const calls = [];
  const exec = async (svc, key, code, ms) => { calls.push(ms); return new AF('figma', code)(fig); };
  const parted = await auditBatches({ svc: null, fileKey: 'F', state, exec, say: () => {} });
  const strip = (r) => JSON.stringify({ audited: r.audited, screens: r.screens, names: r.names, pages: r.pages, failed: r.failed, distinct: r.distinct, libraries: r.libraries });
  ok('--file: one screen a call, then one for the libraries, the parts merged equal to one call over the file', calls.length === 4 && calls.every((ms) => ms <= 100000) && strip(parted) === strip(whole), strip(parted) + ' | ' + strip(whole));
  {
    // (report 26562d0e: a file of screens with one component page came back clean, no screen read and nothing said)
    const mixed = { ...fig, root: { children: [...fig.root.children, link({ type: 'PAGE', name: 'Parts', id: 'PP', children: [n2('COMPONENT', 'Chip')] }, null)] } }, told = [];
    const one = await new AF('figma', sessionScript())(mixed), file = await auditBatches({ svc: null, fileKey: 'F', state: tmpState(), exec: async (svc, key, code) => new AF('figma', code)(mixed), say: keeps(told) });
    ok('a file of screens with a component page says that no screen was read, in one call and by --file; one without says nothing', one.screens === 0 && /page "Parts"/.test(one.notRead) && file.notRead === one.notRead && told.includes(one.notRead) && !('notRead' in whole) && !('notRead' in parted), JSON.stringify([one.notRead, file.notRead, told]));
    // (the page made while the run read: the first screen is in, the rest are named, never "no screen was read")
    let at = 0; const late = await auditBatches({ svc: null, fileKey: 'F', state: tmpState(), exec: async (svc, key, code) => new AF('figma', code)(++at > 2 ? mixed : fig), say: () => {} });
    ok('--file: a component page made mid-run leaves the screens after it named as not read', late.screens === 1 && /^1 of 2 screens were not read \([^)]+\): .*page "Parts"/.test(late.notRead), JSON.stringify([late.screens, late.notRead]));
    // (that page gone again by the last call, or a screen deleted: still named, by the screens read, not by the file's state)
    at = 0; const passing = await auditBatches({ svc: null, fileKey: 'F', state: tmpState(), exec: async (svc, key, code) => new AF('figma', code)(++at === 3 ? mixed : fig), say: () => {} });
    ok('--file: a screen not read is named though no component page is left at the end', passing.screens === 1 && /^1 of 2 screens were not read \([^)]+\): gone from the file/.test(passing.notRead), JSON.stringify([passing.screens, passing.notRead]));
    const asked = await auditBatches({ svc: null, fileKey: 'F', state: tmpState(), screens: ['gone:1'], exec, say: () => {} });
    ok('--file: a screen asked for that the file no longer lists is named', asked.screens === 0 && /^1 of 1 screens were not read \(gone:1\)/.test(asked.notRead), JSON.stringify(asked.notRead));
    // (one call: a component page added once its screens are read says nothing of them)
    // (the page appears at the run's last look at the file, counted on a run without it)
    let looks = 0, from = Infinity; const kids = fig.root.children, grown = { ...fig, root: { get children() { return ++looks >= from ? mixed.root.children : kids; } } };
    await new AF('figma', sessionScript())(grown); from = looks; looks = 0;
    const during = await new AF('figma', sessionScript())(grown);
    ok('one call: screens read before a component page was added are never said to be unread', during.screens === 2 && looks === from && !('notRead' in during), JSON.stringify([during.screens, looks, during.notRead]));
  }
  // (screens.js read once a run: a file edited mid-run never mixes versions across its calls)
  const readFile = fs.readFileSync; let reads = 0;
  fs.readFileSync = function (f, ...a) { if (String(f).endsWith('screens.js')) reads++; return readFile.call(this, f, ...a); };
  const stateR = tmpState();
  try { await auditBatches({ svc: null, fileKey: 'F', state: stateR, exec, say: () => {} }); } finally { fs.readFileSync = readFile; }
  ok('--file reads screens.js once a run, for all its calls', reads === 1, String(reads));
  // (M5: the parts kept until the libraries call is done: a failed last call takes them up again, never judging twice)
  const state2 = tmpState();
  let libCalls = 0, failLib = true;
  const exec2 = async (svc, key, code, ms) => { libCalls++; if (/S\.libraries\(/.test(code) && failLib) { failLib = false; throw new Error('timed out'); } return new AF('figma', code)(fig); };
  let threw = null; try { await auditBatches({ svc: null, fileKey: 'F', state: state2, exec: exec2, say: () => {} }); } catch (e) { threw = e.message; }
  const libBefore = libCalls;
  const again = await auditBatches({ svc: null, fileKey: 'F', state: state2, exec: exec2, say: () => {} });
  ok('M5: a failed libraries call keeps the parts: the run taken up again judges no screen twice', /timed out/.test(threw || '') && libCalls - libBefore === 2 && strip(again) === strip(whole) && !fs.existsSync(state2 + '.parts.json'), JSON.stringify({ threw, calls: libCalls - libBefore }));
  // (and a part whose clone check stops the run stops it there)
  const state3 = tmpState();
  let parts3 = 0;
  const exec3 = async (svc, key, code, ms) => { if (/S\.run\(/.test(code)) { parts3++; if (parts3 === 1) return { audited: [], screens: 0, names: [], pageIds: [], failed: [], distinct: { changes: [], stale: [] }, overrides: { stopped: 'the clone of Checkout lists other overrides' } }; return { audited: [], screens: 1, names: ['Welcome'], pageIds: ['P'], failed: [], distinct: { changes: [], stale: [] }, overrides: { judged: true, swept: 0 } }; } return new AF('figma', code)(fig); };
  const stopped3 = await auditBatches({ svc: null, fileKey: 'F', state: state3, exec: exec3, say: () => {} });
  ok('M5: a part that stops the run stops the batches there: no screen after it judged, no libraries call', /lists other overrides/.test(stopped3.overrides.stopped || '') && stopped3.screens === 0 && parts3 === 1, JSON.stringify({ stopped3, parts3 }));
}

// a service of this checkout for --file: one running is borrowed; else a run's own is started and the file waited for;
// a file that never reaches it is said, naming another checkout's service that holds it, and the started one is stopped
{
  const { serviceForScreens } = await import('../../../tools/shared/screens-session.mjs');
  const said = [], say = (m) => said.push(m);
  const near = { port: 9300, data: '/d' };
  const S = (holding, others = []) => ({ connectedService: async () => holding, letGo: () => {}, running: () => others, statusOf: async (s) => ({ files: (s.files || []) }) });
  const got = await serviceForScreens('F', { services: S(near), say });
  ok('--file borrows a running service of this checkout that holds the file', got.svc === near && said.length === 0);
  let stopped = 0, polls = 0;
  const starter = (connectAfter) => ({ claimedPorts: () => new Set(), startService: async () => ({ port: 9301, data: '/tmp/x', stop: async () => { stopped++; } }) });
  const late = { connectedService: async () => null, letGo: () => {}, running: () => [], statusOf: async (s) => { polls++; return { files: polls >= 2 ? [{ fileKey: 'F' }] : [] }; } };
  const run = await serviceForScreens('F', { services: late, starter: starter(), say, poll: 1, wait: 1000 });
  ok('…else starts a run\'s own and waits for the file to reach it', run.svc.port === 9301 && run.svc.transient && /started on port 9301/.test(said[0]) && stopped === 0, JSON.stringify({ run, said }));
  // (the front door's answers to a restart: 302 to the dashboard's page when done, 409 when it is busy; opened, not posted, only its button)
  {
    const { restartDashboard } = await import('../../../tools/shared/screens-session.mjs');
    const http = await import('node:http');
    for (const [code, want] of [[302, true], [409, false]]) {
      const srv = http.createServer((q, r) => { if (q.method !== 'POST') { r.writeHead(200); return r.end('the button, nothing restarted'); } r.writeHead(code, code === 302 ? { Location: '/' } : {}); r.end(code === 409 ? '{"error":"busy"}' : ''); });
      await new Promise((go) => srv.listen(0, '127.0.0.1', go));
      const got = await restartDashboard('sample', { port: srv.address().port });
      srv.close();
      ok(`a restart answered ${code} is ${want ? 'done' : 'refused'}`, got.ok === want, JSON.stringify(got));
    }
  }
  // (a file held by another dashboard and not found: that dashboard nudged once, then the run's own service found)
  let nudges = [], pollsN = 0;
  const holderSvc = { port: 9232, data: '/projects/sample/figma-design-system/audit', server: '/main/server.mjs', files: [{ fileKey: 'F' }] };
  const afterNudge = { connectedService: async () => null, letGo: () => {}, running: () => [holderSvc], statusOf: async (s) => (s === holderSvc ? { files: holderSvc.files } : { files: nudges.length ? [{ fileKey: 'F' }] : [] }) };
  const nudged = await serviceForScreens('F', { services: afterNudge, starter: starter(), say, poll: 1, wait: 1000, nudgeAfter: 5, labelFor: () => 'sample', nudge: async (label) => { nudges.push(label); return { ok: true }; } });
  ok('…a file another dashboard holds is reached by nudging that dashboard once, never by asking the person', nudged.svc.port === 9301 && nudges.length === 1, JSON.stringify({ nudges, said: said.slice(-1) }));
  const other = { port: 9232, server: '/main/tools/figma-audit/server.mjs', files: [{ fileKey: 'F' }] };
  const never = { connectedService: async () => null, letGo: () => {}, running: () => [other], statusOf: async (s) => ({ files: s === other ? other.files : [] }) };
  let err = null; try { await serviceForScreens('F', { services: never, starter: starter(), say, poll: 1, wait: 20 }); } catch (e) { err = e.message; }
  ok('…and a file that never reaches it is said, naming the other checkout\'s service that holds it, the started one stopped', /did not reach this checkout's service/.test(err || '') && /port 9232, which runs \/main\/tools\/figma-audit\/server\.mjs/.test(err || '') && stopped === 1, err);
}

// the walk reads hidden layers: skipInvisibleInstanceChildren off while it walks, put back after
{
  const fig = { ...fakeFigma([page('Flows', [node('FRAME', 'Home')])]), skipInvisibleInstanceChildren: true }, seen = [];
  const spy = { ...FCA, composedFrame: async (sc, u, o) => { seen.push([fig.skipInvisibleInstanceChildren, o.overrides === OVERRIDES]); return { findings: [], uses: {} }; } };
  await loadWith(spy, fig).run();
  ok('the walk turns skipInvisibleInstanceChildren off and puts it back, and hands the walk the shared test', JSON.stringify(seen) === '[[false,true]]' && fig.skipInvisibleInstanceChildren === true, JSON.stringify({ seen, after: fig.skipInvisibleInstanceChildren }));
}
// the shared test's own edge: what sets nothing anyone sees is no change
ok('notes, export settings, prototype links and layout grids set nothing anyone sees', ['annotations', 'exportSettings', 'reactions', 'gridStyleId', 'pluginData'].every((f) => OVERRIDES.screenSets(f, false, null)));

// Figma's own reset as the judge (the user, 2026-12-13), on a stand-in Figma whose removeOverrides puts each listed
// field back to its main's value: the screen cloned onto a throwaway page, the placed and slot-placed instances reset,
// the props that differ set back, each listed field compared, the clone and the page removed
const FAKE = await import('../../../tools/shared/fake-clone.mjs');
const screenFile = (opts = {}) => {
  const F = FAKE.L, solid = (r) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0, b: 0 } }];
  const comp = (id, name) => ({ type: 'COMPONENT', id, key: 'k' + id, name, remote: true, parent: null, description: '', children: [], findAll: () => [] });
  const card = comp('cm', 'Card'), arrow = comp('ia', 'Arrow'), close = comp('ib', 'Close');
  const placed = F('INSTANCE', 'Card', '60:1', { comp: card, componentProperties: { 'Label#1': { type: 'TEXT', value: 'Go' } }, defaults: { 'Label#1': { type: 'TEXT', value: 'Label' } }, children: [
    F('FRAME', 'Title', 'I60:1;t', { fills: solid(1), base: { fills: solid(0) } }), F('FRAME', 'Panel', 'I60:1;p', { fills: solid(0), base: { fills: solid(0) } }),
    F('INSTANCE', 'Icon', 'I60:1;i', { comp: close, baseComp: arrow, componentProperties: {} }),
    F('SLOT', 'Content', 'I60:1;s', { children: opts.noChip ? [] : [F('INSTANCE', 'Chip', '60:9', { comp: card, componentProperties: {}, fills: solid(0.5), base: { fills: solid(1) }, overrides: [{ id: '60:9', overriddenFields: ['fills'] }] })] })],
    overrides: [{ id: 'I60:1;t', overriddenFields: ['fills'] }, { id: 'I60:1;p', overriddenFields: ['fills'] }], failReset: !!opts.failReset, ...(opts.dropsSlot && { dropsOnReset: ['60:9'] }) });
  const screen = F('FRAME', 'Home', '59:1', { fills: [], strokes: [], children: [placed] });
  const clones = [];
  screen.cloneHook = (c) => { clones.push(c); if (opts.drop) c.children[0].overrides = []; };
  const pages = [F('PAGE', 'Flows', 'P1', { children: [screen] })];
  if (opts.leftover) pages.push(F('PAGE', 'Screens audit (throwaway, removed)', 'P9', { pluginData: opts.unmarked ? {} : { 'screens-throwaway': '1' }, ...(opts.unmarked && { children: [F('FRAME', 'Copy', '90:1')] }) }));
  const fig = FAKE.figmaWith(pages);
  return { fig, screen, placed, clones };
};
{
  const { fig, screen, placed, clones } = screenFile();
  const api = load(fig), { verdicts } = await api.judgeScreen(screen, { check: true }), v = (k) => (verdicts.get(k) || {}).verdict;
  const [clone] = clones, cCard = clone.children[0], cIcon = cCard.children[2], cChip = cCard.children[3].children[0];
  ok('a recolour Figma\'s reset undoes is real, a fill equal to the main\'s stale, a slot item\'s own recolour real, a nested swap by hand real', v('I60:1;t|fills') === 'real' && v('I60:1;p|fills') === 'stale' && v('60:9|fills') === 'real' && v('I60:1;i|mainComponent') === 'real', JSON.stringify([...verdicts]));
  ok('…in the clone the placed and the slot-placed instances are reset, a nested one only through its parent; the prop that differs is set back', JSON.stringify(cCard.resets) === '["k60:1"]' && JSON.stringify(cChip.resets) === '["k60:9"]' && !cIcon.resets && JSON.stringify(cCard.setCalls) === '["Label#1"]', JSON.stringify({ card: cCard.resets, chip: cChip.resets, icon: cIcon.resets, set: cCard.setCalls }));
  ok('…the clone and its page are removed, and the screen itself is untouched', clone.removed === true && fig.root.children.length === 1 && !placed.resets && placed.children[0].fills[0].color.r === 1 && placed.overrides.length === 2, JSON.stringify(fig.root.children.map((p) => p.name)));
}
{
  const { fig, screen } = screenFile({ failReset: true });
  let threw = null; try { await load(fig).judgeScreen(screen, {}); } catch (e) { threw = e.message; }
  ok('a reset that throws still removes the throwaway page', /reset failed/.test(threw || '') && fig.root.children.length === 1, JSON.stringify({ threw, pages: fig.root.children.length }));
}
{
  const { fig, screen } = screenFile({ drop: true });
  let stop = null; try { await load(fig).judgeScreen(screen, { check: true }); } catch (e) { stop = e.stop && e.message; }
  ok('the first screen\'s clone is held to the screen\'s lists: one that lists otherwise stops the run, its page removed', /lists other overrides than the screen/.test(stop || '') && fig.root.children.length === 1, String(stop));
}
{
  const runOf = async (opts, go) => { const f = screenFile(opts); const prev = globalThis.figma; globalThis.figma = f.fig; delete globalThis.__fcaLibraries; try { return { ...f, r: await load(f.fig).run(['Cover'], [], null, go) }; } finally { globalThis.figma = prev; } };
  const off = await runOf({}, false), rule = (r, x) => r.audited.flatMap((s) => s.candidates).find((c) => c.rule === x);
  ok('without the person\'s go the override check does not run, writes nothing and says so', off.fig.made === 0 && /person's go/.test(off.r.overrides.notRun) && !rule(off.r, 'screen-override') && !rule(off.r, 'screen-stale-override'), JSON.stringify(off.r.overrides));
  const on = await runOf({ leftover: true }, true);
  // (with no other placed instance inside, the list is Figma's own, frozen: the swap is added to a copy)
  const lone = await runOf({ noChip: true }, true);
  ok('…the nested swap by hand is told on its screen, never a failure (Figma hands an instance\'s list back frozen)', lone.r.failed.length === 0 && /mainComponent/.test((rule(lone.r, 'screen-override') || {}).text || ''), JSON.stringify({ failed: lone.r.failed, row: (rule(lone.r, 'screen-override') || {}).text }));
  ok('with it: a throwaway page a stopped run left is swept first, and the rows come from Figma\'s reset', on.r.overrides.judged === true && on.r.overrides.swept === 1 && on.fig.root.children.length === 1 && /Title: fills/.test(rule(on.r, 'screen-override').text) && rule(on.r, 'screen-stale-override').nodes[0] === '60:1', JSON.stringify({ o: on.r.overrides, rows: on.r.audited }));
  const older = await runOf({ leftover: true, unmarked: true }, true);
  ok('…one an older version left, with no mark: said, never removed, never read as screens', older.r.olderPages === 1 && older.fig.root.children.length === 2 && !older.r.names.includes('Copy') && !('olderPages' in on.r), JSON.stringify({ n: older.r.names, o: older.r.olderPages }));
  const stopped = await runOf({ drop: true }, true);
  ok('…a first screen whose clone lists otherwise stops the run, said', /lists other overrides/.test(stopped.r.overrides.stopped || '') && stopped.r.screens === 0, JSON.stringify(stopped.r.overrides));
  // (a reset that drops what the screen placed in a slot: a finding on the screen, as the repair leaves it, never a failure)
  const drops = await runOf({ dropsSlot: true }, true), dr = rule(drops.r, 'screen-reset-drops');
  ok('a reset that would drop what the screen put in a slot is a finding on that screen, never a failure; the screen still audited, its other changes judged', dr && /drops Chip/.test(dr.text) && !/its clone/.test(dr.text) && drops.r.failed.length === 0 && drops.r.screens === 1 && /Title: fills/.test((rule(drops.r, 'screen-override') || {}).text || ''), JSON.stringify({ dr, failed: drops.r.failed }));
  ok('…the dropped content\'s own fields are never counted as unread, and the row reads once (L2, L3)', !/other listed change/.test((rule(drops.r, 'screen-override') || {}).text || '') && /^On Home, the reset drops Chip, which the screen placed/.test(dr.text), (rule(drops.r, 'screen-override') || {}).text + ' | ' + dr.text);
  // (over the call's time, the walk stops before another clone and says so)
  globalThis.__toolkitDeadline = Date.now() - 1;
  let late; try { late = await runOf({}, true); } finally { delete globalThis.__toolkitDeadline; }
  ok('M5: over its call\'s time, the walk stops before cloning another screen, said', /over its call's time: the walk stopped before Home/.test(late.r.overrides.stopped || '') && late.fig.made === 0, JSON.stringify(late.r.overrides));
}
// counts: the same change on copied screens is one distinct change (OVERRIDES.distinctCount), keyed by component,
// layer, field and from → to, then its instances and screens; the stale touches the same
{
  const comp = { key: 'kcard', name: 'Card' };
  const on = (sid, ids) => ({ screen: sid, id: sid, result: { findings: ids.flatMap((id) => [
    { kind: 'override', path: sid + ' / Card', layer: 'Title', id: `I${id};t`, fields: ['fills'], values: { fills: ['#000000', '#ff0000'] }, component: comp },
    { kind: 'stale', path: sid + ' / Card', layer: '', id, fields: ['Panel: fills'], component: comp, changes: [{ layer: 'Panel', field: 'fills', value: '#000000' }] }]) } });
  const d = load(undefined).distinctOf([on('s:1', ['71:1', '72:1']), on('s:2', ['73:1'])]);
  ok('the same change on copied screens is one distinct change, with its instance and screen counts; the stale touches the same', d.counts.changes === 1 && d.counts.changeInstances === 3 && d.changes[0].screens === 2 && d.changes[0].component === 'Card' && d.changes[0].layer === 'Title' && d.counts.stale === 1 && d.counts.staleInstances === 3, JSON.stringify(d));
  // (counted one screen a call and merged, --file: equal to one count over both screens)
  const { mergeParts } = await import('../scripts/session.mjs');
  const part = (sid, ids) => ({ screenIds: [sid], distinct: load(undefined).distinctOf([on(sid, ids)]) });
  const m = mergeParts([part('s:1', ['71:1', '72:1']), part('s:2', ['73:1'])]);
  ok('…counted one screen a call and merged, equal to one count over both', JSON.stringify(m.distinct) === JSON.stringify(d), JSON.stringify(m.distinct) + ' | ' + JSON.stringify(d));
  ok('…and every screen read is named by id, one with no finding too', JSON.stringify(m.screenIds) === '["s:1","s:2"]', JSON.stringify(m.screenIds));
}
// missing libraries, as the live file's: a duplicate of the published library, publishing nothing, still lends the
// screens its variable collections and components; a hidden variable a published style carries is not one
{
  const al = (id) => ({ type: 'VARIABLE_ALIAS', id });
  const vars = { 'V:sem': { id: 'V:sem', key: 'k1', name: 'Text/strong', remote: true, variableCollectionId: 'C:dupsem' }, 'V:sem2': { id: 'V:sem2', key: 'k2', name: 'Surface/base', remote: true, variableCollectionId: 'C:dupsem' },
    'V:pub': { id: 'V:pub', key: 'k3', name: 'space/4', remote: true, variableCollectionId: 'C:pubsem' }, 'V:hid': { id: 'V:hid', key: 'k4', name: 'Palette/Grey/Alpha/4', remote: true, variableCollectionId: 'C:hidprim' }, 'V:loc': { id: 'V:loc', key: 'k5', name: 'mine', remote: false, variableCollectionId: 'C:own' } };
  const cols = { 'C:dupsem': { key: 'kcdup', name: 'Semantic' }, 'C:pubsem': { key: 'kcpub', name: 'Semantic' }, 'C:hidprim': { key: 'kchid', name: 'Primitives - Colour' } };
  const fig = (kids) => ({ ...fakeFigma([page('Flows', [node('FRAME', 'Home', { children: kids })])]),
    teamLibrary: { getAvailableLibraryVariableCollectionsAsync: async () => [{ key: 'kcpub', name: 'Semantic', libraryName: 'Library' }] },
    variables: { getVariableByIdAsync: async (id) => vars[id] || null, getVariableCollectionByIdAsync: async (id) => cols[id] || null }, getStyleByIdAsync: async () => null });
  const kids = [node('FRAME', 'Row', { id: 'r1', boundVariables: { itemSpacing: al('V:sem'), fills: [al('V:sem2')] } }), node('FRAME', 'Row 2', { id: 'r2', boundVariables: { fills: [al('V:sem')] } }),
    node('FRAME', 'Gap', { id: 'r3', boundVariables: { itemSpacing: al('V:pub') } }), node('FRAME', 'Own', { id: 'r4', boundVariables: { itemSpacing: al('V:loc') } }), node('FRAME', 'Card', { id: 'r5', effectStyleId: 'S:shadow' })];
  // (components: the walk's own `foreign` findings, one rule)
  const foreign = (name) => ({ kind: 'foreign', what: 'component', name, path: 'Home / ' + name, id: name });
  const walked = [{ screen: 'Home', id: 'h', result: { findings: [foreign('List item - Selection'), foreign('List item - Selection'), foreign('user-round'), { kind: 'foreign', what: 'variable', name: 'x' }] } }];
  const sources = { components: ['kpubset'] };
  const found = (delete globalThis.__fcaLibraries, 0) || await load(fig(kids)).missingLibraries(['Cover'], [], sources, walked);
  ok('a collection the screens still bind from a library not available is missing, counted: Semantic, 2 variables, 3 uses; the published one, a local one and a style-carried hidden one are not',
    found.collections.length === 1 && found.collections[0].collection === 'Semantic' && found.collections[0].variables === 2 && found.collections[0].uses === 3, JSON.stringify(found));
  ok('…components counted from the walk\'s foreign findings, per component, where the source library\'s keys are given', JSON.stringify(found.components) === JSON.stringify([{ name: 'List item - Selection', uses: 2 }, { name: 'user-round', uses: 1 }]), JSON.stringify(found.components));
  const rows = load(fig(kids)).missingRows(found);
  ok('…one row per collection and per component, naming Figma\'s Swap library as the fix', rows.length === 3 && rows.every((r) => r.rule === 'screen-missing-library' && /Swap library/.test(r.advice)) && /Semantic comes from a library not available to this file: 2 variables, bound 3 times/.test(rows[0].text), JSON.stringify(rows));
  const styled = { ...fig([node('FRAME', 'Card', { id: 'c1', effectStyleId: 'S:shadow' })]), getStyleByIdAsync: async () => ({ name: 'Shadow/sm', effects: [{ boundVariables: { color: al('V:hid') } }] }) };
  const none = (delete globalThis.__fcaLibraries, 0) || await load(styled).missingLibraries(['Cover'], [], null, walked);
  ok('…a hidden variable a published style carries gives no row; with no source keys, components are not judged', none.collections.length === 0 && none.components === null, JSON.stringify(none));
  const unread = (delete globalThis.__fcaLibraries, 0) || await load({ ...fig([]), teamLibrary: { getAvailableLibraryVariableCollectionsAsync: async () => { throw new Error('no access'); } } }).missingLibraries(['Cover'], [], sources, walked);
  ok('…where the libraries cannot be read, it says so and judges no variable; components still come from the walk', /could not be read/.test(unread.unread || '') && unread.collections.length === 0 && unread.components.length === 2 && load(undefined).missingRows(unread).length === 2, JSON.stringify(unread));
}
// the review's findings (H1, H2, M1, M4)
{
  const L = (type, name, id, extra = {}) => ({ type, name, id, visible: true, children: [], ...extra });
  const solid = (r) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0, b: 0 } }];
  const comp = (id, name) => ({ type: 'COMPONENT', id, key: 'k' + id, name, remote: true, parent: null, description: '', children: [], findAll: () => [] });
  // H1: a screen placed as the file's own template (hidden from publishing), holding a library Card: the template is
  // never a target; the Card, inside it, is placed itself; the template's own header is the file's
  const tpl = comp('tp', '_Home'), card = comp('cm', 'Card');
  const cardInst = L('INSTANCE', 'Card', 'I70:1;c', { main: card, children: [L('FRAME', 'Title', 'I70:1;c;t', { fills: solid(1) })] });
  const screen = L('INSTANCE', 'Home', '70:1', { main: tpl, children: [L('FRAME', 'Header', 'I70:1;h', { fills: solid(1) }), cardInst],
    overrides: [{ id: 'I70:1;h', overriddenFields: ['fills'] }, { id: 'I70:1;c;t', overriddenFields: ['fills'] }] });
  const verdicts = new Map([['I70:1;h|fills', { verdict: 'real', now: solid(1), truth: solid(0) }], ['I70:1;c;t|fills', { verdict: 'real', now: solid(1), truth: solid(0) }]]);
  const got = (await FCA.composedFindings(screen, async (x) => x.main, undefined, { overrides: OVERRIDES, verdicts })).findings.filter((x) => x.kind === 'override' || x.kind === 'stale');
  ok('H1: a template is never a target: its own header is the file\'s, the library Card inside it is placed itself and owns its title\'s change', got.length === 1 && got[0].layer === 'Card > Title' && got[0].component.name === 'Card', JSON.stringify(got));
  // …and the judge resets the Card in the clone, never the template
  const F = FAKE.L, c2 = comp('cm2', 'Card'), t2 = comp('tp2', '_Home');
  const inner = F('INSTANCE', 'Card', '71:2', { comp: c2, componentProperties: {}, children: [F('FRAME', 'Title', 'I71:2;t', { fills: solid(1), base: { fills: solid(0) } })], overrides: [{ id: 'I71:2;t', overriddenFields: ['fills'] }] });
  const tplInst = F('INSTANCE', 'Home', '71:1', { comp: t2, componentProperties: {}, children: [inner] });
  const scr = F('FRAME', 'Home', '71:0', { fills: [], strokes: [], children: [tplInst] }), clones = [];
  scr.cloneHook = (c) => clones.push(c);
  const fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P7', { children: [scr] })]);
  const { verdicts: v2 } = await load(fig).judgeScreen(scr, {});
  ok('H1: …the judge resets the library instance inside a template, never the template', JSON.stringify(clones[0].children[0].children[0].resets) === '["k71:2"]' && !clones[0].children[0].resets && v2.get('I71:2;t|fills').verdict === 'real', JSON.stringify([...v2]));
}
{
  // H2: the judge loads every font of the clone's texts before setProperties; one that cannot be set back is not
  // judged, with the reason, never swallowed
  const F = FAKE.L, card = { type: 'COMPONENT', id: 'cf', key: 'kcf', name: 'Card', remote: true, parent: null, description: '', children: [], findAll: () => [] };
  const mk = () => F('INSTANCE', 'Card', '72:1', { comp: card, componentProperties: { 'Label#1': { type: 'TEXT', value: 'Go' } }, defaults: { 'Label#1': { type: 'TEXT', value: 'Label' } }, children: [F('TEXT', 'Label', 'I72:1;l', { fontName: { family: 'Inter', style: 'Bold' }, characters: 'Go' })], overrides: [] });
  const scr = F('FRAME', 'Home', '72:0', { fills: [], strokes: [], children: [mk()] });
  const fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P8', { children: [scr] })]);
  await load(fig).judgeScreen(scr, {});
  ok('H2: the judge loads the clone\'s fonts before setProperties', fig.loaded.includes('Inter Bold'), JSON.stringify(fig.loaded));
  const scr2 = F('FRAME', 'Away', '73:0', { fills: [], strokes: [], children: [mk()] });
  const fig2 = FAKE.figmaWith([F('PAGE', 'Flows', 'P9', { children: [scr2] })], { loadFontAsync: async () => { throw new Error('font not available'); } });
  const prev = globalThis.figma; globalThis.figma = fig2; delete globalThis.__fcaLibraries;
  let r; try { r = await load(fig2).run(['Cover'], [], null, true); } finally { globalThis.figma = prev; }
  ok('H2: …a screen whose clone cannot be set back is not judged, with the reason, and its page removed', r.failed.length === 1 && /not judged: its clone could not be set back at Card \(font not available\)/.test(r.failed[0].why) && fig2.root.children.length === 1, JSON.stringify(r.failed));
}
{
  // M1 / M4: one class for the audit's rows and the repair's write (OVERRIDES.classOf): a name or modes inside, a root
  // sizing mode alone are the screen's; a fill style beside a picture is content
  ok('M1: a name and modes inside, and a root sizing mode listed alone, are the screen\'s; a fill inside is judged', OVERRIDES.classOf('name', false, null) === 'own' && OVERRIDES.classOf('explicitVariableModes', false, null) === 'own' && OVERRIDES.classOf('layoutSizingHorizontal', true, null) === 'own' && OVERRIDES.classOf('fills', false, null) === 'judged' && OVERRIDES.classOf('boundVariables.paddingLeft', false, null) === 'judged');
  const L = (type, name, id, extra = {}) => ({ type, name, id, visible: true, children: [], ...extra });
  const card = { type: 'COMPONENT', id: 'cn', key: 'kcn', name: 'Card', remote: true, parent: null, description: '', children: [], findAll: () => [] };
  const pic = [{ type: 'IMAGE', visible: true, imageHash: 'h' }];
  const inst = L('INSTANCE', 'Card', '74:1', { main: card, children: [L('FRAME', 'Photo', 'I74:1;p', { fills: pic, fillStyleId: '' }), L('FRAME', 'Row', 'I74:1;r', { name: 'Mine' })],
    overrides: [{ id: 'I74:1;p', overriddenFields: ['fills', 'fillStyleId'] }, { id: 'I74:1;r', overriddenFields: ['name'] }] });
  const verdicts = new Map([['I74:1;p|fills', { verdict: 'real', now: pic, truth: [] }], ['I74:1;p|fillStyleId', { verdict: 'real', now: '', truth: 'S:x' }], ['I74:1;r|name', { verdict: 'real', now: 'Mine', truth: 'Row' }]]);
  const trace = [];
  const got = (await FCA.composedFindings(L('FRAME', 'S', '74:0', { fills: [], strokes: [], children: [inst] }), async (x) => x.main, undefined, { overrides: OVERRIDES, verdicts, trace })).findings.filter((x) => x.kind === 'override');
  const v = Object.fromEntries(trace.map((t) => [t.id + ' ' + t.field, t.verdict]));
  ok('M4: a fill style beside a picture is content; M1: a name inside is the screen\'s, no row', got.length === 0 && v['I74:1;p fillStyleId'] === 'content' && v['I74:1;r name'] === 'own', JSON.stringify({ got, v }));
}
console.log(`pass — ${n} of ${n} assertions`);
