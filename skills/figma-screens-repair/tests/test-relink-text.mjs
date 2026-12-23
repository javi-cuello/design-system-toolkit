// Step 2's text relinks (scripts/relink-text.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the audit's own
// finder: a text with no style is given the one library style whose every property is its own, never a guess.
//   node skills/figma-screens-repair/tests/test-relink-text.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import { offersOf } from '../scripts/offers.mjs';
import { TEXT_BINDABLE } from '../../../tools/shared/overrides.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const src = fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink-text.js'), 'utf8');
const RELINK = new Function(fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink-book.js'), 'utf8'))();
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const F = FAKE.L;

// (a live text style, as an import returns it: every property a TextStyle sets)
const live = (key, o = {}) => ({ id: 'S:' + key, key, fontName: { family: 'Inter', style: 'Semi Bold' }, fontSize: 16, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 0 },
  paragraphSpacing: 0, paragraphIndent: 0, listSpacing: 0, hangingPunctuation: false, hangingList: false, leadingTrim: 'NONE', textCase: 'ORIGINAL', textDecoration: 'NONE', textWrapStyle: 'AUTO', ...o });
// (the same style as the stored snapshot holds it: only what narrows)
const snap = (name, key) => ({ name, key, family: 'Inter', weight: 'Semi Bold', size: 16, lineHeight: 24, letterSpacing: 0, authored: { lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 0 } } });

const textOf = (id = '1:2', o = {}) => {
  const t = F('TEXT', 'Title', id, { characters: 'Hello', width: 80, height: 24, textStyleId: '', fills: [{ type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 } }], ...live('x', { id: undefined, key: undefined }), ...o });
  delete t.key; delete t.id2;
  t.id = id;
  // (as Figma, read live 2026-12-22: a style puts its own bindings in place of the type fields', taken off it leaves them
  // behind, and a write to a text whose font is not loaded throws)
  t.setTextStyleIdAsync = async (sid) => {
    if (!globalThis.figma.loaded.includes(t.fontName.family + ' ' + t.fontName.style)) throw new Error('in set_textStyleId: unloaded font ' + t.fontName.family);
    t.textStyleId = sid;
    // (a style puts its font on the text whole, its axes with it: figma-fact:axes-beside-the-style-name)
    if (sid && t.lives[sid.slice(2)]) t.fontName = t.lives[sid.slice(2)].fontName;
    if (sid) t.boundVariables = { ...Object.fromEntries(Object.entries(t.boundVariables || {}).filter(([k]) => !TEXT_BINDABLE.includes(k))), ...Object.fromEntries(Object.entries((t.lives[sid.slice(2)] || {}).boundVariables || {}).map(([k, a]) => [k, [a]])) };
  };
  return t;
};
const setup = (texts, lives, { hangs = false, wrote } = {}) => {
  for (const t of texts) t.lives = lives;
  const screen = F('FRAME', 'Home', '1:1', { fills: [], strokes: [], children: texts });
  const fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]);
  fig.importStyleByKeyAsync = (key) => (hangs ? new Promise(() => {}) : lives[key] ? Promise.resolve(lives[key]) : Promise.reject(new Error('no style ' + key)));
  globalThis.figma = fig;
  return { screen, fig, L: new Function('FCA', 'figma', 'RELINK', src)(FCA, fig, RELINK) };
};

