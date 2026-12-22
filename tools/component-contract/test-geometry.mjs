#!/usr/bin/env node
// geometry.mjs: the drawn set's reading held to the library's stored one, per variant and per layer path. A made-up
// reading with one change seeded per kind gives exactly its row; identical readings give none; a reading is read the
// same twice; the walk's rounding is no difference, one step past it is.
import { geometry, TOLERANCE, knownOf, mainsIn, glyphsIn, openedAs, collectionAliases, relaid, UNDRAWN, swapsByKey } from './geometry.mjs';
import { mechanisms } from './eval.mjs';
import { createRequire } from 'node:module';

let n = 0, failed = 0;
const ok = (what, cond, got) => { n++; if (!cond) { failed++; console.log(`FAIL ${what}${got === undefined ? '' : `: ${JSON.stringify(got)}`}`); } };
const copy = (x) => JSON.parse(JSON.stringify(x));

// a two-variant set as the snapshot stores it (full variants; a stored one may be compact, which resolve() reads)
const variant = (name, x) => ({
  name, type: 'COMPONENT', w: 120, h: 40, layout: 'HORIZONTAL', pad: [8, 12, 8, 12], gap: 8, fills: ['Background/brand'], place: { x, y: 0 },
  children: [
    { name: 'Icon', type: 'INSTANCE', w: 16, h: 16, x: 12, y: 12, index: 0, instanceOf: 'Icon/plus / Size=16', instanceOfKey: 'k1' },
    { name: 'Label', type: 'TEXT', w: 60, h: 20, x: 36, y: 10, index: 1, text: 'Add' },
    { name: 'Badge', type: 'FRAME', w: 12, h: 12, x: 100, y: 14, index: 2 },
  ],
});
const library = { name: 'Button', key: 'kb', set: { w: 300, h: 40 }, variants: [variant('Size=md, State=rest', 0), variant('Size=md, State=hover', 140)] };

// (a) the same reading on both sides
ok('(a) identical readings give no row', geometry(library, copy(library)).length === 0, geometry(library, copy(library)));
// the drawing names its axes in the house's order: matched by sorted axis values, not by name as written
const reordered = copy(library); for (const v of reordered.variants) v.name = v.name.split(', ').reverse().join(', ');
ok('(a) variants matched by sorted axis values, whatever order the drawing names them in', geometry(library, reordered).length === 0, geometry(library, reordered));
// ids, keys and a layer's place among hidden siblings are how the store finds things, never a difference
const restamped = copy(library); restamped.key = 'other'; restamped.variants[0].id = '9:9'; restamped.variants[0].children[0].instanceOfKey = 'k2'; restamped.variants[0].children[1].index = 4;
// report d30f0a6e: a variant's cell in its set's grid is the canvas arrangement, never a row; a cell inside the component's
// own grid frame is still compared
{
  const gridded = copy(library); gridded.variants.forEach((v, i) => { v.cell = { row: 0, column: i, rowSpan: 1, columnSpan: 1, alignX: 'CENTER' }; });
  const inner = copy(library); inner.variants[0].children[2].cell = { row: 0, column: 0 };
  const innerMoved = copy(inner); innerMoved.variants[0].children[2].cell = { row: 1, column: 0 };
  ok('(a) a variant\'s cell in its set\'s grid is no row, a cell inside it still is', geometry(gridded, copy(library)).length === 0 && geometry(inner, innerMoved).some((r) => /Badge\.cell$/.test(r.at)), geometry(gridded, copy(library)));
}
ok('(a) ids, keys and index are no difference', geometry(library, restamped).length === 0, geometry(library, restamped));

// (c) one change seeded per kind, each giving exactly its row
const seeded = (what, change, want) => {
  const drawn = copy(library); change(drawn);
  const rows = geometry(library, drawn);
  ok(`(c) ${what} gives exactly its row`, rows.length === 1 && JSON.stringify(rows[0]) === JSON.stringify(want), rows);
};
seeded('a moved layer', (d) => { d.variants[0].children[1].x = 44; }, { at: 'Size=md, State=rest/Label.x', library: 36, drawn: 44 });
seeded('a doubled text', (d) => { d.variants[0].children.push({ ...d.variants[0].children[1], index: 3 }); }, { at: 'Size=md, State=rest/Label#2', library: null, drawn: { kind: 'TEXT' } });
seeded('a layout mode', (d) => { d.variants[1].layout = 'VERTICAL'; }, { at: 'Size=md, State=hover.layout', library: 'HORIZONTAL', drawn: 'VERTICAL' });
// (the walk records visible layers only: a layer drawn hidden is a layer the drawn reading lacks)
seeded('a hidden layer', (d) => { d.variants[1].children.splice(2, 1); }, { at: 'Size=md, State=hover/Badge', library: { kind: 'FRAME' }, drawn: null });
seeded('a wrong size', (d) => { d.variants[0].children[2].w = 24; }, { at: 'Size=md, State=rest/Badge.w', library: 12, drawn: 24 });
seeded('a variant\'s place in its set', (d) => { d.variants[1].place = { x: 0, y: 60 }; }, { at: 'Size=md, State=hover.place', library: { x: 140, y: 0 }, drawn: { x: 0, y: 60 } });
seeded('the set\'s size', (d) => { d.set = { w: 260, h: 100 }; }, { at: 'Button.set', library: { w: 300, h: 40 }, drawn: { w: 260, h: 100 } });
// a place is the variant's x and y in its set as recorded, compared as they are: a set padded otherwise, or shifted
// whole, is a row per variant; a variant one side lacks moves no other
{ const shifted = copy(library); for (const v of shifted.variants) v.place = { x: v.place.x + 24, y: v.place.y + 24 };
  ok('a set shifted whole, its size the same, is a place row per variant', geometry(library, shifted).map((r) => r.at).join() === 'Size=md, State=rest.place,Size=md, State=hover.place', geometry(library, shifted));
  const lacks = copy(library); lacks.variants.shift();
  ok('a variant the drawing lacks is its row alone, the others\' places unmoved', geometry(library, lacks).map((r) => r.at).join() === 'Size=md, State=rest', geometry(library, lacks)); }
seeded('a variant only the drawing has', (d) => { d.variants.push({ ...copy(d.variants[0]), name: 'Size=lg, State=rest' }); }, { at: 'Size=lg, State=rest', library: null, drawn: { kind: 'variant' } });
seeded('a layer only the drawing has', (d) => { d.variants[1].children.push({ name: 'Extra', type: 'FRAME', w: 4, h: 4 }); }, { at: 'Size=md, State=hover/Extra', library: null, drawn: { kind: 'FRAME' } });
// (a stored spec is compact: its default is a variant too, not counted among its deltas)
const { compact } = createRequire(import.meta.url)('../snapshot/spec.cjs');
const grown = copy(library); grown.variants.push({ ...copy(grown.variants[0]), name: 'Size=lg, State=rest' });
ok('a stored compact spec\'s default is matched; an extra drawn variant is still a row', JSON.stringify(geometry(compact(copy(library)), grown)) === JSON.stringify([{ at: 'Size=lg, State=rest', library: null, drawn: { kind: 'variant' } }]), geometry(compact(copy(library)), grown));
seeded('a variant the drawing lacks', (d) => { d.variants.pop(); }, { at: 'Size=md, State=hover', library: { kind: 'variant' }, drawn: null });

// a vector's outline (snapshot 0.85.0): a dot drawn back square, at its size, is a row
const round = [{ windingRule: 'NONE', data: 'M 8 4 C 8 6.21 6.21 8 4 8 Z' }], box = [{ windingRule: 'NONZERO', data: 'M 0 0 L 8 0 L 8 8 L 0 8 Z' }];
const dotted0 = copy(library); dotted0.variants[0].children.push({ name: 'Dot', type: 'VECTOR', w: 8, h: 8, x: 4, y: 4, index: 3, outline: 'a1b2c3d4', paths: round });
const squared = copy(dotted0); Object.assign(squared.variants[0].children[3], { outline: 'b2c3d4e5', paths: box });
ok('(c) a vector\'s outline gives exactly its rows, the digest and the paths', JSON.stringify(geometry(dotted0, squared)) === JSON.stringify([{ at: 'Size=md, State=rest/Dot.outline', library: 'a1b2c3d4', drawn: 'b2c3d4e5' }, { at: 'Size=md, State=rest/Dot.paths', library: round, drawn: box }]), geometry(dotted0, squared));

// a path that says nothing beyond its box (a line along it) is the box: written another way round, it is no row, its
// outline neither; a closed box path is more than its box (its fill rule: NONE an outline only, drawn back filled)
// (2026-12-10: the walk stores path points at six decimals, a library snapshot taken before at two: the same points)
const fine = copy(dotted0); fine.variants[0].children[3].paths = [{ windingRule: 'NONZERO', data: 'M 320 160 C 320 248.370003 248.370003 320 160 320 Z' }];
const coarse = copy(dotted0); coarse.variants[0].children[3].paths = [{ windingRule: 'NONZERO', data: 'M 320 160 C 320 248.37 248.37 320 160 320 Z' }];
const moved = copy(dotted0); moved.variants[0].children[3].paths = [{ windingRule: 'NONZERO', data: 'M 320 160 C 320 248.41 248.37 320 160 320 Z' }];
ok('(c) a vector\'s paths held at six decimals against the same points at two are no row; a point a hundredth off still is',
  !geometry(coarse, fine).some((r) => /\.paths$/.test(r.at)) && geometry(coarse, moved).some((r) => /\.paths$/.test(r.at)), JSON.stringify(geometry(coarse, fine)));
// (2026-12-10: a drawn size read at six decimals, 287.98999, is one step of the walk's rounding from a library's 288 stored
// at two, though 0.01001 apart; two steps off is still a row)
{ const at6 = copy(library), off2 = copy(library); at6.variants[0].children[0].w = library.variants[0].children[0].w - 0.01001; off2.variants[0].children[0].w = library.variants[0].children[0].w - 0.02;
  ok('(e) a size read at six decimals one rounding step off is no row; two steps off is', geometry(library, at6).length === 0 && geometry(library, off2).length === 1, JSON.stringify(geometry(library, at6))); }
