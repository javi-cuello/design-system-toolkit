#!/usr/bin/env node
/* Testing the tests (README.md): m1-button's comparison, judge.mjs, run on hand-made fakes. A sound web component's
   computed values pass in silence; a wrong value, a dropped tie, a stray tie and a missing fact are each named. Exit 0
   when every fake is judged as it should be. Written by the test's hand. */
import { loadCase } from './case.mjs';
import { judge, tokenOf, ALIGN, cssAlign } from './judge.mjs';

const { expected } = loadCase();
const ties = {};
for (const c of expected.cases) for (const m of Object.values(c.values)) for (const a of Object.values(m)) { const t = tokenOf(a); if (t) ties[t] = `--${t.replace(/\./g, '-')}`; }

/* A sound web component's computed values, as m1-button reads them: each answer's value, each token's custom property. */
const sound = () => Object.fromEntries(expected.cases.map((c) => [c.name, Object.fromEntries(Object.entries(c.values).map(([mode, answers]) => [mode,
  Object.fromEntries(Object.entries(answers).map(([k, a]) => [k, { value: a.value === 'hug' && a.px !== undefined ? a.px : a.value, ...(tokenOf(a) ? { tie: ties[tokenOf(a)] } : {}) }]))]))]));

const first = expected.cases[0];
const plants = [
  { name: 'wrong value', key: 'A.pad.left', plant: (r) => { r[first.name].light['A.pad.left'].value = 15; }, said: /A\.pad\.left: wrong value/ },
  { name: 'dropped tie', key: 'A.ground', plant: (r) => { delete r[first.name].light['A.ground'].tie; }, said: /A\.ground: dropped tie/ },
  { name: 'stray tie', key: 'A.opacity', plant: (r) => { r[first.name].dark['A.opacity'].tie = '--plate-dark'; }, said: /A\.opacity: stray tie/ },
  { name: 'same-named icon', key: 'C.icon', plant: (r) => { r[first.name].light['C.icon'].value = { name: 'CaretIcon', key: '0f9e8d7c6b5a49382716f5e4d3c2b1a098765432' }; }, said: /C\.icon: wrong value.*0f9e8d7c/ },
  { name: 'missing fact', key: 'B.size', plant: (r) => { delete r[first.name].dark['B.size']; }, said: /B\.size: missing/ },
];

let bad = 0;
const s = judge(expected, sound(), ties, { leg: 'web component' });
if (s.faults.length || s.unchecked.length) { bad++; console.log(`sound web component: named ${s.faults.length + s.unchecked.length}, first: ${s.faults[0] || s.unchecked[0]}`); }
for (const p of plants) {
  const r = sound(); p.plant(r);
  const { faults } = judge(expected, r, ties, { leg: 'web component' });
  const hit = faults.filter((f) => p.said.test(f));
  if (hit.length === 1 && faults.length === 1) console.log(`${p.name}: named: ${hit[0]}`);
  else { bad++; console.log(`${p.name}: NOT named alone (${faults.length} fault(s)${faults[0] ? `, first: ${faults[0]}` : ''})`); }
}
/* The parts' alignment (translate-not-measure.md §3), each on a hand-made row of two parts read by the test's own map. */
const rows = [
  { name: 'margin: auto between two parts', row: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', parts: [{ marginStart: '0px', marginEnd: '0px', grow: '0' }, { marginStart: 'auto', marginEnd: '0px', grow: '0' }] }, is: 'space-between, center' },
  { name: 'space-between with a growing part', row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', parts: [{ marginStart: '0px', marginEnd: '0px', grow: '1' }, { marginStart: '0px', marginEnd: '0px', grow: '0' }] }, is: 'start, center' },
];
for (const r of rows) {
  const got = cssAlign(ALIGN, r.row);
  if (got === r.is) console.log(`${r.name}: read as ${got}`);
  else { bad++; console.log(`${r.name}: read as ${got}, not ${r.is}`); }
}
console.log(bad ? `test-judge: ${bad} fake(s) misjudged` : `test-judge: the sound fake passed in silence; ${plants.length} plants each named; ${rows.length} part alignments read`);
process.exitCode = bad ? 1 : 0;
