#!/usr/bin/env node
// node tools/parity/test-gates.mjs — from the toolkit root. The gates that
// need no browser, each fed the defect it exists for.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { slotsOf, unnamedOverrides, overrides, screenCoverage, componentCoverage, layerCoverage, copyMissing, staleContent, backlog, rawValues, glob, waivers, specKeys, configured, staleCopies } from './gates.mjs';
import { resolveBases } from './project.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ── overrides (gates 18, 27): one project's fixtures, carried over ─────── */
const library = new Map([['Avatar', { name: 'Avatar', variants: [
  { name: 'Content=Icon, Size=md', fills: ['Purple'], radius: 999 },
  { name: 'Content=Icon, Size=lg', fills: ['Purple'], radius: 999 },
] }]]);
const frame = (fills) => ({ name: 'Frame', children: [{ name: 'Marker', children: [{ name: 'Avatar', instanceOf: 'Avatar / Content=Icon, Size=lg', fills, radius: 999 }] }] });
ok('a value the frame changes inside an instance, on a layer nobody maps, is a finding',
  eq(unnamedOverrides(frame(['Blue']), { layers: new Set(['Marker']), library }), [{ layer: 'Marker > Avatar', field: 'fills', was: ['Purple'], now: ['Blue'] }]));
ok('mapping the layer answers it, and so does a reason, globbed or not',
  !unnamedOverrides(frame(['Blue']), { layers: new Set(['Marker', 'Marker > Avatar']), library }).length
  && !unnamedOverrides(frame(['Blue']), { layers: new Set(), waived: { 'Marker > Avatar.fills': 'the picture' }, library }).length
  && !unnamedOverrides(frame(['Blue']), { layers: new Set(), waived: { '* > Avatar.fills': 'every marker' }, library }).length);
ok('a value the frame leaves alone, and an instance of something with no spec, say nothing',
  !unnamedOverrides(frame(['Purple']), { layers: new Set(), library }).length
  && !unnamedOverrides({ name: 'F', children: [{ name: 'mail', instanceOf: 'mail / Size=24', fills: ['Blue'] }] }, { layers: new Set(), library }).length);
const groupLibrary = new Map([['Selection group', { name: 'Selection group', variants: [{ name: 'Validation=None', children: [
  { name: 'Label', instanceOf: '_Label / Required=True', props: { Indicator: true, Required: 'True', 'Label text': 'Label' } }] }] }]]);
const placed = (indicator) => ({ name: 'F', children: [{ name: 'Selection group', instanceOf: 'Selection group / Validation=None', props: {},
  children: [{ name: 'Label', instanceOf: '_Label / Required=True', props: { Indicator: indicator, Required: 'True', 'Label text': 'Role' } }] }] });
ok('a switch turned inside the placed instance is a finding on that inner layer, and new words are not',
  eq(unnamedOverrides(placed(false), { layers: new Set(['Selection group']), library: groupLibrary }), [{ layer: 'Selection group > Label', field: 'props.Indicator', was: true, now: false }])
  && !unnamedOverrides(placed(true), { layers: new Set(), library: groupLibrary }).length);