const lined = copy(library); lined.variants[0].children.push({ name: 'Rule', type: 'VECTOR', w: 120, h: 0, x: 0, y: 40, index: 3, outline: 'c1c1c1c1', paths: [{ windingRule: 'NONE', data: 'M 120 0 L 0 0' }] });
const linedBack = copy(lined); Object.assign(linedBack.variants[0].children[3], { outline: 'd2d2d2d2', paths: [{ windingRule: 'NONE', data: 'M 0 0 L 120 0' }] });
ok('a line along its box drawn the other way round is no row', geometry(lined, linedBack).length === 0, geometry(lined, linedBack));
const boxed = copy(dotted0); Object.assign(boxed.variants[0].children[3], { outline: 'e3e3e3e3', paths: [{ windingRule: 'NONE', data: 'M 0 0 L 8 0 L 8 8 L 0 8 L 0 0 Z' }] });
ok('an outline-only box drawn back as a filled one is its rows', geometry(boxed, squared).length === 2, geometry(boxed, squared));
ok('…a box drawn for a dot still is', geometry(dotted0, squared).length === 2, geometry(dotted0, squared));
// a loose vector the library recorded an outline for and no paths (past the walk's cap) is drawn as its box: its row says so
const capped = copy(dotted0), cappedDrawn = copy(squared); delete capped.variants[0].children[3].paths; delete cappedDrawn.variants[0].children[3].paths;
ok('a vector past the walk\'s cap says why its outline differs', geometry(capped, cappedDrawn)[0].why === 'paths past the walk\'s cap: drawn as its box', geometry(capped, cappedDrawn));
// the drawn walk records the box it drew as paths: that row is the same known cause, so it says why too
const cappedBox = copy(capped); cappedBox.variants[0].children[3] = { ...cappedDrawn.variants[0].children[3], paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 8 0 L 8 8 L 0 8 Z' }] };
ok('…and so does its paths row, the box the drawing walked', geometry(capped, cappedBox).length > 0 && geometry(capped, cappedBox).every((r) => r.why === 'paths past the walk\'s cap: drawn as its box'), geometry(capped, cappedBox));
ok('…one whose paths were recorded gives no reason: the outline drawn is a difference', geometry(dotted0, squared).every((r) => !('why' in r)), geometry(dotted0, squared));
const placedDot = copy(capped); placedDot.variants[0].children[3] = { name: 'Badge', type: 'INSTANCE', w: 8, h: 8, x: 4, y: 4, index: 3, children: [capped.variants[0].children[3]] };
const placedDrawn = copy(placedDot); placedDrawn.variants[0].children[3].children[0].outline = 'b2c3d4e5';
ok('…nor one inside an instance, whose paths the walk never records', geometry(placedDot, placedDrawn).length === 1 && !('why' in geometry(placedDot, placedDrawn)[0]), geometry(placedDot, placedDrawn));

// rows are counted, not deduped: the same change in both variants is two rows
const both = copy(library); for (const v of both.variants) v.children[1].x = 44;
ok('the same change in two variants is two rows', geometry(library, both).length === 2, geometry(library, both));
// a layer's name holding the separators a row's place is read by (/ and .) does not split it
const dotted = copy(library), dottedDrawn = copy(library);
dotted.variants[0].children[1].name = dottedDrawn.variants[0].children[1].name = 'Label/1.5';
dottedDrawn.variants[0].children[1].x = 40;
ok('a layer named with / and . keeps one segment', geometry(dotted, dottedDrawn)[0].at === 'Size=md, State=rest/Label_1_5.x', geometry(dotted, dottedDrawn));

// a field the stored snapshot recorded nowhere (an older plugin) is left out, as the store's notes leave it out
const old = copy(library); delete old.set; for (const v of old.variants) delete v.place;
ok('a set size and variant places an older snapshot never recorded are no row', geometry(old, copy(library), { known: new Set(['name', 'type', 'w', 'h', 'x', 'y', 'layout', 'pad', 'gap', 'fills', 'text', 'index', 'instanceOf', 'instanceOfKey']) }).length === 0, geometry(old, copy(library), { known: new Set(['w']) }));
// the drawn side losing a field the library has is a row whatever was recorded
const lost = copy(library); delete lost.variants[0].children[1].text;
ok('a field only the library has is a row', geometry(library, lost, { known: new Set() }).length === 1, geometry(library, lost, { known: new Set() }));

// (b) determinism: the same pair read twice gives the same rows, in the same order
const noisy = copy(library); noisy.variants[0].children[1].x = 44; noisy.variants[1].layout = 'VERTICAL'; noisy.variants[1].children.splice(2, 1);
ok('(b) the same reading twice gives the same rows', JSON.stringify(geometry(library, noisy)) === JSON.stringify(geometry(library, copy(noisy))), geometry(library, noisy));

// (e) noise: the walk rounds every number to two decimals, so two readings of one value can differ by one step
ok('(e) the tolerance is one step of the walk\'s rounding', TOLERANCE === 0.01, TOLERANCE);
const jitter = copy(library); jitter.variants[0].w = 120.01; jitter.variants[0].children[0].x = 11.99; jitter.variants[1].place = { x: 140.01, y: 0 }; jitter.set = { w: 299.99, h: 40 }; jitter.variants[0].pad = [8.01, 12, 8, 12];
ok('(e) a difference of one rounding step, in a number, a list or an object, is no row', geometry(library, jitter).length === 0, geometry(library, jitter));
const past = copy(library); past.variants[0].w = 120.02;
ok('(e) two steps is a row', geometry(library, past).length === 1, geometry(library, past));
ok('(e) a tolerance given is used', geometry(library, past, { tolerance: 0.5 }).length === 0);
const text = copy(library); text.variants[0].children[1].text = 'Add ';
ok('(e) words are compared exactly', geometry(library, text).length === 1, geometry(library, text));

// the rows rank as eval's mechanisms() ranks the Figma leg's: by field and each side's shape
const ranked = mechanisms({ Button: geometry(library, noisy) }).map((g) => g.key).sort();
ok('rows rank by field in mechanisms()', JSON.stringify(ranked) === JSON.stringify(['element | el:FRAME → none', 'layout | word → word', 'x | num → num']), ranked);

// (review 2026-11-23) the walk leaves a default out (opacity 1, no rotation, no clipping), so a field no library layer
// sets is recorded nowhere and the absence rule alone hid it: a snapshot taken by the walk's own release counts every field
const plain = { name: 'Tag', variants: [{ name: 'Tag', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'Label', type: 'TEXT', w: 30, h: 16 }] }] };
const odd = copy(plain); Object.assign(odd.variants[0].children[0], { opacity: 0.5, clips: true, absolute: true, rotation: 90 });
const tokensAt = (v) => ({ _meta: { plugin: v } });
ok('fields no library layer sets are rows when the snapshot is the walk\'s own release', geometry(plain, odd, { known: knownOf(tokensAt('0.84.0'), { tag: plain }, '0.84.0') }).length === 4, geometry(plain, odd, { known: knownOf(tokensAt('0.84.0'), { tag: plain }, '0.84.0') }));
ok('an older release\'s snapshot keeps the absence rule', geometry(plain, odd, { known: knownOf(tokensAt('0.83.0'), { tag: plain }, '0.84.0') }).length === 0);
ok('a snapshot that names no release keeps the absence rule', geometry(plain, odd, { known: knownOf({}, { tag: plain }, '0.84.0') }).length === 0);
// a single component's boolean flips are named after its raw name, the drawing after the contract's: matched by axes
const single = { name: '_Badge', variants: [{ name: '_Badge', type: 'COMPONENT', w: 20, h: 20 }, { name: '_Badge, Dot=false', type: 'COMPONENT', w: 16, h: 20 }] };
const singleDrawn = { name: 'Badge', variants: [{ name: 'Badge', type: 'COMPONENT', w: 20, h: 20 }, { name: 'Badge, Dot=false', type: 'COMPONENT', w: 16, h: 20 }] };
ok('a single component\'s flipped variants match by their axes, whatever it is named', geometry(single, singleDrawn).length === 0, geometry(single, singleDrawn));
const singleOff = copy(singleDrawn); singleOff.variants[1].w = 18;
ok('and are compared', JSON.stringify(geometry(single, singleOff)) === JSON.stringify([{ at: 'Dot=false.w', library: 16, drawn: 18 }]), geometry(single, singleOff));

// an instance's `overrides` names the fields Figma marks as touched, no values (code.js): a correct drawing can touch
// fewer, and the values it would hide are compared on their own fields
{ const lib = copy(library), drawn = copy(library);
  lib.variants[0].children[0].overrides = ['fills,height,name,width', 'fillStyleId,fills,fontSize'];
  drawn.variants[0].children[0].overrides = ['height,name,width'];
  ok('an instance\'s overrides list is bookkeeping, no row', geometry(lib, drawn).length === 0, geometry(lib, drawn)); }
{ const lib = copy(library), drawn = copy(library); lib.variants[0].children[0].foreign = true;
  ok('the walk\'s foreign mark on an instance is bookkeeping, no row', geometry(lib, drawn).length === 0, geometry(lib, drawn)); }
// a set the library lays out as a grid is drawn by hand at its size (placeVariants): its size held, its layout not
{ const one = (set) => ({ name: 'G', set, variants: [{ name: 'A=p', type: 'COMPONENT', w: 10, h: 10 }] });
  const grid = { w: 200, h: 100, layout: 'GRID', pad: [0, 0, 0, 0], gap: 0, wrap: false, align: 'MIN/MIN' };
  ok('a grid set drawn by hand at its size is no row', geometry(one(grid), one({ w: 200, h: 100 })).length === 0, geometry(one(grid), one({ w: 200, h: 100 })));
  ok('…at another size it is one', geometry(one(grid), one({ w: 240, h: 100 })).some((r) => r.at === 'G.set'));
  ok('…and a row or column layout the drawing repeats is still held whole', geometry(one({ ...grid, layout: 'VERTICAL' }), one({ w: 200, h: 100 })).some((r) => r.at === 'G.set')); }
// a set's stroke (snapshot 0.108.0): its paint is the drawing's own, never a row; its sides, alignment and room are held
// where the library's set paints one; an older walk's set, which records none, holds only its size and layout
{ const one = (set) => ({ name: 'R', set, variants: [{ name: 'A=p', type: 'COMPONENT', w: 10, h: 10 }] });
  const lay = { w: 506, h: 74, layout: 'HORIZONTAL', pad: [24, 24, 24, 24], gap: 24, wrap: false, align: 'MIN/CENTER', sizing: 'HUG/HUG' };
  const lib = { ...lay, strokes: ['#9747FF'], strokeSides: [1, 1, 1, 1], strokeAlign: 'INSIDE', strokesInLayout: true };
  const drawn = { ...lib, strokes: ['#9647FF'] };
  ok('a set\'s stroke drawn in another paint, at the library\'s sides and room, is no row', geometry(one(lib), one(drawn)).length === 0, geometry(one(lib), one(drawn)));
  ok('…out of its layout where the library\'s takes room, it is one', geometry(one(lib), one({ ...drawn, strokesInLayout: false })).some((r) => r.at === 'R.set'));
  const bound = { ...lib, bindings: { strokeWeight: ['Stroke/1', 'Stroke/1', 'Stroke/1', 'Stroke/1'] } };
  ok('…its weight bound as the library\'s is no row; drawn unbound where the library binds it, a row',
    geometry(one(bound), one({ ...bound, strokes: ['#9647FF'] })).length === 0 && geometry(one(bound), one(drawn)).some((r) => r.at === 'R.set'), geometry(one(bound), one(drawn)));
  ok('…and an older walk\'s set, recording no stroke, holds only its size and layout, whatever the drawing\'s stroke', geometry(one(lay), one(drawn)).length === 0
    && geometry(one({ ...lay, strokesInLayout: false }), one({ ...drawn, strokesInLayout: false })).length === 0, geometry(one(lay), one(drawn))); }
