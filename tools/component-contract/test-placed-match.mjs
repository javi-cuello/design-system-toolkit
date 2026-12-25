#!/usr/bin/env node
// Which part of a placed component a layer inside its instance is (layers.mjs placedMatch), and what the sheet, the markup and
// the site say of one taken by its place where several could be meant (to-code.mjs pickedByPlace, at combosAt's combinations).
// Run: node tools/component-contract/test-placed-match.mjs
import { ok, passed, heard, flag } from './fixtures/cases.mjs';
import { combosAt, pickedByPlace, placedSaid, sheetAndGaps } from './to-code.mjs';
import { foreignOpened, openForeign, placedMatch } from './layers.mjs';
import { selfDrawn } from './site.mjs';
import { ownInPlaced } from './placed-parts.mjs';

{ // an icon a reading marks as a glyph is the instance placed there where it names that icon, whatever the design calls the layer; no other glyph is, nor one the library's own walk holds
  const M = { root: { kind: 'container' }, icon: { kind: 'instance', parent: 'root', component: 'Icons/Information', order: 0 } };
  const at = (asset, reading) => { const m = placedMatch(M, { 'arrow-right': { kind: 'graphic', parent: 'root', asset, order: 0 } }, { reading }); return `${m.match['arrow-right'] || '-'} ${[...m.byPlace].join()} ${m.unsure.size}`; };
  ok('a read glyph that names the icon placed there is that icon, taken by its place and certain', at('information', true) === 'icon arrow-right 0', at('information', true));
  // (a parent renamed in the instance, its children keeping their names: each is its own by that name, whatever its order, and
  // the parent alone is the pick; a child renamed too is one)
  const box = (parent, order, kind = 'container') => ({ kind, parent, order }), P = { root: { kind: 'container' }, head: box('root', 0), foot: box('root', 1), 'head/title': box('head', 0, 'text'), 'head/note': box('head', 1, 'text'), 'head/more': box('head', 2, 'text') };
  const kept = placedMatch(P, { top: box('root', 0), 'top/note': box('top', 0, 'text'), 'top/title': box('top', 1, 'text') }), word = (m) => `${JSON.stringify(m.match)} ${[...m.unsure].join()}`;
  ok('the children of a renamed layer are matched by their names, in any order, and only the renamed one is unsure', word(kept) === '{"top":"head","top/note":"head/note","top/title":"head/title"} top' && [...kept.byPlace].length === 3, word(kept));
  const third = placedMatch(P, { top: box('root', 0), 'top/note': box('top', 0, 'text'), 'top/label': box('top', 2, 'text') });
  ok('…a child renamed with it is taken by its place among the parts no name took, and said', word(third) === '{"top":"head","top/note":"head/note","top/label":"head/more"} top,top/label', word(third));
  ok('…and a text is never matched by the name of an instance there', !placedMatch({ ...P, 'head/title': { ...box('head', 0, 'instance'), component: 'T' } }, { top: box('root', 0), 'top/title': box('top', 5, 'text') }).match['top/title']);
  ok('…and one that names another icon, or none, or that no reading marked, is no part of it', [at('Warning', true), at(undefined, true), at('Information', false)].every((x) => x === '-  0'), [at('Warning', true), at(undefined, true), at('Information', false)]); }
{ // of two parts of its name, neither of its kind, that it could be, the first is taken and said, as Figma's drawing says it; one of its kind there is certain
  const box = (kind, order) => ({ kind, parent: 'root', order }), M = { root: { kind: 'container' }, icon: box('container', 0), icon_2: { ...box('instance', 1), component: 'T' } }, at = (parts) => { const m = placedMatch(parts, { icon: box('graphic', 0) }); return `${m.match.icon} ${[...m.byPlace].join()} ${[...m.unsure].join()}`; };
  ok('a layer that could be either of two parts of its name, none of its own kind, is said', at(M) === 'icon icon icon' && at({ ...M, icon_2: box('graphic', 1) }) === 'icon_2  ' && at({ root: M.root, icon: M.icon }) === 'icon  ', [at(M), at({ ...M, icon_2: box('graphic', 1) }), at({ root: M.root, icon: M.icon })].join(' | ')); }