// 13 Oct: a library named its text prop `Label`, with no " text": words are
// known by the prop's type in the library, so new words are still no finding.
{
  const typed = new Map([['Selection group', groupLibrary.get('Selection group')], ['_Label', { name: '_Label', props: { Label: 'TEXT', Indicator: 'BOOLEAN' }, variants: [{ name: 'Required=True' }] }]]);
  const named = (label) => ({ name: 'F', children: [{ name: 'Selection group', instanceOf: 'Selection group / Validation=None', props: {},
    children: [{ name: 'Label', instanceOf: '_Label / Required=True', props: { Indicator: true, Required: 'True', Label: label } }] }] });
  typed.get('Selection group').variants[0].children[0].props.Label = 'Label';
  ok('a text prop named without " text" is still words, by its type in the library',
    !unnamedOverrides(named('Role'), { layers: new Set(), library: typed }).length);
}
// report c62145c3: the first variant drawn was taken for the default
{
  const set = (defaultVariant) => overrides({ library, targets: [{ name: 'a', mapping: { layers: { Marker: '.m' } }, spec: { props: { State: ['Hover', 'Default'] }, defaultVariant,
    variants: [{ ...frame(['Blue']), name: 'State=Hover' }, { ...frame(['Purple']), name: 'State=Default' }] } }] });
  const held = set('State=Default'), none = set(undefined), said = (r) => JSON.stringify(r).includes('records no default variant');
  ok('a set is compared on the variant it records as its default, not the first drawn', !JSON.stringify(held).includes('Blue') && !said(held));
  ok('a set with no default recorded is compared on its first, and says so', JSON.stringify(none).includes('Blue') && said(none));
}
// Review 2026-10-02 round 2, R10: an `overrides` reason had no staleness.
{
  const T = (name, fills, ov) => ({ name, kind: 'screen', mapping: { layers: { Marker: '.m' }, overrides: ov }, spec: { variants: [frame(fills)] } });
  const shared = { 'Marker > Avatar.fills': 'the picture' };
  const { findings: out } = overrides({ library, targets: [T('a', ['Purple'], shared), T('b', ['Blue'], shared), T('c', ['Purple'], { '* > Avatar.fills': 'gone' })] });
  ok('an overrides reason no target declaring it needs is stale; one a sharer needs is not',
    out.length === 1 && /c: overrides "\* > Avatar\.fills" excuses nothing/.test(out[0]));
}
// report 19788f79: the frame records a placed `p` as 'p / After=h2' and the library stores it as `Block/p`; the
// key the snapshot records beside the name says which, so its Text is words and its fills are compared
{
  const lib = new Map([['Block/p', { name: 'Block/p', key: 'K-p', set: {}, props: { Text: 'TEXT', After: ['None', 'h2'] }, variants: [{ name: 'After=None', fills: ['Ink'] }, { name: 'After=h2', fills: ['Ink'] }] }],
    ['Section', { name: 'Section', key: 'K-s', set: {}, variants: [{ name: 'Default', children: [{ name: 'p', instanceOf: 'p / After=h2', instanceOfKey: 'K-p', props: { Text: 'Lorem', After: 'h2' } }] }] }]]);
  const p = (o) => ({ name: 'p', instanceOf: 'p / After=h2', props: { Text: 'Most jobs arrive', After: 'h2' }, fills: ['Ink'], ...o });
  const placed = (o) => ({ name: 'F', children: [{ name: 'Section', instanceOf: 'Section / Default', instanceOfKey: 'K-s', children: [p({ instanceOfKey: 'K-p', ...o })] }] });
  ok('a placed instance is its library spec by the key it records: new words are content, a changed fill a finding',
    !unnamedOverrides(placed({}), { layers: new Set(), library: lib }).length
    && eq(unnamedOverrides(placed({ fills: ['Red'] }), { layers: new Set(), library: lib }), [{ layer: 'Section > p', field: 'fills', was: ['Ink'], now: ['Red'] }]));
  // a key no spec stores is a component this repo does not build, though a spec shares its name: never matched by name
  const other = new Map([['Avatar', { name: 'Avatar', key: 'K-mine', set: {}, variants: library.get('Avatar').variants }]]);
  const keyed = (key) => ({ name: 'Frame', children: [{ name: 'Avatar', instanceOf: 'Avatar / Content=Icon, Size=lg', ...(key ? { instanceOfKey: key } : {}), fills: ['Blue'], radius: 999 }] });
  ok('a key that names no stored spec is never matched by name; with no key recorded, the name answers',
    !unnamedOverrides(keyed('K-theirs'), { layers: new Set(), library: other }).length
    && unnamedOverrides(keyed('K-mine'), { layers: new Set(), library: other }).length === 1
    && unnamedOverrides(keyed(null), { layers: new Set(), library: other }).length === 1);
  // the layer excluded (the frame draws what the page does not build) is exempt, its subtree with it
  const T = (excluded, ov = {}) => ({ name: 't', kind: 'screen', mapping: { layers: {}, overrides: ov, excluded }, spec: { variants: [placed({ fills: ['Red'] })] } });
  ok('an excluded layer, and what it holds, is exempt from the overrides gate',
    overrides({ library: lib, targets: [T({})] }).findings.length === 1
    && !overrides({ library: lib, targets: [T({ 'Section > p': 'one text holds the paragraphs' })] }).findings.length
    && !overrides({ library: lib, targets: [T({ Section: 'not built' })] }).findings.length
    && overrides({ library: lib, targets: [T({ 'Section > p#2': 'another' })] }).findings.length === 1);
  // as the coverage gate takes it: an excluded layer's twins of one name and shape beside it are excluded with it
  const two = { name: 'F', children: [{ name: 'Section', instanceOf: 'Section / Default', instanceOfKey: 'K-s', children: [p({ instanceOfKey: 'K-p', fills: ['Red'] }), p({ instanceOfKey: 'K-p', fills: ['Red'] })] }] };
  const T2 = (excluded) => ({ name: 't', kind: 'screen', mapping: { layers: {}, overrides: {}, excluded }, spec: { variants: [two] } });
  ok('an excluded layer\'s twins are exempt with it, as coverage exempts them',
    overrides({ library: lib, targets: [T2({})] }).findings.length === 3 && !overrides({ library: lib, targets: [T2({ 'Section > p': 'one text' })] }).findings.length);
  // an instance placing another key than the stored spec's has no prop types to read: its props are not compared
  const lib2 = new Map([...lib, ['_Label', { name: '_Label', key: 'K-l', set: {}, props: { Required: ['True', 'False'] }, variants: [{ name: 'Required=True' }] }]]);
  lib2.set('Section', { ...lib.get('Section'), variants: [{ name: 'Default', children: [{ name: 'Label', instanceOf: '_Label / Required=True', instanceOfKey: 'K-l', props: { Required: 'True' } }] }] });
  const lab = (key) => ({ name: 'F', children: [{ name: 'Section', instanceOf: 'Section / Default', instanceOfKey: 'K-s', children: [{ name: 'Label', instanceOf: '_Label / Required=True', instanceOfKey: key, props: { Required: 'False' } }] }] });
  ok('a prop on an instance under another key than its stored spec\'s is not compared, the instance itself another component\'s; under the spec\'s own key it is',
    unnamedOverrides(lab('K-l'), { layers: new Set(), library: lib2 }).length === 1 && eq(unnamedOverrides(lab('K-old'), { layers: new Set(), library: lib2 }), [{ layer: 'Section > Label', field: 'component', was: '_Label (K-l)', now: '_Label (K-old)' }]));
}
// report f6ebabda: an instance whose variant could not be told was compared with nothing, in silence
{
  const inst = (o) => ({ name: 'F', children: [{ name: 'Bar', instanceOf: 'Bar', instanceOfKey: 'K-b', fills: ['Red'], ...o }] });
  const lib = (o) => new Map([['Bar', { name: 'Bar', key: 'K-b', ...o }]]);
  const run = (tree, library, waived = {}) => unnamedOverrides(tree, { layers: new Set(), library, waived });
  const drawn = { name: 'Bar', fills: ['Ink'] }, flip = { name: 'Bar, Show logo=False', fills: ['Red'] };
  ok('a component outside a set, stored with its booleans\' other drawings, is compared with its own drawing',
    eq(run(inst(), lib({ variants: [flip, drawn] })), [{ layer: 'Bar', field: 'fills', was: ['Ink'], now: ['Red'] }]));
  const sizes = { set: {}, props: { Size: ['sm', 'lg'] }, variants: [{ name: 'Size=sm', fills: ['Red'] }, { name: 'Size=lg', fills: ['Ink'] }] };
  ok('an instance of a set that states no variant is compared with the default the walk records, and says so',
    eq(run(inst(), lib({ ...sizes, defaultVariant: 'Size=lg' })), [{ layer: 'Bar', field: 'fills', was: ['Ink'], now: ['Red'], against: 'Size=lg' }]));
  ok('…its variant is the one its own props state, where they do',
    !run(inst({ props: { Size: 'sm' } }), lib({ ...sizes, defaultVariant: 'Size=lg' })).length);
  ok('…and one the walk records no default for, or that names a variant the spec does not hold, is unresolved by name',
    eq(run(inst(), lib(sizes)), [{ layer: 'Bar', field: 'variant', unresolved: 'Bar' }])
    && eq(run(inst({ instanceOf: 'Bar / Size=xl' }), lib({ ...sizes, defaultVariant: 'Size=lg' })), [{ layer: 'Bar', field: 'variant', unresolved: 'Bar / Size=xl' }])
    && eq(run(inst(), lib({ variants: [] })), [{ layer: 'Bar', field: 'variant', unresolved: 'Bar' }])
    && !run(inst(), lib(sizes), { 'Bar.variant': 'the walk is older than the default' }).length);
  // a set walked before its own fields were (no `set`): the variant the instance names still answers
  const { set: _set, ...old } = sizes;
  ok('a variant the instance names is read whatever the walk records of the set',
    eq(run(inst({ instanceOf: 'Bar / Size=lg' }), lib({ ...old, defaultVariant: 'Size=sm' })), [{ layer: 'Bar', field: 'fills', was: ['Ink'], now: ['Red'] }]));
  const T = { name: 't', kind: 'screen', mapping: { layers: {} }, spec: { variants: [inst()] } };
  ok('the gate\'s line names the instance it could not compare', /^t: Bar places Bar, .*not compared/.test(overrides({ library: lib(sizes), targets: [T] }).findings[0] || ''));
}
// inside a placed instance, a layer hidden, added or refilled, and a prop its twin lacks, returned nothing
{
  const icon = (o) => ({ name: 'Icon', type: 'VECTOR', fills: ['Ink'], ...o }), text = { name: 'Text', type: 'TEXT', fills: ['Ink'] };
  const Tag = (o) => ({ name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag / Size=sm', props: { Size: 'sm' }, ...o });
  const lib = (children, more = [], tag) => new Map([['Card', { name: 'Card', key: 'K-c', set: {}, props: { Tone: ['A'], 'Show icon': 'BOOLEAN' }, links: { 'Show icon': { kind: 'visible', layers: [['Icon']] } }, variants: [{ name: 'Tone=A', children }, ...(more.length ? more : [{ name: 'Tone=A, Show icon=False', children: children.filter((c) => c.name !== 'Icon') }])] }], ...(tag ? [['Tag', tag]] : [])]);
  const at = (children, props = {}) => ({ name: 'F', children: [{ name: 'Card', type: 'INSTANCE', instanceOf: 'Card / Tone=A', instanceOfKey: 'K-c', props: { Tone: 'A', 'Show icon': true, ...props }, children }] });
  const run = (children, library, { props, waived, excluded } = {}) => unnamedOverrides(at(children, props), { layers: new Set(), library, waived, excluded });
  const both = lib([icon(), text]);
  ok('inside a placed instance, a layer refilled is a finding on it, and one left alone is none',
    eq(run([icon({ fills: ['Red'] }), text], both), [{ layer: 'Card > Icon', field: 'fills', was: ['Ink'], now: ['Red'] }]) && !run([icon(), text], both).length);
  ok('inside a placed instance, a layer hidden or added is a finding by how many of its name are drawn',
    eq(run([text], both), [{ layer: 'Card > Icon', field: 'drawn', was: 1, now: 0 }]) && eq(run([icon(), text, text], both), [{ layer: 'Card > Text', field: 'drawn', was: 1, now: 2 }])
    && !run([text], both, { waived: { '* > Icon.drawn': 'no icon here' } }).length);
  ok('…one the instance\'s own boolean switches is the placement\'s, and a slot\'s content is content', (() => {
    const flips = lib([icon(), text], [{ name: 'Tone=A, Show icon=False', children: [text] }]), slot = (...children) => ({ name: 'Slot', type: 'SLOT', children });
    return !run([text], flips, { props: { 'Show icon': false } }).length && run([text], flips, { props: { 'Show icon': true } }).length === 1
      && !run([slot(icon({ fills: ['Red'] }), text)], lib([slot(icon())])).length;
  })());
  ok('what fills a slot is the frame\'s own however deep, and the same layers outside one are the component\'s', (() => {
    const box = (type, ...children) => ({ name: 'Box', type, children: [{ name: 'Content', type: 'FRAME', children }] });
    return !run([box('SLOT', text)], lib([box('SLOT', icon({ name: 'Mark' }))])).length && run([box('FRAME', text)], lib([box('FRAME', icon({ name: 'Mark' }))])).length === 2;
  })());
  ok('what could not be compared is a note, said once for every target it is in, and fails nothing', (() => {
    const T = (name) => ({ name, kind: 'screen', mapping: { layers: {} }, spec: { variants: [at([Tag()])] } });
    const { findings, notes } = overrides({ library: lib([Tag({ children: [icon()] })]), targets: [T('t'), T('u')] });
    return !findings.length && notes.length === 1 && /^inside Card > Tag was not compared: the walk of the component alone reached its layers \(t, u\)$/.test(notes[0]);
  })());
  ok('two properties of one name are compared each by its own key, the one the shared name no longer holds included', (() => {
    const twin = (first) => Tag({ props: { Tone: 'loud' }, propTypes: { 'Tone#1:0': 'BOOLEAN', 'Tone#2:0': 'VARIANT' }, propValues: { 'Tone#1:0': first, 'Tone#2:0': 'loud' } });
    return !run([twin(true)], lib([twin(true)])).length && eq(run([twin(false)], lib([twin(true)])), [{ layer: 'Card > Tag', field: 'props.Tone#1:0', was: true, now: false }]);
  })());
  ok('a prop is compared by the type the instance states, where the library holds its component under another key', (() => {
    const own = (Tone, o) => Tag({ instanceOfKey: 'K-new', props: { Tone }, ...o }), typed = { propTypes: { Tone: 'VARIANT' } }, old = { name: 'Tag', key: 'K-old', set: {}, props: { Tone: 'TEXT' }, variants: [{ name: 'Tone=a' }] };
    const at = (o) => run([own('b', o)], lib([own('a', o)], [], old));
    return eq(at(typed), [{ layer: 'Card > Tag', field: 'props.Tone', was: 'a', now: 'b' }]) && !at({}).length;
  })());
  ok('a prop only the frame or only the component records is said, not compared',
    eq(run([Tag({ props: { Size: 'sm', Dot: true } })], lib([Tag()])), [{ layer: 'Card > Tag', field: 'props.Dot', unresolved: 'the frame' }])
    && eq(run([Tag()], lib([Tag({ props: { Size: 'sm', Dot: true } })])), [{ layer: 'Card > Tag', field: 'props.Dot', unresolved: 'the component' }])
    && /^Card > Tag\.props\.Dot was not compared: the frame alone records it — .* \(t\)$/.test(overrides({ library: lib([Tag()]), targets: [{ name: 't', kind: 'screen', mapping: { layers: {} }, spec: { variants: [at([Tag({ props: { Size: 'sm', Dot: true } })])] } }] }).notes[0] || ''));
  ok('a nested instance only the component\'s walk opened, or a depth cut, is said; one only the frame\'s opened is held to its own component once', (() => {
    const tag = { name: 'Tag', set: {}, props: { Size: ['sm'] }, variants: [{ name: 'Size=sm', children: [icon()] }] }, red = Tag({ children: [icon({ fills: ['Red'] })] });
    const said = [{ layer: 'Card > Tag > Icon', field: 'fills', was: ['Ink'], now: ['Red'] }];
    return eq(run([Tag()], lib([Tag({ children: [icon()] })])), [{ layer: 'Card > Tag', field: 'inside', unresolved: 'the component' }])
      && eq(run([{ name: 'Box', type: 'FRAME', cut: true }], lib([{ name: 'Box', type: 'FRAME', children: [text] }])), [{ layer: 'Card > Box', field: 'inside', unresolved: 'the component' }])
      && eq(run([red], lib([Tag()], [], tag)), said) && eq(run([red], lib([Tag({ children: [icon()] })], [], tag)), said)
      && !run([red], lib([red], [], tag)).length;
  })());
}
// which layer a property shows is the walk's `links`, read at every value the instance states: judged by one boolean
// flipped at a time and a count of names, two of them off beside a swap read as layers hidden and added
{
  const G = (name, o) => ({ name, type: 'INSTANCE', instanceOf: name, ...o }), Item = (index, o) => ({ name: 'Item', type: 'FRAME', index, fills: ['Ink'], ...o });
  const run = (spec, props, children) => unnamedOverrides({ name: 'F', children: [{ name: 'Bar', type: 'INSTANCE', instanceOf: 'Bar', props, children }] }, { layers: new Set(), library: new Map([['Bar', { name: 'Bar', ...spec }]]) });
  const visible = (...segs) => ({ kind: 'visible', layers: segs.map((s) => [s]) });
  const text = { name: 'Text', type: 'TEXT' };
  const icons = { props: { Lead: 'BOOLEAN', Trail: 'BOOLEAN', More: 'BOOLEAN', Glyph: 'INSTANCE_SWAP' },
    links: { Lead: visible('plus'), Trail: visible('minus'), More: visible('star'), Glyph: { kind: 'mainComponent', layers: [['star']] } },
    variants: [{ name: 'Bar', children: [G('plus'), text, G('star'), G('minus')] }, { name: 'Bar, Lead=False', children: [text, G('star'), G('minus')] }, { name: 'Bar, Trail=False', children: [G('plus'), text, G('star')] }, { name: 'Bar, More=False', children: [G('plus'), text, G('minus')] }] };
  const off = { Lead: false, Trail: false, More: true, Glyph: 'heart' };
  ok('two booleans stated off beside a stated icon swap are the placement\'s, and a layer none of them shows is a finding',
    !run(icons, off, [text, G('heart')]).length
    && eq(run(icons, off, [G('heart')]), [{ layer: 'Bar > Text', field: 'drawn', was: 1, now: 0 }])
    && eq(run(icons, off, [text]), [{ layer: 'Bar > star', field: 'drawn', was: 1, now: 0 }])
    && eq(run(icons, { ...off, Lead: true }, [text, G('heart')]), [{ layer: 'Bar > plus', field: 'drawn', was: 1, now: 0 }]));
  const items = { props: { A: 'BOOLEAN', B: 'BOOLEAN', C: 'BOOLEAN' }, links: { A: visible('Item'), B: visible('Item[2]'), C: visible('Item[3]') },
    variants: [{ name: 'Bar', children: [Item(0), Item(1, { fills: ['Blue'] }), Item(2)] }, ...['A', 'B', 'C'].map((p) => ({ name: `Bar, ${p}=False`, children: [Item(0), Item(1)] }))] };
  ok('of three layers of one name, the ones their own booleans hide are gone and the one left is held to its own twin',
    !run(items, { A: false, B: true, C: false }, [Item(0, { fills: ['Blue'] })]).length
    && eq(run(items, { A: false, B: true, C: false }, [Item(0)]), [{ layer: 'Bar > Item', field: 'fills', was: ['Blue'], now: ['Ink'] }])
    && eq(run(items, { A: false, B: true, C: true }, [Item(0, { fills: ['Blue'] })]), [{ layer: 'Bar > Item', field: 'drawn', was: 2, now: 1 }]));
  // (two hidden namesakes share one address: the walk numbers a hidden layer after the ones that show)
  const hidden = { props: { A: 'BOOLEAN', B: 'BOOLEAN' }, links: { A: visible('Item'), B: visible('Item') },
    variants: [{ name: 'Bar', children: [text] }, { name: 'Bar, A=True', children: [Item(0), text] }, { name: 'Bar, B=True', children: [text, Item(2, { fills: ['Blue'] })] }] };
  ok('the layers booleans stated on show are the placement\'s, each held to its own drawing, and one left out is a finding',
    !run(hidden, { A: true, B: true }, [Item(0), text, Item(2, { fills: ['Blue'] })]).length
    && eq(run(hidden, { A: true, B: true }, [Item(0), text, Item(2)]), [{ layer: 'Bar > Item#2', field: 'fills', was: ['Blue'], now: ['Ink'] }])
    && eq(run(hidden, { A: true, B: true }, [Item(0), text]), [{ layer: 'Bar > Item', field: 'drawn', was: 2, now: 1 }]));
  const unsaid = [{ layer: 'Bar > Item', field: 'drawn', unresolved: 'Bar' }], one = [Item(0)], state = { A: false, B: false, C: true };
  ok('a layer whose property, drawing or stated value is not recorded is said as not compared, never a finding',
    eq(run({ ...items, links: undefined }, state, one), unsaid) && eq(run({ ...items, variants: items.variants.slice(0, 1) }, state, one), unsaid)
    && eq(run(items, { A: false }, one), unsaid));
}
// a statement was dropped with nothing recorded to answer for it: a swap no property governs, another component under the
// same name, a boolean stated against what is drawn, and a hidden layer in a spec whose walk records that none is linked
{
  const G = (name, o) => ({ name, type: 'INSTANCE', instanceOf: name, instanceOfKey: `K-${name}`, ...o }), text = { name: 'Text', type: 'TEXT' };
  const glyph = (...layers) => ({ Glyph: { kind: 'mainComponent', layers: layers.map((s) => [s].flat()) } });
  const bar = (o) => ['Bar', { name: 'Bar', props: { Glyph: 'INSTANCE_SWAP' }, ...o }];
  const run = (entries, children, { props = {}, walked } = {}) => unnamedOverrides({ name: 'F', children: [{ name: 'Bar', type: 'INSTANCE', instanceOf: 'Bar', props, children }] }, { layers: new Set(), library: new Map(entries), walked });
  const drawn = (name, was, now) => ({ layer: `Bar > ${name}`, field: 'drawn', was, now }), unread = (name, field = 'drawn', by = 'Bar') => ({ layer: `Bar > ${name}`, field, unresolved: by });
  // the links are left out where none is linked, from the release of the walk that records them
  const plain = [bar({ props: { Dot: 'BOOLEAN' }, variants: [{ name: 'Bar', children: [text, G('star')] }] })], at = (release) => run(plain, [G('star')], { props: { Dot: true }, walked: new Map([['Bar', release]]) });
  ok('a layer hidden in a spec with no links is a finding where its walk records them (none is linked), and a note where it does not or no release is stated',
    eq(at('0.50.0'), [drawn('Text', 1, 0)]) && eq(at('0.140.0'), at('0.50.0')) && eq(at('0.49.3'), [unread('Text')]) && eq(at(null), at('0.49.3')) && eq(run(plain, [G('star')], { props: { Dot: true } }), at(null)));
  const two = { variants: [{ name: 'Bar', children: [text, G('star'), G('plus')] }] };
  ok('an instance in another\'s place is content where a recorded swap reaches the layer, and a finding where none does',
    !run([bar({ ...two, links: glyph('star') })], [text, G('heart'), G('plus')]).length
    && eq(run([bar({ ...two, links: glyph('star') })], [text, G('star'), G('heart')]), [drawn('plus', 1, 0), drawn('heart', 0, 1)])
    && eq(run([bar({ ...two, links: glyph('star') })], [text, G('plus')]), [drawn('star', 1, 0)])
    && eq(run([bar({ ...two, links: { Glyph: { ...glyph('star').Glyph, variants: ['Tone=A'] } } })], [text, G('heart'), G('plus')]), [drawn('star', 1, 0), drawn('heart', 0, 1)]));
  ok('…and where the walk that stored the spec does not say, a note', eq(run([bar(two)], [text, G('heart'), G('plus')]), [unread('star'), unread('heart')])
    && eq(run([bar(two)], [text, G('heart'), G('plus')], { walked: new Map([['Bar', '0.140.0']]) }), [drawn('star', 1, 0), drawn('heart', 0, 1)]));
  // (the swap of a component nested in it is in that component's own spec)
  const inTag = (child) => G('Tag', { children: [child] }), nest = (tag) => [bar({ props: {}, links: {}, variants: [{ name: 'Bar', children: [inTag(G('star'))] }] }), ...(tag ? [['Tag', { name: 'Tag', key: 'K-Tag', props: { Glyph: 'INSTANCE_SWAP' }, variants: [{ name: 'Tag', children: [G('star')] }], ...tag }]] : [])];
  ok('a swap inside a nested component is answered by that component\'s own links, and by a note where it is not stored',
    !run(nest({ links: glyph('star') }), [inTag(G('heart'))]).length && run(nest({ links: glyph('other') }), [inTag(G('heart'))]).length === 2
    && eq(run(nest(), [inTag(G('heart'))]), [unread('Tag > star', 'drawn', 'Tag'), unread('Tag > heart', 'drawn', 'Tag')]));
  const other = G('star', { instanceOf: 'heart', instanceOfKey: 'K-heart' }), one = { variants: [{ name: 'Bar', children: [text, G('star')] }] };
  ok('a layer that places another component than the design\'s under the same name is a finding, unless a recorded swap reaches it',
    eq(run([bar({ ...one, links: {} })], [text, other]), [{ layer: 'Bar > star', field: 'component', was: 'star', now: 'heart' }])
    && !run([bar({ ...one, links: glyph('star') })], [text, other]).length && eq(run([bar(one)], [text, other]), [unread('star', 'component')])
    && !run([bar({ ...one, links: {} })], [text, G('star', { instanceOf: 'star / Size=lg' })]).some((x) => x.field === 'component')
    && /^which component Bar > star places was not compared: /.test(overrides({ library: new Map([bar(one)]), targets: [{ name: 't', mapping: { layers: {} }, spec: { variants: [{ name: 'F', children: [{ name: 'Bar', type: 'INSTANCE', instanceOf: 'Bar', children: [text, other] }] }] } }] }).notes[0] || ''));
  const sees = { props: { A: 'BOOLEAN', B: 'BOOLEAN' }, links: { A: { kind: 'visible', layers: [['Dot']] }, B: { kind: 'visible', layers: [['Mark']] } } }, dot = { name: 'Dot', type: 'FRAME' };
  ok('a boolean whose drawing is not stored, stated against what is drawn, or not stated, is a note on each layer it shows, and none where the two agree', (() => {
    const say = (base, props, mine) => run([bar({ ...sees, variants: [{ name: 'Bar', children: base }] })], mine, { props });
    return eq(say([text], { A: true, B: true }, [text]), [unread('Dot'), unread('Mark')]) && eq(say([text, dot], { A: false, B: true }, [text, dot]), [unread('Dot'), unread('Mark')])
      && !say([text, dot], { A: true, B: false }, [text, dot]).length && eq(say([text, dot], { A: true }, [text, dot]), [unread('Mark')]);
  })());
}
ok('an empty library is refused, not passed', (() => { try { unnamedOverrides(frame([]), { layers: new Set(), library: new Map() }); return false; } catch { return true; } })());

/* ── layer coverage (gates 8, 13) ──────────────────────────────────────── */
const card = (name) => ({ name, type: 'FRAME', children: [{ name: 'Title', type: 'TEXT' }] });
const screen = { name: 'S', type: 'FRAME', children: [
  { name: 'Main', type: 'FRAME', fills: ['Bg'], children: [card('Card'), card('Card'), card('Card')] },
  { name: 'Dialog', type: 'INSTANCE', instanceOf: 'Dialog', children: [{ name: 'Header', type: 'FRAME' }, { name: 'Content slot', type: 'SLOT', children: [{ name: 'Form', type: 'FRAME' }] }] },
  { name: 'Sort', type: 'FRAME', children: [{ name: 'Label', type: 'TEXT' }] },
] };
const base = { Main: 'main', 'Main > Card': '.card', 'Main > Card > Title': '.card h2', Dialog: 'dialog', Sort: '.sort', 'Sort > Label': null };
const { Sort: _s, 'Sort > Label': _l, ...unsorted } = base;
ok('a slot holds the screen\'s own layers, a component\'s own parts are its instance\'s, and repeated cards stand behind one',
  eq(screenCoverage(screen, { layers: base }).missed, ['Dialog > Content slot > Form']));
// report 347e1383: a slot inside a component that sits in the screen's slot content is that component's; its content
// (a job item's tags) is covered with it, never a layer each; the first slot still opens the screen's own content
{
  const item = (n) => ({ name: 'Item', type: 'INSTANCE', instanceOf: 'Item', children: [{ name: 'Tag slot', type: 'SLOT', children: Array.from({ length: n }, () => ({ name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag' })) }] });
  const list = { name: 'S', type: 'FRAME', children: [{ name: 'List', type: 'INSTANCE', instanceOf: 'List', children: [{ name: 'Content slot', type: 'SLOT', children: [item(4), item(3)] }] }] };
  ok('a slot inside a component placed in the screen\'s slot content is that component\'s: its tags are covered with the item, the item is the screen\'s',
    eq(screenCoverage(list, { layers: { List: '.list' } }).missed, ['List > Content slot > Item', 'List > Content slot > Item#2']) && !screenCoverage(list, { layers: { List: '.list', 'List > Content slot > Item': '.item' } }).missed.length);
  // a row that is a wrapper instance, each holding one item whose tags sit in the item's own slot: still one kind
  const wrap = (n) => ({ name: 'Row', type: 'INSTANCE', instanceOf: 'Row', children: [{ name: 'Content slot', type: 'SLOT', children: [item(n)] }] });
  const rows = { name: 'S', type: 'FRAME', children: [{ name: 'Col', type: 'FRAME', children: [wrap(4), wrap(2)] }] };
  ok('a slot inside a repeated row, however deep, keeps its content with the row',
    !screenCoverage(rows, { layers: { Col: '.col', 'Col > Row': '.row' } }).missed.length);
  // …but a component placed once in the screen's slot content opens its own slot: what the designer put in a dialog's
  // slot inside a template's slot is the screen's to map
  const form = { name: 'Form', type: 'FRAME', children: [{ name: 'Field', type: 'FRAME' }] };
  const tpl = { name: 'S', type: 'FRAME', children: [{ name: 'Tpl', type: 'INSTANCE', instanceOf: 'Tpl', children: [{ name: 'Main slot', type: 'SLOT', children: [{ name: 'Dialog', type: 'INSTANCE', instanceOf: 'Dialog', children: [{ name: 'Content slot', type: 'SLOT', children: [form] }] }] }] }] };
  ok('…while a component placed once keeps its slot open: a dialog\'s form inside a template\'s slot is still the screen\'s to map',
    eq(screenCoverage(tpl, { layers: { Tpl: '.tpl', 'Tpl > Main slot > Dialog': 'dialog' } }).missed, ['Tpl > Main slot > Dialog > Content slot > Form', 'Tpl > Main slot > Dialog > Content slot > Form > Field']));
}
ok('a wrapper mapped to null that paints is a miss, and a layer excused takes its subtree',
  eq(screenCoverage(screen, { layers: { ...base, Main: null, 'Dialog > Content slot > Form': '.form' } }).missed, ['Main (mapped to null, but it paints)'])
  && !screenCoverage(screen, { layers: { ...unsorted, 'Dialog > Content slot > Form': '.form' }, excluded: { Sort: 'not built' } }).missed.length
  && eq(screenCoverage(screen, { layers: { ...unsorted, 'Dialog > Content slot > Form': '.form' } }).missed, ['Sort', 'Sort > Label']));
// Review 2026-10-02 round 3, S1: a slot was found by the name "Content slot",
// so a SLOT called "Main menu slot" was walked as its instance's chrome and the
// seven navigation buttons in two of them were never counted (home, 0 missed).
const navScreen = { name: 'S', type: 'FRAME', children: [
  { name: 'Top navigation', type: 'INSTANCE', instanceOf: 'Top navigation', children: [{ name: 'Main menu slot', type: 'SLOT', children: [{ name: 'Navigation button', type: 'INSTANCE', instanceOf: 'Navigation button' }] }] },
  { name: 'Card', type: 'INSTANCE', instanceOf: 'Card', children: [{ name: 'Content slot', type: 'FRAME', children: [{ name: 'Placeholder', type: 'FRAME' }] }] },
] };
ok('a slot is a SLOT whatever it is called, and a frame called "Content slot" is not one',
  eq(screenCoverage(navScreen, { layers: { 'Top navigation': 'nav', Card: '.card' } }).missed, ['Top navigation > Main menu slot > Navigation button']));
ok('an excuse for a layer the frame no longer draws is stale', eq(screenCoverage(screen, { layers: base, excluded: { Filter: 'gone' } }).stale, ['Filter']));
// Review 2026-10-02 item 19: a -present waiver on a layer the frame draws took
// its subtree here and was never stale; that is `excluded`'s job alone.
ok('a -present waiver no longer credits a null-mapped painter; excluded does',
  eq(screenCoverage(screen, { layers: { ...base, Main: null, 'Dialog > Content slot > Form': '.form' }, waivers: { 'Main.-present': 'behind the dialog' } }).missed, ['Main (mapped to null, but it paints)'])
  && !screenCoverage(screen, { layers: { ...base, Main: null, 'Dialog > Content slot > Form': '.form' }, excluded: { Main: 'behind the dialog' } }).missed.length);

/* ── waivers (gate 6, at load) ─────────────────────────────────────────── */
// Review 2026-10-02 items 1, 17, 19: an open number, a field nothing reads, a
// key respelled out from under its layer, a -present on a layer the frame
// draws, and a base's `false` that drops nothing — each sat green.
const target = (name, kind, tree, layers, declared) => ({ name, kind, spec: { variants: [tree] }, mapping: { layers, waivers: declared }, variants: new Map([[tree.name, { layers, own: {} }]]) });
const frameTree = { name: 'F', type: 'FRAME', children: [{ name: 'Main', type: 'FRAME', children: [{ name: 'Title', type: 'TEXT' }] }] };
const unused = [];
resolveBases({ a: { nodes: { Main: 'main' } }, b: { base: 'a', nodes: { Main: false, Aside: false } } }, unused);
const found = waivers({ unusedFalse: unused, targets: [
  target('home', 'screen', frameTree, { Main: 'main', 'Main > Title': 'h1', Toggle: '.toggle' }, {
    'Main > Title.width': { reason: 'Figma rounds the line', fix: 'figma', within: 0.7 },
    'Main.height': 'the feed',
    'Title.width': { reason: 'a short path', content: true, within: 2 },
    'Main.-present': { reason: 'behind the dialog', decision: true },
    'Toggle.-present': { reason: 'the page keeps the switch', fix: 'figma' },
    'Main > Title.color': { reason: 'r', decision: true, accepted: true },
  }),
] });
// report 24f8c245: an a11y: waiver names a rule, no layer, so no frame has to draw one, and its shape is still held
ok('an a11y: waiver is not refused for a layer no frame draws, and its shape is held',
  (() => { const said = waivers({ targets: [target('chip', 'component', frameTree, { Main: 'main' }, { 'State=Press :: a11y:axe:color-contrast': { reason: 'ruled', decision: true }, 'a11y:unmeasured': { reason: 'r', decision: true } })] });
    return said.length === 1 && /unmeasured never fails a run/.test(said[0]); })());
// 2026-11-10: copy paths left on a renamed layer's old name asserted nothing
ok('a copy, runtime or children path the frame does not draw, or no selector maps, is named; a mapped one passes, and children: true is a switch',
  (() => {
    const t = target('home', 'screen', frameTree, { Main: 'main' }, {});
    t.mapping.layers['Main > Title'] = 'h1';
    t.mapping.copy = ['Main > Title', 'Column > Text']; t.mapping.runtime = ['Main']; t.mapping.children = ['Gone'];
    const f = waivers({ targets: [t] });
    const u = target('home', 'screen', frameTree, { Main: 'main' }, {}); u.mapping.copy = ['Main > Title']; u.mapping.children = true;
    const g = waivers({ targets: [u] });
    return f.length === 2 && f.some((l) => /copy "Column > Text"/.test(l)) && f.some((l) => /children "Gone"/.test(l))
      && g.length === 1 && /no selector maps/.test(g[0])
      && (() => { const r = target('home', 'screen', frameTree, { Main: 'main' }, {}); r.mapping.root = 'body'; r.mapping.copy = ['$root']; return waivers({ targets: [r] }).length === 0; })();
  })());
// Report 2d844883: a swap renames the icon layer to the glyph (`Content > banknote`); a waiver, copy path or exclusion
// on the component's own path `… > Content > Icon` read as drawing nothing, though adapt measures it there
ok('the waivers and coverage gates read a layer an INSTANCE_SWAP renamed at its component\'s path, by the project\'s prop links', (() => {
  const tree = { name: 'F', type: 'FRAME', children: [{ name: 'Row', type: 'INSTANCE', instanceOf: 'Row', props: { Icon: 'banknote' }, children: [
    { name: 'Content', type: 'FRAME', children: [{ name: 'banknote', type: 'INSTANCE', instanceOf: 'banknote / Size=16', children: [{ name: 'Icon', type: 'VECTOR' }] }] }] }] };
  const t = target('s', 'screen', tree, { Row: '.row', 'Row > Content > Icon': '.icon' }, { 'Row > Content > Icon.width': { reason: 'r', fix: 'figma', within: 1 } });
  t.mapping.copy = ['Row > Content > Icon']; t.mapping.excluded = { 'Row > Content > Icon > Icon': 'drawn by the icon font' };
  const propLinks = new Map([['Row', { Icon: { kind: 'mainComponent', layers: [['Content', 'Icon']] } }]]);
  const said = (links) => [...waivers({ targets: [t], propLinks: links }), ...layerCoverage({ targets: [t], library: new Map(), propLinks: links })];
  return said(propLinks).length === 0 && said(new Map()).length === 3;
})());
// Round 3: a `*` key under waivers passed the gate and excused nothing (only
// appWaivers expand one), and as a decision it was never stale either.
ok('a glob outside appWaivers is refused; inside them it is read',
  waivers({ targets: [target('home', 'screen', frameTree, { Main: 'main' }, { '*Main.background-color': { reason: 'r', decision: true } })] }).some((l) => /read in appWaivers only/.test(l))
  && !waivers({ targets: [{ ...target('home', 'screen', frameTree, { Main: 'main' }, {}), mapping: { layers: { Main: 'main' }, waivers: {}, appWaivers: { 'Ma*': { reason: 'live', content: true } } } }] }).some((l) => /appWaivers only/.test(l)));
ok('the waivers gate names an open number with no owner, a short path that names nothing, a -present the frame draws, a field nothing reads and a false that drops nothing; a mapped -present passes',
  found.some((l) => /Main\.height: no owner/.test(l)) && found.some((l) => /Main\.height: height is a number/.test(l))
  && found.some((l) => /Title\.width — no variant or frame that declares it draws Title/.test(l))
  && found.some((l) => /Main\.-present — the frame draws Main/.test(l)) && found.some((l) => /"accepted" is not a waiver field/.test(l))
  && found.some((l) => /^b: nodes "Aside" is false and inherits nothing/.test(l)) && !found.some((l) => /"Main" is false/.test(l))
  && !found.some((l) => /Toggle/.test(l)) && !found.some((l) => /Main > Title\.width/.test(l)));
const variant = { name: 'V', type: 'COMPONENT', children: [{ name: 'Box', type: 'FRAME', children: [{ name: 'Badge', type: 'INSTANCE', instanceOf: 'Badge / Tone=Red', children: [{ name: 'Dot' }] }] },
  { name: 'Content slot', type: 'SLOT', children: [{ name: 'Placeholder', type: 'FRAME' }] }, { name: 'Vector', type: 'VECTOR' }] };
ok('a variant\'s library instance under a mapped layer is its own run\'s, what its slot holds is the caller\'s, and Figma\'s primitives are not layers',
  eq(componentCoverage(variant, { Box: '.box', 'Content slot': '.slot' }, new Map([['Badge', { name: 'Badge' }]])).missed, [])
  && eq(componentCoverage(variant, { 'Content slot': '.slot' }, new Map([['Badge', { name: 'Badge' }]])).missed, ['Box'])
  // S1: the slot is the type, not the name
  && eq(componentCoverage({ ...variant, children: [{ name: 'Buttons slot', type: 'SLOT', children: [{ name: 'Placeholder', type: 'FRAME' }] }] }, { 'Buttons slot': '.b' }, new Map()).missed, [])
  && eq(componentCoverage({ ...variant, children: [{ name: 'Content slot', type: 'FRAME', children: [{ name: 'Placeholder', type: 'FRAME' }] }] }, { 'Content slot': '.b' }, new Map()).missed, ['Content slot > Placeholder'])
  // round 4 (F1): a variant the plugin derived from a boolean records its slot as a FRAME; the set's props still say which names are slots
  && eq(componentCoverage({ ...variant, children: [{ name: 'Main menu slot', type: 'FRAME', children: [{ name: 'Navigation button', type: 'INSTANCE' }] }] }, { 'Main menu slot': '.b' }, new Map(), slotsOf({ props: { 'Main menu slot': 'SLOT', 'Title text': 'TEXT' } })).missed, [])
  && eq(slotsOf({ props: { 'Main menu slot': 'SLOT', 'Title text': 'TEXT' } }).size, 1) && eq(slotsOf(undefined).size, 0));
// F7: what the gates ignore is decided by node type (names.js isPrimitive): geometry whatever it is called, a frame or
// group only by a Figma default name, an instance never
ok('geometry is ignored by its type (a vector called Icon too), an instance is a real part whatever it is called, a frame is ignored only by a default name',
  eq(componentCoverage({ name: 'V', type: 'COMPONENT', children: [{ name: 'Vector 3', type: 'VECTOR' }, { name: 'Icon', type: 'VECTOR' }, { name: 'Dot', type: 'ELLIPSE' }, { name: 'Union', type: 'BOOLEAN_OPERATION' },
    { name: 'Icon', type: 'INSTANCE' }, { name: 'Frame 3', type: 'INSTANCE' }, { name: 'Frame 3', type: 'FRAME' }, { name: 'Icon', type: 'FRAME' }, { name: 'Vector', type: 'FRAME' }] }, {}, new Set()).missed, ['Icon#2', 'Frame 3', 'Icon#3', 'Vector']));
ok('a library instance is credited by its component\'s name, whatever folder the store keeps it in (a platform library stores `mobile-badge`)',
  eq(layerCoverage({ parity: {}, library: new Map([['Badge', {}]]), specs: new Map([['mobile-badge', {}]]), targets: [target('card', 'component', variant, { Box: '.box', 'Content slot': '.slot' }, {})] }), []));

/* ── copy ─────────────────────────────────────────────────────────────── */
const copyFrame = { name: 'F', children: [{ name: 'A', text: 'Javi is asking you for a\nMid UI Designer role' }, { name: 'B', text: 'Drive the strategy\nOwn the system' }, { name: 'C', text: '19 August 2026' }, { name: 'D', text: 'Import' }] };
const said = ['Javi is asking you for a Mid UI Designer role', 'Drive the strategy', 'Import 12 rows', '2 October 2026'];
const c = copyMissing(copyFrame, said, { content: { '* 2026': 'the feed\'s dates' } });
ok('a text is said whole or line by line, a word inside a longer one is not said, and a globbed excuse answers its family',
  eq(c.missing, ['Own the system', 'Import']) && eq([...c.used], ['* 2026']));
ok('an excuse is stale only when no frame that declares it still needs it',
  eq(staleContent([{ name: 'a', declared: { Detals: 'typo' }, used: new Set() }, { name: 'b', declared: { Detals: 'typo' }, used: new Set(['Detals']) }]), [])
  && eq(staleContent([{ name: 'a', declared: { Detals: 'typo' }, used: new Set() }]).map((s) => s.key), ['Detals']));

/* ── backlog (gate 2) ─────────────────────────────────────────────────── */
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-gates-'));
for (const f of ['button', 'chip', 'icon', 'link']) fs.mkdirSync(path.join(dir, f));
const icons = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-icons-'));
fs.writeFileSync(path.join(icons, 'house-16.svg'), '');
const project = (entries) => ({
  repo: dir, parity: { backlog: 'backlog.json' }, backlog: entries, paths: { components: dir, icons },
  specs: new Map([['button', {}], ['chip', {}]]), frames: new Map([['1-1-home', {}], ['1-2-scroll', {}]]),
  targets: [{ kind: 'component', folder: 'button' }, { kind: 'screen', folder: '1-1-home' }],
  snapshot: { _meta: { icons: ['house', 'star'] } },
});
const b = backlog(project({ chip: 'not built yet: the design is a week old and has no story', '1-2-scroll': { needs: 'scroll-position', reason: 'the runner cannot scroll' }, _code: { icon: 'one snippet draws every glyph', link: '' } }));
ok('a screen excused by a capability the runner has is refused, a folder with no spec needs a reason, and a missing icon is named',
  b.some((x) => /1-2-scroll: a screen is excused only by/.test(x)) && b.some((x) => /^link: under `_code`.* with no reason/.test(x))
  && b.some((x) => /icon star: in the library, missing/.test(x)) && !b.some((x) => /^chip:/.test(x)) && !b.some((x) => /^icon:/.test(x)));
// Review 2026-10-02 item 41: carried by one project's own test, dropped in the move
ok('a screen\'s reason says enough to argue with, and never that its code is in src/app',
  backlog(project({ '1-2-scroll': { needs: 'interaction', reason: 'a drag' } })).some((x) => /^1-2-scroll: a screen's reason has to say enough/.test(x))
  && backlog(project({ '1-2-scroll': { needs: 'interaction', reason: 'the page is built under src/app and the run cannot open it at all' } })).some((x) => /^1-2-scroll: excused for where its code lives/.test(x))
  && !backlog(project({ '1-2-scroll': { needs: 'interaction', reason: 'the state exists only mid-drag, after a gesture the page state cannot drive' } })).some((x) => /^1-2-scroll/.test(x)));
ok('a spec or a frame nothing maps and nothing excuses fails, and an entry for what is measured is stale',
  backlog(project({ button: 'old' })).some((x) => /^button: in backlog.json and measured/.test(x))
  && backlog(project({})).some((x) => /^chip: a component spec nothing maps/.test(x)) && backlog(project({})).some((x) => /^1-2-scroll: a frame marked ready for dev that nothing maps/.test(x)));
fs.rmSync(dir, { recursive: true, force: true });
fs.rmSync(icons, { recursive: true, force: true });

/* ── gate 10, and what a project leaves off ─────────────────────────────── */
// Review 2026-10-02 item 6 made a registered repo missing from this machine a note; since 2026-12-04 gate 10 reads no
// other project at all (toolkit-standard §D 10: staleness from the walk's code), so none can turn it red or quiet it.
ok('gate 10 reads no other project: a registered repo missing from this machine changes nothing', (() => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'parity-keys-'));
  const r0 = specKeys({ repo: root, specs: new Map(), frames: new Map(), snapshot: {} });
  fs.mkdirSync(path.join(root, 'gone'), { recursive: true });
  fs.writeFileSync(path.join(root, 'gone', 'design-system-context.md'), '```json snapshot-routing\n' + JSON.stringify({ repo: path.join(root, 'nowhere'), files: { screens: { key: 'k', id: 'i' } } }) + '\n```\n');
  const r = specKeys({ repo: root, specs: new Map(), frames: new Map(), snapshot: {} });
  fs.rmSync(root, { recursive: true, force: true });
  return JSON.stringify(r) === JSON.stringify(r0) && r.findings.length === 0;
})());
// Review 2026-10-02 item 18: three opt-ins off on one project, said nowhere
ok('what a project leaves off is said, and what it turns on is not', (() => {
  const t = (kind, m) => ({ kind, mapping: m });
  const off = configured({ parity: {}, targets: [t('screen', { route: '/' })] }).notes.join(' | ');
  const on = configured({ parity: { position: true, props: {}, children: true, baseline: {} }, targets: [t('component', { controls: {}, variants: [] }), t('screen', { storyId: 's' })] }).notes;
  return ['position', 'props', 'children', 'codeOnly', 'copy', 'baseline'].every((k) => off.includes(`${k}: not configured`)) && on.length === 0;
})());

/* ── literals (gate 5), and the glob every excuse table shares ─────────── */
ok('a typed hex, an unbound gap and an unbound radius are raw; a bound one and a space-between gap are not',
  eq(rawValues({ fills: ['#fff'], gap: 8, radius: 4, bindings: { radius: 'Corner/4' } }).map(([k]) => k), ['fill', 'gap'])
  && !rawValues({ gap: 8, align: 'SPACE_BETWEEN/CENTER' }).length
  // (a weight on a layer painting no stroke draws nothing: no raw value to bind)
  && !rawValues({ strokeSides: [1, 1, 1, 1] }).length && eq(rawValues({ strokes: ['#000'], strokeSides: [1, 1, 1, 1] }).map(([k]) => k), ['stroke', 'stroke width']));
ok('a glob spans anything and keeps the rest literal', glob('Main > Section* > Card*.width').test('Main > Section#2 > Card#3.width') && !glob('A.b').test('Axb'));
// gate 29: one library key reached through two imported copies is a stale copy
{
  const inst = (id, name) => ({ name: 'Label', type: 'INSTANCE', instanceOf: `_Label / ${name}`, instanceOfKey: 'k1', instanceOfId: id, children: [] });
  const screen = (name, ...kids) => [name, { id: name, name, tree: { name: 'Frame', type: 'FRAME', children: kids } }];
  const one = staleCopies({ frames: new Map([screen('a', inst('1:1', 'Required=True')), screen('b', { name: 'Form', type: 'FRAME', children: [inst('1:1', 'Required=False')] })]) });
  const two = staleCopies({ frames: new Map([screen('a', inst('1:1', 'Required=True')), screen('b', { name: 'Form', type: 'FRAME', children: [inst('9:9', 'Required=False')] })]) });
  const comp = staleCopies({ specs: new Map([['c', { variants: [{ name: 'V', children: [inst('9:9', 'x')] }] }]]), frames: new Map([screen('a', inst('1:1', 'x'))]) });
  ok('one key under one copy passes; under two, nested or not, it names both copies and the set; a component spec is not read',
    one.length === 0 && two.length === 1 && /^_Label: .*2 imported copies \(1:1 in a, 9:9 in b\)/.test(two[0]) && comp.length === 0);
}

ok('a translation is a decision stated once: no reason, an owner, an open number or a bad `on` is named; a sound one passes',
  (() => {
    const g = (T) => waivers({ targets: [], parity: { translations: T } });
    return g({ '*_h2.padding-bottom': { reason: 'Figma has no margins', within: 16 } }).length === 0
      && g({ 'Main.height': { reason: 'the bar', within: 152, on: 'desktop--*' } }).length === 0
      && /takes no owner/.test(g({ 'Main.height': { reason: 'r', within: 1, decision: true } }).join())
      && /reason, within/.test(g({ 'Main.height': 'a string' }).join())
      && /a glob, or a list of them, over target names/.test(g({ 'Main.height': { reason: 'r', within: 1, on: 3 } }).join())
      && g({ 'Main.height': { reason: 'r' } }).length > 0
      && g({ 'Main.padding-bottom': { reason: 'r', decision: 'unset' } }).length === 0
      && g({ 'Main.height': [{ reason: 'r', within: 1, on: 'desktop--*' }, { reason: 'r', within: 2, on: 'mobile--*' }] }).length === 0
      && /takes no owner/.test(g({ 'Main.height': [{ reason: 'r', within: 1, fix: 'code' }] }).join())
      && g({ 'Main.height': { reason: 'r', within: 1, on: ['desktop--a', 'desktop--b'], except: 'desktop--b' } }).length === 0
      && /`on` is a glob/.test(g({ 'Main.height': { reason: 'r', within: 1, on: '' } }).join())
      && /`on` is a glob/.test(g({ 'Main.height': { reason: 'r', within: 1, on: [] } }).join())
      && /never a variant/.test(g({ 'State=hover :: Main.height': { reason: 'r', within: 1 } }).join())
      && /`except` is a glob/.test(g({ 'Main.height': { reason: 'r', within: 1, except: [3] } }).join())
      && /names a layer and a prop/.test(g({ 'Modal': { reason: 'r' } }).join())
      && /clipped text is a screen's own/.test(g({ 'Main > Title.-clipped': { reason: 'r' } }).join());
  })());

console.log(`${n}/${n} passed`);