// an instance's layers are recorded only where something inside it is overridden: one side recorded them (a fill style
// set again to its own value), the other did not, and its layers are its main's, held layer by layer, never every
// layer missing (2026-11-30: 2,146 rows in 29 components of three libraries)
{ const main = { name: '_Head', key: 'kh', variants: [
    { name: 'Size=lg', type: 'COMPONENT', w: 100, h: 20, children: [{ name: 'Line', type: 'RECTANGLE', w: 80, h: 8, x: 0, y: 6, fills: ['Skeleton'] }, { name: 'Chevron', type: 'INSTANCE', w: 16, h: 16, x: 84, y: 2, instanceOf: 'Chevron', instanceOfKey: 'kc' }] },
    { name: 'Size=sm', type: 'COMPONENT', w: 100, h: 16, children: [{ name: 'Line', type: 'RECTANGLE', w: 80, h: 6, x: 0, y: 5, fills: ['Skeleton'] }] }] };
  const placed = (kids) => ({ name: 'Head', type: 'INSTANCE', w: 100, h: 20, instanceOf: '_Head / Size=lg', instanceOfKey: 'kh', ...(kids && { overrides: ['fillStyleId'], children: kids }) });
  const set = (inst) => ({ name: 'Item', variants: [{ name: 'State=skeleton', type: 'COMPONENT', w: 100, h: 20, children: [inst] }] });
  const recorded = set(placed(copy(main.variants[0].children))), bare = set(placed(null));
  const mainOf = mainsIn({ head: main });
  ok("one side's instance recorded with its layers, the other's not: without the store every layer is a row, as before",
    geometry(recorded, bare).filter((r) => r.drawn === null && r.library && r.library.kind).length === 2);
  ok("…with the store, the unrecorded side is its main's layers: no row, either way round", geometry(recorded, bare, { mainOf }).length === 0 && geometry(bare, recorded, { mainOf }).length === 0, geometry(recorded, bare, { mainOf }));
  const recoloured = set(placed(copy(main.variants[0].children))); recoloured.variants[0].children[0].children[0].fills = ['Brand'];
  ok('…and an override the other side lacks is the field it changes, not a missing layer',
    JSON.stringify(geometry(recoloured, bare, { mainOf })) === JSON.stringify([{ at: 'State=skeleton/Head/Line.fills', library: ['Brand'], drawn: ['Skeleton'] }]), geometry(recoloured, bare, { mainOf }));
  const inputs = JSON.stringify([recorded, bare]); geometry(recorded, bare, { mainOf });
  ok('…and neither reading is changed by the compare', JSON.stringify([recorded, bare]) === inputs);
  const unknown = set({ ...placed(null), instanceOf: 'Other / Size=lg', instanceOfKey: 'kx' });
  ok('…an instance whose main the store does not hold stays as read', geometry(set(placed(copy(main.variants[0].children))), unknown, { mainOf }).some((r) => r.drawn === null && r.library && r.library.kind === 'RECTANGLE'));
  ok('mainsIn: by key, else by name and variant axes (a page prefix allowed), a single component its own, none unknown',
    mainOf({ instanceOf: 'Renamed / Size=sm', instanceOfKey: 'kh' }) === mainOf({ instanceOf: 'Page/_Head / Size=sm' }) && mainOf({ instanceOf: '_Head / Size=sm' }).h === 16
    && mainsIn({ b: { name: 'Badge', default: { name: 'Badge', type: 'COMPONENT', w: 8 }, variants: [{ name: 'Badge, Dot=false', delta: { w: 6 } }] } })({ instanceOf: 'Badge' }).w === 8
    && mainOf({ instanceOf: 'Nothing / Size=lg' }) === null && mainOf({ instanceOf: '_Head / Size=xl' }) === null && mainOf({}) === null); }
