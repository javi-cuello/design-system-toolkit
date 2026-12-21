// Step 2's exact relinks (scripts/relink.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the audit's own
// finder (figma-components-audit's probes): each unbound value bound to its one variable, never a guess.
//   node skills/figma-screens-repair/tests/test-relink.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import { variablesOf, relinkBatches, relinkRules, relinkScript, variableIdsOf } from '../scripts/session.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const src = fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink.js'), 'utf8');
let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, name + (why ? '\n' + why : '')); };
const F = FAKE.L;

// (the library as its stored snapshot holds it: a spacing scale, a font size of the same number, two colours of one
// value in different scopes, and a primitive colour hidden from every picker)
const tokens = { collections: {
  Global: { defaultMode: 'M', values: { M: { 'Spacing/40': 40, 'Font/Size/40': 40, 'Spacing/24': 24, 'Gap/24': 24, 'Grey/100': '#eeeeee' } },
    keys: { 'Spacing/40': 'k40', 'Font/Size/40': 'kf40', 'Spacing/24': 'k24', 'Gap/24': 'kg24', 'Grey/100': 'kgrey' },
    scopes: { 'Spacing/40': ['GAP'], 'Font/Size/40': ['FONT_SIZE'], 'Spacing/24': ['GAP'], 'Gap/24': ['GAP'], 'Grey/100': [] } },
  Semantic: { defaultMode: 'Light', values: { Light: { 'Colour/Stroke/soft': '#eeeeee', 'Colour/Text/soft': '#eeeeee' } },
    keys: { 'Colour/Stroke/soft': 'kstroke', 'Colour/Text/soft': 'ktext' }, scopes: { 'Colour/Stroke/soft': ['STROKE_COLOR'], 'Colour/Text/soft': ['TEXT_FILL'] } },
} };
const candidates = variablesOf(tokens);
ok('the candidates: every number and colour of the snapshot, with its key and scopes', candidates.length === 7 && candidates.find((c) => c.name === 'Colour/Stroke/soft').type === 'COLOR', JSON.stringify(candidates));

const solid = { type: 'SOLID', visible: true, opacity: 1, color: { r: 0xee / 255, g: 0xee / 255, b: 0xee / 255 } };
const screenOf = () => {
  const box = F('FRAME', 'Container', '1:2', { layoutMode: 'VERTICAL', paddingTop: 40, paddingBottom: 24, strokes: [solid], fills: [] });
  return { box, screen: F('FRAME', 'Home', '1:1', { fills: [], strokes: [], children: [box] }) };
};
const load = (fig, { hangs = false } = {}) => {
  const vars = new Map();
  fig.variables = { ...(fig.variables || {}),
    importVariableByKeyAsync: (key) => (hangs ? new Promise(() => {}) : Promise.resolve(vars.get(key) || vars.set(key, { id: 'V:' + key, key }).get(key))),
    getVariableByIdAsync: async (id) => [...vars.values()].find((v) => v.id === id) || null,
    setBoundVariableForPaint: (p, f, v) => { const q = { ...p, boundVariables: { ...(p.boundVariables || {}) } }; if (v) q.boundVariables[f] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete q.boundVariables[f]; return q; } };
  globalThis.figma = fig;
  return new Function('FCA', 'figma', src)(FCA, fig);
};

