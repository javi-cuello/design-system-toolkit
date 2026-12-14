// Step 2's exact relinks (scripts/relink.js) on a stand-in Figma (tools/shared/fake-clone.mjs) with the audit's own
// finder (figma-components-audit's probes): each unbound value bound to its one variable, never a guess.
//   node skills/figma-screens-repair/tests/test-relink.mjs
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as FAKE from '../../../tools/shared/fake-clone.mjs';
import { variablesOf, relinkScript, variableIdsOf } from '../scripts/session.mjs';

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
  ok('an import that hangs leaves the screen as it was, with the step by hand, never a wait without end', /enable the library/.test(w.left || '') && w.restored && !w.stop && !(box.boundVariables || {}).paddingTop && Date.now() - t0 < 5000, JSON.stringify(w));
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
ok('the session prints one script for the screens, holding the candidates', /L\.relinkScreen/.test(relinkScript({ only: ['1:1'], candidates })) && /"Spacing\/40"/.test(relinkScript({ only: ['1:1'], candidates })));
console.log(`pass — ${n} of ${n} assertions`);
