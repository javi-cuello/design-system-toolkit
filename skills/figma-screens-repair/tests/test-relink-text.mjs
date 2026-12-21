// Step 2's text relinks (scripts/relink-text.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the audit's own
// finder: a text with no style is given the one library style whose every property is its own, never a guess.
//   node skills/figma-screens-repair/tests/test-relink-text.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const src = fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink-text.js'), 'utf8');
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const F = FAKE.L;

// (a live text style, as an import returns it: every property a TextStyle sets)
const live = (key, o = {}) => ({ id: 'S:' + key, key, fontName: { family: 'Inter', style: 'Semi Bold' }, fontSize: 16, lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 0 },
  paragraphSpacing: 0, paragraphIndent: 0, listSpacing: 0, hangingPunctuation: false, hangingList: false, leadingTrim: 'NONE', textCase: 'ORIGINAL', textDecoration: 'NONE', ...o });
// (the same style as the stored snapshot holds it: only what narrows)
const snap = (name, key) => ({ name, key, family: 'Inter', weight: 'Semi Bold', size: 16, lineHeight: 24, letterSpacing: 0, authored: { lineHeight: { unit: 'PIXELS', value: 24 }, letterSpacing: { unit: 'PERCENT', value: 0 } } });

const textOf = (id = '1:2', o = {}) => {
  const t = F('TEXT', 'Title', id, { characters: 'Hello', width: 80, height: 24, textStyleId: '', fills: [{ type: 'SOLID', visible: true, color: { r: 0, g: 0, b: 0 } }], ...live('x', { id: undefined, key: undefined }), ...o });
  delete t.key; delete t.id2;
  t.id = id;
  t.setTextStyleIdAsync = async (sid) => { t.textStyleId = sid; };
  return t;
};
const setup = (texts, lives, { hangs = false, wrote } = {}) => {
  const screen = F('FRAME', 'Home', '1:1', { fills: [], strokes: [], children: texts });
  const fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]);
  fig.importStyleByKeyAsync = (key) => (hangs ? new Promise(() => {}) : lives[key] ? Promise.resolve(lives[key]) : Promise.reject(new Error('no style ' + key)));
  globalThis.figma = fig;
  return { screen, fig, L: new Function('FCA', 'figma', src)(FCA, fig) };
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
  const { screen, L, fig } = setup([textOf()], { k1: live('k1') });
  const t = screen.children[0]; t.fontSize = fig.mixed;
  const w = await L.relinkTexts(screen, [snap('Body/Strong', 'k1')], { write: true });
  ok('a text styled in parts is offered, saying so', w.applied.length === 0 && /in parts/.test(w.offered[0].why) && t.textStyleId === '', JSON.stringify(w));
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
console.log(`pass — ${n} of ${n} assertions`);
