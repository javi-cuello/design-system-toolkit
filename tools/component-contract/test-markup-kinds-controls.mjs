#!/usr/bin/env node
// tools/component-contract/to-markup.mjs, the controls: what the markup generated for each kind of control is to a
// browser, held to what that kind's knowledge page (knowledge/ui/components/<kind>.md, its kb-facts block) asks of its
// element, role, name, state and the relations between its parts. The web components are drawn in Chrome and read by its
// accessibility tree (tools/parity/ax.mjs readAx), so a case asserts what is drawn, never the generator's text.
// Each case under a `covers markup` tag was a known fault, red, before the generator met it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { ok, passed, flag, words, asOwn, overCallers, overElements, overSnippets, everyFileTyped } from './fixtures/cases.mjs';
import { HOUSE } from './to-code.mjs';
import { toReact, toElement, toSnippet } from './to-markup.mjs';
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
| Select | select | select | | | |
| Go state | button | | aria-label | State=Blocked → aria-disabled | |
| Item state | menu | item | Label | State=Blocked → aria-disabled | |
| Region select | select | select | aria-label | Invalid=True → aria-invalid | |
| Select field | feedback-message | none | | | control → control |
| Entry combobox | combobox | none | | Open=True → aria-expanded on field/value | field/value → input; listbox → listbox |
| Slider | slider | slider | Label | | |
| Locked entry | text-input | text-input | aria-label | Locked=True → aria-disabled | |
| Label | label | label | | | mark → required mark |
| Inline edit | inline-edit | none | | | trigger → trigger; input → input; save → save; cancel → cancel |
| Tick | checkbox | checkbox | aria-label | | |
| Layered switch | switch | switch | Label | Selected=True → aria-checked | |
| Layered slider | slider | slider | Label | | |
| File input | file-upload | file-input | Label | | |
| Tabs | tabs | none | | | list → tablist; tab → tab; tab_2 → tab; panel → tabpanel |
| Tab | tabs | tab | Label | Selected=True → aria-selected | |
| Tab nav | tabs | nav | | | tab → link-tab; tab_2 → link-tab |
| Accordion list | accordion | none | | | one_head → button; one_panel → panel; two_head → button; two_panel → panel |
| Tabs two panels | tabs | none | | | list → tablist; tab → tab; tab_2 → tab; panel → tabpanel; panel_2 → tabpanel |
| Tabs unsaid | tabs | none | | | list → tablist; tab → tab; tab_2 → tab; panel → tabpanel |
| Tabs by prop | tabs | none | | | list → tablist; tab → tab; tab_2 → tab; panel → tabpanel |
| Link tab | tabs | link-tab | Label | Selected=True → aria-current=page | |
| Accordion | accordion | none | | | heading → heading; header → button; panel → panel |
| Accordion header | accordion | button | Label | Open=True → aria-expanded | |
| Combobox | combobox | none | | Open=True → aria-expanded on input | input → input; listbox → listbox |
| Date picker | date-picker | picker | | Open=True → aria-expanded on calendar | field → field; calendar → calendar-button; popup → popup |
| Date range picker | date-range-picker | picker | aria-label | Open=True → aria-expanded on calendar | start → start field; end → end field; calendar → calendar-button; popup → popup |
| Menu | menu | none | | Open=True → aria-expanded on trigger | trigger → trigger; panel → menu; edit → item; rule → separator; view → group; grid → checkbox item; small → radio item; large → radio item |
| Menu item | menu | item | Label | | |
| Go item | menu | item | Label | | |
| Go button | button | | Label | Selected=True → aria-pressed | |
| Menu check | menu | checkbox item | Label | Selected=True → aria-checked | |
| Menu radio | menu | radio item | Label | Selected=True → aria-checked | |
| Pages | pagination | navigation | aria-label | | list → list; before → item; one → item; two → item; gap → ellipsis; after → item; prev → previous; first → page; second → current; next → next |
| Page link | pagination | page | Label | | |
| Paged link | pagination | page | Label | Selected=True → aria-current=page | |
| Next link | pagination | next | Label | | |
| Results | pagination | range | | | |
| Page size | pagination | page-size | aria-label | | |
| Files | treegrid | treegrid | aria-label | Open=True → aria-expanded on folder; Open=True → aria-level=1 on folder | heads → row; name → column header; size → column header; folder → row; folder_name → cell; folder_size → cell |
| Files row | treegrid | row | | Open=True → aria-expanded | cell → cell; cell_2 → cell |
| Time picker | time-picker | none | | Open=True → aria-expanded on clock | field → field; clock → time-button; listbox → listbox |
`);
const SAID = { ...HOUSE, componentKinds: KINDS, checkedAxis: 'Selected', textEntry: { placeholder: 'Placeholder', value: 'Value' }, stateAxis: 'State', stateValues: Object.fromEntries(['Go state', 'Item state'].map((x) => [x, { 'State=Disabled': { pseudo: null, attribute: '[disabled]', source: 'go.ts#L1' } }])), elements: {
  'Text area': 'textarea', 'Text input': 'input', 'Entry combobox': 'input', 'Locked entry': 'input', 'Date field': 'input', 'Time field': 'input', 'Number field': 'input', 'Search field': 'input',
  // (the switch, the slider and the file input are named by their row alone)
  Label: 'label', Link: 'a', Checkbox: 'input', Radio: 'input', 'Plain tick': 'input', 'Filter chip': 'input',
  Select: 'select', Option: 'option', 'Icon button': 'button', Segment: 'button', Tab: 'button', 'Plain tab': 'button', 'Toolbar button': 'button', 'Accordion header': 'button',
  'Go state': 'button', 'Item state': 'button', Trigger: 'button', 'Go item': 'button', 'Go button': 'button', 'Page link': 'a', 'Paged link': 'a', 'Next link': 'a', Pages: 'nav', 'Page size': 'select', 'Choice group': 'fieldset', Legend: 'legend', 'Tree item': 'li', Tree: 'ul', 'Link tab': 'a', 'Tab nav': 'nav' } };
const library = {};
const box = (parent, order = 0) => ({ kind: 'container', layout: { direction: 'row', gap: 4 }, ...(parent && { parent, order }) });
const text = (parent, order, content) => ({ kind: 'text', parent, order, content }), drawing = (parent, order) => ({ kind: 'graphic', parent, order, width: 16, height: 16 });
const place = (parent, order, component, x) => ({ kind: 'instance', parent, order, component, ...(x && { with: x }) });
const add = (component, props, anatomy, variants = []) => { const folder = component.toLowerCase().replace(/ /g, '-'); library[component] = recordSettings({ contract: 1, component, folder, props, anatomy: { root: box(), ...anatomy }, variants }, SAID); };
// what each framework's writer makes of a component of the library, its gaps in its first comment
const rawly = (name) => { const c = library[name], at = (kind) => ({ naming: kind === 'class' ? { kind, prefix: 'ds-', part: '__' } : { kind, prefix: 'ds-' }, library }); return ({ react: toReact(c, c.folder, at('class')), wc: toElement(c, c.folder, at('element')), php: toSnippet(c, c.folder, at('class')) }); };
const written3 = (name) => Object.fromEntries(Object.entries(rawly(name)).map(([k, x]) => [k, asOwn(x)]));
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
field('Locked entry', 'Name', 'Ada');
library['Locked entry'].props.locked = flag('Locked');
// (an entry and the list it opens, in one component: the ties are written on the input its caller's attributes go on)
add('Entry combobox', { placeholder: words('Placeholder', 'Name', 'field/placeholder'), value: words('Value', 'Ada', 'field/value'), hasValue: flag('Has value'), ...opens },
  { field: box('root'), 'field/placeholder': text('field', 0, 'Name') },
  [{ when: { hasValue: true }, add: { 'field/value': text('field', 0, 'Ada') }, remove: ['field/placeholder'] }, { when: { open: true }, add: { listbox: place('root', 1, 'Listbox') } }]);
worded('Label', 'Email', { required: flag('Required') }, {}, [{ when: { required: true }, add: { mark: text('root', 2, '*') } }]);
worded('Link', 'Read the guide', {}, { icon: drawing('root', 2) });
for (const [x, l] of [['Checkbox', 'Email me'], ['Radio', 'Monthly'], ['Switch', 'Dark mode'], ['Filter chip', 'In stock']]) worded(x, l, picked, { mark: box('root', 0) }, round);
// (a bare box whose every state the design draws, and the same with no row: what it drew before its kind was read)
for (const x of ['Tick', 'Plain tick']) add(x, { ...picked, disabled: flag('Disabled'), state: { type: 'enum', figma: 'State', role: 'interaction', values: ['default', 'hover', 'pressed', 'focus'], figmaValues: ['Default', 'Hover', 'Pressed', 'Focus'], pointer: ['hover', 'pressed', 'focus'], default: 'default' } },
  { root: { kind: 'container', layout: { direction: 'row' }, width: 20, height: 20, background: '#ffffff', border: { color: '#767676', width: 1, align: 'inside' }, radius: 2 } },
  [{ when: { selected: true }, set: { 'root.background': '#0b57d0' } }, { when: { state: 'hover' }, set: { 'root.border.color': '#1f1f1f', 'root.width': 22 } }, { when: { state: 'pressed' }, set: { 'root.border.color': '#d93025' } }, { when: { state: 'focus' }, set: { 'root.border.color': '#188038', 'root.radius': 6 } }, dimmed]);
worded('Slider', 'Volume', {}, { track: box('root', 0) });
worded('File input', 'Choose a file');
// (drawn in layers: one out of the flow under the words, so the sheet says each layer's place by z-index)
for (const [x, l, more] of [['Layered switch', 'Wi-Fi', picked], ['Layered slider', 'Balance', {}]]) worded(x, l, more, { track: { ...box('root', 0), absolute: { x: 0, y: 0 }, width: 80, height: 48 }, knob: { ...box('root', 2), width: 24, height: 24 } }, more.selected ? round : []);
add('Icon button', { disabled: flag('Disabled') }, { icon: drawing('root', 0) }, [dimmed]);
for (const [x, l] of [['Option', 'Fruit'], ['Segment', 'Week'], ['Tab', 'Details'], ['Toolbar button', 'Bold'], ['Link tab', 'Orders'], ['Tree item', 'Folder']]) worded(x, l, picked, {}, round);
worded('Accordion header', 'Delivery', opens, {}, [{ when: { open: true }, set: { 'root.radius': 4 } }]);
worded('Trigger', 'Untitled');
add('Legend', { label: words('Label', 'Plan', 'label') }, { label: text('root', 0, 'Plan') });
add('Choice group', {}, { legend: place('root', 0, 'Legend'), radio: place('root', 1, 'Radio', { Label: 'Monthly' }), radio_2: place('root', 2, 'Radio', { Label: 'Yearly' }) });
add('Select', { value: words('Value', 'Fruit', 'value'), disabled: flag('Disabled') }, { value: text('root', 0, 'Fruit'), chevron: drawing('root', 1) }, [dimmed]);
// (with its placeholder, as a design draws a choice not made yet; and one in a field, named by the label beside it)
add('Region select', { placeholder: words('Placeholder', 'Choose a region', 'placeholder'), value: words('Value', 'North', 'value'), hasValue: flag('Has value'), invalid: flag('Invalid') }, { placeholder: text('root', 0, 'Choose a region'), chevron: drawing('root', 1) }, [{ when: { hasValue: true }, add: { value: text('root', 0, 'North') }, remove: ['placeholder'] }]);
add('Select field', {}, { label: place('root', 0, 'Label', { Label: 'Food' }), control: place('root', 1, 'Select') });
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
add('Accordion', opens, { heading: box('root', 0), header: place('heading', 0, 'Accordion header') }, [{ when: { open: true }, add: { panel: box('root', 1), body: text('panel', 0, 'In two days') }, set: { 'header.with': { Open: 'True' } } }]);
// (the same parts otherwise laid: each header in a box with its panel; a panel for each tab, and nothing that says whose;
// one panel under tabs whose row states no selected one; a tab whose Selected the tabs' own prop gives)
add('Accordion list', {}, { one: box('root', 0), one_head: place('one', 0, 'Accordion header', { Label: 'Delivery', Open: 'True' }), one_panel: box('one', 1), one_body: text('one_panel', 0, 'In two days'), two: box('root', 1), two_head: place('two', 0, 'Accordion header', { Label: 'Returns', Open: 'True' }), two_panel: box('two', 1), two_body: text('two_panel', 0, 'For a month') });
const row = { list: box('root', 0), tab: place('list', 0, 'Tab', { Label: 'Details', Selected: 'True' }), tab_2: place('list', 1, 'Tab', { Label: 'Reviews' }), panel: box('root', 1), body: text('panel', 0, 'Oak, 40 cm') };
add('Tabs two panels', {}, { ...row, panel_2: box('root', 2), body_2: text('panel_2', 0, 'Four stars') });
worded('Plain tab', 'Details');
add('Tabs unsaid', {}, { ...row, tab: place('list', 0, 'Plain tab', { Label: 'Details' }), tab_2: place('list', 1, 'Plain tab', { Label: 'Reviews' }) });
add('Tabs by prop', { reviews: flag('Reviews') }, row, [{ when: { reviews: true }, set: { 'tab.with': { Label: 'Details', Selected: 'False' }, 'tab_2.with': { Label: 'Reviews', Selected: 'True' } } }]);
add('Pane handle', {}, {});
add('Tree', {}, { item: place('root', 0, 'Tree item', { Label: 'Folder', Selected: 'True' }), item_2: place('root', 1, 'Tree item', { Label: 'File' }) });

for (const x of ['Menu item', 'Menu check', 'Menu radio', 'Page link', 'Paged link', 'Next link']) worded(x, x, picked, {}, round);
// (a control its page says is a link at a destination, and the prop that gives one, which no layer draws)
for (const x of ['Go item', 'Go button']) worded(x, x, { ...picked, href: { type: 'string', default: '', figma: 'Href' } }, {}, [{ when: { selected: true }, set: { 'root.opacity': 0.9 } }]);
const stated = { type: 'enum', values: ['rest', 'loading', 'disabled', 'blocked'], figmaValues: ['Rest', 'Loading', 'Disabled', 'Blocked'], default: 'rest', role: 'interaction', figma: 'State' }, dimmedAt = [{ when: { state: 'disabled' }, set: { 'root.opacity': 0.5 } }];
add('Go state', { state: stated, href: { type: 'string', default: '', figma: 'Href' } }, { icon: drawing('root', 0) }, dimmedAt);
add('Item state', { label: words('Label', 'Item', 'label'), state: stated }, { label: text('root', 1, 'Item') }, dimmedAt);
add('Bar of links', {}, { go: place('root', 0, 'Go button', { Label: 'Orders', Href: '/orders' }), stay: place('root', 1, 'Go button', { Label: 'Save' }) });
add('Menu', opens, { trigger: place('root', 0, 'Trigger') }, [{ when: { open: true }, add: { panel: box('root', 1), edit: place('panel', 0, 'Menu item', { Label: 'Rename' }), rule: drawing('panel', 1), view: box('panel', 2), grid: place('view', 0, 'Menu check', { Label: 'Grid', Selected: 'True' }), small: place('view', 1, 'Menu radio', { Label: 'Small', Selected: 'True' }), large: place('view', 2, 'Menu radio', { Label: 'Large' }) } }]);
const linkIn = (parent, component, Label, more = {}) => place(parent, 0, component, { Label, ...more });
add('Pages', {}, { list: box('root', 0), before: box('list', 0), prev: linkIn('before', 'Page link', 'Previous'), one: box('list', 1), first: linkIn('one', 'Page link', '1'), two: box('list', 2), second: linkIn('two', 'Page link', '2'), gap: box('list', 3), dots: text('gap', 0, '…'), after: box('list', 4), next: linkIn('after', 'Next link', 'Next') });
worded('Results', '1 to 10 of 103');
add('Page size', { value: words('Value', '10', 'value') }, { value: text('root', 0, '10') });
const cellIn = (parent, order) => box(parent, order);
add('Files', opens, { heads: box('root', 0), name: cellIn('heads', 0), name_words: text('name', 0, 'Name'), size: cellIn('heads', 1), size_words: text('size', 0, 'Size'), folder: box('root', 1), folder_name: cellIn('folder', 0), folder_words: text('folder_name', 0, 'Invoices'), folder_size: cellIn('folder', 1), folder_bytes: text('folder_size', 0, '4 KB') });
add('Files row', opens, { cell: box('root', 0), cell_words: text('cell', 0, 'Invoices'), cell_2: box('root', 1), cell_bytes: text('cell_2', 0, '4 KB') });

/* ── the page ── */
// the selectors the cases count, asked of each drawing as it is read
const SELECTORS = ['a[aria-label="Orders"]', '[aria-disabled="true"]', 'button[disabled]', 'a', 'button', 'a[href="/orders"]', 'button, a[type], a[aria-pressed]', 'button[type="button"][aria-pressed]', 'a[role="link"][aria-disabled="true"]:not([href])', 'a[href="/orders"][role="menuitem"]', 'a[rel="prev"]', 'a[rel="next"]', 'a[aria-current="page"]', '[role="row"][aria-level="1"]', '[role="menuitem"][aria-disabled="true"]', '[role="status"]', '[aria-hidden]', 'button[tabindex="-1"]', 'button[aria-haspopup="dialog"]', '[role="heading"][aria-level="3"]', 'nav a', 'input[type="search"]', '[tabindex="0"][role="separator"][aria-valuenow="40"]', '[aria-invalid]', '[role="option"][aria-selected="false"]', '[role="option"][aria-selected="true"]', 'a[href]', 'a[href] [aria-hidden="true"]', 'button[type="button"]', 'button[type="submit"]', 'input', 'label input[type=file]', 'label[for]', 'label[for] ~ input[type=file]', 'nav a[aria-current="page"]', 'select > option', 'select > option[disabled][hidden]', 'select[name="food"]', '[aria-invalid="true"]', 'textarea', 'textarea:disabled', 'textarea[aria-invalid="true"][aria-describedby="hint"]', 'textarea[placeholder="Add a note"]'];
const site = await serveSite(siteFiles(library)), browser = await launch({});
try {
  const tab = await attach(await newPage(browser.endpoint));
  await navigate(tab, `${site.url}index.html`);
  await waitFor(tab, 'window.ready');
  // what the browser makes of `html`, put on the page as it stands, or of components drawn in the order given, each
  // `[name, props, parts]`: its accessibility tree's nodes, how many elements a selector finds, the ids an attribute names that are
  // there, and the value a field holds
  const read = async () => {
    const { nodes, unread } = await readAx(tab, '#stage');
    assert.ok(!unread, unread);
    const seen = await call(tab, () => { const at = document.querySelector('#stage'), tied = {}, count = {};
      for (const e of at.querySelectorAll('*')) for (const a of e.attributes) if (/^(for|aria-(controls|labelledby|describedby))$/.test(a.name) && a.value && a.value.split(/\s+/).every((id) => document.getElementById(id))) tied[a.name] = (tied[a.name] || 0) + 1;
      return { html: at.innerHTML, tied, values: [...at.querySelectorAll('input, textarea')].map((e) => e.value) }; });
    const has = {};
    for (const s of SELECTORS) has[s] = await call(tab, (x) => document.querySelector('#stage').querySelectorAll(x).length, s);
    return { ...seen, has: (s) => { assert.ok(s in has, `SELECTORS lacks ${s}`); return has[s]; }, of: (role) => nodes.filter((n) => n.role === role) };
  };
  const draw = async (...what) => { await call(tab, (xs) => { document.querySelector('#stage').replaceChildren(...xs.map(([f, p, parts]) => window.R[f](p || {}, undefined, parts || undefined))); }, what.map(([name, p, parts]) => [library[name].folder, p, parts])); return read(); };
  const written = async (html) => { await call(tab, (x) => { document.querySelector('#stage').innerHTML = x; }, html); return read(); };
  const named = (nodes, ...names) => nodes.length === names.length && nodes.every((n, i) => n.name === names[i]);

  /* What a composite's parts say of one another, two of it on one page: every id once, each reference to a part of its own
     drawing, and `n` of them in each. */
  const apart = async (kind, name, props, n) => {
    await draw([name, props], [name, props]);
    const got = await call(tab, () => { const at = [...document.querySelector('#stage').children], ids = [...document.querySelectorAll('#stage [id]')].map((e) => e.id);
      return { twice: ids.length - new Set(ids).size, each: at.map((x) => { const refs = [...x.querySelectorAll('*'), x].flatMap((e) => ['for', 'aria-controls', 'aria-labelledby', 'aria-describedby'].flatMap((a) => (e.getAttribute(a) || '').split(' ').filter(Boolean))); return { refs: refs.length, own: refs.filter((r) => x.querySelector(`#${CSS.escape(r)}`)).length }; }) }; });
    ok(`${kind}: two on one page share no id, and each refers to its own parts`, got.twice === 0 && got.each.length === 2 && got.each.every((x) => x.refs === n && x.own === n), got);
  };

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
  const box = (sel, inside = 'input') => call(tab, (x, y) => { const e = document.querySelector('#stage').querySelector(x), s = getComputedStyle(e); return { radius: s.borderTopLeftRadius, opacity: s.opacity, input: getComputedStyle(e.querySelector(y)).opacity, outline: s.outlineStyle }; }, sel, inside);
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
    ok('radio: radios named by their labels, in a group named by its legend', named(p.of('radiogroup'), 'Plan') && named(p.of('radio'), 'Monthly', 'Yearly'), p.html); }
  { const p = await draw(['Slider']), off = await draw(['Slider', { disabled: true }]);
    // covers markup: slider
    ok('slider: a range input, a slider named by its label, its Disabled its own', named(p.of('slider'), 'Volume') && p.of('slider')[0].focusable && off.of('slider')[0].states.disabled === true && (await box('label')).opacity === '0.5', p.html); }
  // (GOV.UK's radios and Material's checkbox lay the input over the drawing, above it: no layer of it takes the press)
  for (const x of ['Switch', 'Layered switch', 'Layered slider', 'Select']) { const p = await draw([x]);
    const hit = await call(tab, () => { const l = document.querySelector('#stage label'), r = l.getBoundingClientRect(), i = l.querySelector('input, select'), b = i.getBoundingClientRect(), over = []; for (let y = 1; y < r.height; y += 4) for (let x = 1; x < r.width; x += 4) { const e = document.elementFromPoint(r.x + x, r.y + y); if (e !== i) over.push(e && (e.dataset.part || e.tagName)); } return { over: [...new Set(over)], size: b.width === r.width && b.height === r.height, z: [...l.children].map((e) => getComputedStyle(e).zIndex) }; });
    ok(`${x}: its unseen input covers the whole of what is drawn, above every layer of it`, !hit.over.length && hit.size, { hit, html: p.html }); }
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
  { const FOOD = [{ value: 'f', label: 'Fruit' }, { value: 'b', label: 'Bread' }, { value: 'o', label: 'Oil', disabled: true }], drawn = () => call(tab, () => { const s = document.querySelector('#stage select'), v = document.querySelector('#stage [data-part="value"], #stage [data-part="placeholder"]'); return { value: s.value, shows: s.selectedOptions[0].label, words: v.textContent, hidden: v.getAttribute('aria-hidden') }; });
    const p = await draw(['Select', { options: FOOD, value: 'b', 'aria-label': 'Food', name: 'food' }]), at = await drawn(), [box1] = p.of('combobox');
    // covers markup: select
    ok('select: a <select> holding its caller\'s options, named, in the tab order, its value the one drawn', p.has('select > option') === 3 && p.has('select[name="food"]') === 1 && named(p.of('combobox'), 'Food') && box1.focusable && at.value === 'b' && at.shows === 'Bread' && at.words === 'Bread' && at.hidden === 'true', { at, html: p.html });
    const off = await draw(['Select', { options: FOOD, value: 'f', disabled: true, 'aria-label': 'Food' }]);
    // covers markup: select
    ok('…its Disabled the select\'s own, dimmed once', off.of('combobox')[0].states.disabled === true && !off.of('combobox')[0].focusable && (await box('label', 'select')).opacity === '0.5', off.html);
    const none = await draw(['Region select', { options: FOOD, label: 'Region', invalid: true }]), n1 = await drawn(), some = await draw(['Region select', { options: FOOD, label: 'Region', hasValue: true, value: 'f' }]), s1 = await drawn();
    // covers markup: select
    ok('select: nothing chosen, it holds no value and says its placeholder, which cannot be chosen; chosen, the choice', named(none.of('combobox'), 'Region') && none.has('[aria-invalid="true"]') === 1 && n1.value === '' && n1.shows === 'Choose a region' && n1.words === n1.shows && none.has('select > option[disabled][hidden]') === 1
      && s1.value === 'f' && s1.words === 'Fruit' && some.has('select > option[disabled][hidden]') === 0, { n1, s1, html: none.html });
    const held = await draw(['Select field', { controlOptions: FOOD }]);
    // covers markup: select
    ok('select: in a field, the label beside it names it, never the value drawn in it', named(held.of('combobox'), 'Food') && held.tied.for === 1, held.html);
    for (const [fw, code] of Object.entries(written3('Select'))) ok(`select (${fw}): its options are its caller's to give, and that its drawing follows the value given is said`, /options/.test(code) && /its caller draws it again with the one chosen/.test(code) && !/<input|"input"/.test(code), code); }
  { const list = await draw(['Listbox']);
    ok('an option is role="option", its Selected its aria-selected, one true and one false', list.has('[role="option"][aria-selected="true"]') === 1 && list.has('[role="option"][aria-selected="false"]') === 1, list.html);
    { const p = await draw(['Listbox', { 'aria-label': 'Fruit' }]);
      // covers markup: listbox
      ok('listbox: the options sit in a listbox, which has a name', named(p.of('listbox'), 'Fruit') && named(p.of('option'), 'Pear', 'Fig') && p.of('option')[0].states.selected === true); }
  { const at = { open: true, inputLabel: 'Fruit', listboxLabel: 'Fruits' }, p = await draw(['Combobox', at]), shut = await draw(['Combobox', { ...at, open: false }]), [box1] = p.of('combobox');
    // covers markup: combobox
    ok('combobox: the input is a named combobox, expanded, controlling the listbox', named(p.of('combobox'), 'Fruit') && box1.focusable && box1.states.expanded === true && p.has('input') === 1 && named(p.of('listbox'), 'Fruits') && p.tied['aria-controls'] === 1, p.html);
    // covers markup: combobox
    ok('…and closed it says so, and refers to no list that is not there', shut.of('combobox')[0].states.expanded === false && shut.of('listbox').length === 0 && !/aria-controls/.test(shut.html), shut.html);
    await apart('combobox', 'Combobox', at, 1); } }

  /* ── pickers: a group of parts that name one another ── */
  const picks = (p, n) => p.of('group').length === 1 && p.of('textbox').length === n && named(p.of('button'), 'Choose') && p.of('button')[0].states.expanded === true && p.has('button[aria-haspopup="dialog"]') === 1;
  { const at = { open: true, calendarLabel: 'Choose', popupLabel: 'December' }, p = await draw(['Date picker', at]), shut = await draw(['Date picker', { ...at, open: false }]);
    // covers markup: date-picker
    ok('date-picker: a group and its field named by the label, a button that says its dialog is open, the dialog named', picks(p, 1) && named(p.of('group'), 'Start date') && named(p.of('textbox'), 'Start date') && named(p.of('dialog'), 'December'), p.html);
    // covers markup: date-picker
    ok('…and closed, the button says so and there is no dialog', shut.of('button')[0].states.expanded === false && shut.of('dialog').length === 0, shut.html);
    await apart('date-picker', 'Date picker', at, 2); }
  { const p = await draw(['Date range picker', { open: true, label: 'Stay', startLabel: 'Start date', endLabel: 'End date', calendarLabel: 'Choose', popupLabel: 'December' }]);
    // covers markup: date-range-picker
    ok('date-range-picker: a named group of two named fields, a button that says its dialog is open, the dialog named', picks(p, 2) && named(p.of('group'), 'Stay') && named(p.of('textbox'), 'Start date', 'End date') && named(p.of('dialog'), 'December'), p.html); }
  { const at = { open: true, clockLabel: 'Choose', listboxLabel: 'Times' }, p = await draw(['Time picker', at]), shut = await draw(['Time picker', { ...at, open: false }]);
    // covers markup: time-picker
    ok('time-picker: the field named by its label, a button that says its list is open, the list a named listbox', named(p.of('textbox'), 'Start time') && named(p.of('button'), 'Choose') && p.of('button')[0].states.expanded === true && named(p.of('listbox'), 'Times'), p.html);
    // covers markup: time-picker
    ok('…and closed, the button says so and there is no list', shut.of('button')[0].states.expanded === false && shut.of('listbox').length === 0, shut.html);
    await apart('time-picker', 'Time picker', at, 1); }

  /* ── buttons that hold a state, and the containers that hold them ── */
  { const p = await draw(['Segmented control', { 'aria-label': 'Range' }]);
    // covers markup: segmented-control
    ok('segmented-control: a named group of buttons, the chosen one pressed', named(p.of('group'), 'Range') && named(p.of('button'), 'Week', 'Month') && p.of('button')[0].states.pressed === true && p.of('button')[1].states.pressed === false, p.html); }
  { const p = await draw(['Toolbar', { 'aria-label': 'Format' }]);
    // covers markup: toolbar
    ok('toolbar: a named toolbar of buttons, the one that is on pressed', named(p.of('toolbar'), 'Format') && named(p.of('button'), 'Bold', 'Italic') && p.of('button')[0].states.pressed === true, p.html); }
  { const p = await draw(['Tabs', { listLabel: 'Product' }]), t = p.of('tab');
    // covers markup: tabs
    ok('tabs: a named tablist of tabs, the chosen one selected and controlling the panel its name names', named(p.of('tablist'), 'Product') && named(t, 'Details', 'Reviews') && t[0].states.selected === true && t[1].states.selected === false && named(p.of('tabpanel'), 'Details') && p.tied['aria-controls'] === 1, p.html);
    await apart('tabs', 'Tabs', { listLabel: 'Product' }, 2);
    const q = await draw(['Tabs by prop', { listLabel: 'Product', reviews: true }]), r = await draw(['Tabs by prop', { listLabel: 'Product' }]);
    // covers markup: tabs
    ok('tabs: the one panel is of whichever tab is on, as the design\'s own prop turns it on', named(q.of('tabpanel'), 'Reviews') && q.of('tab')[1].states.selected === true && q.tied['aria-controls'] === 1 && named(r.of('tabpanel'), 'Details') && r.tied['aria-controls'] === 1, { q: q.html, r: r.html });
    for (const [x, why] of [['Tabs two panels', /2 of tab and 2 of tabpanel, and nothing says which is whose/], ['Tabs unsaid', /2 of tab and 1 of tabpanel, and nothing says which is whose/]]) for (const [fw, code] of Object.entries(written3(x))) ok(`tabs: ${x} (${fw}): whose a panel is no source says: said, and no tie written`, why.test(code) && !/aria-controls|aria-labelledby/.test(code.slice(code.indexOf('*/'))), code); }
  { const p = await draw(['Tab nav', { label: 'Account' }]);
    // covers markup: tabs
    ok('tabs: tabs that are links mark the current one with aria-current, in a named nav', named(p.of('navigation'), 'Account') && p.has('nav a[aria-current="page"]') === 1 && p.has('nav a') === 2, p.html); }
  { const at = { open: true, headingLevel: 3 }, p = await draw(['Accordion', at]), shut = await draw(['Accordion', { ...at, open: false }]);
    // covers markup: accordion
    ok('accordion: a button in a heading of the level its caller gives, expanded, controlling the panel it names', named(p.of('heading'), 'Delivery') && p.has('[role="heading"][aria-level="3"]') === 1 && named(p.of('button'), 'Delivery') && p.of('button')[0].states.expanded === true && p.tied['aria-controls'] === 1 && named(p.of('region'), 'Delivery'), p.html);
    // covers markup: accordion
    ok('…and closed it says so, and refers to no panel that is not there', shut.of('button')[0].states.expanded === false && !/aria-controls/.test(shut.html), shut.html);
    await apart('accordion', 'Accordion', at, 2);
    const list = await draw(['Accordion list']);
    // covers markup: accordion
    ok('accordion: of several, each header controls the panel it shares a box with', named(list.of('region'), 'Delivery', 'Returns') && list.tied['aria-controls'] === 2, list.html);
    await apart('accordion', 'Accordion list', {}, 4); }
  // the ties in the other frameworks, each by its own way to make an id, and a page's keys said once
  { const { react, php, wc } = written3('Accordion');
    ok('react: the ids are useId\'s, the reference there only while the panel is', /const panelId = useId\(\);/.test(react) && /aria-controls=\{open \? panelId : undefined\}/.test(react) && /aria-labelledby=\{headerId\}/.test(react) && /headingLevel: number;/.test(react), react);
    ok('kirby: the ids are made in the snippet, the same references', /\$panelId = 'ds-' \. bin2hex\(random_bytes\(4\)\);/.test(php) && /\$open \? \$panelId : null/.test(php) && /aria-labelledby/.test(php), php);
    ok('kirby: what a caller gives a part\'s own snippet is that one\'s variable, never an attribute of its element', /'options' => \$controlOptions(?=[^\[]*'attrs')/.test(written3('Select field').php) && !/'attrs' => \[[^\]]*'(options|label)'/.test(written3('Select field').php + written3('Combobox').php), written3('Select field').php + written3('Combobox').php);
    ok('a heading\'s level its caller gives is no gap of the page\'s', ![react, wc].some((x) => /states no aria-level/.test(x)), wc);
    const once = Object.values(written3('Combobox')).map((x) => ['input', 'listbox'].map((y) => (x.match(new RegExp(`${y}: its keys \\(`, 'g')) || []).length).join());
    ok('the keys a role promises and no script here handles are said once in the file, those a placed part\'s own row does not say among them', once.every((n) => n === '1,1'), once); }
  { const p = await draw(['Tree', { 'aria-label': 'Files' }]);
    // covers markup: tree-view
    ok('tree-view: a named tree of items, the chosen one selected', named(p.of('tree'), 'Files') && named(p.of('treeitem'), 'Folder', 'File') && p.of('treeitem')[0].states.selected === true, p.html); }

  /* ── a menu ── */
  { const at = { open: true, viewLabel: 'View' }, p = await draw(['Menu', at]), shut = await draw(['Menu', { open: false }]), checks = p.of('menuitemradio').map((x) => x.states.checked).join();
    // covers markup: menu
    ok('menu: a button that says its menu is open, and the menu it controls named by it, holding its items, a separator told and a named group', named(p.of('button'), 'Untitled') && p.of('button')[0].states.expanded === true && /<button [^>]*aria-haspopup="menu"/.test(p.html) && named(p.of('menu'), 'Untitled') && p.tied['aria-controls'] === 1 && named(p.of('menuitem'), 'Rename') && p.of('separator').length === 1 && p.has('[aria-hidden]') === 0 && named(p.of('group'), 'View'), p.html);
    // covers markup: menu
    ok('…its checkbox and radio items named by their words and checked as each is, every item focusable and none a tab stop', named(p.of('menuitemcheckbox'), 'Grid') && p.of('menuitemcheckbox')[0].states.checked === true && named(p.of('menuitemradio'), 'Small', 'Large') && checks === 'true,false' && (p.html.match(/role="menuitem\w*"[^>]* tabindex="-1"/g) || []).length === 4, p.html);
    // covers markup: menu
    ok('…closed, the button says so, refers to no menu that is not there, and there is none', shut.of('button')[0].states.expanded === false && !/aria-controls/.test(shut.html) && shut.of('menu').length === 0, shut.html);
    const off = await draw(['Menu item', { disabled: true }]);
    // covers markup: menu
    ok('…and a disabled item says so and stays where the keys reach it', off.has('[role="menuitem"][aria-disabled="true"]') === 1 && off.of('menuitem')[0].focusable, off.html);
    await apart('menu', 'Menu', at, 2);
    const { react, php } = written3('Menu');
    // covers markup: menu
    ok('…and in React and a snippet, its keys said once', /aria-haspopup=\{"menu"\} aria-controls=\{open \? panelId : undefined\}/.test(react) && /role="menu" id=\{panelId\} aria-labelledby=\{triggerId\}/.test(react) && /role="separator"/.test(react) && /'aria-haspopup' => 'menu', 'aria-controls' => \$open \? \$panelId : null/.test(php) && /role="menu" id=/.test(php) && /role="separator"/.test(php)
      && Object.values(written3('Menu')).every((x) => (x.match(/menu: its keys \(ArrowDown, ArrowUp, Home, End, Printable, Escape, Tab\)/g) || []).length === 1), react + php);
    // covers markup: menu
    ok('…and the arrows its page gives the trigger, which a <button> does not do itself, said once; Enter and Space, which it does, not', Object.values(written3('Menu')).every((x) => (x.match(/trigger: its keys \(ArrowDown, ArrowUp\): the page's script gives them/g) || []).length === 1));
    { const own = ['Icon button', 'Link', 'Checkbox', 'Radio', 'Select', 'Page size', 'Accordion header'];
      ok('…so for any kind: a native element is said to lack no key it has', own.every((x) => !/its keys \(/.test(written3(x).react)), own.map((x) => [x, (/.*its keys \(.*/.exec(written3(x).react) || [''])[0]])); }
    for (const [x, role] of [['Menu item', 'menuitem'], ['Menu check', 'menuitemcheckbox'], ['Menu radio', 'menuitemradio']]) for (const [fw, code] of Object.entries(written3(x)))
      // covers markup: menu
      ok(`menu: ${x} (${fw}) is a ${role} no tab stop, ${role === 'menuitem' ? 'with no checked state' : 'its checked state the prop\'s'}, its keys said`, new RegExp(`role(=|: )"${role}"`).test(code) && /tabindex(=\{|="|: ")-1/i.test(code) && /aria-checked/.test(code) === (role !== 'menuitem') && /its kind: its keys \(/.test(code), code); }

  /* ── pagination ── */
  { const to = (x) => ({ props: { href: `#${x}` } }), p = await draw(['Pages', { label: 'Results pages' }, { prev: to(1), first: to(1), second: to(2), next: to(3) }]);
    // covers markup: pagination
    ok('pagination: a named navigation holding a list of its links and its gap, each link named by its words and in the tab order', named(p.of('navigation'), 'Results pages') && p.of('list').length === 1 && p.of('listitem').length === 5 && named(p.of('link'), 'Previous', '1', '2', 'Next') && p.of('link').every((x) => x.focusable), p.html);
    // covers markup: pagination
    ok('…the current page alone is aria-current, the previous and next alone rel', p.has('a[aria-current="page"]') === 1 && /aria-current="page"[^>]*><span[^>]*>2</.test(p.html) && p.has('a[rel="prev"]') === 1 && p.has('a[rel="next"]') === 1 && !/role="link"/.test(p.html), p.html);
    const on = await draw(['Paged link', { selected: true, href: '#2' }]), off = await draw(['Paged link', { href: '#2' }]);
    // covers markup: pagination
    ok('…a page link says it is the current one by its own prop, and only then', on.has('a[aria-current="page"]') === 1 && off.has('a[aria-current="page"]') === 0 && named(off.of('link'), 'Paged link'), on.html);
    const size = await draw(['Page size', { label: 'Rows per page', options: [{ value: '10', label: '10' }, { value: '20', label: '20' }] }]), range = await draw(['Results']);
    // covers markup: pagination
    ok('…the page size is a named select, and the range a status holding its words', named(size.of('combobox'), 'Rows per page') && size.has('select > option') === 2 && size.values.length === 0 && range.has('[role="status"]') === 1 && />1 to 10 of 103</.test(range.html) && range.of('status')[0].focusable === false, size.html + range.html);
    const { react, php } = written3('Pages'), said = written3('Next link'), current = written3('Paged link');
    // covers markup: pagination
    ok('…and in React and a snippet', /<nav [^>]*aria-label=\{label/.test(react) && /label="Previous" href=\{prevHref\} rel="prev"/.test(react) && /label="2" href=\{secondHref\} aria-current="page"/.test(react) && (react.match(/role="listitem"/g) || []).length === 5 && /'label' => 'Previous', 'attrs' => \['rel' => 'prev'\]/.test(php) && /'label' => '2', 'attrs' => \['aria-current' => 'page'\]/.test(php) && (php.match(/role="listitem"/g) || []).length === 5
      && /rel="next"/.test(said.react) && /rel: "next"/.test(said.wc) && /rel="next"/.test(said.php) && /aria-current=\{selected \? "page" : undefined\}/.test(current.react) && /\$selected \? ' aria-current=/.test(current.php) && Object.values(written3('Results')).every((x) => /role(=|: )"status"/.test(x)), react + php + said.php); }

  /* ── a treegrid ── */
  { const p = await draw(['Files', { label: 'Files', open: true }]), shut = await draw(['Files', { label: 'Files' }]), row = await draw(['Files row', { open: true }]);
    // covers markup: treegrid
    ok('treegrid: a named treegrid of rows, their headers and cells named by their words', named(p.of('treegrid'), 'Files') && named(p.of('row'), 'Name Size', 'Invoices 4 KB') && named(p.of('columnheader'), 'Name', 'Size') && named(p.of('gridcell'), 'Invoices', '4 KB'), p.html);
    // covers markup: treegrid
    ok('…a row that opens says whether it is open and its level, one that does not says neither', p.of('row')[1].states.expanded === true && shut.of('row')[1].states.expanded === false && p.of('row')[0].states.expanded === undefined && p.has('[role="row"][aria-level="1"]') === 1 && row.of('row')[0].states.expanded === true && row.of('gridcell').length === 2, p.html + row.html);
    // covers markup: treegrid
    ok('…each row, header and cell can take the focus its keys move, and none is a tab stop of its own', [...p.of('row'), ...p.of('columnheader'), ...p.of('gridcell')].every((x) => x.focusable) && (p.html.match(/tabindex="-1"/g) || []).length === 6 && !/tabindex="0"/.test(p.html), p.html);
    for (const [fw, code] of Object.entries(written3('Files')))
      // covers markup: treegrid
      ok(`treegrid (${fw}): the same roles, name and states, the keys of the grid, its rows and its cells each said once`, ['treegrid', 'row', 'columnheader', 'gridcell'].every((r) => new RegExp(`role(=|: )"${r}"`).test(code)) && /aria-label/.test(code) && /aria-expanded/.test(code) && /aria-level/.test(code) && [/its kind: its keys \(Tab, PageUp/g, /row: its keys \(ArrowRight/g, /cell: its keys \(ArrowRight/g].every((x) => (code.match(x) || []).length === 1), code);
    ok('treegrid: a row placed by itself is asked for no name of its caller', !/accessible name/.test(written3('Files row').react), written3('Files row').react); }

  { const p = await draw(['Pane handle', { label: 'Files', 'aria-valuenow': '40' }]);
    // covers markup: window-splitter
    ok('window-splitter: a named separator that takes focus and holds the value its caller gives', named(p.of('separator'), 'Files') && p.of('separator')[0].focusable && p.has('[tabindex="0"][role="separator"][aria-valuenow="40"]') === 1, p.html); }

  /* ── a control its page says is a link where it has a destination ── */
  { const go = await draw(['Go button', { label: 'Orders', href: '/orders' }]), stay = await draw(['Go button', { label: 'Save' }]), off = await draw(['Go button', { label: 'Orders', href: '/orders', disabled: true }]);
    ok('a button given a destination is an <a> with its href, none of the button\'s own type or pressed state on it, and a <button> without one', named(go.of('link'), 'Orders') && go.has('a[href="/orders"]') === 1 && go.has('button, a[type], a[aria-pressed]') === 0 && named(stay.of('button'), 'Save') && stay.has('button[type="button"][aria-pressed]') === 1 && stay.has('a') === 0, [go.html, stay.html]);
    { const busy = { ...library['Go button'], props: { ...library['Go button'].props, state: { type: 'enum', role: 'interaction', values: ['rest', 'loading'], default: 'rest', figma: 'State' } } }, code = toReact(busy, busy.folder, { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library: { ...library, 'Go button': busy } });
      ok('…busy, neither element runs the click its caller gave', (code.match(/onClick/g) || []).length > 0 && /return \(\s*<a [^>]*onClick: /.test(code.replace(/\n/g, ' ')), code);
      const web = toElement(busy, busy.folder, { naming: { kind: 'element', prefix: 'ds-' }, library: { ...library, 'Go button': busy } });
      ok('…nor in a web component, which hands it on at rest to both', (web.match(/onClick: \(state === "loading"\) \? null : onClick/g) || []).length === 2, web); }
    ok('…disabled there, it drops the href and says so in its role; its look the disabled one\'s, as the button\'s', off.has('a[role="link"][aria-disabled="true"]:not([href])') === 1, off.html);
    const looks = []; for (const p of [{ href: '/x' }, { href: '/x', disabled: true }, { disabled: true }, {}]) { await draw(['Go button', p]); looks.push(await call(tab, () => { const s = getComputedStyle(document.querySelector('#stage a, #stage button')); return [s.opacity, s.display, s.textDecorationLine].join(' '); })); }
    ok('…and the sheet reaches both elements alike', looks[0] === looks[3] && looks[1] === looks[2] && looks[0] !== looks[1], looks);
    // (what disables a control is said on whichever element it is: a value ruled as its disabled, a busy one, one its row states)
    { const at = async (x, state, href) => { const p = await draw([x, { label: 'Orders', state, ...(href && { href }) }]); return [p.has('a[href="/orders"]'), p.has('a[role="link"][aria-disabled="true"]:not([href])'), p.has('[aria-disabled="true"]'), p.has('button[disabled]'), p.has('a[aria-label="Orders"]')].join(''); }, states = ['rest', 'loading', 'disabled', 'blocked'];
      const all = async (...with_) => { const out = []; for (const s of states) out.push(await at(with_[0], s, with_[1])); return out.join(' '); };
      const link = await all('Go state', '/orders'), plain = await all('Go state'), item = await all('Item state');
      ok('…a link its state disables drops its href, a busy or a blocked one says so and keeps it, and each has the name its caller gives', link === '10001 10101 01101 10101', link);
      ok('…the button and a menu item in their own disabled, or aria-disabled where busy or blocked', plain === '00000 00100 00010 00100' && item === plain, [plain, item]);
      ok('…and no element is given aria-disabled twice', ['Go state', 'Item state'].flatMap((x) => Object.values(written3(x))).every((t) => t.split('\n').every((l) => (l.replace(/^ \*.*/, '').match(/aria-disabled"?[=:]/g) || []).length < 2))); }
    const item = await draw(['Go item', { label: 'Orders', href: '/orders' }]);
    ok('…a menu item too, in the role its page keeps for it', named(item.of('menuitem'), 'Orders') && item.has('a[href="/orders"][role="menuitem"]') === 1 && item.has('button') === 0, item.html);
    const placedOnes = await draw(['Bar of links', {}]);
    ok('…placed, as its holder gives it one or not', placedOnes.has('a[href="/orders"]') === 1 && placedOnes.has('button') === 1, placedOnes.html);
    const w = written3('Go button'), item3 = written3('Go item');
    ok('…in React and a snippet the same, the button\'s disabled and type on the button alone', /if \(href\) return \(\s*<a \{\.\.\.\(rest as unknown as ComponentPropsWithRef<"a">\)\} href=\{\(disabled\) \? undefined : href\} aria-disabled=\{disabled \|\| rest\["aria-disabled"\]\} role=\{\(disabled\) \? "link" : undefined\}/.test(w.react) && /return \(\s*<button \{\.\.\.rest\} type=\{type\} disabled=\{disabled\}/.test(w.react) && /<\?php if \(\(string\) \$href !== ''\): \?>\s*<a[^\n]*<\?= !\(\$disabled\) \? ' href="'/.test(w.php) && /<button /.test(w.php) && /role="menuitem"/.test(item3.react.slice(item3.react.indexOf('<a '), item3.react.indexOf('<button '))) && !/return \(\s*<a /.test(written3('Trigger').react), w.react + w.php + item3.react); }

  /* ── what a caller or a holder gives the element of its own is what the page has (2026-12-25: the element's own was written over it) ── */
  { const given = async (name, p, host) => { await call(tab, (f, x, y) => { document.querySelector('#stage').replaceChildren(window.R[f](x, y || undefined)); return true; }, library[name].folder, p, host || null); return call(tab, () => document.querySelector('#stage').innerHTML); };
    const link = await given('Go item', { label: 'Orders', href: '/orders', role: 'treeitem' }), off = await given('Go button', { label: 'Orders', href: '/orders', disabled: true, role: 'menuitem' });
    ok('a role given a link is kept, in the role its kind writes and where a disabled one says it is a link', /<a [^>]*role="treeitem"/.test(link) && /<a [^>]*role="menuitem"/.test(off), link + off);
    const none = await given('Go item', { label: 'Orders', href: '/orders', role: null }), locked = await given('Locked entry', { 'aria-disabled': 'true' }), tied = await given('Entry combobox', { open: true, 'aria-controls': null });
    ok('one given as null leaves the element its own, and an entry its caller says is disabled is, its row saying nothing', /<a [^>]*role="menuitem"/.test(none) && /<input [^>]*aria-disabled="true"/.test(locked) && /<input [^>]*aria-controls="[^"]+"/.test(tied), none + locked + tied);
    const ticked = await call(tab, (f) => { const e = window.R[f]({ checked: true }); return e.querySelector('input').checked || e.querySelector('input').hasAttribute('checked'); }, library.Checkbox.folder);
    ok('a checked given a checkbox is kept', ticked === true, ticked);
    const held = await given('Menu', { viewLabel: 'View' }, { role: 'group', 'aria-label': 'Mine' });
    ok('…and what its holder gives a box, its role and its name', /^<[^>]*role="group"/.test(held) && /^<[^>]*aria-label="Mine"/.test(held), held); }

  /* ── inline edit: the reading form, and the editing form ── */
  { const shown = await draw(['Inline edit']);
    ok('an inline edit at rest is one button named by the words it holds', named(shown.of('button'), 'Untitled') && shown.has('button[type="button"]') === 1 && shown.of('textbox').length === 0, shown.html);
    const p = await draw(['Inline edit', { editing: true, saveLabel: 'Save', cancelLabel: 'Cancel' }]);
    // covers markup: inline-edit
    ok('inline-edit: editing, a field, a save that submits and a cancel that does not', p.of('textbox').length === 1 && named(p.of('button'), 'Save', 'Cancel') && p.has('button[type="submit"]') === 1 && p.has('button[type="button"]') === 1, p.html); }
} finally { await browser.close(); await site.close(); }
// (2026-12-25: a file read an argument its own prop had taken, and a heading's level was words, each an error to TypeScript)
await everyFileTyped(library, (c) => toReact(c, c.folder, { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library }));
// (a caller's own role, type, tab stop or state, on a control as on a box: overCallers)
{ const over = Object.entries(library).map(([name, c]) => [name, overCallers(toReact(c, c.folder, { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library }))]).filter(([, x]) => x.length);
  // (an option's role, and what goes with it, is the project's settings' to state, not its caller's)
  ok('what a caller gives a control of its own is kept wherever the control writes one', over.map(([name]) => name).join() === 'Option', over);
  const later = Object.entries(library).map(([name, c]) => [name, overElements(toElement(c, c.folder, { naming: { kind: 'element', prefix: 'ds-' }, library }))]).filter(([, x]) => x.length);
  ok('…in a web component too', later.map(([name]) => name).join() === 'Option', later);
  const twice = Object.entries(library).map(([name, c]) => [name, overSnippets(toSnippet(c, c.folder, { naming: { kind: 'class', prefix: 'ds-', part: '__' }, library }))]).filter(([, x]) => x.length);
  ok('…and in a snippet, where neither its $attrs nor its $host gives it', twice.map(([name]) => name).join() === 'Option', twice);
  // (2026-12-25: a caller's own aria-disabled, a disabled link's role and what an entry was tied to were lost, or written twice)
  const each = (name) => Object.values(rawly(name)), [react, element, snippet] = each('Menu item');
  ok('an item is announced as disabled wherever its Disabled or its caller says so, once', /aria-disabled=\{disabled \|\| rest\["aria-disabled"\]\}/.test(react) && /"aria-disabled": \(disabled\) \? 'true' : host\["aria-disabled"\] \?\? rest\["aria-disabled"\] \?\? null/.test(element) && /\(\$disabled\) \? \['aria-disabled' => true\]/.test(snippet), [react, element, snippet]);
  ok('a disabled link is a link where its caller gives it no other role', each('Link').every((t) => /role=\{rest\.role \?\? \(\(disabled\) \? "link" : undefined\)\}|role: rest\.role \?\? \(\(disabled\) \? "link" : null\)|<a[^\n]*!isset\(\$attrs\['role'\]\) && \(\$disabled\) \? ' role="'/.test(t)), each('Link'));
  ok('the list an entry opens is tied to it by its input, where its caller ties it to no other', each('Entry combobox').every((t) => /<input \{\.\.\.rest\} [^\n]*aria-controls=\{rest\["aria-controls"\] \?\? \(open \? listboxId : undefined\)\}|h\("input", \{ \.\.\.rest, [^\n]*"aria-controls": rest\["aria-controls"\] \?\? \(open \? listboxId : null\)|<input [^\n]*!isset\(\$attrs\['aria-controls'\]\) && \(\$open\)/.test(t)), each('Entry combobox'));
  // (an entry whose row gives it a state joined with its caller's: written past the one writer of aria-disabled, it erased it)
  const [r, e, p] = each('Locked entry');
  ok('an entry is announced as disabled wherever its row or its caller says so, once', /<input \{\.\.\.rest\} [^\n]*aria-disabled=\{locked \|\| rest\["aria-disabled"\]\}/.test(r) && /"aria-disabled": \(locked\) \? 'true' : rest\["aria-disabled"\] \?\? null/.test(e) && /\(\$locked\) \? \['aria-disabled' => true\]/.test(p) && /<\?= \$locked \? ' aria-disabled="true"' : '' \?>/.test(p), [r, e, p]); }
passed();
