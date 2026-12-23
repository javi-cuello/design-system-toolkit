// Tests for the rows read from a contract — run: node tools/component-contract/test-contract-rows.mjs
// A fixture contract in contract 1's shape (tools/component-contract/REFERENCE.md, The shape (contract 1)).
import { rowsOf, propsOf, rowsFromWalk, contractGaps, leftOut } from './contract-rows.mjs';

let pass = 0, fail = 0; const failures = [];
const eq = (a, e, label) => { if (JSON.stringify(a) === JSON.stringify(e)) pass++; else { fail++; failures.push(`${label}\n    expected ${JSON.stringify(e)}\n    actual   ${JSON.stringify(a)}`); } };

const contract = {
  contract: 1, component: 'Button', figma: { name: 'Button', key: 'k1', id: '1:1' },
  props: {
    labelText: { type: 'string', default: 'Label', figma: 'Label text', sets: ['content/label'] },
    leftIcon: { type: 'boolean', default: false, figma: 'Left icon', shows: ['content/leftIcon'] },
    iconSwap: { type: 'instance', figma: 'Icon swap', swaps: ['content/leftIcon'] },
    hint: { type: 'string', figma: 'Hint', sets: ['content/hint'] },
    selected: { type: 'boolean', default: true, axis: true, figma: 'Selected' },
    size: { type: 'enum', values: ['large', 'icon-only'], default: 'large', figmaValues: ['Large', 'Icon only'], figma: 'Size' },
    extra: { type: 'slot', settings: {}, preferred: [], figma: 'Extra' },
    unused: { type: 'boolean', default: true, figma: 'Unused' },
  },
  anatomy: {
    root: { kind: 'container' },
    content: { kind: 'container', parent: 'root', order: 0 },
    'content/label': { kind: 'text', parent: 'content', order: 0, content: '{labelText}' },
    extra: { kind: 'slot', parent: 'root', order: 1, content: '{extra}' },
  },
  variants: [
    { when: { leftIcon: true }, add: { 'content/leftIcon': { kind: 'instance', parent: 'content', order: 0 } }, set: { 'content/label.order': 1 } },
    { when: { size: 'icon-only' }, add: { 'content/hint': { kind: 'text', parent: 'content', order: 2 } } },
  ],
  invalid: [],
  when: { 'content/hint': { size: ['icon-only'] } },
};
// the stored spec, as the snapshot holds it: the False/True axis in Figma's own order
const spec = { name: 'Button', props: { 'Label text': 'TEXT', 'Left icon': 'BOOLEAN', 'Icon swap': 'INSTANCE_SWAP', Hint: 'TEXT', Selected: ['True', 'False'], Size: ['Large', 'Icon only'], Extra: 'SLOT', Unused: 'BOOLEAN' } };

const rows = rowsOf(contract, spec).map((r) => r.values);
eq(rows.map((r) => r[0]), ['Selected', 'Size', 'Left icon', 'Icon swap', 'Label text', 'Hint', 'Extra', 'Unused'],
  'variant axes first in declared order, then the rest in layer order, then those driving no layer');
eq(rows[0], ['Selected', 'Variant', 'True (default)\nFalse', '-'], 'a False/True axis keeps Figma\'s order, read from the stored spec, never reordered');
eq(rows[1], ['Size', 'Variant', 'Large\nIcon only', '-'], 'an enum lists Figma\'s spelling, verbatim order');
eq(rows[2], ['Left icon', 'Boolean', 'False (default)\nTrue', '-'], 'a boolean property is False then True, its default marked');
{
  const c = { name: 'Flagged', props: { isOff: { type: 'boolean', default: false, axis: true, figma: 'isOff', figmaValues: ['false', 'true'] } } };
  const r = rowsOf(c, { name: 'Flagged', props: { isOff: ['false', 'true'] } }).map((x) => x.values);
  eq(r[0], ['isOff', 'Variant', 'false (default)\ntrue', '-'], 'a boolean axis Figma spells in lower case still has its default marked');
}
eq(rows[3], ['Icon swap', 'Component swap', '-', 'Only for left icon=true'], 'a swap inside a boolean\'s shown layer is noted as gated by it');
eq(rows[5], ['Hint', 'Editable string', '-', 'Only for size=icon only'], 'a text whose layer is drawn only under one value is noted with it, as Figma spells it');
eq(rows[6], ['Extra', 'Slot', '-', '-'], 'a slot found through its part\'s content');

