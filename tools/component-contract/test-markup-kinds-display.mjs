#!/usr/bin/env node
// tools/component-contract/to-markup.mjs: what the markup of a component that shows something, and is no control, tells
// a browser and a screen reader, held to what its kind's page asks (knowledge/ui/components, its kb-facts block). Each is
// a contract as a project has it, its web component drawn in Chrome and read there: the element, its role and name in the
// accessibility tree, its state's attribute, what is hidden, axe. A `covers markup` tag stands only on a kind with no
// known fault against its page; an untagged case holds the part of a kind that is written right.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { toReact, toElement, toSnippet, callerNamesOf } from './to-markup.mjs';
import { HOUSE } from './to-code.mjs';
import { siteFiles } from './site.mjs';
import { serveSite } from './served.mjs';
import { a11yRead } from '../parity/ax.mjs';
import { findChrome, launch, newPage, attach, navigate, call, waitFor } from '../shared/cdp.mjs';
import { componentKinds } from '../shared/kb-facts.mjs';
import { ok, passed, flag, words, within, asOwn, overCallers, overElements, overSnippets, everyFileTyped } from './fixtures/cases.mjs';

const PROJECTS = createRequire(import.meta.url)('../snapshot/projects.cjs');
const { folderOf } = createRequire(import.meta.url)('../snapshot/store.cjs');
const CLASS = { kind: 'class', prefix: 'ds-', part: '__' };

// what the library says of its components: the native element, where it is one (audit-settings components.elements)
const elements = { 'Status indicator': 'span', 'Page header': 'header', 'Page footer': 'footer', 'Main navigation': 'nav', 'Menu button': 'button',
  'Usage meter': 'meter', 'Host button': 'button', 'Upload progress': 'progress', Divider: 'hr', 'Inline code': 'code', 'Person photo': 'img', 'List item': 'li', List: 'ul',
  'Page link': 'a', 'Own address': 'a', 'Dialog title': 'h2', Dialog: 'dialog', 'Confirm dialog': 'dialog', 'Side drawer': 'dialog', 'Text field': 'input', 'Field label': 'label', 'Close button': 'button', 'Titled dialog': 'dialog', 'Two-text dialog': 'dialog', 'Optional title dialog': 'dialog', 'Bare dialog': 'dialog', 'Undo button': 'button', 'Saved toast': 'li', 'Toast list': 'ul', Facts: 'dl', 'Labelled meter': 'meter', 'Drawn meter': 'meter', 'Labelled progress': 'progress', 'Plain box': 'div', 'Code box': 'code', 'Picked colour': 'select', 'Turning divider': 'hr', 'Code block': 'pre', Story: 'article', Alert: 'section', 'Trail of pages': 'nav', Crumb: 'a', 'Price rows': 'table', 'Price groups': 'table', 'Price notes': 'table', 'Price actions': 'table', 'Price head': 'th', 'Price team': 'th', 'Price sum': 'td', 'Price row': 'tr', 'Price sorted': 'tr', 'Price columns': 'table', 'Price stock': 'table', 'Price uneven': 'table', 'Off link': 'a' };
