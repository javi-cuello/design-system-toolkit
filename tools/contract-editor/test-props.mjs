// node tools/contract-editor/test-props.mjs — the props the editor writes, checks and counts.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plan } from '../component-contract/to-figma.mjs';
import * as L from '../component-contract/layers.mjs';
import { argsOf, takenBy, nameFactsOf } from '../component-contract/to-markup-props.mjs';
import { HOUSE } from '../component-contract/to-code.mjs';
import { JS, PHP, HANDLERS, langOf } from '../shared/code-names.mjs';
import { htmlNames, ariaNames, attributesOf, FRAMEWORK_NAMES } from '../shared/web-names.mjs';
import { createRequire } from 'node:module';
import * as P from './props.mjs';
import { itself } from '../shared/fixtures/answers.mjs';
const { recordSettings, contractSettings } = createRequire(import.meta.url)('../snapshot/projects.cjs');
import { blocks, libraryBlocks, toContract, fromContract, problems, scope, move, camel, kebab, draft, applyKind, kindOf, contractProblems, interactionStates, suggest, nameClash } from './props.mjs';

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok  ' + name); };

ok('names are spelled as derive.cjs spells a stored spec: the one module both import', () => {
  assert.ok(camel === L.camel && kebab === L.kebab);
  assert.ok(!/^const (camel|kebab) = /m.test(fs.readFileSync(new URL('../component-contract/derive.cjs', import.meta.url), 'utf8')), 'derive.cjs keeps no copy of its own');
  assert.deepEqual(['Leading icon', 'Show  icon', ' Extra large ', '2xl', ''].map(camel), ['leadingIcon', 'showIcon', 'extraLarge', '2xl', 'layer']);
  // F7: the words of any script survive, split where slug.mjs splits (`Größe` once became `grE`)
  assert.deepEqual(['Größe', 'größe maß', 'Gro\u0308ße', 'Größe (px)', 'サイズ 大', '⛔️ Deprecated'].map(camel), ['größe', 'größeMaß', 'größe', 'größePx', 'サイズ大', 'deprecated']);
  const mine = toContract('Chip', [draft({ name: 'Leading icon', type: 'boolean' }), draft({ name: 'Size', type: 'enum', values: ['Extra large', 'Small'], default: 'Small' })]);
  assert.deepEqual(Object.keys(mine.props), ['leadingIcon', 'size']);
  assert.deepEqual(mine.props.size.values, ['extra-large', 'small']);
});

ok('a contract round-trips through the editor: order, defaults, axis and side all kept', () => {
  const drafts = [
    draft({ name: 'Size', type: 'enum', values: ['lg', 'md'], default: 'md' }),
    draft({ name: 'Disabled', type: 'boolean', default: false, axis: true }),
    draft({ name: 'Loading', type: 'boolean', default: false, only: 'code' }),
    draft({ name: 'State', type: 'enum', values: ['Rest', 'Hover'], default: 'Rest', only: 'figma', role: 'interaction', pointer: ['Hover', 'Press'] }),
    draft({ name: 'Label', type: 'string', default: 'Label' })];
  const c = toContract(' Button ', drafts);
  assert.equal(c.component, 'Button');
  assert.equal(c.props.loading.figma, undefined, 'a code-only prop has no Figma name');
  assert.equal(c.props.loading.only, 'code');
  assert.equal(c.props.state.only, 'figma');
  assert.deepEqual(c.props.state.pointer, ['hover'], 'a pointer state the axis does not list is dropped');
  assert.equal(c.props.disabled.axis, true);
  assert.deepEqual(c.props.state.figmaValues, ['Rest', 'Hover'], 'Figma keeps its spelling of the options');
  assert.deepEqual(c.props.size.figmaValues, ['lg', 'md'], 'kept in kebab case too: the house\'s sentence case would draw them Lg and Md');
  const again = fromContract(JSON.parse(JSON.stringify(c))).drafts;
  assert.deepEqual(again[3].values, ['Rest', 'Hover']);
  assert.equal(again[3].default, 'Rest');
  assert.deepEqual(toContract('Button', again), c);
  assert.notEqual(draft({ uid: 'p1' }).uid, 'p1', 'a draft always gets its own uid');
});

ok('a boolean whose default the contract does not record leaves the editor without one, never as off', () => {
  const c = { contract: 1, component: 'Button', props: { loading: { type: 'boolean', figma: 'Loading' }, open: { type: 'boolean', default: false, figma: 'Open' } } };
  const back = toContract('Button', fromContract(c).drafts).props;
  assert.deepEqual(['default' in back.loading, back.open.default], [false, false]);
});

ok('a derived False/True axis keeps its Figma spelling through the editor', () => {
  const c = { contract: 1, component: 'Button', props: { isDisabled: { type: 'boolean', default: false, axis: true, figmaValues: ['true', 'false'], figma: 'isDisabled' } } };
  assert.deepEqual(toContract('Button', fromContract(c).drafts).props.isDisabled.figmaValues, ['true', 'false']);
  assert.equal(toContract('Button', [draft({ name: 'On', type: 'boolean', default: false, axis: true, values: ['Off', 'On'] })]).props.on.figmaValues, undefined, 'only a False/True pair is a spelling');
  assert.equal(toContract('Button', [draft({ name: 'On', type: 'boolean', default: false, axis: true, values: ['False', 'True'] })]).props.on.figmaValues, undefined, 'and False, True is the default: none written');
});

