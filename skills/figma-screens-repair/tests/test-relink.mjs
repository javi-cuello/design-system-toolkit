// Step 2's exact relinks (scripts/relink.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the audit's own
// finder (figma-components-audit's probes): each unbound value bound to its one variable, never a guess.
//   node skills/figma-screens-repair/tests/test-relink.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { offersOf, variablesOf } from '../scripts/offers.mjs';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import { relinkBatches, relinkRules, relinkScript, variableIdsOf } from '../scripts/session.mjs';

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
  // (the copy, 2026-12-14: an import by key hung past 120 s where the file had not enabled the library)
  const { box, screen } = screenOf(), fig = FAKE.figmaWith([F('PAGE', 'Flows', 'P1', { children: [screen] })]), L = load(fig, { hangs: true });
  const t0 = Date.now(), w = await L.relinkScreen(screen, candidates, { write: true, importMs: 50 });
  ok('an import that hangs leaves the screen as it was, with the step by hand, never a wait without end', /enable the library/.test((w.left || {}).why || '') && w.left.key === 'screen-unbound|' + screen.id && !w.written && !w.stop && !(box.boundVariables || {}).paddingTop && Date.now() - t0 < 5000, JSON.stringify(w));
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
  ok('…a text style of another library comes back as a row, counted', r.rows[0].offered.length === 1 && /text style/.test(r.rows[0].offered[0].why) && r.rows[0].found === 1 && !r.short, JSON.stringify(r));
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
  const stuck = r.rows.filter((x) => x.id === '2:1'), run = write ? 'a write' : 'a dry run';
  ok(`a part that never answers, ${run}: the call ends in time, each step says to run that screen again, by its key`, asked > 0 && Date.now() - from < 8000 && stuck.length === all.length && stuck.every((x) => x.left && x.left.key === x.rule + '|2:1' && /run again/.test(x.left.why)), JSON.stringify(r));
  ok(`…and the screen read before it keeps its row, ${run}`, r.rows[0].id === '1:1' && r.rows[0].bound.length === 1 && !r.short, JSON.stringify(r));
}
{
  // (the finder the first step stopped waiting for answers while the second one waits: not the second one's count)
  const far = F('INSTANCE', 'Far', '1:3', { fills: [], strokes: [], children: [] }), { fig } = home([pad('1:2'), far]);
  let asked = 0, answer; far.getMainComponentAsync = () => { asked++; if (asked === 1) return new Promise((r) => { answer = r; }); if (asked === 2) { answer(null); return new Promise(() => {}); } return Promise.resolve(null); };
  const code = relinkScript({ only: ['1:1'], given: { candidates, official: [], sources: {} }, rules: { '1:1': ['screen-foreign', 'screen-unbound'] } });
  globalThis.__toolkitDeadline = Date.now() + 10000 + 300; const r = await runs(fig, code); delete globalThis.__toolkitDeadline;
  ok('…a late answer is counted in no other step', asked >= 2 && r.rows.length === 2 && r.rows.every((x) => x.left && !('found' in x)) && !r.short, JSON.stringify({ asked, r }));
}
console.log(`pass — ${n} of ${n} assertions`);
