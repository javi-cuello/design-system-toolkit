#!/usr/bin/env node
// node tools/component-contract/test-screens.mjs — the screens leg's drawing (to-figma screenContract + pluginCode's
// `screen`, S2c): a stored screen drawn on the stand-in for Figma (offline-figma.mjs) as a frame, from the source library
// by published name, in place by frame id.
import { sourceOf } from './source-of.mjs';
import assert from 'node:assert/strict';
import { screenContract, pluginCode } from './to-figma.mjs';
import { fakeFigma, runOffline } from './offline-figma.mjs';
import { NS } from '../shared/cloud-draw.mjs';
import { gives, keeps } from '../shared/fixtures/answers.mjs';
import { heard } from './fixtures/cases.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name} ${why}`); console.log('ok', name); };
const text = (name, words) => ({ type: 'TEXT', name, text: words, w: 80, h: 20 });
// a screen as the store keeps it: a frame of library instances, one holding a slot whose content is wrapped in a frame
// (an empty side panel one project's readback missed), one an instance of a component the library does not publish
const screen = { id: 'settings--delete', name: 'Settings - Delete', page: 'Screens', figmaId: '1:100', tree: {
  type: 'FRAME', name: 'Settings - Delete', w: 400, h: 300, layout: 'VERTICAL', children: [
    { type: 'INSTANCE', name: 'Dialog', instanceOf: 'Dialog', instanceOfKey: 'old-dialog', props: { Title: 'Delete account' }, w: 300, h: 200, children: [
      { type: 'SLOT', name: 'Content slot', w: 300, h: 100, layout: 'VERTICAL', children: [
        { type: 'FRAME', name: 'List', w: 300, h: 40, layout: 'VERTICAL', children: [text('Line', 'You will leave')] }] }] },
    { type: 'INSTANCE', name: 'Ghost', instanceOf: 'Ghost', instanceOfKey: 'k-ghost', props: {}, w: 40, h: 40, children: [] }] } };
const known = { 'k-dialog': { name: 'Dialog', props: { 'Title#1:0': { type: 'TEXT', defaultValue: 'Title' } }, layers: [{ name: 'Content slot', type: 'SLOT' }] } };
const keys = { variants: { Dialog: { Dialog: 'k-dialog' } } };
const drawn = async (prep = () => {}) => {
  const f = fakeFigma({ known }), asked = [];
  for (const k of ['importComponentByKeyAsync', 'importComponentSetByKeyAsync']) { const was = f.figma[k]; f.figma[k] = async (key) => { asked.push(key); return was(key); }; }
  const into = await prep(f);
  const started = []; globalThis.__drawingStarted = (id) => started.push(id);
  const r = await runOffline(pluginCode(screenContract(screen), keys, { screen: { ...(into && { into }) } }), f);
  delete globalThis.__drawingStarted;
  if (r.error) throw new Error(r.error);
  return { ...r, asked, f, into, started };
};
const at = (r, tail) => Object.entries(r.shape).find(([k]) => k.endsWith(tail));

