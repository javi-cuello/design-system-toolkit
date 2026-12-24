#!/usr/bin/env node
// tools/component-contract/to-markup.mjs, the controls: what the markup generated for each kind of control is to a
// browser, held to what that kind's knowledge page (knowledge/ui/components/<kind>.md, its kb-facts block) asks of its
// element, role, name, state and the relations between its parts. The web components are drawn in Chrome and read by its
// accessibility tree (tools/parity/ax.mjs readAx), so a case asserts what is drawn, never the generator's text.
// A kind the generator writes wrongly today is held by `fault`: the page's requirement as it stands, unmet, and no
// `covers` tag. Once the generator meets it that line goes red, saying to make it an `ok` under its kind's tag.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { ok, passed } from './fixtures/cases.mjs';
import { HOUSE } from './to-code.mjs';
import { siteFiles } from './site.mjs';
import { serveSite } from './served.mjs';
import { readAx } from '../parity/ax.mjs';
import { findChrome, launch, newPage, attach, navigate, waitFor, call, forceState, releaseStates } from '../shared/cdp.mjs';
import { componentKinds } from '../shared/kb-facts.mjs';
const { recordSettings } = createRequire(import.meta.url)('../snapshot/projects.cjs');

if (!fs.existsSync(findChrome())) ok('Chrome is here to draw the controls in (none found: install Chrome, the one browser these tests use)', false);

/* ── the library: each component as a project's store holds it ── */
// what the library says of its own conventions (audit-settings): the native element each component is drawn in, its
// checked state, and the two texts a text entry swaps
// (and the kind of each, as its context document's table says it: which part of the kind it is, its states, its layers' parts)
const KINDS = componentKinds(`## Component kinds

| Set | Kind | Part | Name | States | Layers |
|---|---|---|---|---|---|
| Segmented control | segmented-control | group | aria-label | | segment → segment; segment_2 → segment |
| Segment | segmented-control | segment | Label | Selected=True → aria-pressed | |
| Toolbar | toolbar | toolbar | aria-label | | bold → control; italic → control |
| Toolbar button | toolbar | control | Label | Selected=True → aria-pressed | |
| Tree | tree-view | tree | aria-label | | item → item; item_2 → item |
| Tree item | tree-view | item | Label | Selected=True → aria-selected | |
| Listbox | listbox | listbox | aria-label | | option → option; option_2 → option |
| Number input | number-input | none | | | field → number-input; less → step-button; more → step-button |
| Number field | number-input | number-input | aria-label | | |
| Search input | search-input | landmark | aria-label | | field → input; clear → clear |
| Search field | search-input | input | aria-label | | |
| Pane handle | window-splitter | splitter | aria-label | | |
| Checkbox | checkbox | checkbox | Label | | |
| Radio | radio | radio | Label | | |
| Choice group | radio | group | legend | | radio → radio; radio_2 → radio |
| Switch | switch | switch | Label | Selected=True → checked | |
| Filter chip | chip | filter chip | Label | | |
| Slider | slider | slider | Label | | |
| Label | label | label | | | mark → required mark |
| Inline edit | inline-edit | none | | | trigger → trigger; input → input; save → save; cancel → cancel |
| Tick | checkbox | checkbox | aria-label | | |
| File input | file-upload | file-input | Label | | |
`);
const SAID = { ...HOUSE, componentKinds: KINDS, checkedAxis: 'Selected', textEntry: { placeholder: 'Placeholder', value: 'Value' }, elements: {
  'Text area': 'textarea', 'Text input': 'input', 'Date field': 'input', 'Time field': 'input', 'Number field': 'input', 'Search field': 'input',
  // (the switch, the slider and the file input are named by their row alone)
  Label: 'label', Link: 'a', Checkbox: 'input', Radio: 'input', 'Plain tick': 'input', 'Filter chip': 'input',
  Select: 'select', Option: 'option', 'Icon button': 'button', Segment: 'button', Tab: 'button', 'Toolbar button': 'button', 'Accordion header': 'button',
  Trigger: 'button', 'Choice group': 'fieldset', Legend: 'legend', 'Tree item': 'li', Tree: 'ul', 'Link tab': 'a', 'Tab nav': 'nav' } };
