#!/usr/bin/env node
// tools/component-contract/control-kinds.mjs: what a component's stated kind asks of its markup, each fact with where it
// was read, and a named gap for each no source states.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { controlKinds, partFacts, selectorOf } from './control-kinds.mjs';
import { ariaRoles, componentBlocks, componentKinds } from '../shared/kb-facts.mjs';

const { flatSettings, recordSettings, contractSettings } = createRequire(import.meta.url)('../snapshot/projects.cjs');
const TK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const roles = ariaRoles(), aria = `aria-query ${roles.version}`;
let n = 0;
const failed = [];
// (every case runs, so a rule taken out shows each case it breaks)
const ok = (name, f) => { n++; try { f(); console.log('ok', name); } catch (e) { failed.push(name); console.log('FAIL', name, '\n  ', String(e.message).split('\n').slice(0, 12).join('\n   ')); } };

const part = (p, element, role, rest = {}) => ({ part: p, element, role, name: [], aria: [], pseudo: [], keys: [], focus: [], ...rest });
const blocks = {
  switch: { kind: 'switch', parts: [part('switch', 'input[type=checkbox]', 'switch', { name: ['label', 'aria-label'], aria: ['aria-describedby'], pseudo: [':checked', ':disabled'] })] },
  tabs: { kind: 'tabs', parts: [
    part('tablist', null, 'tablist', { name: ['aria-label'], aria: ['aria-orientation'] }),
    part('tab', 'button', 'tab', { name: ['content'], aria: ['aria-selected', 'aria-controls'] }),
    part('tabpanel', null, 'tabpanel', { name: ['aria-labelledby'] })] },
  field: { kind: 'field', parts: [part('field', 'input', 'textbox', { name: ['label'] })] },
  choice: { kind: 'choice', parts: [part('choice', ':is(input, select)', null, { name: ['label'] })] },
  toggle: { kind: 'toggle', parts: [part('toggle', null, 'switch')] },
  pop: { kind: 'pop', parts: [part('open button', 'button', 'button', { name: ['content'], aria: ['aria-expanded', 'aria-disabled'], pseudo: [':disabled'] }), part('pop', 'dialog', 'dialog', { name: ['aria-label'] })] },
  link: { kind: 'link', parts: [part('link', 'a[href]', null, { name: ['content'] })] },
};
const box = (name, parent = 'root') => ({ kind: 'container', parent, ...(name && { name }) });
const contract = (component, anatomy = {}) => ({ component, props: {}, anatomy: { root: { kind: 'container' }, ...anatomy } });
/* A contract read as the generator reads it: the context document's table, through the library's settings, off the contract. */
const read = (c, table, components = {}) => {
  recordSettings(c, flatSettings({}, { components }, {}, null, componentKinds(`## Component kinds\n\n${table}\n`)));
  return controlKinds(c, contractSettings(c), blocks, roles);
};
const row = (...cells) => `| Set | Kind | Part | Name | States | Layers |\n|---|---|---|---|---|---|\n| ${cells.concat(Array(6).fill('')).slice(0, 6).join(' | ')} |`;
const gaps = (r) => r.unstated.gaps.map((g) => `${g.at}:${g.kind}`);
const SW = 'knowledge/ui/components/switch.md > switch', TABS = 'knowledge/ui/components/tabs.md';