const r = await drawn();
const root = Object.values(r.shape)[0];
ok('a screen is drawn as a frame, never a component', root && root.type === 'FRAME', JSON.stringify(Object.keys(r.shape).slice(0, 3)));
ok('its instance comes from the library by published name: the snapshot\'s old key is never asked', r.asked.includes('k-dialog') && !r.asked.includes('old-dialog'), JSON.stringify(r.asked));
const list = at(r, '/List'), line = at(r, '/Line');
ok('slot content wrapped in a frame is drawn inside the slot', list && line && /Content slot\/List$/.test(list[0]) && line[1].characters === 'You will leave', JSON.stringify(Object.keys(r.shape)));
ok('a component the library does not publish is never imported, and is said', !r.asked.includes('k-ghost') && r.missing.some((m) => /Ghost/.test(m)), JSON.stringify(r.missing));
// in place: the frame the copy holds keeps its id; what it held is drawn again
const inPlace = await drawn(async (f) => { const fr = f.figma.createFrame(); fr.name = 'Old name'; fr.x = 640; fr.y = 320; fr.strokes = [{ type: 'SOLID', color: { r: 1, g: 0, b: 0 } }]; f.figma.currentPage.appendChild(fr); const old = f.figma.createText(); fr.appendChild(old); old.name = 'Stale'; return fr.id; });
const frame = inPlace.f.byId.get(inPlace.into);
ok('in place: the screen is drawn into the frame of its id, kept', inPlace.set === inPlace.into, `${inPlace.set} vs ${inPlace.into}`);
ok('…what that frame held before is gone, and the screen\'s own is there', !Object.keys(inPlace.shape).some((k) => /Stale$/.test(k)) && Object.keys(inPlace.shape).some((k) => /\/List$/.test(k)), JSON.stringify(Object.keys(inPlace.shape)));
// a swap set through the INSTANCE_SWAP prop of an instance above the icon (its own instance nested deeper, as the snapshot
// records it: the prop on the outer instance, by the icon's component name, never a key)
{
  const sw = { ...screen, tree: { type: 'FRAME', name: 'S', w: 200, h: 60, children: [
    { type: 'INSTANCE', name: 'Toolbar', instanceOf: 'Toolbar', instanceOfKey: 'old-tb', props: { Icon: 'house' }, w: 200, h: 40, children: [
      { type: 'INSTANCE', name: 'Icon button', instanceOf: 'Icon button', instanceOfKey: 'old-ib', props: {}, w: 40, h: 40, children: [
        { type: 'INSTANCE', name: 'house', instanceOf: 'house', instanceOfKey: 'old-house', props: {}, w: 20, h: 20, children: [] }] }] }] } };
  const kn = { 'k-tb': { name: 'Toolbar', props: { 'Icon#2:0': { type: 'INSTANCE_SWAP', defaultValue: 'k-x' } }, layers: [{ name: 'Icon button', type: 'INSTANCE', of: 'k-ib' }] },
    'k-ib': { name: 'Icon button', layers: [{ name: 'x', type: 'INSTANCE', of: 'k-x' }] }, 'k-x': { name: 'x' }, 'k-house': { name: 'house' } };
  const f = fakeFigma({ known: kn }), asked = [];
  for (const k of ['importComponentByKeyAsync', 'importComponentSetByKeyAsync']) { const was = f.figma[k]; f.figma[k] = async (key) => { asked.push(key); return was(key); }; }
  const r = await runOffline(pluginCode(screenContract(sw), { variants: { Toolbar: { Toolbar: 'k-tb' }, 'Icon button': { 'Icon button': 'k-ib' }, house: { house: 'k-house' }, x: { x: 'k-x' } } }, { screen: {} }), f);
  if (r.error) throw new Error(r.error);
  const props = (() => { for (const node of f.byId.values()) if (node.type === 'INSTANCE' && node.name === 'Toolbar') return node.componentProperties; })();
  const icon = props && Object.entries(props).find(([k]) => k.startsWith('Icon#'));
  ok('a swap through the prop of the instance above: the library\'s house is set there, by name, no old key asked', icon && f.byId.get(icon[1].value)?.name === 'house' && !asked.some((k) => k.startsWith('old-')), JSON.stringify({ icon, asked, missing: r.missing }));
}
ok('…it is never recorded as this drawing\'s own, so no failed or later run can sweep it away', !inPlace.started.includes(inPlace.into) && !frame.getSharedPluginData(NS, 'to-figma-made'), JSON.stringify(inPlace.started.slice(0, 5)));
ok('…it keeps its place on the page, takes the screen\'s stored name, and loses a stroke the screen does not state', frame.x === 640 && frame.y === 320 && frame.name === 'Settings - Delete' && frame.strokes.length === 0, JSON.stringify({ x: frame.x, y: frame.y, name: frame.name, strokes: frame.strokes }));
// the frame in place ends as a new drawing would: an auto layout, a padding and a radius it held, which the screen does
// not state, are gone; and a drawing that fails leaves it as it was
{
  const flat = { ...screen, tree: { type: 'FRAME', name: 'Flat', w: 200, h: 100, children: [text('A', 'a')] } };
  const draw = async (prep, contract = screenContract(flat)) => {
    const f = fakeFigma({ known }); const into = await prep(f);
    const r = await runOffline(pluginCode(contract, keys, { screen: { ...(into && { into }) } }), f);
    return { r, f, into };
  };
  const stale = (f) => { const fr = f.figma.createFrame(); f.figma.currentPage.appendChild(fr); fr.layoutMode = 'VERTICAL'; fr.paddingTop = 24; fr.itemSpacing = 12; fr.cornerRadius = 8; fr.opacity = 0.5; const t = f.figma.createText(); fr.appendChild(t); t.name = 'Old'; return fr.id; };
  const fresh = await draw(() => null), again = await draw(stale);
  // (the stand-in's shape lists what was written: the frame in place has every property written, a new one only those
  // the drawing set, so each the new drawing set must agree, and the stale ones be back at a new frame's)
  const top = (r) => Object.values(r.shape)[0];
  const a = top(fresh.r), b = top(again.r);
  const differ = Object.keys(a).filter((k) => !['x', 'y', 'index'].includes(k) && JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const reset = { layoutMode: 'NONE', paddingTop: 0, itemSpacing: 0, cornerRadius: 0, opacity: 1 };
  const left = Object.entries(reset).filter(([k, v]) => !(k in a) && b[k] !== undefined && b[k] !== v);   // (one the drawing states is held by `differ`)
  ok('in place, the frame ends as a new drawing of the screen: what it states agrees, its old layout, padding, radius and opacity gone', !differ.length && !left.length && JSON.stringify(Object.keys(fresh.r.shape).slice(1)) === JSON.stringify(Object.keys(again.r.shape).slice(1)), JSON.stringify({ differ, left }));
  // (Figma refusing a text partway: the drawing stops after its new frame was made)
  const failed = await draw((f) => { const id = stale(f); f.figma.createText = () => { throw new Error('refused'); }; return id; });
  const kept = failed.f.byId.get(failed.into);
  ok('a drawing that fails leaves the frame in place as it was: its children and layout untouched', failed.r.error && kept && kept.children.some((c) => c.name === 'Old') && kept.layoutMode === 'VERTICAL', JSON.stringify({ error: failed.r.error, kids: kept && kept.children.map((c) => c.name) }));
  // a picture is the screen's content (a company's logo): the snapshot keeps only IMAGE:FILL, so the picture comes read
  // over REST from the screens file (rest-walk picturesOf), put by place and name, never from the frame drawn over
  const pic = { ...screen, tree: { type: 'FRAME', name: 'Pic', w: 200, h: 100, children: [{ type: 'RECTANGLE', name: 'Logo', w: 40, h: 40, fills: ['IMAGE:FILL'] }, { type: 'RECTANGLE', name: 'Gone', w: 40, h: 40, fills: ['IMAGE:FILL'] }] } };
  const rest = { name: 'Pic', children: [{ name: 'Hidden', visible: false }, { name: 'Logo', fills: [{ type: 'IMAGE', imageRef: 'h-logo', scaleMode: 'FILL' }] }, { name: 'Renamed', fills: [{ type: 'IMAGE', imageRef: 'h-gone', scaleMode: 'FIT' }] }] };
  const { picturesOf } = await import('./rest-walk.mjs');
  const withPic = await draw(stale, { ...screenContract(pic), pictures: picturesOf(rest) });
  const got = withPic.f.byId.get(withPic.into), shown = got && got.children.find((c) => c.name === 'Logo'), gone = got && got.children.find((c) => c.name === 'Gone');
  ok('a screen\'s picture is put from the screens file\'s, by place and name; one with no such place is said, never guessed', shown && shown.fills.length === 1 && shown.fills[0].imageHash === 'h-logo' && gone && !gone.fills.some((f) => f.type === 'IMAGE') && withPic.r.missing.includes('1 picture(s) with no place in the drawing') && !withPic.r.missing.some((m) => /image fill/.test(m)), JSON.stringify({ fills: shown && shown.fills, missing: withPic.r.missing, error: withPic.r.error }));
}
// a screen built on a template the screens file holds itself (a private main, `_…`): placed from the main its snapshot
// recorded by id, in a copy of that file, never imported, never redrawn
{
  const f = fakeFigma({}), asked = [];
  for (const k of ['importComponentByKeyAsync', 'importComponentSetByKeyAsync']) { const was = f.figma[k]; f.figma[k] = async (key) => { asked.push(key); return was(key); }; }
  const v = f.figma.createComponent(); v.name = 'Device=Desktop'; f.figma.currentPage.appendChild(v);
  const set = f.figma.combineAsVariants([v], f.figma.currentPage); set.name = '_Screen templates/_Home';
  const tpl = { ...screen, tree: { type: 'FRAME', name: 'Home', w: 400, h: 300, children: [
    { type: 'INSTANCE', name: '_Home', instanceOf: '_Screen templates/_Home / Device=Desktop', instanceOfId: v.id, instanceOfKey: 'old-tpl', props: {}, w: 400, h: 300, children: [] }] } };
  const c = screenContract(tpl);
  const r = await runOffline(pluginCode(c, { localMains: c.localMains }, { screen: {} }), f);
  if (r.error) throw new Error(r.error);
  const inst = [...f.byId.values()].find((x) => x.type === 'INSTANCE' && x.name === '_Home');
  ok('a template the screens file holds is placed from the main its snapshot recorded, never imported', inst && inst.mainComponent === v && !asked.length, JSON.stringify({ main: inst && inst.mainComponent && inst.mainComponent.name, asked, missing: r.missing }));
}
// layers named with `#` ("#Item list"), repeated inside an instance: derive numbers them inside the id (row2Layer, no `_2`),
// so each is found by its place among its same-named siblings, never all as the first
{
  const rows = { ...screen, tree: { type: 'FRAME', name: 'S', w: 200, h: 100, children: [{ type: 'INSTANCE', name: 'List', instanceOf: 'List', instanceOfKey: 'old-list', props: {}, w: 200, h: 90, children: ['one', 'two', 'three'].map((w) => text('#Row', w)) }] } };
  // (each row's words a text prop's, as a screen may set them: words no prop drives are not drawn, the user's ruling 2026-12-12)
  const kn = { 'k-list': { name: 'List', props: Object.fromEntries([0, 1, 2].map((i) => [`Row ${i}#1:${i}`, { type: 'TEXT', defaultValue: 'sample' }])), layers: [0, 1, 2].map((i) => ({ name: '#Row', type: 'TEXT', characters: 'sample', componentPropertyReferences: { characters: `Row ${i}#1:${i}` } })) } };
  const f = fakeFigma({ known: kn });
  const r = await runOffline(pluginCode(screenContract(rows), { variants: { List: { List: 'k-list' } } }, { screen: {} }), f);
  const got = Object.entries(r.shape || {}).filter(([k, v]) => /\/List\/#Row/.test(k) && v.type === 'TEXT').map(([, v]) => v.characters);
  ok('repeated layers named with # are each given their own words, not all the first\'s', JSON.stringify(got) === '["one","two","three"]', JSON.stringify({ got, error: r.error, missing: r.missing }));
}
// a library layer hidden by default (a button only a boolean shows) before one of the same name: the snapshot records the
// layers that show alone, so the screen's first is the first that shows, never the hidden one (which, shown, flips its
// boolean on: a top navigation's secondary button, live 2026-12-11)
{
  const tb = { ...screen, tree: { type: 'FRAME', name: 'S', w: 200, h: 100, children: [{ type: 'INSTANCE', name: 'Bar', instanceOf: 'Bar', instanceOfKey: 'old-bar', props: {}, w: 200, h: 40, children: [text('Button', 'Go')] }] } };
  const kn = { 'k-bar': { name: 'Bar', props: { 'Label#1:0': { type: 'TEXT', defaultValue: 'sample' } }, layers: [{ name: 'Button', type: 'TEXT', characters: 'Extra', visible: false }, { name: 'Button', type: 'TEXT', characters: 'sample', componentPropertyReferences: { characters: 'Label#1:0' } }] } };
  const f = fakeFigma({ known: kn });
  const r = await runOffline(pluginCode(screenContract(tb), { variants: { Bar: { Bar: 'k-bar' } } }, { screen: {} }), f);
  const got = Object.entries(r.shape || {}).filter(([k, v]) => /\/Bar\/Button/.test(k) && v.type === 'TEXT').map(([, v]) => [v.characters, v.visible !== false]);
  ok('a screen\'s layer is the first of its name that shows, never a hidden one before it', got.length === 2 && got[0][0] !== 'Go' && got[1][0] === 'Go', JSON.stringify({ got, error: r.error, missing: r.missing }));
}
// a binding Figma refuses on that node (a text's maxWidth, "invalid field for text node"; it takes the number, probed live):
// the variable's value is drawn in its place, so the heading wraps where the design's does, and the lost binding said
{
  const head = { ...screen, tree: { type: 'FRAME', name: 'S', w: 800, h: 200, layout: 'VERTICAL', children: [{ ...text('Heading', 'Land a job in design systems'), bindings: { maxWidth: 'Column/span-6' }, maxWidth: 600 }] } };
  // (the stand-in refuses the binding as Figma does any it will not take: here by the variable's type)
  const f = fakeFigma({ types: { 'k-col': 'BOOLEAN' } });
  const imp = f.figma.variables.importVariableByKeyAsync;
  f.figma.variables.importVariableByKeyAsync = async (key) => ({ ...(await imp(key)), resolveForConsumer: () => ({ value: 600, resolvedType: 'FLOAT' }) });
  const r = await runOffline(pluginCode(screenContract(head), { vars: { 'Column/span-6': 'k-col' } }, { screen: {} }), f);
  if (r.error) throw new Error(r.error);
  const h = at(r, '/Heading');
  ok('a binding Figma refuses on a text draws the variable\'s value there, and says the binding is lost', h && h[1].maxWidth === 600 && r.missing.some((m) => /Column\/span-6 on Heading's maxWidth .*its value 600 drawn unbound/.test(m)), JSON.stringify({ h: h && h[1], missing: r.missing, error: r.error }));
}
// a layer of a library instance the original hid by hand (no property hides it): the drawing shows it, the compare lists
// it apart as the original's custom override, never as the drawing's difference
{
  const { compareScreen } = await import('./eval.mjs');
  const av = (kids) => ({ type: 'FRAME', name: 'S', w: 100, h: 100, children: [{ type: 'INSTANCE', name: 'Avatar', instanceOf: 'Avatar', instanceOfKey: 'k-av', props: {}, w: 48, h: 48, children: kids }] });
  const img = { type: 'RECTANGLE', name: 'Image', w: 48, h: 48 }, icon = { type: 'FRAME', name: 'Icon', w: 16, h: 16, children: [] };
  const c = await compareScreen({ ...screen, tree: av([img]) }, av([icon, img]));
  ok('a library layer hidden by hand in the original is listed as its override, not as a difference', c.overrides.length === 1 && /avatar\/icon$/.test(c.overrides[0].at) && !c.rows.some((x) => /icon/.test(x.at)), JSON.stringify(c));
  const withProp = (show, kids) => ({ type: 'FRAME', name: 'S', w: 100, h: 100, children: [{ type: 'INSTANCE', name: 'Avatar', instanceOf: 'Avatar', instanceOfKey: 'k-av', props: { Badge: show }, w: 48, h: 48, children: kids }] });
  const p = await compareScreen({ ...screen, tree: withProp(false, [img]) }, withProp(true, [icon, img]));
  ok('…but one shown under an instance whose props the drawing set otherwise stays the drawing\'s difference', !p.overrides.length && p.rows.some((x) => /avatar\/icon$/.test(x.at)), JSON.stringify(p));
}
// what the walk that stored a screen never recorded is no difference of its drawing: a literal text's size and face came
// with 0.82.0; the release is the index's, now or at a revision
{
  const fs = (await import('node:fs')).default, os = (await import('node:os')).default, path = (await import('node:path')).default, { execFileSync } = await import('node:child_process');
  const { screensAt, compareScreen } = await import('./eval.mjs');
  const words = (own) => ({ type: 'FRAME', name: 'S', w: 100, h: 100, children: [{ type: 'TEXT', name: 'Label', text: 'Hi', textStyle: 'literal', w: 20, h: 12, ...own }] });
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-walk-')), dir = path.join(repo, 'screens', 'one'), index = path.join(repo, 'index.json');
  const g = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' } });
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify({ name: 'One', page: 'P', id: '1:1', tree: words({}) }));
    const walkedBy = (plugin) => fs.writeFileSync(index, JSON.stringify({ screens: { F: { walks: { one: plugin } } } }));
    walkedBy('0.81.0'); g('init', '-q'); g('add', '-A'); g('commit', '-q', '-m', 'one'); const rev = g('rev-parse', 'HEAD').trim(); walkedBy('0.154.0');
    const where = { repo, paths: { screens: path.join(repo, 'screens'), index } }, drawn = words({ fontSize: 12, fontFamily: 'Inter', fontWeight: 400, fontStyle: 'Regular', lineHeight: 16 });
    const said = async (r) => (await compareScreen(screensAt(where, r)[0], drawn)).rows.filter((x) => /typography$/.test(x.at)).length;
    const got = [await said(rev), await said(null)];
    ok('a face an older walk never recorded is no difference of the drawing, one a newer walk leaves out is', got.join() === '0,1', got.join());
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}
// eval.mjs --screens (drawScreens): a registered file is refused; each stored screen drawn by to-figma --screen, read
// back by id and compared part by part; a reference read at a git revision
{
  const fs = (await import('node:fs')).default, os = (await import('node:os')).default, path = (await import('node:path')).default, { execFileSync } = await import('node:child_process');
  const { drawScreens } = await import('./eval.mjs');
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-leg-'));
  const g = (...a) => execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_AUTHOR_NAME: 'x', GIT_AUTHOR_EMAIL: 'x@x', GIT_COMMITTER_NAME: 'x', GIT_COMMITTER_EMAIL: 'x@x' } });
  try {
    const dir = path.join(repo, 'screens', 'settings--delete');
    fs.mkdirSync(dir, { recursive: true });
    const stored = { name: screen.name, page: screen.page, id: screen.figmaId, devStatus: 'READY_FOR_DEV', tree: screen.tree };
    fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(stored));
    g('init', '-q'); g('add', '-A'); g('commit', '-q', '-m', 'one'); const rev = g('rev-parse', 'HEAD').trim();
    // the screen as committed then; changed in the tree since
    fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify({ ...stored, tree: { ...stored.tree, name: 'Changed since' } }));
    const where = { repo, paths: { screens: path.join(repo, 'screens') }, files: { library: { key: 'LIB' }, screens: { key: 'PROD' } } };
    const ran = [];
    const run = (args) => { ran.push(args); return { ok: true, out: `drawn screen ${args[args.indexOf('--screen') + 1]} in 1.0s\nscreen missing: ["Ghost"]\n` }; };
    // (two screens built on one template, each with a picture of its own at one place in it: the first one's drawn, the other said)
    { const at = path.join(repo, 'two'), told = async (second) => { const lines = []; for (const [id, of] of [['1:1', 'One'], ['1:2', 'Two']]) { fs.mkdirSync(path.join(at, of), { recursive: true }); fs.writeFileSync(path.join(at, of, 'figma.json'), JSON.stringify({ name: of, page: '', id, tree: { type: 'FRAME', name: of, w: 9, h: 9, children: [{ type: 'INSTANCE', name: '_Home', instanceOf: '_Home', instanceOfId: '7:7', props: {}, w: 9, h: 9, children: [] }] } })); }
        await drawScreens({ ...where, paths: { screens: at } }, 'p', 'COPY', { run, log: keeps(lines), readBack: async (ids) => ({ _meta: { scoped: ids, notFound: [] }, screens: [] }), templateProps: gives({}), pictures: async (id) => [{ at: [['_Home', 0, 1], ['Logo', 0, id === '1:1' ? 1 : 2]], fills: [{ type: 'IMAGE', imageHash: id === '1:1' ? 'a' : second }] }] }); // (its siblings of one name counted, which the two differ in: picturesOf)
        return lines.filter((l) => /different pictures/.test(l)); };
      const differ = await told('b'), same = await told('a'); ran.length = 0;
      ok('two screens with different pictures at one place of their template: the one not drawn is said; the same picture is not', differ.length === 1 && /^template _Home: Logo: .*\(Two's is not\)$/.test(differ[0]) && !same.length, JSON.stringify([differ, same])); }
    const refused = await drawScreens(where, 'p', 'PROD', { run, log: () => {} });
    ok('a file the project registers is refused without --in-place, nothing drawn', /registered screens file \(production\)/.test(refused.refused || '') && !ran.length, JSON.stringify(refused));
    const lib = await drawScreens(where, 'p', 'LIB', { run, inPlace: true, log: () => {} });
    ok('a project\'s library is refused even with --in-place, nothing drawn', /library: the screens leg never draws into a library/.test(lib.refused || '') && !ran.length, JSON.stringify(lib));
    // read back: the same tree but one text changed
    const back = JSON.parse(JSON.stringify(screen.tree)); back.children[0].children[0].children[0].children[0].text = 'Other words';
    const r = await drawScreens(where, 'p', 'COPY', { run, reference: rev, log: () => {}, readBack: async (ids) => ({ _meta: { scoped: ids, notFound: [] }, screens: ids.map((id) => ({ id, tree: back })) }) });
    ok('a copy is drawn: each screen by its own frame id, to-figma --screen', r.drawn === 1 && ran.length === 1 && ran[0].includes('--screen') && ran[0][ran[0].indexOf('--screen') + 1] === '1:100', JSON.stringify(ran));
    ok('…read at the reference revision, not the tree changed since', r.results[0] && !r.results[0].rows.some((x) => /Changed since/.test(JSON.stringify(x))), JSON.stringify(r.results[0] && r.results[0].rows.slice(0, 2)));
    ok('…read back and compared by roundTrip: the changed text is a row; what the library lacks is said', r.results[0].rows.length >= 1 && r.results[0].rows.some((x) => /line/i.test(JSON.stringify(x)) && /Other words/.test(JSON.stringify(x))) && r.results[0].missing.includes('Ghost'), JSON.stringify(r.results[0].rows));
    const told = [], ranBefore = ran.length, SAID = 'a version of PROD was saved first: v1. Figma may have put it on its last autosave';
    const inPlace = await drawScreens(where, 'p', 'PROD', { run: (a) => { const r = run(a); return { ...r, out: `${SAID}\n${r.out}` }; }, inPlace: true, log: keeps(told) });
    ok('--in-place (the skill\'s ask) draws into the registered file, each screen asked in place, and the version to-figma says it saved is said once', inPlace.drawn === 1 && ran.slice(ranBefore).every((a) => a.includes('--in-place')) && told.filter((l) => l === SAID).length === 1, JSON.stringify({ inPlace, told }));
    // the version, saved by the run that writes the screen (to-figma.mjs), one for all the screens of a run
    const { runTitle, versionFirst } = await import('../shared/screens-session.mjs'), history = [], sent = [], send = async (code) => { sent.push(code); history.push(/saveVersionHistoryAsync\("(.*?)"\)/.exec(code)[1]); return `v${sent.length}`; }, held = async (t) => history.includes(t);
    const evalAt = (when) => () => `${when} /usr/bin/node /x/eval.mjs --project p --screens`, a = runTitle(evalAt('Fri Dec 25 00:08:01 2026')), later = runTitle(evalAt('Fri Dec 25 09:00:00 2026')), hand = runTitle(() => 'Fri Dec 25 00:08:01 2026 -zsh');
    ok('the screens of one run save one version, found again by its title in the file\'s history; another run\'s, or a screen drawn by hand, saves its own', await versionFirst(send, a, held) === 'v1' && await versionFirst(send, a, held) === true && await versionFirst(send, later, held) === 'v2' && await versionFirst(send, hand, held) === 'v3' && sent.length === 3 && !hand.includes(String(process.ppid) + ','), JSON.stringify({ history }));
    ok('…a history that cannot be read holds none, so one is saved; and where Figma names none, none is known to be saved', await versionFirst(send, a, async () => { throw new Error('429'); }) === 'v4' && await versionFirst(async () => null, 'x', held) === null, JSON.stringify(sent));
    ok('…read off the real process that started this one too', /^Before the screens run \d+, at \d{4}-/.test(runTitle()), runTitle());
    // an empty file (none of the frames there): each screen drawn new, never into an id the file does not hold
    const ranNew = [];
    await drawScreens(where, 'p', 'EMPTY', { run: (a) => { ranNew.push(a); return run(a); }, log: () => {}, exists: async () => [] });
    ok('into a file that holds none of the frames, each screen is drawn as a new frame', ranNew.length === 1 && ranNew[0][ranNew[0].indexOf('--screen') + 1] === 'new', JSON.stringify(ranNew));
    // a binding Figma refuses, its value drawn and said: listed apart, never a difference
    fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify({ ...stored, tree: { type: 'FRAME', name: 'S', w: 800, h: 100, layout: 'VERTICAL', children: [{ ...text('Heading', 'Words'), bindings: { maxWidth: 'Column/span-6' }, maxWidth: 600 }] } }));
    const runRefused = (args) => ({ ok: true, out: `drawn screen ${args[args.indexOf('--screen') + 1]} in 1.0s\nscreen missing: ${JSON.stringify(["Column/span-6 on Heading's maxWidth (in setBoundVariable: invalid field for text node: 'maxWidth'): its value 600 drawn unbound"])}\n` });
    const backRefused = { type: 'FRAME', name: 'S', w: 800, h: 100, layout: 'VERTICAL', children: [{ ...text('Heading', 'Words'), maxWidth: 600 }] };
    const rr = await drawScreens(where, 'p', 'COPY', { run: runRefused, log: () => {}, readBack: async (ids) => ({ _meta: { scoped: ids, notFound: [] }, screens: ids.map((id) => ({ id, tree: backRefused })) }) });
    ok('a binding Figma refuses, its value drawn, is listed apart as Figma\'s, never as a difference', rr.results[0] && !rr.results[0].rows.some((w) => /maxWidth$/.test(w.at)) && (rr.results[0].figmaRefused || []).length === 1, JSON.stringify(rr.results[0] && { rows: rr.results[0].rows, refused: rr.results[0].figmaRefused }));
    // a source library named: every screen and template drawn by to-figma told it
    const ranLib = [];
    await drawScreens(where, 'p', 'COPY', { run: (a) => { ranLib.push(a); return run(a); }, log: () => {}, library: 'SRC' });
    ok('a source library named is handed to every drawing (to-figma --library)', ranLib.length && ranLib.every((a) => a[a.indexOf('--library') + 1] === 'SRC'), JSON.stringify(ranLib));
    // a read back Figma does not answer: those screens said unread with why, the run kept
    const slow = await drawScreens(where, 'p', 'COPY', { run, log: () => {}, readBack: async () => { throw new Error('plugin_timeout: no answer'); } });
    ok('a read back that times out leaves its screens unread with why, never the run lost', slow.results.length === 1 && /plugin_timeout/.test(slow.results[0].unread || ''), JSON.stringify(slow.results));
  } finally { fs.rmSync(repo, { recursive: true, force: true }); }
}
// the one gate, asked by to-figma --screen as by eval --screens: a direct to-figma call cannot draw a production file
{
  const { screenTargetRefusal } = await import('./to-figma.mjs');
  const where = { files: { library: { key: 'LIB' }, screens: [{ key: 'SCR' }], docs: { key: 'DOC' } } };
  const say = (k, o) => screenTargetRefusal(where, 'p', k, o);
  ok('the gate: the library never, the screens file only in place, another registered file never, a copy always', /never draws into a library/.test(say('LIB', { inPlace: true })) && /registered screens file/.test(say('SCR')) && say('SCR', { inPlace: true }) === null && /not its screens file/.test(say('DOC', { inPlace: true })) && say('COPY') === null);
  const src = (await import('node:fs')).default.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8');
  ok('…and to-figma --screen asks it before the drawing starts, a refusal its exit', /if \(screenAt\) \{ const no = screenTargetRefusal\(where, label, into, \{ inPlace: inPlaceAsked \}\); if \(no\) \{ console\.error\(`refused: \$\{no\}`\); process\.exit\(2\);/.test(src) && src.indexOf('screenTargetRefusal(where, label, into') < src.indexOf('await drawRun('));
}
// every live call of the leg refuses a production target before anything is read from or written to it (round-trip's
// review): eval --screens before its probe, its lock and its lookups; to-figma --screen before its first call to Figma; the
// cloud screens snapshot clears what it kept when it ends
{
  const fs = (await import('node:fs')).default;
  const ev = sourceOf('eval.mjs'), block = ev.slice(ev.indexOf('  if (screensAsked) {'));
  const at = (re) => { const m = re.exec(block); return m ? m.index : Infinity; };
  const refuse = at(/screenTargetRefusal\(where, label, into, \{ inPlace \}\)/), sameLib = at(/sourceLibrary === into/);
  ok('eval --screens refuses a production target and a target that is the source library before it probes, locks or looks anything up', refuse < at(/probe\(label, into/) && refuse < at(/L\.hold\(/) && refuse < at(/const named = async/) && refuse < at(/const exists = async/) && sameLib < at(/probe\(label, into/), JSON.stringify({ refuse, sameLib }));
  // (the command itself over a made-up project, any call it would make said and refused)
  { const os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process');
    const R = fs.mkdtempSync(path.join(os.tmpdir(), 'screen-refused-')), home = path.join(R, 'projects', 'good', 'figma-design-system');
    try {
      fs.mkdirSync(path.join(home, 'snapshot'), { recursive: true });
      fs.writeFileSync(path.join(home, 'design-system-context.md'), `# good\n\n\`\`\`json snapshot-routing\n${JSON.stringify({ files: { library: [{ key: 'GOODLIB', roles: ['tokens', 'components'] }], screens: [{ key: 'GOODSCREENS' }] } })}\n\`\`\`\n`);
      const contract = path.join(R, 'screen.json'), stand = path.join(R, 'stand.mjs'); fs.writeFileSync(contract, JSON.stringify({ name: 'Home', props: {} }));
      fs.writeFileSync(stand, "import fs from 'node:fs'; globalThis.fetch = async (u) => { fs.writeSync(1, 'ASKED ' + u + '\\n'); throw new Error('no network here'); };");
      const drawn = (...more) => { const r = spawnSync(process.execPath, ['--import', stand, new URL('./to-figma.mjs', import.meta.url).pathname, contract, '--run', '--project', 'good', '--screen', 'new', ...more], { encoding: 'utf8', timeout: 60000, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: path.join(R, 'projects'), TOOLKIT_ROUND_TRIP_ROOTS: path.join(R, 'none'), TOOLKIT_LOCK_DIR: path.join(R, 'lock'), TOOLKIT_BRIDGE_PORT: '1', FIGMA_TOKEN: 't' } }); return { status: r.status, out: r.stdout + r.stderr }; };
      const source = drawn('--into', 'COPY', '--library', 'COPY'), other = drawn('--into', 'COPY', '--library', 'SOURCE');
      ok('to-figma --screen refuses the source library as a target, ahead of its first call', source.status === 2 && /the source library is never drawn in/.test(source.out) && !/ASKED/.test(source.out), JSON.stringify(source));
      ok('…and a copy with another source library passes it, on to the first call', /ASKED/.test(other.out) && !/never drawn in/.test(other.out), JSON.stringify(other));
    } finally { fs.rmSync(R, { recursive: true, force: true }); } }
  const mcp = fs.readFileSync(new URL('../snapshot/mcp.mjs', import.meta.url), 'utf8');
  const evSrc = sourceOf('eval.mjs'), stop = evSrc.indexOf('      broker.stop();');
  const tfSrc = fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8');
  ok('a to-figma run that would keep parts in a project\'s own file runs only under a caller that clears them (eval, the contract editor)', /if \(into && \(cloud \|\| into !== libKey\) && !keptCleared\(into\)\)/.test(tfSrc) && /process\.env\.TOOLKIT_CLEARS_KEPT = clearsKept\(into, 'eval'\)/.test(evSrc) && /TOOLKIT_CLEARS_KEPT: clearsKept\(libKey, 'contract-editor'\)/.test(fs.readFileSync(new URL('../contract-editor/serve.mjs', import.meta.url), 'utf8')) && evSrc.indexOf("process.env.TOOLKIT_CLEARS_KEPT = clearsKept(into, 'eval');\n    let r;") > 0 && evSrc.indexOf("process.env.TOOLKIT_CLEARS_KEPT = clearsKept(into, 'eval');\n    let r;") < evSrc.indexOf('try { r = await drawScreens('));
  ok('a refused screens route clears what the probe kept (where a component is drawn: test-draw-target.mjs)', /what the probe kept in/.test(evSrc));
  ok('the in-place screens clear is gated on the file, never on the route', /const clearKept = async \(\) => \{ const \{ productionFile \}/.test(evSrc) && !/clearKept = async \(\) => \{ if \(!cloud\)/.test(evSrc));
  ok('a component draw\'s names lookup keeps nothing in the drawn file', /namesOf\(preferredKeys\(c\), \{ at: L\.namesFile\(libKey\), cloud: await cloudFor\(into, \{ keep: false \}\) \}\)/.test(fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8')));
  ok('a component draw through the cloud into a project\'s own file clears what it kept there before its session ends (§D 29)', stop > 0 && evSrc.lastIndexOf('if (cd.productionFile(into))', stop) > evSrc.lastIndexOf('const x = await broker.spent();', stop));
  ok('the cloud screens snapshot clears what it kept in the screens file when it ends, and an in-place cloud draw clears it too', /finally \{ if \(forget\) await exec\(forget, 'clearing what the run kept'\)/.test(mcp) && /finally \{ await clearKept\(\); \}/.test(sourceOf('eval.mjs')));
}
// the component path is as it was (round-trip review 4): a binding refused there is said and no value drawn; a layer of
// one name counted among all, hidden ones too; a `#` name numbered by derive's id
{
  const comp = (tree) => screenContract({ ...screen, tree });
  const head = { type: 'FRAME', name: 'S', w: 800, h: 200, layout: 'VERTICAL', children: [{ ...text('Heading', 'Words'), bindings: { maxWidth: 'Column/span-6' }, maxWidth: 600 }] };
  const f = fakeFigma({ types: { 'k-col': 'BOOLEAN' } });
  const imp = f.figma.variables.importVariableByKeyAsync;
  f.figma.variables.importVariableByKeyAsync = async (key) => ({ ...(await imp(key)), resolveForConsumer: () => ({ value: 600, resolvedType: 'FLOAT' }) });
  // (a walked contract binds by its walk's table, snapshot 0.135.0 on)
  const r = await runOffline(pluginCode({ ...comp(head), screen: undefined }, { vars: { 'Column/span-6': 'k-col' }, idsRecorded: true, varTable: { 'Column/span-6': [{ id: 'V:k-col', key: 'k-col', collectionId: 'C:0', collection: null }] } }, {}), f);
  const h = Object.entries(r.shape || {}).find(([k]) => k.endsWith('/Heading'));
  ok('a component: a refused binding is said, the drawing goes on, and no value is drawn in its place', !r.error && h && h[1].maxWidth === undefined && r.missing.some((m) => /Column\/span-6 on Heading's maxWidth \(in setBoundVariable/.test(m) && !/drawn unbound/.test(m)), JSON.stringify({ h: h && h[1], missing: r.missing, error: r.error }));
  const tb = { type: 'FRAME', name: 'S', w: 200, h: 100, children: [{ type: 'INSTANCE', name: 'Bar', instanceOf: 'Bar', instanceOfKey: 'old-bar', props: {}, w: 200, h: 40, children: [text('Button', 'Go')] }] };
  // (a walked component's layer inside an instance is the one of its recorded id, 2026-12-12, no-guess audit row 60: here
  // the first of its name, hidden in its main, as the walk recorded it; in the library's own file)
  const kn = { 'k-bar': { name: 'Bar', layers: [{ name: 'Button', id: '9:1', type: 'TEXT', characters: 'Extra', visible: false }, { name: 'Button', id: '9:2', type: 'TEXT', characters: 'sample' }] } };
  const g = fakeFigma({ known: kn });
  const cb = { ...comp(tb), screen: undefined }, bk = Object.keys(cb.anatomy).find((k) => cb.anatomy[k].kind === 'instance'), tk = Object.keys(cb.anatomy).find((k) => cb.anatomy[k].kind === 'text' && cb.anatomy[k].parent === bk);
  // (placed by its key, as a component's walk records it: a screen's contract drops its keys)
  cb.anatomy[bk] = { ...cb.anatomy[bk], key: 'k-bar' };
  // (recorded as the second of its name, where the count among all would take the first, hidden: the record decides)
  const r2 = await runOffline(pluginCode(cb, { variants: { Bar: { Bar: 'k-bar' } }, ownFile: true, idsRecorded: true, records: { '': { root: { id: '1:1' }, [bk]: { id: '1:5' }, [tk]: { id: 'I1:5;9:2' } } } }, {}), g);
  const got = Object.entries(r2.shape || {}).filter(([k, v]) => /\/Bar\/Button/.test(k) && v.type === 'TEXT').map(([, v]) => v.characters);
  ok('a component: a layer inside an instance is the one of its recorded id, never the one its name and number give', got[1] === 'Go' && got[0] !== 'Go', JSON.stringify({ got, error: r2.error, bk, tk, missing: r2.missing }));
}
// a slot's samples the design did not put there are taken out at the drawing's end (a clean instance), not left hidden
{
  const kn = { 'k-dialog': { name: 'Dialog', props: {}, layers: [{ name: 'Content slot', type: 'SLOT', layers: [{ name: 'Sample', type: 'TEXT', characters: 'sample' }] }] } };
  const f = fakeFigma({ known: kn });
  const r = await runOffline(pluginCode(screenContract(screen), keys, { screen: {} }), f);
  const left = Object.keys(r.shape || {}).filter((k) => /Content slot\/Sample$/.test(k));
  const kept = Object.keys(r.shape || {}).some((k) => /Content slot\/List$/.test(k));
  ok('a screen\'s slot keeps what the design put there, and its samples are taken out, not hidden', !r.error && kept && !left.length, JSON.stringify({ left, keys: Object.keys(r.shape || {}), error: r.error }));
}
// a slot the screen left empty keeps none of its component's samples
{
  const empty = { ...screen, tree: { type: 'FRAME', name: 'S', w: 400, h: 300, layout: 'VERTICAL', children: [{ type: 'INSTANCE', name: 'Dialog', instanceOf: 'Dialog', instanceOfKey: 'old-dialog', props: {}, w: 300, h: 200, children: [{ type: 'SLOT', name: 'Content slot', w: 300, h: 100, layout: 'VERTICAL', children: [] }] }] } };
  const kn = { 'k-dialog': { name: 'Dialog', props: {}, layers: [{ name: 'Content slot', type: 'SLOT', layers: [{ name: 'Sample', type: 'TEXT', characters: 'sample' }] }] } };
  const f = fakeFigma({ known: kn });
  const r = await runOffline(pluginCode(screenContract(empty), keys, { screen: {} }), f);
  const left = Object.keys(r.shape || {}).filter((k) => /Content slot\/Sample$/.test(k));
  ok('a slot the screen left empty is drawn empty: its samples taken out', !r.error && !left.length && Object.keys(r.shape || {}).some((k) => /Content slot$/.test(k)), JSON.stringify({ keys: Object.keys(r.shape || {}), error: r.error }));
}
// a template drawn from every layer its screens show: two cases side by side, each screen's own kept in place
{
  const { unionTree } = await import('./eval.mjs');
  const t = (kids) => ({ type: 'INSTANCE', name: '_Home', children: [{ type: 'FRAME', name: 'Main', children: kids }] });
  const u = unionTree(t([{ type: 'FRAME', name: 'Header' }, { type: 'FRAME', name: 'Content' }]), t([{ type: 'FRAME', name: 'Header' }, { type: 'FRAME', name: 'Empty state' }, { type: 'FRAME', name: 'Footer' }]));
  ok('a template holds every case its screens show, each before the next layer both hold, else last', JSON.stringify(u.children[0].children.map((c) => c.name)) === '["Header","Content","Empty state","Footer"]', JSON.stringify(u.children[0].children.map((c) => c.name)));
  const twice = unionTree(t([{ type: 'FRAME', name: 'Row' }]), t([{ type: 'FRAME', name: 'Row' }, { type: 'FRAME', name: 'Row' }]));
  ok('…a second layer of one name held as a second, not merged into the first', twice.children[0].children.length === 2);
}
// a screen's template instance is kept whole (a layer it does not list is hidden there), a library instance in it cut
{
  const tpl = { ...screen, tree: { type: 'FRAME', name: 'S', w: 400, h: 300, children: [{ type: 'INSTANCE', name: '_Home', instanceOf: '_Home', instanceOfId: '9:1', props: {}, w: 400, h: 300, children: [{ type: 'FRAME', name: 'Content', w: 10, h: 10 }] }] } };
  const code = pluginCode(screenContract(tpl), {}, { screen: {} });
  ok('a screen keeps its template\'s instance whole', /"whole":\["_home"\]/i.test(code) || /"whole":\["[^"]*home[^"]*"\]/i.test(code), (code.match(/"whole":[^\]]*\]/) || [''])[0]);
}
// a component no other component places is keyed by its own stored spec, the key the library publishes it under
{
  const { variantKeys } = await import('./to-figma.mjs');
  const specs = () => [{ spec: { name: 'Select list', key: 'k-sl', variants: [] } }, { spec: { name: 'Dialog', key: 'k-set', default: { children: [{ type: 'INSTANCE', instanceOf: 'Button / Size=md', instanceOfKey: 'k-btn-md' }] } } }];
  const vk = variantKeys('', ['Select list', 'Button'], [], specs, { own: true });
  ok('…a screen\'s only: a component drawing keeps the keys its library places, its draw unmoved', !variantKeys('', ['Select list'], [], specs)['Select list']);
  ok('a component no other places is keyed by its own spec; one another places keeps the key it is placed by', vk['Select list'] && vk['Select list']['Select list'] === 'k-sl' && vk.Button && vk.Button['Size=md'] === 'k-btn-md' && !vk.Button.Button, JSON.stringify(vk));
}
// a new screen goes on the page the screens file held it on, made where the file has none
{
  const f = fakeFigma({ known });
  const r = await runOffline(pluginCode({ ...screenContract(screen), screenPage: 'Settings screens' }, keys, { screen: {} }), f);
  const fr = f.byId.get(r.set), pg = fr && fr.parent;
  ok('a new screen is drawn on its own page, by name, made where the file has none', !r.error && pg && pg.type === 'PAGE' && pg.name === 'Settings screens', JSON.stringify({ error: r.error, page: pg && [pg.type, pg.name] }));
}
// a template drawn new takes the booleans its screens set, each showing the layer the original bound it to; one whose
// layer is not known is left unbound and said, never bound by its name (a guess)
{
  const tpl = { name: '_Home', page: '', figmaId: '9:1', tree: { type: 'FRAME', name: '_Home', w: 400, h: 300, children: [{ type: 'FRAME', name: 'Main', w: 10, h: 10 }, { type: 'FRAME', name: 'Modal - Filter', w: 10, h: 10 }, { type: 'FRAME', name: 'Banner', w: 10, h: 10 }] } };
  const f = fakeFigma({});
  const r = await runOffline(pluginCode({ ...screenContract(tpl), templateProps: { 'Modal - Filter': { type: 'BOOLEAN', default: false, layers: [[['Modal - Filter', 0]]] }, Banner: { type: 'BOOLEAN', default: true } } }, {}, { screen: { template: true } }), f);
  const main = f.byId.get(r.set), defs = main && main.componentPropertyDefinitions || {}, key = Object.keys(defs).find((k) => k.startsWith('Modal - Filter'));
  const modal = main && main.children.find((c) => c.name === 'Modal - Filter'), banner = main && main.children.find((c) => c.name === 'Banner');
  ok('a template drawn new holds the boolean its screens set, bound to the layer the original bound it to', !r.error && main.type === 'COMPONENT' && key && defs[key].defaultValue === false && modal && modal.componentPropertyReferences && modal.componentPropertyReferences.visible === key, JSON.stringify({ error: r.error, defs }));
  ok('…one whose layer is not known is left unbound and said, never bound by its name', !Object.keys(defs).some((k) => k.startsWith('Banner')) && !(banner && banner.componentPropertyReferences && banner.componentPropertyReferences.visible) && (r.missing || []).some((m) => /^Banner \(a property its screens set: the template's layer it shows is not known, left unbound\)/.test(m)), JSON.stringify(r.missing));
}
// (one of two layers a template's boolean shows is not in the drawing: that one is said, the other bound)
{ const f = fakeFigma({}), tpl = { name: '_Two', page: '', figmaId: '9:2', tree: { type: 'FRAME', name: '_Two', w: 400, h: 300, children: [{ type: 'FRAME', name: 'Main', w: 10, h: 10 }] } };
  const r = await runOffline(pluginCode({ ...screenContract(tpl), templateProps: { On: { type: 'BOOLEAN', default: false, layers: [[['Main', 0]], [['Gone', 0]]] } } }, {}, { screen: { template: true } }), f), main = f.byId.get(r.set).children[0];
  ok('a template\'s boolean of two layers, one not drawn, says the one lost and shows the other', !!(main.componentPropertyReferences || {}).visible && r.missing.some((m) => /1 of the 2 layers it shows is not in the drawing/.test(m)), JSON.stringify(r.missing)); }
// a screen's template instance clears a bound its template took from another screen
{
  const f = fakeFigma({});
  const main = f.figma.createComponent(); main.name = '_Home'; main.layoutMode = 'VERTICAL'; main.maxHeight = 900; f.figma.currentPage.appendChild(main);
  const tpl = { ...screen, tree: { type: 'FRAME', name: 'S', w: 400, h: 300, children: [{ type: 'INSTANCE', name: '_Home', instanceOf: '_Home', instanceOfId: main.id, props: {}, w: 400, h: 300, children: [] }] } };
  const c = screenContract(tpl);
  const r = await runOffline(pluginCode(c, { localMains: c.localMains }, { screen: {} }), f);
  const inst = [...f.byId.values()].find((x) => x.type === 'INSTANCE' && x.name === '_Home');
  ok('a screen\'s template instance clears a maximum its screen does not state', !r.error && inst && inst.maxHeight == null, JSON.stringify({ error: r.error, max: inst && inst.maxHeight }));
}
// the read back goes in batches, never one call for a whole file
{
  const { READ_BATCH } = await import('./eval.mjs');
  const src = sourceOf('eval.mjs');
  ok('screens are read back in batches of a few, never all in one call', READ_BATCH > 0 && READ_BATCH <= 10 && /drawn\.slice\(i, i \+ READ_BATCH\)/.test(src));
}
// a template's boolean bound to the layer the original bound it to, by path, whatever that layer is named
{
  const tpl = { name: '_Home', page: '', figmaId: '9:1', tree: { type: 'FRAME', name: '_Home', w: 400, h: 300, children: [{ type: 'FRAME', name: 'Main', w: 10, h: 10, children: [{ type: 'FRAME', name: 'Overlay', w: 10, h: 10 }] }] } };
  const f = fakeFigma({});
  const r = await runOffline(pluginCode({ ...screenContract(tpl), templateProps: { 'Show filters': { type: 'BOOLEAN', default: false, layers: [[['Main', 0], ['Overlay', 0]]] } } }, {}, { screen: { template: true } }), f);
  const main = f.byId.get(r.set), key = main && Object.keys(main.componentPropertyDefinitions || {}).find((k) => k.startsWith('Show filters'));
  const overlay = main && main.children[0].children.find((c) => c.name === 'Overlay');
  ok('a template\'s boolean binds the layer the original bound, by its path, not by a matching name', !r.error && key && overlay && overlay.componentPropertyReferences && overlay.componentPropertyReferences.visible === key && !r.missing.some((m) => /Show filters/.test(m)), JSON.stringify({ error: r.error, refs: overlay && overlay.componentPropertyReferences, missing: r.missing }));
}
// inside a library instance only what its component lets a screen set is drawn: a fill and a corner radius changed by
// hand on a layer there are never drawn; the comparison lists each as the original's hand override, never a blocking row
// (the user, 2026-12-11); props, words and slot content are drawn
{
  const handmade = { ...screen, tree: { type: 'FRAME', name: 'S', w: 400, h: 300, layout: 'VERTICAL', children: [
    { type: 'INSTANCE', name: 'Dialog', instanceOf: 'Dialog', instanceOfKey: 'old-dialog', props: { Title: 'Delete account' }, w: 300, h: 200, fills: ['#ff0000'], radius: 24, children: [
      { type: 'FRAME', name: 'Header', w: 300, h: 40, fills: ['#00ff00'], children: [text('Heading', 'Delete account')] },
      { type: 'SLOT', name: 'Content slot', w: 300, h: 100, layout: 'VERTICAL', children: [{ type: 'FRAME', name: 'List', w: 300, h: 40, fills: ['#0000ff'], layout: 'VERTICAL', children: [text('Line', 'You will leave')] }] }] }] } };
  const c = screenContract(handmade);
  const dialog = Object.entries(c.anatomy).find(([, e]) => e.component === 'Dialog'), header = Object.entries(c.anatomy).find(([k]) => /header$/.test(k)), list = Object.entries(c.anatomy).find(([k]) => /list$/.test(k));
  ok('inside a library instance the contract keeps only what the component lets a screen set', dialog && !('background' in dialog[1]) && !('radius' in dialog[1]) && dialog[1].with && header && !('background' in header[1]) && (c.handMade[dialog[0]] || []).includes('background') && (c.handMade[header[0]] || []).includes('background'), JSON.stringify({ dialog: dialog && dialog[1], header: header && header[1], handMade: c.handMade }));
  ok('…slot content is the screen\'s own, drawn whole, and words are kept', list && list[1].background === '#0000ff' && Object.values(c.anatomy).some((e) => e.content === 'You will leave'), JSON.stringify(list));
  const f = fakeFigma({ known });
  const r = await runOffline(pluginCode(c, keys, { screen: {} }), f);
  const drawn = Object.entries(r.shape || {}).find(([k]) => /\/Dialog$/.test(k));
  ok('…and the drawing paints none of the hand changes on the instance', !r.error && drawn && !JSON.stringify(drawn[1].fills || '').includes('"r":1,"g":0,"b":0') && drawn[1].cornerRadius !== 24, JSON.stringify({ error: r.error, dialog: drawn && drawn[1] }));
  const { compareScreen } = await import('./eval.mjs');
  const back = JSON.parse(JSON.stringify(handmade.tree)); delete back.children[0].fills; delete back.children[0].radius; delete back.children[0].children[0].fills;
  const cmp = await compareScreen(handmade, back);
  ok('the comparison lists each hand change as the original\'s override, never a row', !cmp.rows.some((x) => /(background|radius)$/.test(x.at) && !/list/.test(x.at)) && cmp.overrides.filter((o) => /visual change by hand/.test(o.override)).length >= 3, JSON.stringify({ rows: cmp.rows.map((x) => x.at), overrides: cmp.overrides.map((o) => o.at) }));
}
// what a screen may set inside a library instance is one table, the screens audit's too (tools/shared/overrides.mjs
// SCREEN_SETS): a field the table gives a screen is drawn, one it does not is listed as the hand change it is
{
  const { SCREEN_SETS } = await import('../shared/overrides.mjs');
  const was = SCREEN_SETS.find((r) => r.contract.includes('opacity'));
  SCREEN_SETS.push({ contract: ['opacity'], figma: ['opacity'], root: 'own', inner: 'hand' });
  const tree = { type: 'FRAME', name: 'S', w: 200, h: 60, children: [{ type: 'INSTANCE', name: 'Chip', instanceOf: 'Chip', instanceOfKey: 'old-chip', props: {}, w: 40, h: 20, opacity: 0.5, children: [] }] };
  const given = screenContract({ ...screen, tree });
  SCREEN_SETS.pop();
  const held = screenContract({ ...screen, tree });
  const chip = (c) => Object.entries(c.anatomy).find(([, e]) => e.component === 'Chip');
  ok('the draw keeps what the audit\'s table lets a screen set, and lists the rest: one table for both', !was && chip(given) && chip(given)[1].opacity === 0.5 && chip(held) && !('opacity' in chip(held)[1]) && (held.handMade[chip(held)[0]] || []).includes('opacity'), JSON.stringify({ given: chip(given), held: chip(held), handMade: held.handMade }));
}
// words set by hand on a text inside a library instance: drawn only where a text prop of its component drives that text
// (the drawn layer's reference, read live, as the screens audit reads the original's); else never drawn, listed as the
// original's hand override (the user's ruling, 2026-12-12)
{
  const cardKnown = { 'k-card': { name: 'Card', props: { 'Title#1:0': { type: 'TEXT', defaultValue: 'Title' } }, layers: [
    { name: 'Title', type: 'TEXT', characters: 'Title', componentPropertyReferences: { characters: 'Title#1:0' } }, { name: 'Note', type: 'TEXT', characters: 'Note' }] } };
  const tree = { type: 'FRAME', name: 'S', w: 300, h: 100, layout: 'VERTICAL', children: [{ type: 'INSTANCE', name: 'Card', instanceOf: 'Card', instanceOfKey: 'old-card', props: { Title: 'Hello' }, w: 200, h: 60, children: [text('Title', 'Hello'), text('Note', 'Mine')] }] };
  const c = screenContract({ ...screen, tree });
  const note = Object.entries(c.anatomy).find(([k]) => /card\/note$/.test(k));
  const f = fakeFigma({ known: cardKnown });
  const r = await runOffline(pluginCode(c, { variants: { Card: { Card: 'k-card' } } }, { screen: {} }), f);
  const drawnNote = Object.entries(r.shape || {}).find(([k]) => /\/Card\/Note$/.test(k)), drawnTitle = Object.entries(r.shape || {}).find(([k]) => /\/Card\/Title$/.test(k));
  ok('words set by hand on a text no text prop drives are not drawn, and named; a prop\'s words are', !r.error && note && note[1].byRef && drawnNote && drawnNote[1].characters !== 'Mine' && drawnTitle && drawnTitle[1].characters === 'Hello' && (r.handWords || []).includes(note[0]) && (r.handWords || []).length === 1, JSON.stringify({ error: r.error, note, handWords: r.handWords, drawnNote: drawnNote && drawnNote[1].characters, keys: Object.keys(r.shape || {}), drawnTitle: drawnTitle && drawnTitle[1].characters }));
  const { compareScreen } = await import('./eval.mjs');
  const back = JSON.parse(JSON.stringify(tree)); back.children[0].children[1].text = 'Note';
  const cmp = await compareScreen({ ...screen, tree }, back, { handWords: r.handWords });
  ok('…and the comparison lists them as the original\'s hand override, never a row', !cmp.rows.some((x) => /note\.content$/.test(x.at)) && cmp.overrides.some((o) => /note\.content$/.test(o.at) && /words set by hand/.test(o.override)), JSON.stringify({ rows: cmp.rows.map((x) => x.at), overrides: cmp.overrides }));
}
// an icon swapped by hand inside a library instance (no prop of its component swaps it) is never drawn, and listed
{
  const btn = (icon) => ({ type: 'FRAME', name: 'S', w: 200, h: 60, children: [{ type: 'INSTANCE', name: 'Compact button', instanceOf: 'Compact button', instanceOfKey: 'old-cb', props: {}, w: 40, h: 40, children: [{ type: 'INSTANCE', name: 'Icon', instanceOf: icon, instanceOfKey: `old-${icon}`, props: {}, w: 20, h: 20, children: [] }] }] });
  const c = screenContract({ ...screen, tree: btn('chevron-up') });
  const inner = Object.entries(c.anatomy).find(([k]) => /compactButton\/icon$/.test(k));
  ok('a nested instance swapped by hand keeps no component in the screen\'s contract', inner && !('component' in inner[1]) && (c.handMade[inner[0]] || []).includes('component'), JSON.stringify({ inner, handMade: c.handMade }));
  const { compareScreen } = await import('./eval.mjs');
  const cmp = await compareScreen({ ...screen, tree: btn('chevron-up') }, btn('chevron-down'));
  ok('…and the comparison lists the swap as the original\'s hand override, never a row', !cmp.rows.some((x) => /icon\.component$/.test(x.at)) && cmp.overrides.some((o) => /icon\.component$/.test(o.at) && /by hand/.test(o.override)), JSON.stringify({ rows: cmp.rows.map((x) => x.at), overrides: cmp.overrides.map((o) => o.at) }));
}
// a layer inside a placed instance taken by less than its own name is said, with the layer asked for and the one taken
// (report a0fc2f41): the instance at its place, and one of several of its name by its number; one its name alone finds is
// not. It is drawn, so it is said in `taken`, never in `missing`, whose readers refuse or count a loss
{
  const { GAP_KINDS, gapList, takenSaid } = await import('./gap-list.mjs');
  const icon = (name, children = []) => ({ type: 'INSTANCE', name, instanceOf: name, instanceOfKey: `old-${name}`, props: {}, w: 20, h: 20, children });
  const I = (name, o = {}) => ({ name, type: 'INSTANCE', of: `k-${name}`, ...o }), T = (name, characters, o = {}) => ({ name, type: 'TEXT', characters, ...o });
  const variants = Object.fromEntries(['Bar', 'x', 'y', 'house', 'Card'].map((k) => [k, { [k]: `k-${k.toLowerCase()}` }]));
  const draw = async (children, layers, card = [], bars = 1) => {
    const f = fakeFigma({ known: { 'k-bar': { name: 'Bar', layers }, 'k-x': { name: 'x' }, 'k-y': { name: 'y' }, 'k-house': { name: 'house' }, 'k-card': { name: 'Card', layers: card } } });
    const tree = { type: 'FRAME', name: 'S', w: 200, h: 60, children: Array.from({ length: bars }, () => ({ type: 'INSTANCE', name: 'Bar', instanceOf: 'Bar', instanceOfKey: 'old-bar', props: {}, w: 200, h: 40, children: structuredClone(children) })) };
    const r = await runOffline(pluginCode(screenContract({ ...screen, tree }), { variants }, { screen: {} }), f);
    if (r.error) throw new Error(r.error);
    return { rows: (r.taken || []).map((t) => t.why), assisted: r.unstated.assisted['by-place'] || 0, missing: r.missing, taken: r.taken };
  };
  const only = (d, ...rows) => JSON.stringify(d.rows) === JSON.stringify(rows) && d.assisted === rows.length && !d.missing.some((m) => / taken/.test(m));
  const check = (name, cond, why) => ok(name, cond, JSON.stringify(why));
  const place = await draw([icon('house')], [I('x')]);
  check('a screen\'s instance found only by its place is said, with the layer asked for and the one taken, and is no loss', only(place, 'house in Bar (no layer there has that name: the instance at its place taken, x)'), place);
  const twins = await draw([text('Row', 'a'), text('Row', 'b')], [T('Row', 'a'), T('Row', 'b')]);
  check('a screen\'s layers of one name, told apart by their number alone, are each said, and are no loss', only(twins, ...[1, 2].map((i) => `Row in Bar (several layers there have that name: number ${i} of them taken)`)), twins);
  const pair = await draw([text('Row', 'a'), text('Row', 'b')], [T('Row', 'a'), T('Row', 'b')], [], 2);
  check('…and the same two in a second instance of it are said at their own places and counted', pair.rows.length === 2 && pair.assisted === 4 && pair.taken.every((t) => t.count === 2 && new Set(t.paths).size === 2) && takenSaid(pair.taken).split('(at 2 places)').length === 3, pair);
  const second = await draw([icon('x'), icon('x')], [I('x'), I('y')]);
  const oneOfTwo = 'x in Bar (2 of that name asked for, and 1 there: taken for number 1)';
  check('a second of a name the instance holds once is said as its number absent, never as no layer of that name, and the first is said too', only(second, oneOfTwo, 'x in Bar (number 2 of that name asked for, and 1 there: the instance at its place taken, y)'), second);
  // (which of the two asked for that one is, nothing states: a swap renames the layer it is set on, so the first may be another)
  const elsewhere = await draw([{ ...icon('x'), instanceOf: 'house' }, { ...icon('x'), instanceOf: 'y' }], [I('Glyph', { of: 'k-y' }), I('x')]);
  check('two swaps asked of one name the instance holds once: the one given to it is said', only(elsewhere, oneOfTwo), elsewhere);
  const words = await draw([text('Row', 'a'), text('Row', 'b')], [T('Row', 'a')]);
  check('…and two texts, the second not drawn', only(words, 'Row in Bar (2 of that name asked for, and 1 there: taken for number 1)') && words.missing.some((m) => /^Row inside Bar/.test(m)), words);
  const third = await draw([icon('x'), icon('x'), icon('x')], [I('x'), I('x'), I('y')]);
  check('…and a third where it holds two', third.rows.includes('x in Bar (number 3 of that name asked for, and 2 there: the instance at its place taken, y)'), third);
  const swapped = await draw([icon('house'), icon('house')], [I('x'), I('y')]);
  check('…a name the drawing itself gave the first is not counted as the library\'s', only(swapped, ...['x', 'y'].map((k) => `house in Bar (no layer there has that name: the instance at its place taken, ${k})`)), swapped);
  const hid = await draw([text('Row', 'q')], [T('Row', 'a', { visible: false }), T('Row', 'b')]);
  check('a shown layer taken over a hidden one of its name is said', only(hid, 'Row in Bar (several layers there have that name, 1 of them hidden: number 1 of those that show taken)'), hid);
  const hidDeep = await draw([icon('Card', [text('Row', 'q')])], [{ ...I('Card'), of: 'k-card' }], [T('Row', 'a', { visible: false }), T('Row', 'b', { visible: false }), T('Row', 'c')]);
  check('…and one a level down, over two hidden', only(hidDeep, 'Row in Card (several layers there have that name, 2 of them hidden: number 1 of those that show taken)'), hidDeep);
  const named = await draw([icon('x'), text('Row', 'a')], [I('x'), T('Row', 'a')]);
  check('a screen\'s layer found by its own name alone is not said as taken by its place', only(named) && !named.missing.some((m) => /(in|inside) Bar/.test(m)), named);

  // (a text and an instance of one name are two layers: each found by its kind, in either order, nothing said)
  const mixed = [text('Row', 'a'), icon('Row')], drawnMixed = await draw(mixed, [T('Row', 'a'), I('Row', { of: 'k-x' })]), turned = await draw(mixed, [I('Row', { of: 'k-x' }), T('Row', 'a')]);
  const rowsLost = (d) => d.missing.filter((m) => /Row (in|inside) Bar/.test(m));
  check('a text and an instance of one name are not said as two of that name', only(drawnMixed) && !rowsLost(drawnMixed).length, drawnMixed);
  check('…nor where the library lists them the other way round, each the one of its kind', only(turned) && !rowsLost(turned).length, turned);
  // (a name finds a layer of its own kind alone: another kind of that name is not it, and what is not drawn is said)
  const wrong = await draw([text('Row', 'a')], [I('Row', { of: 'k-x' })]), wrongIcon = await draw([icon('Row')], [T('Row', 'a')]);
  check('a text asked for where only an instance has its name is said as not there, never the instance taken for it', only(wrong) && rowsLost(wrong).length > 0, wrong);
  check('…nor a text taken for an instance asked for', only(wrongIcon) && rowsLost(wrongIcon).length > 0, wrongIcon);
  // (any other pair can be one layer, as layers.mjs canBe says: a box asked for where the library has a text or an instance of
  // that name, an instance or a text asked for where it has a frame)
  const F = (name, o = {}) => ({ name, type: 'FRAME', ...o }), boxOf = (name) => ({ type: 'FRAME', name, w: 10, h: 10, children: [] });
  for (const [what, asked, has] of [['a box, a text there', boxOf('Row'), T('Row', 'a')], ['a box, an instance there', boxOf('Row'), I('Row', { of: 'k-x' })], ['an instance, a frame there', icon('Row'), F('Row')], ['a text, a frame there', text('Row', 'a'), F('Row')]]) {
    const d = await draw([asked], [has]); check(`${what}: found by its name, nothing said`, only(d) && !rowsLost(d).length, d); }
  const beside = await draw([boxOf('Row'), text('Row', 'a')], [T('Row', 'a'), I('Row', { of: 'k-x' })]);
  check('…and beside a text that takes the text there, the box is the instance', only(beside) && !rowsLost(beside).length, beside);
  const either = await draw([boxOf('Row')], [T('Row', 'a'), I('Row', { of: 'k-x' })]);
  check('…of two it could be, the first is taken and said', only(either, 'Row in Bar (several layers there have that name: number 1 of them taken)') && !rowsLost(either).length, either);
  const inOrder = await draw([icon('Row'), text('Row', 'b')], [F('Row'), T('Row', 'b')]);
  check('…a layer of its own kind before one it could be', only(inOrder) && !rowsLost(inOrder).length, inOrder);
  { const { namedAmong, placedMatch } = await import('./layers.mjs'), kinds = ['text', 'instance', 'container'], node = (kind) => ({ kind, parent: 'root', order: 0 });
    const off = kinds.flatMap((a) => kinds.filter((b) => (namedAmong([{ kind: a, nth: 0 }], [{ kind: b }])[0].at === 0) !== !!placedMatch({ row: node(b) }, { row: { ...node(a), order: 1 } }).match.row).map((b) => `${a}/${b}`));
    check('the drawing takes a name for a layer of exactly the kinds derive does', !off.length, off);
    // (2026-12-25: two icons over a frame and an icon were swapped, the first given the second's)
    const two = [{ kind: 'instance', nth: 0 }, { kind: 'instance', nth: 1 }], at = (asked, there) => namedAmong(asked, there.map((kind) => ({ kind }))).map((x) => x.at), m = placedMatch({ row: node('container'), row_2: { ...node('instance'), order: 1 } }, { row: node('instance'), row_2: { ...node('instance'), order: 1 } }).match;
    check('as many layers of a name as are asked for, one of another kind it could be: each keeps its own number', String(at(two, ['container', 'instance'])) === '0,1' && String(at(two, ['instance', 'container'])) === '0,1' && m.row === 'row' && m.row_2 === 'row_2', [at(two, ['container', 'instance']), m]);
    check('…and where each has one of its own kind, or one could not be the layer at its number, by kind', String(at([{ kind: 'container', nth: 0 }, { kind: 'instance', nth: 1 }], ['instance', 'container'])) === '1,0' && String(at([{ kind: 'container', nth: 0 }, { kind: 'text', nth: 1 }], ['text', 'instance'])) === '1,0'); }
  const three = await draw([text('Row', 'a'), text('Row', 'b')], [I('Row', { of: 'k-x' }), T('Row', 'a'), T('Row', 'b')]);
  check('…and two texts beside an instance of their name are numbered among the texts', only(three, ...[1, 2].map((i) => `Row in Bar (several layers there have that name: number ${i} of them taken)`)) && !rowsLost(three).length, three);
  check('a part drawn is said with no empty variant name', !twins.taken.some((t) => /\(\)/.test(t.at)) && !place.taken.some((t) => /\(\)/.test(t.at)), [twins.taken, place.taken]);

  // eval --screens, over what to-figma prints of a real drawing: a layer drawn is never counted as not drawn
  {
    const fs = (await import('node:fs')).default, os = (await import('node:os')).default, path = (await import('node:path')).default, { drawScreens } = await import('./eval.mjs');
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-taken-')), dir = path.join(repo, 'screens', 's');
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify({ name: 'S', page: 'P', id: '1:100', tree: { type: 'FRAME', name: 'S', w: 200, h: 60, layout: 'VERTICAL', children: [] } }));
      const where = { repo, paths: { screens: path.join(repo, 'screens') }, files: { library: { key: 'LIB' }, screens: { key: 'PROD' } } };
      for (const [what, d] of [['twins', twins], ['an instance at its place', place], ['twins in two placed instances', pair]]) {
        const { said, say } = heard(), lost = d.missing.filter((m) => !/^Root's/.test(m));
        const run = () => ({ ok: true, out: `drawn screen 1:100 in 1.0s\nscreen missing: ${JSON.stringify(lost)}\n${d.taken ? `screen taken: ${JSON.stringify(d.taken)}\n` : ''}` });
        const r = await drawScreens(where, 'p', 'COPY', { run, log: say, readBack: async (ids) => ({ _meta: { notFound: [] }, screens: ids.map((id) => ({ id, tree: { type: 'FRAME', name: 'S', w: 200, h: 60, layout: 'VERTICAL', children: [] } })) }) });
        check(`eval --screens: ${what} drawn by less than the name are not counted as not drawn, and are said`, !said.some((l) => /not drawn/.test(l)) && said.some((l) => l.includes(`, ${d.assisted} taken by less than its own name`)) && !r.results[0].missing.length && r.results[0].taken.length === d.rows.length, { said, r: r.results });
      }
    } finally { fs.rmSync(repo, { recursive: true, force: true }); }
  }

  { const { printedIn } = await import('./eval-draw.mjs'), said = [], at = (out) => JSON.stringify(printedIn(out, 'taken', (l) => said.push(l)));
    check('eval --screens: a printed list that does not read is said, never taken for none; no such line is none', at('drawn screen 1:1') === '[]' && at('screen taken: ["a"]\nmore') === '["a"]' && !said.length && at('screen taken: ["a') === '[]' && said.length === 1 && /"screen taken:" line does not read/.test(said[0]), said); }

  // an update in place of a component holding such a layer: applied, as it was before the notice, and the notice said
  {
    const { PATCH_BEFORE, PATCH_AFTER, PATCH_FAILED } = await import('./to-figma.mjs');
    const update = async (parts, layers, card = []) => {
      const c = (width) => ({ contract: 1, component: 'Comp', code: { from: 'code' }, props: {}, variants: [], anatomy: { root: { kind: 'container', width, height: 40, layout: { direction: 'row', align: 'start', crossAlign: 'start' } }, bar: { kind: 'instance', parent: 'root', name: 'Bar', component: 'Bar' }, ...parts } });
      const f = fakeFigma({ known: { 'k-bar': { name: 'Bar', layers }, 'k-card': { name: 'Card', layers: card } } });
      f.figma.saveVersionHistoryAsync ??= gives({ id: 'v' }); f.figma.setCurrentPageAsync ??= async () => {};
      const first = await runOffline(pluginCode(c(100), { variants }), f);
      if (first.error) throw new Error(first.error);
      f.figma.root.setSharedPluginData(NS, 'to-figma-running', '');
      const was = globalThis.figma; globalThis.figma = f.figma;
      try { const r = await new (async () => {}).constructor(pluginCode(c(120), { variants }, { before: PATCH_BEFORE(first.set), after: PATCH_AFTER, failed: PATCH_FAILED }))(); return { refused: r.refused, missing: r.missing, rows: (r.taken || []).map((t) => t.why), assisted: r.unstated && r.unstated.assisted, width: f.byId.get(first.set).width }; }
      finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; }
    };
    const applied = (u, rows) => !u.refused && u.width === 120 && u.rows.length === rows && u.assisted['by-place'] === rows && !u.missing.some((m) => / taken/.test(m));
    const flat = await update({ 'bar/row': { kind: 'text', parent: 'bar', name: 'Row', text: 'q' }, 'bar/row_2': { kind: 'text', parent: 'bar', name: 'Row', text: 'z', order: 1 } }, [T('Row', 'a'), T('Row', 'b')]);
    check('an update in place whose placed instance holds two layers of one name is applied, and both are said', applied(flat, 2), flat);
    const deep = await update({ 'bar/card': { kind: 'instance', parent: 'bar', name: 'Card' }, 'bar/card/row': { kind: 'text', parent: 'bar/card', name: 'Row', text: 'q' } }, [{ ...I('Card'), of: 'k-card' }], [T('Row', 'a'), T('Row', 'b'), T('Row', 'c')]);
    check('…and one a level down, one of three asked for', applied(deep, 1), deep);
  }

  // the land's gate on what a drawing changed (shapeDiff): the notice alone moves no component's shape
  {
    const { shapeDiff } = await import('./offline-figma.mjs');
    for (const [what, d] of [['twins', twins], ['an instance at its place', place]]) {
      const before = { shape: {}, missing: d.missing.filter((m) => !/ taken/.test(m)) }, now = { shape: {}, missing: d.missing, ...(d.taken && { taken: d.taken }) };
      check(`shapeDiff: ${what} said as taken is no move of the drawing`, d.assisted > 0 && !shapeDiff(before, now).length, shapeDiff(before, now));
    }
  }

  // what a screen puts on a layer by the place REST gives it, its pictures and a template's booleans: the same rule
  {
    const box = (name, children = []) => ({ type: 'FRAME', name, w: 40, h: 40, children });
    const at = async (children, extra, opts = {}, known = {}, tweak = () => {}) => {
      const f = fakeFigma({ known }); tweak(f);
      const r = await runOffline(pluginCode({ ...screenContract({ ...screen, tree: { type: 'FRAME', name: 'S', w: 200, h: 60, children } }), ...extra }, { variants }, { screen: opts }), f);
      if (r.error) throw new Error(r.error);
      return { rows: (r.taken || []).map((t) => t.why), count: (r.taken || []).reduce((n, t) => n + (t.count || 1), 0), assisted: r.unstated.assisted['by-place'] || 0, missing: r.missing, taken: r.taken };
    };
    const image = (...path) => ({ at: path, fills: [{ type: 'IMAGE', imageHash: 'h', scaleMode: 'FILL' }] }), bool = (...layers) => ({ templateProps: { On: { type: 'BOOLEAN', default: false, layers } } });
    const why = (name, what) => `${name} (${what}: it or a layer above it is one of several of its name, taken by its number)`;
    const holds = (d, n, ...rows) => JSON.stringify(d.rows) === JSON.stringify(rows) && d.count === n && d.assisted === n;
    const rows = () => [box('Row', [box('Logo')]), box('Row', [box('Logo')])];
    const pics = await at(rows(), { pictures: [image(['Row', 0], ['Logo', 0]), image(['Row', 1], ['Logo', 0])] });
    check('a screen\'s pictures put on layers only a number tells apart are said, each counted', holds(pics, 2, why('Logo', 'its picture')), pics);
    const one = await at([box('Row', [box('Logo')])], { pictures: [image(['Row', 0], ['Logo', 0])] });
    check('…and one its names alone find is not', holds(one, 0), one);
    const { picturesOf } = await import('./rest-walk.mjs');
    const rest = (...names) => ({ children: names.map((name) => ({ name, children: [{ name: 'Logo', fills: [{ type: 'IMAGE', imageRef: 'h' }] }] })) });
    const fewer = await at([box('Row', [box('Logo')])], { pictures: picturesOf(rest('Row', 'Row')).slice(0, 1) }), same = await at([box('Row', [box('Logo')])], { pictures: picturesOf(rest('Row')) });
    check('…nor silent where the screens file holds more of that name than the drawing', holds(fewer, 1, why('Logo', 'its picture')) && holds(same, 0), [fewer, same]);
    // (a picture under a gradient is put whole, its transform made from REST's handles; under a paint not read here, said)
    const under = (p) => picturesOf({ children: [{ name: 'Row', children: [{ name: 'Logo', fills: [{ type: 'IMAGE', imageRef: 'h' }, p] }] }] });
    const veil = under({ type: 'GRADIENT_LINEAR', opacity: 0.5, gradientHandlePositions: [{ x: 0, y: 0.5 }, { x: 1, y: 0.5 }, { x: 0, y: 1 }], gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0, a: 1 } }] }), odd = await at([box('Row', [box('Logo')])], { pictures: under({ type: 'PATTERN' }) });
    check('a picture under a gradient keeps both, the gradient\'s transform made from its handles', JSON.stringify(veil[0].fills[1]) === '{"type":"GRADIENT_LINEAR","gradientTransform":[[1,0,0],[0,1,0]],"gradientStops":[{"position":0,"color":{"r":0,"g":0,"b":0,"a":1}}],"opacity":0.5}', veil);
    check('…and one beside a paint not read is said by its layer, never dropped', odd.missing.some((m) => /^Row › Logo \(its picture: beside PATTERN, a paint not read from the screens file\)/.test(m)) && !odd.missing.some((m) => /no place in the drawing/.test(m)), odd.missing);
    const locked = { ...image(['Row', 0], ['Logo', 0]) }; Object.defineProperty(locked, 'fills', { value: 'refused', enumerable: true });
    const refusedPic = await at(rows(), { pictures: [locked] }, {}, {}, (f) => { const make = f.figma.createFrame; f.figma.createFrame = (...a) => { const n = make(...a); const put = { fills: n.fills }; Object.defineProperty(n, 'fills', { configurable: true, enumerable: true, get: () => put.fills, set: (x) => { if (x === 'refused') throw new Error('refused'); put.fills = x; } }); return n; }; });
    check('…and one Figma refuses is not said as put there', holds(refusedPic, 0) && refusedPic.missing.some((m) => /1 picture\(s\) with no place/.test(m)), refusedPic);
    const showsFewer = await at([box('Row')], bool([['Row', 0, 2]]), { template: true });
    check('…a template\'s boolean the same', holds(showsFewer, 1, why('Row', 'shown by On')), showsFewer);
    const shows = await at(rows(), bool([['Row', 1]]), { template: true });
    check('a template\'s boolean put on one of two layers of a name is said', holds(shows, 1, why('Row', 'shown by On')), shows);
    const showsOne = await at([box('Row')], bool([['Row', 0]]), { template: true });
    check('…and one its name alone finds is not', holds(showsOne, 0), showsOne);
    const inBar = await at([{ type: 'INSTANCE', name: 'Bar', instanceOf: 'Bar', instanceOfKey: 'old-bar', props: {}, w: 200, h: 40, children: [text('Row', 'a'), text('Row', 'b')] }], { pictures: [image(['Bar', 0], ['Row', 1])] }, {}, { 'k-bar': { name: 'Bar', layers: [T('Row', 'a'), T('Row', 'b')] } });
    check('…a picture on a layer already said as taken by its number is that one layer still', inBar.count === 2 && inBar.assisted === 2 && !inBar.missing.some((m) => /picture/.test(m)), inBar);
  }

  // the kinds themselves: one that lost nothing never reaches `missing`, is counted by its rule, and the closing line ends with it
  const drawnKinds = Object.keys(GAP_KINDS).filter((k) => GAP_KINDS[k].drawn);
  const lists = drawnKinds.map((k) => { const l = gapList(() => 'here'); l.say(k, 'w'); return { k, missing: [...l], taken: l.taken(), unstated: l.unstated() }; });
  const again = drawnKinds.map((k) => { const l = gapList(); l.say(k, 'one of 2', 'a').say(k, 'one of 3', 'a').say(k, 'one of 2', 'b'); return l.taken(); });
  const undone = drawnKinds.map((k) => { const l = gapList(); l.say(k, 'w', 'a').say(k, 'w', 'b').say(k, 'v', 'c'); l.untake('a'); l.untake('c'); const left = l.taken(); l.say(k, 'w', 'a'); return [left, l.unstated().assisted[k]]; });
  check('a layer taken and then lost is taken back, its place alone, and can be said again', undone.every(([left, now]) => left.length === 1 && left[0].at === 'b' && !left[0].count && now === 2), undone);
  const many = gapList(); for (let i = 1; i <= 8; i++) many.say(drawnKinds[0], `row ${i}`, `at ${i}`);
  check('the closing line names six and how many more, the result every one', /row 6 \(and 2 more\)$/.test(takenSaid(many.taken())) && many.taken().length === 8, takenSaid(many.taken()));
  check('a layer found again under other words is one row still, and another place of the same words is counted', again.every((t) => t.length === 1 && t[0].count === 2 && t[0].paths.join() === 'a,b'), again);
  check('every kind marked drawn is said apart from what is missing, counted as assisted, and said on the closing line', drawnKinds.length > 0 && lists.every((l) => !l.missing.length && l.taken.length === 1 && !l.unstated.gaps.length && l.unstated.assisted[l.k] === 1 && takenSaid(l.taken).includes('w')) && takenSaid([]) === '', lists);
}
console.log(`${n}/${n} passed`);