ok('every problem names its prop and field; a sound contract has none', () => {
  const good = [draft({ name: 'Size', type: 'enum', values: ['lg', 'md'], default: 'md' })];
  assert.deepEqual(problems('Button', good), []);
  const bad = [
    draft({ name: '', type: 'string' }),
    draft({ name: 'Size', type: 'enum', values: ['lg'], default: 'xl' }),
    draft({ name: 'size', type: 'enum', values: ['a', 'A'], default: 'a' })];
  const p = problems('', bad);
  assert.ok(p.some((x) => x.field === 'component'));
  assert.ok(p.some((x) => x.uid === bad[0].uid && x.field === 'name'));
  assert.ok(p.some((x) => x.uid === bad[1].uid && x.field === 'values'));
  assert.ok(!p.some((x) => x.uid === bad[1].uid && x.field === 'default'), 'one option is the problem; a default is not asked for until there are two to choose from');
  const off = draft({ name: 'Tone', type: 'enum', values: ['lg', 'md'], default: 'xl' });
  assert.ok(problems('X', [off]).some((x) => x.field === 'default'), 'with two options, a default that is neither is');
  assert.ok(p.some((x) => x.uid === bad[2].uid && /one prop in code/.test(x.message)), 'two names one key');
  assert.ok(p.some((x) => x.uid === bad[2].uid && /twice/.test(x.message)), 'two values one kebab');
});

ok('scope counts what Figma draws and code takes', () => {
  const s = scope([
    draft({ name: 'Size', type: 'enum', values: ['lg', 'md', 'sm'] }),
    draft({ name: 'State', type: 'enum', values: ['Rest', 'Hover', 'Focus', 'Press'], only: 'figma' }),
    draft({ name: 'Disabled', type: 'boolean', axis: true }),
    draft({ name: 'Show icon', type: 'boolean' }),
    draft({ name: 'Loading', type: 'boolean', only: 'code' }),
    draft({ name: 'Tone', type: 'enum', values: ['a', 'b'], only: 'code' })]);
  assert.equal(s.variants, 3 * 4 * 2, 'a code-only enum draws nothing');
  assert.equal(s.figmaProps, 1);
  assert.equal(s.codeProps, 5);
  assert.deepEqual(s.figmaOnly, ['State']);
  assert.deepEqual(s.codeOnly, ['Loading', 'Tone']);
  assert.equal(scope([]).variants, 1, 'no axes: one component, no set');
});

ok('one move function: up, down, to the ends, and out of range is a no-op', () => {
  const l = ['a', 'b', 'c', 'd'];
  assert.deepEqual(move(l, 2, 1), ['a', 'c', 'b', 'd']);
  assert.deepEqual(move(l, 0, 3), ['b', 'c', 'd', 'a']);
  assert.deepEqual(move(l, 3, -5), ['d', 'a', 'b', 'c']);
  assert.deepEqual(move(l, 9, 0), l);
  assert.deepEqual(l, ['a', 'b', 'c', 'd'], 'the input is not changed');
});

ok('seven kinds, each starting unnamed; a number and an event are code only; interaction states come from the settings', () => {
  assert.deepEqual(blocks().map((x) => [x.id, x.side]), [['enum', 'both'], ['boolean', 'both'], ['string', 'both'], ['number', 'code'], ['event', 'code'], ['instance', 'both'], ['slot', 'both'], ['state', 'figma']]);
  const st0 = blocks({ settings: { stateAxis: 'Interaction', pointerStates: ['Hover'] }, optionOrder: { Interaction: ['Idle', 'Hover', 'Loading'] } }).find((b) => b.id === 'state').make();
  assert.deepEqual([st0.values, st0.default, st0.only, kindOf(st0)], [['Idle', 'Hover'], 'Idle', 'figma', 'state'], 'interaction states, Figma only, from the project\'s own states');
  for (const x of blocks()) {
    const d = x.make();
    assert.equal(d.name, '', `${x.id} starts with no name`);
    assert.deepEqual(problems('X', [d]).map((p) => p.field), ['name'], `${x.id}: a name is the first thing it lacks`);
    if (x.id === 'state') continue;
    if (x.id === 'enum') assert.deepEqual(problems('X', [{ ...d, name: 'Tone' }]).map((p) => p.field), ['values'], 'an Options prop then asks for its options, not a default');
  }
  const ev = toContract('X', [{ ...blocks().find((b) => b.id === 'event').make(), name: 'On change' }]).props.onChange;
  assert.deepEqual(ev, { type: 'event', only: 'code' }, 'an event has no Figma name and no default');
  const num = toContract('X', [{ ...blocks().find((b) => b.id === 'number').make(), name: 'Max length', default: '120' }]).props.maxLength;
  assert.equal(num.default, 120);
  assert.equal(num.only, 'code');
  const st = interactionStates({ settings: { stateAxis: 'Interaction', pointerStates: ['Hover'] }, optionOrder: { Interaction: ['Idle', 'Hover', 'Loading'] } });
  assert.deepEqual(st, { pointer: ['Hover'], states: ['Idle', 'Hover'] }, 'Loading is a code prop, not a state');
  const busy = interactionStates({ settings: { stateAxis: 'State', pointerStates: ['Hover'] }, optionOrder: { State: ['Rest', 'Hover', 'Busy'] } });
  assert.deepEqual(busy.states, ['Rest', 'Hover'], 'so is any state the product sets, by whatever name the library gives it');
  assert.deepEqual(interactionStates({ settings: {}, optionOrder: { State: ['Rest', 'Hover'] } }), { pointer: [], states: [] }, 'settings that name no state axis give no states: the house\'s words never stand in');
  assert.notEqual(blocks()[0].make().uid, blocks()[0].make().uid, 'each made block is its own prop');
});