const library = {};
const flag = (figma) => ({ type: 'boolean', default: false, figma }), words = (figma, value, sets) => ({ type: 'string', default: value, figma, sets: [sets] });
const box = (parent, order = 0) => ({ kind: 'container', layout: { direction: 'row', gap: 4 }, ...(parent && { parent, order }) });
const text = (parent, order, content) => ({ kind: 'text', parent, order, content }), drawing = (parent, order) => ({ kind: 'graphic', parent, order, width: 16, height: 16 });
const place = (parent, order, component, x) => ({ kind: 'instance', parent, order, component, ...(x && { with: x }) });
const add = (component, props, anatomy, variants = []) => { const folder = component.toLowerCase().replace(/ /g, '-'); library[component] = recordSettings({ contract: 1, component, folder, props, anatomy: { root: box(), ...anatomy }, variants }, SAID); };
const dimmed = { when: { disabled: true }, set: { 'root.opacity': 0.5 } };
// a field: its box, holding its placeholder or its value, as Has value says
const field = (component, placeholder, value) => add(component, { placeholder: words('Placeholder', placeholder, 'field/placeholder'), value: words('Value', value, 'field/value'), hasValue: flag('Has value'), disabled: flag('Disabled') },
  { field: box('root'), 'field/placeholder': text('field', 0, placeholder) },
  [{ when: { hasValue: true }, add: { 'field/value': text('field', 0, value) }, remove: ['field/placeholder'] }, dimmed]);
// a control that draws its words, with what else it draws (`parts`) and does (`more`)
const worded = (component, label, more = {}, parts = {}, variants = []) => add(component, { label: words('Label', label, 'label'), disabled: flag('Disabled'), ...more }, { label: text('root', 1, label), ...parts }, [dimmed, ...variants]);
const picked = { selected: flag('Selected') }, round = [{ when: { selected: true }, set: { 'root.radius': 4 } }], opens = { open: flag('Open') };

field('Text area', 'Add a note', 'Two chairs');
field('Date field', 'dd/mm/yyyy', '24/12/2026');
field('Time field', 'hh:mm', '09:30');
field('Number field', '0', '4');
field('Search field', 'Search', 'lamp');
field('Text input', 'Name', 'Ada');
worded('Label', 'Email', { required: flag('Required') }, {}, [{ when: { required: true }, add: { mark: text('root', 2, '*') } }]);
worded('Link', 'Read the guide', {}, { icon: drawing('root', 2) });
for (const [x, l] of [['Checkbox', 'Email me'], ['Radio', 'Monthly'], ['Switch', 'Dark mode'], ['Filter chip', 'In stock']]) worded(x, l, picked, { mark: box('root', 0) }, round);
// (a bare box whose every state the design draws, and the same with no row: what it drew before its kind was read)
for (const x of ['Tick', 'Plain tick']) add(x, { ...picked, disabled: flag('Disabled'), state: { type: 'enum', figma: 'State', role: 'interaction', values: ['default', 'hover', 'pressed', 'focus'], figmaValues: ['Default', 'Hover', 'Pressed', 'Focus'], pointer: ['hover', 'pressed', 'focus'], default: 'default' } },
  { root: { kind: 'container', layout: { direction: 'row' }, width: 20, height: 20, background: '#ffffff', border: { color: '#767676', width: 1, align: 'inside' }, radius: 2 } },
  [{ when: { selected: true }, set: { 'root.background': '#0b57d0' } }, { when: { state: 'hover' }, set: { 'root.border.color': '#1f1f1f', 'root.width': 22 } }, { when: { state: 'pressed' }, set: { 'root.border.color': '#d93025' } }, { when: { state: 'focus' }, set: { 'root.border.color': '#188038', 'root.radius': 6 } }, dimmed]);
