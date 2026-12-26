// Step 2's exact relinks (scripts/relink.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the audit's own
// finder (figma-components-audit's probes): each unbound value bound to its one variable, never a guess.
//   node skills/figma-screens-repair/tests/test-relink.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { offersOf, variablesOf } from '../scripts/offers.mjs';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import { relinkBatches, relinkRules, relinkScript, variableIdsOf } from '../scripts/session.mjs';
import { sendRefusal } from '../../../tools/component-contract/draw-target.mjs';
import { gives } from '../../../tools/shared/fixtures/answers.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const FCA = createRequire(import.meta.url)(path.join(ROOT, 'skills/figma-components-audit/scripts/probes.js'));
const src = fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink.js'), 'utf8');
const RELINK = new Function(fs.readFileSync(path.join(HERE, '..', 'scripts', 'relink-book.js'), 'utf8'))();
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
  return new Function('FCA', 'figma', 'RELINK', src)(FCA, fig, RELINK);
};

{
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig);
  const d = await L.relinkScreen(screen, candidates, {});
  const to = (f) => (d.bound.find((b) => b.field === f) || {}).to;
  ok('dry: the padding of 40 bound to Spacing/40 alone (Font/Size/40 has no gap scope), the stroke to the one colour in its scope, nothing written', d.dry && d.bound.length === 2 && to('paddingTop') === 'Spacing/40' && to('strokes[0]') === 'Colour/Stroke/soft' && !(box.boundVariables || {}).paddingTop, JSON.stringify(d));
  ok('…the 24 offered with its two candidates, never bound to a guess', d.offered.length === 1 && d.offered[0].field === 'paddingBottom' && d.offered[0].candidates.length === 2, JSON.stringify(d.offered));
  ok('…saying what offers.mjs ranks by: its value, type and scope', d.offered[0].value === 24 && d.offered[0].type === 'FLOAT' && d.offered[0].scope === 'GAP', JSON.stringify(d.offered));
  const w = await L.relinkScreen(screen, candidates, { write: true });
  ok('write: the padding and the stroke bound to their variables, read back, their values as they were; the 24 untouched', w.written && w.bound.length === 2 && box.boundVariables.paddingTop.id === 'V:k40' && box.paddingTop === 40 && !box.boundVariables.paddingBottom && box.strokes[0].boundVariables.color.id === 'V:kstroke', JSON.stringify(w));
}
{
  // (toolkit-standard §D 15: the finder names the padding, and the layer read by its id gives no value for it)
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig), get = fig.getNodeByIdAsync;
  fig.getNodeByIdAsync = async (id) => (id === box.id ? Object.create(box, { paddingTop: { value: undefined } }) : get(id));
  const w = await L.relinkScreen(screen, candidates, { write: true }), row = w.offered.find((o) => o.field === 'paddingTop');
  ok('…and it alone is a gap of the run: a value with two candidates is the person\'s to pick', JSON.stringify(w.unstated) === JSON.stringify({ gaps: [{ at: box.id, kind: 'paddingTop', why: row.why }], assisted: {} }) && w.offered.length > 1, JSON.stringify(w));
  ok('a value the design does not give: offered as not judged, never bound', !!row && row.why === 'not judged: its value cannot be read' && !row.candidates.length && !w.bound.some((b) => b.field === 'paddingTop') && !(box.boundVariables || {}).paddingTop, JSON.stringify(w));
}
{
  // (the copy, 2026-12-14: an import by key hung past 120 s where the file had not enabled the library)
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig, { hangs: true });
  const t0 = Date.now(), w = await L.relinkScreen(screen, candidates, { write: true, importMs: 50 });
  ok('an import that hangs leaves the screen as it was, with the step by hand, never a wait without end', /enable the library/.test((w.left || {}).why || '') && w.left.key === 'screen-unbound|' + screen.id && !w.written && !w.stop && !(box.boundVariables || {}).paddingTop && Date.now() - t0 < 5000, JSON.stringify(w));
}
{
  // (…and where the file binds the variable elsewhere, it is taken by the id the REST file gives, with no import)
  const k40 = '0123456789abcdef0123456789abcdef01234567', ids = variableIdsOf({ children: [{ boundVariables: { paddingTop: { type: 'VARIABLE_ALIAS', id: `VariableID:${k40}/0:4556` } } }] });
  ok('the file\'s variable ids by key, from its REST JSON', ids[k40] === `VariableID:${k40}/0:4556`, JSON.stringify(ids));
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
  const asked = offersOf({ rows: [{ rule: 'screen-unbound', ...w }] }, { variables: [{ name: 'S/x', key: 'kx', collection: w.offered.find((o) => o.modes).modes[0], type: 'FLOAT', value: 8, scopes: ['ALL_SCOPES'] }], styles: [] });
  ok('…and none of that collection is ranked for it, the mode said', asked.groups.some((g) => /another mode of/.test(g.note) && !g.alternatives.length), JSON.stringify(asked));
  ok('…a layer showing another mode of the collection is offered, never bound', !w.written && w.bound.length === 0 && w.offered.some((o) => /another mode/.test(o.why)) && !(b2.boundVariables || {}).paddingTop, JSON.stringify(w));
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
// ---- the review of 1.15.0: every layer the finder names comes back as a row, with why
const home = (box, o) => { const screen = F('FRAME', 'Home', '1:1', { fills: [], strokes: [], children: [].concat(box) }), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]); return { screen, fig, L: load(fig, o) }; };
const pad = (id, v = 40, o = {}) => F('FRAME', 'Box ' + id, id, { layoutMode: 'VERTICAL', paddingTop: v, fills: [], strokes: [], ...o });
{
  // (finding 7: dry planned 2 bound where the write bound none)
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig);
  box.resolvedVariableModes = { C1: 'dark' };
  const get = fig.variables.importVariableByKeyAsync; fig.variables.importVariableByKeyAsync = async (k) => ({ ...(await get(k)), variableCollectionId: 'C1' });
  fig.variables.getVariableCollectionByIdAsync = async (id) => ({ id, name: 'Semantic', defaultModeId: 'light' });
  const d = await L.relinkScreen(screen, candidates, {}), w = await L.relinkScreen(screen, candidates, { write: true });
  ok('dry plans what the write does: a layer showing another mode is offered in both', d.bound.length === 0 && w.bound.length === 0 && d.offered.length === w.offered.length && d.offered.filter((o) => /another mode/.test(o.why)).length === 2, JSON.stringify(d));
}
{
  // (finding 5: after a miss the planned rows vanished)
  const a = pad('1:2'), b = pad('1:3'), c = pad('1:4'), { screen, L } = home([a, b, c]);
  const set = b.setBoundVariable.bind(b); b.setBoundVariable = (k, v) => { set(k, v); if (v) b[k] = 41; };
  const w = await L.relinkScreen(screen, candidates, { write: true });
  ok('a write that misses: every planned value offered with why, the one written first said put back', w.restored && w.bound.length === 0 && w.offered.map((o) => o.id).sort().join() === '1:2,1:3,1:4' && w.offered.every((o) => o.key && o.why) && /put back/.test(w.offered.find((o) => o.id === '1:2').why) && /not reached/.test(w.offered.find((o) => o.id === '1:4').why) && a.paddingTop === 40 && !(a.boundVariables || {}).paddingTop, JSON.stringify(w));
}
{
  // (one variable that cannot be imported leaves its own value alone)
  const { screen, fig, L } = home([pad('1:2'), F('FRAME', 'Line', '1:3', { fills: [], strokes: [solid] })]), get = fig.variables.importVariableByKeyAsync;
  fig.variables.importVariableByKeyAsync = (k) => (k === 'k40' ? Promise.reject(new Error('not published')) : get(k));
  const w = await L.relinkScreen(screen, candidates, { write: true });
  ok('one variable that cannot be imported: its value offered, the others bound', w.bound.length === 1 && w.offered.length === 1 && /not published/.test(w.offered[0].why), JSON.stringify(w));
}
{
  // (finding 9: a layer not found had no row; 0.9345 is not #eeeeee, 0.9333)
  const { screen, fig, L } = home([pad('1:2'), pad('1:3')]), get = fig.getNodeByIdAsync, find = screen.findOne;
  fig.getNodeByIdAsync = async (id) => (id === '1:3' ? null : get(id)); screen.findOne = function (p) { const x = find.call(this, p); return x && x.id === '1:3' ? null : x; };
  const d = await L.relinkScreen(screen, candidates, {});
  ok('a layer that can no longer be found is offered, saying so', d.bound.length === 1 && d.offered.length === 1 && d.offered[0].id === '1:3' && /no longer be found/.test(d.offered[0].why), JSON.stringify(d));
  ok('…and is a gap of the run', d.unstated.gaps.length === 1 && d.unstated.gaps[0].at === '1:3' && d.unstated.gaps[0].why === d.offered[0].why, JSON.stringify(d.unstated));
  const near = home(F('FRAME', 'Line', '1:2', { fills: [], strokes: [{ ...solid, color: { r: 0.9345, g: 0.9345, b: 0.9345 } }] })), n1 = await near.L.relinkScreen(near.screen, candidates, { write: true });
  const noise = home(F('FRAME', 'Line', '1:2', { fills: [], strokes: [{ ...solid, color: { r: 0.93333, g: 0.93334, b: 0.93333 } }] })), n2 = await noise.L.relinkScreen(noise.screen, candidates, { write: true });
  ok('a colour a fraction of a step away is another colour; float noise is not', n1.bound.length === 0 && n1.offered.length === 1 && n2.bound.length === 1, JSON.stringify([n1, n2]));
}
{
  // (report de4e319e's class: a timer can fire a moment before the clock reaches the deadline; here the clock never moves)
  const clock = Date.now, frozen = clock(); Date.now = () => frozen; globalThis.__toolkitDeadline = frozen + 10000 + 30;
  let late, cut, own; try { await RELINK.within(() => new Promise(() => {}), 5).catch(() => {}); own = RELINK.over(); await RELINK.within(() => new Promise(() => {}), 4000).catch((e) => { late = e.late; }); cut = RELINK.over(); } finally { Date.now = clock; delete globalThis.__toolkitDeadline; }
  ok('a wait cut to the call\'s time has used it up, whatever the clock says when its timer fires; one ended by its own limit has not', late === true && cut === true && own === false && RELINK.over() === false, JSON.stringify([late, cut, own]));
}
{
  // (the call's deadline: what is not reached says so)
  const { screen, L } = home([pad('1:2'), pad('1:3')]); globalThis.__toolkitDeadline = Date.now() + 5000;
  const d = await L.relinkScreen(screen, candidates, { write: true }); delete globalThis.__toolkitDeadline;
  ok('past the call\'s time: each value offered, to run again, nothing written', d.bound.length === 0 && d.offered.length === 2 && d.offered.every((o) => /run again/.test(o.why)), JSON.stringify(d));
}
const SESSION = await import('../scripts/session.mjs');
const runs = (fig, code) => new (Object.getPrototypeOf(async () => {}).constructor)('figma', code)(fig);
{
  // (finding 1: a foreign variable or text style vanished, the audit's 2 a relink's 0)
  ok('the finder is given each kind of published key that was read, an unread one left out', typeof SESSION.foreignGiven === 'function' && Object.keys(SESSION.foreignGiven({ named: [], components: ['c'], variables: [], styles: ['s'], unread: [{ kind: 'variables', why: '403' }] }).sources).join() === 'components,styles');
}
{
  const text = F('TEXT', 'Note', '1:9', { characters: 'Hi', textStyleId: 'S:far', fontName: { family: 'Inter', style: 'Bold' }, fontSize: 16, fills: [] }), { screen, fig } = home(text);
  fig.getStyleByIdAsync = async (id) => ({ id, key: 'far', name: 'Their body', remote: true, type: 'TEXT' });
  const r = await runs(fig, relinkScript({ only: [screen.id], given: { official: [], sources: { components: [], styles: ['ours'] } }, rules: { [screen.id]: ['screen-foreign'] } }));
  ok('…a text style of another library comes back as a row, counted', r.rows.length === 3 && r.rows[2].offered.length === 1 && r.rows[2].offered[0].why === 'no text style of that name' && r.rows[2].found === 1 && r.rows[0].found === 0 && r.rows[1].found === 0 && !r.short, JSON.stringify(r));
}
// ---- a variable from another library
const rgb = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); return { r, g, b, a: 1 }; };
const alias = (id) => ({ type: 'VARIABLE_ALIAS', id });
// (theirs `far…`, ours by the snapshot's keys; `shows`: what one shows on a layer, where that is not its stored value)
const abroad = (box, far, { shows = {}, ours = candidates, onBind } = {}) => {
  const h = home(box), all = new Map();
  const add = (key, name, type, value, remote = true) => all.set('V:' + key, { id: 'V:' + key, key, name, remote, resolvedType: type, variableCollectionId: 'C:' + key, resolveForConsumer: () => { const v = key in shows ? shows[key] : value; if (v instanceof Error) throw v; return { value: v, resolvedType: type }; } });
  for (const c of ours) add(c.key, c.name, c.type, c.type === 'COLOR' ? rgb(c.value) : c.value);
  for (const [key, name, type, value] of far) add(key, name, type, value);
  h.fig.variables.getVariableByIdAsync = async (id) => all.get(id) || null;
  h.fig.variables.importVariableByKeyAsync = async (key) => { h.imports = (h.imports || 0) + 1; const v = all.get('V:' + key); if (!v) throw new Error('no variable ' + key); return v; };
  h.fig.variables.getVariableCollectionByIdAsync = async (id) => ({ id, name: /^C:(far|kf?40|k24|kg24)/.test(id) ? 'Global' : 'Semantic', defaultModeId: 'd' });
  for (const n of [].concat(box)) { const bind = n.setBoundVariable; n.setBoundVariable = function (p, v) { if (bind) bind.call(this, p, v); else this.boundVariables = { ...this.boundVariables, [p]: alias(v.id) }; if (v && typeof this[p] === 'number') this[p] = v.resolveForConsumer(this).value; if (onBind) onBind(this, p, v); }; }
  const sources = { variables: new Set(ours.map((c) => c.key)) };
  return { ...h, all, run: (o = {}) => h.L.relinkForeignVariables(h.screen, ours, { sources, ...o }) };
};
const farPad = (id, key = 'far40', o = {}) => pad(id, 40, { boundVariables: { paddingTop: alias('V:' + key) }, ...o });
const FAR40 = ['far40', 'Spacing/40', 'FLOAT', 40];
{
  const box = farPad('1:2'), h = abroad(box, [FAR40]), d = await h.run();
  ok('a variable from another library, the official one of its name showing the same: planned, nothing written', d.dry && d.rebound.length === 1 && d.rebound[0].to === 'Spacing/40' && d.rebound[0].what === 'variable' && d.rebound[0].field === 'paddingTop' && box.boundVariables.paddingTop.id === 'V:far40', JSON.stringify(d));
  const un = await h.run({ write: true, approved: {} });
  ok('…not in the dry run the go was given on: offered, nothing written', !un.rebound.length && /not in the dry run/.test(un.offered[0].why) && box.boundVariables.paddingTop.id === 'V:far40', JSON.stringify(un));
  const w = await h.run({ write: true });
  ok('…written: bound to ours, its value as it was', w.written && box.boundVariables.paddingTop.id === 'V:k40' && box.paddingTop === 40, JSON.stringify(w));
  ok('…run again: nothing from another library left', !(await h.run()).rebound.length);
}
{
  // (what one read gives, taken away after the finder has seen it; two of ours of one name, neither or one to be read)
  const twice = [...candidates, { ...candidates.find((c) => c.key === 'k40'), key: 'k40b', collection: 'Semantic' }], gaps = (r) => r.unstated.gaps.map((g) => [g.kind, g.why].join(': '));
  const go = async (change, ours = candidates, o, box = farPad('1:2'), far = [FAR40]) => { const h = abroad(box, far, { ours }); const undo = change && change(h, box); const r = await h.run(o); if (undo) undo(); return r; };
  const blind = await go((h) => { const was = FCA.composedFrame, get = h.fig.variables.getVariableByIdAsync; FCA.composedFrame = async (...a) => { const r = await was(...a); h.fig.variables.getVariableByIdAsync = async () => null; return r; }; return () => { FCA.composedFrame = was; h.fig.variables.getVariableByIdAsync = get; }; });
  ok('a layer whose variable can no longer be read: not judged, and a gap', /^not judged: /.test(blind.offered[0].why) && gaps(blind).length === 1, JSON.stringify(blind));
  const refuse = (keys) => (h) => { h.fig.variables.getVariableCollectionByIdAsync = async (id) => ({ id, name: 'Elsewhere', defaultModeId: 'd' }); for (const k of keys) h.all.delete('V:' + k); };
  const both = await go(refuse(['k40', 'k40b']), twice), one = await go(refuse(['k40b']), twice), none = await go(refuse([]), twice);
  ok('two of its name and neither can be imported: offered, and a gap saying why', /^2 variables have that name/.test(both.offered[0].why) && gaps(both).length === 1 && /no variable k40/.test(gaps(both)[0]), JSON.stringify(both));
  ok('…one of the two is a gap too; both read are the person\'s to pick', gaps(one).length === 1 && /no variable k40b/.test(gaps(one)[0]) && !gaps(none).length, JSON.stringify([one, none]));
  const lost = await go((h) => { h.fig.variables.getVariableCollectionByIdAsync = async () => null; }, twice);
  ok('two of its name, and its own collection cannot be read to tell them apart: a gap', gaps(lost).length === 1 && /collection/.test(gaps(lost)[0]), JSON.stringify(lost));
  const mode = await go((h, box) => { box.resolvedVariableModes = { 'C:gone': 'm' }; const get = h.fig.variables.getVariableCollectionByIdAsync; h.fig.variables.getVariableCollectionByIdAsync = async (id) => (id === 'C:gone' ? null : get(id)); });
  ok('a mode of a collection nobody can read: the row stands, and the mode is a gap', mode.rebound.length === 1 && gaps(mode).length === 1 && /^mode: /.test(gaps(mode)[0]), JSON.stringify(mode));
  const twoRows = await (async () => { const box = farPad('1:2'); box.paddingLeft = 16; box.boundVariables = { ...box.boundVariables, paddingLeft: alias('V:far16') }; return go((h) => { box.resolvedVariableModes = { 'C:gone': 'm' }; const get = h.fig.variables.getVariableCollectionByIdAsync; h.fig.variables.getVariableCollectionByIdAsync = async (id) => (id === 'C:gone' ? null : get(id)); }, candidates, {}, box, [FAR40, ['far16', 'Spacing/16', 'FLOAT', 16]]); })();
  ok('…named once, however many of the layer\'s fields ask for it', twoRows.rebound.length + twoRows.offered.length === 2 && gaps(twoRows).filter((g) => /^mode: /.test(g)).length === 1, JSON.stringify(twoRows));
  const stale = await go(null, candidates, { picks: { 'screen-foreign|1:2|paddingTop': { take: 'k40', name: 'Spacing/40', shown: 'old' } } });
  ok('one that shows the same, with a pick made on what it showed before: never said to show another value', !stale.rebound.length && !/another value/.test(stale.offered[0].why) && /changed since the pick/.test(stale.offered[0].refused) && !gaps(stale).length, JSON.stringify(stale));
}
{
  // (an opacity variable counts to 100, the layer's opacity to 1)
  const ours = [{ key: 'kop', name: 'Opacity/half', collection: 'Global', type: 'FLOAT', value: 60, scopes: ['OPACITY'] }];
  const box = pad('1:2', 40, { opacity: 0.5, boundVariables: { opacity: alias('V:farop') } });
  const h = abroad(box, [['farop', 'Opacity/half', 'FLOAT', 50]], { ours, onBind: (n, p, v) => { if (p === 'opacity') n.opacity = v.resolveForConsumer(n).value / 100; } });
  const d = await h.run(), { offersOf, picksOf } = await import('../scripts/offers.mjs');
  const offers = offersOf({ rows: [{ rule: 'screen-foreign', ...d }] }, { variables: ours, styles: [] }); offers.groups[0].pick = 'Opacity/half';
  const w = await h.run({ write: true, picks: picksOf(offers) });
  ok('an opacity variable picked: bound, read back as a hundredth of its value', w.written && box.boundVariables.opacity.id === 'V:kop' && box.opacity === 0.6, JSON.stringify([d, w]));
}
{
  const box = farPad('1:2', 'far40', { paddingBottom: 40 }); box.boundVariables.paddingBottom = alias('V:far40');
  const h = abroad(box, [FAR40]), w = await h.run({ write: true });
  ok('one variable in two fields of a layer: one row, both rebound', w.rebound.length === 1 && w.rebound[0].field === 'paddingTop, paddingBottom' && ['paddingTop', 'paddingBottom'].every((p) => box.boundVariables[p].id === 'V:k40'), JSON.stringify(w));
}
{
  // (two libraries' variables of one name on one layer: a finding and a row each)
  const box = farPad('1:2', 'far40', { paddingBottom: 40 }); box.boundVariables.paddingBottom = alias('V:farB');
  const h = abroad(box, [FAR40, ['farB', 'Spacing/40', 'FLOAT', 40]]), w = await h.run({ write: true });
  ok('two variables of one name, from two libraries: a row each, both rebound', w.rebound.length === 2 && !w.short && box.boundVariables.paddingTop.id === 'V:k40' && box.boundVariables.paddingBottom.id === 'V:k40', JSON.stringify(w));
}
{
  // (the value on the screen decides, never the stored one: ours shows 48 here, in the mode the layer is in)
  const box = farPad('1:2'), h = abroad(box, [FAR40], { shows: { k40: 48 } }), w = await h.run({ write: true }), o = w.offered[0] || {};
  ok('the one of its name shows another value here: offered with both values, nothing written', !w.written && /another value/.test(o.why) && o.candidates[0].differs[0].from === 40 && o.candidates[0].differs[0].to === 48 && box.boundVariables.paddingTop.id === 'V:far40', JSON.stringify(w));
  const offers = offersOf({ rows: [{ rule: 'screen-foreign', ...w }] }, { variables: candidates, styles: [] }), g = offers.groups[0];
  ok('…offers: the one of its name first, then the nearest values, each to pick', g.alternatives[0].name === 'Spacing/40' && g.alternatives[0].key === 'k40' && /40 → 48/.test(g.alternatives[0].off) && g.alternatives.slice(1).every((a) => a.rank > 1 && a.key !== 'k40') && /variable of the same name/.test(g.by), JSON.stringify(g));
  const { picksOf } = await import('../scripts/offers.mjs'); g.pick = 'Spacing/40';
  const picks = picksOf(offers), p = await h.run({ write: true, picks });
  ok('…picked: bound, showing its own value, the row naming the pick', p.written && p.rebound[0].pick === 'Spacing/40' && box.boundVariables.paddingTop.id === 'V:k40' && box.paddingTop === 48, JSON.stringify([picks, p]));
}
{
  const box = farPad('1:2'), h = abroad(box, [['far40', 'Their/40', 'FLOAT', 40]]), d = await h.run(), o = d.offered[0] || {};
  ok('no variable of its name: offered, saying its value, type and scope to rank by', /no variable of that name/.test(o.why) && o.value === 40 && o.type === 'FLOAT' && o.scope === 'GAP', JSON.stringify(d));
  const offers = offersOf({ rows: [{ rule: 'screen-foreign', ...d }] }, { variables: candidates, styles: [] }), g = offers.groups[0], { picksOf } = await import('../scripts/offers.mjs'); g.pick = 'Spacing/40';
  const p = await h.run({ write: true, picks: picksOf(offers) });
  ok('…a near one picked: bound', p.written && box.boundVariables.paddingTop.id === 'V:k40', JSON.stringify([g, p]));
  const kept = farPad('1:2'), k = abroad(kept, [['far40', 'Their/40', 'FLOAT', 40]]), r = await k.run({ write: true, picks: { 'screen-foreign|1:2|paddingTop': { take: 'keep', name: 'keep', shown: 'x', screen: '1:1' } } });
  ok('…"keep": left as it is', !r.written && r.offered[0].why === 'kept as it is, as picked' && kept.boundVariables.paddingTop.id === 'V:far40', JSON.stringify(r));
}
{
  // (colours: a fill of a shape, a text's fill, a gradient and a paint whose colour a style gives)
  const paint = (id) => ({ ...solid, boundVariables: { color: alias(id) } }), far = ['farS', 'Colour/Stroke/soft', 'COLOR', rgb('#eeeeee')];
  const box = pad('1:2', 0, { strokes: [paint('V:farS')] }), h = abroad(box, [far]), w = await h.run({ write: true });
  ok('a colour bound to another library: its paint rebound, the colour as it was', w.written && box.strokes[0].boundVariables.color.id === 'V:kstroke' && box.strokes[0].color.r === solid.color.r, JSON.stringify(w));
  const grad = { type: 'GRADIENT_LINEAR', visible: true, gradientStops: [{ color: solid.color, position: 0, boundVariables: { color: alias('V:farS') } }] };
  const g = await abroad(pad('1:2', 0, { strokes: [grad] }), [far]).run({ write: true });
  ok('…in a gradient: offered by hand', !g.written && /in a gradient/.test((g.offered[0] || {}).why), JSON.stringify(g));
  const s = await abroad(pad('1:2', 0, { strokes: [paint('V:farS')], strokeStyleId: 'S:1' }), [far]).run({ write: true });
  ok('…its colour given by a style: offered by hand', !s.written && s.offered.every((o) => /comes from a style/.test(o.why)), JSON.stringify(s));
}
{
  const a = farPad('1:2'), b = farPad('1:3'), h = abroad([a, b], [FAR40], { onBind: (n, p, v) => { if (n === b && v.key === 'k40') n[p] = 41; } }), w = await h.run({ write: true });
  ok('a write that reads back wrong: every one bound to its old variable again, said', !w.written && w.restored && !w.stop && w.offered.length === 2 && [a, b].every((n) => n.boundVariables.paddingTop.id === 'V:far40' && n.paddingTop === 40), JSON.stringify(w));
}
{
  const r = await abroad(farPad('1:2'), [FAR40], { shows: { far40: new Error('gone') } }).run({ write: true });
  ok('a value that cannot be read: not judged, never bound', !r.written && /^not judged: /.test(r.offered[0].why), JSON.stringify(r));
  const str = await abroad(F('TEXT', 'Note', '1:2', { characters: 'Hi', textStyleId: '', fontName: { family: 'Inter', style: 'Bold' }, fills: [], boundVariables: { fontFamily: [alias('V:farF')] } }), [['farF', 'Font/Body', 'STRING', 'Inter']]).run({ write: true });
  ok('a font family: offered by hand, the stored tokens hold none', !str.written && /string variable/.test((str.offered[0] || {}).why), JSON.stringify(str));
}
{
  // (the printed script: the answers of all three steps of the rule are accounted for together)
  const h = abroad(farPad('1:2'), [['far40', 'Their/40', 'FLOAT', 40]]), given = { official: [], sources: { variables: candidates.map((c) => c.key) }, candidates, styles: [] };
  const r = await runs(h.fig, relinkScript({ only: ['1:1'], given: { ...given, picks: { 'screen-foreign|1:2|paddingTop': { take: 'keep', name: 'keep', shown: 'x', screen: '1:1' } } }, rules: { '1:1': ['screen-foreign'] } }));
  ok('a "keep" the variable step took is not said unused by the parts step', !r.unused && !r.short && r.rows[1].offered[0].pick === 'keep', JSON.stringify(r));
}
{
  // (picked, and the call ran out of time before its layer was read: said as that, never as settled)
  const h = abroad(farPad('1:2'), [['far40', 'Their/40', 'FLOAT', 40]]), given = { official: [], sources: { variables: candidates.map((c) => c.key) }, candidates, styles: [] };
  globalThis.__toolkitDeadline = Date.now() + 5000;
  const r = await runs(h.fig, relinkScript({ only: ['1:1'], given: { ...given, picks: { 'screen-foreign|1:2|paddingTop': { take: 'k40', name: 'Spacing/40', shown: 'x', screen: '1:1' } } }, rules: { '1:1': ['screen-foreign'] } })); delete globalThis.__toolkitDeadline;
  ok('a variable\'s pick not reached in time: said to run again', r.unused && r.unused.length === 1 && /run again/.test(r.unused[0].why), JSON.stringify(r));
}
{
  // (a text styled in parts, whose part with no style binds its size to another library)
  const t = F('TEXT', 'Note', '1:2', { characters: 'Hi you', textStyleId: Symbol('mixed'), fontName: { family: 'Inter', style: 'Bold' }, fills: [] });
  const h = abroad(t, [['farP', 'Font/Size/40', 'FLOAT', 40]]); h.fig.getStyleByIdAsync = async () => null;
  t.getStyledTextSegments = () => [{ fills: [], textStyleId: 'S:own', boundVariables: { fontSize: alias('V:its') } }, { fills: [], textStyleId: '', boundVariables: { fontSize: alias('V:farP') } }, { fills: [], textStyleId: '', boundVariables: { fontSize: alias('V:farP') } }];
  const r = await h.run({ write: true });
  ok('a type field bound in parts of a text: offered by hand, never passed over', r.offered.length === 1 && r.offered[0].field === 'fontSize' && /in parts of the text/.test(r.offered[0].why) && !r.short, JSON.stringify(r));
}
{
  // (a step that loses a layer is caught by the script's own count; finding 10: a thrown step's row has its key)
  const twist = (code, to) => { const at = code.indexOf('return { relinkScreen'); assert.ok(at > 0); return code.slice(0, at) + `return { relinkScreen: async (s) => { ${to} } };\n` + code.slice(at); };
  const make = () => { const h = home([pad('1:2'), pad('1:3')]); return { ...h, code: relinkScript({ only: ['1:1'], given: { candidates }, rules: { '1:1': ['screen-unbound'] } }) }; };
  const a = make(), lost = await runs(a.fig, twist(a.code, 'await FCA.composedFrame(s, [], {}); return { id: s.id, bound: [], offered: [] };'));
  ok('fewer rows back than the finder named: said, with the count', lost.short && lost.short.length === 1 && lost.short[0].rule === 'screen-unbound' && /^2 of the 2 layers/.test(lost.short[0].why), JSON.stringify(lost));
  const b = make(), threw = await runs(b.fig, twist(b.code, 'throw new Error("no");'));
  ok('a step that throws: its row has the audit\'s key and why', threw.rows[0].left && threw.rows[0].left.key === 'screen-unbound|1:1' && threw.rows[0].left.why === 'no', JSON.stringify(threw));
}
// (report 3357aa0a: a part whose component never answers held the finder, and the call with it, for good)
for (const write of [false, true]) {
  const far = F('INSTANCE', 'Far', '2:2', { fills: [], strokes: [], children: [] }), { screen, fig } = home(pad('1:2'));
  const other = F('FRAME', 'Stuck', '2:1', { fills: [], strokes: [], children: [far] }); screen.parent.appendChild(other);
  let asked = 0; far.getMainComponentAsync = () => { asked++; return new Promise(() => {}); };
  const all = SESSION.RELINK_RULES, given = { candidates, styles: [], official: [], sources: {}, comments: { ids: [] } };
  const code = relinkScript({ only: ['1:1', '2:1'], given, write, rules: { '1:1': ['screen-unbound'], '2:1': all } });
  globalThis.__toolkitDeadline = Date.now() + 10000 + 1500; const from = Date.now(), r = await runs(fig, code); delete globalThis.__toolkitDeadline;
  const stuck = r.rows.filter((x) => x.id === '2:1'), steps = SESSION.relinkSource().steps.length, run = write ? 'a write' : 'a dry run';
  ok(`a part that never answers, ${run}: the call ends in time, each step says to run that screen again, by its key`, asked > 0 && Date.now() - from < 8000 && stuck.length === steps && stuck.every((x) => x.left && x.left.key === x.rule + '|2:1' && /run again/.test(x.left.why)), JSON.stringify(r));
  ok(`…and the screen read before it keeps its row, ${run}`, r.rows[0].id === '1:1' && r.rows[0].bound.length === 1 && !r.short, JSON.stringify(r));
}
{
  // (the finder the first step stopped waiting for answers while the second one waits: not the second one's count)
  const far = F('INSTANCE', 'Far', '1:3', { fills: [], strokes: [], children: [] }), { fig } = home([pad('1:2'), far]);
  let asked = 0, answer; far.getMainComponentAsync = () => { asked++; if (asked === 1) return new Promise((r) => { answer = r; }); if (asked === 2) { answer(null); return new Promise(() => {}); } return Promise.resolve(null); };
  const code = relinkScript({ only: ['1:1'], given: { candidates, official: [], sources: {} }, rules: { '1:1': ['screen-foreign', 'screen-unbound'] } });
  globalThis.__toolkitDeadline = Date.now() + 10000 + 300; const r = await runs(fig, code); delete globalThis.__toolkitDeadline;
  ok('…a late answer is counted in no other step', asked >= 2 && r.rows.length === 4 && r.rows.slice(0, 2).every((x) => x.left && !('found' in x)) && r.rows[2].found === 0 && r.rows[3].found === 1 && !r.short, JSON.stringify({ asked, r }));
}
{
  // (two of one name: the first on a paint that does not show, which the finder passes over)
  const ours = [{ key: 'kline', name: 'Line/soft', collection: 'Global', type: 'COLOR', value: '#eeeeee', scopes: ['ALL_SCOPES'] }], bound = (id, more) => ({ ...solid, ...more, boundVariables: { color: alias(id) } });
  const box = pad('1:2', 0, { fills: [bound('V:farHid', { visible: false })], strokes: [bound('V:farSeen')], strokeWeight: 1 });
  const h = abroad(box, [['farHid', 'Line/soft', 'COLOR', rgb('#eeeeee')], ['farSeen', 'Line/soft', 'COLOR', rgb('#eeeeee')]], { ours }), r = await h.run({ write: true });
  ok('two variables of one name, the first on a hidden paint: the one that shows is rebound', r.rebound.length === 1 && r.rebound[0].field === 'strokes[0]' && box.strokes[0].boundVariables.color.id === 'V:kline' && box.fills[0].boundVariables.color.id === 'V:farHid' && r.rebound[0].take === 'kline', JSON.stringify([r, box.fills, box.strokes]));
}
for (const [what, takes] of [['the value picked', true], ['another value', false], ['no number', null]]) {
  const ours = [{ key: 'klh', name: 'Line/body', collection: 'Global', type: 'FLOAT', value: 28, scopes: ['LINE_HEIGHT'] }], font = { family: 'Inter', style: 'Regular' };
  const t = F('TEXT', 'Title', '1:2', { characters: 'Hello', fontName: font, fontSize: 16, textStyleId: '', fills: [], strokes: [], lineHeight: { unit: 'PIXELS', value: 24 }, boundVariables: { lineHeight: alias('V:farlh') } });
  const h = abroad(t, [['farlh', 'Line/body', 'FLOAT', 24]], { ours, onBind: (x, p, v) => { x.lineHeight = v.id === 'V:farlh' ? { unit: 'PIXELS', value: 24 } : takes === null ? { unit: 'AUTO' } : { unit: 'PIXELS', value: takes ? 28 : 99 }; } });
  const { offersOf, picksOf } = await import('../scripts/offers.mjs'), offers = offersOf({ rows: [{ rule: 'screen-foreign', ...await h.run() }] }, { variables: ours, styles: [] }); offers.groups[0].pick = 'Line/body';
  const w = await h.run({ write: true, picks: picksOf(offers) });
  ok('a line height\'s variable picked, read back as ' + what + ': ' + (takes ? 'done' : 'a miss, put back'), takes ? w.written && t.lineHeight.value === 28 : !w.written && w.restored && /put back/.test(w.offered[0].why) && t.lineHeight.value === 24, JSON.stringify([offers.groups, w]));
}
// ---- a person edits while a run judges (the second review of 2026-12-22)
{
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig), get = fig.variables.importVariableByKeyAsync;
  fig.variables.importVariableByKeyAsync = async (k) => { box.paddingTop = 41; return get(k); };
  const w = await L.relinkScreen(screen, candidates, { write: true });
  ok('a value changed while it was being judged: offered, the new value left alone, the rest bound', box.paddingTop === 41 && !(box.boundVariables || {}).paddingTop && w.bound.length === 1 && w.offered.some((o) => o.field === 'paddingTop' && o.why === RELINK.MOVED), JSON.stringify(w));
}
{
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig), get = fig.variables.importVariableByKeyAsync;
  fig.variables.importVariableByKeyAsync = async (k) => { box.boundVariables = { ...box.boundVariables, paddingTop: { type: 'VARIABLE_ALIAS', id: 'V:theirs' } }; return get(k); };
  const w = await L.relinkScreen(screen, candidates, { write: true });
  ok('…bound by the person meanwhile: their variable stays', box.boundVariables.paddingTop.id === 'V:theirs' && w.offered.some((o) => o.why === RELINK.MOVED), JSON.stringify(w));
}
{
  const box = farPad('1:2'), h = abroad(box, [FAR40]), get = h.fig.variables.importVariableByKeyAsync;
  h.fig.variables.importVariableByKeyAsync = async (k) => { box.paddingTop = 12; box.boundVariables = {}; return get(k); };
  const w = await h.run({ write: true });
  ok('another library\'s variable taken off meanwhile: offered, the person\'s value left', box.paddingTop === 12 && !box.boundVariables.paddingTop && !w.rebound.length && w.offered[0].why === RELINK.MOVED, JSON.stringify(w));
}
{
  // (the printed script: what the audit left out and the file are in its result; another file refuses)
  const h = abroad(farPad('1:2'), [FAR40]), given = { official: [], sources: { variables: candidates.map((c) => c.key) }, candidates, styles: [] }; h.fig.fileKey = 'F1';
  const gaps = { rows: [{ id: '3:3', left: { why: 'the audit could not judge it: late' } }], notRead: 'one left out' }, of = (file) => relinkScript({ only: ['1:1'], given, rules: { '1:1': ['screen-foreign'] }, file, gaps });
  const r = await runs(h.fig, of('F1')), no = await runs(h.fig, of('F2')).then(() => '', (e) => e.message);
  ok('a printed relink names its file and what the audit left out', r.file === 'F1' && r.notRead === 'one left out' && r.rows.at(-1).id === '3:3', JSON.stringify(r));
  ok('…and refuses a file the go was not given on', /another file \(F2\)/.test(no), no);
}
{
  // (what a step does not get in its time: said on its row, and tried once more by a dry run, that step alone)
  const world = () => home([pad('1:2'), pad('1:3')]), rules = { '1:1': ['screen-unbound', 'screen-text'] }, given = { candidates, styles: [{ name: 'Body', key: 'kb', family: 'Inter', weight: 'Bold', size: 16 }] };
  const timed = async (code, spare) => { if (spare !== null) globalThis.__toolkitDeadline = Date.now() + 10000 + spare; try { return await runs(world().fig, code); } finally { delete globalThis.__toolkitDeadline; } };
  const code = SESSION.relinkScript({ only: ['1:1'], given, rules });
  const cut = await timed(code, -5000), whole = await timed(code, null);
  ok('a step cut by the call\'s time says so on its row; one read in time says nothing', cut.rows.filter((r) => r.late).map((r) => r.rule).join() === 'screen-unbound' && whole.rows.every((r) => !('late' in r)), JSON.stringify([cut, whole]));
  const h = home([pad('1:2'), pad('1:3')], { hangs: true });
  RELINK.late(); const hung = await h.L.relinkScreen(h.screen, candidates, { importMs: 5 });
  ok('…nor does an import the library never answers, which another try would not mend', /enable the library/.test(hung.offered[0].why) && RELINK.late() === false, JSON.stringify(hung));
  const go = async (first, second, o = {}) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'late-')), state = path.join(dir, 's.json'), codes = [];
    const exec = async (svc, key, c, ms, say) => { const no = sendRefusal(key, { ...say, code: c }); if (no) throw new Error(no); if (c === 'return true;') { if (o.gone) throw new Error('not connected'); return true; } codes.push(c); if (/saveVersionHistoryAsync/.test(c)) return 'version' in o ? o.version : 'v1'; const r = codes.filter((x) => !/saveVersionHistoryAsync/.test(x)).length === 1 ? first : second; if (r instanceof Error) throw r; return r; };
    try { return { out: await SESSION.relinkBatches({ svc: {}, fileKey: 'f', screens: ['1:1'], state, given, rules, exec, ...o }), codes }; } finally { fs.rmSync(dir, { recursive: true }); }
  };
  const once = { write: false, rows: [{ rule: 'screen-text', id: '1:1', n: 1 }, { rule: 'screen-unbound', id: '1:1', n: 1, late: true }], short: [{ rule: 'screen-unbound', id: '1:1', why: 'x' }], unused: [{ rule: 'screen-text', id: 'a' }] };
  const read = await go(once, { rows: [{ rule: 'screen-unbound', id: '1:1', n: 2 }], unused: [{ rule: 'screen-text', id: 'b', why: 'its step did not run on this screen' }] });
  ok('a dry run asks a late step once more, alone, its answer in place of the first', read.codes.length === 2 && /rules = \{"1:1":\["screen-unbound"\]\}/.test(read.codes[1]) && read.out[0].rows.map((r) => r.rule + r.n).join() === 'screen-text1,screen-unbound2' && !read.out[0].short && read.out[0].unused.map((u) => u.id).join() === 'a' && read.out[0].file === 'f', JSON.stringify(read.out));
  const twice = await go(once, { rows: [{ rule: 'screen-unbound', id: '1:1', n: 2, late: true }] }), lost = await go(once, new Error('gone'));
  ok('…never a third time, and still said late', twice.codes.length === 2 && twice.out[0].rows[1].late === true, JSON.stringify(twice.out));
  ok('…a second try that fails keeps what the first read', lost.out[0].rows.length === 2 && lost.out[0].rows[1].late === true, JSON.stringify(lost.out));
  const cutOff = await go(once, new Error('gone'), { gone: true }).catch((e) => e.message);
  ok('…and where Figma is gone by then the run stops there, the screen read again on resume', /failed: gone .*not connected/.test(cutOff), JSON.stringify(cutOff));
  // (three steps share this rule: what a try read is counted over all its rows)
  const parts = (n, late) => ['swapped', 'rebound', 'restyled'].map((k, i) => ({ rule: 'screen-foreign', id: '1:1', [k]: i === 1 ? Array(n).fill({}) : [], offered: [], ...(late && i === 1 && { late: true }) }));
  const poorer = await go({ rows: parts(3, true) }, { rows: parts(1, true) }), fuller = await go({ rows: parts(3, true) }, { rows: parts(4, true) });
  ok('…a second try late again that read less leaves the first\'s rows, one that read more takes their place', [poorer, fuller].map((x) => x.out[0].rows.length + ':' + x.out[0].rows[1].rebound.length).join() === '3:3,3:4', JSON.stringify([poorer.out, fuller.out]));
  const left = await go({ rows: parts(3, true) }, { rows: [{ rule: 'screen-foreign', id: '1:1', left: { why: 'an import hung' } }] });
  ok('…and one that left the step whole, neither late nor failed, takes nobody\'s place', left.out[0].rows.length === 3 && left.out[0].rows[1].rebound.length === 3, JSON.stringify(left.out));
  const wrote = await go({ ...once, write: true }, null, { write: true, given: { ...given, approved: {} } });
  const unnamed = []; for (const version of [null, undefined, '']) unnamed.push(await go({ ...once, write: true }, null, { write: true, version, given: { ...given, approved: {} } }).catch((e) => e.message));
  ok('…and one whose version Figma does not name is refused, nothing written', unnamed.every((m) => /named no version when asked to save one of f, .*nothing was written/.test(m)), JSON.stringify(unnamed));
  ok('…and a write is never repeated', wrote.codes.length === 2 && /saveVersionHistoryAsync/.test(wrote.codes[0]) && wrote.out[0].rows[1].late === true, JSON.stringify(wrote.out));
}
{
  // (a layer refused or never answered is no layer gone, and one found on the screen all the same was not missed)
  const at = async (get, gone) => { const h = home(pad('1:2')), find = h.screen.findOne; h.fig.getNodeByIdAsync = get; if (gone) h.screen.findOne = () => null; RELINK.late(); const r = await h.L.relinkScreen(h.screen, candidates, { importMs: 5 }); h.screen.findOne = find; return [(r.offered[0] || {}).why, RELINK.late()]; };
  const no = await at(async () => { throw new Error('no access'); }, true), never = await at(() => new Promise(() => {}), true), none = await at(async () => null, true), here = await at(() => new Promise(() => {}), false);
  ok('a layer Figma refused, one it never gave, one gone and one found on the screen are told apart', /cannot be read: no access/.test(no[0]) && !no[1] && /did not answer in time/.test(never[0]) && never[1] && /no longer be found/.test(none[0]) && !none[1] && !here[0] && !here[1], JSON.stringify([no, never, none, here]));
}
{
  // (a collection refused says why in Figma's words, one that never came says so)
  const why = async (get) => { const h = home(pad('1:2')); h.fig.variables.getVariableCollectionByIdAsync = get; return (await h.L.relinkScreen(h.screen, candidates, { importMs: 5 })).offered[0].why; };
  const refused = await why(async () => { throw new Error('no access'); }), slow = await why(() => new Promise(() => {}));
  ok('a collection that cannot be read says whether Figma refused or did not answer', /cannot be read: no access/.test(refused) && /cannot be read: Figma did not answer in time/.test(slow), JSON.stringify([refused, slow]));
}
{
  // (the printed write read neither the file's comments nor the ids of the variables it binds)
  const k40 = '0123456789abcdef0123456789abcdef01234567', id = `VariableID:${k40}/0:4556`, doc = { document: { children: [{ boundVariables: { paddingTop: { type: 'VARIABLE_ALIAS', id } } }] } };
  const send = (no = []) => async (u) => { const c = /comments$/.test(u), bad = no.includes(c ? 'comments' : 'file'); return { ok: !bad, status: bad ? 403 : 200, json: async () => (c ? { comments: [{ client_meta: { node_id: '7:7' } }] } : doc) }; };
  const all = await SESSION.fileReads('K', { comments: true, token: 't', fetch: send() }), none = await SESSION.fileReads('K', { comments: true, token: 't', fetch: send(['file', 'comments']) });
  ok('the file\'s variables by id and its comments, read over REST', all.given.ids[k40] === id && all.given.comments.ids.join() === '7:7' && !all.unread.length, JSON.stringify(all));
  ok('…each that is refused named, no stop and no empty answer in its place', !('ids' in none.given) && none.unread.map((u) => u.kind).join() === 'variable ids,comments' && none.unread.every((u) => /403/.test(u.why)), JSON.stringify(none));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'print-')), at = (name, x) => { const f = path.join(dir, name); fs.writeFileSync(f, typeof x === 'string' ? x : JSON.stringify(x)); return f; };
  const net = at('net.mjs', `globalThis.fetch = async (u) => ({ ok: true, status: 200, json: async () => (/\\/files\\/\\w+\\/(?:versions|components|styles|variables)/.test(String(u)) ? { versions: [], meta: { components: [], styles: [], variables: {}, variableCollections: {} } } : ${JSON.stringify(doc)}) });`), stored = at('t.json', tokens), go = at('dry.json', [{ file: 'AnyFile', rows: [{ rule: 'screen-unbound', id: '1:1', bound: [] }] }]);
  const cli = (...a) => spawnSync(process.execPath, ['--import', pathToFileURL(net).href, path.join(HERE, '..', 'scripts', 'session.mjs'), '--relink', stored, '--screen', '1:1', ...a], { encoding: 'utf8', env: { ...process.env, FIGMA_TOKEN: 'none' } });
  const w = cli('--write', '--approved', go), d = cli();
  ok('a printed write carries them, its file named by the go', w.status === 0 && w.stdout.includes(id), w.stderr);
  { const AF = Object.getPrototypeOf(async function () {}).constructor, said = await new AF('figma', w.stdout)({ fileKey: 'AnyFile', saveVersionHistoryAsync: gives(null) }).then(() => '', (e) => e.message);
    ok('…and saves a version before anything else, stopping where Figma names none; a printed dry run saves none', w.stdout.includes('saveVersionHistoryAsync("Screens relink: before the write")') && /named no version when asked to save one of AnyFile, .*nothing was written/.test(said) && !/saveVersionHistoryAsync/.test(d.stdout), said); }
  ok('…and a printed dry run, no file named, says they were not read, in its result too', d.status === 0 && !d.stdout.includes(id) && /no file named/.test(d.stderr) && /no file named/.test(d.stdout), d.stderr);
  fs.rmSync(dir, { recursive: true });
}
console.log(`pass — ${n} of ${n} assertions`);
