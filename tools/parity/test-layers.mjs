#!/usr/bin/env node
// node tools/parity/test-layers.mjs — from the toolkit root.
import assert from 'node:assert/strict';
import { layerAt, layerIndex, pathOf } from './layers.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const label = { name: 'Label', type: 'TEXT' };
const deep = { name: 'Label', type: 'TEXT' };
const asideA = { name: 'Aside', type: 'FRAME', children: [] }, asideB = { name: 'Aside', type: 'FRAME', children: [] };
const tree = { name: 'Size=lg, State=Rest', type: 'COMPONENT', children: [
  { name: 'Content', type: 'FRAME', children: [label, { name: 'Inner', type: 'FRAME', children: [deep] }] }, asideA, asideB,
] };

ok('a path names exactly the layer at that path', layerAt(tree, 'Content > Label') === label && layerAt(tree, 'Content > Inner > Label') === deep);
ok('a path that skips a level names nothing — the search that found the shallowest Label rebinds when a designer wraps one', layerAt(tree, 'Label') === null && layerAt(tree, 'Inner > Label') === null);
ok('$root is the variant itself', layerAt(tree, '$root') === tree);
ok('the second of two layers at one path is #2, as the store spells it', layerAt(tree, 'Aside') === asideA && layerAt(tree, 'Aside#2') === asideB);
ok('a node\'s exact path is the one that resolves back to it', pathOf(tree, deep) === 'Content > Inner > Label' && pathOf(tree, asideB) === 'Aside#2' && pathOf(tree, tree) === '$root' && pathOf(tree, {}) === null);
ok('the index carries each layer\'s parent and ancestors', layerIndex(tree).get('Content > Inner > Label').parent.name === 'Inner' && layerIndex(tree).get('Content > Inner > Label').ancestors.length === 3);

// Report 2d844883, review: a layer already at a link's path counted as the swapped layer, whatever it placed
{
  const glyph = (name) => ({ name, type: 'INSTANCE', instanceOf: `${name} / Size=16`, children: [{ name: 'Icon', type: 'VECTOR' }] });
  // the two-slot row: Lead swapped to banknote (renamed), Trail left on its chevron (still named Icon)
  const banknote = glyph('banknote'), chevron = { ...glyph('chevron'), name: 'Icon' };
  const placed = (props, kids) => ({ name: 'F', type: 'FRAME', children: [{ name: 'Row', type: 'INSTANCE', instanceOf: 'Row / Size=md', props,
    children: [{ name: 'Content', type: 'FRAME', children: kids }] }] });
  const row = placed({ Lead: 'banknote', Trail: 'chevron' }, [banknote, chevron]);
  const lead = { kind: 'mainComponent', layers: [['Content', 'Icon']] };
  const ix = layerIndex(row, new Map([['Row', { Lead: lead, Trail: { kind: 'mainComponent', layers: [['Content', 'Icon[2]']] } }]]));
  ok('two swap slots: each link\'s path goes to the one child placing its prop\'s component, the unswapped one included',
    ix.get('Row > Content > Icon').node === banknote && ix.get('Row > Content > Icon > Icon').node === banknote.children[0]
    && ix.get('Row > Content > Icon#2').node === chevron && ix.get('Row > Content > Icon#2 > Icon').node === chevron.children[0]);
  // one slot linked: a layer no link takes keeps its own name's path, or the next free one where a link took it
  const badge = { name: 'Badge', type: 'INSTANCE', instanceOf: 'Badge', children: [] };
  const one = new Map([['Row', { Lead: lead }]]);
  const a = layerIndex(placed({ Lead: 'banknote' }, [banknote, badge]), one), b = layerIndex(placed({ Lead: 'banknote' }, [banknote, chevron]), one);
  ok('one slot linked: the other layer keeps its own name\'s path, and where the link took that path, the next of its name',
    a.get('Row > Content > Icon').node === banknote && a.get('Row > Content > Badge').node === badge
    && b.get('Row > Content > Icon').node === banknote && b.get('Row > Content > Icon#2').node === chevron && b.get('Row > Content > Icon#2 > Icon').node === chevron.children[0]);
  // round-two review: an ambiguous slot reserved its path, so the #n numbering shifted the layers beside it
  const leadChevron = { ...glyph('chevron'), name: 'Icon' }, trailChevron = { ...glyph('chevron'), name: 'Icon' };
  const same = layerIndex(placed({ Lead: 'chevron' }, [leadChevron, trailChevron]), one), plain = layerIndex(placed({ Lead: 'chevron' }, [leadChevron, trailChevron]));
  ok('an ambiguous slot leaves its siblings numbered as without links: Icon the first, Icon#2 the second',
    same.get('Row > Content > Icon').node === leadChevron && same.get('Row > Content > Icon#2').node === trailChevron && !same.has('Row > Content > Icon#3')
    && plain.get('Row > Content > Icon').node === leadChevron && plain.get('Row > Content > Icon#2').node === trailChevron);
  // review of e148b8d56: a link's [2] was dropped, so Trail renamed Icon took Icon, the unlinked Lead's path
  const arrow = glyph('arrow');
  const trailOnly = layerIndex(placed({ Lead: 'banknote', Trail: 'arrow' }, [banknote, arrow]), new Map([['Row', { Trail: { kind: 'mainComponent', layers: [['Content', 'Icon[2]']] } }]]));
  ok('a rename that would not land at its link\'s numbered path is undone, and the link\'s path left absent',
    !trailOnly.has('Row > Content > Icon') && !trailOnly.has('Row > Content > Icon#2') && trailOnly.get('Row > Content > arrow').node === arrow && trailOnly.get('Row > Content > banknote').node === banknote);
  const twin = glyph('banknote');
  ok('an ambiguous match leaves the link\'s path absent', !layerIndex(placed({ Lead: 'banknote' }, [banknote, twin]), one).has('Row > Content > Icon'));
  const only = (variants, layerVariants) => layerIndex(row, new Map([['Row', { Lead: { ...lead, ...variants, ...layerVariants } }]])).get('Row > Content > Icon').node;
  ok('a swap link that holds in some variants only is tried only on an instance of one of them, per link and per layer',
    only({ variants: ['Size=sm'] }) === chevron && only({ layerVariants: [['Size=sm']] }) === chevron
    && only({ variants: ['Size=md'] }) === banknote && only({ layerVariants: [['Size=md']] }) === banknote);
}
console.log(`\n${n} passed`);
