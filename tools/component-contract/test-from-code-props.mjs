#!/usr/bin/env node
// tools/component-contract/from-code.mjs: which value of a prop or swap a reading takes, and a placed layer's box fields and
// stacking beside the design's. No browser.
import { sourceOf } from './source-of.mjs';
import { asFigma, cornerOf, cornersOf, zeroTokens, carries, axisValueOf, attrsByArg, restStated, defaultsByArg, placedAxes, asDesignSwaps, selfSlotControl, slotProp, dropPlaced, glyphSwaps, figmaNameIn, asShape, drawnShape, placedHere, layerShown, shownState, aroundGone, drawnAtZero, markFill, glyphless, seeThrough, withsOf, wrapGlyph, wholeShadowStyle, boundText, keepsName, modeKeysOf, shownRead, stackLikeDesign, assistsOf, joinedPropKeys, stackPaths } from './from-code.mjs';
import { createRequire } from 'node:module';
const { expand, byComponentName } = createRequire(import.meta.url)('./derive.cjs');
import { shadowKey } from '../parity/external.mjs';
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { tokenTable, designTokenFor } from './from-code-looks.mjs';

import { barePx } from './from-code-boxes.mjs';
import * as propsRead from './from-code-props.mjs';
const { propSwaps, swapsRead } = propsRead;
import { propsOf } from './to-markup-props.mjs';
import { always } from '../shared/fixtures/answers.mjs';

