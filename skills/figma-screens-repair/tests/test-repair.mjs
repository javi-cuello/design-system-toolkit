// The repair, on a stand-in Figma whose clone and reset behave as Figma's (tools/shared/fake-clone.mjs): the judge's
// reset made on the screen itself, the dry run and the write from the same plan, the snapshot kept in the screen's
// plugin data and restored on resume, a template's listing kept, a restore that stops the run, and the session's script.
//   node skills/figma-screens-repair/tests/test-repair.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { repairScript, repairBatches, compareAudits, gapsOf, moveRules, notFor, summaryOf, runFailed, writeList } from '../scripts/session.mjs';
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
// set, its own width set, a text in a font to load, and, with `slot`, content in its slot
const cardScreen = (id = '60', slot = false) => {
  const mine = F('FRAME', 'Mine', id + ':9', { fills: [] });
  const card = F('INSTANCE', 'Card', id + ':1', { comp: comp('cm', 'Card'), width: 320, height: 40, base: { width: 200 }, resize(w, h) { this.width = w; this.height = h; },
    componentProperties: { 'Label#1': { type: 'TEXT', value: 'Go' } }, defaults: { 'Label#1': { type: 'TEXT', value: 'Label' } },
    children: [F('FRAME', 'Title', `I${id}:1;t`, { fills: solid(1), base: { fills: solid(0) } }), F('FRAME', 'Panel', `I${id}:1;p`, { fills: solid(0), base: { fills: solid(0) } }),
      F('TEXT', 'Label', `I${id}:1;l`, { fontName: { family: 'Inter', style: 'Bold' }, characters: 'Go' }), ...(slot ? [F('SLOT', 'Body', `I${id}:1;s`, { children: [mine] })] : [])],
    overrides: [{ id: `I${id}:1;t`, overriddenFields: ['fills'] }, { id: `I${id}:1;p`, overriddenFields: ['fills'] }, { id: id + ':1', overriddenFields: ['width'] }] });
  const screen = F('FRAME', 'Home', id + ':0', { fills: [], strokes: [], children: [card] });
  return { screen, card, mine };
};
const fileOf = (...screens) => FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: screens })]);
// (a write as the session makes it: held to the hash of the dry run the go was given on)
const approve = async (R, screen) => (await R.repairScreen(screen, {})).hash;
const writeOf = async (R, screen) => R.repairScreen(screen, { write: true, hash: await approve(R, screen) });
const keptOf = (fig, screen) => fig.root.getSharedPluginData('screens_repair', screen.id);