ok('library blocks: a name two contracts share, in its commonest form, in alphabetical order', () => {
  const lib = libraryBlocks([
    { component: 'A', props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md', figma: 'Size' }, label: { type: 'string', figma: 'Label' } } },
    { component: 'B', props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md', figma: 'Size' }, label: { type: 'string', figma: 'Label' } } },
    { component: 'C', props: { size: { type: 'enum', values: ['lg', 'md'], default: 'md', figma: 'Size' }, once: { type: 'boolean', figma: 'Once' } } }]);
  assert.deepEqual(lib.map((x) => x.label), ['Label', 'Size'], 'Once is one component\'s own');
  assert.equal(lib[1].hint, '3 components');
  assert.deepEqual(lib[1].make().values, ['md', 'sm']);
  assert.deepEqual(problems('X', [lib[1].make()]), []);
});

ok('a derived contract opened and written back loses nothing the editor does not own', () => {
  const derived = { contract: 1, component: 'Button', figma: { name: 'Button', key: 'k', id: '1:2' },
    props: { label: { type: 'string', figma: 'Label', sets: ['content/label'] }, showIcon: { type: 'boolean', default: false, figma: 'Show icon', shows: ['content/icon'] },
      disabled: { type: 'boolean', default: false, figma: 'Disabled' }, size: { type: 'enum', values: ['lg', 'md'], default: 'lg', figma: 'Size' } },
    anatomy: { root: { kind: 'container' } }, variants: [{ when: { size: 'md' }, set: { 'root.gap': 'Spacing/4' } }], invalid: [{ size: 'md', disabled: true }] };
  const r = fromContract(derived);
  const out = toContract(r.component, r.drafts, r.base);
  for (const k of ['figma', 'anatomy', 'variants', 'invalid']) assert.deepEqual(out[k], derived[k], k);
  assert.deepEqual(out.props.label.sets, ['content/label']);
  assert.deepEqual(out.props.showIcon.shows, ['content/icon']);
  assert.equal(r.drafts.find((d) => d.name === 'Disabled').axis, true, 'a boolean the left-out combinations name is a variant');
  assert.equal(r.drafts.find((d) => d.name === 'Show icon').axis, false, 'one they do not is a property');
  const fewer = toContract(r.component, r.drafts.filter((d) => d.name !== 'Disabled'), r.base);
  assert.deepEqual(fewer.invalid, [], 'a combination naming a removed prop goes');
  assert.deepEqual(fewer.variants, derived.variants, 'a layer naming only props still here stays');
});

ok('a code-only prop writes no axis, and only an enum carries a role', () => {
  const c = toContract('X', [draft({ name: 'Busy', type: 'boolean', axis: true, only: 'code' }), draft({ name: 'State', type: 'boolean', role: 'interaction', pointer: ['hover'] })]);
  assert.equal(c.props.busy.axis, undefined);
  assert.equal(c.props.state.role, undefined);
});

ok('the Kind menu: a plain kind keeps what fits; a code-only kind is code only, and leaving one is both sides again', () => {
  const all = blocks();
  const by = (id) => all.find((b) => b.id === id);
  const named = { ...by('enum').make(), name: 'Tone', values: ['a', 'b'], default: 'a', role: 'interaction', only: 'figma' };
  const asBool = applyKind(named, by('boolean'));
  assert.equal(asBool.type, 'boolean');
  assert.equal(asBool.default, false, 'a prop turned into an on/off starts as a new one does, whatever its old default was');
  assert.equal(applyKind(draft({ name: 'Busy', type: 'boolean' }), by('boolean')).default, null, 'an on/off whose default is not recorded stays so');
  assert.equal(applyKind({ ...named, default: null }, by('enum')).default, null, 'and so for options');
  const kind = (d, id) => applyKind(d, by(id));
  assert.equal(kind(kind(draft({ name: 'Busy', type: 'boolean', values: ['False', 'True'], default: true }), 'enum'), 'enum').default, 'True', 'an on/off\'s default names its option');
  assert.equal(kind(draft({ name: 'Busy', type: 'boolean', values: ['False', 'True'], default: null }), 'enum').default, null, 'one not recorded names none');
  assert.equal(kind(kind({ ...named, default: null }, 'string'), 'enum').default, null, 'nor does it come back as the first option');
  assert.equal(asBool.role, undefined, 'interaction states are an enum\'s, gone with it');
  assert.equal(asBool.uid, named.uid, 'the same prop, not a new one');
  const asEvent = applyKind({ ...named, only: 'both' }, by('event'));
  assert.equal(asEvent.only, 'code');
  assert.equal(applyKind(asEvent, by('string')).only, 'both');
  const lib = libraryBlocks([{ component: 'A', props: { disabled: { type: 'boolean', figma: 'Disabled', axis: true } } }, { component: 'B', props: { disabled: { type: 'boolean', figma: 'Disabled', axis: true } } }])[0];
  const fromLib = applyKind(by('boolean').make(), lib);
  assert.equal(fromLib.name, 'Disabled', 'a library prop names an unnamed one');
  assert.equal(fromLib.axis, true);
  const st = applyKind({ ...named, role: undefined, only: 'both' }, by('state'));
  assert.deepEqual([st.role, st.only, st.name], ['interaction', 'figma', 'Tone'], 'Interaction states bring their form and keep the name');
});

ok('a contract edited by hand is checked before it is read, each problem saying where', () => {
  const good = toContract('Button', [draft({ name: 'Size', type: 'enum', values: ['lg', 'md'], default: 'md' }), draft({ name: 'Label', type: 'string' })]);
  assert.deepEqual(contractProblems(good), []);
  const bad = { props: { size: { type: 'enum', values: ['lg'], figma: 'Size' }, tone: { type: 'colour' }, label: { type: 'string', figma: 'Title' }, on: { type: 'boolean', default: 'yes' } },
    anatomy: { root: { kind: 'container' }, a: { kind: 'box', parent: 'root' }, b: { kind: 'text', parent: 'nowhere', content: '{missing}' }, c: { kind: 'container', parent: 'd' }, d: { kind: 'container', parent: 'c' } } };
  const where = contractProblems(bad).map((p) => p.where);
  for (const w of ['props.size.values', 'props.tone.type', 'props.label', 'props.on.default', 'anatomy.a.kind', 'anatomy.b.parent', 'anatomy.b.content', 'anatomy.c.parent']) assert.ok(where.includes(w), w);
  assert.deepEqual(contractProblems([]).map((p) => p.where), ['']);
});

ok('derive\'s clipFolded is checked: a part each, a list of combinations of props by their values', () => {
  const c = toContract('Button', [draft({ name: 'Size', type: 'enum', values: ['lg', 'md'], default: 'md' })]);
  assert.deepEqual(contractProblems({ ...c, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'I' } }, clipFolded: { i: [{ size: 'lg' }, {}] } }), []);
  const where = contractProblems({ ...c, clipFolded: { i: 'all', j: [{ size: 'xl' }], k: [{ tone: 'x' }], l: [7] } }).map((p) => p.where);
  for (const w of ['clipFolded.i', 'clipFolded.j', 'clipFolded.j[0].size', 'clipFolded.k[0].tone', 'clipFolded.l[0]']) assert.ok(where.includes(w), `${w} in ${where}`);
  assert.deepEqual(contractProblems({ ...c, clipFolded: [] }).map((p) => p.where), ['clipFolded']);
});