{
  const state = { default: {}, loading: { loading: true }, disabled: { disabled: true } };
  // covers from-code: variant
  ok('an axis takes the value whose args the host carries', axisValueOf(state, { loading: '' }) === 'loading');
  // a prop the markup renames in code (Type as typeOption) is carried on its host under its own name, type="square"
  { const axes = attrsByArg({ isDisabled: { false: {}, true: { isDisabled: true } } }, [{ key: 'isDisabled', name: 'isDisabled', native: true, attr: false }]), at = (o) => placedAxes(axes, null, { appearance: 'primary' }, o).w.isDisabled;
    ok("a placed component whose control says disabled is read at its design's disabled value, whatever the design calls that prop", at({ innerDisabled: true }) === 'true' && at({}) === 'false', JSON.stringify([at({ innerDisabled: true }), at({})])); }
  { const axes = attrsByArg({ Type: { Round: {}, Square: { typeOption: 'square' } } }, [{ key: 'type', name: 'typeOption', renamed: 'type', attr: true }]);
    ok('a renamed prop\'s arg is read by the attribute its host carries it as', axisValueOf(axes.Type, { type: 'square' }) === 'Square' && axisValueOf(axes.Type, {}) === undefined); }
  ok('an inner control\'s disabled counts only where the host says none: a busy loading button stays loading', axisValueOf(state, { loading: '' }, true) === 'loading' && axisValueOf(state, {}, true) === 'disabled');
  // (2026-12-11, no guesses: a prop the code does not pass stays absent, held by the compare to the contract's default)
  { const held = { Rest: { state: 'rest' }, Focus: { pseudo: 'focus-visible' }, Chosen: { state: 'chosen' }, 'Focus chosen': { pseudo: 'focus-visible', state: 'chosen' } }, at = (a, ps) => axisValueOf(held, a, false, ps);
    ok('an element focused over a value it holds is the state that says both, neither the value nor the plain focus',
      at({ state: 'chosen' }, 'focus-visible') === 'Focus chosen' && at({ state: 'chosen' }) === 'Chosen' && at({}, 'focus-visible') === 'Focus', JSON.stringify([at({ state: 'chosen' }, 'focus-visible'), at({ state: 'chosen' }), at({}, 'focus-visible')]));
    ok('…and a mapping with only the state that says both reads no plain focus as it', axisValueOf({ Rest: {}, 'Focus chosen': held['Focus chosen'] }, {}, false, 'focus-visible') !== 'Focus chosen'); }
  ok('no args carried is no value: never the one that asks for none', axisValueOf(state, {}) === undefined
    && axisValueOf({ Off: {}, On: { loading: true } }, { 'data-loading': 'false' }) === 'Off' && axisValueOf(state, { 'data-loading': 'false' }) === 'default' && axisValueOf({ Off: {}, On: { disabled: true } }, {}) === 'Off');
  // an enum's arg the host states at a value no other takes is that axis stated at the one that asks for none: the
  // generated markup writes every enum prop (data-spacing-deprecated="none"), so a held icon's `none`, overriding the
  // `spacious` its placed main gives that part, is read and survives the second leg (2026-12-20, a date picker's clear icon)
  // (only at the arg's own default in its contract, the value toParity gives no args: a value stated that is no other
  // value's, a bogus one or a hand-written size="sm" against a default md, says nothing; no contract, no default read)
  { const sp = { none: {}, 'spacious (24px)': { spacingDeprecated: 'spacious-24px' } }, d = { spacingDeprecated: 'none' };
    ok('an enum arg stated at its contract default reads as the value that asks for none', axisValueOf(sp, { 'data-spacing-deprecated': 'none' }, false, null, d) === 'none'
      && axisValueOf(sp, { 'data-spacing-deprecated': 'spacious-24px' }, false, null, d) === 'spacious (24px)' && axisValueOf(sp, {}, false, null, d) === undefined);
    ok('an enum arg stated at a value that is not its default reads as nothing: never the no-args value', axisValueOf(sp, { 'data-spacing-deprecated': 'bogus' }, false, null, d) === undefined
      && axisValueOf(sp, { 'data-spacing-deprecated': 'none' }) === undefined
      && axisValueOf({ md: {}, lg: { size: 'lg' } }, { size: 'sm' }, false, null, { size: 'md' }) === undefined && axisValueOf({ md: {}, lg: { size: 'lg' } }, { size: 'md' }, false, null, { size: 'md' }) === 'md'); }
  { const three = { none: {}, compact: { spacing: 'compact' }, spacious: { spacing: 'spacious' } }, d = { spacing: 'none' };
    ok('a three-value enum reads its default as the no-args value, another stated as itself', axisValueOf(three, { 'data-spacing': 'none' }, false, null, d) === 'none'
      && axisValueOf(three, { 'data-spacing': 'compact' }, false, null, d) === 'compact' && axisValueOf(three, { 'data-spacing': 'roomy' }, false, null, d) === undefined); }
  { const props = [{ key: 'type', name: 'typeOption', renamed: 'type', attr: true }];
    const axes = attrsByArg({ Type: { Round: {}, Square: { typeOption: 'square' } } }, props), d = defaultsByArg({ props: { type: { type: 'enum', values: ['round', 'square'], default: 'round' }, label: { type: 'string' } } }, props);
    ok('a renamed arg\'s default is keyed as its host carries it, and read there', JSON.stringify(d) === '{"type":"round"}' && axisValueOf(axes.Type, { type: 'round' }, false, null, d) === 'Round'
      && axisValueOf(axes.Type, { type: 'oval' }, false, null, d) === undefined && JSON.stringify(defaultsByArg({ props: { size: { default: 'md' } } })) === '{"size":"md"}'); }
  // (a rename the module records and the writer no longer makes: the default is keyed as the axes are, by the record)
  { const props = [{ key: 'type', name: 'type', attr: true }], recorded = { typeOption: 'type' }, c = { props: { type: { type: 'enum', values: ['round', 'square'], default: 'round' } } };
    const old = [{ key: 'kind', name: 'kindNow', attr: true }], oldC = { props: { kind: { type: 'enum', values: ['a', 'b'], default: 'a' } } }, was = { kindOption: 'kind' };
    const axes = attrsByArg({ Kind: { A: {}, B: { kindOption: 'b' } } }, old, was), d = defaultsByArg(oldC, old, was);
    ok('a default is keyed by the rename the module records, as the axes are, whatever the writer names it today', JSON.stringify(defaultsByArg(c, props, recorded)) === '{"type":"round"}' && JSON.stringify(d) === '{"kind":"a"}' && axisValueOf(axes.Kind, { kind: 'a' }, false, null, d) === 'A', JSON.stringify(d)); }
  { const fe = { Rest: {}, Strong: { emphasis: true, tone: 'bold' } }, d = { tone: 'plain' };
    ok('a value asking a flag and an enum is stated off by its enum at its default alone', axisValueOf(fe, { 'data-tone': 'plain' }, false, null, d) === 'Rest'
      && axisValueOf(fe, { 'data-tone': 'loud' }, false, null, d) === undefined && restStated([{ emphasis: true, tone: 'bold' }], { 'data-tone': 'plain' }, null) === false); }
  // (the walk's placed instance, ~the instance branch: its contract's default read through placedAxes, axes and combinations)
  { const fc = { props: { spacing: { type: 'enum', values: ['none', 'spacious-24px'], default: 'none' } } }, d = defaultsByArg(fc);
    const axes = { Spacing: { none: {}, 'spacious (24px)': { spacing: 'spacious-24px' } } };
    const combos = { 'Spacing=none': {}, 'Spacing=spacious (24px)': { args: { spacing: 'spacious-24px' } } };
    ok('a placed instance stating its contract default reads that axis at the no-args value, axes and combinations alike', placedAxes(axes, null, { 'data-spacing': 'none' }, { defaults: d }).w.Spacing === 'none'
      && placedAxes(axes, null, { 'data-spacing': 'bogus' }, { defaults: d }).w.Spacing === undefined && placedAxes(axes, null, { 'data-spacing': 'none' }).w.Spacing === undefined
      && placedAxes(null, combos, { 'data-spacing': 'none' }, { defaults: d }).w.Spacing === 'none' && placedAxes(null, combos, { 'data-spacing': 'spacious-24px' }, { defaults: d }).w.Spacing === 'spacious (24px)'
      && placedAxes(null, combos, { 'data-spacing': 'bogus' }, { defaults: d }).w.Spacing === undefined && placedAxes(null, combos, {}, { defaults: d }).w.Spacing === undefined); }
  // a placed component its holder's pointer state forwards one to (forwardedAt): the value the mapping takes at the
  // pseudo-class the reader forced on it, never one it did not force, and an attribute's value first
  { const st = { Rest: {}, Hover: { pseudo: 'hover' }, Focus: { pseudo: 'focus-visible' }, Disabled: { disabled: true } };
    // covers from-code: state-hover state-focus state-disabled
    ok('a placed component forced to a pointer state reads as that state', axisValueOf(st, {}, false, 'hover') === 'Hover' && axisValueOf(st, {}, false, 'focus-visible') === 'Focus'
      && axisValueOf(st, {}) === 'Rest' && axisValueOf(st, {}, false, 'active') === 'Rest' && axisValueOf(st, { disabled: '' }, false, 'hover') === 'Disabled'); }
  // a state whose default asks for its attribute (to-markup fcc6d949e), on a select its holder forces to hover: the forced
  // state beats the default alone, never a stated other value; and no axis is read off another arg's attribute
  { const st = { default: { state: 'default' }, hover: { pseudo: 'hover' }, focus: { pseudo: 'focus-visible' }, disabled: { state: 'disabled' } };
    const taken = new Set(['state', 'appearance']);
    ok('a pointer state forced on a placed component beats a match on its axis\'s default value alone, never another stated value',
      axisValueOf(st, { 'data-appearance': 'default' }, false, 'hover', null, { dflt: 'default', taken }) === 'hover'
      && axisValueOf(st, { state: 'default' }, false, 'focus-visible', null, { dflt: 'default', taken }) === 'focus'
      && axisValueOf(st, { state: 'disabled' }, false, 'hover', null, { dflt: 'default', taken }) === 'disabled'
      && axisValueOf(st, { state: 'default' }, false, null, null, { dflt: 'default', taken }) === 'default');
    ok('a value read off a data attribute holding it is never another arg\'s own attribute (data-appearance is no state)',
      !carries({ 'data-appearance': 'default' }, 'state', 'default', taken) && axisValueOf(st, { 'data-appearance': 'default' }, false, null, null, { taken }) === undefined
      && carries({ 'data-hierarchy': 'primary' }, 'variant', 'primary', new Set(['variant'])) && !carries({ 'data-is-open': 'x' }, 'kind', 'x', new Set(['isOpen']))); }
  const design = { icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['icon'] }, icon20: { type: 'instance', figma: 'Icon (20)', swaps: ['icon'] }, label: { type: 'text', figma: 'Label' }, label2: { type: 'instance', figma: 'Label 2' } };
  const got = asDesignSwaps({ icon: { type: 'string', code: 'icon' }, label: { type: 'string', code: 'label' } }, design);
  // covers from-code: instance-swap
  ok('a string icon the writer merged reads back as each size\'s swap', got.icon16?.type === 'instance' && got.icon20?.code === 'icon' && !got.icon);
  ok('a string the design holds as text stays text, though an instance shares its name', got.label?.type === 'string' && !got.label2);
  // (a swap of another name the mapping joins to the code's string: Icon swap, joined to icon by joinProp)
  { const sw = asDesignSwaps({ icon: { type: 'string', code: 'icon' } }, { iconSwap: { type: 'instance', figma: 'Icon swap', swaps: ['icon'] } }, {}, { iconSwap: { code: 'icon', fixed: undefined } });
    ok('a string icon the mapping joins to a swap of another name reads back as that swap', sw.iconSwap?.type === 'instance' && sw.iconSwap.code === 'icon' && !sw.icon); }
  // (one layer two swaps drive in turn, an icon per size: the reading holds the glyph alike at both, so only the design
  // says which drives it where; without it the markup drawn from the reading took the one `icon` for two props, 2026-12-23)
  { const drawn = { component: 'Tile', props: { size: { type: 'enum', values: ['md', 'sm'], figmaValues: ['md', 'sm'], default: 'md', figma: 'Size' }, icon20: { type: 'instance', figma: 'Icon (20)', swaps: ['icon'] }, icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['icon'] } },
      anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/plus', key: 'k-plus', swappedBy: 'icon20' } }, variants: [{ when: { size: 'sm' }, set: { 'icon.swappedBy': 'icon16' } }] };
    const reading = (variants = []) => ({ component: 'Tile', props: { size: drawn.props.size, icon: { type: 'string', code: 'icon' } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/plus', key: 'k-plus' } }, variants });
    const iconsOf = (c) => propsOf(c).filter((x) => x.type === 'icon').map((x) => x.name).join();
    const by = (c, size) => (expand(c, { size }).icon || {}).swappedBy;
    const label = { icon: [{ instance: 'Icon (20)', key: 'icon20', swaps: ['icon'] }, { instance: 'Icon (16)', key: 'icon16', swaps: ['icon'] }] };
    const trip = (labelled, design = drawn, variants) => { const r = reading(variants); if (labelled) propSwaps(r.props, label, r, { icon: 'Icon/plus' }, {}); asDesignSwaps(r.props, design.props, r, {}, design); return r; };
    const [plain, said] = [trip(false), trip(true)], sized = trip(true, drawn, [{ when: { size: 'sm' }, set: { 'root.width': 16 } }]);
    ok('two swaps of one layer, a size each, stay the design\'s one icon on the second trip: the reading says which drives it at each size, the module\'s label read or not',
      iconsOf(drawn) === 'icon' && [plain, said, sized].every((r) => iconsOf(r) === 'icon' && by(r, 'md') === 'icon20' && by(r, 'sm') === 'icon16') && sized.variants.length === 1, JSON.stringify([iconsOf(drawn), iconsOf(plain), iconsOf(said), plain, said, sized]));
    const silent = trip(true, { ...drawn, anatomy: { ...drawn.anatomy, icon: { ...drawn.anatomy.icon, swappedBy: undefined } }, variants: [] });
    const unread = trip(true, { ...drawn, variants: [{ when: { tone: 'x' }, set: { 'icon.swappedBy': 'icon16' } }] });
    ok('…where the design says no driver, or says one at a prop the reading lacks, the reading says none',
      ![silent, unread].some((r) => JSON.stringify(r).includes('swappedBy')) && silent.variants.length === 0, JSON.stringify([silent, unread]));
    // (the code fixing another glyph at one size: the swap the design names there gives plus, so it does not drive the minus)
    const fixes = (set) => trip(true, drawn, [{ when: { size: 'sm' }, set }]), other = [fixes({ 'icon.component': 'Icon/minus', 'icon.key': 'k-minus' }), fixes({ 'icon.component': 'Icon/minus', 'icon.key': null })];
    // (…and at another prop than the one the design's driver turns on, the design's own or one only the code has: 2026-12-23)
    for (const own of [true, false]) { const tone = { type: 'enum', values: ['a', 'b'], figmaValues: ['a', 'b'], default: 'a', figma: 'Tone' }, r = reading([{ when: { tone: 'b' }, set: { 'icon.component': 'Icon/minus', 'icon.key': 'k-minus' } }]), design = own ? { ...drawn, props: { ...drawn.props, tone } } : drawn;
      r.props.tone = tone; asDesignSwaps(r.props, design.props, r, {}, design); other.push(r); }
    ok('…where the code draws a glyph the design\'s driver does not give, the reading names no driver, so the difference shows',
      other.every((r) => !JSON.stringify([r.anatomy, r.variants]).includes('swappedBy') && expand(r, { size: 'sm', tone: 'b' }).icon.component === 'Icon/minus'), JSON.stringify(other)); }
  // (one layer two swaps drive in turn, an icon per size: the module's label says which drives it where, read with no
  // design at hand: three products' icons per size stood on the design's word for it, 2026-12-23)
  { const size = { type: 'enum', values: ['md', 'sm'], figmaValues: ['md', 'sm'], default: 'md', figma: 'Size' }, by = (c, w) => (expand(c, w).icon || {}).swappedBy;
    const label = (sm) => ({ icon: [{ instance: 'Icon (20)', key: 'icon20', swaps: ['icon'], drives: [{ layer: 'icon' }] }, { instance: 'Icon (16)', key: 'icon16', swaps: ['icon'], drives: sm }] });
    const read = (said, variants = []) => { const r = { component: 'Tile', props: { size, icon: { type: 'string', code: 'icon' } }, anatomy: { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icon/plus', key: 'k-plus' } }, variants }; propSwaps(r.props, said, r, { icon: 'Icon/plus' }, {}); return r; };
    const at = label([{ layer: 'icon', when: { size: 'sm' } }]), r = read(at), sized = read(at, [{ when: { size: 'sm' }, set: { 'root.width': 16 } }]);
    const added = { component: 'Tile', props: { size, icon: { type: 'string', code: 'icon' } }, anatomy: { root: { kind: 'container' } }, variants: [{ when: { size: 'sm' }, add: { icon: { kind: 'instance', parent: 'root', component: 'Icon/plus' } } }] };
    propSwaps(added.props, { icon: [{ instance: 'Icon (20)', key: 'icon20', swaps: ['icon'] }, { instance: 'Icon (16)', key: 'icon16', swaps: ['icon'], drives: [{ layer: 'icon', when: { size: 'sm' } }] }] }, added, { icon: 'Icon/plus' }, {});
    ok('the module\'s label says which of two swaps drives their layer at each size, and the reading takes it from the code, a layer one size adds too',
      [r, sized].every((x) => by(x, { size: 'md' }) === 'icon20' && by(x, { size: 'sm' }) === 'icon16') && sized.variants.length === 1 && by(added, { size: 'sm' }) === 'icon16', JSON.stringify([r, sized, added]));
    const none = [read(label([{ layer: 'icon', when: { tone: 'x' } }])), read(at, [{ when: { size: 'sm' }, set: { 'icon.component': 'Icon/minus', 'icon.key': null } }]), read({ icon: at.icon.map(({ drives, ...x }) => x) }), read({ icon: at.icon.map((x) => ({ ...x, drives: 'icon' })) })];
    ok('…and takes no driver where the label names a prop the code lacks, the page draws another glyph there, or the label says none',
      none.every((x) => !JSON.stringify([x.anatomy, x.variants]).includes('swappedBy') && x.props.icon20 && x.props.icon16), JSON.stringify(none)); }
  // content the code draws a library component in by default (to-markup's swap of Button 1): the design's swap, where
  // the reading draws the layer it swaps as an instance; a slot where it does not, or the design has no swap of that key
  const group = { button1: { type: 'instance', figma: '<Button> 1', swaps: ['button'] }, button3: { type: 'instance', figma: '<Button> 3', swaps: ['button_3'] }, extra: { type: 'instance', figma: 'Extra', swaps: ['extra'] } };
  const read = { anatomy: { root: { kind: 'container' }, button: { kind: 'instance', parent: 'root', component: 'Btn' }, extra: { kind: 'slot', parent: 'root' } }, variants: [{ when: { count: '3' }, add: { button_3: { kind: 'instance', parent: 'root', component: 'Btn' } } }] };
  const sw = asDesignSwaps({ button1: { type: 'slot', code: 'button1', placed: true }, button3: { type: 'slot', code: 'button3', placed: true }, extra: { type: 'slot', code: 'extra', placed: true }, other: { type: 'slot', code: 'other', placed: true }, free: { type: 'slot', code: 'free' } }, group, read);
  // covers from-code: slot instance-swap
  ok('a slot the code fills with a library component by default reads back as the design\'s swap of that instance, one a variant adds too',
    JSON.stringify(sw.button1) === JSON.stringify({ type: 'instance', figma: '<Button> 1', swaps: ['button'], code: 'button1' }) && sw.button3.type === 'instance');
  // only the toolkit's own story marks a slot read at its default: a real Storybook's docgen default keeps the stand-in
  ok('the self story marks a swap of a library component as placed, and only that mark reads a slot at its default',
    JSON.stringify(selfSlotControl({ type: 'node', placed: { parts: ['button'], component: 'Btn' } })) === '{"control":"slot","placed":"Btn"}' && JSON.stringify(selfSlotControl({ type: 'node' })) === '{"control":"slot"}'
    && slotProp('button1', selfSlotControl({ type: 'node', placed: { parts: ['button'], component: 'Btn' } })).placed === true
    && !('placed' in slotProp('icon', { control: 'slot', default: '<ChevronDown />' })) && !('placed' in slotProp('children', { control: 'slot', default: 'Submit' })));
  // a slot the toolkit's markup draws its design sample in while given nothing: read with no stand-in, by its data-slot name
  ok('the self story marks a slot holding a sample by its contract name, and the reading keeps the mark till it is dropped',
    JSON.stringify(selfSlotControl({ type: 'node', key: 'body', sample: true })) === '{"control":"slot","sample":"body"}'
    && slotProp('content', selfSlotControl({ type: 'node', key: 'body', sample: true })).sample === 'body' && !('sample' in slotProp('icon', { control: 'slot' })));
  { const props = { b: { type: 'slot', code: 'b', sample: 'body' } }; dropPlaced(props); ok('no contract a reading writes keeps the sample mark', !('sample' in props.b)); }
  { // the mark leaves both the shaped contract and the reading the report writes (asFigma copies each prop)
    const raw = { component: 'G', props: { b: { type: 'slot', code: 'b', placed: true } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const shaped = asFigma(raw, {});
    dropPlaced(shaped.contract.props, raw.props);
    ok('no contract a reading writes keeps the placed mark: neither the shaped one nor the reading itself', !JSON.stringify(shaped.contract.props).includes('placed') && !JSON.stringify(raw.props).includes('placed'));
  }
  ok('a default the reading does not draw as an instance, or a key the design does not swap, stays a slot; a plain slot is untouched',
    JSON.stringify(sw.extra) === '{"type":"slot","code":"extra"}' && JSON.stringify(sw.other) === '{"type":"slot","code":"other"}' && JSON.stringify(sw.free) === '{"type":"slot","code":"free"}');
}
{
  const btn = { props: { size: { type: 'enum', values: ['sm', 'md'], default: 'md' }, icon16: { type: 'instance', figma: 'Icon (16)', swaps: ['icon16'] }, icon20: { type: 'instance', figma: 'Icon (20)', swaps: ['icon20'] } },
    anatomy: { root: { kind: 'container' }, icon20: { kind: 'instance', parent: 'root' } }, variants: [{ when: { size: 'sm' }, remove: ['icon20'], add: { icon16: { kind: 'instance', parent: 'root' } } }] };
  // (2026-12-01: a self markup marks a swapped icon by its component's name, data-icon "Icon/x"; the design spells the swap "x")
  // covers from-code: instance-swap
  ok('a glyph named by its component reads as the design spells the swap', JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Icon/x'], [], (n) => (n === 'Icon/x' ? 'x' : null))) === '[["Icon (20)","x"]]');
  // (2026-12-20: a list item's divider swapped to a library component "Dividers/Horizontal/Middle-inset", whose Figma
  // name is "Horizontal/Middle-inset": the swap's value is the component's own Figma name (its set's, where it has one),
  // read "Middle-inset" by the last name alone)
  // (by component, and a mark drawn by the value the holder passes, data-icon "Horizontal/Middle-inset", by that name itself)
  const figmaName = figmaNameIn([{ component: 'Dividers/Horizontal/Middle-inset', figma: { name: 'Horizontal/Middle-inset' } }, { component: 'Icons/Add' }]);
  ok('a glyph a library component draws reads as that component\'s own Figma name, the swap\'s value; one it names not, nothing',
    JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Dividers/Horizontal/Middle-inset'], [], figmaName)) === '[["Icon (20)","Horizontal/Middle-inset"]]'
    && JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Horizontal/Middle-inset'], [], figmaName)) === '[["Icon (20)","Horizontal/Middle-inset"]]'
    && JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Icon/x'], [], figmaName)) === '[]');
  ok('a glyph goes to the swap drawn at the size it is placed at, never both', JSON.stringify(glyphSwaps(btn, { size: 'sm' }, ['Add'], [], (n) => n)) === '[["Icon (16)","Add"]]' && JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Add'], [], (n) => n)) === '[["Icon (20)","Add"]]');
  // (2026-12-20: a held-out page layout passes its side navigation item the swap ".Icon / <QueuesIcon> (Refresh)",
  // another library's component, by its bare name, a "/" in it, read " <QueuesIcon> (Refresh)" by its last name nine
  // times; a self markup's data-icon "Icons/menu", the design's "menu". The glyph is the component the snapshot records
  // by that name, its key (an instance's component and key, a swap's value and its withKeys), spelt as the design's swap
  // value spells that key; no record, or two spellings, reads nothing, never a guess from the name)
  // covers from-code: instance-swap
  const recorded = figmaNameIn([
    { component: 'Page layout', anatomy: { item: { kind: 'instance', component: 'Item', key: 'ki', with: { '↳ <Icon> before': '.Icon / <QueuesIcon> (Refresh)' }, withKeys: { '↳ <Icon> before': 'kq' } } } },
    { component: 'Bar', anatomy: { icon: { kind: 'instance', component: 'Icons/menu', key: 'km' }, lead: { kind: 'instance', component: 'Icon button', key: 'kb', with: { Icon: 'menu' }, withKeys: { Icon: 'km' } } },
      variants: [{ when: { x: 'y' }, add: { two: { kind: 'instance', component: 'Icons/twice', key: 'k1' }, three: { kind: 'instance', component: 'Icons/twice', key: 'k2' }, a: { kind: 'instance', with: { I: 'one' }, withKeys: { I: 'k1' } }, b: { kind: 'instance', with: { I: 'two' }, withKeys: { I: 'k2' } } } }] }]);
  ok('a glyph reads as the design spells its component\'s key in a swap\'s value, by the snapshot\'s records; none recorded or two spellings, nothing',
    JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['.Icon / <QueuesIcon> (Refresh)'], [], recorded)) === '[["Icon (20)",".Icon / <QueuesIcon> (Refresh)"]]'
    && JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Icons/menu'], [], recorded)) === '[["Icon (20)","menu"]]'
    && JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Icon/x'], [], recorded)) === '[]'
    && JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Icons/twice'], [], recorded)) === '[]'
    && JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Icon/x'])) === '[]');
  // (2026-12-20: a variant's set says a swap's value and an instance's component flat, "<id>.with", "<id>.withKeys",
  // "<id>.component", "<id>.key": material3's reveal element (move_item, star), XR navigation bar (commute) and tabs
  // (photo, music_note) read nothing where those were the only records)
  const setOnly = figmaNameIn([{ component: 'Row', anatomy: {}, variants: [{ when: { s: 'on' }, set: { 'reveal.component': 'Icons/star', 'reveal.key': 'ks', 'btn.with': { Icon: 'star' }, 'btn.withKeys': { Icon: 'ks' } } }] }]);
  ok('…and a variant\'s set, its swap values and components said flat by id, is a record too',
    JSON.stringify(glyphSwaps(btn, { size: 'md' }, ['Icons/star'], [], setOnly)) === '[["Icon (20)","star"]]');
  // a select draws a caret glyph in its field and, at focus, its menu's slot holding the glyph the caller swapped in:
  // the slot's swap takes the glyph drawn in its own layer, never the first the select draws (the caret)
  const sel = { props: { state: { type: 'enum', values: ['default', 'focus'], default: 'default' }, slotOptions: { type: 'instance', figma: 'slot {Options}', swaps: ['menu/slot'] } },
    anatomy: { root: { kind: 'container' } }, variants: [{ when: { state: 'focus' }, add: { caret: { kind: 'instance', parent: 'root' }, menu: { kind: 'container', parent: 'root' }, 'menu/slot': { kind: 'instance', parent: 'menu', swappedBy: 'slotOptions' } } }] };
  ok('a swap takes the glyph drawn in the layer it swaps, not the first the instance draws; one holding none keeps its default',
    JSON.stringify(glyphSwaps(sel, { state: 'focus' }, ['Caret', 'Calendar'], [['menu/slot', ['Calendar']]], (n) => n)) === '[["slot {Options}","Calendar"]]'
    && JSON.stringify(glyphSwaps(sel, { state: 'focus' }, ['Caret'], [['menu/slot', []]])) === '[]'
    && JSON.stringify(glyphSwaps(sel, { state: 'default' }, ['Caret'], [['menu/slot', []]])) === '[]');
  const cb = { props: { state: { type: 'enum', values: ['enabled', 'invalid'], figmaValues: ['Enabled', 'Invalid'], default: 'enabled', figma: 'State' }, err: { type: 'boolean', default: true, figma: 'Error message', shows: ['error'] }, label: { type: 'boolean', default: true, figma: 'Label', shows: ['label'] } },
    anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root' } }, variants: [{ when: { state: 'invalid' }, add: { error: { kind: 'container', parent: 'root' } } }] };
  ok('a boolean whose layer the main draws not at the placed props, on or off, is left unread; one it draws there is read from being seen',
    JSON.stringify(shownRead(cb, { State: 'Enabled' }, { 'Error message': false, Label: false })) === '{"Label":false}'
    && JSON.stringify(shownRead(cb, { State: 'Invalid' }, { 'Error message': false })) === '{"Error message":false}');
  ok('a boolean whose layer is unseen only as a box around it is not drawn (null) is left unread', JSON.stringify(shownRead(cb, { State: 'Enabled' }, { Label: null })) === '{}');
  {
    // two effect styles of one geometry, each recording its colour in one mode: the code names the first, whose
    // variable draws the second's recorded colour under the modes drawn
    const fx = (name, color, x = -1) => ({ name, layers: [{ type: 'INNER_SHADOW', x, y: 0, blur: 0, spread: 0, color }] });
    const effects = [fx('Line one/Right', '#c6c6c6'), fx('Line two/Right', '#e0e0e0')];
    const read = [{ inset: true, x: -1, y: 0, blur: 0, spread: 0, color: 'rgb(224, 224, 224)' }];
    // (each style layer's colour in every mode its variable takes: the first's variable is #e0e0e0 in a second mode)
    const modes = (l) => (l.color === '#c6c6c6' ? ['#c6c6c6', '#e0e0e0'] : [l.color]);
    // covers from-code: effect-style
    ok('a whole shadow is the effect style the code names where it draws that style\'s layers, in a colour its variable takes in some mode',
      wholeShadowStyle(read, effects[0], effects, shadowKey, modes) === effects[0]);
    ok('one the code names in a colour its variable takes in no mode (its own custom property overriding it) is matched by value, so the difference shows',
      wholeShadowStyle([{ ...read[0], color: '#ff0000' }], effects[0], effects, shadowKey, modes) === undefined
      && wholeShadowStyle(read, effects[0], effects, shadowKey) === effects[1]);
    ok('one the code names drawing other layers, or none named, is the style that draws the same, colour and all; none, none',
      wholeShadowStyle(read, fx('Wide/Right', '#e0e0e0', -2), effects, shadowKey, modes) === effects[1]
      && wholeShadowStyle(read, null, effects, shadowKey, modes) === effects[1] && wholeShadowStyle([{ ...read[0], x: -3 }], null, effects, shadowKey, modes) === undefined);
  }
  {
    const { paddingOf, paddingCss } = await import('./from-code.mjs');
    // a box rendered right to left (dir="rtl"): its start is its right edge, as the design's start is the reading edge
    const px = barePx, box = { paddingTop: '2px', paddingRight: '12px', paddingBottom: '6px', paddingLeft: '4px' };
    // covers from-code: padding css-logical-direction
    ok('a box\'s padding start and end follow its direction: right to left, the start is the right',
      JSON.stringify(paddingOf({ ...box, direction: 'rtl' }, px)) === '{"top":2,"end":4,"bottom":6,"start":12}'
      && JSON.stringify(paddingOf({ ...box, direction: 'ltr' }, px)) === '{"top":2,"end":12,"bottom":6,"start":4}');
    ok('and the property each side\'s token is read from with it',
      paddingCss(true).start === 'padding-right' && paddingCss(true).end === 'padding-left' && paddingCss(false).start === 'padding-left' && paddingCss(false).top === 'padding-top');
    const { flowOf } = await import('./from-code.mjs');
    const f = (o) => JSON.stringify(flowOf({ rowGap: '8px', columnGap: '4px', flexWrap: 'nowrap', ...o }, px));
    // covers from-code: layout-direction item-spacing counter-axis-spacing
    ok('a flex box\'s gap is the one along its flow (a row\'s the column gap), and wrapped, the one between its lines is its crossGap; normal is 0',
      f({ flexDirection: 'row' }) === '{"direction":"row","gap":4}' && f({ flexDirection: 'column' }) === '{"direction":"column","gap":8}'
      && f({ flexDirection: 'row', flexWrap: 'wrap' }) === '{"direction":"row","gap":4,"crossGap":8}' && f({ flexDirection: 'row', flexWrap: 'wrap', rowGap: 'normal' }) === '{"direction":"row","gap":4,"crossGap":0}');
    const z = zeroTokens({ layout: { direction: 'row', wrap: true, gap: 4, crossGap: 0 } }, { layout: { gap: 'S/4', crossGap: 'S/0' } }, (t) => ({ 'S/0': 0, 'S/4': 4 })[t]);
    // covers from-code: counter-axis-spacing
    ok('a zero between the lines takes the design\'s zero token, as a gap does', z.layout.crossGap === 'S/0');
  }
  {
    const { sideWinner } = await import('../parity/values.mjs');
    // one side's cascade group, its rules lowest precedence first as Chrome lists them (a longhand a shorthand with a
    // var() writes listed empty beside it): whichever of the physical longhand, its shorthand, the logical longhand and
    // the logical shorthand wins is the side's value
    const R = (...ds) => ({ cssProperties: ds.map(([name, value, important]) => ({ name, value, ...(important && { important }) })) });
    const chip = R(['padding', 'var(--space-1) var(--space-3)'], ['padding-top', ''], ['padding-right', ''], ['padding-bottom', ''], ['padding-left', '']);
    const lead = R(['padding-inline-start', 'var(--space-2)']);
    ok('a side is read from whichever of its longhands and shorthands wins: a later logical longhand over an earlier shorthand',
      sideWinner([chip, lead], 'padding-left') === 'var(--space-2)' && sideWinner([chip, lead], 'padding-right') === 'var(--space-3)'
      && sideWinner([chip, lead], 'padding-right', true) === 'var(--space-2)' && sideWinner([lead, chip], 'padding-left') === 'var(--space-3)');
    ok('an important declaration over a later one; a raw base, its own value; none written, none',
      sideWinner([R(['padding-left', 'var(--a)', true]), lead], 'padding-left') === 'var(--a)' && sideWinner([R(['padding', '4px 8px']), R(['padding-inline', 'var(--s) var(--e)'])], 'padding-right') === 'var(--e)'
      && sideWinner([R(['padding', '4px 8px'])], 'padding-left') === '8px' && sideWinner([R(['color', 'red'])], 'padding-left') === null && sideWinner([chip], 'color') === null);
    ok('a longhand left empty by a shorthand outside the group (border-left, border) wins as unknown: none, so the reader asks that shorthand next',
      sideWinner([R(['border-left-width', 'var(--stroke-1)']), R(['border-left', 'var(--stroke-2) solid red'], ['border-left-width', ''], ['border-left-style', ''], ['border-left-color', ''])], 'border-left-width') === null
      && sideWinner([R(['border-width', 'var(--a)']), R(['border', 'var(--w) solid'], ['border-top-width', ''], ['border-left-width', ''])], 'border-left-width') === null
      && sideWinner([R(['border', 'var(--w) solid'], ['border-left-width', '']), R(['border-left-width', 'var(--b)'])], 'border-left-width') === 'var(--b)');
    // a border shorthand that wins gives the side its width: the part that is a length, or a var whose value is one
    const len = { '--w': '2px', '--c': 'red', '--x': 'var(--w)' }, resolve = (n) => len[n] ?? null;
    // covers from-code: stroke-per-side stroke-weight
    ok('a side\'s width is the width part of the border shorthand that wins: a later border over an earlier border-width, a later border-left in the same rule',
      sideWinner([R(['border-width', 'var(--a)']), R(['border', 'var(--w) solid red'], ['border-top-width', ''], ['border-left-width', ''])], 'border-left-width', false, resolve) === 'var(--w)'
      && sideWinner([R(['border-width', 'var(--a)'], ['border-left', 'var(--w) solid'], ['border-left-width', ''])], 'border-left-width', false, resolve) === 'var(--w)'
      && sideWinner([R(['border-left', 'solid var(--c) var(--x)'], ['border-left-width', ''])], 'border-left-width', false, resolve) === 'var(--x)'
      && sideWinner([R(['border-inline-start', '1px solid var(--c)'])], 'border-left-width', false, resolve) === '1px'
      && sideWinner([R(['border-inline-start', '1px solid var(--c)'])], 'border-right-width', true, resolve) === '1px'
      && sideWinner([R(['border-left', 'var(--w) solid'], ['border-left-width', '']), R(['border-width', 'var(--a)'])], 'border-left-width', false, resolve) === 'var(--a)'
      && sideWinner([R(['border', 'solid var(--c)'], ['border-left-width', ''])], 'border-left-width', false, resolve) === null);
    // a var holding a whole border (its value or its fallback) is the width's where its own parts give one: varChain follows it
    const whole = (n) => ({ '--ds-border': 'var(--stroke-1) solid var(--line)', '--stroke-1': '1px', '--line': 'red', '--bare': 'solid red' })[n] ?? null;
    ok('a var holding a whole border shorthand, set or as its fallback, is the side\'s width word; one with no width part, none',
      sideWinner([R(['border', 'var(--ds-border)'], ['border-left-width', ''])], 'border-left-width', false, whole) === 'var(--ds-border)'
      && sideWinner([R(['border', 'var(--unset, var(--stroke-1) solid var(--line))'], ['border-left-width', ''])], 'border-left-width', false, whole) === 'var(--unset, var(--stroke-1) solid var(--line))'
      && sideWinner([R(['border', 'var(--bare)'], ['border-left-width', ''])], 'border-left-width', false, whole) === null);
  }
  {
    const { shorthandOf, sidePiece, instanceWrites } = await import('./from-code.mjs');
    // a longhand written inside a shorthand with a var() (Chrome reports it empty), or under its logical name (Chrome
    // reports the physical one not at all): where its value is written
    ok('a side\'s longhand names its shorthand and side; one with none, none',
      JSON.stringify(shorthandOf('padding-bottom')) === '{"prop":"padding","side":2}' && shorthandOf('border-top-left-radius').prop === 'border-radius'
      && shorthandOf('column-gap').side === 1 && shorthandOf('top').prop === 'inset' && shorthandOf('border-left-width').side === 3 && shorthandOf('color') === null);
    ok('its logical longhand and shorthand by the element\'s direction: left is the inline start, or the end right to left',
      JSON.stringify(shorthandOf('padding-left', { logical: true })) === '{"longhand":"padding-inline-start","prop":"padding-inline","side":0}'
      && JSON.stringify(shorthandOf('padding-left', { logical: true, rtl: true })) === '{"longhand":"padding-inline-end","prop":"padding-inline","side":1}'
      && JSON.stringify(shorthandOf('top', { logical: true })) === '{"longhand":"inset-block-start","prop":"inset-block","side":0}'
      && JSON.stringify(shorthandOf('margin-bottom', { logical: true })) === '{"longhand":"margin-block-end","prop":"margin-block","side":1}'
      && JSON.stringify(shorthandOf('border-right-width', { logical: true })) === '{"longhand":"border-inline-end-width","prop":"border-inline-width","side":1}'
      && JSON.stringify(shorthandOf('border-top-left-radius', { logical: true, rtl: true })) === '{"longhand":"border-start-end-radius","prop":null}'
      && shorthandOf('row-gap', { logical: true }) === null);
    ok('a side of a shorthand is its own value, by the one to four values the shorthand takes (a logical one\'s or a gap\'s one or two)',
      sidePiece('0 0 var(--space-8) 0', 'padding', 2) === 'var(--space-8)' && sidePiece('var(--a) var(--b, var(--c))', 'padding', 3) === 'var(--b, var(--c))'
      && sidePiece('var(--a)', 'margin', 1) === 'var(--a)' && sidePiece('var(--a) 0 var(--b)', 'padding', 3) === '0'
      && sidePiece('var(--g)', 'gap', 1) === 'var(--g)' && sidePiece('var(--s) var(--e)', 'padding-inline', 1) === 'var(--e)' && sidePiece('var(--s)', 'inset-block', 1) === 'var(--s)'
      && sidePiece('', 'padding', 0) === null && sidePiece(null, 'padding', 0) === null);
    ok('a slash cuts a corner\'s radii only, and only outside a function: a calc() keeps its division',
      sidePiece('calc(var(--space-2) / 2) var(--space-4)', 'padding', 3) === 'var(--space-4)' && sidePiece('calc(var(--space-2) / 2) var(--space-4)', 'padding', 0) === 'calc(var(--space-2) / 2)'
      && sidePiece('var(--r) 0 / 2px', 'border-radius', 2) === 'var(--r)' && sidePiece('calc(var(--a) / 2) 0', 'border-radius', 0) === 'calc(var(--a) / 2)');
    ok('a placed instance\'s field is this component\'s where its rule reaches the instance; an opacity written inline on it too, never another field',
      instanceWrites('background', '.a > .b', true) && !instanceWrites('background', '.b', false) && instanceWrites('opacity', null, false, '0.4')
      && !instanceWrites('opacity', null, false, null) && !instanceWrites('background', null, false, 'red'));
  }
  ok('an empty box takes the shape the design draws at the combination read: none where a variant takes its rectangle away',
    asShape({ kind: 'container' }, { kind: 'graphic', shape: 'rectangle' }, false, { kind: 'graphic' }).shape === undefined
    && asShape({ kind: 'container' }, { kind: 'graphic', shape: 'rectangle' }, false, { kind: 'graphic', shape: 'rectangle' }).shape === 'rectangle'
    && asShape({ kind: 'container' }, null, false, { kind: 'graphic', shape: 'rectangle' }).kind === 'container');
  ok('…and where the design draws the part nowhere at the combination read, the box the code drew stays one, never the kind of another combination',
    (() => { const x = asShape({ kind: 'container', full: true, radius: 99 }, { kind: 'graphic', shape: 'ellipse' }, false, null), y = asShape({ kind: 'container' }, { kind: 'graphic', shape: 'rectangle' }, false, null);
      return x.kind === 'container' && !x.shape && x.radius === 99 && y.kind === 'container' && !y.shape; })());
  { // a radio's icon placed at focus and checked, listing nothing inside: its dot's box is the checked variant's container
    const icon = { component: 'Icon', props: { checked: { type: 'boolean', default: false, figma: 'checked', axis: true, figmaValues: ['false', 'true'] } },
      anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root' }, 'box/dot': { kind: 'graphic', parent: 'box', shape: 'rectangle' } },
      variants: [{ when: { checked: true }, set: { 'box/dot.kind': 'container', 'box/dot.shape': null }, add: { 'box/dot/fill': { kind: 'graphic', parent: 'box/dot', shape: 'ellipse' } } }] };
    const mainOf = byComponentName([icon]), A = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon', with: { checked: 'true' } } };
    const here = placedHere(A, 'i/box/dot', mainOf);
    ok('a part inside a placed instance that lists nothing there is that component\'s at the instance\'s props, so an empty box stays a container',
      here && here.kind === 'container' && asShape({ kind: 'container' }, { kind: 'graphic', shape: 'rectangle' }, false, here).kind === 'container'
      && placedHere({ ...A, 'i/box': { kind: 'container', parent: 'i' } }, 'i/box/dot', mainOf) === null
      && placedHere({ ...A, i: { ...A.i, with: { checked: 'false' } } }, 'i/box/dot', mainOf).kind === 'graphic');
  }
  // covers from-code: hidden-layer
  ok('a layer a boolean shows is shown at opacity 0 where its design draws it at 0 (a tooltip drawn until hovered), not where hidden or not laid out',
    layerShown(1, { visibility: 'visible', opacity: '0' }, true) && layerShown(1, { visibility: 'visible', opacity: '1' }) && !layerShown(1, { visibility: 'hidden', opacity: '1' }, true) && !layerShown(0, { visibility: 'visible', opacity: '1' }));
  ok('…and one code draws at 0 for good, where the design paints it, is not shown', !layerShown(1, { visibility: 'visible', opacity: '0' }));
  ok('a layer around a boolean\'s layer is gone only where this component\'s mapping names it inside the instance and finds nothing; one it does not name says nothing',
    aroundGone(['box'], 'cb', { 'cb/box': 'q1' }, always(false)) === true && aroundGone(['box'], 'cb', { 'cb/box': 'q1' }, always(true)) === false && aroundGone(['box'], 'cb', {}, always(false)) === false);
  // covers from-code: boolean-visibility
  ok('a placed instance\'s boolean is unknown where its layer is missing with a layer around it (a checkbox\'s box and value taken away whole), gone where only the layer is missing, off where it is found hidden, on where a copy is drawn',
    shownState([], true) === null && shownState([], false) === 'gone' && shownState([[false, true]], false) === null && shownState([[false, false]], true) === false && shownState([[false, true], [true, false]], true) === true);
  { const fc = { props: { b: { type: 'boolean', figma: 'B', shows: ['x'] } }, anatomy: { root: { kind: 'container' }, x: { kind: 'text', parent: 'root' } } };
    ok('…and a boolean whose layer is gone is read off, as one whose layer is hidden', JSON.stringify(['gone', false, true, null].map((v) => shownRead(fc, {}, { B: v }))) === '[{"B":false},{"B":false},{"B":true},{}]'); }
  { const tip = { anatomy: { root: { kind: 'container' }, tip: { kind: 'instance', parent: 'root', opacity: 0 }, dot: { kind: 'graphic', parent: 'root' } }, variants: [{ when: { state: 'hover' }, set: { 'tip.opacity': null } }, { when: { size: 'l' }, add: { badge: { kind: 'graphic', parent: 'root', opacity: 0 } } }] };
    ok('a design draws a layer at 0 in its anatomy, as a variant sets it or adds it; one it paints throughout, never',
      drawnAtZero(tip, 'tip') && drawnAtZero(tip, 'badge') && drawnAtZero({ anatomy: { dot: {} }, variants: [{ set: { 'dot.opacity': 0 } }] }, 'dot') && !drawnAtZero(tip, 'dot') && !drawnAtZero(null, 'tip')); }
  // covers from-code: fill-solid
  ok('an icon mark painted with a fill of its own keeps it as its fill; a clear one, or one a mask cuts a glyph from, has none',
    markFill({ backgroundColor: 'rgb(255, 255, 255)', maskImage: 'none' }, seeThrough) === 'rgb(255, 255, 255)' && markFill({ backgroundColor: 'rgba(0, 0, 0, 0)' }, seeThrough) === null
    && markFill({ backgroundColor: 'rgb(0, 0, 0)', maskImage: 'url(x.svg)' }, seeThrough) === null
    && ['oklch(0.5 0.1 20 / 0)', 'rgb(0 0 0 / 0)', 'color(srgb 1 1 1 / 0)', 'transparent'].every((c) => markFill({ backgroundColor: c }, seeThrough) === null));
{ // a glyph read as the wrapper the design places, whose own prop names it (a <icon>: Warning)
  const design = { anatomy: { icon: { kind: 'instance', component: 'Wrap', with: { '<icon>': 'Warning', size: 'm' } } },
    variants: [{ when: { tone: 'error' }, set: { 'icon.with': { '<icon>': 'Error', size: 'm' } } }, { when: { tone: 'new' }, add: { icon: { kind: 'instance', with: { '<icon>': 'Sparkle' } } } }] };
  ok('each with a contract gives a layer: its anatomy\'s, a variant\'s set and a variant\'s add', withsOf(design, 'icon').filter(Boolean).map((w) => w['<icon>']).join() === 'Warning,Error,Sparkle');
  const read = () => ({ e: { asset: 'warning' }, vs: [{ when: { tone: 'error' }, set: { 'icon.asset': 'error' } }, { when: { tone: 'info' }, set: {} }] });
  { const { e, vs } = read();
    ok('a glyph drawn is the wrapper at its prop, in the design\'s spelling, each variant\'s glyph too, its asset taken away',
      wrapGlyph('icon', e, vs, ['<icon>'], withsOf(design, 'icon')) && e.with['<icon>'] === 'Warning' && JSON.stringify(vs[0].set) === JSON.stringify({ 'icon.with': { '<icon>': 'Error' } }) && JSON.stringify(vs[1].set) === '{}'); }
  // (2026-12-01 review: a self markup names a glyph by its component, "Icon/warning"; the design spells it by its last name)
  { const e = { asset: 'Icon/warning' }, vs = [{ when: { tone: 'error' }, set: { 'icon.asset': 'Icon/error' } }];
    ok('a glyph named by its component is the wrapper at its prop, matched by its last name', wrapGlyph('icon', e, vs, ['<icon>'], withsOf(design, 'icon')) && e.with['<icon>'] === 'Warning' && vs[0].set['icon.with']['<icon>'] === 'Error'); }
  // (review: two swap values sharing a last name, Icon/warning and Status/warning, stay apart by the whole name)
  { const d2 = { anatomy: { icon: { kind: 'instance', component: 'Wrap', with: { '<icon>': 'Icon/warning' } } }, variants: [{ when: { tone: 'x' }, set: { 'icon.with': { '<icon>': 'Status/warning' } } }] };
    const e = { asset: 'Icon/warning' }, vs = [{ when: { tone: 'x' }, set: { 'icon.asset': 'Status/warning' } }];
    ok('two values sharing a last name are told apart by the whole name', wrapGlyph('icon', e, vs, ['<icon>'], withsOf(d2, 'icon')) && e.with['<icon>'] === 'Icon/warning' && vs[0].set['icon.with']['<icon>'] === 'Status/warning'); }
  { const { e, vs } = read();
    ok('…the first swap prop whose values cover every glyph drawn, not merely the first', wrapGlyph('icon', e, vs, ['size', '<icon>'], withsOf(design, 'icon')) && e.with['<icon>'] === 'Warning'); }
  { const { e, vs } = read();
    ok('…and where a glyph is one the design gives no prop, nothing changes', !wrapGlyph('icon', e, vs, ['<icon>'], [{ '<icon>': 'Warning' }]) && !e.with && vs[0].set['icon.asset'] === 'error'); }
  { const e = { asset: 'house' }, host = { anatomy: { 'nav/icon': { kind: 'instance', with: { '<icon>': 'House' } } }, variants: [] };
    ok('…a glyph the placed component draws there of its own counts, where the design overrides it (its with read beside the design\'s)',
      !wrapGlyph('icon', { asset: 'house' }, [], ['<icon>'], withsOf(design, 'icon')) && wrapGlyph('icon', e, [], ['<icon>'], [...withsOf(design, 'icon'), ...withsOf(host, 'nav/icon')]) && e.with['<icon>'] === 'House'); } }
  ok('a mark draws no glyph of its own where it has no child, no text and no pseudo-element with content; one with any keeps its glyph\'s colour',
    glyphless(0, '', ['none', 'normal']) && glyphless(0, '  ', ['none', 'none']) && !glyphless(1, '', ['none', 'none']) && !glyphless(0, '', ['"\\e900"', 'none']));
  ok('…nor where it holds text of its own, an icon font\'s ligature', !glyphless(0, 'home', ['none', 'none']));
  // covers from-code: vector-shape
  ok('a full-round empty box where the design draws an ellipse is the ellipse', asShape({ kind: 'container', full: true, radius: 99 }, { kind: 'graphic', shape: 'ellipse' }, false, { kind: 'graphic', shape: 'ellipse' }).shape === 'ellipse');
  ok('an empty box where the design draws a line is the line; one holding parts, or under an icon, stays a box', asShape({ kind: 'container' }, { kind: 'graphic', shape: 'line' }, false, { kind: 'graphic', shape: 'line' }).kind === 'graphic' && asShape({ kind: 'container' }, { kind: 'graphic', shape: 'line' }, true, { kind: 'graphic', shape: 'line' }).kind === 'container' && asShape({ kind: 'container' }, { kind: 'graphic', icon: true }, false, { kind: 'graphic', icon: true }).kind === 'container');
  // the code's own word for a drawing: an empty element hidden from assistive technology, its corners 50% for an ellipse
  { const d = { kind: 'container' }, e = { kind: 'container', radius: 4, full: true }, pill = { kind: 'container', radius: 999, full: true }, S = { self: true, unspoken: true };
    ok('drawnShape: on the toolkit\'s own page, an empty box the code hides from assistive technology is a graphic, a rectangle by its structure (no child, no layout, nothing clipped); with all four corners at 50% or more, an ellipse',
      drawnShape(d, S, false) && d.kind === 'graphic' && d.shape === 'rectangle'
      && drawnShape(e, { ...S, ellipse: true }, false) && e.kind === 'graphic' && e.shape === 'ellipse' && !('radius' in e) && !('full' in e)
      && drawnShape(pill, S, false) && pill.kind === 'graphic' && pill.radius === 999 && pill.shape === 'rectangle'); }
  { const clipped = { kind: 'container', overflow: 'hidden' }, pathed = { kind: 'container', clipBox: { clipPath: 'path("M0 0")' } }, S = { self: true, unspoken: true };
    ok('drawnShape: …one that clips, or is clipped to a path (a vector), is a graphic with no rectangle\'s name',
      drawnShape(clipped, S, false) && clipped.kind === 'graphic' && !clipped.shape && drawnShape(pathed, S, false) && pathed.kind === 'graphic' && !pathed.shape); }
  { const laid = { kind: 'container', layout: { padding: { top: 2 } }, full: true, radius: 4 };
    ok('drawnShape: …one that holds parts, lays them out (an ellipse\'s corners too: it keeps its layout), is spoken or is no container stays as read',
      !drawnShape({ kind: 'container' }, { self: true, unspoken: true }, true) && !drawnShape(laid, { self: true, unspoken: true, ellipse: true }, false) && laid.kind === 'container' && laid.layout && laid.full
      && !drawnShape({ kind: 'container' }, { self: true, ellipse: true }, false) && !drawnShape({ kind: 'text' }, { self: true, unspoken: true }, false)); }
  { const x = { kind: 'container' }, A = assistsOf();
    ok('drawnShape: on a project\'s code (no self) an empty aria-hidden box is its own convention, left to asShape, which takes the design\'s kind under design-kind (the call site: design-shape only for a drawing the code said is one)',
      /A\.take\(aDrawing \? 'design-shape' : 'design-kind', /.test(sourceOf('from-code.mjs')) &&
      !drawnShape(x, { unspoken: true, ellipse: true }, false) && x.kind === 'container'
      && A.take('design-kind', { anatomy: { caret: x } }, () => asShape(x, { kind: 'graphic', shape: 'rectangle' }, false, { kind: 'graphic', shape: 'rectangle' }, false)) && x.kind === 'graphic'
      && JSON.stringify(A.out()['design-kind']) === JSON.stringify(['anatomy.caret.kind', 'anatomy.caret.shape'])); }
  ok('asShape: a drawing the code said is one keeps the rectangle it read by structure, but where the design draws a vector with no path (not one with a path); it never borrows a rectangle, nor touches an ellipse',
    asShape({ kind: 'graphic', shape: 'rectangle' }, { kind: 'graphic', shape: 'rectangle' }, false, { kind: 'graphic', shape: 'rectangle' }, true).shape === 'rectangle'
    && !asShape({ kind: 'graphic', shape: 'rectangle' }, { kind: 'graphic' }, false, { kind: 'graphic' }, true).shape
    && asShape({ kind: 'graphic', shape: 'rectangle' }, { kind: 'graphic', paths: [{ d: 'M0 0' }] }, false, { kind: 'graphic', paths: [{ d: 'M0 0' }] }, true).shape === 'rectangle'
    && !asShape({ kind: 'graphic' }, { kind: 'graphic', shape: 'rectangle' }, false, { kind: 'graphic', shape: 'rectangle' }, true).shape
    && asShape({ kind: 'graphic', shape: 'ellipse' }, { kind: 'graphic', shape: 'rectangle' }, false, { kind: 'graphic', shape: 'rectangle' }, true).shape === 'ellipse'
    && !asShape({ kind: 'graphic' }, { kind: 'container' }, false, { kind: 'container' }, true).shape);
  { const part = { kind: 'graphic', width: 20, height: 0, border: { color: 'C/edge', align: 'center' }, shape: 'line' }, x = { kind: 'container', width: 20, height: 1, border: { color: 'C/edge', align: 'center' } };
    ok('asShape: a drawing the code said is one, sized both ways (a rectangle by its structure), where the design draws a line (Figma\'s LINE), is the line, not the rectangle its structure named',
      asShape({ kind: 'graphic', shape: 'rectangle' }, part, false, part, true).shape === 'line'
      && drawnShape(x, { self: true, unspoken: true }, false) && x.shape === 'rectangle' && asShape(x, part, false, part, true).shape === 'line'
      && asShape({ kind: 'graphic', shape: 'ellipse' }, part, false, part, true).shape === 'ellipse');
    const { roundTrip } = await import('./to-figma.mjs'), of = (bar) => ({ contract: 1, component: 'Rule', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'vertical' } }, bar: { parent: 'root', ...bar } }, variants: [] });
    const rows = roundTrip(of(part), of(asShape({ kind: 'graphic', shape: 'rectangle', width: 20, height: 1, border: { color: 'C/edge', align: 'center' } }, part, false, part, true)), { layoutUnit: true }).rows;
    ok('…so a 20 by 1 rectangle read back through asShape as the design\'s line raises no shape row in the round trip', !rows.some((r) => /shape/.test(JSON.stringify(r))), rows); }
  // 2026-12-19: a divider 0 tall in code was named a rectangle by its structure and took `line` from the design
  // (design-shape, an assist). No rectangle is 0 tall in Figma, and a 0-wide layer is a line only turned 90 degrees, as
  // the design reads it 16 by 0 (figma-fact:rectangle-never-zero): so only a 0-tall drawing with a length and a stroke
  // across its height is a line from the code alone
  { const edge = { color: 'C/edge', align: 'center' }, flat = { kind: 'container', width: 20, height: 0, border: edge }, sided = { kind: 'container', width: 20, height: 0, border: { color: 'C/edge', width: [1, 0, 0, 0], sides: { top: true, end: false, bottom: false, start: false } } },
      tall = { kind: 'container', width: 0, height: 16, border: { color: 'C/edge', width: [0, 0, 0, 1], sides: { top: false, end: false, bottom: false, start: true } } }, box = { kind: 'container', width: 20, height: 1, border: edge };
    ok('drawnShape: a drawing the code says is one, 0 tall with a length and a stroke across its height, is a line from the code alone; one 16 tall and 0 wide (a LINE only turned, which the design reads 16 by 0: not 0 tall) or sized both ways stays a rectangle',
      drawnShape(flat, { self: true, unspoken: true }, false) && flat.shape === 'line' && drawnShape(sided, { self: true, unspoken: true }, false) && sided.shape === 'line'
      && drawnShape(tall, { self: true, unspoken: true }, false) && tall.shape === 'rectangle'
      && drawnShape(box, { self: true, unspoken: true }, false) && box.shape === 'rectangle'); }
  { const bar = { kind: 'container', width: 40, height: 0 }, spacer = { kind: 'container', width: 0, height: 0, border: { color: 'C/edge', width: 1 } }, side = { kind: 'container', width: 40, height: 0, border: { color: 'C/edge', width: [0, 1, 0, 1], sides: { top: false, end: true, bottom: false, start: true } } };
    ok('drawnShape: a 0-tall drawing with no length or no stroke across its height (a filled bar, a bordered 0 by 0 spacer, a stroke only on its ends) stays a rectangle',
      drawnShape(bar, { self: true, unspoken: true }, false) && bar.shape === 'rectangle' && drawnShape(spacer, { self: true, unspoken: true }, false) && spacer.shape === 'rectangle'
      && drawnShape(side, { self: true, unspoken: true }, false) && side.shape === 'rectangle'); }
  { const fill = { kind: 'container', width: 'fill', height: 0, border: { color: 'C/edge', align: 'center' } }, under = { kind: 'container', width: 40, height: 0, border: { color: 'C/edge', width: [0, 0, 1, 0] } },
      none = { kind: 'container', width: 40, height: 0, border: { color: 'C/edge', width: 0 } }, bare = { kind: 'container', width: 40, height: 0, border: { width: 1 } };
    ok('drawnShape: a 0-tall drawing filling its container, or stroked on its bottom side alone, is a line; one whose stroke is 0 wide or has no colour stays a rectangle',
      drawnShape(fill, { self: true, unspoken: true }, false) && fill.shape === 'line' && drawnShape(under, { self: true, unspoken: true }, false) && under.shape === 'line'
      && drawnShape(none, { self: true, unspoken: true }, false) && none.shape === 'rectangle' && drawnShape(bare, { self: true, unspoken: true }, false) && bare.shape === 'rectangle'); }
  { const edge = { color: 'C/edge', width: [1, 0, 0, 0], sides: { top: 1, end: 0, bottom: 0, start: 0 }, inLayout: true }, hug = { kind: 'container', width: 'hug', height: 0, border: edge }, loose = { kind: 'container', height: 0, border: edge },
      nul = { kind: 'container', width: 40, height: 0, border: { ...edge, color: null } };
    ok('drawnShape: a 0-tall drawing that hugs, has no width and is pinned to nothing, or whose stroke colour is null, stays a rectangle',
      drawnShape(hug, { self: true, unspoken: true }, false) && hug.shape === 'rectangle' && drawnShape(loose, { self: true, unspoken: true }, false) && loose.shape === 'rectangle'
      && drawnShape(nul, { self: true, unspoken: true }, false) && nul.shape === 'rectangle'); }
  // 2026-12-19 (review): a placed divider pinned to both sides has its width left out by the sizing pass (its insets size
  // it), so it read as a rectangle
  { const pinned = { kind: 'container', height: 0, border: { color: 'C/edge', width: [1, 0, 0, 0] }, constraints: { horizontal: 'stretch' }, absolute: { x: 0, y: 0, end: 0 } };
    ok('drawnShape: a 0-tall drawing with no width, pinned to both sides, is a line', drawnShape(pinned, { self: true, unspoken: true }, false) && pinned.shape === 'line'); }
  // 2026-12-19 (review): a 0-tall box bordered all round in the layout (two borders tall in the browser), a border-trick
  // trapezoid, and a 0-tall box with a see-through top border were read as lines
  { const round = { kind: 'container', width: 40, height: 0, border: { color: 'C/edge', width: 1, inLayout: true } },
      trap = { kind: 'container', width: 40, height: 0, border: { color: 'C/edge', width: [8, 8, 0, 8], sides: { top: 8, end: 8, bottom: 0, start: 8 }, inLayout: true } },
      clear = { kind: 'container', width: 40, height: 0, border: { color: 'rgba(0, 0, 0, 0)', width: [1, 0, 0, 0], sides: { top: 1, end: 0, bottom: 0, start: 0 }, inLayout: true } },
      out = { kind: 'container', width: 40, height: 0, border: { color: 'C/edge', width: 1, align: 'outside' } };
    ok('drawnShape: a 0-tall drawing bordered all round in the layout, stroked on an end as well, or stroked in a see-through colour stays a rectangle; one ringed outside its edge is a line',
      drawnShape(round, { self: true, unspoken: true }, false) && round.shape === 'rectangle' && drawnShape(trap, { self: true, unspoken: true }, false) && trap.shape === 'rectangle'
      && drawnShape(clear, { self: true, unspoken: true }, false) && clear.shape === 'rectangle' && drawnShape(out, { self: true, unspoken: true }, false) && out.shape === 'line'); }
  // 2026-12-19 (review): css.mjs writes a divider's height as block-size: 0, which the sizing pass read as no length and
  // took the 1px its border makes the box (the browser lays a 0-tall box out its border's height tall), so it was named a
  // rectangle: from the sheet's own text through the sizing reader, to the shape
  { const { declarations } = await import('./css.mjs'), { sizeFromCss, lengthPx } = await import('./rules.mjs'), { borderSides } = await import('./from-code.mjs');
    const own = Object.fromEntries(declarations({ kind: 'graphic', shape: 'line', width: 'fill', height: 0, border: { color: 'C/edge', width: 1 } }, { flow: true, row: false }, { token: (t) => `var(--${t.replace(/\W/g, '-')})` }).decls);
    const v = sizeFromCss('height', own, { display: 'flex', 'flex-direction': 'column' }).value, box = [40, 1];
    const top = /^(\d+)px solid (.+)$/.exec(own['border-top'] || ''), x = { kind: 'container', width: 'fill', height: lengthPx(v, 16) ?? box[1], border: top ? { color: top[2], ...borderSides([+top[1], 0, 0, 0]), inLayout: true } : undefined };
    ok('a divider css.mjs writes (block-size: 0, its top border) reads back through the sizing pass 0 tall, and so a line', own['block-size'] === '0' && v === '0' && x.height === 0
      && drawnShape(x, { self: true, unspoken: true }, false) && x.shape === 'line', { own, v, x }); }
  { const flat = () => ({ kind: 'container', width: 40, height: 0, border: { color: 'C/edge', align: 'center' } }), read = (fa) => { const x = flat(); drawnShape(x, { self: true, unspoken: true }, false); return asShape(x, fa, false, fa, true).shape; };
    ok('asShape: a line the code drew, where the design draws a rectangle (Figma keeps it 0.0001, read 0), is the rectangle; where it draws a vector with no path, no shape; where a line, the line',
      read({ kind: 'graphic', shape: 'rectangle' }) === 'rectangle' && read({ kind: 'graphic' }) === undefined && read({ kind: 'graphic', paths: [{ d: 'M0 0' }] }) === 'line'
      && read({ kind: 'graphic', shape: 'line' }) === 'line'); }
  // 2026-12-19: a multiselect's divider, a line turned -90 the design draws only at focus with open, read at open alone
  // (a combination the design marks invalid, which the page renders as each prop alone) 0 by 0 with no border, a
  // rectangle by its structure, and took `line` from the design's part at another combination (design-shape, an assist)
  { const line = { kind: 'graphic', width: 16, height: 0, border: { color: 'C/edge', align: 'center' }, shape: 'line', rotation: -90 }, x = { kind: 'container', width: 0, height: 0 };
    ok('asShape: a drawing the code said is one, where the design draws the part nowhere at the combination read, keeps the code\'s own name, never the design\'s from another combination',
      drawnShape(x, { self: true, unspoken: true }, false) && x.shape === 'rectangle' && asShape(x, line, false, null, true).shape === 'rectangle'
      && asShape({ kind: 'graphic', shape: 'rectangle' }, line, false, line, true).shape === 'line', x); }
  // covers from-code: css-percent-radius
  ok('cornersOf: corners at 50% or more of the box, CSS\'s ellipse, say so; a length however long, or under 50%, does not',
    cornersOf(['50%', '50%', '50%', '50%'], 8, 8, cornerOf).ellipse === true && !cornersOf(['999px', '999px', '999px', '999px'], 8, 8, cornerOf).ellipse
    && !cornersOf(['25%', '25%', '25%', '25%'], 8, 8, cornerOf).ellipse && !cornersOf(['50%', '50%', '50%', '0px'], 8, 8, cornerOf).ellipse
    && !cornersOf(['50%', '60%', '50%', '50%'], 8, 8, cornerOf).ellipse);
}
{ const props = { selectedDate: { type: 'string', code: 'selectedDate', sample: 'Label' }, unit: { type: 'string', code: 'unit', sample: 'Label' } };
  const design = { props: { value: { figma: 'Value', sets: ['field/value'] }, suffix: { sets: ['field/suffix'] } } };
  const joined = { value: { code: 'selectedDate', fixed: undefined }, suffix: { code: 'unit', fixed: undefined } };
  // covers from-code: text-prop
  ok('a text two props share words with binds to the one the design sets that layer with, through the mapping\'s joins where code names differ; one the design sets elsewhere only binds none',
    boundText('Label', 'field/suffix', props, {}, design, joined) === 'unit' && boundText('Label', 'field/value', props, {}, design, joined) === 'selectedDate'
    && boundText('Label', 'field/suffix', { suffix: { type: 'string', code: 'suffix', sample: 'Label' }, value: { type: 'string', code: 'value', sample: 'Label' } }, {}, design) === 'suffix'
    && boundText('Other', 'field/suffix', props, {}, design, joined) === undefined
    && boundText('Label', 'message/label', { label: { type: 'string', code: 'label', sample: 'Label' } }, {}, { props: { label: { sets: ['texts/label'] } } }) === undefined
    && boundText('Label', 'message/label', { label: { type: 'string', code: 'label', sample: 'Label' } }, {}, null) === 'label');
  // 2026-12-11: the prop the markup says the words are (to-markup's data-words-of) binds them, no design asked
  ok('a text two props share words with binds to the one its markup says, with no design; a said prop whose words are not these binds by the rest',
    boundText('Label', 'field/suffix', props, {}, null, {}, 'unit') === 'unit' && boundText('Label', 'field/value', props, {}, null, {}, 'selectedDate') === 'selectedDate'
    && boundText('Label', 'field/suffix', props, { unit: 'kg' }, null, {}, 'unit') === 'selectedDate');
  // a design prop two code props could do the job of is joined to neither, so its own key names no code prop: the
  // design setting it elsewhere says nothing of the code's prop of that name
  const one = { suffix: { type: 'string', code: 'suffix', sample: 'Label' } }, sets = { props: { suffix: { sets: ['field/value'] } } };
  ok('a design prop joined ambiguously is no code prop by its own name', boundText('Label', 'field/suffix', one, {}, sets, { suffix: { fixed: undefined, ambiguous: ['a', 'b'] } }) === 'suffix'
    && boundText('Label', 'field/suffix', one, {}, sets, {}) === undefined); }
// 2026-12-03: a date input's own label, which no design prop joins, passes its words to a placed Label's text: those are
// the words drawn, an echo of the story's, never a {label} the design's instance cannot say; its own text, or one a
// design prop joins, stays bound
{ const { placedEcho } = await import('./from-code.mjs');
  const props = { label: { type: 'string', code: 'label' }, value: { type: 'string', code: 'value' } };
  const all = { root: { kind: 'container' }, label: { kind: 'instance', parent: 'root' }, 'label/label': { kind: 'text', parent: 'label' }, title: { kind: 'text', parent: 'root' } };
  const design = { props: { value: { type: 'string', figma: 'Value' } } };
  ok('a text inside a placed instance bound to a code prop no design prop joins echoes the story\'s words; outside one, or joined, it stays bound',
    placedEcho('label/label', 'label', props, all, design) && !placedEcho('title', 'label', props, all, design) && !placedEcho('label/label', 'value', props, all, design)
    && !placedEcho('label/label', 'label', props, all, { props: { text: { type: 'string' } } }, { text: 'label' }) && !placedEcho('label/label', 'label', props, all, null)); }
// (2026-11-28, a text area's body: a value ending in a space is the text a browser lays out without it)
ok('a text binds to the prop whose value it holds as a browser lays it out, white space collapsed and none at its ends',
  boundText('Lorem ipsum. Dolor', 'area/text', { body: { type: 'string', code: 'body', sample: 'Lorem  ipsum.\nDolor ' } }, {}, null) === 'body'
  && boundText('Lorem ipsum', 'area/text', { body: { type: 'string', code: 'body', sample: 'Lorem ipsum.' } }, {}, null) === undefined);
ok('a name its id spells back is no name of its own; one it does not (a slash, other words) is kept',
  !keepsName('Action footer', 'footer/menu/actionFooter') && !keepsName('Action footer', 'x/actionFooter_2') && keepsName('Context menu item / Default', 'a/contextMenuItemDefault') && keepsName('Footer', 'x/actionFooter') && keepsName('Item 2', 'list/item2') && keepsName('Icon 24', 'a/icon24'));
{ const c = { anatomy: { root: { modes: { 'color-palette': 'color-palette-1', 'color-palette-1': 'blue' } }, label: {} }, variants: [{ when: {}, set: { 'root.modes': { 'color-palette-2': 'red' } } }] };
  const k = modeKeysOf([{ key: 'theme' }, { key: 'color-palette' }], c);
  ok('the mode keys read are the tokens\' axes and every key the contract sets a mode under, a collection the tokens lack (its own slug), one a variant sets and one on a part a variant adds included',
    ['theme', 'color-palette', 'color-palette-1', 'color-palette-2'].every((x) => k.includes(x)) && k.length === 4 && modeKeysOf([{ key: 'theme' }], null).join() === 'theme'
    && modeKeysOf([], { anatomy: {}, variants: [{ when: { x: true }, add: { icon: { kind: 'instance', modes: { 'glyph-colour': 'link' } } } }] }).join() === 'glyph-colour'); }
{ // stacking first on top per combination, where the box draws one child or none
  const design = { props: { size: { type: 'enum', values: ['md', 'sm'], default: 'md' }, open: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0, firstOnTop: true } }, bar: { kind: 'container', parent: 'root', layout: { direction: 'row', firstOnTop: true } },
      tip: { kind: 'container', parent: 'root', layout: { direction: 'row', firstOnTop: true } }, free: { kind: 'container', parent: 'root', layout: { direction: 'row', firstOnTop: true } } },
    variants: [{ when: { size: 'sm' }, set: { 'root.layout': { direction: 'row', gap: 0, firstOnTop: true }, 'bar.layout': { direction: 'column' } } },
      { when: { open: true }, add: { pop: { kind: 'container', parent: 'root', layout: { direction: 'column', firstOnTop: true } } } },
      { when: { size: 'sm', open: true }, set: { 'pop.layout': { direction: 'column' } } }] };
  const code = { props: structuredClone(design.props),
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } }, bar: { kind: 'container', parent: 'root', layout: { direction: 'row' } },
      free: { kind: 'container', parent: 'root', overlap: true, layout: { direction: 'row' } }, dot: { kind: 'container', parent: 'free' }, ring: { kind: 'container', parent: 'free', position: 'absolute' } },
    variants: [{ when: { size: 'sm' }, set: { 'root.layout': { direction: 'row', gap: 4 } } },
      { when: { open: true }, add: { pop: { kind: 'container', parent: 'root', layout: { direction: 'column', firstOnTop: true } }, tip: { kind: 'container', parent: 'root', layout: { direction: 'row' } } } }] };
  const project = structuredClone(code), read = structuredClone(code);
  stackLikeDesign(code, design, (t) => t, null, undefined, { ownPage: true });
  stackLikeDesign(project, design, (t) => t);
  const combos = ['md', 'sm'].flatMap((size) => [true, false].map((open) => ({ size, open })));
  const fot = (c, w, id) => { const x = expand(c, w)[id]; return x && x.layout ? !!x.layout.firstOnTop : undefined; };
  // covers from-code: reverse-z-index
  // (2026-12-10: on the toolkit's own page a box of two children or more keeps the stacking the code says, to-code
  // writing it by z-index wherever the design stacks them first on top: root here, as read; on a project's, whose code
  // need say none where they cannot meet, the design's, as before)
  // (2026-12-10, later: a box drawing one child or none on both sides, bar, tip and pop here, orders nothing, so its
  // stacking is no value of either side, to-figma unstacked: left as read on both pages, never the design's taken)
  ok('stacking first on top of a box drawing one child or none on both sides is left as read, on the toolkit\'s page and a project\'s; a box of two or more keeps its own on the toolkit\'s page and takes the design\'s on a project\'s where they cannot meet',
    combos.every((w) => ['bar', 'tip', 'pop'].every((id) => fot(code, w, id) === fot(read, w, id) && fot(project, w, id) === fot(read, w, id)))
    && combos.every((w) => fot(code, w, 'root') === false) && fot(project, { size: 'sm', open: false }, 'root') === true
    && combos.every((w) => fot(code, w, 'free') === false)); }
{ // 2026-11-29: a self leg's Style read as styleOption (style is the story's own word), joined by an arg alone where
  // its values are the design's words (external.mjs effectiveProps since 2a2396396): the prop still takes the design's key,
  // so stackLikeDesign finds the inline combinations and stacks them as the design does (a library's text input, Inline;
  // a box of two children on a project's page, which need say none where they cannot meet; one of one child orders
  // nothing, 2026-12-10)
  const lay = (direction, firstOnTop) => ({ direction, gap: direction === 'row' ? 8 : 0, ...(firstOnTop && { firstOnTop: true }) });
  const design = { props: { style: { type: 'enum', values: ['default', 'inline'], default: 'default', figma: 'Style' } },
    anatomy: { root: { kind: 'container', layout: lay('column', true) }, a: { kind: 'container', parent: 'root' }, b: { kind: 'container', parent: 'root' } },
    variants: [{ when: { style: 'inline' }, set: { 'root.layout': lay('row', true) } }] };
  const read = () => ({ props: { styleOption: { type: 'enum', values: ['default', 'inline'], default: 'default', code: 'styleOption' } },
    anatomy: { root: { kind: 'container', layout: lay('column') }, a: { kind: 'container', parent: 'root' }, b: { kind: 'container', parent: 'root' } },
    variants: [{ when: { styleOption: 'inline' }, set: { 'root.layout': lay('row') } }] });
  const added = [], bare = joinedPropKeys(read(), design.props, { style: 'styleOption' }, { add: (k) => added.push(k) });
  const whole = joinedPropKeys(read(), design.props, { style: { arg: 'styleOption', values: { default: 'default', inline: 'inline' } } });
  ok('an enum joined by its arg alone (its values the design\'s words) takes the design\'s key, name and values, as one joined with its values does',
    JSON.stringify(bare) === JSON.stringify(whole) && Object.keys(bare.props).join() === 'style' && bare.props.style.figma === 'Style' && bare.variants[0].when.style === 'inline' && added.join() === 'props.style', JSON.stringify([bare, added]));
  stackLikeDesign(bare, design, (t) => t);
  ok('…so its stacking follows the design\'s at the combinations its variants hold (the inline row first on top)',
    !!(expand(bare, { style: 'inline' }).root.layout || {}).firstOnTop && !!(expand(bare, { style: 'default' }).root.layout || {}).firstOnTop, JSON.stringify(bare));
  const three = { style: { type: 'enum', values: ['default', 'inline', 'compact'], default: 'default', figma: 'Style' } };
  const cased = joinedPropKeys({ props: { styleOption: { type: 'enum', values: ['default', 'inline', 'Compact'], default: 'default', code: 'styleOption' } }, anatomy: {}, variants: [{ when: { styleOption: 'Compact' }, set: {} }] }, three, { style: 'styleOption' });
  ok('…and one where a code value differs from the design\'s in case (Compact for compact) is left as it was, its variant kept: a bare arg says the same spelling',
    Object.keys(cased.props).join() === 'styleOption' && cased.variants.length === 1 && cased.variants[0].when.styleOption === 'Compact', JSON.stringify(cased));
  const bool = joinedPropKeys({ props: { open: { type: 'boolean', default: false, code: 'open' } }, anatomy: {}, variants: [] }, { expanded: { type: 'boolean', default: false, figma: 'Expanded' } }, { expanded: 'open' });
  ok('…while a boolean joined by its arg alone is left as it was (only an enum\'s bare arg says its values)', Object.keys(bool.props).join() === 'open', JSON.stringify(bool)); }
{ // 2026-11-28: a placed instance the design stacks first on top where its component, at its props, stacks none (a
  // checkbox's toggletip): the reading keeps no layout for it (its component's), and where the page draws its children
  // apart, how they stack shows nowhere, so it is the design's; where they meet, or the override changes more, it is not
  // (byComponentName from derive.cjs, imported above)
  const lay = { direction: 'column', gap: 0, align: 'end', crossAlign: 'center', padding: { top: 0, end: 0, bottom: 0, start: 0 } };
  const tip = { contract: 1, component: 'Tip', props: {}, anatomy: { root: { kind: 'container', layout: lay }, a: { kind: 'container', parent: 'root' }, b: { kind: 'container', parent: 'root' } }, variants: [] };
  const design = { props: { on: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } } },
    variants: [{ when: { on: true }, add: { tip: { kind: 'instance', parent: 'root', component: 'Tip', layout: { ...lay, firstOnTop: true } } } }] };
  const read = (overlap) => ({ props: { on: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 0 } } },
    variants: [{ when: { on: true }, add: { tip: { kind: 'instance', parent: 'root', component: 'Tip', ...(overlap && { overlap: true }) } } }] });
  const at = (c) => (expand(c, { on: true }).tip || {}).layout;
  const apart = read(false), met = read(true), more = read(false);
  stackLikeDesign(apart, design, (t) => t, byComponentName([tip]));
  stackLikeDesign(met, design, (t) => t, byComponentName([tip]));
  stackLikeDesign(more, { ...design, variants: [{ when: { on: true }, add: { tip: { kind: 'instance', parent: 'root', component: 'Tip', layout: { ...lay, align: 'start', firstOnTop: true } } } }] }, (t) => t, byComponentName([tip]));
  ok('a placed instance stacked first on top by the design alone takes it where its children are drawn apart; not where they meet, nor where the override changes more',
    JSON.stringify(at(apart)) === JSON.stringify({ ...lay, firstOnTop: true }) && at(met) === undefined && at(more) === undefined, JSON.stringify([at(apart), at(met), at(more)]));
  // (2026-12-10: one whose component draws one child at its props, a toggletip shut, orders nothing: left as read)
  const tip1 = { ...tip, anatomy: { root: tip.anatomy.root, a: tip.anatomy.a } }, shut = read(false);
  stackLikeDesign(shut, design, (t) => t, byComponentName([tip1]));
  ok('…and one whose component draws one child there takes nothing: its stacking orders nothing', at(shut) === undefined, JSON.stringify(at(shut)));
  // 2026-11-30: its tags say what it took: the layout whole for the instance (no layout of the code's there), so a guess
  const was = read(false), now = structuredClone(was); stackLikeDesign(now, design, (t) => t, byComponentName([tip]));
  ok('stackPaths: a layout the code has none of, taken whole on a layer of its own, is tagged as the layout', JSON.stringify(stackPaths(was, now)) === JSON.stringify(['variants.1.set.tip.layout']), JSON.stringify(stackPaths(was, now)));
  // 2026-12-03: a placed instance's insides the reading draws (its mapping names them: a page footer's Button > Content),
  // which the design lists none of: stacked as the placed component's own drawing at the instance's props stacks them,
  // as the component's own reading takes it, never left unread (a content of two children on a project's page, where
  // they cannot meet; of one child it orders nothing and is left as read, 2026-12-10)
  const btn = { contract: 1, component: 'Button', props: {}, anatomy: { root: { kind: 'container', layout: lay }, content: { kind: 'container', parent: 'root', layout: { ...lay, firstOnTop: true } }, 'content/a': { kind: 'text', parent: 'content' }, 'content/c': { kind: 'text', parent: 'content' } }, variants: [] };
  const footer = { props: {}, anatomy: { root: { kind: 'container', layout: lay }, b: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [] };
  const placed = { props: {}, anatomy: { root: { kind: 'container', layout: lay }, b: { kind: 'instance', parent: 'root', component: 'Button' }, 'b/content': { kind: 'container', parent: 'b', layout: { ...lay } }, 'b/content/a': { kind: 'text', parent: 'b/content' }, 'b/content/c': { kind: 'text', parent: 'b/content' } }, variants: [] };
  stackLikeDesign(placed, footer, (t) => t, byComponentName([btn]));
  ok('inside a placed instance the design lists none of, the reading\'s insides stack as the placed component\'s own', placed.anatomy['b/content'].layout.firstOnTop === true, JSON.stringify(placed.anatomy['b/content']));
  // (review of 2026-12-10: the component's layers are counted under their holder as keyed, so a content the code draws
  // with one child where the component draws two is no lone box, and a box holding the instance with one child is one)
  const short = { props: {}, anatomy: { root: { kind: 'container', layout: lay }, b: { kind: 'instance', parent: 'root', component: 'Button' }, 'b/content': { kind: 'container', parent: 'b', layout: { ...lay } }, 'b/content/a': { kind: 'text', parent: 'b/content' } }, variants: [] };
  stackLikeDesign(short, footer, (t) => t, byComponentName([btn]));
  const outer = { props: {}, anatomy: { root: { kind: 'container', layout: { ...lay } }, b: { kind: 'instance', parent: 'root', component: 'Button' } }, variants: [] };
  stackLikeDesign(outer, { ...footer, anatomy: { ...footer.anatomy, root: { kind: 'container', layout: { ...lay, firstOnTop: true } } } }, (t) => t, byComponentName([btn]));
  ok('…a content of one child in code and two in the component takes the component\'s; the box holding the instance alone is left as read',
    short.anatomy['b/content'].layout.firstOnTop === true && !outer.anatomy.root.layout.firstOnTop, JSON.stringify([short.anatomy['b/content'], outer.anatomy.root]));
}
{ const F = await import('./from-code.mjs');
  const swap = (empty) => ({ contract: 1, component: 'chip', props: { iconName: { type: 'swap', default: 'none', code: 'iconName', shows: ['icon'], glyph: 'house', ...(empty && { empty }) } },
    anatomy: { root: { kind: 'container' } }, variants: [{ when: { iconName: 'house' }, add: { icon: { kind: 'graphic', parent: 'root' } } }] });
  const none = F.asFigma(swap()), read = F.asFigma(swap(['none']));
  ok('a swap no drawing was read for is a gap: no default and no variant by the name of its value, one read is written whole',
    !('default' in none.contract.props.iconName) && none.contract.variants.length === 0 && JSON.stringify((none.gaps || []).map((g) => [g.at, g.kind])) === '[["props.iconName","shows-nothing"]]'
    && read.contract.props.iconName.default === false && read.contract.variants[0].when.iconName === true && read.gaps.length === 0, JSON.stringify(none));
  const asked = [], drawing = (els) => async (v) => { asked.push(v); return Object.fromEntries(els[v].map((id) => [id, {}])); };
  const icon = { type: 'enum', values: ['a', 'b', 'none'] };
  const less = F.drawnByCode && await F.drawnByCode(icon, drawing({ none: ['root'], a: ['root', 'icon'], b: ['root', 'icon'] })), once = asked.join();
  const full = F.drawnByCode && await F.drawnByCode(icon, drawing({ none: ['root', 'icon'], a: ['root', 'icon'], b: ['root'] }));
  ok('with no design the code\'s own drawing says whether none shows nothing, each value drawn once and no more than it takes',
    !!less && once === 'none,a' && F.showsNothing('none', ['a', 'b'], less) && !F.showsNothing('none', ['a', 'b'], full) && !F.showsNothing('a', ['b'], await F.drawnByCode({ type: 'enum', values: ['a', 'b'] }, null)), once);
  const said = F.unstatedOf && F.unstatedOf(swap(), { notes: ['icon: a border no Figma paint reads', 'iconName: unset, the story does not draw', 'a face not read'], gaps: none.gaps, assisted: { 'design-size': ['anatomy.icon.width'] } });
  ok('a reading gives what it could not read in the one shape: its gaps, a note each at the part or prop it names, and what it took from the design',
    !!said && JSON.stringify(said.gaps.map((g) => [g.at, g.kind])) === '[["props.iconName","shows-nothing"],["anatomy.icon","not-read"],["props.iconName","not-read"],["chip","not-read"]]' && said.gaps.every((g) => g.why)
    && JSON.stringify(said.assisted) === '{"design-size":["anatomy.icon.width"]}', JSON.stringify(said)); }
{ const { valuesOffDefault } = await import('./from-code.mjs');
  // a swap was asked for the literal `none` whatever its own empty value: where that is `None`, the pair drew a glyph and
  // was written as one showing nothing
  const swap = (o) => valuesOffDefault({ type: 'swap', default: 'star', shows: ['icon'], ...o }).join();
  ok('a swap is read beside other props at its own empty values, each by its name, and at its first glyph where its default is empty',
    [swap({ empty: ['None'] }), swap({ empty: ['None', ''] }), swap({ default: 'None', empty: ['none', 'None'], glyph: 'star' }), swap({ shows: null, empty: ['None'] })].join('|') === 'None|None,|star|'); }

