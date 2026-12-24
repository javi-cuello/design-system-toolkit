#!/usr/bin/env node
/* Tests of fold-states.mjs: a boolean that narrows a state, folded into the state prop and taken back out. */
import assert from 'node:assert/strict';
import { foldStates, foldedLibrary, plainFocus } from './fold-states.mjs';
import { expand } from './layers.mjs';

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log(`ok ${name}`); };
const settings = { stateFolds: [{ prop: 'showRing', on: true, state: 'focused', value: 'focused-ring' }] };
const design = (more = {}) => ({
  component: 'Button',
  props: {
    showRing: { type: 'boolean', default: false, figma: 'Show ring', shows: ['ring'] },
    size: { type: 'enum', values: ['s', 'l'], default: 's' },
    state: { type: 'enum', role: 'interaction', values: ['rest', 'focused', 'pressed'], figmaValues: ['Rest', 'Focused', 'Pressed'], pointer: ['focused', 'pressed'], default: 'rest' },
  },
  anatomy: { root: { kind: 'container', background: 'plain' } },
  variants: [
    { when: { state: 'focused' }, set: { 'root.background': 'tint' } },
    { when: { state: 'pressed' }, set: { 'root.background': 'dark' } },
    { when: { showRing: true, state: 'focused' }, add: { ring: { kind: 'shape', parent: 'root', radius: 2 } } },
    { when: { showRing: true, state: 'focused', size: 'l' }, set: { 'ring.radius': 9 }, combination: true },
  ],
  ...more,
});
// the design's own combination of one of the folded view's
function unfold(combo, folded) {
  if (!folded) return combo;
  const { key, prop, on, state, value, was } = folded, { [key]: at, ...rest } = combo;
  if (at === undefined) return combo;
  return at === value ? { ...rest, [key]: state, [prop]: on } : { ...rest, [key]: at, [prop]: at === state ? !on : was };
}
const everyCombo = (c) => Object.entries(c.props).reduce((all, [k, p]) => all.flatMap((w) => (p.type === 'boolean' ? [true, false] : p.values).map((v) => ({ ...w, [k]: v }))), [{}]);