const props = propsOf(contract, spec);
eq(props.find((p) => p.name === 'Selected'), { name: 'Selected', type: 'VARIANT', values: ['True', 'False'], default: 'True' }, 'propsOf: a False/True axis as Figma has it');
eq(props.find((p) => p.name === 'Size'), { name: 'Size', type: 'VARIANT', values: ['Large', 'Icon only'], default: 'Large' }, 'propsOf: an enum in Figma\'s spelling, its default too');
eq(props.find((p) => p.name === 'Left icon'), { name: 'Left icon', type: 'BOOLEAN', values: [], default: 'false' }, 'propsOf: a boolean property with its default');
eq(props.find((p) => p.name === 'Icon swap'), { name: 'Icon swap', type: 'INSTANCE_SWAP', values: [], default: undefined }, 'propsOf: a swap has no default in the contract');
eq(props.map((p) => p.name), rows.map((r) => r[0]), 'propsOf lists the props in the Properties table\'s order');

// A prop driving several parts: its note holds only what every part needs, each part read along its own chain
{
  const c = {
    contract: 1, component: 'Badge', figma: { name: 'Badge', key: 'kb', id: '3:1' },
    props: {
      size: { type: 'enum', values: ['s', 'm', 'l'], default: 'm', figma: 'Size', axis: true },
      kind: { type: 'enum', values: ['picture', 'letters'], default: 'picture', figma: 'Kind', axis: true },
      extra: { type: 'enum', values: ['mark', 'action'], default: 'mark', figma: 'Extra', axis: true },
      letters: { type: 'string', default: 'AB', figma: 'Letters', sets: ['body/box/letters', 'body/letters'] },
      showExtra: { type: 'boolean', default: true, figma: 'Show extra', shows: ['mark', 'action'] },
      caption: { type: 'string', figma: 'Caption', sets: ['caption', 'aside'] },
      note: { type: 'string', figma: 'Note', sets: ['wrapA/note', 'wrapB/note'] },
      showA: { type: 'boolean', default: true, figma: 'Show A', shows: ['wrapA'] },
      showB: { type: 'boolean', default: true, figma: 'Show B', shows: ['wrapB'] },
      tip: { type: 'string', figma: 'Tip', sets: ['wrapA/tip', 'wrapA/tip2'] },
      cross: { type: 'string', figma: 'Cross', sets: ['px', 'py'] },
    },
    anatomy: { root: { kind: 'container' }, body: { kind: 'container', parent: 'root', order: 0 }, wrapA: { kind: 'container', parent: 'root', order: 5 }, wrapB: { kind: 'container', parent: 'root', order: 6 } },
    variants: [
      { when: { size: 's', kind: 'letters' }, add: { 'body/box': { kind: 'container', parent: 'body', order: 0 }, 'body/box/letters': { kind: 'text', parent: 'body/box', order: 0 } } },
      { when: { kind: 'letters' }, add: { 'body/letters': { kind: 'text', parent: 'body', order: 1 } } },
      { when: { size: 's', kind: 'letters' }, add: { px: { kind: 'text', parent: 'root', order: 7 } } },
      { when: { size: 'l', kind: 'picture' }, add: { py: { kind: 'text', parent: 'root', order: 8 } } },
      { when: { extra: 'mark' }, add: { mark: { kind: 'instance', parent: 'root', order: 1 } } },
      { when: { extra: 'action' }, add: { action: { kind: 'instance', parent: 'root', order: 2 } } },
      { when: { size: 'l' }, add: { caption: { kind: 'text', parent: 'root', order: 3 }, aside: { kind: 'text', parent: 'root', order: 4 } } },
      { when: {}, add: { 'wrapA/note': { kind: 'text', parent: 'wrapA', order: 0 }, 'wrapB/note': { kind: 'text', parent: 'wrapB', order: 0 }, 'wrapA/tip': { kind: 'text', parent: 'wrapA', order: 1 }, 'wrapA/tip2': { kind: 'text', parent: 'wrapA', order: 2 } } },
    ],
    invalid: [],
    when: {
      'body/box': { size: ['s'], kind: ['letters'] },
      'body/letters': { size: ['m', 'l'], kind: ['letters'] },
      mark: { size: ['m', 'l'], extra: ['mark'] },
      action: { size: ['m', 'l'], extra: ['action'] },
      caption: { size: ['l'] },
      px: { size: ['s'], kind: ['letters'] },
      py: { size: ['l'], kind: ['picture'] },
    },
  };
  const out = Object.fromEntries(rowsOf(c, { name: 'Badge', props: {} }).map((r) => [r.values[0], r]));
  eq(out.Letters.values[3], 'Only for kind=letters', 'a text bound at two paths: only the axis both constrain, its sizes covering every option dropped');
  eq(out.Letters.evidence.when, { kind: ['letters'] }, 'the evidence says the merged condition the note was built from');
  eq(out['Show extra'].values[3], 'Only for size=m or l', 'a boolean showing two parts: the axis whose union is every option is dropped');
  eq(out.Caption.values[3], '-', 'a part drawn everywhere leaves no note, however narrow its sibling is');
  eq(out.Caption.evidence.when, undefined, 'and the evidence carries no when');
  eq(out.Note.values[3], '-', 'parts shown by different booleans: no gate is noted');
  eq(out.Note.evidence.gatedBy, undefined, 'and the evidence names no gate');
  eq(out.Tip.values[3], 'Only for show a=true', 'parts all shown by one boolean keep it as the gate');
  eq(out.Cross.values[3], '-', 'parts whose union per axis would name a combination neither is drawn in (s with a picture): no note, never an inexact one');
  eq(out.Cross.evidence.when, undefined, 'and the evidence carries no when');
  { const axes = Object.fromEntries('abcde'.split('').map((q) => [q, { type: 'enum', values: ['1', '2', '3', '4', '5', '6'], figma: q.toUpperCase(), axis: true }]));
    const big = { contract: 1, component: 'Wide', props: { ...axes, solo: { type: 'string', figma: 'Solo', sets: ['only'] } }, anatomy: { root: { kind: 'container' } },
      variants: [{ when: { a: '1' }, add: { only: { kind: 'text', parent: 'root', order: 0 } } }], invalid: [], when: { only: { a: ['1'], b: ['1'], c: ['1'], d: ['1'], e: ['1'] } } };
    eq(Object.fromEntries(rowsOf(big, { name: 'Wide', props: {} }).map((r) => [r.values[0], r])).Solo.values[3].startsWith('Only for'), true, 'a single part keeps its note however many combinations its axes make'); }
}