// (and the kind of each, as its context document's table says it: its part of the kind, its name, its states, its layers' parts)
const KINDS = componentKinds(`## Component kinds

| Set | Kind | Part | Name | States | Layers |
|---|---|---|---|---|---|
| Usage meter | meter | | | | |
| Drawn meter | meter | | | | |
| Upload progress | progress-indicator | | | | |
| Divider | divider | horizontal divider | | | |
| Turning divider | divider | horizontal divider | | Orientation=Vertical → aria-orientation=vertical | |
| Inline code | code-snippet | inline | | | |
| Code block | code-snippet | block | aria-label | | |
| Toast stack | toast | region | | | |
| Tip | tooltip | tooltip | Label | | |
| Feed | feed | feed | aria-label | | story → article |
| Story | feed | article | Title | | |
| Host button | button | | Label | | |
| Member feed | feed | feed | aria-label | | one → article |
| Alert | alert | alert | Title | | |
| Live message | alert | live alert | | | |
| Trail of pages | breadcrumbs | navigation | aria-label | | list → list; item → item; item_2 → item |
| Crumb | breadcrumbs | link | Label | Current=True → aria-current=page | |
| Off link | link | disabled link | Label | | |
| Action list | description-list | none | | | more → action |
| Confirm dialog | modal-dialog | alert dialog | | | heading → title; close → close button |
| Side drawer | drawer | drawer | | | heading → title; close → close button |
| Field | feedback-message | none | | Invalid=True → aria-invalid on input | input → control; message → feedback-message |
| Two-hint field | feedback-message | none | | | input → control; hint → feedback-message; error → feedback-message |
| Popover box | popover | popover | | | |
| Share | popover | none | | | open → trigger; panel → popover; close → close |
| Share box | popover | none | | | open → trigger; panel → popover |
| Id panel | popover | popover | | | |
| Id share | popover | none | | | open → trigger; panel → popover |
| Unnamed button | segmented-control | segment | | On=True → aria-pressed | |
| Stateless item | tree-view | item | | | |
| Page header | header | header | | | brand → identity link; account → utility action |
| Page footer | header | footer | | | links → footer navigation |
| Person photo | avatar | avatar | aria-label | | |
| Person initials | avatar | avatar | aria-label | | |
| Badge | badge | badge | | | |
| Dot badge | badge | badge | | | |
| Folding badge | badge | badge | | | |
| Status indicator | status-indicator | indicator | | | marker → marker |
| Dot status | status-indicator | indicator | | | dot → marker |
| Saved toast | toast | toast | | | undo → action; close → close |
| List | list | list | | | |
| List item | list | item | | | |
| Prices | table | table | caption | | words → caption; heads → header row group; head_row → row; plan → column header; cost → column header; body → body row group; row → row; team → row header; sum → cell |
| Price rows | table | table | aria-label | | row → row; plan → column header; body_row → row; team → row header; sum → cell |
| Price groups | table | table | caption | | words → caption; heads → header row group; head_row → row; plan → column header; body → body row group; row → row; team → row header; sum → cell |
| Price notes | table | table | aria-label | | tax_row → row; tax → cell; ship_row → row; ship → cell |
| Price actions | table | table | aria-label | | row → row; name → row header; undo → cell; mark → cell; loose_row → row |
| Price head | table | column header | | Sort=Ascending → aria-sort=ascending; Sort=Descending → aria-sort=descending; Sort=None → aria-sort=none | sort → sort button |
| Price team | table | row header | Label | | |
| Price sum | table | cell | | | |
| Price row | table | row | | | plan → column header; cost → column header |
| Price sorted | table | row | | | plan → column header; cost → column header |
| Price columns | table | table | caption | | words → caption; heads → header row group; head_row → row; plan → column header; cost → column header; body → body row group; row → row; team → row header; sum → cell |
| Price stock | table | table | aria-label | | row → row; name → cell; undo → cell; row_b → row; name_b → cell; mark_b → cell |
| Price uneven | table | table | aria-label | | row → row; name → cell; undo → cell; row_b → row; name_b → cell; mark_b → cell |
| Price scroll | table | scroll region | aria-label | | table → table |
| Offers | carousel | carousel | aria-label | | slides → slides; slide → slide; back → previous-next; next → previous-next |
| Facts | description-list | list | aria-label | | row → row; key → key; value → value; row_2 → row; key_2 → key; value_2 → value |
| Plain facts | description-list | list | aria-label | | row → row; key → key; value → value |
`);
const library = {};
const contract = (component, { props = {}, parts = {}, variants = [] }) => {
  const anatomy = { root: { kind: 'container', layout: { direction: 'row', gap: 4 } } };
  Object.entries(parts).forEach(([id, e], order) => { anatomy[id] = { parent: 'root', order, ...e }; });
  library[component] = PROJECTS.recordSettings({ contract: 1, component, folder: folderOf(component), props, anatomy, variants }, { ...HOUSE, elements, componentKinds: KINDS, textEntry: { placeholder: 'Placeholder', value: 'Value' } });
};
const text = (content) => ({ kind: 'text', content });
const placed = (component) => ({ kind: 'instance', component });
const mark = { kind: 'graphic', width: 16, height: 16, paths: [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 16 4' }], border: { color: 'Color/Icon/default', width: 2 } };
const tones = (figma) => ({ type: 'enum', values: ['info', 'error'], default: 'info', figma });
const toned = (key) => [{ when: { [key]: 'error' }, set: { 'root.background': 'Color/Background/error' } }];

contract('Badge', { props: { label: words('Label', 'Draft', 'label'), tone: tones('Tone') }, parts: { icon: mark, label: text('{label}') }, variants: toned('tone') });
contract('Status indicator', { props: { label: words('Label', 'Running', 'label'), type: tones('Type') }, parts: { marker: mark, label: text('{label}') }, variants: toned('type') });
contract('Spinner', { props: { size: { type: 'enum', values: ['sm', 'lg'], default: 'sm', figma: 'Size' } }, parts: { arc: mark }, variants: [{ when: { size: 'lg' }, set: { 'root.layout.gap': 8 } }] });
contract('Card', { props: { body: { type: 'slot', figma: 'Body' } }, parts: { body: { kind: 'slot', content: '{body}' } } });
contract('Menu button', { parts: { icon: mark } });
contract('Main navigation', { parts: { menu: placed('Menu button') } });
contract('Page header', { parts: { brand: placed('Page link'), nav: placed('Main navigation'), account: placed('Menu button') } });
contract('Page footer', { parts: { note: text('All rights reserved'), links: placed('Main navigation') } });
contract('Usage meter', {});
contract('Upload progress', {});
contract('Divider', {});
contract('Inline code', { props: { snippet: words('Snippet', 'npm ci', 'snippet') }, parts: { snippet: text('{snippet}') } });
contract('Person photo', {});
contract('List item', { parts: { label: text('Oslo') } });
contract('List', { parts: { one: placed('List item'), two: placed('List item') } });

contract('Undo button', { props: { label: words('Label', 'Undo', 'label') }, parts: { label: text('{label}') } });
contract('Page link', { props: { label: words('Label', 'Home', 'label') }, parts: { label: text('{label}') } });
contract('Toast list', { parts: { saved: placed('Saved toast') } });
contract('Trail', { parts: { first: placed('Page link'), last: placed('Page link') } });
contract('Own address', { props: { href: words('href', '/orders', 'label') }, parts: { label: text('{href}') } });
library['Own address'].code = { from: 'code', story: 's' };
contract('Address holder', { parts: { first: { ...placed('Own address'), with: { href: '/mine' } } } });
contract('Trail bar', { parts: { trail: placed('Trail') } });
contract('Dialog title', { props: { label: words('Label', 'Delete file', 'label') }, parts: { label: text('{label}') } });
contract('Dialog', { parts: { note: text('It cannot be undone'), title: placed('Dialog title') } });
// (a title its row names, a text and a placed heading, beside other words; a field and its message, and one with two)
contract('Close button', { parts: { icon: mark } });
contract('Confirm dialog', { parts: { note: text('It cannot be undone'), heading: text('Delete file'), close: placed('Close button') } });
contract('Side drawer', { parts: { note: text('Two in stock'), heading: placed('Dialog title'), close: placed('Close button') } });
contract('Text field', { props: { placeholder: words('Placeholder', 'Name', 'placeholder'), value: words('Value', 'Ada', 'value'), filled: { type: 'boolean', default: false, figma: 'Filled' } }, parts: { placeholder: text('{placeholder}') }, variants: [{ when: { filled: true }, add: { value: { parent: 'root', order: 0, ...text('{value}') } }, remove: ['placeholder'] }] });
contract('Field label', { props: { label: words('Label', 'Email', 'label') }, parts: { label: text('{label}') } });
const invalid = { props: { invalid: { type: 'boolean', default: false, figma: 'Invalid' } } };
contract('Field', { ...invalid, parts: { label: placed('Field label'), input: placed('Text field') }, variants: [{ when: { invalid: true }, add: { message: { parent: 'root', order: 2, ...text('Enter an email') } } }] });
contract('Two-hint field', { parts: { label: placed('Field label'), input: placed('Text field'), hint: text('Your work address'), error: text('Enter an email') } });
contract('Titled dialog', { parts: { title: text('Rename'), icon: mark } });
contract('Two-text dialog', { parts: { note: text('It cannot be undone'), title: text('Delete file') } });
contract('Optional title dialog', { props: { titled: { type: 'boolean', default: false, figma: 'Titled' } }, parts: { icon: mark }, variants: [{ when: { titled: true }, add: { title: { parent: 'root', order: 0, ...text('Rename') } } }] });
contract('Bare dialog', { parts: { icon: mark } });
contract('Drawn meter', { parts: { track: { kind: 'container', width: 200, height: 8, background: 'Color/Background/track' }, bar: { parent: 'track', order: 0, kind: 'container', width: 40, height: 8, background: 'Color/Background/bar' } } });
contract('Labelled meter', { parts: { label: text('Storage') } });
contract('Labelled progress', { parts: { label: text('Uploading') } });
contract('Picked colour', { parts: { value: text('Red') } });
contract('Turning divider', { props: { orientation: { type: 'enum', values: ['horizontal', 'vertical'], default: 'horizontal', figma: 'Orientation' } } });
contract('Code block', { parts: { code: text('npm ci') } });
contract('Toast stack', { parts: { note: text('Saved') } });
contract('Tip', { props: { label: words('Label', 'Copies the link', 'label') }, parts: { label: text('{label}') } });
contract('Story', { props: { title: words('Title', 'A new lamp', 'title') }, parts: { title: text('{title}'), body: text('Oak') } });
contract('Feed', { parts: { story: placed('Story') } });
contract('Host button', { props: { label: words('Label', 'Send', 'label'), hostState: { type: 'enum', figma: 'Host state', role: 'interaction', values: ['rest', 'loading'], figmaValues: ['Rest', 'Loading'], default: 'rest' }, href: words('Href', '', 'label') }, parts: { label: text('{label}') } });
delete library['Host button'].props.href.sets;
// (a part whose own props code names as attributes are)
contract('Member card', { props: { role: words('Role', 'Admin', 'role'), id: words('Id', 'M-12', 'id') }, parts: { role: text('{role}'), id: text('{id}') } });
library['Member card'].code = { from: 'code', story: 's' };
contract('Member feed', { parts: { one: placed('Member card') } });
contract('Alert', { props: { title: words('Title', 'Card declined', 'title') }, parts: { icon: mark, title: text('{title}'), body: text('Use another') } });
contract('Live message', { parts: { note: text('Saved') } });
contract('Crumb', { props: { label: words('Label', 'Home', 'label'), current: { type: 'boolean', default: false, figma: 'Current' } }, parts: { label: text('{label}') } });
contract('Trail of pages', { parts: { list: { kind: 'container' }, item: within('list', 0, { kind: 'container' }), item_2: within('list', 1, { kind: 'container' }), crumb: within('item', 0, placed('Crumb')), crumb_2: within('item_2', 0, { ...placed('Crumb'), with: { Label: 'Lamps', Current: 'True' } }) } });
contract('Off link', { props: { label: words('Label', 'Home', 'label') }, parts: { label: text('{label}') } });
contract('Action list', { parts: { more: placed('Page link') } });
contract('Popover box', { parts: { note: text('Share') } });
contract('Share', { parts: { open: placed('Undo button'), panel: { kind: 'container', layout: { direction: 'column', gap: 4 } }, words: within('panel', 0, text('Copy the link')), close: within('panel', 1, placed('Close button')) } });
contract('Share box', { parts: { open: placed('Undo button'), panel: placed('Popover box') } });
contract('Id panel', { props: { id: words('Id', 'M-12', 'id') }, parts: { id: text('{id}') } });
library['Id panel'].code = { from: 'code', story: 's' };
contract('Id share', { parts: { open: placed('Undo button'), panel: placed('Id panel') } });
contract('Unnamed button', { props: { on: { type: 'boolean', default: false, figma: 'On' } }, parts: { icon: mark } });
contract('Stateless item', { parts: { label: text('File') } });
contract('Person initials', { parts: { letters: text('AR') } });
contract('Dot badge', { props: { tone: tones('Tone') }, parts: { dot: mark }, variants: toned('tone') });
contract('Folding badge', { props: { compact: { type: 'boolean', default: false, figma: 'Compact' } }, parts: { dot: mark }, variants: [{ when: { compact: false }, add: { label: { parent: 'root', order: 1, ...text('Draft') } } }] });
contract('Dot status', { props: { type: tones('Type') }, parts: { dot: mark }, variants: toned('type') });
contract('Saved toast', { parts: { note: text('File saved'), undo: placed('Undo button'), close: placed('Close button') } });
contract('Offers', { parts: { back: placed('Close button'), next: placed('Close button'), slides: { kind: 'container' }, slide: within('slides', 0, { kind: 'container' }), words: within('slide', 0, text('Oak lamps')) } });
const pairs = { row: { kind: 'container' }, key: within('row', 0, text('Status')), value: within('row', 1, text('Running')) };
contract('Facts', { parts: { ...pairs, row_2: { kind: 'container' }, key_2: within('row_2', 0, text('Address')), value_2: within('row_2', 1, text('10.0.4.12')) } });
contract('Plain facts', { parts: pairs });
const holds = (parent, order) => within(parent, order, { kind: 'container' });
contract('Prices', { parts: { words: text('Plans and prices'), heads: { kind: 'container' }, head_row: holds('heads', 0), plan: holds('head_row', 0), plan_words: within('plan', 0, text('Plan')), cost: holds('head_row', 1), cost_words: within('cost', 0, text('Cost')), body: { kind: 'container' }, row: holds('body', 0), team: holds('row', 0), team_words: within('team', 0, text('Team')), sum: holds('row', 1), sum_words: within('sum', 0, text('12')) } });
contract('Price head', { props: { sort: { type: 'enum', values: ['none', 'ascending', 'descending'], figmaValues: ['None', 'Ascending', 'Descending'], default: 'none', figma: 'Sort' } }, parts: { sort: placed('Undo button') } });
contract('Price team', { props: { label: words('Label', 'Team', 'label') }, parts: { label: text('{label}') } });
contract('Price sum', { props: { label: words('Label', '12', 'label') }, parts: { label: text('{label}') } });
contract('Price row', { parts: { plan: placed('Price head'), cost: placed('Price head') } });
contract('Price sorted', { parts: { plan: { ...placed('Price head'), with: { Sort: 'Descending' } }, cost: placed('Price head') } });
contract('Price rows', { parts: { row: { kind: 'container' }, plan: holds('row', 0), plan_words: within('plan', 0, text('Plan')), body_row: { kind: 'container' }, team: within('body_row', 0, placed('Price team')), sum: within('body_row', 1, placed('Price sum')) } });
contract('Price groups', { parts: { words: text('Plans and prices'), heads: { kind: 'container' }, head_row: holds('heads', 0), plan: holds('head_row', 0), plan_words: within('plan', 0, text('Plan')), body: { kind: 'container' }, row: holds('body', 0), team: holds('row', 0), team_words: within('team', 0, text('Team')), sum: holds('row', 1), sum_words: within('sum', 0, text('12')) } });
// (a row laid out in flex, its cells a frame, a button that fills what is left and a badge of its own size; a row holding a box that is no part)
const across = { kind: 'container', layout: { direction: 'row', gap: 8 }, width: 300 };
const noteRow = (k, when) => ({ when, add: { [`${k}_row`]: { ...across, parent: 'root', order: 0 }, [k]: holds(`${k}_row`, 0), [`${k}_words`]: within(k, 0, text('Note')) } });
contract('Price notes', { props: { taxed: flag('Taxed'), shipped: flag('Shipped') }, parts: {}, variants: [noteRow('tax', { taxed: true }), noteRow('ship', { shipped: true })] });
contract('Price actions', { parts: { row: across, name: { ...holds('row', 0), width: 100 }, name_words: within('name', 0, text('Team')), undo: within('row', 1, { ...placed('Undo button'), width: 'fill' }), mark: within('row', 2, placed('Badge')), loose_row: { ...across, order: 1 }, loose: holds('loose_row', 0), loose_words: within('loose', 0, text('Note')) } });
// (a table whose columns are as wide as what they hold: one of them beside one that fills, in groups; and two, one a placed component's, in rows of its own)
const down = (parent, order, gap = 0) => within(parent, order, { kind: 'container', layout: { direction: 'column', gap }, width: 'fill' }), along = (parent, order, gap = 12) => within(parent, order, { kind: 'container', layout: { direction: 'row', gap }, width: 'fill' });
const cell = (parent, order, width) => within(parent, order, { kind: 'container', layout: { direction: 'row', gap: 0 }, width });
contract('Price columns', { parts: { words: text('Plans and prices'), heads: down('root', 1), head_row: along('heads', 0), plan: cell('head_row', 0, 'hug'), plan_words: within('plan', 0, text('Plan')), cost: cell('head_row', 1, 'fill'), cost_words: within('cost', 0, text('Cost')), body: down('root', 2), row: along('body', 0), team: cell('row', 0, 'hug'), team_words: within('team', 0, text('A much longer team name')), sum: cell('row', 1, 'fill'), sum_words: within('sum', 0, text('12')) } });
Object.assign(library['Price columns'].anatomy.root, { layout: { direction: 'column', gap: 6 }, width: 400 });
const stock = (second) => ({ row: { ...along('root', 0), width: 'hug' }, name: cell('row', 0, 'hug'), name_words: within('name', 0, text('Oak')), undo: within('row', 1, placed('Undo button')), row_b: { ...along('root', 1), width: 'hug' }, name_b: cell('row_b', 0, second), name_b_words: within('name_b', 0, text('Walnut and brass')), mark_b: within('row_b', 1, placed('Badge')) });
contract('Price stock', { parts: stock('hug') });
contract('Price uneven', { parts: stock(90) });
for (const x of ['Price stock', 'Price uneven']) library[x].anatomy.root.layout = { direction: 'column', gap: 6 };
contract('Price scroll', { parts: { table: placed('Prices') } });
// a slot with nothing drawn in it, and one the design fills
contract('Roomy box', { props: { extra: { type: 'slot', figma: 'Extra' } }, parts: { extra: { kind: 'slot', content: '{extra}', layout: { direction: 'row' }, width: 'fill', height: 'hug', padding: { top: 0, end: 8, bottom: 0, start: 8 } } } });
// (padded as derive writes a frame's padding, in its layout; filling a column only a variant makes of its parent)
contract('Padded box', { props: { extra: { type: 'slot', figma: 'Extra' } }, parts: { extra: { kind: 'slot', content: '{extra}', layout: { direction: 'column', padding: { top: 16, end: 0, bottom: 16, start: 0 } }, width: 'hug', height: 'hug' } } });
contract('Turned box', { props: { extra: { type: 'slot', figma: 'Extra' }, tall: { type: 'boolean', figma: 'Tall', default: false } }, parts: { extra: { kind: 'slot', content: '{extra}', height: 'fill', width: 'hug' } } });
Object.assign(library['Turned box'], { variants: [{ when: { tall: true }, set: { 'root.layout.direction': 'column' } }] }); library['Turned box'].anatomy.root.layout = { direction: 'row' };
contract('Open box', { props: { extra: { type: 'slot', figma: 'Extra' } }, parts: { extra: { kind: 'slot', content: '{extra}' } } });
contract('Filled box', { props: { extra: { type: 'slot', figma: 'Extra' } }, parts: { extra: { kind: 'slot', content: '{extra}' }, 'extra/sample': within('extra', 0, text('Sample')) } });
for (const x of ['Plain box', 'Code box']) contract(x, { parts: { icon: mark } });

// what a component's React file returns: the drawing, never the types or the notes over it
const reactFile = (name) => toReact(library[name], folderOf(name), { naming: CLASS, library });
const inReact = (name) => { const r = asOwn(reactFile(name)); return r.slice(r.indexOf('  return (')).replace(/\s+/g, ' '); };
const phpFile = (name) => toSnippet(library[name], folderOf(name), { naming: { kind: 'element', prefix: 'ds-' }, library });
const phpOf = (name) => asOwn(phpFile(name)).replace(/\/\*[\s\S]*?\*\//g, '');

/* ── what the kind the project states asks, as each framework writes it ── */
const elementFile = (name) => toElement(library[name], folderOf(name), { naming: { kind: 'element', prefix: 'ds-' }, library }), element = (name) => asOwn(elementFile(name));
const everywhere = (name, react, wc, php) => react.test(inReact(name)) && wc.test(element(name)) && php.test(phpOf(name));
ok('a divider\'s orientation is its aria-orientation where the row\'s States give it, and none where they do not hold',
  everywhere('Turning divider', /<hr [^>]*aria-orientation=\{orientation === "vertical" \? "vertical" : undefined\}/, /"aria-orientation": orientation === "vertical" \? "vertical" : null/, /\$orientation === 'vertical' \? ' aria-orientation=/), inReact('Turning divider') + element('Turning divider') + phpOf('Turning divider'));
// covers markup: code-snippet
ok('a code block is a named region in the tab order, as it may scroll', everywhere('Code block', /<pre [^>]*role="region" tabIndex=\{0\} aria-label=\{label \?\? /, /h\("pre", \{ \.\.\.rest, role: "region", tabindex: "0", "aria-label": label/, /<pre role="region" tabindex="0"<\?= \$label/), inReact('Code block') + element('Code block') + phpOf('Code block'));
ok('a toast\'s region is a status', everywhere('Toast stack', /role="status"/, /role: "status"/, /<ds-toast-stack role="status"/), inReact('Toast stack'));
// covers markup: tooltip
ok('a tip is a tooltip, named by its own words, in no tab order, the id its trigger names its caller\'s', everywhere('Tip', /<span \{\.\.\.rest\}[^>]*role="tooltip"/, /\.\.\.rest, \.\.\.host, role: "tooltip"/, /<ds-tip role="tooltip"/) && !/aria-label|tabIndex/.test(inReact('Tip')), inReact('Tip'));
// covers markup: feed
ok('a feed is a feed its caller names, of articles each named by its title and focusable', everywhere('Feed', /role="feed" aria-label=\{label/, /role: "feed", "aria-label": label/, /<ds-feed role="feed"/)
  && everywhere('Story', /<article [^>]*tabIndex=\{0\} aria-labelledby=\{[^}]*titleId[^}]*\}.*id=\{titleId\}/, /h\("article", \{ \.\.\.rest, tabindex: "0", "aria-labelledby": [^}]*titleId/, /<article tabindex="0"[^\n]*? aria-labelledby=/), inReact('Feed') + inReact('Story'));
// covers markup: alert
ok('an alert is a section named by its title, its icon hidden, and a live one an alert', everywhere('Alert', /<section [^>]*role="region" aria-labelledby=\{[^}]*titleId[^}]*\}.*aria-hidden="true".*id=\{titleId\}/, /h\("section", \{ \.\.\.rest, role: "region", "aria-labelledby": [^}]*titleId/, /<section role="region"[^\n]*? aria-labelledby=/) && everywhere('Live message', /role="alert"/, /role: "alert"/, /<ds-live-message role="alert"/), inReact('Alert') + inReact('Live message'));
// covers markup: breadcrumbs
ok('breadcrumbs are a named navigation holding a list of items, the current link aria-current="page" and no other', everywhere('Trail of pages', /<nav [^>]*aria-label=\{label.*role="list".*role="listitem".*role="listitem"/, /role: "list".*role: "listitem"/s, /role="list".*role="listitem"/s)
  && everywhere('Crumb', /aria-current=\{current \? "page" : undefined\}/, /"aria-current": current \? "page" : null/, /\$current \? ' aria-current=/) && /current /.test(inReact('Trail of pages')), inReact('Trail of pages') + inReact('Crumb'));
// (report 2970a9aa: red while the role was written on every <a> its kind's page calls a link)
const saysLink = (name) => [inReact(name), element(name), phpOf(name)].map((s) => /role(=|: |' => )["']link["']/.test(s));
ok('a link takes its role from its href, on its own element and where it is placed, so none is written; one its page says has no href is told it is one', ['Crumb', 'Action list'].every((x) => saysLink(x).every((y) => !y)) && saysLink('Off link').every(Boolean), JSON.stringify(['Crumb', 'Action list', 'Off link'].map(saysLink)));
ok('…and a snippet, which hands a placed link no destination, says so, one line for each, and none where it places none', (phpFile('Page header').match(/frontend-build: Brand: where it leads, its href/g) || []).length === 1 && /frontend-build: More: where it leads, its href/.test(phpFile('Action list')) && !/where it leads/.test(phpFile('Crumb')), phpFile('Page header') + phpFile('Action list'));
ok('what no role can give is said and not written: a button no setting names, an item whose States give no selection', !/role=|aria-pressed/.test(inReact('Unnamed button')) && /a button is a <button>, whose focus and keys no role gives a box/.test(reactFile('Unnamed button'))
  && !/role=/.test(inReact('Stateless item')) && /role treeitem requires aria-selected/.test(reactFile('Stateless item')), reactFile('Unnamed button') + reactFile('Stateless item'));
ok('a popover\'s box, whose page states no role, is given none', !/role=/.test(inReact('Popover box')) && /popover states no role/.test(reactFile('Popover box')), reactFile('Popover box'));
const unsaidKind = { ...library['Page link'] };
PROJECTS.recordSettings(unsaidKind, { ...HOUSE, elements });
const bare0 = toReact(unsaidKind, 'page-link', { naming: CLASS, library: {} }), none0 = toReact(PROJECTS.recordSettings({ ...library['Page link'] }, { ...HOUSE, elements, componentKinds: { 'Page link': { kind: 'none', part: null, name: null, states: [] } } }), 'page-link', { naming: CLASS, library: {} });
ok('a component with no row is written as one the row says is of no kind, but for the one gap that says so', bare0.replace(' * frontend-build: its kind: no Component kinds row for Page link\n', '') === none0 && bare0 !== none0, bare0 + none0);

/* ── a table, its rows and cells ── */
// covers markup: table
ok('a table named by its caption, its groups, rows, headers and cells each in the role its page gives', everywhere('Prices', /role="table" aria-labelledby=\{titleId\}.*role="caption" id=\{titleId\}.*role="rowgroup".*role="row".*role="columnheader".*role="columnheader".*role="rowgroup".*role="row".*role="rowheader".*role="cell"/,
  /role: "table", "aria-labelledby": titleId.*role: "caption", id: titleId.*role: "columnheader".*role: "rowheader".*role: "cell"/s, /role="table" aria-labelledby="[^>]*>.*role="caption" id=.*role="columnheader".*role="rowheader".*role="cell"/s), inReact('Prices') + element('Prices') + phpOf('Prices'));
// covers markup: table
ok('…a header cell is a <th> of its scope, its sort the prop\'s, and a cell a <td>; in an element of its own, which HTML allows in no <tr>, a plain box its row writes the cell round', everywhere('Price head', /<th [^>]*aria-sort=\{sort === "ascending" \? "ascending" : .*\} scope="col"/, /h\("div", \{ \.\.\.rest \}/, /<div<\?= \$restAttrs/)
  && everywhere('Price team', /<th [^>]*scope="row"/, /h\("div", \{ \.\.\.rest \}/, /<div<\?= \$restAttrs/) && everywhere('Price sum', /<td /, /h\("div"/, /<div<\?= \$restAttrs/) && everywhere('Price row', /<tr /, /h\("tr"/, /<tr[ >]/), inReact('Price head') + element('Price head') + phpOf('Price head') + phpOf('Price team'));
// covers markup: table
ok('…what stands in a row is read as part of it: a row, and a header named by the sort button in it, ask their caller for no name; the table and its scroll region do', ['Price row', 'Price head', 'Price team', 'Price sum'].every((x) => !callerNamesOf(library[x], library).length) && ['Price rows', 'Price scroll'].every((x) => callerNamesOf(library[x], library).map((y) => y.name).join() === 'label'), JSON.stringify(['Price row', 'Price head', 'Price team', 'Price sum', 'Price rows', 'Price scroll'].map((x) => [x, callerNamesOf(library[x], library)])));
// covers markup: table
ok('…a layer its row names a header or a cell is a <th> or <td> of its <tr>, at any depth, its role written as the sheet lays it out', everywhere('Price rows', /<tr [^>]*role="row"[^>]*> <th [^>]*role="columnheader" scope="col"/, /h\("tr", \{[^}]*role: "row"[^}]*\},\s*h\("th", \{[^}]*role: "columnheader", scope: "col"/, /<tr [^>]*role="row"[^>]*>\s*<th [^>]*role="columnheader" scope="col"/)
  && everywhere('Price groups', /<caption .*<thead [^>]*role="rowgroup".*<tr .*<th [^>]*scope="col".*<\/thead> <tbody .*<tr .*<th [^>]*scope="row".*<td [^>]*role="cell"/, /h\("thead".*h\("tr".*h\("th".*h\("tbody".*h\("tr".*h\("th".*h\("td"/s, /<thead .*<tr .*<th .*<tbody .*<tr .*<th .*<td /s), inReact('Price rows') + inReact('Price groups') + element('Price groups') + phpOf('Price groups'));
// covers markup: table
ok('…a component placed as a cell that is none itself stands in one, and one that is a cell is not put in another', everywhere('Price actions', /<td data-part-cell="undo" role="cell"> <UndoButton .*<td data-part-cell="mark" role="cell"> <Badge /, /h\("td", \{ "data-part-cell": "undo", role: "cell" \}.*h\("td", \{ "data-part-cell": "mark"/s, /<td data-part-cell="undo" role="cell">.*<td data-part-cell="mark"/s) && !/data-part-cell/.test(inReact('Price rows') + inReact('Price row')), inReact('Price actions') + element('Price actions') + phpOf('Price actions'));
ok('…a box that is no part in a <tr> is said', [reactFile, element, phpFile].every((f) => /Loose: drawn as a <span>, which HTML does not allow in <tr>/.test(f('Price actions')) && !/(Plan|Undo|Mark): drawn as/.test(f('Price actions') + f('Price rows'))), reactFile('Price actions'));
// (2026-12-24: a custom element between a <tr> and its <td> is moved out of the table by a page's parser)
ok('…a cell drawn in an element of its own stands in the <th> or <td> its row writes, in the role, scope and sort its own kind gives it, as its caller sorts it; nothing said of it', [element, phpFile].every((f) => !/its <tr> holds each component/.test(f('Price rows') + f('Price row')))
  && /h\("th", \{ "data-part-cell": "team", role: "rowheader", scope: "row" \},\s*placed\(parts\["team"\], renderPriceTeam.*h\("td", \{ "data-part-cell": "sum", role: "cell" \},\s*placed\(parts\["sum"\]/s.test(element('Price rows')) && /<th data-part-cell="team" role="rowheader" scope="row">\s*<\?php snippet\('ds\/price-team'.*<td data-part-cell="sum" role="cell">\s*<\?php snippet\('ds\/price-sum'/s.test(phpOf('Price rows'))
  && /"data-part-cell": "plan", role: "columnheader", "aria-sort": \(parts\["plan"\]\?\.props\?\.sort \?\? "none"\) === "ascending" \? "ascending"/.test(element('Price row')) && /<th data-part-cell="plan" role="columnheader" aria-sort="descending" scope="col">.*<th data-part-cell="cost" role="columnheader" aria-sort="none" scope="col">/s.test(phpOf('Price sorted')), element('Price rows') + phpOf('Price rows') + element('Price row') + phpOf('Price sorted'));
// (2026-12-24: the page read had a <tbody> the file written had not)
ok('…rows straight in a table stand in the row group a page\'s parser would put round them, written in all three: header rows in a <thead>, the rest in one <tbody>, and none round rows the design groups itself', everywhere('Price rows', /<thead data-part-rows role="rowgroup"> <tr .*<\/thead> <tbody data-part-rows role="rowgroup"> <tr /, /h\("thead", \{ "data-part-rows": true, role: "rowgroup" \},\s*h\("tr".*h\("tbody", \{ "data-part-rows": true, role: "rowgroup" \},\s*h\("tr"/s, /<thead data-part-rows="true" role="rowgroup">\s*<tr .*<\/thead>\s*<tbody data-part-rows="true" role="rowgroup">\s*<tr /s)
  && everywhere('Price actions', /<table [^>]*> <tbody data-part-rows role="rowgroup"> <tr .*<\/tr> <tr .*<\/tr> <\/tbody> <\/table>/, /h\("tbody", \{ "data-part-rows"/, /<tbody data-part-rows/) && ![reactFile, element, phpFile].some((f) => /straight in the <table>/.test(f('Price rows')) || /data-part-rows/.test(f('Price groups'))), inReact('Price rows') + inReact('Price actions') + phpOf('Price rows'));
// (2026-12-25: the track and the bar a design draws in a meter were written where no browser draws them, unsaid)
ok('a track and a bar drawn inside a <meter>, which shows the browser\'s own, are said; one that draws nothing else says nothing', [reactFile, element, phpFile].every((f) => /Track, Bar: a browser draws a <meter> as its own bar/.test(f('Drawn meter')) && ![f('Labelled meter'), f('Usage meter')].some((x) => /as its own bar/.test(x))), reactFile('Drawn meter'));
// (2026-12-25: a table whose rows are all drawn only sometimes was left an empty row group)
ok('…and a row group whose every row is drawn only sometimes is written only where one of them is', everywhere('Price notes', /\{\(\(taxed\) \|\| \(shipped\)\) && \(? ?<tbody /, /\(taxed\) \|\| \(shipped\)[^]*h\("tbody"/, /if \(\(\$taxed\) \|\| \(\$shipped\)\)[^]*<tbody /), reactFile('Price notes') + element('Price notes') + phpFile('Price notes'));
{ const { takesName } = await import('./to-markup-props.mjs');
  ok('an element with no role of its own is named where HTML lets it be, a <summary> among them, never one it prohibits a name on', ['summary', 'iframe', 'button', 'nav'].every(takesName) && !['label', 'legend', 'figcaption', 'div', 'p', 'code'].some(takesName)); }
await everyFileTyped(library, (c) => reactFile(c.component));
// (2026-12-25: a prop with "host" in its name was read as the holder's attributes, which a React file has none of, and it threw)
ok('whose attributes a file reads is said where they are spread, never read from a prop\'s name', /hostState === "loading" \? undefined : onClick \} as unknown/.test(reactFile('Host button')) && !/\bhost[.[]/.test(reactFile('Host button')), reactFile('Host button'));
// (2026-12-25: which attributes give way was a typed list, and a cell's scope was not in it: its caller's was dropped)
ok('any attribute HTML names gives way to the caller\'s, one of no list too', /scope=\{rest\.scope \?\? "col"\}/.test(reactFile('Price head')), reactFile('Price head'));
// (2026-12-25: a box whose own prop is an id was still written as a popover, with no button naming it: shut for good)
ok('a box no button can name is no popover, and stands open, said', [reactFile, elementFile, phpFile].every((f) => { const s = f('Id share'), body = s.replace(/^ \* .*$/gm, ''); return !/popover/i.test(body) && /Id panel has a prop of its own named as what ties a popover to its button/.test(s); }), reactFile('Id share') + phpFile('Id share'));
// (2026-12-25: the role an article is given went into a card's own Role, which then read "article" for "Admin")
ok('a part\'s role is never written into its own prop of that name, and is said', [reactFile, elementFile, phpFile].every((f) => { const s = f('Member feed'), body = s.replace(/^\/\*[^]*?\*\//, ''); return !/["'>]article["'<]/.test(body) && /role is a prop of Member card's own in code/.test(s); }), reactFile('Member feed') + phpFile('Member feed'));
// (2026-12-25: a role, a name, a tab stop and a state the element is given of itself were written over its caller's, unsaid)
{ const over = Object.keys(library).map((name) => [name, overCallers(reactFile(name))]).filter(([, x]) => x.length);
  ok('what a caller gives its element of its own, a role, a name, a tab stop or a state, is kept wherever the element writes one', !over.length && overCallers('<p {...rest} role="alert">').length === 1 && overCallers('<p role="alert" {...rest}>').length === 1, over);
  const later = Object.keys(library).map((name) => [name, overElements(elementFile(name))]).filter(([, x]) => x.length);
  ok('…in a web component too', !later.length && overElements('h("p", { ...rest, "data-part": "x", role: "alert" })').length === 1 && overElements('h("p", { role: "alert", ...rest })').length === 1, later);
  const twice = Object.keys(library).map((name) => [name, overSnippets(phpFile(name))]).filter(([, x]) => x.length);
  ok('…and in a snippet it is written only where neither its $attrs nor its $host gives it, its own condition in brackets', !twice.length && overSnippets(`<p role="alert"<?= $restAttrs ?>>`).length === 1 && overSnippets(`<p<?= !isset($attrs['role']) && $a || $b ? ' role="x"' : '' ?><?= $restAttrs ?>>`).length === 1
    && phpFile('Live message').includes("!isset($attrs['role']) && !isset($host['role'])") && phpFile('Titled dialog').includes("!isset($attrs['aria-labelledby'])") && phpFile('Titled dialog').includes("!isset($attrs['aria-label'])"), twice);
  ok('…a title naming it only where no other name is given', /\{\.\.\.rest\} [^\n]*aria-labelledby=\{rest\["aria-labelledby"\] \?\? \(rest\["aria-label"\] == null \? titleId : undefined\)\}/.test(reactFile('Titled dialog')) && /rest\["aria-label"\] == null/.test(elementFile('Titled dialog')), reactFile('Titled dialog') + elementFile('Titled dialog')); }
/* ── a slot given nothing ── */
const some = /\[extra\]\.flat\(Infinity\)\.some\(\(x\) => x != null && x !== true && x !== false && x !== ""\)/;
ok('…one the design gives room or paint is drawn empty, as the design draws it', ['Roomy box', 'Padded box', 'Turned box'].every((x) => !some.test(inReact(x) + element(x)) && !/\(string\) \$slots->extra/.test(phpOf(x))), ['Roomy box', 'Padded box', 'Turned box'].map(inReact).join('\n'));
ok('a slot given nothing, with no sample in the design, draws no box; one with a sample draws it', everywhere('Open box', some, some, /if \(\(string\) \$slots->extra\(\) !== ''\)/) && !some.test(inReact('Filled box') + element('Filled box')) && !/\(string\) \$slots->extra/.test(phpOf('Filled box')) && /Sample/.test(inReact('Filled box')), inReact('Open box') + element('Open box') + phpOf('Open box') + inReact('Filled box'));

if (!fs.existsSync(findChrome())) ok('Chrome is here to draw the web components in (none found: install Chrome, the one browser these tests use)', false);
else {
  const site = await serveSite(siteFiles(library)), browser = await launch({});
  try {
    const tab = await attach(await newPage(browser.endpoint));
    await navigate(tab, `${site.url}index.html`);
    await waitFor(tab, '!!window.ready');
    // (outside the page's <main>, where a header is no banner)
    await tab.evaluate('document.body.insertAdjacentHTML("beforeend", "<div id=drawn></div>")');
    // a component drawn with these props, its caller's own nodes in its body slot (`given`, as HTML): its elements, and what
    // the browser tells a reader of them
    const draw = async (name, props = {}, given = '', placed = {}) => {
      const dom = await call(tab, (folder, own, html, parts) => {
        const at = document.getElementById('drawn'), t = document.createElement('template');
        t.innerHTML = html;
        at.replaceChildren(window.R[folder](html ? { ...own, body: [...t.content.childNodes] } : own, undefined, parts));
        const attrs = (e) => Object.fromEntries([...e.attributes].map((a) => [a.name, a.value]));
        const all = [...at.querySelectorAll('*')], hidden = (e) => !!e.closest('[aria-hidden="true"]');
        const walk = document.createTreeWalker(at, NodeFilter.SHOW_TEXT), told = [];
        while (walk.nextNode()) if (!hidden(walk.currentNode.parentElement)) told.push(walk.currentNode.data.trim());
        return { tags: all.map((e) => e.localName), host: attrs(all[0]), inner: all[1] ? attrs(all[1]) : {}, roles: all.filter((e) => e.hasAttribute('role')).length,
          drawings: all.filter((e) => e.localName === 'svg').map(hidden), told: told.filter(Boolean).join(' '), html: at.innerHTML };
      }, folderOf(name), props, given, placed);
      const read = await a11yRead(tab, '#drawn');
      if (read.unread) throw new Error(read.unread);
      return { ...dom, tree: read.nodes.map((x) => `${x.role}:${x.name}`), stops: read.tab.length, axe: read.axe.map((v) => v.id) };
    };

    /* ── words with a drawing beside them, or a drawing alone: no role, no name, no tab stop, the drawing hidden ── */
    const quiet = (d) => !d.roles && !d.tree.length && !d.stops && !d.axe.length && !/aria-label/.test(d.html);
    const empties = [];
    for (const extra of [null, false, true, '', [], [null, ''], [[]], 'Hi', 0, ['Hi'], [null, 'Hi']]) empties.push([JSON.stringify(extra), /data-slot/.test((await draw('Open box', { extra })).html)]);
    ok('a slot given nothing in any shape, a list of none among them, draws no box, and one given something draws it', empties.every(([, drew], i) => drew === i > 6), empties);

    /* ── a native table ── */
    const groups = await draw('Price groups', { label: 'Plans' }), acts = await draw('Price actions', { label: 'Plans' });
    // covers markup: table
    ok('a native table is told as one: its caption names it, its rows, headers and cells in it', groups.tree.includes('table:Plans and prices') && ['row', 'columnheader', 'rowheader', 'cell'].every((r) => groups.tree.some((x) => x.startsWith(`${r}:`))) && !groups.axe.length, groups);
    ok('…and one laid out as its frames are, a button and a badge in cells of their own', ['row', 'rowheader', 'cell', 'button'].every((r) => acts.tree.some((x) => x.startsWith(`${r}:`))), acts);
    const cells = await call(tab, () => Object.fromEntries([...document.querySelectorAll('#drawn [data-part-cell]')].map((x) => [x.dataset.partCell, [x.localName, Math.round(x.getBoundingClientRect().width), Math.round((x.querySelector('button') || x).getBoundingClientRect().width), Math.round(x.closest('tr').getBoundingClientRect().width)]])));
    ok('…each cell the item its row lays out, the component filling it: the button takes what is left of the row', cells.undo && cells.undo[0] === "td" && cells.undo[1] > 100 && cells.undo[1] === cells.undo[2] && cells.undo[3] === 300, cells);

    // (2026-12-24: each row was a flex row of its own, so a column as wide as its words began and ended where each row's words did)
    const columnsOf = async (name, props) => { await draw(name, props); return call(tab, () => [...document.querySelectorAll('#drawn tr')].map((tr) => [...tr.children].map((x) => { const r = x.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }))); };
    const lines = await columnsOf('Price columns'), placedLines = await columnsOf('Price stock', { label: 'Stock' }), gap = (rows) => rows[0][1][0] - rows[0][0][1];
    ok('…the header and body cells of a column begin and end together where it is as wide as what it holds, beside one that fills, its gaps the rows\' own', lines.length === 2 && JSON.stringify(lines[0]) === JSON.stringify(lines[1]) && gap(lines) === 12 && lines[0][1][1] - lines[0][0][0] === 400, lines);
    ok('…and where one column is of placed components, in cells of their own', placedLines.length === 2 && JSON.stringify(placedLines[0]) === JSON.stringify(placedLines[1]) && gap(placedLines) === 12, placedLines);
    ok('…a column the design gives two widths is said, naming the rows, and no other table\'s', [reactFile, element, phpFile].every((f) => /its columns: column 1 has not one width \(row hug, row_b 90\), so the browser lines up no column/.test(f('Price uneven')) && !/its columns/.test(f('Price columns') + f('Price stock'))), phpFile('Price uneven'));
    // (the browser's own parser, given what each table draws: the same tree back, so nothing written is moved, dropped or added)
    const reparsed = {}; for (const name of ['Price rows', 'Price groups', 'Prices', 'Price columns', 'Price stock']) { await draw(name, { label: 'Plans' }); reparsed[name] = await call(tab, () => { const at = document.getElementById('drawn'), t = document.createElement('div'); t.innerHTML = at.innerHTML; return t.innerHTML === at.innerHTML; }); }
    ok('…a page\'s parser reads each table back as it was written: no row group added, no cell moved out of its row', Object.values(reparsed).every(Boolean), reparsed);

    const badge = await draw('Badge', { label: 'Failed', tone: 'error' });
    // covers markup: badge
    ok('a badge is its words, read once, in no role and no tab stop', quiet(badge) && badge.told === 'Failed', badge);
    ok('…its tone the host\'s attribute, its icon hidden beside the words', badge.host.tone === 'error' && badge.drawings.join() === 'true', badge);
    ok('…and in React the same: a span, its tone an attribute, its icon hidden', /^ return \( <span [^>]*data-tone=\{tone\}[^>]*> <svg [^>]*aria-hidden="true"/.test(inReact('Badge')) && !/role=|aria-label/.test(inReact('Badge')), inReact('Badge'));

    const dot = await draw('Dot badge', { tone: 'error' }), saysNone = /it draws no words( at some values)?, and a \w+ takes no name/;
    // covers markup: badge
    ok('a badge drawn with no words, a dot, tells a reader nothing, and the file says so; one that loses them at a value too, and one with words not', quiet(dot) && dot.told === '' && saysNone.test(reactFile('Dot badge')) && saysNone.test(phpOf('Dot badge') + toSnippet(library['Dot badge'], 'dot-badge', { naming: { kind: 'element', prefix: 'ds-' }, library }))
      && /at some values/.test(reactFile('Folding badge')) && !saysNone.test(reactFile('Badge')), [dot, reactFile('Folding badge')]);

    const status = await draw('Status indicator', { label: 'Stopped', type: 'error' });
    // covers markup: status-indicator
    ok('a status indicator is a span holding its words, in no role and no tab stop', quiet(status) && status.tags[1] === 'span' && status.told === 'Stopped', status);
    ok('…its type the host\'s attribute, its marker hidden beside the words', (status.host.type || status.host['data-type']) === 'error' && status.drawings.join() === 'true', status);

    const lone = await draw('Dot status', { dotLabel: 'Failed' }), unnamed = await draw('Dot status');
    // covers markup: status-indicator
    ok('a status drawn as its marker alone is a picture named by its caller, who is asked for the name; with none, hidden and never a nameless picture', lone.tree.join() === 'img:Failed' && !lone.axe.length && callerNamesOf(library['Dot status'], library).map((x) => x.name).join() === 'dotLabel' && !unnamed.tree.length && unnamed.drawings.join() === 'true', [lone, unnamed]);
    ok('…in React and a snippet too, and one with words beside it asks for none', /role=\{dotLabel \? "img" : undefined\} aria-label=\{dotLabel\}/.test(inReact('Dot status')) && /\$dotLabel != null \? ' role="' \. esc\('img'/.test(phpOf('Dot status')) && !callerNamesOf(library['Status indicator'], library).length, inReact('Dot status') + phpOf('Dot status'));

    const spinner = await draw('Spinner', { size: 'lg' });
    // covers markup: spinner
    ok('a spinner is a picture alone, an svg hidden from a reader: no role, name, words or tab stop', quiet(spinner) && spinner.drawings.join() === 'true' && spinner.told === '', spinner);
    // covers markup: spinner
    ok('…its size the host\'s attribute', (spinner.host.size || spinner.host['data-size']) === 'lg', spinner);

    const card = await draw('Card', {}, '<h3><a href="#report">Quarterly report</a></h3><p>12 pages</p>');
    // covers markup: card
    ok('a card is a plain box: no landmark, group or name of its own, and no link round what it holds', !card.roles && !/aria-label/.test(card.html) && card.tags.includes('h3') && !card.tags.slice(0, card.tags.indexOf('h3')).some((t) => ['a', 'button', 'section', 'article'].includes(t)) && !card.axe.length, card);
    // covers markup: card
    ok('…and what it is given stays its caller\'s: the heading a heading, the link the one tab stop', card.tree.join() === 'heading:Quarterly report,link:Quarterly report,paragraph:' && card.stops === 1, card);
    // covers markup: card
    ok('…and in React a div, which may hold a heading', /^ return \( <div /.test(inReact('Card')) && !/role=|aria-label/.test(inReact('Card')), inReact('Card'));

    const header = await draw('Page header', { navLabel: 'Main', accountLabel: 'Account', navMenuLabel: 'Menu' }, '', { brand: { props: { href: '#home' } } });
    // covers markup: header
    ok('a header is the page\'s banner by its element, its navigation and its icon-only button named by its caller',
      header.tags[1] === 'header' && !/<header[^>]* role=/.test(header.html) && ['banner:', 'navigation:Main', 'button:Account', 'link:Home'].every((x) => header.tree.includes(x)), header);
    const footer = await draw('Page footer', { linksLabel: 'Legal', linksMenuLabel: 'Menu' });
    // covers markup: header
    ok('a footer is the page\'s contentinfo by its element, its navigation named', footer.tags[1] === 'footer' && !footer.roles && footer.tree.some((x) => x.startsWith('contentinfo:')) && footer.tree.includes('navigation:Legal') && !footer.axe.length, footer);
    const meter = await draw('Usage meter', { label: 'Storage', value: 40, min: 0, max: 50 });
    // covers markup: meter
    ok('a meter that draws no words is a <meter>, its value, range and name its caller\'s, on it and not on its host',
      meter.tags[1] === 'meter' && ['value', 'min', 'max'].map((k) => meter.inner[k]).join() === '40,0,50' && !('value' in meter.host) && meter.tree.join() === 'meter:Storage' && !meter.stops && !meter.axe.length, meter);
    const known = await draw('Upload progress', { label: 'Uploading', value: 33, max: 100 }), unknown = await draw('Upload progress', { label: 'Uploading' });
    // covers markup: progress-indicator
    ok('a progress bar that draws no words is a <progress>, named; given no value it holds none, which is indeterminate',
      known.inner.value === '33' && known.inner.max === '100' && !('value' in unknown.inner) && !/aria-valuenow/.test(unknown.html) && [known, unknown].every((d) => d.tags[1] === 'progress' && d.tree.join() === 'progressbar:Uploading' && !d.axe.length), [known, unknown]);
    const line = await draw('Divider');
    // covers markup: divider
    ok('a horizontal divider is an <hr>, a separator with no name and no tab stop', line.tags[1] === 'hr' && line.tree.join() === 'separator:' && !line.stops && !line.axe.length, line);
    const code = await draw('Inline code', { snippet: 'npm test' });
    ok('inline code is a <code> holding its text', code.tags[1] === 'code' && code.tree.join() === 'code:' && code.told === 'npm test' && !code.axe.length, code);
    const photo = await draw('Person photo', { label: 'Ana Ruiz' });
    // covers markup: avatar
    ok('a picture of a person is an <img> named by its caller', photo.tags[1] === 'img' && photo.tree.join() === 'img:Ana Ruiz', photo);
    ok('…by its alt, the name HTML gives a picture, in all three frameworks, never an aria-label', photo.inner.alt === 'Ana Ruiz' && !('aria-label' in photo.inner) && /alt=\{label \?\? rest\["alt"\]\}/.test(inReact('Person photo')) && /alt="/.test(phpOf('Person photo')) && !/aria-label/.test(inReact('Person photo') + phpOf('Person photo')), [photo, phpOf('Person photo')]);
    const beside = await draw('Person photo', { label: '' });
    // covers markup: avatar
    ok('…and one beside the name, given empty words, is a picture a reader skips', beside.inner.alt === '' && !beside.tree.some((x) => x.startsWith('img')), beside);
    const initials = await draw('Person initials', { label: 'Ana Ruiz' });
    // covers markup: avatar
    ok('…and one drawn as initials is one picture named by its caller, its letters not read', initials.tree.join() === 'img:Ana Ruiz' && !initials.axe.length && callerNamesOf(library['Person initials'], library).map((x) => x.name).join() === 'label' && everywhere('Person initials', /<span [^>]*role="img" aria-label=\{label/, /role: "img", "aria-label": label/, /<ds-person-initials role="img"/), initials);
    // covers markup: list
    ok('in React a list is a <ul> holding its items\' own <li>, nothing between', /<ul [^>]*> <ListItem [^>]*\/> <ListItem [^>]*\/> <\/ul>/.test(inReact('List')) && /^ return \( <li /.test(inReact('List item')), inReact('List') + inReact('List item'));
    const list = await draw('List', { label: 'Cities' });
    // covers markup: list
    ok('a list as a web component says its role and each item\'s, which reach each other through the item\'s own element between them; a snippet too, and React, with nothing between, neither',
      list.tree.join() === 'list:Cities,listitem:,listitem:' && !list.axe.length && /<ul role="list"/.test(phpOf('List')) && /<li role="listitem"/.test(phpOf('List item')) && !/role=/.test(inReact('List') + inReact('List item')), [list, phpOf('List')]);
    const toasts = await draw('Toast list', { savedCloseLabel: 'Close' });
    // covers markup: toast
    ok('a toast is an item of the list it is placed in, a tab stop, its action named by its words and its close by its caller', ['listitem:', 'button:Undo', 'button:Close'].every((x) => toasts.tree.includes(x)) && toasts.stops === 3 && !toasts.axe.length, toasts);
    // covers markup: toast
    ok('…in React an <li> in the tab order, its Escape and its missing region said', /<li [^>]*tabIndex=\{0\}/.test(inReact('Saved toast')) && /its keys \(Escape\)/.test(reactFile('Saved toast')) && /ties no layer to region of toast/.test(reactFile('Saved toast')) && /<li [^>]*tabindex="0"/.test(phpOf('Saved toast')), reactFile('Saved toast'));

    /* ── a carousel, a description list, a popover ── */
    const offers = await draw('Offers', { label: 'Offers', backLabel: 'Previous', nextLabel: 'Next', slideLabel: '1 of 5' });
    // covers markup: carousel
    ok('a carousel is a named region of slides, each a named group, its previous and next both controlling the slides', offers.tree.join() === 'region:Offers,button:Previous,button:Next,group:1 of 5' && !offers.axe.filter((x) => x !== 'target-size').length
      && ((ids) => ids.length === 2 && ids[0] === ids[1] && new RegExp(`<div[^>]* id="${ids[0]}"[^>]*><div[^>]*role="group"`).test(offers.html))([...offers.html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1])), offers);
    // covers markup: carousel
    ok('…and in React and a snippet', (inReact('Offers').match(/aria-controls=\{slidesId\}/g) || []).length === 2 && (phpOf('Offers').match(/'aria-controls' => \$slidesId/g) || []).length === 2 && /role="group"/.test(inReact('Offers')), inReact('Offers') + phpOf('Offers'));
    const facts = await draw('Facts', { label: 'Lamp' }), left = await tab.evaluate('getComputedStyle(document.querySelector("#drawn dd")).marginInlineStart');
    // covers markup: description-list
    ok('a description list is a named <dl> of rows, each a <div> of its <dt> and <dd>, the indent a browser gives a <dd> taken back', /^dl,div,dt,dd,div,dt,dd$/.test(facts.tags.slice(1).join()) && !facts.roles && !facts.axe.length && ['term:Status', 'term:Address'].every((x) => facts.tree.includes(x)) && facts.inner['aria-label'] === 'Lamp' && left === '0px', [facts, left]);
    // covers markup: description-list
    ok('…in React and a snippet too; drawn as a box, its words are a term and a definition and no list, whose items they are not', /<dl [^>]*> <div [^>]*> <dt [^>]*>.*<\/dt> <dd /.test(inReact('Facts')) && /<dl[\s\S]*<dt [\s\S]*<dd /.test(phpOf('Facts')) && /role="term".*role="definition"/.test(inReact('Plain facts')) && !/role="list"/.test(inReact('Plain facts')) && /a list must hold listitem/.test(reactFile('Plain facts')), inReact('Facts') + reactFile('Plain facts'));
    const popped = async (name, props) => {
      const d = await draw(name, props), look = () => tab.evaluate('(() => { const p = document.querySelector("#drawn [popover]"), s = getComputedStyle(p); return [p.matches(":popover-open"), s.display !== "none", s.borderTopWidth, s.paddingTop, s.backgroundColor].join(); })()'), press = (sel) => tab.evaluate(`document.querySelector('#drawn ${sel}').click()`);
      const shut = await look(); await press('button[popovertarget]'); const open = await look();
      if (props.closeLabel) await press('button[popovertargetaction=hide]'); else await press('button[popovertarget]');
      return { ...d, seen: [shut, open, await look()].map((x) => x.split(',').slice(0, 2).join()), look: open.split(',').slice(2).join() };
    };
    for (const [name, props] of [['Share', { closeLabel: 'Close' }], ['Share box', {}]]) {
      const d = await popped(name, props);
      // covers markup: popover
      ok(`a popover, ${name === 'Share' ? 'a frame of its holder\'s with a close button in it' : 'a component placed'}, is shut till its button is pressed and shut by one, by the browser alone, its border, padding and ground not the browser's`, d.seen.join('|') === 'false,false|true,true|false,false' && d.look === '0px,0px,rgba(0, 0, 0, 0)' && !d.axe.length, d);
      ok('…and in React and a snippet', /popoverTarget=\{panelId\}/.test(inReact(name)) && /popover="auto" id=\{panelId\}/.test(inReact(name)) && /'popovertarget' => \$panelId/.test(phpOf(name)) && /popover(="|' => ')auto/.test(phpOf(name)), inReact(name) + phpOf(name));
    }
    ok('a snippet hands a placed part\'s name to it as its own variable, with no row for either, through a holder of the holder too', /snippet\('ds\/menu-button', \['label' => \$menuLabel/.test(phpOf('Main navigation')) && /snippet\('ds\/main-navigation', \['label' => \$navLabel, 'menuLabel' => \$navMenuLabel/.test(phpOf('Page header')) && !/'attrs' => \['label'/.test(phpOf('Main navigation') + phpOf('Page header')), phpOf('Main navigation') + phpOf('Page header'));

    /* ── a table ── */
    const prices = await draw('Prices');
    // covers markup: table
    ok('a table is told as one: named by its caption, its rows in their groups, each header and cell its words, in no tab order', prices.tree.join() === 'table:Plans and prices,caption:,rowgroup:,row:,columnheader:Plan,columnheader:Cost,rowgroup:,row:,rowheader:Team,cell:12' && !prices.stops && !prices.axe.length, prices);
    const wide = await draw('Price scroll', { label: 'Prices, scrolls' });
    // covers markup: table
    ok('…and one that scrolls sits in a named region in the tab order', wide.tree.slice(0, 2).join() === 'region:Prices, scrolls,table:Plans and prices' && wide.host.tabindex === '0' && wide.stops === 1 && !wide.axe.length, wide);
    const native = await draw('Price rows', { label: 'Prices' });
    // covers markup: table
    ok('…one the library says is a <table> is one, its rows <tr>, its placed cells <th scope=row> and <td>', native.tags[1] === 'table' && native.tags.filter((x) => x === 'tr').length === 2 && /<th [^>]*scope="row"/.test(native.html) && native.tags.includes('td') && ['table:Prices', 'columnheader:Plan', 'rowheader:Team', 'cell:12'].every((x) => native.tree.includes(x)) && !native.axe.length, native);
    // (its row writes the header, so what the row's caller says of the component inside it is the header's: aria-sort)
    const sorted = []; for (const sort of ['ascending', 'descending', null]) sorted.push(await draw('Price row', {}, '', sort ? { plan: { props: { sort } } } : {}));
    // covers markup: table
    ok('…a sorted column says which way on its header, whose button is the one tab stop', sorted.map((x) => /data-part-cell="plan"[^>]* aria-sort="(\w+)"/.exec(x.html)[1]).join() === 'ascending,descending,none' && sorted.every((x) => x.stops === 2 && x.tree.join() === 'row:,columnheader:Undo,button:Undo,columnheader:Undo,button:Undo'), sorted);
    const emptied = await draw('Price rows', { label: 'Plans' }, '', { team: { hidden: true } }), cellsDrawn = await call(tab, () => [...document.querySelectorAll('#drawn [data-part-cell]')].map((x) => [x.dataset.partCell, getComputedStyle(x).display]));
    ok('…a placed cell its caller takes away leaves no empty cell in its row', JSON.stringify(cellsDrawn) === '[["team","none"],["sum","contents"]]' && !emptied.tree.some((x) => x.startsWith('rowheader')), [cellsDrawn, emptied.tree]);
    // (one left unseen in its room, as Figma keeps an emptied instance's size: 2026-12-25, a loading search field fell to no height)
    const boxOf = () => call(tab, () => { const e = document.querySelector('#drawn [data-part="team"]'); return e && [...e.querySelectorAll('*'), e].map((x) => [x.getBoundingClientRect().height, x.checkVisibility({ visibilityProperty: true })]); });
    await draw('Price rows', { label: 'Plans' }); const seen = await boxOf(); const unseen = await draw('Price rows', { label: 'Plans' }, '', { team: { hidden: 'room' } }), kept = await boxOf();
    ok('…one hidden in its room keeps its size and its place among the cells, its words shown to no one and told by no screen reader', seen.some(([h]) => h > 0) && JSON.stringify(kept.map(([h]) => h)) === JSON.stringify(seen.map(([h]) => h)) && !kept.some(([, v]) => v) && !unseen.tree.includes('rowheader:Team') && unseen.tree.includes('rowheader:'), [seen, kept, unseen.tree]);
    const [open, given, filled] = [await draw('Open box'), await draw('Open box', { extra: 'More' }), await draw('Filled box')];
    ok('a slot given nothing leaves no empty box on the page, given words it holds them, and one with a sample shows that', !/data-part="extra"/.test(open.html) && given.told === 'More' && filled.told === 'Sample', [open, given, filled]);

    /* ── a name, only where ARIA lets the element have one, and from the title the contract states ── */
    ok('a wordless box or <code>, which ARIA prohibits a name on, asks its caller for none; a wordless dialog, picture or navigation does',
      ['Plain box', 'Code box'].every((x) => !callerNamesOf(library[x], library).length && !/aria-label/.test(reactFile(x))) && ['Bare dialog', 'Person photo'].every((x) => callerNamesOf(library[x], library).some((y) => y.name === 'label' && !y.part)), reactFile('Plain box') + reactFile('Bare dialog'));
    const dialogs = {};
    for (const [name, title] of [['Dialog', 'Delete file'], ['Titled dialog', 'Rename']]) {
      const d = dialogs[name] = await draw(name, { open: true });
      ok(`a dialog is named by ${name === 'Dialog' ? 'the one heading placed in it, though a text comes first' : 'its one text'}`, d.tree.includes(`dialog:${title}`) && !d.axe.length, d);
      ok('…in React and a snippet too, no name asked of its caller', /aria-labelledby=\{titleId\}/.test(inReact(name)) && /id=\{titleId\}/.test(inReact(name)) && /aria-labelledby=/.test(phpOf(name)) && /'id' => \$titleId|id="<\?= esc\(\$titleId/.test(phpOf(name)) && !callerNamesOf(library[name], library).length, inReact(name) + phpOf(name));
    }
    // (named by the layer its row ties to the title, not by the words before it: a text, a heading placed)
    const titledBy = async (kind, name, role, title, level) => {
      const d = await draw(name, { open: true, closeLabel: 'Close', ...level });
      ok(`${kind}: a <dialog> in the role ${role}, named by the title its row ties, a heading, its close button named`, d.tags[1] === 'dialog' && [`${role}:${title}`, `heading:${title}`, 'button:Close'].every((x) => d.tree.includes(x)) && !d.axe.length, d);
      ok(`${kind}: …and in React and a snippet`, /aria-labelledby=\{titleId\}/.test(inReact(name)) && /id=\{titleId\}/.test(inReact(name)) && /aria-labelledby=/.test(phpOf(name)) && /'id' => \$titleId|id="<\?= esc\(\$titleId/.test(phpOf(name)), inReact(name) + phpOf(name));
    };
    // covers markup: modal-dialog
    await titledBy('modal-dialog', 'Confirm dialog', 'alertdialog', 'Delete file', { headingLevel: 2 });
    // covers markup: drawer
    await titledBy('drawer', 'Side drawer', 'dialog', 'Delete file', {});
    ok('modal-dialog: its keys, its page\'s script\'s to give, are said once', (reactFile('Confirm dialog').match(/its keys \(/g) || []).length === 1, reactFile('Confirm dialog'));
    ok('drawer: its keys are said once, and no name is asked of its caller', (reactFile('Side drawer').match(/its keys \(/g) || []).length === 1 && !callerNamesOf(library['Side drawer'], library).some((x) => !x.part), reactFile('Side drawer'));
    const wrong = await draw('Field', { invalid: true }), right = await draw('Field'), idIn = (d, a) => (d.html.match(new RegExp(`${a}="([^"]+)"`)) || [])[1];
    // covers markup: feedback-message
    ok('feedback-message: a field named by its label, invalid, and described by the message drawn beside it', wrong.tree.includes('textbox:Email') && /<input [^>]*aria-invalid="true"/.test(wrong.html) && !!idIn(wrong, 'aria-describedby') && new RegExp(`data-part="message"[^>]*id="${idIn(wrong, 'aria-describedby')}"`).test(wrong.html) && !wrong.axe.length, wrong);
    // covers markup: feedback-message
    ok('…and with nothing wrong it is not invalid, and points at no message', right.tree.includes('textbox:Email') && /aria-invalid="false"/.test(right.html) && !/describedby/.test(right.html) && !right.axe.length, right);
    ok('…and in React and a snippet', /aria-describedby=\{invalid \? messageId : undefined\}/.test(inReact('Field')) && /'aria-describedby' => \$invalid \? \$messageId : null/.test(phpOf('Field')), inReact('Field') + phpOf('Field'));
    ok('…of two messages, which comes first no source says: neither is taken, and the file says so', !/describedby/.test(inReact('Two-hint field')) && /Hint and Error describe Input, and nothing says in which order/.test(reactFile('Two-hint field')), reactFile('Two-hint field'));
    const two = await draw('Two-text dialog', { open: true });
    ok('…of two texts and neither stated as the title, none is taken, and the file says so', two.tree.includes('dialog:') && !/labelledby/.test(two.html) && /frontend-build: its accessible name: a <dialog> needs one and /.test(reactFile('Two-text dialog')), two);
    const bare = await draw('Optional title dialog', { open: true }), shown = await draw('Optional title dialog', { open: true, titled: true });
    ok('…and one whose title a value draws is named by it there, and points at nothing where it is not', shown.tree.includes('dialog:Rename') && !/labelledby/.test(bare.html) && /is not drawn at every value/.test(reactFile('Optional title dialog')), [bare, shown]);
    const gauge = await draw('Labelled meter', { value: 4, max: 10 }), bar = await draw('Labelled progress', { value: 4, max: 10 });
    ok('a meter and a progress bar are named by the words of the label the design draws in them, which no browser draws there, as the file says', /its words are its aria-label alone/.test(reactFile('Labelled meter')) && gauge.tree.includes('meter:Storage') && bar.tree.includes('progressbar:Uploading') && ![...gauge.axe, ...bar.axe].length, [gauge, bar]);
    ok('…and a select never by its value drawn in it', !/labelledby/.test(reactFile('Picked colour')), reactFile('Picked colour'));

    /* ── a placed link's destination, which only its caller knows ── */
    ok('in React each placed link takes its href from its holder\'s caller, through a holder of the holder too',
      /<PageLink [^>]*href=\{firstHref\}[^>]*\/> <PageLink [^>]*href=\{lastHref\}/.test(inReact('Trail')) && /^  firstHref: string \| undefined;$/m.test(reactFile('Trail')) && /<Trail [^>]*firstHref=\{trailFirstHref\}[^>]*lastHref=\{trailLastHref\}/.test(inReact('Trail bar')), reactFile('Trail') + reactFile('Trail bar'));
    ok('…and never where a prop of the link\'s own is href in code: that one is written, once', !/firstHref/.test(reactFile('Address holder')) && inReact('Address holder').match(/href=\S+/g)?.join() === 'href="/mine"', reactFile('Address holder'));
  } finally { await browser.close(); await site.close(); }
}
passed();
