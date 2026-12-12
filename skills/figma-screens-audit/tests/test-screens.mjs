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
import * as OVERRIDES from '../../../tools/shared/overrides.mjs';
const load = (figma) => new Function('FCA', 'figma', 'OVERRIDES', src)(FCA, figma, OVERRIDES);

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
// …and the walk, over stand-in nodes: a placed Button (a library main) whose label a text prop drives, a badge and a
// dot changed by hand, an icon swapped by hand, a variant switched on a nested chip, a layer a boolean shows, and a
// slot whose content was recoloured; and a template placed as the screen, holding a library chip recoloured
{
  const iconA = { id: 'ia', name: 'Arrow', remote: true, parent: null }, iconB = { id: 'ib', name: 'Close', remote: true, parent: null };
  const chipSet = { type: 'COMPONENT_SET', id: 'cs', name: 'Chip' }, chipV1 = { id: 'v1', name: 'Size=S', remote: true, parent: chipSet }, chipV2 = { id: 'v2', name: 'Size=L', remote: true, parent: chipSet };
  const L = (type, name, id, extra = {}) => ({ type, name, id, visible: true, children: [], ...extra });
  const mainKids = [L('TEXT', 'Label', 'm:2', { componentPropertyReferences: { characters: 'Label#1' } }), L('INSTANCE', 'Icon', 'm:3', { main: iconA }), L('TEXT', 'Badge', 'm:4'),
    L('ELLIPSE', 'Dot', 'm:5'), L('SLOT', 'Content', 'm:6'), L('FRAME', 'Hint', 'm:7', { componentPropertyReferences: { visible: 'Hint#2' } }), L('INSTANCE', 'Chip', 'm:8', { main: chipV1 })];
  const button = { type: 'COMPONENT', id: 'm:1', name: 'Button', remote: true, key: 'kb', parent: null, description: '', findAll: () => mainKids };
  const placed = L('INSTANCE', 'Button', '10:1', { main: button, children: [
    L('TEXT', 'Label', 'I10:1;m:2', { componentPropertyReferences: { characters: 'Label#1' } }), L('INSTANCE', 'Icon', 'I10:1;m:3', { main: iconB }), L('TEXT', 'Badge', 'I10:1;m:4'),
    L('ELLIPSE', 'Dot', 'I10:1;m:5', { visible: false }), L('SLOT', 'Content', 'I10:1;m:6', { children: [L('FRAME', 'Mine', '77:1', { fills: [], strokes: [] })] }),
    L('FRAME', 'Hint', 'I10:1;m:7', { visible: false, componentPropertyReferences: { visible: 'Hint#2' } }), L('INSTANCE', 'Chip', 'I10:1;m:8', { main: chipV2 })],
    overrides: [{ id: '10:1', overriddenFields: ['componentProperties', 'width', 'fills'] }, { id: 'I10:1;m:2', overriddenFields: ['characters'] },
      { id: 'I10:1;m:4', overriddenFields: ['characters', 'fontSize'] }, { id: 'I10:1;m:5', overriddenFields: ['visible'] }, { id: '77:1', overriddenFields: ['fills'] },
      { id: 'I10:1;m:7', overriddenFields: ['visible'] }, { id: 'I10:1;m:3', overriddenFields: ['pluginData'] }] });
  const screen = L('FRAME', 'Home', '9:1', { fills: [], strokes: [], children: [placed] });
  const mainOf = async (x) => x.main;
  const said = (r) => r.findings.filter((x) => x.kind === 'override').map((x) => `${x.path}${x.layer ? ' > ' + x.layer : ''}: ${x.fields.join(', ')}`);
  ok('the walk: a caller that never asks is told no override', said(await FCA.composedFindings(screen, mainOf, undefined, {})).length === 0);
  const got = said(await FCA.composedFindings(screen, mainOf, undefined, { overrides: OVERRIDES }));
  ok('the walk: a fill on the instance, words and a size on a text no prop drives, a dot hidden and an icon swapped by hand are each an override; props, size, a prop\'s words, a boolean\'s layer, a variant switched and the slot\'s content are not',
    JSON.stringify(got) === JSON.stringify(['Home / Button: fills', 'Home / Button > Badge: characters, fontSize', 'Home / Button > Dot: visible', 'Home / Button > Icon: mainComponent']), JSON.stringify(got));
  const chip = { type: 'COMPONENT', id: 'c:1', name: 'Size=S', remote: true, parent: chipSet, description: '', findAll: () => [] };
  const tplKids = [L('FRAME', 'Header', 't:2'), L('INSTANCE', 'Chip', 't:3', { main: chip })];
  const template = { type: 'COMPONENT', id: 't:1', name: '_Home', remote: false, parent: null, description: '', findAll: () => tplKids };
  const asTemplate = L('INSTANCE', 'Home', '20:1', { main: template, children: [L('FRAME', 'Header', 'I20:1;t:2'), L('INSTANCE', 'Chip', 'I20:1;t:3', { main: chip })],
    overrides: [{ id: 'I20:1;t:2', overriddenFields: ['fills'] }, { id: 'I20:1;t:3', overriddenFields: ['fills', 'width'] }] });
  const tpl = said(await FCA.composedFindings(asTemplate, mainOf, undefined, { overrides: OVERRIDES }));
  ok('…a template placed as the screen is the file\'s own, its frame the screen\'s; a library chip in it is held to its own props, as the draw holds it',
    JSON.stringify(tpl) === JSON.stringify(['Home > Chip: fills']), JSON.stringify(tpl));
}
ok('a clean screen has no candidates', candidatesOf({ screen: 'Home', id: '3:1', page: 'Flows', result: { findings: [], uses: {} } }).candidates.length === 0);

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
ok('a library has no screens fact', await load(fakeFigma([cover, lib])).hasScreens() === false);
const api = load(fakeFigma([cover, flows]));
ok('in a product file every page is read but an exempt one, a component made inside a screen notwithstanding', (await api.pages(['Cover'])).map((p) => p.name).join() === 'Flows');
ok('the screens fact: a product page with a screen', await api.hasScreens(['Cover']) === true);
const ran = await api.run(['Cover']);
ok('run: every screen walked, on the pages read', ran.screens === 2 && ran.pages === 1 && ran.failed.length === 0, JSON.stringify(ran));
// the screen is removed mid-walk: after the walk starts, even its name throws
const brokenFCA = Object.assign({}, FCA, { composedFrame: async (s) => { if (s.name === 'Checkout') { Object.defineProperty(s, 'name', { get() { throw new Error('removed'); } }); throw new Error('gone'); } return FCA.composedFrame(s); } });
const partial = await new Function('FCA', 'figma', 'OVERRIDES', src)(brokenFCA, fakeFigma([flows]), OVERRIDES).run();
ok('a screen that cannot be read is named with its node id, and the rest still walked', JSON.stringify(partial.failed) === JSON.stringify([{ screen: 'Checkout', id: 'Checkout' }]) && partial.screens === 1, JSON.stringify(partial));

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
  const { houseExempt } = await import('../scripts/session.mjs');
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
}