// 2026-12-11 (no guesses): a collection without the mode asked is read at its recorded default mode, never its first; a
// one-mode collection at its one mode; with neither, its tokens carry no value at that mode, only their every-mode values
// (two modes the name asked fits: neither is taken, and never the default's value in their place; each mode a token is
// read in is asked as its collection names it, which its reader finds)
{ // (a mode no collection has, a page's "desktop": each at rest, never every collection asked for the first one's default by name)
  const led = { id: 'v', collection: 'Hues', collectionId: 'C:Hues', modeId: '1:0', modes: 2, further: [] }, t = { collections: { Hues: { id: 'C:Hues', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { ink: '#000000' }, Light: { ink: '#ffffff' } }, alias: {}, aliasTo: {} }, Part: { id: 'C:Part', modes: ['Light'], defaultMode: 'Light', values: { Light: { edge: '#ffffff' } }, alias: { Light: { edge: 'ink' } }, aliasTo: { Light: { edge: led } } } } };
  const at = (mode) => tokenTable(t, mode).find(([k]) => k === 'edge')[1];
  ok('a token that points into another collection is read at rest where no collection has the mode asked', at('desktop') === '#000000' && at('Light') === '#ffffff', JSON.stringify([at('desktop'), at('Light')])); }
{ const two = { collections: { C: { modes: ['Light', 'Dark', 'DARK '], defaultMode: 'Light', values: { Light: { x: '#ffffff' }, Dark: { x: '#111111' }, 'DARK ': { x: '#222222' } } } } }, row = tokenTable(two, 'dark')[0];
  ok('a token whose collection has two modes of the name asked has no value at it, its values in every mode kept', row[1] === undefined && row[4].length === 3, JSON.stringify(row));
  const { modesRead } = await import('./from-code-sources.mjs'), { readToken } = (await import('node:module')).createRequire(import.meta.url)('../snapshot/tokens.cjs');
  const snapshot = { collections: { C: { modes: ['Light', 'HighContrast'], defaultMode: 'Light', values: { Light: { x: '#ffffff' }, HighContrast: { x: '#000000' } } } } };
  ok('…and a mode named in capitals is read by its own name', modesRead({ snapshot, parity: { tiers: ['light'] } }).map((m) => readToken(snapshot, 'x', m, 'C').value).join() === '#ffffff,#000000' && modesRead({ snapshot: null, parity: { tiers: ['light'] } }).join() === 'light'); }
{ const t = tokenTable({ collections: { C: { modes: ['A', 'B'], defaultMode: 'B', values: { A: { x: '#000000' }, B: { x: '#ffffff' } } }, One: { modes: ['M'], values: { M: { y: 4 } } }, N: { modes: ['P', 'Q'], values: { P: { z: 1 }, Q: { z: 2 } } } } }, 'dark');
  const row = (n) => t.find((r) => r[0] === n);
  ok('a mode the collection lacks reads its recorded default mode, a one-mode collection its one, else no value but every mode\'s',
    row('x')[1] === '#ffffff' && row('y')[1] === 4 && row('z')[1] === undefined && JSON.stringify(row('z')[4]) === '[1,2]'); }
{ // an alias's value is read where it leads, in the mode asked: a value from code names no token whose value there is another
  const led = { id: 'v', collection: 'Theme', collectionId: 'C:Theme', modes: 2, further: [] };
  const t = tokenTable({ collections: { Theme: { id: 'C:Theme', modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { ink: '#111111' }, Dark: { ink: '#eeeeee' } } },
    Part: { id: 'C:Part', modes: ['Value'], defaultMode: 'Value', values: { Value: { label: '#111111', far: '#222222' } }, alias: { Value: { label: 'ink', far: 'gone' } }, aliasTo: { Value: { label: led, far: { ...led, collection: 'Brand', collectionId: 'C:Brand' } } } } } }, 'dark');
  const row = (n) => t.find((r) => r[0] === n);
  ok('a token that aliases another collection\'s has the value it leads to at the mode asked, every mode\'s beside it, and none where that is not known',
    row('label')[1] === '#eeeeee' && JSON.stringify(row('label')[4]) === '["#111111","#eeeeee"]' && row('far')[1] === undefined && designTokenFor('text', '#111111', t).value === '#111111' && !designTokenFor('text', '#111111', t).token, JSON.stringify([row('label'), row('far')])); }