// the dry run and the write, from the one plan: what the dry run lists is what the write reverts. With no slot
// content, every instance is reset, as the full write did: nothing set alone, every stale touch cleared
{
  const { screen, card } = cardScreen();
  const fig = fileOf(screen), { R } = load(fig);
  const dry = await R.repairScreen(screen, {});
  ok('dry: the visible revert listed (the title, the screen\'s value → the component\'s), the stale one counted, nothing written', dry.dry && dry.reverts.length === 1 && dry.reverts[0].layer === 'Title' && dry.reverts[0].field === 'fills' && dry.stale === 1 && !card.resets && card.children[0].fills[0].color.r === 1 && fig.root.children.length === 1, JSON.stringify(dry));
  const wrote = await R.repairScreen(screen, { write: true, hash: dry.hash });
  ok('write: the same reverts as the dry run, the screen as the judge\'s clone (title reverted), the label prop, the own width', wrote.written && JSON.stringify(wrote.reverts) === JSON.stringify(dry.reverts) && card.children[0].fills[0].color.r === 0 && card.componentProperties['Label#1'].value === 'Go' && card.width === 320, JSON.stringify(wrote));
  ok('…its fonts loaded before setProperties, and the snapshot cleared once read back', fig.loaded.includes('Inter Bold') && keptOf(fig, screen) === '', JSON.stringify(fig.loaded));
  ok('no slot content: the full write\'s behaviour, the Card reset, nothing set alone, the stale touch cleared and none kept', card.resets && dry.alonePredicted === 0 && wrote.alone === 0 && wrote.stale === 1 && wrote.keptListed === 0 && card.overrides.length === 0, JSON.stringify(wrote));
}
// (toolkit-standard §D 15: a value the component does not give is a gap, named, and the screen is not written)
{
  const { screen, card } = cardScreen('62');
  // (the clone's reset leaves the title with no fill to read)
  screen.cloneHook = (c) => { const x = c.children[0], reset = x.removeOverrides; x.removeOverrides = function () { reset.call(this); this.children[0].fills = undefined; }; };
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {}), w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('a value the library does not give: a gap named in `unstated`, nothing written', [d, w].every((r) => !r.dry && !r.written && /could not read/.test(r.left || '') && JSON.stringify(r.unstated.gaps.map((g) => [g.at, g.kind])) === '[["I62:1;t|fills","unread"]]' && JSON.stringify(r.unstated.assisted) === '{}') && !card.resets && card.children[0].fills[0].color.r === 1 && keptOf(fig, screen) === '', JSON.stringify([d, w]));
}
// the one rule on a screen with slot content (the user, 2026-12-13): the Card holds content the screen put in its
// slot, so it is never reset; its real change is set alone to the component's value, and its stale touch stays listed,
// said kept with the step by hand, never counted cleared
{
  const { screen, card, mine } = cardScreen('61', true);
  const fig = fileOf(screen), { R } = load(fig);
  const dry = await R.repairScreen(screen, {});
  ok('one rule: a real change on a component holding slot content is planned alone, its stale touch said kept', dry.dry && dry.alonePredicted === 1 && dry.stale === 0 && dry.keptListed === 2 && /Reset changes/.test(dry.keptStep || ''), JSON.stringify(dry));
  const w = await R.repairScreen(screen, { write: true, hash: dry.hash });
  ok('…written: the Card never reset, the title set alone to the component\'s value, the slot content, label prop and own width kept', w.written && w.alone === 1 && !card.resets && card.children[0].fills[0].color.r === 0 && card.children[3].children[0] === mine && card.componentProperties['Label#1'].value === 'Go' && card.width === 320, JSON.stringify(w));
  ok('…the stale touch and the title stay listed (a value set back is no cleared override): kept 2, cleared 0, in the run\'s counts too', w.keptListed === 2 && w.stale === 0 && card.overrides.length === 3 && R.distinct([w]).counts.keptListed === 2 && R.distinct([w]).counts.stale === 0, JSON.stringify(w));
}
// the one rule beside slot content: every instance that holds none of it is reset, the placed Badge and the Chip nested
// in the Sidebar, so their stale touches are cleared and counted, while the Sidebar, which holds the screen's item, is
// never reset and the item stays (1.11.1: nested instances back in the reset set, on the judge's clone and the screen
// alike)
{
  const item = F('FRAME', 'Plain item', 'I75:1;m;s;i', { fills: [] });
  const menu = F('INSTANCE', 'Context menu', 'I75:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [F('SLOT', 'Actions slot', 'I75:1;m;s', { children: [item] })] });
  const chip = F('INSTANCE', 'Chip', 'I75:1;c', { comp: comp('ch', 'Chip'), componentProperties: {}, children: [F('FRAME', 'Fill', 'I75:1;c;f', { fills: solid(0), base: { fills: solid(0) } })], overrides: [{ id: 'I75:1;c;f', overriddenFields: ['fills'] }] });
  const side = F('INSTANCE', 'Sidebar', '75:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [F('FRAME', 'Panel', 'I75:1;p', { fills: solid(0), base: { fills: solid(0) } }), chip, menu],
    overrides: [{ id: 'I75:1;p', overriddenFields: ['fills'] }], dropsOnReset: ['I75:1;m;s;i'] });
  const badge = F('INSTANCE', 'Badge', '75:2', { comp: comp('bd', 'Badge'), componentProperties: {}, children: [F('FRAME', 'Dot', 'I75:2;d', { fills: solid(0), base: { fills: solid(0) } }), F('FRAME', 'Ring', 'I75:2;r', { fills: solid(1), base: { fills: solid(0) } })],
    overrides: [{ id: 'I75:2;d', overriddenFields: ['fills'] }, { id: 'I75:2;r', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Account menu', '75:0', { fills: [], strokes: [], children: [side, badge] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('one rule: the stale touches on the placed Badge and the nested Chip planned cleared (2), the Sidebar\'s kept listed (1), nothing set alone', d.dry && d.stale === 2 && d.keptListed === 1 && d.alonePredicted === 0 && d.kept[0] === 'Plain item', JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('…written: the Badge and the Chip reset, their lists empty and counted cleared; the Ring\'s real change reverted by the reset', w.written && badge.resets && chip.resets && badge.overrides.length === 0 && chip.overrides.length === 0 && w.stale === 2 && w.alone === 0 && badge.children[1].fills[0].color.r === 0, JSON.stringify(w));
  ok('…the Sidebar and its Context menu never reset, the item in its slot, the Panel\'s stale touch kept listed', !side.resets && !menu.resets && !item.dead && menu.children[0].children[0] === item && w.keptListed === 1 && side.overrides.length === 1, JSON.stringify(w));
}
// a slot is a layer (the user, 2026-12-13): an invalid variable on the slot's own fill, listed by the Sidebar, is set
// back alone. The Button the screen put in the slot is a placed component like any other: holding no slot content, it
// is reset and its invalid label change reverted. The frame the screen drew there is its own, untouched
{
  const paint = (v) => [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 0, g: 0, b: 0 }, boundVariables: { color: { type: 'VARIABLE_ALIAS', id: v } } }];
  const label = F('FRAME', 'Label', 'I74:1;s;b;l', { fills: solid(1), base: { fills: solid(0) } });
  const button = F('INSTANCE', 'Button', 'I74:1;s;b', { comp: comp('bt', 'Button'), componentProperties: {}, children: [label], overrides: [{ id: 'I74:1;s;b;l', overriddenFields: ['fills'] }] });
  const drawn = F('FRAME', 'Divider', 'I74:1;s;d', { fills: paint('V:mine') });
  const slot = F('SLOT', 'Actions slot', 'I74:1;s', { fills: paint('V:invalid'), base: { fills: paint('V:surface') }, children: [button, drawn] });
  // (the Sidebar's own reset drops what the screen put in its slot, as resetting a slot's direct owner did 9 times of 10
  // live: so the Button is judged on the clone that resets it alone, never left unjudged)
  const side = F('INSTANCE', 'Sidebar', '74:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [slot], overrides: [{ id: 'I74:1;s', overriddenFields: ['fills'] }], dropsOnReset: ['I74:1;s;b', 'I74:1;s;d'] });
  const screen = F('FRAME', 'Account menu', '74:0', { fills: [], strokes: [], children: [side] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('slot: the slot\'s own fill planned alone and the Button\'s label reverted, both listed; the drawn frame not', d.dry && d.alonePredicted === 1 && d.reverts.length === 2 && d.reverts.some((r) => r.layer === 'Actions slot' && r.field === 'fills') && d.reverts.some((r) => r.layer === 'Label') && !d.reverts.some((r) => r.layer.includes('Divider')), JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('…written: the slot\'s fill bound to the component\'s variable again, the Sidebar never reset; the Button reset, its label reverted; the drawn frame as it was', w.written && w.alone === 1 && slot.fills[0].boundVariables.color.id === 'V:surface' && !side.resets && button.resets && label.fills[0].color.r === 0 && drawn.fills[0].boundVariables.color.id === 'V:mine' && slot.children[0] === button && slot.children[1] === drawn, JSON.stringify(w));
}
// H1 of the review of 0175b528..558b71e9: a template holding a designer's valid swap is never reset, on the screen or on
// its judge's clone; the Card placed in it is, its title reverted, and the swap read back by its component
{
  const ghost = comp('bg', 'Button / ghost'), plain = comp('bp', 'Button');
  const btn = F('INSTANCE', 'Button', 'I73:1;b', { comp: ghost, componentProperties: {}, children: [] });
  const card = F('INSTANCE', 'Card', 'I73:1;c', { comp: comp('cc', 'Card'), componentProperties: {}, children: [F('FRAME', 'Title', 'I73:1;c;t', { fills: solid(1), base: { fills: solid(0) } })], overrides: [{ id: 'I73:1;c;t', overriddenFields: ['fills'] }] });
  // (and a swap the template holds on an Icon nested in the Card, which the template's reset would undo too)
  const ghostIcon = comp('ig', 'Icon / ghost'), plainIcon = comp('ip', 'Icon');
  const icon = F('INSTANCE', 'Icon', 'I73:1;c;i', { comp: ghostIcon, componentProperties: {}, children: [] });
  card.children.push(icon); FAKE.tree(card, null);
  const tpl = F('INSTANCE', 'Home', '73:1', { comp: comp('tp', '_Home'), componentProperties: {}, children: [btn, card], overrides: [] });
  // (the template's reset gives its own Button and Icon back, undoing the designer's swaps)
  const swapsBack = (t) => { const reset = t.removeOverrides; t.removeOverrides = function () { reset.call(this); this.children[0].swapComponent(plain, true); this.children[1].children[1].swapComponent(plainIcon, true); }; };
  swapsBack(tpl);
  const screen = F('FRAME', 'Home', '73:0', { fills: [], strokes: [], children: [tpl] });
  screen.cloneHook = (c) => swapsBack(c.children[0]);
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('a template holding a designer\'s swap is never reset: both swaps kept, the nested Icon\'s too, never reverted; the Card in it reset and its title reverted', w.written && !tpl.resets && card.resets && btn.comp === ghost && icon.comp === ghostIcon && card.children[0].fills[0].color.r === 0 && !d.reverts.some((r) => r.field === 'mainComponent'), JSON.stringify({ d, w }));
}
// M2 of the review: a slot the designer emptied, which its owner's reset refills with the slot's defaults: the owner
// holds no slot content, yet is never reset, found on a first throwaway clone; its real change set alone
{
  const body = F('SLOT', 'Body', 'I72:1;s', { children: [] });
  const card = F('INSTANCE', 'Card', '72:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [F('FRAME', 'Title', 'I72:1;t', { fills: solid(1), base: { fills: solid(0) } }), body],
    overrides: [{ id: 'I72:1;t', overriddenFields: ['fills'] }], refillsOnReset: [['I72:1;s', () => F('FRAME', 'Placeholder', 'I72:1;s;ph' + Math.random().toString(36).slice(2, 6), { fills: [] })]] });
  const screen = F('FRAME', 'Empty', '72:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('an emptied slot: its owner never reset, the slot still empty, the title set alone, throwaway clones all removed', w.written && w.alone === 1 && !card.resets && body.children.length === 0 && card.children[0].fills[0].color.r === 0 && fig.root.children.length === 1, JSON.stringify(w));
}
// M3 of the review: a size set alone by resize keeps its sizing mode, put back and read back under its own key
{
  const item = F('FRAME', 'Plain item', 'I71:5;s;i', { fills: [] });
  const panel = F('FRAME', 'Panel', 'I71:5;p', { width: 300, height: 40, layoutSizingHorizontal: 'FILL', base: { width: 200 }, resize(w, h) { this.width = w; this.height = h; this.layoutSizingHorizontal = 'FIXED'; } });
  const card = F('INSTANCE', 'Card', '71:5', { comp: comp('cm', 'Card'), componentProperties: {}, children: [panel, F('SLOT', 'Body', 'I71:5;s', { children: [item] })], overrides: [{ id: 'I71:5;p', overriddenFields: ['width'] }] });
  const screen = F('FRAME', 'Sized', '71:4', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('a size set alone keeps its sizing mode: the panel at the component\'s width, still filling its row', w.written && w.alone === 1 && panel.width === 200 && panel.layoutSizingHorizontal === 'FILL', JSON.stringify({ w, sizing: panel.layoutSizingHorizontal }));
}
// the review of d754d692 and c0b852ba (M1, M2, L1, L2, and the probe's line for an instance above one it kept)
{
  // M1: a resized FILL child in a placed Card: its sizing goes back with its size, never put back after the reset
  let sizing = 'FILL';
  const panel = F('FRAME', 'Panel', 'I69:1;p', { width: 300, base: { width: 200, layoutSizingHorizontal: 'FIXED' } });
  Object.defineProperty(panel, 'layoutSizingHorizontal', { configurable: true, enumerable: true, get: () => sizing, set: (v) => { sizing = v; if (v === 'FILL') panel.width = 300; } });
  const card = F('INSTANCE', 'Card', '69:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [panel], overrides: [{ id: 'I69:1;p', overriddenFields: ['width'] }], alsoReset: [['I69:1;p', 'layoutSizingHorizontal']] });
  const screen = F('FRAME', 'Sized', '69:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('M1: a resized FILL child in a placed Card writes: its width and sizing go back together, as on the clone', w.written && panel.width === 200 && sizing === 'FIXED', JSON.stringify({ w, width: panel.width, sizing }));
}
{
  // M2: a field derived from the instance's own size (a right-anchored close button's x) reads the same on clone B
  const close = F('FRAME', 'Close', 'I67:1;x', { x: 300, base: { x: 180 } });
  const card = F('INSTANCE', 'Card', '67:1', { comp: comp('cm', 'Card'), componentProperties: {}, width: 320, height: 40, base: { width: 200 }, children: [close],
    resize(w, h) { this.width = w; this.height = h; this.children[0].x = w - 20; }, overrides: [{ id: '67:1', overriddenFields: ['width'] }, { id: 'I67:1;x', overriddenFields: ['x'] }] });
  const screen = F('FRAME', 'Derived', '67:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('M2: clone B puts back the Card\'s own width as the write does: the close button\'s x, derived from it, is no revert, and the write holds', w.written && card.width === 320 && close.x === 300 && !w.reverts.some((r) => r.field === 'x'), JSON.stringify(w));
}
{
  // L1: a slot a prop set back refills: the probe sets props back too, so the Card is never reset
  const body = F('SLOT', 'Body', 'I66:1;s', { children: [] });
  const card = F('INSTANCE', 'Card', '66:1', { comp: comp('cm', 'Card'), componentProperties: { 'Show#1': { type: 'BOOLEAN', value: true } }, defaults: { 'Show#1': { type: 'BOOLEAN', value: false } },
    children: [F('FRAME', 'Title', 'I66:1;t', { fills: solid(1), base: { fills: solid(0) } }), body], overrides: [{ id: 'I66:1;t', overriddenFields: ['fills'] }] });
  const refill = (c) => { const set = c.setProperties; c.setProperties = function (p) { set.call(this, p); const slot = this.children[1]; if (p['Show#1'] === true && !slot.children.length) slot.children = [FAKE.tree(F('FRAME', 'Placeholder', slot.id + ';ph' + Math.random().toString(36).slice(2, 6), {}), slot)]; }; };
  refill(card);
  const screen = F('FRAME', 'Shown', '66:0', { fills: [], strokes: [], children: [card] });
  screen.cloneHook = (c) => refill(c.children[0]);
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('L1: a slot refilled once a prop is set back is found by the probe: the Card never reset, its slot empty, the title set alone', w.written && !card.resets && body.children.length === 0 && w.alone === 1 && card.children[0].fills[0].color.r === 0, JSON.stringify(w));
}
{
  // L1: a slot the screen's own reset refills where its clone's did not: the read back holds every slot's children
  const body = F('SLOT', 'Body', 'I65:1;s', { children: [] });
  const card = F('INSTANCE', 'Card', '65:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [F('FRAME', 'Title', 'I65:1;t', { fills: solid(1), base: { fills: solid(0) } }), body],
    overrides: [{ id: 'I65:1;t', overriddenFields: ['fills'] }], refillsOnReset: [['I65:1;s', () => F('FRAME', 'Placeholder', 'I65:1;s;ph', {})]] });
  const screen = F('FRAME', 'Empty', '65:0', { fills: [], strokes: [], children: [card] });
  screen.cloneHook = (c) => { delete c.children[0].refillsOnReset; };
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('L1: a slot refilled on the screen alone fails the read back by its children, and a restore that cannot empty it says not restored', w.stop && /Body: its children changed/.test(w.error || '') && w.restored === false, JSON.stringify(w));
}
{
  // L2: clone B's reset drops a layer (a Badge nested in the Card): the write would make that reset, so it is refused
  const badge = F('INSTANCE', 'Badge', 'I64:1;b', { comp: comp('bd', 'Badge'), componentProperties: {}, children: [] });
  const card = F('INSTANCE', 'Card', '64:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [F('FRAME', 'Title', 'I64:1;t', { fills: solid(1), base: { fills: solid(0) } }), badge],
    overrides: [{ id: 'I64:1;t', overriddenFields: ['fills'] }], removesOnReset: ['I64:1;b'] });
  const screen = F('FRAME', 'Dropping', '64:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('L2: a drop in the write\'s own reset refuses the write from the dry run on, said, never a stop', /reset the write makes drops Badge/.test(d.left || '') && !d.dry && /drops Badge/.test(w.left || '') && !w.stop && !card.resets && card.children[1] === badge, JSON.stringify({ d, w }));
}
{
  // screens-walk.js's probe: a Card above a Panel the probe kept is kept too, its own reset reaching the same slot
  const body = F('SLOT', 'Body', 'I63:1;p;s', { children: [] });
  const make = () => F('FRAME', 'Placeholder', 'I63:1;p;s;ph' + Math.random().toString(36).slice(2, 6), {});
  const panel = F('INSTANCE', 'Panel', 'I63:1;p', { comp: comp('pn', 'Panel'), componentProperties: {}, children: [body], refillsOnReset: [['I63:1;p;s', make]] });
  const card = F('INSTANCE', 'Card', '63:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [F('FRAME', 'Title', 'I63:1;t', { fills: solid(1), base: { fills: solid(0) } }), panel],
    overrides: [{ id: 'I63:1;t', overriddenFields: ['fills'] }], refillsOnReset: [['I63:1;p;s', make]] });
  const screen = F('FRAME', 'Nested empty', '63:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('the probe keeps the Card above a Panel it kept: neither reset, the slot still empty, the title set alone', w.written && !card.resets && !panel.resets && body.children.length === 0 && card.children[0].fills[0].color.r === 0, JSON.stringify(w));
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
// the reached rule (the review of 1.13.13): a template's listing of a label in a Button its Card holds in a slot is
// reached by the Button's own reset, between the template and the label, nothing set alone; the same label listed by
// the Card is not, since the Card holds the slot's content and is never reset (the Button's reset clears only its own
// list), so it is set alone
{
  const make = (id, byCard) => {
    const label = F('FRAME', 'Label', `I${id}:1;c;s;b;l`, { fills: solid(1), base: { fills: solid(0) } });
    const button = F('INSTANCE', 'Button', `I${id}:1;c;s;b`, { comp: comp('bt', 'Button'), componentProperties: {}, children: [label], overrides: [], alsoReset: byCard ? [] : [[`I${id}:1;c;s;b;l`, 'fills']] });
    const listing = [{ id: `I${id}:1;c;s;b;l`, overriddenFields: ['fills'] }];
    const card = F('INSTANCE', 'Card', `I${id}:1;c`, { comp: comp('cc', 'Card'), componentProperties: {}, children: [F('SLOT', 'Body', `I${id}:1;c;s`, { children: [button] })], overrides: byCard ? listing : [] });
    const tpl = F('INSTANCE', 'Home', `${id}:1`, { comp: comp('tp', '_Home'), componentProperties: {}, children: [card], overrides: byCard ? [] : listing });
    const screen = F('FRAME', 'Home', `${id}:0`, { fills: [], strokes: [], children: [tpl] });
    return { screen, label, button, card, tpl };
  };
  const t = make('97', false), ft = fileOf(t.screen), Lt = load(ft);
  const dt = await Lt.R.repairScreen(t.screen, {}), wt = await Lt.R.repairScreen(t.screen, { write: true, hash: dt.hash });
  ok('reached: a template\'s listing across its Card\'s slot is reached by the Button\'s reset, nothing set alone, the label reverted', dt.alonePredicted === 0 && wt.written && wt.alone === 0 && t.button.resets && !t.card.resets && !t.tpl.resets && t.label.fills[0].color.r === 0, JSON.stringify({ dt, wt }));
  const c = make('98', true), fc = fileOf(c.screen), Lc = load(fc);
  const dc = await Lc.R.repairScreen(c.screen, {}), wc = await Lc.R.repairScreen(c.screen, { write: true, hash: dc.hash });
  ok('reached: …the Card\'s own listing across its slot is not, so it is set alone, the label reverted', dc.alonePredicted === 1 && wc.written && wc.alone === 1 && !c.card.resets && c.label.fills[0].color.r === 0, JSON.stringify({ dc, wc }));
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
  t2.getStyledTextSegments = () => { throw new Error('unloaded'); };
  const d3 = await L2.R.repairScreen(s2, {});
  ok('…a text whose ranges cannot be read is a gap, named, nothing written', !d3.dry && d3.unstated.gaps.length === 1 && d3.unstated.gaps[0].at === 'I91:1;l|characters' && d3.unstated.gaps[0].kind === 'unread' && d3.unstated.gaps[0].why === d3.left, JSON.stringify(d3));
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
  ok('a reset that drops what the screen put in a nested slot: the dry run reverts the title alone, says what is kept, and the menu\'s width is not judged', d.dry && d.alonePredicted === 1 && d.reverts.length === 1 && d.reverts[0].layer === 'Title' && d.kept[0] === 'Context menu item' && d.unstated.gaps.length === 1, JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('M3 of the review of c0b852ba: the menu\'s width, not judged beside dropped content, counted in the row and the run\'s counts', d.unstated.gaps.length === 1 && d.unstated.gaps[0].kind === 'notJudged' && /\|width$/.test(d.unstated.gaps[0].at) && R.distinct([d]).counts.notJudged === 1, JSON.stringify(R.distinct([d]).counts));
  ok('…the write: no reset of the Sidebar, the title reverted, the menu\'s width and the item kept, the snapshot cleared', w.written && w.alone === 1 && !side.resets && side.children[0].fills[0].color.r === 0 && menu.width === 300 && !item.dead && keptOf(fig, screen) === '', JSON.stringify(w));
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
    const badgeIn = F('FRAME', 'Dot', `I${id}:2;d`, { height: 12, width: 12, base: { height: 8 }, resize(w, h) { this.width = w; this.height = h; } });
    const badge = F('INSTANCE', 'Badge', `${id}:2`, { comp: comp('bd', 'Badge'), componentProperties: {}, children: [badgeIn], overrides: [{ id: `I${id}:2;d`, overriddenFields: ['height'] }] });
    const screen = F('FRAME', 'Account menu', `${id}:0`, { fills: [], strokes: [], children: [side, badge] });
    return { screen, item, title, badgeIn, side };
  };
  const a = mk('98'), fa = fileOf(a.screen), La = load(fa);
  const d = await La.R.repairScreen(a.screen, {});
  ok('H1: a plain frame the screen put in a nested slot, dropped by the reset, is set alone beside it, named as kept', d.dry && d.alonePredicted === 1 && d.kept[0] === 'Plain item', JSON.stringify(d));
  const w = await La.R.repairScreen(a.screen, { write: true, hash: d.hash });
  ok('H1: …written without a reset, the frame kept', w.written && !a.side.resets && !a.item.dead && a.title.fills[0].color.r === 0, JSON.stringify(w));
  // (rewritten for 1.11.0: the Badge is in the reset set, judged on clone B, which drops nothing, as the write does)
  ok('M3: a size inside another component the write resets is judged on the clone that resets exactly what the write does, and reverted', d.reverts.some((r) => r.layer === 'Dot' && r.field === 'height') && a.badgeIn.height === 8, JSON.stringify(d));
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
// a binding listed under a swap by hand (the copy, 2026-12-13: a Header's): kept key by key for a restore, never left
{
  const avatar = comp('av', 'Avatar'), icon = comp('ic', 'user-round');
  const dot = F('FRAME', 'Dot', 'I97:1;a;d', { opacity: 0.5, boundVariables: { opacity: { type: 'VARIABLE_ALIAS', id: 'v1' } }, base: { opacity: 1, boundVariables: {} } });
  const av = F('INSTANCE', 'Avatar', 'I97:1;a', { comp: avatar, baseComp: icon, propsFit: avatar, componentProperties: {}, baseProps: {}, children: [dot] });
  const card = F('INSTANCE', 'Card', '97:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [av], overrides: [{ id: 'I97:1;a;d', overriddenFields: ['boundVariables', 'opacity'] }] });
  const screen = F('FRAME', 'Profile', '97:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const kept = []; const set = fig.root.setSharedPluginData; fig.root.setSharedPluginData = (ns, k, val) => { if (val) kept.push(JSON.parse(val)); set(ns, k, val); };
  const d = await R.repairScreen(screen, {});
  ok('a binding under a swap by hand does not leave its screen', d.dry && !d.left, JSON.stringify(d).slice(0, 300));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('…written, the binding kept key by key in the snapshot for a restore only', w.written && av.comp === icon && kept.length === 1 && kept[0].fields.some((e) => e.id === 'I97:1;a;d' && e.f.endsWith('opacity') && e.f !== 'opacity' && e.swapOnly), JSON.stringify({ w, f: kept[0] && kept[0].fields }).slice(0, 400));
}
// an instance's props listed under a swap by hand (the copy, 2026-12-13: an Icon button's): kept for a restore as an
// instance is, after the swap above it, never leaving the screen
{
  const avatar = comp('av', 'Avatar'), icon = comp('ic', 'user-round');
  const btn = F('INSTANCE', 'Icon button', 'I98:1;a;b', { comp: comp('ib', 'Icon button'), componentProperties: { Size: { type: 'VARIANT', value: 'sm' } }, children: [] });
  const av = F('INSTANCE', 'Avatar', 'I98:1;a', { comp: avatar, baseComp: icon, propsFit: avatar, componentProperties: {}, baseProps: {}, children: [btn] });
  const card = F('INSTANCE', 'Card', '98:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [av], overrides: [{ id: 'I98:1;a;b', overriddenFields: ['componentProperties'] }] });
  const screen = F('FRAME', 'Profile', '98:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const kept = []; const set = fig.root.setSharedPluginData; fig.root.setSharedPluginData = (ns, k, val) => { if (val) kept.push(JSON.parse(val)); set(ns, k, val); };
  const d = await R.repairScreen(screen, {});
  ok('props under a swap by hand do not leave their screen', d.dry && !d.left, JSON.stringify(d).slice(0, 300));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  const ins = (kept[0] || {}).instances || [], at = ins.findIndex((i) => i.id === 'I98:1;a;b');
  ok('…written, the inner instance kept with its props, after the swapped one, for a restore', w.written && av.comp === icon && at > ins.findIndex((i) => i.id === 'I98:1;a') && (ins[at] || {}).props && ins[at].props.Size === 'sm', JSON.stringify({ w, ins }).slice(0, 400));
}
// …and a restore of that write where the swapped-in component brought its own layers (figma-fact:swap-replaces-children):
// swapping back brings the Icon button's id back, live, which the walk made before lacks (second review of 76f5e5ce,
// High): the walk is made again after each swap, so its props are put back
{
  const avatar = comp('av', 'Avatar'), icon = comp('ic', 'user-round');
  icon.kids = (pid) => [F('FRAME', 'Glyph', pid + ';g', {})];
  const btn = F('INSTANCE', 'Icon button', 'I98:1;a;b', { comp: comp('ib', 'Icon button'), componentProperties: { Size: { type: 'VARIANT', value: 'sm' } }, children: [] });
  const av = F('INSTANCE', 'Avatar', 'I98:1;a', { comp: avatar, baseComp: icon, propsFit: avatar, componentProperties: {}, baseProps: {}, children: [btn] });
  const card = F('INSTANCE', 'Card', '98:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [av], overrides: [{ id: 'I98:1;a;b', overriddenFields: ['componentProperties'] }] });
  const screen = F('FRAME', 'Profile', '98:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const byId = fig.getNodeByIdAsync; fig.getNodeByIdAsync = async (id) => (id === 'av' ? avatar : id === 'ic' ? icon : byId.call(fig, id));
  let snap = null; const set = fig.root.setSharedPluginData; fig.root.setSharedPluginData = (ns, k, v) => { if (v) snap = v; set(ns, k, v); };
  const d = await R.repairScreen(screen, {});
  await R.repairScreen(screen, { write: true, hash: d.hash });
  btn.componentProperties.Size.value = 'lg';
  fig.root.setSharedPluginData('screens_repair', screen.id, snap);
  const r = await R.repairScreen(screen, { write: true });
  ok('a restore that swaps back finds the layers the swap brings back: the Icon button\'s Size put back', r.resumed && r.restored === true && av.comp === avatar && btn.componentProperties.Size.value === 'sm', JSON.stringify(r) + ' Size ' + btn.componentProperties.Size.value);
}
// …and a restore whose swap back Figma refuses (the review of 1.13.13, Low): never a restore claimed, the run stopped
// with its snapshot kept for the next resume
{
  const avatar = comp('av', 'Avatar'), icon = comp('ic', 'user-round');
  icon.kids = (pid) => [F('FRAME', 'Glyph', pid + ';g', {})];
  const btn = F('INSTANCE', 'Icon button', 'I99:1;a;b', { comp: comp('ib', 'Icon button'), componentProperties: { Size: { type: 'VARIANT', value: 'sm' } }, children: [] });
  const av = F('INSTANCE', 'Avatar', 'I99:1;a', { comp: avatar, baseComp: icon, propsFit: avatar, componentProperties: {}, baseProps: {}, children: [btn] });
  const card = F('INSTANCE', 'Card', '99:1', { comp: comp('cm', 'Card'), componentProperties: {}, children: [av], overrides: [{ id: 'I99:1;a;b', overriddenFields: ['componentProperties'] }] });
  const screen = F('FRAME', 'Profile', '99:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const byId = fig.getNodeByIdAsync; fig.getNodeByIdAsync = async (id) => (id === 'av' ? avatar : id === 'ic' ? icon : byId.call(fig, id));
  let snap = null; const set = fig.root.setSharedPluginData; fig.root.setSharedPluginData = (ns, k, v) => { if (v) snap = v; set(ns, k, v); };
  const d = await R.repairScreen(screen, {});
  await R.repairScreen(screen, { write: true, hash: d.hash });
  av.refuseSwapTo = 'av';
  fig.root.setSharedPluginData('screens_repair', screen.id, snap);
  const r = await R.repairScreen(screen, { write: true });
  ok('a restore whose swap back is refused says not restored, stops, and keeps its snapshot', r.resumed && r.restored === false && r.stop && av.comp === icon && keptOf(fig, screen) !== '', JSON.stringify(r));
}
// content the reset removes from its slot altogether, the slot left empty (the copy, 2026-12-13: a Modal's reset emptied
// its Content slot, a Selection group gone): dropped, never its layers unread; its holder is never reset, so it stays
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
  ok('content the reset removes from its slot: dropped, its layers never unread; the title beside it set alone, the group named kept', d.dry && d.alonePredicted === 1 && d.kept[0] === 'Selection group' && !d.left, JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  // (rewritten for 1.11.0: the group, placed in the slot and holding no slot content, is reset as the write's own clone
  // judges it, so its invalid fill is reverted, never put back)
  ok('…written: the Modal never reset, the title set alone; the group still in its slot, reset, its field\'s invalid fill reverted', w.written && !modal.resets && slot.children[0] === group && group.resets && field.fills[0].color.r === 0 && modal.children[0].fills[0].color.r === 0, JSON.stringify(w));
}
// beside slot content, the rest of what the copy left (2026-12-13): a nested swap by hand swapped back, a binding set alone,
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
  ok('beside dropped content, a nested swap and a binding a holder lists are planned alone, never left', d.dry && d.alonePredicted === 2 && d.reverts.some((r) => r.field === 'mainComponent') && d.reverts.some((r) => r.field === 'boundVariables'), JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  // (1.11.1: the nested Avatar is in the reset set again, so its own reset swaps it back; the binding is set alone)
  ok('…written: the Avatar swapped back to the icon by its own reset, the binding cleared alone, the item kept, no reset of the Sidebar', w.written && w.alone === 1 && av.resets && av.comp === icon && !(title.boundVariables || {}).opacity && !item.dead && !side.resets, JSON.stringify(w));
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
  ok('a swap by hand to another component holding content the screen put in a slot is left, said: swapping it back would drop the content', /Modal is swapped by hand to another component and holds content/.test(d.left || '') && /copy the content/.test(d.step || '') && modal.comp === modal2 && !item.dead, JSON.stringify(d));
}
// a field the screen keeps on content the full reset kills (the copy, 2026-12-14: 110 screens not judged, clone A putting
// the screen's values back onto its dropped places): the judge never puts back onto a clone whose reset dropped
{
  const item = F('FRAME', 'Confetti', 'I92:1;s;i', { fills: [] });
  const modal = F('INSTANCE', 'Modal', 'I92:1', { comp: comp('m9', 'Modal'), componentProperties: {}, children: [F('SLOT', 'Body', 'I92:1;s', { children: [item] })] });
  const page = F('INSTANCE', 'Page', '92:1', { comp: comp('pg9', 'Page'), componentProperties: {}, children: [modal, F('FRAME', 'Title', 'I92:1;t', { fills: solid(1), base: { fills: solid(0) } })], overrides: [{ id: 'I92:1;s;i', overriddenFields: ['name'] }, { id: 'I92:1;t', overriddenFields: ['fills'] }], dropsOnReset: ['I92:1;s;i'] });
  const screen = F('FRAME', 'Celebrate', '92:0', { fills: [], strokes: [], children: [page] });
  const fig = fileOf(screen), { W } = load(fig);
  let err = null, j = null; try { j = await W.judgeScreen(screen, { check: true }); } catch (e) { err = e.message; }
  ok('a kept field on content the full reset kills: the screen is judged, never failed', !err && j && j.verdicts.get('I92:1;t|fills') && j.verdicts.get('I92:1;t|fills').verdict === 'real', String(err));
}
// …and one between two imports of the same component (one key: the copy, 2026-12-13, five Modals): the content copied,
// the component swapped back, the copy put in the slot of the same name, written
{
  const modal1 = comp('m1', 'Modal'), modal2 = { ...comp('m2', 'Modal'), key: modal1.key };
  // (as Figma did live: the content put in the slot is listed on the Modal, and the Modal is sized by it)
  modal1.kids = (id) => { const sl = F('SLOT', 'Body', id + ';s1', { children: [F('FRAME', 'Default', id + ';s1;d', { fills: [] })] }); sl.appendChild = function (c) { if (c.parent && c.parent.children) c.parent.children = c.parent.children.filter((x) => x !== c); c.parent = this; this.children = [...this.children, c]; const m = this.parent; if (m) m.overrides = [...(m.overrides || []), { id: c.id, overriddenFields: ['fills'] }]; }; return [sl]; };
  const item = F('FRAME', 'Confetti', 'I90:1;s;i', { fills: solid(1), width: 40, height: 20 });
  const modal = F('INSTANCE', 'Modal', 'I90:1', { comp: modal2, baseComp: modal1, componentProperties: {}, height: 300, base: { height: 200 }, children: [F('SLOT', 'Body', 'I90:1;s', { children: [item] })] });
  const page = F('INSTANCE', 'Page', '90:1', { comp: comp('pg', 'Page'), componentProperties: {}, children: [modal], overrides: [{ id: 'I90:1', overriddenFields: ['height'] }], dropsOnReset: ['I90:1;s;i'] });
  const screen = F('FRAME', 'Celebrate', '90:0', { fills: [], strokes: [], children: [page] });
  const fig = fileOf(screen), { R } = load(fig);
  const byId = fig.getNodeByIdAsync; fig.getNodeByIdAsync = async (id) => (id === 'm1' ? modal1 : byId.call(fig, id));
  const d = await R.repairScreen(screen, {});
  ok('a Modal swapped between two imports of one component, holding slot content: left, nothing written (a copy changed the screen live, 2026-12-14)', /another import of the same component/.test(d.left || '') && modal.comp === modal2, JSON.stringify(d).slice(0, 300));
}
// …and beside that Modal, a real change elsewhere on the screen (the copy, 2026-12-14: five Modal screens left whole kept
// their icons at a colour no property gives): the swap alone is left and said, the rest written, the content kept
{
  const modal1 = comp('m1', 'Modal'), modal2 = { ...comp('m2', 'Modal'), key: modal1.key };
  const item = F('FRAME', 'Confetti', 'I91:1;s;i', { fills: solid(1), width: 40, height: 20 });
  const modal = F('INSTANCE', 'Modal', 'I91:1', { comp: modal2, baseComp: modal1, componentProperties: {}, children: [F('SLOT', 'Body', 'I91:1;s', { children: [item] })] });
  const title = F('FRAME', 'Title', 'I91:1;t', { fills: solid(1), base: { fills: solid(0) } });
  const page = F('INSTANCE', 'Page', '91:1', { comp: comp('pg', 'Page'), componentProperties: {}, children: [modal, title], overrides: [{ id: 'I91:1;t', overriddenFields: ['fills'] }, { id: 'I91:1;s;i', overriddenFields: ['fills'] }], dropsOnReset: ['I91:1;s;i'] });
  const screen = F('FRAME', 'Celebrate', '91:0', { fills: [], strokes: [], children: [page] });
  const fig = fileOf(screen), { R } = load(fig);
  const byId = fig.getNodeByIdAsync; fig.getNodeByIdAsync = async (id) => (id === 'm1' ? modal1 : byId.call(fig, id));
  const d = await R.repairScreen(screen, {});
  ok('a Modal swap holding slot content beside a real change: the screen is not left whole, the swap alone said', d.dry && !d.left && (d.leftChanges || []).length === 1 && /another import of the same component/.test(d.leftChanges[0].why) && !(d.reverts || []).some((r) => r.field === 'mainComponent') && (d.reverts || []).some((r) => r.field === 'fills'), JSON.stringify(d).slice(0, 400));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash, judged: d.judged });
  ok('…written: the change reverted, the Modal kept on its import, its slot content and its fills as the screen had them', w.written && !w.error && JSON.stringify(title.fills) === JSON.stringify(solid(0)) && modal.comp === modal2 && !item.dead && item.parent && item.parent.id === 'I91:1;s' && JSON.stringify(item.fills) === JSON.stringify(solid(1)) && (w.leftChanges || []).length === 1, JSON.stringify(w).slice(0, 400));
}
// …and a Button swapped by hand beneath that kept Modal, which the reset of the Button takes back (the copy, 2026-12-14:
// the full run stopped on "Button component"): beneath a swap kept, every instance's component and props are put back
// as the screen held them; and a write there that fails is restored and left, never a stop, the run going on
for (const refuse of [false, true]) {
  const modal1 = comp('m1', 'Modal'), modal2 = { ...comp('m2', 'Modal'), key: modal1.key }, b1 = comp('b1', 'Button'), b2 = comp('b2', 'Button / ghost');
  const item = F('FRAME', 'Confetti', 'I94:1;s;i', { fills: solid(1), width: 40, height: 20 });
  const button = F('INSTANCE', 'Button', 'I94:1;b', { comp: b2, baseComp: b1, componentProperties: {}, children: [F('FRAME', 'Glyph', 'I94:1;b;g', { fills: solid(1), base: { fills: solid(0) } })], overrides: [{ id: 'I94:1;b;g', overriddenFields: ['fills'] }] });
  const modal = F('INSTANCE', 'Modal', 'I94:1', { comp: modal2, baseComp: modal1, componentProperties: {}, children: [F('SLOT', 'Body', 'I94:1;s', { children: [item] }), button] });
  const title = F('FRAME', 'Title', 'I94:1;t', { fills: solid(1), base: { fills: solid(0) } });
  const page = F('INSTANCE', 'Page', '94:1', { comp: comp('pg', 'Page'), componentProperties: {}, children: [modal, title], overrides: [{ id: 'I94:1;t', overriddenFields: ['fills'] }, { id: 'I94:1;b', overriddenFields: ['mainComponent'] }], dropsOnReset: ['I94:1;s;i'] });
  const screen = F('FRAME', 'Celebrate', '94:0', { fills: [], strokes: [], children: [page] });
  const fig = fileOf(screen), { R } = load(fig);
  const byId = fig.getNodeByIdAsync; fig.getNodeByIdAsync = async (id) => (id === 'm1' ? modal1 : id === 'b1' ? b1 : id === 'b2' ? b2 : byId.call(fig, id));
  const d = await R.repairScreen(screen, {});
  // (Figma refusing the swap back once, as any call may)
  if (refuse) { const sw = button.swapComponent; let once = true; button.swapComponent = function (m, byReset) { if (once && !byReset) { once = false; throw new Error('refused'); } return sw.call(this, m, byReset); }; }
  const w = d.dry ? await R.repairScreen(screen, { write: true, hash: d.hash, judged: d.judged }) : d;
  const seen = JSON.stringify({ written: w.written, left: w.left, error: w.error, stop: w.stop, restored: w.restored, button: button.comp.id, modal: modal.comp.id });
  const kept = button.comp === b2 && modal.comp === modal2 && !item.dead && JSON.stringify(button.children[0].fills) === JSON.stringify(solid(1));
  if (!refuse) ok('beneath a kept swap, a Button swapped by hand keeps its component and its glyph; the Title beside it is reverted', w.written && !w.error && kept && JSON.stringify(title.fills) === JSON.stringify(solid(0)), seen);
  // (since the judge takes the Button out of the reset set, its own reset judged against the full one, nothing there is
  // swapped back to be refused: either way, never a stop, the kept swap intact)
  else ok('…a write there that fails is restored and left, never a stop', !w.stop && !w.error && kept && (w.written ? JSON.stringify(title.fills) === JSON.stringify(solid(0)) : /kept/.test(w.left || '') && w.restored === true && JSON.stringify(title.fills) === JSON.stringify(solid(1))), seen);
}
// an icon swapped through a Button's prop in the editor, named "settings" by the swap and never listed, which the reset
// takes back to the component's "Icon" while setProperties swaps it again (the copy, 2026-12-14: layer names lost on 120
// screens, figma-fact:editor-swap-name-unlisted): the write puts every instance's name back as the screen showed it
{
  const icon = F('INSTANCE', 'settings', 'I93:1;i', { comp: comp('ic-s', 'settings'), componentProperties: {}, baseName: 'Icon', children: [F('FRAME', 'Glyph', 'I93:1;i;g', { fills: solid(1), base: { fills: solid(0) } })] });
  const button = F('INSTANCE', 'Button', '93:1', { comp: comp('bt', 'Button'), componentProperties: { 'Icon#1': { type: 'INSTANCE_SWAP', value: 'ic-s' } }, defaults: { 'Icon#1': { type: 'INSTANCE_SWAP', value: 'ic-d' } }, children: [icon], overrides: [{ id: 'I93:1;i;g', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Share', '93:0', { fills: [], strokes: [], children: [button] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('a name the editor gave a swapped icon, unlisted, is the screen\'s after the write: "settings", never the component\'s "Icon"', w.written && !w.error && icon.name === 'settings' && JSON.stringify(icon.children[0].fills) === JSON.stringify(solid(0)), JSON.stringify(w).slice(0, 300) + ' name ' + icon.name);
}
// a Toast placed absolute on the screen, its fill an invalid change: the reset takes its layoutPositioning back to the
// component's and its place with it, which setting ABSOLUTE back never returns (the copy, 2026-12-14: 11 Toasts at the
// screen's corner, 8 sticky page headers moved, figma-fact:reset-absolute-loses-place): the write puts x and y back
{
  const toast = F('INSTANCE', 'Toast', '94:1', { comp: comp('ts', 'Toast'), componentProperties: {}, layoutPositioning: 'ABSOLUTE', x: 746, y: 1033,
    base: { layoutPositioning: 'AUTO', x: 0, y: 0 }, alsoReset: [['94:1', 'x'], ['94:1', 'y']],
    children: [F('FRAME', 'Box', 'I94:1;b', { fills: solid(1), base: { fills: solid(0) } })], overrides: [{ id: '94:1', overriddenFields: ['layoutPositioning'] }, { id: 'I94:1;b', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Deleted', '94:0', { fills: [], strokes: [], children: [toast] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('a layer placed absolute keeps its place through the write: x and y as the screen had them, its fill reverted', w.written && !w.error && toast.layoutPositioning === 'ABSOLUTE' && toast.x === 746 && toast.y === 1033 && JSON.stringify(toast.children[0].fills) === JSON.stringify(solid(0)), JSON.stringify(w).slice(0, 300) + ' at ' + toast.x + ',' + toast.y);
}
// …and one whose parent the write resizes (the review of 1.13.13, Low; probed live 2026-12-14,
// figma-fact:resize-moves-absolute-by-constraint): a Badge the component pins right, its absolute listed though the same,
// in a Panel widened by hand to 320, which moved it to 280; the reset gives the Panel back its 200 and loses the
// Badge's place, so it is placed as Figma's resize places it, at 160, never off the edge
{
  const badge = F('FRAME', 'Badge', 'I120:1;p;b', { layoutPositioning: 'ABSOLUTE', x: 280, y: 4, width: 32, height: 16, constraints: { horizontal: 'MAX', vertical: 'MIN' },
    base: { layoutPositioning: 'ABSOLUTE', x: 0, y: 0 } });
  const panel = F('FRAME', 'Panel', 'I120:1;p', { width: 320, height: 40, base: { width: 200 }, resize(w, h) { this.width = w; this.height = h; }, children: [badge] });
  const card = F('INSTANCE', 'Card', '120:1', { comp: comp('c120', 'Card'), componentProperties: {}, children: [panel], alsoReset: [['I120:1;p;b', 'x'], ['I120:1;p;b', 'y']],
    overrides: [{ id: 'I120:1;p', overriddenFields: ['width'] }, { id: 'I120:1;p;b', overriddenFields: ['layoutPositioning'] }] });
  const screen = F('FRAME', 'Pinned', '120:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('a place held in a parent the write resizes moves by its constraint: the Panel back to 200, the Badge pinned right at 160', w.written && !w.error && panel.width === 200 && badge.layoutPositioning === 'ABSOLUTE' && badge.x === 160 && badge.y === 4, JSON.stringify(w).slice(0, 400) + ' panel ' + panel.width + ' badge ' + badge.x + ',' + badge.y);
}
// Figma refusing a layer inside an instance by id (figma-fact:node-by-id-sublayer-refused, the copy 2026-12-14): the
// write finds every layer of its screen by a walk, so it writes and reads back as before
{
  const toast = F('INSTANCE', 'Toast', '95:1', { comp: comp('ts2', 'Toast'), componentProperties: {},
    children: [F('FRAME', 'Box', 'I95:1;b', { fills: solid(1), base: { fills: solid(0) } })], overrides: [{ id: 'I95:1;b', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Refused', '95:0', { fills: [], strokes: [], children: [toast] });
  const fig = fileOf(screen), { R } = load(fig), get = fig.getNodeByIdAsync;
  fig.getNodeByIdAsync = (id) => (String(id).startsWith('I') ? Promise.reject(new Error('Unable to establish connection to Figma after 10 seconds.')) : get(id));
  const w = await writeOf(R, screen);
  ok('a layer Figma refuses by id is still written and read back: found by the walk of its screen', w.written && !w.error && JSON.stringify(toast.children[0].fills) === JSON.stringify(solid(0)), JSON.stringify(w).slice(0, 300));
}
// a change listed twice, by a Chip in the reset set and by the Sidebar around it, left out for its slot content: the
// Chip's reset clears only its own list, so the change is set alone, predicted so in the dry run (review of f3c11b2d)
{
  const item = F('FRAME', 'Plain item', 'I92:1;m;s;i', { fills: [] });
  const menu = F('INSTANCE', 'Context menu', 'I92:1;m', { comp: comp('cx92', 'Context menu'), componentProperties: {}, children: [F('SLOT', 'Actions slot', 'I92:1;m;s', { children: [item] })] });
  const glyph = F('FRAME', 'Glyph', 'I92:1;c;g', { fills: solid(1), base: { fills: solid(0) } });
  const chip = F('INSTANCE', 'Chip', 'I92:1;c', { comp: comp('ch92', 'Chip'), componentProperties: {}, children: [glyph], overrides: [{ id: 'I92:1;c;g', overriddenFields: ['fills'] }] });
  const side = F('INSTANCE', 'Sidebar', '92:1', { comp: comp('sb92', 'Sidebar'), componentProperties: {}, children: [chip, menu], overrides: [{ id: 'I92:1;c;g', overriddenFields: ['fills'] }], dropsOnReset: ['I92:1;m;s;i'] });
  const screen = F('FRAME', 'Account menu', '92:0', { fills: [], strokes: [], children: [side] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  ok('a change two lists hold, one never reset: predicted set alone, never counted reached by the other\'s reset', d.dry && d.alonePredicted === 1 && d.keptListed === 1, JSON.stringify({ ...d, reverts: undefined, judged: undefined }).slice(0, 300));
}
// a card whose width's variable the screen unbound (its own) and whose padding's was rebound by hand (a change): the
// write reverts the padding alone and keeps the width unbound (whole-branch review, walk #6)
{
  const al = (id) => ({ type: 'VARIABLE_ALIAS', id });
  const card = F('INSTANCE', 'Card', '93:1', { comp: comp('cm93', 'Card'), componentProperties: {}, width: 320, height: 40, resize(w, h) { this.width = w; this.height = h; },
    boundVariables: { paddingLeft: al('vP2') }, base: { boundVariables: { width: al('vW'), paddingLeft: al('vP1') } }, children: [],
    overrides: [{ id: '93:1', overriddenFields: ['boundVariables'] }] });
  const screen = F('FRAME', 'Grid', '93:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  const bv = card.boundVariables || {};
  ok('a binding half the screen\'s own: the padding\'s variable reverted, the width left unbound', w.written && !w.error && !bv.width && bv.paddingLeft && bv.paddingLeft.id === 'vP1', JSON.stringify({ ...w, reverts: undefined, judged: undefined }).slice(0, 400) + ' ' + JSON.stringify(bv));
}
// a reset that drops a layer the dry run did not see dropped, its id throwing when read (review of 40b200c7, High): the
// walk passes over it: the read back names the loss, the restore brings back all it can (the width, the label), says the
// dropped layer is not back and stops the run, its snapshot kept
{
  const card = F('INSTANCE', 'Card', '96:1', { comp: comp('cm96', 'Card'), width: 320, height: 40, base: { width: 200 }, resize(w, h) { this.width = w; this.height = h; },
    componentProperties: { 'Label#1': { type: 'TEXT', value: 'Go' } }, defaults: { 'Label#1': { type: 'TEXT', value: 'Label' } },
    children: [F('FRAME', 'Title', 'I96:1;t', { fills: solid(1), base: { fills: solid(0) } }), F('FRAME', 'Panel', 'I96:1;p', { fills: solid(0), base: { fills: solid(0) } })],
    overrides: [{ id: 'I96:1;t', overriddenFields: ['fills'] }, { id: 'I96:1;p', overriddenFields: ['fills'] }, { id: '96:1', overriddenFields: ['width'] }] });
  const screen = F('FRAME', 'Home', '96:0', { fills: [], strokes: [], children: [card] });
  const fig = fileOf(screen), { R } = load(fig);
  const dry = await R.repairScreen(screen, {});
  card.dropsOnReset = ['I96:1;p'];
  let w; try { w = await R.repairScreen(screen, { write: true, hash: dry.hash, judged: dry.judged }); } catch (e) { w = { threw: String(e) }; }
  ok('a layer the reset drops unforeseen never blinds the walk: named, the card\'s width and label back, the run stopped with its snapshot', !w.threw && /I96:1;p is gone/.test(w.error || '') && w.restored === false && w.stop && card.width === 320 && card.componentProperties['Label#1'].value === 'Go' && keptOf(fig, screen) !== '', JSON.stringify({ ...w, reverts: undefined, judged: undefined }).slice(0, 500) + ' width ' + card.width + ' kept ' + keptOf(fig, screen).length);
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
  ok('H1: content the reset replaces with the slot\'s default, at the same place, is known by its id: kept, the title set alone', d.dry && d.alonePredicted === 1 && d.kept[0] === 'My panel', JSON.stringify(d));
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('H1: …written without a reset: the frame still in its slot, the title reverted', w.written && !side.resets && slot.children[0] === item && side.children[0].fills[0].color.r === 0, JSON.stringify(w));
  ok('…a screen beside slot content says its stale touches kept, never counts them cleared', d.stale === 0 && typeof d.keptListed === 'number' && R.distinct([d]).counts.stale === 0, JSON.stringify(d));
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
  ok('M2: …the full write reverts the swap, the Dot keeps the icon\'s props (none set from the Badge), and the read back holds', d.alonePredicted === 0 && w.written && av.comp === icon && av.children[0].name === 'Dot' && av.children[0].componentProperties.Size.value === 'sm', JSON.stringify(w));
}
{
  // M3 (as the second review found and a live probe settled): beside dropped content, a swap set alone, its own name,
  // size and props kept as the judge keeps them. (Rewritten for the one rule: the Avatar holds no slot content, so it
  // is reset too, its props set back after; here the screen's own reset leaves the swap, as Figma's may where the swap
  // is the Sidebar's listing, so the swap is set alone)
  const icon = comp('ic', 'user-round'), avatar = comp('av', 'Avatar');
  const item = F('FRAME', 'Plain item', 'I86:1;m;s;i', { fills: [] });
  const menu = F('INSTANCE', 'Context menu', 'I86:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [F('SLOT', 'Actions slot', 'I86:1;m;s', { children: [item] })] });
  const av = F('INSTANCE', 'Owner photo', 'I86:1;a', { comp: avatar, width: 48, componentProperties: { 'Label#1': { type: 'TEXT', value: 'JC' } }, base: { name: 'Avatar', width: 24 }, children: [] });
  const side = F('INSTANCE', 'Sidebar', '86:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [av, menu], overrides: [{ id: 'I86:1;a', overriddenFields: ['name', 'width'] }], dropsOnReset: ['I86:1;m;s;i'] });
  const screen = F('FRAME', 'Account', '86:0', { fills: [], strokes: [], children: [side] });
  screen.cloneHook = (c) => { c.children[0].children[0].baseComp = icon; };
  const fig = fileOf(screen); fig.getNodeByIdAsync = ((get) => async (id) => (id === icon.id ? icon : get(id)))(fig.getNodeByIdAsync);
  const { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('M3: a swap set alone keeps the screen\'s own name and size and its props, as the judge does', d.alonePredicted === 1 && w.written && w.alone === 1 && av.comp === icon && av.name === 'Owner photo' && av.width === 48 && av.componentProperties['Label#1'].value === 'JC', JSON.stringify({ d, w, name: av.name, width: av.width, resets: av.resets }));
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
    // (the swap left by the screen's own reset, as Figma's may leave it where the Sidebar lists it: set alone)
    const av = F('INSTANCE', 'Owner photo', `I${id}:1;a`, { comp: avatar, base: { name: 'Avatar' }, componentProperties: {}, children: avatar.kids(`I${id}:1;a`) });
    const side = F('INSTANCE', 'Sidebar', `${id}:1`, { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [av, menu], overrides: [{ id: `I${id}:1;a`, overriddenFields: ['name'] }], dropsOnReset: [`I${id}:1;m;s;i`] });
    const screen = F('FRAME', 'Account', `${id}:0`, { fills: [], strokes: [], children: [side] });
    screen.cloneHook = (c) => { c.children[0].children[0].baseComp = icon; };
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
  // (rewritten for the one rule: every field the plan keeps is put back after the swaps, so one a swap drops comes back)
  ok('…a field the screen keeps that the swap drops (its name) is put back after the swap, and the swap holds', wb.written && wb.alone === 1 && b.av.comp === b.icon && b.av.name === 'Owner photo', JSON.stringify({ wb, name: b.av.name }));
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
  // (rewritten for the one rule: the Sidebar holds the screen's slot content, so it is never reset on the screen)
  ok('H2: a component whose own reset would drop slot content its clone kept is never reset: the content stays, the title set alone', w.written && w.alone === 1 && !side.resets && slot.children[0] === item && side.children[0].fills[0].color.r === 0, JSON.stringify(w));
}
{
  // H2: a reset that takes a slotted layer away all the same (a Badge's, holding none of it: a stand-in for a loss
  // never met live) fails the identity check; the restore cannot bring the layer back, so it says not restored
  const item = F('FRAME', 'My panel', 'I76:1;m;s;i', { fills: [] });
  const slot = F('SLOT', 'Actions slot', 'I76:1;m;s', { children: [item] });
  const menu = F('INSTANCE', 'Context menu', 'I76:1;m', { comp: comp('cx', 'Context menu'), componentProperties: {}, children: [slot] });
  const side = F('INSTANCE', 'Sidebar', '76:1', { comp: comp('sb', 'Sidebar'), componentProperties: {}, children: [F('FRAME', 'Title', 'I76:1;t', { fills: solid(1), base: { fills: solid(0) } }), menu], overrides: [{ id: 'I76:1;t', overriddenFields: ['fills'] }] });
  const badge = F('INSTANCE', 'Badge', '76:2', { comp: comp('bd', 'Badge'), componentProperties: {}, children: [F('FRAME', 'Dot', 'I76:2;d', { fills: solid(1), base: { fills: solid(0) } })], overrides: [{ id: 'I76:2;d', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Account menu', '76:0', { fills: [], strokes: [], children: [side, badge] });
  const fig = fileOf(screen), { R } = load(fig);
  const d = await R.repairScreen(screen, {});
  const reset = badge.removeOverrides; badge.removeOverrides = function () { reset.call(this); slot.children = []; };
  const w = await R.repairScreen(screen, { write: true, hash: d.hash });
  ok('H2: a write whose reset takes a slotted layer away stops, and its restore, missing the layer, says not restored: its snapshot kept', w.stop && /My panel/.test(w.error || '') && w.restored === false && keptOf(fig, screen) !== '', JSON.stringify(w));
  const again = await R.repairScreen(screen, {});
  ok('M1: a dry run with a snapshot pending writes nothing and says so', /interrupted: its snapshot is kept/.test(again.left || '') && keptOf(fig, screen) !== '', JSON.stringify(again));
}
// the write takes the dry run's judgement and never judges again (the review of 2026-12-13: a write judging again ran
// past its call's time on large screens); a screen changed since the dry run is left for a new one
{
  const { screen } = cardScreen('79');
  const fig = fileOf(screen), { R, W } = load(fig);
  const d = await R.repairScreen(screen, {});
  const j = JSON.parse(JSON.stringify(d.judged));
  let judges = 0; const judge = W.judgeScreen; W.judgeScreen = async (...a) => { judges++; return judge(...a); };
  const w = await R.repairScreen(screen, { write: true, hash: d.hash, judged: j });
  W.judgeScreen = judge;
  ok('the write takes the dry run\'s judgement: written, judged none again', w.written && judges === 0, JSON.stringify({ w, judges }).slice(0, 300));
  const s2 = cardScreen('80'), fig2 = fileOf(s2.screen), L2 = load(fig2);
  const d2 = await L2.R.repairScreen(s2.screen, {});
  s2.card.children[0].fills = [{ type: 'SOLID', visible: true, opacity: 1, color: { r: 0.5, g: 0.5, b: 0.5 } }];
  const w2 = await L2.R.repairScreen(s2.screen, { write: true, hash: d2.hash, judged: JSON.parse(JSON.stringify(d2.judged)) });
  ok('…a screen changed since the dry run is left, nothing written', !w2.written && /changed since the dry run/.test(w2.left || ''), JSON.stringify(w2).slice(0, 300));
  // (a change the dry run never listed: the card resized after it, its size listed now; the reset would take it unread)
  const s3 = cardScreen('78'), fig3 = fileOf(s3.screen), L3 = load(fig3);
  const d3 = await L3.R.repairScreen(s3.screen, {});
  s3.card.overrides = [...s3.card.overrides, { id: s3.card.children[0].id, overriddenFields: ['opacity'] }]; s3.card.children[0].opacity = 0.5;
  const w3 = await L3.R.repairScreen(s3.screen, { write: true, hash: d3.hash, judged: JSON.parse(JSON.stringify(d3.judged)) });
  ok('…a change listed only after the dry run leaves the screen, never reset unread', !w3.written && /newly listed/.test(w3.left || '') && s3.card.children[0].opacity === 0.5, JSON.stringify(w3).slice(0, 300));
}
// a snapshot over Figma's 100 kB an entry (the copy, 2026-12-13: 72 screens refused): kept in parts, cleared after
{
  const { screen, card } = cardScreen('81');
  const panel = card.children[1];
  panel.name = 'P'.repeat(150000); panel.base = { ...panel.base, name: 'Panel' };
  card.overrides.push({ id: panel.id, overriddenFields: ['name'] });
  const fig = fileOf(screen), { R } = load(fig);
  const parts = []; const set = fig.root.setSharedPluginData; fig.root.setSharedPluginData = (ns, k, val) => { if (val && k.includes('#')) parts.push(k); set(ns, k, val); };
  const w = await writeOf(R, screen);
  ok('a snapshot over 100 kB is kept in parts and the screen written', w.written && parts.length >= 4 && keptOf(fig, screen) === '' && fig.root.getSharedPluginData('screens_repair', screen.id + '#0') === '', JSON.stringify({ w, parts }).slice(0, 300));
}
// an instance whose reset alone gives a value the full reset does not (the copy, 2026-12-14: a menu item placed in a
// slot, reset without its menu, took Icon/strong where its component gives Icon/medium): taken out of the reset set,
// never reset, the icon left as the component gives it
{
  const icon = F('FRAME', 'Icon', 'I91:1;s;i;c', { fills: solid(0.3), base: { fills: solid(0.3) } });
  const item = F('INSTANCE', 'Menu item', 'I91:1;s;i', { comp: comp('mi', 'Menu item'), componentProperties: {}, children: [icon], overrides: [{ id: 'I91:1;s;i;c', overriddenFields: ['fills'] }] });
  const menu = F('INSTANCE', 'Menu', '91:1', { comp: comp('mn', 'Menu'), componentProperties: {}, children: [F('SLOT', 'Items', 'I91:1;s', { children: [item] })], overrides: [{ id: 'I91:1;s;i;c', overriddenFields: ['fills'] }] });
  const screen = F('FRAME', 'Filter', '91:0', { fills: [], strokes: [], children: [menu] });
  const strong = (x) => { const r0 = x.removeOverrides; x.removeOverrides = function () { r0.call(this); this.children[0].fills = solid(0.1); }; };
  screen.cloneHook = (c) => strong(c.findOne((n) => n.name === 'Menu item'));
  const fig = fileOf(screen), { R } = load(fig);
  strong(item);
  const w = await writeOf(R, screen);
  ok('an instance whose lone reset gives another value than the full reset is never reset: the icon keeps its colour', !item.resets && icon.fills[0].color.r === 0.3, JSON.stringify({ w: { written: w.written, left: w.left, error: w.error }, resets: item.resets, r: icon.fills[0].color.r }));
}
// a field no setter takes (a text's openTypeFeatures): written when the write leaves it as it is, left when it would change it
{
  for (const [same, id] of [[true, '77'], [false, '78']]) {
    const { screen, card } = cardScreen(id);
    const title = card.children[0];
    title.openTypeFeatures = { TNUM: true };
    Object.assign(title, { base: { ...title.base, openTypeFeatures: same ? { TNUM: true } : {} } });
    card.overrides.push({ id: title.id, overriddenFields: ['openTypeFeatures'] });
    const fig = fileOf(screen), { R } = load(fig);
    const w = await writeOf(R, screen);
    ok(same ? 'an unchanged openTypeFeatures, which no setter takes, does not leave its screen' : 'an openTypeFeatures the write would change leaves its screen', same ? !!w.written : /openTypeFeatures cannot be set back/.test(w.left || ''), JSON.stringify(w).slice(0, 300));
  }
}
// a note read back with both labels, which Figma refuses to take as read (the copy, 2026-12-13): put back with one
{
  const { screen, card } = cardScreen('76');
  const panel = card.children[1];
  panel.annotations = [{ label: 'Spec', labelMarkdown: 'Spec', categoryId: 'c1' }];
  Object.assign(panel, { base: { ...panel.base, annotations: [] } });
  card.overrides.push({ id: panel.id, overriddenFields: ['annotations'] });
  const fig = fileOf(screen), { R } = load(fig);
  const w = await writeOf(R, screen);
  ok('a Dev Mode note, read with both labels, is put back with one, as Figma takes it', w.written && (panel.annotations[0] || {}).labelMarkdown === 'Spec', JSON.stringify(w));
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
  const get = card.getMainComponentAsync;
  // (the call ends there: Figma dropped the plugin, so nothing after the reset runs)
  card.getMainComponentAsync = function () { return card.resets ? new Promise(() => {}) : get.call(this); };
  const hash = await approve(R, screen);
  const dropped = await Promise.race([R.repairScreen(screen, { write: true, hash }).then(() => 'finished'), new Promise((r) => setTimeout(() => r('the call dropped'), 50))]);
  ok('a drop mid-write leaves the snapshot on the file\'s root, keyed by the screen, never on the screen', dropped === 'the call dropped' && keptOf(fig, screen) !== '' && !screen.pluginData && card.children[0].fills[0].color.r === 0, String(dropped));
  card.getMainComponentAsync = get;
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
    // (report 26562d0e: one component page makes the file a library, and a run that repaired nothing said nothing)
    const parts = { type: 'PAGE', name: 'Parts', id: 'PP', children: [{ type: 'COMPONENT', name: 'Chip', id: 'PC', children: [] }] }, kids = fig.root.children;
    fig.root.children = [...kids, parts];
    const mixed = await new AF('figma', repairScript({ exempt: ['Cover'] }))(fig); fig.root.children = kids;
    ok('a file read as a library: no screen repaired, and the run says why; any other says nothing', !mixed.rows.length && /page "Parts"/.test(mixed.notRead) && !('notRead' in dry), JSON.stringify(mixed));
    ok('the session\'s dry run judges every screen and counts the same revert on copied screens once', dry.rows.length === 2 && dry.distinct.counts.reverted === 1 && dry.distinct.reverted[0].instances === 2 && !a.card.resets, JSON.stringify(dry.distinct));
    a.card.refuseSet = true; a.screen.cloneHook = (c) => { delete c.children[0].refuseSet; };
    const approved = Object.fromEntries(dry.rows.map((r) => [r.id, { hash: r.hash, judged: r.judged }]));
    const wrote = await new AF('figma', repairScript({ exempt: ['Cover'], write: true, approved }))(fig);
    ok('…a write whose read back fails is restored and stops the run: the next screen is never written', wrote.stopped && wrote.rows.length === 1 && wrote.rows[0].restored && !b.card.resets && a.card.children[0].fills[0].color.r === 1, JSON.stringify(wrote));
  } finally { globalThis.figma = prev; }
}
// (findings that read no screen are no clean file: the repair says why, whichever way it runs)
{
  const os = await import('node:os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-repair-')), f = path.join(dir, 'f.json');
  fs.writeFileSync(f, JSON.stringify({ audited: [], screens: 0, notRead: 'no screen was read: the file is taken as a library, because its page "Parts" holds components' }));
  const r = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/session.mjs', import.meta.url)), '--findings', f, '--file', 'F'], { encoding: 'utf8' });
  // (some screens read: the repair goes on with them, and says which the audit left out)
  fs.writeFileSync(f, JSON.stringify({ audited: [{ id: '1:1', candidates: [] }], screens: 1, notRead: '1 of 2 screens were not read (2:2): gone' }));
  const some = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/session.mjs', import.meta.url)), '--findings', f], { encoding: 'utf8' });
  ok('findings that left a screen out are repaired, saying which', some.status === 0 && /1 of 2 screens were not read \(2:2\)/.test(some.stderr) && /"1:1"/.test(some.stdout), some.stderr);
  // (the audit after a write that read nothing counts no change: a failed run, never "9 → 0")
  const before = { audited: [], distinct: { changes: [], counts: { changeInstances: 9 } } }, clean = { distinct: { changes: [], counts: { changeInstances: 0 } } };
  const blind = summaryOf([], compareAudits(before, { ...clean, notRead: 'no screen was read: …' })), seen = summaryOf([], compareAudits(before, clean));
  ok('--go: an audit after the write that left a screen out fails the run and is in its summary; a whole one passes', runFailed(blind) && /no screen was read/.test(blind.notRead) && !runFailed(seen) && !('notRead' in seen), JSON.stringify(blind));
  fs.rmSync(dir, { recursive: true, force: true });
  ok('findings that read no screen are refused, saying why', r.status === 2 && /nothing to repair.*page "Parts"/.test(r.stderr), r.stderr);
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
// the whole-work review of 2026-12-22: what a run leaves out is in its result, and no flag is passed over
{
  const os = await import('node:os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-repair-')), at = (name, x) => { const f = path.join(dir, name); fs.writeFileSync(f, JSON.stringify(x)); return f; };
  // (what Figma says of the file a write names: a stand-in's answer, a file of its own)
  const net = path.join(dir, 'net.mjs'); fs.writeFileSync(net, "globalThis.fetch = async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => ({ document: {}, versions: [], meta: { components: [], styles: [], variables: {}, variableCollections: {} } }) });");
  const cli = (...args) => spawnSync(process.execPath, ['--import', net, fileURLToPath(new URL('../scripts/session.mjs', import.meta.url)), ...args], { encoding: 'utf8', env: { ...process.env, FIGMA_TOKEN: 'none' } });
  const audit = at('audit.json', { audited: [{ id: '1:1', candidates: [] }], screenIds: ['1:1', '1:2'], screens: 2 }), old = at('old.json', { audited: [{ id: '1:1', candidates: [] }], screens: 2 });
  const tokens = at('tokens.json', { collections: { C: { modes: ['M'], values: { M: { 'Space/2': 8 } }, keys: { 'Space/2': 'k1' } } } }), bare = at('bare.json', {}), dry = at('dry.json', [{ file: 'OTHER', rows: [{ id: '1:1', hash: 'h' }] }]);
  const empty = path.join(dir, 'empty.json'); fs.writeFileSync(empty, '');
  const refused = [[['--selection', '--findings', audit], /--selection prints/], [['--relink', tokens, '--findings', audit, '--go'], /no --go/], [['--library', 'L', '--findings', audit], /goes with --relink/], [['--findings', audit, '--screen', '9:9'], /not among the screens/],
    [['--findings', audit, '--file', 'F', '--write', '--approved', dry], /dry run of another file \(OTHER\)/], [['--relink', bare, '--findings', audit], /hold no variable or text style/], [['--relink', tokens, '--to-library', 'L', '--findings', old], /names every screen it read/],
    ...['--approved', '--picks', '--relink', '--findings'].map((flag) => [[flag, empty], new RegExp(`${flag}: .*not a JSON file`)])]
    .filter(([args, why]) => { const r = cli(...args); return r.status !== 2 || !why.test(r.stderr); });
  ok('a flag the run would pass over, another file\'s approval, tokens with no key and a move from an older audit are each refused, saying why', !refused.length, JSON.stringify(refused.map((r) => String(r[1]))));
  ok('a move names every screen the audit read, one with no finding too', JSON.stringify(Object.keys(moveRules(JSON.parse(fs.readFileSync(audit, 'utf8'))))) === '["1:1","1:2"]');
  const gaps = gapsOf({ failed: [{ id: '3:3', screen: 'Pay', why: 'late' }], notRead: 'one left out' }, [{ kind: 'styles', why: '500' }]);
  ok('an approval holds for its own file, every batch naming it', /another file/.test(notFor([{ file: 'A' }], 'B')) && !notFor([{ file: 'A' }], 'A') && /does not say which file/.test(notFor([{ file: 'B' }, { rows: [] }], 'B')));
  const halted = { audited: [{ id: '1:1' }], overrides: { stopped: 'out of time' } };
  ok('an audit that stopped before its end left screens out: said in the result, and it fails a --go', /stopped before its end: out of time/.test(gapsOf(halted).notRead) && runFailed(summaryOf([], compareAudits({}, halted))), JSON.stringify(gapsOf(halted)));
  const half = at('half.json', { ...halted, screenIds: ['1:1', '1:2'] }), mine = at('mine.json', [{ file: 'OTHER', rows: [{ id: '1:1', hash: 'h' }] }]), said = cli('--findings', half), held = cli('--findings', audit, '--screen', '1:1', '--write', '--approved', mine);
  ok('…and the printed script carries it', said.status === 0 && /stopped before its end/.test(said.stdout) && /stopped before its end/.test(said.stderr), said.stderr);
  ok('a printed write refuses any file but the one its go was given on', held.status === 0 && /figma\.fileKey !== "OTHER"/.test(held.stdout), held.stderr);
  ok('…and saves a version before it touches a screen; a printed dry run saves none', held.stdout.indexOf('saveVersionHistoryAsync("Screens repair: before the write")') > 0 && held.stdout.indexOf('saveVersionHistoryAsync') < held.stdout.indexOf('await R.repairScreen(') && !/saveVersionHistoryAsync/.test(said.stdout), held.stdout.slice(0, 300));
  const more = [[['--selection', '--screen', '1:1'], /give no --screen/], [['--relink', tokens, '--findings', audit, '--exempt', 'Cover'], /--exempt chooses/], [['--screen', '1:1', '--exempt', 'Cover'], /--exempt chooses/], [['--findings', audit, '--exempt', 'Cover'], /--exempt chooses/],
    [['--findings', audit, '--approved', mine], /--approved goes with --write/], [['--relink', tokens, '--to-library', 'L', '--findings', half], /ran to its end/]].filter(([args, why]) => { const r = cli(...args); return r.status !== 2 || !why.test(r.stderr); });
  ok('a flag that would do nothing beside another is refused, and so is a move from an audit that stopped', !more.length, JSON.stringify(more.map((r) => String(r[1]))));
  {
    const a = cardScreen('105'), fig = fileOf(a.screen), AF = Object.getPrototypeOf(async function () {}).constructor, prev = globalThis.figma, page = fig.root.children.find((p) => p.children.includes(a.screen)); globalThis.figma = fig; fig.fileKey = 'F1';
    try {
      const r = await new AF('figma', repairScript({ only: [a.screen.id], gaps }))(fig), no = await new AF('figma', repairScript({ only: [a.screen.id], file: 'F2' }))(fig).then(() => '', (e) => e.message);
      ok('a printed run names its file and what the audit left out', r.file === 'F1' && r.notRead === 'one left out' && r.rows.length === 2 && r.rows[1].id === '3:3', JSON.stringify(r).slice(0, 400));
      ok('…and one whose go was given on another file writes nothing', /another file \(F2\)/.test(no), no);
      fig.currentPage = page; page.selection = [a.screen];
      const s = await new AF('figma', repairScript({ selection: true, exempt: [page.name] }))(fig);
      ok('a selected screen on a page the run does not read is said, never passed over', s.dropped && s.dropped.length === 1, JSON.stringify(s).slice(0, 400));
    } finally { globalThis.figma = prev; }
  }
  ok('what the audit could not judge or read, and a kind of key not read, are in the result', gaps.rows[0].id === '3:3' && /could not judge.*late/.test(gaps.rows[0].left.why) && gaps.notRead === 'one left out' && gaps.unread.length === 1 && gapsOf({ audited: [] }) === null, JSON.stringify(gaps));
  const whole = compareAudits({}, {}), s = summaryOf([{ rows: [{ id: 'a', written: true }] }], whole, [{ id: 'a', dry: true, hash: 'h' }, { id: 'b', error: 'boom' }, { id: 'c', left: 'too large' }]);
  ok('--go counts the screens its dry run left or failed on, and fails on an error there', s.left === 1 && s.errors === 1 && runFailed(s) && s.why.boom === 1, JSON.stringify(s));
  ok('…and on an audit before it that left a screen out', runFailed(summaryOf([], compareAudits({ notRead: 'x' }, {}))));
  fs.rmSync(dir, { recursive: true, force: true });
}

// a write run saves one version in the file's history before its first write (the review of 2026-12-13), and a run
// taken up where it stopped saves none again
{
  const os = await import('node:os');
  const a = cardScreen('105');
  const fig = fileOf(a.screen);
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const prev = globalThis.figma; globalThis.figma = fig;
  const state = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'screens-repair-')), 's.json');
  // (what another write left there, stopped: this one is its own, so it saves its own version)
  fs.writeFileSync(state, JSON.stringify({ id: 'another run', results: [{ rows: [] }] }));
  const dry = await new AF('figma', repairScript({ exempt: ['Cover'] }))(fig);
  const approved = Object.fromEntries(dry.rows.map((r) => [r.id, { hash: r.hash, judged: r.judged }]));
  try { await repairBatches({ svc: null, fileKey: 'F', screens: ['105:0'], state, write: true, approved, exec: async (svc, key, code) => new AF('figma', code)(fig), say: () => {} }); }
  finally { globalThis.figma = prev; }
  ok('a write run saves one version before its first write, whatever another run left, and writes', fig.versions.length === 1 && /before the write/.test(fig.versions[0]) && a.card.resets, JSON.stringify(fig.versions));
  const ran = [], said = await repairBatches({ svc: null, fileKey: 'F', screens: ['105:0'], state: `${state}.unnamed`, write: true, approved, exec: async (svc, key, code) => { ran.push(code); return null; }, say: () => {} }).then(() => '', (e) => e.message);
  ok('…and where Figma names no version the write is refused, no screen touched', ran.length === 1 && /saveVersionHistoryAsync/.test(ran[0]) && /named no version when asked to save one of F, .*nothing was written/.test(said), JSON.stringify([ran.length, said]));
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
  // (rewritten for 1.11.0, L2: the swap the reset left is set alone, and its failure leaves the screen by hand, never stops)
  ok('M6: a swap is held to its component\'s id: another component of the same name is set alone, its failure leaves the screen restored, the run going on', !r.stop && /mainComponent/.test(r.left || '') && r.restored && icon.comp === close, JSON.stringify(r));
}
// --go's own check: the audit after the write against the audit before; a change only the audit after reports is one the
// write introduced (the copy, 2026-12-14: icons taken from medium to strong)
// --go writes each screen its dry run passed, and restores each a write left interrupted (the copy, 2026-12-14: a write
// cut by Figma's connection left a screen half written, which the dry run only named)
{
  const { screen } = cardScreen('96'); const fig = fileOf(screen), { R } = load(fig);
  fig.root.setSharedPluginData('screens_repair', screen.id, JSON.stringify({ instances: [], fields: [] }));
  const dry = await R.repairScreen(screen, {});
  const { ids, plan } = writeList([{ id: '1:1', hash: 'h', dry: true }, dry, { id: '1:3', left: 'over its call\'s time' }]);
  ok('--go writes the screens its dry run passed and restores the one a write left interrupted, never the rest', JSON.stringify(ids) === JSON.stringify(['1:1', screen.id]) && Object.keys(plan).join() === '1:1', JSON.stringify({ ids, dry: dry.left }));
}
{
  const ch = (to) => ({ component: 'Menu item', layer: 'Icon', field: 'fills', from: 'medium', to });
  const c = compareAudits({ distinct: { counts: { changeInstances: 9 }, changes: [ch('strong')] } }, { distinct: { counts: { changeInstances: 2 }, changes: [ch('strong'), { ...ch('medium'), from: 'strong' }] } });
  const blind = compareAudits({ failed: [], distinct: { changes: [] } }, { failed: [{ screen: 'A' }, { screen: 'B' }], distinct: { changes: [] } });
  ok('--go counts the screens the audit after could not judge: a blind check is never a clean one', blind.notJudged[0] === 0 && blind.notJudged[1] === 2, JSON.stringify(blind));
  ok('--go names a change the write introduced, never one the audit before had', c.introduced.length === 1 && c.introduced[0].from === 'strong' && c.before.changeInstances === 9 && c.after.changeInstances === 2, JSON.stringify(c));
}
console.log(`pass — ${n} of ${n} assertions`);