worded('Slider', 'Volume', {}, { track: box('root', 0) });
worded('File input', 'Choose a file');
add('Icon button', { disabled: flag('Disabled') }, { icon: drawing('root', 0) }, [dimmed]);
for (const [x, l] of [['Option', 'Fruit'], ['Segment', 'Week'], ['Tab', 'Details'], ['Toolbar button', 'Bold'], ['Link tab', 'Orders'], ['Tree item', 'Folder']]) worded(x, l, picked, {}, round);
worded('Accordion header', 'Delivery', opens, {}, [{ when: { open: true }, set: { 'root.radius': 4 } }]);
worded('Trigger', 'Untitled');
add('Legend', { label: words('Label', 'Plan', 'label') }, { label: text('root', 0, 'Plan') });
add('Choice group', {}, { legend: place('root', 0, 'Legend'), radio: place('root', 1, 'Radio', { Label: 'Monthly' }), radio_2: place('root', 2, 'Radio', { Label: 'Yearly' }) });
add('Select', { value: words('Value', 'Fruit', 'value'), disabled: flag('Disabled') }, { value: text('root', 0, 'Fruit'), chevron: drawing('root', 1) }, [dimmed]);
add('Listbox', {}, { option: place('root', 0, 'Option', { Label: 'Pear', Selected: 'True' }), option_2: place('root', 1, 'Option', { Label: 'Fig' }) });
add('Combobox', opens, { input: place('root', 0, 'Text input') }, [{ when: { open: true }, add: { listbox: place('root', 1, 'Listbox') } }]);
add('Number input', {}, { field: place('root', 0, 'Number field'), less: place('root', 1, 'Icon button'), more: place('root', 2, 'Icon button') });
add('Search input', {}, { field: place('root', 0, 'Search field'), clear: place('root', 1, 'Icon button') });
add('Date picker', opens, { label: place('root', 0, 'Label', { Label: 'Start date' }), field: place('root', 1, 'Date field'), calendar: place('root', 2, 'Icon button') }, [{ when: { open: true }, add: { popup: box('root', 3) } }]);
add('Date range picker', opens, { start: place('root', 0, 'Date field'), end: place('root', 1, 'Date field'), calendar: place('root', 2, 'Icon button') }, [{ when: { open: true }, add: { popup: box('root', 3) } }]);
add('Time picker', opens, { label: place('root', 0, 'Label', { Label: 'Start time' }), field: place('root', 1, 'Time field'), clock: place('root', 2, 'Icon button') }, [{ when: { open: true }, add: { listbox: place('root', 3, 'Listbox') } }]);
add('Segmented control', {}, { segment: place('root', 0, 'Segment', { Label: 'Week', Selected: 'True' }), segment_2: place('root', 1, 'Segment', { Label: 'Month' }) });
add('Inline edit', { editing: flag('Editing') }, { trigger: place('root', 0, 'Trigger') }, [{ when: { editing: true }, add: { input: place('root', 0, 'Text input'), save: place('root', 1, 'Icon button'), cancel: place('root', 2, 'Icon button') }, remove: ['trigger'] }]);
add('Tabs', {}, { list: box('root', 0), tab: place('list', 0, 'Tab', { Label: 'Details', Selected: 'True' }), tab_2: place('list', 1, 'Tab', { Label: 'Reviews' }), panel: box('root', 1), body: text('panel', 0, 'Oak, 40 cm') });
add('Tab nav', {}, { tab: place('root', 0, 'Link tab', { Label: 'Orders', Selected: 'True' }), tab_2: place('root', 1, 'Link tab', { Label: 'Returns' }) });
add('Toolbar', {}, { bold: place('root', 0, 'Toolbar button', { Label: 'Bold', Selected: 'True' }), italic: place('root', 1, 'Toolbar button', { Label: 'Italic' }) });
add('Accordion', opens, { header: place('root', 0, 'Accordion header') }, [{ when: { open: true }, add: { panel: box('root', 1), body: text('panel', 0, 'In two days') }, set: { 'header.with': { Open: 'True' } } }]);
add('Pane handle', {}, {});
add('Tree', {}, { item: place('root', 0, 'Tree item', { Label: 'Folder', Selected: 'True' }), item_2: place('root', 1, 'Tree item', { Label: 'File' }) });