ok('derive\'s outgrown is checked as clipFolded is', () => {
  const c = toContract('Button', [draft({ name: 'Size', type: 'enum', values: ['lg', 'md'], default: 'md' })]);
  assert.deepEqual(contractProblems({ ...c, anatomy: { root: { kind: 'container' } }, outgrown: { root: [{ size: 'lg' }] } }), []);
  assert.deepEqual(contractProblems({ ...c, anatomy: { root: { kind: 'container' } }, outgrown: { root: [{ size: 'xl' }], j: [{}] } }).map((p) => p.where), ['outgrown.root[0].size', 'outgrown.j']);
});

ok('derive\'s hugHeld is checked: a part\'s width or height each, a list of combinations', () => {
  const c = toContract('Button', [draft({ name: 'Size', type: 'enum', values: ['lg', 'md'], default: 'md' })]);
  assert.deepEqual(contractProblems({ ...c, anatomy: { root: { kind: 'container' }, i: { kind: 'container', parent: 'root' } }, hugHeld: { 'i.height': [{ size: 'lg' }], 'i.width': [{}] } }), []);
  const where = contractProblems({ ...c, hugHeld: { i: [{}], 'j.width': [{}], 'root.depth': [{}], 'root.height': [{ size: 'xl' }] } }).map((p) => p.where);
  for (const w of ['hugHeld.i', 'hugHeld.j.width', 'hugHeld.root.depth', 'hugHeld.root.height[0].size']) assert.ok(where.includes(w), `${w} in ${where}`);
});

ok('a suggestion is a prop most of the library\'s components with one of these also have', () => {
  const c = (component, ...names) => ({ component, props: Object.fromEntries(names.map((x) => [camel(x), { type: 'string', figma: x }])) });
  const lib = [c('A', 'Has value', 'Value', 'Label'), c('B', 'Has value', 'Value'), c('C', 'Has value', 'Label'), c('D', 'Label', 'Icon'), c('E', 'Icon')];
  assert.deepEqual(suggest(lib, ['Has value']), [{ name: 'Value', because: 'Has value', n: 2, of: 3 }, { name: 'Label', because: 'Has value', n: 2, of: 3 }]);
  assert.deepEqual(suggest(lib, ['Has value', 'Value']).map((x) => x.name), ['Label'], 'a prop on the page is never suggested');
  assert.deepEqual(suggest(lib, ['Icon']), [], 'one component in common is chance, not a pattern');
  assert.deepEqual(suggest(lib, []), [], 'nothing on the page, nothing to go on');
});

