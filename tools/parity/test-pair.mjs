#!/usr/bin/env node
// tools/parity/pair.mjs: which rendered element each contract element lands on.
import assert from 'node:assert/strict';
import { pairElements, selectorFor, fieldsFor } from './pair.mjs';
import { chainsOf } from '../component-contract/part-chains.mjs';
import { judge } from './external.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

// a node as collect() gives it; m holds what was measured
let i = 0;
const node = (o) => ({ index: i++, ancestors: [], tag: 'div', classes: [], text: '', svg: false, inSvg: false, descendants: 0, path: 'div', matches: [],
  ...o, m: { background: 'rgba(0, 0, 0, 0)', color: 'rgb(0, 0, 0)', radius: 0, 'padding-top': 0, 'padding-end': 0, 'padding-bottom': 0, 'padding-start': 0, 'border-width': 0, 'border-color': 'rgba(0, 0, 0, 0)', under: 'rgb(255, 255, 255)', paints: false, w: 40, h: 20, ...(o.m || {}) } });
const want = (anatomy) => (id, fields) => {
  const e = anatomy[id], out = {};
  for (const f of fields) {
    if (f === 'background') out.background = { want: { color: e.background } };
    if (f === 'color') out.color = { want: { color: e.kind === 'graphic' ? e.background : e.color } };
    if (f === 'radius') out.radius = { want: e.radius };
    if (f === 'border') { out['border-width'] = { want: e.border.width }; out['border-color'] = { want: { color: e.border.color } }; }
    if (f === 'padding') for (const s of ['top', 'end', 'bottom', 'start']) out[`padding-${s}`] = { want: e.layout.padding[s] };
  }
  return out;
};

// a tab bar: two tabs alike in padding; only the unselected one draws the design's grey label
const tabs = [node({ classes: ['MuiTab-root'], descendants: 1, m: { 'padding-top': 8, 'padding-bottom': 8, paints: false } }), node({ classes: ['MuiTab-root'], descendants: 1, m: { 'padding-top': 8, 'padding-bottom': 8 } })];
tabs.push(node({ text: 'Tab', ancestors: [tabs[0].index], m: { color: 'rgb(0, 0, 0)' } }), node({ text: 'Tab', ancestors: [tabs[1].index], m: { color: 'rgb(120, 120, 120)' } }));
const tabA = { content: { kind: 'container', layout: { padding: { top: 8, end: 0, bottom: 8, start: 0 } } }, 'content/label': { kind: 'text', color: 'rgb(120 120 120)' } };
const tp = pairElements(tabA, tabs, want(tabA), judge).pairs;
ok('a box lands on the element holding what its children landed on, where values alone tie', tp['content/label'].node === tabs[3] && tp.content.node === tabs[1]);

// a switch: the track paints, the element beside it holds the handle's inset
const sw = [node({ classes: ['MuiSwitch-switchBase'], descendants: 1, m: { 'padding-top': 4, 'padding-end': 4, 'padding-bottom': 4, 'padding-start': 4 } })];
sw.push(node({ classes: ['MuiSwitch-thumb'], ancestors: [sw[0].index], m: { background: 'rgb(0, 0, 0)', paints: true, radius: 8 } }));
sw.push(node({ classes: ['MuiSwitch-track'], m: { background: 'rgb(238, 238, 238)', paints: true, radius: 16, 'border-width': 1, 'border-color': 'rgb(100, 100, 100)', w: 52, h: 32 } }));
const swA = { root: { kind: 'container', background: 'rgb(238 238 238)', radius: 999, border: { width: 1.5, color: 'rgb(100 100 100)' }, layout: { padding: { top: 4, end: 4, bottom: 4, start: 4 } } }, handle: { kind: 'graphic', background: 'rgb(0 0 0)' } };
const sp = pairElements(swA, sw, want(swA), judge).pairs;
ok("a box's paint and its spacing land apart where code splits them; fully round is any radius half the box; a floored 1.5px border is found",
  sp.root.node === sw[2] && sp['root@space'].node === sw[0] && JSON.stringify(sp.root.fields) === '["background","radius","border"]');