{
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig);
  const d = await L.relinkScreen(screen, candidates, {});
  const to = (f) => (d.bound.find((b) => b.field === f) || {}).to;
  ok('dry: the padding of 40 bound to Spacing/40 alone (Font/Size/40 has no gap scope), the stroke to the one colour in its scope, nothing written', d.dry && d.bound.length === 2 && to('paddingTop') === 'Spacing/40' && to('strokes[0]') === 'Colour/Stroke/soft' && !(box.boundVariables || {}).paddingTop, JSON.stringify(d));
  ok('…the 24 offered with its two candidates, never bound to a guess', d.offered.length === 1 && d.offered[0].field === 'paddingBottom' && d.offered[0].candidates.length === 2, JSON.stringify(d.offered));
  const w = await L.relinkScreen(screen, candidates, { write: true });
  ok('write: the padding and the stroke bound to their variables, read back, their values as they were; the 24 untouched', w.written && w.bound.length === 2 && box.boundVariables.paddingTop.id === 'V:k40' && box.paddingTop === 40 && !box.boundVariables.paddingBottom && box.strokes[0].boundVariables.color.id === 'V:kstroke', JSON.stringify(w));
}
{
  // (the copy, 2026-12-14: an import by key hung past 120 s where the file had not enabled the library)
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig, { hangs: true });
  const t0 = Date.now(), w = await L.relinkScreen(screen, candidates, { write: true, importMs: 50 });
  ok('an import that hangs leaves the screen as it was, with the step by hand, never a wait without end', /enable the library/.test((w.left || {}).why || '') && w.left.key === 'screen-unbound|' + screen.id && w.restored && !w.stop && !(box.boundVariables || {}).paddingTop && Date.now() - t0 < 5000, JSON.stringify(w));
}
{
  // (…and where the file binds the variable elsewhere, it is taken by the id the REST file gives, with no import)
  const k40 = 'c0424f12bf74f9531a30722d341fb54c8da81655', ids = variableIdsOf({ children: [{ boundVariables: { paddingTop: { type: 'VARIABLE_ALIAS', id: `VariableID:${k40}/4:556` } } }] });
  ok('the file\'s variable ids by key, from its REST JSON', ids[k40] === `VariableID:${k40}/4:556`, JSON.stringify(ids));
  const one = variablesOf({ collections: { G: { defaultMode: 'M', values: { M: { 'Spacing/40': 40 } }, keys: { 'Spacing/40': k40 }, scopes: { 'Spacing/40': ['GAP'] } } } });
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig, { hangs: true });
  const held = { id: ids[k40], key: k40 }; fig.variables.getVariableByIdAsync = async (id) => (id === held.id ? held : null);
  const w = await L.relinkScreen(screen, one, { write: true, importMs: 50, ids });
  ok('…a variable the file binds elsewhere is taken by that id while an import would hang: bound, read back', w.written && box.boundVariables.paddingTop.id === held.id, JSON.stringify(w));
}
{
  // (the review of 47a1815b, High: a bind that moves the value fails the read back, and the screen ends as it began,
  // its value put back too, never only unbound)
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig);
  const set = box.setBoundVariable.bind(box); box.setBoundVariable = (k, v) => { set(k, v); if (v) box[k] = 41; };
  const w = await L.relinkScreen(screen, candidates, { write: true });
  ok('a bind that moves the value: the screen put back, padding 40 and unbound, the stroke as it was', w.restored && !w.written && box.paddingTop === 40 && !(box.boundVariables || {}).paddingTop && !box.strokes[0].boundVariables, JSON.stringify(w) + ' ' + box.paddingTop);
}
{
  // (Mediums and Lows: a see-through colour as the snapshot writes one; a layer showing another mode; a grid gap; a
  // snapshot with no default mode named)
  const see = variablesOf({ collections: { S: { modes: ['L'], values: { L: { 'Colour/Scrim': 'rgb(22 22 22 / 0.5)', 'Gap/8': 8 } }, keys: { 'Colour/Scrim': 'ks', 'Gap/8': 'kg8' }, scopes: { 'Colour/Scrim': ['ALL_FILLS'], 'Gap/8': ['GAP'] } } } });
  ok('a snapshot with no default mode named gives its first mode\'s values', see.length === 2, JSON.stringify(see));
  const scrim = { type: 'SOLID', visible: true, opacity: 0.5, color: { r: 22 / 255, g: 22 / 255, b: 22 / 255 } };
  const box = F('FRAME', 'Overlay', '2:2', { fills: [scrim], gridRowGap: 8 }), L = load(FAKE.figmaWith([F('PAGE', 'P', 'P2', { children: [F('FRAME', 'S', '2:1', { children: [box] })] })]));
  ok('…a see-through fill matches its rgb(… / a) variable', L.matchesOf(box, 'fills[0]', see).matches.map((c) => c.name).join() === 'Colour/Scrim');
  ok('…a grid gap needs the gap scope', L.scopeOf(box, 'gridRowGap') === 'GAP' && L.matchesOf(box, 'gridRowGap', see).matches.length === 1);
  const { box: b2, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L2 = load(fig);
  b2.resolvedVariableModes = { C1: 'dark' };
  const get = fig.variables.importVariableByKeyAsync; fig.variables.importVariableByKeyAsync = async (k) => ({ ...(await get(k)), variableCollectionId: 'C1' });
  fig.variables.getVariableCollectionByIdAsync = async (id) => ({ id, name: 'Semantic', defaultModeId: 'light' });
  const w = await L2.relinkScreen(screen, candidates, { write: true });
  ok('…a layer showing another mode of the collection is offered, never bound', w.written && w.bound.length === 0 && w.offered.some((o) => /another mode/.test(o.why)) && !(b2.boundVariables || {}).paddingTop, JSON.stringify(w));
}
{
  // (report 486f8ca3: a variable the library hides from publishing, in its collection's `hidden` list, is no candidate:
  // a tie with one offered instead of binding, and a unique hidden match's import timed out)
  const tie = variablesOf({ collections: { G: { defaultMode: 'M', values: { M: { 'Spacing/40': 40, 'Space040': 40 } }, keys: { 'Spacing/40': 'k40', 'Space040': 'kh40' }, scopes: { 'Spacing/40': ['GAP'], 'Space040': ['GAP'] }, hidden: ['Space040'] } } });
  ok('a variable hidden from publishing is no candidate', tie.length === 1 && tie[0].name === 'Spacing/40', JSON.stringify(tie));
  const { box, screen } = screenOf(), L = load(FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]));
  const w = await L.relinkScreen(screen, tie, { write: true });
  ok('…so a tie with a hidden one binds the published one, never offered', w.written && box.boundVariables.paddingTop.id === 'V:k40' && !w.offered.some((o) => o.field === 'paddingTop'), JSON.stringify(w));
}
{
  // the printed script, run whole on the stand-in: each screen runs the steps its audit rows name, foreign first
  const run = (fig, code) => new (Object.getPrototypeOf(async () => {}).constructor)('figma', code)(fig);
  const world = () => {
    const { box, screen } = screenOf(), text = F('TEXT', 'Note', '1:9', { characters: 'Hi', textStyleId: '', fontName: { family: 'Inter', style: 'Bold' }, fontSize: 16, fills: [] });
    screen.children.push(text); text.parent = screen;
    const fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]); load(fig);
    fig.importStyleByKeyAsync = async (key) => ({ id: 'S:' + key, key }); fig.loadFontAsync = async () => {};
    return { box, screen, fig };
  };
  const styles = [{ name: 'Body', key: 'kb', family: 'Inter', weight: 'Bold', size: 16 }];
  const audit = (rules) => ({ audited: [{ id: '1:1', candidates: rules.map((rule) => ({ rule, key: rule + '|1:1' })) }] });
  const { screen, fig } = world(), id = screen.id, find = (rules) => ({ audited: [{ id, candidates: audit(rules).audited[0].candidates }] });
  const rules = relinkRules(find(['screen-text', 'screen-override', 'screen-unbound', 'screen-foreign']));
  ok('the steps a screen needs come from its audit rows, no other rule', rules[id].join() === 'screen-text,screen-unbound,screen-foreign', JSON.stringify(rules));
  const dry = await run(fig, relinkScript({ only: [id], given: { candidates, styles }, rules }));
  const row = (r) => dry.rows.find((x) => x.rule === r) || {};
  ok('dry: the values bound to be, the text judged, each under its own key', row('screen-unbound').bound.length === 2 && row('screen-text').offered.every((o) => o.key === 'screen-text|' + id) && row('screen-text').offered.length === 1 && dry.rows.every((r) => !r.error), JSON.stringify(dry));
  ok('a step whose library was not given is a row that says so, never silence', /not given/.test(row('screen-foreign').left.why) && row('screen-foreign').left.key === 'screen-foreign|' + id, JSON.stringify(dry));
  const official = await run(world().fig, relinkScript({ only: [id], given: { candidates, styles, official: [], sources: { components: [] } }, rules }));
  ok('…given it, the step runs first, its published keys a set as the finder takes them', official.rows[0].rule === 'screen-foreign' && !official.rows[0].error && Array.isArray(official.rows[0].swapped), JSON.stringify(official));
  const one = await run(world().fig, relinkScript({ only: [id], given: { candidates, styles }, rules: { [id]: ['screen-text'] } }));
  ok('a screen with one rule runs that step alone', one.rows.map((r) => r.rule).join() === 'screen-text', JSON.stringify(one));
  const gone = await run(world().fig, relinkScript({ only: ['9:9'], given: { candidates }, rules: { '9:9': ['screen-unbound'] } }));
  ok('a screen no longer in the file is left, saying so', gone.rows[0].left.why === 'no longer in the file' && !gone.rows[0].error, JSON.stringify(gone));
  // a screen that could not be put back ends the run there, its rows kept
  const state = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'relink-')), 's.json'); let calls = 0;
  const exec = async () => { calls++; return { write: true, rows: [{ id: 'a', stop: true, left: { key: 'k', why: 'moved' } }], stopped: 'moved' }; };
  const err = await relinkBatches({ svc: {}, fileKey: 'f', screens: ['a', 'b'], state, given: { candidates }, exec }).then(() => null, (e) => e);
  ok('a screen not put back stops the run, its rows beside the state file', err && /stopped: moved/.test(String(err.message) + String(err.cause && err.cause.message)) && fs.existsSync(state + '.stopped.json'), String(err) + calls);
  fs.rmSync(path.dirname(state), { recursive: true });
}
console.log(`pass — ${n} of ${n} assertions`);