// the shared test's own edges: a binding follows the field it binds, and what sets nothing anyone sees is no change
{
  const H = OVERRIDES.handFields;
  ok('a binding alone is not judged; beside a fill it is the fill\'s, beside a size the size\'s', H(['boundVariables'], false, null).length === 0 && JSON.stringify(H(['fills', 'boundVariables'], true, null)) === '["fills"]' && H(['width', 'height', 'boundVariables'], true, null).length === 0 && JSON.stringify(H(['width', 'boundVariables'], false, null)) === '["width"]');
  ok('notes, export settings, prototype links and layout grids set nothing anyone sees', H(['annotations', 'exportSettings', 'reactions', 'gridStyleId', 'pluginData'], false, null).length === 0);
  const L = (type, name, id, extra = {}) => ({ type, name, id, visible: true, children: [], ...extra });
  const set = { type: 'COMPONENT_SET', id: 'bs', name: 'Badge' };
  const v = { type: 'COMPONENT', id: 'bv', name: 'Kind=_Alt', remote: true, parent: set, description: '', findAll: () => [] };
  const placed = L('INSTANCE', 'Badge', '30:1', { main: v, overrides: [{ id: '30:1', overriddenFields: ['fills', 'boundVariables'] }] });
  const got = (await FCA.composedFindings(L('FRAME', 'Home', '29:1', { fills: [], strokes: [], children: [placed] }), async (x) => x.main, undefined, { overrides: OVERRIDES })).findings.filter((x) => x.kind === 'override');
  ok('a variant whose value starts with _ is its set\'s, a library instance: read by the set\'s name', got.length === 1 && got[0].fields.join() === 'fills', JSON.stringify(got));
}
// the walk reads hidden layers: skipInvisibleInstanceChildren off while it walks, put back after
{
  const fig = { ...fakeFigma([page('Flows', [node('FRAME', 'Home')])]), skipInvisibleInstanceChildren: true }, seen = [];
  const spy = { ...FCA, composedFrame: async (sc, u, o) => { seen.push([fig.skipInvisibleInstanceChildren, o.overrides === OVERRIDES]); return { findings: [], uses: {} }; } };
  await new Function('FCA', 'figma', 'OVERRIDES', src)(spy, fig, OVERRIDES).run();
  ok('the walk turns skipInvisibleInstanceChildren off and puts it back, and hands the walk the shared test', JSON.stringify(seen) === '[[false,true]]' && fig.skipInvisibleInstanceChildren === true, JSON.stringify({ seen, after: fig.skipInvisibleInstanceChildren }));
}
console.log(`pass — ${n} of ${n} assertions`);