// review of the above: the main's layers as the walk reads them inside an instance (no vector paths, no index); the
// instance's own props choose the main's layers (a boolean flipped, a text or swap the main does not show); a name two
// files share is no answer
{ const glyph = { name: 'Glyph', type: 'VECTOR', w: 16, h: 16, x: 0, y: 0, index: 0, outline: 'o1', paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 16 16' }] };
  const main = { name: '_Close', key: 'kq', props: { Close: 'BOOLEAN', Label: 'TEXT' }, variants: [
    { name: 'Size=lg', type: 'COMPONENT', w: 40, h: 16, children: [glyph, { name: 'Label', type: 'TEXT', w: 20, h: 16, x: 20, y: 0, index: 1, text: 'Close' }] },
    { name: 'Size=lg, Close=False', type: 'COMPONENT', w: 20, h: 16, children: [{ name: 'Label', type: 'TEXT', w: 20, h: 16, x: 0, y: 0, index: 1, text: 'Close' }] }] };
  const inside = (kids) => kids.map(({ paths: _p, index: _i, ...rest }) => rest);
  const inst = (props, kids) => ({ name: 'Q', type: 'INSTANCE', w: 40, h: 16, instanceOf: '_Close / Size=lg', instanceOfKey: 'kq', props, ...(kids && { overrides: ['locked'], children: kids }) });
  const set = (i) => ({ name: 'Bar', variants: [{ name: 'Tone=on', type: 'COMPONENT', w: 40, h: 16, children: [i] }] });
  const mainOf = mainsIn({ q: main });
  const on = { Close: true, Label: 'Close' }, off = { Close: false, Label: 'Close' };
  ok('a main\'s vector filled in is read as inside an instance, its paths and place unrecorded: no row',
    geometry(set(inst(on, inside(main.variants[0].children))), set(inst(on, null)), { mainOf }).length === 0, geometry(set(inst(on, inside(main.variants[0].children))), set(inst(on, null)), { mainOf }));
  ok('a boolean the instance holds at the store\'s flip takes the flip\'s layers: no extra layer',
    geometry(set(inst(off, inside(main.variants[1].children))), set(inst(off, null)), { mainOf }).length === 0, geometry(set(inst(off, inside(main.variants[1].children))), set(inst(off, null)), { mainOf }));
  ok('a text the main does not show, a boolean never flipped, or two flips at once: no main', mainOf(inst({ Close: true, Label: 'Dismiss' })) === null
    && mainsIn({ q: { ...main, props: { ...main.props, Other: 'BOOLEAN' } } })(inst({ ...on, Other: false })) === null
    && mainsIn({ q: { ...main, props: { ...main.props, Dot: 'BOOLEAN' }, variants: [...main.variants, { name: 'Size=lg, Dot=True', type: 'COMPONENT' }] } })(inst({ ...off, Dot: true })) === null);
  const twin = { ...main, key: 'kz' };
  ok('a name two files hold, with no key that tells them apart, is no main', mainsIn({ a: main, b: twin })({ instanceOf: '_Close / Size=lg', props: on }) === null
    && mainsIn({ a: main, b: twin })({ instanceOf: '_Close / Size=lg', instanceOfKey: 'kz', props: on }) !== null); }
// a library walked before 0.101.0 recorded no layers for an instance whose only overrides were of props, names or
// visibility on its layers; today's walk of the drawing records them: the library's layers there are unknown, not its
// main's (a hidden layer read as one only the library has), and neither side's are compared
{ const main = { name: '_Row', key: 'kr', variants: [{ name: 'Size=md', type: 'COMPONENT', w: 60, h: 20, children: [{ name: 'Icon', type: 'FRAME', w: 16, h: 16, x: 0, y: 2 }, { name: 'Text', type: 'TEXT', w: 40, h: 20, x: 20, y: 0, text: 'Row' }] }] };
  const inst = (overrides, kids) => ({ name: 'R', type: 'INSTANCE', w: 60, h: 20, instanceOf: '_Row / Size=md', instanceOfKey: 'kr', props: {}, ...(kids && { overrides, children: kids }) });
  const set = (i) => ({ name: 'List', variants: [{ name: 'Size=md', type: 'COMPONENT', w: 60, h: 20, children: [i] }] });
  const mainOf = mainsIn({ r: main });
  const hidden = set(inst(['visible'], [{ name: 'Text', type: 'TEXT', w: 40, h: 20, x: 20, y: 0, text: 'Row' }])), lib = set(inst(null, null));
  { const frame = (extra) => ({ name: 'Radio', variants: [{ name: 'State=Rest', type: 'COMPONENT', w: 20, h: 20, layout: 'HORIZONTAL', ...extra }] });
    const rows = (a, b, release) => geometry(frame(a), frame(b), { libraryRelease: release }).map((r) => r.at.replace(/^[^.]*\./, ''));
    const ink = { strokes: ['c'], strokeSides: [1, 1, 1, 1] };
    ok('a stroke field is compared by what Figma draws with it: strokes in layout only on an auto layout frame\'s own inside stroke, whatever walk took the library; nothing of a stroke that paints nothing',
      !rows({}, { strokesInLayout: true }, '0.86.0').length && !rows({}, { strokesInLayout: true }, '0.107.0').length
      && rows(ink, { ...ink, strokesInLayout: true }, '0.86.0').includes('strokesInLayout')
      && !rows({ ...ink, strokeAlign: 'CENTER' }, { ...ink, strokeAlign: 'CENTER', strokesInLayout: true }).length
      && !rows({ ...ink, layout: undefined }, { ...ink, layout: undefined, strokesInLayout: true }).length
      && !rows({ strokeSides: [1, 1, 1, 1], dashed: [2, 2], bindings: { strokeWeight: ['S/1', 'S/1', 'S/1', 'S/1'] } }, {}).length
      && !rows({ strokes: ['c'], strokeSides: [0, 0, 0, 0] }, {}).length
      && rows({ ...ink, dashed: [2, 2] }, ink).includes('dashed') && rows({ ...ink, bindings: { strokeWeight: ['S/1', 'S/1', 'S/1', 'S/1'] } }, ink).includes('bindings.strokeWeight'),
      rows({}, { strokesInLayout: true }, '0.107.0'));
    ok('a join is a difference where the stroke draws, and none where it draws nothing', rows({ ...ink, strokeJoin: 'ROUND' }, ink).includes('strokeJoin') && !rows({ strokeSides: [1, 1, 1, 1], strokeJoin: 'ROUND' }, {}).length); }
  { const line = (extra) => ({ name: 'L', variants: [{ name: 'Default', type: 'COMPONENT', w: 20, h: 0, children: [{ name: 'L', type: 'LINE', w: 20, h: 0, strokes: ['c'], strokeSides: [1, 1, 1, 1], ...extra }] }] });
    const known = new Set(['strokes', 'strokeSides', 'w', 'h']);
    ok('a stroke field an older walk never recorded (not known) is no row, as any field: a drawn cap against a library walked before caps', !geometry(line({}), line({ strokeCap: 'ROUND' }), { known }).length
      && geometry(line({}), line({ strokeCap: 'ROUND' }), { known: new Set([...known, 'strokeCap']) }).some((r) => r.at.endsWith('.strokeCap'))); }
  ok('a library walked before 0.101.0, the drawing\'s insides recorded only for a hidden layer: unknown there, no row', geometry(lib, hidden, { mainOf, libraryRelease: '0.100.5' }).length === 0, geometry(lib, hidden, { mainOf, libraryRelease: '0.100.5' }));
  ok('…walked by 0.101.0 on, the hidden layer is a difference', geometry(lib, hidden, { mainOf, libraryRelease: '0.101.0' }).some((r) => r.at.endsWith('/Icon') && r.drawn === null));
  const recoloured = set(inst(['fills'], [{ name: 'Icon', type: 'FRAME', w: 16, h: 16, x: 0, y: 2, fills: ['Brand'] }, { name: 'Text', type: 'TEXT', w: 40, h: 20, x: 20, y: 0, text: 'Row' }]));
  ok('…and an override any release records is held to the main on an older library too', geometry(lib, recoloured, { mainOf, libraryRelease: '0.100.5' }).some((r) => r.at.endsWith('/Icon.fills')));
  const noisy = set(inst(['reactions', 'visible'], [{ name: 'Text', type: 'TEXT', w: 40, h: 20, x: 20, y: 0, text: 'Row' }]));
  ok('…unknown too where the drawing overrides a hidden layer beside a field the library never touched', geometry(lib, noisy, { mainOf, libraryRelease: '0.100.5' }).length === 0, geometry(lib, noisy, { mainOf, libraryRelease: '0.100.5' }));
  ok('…and a library walked by no recorded release is older than 0.101.0', geometry(lib, hidden, { mainOf, libraryRelease: null }).length === 0); }
// an instance inside an instance is recorded against the enclosing main's copy of it, not against its own main: Figma
// lists its overrides relative to that copy. The drawing's nested icon, unoverridden there, is bare; the library's,
// recoloured, recorded; the icon's own main is no component the store holds, the enclosing one is, and records it:
// the bare side's layers are that copy's, never every layer missing (2026-11-30)
{ const glyph = (fills) => ({ name: 'Glyph', type: 'VECTOR', w: 12, h: 9, x: 3, y: 4, fills });
  const icon = (kids, extra = {}) => ({ name: 'Icon', type: 'INSTANCE', w: 18, h: 18, x: 0, y: 0, instanceOf: 'Icons/check', instanceOfKey: 'ki', props: {}, ...extra, ...(kids && { overrides: ['fillStyleId'], children: kids }) });
  const main = { name: '_Segment', key: 'ks', variants: [{ name: 'Selected=True', type: 'COMPONENT', w: 100, h: 40, children: [{ name: 'Box', type: 'FRAME', w: 100, h: 40, x: 0, y: 0, index: 0, children: [icon([glyph(['On container'])])] }] }] };
  const segment = (inner) => ({ name: 'Start', type: 'INSTANCE', w: 104, h: 40, instanceOf: '_Segment / Selected=True', instanceOfKey: 'ks', props: {}, overrides: ['width'], children: [{ name: 'Box', type: 'FRAME', w: 104, h: 40, x: 0, y: 0, children: [inner] }] });
  const set = (inst) => ({ name: 'Group', variants: [{ name: 'Size=md', type: 'COMPONENT', w: 104, h: 40, children: [inst] }] });
  const mainOf = mainsIn({ s: main });
  const lib = set(segment(icon([glyph(['On container'])]))), drawn = set(segment(icon(null)));
  ok('a nested instance bare on one side, its own main not held: its layers are the enclosing main\'s copy, no row', geometry(lib, drawn, { mainOf }).length === 0 && geometry(drawn, lib, { mainOf }).length === 0, geometry(lib, drawn, { mainOf }));
  const recoloured = set(segment(icon([glyph(['Brand'])])));
  ok('…and the library\'s override past that copy is the field it changes', JSON.stringify(geometry(recoloured, drawn, { mainOf })) === JSON.stringify([{ at: 'Size=md/Start/Box/Icon/Glyph.fills', library: ['Brand'], drawn: ['On container'] }]), geometry(recoloured, drawn, { mainOf }));
  const swapped = set(segment(icon(null, { instanceOf: 'Icons/close', instanceOfKey: 'kx' })));
  ok('…a nested instance swapped for another main is not the enclosing copy: as read', geometry(lib, swapped, { mainOf }).some((r) => r.at === 'Size=md/Start/Box/Icon/Glyph' && r.drawn === null));
  // review: a variant swap within the icon's own set keeps its key's set but not its name; a bare instance's own props
  // are no override the walk records: neither is the enclosing copy, so its layers stay as read
  const variantSwap = set(segment(icon(null, { instanceOf: 'Icons / Glyph=close', instanceOfKey: 'ki' })));
  const libV = set(segment(icon([glyph(['On container'])], { instanceOf: 'Icons / Glyph=check' })));
  const mainV = { ...main, variants: [{ ...main.variants[0], children: [{ ...main.variants[0].children[0], children: [icon([glyph(['On container'])], { instanceOf: 'Icons / Glyph=check' })] }] }] };
  ok('…a variant swapped within the icon\'s set is not the enclosing copy: as read', geometry(libV, variantSwap, { mainOf: mainsIn({ s: mainV }) }).some((r) => r.at === 'Size=md/Start/Box/Icon/Glyph' && r.drawn === null));
  const textSet = set(segment(icon(null, { props: { Label: 'Wrong' } })));
  ok('…nor one at other props (a text set on it): as read', geometry(lib, textSet, { mainOf }).some((r) => r.at === 'Size=md/Start/Box/Icon/Glyph' && r.drawn === null));
  ok('…and without the store, as before', geometry(lib, drawn).some((r) => r.at === 'Size=md/Start/Box/Icon/Glyph' && r.drawn === null)); }
// a text or swap whose value the main's layers do not show is no answer, unless they hold no text and no instance for
// it to set: its layer hidden there, it shows nowhere (a dot badge whose label prop's layer is hidden in its small size)
{ const main = { name: 'Dots', key: 'kd', props: { Label: 'TEXT', Size: ['Large', 'Small'] }, variants: [
    { name: 'Size=Large', type: 'COMPONENT', w: 16, h: 16, children: [{ name: 'Label', type: 'TEXT', w: 8, h: 16, x: 4, y: 0, text: '3' }] },
    { name: 'Size=Small', type: 'COMPONENT', w: 6, h: 6, children: [{ name: 'Spacer', type: 'FRAME', w: 2, h: 2, x: 2, y: 2, children: [] }] }] };
  const inst = (kids, props = { Label: '9', Size: 'Small' }) => ({ name: 'Dot', type: 'INSTANCE', w: 6, h: 6, instanceOf: 'Dots / Size=Small', instanceOfKey: 'kd', props, ...(kids && { overrides: ['height,width'], children: kids }) });
  const set = (i) => ({ name: 'Nav', variants: [{ name: 'State=on', type: 'COMPONENT', w: 40, h: 40, children: [i] }] });
  const mainOf = mainsIn({ d: main });
  ok('a text prop no layer of the main can show: the main is the answer', !!mainOf(inst(null)) && mainOf(inst(null)).w === 6);
  ok('…so the bare side is its layers: no row', geometry(set(inst([{ name: 'Spacer', type: 'FRAME', w: 2, h: 2, x: 2, y: 2, children: [] }])), set(inst(null)), { mainOf }).length === 0,
    geometry(set(inst([{ name: 'Spacer', type: 'FRAME', w: 2, h: 2, x: 2, y: 2, children: [] }])), set(inst(null)), { mainOf }));
  ok('…and a layer the other side truly draws otherwise is its row', JSON.stringify(geometry(set(inst([{ name: 'Spacer', type: 'FRAME', w: 3, h: 2, x: 2, y: 2, children: [] }])), set(inst(null)), { mainOf }))
    === JSON.stringify([{ at: 'State=on/Dot/Spacer.w', library: 3, drawn: 2 }]), geometry(set(inst([{ name: 'Spacer', type: 'FRAME', w: 3, h: 2, x: 2, y: 2, children: [] }])), set(inst(null)), { mainOf }));
  const withInstance = { ...main, variants: [main.variants[0], { ...main.variants[1], children: [{ name: 'Spacer', type: 'FRAME', w: 2, h: 2, x: 2, y: 2, children: [{ name: 'Glyph', type: 'INSTANCE', w: 2, h: 2, x: 0, y: 0, instanceOf: 'G' }] }] }] };
  ok('…but one holding an instance, where a text could be set, is still no answer', mainsIn({ d: withInstance })(inst(null)) === null);
  const cut = { ...main, variants: [main.variants[0], { ...main.variants[1], children: [{ name: 'Box', type: 'FRAME', w: 2, h: 2, x: 2, y: 2 }] }] };
  ok('…nor one holding a frame whose layers the walk cut (no children recorded): it may hold a text', mainsIn({ d: cut })(inst(null)) === null);
  ok('…nor a main whose text shows another value', mainOf({ ...inst(null, { Label: '9', Size: 'Large' }), instanceOf: 'Dots / Size=Large' }) === null); }
// an instance the store's main is refused for (a swap at a value its layers do not show) still holds copies of its
// nested instances: a nested instance bare there, the same main at the same props, takes that copy's layers where they
// hold nothing a text or a swap could set; its own main no component the store holds (2026-11-30)
{ const glyph = (fills) => ({ name: 'glyph', type: 'VECTOR', w: 12, h: 9, x: 3, y: 4, fills });
  const check = (kids, extra = {}) => ({ name: 'Selected icon', type: 'INSTANCE', w: 18, h: 18, x: 12, y: 5, instanceOf: 'Icons/check', instanceOfKey: 'kc', props: {}, ...extra, ...(kids && { overrides: ['fillStyleId'], children: kids }) });
  const label = { name: 'label', type: 'TEXT', w: 35, h: 20, x: 38, y: 4, text: 'Label' };
  const main = { name: 'Seg', key: 'kg', props: { Icon: 'INSTANCE_SWAP', 'Label text': 'TEXT', Configuration: ['Label only', 'Label & icon'] }, variants: [
    { name: 'Configuration=Label only', type: 'COMPONENT', w: 100, h: 28, children: [{ name: 'layer', type: 'FRAME', w: 100, h: 28, x: 0, y: 0, children: [check([glyph(['On'])]), label] }] }] };
  const seg = (inner) => ({ name: 'Start', type: 'INSTANCE', w: 100, h: 28, instanceOf: 'Seg / Configuration=Label only', instanceOfKey: 'kg', props: { Icon: 'stars', 'Label text': 'Label', Configuration: 'Label only' }, overrides: ['name'], children: [{ name: 'layer', type: 'FRAME', w: 100, h: 28, x: 0, y: 0, children: [inner, label] }] });
  const set = (i) => ({ name: 'Group', variants: [{ name: 'Size=md', type: 'COMPONENT', w: 100, h: 28, children: [i] }] });
  const mainOf = mainsIn({ g: main });
  ok('an enclosing instance whose swap the main does not show: no main for it', mainOf(seg(check(null))) === null);
  ok('…its nested bare instance is that main\'s copy where it holds no text or instance: no row', geometry(set(seg(check([glyph(['On'])]))), set(seg(check(null))), { mainOf }).length === 0,
    geometry(set(seg(check([glyph(['On'])]))), set(seg(check(null))), { mainOf }));
  ok('…and the other side\'s override past that copy is its row', JSON.stringify(geometry(set(seg(check([glyph(['Brand'])]))), set(seg(check(null))), { mainOf }))
    === JSON.stringify([{ at: 'Size=md/Start/layer/Selected icon/glyph.fills', library: ['Brand'], drawn: ['On'] }]), geometry(set(seg(check([glyph(['Brand'])]))), set(seg(check(null))), { mainOf }));
  const texty = { ...main, variants: [{ ...main.variants[0], children: [{ ...main.variants[0].children[0], children: [check([glyph(['On']), { ...label, name: 'badge' }]), label] }] }] };
  // (a prop sets only its own kind of layer: a swap an instance, a text a text; 2026-12-01)
  const badge = { name: 'badge', type: 'INSTANCE', w: 8, h: 8, x: 0, y: 0, instanceOf: 'Badge', props: {} };
  const swappy = { ...main, variants: [{ ...main.variants[0], children: [{ ...main.variants[0].children[0], children: [check([glyph(['On']), badge]), label] }] }] };
  ok('…a copy holding an instance, which the unshown swap could set: as read', geometry(set(seg(check([glyph(['On']), badge]))), set(seg(check(null))), { mainOf: mainsIn({ g: swappy }) }).some((r) => r.at.endsWith('/Selected icon/glyph') && r.drawn === null));
  ok('…a copy holding only a text, which the unshown swap cannot set: its layers, no row', geometry(set(seg(check([glyph(['On']), { ...label, name: 'badge' }]))), set(seg(check(null))), { mainOf: mainsIn({ g: texty }) }).length === 0);
  const typed = (inner) => { const s = seg(inner); return { ...s, props: { ...s.props, 'Label text': 'Typed' } }; };
  ok('…a copy holding a text under a main refused for a text too: as read', geometry(set(typed(check([glyph(['On']), { ...label, name: 'badge' }]))), set(typed(check(null))), { mainOf: mainsIn({ g: texty }) }).some((r) => r.at.endsWith('/Selected icon/glyph') && r.drawn === null));
  ok('…a nested instance of another main: as read', geometry(set(seg(check([glyph(['On'])]))), set(seg(check(null, { instanceOf: 'Icons/close', instanceOfKey: 'kx' }))), { mainOf }).some((r) => r.drawn === null && r.at.endsWith('/glyph')));
  ok('…and without the store, as before', geometry(set(seg(check([glyph(['On'])]))), set(seg(check(null)))).some((r) => r.drawn === null && r.at.endsWith('/glyph'))); }
// a prop sets a layer only of its own kind: a text a text (or one inside an instance whose layers are unknown), a swap an
// instance. A text unshown in a variant holding no text, only a recorded icon, takes the main; a copy under a main
// refused for a text alone, an icon holding a glyph's instance and no text, is that copy's layers (2026-12-01: a search
// field's icon read as missing where the field's value was typed)
{ const glyph = { name: 'Glyph', type: 'VECTOR', w: 12, h: 12, x: 2, y: 2 };
  const inner = { name: 'Search', type: 'INSTANCE', w: 16, h: 16, x: 0, y: 0, instanceOf: 'Search', props: {}, children: [glyph] };
  const icon = (kids) => ({ name: 'Icon', type: 'INSTANCE', w: 16, h: 16, x: 0, y: 0, instanceOf: 'Icons / Size=md', instanceOfKey: 'ki', props: {}, ...(kids && { overrides: ['fills'], children: kids }) });
  const recorded = icon([inner]);
  const main = { name: 'Field', key: 'kf', props: { Value: 'TEXT', Icon: 'INSTANCE_SWAP', State: ['empty', 'filled'] }, variants: [
    { name: 'State=empty', type: 'COMPONENT', w: 100, h: 20, children: [recorded] },
    { name: 'State=filled', type: 'COMPONENT', w: 100, h: 20, children: [{ name: 'Text', type: 'TEXT', w: 60, h: 20, x: 20, y: 0, text: 'Search' }, recorded] }] };
  const mainOf = mainsIn({ f: main });
  const field = (state, props, kids) => ({ name: 'F', type: 'INSTANCE', w: 100, h: 20, instanceOf: `Field / State=${state}`, instanceOfKey: 'kf', props: { State: state, ...props }, ...(kids && { overrides: ['name'], children: kids }) });
  ok('a text unshown in a variant holding no text, only a recorded instance: the main is the answer', !!mainOf(field('empty', { Value: 'Typed' })));
  ok('…a swap unshown there: still no answer', mainOf(field('empty', { Icon: 'Close' })) === null);
  const set = (i) => ({ name: 'Bar', variants: [{ name: 'Tone=on', type: 'COMPONENT', w: 100, h: 20, children: [i] }] });
  const text = { name: 'Text', type: 'TEXT', w: 60, h: 20, x: 20, y: 0, text: 'Typed' };
  const lib = set(field('filled', { Value: 'Typed' }, [text, icon(null)])), drawn = set(field('filled', { Value: 'Typed' }, [text, icon([inner])]));
  ok('a copy under a main refused for a text alone, holding an instance and no text: its layers, no row', geometry(lib, drawn, { mainOf }).length === 0, geometry(lib, drawn, { mainOf }));
  const swapLib = set(field('filled', { Value: 'Typed', Icon: 'Close' }, [text, icon(null)])), swapDrawn = set(field('filled', { Value: 'Typed', Icon: 'Close' }, [text, icon([inner])]));
  ok('…one refused for a swap too, which can set an instance there: as read', geometry(swapLib, swapDrawn, { mainOf }).some((r) => r.at.endsWith('/Icon/Search') && r.library === null), geometry(swapLib, swapDrawn, { mainOf }));
  // (where the spec records its props' links: a text prop that drives no layer in the main's variant, its placeholder
  // drawn there by a layer of its own, sets nothing there, and the main is the answer; one it drives there, as before)
  const placeholder = { name: 'Placeholder', type: 'TEXT', w: 60, h: 20, x: 20, y: 0, text: 'Search' };
  const linked = { ...main, links: { Value: { kind: 'characters', layers: [['Text']], variants: ['State=filled'] } },
    variants: [{ ...main.variants[0], children: [placeholder, recorded] }, main.variants[1]] };
  ok('a text whose links name no layer in the main\'s variant: the main is the answer', !!mainsIn({ f: linked })(field('empty', { Value: 'Typed' })));
  ok('…one they name a layer for there, at a value it does not show: no answer', mainsIn({ f: linked })(field('filled', { Value: 'Typed' })) === null);
  ok('…and with no links recorded, a text there at another value: no answer, as before', mainsIn({ f: { ...linked, links: undefined } })(field('empty', { Value: 'Typed' })) === null); }
// a bare instance at another size than its main (or the enclosing main's copy): the main's layers laid out again at the
// instance's size where auto layout fixes them exactly (one row or column, at most one child filling it, nothing placed
// by hand), else as before, at the main's size (2026-11-30: a skeleton title 256 wide in a 320 main, 336 in a 400 one)
{ const chev = { name: 'Chevron', type: 'INSTANCE', w: 16, h: 16, x: 16, y: 16, sizing: 'FIXED/FIXED', instanceOf: 'Chevron', props: {} };
  const title = { name: 'Title', type: 'RECTANGLE', w: 256, h: 10, x: 48, y: 19, sizing: 'FILL/FIXED' };
  const box = { layout: 'HORIZONTAL', pad: [16, 16, 16, 16], gap: 16, wrap: false, align: 'MIN/CENTER' };
  const main = (kids, extra = {}) => ({ name: '_Head', key: 'kh', props: { Side: ['Left', 'Right'] }, variants: [{ name: 'Side=Left', type: 'COMPONENT', w: 320, h: 48, ...box, sizing: 'FIXED/HUG', children: kids, ...extra }] });
  const inst = (kids, w = 400) => ({ name: 'Head', type: 'INSTANCE', w, h: 48, ...box, sizing: 'FILL/HUG', instanceOf: '_Head / Side=Left', instanceOfKey: 'kh', props: { Side: 'Left' }, ...(kids && { overrides: ['fillStyleId'], children: kids }) });
  const set = (i) => ({ name: 'Item', variants: [{ name: 'State=skeleton', type: 'COMPONENT', w: 400, h: 48, children: [i] }] });
  const at400 = [{ ...chev }, { ...title, w: 336 }];
  const mainOf = mainsIn({ h: main([chev, title]) });
  ok('a bare instance resized from its main: the filling layer at the instance\'s size, no row', geometry(set(inst(at400)), set(inst(null)), { mainOf }).length === 0, geometry(set(inst(at400)), set(inst(null)), { mainOf }));
  const right = mainsIn({ h: main([{ ...title, x: 16 }, { ...chev, x: 288 }]) });
  ok('…and a layer after it moved on by the growth', geometry(set(inst([{ ...title, x: 16, w: 336 }, { ...chev, x: 368 }])), set(inst(null)), { mainOf: right }).length === 0,
    geometry(set(inst([{ ...title, x: 16, w: 336 }, { ...chev, x: 368 }])), set(inst(null)), { mainOf: right }));
  ok('…the other side truly otherwise: its row', JSON.stringify(geometry(set(inst([{ ...chev }, { ...title, w: 300 }])), set(inst(null)), { mainOf }))
    === JSON.stringify([{ at: 'State=skeleton/Head/Title.w', library: 300, drawn: 336 }]), geometry(set(inst([{ ...chev }, { ...title, w: 300 }])), set(inst(null)), { mainOf }));
  const centred = mainsIn({ h: main([{ ...chev, x: 152 }], { align: 'CENTER/CENTER' }) });
  const cinst = (kids) => ({ ...inst(kids), align: 'CENTER/CENTER' });
  ok('…nothing filling, a centred row: moved by half the growth', geometry(set(cinst([{ ...chev, x: 192 }])), set(cinst(null)), { mainOf: centred }).length === 0, geometry(set(cinst([{ ...chev, x: 192 }])), set(cinst(null)), { mainOf: centred }));
  const two = mainsIn({ h: main([{ ...title, x: 16, w: 120 }, { ...title, name: 'Second', x: 152, w: 120 }, { ...chev, x: 288 }]) });
  ok('…two layers filling: not computed, the main\'s size as before', geometry(set(inst([{ ...title, x: 16, w: 160 }, { ...title, name: 'Second', x: 192, w: 160 }, { ...chev, x: 368 }])), set(inst(null)), { mainOf: two }).some((r) => r.at === 'State=skeleton/Head/Title.w'));
  const placed = mainsIn({ h: main([{ ...chev, absolute: true }, title]) });
  ok('…a layer flipped: as before', geometry(set(inst([{ ...chev, flip: 'x' }, { ...title, w: 336 }])), set(inst(null)), { mainOf: mainsIn({ h: main([{ ...chev, flip: 'x' }, title]) }) }).some((r) => r.at === 'State=skeleton/Head/Title.w'));
  ok('…a filling layer that would shrink below nothing: as before', geometry(set(inst([{ ...chev }, { ...title, w: 0 }], 30)), set(inst(null, 30)), { mainOf }).some((r) => r.at === 'State=skeleton/Head/Title.w' && r.drawn === 256));
  const g = [{ name: 'G', type: 'GROUP', w: 10, h: 10, x: 0, y: 0, children: [] }];
  const grouped = mainsIn({ h: main([{ ...chev, children: g }, title]) });
  ok('…a group anywhere below: as before', geometry(set(inst([{ ...chev, children: g }, { ...title, w: 336 }])), set(inst(null)), { mainOf: grouped }).some((r) => r.at === 'State=skeleton/Head/Title.w'));
  ok('…a layer placed by hand, pinned top left: where it was, the filling layer at the instance\'s size, no row', geometry(set(inst([{ ...chev, absolute: true }, { ...title, w: 336 }])), set(inst(null)), { mainOf: placed }).length === 0, geometry(set(inst([{ ...chev, absolute: true }, { ...title, w: 336 }])), set(inst(null)), { mainOf: placed }));
  const hug = mainsIn({ h: { ...main([chev, title]), variants: [{ ...main([chev, title]).variants[0], sizing: 'HUG/HUG' }] } });
  ok('…a main hugging its content on that axis: as before', geometry(set(inst(at400)), set(inst(null)), { mainOf: hug }).some((r) => r.at === 'State=skeleton/Head/Title.w'));
  const texty = mainsIn({ h: main([chev, { ...title, type: 'TEXT', text: 'T' }]) });
  ok('…a text filling it, whose height would reflow: as before', geometry(set(inst([{ ...chev }, { ...title, type: 'TEXT', text: 'T', w: 336 }])), set(inst(null)), { mainOf: texty }).some((r) => r.at === 'State=skeleton/Head/Title.w'));
  // (2026-12-01: a copy's own padding, a check box's left side 0 where its main's is 4, left its layer 4 along)
  const padded = (kids, pad, w = 400) => ({ ...inst(kids, w), pad });
  ok('…a padding of the instance\'s own: the layers moved by its change, no row', geometry(set(padded([{ ...chev, x: 0 }, { ...title, x: 32, w: 352 }], [16, 16, 16, 0])), set(padded(null, [16, 16, 16, 0])), { mainOf }).length === 0,
    geometry(set(padded([{ ...chev, x: 0 }, { ...title, x: 32, w: 352 }], [16, 16, 16, 0])), set(padded(null, [16, 16, 16, 0])), { mainOf }));
  ok('…the same at the main\'s size, the hug taking the padding back: moved, not resized', geometry(set(padded([{ ...chev, x: 0 }, { ...title, x: 32 }], [16, 16, 16, 0], 304)), set(padded(null, [16, 16, 16, 0], 304)), { mainOf }).length === 0,
    geometry(set(padded([{ ...chev, x: 0 }, { ...title, x: 32 }], [16, 16, 16, 0], 304)), set(padded(null, [16, 16, 16, 0], 304)), { mainOf }));
  const gapped = { ...inst(null), gap: 8 };
  ok('…a gap of its own: as before, at the main\'s', geometry(set({ ...gapped, children: [{ ...chev }, { ...title, x: 40 }], overrides: ['itemSpacing'] }), set(gapped), { mainOf }).some((r) => r.at === 'State=skeleton/Head/Title.x'));
  const inputs = JSON.stringify(main([chev, title])); geometry(set(inst(at400)), set(inst(null)), { mainOf });
  ok('…and the store\'s main is not changed by it', JSON.stringify(mainOf(inst(null))) === JSON.stringify(main([chev, title]).variants[0]) && inputs === JSON.stringify(main([chev, title]))); }
// a layer placed absolutely follows its constraints against the frame's own box, and a text of a fixed box takes its
// width from the layout (figma-fact:absolute-follows-constraints-in-instance; 2026-12-10: a list item's divider and
// value, 256 and 232 in its 288 main, read at the main's size in a 164 item, 132 and 108 drawn)
{ const check = { name: 'Check', type: 'INSTANCE', w: 16, h: 16, x: 16, y: 8, sizing: 'FIXED/FIXED', instanceOf: 'Check', props: {} };
  const value = { name: 'Value', type: 'TEXT', w: 232, h: 18, x: 40, y: 7, sizing: 'FILL/FIXED', text: 'Option', textAutoResize: 'TRUNCATE' };
  const divider = { name: 'Divider', type: 'LINE', w: 256, h: 0, x: 16, y: 0, sizing: 'FIXED/FIXED', absolute: true, constraints: 'STRETCH/MIN', flip: 'y' };
  const box = { layout: 'HORIZONTAL', pad: [7, 16, 7, 16], gap: 8, wrap: false, align: 'MIN/CENTER' };
  const main = (kids) => ({ name: '_Item', key: 'ki', props: { Size: ['Small'] }, variants: [{ name: 'Size=Small', type: 'COMPONENT', w: 288, h: 32, ...box, sizing: 'FIXED/HUG', children: kids }] });
  const inst = (kids, w = 164) => ({ name: 'Item', type: 'INSTANCE', w, h: 32, ...box, sizing: 'FILL/HUG', instanceOf: '_Item / Size=Small', instanceOfKey: 'ki', props: { Size: 'Small' }, ...(kids && { overrides: ['fillStyleId'], children: kids }) });
  const set = (i) => ({ name: 'Menu', variants: [{ name: 'Open=True', type: 'COMPONENT', w: 164, h: 32, children: [i] }] });
  const rows = (drawn, kids = [check, value, divider], w = 164) => geometry(set(inst(drawn, w)), set(inst(null, w)), { mainOf: mainsIn({ i: main(kids) }) });
  const at164 = [{ ...check }, { ...value, w: 108 }, { ...divider, w: 132 }];
  ok('a bare item narrower than its main: its fixed-box text and its stretched divider at the item\'s size, no row', rows(at164).length === 0, rows(at164));
  ok('…the other side truly otherwise: its row', JSON.stringify(rows([{ ...check }, { ...value, w: 108 }, { ...divider, w: 120 }])) === JSON.stringify([{ at: 'Open=True/Item/Divider.w', library: 120, drawn: 132 }]), rows([{ ...check }, { ...value, w: 108 }, { ...divider, w: 120 }]));
  const at = (h, kid, w = 164) => rows([{ ...check }, { ...value, w: w - 56 }, { ...kid, constraints: `${h}/MIN` }], [check, value, { ...divider, constraints: `${h}/MIN`, flip: undefined, w: 100, x: 100 }], w);
  ok('…MIN stays, MAX moves by the change, CENTER by half of it, SCALE by the ratio', at('MIN', { ...divider, flip: undefined, w: 100, x: 100 }).length === 0 && at('MAX', { ...divider, flip: undefined, w: 100, x: -24 }).length === 0
    && at('CENTER', { ...divider, flip: undefined, w: 100, x: 38 }).length === 0 && at('SCALE', { ...divider, flip: undefined, w: 56.94, x: 56.94 }).length === 0, [at('MAX', { ...divider, flip: undefined, w: 100, x: -24 }), at('SCALE', { ...divider, flip: undefined, w: 56.94, x: 56.94 })]);
  // (an odd change: CENTER keeps its distance from the frame's middle rounded to whole px, half up, figma-fact:centre-follows-rounded-middle:
  // 288 → 165, round(82.5) - 144 = -61, never -61.5; 288 → 163, round(81.5) - 144 = -62)
  ok('…CENTER by an odd change, by the change of the frame\'s middle rounded to whole px', at('CENTER', { ...divider, flip: undefined, w: 100, x: 39 }, 165).length === 0 && at('CENTER', { ...divider, flip: undefined, w: 100, x: 38 }, 163).length === 0,
    [at('CENTER', { ...divider, flip: undefined, w: 100, x: 39 }, 165), at('CENTER', { ...divider, flip: undefined, w: 100, x: 38 }, 163)]);
  const mx = { ...divider, type: 'RECTANGLE', h: 2, flip: 'x', x: 272 };
  ok('…one mirrored on the axis, its x its far edge, stretched alike', rows([{ ...check }, { ...value, w: 108 }, { ...mx, w: 132, x: 148 }], [check, value, mx]).length === 0, rows([{ ...check }, { ...value, w: 108 }, { ...mx, w: 132, x: 148 }], [check, value, mx]));
  const grow = { ...value, textAutoResize: 'HEIGHT', sizing: 'FILL/HUG' };
  ok('…a text whose height follows its words: as before, at the main\'s size', rows([{ ...check }, { ...grow, w: 108 }, { ...divider, w: 132 }], [check, grow, divider]).some((r) => r.at === 'Open=True/Item/Value.w'));
  ok('…a constraint the walk does not know: as before', rows(at164, [check, value, { ...divider, constraints: 'ODD/MIN' }]).some((r) => r.at === 'Open=True/Item/Divider.w')); }
// the vertical axis alike, at the numbers Figma drew in the fact's probe (review, 2026-12-10): a row 200x40, padding 4
// above and below, its instance at 200x64 and at 150x64, each vertical constraint, a rectangle mirrored vertically
// stretched and one held to the bottom (its y the far edge), and a TRUNCATE text filling both axes
{ const r = (name, v, extra = {}) => ({ name, type: 'RECTANGLE', x: 100, y: 10, w: 4, h: 20, sizing: 'FIXED/FIXED', absolute: true, constraints: `MIN/${v}`, ...extra });
  const m = { layout: 'HORIZONTAL', pad: [4, 16, 4, 16], gap: 0, wrap: false, align: 'MIN/MIN', sizing: 'FIXED/FIXED', w: 200, h: 40, children: [
    { name: 'flow', type: 'TEXT', textAutoResize: 'TRUNCATE', x: 16, y: 4, w: 168, h: 32, sizing: 'FILL/FILL' },
    ...['MIN', 'MAX', 'CENTER', 'STRETCH', 'SCALE'].map((v) => r(v, v)), r('rect mirrored y, STRETCH', 'STRETCH', { flip: 'y', y: 30 }), r('rect mirrored y, MAX', 'MAX', { flip: 'y', y: 30, x: 120 })] };
  const fmt = (kids) => (kids || []).map((c) => `${c.name} ${c.x}+${c.w} ${c.y}+${c.h}`).join(', ');
  const drew = (w) => `flow 16+${w - 32} 4+56, MIN 100+4 10+20, MAX 100+4 34+20, CENTER 100+4 22+20, STRETCH 100+4 10+44, SCALE 100+4 16+32, rect mirrored y, STRETCH 100+4 54+44, rect mirrored y, MAX 120+4 54+20`;
  ok('a layer placed absolutely follows its vertical constraint as Figma draws it, a mirrored one and a text filling the height too', fmt(relaid(m, 200, 64)) === drew(200) && fmt(relaid(m, 150, 64)) === drew(150), [fmt(relaid(m, 200, 64)), fmt(relaid(m, 150, 64))]); }
// openedAs, the contract compare's opening: only the drawing's bare instances are filled, never its recorded layers taken
// away, whatever release walked the library (review of 2026-12-01: an older library's bare instance deleted the
// drawing's override); the result a copy, the store's main untouched
{ const glyph = (fills) => ({ name: 'Glyph', type: 'VECTOR', w: 12, h: 12, x: 2, y: 2, fills });
  const main = { name: 'Icon', key: 'ki', variants: [{ name: 'Icon', type: 'COMPONENT', w: 16, h: 16, children: [glyph(['Grey'])] }] };
  const inst = (kids) => ({ name: 'I', type: 'INSTANCE', w: 16, h: 16, instanceOf: 'Icon', instanceOfKey: 'ki', props: {}, ...(kids && { overrides: ['fills,name'], children: kids }) });
  const set = (i) => ({ name: 'Row', variants: [{ name: 'Row', type: 'COMPONENT', w: 16, h: 16, children: [i] }] });
  const mainOf = mainsIn({ i: main }), was = JSON.stringify(main);
  const kept = openedAs(set(inst(null)), set(inst([glyph(['Red'])])), mainOf);
  ok('openedAs: a drawing\'s override under an older library\'s bare instance keeps its layers', JSON.stringify(kept.variants[0].children[0].children) === JSON.stringify([glyph(['Red'])]), kept);
  const filled = openedAs(set(inst([glyph(['Red'])])), set(inst(null)), mainOf);
  filled.variants[0].children[0].children[0].fills.push('Mutated');
  ok('…a bare one under the library\'s recorded layers is filled from its main, a copy', filled.variants[0].children[0].children[0].name === 'Glyph' && JSON.stringify(main) === was); }
// a store walked before 0.90.2 records no link for a prop only a nested layer takes: a prop its links leave out drives a
// layer there, as before; from 0.90.2 on it drives none (review of 2026-12-01)
{ const main = { name: 'Field', key: 'kf', props: { Value: 'TEXT', Hint: 'TEXT' }, links: { Hint: { kind: 'characters', layers: [['Hint']] } },
    variants: [{ name: 'Field', type: 'COMPONENT', w: 100, h: 20, children: [{ name: 'Text', type: 'TEXT', w: 60, h: 20, x: 0, y: 0, text: 'Search' }] }] };
  const inst = { name: 'F', type: 'INSTANCE', w: 100, h: 20, instanceOf: 'Field', instanceOfKey: 'kf', props: { Value: 'Typed' } };
  ok('a prop the links leave out, on a store before 0.90.2 or of no known release: it drives a layer, no answer', mainsIn({ f: main }, { release: '0.90.1' })(inst) === null && mainsIn({ f: main })(inst) === null);
  ok('…on one walked by 0.90.2 on: it drives none, the main is the answer', !!mainsIn({ f: main }, { release: '0.90.2' })(inst));
  // (withText finds a linked layer as propLinks numbers it: `name[n]` the nth shown of that name, a hidden one skipped)
  const two = { ...main, links: { Value: { kind: 'characters', layers: [['Text']] } }, variants: [{ ...main.variants[0], children: [{ ...main.variants[0].children[0], visible: false, text: 'Hidden' }, main.variants[0].children[0]] }] };
  const got = mainsIn({ f: two }).withText(inst);
  ok('withText: the linked layer is the first shown of its name, a hidden one before it left as it is', got && got.children[0].text === 'Hidden' && got.children[1].text === 'Typed', got); }
// a text prop that sets a text of a fixed box (a calendar's day number): its words move no layer, so the main is the
// instance's layers, its words the instance's; one that sets a text growing with its words is still no answer (2026-12-08)
{ const day = (resize) => ({ name: 'Day', key: 'kd', props: { Value: 'TEXT' }, links: { Value: { kind: 'characters', layers: [['value']] } },
    variants: [{ name: 'Day', type: 'COMPONENT', w: 41, h: 32, children: [{ name: 'value', type: 'TEXT', w: 41, h: 32, x: 0, y: 0, text: '0', ...(resize && { textAutoResize: resize }) }] }] });
  const inst = { name: 'D', type: 'INSTANCE', w: 41, h: 32, instanceOf: 'Day', instanceOfKey: 'kd', props: { Value: '28' } };
  const fixed = mainsIn({ d: day('NONE') })(inst), cut = mainsIn({ d: day('TRUNCATE') })(inst);
  ok('a text prop on a text of a fixed box: the main, its words the instance\'s', !!fixed && fixed.children[0].text === '28' && !!cut && cut.children[0].text === '28', fixed);
  ok('…on one that grows with its words, or whose sizing is unrecorded: no answer, as before', mainsIn({ d: day('WIDTH_AND_HEIGHT') })(inst) === null && mainsIn({ d: day('HEIGHT') })(inst) === null && mainsIn({ d: day(null) })(inst) === null);
  const week = (kid) => ({ name: 'Week', variants: [{ name: 'Default', type: 'COMPONENT', w: 41, h: 32, children: [kid] }] });
  const lib = week({ ...inst, overrides: ['fills'], children: [{ name: 'value', type: 'TEXT', w: 41, h: 32, x: 0, y: 0, text: '28', textAutoResize: 'NONE' }] });
  const rows = geometry(lib, week(inst), { mainOf: mainsIn({ d: day('NONE') }) });
  ok('…so a day the library recorded and the drawing left bare is held layer by layer, never its text missing', !rows.some((r) => r.drawn === null), rows);
  // (review: a planted other difference still reads; a swap beside the text, a link into a layer the walk did not record,
  // and a link that applies only in another variant, each as said)
  const moved = week({ ...inst, overrides: ['fills'], children: [{ name: 'value', type: 'TEXT', w: 41, h: 32, x: 3, y: 0, text: '28', textAutoResize: 'NONE' }] });
  ok('…a value the library moved still reads as moved', geometry(moved, week(inst), { mainOf: mainsIn({ d: day('NONE') }) }).some((r) => r.at === 'Default/D/value.x'));
  const swap = { ...day('NONE'), props: { Value: 'TEXT', Icon: 'INSTANCE_SWAP' }, links: { ...day('NONE').links, Icon: { kind: 'mainComponent', layers: [['icon']] } } };
  swap.variants = [{ ...swap.variants[0], children: [...swap.variants[0].children, { name: 'icon', type: 'INSTANCE', instanceOf: 'Glyph/a', w: 8, h: 8 }] }];
  ok('…a text beside a swap set to one the main does not show: no answer', mainsIn({ d: swap })({ ...inst, props: { Value: '28', Icon: 'Glyph/b' } }) === null);
  const deep = { ...day('NONE'), links: { Value: { kind: 'characters', layers: [['value'], ['box', 'value']] } }, variants: [{ name: 'Day', type: 'COMPONENT', w: 41, h: 32, children: [{ name: 'value', type: 'TEXT', w: 41, h: 32, text: '0', textAutoResize: 'NONE' }, { name: 'box', type: 'INSTANCE', instanceOf: 'Box', w: 41, h: 32 }] }] };
  ok('…a link into a nested instance the walk left bare: unknown, no answer', mainsIn({ d: deep })(inst) === null);
  const two = { ...day('NONE'), links: { Value: { kind: 'characters', layers: [['value'], ['grow']], layerVariants: [['Kind=A'], ['Kind=B']] } },
    variants: [{ name: 'Kind=A', type: 'COMPONENT', w: 41, h: 32, children: [{ name: 'value', type: 'TEXT', w: 41, h: 32, text: '0', textAutoResize: 'NONE' }, { name: 'grow', type: 'TEXT', w: 10, h: 10, text: '0', textAutoResize: 'WIDTH_AND_HEIGHT' }] }] };
  const instA = { ...inst, instanceOf: 'Day / Kind=A' }, per = mainsIn({ d: two })(instA), perAll = mainsIn({ d: { ...two, links: { Value: { kind: 'characters', layers: [['value'], ['grow']] } } } })(instA);
  ok('…a link applying in another variant only is not held to here; one applying here to a growing text is', !!per && per.children[0].text === '28' && per.children[1].text === '0' && perAll === null, [per, perAll]); }
// a text prop linked to a layer the main's variant hides (a menu row's caption, hidden by its boolean) sets nothing
// there: the main is the answer; one whose path runs into a layer the walk did not record may still set one (2026-12-02)
{ const row = (kids) => ({ name: 'Row', key: 'kr', props: { Label: 'TEXT', Caption: 'TEXT' }, links: { Label: { kind: 'characters', layers: [['Content', 'Label']] }, Caption: { kind: 'characters', layers: [['Content', 'Caption']] } },
    variants: [{ name: 'Row', type: 'COMPONENT', w: 240, h: 48, children: [{ name: 'Content', type: 'FRAME', w: 240, h: 48, x: 0, y: 0, children: kids }] }] });
  const label = { name: 'Label', type: 'TEXT', w: 60, h: 20, x: 12, y: 12, text: 'Label' };
  const inst = { name: 'Item', type: 'INSTANCE', w: 240, h: 48, instanceOf: 'Row', instanceOfKey: 'kr', props: { Label: 'Label', Caption: 'Caption' } };
  ok('a text linked only to a layer the main\'s variant hides: the main is the answer', !!mainsIn({ r: row([label]) })(inst));
  ok('…one linked through a layer whose own the walk did not record: no answer, as before', mainsIn({ r: { ...row([label]), links: { ...row([]).links, Caption: { kind: 'characters', layers: [['Content', 'Nested', 'Caption']] } }, variants: [{ ...row([]).variants[0], children: [{ ...row([]).variants[0].children[0], children: [label, { name: 'Nested', type: 'INSTANCE', w: 10, h: 10, x: 0, y: 0 }] }] }] } })(inst) === null);
  ok('…one whose layer shows at another value: no answer, as before', mainsIn({ r: row([label, { ...label, name: 'Caption', text: 'Other' }]) })(inst) === null); }
// a vector's rounded vertices are a set: a network listed in another order is one outline (2026-12-10: a shape set's fan,
// its fourteen vertices read back in the order Figma made the network from the paths); a radius changed is still a row
{ const vr = (list) => ({ ...copy(library), variants: library.variants.map((v) => ({ ...copy(v), vertexRadii: list })) });
  const a = [[67.44, 300, 45.57], [0, 47.37, 45.57], [300, 252.63, 45.57]], b = [[300, 252.63, 45.57], [0, 47.37, 45.57], [67.44, 300, 45.57]], c = [[300, 252.63, 45.57], [0, 47.37, 40], [67.44, 300, 45.57]];
  ok('rounded vertices listed in another order are no row; one radius changed is', geometry(vr(a), vr(b)).length === 0 && geometry(vr(a), vr(c)).length === library.variants.length, [geometry(vr(a), vr(b)), geometry(vr(a), vr(c))]); }
// a corner's smoothing by what Figma draws (spec.cjs smoothingEffect): a 40-high box at radius 15 has room for 0.33
{
  const sm = (s) => ({ ...copy(library), variants: library.variants.map((v) => ({ ...copy(v), radius: 15, smoothing: s })) });
  ok('smoothing stored as 0.6 and drawn as the 0.33 the side has room for is one corner: no row', geometry(sm(0.6), sm(0.33)).length === 0, geometry(sm(0.6), sm(0.33)));
  ok('…but a smoothing that draws otherwise is a row', geometry(sm(0.6), sm(0.1)).some((r) => /\.smoothing$/.test(r.at)), geometry(sm(0.6), sm(0.1)));
  const hug = (v) => ({ ...v, variants: v.variants.map((x) => ({ ...x, sizing: 'HUG/HUG' })) });
  ok('…but on a layer that hugs, whose side can grow, the stored smoothing is what draws at every size: a row', geometry(hug(sm(0.6)), hug(sm(0.33))).some((r) => /\.smoothing$/.test(r.at)));
  ok('…and a library walked before the walk recorded smoothing gives no row on it', geometry(sm(undefined), sm(0.33), { known: new Set(['w', 'h', 'radius']) }).every((r) => !/\.smoothing$/.test(r.at)));
  ok('…and smoothing against none, where it has room to draw, is a row', geometry(sm(0.6), sm(undefined)).some((r) => /\.smoothing$/.test(r.at)));
}
// a bound width by what draws it: a layer that fills its parent is sized by it, whatever variable the field holds
{
  const bw = (sizing, w) => ({ ...copy(library), variants: library.variants.map((v) => ({ ...copy(v), sizing, bindings: w ? { w } : {} })) });
  ok('a width binding on a layer that fills is not drawn: the library\'s and a drawing without it are one', geometry(bw('FILL/HUG', 'Container/max'), bw('FILL/HUG', null)).length === 0, geometry(bw('FILL/HUG', 'Container/max'), bw('FILL/HUG', null)));
  ok('…but on a fixed width it draws, so a missing binding is a row', geometry(bw('FIXED/HUG', 'Container/max'), bw('FIXED/HUG', null)).some((r) => /bindings\.w$/.test(r.at)));
  ok('…and on a hugging width it is compared too (whether a hug follows a bound size is not probed)', geometry(bw('HUG/HUG', 'Container/max'), bw('HUG/HUG', null)).some((r) => /bindings\.w$/.test(r.at)));
  ok('…and a height binding on a fixed height, beside a filling width, still is', geometry(bw('FILL/FIXED', null), bw('FILL/FIXED', null)).length === 0 && geometry({ ...bw('FILL/FIXED', null), variants: bw('FILL/FIXED', null).variants.map((v) => ({ ...v, bindings: { h: 'Size/40' } })) }, bw('FILL/FIXED', null)).some((r) => /bindings\.h$/.test(r.at)));
}
{ // a set that fills the frame it is documented in is its size there; a hug is the set's own (a trial redraw, 2026-12-02)
  const at = (a, b) => geometry({ ...library, set: { w: 480, h: 771.5, sizing: a } }, { ...library, set: { w: 480, h: 771.5, sizing: b } }).filter((r) => /\.set$/.test(r.at)).length;
  ok('a set filling its documentation frame against a fixed drawn one of its size: no row', at('FILL/HUG', 'FIXED/HUG') === 0);
  ok('…a hug against a fixed one still is, and a fill of another size too', at('HUG/HUG', 'FIXED/HUG') === 1 && geometry({ ...library, set: { w: 480, h: 40, sizing: 'FILL/HUG' } }, { ...library, set: { w: 400, h: 40, sizing: 'FIXED/HUG' } }).some((r) => /\.set$/.test(r.at)));
}
{
  // two collections of the tokens holding one variable key are one collection to Figma: a mode set on one reads back as the other
  const tokens = { collections: { 'Icon tile color helper': { keys: { 'color/icon': 'K1' } }, 'Color/Icon tile': { keys: { 'color/icon (Legacy)': 'K1' } }, Other: { keys: { x: 'K2' } } } };
  const aliases = collectionAliases(tokens);
  const withModes = (m) => { const l = copy(library); l.variants[0].children[0].modes = m; return l; };
  const at = (a, b, al = aliases) => geometry(withModes(a), withModes(b), { aliases: al }).length;
  ok('a mode set on one of two collections holding a key reads as the other: no row, with the tokens', at({ 'Icon tile color helper': 'blueBold' }, { 'Color/Icon tile': 'blueBold' }) === 0);
  ok('…the same pair is a row without them', at({ 'Icon tile color helper': 'blueBold' }, { 'Color/Icon tile': 'blueBold' }, null) === 1);
  ok('…another mode, or a collection of another key, is still a row', at({ 'Icon tile color helper': 'blueBold' }, { 'Color/Icon tile': 'red' }) === 1 && at({ 'Icon tile color helper': 'blueBold' }, { Other: 'blueBold' }) === 1);
}
{
  // what snapshot 0.134.0 and 0.135.0 began recording, each by what is true of a drawing in another file (a redraw of one
  // library went from 30 the same to 11 on these fields alone, 2026-12-12)
  const at = (l, d, o = {}) => geometry(l, d, o);
  const icon = (extra) => { const l = copy(library); Object.assign(l.variants[0].children[0], extra); return l; };
  // ids are the file's own: a mode's and a collection's never match in another file; `modes` names them
  const m = at(icon({ modes: { Theme: 'Dark' }, modeIds: { 'VariableCollectionId:1:2': '3:0' } }), icon({ modes: { Theme: 'Dark' }, modeIds: { 'VariableCollectionId:abc/9:9': '3:0' } }));
  ok('modeIds: ids of another file are no row; the modes by name still are', m.length === 0 && at(icon({ modes: { Theme: 'Dark' } }), icon({ modes: { Theme: 'Light' } })).length === 1, m);
  // a swap by its key, its set's key and its variant, never its id
  const sw = (id, key, variant = 'Size=20') => icon({ swaps: { 'Icon swap': { id, key, setKey: 'S1', variant } } });
  ok('swaps: the same component under another file\'s id is no row', at(sw('1:1', 'K1'), sw('9:9', 'K1')).length === 0, at(sw('1:1', 'K1'), sw('9:9', 'K1')));
  const other = at(sw('1:1', 'K1'), sw('9:9', 'K2', 'Size=24'));
  ok('…another key or variant is a row, its ids left out of it', other.length === 1 && /\.swaps$/.test(other[0].at) && !JSON.stringify(other[0]).includes('9:9') && !other[0].undrawn, other);
  ok('…a swap recorded by its id alone says nothing another file can match', JSON.stringify(swapsByKey({ a: { id: '1:1' }, b: { id: '2:2', key: 'K' } })) === '{"b":{"key":"K"}}');
  // a glyph is the main's colour, recorded only where the main is the file's own: a drawing's main is the library's
  // (so the drawn side's glyph is the one the library's store records on its instances of the drawn main's key, glyphsIn)
  const lib = icon({ glyph: 'Icon/strong', glyphCollection: 'Color', glyphAtDefault: true });
  const store = (glyph, key = 'k1', extra = {}, size = 16) => ({ host: { name: 'Host', variants: [{ name: 'Host', type: 'COMPONENT', children: [{ name: 'i', type: 'INSTANCE', instanceOf: `Icon/plus / Size=${size}`, instanceOfKey: key, glyph, glyphCollection: 'Color', ...extra }] }] } });
  const byKey = (specs) => glyphsIn(specs).of;
  const gs = at(lib, icon({}), { glyphOf: byKey(store('Icon/strong', 'k1', { glyphAtDefault: true })) });
  ok('glyph: one the drawn side cannot state is the store\'s for its key, compared: the same, no row', gs.length === 0, gs);
  const gd = at(lib, icon({}), { glyphOf: byKey(store('Icon/weak', 'k1', { glyphAtDefault: true })) });
  ok('…another glyph for its key is a difference, never set aside', gd.length === 1 && /\.glyph$/.test(gd[0].at) && !gd[0].undrawn && gd[0].drawn === 'Icon/weak', gd);
  const gf = at(lib, icon({}), { glyphOf: byKey(store('Icon/strong')) });
  ok('…and a key no instance of which sits at its defaults is a difference in the default flag', gf.length === 1 && /\.glyphAtDefault$/.test(gf[0].at) && !gf[0].undrawn, gf);
  const k1 = { type: 'INSTANCE', instanceOf: 'Icon/plus / Size=16', instanceOfKey: 'k1' };
  ok('…a variant recorded at its defaults by one walk and not by an older one reads at its defaults', JSON.stringify(byKey({ ...store('Icon/strong'), b: store('Icon/strong', 'k1', { glyphAtDefault: true }).host })(k1)) === '{"glyph":"Icon/strong","glyphCollection":"Color","glyphAtDefault":true}');
  // (an instance's key is its set's: the variant its name gives is its own main, a Size=20 off the set's defaults where a
  // Size=16 sits at them, as a store recorded one icon in both, 2026-12-15)
  const sized = byKey({ ...store('Icon/strong', 'k1', { glyphAtDefault: true }), b: store('Icon/strong', 'k1', {}, 20).host });
  ok('…by its key and its variant, never its key alone', sized(k1).glyphAtDefault === true && sized({ ...k1, instanceOf: 'Icon/plus / Size=20' }).glyphAtDefault === undefined && sized({ ...k1, instanceOf: 'Icon/plus / Size=24' }) === null);
  const gv = at(lib, icon({ instanceOf: 'Icon/plus / Size=20' }), { glyphOf: sized }).filter((r) => /glyph/.test(r.at));
  ok('…so a drawn variant off its defaults is a difference against one at them', gv.length === 1 && /\.glyphAtDefault$/.test(gv[0].at) && !gv[0].undrawn, gv);
  const torn = byKey({ ...store('Icon/strong'), b: store('Icon/weak').host });
  ok('…two glyphs for one variant are no answer', torn(k1) === null && byKey(store('Icon/strong'))({ ...k1, instanceOfKey: 'k2' }) === null);
  const g = at(lib, icon({}), { glyphOf: byKey(store('Icon/strong', 'k2')) });
  // (and whether it sits at its set's defaults, snapshot 0.136.0, report f4027651: a row on every drawn nested icon)
  ok('glyph: a key the store records no glyph for is set aside by name, never a difference, its collection and default flag with it', g.length === 3 && g.every((r) => r.undrawn === 'unstored-glyph'), g);
  const g0 = at(lib, icon({}));
  ok('…as with no store to ask', g0.length === 3 && g0.every((r) => r.undrawn === 'unstored-glyph'), g0);
  const g2 = at(icon({ glyph: 'Icon/strong' }), icon({ glyph: 'Icon/weak' }));
  ok('…one both sides state is compared', g2.length === 1 && !g2[0].undrawn, g2);
  // what the drawing does not draw: set aside by name where it differs, nothing where it does not
  const sf = at(icon({ scaleFactor: 0.75 }), icon({}));
  ok('scaleFactor: not drawn, set aside by name', sf.length === 1 && sf[0].undrawn === 'undrawn-scale' && sf[0].library === 0.75, sf);
  const ex = at(icon({ exports: [{ format: 'SVG' }] }), icon({}));
  ok('exports: not drawn, set aside by name', ex.length === 1 && ex[0].undrawn === 'undrawn-exports', ex);
  const no = at(icon({ notes: [{ text: 'read-only when signed out' }] }), icon({}));
  ok('notes: a designer\'s annotations, not drawn, set aside by name', no.length === 1 && no[0].undrawn === 'undrawn-notes', no);
  ok('…the same on both sides is no row', at(icon({ scaleFactor: 0.75, exports: [{ format: 'SVG' }] }), icon({ scaleFactor: 0.75, exports: [{ format: 'SVG' }] })).length === 0);
  // a set's own look and its bindings beyond its stroke weight's: the drawing's own look, its padding's bindings undrawn
  const set = (x) => ({ ...copy(library), set: { w: 300, h: 40, layout: 'HORIZONTAL', pad: [24, 24, 24, 24], gap: 24, ...x } });
  const look = { dashed: [10, 5], radius: 5 };
  const s1 = at(set({ ...look, bindings: { pad: ['S/24', 'S/24', 'S/24', 'S/24'], gap: 'S/24' } }), set(look), { libraryRelease: '0.135.0' });
  ok('set bindings: not drawn, one row per field set aside by name, never the set\'s own row', s1.length === 1 && s1[0].at === 'Button.set.bindings' && s1[0].undrawn === 'undrawn-set-look', s1);
  const s2 = at(set({ fills: ['Surface'], radius: 8 }), set(look), { libraryRelease: '0.135.0' });
  ok('…its fills, dash and corners alike', s2.map((r) => r.at).join() === 'Button.set.dashed,Button.set.fills,Button.set.radius' && s2.every((r) => r.undrawn === 'undrawn-set-look'), s2);
  ok('…a library walked before 0.135.0 recorded none of them: nothing to hold the drawing to', at(set({}), set(look), { libraryRelease: '0.134.0' }).length === 0);
  ok('…and the set\'s size beside them is still a row of its own', at(set(look), { ...set(look), set: { ...set(look).set, w: 280 } }, { libraryRelease: '0.135.0' }).some((r) => r.at === 'Button.set' && !r.undrawn));
  ok('every name a row is set aside by is said', ['unstored-glyph', 'undrawn-scale', 'undrawn-exports', 'undrawn-notes', 'undrawn-set-look'].every((k) => typeof UNDRAWN[k] === 'string' && UNDRAWN[k].length > 40));
}
// vertex radii at joins the outline passes through smoothly draw nothing (figma-fact:vertex-radius-circular-arc), so a
// library that records them and a drawing without them are one shape, as derive reads both (rules.mjs roundingRadii);
// one at a corner stays a row
{ const vec = (extra) => ({ name: 'Shape', type: 'VECTOR', w: 80, h: 80, x: 0, y: 0, paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 40 0 C 60 0 80 20 80 40 C 80 60 60 80 40 80 L 0 80 L 0 0 Z' }], ...extra });
  const spec = (v) => ({ name: 'Leaf', key: 'k', variants: [{ name: 'Leaf', type: 'COMPONENT', w: 80, h: 80, children: [v] }] });
  const smooth = geometry(spec(vec({ radius: 'mixed', vertexRadii: [[40, 0, 30], [80, 40, 30]] })), spec(vec({})));
  ok('vertex radii that round nothing are no row, nor the radius read mixed for them', smooth.length === 0, smooth);
  const corner = geometry(spec(vec({ radius: 'mixed', vertexRadii: [[40, 0, 30], [0, 0, 10]] })), spec(vec({})));
  ok('…but one at a corner is', corner.some((r) => /vertexRadii/.test(r.at)), corner); }
console.log(failed ? `${failed} of ${n} failed` : `${n}/${n} passed`);
process.exit(failed ? 1 : 0);
