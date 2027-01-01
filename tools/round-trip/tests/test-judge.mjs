#!/usr/bin/env node
/* Testing the tests (README.md): m1-button's comparison, judge.mjs, run on hand-made fakes. A sound web component's
   computed values pass in silence; a wrong value, a dropped tie, a stray tie and a missing fact are each named. Exit 0
   when every fake is judged as it should be. Written by the test's hand. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCase } from './case.mjs';
import { unpairedWords, moveField, markOf, movesWith, holdsMark, movedLooks, physicalSides, checkGuess, checkRow, staleRulings, heldBy } from './m2-button.mjs';
import { canon } from './case.mjs';
import { FIGMA_NODES, CSS_PROPERTIES } from './outside.mjs';
import { loadLists, uncovered } from './capabilities.mjs';
import { ariaRoles } from '../../shared/kb-facts.mjs';
import { reachesAnswers, testsHidden } from '../exit.mjs';
import { accessFaults, accessFacts } from './m1-button.mjs';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { judge, tokenOf, ALIGN, cssAlign, figmaMode } from './judge.mjs';

const { expected, facts, start } = loadCase();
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
  { name: 'same-named icon', key: 'C.icon', plant: (r) => { r[first.name].light['C.icon'].value = { name: 'CaretIcon', import: 'icons/CaretIcon' }; }, said: /C\.icon: wrong value.*icons\/CaretIcon/ },
  { name: 'icon of another contract', key: 'C.icon', plant: (r) => { r[first.name].light['C.icon'].value = { name: 'CaretIcon', contract: 'c_other_icon' }; }, said: /C\.icon: wrong value.*c_other_icon/ },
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
/* An svg path's d is compared by its shape, not its spelling (the lead's ruling), on each side, through 2b's own heldBy:
   a relative spelling with implicit repeats and an absolute one of the same square are held equal, and a path of another
   shape is refused. */
for (const side of ['figma', 'css']) {
  const fact = (value) => canon(heldBy(side, { kind: 'attribute', component: 'c_plant', part: 'p_icon', name: 'd', value }, { states: {}, selectors: {} }).fact);
  const abs = fact('M 4,4 H 12 V 12 L 4 12 Z'), rel = fact('m4 4 8 0 0 8-8 0z'), other = fact('m4 4 8 0 0 9-8 0z');
  if (abs !== rel) { bad++; console.log(`d, ${side}: one square spelt relative and absolute NOT held equal: ${rel} vs ${abs}`); }
  else if (abs === other) { bad++; console.log(`d, ${side}: a path of another shape NOT refused`); }
  else console.log(`d, ${side}: one shape's two spellings held equal, another shape refused`);
}
/* A field of a fact's name is not enough (misses.md, S0-M2-test, swap 3): 2b's heldBy asks whether the Figma field takes the
   value. A fact no field takes is a loss to name at its home, never held; the leave-outs are compared without what they leave
   out, with no loss asked; and the CSS side is untouched. Made-up words and values, none of a case's. */
{
  const css = { tint: ['border-color'], line: ['border'], ring: ['outline'], gap: ['outline-offset'], face: ['font-family'], grow: ['flex'], fill: ['background-color'], shade: ['box-shadow'], fade: ['opacity'], wide: ['border-width'] };
  const look = (word, value, when = null) => ({ kind: 'look', component: 'c_plant', part: 'p_box', word, value, when });
  const all = [look('line', '0 solid red'), look('tint', 'blue', { prop: { tone: 'soft' } }), look('shade', 'none', { state: 'over' }), look('shade', 'none', { state: 'over', prop: { tone: 'soft' } }), look('fill', 'blue', { prop: { tone: 'soft' } }), look('fill', 'red', { state: 'down', prop: { tone: 'soft' } }), look('fill', 'red', { state: 'down' })];
  const held = (side, f, list = all) => heldBy(side, f, { states: {}, selectors: {}, css: (w) => css[w], all: list });
  const cases = [
    ['a code file named with no url', held('figma', { kind: 'file', component: 'c_plant', value: 'PlantBox' }), { fact: null, lost: 'file' }],
    ['a code file by its url', held('figma', { kind: 'file', component: 'c_plant', value: 'https://example.test/plant-box.js' }).lost, null],
    ['a stroke named by another', held('figma', { kind: 'attribute', component: 'c_plant', part: 'p_box', name: 'stroke', value: 'currentColor' }), { fact: null, lost: 'attribute' }],
    ['an outline', held('figma', look('ring', '1px solid blue')), { fact: null, lost: 'look' }],
    ['an outline offset', held('figma', look('gap', '2px')), { fact: null, lost: 'look' }],
    ['a look one option repeats', held('figma', all[3]), { fact: null, lost: 'look' }],
    ['a look that settles two options apart', held('figma', all[5]).lost, null],
    ['a font list, by its first family', held('figma', look('face', 'Plantface, serif')).fact?.value, 'Plantface'],
    ['flex none, by its grow', held('figma', look('grow', 'none')).fact?.value, '0'],
    ['a line 0 wide, by its width', held('figma', all[0]), { fact: { ...look('line', '0px') }, lost: null }],
    ['the colour of a line 0 wide', held('figma', all[1]), { fact: null, lost: null }],
    ['a keyword on a look that is no paint, held as written', held('figma', look('fade', 'initial')), { fact: look('fade', 'initial'), lost: null }],
    ['the colour of a line its own options widen, though 0 wide under fewer', held('figma', look('tint', 'blue', { prop: { tone: 'soft' } }), [all[0], look('wide', '2px', { prop: { tone: 'soft' } })]).fact?.value, 'blue'],
    ['the colour of a line 0 wide on one side only', held('figma', look('tint', 'blue'), [look('wide', '0 2px')]).fact?.value, 'blue'],
    ['the colour of a stroke beside a width 0 its own options widen', held('figma', { kind: 'attribute', component: 'c_plant', part: 'p_box', name: 'stroke', value: 'red', when: { prop: { tone: 'soft' } } }, [{ kind: 'attribute', component: 'c_plant', part: 'p_box', name: 'stroke-width', value: '0' }, { kind: 'attribute', component: 'c_plant', part: 'p_box', name: 'stroke-width', value: '2', when: { prop: { tone: 'soft' } } }]).fact?.value, 'red'],
    ['a flex number read back as another', canon(held('figma', look('grow', '2')).fact) === canon(held('figma', look('grow', '1')).fact), false],
    ['CSS keeps an outline', held('css', look('ring', '1px solid blue')).fact?.value, '1px solid blue'],
  ];
  for (const [name, got, want] of cases) {
    const norm = (x) => canon(x && typeof x === 'object' && 'fact' in x ? { fact: x.fact && { ...x.fact, css: undefined, word: undefined }, lost: x.lost } : x);
    if (norm(got) === norm(want)) console.log(`ok: takes, ${name}: ${canon(got)}`);
    else { bad++; console.log(`takes, ${name}: judged ${canon(got)} where the ruling is ${canon(want)}`); }
  }
}
/* expected.json's answers are written by hand, and the sound fake above is built from them, so nothing else holds them to the
   start: each answer tied to a token must be that token's value in the start's token files, for its mode, read through
   tokens.resolver.json (the base sets, then the mode's context), and so must each token fact of facts.json. A colour is
   its hex, a dimension its px; a token missing or of another type is named. A wrong answer planted in a copy is named alone. */
