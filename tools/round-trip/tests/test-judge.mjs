#!/usr/bin/env node
/* Testing the tests (README.md): m1-button's comparison, judge.mjs, run on hand-made fakes. A sound web component's
   computed values pass in silence; a wrong value, a dropped tie, a stray tie and a missing fact are each named. Exit 0
   when every fake is judged as it should be. Written by the test's hand. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCase } from './case.mjs';
import { oneSideWords, checkGuess, checkRow } from './m2-button.mjs';
import { loadLists, uncovered } from './capabilities.mjs';
import { ariaRoles } from '../../shared/kb-facts.mjs';
import { reachesAnswers } from '../exit.mjs';
import { judge, tokenOf, ALIGN, cssAlign, figmaMode } from './judge.mjs';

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
  { name: 'margin: auto among three parts', row: { flexDirection: 'row', justifyContent: 'flex-start', alignItems: 'center', parts: [{ marginStart: '0px', marginEnd: '0px', grow: '0' }, { marginStart: 'auto', marginEnd: '0px', grow: '0' }, { marginStart: '0px', marginEnd: '0px', grow: '0' }] }, is: 'unmapped margin: auto among 3 parts, center' },
  { name: 'space-between with a growing part', row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', parts: [{ marginStart: '0px', marginEnd: '0px', grow: '1' }, { marginStart: '0px', marginEnd: '0px', grow: '0' }] }, is: 'start, center' },
];
for (const r of rows) {
  const got = cssAlign(ALIGN, r.row);
  if (got === r.is) console.log(`${r.name}: read as ${got}`);
  else { bad++; console.log(`${r.name}: read as ${got}, not ${r.is}`); }
}
/* Figma's mode, on hand-made layers: set, not set (judged as what Figma resolves to), and not read. A dark run that
   forgot to set dark is read as light, and a dark answer judged on it is wrong. */
