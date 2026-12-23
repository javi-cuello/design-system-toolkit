#!/usr/bin/env node
// node tools/parity/test-placed.mjs — from the toolkit root.
//
// What an instance places (placed.mjs), pinned: its library spec by key, its variant, its properties and their types,
// alone and as the adapter reads them; and what a run could not tell, said.
import { adapt } from './adapt.mjs';
import { libraryIndex, variantOf, unstated, unstatedLines } from './placed.mjs';
import { CTX, doc, F, ok, passed } from './adapt-fixtures.mjs';


// report 19788f79: a placed `p` recorded as 'p / After=h2' is the library's `Block/p`, said by the key the snapshot
// records beside the name; resolved by its name, the spec was missed, its Text prop's type unknown, and the words an attribute
ok('an instance\'s spec is found by the key it records, not its name: a text prop is words where the names differ', (() => {
  const lib = new Map([['Block/p', { name: 'Block/p', key: 'K-p', props: { Text: 'TEXT', After: ['None', 'h2'] } }], ['p', { name: 'p', key: 'K-other', props: { Text: 'TEXT' } }]]);
  const attrs = (o) => doc(F({ children: [{ name: 'p', type: 'INSTANCE', instanceOf: 'p / After=h2', w: 10, h: 10, sizing: 'HUG/HUG', props: { Text: 'Most jobs arrive', After: 'h2' }, ...o }] }), 'p', { p: '.p' }, { parity: { props: {} }, library: lib })
    .assertions.filter((x) => x.prop.startsWith('-attr')).map((x) => x.prop).join();
  // keyed, Text is words and After an attribute; with no key recorded the name answers, and is said; a key no spec
  // stores is never matched by name to the other `p`, whose key differs, and that is said too
  const ix = libraryIndex(lib);
  return attrs({ instanceOfKey: 'K-p' }) === '-attr:after' && attrs({}) === '-attr:after' && [...ix.byName].join() === 'p'
    && ix.of({ instanceOf: 'p / After=h2', instanceOfKey: 'K-none' }) === null && [...ix.elsewhere].join() === 'p'
    // and its props, having no type to read, are not asserted at all
    && attrs({ instanceOfKey: 'K-none' }) === '';
})());
ok('an instance\'s missing library spec is a gap; a spec found by name and a prop typed by its name are assisted', (() => {
  const lib = new Map([['p', { name: 'p', props: { Text: 'TEXT' } }], ['q', { name: 'q', key: 'K-q', props: {} }]]);
  const I = (name, o) => ({ name, type: 'INSTANCE', instanceOf: name, w: 10, h: 10, sizing: 'HUG/HUG', props: {}, ...o });
  const run = (...children) => unstated(adapt(F({ children }), { layers: Object.fromEntries(children.map((c) => [c.name, `.${c.name}`])) }, { ...CTX, parity: { props: {} }, library: lib }), lib);
  const u = run(I('p', { props: { Text: 'a' } }), I('q', { instanceOfKey: 'K-z', props: { Text: 'a' } }), I('gone', { props: { 'Label text': 'a' } }));
  const at = (n) => u.gaps.filter((g) => g.kind === 'library' && g.at === n).map((g) => g.why).join();
  const text = adapt(F({ children: [{ name: 'L', type: 'TEXT', w: 4, h: 4, sizing: 'HUG/HUG', textStyle: 'Label/gone' }] }), { layers: { L: '.l' } }, CTX);
  return /another key/.test(at('q')) && /no spec/.test(at('gone')) && at('p') === '' && u.assisted['library-by-name'].join() === 'p'
    && u.assisted['prop-by-name'].join() === 'gone.Label text'
    && unstated(text, null).gaps.some((g) => g.at === 'L' && g.kind === 'font-family' && /Label\/gone/.test(g.why));
})());
ok('a prop type the instance states is read before the library and its name, and nothing is then marked as typed by name', (() => {
  const lib = new Map([['p', { name: 'p', key: 'K-p', props: { Label: 'BOOLEAN' } }]]);
  const I = (o) => F({ children: [{ name: 'I', type: 'INSTANCE', instanceOf: 'gone', w: 10, h: 10, sizing: 'HUG/HUG', ...o }] });
  const read = (o) => { const d = adapt(I(o), { layers: { I: '.i' } }, { ...CTX, parity: { props: { swap: 'svg' } }, library: lib }); return d[0].assertions.map((a) => a.prop).filter((p) => /^-(attr|swap)/.test(p)).join(); };
  // named against their types: words, a glyph, and a variant called as a text is
  const props = { Label: 'Go', Icon: 'star', 'Helper text': 'below' }, propTypes = { 'Label#1:0': 'TEXT', 'Icon#1:1': 'INSTANCE_SWAP', 'Helper text': 'VARIANT' };
  const said = read({ props, propTypes }) === '-swap:icon,-attr:helper-text' && unstated([], lib).assisted['prop-by-name'] === undefined;
  // a component stored under another key: its types are its own to state
  const refused = read({ instanceOf: 'p', instanceOfKey: 'K-z', props, propTypes }) === '-swap:icon,-attr:helper-text';
  // an older walk states none: the name answers, and is marked
  return said && refused && read({ props: { 'Helper text': 'below' } }) === '' && unstated([], lib).assisted['prop-by-name'].join() === 'gone.Helper text';
})());
ok('two properties of one name are neither asserted: a gap, said once however many variants hold it', (() => {
  const I = { name: 'I', type: 'INSTANCE', instanceOf: 'x', w: 10, h: 10, sizing: 'HUG/HUG', props: { Tone: 'loud', Size: 'lg' }, propTypes: { 'Tone#1:0': 'TEXT', 'Tone#2:0': 'VARIANT', Size: 'VARIANT' }, propValues: { 'Tone#1:0': 'soft', 'Tone#2:0': 'loud' } };
  const docs = adapt(F({ children: [I] }), { layers: { I: '.i' } }, { ...CTX, parity: { props: {} } });
  const { gaps } = unstated([...docs, ...docs], null);
  return docs[0].assertions.filter((a) => a.prop.startsWith('-attr')).map((a) => a.prop).join() === '-attr:size'
    && gaps.length === 1 && gaps[0].at === 'I' && gaps[0].kind === 'prop-type' && /^Tone: two properties/.test(gaps[0].why);
})());
ok('two properties of one name are a gap only where one is asserted: not a runtime layer\'s, a skipped name\'s, nor two texts\'', (() => {
  const said = (types, { runtime, values, ...parity } = {}) => { const I = { name: 'I', type: 'INSTANCE', instanceOf: 'x', w: 10, h: 10, sizing: 'HUG/HUG', props: { Tone: 'loud' }, propTypes: { 'Tone#1:0': types[0], 'Tone#2:0': types[1] }, ...(values && { propValues: { 'Tone#1:0': values[0], 'Tone#2:0': values[1] } }) };
    return unstated(adapt(F({ children: [I] }), { layers: { I: '.i' } }, { ...CTX, ...(runtime && { runtime }), parity: { props: parity } }), null).gaps.length; };
  const two = ['BOOLEAN', 'VARIANT'];
  return said(two) === 1 && said(two, { runtime: ['I'] }) === 0 && said(two, { skip: ['Tone'] }) === 0 && said(two, { skip: ['x.Tone'] }) === 0 && said(['TEXT', 'TEXT']) === 0
    && said(['TEXT', 'INSTANCE_SWAP']) === 0 && said(['TEXT', 'INSTANCE_SWAP'], { swap: 'svg' }) === 1
    // (a boolean that is on asserts nothing either: only an off one is an attribute the page must not have)
    && said(['BOOLEAN', 'BOOLEAN'], { values: [true, true] }) === 0 && said(['BOOLEAN', 'BOOLEAN'], { values: [true, false] }) === 1;
})());
ok('an instance with two properties of the label name asserts no words, a gap at the layer that holds it; with one, its own', (() => {
  const label = (propTypes, propValues) => { const t = F({ children: [{ name: 'B', type: 'INSTANCE', instanceOf: 'button', w: 10, h: 10, props: { Label: 'Save' }, propTypes, ...(propValues && { propValues }) }] });
    const docs = adapt(t, { layers: { $root: '.f' } }, { ...CTX, children: true, snapshot: { ...CTX.snapshot, _meta: { components: ['button'] } }, parity: { props: { label: { prop: 'Label', placeholder: 'Label' } } } }), a = docs.flatMap((d) => d.assertions).find((x) => x.prop === '-children');
    return a && [a.expected[0].label, ...unstated(docs, null).gaps.map((g) => `${g.at} ${g.kind} ${g.why.split(':')[0]}`)].join('|'); };
  const two = { 'Label#1:0': 'TEXT', 'Label#2:0': 'TEXT' }, held = (a, b) => ({ 'Label#1:0': a, 'Label#2:0': b });
  return label({ 'Label#1:0': 'TEXT' }) === 'Save' && label(two, held('Go', 'Save')) === '|$root prop-type Label of button' && label(two, held('Label', 'Label')) === '';
})());
ok('a hugging instance sets words by the types it states, one of two that share a name included', (() => {
  const I = (i, propTypes) => ({ name: `I${i}`, type: 'INSTANCE', instanceOf: 'x', w: 20, h: 20, sizing: 'HUG/HUG', props: { Label: 'Go' }, propTypes });
  const within = (types) => doc(F({ w: 400, h: 20, layout: 'HORIZONTAL', children: [I(1, types), I(2, types)] })).assertions.find((a) => a.prop === 'width').within;
  return within({ 'Label#1:0': 'TEXT' }) === 2 && within({ 'Label#1:0': 'TEXT', 'Label#2:0': 'BOOLEAN' }) === 2 && within({ 'Label#1:0': 'VARIANT' }) === 0;
})());
ok('an instance whose exact key is a stored icon is no gap; one of its name with another key, or none, is', (() => {
  const snapshot = { _meta: { sources: { f: { owns: { icons: ['star'], iconFiles: { 'K-star': { 20: 'star-20.svg' } } } } } } };
  const gaps = (...placed) => { const lib = new Map(); for (const n of placed) libraryIndex(lib).of(n); return unstated([], lib, snapshot).gaps.map((g) => g.at).join(); };
  const star = (instanceOfKey) => ({ instanceOf: 'star', instanceOfKey });
  return gaps(star('K-star')) === '' && gaps(star('K-moon')) === 'star' && gaps(star()) === 'star' && gaps(star('K-star'), star('K-moon')) === 'star';
})());
ok('what a run could not state is a line a kind: its count, its first names, its first reasons', (() => {
  const gaps = [...Array.from({ length: 12 }, (_, i) => ({ at: `t:L${i + 10}`, kind: 'color', why: `c${i % 4} does not resolve` })), { at: 'q', kind: 'library', why: 'no spec' }];
  const lines = unstatedLines({ gaps, assisted: { 'prop-by-name': ['x.Label text'] } });
  return lines.length === 3 && /^ {2}color 12: t:L10, .*t:L19, and 2 more \(c0 .*, and 1 more\)$/.test(lines[0]) && lines[1] === '  library 1: q (no spec)'
    && /prop-by-name 1: x\.Label text$/.test(lines[2]) && unstatedLines({ gaps: [], assisted: {} }).length === 0;
})());
ok('a keyed instance\'s variant is the one its recorded name ends in; a component outside a set its one drawing; else none', (() => {
  const lib = new Map([['Block/p', { name: 'Block/p', key: 'K-p', set: {}, variants: [{ name: 'After=None' }, { name: 'After=h2' }] }], ['Graphic/earth', { name: 'Graphic/earth', key: 'K-e', variants: [{ name: 'earth' }] }]]);
  const ix = libraryIndex(lib), v = (n) => (variantOf(n, ix.of(n)) || {}).name || null;
  return v({ instanceOf: 'p / After=h2', instanceOfKey: 'K-p' }) === 'After=h2' && v({ instanceOf: 'earth', instanceOfKey: 'K-e' }) === 'earth'
    && v({ instanceOf: 'p / After=h9', instanceOfKey: 'K-p' }) === null && v({ instanceOf: 'p', instanceOfKey: 'K-p' }) === null
    // by name with no variant named: a set's first variant is no answer, a component outside a set its one drawing
    && v({ instanceOf: 'Block/p' }) === null && v({ instanceOf: 'Graphic/earth' }) === 'earth' && variantOf({ instanceOf: 'x' }, null) === null;
})());
ok('a variant its props state is told in a set that also stores it with a boolean off', (() => {
  const lib = new Map([['Bar', { name: 'Bar', key: 'K-b', set: {}, props: { Size: ['sm', 'lg'], Logo: 'BOOLEAN' }, variants: ['Size=sm', 'Size=lg', 'Size=sm, Logo=False', 'Size=lg, Logo=False'].map((name) => ({ name })) }]]);
  const v = (props) => { const n = { instanceOf: 'Bar', instanceOfKey: 'K-b', props }; return (variantOf(n, libraryIndex(lib).of(n)) || {}).name || null; };
  return v({ Size: 'lg' }) === 'Size=lg' && v({ Size: 'sm', Logo: false }) === 'Size=sm' && v({ Size: 'xl' }) === null;
})());
ok('an axis that shares its name with another property is read by its own key', (() => {
  const lib = new Map([['Bar', { name: 'Bar', key: 'K-b', set: {}, props: { Size: ['sm', 'lg'] }, defaultVariant: 'Size=sm', variants: [{ name: 'Size=sm' }, { name: 'Size=lg' }] }]]);
  const n = { instanceOf: 'Bar', instanceOfKey: 'K-b', props: { Size: 'words' }, propValues: { Size: 'lg', 'Size#1:0': 'words' } };
  // (an axis whose name two properties now share, neither of them the axis: no value is stated for it, so no default is)
  const drifted = { ...n, propTypes: { 'Size#1:0': 'TEXT', 'Size#2:0': 'TEXT' }, propValues: { 'Size#1:0': 'a', 'Size#2:0': 'b' } };
  return (variantOf(n, libraryIndex(lib).of(n)) || {}).name === 'Size=lg' && variantOf(drifted, libraryIndex(lib).of(drifted)) === null;
})());
passed();