ok('a one-part kind gives the component its element, type, role, name rule and states, each with where it was read', () => {
  const r = read(contract('Toggle'), row('Toggle', 'switch', '', 'Label', 'On=True → aria-checked'));
  assert.deepEqual(r, { kind: 'switch', unstated: { gaps: [], assisted: {} }, parts: { root: {
    part: 'switch', element: { value: 'input', from: SW }, type: { value: 'checkbox', from: SW }, attributes: { value: null, from: null },
    role: { value: 'switch', from: SW, native: false },
    name: { value: ['label', 'aria-label'], from: SW, by: 'Label', nameFrom: ['author', 'contents'], required: true, ruleFrom: aria },
    states: { value: [], from: SW, pseudo: [':checked', ':disabled'], stated: [{ prop: 'On', value: 'True', attr: 'aria-checked', native: 'checked' }] } } } });
});
ok('no row: nothing is asked and one gap says so, though the name is a page\'s', () => {
  const r = read(contract('Switch'), row('Other', 'switch'));
  assert.deepEqual([r.kind, r.parts, gaps(r)], [null, {}, ['root:kind']]);
  assert.match(r.unstated.gaps[0].why, /no Component kinds row for Switch/);
  assert.deepEqual(controlKinds(contract('Switch'), {}, blocks, roles).parts, {});
});
ok('a row with no Kind is a gap; `none`, and a dash, say it is no control, with no gap', () => {
  assert.match(read(contract('Switch'), row('Switch', '')).unstated.gaps[0].why, /states no Kind/);
  for (const k of ['none', '—']) assert.deepEqual(read(contract('Switch'), row('Switch', k)), { kind: 'none', parts: {}, unstated: { gaps: [], assisted: {} } });
});
ok('a kind the knowledge base has no page for is a gap naming the page, never the name\'s', () => {
  const r = read(contract('Switch'), row('Switch', 'dial'));
  assert.deepEqual([r.parts, r.unstated.gaps[0].page], [{}, 'knowledge/ui/components/dial.md']);
});
const tabs = () => contract('Tabs', { row: box(), 'row/a': box('Tab', 'row'), 'row/b': box('Tab', 'row'), panel: box('Panel'), tabpanel: box('tabpanel') });
ok('several parts: the row ties each layer to its part, by anatomy id or by exact Figma name, every layer of the name', () => {
  const r = read(tabs(), row('Tabs', 'tabs', 'tablist', '', '', 'Tab → tab; panel -> tabpanel'));
  assert.deepEqual(Object.fromEntries(Object.entries(r.parts).map(([k, p]) => [k, p.part])), { root: 'tablist', 'row/a': 'tab', 'row/b': 'tab', panel: 'tabpanel' });
  assert.deepEqual([r.parts['row/a'].role, r.parts['row/a'].states.value], [{ value: 'tab', from: `${TABS} > tab`, native: false }, ['aria-selected']]);
  assert.ok(!gaps(r).includes('layers:part'));
});
ok('several parts: one the row does not state is a gap naming it, never the layer of its name', () => {
  const r = read(tabs(), row('Tabs', 'tabs', 'tablist', '', '', 'Tab → tab'));
  assert.ok(!('tabpanel' in r.parts) && !('panel' in r.parts));
  assert.match(r.unstated.gaps.find((g) => g.at === 'layers').why, /no layer to tabpanel of tabs/);
});
ok('several parts, none of the kind\'s own name, and no Part: the component\'s own is a gap, never the first', () => {
  const r = read(tabs(), row('Tabs', 'tabs'));
  assert.deepEqual([r.parts, gaps(r)], [{}, ['root:part', 'layers:part']]);
  assert.match(r.unstated.gaps[0].why, /tablist, tab, tabpanel/);
});
ok('a Part or a Layers part the page has not, a layer the component has not, and root in Layers are gaps', () => {
  const r = read(tabs(), row('Tabs', 'tabs', 'strip', '', '', 'panel → pane; gone → tab; root → tablist'));
  assert.deepEqual(r.parts, {});
  assert.deepEqual(gaps(r), ['root:part', 'panel:part', 'gone:layer', 'root:part', 'layers:part']);
});
ok('one layer reached by its id and by its name for two parts keeps the first and says so', () => {
  const r = read(tabs(), row('Tabs', 'tabs', 'tablist', '', '', 'panel → tabpanel; Panel → tab'));
  assert.equal(r.parts.panel.part, 'tabpanel');
  assert.ok(gaps(r).includes('panel:part'));
});
ok('components.elements wins over the row, and a disagreement is a gap that says both', () => {
  const r = read(contract('Toggle'), row('Toggle', 'switch'), { elements: { Toggle: 'button' } });
  assert.deepEqual([r.parts.root.element, r.parts.root.type.value, r.parts.root.role.value], [{ value: 'button', from: 'components.elements' }, null, 'switch']);
  assert.match(r.unstated.gaps.find((g) => g.kind === 'element').why, /says button, .*says input/);
  // the type goes with the element it was stated for, and so does what that element carried of itself
  assert.ok(gaps(r).includes('root:states'));
});
ok('components.elements ruling a box (null) wins too, and one that agrees is no gap and keeps the type', () => {
  const boxed = read(contract('Toggle'), row('Toggle', 'switch'), { elements: { Toggle: null } });
  assert.deepEqual(boxed.parts.root.element, { value: null, from: 'components.elements' });
  assert.match(boxed.unstated.gaps.find((g) => g.kind === 'element').why, /says a box, .*says input/);
  const same = read(contract('Toggle'), row('Toggle', 'switch'), { elements: { Toggle: 'input' } });
  assert.deepEqual([same.parts.root.type.value, gaps(same)], ['checkbox', []]);
});
ok('a page that allows several elements: none is taken, the setting may choose one, and one outside them is said', () => {
  const of = (elements) => read(contract('Pick'), row('Pick', 'choice'), elements);
  assert.deepEqual([of({}).parts.root.element.value, of({}).unstated.gaps[0].page], [null, 'knowledge/ui/components/choice.md']);
  assert.deepEqual([of({ elements: { Pick: 'select' } }).parts.root.element.value, gaps(of({ elements: { Pick: 'select' } }))], ['select', []]);
  assert.match(of({ elements: { Pick: 'button' } }).unstated.gaps[0].why, /says button, .*says input or select/);
});
ok('what a page lacks is a gap naming the page, never a default: an input\'s type; an element, a name and a required state', () => {
  const field = read(contract('Field'), row('Field', 'field'));
  assert.deepEqual([field.parts.root.type, gaps(field), field.unstated.gaps[0].page], [{ value: null, from: null }, ['root:type'], 'knowledge/ui/components/field.md']);
  const toggle = read(contract('T'), row('T', 'toggle'));
  assert.deepEqual([gaps(toggle), toggle.unstated.gaps.every((g) => g.page === 'knowledge/ui/components/toggle.md')], [['root:element', 'root:name', 'root:states'], true]);
});
ok('a role the page leaves to its element is HTML-AAM\'s, said as read there; one no source gives is a gap', () => {
  const r = read(contract('L'), row('L', 'link'));
  assert.deepEqual([r.parts.root.role, r.parts.root.attributes.value], [{ value: 'link', from: aria, native: true }, { href: true }]);
  assert.ok(gaps(read(contract('Pick'), row('Pick', 'choice'))).includes('root:role'));
});
const pop = () => ({ ...contract('Pop', { trigger: box('Trigger'), 'trigger/icon': box('Icon', 'trigger') }), variants: [{ when: { open: true }, add: { bubble: box('Bubble'), close: box('Close') } }] });
ok('a part of several words is tied like any other', () => {
  const r = read(pop(), row('Pop', 'pop', 'pop', '', '', '`trigger` → `open button`'));
  assert.deepEqual([r.parts.trigger.part, gaps(r)], ['open button', []]);
});
ok('Part `none`: the component\'s own box is no part of the kind, with no gap, and its layers keep theirs', () => {
  const r = read(pop(), row('Pop', 'pop', '`none`', '', '', 'trigger → open button; Bubble → pop'));
  assert.deepEqual([Object.keys(r.parts), gaps(r)], [['trigger', 'bubble'], []]);
  // (a kind of one part, whose only part was the root's by default)
  assert.deepEqual([read(contract('Toggle', { knob: box('Knob') }), row('Toggle', 'switch', 'None', '', '', 'Knob → switch'))].map((x) => [Object.keys(x.parts), gaps(x)]), [[['knob'], []]]);
});
ok('Part `none`: a Name or a state the row gives the component\'s own box is a gap, never dropped', () => {
  const r = read(pop(), row('Pop', 'pop', 'none', 'Label', 'Open=True → aria-expanded', 'trigger → open button; bubble → pop'));
  assert.deepEqual(gaps(r), ['root:name', 'root:states']);
  assert.match(r.unstated.gaps[1].why, /Open=True → aria-expanded.*on <layer>/);
});
ok('a layer only a variant adds is tied, by its id and by its Figma name', () => {
  for (const by of ['bubble', 'Bubble']) assert.equal(read(pop(), row('Pop', 'pop', 'none', '', '', `${by} → pop`)).parts.bubble?.part, 'pop', by);
});
ok('a state given `on` a layer is that layer\'s alone, by id or by name; the rest stay the root\'s', () => {
  const r = read(pop(), row('Pop', 'pop', 'pop', '', 'Open=True → aria-expanded on Trigger; Open=True → aria-busy', 'trigger → open button'));
  assert.deepEqual([r.parts.trigger.states.stated, r.parts.root.states.stated].map((xs) => xs.map((x) => x.attr)), [['aria-expanded'], ['aria-busy']]);
  assert.deepEqual(gaps(r), []);
});
ok('a state on a layer the component has not, or one tied to no part, is a gap', () => {
  const r = read(pop(), row('Pop', 'pop', 'pop', '', 'Open → aria-expanded on gone; Open → aria-busy on close', 'trigger → open button'));
  assert.deepEqual(gaps(r), ['gone:layer', 'close:states']);
});
ok('a state the element has of itself is given as its HTML attribute: stated so, or in aria the page leaves to the element', () => {
  const of = (states, kind = 'switch', part_ = '') => read(contract('T'), row('T', kind, part_, '', states)).parts.root.states.stated.map((x) => x.native);
  assert.deepEqual(of('On=True → checked; Off → disabled; On=False → aria-checked=false; On=Mixed → aria-checked=mixed; Err → aria-invalid'), ['checked', 'disabled', 'checked', null, null]);
  // (aria-disabled is a page's own to state beside :disabled: a button that stays focusable)
  assert.deepEqual(of('Off → aria-disabled; Off → disabled', 'pop', 'open button'), [null, 'disabled']);
});
ok('a native state its element has not, a box or another element, is a gap', () => {
  const r = read(contract('L'), row('L', 'link', '', '', 'Off → disabled'));
  assert.deepEqual([gaps(r), r.parts.root.states.stated[0].native], [['root:states'], null]);
  assert.match(r.unstated.gaps[0].why, /HTML gives <a> no disabled/);
  assert.match(read(contract('T'), row('T', 'toggle', '', '', 'Off → disabled')).unstated.gaps.at(-1).why, /a box has no state of its own/);
});
ok('a state the role requires and the row states is no gap', () => {
  assert.ok(!gaps(read(contract('T'), row('T', 'toggle', '', '', 'On=True → aria-checked'))).includes('root:states'));
});
ok('selectorOf reads one tag, its type and its attributes, and refuses a list or a selector of no tag', () => {
  assert.deepEqual(selectorOf('a:not([href])'), { tag: 'a', type: null, attributes: { href: false }, plain: 'a' });
  assert.deepEqual(selectorOf('button[type=button]').type, 'button');
  for (const s of ['h2, h3', ':is(input, select)', '[popover]', null]) assert.equal(selectorOf(s), null, s);
});
ok('every part of every real page is read: a tag or a gap, a role or a gap', () => {
  for (const [kind, b] of Object.entries(componentBlocks(TK))) for (const p of b.parts) {
    const g = [], f = partFacts(p, { from: kind, roles, gap: (k) => g.push(k) });
    assert.ok(f.element.value ? !g.includes('element') : g.includes('element'), `${kind} ${p.part} element`);
    assert.ok(f.role.value ? !g.includes('role') : g.includes('role'), `${kind} ${p.part} role`);
  }
});
console.log(failed.length ? `${failed.length} of ${n} FAILED` : `${n} passed`);
process.exit(failed.length ? 1 : 0);