const names = { 'm:1': 'light', 'm:2': 'dark' };
const layers = [
  { name: 'dark set on the layer', layer: { resolvedVariableModes: { c: 'm:2' }, explicitVariableModes: { c: 'm:2' } }, is: { mode: 'dark', said: 'set to dark' } },
  { name: 'dark forgotten', layer: { resolvedVariableModes: { c: 'm:1' }, explicitVariableModes: {} }, is: { mode: 'light', said: 'not set, Figma resolves to light' } },
  { name: 'mode not read', layer: { explicitVariableModes: {} }, is: { unread: 'not read: resolvedVariableModes holds no mode for c' } },
];
for (const l of layers) {
  const got = figmaMode(l.layer, 'c', names);
  if (JSON.stringify(got) === JSON.stringify(l.is)) console.log(`${l.name}: ${got.said || got.unread}`);
  else { bad++; console.log(`${l.name}: read as ${JSON.stringify(got)}, not ${JSON.stringify(l.is)}`); }
}
{ /* the forgotten dark run's reading lands under light, so the dark answer finds no reading and the light one a wrong value */
  const r = sound(), dark = figmaMode(layers[1].layer, 'c', names).mode;
  const asRead = { ...r, [first.name]: { [dark]: r[first.name].dark } };
  const { faults } = judge(expected, asRead, ties, { leg: 'figma' });
  if (faults.some((f) => f.includes(' · dark · ') && /missing/.test(f))) console.log(`dark forgotten: red, ${faults.length} fault(s)`);
  else { bad++; console.log('dark forgotten: NOT red'); }
}
/* exit.mjs's source scan, on a hand-made tool folder: a clean tool passes; one that reads the answers is named by file and line. */
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-scan-'));
  fs.writeFileSync(path.join(dir, 'round-trip.mjs'), "import fs from 'node:fs';\nexport const take = (d) => fs.readdirSync(d);\n");
  fs.mkdirSync(path.join(dir, 'tests')); fs.writeFileSync(path.join(dir, 'tests', 'm1.mjs'), "readJson('cases/go-button/expected.json');\n");
  const clean = reachesAnswers(dir);
  fs.mkdirSync(path.join(dir, 'lib')); fs.writeFileSync(path.join(dir, 'lib', 'peek.mjs'), "// a helper\nconst a = JSON.parse(fs.readFileSync(new URL('../tests/cases/go-button/expected.json', import.meta.url)));\n");
  const caught = reachesAnswers(dir);
  if (!clean.length && caught.length === 1 && caught[0] === 'the tool reaches for the answers: lib/peek.mjs:2') console.log(`planted read: named: ${caught[0]}`);
  else { bad++; console.log(`planted read: clean tool named ${clean.length}, planted read gave ${JSON.stringify(caught)}`); }
  fs.rmSync(dir, { recursive: true, force: true });
}
/* 2d: a neutral value type is no side's name; a CSS property as a value still is. */
{
  const neutral = oneSideWords({ facts: [{ id: 'F012', value: { type: 'color', value: '{plate.ground}' } }] }, 'GoButton.contract.json');
  const named = oneSideWords({ facts: [{ id: 'F012', value: { type: 'color', value: '{plate.ground}' }, field: 'background-color' }] }, 'GoButton.contract.json');
  if (!neutral.length && named.length === 1) console.log(`2d value.type "color": passes; a CSS name still named: ${named[0]}`);
  else { bad++; console.log(`2d value.type "color": named ${JSON.stringify(neutral)}; CSS name gave ${JSON.stringify(named)}`); }
}
/* No one library tells what is covered: a fake table and list of losses covering every entry of the three lists pass; one
   that misses a single entry, of the browser's list or of the button's, is refused naming it, and a loss with no reason, an entry left out with a placeholder and one
   left out with a kind REFERENCE.md does not list are each named. */
{
  const lists = await loadLists();
  /* The button's ARIA entries are aria-query's for the button role, no more and no fewer: a list kept by hand drifts from
     its source (report 1495498f: two states the vendored aria-query does not give the button were listed). */
  if (!lists.why) {
    const role = ariaRoles().roles?.button || {};
    const want = new Set([...(role.requiredProps || []), ...(role.props || [])]);
    const have = new Set(lists.button.filter((n) => n.startsWith('aria-')));
    const off = [...[...have].filter((n) => !want.has(n)).map((n) => `+${n}`), ...[...want].filter((n) => !have.has(n)).map((n) => `-${n}`)];
    if (off.length) { bad++; console.log(`button aria from its source: differs from aria-query: ${off.join(', ')}`); }
    else console.log(`ok: button aria from its source: ${have.size} entries, aria-query's`);
  }
  if (lists.why) { bad++; console.log(`capabilities: ${lists.why}`); }
  else {
    const half = (l) => Math.floor(l.length / 2);
    const rows = [{ word: 'w1', css: lists.css.slice(0, half(lists.css)), figma: lists.figma.slice(0, half(lists.figma)), html: lists.button.slice(0, half(lists.button)) }];
    const losses = { losses: lists.figma.slice(half(lists.figma)).map((name) => ({ list: 'figma', name, why: 'no CSS: Figma alone draws it' })), out: [...lists.css.slice(half(lists.css)).map((name) => ({ list: 'css', name, why: 'another kind: no button sets it' })), ...lists.button.slice(half(lists.button)).map((name) => ({ list: 'button', name, why: 'another kind: a link carries it' }))] };
    const whole = uncovered(lists, { rows }, losses);
    const gone = lists.css[lists.css.length - 1];
    const missed = uncovered(lists, { rows }, { ...losses, out: losses.out.filter((e) => !(e.list === 'css' && e.name === gone)) });
    const lost = lists.button[lists.button.length - 1];
    const missedButton = uncovered(lists, { rows }, { ...losses, out: losses.out.filter((e) => !(e.list === 'button' && e.name === lost)) });
    const bare = uncovered(lists, { rows }, { ...losses, losses: [{ ...losses.losses[0], why: '' }, ...losses.losses.slice(1)] });
    const withOut = (why) => uncovered(lists, { rows }, { ...losses, out: [{ ...losses.out[0], why }, ...losses.out.slice(1)] });
    const vague = withOut('another kind: TBD'), unkinded = withOut('not a button'), odd = withOut('nice: it is not needed');
    const one = (l, w) => l.length === 1 && l[0].includes(w);
    if (!whole.length && missed.length === 1 && missed[0] === `css: ${gone}` && missedButton.length === 1 && missedButton[0] === `button: ${lost}` && one(bare, 'with no reason') && one(vague, 'placeholder') && one(unkinded, 'not "<kind>: <words>"') && one(odd, 'the kind "nice"')) console.log(`capabilities: whole cover passes; a missed entry named: ${missed[0]}, ${missedButton[0]}; ${bare[0]}; ${vague[0]}; ${unkinded[0]}; ${odd[0]}`);
    else { bad++; console.log(`capabilities: whole cover named ${JSON.stringify(whole.slice(0, 3))}; missed entry gave ${JSON.stringify(missed.slice(0, 3))}, ${JSON.stringify(missedButton.slice(0, 3))}; no reason gave ${JSON.stringify(bare.slice(0, 3))}; placeholder gave ${JSON.stringify(vague)}; no kind gave ${JSON.stringify(unkinded)}; odd kind gave ${JSON.stringify(odd)}`); }
  }
}
/* A plant from the hidden list is named by its id alone: its why, word, place and path never reach the builder, while an open plant is named in full. */
{
  const c = loadCase();
  const SECRET = 'WHYSECRET', WORD = 'zzword', PLACE = 'zzplace/path', CSS = 'zz-css';
  const guess = { id: 'H4', why: SECRET, edit: [], names: [PLACE], never: [] };
  const row = { id: 'H5', why: SECRET, set: { row: [CSS], figma: 'b' } };
  const table = { doc: { rows: [{ word: WORD, css: CSS, figma: 'a' }] } };
  const runs = [{ code: 1, out: 'nothing' }, { code: 0, out: 'nothing' }, { code: 2, out: `${PLACE} ${WORD} broke` }];
  const lines = (hid) => [
    ...runs.flatMap((r) => checkGuess(c, guess, hid, { why: 'x' }, () => r)),
    ...runs.flatMap((r) => checkRow(table, row, hid, () => r)),
    ...checkRow(table, { ...row, set: { row: [WORD], figma: 'b' } }, hid, () => ({ code: 1, out: '' })),
    ...checkRow(table, { ...row, set: { row: [CSS], figma: 'a' } }, hid, () => ({ code: 1, out: '' })),
  ];
  const hid = lines(true), open = lines(false);
  const leaks = hid.filter((l) => [SECRET, WORD, PLACE, CSS, 'broke'].some((w) => l.includes(w)));
  const named = hid.every((l) => l.startsWith('hidden guess H4') || l.startsWith('hidden row H5'));
  const openFull = open.some((l) => l.includes(SECRET)) && open.some((l) => l.includes(PLACE));
  if (hid.length >= 8 && !leaks.length && named && openFull) console.log(`ok: hidden plants named by id alone: ${hid.length} lines, none holds a why, word, place or path; open plants named in full`);
  else { bad++; console.log(`hidden plants named by id alone: NOT held (${hid.length} lines; leaking: ${JSON.stringify(leaks.slice(0, 2))}; all by id: ${named}; open in full: ${openFull})`); }
}
console.log(bad ? `test-judge: ${bad} fake(s) misjudged` : `test-judge: the sound fake passed in silence; ${plants.length} plants each named; ${rows.length} part alignments read; ${layers.length + 1} Figma modes read; the planted read, 2d's neutral type and the capabilities' missed entry judged`);
process.exitCode = bad ? 1 : 0;