// what the page or the design does not settle is said, never picked in silence (toolkit-standard §D 15, report a0fc2f41)
{
  const icon = (n) => ({ kind: 'instance', parent: 'root', component: n });
  const btn = { props: { icon: { type: 'instance', figma: 'Icon', swaps: ['icon'] } }, anatomy: { root: { kind: 'container' }, icon: icon('x') }, variants: [] };
  const read = (x) => { const said = []; return { w: swapsRead(btn, {}, x, {}, (n) => n, new Map(), (f, names) => said.push([f, ...names])).w, said }; };
  const two = read({ glyphs: ['Star', 'Bin'], layerGlyphs: [['icon', ['Star', 'Bin']]] }), loose = read({ glyphs: ['Caret', 'Star'], layerGlyphs: [] });
  ok('of several glyphs drawn where a swap goes the first is read, and the swap is said with them all; none found in its own layer, the same',
    two.w.Icon === 'Star' && JSON.stringify(two.said) === '[["Icon","Star","Bin"]]' && loose.w.Icon === 'Caret' && JSON.stringify(loose.said) === '[["Icon","Caret","Star"]]', JSON.stringify([two, loose]));
  const one = read({ glyphs: ['Star', 'Star'], layerGlyphs: [['icon', ['Star', 'Star']]] });
  ok('…and one glyph, drawn twice, is said of nothing', one.w.Icon === 'Star' && !one.said.length, JSON.stringify(one));

  const named = { props: btn.props, anatomy: btn.anatomy, variants: [] }, spell = (n) => n.split('/').pop(), saidAs = (...glyphs) => { const said = []; swapsRead(named, {}, { glyphs, layerGlyphs: [['icon', glyphs]] }, {}, spell, new Map(), (f, names) => said.push([f, ...names])); return JSON.stringify(said); };
  ok('…nor one glyph the page marks two ways, by its path and by its name; two are said as the design spells them', saidAs('icons/menu', 'menu') === '[]' && saidAs('icons/menu', 'menu', 'icons/bin') === '[["Icon","menu","bin"]]', saidAs('icons/menu', 'menu'));

  const lost = (...glyphs) => { const said = []; const r = swapsRead(btn, {}, { glyphs, layerGlyphs: [['icon', glyphs]] }, {}, (n) => (n === 'Star' ? n : null), new Map(), (...x) => said.push(x)); return JSON.stringify([r.w, said]); };
  ok('…and where the first of several has no name in the design the swap is not read, and that is said', lost('Mark', 'Star') === '[{},[["Icon",["Mark","Star"],true]]]' && lost('Star', 'Mark') === '[{"Icon":"Star"},[["Icon",["Star","Mark"]]]]', lost('Mark', 'Star') + lost('Star', 'Mark'));

  // what is read as the first of several alike is tagged where it stands (from-code-run placedProps)
  { const tagged = (stated) => { const A = assistsOf(); (propsRead.firstsStanding || (() => {}))(A, 'btn', [['Icon', 'first-glyph'], ['Size', 'first-value']], stated); return JSON.stringify(A.out()); };
    ok('a glyph and a value read as the first of several are tagged on the instance\'s prop; one the sheet states at the state is not', tagged(null) === '{"first-glyph":["anatomy.btn.with.Icon"],"first-value":["anatomy.btn.with.Size"]}' && tagged('Icon=Star') === '{"first-value":["anatomy.btn.with.Size"]}', tagged(null)); }

  // several values an element's attributes fit alike
  { const said = (axes, combos, host, o) => { const out = [], { w } = placedAxes(axes, combos, host, { ...o, say: (ax, vals) => out.push([ax, ...vals]) }); return JSON.stringify([w, out]); };
    const tone = { Tone: { Red: { danger: true }, Loud: { loud: true }, Both: { danger: true, loud: true } } }, two = { Tone: { Red: { danger: true }, Loud: { loud: true } } };
    ok('an element whose attributes fit two values of an axis alike is read at the first, and both are said; one that fits one, or fits one the closest, says nothing',
      said(two, null, { danger: '', loud: '' }) === '[{"Tone":"Red"},[["Tone","Red","Loud"]]]' && said(two, null, { loud: '' }) === '[{"Tone":"Loud"},[]]' && said(tone, null, { danger: '', loud: '' }) === '[{"Tone":"Both"},[]]', said(two, null, { danger: '', loud: '' }));
    const pair = { 'Size=S, Tone=Red': { danger: true }, 'Size=S, Tone=Loud': { loud: true } };
    ok('…of whole combinations, the axes they differ on', said(null, pair, { danger: '', loud: '' }) === '[{"Size":"S","Tone":"Red"},[["Tone","Red","Loud"]]]' && said(null, pair, { danger: '' }) === '[{"Size":"S","Tone":"Red"},[]]', said(null, pair, { danger: '', loud: '' }));
    ok('…of values that ask for no args, or for one pointer state alone, the same', said({ Tone: { None: {}, Plain: {}, Red: { danger: true } } }, null, { danger: 'false' }) === '[{"Tone":"None"},[["Tone","None","Plain"]]]'
      && said({ State: { Hover: { pseudo: 'hover' }, Over: { pseudo: 'hover' } } }, null, {}, { pseudo: 'hover' }) === '[{"State":"Hover"},[["State","Hover","Over"]]]'
      && said({ Tone: { None: {}, Red: { danger: true } } }, null, { danger: 'false' }) === '[{"Tone":"None"},[]]'); }
  // (and what a disabled one would be were it not, read the same way)
  { const said = (axes, combos) => { const out = [], x = placedAxes(axes, combos, { on: '', off: '', disabled: '' }, { takes: ['on', 'off', 'disabled'], say: (ax, vals) => out.push([ax, ...vals]) }); return JSON.stringify([x.w.State, x.enabledAs.State, out]); };
    const a = said({ State: { On: { on: true }, Off: { off: true }, Disabled: { on: true, off: true, disabled: true } } }, null), b = said(null, { 'State=On': { on: true }, 'State=Off': { off: true }, 'State=Disabled': { on: true, off: true, disabled: true } });
    ok('a disabled one whose value were it not disabled fits two alike is read at the first, and both are said, axes and combinations alike', [a, b].every((x) => x === '["Disabled","On",[["State","On","Off"]]]'), a + b); }
  // several props that hold the words a text draws
  { const props = { label: { type: 'string', code: 'label', sample: 'Go' }, suffix: { type: 'string', code: 'suffix', sample: 'Go' } };
    const bound = (design, saidBy = null, own = props) => { const out = []; return JSON.stringify([boundText('Go', 't', own, {}, design, {}, saidBy, (ks) => out.push(...ks)), out]); };
    ok('a text whose words two props hold is bound to the first, and both are said; one prop, one the design sets it with or one the markup names says nothing',
      bound(null) === '["label",["label","suffix"]]' && bound(null, null, { label: props.label }) === '["label",[]]' && bound({ props: { suffix: { sets: ['t'] } } }) === '["suffix",[]]' && bound(null, 'suffix') === '["suffix",[]]', bound(null)); }

  const { ownInsides } = createRequire(import.meta.url)('./derive.cjs');
  const box = (order, background, o = {}) => ({ kind: 'container', parent: 'root', order, background, ...o });
  const placed = (parts, inner) => { const at = new Set(), x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'B' }, ...Object.fromEntries(Object.entries(inner).map(([k, e]) => [`b/${k}`, { ...e, parent: 'b' }])) }; ownInsides(x, (n) => (n === 'B' ? { component: 'B', props: {}, anatomy: { root: { kind: 'container' }, ...parts }, variants: [] } : null), { reading: true, partial: true, placed: at }); return [...at]; };
  // (the first part hidden there, the second stands at its place: matched to the first)
  ok('a reading\'s layer matched to its component\'s part by place alone is said; one its name finds is not',
    placed({ icon: box(0, 'A'), badge: box(1, 'B') }, { dot: box(0, 'B') }).join() === 'b/dot' && !placed({ icon: box(0, 'A'), badge: box(1, 'B') }, { badge: box(1, 'B') }).length);
  ok('…nor the only pair there is; two layers for one part are', !placed({ icon: box(0, 'A') }, { dot: box(0, 'B') }).length && placed({ icon: box(0, 'A') }, { dot: box(0, 'B'), spot: box(1, 'B') }).join() === 'b/dot');
  { const { colourKept } = await import('./from-code.mjs'), at = (parts) => { const A = assistsOf(); colourKept(A, { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'B' }, 'b/dot': { ...box(0, 'B'), parent: 'b' } }, (n) => (n === 'B' ? { component: 'B', props: {}, anatomy: { root: { kind: 'container' }, ...parts }, variants: [] } : null), { reading: true, partial: true }); return JSON.stringify(A.out()); };
    ok('a layer read against one of several parts, taken by its place, is assisted, as a value read and chosen is; the only pair is not', at({ icon: box(0, 'A'), badge: box(1, 'B') }) === '{"by-place":["anatomy.b/dot"]}' && at({ icon: box(0, 'A') }) === '{}', at({ icon: box(0, 'A'), badge: box(1, 'B') })); }
  ok('a name finds a part of its own kind alone: a text named as an instance is that part neither by name nor by place', (() => { const { innerMatch } = createRequire(import.meta.url)('./derive.cjs'), m = (part, layer) => JSON.stringify(innerMatch({ 'b/row': { parent: 'b', order: 0, ...layer } }, 'b', { root: { kind: 'container' }, row: { parent: 'root', order: 0, ...part } }).match);
    return m({ kind: 'instance', component: 'Row' }, { kind: 'text' }) === '{}' && m({ kind: 'text' }, { kind: 'instance', component: 'Row' }) === '{}' && m({ kind: 'text' }, { kind: 'text' }) === '{"row":"row"}' && m({ kind: 'instance', component: 'Row' }, { kind: 'container', foreign: true }) === '{"row":"row"}'; })());
  const star = (order) => ({ ...box(order), kind: 'instance', component: 'Star' });
  ok('…nor one the only part of its component there; of two of that component, it is', !placed({ icon: star(0) }, { star: star(0) }).length && placed({ lead: star(0), trail: star(1) }, { star: star(0) }).join() === 'b/star');
}
passed();
