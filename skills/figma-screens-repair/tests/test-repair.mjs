// The repair, on a stand-in Figma whose clone and reset behave as Figma's (tools/shared/fake-clone.mjs): the judge's
// reset made on the screen itself, the dry run and the write from the same plan, the snapshot kept in the screen's
// plugin data and restored on resume, a template's listing kept, a restore that stops the run, and the session's script.
//   node skills/figma-screens-repair/tests/test-repair.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { repairScript, repairBatches } from '../scripts/session.mjs';
import * as OVERRIDES from '../../../tools/shared/overrides.mjs';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const src = fs.readFileSync(path.join(HERE, '..', 'scripts', 'repair.js'), 'utf8');
const walkSrc = fs.readFileSync(path.join(ROOT, 'tools/shared/screens-walk.js'), 'utf8');
const load = (fig) => { const W = new Function('FCA', 'figma', 'OVERRIDES', walkSrc)({}, fig, OVERRIDES); return { W, R: new Function('OVERRIDES', 'W', 'figma', src)(OVERRIDES, W, fig) }; };
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const F = FAKE.L, solid = (r) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r, g: 0, b: 0 } }];
const comp = (id, name) => ({ type: 'COMPONENT', id, key: 'k' + id, name, remote: true, parent: null, description: '', children: [], findAll: () => [] });

// a screen with a placed Card: its title recoloured by hand (real), its panel listed but equal (stale), its label prop
// set, its own width set, a text in a font to load, and content in its slot
const cardScreen = (id = '60') => {
  const mine = F('FRAME', 'Mine', id + ':9', { fills: [] });
  const card = F('INSTANCE', 'Card', id + ':1', { comp: comp('cm', 'Card'), width: 320, height: 40, base: { width: 200 }, resize(w, h) { this.width = w; this.height = h; },
    componentProperties: { 'Label#1': { type: 'TEXT', value: 'Go' } }, defaults: { 'Label#1': { type: 'TEXT', value: 'Label' } },
    children: [F('FRAME', 'Title', `I${id}:1;t`, { fills: solid(1), base: { fills: solid(0) } }), F('FRAME', 'Panel', `I${id}:1;p`, { fills: solid(0), base: { fills: solid(0) } }),
      F('TEXT', 'Label', `I${id}:1;l`, { fontName: { family: 'Inter', style: 'Bold' }, characters: 'Go' }), F('SLOT', 'Body', `I${id}:1;s`, { children: [mine] })],
    overrides: [{ id: `I${id}:1;t`, overriddenFields: ['fills'] }, { id: `I${id}:1;p`, overriddenFields: ['fills'] }, { id: id + ':1', overriddenFields: ['width'] }] });
  const screen = F('FRAME', 'Home', id + ':0', { fills: [], strokes: [], children: [card] });
  return { screen, card, mine };
};
const fileOf = (...screens) => FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: screens })]);
// (a write as the session makes it: held to the hash of the dry run the go was given on)
const approve = async (R, screen) => (await R.repairScreen(screen, {})).hash;
const writeOf = async (R, screen) => R.repairScreen(screen, { write: true, hash: await approve(R, screen) });
const keptOf = (fig, screen) => fig.root.getSharedPluginData('screens_repair', screen.id);