ok('a shape code draws as a box is measured by its fill', sp.handle.node === sw[1] && JSON.stringify(sp.handle.fields) === '["background"]');

// values that differ cannot be what finds an element, nor can its being the only one there
const av = [node({ classes: ['MuiAvatar-root'], m: { radius: 12, paints: true } })];
const avA = { content: { kind: 'container', radius: 8 } };
const avP = pairElements(avA, av, want(avA), judge);
ok('an element whose values nothing in the story shows is unpaired, though one box alone is there', !avP.pairs.content && avP.unpaired.content.kind === 'no-match' && avP.unpaired.content.candidates.length === 0);
const half = [node({ classes: ['MuiSelect-select'], m: { 'padding-top': 9 } })];
const halfA = { field: { kind: 'container', layout: { padding: { top: 9, end: 12, bottom: 4, start: 12 } } } };
ok('a box showing some of the values and not all is unpaired, never the nearest', !pairElements(halfA, half, want(halfA), judge).pairs.field);
const most = [node({ m: { 'padding-top': 9, 'padding-end': 12, 'padding-start': 12 } })];
ok('…three of four included', pairElements(halfA, most, want(halfA), judge).unpaired.field?.kind === 'no-match');
ok("a text's literal words choose between two texts showing the same values",
  pairElements({ label: { kind: 'text', content: 'Label', color: 'rgb(0 0 0)' } }, [node({ text: '*' }), node({ text: 'Label' })], want({ label: { kind: 'text', content: 'Label', color: 'rgb(0 0 0)' } }), judge).pairs.label.node.text === 'Label');
ok('what an element defines is what it is compared on: a box its paint and spacing (a zero padding by its value, whatever the token is called), text its colour and type, an instance nothing',
  fieldsFor({ kind: 'container', background: 'x', layout: { padding: { top: 'Space/none' } } }, (v) => ({ 'Space/none': 0 })[v] ?? v).join() === 'background' && fieldsFor({ kind: 'text' }).join() === 'color,typography' && !fieldsFor({ kind: 'instance' }).length);
const s1 = node({ classes: ['MuiChip-label', 'MuiChip-labelMedium'], matches: ['.MuiChip-label', '.MuiChip-labelMedium', '.MuiChip-label.MuiChip-labelMedium'] });
ok("a selector from the library's own class where it finds one element, else a path", selectorFor(s1, [s1]) === '#storybook-root .MuiChip-label' && selectorFor(node({ path: '.MuiStack-root > div:nth-of-type(1)' }), []) === '#storybook-root .MuiStack-root > div:nth-of-type(1)');

// an icon nothing names: code draws it blue (the difference to report) beside a delete icon in the design's red
const ch = [node({ classes: ['MuiChip-root'], m: { background: 'rgb(238, 238, 238)', paints: true } })];
ch.push(node({ svg: true, ancestors: [ch[0].index], m: { color: 'rgb(196, 13, 34)' } }), node({ svg: true, ancestors: [ch[0].index], m: { color: 'rgb(0, 0, 255)' } }));
const chA = { root: { kind: 'container', background: 'rgb(238 238 238)' }, 'root/iconContainer': { kind: 'instance', parent: 'root', order: 0 }, 'root/iconContainer/icon': { kind: 'graphic', parent: 'root/iconContainer', order: 0, background: 'rgb(0 0 255)' } };
const icon = 'root/iconContainer/icon', cp = pairElements(chA, ch, want(chA), judge);
ok('an icon lands on the one svg drawn as it is, not on the first in order', cp.pairs[icon].node === ch[2] && cp.pairs[icon].score === 1 && cp.pairs[icon].by === undefined);
const green = { ...chA, [icon]: { ...chA[icon], background: 'rgb(0 128 0)' } }, gp = pairElements(green, ch, want(green), judge);
ok('…and one no svg is drawn as is unpaired, never placed by its order', !gp.pairs[icon] && gp.unpaired[icon].kind === 'no-match');