ok('a contract written here is one to-figma.mjs can plan a drawing of: Push to Figma\'s input', () => {
  const size = draft({ name: 'Size', type: 'enum', values: ['Large', 'Small'], default: 'Large' });
  const show = draft({ name: 'Show icon', type: 'boolean', default: false });
  const label = draft({ name: 'Label', type: 'string', default: 'Tag' });
  const p = plan(toContract('Fresh tag', [size, show, label]));
  assert.equal(p.name, 'Fresh tag');
  assert.deepEqual([p.axes, p.booleans.map((b) => b.figma), p.text.map(({ figma, default: d }) => ({ figma, default: d })), p.variants.length], [['Size'], ['Show icon'], [{ figma: 'Label', default: 'Tag' }], 2]);
  const two = draft({ name: 'State', type: 'enum', values: ['Rest', 'Focus'], default: 'Rest' });
  const withInvalid = { ...toContract('Fresh tag', [size, two]), invalid: [{ size: 'small', state: 'focus' }] };
  assert.equal(plan(withInvalid).variants.length, 3, 'a combination the contract says is not drawn is not drawn');
});

ok('a renamed prop carries its variants, invalid combinations and conditions; a removed one takes them with it', () => {
  const c = { contract: 1, component: 'B', props: { size: { type: 'enum', values: ['lg', 'sm'], default: 'lg', figma: 'Size' }, state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', figma: 'State' } },
    anatomy: {}, variants: [{ when: { size: 'sm' }, set: { 'root.radius': 'R/4' } }], invalid: [{ size: 'sm', state: 'focus' }], when: { ring: { size: ['lg'], state: ['focus'] } } };
  const r = fromContract(c);
  const renamed = r.drafts.map((d) => (d.name === 'Size' ? { ...d, name: 'Scale' } : d));
  const out = toContract('B', renamed, r.base);
  assert.deepEqual([out.variants[0].when, out.invalid[0], out.when.ring], [{ scale: 'sm' }, { scale: 'sm', state: 'focus' }, { scale: ['lg'], state: ['focus'] }]);
  const gone = toContract('B', r.drafts.filter((d) => d.name !== 'Size'), r.base);
  assert.deepEqual([gone.variants.length, gone.invalid.length, gone.when.ring], [0, 0, { state: ['focus'] }]);
});

ok('a contract too wide to list the combinations not drawn follows an edit of its props as one that lists them does', () => {
  const props = { size: { type: 'enum', values: ['lg', 'sm'], default: 'lg', figma: 'Size' }, tone: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Tone' }, state: { type: 'enum', values: ['rest', 'focus'], default: 'rest', figma: 'State' } };
  const listed = { contract: 1, component: 'B', props, anatomy: {}, variants: [], invalid: [{ size: 'sm', state: 'focus' }] };
  const said = { ...listed, invalid: null, drawn: [{ size: ['lg'] }, { size: ['sm'], state: ['rest'] }] };
  const drawnBy = (c, edit) => { const r = fromContract(c), out = toContract('B', edit(r.drafts), r.base); assert.deepEqual(contractProblems(out), []); return [out, plan(out).variants.map((v) => v.name).sort()]; };
  const values = (name, vs) => (ds) => ds.map((d) => (d.name === name ? { ...d, values: vs } : d));
  for (const [what, edit, count] of [['nothing', (ds) => ds, 6], ['a value added', values('Size', ['lg', 'sm', 'xl']), 10], ['one to a prop no entry of the list names', values('Tone', ['a', 'b', 'c']), 9], ['a value gone', values('Size', ['lg', 'md']), 8], ['a prop renamed', (ds) => ds.map((d) => (d.name === 'Size' ? { ...d, name: 'Scale' } : d)), 6]]) {
    const [a, b] = [drawnBy(listed, edit), drawnBy(said, edit)];
    assert.deepEqual([b[1], b[1].length], [a[1], count], what);
  }
  // (asked of any combination with it, a value gone is drawn nowhere)
  assert.deepEqual(drawnBy(said, values('Size', ['lg', 'md']))[0].drawn, [{ size: ['lg', 'md'] }, { size: ['md'], state: ['rest'] }]);
  assert.deepEqual(drawnBy(listed, values('Size', ['lg', 'md']))[0].invalid, []);
  const lists = { ...listed, invalid: [{ size: ['sm', 'lg'], state: ['focus'] }] };
  assert.deepEqual(drawnBy(lists, values('Size', ['lg', 'md']))[0].invalid, [{ size: ['lg'], state: ['focus'] }], 'a list of values keeps those still here alone');
});

ok('what a contract says of the combinations drawn is a list of them, by props and values it has', () => {
  const c = { contract: 1, component: 'B', props: { size: { type: 'enum', values: ['lg', 'sm'], default: 'lg', figma: 'Size' }, on: { type: 'boolean', figma: 'On' } }, anatomy: {}, variants: [] };
  const where = (more) => contractProblems({ ...c, ...more }).map((p) => p.where);
  assert.deepEqual([where({ invalid: null, drawn: [{ size: ['lg'], on: [true, false] }, {}] }), where({ invalid: [{ size: 'sm', on: true }] }), where({ invalid: null })], [[], [], []]);
  assert.deepEqual(where({ invalid: null, drawn: 'x' }), ['drawn']);
  assert.deepEqual(where({ invalid: null, drawn: ['x', { size: ['xl'] }, { tone: ['a'] }, { size: [] }] }), ['drawn[0]', 'drawn[1].size', 'drawn[2].tone', 'drawn[3].size']);
  assert.deepEqual(where({ invalid: { size: 'sm' } }), ['invalid']);
});

ok('a default the contract could not say leaves its list once it is given, and stays, under the new key, while it is not', () => {
  const gap = (at, kind) => ({ at, kind, why: 'w' });
  const c = { contract: 1, component: 'B', props: { busy: { type: 'boolean', figma: 'Busy' }, open: { type: 'boolean', figma: 'Open' } }, anatomy: {}, unstated: { gaps: [gap('props.busy.default', 'boolean-default'), gap('props.open.default', 'boolean-default'), gap('icon.content', 'slot-property')], assisted: {} } };
  const saved = (edit) => { const r = fromContract(c); return toContract('B', edit(r.drafts), r.base).unstated.gaps.map((g) => g.at); };
  assert.deepEqual(saved((ds) => ds), ['props.busy.default', 'props.open.default', 'icon.content']);
  assert.deepEqual(saved((ds) => ds.map((d) => (d.name === 'Busy' ? { ...d, default: false } : { ...d, name: 'Shown', figma: 'Shown' }))), ['props.shown.default', 'icon.content']);
  assert.deepEqual(saved((ds) => ds.filter((d) => d.name !== 'Busy')), ['props.open.default', 'icon.content']);
  assert.deepEqual(saved((ds) => ds.filter((d) => d.name !== 'Open').map((d) => ({ ...d, name: 'Open', figma: 'Open' }))), ['props.open.default', 'icon.content'], 'a prop that takes a removed one\'s name brings its own gap, once');
  assert.deepEqual(saved((ds) => ds.map((d) => (d.name === 'Busy' ? applyKind(d, blocks().find((b) => b.id === 'event')) : d))), ['props.open.default', 'icon.content'], 'an event has no default to miss');
  const text = { ...c, props: { label: { type: 'string', figma: 'Label' } }, unstated: { gaps: [null, gap('props.label.default', 'text-default')], assisted: {} } };
  const as = (id) => { const r = fromContract(text); return (toContract('B', r.drafts.map((d) => applyKind(d, blocks().find((b) => b.id === id))), r.base).unstated || { gaps: [] }).gaps.filter(Boolean).map((g) => g.kind); };
  assert.deepEqual(['event', 'slot', 'number', 'instance', 'boolean'].map((id) => as(id).length), [0, 0, 0, 0, 0], 'a text\'s missing default is a text\'s alone');
  const one = fromContract({ ...c, unstated: { gaps: [gap('props.busy.default', 'boolean-default')], assisted: {} } });
  assert.equal('unstated' in toContract('B', one.drafts.map((d) => ({ ...d, default: true })), one.base), false, 'nothing left unsaid, no list');
});

ok('a malformed variant is refused, said where it is, before it can break the page', () => {
  const base = { contract: 1, component: 'X', props: { size: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Size' } }, anatomy: {} };
  const where = (variants) => contractProblems({ ...base, variants }).map((p) => p.where);
  assert.deepEqual(where([{ add: { x: { kind: 'graphic' } } }]), ['variants[0].when']);
  assert.deepEqual(where([{ when: { size: 'b' }, add: { x: null } }]), ['variants[0].add.x']);
  assert.deepEqual(where([null]), ['variants[0]']);
  assert.deepEqual([where([{ when: { size: 'b' }, add: { x: [] } }]), where([{ when: { size: 'b' }, add: { x: { order: 0 } } }])], [['variants[0].add.x'], ['variants[0].add.x']]);
  assert.deepEqual(where([{ when: { size: 'b' }, set: { 'root.radius': 'R' } }]), []);
});

ok('a contract whose props camel-case alike (a boolean and its text, derive told apart) opens and saves with both', () => {
  const c = { contract: 1, component: 'Header', props: { title: { type: 'string', default: 'Hi', figma: '↳ ✏️ title' }, showTitle: { type: 'boolean', default: true, figma: 'title' }, trigger: { type: 'boolean', default: false, figma: 'Trigger ' } }, anatomy: { root: { kind: 'container' } } };
  assert.deepEqual(contractProblems(c), [], 'the ids are the ones derive makes');
  const r = fromContract(c);
  const back = toContract(r.component, r.drafts, r.base);
  assert.deepEqual(Object.keys(back.props).sort(), ['showTitle', 'title', 'trigger']);
  assert.equal(back.props.trigger.figma, 'Trigger ', 'a Figma name kept as the library spells it, its trailing space too');
});

ok('a name the element or the framework keeps is warned of, with what and the name code takes; the rest is left alone', () => {
  const d = (name, more = {}) => draft({ name, type: 'enum', values: ['a', 'b'], ...more });
  assert.equal(nameClash(d('Type'), [], { facts: { elements: ['button'] } }), 'type is an HTML attribute of <button>. Code will use typeOption.');
  assert.equal(nameClash(d('Type'), [], { facts: { elements: ['div'] } }), '', 'a div takes no type');
  assert.match(nameClash(d('Type'), [], { facts: { elements: ['div', 'input'] } }), /<input>/, 'a clash on any of its elements counts');
  // no element stated: only what every element takes, or the framework keeps
  assert.equal(nameClash(d('Type')), '');
  assert.equal(nameClash(d('Title', { type: 'string' })), 'title is an HTML attribute of every element. Code will use titleOption.');
  assert.equal(nameClash(d('Key'), [], { framework: 'react' }), 'key is a name React keeps for itself. Code will use keyOption.');
  assert.equal(nameClash(d('Key')), '');
  assert.equal(nameClash(d('Children', { type: 'slot' }), [], { framework: 'react' }), '', 'what is put inside is children');
  // a name another prop has is never the one said
  assert.match(nameClash(d('Type'), [d('Type option')], { facts: { elements: ['button'] } }), /Code will use typeOption2\./);
  // a name that came from code is kept: no other is said
  assert.equal(nameClash(d('Type'), [], { facts: { elements: ['button'] }, fromCode: true }), 'type is an HTML attribute of <button>.');
  // the element's own, and Figma's alone
  assert.equal(nameClash(d('Disabled', { type: 'boolean' }), [], { facts: { elements: ['button'], disabled: 'disabled' } }), '');
  assert.equal(nameClash(d('Placeholder', { type: 'string', was: 'placeholder' }), [], { facts: { elements: ['input', 'div'], input: { placeholder: 'placeholder' } } }), '');
  assert.equal(nameClash(d('Type', { only: 'figma' }), [], { facts: { elements: ['button'] } }), '');
  assert.deepEqual(problems('Chip', [d('Title', { default: 'a' })]), [], 'a warning stops nothing');
});

// swaps of one part, one for each size, are one prop in code (code-names.mjs mergedSwaps): the merged name is the one that clashes
ok('swaps that merge are warned of by the name code gives them, on the first in the order they stand, and never where each stays its own', () => {
  const swap = (figma, on) => ({ type: 'instance', figma, swaps: [on] }), icon = (by) => ({ kind: 'instance', parent: 'root', component: 'Icon/plus', key: 'plus', ...(by && { swappedBy: by }) });
  const size = { type: 'enum', values: ['s', 'm'], default: 's', figma: 'Size' };
  const made = (props, anatomy, variants = [], more = {}) => recordSettings({ contract: 1, component: 'It', props: { size, ...props }, anatomy: { root: { kind: 'container' }, ...anatomy }, variants, ...more }, HOUSE);
  const said = (c, turn = itself, framework = 'react') => { const drafts = turn(fromContract(c).drafts), facts = nameFactsOf(c); return Object.fromEntries(drafts.map((d) => [d.name, nameClash(d, drafts, { facts, framework, fromCode: facts.coded })]).filter(([, w]) => w)); };
  const code = (c) => argsOf(c, {}, JS, contractSettings(c)).props.map((x) => x.name);
  const warned = 'title is an HTML attribute of every element. Code will use titleOption.';
  const by = [{ when: { size: 'm' }, set: { 'icon.swappedBy': 'title20' } }], both = { title16: swap('Title (16)', 'icon'), title20: swap('Title (20)', 'icon') }, c = made(both, { icon: icon('title16') }, by);
  assert.deepEqual([code(c), said(c)], [['size', 'titleOption'], { 'Title (16)': warned }]);
  assert.deepEqual(said(c, (ds) => [...ds].reverse()), { 'Title (20)': warned }, 'moved first, it is the one that stays');
  // renamed as it is typed, before it is saved
  const icons = made({ icon16: swap('Icon (16)', 'icon'), icon20: swap('Icon (20)', 'icon') }, { icon: icon('icon16') }, [{ when: { size: 'm' }, set: { 'icon.swappedBy': 'icon20' } }]);
  assert.deepEqual([code(icons), said(icons)], [['size', 'icon'], {}]);
  assert.deepEqual(said(icons, (ds) => ds.map((d) => ({ ...d, name: d.name.replace('Icon', 'Title') }))), { 'Title (16)': warned });
  // the next name code has free
  const taken = made({ ...both, titleOption: { type: 'string', default: 'x', figma: 'Title option' } }, { icon: icon('title16') }, by);
  assert.deepEqual([code(taken).includes('titleOption2'), /titleOption2\.$/.test(said(taken)['Title (16)'])], [true, true]);
  // each its own: another glyph where each drives, one alone, and a prop that has the bare name already
  const glyphs = made(both, { icon: icon('title16') }, [{ when: { size: 'm' }, set: { 'icon.swappedBy': 'title20', 'icon.key': 'other' } }]);
  assert.deepEqual([code(glyphs), said(glyphs)], [['size', 'title16', 'title20'], {}]);
  const one = made({ title16: both.title16 }, { icon: icon('title16') });
  assert.deepEqual([code(one), said(one)], [['size', 'title16'], {}]);
  const has = made({ ...both, title: { type: 'string', default: 'x', figma: 'Title' } }, { icon: icon('title16') }, by);
  assert.deepEqual([code(has), said(has)], [['size', 'title16', 'titleOption'], { Title: warned }]);
});

// every name an owner says HTML, ARIA, the DOM, a framework or the generated function keeps, on every shape of component,
// in every framework: the editor warns of exactly those the converter renames, and says the name it gives
ok('the editor warns of a name exactly where code renames it, and says the same name', () => {
  const names = new Set(['size', 'label', 'disabled', 'value', 'placeholder', ...htmlNames().global, ...['button', 'input', 'a', 'dialog'].flatMap(attributesOf), ...ariaNames(), 'role',
    ...Object.values(FRAMEWORK_NAMES).filter((f) => f.reserved).flatMap((f) => [...f.reserved, ...Object.keys(f.spelt)]), ...HANDLERS, ...[JS, PHP].flatMap((l) => [...l.own, ...l.bound, ...l.args, ...l.kept])].map(camel));
  const frame = { root: { kind: 'container' }, t: { kind: 'text', parent: 'root', content: 'x' } };
  const entry = { props: { filled: { type: 'boolean', default: false, figma: 'Filled' }, placeholder: { type: 'string', default: 'Search', figma: 'Placeholder', sets: ['placeholder'] }, value: { type: 'string', default: 'Ada', figma: 'Value', sets: ['value'] } },
    anatomy: { root: frame.root, placeholder: { kind: 'text', parent: 'root', content: 'Search' } }, variants: [{ when: { filled: true }, add: { value: { kind: 'text', parent: 'root', content: 'Ada' } }, remove: ['placeholder'] }] };
  const shapes = { box: {}, button: { on: 'button' }, icon: { on: 'button', anatomy: { root: frame.root } }, entry, misspelt: { on: 'buton' } };
  const kinds = { enum: { type: 'enum', values: ['a', 'b'], default: 'a' }, boolean: { type: 'boolean', default: false }, string: { type: 'string', default: 'x' }, slot: { type: 'slot' }, event: { type: 'event' } };
  const apart = [], seen = { warned: 0, quiet: 0 };
  for (const [sh, x] of Object.entries(shapes)) for (const coded of [false, true]) for (const [kind, p] of Object.entries(kinds)) for (const name of names) {
    const made = (props) => recordSettings({ contract: 1, component: 'It', ...(coded && { code: { from: 'code', governed: false } }), props, anatomy: x.anatomy || frame, variants: x.variants || [] }, { ...HOUSE, elements: x.on ? { It: x.on } : {}, textEntry: { placeholder: 'Placeholder', value: 'Value' } });
    if ((x.props || {})[name]) continue;
    const before = made({ ...(x.props || {}) }), c = made({ [name]: { ...p, figma: name }, ...(x.props || {}) }), { drafts } = fromContract(c);
    for (const framework of ['react', 'web-components', 'kirby']) {
      const { props, left } = argsOf(c, {}, langOf(framework), contractSettings(c)), arg = [...props, ...left].find((y) => y.key === name);
      const code = coded ? !!(arg && (arg.renamed || takenBy(c, arg, langOf(framework)))) : !!(arg && arg.renamed);
      // (read with the prop in it, and typed new into a component without it)
      for (const [how, facts, d] of [['read', nameFactsOf(c), drafts.find((y) => y.was === name)], ['typed', nameFactsOf(before), draft({ ...drafts.find((y) => y.was === name), was: undefined })]]) {
        const said = nameClash(d, how === 'read' ? drafts : drafts.filter((y) => y.was !== name), { facts, framework, fromCode: facts.coded });
        seen[said ? 'warned' : 'quiet']++;
        const to = (/Code will use (\S+)\.$/.exec(said) || [])[1] || null;
        if (!!said !== code || to !== (arg && arg.renamed ? arg.name : null)) apart.push(`${sh} ${kind} ${name} ${framework}${coded ? ' coded' : ''} ${how}: ${said || 'quiet'} | ${arg ? arg.name : 'none'}`);
      }
    }
  }
  assert.deepEqual(apart.slice(0, 12), [], `${apart.length} apart`);
  // and the entry's own words, its flag and a button's Disabled are left alone
  const c = recordSettings({ contract: 1, component: 'It', ...entry }, { ...HOUSE, textEntry: { placeholder: 'Placeholder', value: 'Value' } }), { drafts } = fromContract(c);
  for (const d of drafts) assert.equal(nameClash(d, drafts, { facts: nameFactsOf(c), framework: 'react' }), '', d.name);
  assert.ok(seen.warned > 5000 && seen.quiet > 5000, JSON.stringify(seen));
});

ok('a stored word is the option it names, whatever its case, and no other', () => {
  const named = (list, word) => P.optionNamed?.(list, word);
  assert.equal(named(['Neutral', 'Accent'], 'accent'), 'Accent', 'a stored word is the option it names, whatever its case');
  assert.equal(named(['a', 'A'], 'A'), 'A', 'the one written so first');
  assert.equal(named(['-50', '50'], '-50'), '-50', 'a sign is no case');
  assert.equal(named(['Neutral'], 'Loud'), 'Loud', 'a word no option has stays as it is');
});

console.log(`${n} passed`);