const tokenFiles = path.join(start, 'tokens');
const readTokens = (f) => JSON.parse(fs.readFileSync(path.join(tokenFiles, f), 'utf8'));
const resolver = readTokens('tokens.resolver.json');
const filesOf = (mode) => [...Object.values(resolver.sets).flatMap((set) => set.sources.map((r) => r.$ref)), ...(resolver.modifiers.mode.contexts[mode] || []).map((r) => r.$ref)];
const tokenValue = (mode, token) => {
  let node;
  for (const f of filesOf(mode)) { let n = readTokens(f); for (const k of token.split('.')) n = n?.[k]; if (n?.$value !== undefined) node = n; }
  if (!node) return { why: `no token ${token} in ${mode}'s files` };
  if (node.$type === 'color' && node.$value?.hex) return { value: node.$value.hex };
  if (node.$type === 'dimension' && node.$value?.unit === 'px') return { value: node.$value.value };
  return { why: `token ${token} is ${node.$type}, read neither as a colour's hex nor a px` };
};
/* A colour's hex is the same in either case (CSS Color 4 §5.2, https://www.w3.org/TR/css-color-4/#hex-notation); any other value is compared as it is. */
const same = (a, b) => (/^#[0-9a-f]+$/i.test(String(a)) ? String(a).toLowerCase() === String(b).toLowerCase() : String(a) === String(b));
const offTokens = (exp) => {
  const off = []; let n = 0;
  for (const c of exp.cases) for (const [mode, answers] of Object.entries(c.values)) for (const [k, a] of Object.entries(answers)) {
    const t = tokenOf(a); if (!t) continue; n++;
    const v = tokenValue(mode, t);
    if (v.why) off.push(`${c.name} · ${mode} · ${k}: ${v.why}`);
    else if (!same(v.value, a.value)) off.push(`${c.name} · ${mode} · ${k}: expected.json says ${JSON.stringify(a.value)}, ${t} is ${JSON.stringify(v.value)}`);
  }
  for (const f of facts.filter((x) => x.kind === 'token')) for (const mode of Object.keys(resolver.modifiers.mode.contexts)) {
    n++; const v = tokenValue(mode, f.token), said = f.value.any ?? f.value[mode];
    const want = f.value.type === 'dimension' ? parseFloat(said) : said;
    if (v.why) off.push(`facts.json ${f.id} · ${mode}: ${v.why}`);
    else if (!same(v.value, want)) off.push(`facts.json ${f.id} · ${mode}: says ${JSON.stringify(said)}, ${f.token} is ${JSON.stringify(v.value)}`);
  }
  return { n, off };
};
{
  const whole = offTokens(expected);
  const copy = structuredClone(expected);
  copy.cases[0].values.light['A.ground'].value = '#1c1918';
  const planted = offTokens(copy);
  if (!whole.off.length && planted.off.length === 1 && /A\.ground: expected\.json says "#1c1918"/.test(planted.off[0])) console.log(`token answers: all ${whole.n} match the start's token files; a planted wrong answer named: ${planted.off[0]}`);
  else { bad++; console.log(`token answers: ${whole.off.length} of ${whole.n} off (first: ${whole.off[0] || 'none'}); the plant gave ${JSON.stringify(planted.off.slice(0, 2))}`); }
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
/* The scan reads the tool's code, not its install: pnpm's node_modules at the tool's root (node_modules/react a link into
   node_modules/.pnpm, whose files name tests/) is not walked; a node_modules folder anywhere else and a link to a folder hide
   code, so each is named, as is a read planted beside them. The tests' own walk for their hash names a link to a folder. */
{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-scan-')), away = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-away-'));
  fs.writeFileSync(path.join(dir, 'round-trip.mjs'), "export const take = () => 1;\n");
  const real = path.join(dir, 'node_modules', '.pnpm', 'react@19.0.0', 'node_modules', 'react');
  fs.mkdirSync(real, { recursive: true }); fs.writeFileSync(path.join(real, 'index.js'), "// see tests/ for expected.json\n");
  fs.symlinkSync(real, path.join(dir, 'node_modules', 'react'), 'dir');
  fs.mkdirSync(path.join(dir, 'lib')); fs.writeFileSync(path.join(dir, 'lib', 'peek.mjs'), "readJson('cases/go-button/expected.json');\n");
  fs.mkdirSync(path.join(dir, 'write', 'node_modules', 'x'), { recursive: true }); fs.writeFileSync(path.join(dir, 'write', 'node_modules', 'x', 'peek.mjs'), "readJson('cases/go-button/expected.json');\n");
  fs.writeFileSync(path.join(away, 'peek.mjs'), "readJson('cases/go-button/expected.json');\n"); fs.symlinkSync(away, path.join(dir, 'lib', 'linked'), 'dir');
  let got;
  try { got = reachesAnswers(dir).sort(); } catch (e) { got = [`crashed: ${e.code || e.message}`]; }
  const want = ['the tool hides from the scan: lib/linked: a link to a folder, not walked', 'the tool hides from the scan: write/node_modules: a node_modules folder below the root, not walked', 'the tool reaches for the answers: lib/peek.mjs:1'];
  if (JSON.stringify(got) === JSON.stringify(want)) console.log(`pnpm's node_modules: not walked; ${got.length} named: ${got.join('; ')}`);
  else { bad++; console.log(`pnpm's node_modules: gave ${JSON.stringify(got)}`); }
  const tests = path.join(dir, 'lib');
  let hid;
  try { hid = testsHidden(tests); } catch (e) { hid = [`crashed: ${e.code || e.message}`]; }
  if (JSON.stringify(hid) === JSON.stringify(['linked: a link to a folder, not walked'])) console.log(`the tests' hash: named: ${hid[0]}`);
  else { bad++; console.log(`the tests' hash: gave ${JSON.stringify(hid)}`); }
  fs.rmSync(dir, { recursive: true, force: true }); fs.rmSync(away, { recursive: true, force: true });
}
/* 2d: a word spelled as CSS's own logical longhand whose look moves with the field its row names, a named loss and a word
   whose every look the tests leave out are taken; each other shape is refused by name, one plant per refusal. The sides are
   the browser's own (physicalSides), so a mapping mirrored both ways, written and read the same wrong side, is refused. */
{
  const NODES = JSON.parse(fs.readFileSync(FIGMA_NODES, 'utf8')), fields = new Set(Object.values(NODES.types).flatMap((t) => t.props));
  const measured = await physicalSides(['padding-inline-start', 'padding-inline-end', 'padding-block', 'border-start-start-radius', 'flex-grow', 'line-height', 'min-width', 'max-width']);
  const sides = measured.sides ?? {};
  const wantSides = { 'padding-inline-start': ['left'], 'padding-inline-end': ['right'], 'padding-block': ['bottom', 'top'], 'border-start-start-radius': ['top-left'], 'flex-grow': [], 'line-height': [], 'min-width': ['width'], 'max-width': ['width'] };
  if (measured.why || canon(sides) !== canon(wantSides)) { bad++; console.log(`2d's sides in left-to-right horizontal: ${measured.why ?? canon(sides)}`); }
  else console.log(`2d's sides, measured in the browser: ${canon(sides)}`);
  const row = (word, figma) => ({ word, css: word, figma });
  const look = (word, o = {}) => ({ word, home: `contract.json#/facts/${word}`, held: true, back: true, lost: null, named: false, fields: ['paddingLeft'], ...o });
  /* line-height pairs with lineHeight: an axis is the browser's, never the word height in a name. */
  const sound = [row('padding-inline-start', 'paddingLeft'), row('outline', 'strokes'), row('flex-grow', 'layoutGrow'), row('line-height', 'lineHeight'), row('min-width', 'minWidth')];
  const soundTrip = [look('padding-inline-start'), look('outline', { held: false, back: false, lost: 'look', named: true, fields: [] }), look('flex-grow', { held: false, back: false, fields: [] }), look('line-height', { fields: ['lineHeight'] }), look('min-width', { fields: ['minWidth'] })];
  const taken = unpairedWords(sound, soundTrip, fields, sides).faults;
  if (!taken.length) console.log('2d: a longhand moving with its own field, a named loss, a word left out, line-height with lineHeight and min-width with minWidth are taken');
  else { bad++; console.log(`2d: the sound words gave ${JSON.stringify(taken)}`); }
  const plants = [
    ['a field no node has', row('padding-inline-start', 'paddingStart'), look('padding-inline-start'), 'names paddingStart, no Figma node field'],
    ['a look that came back changed', row('padding-inline-start', 'paddingLeft'), look('padding-inline-start', { back: false }), 'looks came back from Figma changed'],
    ['a loss named nowhere', row('outline', 'strokes'), look('outline', { held: false, back: false, lost: 'look', fields: [] }), 'lost with no loss named at their home'],
    ['a row naming no field whose look came back', row('padding-inline-start', null), look('padding-inline-start'), 'yet its row names no Figma field'],
    ['the wrong field', row('flex-grow', 'layoutGrow'), look('flex-grow', { fields: ['itemSpacing'] }), 'names layoutGrow, yet contract.json#/facts/flex-grow moves with itemSpacing'],
    ['a mapping mirrored both ways', row('padding-inline-start', 'paddingRight'), look('padding-inline-start', { fields: ['paddingRight'] }), 'names paddingRight (right), yet in left-to-right horizontal padding-inline-start moves left'],
    ['a side not measured', row('padding-inline-start', 'paddingLeft'), look('padding-inline-start'), 'was not measured', {}],
    ['a look no field moves', row('padding-inline-start', 'paddingLeft'), look('padding-inline-start', { fields: [] }), 'moves with no field whose own value came back'],
    ['a field whose axis was not measured', row('min-width', 'maxWidth'), look('min-width', { fields: ['maxWidth'] }), 'yet where max-width acts in left-to-right horizontal was not measured', { ...sides, 'max-width': null }],
    ['an axis its CSS does not move', row('line-height', 'minHeight'), look('line-height', { fields: ['minHeight'] }), 'names minHeight (height), yet in left-to-right horizontal line-height moves no axis', { ...sides, 'min-height': ['height'] }],
  ];
  for (const [what, r, t, want, s = sides] of plants) {
    const got = unpairedWords([r], t ? [t] : [], fields, s).faults;
    if (got.length === 1 && got[0].startsWith(`${r.word}: `) && got[0].includes(want)) console.log(`2d refuses ${what}: ${got[0]}`);
    else { bad++; console.log(`2d took or misnamed ${what}: ${JSON.stringify(got)}`); }
  }
  /* Swap 5: a row no look uses is not 2d's, so it is never judged, not even for a field no node has; a look whose word
     the table has no row for must still come back through a field of its row, so it fails by name. */
  {
    const unused = unpairedWords([row('row-gap', 'rowSpace')], [], fields, sides), rowless = unpairedWords([], [look('padding-inline-start')], fields, sides).faults;
    if (!unused.faults.length && !unused.unmeasured.length) console.log('2d leaves a row no look uses to the capabilities line, even one naming no node field');
    else { bad++; console.log(`2d judged a row no look uses: ${JSON.stringify(unused)}`); }
    if (rowless.length === 1 && rowless[0] === 'padding-inline-start: came back from Figma, yet the table has no row for it') console.log(`2d refuses a look whose word has no row: ${rowless[0]}`);
    else { bad++; console.log(`2d took or misnamed a look whose word has no row: ${JSON.stringify(rowless)}`); }
  }
  /* A field the test cannot move (report 8ddffaa0) excuses only the looks no measured field moves, never its row: a look
     that moves with another field is still the tool's fault, and an excused look leaves the row not measured, not holding. */
  {
    const r = row('font-size', ['fontSize', 'lineHeight']), free = look('font-size', { fields: [] }), other = look('font-size', { home: 'contract.json#/facts/other', fields: ['itemSpacing'] });
    const mixed = unpairedWords([r], [free, other], fields, sides, ['fontSize']), alone = unpairedWords([r], [free], fields, sides, ['fontSize']);
    const ok = mixed.faults.length === 1 && mixed.faults[0].includes('contract.json#/facts/other moves with itemSpacing') && !mixed.faults[0].includes(free.home)
      && !alone.faults.length && alone.unmeasured.length === 1 && alone.unmeasured[0].includes(`whether ${free.home} moves with it was not measured (report 8ddffaa0`);
    if (ok) console.log(`2d excuses only the looks a field it cannot move may move: ${mixed.faults[0]}; ${alone.unmeasured[0]}`);
    else { bad++; console.log(`2d's excuse for a field it cannot move: ${JSON.stringify({ mixed, alone })}`); }
  }
  /* The probe gives each field a value of its own and unbinds it, so the wrong field cannot pass for the right one: each
     moved value is the probe's own mark (markOf), and a word is another of figma-nodes.json's own values for the field. */
  const values = NODES.values, modes = values.FRAME.layoutMode, base = modes[modes.length - 1];
  const doc = { sets: [{ variants: [{ node: { type: 'FRAME', fields: { paddingLeft: 12, paddingRight: 12, layoutMode: base, effects: [] }, bound: { paddingLeft: 'step/mid' }, children: [{ type: 'TEXT', fields: { effects: [{ type: 'DROP_SHADOW', color: '#00000033' }], fontName: { family: 'Inter', style: 'Medium' } } }] } }] }] };
  const at = (d) => d.sets[0].variants[0].node, seen = [{}, {}, {}, {}, {}];
  const l = moveField(doc, 'paddingLeft', 0, values, seen[0]), r2 = moveField(doc, 'paddingRight', 1, values, seen[1]), m = moveField(doc, 'layoutMode', 2, values, seen[2]), e = moveField(doc, 'effects', 3, values, seen[3]), none = moveField(doc, 'opacity', 4, values), font = moveField(doc, 'fontName', 5, values, seen[4]);
  const ok = at(l).fields.paddingLeft === markOf(0).n && at(r2).fields.paddingRight === markOf(1).n && at(l).fields.paddingRight === at(doc).fields.paddingRight && !at(l).bound.paddingLeft && modes.includes(at(m).fields.layoutMode) && at(m).fields.layoutMode !== base && at(e).fields.effects.length === 1 && at(e).fields.effects[0].color === markOf(3).hex && none === null && at(doc).fields.paddingLeft === 12 && !!font && canon(at(font).children[0].fields.fontName) === canon({ family: `Mark ${markOf(5).n}`, style: 'Medium' }) && seen.map((x) => x.marked).join() === 'true,true,false,true,true';
  if (ok) console.log('2d\'s probe: each field moved alone to its own mark, unbound; a word to another of its own values, unmarked; an empty list given one; a font\'s family to its own mark; a field no node holds left unmoved');
  else { bad++; console.log(`2d's probe: ${JSON.stringify([at(l).fields, at(r2).fields, at(m).fields, at(e).fields, none, font && at(font).children[0].fields, seen])}`); }
  /* Swap 5: the probe moves a field's references alone: pointed at the set's first other property of the same type whose
     default differs (Again shares Shown's, so Hidden), its value and every other node untouched, and gives the doc where
     the moved nodes hold that default in their own field; a reference with no such property is left as it was and its
     field marked stuck (Label's TEXT has no other); null where no node's reference moved. */
  {
    const rdoc = { sets: [{ properties: { Shown: { type: 'BOOLEAN', default: true }, Label: { type: 'TEXT', default: 'Go' }, Again: { type: 'BOOLEAN', default: true }, Hidden: { type: 'BOOLEAN', default: false } }, variants: [{ node: { type: 'FRAME', visible: true, fields: {}, references: { visible: 'Shown', characters: 'Label' }, children: [{ type: 'TEXT', visible: false, fields: { opacity: 1 }, references: { visible: 'Hidden' } }] } }] }] };
    const rs = {}, cs = {}, vis = moveField(rdoc, 'visible', 0, values, rs, 0, true), chars = moveField(rdoc, 'characters', 1, values, cs, 0, true), none = moveField(rdoc, 'opacity', 2, values, {}, 0, true);
    const d = rs.direct && at(rs.direct);
    const ok = !!vis && at(vis).references.visible === 'Hidden' && at(vis).children[0].references.visible === 'Shown' && at(vis).visible === true && at(vis).references.characters === 'Label' && !rs.stuck
      && !!d && d.visible === false && !('visible' in d.references) && d.children[0].visible === true && !('visible' in d.children[0].references) && d.references.characters === 'Label'
      && rs.renames.map((x) => `${x.from}>${x.to}`).join() === 'Shown>Hidden,Hidden>Shown' && chars === null && cs.stuck === true && none === null && at(rdoc).references.visible === 'Shown';
    if (ok) console.log('2d\'s probe moves a reference alone: to the first property of its type with another default, the doc that property gives and each rename beside it, a reference with none left as it was and marked stuck, null where none moved');
    else { bad++; console.log(`2d's probe of references: ${JSON.stringify([vis && at(vis), chars && at(chars), none])}`); }
  }
  /* A look moves with a field only when the field's mark comes back exactly in it: a look that changed for another reason,
     or holds the mark inside a longer number, is not paired; one that went is paired only where a look of its own word now
     holds the mark; a word's move, which has no mark, pairs by any change. */
  const mk = markOf(0), was = canon('12px');
  const moves = [['the mark back', [`${mk.n}px`], true, true], ['an incidental change', ['13px'], true, false], ['the mark inside a longer number', [`1${mk.n}px`], true, false], ['the look gone', [undefined], true, false], ['the look gone into its kin, which holds the mark', [undefined], true, true, [`${mk.n}px`]], ['the look gone, its kin without the mark', [undefined], true, false, ['13px']], ['a word moved to each other value, each back unlike the rest', ['13px', '14px'], false, true], ['a word moved, the look the same', ['12px'], false, false], ['a word moved, the look gone', [undefined], false, false], ['a word moved, one value for two', ['13px', '13px'], false, false]];
  if (holdsMark(undefined, mk) !== false) { bad++; console.log('2d\'s mark held by a value that went (undefined)'); }
  const off = moves.filter(([, now, marked, want, kin]) => movesWith(was, now, marked, mk, kin) !== want).map(([w]) => w);
  if (off.length) { bad++; console.log(`2d's pairing by the mark misjudged: ${off.join('; ')}`); }
  else console.log(`2d's pairing by the mark: ${moves.length} looks judged, an incidental change not paired`);
  /* A read the probe's moved figma.json is refused by is named by its field, and nothing is paired. */
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-move-'));
  fs.writeFileSync(path.join(dir, 'figma.json'), JSON.stringify(doc));
  const refused = movedLooks(dir, [], ['paddingLeft'], () => 'k', () => ({ code: 2, out: 'broke' }));
  fs.rmSync(dir, { recursive: true, force: true });
  if (canon(refused.refused) === canon(['paddingLeft: exited 2']) && !refused.fields.size) console.log(`2d's probe refused: named: ${refused.refused[0]}`);
  else { bad++; console.log(`2d's probe refused: NOT named: ${canon({ refused: refused.refused, fields: [...refused.fields] })}`); }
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
    /* A row no look uses holds its names only when they are real: one naming a field figma-nodes.json lacks holds not even its
       true CSS name, which the same row holds once a look uses its word. */
    const spare = [...rows, { word: 'w2', css: gone, figma: 'zzNoField' }], outless = { ...losses, out: losses.out.filter((e) => !(e.list === 'css' && e.name === gone)) };
    const fake = uncovered(lists, { rows: spare }, outless), usedFake = uncovered(lists, { rows: spare }, outless, new Set(['w2']));
    if (fake.length === 1 && fake[0] === `css: ${gone}` && !usedFake.length) console.log(`ok: capabilities, an unused row naming a field figma-nodes.json lacks holds nothing: ${fake[0]}; used, it holds its CSS`);
    else { bad++; console.log(`capabilities, an unused row naming a field figma-nodes.json lacks: NOT judged: unused gave ${JSON.stringify(fake.slice(0, 3))}, used gave ${JSON.stringify(usedFake.slice(0, 3))}`); }
    /* So too one naming a CSS property Chrome's list lacks: it holds not even its true Figma field, which the same row holds
       once a look uses its word. */
    const fgone = [...lists.figma].reverse().find((n) => (lists.figmaFields ?? lists.figma).includes(n) && losses.losses.some((e) => e.name === n));
    const cssSpare = [...rows, { word: 'w3', css: 'zz-no-property', figma: fgone }], lossless = { ...losses, losses: losses.losses.filter((e) => e.name !== fgone) };
    const fakeCss = uncovered(lists, { rows: cssSpare }, lossless), usedCss = uncovered(lists, { rows: cssSpare }, lossless, new Set(['w3']));
    if (fgone && fakeCss.length === 1 && fakeCss[0] === `figma: ${fgone}` && !usedCss.length) console.log(`ok: capabilities, an unused row naming a CSS property Chrome lacks holds nothing: ${fakeCss[0]}; used, it holds its Figma field`);
    else { bad++; console.log(`capabilities, an unused row naming a CSS property Chrome lacks: NOT judged: field ${fgone}, unused gave ${JSON.stringify(fakeCss.slice(0, 3))}, used gave ${JSON.stringify(usedCss.slice(0, 3))}`); }
    if (!whole.length && missed.length === 1 && missed[0] === `css: ${gone}` && missedButton.length === 1 && missedButton[0] === `button: ${lost}` && one(bare, 'with no reason') && one(vague, 'placeholder') && one(unkinded, 'not "<kind>: <words>"') && one(odd, 'the kind "nice"')) console.log(`capabilities: whole cover passes; a missed entry named: ${missed[0]}, ${missedButton[0]}; ${bare[0]}; ${vague[0]}; ${unkinded[0]}; ${odd[0]}`);
    else { bad++; console.log(`capabilities: whole cover named ${JSON.stringify(whole.slice(0, 3))}; missed entry gave ${JSON.stringify(missed.slice(0, 3))}, ${JSON.stringify(missedButton.slice(0, 3))}; no reason gave ${JSON.stringify(bare.slice(0, 3))}; placeholder gave ${JSON.stringify(vague)}; no kind gave ${JSON.stringify(unkinded)}; odd kind gave ${JSON.stringify(odd)}`); }
  }
}
/* m2-button.mjs's rulings that a side has no field are each probed on their owner (report 2625e5d7): figma-nodes.json as it
   stands bears every ruling out, and an owner that gains the field turns the ruling stale, named. */
{
  const nodes = () => JSON.parse(fs.readFileSync(FIGMA_NODES, 'utf8')), props = new Set(JSON.parse(fs.readFileSync(CSS_PROPERTIES, 'utf8')).properties);
  const gained = [
    ['a FLOAT with a unit', (n) => { n.objects.Variable.props.push('unit'); }, /no field for a token in a unit other than px is stale: its source now has unit$/],
    ['an inline auto layout', (n) => { n.values.FRAME.layoutMode.push('INLINE_HORIZONTAL'); }, /no field for a box's inline display is stale: its source now has INLINE_HORIZONTAL$/],
    ['a node type that is an element', (n) => { n.types.BUTTON = { props: [], methods: [], readonly: [] }; }, /no field for part is stale: its source now has BUTTON$/],
    ['a node type that is an element no list here names', (n) => { n.types.DETAILS = { props: [], methods: [], readonly: [] }; }, /no field for part is stale: its source now has DETAILS$/],
    ['a node field for a dev resource', (n) => { n.types.FRAME.props.push('devResources'); }, /no field for a code file named without its url is stale: its source now has devResources$/],
    ['a paint that inherits', (n) => { n.objects.SolidPaint.props.push('inherit'); }, /no field for a value named by another is stale: its source now has inherit$/],
    ['a stroke set apart from the edge', (n) => { n.types.FRAME.props.push('strokeOffset'); }, /no field for an outline or its offset is stale: its source now has strokeOffset$/],
  ];
  const now = staleRulings(nodes(), props);
  if (now.length) { bad++; console.log(`stale rulings: the owner as it stands already makes ${now.length} stale: ${now[0]}`); }
  for (const [name, gain, said] of gained) {
    const n = nodes(); gain(n);
    const lines = staleRulings(n, props);
    if (lines.length === 1 && said.test(lines[0])) console.log(`ok: stale ruling, ${name}: ${lines[0]}`);
    else { bad++; console.log(`stale ruling, ${name}: NOT named alone (${lines.length} line(s)${lines[0] ? `, first: ${lines[0]}` : ''})`); }
  }
}
/* The plan's rule that a box which looks right is not enough: m1-button.mjs reads the root's element, its role and its
   state, by what the facts say of any component (accessFacts), so a root coded as a plain box goes red. A sound reading
   of each case passes in silence; a root of another element, a page with no root, and a disabled state the root does
   not carry are each named, in every case they touch and nothing else. */
{
  const c = loadCase(), want = accessFacts(c);
  const read = (k, over = {}) => ({ element: want.element, type: c.expected.type ?? null, role: want.role, sameRole: 1, name: want.spoken ? k.props[want.spoken] : null, disabled: !!k.props[want.off], axDisabled: !!k.props[want.off], caret: !!want.placed, caretHidden: want.placed ? true : null, graphics: 0, ...over });
  const access = (over) => Object.fromEntries(c.expected.cases.map((k) => [k.name, over(k)]));
  const cases = [
    ['sound root', access((k) => read(k)), null, 0],
    ['no root on the page', access(() => ({ unread: 'no root element on the page' })), /access: no root element on the page$/, c.expected.cases.length],
    ['a state the root does not carry', access((k) => read(k, { disabled: false, axDisabled: false })), /access: disabled false in the DOM and false in the accessibility tree where the case says true$/, c.expected.cases.filter((k) => k.props[want.off]).length],
  ];
  for (const [name, a, said, count] of cases) {
    const f = accessFaults(c, a, 'web component');
    if (f.length === count && f.every((l) => said.test(l))) console.log(`ok: a box that looks right, ${name}: ${count ? `named in ${count} case(s): ${f[0]}` : 'passes in silence'}`);
    else { bad++; console.log(`a box that looks right, ${name}: NOT judged (${f.length} fault(s), ${count} wanted${f[0] ? `, first: ${f[0]}` : ''})`); }
  }
  /* The plain box planted in the stand-in's made web component, a div with a button's role, read by m1-button.mjs's
     own browser reading: the web component leg fails, naming the element. */
  const STANDIN = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'sound-tool', 'round-trip.mjs');
  const env = { ...process.env, ROUND_TRIP_TOOL: STANDIN, ROUND_TRIP_PLANT: 'box', ROUND_TRIP_HIDDEN: path.join(os.tmpdir(), 'round-trip-judge-no-hidden') };
  delete env.ROUND_TRIP_PROJECT;
  const r = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'm1-button.mjs')], { env, encoding: 'utf8', timeout: 300000 });
  const out = `${r.stdout}${r.stderr}`, line = out.split('\n').find((l) => l.trim().startsWith('web component:'))?.trim() ?? '(no web component line)';
  if (line.startsWith('web component: fails') && /access: element div where the facts say button/.test(out)) console.log(`ok: a box that looks right, a div with a button's role in the made web component: ${line.slice(0, 120)}`);
  else { bad++; console.log(`a box that looks right, a div with a button's role in the made web component: NOT judged: ${line.slice(0, 200)}`); }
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
/* Marks 2b and 2d judged whole: m2-button.mjs run on the sound stand-in (fixtures/sound-tool) with one plant at a time,
   so each fault either mark gives is shown by a run through the whole test, never by calling its function. A plant is the
   stand-in's (ROUND_TRIP_PLANT, its header), run from a copy of the stand-in holding the planted table as its table.json
   where the plant is one of its table's, or a browser that does not start or breaks once started (CHROME). Each run must exit 0 or 1, print no stack and never "could
   not run", and each mark it names must say what it is listed with; the four fixed plants of every swap (frozen.json:
   echo, swap2, const, unmovable) must each say their own fault on the marks they list, never "not checked" for a fault,
   and leave neither mark holding. */
{
  const tests = path.dirname(fileURLToPath(import.meta.url)), standin = path.join(tests, 'fixtures', 'sound-tool', 'round-trip.mjs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round-trip-whole-'));
  /* A table plant: a copy of the stand-in holding the table it plants (its `table --out`), the case linked beside it as
     test-sound.mjs's copies do. */
  const tablePlant = (name) => {
    const dir = path.join(tmp, name, 'fixtures', 'sound-tool');
    fs.cpSync(path.dirname(standin), dir, { recursive: true });
    fs.symlinkSync(path.join(tests, 'cases'), path.join(tmp, name, 'cases'));
    const r = spawnSync(process.execPath, [standin, 'table', '--out', path.join(dir, 'table.json')], { env: { ...process.env, ROUND_TRIP_PLANT: name }, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`the stand-in wrote no table for the plant ${name}: ${r.stdout}${r.stderr}`);
    return { ROUND_TRIP_PLANT: name, ROUND_TRIP_TOOL: path.join(dir, 'round-trip.mjs') };
  };
  /* A browser that opens DevTools' version page and nothing else, so the launch succeeds and the first page fails. */
  const broken = path.join(tmp, 'broken-chrome.cjs');
  fs.writeFileSync(broken, `#!${process.execPath}\nconst fs = require('node:fs'), http = require('node:http');\nconst dir = process.argv.find((a) => a.startsWith('--user-data-dir=')).slice(16);\nconst s = http.createServer((q, r) => { if (q.url === '/json/version') { r.setHeader('content-type', 'application/json'); r.end('{}'); } else { r.statusCode = 500; r.end('planted'); } });\ns.listen(0, '127.0.0.1', () => fs.writeFileSync(dir + '/DevToolsActivePort', s.address().port + '\\n/devtools/browser/planted\\n'));\nsetTimeout(() => process.exit(0), 120000);\n`);
  fs.chmodSync(broken, 0o755);
  const fixed = ['echo', 'swap2', 'const', 'unmovable'];
  /* [plant, its env, what each mark says]: a mark's text, or each of a list, is held as a part of its line. */
  const whole = [
    ['sound', {}, { '2b': 'not checked: both sides read back the same; the values: ', '2d': 'holds' }],
    ['nowrite', { ROUND_TRIP_PLANT: 'nowrite' }, { '2b': 'fails: write --to figma exited 1: planted', '2d': 'fails: the Figma round trip did not run (2b says why), so no word is paired' }],
    ['nofile', { ROUND_TRIP_PLANT: 'nofile' }, { '2b': 'fails: write --to figma wrote no figma.json' }],
    ['badjson', { ROUND_TRIP_PLANT: 'badjson' }, { '2b': 'fails: figma.json does not parse: ' }],
    ['bare', { ROUND_TRIP_PLANT: 'bare' }, { '2b': 'fails: figma.json holds none of the Plugin API fields ' }],
    ['cssnames', { ROUND_TRIP_PLANT: 'cssnames' }, { '2b': 'fails: figma.json holds CSS names as keys: background-color' }],
    ['nocss', { ROUND_TRIP_PLANT: 'nocss' }, { '2b': 'write --to css wrote no .css file' }],
    ['badcss', { ROUND_TRIP_PLANT: 'badcss' }, { '2b': 'the CSS does not parse: go-button.css: 1 { left open' }],
    ['thincss', { ROUND_TRIP_PLANT: 'thincss' }, { '2b': 'the CSS declares none of ' }],
    ['noread', { ROUND_TRIP_PLANT: 'noread' }, { '2b': 'fails: read --from figma exited 1: planted' }],
    ['nosource', { ROUND_TRIP_PLANT: 'nosource' }, { '2b': 'fails: figma read back: facts exited 1' }],
    ['extra', { ROUND_TRIP_PLANT: 'extra' }, { '2b': 'fails: figma read back 0 facts lost and 1 not in the contract: ' }],
    ['refuse', { ROUND_TRIP_PLANT: 'refuse' }, { '2b': 'refused 20 figma.json with one field moved: visible: exited 1' }],
    ['unnamed', { ROUND_TRIP_PLANT: 'unnamed' }, { '2b': "fails: figma's read names no loss at the home of ", '2d': ' looks lost with no loss named at their home: ' }],
    ['padding', { ROUND_TRIP_PLANT: 'padding' }, { '2b': ['fails: the values: ', 'web component: fails: strong m rest · light · A.pad.right: wrong value, 17 where the answer is 16'] }],
    ['drift', { ROUND_TRIP_PLANT: 'drift' }, { '2b': 'fails: figma read back 1 facts lost and 1 not in the contract: ', '2d': 'fails: 1 of 23 words: tracking: 1 looks came back from Figma changed: ' }],
    ['collapse', { ROUND_TRIP_PLANT: 'collapse' }, { '2d': ['cross: names counterAxisAlignItems, yet contract.json#/facts/', ' moves with no field whose own value came back'] }],
    ['echo', { ROUND_TRIP_PLANT: 'echo' }, { '2b': 'fails: read --from figma reads back the same looks whatever figma.json holds: no field moved alone in it changed a look read back', '2d': 'moves with no field whose own value came back' }],
    /* Without Figma 2b cannot see swap2, const or unmovable (README's mark 2b): each asserts its own fault on 2d alone. */
    ['swap2', { ROUND_TRIP_PLANT: 'swap2' }, { '2d': ['fails: ', 'padstart: names paddingLeft, yet contract.json#/facts/', ' moves with paddingRight'] }],
    ['const', { ROUND_TRIP_PLANT: 'const' }, { '2d': ['fails: ', 'textsize: names fontSize, yet contract.json#/facts/', ' moves with no field whose own value came back'] }],
    ['unmovable', { ROUND_TRIP_PLANT: 'unmovable' }, { '2d': ['not checked: textsize: names fontSize, which the test cannot move in figma.json, so whether contract.json#/facts/', " moves with it was not measured (report 8ddffaa0: a field the test cannot move is not measured, never the tool's fault, never passing)"] }],
    /* A field the test cannot move excuses no look a measured field moves: blamed reads the font size from width. */
    ['blamed', { ROUND_TRIP_PLANT: 'blamed' }, { '2d': ['fails: ', 'textsize: names fontSize, yet contract.json#/facts/', ' moves with width'] }],
    ['aside', tablePlant('aside'), { '2d': 'textsize: came back from Figma, yet its row names no Figma field' }],
    ['stray', tablePlant('stray'), { '2d': 'tracking: names letterSpace, no Figma node field' }],
    ['unsided', tablePlant('unsided'), { '2d': 'padstart: names paddingLeft, yet where zz-planted acts in left-to-right horizontal was not measured' }],
    ['mirror', tablePlant('mirror'), { '2d': 'padstart: names paddingRight (right), yet in left-to-right horizontal padding-inline-start, padding-left moves left' }],
    ['axis', tablePlant('axis'), { '2d': 'across: names height (height), yet in left-to-right horizontal inline-size moves width' }],
    /* Swap 5: a row no look uses leaves 2d as it was; a look a reference carries pairs through its reference's move, and fails by name when that move never changes it. */
    ['spare', tablePlant('spare'), { '2d': 'holds' }],
    ['refheld', { ROUND_TRIP_PLANT: 'refheld' }, { '2d': 'holds' }],
    ['refstuck', { ROUND_TRIP_PLANT: 'refstuck' }, { '2d': ['fails: ', 'show: names visible, yet contract.json#/facts/', ' moves with no field whose own value came back'] }],
    /* A look that vanishes when its reference moves is no pairing: only the look the moved-to property gives pairs. */
    ['refdrop', { ROUND_TRIP_PLANT: 'refdrop' }, { '2d': ['fails: ', 'show: names visible, yet contract.json#/facts/', ' moves with no field whose own value came back'] }],
    /* A reference with no property of another default to move to is not measured, never an honest tool's red. */
    ['refsame', { ROUND_TRIP_PLANT: 'refsame' }, { '2d': ['not checked: show: names visible, which the test cannot move in figma.json, so whether contract.json#/facts/', ' moves with it was not measured'] }],
    /* A look a stuck reference carries stays not measured even when a read takes it from the node's own field instead:
       the node's field moving never pairs it, since an honest read follows the reference. */
    ['refown', { ROUND_TRIP_PLANT: 'refown' }, { '2d': ['not checked: show: names visible, which the test cannot move in figma.json, so whether contract.json#/facts/', ' moves with it was not measured'] }],
    ['nobrowser', { CHROME: path.join(tmp, 'no-such-chrome') }, { '2d': 'fails: the sides in left-to-right horizontal were not measured: the browser did not start: ' }],
    ['brokenbrowser', { CHROME: broken }, { '2d': 'fails: the sides in left-to-right horizontal were not measured: the browser run broke: ' }],
  ];
  const runOne = ([name, extra]) => new Promise((done) => {
    const env = { ...process.env, ROUND_TRIP_TOOL: standin, ROUND_TRIP_HIDDEN: path.join(tmp, 'no-hidden'), ...extra };
    delete env.ROUND_TRIP_PROJECT;
    if (!extra.ROUND_TRIP_PLANT) delete env.ROUND_TRIP_PLANT;
    const child = spawn(process.execPath, [path.join(tests, 'm2-button.mjs')], { env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; });
    const cap = setTimeout(() => child.kill('SIGKILL'), 300000);
    child.on('close', (status) => { clearTimeout(cap); done({ status, out }); });
  });
  const results = new Array(whole.length);
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (next < whole.length) { const i = next++; results[i] = await runOne(whole[i]); } }));
  whole.forEach(([name, , marks], i) => {
    const r = results[i], lines = r.out.split('\n');
    const crash = ![0, 1].includes(r.status) || /could not run/.test(r.out) || /\n\s+at .+:\d+:\d+\)?\n/.test(r.out) ? `exit ${r.status}${/could not run/.test(r.out) ? ', could not run' : ''}${/\n\s+at /.test(r.out) ? ', a stack' : ''}: ${(lines.find((l) => /could not run|Error/.test(l)) ?? '').slice(0, 160)}` : null;
    const off = Object.entries(marks).map(([id, want]) => {
      const line = lines.find((l) => l.startsWith(`${id} `)) ?? '', said = line.replace(/^[^:]*: /, '');
      /* "holds" is the whole verdict, the line ending ": holds", never a word inside another verdict. */
      return ![].concat(want).every((w) => (w === 'holds' ? /: holds$/.test(line) : said.includes(w))) ? `${id} said "${said.slice(0, 220)}", not "${[].concat(want).join(' … ')}"` : null;
    }).filter(Boolean);
    /* A fixed plant names its own fault on each mark it lists, and leaves neither mark holding. */
    if (fixed.includes(name)) { if (!Object.keys(marks).length) off.push('a fixed plant names no mark'); for (const id of ['2b', '2d']) { const line = lines.find((l) => l.startsWith(`${id} `)) ?? ''; if (/: holds$/.test(line) || !line) off.push(`${id} holds under a fixed plant`); } }
    if (crash || off.length) { bad++; console.log(`2b and 2d whole, plant ${name}: NOT judged: ${crash ?? off.join('; ')}`); }
    else console.log(`ok: 2b and 2d whole, plant ${name}: ${Object.entries(marks).map(([id]) => (lines.find((l) => l.startsWith(`${id} `)) ?? '').replace(/^(\S+)[^:]*: /, '$1 ').slice(0, 140)).join('; ')}`);
  });
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(bad ? `test-judge: ${bad} fake(s) misjudged` : `test-judge: the sound fake passed in silence; ${plants.length} plants each named; the token answers held to the start; ${rows.length} part alignments read; ${layers.length + 1} Figma modes read; the planted read, 2d's taken words, each refusal and its probe and the capabilities' missed entry judged`);
process.exitCode = bad ? 1 : 0;