// a fact the contract or the stored spec does not record is left out of the row and said as a gap (toolkit-standard §D 15)
{
  const bare = { component: 'Bare', figma: { key: 'kx' }, props: {
    on: { type: 'boolean', figma: 'On' }, words: { type: 'string', figma: 'Words' }, off: { type: 'boolean', default: false, axis: true, figma: 'Off' },
    size: { type: 'enum', values: ['s', 'm'], figmaValues: ['S', 'M'], figma: 'Size' } } };
  const g = [], r = Object.fromEntries(rowsOf(bare, { name: 'Bare', props: {} }, g).map((x) => [x.values[0], x.values[2]]));
  const kinds = (xs) => [...new Set(xs.map((x) => `${x.at} ${x.kind}`))].sort();
  eq(r.On, 'False\nTrue', 'a boolean whose default the contract does not record marks neither value as the default');
  eq(r.Off, '-', 'an axis whose options neither the contract nor the stored spec records lists none, never False and True');
  eq(kinds(g), ['Off options', 'On default', 'Size default'], 'each fact a row leaves out is a gap naming its property');
  const g2 = [], ps = propsOf(bare, { name: 'Bare', props: {} }, g2);
  eq(ps.map((p) => p.default ?? null), [null, 'false', null, null].map((x, i) => (ps[i].name === 'Off' ? 'false' : null)), 'propsOf gives no default where none is recorded, never the word undefined');
  eq(kinds(g2), ['Off options', 'On default', 'Size default', 'Words default'], 'propsOf says each missing default as a gap, a text property\'s too');
  const whole = []; rowsOf(contract, spec, whole); eq(whole, [], 'a contract that records every fact leaves no gap');
  // conditions a note cannot say, or has no room for
  const when = { contract: 1, component: 'Notes', props: { a: { type: 'enum', values: ['1', '2'], default: '1', figma: 'A' }, b: { type: 'enum', values: ['1', '2'], default: '1', figma: 'B' }, c: { type: 'enum', values: ['1', '2'], default: '1', figma: 'C' },
    showP: { type: 'boolean', default: true, figma: 'Show P', shows: ['p'] }, showQ: { type: 'boolean', default: true, figma: 'Show Q', shows: ['q'] },
    three: { type: 'string', default: 'x', figma: 'Three', sets: ['x'] }, either: { type: 'string', default: 'x', figma: 'Either', sets: ['p/t', 'q/t'] }, cross: { type: 'string', default: 'x', figma: 'Cross', sets: ['m', 'n'] } },
    anatomy: Object.fromEntries([['root'], ['x', 'root'], ['p', 'root'], ['q', 'root'], ['p/t', 'p'], ['q/t', 'q'], ['m', 'root'], ['n', 'root']].map(([id, parent], order) => [id, { kind: 'text', ...(parent && { parent }), order }])),
    variants: [], when: { x: { a: ['1'], b: ['2'], c: ['1'] }, m: { a: ['1'], b: ['1'] }, n: { a: ['2'], b: ['2'] } } };
  // (m and n: each axis's union is every value, so no note, yet neither is drawn at A=1, B=2)
  const g3 = [], notes = Object.fromEntries(rowsOf(when, { name: 'Notes', props: {} }, g3).map((x) => [x.values[0], x.values[3]]));
  eq(kinds(g3), ['Cross condition', 'Either condition'], 'a condition a note cannot say exactly is a gap');
  eq(notes.Three, 'Only for a=1 and b=2 and c=1', 'a part drawn under three conditions is noted with all three');
}