// (a layer inside a placed component whose name no part there has: taken for the one at its place, and said, as the
// instance may hide a part before it)
const cell = { contract: 1, component: 'Cell', folder: 'cell', props: { tile: { type: 'instance', figma: 'Tile', swaps: ['slot'] } }, variants: [], anatomy: { root: { kind: 'container' }, slot: { kind: 'instance', parent: 'root', order: 0, component: 'Tile' }, end: { kind: 'instance', parent: 'root', order: 1, component: 'Tile' } } };
const row = (id) => ({ contract: 1, component: 'Row', folder: 'row', props: {}, variants: [], anatomy: { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', component: 'Cell' }, [`cell/${id}`]: { kind: 'instance', parent: 'cell', order: 0, component: 'Foreign', key: 'k9', width: 24, height: 24 }, [`cell/${id}/glyph`]: { kind: 'graphic', parent: `cell/${id}`, order: 0, width: 16, height: 16 } } });
const by = (id) => sheetAndGaps(row(id), 'row', { library: { Cell: cell, Row: row(id) } }).unstated.assisted;
ok('a layer taken for a placed component\'s part by its place alone is said beside the sheet; one of the part\'s name is not', JSON.stringify(by('close')) === '{"by-place":["cell/close"]}' && JSON.stringify(by('slot')) === '{}', JSON.stringify([by('close'), by('slot')]));
// (a part that stands at another place in a variant of the placed component is matched there too: one a prop of it swaps is
// passed by the instance, never opened, and the variants that disagree are said)
{ const moved = { ...cell, anatomy: { root: cell.anatomy.root, slot: { ...cell.anatomy.slot, order: 1 }, lead: { kind: 'instance', parent: 'root', order: 2, component: 'Lead' } }, variants: [{ when: { tile: 'x' }, set: { 'slot.order': 0, 'lead.order': 1 } }] };
  const r = row('close'), lib = { Cell: moved, Row: r };
  ok('a layer at the place another variant draws a swapped part is not opened, where none agrees otherwise', !foreignOpened(r, lib).has('cell/close'), JSON.stringify([...foreignOpened(r, lib)])); }
// (the drawn page says it too: a reader of its log alone would take the pick for a certainty)
{ const log = console.error, { said, say } = heard();
  console.error = say;
  try { for (const id of ['close', 'slot']) selfDrawn(row(id), { library: { Cell: cell, Row: row(id) }, settings: {} }); } finally { console.error = log; }
  const picks = said.filter((x) => /by its place/.test(x));
  ok('...and by the page that draws the component, once, naming the layer', picks.length === 1 && /^site: Row: .*cell\/close$/.test(picks[0]), JSON.stringify(said)); }
// (every reader of a placed component's insides, not the opened ones alone: one of two parts taken by its place is said,
// at rest or in a variant; the one pair there is, and one its name finds, are certain and say nothing)
const g = (order, o = {}) => ({ kind: 'graphic', parent: 'root', order, width: 8, height: 8, background: '#000000', ...o });
const tile = (...ids) => ({ contract: 1, component: 'Cell', folder: 'cell', props: {}, variants: [], anatomy: { root: { kind: 'container' }, ...Object.fromEntries(ids.map((id, i) => [id, g(i)])) } });
const host = (inner, variants = [], props = {}) => ({ contract: 1, component: 'Row', folder: 'row', props, variants, anatomy: { root: { kind: 'container' }, cell: { kind: 'instance', parent: 'root', component: 'Cell' }, ...inner } });
const dot = { 'cell/dot': g(0, { parent: 'cell', background: '#ff0000' }) }, picked = (cl, r) => JSON.stringify(sheetAndGaps(r, 'row', { library: { Cell: cl, Row: r } }).unstated.assisted);
const late = host({}, [{ when: { on: true }, add: dot }], { on: { type: 'boolean', default: false, figma: 'On' } });
const told = [picked(tile('icon', 'badge'), host(dot)), picked(tile('icon', 'badge'), late), picked(tile('icon'), host({ ...dot, 'cell/spot': g(1, { parent: 'cell' }) })), picked(tile('icon'), host(dot)), picked(tile('icon', 'badge'), host({ 'cell/icon': dot['cell/dot'] }))];
ok('a value written to one of several parts a layer could be is said, at rest and in a variant; the only pair there is says nothing',
  told.slice(0, 3).every((x) => x === '{"by-place":["cell/dot"]}') && told.slice(3).every((x) => x === '{}'), told.join(' '));
// (a pick only two props together make: each alone draws the one pair there is)
{ const on = (k, v, o) => ({ when: { [k]: v }, ...o });
  const sized = { ...tile('icon'), props: { size: { type: 'enum', figma: 'Size', values: ['small', 'large'], figmaValues: ['Small', 'Large'], default: 'small' } }, variants: [{ when: { size: 'large' }, add: { badge: g(1) } }] };
  const joint = host({}, [on('on', true, { add: dot }), on('big', true, { set: { 'cell.with': { Size: 'Large' } } }), on('tone', 'warm', { set: { 'cell.background': '#ffffff' } })], { on: flag('On'), big: flag('Big'), tone: { type: 'enum', figma: 'Tone', values: ['cold', 'warm'], figmaValues: ['Cold', 'Warm'], default: 'cold' } });
  ok('a pick that only two props together make is said, though neither alone makes one', picked(sized, joint) === '{"by-place":["cell/dot"]}', picked(sized, joint));
  ok('…read at the combinations that change what is matched, and no more: a colour of the placed part multiplies none', combosAt(joint, 'cell').ways.length === 4, String(combosAt(joint, 'cell').ways.length));
  // (and a pick that would only be one at a value the instance is not placed with is certain at the one it is)
  const other = { kind: 'instance', parent: 'root', component: 'Tile' }, wide = { ...cell, props: { ...cell.props, size: sized.props.size }, anatomy: { root: cell.anatomy.root, slot: { ...other, order: 0 } }, variants: [{ when: { size: 'large' }, add: { end: { ...other, order: 1 } } }] };
  const at = (w) => { const r = row('close'); r.anatomy.cell = { ...r.anatomy.cell, ...(w && { with: w }) }; return JSON.stringify(sheetAndGaps(r, 'row', { library: { Cell: wide, Row: r } }).unstated.assisted); };
  ok('a layer that could be a part only another size draws is certain at the size it is placed with, and said at that other', at(null) === '{}' && at({ Size: 'Large' }) === '{"by-place":["cell/close"]}', at(null) + at({ Size: 'Large' })); }
// (an instance is one wherever a layer makes it one: added by a variant over a box of the base's id, or set from a box)
{ const box = { kind: 'container', parent: 'root' }, wide = { wide: { type: 'boolean', default: false, figma: 'Wide' } }, lib = tile('icon', 'badge'), as = (v) => ({ ...host({}, [{ when: { wide: true }, ...v }], wide), anatomy: { root: { kind: 'container' }, cell: box, ...dot } });
  const made = [as({ add: { cell: { ...box, kind: 'instance', component: 'Cell' } } }), as({ set: { 'cell.kind': 'instance', 'cell.component': 'Cell' } })].map((r) => picked(lib, r));
  ok('a pick inside what only a variant makes an instance is said, added there or set so', made.every((x) => x === '{"by-place":["cell/dot"]}'), made.join(' ')); }
// (a combination the contract never draws makes no pick; one it draws beside it does)
{ const bool = { type: 'boolean', default: false, figma: 'On' }, r = (invalid) => ({ ...host({}, [{ when: { on: true }, add: dot }], { on: bool, off: { ...bool, figma: 'Off' } }), invalid });
  const at = [[{ on: true }], [{ on: true, off: true }], [{ on: true, off: true }, { on: true, off: false }]].map((x) => picked(tile('icon', 'badge'), r(x)));
  ok('a pick only an undrawn combination makes is not said; one drawn at another value of the prop beside it is', at.join(' ') === '{} {"by-place":["cell/dot"]} {}', at.join(' ')); }
// (twenty booleans: each moving the instance itself says one way; each adding a layer there is bounded, not a million)
{ const props = Object.fromEntries([...Array(20)].map((_, i) => [`p${i}`, { type: 'boolean', default: false }])), many = (f) => host(dot, [...Array(20)].map((_, i) => ({ when: { [`p${i}`]: true }, ...f(i) })), props);
  const ways = [many((i) => ({ set: { 'cell.order': i } })), many((i) => ({ add: { [`cell/d${i}`]: g(i + 1, { parent: 'cell' }) } }))].map((r) => combosAt(r, 'cell')).map((x) => `${x.ways.length} ${x.past}`);
  const Row = many((i) => ({ add: { [`cell/d${i}`]: g(i + 1, { parent: 'cell' }) } })), far = { assisted: pickedByPlace(Row, { Cell: tile('icon'), Row }) };
  ok('…and what was not looked at is said, by the instance', JSON.stringify(far.assisted['by-place-past']) === '["cell"]' && placedSaid('Row', far).some((l) => /not said: cell$/.test(l)), JSON.stringify(far.assisted['by-place-past']));
  ok('props that only move the instance are one way of drawing its insides; twenty that each add a layer there are held to three at once', ways.join() === '1 false,1351 true', ways.join()); }
{ let bare; try { bare = sheetAndGaps({ contract: 1, component: 'Bare', folder: 'bare', props: {}, variants: [] }, 'bare', { library: {} }).unstated; } catch (err) { bare = { err: String(err) }; }
  ok('a contract with no anatomy picks nothing', JSON.stringify(bare.assisted) === '{}', JSON.stringify(bare));
  ok('…and its sheet, which holds no rule, says so', (bare.gaps || []).map((x) => x.at).join() === 'anatomy', JSON.stringify(bare)); }
// (a name the held component gives a text at rest and an instance in a variant: the layer here is the one it can be, so what
// its swap passes there is never opened)
{ const two = { ...cell, props: { ...cell.props, tile: { ...cell.props.tile, swaps: ['slot'] } }, anatomy: { root: cell.anatomy.root, slot: { kind: 'text', parent: 'root', order: 0 } }, variants: [{ when: { on: true }, add: { slot: cell.anatomy.slot } }] };
  const got = [...foreignOpened(row('slot'), { Cell: two, Row: row('slot') })];
  ok('a layer named as a text at rest and an instance in a variant is the instance: what a swap passes there is not opened', !got.includes('cell/slot'), got.join()); }
// (a variant that takes a part out and puts another at its order draws that one there, never the part it took out)
{ const glyph = { kind: 'instance', parent: 'root', order: 0 }, status = { ...cell, component: 'Cell', props: { on: { type: 'boolean', default: false } }, anatomy: { root: cell.anatomy.root, check: { ...glyph, component: 'Check' } }, variants: [{ when: { on: true }, remove: ['check'], add: { info: { ...glyph, component: 'Foreign' } } }] };
  const got = (variants) => [...foreignOpened(row('close'), { Cell: { ...status, variants }, Row: row('close') })].includes('cell/close');
  ok('a layer at the place of a part a variant takes out, of the component that variant puts there, is not opened', !got(status.variants) && got([]), JSON.stringify([got(status.variants), got([])])); }
const alone = { ...cell, anatomy: { root: cell.anatomy.root, slot: cell.anatomy.slot } }, one = sheetAndGaps(row('close'), 'row', { library: { Cell: alone, Row: row('close') } }).unstated.assisted;
ok('…and one opened in the only place it could be says nothing', JSON.stringify(one) === '{}', JSON.stringify(one));
const lib = { Cell: cell, Row: row('close') };
let twice; try { twice = JSON.stringify(sheetAndGaps(openForeign(lib.Row, lib), 'row', { library: lib }).unstated.assisted); } catch (err) { twice = String(err); }
ok('a contract already opened gives its sheet and says the same picks', twice === '{"by-place":["cell/close"]}', twice);
// (the review's inputs, 2026-12-25: a name's own kind comes before its address, as the drawing takes it; and a renamed one of
// several moves every number after it)
{ const at = (kind, order) => ({ kind, parent: 'root', order }), root = { root: { kind: 'container' } }, told = (M, inner) => { const m = placedMatch({ ...root, ...M }, inner); return `${JSON.stringify(m.match)} ${[...m.unsure].sort().join()}`; };
  const mixed = { icon: at('container', 0), icon_2: at('text', 1) }, three = { icon: at('text', 0), icon_2: at('text', 1), icon_3: at('text', 2) };
  ok('a text of a name a box has first is the text of that name, whatever their numbers', told(mixed, { icon: at('text', 1) }) === '{"icon":"icon_2"} ', told(mixed, { icon: at('text', 1) }));
  ok('…and one whose earlier namesakes the contract does not record is the part at its own number', told({ ...mixed, icon_3: at('text', 2) }, { icon_3: at('text', 2) }) === '{"icon_3":"icon_3"} ', told({ ...mixed, icon_3: at('text', 2) }, { icon_3: at('text', 2) }));
  ok('of three of one name the second renamed, no one after it is taken for certain', told(three, { icon: at('text', 0), glyph: at('text', 1), icon_2: at('text', 2) }).endsWith(' icon,icon_2'), told(three, { icon: at('text', 0), glyph: at('text', 1), icon_2: at('text', 2) }));
  ok('…and with none renamed each is its own, certain', told(three, three) === '{"icon":"icon","icon_2":"icon_2","icon_3":"icon_3"} ', told(three, three));
  ok('a layer whose parent the contract does not record is matched under the part of that address', told({ box: at('container', 0), 'box/a': { kind: 'text', parent: 'box', order: 0 } }, { 'box/a': { kind: 'text', parent: 'box', order: 0 } }) === '{"box/a":"box/a"} '); }
{ // (2026-12-25: an icon button's swapped icon drawn and its glyph alone missing: the glyph stood under the component's own icon, a layer nothing draws)
  const part = (parent, kind, more) => ({ kind, parent, order: 0, ...more }), at = 'next/content/arrowRight';
  const btn = { component: 'Btn', props: { icon: { type: 'instance', figma: 'Icon', swaps: ['content/icon'] } }, anatomy: { root: { kind: 'container' }, content: part('root', 'container'), 'content/icon': part('content', 'instance', { component: 'Icon/star', key: 'ks' }), 'content/icon/g': part('content/icon', 'graphic', { background: 'C/ink' }) }, variants: [] };
  const drawn = { root: { kind: 'container' }, next: { kind: 'instance', parent: 'root', component: 'Btn', with: { Icon: 'arrow-right' }, withKeys: { Icon: 'ar' } }, 'next/content': part('next', 'container'), [at]: part('next/content', 'instance', { component: 'Icon/arrow-right', key: 'ar', name: 'arrow-right' }) };
  const got = ownInPlaced({ ...drawn, [`${at}/g`]: part(at, 'graphic', { background: 'C/ink' }) }, drawn, (n) => (n === 'Btn' ? btn : null), new Set(), { byPlace: true })[`${at}/g`];
  ok('the glyph of an icon the drawn side holds is filled under that icon, by the name the library gives it', got && got.parent === at && got.background === 'C/ink', JSON.stringify(got));
}
passed();