// two alike in the design and two alike in the code: nothing says which is which
const eq = { a: { kind: 'container', background: 'rgb(0 0 255)' }, b: { kind: 'container', background: 'rgb(0 0 255)' } };
const box = (o) => node({ ...o, m: { background: 'rgb(0, 0, 255)', paints: true } }), pairOf = [box(), box()];
const ep = pairElements(eq, pairOf, want(eq), judge);
ok('a tie is told with its candidates and pairs nothing', !Object.keys(ep.pairs).length && ['a', 'b'].every((k) => ep.unpaired[k].kind === 'tied' && ep.unpaired[k].candidates.length === 2));
const one = pairElements(eq, [box()], want(eq), judge);
ok('…nor do two parts beside each other share the one box drawn as both', !Object.keys(one.pairs).length && ['a', 'b'].every((k) => one.unpaired[k].kind === 'shared'));
const rooted = pairElements({ root: eq.a, a: { ...eq.b, parent: 'root' } }, [box()], want({ root: eq.a, a: eq.b }), judge);
ok('…nor is the root, which holds every part, one beside them', rooted.pairs.root && rooted.pairs.root.node === rooted.pairs.a.node);
const outer = [box(), box()];
outer.push(node({ ancestors: [outer[1].index], text: 'Go', m: { color: 'rgb(1, 2, 3)' } }));
const held = { root: eq.a, label: { kind: 'text', parent: 'root', color: 'rgb(1 2 3)' } }, hp = pairElements(held, outer, want(held), judge);
ok('…and of two boxes drawn as the root it is the one that holds its parts', hp.pairs.root?.node === outer[1]);
const nest = { a: eq.a, 'a/b': eq.b }, np = pairElements(nest, [box()], want(nest), judge);
ok('…while a part and the one it holds may be one element in code', np.pairs.a.node === np.pairs['a/b'].node);

// what the markup states is read first: the toolkit's data-part, by the generator's own names, and data-figma-id
const named = [box({ part: 'b' }), box({ part: 'a', }), box()];
named[1].m.background = 'rgb(255, 0, 0)';
const hookOf = (id) => chainsOf({ anatomy: eq }, eq, () => null)[id];
const mp = pairElements(eq, named, want(eq), judge, undefined, { hookOf });
ok('a part the markup names lands there whatever it is drawn as, so its difference is seen', mp.pairs.a.node === named[1] && mp.pairs.a.score === 0 && mp.pairs.a.by === 'markup' && mp.pairs.b.node === named[0]);
const ids = [box({ figmaId: 'b' }), box({ figmaId: 'a' })], ip = pairElements(eq, ids, want(eq), judge);
ok('…by data-figma-id too', ip.pairs.a.node === ids[1] && ip.pairs.b.node === ids[0]);
const partly = [box({ part: 'a' }), box()], pp = pairElements(eq, partly, want(eq), judge, undefined, { hookOf });
ok('…and an element the markup names as one part is no candidate for the part beside it', pp.pairs.b.node === partly[1]);
const twice = pairElements(eq, [box({ part: 'a' }), box({ part: 'a' })], want(eq), judge, undefined, { hookOf });
ok('…and two elements of one name are a tie, never the first', !twice.pairs.a && twice.unpaired.a.kind === 'tied');
const deep = { a: eq.a, 'a/c': eq.b, b: eq.b, 'b/c': eq.b }, dn = [node({ part: 'a' }), node({ part: 'b' })];
dn.push(box({ part: 'c', ancestors: [dn[1].index] }), box({ part: 'c', ancestors: [dn[0].index] }));
const dp = pairElements(deep, dn, want(deep), judge, undefined, { hookOf: (id) => id.split('/') });
ok('…a name read with every part above it', dp.pairs['a/c'].node === dn[3] && dp.pairs['b/c'].node === dn[2]);

console.log(`${n}/${n} passed`);