// A live walk's rows are the snapshot's: the same component, walked as the plugin walks it, gives the
// rows read from what the snapshot writes for it (store.cjs writeLibrary's figma.json and contract.json)
{
  const { createRequire } = await import('node:module');
  const require = createRequire(import.meta.url);
  const store = require('../snapshot/store.cjs');
  const os = await import('node:os'); const fsm = await import('node:fs'); const pth = await import('node:path');
  const label = { name: 'Label', type: 'TEXT', text: 'Label', textStyle: 'Label/sm', fills: ['Ink'], sizing: 'HUG/HUG' };
  const tag = (size, dis = 'False') => ({ name: `Size=${size}, Disabled=${dis}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN',
    children: [...(size === 'Large' ? [{ name: 'Dot', type: 'ELLIPSE', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['Ink'] }] : []), label] });
  const raw = { name: 'Tag', id: '2:1', key: 'kt', page: 'Tag', props: { Size: ['Large', 'Small'], Disabled: ['False', 'True'], 'Label text': 'TEXT' },
    links: { 'Label text': { kind: 'characters', layers: [['Label']] } }, variants: [tag('Large'), tag('Small'), tag('Large', 'True'), tag('Small', 'True')] };
  const dir = fsm.mkdtempSync(pth.join(os.tmpdir(), 'rows-walk-'));
  const P = store.paths(dir);
  store.writeLibrary({ components: [raw], icons: [], tokens: { _meta: { file: 'Lib', fileKey: 'f1' }, collections: {}, textStyles: [], paintStyles: [], effects: [] } }, P, { ids: ['f1'], files: [['f1']] });
  const read = (f) => JSON.parse(fsm.readFileSync(pth.join(P.components, 'tag', f), 'utf8'));
  const stored = rowsOf(read('contract.json'), read('figma.json'));
  const live = rowsFromWalk([raw]);
  eq(live.rows.kt && live.rows.kt.rows, stored, 'a live walk\'s rows equal the rows read from what the snapshot stores for it');
  eq(live.rows.kt.rows.map((r) => r.values.slice(0, 3)), [['Size', 'Variant', 'Large\nSmall'], ['Disabled', 'Variant', 'False (default)\nTrue'], ['Label text', 'Editable string', '-']], 'a live walk\'s rows carry the component\'s props, a False/True axis with its default marked');
  eq('unstated' in live.rows.kt, false, 'an entry with nothing left out carries no unstated');
  { const w = rowsFromWalk([{ ...raw, props: { ...raw.props, Lone: 'BOOLEAN' } }]).rows.kt.unstated; eq(w && w.gaps.map((g) => `${g.at} ${g.kind}`), ['Lone default'], 'an entry carries the facts its rows leave out, in the one shape'); }
  { const said = { gaps: [{ at: 'x #Lone', kind: 'flip-pairing', why: 'w' }, { at: 'props.lone.default', kind: 'boolean-default', why: 'w' }], assisted: { 'by-name': ['x'] } };
    eq(contractGaps({ unstated: said }).map((g) => g.kind), ['flip-pairing'], 'what the contract itself could not state is said too; a missing default once, by its property'); eq(contractGaps({}), [], 'and none where it states all'); }
  { const w = rowsFromWalk([{ ...raw, props: { ...raw.props, Lone: 'BOOLEAN' } }]).rows; eq(rowsFromWalk([raw, { ...raw, name: 'Other', key: 'ko', props: { ...raw.props, Lone: 'BOOLEAN' } }]).rows.ko.unstated, w.kt.unstated, 'an entry\'s gaps are its own, not the ones of another in the run'); eq('unstated' in rowsFromWalk([raw, { ...raw, name: 'Other', key: 'ko', props: { ...raw.props, Lone: 'BOOLEAN' } }]).rows.kt, false, 'and one that states all carries none beside it'); }
  { const { booleanRoles } = await import('./layers.mjs'); const p = (d) => ({ type: 'boolean', ...d });
    eq([...booleanRoles({ props: { a: p({ default: false }), b: p({ default: true }), c: p({}) } }).off], ['a'], 'a boolean is off by default only where the contract says false: one with none recorded is not'); }
  eq(rowsFromWalk([{ name: 'Broken', props: {}, variants: 'no' }]).noContract.length, 1, 'a component no contract can be derived for is named, not dropped silently');
  fsm.rmSync(dir, { recursive: true, force: true });
}

// what the live read itself could not say is printed with what the rows leave out, a page with no rows included
eq(leftOut([{ name: 'Tag', unstated: { gaps: [{ at: 'Lone', why: 'no default' }] } }], [{ at: 'Drafts', kind: 'unreadable', why: 'Figma would not read it' }]), ['Drafts: Figma would not read it', 'Tag/Lone: no default'], 'the service\'s gaps are said beside the rows\'');
eq(leftOut([], [{ at: 'Drafts', why: 'unread' }]), ['Drafts: unread'], '…and where no row came back');

// run through a symlink, as an installed toolkit is: it runs, and asks for its folder
{
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os'); const fsm = await import('node:fs'); const pth = await import('node:path');
  const dir = fsm.mkdtempSync(pth.join(os.tmpdir(), 'rows-link-'));
  const link = pth.join(dir, 'tool');
  fsm.symlinkSync(pth.dirname(new URL(import.meta.url).pathname), link);
  const r = spawnSync(process.execPath, [pth.join(link, 'contract-rows.mjs')], { encoding: 'utf8' });
  eq([r.status, /usage/.test(r.stderr)], [2, true], 'A12: run through a symlink, the script runs');
  fsm.rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${pass} passed, ${fail} failed`);
if (failures.length) { console.log(failures.join('\n')); process.exit(1); }