// the dry run and the write, from the one plan: what the dry run lists is what the write reverts
{
  const { screen, card, mine } = cardScreen();
  const fig = fileOf(screen), { R } = load(fig);
  const dry = await R.repairScreen(screen, {});
  ok('dry: the visible revert listed (the title, the screen\'s value → the component\'s), the stale one counted, nothing written', dry.dry && dry.reverts.length === 1 && dry.reverts[0].layer === 'Title' && dry.reverts[0].field === 'fills' && dry.stale === 1 && !card.resets && card.children[0].fills[0].color.r === 1 && fig.root.children.length === 1, JSON.stringify(dry));
  const wrote = await R.repairScreen(screen, { write: true, hash: dry.hash });
  ok('write: the same reverts as the dry run, the screen as the judge\'s clone (title reverted), the label prop, the own width, the slot content kept', wrote.written && JSON.stringify(wrote.reverts) === JSON.stringify(dry.reverts) && card.children[0].fills[0].color.r === 0 && card.componentProperties['Label#1'].value === 'Go' && card.width === 320 && card.children[3].children[0] === mine, JSON.stringify(wrote));
  ok('…its fonts loaded before setProperties, and the snapshot cleared once read back', fig.loaded.includes('Inter Bold') && keptOf(fig, screen) === '', JSON.stringify(fig.loaded));
}
// H1: a library Card inside the file's own template, its title's change listed on the template's list; the Card's
// reset clears it too. The snapshot keeps the template's listing, so a failed write restores it.
{
  const card = F('INSTANCE', 'Card', 'I71:1;c', { comp: comp('cc', 'Card'), componentProperties: { 'On#1': { type: 'BOOLEAN', value: true } }, defaults: { 'On#1': { type: 'BOOLEAN', value: false } },
    children: [F('FRAME', 'Title', 'I71:1;c;t', { fills: solid(1), base: { fills: solid(0) } })], overrides: [], alsoReset: [['I71:1;c;t', 'fills']], refuseSet: true });
  const tpl = F('INSTANCE', 'Home', '71:1', { comp: comp('tp', '_Home'), componentProperties: {}, children: [card], overrides: [{ id: 'I71:1;c;t', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Home', '71:0', { fills: [], strokes: [], children: [tpl] });
  // (the clone may set its props; the screen itself refuses, so the write fails after the reset)
  screen.cloneHook = (c) => { delete c.children[0].children[0].refuseSet; };
  const fig = fileOf(screen), { R } = load(fig);
  const kept = []; const set = fig.root.setSharedPluginData; fig.root.setSharedPluginData = (ns, k, v) => { if (v) kept.push(JSON.parse(v)); set(ns, k, v); };
  const r = await writeOf(R, screen);
  ok('H1: the snapshot holds the template\'s listing of the library Card\'s title', kept.length === 1 && kept[0].fields.some((e) => e.id === 'I71:1;c;t' && e.f === 'fills'), JSON.stringify(kept));
  ok('H1: …a failed write restores it from the snapshot and stops the run', r.error && r.restored === true && r.stop && card.children[0].fills[0].color.r === 1 && keptOf(fig, screen) === '', JSON.stringify(r));
}
// a text styled in parts (the live copy's first three screens, 2026-12-13: each left whole over one such text): its
// words, set by the Card's text prop, and both ranges put back as they were; the title's change still reverted. A
// change the write reverts on such a text is left to a step by hand, since putting its ranges back would undo it.
{
  const bold = { family: 'Inter', style: 'Bold' }, reg = { family: 'Inter', style: 'Regular' };
  const label = F('TEXT', 'Suffix', 'I90:1;l', { characters: 'Go on', componentPropertyReferences: { characters: 'Label#1' }, base: { characters: 'Label' },
    ranges: [{ start: 0, end: 2, fontName: bold, fontSize: 14 }, { start: 2, end: 5, fontName: reg, fontSize: 14 }] });
  const card = F('INSTANCE', 'Card', '90:1', { comp: comp('cm', 'Card'), componentProperties: { 'Label#1': { type: 'TEXT', value: 'Go on' } }, defaults: { 'Label#1': { type: 'TEXT', value: 'Label' } },
    children: [F('FRAME', 'Title', 'I90:1;t', { fills: solid(1), base: { fills: solid(0) } }), label],
    overrides: [{ id: 'I90:1;t', overriddenFields: ['fills'] }, { id: 'I90:1;l', overriddenFields: ['characters'] }] });
  const screen = F('FRAME', 'Home', '90:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const r = await writeOf(R, screen);
  const segs = label.getStyledTextSegments(['fontName']);
  ok('a text styled in parts: written, its words and both ranges as they were, the title reverted', r.written && label.characters === 'Go on' && segs.length === 2 && segs[0].fontName.style === 'Bold' && segs[1].fontName.style === 'Regular' && card.children[0].fills[0].color.r === 0, JSON.stringify({ r, segs }));
  const t2 = F('TEXT', 'Suffix', 'I91:1;l', { characters: 'Go on', base: { characters: 'Label' }, ranges: [{ start: 0, end: 2, fontName: bold }, { start: 2, end: 5, fontName: reg }] });
  const c2 = F('INSTANCE', 'Card', '91:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [t2], overrides: [{ id: 'I91:1;l', overriddenFields: ['characters'] }] });
  const s2 = F('FRAME', 'Home', '91:0', { fills: [], strokes: [], children: [c2] });
  const f2 = fileOf(s2), L2 = load(f2);
  const d2 = await L2.R.repairScreen(s2, {});
  ok('…a revert on a text styled in parts is left to a step by hand, nothing written', /styled in parts/.test(d2.left || '') && t2.characters === 'Go on', JSON.stringify(d2));
}
// a reset that drops what the screen placed (the copy, 2026-12-13: a Sidebar's reset dropped a menu item the screen put
// in the slot of a Context menu nested in it; Figma still listed the item, dead): no reset on the screen; the real
// change (the title's fill) set back alone; the menu's width, a size the dropped content can move, never judged; the
// item kept
{
  const item = F('INSTANCE', 'Context menu item', 'I95:1;m;s;i', { comp: comp('ci', 'Context menu item'), componentProperties: {}, children: [] });
  const slot = F('SLOT', 'Actions slot', 'I95:1;m;s', { children: [item] });
  const menu = F('INSTANCE', 'Context menu', 'I95:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, width: 300, base: { width: 200 }, children: [slot] });
  const side = F('INSTANCE', 'Sidebar', '95:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [F('FRAME', 'Title', 'I95:1;t', { fills: solid(1), base: { fills: solid(0) } }), menu],
    overrides: [{ id: 'I95:1;t', overriddenFields: ['fills'] }, { id: 'I95:1;m', overriddenFields: ['width'] }], dropsOnReset: ['I95:1;m;s;i'] });
  const screen = F('FRAME', 'Account menu', '95:0', { fills: [], strokes: [], children: [side] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('a reset that drops what the screen put in a nested slot: the dry run reverts the title alone, says what is kept, and the menu\'s width is not judged', d.dry && d.targeted && d.reverts.length === 1 && d.reverts[0].layer === 'Title' && d.kept[0] === 'Context menu item' && d.notJudged === 1, JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('…the write: no reset, the title reverted, the menu\'s width and the item kept, the snapshot cleared', w.written && w.targeted && !side.resets && side.children[0].fills[0].color.r === 0 && menu.width === 300 && !item.dead && keptOf(fig, screen) === '', JSON.stringify(w));
}
// a screen too large to judge within the call's time (the copy, 2026-12-13: judged for over 15 min after its caller
// gave up): past the deadline the service gives the run, the judge stops, its clone and page removed; the screen is
// left, said, nothing written
{
  const { screen, card } = cardScreen('97');
  const fig = fileOf(screen), { R } = load(fig);
  globalThis.__toolkitDeadline = Date.now() - 1;
  let r; try { r = await R.repairScreen(screen, {}); } finally { delete globalThis.__toolkitDeadline; }
  ok('a screen past its call\'s deadline: the judge stops, the throwaway page removed, the screen left and said, nothing written', /over its call's time/.test(r.left || '') && fig.root.children.length === 1 && card.children[0].fills[0].color.r === 1 && !card.resets, JSON.stringify(r));
}
// the review of the live fixes (2026-12-13): a plain frame the screen put in a nested slot (H1), a bindable number
// reverted alone (M4), a size elsewhere on the screen (M3)
{
  const mk = (id, extra = {}) => {
    const item = F('FRAME', 'Plain item', `I${id}:1;m;s;i`, { fills: [] });
    const slot = F('SLOT', 'Actions slot', `I${id}:1;m;s`, { children: [item] });
    const menu = F('INSTANCE', 'Context menu', `I${id}:1;m`, { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [slot] });
    const title = F('FRAME', 'Title', `I${id}:1;t`, { fills: solid(1), base: { fills: solid(0) }, ...(extra.title || {}) });
    const side = F('INSTANCE', 'Sidebar', `${id}:1`, { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [title, menu],
      overrides: [{ id: `I${id}:1;t`, overriddenFields: ['fills', ...(extra.fields || [])] }], dropsOnReset: [`I${id}:1;m;s;i`] });
    const badgeIn = F('FRAME', 'Dot', `I${id}:2;d`, { height: 12, base: { height: 8 } });
    const badge = F('INSTANCE', 'Badge', `${id}:2`, { comp: comp('bd', 'Badge'), componentProperties: {}, children: [badgeIn], overrides: [{ id: `I${id}:2;d`, overriddenFields: ['height'] }] });
    const screen = F('FRAME', 'Account menu', `${id}:0`, { fills: [], strokes: [], children: [side, badge] });
    return { screen, item, title, badgeIn, side };
  };
  const a = mk('98'), fa = fileOf(a.screen), La = load(fa);
  const d = await La.R.repairScreen(a.screen, {});
  ok('H1: a plain frame the screen put in a nested slot, dropped by the reset, takes the one-by-one path, named as kept', d.dry && d.targeted && d.kept[0] === 'Plain item', JSON.stringify(d));
  const w = await La.R.repairScreen(a.screen, { write: true, hash: d.hash });
  ok('H1: …written without a reset, the frame kept', w.written && !a.side.resets && !a.item.dead && a.title.fills[0].color.r === 0, JSON.stringify(w));
  ok('M3: with content dropped, a size elsewhere on the screen (another component\'s) is not judged, never reverted', d.notJudged === 1 && a.badgeIn.height === 12, JSON.stringify(d));
  const b = mk('99', { title: { itemSpacing: 12, boundVariables: { itemSpacing: { type: 'VARIABLE_ALIAS', id: 'v9' } }, base: { fills: solid(0), itemSpacing: 8 } }, fields: ['itemSpacing'] }), fb = fileOf(b.screen), Lb = load(fb);
  const db = await Lb.R.repairScreen(b.screen, {});
  ok('M4: a bound number reverted alone would lose its binding: the screen left to a step by hand', /itemSpacing cannot be set back alone/.test(db.left || ''), JSON.stringify(db));
  const c = mk('9a', { title: { itemSpacing: 12, base: { fills: solid(0), itemSpacing: 8 } }, fields: ['itemSpacing'] }), fc = fileOf(c.screen), Lc = load(fc);
  const dc = await Lc.R.repairScreen(c.screen, {});
  const wc = await Lc.R.repairScreen(c.screen, { write: true, hash: dc.hash });
  ok('…one neither side binds is set alone', wc.written && c.title.itemSpacing === 8, JSON.stringify(wc));
}
// the copy's full run (2026-12-13): an Avatar swapped by hand into a Card, where the component has a user-round icon;
// the reset gives the icon back, which the Avatar's props do not fit. The swap is the change, what lies under it is under
// the swap, never unread; a failed write swaps it back and restores what lay under it
{
  const avatar = comp('av', 'Avatar'), icon = comp('ic', 'user-round');
  const dot = F('FRAME', 'Dot', 'I96:1;a;d', { fills: solid(1), base: { fills: solid(0) } });
  const av = F('INSTANCE', 'Avatar', 'I96:1;a', { comp: avatar, baseComp: icon, propsFit: avatar, componentProperties: { Size: { type: 'VARIANT', value: 'md' } }, baseProps: { Size: { type: 'VARIANT', value: '16' } }, children: [dot] });
  const card = F('INSTANCE', 'Card', '96:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [F('FRAME', 'Title', 'I96:1;t', { fills: solid(1), base: { fills: solid(0) } }), av],
    overrides: [{ id: 'I96:1;t', overriddenFields: ['fills'] }, { id: 'I96:1;a;d', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Profile', '96:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R, W } = load(fig);
  const { verdicts } = await W.judgeScreen(screen, { check: true }), v = (k) => (verdicts.get(k) || {}).verdict;
  ok('a nested swap by hand whose props do not fit the reset\'s component: judged a swap, never an error; what lies under it under the swap', v('I96:1;a|mainComponent') === 'real' && v('I96:1;a;d|fills') === 'underSwap' && v('I96:1;t|fills') === 'real', JSON.stringify([...verdicts]));
  const d = await R.repairScreen(screen, {});
  ok('…the dry run reverts the swap and the title, nothing left unread', d.dry && !d.left && d.reverts.some((r) => r.field === 'mainComponent') && d.reverts.some((r) => r.layer === 'Title'), JSON.stringify(d));
  const kept = []; const set = fig.root.setSharedPluginData; fig.root.setSharedPluginData = (ns, k, val) => { if (val) kept.push(JSON.parse(val)); set(ns, k, val); };
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('…the write: the swap reverted, its snapshot keeping what lay under it for a restore only, never put back', w.written && av.comp === icon && kept.length === 1 && kept[0].fields.some((e) => e.id === 'I96:1;a;d' && e.f === 'fills' && e.swapOnly), JSON.stringify({ w, kept }));
}
// content the reset removes from its slot altogether, the slot left empty (the copy, 2026-12-13: a Modal's reset emptied
// its Content slot, a Selection group gone): dropped, never its layers unread; the one-by-one path keeps it
{
  const field = F('FRAME', 'Field', 'I94:1;c;s;g;f', { fills: solid(1), base: { fills: solid(0) } });
  const group = F('INSTANCE', 'Selection group', 'I94:1;c;s;g', { comp: comp('sg', 'Selection group'), componentProperties: {}, children: [field], overrides: [{ id: 'I94:1;c;s;g;f', overriddenFields: ['fills'] }] });
  const slot = F('SLOT', 'Content slot', 'I94:1;c;s', { children: [group] });
  const content = F('FRAME', 'Content', 'I94:1;c', { children: [slot] });
  const modal = F('INSTANCE', 'Modal', '94:1', { comp: comp('md', 'Modal'), componentProperties: {}, children: [F('FRAME', 'Title', 'I94:1;t', { fills: solid(1), base: { fills: solid(0) } }), content],
    overrides: [{ id: 'I94:1;t', overriddenFields: ['fills'] }], removesOnReset: ['I94:1;c;s;g'] });
  const screen = F('FRAME', 'Filters', '94:0', { fills: [], strokes: [], children: [modal] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('content the reset removes from its slot: dropped, its layers never unread; the one-by-one path names it kept', d.dry && d.targeted && d.kept[0] === 'Selection group' && !d.left, JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('…written without a reset: the title reverted, the group and its field as they were', w.written && !modal.resets && slot.children[0] === group && field.fills[0].color.r === 1 && modal.children[0].fills[0].color.r === 0, JSON.stringify(w));
}
// one by one, the rest of what the copy left (2026-12-13): a nested swap by hand swapped back alone, a binding set alone,
// beside content the reset drops; a swap with the dropped content inside it is left by hand
{
  const avatar = comp('av', 'Avatar'), icon = comp('ic', 'user-round');
  const item = F('FRAME', 'Plain item', 'I93:1;m;s;i', { fills: [] });
  const menu = F('INSTANCE', 'Context menu', 'I93:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [F('SLOT', 'Actions slot', 'I93:1;m;s', { children: [item] })] });
  const av = F('INSTANCE', 'Avatar', 'I93:1;a', { comp: avatar, baseComp: icon, propsFit: avatar, componentProperties: { Size: { type: 'VARIANT', value: 'md' } }, baseProps: { Size: { type: 'VARIANT', value: '16' } }, children: [] });
  const title = F('FRAME', 'Title', 'I93:1;t', { opacity: 1, boundVariables: { opacity: { type: 'VARIABLE_ALIAS', id: 'vA' } }, base: { boundVariables: {} } });
  const side = F('INSTANCE', 'Sidebar', '93:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [title, av, menu],
    overrides: [{ id: 'I93:1;t', overriddenFields: ['boundVariables'] }], dropsOnReset: ['I93:1;m;s;i'] });
  const screen = F('FRAME', 'Account menu', '93:0', { fills: [], strokes: [], children: [side] });
  const fig = fileOf(screen); fig.getNodeByIdAsync = ((get) => async (id) => (id === icon.id ? icon : get(id)))(fig.getNodeByIdAsync);
  const { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('one by one: a nested swap and a binding beside dropped content are reverted alone, never left', d.dry && d.targeted && d.reverts.some((r) => r.field === 'mainComponent') && d.reverts.some((r) => r.field === 'boundVariables'), JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('…written: the Avatar swapped back to the icon, the binding cleared, the item kept, no reset', w.written && av.comp === icon && !(title.boundVariables || {}).opacity && !item.dead && !side.resets, JSON.stringify(w));
}
// a field the typings declare writable, set back as any other (the copy, 2026-12-13: two screens left over
// itemReverseZIndex, outside the list): reverted, its screen written
{
  const { screen, card } = cardScreen('92');
  Object.assign(card.children[1], { itemReverseZIndex: true, base: { ...card.children[1].base, itemReverseZIndex: false } });
  card.overrides.push({ id: card.children[1].id, overriddenFields: ['itemReverseZIndex'] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('a field the typings declare writable (itemReverseZIndex) is reverted, never left', w.written && card.children[1].itemReverseZIndex === false && w.reverts.some((r) => r.field === 'itemReverseZIndex'), JSON.stringify(w));
}
// a swap by hand that holds the dropped content (the copy, 2026-12-13: a Modal and an Avatar swapped by hand, the
// screen's slot content inside each): swapping it back would drop the content, so the screen is left, said
{
  const modal2 = comp('m2', 'Modal / custom'), modal1 = comp('m1', 'Modal');
  const item = F('FRAME', 'Confetti', 'I89:1;s;i', { fills: [] });
  const modal = F('INSTANCE', 'Modal', 'I89:1', { comp: modal2, baseComp: modal1, componentProperties: {}, children: [F('SLOT', 'Body', 'I89:1;s', { children: [item] })] });
  const page = F('INSTANCE', 'Page', '89:1', { comp: comp('pg', 'Page'), componentProperties: {}, children: [modal], overrides: [], dropsOnReset: ['I89:1;s;i'] });
  const screen = F('FRAME', 'Celebrate', '89:0', { fills: [], strokes: [], children: [page] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('a swap by hand holding content the screen put in a slot is left, said: swapping it back would drop the content', /Modal is swapped by hand and holds content/.test(d.left || '') && /move the content out/.test(d.step || '') && modal.comp === modal2 && !item.dead, JSON.stringify(d));
}
// the review of 7dce7cd8..HEAD (2026-12-13), each fact probed live first: a reset that puts the slot's own default
// content back in the place of the screen's (H1); a swap by hand whose own layers the reset replaces (M1, M2); a swap
// reverted alone clearing its own overrides (M3); auto layout put back in Figma's order (M4); a binding to several
// variables (Low)
{
  // H1: the screen's frame in a nested slot, replaced by the slot's default placeholder at the same place
  const item = F('FRAME', 'My panel', 'I88:1;m;s;i', { fills: [] });
  const slot = F('SLOT', 'Actions slot', 'I88:1;m;s', { children: [item] });
  const menu = F('INSTANCE', 'Context menu', 'I88:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [slot] });
  const side = F('INSTANCE', 'Sidebar', '88:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [F('FRAME', 'Title', 'I88:1;t', { fills: solid(1), base: { fills: solid(0) } }), menu],
    overrides: [{ id: 'I88:1;t', overriddenFields: ['fills'] }], replacesOnReset: [['I88:1;m;s;i', () => F('FRAME', 'Placeholder', 'I88:1;m;s;ph' + Math.random().toString(36).slice(2, 6), { fills: [] })]] });
  const screen = F('FRAME', 'Account menu', '88:0', { fills: [], strokes: [], children: [side] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('H1: content the reset replaces with the slot\'s default, at the same place, is known by its id: the one-by-one path keeps it', d.dry && d.targeted && d.kept[0] === 'My panel', JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('H1: …written without a reset: the frame still in its slot, the title reverted', w.written && !side.resets && slot.children[0] === item && side.children[0].fills[0].color.r === 0, JSON.stringify(w));
  ok('…a one-by-one screen says its stale touches kept, never counts them cleared', d.stale === 0 && typeof d.staleKept === 'number' && R.distinct([d]).counts.stale === 0, JSON.stringify(d));
}
{
  // M1, M2: an Avatar swapped by hand, its own Badge (no slot content) replaced by the icon's Dot at the same place
  const icon = comp('ic', 'user-round'), avatar = comp('av', 'Avatar');
  icon.kids = (id) => [F('INSTANCE', 'Dot', id + ';dot', { comp: comp('dt', 'Dot'), componentProperties: { 'Size': { type: 'VARIANT', value: 'sm' } }, children: [] })];
  const badge = F('INSTANCE', 'Badge', 'I87:1;a;b', { comp: comp('bg', 'Badge'), componentProperties: { 'Size': { type: 'VARIANT', value: 'md' } }, children: [] });
  const av = F('INSTANCE', 'Avatar', 'I87:1;a', { comp: avatar, baseComp: icon, componentProperties: {}, children: [badge] });
  const card = F('INSTANCE', 'Card', '87:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [F('FRAME', 'Title', 'I87:1;t', { fills: solid(1), base: { fills: solid(0) } }), av],
    overrides: [{ id: 'I87:1;t', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Profile', '87:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R, W } = load(fig);
  const { verdicts, dropped } = await W.judgeScreen(screen, { check: true }), v = (k) => (verdicts.get(k) || {}).verdict;
  ok('M1: the swap\'s own Badge, replaced by the icon\'s Dot, is under the swap, never dropped; M2: never a swap of its own', dropped.length === 0 && v('I87:1;a|mainComponent') === 'real' && !verdicts.has('I87:1;a;b|mainComponent'), JSON.stringify({ dropped, v: [...verdicts] }));
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('M2: …the full write reverts the swap, the Dot keeps the icon\'s props (none set from the Badge), and the read back holds', !d.targeted && w.written && av.comp === icon && av.children[0].name === 'Dot' && av.children[0].componentProperties.Size.value === 'sm', JSON.stringify(w));
}
{
  // M3 (as the second review found and a live probe settled): beside dropped content, a swap reverted alone, its own
  // name, size and props kept as the judge keeps them; never removeOverrides, which resets props too
  const icon = comp('ic', 'user-round'), avatar = comp('av', 'Avatar');
  const item = F('FRAME', 'Plain item', 'I86:1;m;s;i', { fills: [] });
  const menu = F('INSTANCE', 'Context menu', 'I86:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [F('SLOT', 'Actions slot', 'I86:1;m;s', { children: [item] })] });
  const av = F('INSTANCE', 'Owner photo', 'I86:1;a', { comp: avatar, baseComp: icon, width: 48, componentProperties: { 'Label#1': { type: 'TEXT', value: 'JC' } }, base: { name: 'Avatar', width: 24 }, children: [] });
  const side = F('INSTANCE', 'Sidebar', '86:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [av, menu], overrides: [{ id: 'I86:1;a', overriddenFields: ['name', 'width'] }], dropsOnReset: ['I86:1;m;s;i'] });
  const screen = F('FRAME', 'Account', '86:0', { fills: [], strokes: [], children: [side] });
  const fig = fileOf(screen); fig.getNodeByIdAsync = ((get) => async (id) => (id === icon.id ? icon : get(id)))(fig.getNodeByIdAsync);
  const { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('M3: a swap reverted alone keeps the screen\'s own name and size and its props, as the judge does; never removeOverrides', d.targeted && w.written && av.comp === icon && av.name === 'Owner photo' && av.width === 48 && av.componentProperties['Label#1'].value === 'JC' && !av.resets, JSON.stringify({ d, w, name: av.name, width: av.width, resets: av.resets }));
}
{
  // M4: a failed write's restore puts the frame's layout mode back before its wrap, which Figma refuses on a frame
  // that does not lay out horizontally
  const { screen, card } = cardScreen('85');
  const panel = card.children[1];
  let mode = 'HORIZONTAL', wrap = 'WRAP';
  Object.defineProperty(panel, 'layoutMode', { configurable: true, enumerable: true, get: () => mode, set: (v) => { mode = v; } });
  Object.defineProperty(panel, 'layoutWrap', { configurable: true, enumerable: true, get: () => wrap, set: (v) => { if (v === 'WRAP' && mode !== 'HORIZONTAL') throw new Error('in set_layoutWrap: only a horizontal auto layout wraps'); wrap = v; } });
  panel.base = { ...panel.base, layoutMode: 'NONE', layoutWrap: 'NO_WRAP' };
  card.overrides.push({ id: panel.id, overriddenFields: ['layoutWrap', 'layoutMode'] });
  card.refuseSet = true; screen.cloneHook = (c) => { delete c.children[0].refuseSet; };
  const fig = fileOf(screen), { R } = load(fig);
  const r = await writeOf(R, screen);
  ok('M4: a failed write\'s restore puts the layout mode back before its wrap: restored in full', r.error && r.restored === true && mode === 'HORIZONTAL' && wrap === 'WRAP', JSON.stringify({ r, mode, wrap }));
}
// the third review (2026-12-13): a swap reverted alone whose new layers carry a change by name leaves the screen, restored,
// and the run goes on; a field of its own the swap drops is said and restored with the swap; a swap inside a swap is the
// outer one's
{
  const mk = (id, iconOpts) => {
    const icon = { ...comp('ic' + id, 'user-round'), kids: (iid) => [F('FRAME', 'Vector', iid + ';v', { fills: solid(0) })], ...iconOpts }, avatar = { ...comp('av' + id, 'Avatar'), kids: (iid) => [F('FRAME', 'Photo', iid + ';p', { fills: solid(1) })] };
    const item = F('FRAME', 'Plain item', `I${id}:1;m;s;i`, { fills: [] });
    const menu = F('INSTANCE', 'Context menu', `I${id}:1;m`, { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [F('SLOT', 'Actions slot', `I${id}:1;m;s`, { children: [item] })] });
    const av = F('INSTANCE', 'Owner photo', `I${id}:1;a`, { comp: avatar, baseComp: icon, base: { name: 'Avatar' }, componentProperties: {}, children: avatar.kids(`I${id}:1;a`) });
    const side = F('INSTANCE', 'Sidebar', `${id}:1`, { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [av, menu], overrides: [{ id: `I${id}:1;a`, overriddenFields: ['name'] }], dropsOnReset: [`I${id}:1;m;s;i`] });
    const screen = F('FRAME', 'Account', `${id}:0`, { fills: [], strokes: [], children: [side] });
    const fig = fileOf(screen); fig.getNodeByIdAsync = ((get) => async (q) => (q === icon.id ? icon : q === avatar.id ? avatar : get(q)))(fig.getNodeByIdAsync);
    return { fig, screen, av, avatar, icon };
  };
  const a = mk('84', { carries: true }), La = load(a.fig);
  const da = await La.R.repairScreen(a.screen, {});
  const wa = await La.R.repairScreen(a.screen, { write: true, hash: da.hash });
  ok('a change carried by name onto the swapped component\'s layers leaves the screen, restored, and the run goes on', /carries changes onto the component\'s layers/.test(wa.left || '') && wa.restored && !wa.stop && a.av.comp === a.avatar && a.av.children[0].name === 'Photo', JSON.stringify(wa));
  const c = mk('81', { carriesUp: true }), Lc = load(c.fig);
  const dc = await Lc.R.repairScreen(c.screen, {});
  const wc = await Lc.R.repairScreen(c.screen, { write: true, hash: dc.hash });
  ok('…a carried change listed on the component around it is found too', /carries changes/.test(wc.left || '') && wc.restored && c.av.comp === c.avatar, JSON.stringify(wc));
  const g = mk('79', { carriesDown: true, kids: (iid) => [F('INSTANCE', 'Glyph', iid + ';g', { comp: comp('gl', 'Glyph'), componentProperties: {}, children: [F('FRAME', 'Path', iid + ';g;p', { fills: solid(0) })] })] }), Lg = load(g.fig);
  const dg = await Lg.R.repairScreen(g.screen, {});
  const wg = await Lg.R.repairScreen(g.screen, { write: true, hash: dg.hash });
  ok('…and one listed on an instance beneath it, where Figma lists a nested instance\'s changes', /carries changes/.test(wg.left || '') && wg.restored && g.av.comp === g.avatar, JSON.stringify(wg));
  const b = mk('83', { dropsOwn: { name: 'Avatar' } }), Lb = load(b.fig);
  const db = await Lb.R.repairScreen(b.screen, {});
  const wb = await Lb.R.repairScreen(b.screen, { write: true, hash: db.hash });
  ok('…a field the screen keeps that the swap drops (its name) is said, and restored with the swap', /name \(on a swap\)/.test(wb.error || '') && wb.restored && b.av.comp === b.avatar && b.av.name === 'Owner photo', JSON.stringify({ wb, name: b.av.name }));
  // (and a binding of its own, by the full write's one rule, held and restored)
  const d2 = mk('80', { dropsOwn: { boundVariables: {} } }); Object.assign(d2.av, { opacity: 0.5, boundVariables: { opacity: { type: 'VARIABLE_ALIAS', id: 'vO' } } }); d2.av.base = { ...d2.av.base, boundVariables: { opacity: { type: 'VARIABLE_ALIAS', id: 'vO' } } };
  d2.screen.children[0].overrides = [{ id: 'I80:1;a', overriddenFields: ['name', 'boundVariables'] }];
  const Ld = load(d2.fig);
  const dd = await Ld.R.repairScreen(d2.screen, {});
  const wd = await Ld.R.repairScreen(d2.screen, { write: true, hash: dd.hash });
  ok('…a binding the screen keeps (stale) that the swap drops is held by the full write\'s rule and restored', wd.restored && d2.av.comp === d2.avatar && (d2.av.boundVariables.opacity || {}).id === 'vO', JSON.stringify({ wd, bv: d2.av.boundVariables }));
}
{
  // a swap inside a swap: only the outer one is a verdict
  const inner2 = comp('i2', 'Badge / small'), inner1 = comp('i1', 'Badge');
  const outer2 = comp('o2', 'user-round'), outer1 = comp('o1', 'Avatar');
  const badge = F('INSTANCE', 'Badge', 'I82:1;a;b', { comp: inner1, baseComp: inner2, componentProperties: {}, children: [] });
  const av = F('INSTANCE', 'Avatar', 'I82:1;a', { comp: outer1, baseComp: outer2, componentProperties: {}, children: [badge] });
  const card = F('INSTANCE', 'Card', '82:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [av], overrides: [] });
  const screen = F('FRAME', 'Profile', '82:0', { fills: [], strokes: [], children: [card] });
  const { W } = load(fileOf(screen));
  const { verdicts } = await W.judgeScreen(screen, { check: true });
  ok('a swap inside another swap is under the outer one, never a swap of its own', (verdicts.get('I82:1;a|mainComponent') || {}).verdict === 'real' && !verdicts.has('I82:1;a;b|mainComponent'), JSON.stringify([...verdicts]));
}
// the final review (2026-12-13): an edit after the dry run refuses the write (H1); a screen whose own reset drops slot
// content its clone kept is never said restored (H2); a dry run never restores a pending snapshot (M1)
{
  const { screen, card } = cardScreen('78');
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  card.children[0].fills = solid(0.3); card.children[1].fills = solid(0.7);
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('H1: an edit after the dry run (a recolour, a stale fill made visible) refuses the write, nothing reverted', /changed since the dry run/.test(w.left || '') && card.children[0].fills[0].color.r === 0.3 && card.children[1].fills[0].color.r === 0.7, JSON.stringify(w));
}
{
  const item = F('FRAME', 'My panel', 'I77:1;m;s;i', { fills: [] });
  const slot = F('SLOT', 'Actions slot', 'I77:1;m;s', { children: [item] });
  const menu = F('INSTANCE', 'Context menu', 'I77:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [slot] });
  const side = F('INSTANCE', 'Sidebar', '77:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [F('FRAME', 'Title', 'I77:1;t', { fills: solid(1), base: { fills: solid(0) } }), menu],
    overrides: [{ id: 'I77:1;t', overriddenFields: ['fills'] }], removesOnReset: ['I77:1;m;s;i'] });
  const screen = F('FRAME', 'Account menu', '77:0', { fills: [], strokes: [], children: [side] });
  // (the clone keeps the content, the screen's own reset drops it: they differ)
  screen.cloneHook = (c) => { delete c.children[0].removesOnReset; };
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('H2: a screen whose own reset drops slot content its clone kept is never said restored: its snapshot kept, the run stopped', w.stop && w.restored === false && keptOf(fig, screen) !== '', JSON.stringify(w));
  const again = await R.repairScreen(screen, {});
  ok('M1: a dry run with a snapshot pending writes nothing and says so', /interrupted: its snapshot is kept/.test(again.left || '') && keptOf(fig, screen) !== '', JSON.stringify(again));
}
// a binding Figma refuses on the node (the copy, 2026-12-13: an instance listed a `fontSize` binding, setBoundVariable
// refused it mid-write, the screen restored): left by hand from the dry run on, nothing written
{
  const item = F('FRAME', 'Plain item', 'I91:1;m;s;i', { fills: [] });
  const menu = F('INSTANCE', 'Context menu', 'I91:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [F('SLOT', 'Actions slot', 'I91:1;m;s', { children: [item] })] });
  const chip = F('INSTANCE', 'Chip', 'I91:1;c', { comp: comp('ch', 'Chip'), componentProperties: {}, boundVariables: { fontSize: { type: 'VARIABLE_ALIAS', id: 'vF' } }, base: { boundVariables: {} }, children: [] });
  const side = F('INSTANCE', 'Sidebar', '91:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [chip, menu], overrides: [{ id: 'I91:1;c', overriddenFields: ['boundVariables'] }], dropsOnReset: ['I91:1;m;s;i'] });
  const screen = F('FRAME', 'Account menu', '91:0', { fills: [], strokes: [], children: [side] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('a binding Figma refuses on the node (fontSize on an instance) is left by hand from the dry run on, nothing written', /fontSize binding cannot be set back alone/.test(d.left || '') && chip.boundVariables.fontSize.id === 'vF', JSON.stringify(d));
}
// styledTextSegments, Figma's own override field for a text styled in parts, read as the text's ranges
{
  const bold = { family: 'Inter', style: 'Bold' }, reg = { family: 'Inter', style: 'Regular' };
  const t = F('TEXT', 'Label', 'S1', { characters: 'Go on', ranges: [{ start: 0, end: 2, fontName: bold }, { start: 2, end: 5, fontName: reg }] });
  const fig = fileOf(F('FRAME', 'Home', 'S0', { children: [t] })), { W } = load(fig);
  const r = W.readValue(t, 'styledTextSegments');
  ok('styledTextSegments reads as the text\'s words and ranges', r && r.characters === 'Go on' && r.ranges.length === 2, JSON.stringify(r));
}
// M1, M2: a text's ranges set back where the canvas splits them otherwise, and a range binding the snapshot lacks cleared
{
  const bold = { family: 'Inter', style: 'Bold' }, reg = { family: 'Inter', style: 'Regular' };
  const t = F('TEXT', 'Suffix', 'T1', { characters: 'Go on', ranges: [{ start: 0, end: 3, fontName: bold, boundVariables: { fontSize: { type: 'VARIABLE_ALIAS', id: 'v1' } } }, { start: 3, end: 5, fontName: reg }] });
  const fig = fileOf(F('FRAME', 'Home', 'T0', { children: [t] })), { W } = load(fig);
  await W.setValue(t, 'textRanges', { characters: 'Go on', ranges: [{ start: 0, end: 2, fontName: bold }, { start: 2, end: 5, fontName: reg }] });
  const segs = t.getStyledTextSegments(['fontName']);
  ok('M1: ranges split otherwise on the canvas are set back as read, never a throw on a mixed value', segs.length === 2 && segs[0].end === 2 && segs[0].fontName.style === 'Bold' && segs[1].fontName.style === 'Regular', JSON.stringify(segs));
  ok('M2: a range binding the snapshot lacks is cleared, read by Figma\'s getRangeBoundVariable', t.getRangeBoundVariable(0, 5, 'fontSize') === null, JSON.stringify(t.ranges));
}
// a write that dropped after the reset, before its read back: the snapshot left in the screen's plugin data is
// restored on the next run, said, and nothing else is written then
{
  const { screen, card } = cardScreen('80');
  const fig = fileOf(screen), { R } = load(fig);
  const get = fig.getNodeByIdAsync;
  // (the call ends there: Figma dropped the plugin, so nothing after the reset runs)
  fig.getNodeByIdAsync = (id) => (card.resets ? new Promise(() => {}) : get(id));
  const hash = await approve(R, screen);
  const dropped = await Promise.race([R.repairScreen(screen, { write: true, hash }).then(() => 'finished'), new Promise((r) => setTimeout(() => r('the call dropped'), 50))]);
  ok('a drop mid-write leaves the snapshot on the file\'s root, keyed by the screen, never on the screen', dropped === 'the call dropped' && keptOf(fig, screen) !== '' && !screen.pluginData && card.children[0].fills[0].color.r === 0, String(dropped));
  fig.getNodeByIdAsync = get;
  const r = await R.repairScreen(screen, { write: true, hash });
  ok('…the next run restores it first, said, and clears the key', r.resumed && r.restored && card.children[0].fills[0].color.r === 1 && card.width === 320 && card.componentProperties['Label#1'].value === 'Go' && keptOf(fig, screen) === '', JSON.stringify(r));
}
// a listed field that cannot be set back faithfully leaves the screen alone, with the step by hand
{
  const card = F('INSTANCE', 'Card', '90:1', { comp: comp('cr', 'Card'), componentProperties: {}, children: [F('VECTOR', 'Line', 'I90:1;k', { vectorNetwork: { vertices: [1] }, base: { vectorNetwork: { vertices: [] } } })], overrides: [{ id: 'I90:1;k', overriddenFields: ['vectorNetwork'] }] });
  const screen = F('FRAME', 'Home', '90:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const r = await R.repairScreen(screen, {});
  ok('a field a write cannot set back faithfully (a vector network) leaves the screen alone, with the step by hand, from the dry run on', /vectorNetwork cannot be set back faithfully/.test(r.left || '') && /Reset changes/.test(r.step || '') && !card.resets && card.children[0].vectorNetwork.vertices[0] === 1, JSON.stringify(r));
}
// the session's script: one screen a call, a stop ends the run, distinct reverts counted across screens
{
  const a = cardScreen('101'), b = cardScreen('102');
  const fig = fileOf(a.screen, b.screen);
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const prev = globalThis.figma; globalThis.figma = fig;
  try {
    const dry = await new AF('figma', repairScript({ exempt: ['Cover'] }))(fig);
    ok('the session\'s dry run judges every screen and counts the same revert on copied screens once', dry.rows.length === 2 && dry.distinct.counts.reverted === 1 && dry.distinct.reverted[0].instances === 2 && !a.card.resets, JSON.stringify(dry.distinct));
    a.card.refuseSet = true; a.screen.cloneHook = (c) => { delete c.children[0].refuseSet; };
    const approved = Object.fromEntries(dry.rows.map((r) => [r.id, r.hash]));
    const wrote = await new AF('figma', repairScript({ exempt: ['Cover'], write: true, approved }))(fig);
    ok('…a write whose read back fails is restored and stops the run: the next screen is never written', wrote.stopped && wrote.rows.length === 1 && wrote.rows[0].restored && !b.card.resets && a.card.children[0].fills[0].color.r === 1, JSON.stringify(wrote));
  } finally { globalThis.figma = prev; }
}
// a run of many calls reads repair.js once: a file edited mid-run never mixes versions across its calls
{
  const os = await import('node:os');
  const a = cardScreen('103'), b = cardScreen('104');
  const fig = fileOf(a.screen, b.screen);
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const readFile = fs.readFileSync; let reads = 0;
  fs.readFileSync = function (f, ...x) { if (String(f).endsWith('repair.js')) reads++; return readFile.call(this, f, ...x); };
  const prev = globalThis.figma; globalThis.figma = fig;
  try { await repairBatches({ svc: null, fileKey: 'F', screens: ['103:0', '104:0'], state: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'screens-repair-')), 's.json'), exec: async (svc, key, code) => new AF('figma', code)(fig), say: () => {} }); }
  finally { fs.readFileSync = readFile; globalThis.figma = prev; }
  ok('--file reads repair.js once a run, for all its calls', reads === 1, String(reads));
}
// the review of d7574e73: every listed field nothing reverts is put back, seen or not (H1); a snapshot a restore did not
// bring back is kept (M1); the write held to the approved plan (M3); a binding beside the root's own size is the
// screen's (M4); the clone in the screen's mode context and its values checked (M5); a swap read back by id (M6)
{
  const { screen, card } = cardScreen('110');
  const link = card.children[1];
  Object.assign(link, { reactions: [{ action: 'x' }], pluginData: { note: 'mine' }, locked: true, base: { ...link.base, reactions: [], pluginData: {}, locked: false } });
  card.overrides.push({ id: link.id, overriddenFields: ['reactions', 'pluginData', 'locked'] });
  const fig = fileOf(screen), { R } = load(fig);
  const r = await writeOf(R, screen);
  ok('H1: a prototype link, plugin data and a lock the reset cleared are put back; the visible change is still reverted', r.written && link.reactions.length === 1 && link.pluginData.note === 'mine' && link.locked === true && card.children[0].fills[0].color.r === 0, JSON.stringify(r));
}
{
  const { screen, card } = cardScreen('111');
  card.children[1].sharedPluginData = { x: 1 }; card.children[1].base.sharedPluginData = {};
  card.overrides.push({ id: card.children[1].id, overriddenFields: ['sharedPluginData'] });
  const fig = fileOf(screen), { R } = load(fig);
  const r = await R.repairScreen(screen, {});
  ok('H1: …a listed field the write cannot set back (another plugin\'s shared data) leaves the screen alone, said', /sharedPluginData cannot be set back faithfully/.test(r.left || ''), JSON.stringify(r));
}
{
  const { screen, card } = cardScreen('112');
  const fig = fileOf(screen), { R } = load(fig);
  fig.root.setSharedPluginData('screens_repair', screen.id, JSON.stringify({ instances: [{ id: 'gone:1', main: null, props: {} }], fields: [] }));
  const r = await R.repairScreen(screen, { write: true, hash: 'x' });
  ok('M1: a resume whose restore does not bring everything back keeps the snapshot and stops', r.resumed && r.restored === false && r.stop && keptOf(fig, screen) !== '' && !card.resets, JSON.stringify(r));
}
{
  const { screen, card } = cardScreen('113');
  const fig = fileOf(screen), { R } = load(fig);
  const none = await R.repairScreen(screen, { write: true });
  const other = await R.repairScreen(screen, { write: true, hash: 'deadbeef' });
  ok('M3: a write with no approved dry run, or one whose plan changed since, writes nothing and says so', /no dry run approved/.test(none.left) && /changed since the dry run/.test(other.left) && !card.resets, JSON.stringify([none, other]));
}
{
  const { screen, card } = cardScreen('114');
  card.boundVariables = { width: { type: 'VARIABLE_ALIAS', id: 'V:w' } }; card.base.boundVariables = {};
  card.setBoundVariable = function (k, v) { const bv = { ...this.boundVariables }; if (v) bv[k] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete bv[k]; this.boundVariables = bv; };
  card.overrides.push({ id: card.id, overriddenFields: ['boundVariables'] });
  const fig = fileOf(screen, ), { R } = load(fig);
  fig.variables.getVariableByIdAsync = async (id) => ({ id });
  const r = await writeOf(R, screen);
  ok('M4: the root\'s width binding beside its own width is the screen\'s: put back as a binding, never a revert', r.written && card.boundVariables.width && card.boundVariables.width.id === 'V:w' && !r.reverts.some((x) => x.field === 'boundVariables'), JSON.stringify(r));
}
{
  const { screen, card } = cardScreen('115');
  const fig = fileOf(screen), { W } = load(fig);
  fig.root.children[0].explicitVariableModes = { 'C:theme': 'dark' };
  const clones = []; screen.cloneHook = (c) => clones.push(c);
  await W.judgeScreen(screen, { check: true });
  ok('M5: the clone is put in the screen\'s mode context (the page\'s dark mode)', clones[0].explicitVariableModes && clones[0].explicitVariableModes['C:theme'] === 'dark', JSON.stringify(clones[0].explicitVariableModes));
  screen.cloneHook = (c) => { c.children[0].children[0].fills = solid(0.5); };
  let stop = null; try { await W.judgeScreen(screen, { check: true }); } catch (e) { stop = e.stop && e.message; }
  ok('M5: …a clone that resolves a listed field otherwise than the screen, before the reset, stops the run', /resolves Title fills otherwise/.test(stop || ''), String(stop));
}
{
  const arrow = comp('ia', 'Arrow'), twin = comp('ia2', 'Arrow'), close = comp('ib', 'Close');
  const icon = F('INSTANCE', 'Icon', 'I116:1;i', { comp: close, baseComp: twin, componentProperties: {} });
  const card = F('INSTANCE', 'Card', '116:1', { comp: comp('c6', 'Card'), componentProperties: {}, children: [icon], overrides: [] });
  const screen = F('FRAME', 'Home', '116:0', { fills: [], strokes: [], children: [card] });
  // (the clone's reset gives the component's Arrow; the screen's gives another of the same name)
  screen.cloneHook = (c) => { c.children[0].children[0].baseComp = arrow; };
  const fig = fileOf(screen), { R } = load(fig);
  fig.getNodeByIdAsync = ((get) => async (id) => (id === 'ib' ? close : get(id)))(fig.getNodeByIdAsync);
  const r = await writeOf(R, screen);
  ok('M6: a swap is read back by its component\'s id: another component of the same name fails it, and the screen is restored', r.stop && /mainComponent/.test(r.error || '') && r.restored && icon.comp === close, JSON.stringify(r));
}
console.log(`pass — ${n} of ${n} assertions`);
