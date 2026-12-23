#!/usr/bin/env node
// tools/component-contract: a contract derived from a stored spec says what the
// component means, and rebuilds every variant it was derived from.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import os from 'node:os';
import { walkKeys } from '../parity/spec-keys.mjs';

const require = createRequire(import.meta.url);
const { alignFromFigma: alignFromFigmaOf } = await import('./rules.mjs');
const { DEFAULTS_RELEASE, versionLess } = require('../snapshot/spec.cjs');
const { derive, expand, selfCheck, flipPoint, bridge, fold, mainsFrom, ownStyling, writtenOf, normalForm, ownGlyph, byComponentName, ownInsides, placedAs, fieldsOf } = require('./derive.cjs');
let n = 0;
const ok = (name, cond, detail) => { n++; if (!cond && detail !== undefined) console.error(detail); assert.ok(cond, name); console.log('ok', name); };

// A Button the way the plugin stores one: two variant axes, Disabled, the
// State axis, and two booleans whose icons share a layer name.
const icon = { name: 'Icon container', type: 'INSTANCE', instanceOf: 'Icon / Size=20', sizing: 'FIXED/FIXED', w: 20, h: 20 };
const label = (style, color = 'Text/inverse') => ({ name: 'Label', type: 'TEXT', text: 'Label', textStyle: style, fills: [color], sizing: 'HUG/HUG' });
const content = (size, extra = [], state = 'Rest', disabled = 'False') => ({
  name: 'Content', type: 'FRAME', layout: 'HORIZONTAL', align: 'CENTER/CENTER', sizing: 'HUG/HUG',
  pad: size === 'Large' ? [12, 12, 12, 12] : [8, 8, 8, 8], bindings: { pad: size === 'Large' ? ['S/12', 'S/12', 'S/12', 'S/12'] : ['S/8', 'S/8', 'S/8', 'S/8'], gap: 'S/4' }, gap: 4,
  fills: [disabled === 'True' ? 'Bg/disabled' : state === 'Hover' ? 'Bg/hover' : 'Bg/primary'],
  children: [...extra.filter((x) => x === 'left').map(() => icon), label(size === 'Large' ? 'Label/md' : 'Label/sm'), ...extra.filter((x) => x === 'right').map(() => icon)],
});
const variant = (size, disabled, state, extra = [], suffix = '') => ({ name: `Size=${size}, Disabled=${disabled}, State=${state}${suffix}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', children: [content(size, extra, state, disabled)] });
const grid = [];
for (const size of ['Large', 'Small']) for (const state of ['Rest', 'Hover', 'Loading']) grid.push(variant(size, 'False', state));
grid.push(variant('Large', 'True', 'Rest'), variant('Small', 'True', 'Rest'));
const spec = {
  name: 'Button', id: '1:1', key: 'k', props: { 'Label text': 'TEXT', 'Left icon': 'BOOLEAN', 'Right icon': 'BOOLEAN', Size: ['Large', 'Small'], Disabled: ['False', 'True'], State: ['Rest', 'Hover', 'Loading'] },
  links: { 'Label text': { kind: 'characters', layers: [['Content', 'Label']] } },
  variants: [...grid, ...grid.map((v) => variant(...v.name.match(/Size=(\w+), Disabled=(\w+), State=(\w+)/).slice(1), ['left'], ', Left icon=True')),
    ...grid.map((v) => variant(...v.name.match(/Size=(\w+), Disabled=(\w+), State=(\w+)/).slice(1), ['right'], ', Right icon=True'))],
};
const c = derive(spec);
const A = c.anatomy;

// covers derive: variant boolean-visibility state-hover state-disabled
ok('props in words no platform owns: a False/True axis is a boolean, a boolean\'s default is the side its trees were not flipped to, State is interaction per figma-standard rule 4',
  c.props.disabled.type === 'boolean' && c.props.disabled.default === false
  && c.props.leftIcon.type === 'boolean' && c.props.leftIcon.default === false
  && c.props.size.type === 'enum' && c.props.size.default === 'large' && c.props.size.figma === 'Size'
  && c.props.state.role === 'interaction' && c.props.state.pointer.join() === 'hover');
// covers derive: variant
ok('a False/True axis is said to be one, so a folded invalid list need not name it; a boolean property is not',
  c.props.disabled.axis === true && !('axis' in c.props.leftIcon));

// covers derive: boolean-visibility
ok('an element\'s id is its address: two booleans whose layers share a name show two elements, each named for its prop',
  'content/label' in A && c.props.leftIcon.shows.join() === 'content/leftIconIconContainer' && c.props.rightIcon.shows.join() === 'content/rightIconIconContainer');

// covers derive: text-prop
ok('a text property names the layer it sets, from the links the plugin records; the layer\'s content is the prop',
  c.props.labelText.sets.join() === 'content/label' && A['content/label'].content === '{labelText}');
// a tag that draws its dot at the large size only, and an icon inside its large dot's own instance
const tag = (size) => ({ name: `Size=${size}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN',
  children: [...(size === 'Large' ? [{ name: 'Dot', type: 'ELLIPSE', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['Ink'] }] : []), label('Label/sm')] });
const tc2 = derive({ name: 'Tag', id: '2:1', props: { Size: ['Large', 'Small'] }, variants: [tag('Large'), tag('Small')] });
// covers derive: variant
ok('a part drawn only under some props\' values carries that condition, read off every drawn variant',
  JSON.stringify(tc2.when) === JSON.stringify({ dot: { size: ['large'] } }) && !('when' in derive({ name: 'Tag', id: '2:1', props: { Size: ['Large'] }, variants: [tag('Large')] })));
// a set laid out as a grid (report d30f0a6e): each variant's cell in it is the set's canvas arrangement, as its x/y
// are, never the component's, as is a lone component's in a canvas grid; a cell in the component's own grid frame is its own
{
  const inner = (at) => ({ name: 'Cells', type: 'FRAME', layout: 'GRID', sizing: 'HUG/HUG', align: 'MIN/MIN', pad: [0, 0, 0, 0], gap: 0, w: 40, h: 20,
    grid: { columns: 2, rows: 1, columnGap: 0, rowGap: 0 }, children: [{ ...label('Label/sm'), cell: { row: 0, column: at, rowSpan: 1, columnSpan: 1 } }] });
  const gv = (size, col) => ({ ...tag(size), cell: { row: 0, column: col, rowSpan: 1, columnSpan: 1, alignX: 'CENTER' }, place: { x: col * 50, y: 0 }, children: [inner(col)] });
  const set = { w: 120, h: 40, layout: 'GRID', pad: [0, 0, 0, 0], gap: 0, grid: { columns: 2, rows: 1, columnGap: 8, rowGap: 0 } };
  const given = { name: 'Gridded', id: '2:9', props: { Size: ['Large', 'Small'] }, set, variants: [gv('Large', 0), gv('Small', 1)] }, was = JSON.stringify(given);
  const gc = derive(given);
  const rootCell = 'cell' in gc.anatomy.root || gc.variants.some((v) => Object.keys(v.set || {}).some((k) => k.startsWith('root.cell')));
  ok('a variant\'s cell in its set\'s grid is not the component\'s: no root.cell, in the anatomy or any variant', !rootCell, JSON.stringify({ root: gc.anatomy.root, variants: gc.variants }));
  ok('…while a cell in the component\'s own grid frame stays, per variant', gc.anatomy['cells/label'] && gc.anatomy['cells/label'].cell && gc.anatomy['cells/label'].cell.column === 0
    && gc.variants.some((v) => v.set && v.set['cells/label.cell'] && v.set['cells/label.cell'].column === 1), JSON.stringify({ a: gc.anatomy, v: gc.variants }));
  ok('…and the spec handed in is left as it was', JSON.stringify(given) === was);
  ok('…and a lone component placed in a canvas grid carries no root cell either: a root\'s cell is arrangement, as its x/y',
    !('cell' in derive({ name: 'Lone', id: '2:8', props: {}, variants: [gv('Large', 1)] }).anatomy.root));
}
// the default variant put first on a copy: a spec handed in with no stored `default` is left as it was
{
  const given = { name: 'Tag', id: '2:1', props: { Size: ['Large', 'Small'] }, defaultVariant: 'Size=Small', variants: [tag('Large'), tag('Small')] }, was = JSON.stringify(given);
  const dc = derive(given);
  ok('a default variant recorded second is put first on a copy, the spec handed in unchanged', JSON.stringify(given) === was && dc.variants.some((v) => v.when.size === 'large'), JSON.stringify(given.variants.map((v) => v.name)));
}
// a focus ring drawn at focus only, where disabled and focus are never drawn together
const ringed = (state, disabled) => ({ name: `State=${state}, Disabled=${disabled}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN',
  children: [label('Label/sm'), ...(state === 'Focus' ? [{ name: 'Focus ring', type: 'ELLIPSE', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['Ring'] }] : [])] });
const rc = derive({ name: 'Ringed', id: '3:1', props: { State: ['Rest', 'Focus'], Disabled: ['False', 'True'] }, variants: [ringed('Rest', 'False'), ringed('Focus', 'False'), ringed('Rest', 'True')] });
// covers derive: variant state-focus
ok('a condition names only the props it needs: one whose other values the grid never draws with the part is the invalid list\'s to say',
  JSON.stringify(rc.when) === JSON.stringify({ focusRing: { state: ['focus'] } }) && JSON.stringify(rc.invalid) === JSON.stringify([{ state: 'focus', disabled: true }]));
// covers derive: vector-shape
ok('an ellipse is recorded as one, as a box\'s corners alone cannot draw it', tc2.anatomy.dot.shape === 'ellipse');
// covers derive: text-prop
// (the no-guess rule, toolkit-standard §D 15: the walk records no TEXT defaultValue, and the words a layer holds in the
// default variant are not documented to be it)
const textGap = (d, id) => !('default' in d.props[id]) && !!d.unstated && d.unstated.gaps.some((g) => g.at === `props.${id}.default` && g.kind === 'text-default');
ok('a text property\'s default the walk does not record is left unwritten and said as a gap, never the words its layer holds in the default variant, and never a key a variant is chosen by',
  [c, derive({ ...spec, links: undefined })].every((d) => textGap(d, 'labelText') && JSON.stringify(d.unstated.assisted) === '{}')
  && [...c.variants, ...c.invalid].every((v) => !('labelText' in (v.when || v))), JSON.stringify([c.props.labelText, c.unstated]));

// covers derive: padding layout-direction size-hug var-float
ok('values are tokens where the design bound one, and layout is said without Figma\'s words',
  A.content.layout.padding.start === 'S/12' && A.content.layout.direction === 'row'
  && A.content.layout.align === 'center' && A.content.width === 'hug' && !('x' in A.content));

const small = c.variants.find((v) => !v.combination && v.when.size === 'small' && Object.keys(v.when).length === 1);
// covers derive: variant text-style padding var-float
ok('what one prop value changes is said once, as a layer: Small is its padding and its type style',
  small && small.set['content/label.typography'] === 'Label/sm' && small.set['content.layout'].padding.start === 'S/8'
  && c.variants.filter((v) => JSON.stringify(v).includes('Label/sm')).length === 1);

// covers derive: children-order
ok('a left icon moves the label along: order is part of the anatomy',
  A['content/label'].order === 0 && c.variants.find((v) => v.when.leftIcon === true).set['content/label.order'] === 1);

// covers derive: variant state-hover fill-solid var-color
ok('every stored variant rebuilds from the contract', selfCheck(spec, c).length === 0
  && JSON.stringify(expand(c, { size: 'small', state: 'hover' }).content.background) === '"Bg/hover"');

const blind = JSON.parse(JSON.stringify(c));
blind.variants.find((v) => !v.combination && v.when.size === 'small').set['content/label.typography'] = 'Label/md';
ok('…and a contract that says something else is caught: the check is not blind', selfCheck(spec, blind).length > 0);

// a prop none of whose values is drawn with the rest is left out: disabled and hover at every size is one entry
// covers derive: variant
ok('the variant-axis combinations the grid leaves out are listed, a prop that makes no difference left out',
  JSON.stringify(c.invalid.map((x) => JSON.stringify(x)).sort()) === JSON.stringify(['{"disabled":true,"state":"hover"}', '{"disabled":true,"state":"loading"}']));
const domains = [['size', ['small', 'large']], ['disabled', [false, true]], ['state', ['rest', 'hover']]];
// a prop is left out of every entry or none: size matters for small/rest, so it stays in all three
// covers derive: variant
ok('…and a prop kept where it makes a difference to any entry',
  JSON.stringify(fold([{ size: 'large', disabled: true, state: 'hover' }], domains)) === '[{"size":"large","disabled":true,"state":"hover"}]'
  && JSON.stringify(fold([{ size: 'large', disabled: true, state: 'hover' }, { size: 'small', disabled: true, state: 'hover' }, { size: 'small', disabled: true, state: 'rest' }], domains).map((x) => JSON.stringify(x)).sort()) === JSON.stringify(['{"size":"large","disabled":true,"state":"hover"}', '{"size":"small","disabled":true,"state":"hover"}', '{"size":"small","disabled":true,"state":"rest"}'].sort()));

// covers derive: text-prop
ok('a snapshot from before links says nothing it cannot read, rather than guessing',
  (() => { const old = derive({ ...spec, links: undefined }); return !('sets' in old.props.labelText) && old.anatomy['content/label'].content === 'Label' && old.props.leftIcon.shows.join() === 'content/leftIconIconContainer'; })());

ok('a deterministic derivation: the same spec, the same bytes', JSON.stringify(derive(spec)) === JSON.stringify(c));

// Review round of 2026-10-05: each case below was a defect that passed selfCheck.
const T = (name, kids) => ({ name, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', children: kids });
const icon2 = (fill) => ({ name: 'Icon', type: 'INSTANCE', instanceOf: 'Icon', sizing: 'FIXED/FIXED', w: 16, h: 16, fills: [fill] });
const text = (t, name = 'Label') => ({ name, type: 'TEXT', text: t, textStyle: 'Body', fills: ['Ink'], sizing: 'HUG/HUG' });

const placed = { name: 'Chip', props: { Placement: ['Start', 'End'] }, variants: [T('Placement=Start', [icon2('Ink'), text('A')]), T('Placement=End', [text('A'), icon2('Ink')])] };
const pc = derive(placed);
const swapped = JSON.parse(JSON.stringify(pc)); swapped.variants = [];
// covers derive: variant children-order
ok('an axis that only moves a layer is a change: Placement=End reorders, and a contract that forgets it is caught',
  pc.variants.length === 1 && pc.variants[0].set['icon.order'] === 1 && selfCheck(placed, pc).length === 0 && selfCheck(placed, swapped).length === 1);

const content2 = (kids) => [{ name: 'Content', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: kids }];
const onByDefault = { name: 'Button', props: { 'Left icon': 'BOOLEAN', 'Right icon': 'BOOLEAN', Size: ['Large'] }, variants: [
  T('Size=Large', content2([text('Go'), icon2('R')])),
  T('Size=Large, Left icon=True', content2([icon2('L'), text('Go'), icon2('R')])),
  T('Size=Large, Right icon=False', content2([text('Go')])) ] };
const oc = derive(onByDefault);
// covers derive: boolean-visibility
ok('a boolean is matched to the layer it adds by alignment, not by name: Left icon shows the new first icon, not the right one',
  oc.props.leftIcon.shows.join() === 'content/leftIconIcon' && oc.anatomy['content/icon'].background === 'R' && selfCheck(onByDefault, oc).length === 0);
const nested = { name: 'Button', props: { 'Left icon': 'BOOLEAN', Size: ['L'] }, variants: [T('Size=L', [text('Go')]), T('Size=L, Left icon=True', [{ name: 'Icon container', type: 'FRAME', children: [icon2('L')] }, text('Go')])] };
// covers derive: boolean-visibility
ok('inside a layer a boolean adds, its children keep their own names, and the boolean shows the layer it added, once',
  (() => { const n = derive(nested); return n.props.leftIcon.shows.join() === 'leftIconIconContainer' && 'leftIconIconContainer/icon' in n.variants[0].add && selfCheck(nested, n).length === 0; })());
// covers derive: boolean-visibility
ok('a boolean on by default shows the layers its flip hides', oc.props.rightIcon.default === true && oc.props.rightIcon.shows.join() === 'content/icon');

// a text property whose layer a boolean hides in the default variant takes its words from a variant that shows it
const hiddenWords = { name: 'Item', props: { Caption: 'TEXT', 'Show caption': 'BOOLEAN', Size: ['M'] },
  links: { Caption: { kind: 'characters', layers: [['Caption']] } },
  variants: [T('Size=M', [text('Go')]), T('Size=M, Show caption=True', [text('Go'), text('Hint', 'Caption')])] };
// covers derive: text-prop
ok('a text property hidden in the default variant takes no default from the variant that shows it: a gap', textGap(derive(hiddenWords), 'caption'));

// …and only from a variant where the property drives that layer: elsewhere the layer keeps its own words
const boundIn = { ...hiddenWords, props: { ...hiddenWords.props, Size: ['M', 'S', 'L'] }, links: { Caption: { kind: 'characters', layers: [['Caption']], variants: ['Size=L'] } },
  variants: [T('Size=M', [text('Go')]), T('Size=S', [text('Go'), text('Small', 'Caption')]), T('Size=L', [text('Go'), text('Hint', 'Caption')])] };
// covers derive: text-prop
ok('…nor from a variant where its property drives the layer', textGap(derive(boundIn), 'caption'));

// …the default variant included: where the property does not drive its layer there, the layer's own words are no default
const unboundAtDefault = { ...boundIn, variants: [T('Size=M', [text('Go'), text('Pick one', 'Caption')]), T('Size=S', [text('Go'), text('Small', 'Caption')]), T('Size=L', [text('Go'), text('Hint', 'Caption')])] };
// covers derive: text-prop
ok('…nor the default variant\'s own words where the property does not drive that layer', textGap(derive(unboundAtDefault), 'caption'));

// two text properties on one layer, each in its own variants: each default from where that property drives it
const shared = { name: 'Search', props: { Placeholder: 'TEXT', Value: 'TEXT', Filled: ['False', 'True'] },
  links: { Placeholder: { kind: 'characters', layers: [['Text']], variants: ['Filled=False'] }, Value: { kind: 'characters', layers: [['Text']], variants: ['Filled=True'] } },
  variants: [T('Filled=False', [text('Search', 'Text')]), T('Filled=True', [text('Typed', 'Text')])] };
// covers derive: text-prop
ok('two text properties on one layer each name the layer where they drive it, and neither takes its words as a default',
  (() => { const d = derive(shared); const set = (d.variants.find((v) => v.when.filled === true) || {}).set || {};
    return textGap(d, 'value') && textGap(d, 'placeholder') && d.anatomy.text.content === '{placeholder}' && set['text.content'] === '{value}'; })());

// …an older snapshot, whose links say no variants: one property takes the layer, the other none of its words
{ const old = { ...shared, links: { Placeholder: { kind: 'characters', layers: [['Text']] }, Value: { kind: 'characters', layers: [['Text']] } } };
  // covers derive: text-prop
  const d = derive(old); ok('two properties on one layer with no variants said: neither takes the other\'s words', !(d.props.placeholder.default === d.props.value.default && d.props.placeholder.default !== undefined)); }

const twoLabels = { name: 'Card', props: { Title: 'TEXT', Subtitle: 'TEXT', Size: ['M'] },
  links: { Title: { kind: 'characters', layers: [['Header', 'Label']] }, Subtitle: { kind: 'characters', layers: [['Header', 'Label[2]']] } },
  variants: [T('Size=M', [{ name: 'Header', type: 'FRAME', children: [text('T'), text('S')] }])] };
const tc = derive(twoLabels);
// covers derive: text-prop
ok('two text layers with one name are two links, numbered as the anatomy numbers them',
  tc.props.title.sets.join() === 'header/label' && tc.props.subtitle.sets.join() === 'header/label_2'
  && tc.anatomy['header/label'].content === '{title}' && tc.anatomy['header/label_2'].content === '{subtitle}');

const plainCard = { name: 'Card', props: { Size: ['M', 'L'] }, variants: [T('Size=M', content2([text('A')])), T('Size=L', content2([text('A')]))] };
const badged = { ...plainCard, variants: [plainCard.variants[0], T('Size=L', [...content2([text('A')]), { name: 'Badge', type: 'FRAME', children: [text('1')] }])] };
ok('an id depends on its own address only: a Label added elsewhere renames nothing',
  'content/label' in derive(plainCard).anatomy && 'content/label' in derive(badged).anatomy && 'badge/label' in derive(badged).variants[0].add);

const states = { name: 'Form', props: { State: ['Initial', 'Hover', 'Submitted'] }, variants: ['Initial', 'Hover', 'Submitted'].map((v) => T(`State=${v}`, [text(v)])) };
// covers derive: state-hover
ok('the State axis lists the pointer states it has, not whatever is not Rest or Loading', derive(states).props.state.pointer.join() === 'hover');

// covers derive: variant
ok('the default variant is the one the plugin names, when it names one',
  derive({ ...plainCard, defaultVariant: 'Size=L' }).props.size.default === 'l' && derive(plainCard).props.size.default === 'm');

const wide = { name: 'Wide', props: Object.fromEntries('ABCDEFG'.split('').map((k) => [k, ['1', '2', '3', '4']])), variants: [T('A=1, B=1, C=1, D=1, E=1, F=1, G=1', []), T('A=2, B=1, C=1, D=1, E=1, F=1, G=1', [])] };
// a fill only three props together change, whatever the fourth: a layer of the three, no combination listed whole
const trioSpec = { name: 'Trio', id: '3:1', props: { X: ['A', 'B'], Y: ['C', 'D'], Z: ['E', 'F'], W: ['G', 'H'] }, variants: [] };
for (const x of ['A', 'B']) for (const y of ['C', 'D']) for (const z of ['E', 'F']) for (const w of ['G', 'H'])
  trioSpec.variants.push({ name: `X=${x}, Y=${y}, Z=${z}, W=${w}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', fills: [x === 'B' && y === 'D' && z === 'F' ? 'F/trio' : 'F/base'], radius: w === 'H' ? 8 : 0, children: [] });
const trio = derive(trioSpec);
// covers derive: variant
ok('what three props change together is a layer of the three, and every combination rebuilds from it',
  trio.variants.some((v) => JSON.stringify(v.when) === '{"x":"b","y":"d","z":"f"}' && !v.combination) && !trio.variants.some((v) => v.combination) && selfCheck(trioSpec, trio).length === 0);
// covers derive: variant
ok('combinations too many to list are said to be unlisted, never left to read as all valid', derive(wide).invalid === null);

// A set named with " / " in it: the instance resolves to the stored name, never to the cut at the first " / ".
{
  const host = { name: 'Column', props: {}, variants: [{ name: 'Column', type: 'COMPONENT', children: [{ name: 'Cell', type: 'INSTANCE', instanceOf: 'Table - Cell / Fill / Size=md' }] }] };
  const comp = (c) => c.anatomy.cell.component;
  // covers derive: nested-instance
  ok('an instance of a set whose name holds " / " resolves to the stored name', comp(derive(host, ['Table - Cell / Fill', 'Column'])) === 'Table - Cell / Fill');
  // covers derive: nested-instance
  ok('and with no names known it cuts the variant off, where the variant begins (graph.cjs nameOf)', comp(derive(host)) === 'Table - Cell / Fill');
  ok('selfCheck\'s own contract is derived with the names it checks against', selfCheck(host, undefined, ['Table - Cell / Fill', 'Column']).length === 0);
}

// The state axis and its pointer states are settings, the project's where the
// caller passes them (projects.cjs deriveOptions), never literals in derive.
{
  const { deriveOptions } = require('../snapshot/projects.cjs');
  // covers derive: state-hover
  ok('a project\'s pointer states replace the house ones', derive(states, [], { pointerStates: ['Submitted'] }).props.state.pointer.join() === 'submitted');
  ok('a project\'s state axis is the one marked interaction', derive(states, [], { stateAxis: 'Mode' }).props.state.role === undefined);
  const ctx = { libraries: { K: { tokens: { stateAxis: 'Interaction', pointerStates: ['Hover'] } } } };
  ok('deriveOptions reads a library\'s merged settings, and nothing for a library they do not name',
    JSON.stringify(deriveOptions(ctx, 'K')) === '{"stateAxis":"Interaction","pointerStates":["Hover"],"settings":{"stateAxis":"Interaction","pointerStates":["Hover"]}}' && JSON.stringify(deriveOptions(ctx, 'X')) === '{}');
  // …and the contract derived under them is read under them: its library's, recorded (projects.cjs contractSettings)
  ok('a contract derive makes under a library\'s settings is read under those settings', require('../snapshot/projects.cjs').contractSettings(derive(states, [], deriveOptions(ctx, 'K'))) === ctx.libraries.K.tokens);
}

// A written contract's states, read by the mark derive left on it (layers.mjs statesOf, the docs site's States table):
// the default left out, each as Figma spells it, a pointer state the browser's and the rest the axis's.
{
  const { statesOf } = await import('./layers.mjs');
  const read = statesOf(derive(states, [], { pointerStates: ['Hover'] }));
  ok('the states are the marked axis\'s, its default left out', read.length > 0 && read.every((s) => s.axis === 'State') && !read.some((s) => /^rest$/i.test(s.name)));
  ok('a pointer state is the browser\'s, another on the axis the product\'s', read.find((s) => s.name === 'Hover').pointer === true && read.filter((s) => s.name !== 'Hover').every((s) => !s.pointer));
  ok('an axis not marked interaction has no states', statesOf(derive(states, [], { stateAxis: 'Mode' })).length === 0);
}

// the bridge: each contract element's stored layer path, read forward from the same nodes
{
  const b = bridge(spec);
  const c = derive(spec);
  ok('every contract element has the stored layer path the parity mappings name it by', Object.keys(c.anatomy).every((id) => (b.paths[id] || []).length > 0)
    && JSON.stringify(b.paths['content/label']) === '["Content > Label"]' && JSON.stringify(b.paths.root) === '["$root"]');
  ok('a boolean\'s own layer keeps the name Figma gives it, which its id, the boolean folded in, cannot say', c.variants.some((v) => v.add && v.add['content/leftIconIconContainer'] && v.add['content/leftIconIconContainer'].name === 'Icon container'));
  ok('a boolean\'s own layer keeps the path its own tree gives it, and the path names it back', b.paths['content/leftIconIconContainer'].includes('Content > Icon container')
    && b.ids['Content > Icon container'].includes('content/leftIconIconContainer'));
  // "Item 2" and the second "Item": a repeat is numbered past a separator, so the two never take one id
  const items = { name: 'Crumbs', id: '2:1', key: 'k2', props: { Size: ['Md'] }, variants: [{ name: 'Size=Md', type: 'COMPONENT', children: [
    { name: 'Item', type: 'TEXT', text: 'a' }, { name: 'Item', type: 'TEXT', text: 'b' }, { name: 'Item 2', type: 'TEXT', text: 'c' }] }] };
  ok('a layer named with a number and a repeated layer take two ids, never one', bridge(items).clashes.length === 0 && bridge(items).ids['Item 2'].join() === 'item2' && bridge(items).ids['Item#2'].join() === 'item_2');
  // 2026-11-24, the Figma oracle: a library names one layer `Text overflow` in some variants and `Text Overflow` in others
  // (and `Accordion content` with a trailing space); the bridge kept the first path alone, so the part read as missing
  // wherever Figma spelled it the other way
  const renamed = { name: 'Switch', id: '3:1', key: 'k3', props: { Size: ['Sm', 'Md'] }, variants: [
    { name: 'Size=Sm', type: 'COMPONENT', children: [{ name: 'Text overflow', type: 'FRAME', children: [{ name: 'Label', type: 'TEXT', text: 'a' }] }] },
    { name: 'Size=Md', type: 'COMPONENT', children: [{ name: 'Text Overflow', type: 'FRAME', children: [{ name: 'Label', type: 'TEXT', text: 'a' }] }] }] };
  const rb = bridge(renamed);
  ok('one part under two spellings of its name is at both paths, and the two are said as a clash',
    JSON.stringify(rb.paths.textOverflow) === '["Text Overflow","Text overflow"]' && JSON.stringify(rb.paths['textOverflow/label']) === '["Text Overflow > Label","Text overflow > Label"]' && rb.clashes.length === 2);
  // only a difference of case or surrounding space is one layer: other punctuation, or names no letter of which
  // camel-cases (two symbols folding to `layer`; two scripts no longer do, each keeps its letters), are two layers that share an id, and keep the first path alone
  const two = (a, b) => bridge({ name: 'Pair', id: '4:1', key: 'k4', props: { Size: ['Sm', 'Md'] }, variants: [
    { name: 'Size=Sm', type: 'COMPONENT', children: [{ name: a, type: 'FRAME' }] },
    { name: 'Size=Md', type: 'COMPONENT', children: [{ name: b, type: 'FRAME' }] }] });
  const trimmed = two('Accordion content', 'Accordion content ');
  ok('…a name with a trailing space is the same layer', Object.values(trimmed.paths).some((ps) => ps.length === 2));
  const punct = two('Text-overflow', 'Text overflow');
  ok('…a name that differs by punctuation is another layer, its path not merged', Object.values(punct.paths).every((ps) => ps.length === 1) && punct.clashes.length === 1);
  const scripts = two('标签', 'ラベル');
  ok('…two non-Latin names keep their letters, so each is its own id and no clash', Object.keys(scripts.paths).includes('标签') && Object.keys(scripts.paths).includes('ラベル') && scripts.clashes.length === 0);
  const symbols = two('★', '✦');
  ok('…two names with no letter fold to one id: two layers, their paths not merged', Object.values(symbols.paths).every((ps) => ps.length === 1) && symbols.clashes.length === 1);
}

// what the drawing compared with its original found lost on the way (a drawing pushed back to Figma, field by field):
// each a field the snapshot records and the contract now carries
{
  const one = derive({ name: 'Panel', id: '9:9', key: 'p', props: { Items: 'SLOT', 'Show search': 'BOOLEAN' }, slots: { Items: { description: 'What it lists', settings: { minChildren: 1 }, preferred: [] } },
    variants: [{ name: 'Panel', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'FIXED/HUG', w: 320, opacity: 0.5, bindings: { radius: 'R/0', opacity: 'O/half' }, children: [
      { name: 'Box', type: 'FRAME', layout: 'HORIZONTAL', firstOnTop: true, wrap: true, gap: 4, crossGap: 8, bindings: { crossGap: 'S/8', strokeWeight: ['S/1', null, 'S/1', null] }, strokes: ['C/line'], strokeSides: [1, 0, 1, 0], strokeAlign: 'CENTER', strokesInLayout: true, children: [
        { name: 'Option', type: 'FRAME', x: 0, y: 0 }, { name: 'Option', type: 'FRAME', x: 0, y: 0 }] },
      { name: 'Free', type: 'FRAME', children: [{ name: 'Dot', type: 'ELLIPSE', x: 6, y: 4, arc: { start: 0, end: 180, inner: 0 } }, { name: 'Line', type: 'VECTOR', x: 0, y: 20, strokes: ['C/line'], strokeCap: 'ROUND', outline: '0a1b2c3d', paths: [{ windingRule: 'NONE', data: 'M 0 0 L 8 0' }] }, { name: 'Ring', type: 'RECTANGLE', x: 0, y: 0, rotation: 45, constraints: 'STRETCH/CENTER', bindings: { strokeWeight: ['S/1', 'S/1', 'S/1', 'S/1'] } }] },
      { name: 'Items', type: 'SLOT', layout: 'VERTICAL' },
      { name: 'Words', type: 'TEXT', text: 'Hi', textAutoResize: 'HEIGHT', textAlignVertical: 'CENTER', letterSpacing: '2%', textCase: 'UPPER' }] }] });
  const A1 = one.anatomy;
  { const t = (r) => derive({ name: 'T', props: {}, variants: [{ name: 'T', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi', textAutoResize: r, textAlignVertical: 'CENTER' }] }] }).anatomy.w.verticalAlign;
    // covers derive: align-vertical
    ok('a text\'s vertical alignment is said as the design states it, a text that grows to its words too (a drawing that leaves it out is not the file)', t('HEIGHT') === 'center' && t('WIDTH_AND_HEIGHT') === 'center' && t('NONE') === 'center' && t(undefined) === 'center'); }
  { const w = derive({ name: 'T', props: {}, variants: [{ name: 'T', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi', w: 40, h: 20, textAutoResize: 'TRUNCATE' }] }] }).anatomy.w;
    ok('Figma\'s TRUNCATE text sizing is a fixed box that cuts its words: said as none and truncate, the one form code reads back', w.autoResize === 'none' && w.truncate === true); }
  { const held = derive({ name: 'Held', props: {}, variants: [{ name: 'Held', type: 'COMPONENT', layout: 'VERTICAL', children: [
      { name: 'Skel', type: 'INSTANCE', instanceOf: 'Skeleton', w: 40, h: 8, children: [{ name: 'Bar', type: 'RECTANGLE', x: 0, y: 0, w: 40, h: 8, constraints: 'STRETCH/STRETCH', fills: ['C/x'] }] }] }] }).anatomy;
    ok('a layer inside an instance keeps no constraints, as no position: an instance cannot override them (figma-fact: no-nested-position-override)', !!held['skel/bar'] && held['skel/bar'].constraints === undefined);
    // …unless its component's contract has no such layer (hidden there, shown by the instance): then nothing else says
    // where it sits, so it keeps its place, stretched over its parent with no size of its own
    const knob = { name: 'Knob', id: '9:7', props: {}, variants: [{ name: 'Knob', type: 'COMPONENT', w: 4, h: 44, sizing: 'FIXED/FIXED', fills: ['C/x'], children: [] }] };
    const shown = (bar) => derive({ name: 'Shown', props: {}, variants: [{ name: 'Shown', type: 'COMPONENT', layout: 'VERTICAL', children: [
      { name: 'Knob', type: 'INSTANCE', instanceOf: 'Knob', w: 4, h: 44, sizing: 'FIXED/FIXED', fills: ['C/x'], children: [bar] }] }] }, ['Knob'], { mains: mainsFrom({ Knob: knob }) }).anatomy['knob/layer'];
    const hid = shown({ name: 'Layer', type: 'RECTANGLE', x: 0, y: 0, w: 4, h: 44, sizing: 'FIXED/FIXED', constraints: 'STRETCH/STRETCH', fills: ['C/y'] });
    // covers derive: constraint-stretch position-xy
    ok('…but one its component\'s contract does not state keeps its place: stretched, at 0 from every edge, no size of its own',
      !!hid && JSON.stringify(hid.constraints) === JSON.stringify({ horizontal: 'stretch', vertical: 'stretch' }) && JSON.stringify(hid.absolute) === JSON.stringify({ x: 0, y: 0, end: 0, bottom: 0 }) && hid.width === undefined && hid.height === undefined);
    // (2026-12-09: a vertical slider's row of stops, 354 by 4 turned a quarter and stretched top to bottom, lost its 4)
    const turned = (rotation) => derive({ name: 'Turn', props: {}, variants: [{ name: 'Turn', type: 'COMPONENT', layout: 'VERTICAL', w: 40, h: 354, children: [
      { name: 'Stops', type: 'FRAME', absolute: true, rotation, x: 18, y: 354, w: 354, h: 4, sizing: 'FIXED/FIXED', constraints: 'CENTER/STRETCH', fills: ['C/x'] }] }] }).anatomy.stops;
    // covers derive: constraint-stretch
    // (and its length kept too: a turned border line drawn 1 long when its length was dropped instead)
    ok('…turned a quarter, it keeps both sides, its thickness and its length; unturned, the stretched side is dropped as before',
      turned(90).height === 4 && turned(90).width === 354 && turned(-90).height === 4 && turned(-90).width === 354 && turned(0).height === undefined && turned(0).width === 354, JSON.stringify(turned(90)));
    // one its component's contract does state is that component's, place and all: none given back
    const knobL = { ...knob, variants: [{ ...knob.variants[0], children: [{ name: 'Layer', type: 'RECTANGLE', x: 0, y: 0, w: 4, h: 44, sizing: 'FIXED/FIXED', constraints: 'STRETCH/STRETCH', fills: ['C/y'] }] }] };
    const stated = derive({ name: 'Shown', props: {}, variants: [{ name: 'Shown', type: 'COMPONENT', layout: 'VERTICAL', children: [
      { name: 'Knob', type: 'INSTANCE', instanceOf: 'Knob', w: 4, h: 44, sizing: 'FIXED/FIXED', fills: ['C/x'], children: [{ name: 'Layer', type: 'RECTANGLE', x: 0, y: 0, w: 4, h: 44, sizing: 'FIXED/FIXED', constraints: 'STRETCH/STRETCH', fills: ['C/y'] }] }] }] }, ['Knob'], { mains: mainsFrom({ Knob: knobL }) }).anatomy['knob/layer'];
    ok('…and one its component\'s contract states gets no place back', !stated || (stated.absolute === undefined && stated.constraints === undefined));
    // (one in a group inside the held instance takes its point in the group, as REST states it and as every other group's
    // layer does; until 2026-12-23 it kept the frame's, which no drawing read)
    const grouped = derive({ name: 'Shown', props: {}, variants: [{ name: 'Shown', type: 'COMPONENT', layout: 'VERTICAL', children: [
      { name: 'Knob', type: 'INSTANCE', instanceOf: 'Knob', w: 4, h: 44, sizing: 'FIXED/FIXED', fills: ['C/x'], children: [{ name: 'G', type: 'GROUP', x: 1, y: 2, w: 2, h: 40, children: [
        { name: 'Layer', type: 'RECTANGLE', x: 1, y: 2, w: 2, h: 40, sizing: 'FIXED/FIXED', constraints: 'MIN/MIN', fills: ['C/y'] }] }] }] }] }, ['Knob'], { mains: mainsFrom({ Knob: knob }) }).anatomy['knob/g/layer'];
    // covers derive: group position-xy
    ok('…one in a group inside a held instance has its point in the group', !!grouped && !!grouped.absolute && grouped.absolute.x === 0 && grouped.absolute.y === 0, JSON.stringify(grouped));
    // a boolean's flip, walked from a detached instance at its own sizes, keeps the variant's place for such a layer:
    // no per-boolean difference in where it sits
    const knobAt = (w, x) => ({ name: 'Knob', type: 'INSTANCE', instanceOf: 'Knob', x: 100, y: 0, w, h: 44, sizing: 'FIXED/FIXED', fills: ['C/x'], children: [{ name: 'Layer', type: 'RECTANGLE', x, y: 0, w: w - x, h: 44, sizing: 'FIXED/FIXED', constraints: 'STRETCH/STRETCH', fills: ['C/y'] }] });
    const flipC = derive({ name: 'Bar', id: '9:8', props: { 'Show label': 'BOOLEAN' }, links: { 'Show label': { kind: 'visible', layers: [['Label']] } },
      variants: [{ name: 'Bar', type: 'COMPONENT', w: 400, h: 44, children: [knobAt(4, 0), { name: 'Label', type: 'TEXT', text: 'Hi', x: 0, y: 0 }] },
        { name: 'Bar, Show label=False', type: 'COMPONENT', w: 420, h: 44, children: [knobAt(6, 1)] }] }, ['Knob'], { mains: mainsFrom({ Knob: knob }) });
    const offL = expand(flipC, { showLabel: false })['knob/layer'];
    ok('…and a boolean\'s flip keeps the variant\'s place for it, not its detached copy\'s', !!offL && offL.absolute.x === 0 && offL.absolute.end === 0 && !JSON.stringify(flipC.variants || []).includes('knob/layer')); }
  // a quarter turn: Figma keeps the node's own width and height (169 by 16) and lays out its turned box, 16 by 169, so its
  // sizing words name the parent's axes (FIXED across a column, FILL down it): said in its own axes, its width fills
  { const turned = (rotation, sizing) => derive({ name: 'Q', props: {}, variants: [{ name: 'Q', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'FIXED/FIXED', w: 44, h: 354, children: [
      { name: 'Track', type: 'FRAME', layout: 'HORIZONTAL', w: 169, h: 16, rotation, sizing }] }] }).anatomy.track;
    const q = turned(90, 'FIXED/FILL'), back = turned(-90, 'FIXED/FILL'), slant = turned(45, 'FIXED/FILL'), flat = turned(0, 'FILL/FIXED');
    // covers derive: rotation
    ok('a part turned a quarter says its own width and height, its sizing words moved off the parent\'s axes onto its own; any other turn as it is',
      q.width === 'fill' && q.height === 16 && q.rotation === 90 && back.width === 'fill' && back.height === 16 && slant.width === 169 && slant.height === 'fill' && flat.width === 'fill' && flat.height === 16);
    // (only where code lays it out by a wrapper, to-code turnedParts: in its parent's auto layout, no own axis hugging; a
    // part placed out of the flow, or one that hugs, turns in place and keeps its words as Figma lists them)
    const placed = derive({ name: 'Q', props: {}, variants: [{ name: 'Q', type: 'COMPONENT', layout: 'VERTICAL', w: 44, h: 354, children: [{ name: 'Track', type: 'FRAME', layout: 'HORIZONTAL', w: 169, h: 16, rotation: 90, sizing: 'FIXED/FILL', absolute: true, x: 0, y: 0 }] }] }).anatomy.track;
    const hugs = turned(90, 'HUG/FILL'), free = derive({ name: 'Q', props: {}, variants: [{ name: 'Q', type: 'COMPONENT', w: 44, h: 354, children: [{ name: 'Track', type: 'FRAME', w: 169, h: 16, rotation: 90, sizing: 'FIXED/FILL' }] }] }).anatomy.track;
    ok('a quarter turn placed out of the flow, in a frame with no auto layout, or hugging, keeps its sizing words as Figma lists them',
      placed.width === 169 && placed.height === 'fill' && hugs.width === 'hug' && hugs.height === 'fill' && free.width === 169 && free.height === 'fill');
    // (one rule with to-code: where code draws no wrapper (placed out of the flow in another variant, inside a placed
    // instance) the words stay Figma's in every variant, and the contract checks against its own variants)
    const track = (extra) => ({ name: 'Track', type: 'FRAME', layout: 'HORIZONTAL', w: 169, h: 16, rotation: 90, sizing: 'FIXED/FILL', ...extra });
    const two = { name: 'Q', props: { State: ['A', 'B'] }, variants: [
      { name: 'State=A', type: 'COMPONENT', layout: 'VERTICAL', w: 44, h: 354, children: [track({})] },
      { name: 'State=B', type: 'COMPONENT', layout: 'VERTICAL', w: 44, h: 354, children: [track({ absolute: true, x: 0, y: 0 })] }] };
    const twoC = derive(two);
    const inside = derive({ name: 'Q', props: {}, variants: [{ name: 'Q', type: 'COMPONENT', layout: 'VERTICAL', w: 44, h: 354, children: [
      { name: 'Bar', type: 'INSTANCE', instanceOf: 'Bar', layout: 'VERTICAL', w: 44, h: 354, children: [track({})] }] }] }).anatomy['bar/track'];
    ok('a quarter turn code draws no wrapper for (out of the flow in another variant, inside a placed instance) keeps Figma\'s words in every variant',
      twoC.anatomy.track.width === 169 && twoC.anatomy.track.height === 'fill' && selfCheck(two, twoC).length === 0 && inside && inside.width === 169 && inside.height === 'fill'); }
  { // a divider drawn as Figma's line (no height, turned to stand up) is a line, as an ellipse and a rectangle are said
    const spec = { name: 'D', props: {}, variants: [{ name: 'D', type: 'COMPONENT', layout: 'HORIZONTAL', w: 40, h: 20, children: [
      { name: 'Rule', type: 'LINE', w: 20, h: 0, rotation: -90, sizing: 'FIXED/FIXED', strokes: ['C/edge'] }, { name: 'Box', type: 'RECTANGLE', w: 0, h: 20, sizing: 'FIXED/FIXED' }] }] };
    const D = derive(spec);
    // covers derive: vector-shape rotation
    ok('a line is a line, its length its width, turned as it is; a rectangle of no width stays a rectangle', D.anatomy.rule.shape === 'line' && D.anatomy.rule.width === 20 && D.anatomy.rule.height === 0
      && D.anatomy.rule.rotation === -90 && D.anatomy.box.shape === 'rectangle' && selfCheck(spec, D).length === 0, JSON.stringify(D.anatomy)); }
  // covers derive: radius-uniform opacity var-float
  ok('a corner bound to a token is said by it at 0, and an opacity by its token', A1.root.radius === 'R/0' && A1.root.opacity === 'O/half');
  // covers derive: stroke-per-side stroke-center strokes-in-layout var-float
  ok('a stroke a side, each bound side by its token and the others by their width, drawn on its centre, which takes no room in Figma\'s layout whatever its frame includes (figma-fact:stroke-room-own-inside-only)', JSON.stringify(A1.box.border.width) === '["S/1",0,"S/1",0]' && A1.box.border.align === 'center' && A1.box.border.inLayout === undefined);
  // covers derive: constraint-stretch constraint-center rotation vector-shape
  ok('a rectangle is one, turned as it is, following its parent as it does, and a weight bound with no stroke painted is no stroke (nothing draws it)', A1['free/ring'].constraints.horizontal === 'stretch' && A1['free/ring'].constraints.vertical === 'center' && A1['free/ring'].shape === 'rectangle' && A1['free/ring'].rotation === 45 && A1['free/ring'].border === undefined);
  // a focus ring 4 outside its chip, stretched with it, and a badge pinned 2 in from its end: their far edges, and the
  // ring no size of its own, which would be one label's
  const pinned = derive({ name: 'Chip', id: '1:1', props: {}, variants: [{ name: 'Chip', type: 'COMPONENT', w: 81, h: 36, children: [
    { name: 'Focus ring', type: 'RECTANGLE', x: -4, y: -4, w: 89, h: 44, sizing: 'FIXED/FIXED', absolute: true, constraints: 'STRETCH/STRETCH' },
    { name: 'Badge', type: 'ELLIPSE', x: 71, y: 2, w: 8, h: 8, sizing: 'FIXED/FIXED', absolute: true, constraints: 'MAX/MIN' }] }] }).anatomy;
  // covers derive: constraint-stretch constraint-max position-xy
  ok('a part stretched with its parent is its offsets from both edges, no size; one pinned to the end, its offset from it',
    JSON.stringify(pinned.focusRing.absolute) === '{"x":-4,"y":-4,"end":-4,"bottom":-4}' && pinned.focusRing.width === undefined && pinned.focusRing.height === undefined
    && JSON.stringify(pinned.badge.absolute) === '{"x":71,"y":2,"end":2}' && pinned.badge.width === 8);
  // out of the flow only in an auto layout: in a frame with none, a layer flagged absolute (kept from a layout since
  // removed) is placed as every layer there is, by its point and constraints, never said out of the flow, which code
  // cannot draw apart; in an auto layout it still is
  const flowless = (layout) => derive({ name: 'Bar', id: '1:1', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', w: 354, h: 44, ...(layout && { layout }), children: [
    { name: 'Stops', type: 'FRAME', x: 0, y: 20, w: 354, h: 4, sizing: 'FIXED/FIXED', absolute: true, constraints: 'STRETCH/CENTER' }] }] }).anatomy.stops;
  // covers derive: absolute-in-auto-layout
  ok('a layer flagged absolute in a frame with no auto layout is placed by its point, never said out of the flow; in an auto layout it is',
    flowless(null).position === undefined && flowless(null).absolute.x === 0 && flowless('HORIZONTAL').position === 'absolute');
  // an icon centred in a 40 box a fraction off its middle (a library's toggleable icon button, 8.3 and 7.75): its far edges
  // too, so the distance of its centre from the parent's, (x - end) / 2, is said whatever sizes code gives either box
  const centred = derive({ name: 'Toggle', id: '1:1', props: {}, variants: [{ name: 'Toggle', type: 'COMPONENT', w: 40, h: 40, children: [
    { name: 'Icon', type: 'RECTANGLE', x: 8.3, y: 7.75, w: 24, h: 24, sizing: 'FIXED/FIXED', absolute: true, constraints: 'CENTER/CENTER' }] }] }).anatomy;
  // covers derive: constraint-center
  ok('a part centred in its parent is its offsets from both edges, and keeps its size', JSON.stringify(centred.icon.absolute) === '{"x":8.3,"y":7.75,"end":7.7,"bottom":8.25}' && centred.icon.width === 24 && centred.icon.height === 24);
  // a part scaled with a parent whose size the contract states as no number (a tab's state layer that fills, a ripple
  // 56 by 120 at 18.66, -36 in it, 56 by 48): its far edges too, so the share Figma keeps of the parent's drawn size,
  // x / (x + w + end), is said by the walk's numbers alone (help.figma.com 360039957734: Scale, a percentage of the frame)
  const tab = (sizing) => derive({ name: 'Tab', id: '1:1', props: {}, variants: [{ name: 'Tab', type: 'COMPONENT', w: 56, h: 48, ...(sizing && { sizing }), children: [
    { name: 'Ripple', type: 'ELLIPSE', x: 18.664063, y: -36, w: 56, h: 120, sizing: 'FIXED/FIXED', absolute: true, constraints: 'SCALE/SCALE' }] }] }).anatomy.ripple;
  const scaled = tab('HUG/FILL'), fixedTall = tab('HUG/FIXED'), unsaid = tab(null);
  // covers derive: constraint-scale
  ok('a part scaled with a parent that hugs or fills is its offsets from both edges there, and keeps its size; on an axis the parent is fixed on, or with no sizing recorded, its point alone',
    JSON.stringify(scaled.absolute) === '{"x":18.664063,"y":-36,"end":-18.664063,"bottom":-36}' && scaled.width === 56 && scaled.height === 120
    && JSON.stringify(fixedTall.absolute) === '{"x":18.664063,"y":-36,"end":-18.664063}' && JSON.stringify(unsaid.absolute) === '{"x":18.664063,"y":-36}', [scaled, fixedTall, unsaid]);
  // and in a parent of fixed sizing stretched in its own (a skeleton's shimmer 160 by 16 at -160, 0 in a box stretched
  // to a 160 by 16 root, or stretched on one axis only): the contract states that parent's size as no number on the axis
  // it stretches along, so the far edge says it there, as code reads it
  const box = (constraints) => derive({ name: 'Sk', id: '1:1', props: {}, variants: [{ name: 'Sk', type: 'COMPONENT', w: 160, h: 16, children: [
    { name: 'Box', type: 'FRAME', x: 0, y: 0, w: 160, h: 16, sizing: 'FIXED/FIXED', absolute: true, constraints, children: [
      { name: 'Shine', type: 'RECTANGLE', x: -160, y: 0, w: 160, h: 16, sizing: 'FIXED/FIXED', absolute: true, constraints: 'SCALE/SCALE' }] }] }] }).anatomy;
  const both = box('STRETCH/STRETCH'), tall = box('MIN/STRETCH');
  // covers derive: constraint-scale
  ok('a part scaled with a parent stretched in its own is its offsets from both edges on each axis that parent stretches along, its point alone on the other',
    JSON.stringify(both['box/shine'].absolute) === '{"x":-160,"y":0,"end":160,"bottom":0}' && JSON.stringify(tall['box/shine'].absolute) === '{"x":-160,"y":0,"bottom":0}'
    && both.box.width === undefined && tall.box.width === 160, [both, tall]);
  // a part scaled in a fixed frame that stretches in its own parent (a spacing block's frame stretched top to bottom in a
  // root 160 high, a rule scaled in it): the frame's height is dropped as its insets say it, so the rule's far edge is
  // said too, else the share is stated nowhere and the compare leaves it out (2026-12-18); on the axis the frame is fixed
  // on, its width says the share and none is written; a frame stretched but turned a quarter keeps its size and writes
  // none; and one inside an instance drawn open gets it back with the place set aside, read against the frame's own
  // stretch there, not the instance's copy that drops it
  const rule = { name: 'Rule', type: 'RECTANGLE', x: 20, y: 10, w: 100, h: 140, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/x'] };
  const stretchFrame = (frameTurn) => ({ name: 'Frame', type: 'FRAME', x: 0, y: 0, w: 160, h: 160, sizing: 'FIXED/FIXED', constraints: 'MIN/STRETCH', ...(frameTurn && { rotation: frameTurn }), children: [rule] });
  const block = (frameTurn) => derive({ name: 'Block', id: '1:1', props: {}, variants: [{ name: 'Block', type: 'COMPONENT', w: 160, h: 160, children: [stretchFrame(frameTurn)] }] }).anatomy;
  const stretchedUp = block(null), turnedUp = block(90);
  const emptyMain = { name: 'Foreign', id: '9:9', props: {}, variants: [{ name: 'Foreign', type: 'COMPONENT', w: 160, h: 160, sizing: 'FIXED/FIXED', children: [] }] };
  const openRule = derive({ name: 'Host', id: '1:2', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', layout: 'VERTICAL', children: [
    { name: 'Foreign', type: 'INSTANCE', instanceOf: 'Foreign', w: 160, h: 160, sizing: 'FIXED/FIXED', children: [stretchFrame(null)] }] }] }, ['Foreign'], { mains: mainsFrom({ Foreign: emptyMain }) }).anatomy['foreign/frame/rule'];
  // covers derive: constraint-scale
  ok('a part scaled in a frame stretched on that axis, its size dropped, is its offsets from both edges there, not on the axis the frame is fixed on; a frame turned a quarter writes none; inside an instance drawn open, the same',
    stretchedUp.frame.height === undefined && JSON.stringify(stretchedUp['frame/rule'].absolute) === '{"x":20,"y":10,"bottom":10}'
    && turnedUp['frame/rule'].absolute.bottom === undefined
    && !!openRule && !!openRule.absolute && openRule.absolute.bottom === 10 && openRule.absolute.end === undefined, [stretchedUp, turnedUp, openRule]);
  // and a part in a group in that frame, inside an instance drawn open (the group states no place of its own): the group's
  // child reads the frame holding the group, its stretch there, so the far edge is said as for a part the frame holds
  const groupRule = derive({ name: 'Host', id: '1:3', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', layout: 'VERTICAL', children: [
    { name: 'Foreign', type: 'INSTANCE', instanceOf: 'Foreign', w: 160, h: 160, sizing: 'FIXED/FIXED', children: [
      { ...stretchFrame(null), children: [{ name: 'Cluster', type: 'GROUP', w: 160, h: 160, children: [rule] }] }] }] }] }, ['Foreign'], { mains: mainsFrom({ Foreign: emptyMain }) }).anatomy;
  const groupedRule = groupRule['foreign/frame/cluster/rule'];
  // covers derive: constraint-scale
  ok('a part scaled in a group in a frame stretched on that axis, inside an instance drawn open, is its offset from the far edge there too',
    !!groupedRule && !!groupedRule.absolute && groupedRule.absolute.bottom === 10 && groupedRule.absolute.end === undefined, [groupRule]);
  // covers derive: vector-shape
  ok('a vector keeps its paths, Figma\'s own, and not their digest', JSON.stringify(A1['free/line'].paths) === '[{"windingRule":"NONE","data":"M 0 0 L 8 0"}]' && !('outline' in A1['free/line']));
  // a path that says nothing beyond the layer's box is no shape: a line along a box of no height (or width), which the
  // box and its stroke draw (to-figma's line), and code cannot write a path to compare
  { const vec = (w, h, data, windingRule = 'NONE', more = {}) => ({ name: 'V', type: 'VECTOR', w, h, x: 0, y: 0, sizing: 'FIXED/FIXED', strokes: ['C/line'], outline: '0a1b2c3d', paths: [{ windingRule, data }], ...more });
    const kept = (v, layout = 'VERTICAL') => 'paths' in derive({ name: 'T', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 320, h: 40, ...(layout && { layout }), children: [v] }] }).anatomy.v;
    // covers derive: vector-shape
    ok('a line along its box, either way, filling or stretched along it, carries no paths',
      [vec(320, 0, 'M 0 0 L 320 0'), vec(0, 40, 'M 0 0 L 0 40'), vec(320, 0, 'M 320 0 L 0 0'), vec(320, 0, 'M 0 0 L 320 0', 'NONE', { sizing: 'FILL/FIXED' })].every((v) => !kept(v))
      && !kept(vec(320, 0, 'M 0 0 L 320 0', 'NONE', { y: 20, constraints: 'STRETCH/MIN' }), null));
    // covers derive: vector-shape
    ok('…one stretched both ways keeps them: no side of no size is left for to-figma\'s line, which would draw it a frame',
      kept(vec(320, 0, 'M 0 0 L 320 0', 'NONE', { y: 20, constraints: 'STRETCH/STRETCH' }), null));
    // covers derive: vector-shape
    ok('…a path that says more keeps them: a closed box under any fill rule, a diagonal, a line across a box of height, a line short of its box, an inset or open box, a curve, two paths',
      [vec(24, 24, 'M 0 0 L 24 0 L 24 24 L 0 24 Z', 'NONZERO'), vec(24, 24, 'M 0 0 L 24 0 L 24 24 L 0 24 Z'), vec(8, 8, 'M 0 0 L 8 8'), vec(8, 8, 'M 0 4 L 8 4'), vec(320, 0, 'M 0 0 L 160 0'), vec(8, 8, 'M 1 1 L 7 1 L 7 7 L 1 7 Z'), vec(8, 8, 'M 0 0 L 8 0 L 8 8 L 0 8'),
        vec(8, 8, 'M 8 4 C 8 6.21 6.21 8 4 8 Z'), { ...vec(320, 0, 'M 0 0 L 320 0'), paths: [{ windingRule: 'NONE', data: 'M 0 0 L 320 0' }, { windingRule: 'NONE', data: 'M 0 0 L 320 0' }] }].every(kept)); }
  // covers derive: stroke-cap vector-shape
  ok('part of a circle keeps its arc, and a line its rounded ends', JSON.stringify(A1['free/dot'].arc) === '{"start":0,"end":180,"inner":0}' && A1['free/line'].border.cap === 'round');
  // covers derive: wrap counter-axis-spacing reverse-z-index var-float
  ok('wrapped rows keep the gap between them, and a box stacked first on top says so', A1.box.layout.firstOnTop === true && A1.box.layout.wrap === true && A1.box.layout.crossGap === 'S/8');
  // covers derive: position-xy layout-none
  ok('a repeat takes its name from its id; a part in a box no layout places is at its point there', !A1['box/option_2'].name && JSON.stringify(A1['free/dot'].absolute) === '{"x":6,"y":4}' && !A1['box/option'].absolute);
  // covers derive: slot
  // (the no-guess rule, toolkit-standard §D 15: which property a slot layer is the walk does not record, slotContentId)
  ok('a slot names no property the walk does not link it to: a gap, never the property named after the layer; the prop keeps its description',
    A1.items.content === undefined && one.unstated.gaps.some((g) => g.at === 'items.content' && g.kind === 'slot-property') && one.props.items.description === 'What it lists', JSON.stringify([A1.items, one.unstated]));
  // covers derive: text-autoresize-height align-vertical letter-spacing-percent case-upper
  ok('words no style sets keep their spacing and case, and how their box follows them', A1.words.autoResize === 'height' && A1.words.verticalAlign === 'center' && A1.words.letterSpacing === '2%' && A1.words.textCase === 'upper');
}

// 2026-11-22: the snapshot says a text with no style `literal`, never nothing, so the test above (no textStyle at all)
// passed while every real one lost its spacing, case and decoration. Snapshot 0.82.0 records its size and face, and
// only where it does are they carried: an older snapshot's contract stays as stored, its check with it
{
  const w = (t) => derive({ name: 'T', props: {}, variants: [{ name: 'T', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi', ...t }] }] }).anatomy.w;
  const before = { text: 'Hi\nyou', lineHeight: '16', letterSpacing: '0.16', textCase: 'UPPER', textDecoration: 'UNDERLINE', paragraphSpacing: 8, listSpacing: 8 };
  // (each expected side is what derive wrote at d67ed92d, before the fields, byte for byte)
  // covers derive: line-height-px letter-spacing-px paragraph-spacing list-spacing case-upper decoration-underline
  ok('a text of a snapshot before 0.82.0 (no size) derives as it did before the fields, whether literal, mixed or of no style said',
    JSON.stringify(w({ ...before, textStyle: 'literal' })) === '{"kind":"text","parent":"root","typography":"literal","content":"Hi\\nyou","order":0}'
    && JSON.stringify(w({ ...before, textStyle: 'mixed' })) === '{"kind":"text","parent":"root","typography":"mixed","content":"Hi\\nyou","order":0}'
    && JSON.stringify(w(before)) === '{"kind":"text","parent":"root","letterSpacing":"0.16","lineHeight":"16","paragraphSpacing":8,"listSpacing":8,"textCase":"upper","textDecoration":"underline","content":"Hi\\nyou","order":0}');
  const now = w({ ...before, text: 'Hi', textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular' });
  // (2026-11-30: its paragraph and list spacing whatever the sample's lines, the text's own, which a drawing that left
  // it out on a one-line label read back as none)
  // covers derive: letter-spacing-px case-upper decoration-underline paragraph-spacing list-spacing font-size font-family
  ok('a literal text whose size is recorded keeps its spacing, case and decoration, its paragraph and list spacing in one line of words too; its line height is its typography\'s',
    now.typography === 'literal 12/16 regular Inter' && now.letterSpacing === 0.16 && now.textCase === 'upper' && now.textDecoration === 'underline' && now.lineHeight === undefined && now.paragraphSpacing === 8 && now.listSpacing === 8);
  // 2026-12-12 (S2 F46): a text the walk records as holding no list (snapshot 0.138.0 listType NONE) has no list spacing in
  // the contract, which spaces nothing there; one that holds a list, or a walk that says nothing of it, keeps it
  const lit = { text: 'Hi', textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular' };
  // covers derive: list-spacing
  ok('a text the walk records as holding no list drops its list spacing, its paragraph spacing kept; a list, or a walk that says nothing of it, keeps it; the type is carried nowhere',
    !('listSpacing' in w({ ...lit, listSpacing: 8, paragraphSpacing: 8, listType: 'NONE' })) && w({ ...lit, listSpacing: 8, paragraphSpacing: 8, listType: 'NONE' }).paragraphSpacing === 8 && !('listSpacing' in w({ listSpacing: 8, listType: 'NONE' }))
    && w({ ...lit, listSpacing: 8, listType: 'UNORDERED' }).listSpacing === 8 && w({ ...lit, listSpacing: 8, listType: 'MIXED' }).listSpacing === 8 && w({ ...lit, listSpacing: 8 }).listSpacing === 8
    && !('listType' in w({ ...lit, listSpacing: 8, listType: 'UNORDERED' })));
  const hover = (listType) => derive({ name: 'T', props: { State: ['rest', 'hover'] }, variants: ['rest', 'hover'].map((st) => ({ name: `State=${st}`, type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', ...lit, ...(st === 'hover' && { listSpacing: 12, ...(listType && { listType }) }) }] })) }).variants;
  ok('…and a variant that spaces it alone, with no list, sets nothing; with nothing said of its list, sets it', JSON.stringify(hover('NONE')) === '[]' && JSON.stringify(hover(null)) === '[{"when":{"state":"hover"},"set":{"w.listSpacing":12}}]', JSON.stringify([hover('NONE'), hover(null)]));
  // 2026-12-05 (F4c): the decoration's face, the paragraph indent, the wrap and the hanging settings the walk now records
  // (0.114.0), carried as the text's own where no style gives them, the keys lower-cased or numbers as the contract keeps them
  const face = { textDecoration: 'UNDERLINE', textDecorationStyle: 'WAVY', textDecorationOffset: '3px', textDecorationThickness: '8%', textDecorationColor: '#ff0000', textDecorationSkipInk: false, paragraphIndent: 12, textWrapStyle: 'BALANCE', hangingPunctuation: true, hangingList: true };
  const faced = w({ textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular', ...face });
  const want = { textDecorationStyle: 'wavy', textDecorationOffset: '3px', textDecorationThickness: '8%', textDecorationColor: '#ff0000', textDecorationSkipInk: false, paragraphIndent: 12, textWrapStyle: 'balance', hangingPunctuation: true, hangingList: true };
  const pick = (keys) => keys.every((k) => faced[k] === want[k]);
  // covers derive: decoration-style
  ok('a literal text keeps its decoration style, lower-cased', pick(['textDecorationStyle']), JSON.stringify(faced));
  // covers derive: decoration-offset
  ok('…its decoration offset as written', pick(['textDecorationOffset']), JSON.stringify(faced));
  // covers derive: decoration-thickness
  ok('…its decoration thickness as written', pick(['textDecorationThickness']), JSON.stringify(faced));
  // covers derive: decoration-color
  ok('…its decoration colour', pick(['textDecorationColor']), JSON.stringify(faced));
  // covers derive: decoration-skip-ink
  ok('…a decoration that does not skip ink says false, and one that does says nothing', faced.textDecorationSkipInk === false && !('textDecorationSkipInk' in w({ textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular', textDecoration: 'UNDERLINE' })), JSON.stringify(faced));
  // covers derive: paragraph-indent
  ok('…its paragraph indent as a number', faced.paragraphIndent === 12 && typeof faced.paragraphIndent === 'number');
  // covers derive: hanging-punctuation
  ok('…its hanging punctuation', faced.hangingPunctuation === true);
  // covers derive: hanging-list
  ok('…its hanging list', faced.hangingList === true);
  // covers derive: wrap-balance
  ok('…a balanced wrap, lower-cased', faced.textWrapStyle === 'balance');
  // covers derive: wrap-pretty
  ok('…a pretty wrap too', w({ textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular', textWrapStyle: 'PRETTY' }).textWrapStyle === 'pretty');
  ok('…and a text of a style leaves them to it, as it does its decoration', !Object.keys(want).some((k) => k in w({ textStyle: 'Body/m', ...face })));
  const sized = w({ textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Semi Bold', lineHeight: '150%', letterSpacing: '2%' });
  // covers derive: font-size font-family font-weight line-height-percent letter-spacing-percent
  ok('…with its size and face recorded, its typography is its values, size/line height weight in px and its family; a share of that size for letter spacing its px', sized.typography === 'literal 12/18 semibold Inter' && sized.letterSpacing === 0.24 && sized.lineHeight === undefined, JSON.stringify(sized));
  // covers derive: line-height-auto font-style-name
  ok('…an Auto line height is the font\'s own, 0, as code reads normal; an italic says so', w({ textStyle: 'literal', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Regular', lineHeight: 'auto' }).typography === 'literal 14/0 regular Inter'
    && w({ textStyle: 'literal', fontSize: 14, fontFamily: 'Brand Sans Pro', fontStyle: 'Bold Italic', lineHeight: '20' }).typography === 'literal 14/20 bold italic Brand Sans Pro');
  const styled = w({ textStyle: 'Body/md', fontSize: 14, fontStyle: 'Regular', lineHeight: '20', letterSpacing: '0.16', textCase: 'UPPER' });
  // covers derive: text-style
  ok('…a styled text says its style alone: its spacing and case are the style\'s', styled.typography === 'Body/md' && styled.letterSpacing === undefined && styled.textCase === undefined);
  // covers derive: paragraph-spacing
  ok('…and words over two lines keep the spacing between their paragraphs', w({ textStyle: 'literal', fontSize: 12, text: 'a\nb', paragraphSpacing: 8 }).paragraphSpacing === 8);
}

// a set giving each size its own icon swap on the one layer (snapshot 0.61.0): each instance names its own
{
  const names = (size) => spec.variants.filter((v) => v.name.startsWith(`Size=${size}`) && !/icon=/.test(v.name)).map((v) => v.name);
  const sw = derive({ ...spec, props: { ...spec.props, 'Icon (20)': 'INSTANCE_SWAP', 'Icon (16)': 'INSTANCE_SWAP' },
    links: { ...spec.links, 'Icon (20)': { kind: 'mainComponent', layers: [['Content', 'Icon container']], variants: names('Large') }, 'Icon (16)': { kind: 'mainComponent', layers: [['Content', 'Icon container']], variants: names('Small') } } });
  const id = Object.keys(expand(sw, { leftIcon: true })).find((k) => /leftIcon/.test(k));
  const words = derive({ ...spec, links: { 'Label text': { kind: 'characters', layers: [['Content', 'Label']], variants: names('Large') } } });
  // covers derive: text-prop
  ok('a text its property drives in some variants only keeps its own words in the rest', words.anatomy['content/label'].content === '{labelText}' && expand(words, { size: 'small' })['content/label'].content === 'Label');
  // covers derive: instance-swap
  ok('an icon swapped by one property per size names its own at each size', expand(sw, { leftIcon: true })[id].swappedBy === 'icon20' && expand(sw, { leftIcon: true, size: 'small' })[id].swappedBy === 'icon16');
  // (snapshot 0.90.0) one property everywhere, but its layers each in their own variants: the icon layer is the large
  // swap's only at large; another property drives it at small
  const per = derive({ ...spec, props: { ...spec.props, 'Icon (20)': 'INSTANCE_SWAP', 'Icon (16)': 'INSTANCE_SWAP' },
    links: { ...spec.links, 'Icon (16)': { kind: 'mainComponent', layers: [['Content', 'Icon container']], variants: names('Small') },
      'Icon (20)': { kind: 'mainComponent', layers: [['Content', 'Icon container'], ['Elsewhere']], variants: [...names('Large'), ...names('Small')], layerVariants: [names('Large'), [...names('Large'), ...names('Small')]] } } });
  // and a text property's default is read off a layer it drives in the default variant, never one its own words fill there
  const tx = (name, text) => ({ name, type: 'TEXT', text, textStyle: 'Label/sm', fills: ['Ink'], sizing: 'HUG/HUG' });
  const badge = (size) => ({ name: `Size=${size}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', children: [tx('Badge', 'New'), tx('Title', 'Title')] });
  const bd = derive({ name: 'Badge', id: '4:1', defaultVariant: 'Size=Small', props: { Label: 'TEXT', Size: ['Large', 'Small'] }, variants: [badge('Large'), badge('Small')],
    links: { Label: { kind: 'characters', layers: [['Title'], ['Badge']], layerVariants: [['Size=Large', 'Size=Small'], ['Size=Large']] } } });
  // covers derive: text-prop
  ok('…a text property\'s default is not read off a layer it drives in the default variant either: a gap', textGap(bd, 'label'));
  // covers derive: instance-swap
  ok('…and a layer two properties drive in turn names each in the variants the walk gives that layer', expand(per, { leftIcon: true })[id].swappedBy === 'icon20' && expand(per, { leftIcon: true, size: 'small' })[id].swappedBy === 'icon16');
}

// a boolean hiding the first of two same-named buttons hides that one: the second, left, is still the primary
{
  const btn = (h) => ({ name: 'Button', type: 'INSTANCE', instanceOf: `Button / Hierarchy=${h}`, props: { Hierarchy: h } });
  const two = derive({ name: 'Footer', id: '1:2', key: 'f', props: { 'Show secondary': 'BOOLEAN' }, links: { 'Show secondary': { kind: 'visible', layers: [['Button']] } },
    variants: [{ name: 'Footer', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'FIXED/HUG', w: 400, children: [btn('Secondary'), btn('Primary')] },
      { name: 'Footer, Show secondary=False', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'FIXED/HUG', w: 420, children: [{ ...btn('Primary'), children: [{ name: 'Content', type: 'FRAME' }] }] }] });
  const off = expand(two, { showSecondary: false });
  // covers derive: boolean-visibility size-fixed
  ok('a flip changes nothing it shares with its variant: a detached instance\'s own size, or its instances walked whole, are not the boolean\'s', two.variants.every((v) => !v.set || !('root.width' in v.set)) && two.anatomy.root.width === 400 && !JSON.stringify(two).includes('Content'));
  // covers derive: boolean-visibility
  ok('a boolean hiding the first of two same-named layers hides that one, the other unchanged', !off.button && off.button_2 && off.button_2.with.Hierarchy === 'Primary' && two.props.showSecondary.shows.join() === 'button');
}

// a component that fills its set keeps the size the set gives it, a canvas fact
{
  const row = derive({ name: 'Row', id: '1:3', key: 'r', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'FILL/HUG', w: 420, h: 40, children: [] }] });
  ok('a component that fills its set keeps the width the set gives it', row.anatomy.root.width === 'fill' && row.anatomy.root.canvas.width === 420 && !('height' in row.anatomy.root.canvas));
}

// a part one layer adds inside a part another layer removes goes with its parent
{
  const orphan = { contract: 1, component: 'Bar', props: { second: { type: 'boolean', default: true }, title: { type: 'boolean', default: false } },
    anatomy: { root: { kind: 'container' }, b2: { kind: 'instance', parent: 'root', component: 'Button' } },
    variants: [{ when: { second: false }, remove: ['b2'] }, { when: { title: true }, add: { 'b2/label': { kind: 'text', parent: 'b2' } } }] };
  ok('a part goes with its parent: one added inside a removed part is not drawn', !expand(orphan, { second: false, title: true })['b2/label'] && !!expand(orphan, { title: true })['b2/label']);
}

{
  // an instance's insides are its component's: a copy of them is left out, an override kept, the instance's words its own
  const chip = { name: 'Chip', id: '9:1', props: { Label: 'TEXT' }, links: { Label: { kind: 'characters', layers: [['Text']] } },
    variants: [{ name: 'Chip', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', fills: ['Bg/chip'], children: [{ name: 'Text', type: 'TEXT', text: 'Label', textStyle: 'Label/sm', fills: ['Text/strong'], sizing: 'HUG/HUG' }] }] };
  const holder = (fill, words) => ({ name: 'Bar', id: '9:2', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Chip', type: 'INSTANCE', instanceOf: 'Chip', props: { Label: words }, layout: 'HORIZONTAL', sizing: 'HUG/HUG', fills: ['Bg/chip'], overrides: ['fills'],
      children: [{ name: 'Text', type: 'TEXT', text: words, textStyle: 'Label/sm', fills: [fill], sizing: 'HUG/HUG' }] }] }] });
  const mains = mainsFrom({ Chip: chip });
  const plain = derive(holder('Text/strong', 'Save'), ['Chip'], { mains }), over = derive(holder('Text/danger', 'Save'), ['Chip'], { mains });
  // covers derive: instance-overrides nested-instance
  ok('an opened instance keeps only what differs from its own component: its words are its props, an override of a fill stays',
    !('chip/text' in plain.anatomy) && plain.anatomy.chip.with.Label === 'Save' && over.anatomy['chip/text'] && over.anatomy['chip/text'].color === 'Text/danger'
    && 'chip/text' in derive(holder('Text/strong', 'Save'), ['Chip']).anatomy && selfCheck(holder('Text/danger', 'Save'), over, ['Chip'], { mains }).length === 0);
}
{
  // (2026-12-20) a layer stretched to its parent in a placed component (a focus ring 4 out on every side of a 16 box) is
  // as big there as the parent less its offsets, 24, a size its component states none of: no override, left out. Kept, an
  // instance the walk opened at one combination stated the ring and one it left closed at another removed it, so the
  // contract said no ring where the placed component draws one (a radio's checked focus state)
  const ring = (w) => ({ name: 'Ring', type: 'RECTANGLE', x: -4, y: -4, w, h: w, sizing: 'FIXED/FIXED', constraints: 'STRETCH/STRETCH', strokes: ['Border/focus'], strokeWeight: 2 });
  const box = (w) => ({ name: 'Box', type: 'FRAME', x: 4, y: 4, w: 16, h: 16, sizing: 'FIXED/FIXED', children: [{ name: 'Dot', type: 'RECTANGLE', x: 0, y: 0, w: 16, h: 16, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['Bg/dot'] }, ring(w)] });
  const mark = { name: 'Mark', id: '9:40', props: { Checked: ['False', 'True'] }, variants: ['False', 'True'].map((v) => ({ name: `Checked=${v}`, type: 'COMPONENT', layout: 'HORIZONTAL', pad: [4, 4, 4, 4], w: 24, h: 24, sizing: 'FIXED/FIXED', align: 'CENTER/CENTER', children: [box(24)] })) };
  const placed = (v, open, w) => ({ name: 'Mark', type: 'INSTANCE', instanceOf: 'Mark', props: { Checked: v }, layout: 'HORIZONTAL', pad: [4, 4, 4, 4], w: 24, h: 24, sizing: 'FIXED/FIXED', align: 'CENTER/CENTER', ...(open && { overrides: ['name'], children: [box(w)] }) });
  const radio = (w) => ({ name: 'Radio', id: '9:41', props: { Checked: ['False', 'True'] }, variants: [
    { name: 'Checked=False', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/CENTER', children: [placed('False', true, w)] },
    { name: 'Checked=True', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/CENTER', children: [placed('True', false)] }] });
  const mains = mainsFrom({ Mark: mark }), said = (c) => JSON.stringify([c.anatomy, c.variants]);
  const same = derive(radio(24), ['Mark'], { mains }), over = derive(radio(28), ['Mark'], { mains });
  // covers derive: instance-overrides nested-instance
  ok('a layer stretched to its parent in a placed component, as big as the parent less its offsets, is its component\'s: left out, never removed where the walk leaves the instance closed; another size stays an override',
    !/mark\/box/.test(said(same)) && over.anatomy['mark/box/ring'] && over.anatomy['mark/box/ring'].width === 28, said(same));
  // (2026-12-20) one another variant keeps as an override (28 there) is never cut where it is only stretched (24): cut in
  // one variant and kept in the other, the variants' delta removed it, or left it out of an add, where it is drawn (a
  // tab's indicator cut in one layout and set in the others: a remove for a layer that is drawn)
  const mixed = { ...radio(24), variants: [radio(24).variants[0], { ...radio(28).variants[0], name: 'Checked=True', children: [placed('True', true, 28)] }] };
  const m = derive(mixed, ['Mark'], { mains }), drawn = (v) => expand(m, { checked: v })['mark/box/ring'];
  ok('…but one another variant keeps as an override is kept where it is only stretched: never removed nor dropped where drawn',
    !/"remove":\[[^\]]*mark\/box/.test(said(m)) && drawn(false) && drawn(false).width === 24 && drawn(true) && drawn(true).width === 28, said(m));
  // (2026-12-20) the cut is a design's derive alone (anatomies' passes, `stretched`): any other caller of ownInsides, to-figma's
  // test of a hidden layer or a contract drawn back, compares the size as stated (the walk's copy: no point, no constraints
  // but a scale on both axes, asInInstance), or a placed tab's swapped icon, stated beside its stretched indicator, was cut as its component's in the reading (a swapped icon drawn null)
  const asDesign = (stretched) => { const own = (k) => { const e = JSON.parse(JSON.stringify(mains('Mark').anatomy[k])); delete e.absolute; if (!(e.constraints && e.constraints.horizontal === 'scale' && e.constraints.vertical === 'scale')) delete e.constraints; return e; };
    const A = { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Mark', with: { Checked: 'False' }, width: 24, height: 24, order: 0 }, 'mark/box': { ...own('box'), parent: 'mark' }, 'mark/box/dot': { ...own('box/dot'), parent: 'mark/box' }, 'mark/box/ring': { ...own('box/ring'), parent: 'mark/box', width: 24, height: 24 } };
    ownInsides(A, mains, { partial: true, ...(stretched && { stretched }) }); return Object.keys(A); };
  ok('…and only a design\'s derive cuts it: ownInsides asked by any other caller keeps the stretched size as stated',
    asDesign(false).includes('mark/box/ring') && !asDesign(true).includes('mark/box/ring'), JSON.stringify([asDesign(false), asDesign(true)]));
}
{
  // (the swapped-in icon clips as its own root does: no stop the swapped-out one's walk says is carried, 2026-12-20)
  // (2026-12-18) an icon a held instance's swap puts in, its target held too: drawn at the size the component places it
  // (its glyph scaled to it) and in the colour the component gives its own icon (Figma keeps that override across the
  // swap), so a placed copy is the component's, left out; a colour of the instance's own stays. A list item's trailing
  // icon was stated whole under its held trailing element, a part no reading draws
  const glyph = (w, h, x, y, fill) => ({ name: 'Glyph', type: 'VECTOR', w, h, x, y, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: [fill] });
  const trail = { name: 'Trail', id: '9:30', props: { Icon: 'INSTANCE_SWAP' }, links: { Icon: { kind: 'mainComponent', layers: [['Icon']] } },
    variants: [{ name: 'Trail', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Icon', type: 'INSTANCE', instanceOf: 'Arrow', w: 20, h: 20, sizing: 'FIXED/FIXED', overrides: ['fills'], children: [glyph(4.166667, 8.333333, 8.333333, 5.833333, 'Text/muted')] }] }] };
  const more = { name: 'More', id: '9:31', props: {}, variants: [{ name: 'More', type: 'COMPONENT', w: 24, h: 24, sizing: 'FIXED/FIXED', clips: true, children: [glyph(4, 16, 10, 4, 'Text/strong')] }] };
  const row = (fill) => ({ name: 'Row', id: '9:32', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Trail', type: 'INSTANCE', instanceOf: 'Trail', props: { Icon: 'More' }, layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
      { name: 'Icon', type: 'INSTANCE', instanceOf: 'More', w: 20, h: 20, sizing: 'FIXED/FIXED', clips: true, overrides: ['fills'], children: [glyph(3.333333, 13.333333, 8.333333, 3.333333, fill)] }] }] }] });
  const mains = mainsFrom({ Trail: trail, More: more }), as = (fill) => derive(row(fill), ['Trail', 'More', 'Arrow'], { mains }).anatomy;
  const same = as('Text/muted'), own = as('Text/danger');
  // covers derive: instance-overrides nested-instance
  ok('an icon a held instance swaps in, its target held, is drawn scaled to its place and in its component\'s icon colour: a copy left out, a colour of its own kept',
    !Object.keys(same).some((k) => k.startsWith('trail/')) && own['trail/icon/glyph'] && own['trail/icon/glyph'].background === 'Text/danger', JSON.stringify([same, own]));
  // (and a field the swapped-out icon's walk lists as overridden there, clipsContent or fills, is never carried across the
  // swap on the walk's silence: the row's own walk of the swapped icon, what Figma draws on that node (the snapshot opens
  // an instance whose swap property is off its default, 0.142.0), is what is stated, its target's root where it says
  // nothing; with no such record, the listed field is named a gap, never a value. 2026-12-20 review)
  const unclipped = (ovs, { clip = false, open = true } = {}) => {
    const t = { ...trail, variants: [{ ...trail.variants[0], children: [{ ...trail.variants[0].children[0], overrides: ovs, children: [] }] }] };
    const r = row('Text/muted'), held = r.variants[0].children[0];
    if (!clip) delete held.children[0].clips;
    if (!open) delete held.children;
    const c = derive(r, ['Trail', 'More', 'Arrow'], { mains: mainsFrom({ Trail: t, More: more }) });
    return { icon: c.anatomy['trail/icon'], gaps: ((c.unstated || {}).gaps || []).filter((g) => g.kind === 'swap-override-unattributed').map((g) => g.why) };
  };
  const [clip, fill, none, asTarget] = [unclipped(['clipsContent,name']), unclipped(['fills']), unclipped([]), unclipped(['clipsContent,name'], { clip: true })];
  // covers derive: instance-overrides nested-instance
  ok('a clip or fill the swapped-out icon\'s walk lists as overridden is taken from the row\'s own walk of the swapped icon: its unclip stated, a clip as its target\'s left out, no gap',
    [clip, fill, none].every((x) => x.icon && x.icon.overflow === 'visible' && !x.gaps.length) && (!asTarget.icon || asTarget.icon.overflow === undefined) && !asTarget.gaps.length,
    JSON.stringify([clip, fill, none, asTarget]));
  const [clipBare, fillBare] = [unclipped(['clipsContent,name'], { open: false }), unclipped(['fills'], { open: false })];
  // covers derive: instance-overrides nested-instance
  ok('…while with no walked record of the swapped icon, a listed clip or fill is named a gap with its field, never a value',
    clipBare.gaps.length === 1 && /overflow/.test(clipBare.gaps[0]) && fillBare.gaps.length === 1 && /background/.test(fillBare.gaps[0]) && !/overflow/.test(fillBare.gaps[0]),
    JSON.stringify([clipBare, fillBare]));
  const fieldIn = (figma) => { const { gaps } = unclipped([figma], { open: false }); return gaps.length === 1 ? (/the walk lists (.*?) overridden/.exec(gaps[0]) || [])[1] : gaps.length; };
  // covers derive: instance-overrides nested-instance
  ok('…so is every other field that styles the part, Figma\'s own spelling of a top border\'s weight among them, and one Figma adds and no table knows, by its own name; its size, its words and its name are none',
    JSON.stringify(['stokeTopWeight', 'strokeMiterLimit', 'itemSpacing', 'paddingLeft', 'minWidth', 'someNewField', 'toString', 'explicitVariableModes', 'width', 'characters', 'name', 'locked'].map(fieldIn))
      === JSON.stringify(['border.width', 'border.strokeMiterLimit', 'layout', 'layout.padding, padding', 'minWidth', 'someNewField', 'toString', 'modes', 0, 0, 0, 0]),
    JSON.stringify(['stokeTopWeight', 'strokeMiterLimit', 'itemSpacing', 'paddingLeft', 'minWidth', 'someNewField', 'toString', 'explicitVariableModes', 'width', 'characters', 'name', 'locked'].map(fieldIn)));
  // (a mode the held component sets on its icon, the swapped-in one walked in place with it too: compared with what the
  // swap was taken to carry, it read as the component's own and went unsaid)
  const tuned = (() => { const [v] = trail.variants, [icon] = v.children, modes = { Palette: 'Blue' }, r = row('Text/muted');
    Object.assign(r.variants[0].children[0].children[0], { modes });
    return derive(r, ['Trail', 'More', 'Arrow'], { mains: mainsFrom({ Trail: { ...trail, variants: [{ ...v, children: [{ ...icon, overrides: ['fills', 'explicitVariableModes'], modes }] }] }, More: more }) }).anatomy['trail/icon']; })();
  // covers derive: instance-overrides nested-instance
  ok('…and a mode set on the icon a swap puts in is stated from its own walk, though the swapped-out one had it too', !!tuned && !!tuned.modes, JSON.stringify(tuned));
  // (every field Figma can list as overridden, held to the plugin typings where a checkout installs them)
  const home = path.dirname(fileURLToPath(import.meta.url)), git = spawnSync('git', ['-C', home, 'rev-parse', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim();
  const typings = [path.resolve(home, '..', '..'), ...(git ? [path.dirname(path.resolve(home, git))] : [])]
    .map((r) => path.join(r, 'plugins', 'design-system-snapshot', 'node_modules', '@figma', 'plugin-typings', 'plugin-api.d.ts')).find((f) => fs.existsSync(f));
  if (!typings) console.log('skip: the overridden fields not held to the plugin typings: none installed here');
  else {
    const said = /type NodeChangeProperty =((?:\s*\|\s*'\w+')+)/.exec(fs.readFileSync(typings, 'utf8')), all = said ? [...said[1].matchAll(/'(\w+)'/g)].map((x) => x[1]) : [];
    const own = ['layoutGrids', 'overflowDirection', 'reactions', 'opacity', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight'], unknown = all.filter((f) => !own.includes(f) && fieldsOf(f).join() === f);
    ok(`every one of the ${all.length} fields the plugin typings can list as overridden is one derive knows`, all.length > 100 && !unknown.length, unknown.join(', '));
  }
}
{
  // a held component whose own spec cannot be read is said on whoever places it, never passed for one not held
  const broken = { name: 'Broken', id: '9:90', key: 'kb', props: {}, variants: [{ name: 'Broken', type: 'COMPONENT', get children() { throw new Error('its tree is cut short'); } }] };
  const host = (of) => ({ name: 'Host', id: '9:91', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Part', type: 'INSTANCE', instanceOf: of, w: 8, h: 8, sizing: 'FIXED/FIXED' }] }] });
  const said = (of) => ((derive(host(of), ['Broken'], { mains: mainsFrom({ Broken: broken }) }).unstated || {}).gaps || []).filter((g) => g.kind === 'main-unread');
  const [held, stranger] = [said('Broken'), said('Stranger')];
  ok('a placed component the library holds and derive cannot read is a gap naming it and the error; one it does not hold is none',
    held.length === 1 && held[0].at === 'part (Broken)' && /its tree is cut short/.test(held[0].why) && !stranger.length, JSON.stringify([held, stranger]));
}
{
  // a slot inside a placed instance is that instance's component's property: the host names no placeholder for it (it has
  // no such property), and one its component draws the same is its component's, left out
  const item = { name: 'Item', id: '9:7', props: { Content: 'SLOT' }, variants: [{ name: 'Item', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'FIXED/HUG', w: 200, children: [
    { name: 'Content', type: 'SLOT', layout: 'VERTICAL', gap: 0, sizing: 'FILL/HUG' }] }] };
  const list = (gap) => ({ name: 'List', id: '9:8', props: {}, variants: [{ name: 'List', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'FIXED/HUG', w: 200, children: [
    { name: 'Item', type: 'INSTANCE', instanceOf: 'Item', layout: 'VERTICAL', sizing: 'FILL/HUG', children: [{ name: 'Content', type: 'SLOT', layout: 'VERTICAL', gap, sizing: 'FILL/HUG' }] }] }] });
  const mains = mainsFrom({ Item: item });
  const same = derive(list(0), ['Item'], { mains }).anatomy, over = derive(list(8), ['Item'], { mains }).anatomy, bare = derive(list(0), ['Item']).anatomy;
  // covers derive: slot nested-instance
  ok('a slot inside a placed instance names no property of the host\'s; drawn as its component draws it, it is left to that component',
    derive(item).anatomy.content.content === undefined && !('item/content' in same) && over['item/content'] && over['item/content'].content === undefined && bare['item/content'].content === undefined);
  // …while a slot the host set owns keeps its placeholder, beside a placed instance whose own slot has the same name (that
  // one is the instance's component's: REST binds a nested slot to its own component's property, never the host's)
  const owner = { name: 'Layer', id: '9:9', props: { Content: 'SLOT' }, variants: [{ name: 'Layer', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'FIXED/HUG', w: 200, children: [
    { name: 'Item', type: 'INSTANCE', instanceOf: 'Item', layout: 'VERTICAL', sizing: 'FILL/HUG', children: [{ name: 'Content', type: 'SLOT', layout: 'VERTICAL', gap: 8, sizing: 'FILL/HUG' }] },
    { name: 'Content', type: 'SLOT', layout: 'VERTICAL', sizing: 'FILL/HUG' }] }] };
  const held = derive(owner, ['Item'], { mains }).anatomy;
  // covers derive: slot nested-instance
  // (its own slot named as a gap, the placed instance's not: that one is its component's)
  const heldSaid = derive(owner, ['Item'], { mains }).unstated.gaps.filter((g) => g.kind === 'slot-property').map((g) => g.at);
  ok('a slot the host owns is said as a gap until the walk links it to its property; a placed instance\'s slot of the same name names none and is no gap of the host\'s',
    held.content && held.content.content === undefined && held['item/content'] && held['item/content'].content === undefined && heldSaid.join() === 'content.content', JSON.stringify(heldSaid));
}
{
  // an instance that clears its component's colour style or stroke says so, `none`: left unsaid, it would be its component's
  const box = { name: 'Box', id: '9:5', props: {}, variants: [{ name: 'Box', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1], children: [] }] };
  const row = (own) => ({ name: 'Row', id: '9:6', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...own, children: [] }] }] });
  const mains = mainsFrom({ Box: box });
  const cleared = derive(row({ overrides: ['fillStyleId,fills,strokes'] }), ['Box'], { mains }).anatomy.box;
  const kept = derive(row({ fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1] }), ['Box'], { mains }).anatomy.box;
  // covers derive: instance-overrides fill-style
  ok('an instance that clears its component\'s colour style and stroke says none of each; one that keeps them says neither',
    cleared.fillStyle === 'none' && cleared.border === 'none' && kept.fillStyle === undefined && kept.border === undefined);
  ok('and with no contract for its component, nothing is said', derive(row({}), ['Box']).anatomy.box.fillStyle === undefined);
  // covers derive: instance-overrides fill-solid
  ok('an instance that draws no fill where its component has one says its fill none too; one that keeps it says nothing',
    cleared.background === 'none' && kept.background === undefined);
  // an effect with no style whose values the snapshot records (0.94.0, effectLayers): its layers, a bound colour by its
  // variable; an older snapshot's word alone stays literal (2026-11-28)
  { const glow = { type: 'INNER_SHADOW', x: 0, y: 1, blur: 3, spread: 2, color: 'rgb(0 0 0 / 0.25)', bound: { color: { collection: 'Colour', name: 'Shadow/inner' }, x: { collection: 'Space', name: 'Space/1' } } };
    const lit = { name: 'Glow', id: '9:1', props: {}, variants: [{ name: 'Glow', type: 'COMPONENT', sizing: 'FIXED/FIXED', w: 20, h: 20, effect: 'literal', effects: ['INNER_SHADOW:spread', 'LAYER_BLUR'], effectLayers: [glow, { type: 'LAYER_BLUR', blur: 4 }] }] };
    const s = derive(lit).anatomy.root.shadow;
    // covers derive: inner-shadow layer-blur shadow-spread bound-effect
    ok('an effect with no style, its values recorded, is its layers: a bound colour and a bound offset by their variables, a blur its radius',
      JSON.stringify(s) === JSON.stringify({ layers: [{ type: 'INNER_SHADOW', x: 'Space/1', y: 1, blur: 3, spread: 2, color: 'Shadow/inner' }, { type: 'LAYER_BLUR', blur: 4 }] }), JSON.stringify(s));
    // (every field Figma binds on an effect, plugin-api.d.ts VariableBindableEffectField, a spread bound at 0 among them)
    const by = (...fields) => Object.fromEntries(fields.map((f) => [f, { collection: 'Space', name: `Effect/${f}` }]));
    const all = () => derive({ ...lit, variants: [{ ...lit.variants[0], effectLayers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 3, spread: 0, color: 'rgb(0 0 0 / 0.25)', bound: by('color', 'x', 'y', 'blur', 'spread'), blendMode: 'NORMAL' }, { type: 'BACKGROUND_BLUR', blur: 8, bound: by('blur') }] }] }).anatomy.root.shadow;
    // covers derive: bound-effect drop-shadow background-blur
    ok('…each field a variable binds is said by it, a shadow\'s offsets, blur, spread and colour and a blur\'s radius, the same twice',
      isDeepStrictEqual(all(), { layers: [{ type: 'DROP_SHADOW', x: 'Effect/x', y: 'Effect/y', blur: 'Effect/blur', spread: 'Effect/spread', color: 'Effect/color', blendMode: 'NORMAL' }, { type: 'BACKGROUND_BLUR', blur: 'Effect/blur' }] }) && isDeepStrictEqual(all(), all()), JSON.stringify(all()));
    // (a walk before 0.100.6 recorded no blur's binding: said once, never its number taken as unbound)
    const unread = (release) => ((derive(lit, [], { release }).unstated || { gaps: [] }).gaps.find((g) => g.kind === 'walk-release') || { why: '' }).why.includes('bound blur (0.100.6)');
    ok('…and a snapshot from before a blur\'s binding was recorded says it is unread', unread('0.100.5') && !unread('0.100.6'));
    const old = { ...lit, variants: [{ ...lit.variants[0], effectLayers: undefined }] };
    ok('…and a snapshot\'s from before 0.94.0, the word and its visible kinds with no layers, stays literal', derive(old).anatomy.root.shadow === 'literal');
    // (a layer whose effects are all hidden, as a walk from 0.33.0 to 0.99.0 stored it: the word, no layers and no visible
    // kind, in a spec carrying a field 0.33.0 or later records (a layer's `index`); it draws none, so the contract says
    // none, as a reading with none does. One a walk before 0.33.0 took, no such field anywhere, keeps the word)
    const dot = { name: 'Dot', type: 'RECTANGLE', sizing: 'FIXED/FIXED', w: 4, h: 4, x: 0, y: 0 };
    const hidden = (child) => ({ ...lit, variants: [{ ...lit.variants[0], effects: undefined, effectLayers: undefined, children: [child] }] });
    ok('…and one whose effects are all hidden, in a spec a walk from 0.33.0 on took, draws no shadow', !('shadow' in derive(hidden({ ...dot, index: 0 })).anatomy.root), JSON.stringify(derive(hidden({ ...dot, index: 0 })).anatomy.root));
    ok('…and in a spec with no field from 0.33.0 on, the word stays: a walk that old recorded no kinds', derive(hidden(dot)).anatomy.root.shadow === 'literal'); }
  // corners likewise: the walk records a radius wherever it is not 0, so an instance with none where its component rounds is 0
  const round = { ...box, variants: [{ ...box.variants[0], radius: [16, 2, 2, 16] }] }, rm = mainsFrom({ Box: round });
  const shaded = { ...box, variants: [{ ...box.variants[0], effect: 'Shadows/Menu', effects: ['DROP_SHADOW'] }] }, sm = mainsFrom({ Box: shaded });
  // covers derive: instance-overrides effect-style
  ok('an instance with no shadow where its component has one says none; one that keeps it says nothing',
    derive(row({}), ['Box'], { mains: sm }).anatomy.box.shadow === 'none' && derive(row({ effect: 'Shadows/Menu', effects: ['DROP_SHADOW'] }), ['Box'], { mains: sm }).anatomy.box.shadow === undefined);
  // its stroke, its component's too, stays said beside it: to-code draws both in one box-shadow
  const ringed = derive(row({ strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1] }), ['Box'], { mains: sm }).anatomy.box;
  // covers derive: instance-overrides stroke-solid
  ok('a shadow cleared keeps the stroke its component draws said, so its ring is not cleared with it', ringed.shadow === 'none' && ringed.border && ringed.border.color === 'Line/strong');
  // covers derive: instance-overrides radius-per-corner
  ok('an instance with no radius where its component rounds its corners says 0; one that keeps them says nothing',
    derive(row({}), ['Box'], { mains: rm }).anatomy.box.radius === 0 && derive(row({ radius: [16, 2, 2, 16] }), ['Box'], { mains: rm }).anatomy.box.radius === undefined
    && derive(row({}), ['Box'], { mains }).anatomy.box.radius === undefined);
  // clipping likewise: the walk records a clip wherever a frame has one, so an instance with none where its component
  // clips has stopped it, `visible` (rules.mjs UNCLIPPED); unsaid, it would be its component's clip
  const clips = { ...box, variants: [{ ...box.variants[0], clips: true }] }, cm = mainsFrom({ Box: clips });
  // covers derive: instance-overrides clips-content
  ok('an instance that does not clip where its component does says visible; one that clips says nothing, nor one whose component does not clip',
    derive(row({}), ['Box'], { mains: cm }).anatomy.box.overflow === 'visible' && derive(row({ clips: true }), ['Box'], { mains: cm }).anatomy.box.overflow === undefined
    && derive(row({}), ['Box'], { mains }).anatomy.box.overflow === undefined && derive(row({ clips: true }), ['Box'], { mains }).anatomy.box.overflow === 'hidden');
  // and a layer inside an opened instance that does not clip where its component's layer does
  const panel = { name: 'Panel', id: '9:9', props: {}, variants: [{ name: 'Panel', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Track', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'FIXED/FIXED', w: 40, h: 4, clips: true, children: [] }] }] };
  const slider = (inner) => ({ name: 'Slider', id: '9:10', props: {}, variants: [{ name: 'Slider', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Panel', type: 'INSTANCE', instanceOf: 'Panel', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['clipsContent'], children: [
      { name: 'Track', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'FIXED/FIXED', w: 40, h: 4, ...inner, children: [] }] }] }] });
  const pm = mainsFrom({ Panel: panel });
  const unclipped = derive(slider({ fills: ['Track/bg'] }), ['Panel'], { mains: pm }).anatomy['panel/track'];
  const stillClips = derive(slider({ fills: ['Track/bg'], clips: true }), ['Panel'], { mains: pm }).anatomy['panel/track'];
  // covers derive: instance-overrides clips-content
  ok('a layer an instance overrides that does not clip where its component\'s does says visible; one that clips keeps its clip',
    !!unclipped && unclipped.overflow === 'visible' && !!stillClips && stillClips.overflow === 'hidden');
  // placed inside a component that stops its clip, a Box drawn clipping again says so: unsaid, it would be the holder's visible
  const clipBox = { name: 'Box', id: '9:5', props: {}, variants: [{ name: 'Box', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', clips: true, children: [] }] };
  const opener = { name: 'Holder', id: '9:7', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['clipsContent'], children: [] }] }] };
  const onSheet = (own) => ({ name: 'Page', id: '9:8', props: {}, variants: [{ name: 'Page', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Holder', type: 'INSTANCE', instanceOf: 'Holder', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['clipsContent'], children: [
      { name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...own, children: [] }] }] }] });
  const om = mainsFrom({ Box: clipBox, Holder: opener });
  // covers derive: instance-overrides clips-content nested-instance
  ok('a Box its holder stops clipping, drawn clipping again inside it, says hidden; one still unclipped is left to the holder',
    derive(opener, ['Box'], { mains: mainsFrom({ Box: clipBox }) }).anatomy.box.overflow === 'visible'
    && derive(onSheet({ clips: true }), ['Holder', 'Box'], { mains: om }).anatomy['holder/box'].overflow === 'hidden' && !('holder/box' in derive(onSheet({}), ['Holder', 'Box'], { mains: om }).anatomy));
  // blending likewise: the walk records a blend mode wherever it is not pass-through or normal, so an instance with none
  // where its component blends has set it back, `none` (rules.mjs CLEARED); unsaid, it would be its component's blend
  const darkBox = { ...box, variants: [{ ...box.variants[0], blendMode: 'DARKEN' }] }, bm = mainsFrom({ Box: darkBox });
  // covers derive: instance-overrides blend-standard
  ok('an instance that draws no blend where its component does says none; one that blends says nothing, nor one whose component does not blend',
    derive(row({}), ['Box'], { mains: bm }).anatomy.box.blend === 'none' && derive(row({ blendMode: 'DARKEN' }), ['Box'], { mains: bm }).anatomy.box.blend === undefined
    && derive(row({}), ['Box'], { mains }).anatomy.box.blend === undefined);
  // and a layer inside an opened instance that draws no blend where its component's layer does (a library's number input
  // action item's divider, darkened in its component, set back in the input)
  const item = { name: 'Item', id: '9:11', props: {}, variants: [{ name: 'Item', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Divider', type: 'FRAME', sizing: 'FIXED/FIXED', w: 1, h: 20, fills: ['Line/subtle'], blendMode: 'DARKEN', children: [] }] }] };
  const input = (inner) => ({ name: 'Input', id: '9:12', props: {}, variants: [{ name: 'Input', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Item', type: 'INSTANCE', instanceOf: 'Item', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['blendMode'], children: [
      { name: 'Divider', type: 'FRAME', sizing: 'FIXED/FIXED', w: 1, h: 20, fills: ['Line/subtle'], ...inner, children: [] }] }] }] });
  const im = mainsFrom({ Item: item });
  const setBack = derive(input({}), ['Item'], { mains: im }).anatomy['item/divider'];
  // covers derive: instance-overrides blend-standard
  ok('a layer an instance sets back to no blend where its component\'s blends says none; one that blends as its component\'s is left to it',
    !!setBack && setBack.blend === 'none' && !('item/divider' in derive(input({ blendMode: 'DARKEN' }), ['Item'], { mains: im }).anatomy));
  // from the walk that records NORMAL (0.145.0): normal as itself, pass-through left out, and an instance or a layer in it
  // with none over its component's was set back, said `none`, never `normal`, which is Figma's NORMAL alone (it isolates);
  // an older reading says the same and that NORMAL is unread
  { const at = (release) => ({ release }), rootOf = (blendMode, release) => derive({ ...box, variants: [{ ...box.variants[0], ...(blendMode && { blendMode }) }] }, [], at(release));
    const calm = { ...box, variants: [{ ...box.variants[0], blendMode: 'NORMAL' }] };
    const inRow = (own, main, release) => derive(row(own), ['Box'], { mains: mainsFrom({ Box: main }, [], () => at(release)), ...at(release) }).anatomy.box.blend;
    const calmItem = { ...item, variants: [{ ...item.variants[0], children: [{ ...item.variants[0].children[0], blendMode: 'NORMAL' }] }] };
    const inside = (own, main, release) => (derive(input(own), ['Item'], { mains: mainsFrom({ Item: main }, [], () => at(release)), ...at(release) }).anatomy['item/divider'] || {}).blend;
    const said = (c) => ((c.unstated || {}).gaps || []).some((g) => /blendMode NORMAL/.test(g.why)), R = '0.145.0', old = '0.144.1';
    const got = [rootOf('NORMAL', R).anatomy.root.blend, rootOf(null, R).anatomy.root.blend, said(rootOf(null, R)), said(rootOf(null, old)),
      inRow({}, darkBox, R), inRow({}, calm, R), inRow({ blendMode: 'NORMAL' }, darkBox, R), inRow({ blendMode: 'NORMAL' }, calm, R), inRow({}, box, R), inRow({}, darkBox, old), inRow({}, darkBox),
      inside({}, item, R), inside({}, calmItem, R), inside({ blendMode: 'NORMAL' }, item, R), inside({}, item, old)];
    // covers derive: blend-pass-through
    ok('normal is said and pass-through left out, but where it sets a component\'s blend back; an older reading says it is unread, never either',
      isDeepStrictEqual(got, ['normal', undefined, false, true, 'none', 'none', 'normal', undefined, undefined, 'none', 'none', 'none', 'none', 'normal', 'none']), JSON.stringify(got)); }
  // opacity likewise: the walk records one wherever it is not 1, so an instance at 1 where its component's root is below
  // it set it back, said 1; and a layer inside an opened instance at 1 where its component's is dimmed (a glyph a library
  // dims in its icon's main, shown full in a host)
  const dimBox = { ...box, variants: [{ ...box.variants[0], opacity: 0.38 }] }, dmm = mainsFrom({ Box: dimBox });
  // covers derive: instance-overrides opacity
  ok('an instance at 1 where its component\'s root is dimmed says 1; one dimmed as its component says nothing, one dimmed otherwise says its own, nor one whose component is at 1',
    derive(row({}), ['Box'], { mains: dmm }).anatomy.box.opacity === 1 && derive(row({ opacity: 0.38 }), ['Box'], { mains: dmm }).anatomy.box.opacity === undefined
    && derive(row({ opacity: 0.5 }), ['Box'], { mains: dmm }).anatomy.box.opacity === 0.5 && derive(row({}), ['Box'], { mains }).anatomy.box.opacity === undefined);
  const dimItem = { ...item, variants: [{ ...item.variants[0], children: [{ ...item.variants[0].children[0], blendMode: undefined, opacity: 0.38 }] }] }, dim = mainsFrom({ Item: dimItem });
  const lit = derive(input({ fills: ['Line/strong'] }), ['Item'], { mains: dim }).anatomy['item/divider'];
  // covers derive: instance-overrides opacity
  ok('a layer an instance keeps at 1 where its component\'s is dimmed says 1; one kept dimmed says its opacity; one dimmed as its component\'s, nothing else changed, is left to it',
    !!lit && lit.opacity === 1 && derive(input({ fills: ['Line/strong'], opacity: 0.38 }), ['Item'], { mains: dim }).anatomy['item/divider'].opacity === 0.38
    && !('item/divider' in derive(input({ opacity: 0.38 }), ['Item'], { mains: dim }).anatomy));
  // (an opacity bound to a token is the token wherever it resolves to 100%: an instance binding its component's root's
  // token is that root's, never a literal 1 said over it)
  const tokBox = { ...box, variants: [{ ...box.variants[0], opacity: 0.5, bindings: { opacity: 'O/half' } }] }, tbm = mainsFrom({ Box: tokBox });
  // covers derive: instance-overrides opacity var-float
  ok('an instance binding its component\'s opacity token, resolved to 100% where it is placed, is left to its component; one at 1 unbound says 1',
    derive(row({ opacity: 1, bindings: { opacity: 'O/half' } }), ['Box'], { mains: tbm }).anatomy.box.opacity === undefined && derive(row({}), ['Box'], { mains: tbm }).anatomy.box.opacity === 1);
  // a layer inside an opened instance that draws no fill where its component's layer has one: none, else it reads as the component's
  const field = { name: 'Field', id: '9:7', props: {}, variants: [{ name: 'Field', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Background', type: 'RECTANGLE', w: 40, h: 20, absolute: true, constraints: 'STRETCH/STRETCH', sizing: 'FIXED/FIXED', fills: ['Field/bg'], strokes: ['Line/strong'], strokeSides: [0, 0, 1, 0] }] }] };
  const form = (inner) => ({ name: 'Form', id: '9:8', props: {}, variants: [{ name: 'Form', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Field', type: 'INSTANCE', instanceOf: 'Field', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills,strokes'], children: [
      { name: 'Background', type: 'RECTANGLE', w: 40, h: 20, absolute: true, constraints: 'STRETCH/STRETCH', sizing: 'FIXED/FIXED', ...inner }] }] }] });
  const fm = mainsFrom({ Field: field });
  const inner = derive(form({ strokes: ['Line/subtle'], strokeSides: [0, 0, 1, 0] }), ['Field'], { mains: fm }).anatomy['field/background'];
  const same = derive(form({ fills: ['Field/bg'], strokes: ['Line/subtle'], strokeSides: [0, 0, 1, 0] }), ['Field'], { mains: fm }).anatomy['field/background'];
  // covers derive: instance-overrides fill-solid
  ok('a layer an instance overrides that draws no fill where its component\'s has one says none; one that keeps it says its own',
    !!inner && inner.background === 'none' && !!same && same.background === 'Field/bg');
  // 2026-12-01: and a text inside it whose colour style the instance detached (its fills set by hand, the style with
  // them): none, or the drawing keeps its component's style there (a time picker's option text, 76 rows). One that keeps
  // the style says nothing of it
  const label = { name: 'Field', id: '9:9', props: {}, variants: [{ name: 'Field', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Value', type: 'TEXT', w: 40, h: 20, sizing: 'FIXED/FIXED', fills: ['Text/primary'], fillStyle: 'Text/$primary', text: 'Pick' }] }] };
  const labelled = (own) => ({ name: 'Form', id: '9:10', props: {}, variants: [{ name: 'Form', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Field', type: 'INSTANCE', instanceOf: 'Field', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['characters,fillStyleId,fills'], children: [
      { name: 'Value', type: 'TEXT', w: 40, h: 20, sizing: 'FIXED/FIXED', fills: ['Text/primary'], text: 'AM', ...own }] }] }] });
  const lm = mainsFrom({ Field: label });
  const detached = derive(labelled({}), ['Field'], { mains: lm }).anatomy['field/value'], kept2 = derive(labelled({ fillStyle: 'Text/$primary' }), ['Field'], { mains: lm }).anatomy['field/value'];
  // covers derive: instance-overrides fill-style
  ok('a text inside an instance whose colour style the instance detached says none; one that keeps it says nothing of it',
    !!detached && detached.fillStyle === 'none' && (!kept2 || kept2.fillStyle !== 'none'), [detached, kept2]);
  // 2026-12-01: and a layer inside it whose variable mode the instance cleared (inheriting the instance's): its mode
  // said cleared per collection, or the drawing keeps its component's explicit mode there (a checkbox group, 32 rows)
  const moded = { name: 'Check', id: '9:11', props: {}, variants: [{ name: 'Check', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Box', type: 'FRAME', w: 16, h: 16, layout: 'HORIZONTAL', sizing: 'FIXED/FIXED', modes: { 'AI presence': 'No AI' }, children: [] }] }] };
  const group = (own) => ({ name: 'Group', id: '9:12', props: {}, variants: [{ name: 'Group', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Check', type: 'INSTANCE', instanceOf: 'Check', layout: 'HORIZONTAL', sizing: 'HUG/HUG', modes: { 'AI presence': 'No AI' }, overrides: ['explicitVariableModes', 'explicitVariableModes'], children: [
      { name: 'Box', type: 'FRAME', w: 16, h: 16, layout: 'HORIZONTAL', sizing: 'FIXED/FIXED', ...own, children: [] }] }] }] });
  const gm = mainsFrom({ Check: moded });
  const clearedMode = derive(group({}), ['Check'], { mains: gm }).anatomy['check/box'], keptMode = derive(group({ modes: { 'AI presence': 'No AI' } }), ['Check'], { mains: gm }).anatomy['check/box'];
  // covers derive: instance-overrides explicit-mode
  ok('a layer inside an instance whose mode the instance cleared says it cleared, per collection; one that keeps it says nothing',
    !!clearedMode && JSON.stringify(clearedMode.modes) === '{"ai-presence":"none"}' && (!keptMode || !keptMode.modes), [clearedMode, keptMode]);
  // 2026-12-01: and the placed instance itself, whose component's root sets a mode the instance cleared (the walk records
  // an instance's modes wherever it has them, its component's too): said cleared, or the drawing keeps the root's
  // explicit mode there (a tag's close button, 36 rows). One that keeps it says nothing of it
  const closer = { name: 'Close', id: '9:13', props: {}, variants: [{ name: 'Close', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', modes: { 'AI presence': 'No AI' }, children: [] }] };
  const tag = (own) => ({ name: 'Tag', id: '9:14', props: {}, variants: [{ name: 'Tag', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Close', type: 'INSTANCE', instanceOf: 'Close', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['explicitVariableModes'], ...own, children: [] }] }] });
  const closeMains = mainsFrom({ Close: closer });
  const clearedRoot = derive(tag({}), ['Close'], { mains: closeMains }).anatomy.close, keptRoot = derive(tag({ modes: { 'AI presence': 'No AI' } }), ['Close'], { mains: closeMains }).anatomy.close;
  // covers derive: instance-overrides explicit-mode
  ok('a placed instance whose component\'s root mode the instance cleared says it cleared, per collection; one that keeps it says nothing',
    !!clearedRoot && JSON.stringify(clearedRoot.modes) === '{"ai-presence":"none"}' && !!keptRoot && !keptRoot.modes, [clearedRoot, keptRoot]);
  // placed inside another component that clears it, a Box drawn with its style and stroke again says them: unsaid, they
  // would be the clearing component's none
  const holder = { name: 'Holder', id: '9:7', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fillStyleId,fills,strokes'], children: [] }] }] };
  const page = (own) => ({ name: 'Page', id: '9:8', props: {}, variants: [{ name: 'Page', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Holder', type: 'INSTANCE', instanceOf: 'Holder', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [
      { name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...own, children: [] }] }] }] });
  const both = mainsFrom({ Box: box, Holder: holder }); // (as a store's: each main read without mains)
  const back = derive(page({ fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1] }), ['Holder', 'Box'], { mains: both }).anatomy;
  const still = derive(page({ overrides: ['fillStyleId,fills,strokes'] }), ['Holder', 'Box'], { mains: both }).anatomy;
  // covers derive: instance-overrides fill-style nested-instance
  ok('a Box its holder clears, drawn with its style and stroke again inside it, says them; one still cleared says nothing',
    back['holder/box'] && back['holder/box'].fillStyle === 'Clear/Clear' && back['holder/box'].border && back['holder/box'].border.color === 'Line/strong' && !('holder/box' in still));
  // read with mains, as a store keeps it, a component whose Box keeps its style and stroke has them left out as the Box's
  // own: placed, that Box clears nothing, and a page drawing it unchanged keeps no part of it
  const keeps = { ...holder, variants: [{ ...holder.variants[0], children: [{ name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1], children: [] }] }] };
  const B = derive(box, []), H = derive(keeps, ['Box'], { mains: mainsFrom({ Box: box }) }), stored = byComponentName([B, H]);
  const placedBox = placedAs({ holder: { kind: 'instance', component: 'Holder', with: {} } }, 'holder', H, stored).M.box;
  const onPage = derive(page({ fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1] }), ['Holder', 'Box'], { mains: stored }).anatomy;
  ok('a stored component\'s Box that keeps its style and stroke, placed, says neither cleared; drawn unchanged on a page, no part of it is kept',
    placedBox.fillStyle === undefined && placedBox.border === undefined && Object.keys(onPage).sort().join() === 'holder,root');
  // and one whose mains did not hold its Box (another library's), read with mains and stored, keeps the Box as walked:
  // its clear still reads as cleared, wherever the contract is read (as JSON, as a store keeps it)
  const H2 = JSON.parse(JSON.stringify(derive(holder, ['Box'], { mains: mainsFrom({}) }))), stored2 = byComponentName([derive(box, []), H2]);
  const back2 = derive(page({ fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1] }), ['Holder', 'Box'], { mains: stored2 }).anatomy;
  const still2 = derive(page({ overrides: ['fillStyleId,fills,strokes'] }), ['Holder', 'Box'], { mains: stored2 }).anatomy;
  ok('a stored component whose mains did not hold its Box keeps that Box\'s clear: drawn with its style again on a page it is kept, still cleared it is not',
    Object.keys(back2).sort().join() === 'holder,holder/box,root' && Object.keys(still2).sort().join() === 'holder,root');
  // a swap target's parts are held to its own contract's list; and a part walked as one component in one variant is not
  // read as walked where another variant names a component its mains resolved
  const Bx = { component: 'Box', props: {}, anatomy: { root: { kind: 'container', fillStyle: 'Clear/Clear' } }, variants: [] };
  const wrap = (asWalked) => ({ component: 'Icon/Wrap', figma: { key: 'kw' }, props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Box' } }, variants: [], ...(asWalked && { asWalked }) });
  const btn = { component: 'Button', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['i'] } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon/check' } }, variants: [] };
  const swapIn = (w) => placedAs({ x: { kind: 'instance', component: 'Button', with: { Icon: 'Wrap' }, withKeys: { Icon: 'kw' } } }, 'x', btn, byComponentName([btn, w, Bx])).M['i/b'];
  // (2026-12-20: a swap's target is what the design states, the instance placed there or the key beside the value,
  // named as the main of that key; never a name built from the main's own icon's folder)
  { const tile = { component: 'Tile', props: { icon: { type: 'instance', figma: 'icon <Icon>', swaps: ['s/i'] } }, anatomy: { root: { kind: 'container' }, s: { kind: 'container', parent: 'root' }, 's/i': { kind: 'instance', parent: 's', component: 'Set / Globe', key: 'kg' } }, variants: [] };
    const pg = { component: 'Page', figma: { key: 'kp' }, props: {}, anatomy: { root: { kind: 'container' }, g: { kind: 'graphic', parent: 'root', background: 'icon' } }, variants: [] };
    const at = (x, extra = {}, held = [tile, pg]) => placedAs({ x: { kind: 'instance', component: 'Tile', with: { 'icon <Icon>': 'Page' }, ...x }, ...extra }, 'x', tile, byComponentName(held)).M;
    const keyed = at({ withKeys: { 'icon <Icon>': 'kp' } }), unheld = at({ withKeys: { 'icon <Icon>': 'kp' } }, {}, [tile]), bare = at({});
    const other = at({ withKeys: { 'icon <Icon>': 'kp' } }, { 'x/s/i': { kind: 'instance', parent: 'x/s', component: 'Page', key: 'kz' } });
    ok('a swap with no placed instance takes the key stated beside its value and draws that main; unheld, the value and that key; unkeyed, the value alone, never the main icon\'s folder',
      keyed['s/i'].component === 'Page' && keyed['s/i'].key === 'kp' && !!keyed['s/i/g'] && unheld['s/i'].component === 'Page' && unheld['s/i'].key === 'kp'
      && bare['s/i'].component === 'Page' && !('key' in bare['s/i']) && Object.values({ keyed, unheld, bare }).every((M) => !/Set \//.test(M['s/i'].component)));
    ok('an instance placed there whose key is not the swap\'s is not the target: the stated key is', other['s/i'].key === 'kp');
    // (the swapped part's walk was the swapped-out component's: a style the target's root has is its own, never cleared)
    const walkedTile = { ...tile, asWalked: { 's/i': ['Set / Globe#kg'] } }, filled = { ...pg, anatomy: { ...pg.anatomy, root: { kind: 'container', fillStyle: 'Clear/Clear' } } };
    const sw = placedAs({ x: { kind: 'instance', component: 'Tile', with: { 'icon <Icon>': 'Page' }, withKeys: { 'icon <Icon>': 'kp' } } }, 'x', walkedTile, byComponentName([walkedTile, filled])).M['s/i'];
    ok('a swap target\'s root style is its own, not cleared by the swapped-out component\'s walk', sw.component === 'Page' && sw.fillStyle === undefined, sw);
    // (and the swapped-out component's own root style, as walked on the part, is not the target's override: only a style
    // the walk records that differs from that component's own root is one; 2026-12-20 review)
    const globe = { component: 'Set / Globe', figma: { key: 'kg' }, props: {}, anatomy: { root: { kind: 'container', fillStyle: 'Old/Fill' } }, variants: [] };
    const newFill = { ...pg, anatomy: { ...pg.anatomy, root: { kind: 'container', fillStyle: 'New/Fill' } } };
    const rawWith = (fill) => ({ ...tile, anatomy: { ...tile.anatomy, 's/i': { ...tile.anatomy['s/i'], fillStyle: fill } }, asWalked: { 's/i': ['Set / Globe#kg'] } });
    const swOf = (fill) => placedAs({ x: { kind: 'instance', component: 'Tile', with: { 'icon <Icon>': 'Page' }, withKeys: { 'icon <Icon>': 'kp' } } }, 'x', rawWith(fill), byComponentName([rawWith(fill), globe, newFill])).M['s/i'];
    ok('a swapped part walked in its old component\'s own root style carries none of it to the target; a style of its own it does', swOf('Old/Fill').fillStyle === undefined && swOf('Own/Fill').fillStyle === 'Own/Fill', [swOf('Old/Fill'), swOf('Own/Fill')]); }
  const two = { component: 'Two', props: { kind: { type: 'enum', values: ['a', 'b'], default: 'a', figma: 'Kind' } }, anatomy: { root: { kind: 'container' }, box: { kind: 'instance', parent: 'root', component: 'Other' } },
    variants: [{ when: { kind: 'b' }, set: { 'box.component': 'Box' } }], asWalked: { box: ['Other'] } };
  const at = (kind) => placedAs({ x: { kind: 'instance', component: 'Two', with: { Kind: kind } } }, 'x', two, byComponentName([two, Bx])).M.box;
  ok('a swap target\'s instance its own contract lists as walked reads its unsaid style as cleared; one it does not list, not',
    swapIn(wrap({ b: ['Box'] })).fillStyle === 'none' && swapIn(wrap(null)).fillStyle === undefined);
  ok('a part walked as another library\'s component in one variant is not cleared where a variant names one the mains resolved',
    at('b').component === 'Box' && at('b').fillStyle === undefined);
  // (by name and key: another library's Box of key k1 walked, cleared, in one variant; this library's Box of key k2,
  // resolved and kept, in another)
  const boxK = { ...box, key: 'k2' };
  const kv = (kind, own) => ({ name: `Kind=${kind}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...own, children: [] }] });
  const keyedSpec = { name: 'Keyed', id: '9:10', props: { Kind: ['a', 'b'] }, variants: [kv('a', { instanceOfKey: 'k1', overrides: ['fillStyleId,fills,strokes'] }), kv('b', { instanceOfKey: 'k2', fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1] })] };
  const keyed = derive(keyedSpec, ['Box'], { mains: mainsFrom({ Box: boxK }) }), Bk = derive(boxK, []);
  const atK = (kind) => placedAs({ x: { kind: 'instance', component: 'Keyed', with: { Kind: kind } } }, 'x', keyed, byComponentName([keyed, Bk])).M.box;
  const ex = (exposed) => derive({ name: 'Ex', id: '9:11', props: {}, variants: [{ name: 'Ex', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Box', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...(exposed && { exposed: true }), children: [] }] }] }, ['Box']).anatomy.box;
  // covers derive: nested-instance
  ok('a nested instance the snapshot records as exposed is exposed in the contract; one it does not, not', ex(true).exposed === true && !('exposed' in ex(false)));
  // (2026-12-01: two components of one last name, a swap said by it drawn as the other's)
  { const icon = (key, name = 'Icons/settings') => ({ name: 'Icon', type: 'INSTANCE', instanceOf: name, instanceOfKey: key, sizing: 'FIXED/FIXED', w: 24, h: 24 });
    const bar = (kids, v = 'settings') => ({ name: 'Bar', id: '9:12', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Btn', type: 'INSTANCE', instanceOf: 'Button', instanceOfKey: 'kb', props: { Icon: v, Label: 'settings' }, layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Content', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: kids }] }] }] });
    // (the main's contract types its props: Icon a swap, Label words that happen to name the icon)
    const button = { contract: 1, component: 'Button', props: { icon: { type: 'instance', figma: 'Icon' }, label: { type: 'text', figma: 'Label', default: 'settings' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
    const held = (name) => (name === 'Button' ? button : null), unheld = () => null;
    const keysOf = (spec, mains = held) => { const swapKeys = new Map(), c = derive(spec, ['Button'], { swapKeys, mains }); return { swapKeys: Object.fromEntries(swapKeys), c }; };
    const bare = keysOf(bar([icon('k2')]), (name) => (name === 'Button' ? { ...button, props: { label: button.props.label } } : null));
    const sharedMains = Object.assign(() => null, { shared: (name) => name === 'Button' }), shared = keysOf(bar([icon('k2')]), sharedMains);
    ok('a held main with no swap prop keys nothing; one whose name two folders share keys nothing and says why',
      JSON.stringify(bare.swapKeys) === '{}' && JSON.stringify(shared.swapKeys) === JSON.stringify({ btn: { $unkeyed: "its main's name, Button, is two folders'" } }), JSON.stringify([bare.swapKeys, shared.swapKeys]));
    ok('mains says which names two specs share, and those the caller dropped as two folders\'',
      (() => { const m = mainsFrom({ Button: { name: 'Button', variants: [] }, button: { name: 'button', variants: [] }, Tag: { name: 'Tag', variants: [] } }, [], () => ({}), ['Chip']); return m.shared('Button') && m.shared('chip') && !m.shared('Tag') && m('Button') === null; })());
    const one = keysOf(bar([icon('k2')])), two = keysOf(bar([icon('k1'), icon('k2')])), none = keysOf(bar([icon('k2', 'Icons/more_vert')])), stranger = keysOf(bar([icon('k2')]), unheld);
    ok('derive finds the key of the component each swap puts in, by the instance below it of that last name, for the swaps its main types alone, for the drawing; never in the contract',
      JSON.stringify(one.swapKeys) === JSON.stringify({ btn: { Icon: { settings: 'k2' } } })
      && JSON.stringify(two.swapKeys) === JSON.stringify({ btn: { Icon: { settings: null } } }) && JSON.stringify(none.swapKeys) === '{}' && JSON.stringify(stranger.swapKeys) === '{}'
      && JSON.stringify(one.c) === JSON.stringify(derive(bar([icon('k2')]), ['Button'], { mains: held })), JSON.stringify([one.swapKeys, two.swapKeys, none.swapKeys, stranger.swapKeys])); }
  // (the walk's own record of each swap, snapshot 0.135.0 `swaps`: by the set's key where the swapped-in one is a variant,
  // as an instance's own `key` is its set's; one Figma found by its id alone, a local component, keys nothing; no-guess row 81)
  { const spec = { name: 'Bar', id: '9:12', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Btn', type: 'INSTANCE', instanceOf: 'Button', instanceOfKey: 'kb', props: { Icon: 'settings', Badge: 'dot', Local: 'mine' }, swaps: { Icon: { id: '1:2', key: 'kv', setKey: 'ks', variant: 'Size=20' }, Badge: { id: '1:3', key: 'kd' }, Local: { id: '1:4' } }, layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [] }] }] };
    const e = derive(spec, ['Button']).anatomy.btn;
    ok("derive keeps each swap's component by its key, the set's for a variant, as the walk records it (withKeys); a local one with no key, null",
      JSON.stringify(e.withKeys) === JSON.stringify({ Icon: 'ks', Badge: 'kd', Local: null }), JSON.stringify(e)); }
  ok('a part walked as one key of a component is not cleared where a variant names the key the mains resolved',
    JSON.stringify(keyed.asWalked) === JSON.stringify({ box: ['Box#k1'] }) && atK('b').key === 'k2' && atK('b').fillStyle === undefined);
  // `open`: every instance mains did not resolve, whatever it states (asWalked leaves out one stating both a colour style
  // and a stroke), never one it resolved
  const styled = { name: 'Styled', id: '9:12', props: {}, variants: [{ name: 'Styled', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Other', type: 'INSTANCE', instanceOf: 'Other', instanceOfKey: 'k9', layout: 'HORIZONTAL', sizing: 'HUG/HUG', fills: ['Bg/clear'], fillStyle: 'Clear/Clear', strokes: ['Line/strong'], strokeSides: [1, 1, 1, 1], children: [] },
    { name: 'Box', type: 'INSTANCE', instanceOf: 'Box', instanceOfKey: 'k2', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [] }] }] };
  const opened = derive(styled, ['Box'], { mains: mainsFrom({ Box: boxK }) });
  ok('the contract says open every instance its mains did not resolve, one stating a colour style and a stroke too, and none they resolved',
    JSON.stringify(opened.open) === JSON.stringify({ other: ['Other#k9'] }) && !(opened.asWalked || {}).other, [opened.open, opened.asWalked]);
  // a swap target read without mains has every instance's style as walked: one with none cleared it, one with it kept it
  const wrapSpec = (own) => ({ name: 'Icon/Wrap', id: '9:9', key: 'kw', props: {}, variants: [{ name: 'Icon/Wrap', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'B', type: 'INSTANCE', instanceOf: 'Box', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...own, children: [] }] }] });
  const rawCleared = swapIn(derive(wrapSpec({ overrides: ['fillStyleId,fills,strokes'] }), ['Box'])), rawKept = swapIn(derive(wrapSpec({ fills: ['Bg/clear'], fillStyle: 'Clear/Clear' }), ['Box']));
  ok('a swap target read without mains: its instance with no style reads as cleared, one with its style does not',
    rawCleared.fillStyle === 'none' && rawKept.fillStyle !== 'none');
  // an instance kept whole (it hides a layer of its component) still says none of a fill its layer no longer draws
  const field2 = { ...field, variants: [{ ...field.variants[0], children: [...field.variants[0].children, { name: 'Status', type: 'FRAME', w: 8, h: 8, sizing: 'FIXED/FIXED' }] }] };
  const whole = derive(form({ strokes: ['Line/subtle'], strokeSides: [0, 0, 1, 0] }), ['Field'], { mains: mainsFrom({ Field: field2 }) }).anatomy['field/background'];
  // covers derive: instance-overrides fill-solid
  ok('a layer of an instance kept whole that draws no fill where its component\'s has one says none',
    !!whole && whole.background === 'none');
  // and the none survives the contract's variant deltas: a variant clearing what its base draws, and two clearing alike
  const fv = (name, inner) => ({ ...form(inner).variants[0], name });
  const setOf = (vs) => ({ name: 'Form', id: '9:16', props: { State: vs.map((v) => v[0]) }, variants: vs.map(([s, inner]) => fv(`State=${s}`, inner)) });
  const drawn = { fills: ['Field/bg'], strokes: ['Line/subtle'], strokeSides: [0, 0, 1, 0] }, bare = { strokes: ['Line/subtle'], strokeSides: [0, 0, 1, 0] };
  const fm2 = mainsFrom({ Field: field2 });
  const mixed = derive(setOf([['On', drawn], ['Off', bare], ['Idle', bare]]), ['Field'], { mains: fm2 });
  const bgAt = (c, s) => (expand(c, { state: s })['field/background'] || {}).background;
  // covers derive: instance-overrides variant fill-solid
  ok('a variant clearing the fill its base draws keeps its none through the deltas, as does a second clearing alike',
    bgAt(mixed, 'on') === 'Field/bg' && bgAt(mixed, 'off') === 'none' && bgAt(mixed, 'idle') === 'none');
  // a nested instance that draws no colour style where the placed component's has one says none (its own component
  // drawing none either): unsaid, it would read as the placed component's
  const tray = { name: 'Tray', id: '9:11', props: {}, variants: [{ name: 'Tray', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Glyph', type: 'INSTANCE', instanceOf: 'Glyph', w: 16, h: 16, sizing: 'FIXED/FIXED', fillStyle: 'Clear/Clear', children: [] }, { name: 'Status', type: 'FRAME', w: 8, h: 8, sizing: 'FIXED/FIXED' }] }] };
  const shelf = (own) => ({ name: 'Shelf', id: '9:12', props: {}, variants: [{ name: 'Shelf', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Tray', type: 'INSTANCE', instanceOf: 'Tray', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [
      { name: 'Glyph', type: 'INSTANCE', instanceOf: 'Glyph', w: 16, h: 16, sizing: 'FIXED/FIXED', ...own, children: [] }] }] }] });
  const tm = mainsFrom({ Tray: tray });
  // (the Tray kept whole, its Status hidden, so the Glyph is kept either way)
  // covers derive: instance-overrides fill-style nested-instance
  ok('a nested instance that draws no style where its placed component\'s does says none; one that draws it, its style',
    derive(shelf({ overrides: ['fillStyleId,fills'] }), ['Tray'], { mains: tm }).anatomy['tray/glyph'].fillStyle === 'none'
    && derive(shelf({ fillStyle: 'Clear/Clear' }), ['Tray'], { mains: tm }).anatomy['tray/glyph'].fillStyle === 'Clear/Clear');
  // a host restoring a style its placed component clears on a nested icon, inside an instance whose own component draws
  // that style: kept, since the placed component's none is said over the inner instance's
  const knob = { name: 'Knob', id: '9:13', props: {}, variants: [{ name: 'Knob', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Glyph', type: 'INSTANCE', instanceOf: 'Glyph', w: 16, h: 16, sizing: 'FIXED/FIXED', fillStyle: 'Clear/Clear', children: [] }] }] };
  const dial = { name: 'Dial', id: '9:14', props: {}, variants: [{ name: 'Dial', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Knob', type: 'INSTANCE', instanceOf: 'Knob', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fillStyleId,fills'], children: [
      { name: 'Glyph', type: 'INSTANCE', instanceOf: 'Glyph', w: 16, h: 16, sizing: 'FIXED/FIXED', overrides: ['fillStyleId,fills'], children: [] }] }] }] };
  const panelOf = (own) => ({ name: 'Panel', id: '9:15', props: {}, variants: [{ name: 'Panel', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Dial', type: 'INSTANCE', instanceOf: 'Dial', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fillStyleId'], children: [
      { name: 'Knob', type: 'INSTANCE', instanceOf: 'Knob', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fillStyleId'], children: [
        { name: 'Glyph', type: 'INSTANCE', instanceOf: 'Glyph', w: 16, h: 16, sizing: 'FIXED/FIXED', ...own, children: [] }] }] }] }] });
  const dm = mainsFrom({ Knob: knob, Dial: dial });
  const restored = derive(panelOf({ fillStyle: 'Clear/Clear', overrides: ['fillStyleId'] }), ['Dial', 'Knob'], { mains: dm }).anatomy;
  const left = derive(panelOf({}), ['Dial', 'Knob'], { mains: dm }).anatomy;
  // covers derive: instance-overrides fill-style nested-instance
  ok('a nested icon whose style the host restores over its placed component\'s none is kept with it; one left cleared is not kept',
    restored['dial/knob/glyph'] && restored['dial/knob/glyph'].fillStyle === 'Clear/Clear' && !('dial/knob/glyph' in left));
}
{
  // an instance that hides a layer of its component (the walk records what shows) is kept whole: nothing here could say the hiding
  const pill = { name: 'Pill', id: '9:3', props: {}, variants: [{ name: 'Pill', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Dot', type: 'FRAME', sizing: 'FIXED/FIXED', w: 6, h: 6 }, { name: 'Text', type: 'TEXT', text: 'Pill', textStyle: 'Label/sm', fills: ['Text/strong'], sizing: 'HUG/HUG' }] }] };
  const bar = { name: 'Row', id: '9:4', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Pill', type: 'INSTANCE', instanceOf: 'Pill', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'],
      children: [{ name: 'Text', type: 'TEXT', text: 'Pill', textStyle: 'Label/sm', fills: ['Text/strong'], sizing: 'HUG/HUG' }] }] }] };
  ok('an instance hiding a layer of its component keeps all it records', 'pill/text' in derive(bar, ['Pill'], { mains: mainsFrom({ Pill: pill }) }).anatomy);
  // kept whole in one variant for the layer it hides there, it is kept whole in every variant that opens it: a layer it
  // shows elsewhere, as its component draws it, is listed there, never cut to read as hidden
  const text = { name: 'Text', type: 'TEXT', text: 'Pill', textStyle: 'Label/sm', fills: ['Text/strong'], sizing: 'HUG/HUG' };
  const dot = { name: 'Dot', type: 'FRAME', sizing: 'FIXED/FIXED', w: 6, h: 6 };
  const two = { name: 'Row', id: '9:5', props: { Wide: ['False', 'True'] }, variants: [
    { name: 'Wide=False', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Pill', type: 'INSTANCE', instanceOf: 'Pill', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [dot, text] }] },
    { name: 'Wide=True', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Pill', type: 'INSTANCE', instanceOf: 'Pill', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [text] }] }] };
  const c2 = derive(two, ['Pill'], { mains: mainsFrom({ Pill: pill }) });
  // covers derive: hidden-layer instance-overrides variant
  ok('an instance kept whole in one variant lists the layers it shows in another, as its component draws them',
    'pill/dot' in expand(c2, { wide: false }) && !('pill/dot' in expand(c2, { wide: true })) && 'pill/text' in expand(c2, { wide: false }));
  // and `found` says, per variant, only where the instance hides a layer, under the regime the contract was cut by
  const f2 = new Map(); derive(two, ['Pill'], { mains: mainsFrom({ Pill: pill }), found: f2 });
  const at = (w) => [...f2].find(([k]) => JSON.parse(k).Wide === (w ? "True" : "False"))?.[1] || [];
  ok('found lists the instance kept whole in the variant that hides a layer, and not in the one that shows them all',
    at(true).includes('pill') && !at(false).includes('pill'));
  // an instance the walk opened and found nothing showing in (an empty list) hides every layer its component has: found
  // says it, of a component the library holds or not, the contract unchanged; one it never opened (no list) hides none
  const emptied = (kids, held = true, overrides = ['opacity', 'locked,visible']) => { const f = new Map(), c = derive({ ...bar, variants: [{ ...bar.variants[0], children: [{ ...bar.variants[0].children[0], overrides, children: kids }] }] }, ['Pill'], { mains: mainsFrom(held ? { Pill: pill } : {}), found: f }); return { c, ids: [...f.values()].flat() }; };
  ok('found lists an instance walked with nothing showing, its component\'s or another library\'s, and none walked unopened; the contract lists nothing inside either way',
    emptied([]).ids.includes('pill') && emptied([], false).ids.includes('pill') && !emptied(undefined).ids.includes('pill') && !Object.keys(emptied([]).c.anatomy).some((k) => k.startsWith('pill/')), [emptied([]).ids, emptied([], false).ids, emptied(undefined).ids]);
  // (an empty list with no visibility override recorded is no hide: an older walk, or a read that failed, records one too)
  ok('…but not one whose walk records no visibility override in it', !emptied([], true, ['opacity']).ids.includes('pill') && !emptied([], false, ['height,width']).ids.includes('pill') && !emptied([], true, []).ids.includes('pill'));
  // a layer kept whole that stops its component's clip says so (`visible`), as one cut to its overrides does
  const boxed = { ...pill, variants: [{ ...pill.variants[0], children: [dot, { name: 'Box', type: 'FRAME', sizing: 'FIXED/FIXED', w: 4, h: 4, clips: true }, text] }] };
  const unclipped = { name: 'Box', type: 'FRAME', sizing: 'FIXED/FIXED', w: 4, h: 4 };
  const three = { ...two, variants: [
    { ...two.variants[0], children: [{ ...two.variants[0].children[0], children: [dot, unclipped, text] }] },
    { ...two.variants[1], children: [{ ...two.variants[1].children[0], children: [unclipped, text] }] }] };
  const c3 = derive(three, ['Pill'], { mains: mainsFrom({ Pill: boxed }) });
  // covers derive: instance-overrides clips-content
  ok('a layer of an instance kept whole that stops its component\'s clip says visible, in every variant',
    (expand(c3, { wide: true })['pill/box'] || {}).overflow === 'visible' && (expand(c3, { wide: false })['pill/box'] || {}).overflow === 'visible');
  // a nested instance hiding a layer in one variant, inside an outer one kept whole there only for it: both kept whole
  // wherever opened, and found says the inner one where it hides
  const tag = { name: 'Tag', id: '9:6', props: {}, variants: [{ name: 'Tag', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [dot, text] }] };
  const chip = { name: 'Chip', id: '9:7', props: {}, variants: [{ name: 'Chip', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [] }, text] }] };
  const inTag = (kids) => ({ name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: kids });
  const nest = { name: 'Row', id: '9:8', props: { Wide: ['False', 'True'] }, variants: [
    { name: 'Wide=False', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Chip', type: 'INSTANCE', instanceOf: 'Chip', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [inTag([dot, text]), text] }] },
    { name: 'Wide=True', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Chip', type: 'INSTANCE', instanceOf: 'Chip', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [inTag([text]), text] }] }] };
  const f4 = new Map(), c4 = derive(nest, ['Chip', 'Tag'], { mains: mainsFrom({ Chip: chip, Tag: tag }), found: f4 });
  const at4 = (w) => [...f4].find(([k]) => JSON.parse(k).Wide === (w ? "True" : "False"))?.[1] || [];
  // covers derive: hidden-layer nested-instance
  ok('a nested instance kept whole where it hides a layer lists what it shows in another variant, and found says where it hides',
    'chip/tag/dot' in expand(c4, { wide: false }) && !('chip/tag/dot' in expand(c4, { wide: true })) && at4(true).includes('chip/tag') && !at4(false).includes('chip/tag'));
  // `cut` says, by the same `when`, the nested instances under one kept whole that their own turn cut to their
  // overrides; not one derive's mains does not resolve (drawn open, listed as walked), nor one outside a kept-whole one.
  // 2026-12-02: a drawing guessed the cut with its own mains, which resolve more than derive's
  // (per variant, as `found` says it: where the outer one is not found kept whole, its nested one is in no cut, though
  // derive lists it whole there too for the other variant's hide)
  const chipIn = (kids) => ({ name: 'Chip', type: 'INSTANCE', instanceOf: 'Chip', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: kids });
  const loose = { name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [dot, text] };
  const hid = { name: 'Row', id: '9:10', props: { Wide: ['False', 'True'] }, variants: [
    { name: 'Wide=False', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [chipIn([inTag([dot, text])]), loose] },
    { name: 'Wide=True', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [chipIn([inTag([dot, text]), text]), loose] }] };
  const cutOf = (mains) => { const f = new Map(), k = new Map(); derive(hid, ['Chip', 'Tag'], { mains: mainsFrom(mains), found: f, cut: k });
    const at = (m, w) => [...m].find(([x]) => JSON.parse(x).Wide === w)?.[1]; return { found: { F: at(f, 'False'), T: at(f, 'True') }, cut: { F: at(k, 'False'), T: at(k, 'True') } }; };
  const both = cutOf({ Chip: chip, Tag: tag }), noTag = cutOf({ Chip: chip });
  ok('derive\'s cut, per variant: a nested instance cut to its overrides under one found kept whole there; none where that one is not found, nor one outside it, nor one its mains do not resolve',
    JSON.stringify(both.found) === JSON.stringify({ F: ['chip'], T: [] }) && JSON.stringify(both.cut) === JSON.stringify({ F: ['chip/tag'], T: [] })
    && JSON.stringify(noTag.cut) === JSON.stringify({ F: [], T: [] }), [both, noTag]);
  // `ownCut` says, by the same `when`, each layer cut as its component's own, as the design states it, so a drawing that
  // cannot place that component draws it in the box standing in (to-figma withOwnParts); none of them is in the contract
  { const oc = new Map(), c = derive(hid, ['Chip', 'Tag'], { mains: mainsFrom({ Chip: chip, Tag: tag }), ownCut: oc });
    const all = [...oc.values()].flatMap((parts) => Object.entries(parts)), inContract = (id) => id in c.anatomy || (c.variants || []).some((v) => v.add && id in v.add);
    ok('derive\'s ownCut: each layer cut as its component\'s own, by when, with what the design states of it, and none of them in the contract',
      all.length > 0 && all.some(([id]) => id.startsWith('tag/')) && all.every(([id, e]) => e && e.kind && e.parent && !inContract(id)), [...oc]); }
  // a host swapped to another component in one variant is held to that component there: kept whole for what it hides
  // in its own variant, it lists in the other what that one's component draws, never a layer the first one hides
  const badge = { name: 'Badge', id: '9:9', props: {}, variants: [{ name: 'Badge', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [text] }] };
  const swap = { ...two, variants: [
    { ...two.variants[0], children: [{ ...two.variants[0].children[0], instanceOf: 'Badge', children: [text] }] },
    two.variants[1]] };
  const c5 = derive(swap, ['Pill', 'Badge'], { mains: mainsFrom({ Pill: pill, Badge: badge }) });
  ok('a host swapped to another component where it hides nothing lists no layer of the one it hides in',
    !('pill/dot' in expand(c5, { wide: false })) && !('pill/dot' in expand(c5, { wide: true })));
}
{
  // a layer inside a nested instance the walk did not open (an icon's glyph) is that instance's own, not hidden: the outer
  // instance is not kept whole for it; one the walk opened and found a layer missing in is hidden after all
  // Tag's own Pill draws its dot larger than Pill does, so Tag at its props draws pill/dot; a Row's Tag instance the walk
  // opened (its words recoloured) with its Pill left closed records no pill/dot, which is the Pill's to draw
  const tag = () => ({ name: 'Tag', id: '9:5', props: {}, variants: [{ name: 'Tag', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Pill', type: 'INSTANCE', instanceOf: 'Pill', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['size'], children: [
      { name: 'Dot', type: 'FRAME', sizing: 'FIXED/FIXED', w: 8, h: 8 }, { name: 'Text', type: 'TEXT', text: 'Pill', textStyle: 'Label/sm', fills: ['Text/strong'], sizing: 'HUG/HUG' }] },
    { name: 'Text', type: 'TEXT', text: 'Tag', textStyle: 'Label/sm', fills: ['Text/strong'], sizing: 'HUG/HUG' }] }] });
  const shell = (open, dot = false, words = 'Text/danger') => ({ name: 'Row', id: '9:6', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [
      { name: 'Pill', type: 'INSTANCE', instanceOf: 'Pill', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...(open && { overrides: ['fills'], children: [
        ...(dot ? [{ name: 'Dot', type: 'FRAME', sizing: 'FIXED/FIXED', w: 8, h: 8 }] : []), { name: 'Text', type: 'TEXT', text: 'Pill', textStyle: 'Label/sm', fills: ['Text/danger'], sizing: 'HUG/HUG' }] }) },
      { name: 'Text', type: 'TEXT', text: 'Tag', textStyle: 'Label/sm', fills: [words], sizing: 'HUG/HUG' }] }] }] });
  const pill = { name: 'Pill', id: '9:3', props: {}, variants: [{ name: 'Pill', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [
    { name: 'Dot', type: 'FRAME', sizing: 'FIXED/FIXED', w: 6, h: 6 }, { name: 'Text', type: 'TEXT', text: 'Pill', textStyle: 'Label/sm', fills: ['Text/strong'], sizing: 'HUG/HUG' }] }] };
  const mains = mainsFrom({ Pill: pill, Tag: tag() });
  // opened: its words equal Tag's, so only an instance kept whole keeps them; the Pill's dot missing is hidden, present is not
  const closed = derive(shell(false), ['Tag'], { mains }).anatomy, hidden = derive(shell(true, false, 'Text/strong'), ['Tag'], { mains }).anatomy, shown = derive(shell(true, true, 'Text/strong'), ['Tag'], { mains }).anatomy;
  // covers derive: nested-instance instance-overrides
  ok('an outer instance is not kept whole for a layer inside a nested instance left closed; it is for one hidden in a nested instance opened',
    closed['tag/text'] && closed['tag/text'].color === 'Text/danger' && !('tag/pill' in closed) && 'tag/text' in hidden && !('tag/text' in shown));
}
{
  // 2026-11-27: a variant that sets a prop on an instance nested in a placed one (a slider item's active rail, its left
  // rail Active) lists every layer of the placed one as shown: a layer the outer instance's turn cuts as its component's
  // own (the left rail's bar, the right rail) is drawn, never hidden at the nested instance's turn, so neither instance
  // is kept whole there and the nested one's insides at its own props (the circle its Active draws) are cut as its own
  const fr = (name, w, h) => ({ name, type: 'FRAME', sizing: 'FIXED/FIXED', w, h });
  const left = { name: 'Left', id: '7:1', props: { Active: ['False', 'True'] }, variants: [
    { name: 'Active=False', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [fr('Bar', 0, 2), fr('Circle', 14, 14)] },
    { name: 'Active=True', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [fr('Bar', 0, 2), fr('Circle', 20, 20)] }] };
  const right = { name: 'Right', id: '7:2', props: {}, variants: [{ name: 'Right', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [fr('Line', 10, 2)] }] };
  const leftIn = (a) => ({ name: 'Left', type: 'INSTANCE', instanceOf: 'Left', props: { Active: a }, layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [fr('Bar', 0, 2), fr('Circle', a === 'True' ? 20 : 14, a === 'True' ? 20 : 14)] });
  const rightIn = { name: 'Right', type: 'INSTANCE', instanceOf: 'Right', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [fr('Line', 10, 2)] };
  const rail = { name: 'Rail', id: '7:3', props: {}, variants: [{ name: 'Rail', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [rightIn, leftIn('False')] }] };
  const railIn = (a) => ({ name: 'Rail', type: 'INSTANCE', instanceOf: 'Rail', layout: 'HORIZONTAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [rightIn, leftIn(a)] });
  const item = { name: 'Item', id: '7:4', props: { Active: ['False', 'True'] }, variants: [
    { name: 'Active=False', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'HUG/HUG', children: [railIn('False')] },
    { name: 'Active=True', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'HUG/HUG', children: [railIn('True')] }] };
  const mains = mainsFrom({ Left: left, Right: right, Rail: rail });
  const ci = derive(item, ['Left', 'Right', 'Rail'], { mains }), on = expand(ci, { active: true });
  const { wholeIn } = require('./derive.cjs');
  // covers derive: nested-instance
  ok('a nested instance a variant sets a prop on is not kept whole for a layer its outer instance cut as its own; its insides at its props are its own',
    on['rail/left'] && on['rail/left'].with && on['rail/left'].with.Active === 'True' && !('rail/left/circle' in on) && !wholeIn(on, mains).size, JSON.stringify(Object.keys(on)));
  // 2026-12-01: and a placed instance the walk left closed (no overrides, so nothing inside it recorded) that an outer
  // instance's turn cuts as its component's own stands for all it holds: its layers are drawn, so the nested instance
  // around it is never found hiding them (found kept the rail whole, and the drawing hid the closed right rail)
  const closedRight = { name: 'Right', type: 'INSTANCE', instanceOf: 'Right', layout: 'HORIZONTAL', sizing: 'HUG/HUG' };
  const bigLeft = { ...leftIn('False'), children: [fr('Bar', 0, 2), fr('Circle', 30, 30)] };
  const host = { name: 'Host', id: '7:5', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', layout: 'VERTICAL', sizing: 'HUG/HUG', children: [
    { name: 'Item', type: 'INSTANCE', instanceOf: 'Item', props: { Active: 'False' }, layout: 'VERTICAL', sizing: 'HUG/HUG', overrides: ['fills'], children: [
      { ...railIn('False'), children: [closedRight, bigLeft] }] }] }] };
  const hm = mainsFrom({ Left: left, Right: right, Rail: rail, Item: item }), fh = new Map(), ch = derive(host, ['Left', 'Right', 'Rail', 'Item'], { mains: hm, found: fh });
  ok('an instance an outer turn cut as its own, its insides unrecorded, is drawn: the instance around it is not found hiding them',
    !('item/rail/right' in ch.anatomy) && 'item/rail/left/circle' in ch.anatomy && ![...fh.values()].flat().length, JSON.stringify([Object.keys(ch.anatomy), [...fh]]));
  // (and one the walk opened with nothing showing in it, emptied, is never cut as its component's own: what it hides is
  // still found)
  { const emptiedRight = { ...closedRight, overrides: ['visible'], children: [] };
    const h2 = { ...host, variants: [{ ...host.variants[0], children: [{ ...host.variants[0].children[0], children: [{ ...railIn('False'), children: [emptiedRight, bigLeft] }] }] }] };
    const f2 = new Map(); derive(h2, ['Left', 'Right', 'Rail', 'Item'], { mains: hm, found: f2 });
    ok('…but one the walk opened with nothing showing in it is not cut as its own: what it hides is found', [...f2.values()].flat().length > 0, JSON.stringify([...f2])); }
}

// a layer an outer instance's turn finds its component's own, left only as the path to one kept inside it, goes when a
// nested instance's turn then cuts that one: the same cut as where the reading held nothing below it (a reading that
// maps one more layer must not keep a path to nothing). One the outer turn kept as differing from what its component
// draws there stays, with its path, where every instance on the way is placed at the props that component places it
// at: the outer component's word on it is the last, whatever the nested instance's own component draws
{
  const c = (component, anatomy) => ({ contract: 1, component, props: {}, anatomy, variants: [] });
  const M = {
    List: c('List', { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Row' }, 'item/layer': { kind: 'container', parent: 'item', width: 'fill', height: 56 }, 'item/layer/tail': { kind: 'instance', parent: 'item/layer', component: 'Tail' }, 'item/layer/tail/text': { kind: 'text', parent: 'item/layer/tail', color: 'C/a' } }),
    Row: c('Row', { root: { kind: 'container' }, layer: { kind: 'container', parent: 'root', width: 'fill', height: 'fill' }, 'layer/tail': { kind: 'instance', parent: 'layer', component: 'Tail' }, 'layer/tail/text': { kind: 'text', parent: 'layer/tail', color: 'C/b' } }),
    Tail: c('Tail', { root: { kind: 'container' }, text: { kind: 'text', parent: 'root', color: 'C/c' } }),
  };
  const read = (deep, color = 'C/a') => ({ root: { kind: 'container' }, l: { kind: 'instance', parent: 'root', component: 'List' }, 'l/item': { kind: 'instance', parent: 'l', component: 'Row' }, 'l/item/layer': { kind: 'container', parent: 'l/item', width: 'fill', height: 56 },
    ...(deep ? { 'l/item/layer/tail': { kind: 'instance', parent: 'l/item/layer', component: 'Tail' }, 'l/item/layer/tail/text': { kind: 'text', parent: 'l/item/layer/tail', color } } : {}) });
  const cut = (deep, reading, color) => { const A = read(deep, color); ownInsides(A, (n) => M[n] || null, { partial: true, reading }); return JSON.stringify(Object.keys(A)); };
  ok('a path an outer turn held for a layer a nested turn then cut goes too, as where nothing was read below it', [true, false].every((r) => cut(true, r) === cut(false, r) && cut(false, r) === JSON.stringify(['root', 'l'])), JSON.stringify([cut(true, true), cut(false, true)]));
  ok('…and a layer the outer turn kept as differing stays, its path with it, though the nested instance\'s own component draws it so', [true, false].every((r) => cut(true, r, 'C/c') === JSON.stringify(['root', 'l', 'l/item', 'l/item/layer', 'l/item/layer/tail', 'l/item/layer/tail/text'])), cut(true, true, 'C/c'));
  { const large = (m, k) => c(m.component, { ...m.anatomy, [k]: { ...m.anatomy[k], with: { Size: 'Large' } } });
    const N = { ...M, List: large(M.List, 'item/layer/tail'), Row: large(M.Row, 'layer/tail') };
    const A = read(true, 'C/c'); ownInsides(A, (n) => N[n] || null, { partial: true, reading: true });
    ok('…but not where an instance on the way is placed at other props than that component places it at: its own turn decides', !A['l/item/layer/tail/text'], JSON.stringify(Object.keys(A))); }
  // (and a layer the outer component never states, matched to none there, is no word of it: the nested turn decides)
  { const N = { Card: c('Card', { root: { kind: 'container' }, btn: { kind: 'instance', parent: 'root', component: 'Btn' } }), Btn: c('Btn', { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', color: 'C/x' }, icon: { kind: 'graphic', parent: 'root', background: 'C/y', width: 10, height: 10 } }) };
    for (const reading of [true, false]) {
      const A = { root: { kind: 'container' }, c: { kind: 'instance', parent: 'root', component: 'Card' }, 'c/btn': { kind: 'instance', parent: 'c', component: 'Btn' }, 'c/btn/label': { kind: 'text', parent: 'c/btn', color: 'C/x' }, 'c/btn/icon': { kind: 'graphic', parent: 'c/btn', background: 'C/z', width: 10, height: 10 } };
      ownInsides(A, (n) => N[n] || null, { partial: true, reading });
      ok(`…nor where the outer component never states the layer (reading ${reading})`, !A['c/btn/label'] && !!A['c/btn/icon'], JSON.stringify(Object.keys(A)));
    } }
}

// a placed component's part named for the boolean that shows it (showIconIcon, its layer Icon) or renamed in the
// instance (Glyph) is matched to the layer the instance records: equal, it goes; an override on it stays
{
  const b = { contract: 1, component: 'Button', props: { showIcon: { type: 'boolean', default: false, figma: 'Show icon', shows: ['content/showIconIcon'] } },
    anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root', background: 'C/bg' }, 'content/label': { kind: 'text', parent: 'content', color: 'C/text', order: 1 } },
    variants: [{ when: { showIcon: true }, add: { 'content/showIconIcon': { kind: 'container', parent: 'content', name: 'Icon', background: 'C/icon', order: 0 } } }] };
  const placed = (icon, label, at = 'icon') => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: { 'Show icon': true } }, 'b/content': { kind: 'container', parent: 'b', background: 'C/bg', order: 0 }, [`b/content/${at}`]: { kind: 'container', parent: 'b/content', background: icon, order: 0 }, 'b/content/label': { kind: 'text', parent: 'b/content', color: label, order: 1 } }; ownInsides(x, (n) => (n === 'Button' ? b : null)); return Object.keys(x).filter((k) => k.startsWith('b/')); };
  // covers derive: instance-overrides
  ok('a boolean-named part matches its layer: equal insides go, an override on it stays alone',
    placed('C/icon', 'C/text').length === 0 && JSON.stringify(placed('C/red', 'C/text')) === JSON.stringify(['b/content', 'b/content/icon']));
  // (its name is then the instance's own: a swap keeps a layer's name (figma-fact:swap-keeps-layer-name), so a drawing
  // sets it, and it is kept, equal or not. 2026-12-02: a pager's icon renamed arrow-right, cut as equal, drawn as Icon;
  // a reading, which names no layer, still matches it by place and cuts it)
  const renamedRead = (() => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: { 'Show icon': true } }, 'b/content': { kind: 'container', parent: 'b', background: 'C/bg', order: 0 }, 'b/content/glyph': { kind: 'container', parent: 'b/content', background: 'C/icon', order: 0 }, 'b/content/label': { kind: 'text', parent: 'b/content', color: 'C/text', order: 1 } }; ownInsides(x, (n) => (n === 'Button' ? b : null), { reading: true }); return Object.keys(x).filter((k) => k.startsWith('b/')); })();
  // (the no-guess rule, toolkit-standard §D 15: on the design's path a layer matched by place alone is no record of which
  // part it is, so it stays unmatched, the part it might be reads as hidden and the instance is kept whole, every layer
  // as walked; derive says it as a gap, below)
  ok('a layer renamed in the instance is not matched to a part by its place: the instance is kept whole, every layer as walked; a reading still cuts it',
    JSON.stringify(placed('C/icon', 'C/text', 'glyph')) === JSON.stringify(['b/content', 'b/content/glyph', 'b/content/label']) && JSON.stringify(placed('C/red', 'C/text', 'glyph')) === JSON.stringify(['b/content', 'b/content/glyph', 'b/content/label']) && renamedRead.length === 0, JSON.stringify([placed('C/icon', 'C/text', 'glyph'), renamedRead]));
  // …and derive says it: a gap at the layer, the instance kept whole (its label too, which a match by place cut as its
  // component's); a layer the instance names as its component does is cut as before, and no gap
  { const btnV = { name: 'Button', type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Icon', type: 'FRAME', sizing: 'FIXED/FIXED', w: 16, h: 16, fills: ['C/icon'] }, { name: 'Label', type: 'TEXT', text: 'Go', textStyle: 'L', fills: ['C/text'], sizing: 'HUG/HUG' }] };
    const host = (name) => ({ name: 'Bar', id: '2:1', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Button', type: 'INSTANCE', instanceOf: 'Button', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
        { name, type: 'FRAME', sizing: 'FIXED/FIXED', w: 16, h: 16, fills: ['C/icon'] }, { name: 'Label', type: 'TEXT', text: 'Go', textStyle: 'L', fills: ['C/text'], sizing: 'HUG/HUG' }] }] }] });
    const hm = mainsFrom({ Button: { name: 'Button', id: '1:1', props: {}, variants: [btnV] } });
    const named = derive(host('Icon'), ['Button'], { mains: hm }), renamed = derive(host('Glyph'), ['Button'], { mains: hm });
    ok('…derive keeps that instance whole and says the renamed layer as a gap; one named as its part is cut, no gap',
      JSON.stringify(Object.keys(renamed.anatomy)) === JSON.stringify(['root', 'button', 'button/glyph', 'button/label'])
      && JSON.stringify(renamed.unstated.gaps.map((g) => [g.at, g.kind])) === JSON.stringify([['button/glyph', 'placed-layer-unmatched']])
      && JSON.stringify(Object.keys(named.anatomy)) === JSON.stringify(['root', 'button']) && !('unstated' in named), JSON.stringify([Object.keys(renamed.anatomy), renamed.unstated, Object.keys(named.anatomy)])); }
  // (review M3: a 0.135.0 walk records a layer inside an instance as `I<instance>;<layer>`, its rest the layer's id in
  // the component: the renamed layer is matched by it, so the instance is cut as one named as its part is, no gap)
  { const btnV = { name: 'Button', type: 'COMPONENT', id: '1:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Icon', type: 'FRAME', id: '1:5', sizing: 'FIXED/FIXED', w: 16, h: 16, fills: ['C/icon'] }, { name: 'Label', type: 'TEXT', id: '1:6', text: 'Go', textStyle: 'L', fills: ['C/text'], sizing: 'HUG/HUG' }] };
    const bar = { name: 'Bar', id: '2:1', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', id: '2:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Button', type: 'INSTANCE', id: '2:3', instanceOf: 'Button', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
        { name: 'Glyph', type: 'FRAME', id: 'I2:3;1:5', sizing: 'FIXED/FIXED', w: 16, h: 16, fills: ['C/icon'] }, { name: 'Label', type: 'TEXT', id: 'I2:3;1:6', text: 'Go', textStyle: 'L', fills: ['C/text'], sizing: 'HUG/HUG' }] }] }] };
    const c = derive(bar, ['Button'], { mains: mainsFrom({ Button: { name: 'Button', id: '1:1', props: {}, variants: [btnV] } }) });
    ok('…a renamed layer the walk records by its component layer\'s id is matched by it: the instance cut to that layer, its name kept, no gap',
      JSON.stringify(Object.keys(c.anatomy)) === JSON.stringify(['root', 'button', 'button/glyph']) && !('unstated' in c), JSON.stringify([Object.keys(c.anatomy), c.unstated])); }
  // (an imported main's own layers carry this file's ids and its instances' the library's (figma-fact:remote-main-ids-differ):
  // each is paired by its place among the main's layers drawn at the instance's props, the oracle's rule, layersByPlace; so
  // a clip the instance stops is said. Not where the instance shows or hides one itself, or is another component's)
  { const box = (id, name, more = {}) => ({ name, id, type: 'FRAME', sizing: 'FIXED/FIXED', w: 16, h: 16, ...more });
    const main = { name: 'Mark', id: '7:1', props: { Kind: ['One', 'Two'] }, variants: ['One', 'Two'].map((v, n) => ({ name: `Kind=${v}`, type: 'COMPONENT', id: `7:${n + 2}`, layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG',
      children: [box(`7:${n}1`, 'Tile', { index: 1, clips: true, fills: ['C/tile'] }), box(`7:${n}2`, 'Art', { index: 2, clips: true, fills: ['C/art'] })] })) };
    const host = (more = {}) => ({ name: 'Bar', id: '2:1', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', id: '2:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Mark', type: 'INSTANCE', id: '2:3', instanceOf: 'Mark', instanceOfId: '7:1', props: { Kind: 'Two' }, overrides: ['clipsContent,name'], layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
        box('I2:3;900:4', 'Renamed', { fills: ['C/tile'] }), box('I2:3;900:6', 'Art', { clips: true, fills: ['C/art'] })], ...more }] }] });
    const of = (more) => { const c = derive(host(more), ['Mark'], { mains: mainsFrom({ Mark: main }) }); return [(c.anatomy['mark/renamed'] || {}).overflow, ((c.unstated || {}).gaps || []).map((g) => g.at)]; };
    const red = JSON.stringify([undefined, ['mark/renamed']]);
    // (a nested instance swapped there stays as walked, and a gap: which component is drawn is the instance's to say)
    { const dot = (id, name, of, oid) => ({ name, id, type: 'INSTANCE', instanceOf: of, instanceOfId: oid, w: 16, h: 16, sizing: 'FIXED/FIXED' });
      const held = { ...main, variants: main.variants.map((v, n) => ({ ...v, children: [{ ...dot(`7:${n}5`, 'Dot', 'Dot', '8:1'), index: 1 }] })) };
      const at = (of, oid) => (derive(host({ children: [dot('I2:3;900:4', 'Renamed', of, oid)] }), ['Mark', 'Dot', 'Star'], { mains: mainsFrom({ Mark: held }) }).unstated || { gaps: [] }).gaps.map((g) => g.at);
      ok('…a nested instance swapped in an imported main is not matched by place', JSON.stringify([at('Dot', '8:1'), at('Star', '9:1')]) === JSON.stringify([[], ['mark/renamed']]), JSON.stringify([at('Dot', '8:1'), at('Star', '9:1')])); }
    // covers derive: instance-overrides
    ok('…a layer of an imported main is matched by its place in the main the instance names: the clip it stops said; none where the instance hides or shows one, names another main, or draws another number',
      JSON.stringify(of()) === JSON.stringify(['visible', []]) && JSON.stringify(of({ overrides: ['visible'] })) === red && JSON.stringify(of({ instanceOfId: '7:9' })) === red
      && JSON.stringify(of({ children: host().variants[0].children[0].children.slice(0, 1) })) === red, JSON.stringify([of(), of({ overrides: ['visible'] }), of({ instanceOfId: '7:9' }), of({ children: host().variants[0].children[0].children.slice(0, 1) })])); }
  // (an icon whose colour style its component clears, swapped for one that paints itself with a style: the instance's
  // drawing equals that target's root, which its component's word would hide, so the instance says it)
  { const icon = (name, id, key, fill) => ({ name, id, key, props: {}, variants: [{ name, type: 'COMPONENT', id: `${id}1`, w: 16, h: 16, sizing: 'FIXED/FIXED', ...(fill && { fills: ['Clear/clear'], fillStyle: 'Clear/clear' }), children: [] }] });
    const at = (iid, name, key, more = {}) => ({ name: 'Icon', type: 'INSTANCE', id: iid, instanceOf: name, instanceOfKey: key, w: 16, h: 16, sizing: 'FIXED/FIXED', ...more });
    const row = (children) => ({ layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children });
    const link = (over) => ({ name: 'Link', id: '4:1', key: 'kl', props: { Icon: 'INSTANCE_SWAP' }, links: { Icon: { kind: 'mainComponent', layers: [['Icon']] } }, variants: [{ name: 'Link', type: 'COMPONENT', id: '4:2', ...row([at('4:3', 'Arrow', 'ka', over ? { overrides: ['fills,fillStyleId'] } : { fills: ['Clear/clear'], fillStyle: 'Clear/clear' })]) }] });
    const pop = { name: 'Pop', id: '5:1', props: {}, variants: [{ name: 'Pop', type: 'COMPONENT', id: '5:2', ...row([{ name: 'Link', type: 'INSTANCE', id: '5:3', instanceOf: 'Link', instanceOfKey: 'kl', props: { Icon: 'Launch' }, ...row([at('I5:3;4:3', 'Launch', 'kn', { fills: ['Clear/clear'], fillStyle: 'Clear/clear' })]) }]) }] };
    const of = (over) => (derive(pop, ['Link', 'Arrow', 'Launch'], { mains: mainsFrom({ Link: link(over), Arrow: icon('Arrow', '6:1', 'ka', true), Launch: icon('Launch', '6:2', 'kn', true) }) }).anatomy['link/icon'] || {}).fillStyle;
    // covers derive: instance-overrides nested-instance
    ok('…a style a component clears on the icon it holds, drawn again by the one an instance swaps in, is said by the instance; one it leaves is not',
      of(true) === 'Clear/clear' && of(false) === undefined, JSON.stringify([of(true), of(false)])); }
  // (two layers of one name, the first hidden in the instance: the second is walked under the first's address, and by
  // that name was held to the first, so read as having cleared its fill)
  for (const withIds of [true, false]) {
    const icon = (id, more = {}) => ({ name: 'Icon', type: 'FRAME', ...(id ? { id } : {}), sizing: 'FIXED/FIXED', w: 16, h: 16, ...more });
    const row = { name: 'Row', id: '1:1', props: {}, variants: [{ name: 'Row', type: 'COMPONENT', id: '1:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [icon('1:5', { fills: ['C/icon'] }), icon('1:6')] }] };
    const c = derive({ name: 'Bar', id: '2:1', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', id: '2:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Row', type: 'INSTANCE', id: '2:3', instanceOf: 'Row', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [icon(withIds ? 'I2:3;1:6' : null)] }] }] }, ['Row'], { mains: mainsFrom({ Row: row }) });
    ok(`…of two layers of one name the one drawn is ${withIds ? "told by its id: the second, which has no fill to clear" : 'not told where no id is recorded: a said gap, never the first by its name'}`,
      c.anatomy['row/icon'] && !('background' in c.anatomy['row/icon']) && !!c.unstated === !withIds, JSON.stringify([c.anatomy, c.unstated])); }
  // (2026-12-20: a layer inside a part the instance swaps is the target's, its id `I<instance>;<swapped>;<layer in the
  // target>`: read by the target's own ids, as placedAs draws the target's parts there, never a place-match gap. A
  // popover's slot swapped to a definition item said its text and underline as unmatched)
  { const dotV = { name: 'Dot', type: 'COMPONENT', id: '3:1', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Fill', type: 'FRAME', id: '3:2', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/dot'] }] };
    const starV = { name: 'Star', type: 'COMPONENT', id: '4:1', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Shape', type: 'FRAME', id: '4:2', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/star'] }] };
    const btnV = { name: 'Button', type: 'COMPONENT', id: '1:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Slot', type: 'INSTANCE', id: '1:5', instanceOf: 'Dot', instanceOfKey: 'kd', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Fill', type: 'FRAME', id: 'I1:5;3:2', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/dot'] }] }] };
    const bar = (inner) => ({ name: 'Bar', id: '2:1', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', id: '2:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Button', type: 'INSTANCE', id: '2:3', instanceOf: 'Button', props: { Icon: 'Star' }, swaps: { Icon: { id: '4:1', key: 'ks' } }, layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
        { name: 'Star', type: 'INSTANCE', id: 'I2:3;1:5', instanceOf: 'Star', instanceOfKey: 'ks', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: inner, type: 'FRAME', id: 'I2:3;1:5;4:2', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/red'] }] }] }] }] });
    const hm = mainsFrom({ Button: { name: 'Button', id: '1:1', props: { Icon: 'INSTANCE_SWAP' }, links: { Icon: { kind: 'mainComponent', layers: [['Slot']] } }, variants: [btnV] },
      Dot: { name: 'Dot', id: '3:0', key: 'kd', props: {}, variants: [dotV] }, Star: { name: 'Star', id: '4:0', key: 'ks', props: {}, variants: [starV] } });
    const c = derive(bar('Glyph'), ['Button', 'Dot', 'Star'], { mains: hm });
    ok('…a layer inside a swapped part, renamed, is matched by the swap target\'s own layer id: no gap, its override kept',
      !('unstated' in c) && !!c.anatomy['button/star/glyph'] && c.anatomy['button/star/glyph'].background === 'C/red', JSON.stringify([c.unstated, Object.keys(c.anatomy)])); }
  // (2026-12-20: a part two swap properties drive in turn, one per size, swapped only by the one its layer names at the
  // instance's props (swappedBy), and the instance placed there found under the name the instance gives it: a button
  // whose 16 and 20 icons share one layer, its 16 placed, was opened as if swapped to its 20's value)
  { const dotV = { name: 'Dot', type: 'COMPONENT', id: '3:1', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Fill', type: 'FRAME', id: '3:2', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/dot'] }] };
    const starV = { name: 'Star', type: 'COMPONENT', id: '4:1', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Shape', type: 'FRAME', id: '4:2', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/star'] }] };
    const btnAt = (size, id, on = true) => ({ name: on ? `Size=${size}, Show icon=True` : `Size=${size}`, type: 'COMPONENT', id, layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Content', type: 'FRAME', id: `${id}4`, layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: on ? [
      { name: 'Icon', type: 'INSTANCE', id: `${id}5`, instanceOf: 'Dot', instanceOfKey: 'kd', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Fill', type: 'FRAME', id: `I${id}5;3:2`, sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/dot'] }] }] : [] }] });
    const button = { name: 'Button', id: '1:1', props: { Size: ['md', 'lg'], 'Show icon': 'BOOLEAN', 'Icon (16)': 'INSTANCE_SWAP', 'Icon (20)': 'INSTANCE_SWAP' },
      links: { 'Show icon': { kind: 'visible', layers: [['Content', 'Icon']] }, 'Icon (16)': { kind: 'mainComponent', layers: [['Content', 'Icon']], variants: ['Size=md'] }, 'Icon (20)': { kind: 'mainComponent', layers: [['Content', 'Icon']], variants: ['Size=lg'] } },
      variants: [btnAt('md', '1:2', false), btnAt('lg', '1:3', false), btnAt('md', '1:2'), btnAt('lg', '1:3')] };
    const bar = (kids, star = 'Star') => ({ name: 'Bar', id: '2:1', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', id: '2:2', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
      { name: 'Button', type: 'INSTANCE', id: '2:3', instanceOf: 'Button', props: { Size: 'md', 'Show icon': true, 'Icon (16)': 'Star', 'Icon (20)': 'Dot' }, swaps: { 'Icon (16)': { id: '4:1', key: 'ks' }, 'Icon (20)': { id: '3:1', key: 'kd' } }, layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
        { name: 'Content', type: 'FRAME', id: 'I2:3;1:24', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [
          { name: 'Icon', type: 'INSTANCE', id: 'I2:3;1:25', instanceOf: star, instanceOfKey: 'ks', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: kids }] }] }] }] });
    const dot = { name: 'Dot', id: '3:0', key: 'kd', props: {}, variants: [dotV] }, star = { name: 'Star', id: '4:0', key: 'ks', props: {}, variants: [starV] };
    const whole = (c) => !('unstated' in c) && !('open' in c) && !Object.keys(c.anatomy).some((k) => k.startsWith('button/'));
    const withStar = derive(bar([{ name: 'Shape', type: 'FRAME', id: 'I2:3;1:25;4:2', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['C/star'] }]), ['Button', 'Dot', 'Star'], { mains: mainsFrom({ Button: button, Dot: dot, Star: star }) });
    ok('…a part two swap properties drive in turn is swapped only by the one its layer names at the instance\'s props: the instance kept whole',
      whole(withStar), JSON.stringify([withStar.unstated, withStar.open, Object.keys(withStar.anatomy)]));
    // (the walk records a placed icon's insides only where one is overridden: none here; its name the swap's value in
    // its folder, as a library's icons are named)
    const noStar = derive(bar([], 'Icons/Star'), ['Button', 'Dot', 'Star'], { mains: mainsFrom({ Button: button, Dot: dot }) });
    ok('…and the instance placed there, its target held by no main, is found under the name the instance gives its layer: kept whole',
      whole(noStar), JSON.stringify([noStar.unstated, noStar.open, Object.keys(noStar.anatomy)])); }
  // a placed menu filled with its own items: the menu's sample items are not drawn, and that hides nothing
  const menu = { contract: 1, component: 'Menu', props: {}, anatomy: { root: { kind: 'container' }, head: { kind: 'text', parent: 'root', color: 'C/text', order: 0 }, list: { kind: 'slot', parent: 'root', content: '{list}', order: 1 }, 'list/sample': { kind: 'text', parent: 'list', color: 'C/text', order: 0 } }, variants: [] };
  const filled = { root: { kind: 'container' }, m: { kind: 'instance', parent: 'root', component: 'Menu' }, 'm/head': { kind: 'text', parent: 'm', color: 'C/text', order: 0 }, 'm/list': { kind: 'slot', parent: 'm', content: '{list}', order: 1 }, 'm/list/mine': { kind: 'text', parent: 'm/list', color: 'C/red', order: 0 } };
  ownInsides(filled, (n) => (n === 'Menu' ? menu : null));
  ok('a placed component whose slot is filled hides none of the slot\'s samples: what equals its component goes, what fills the slot stays', JSON.stringify(Object.keys(filled).filter((k) => k.startsWith('m/'))) === JSON.stringify(['m/list', 'm/list/mine']));
  const unfilled = { root: { kind: 'container' }, m: { kind: 'instance', parent: 'root', component: 'Menu' }, 'm/head': { kind: 'text', parent: 'm', color: 'C/text', order: 0 }, 'm/list': { kind: 'slot', parent: 'm', content: '{list}', order: 1 } };
  ownInsides(unfilled, (n) => (n === 'Menu' ? menu : null));
  ok('and one whose slot shows none of its samples, filled with nothing, hides them: the instance is kept whole', !!unfilled['m/head']);
  // (and a filled slot holding one like its sample beside its own: every layer it holds said, so a drawing holds the slot
  // to them alone, 2026-12-02)
  const both = { root: { kind: 'container' }, m: { kind: 'instance', parent: 'root', component: 'Menu' }, 'm/head': { kind: 'text', parent: 'm', color: 'C/text', order: 0 }, 'm/list': { kind: 'slot', parent: 'm', content: '{list}', order: 1 }, 'm/list/sample': { kind: 'text', parent: 'm/list', color: 'C/text', order: 0 }, 'm/list/mine': { kind: 'text', parent: 'm/list', color: 'C/red', order: 1 } };
  ownInsides(both, (n) => (n === 'Menu' ? menu : null));
  ok('a filled slot\'s layer equal to its sample is said with the rest it holds; the instance\'s other layers still go', JSON.stringify(Object.keys(both).filter((k) => k.startsWith('m/'))) === JSON.stringify(['m/list', 'm/list/sample', 'm/list/mine']));
  // (and it is marked filled, the one word a drawing holds a slot by; a slot holding its samples alone is not)
  const plain = { root: { kind: 'container' }, m: { kind: 'instance', parent: 'root', component: 'Menu' }, 'm/head': { kind: 'text', parent: 'm', color: 'C/red', order: 0 }, 'm/list': { kind: 'slot', parent: 'm', content: '{list}', order: 1 }, 'm/list/sample': { kind: 'text', parent: 'm/list', color: 'C/red', order: 0 } };
  ownInsides(plain, (n) => (n === 'Menu' ? menu : null));
  // covers derive: slot
  ok('a slot the instance fills is marked filled; one holding its samples alone is not', both['m/list'].filled === true && filled['m/list'].filled === true && !!plain['m/list'] && !plain['m/list'].filled, JSON.stringify([both['m/list'], plain['m/list']]));
  // a nested instance a placed component clips that this instance draws unclipped has stopped the clip: said `visible`
  // where its own component's root does not clip (none resolved: its styling as walked), as unsaid it reads the part's
  const list = { contract: 1, component: 'List', props: {}, anatomy: { root: { kind: 'container' }, item: { kind: 'instance', parent: 'root', component: 'Item', key: 'k', overflow: 'hidden', order: 0 } }, variants: [] };
  const itemOf = (root, component = 'Item') => { const x = { root: { kind: 'container' }, l: { kind: 'instance', parent: 'root', component: 'List' }, 'l/item': { kind: 'instance', parent: 'l', component, key: 'k', order: 0 } }; ownInsides(x, (n) => (n === 'List' ? list : n === 'Item' && root ? { contract: 1, component: 'Item', props: {}, anatomy: { root }, variants: [] } : null)); return x['l/item']; };
  // covers derive: instance-overrides clips-content
  ok('a nested instance unclipped where its placed component clips it says visible, unless its own component\'s root clips or it is another component\'s',
    itemOf(null).overflow === 'visible' && itemOf({ kind: 'container' }).overflow === 'visible' && !('overflow' in (itemOf({ kind: 'container', overflow: 'hidden' }) || {}))
    && itemOf(null, 'Other').overflow === undefined);
  // a footer pinned to the bottom of a dialog the instance makes taller stands lower: its near offset follows from that
  // height, no override; a far offset that moves is one
  const dialog = { contract: 1, component: 'Dialog', props: {}, anatomy: { root: { kind: 'container' }, foot: { kind: 'container', parent: 'root', position: 'absolute', absolute: { x: 0, y: 234, end: 0, bottom: 0 }, constraints: { horizontal: 'stretch', vertical: 'max' } } } };
  const tall = (abs) => { const x = { root: { kind: 'container' }, d: { kind: 'instance', parent: 'root', component: 'Dialog', height: 'fill' }, 'd/foot': { kind: 'container', parent: 'd', position: 'absolute', absolute: abs, constraints: { horizontal: 'stretch', vertical: 'max' } } }; ownInsides(x, (n) => (n === 'Dialog' ? dialog : null)); return !!x['d/foot']; };
  // covers derive: constraint-max instance-overrides
  ok('a part pinned to the far edge is no override where only its near offset moves with the instance\'s size; its far offset is',
    !tall({ x: 0, y: 794, end: 0, bottom: 0 }) && tall({ x: 0, y: 794, end: 0, bottom: 8 }));
  // a part centred in a button the instance makes taller (52 for 48) stands as far from both edges, its size kept: no
  // override; one moved off the centre is one
  const btn = { contract: 1, component: 'Btn', props: {}, anatomy: { root: { kind: 'container' }, icon: { kind: 'container', parent: 'root', position: 'absolute', absolute: { x: 12, y: 12, end: 12, bottom: 12 }, constraints: { horizontal: 'center', vertical: 'center' } } } };
  const centredIn = (abs) => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Btn', height: 52 }, 'b/icon': { kind: 'container', parent: 'b', position: 'absolute', absolute: abs, constraints: { horizontal: 'center', vertical: 'center' } } }; ownInsides(x, (n) => (n === 'Btn' ? btn : null)); return !!x['b/icon']; };
  // covers derive: constraint-center instance-overrides
  ok('a part centred in its parent is no override where the instance\'s size moves it as far from both edges; one off the centre is',
    !centredIn({ x: 12, y: 14, end: 12, bottom: 14 }) && centredIn({ x: 12, y: 14, end: 12, bottom: 12 }));
  // (only where its component's part is centred too: one pinned to the top there, moved as far from both edges, is an override)
  const topBtn = { ...btn, anatomy: { ...btn.anatomy, icon: { ...btn.anatomy.icon, constraints: { horizontal: 'center', vertical: 'min' } } } };
  const pinnedIn = (abs) => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Btn', height: 52 }, 'b/icon': { kind: 'container', parent: 'b', position: 'absolute', absolute: abs, constraints: { horizontal: 'center', vertical: 'center' } } }; ownInsides(x, (n) => (n === 'Btn' ? topBtn : null)); return !!x['b/icon']; };
  ok('a part centred in an instance whose component pins it to the top is an override, moved as far from both edges or not',
    pinnedIn({ x: 12, y: 14, end: 12, bottom: 14 }) && pinnedIn({ x: 12, y: 12, end: 12, bottom: 12 }));
  // a part scaled with its component's frame is as big as the instance makes it: its size the instance's share of its
  // own, no override (a card's state layer 80 high in an instance 80 high, of a frame 360 square); another size is one
  const card = { contract: 1, component: 'Card', props: {}, anatomy: { root: { kind: 'container', width: 360, height: 360 }, layer: { kind: 'container', parent: 'root', width: 360, height: 360, absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [] };
  const squashed = (h, reading = false) => { const x = { root: { kind: 'container' }, c: { kind: 'instance', parent: 'root', component: 'Card', width: 360, height: 80 }, 'c/layer': { kind: 'container', parent: 'c', width: 360, height: h, order: 0, ...(!reading && { constraints: { horizontal: 'scale', vertical: 'scale' } }) } }; ownInsides(x, (n) => (n === 'Card' ? card : null), { reading }); return !!x['c/layer']; };
  // covers derive: constraint-scale instance-overrides
  ok('a part scaled with its frame is no override at the instance\'s share of its size; another size is one, in either reading',
    !squashed(80) && !squashed(80, true) && squashed(40) && squashed(40, true));
  // an arc Figma ends at 0 and code at 360 (a sweep from 270) is one arc: equal to its component's, no override
  const spin = { contract: 1, component: 'Spin', props: {}, anatomy: { root: { kind: 'container' }, arc: { kind: 'graphic', parent: 'root', width: 16, height: 16, background: 'I/strong', shape: 'ellipse', arc: { start: 270, end: 0, inner: 0.75 } } }, variants: [] };
  const spun = (end) => { const x = { root: { kind: 'container' }, s: { kind: 'instance', parent: 'root', component: 'Spin' }, 's/arc': { kind: 'graphic', parent: 's', width: 16, height: 16, background: 'I/strong', shape: 'ellipse', arc: { start: 270, end, inner: 0.75 } } }; ownInsides(x, (c) => (c === 'Spin' ? spin : null)); return !!x['s/arc']; };
  ok('an arc ended at 360 is the one its component ends at 0: no override; a different sweep is one', !spun(360) && !spun(0) && spun(90));
  // a vector's paths are recorded on its component only (the walk records none inside an instance): a placed dot that
  // records none is its component's, no override; one that differs otherwise still is
  const dotC = { contract: 1, component: 'Dot', props: {}, anatomy: { root: { kind: 'container' }, v: { kind: 'graphic', parent: 'root', width: 8, height: 8, background: 'C/red', paths: [{ windingRule: 'NONE', data: 'M 8 4 C 8 6.21 6.21 8 4 8 Z' }] } }, variants: [] };
  const dotted = (bg) => { const x = { root: { kind: 'container' }, d: { kind: 'instance', parent: 'root', component: 'Dot' }, 'd/v': { kind: 'graphic', parent: 'd', width: 8, height: 8, background: bg } }; ownInsides(x, (c) => (c === 'Dot' ? dotC : null)); return !!x['d/v']; };
  ok('a placed vector with no paths recorded is its component\'s: no override; another colour is one', !dotted('C/red') && dotted('C/blue'));
  const { asPlaced } = require('./derive.cjs');
  const P = asPlaced({ root: { kind: 'container' }, 'content/icon': { kind: 'container', parent: 'root' }, 'content/showIconIcon': { kind: 'container', parent: 'root', name: 'Icon' }, 'content/showIconIcon/glyph': { kind: 'graphic', parent: 'content/showIconIcon' } }).M;
  const Q = asPlaced({ root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/showIconIcon': { kind: 'container', parent: 'content', name: 'Icon' }, 'content/showIconIcon/v': { kind: 'graphic', parent: 'content/showIconIcon' } });
  ok('a part named for its boolean is keyed by its layer\'s name, and what is under it follows', Q.M['content/icon'] && Q.M['content/icon/v'] && Q.M['content/icon/v'].parent === 'content/icon' && Q.back['content/icon'] === 'content/showIconIcon');
  ok('two parts that would meet under one name keep their own, and what is under one follows its key', P['content/showIconIcon/glyph'] && P['content/showIconIcon/glyph'].parent === 'content/showIconIcon' && P['content/icon']);
  // 2026-12-01: a part keyed by its layer's name says that name back, as a walked layer there does (derive names a layer
  // only where its id cannot say it): its recorded name kept, a menu's shortcut placed bare read "Keyboard shortcut"
  // where the same layer walked in the library read none
  ok('…and a part keyed by its layer\'s name drops the name its key now says; one that keeps its own key keeps its name',
    !('name' in Q.M['content/icon']) && P['content/showIconIcon'].name === 'Icon', [Q.M['content/icon'], P['content/showIconIcon']]);
}

// a side of padding no token binds keeps its own number beside the bound ones (a chart's bar offset 40 above, bound
// sides around it), never null
{
  const v = { name: 'Size=Large', id: '9:1', type: 'COMPONENT', w: 100, h: 40, layout: 'HORIZONTAL', pad: [40, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', bindings: { pad: [null, 'Spacing/0', 'Spacing/0', 'Spacing/0'] }, children: [] };
  const got = derive({ name: 'Bar', id: '9:0', props: { Size: ['Large'] }, variants: [v] }).anatomy.root.layout.padding;
  // covers derive: padding var-float
  ok('an unbound side of padding is its number beside the bound sides', JSON.stringify(got) === JSON.stringify({ top: 40, end: 'Spacing/0', bottom: 'Spacing/0', start: 'Spacing/0' }));
}


// a frame with no auto layout whose padding is bound keeps it (Figma holds a frame's padding there): each bound side is said
{
  const v = { name: 'Size=Large', id: '9:1', type: 'COMPONENT', w: 12, h: 12, layout: 'NONE', sizing: 'FIXED/FIXED', bindings: { pad: [null, 'space/025', null, 'space/025'] }, children: [] };
  const root = derive({ name: 'Cross', id: '9:0', props: { Size: ['Large'] }, variants: [v] }).anatomy.root;
  // covers derive: padding var-float
  ok('a frame with no auto layout says the sides its padding binds, and no layout', root.layout === undefined && JSON.stringify(root.padding) === JSON.stringify({ end: 'space/025', start: 'space/025' }), root);
}


// a size bound to a token on an axis an instance hugs or fills draws nothing (figma-fact:hug-ignores-bound-size,
// figma-fact:size-binding-inert-under-fill): the word is said, the binding not, its minimum's own token kept; on an axis
// fixed the token is the size
{
  const kid = { name: 'End', type: 'INSTANCE', instanceOf: 'Slot', w: 300, h: 32, sizing: 'HUG/HUG', minWidth: 300, bindings: { w: 'Min width', minWidth: 'Min width' }, children: [] };
  const filler = { name: 'Middle', type: 'INSTANCE', instanceOf: 'Well', w: 100, h: 40, sizing: 'HUG/FILL', bindings: { w: 'Well width', h: 'Well height' }, children: [] };
  const fixed = { name: 'Edge', type: 'INSTANCE', instanceOf: 'Pin', w: 24, h: 40, sizing: 'FIXED/FILL', bindings: { w: 'Pin width', h: 'Pin height' }, children: [] };
  const v = { name: 'Default', id: '9:1', type: 'COMPONENT', w: 400, h: 40, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: [filler, fixed, kid] };
  const a = derive({ name: 'Bar', id: '9:0', props: {}, variants: [v] }).anatomy;
  const e = Object.values(a).find((x) => x.component === 'Slot'), f = Object.values(a).find((x) => x.component === 'Well'), p = Object.values(a).find((x) => x.component === 'Pin');
  // covers derive: size-hug var-float
  ok('a hugging instance whose width is bound to a token says hug and no binding, its minimum by its token; a hugging and filling one no binding either; a fixed axis its token as its size, its filling one no binding',
    e && e.width === 'hug' && e.bound === undefined && e.minWidth === 'Min width' && f && f.height === 'fill' && f.bound === undefined
    && p && p.width === 'Pin width' && p.height === 'fill' && p.bound === undefined, [e, f, p]);
}


{
  // a placed instance's own styling equal to its component's root, at the instance's props, is the component's
  const button = { component: 'Button', props: { size: { type: 'enum', values: ['sm', 'lg'], figmaValues: ['Sm', 'Lg'], default: 'sm', figma: 'Size' } },
    anatomy: { root: { kind: 'container', radius: 'Corner/8', layout: { direction: 'row', gap: 8 } } }, variants: [{ when: { size: 'lg' }, set: { 'root.radius': 'Corner/12' } }] };
  const mains = (n) => (n === 'Button' ? button : null);
  const at = (w, own) => ownStyling({ root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', width: 'hug', with: w, ...own } }, mains).b;
  // covers derive: instance-overrides radius-uniform
  ok('an instance\'s own styling equal to its component\'s root at its props is left out, its size kept; at other props, or another value, it stays',
    at({ Size: 'Sm' }, { radius: 'Corner/8', layout: { direction: 'row', gap: 8 } }).radius === undefined && at({ Size: 'Sm' }, { radius: 'Corner/8' }).width === 'hug'
    && at({ Size: 'Lg' }, { radius: 'Corner/12' }).radius === undefined && at({ Size: 'Lg' }, { radius: 'Corner/8' }).radius === 'Corner/8'
    && at({ Size: 'Sm' }, { layout: { gap: 8, direction: 'row' } }).layout === undefined);
  { const padded = { ...button, anatomy: { root: { ...button.anatomy.root, layout: { direction: 'row', gap: 8, padding: { top: 0, end: 0, bottom: 0, start: 0 } } } } };
    const read = (l) => ownStyling({ root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: { Size: 'Sm' }, layout: l } }, (n) => (n === 'Button' ? padded : null)).b.layout;
    ok('a layout read with no padding is its component\'s with four zeros (a reading from code says none it finds none of); one padded otherwise stays',
      read({ direction: 'row', gap: 8 }) === undefined && read({ direction: 'row', gap: 8, padding: { top: 2, end: 0, bottom: 0, start: 0 } }) !== undefined); }
  { const tinted = { ...button, anatomy: { root: { ...button.anatomy.root, modes: { palette: 'blue' } } } };
    const t = (m) => ownStyling({ root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: { Size: 'Sm' }, modes: m } }, (n) => (n === 'Button' ? tinted : null)).b.modes;
    // covers derive: explicit-mode instance-overrides
    ok('an instance\'s modes equal to its component\'s own are the component\'s; another mode stays', t({ palette: 'blue' }) === undefined && t({ palette: 'red' }).palette === 'red'); }
  { const ring = { component: 'Ring', props: {}, anatomy: { root: { kind: 'container', minWidth: 69, minHeight: 40, whileEmpty: ['minWidth', 'minHeight'] } } };
    const r = (own) => ownStyling({ root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Ring', width: 20, ...own } }, (n) => (n === 'Ring' ? ring : null)).b;
    const a = r({ minWidth: 69, minHeight: 40, whileEmpty: ['minWidth', 'minHeight'] }), b = r({ minWidth: 80, minHeight: 40, whileEmpty: ['minWidth', 'minHeight'] });
    // covers derive: min-width instance-overrides
    ok('an instance\'s sizes kept only while empty, its component\'s own, go whole, the note with them; one of its own keeps its note',
      a.minWidth === undefined && a.whileEmpty === undefined && b.minWidth === 80 && JSON.stringify(b.whileEmpty) === '["minWidth"]'); }
}


{
  // the one spelling every reader writes: a stroke even on four sides is one weight
  const button = { component: 'Button', props: { size: { type: 'enum', values: ['sm', 'lg'], figmaValues: ['Sm', 'Lg'], default: 'sm', figma: 'Size' }, disabled: { type: 'boolean', default: false, figma: 'Disabled' }, label: { type: 'string', default: 'New', figma: 'Label' } }, anatomy: { root: { kind: 'container' } }, variants: [] };
  const mains = (n) => (n === 'Button' ? button : null);
  const nf = (e) => normalForm({ x: e }).x;
  // covers derive: stroke-weight stroke-per-side var-float
  ok('a stroke of one weight on every side is that weight, bound or not; one on some sides keeps its sides',
    JSON.stringify(nf({ border: { color: 'S/a', width: ['S/1', 'S/1', 'S/1', 'S/1'], sides: { top: 1, end: 1, bottom: 1, start: 1 } } }).border) === '{"color":"S/a","width":"S/1"}'
    && nf({ border: { color: 'S/a', sides: { top: 1, end: 1, bottom: 1, start: 1 } } }).border.width === 1
    && Array.isArray(nf({ border: { color: 'S/a', width: ['S/1', 0, 0, 0], sides: { top: 1, end: 0, bottom: 0, start: 0 } } }).border.width));
  // covers derive: stroke-per-side
  ok('a weight per side in plain numbers that only repeats the sides is the sides alone, as a stroke no variable weights',
    JSON.stringify(nf({ border: { color: 'S/a', width: [0, 0, 1, 0], sides: { top: 0, end: 0, bottom: 1, start: 0 } } }).border) === '{"color":"S/a","sides":{"top":0,"end":0,"bottom":1,"start":0}}'
    && Array.isArray(nf({ border: { color: 'S/a', width: [0, 0, 2, 0], sides: { top: 0, end: 0, bottom: 1, start: 0 } } }).border.width));
  ok('a stroke with a weight and no paint is no stroke', nf({ border: { width: 'S/4' } }).border === undefined);
  // (2026-12-10) a 0 by 0 part's corners draw nothing: its radius said on either side is dropped; with a stroke, a shadow or a size, kept
  ok('a radius on a part of no size with no stroke and no shadow is dropped; one with a stroke, a shadow or a size keeps it',
    nf({ kind: 'graphic', width: 0, height: 0, radius: 'None' }).radius === undefined && nf({ kind: 'graphic', width: 0, height: 0, radius: 4, border: { color: 'S/a', width: 1 } }).radius === 4
    && nf({ kind: 'graphic', width: 0, height: 0, radius: 4, shadow: 'E/1' }).radius === 4 && nf({ kind: 'graphic', width: 0, height: 4, radius: 4 }).radius === 4 && nf({ kind: 'graphic', width: 'fill', height: 0, radius: 4 }).radius === 4
    && nf({ kind: 'graphic', width: 0, height: 0, radius: 4, border: { width: 'S/4' } }).radius === undefined && normalForm({ x: { kind: 'graphic', width: 0, height: 0, radius: 4 } }, new Set(['x'])).x.radius === 4);
  { const { inOneSpelling } = await import('./official.mjs');
    const c = (set) => ({ anatomy: { root: { kind: 'container' }, dot: { kind: 'graphic', parent: 'root', width: 0, height: 0, radius: 'R/4' } }, variants: [{ when: { on: true }, set }] });
    ok('inOneSpelling: a 0 by 0 part keeps its corners where a variant sizes, strokes or shadows it; one no variant touches so loses them',
      inOneSpelling(c({ 'dot.width': 8, 'dot.height': 8 })).anatomy.dot.radius === 'R/4' && inOneSpelling(c({ 'dot.border': { color: 'C/x', width: 1 } })).anatomy.dot.radius === 'R/4'
      && inOneSpelling(c({ 'dot.opacity': 0.5 })).anatomy.dot.radius === undefined); }
  // the spelling settled before an instance is held to its component: a stroke recorded by its sides is its component's one weight
  const framed = { component: 'Frame', props: {}, anatomy: { root: { kind: 'container', border: { color: 'c', width: 1 } } }, variants: [] };
  const placed = normalForm({ f: { kind: 'instance', component: 'Frame', border: { color: 'c', sides: { top: 1, end: 1, bottom: 1, start: 1 } } } });
  // covers derive: instance-overrides stroke-weight
  ok('an instance\'s stroke said by its sides is its component\'s one weight once both are in the one spelling', ownStyling(placed, (n) => (n === 'Frame' ? framed : null)).f.border === undefined);
}

{
  // an icon from a set the library does not hold: its frame clipping its glyph is the icon's own
  const icon = () => ({ i: { kind: 'instance', component: 'Icon/house', width: 20, height: 20 }, 'i/v': { kind: 'graphic', parent: 'i', width: 16.67, height: 17.5, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/icon' } });
  const a = icon(); ownGlyph(a, 'i');
  const clipped = icon(); clipped.i.overflow = 'hidden'; ownGlyph(clipped, 'i');
  ok('an icon\'s frame clipping its glyph is the icon\'s own, left out', !('overflow' in clipped.i));
  ok('ownGlyph says where it folded a clip in, and leaves no mark on the part', ownGlyph(icon(), 'i') === false && (() => { const x = icon(); x.i.overflow = 'hidden'; return ownGlyph(x, 'i') === true && !('clipFolded' in x.i); })() && !('clipFolded' in clipped.i));
  { // an outside icon whose clip is folded in at some variants only (one size's icon clipping, the others not): said beside
    // asWalked, by the combinations it holds at (clipFolded), never on the part, so the contract rebuilds every variant
    const tree = (size, clips) => ({ name: `Size=${size}`, type: 'COMPONENT', layout: 'HORIZONTAL', children: [
      { name: 'I', type: 'INSTANCE', instanceOf: 'Icon/house', w: 20, h: 20, sizing: 'FIXED/FIXED', ...(clips && { clips: true }), children: [{ name: 'V', type: 'VECTOR', x: 2, y: 1, w: 16.67, h: 17.5, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/icon'] }] }] });
    const split = { name: 'Fab', props: { Size: ['Small', 'Medium', 'Large'] }, variants: [tree('Small', false), tree('Medium', true), tree('Large', false)] };
    const sc = derive(split, [], { mains: () => null }), all = { ...split, variants: ['Small', 'Medium', 'Large'].map((z) => tree(z, true)) }, ac = derive(all, [], { mains: () => null });
    const none = { ...split, variants: ['Small', 'Medium', 'Large'].map((z) => tree(z, false)) }, nc = derive(none, [], { mains: () => null });
    ok('an icon\'s clip folded in at one size is said beside asWalked at that size, on no part, and the contract rebuilds every variant',
      JSON.stringify(sc.clipFolded) === JSON.stringify({ i: [{ size: 'medium' }] }) && !JSON.stringify([sc.anatomy, sc.variants]).includes('clipFolded') && selfCheck(split, sc, [], { mains: () => null }).length === 0
      && JSON.stringify(ac.clipFolded) === JSON.stringify({ i: [{}] }) && !('clipFolded' in nc), JSON.stringify([sc.clipFolded, ac.clipFolded, nc.clipFolded]));
  }
  const fixed = icon(); fixed['i/v'].constraints = { horizontal: 'min', vertical: 'min' }; ownGlyph(fixed, 'i');
  { const wrap = derive({ name: 'Wrap', props: {}, variants: [{ name: 'Wrap', type: 'COMPONENT', layout: 'HORIZONTAL', children: [
      { name: 'I', type: 'INSTANCE', instanceOf: 'Icon/house', w: 20, h: 20, sizing: 'FIXED/FIXED', children: [{ name: 'V', type: 'VECTOR', x: 2, y: 1, w: 16.67, h: 17.5, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/icon'] }] }] }] }, [], { mains: () => null }).anatomy;
    // (2026-11-27, review: the snapshot records the glyph's box, and the icon is drawn open, layers.mjs openForeign: its
    // box, its scale and its point in the icon are said, a share of the icon)
    // covers derive: constraint-scale position-xy
    ok('through derive, an outside icon\'s scaled glyph keeps its box, its scale and its point in the icon', !!wrap['i/v'] && wrap['i/v'].width === 16.67 && wrap['i/v'].height === 17.5 && wrap['i/v'].constraints.horizontal === 'scale' && JSON.stringify(wrap['i/v'].absolute) === '{"x":2,"y":1}'); }
  { // a scale both ways inside an instance (one library's card state layer, another's spinner): its component's where its part
    // there is constrained alike, left out; one its component constrains otherwise, or with no component to hold it to, kept
    const layer = (c) => ({ name: 'Layer', type: 'FRAME', x: 0, y: 0, w: 360, h: 80, sizing: 'FIXED/FIXED', layout: 'VERTICAL', constraints: c, fills: ['C/layer'] });
    const dot = { name: 'Dot', type: 'ELLIPSE', x: 4, y: 4, w: 8, h: 8, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/dot'] };
    const main = (c) => derive({ name: 'Card state', props: {}, variants: [{ name: 'Card state', type: 'COMPONENT', w: 360, h: 80, children: [layer(c), dot] }] });
    const card = (mains) => derive({ name: 'Card', props: {}, variants: [{ name: 'Card', type: 'COMPONENT', layout: 'HORIZONTAL', children: [
      { name: 'State', type: 'INSTANCE', instanceOf: 'Card state', w: 360, h: 80, sizing: 'FIXED/FIXED', children: [layer('SCALE/SCALE'), { ...dot, fills: ['C/other'] }] }] }] }, ['Card state'], mains ? { mains } : {}).anatomy;
    const alike = card((n) => (n === 'Card state' ? main('SCALE/SCALE') : null)), other = card((n) => (n === 'Card state' ? main('MIN/MIN') : null)), none = card(null);
    // covers derive: constraint-scale instance-overrides
    ok('inside an instance, a scale both ways equal to its component\'s part is the component\'s, left out (figma-fact: no-nested-position-override); one the component constrains otherwise, or with no component held, is kept',
      !!alike['state/dot'] && alike['state/dot'].constraints === undefined && (!alike['state/layer'] || alike['state/layer'].constraints === undefined)
      && !!other['state/layer'] && !!other['state/layer'].constraints && !!none['state/layer'] && !!none['state/layer'].constraints); }
  { // two deep (a library's slider: a track stop's dot, recoloured by the track, inside the track placed in the slider): the
    // track's own contract has the dot's scale left out at the stop's turn, so the slider's walk of it, constrained alike,
    // is the track's, not an override
    const dot = (fill) => ({ name: 'Dot', type: 'ELLIPSE', x: 0, y: 0, w: 4, h: 4, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: [fill] });
    const specs = { Stop: { name: 'Stop', props: {}, variants: [{ name: 'Stop', type: 'COMPONENT', w: 4, h: 4, children: [dot('C/a')] }] },
      Track: { name: 'Track', props: {}, variants: [{ name: 'Track', type: 'COMPONENT', layout: 'HORIZONTAL', children: [{ name: 'Stop', type: 'INSTANCE', instanceOf: 'Stop', w: 4, h: 4, sizing: 'FIXED/FIXED', children: [dot('C/b')] }] }] } };
    // (each component's contract as stored, itself derived against the others, as a reading's placed components are)
    const known = ['Stop', 'Track'], mains = mainsFrom(specs, known, () => ({ mains: mainsFrom(specs, known) }));
    const slider = derive({ name: 'Slider', props: {}, variants: [{ name: 'Slider', type: 'COMPONENT', layout: 'HORIZONTAL', children: [{ name: 'Track', type: 'INSTANCE', instanceOf: 'Track', children: [
      { name: 'Stop', type: 'INSTANCE', instanceOf: 'Stop', w: 4, h: 4, sizing: 'FIXED/FIXED', children: [dot('C/b')] }] }] }] }, known, { mains }).anatomy;
    // covers derive: constraint-scale nested-instance
    ok('a layer two instances deep, constrained as its own component constrains it, is the outer component\'s and left out',
      mains('Track').anatomy['stop/dot'] && mains('Track').anatomy['stop/dot'].constraints === undefined && !slider['track/stop/dot']); }
  { // a part swapped to another component (its key not the main's) is not the main's part: its constraints, even equal, are kept
    const holder = { contract: 1, component: 'Holder', props: {}, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon', key: 'k1', position: 'absolute', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } } }, variants: [] };
    const x = { root: { kind: 'container' }, h: { kind: 'instance', parent: 'root', component: 'Holder' }, 'h/i': { kind: 'instance', parent: 'h', component: 'Icon', key: 'k2', constraints: { horizontal: 'scale', vertical: 'scale' } } };
    ownInsides(x, (n) => (n === 'Holder' ? holder : null), { partial: true });
    ok('a part swapped to another component keeps its constraints, though equal to the part it replaced', !!x['h/i'] && !!x['h/i'].constraints); }
  const by = byComponentName([{ component: 'Button' }, { component: 'button' }, { component: 'Chip' }]);
  ok('a component is found by its name in any case; a name two components share finds none', by('CHIP').component === 'Chip' && by('Button') === null);
  // (report 828e6fd0) one key two components hold is no one component's, in whatever order they are listed: the one its
  // name and key both say, else none, and derive says which two on the instance
  { const c = (n) => ({ component: n, figma: { key: 'k1' } }), sp = (n, w) => ({ name: n, id: `1:${w}`, key: 'k1', props: {}, variants: [{ name: n, type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'FIXED/FIXED', w, h: 8, children: [] }] });
    const orders = [['A', 'B'], ['B', 'A']], specs = { A: sp('A', 8), B: sp('B', 9) }, asked = (f) => ['X', 'A', 'B'].map((n) => (f(n, 'k1') || {}).component || null).join();
    const host = (of) => ({ name: 'Host', id: '2:1', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', children: [{ name: 'Part', type: 'INSTANCE', instanceOf: of, instanceOfKey: 'k1', w: 8, h: 8, sizing: 'FIXED/FIXED' }] }] });
    const byContract = orders.map((o) => asked(byComponentName(o.map(c)))), mainsOf = (o) => mainsFrom(Object.fromEntries(o.map((n) => [n, specs[n]]))), bySpec = orders.map((o) => asked(mainsOf(o)));
    ok('a key two components hold finds the one its name says too, else none, whatever the order, by contracts and by specs alike', [...byContract, ...bySpec].every((x) => x === ',A,B'), JSON.stringify([byContract, bySpec]));
    const gaps = (of) => orders.map((o) => ((derive(host(of), ['A', 'B'], { mains: mainsOf(o) }).unstated || {}).gaps || []).filter((g) => g.kind === 'key-twice'));
    const [x, y] = gaps('X');
    ok('…and an instance of neither name is a gap naming both, the same in either order; one its name settles is none', x.length === 1 && x[0].at === 'part (X#k1)' && /A and B/.test(x[0].why) && JSON.stringify(x) === JSON.stringify(y) && gaps('A').every((g) => !g.length), JSON.stringify([x, y, gaps('A')]));
    ok('…a file that holds one of the two alone resolves its own, in either order', orders.every((o) => mainsOf(o).prefer((n) => n === 'B')('X', 'k1').component === 'B')); }
  // a swap names its target by its own name or by its main's folder: the instance placed there says which
  const ib = { component: 'Icon button', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['content/icon'] } }, anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/icon': { kind: 'instance', parent: 'content', component: 'Icon/plus' } }, variants: [] };
  const placedIb = (inner) => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Icon button', with: { Icon: 'x' } }, 'b/content': { kind: 'container', parent: 'b' }, 'b/content/icon': { kind: 'instance', parent: 'b/content', component: inner } }; ownInsides(x, (n) => (n === 'Icon button' ? ib : null)); return Object.keys(x).length; };
  // covers derive: instance-swap
  ok('an instance swapped to x is its component as placed, whether x is named whole or in its folder; another icon is kept', placedIb('x') === 2 && placedIb('Icon/x') === 2 && placedIb('y') === 4);
  // keyed (each instance carries its key): the swap's icon is the placed one's, never the main's default icon's key
  const ibK = structuredClone(ib); ibK.anatomy['content/icon'].key = 'plus';
  const keyed = () => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Icon button', with: { Icon: 'x' } }, 'b/content': { kind: 'container', parent: 'b' }, 'b/content/icon': { kind: 'instance', parent: 'b/content', component: 'x', key: 'xk' } }; ownInsides(x, (n) => (n === 'Icon button' ? ibK : null)); return Object.keys(x).length; };
  // covers derive: instance-swap
  ok('a keyed instance swapped to x is its component as placed (the default icon\'s key is not carried to x)', keyed() === 2);
  // a reading from code holds no key: an unswapped icon equal to the keyed main's is still the main's own
  const unkeyed = () => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Icon button' }, 'b/content': { kind: 'container', parent: 'b' }, 'b/content/icon': { kind: 'instance', parent: 'b/content', component: 'Icon/plus' } }; ownInsides(x, (n) => (n === 'Icon button' ? ibK : null)); return Object.keys(x).length; };
  ok('an instance\'s key is no look: a reading without one folds into its keyed component', unkeyed() === 2);
  const otherKey = () => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Icon button' }, 'b/content': { kind: 'container', parent: 'b' }, 'b/content/icon': { kind: 'instance', parent: 'b/content', component: 'Icon/plus', key: 'another' } }; ownInsides(x, (n) => (n === 'Icon button' ? ibK : null)); return Object.keys(x).length; };
  ok('a nested instance of the same name but another key is an override, kept', otherKey() === 4);
  // a reading marks an icon the placed component draws as a glyph naming it (data-icon), not yet its instance: held to
  // that instance, it is the component's own (a library's Toggletip's Information, kept in every field's label before)
  { const tip = { component: 'Toggletip', props: {}, anatomy: { root: { kind: 'container' }, information: { kind: 'instance', parent: 'root', component: 'Information', key: 'ik', width: 16, height: 16, order: 0 }, 'information/vector': { kind: 'graphic', parent: 'information', background: 'Icon/secondary', order: 0 } }, variants: [] };
    const read = (g, reading = true) => { const x = { root: { kind: 'container' }, t: { kind: 'instance', parent: 'root', component: 'Toggletip' }, 't/information': { kind: 'graphic', parent: 't', order: 0, width: 16, height: 16, ...g } }; ownInsides(x, (n) => (n === 'Toggletip' ? tip : null), { partial: true, reading }); return !!x['t/information']; };
    ok('a reading\'s glyph naming the icon its placed component draws there is that instance, its own: not kept', !read({ asset: 'Information', background: 'Icon/secondary' }) && !read({ asset: 'Information', iconSize: 16 }));
    ok('a glyph naming another icon, coloured otherwise, or not a reading\'s, stays kept', read({ asset: 'Warning' }) && read({ asset: 'Information', background: 'Icon/disabled' }) && read({ asset: 'Information' }, false) && read({ asset: 'Information', iconSize: 20, width: 20, height: 20 }));
    // (and one under a key the design renamed it to, matched by its place: 2026-12-03, a pager's icon renamed arrow-right,
    // which the design keeps by its name, read unmatched and kept with the colour its Icon button gives it)
    const renamed = (g, reading = true) => { const x = { root: { kind: 'container' }, t: { kind: 'instance', parent: 'root', component: 'Toggletip' }, 't/info': { kind: 'graphic', parent: 't', order: 0, width: 16, height: 16, ...g } }; ownInsides(x, (n) => (n === 'Toggletip' ? tip : null), { partial: true, reading }); return !!x['t/info']; };
    ok('a reading\'s glyph renamed in the instance is held to the icon at its place: its own, not kept; another icon or colour there stays',
      !renamed({ asset: 'Information', background: 'Icon/secondary' }) && renamed({ asset: 'Warning', background: 'Icon/secondary' }) && renamed({ asset: 'Information', background: 'Icon/disabled' }) && renamed({ asset: 'Information', background: 'Icon/secondary' }, false)); }
  // a swap to a component this library holds draws that component's insides: a colour is held to its, not the default's
  const iconC = (name, bg) => ({ component: name, props: {}, anatomy: { root: { kind: 'container' }, v: { kind: 'graphic', parent: 'root', background: bg } }, variants: [] });
  const swapBy = { Button: { component: 'Button', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['i'] } }, anatomy: { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon/check' }, 'i/v': { kind: 'graphic', parent: 'i', background: 'Text/strong' } }, variants: [] }, 'Icon/alert': iconC('Icon/alert', 'Status/danger'), 'Icon/check': iconC('Icon/check', 'Text/strong') };
  const toAlert = (bg) => { const x = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Button', with: { Icon: 'alert' } }, 'b/i': { kind: 'instance', parent: 'b', component: 'Icon/alert' }, 'b/i/v': { kind: 'graphic', parent: 'b/i', background: bg } }; ownInsides(x, (n) => swapBy[n] || null); return Object.keys(x).length; };
  // covers derive: instance-swap instance-overrides
  ok('a swapped icon\'s colour equal to the default icon\'s but not its own is an override, kept; its own colour goes', toAlert('Text/strong') === 4 && toAlert('Status/danger') === 2);
  ok('a glyph scaled to its icon keeps its box and scale (the icon is drawn open); one placed by fixed constraints keeps its box too',
    a['i/v'].width === 16.67 && a['i/v'].constraints.horizontal === 'scale' && a['i/v'].background === 'C/icon' && fixed['i/v'].width === 16.67);
}

{
  // a layer read inside a placed instance at its component's look but for the place and constraints the component gives it
  // (a library's Checkbox icon: its box at 1, 1, scaled, read from code with neither) is the component's: an instance
  // cannot override them (figma-fact: no-nested-position-override), so they are no override in a reading; a fill is
  const main = { component: 'Icon', props: {}, anatomy: { root: { kind: 'container' }, box: { kind: 'container', parent: 'root', width: 16, height: 16 },
    'box/check': { kind: 'container', parent: 'box', width: 14, height: 14, absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' }, background: 'C/a' } }, variants: [] };
  const read = (bg) => ({ root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Icon' }, 'i/box': { kind: 'container', parent: 'i', width: 16, height: 16 }, 'i/box/check': { kind: 'container', parent: 'i/box', width: 14, height: 14, background: bg } });
  const m = (x) => (x === 'Icon' ? main : null);
  const same = read('C/a'), other = read('C/b'), design = read('C/a');
  ownInsides(same, m, { partial: true, reading: true }); ownInsides(other, m, { partial: true, reading: true }); ownInsides(design, m, { partial: true });
  ok('in a reading, a layer inside an instance that differs from its component\'s only in place and constraints is the component\'s; one of another fill is kept',
    !same['i/box'] && !same['i/box/check'] && other['i/box/check'].background === 'C/b' && !!other['i/box']);
  // in a design, its component's part is held to what the walk records inside an instance (flatten's place): no point,
  // and constraints only scaled both ways, which the walk keeps (a design without them, as `design` above, differs). A
  // library's Icon's 14x14 box at 1, 1 was kept as the design's own, its glyph cut, so code drew a mark with no insides
  const walked = read('C/a'); walked['i/box/check'].constraints = { horizontal: 'scale', vertical: 'scale' };
  const unscaled = JSON.parse(JSON.stringify(main)); delete unscaled.anatomy['box/check'].constraints;
  const boxed = read('C/a'); ownInsides(walked, m, { partial: true }); ownInsides(boxed, (x) => (x === 'Icon' ? unscaled : null), { partial: true });
  // one placed out of an auto layout's flow keeps its point in the walk: a design stating another point there is kept
  const outMain = JSON.parse(JSON.stringify(main)); outMain.anatomy['box/check'].position = 'absolute';
  const out = (at) => { const x = read('C/a'); Object.assign(x['i/box/check'], { position: 'absolute', absolute: at, constraints: { horizontal: 'scale', vertical: 'scale' } }); ownInsides(x, (n) => (n === 'Icon' ? outMain : null), { partial: true }); return !!x['i/box/check']; };
  ok('in a design, a layer inside an instance at its component\'s look as the walk records it there is the component\'s; one without the scale it keeps, or out of the flow at another point, is kept',
    !!design['i/box/check'] && !walked['i/box/check'] && !walked['i/box'] && !boxed['i/box/check'] && out({ x: 3, y: 3 }) && !out({ x: 1, y: 1 }));
  // and one absolutely positioned in a frame with no auto layout (no position said, element's): the walk keeps its point
  // there, so a design stating one is held to the component's whole
  const stale = (at) => { const x = read('C/a'); Object.assign(x['i/box/check'], { absolute: at, constraints: { horizontal: 'scale', vertical: 'scale' } }); ownInsides(x, m, { partial: true }); return !!x['i/box/check']; };
  // one out of the flow at no point the walk records (no x) keeps no constraints there but a scale both ways
  const pointless = JSON.parse(JSON.stringify(main)); Object.assign(pointless.anatomy['box/check'], { position: 'absolute', constraints: { horizontal: 'stretch', vertical: 'stretch' } }); delete pointless.anatomy['box/check'].absolute;
  const noPoint = read('C/a'); noPoint['i/box/check'].position = 'absolute'; ownInsides(noPoint, (n) => (n === 'Icon' ? pointless : null), { partial: true });
  ok('in a design, a layer inside an instance stating a point is held to its component\'s point: another kept, its own cut; one out of the flow at no point is held without constraints',
    stale({ x: 3, y: 3 }) && !stale({ x: 1, y: 1 }) && !noPoint['i/box/check']);
  // one the reading places elsewhere than its component does is a difference the reading states, kept; at the component's
  // own place, the component's
  const moved = read('C/a'), atOwn = read('C/a');
  moved['i/box/check'] = { ...moved['i/box/check'], absolute: { x: 3, y: 3 } };
  atOwn['i/box/check'] = { ...atOwn['i/box/check'], absolute: { x: 1, y: 1 }, constraints: { horizontal: 'scale', vertical: 'scale' } };
  ownInsides(moved, m, { partial: true, reading: true }); ownInsides(atOwn, m, { partial: true, reading: true });
  ok('in a reading, a part placed elsewhere than its component places it is kept; at its component\'s place it is the component\'s',
    !!moved['i/box/check'] && moved['i/box/check'].absolute.x === 3 && !atOwn['i/box/check']);
}

{
  // a reading of a placed instance's insides as its component draws them, in what a browser adds to them: the mark that a
  // box's children meet (from-code's `overlap`, stackLikeDesign's), the far edges it measures of a scaled part, a
  // vector's paths the walk records inside no instance, and a size Chrome serves at six significant digits
  // (browser-fact:number-serialised-six-significant-digits): the component's, cut. A colour of its own stays (2026-12-19:
  // a select's status icon, read back whole at a state whose design lists it alone)
  const main = { component: 'S', props: {}, anatomy: { root: { kind: 'container' }, wrap: { kind: 'container', parent: 'root', width: 16, height: 16, layout: { direction: 'column' } }, 'wrap/glyph': { kind: 'container', parent: 'wrap', width: 16, height: 16, position: 'absolute', absolute: { x: 0, y: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } }, 'wrap/glyph/vector': { kind: 'graphic', parent: 'wrap/glyph', width: 14.000008, height: 13.500008, background: 'C/yellow' } }, variants: [] };
  const m = (x) => (x === 'S' ? main : null);
  const read = (bg) => ({ root: { kind: 'container' }, s: { kind: 'instance', parent: 'root', component: 'S' }, 's/wrap': { kind: 'container', parent: 's', width: 16, height: 16, layout: { direction: 'column' }, overlap: true }, 's/wrap/glyph': { kind: 'container', parent: 's/wrap', width: 16, height: 16, position: 'absolute', absolute: { x: 0, y: 0, end: 0, bottom: 0 }, constraints: { horizontal: 'scale', vertical: 'scale' } }, 's/wrap/glyph/vector': { kind: 'graphic', parent: 's/wrap/glyph', width: 14, height: 13.5, background: bg, paths: [{ data: 'M 0 0 L 14 0 L 7 13.5 Z' }] } });
  const same = read('C/yellow'), other = read('C/orange');
  ownInsides(same, m, { partial: true, reading: true }); ownInsides(other, m, { partial: true, reading: true });
  ok('in a reading, a placed instance\'s insides as its component draws them, a browser\'s marks, far edges, paths and digits aside, are the component\'s; a colour of its own is kept',
    !Object.keys(same).some((k) => k.startsWith('s/')) && other['s/wrap/glyph/vector'].background === 'C/orange', JSON.stringify(Object.keys(same)));
}

{
  // an icon coloured on its instance (code's way) at the colour its component gives the glyph inside (Figma's way) is the
  // component's; a colour the component does not give is the instance's own. In an instance the design keeps whole it
  // stays: the design keeps the glyph's colour there too (a library's select chevron: Icon/icon-primary, read back as none)
  const main = { component: 'IB', props: {}, anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root' }, 'content/icon': { kind: 'instance', parent: 'content', component: 'Icon/x', width: 20, height: 20 }, 'content/icon/icon': { kind: 'graphic', parent: 'content/icon', background: 'C/strong' } }, variants: [] };
  const read = (bg, kind = 'graphic') => ({ root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'IB' }, 'b/content': { kind: 'container', parent: 'b', background: 'C/own' }, 'b/content/icon': { kind, parent: 'b/content', width: 20, height: 20, ...(kind === 'instance' && { component: 'Icon/x' }), background: bg } });
  const m = (x) => (x === 'IB' ? main : null);
  const same = read('C/strong'), other = read('C/danger'), whole = read('C/strong', 'instance');
  ownInsides(same, m, { partial: true, reading: true }); ownInsides(other, m, { partial: true, reading: true }); ownInsides(whole, m, { partial: true, whole: new Set(['b']), reading: true });
  const design = read('C/strong'); ownInsides(design, m, { partial: true });
  // kept whole, but the design states no colour for that icon nor its glyph (a library's Status notification's Warning--filled
  // in a slider's error state): the reading's colour at the component's own is the component's there too
  const unstated = read('C/strong', 'instance'), stated = read('C/strong', 'instance');
  ownInsides(unstated, m, { partial: true, whole: new Set(['b']), coloured: new Set(['b/content']), reading: true });
  ownInsides(stated, m, { partial: true, whole: new Set(['b']), coloured: new Set(['b/content/icon/icon']), reading: true });
  ok('in an instance kept whole, a reading keeps the icon\'s colour only where the design states one for the icon or its glyph',
    unstated['b/content/icon'].background === undefined && stated['b/content/icon'].background === 'C/strong');
  ok('in a reading, an icon at its component\'s glyph colour is the component\'s; another colour, or a design\'s, is kept',
    same['b/content/icon'] && same['b/content/icon'].background === undefined && other['b/content/icon'].background === 'C/danger' && design['b/content/icon'].background === 'C/strong');
  ok('in an instance the design keeps whole, a reading keeps the icon\'s colour, as the design keeps its glyph\'s',
    whole['b/content/icon'].background === 'C/strong');
}

{ // a placed layer is held to its component's part field by field, whatever order a reading writes a stroke's fields in: a
  // dashed underline code draws as its component does, read as color, width, dash, is that component's (strokeForm leaves
  // the part's as color, dash, width), never an override the design does not state
  const main = { component: 'Def', props: {}, anatomy: { root: { kind: 'container' }, underline: { kind: 'graphic', parent: 'root', width: 'fill', height: 0, border: { color: 'C/line', align: 'center', dash: [1, 1], cap: 'square', width: 1 }, order: 0 } } };
  const read = (border) => ({ root: { kind: 'container' }, d: { kind: 'instance', parent: 'root', component: 'Def' }, 'd/underline': { kind: 'graphic', parent: 'd', order: 0, border, width: 'fill', height: 0 } });
  const same = read({ color: 'C/line', width: 1, dash: 'dashed' }), other = read({ color: 'C/other', width: 1, dash: 'dashed' });
  for (const a of [same, other]) ownInsides(a, (x) => (x === 'Def' ? main : null), { partial: true, reading: true });
  ok('a reading\'s placed layer equal to its component\'s part in another key order is that component\'s; another colour is kept',
    !('d/underline' in same) && other['d/underline'] && other['d/underline'].border.color === 'C/other');
}
{ // a colour style is Figma's alone: a reading from code holds none, so a placed part its component paints with one (a
  // track's fill, a stop's dot) is that component's where its colour is, and kept where its colour differs; the design's
  // own cut still holds the style
  const main = { component: 'Track', props: {}, anatomy: { root: { kind: 'container' }, track: { kind: 'graphic', parent: 'root', width: 'fill', height: 'fill', background: 'C/track', fillStyle: 'S/track', order: 0 } } };
  const m = (x) => (x === 'Track' ? main : null);
  const read = (bg, style) => ({ root: { kind: 'container' }, t: { kind: 'instance', parent: 'root', component: 'Track' }, 't/track': { kind: 'graphic', parent: 't', order: 0, background: bg, ...(style && { fillStyle: style }), width: 'fill', height: 'fill' } });
  const same = read('C/track'), other = read('C/other'), design = read('C/track');
  ownInsides(same, m, { partial: true, reading: true }); ownInsides(other, m, { partial: true, reading: true }); ownInsides(design, m, { partial: true });
  ok('a reading\'s placed part at its component\'s colour is that component\'s, whatever colour style the component names; another colour, or the design\'s cut, keeps it',
    !('t/track' in same) && other['t/track'] && 't/track' in design);
  // and a text that grows to its words, whose vertical alignment shows nowhere and no CSS writes: a reading saying none
  // there is its component's; one of a fixed height keeps its alignment, a difference
  const btn = (h) => ({ component: 'Btn', props: {}, anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', content: 'Go', color: 'C/t', width: 'hug', height: h, autoResize: h === 'hug' ? 'width_and_height' : 'none', verticalAlign: 'center', order: 0 } } });
  const said = (h) => ({ root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'Btn' }, 'b/label': { kind: 'text', parent: 'b', order: 0, content: 'Go', color: 'C/t', width: 'hug', height: h, autoResize: h === 'hug' ? 'width_and_height' : 'none' } });
  const grows = said('hug'), fixed = said(20);
  ownInsides(grows, () => btn('hug'), { partial: true, reading: true }); ownInsides(fixed, () => btn(20), { partial: true, reading: true });
  ok('a reading\'s placed text that grows to its words, saying no vertical alignment, is its component\'s; one of a fixed height is kept',
    !('b/label' in grows) && 'b/label' in fixed);
  // and whether a nested instance is exposed, the Figma component's API no reading holds: a reading's icon at its
  // component's own is that component's, with the layers above it that held it
  const ib = { component: 'IconBtn', props: {}, anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root', order: 0 }, 'content/close': { kind: 'instance', parent: 'content', component: 'Close', exposed: true, width: 16, height: 16, order: 0 } } };
  const held = { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', component: 'IconBtn' }, 'b/content': { kind: 'container', parent: 'b', order: 0 }, 'b/content/close': { kind: 'instance', parent: 'b/content', component: 'Close', width: 16, height: 16, order: 0 } };
  ownInsides(held, (x) => (x === 'IconBtn' ? ib : null), { partial: true, reading: true });
  ok('a reading\'s placed instance at its component\'s own, saying nothing of exposed, is that component\'s, and so is the box that held it',
    !('b/content/close' in held) && !('b/content' in held));
  // and which child paints on top (a layout's firstOnTop), which a reading says only after it cuts, from the design: a box
  // at its component's own layout is its component's; one laid out otherwise is kept
  const item = { component: 'Item', props: {}, anatomy: { root: { kind: 'container' }, content: { kind: 'container', parent: 'root', layout: { direction: 'row', gap: 8, firstOnTop: true }, order: 0 } } };
  const lay = (gap) => ({ root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Item' }, 'i/content': { kind: 'container', parent: 'i', layout: { direction: 'row', gap }, order: 0 } });
  const sameLay = lay(8), otherLay = lay(4);
  for (const a of [sameLay, otherLay]) ownInsides(a, (x) => (x === 'Item' ? item : null), { partial: true, reading: true });
  ok('a reading\'s placed box at its component\'s layout, saying nothing of which child paints on top, is that component\'s; another gap is kept',
    !('i/content' in sameLay) && 'i/content' in otherLay);
  // where the children can overlap (a gap below 0, an avatar group), the code says which paints on top (to-code's
  // z-index) and a reading that says the other order is a difference: kept
  const pile = { ...item, anatomy: { ...item.anatomy, content: { ...item.anatomy.content, layout: { direction: 'row', gap: -8, firstOnTop: true } } } };
  const pileLay = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Item' }, 'i/content': { kind: 'container', parent: 'i', layout: { direction: 'row', gap: -8 }, order: 0 } };
  ownInsides(pileLay, (x) => (x === 'Item' ? pile : null), { partial: true, reading: true });
  ok('a reading\'s overlapping group stacked the other way than its component\'s is kept as the difference it is', 'i/content' in pileLay);
  // (and where only a variant of the component makes them overlap, by a dotted gap or a child placed absolutely)
  for (const v of [{ when: { tight: true }, set: { 'content.layout.gap': -8 } }, { when: { tight: true }, add: { 'content/badge': { kind: 'graphic', parent: 'content', position: 'absolute' } } }]) {
    const sometimes = { ...item, variants: [v] };
    const lay8 = lay(8);
    ownInsides(lay8, (x) => (x === 'Item' ? sometimes : null), { partial: true, reading: true });
    ok(`a group only a variant makes overlap (${Object.keys(v.set || v.add)[0]}) keeps its stacking compared`, 'i/content' in lay8);
  }
}

{ // a mirrored layer stands where its box does (the snapshot's visual), not at its matrix's origin: CSS's left and code's box
  const box = { name: 'Box', id: '9:1', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 64, h: 64, children: [
    { name: 'Art', type: 'FRAME', w: 176, h: 176, x: 64, y: -56, visual: { x: -112, y: -56, w: 176, h: 176 }, flip: 'x', absolute: true, constraints: 'MAX/MIN' }] }] };
  const a = derive(box).anatomy.art;
  // covers derive: flip position-xy constraint-max
  ok('a mirrored layer is flip x at its box\'s near edge, its far offset from there', a && a.flip === 'x' && a.absolute.x === -112 && a.absolute.end === 0);
  const up = JSON.parse(JSON.stringify(box)); Object.assign(up.variants[0].children[0], { flip: 'y', x: 0, y: 120, visual: undefined, constraints: 'MIN/MIN' });
  const b = derive(up).anatomy.art;
  // covers derive: flip
  ok('a vertical mirror, which the snapshot gives no visual box, stands at its far edge less its height', b && b.flip === 'y' && b.absolute.y === -56); }
{ // a layer's variable modes are keyed as the token build writes them: a theme under `theme`, another axis under its
  // first collection's name, one the tokens do not hold under its own; a variant that sets another mode sets it
  const MODES = require('../tokens/modes.cjs');
  ok('a layer\'s modes are written under their attributes, and two layers\' are the same in any order, none and empty alike',
    JSON.stringify(MODES.attributesOf({ theme: 'dark', density: 'compact' })) === '{"data-theme":"dark","data-density":"compact"}' && JSON.stringify(MODES.attributesOf(undefined)) === '{}'
    && MODES.sameModes({ a: '1', b: '2' }, { b: '2', a: '1' }) && MODES.sameModes(undefined, {}) && !MODES.sameModes({ a: '1' }, { a: '2' }));
  const axes = MODES.axesOfTokens({ collections: { '2. Primitives - Colour': { modes: ['Light', 'Dark'] }, '3. Semantic': { modes: ['Light', 'Dark'] }, '5. Responsive type': { modes: ['Desktop', 'Mobile'] } } });
  const v = (bp, mode) => ({ name: `Breakpoint=${bp}`, type: 'COMPONENT', w: 64, h: 64, modes: { '5. Responsive type': mode }, children: [
    { name: 'Card', type: 'FRAME', w: 64, h: 64, modes: { '3. Semantic': 'Dark', 'Density': 'Compact' } }] });
  const spec = { name: 'Box', id: '9:2', props: { Breakpoint: ['md', 'sm'] }, variants: [v('md', 'Desktop'), v('sm', 'Mobile')] };
  const k = derive(spec, [], { modeAxes: axes });
  // covers derive: explicit-mode variant
  ok('a mode is keyed by its axis\'s attribute, a variant\'s own mode set by the variant',
    k.anatomy.root.modes['5-responsive-type'] === 'desktop' && k.anatomy.card.modes.theme === 'dark' && k.anatomy.card.modes.density === 'compact'
    && k.variants.some((x) => x.when.breakpoint === 'sm' && x.set['root.modes']['5-responsive-type'] === 'mobile'));
  ok('the contract it keys holds every variant\'s modes', selfCheck(spec, k, [], { modeAxes: axes }).length === 0); }
{ // a part a layer removes takes its parts with it: a later layer adding it back brings back only what it adds (a
  // helper hidden, then its margin put back for a warning, without the warning's words)
  const c = { contract: 1, component: 'Field', props: { help: { type: 'boolean', default: true }, state: { type: 'enum', values: ['rest', 'warning'], default: 'rest' } },
    anatomy: { root: { kind: 'container' }, margin: { kind: 'container', parent: 'root' } },
    variants: [{ when: { state: 'warning' }, add: { words: { kind: 'text', parent: 'margin' } } }, { when: { help: false }, remove: ['margin'] },
      { when: { help: false, state: 'warning' }, add: { margin: { kind: 'container', parent: 'root' } } }] };
  const e = expand(c, { help: false, state: 'warning' });
  ok('a part put back comes back without the parts its removal took', 'margin' in e && !('words' in e)); }
{ // two Figma props that camel-case alike (a boolean `title` beside its text `↳ ✏️ title`) stay two props
  const twin = { name: 'Header', id: '9:4', props: { title: 'BOOLEAN', '↳ ✏️ title': 'TEXT' }, links: { title: { kind: 'visible', layers: ['Title'] }, '↳ ✏️ title': { kind: 'characters', layers: ['Title'] } },
    variants: [{ name: 'Default', type: 'COMPONENT', w: 10, h: 10, children: [{ name: 'Title', type: 'TEXT', text: 'Hi', w: 5, h: 5 }] }] };
  const c = derive(twin);
  // covers derive: boolean-visibility text-prop
  ok('a boolean and a text named alike are two props, the text keeping the name', c.props.title && c.props.title.type === 'string' && c.props.showTitle && c.props.showTitle.type === 'boolean'); }
{ // a part one layer adds under a parent an earlier layer removed is not drawn, and a later layer putting the parent
  // back does not bring it with it (a keyboard's emoji glyph, landscape, inside a row the alphanumeric layout drops)
  const c = { contract: 1, component: 'Keys', props: { config: { type: 'enum', values: ['base', 'alpha'], default: 'base' }, style: { type: 'enum', values: ['portrait', 'landscape'], default: 'portrait' } },
    anatomy: { root: { kind: 'container' }, row: { kind: 'container', parent: 'root' } },
    variants: [{ when: { config: 'alpha' }, remove: ['row'] }, { when: { style: 'landscape' }, add: { glyph: { kind: 'graphic', parent: 'row' } } },
      { when: { config: 'alpha', style: 'landscape' }, add: { row: { kind: 'container', parent: 'root' } } }] };
  const e = expand(c, { config: 'alpha', style: 'landscape' });
  ok('a part added while its parent was gone stays gone when the parent comes back', 'row' in e && !('glyph' in e)); }
{ // options that kebab alike (a slider's -50 and +50) stay two values, their signs spelled
  const L = await import('./layers.mjs');
  ok('-50, 0 and +50 are three values', JSON.stringify(L.valueIds(['-50', '0', '+50'])) === '["minus-50","0","plus-50"]');
  ok('options that differ only by case still differ', JSON.stringify(L.valueIds(['a', 'A'])) === '["a","a-2"]'); }
{ // a layer name may hold a line separator (U+2028, pasted from text): its id is made all the same
  const sep = { name: 'Box', id: '9:3', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 10, h: 10, children: [{ name: 'Replace\u2028with an image', type: 'TEXT', text: 'x', w: 5, h: 5 }] }] };
  ok('a name with a line separator derives, its id camel-cased across it', Object.keys(derive(sep).anatomy).length === 2); }
{ // an auto layout that hugs but holds only layers placed out of its flow keeps the size Figma left it at (a status
  // icon's frame 16 high in 8 of padding, its icon scaled to it): hugging in CSS it is its padding, 8, and the icon's
  // share of it cannot be written (2026-11-27)
  const icon = { name: 'Glyph', type: 'INSTANCE', w: 16, h: 16, x: 0, y: 0, absolute: true, constraints: 'SCALE/SCALE', sizing: 'FIXED/FIXED', children: [] };
  const frame = (kids, h = 16) => ({ name: 'Icon', type: 'FRAME', w: 16, h, layout: 'HORIZONTAL', pad: [4, 4, 4, 4], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/HUG', children: kids });
  const spec = (f) => ({ name: 'S', id: '9:4', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 16, h: 16, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'HUG/HUG', children: [f] }] });
  const held = derive(spec(frame([icon]))).anatomy.icon, flowing = derive(spec(frame([{ ...icon, absolute: false }], 24))).anatomy.icon;
  // covers derive: size-hug size-fixed
  ok('a hugging frame holding only placed layers keeps its size as a number; one holding a layer in its flow hugs', held.height === 16 && held.width === 16 && flowing.height === 'hug', JSON.stringify([held.height, flowing.height]));
  // (2026-11-27: one whose minimum holds that size hugs to it, its minimum said: a nav slot 300 wide at its min-width)
  const slot = { ...frame([icon]), sizing: 'HUG/HUG', w: 300, pad: [0, 0, 0, 0], minWidth: 300 };
  const s = derive(spec(slot)).anatomy.icon;
  // covers derive: min-width size-hug
  ok('…unless its minimum holds that size: it hugs, its minimum said', s.width === 'hug' && s.minWidth === 300, JSON.stringify([s.width, s.minWidth]));
  // (2026-11-30: written as a number, it was drawn fixed where Figma hugs: the contract says beside the part that Figma
  // hugs it at that size, never on the part a reading is compared by; a frame fixed at that size says nothing)
  const c = derive(spec(frame([icon]))), fixed = derive(spec({ ...frame([icon]), sizing: 'FIXED/FIXED' }));
  // covers derive: size-hug
  ok('…and the contract says Figma hugs it there (hugHeld), beside the part; a frame fixed at that size is not held',
    JSON.stringify(c.hugHeld) === '{"icon.height":[{}]}' && !('hugHeld' in c.anatomy.icon) && fixed.anatomy.icon.height === 16 && !('hugHeld' in fixed), JSON.stringify([c.hugHeld, fixed.hugHeld]));
  // (a status icon's frame hugging at 16 in one status and fixed at 16 in another: held at the first only)
  const two = derive({ name: 'S', id: '9:4', props: { Status: ['a', 'b'], Size: ['s', 'm'] }, variants: ['a', 'b'].flatMap((v) => ['s', 'm'].map((z) => ({ ...spec(v === 'a' ? frame([icon]) : { ...frame([icon]), sizing: 'FIXED/FIXED' }).variants[0], name: `Status=${v}, Size=${z}` }))) });
  // covers derive: size-hug variant
  ok('…at the combinations it hugs at, folded: not where it is fixed', JSON.stringify(two.hugHeld) === '{"icon.height":[{"status":"a"}]}', JSON.stringify(two.hugHeld)); }
{ // a card hugging its height while its content fills it there: Figma makes such a frame fixed on that axis, and one still
  // saying hug keeps its drawn size (figma-fact:hug-along-fill-keeps-size); said hug, code collapsed it to 0 (2026-12-03)
  const text = { name: 'T', type: 'TEXT', text: 'x', w: 100, h: 20, sizing: 'FILL/HUG' };
  const content = (sv) => ({ name: 'Content', type: 'FRAME', w: 100, h: 120, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: `FILL/${sv}`, children: [text] });
  const card = (kid, sizing = 'FIXED/HUG') => ({ name: 'Card', id: '9:7', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 100, h: 120, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing, children: [kid] }] });
  const held = derive(card(content('FILL'))), hugging = derive(card(content('HUG'))), row = card({ ...content('FILL'), sizing: 'HUG/FILL' }, 'HUG/HUG'), across = derive({ ...row, variants: [{ ...row.variants[0], layout: 'HORIZONTAL' }] });
  // covers derive: size-hug size-fill-main
  ok('a frame hugging along its direction a layer in its flow fills keeps its drawn size there, said held; one whose layers hug there hugs',
    held.anatomy.root.height === 120 && JSON.stringify(held.hugHeld) === '{"root.height":[{}]}' && held.anatomy.content.height === 'fill'
    && hugging.anatomy.root.height === 'hug' && !('hugHeld' in hugging), JSON.stringify([held.anatomy.root.height, held.hugHeld, hugging.anatomy.root.height]));
  // covers derive: size-hug
  ok('…across its direction a filling layer is stretched to the rest, so it still hugs there', across.anatomy.root.height === 'hug' && !('hugHeld' in across), JSON.stringify([across.anatomy.root, across.hugHeld]));
  // (a child turned a quarter says its sizing on its parent's axes, as Figma's layoutSizing does: read as it stands)
  const bar = (sizing) => ({ name: 'Bar', type: 'RECTANGLE', w: 10, h: 60, rotation: 90, sizing });
  const rowOf = (kid) => ({ name: 'Row', id: '9:8', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 60, h: 10, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'HUG/FIXED', children: [kid] }] });
  const turnedFill = derive(rowOf(bar('FILL/FIXED'))), turnedFixed = derive(rowOf(bar('FIXED/FILL')));
  // covers derive: size-hug
  ok('…a child turned a quarter fills along by its sizing on the parent\'s axes', turnedFill.anatomy.root.width === 60 && JSON.stringify(turnedFill.hugHeld) === '{"root.width":[{}]}'
    && turnedFixed.anatomy.root.width === 'hug' && !('hugHeld' in turnedFixed), JSON.stringify([turnedFill.anatomy.root.width, turnedFill.hugHeld, turnedFixed.anatomy.root.width, turnedFixed.hugHeld]));
  // (2026-12-19: an instance of a component the library holds no contract for hugs what only its component holds; the
  // walk records none of it, so code drew it empty and it hugged to 0, a skeleton stretched over it 0 high where Figma
  // has 48: it keeps its drawn size, said held. One whose component is held hugs its component's layers, as drawn)
  const placedHug = (of) => ({ name: 'P', id: '9:9', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 100, h: 48, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/HUG',
    children: [{ name: 'Base', type: 'INSTANCE', instanceOf: of, w: 100, h: 48, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FILL/HUG', children: [] }] }] });
  const heldMain = { name: 'Held', id: '9:10', props: {}, variants: [{ name: 'Held', type: 'COMPONENT', w: 100, h: 48, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/HUG', children: [{ name: 'T', type: 'TEXT', text: 'x', w: 100, h: 48, sizing: 'FIXED/FIXED' }] }] };
  const unheld = derive(placedHug('Unheld'), ['Held'], { mains: mainsFrom({ Held: heldMain }) }), ownHeld = derive(placedHug('Held'), ['Held'], { mains: mainsFrom({ Held: heldMain }) });
  // covers derive: size-hug
  ok('an instance hugging insides no contract holds keeps its drawn size, said held; one whose component is held hugs',
    unheld.anatomy.base.height === 48 && JSON.stringify(unheld.hugHeld) === '{"base.height":[{}]}' && ownHeld.anatomy.base.height === 'hug' && !(ownHeld.hugHeld || {})['base.height'],
    JSON.stringify([unheld.anatomy.base.height, unheld.hugHeld, ownHeld.anatomy.base.height, ownHeld.hugHeld]));
  // (…not inside another instance, whose layers its own component's contract says: a list title's tag inside its actions
  // instance read 24 by 18 against the hug its actions component draws, 4 rows)
  const nestedIn = (outer) => derive({ name: 'N', id: '9:11', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 100, h: 48, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/HUG',
    children: [{ name: 'Outer', type: 'INSTANCE', instanceOf: outer, w: 100, h: 48, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/HUG', children: placedHug('Unheld').variants[0].children }] }] }, ['Held'], { mains: mainsFrom({ Held: heldMain }) });
  const nested = nestedIn('Held'), nestedUnheld = nestedIn('Unheld2');
  // covers derive: size-hug
  ok('…but not one inside another instance whose component\'s contract says its layers; inside one no contract holds, it is held', !(nested.hugHeld || {})['outer/base.height'] && nested.anatomy['outer/base'].height === 'hug'
    && nestedUnheld.anatomy['outer/base'].height === 48 && JSON.stringify(nestedUnheld.hugHeld) === '{"outer/base.height":[{}]}',
    JSON.stringify([nested.anatomy['outer/base'], nested.hugHeld, nestedUnheld.anatomy['outer/base'], nestedUnheld.hugHeld]));
  // (a minimum or maximum bounding it there: its hug is theirs, not held; a badge 16 to 34 wide round its filling label)
  const badge = (b) => derive({ ...rowOf({ name: 'Label', type: 'TEXT', text: '3', w: 8, h: 16, sizing: 'FILL/HUG', textAutoResize: 'HEIGHT' }), variants: [{ ...rowOf(null).variants[0], w: 16, h: 16, pad: [0, 4, 0, 4], sizing: 'HUG/HUG', ...b, children: [{ name: 'Label', type: 'TEXT', text: '3', w: 8, h: 16, sizing: 'FILL/HUG', textAutoResize: 'HEIGHT' }] }] });
  const bounded = badge({ minWidth: 16, maxWidth: 34 }), capped = badge({ maxWidth: 34 });
  // covers derive: size-hug
  ok('…not where a minimum or maximum bounds it on that axis', bounded.anatomy.root.width === 'hug' && !('hugHeld' in bounded) && capped.anatomy.root.width === 'hug' && !('hugHeld' in capped),
    JSON.stringify([bounded.anatomy.root.width, bounded.hugHeld, capped.anatomy.root.width]));
  const hidden = derive(card({ ...content('FILL'), visible: false }));
  ok('…not where the filling layer is hidden', !(hidden.hugHeld || {})['root.height'], JSON.stringify(hidden.hugHeld)); }
{ // an empty auto layout that hugs keeps its last size (a dialog's empty content): that is its least; one a boolean
  // fills in its flipped tree holds that layer hidden here, and keeps its size while empty too, as Figma keeps a frame
  // whose layers are all hidden (code draws the layer only while the boolean is on)
  const frame = (kids, type = 'SLOT') => ({ name: 'Content', type, w: 400, h: 200, layout: 'VERTICAL', pad: [20, 20, 20, 20], gap: 0, align: 'MIN/MIN', sizing: 'FILL/HUG', children: kids });
  const spec = (second) => ({ name: 'D', id: '9:2', props: { Show: 'BOOLEAN', Size: ['md'] }, links: { Show: { kind: 'visible', layers: [['Content', 'Body']] } },
    variants: [{ name: 'Size=md', type: 'COMPONENT', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [frame([])] }, ...second] });
  const empty = derive(spec([])).anatomy.content;
  const shown = derive(spec([{ name: 'Size=md, Show=True', type: 'COMPONENT', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [frame([{ name: 'Body', type: 'TEXT', w: 360, h: 160 }])] }])).anatomy.content;
  // covers derive: min-width
  ok('an empty hugging frame keeps its size while it is empty (whileEmpty), one only a boolean fills elsewhere too', empty.minHeight === 200 && JSON.stringify(empty.whileEmpty) === '["minHeight"]' && !('emptyKept' in empty) && shown.minHeight === 200 && JSON.stringify(shown.whileEmpty) === '["minHeight"]' && !('emptyKept' in shown), JSON.stringify(shown));
  const two = spec([]); two.props.Size = ['md', 'lg']; two.variants.push({ name: 'Size=lg', type: 'COMPONENT', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [frame([{ name: 'Body', type: 'TEXT', w: 360, h: 160 }])] });
  // covers derive: min-width
  ok('another variant filling a part of that name leaves this one\'s kept size', derive(two).anatomy.content.minHeight === 200);
  // (a plain frame too, which no slot holds: only a boolean's layer fills it)
  const byFlag = spec([{ name: 'Size=md, Show=True', type: 'COMPONENT', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [frame([{ name: 'Body', type: 'TEXT', w: 360, h: 160 }], 'FRAME')] }]);
  byFlag.variants[0].children = [frame([], 'FRAME')];
  // covers derive: min-width
  ok('a plain frame only a boolean fills elsewhere keeps its size while empty', derive(byFlag).anatomy.content.minHeight === 200 && JSON.stringify(derive(byFlag).anatomy.content.whileEmpty) === '["minHeight"]');
  // any frame the walk records empty keeps the size Figma left it at, its hidden layers' room among them (a tile's icon
  // frame 40 by 40 round a hidden icon): drawn without it, it is Figma's 100 by 100; only while empty, so a frame code
  // fills hugs what it holds
  const plain = spec([]); plain.variants[0].children = [frame([], 'FRAME')];
  const kept = derive(plain).anatomy.content;
  // covers derive: min-width
  ok('a plain frame recorded empty keeps its size while it is empty, as a slot does', kept.minHeight === 200 && JSON.stringify(kept.whileEmpty) === '["minHeight"]');
  // a plain frame another variant fills keeps nothing: code draws that variant's layers in it here too, hidden, so it is
  // never empty there (a slot keeps it: a caller fills a slot, above)
  const plain2 = spec([]); plain2.props.Size = ['md', 'lg']; plain2.variants[0].children = [frame([], 'FRAME')];
  plain2.variants.push({ name: 'Size=lg', type: 'COMPONENT', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [frame([{ name: 'Body', type: 'TEXT', w: 360, h: 160 }], 'FRAME')] });
  // covers derive: min-width
  ok('a plain frame another variant fills keeps no empty size', derive(plain2).anatomy.content.minHeight === undefined && !JSON.stringify(derive(plain2).variants).includes('whileEmpty'));
  // …but it keeps that size there all the same, as Figma keeps a hug frame's size once its layers are all hidden: said as hugHeld at its combination
  const held2 = derive(plain2);
  // covers derive: size-hug
  ok('…and a frame empty in one variant and filled in another is held at its size in the empty one (hugHeld, per combination)', JSON.stringify(held2.hugHeld) === '{"content.height":[{}]}' && held2.anatomy.content.height === 200 && held2.variants.find((v) => v.when.size === 'lg').set['content.height'] === 'hug', JSON.stringify([held2.hugHeld, held2.variants]));
  // nor one another variant places inside an instance (a menu detached in one state, placed in the rest): code draws
  // that component's layers there
  const placedElse = spec([]); placedElse.props.Size = ['md', 'lg']; placedElse.variants[0].children = [{ name: 'Menu', type: 'FRAME', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [frame([], 'FRAME')] }];
  placedElse.variants.push({ name: 'Size=lg', type: 'COMPONENT', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [{ name: 'Menu', type: 'INSTANCE', instanceOf: 'Menu', w: 400, h: 200, layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', children: [frame([], 'FRAME')] }] });
  // (per variant: the one that places it inside the instance keeps none, the one that detaches it keeps the size
  // its library left the empty frame at, 200 high)
  const pe = derive(placedElse), pc = pe.anatomy['menu/content'], lg = pe.variants.find((v) => v.when.size === 'lg').set;
  // covers derive: min-width
  ok('a plain frame placed inside an instance in one variant keeps no empty size there, and keeps its size in the variant that detaches it', pc.minHeight === 200 && JSON.stringify(pc.whileEmpty) === '["minHeight"]' && lg['menu/content.minHeight'] === null && lg['menu/content.whileEmpty'] === null, JSON.stringify(pe.variants));
  // a size below its padding is still the size Figma left it at (a status frame 16 high in 20 of padding); one at its
  // padding says nothing the padding does not
  const tight = spec([]); tight.variants[0].children = [{ name: 'Status', type: 'FRAME', w: 40, h: 16, layout: 'HORIZONTAL', pad: [10, 10, 10, 10], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', children: [] }];
  const st = derive(tight).anatomy.status;
  const at = spec([]); at.variants[0].children = [{ name: 'Status', type: 'FRAME', w: 20, h: 20, layout: 'HORIZONTAL', pad: [10, 10, 10, 10], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', children: [] }];
  // covers derive: min-width
  ok('an empty hugging frame below its padding keeps that size; one at its padding keeps none', st.minWidth === 40 && st.minHeight === 16 && JSON.stringify(st.whileEmpty) === '["minWidth","minHeight"]' && !('whileEmpty' in derive(at).anatomy.status));
  // inside a placed instance the frame is its component's: code draws the component's layers there (hidden ones among
  // them), so `while empty` could never hold there
  const held = (fills) => { const h = spec([]); h.variants[0].children = [{ name: 'Tag', type: 'INSTANCE', instanceOf: 'Tag', w: 40, h: 16, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], sizing: 'HUG/HUG', children: [{ name: 'Status', type: 'FRAME', w: 40, h: 16, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', ...(fills && { fills }), children: [] }] }]; return h; };
  const inTag = (h) => Object.entries(derive(h, ['Tag'], { mains: (n) => (n === 'Tag' ? { contract: 1, component: 'Tag', props: {}, anatomy: { root: { kind: 'container', layout: { direction: 'row' } }, status: { kind: 'container', parent: 'root', layout: { direction: 'row', gap: 0, align: 'start', crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 'hug', height: 'hug', order: 0, name: 'Status' } }, variants: [] } : null) }).anatomy).find(([k]) => k.endsWith('status'));
  const alike = inTag(held()), painted = inTag(held(['C/x']));
  // covers derive: instance-overrides
  ok('an empty hugging frame inside a placed instance is its component\'s where alike, and kept for a fill keeps no empty size', !alike && !!painted && painted[1].background === 'C/x' && painted[1].minWidth === undefined && !('whileEmpty' in painted[1])); }
{ // a hugging frame whose every layer a boolean shows (a group holding a lead and a trail, each on its own boolean)
  // keeps, with all of them off, the size it was drawn at (figma-fact:hidden-children-keep-size): that size while empty;
  // a frame holding one layer no boolean shows is never empty, and keeps none (`extra`: a layer no boolean shows)
  const { centredGroupSpec: spec } = await import('./fixtures/centred-group-spec.mjs');
  const g = derive(spec()).anatomy.group, plain = derive(spec({ extra: true })).anatomy.group;
  // covers derive: min-width size-hug
  ok('a hugging frame every layer of which a boolean shows keeps its drawn size while empty; one holding another layer keeps none',
    g.width === 'hug' && g.minWidth === 64 && g.minHeight === 92 && JSON.stringify(g.whileEmpty) === '["minWidth","minHeight"]' && !('hugKept' in g)
    && plain.minWidth === undefined && !('whileEmpty' in plain) && !JSON.stringify(derive(spec({ extra: true }))).includes('hugKept'), JSON.stringify([g, plain]));
  // a boolean's tree places a part at its own point: the group, with only the 24 lead left, re-hugs and stands 48 from
  // each side (28 with both)
  const at = (c, when) => ((c.variants.find((v) => JSON.stringify(v.when) === JSON.stringify(when)) || {}).set || {});
  // covers derive: position-xy
  ok('a part a boolean\'s tree moves stands at that tree\'s own point', JSON.stringify(at(derive(spec()), { showTrail: false })['group.absolute']) === '{"x":48,"y":30,"end":48}');
  // a tree walked from a detached copy 400 wide measures the group's far edge in that frame (188 each side): rebased onto
  // the variant's 120 by its centre constraint, 48 each side, never 188; with no constraint recorded (a snapshot before
  // 0.61.0) it cannot be rebased, and says so, never the variant's point carried over nor the copy's
  const wide = at(derive(spec({ wideFlip: true })), { showTrail: false }), lost = at(derive(spec({ wideFlip: true, unconstrained: true })), { showTrail: false });
  // covers derive: constraint-center position-xy
  ok('a flipped tree measured in a wider frame is rebased onto the variant\'s by its constraint; with none recorded, placeUnrecorded',
    JSON.stringify(wide['group.absolute']) === '{"x":48,"y":30,"end":48}' && lost['group.placeUnrecorded'] === true && lost['group.absolute'] === null, JSON.stringify([wide, lost]));
  // and with both off, a combination no tree draws, the group is empty and keeps its component's size, so its point is
  // the variant's own (28 from each side), not the one the trail's tree moved it to; holding a layer no boolean shows, it
  // is not empty there, and no tree says where it stands: placeUnrecorded, not a point composed from the trees
  const both = { showLead: false, showTrail: false, size: 'md' };
  const none = expand(derive(spec()), both).group, held = expand(derive(spec({ extra: true })), both).group;
  // covers derive: position-xy
  ok('a group every boolean empties together stands at the variant\'s own point; one they leave filled says placeUnrecorded',
    JSON.stringify(none.absolute) === '{"x":28,"y":30,"end":28}' && !none.placeUnrecorded && held.placeUnrecorded === true && held.absolute == null, JSON.stringify([none, held]));
  ok('…and selfCheck holds the contract to those combinations: a layer dropped from it is said',
    !selfCheck(spec()).length && selfCheck(spec(), (() => { const c = derive(spec()); c.variants = c.variants.filter((v) => Object.keys(v.when).length < 2); return c; })()).some((b) => b.includes('group.absolute')));
  // in a variant whose boolean shows a layer that is a plain layer of another (each variant's booleans its own: a
  // boolean that drives the trail in md only walks no trail tree in lg), the other variant's frame is filled, and keeps
  // no empty size
  const one = { lg: { rootW: 120, flips: ['lead'] } };
  const lg = expand(derive(spec(one)), { size: 'lg' }).group, md = expand(derive(spec(one)), { size: 'md', showLead: false, showTrail: false }).group;
  // covers derive: min-width variant
  ok('a layer a boolean shows in one variant and drawn plain in another: the frame keeps its empty size where the booleans empty it only',
    JSON.stringify(md.whileEmpty) === '["minWidth","minHeight"]' && !(lg.whileEmpty || []).length && !selfCheck(spec(one)).length, JSON.stringify([md, lg]));
  // each variant's combinations of several booleans its own: the md group emptied stands at md's point (28), the lg one
  // in a root 160 wide at lg's (48), never md's entry holding in every variant; selfCheck says a contract whose entry
  // names the booleans alone
  const two = { lg: { rootW: 160, flips: ['lead', 'trail'] } }, c2 = derive(spec(two));
  const off2 = (size) => expand(c2, { size, showLead: false, showTrail: false }).group.absolute;
  const loose = JSON.parse(JSON.stringify(c2)); for (const v of loose.variants) if (v.when.showLead === false && v.when.showTrail === false) delete v.when.size;
  // covers derive: position-xy variant
  ok('an entry for several booleans holds in its own variant only; selfCheck says one that holds in every variant',
    off2('md').x === 28 && off2('lg').x === 48 && !selfCheck(spec(two), c2).length && selfCheck(spec(two), loose).some((b) => /another variant's|group\.absolute/.test(b)), JSON.stringify([off2('md'), off2('lg'), selfCheck(spec(two), loose)]));
  // a text a boolean shows is a layer like any: a frame holding only one keeps its size while empty
  // covers derive: min-width
  ok('a hugging frame holding only a text a boolean shows keeps its drawn size while empty', JSON.stringify(derive(spec({ textLead: true })).anatomy.group.whileEmpty) === '["minWidth","minHeight"]', JSON.stringify(derive(spec({ textLead: true })).anatomy.group)); }
{ // a mark placed at a point that three booleans' layers each push in md, and only two of them in lg: in lg, every set
  // of them md moves it under stands where lg's own entries and trees say, never where md's entry, or a narrower one
  // lg's single flips take, carries over. With all three off in lg, its own two say no point is recorded (the third
  // moves nothing there); with the first and second off, the second's tree's point (the first moves nothing)
  const box = (name, x) => ({ name, type: 'FRAME', w: 10, h: 10, x, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const mark = (x) => ({ ...box('Mark', x), y: 50, absolute: true, constraints: 'MIN/MIN' });
  const tree = (name, off, x) => ({ name, type: 'COMPONENT', w: 200, h: 100, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED',
    children: [...['A', 'B', 'C'].filter((l) => l !== off).map((l, i) => box(l, i * 10)), mark(x)] });
  const size = (s, [a, b, c]) => [tree(`Size=${s}`, null, 100), tree(`Size=${s}, Show a=False`, 'A', a), tree(`Size=${s}, Show b=False`, 'B', b), tree(`Size=${s}, Show c=False`, 'C', c)];
  const spec = { name: 'Bar', id: '9:8', props: { 'Show a': 'BOOLEAN', 'Show b': 'BOOLEAN', 'Show c': 'BOOLEAN', Size: ['md', 'lg'] },
    links: Object.fromEntries(['a', 'b', 'c'].map((l) => [`Show ${l}`, { kind: 'visible', layers: [[l.toUpperCase()]] }])),
    variants: [...size('md', [90, 80, 70]), ...size('lg', [100, 80, 70])] };
  const c = derive(spec), lg = (w) => expand(c, { size: 'lg', showA: true, showB: true, showC: true, ...w }).mark;
  const all = lg({ showA: false, showB: false, showC: false }), ab = lg({ showA: false, showB: false });
  // covers derive: position-xy
  ok('a set of booleans another variant moves a part under stands where this variant\'s own entries and trees place it',
    all.placeUnrecorded === true && all.absolute == null && JSON.stringify(ab.absolute) === '{"x":80,"y":50}' && !ab.placeUnrecorded && !selfCheck(spec, c).length,
    JSON.stringify([all, ab, selfCheck(spec, c)]));
  // a boolean whose layer lies inside one another of the set hides shows nothing there: a tip inside the label, with the
  // label hidden, leaves the mark where the label's tree alone puts it (2026-12-19: a select's borders, Show toggletip
  // inside the label Show label hides), never placeUnrecorded
  { const fbox = (name, x, children) => ({ ...box(name, x), ...(children && { children }) });
    const ftree = (name, { label = true, tip = false }, x) => ({ name, type: 'COMPONENT', w: 200, h: 100, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED',
      children: [...(label ? [fbox('Label', 0, tip ? [box('Tip', 0)] : [])] : []), box('Body', label ? 10 : 0), mark(x)] });
    const field = { name: 'Field', id: '9:9', props: { 'Show label': 'BOOLEAN', 'Show tip': 'BOOLEAN', Size: ['md'] }, defaults: { 'Show tip': false },
      links: { 'Show label': { kind: 'visible', layers: [['Label']] }, 'Show tip': { kind: 'visible', layers: [['Label', 'Tip']] } },
      variants: [ftree('Size=md', {}, 100), ftree('Size=md, Show label=False', { label: false }, 90), ftree('Size=md, Show tip=True', { tip: true }, 101)] };
    const fc = derive(field), at = expand(fc, { size: 'md', showLabel: false, showTip: true }).mark;
    ok('a boolean whose layers another of the set hides moves nothing there: the part stands where the other\'s tree puts it',
      JSON.stringify(at.absolute) === '{"x":90,"y":50}' && !at.placeUnrecorded && !selfCheck(field, fc).length, JSON.stringify([at, selfCheck(field, fc)]));
  }
  // two booleans that hide the same layer (both on by default, each tree without the label) are not each other's moot:
  // both off, each moving the mark its own way, no tree says where it stands (review of 9284122d, finding 4)
  { const stree = (name, label, x) => ({ name, type: 'COMPONENT', w: 200, h: 100, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED',
      children: [...(label ? [box('Label', 0)] : []), box('Body', label ? 10 : 0), mark(x)] });
    const same = { name: 'Same', id: '9:10', props: { 'Show a': 'BOOLEAN', 'Show b': 'BOOLEAN', Size: ['md'] },
      links: { 'Show a': { kind: 'visible', layers: [['Label']] }, 'Show b': { kind: 'visible', layers: [['Label']] } },
      variants: [stree('Size=md', true, 100), stree('Size=md, Show a=False', false, 90), stree('Size=md, Show b=False', false, 80)] };
    const sc = derive(same), both = expand(sc, { size: 'md', showA: false, showB: false }).mark;
    ok('two booleans that hide the same layer are not each other\'s moot: both off, the part\'s point is unrecorded',
      JSON.stringify([sc.props.showA.shows, sc.props.showB.shows]) === '[["label"],["label"]]' && both.placeUnrecorded === true && both.absolute == null, JSON.stringify([sc.props.showA.shows, sc.props.showB.shows, both])); }
  // lg drawing the first boolean's layer but walking no tree flipped for it: where its mark stands at md's sets that
  // name it is unmeasured, said by selfCheck, never passed as held
  const thin = { ...spec, variants: spec.variants.filter((v) => v.name !== 'Size=lg, Show a=False') };
  const said = selfCheck(thin, derive(thin));
  ok('a set of booleans a variant draws but walks no tree for one of is said unmeasured', said.some((b) => /^unmeasured: .*"size":"lg".*: mark, no tree flips showA in this variant/.test(b)), JSON.stringify(said));
  // said for the parts the set concerns alone (a pin placed at a point no boolean moves is not), and with the booleans
  // that drive the variant alone: lg walks no tree for c either, but c's link names md only, so c drives md alone
  const pinned = (t) => ({ ...t, children: [...t.children, { ...box('Pin', 150), y: 80, absolute: true, constraints: 'MIN/MIN' }] });
  const narrow = { ...spec, links: { ...spec.links, 'Show c': { ...spec.links['Show c'], variants: ['Size=md'] } },
    variants: spec.variants.filter((v) => !['Size=lg, Show a=False', 'Size=lg, Show c=False'].includes(v.name)).map(pinned) };
  const told = selfCheck(narrow, derive(narrow)).filter((b) => b.startsWith('unmeasured: '));
  ok('unmeasured is said for the parts a set concerns, naming only the booleans that drive the variant',
    told.length > 0 && told.every((b) => /: mark, no tree flips showA in this variant$/.test(b)), JSON.stringify(told));
  // the link found by the prop's id as every reader names it (propId), where two names camel-case alike and the
  // contract carries no Figma name: `Show a` and `Show A`, ids showShowA and showShowA_2; the first drives md alone
  const twin = (n) => n.replace(/Show b/g, 'Show A');
  const alike = { ...spec, props: { 'Show a': 'BOOLEAN', 'Show A': 'BOOLEAN', 'Show c': 'BOOLEAN', Size: ['md', 'lg'] },
    links: { 'Show a': { ...spec.links['Show a'], variants: ['Size=md'] }, 'Show A': spec.links['Show b'], 'Show c': spec.links['Show c'] },
    variants: spec.variants.filter((v) => v.name !== 'Size=lg, Show a=False').map((v) => ({ ...v, name: twin(v.name) })) };
  const bare = derive(alike); for (const q of Object.values(bare.props)) delete q.figma;
  const twinSaid = selfCheck(alike, bare);
  ok('a boolean\'s link is found by its prop id, where two names camel-case alike', 'showShowA' in bare.props && !twinSaid.some((b) => /unmeasured/.test(b)), JSON.stringify([Object.keys(bare.props), twinSaid])); }
{ // a part placed at a point in a frame that hugs inside a fixed root (a badge pinned to the end of a chip, which narrows
  // from 60 to 40 when its icon hides): the root kept its size, so the copy is the variant there and the frame's change
  // is the boolean's: the tree's point stands
  const badge = (w) => ({ name: 'Badge', type: 'FRAME', w: 12, h: 12, x: w - 8, y: -4, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', absolute: true, constraints: 'MAX/MIN' });
  const chip = (kids, w) => ({ name: 'Chip', type: 'FRAME', w, h: 24, x: 10, y: 8, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing: 'HUG/FIXED', children: [...kids, badge(w)] });
  const label = { name: 'Label', type: 'FRAME', w: 40, h: 24, x: 0, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' };
  const icon = { name: 'Icon', type: 'FRAME', w: 16, h: 16, x: 44, y: 4, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' };
  const root = (name, kids) => ({ name, type: 'COMPONENT', w: 100, h: 40, layout: 'NONE', sizing: 'FIXED/FIXED', children: kids });
  const hug = { name: 'Tag', id: '9:8', props: { 'Show icon': 'BOOLEAN', Size: ['md'] }, links: { 'Show icon': { kind: 'visible', layers: [['Chip', 'Icon']] } },
    variants: [root('Size=md', [chip([label, icon], 60)]), root('Size=md, Show icon=False', [chip([label], 40)])] };
  const badgeAt = expand(derive(hug), { size: 'md', showIcon: false })['chip/badge'];
  // (32 from the start, 4 past the end, as that tree draws it; rebased as a copy's it would be 52)
  // covers derive: position-xy constraint-max
  ok('a part in a frame that re-hugs inside a fixed root keeps the tree\'s point', JSON.stringify(badgeAt.absolute) === '{"x":32,"y":-4,"end":-4}' && !badgeAt.placeUnrecorded, JSON.stringify(badgeAt)); }
{ // the root that hugs (60 wide with its icon, 40 without), which no copy resizes and holds no text that wraps, and a
  // frame filling a fixed row (84 beside the icon, 100 without) where the root kept its size: a badge pinned to the end
  // of either keeps the tree's point
  const leaf = (name, w, x) => ({ name, type: 'FRAME', w, h: 16, x, y: 4, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const badge = (w) => ({ name: 'Badge', type: 'FRAME', w: 12, h: 12, x: w - 8, y: -4, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', absolute: true, constraints: 'MAX/MIN' });
  const spec2 = (variants) => ({ name: 'Tag', id: '9:11', props: { 'Show icon': 'BOOLEAN', Size: ['md'] }, links: { 'Show icon': { kind: 'visible', layers: [['Icon']] } }, variants });
  const hugRoot = (name, w, icon) => ({ name, type: 'COMPONENT', w, h: 24, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing: 'HUG/FIXED', children: [leaf('Label', 40, 0), ...(icon ? [leaf('Icon', 16, 44)] : []), badge(w)] });
  const hugged = spec2([hugRoot('Size=md', 60, true), hugRoot('Size=md, Show icon=False', 40, false)]);
  const content = (w) => ({ name: 'Content', type: 'FRAME', w, h: 24, x: 0, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FILL/FIXED', children: [leaf('Label', 40, 0), badge(w)] });
  const row = (name, icon) => ({ name, type: 'COMPONENT', w: 100, h: 24, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/FIXED', children: [content(icon ? 84 : 100), ...(icon ? [leaf('Icon', 16, 84)] : [])] });
  const filled = spec2([row('Size=md', true), row('Size=md, Show icon=False', false)]);
  const a1 = expand(derive(hugged), { size: 'md', showIcon: false }).badge, a2 = expand(derive(filled), { size: 'md', showIcon: false })['content/badge'];
  // an older snapshot's copy of the hugging root, pinned at the variant's 60 (fixed, the icon's room kept): the badge's
  // 52 is in a root the component would draw 40 wide, and nothing proves its place: placeUnrecorded
  const pinned = hugRoot('Size=md, Show icon=False', 60, false); pinned.sizing = 'FIXED/FIXED';
  const a0 = expand(derive(spec2([hugRoot('Size=md', 60, true), pinned])), { size: 'md', showIcon: false }).badge;
  ok('a copy pinned where its variant hugs says placeUnrecorded', a0.placeUnrecorded === true && a0.absolute == null, JSON.stringify(a0));
  // a fixed 40x40 frame inside that hugging root, the badge's point stated in it: it kept its size in the pinned copy,
  // so the tree's point stands
  const boxed = (name, w, icon, sizing) => ({ name, type: 'COMPONENT', w, h: 40, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing,
    children: [{ name: 'Box', type: 'FRAME', w: 40, h: 40, x: 0, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: [leaf('Label', 20, 0), badge(40)] }, ...(icon ? [leaf('Icon', 16, 44)] : [])] });
  const n0 = expand(derive(spec2([boxed('Size=md', 60, true, 'HUG/HUG'), boxed('Size=md, Show icon=False', 60, false, 'FIXED/HUG')])), { size: 'md', showIcon: false })['box/badge'];
  // covers derive: position-xy constraint-max
  ok('…but a frame inside it that kept its size keeps the tree\'s point', n0 && JSON.stringify(n0.absolute) === '{"x":32,"y":-4,"end":-4}' && !n0.placeUnrecorded, JSON.stringify(n0));
  // (32 and 92 from the start, 4 past the end, as each tree draws it; rebased as a copy's they would be 52 and 76)
  // covers derive: position-xy constraint-max
  ok('a badge in a root that hugs, or in a frame filling a fixed row, keeps the flipped tree\'s point',
    JSON.stringify(a1.absolute) === '{"x":32,"y":-4,"end":-4}' && JSON.stringify(a2.absolute) === '{"x":92,"y":-4,"end":-4}' && !selfCheck(hugged).length && !selfCheck(filled).length, JSON.stringify([a1, a2]));
  // and the root a fixed width but one that changes height (a copy taller), a text in the tree wrapping: a reflow may have
  // moved the badge, so the filling frame's says placeUnrecorded; with no text wrapping, the tree's point stands
  const tall = (wrap) => { const f = JSON.parse(JSON.stringify(filled)); const v = f.variants[1]; v.h = 40; if (wrap) v.children[0].children.push({ name: 'Note', type: 'TEXT', w: 40, h: 16, x: 0, y: 20, text: 'Words', textAutoResize: 'HEIGHT' }); if (wrap) f.variants[0].children[0].children.push({ name: 'Note', type: 'TEXT', w: 40, h: 16, x: 0, y: 20, text: 'Words', textAutoResize: 'HEIGHT' }); return f; };
  const w1 = expand(derive(tall(true)), { size: 'md', showIcon: false })['content/badge'], w0 = expand(derive(tall(false)), { size: 'md', showIcon: false })['content/badge'];
  ok('…unless the root changed on its other axis and a text wraps: placeUnrecorded', w1.placeUnrecorded === true && w1.absolute == null && JSON.stringify(w0.absolute) === '{"x":92,"y":-4,"end":-4}', JSON.stringify([w1, w0])); }
{ // a copy 400 wide (the root 280 wider) with a frame whose change is not that 280: a fixed box (100) between, the
  // content 16 wider where its icon hid; a content frame filling the root itself, its icon hidden too, 296 wider. Neither
  // is proved the copy's alone: placeUnrecorded
  const leaf = (name, w, x) => ({ name, type: 'FRAME', w, h: 16, x, y: 4, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const badge = (w) => ({ name: 'Badge', type: 'FRAME', w: 12, h: 12, x: w - 8, y: -4, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', absolute: true, constraints: 'MAX/MIN' });
  const content = (w) => ({ name: 'Content', type: 'FRAME', w, h: 24, x: 0, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FILL/FIXED', children: [leaf('Label', 40, 0), badge(w)] });
  const spec2 = (variants) => ({ name: 'Tag', id: '9:12', props: { 'Show icon': 'BOOLEAN', Size: ['md'] }, links: { 'Show icon': { kind: 'visible', layers: [[...(variants[0].children[0].name === 'Box' ? ['Box'] : []), 'Icon']] } }, variants });
  const root = (name, w, kids) => ({ name, type: 'COMPONENT', w, h: 24, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/FIXED', children: kids });
  const box = (icon) => ({ name: 'Box', type: 'FRAME', w: 100, h: 24, x: 0, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: [content(icon ? 84 : 100), ...(icon ? [leaf('Icon', 16, 84)] : [])] });
  const boxed = spec2([root('Size=md', 120, [box(true)]), root('Size=md, Show icon=False', 400, [box(false)])]);
  const both = spec2([root('Size=md', 120, [content(104), leaf('Icon', 16, 104)]), root('Size=md, Show icon=False', 400, [content(400)])]);
  const b1 = expand(derive(boxed), { size: 'md', showIcon: false })['box/content/badge'], b2 = expand(derive(both), { size: 'md', showIcon: false })['content/badge'];
  ok('a frame changed by other than the copy\'s root says placeUnrecorded: a fixed box between, a hidden sibling beside the copy',
    b1.placeUnrecorded === true && b1.absolute == null && b2.placeUnrecorded === true && b2.absolute == null, JSON.stringify([b1, b2]));
  // the frame changed by exactly the root's 280: the copy's whole, rebased onto the variant's 120 (a badge pinned to the
  // end, 4 past it: 112): a frame stretched by its constraints in a root no auto layout places, and the same through a
  // group; and two frames filling one row, 140 wider each, the 280 shared: placeUnrecorded
  const stretchedIn = (name, w, viaGroup) => { const c = { name: 'Content', type: 'FRAME', w, h: 24, x: 0, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', constraints: 'STRETCH/MIN', children: [leaf('Label', 40, 0), badge(w)] };
    return { name, type: 'COMPONENT', w, h: 40, layout: 'NONE', sizing: 'FIXED/FIXED', children: [viaGroup ? { name: 'Cluster', type: 'GROUP', w, h: 24, x: 0, y: 0, children: [c] } : c, ...(name.includes('False') ? [] : [{ ...leaf('Dot', 8, 0), y: 30 }])] }; };
  const dotted = (viaGroup) => ({ name: 'Tag', id: '9:13', props: { 'Show dot': 'BOOLEAN', Size: ['md'] }, links: { 'Show dot': { kind: 'visible', layers: [['Dot']] } }, variants: [stretchedIn('Size=md', 120, viaGroup), stretchedIn('Size=md, Show dot=False', 400, viaGroup)] });
  const s1 = expand(derive(dotted(false)), { size: 'md', showDot: false })['content/badge'], s2 = expand(derive(dotted(true)), { size: 'md', showDot: false })['cluster/content/badge'];
  const half = (w, dot) => ({ name: dot ? 'Size=md' : 'Size=md, Show dot=False', type: 'COMPONENT', w, h: 24, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED',
    children: [{ ...content(w / 2), name: 'Left' }, { ...content(w / 2), name: 'Right', x: w / 2, children: [leaf('Label', 40, 0)] }, ...(dot ? [{ ...leaf('Dot', 8, 0), absolute: true, constraints: 'MIN/MIN' }] : [])] });
  const shared = { name: 'Tag', id: '9:14', props: { 'Show dot': 'BOOLEAN', Size: ['md'] }, links: { 'Show dot': { kind: 'visible', layers: [['Dot']] } }, variants: [half(120, true), half(400, false)] };
  const s3 = expand(derive(shared), { size: 'md', showDot: false })['left/badge'];
  // covers derive: position-xy constraint-stretch group
  ok('a frame changed by exactly the copy\'s root is rebased (stretched in a root with no auto layout, and through a group); a difference shared among filling frames says placeUnrecorded',
    JSON.stringify(s1 && s1.absolute) === '{"x":112,"y":-4,"end":-4}' && JSON.stringify(s2 && s2.absolute) === '{"x":112,"y":-4,"end":-4}' && s3 && s3.placeUnrecorded === true && s3.absolute == null, JSON.stringify([s1, s2, s3]));
  // scaled with its parent: its point and its size both taken back by the copy's share (200 at 100 in 400: 60 at 30)
  const scaled = (name, w, dot) => ({ name, type: 'COMPONENT', w, h: 40, sizing: 'FIXED/FIXED', children: [{ ...leaf('Bar', w / 2, w / 4), constraints: 'SCALE/MIN' }, ...(dot ? [{ ...leaf('Dot', 8, 0), y: 30 }] : [])] });
  const sc = { name: 'Meter', id: '9:15', props: { 'Show dot': 'BOOLEAN', Size: ['md'] }, links: { 'Show dot': { kind: 'visible', layers: [['Dot']] } }, variants: [scaled('Size=md', 120, true), scaled('Size=md, Show dot=False', 400, false)] };
  const bar = expand(derive(sc), { size: 'md', showDot: false }).bar;
  // covers derive: constraint-scale position-xy
  ok('a part scaled with its parent is rebased by the copy\'s share, its size the variant\'s', bar.absolute.x === 30 && bar.width === 60 && !bar.placeUnrecorded, JSON.stringify(bar));
  // a part scaled with its parent's height (an overlay), the root re-hugging 20 taller where the boolean shows a line:
  // its point stands, and so does its size: the tree's 60, as Figma draws it (a hugging root carries no number of its
  // own to scale it by)
  const over = (name, h, line) => ({ name, type: 'COMPONENT', w: 120, h, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/HUG',
    children: [{ ...leaf('Body', 120, 0), h: 40 }, ...(line ? [{ ...leaf('Line', 120, 0), y: 40, h: 20 }] : []), { ...leaf('Overlay', 120, 0), h, absolute: true, constraints: 'MIN/SCALE' }] });
  const ov = expand(derive({ name: 'Row', id: '9:18', props: { 'Show line': 'BOOLEAN', Size: ['md'] }, links: { 'Show line': { kind: 'visible', layers: [['Line']] } }, variants: [over('Size=md', 40, false), over('Size=md, Show line=True', 60, true)] }), { size: 'md', showLine: true }).overlay;
  // covers derive: constraint-scale
  ok('…and a scaled part whose point stands takes the tree\'s size', ov && ov.height === 60 && ov.absolute && !ov.placeUnrecorded, JSON.stringify(ov));
  // pinned to the start (MIN), the copy resized keeps its near offset (108 in the 400 as in the 120; no far edge is
  // recorded for it, so none is rebased); its size in the tree another (20 where the variant draws 12): written, and the point worked out with it (MAX:
  // 120 + 4 - 20 = 104)
  const minned = (name, w, dot, bw = 12, cons = 'MIN/MIN') => { const t = stretchedIn(name, w, false); const b = t.children[0].children[1]; b.constraints = cons; b.w = bw; b.x = cons.startsWith('MIN') ? 108 : w + 4 - bw; if (!dot) t.children = t.children.filter((x) => x.name !== 'Dot'); return t; };
  const mk = (bw, cons) => ({ name: 'Tag', id: '9:16', props: { 'Show dot': 'BOOLEAN', Size: ['md'] }, links: { 'Show dot': { kind: 'visible', layers: [['Dot']] } }, variants: [minned('Size=md', 120, true, 12, cons), minned('Size=md, Show dot=False', 400, false, bw, cons)] });
  const m1 = expand(derive(mk(12, 'MIN/MIN')), { size: 'md', showDot: false })['content/badge'], m2 = expand(derive(mk(20, 'MAX/MIN')), { size: 'md', showDot: false })['content/badge'];
  // covers derive: constraint-min constraint-max position-xy
  ok('a part pinned to the start keeps its near offset; one of another size in the tree is written at that size, its point worked out with it',
    m1.absolute.x === 108 && !('end' in m1.absolute) && !m1.placeUnrecorded && m2.absolute.x === 104 && m2.width === 20, JSON.stringify([m1, m2]));
  // the frame the part's point is stated in kept its size where the root changed (a fixed box beside what the boolean
  // hides, the copy 280 wider): the tree's point stands
  const kept = (name, w, dot) => ({ name, type: 'COMPONENT', w, h: 40, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED',
    children: [{ name: 'Box', type: 'FRAME', w: 100, h: 24, x: 0, y: 0, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: [leaf('Label', 40, 0), badge(100)] }, ...(dot ? [leaf('Dot', 8, 100)] : [])] });
  const k1 = expand(derive({ name: 'Tag', id: '9:17', props: { 'Show dot': 'BOOLEAN', Size: ['md'] }, links: { 'Show dot': { kind: 'visible', layers: [['Dot']] } }, variants: [kept('Size=md', 120, true), kept('Size=md, Show dot=False', 400, false)] }), { size: 'md', showDot: false })['box/badge'];
  // covers derive: position-xy
  ok('…a frame that kept its size where the copy\'s root changed keeps the tree\'s point', JSON.stringify(k1.absolute) === '{"x":92,"y":-4,"end":-4}' && !k1.placeUnrecorded, JSON.stringify(k1));
  // and a part with no frame found above it in either tree: no point can be proved
  // a centred part in a tree 80 wide, rebased to the variant's 379: its centre's distance from the middle rounded to whole
  // px kept (figma-fact:centre-follows-rounded-middle: -16 in 80 is 134 in 379, 133 at its far edge), never the exact middle's 133.5
  { const f = flipPoint({ x: -16, end: -16, y: 0 }, { horizontal: 'center', vertical: 'min' }, [{ w: 379, h: 40 }], [{ w: 80, h: 40 }], { w: 112, h: 4 }, { width: 112 });
    ok('…a centred part rebased keeps its distance from the middle rounded to whole px', f && f.at.x === 134 && f.at.end === 133, JSON.stringify(f)); }
  ok('…and one with no frame found above it says no point (placeUnrecorded)', flipPoint({ x: 1, y: 1 }, { horizontal: 'min', vertical: 'min' }, [], [], { w: 4, h: 4 }) === null);
  // a border stretched both ways in a root a hidden layer leaves a thousandth taller (figma-fact:resize-ignores-a-thousandth):
  // the frame is the variant's within 0.05, so its insets are the variant's own, never a move of 0.000999 that sets the
  // boolean against another one moving it and leaves the pair's combination placeUnrecorded; a real move still stands
  { const up = (h) => [{ w: 288, h, sizing: 'FIXED/HUG' }], was = { absolute: { x: 0, y: 24, end: 0, bottom: 0 } }, cons = { horizontal: 'stretch', vertical: 'stretch' };
    const f = flipPoint({ x: 0, y: 24, end: 0, bottom: 0.000999 }, cons, up(72), up(72.000999), { w: 288, h: 48.000999 }, was);
    const g = flipPoint({ x: 0, y: 24, end: 0, bottom: -24 }, cons, up(48), up(24), { w: 288, h: 24 }, was);
    ok('…a stretched part in a frame the variant\'s size within 0.05 keeps the variant\'s own insets; one the frame re-hugs keeps the tree\'s',
      f && f.at.bottom === 0 && f.at.y === 24 && g && g.at.bottom === -24, JSON.stringify([f, g])); } }
{ // two groups three booleans empty together (four props named at once, a combination's own entry): each keeps its
  // place, both said in the one entry expand takes there, never the first group's alone
  const sq = (name, w, y) => ({ name, type: 'FRAME', w, h: w, x: 0, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED' });
  const WS = { A: 24, B: 40, C: 64 };
  const grp = (name, on, y) => { const kids = []; let h = 0; for (const k of on) { kids.push(sq(k + name.slice(-1), WS[k], h)); h += WS[k] + 4; } const w = on.length ? Math.max(...on.map((k) => WS[k])) : 64; h = on.length ? h - 4 : 136;
    return { name, type: 'FRAME', w, h, x: (160 - w) / 2, y, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 4, align: 'MIN/CENTER', sizing: 'HUG/HUG', absolute: true, constraints: 'CENTER/MIN', children: kids }; };
  const tree = (name, on) => ({ name, type: 'COMPONENT', w: 160, h: 320, layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/CENTER', sizing: 'FIXED/FIXED', children: [grp('Group1', on, 0), grp('Group2', on, 160)] });
  const three = { name: 'Board', id: '9:10', props: { 'Show a': 'BOOLEAN', 'Show b': 'BOOLEAN', 'Show c': 'BOOLEAN', Size: ['md'] },
    links: Object.fromEntries(['A', 'B', 'C'].map((k) => [`Show ${k.toLowerCase()}`, { kind: 'visible', layers: [['Group1', `${k}1`], ['Group2', `${k}2`]] }])),
    variants: [tree('Size=md', ['A', 'B', 'C']), tree('Size=md, Show a=False', ['B', 'C']), tree('Size=md, Show b=False', ['A', 'C']), tree('Size=md, Show c=False', ['A', 'B'])] };
  const c3 = derive(three), all = expand(c3, { size: 'md', showA: false, showB: false, showC: false });
  // covers derive: position-xy constraint-center
  ok('two groups several booleans empty together each keep their place, both in the combination\'s one entry',
    all.group1.absolute?.x === 48 && all.group2.absolute?.x === 48 && !selfCheck(three, c3).length, JSON.stringify([all.group1.absolute, all.group2.absolute, selfCheck(three, c3)]));
  // (every combination's entry names every prop, as a variant's when does: no other combination's holds where one does)
  const names = Object.keys(c3.props).sort().join();
  ok('…every combination\'s entry names every prop', c3.variants.filter((v) => v.combination).every((v) => Object.keys(v.when).sort().join() === names), JSON.stringify(c3.variants.filter((v) => v.combination).map((v) => v.when))); }
{ // a group's child states its point in the group's box, as code draws it: its far edge measured there (0 from the
  // group's end, not 50 from the root's), and a flipped tree walked from a copy 400 wide, the group the same size there, keeps it
  const leaf = (name, w, h, x, y, cons) => ({ name, type: 'FRAME', w, h, x, y, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', constraints: cons });
  const tree = (name, rootW, extra) => { const o = (rootW - 120) / 2; return { name, type: 'COMPONENT', w: rootW, h: 60, layout: 'NONE', sizing: 'FIXED/FIXED', children: [
    { name: 'Cluster', type: 'GROUP', w: 30, h: 20, x: 40 + o, y: 10, children: [leaf('Dot', 20, 20, 50 + o, 10, 'CENTER/MIN'), leaf('Pip', 10, 10, 40 + o, 10, 'CENTER/MIN')] },
    ...(extra ? [leaf('Extra', 10, 10, 0, 0, 'MIN/MIN')] : [])] }; };
  const grouped = { name: 'Mark', id: '9:9', props: { 'Show extra': 'BOOLEAN', Size: ['md'] }, links: { 'Show extra': { kind: 'visible', layers: [['Extra']] } },
    variants: [tree('Size=md', 120, true), tree('Size=md, Show extra=False', 400, false)] };
  const gc = derive(grouped), dot = gc.anatomy['cluster/dot'], flipped = expand(gc, { size: 'md', showExtra: false })['cluster/dot'];
  // covers derive: group position-xy
  ok('a group\'s child is placed in the group\'s box, its flipped point kept where the group\'s box is the same size',
    JSON.stringify(dot.absolute) === '{"x":10,"y":0,"end":0}' && JSON.stringify(flipped.absolute) === '{"x":10,"y":0,"end":0}' && !selfCheck(grouped, gc).length, JSON.stringify([dot, flipped]));
  // (2026-12-01: a group was drawn as a frame, nothing telling the drawing it was one; the contract keeps no type, so
  // derive says which parts are groups beside it, `groups`, as it says swaps' keys; one inside an instance is that
  // component's, never drawn here)
  const groups = new Map(), held = new Map(), c2 = derive(grouped, [], { groups });
  const inInstance = { ...grouped, variants: grouped.variants.map((t) => ({ ...t, children: [{ name: 'Host', type: 'INSTANCE', instanceOf: 'Host', w: 120, h: 60, x: 0, y: 0, children: t.children }] })) };
  derive(inInstance, ['Host'], { groups: held });
  const flat = (m) => JSON.stringify([...m].map(([k, v]) => [k, [...v]]));
  const mdOnly = JSON.stringify([[JSON.stringify({ Size: 'md' }), ['cluster']]]);
  // covers derive: group
  ok('derive says which parts the library drew as groups, by variant (a flipped tree\'s under the variant it was flipped from), beside the contract, which is the same without it; none inside an instance',
    flat(groups) === mdOnly && JSON.stringify(c2) === JSON.stringify(gc) && !held.size, flat(groups));
  // (review, 2026-12-01: a part a group in one variant and a frame in another was drawn a group in both)
  const asFrame = (t) => ({ ...t, children: t.children.map((c) => (c.type === 'GROUP' ? { ...c, type: 'FRAME', layout: 'NONE', sizing: 'FIXED/FIXED' } : c)) });
  const mixed = { ...grouped, props: { 'Show extra': 'BOOLEAN', Size: ['md', 'lg'] }, variants: [tree('Size=md', 120, true), asFrame(tree('Size=lg', 120, true))] };
  const perVariant = new Map(); derive(mixed, [], { groups: perVariant });
  // covers derive: group variant
  ok('…a part a group in one variant only is that variant\'s group alone', flat(perVariant) === mdOnly, flat(perVariant)); }
{ // a group's child in code sits in the group's box, which the group's own point already places: its point is taken in
  // that box (an icon's glyph at 1,1 in a group at 1,1 was drawn 2px in, at the group's point twice, 2026-12-17); in an
  // auto layout too, where the layout places the group's box
  const glyph = { name: 'Glyph', type: 'VECTOR', w: 14, h: 14, x: 1, y: 1, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/icon'], paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 14 0 L 14 14 Z' }] };
  const image = derive({ name: 'Image', id: '9:7', props: {}, variants: [{ name: 'Image', type: 'COMPONENT', w: 16, h: 16, sizing: 'FIXED/FIXED', children: [
    { name: 'Icon', type: 'GROUP', w: 14, h: 14, x: 1, y: 1, sizing: 'FIXED/FIXED', children: [glyph] }] }] });
  const g = image.anatomy['icon/glyph'], box = image.anatomy.icon;
  // covers derive: group position-xy
  ok('a group\'s child is placed in the group\'s box, the group at its own point in the frame', JSON.stringify(box.absolute) === '{"x":1,"y":1}' && JSON.stringify(g.absolute) === '{"x":0,"y":0}', JSON.stringify([box.absolute, g.absolute]));
  // (2026-12-18: an icon's group round a glyph scaled both ways was drawn a fixed box, so the glyph scaled in it never
  // followed an instance resized: 13.06 read where Figma drew 9.80. Figma states no constraints on a group, its box the
  // union of its children's: where every child states one word on both axes, the group follows its frame by it too;
  // children differing on an axis, or a child stating none, leave the group with none, as before)
  // covers derive: constraint-scale
  ok('…a group whose every child scales both ways scales with its frame', JSON.stringify(box.constraints) === '{"horizontal":"scale","vertical":"scale"}', JSON.stringify(box));
  { const joined = derive({ name: 'Mark', id: '9:61', props: {}, variants: [{ name: 'Mark', type: 'COMPONENT', w: 32, h: 32, children: [{ name: 'Shape', type: 'BOOLEAN_OPERATION', w: 20, h: 20, x: 4, y: 4, fills: ['#000000'], children: [
      { name: 'a', type: 'VECTOR', w: 20, h: 20, x: 4, y: 4, constraints: 'SCALE/SCALE' }, { name: 'g', type: 'GROUP', w: 4, h: 4, x: 8, y: 8, children: [{ name: 'b', type: 'VECTOR', w: 4, h: 4, x: 8, y: 8, constraints: 'SCALE/SCALE' }] }] }] }] });
    ok('…and a boolean operation, which has no constraints either, by the layers it joins', JSON.stringify(joined.anatomy.shape.constraints) === '{"horizontal":"scale","vertical":"scale"}', JSON.stringify(joined.anatomy.shape)); }
  const row = derive({ name: 'Chip', id: '9:6', props: {}, variants: [{ name: 'Chip', type: 'COMPONENT', layout: 'HORIZONTAL', pad: [0, 0, 0, 12], gap: 0, align: 'MIN/MIN', sizing: 'HUG/HUG', w: 26, h: 16, children: [
    { name: 'Icon', type: 'GROUP', w: 14, h: 14, x: 12, y: 1, sizing: 'FIXED/FIXED', children: [{ ...glyph, x: 13, y: 2, constraints: 'MIN/MIN' }] }] }] });
  // covers derive: group position-xy auto-layout-frame
  ok('…in an auto layout too, the layout placing the group\'s box', JSON.stringify(row.anatomy['icon/glyph'].absolute) === '{"x":1,"y":1}', JSON.stringify(row.anatomy['icon/glyph']));
  // (review, 2026-12-17) a group in a group: each point in the box of the group that holds it
  const dot = { name: 'Dot', type: 'RECTANGLE', w: 10, h: 10, x: 12, y: 12, sizing: 'FIXED/FIXED', constraints: 'MIN/MIN', fills: ['C/icon'] };
  const nest = derive({ name: 'Nest', id: '9:5', props: {}, variants: [{ name: 'Nest', type: 'COMPONENT', w: 40, h: 40, sizing: 'FIXED/FIXED', children: [
    { name: 'Outer', type: 'GROUP', w: 30, h: 30, x: 5, y: 5, sizing: 'FIXED/FIXED', children: [
      { name: 'Inner', type: 'GROUP', w: 20, h: 20, x: 10, y: 10, sizing: 'FIXED/FIXED', children: [dot] }] }] }] });
  const at = (k) => JSON.stringify(nest.anatomy[k].absolute);
  // covers derive: group position-xy
  ok('…a group in a group at its point in the outer group\'s box, and its child in its own', at('outer') === '{"x":5,"y":5}' && at('outer/inner') === '{"x":5,"y":5}' && at('outer/inner/dot') === '{"x":2,"y":2}', JSON.stringify(nest.anatomy));
  // and a boolean's tree where the group's box grows with the root (a bar stretched across it): a child pinned to the
  // group's far edge is flipped in the group's box, which grew as the root did (flipPoint's first frame the group)
  const bar = (rootW) => { const o = rootW - 120; return { name: 'Bar', type: 'COMPONENT', w: rootW, h: 40, layout: 'NONE', sizing: 'FIXED/FIXED', children: [
    { name: 'Track', type: 'GROUP', w: 100 + o, h: 20, x: 10, y: 10, children: [
      { name: 'Fill', type: 'RECTANGLE', w: 100 + o, h: 20, x: 10, y: 10, sizing: 'FIXED/FIXED', constraints: 'STRETCH/MIN', fills: ['C/icon'] },
      { name: 'Knob', type: 'RECTANGLE', w: 20, h: 20, x: 90 + o, y: 10, sizing: 'FIXED/FIXED', constraints: 'MAX/MIN', fills: ['C/icon'] }] },
    ...(o ? [] : [{ name: 'Extra', type: 'RECTANGLE', w: 10, h: 10, x: 0, y: 0, sizing: 'FIXED/FIXED', constraints: 'MIN/MIN', fills: ['C/icon'] }])] }; };
  const grown = { name: 'Bar', id: '9:4', props: { 'Show extra': 'BOOLEAN', Size: ['md'] }, links: { 'Show extra': { kind: 'visible', layers: [['Extra']] } },
    variants: [{ ...bar(120), name: 'Size=md' }, { ...bar(400), name: 'Size=md, Show extra=False' }] };
  const bc = derive(grown), knob = bc.anatomy['track/knob'], knobFlipped = expand(bc, { size: 'md', showExtra: false })['track/knob'];
  // covers derive: group boolean-visibility
  // a group's constraints: none stated
  ok('…a group whose children differ on an axis states no constraints, nor one whose children are pinned both ways (Figma\'s default, unsaid)', !bc.anatomy.track.constraints && !nest.anatomy.outer.constraints && !nest.anatomy['outer/inner'].constraints, JSON.stringify([bc.anatomy.track, nest.anatomy.outer]));
  const nest2 = derive({ name: 'Nest', id: '9:5', props: {}, variants: [{ name: 'Nest', type: 'COMPONENT', w: 40, h: 40, sizing: 'FIXED/FIXED', children: [
    { name: 'Outer', type: 'GROUP', w: 30, h: 30, x: 5, y: 5, sizing: 'FIXED/FIXED', children: [
      { name: 'Inner', type: 'GROUP', w: 20, h: 20, x: 10, y: 10, sizing: 'FIXED/FIXED', children: [{ ...dot, constraints: 'MAX/CENTER' }] }] }] }] });
  const stretched = derive({ name: 'Bar', id: '9:3', props: {}, variants: [{ name: 'Bar', type: 'COMPONENT', w: 40, h: 40, sizing: 'FIXED/FIXED', children: [
    { name: 'Track', type: 'GROUP', w: 30, h: 10, x: 5, y: 5, sizing: 'FIXED/FIXED', children: [{ ...dot, w: 30, h: 10, x: 5, y: 5, constraints: 'STRETCH/MIN' }] }] }] });
  const flowed = (over) => derive({ name: 'Key', id: '9:6', props: {}, variants: [{ name: 'Key', type: 'COMPONENT', w: 40, h: 40, sizing: 'FIXED/FIXED', layout: 'VERTICAL', pad: [0, 0, 0, 0], gap: 0, children: [
    { name: 'Mark', type: 'GROUP', w: 10, h: 10, x: 5, y: 5, sizing: 'FIXED/FIXED', ...over, children: [{ ...dot, x: 5, y: 5, constraints: 'SCALE/SCALE' }] }] }] }).anatomy.mark;
  ok('…a group an auto layout places states none, as the walk keeps none for a layer placed so; one placed out of its flow does', !flowed({}).constraints && JSON.stringify(flowed({ absolute: true }).constraints) === '{"horizontal":"scale","vertical":"scale"}', JSON.stringify([flowed({}), flowed({ absolute: true })]));
  // a group's constraints: none stated
  ok('…nor one whose children stretch: its length kept, as to-figma draws a group\'s stretched layers by it', !stretched.anatomy.track.constraints && stretched.anatomy.track.width === 30, JSON.stringify(stretched.anatomy.track));
  // covers derive: constraint-max constraint-center
  ok('…a group in a group takes its child group\'s', JSON.stringify(nest2.anatomy.outer.constraints) === '{"horizontal":"max","vertical":"center"}' && JSON.stringify(nest2.anatomy['outer/inner'].constraints) === '{"horizontal":"max","vertical":"center"}', JSON.stringify(nest2.anatomy));
  ok('…a child flipped in a group whose box grows with the root keeps its point in that box', JSON.stringify(knob.absolute) === '{"x":80,"y":0,"end":0}' && JSON.stringify(knobFlipped.absolute) === '{"x":80,"y":0,"end":0}' && !knobFlipped.placeUnrecorded, JSON.stringify([knob, knobFlipped])); }
{ // the frames only Figma's legacy auto layout holds, beside the contract (derive's `legacy`): below its padding, a lone layer
  // spaced between stored centred, layers overrunning a frame spaced between stored overlapping, fills stored at equal shares whose strokes differ, centre-stroked lines given room; each library frame to clone named by variant and place
  const fr = (name, o, kids = []) => ({ name, type: 'FRAME', layout: 'HORIZONTAL', pad: [10, 10, 10, 10], sizing: 'FIXED/FIXED', align: 'MIN/MIN', w: 40, h: 40, x: 0, y: 0, ...o, children: kids });
  const tree = (name, kids, top = {}) => ({ name, type: 'COMPONENT', layout: 'VERTICAL', pad: [0, 0, 0, 0], sizing: 'FIXED/HUG', w: 200, h: 100, ...top, children: kids });
  const av = { name: 'Avatar', type: 'RECTANGLE', w: 32, h: 32, x: 8, y: 8, index: 0 };
  const spec = { name: 'L', id: '5:5', props: { Size: ['md', 'lg'] }, variants: [
    tree('Size=md', [fr('Label', { h: 8, index: 0 }), fr('Trail', { w: 48, h: 48, pad: [8, 0, 8, 0], align: 'SPACE_BETWEEN/MIN', index: 1 }, [av]), fr('Ok', { h: 20, index: 2 }), fr('Start', { w: 48, h: 48, pad: [8, 0, 8, 0], align: 'SPACE_BETWEEN/MIN', index: 3 }, [{ ...av, x: 0 }]),
      // (children overrunning a column spaced between: stored overlapping, the first at the start and the last at the end, a
      // turned line's extent its drawn box; stored stacked from the start, as the new version lays it, it is not legacy)
      ...[['Over', [4, 142]], ['Stack', [48, 230]]].map(([n, [ly, gy]], i) => fr(n, { layout: 'VERTICAL', w: 1, h: 182, pad: [0, 0, 0, 0], align: 'SPACE_BETWEEN/MAX', gap: 120, index: 4 + i }, [
        { name: 'M', type: 'FRAME', w: 48, h: 48, x: 0, y: 0, index: 0 }, { name: 'Rule', type: 'LINE', w: 182, h: 0, x: 0, y: ly, rotation: -90, visual: { x: 0, y: ly, w: 0, h: 182 }, index: 1 }, { name: 'G', type: 'FRAME', w: 129, h: 40, x: 0, y: gy, index: 2 }])),
      // (equal shares of a row among fills whose inside strokes differ along it; equal strokes, or unequal shares, are not legacy)
      ...[['Shares', [1, 1, 1, 0], 160], ['Even', [1, 0, 1, 0], 160], ['Uneven', [1, 1, 1, 0], 159.75]].map(([n, last, w0], i) => fr(n, { w: 320, h: 48, pad: [0, 0, 0, 0], index: 6 + i }, [
        { name: 'A', type: 'FRAME', w: w0, h: 48, x: 0, y: 0, sizing: 'FILL/HUG', strokes: ['#000'], strokeSides: [1, 0, 1, 0], strokeAlign: 'INSIDE', index: 0 },
        { name: 'B', type: 'FRAME', w: 160, h: 48, x: 160, y: 0, sizing: 'FILL/HUG', strokes: ['#000'], strokeSides: last, strokeAlign: 'INSIDE', index: 1 }]))]),
    tree('Size=lg', [{ name: 'Rule', type: 'LINE', w: 200, h: 0, y: 1, strokeAlign: 'CENTER', index: 0 }], { h: 1, strokesInLayout: true }),
  ] };
  const legacy = new Map(), c = derive(spec, [], { legacy });
  const seeds = legacy.get('$seeds'); legacy.delete('$seeds');
  ok('derive says which frames the library holds on the legacy auto layout, by variant, beside the contract, which is the same without it; and the library\'s own to clone',
    JSON.stringify([...legacy].map(([k, v]) => [k, [...v].sort()])) === JSON.stringify([[JSON.stringify({ Size: 'md' }), ['label', 'over', 'shares', 'trail']], [JSON.stringify({ Size: 'lg' }), ['root']]])
    && JSON.stringify(c) === JSON.stringify(derive(spec, []))
    && JSON.stringify(seeds) === JSON.stringify([{ variant: 'Size=md', at: [0], names: ['Label'] }, { variant: 'Size=md', at: [1], names: ['Trail'] }, { variant: 'Size=md', at: [4], names: ['Over'] }, { variant: 'Size=md', at: [6], names: ['Shares'] }, { variant: 'Size=lg', at: [], names: [] }]), [[...legacy], seeds]);
}
{ // a placed instance is the component its key says: a name another component carries (an icon named Checkbox beside
  // the Checkbox set) is a fallback only where the key does not contradict it (layers.mjs keyMatches, placedOf)
  const box = { component: 'Checkbox', figma: { key: 'set' } }, chip = { component: 'Chip' };
  const by = byComponentName([box, chip]);
  ok('a key the store holds places that component', by('Anything', 'set') === box);
  ok('a name whose component has another key is not that component', by('Checkbox', 'icon') === null);
  ok('no key, or a component with none, falls back to the name', by('Checkbox') === box && by('Chip', 'x') === chip);
  const { placedOf } = await import('./layers.mjs');
  const lib = { Checkbox: box, Chip: chip };
  ok('placedOf holds the same rule', placedOf(lib, { component: 'Checkbox', key: 'icon' }) === null && placedOf(lib, { component: 'Checkbox', key: 'set' }) === box && placedOf(lib, { component: 'Chip' }) === chip);
  // (a placer with no key, of a name two contracts hold, finds neither, never the later: review 2026-12-15)
  const { contractLibrary } = await import('./layers.mjs');
  const twins = contractLibrary([['tracker', { component: 'Tracker', figma: { key: 'k1' } }], ['tracker-k2', { component: 'Tracker', figma: { key: 'k2' } }]]);
  ok('…and a keyless placer of a name held twice finds neither', placedOf(twins, { component: 'Tracker' }) === null && placedOf(twins, { component: 'Tracker', key: 'k1' }).folder === 'tracker');
  { const A = { component: 'Aa', figma: { key: 'k' } }, B = { component: 'Bb', figma: { key: 'k' } }, both = (e) => [[['a', A], ['b', B]], [['b', B], ['a', A]]].map((p) => (placedOf(contractLibrary(p), e) || {}).component || null).join();
    ok('…and a key two contracts hold gives the one whose name the placer says, else neither, in either order', both({ component: 'Cc', key: 'k' }) === ',' && both({ component: 'Bb', key: 'k' }) === 'Bb,Bb', both({ component: 'Cc', key: 'k' }) + ' ' + both({ component: 'Bb', key: 'k' })); }
  const icon = { name: 'Row', id: '9:4', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 20, h: 20, children: [{ name: 'Checkbox', type: 'INSTANCE', instanceOf: 'Checkbox', instanceOfKey: 'icon', w: 16, h: 16 }] }] };
  const e = Object.values(derive(icon).anatomy).find((x) => x.kind === 'instance');
  // covers derive: nested-instance
  ok('derive writes the key the snapshot recorded on the instance', e && e.key === 'icon');
  const local = structuredClone(icon); delete local.variants[0].children[0].instanceOfKey;
  ok('a local component (no key) is written without one', !('key' in Object.values(derive(local).anatomy).find((x) => x.kind === 'instance'))); }

// 2026-11-22: the snapshot router reads derive.cjs fresh and keeps the rules.mjs it first loaded (clearing require.cache
// never reloads an .mjs), and store.cjs deletes a contract whose derive threw: rules without the 0.82.0 helpers are
// the old derive, never a throw
{
  const file = require.resolve('./derive.cjs'), real = createRequire(file), src = (await import('node:fs')).readFileSync(file, 'utf8').replace(/^#!.*/, '');
  const older = (...without) => { const m = { exports: {} }, rules = { ...real('./rules.mjs') }; for (const k of without) delete rules[k];
    new Function('require', 'module', 'exports', src)(Object.assign((id) => (id === './rules.mjs' ? rules : real(id)), { resolve: real.resolve }), m, m.exports); return m.exports.derive; };
  const spec = { name: 'T', props: {}, variants: [{ name: 'T', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'W', type: 'TEXT', text: 'Hi', textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular', lineHeight: '16', letterSpacing: '0.16', textCase: 'UPPER', textDecoration: 'UNDERLINE' }] }] };
  const was = '{"kind":"text","parent":"root","typography":"literal","content":"Hi","order":0}';
  for (const without of [['typeFromFigma', 'spacingFromFigma'], ['typeFromFigma'], ['spacingFromFigma']]) {
    let got; try { got = JSON.stringify(older(...without)(spec).anatomy.w); } catch (e) { got = e.message; }
    ok(`rules without ${without.join(' and ')}: a literal text stays as stored, no new field and no throw`, got === was);
  }
  // covers derive: font-size font-family line-height-px
  ok('…and with them it carries its values', older()(spec).anatomy.w.typography === 'literal 12/16 regular Inter');
}
// 2026-11-23: a menu item whose top spacer and divider are each shown by a boolean, both hidden by default. Each boolean
// is walked alone, so each layer stood at the same place among the visible ones, and which comes first was a tie the
// markup broke by the order the props are listed in: the divider first, where Figma draws the top spacer first.
// Snapshot 0.83.0 says each layer's place among all its parent's children (`index`); where two booleans' layers would
// tie, that place orders them. Props listed divider first, so the old tie-break is the wrong order.
{
  const { markupOrder, partsOf, childrenOf } = await import('./to-code.mjs');
  const frame = (name, index, extra = {}) => ({ name, type: 'FRAME', sizing: 'FILL/FIXED', w: 200, h: 8, ...(index == null ? {} : { index }), ...extra });
  const row = (index) => frame('Content', index, { layout: 'HORIZONTAL', sizing: 'FILL/HUG', h: 32, children: [{ name: 'Label', type: 'TEXT', text: 'Item', textStyle: 'Body/md', sizing: 'HUG/HUG' }] });
  const item = (name, kids) => ({ name, type: 'COMPONENT', layout: 'VERTICAL', sizing: 'FIXED/HUG', w: 200, h: 40, align: 'MIN/MIN', children: kids });
  const menu = (placed) => {
    const at = (i) => (placed ? i : null);
    return { name: 'Menu item', id: '7:1', props: { Divider: 'BOOLEAN', 'Top spacer': 'BOOLEAN', State: ['Rest'] }, variants: [
      item('State=Rest', [row(at(2))]),
      item('State=Rest, Divider=True', [frame('Divider', at(1), { h: 1, fills: ['Border'] }), row(at(2))]),
      item('State=Rest, Top spacer=True', [frame('Top spacer', at(0)), row(at(2))]),
    ] };
  };
  const firstOf = (c) => markupOrder(c, childrenOf(partsOf(c)).get('root')).order.map((p) => p.id);
  const placed = derive(menu(true)), unplaced = derive(menu(false));
  ok('two layers two booleans show, both hidden by default, are written in the order Figma draws them, by each one\'s place among all its parent\'s children',
    JSON.stringify(firstOf(placed)) === JSON.stringify(['topSpacerTopSpacer', 'dividerDivider', 'content']));
  const both = expand(placed, { divider: true, topSpacer: true, state: 'rest' });
  // covers derive: children-order
  ok('…and both on, the contract draws them so, the content after them',
    both.topSpacerTopSpacer.order < both.dividerDivider.order && both.dividerDivider.order < both.content.order);
  ok('…and it still rebuilds every variant it was derived from', selfCheck(menu(true), placed).length === 0);
  ok('a snapshot from before the place was recorded derives exactly as it did: both at the one place, a tie',
    unplaced.variants.every((v) => Object.values(v.add || {}).every((e) => e.order === 0)) && JSON.stringify(firstOf(unplaced)) === JSON.stringify(['dividerDivider', 'topSpacerTopSpacer', 'content']));
  // where nothing would tie (one boolean's layer), the place changes nothing: a re-snapshot moves no contract
  const one = (placedIt) => { const m = menu(placedIt); m.props = { Divider: 'BOOLEAN', State: ['Rest'] }; m.variants = m.variants.slice(0, 2); return m; };
  ok('…and where nothing would tie, a snapshot that records the place derives the very contract one before it did',
    JSON.stringify({ ...derive(one(true)), unstated: undefined }) === JSON.stringify({ ...derive(one(false)), unstated: undefined }));
  // (the no-guess rule, toolkit-standard §D 15: the boolean's tree is paired with its variant by the walk's record of
  // each layer, its id or its place, `index`; without one, by the one pairing the two lists allow, a boolean only showing
  // or only hiding; where they allow several, a gap)
  const pairing = (c) => ((c.unstated || {}).gaps || []).filter((g) => g.kind === 'flip-pairing').map((g) => g.at);
  ok('…and the snapshot before it, its lists allowing one pairing alone, is paired by it, with no gap and nothing assisted',
    pairing(derive(one(false))).length === 0 && derive(one(false)).props.divider.shows.join() === 'dividerDivider' && !Object.keys(derive(one(false)).unstated.assisted).length, JSON.stringify(derive(one(false)).unstated));
  // (and by id, 0.135.0 on: a layer whose name and content another shares is paired with the one that is the same layer)
  const twin = (id, idx) => ({ name: 'Button', type: 'FRAME', sizing: 'FIXED/FIXED', w: 40, h: 20, ...(id && { id }), ...(idx != null && { index: idx }) });
  // (as the walk records them outside an instance: each layer's id, and its place among all its parent's children)
  const dlg = (ids) => ({ name: 'Dialog', id: '7:9', props: { Secondary: 'BOOLEAN', State: ['Rest'] }, variants: [
    item('State=Rest', [twin(ids && '1:2', ids && 1)]),
    item('State=Rest, Secondary=True', [twin(ids && '1:3', ids && 0), twin(ids && '1:2', ids && 1)]) ] });
  ok('a boolean tree recording each layer\'s place pairs the one that is the same layer, never the first of one name: the second Button is the variant\'s',
    derive(dlg(true)).props.secondary.shows.join() === 'secondaryButton' && expand(derive(dlg(true)), { secondary: true, state: 'rest' }).secondaryButton.order === 0 && !('unstated' in derive(dlg(true))),
    JSON.stringify([derive(dlg(true)).props.secondary, derive(dlg(true)).unstated]));
  const lost = derive(dlg(false));
  ok('…where nothing tells the two apart, which one the boolean shows is a gap: it is said to show none, and no layer is written added or removed',
    pairing(lost).join() === 'root #Secondary' && lost.props.secondary.shows === undefined && !lost.variants.some((v) => Object.keys(v.add || {}).length || (v.remove || []).length)
    && expand(lost, { secondary: true, state: 'rest' }).button !== undefined && selfCheck(dlg(false), lost).length === 0, JSON.stringify([lost.props.secondary, lost.variants, lost.unstated]));
  // (two of one name whose words differ: a layer keeps its words, so one pairing is left)
  const worded = dlg(false); worded.variants[0].children[0].text = 'Save'; worded.variants[1].children[1].text = 'Save'; worded.variants[1].children[0].text = 'Cancel';
  ok('…and two of one name whose words differ are told apart by them: the second is the variant\'s, no gap',
    pairing(derive(worded)).length === 0 && derive(worded).props.secondary.shows.join() === 'secondaryButton' && expand(derive(worded), { secondary: true, state: 'rest' }).secondaryButton.order === 0, JSON.stringify([derive(worded).props.secondary, derive(worded).unstated]));
  const unflipped = dlg(true); unflipped.variants = unflipped.variants.slice(0, 1);
  const uf = derive(unflipped);
  ok('a boolean the walk flips no tree for has no default written, a gap, never false', !('default' in uf.props.secondary) && uf.unstated.gaps.some((g) => g.kind === 'boolean-default' && g.at === 'props.secondary.default'), JSON.stringify([uf.props.secondary, uf.unstated]));
  // (review, 2026-12-12: slot content inside a nested instance is `I<inst>;<item>` in the variant's tree and
  // `I<inst>;<slot>;<item>` in the flipped one (code.js layerId), so ids present on every child need not pair: a list's
  // items read as all hidden and all added, ~1,000 field changes on one library's list. Ids pair only one to one; else the place, else the one pairing the lists allow)
  const it = (id, words) => ({ name: 'Item', type: 'FRAME', id, sizing: 'FIXED/FIXED', w: 40, h: 20, children: [{ name: 'Label', type: 'TEXT', id: id + 'L', text: words, textStyle: 'L', sizing: 'HUG/HUG' }] });
  const list = (ids) => ({ name: 'List', type: 'INSTANCE', instanceOf: 'List', id: 'I7:1;5:1', index: 1, sizing: 'FIXED/HUG', w: 200, h: 40,
    children: [{ name: 'Content', type: 'SLOT', id: 'I7:1;5:9', layout: 'VERTICAL', align: 'MIN/MIN', sizing: 'FILL/HUG', children: ids.map((d, i) => it(d, 'Row ' + i)) }] });
  const slotMenu = { name: 'Menu', id: '7:20', props: { Header: 'BOOLEAN', State: ['Rest'] }, variants: [
    item('State=Rest', [list(['I7:1;7:2', 'I7:1;7:3'])]),
    item('State=Rest, Header=True', [{ ...twin('7:4', 0), name: 'Header' }, list(['I7:1;5:9;7:2', 'I7:1;5:9;7:3'])]) ] };
  const mc = derive(slotMenu);
  ok('slot items a nested instance holds, addressed otherwise in the flipped tree, are the same items as the two lists allow no other pairing: none hidden or added by the boolean, and no gap',
    mc.props.header.shows.join() === 'headerHeader' && mc.variants.every((v) => !Object.keys(v.add || {}).some((k) => k.startsWith('list/')) && !(v.remove || []).length)
    && selfCheck(slotMenu, mc).length === 0 && pairing(mc).length === 0, JSON.stringify([mc.props.header, mc.variants, mc.unstated]));
}
// snapshot DEFAULTS_RELEASE (spec.cjs) records a text property's default (`textDefaults`) and the slot layers each slot property is
// (`slots[p].layers`, Figma's slotContentId): derive reads them; a spec walked before records neither, and each is then
// a gap whose why names the release
{
  const lbl = (words) => ({ name: 'Label', type: 'TEXT', text: words, textStyle: 'L', fills: ['Ink'], sizing: 'HUG/HUG' });
  // (its slot layer named as Figma names one it makes with its property, Content)
  const box = (size, words, slot = 'Content') => ({ name: `Size=${size}`, type: 'COMPONENT', layout: 'VERTICAL', align: 'MIN/MIN', sizing: 'FIXED/HUG', w: 200, children: [lbl(words), { name: slot, type: 'SLOT', layout: 'VERTICAL', align: 'MIN/MIN', sizing: 'FILL/HUG' }] });
  const old = { name: 'Panel', id: '9:60', props: { Size: ['sm', 'lg'], Label: 'TEXT', Content: 'SLOT' }, slots: { Content: { description: '' } }, links: { Label: { kind: 'characters', layers: [['Label']] } }, variants: [box('sm', 'Go'), box('lg', 'Go')] };
  const recorded = (words) => ({ ...old, textDefaults: { Label: words }, slots: { Content: { description: '', layers: [['Content']] } } });
  const o = derive(old), r = derive(recorded('Go')), other = derive(recorded('Continue'));
  ok('a text property\'s default and a slot layer\'s property are read where the walk records them, the slot never by its layer\'s name, and nothing is a gap',
    r.props.label.default === 'Go' && r.anatomy.content.content === '{content}' && !('unstated' in r), JSON.stringify([r.props.label, r.anatomy.content, r.unstated]));
  ok('…the default is the recorded one, not the words a layer holds', other.props.label.default === 'Continue', JSON.stringify(other.props.label));
  ok('…a spec walked before the release that records them says each a gap, the why naming the release',
    !('default' in o.props.label) && o.anatomy.content.content === undefined && JSON.stringify(o.unstated.gaps.map((g) => [g.at, g.kind, g.why.includes(DEFAULTS_RELEASE)])) === JSON.stringify([['content.content', 'slot-property', true], ['props.label.default', 'text-default', true]]), JSON.stringify(o.unstated));
  // (the contract before the no-guess change took the default from the layer's words and the slot's property from its
  // layer's name: where the recorded values are those, today's derive gives exactly the contract main's derive gave,
  // held to a frozen copy of it (fixtures/derive-before-no-guess.cjs), key order included)
  const { derive: deriveBefore } = require('./fixtures/derive-before-no-guess.cjs');
  ok('…and a snapshot recording a default equal to the layer\'s words, and the slot layer its property is, derives the contract the guess gave, key for key and in order',
    JSON.stringify(derive(recorded('Go'))) === JSON.stringify(deriveBefore(old)), JSON.stringify([derive(recorded('Go')), deriveBefore(old)]));
  // (a slot property whose layer is named otherwise, Items: named by the record, where the guess named it {items})
  const renamed = derive({ ...recorded('Go'), props: { Size: ['sm', 'lg'], Label: 'TEXT', Body: 'SLOT' }, slots: { Body: { description: '', layers: [['Items']] } }, variants: [box('sm', 'Go', 'Items'), box('lg', 'Go', 'Items')] });
  ok('…a slot named by its recorded property where the layer is named otherwise', renamed.anatomy.items.content === '{body}', JSON.stringify(renamed.anatomy.items));
}
// (review M2, L2: two slot properties on one layer, each in its own variants, name it per variant, never the last listed;
// a spec recording each slot's layers, an empty list for one no layer references, says an unbound slot as one)
{
  const v = (size) => ({ name: `Size=${size}`, type: 'COMPONENT', layout: 'VERTICAL', align: 'MIN/MIN', sizing: 'FIXED/HUG', w: 200, children: [{ name: 'Body', type: 'SLOT', layout: 'VERTICAL', align: 'MIN/MIN', sizing: 'FILL/HUG' }] });
  const two = (order) => ({ name: 'Card', id: '9:70', props: { Size: ['sm', 'lg'], Small: 'SLOT', Large: 'SLOT' }, variants: [v('sm'), v('lg')],
    slots: Object.fromEntries(order.map((p) => [p, { layers: [['Body']], variants: [p === 'Small' ? 'Size=sm' : 'Size=lg'] }])) });
  const a = derive(two(['Small', 'Large'])), b = derive(two(['Large', 'Small']));
  const at = (c, size) => expand(c, { size })['body'].content;
  ok('two slot properties on one layer, each in its own variants, name it per variant, whatever order the record lists them in',
    at(a, 'sm') === '{small}' && at(a, 'lg') === '{large}' && at(b, 'sm') === '{small}' && at(b, 'lg') === '{large}' && !('unstated' in a), JSON.stringify([at(a, 'sm'), at(a, 'lg'), at(b, 'sm'), at(b, 'lg'), a.unstated]));
  const both = derive({ ...two(['Small']), slots: { Small: { layers: [['Body']] }, Large: { layers: [['Body']] } } });
  ok('…two on one layer in one variant name none: a gap', both.anatomy.body.content === undefined && both.unstated.gaps.some((g) => g.at === 'body.content' && /2 slot properties/.test(g.why)), JSON.stringify(both.unstated));
  const unbound = derive({ ...two(['Small']), props: { Size: ['sm', 'lg'], Small: 'SLOT' }, slots: { Small: { layers: [] } } });
  ok('…and a slot layer no property references, in a spec that records them, is said unbound, not unread', unbound.unstated.gaps.some((g) => g.at === 'body.content' && /slotContentId is unset/.test(g.why)), JSON.stringify(unbound.unstated));
}
// 2026-11-23: a layer the library paints with a colour style kept only the style's colour, so the drawing painted the
// colour unstyled (the Figma leg's biggest shared row on two libraries). The style is the contract's, beside its colour
{
  const box = (x) => ({ name: 'Box', type: 'FRAME', sizing: 'HUG/HUG', fills: ['Schemes/Error'], fillStyle: 'Sys/error', ...x });
  const c = derive({ name: 'S', props: {}, variants: [{ name: 'S', type: 'COMPONENT', layout: 'VERTICAL', fillStyle: 'Sys/surface', children: [box(), { name: 'W', type: 'TEXT', text: 'Hi', textStyle: 'Body', fills: ['Schemes/On error'], fillStyle: 'Sys/on-error' }] }] });
  // covers derive: fill-style fill-solid text-fill var-color
  ok('a fill or a text colour from a colour style keeps the style beside its colour; a style whose colour paints nothing keeps the style alone',
    c.anatomy.root.fillStyle === 'Sys/surface' && c.anatomy.root.background === undefined && c.anatomy.box.fillStyle === 'Sys/error' && c.anatomy.box.background === 'Schemes/Error'
    && c.anatomy.w.fillStyle === 'Sys/on-error' && c.anatomy.w.color === 'Schemes/On error');
  const main = { component: 'Chip', anatomy: { root: { kind: 'container', background: 'Schemes/Error', fillStyle: 'Sys/error' } }, variants: [], props: {} };
  const placed = ownStyling({ chip: { kind: 'instance', component: 'Chip', background: 'Schemes/Error', fillStyle: 'Sys/error' } }, byComponentName([main]));
  // covers derive: instance-overrides fill-style
  ok('…and a placed instance whose style is its component\'s own leaves it to the component', placed.chip.fillStyle === undefined && placed.chip.background === undefined);
  // a fill rebound to the same name from another collection (snapshot 0.96.0 `collections`) is the instance's own override
  // where the token build writes the name per collection (prefixedTokens: code carries it): said, never left to the
  // component; the same collection, or one side saying none, is the component's
  const held = { component: 'Dialog', anatomy: { root: { kind: 'container', background: 'surface/overlay', collections: { 'surface/overlay': 'Color' } } }, variants: [], props: {} };
  const perCol = writtenOf(['color\0surface.overlay', 'new-color\0surface.overlay']);
  const over = (cols, written = perCol, root = held) => ownStyling({ d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', ...(cols && { collections: cols }) } }, byComponentName([root]), written).d.background;
  ok('a placed instance\'s fill bound to its component\'s name from another collection is said; from the same, or unsaid, it is the component\'s',
    over({ 'surface/overlay': 'New color' }) === 'surface/overlay' && over({ 'surface/overlay': 'Color' }) === undefined && over(null) === undefined);
  // (a name the build writes once, held at one value everywhere, is one token: code draws the two alike, so the name's rule)
  ok('…a name the token build writes once (no build known, or not among those it writes per collection) is the component\'s, whatever the collection',
    over({ 'surface/overlay': 'New color' }, null) === undefined && over({ 'surface/overlay': 'New color' }, writtenOf(['color\0other.name'])) === undefined);
  // (a layer that binds the name from several collections says no field's: the name's rule, either side)
  const listed = { ...held, anatomy: { root: { ...held.anatomy.root, collections: { 'surface/overlay': ['Color', 'New color'] } } } };
  ok('…a list of collections on either side says no field\'s: the name\'s rule, the component\'s',
    over({ 'surface/overlay': ['Color', 'New color'] }) === undefined && over({ 'surface/overlay': 'New color' }, perCol, listed) === undefined);
  // (and derive takes the build's names from its options, as deriveOptions gives them)
  const spec = (cols) => ({ name: 'Host', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'Dialog', type: 'INSTANCE', instanceOf: 'Dialog', fills: ['surface/overlay'], collections: cols }] }] });
  const hostOver = (prefixedTokens) => (derive(spec({ 'surface/overlay': 'New color' }), ['Dialog'], { mains: byComponentName([held]), ...(prefixedTokens && { prefixedTokens }) }).anatomy.dialog || {}).background;
  // (mains that carry the library's build, byComponentName's `written`, hold every helper handed them to it, outside
  // derive too: ownStyling and ownInsides here, placedAs and wholeIn through them)
  const carried = byComponentName([held], { written: perCol });
  ok('…mains that carry the library\'s build hold any reading handed them to it, outside derive as within',
    ownStyling({ d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'New color' } } }, carried).d.background === 'surface/overlay'
    && (() => { const a = { d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'New color' } } }; ownInsides(a, carried); return a.d.background === 'surface/overlay'; })()
    && (() => { const a = { d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'New color' } } }; ownInsides(a, byComponentName([held])); return a.d.background === undefined; })());
  // (mains built from contracts read under a library's settings take its build from them, unsaid: every reader that
  // loads contracts and builds mains, whatever it passes)
  const { recordSettings } = require('../snapshot/projects.cjs');
  const readUnder = recordSettings(JSON.parse(JSON.stringify(held)), { prefixedTokens: ['color\0surface.overlay', 'new-color\0surface.overlay'] });
  ok('…mains built from contracts read under a library\'s settings hold to the build those settings record, unsaid',
    ownStyling({ d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'New color' } } }, byComponentName([readUnder])).d.background === 'surface/overlay'
    && ownStyling({ d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'New color' } } }, byComponentName([readUnder], { written: null })).d.background === undefined);
  // (a field left to the component takes the collection its name was bound from with it, unless another field still names it)
  const left = (extra) => ownStyling({ d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'Color', 'other/x': 'Color' }, ...extra } }, byComponentName([held], { written: perCol })).d;
  ok('…a field left to its component takes its name\'s collection with it; one another field still names, or another name\'s, stays',
    left({}).background === undefined && JSON.stringify(left({}).collections) === '{"other/x":"Color"}'
    && left({ color: 'surface/overlay' }).collections['surface/overlay'] === 'Color'
    && (() => { const d = ownStyling({ d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: { 'surface/overlay': 'Color' } } }, byComponentName([held])).d; return d.collections === undefined && d.background === undefined; })());
  // (the part a drawing styles shares its `collections` with the contract it was read from: that contract stays as it was,
  // or the first drawing of a library from cold moves the key of every reading of it, report c3b2290a)
  ok('…and the collections it was handed are left as they were, a part of a contract still in use', (() => {
    const own = { 'surface/overlay': 'Color', 'other/x': 'Color' }, d = ownStyling({ d: { kind: 'instance', component: 'Dialog', background: 'surface/overlay', collections: own } }, byComponentName([held], { written: perCol })).d;
    return JSON.stringify(own) === '{"surface/overlay":"Color","other/x":"Color"}' && JSON.stringify(d.collections) === '{"other/x":"Color"}';
  })());
  // (a field given back where the placed component clears it and the instance draws its own component's again takes the
  // collection its name was bound from with it: O places P, which places C and clears its border; O's p/c draws it again)
  { const C = { component: 'C', props: {}, variants: [], anatomy: { root: { kind: 'container', border: { color: 't', width: 1 }, collections: { t: 'A' } } } };
    const P = { component: 'P', props: {}, variants: [], anatomy: { root: { kind: 'container' }, c: { kind: 'instance', parent: 'root', component: 'C', name: 'C', border: 'none' } } };
    const O = { p: { kind: 'instance', component: 'P', name: 'P', parent: 'root' }, 'p/c': { kind: 'instance', component: 'C', name: 'C', parent: 'p', border: { color: 't', width: 1 }, collections: { t: 'A' } } };
    ownInsides(O, byComponentName([C, P]));
    ok('…a field given back from its component\'s root, where the placed one clears it, comes with its name\'s collection',
      JSON.stringify(O['p/c'].border) === '{"color":"t","width":1}' && O['p/c'].collections && O['p/c'].collections.t === 'A'); }
  ok('…derive holds a reading to the build its options name (prefixedTokens), and to none without',
    hostOver(['color\0surface.overlay', 'new-color\0surface.overlay']) === 'surface/overlay' && hostOver(null) === undefined);
}
// a reading's placed layer kept for another field whose modes are its component's part's leaves them out, as the walk does;
// an override of them stays
{
  const cb = { component: 'Check', props: {}, variants: [], anatomy: { root: { kind: 'container' }, label: { kind: 'text', parent: 'root', order: 0 }, box: { kind: 'container', parent: 'root', order: 1, width: 10, modes: { theme: 'a' } } } };
  const mk = (modes) => ({ root: { kind: 'container' }, c: { kind: 'instance', parent: 'root', component: 'Check' }, 'c/label': { kind: 'text', parent: 'c', order: 0 }, 'c/box': { kind: 'container', parent: 'c', order: 0, width: 12, modes } });
  const a = mk({ theme: 'a' }), b = mk({ theme: 'b' });
  ownInsides(a, byComponentName([cb]), { reading: true }); ownInsides(b, byComponentName([cb]), { reading: true });
  ok('a reading\'s placed layer kept for another field leaves out the modes its component\'s part has; an override stays', a['c/box'] && a['c/box'].modes === undefined && b['c/box'].modes.theme === 'b');
}
// a reading's placed line drawn dashed, as code says a [1, 1] square-capped dash, is its component's own; a cap on a solid
// stroke, and an inside stroke on a shape of no size, stay the reading's to compare
{
  const part = (border, h = 0) => ({ component: 'Rule', props: {}, variants: [], anatomy: { root: { kind: 'container' }, line: { kind: 'graphic', parent: 'root', width: 40, height: h, border } } });
  const kept = (lib, read, h = 0) => { const x = { root: { kind: 'container' }, r: { kind: 'instance', parent: 'root', component: 'Rule' }, 'r/line': { kind: 'graphic', parent: 'r', width: 40, height: h, border: read } }; ownInsides(x, byComponentName([part(lib, h)]), { reading: true }); return !!x['r/line']; };
  ok('a dash with its pattern and cap reads as code\'s dashed: its component\'s own', !kept({ color: 'C/line', width: 1, dash: [1, 1], cap: 'square', align: 'center' }, { color: 'C/line', width: 1, dash: 'dashed' }));
  ok('…a cap on a solid stroke stays a difference', kept({ color: 'C/line', width: 1, cap: 'round' }, { color: 'C/line', width: 1 }));
  ok('…and an inside stroke on a shape of no size keeps its alignment', kept({ color: 'C/line', width: 1, align: 'inside' }, { color: 'C/line', width: 1 }));
}
// an instance whose stroke is hidden (the walk keeps the weights, no paint) draws none whatever its component draws: said none
{
  const two = derive({ name: 'Frame', props: {}, variants: [{ name: 'Frame', type: 'COMPONENT', layout: 'HORIZONTAL', children: [
    { name: 'Hidden', type: 'INSTANCE', instanceOf: 'Ring', w: 20, h: 20, sizing: 'FIXED/FIXED', strokes: [], strokeSides: [0.5, 0.5, 0.5, 0.5] },
    { name: 'Plain', type: 'INSTANCE', instanceOf: 'Ring', w: 20, h: 20, sizing: 'FIXED/FIXED' }] }] }, [], { mains: () => null }).anatomy;
  const at = (name) => Object.entries(two).find(([k]) => k.endsWith(name))[1];
  // covers derive: instance-cleared
  ok('an instance with a hidden stroke says no border (the component\'s own would draw), one with none says nothing', at('hidden').border === 'none' && at('plain').border === undefined, JSON.stringify([at('hidden').border, at('plain').border]));
}
// an instance of a component the library does not hold is drawn open (layers.mjs openForeign): a scaled layer inside keeps
// the point it has in its frame, so a share of that frame can say it
{
  const out = derive({ name: 'Badge', props: {}, variants: [{ name: 'Badge', type: 'COMPONENT', layout: 'HORIZONTAL', children: [
    { name: 'Mark', type: 'INSTANCE', instanceOf: 'Mark', w: 16, h: 16, sizing: 'FIXED/FIXED', children: [
      { name: 'Back', type: 'RECTANGLE', x: 0, y: 0, w: 16, h: 16, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/back'] },
      { name: 'G', type: 'GROUP', x: 5.25, y: 1, w: 5.5, h: 14, children: [
        { name: 'V', type: 'VECTOR', x: 5.25, y: 1, w: 5.5, h: 14, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/v'] }] }] }] }] }, [], { mains: () => null }).anatomy;
  const v = Object.keys(out).find((k) => k.endsWith('/v')), back = Object.keys(out).find((k) => k.endsWith('/back'));
  // covers derive: constraint-scale position-xy nested-instance
  ok('a scaled layer inside an instance the library does not hold keeps its point beside its scale', !!out[back].absolute && out[back].absolute.x === 0 && out[back].constraints.horizontal === 'scale');
  // covers derive: group position-xy
  ok('…and a group\'s child its point in the group, which the opened instance draws as a frame of its own (Figma states it in the frame holding the group)', !!out[v].absolute && out[v].absolute.x === 0 && out[v].absolute.y === 0);
  // mirrored (a group and its glyph flipped across): the glyph's visible box is said in the group's already (the
  // snapshot's `visual`), and the group's own point is its visible left, never its transform's origin at its right edge
  // (a tile's glyph read -13.13 in a group 12.25 wide, 2026-11-28)
  const flipped = derive({ name: 'Tile', props: {}, variants: [{ name: 'Tile', type: 'COMPONENT', layout: 'HORIZONTAL', children: [
    { name: 'Mark', type: 'INSTANCE', instanceOf: 'Mark', w: 14, h: 14, sizing: 'FIXED/FIXED', children: [
      { name: 'G', type: 'GROUP', x: 13.13, y: 0.85, w: 12.25, h: 12.3, flip: 'x', visual: { x: 0.88, y: 0.85, w: 12.25, h: 12.3 }, children: [
        { name: 'V', type: 'VECTOR', x: 13.13, y: 0.85, w: 12.25, h: 12.3, flip: 'x', visual: { x: 0, y: 0, w: 12.25, h: 12.3 }, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/v'] }] },
      { name: 'H', type: 'GROUP', x: 13.13, y: 0.85, w: 12.25, h: 12.3, flip: 'x', visual: { x: 0.88, y: 0.85, w: 12.25, h: 12.3 }, children: [
        { name: 'D', type: 'VECTOR', x: 2, y: 1.85, w: 4, h: 4, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['C/v'] }] }] }] }] }, [], { mains: () => null }).anatomy;
  const fv = Object.keys(flipped).find((k) => k.endsWith('/v')), fd = Object.keys(flipped).find((k) => k.endsWith('/d'));
  // covers derive: flip group position-xy
  ok('…mirrored, a group\'s glyph its visible point in the group, never less the group\'s origin', !!flipped[fv].absolute && flipped[fv].absolute.x === 0 && flipped[fv].absolute.y === 0, JSON.stringify(flipped[fv]));
  // covers derive: flip position-xy
  ok('…and an unmirrored layer in a mirrored group its point less the group\'s visible left', !!flipped[fd].absolute && flipped[fd].absolute.x === 1.12 && flipped[fd].absolute.y === 1, JSON.stringify(flipped[fd]));
}
// a layer a boolean variable shows or hides per mode (snapshot 0.95.0, bindings.visible): the contract says the variable
// by name, as a bound number is; a variant binding another says it as a change, and every variant rebuilds (2026-11-28)
{
  const row = (size, show) => ({ name: `Size=${size}`, type: 'COMPONENT', sizing: 'FIXED/FIXED', w: 40, h: 20, layout: 'HORIZONTAL', align: 'MIN/MIN', pad: [0, 0, 0, 0], gap: 0,
    children: [{ name: 'Badge', type: 'FRAME', sizing: 'FIXED/FIXED', w: 8, h: 8, ...(show && { bindings: { visible: show } }) }] });
  const spec = { name: 'Row', id: '9:2', props: { Size: ['md', 'sm'] }, variants: [row('md', 'Show/Badge'), row('sm', 'Show/Compact badge')] };
  const c = derive(spec);
  // covers derive: var-boolean
  ok('a layer whose visibility a boolean variable binds says the variable as visible', c.anatomy.badge.visible === 'Show/Badge');
  // covers derive: var-boolean variant
  ok('…a variant binding another says it as a change', c.variants.some((v) => v.when.size === 'sm' && v.set && v.set['badge.visible'] === 'Show/Compact badge'), JSON.stringify(c.variants));
  ok('…and every variant rebuilds from the contract', selfCheck(spec).length === 0);
  ok('…and a layer with none bound says no visible', derive({ ...spec, variants: [row('md'), row('sm')] }).anatomy.badge.visible === undefined);
}

{ // snapshot 0.96.0: a bound name another collection also holds is recorded with its collection on the layer; the contract
  // keeps it on that layer, and a variant binding it from another collection says it as a change (code names each
  // layer's binding by its own, tools/tokens names.mjs tokenProperty)
  const v = (tone, col) => ({ name: `Tone=${tone}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', fills: ['pill-fill'], collections: { 'pill-fill': col },
    children: [{ name: 'Dot', type: 'ELLIPSE', sizing: 'FIXED/FIXED', w: 8, h: 8, fills: ['pill-edge'], collections: { 'pill-edge': 'Shades 1' } }] });
  const spec = { name: 'Pill', id: '3:1', props: { Tone: ['Warm', 'Cool'] }, variants: [v('Warm', 'Shades 1'), v('Cool', 'Shades 2')] };
  const c = derive(spec);
  // covers derive: var-color
  ok('each layer keeps the collections it records', JSON.stringify(c.anatomy.root.collections) === JSON.stringify({ 'pill-fill': 'Shades 1' }) && JSON.stringify(c.anatomy.dot.collections) === JSON.stringify({ 'pill-edge': 'Shades 1' }), JSON.stringify(c.anatomy));
  // covers derive: var-color variant
  ok('…a variant binding one from another collection says it as a change', c.variants.some((x) => x.when.tone === 'cool' && x.set && JSON.stringify(x.set['root.collections']) === JSON.stringify({ 'pill-fill': 'Shades 2' })), JSON.stringify(c.variants));
  ok('…every variant rebuilds from the contract', selfCheck(spec).length === 0);
  ok('…and a spec that records none (before 0.96.0) says none', !Object.values(tc2.anatomy).some((e) => 'collections' in e));
}
{ // (2026-12-01) combinations stack: expand applies every entry that holds, the more specific last, so a field a more
  // specific entry sets wins and one it leaves alone stays; an add or a remove applies as it comes
  const c = { props: { a: { type: 'boolean', default: false }, b: { type: 'boolean', default: false } }, anatomy: { root: { kind: 'container', radius: 0 }, x: { kind: 'graphic', parent: 'root', width: 1 } },
    variants: [{ when: { a: true, b: true }, combination: true, set: { 'x.width': 3 } }, { when: { a: true }, combination: true, set: { 'x.width': 2, 'root.radius': 4 } }, { when: { b: true }, combination: true, remove: ['x'] }] };
  const both = expand(c, { a: true, b: true });
  ok('combination entries stack: the more specific one\'s field wins, a less specific one\'s other fields stay, a removal applies',
    expand(c, { a: true }).x.width === 2 && both.root.radius === 4 && !both.x && expand({ ...c, variants: c.variants.slice(0, 2) }, { a: true, b: true }).x.width === 3, JSON.stringify(both));
  // the residue of a variant's own tree, and of each tree flipping one boolean, each its own entry, named by the
  // variant's props and the boolean that tree flips: the variant Figma draws with every boolean as it likes, which no
  // tree draws, takes them all. Four axes, two booleans on by default; the four together round the root
  const box = (name, extra = {}) => ({ name, type: 'FRAME', w: 10, h: 10, layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', sizing: 'FIXED/FIXED', children: [], ...extra });
  const all4 = (n) => /^X=B, Y=D, Z=F, W=H/.test(n);
  const four = ({ flipsAt = ['A', 'B'], tweak = () => {} } = {}) => {
    const s = { name: 'Four', id: '9:40', props: { X: ['A', 'B'], Y: ['C', 'D'], Z: ['E', 'F'], W: ['G', 'H'], 'Show a': 'BOOLEAN', 'Show b': 'BOOLEAN' },
      links: { 'Show a': { kind: 'visible', layers: [['A']] }, 'Show b': { kind: 'visible', layers: [['B']] } }, variants: [] };
    const cell = (x, y, z, w, flip = '') => ({ name: `X=${x}, Y=${y}, Z=${z}, W=${w}${flip}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN',
      radius: x === 'B' && y === 'D' && z === 'F' && w === 'H' ? 8 : 0, children: [!/Show a/.test(flip) && box('A'), !/Show b/.test(flip) && box('B')].filter(Boolean) });
    for (const x of ['A', 'B']) for (const y of ['C', 'D']) for (const z of ['E', 'F']) for (const w of ['G', 'H']) s.variants.push(cell(x, y, z, w));
    for (const at of flipsAt) { const c4 = at === 'A' ? ['A', 'C', 'E', 'G'] : ['B', 'D', 'F', 'H']; s.variants.push(cell(...c4, ', Show a=False'), cell(...c4, ', Show b=False')); }
    for (const v of s.variants) tweak(v);
    return s; };
  const at = { x: 'b', y: 'd', z: 'f', w: 'h' }, c4 = derive(four());
  // covers derive: boolean-visibility radius-uniform variant
  ok('a variant\'s residue holds whatever the booleans no tree of it flips are: with both off, which no tree draws, the four\'s radius stands',
    expand(c4, { ...at, showA: false, showB: false }).root.radius === 8 && !expand(c4, { ...at, showA: false, showB: false }).a && !selfCheck(four()).length, JSON.stringify(c4.variants.filter((v) => v.combination)));
  // two booleans off by default, each tree turning one on and drawing its layer its own way at the four: with both on,
  // which no tree draws, each layer as its own tree draws it
  const offs = () => { const s = four({ flipsAt: [] }); s.variants = s.variants.map((v) => ({ ...v, children: [] }));
    const tree = (x, y, z, w, flip) => ({ name: `X=${x}, Y=${y}, Z=${z}, W=${w}${flip}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/MIN', radius: x === 'B' ? 8 : 0,
      children: [/Show a/.test(flip) && box('A', { radius: x === 'B' ? 4 : 0 }), /Show b/.test(flip) && box('B', { radius: x === 'B' ? 6 : 0 })].filter(Boolean) });
    for (const c4 of [['A', 'C', 'E', 'G'], ['B', 'D', 'F', 'H']]) s.variants.push(tree(...c4, ', Show a=True'), tree(...c4, ', Show b=True'));
    return s; };
  const co = derive(offs()), on2 = expand(co, { ...at, showA: true, showB: true });
  // covers derive: boolean-visibility radius-uniform
  ok('two booleans off by default: with both on, which no tree draws, each one\'s layer as its own tree draws it',
    co.props.showA.default === false && on2.showAA && on2.showAA.radius === 4 && on2.showBB && on2.showBB.radius === 6 && on2.root.radius === 8 && !selfCheck(offs()).length,
    JSON.stringify([co.variants.filter((v) => v.combination), on2]));
  // what is left that puts back a layer a boolean shows is pinned to that boolean's value: Show a flipped at the base
  // alone, A drawn at the four but at no layer of fewer props there; with Show a off A stays hidden, the radius stands
  const back = () => { const s = four({ flipsAt: ['A'] }); for (const v of s.variants) if (/^X=B/.test(v.name) && !all4(v.name)) v.children = v.children.filter((c) => c.name !== 'A'); return s; };
  const cb = derive(back()), offA = expand(cb, { ...at, showA: false });
  // covers derive: boolean-visibility
  ok('a layer a boolean shows that what is left adds is pinned to that boolean: with it off the layer stays hidden, the rest of what is left holds',
    !offA.a && offA.root.radius === 8 && !!expand(cb, at).a && cb.variants.some((v) => v.combination && v.when.showA === true && (v.add || {}).a) && !selfCheck(back()).length, JSON.stringify(cb.variants.filter((v) => v.combination)));
  // a field a boolean's own entries set on another layer is pinned too: Show a hides A and moves B up (b.order), and
  // the four together put C between A and B, B's order again; with Show a off, B's order is Show a's
  const order = () => four({ flipsAt: ['A'], tweak: (v) => { if (all4(v.name) && !/Show/.test(v.name)) v.children = [v.children[0], box('C'), v.children[1]]; } });
  const cr = derive(order()), offO = expand(cr, { ...at, showA: false });
  // covers derive: boolean-visibility children-order
  ok('a field a boolean\'s own entries set on another layer is pinned to it: with it off that layer stays as the boolean puts it',
    offO.b.order === 0 && expand(cr, at).b.order === 2 && cr.variants.some((v) => v.combination && v.when.showA === true && (v.set || {})['b.order'] === 2) && !selfCheck(order()).length, JSON.stringify([cr.variants.filter((v) => v.combination), offO.b]));
  // selfCheck holds each variant with every boolean its trees flip turned as they turn it: each boolean's layers as its
  // own tree draws them (a contract that lost Show b's entry says it)
  const lost = JSON.parse(JSON.stringify(co)); lost.variants = lost.variants.filter((v) => !(v.combination && v.when.showB === true));
  ok('selfCheck says a variant whose booleans, all turned, draw a boolean\'s layer otherwise than its own tree',
    selfCheck(offs(), lost).some((b) => /showB's layers not as its own tree draws them: showBB\.radius/.test(b)), JSON.stringify(selfCheck(offs(), lost)));
  // …and one that takes a boolean's layer out there is said by the layer, `-<id>` (only layers drawn on both sides were
  // compared, so a layer gone was never said)
  const gone = JSON.parse(JSON.stringify(co)); gone.variants.push({ when: { x: 'b', y: 'd', z: 'f', w: 'h', showB: true }, remove: ['showAA'], combination: true });
  ok('selfCheck says a boolean\'s layer its own tree draws and the variant with every boolean turned lacks',
    selfCheck(offs(), gone).some((b) => /showA's layers not as its own tree draws them: -showAA/.test(b)), JSON.stringify(selfCheck(offs(), gone)));
}
{ // a minimum bound to a variable whose value is 0: the walk drops a 0 minimum (snapshot code.js) but keeps its binding,
  // and the contract keeps the minimum by its token (2026-12-01: a spacing block 40 wide, bound to spacing-00, said none)
  const block = (minWidth, bindings) => ({ name: 'Block', id: '9:9', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 40, h: 40, sizing: 'FIXED/FIXED', ...(minWidth != null && { minWidth }), bindings, children: [] }] });
  const both = { minWidth: 'Space/0', maxHeight: 'Space/0' };
  const zero = derive(block(null, both)).anatomy.root, set = derive(block(40, { minWidth: 'Space/40' })).anatomy.root, bare = derive(block(null, {})).anatomy.root;
  // covers derive: min-width max-width var-float
  ok('a minimum or maximum bound to a variable is kept by its token where the walk recorded no value (a 0); one unbound with none is none',
    zero.minWidth === 'Space/0' && zero.maxHeight === 'Space/0' && set.minWidth === 'Space/40' && !('minWidth' in bare) && !selfCheck(block(null, both)).length, JSON.stringify([zero, set, bare, selfCheck(block(null, both))]));
}
{ const z = derive({ name: 'Z', props: {}, variants: [{ name: 'Z', type: 'COMPONENT', w: 20, h: 20, children: [{ name: 'Edge', type: 'RECTANGLE', w: 20, h: 20, strokes: ['C/line'], strokeSides: [0, 0, 0, 0], dashed: [2, 2], strokeCap: 'ROUND' }, { name: 'Ink', type: 'RECTANGLE', w: 20, h: 20, strokes: ['C/line'], strokeSides: [0, 0, 1, 0] }] }] }).anatomy;
  // covers derive: stroke-per-side
  ok('a painted stroke every side of which weighs 0 draws nothing, so is no border (figma-fact:stroke-draws-where-painted); one side at 1 is one', z.edge.border === undefined && z.ink.border && z.ink.border.sides.bottom === 1, JSON.stringify([z.edge, z.ink])); }
{ const of = (extra) => derive({ name: 'J', props: {}, variants: [{ name: 'J', type: 'COMPONENT', w: 20, h: 20, children: [{ name: 'Mark', type: 'VECTOR', w: 20, h: 20, strokeSides: [1, 1, 1, 1], ...extra }] }] }).anatomy.mark.border;
  const [round, mixed, none, unpainted] = [{ strokes: ['C/line'], strokeJoin: 'ROUND' }, { strokes: ['C/line'], strokeJoin: 'MIXED' }, { strokes: ['C/line'] }, { strokeJoin: 'ROUND' }].map(of);
  // covers derive: stroke-join
  ok('a stroke\'s join is the border\'s, as recorded; one not recorded is not written, and one on a layer painting no stroke is none', round.join === 'round' && mixed.join === 'mixed' && !('join' in none) && unpainted === undefined, JSON.stringify([round, mixed, none, unpainted])); }
// strokes taking room by Figma's mechanics (spec.cjs strokeEffect, figma-fact:stroke-room-own-inside-only): only a part's own
// inside stroke takes it, so a frame with no stroke, or a centre-stroked line in it, says nothing either way, whatever walk
// took it; a Legacy frame's stored room round its line is drawn from a clone of the library's frame (derive's legacy)
{
  const spec = (room) => ({ name: 'Rule', props: {}, variants: [{ name: 'Rule', type: 'COMPONENT', layout: 'VERTICAL', ...(room != null && { strokesInLayout: room }), w: 320, h: 1, children: [
    { name: 'Line', type: 'LINE', w: 320, h: 0, x: 0, y: 1, strokes: ['C/line'], strokeSides: [1, 1, 1, 1], strokeAlign: 'CENTER', strokesInLayout: true }] }] });
  const box = (align, room) => derive({ name: 'Box', props: {}, variants: [{ name: 'Box', type: 'COMPONENT', layout: 'HORIZONTAL', w: 28, h: 28, strokes: ['C/line'], strokeSides: [4, 4, 4, 4], strokeAlign: align, strokesInLayout: room, children: [] }] }).anatomy.root.border;
  const said = [true, false, undefined].flatMap((r) => [derive(spec(r)).anatomy]).filter((a) => a.root.strokesInLayout !== undefined || a.line.strokesInLayout !== undefined || (a.line.border || {}).inLayout !== undefined);
  // covers derive: strokes-in-layout stroke-inside
  ok('strokes in layout is said only on a part\'s own inside stroke: never on a frame painting none or a centre-stroked line, whatever the release',
    !said.length && box('INSIDE', true).inLayout === true && box('INSIDE', false).inLayout === undefined && box('OUTSIDE', true).inLayout === undefined && box('CENTER', true).inLayout === undefined, JSON.stringify(said));
}
// a slot's preferred values carry the type the walk recorded for each (snapshot 0.105.0), by key, so a drawing writes it
// without importing; a key with none recorded has none
{
  const p = derive({ name: 'Panel', props: { Items: 'SLOT' }, slots: { Items: { settings: { minChildren: 1 }, preferred: ['k-set', 'k-comp', 'k-old'], preferredTypes: ['COMPONENT_SET', 'COMPONENT', null] } },
    variants: [{ name: 'Panel', type: 'COMPONENT', layout: 'VERTICAL', children: [{ name: 'Items', type: 'SLOT', layout: 'VERTICAL' }] }] }).props;
  const slot = Object.values(p).find((x) => x.type === 'slot');
  // covers derive: slot
  ok('a slot\'s preferred values keep their recorded types by key, none for a key without one', JSON.stringify(slot.preferredTypes) === '{"k-set":"COMPONENT_SET","k-comp":"COMPONENT"}', JSON.stringify(slot));
}
// a vector's corners rounded vertex by vertex (snapshot 0.107.0) go into the contract with its paths
{
  const d = derive({ name: 'Arrow', props: {}, variants: [{ name: 'Arrow', type: 'COMPONENT', w: 15, h: 9, children: [
    { name: 'Carat', type: 'VECTOR', w: 15, h: 9, x: 0, y: 0, radius: 'mixed', vertexRadii: [[7.5, 0, 2]], paths: [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }], fills: ['C/x'] }] }] }).anatomy;
  // covers derive: vector-shape
  ok('a vector\'s per-vertex radii are carried beside its paths', JSON.stringify(d.carat.vertexRadii) === '[[7.5,0,2]]' && d.carat.radius === 'mixed', JSON.stringify(d.carat));
}
// …save a radius at a vertex its outline passes through smoothly (the side into it and the side out of it along one
// line): Figma's rounding cuts each side back by r / tan(θ/2) (figma-fact:vertex-radius-circular-arc), nothing at a
// straight angle, so its fill is the path as it stands; left
// out, and the radius read mixed with it where it rounded nothing else
{
  const at = (vertexRadii) => derive({ name: 'Leaf', props: {}, variants: [{ name: 'Leaf', type: 'COMPONENT', w: 30, h: 20, children: [
    { name: 'Shape', type: 'VECTOR', w: 30, h: 20, x: 0, y: 0, radius: 'mixed', vertexRadii, paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 C 20 0 30 10 30 20 L 0 20 L 0 0 Z' }], fills: ['C/x'] }] }] }).anatomy.shape;
  const both = at([[10, 0, 5], [30, 20, 3]]), smooth = at([[10, 0, 5]]), corner = at([[0, 0, 4]]), astray = at([[5, 5, 2]]);
  // covers derive: vector-shape
  ok('a vector\'s per-vertex radius at a smooth join draws nothing and is left out; the radius mixed with it only where another vertex is rounded',
    JSON.stringify(both.vertexRadii) === '[[30,20,3]]' && both.radius === 'mixed' && smooth.vertexRadii === undefined && smooth.radius === undefined
    && JSON.stringify(corner.vertexRadii) === '[[0,0,4]]' && corner.radius === 'mixed' && JSON.stringify(astray.vertexRadii) === '[[5,5,2]]', JSON.stringify({ both, smooth, corner, astray }));
}
// corner smoothing as Figma draws it (figma-fact:smoothing-capped-by-side): cut to the room the shorter side leaves, none on a pill
{
  const at = (r, w = 80, h = 32) => derive({ name: 'Pill', props: {}, variants: [{ name: 'Pill', type: 'COMPONENT', w, h, radius: r, smoothing: 0.6, children: [] }] }).anatomy.root.smoothing;
  // covers derive: corner-smoothing
  ok('a corner\'s smoothing is what Figma draws: whole where the side has room, cut where it has less, none on a pill, by the shorter side; four alike as one, corners of several radii kept as stored', at(8) === 0.6 && at(12) === 0.33 && at(16) === undefined && at(999, 114, 44) === undefined && at(12, 32, 80) === 0.33 && at([12, 12, 12, 12]) === 0.33 && at([12, 8, 12, 8]) === 0.6, JSON.stringify([at(8), at(12), at(16), at(999, 114, 44)]));
  const grown = (extra) => derive({ name: 'Pill', props: {}, variants: [{ name: 'Pill', type: 'COMPONENT', w: 80, h: 32, radius: 12, smoothing: 0.6, ...extra, children: [] }] }).anatomy.root.smoothing;
  // covers derive: corner-smoothing
  ok('…kept as stored where the side can grow: a layer that hugs or fills, or one stretched or scaled with its parent', grown({ sizing: 'HUG/HUG' }) === 0.6 && grown({ sizing: 'FIXED/FILL' }) === 0.6 && grown({ sizing: 'FIXED/FIXED', constraints: 'STRETCH/MIN' }) === 0.6 && grown({ sizing: 'FIXED/FIXED' }) === 0.33);
  const { sameDrawnSmoothing } = require('../snapshot/spec.cjs');
  const node = (s, extra = {}) => ({ cornerSmoothing: s, cornerRadius: 16, width: 97, height: 48, ...extra });
  ok('the patch keeps a library\'s smoothing only where the drawing\'s draws the same corner: alike when fixed, written when the layer hugs', sameDrawnSmoothing(node(0.5, { layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED' }), node(0.6)) && !sameDrawnSmoothing(node(0.5, { layoutSizingHorizontal: 'HUG', layoutSizingVertical: 'HUG' }), node(0.6)) && !sameDrawnSmoothing(node(0.5, { constraints: { horizontal: 'SCALE', vertical: 'MIN' } }), node(0.6)));
  ok('…and a stretch auto layout places says nothing: capped alike, kept', sameDrawnSmoothing(node(0.5, { layoutSizingHorizontal: 'FIXED', layoutSizingVertical: 'FIXED', constraints: { horizontal: 'STRETCH', vertical: 'STRETCH' }, parent: { layoutMode: 'HORIZONTAL' } }), node(0.6)));
}
// one part the design names differently across variants (an icon wrapper called `<Icon>` at one type, `❖ Icon (Beta)` at
// another: the same component, at the same place) is one part where a property of the component names both, its name
// set per variant, so a reader compares one part; with none naming both, Figma's own match across variants is by name,
// so they stay two parts, said; two of one component the design draws side by side in some variant stay two
{
  const glyph = (k, n) => ({ name: n, type: 'INSTANCE', instanceOf: n, instanceOfKey: k, sizing: 'FIXED/FIXED', w: 16, h: 16 });
  const wrap = (name, inner) => ({ name, type: 'INSTANCE', instanceOf: 'Icon', instanceOfKey: 'k-icon', props: { Size: 'm' }, sizing: 'HUG/HUG', layout: 'HORIZONTAL', children: [inner] });
  const label = { name: 'Label', type: 'TEXT', text: 'Hi', sizing: 'HUG/HUG' };
  const v = (type, kids) => ({ name: `Type=${type}`, type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Row', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: kids }] });
  const iconSwap = { 'Icon swap': { kind: 'mainComponent', layers: [['Row', '<Icon>'], ['Row', '❖ Icon (Beta)'], ['Row', '❖ Icon – Core (Beta)']] } };
  const message = (links) => ({ name: 'Message', props: { Type: ['info', 'error', 'success'], 'Label text': 'TEXT', 'Icon swap': 'INSTANCE_SWAP' }, links: { 'Label text': { kind: 'characters', layers: [['Row', 'Label']] }, ...links },
    variants: [v('info', [wrap('<Icon>', glyph('k-i', 'Info')), label]), v('error', [wrap('❖ Icon (Beta)', glyph('k-e', 'Error')), label]), v('success', [wrap('❖ Icon – Core (Beta)', glyph('k-s', 'Success')), label])] });
  const one = derive(message(iconSwap));
  const warned = [], warn = console.warn;
  console.warn = (l) => warned.push(String(l));
  let bare;
  try { bare = derive({ ...message({}), name: 'Bare message' }); } finally { console.warn = warn; }
  const bareIds = Object.keys(bare.anatomy).concat(...bare.variants.map((x) => Object.keys(x.add || {})));
  const bareBridge = bridge({ ...message({}), name: 'Bare message' });
  ok('…with no property naming both, the names stay parts of their own, said once a pair: Figma matches a layer across variants by its name',
    ['row/icon', 'row/iconBeta', 'row/iconCoreBeta'].every((id) => bareIds.includes(id)) && Object.values(bareBridge.ids).every((xs) => xs.length === 1)
    && warned.filter((l) => /^pairing: Bare message's "<Icon>" and "❖ Icon \(Beta\)" .* stay two parts: no instance swap of the component names both/.test(l)).length === 1
    && warned.filter((l) => l.startsWith('pairing: Bare message')).length === 2, JSON.stringify({ bareIds, warned }));
  // (review: a swap naming the names in another box states nothing here; nor does a boolean naming both, a role two layers
  // can share; swaps that differ are said as differing)
  warned.length = 0;
  console.warn = (l) => warned.push(String(l));
  let elsewhere, shown, differ;
  try {
    elsewhere = derive(message({ 'Icon swap': { kind: 'mainComponent', layers: [['Other', '<Icon>'], ['Other', '❖ Icon (Beta)'], ['Other', '❖ Icon – Core (Beta)']] } }));
    shown = derive({ ...message({ 'Show icon': { kind: 'visible', layers: [['Row', '<Icon>'], ['Row', '❖ Icon (Beta)'], ['Row', '❖ Icon – Core (Beta)']] } }), name: 'Shown message' });
    differ = derive({ ...message({ ...iconSwap, 'Other swap': { kind: 'mainComponent', layers: [['Row', '<Icon>']] } }), name: 'Differ message' });
  } finally { console.warn = warn; }
  const idsOf = (c) => Object.keys(c.anatomy).concat(...c.variants.map((x) => Object.keys(x.add || {})));
  ok('…a swap naming those names in another box does not pair them here, nor a boolean naming both, nor swaps that differ',
    [elsewhere, shown, differ].every((c) => idsOf(c).includes('row/iconBeta'))
    && warned.some((l) => /^pairing: Differ message's "<Icon>" and "❖ Icon \(Beta\)" .* the instance swaps naming them differ/.test(l))
    && warned.some((l) => /^pairing: Shown message's .* no instance swap of the component names both/.test(l)), JSON.stringify(warned));
  const ids = Object.keys(one.anatomy).concat(...one.variants.map((x) => Object.keys(x.add || {})));
  const err = one.variants.find((x) => x.when.type === 'error') || {};
  // covers derive: variant nested-instance
  ok('one wrapper the design names three ways across variants, the same component at the same place, is one part: its name set where it differs, its insides swapped',
    !ids.some((id) => /iconBeta|iconCoreBeta/.test(id)) && one.anatomy['row/icon'] && (err.set || {})['row/icon.name'] === '❖ Icon (Beta)' && !(err.remove || []).includes('row/icon')
    && one.anatomy['row/label'].content === '{labelText}' && !selfCheck(one).length, JSON.stringify({ ids, err, check: selfCheck(one) }));
  const two = derive({ name: 'Pair', props: { Type: ['a', 'b'] },
    variants: [v('a', [wrap('Lead', glyph('k-i', 'Info')), label, wrap('Trail', glyph('k-i', 'Info'))]), v('b', [wrap('Trail', glyph('k-i', 'Info')), label])] });
  ok('…but two of one component the design draws side by side in some variant stay two parts, whichever place each takes elsewhere',
    two.anatomy['row/lead'] && two.anatomy['row/trail'] && !Object.keys((two.variants.find((x) => x.when.type === 'b') || {}).add || {}).length, JSON.stringify(two));
  const side = derive({ name: 'Side', props: { Type: ['a', 'b', 'c'] },
    variants: [v('a', [wrap('Lead', glyph('k-i', 'Info')), label]), v('b', [wrap('Trail', glyph('k-i', 'Info')), label]), v('c', [wrap('Lead', glyph('k-i', 'Info')), label, wrap('Trail', glyph('k-i', 'Info'))])] });
  ok('…and so do two the design draws side by side in another variant, though each stands alone at one place in two others',
    !!((side.variants.find((x) => x.when.type === 'b') || {}).add || {})['row/trail'], JSON.stringify(side.variants));
  const driven = derive({ name: 'Driven', props: { Type: ['a', 'b'], 'Lead swap': 'INSTANCE_SWAP', 'Trail swap': 'INSTANCE_SWAP' },
    links: { 'Lead swap': { kind: 'mainComponent', layers: [['Row', 'Lead']] }, 'Trail swap': { kind: 'mainComponent', layers: [['Row', 'Trail']] } },
    variants: [v('a', [wrap('Lead', glyph('k-i', 'Info')), label]), v('b', [wrap('Trail', glyph('k-i', 'Info')), label])] });
  ok('…and two the component\'s props drive apart (one swap each) stay two',
    !!((driven.variants.find((x) => x.when.type === 'b') || {}).add || {})['row/trail'], JSON.stringify(driven.variants));
  const caption = (name) => ({ ...wrap(name, glyph('k-i', 'Info')), children: [{ name: 'Caption', type: 'TEXT', text: 'Note', sizing: 'HUG/HUG' }] });
  const linked = derive({ name: 'Linked', props: { Type: ['a', 'b'], 'Caption text': 'TEXT', 'Icon swap': 'INSTANCE_SWAP' }, links: { 'Caption text': { kind: 'characters', layers: [['Row', '❖ Icon (Beta)', 'Caption']] }, ...iconSwap },
    variants: [v('a', [caption('<Icon>'), label]), v('b', [caption('❖ Icon (Beta)'), label])] });
  ok('…and a link naming a layer under the part by the store\'s names reaches it under the one address',
    (linked.props.captionText.sets || []).join() === 'row/icon/caption' && linked.anatomy['row/icon/caption'].content === '{captionText}' && !JSON.stringify(linked.variants).includes('content'), JSON.stringify(linked));
  // (review: a boolean's own layer holding a layer of the same name as a linked one is not linked by it; and a swap's
  // link naming each of the part's names with its own variants keeps each variant's, under the one address)
  const badge = derive({ name: 'Badged', props: { Size: ['m'], 'Show badge': 'BOOLEAN', 'Label text': 'TEXT' }, links: { 'Label text': { kind: 'characters', layers: [['Label']] } },
    variants: [{ name: 'Size=m', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Label', type: 'TEXT', text: 'Hi', sizing: 'HUG/HUG' }] },
      { name: 'Size=m, Show badge=True', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Label', type: 'TEXT', text: 'Hi', sizing: 'HUG/HUG' }, { name: 'Badge', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [{ name: 'Label', type: 'TEXT', text: '3', sizing: 'HUG/HUG' }] }] }] });
  ok('…a boolean\'s own layer named like a linked one is not taken into the link',
    badge.props.labelText.sets.join() === 'label', JSON.stringify(badge.props));
  const swapped = derive({ name: 'Swapped', props: { Type: ['info', 'error'], 'Icon swap': 'INSTANCE_SWAP' },
    links: { 'Icon swap': { kind: 'mainComponent', layers: [['Row', '<Icon>'], ['Row', '❖ Icon (Beta)']], layerVariants: [['Type=info'], ['Type=error']] } },
    variants: [v('info', [wrap('<Icon>', glyph('k-i', 'Info')), label]), v('error', [wrap('❖ Icon (Beta)', glyph('k-e', 'Error')), label])] });
  ok('…and a link naming the part\'s two names, each with its own variants, drives the one part in both',
    swapped.anatomy['row/icon'].swappedBy === 'iconSwap' && !JSON.stringify(swapped.variants).includes('swappedBy'), JSON.stringify(swapped));
  const slot = (name) => ({ name, type: 'INSTANCE', instanceOf: 'Slot', instanceOfKey: 'k-slot', sizing: 'HUG/HUG' });
  const rev = derive({ name: 'Group', props: { Type: ['no', 'yes'] }, variants: [v('no', [slot('Slot 1'), slot('Slot 2')]), v('yes', [slot('Slot 10'), slot('Slot 9')])] });
  ok('…and repeats of one component in a box are never paired by place: a reversed group\'s Slot 10 is not its Slot 1',
    !!(rev.variants.find((x) => x.when.type === 'yes') || {}).add?.['row/slot10'], JSON.stringify(rev.variants));
  // (a part paired in some variants is paired in all that draw its name in that box: a text field's trailing button is
  // `trailing-icon`, or `trailing-icon-error` at error, and where a leading button of the same component sits beside
  // it place cannot pair them; one name there taking two ids made one layer two elements, and the mapping refused it)
  const btn = (name) => ({ ...wrap(name, glyph('k-i', 'Info')), instanceOf: 'Icon button', instanceOfKey: 'k-btn' });
  const tf = (when, kids) => ({ ...v(when, kids), name: when });
  const trail = { props: { State: ['enabled', 'error'], Lead: ['False', 'True'], 'Trailing swap': 'INSTANCE_SWAP' }, links: { 'Trailing swap': { kind: 'mainComponent', layers: [['Row', 'trailing-icon'], ['Row', 'trailing-icon-error']] } } };
  const field = derive({ name: 'Field', ...trail,
    variants: [tf('State=enabled, Lead=False', [label, btn('trailing-icon')]), tf('State=error, Lead=False', [label, btn('trailing-icon-error')]),
      tf('State=enabled, Lead=True', [btn('Leading icon'), label, btn('trailing-icon')]), tf('State=error, Lead=True', [btn('Leading icon'), label, btn('trailing-icon-error')])] });
  const fids = [...new Set(Object.keys(field.anatomy).concat(...field.variants.map((x) => Object.keys(x.add || {}))))];
  const fb = bridge({ name: 'Field', ...trail,
    variants: [tf('State=enabled, Lead=False', [label, btn('trailing-icon')]), tf('State=error, Lead=False', [label, btn('trailing-icon-error')]),
      tf('State=enabled, Lead=True', [btn('Leading icon'), label, btn('trailing-icon')]), tf('State=error, Lead=True', [btn('Leading icon'), label, btn('trailing-icon-error')])] });
  ok('…a part paired where it stands alone is the same part where a namesake component beside it keeps place from pairing it: one id, and each stored layer one element',
    !fids.some((id) => /trailingIconError/.test(id)) && Object.values(fb.ids).every((xs) => xs.length === 1) && !selfCheck(field).length, JSON.stringify({ fids, ids: fb.ids }));
  const held = derive({ name: 'Held', ...trail,
    variants: [tf('State=enabled, Lead=False', [label, btn('trailing-icon')]), tf('State=error, Lead=False', [label, btn('trailing-icon-error')]),
      tf('State=error, Lead=True', [{ name: 'trailing-icon', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [] }, label, btn('trailing-icon-error')])] });
  const hb = bridge({ name: 'Held', ...trail,
    variants: [tf('State=enabled, Lead=False', [label, btn('trailing-icon')]), tf('State=error, Lead=False', [label, btn('trailing-icon-error')]),
      tf('State=error, Lead=True', [{ name: 'trailing-icon', type: 'FRAME', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [] }, label, btn('trailing-icon-error')])] });
  ok('…and where some variant holds the name taken by another layer beside it, the two names stay two parts in every variant, never one in some',
    Object.values(hb.ids).every((xs) => xs.length === 1) && !!held.variants.some((x) => (x.add || {})['row/trailingIconError']), JSON.stringify({ ids: hb.ids, v: held.variants }));
  // (review: the same, the namesake variant first, so only a second round pairs it; a pairing made where an earlier
  // variant's box is readdressed later chains to one part, never two; a refusal under a merge later refused is dropped)
  const rb = bridge({ name: 'Field', ...trail,
    variants: [tf('State=error, Lead=True', [btn('Leading icon'), label, btn('trailing-icon-error')]), tf('State=enabled, Lead=True', [btn('Leading icon'), label, btn('trailing-icon')]),
      tf('State=enabled, Lead=False', [label, btn('trailing-icon')]), tf('State=error, Lead=False', [label, btn('trailing-icon-error')])] });
  const nb = bridge({ name: 'Unlinked field', props: { State: ['enabled', 'error'], Lead: ['False', 'True'] },
    variants: [tf('State=enabled, Lead=False', [label, btn('trailing-icon')]), tf('State=error, Lead=False', [label, btn('trailing-icon-error')]),
      tf('State=enabled, Lead=True', [btn('Leading icon'), label, btn('trailing-icon')]), tf('State=error, Lead=True', [btn('Leading icon'), label, btn('trailing-icon-error')])] });
  ok('…with no property naming the two, they are two parts in every variant: each stored layer one element',
    Object.values(nb.ids).every((xs) => xs.length === 1) && nb.ids['Row > trailing-icon-error'].join() === 'row/trailingIconError' && nb.ids['Row > trailing-icon'].join() === 'row/trailingIcon', JSON.stringify(nb.ids));
  ok('…whichever variant comes first', Object.values(rb.ids).every((xs) => xs.length === 1) && rb.ids['Row > trailing-icon-error'].join() === 'row/trailingIcon', JSON.stringify(rb.ids));
  const box = (name, kids) => ({ name, type: 'INSTANCE', instanceOf: 'Box', instanceOfKey: 'k-box', sizing: 'HUG/HUG', layout: 'HORIZONTAL', children: kids });
  const frame = (name) => ({ name, type: 'FRAME', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [] });
  const vs = (kidsOf) => ({ name: 'Chain', props: { V: kidsOf.map((_, i) => String(i)) }, variants: kidsOf.map((kids, i) => ({ ...v(String(i), kids), name: `V=${i}` })) });
  const swaps = (...groups) => ({ links: Object.fromEntries(groups.map((g, i) => [`Swap ${i}`, { kind: 'mainComponent', layers: g }])) });
  const cb = bridge({ ...vs([[frame('pad'), box('Box2', [btn('C')])], [box('Box', [btn('A')])], [box('Box', [btn('B')])], [box('Box2', [btn('A')])]]),
    ...swaps([['Row', 'Box'], ['Row', 'Box2']], [['Row', 'Box', 'A'], ['Row', 'Box', 'B'], ['Row', 'Box2', 'C'], ['Row', 'Box2', 'A']]) });
  ok('…a chain of pairings made through a box readdressed later is one part', cb.ids['Row > Box > A'].join() === cb.ids['Row > Box > B'].join() && Object.values(cb.ids).every((xs) => xs.length === 1), JSON.stringify(cb.ids));
  const sb = bridge({ ...vs([[box('Wrap', [btn('x')])], [box('Wrap', [btn('y')])], [box('WrapAlt', [btn('y'), frame('x')])], [box('WrapAlt', []), frame('Wrap')]]),
    ...swaps([['Row', 'Wrap'], ['Row', 'WrapAlt']], [['Row', 'Wrap', 'x'], ['Row', 'Wrap', 'y']]) });
  ok('…and a refusal met under a merge that is refused itself does not outlive it', sb.ids['Row > Wrap > y'].join() === sb.ids['Row > Wrap > x'].join(), JSON.stringify(sb.ids));
  // (pairings that do not settle within the rounds are dropped, each name its own part, and said on stderr, never quietly:
  // the namesake-first field needs two rounds, so one round is too few)
  const { sameParts } = require('./derive.cjs');
  const first = [tf('State=error, Lead=True', [btn('Leading icon'), label, btn('trailing-icon-error')]), tf('State=enabled, Lead=False', [label, btn('trailing-icon')]), tf('State=error, Lead=False', [label, btn('trailing-icon-error')])];
  warned.length = 0;
  console.warn = (l) => warned.push(String(l));
  let capped, settled;
  try { capped = sameParts(first, trail.links, 'Capped field', 1); settled = sameParts(first, trail.links, 'Settled field'); } finally { console.warn = warn; }
  const pairedIn = (as) => first.some((t) => JSON.stringify(t, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) && as.has(x) ? { ...x, as: as.get(x) } : x)).includes('"as"'));
  ok('…pairings that do not settle within the rounds are dropped and said, naming the component',
    !pairedIn(capped) && pairedIn(settled) && warned.length === 1 && /^pairing: Capped field's parts .* did not settle in 1 rounds, so none is paired/.test(warned[0]), JSON.stringify(warned));
}
// report c1c8926b, snapshot 0.134.0: a bare instance of the library's own icon (no spec of its own) carries the colour its
// main draws its glyph in (`glyph`): the contract keeps it beside the parts (`glyphs`), never on a part a reading is
// compared by, and a library of contracts answers it for that icon at its props (byComponentName's glyphOf)
{
  const chevron = (size, glyph, extra = {}) => ({ name: 'chevron-down', type: 'INSTANCE', instanceOf: `Icon/chevron-down / Size=${size}`, instanceOfKey: 'kc', props: { Size: String(size) }, sizing: 'FIXED/FIXED', w: size, h: size, ...(glyph && { glyph }), ...extra });
  const field = (size, glyph, extra) => ({ name: 'Field', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', children: [chevron(size, glyph, extra)] });
  const spec = { name: 'Select', id: '9:40', props: { Size: ['sm', 'lg'] }, variants: [{ ...field(16, 'Icon/strong', { glyphCollection: 'Semantic' }), name: 'Size=sm' }, { ...field(20, 'Icon/strong', { glyphCollection: 'Semantic' }), name: 'Size=lg' }] };
  const c = derive(spec);
  ok('a bare icon instance\'s glyph colour is kept beside the parts, one record per props, its collection with it',
    JSON.stringify(c.glyphs) === JSON.stringify([{ component: 'Icon/chevron-down', key: 'kc', with: { Size: '16' }, glyph: 'Icon/strong', collection: 'Semantic' }, { component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, glyph: 'Icon/strong', collection: 'Semantic' }]), JSON.stringify(c.glyphs));
  ok('…and on no part', !JSON.stringify([c.anatomy, c.variants]).includes('Icon/strong'));
  ok('…nor any record where the walk recorded none', !('glyphs' in derive({ ...spec, variants: [{ ...field(16), name: 'Size=sm' }, { ...field(20), name: 'Size=lg' }] })));
  const lib = byComponentName([c]), two = { ...c, glyphs: [...c.glyphs, { component: 'Icon/chevron-down', key: 'kc', with: { Size: '24' }, glyph: 'Icon/soft' }] };
  ok('a library answers that icon\'s glyph colour by its key, with the collection that names its token',
    JSON.stringify(lib.glyphOf('Icon/chevron-down', 'kc', { Size: '20' })) === JSON.stringify({ token: 'Icon/strong', cols: { 'Icon/strong': 'Semantic' } }) && lib('Icon/chevron-down', 'kc') === null, JSON.stringify(lib.glyphOf('Icon/chevron-down', 'kc', { Size: '20' })));
  ok('…never by its name: no key stated, or another key, is no answer (no guesses)', lib.glyphOf('Icon/chevron-down', null, { Size: '20' }) === null && lib.glyphOf('Icon/chevron-down', 'other', { Size: '20' }) === null && byComponentName([{ ...c, glyphs: c.glyphs.map(({ key: _, ...g }) => g) }]).glyphOf('Icon/chevron-down', 'kc', { Size: '20' }) === null);
  { const { heldOf } = await import('./to-code.mjs'), live = {}; const held = heldOf(live); const before = held.glyphOf('Icon/chevron-down', 'kc', { Size: '20' }); live.Select = c;
    ok('…read from the library as it stands at each ask, a contract added after a first ask included', before === null && (held.glyphOf('Icon/chevron-down', 'kc', { Size: '20' }) || {}).token === 'Icon/strong'); }
  { const d = derive({ ...spec, variants: [{ ...field(16, 'Icon/strong', { glyphAtDefault: true }), name: 'Size=sm' }, { ...field(20, 'Icon/strong'), name: 'Size=lg' }] });
    ok('a record at its set\'s defaults says so (atDefault), and the library answers it for a mark stating no props, by key alone',
      d.glyphs.filter((g) => g.atDefault).length === 1 && byComponentName([d]).glyphDefault('Icon/chevron-down', 'kc').token === 'Icon/strong' && byComponentName([d]).glyphDefault('Icon/chevron-down', null) === null && byComponentName([c]).glyphDefault('Icon/chevron-down', 'kc') === null, JSON.stringify(d.glyphs)); }
  const libTwo = byComponentName([two]);
  ok('…at exactly the props it is placed with; at props none records, none, never another size\'s; records that disagree, none', libTwo.glyphOf('Icon/chevron-down', 'kc', { Size: '24' }).token === 'Icon/soft' && libTwo.glyphOf('Icon/chevron-down', 'kc', { Size: '32' }) === null && lib.glyphOf('Icon/chevron-down', 'kc', { Size: '32' }) === null && lib.glyphOf('Icon/chevron-down', 'kc', null) === null
    && byComponentName([c, { ...c, component: 'Other', glyphs: [{ component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, glyph: 'Icon/soft' }] }]).glyphOf('Icon/chevron-down', 'kc', { Size: '20' }) === null
    && byComponentName([c, { ...c, component: 'Other', glyphs: [{ component: 'Icon/chevron-down', key: 'kc', with: { Size: '20' }, glyph: 'Icon/strong', collection: 'Core' }] }]).glyphOf('Icon/chevron-down', 'kc', { Size: '20' }) === null);
}
// 2026-12-23: a layer in a group its component's contract does not state, in a placed instance: its point is the group's,
// as a group's child's is anywhere else, never the frame's that holds the group (three glyphs of a wordmark, 43 too far right)
// covers derive: group
{
  const box = (name, id, x, w, more = {}) => ({ name, type: 'VECTOR', id, x, y: 5, w, h: 8, constraints: 'SCALE/SCALE', sizing: 'FIXED/FIXED', fills: ['#111111'], ...more });
  const group = (pre, kids) => ({ name: 'Text', type: 'GROUP', id: `${pre}2:2`, x: 40, y: 5, w: 50, h: 8, sizing: 'FIXED/FIXED', children: kids });
  const markSpec = { name: 'Mark', id: '2:0', key: 'k-mark', props: {}, variants: [{ name: 'Mark', type: 'COMPONENT', id: '2:1', w: 100, h: 20, children: [group('', [box('One', '2:3', 40, 10)])] }] };
  const host = { name: 'Host', id: '3:0', props: {}, variants: [{ name: 'Host', type: 'COMPONENT', id: '3:1', layout: 'HORIZONTAL', align: 'MIN/MIN', sizing: 'HUG/HUG', w: 100, h: 20, children: [{ name: 'Mark', type: 'INSTANCE', id: '3:2', x: 0, y: 0, w: 100, h: 20, sizing: 'FIXED/FIXED', instanceOf: 'Mark', instanceOfKey: 'k-mark', props: {}, overrides: ['visible'], children: [group('I3:2;', [box('One', 'I3:2;2:3', 40, 10), box('Two', 'I3:2;2:4', 70, 10)])] }] }] };
  const main = derive(markSpec), c = derive(host, ['Mark'], { mains: (name) => (name === 'Mark' ? main : null) });
  const at = (c.anatomy['mark/text/two'] || {}).absolute || {};
  ok('a layer in a group its component does not state, in a placed instance, is placed in the group', at.x === 30 && at.y === 0, JSON.stringify(c.anatomy));
}
// …and a transform group is said as one, never taken for a drawing with nothing to say (figma-fact:transform-group-follows-its-children)
{
  const c = derive({ name: 'Fan', id: '4:0', props: {}, variants: [{ name: 'Fan', type: 'COMPONENT', id: '4:1', w: 100, h: 100, children: [{ name: 'Rays', type: 'TRANSFORM_GROUP', id: '4:2', x: 20, y: 20, w: 55, h: 30, children: [{ name: 'Ray', type: 'RECTANGLE', id: '4:3', x: 20, y: 20, w: 10, h: 10, constraints: 'SCALE/SCALE' }] }] }] });
  ok('a transform group is a gap by its own name, its repeat not guessed', ((c.unstated || {}).gaps || []).filter((g) => g.kind === 'transform-group' && g.at === 'rays').length === 1, JSON.stringify(c.unstated));
}
// a field Figma refused to give (the walk's `unread`) is a gap on that layer with Figma's reason, never its default
{
  const c = derive({ name: 'Shy', id: '4:9', props: {}, variants: [{ name: 'Shy', type: 'COMPONENT', id: '4:10', w: 100, h: 100, children: [{ name: 'Mark', type: 'RECTANGLE', id: '4:11', x: 0, y: 0, w: 10, h: 10, unread: { reactions: 'in get_reactions: not available' } }] }] });
  ok('a field Figma refused to give is a gap on its layer, with the reason', isDeepStrictEqual(((c.unstated || {}).gaps || []).filter((g) => g.kind === 'figma-refused').map((g) => [g.at, g.why]), [['mark.reactions', 'Figma refused this read: in get_reactions: not available']]), JSON.stringify(c.unstated));
}
// the no-guess rule (toolkit-standard §D 15): an auto layout the walk records no alignment for is left unwritten and
// counted as a gap in the contract's `unstated`, never filled as MIN/MIN (which the plugin typings document as no default)
{
  const row = (align) => ({ name: 'Size=sm', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', ...(align && { align }), children: [{ name: 'Box', type: 'FRAME', layout: 'VERTICAL', sizing: 'FIXED/FIXED', w: 8, h: 8 }] });
  const c = derive({ name: 'Row', id: '9:50', props: { Size: ['sm'] }, variants: [row(null)] });
  ok('an alignment the walk does not record is unwritten, never MIN/MIN', !('align' in c.anatomy.root.layout) && !('crossAlign' in c.anatomy.root.layout) && !('align' in c.anatomy.box.layout), JSON.stringify(c.anatomy));
  ok('…and counted as a gap, one per part, in eval\'s shape', JSON.stringify(c.unstated) === JSON.stringify({ gaps: [{ at: 'box.layout.align', kind: 'layout-align', why: 'an auto layout the walk records no alignment for' }, { at: 'root.layout.align', kind: 'layout-align', why: 'an auto layout the walk records no alignment for' }], assisted: {} }), JSON.stringify(c.unstated));
  const r = derive({ name: 'Row', id: '9:50', props: { Size: ['sm'] }, variants: [{ ...row('MAX/CENTER'), children: [{ ...row(null).children[0], align: 'MIN/MIN' }] }] });
  ok('…while one it records is written as recorded, and a contract with nothing unread says no `unstated`', r.anatomy.root.layout.align === alignFromFigmaOf('MAX') && r.anatomy.root.layout.crossAlign === alignFromFigmaOf('CENTER') && !('unstated' in r), JSON.stringify([r.anatomy.root.layout, r.unstated]));
}
// stage S3's battery, derive's leg: one row per capability, its layer as the walk records it (plugins/design-system-snapshot/
// code.js) and what the contract must say of it. The capability's Figma property and its source are capabilities.json's, said
// in a failure; the words are Figma's own, lower-cased where the contract writes a word (its sizes, alignment and roles as
// rules.mjs names them). A row: [ids, the layer, the field of its part, the value], then its parent's fields where it needs any
{
  const caps = new Map(require('./capabilities.json').map((c) => [c.id, c]));
  const at = [[0.5, 0, 0.25], [0, 1, 0]], stops = [{ position: 0, color: 'rgb(255 0 0)' }, { position: 0.4, color: 'rgb(0 0 255 / 0.5)' }];
  const paint = (type, more = {}) => ({ type, ...more, transform: at, stops });
  const shadow = (more = {}) => ({ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, spread: 3, color: 'rgb(0 0 0 / 0.2)', ...more });
  const drops = (...ls) => ({ effect: 'literal', effects: ls.map((l) => l.type), effectLayers: ls });
  const text = (more) => ({ type: 'TEXT', text: 'Words here', ...more }), line = (more) => ({ strokes: ['rgb(0 0 0)'], strokeSides: [2, 2, 2, 2], strokeAlign: 'INSIDE', ...more });
  const grid = { columns: 2, rows: 1, columnGap: 16, rowGap: 24, columnSizes: [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }] };
  const inGrid = { layout: 'GRID', grid }, cell = { row: 0, column: 1, rowSpan: 1, columnSpan: 1, alignX: 'CENTER', alignY: 'MAX' }, spanning = { ...cell, column: 0, columnSpan: 2 };
  const literal = { textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular' }, guides = [{ pattern: 'GRID', sectionSize: 8, visible: true, color: { r: 1, g: 0, b: 0, a: 0.1 } }];
  const widths = { widthProfile: 'CUSTOM', variableWidthPoints: [{ position: 0, width: 1 }, { position: 1, width: 0.5 }] };
  const placed = (more) => ({ type: 'INSTANCE', instanceOf: 'Icon', ...more }), notes = [{ text: 'Reads its label', category: 'Accessibility', properties: ['fills'] }];
  const coloured = [{ start: 0, end: 3, fills: ['Color/a'] }, { start: 3, end: 10, fills: ['Color/b'], fillStyle: 'Ink' }];
  const row = (more) => ({ layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', ...more });
  const rows = [
    ['layout-grid', inGrid, 'layout.direction', 'grid'], ['layout-grid', inGrid, 'layout.grid.columns', 2], ['layout-grid', inGrid, 'layout.grid.rows', 1],
    ['grid-track-sizes', inGrid, 'layout.grid.columnSizes', [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }]], ['grid-track-sizes', inGrid, 'layout.grid.rowSizes', [{ type: 'HUG' }]],
    ['grid-gap', inGrid, 'layout.grid.rowGap', 24], ['grid-gap', { ...inGrid, bindings: { gridColumnGap: 'Space/16' } }, 'layout.grid.columnGap', 'Space/16'],
    ['grid-child-span', { cell: spanning }, 'cell.columnSpan', 2, inGrid], ['grid-child-anchor', { cell }, 'cell.column', 1, inGrid], ['grid-child-anchor', { cell }, 'cell.row', 0, inGrid],
    ['grid-child-align', { cell }, 'cell.alignX', 'CENTER', inGrid], ['grid-child-align', { cell }, 'cell.alignY', 'MAX', inGrid],
    ['fill-in-grid', { cell, sizing: 'FILL/FIXED' }, 'width', 'fill', inGrid],
    ['size-fill-cross', { sizing: 'FILL/FIXED' }, 'width', 'fill', { layout: 'VERTICAL', align: 'MIN/MIN' }],
    ['item-spacing', row({ gap: 12 }), 'layout.gap', 12], ['negative-gap', row({ gap: -8 }), 'layout.gap', -8],
    ['item-spacing-auto', row({ align: 'SPACE_BETWEEN/MIN' }), 'layout.align', 'space-between'],
    ['main-align-space-evenly', row({ align: 'SPACE_EVENLY/MIN' }), 'layout.align', 'space-evenly'], ['main-align-space-around', row({ align: 'SPACE_AROUND/MIN' }), 'layout.align', 'space-around'],
    ...[['MIN', 'start'], ['CENTER', 'center'], ['MAX', 'end']].flatMap(([v, want]) => [['main-align-start-center-end', row({ align: `${v}/BASELINE` }), 'layout.align', want], ['cross-align', row({ align: `SPACE_BETWEEN/${v}` }), 'layout.crossAlign', want]]),
    ['cross-align-baseline', row({ align: 'MIN/BASELINE' }), 'layout.crossAlign', 'baseline'],
    ['text-autoresize-width-height', text({ textAutoResize: 'WIDTH_AND_HEIGHT' }), 'autoResize', 'width_and_height'], ['text-autoresize-none', text({ textAutoResize: 'NONE' }), 'autoResize', 'none'],
    ['text-autoresize-truncate', text({ textAutoResize: 'TRUNCATE' }), 'autoResize', 'none'], ['text-autoresize-truncate', text({ textAutoResize: 'TRUNCATE' }), 'truncate', true],
    ['fill-linear', { fills: [paint('GRADIENT_LINEAR', { angle: 90 })] }, 'background', { type: 'GRADIENT_LINEAR', angle: 90, transform: at, stops }],
    ...[['fill-radial', 'GRADIENT_RADIAL'], ['fill-angular', 'GRADIENT_ANGULAR'], ['fill-diamond', 'GRADIENT_DIAMOND']].map(([id, type]) => [id, { fills: [paint(type)] }, 'background', { type, transform: at, stops }]),
    ['gradient-stops', { fills: [paint('GRADIENT_RADIAL')] }, 'background.stops', [{ position: 0, color: 'rgb(255 0 0)' }, { position: 0.4, color: 'rgb(0 0 255 / 0.5)' }]],
    ['bound-gradient-stop', { fills: [{ ...paint('GRADIENT_RADIAL'), stops: [{ position: 0, color: 'Color/start' }, stops[1]] }] }, 'background.stops.0.color', 'Color/start'],
    ['fill-image-fill', { fills: ['IMAGE:FILL'] }, 'background', 'IMAGE:FILL'], ['fill-image-fit', { fills: ['IMAGE:FIT'] }, 'background', 'IMAGE:FIT'],
    ['fill-multiple', { fills: ['Color/under', 'rgb(0 0 0 / 0.1)'] }, 'background', ['Color/under', 'rgb(0 0 0 / 0.1)']],
    ['fill-opacity', { fills: ['rgb(0 128 0 / 0.25)'] }, 'background', 'rgb(0 128 0 / 0.25)'], ['fill-visible', { fills: [] }, 'background', undefined],
    ['stroke-outside', line({ strokeAlign: 'OUTSIDE' }), 'border.align', 'outside'], ['stroke-gradient', line({ strokes: [paint('GRADIENT_ANGULAR')] }), 'border.color', { type: 'GRADIENT_ANGULAR', transform: at, stops }],
    ['stroke-dash', line({ dashed: [4, 2] }), 'border.dash', [4, 2]], ['stroke-multiple', line({ strokes: ['Color/line', 'rgb(0 0 255)'] }), 'border.color', ['Color/line', 'rgb(0 0 255)']],
    ['drop-shadow', drops(shadow()), 'shadow.layers', [{ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, spread: 3, color: 'rgb(0 0 0 / 0.2)' }]],
    ['shadow-multiple', drops(shadow(), shadow({ y: 9 })), 'shadow.layers', [shadow(), shadow({ y: 9 })]],
    ['shadow-behind-node', drops(shadow({ showShadowBehindNode: true })), 'shadow.layers.0.showShadowBehindNode', true], ['shadow-blend', drops(shadow({ blendMode: 'MULTIPLY' })), 'shadow.layers.0.blendMode', 'MULTIPLY'],
    ['shadow-on-text', text(drops(shadow({ spread: 0 }))), 'shadow.layers', [shadow({ spread: 0 })]], ['shadow-on-vector', { type: 'VECTOR', ...drops(shadow({ spread: 0 })) }, 'shadow.layers', [shadow({ spread: 0 })]],
    ['background-blur', drops({ type: 'BACKGROUND_BLUR', blur: 8 }), 'shadow.layers', [{ type: 'BACKGROUND_BLUR', blur: 8 }]],
    ['blend-plus-lighter', { blendMode: 'LINEAR_DODGE' }, 'blend', 'linear_dodge'], ['blend-plus-darker', { blendMode: 'LINEAR_BURN' }, 'blend', 'linear_burn'],
    ['radius-full', { radius: 9999 }, 'radius', 9999],
    ...[['LEFT', 'start'], ['CENTER', 'center'], ['RIGHT', 'end']].map(([v, want]) => ['align-left-center-right', text({ textAlign: v }), 'textAlign', want]), ['align-justified', text({ textAlign: 'JUSTIFIED' }), 'textAlign', 'justify'],
    ['truncation-ending', text({ truncate: true }), 'truncate', true], ['max-lines', text({ truncate: true, maxLines: 3 }), 'maxLines', 3],
    ...[['case-lower', 'LOWER'], ['case-title', 'TITLE'], ['case-small-caps', 'SMALL_CAPS'], ['case-small-caps-forced', 'SMALL_CAPS_FORCED']].map(([id, v]) => [id, text({ textCase: v }), 'textCase', v.toLowerCase()]),
    // (what Figma holds beside the layout, the stroke and the words, in Figma's own words; at its default it is left out)
    ...[['grid-auto-tracks', 'gridAutoTracks', 'ROWS', 'NONE'], ['grid-auto-flow', 'gridItemsPositioning', 'ROW_AUTO_FLOW', 'MANUAL']].flatMap(([id, k, v, none]) => [[id, { layout: 'GRID', grid: { ...grid, [k]: v } }, `layout.grid.${k}`, v], [id, { layout: 'GRID', grid: { ...grid, [k]: none } }, 'layout.grid', grid]]),
    ['align-content', row({ wrap: true, counterAxisAlignContent: 'SPACE_BETWEEN' }), 'layout.counterAxisAlignContent', 'SPACE_BETWEEN'], ['align-content', row({ wrap: true, counterAxisAlignContent: 'AUTO' }), 'layout.counterAxisAlignContent', undefined],
    ['aspect-ratio', { targetAspectRatio: { x: 2, y: 3 } }, 'targetAspectRatio', { x: 2, y: 3 }], ['aspect-ratio', { targetAspectRatio: null }, 'targetAspectRatio', undefined],
    ['stroke-miter', line({ strokeMiterLimit: 10 }), 'border.strokeMiterLimit', 10], ['stroke-style', line({ strokeStyle: 'Edge/strong' }), 'border.strokeStyle', 'Edge/strong'],
    ['stroke-variable-width', line({ variableWidthStrokeProperties: widths }), 'border.variableWidthStrokeProperties', widths], ['stroke-variable-width', line({ variableWidthStrokeProperties: null }), 'border.variableWidthStrokeProperties', undefined],
    ...['ALPHA', 'VECTOR', 'LUMINANCE'].map((v) => ['mask', { mask: true, maskType: v }, 'maskType', v]), ['mask', { mask: true }, 'mask', true], ['mask', { mask: true }, 'maskType', undefined], ['mask', { maskType: 'LUMINANCE' }, 'maskType', undefined],
    ['layout-grids', { layoutGrids: guides }, 'layoutGrids', guides], ['layout-grids', { layoutGrids: [] }, 'layoutGrids', undefined],
    ['leading-trim', text({ ...literal, leadingTrim: 'CAP_HEIGHT' }), 'leadingTrim', 'CAP_HEIGHT'], ['leading-trim', text({ ...literal, leadingTrim: 'NONE' }), 'leadingTrim', undefined],
    ...[literal, { textStyle: 'Body/md' }].flatMap((t) => [['opentype', text({ ...t, openTypeFeatures: { CALT: false, TNUM: true } }), 'openTypeFeatures', { CALT: false, TNUM: true }], ['opentype', text({ ...t, openTypeFeatures: {} }), 'openTypeFeatures', undefined],
      ...[{ type: 'URL', value: 'https://example.com' }, { type: 'NODE', value: '1:2' }].map((v) => ['hyperlink', text({ ...t, hyperlink: v }), 'hyperlink', v]), ['hyperlink', text({ ...t, hyperlink: null }), 'hyperlink', undefined]]),
    // (a paint and an effect that say more than one word, whole, in Figma's own words; a paint one word says stays that word)
    ...[['fill-blend', { type: 'SOLID', color: 'Color/on', blendMode: 'MULTIPLY' }], ['fill-image-crop', { type: 'IMAGE', scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 1, 0]] }], ['fill-image-tile', { type: 'IMAGE', scaleMode: 'TILE', scalingFactor: 0.5 }],
      ['image-filters', { type: 'IMAGE', scaleMode: 'FILL', filters: { contrast: 0.2, saturation: -1 } }], ['image-filters-no-css', { type: 'IMAGE', scaleMode: 'FILL', filters: { exposure: 0.1, temperature: -0.2, tint: 0.3, highlights: -0.4, shadows: 0.5 } }], ['fill-video', { type: 'VIDEO', scaleMode: 'FIT' }], ['fill-image-crop', 'IMAGE:CROP'], ['fill-image-tile', 'IMAGE:TILE'],
      ['fill-pattern', { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 4, y: 0 }, horizontalAlignment: 'START' }], ['color-space', 'color(display-p3 1 0.2 0.1 / 0.5)']]
      .flatMap(([id, v]) => [[id, { fills: [v] }, 'background', v], [id, text({ fills: [v] }), 'color', v], [id, line({ strokes: [v] }), 'border.color', v]]),
    ...[['progressive-blur', { type: 'BACKGROUND_BLUR', blur: 12, blurType: 'PROGRESSIVE', startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }],
      ['noise', { type: 'NOISE', noiseType: 'DUOTONE', noiseSize: 1, density: 0.5, color: '#000000', secondaryColor: '#ffffff', blendMode: 'NORMAL' }], ['noise', { type: 'NOISE', noiseType: 'MULTITONE', noiseSize: { x: 1, y: 2 }, density: 0.5, opacity: 0.4 }],
      ['texture', { type: 'TEXTURE', blur: 3, noiseSize: 2, clipToShape: false }], ['glass', { type: 'GLASS', blur: 8, lightIntensity: 0.5, lightAngle: 45, refraction: 0.3, depth: 10, dispersion: 0.1 }]].map(([id, v]) => [id, { effect: 'literal', effects: [v.type], effectLayers: [v] }, 'shadow.layers', [v]]),
    ...['HORIZONTAL', 'VERTICAL', 'BOTH'].map((v) => ['css-overflow-scroll', { clips: true, overflowDirection: v }, 'overflowDirection', v]), ['css-overflow-scroll', { overflowDirection: 'NONE' }, 'overflowDirection', undefined], ['css-overflow-scroll', { clips: true, overflowDirection: 'BOTH' }, 'overflow', 'hidden'],
    ['instance-scale', placed({ scaleFactor: 1.5 }), 'scaleFactor', 1.5], ['instance-scale', placed({ scaleFactor: 1 }), 'scaleFactor', undefined], ['instance-scale', placed({}), 'scaleFactor', undefined],
    ['annotations', { notes }, 'annotations', notes], ['annotations', { notes: [] }, 'annotations', undefined],
    // (a text's parts, each with what it alone has, in the text part's own fields: one list, its colours in it)
    ['mixed-ranges', text({ textStyle: 'mixed', lineHeight: '16', fontSize: 12, styledTextSegments: [{ start: 0, end: 5, textStyle: 'Body/strong' }, { start: 5, end: 10, textStyle: 'literal', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Bold', fontWeight: 700 }] }), 'styledTextSegments', [{ start: 0, end: 5, typography: 'Body/strong' }, { start: 5, end: 10, typography: 'literal 14/16 bold Inter' }]],
    ['mixed-ranges', text({ ...literal, styledTextSegments: [{ start: 0, end: 5, textDecoration: 'UNDERLINE', textCase: 'ORIGINAL' }, { start: 5, end: 10, textDecoration: 'NONE', textCase: 'UPPER', letterSpacing: '10%', hyperlink: { type: 'URL', value: 'https://example.com' } }] }), 'styledTextSegments', [{ start: 0, end: 5, textDecoration: 'underline' }, { start: 5, end: 10, textCase: 'upper', letterSpacing: 1.2, hyperlink: { type: 'URL', value: 'https://example.com' } }]],
    ...[['styledTextSegments', [{ start: 0, end: 3, textDecoration: 'underline', color: 'Color/a' }, { start: 3, end: 5, textDecoration: 'underline', color: 'Color/b', fillStyle: 'Ink' }, { start: 5, end: 10, color: 'Color/b', fillStyle: 'Ink' }]], ['colorRanges', undefined]].map(([f, want]) => ['mixed-ranges', text({ ...literal, fillRanges: coloured, styledTextSegments: [{ start: 0, end: 5, textDecoration: 'UNDERLINE' }, { start: 5, end: 10, textDecoration: 'NONE' }] }), f, want]),
    ['mixed-ranges', text({ ...literal, fillRanges: coloured }), 'styledTextSegments', undefined],
    ['decoration-strikethrough', text({ textDecoration: 'STRIKETHROUGH' }), 'textDecoration', 'strikethrough'], ['characters', text({}), 'content', 'Words here'],
  ];
  const partOf = (layer, parent = {}) => derive({ name: 'T', id: '9:60', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 400, h: 200, ...parent, children: [{ name: 'W', type: 'FRAME', w: 40, h: 20, ...layer }] }] }).anatomy.w;
  const off = rows.flatMap(([id, layer, field, want, parent]) => {
    const c = caps.get(id), [e, again] = [partOf(layer, parent), partOf(layer, parent)];
    const got = field.split('.').reduce((v, k) => (v == null ? v : v[k]), e);
    return c && c.source && e && isDeepStrictEqual(got, want) && isDeepStrictEqual(e, again) ? [] : [{ id, figma: c && c.figma, source: c && c.source, field, want, got: got === undefined ? 'none' : got }];
  });
  // covers derive: layout-grid grid-track-sizes grid-gap grid-child-span grid-child-anchor grid-child-align fill-in-grid size-fill-cross item-spacing negative-gap item-spacing-auto main-align-start-center-end main-align-space-evenly main-align-space-around cross-align cross-align-baseline
  // covers derive: text-autoresize-width-height text-autoresize-none text-autoresize-truncate align-left-center-right align-justified truncation-ending max-lines case-lower case-title case-small-caps case-small-caps-forced decoration-strikethrough characters
  // covers derive: fill-linear fill-radial fill-angular fill-diamond gradient-stops bound-gradient-stop fill-image-fill fill-image-fit fill-multiple fill-opacity fill-visible stroke-outside stroke-gradient stroke-dash stroke-multiple
  // covers derive: grid-auto-tracks grid-auto-flow align-content aspect-ratio stroke-miter stroke-style stroke-variable-width mask layout-grids leading-trim opentype hyperlink
  // covers derive: fill-blend fill-image-crop fill-image-tile image-filters image-filters-no-css fill-video color-space progressive-blur noise texture glass css-overflow-scroll instance-scale annotations mixed-ranges
  // covers derive: drop-shadow shadow-multiple shadow-behind-node shadow-blend shadow-on-text shadow-on-vector background-blur blend-plus-lighter blend-plus-darker radius-full
  ok('each capability the walk records on a layer is on its part in the contract, as Figma states it, the same twice', !off.length, JSON.stringify(off, null, 1));
  // the same facts where one variant states them and the other holds Figma's default: the change says both ways
  const two = (field, on, more = {}) => [[{}, on], [on, {}]].map((o) => derive({ name: 'T', id: '9:63', props: { State: ['A', 'B'] }, variants: o.map((x, i) => ({ name: `State=${'AB'[i]}`, type: 'COMPONENT', w: 400, h: 200, children: [{ name: 'W', type: 'FRAME', w: 40, h: 20, ...more, ...x }] })) }).variants.map((v) => v.set[`w.${field}`]));
  const url = { type: 'URL', value: 'https://example.com' };
  ok('…and a variant that alone holds one, or alone does not, says so', isDeepStrictEqual([two('targetAspectRatio', { targetAspectRatio: { x: 2, y: 3 } }), two('layoutGrids', { layoutGrids: guides }), two('hyperlink', { hyperlink: url }, text(literal)), two('leadingTrim', { leadingTrim: 'CAP_HEIGHT' }, text(literal)), two('border', { strokeStyle: 'Edge/strong' }, line({}))],
    [[[{ x: 2, y: 3 }], [null]], [[guides], [null]], [[url], [null]], [['CAP_HEIGHT'], [null]], [[{ color: 'rgb(0 0 0)', width: 2, strokeStyle: 'Edge/strong' }], [{ color: 'rgb(0 0 0)', width: 2 }]]]));
  // a variable font's axes (the walk's variationSettings, FontName's own) are the typography's, by its fields where the one
  // string cannot say them: a weight its face's name gives, no slant and a normal width (CSS Fonts 4, font-width normal is
  // 100%) are what the string says already; one with no stated value (null) is a gap, as is one on a text its style names
  { const letters = { type: 'TEXT', text: 'Ab', textStyle: 'literal', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Regular', fontWeight: 400, lineHeight: 20, textAlign: 'LEFT' };
    const of = (more) => { const c = derive({ name: 'T', id: '9:64', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 90, h: 20, children: [{ name: 'W', w: 80, h: 20, ...letters, ...more }] }] }); return [c.anatomy.w.typography, ((c.unstated || {}).gaps || []).map((g) => `${g.at} ${g.kind}`)]; };
    const by = (more) => ({ fontFamily: 'Inter', fontSize: 14, fontWeight: 400, lineHeight: 20, ...more }), plain = 'literal 14/20 regular Inter';
    const got = [of({ variationSettings: { GRAD: 80, slnt: -10, wght: 400 } }), of({ fontWeight: 650, variationSettings: { slnt: 0, wght: 650 } }), of({ variationSettings: { ital: 0, slnt: 0, wdth: 100, wght: 400 } }), of({ fontStyle: 'Condensed', variationSettings: { wdth: 75, wght: 400 } }), of({ fontStyle: 'Italic', variationSettings: { slnt: 0 } })];
    // covers derive: css-font-variation
    ok('a text\'s font axes are its typography\'s variationSettings, by its fields; those the string says already leave it as it was', isDeepStrictEqual(got, [[by({ variationSettings: { GRAD: 80, slnt: -10 } }), []], [by({ variationSettings: { wght: 650 } }), []], [plain, []], [by({ variationSettings: { wdth: 75 } }), []], [by({ italic: true, variationSettings: { slnt: 0 } }), []]]), JSON.stringify(got));
    const unsaid = [of({ variationSettings: { opsz: null, slnt: 0, wght: 400 } }), of({ textStyle: 'Body/md', variationSettings: { slnt: -10, wght: 400 } }), of({ textStyle: 'Body/md', variationSettings: { slnt: 0, wght: 400 } }), of({ textStyle: 'Body/md', fontWeight: 650, variationSettings: { wght: 650 } })];
    ok('…an axis with no stated value is a gap, never a default, and so is one a text style gives, its weight too; a style\'s upright face is none', isDeepStrictEqual(unsaid, [[plain, ['w.typography font-axis']], ['Body/md', ['w.typography text-style-axes']], ['Body/md', []], ['Body/md', ['w.typography text-style-axes']]]), JSON.stringify(unsaid));
    const bound = of({ bindings: { fontSize: 'Type/size' }, variationSettings: { GRAD: 80 } })[0], runs = derive({ name: 'T', id: '9:64', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 90, h: 20, children: [{ name: 'W', w: 80, h: 20, ...letters, fontFamily: undefined, fontStyle: undefined, styledTextSegments: [0, -10].map((slnt, i) => ({ start: i, end: i + 1, fontFamily: 'Inter', fontStyle: 'Regular', variationSettings: { slnt } })) }] }] }).anatomy.w.styledTextSegments;
    ok('…beside a field bound to a variable, and on each part of a text whose parts differ in one', isDeepStrictEqual([bound, runs], [by({ fontSize: 'Type/size', variationSettings: { GRAD: 80 } }), [{ start: 0, end: 1, typography: plain }, { start: 1, end: 2, typography: by({ variationSettings: { slnt: -10 } }) }]]), JSON.stringify([bound, runs])); }
  // a vector's miter limit is SVG's stroke-miterlimit, which a reading from code states: one that differs is an override
  { const edge = (more) => ({ kind: 'graphic', paths: [{ windingRule: 'NONE', data: 'M 0 0 L 9 9' }], border: { color: 'C/edge', width: 1, ...more } });
    const m = { contract: 1, component: 'Main', props: {}, variants: [], anatomy: { root: { kind: 'container' }, v: { ...edge({ strokeMiterLimit: 10 }), parent: 'root' } } };
    const read = (more) => { const A = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Main' }, 'i/v': { ...edge(more), parent: 'i' } }; ownInsides(A, (n) => (n === 'Main' ? m : null), { reading: true }); return (A['i/v'] || { border: null }).border; };
    // covers derive: stroke-miter
    ok('a placed vector read from code at another miter limit than its component\'s says so; at the same it says nothing', isDeepStrictEqual([(read({ strokeMiterLimit: 2 }) || {}).strokeMiterLimit, read({ strokeMiterLimit: 10 })], [2, null]), JSON.stringify([read({ strokeMiterLimit: 2 }), read({ strokeMiterLimit: 10 })])); }
  // an instance restates none of its component's ratio or guides; and what no CSS states of a layer in it (guides, a
  // stroke's style, miter limit and width along the path) is no difference in a reading from code, and is one in Figma's
  { const root = { kind: 'container', targetAspectRatio: { x: 2, y: 3 }, layoutGrids: guides }, border = { color: 'C/edge', width: 1 };
    const m = { contract: 1, component: 'Main', props: {}, variants: [], anatomy: { root, box: { kind: 'container', parent: 'root', layoutGrids: guides, border: { ...border, strokeStyle: 'Edge', strokeMiterLimit: 10, variableWidthStrokeProperties: widths } } } };
    const read = (reading) => { const A = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Main' }, 'i/box': { kind: 'container', parent: 'i', border } }; ownInsides(A, (n) => (n === 'Main' ? m : null), { reading }); return Object.keys(A); };
    const placed = ownStyling({ i: { kind: 'instance', component: 'Main', targetAspectRatio: { x: 2, y: 3 }, layoutGrids: guides } }, (n) => (n === 'Main' ? m : null)).i;
    ok('…an instance leaves its component\'s ratio and guides to it, and a reading from code is held to none of the facts CSS cannot state', isDeepStrictEqual(placed, { kind: 'instance', component: 'Main' }) && !read(true).includes('i/box') && read(false).includes('i/box'), JSON.stringify([placed, read(true), read(false)])); }
  // what an instance, or a layer in it, has cleared of its component's ratio, guides or scrolling is said none, as a
  // cleared stroke is, never left to read as the component's; one that still has them says nothing
  { const facts = { targetAspectRatio: { x: 2, y: 3 }, layoutGrids: guides, overflowDirection: 'BOTH', reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }] }, none = { targetAspectRatio: 'none', layoutGrids: 'none', overflowDirection: 'none', reactions: 'none' };
    const inner = (more) => ({ name: 'Box', type: 'FRAME', w: 20, h: 20, fills: ['Color/box'], ...more });
    const main = derive({ name: 'Main', id: '9:70', key: 'k-main', props: {}, variants: [{ name: 'Main', type: 'COMPONENT', w: 40, h: 40, ...facts, children: [inner(facts)] }] });
    const holding = (own, its) => derive({ name: 'Holder', id: '9:71', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', w: 80, h: 80, children: [{ name: 'M', type: 'INSTANCE', instanceOf: 'Main', instanceOfKey: 'k-main', w: 40, h: 40, ...own, children: [inner(its)] }] }] }, ['Main'], { mains: (nm) => (nm === 'Main' ? main : null) }).anatomy;
    const said = (e) => Object.fromEntries(Object.keys(facts).filter((k) => e && e[k] !== undefined).map((k) => [k, e[k]]));
    const gone = holding({}, {}), kept = holding(facts, facts);
    ok('an instance, or a layer in it, that cleared its component\'s ratio, guides, scrolling or reactions says none; one that has them restates nothing', isDeepStrictEqual([said(gone.m), said(gone['m/box'])], [none, none]) && isDeepStrictEqual([said(kept.m), kept['m/box']], [{}, undefined]), JSON.stringify([gone, kept]));
    // (a note is kept on the layer it was written on, so a placed layer without its component's is no change of it)
    const noted = derive({ name: 'Main', id: '9:70', key: 'k-main', props: {}, variants: [{ name: 'Main', type: 'COMPONENT', w: 40, h: 40, children: [inner({ notes })] }] });
    const plainIn = derive({ name: 'Holder', id: '9:71', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', w: 80, h: 80, children: [{ name: 'M', type: 'INSTANCE', instanceOf: 'Main', instanceOfKey: 'k-main', w: 40, h: 40, children: [inner({})] }] }] }, ['Main'], { mains: (nm) => (nm === 'Main' ? noted : null) }).anatomy;
    ok('…and one without its component\'s annotation is that component\'s, no override', !('m/box' in plainIn), JSON.stringify(plainIn)); }
  // a layer placed in a component is drawn there in one blend, and set back by the outer instance to its own component's:
  // said, whatever blend the component between gave it (a blend mode of its own, not only one set back to pass-through)
  { const c = (name, key, more) => ({ name, id: `9:${key}`, key, props: {}, variants: [{ name, type: 'COMPONENT', w: 40, h: 40, ...more }] }), put = (name, key, more) => ({ name, type: 'INSTANCE', instanceOf: name, instanceOfKey: key, w: 40, h: 40, ...more });
    const made = {}, mains = (nm) => made[nm] || null, make = (spec) => (made[spec.name] = derive(spec, Object.keys(made), { mains }));
    make(c('Leaf', 'k-leaf', { blendMode: 'SCREEN' })); make(c('Mid', 'k-mid', { children: [put('Leaf', 'k-leaf', { blendMode: 'MULTIPLY' })] }));
    const placed = (blendMode) => (make(c('Holder', 'k-holder', { children: [put('Mid', 'k-mid', { children: [put('Leaf', 'k-leaf', { blendMode })] })] })).anatomy['mid/leaf'] || {}).blend;
    ok('a layer an outer instance sets back to its own component\'s blend, from another its component gave it, says that blend; one left as its component drew it says none', isDeepStrictEqual([placed('SCREEN'), placed('MULTIPLY')], ['screen', undefined]), JSON.stringify([placed('SCREEN'), placed('MULTIPLY'), made])); }
  { const c = derive({ name: 'T', id: '9:74', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, children: [text({ textStyle: 'mixed', styledTextSegments: [{ start: 0, end: 4, textStyle: 'Body/strong' }, { start: 4, end: 9, textStyle: 'literal', fontSize: 14 }] })] }] });
    ok('a part of a text whose line height or face the walk leaves out is a gap on that text, never a guessed face', isDeepStrictEqual(((c.unstated || {}).gaps || []).map((g) => [g.at.replace(/^.*\./, ''), g.kind]), [['styledTextSegments', 'text-run']]), JSON.stringify(c)); }
  // a walk older than the release that records them: the facts it could not read are said, once; a walk of that release,
  // or a newer one, says none
  const LAST = Object.keys(require('./derive.cjs').FACTS)[0]; // the newest release FACTS names: a walk of it leaves nothing unread
  { const plain = { name: 'T', id: '9:72', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20 }] }, saidAt = (release) => (derive(plain, [], { release }).unstated || { gaps: [] }).gaps.map((g) => [g.at, g.kind]);
    ok('a snapshot older than the walk that records a fact says the fact unread, never Figma\'s default', isDeepStrictEqual([saidAt('0.144.1'), saidAt('0.145.0'), saidAt(LAST)], [[['root', 'walk-release']], [['root', 'walk-release']], []]) && /targetAspectRatio/.test((derive(plain, [], { release: '0.144.1' }).unstated || { gaps: [{}] }).gaps[0].why), JSON.stringify([saidAt('0.144.1'), saidAt('0.145.0')])); }
  // …and what that release is comes from the stored reading itself: its file's own, else the oldest of the store's
  { const { deriveOptions, deriveOptionsFor } = require('../snapshot/projects.cjs'), ctx = { libraries: { K: { tokens: {} }, N: { tokens: {} } } }, stored = { _meta: { plugin: LAST, sources: { K: { plugin: '0.144.1' }, N: { plugin: LAST } } } };
    const gapsOf = (file, tokens) => (derive({ name: 'T', id: '9:72', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20 }] }, [], deriveOptions(ctx, file, tokens)).unstated || { gaps: [] }).gaps.map((g) => g.kind);
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'walk-release-')), was = console.warn; let alone;
    fs.mkdirSync(path.join(home, 'components')); fs.writeFileSync(path.join(home, 'tokens.json'), JSON.stringify(stored));
    console.warn = () => {}; try { alone = deriveOptionsFor(path.join(home, 'components'))('t').release; } finally { console.warn = was; fs.rmSync(home, { recursive: true, force: true }); }
    ok('derive\'s options carry the release of the walk that took the component\'s file, so an older reading says its gap once, and one with no release recorded, or whose tokens file does not read, says that no absence can be told; a caller that names no tokens is told nothing',
      isDeepStrictEqual([gapsOf('K', stored), gapsOf('N', stored), gapsOf('K', { _meta: {} }), gapsOf('K', null), gapsOf('K'), alone], [['walk-release'], [], ['walk-release'], ['walk-release'], [], '0.144.1']), JSON.stringify([gapsOf('K', stored), gapsOf('N', stored), gapsOf('K', { _meta: {} }), alone])); }
  // an absence is the placer's word only where its own walk recorded the key and Figma gave it: a component walked later
  // than the one placing it, or a read refused on the placed layer, leaves the field unsaid, never `none`
  const gapsIn = (c) => (c.unstated || { gaps: [] }).gaps;
  { const facts = { blendMode: 'NORMAL', targetAspectRatio: { x: 2, y: 3 }, layoutGrids: [{ pattern: 'GRID', sectionSize: 8 }], overflowDirection: 'BOTH', reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }], hiddenFills: [{ at: 0, paint: 'Ink' }] }, ALL = ['blend', 'targetAspectRatio', 'layoutGrids', 'overflowDirection', 'reactions', 'hiddenFills', 'modes'];
    const box = (more) => ({ name: 'Box', type: 'FRAME', w: 20, h: 20, fills: ['Color/box'], ...more });
    const main = derive({ name: 'Main', id: '9:90', key: 'k-main', props: {}, variants: [{ name: 'Main', type: 'COMPONENT', w: 40, h: 40, ...facts, modes: { Theme: 'Dark' }, children: [box({ ...facts, modes: { Theme: 'Dark' } })] }] }, [], { release: LAST });
    const over = (release, own = {}, its = {}) => derive({ name: 'Holder', id: '9:91', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', w: 80, h: 80, children: [{ name: 'M', type: 'INSTANCE', instanceOf: 'Main', instanceOfKey: 'k-main', w: 40, h: 40, ...own, children: [box(its)] }] }] }, ['Main'], { mains: (nm) => (nm === 'Main' ? main : null), release });
    const none = (e) => ALL.filter((f) => JSON.stringify((e || {})[f] || '').includes('none')), at = (c) => [none(c.anatomy.m), none(c.anatomy['m/box'])];
    const old = over('0.144.2', { modes: { Theme: 'Dark' } }, { modes: { Theme: 'Dark' } }), now = over(LAST), mid = over('0.145.0'), red = over('0.144.2', {}, { fills: ['Color/other'], modes: { Theme: 'Dark' } });
    ok('a field the placing component\'s walk did not record yet is unsaid on the instance and on a layer in it, never none; from the release that records it, its absence is said',
      isDeepStrictEqual([at(old), 'm/box' in old.anatomy, at(now), at(mid)[0], at(red)[1]], [[[], []], false, [ALL, ALL], ALL.filter((f) => f !== 'hiddenFills'), []]), JSON.stringify([at(old), old.anatomy, at(now), at(mid), at(red)]));
    const why = { reactions: 'not available', modes: 'C:1: not available' }, shut = over(LAST, { unread: why }, { unread: why }), rest = ALL.filter((f) => !(f in why));
    ok('a field Figma refused on an instance, or on a layer in it, is its gap alone, never none too', isDeepStrictEqual(at(shut), [rest, rest]) && ['m.reactions', 'm.modes', 'm/box.reactions', 'm/box.modes'].every((x) => gapsIn(shut).some((g) => g.at === x && g.kind === 'figma-refused')), JSON.stringify([at(shut), shut.unstated]));
    // (a snapshot that states no release: `release: null`, as its reader says it; a caller that hands none asks nothing)
    const blank = over(null), gaps = gapsIn(blank).filter((g) => g.kind === 'walk-release');
    ok('a snapshot that states no release says once that its absences cannot be told, and none of them as none', gaps.length === 1 && /states no release/.test(gaps[0].why) && isDeepStrictEqual(at(blank), [[], []]), JSON.stringify([at(blank), blank.unstated]));
    const before = (release) => (gapsIn(over(release)).find((g) => g.kind === 'walk-release') || { why: '' }).why;
    ok('…and what the walk began recording before 0.145.0 is named unread in a snapshot older than that', /strokeJoin/.test(before('0.143.0')) && !/strokeJoin/.test(before('0.144.0')) && /fillRanges/.test(before('0.130.9')) && !/fillRanges/.test(before('0.131.0')), before('0.130.9')); }
  // every key the walk writes is one it wrote at 0.144.1 (KEPT, that release's own keys: history, never added to) or a
  // fact derive says is unread before the release it names (FACTS)
  { const KEPT = new Set('absolute align alignX alignY angle arc bindings blendMode blur blurType bound cap category cell children clips collections color column columnGap columnSizes columnSpan columns constraint constraints crossGap cut dashed data effect effectLayers effects end exports exposed fillRanges fillRotation fillStyle fills firstOnTop flip fontFamily fontSize fontStyle foreign format gap glyph glyphAtDefault glyphCollection grid h hangingList hangingPunctuation id index inner instanceOf instanceOfId instanceOfKey layout letterSpacing lineHeight listSpacing listType mask maxHeight maxLines maxWidth minHeight minWidth modeIds modes name notes opacity outline overrides pad paragraphIndent paragraphSpacing paths place position properties props radius rotation row rowGap rowSizes rowSpan rows scaleFactor showShadowBehindNode sizing smoothing spread start stops strokeAlign strokeCap strokeJoin strokeSides strokes strokesInLayout suffix swaps text textAlign textAlignVertical textAutoResize textCase textDecoration textDecorationColor textDecorationOffset textDecorationSkipInk textDecorationStyle textDecorationThickness textStyle textWrapStyle transform truncate type value variables vertexRadii visual w windingRule wrap x y'.split(' '));
    // (keys inside a fact listed, or of no layer: a reaction's, a text part's, a hidden fill's, what a source or a destination names, a walk's own locals)
    const INSIDE = new Set(['trigger', 'actions', 'list', 'ids', 'at', 'paint', 'component', 'variant', 'layer']);
    const code = fs.readFileSync(new URL('../../plugins/design-system-snapshot/code.js', import.meta.url), 'utf8'), { FACTS } = require('./derive.cjs');
    const drift = (src) => { const { keys, nested } = walkKeys(src), wrote = new Set([...keys, ...nested]), at = /^const VERSION = '([\d.]+)'/m.exec(src)[1], since = Object.entries(FACTS || {}).flatMap(([r, l]) => l.map((k) => [k.split(' ')[0], r]));
      return [...[...wrote].filter((k) => !KEPT.has(k) && !INSIDE.has(k) && !since.some(([x]) => x === k)).map((k) => `${k} is not in FACTS`),
        ...since.filter(([k, r]) => !KEPT.has(k) && wrote.has(k) === versionLess(at, r)).map(([k, r]) => `${k} is not the walk's from ${r}`)]; };
    const planted = code.replace("if ('blendMode' in n", "o.plantedFact = 1;\n  if ('blendMode' in n");
    ok('a key the walk gains is a fact derive says unread in an older snapshot, under the release that records it', !drift(code).length && isDeepStrictEqual(drift(planted), ['plantedFact is not in FACTS']), JSON.stringify([drift(code), drift(planted)])); }
  // a variable's facts stay in the token file; what the contract owes is the name, and the collection where two hold it,
  // by which each is found there; a component's guidance stays in the snapshot
  { const tokens = [{ name: 'Brand', modes: ['Light', 'Dark'], values: { Light: { 'Color/on': '#111111' }, Dark: { 'Color/on': '#eeeeee' } }, alias: { Light: { 'Color/on': 'Ink/900' }, Dark: { 'Color/on': 'Ink/100' } }, scopes: { 'Color/on': ['FRAME_FILL'] }, codeSyntax: { 'Color/on': { WEB: 'color-on' } }, hidden: ['Color/on'] },
      { name: 'Other', modes: ['Base'], values: { Base: { 'Color/on': '#ff0000' } }, alias: { Base: {} }, scopes: { 'Color/on': ['STROKE_COLOR'] }, codeSyntax: {}, hidden: [] }];
    const e = partOf({ fills: ['Color/on'], collections: { 'Color/on': 'Brand' } }), v = e.background, c = tokens.find((x) => x.name === (e.collections || {})[v]) || {};
    // covers derive: var-alias var-modes var-scopes var-code-syntax var-hidden
    ok('a bound variable is named with its collection, so its modes, alias, scopes, code syntax and hiding are found in the token file, none of them held in the contract',
      isDeepStrictEqual([c.modes && c.modes.map((m) => [c.values[m][v], c.alias[m][v]]), c.scopes && c.scopes[v], c.codeSyntax && c.codeSyntax[v], c.hidden], [[['#111111', 'Ink/900'], ['#eeeeee', 'Ink/100']], ['FRAME_FILL'], { WEB: 'color-on' }, ['Color/on']]) && isDeepStrictEqual(Object.keys(e).sort(), ['background', 'collections', 'height', 'kind', 'order', 'parent', 'width'].filter((k) => k in e)), JSON.stringify(e));
    const bare = { name: 'T', id: '9:73', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20 }] };
    // covers derive: description
    ok('a component\'s description and documentation links stay in the snapshot: the contract is the same with and without them', isDeepStrictEqual(derive({ ...bare, description: 'Use it once', documentationLinks: [{ uri: 'https://example.com' }] }), derive(bare))); }
  // what the walk of 0.146.0 wrote over a made-up component, word for word (its code run in a stand-in Figma): each key is
  // on the part or a gap
  { const walked = JSON.parse('{"name":"Card","id":"9:80","key":"card","props":{},"variants":[{"name":"Card","type":"COMPONENT","id":"9:80","w":400,"h":400,"children":[{"name":"Pattern off","type":"FRAME","w":40,"h":20,"id":"1:4","x":0,"y":0,"index":3,"fills":["Ink"],"hiddenFills":[{"at":0,"paint":{"type":"PATTERN","tileType":"RECTANGULAR","scalingFactor":0.5,"spacing":{"x":4,"y":8},"horizontalAlignment":"CENTER","verticalAlignment":"START"}}],"children":[]},{"name":"Off","type":"FRAME","w":40,"h":20,"id":"1:6","x":0,"y":0,"index":5,"fills":["#000000"],"hiddenFills":[{"at":0,"paint":"Ink"},{"at":2,"paint":{"type":"IMAGE","scaleMode":"FILL","opacity":0.5}}],"children":[]},{"name":"All off","type":"FRAME","w":40,"h":20,"id":"1:7","x":0,"y":0,"index":6,"hiddenFills":[{"at":0,"paint":"Ink"}],"children":[]},{"name":"Text off","type":"TEXT","w":40,"h":20,"id":"1:8","x":0,"y":0,"index":7,"sizing":"HUG/HUG","fills":["#000000"],"hiddenFills":[{"at":0,"paint":"Ink"}],"text":"Read more","textStyle":"literal","fontSize":14,"fontFamily":"Inter","fontStyle":"Regular","fontWeight":400,"textAlign":"LEFT","textAutoResize":"WIDTH_AND_HEIGHT","lineHeight":"20","children":[]},{"name":"Stroke off","type":"FRAME","w":40,"h":20,"id":"1:11","x":0,"y":0,"index":10,"strokes":[],"strokeSides":[1,1,1,1],"strokeAlign":"INSIDE","strokeStyle":"Border/default","children":[]},{"name":"Styled OT","type":"TEXT","w":40,"h":20,"id":"1:13","x":0,"y":0,"index":12,"sizing":"HUG/HUG","fills":["Ink"],"text":"Read more","textStyle":"Body/strong","textAlign":"LEFT","textAutoResize":"WIDTH_AND_HEIGHT","leadingTrim":"CAP_HEIGHT","lineHeight":"20","children":[]},{"name":"Scroll hidden","type":"FRAME","w":40,"h":20,"id":"1:30","x":0,"y":0,"index":24,"overflowDirection":"VERTICAL","numberOfFixedChildren":2,"children":[{"name":"Body2","type":"FRAME","w":40,"h":20,"id":"1:27","x":0,"y":0,"index":0,"children":[]},{"name":"Bar2","type":"FRAME","w":40,"h":20,"id":"1:28","x":0,"y":0,"index":1,"scrollBehavior":"FIXED","children":[]}]}]}]}');
    const c = derive(walked), a = c.anatomy, by = (name) => walked.variants[0].children.find((n) => n.name === name), gaps = ((c.unstated || {}).gaps || []).map((g) => [g.at, g.kind]);
    // covers derive: fill-visible
    ok('a paint switched off is on its part with its place in the list, never in what the part draws; a pattern there that names nothing is a gap', isDeepStrictEqual([['patternOff', 'Pattern off'], ['off', 'Off'], ['allOff', 'All off'], ['textOff', 'Text off']].map(([id]) => a[id].hiddenFills), ['Pattern off', 'Off', 'All off', 'Text off'].map((n) => by(n).hiddenFills)) && by('Off').hiddenFills.length === 2
      && isDeepStrictEqual([a.off.background, a.allOff.background], ['#000000', undefined]) && gaps.some((g) => isDeepStrictEqual(g, ['patternOff.hiddenFills', 'pattern-source'])), JSON.stringify([a, gaps]));
    ok('a stroke style on a stroke that draws nothing, a style\'s leading trim and a hidden child held as its frame scrolls are gaps', ['strokeOff.border stroke-style', 'styledOT.leadingTrim text-style-trim', 'scrollHidden.position fixed-children'].every((g) => gaps.some((x) => x.join(' ') === g)), JSON.stringify(gaps)); }
  // a placed component's reactions, walked: a layer inside an instance is named by no path from the outer component, so
  // its destination is unread, not another; one led to a layer outside, and one taken off, are the instance's own
  { const [inner, outer] = JSON.parse('[{"name":"P/Inner","figmaName":"Inner","id":"1:900","page":"P","description":"","props":{},"variants":[{"name":"Inner","type":"COMPONENT","w":40,"h":20,"id":"1:900","reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"End"},"navigation":"SCROLL_TO"}]}],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"1:3","x":0,"y":0,"index":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"End"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"1:2","x":0,"y":0,"index":1,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"1:4","x":0,"y":0,"index":2,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"component":"inner"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]}],"variables":{"Ink":{"id":"V:Ink","key":"kInk","collectionId":"C:t"}},"key":"inner"},{"name":"P/Outer","figmaName":"Outer","id":"1:19","page":"P","description":"","props":{},"variants":[{"name":"Outer","type":"COMPONENT","w":400,"h":400,"id":"1:19","children":[{"name":"Same","type":"INSTANCE","w":40,"h":20,"id":"2:1","x":0,"y":0,"index":0,"sizing":"FIXED/FIXED","reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","navigation":"SCROLL_TO"}]}],"instanceOf":"P/Inner","instanceOfKey":"inner","instanceOfId":"1:900","props":{},"overrides":["fills","fills","fills"],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"I2:1;Go","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"I2:1;End","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"I2:1;Self","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"Same"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]},{"name":"Moved","type":"INSTANCE","w":40,"h":20,"id":"2:2","x":0,"y":0,"index":1,"sizing":"FIXED/FIXED","reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","navigation":"SCROLL_TO"}]}],"instanceOf":"P/Inner","instanceOfKey":"inner","instanceOfId":"1:900","props":{},"overrides":["fills","fills","fills"],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"I2:2;Go","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"After"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"I2:2;End","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"I2:2;Self","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"Moved"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]},{"name":"Cleared","type":"INSTANCE","w":40,"h":20,"id":"2:3","x":0,"y":0,"index":2,"sizing":"FIXED/FIXED","instanceOf":"P/Inner","instanceOfKey":"inner","instanceOfId":"1:900","props":{},"overrides":["fills","fills","fills"],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"I2:3;Go","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"I2:3;End","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"I2:3;Self","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"Cleared"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]},{"name":"After","type":"FRAME","w":40,"h":20,"id":"1:6","x":0,"y":0,"index":3,"children":[]}]}],"variables":{"Ink":{"id":"V:Ink","key":"kInk","collectionId":"C:t"}},"key":"outer"}]'), M = derive(inner), mains = (n, k) => (k === 'inner' ? M : null), c = derive(outer, [], { mains }), a = c.anatomy;
    const to = (layer) => { const s = structuredClone(outer), i = structuredClone(inner); i.variants[0].reactions[0].actions[0].destination = { component: 'inner' }; s.variants[0].children[0].reactions[0].actions[0].destination = { layer }; const m = derive(i); return derive(s, [], { mains: (n, k) => (k === 'inner' ? m : null) }).anatomy.same.reactions; };
    // covers derive: reactions
    ok('an instance whose reactions lead where its component\'s do says none of its own, the instance itself its component there; another layer, or none, is its override', isDeepStrictEqual([a.same.reactions, 'same/go' in a, a.moved.reactions, a['moved/go'].reactions[0].actions[0].destination, a.cleared.reactions, a['cleared/go'].reactions], [undefined, false, undefined, { layer: 'After' }, 'none', 'none'])
      && to('Same') === undefined && isDeepStrictEqual(to('Moved')[0].actions[0].destination, { layer: 'Moved' }) && ((c.unstated || {}).gaps || []).some((g) => g.at === 'same.reactions' && g.kind === 'reaction-destination'), JSON.stringify([a, to('Same'), to('Moved')])); }
  // …and of a set, whose variant the walk names by the set's key and the variant's own name (code.js placeOf): the instance
  // is the variant it is placed at, and one led to itself where its component leads to another variant is an override
  { const go = (destination) => [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destination, navigation: 'SCROLL_TO' }] }], at = (v) => ({ component: 'k-set', variant: `State=${v}, Size=S` });
    const M = derive({ name: 'Set', id: '9:81', key: 'k-set', props: { State: ['Off', 'On'], Size: ['S'] }, variants: ['Off', 'On'].map((v) => ({ name: `State=${v}, Size=S`, type: 'COMPONENT', w: 40, h: 20, reactions: go(at(v)), children: [{ name: 'Self', type: 'FRAME', w: 10, h: 10, reactions: go(at(v)) }, { name: 'Off', type: 'FRAME', w: 10, h: 10, reactions: go(at('Off')) }] })) });
    const placed = (State, more) => derive({ name: 'Page', id: '9:82', props: {}, variants: [{ name: 'Page', type: 'COMPONENT', w: 90, h: 90, children: [{ name: 'Same', type: 'INSTANCE', w: 40, h: 20, instanceOf: 'Set', instanceOfKey: 'k-set', props: { State, Size: 'S' }, reactions: go({ layer: 'Same' }), children: [{ name: 'Self', type: 'FRAME', w: 10, h: 10, reactions: go({ layer: 'Same' }) }, { name: 'Off', type: 'FRAME', w: 10, h: 10, reactions: go(more) }] }] }] }, ['Set'], { mains: (_, k) => (k === 'k-set' ? M : null) }).anatomy;
    const on = placed('On', at('Off')), off = placed('Off', { layer: 'Same' }), turned = placed('On', { layer: 'Same' });
    // covers derive: reactions
    ok('an instance of a set led to itself where its component\'s variant leads to itself says no reaction of its own, at each variant; led to itself where that leads to another variant, it does', [on, off].every((a) => a.same.reactions === undefined && !('same/self' in a) && !('same/off' in a))
      && turned.same.reactions === undefined && isDeepStrictEqual((turned['same/off'] || {}).reactions, go({ layer: 'Same' })), JSON.stringify([on, off, turned])); }
  // a contract started in the editor or read from code states none of what only Figma's walk records: absent there is
  // unread, so neither an instance over it nor a reading from code over a design's says them cleared; the design's own does
  { const facts = { reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }], hiddenFills: [{ at: 0, paint: { type: 'SOLID', color: 'Ink' } }] }, NEW = ['reactions', 'hiddenFills', 'position'];
    const main = (own) => ({ name: 'Start', key: 'k-start', props: {}, anatomy: { root: { kind: 'container', background: 'Ink', ...own }, bar: { kind: 'container', parent: 'root', order: 0, background: 'Ink', ...own, ...(own && { position: 'sticky' }) } } });
    const placed = { name: 'Page', id: '9:83', props: {}, variants: [{ name: 'Page', type: 'COMPONENT', w: 90, h: 90, children: [{ name: 'It', type: 'INSTANCE', w: 40, h: 20, instanceOf: 'Start', instanceOfKey: 'k-start', fills: ['Ink'], children: [{ name: 'Bar', type: 'FRAME', w: 40, h: 20, fills: ['Paper'] }] }] }] };
    const over = (own) => derive(placed, ['Start'], { mains: () => main(own) }).anatomy, said = (A) => Object.entries(A).flatMap(([id, e]) => NEW.filter((f) => f in e).map((f) => `${id}.${f} ${JSON.stringify(e[f])}`));
    const read = { root: { kind: 'container' }, it: { kind: 'instance', parent: 'root', component: 'Start', key: 'k-start' }, 'it/bar': { kind: 'container', parent: 'it', order: 0, background: 'Paper' } };
    ownInsides(read, () => main(facts), { partial: true, reading: true });
    // covers derive: reactions fill-visible css-fixed
    ok('what only Figma records is absent, never none, over a contract started in the editor or in code and in a reading from code; a design that took it off says none', isDeepStrictEqual([said(expand(main(), {})), said(over()), said(read)], [[], [], []]) && 'it/bar' in read
      && ['it.reactions "none"', 'it/bar.reactions "none"'].every((x) => said(over(facts)).includes(x)), JSON.stringify([said(expand(main(), {})), said(over()), said(read), said(over(facts)), read])); }
  // a scroller's reading states its scrolling (a box of its own holds its fixed parts), so one that lost it differs from its
  // component's; one that states it, and nothing else of its own, is cut
  { const M = { name: 'Pane', key: 'k-pane', props: {}, anatomy: { root: { kind: 'container' }, body: { kind: 'container', parent: 'root', order: 0, background: 'Ink', overflowDirection: 'VERTICAL' } } };
    const after = (own) => { const A = { root: { kind: 'container' }, it: { kind: 'instance', parent: 'root', component: 'Pane', key: 'k-pane' }, 'it/body': { kind: 'container', parent: 'it', order: 0, background: 'Ink', ...own } }; ownInsides(A, () => M, { partial: true, reading: true }); return A; };
    const lost = after(), kept = after({ overflowDirection: 'VERTICAL' });
    // covers derive: css-overflow-scroll
    ok('a layer read from code without its component\'s scrolling differs from it; one read with it is its component\'s', 'it/body' in lost && !('it/body' in kept), JSON.stringify([lost, kept])); }
  // what a layer names is said by a component's key or a layer's path, as the walk writes it; one outside the component,
  // which no name reaches, is a gap, the rest of the fact kept. A null destination is Figma's own none, no gap
  { const one = (layer) => derive({ name: 'T', id: '9:75', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'W', type: 'FRAME', w: 40, h: 20, ...layer }] }] });
    const gapsOf = (c) => ((c.unstated || {}).gaps || []).map((g) => [g.at, g.kind]), tile = { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 4, y: 0 }, horizontalAlignment: 'START' };
    const sources = [{ component: 'k-dot' }, { component: 'k-set', variant: 'Size=sm' }, { layer: 'Tiles > Dot' }].map((source) => one({ fills: [{ ...tile, source }] }));
    const loose = one({ fills: [tile], strokes: [tile], strokeWeight: 1 });
    // covers derive: fill-pattern
    ok('a pattern paint names the component or layer it repeats, and one the walk could not name is a gap', isDeepStrictEqual(sources.map((c) => [c.anatomy.w.background.source, gapsOf(c)]), [[{ component: 'k-dot' }, []], [{ component: 'k-set', variant: 'Size=sm' }, []], [{ layer: 'Tiles > Dot' }, []]])
      && isDeepStrictEqual(loose.anatomy.w.background, tile) && isDeepStrictEqual(gapsOf(loose), [['w.background', 'pattern-source'], ['w.border', 'pattern-source']]), JSON.stringify([sources, loose]));
    const on = (...actions) => [{ trigger: { type: 'ON_CLICK' }, actions }], go = (more) => ({ type: 'NODE', navigation: 'CHANGE_TO', transition: null, ...more });
    const kept = [on(go({ destination: { variant: 'State=On' } })), on(go({ navigation: 'OVERLAY', destination: { component: 'k-menu' } }), { type: 'BACK' }), on(go({ navigation: 'SCROLL_TO', destination: { layer: 'List > End' } })), on(go({ destination: null })),
      on({ type: 'SET_VARIABLE', variable: 'Flag/open', variableValue: { type: 'BOOLEAN', value: true } }), on({ type: 'SET_VARIABLE_MODE', collection: 'Theme', mode: 'Dark' }), on({ type: 'URL', url: 'https://example.com' })];
    const lost = [on(go({ navigation: 'NAVIGATE' })), on({ type: 'SET_VARIABLE' }), on({ type: 'SET_VARIABLE_MODE', collection: 'Theme' }), on({ type: 'CONDITIONAL', conditionalBlocks: [{ condition: { type: 'VARIABLE_ALIAS', value: { type: 'VARIABLE_ALIAS' } }, actions: [go({})] }] })];
    // covers derive: reactions
    ok('a layer\'s prototype reactions are on its part as the walk writes them, and a destination, variable or mode it could not name is a gap', kept.every((r) => { const c = one({ reactions: r }); return isDeepStrictEqual(c.anatomy.w.reactions, r) && !gapsOf(c).length; })
      && isDeepStrictEqual(lost.map((r) => { const c = one({ reactions: r }); return [isDeepStrictEqual(c.anatomy.w.reactions, r), gapsOf(c)]; }), [[true, [['w.reactions', 'reaction-destination']]], [true, [['w.reactions', 'reaction-variable']]], [true, [['w.reactions', 'reaction-mode']]], [true, [['w.reactions', 'reaction-destination'], ['w.reactions', 'reaction-variable']]]])
      && !('reactions' in one({}).anatomy.w), JSON.stringify([kept, lost].map((l) => l.map((r) => one({ reactions: r })))));
    // a shader's id and properties are read by no walk: the paint or effect is said, what it runs is a gap
    const shader = { type: 'SHADER' }, painted = one({ fills: [shader] }), cast = one(drops(shader));
    // covers derive: fill-shader shader-effect
    ok('a shader paint and a shader effect are said as what they are, and the shader each runs is a gap', isDeepStrictEqual([painted.anatomy.w.background, gapsOf(painted)], [shader, [['w.background', 'shader']]]) && JSON.stringify(cast.anatomy.w).includes('"type":"SHADER"') && isDeepStrictEqual(gapsOf(cast), [['w.shadow', 'shader']]), JSON.stringify([painted, cast]));
    // the children a scrolling frame keeps in place, each marked by the walk (hidden ones counted there, never read here)
    const held = (kids, more = {}) => one({ overflowDirection: 'VERTICAL', numberOfFixedChildren: 1, ...more, children: kids.map((k, i) => ({ name: `K${i}`, type: 'FRAME', w: 10, h: 10, x: 0, y: i * 10, index: i, ...k })) });
    const marked = held([{}, { scrollBehavior: 'FIXED' }]), stuck = held([{ scrollBehavior: 'STICKY_SCROLLS' }, { scrollBehavior: 'SCROLLS' }], { numberOfFixedChildren: 0, layout: 'VERTICAL', align: 'MIN/MIN' }), unmarked = held([{}, {}]);
    const places = (c) => ['w/k0', 'w/k1'].map((k) => (c.anatomy[k] || {}).position);
    // covers derive: css-fixed css-sticky
    ok('a child fixed or sticky while its frame scrolls says so, and a count with no child marked is a gap, as a hidden child counts in it unseen', isDeepStrictEqual([places(marked), gapsOf(marked), places(stuck), gapsOf(stuck), places(unmarked), gapsOf(unmarked)], [[undefined, 'fixed'], [], ['sticky', undefined], [], [undefined, undefined], [['w.position', 'fixed-children']]]), JSON.stringify([marked, stuck, unmarked]));
    // a text's own bindings, each by its token's name under the field Figma binds, the rest by value; none bound, its string
    const words = (bindings, more = {}) => one({ type: 'TEXT', text: 'Hi', textStyle: 'literal', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Semi Bold Italic', lineHeight: '20', letterSpacing: '2%', ...(bindings && { bindings }), ...more }).anatomy.w, face = { fontFamily: 'Inter', fontSize: 14, fontWeight: 600, italic: true, lineHeight: 20 };
    const all = words({ fontFamily: 'Font/sans', fontSize: 'Font/size', fontWeight: 'Font/weight', fontStyle: 'Font/style', lineHeight: 'Font/line', letterSpacing: 'Font/tracking', paragraphSpacing: 'Font/after', paragraphIndent: 'Font/indent' });
    // covers derive: bound-text-fields var-string
    ok('a text\'s bound fields each name their token, a style name apart from a weight; one that binds none keeps its one string', isDeepStrictEqual([all.typography, all.letterSpacing, all.paragraphSpacing, all.paragraphIndent], [{ fontFamily: { token: 'Font/sans' }, fontSize: 'Font/size', fontWeight: 'Font/weight', italic: true, fontStyle: { token: 'Font/style' }, lineHeight: { token: 'Font/line' } }, 'Font/tracking', 'Font/after', 'Font/indent'])
      && isDeepStrictEqual(words({ fontStyle: 'Font/style' }).typography, { ...face, fontStyle: { token: 'Font/style' } }) && isDeepStrictEqual(words({ fontSize: 'Font/size' }, { lineHeight: '150%' }).typography, { ...face, fontSize: 'Font/size', lineHeight: '150%' })
      && isDeepStrictEqual([words({ letterSpacing: 'Font/tracking' }).typography, words(null).typography], ['literal 14/20 semibold italic Inter', 'literal 14/20 semibold italic Inter']), JSON.stringify([all, words({ fontStyle: 'Font/style' })]));
    // a field of the object whose own value can be words (a family, a style name, a line height of 150%) names its variable
    // as { token }: a variable may be called what a family is, and no reader tells the two apart by the string
    const named = [[{ fontFamily: 'Inter', fontSize: 'Font/size' }], [{ fontSize: 'Font/size' }], [{ lineHeight: '150%' }], [{ fontSize: 'Font/size' }, { lineHeight: '150%' }]].map((a) => words(...a).typography).map((t) => [t.fontFamily, t.lineHeight]);
    // covers derive: bound-text-fields
    ok('a bound family is told from a typed one of the same name, and a bound line height from a typed share', isDeepStrictEqual(named, [[{ token: 'Inter' }, 20], ['Inter', 20], ['Inter', { token: '150%' }], ['Inter', '150%']]), JSON.stringify(named));
    // motion variables stay in the token file, typed there: a time in seconds, an easing as Figma's own object, a spring
    // and a hold as stated; the contract names the one a reaction or layer binds, and holds none of it
    const spring = { type: 'GENTLE', easingFunctionSpring: { bounce: 0.25 } }, motion = { name: 'Motion', modes: ['Base'], values: { Base: { 'Time/fast': 0.07, 'Ease/in': spring, 'Ease/hold': { type: 'HOLD' } } }, types: { 'Time/fast': 'TIMING', 'Ease/in': 'EASING', 'Ease/hold': 'EASING' } };
    const set = Object.keys(motion.types).map((variable) => ({ type: 'SET_VARIABLE', variable, collection: 'Motion' })), timed = one({ reactions: on(...set) }), before = JSON.stringify(motion);
    // covers derive: var-easing-timing
    ok('an easing or timing variable is named with its collection, so its type and value are found in the token file, a spring or hold never made a curve', isDeepStrictEqual(timed.anatomy.w.reactions[0].actions.map((a) => [motion.types[a.variable], motion.values.Base[a.variable]]), [['TIMING', 0.07], ['EASING', spring], ['EASING', { type: 'HOLD' }]]) && !/bounce|HOLD|0\.07/.test(JSON.stringify(timed)) && !gapsOf(timed).length && JSON.stringify(motion) === before, JSON.stringify(timed)); }
  // a variable made of a colour and an opacity stays in the token file as those two parts, as the walk writes it: the
  // contract names it where a fill, a text or a stroke binds it, and holds neither part nor one colour made of them
  { const c = derive({ name: 'T', id: '9:62', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, fills: ['Veil'], strokes: ['Veil'], strokeWeight: 1, strokeAlign: 'INSIDE', children: [{ name: 'Words', type: 'TEXT', w: 20, h: 10, x: 0, y: 0, index: 0, fills: ['Veil'], text: 'Hi', textStyle: 'Body' }] }] });
    // covers derive: var-composed-color
    ok('a variable made of a colour and an opacity is named wherever it is bound, never one colour made of its parts', isDeepStrictEqual([c.anatomy.root.background, c.anatomy.root.border && c.anatomy.root.border.color, c.anatomy.words.color], ['Veil', 'Veil', 'Veil']), JSON.stringify(c.anatomy));
    const lost = derive({ name: 'T', id: '9:63', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, effect: 'literal', effects: ['DROP_SHADOW'], effectLayers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000', bound: { color: { collection: null, name: 'VariableID:1:2' } } }] }] });
    ok('an effect\'s binding whose variable Figma did not answer for keeps the value the effect draws, the variable\'s id in a gap, never the id as the value', lost.anatomy.root.shadow.layers[0].color === '#000000' && gapsIn(lost).some((g) => g.at === 'root.shadow' && g.kind === 'variable-unnamed' && g.why.includes('VariableID:1:2')), JSON.stringify(lost)); }
  // a state drawn as a variant: what it changes, under the prop and value that select it
  const states = (axis, on) => derive({ name: 'T', id: '9:61', props: { [axis]: on === 'True' ? ['False', 'True'] : ['Rest', on] }, variants: [on === 'True' ? 'False' : 'Rest', on].map((v, i) => ({ name: `${axis}=${v}`, type: 'COMPONENT', w: 40, h: 20, fills: [i ? 'Color/on' : 'Color/off'] })) });
  const pressed = [states('State', 'Pressed'), states('State', 'Pressed')], checked = [states('Checked', 'True'), states('Checked', 'True')];
  // covers derive: state-pressed state-checked
  ok('a pressed and a checked variant each say what they change, under the prop and value that select them, the same twice',
    isDeepStrictEqual(pressed[0].variants, [{ when: { state: 'pressed' }, set: { 'root.background': 'Color/on' } }]) && isDeepStrictEqual(checked[0].variants, [{ when: { checked: true }, set: { 'root.background': 'Color/on' } }])
    && [pressed, checked].every(([a, b]) => a.anatomy.root.background === 'Color/off' && isDeepStrictEqual(a, b)), JSON.stringify([pressed[0], checked[0]]));
  // a layer a pointer state renames is one part, its name set in that state, where a property names both (Figma matches layers by name)
  const icon = (state, name) => ({ name: `State=${state}`, type: 'COMPONENT', w: 40, h: 20, children: [{ name, type: 'INSTANCE', instanceOf: 'Icon', instanceOfKey: 'k-icon', w: 16, h: 16 }] });
  const renamed = () => derive({ name: 'T', id: '9:62', props: { State: ['Rest', 'Hover'], Swap: 'INSTANCE_SWAP' }, links: { Swap: { kind: 'mainComponent', layers: [['Icon'], ['Icon over']] } }, variants: [icon('Rest', 'Icon'), icon('Hover', 'Icon over')] });
  const [named, namedAgain] = [renamed(), renamed()];
  // covers derive: pointer-name
  ok('…a layer a pointer state renames is one part, the new name set in that state, the same twice', isDeepStrictEqual(named.props.state.pointer, ['hover']) && named.anatomy.icon && isDeepStrictEqual(named.variants, [{ when: { state: 'hover' }, set: { 'icon.name': 'Icon over' } }]) && isDeepStrictEqual(named, namedAgain), JSON.stringify(named));
}
console.log(`${n}/${n} passed`);