{
  const t = textOf(), s = live('k1'), { screen, L } = setup([t], { k1: s });
  const d = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], {});
  ok('dry: the one exact match is planned, nothing written', d.dry && d.applied.length === 1 && d.applied[0].to === 'Body/Strong' && d.applied[0].key === 'screen-text|1:1' && t.textStyleId === '', JSON.stringify(d));
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('write: styled with the style\'s id, read back, text, size and fills as they were', w.written && w.applied.length === 1 && t.textStyleId === 'S:k1' && t.characters === 'Hello' && t.width === 80, JSON.stringify(w));
}
{
  const t = textOf(), { screen, L } = setup([t], { k1: live('k1'), k2: live('k2') });
  const w = await L.relinkTexts(screen, [snap('A', 'k1'), snap('B', 'k2')], { write: true });
  ok('two equal styles: offered with both names, never applied', w.offered.length === 1 && w.offered[0].candidates.join() === 'A,B' && w.applied.length === 0 && t.textStyleId === '' && w.offered[0].key === 'screen-text|1:1', JSON.stringify(w));
}
{
  const t = textOf(), { screen, L } = setup([t], { k1: live('k1', { lineHeight: { unit: 'PERCENT', value: 150 } }) });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('same family, weight and size but another line height unit: unmatched and offered', w.applied.length === 0 && w.offered.length === 1 && w.offered[0].candidates.length === 0 && t.textStyleId === '', JSON.stringify(w));
  ok('…with its look, for offers.mjs to rank by', w.offered[0].look && w.offered[0].look.family === t.fontName.family && w.offered[0].look.weight === t.fontName.style && w.offered[0].look.size === t.fontSize && w.offered[0].look.lineHeight === t.lineHeight, JSON.stringify(w.offered));
}
{
  const t = textOf(), { screen, L } = setup([t], { k1: live('k1', { textCase: 'UPPER' }) });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a text case different on the live style (not in the snapshot): not applied', w.applied.length === 0 && w.offered.length === 1 && t.textStyleId === '', JSON.stringify(w));
}
{
  const t = textOf(), s = live('k1'); delete s.leadingTrim;
  const { screen, L } = setup([t], { k1: s });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a property not there to judge: offered with the style, never exact', w.applied.length === 0 && w.offered[0].candidates.join() === 'Body/Strong' && /judged/.test(w.offered[0].why) && t.textStyleId === '', JSON.stringify(w));
}
{
  // (the first's style is there and cannot be judged; the second has none of its look)
  const t = textOf(), other = textOf('1:3', { fontSize: 99 }), s = live('k1'); delete s.leadingTrim;
  const { screen, L } = setup([t, other], { k1: s });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true }), row = w.offered.find((o) => o.id === '1:2');
  ok('…and it alone is a gap of the run: a text no style matches is the person\'s to pick', w.offered.length === 2 && JSON.stringify(w.unstated) === JSON.stringify({ gaps: [{ at: '1:2', kind: 'layer', why: row.why }], assisted: {} }), JSON.stringify(w));
}
{
  // (one style matches and another of its look cannot be judged: it may match too)
  const t = textOf(), s = live('k2'); delete s.leadingTrim;
  const { screen, L } = setup([t], { k1: live('k1'), k2: s }), styles = [snap('A', 'k1'), snap('B', 'k2')];
  const w = await L.relinkTexts(screen, styles, { write: true });
  ok('one match beside a style that cannot be judged: not judged, and a gap', !w.applied.length && /^not judged: /.test(w.offered[0].why) && w.offered[0].candidates.join() === 'A,B' && w.unstated.gaps.length === 1, JSON.stringify(w));
}
{
  // (two match, the person picked one, and it does not come)
  const t = textOf(), { screen, L, fig } = setup([t], { k1: live('k1'), k2: live('k2') }), styles = [snap('A', 'k1'), snap('B', 'k2')], load = fig.importStyleByKeyAsync;
  const r = await L.relinkTexts(screen, styles, {}), { picksOf } = await import('../scripts/offers.mjs');
  const offers = offersOf({ rows: [{ rule: 'screen-text', ...r }] }, { variables: [], styles }); offers.groups[0].pick = 'C'; offers.groups[0].alternatives.push({ ...offers.groups[0].alternatives[0], name: 'C', key: 'k3' });
  fig.importStyleByKeyAsync = (k) => (k === 'k3' ? Promise.reject(new Error('no such style')) : load(k));
  const w = await L.relinkTexts(screen, [...styles, { ...snap('C', 'k3'), size: 99 }], { write: true, picks: picksOf(offers) });
  ok('a pick that cannot be imported: refused, and a gap', !w.applied.length && /could not be imported/.test(w.offered[0].refused) && w.unstated.gaps.length === 1 && w.unstated.gaps[0].why === w.offered[0].refused, JSON.stringify(w));
}
{
  const { screen, L, fig } = setup([textOf()], { k1: live('k1') });
  const t = screen.children[0]; t.fontSize = fig.mixed;
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a text styled in parts is offered, saying so', w.applied.length === 0 && /in parts/.test(w.offered[0].why) && t.textStyleId === '', JSON.stringify(w));
  ok('…with no look: a pick could not be applied to it, so nothing is ranked', !w.offered[0].look && /^not ranked: styled in parts/.test(offersOf({ rows: [{ rule: 'screen-text', ...w }] }, { variables: [], styles: [snap('Body/Strong', 'k1')] }).groups[0].none), JSON.stringify(w.offered));
}
{
  // (two texts alike in family, weight, size and spacing, one in capitals: two questions, the capitals said)
  const caps = textOf(), plain = textOf(); caps.textCase = 'UPPER'; plain.textDecoration = 'NONE'; plain.id = '1:9';
  const { screen, L } = setup([caps, plain], {}), w = await L.relinkTexts(screen, [], {});
  const o = offersOf({ rows: [{ rule: 'screen-text', ...w }] }, { variables: [], styles: [snap('Body/Strong', 'k1')] });
  ok('a text in capitals is another question, its case said as not compared', w.offered.length === 2 && o.groups.length === 2 && /text case UPPER/.test(o.groups[0].note) && !o.groups[1].note, JSON.stringify(o));
}
{
  const t = textOf(), { screen, L } = setup([t], {}, { hangs: true });
  const t0 = Date.now(), w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true, importMs: 50 });
  ok('an import that hangs: offered with the step by hand, never a wait without end', w.applied.length === 0 && /enable the library/.test(w.offered[0].why) && t.textStyleId === '' && Date.now() - t0 < 5000, JSON.stringify(w));
}
{
  // (a read back that misses: styling moves the height; the text put back whole, the style cleared)
  const a = textOf('1:2'), b = textOf('1:3'), { screen, L } = setup([a, b], { k1: live('k1') });
  for (const t of [a, b]) t.setTextStyleIdAsync = async (sid) => { t.textStyleId = sid; t.height = sid ? 30 : 24; };
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a write whose read back misses: every text put back, nothing applied, said so', w.applied.length === 0 && w.restored === true && !w.stop && w.left && w.left.key === 'screen-text|1:1' && a.textStyleId === '' && b.textStyleId === '' && a.height === 24, JSON.stringify(w));
}
{
  const a = textOf('1:2');
  a.setTextStyleIdAsync = async (sid) => { a.textStyleId = sid; a.height = sid ? 30 : 99; };
  const { screen, L } = setup([a], { k1: live('k1') });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('…a put back that does not come back stops the run', w.restored === false && w.stop === true, JSON.stringify(w));
}
{
  const t = textOf('1:2', { textStyleId: 'S:other' }), { screen, L } = setup([t], { k1: live('k1') });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a text already styled is untouched and not listed', w.applied.length === 0 && w.offered.length === 0 && t.textStyleId === 'S:other', JSON.stringify(w));
}
// ---- the review of 1.15.0
{
  // (finding 4: a style takes a bound size's place, and the put back said restored)
  const t = textOf('1:2', { boundVariables: { fontSize: [{ type: 'VARIABLE_ALIAS', id: 'V1' }] } }), { screen, L } = setup([t], { k1: live('k1') });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a text whose size is bound to a variable: offered, its binding kept', w.applied.length === 0 && w.offered.length === 1 && /bound to a variable \(fontSize\)/.test(w.offered[0].why) && t.boundVariables.fontSize && t.textStyleId === '', JSON.stringify(w));
}
// ---- the first live run, 2026-12-22: Figma leaves a style's own bindings on a text it is taken off
{
  const of = (id) => ({ type: 'VARIABLE_ALIAS', id }), s = live('k1', { boundVariables: { fontSize: of('V1'), lineHeight: of('V2') } });
  const t = textOf('1:2', { boundVariables: { fontSize: [of('V1')], lineHeight: [of('V2')] } }), { screen, L } = setup([t], { k1: s });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a text bound to the very variables its style binds: styled, the bindings kept', w.applied.length === 1 && t.textStyleId === 'S:k1' && t.boundVariables.fontSize[0].id === 'V1', JSON.stringify(w));
  const u = textOf('1:2', { boundVariables: { fontSize: [of('V9')], lineHeight: [of('V2')] } }), o = setup([u], { k1: s });
  const x = await o.L.relinkTexts(o.screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('…one field bound to another variable: offered with the style named, its bindings kept', x.applied.length === 0 && /the text style would replace/.test(x.offered[0].why) && x.offered[0].candidates.join() === 'Body/Strong' && u.boundVariables.fontSize[0].id === 'V9', JSON.stringify(x));
  const two = textOf('1:2', { boundVariables: { fontSize: [of('V1')] } }), k = setup([two], { k1: s, k2: live('k2', { boundVariables: { fontSize: of('V7') } }) });
  const y = await k.L.relinkTexts(k.screen, [snap('Body/Strong', 'k1'), snap('Twin', 'k2')], { write: true });
  ok('…two styles of one look: the one that binds the same variable', y.applied.length === 1 && y.applied[0].to === 'Body/Strong', JSON.stringify(y));
}
{
  const s = live('k1', { boundVariables: { fontSize: { type: 'VARIABLE_ALIAS', id: 'V1' } } }), a = textOf('1:2'), { screen, L } = setup([a], { k1: s }), set = a.setTextStyleIdAsync;
  a.setTextStyleIdAsync = async (sid) => { await set(sid); a.height = sid ? 30 : 24; };
  a.setBoundVariable = () => {}; // (as Figma on a text of two colours, figma-fact:unbind-by-range)
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a write put back takes off the bindings the style left behind', w.restored && a.textStyleId === '' && !(a.boundVariables || {}).fontSize, JSON.stringify([w, a.boundVariables]));
  const b = textOf('1:2'), k = setup([b], { k1: s }), put = b.setTextStyleIdAsync;
  b.setTextStyleIdAsync = async (sid) => { await put(sid); b.height = sid ? 30 : 24; }; b.setRangeBoundVariable = () => {};
  const x = await k.L.relinkTexts(k.screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('…a binding that stays: never said to be put back, and the run stops', x.restored === false && x.stop && /not back as it was/.test(x.offered[0].why), JSON.stringify(x));
}
{
  const of = (id) => ({ type: 'VARIABLE_ALIAS', id }), s = live('k1', { boundVariables: { fontSize: of('V1') } });
  const t = textOf('1:2', { boundVariables: { fontSize: [of('V1')] }, ranges: [{ start: 0, end: 2, boundVariables: { fontSize: of('V1') } }, { start: 2, end: 5 }] }), { screen, L } = setup([t], { k1: s });
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a text bound on a part of its range only: offered, nothing written', w.applied.length === 0 && /in parts \(fontSize\)/.test(w.offered[0].why) && t.textStyleId === '', JSON.stringify(w));
  const a = textOf('1:2', { boundVariables: { fontSize: [of('V1')] } }), k = setup([a], { k1: s }), put = a.setTextStyleIdAsync;
  a.setTextStyleIdAsync = async (sid) => { await put(sid); a.boundVariables = { fontSize: [of(sid ? 'V9' : 'V1')] }; };
  const x = await k.L.relinkTexts(k.screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a style that arrives binding another variable: a miss, put back', x.applied.length === 0 && x.restored && /not styled as planned/.test(x.offered[0].why), JSON.stringify(x));
}
{
  // (finding 5)
  const a = textOf('1:2'), b = textOf('1:3'), { screen, L } = setup([a, b], { k1: live('k1') }), set = b.setTextStyleIdAsync;
  b.setTextStyleIdAsync = async (sid) => { await set(sid); b.height = sid ? 30 : 24; };
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a write that misses: both texts offered with why, both put back', w.restored && w.applied.length === 0 && w.offered.length === 2 && w.offered.every((o) => o.key && /put back/.test(o.why)) && a.textStyleId === '', JSON.stringify(w));
}
{
  // (finding 6: one missing font undid the screen)
  const far = { family: 'Gone', style: 'Bold' }, a = textOf('1:2'), b = textOf('1:3', { fontName: far }), { screen, fig, L } = setup([a, b], { k1: live('k1'), k2: live('k2', { fontName: far }) });
  const load = fig.loadFontAsync; fig.loadFontAsync = async (f) => { if (f.family === 'Gone') throw new Error('The font "Gone Bold" could not be loaded'); return load(f); };
  const list = [snap('Body/Strong', 'k1'), { ...snap('Far', 'k2'), family: 'Gone', weight: 'Bold' }];
  const w = await L.relinkTexts(screen, list, { write: true });
  ok('a missing font leaves its own text, named, and the other styled', w.applied.length === 1 && a.textStyleId === 'S:k1' && w.offered.length === 1 && w.offered[0].id === '1:3' && /Gone Bold could not be loaded/.test(w.offered[0].why) && b.textStyleId === '', JSON.stringify(w));
  ok('…and is a gap of the run, its font never read', JSON.stringify(w.unstated.gaps) === JSON.stringify([{ at: '1:3', kind: 'layer', why: w.offered[0].why }]), JSON.stringify(w.unstated));
}
{
  // (finding 8: each hung import was waited for)
  const { screen, fig, L } = setup([textOf('1:2'), textOf('1:3', { fontSize: 20 })], {}, { hangs: true }); let calls = 0;
  const was = fig.importStyleByKeyAsync; fig.importStyleByKeyAsync = (k) => { calls++; return was(k); };
  const w = await L.relinkTexts(screen, [snap('A', 'k1'), snap('B', 'k2'), { ...snap('C', 'k3'), size: 20 }], { write: true, importMs: 50 });
  ok('an import that hangs is waited for once, every text offered with the step', calls === 1 && w.offered.length === 2 && w.offered.every((o) => /Figma did not answer: enable the library.*where it is enabled, wait/.test(o.why)) && /enable the library/.test((w.left || {}).why), calls + JSON.stringify(w));
  globalThis.__toolkitDeadline = Date.now() + 5000; const late = await L.relinkTexts(screen, [snap('A', 'k1')], { importMs: 50 }); delete globalThis.__toolkitDeadline;
  ok('…and past the call\'s time none is, each text to run again', late.offered.length === 2 && late.offered.every((o) => /run again/.test(o.why)), JSON.stringify(late));
}
{
  // (finding 9)
  const { screen, fig, L } = setup([textOf('1:2')], { k1: live('k1') }); fig.getNodeByIdAsync = async () => null; screen.findOne = () => null;
  const d = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], {});
  ok('a text that can no longer be found is offered, saying so', d.offered.length === 1 && /no longer be found/.test(d.offered[0].why), JSON.stringify(d));
  ok('…and is a gap of the run', d.unstated.gaps.length === 1 && d.unstated.gaps[0].why === d.offered[0].why, JSON.stringify(d.unstated));
}
{
  // (read live 2026-12-22: Inter at weight 650 is still named Regular, beside its axes; the name alone thinned the text)
  const at = (wght, more = {}) => ({ fontName: { family: 'Inter', style: 'Semi Bold', variationSettings: { slnt: 0, wght, ...more } } });
  const go = async (text, style) => { const t = textOf('1:2', text), { screen, L } = setup([t], { k1: live('k1', style) }); return { t, w: await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true }) }; };
  const off = await go(at(650), at(600)), same = await go(at(600), { fontName: { family: 'Inter', style: 'Semi Bold', variationSettings: { wght: 600, slnt: 0 } } }), one = await go(at(600), {});
  ok('a variable font\'s text at another weight under the same name: offered, its axes said', off.w.applied.length === 0 && off.t.textStyleId === '' && off.t.fontName.variationSettings.wght === 650 && off.w.offered[0].look.more.fontAxes === 'slnt 0, wght 650', JSON.stringify(off.w));
  ok('…the same axes in any order: given its style', same.w.applied.length === 1 && same.t.textStyleId === 'S:k1', JSON.stringify(same.w));
  ok('…axes read on one side only: not judged, offered with the style', one.w.applied.length === 0 && one.w.offered[0].candidates.join() === 'Body/Strong' && /not judged/.test(one.w.offered[0].why), JSON.stringify(one.w));
}
{
  // (the review of 1.18.2: two weights under one name were one question, and a picked style of another size took 650 to 600 unsaid)
  const at = (wght) => ({ family: 'Inter', style: 'Semi Bold', variationSettings: { slnt: 0, wght } });
  const { screen, L } = setup([textOf('1:2', { fontSize: 15, fontName: at(650) }), textOf('1:3', { fontSize: 15, fontName: at(600) })], { k1: live('k1', { fontName: at(600) }) });
  const run = { ...(await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], {})), rule: 'screen-text' }, { groups } = offersOf([{ rows: [run] }], { variables: [], styles: [snap('Body/Strong', 'k1')] });
  ok('two weights under one style name are two questions, each saying its axes, whatever size the style has', groups.length === 2 && groups.every((g, i) => g.layers.length === 1 && g.note.includes('font axes slnt 0, wght ' + [650, 600][i])), JSON.stringify(groups));
  // (a style whose axes moved after its import: the write is read back, and the text's own axes come back)
  const t = textOf('1:2', { fontName: at(650) }), s = setup([t], { k1: live('k1', { fontName: at(650) }) }), set = t.setTextStyleIdAsync;
  t.setTextStyleIdAsync = async (sid) => { await set(sid); if (sid) t.fontName = at(600); };
  const w = await s.L.relinkTexts(s.screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a style that puts other axes on the text is a miss, and the text\'s own are put back', w.applied.length === 0 && w.restored === true && t.textStyleId === '' && t.fontName.variationSettings.wght === 650, JSON.stringify(w));
}
// ---- a text style from another library
const farOf = (o = {}, lives = {}, more = {}) => {
  const far = live('far', { name: 'Body/Strong', remote: true, type: 'TEXT', ...more }), t = textOf('1:2', { ...o, textStyleId: 'S:far' }), all = { far, ...lives }, h = setup([t], all);
  h.fig.getStyleByIdAsync = async (id) => all[id.slice(2)] || null;
  return { t, ...h, run: (styles, r = {}) => h.L.relinkForeignStyles(h.screen, styles, { sources: { styles: new Set(['k1', 'k2']) }, ...r }) };
};
{
  const h = farOf({}, { k1: live('k1') }), d = await h.run([snap('Body/Strong', 'k1')]);
  ok('a text style from another library, ours of its name the same: planned, nothing written', d.dry && d.restyled.length === 1 && d.restyled[0].what === 'text style' && h.t.textStyleId === 'S:far', JSON.stringify(d));
  const un = await h.run([snap('Body/Strong', 'k1')], { write: true, approved: {} });
  ok('…not in the dry run the go was given on: offered, nothing written', !un.restyled.length && /not in the dry run/.test(un.offered[0].why) && h.t.textStyleId === 'S:far', JSON.stringify(un));
  const w = await h.run([snap('Body/Strong', 'k1')], { write: true, approved: { [RELINK.listed('screen-foreign', d.restyled[0])[0]]: RELINK.listed('screen-foreign', d.restyled[0])[1] } });
  ok('…written: ours, its words and look as they were', w.written && h.t.textStyleId === 'S:k1' && h.t.characters === 'Hello', JSON.stringify(w));
}
{
  const bigger = live('k1', { fontSize: 18 }), h = farOf({}, { k1: bigger }), set = h.t.setTextStyleIdAsync, styles = [snap('Body/Strong', 'k1')];
  h.t.setTextStyleIdAsync = async (id) => { await set(id); h.t.fontSize = h.t.lives[id.slice(2)].fontSize; };
  const r = await h.run(styles, { write: true }), o = r.offered[0] || {};
  ok('ours of its name looks different: offered, saying in what, nothing written', !r.written && /looks different/.test(o.why) && o.candidates[0].differs[0].field === 'fontSize' && h.t.textStyleId === 'S:far', JSON.stringify(r));
  const offers = offersOf({ rows: [{ rule: 'screen-foreign', ...r }] }, { variables: [], styles }), g = offers.groups[0], { picksOf } = await import('../scripts/offers.mjs');
  ok('…offers: it comes first, to pick', g.alternatives.length === 1 && g.alternatives[0].key === 'k1' && /fontSize 16 → 18/.test(g.alternatives[0].off), JSON.stringify(g));
  g.pick = 'Body/Strong'; const p = await h.run(styles, { write: true, picks: picksOf(offers) });
  ok('…picked: ours, with its own look', p.written && p.restyled[0].pick === 'Body/Strong' && h.t.textStyleId === 'S:k1' && h.t.fontSize === 18, JSON.stringify(p));
}
{
  const s = live('k1'); delete s.leadingTrim;
  const h = farOf({}, { k1: s }), r = await h.run([snap('Body/Strong', 'k1')], { write: true });
  ok('ours of its name has a property nobody can read: not judged, never "looks different", and a gap', !r.written && /^not judged: /.test(r.offered[0].why) && r.unstated.gaps.length === 1 && h.t.textStyleId === 'S:far', JSON.stringify(r));
}
{
  const none = await farOf({}, { k1: live('k1') }).run([snap('Other', 'k1')]), two = await farOf({}, { k1: live('k1'), k2: live('k2') }).run([snap('Body/Strong', 'k1'), snap('Body/Strong', 'k2')]);
  ok('none of its name, or two: offered', /^no text style/.test(none.offered[0].why) && /^2 text styles/.test(two.offered[0].why) && two.offered[0].candidates.length === 2, JSON.stringify([none, two]));
  const pair = [snap('Body/Strong', 'k1'), snap('Body/Strong', 'k2')], lost = await farOf({}, {}).run(pair), half = await farOf({}, { k1: live('k1', { fontSize: 18 }) }).run(pair);
  ok('…two that cannot be imported, or one of the two: a gap saying why; two that can are the person\'s to pick', [lost, half].every((r) => r.unstated.gaps.length === 1 && /could not be imported/.test(r.unstated.gaps[0].why)) && !two.unstated.gaps.length, JSON.stringify([lost, half, two]));
  const stale = await farOf({}, { k1: live('k1') }).run([pair[0]], { picks: { 'screen-foreign|1:2|text style': { take: 'k1', name: 'Body/Strong', shown: 'old' } } });
  ok('one that looks the same, with a pick made on what it showed before: no gap, never said to be past comparing', !stale.restyled.length && !/cannot be compared/.test(stale.offered[0].why) && /changed since the pick/.test(stale.offered[0].refused) && !stale.unstated.gaps.length, JSON.stringify(stale));
}
{
  // (a size the text binds itself, over its style: a new style would take it off)
  const h = farOf({ boundVariables: { fontSize: [{ type: 'VARIABLE_ALIAS', id: 'V:own' }] } }, { k1: live('k1') }), r = await h.run([snap('Body/Strong', 'k1')], { write: true });
  ok('a text bound beyond its style: offered, naming what would be lost', !r.written && /fontSize/.test(r.offered[0].why) && r.offered[0].candidates[0].lost.length === 1 && h.t.boundVariables.fontSize[0].id === 'V:own', JSON.stringify(r));
}
{
  const h = farOf({}, { k1: live('k1') }), set = h.t.setTextStyleIdAsync; h.t.setTextStyleIdAsync = async (id) => { await set(id); h.t.width = id === 'S:k1' ? 99 : 80; };
  const r = await h.run([snap('Body/Strong', 'k1')], { write: true });
  ok('a write that moves the text: its old style given back, said', !r.written && r.restored && !r.stop && /put back/.test(r.offered[0].why) && h.t.textStyleId === 'S:far' && h.t.width === 80, JSON.stringify(r));
}
{
  const t = textOf('1:2', { textWrapStyle: 'BALANCE' }), { screen, L } = setup([t], { k1: live('k1') }), r = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a balanced text is not given a style that breaks its lines otherwise', !r.written && t.textStyleId === '' && r.offered[0].look.more.textWrapStyle === 'BALANCE', JSON.stringify(r));
}
{
  const figures = { ranges: [{ start: 0, end: 5, openTypeFeatures: { TNUM: true } }] }, styles = [snap('Body/Strong', 'k1')];
  const t = textOf('1:2', figures), { screen, L } = setup([t], { k1: live('k1') }), r = await L.relinkTexts(screen, styles, { write: true }), o = r.offered[0] || {};
  ok('a text with OpenType features: offered, naming them, never applied', !r.written && t.textStyleId === '' && /TNUM/.test(o.why) && o.look.more.openTypeFeatures === 'TNUM' && o.candidates.join() === 'Body/Strong', JSON.stringify(r));
  const h = farOf(figures, { k1: live('k1') }), q = await h.run(styles, { write: true });
  ok('…nor swapped from another library\'s style', !q.written && /TNUM/.test((q.offered[0] || {}).why) && h.t.textStyleId === 'S:far', JSON.stringify(q));
  const g = farOf(figures, {}), none = await g.run([snap('Other', 'k2')], { write: true }), left = none.offered[0] || {};
  const p = await g.run([snap('Other', 'k2')], { write: true, picks: { 'screen-foreign|1:2|text style': { take: 'k2', name: 'Other', shown: RELINK.shown(left) } } });
  ok('…and a picked one of another name, refused over them: a gap, for Figma does not say which a style holds', !none.unstated.gaps.length && !p.restyled.length && /may take off its OpenType features/.test(p.offered[0].refused) && p.unstated.gaps.length === 1 && /OpenType/.test(p.unstated.gaps[0].why), JSON.stringify([none, p]));
}
{
  // (a style whose write Figma never answers may still land: the run stops there)
  let timer; const t = textOf(), { screen, L } = setup([t], { k1: live('k1') }), set = t.setTextStyleIdAsync; t.setTextStyleIdAsync = (id) => (id ? new Promise(() => {}) : set(id));
  const r = await Promise.race([L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true, importMs: 20 }), new Promise((no) => { timer = setTimeout(() => no({ offered: [], hung: true }), 1500); })]); clearTimeout(timer);
  ok('a style write that is never answered: said, and the run stops', !r.hung && r.stop && r.restored === false && /did not answer in time/.test(r.offered[0].why), JSON.stringify(r));
}
// ---- a person edits while a run judges (the second review of 2026-12-22)
{
  const go = async (edit) => { const t = textOf('1:2'), { screen, fig, L } = setup([t], { k1: live('k1') }), get = fig.importStyleByKeyAsync; fig.importStyleByKeyAsync = async (k) => { edit(t); return get(k); }; return { t, w: await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true }) }; };
  const words = await go((t) => { t.characters = 'New words'; }), size = await go((t) => { t.height += 6; });
  ok('a text edited while it was being judged: offered, no style given', words.t.textStyleId === '' && words.t.characters === 'New words' && !words.w.applied.length && words.w.offered[0].why === RELINK.MOVED, JSON.stringify(words.w));
  ok('…its size alone moved, as a neighbour\'s write may: still given its style', size.t.textStyleId === 'S:k1' && size.w.applied.length === 1, JSON.stringify(size.w));
}
{
  const h = farOf({}, { k1: live('k1') }), get = h.fig.importStyleByKeyAsync; h.fig.importStyleByKeyAsync = async (k) => { h.t.textStyleId = 'S:theirs'; return get(k); };
  const w = await h.run([snap('Body/Strong', 'k1')], { write: true });
  ok('another library\'s style changed by the person meanwhile: offered, theirs stays', h.t.textStyleId === 'S:theirs' && !w.restyled.length && w.offered[0].why === RELINK.MOVED, JSON.stringify(w));
}
console.log(`pass — ${n} of ${n} assertions`);