ok('every combination of the folded view draws what the design draws at the one it unfolds to', () => {
  const c = design(), { contract: f, folded } = foldStates(c, settings);
  assert.ok(folded);
  const combos = everyCombo(f);
  assert.equal(combos.length, 8);
  for (const w of combos) assert.deepEqual(expand(f, w), expand(c, unfold(w, folded)), JSON.stringify(w));
  assert.ok(expand(f, { state: 'focused-ring' }).ring && !expand(f, { state: 'focused' }).ring);
  assert.deepEqual([f.props.showRing, f.props.state.values, f.props.state.figmaValues, f.props.state.pointer],
    [undefined, ['rest', 'focused', 'focused-ring', 'pressed'], ['Rest', 'Focused', 'focused-ring', 'Pressed'], ['focused', 'pressed', 'focused-ring']]);
});
ok('the contract given is never written on', () => { const c = design(), was = JSON.stringify(c); foldStates(c, settings); assert.equal(JSON.stringify(c), was); });
ok('a boolean that draws something outside its state is left a prop, and why is said', () => {
  for (const when of [{ showRing: true }, { showRing: true, state: 'pressed' }, { showRing: false, state: 'pressed' }]) {
    const c = design(); c.variants.push({ when, set: { 'root.background': 'other' } });
    const r = foldStates(c, settings);
    assert.equal(r.contract, c); assert.equal(r.folded, undefined); assert.match(r.left, /draws something outside focused/);
  }
});
const same = (c) => { const { contract: f, folded, left } = foldStates(c, settings); if (folded) for (const w of everyCombo(f)) assert.deepEqual(expand(f, w), expand(c, unfold(w, folded)), JSON.stringify(w)); return left || 'folded'; };
ok('a shorter combination written after the ring\'s still applies before it', () => {
  const c = design(); c.variants[3].set['root.background'] = 'ring large';
  c.variants.push({ when: { size: 'l', state: 'focused' }, set: { 'root.background': 'x' }, combination: true });
  assert.equal(same(c), 'folded');
});
ok('a longer combination the ring\'s came after, on one layer, leaves the prop; on another layer it folds', () => {
  const longer = (path) => { const c = design(); c.props.kind = { type: 'enum', values: ['a', 'b'], default: 'a' }; c.variants[3].set['root.background'] = 'ring large';
    c.variants.splice(3, 0, { when: { size: 'l', state: 'focused', kind: 'b' }, set: { [path]: 1 }, combination: true }); return c; };
  assert.match(same(longer('root.background')), /another order/);
  assert.equal(same(longer('label.size')), 'folded');
});
ok('a combination the design lacks is lacked in the view alike', () => {
  const f = foldStates(design({ invalid: [{ showRing: true, state: 'pressed' }, { showRing: true, state: 'focused', size: 's' }, { state: 'focused', size: 'l' }] }), settings).contract;
  assert.deepEqual(f.invalid, [{ state: 'focused-ring', size: 's' }, { state: 'focused', size: 'l' }, { state: 'focused-ring', size: 'l' }]);
});
ok('what a contract says of one layer by state is said of both values', () => {
  const f = foldStates(design({ when: { label: { state: ['focused'] }, icon: { state: ['pressed'] } }, clipFolded: { icon: [{ state: 'focused' }, {}] }, hugHeld: { 'icon.width': [{ showRing: true, state: 'focused' }] } }), settings).contract;
  assert.deepEqual([f.when, f.clipFolded, f.hugHeld], [{ label: { state: ['focused', 'focused-ring'] }, icon: { state: ['pressed'] } }, { icon: [{ state: 'focused' }, { state: 'focused-ring' }, {}] }, { 'icon.width': [{ state: 'focused-ring' }] }]);
  assert.match(foldStates(design({ when: { label: { showRing: [true] } } }), settings).left, /drawn at its values/);
});
ok('no ruling, no such prop or no such state: the design as it is', () => {
  const c = design();
  assert.equal(foldStates(c, {}).contract, c);
  assert.equal(foldStates(c, { stateFolds: [{ prop: 'other', on: true, state: 'focused', value: 'x' }] }).contract, c);
  assert.match(foldStates(c, { stateFolds: [{ prop: 'showRing', on: true, state: 'hovered', value: 'x' }] }).left, /no hovered state/);
});
ok('a library is folded each by its own settings, its keys and order kept, itself never written on', () => {
  const a = { ...design(), folder: 'a' }, b = { ...design(), folder: 'b' }, library = { B: b, A: a };
  const out = foldedLibrary(library, (f) => (f === 'a' ? settings : {}));
  assert.deepEqual(Object.keys(out), ['B', 'A']);
  assert.equal(out.B, b);
  assert.equal(out.A, foldStates(a, settings).contract);
  assert.equal(library.A, a);
});
ok('what a component gives a placed one is said as its folded view takes it: the boolean goes, and the ruled side at its state is the new value', () => {
  const button = { ...design(), folder: 'button' }; button.props.state.figma = 'State';
  const row = { component: 'Row', folder: 'row', props: { live: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container' }, plain: { kind: 'instance', parent: 'root', component: 'Button', with: { 'Show ring': false, State: 'Rest', Label: 'A' } } },
    variants: [{ when: { live: true }, set: { 'plain.with': { 'Show ring': true, State: 'Focused', Label: 'A' } }, add: { more: { kind: 'instance', parent: 'root', component: 'Button', with: { 'Show ring': 'True', State: 'Pressed' } }, open: { kind: 'instance', parent: 'root', component: 'Button', with: { 'Show ring': '{live}' } }, other: { kind: 'instance', parent: 'root', component: 'Gone', with: { 'Show ring': true } } } }] };
  const was = JSON.stringify(row), alone = { component: 'Alone', folder: 'alone', props: {}, anatomy: { root: { kind: 'container' } } };
  const out = foldedLibrary({ Button: button, Row: row, Alone: alone }, (f) => (f === 'button' ? settings : {}));
  assert.deepEqual(out.Row.anatomy.plain.with, { State: 'Rest', Label: 'A' });
  const [v] = out.Row.variants;
  assert.deepEqual([v.set['plain.with'], v.add.more.with, v.add.open.with, v.add.other.with], [{ State: 'focused-ring', Label: 'A' }, { State: 'Pressed' }, { 'Show ring': '{live}' }, { 'Show ring': true }]);
  assert.equal(JSON.stringify(row), was);
  assert.equal(out.Alone, alone);
});
ok('focus is plain only where the component draws keyboard focus apart, each said with its colon or without', () => {
  assert.equal(plainFocus(':focus', [':hover', ':focus', ':focus-visible']), true);
  assert.equal(plainFocus('focus', ['focus', 'focus-visible']), true);
  assert.equal(plainFocus('focus-visible', ['focus', 'focus-visible']), false);
  assert.equal(plainFocus('focus', ['hover', 'focus']), false);
  assert.equal(plainFocus(undefined, ['focus-visible']), false);
});
console.log(`${passed} passed`);