/* ── the page ── */
// the selectors the cases count, asked of each drawing as it is read
const SELECTORS = ['button[tabindex="-1"]', 'input[type="search"]', '[tabindex="0"][role="separator"][aria-valuenow="40"]', '[aria-invalid]', '[role="option"][aria-selected="false"]', '[role="option"][aria-selected="true"]', 'a[href]', 'a[href] [aria-hidden="true"]', 'button[type="button"]', 'button[type="submit"]', 'input', 'label input[type=file]', 'label[for]', 'label[for] ~ input[type=file]', 'nav a[aria-current="page"]', 'select > option', 'select span', 'textarea', 'textarea:disabled', 'textarea[aria-invalid="true"][aria-describedby="hint"]', 'textarea[placeholder="Add a note"]'];
const site = await serveSite(siteFiles(library)), browser = await launch({});
try {
  const tab = await attach(await newPage(browser.endpoint));
  await navigate(tab, `${site.url}index.html`);
  await waitFor(tab, 'window.ready');
  // what the browser makes of `html`, put on the page as it stands, or of components drawn in the order given, each
  // `[name, props]`: its accessibility tree's nodes, how many elements a selector finds, the ids an attribute names that are
  // there, and the value a field holds
  const read = async () => {
    const { nodes, unread } = await readAx(tab, '#stage');
    assert.ok(!unread, unread);
    const seen = await call(tab, () => { const at = document.querySelector('#stage'), tied = {}, count = {};
      for (const e of at.querySelectorAll('*')) for (const a of e.attributes) if (/^aria-(controls|labelledby|describedby)$/.test(a.name) && a.value && a.value.split(/\s+/).every((id) => document.getElementById(id))) tied[a.name] = (tied[a.name] || 0) + 1;
      return { html: at.innerHTML, tied, values: [...at.querySelectorAll('input, textarea')].map((e) => e.value) }; });
    const has = {};
    for (const s of SELECTORS) has[s] = await call(tab, (x) => document.querySelector('#stage').querySelectorAll(x).length, s);
    return { ...seen, has: (s) => { assert.ok(s in has, `SELECTORS lacks ${s}`); return has[s]; }, of: (role) => nodes.filter((n) => n.role === role) };
  };
  const draw = async (...what) => { await call(tab, (xs) => { document.querySelector('#stage').replaceChildren(...xs.map(([f, p]) => window.R[f](p || {}))); }, what.map(([name, p]) => [library[name].folder, p])); return read(); };
  const written = async (html) => { await call(tab, (x) => { document.querySelector('#stage').innerHTML = x; }, html); return read(); };
  // a requirement the generated markup does not meet today: `meets` holds on the markup the page asks for (`right`), so
  // the case can tell, and not on what is generated
  const fault = async (kind, asks, drawn, right, meets) => {
    ok(`${kind}: the case knows markup that is right: ${asks}`, meets(await written(right)), right);
    const p = await draw(...drawn);
    ok(`${kind}: a known fault, not met by the generated markup: ${asks}`, !meets(p), `the generator now meets this: make it an ok() on the drawing alone, tagged for ${kind}, once no fault of ${kind} is left\n${p.html}`);
  };
  const named = (nodes, ...names) => nodes.length === names.length && nodes.every((n, i) => n.name === names[i]);

  /* ── text area (text-area.md: a textarea named by its label, its description, error and disabled its own) ── */
  { const at = { id: 'note', 'aria-describedby': 'hint' };
    const area = await draw(['Label', { for: 'note', label: 'Note' }], ['Text area', at]), [box1] = area.of('textbox');
    // covers markup: text-area
    ok('a text area is one textarea, a textbox named by the label its caller ties to it, never by its placeholder', area.has('textarea') === 1 && area.has('input') === 0 && named(area.of('textbox'), 'Note') && box1.focusable && area.has('textarea[placeholder="Add a note"]') === 1, area.html);
    const off = await draw(['Text area', { ...at, disabled: true }]);
    // covers markup: text-area
    ok('…its Disabled is the textarea\'s own, so the browser says it and takes it out of the tab order, and only then', off.has('textarea:disabled') === 1 && off.of('textbox')[0].states.disabled === true && !off.of('textbox')[0].focusable && !box1.states.disabled, off.html);
    const wrong = await draw(['Text area', { ...at, 'aria-invalid': 'true', value: 'Two\nchairs' }]);
    // covers markup: text-area
    ok('…and the error, the description and the words its caller gives are the textarea\'s, not its host\'s', wrong.has('textarea[aria-invalid="true"][aria-describedby="hint"]') === 1 && wrong.has('[aria-invalid]') === 1 && wrong.values.join() === 'Two\nchairs', wrong.html); }

  /* ── what a link and a label already are, and what they lack ── */
  { const link = await draw(['Link', { href: '#guide' }]);
    // covers markup: link
    ok('a link with a destination is an <a href> named by its words, its icon hidden', named(link.of('link'), 'Read the guide') && link.of('link')[0].focusable && link.has('a[href] [aria-hidden="true"]') === 1, link.html);
    const off = await draw(['Link', { href: '#guide', disabled: true }]);
    // covers markup: link
    ok('a disabled link has no href, keeps the role link and says aria-disabled (link.md, *disabled link*)', named(off.of('link'), 'Read the guide') && off.of('link')[0].states.disabled === true && !off.of('link')[0].focusable && off.has('a[href]') === 0, off.html);
    // covers markup: link
    ok('…and the same link enabled says neither, its role its element\'s own', !/role=|aria-disabled/.test(link.html) && !link.of('link')[0].states.disabled, link.html);
    const mark = await draw(['Label', { for: 'mail', required: true }], ['Text area', { id: 'mail' }]);
    // covers markup: label
    ok('label: the required mark is hidden, so the field is not named "Email *" (label.md, *required mark*)', mark.has('label[for]') === 1 && /\*/.test(mark.html) && named(mark.of('textbox'), 'Email'), mark.html); }

  /* ── native inputs of a kind: the type, the words beside them, the state ── */
  // (each drawn at rest, on and off, then worked as a person works it: what it draws is read from the box the design draws)
  const box = (sel) => call(tab, (x) => { const e = document.querySelector('#stage').querySelector(x), s = getComputedStyle(e); return { radius: s.borderTopLeftRadius, opacity: s.opacity, input: getComputedStyle(e.querySelector('input')).opacity, outline: s.outlineStyle }; }, sel);
  const press = (sel) => call(tab, (x) => { const e = document.querySelector('#stage').querySelector(x); e.click(); return e.querySelector('input').checked; }, sel);
  const holds = async (kind, component, role, name) => {
    const on = await draw([component, { selected: true }]), [n1] = on.of(role), wasOn = await box('label');
    const off = await draw([component]), [n0] = off.of(role), wasOff = await box('label');
    ok(`${kind}: one native ${role}, named by the words drawn beside it, its Selected its own checked state`, on.has('input') === 1 && named(on.of(role), name) && n1.states.checked === true && n0.states.checked === false && n0.focusable, on.html);
    ok(`${kind}: …drawn as the design draws each, and pressed on its words it is checked and drawn so`, wasOn.radius === '4px' && wasOff.radius === '0px' && (await press('label')) === true && (await box('label')).radius === '4px' && wasOn.input === '0', { wasOn, wasOff });
    const dis = await draw([component, { selected: true, disabled: true }]), [d] = dis.of(role), dim = await box('label');
    ok(`${kind}: …Disabled is the input's own: said, out of the tab order, dimmed once, and no press changes it`, d.states.disabled === true && !d.focusable && dim.opacity === '0.5' && (await press('label')) === true, dis.html);
  };
  // covers markup: checkbox
  await holds('checkbox', 'Checkbox', 'checkbox', 'Email me');
  // covers markup: switch
  await holds('switch', 'Switch', 'switch', 'Dark mode');
  // covers markup: chip
  await holds('chip', 'Filter chip', 'checkbox', 'In stock');
  // covers markup: radio
  await holds('radio', 'Radio', 'radio', 'Monthly');
  { const p = await draw(['Choice group']);
    // covers markup: radio
    ok('radio: radios named by their labels, in a group named by its legend', named(p.of('group'), 'Plan') && named(p.of('radio'), 'Monthly', 'Yearly'), p.html); }
  { const p = await draw(['Slider']), off = await draw(['Slider', { disabled: true }]);
    // covers markup: slider
    ok('slider: a range input, a slider named by its label, its Disabled its own', named(p.of('slider'), 'Volume') && p.of('slider')[0].focusable && off.of('slider')[0].states.disabled === true && (await box('label')).opacity === '0.5', p.html); }
  { const p = await draw(['File input']);
    // covers markup: file-upload
    ok('file-upload: a file input in the label its words are', p.has('label input[type=file]') === 1 && p.has('input') === 1, p.html); }
  // each state of a bare box, drawn from its kind and as it was with no row: the same box, by what the browser computed
  { const LOOK = ['backgroundColor', 'borderTopColor', 'borderTopWidth', 'borderTopLeftRadius', 'width', 'height', 'opacity', 'boxShadow'], seen = {};
    for (const [name, at] of [['Tick', 'label'], ['Plain tick', 'input']]) for (const props of [{}, { selected: true }, { disabled: true }, { selected: true, disabled: true }]) for (const ps of ['', 'hover', 'active', 'focus-visible']) {
      await draw([name, props]);
      if (ps) await forceState(tab, [{ selector: `#stage ${ps === 'focus-visible' ? 'input' : at}`, pseudo: ps }]);
      (seen[name] ||= {})[`${Object.keys(props)} ${ps}`] = await call(tab, (x, keys) => { const s = getComputedStyle(document.querySelector('#stage').querySelector(x)); return keys.map((k) => s[k]).join(' '); }, at, LOOK);
      await releaseStates(tab);
    }
    const [now, was] = [seen.Tick, seen['Plain tick']];
    ok('a checkbox drawn from its kind is the box it was in every state: its colours, its size, its corners and its dim', JSON.stringify(now) === JSON.stringify(was) && new Set(Object.values(now)).size >= 7, { now, was }); }
  { await draw(['Checkbox']);
    const ring = await call(tab, () => { const i = document.querySelector('#stage input'); i.focus({ focusVisible: true }); return { focus: i.matches(':focus-visible'), outline: getComputedStyle(i.parentElement).outlineStyle }; });
    ok('a label holding the input shows the ring the unseen input would, where the design draws no focus of its own', ring.focus && ring.outline === 'auto', ring); }
  { const p = await draw(['Number input', { fieldLabel: 'Seats', lessLabel: 'Less', moreLabel: 'More' }]);
    // covers markup: number-input
    ok('number-input: a named spinbutton in the tab order, its step buttons named and out of it', named(p.of('spinbutton'), 'Seats') && p.of('spinbutton')[0].focusable && named(p.of('button'), 'Less', 'More') && p.has('button[tabindex="-1"]') === 2, p.html); }
  { const p = await draw(['Search input', { label: 'Site', fieldLabel: 'Search', clearLabel: 'Clear' }]);
    // covers markup: search-input
    ok('search-input: a named searchbox, of the type search, in a named search landmark, its clear button named', named(p.of('search'), 'Site') && named(p.of('searchbox'), 'Search') && p.has('input[type="search"]') === 1 && named(p.of('button'), 'Clear'), p.html); }

  /* ── lists of options ── */
  await fault('select', 'a select holds its options, never the drawing of its value', [['Select']], '<select aria-label="Food"><option>Fruit</option></select>', (p) => p.has('select > option') > 0 && p.has('select span') === 0);
  { const list = await draw(['Listbox']);
    ok('an option is role="option", its Selected its aria-selected, one true and one false', list.has('[role="option"][aria-selected="true"]') === 1 && list.has('[role="option"][aria-selected="false"]') === 1, list.html);
    { const p = await draw(['Listbox', { 'aria-label': 'Fruit' }]);
      // covers markup: listbox
      ok('listbox: the options sit in a listbox, which has a name', named(p.of('listbox'), 'Fruit') && named(p.of('option'), 'Pear', 'Fig') && p.of('option')[0].states.selected === true); }
  await fault('combobox', 'the input is a combobox, expanded, controlling the listbox', [['Combobox', { open: true }]], '<input role="combobox" aria-label="Fruit" aria-expanded="true" aria-controls="l"><div role="listbox" id="l" aria-label="Fruit"><div role="option">Pear</div></div>',
    (p) => p.of('combobox').length === 1 && p.of('combobox')[0].states.expanded === true && p.of('listbox').length === 1 && p.tied['aria-controls'] === 1); }

  /* ── pickers: a group of parts that name one another ── */
  const PICKER = (fields) => `<div role="group" aria-labelledby="l"><label id="l" for="f">Start date</label>${fields}<button type="button" aria-label="Choose" aria-haspopup="dialog" aria-expanded="true"></button><div role="dialog" aria-label="December"></div></div>`;
  const picks = (p, n) => p.of('group').length === 1 && p.of('group')[0].name !== '' && p.of('textbox').length === n && p.of('button').length === 1 && p.of('button')[0].name === 'Choose' && p.of('button')[0].states.expanded === true && p.of('dialog').length === 1;
  await fault('date-picker', 'a named group: the field named by the label, a button that says its dialog is open', [['Date picker', { open: true, calendarLabel: 'Choose' }]], PICKER('<input type="text" id="f">'), (p) => picks(p, 1) && named(p.of('textbox'), 'Start date'));
  await fault('date-range-picker', 'a named group of two named fields, a button that says its dialog is open', [['Date range picker', { open: true, calendarLabel: 'Choose' }]], PICKER('<input type="text" id="f"><input type="text" aria-label="End date">'), (p) => picks(p, 2) && named(p.of('textbox'), 'Start date', 'End date'));
  await fault('time-picker', 'the field named by its label, a button that says its list is open, the list a listbox', [['Time picker', { open: true, clockLabel: 'Choose' }]], '<label for="t">Start time</label><input type="text" id="t"><button type="button" aria-label="Choose" aria-expanded="true"></button><div role="listbox" aria-label="Times"><div role="option">09:30</div></div>',
    (p) => named(p.of('textbox'), 'Start time') && named(p.of('button'), 'Choose') && p.of('button')[0].states.expanded === true && p.of('listbox').length === 1);

  /* ── buttons that hold a state, and the containers that hold them ── */
  { const p = await draw(['Segmented control', { 'aria-label': 'Range' }]);
    // covers markup: segmented-control
    ok('segmented-control: a named group of buttons, the chosen one pressed', named(p.of('group'), 'Range') && named(p.of('button'), 'Week', 'Month') && p.of('button')[0].states.pressed === true && p.of('button')[1].states.pressed === false, p.html); }
  { const p = await draw(['Toolbar', { 'aria-label': 'Format' }]);
    // covers markup: toolbar
    ok('toolbar: a named toolbar of buttons, the one that is on pressed', named(p.of('toolbar'), 'Format') && named(p.of('button'), 'Bold', 'Italic') && p.of('button')[0].states.pressed === true, p.html); }
  await fault('tabs', 'a named tablist of tabs, the chosen one selected, each panel named by its tab', [['Tabs', { 'aria-label': 'Product' }]], '<div role="tablist" aria-label="Product"><button role="tab" id="t1" aria-selected="true" aria-controls="p1">Details</button><button role="tab" aria-selected="false">Reviews</button></div><div role="tabpanel" id="p1" aria-labelledby="t1">Oak</div>',
    (p) => named(p.of('tablist'), 'Product') && named(p.of('tab'), 'Details', 'Reviews') && p.of('tab')[0].states.selected === true && named(p.of('tabpanel'), 'Details') && p.tied['aria-controls'] === 1);
  await fault('tabs', 'tabs that are links mark the current one with aria-current', [['Tab nav']], '<nav><a href="#o" aria-current="page">Orders</a><a href="#r">Returns</a></nav>', (p) => p.of('navigation').length === 1 && p.has('nav a[aria-current="page"]') === 1);
  await fault('accordion', 'a button in a heading, expanded, controlling the panel', [['Accordion', { open: true }]], '<h3><button type="button" aria-expanded="true" aria-controls="p">Delivery</button></h3><div id="p">In two days</div>',
    (p) => named(p.of('heading'), 'Delivery') && named(p.of('button'), 'Delivery') && p.of('button')[0].states.expanded === true && p.tied['aria-controls'] === 1);
  { const p = await draw(['Tree', { 'aria-label': 'Files' }]);
    // covers markup: tree-view
    ok('tree-view: a named tree of items, the chosen one selected', named(p.of('tree'), 'Files') && named(p.of('treeitem'), 'Folder', 'File') && p.of('treeitem')[0].states.selected === true, p.html); }

  { const p = await draw(['Pane handle', { label: 'Files', 'aria-valuenow': '40' }]);
    // covers markup: window-splitter
    ok('window-splitter: a named separator that takes focus and holds the value its caller gives', named(p.of('separator'), 'Files') && p.of('separator')[0].focusable && p.has('[tabindex="0"][role="separator"][aria-valuenow="40"]') === 1, p.html); }

  /* ── inline edit: the reading form, and the editing form ── */
  { const shown = await draw(['Inline edit']);
    ok('an inline edit at rest is one button named by the words it holds', named(shown.of('button'), 'Untitled') && shown.has('button[type="button"]') === 1 && shown.of('textbox').length === 0, shown.html);
    const p = await draw(['Inline edit', { editing: true, saveLabel: 'Save', cancelLabel: 'Cancel' }]);
    // covers markup: inline-edit
    ok('inline-edit: editing, a field, a save that submits and a cancel that does not', p.of('textbox').length === 1 && named(p.of('button'), 'Save', 'Cancel') && p.has('button[type="submit"]') === 1 && p.has('button[type="button"]') === 1, p.html); }
} finally { await browser.close(); await site.close(); }
passed();
