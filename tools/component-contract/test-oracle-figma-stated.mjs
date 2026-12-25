/* oracle-figma.mjs: what REST states of a layer in a prototype and in Dev Mode, and of a variable, held to the walk and the
   contract (the rest of its cases are test-oracle-figma.mjs's). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readElsewhere, UNHEARD, readVariables, NOT_CHECKABLE, paintOurs, compareSpec, compareVariables } from './oracle-figma.mjs';
import { compareContract, T } from './oracle-figma-fixtures.mjs';
import { heard } from './fixtures/cases.mjs';


/* Every property Figma's REST specification names, read from the published file itself (vendor/figma-rest-api-spec): a key right under a `properties:`. */
const REST_SPEC = new URL('./vendor/figma-rest-api-spec/openapi.yaml', import.meta.url);
const restWords = (yaml) => {
  const words = new Set(), at = [];
  for (const line of yaml.split('\n')) {
    const [, pad, key] = /^( *)(?:- )?["']?([A-Za-z_$][\w$-]*)["']?:/.exec(line) || []; if (!key) continue;
    while (at.length && at[at.length - 1].indent >= pad.length) at.pop();
    const up = at[at.length - 1];
    if (up && up.key === 'properties' && !(at.length > 1 && at[at.length - 2].key === 'properties')) words.add(key);
    at.push({ indent: pad.length, key });
  }
  return { version: (/^ {2}version: *["']?([\w.]+)/m.exec(yaml) || [])[1], words };
};

/* ---- what REST states of a layer in a prototype and in Dev Mode, and of a variable */
{ const bare = { styles: {}, components: {}, componentSets: {} };
  const kid = (name, o) => ({ id: name, name, type: 'FRAME', size: { x: 10, y: 10 }, relativeTransform: T(0, 0), scrollBehavior: 'SCROLLS', ...o });
  const doc = (kids, o) => ({ id: 'c', name: 'Box', type: 'COMPONENT', size: { x: 50, y: 50 }, overflowDirection: 'VERTICAL_SCROLLING', ...o, children: kids });
  const stored = (kids, o) => ({ name: 'Box', variants: [{ name: 'Box', type: 'COMPONENT', w: 50, h: 50, overflowDirection: 'VERTICAL', ...o, children: kids }] });
  const rows = (x, f) => x.rows.filter((r) => r.kind.split(':')[1].split('.')[0] === f).map((r) => [r.path, r.figma, r.ours]);
  const part = (d, says, walk) => compareContract('box', d, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'container', parent: 'root', ...says } } }, { ...bare, walk, mains: new Map(), icons: new Set() });
  const spec = (d, says, on, walk) => compareSpec('box', d, stored([{ name: 'Bar', ...on }], says), { ...bare, walk });
  // Figma's own answers (a probe of 2026-12-23): one fixed child is the last of three, and in an auto layout of reversed
  // order the plugin API counts 0 where REST says FIXED: the store's silence there is a difference
  const pinned = (o) => doc([kid('A'), kid('B'), kid('Bar', { scrollBehavior: 'FIXED' })], o), auto = { layoutMode: 'VERTICAL', itemReverseZIndex: true };
  // covers oracle: css-fixed
  assert.deepEqual([rows(spec(pinned(), { numberOfFixedChildren: 1 }), 'numberOfFixedChildren'), rows(spec(pinned(), {}), 'numberOfFixedChildren'), rows(spec(pinned(auto), {}), 'numberOfFixedChildren')], [[], [['$root', 1, undefined]], []], 'a fixed layer the store does not count is a difference, but in an auto layout, where the plugin counts 0');
  { const FLOW = "scrollBehavior: an auto layout's, which the plugin API counts as 0", a = spec(pinned(auto), {}), b = part(pinned(auto), {}), c = part(pinned(auto), { position: 'sticky' });
    assert.deepEqual([a.skipped[FLOW] > 0, b.skipped[FLOW], rows(a, 'scrollBehavior'), rows(b, 'position'), rows(c, 'position').length], [true, 1, [], [], 1], 'unread there, and said; a contract that states another word is still held');
    assert.deepEqual([rows(spec(pinned(), { numberOfFixedChildren: 1 }, { scrollBehavior: 'FIXED' }), 'scrollBehavior'), rows(spec(pinned(), { numberOfFixedChildren: 1 }, {}, '0.145.0'), 'scrollBehavior'), rows(spec(pinned(), { numberOfFixedChildren: 1 }), 'scrollBehavior').length], [[], [], 1], 'the layer itself, as the walk of 0.146.0 names it'); }
  assert.deepEqual([{ position: 'fixed' }, {}, { position: 'sticky' }].map((x) => rows(part(pinned(), x), 'position').map((r) => r.slice(1))), [[], [['fixed', undefined]], [['fixed', 'sticky']]]);
  const stuck = doc([kid('Bar', { scrollBehavior: 'STICKY_SCROLLS' })]);
  // covers oracle: css-sticky
  assert.deepEqual([{ position: 'sticky' }, {}, { position: 'fixed' }].map((x) => rows(part(stuck, x), 'position').map((r) => r.slice(1))), [[], [['sticky', undefined]], [['sticky', 'fixed']]]);
  assert.deepEqual(rows(spec(stuck, {}), 'position'), [['Bar', 'sticky', undefined]], 'the store has no word for it, and that is said');
  assert.deepEqual([rows(spec(pinned(), {}, {}, '0.90.0'), 'numberOfFixedChildren'), rows(part(stuck, {}, '0.90.0'), 'position')], [[], []], 'an older walk recorded neither');
  // REST's Annotation (file-property-types): a label and pinned properties; the category is the walk's alone
  const noted = doc([kid('Bar', { annotations: [{ label: 'Opens a menu', properties: [{ type: 'width' }] }] })]), note = { text: '**Opens** a menu', category: 'Behaviour', properties: ['width'] };
  // covers oracle: annotations
  for (const [say, n] of [[[note], 0], [[{ ...note, text: 'Closes' }], 1], [[{ ...note, properties: ['height'] }], 1], [undefined, 1]]) {
    const a = spec(noted, {}, say && { notes: say }), b = part(noted, say && { annotations: say });
    assert.deepEqual([rows(a, 'notes').length, rows(b, 'annotations').length], [n, n], JSON.stringify(say));
    if (say) assert.deepEqual([a.skipped['notes.category: REST silent'], b.skipped['annotations.category: REST silent']], [1, 1]);
  }
  assert.equal(spec(doc([kid('Bar')]), {}, { notes: [note] }).skipped['notes: REST silent'], 1, 'a layer REST gives no annotations key is unread, never judged');
  // REST's Interaction: a trigger and actions; the ids are one file's own, and a duration's unit is stated by REST alone
  const move = { trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: '1:2', navigation: 'CHANGE_TO', transition: { type: 'DISSOLVE', duration: 300, easing: { type: 'EASE_OUT' } } }] };
  const kept = { trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'CHANGE_TO', transition: { type: 'DISSOLVE', duration: 0.3, easing: { type: 'EASE_OUT' } } }] };
  const linked = doc([kid('Bar', { interactions: [move] })]), hover = { ...kept, trigger: { type: 'ON_HOVER' } };
  // covers oracle: reactions
  assert.deepEqual([[kept], [hover], undefined].map((reactions) => [rows(spec(linked, {}, reactions && { reactions }), 'reactions').length, rows(part(linked, reactions && { reactions }), 'reactions').length]), [[0, 0], [1, 1], [1, 1]]);
  assert.deepEqual([spec(linked, {}, { reactions: [kept] }).skipped['reactions: durations, unread'], spec(doc([kid('Bar')]), {}, { reactions: [kept] }).skipped['reactions: REST silent']], [1, 1]);
  // where a reaction goes, by what another file can find (0.146.0): a component's key, a variant of this set, a layer of this
  // component by the file's own id alone, and nowhere
  { const named = { ...bare, components: { '7:1': { key: 'k-menu', name: 'Menu' }, '7:2': { key: 'k-open', name: 'Open=true', componentSetId: '7:0' } }, componentSets: { '7:0': { key: 'k-set', name: 'Menu' } } };
    const to = (destinationId) => doc([kid('Bar', { interactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId, navigation: 'NAVIGATE' }] }] })]);
    const says = (destination) => ({ reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'NAVIGATE', ...(destination !== undefined && { destination }) }] }] });
    const held = (id, d, side) => { const x = side === 'spec' ? compareSpec('box', to(id), stored([{ name: 'Bar', ...says(d) }]), named) : compareContract('box', to(id), { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'container', parent: 'root', ...says(d) } } }, { ...named, mains: new Map(), icons: new Set() }); return [rows(x, 'reactions').length, x.skipped['reactions.destination: named by one file\'s own id, unread'] || 0]; };
    for (const side of ['spec', 'contract']) assert.deepEqual([held('7:1', { component: 'k-menu' }, side), held('7:1', { component: 'k-other' }, side), held('7:2', { component: 'k-set', variant: 'Open=true' }, side), held('7:2', { component: 'k-set', variant: 'Open=false' }, side), held(null, null, side), held(null, { component: 'k-menu' }, side), held('Bar', { layer: 'Bar' }, side), held('7:1', undefined, side), held('7:1', { layer: 'Bar' }, side), held('Bar', { layer: 'Foo' }, side), held('Bar', { component: 'k-menu' }, side), held('Bar', undefined, side), held('9:9', { layer: 'Bar' }, side)],
      [[0, 0], [1, 0], [0, 0], [1, 0], [0, 0], [1, 0], [0, 0], [1, 0], [1, 0], [1, 0], [1, 0], [1, 0], [0, 1]], `${side}: one REST names and the store dropped is a difference`);
    { const x = compareSpec('box', to('7:1'), stored([{ name: 'Bar', ...says() }]), { ...named, walk: '0.145.0' }); assert.deepEqual([rows(x, 'reactions'), x.skipped["reactions.destination: stated by REST, not recorded by the store's older walk"]], [[], 1]); } }
  // a word said cleared is none: Figma's having one is a row
  for (const [k, on] of Object.entries({ targetAspectRatio: { targetAspectRatio: { x: 16, y: 9 } }, layoutGrids: { layoutGrids: [{ pattern: 'GRID', sectionSize: 8 }] }, overflowDirection: { overflowDirection: 'VERTICAL_SCROLLING' }, reactions: { interactions: [move] } }))
    assert.deepEqual([{ interactions: [] }, on].map((o) => rows(part(doc([kid('Bar', o)]), { [k]: 'none' }), k).filter((x) => x[0] === 'bar').length), [0, 1], `${k}: none`);
  // what Figma's REST has no word for is said, and never a row: a main axis spread by CSS's two other words, an instance's scale
  const flowed = doc([kid('Bar', { layoutMode: 'HORIZONTAL', primaryAxisAlignItems: 'SPACE_BETWEEN' })]);
  const lay = (align) => part(flowed, { layout: { direction: 'row', gap: 0, align, crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } } });
  // covers oracle: main-align-space-evenly main-align-space-around
  for (const w of ['space-evenly', 'space-around']) assert.deepEqual([rows(lay(w), 'layout'), lay(w).skipped[`layout.align ${w}: Figma's REST has no such value`]], [[], 1], w);
  assert.deepEqual([rows(lay('space-between'), 'layout'), rows(lay('center'), 'layout').length], [[], 1]);
  // a word REST does have, stated, is that word: a frame it says is centred, at its start or at its end is none spread evenly
  { const at = (primaryAxisAlignItems, align) => { const x = part(doc([kid('Bar', { layoutMode: 'HORIZONTAL', ...(primaryAxisAlignItems && { primaryAxisAlignItems }) })]), { layout: { direction: 'row', gap: 0, align, crossAlign: 'start', padding: { top: 0, end: 0, bottom: 0, start: 0 } } }); return [rows(x, 'layout').length, Object.keys(x.skipped).filter((k) => /^layout\.align/.test(k)).length]; };
    for (const w of ['space-evenly', 'space-around']) assert.deepEqual([at('CENTER', w), at('MIN', w), at('MAX', w), at(null, w), at('SPACE_EVENLY', 'space-evenly')], [[1, 0], [1, 0], [1, 0], [0, 1], [0, 1]], `${w} against a word REST states`); }
  // covers oracle: instance-scale
  { const x = part(doc([kid('Bar')]), { scaleFactor: 1.5 }), y = spec(doc([kid('Bar')]), {}, { scaleFactor: 1.5 }); assert.deepEqual([rows(x, 'scaleFactor'), rows(y, 'scaleFactor'), x.skipped['scaleFactor: REST silent'], y.skipped['scaleFactor: REST silent']], [[], [], 1, 1]); }
  // a shader is a paint or an effect by its type; which one, and what it is set to, is one file's own
  // covers oracle: fill-shader shader-effect
  { const run = (o, says) => part(doc([kid('Bar', o)]), says), P = { fills: [{ type: 'SHADER' }] }, E = { effects: [{ type: 'SHADER', visible: true }] }, L = (type) => ({ shadow: { layers: [{ type }] } });
    assert.deepEqual([run(P, { background: { type: 'SHADER' } }), run(P, { background: '#ff0000' }), run(E, L('SHADER')), run(E, L('NOISE'))].map((x) => [x.rows.filter((r) => /background|shadow/.test(r.kind)).length, Object.entries(x.skipped).filter(([k]) => /shader's id/.test(k)).length]), [[0, 1], [1, 0], [0, 1], [1, 0]]); }
  // a glass's six numbers (GlassEffect, @figma/plugin-typings), the walk's from 0.145.0
  // covers oracle: glass
  { const g = { lightIntensity: 0.8, lightAngle: 45, refraction: 0.5, depth: 20, dispersion: 0.3 }, d = doc([kid('Bar', { effects: [{ type: 'GLASS', visible: true, radius: 12, ...g }] })]), L = (o) => ({ shadow: { layers: [{ type: 'GLASS', blur: 12, ...g, ...o }] } });
    assert.deepEqual([rows(part(d, L()), 'shadow'), rows(part(d, L({ depth: 9 })), 'shadow').length, rows(part(d, { shadow: { layers: [{ type: 'GLASS' }] } }, '0.144.1'), 'shadow')], [[], 1, []]); }
  // a colour outside sRGB is a colour, never a token's name; REST states sRGB's numbers alone, so its value is unread and said
  // covers oracle: color-space
  { const wide = 'color(display-p3 1 0 0)', d = doc([kid('Bar', { fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } }] })]), x = part(d, { background: wide });
    assert.deepEqual([paintOurs(wide), rows(x, 'background'), x.skipped['background: a Display P3 colour, REST names no space'], rows(part(doc([kid('Bar')]), { background: wide }), 'background').length], [wide, [], 1, 1]);
    // the space alone is unread: another channel or another alpha is a row, in a gradient's stop and a shadow too
    assert.deepEqual(['color(display-p3 0 1 0)', 'color(display-p3 1 0.01 0)', 'color(display-p3 1 0 0 / 0.5)', 'color(display-p3 1 0.0019 0)'].map((background) => rows(part(d, { background }), 'background').length), [1, 1, 1, 0]);
    const shade = doc([kid('Bar', { effects: [{ type: 'DROP_SHADOW', visible: true, radius: 4, offset: { x: 0, y: 1 }, color: { r: 1, g: 0, b: 0, a: 0.5 } }] })]), L = (color) => ({ shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 4, spread: 0, color }] } });
    assert.deepEqual(['color(display-p3 1 0 0 / 0.5)', 'color(display-p3 0 0 1 / 0.5)'].map((c) => rows(part(shade, L(c)), 'shadow').length), [0, 1]); }
  // a grid's tracks and flow and a cell's alignment, where REST states its default or leaves it out (its documentation's default)
  { const grid = (o, cell) => doc([kid('Bar', cell)], { layoutMode: 'GRID', gridColumnCount: 1, gridRowCount: 1, ...o }), g = { columns: 1, rows: 1 }, at = (d, on, c, walk) => spec(d, { grid: { ...g, ...on } }, { cell: { row: 0, column: 0, ...c } }, walk);
    const c0 = { gridRowAnchorIndex: 0, gridColumnAnchorIndex: 0 };
    assert.deepEqual([{ gridAutoTracks: 'NONE', gridItemsPositioning: 'MANUAL' }, {}].flatMap((o) => [{}, { gridAutoTracks: 'ROWS' }, { gridItemsPositioning: 'ROW_AUTO_FLOW' }].map((on) => rows(at(grid(o, c0), on), 'grid').length)), [0, 1, 1, 0, 1, 1]);
    assert.deepEqual([{ gridChildHorizontalAlign: 'AUTO' }, {}].flatMap((o) => [{}, { alignX: 'CENTER' }].map((c) => rows(at(grid({}, { ...c0, ...o }), {}, c), 'cell').length)), [0, 1, 0, 1]); }
  // strokes counted in the layout: REST leaves false out on an auto-layout frame, and says nothing of another layer
  assert.deepEqual([{ layoutMode: 'VERTICAL' }, {}, { layoutMode: 'VERTICAL', strokesIncludedInLayout: true }].map((o) => { const d = doc([kid('Bar', o)]), x = spec(d, {}, { strokesInLayout: true }); return [rows(x, 'strokesInLayout').length, x.skipped['strokesInLayout: REST silent'] || 0]; }), [[1, 0], [0, 1], [0, 0]]);
  // a text one side calls mixed and REST gives one style is a difference
  { const d = { ...doc([{ ...kid('Bar'), type: 'TEXT', characters: 'Hi', style: {}, styles: { text: 'S:1' } }]) }, x = compareSpec('box', d, stored([{ name: 'Bar', type: 'TEXT', textStyle: 'mixed' }]), { ...bare, styles: { 'S:1': { name: 'Body', styleType: 'TEXT' } } }); assert.deepEqual(rows(x, 'textStyle'), [['Bar', 'Body', 'mixed']]); }
  // a placed layer's note is its component's only where its component holds it; a component the answer lacks is said
  { const inst = { ...kid('Bar'), id: '9:1', type: 'INSTANCE', componentId: '8:1', annotations: [] }, main = { id: '8:1', name: 'Main', type: 'COMPONENT', annotations: [{ label: 'Opens a menu' }], children: [] };
    const run = (text, ctx) => { const x = compareSpec('box', doc([inst]), stored([{ name: 'Bar', notes: [{ text }] }]), { ...bare, ...ctx }); return [rows(x, 'notes').length, ...Object.keys(x.skipped).filter((k) => /^notes: a placed/.test(k))]; }, all = readElsewhere([main]);
    assert.deepEqual([run('Opens a menu', all), run('Made up', all), run('Made up', {})], [[0, "notes: a placed layer's, its component's own"], [1], [0, "notes: a placed layer's, its component not in the answer"]]); }
  // a stroke of varying width: REST's typings leave its trait empty, so it is said unread
  // covers oracle: stroke-variable-width
  { const x = part(doc([kid('Bar', { strokes: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }], strokeWeight: 2 })]), { border: { color: '#000000', width: 2, variableWidthStrokeProperties: { widthProfile: 'WEDGE' } } }); assert.deepEqual([rows(x, 'border'), x.skipped['border.variableWidthStrokeProperties: REST silent']], [[], 1]); }
  // the words said to be silent are held to every word of Figma's REST specification: one a newer copy of it gains turns this red
  { const { version, words: has } = restWords(fs.readFileSync(REST_SPEC, 'utf8')), gained = (list) => list.filter((k) => has.has(k));
    assert.deepEqual([gained(UNHEARD), gained([...UNHEARD, 'cornerSmoothing', 'opentypeFlags'])], [[], ['cornerSmoothing', 'opentypeFlags']], `REST ${version} states a word the oracle calls silent: read it, and take it out of NOT_CHECKABLE's silent`);
    assert.ok(has.size > 300 && UNHEARD.length && UNHEARD.every((k) => NOT_CHECKABLE.some((x) => (x.silent || []).includes(k) && x.reason === 'not in the response')), 'each silent word is one NOT_CHECKABLE gives a reason for');
    assert.deepEqual(restWords("openapi: 3.1.0\ninfo:\n  version: 9.9.9\ncomponents:\n  schemas:\n    Node:\n      properties:\n        leadingTrim:\n          type: string\n").words.has('leadingTrim'), true); }
  // …and an answer that states one is said so, on the layer and in its type style, never called silent
  { const d = doc([kid('Bar', { scaleFactor: 2 })]), w = doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: { fontSize: 14, fontFamily: 'A', fontStyle: 'Regular', hangingList: true } }]), said = (x, k) => [x.skipped[`${k}: REST silent`], x.skipped[`${k}: REST states it, and it is not read`]];
    assert.deepEqual([said(part(d, { scaleFactor: 1.5 }), 'scaleFactor'), said(spec(d, {}, { scaleFactor: 1.5 }), 'scaleFactor'), said(part(w, { kind: 'text', hangingList: true }), 'hangingList'), said(spec(w, {}, { type: 'TEXT', hangingList: true }), 'hangingList')], Array(4).fill([undefined, 1])); }
  // two of them Figma's answers do state in a text's style, though its specification names neither (the cached answers of three public
  // libraries: hangingPunctuation true on 170 texts, leadingTrim CAP_HEIGHT on 2): held where stated, said silent where not
  { const w = (style) => doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: { fontSize: 14, fontFamily: 'A', fontStyle: 'Regular', ...style } }]);
    for (const [k, v] of [['hangingPunctuation', true], ['leadingTrim', 'CAP_HEIGHT']]) for (const read of [(d, o) => part(d, { kind: 'text', ...o }), (d, o) => spec(d, {}, { type: 'TEXT', ...o })]) {
      assert.deepEqual([rows(read(w({ [k]: v }), { [k]: v }), k), rows(read(w({ [k]: v }), {}), k).map((r) => r.slice(1))], [[], [[v, undefined]]], k);
      assert.deepEqual([rows(read(w({}), { [k]: v }), k), read(w({}), { [k]: v }).skipped[`${k}: REST silent`]], [[], 1], k); } }
  // the same answer read twice: the same rows and the same skips, byte for byte
  { const d = () => doc([kid('Bar', { cornerRadius: 4, fills: [{ type: 'SOLID', color: { r: 1, g: 0, b: 0, a: 1 } }], zzNew: 1 })]), once = () => JSON.stringify([part(d(), { radius: 6, background: '#0000ff', scaleFactor: 2 }), spec(d(), {}, { radius: 6, fills: ['#0000ff'], scaleFactor: 2 })]);
    assert.equal(once(), once()); assert.ok(JSON.parse(once()).every((x) => x.rows.length > 1 && Object.keys(x.skipped).length > 1), once()); }
  // a list whose marks hang is the plugin API's alone
  // covers oracle: hanging-list
  { const d = doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: { fontSize: 14, fontFamily: 'A', fontStyle: 'Regular' } }]), x = part(d, { kind: 'text', hangingList: true }), y = spec(d, {}, { type: 'TEXT', hangingList: true }); assert.deepEqual([rows(x, 'hangingList'), rows(y, 'hangingList'), x.skipped['hangingList: REST silent'], y.skipped['hangingList: REST silent']], [[], [], 1, 1]); }
  // a literal face with a bound field is an object: each field held, a bound one as bound
  { const face = { fontSize: 14, fontFamily: 'Brand', fontStyle: 'Semi Bold', fontWeight: 600, lineHeightPx: 20, lineHeightUnit: 'PIXELS' }, d = (bv) => doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: face, boundVariables: bv }]), id = [{ type: 'VARIABLE_ALIAS', id: 'V:1' }];
    const T2 = (o) => ({ kind: 'text', typography: { fontFamily: 'Brand', fontSize: 14, fontWeight: 600, lineHeight: 20, ...o } });
    assert.deepEqual([rows(part(d({ fontSize: id }), T2({ fontSize: 'Font/Size' })), 'typography'), rows(part(d({ fontFamily: id, fontStyle: id }), T2({ fontFamily: { token: 'Font/Brand' }, fontStyle: { token: 'Font/Style' } })), 'typography'), rows(part(d({}), T2({ fontSize: 'Font/Size' })), 'typography').length, rows(part(d({ fontSize: id }), T2({ fontSize: 16 })), 'typography').length, rows(part(d({ fontSize: id }), T2({ fontSize: 'Font/Size', fontStyle: { token: 'Font/Style' } })), 'typography').length], [[], [], 1, 1, 1]);
    // a family or line height is bound only as { token }: a typed family where REST states a binding is a row, and the other way
    const faces = (bv, o) => rows(part(d(bv), T2(o)), 'typography').length;
    assert.deepEqual([faces({ fontFamily: id }, {}), faces({}, { fontFamily: { token: 'Font/Brand' } }), faces({ lineHeight: id }, { lineHeight: { token: 'Font/Line' } }), faces({ lineHeight: id }, {}), faces({}, { lineHeight: { token: 'Font/Line' } })], [1, 1, 0, 1, 1]);
    // a line height is held by its unit and its value: a share against the px it comes to is a row, on either side and in
    // the walk's word as in the contract's, beside a bound size too
    const of = (lineHeightPercentFontSize) => (style) => doc([{ ...kid('Bar'), type: 'TEXT', characters: 'One', style: { ...face, lineHeightPx: 21, ...(lineHeightPercentFontSize ? { lineHeightUnit: 'FONT_SIZE_%', lineHeightPercentFontSize } : {}), ...style } }]);
    const lined = (rest, lineHeight) => rows(part(rest, T2({ lineHeight })), 'typography').length, walked = (rest, lineHeight) => rows(spec(rest, {}, { type: 'TEXT', lineHeight }), 'lineHeight').length;
    const inShare = of(150)({}), inPx = of()({}), unsaid = of(150)({ lineHeightPercentFontSize: undefined });
    assert.deepEqual([['150%', 21, '140%'], [21, '150%'], ['150%', 21]].map((vs, i) => vs.map((v) => lined([inShare, inPx, unsaid][i], v))), [[0, 1, 1], [0, 1], [0, 1]]);
    assert.deepEqual([['150%', '21'], ['21', '150%']].map((vs, i) => vs.map((v) => walked([inShare, inPx][i], v))), [[0, 1], [0, 1]]);
    const bound = (lineHeight) => part(doc([{ ...inShare.children[0], boundVariables: { fontSize: id } }]), T2({ fontSize: 'Font/Size', lineHeight })), sized = (v) => rows(bound(v), 'typography').length;
    assert.deepEqual([sized('150%'), sized('140%'), sized(21)], [0, 1, 1]);
    // a letter spacing's unit REST never states: a share and a px are held to its px and the unit said unread, never a silent pass
    const tight = of()({ letterSpacing: -0.7 }), tracked = (letterSpacing) => [part(tight, { ...T2({ lineHeight: 21 }), letterSpacing }), spec(tight, {}, { type: 'TEXT', letterSpacing: String(letterSpacing) })].map((x) => [rows(x, 'letterSpacing').length, x.skipped['letterSpacing: its unit, REST gives px alone'] || 0].join());
    assert.deepEqual([tracked('-5%'), tracked('5%'), tracked(-0.7), tracked(-5)], [['0,1', '0,1'], ['1,1', '1,1'], ['0,1', '0,1'], ['1,1', '1,1']]);
    assert.deepEqual([rows(spec(d({ fontStyle: id }), {}, { type: 'TEXT', bindings: { fontStyle: 'Font/Style' } }), 'bindings'), rows(spec(d({ fontStyle: id }), {}, { type: 'TEXT' }), 'bindings').length, rows(spec(d({ fontStyle: id }), {}, { type: 'TEXT' }, '0.145.0'), 'bindings')], [[], 1, []]); }
  // what REST states of a layer beside its looks is compared, never a row for want of reading it: its id, the component each
  // swap holds and whether the instance is exposed; the collection of a bound name, which it cannot state, is said by name
  { const at = { ...bare, components: { 'C:1': { key: 'k1', name: 'Step=16', componentSetId: 'S:1' }, 'C:2': { key: 'k2', name: 'Dot' } }, componentSets: { 'S:1': { key: 's1', name: 'Icon' } } };
    const d = (o) => doc([{ ...kid('Bar'), id: '4:2', type: 'INSTANCE', componentId: 'C:2', componentProperties: { 'Icon#1:0': { type: 'INSTANCE_SWAP', value: 'C:1' }, 'Dot#1:1': { type: 'INSTANCE_SWAP', value: 'C:2' }, 'Far#1:2': { type: 'INSTANCE_SWAP', value: '9:9' } }, ...o }]);
    const S1 = { Icon: { id: 'C:1', key: 'k1', setKey: 's1', variant: 'Step=16' }, Dot: { id: 'C:2', key: 'k2' }, Far: { id: '9:9', key: 'kf' } }, K1 = { Icon: 's1', Dot: 'k2', Far: 'kf' };
    const sp = (r, on, walk) => compareSpec('box', r, stored([{ name: 'Bar', type: 'INSTANCE', ...on }], {}), { ...at, walk }), co = (r, says, walk) => compareContract('box', r, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'instance', component: 'Dot', key: 'k2', parent: 'root', ...says } } }, { ...at, walk });
    const count = (x, k) => rows(x, k).length;
    assert.deepEqual([count(sp(d(), { id: '4:2' }), 'id'), count(sp(d(), { id: '4:9' }), 'id'), count(sp(d(), {}, '0.146.0'), 'id') > 0, count(sp(d(), {}, '0.134.0'), 'id')], [0, 1, true, 0], 'a layer\'s id');
    assert.equal(sp(d(), {}, '0.134.0').skipped["id: stated by REST, not recorded by the store's older walk"], 2);
    assert.deepEqual([count(sp(d(), { swaps: S1 }), 'swaps'), count(sp(d(), { swaps: { ...S1, Icon: { ...S1.Icon, variant: 'Size=20' } } }), 'swaps'), count(sp(d(), {}), 'swaps'), count(sp(d(), {}, '0.134.0'), 'swaps')], [0, 1, 1, 0], 'a swap by its component');
    assert.deepEqual([count(co(d(), { withKeys: K1 }), 'withKeys'), count(co(d(), { withKeys: { ...K1, Icon: 's9' } }), 'withKeys'), count(co(d(), {}), 'withKeys'), count(co(d(), {}, '0.134.0'), 'withKeys')], [0, 1, 1, 0], '…and by its key');
    // (report 6aa4c324) two swaps, two values or two slots of one label are told apart by Figma's property id where the store
    // states it; stated by the label alone they are not compared, by name; a sole one is held under its label or its key
    { const twins = d({ componentProperties: { 'Icon#1:0': { type: 'INSTANCE_SWAP', value: 'C:1' }, 'Icon#1:1': { type: 'INSTANCE_SWAP', value: 'C:2' }, 'On#1:2': { type: 'BOOLEAN', value: true }, 'On#1:3': { type: 'BOOLEAN', value: false }, 'Lone#1:4': { type: 'TEXT', value: 'x' } } });
      const why = (f, l) => `${f}.${l}: a label several properties share, their keys not stated`;
      const read = (props, swaps) => { const x = sp(twins, { props, swaps }); return [count(x, 'props'), count(x, 'swaps'), x.skipped[why('props', 'On')], x.skipped[why('swaps', 'Icon')]]; };
      const each = { 'Icon#1:0': 'Icon', 'Icon#1:1': 'Dot', 'On#1:2': true, 'On#1:3': false }, full = { ...each, Lone: 'x' }, held = { 'Icon#1:0': S1.Icon, 'Icon#1:1': S1.Dot };
      assert.deepEqual([read({ Icon: 'Dot', On: false, Lone: 'x' }, { Icon: S1.Dot }), read(full, held), read({ ...full, 'On#1:2': false }, { 'Icon#1:0': S1.Dot, 'Icon#1:1': S1.Icon }), read({ ...each, 'Lone#1:4': 'x' }, held), read({ ...full, Lone: 'y' }, held), read({ ...each, 'Lone#9:9': 'x' }, held)],
        [[0, 0, 1, 1], [0, 0, undefined, undefined], [1, 1, undefined, undefined], [0, 0, undefined, undefined], [1, 0, undefined, undefined], [1, 0, undefined, undefined]], 'two properties of one label');
      const k = co(twins, { with: full, withKeys: { 'Icon#1:0': 's1', 'Icon#1:1': 'k2' } }), b = co(twins, { with: { Icon: 'Icon', On: true, Lone: 'x' }, withKeys: { Icon: 's1' } });
      assert.deepEqual([k, b].map((x) => [count(x, 'with'), count(x, 'withKeys'), x.skipped[why('with', 'On')], x.skipped[why('withKeys', 'Icon')]]), [[0, 0, undefined, undefined], [0, 0, 1, 1]], '…in a contract too');
      // a contract that says the two as its gap (derive twin-props) is held to those values: the same are no row, another is
      const gapped = (gaps) => { const x = compareContract('box', twins, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'instance', component: 'Dot', key: 'k2', parent: 'root', with: { Lone: 'x' } } }, unstated: { gaps: gaps.map((at) => ({ at: `bar ${at}`, kind: 'twin-props', why: 'w' })), assisted: {} } }, { ...at }); return count(x, 'with') + count(x, 'withKeys'); };
      const G = ['#Icon#1:0=Icon (s1), Icon#1:1=Dot (k2)', '#On#1:2=true, On#1:3=false'];
      assert.deepEqual([gapped(G), gapped([G[0], '#On#1:2=true, On#1:3=true']) > 0, gapped([]) > 0], [0, true, true], 'two properties of one label a contract says as its gap');
      // …and to those of the variant they are read in: the gap of another variant's values is no word on this one's
      const inVariant = (variants) => { const x = compareContract('box', twins, { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'instance', component: 'Dot', key: 'k2', parent: 'root', with: { Lone: 'x' } } }, unstated: { gaps: G.map((g) => ({ at: `bar ${g}`, kind: 'twin-props', why: 'w', variants })), assisted: {} } }, { ...at }); return count(x, 'with') + count(x, 'withKeys') > 0; };
      const drawn = (twins.type === 'COMPONENT_SET' ? twins.children[0] : twins).name;
      assert.deepEqual([inVariant([drawn]), inVariant(['Another'])], [false, true], 'two properties of one label said of another variant');
      // a walk from 0.153.0 keeps the two under their label in `props` and `swaps`, each value by its key in `propValues` and each type
      // in `propTypes`: read together they are told apart, and a type or a value that differs is a row; an older walk has neither
      const TY = { 'Icon#1:0': 'INSTANCE_SWAP', 'Icon#1:1': 'INSTANCE_SWAP', 'On#1:2': 'BOOLEAN', 'On#1:3': 'BOOLEAN', 'Lone#1:4': 'TEXT' }, PV = { 'Icon#1:0': { name: 'Icon', ...S1.Icon }, 'Icon#1:1': { name: 'Dot', ...S1.Dot }, 'On#1:2': true, 'On#1:3': false };
      const now = (o, walk = '0.153.0') => { const x = sp(twins, { props: { Icon: 'Dot', On: false, Lone: 'x' }, swaps: { Icon: S1.Dot }, propTypes: TY, propValues: PV, instanceOfVariants: 3, ...o }, walk); return [...['props', 'swaps', 'propTypes', 'propValues', 'instanceOfVariants'].map((k) => count(x, k)), x.skipped[why('props', 'On')]]; };
      assert.deepEqual([now({}), now({ propValues: { ...PV, 'On#1:2': false } }), now({ propValues: { ...PV, 'Icon#1:0': { name: 'Icon', ...S1.Icon, variant: 'Size=20' } } }), now({ propTypes: { ...TY, 'Lone#1:4': 'BOOLEAN' } }), now({ propTypes: undefined }), now({ propValues: { ...PV, 'Icon#1:0': '9:9' } }), now({ propTypes: undefined, propValues: undefined, instanceOfVariants: undefined }, '0.152.0')],
        [[0, 0, 0, 0, 0, undefined], [1, 0, 0, 0, 0, undefined], [0, 1, 0, 0, 0, undefined], [0, 0, 1, 0, 0, undefined], [0, 0, 1, 0, 0, undefined], [0, 0, 0, 0, 0, undefined], [0, 0, 0, 0, 0, 1]], 'two properties of one label by the walk\'s own propTypes and propValues');
      const defs = { ...d(), componentPropertyDefinitions: { 'On#1:2': { type: 'BOOLEAN', defaultValue: true }, 'On#1:3': { type: 'TEXT', defaultValue: 'x' }, 'Body#1:5': { type: 'SLOT' }, 'Body#1:6': { type: 'SLOT' } } }, set = (props, slots) => { const x = compareSpec('box', defs, { ...stored([{ name: 'Bar', type: 'INSTANCE' }], {}), props, slots }, { ...at }); return [x.rows.filter((r) => /^(props|slots)\./.test(r.path)).map((r) => r.path), ...['On', 'Body'].map((l) => x.skipped[why('props', l)]), x.skipped[why('slots', 'Body')]]; };
      const S = { settings: {}, preferred: [] };
      assert.deepEqual([set({ On: 'TEXT', Body: 'SLOT' }, { Body: S }), set({ 'On#1:2': 'BOOLEAN', 'On#1:3': 'BOOLEAN', 'Body#1:5': 'SLOT', 'Body#1:6': 'SLOT' }, { 'Body#1:5': S })], [[[], 1, 1, 1], [['props.On#1:3', 'slots.Body#1:6'], undefined, undefined, undefined]], '…and among a set\'s own'); }
    assert.deepEqual([[true, true], [true, undefined], [undefined, true]].flatMap(([r, o]) => [count(sp(d({ isExposedInstance: r }), o ? { exposed: o } : {}), 'exposed'), co(d({ isExposedInstance: r }), o ? { exposed: o } : {}).rows.filter((x) => /exposed/.test(x.kind + x.path)).length]), [0, 0, 1, 1, 1, 1], 'an exposed instance, one only REST states a row of its own (not stated)');
    const held = { collections: { 'C/a': 'Color' } }, two = [sp(d(), held), co(d(), held)];
    assert.deepEqual(two.map((x) => [count(x, 'collections'), x.skipped['collections: compared with nothing']]), [[0, 1], [0, 1]], 'a bound name\'s collection');
    // a swap whose component REST does not name is still one it states: a side without it is a row, and so is another id where the store keeps it
    { const { Far, ...S2 } = S1, { Far: far, ...K2 } = K1, un = (x) => x.skipped['swap REST does not name'] || 0;
      const seen = [sp(d(), { swaps: S1 }), sp(d(), { swaps: S2 }), sp(d(), { swaps: { ...S1, Far: { ...Far, id: '9:8' } } })].map((x) => count(x, 'swaps')), code = [co(d(), { withKeys: K1 }), co(d(), { withKeys: K2 })];
      assert.deepEqual([seen, code.map((x) => count(x, 'withKeys')), un(code[0]) > 0], [[0, 1, 1], [0, 1], true], 'a swap REST names by id alone'); }
    // a slot, which REST lists with an object for its value and the walk's API with none, is a gap that says so, never a row
    { const slotted = d({ componentProperties: { 'Body#1:3': { type: 'SLOT', value: { guid: {} } }, 'On#1:4': { type: 'BOOLEAN', value: true } } }), seen = [sp(slotted, { props: { On: true } }), co(slotted, { with: { On: true } })];
      assert.deepEqual(seen.map((x) => [count(x, 'props') + count(x, 'with'), x.skipped["a slot among an instance's properties, the store silent"]]), [[0, 1], [0, 1]], 'a slot among an instance\'s properties'); }
    // a part's place and name, by which its layer is found, and an empty frame's minimum
    const named = co(d(), { name: 'Bar', whileEmpty: ['minWidth'] }).skipped;
    assert.deepEqual(['parent: what the part\'s layer is found by', 'name: what the part\'s layer is found by', 'whileEmpty: compared with nothing'].map((k) => named[k]), [1, 1, 1]); }
  // a layer two mains around it state: the outer one's component and props are its own whole word, so the swap keys of the
  // component it took out, which the inner one states, go with that component
  { const leaf = { ...kid('Leaf'), id: 'l', type: 'INSTANCE', componentId: 'C:3', componentProperties: { On: { type: 'VARIANT', value: 'yes' } } }, mid = { ...kid('Mid'), id: 'm', type: 'INSTANCE', componentId: 'C:2', overrides: [{ id: 'l', overriddenFields: ['fills'] }], children: [leaf] }, out = { ...kid('Out'), id: 'o', type: 'INSTANCE', componentId: 'C:1', overrides: [{ id: 'm', overriddenFields: ['opacity'] }], children: [mid] };
    const at = { ...bare, components: { 'C:1': { key: 'ko', name: 'Out' }, 'C:2': { key: 'km', name: 'Mid' }, 'C:3': { key: 'kt', name: 'Tick' } } };
    const main = (component, key, parts) => ({ contract: 1, component, figma: { name: component, key }, props: {}, variants: [], anatomy: { root: { kind: 'container' }, ...parts } });
    const tick = { kind: 'instance', parent: 'mid', component: 'Tick', key: 'kt', with: { On: 'yes' } };
    const keys = (over) => compareContract('box', doc([out]), { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, out: { kind: 'instance', component: 'Out', key: 'ko', parent: 'root' } } },
      { ...at, mains: (k) => ({ ko: main('Out', 'ko', { mid: { kind: 'instance', parent: 'root', component: 'Mid', key: 'km' }, leaf: { ...tick, ...over } }), km: main('Mid', 'km', { leaf: { kind: 'instance', parent: 'root', component: 'Dot', key: 'kd', with: { Glyph: 'A' }, withKeys: { Glyph: 'ka' } } }) })[k] || null }).rows.filter((x) => /withKeys/.test(x.kind)).map((x) => x.ours);
    assert.deepEqual([keys({}), keys({ withKeys: { Glyph: 'kb' } })], [[], [{ Glyph: 'kb' }]], 'the outer main\'s word on what it swapped in'); }
  // a pattern's source by its component's key, a layer's unread
  { const named = { ...bare, components: { '7:1': { key: 'k-dot', name: 'Dot' } }, mains: new Map(), icons: new Set() }, P = { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1 };
    const run = (sourceNodeId, source) => { const x = compareContract('box', doc([kid('Bar', { fills: [{ ...P, sourceNodeId }] })]), { component: 'Box', props: {}, variants: [], anatomy: { root: { kind: 'container' }, bar: { kind: 'container', parent: 'root', background: { ...P, ...(source && { source }) } } } }, named); return [rows(x, 'background').length, x.skipped['background.source: named by one file\'s own id, unread'] || 0]; };
    assert.deepEqual([run('7:1', { component: 'k-dot' }), run('7:1', { component: 'k-x' }), run('Bar', { layer: 'Bar' }), run('7:1'), run('7:1', { layer: 'Bar' }), run('Bar', { layer: 'Foo' }), run('9:9', { layer: 'Bar' })], [[0, 0], [1, 0], [0, 0], [1, 0], [1, 0], [1, 0], [0, 1]]); }
  // GET /v1/files/:key/variables/local in its documented shape (developers.figma.com/docs/rest-api/variables-endpoints;
  // GetLocalVariablesResponse, figma/rest-api-spec dist/api_types.ts:6773), made here: no live answer has met it
  const v = (id, name, o) => ({ id, name, key: `k${id}`, variableCollectionId: 'C:1', resolvedType: 'COLOR', remote: false, description: '', hiddenFromPublishing: false, scopes: ['ALL_SCOPES'], codeSyntax: {}, valuesByMode: { '1:0': { r: 1, g: 0, b: 0, a: 1 }, '1:1': { r: 0, g: 0, b: 0, a: 1 } }, ...o });
  const answer = { status: 200, error: false, meta: { variableCollections: { 'C:1': { id: 'C:1', name: 'Color', key: 'kc', modes: [{ modeId: '1:0', name: 'Light' }, { modeId: '1:1', name: 'Dark' }], defaultModeId: '1:0', remote: false, hiddenFromPublishing: false, variableIds: ['V:1', 'V:2'] } },
    variables: { 'V:1': v('V:1', 'Red', { hiddenFromPublishing: true }), 'V:2': v('V:2', 'Danger', { scopes: ['TEXT_FILL', 'FRAME_FILL'], codeSyntax: { WEB: '--danger' }, valuesByMode: { '1:0': { type: 'VARIABLE_ALIAS', id: 'V:1' }, '1:1': { r: 0, g: 0, b: 0, a: 1 } } }) } } };
  const token = (o) => ({ collections: { Color: { modes: ['Light', 'Dark'], values: {}, alias: { Light: { Danger: 'Red' }, Dark: {} }, scopes: { Red: ['ALL_SCOPES'], Danger: ['FRAME_FILL', 'TEXT_FILL'] }, codeSyntax: { Danger: { WEB: '--danger' } }, hidden: ['Red'], ...o } } });
  const off = (o) => compareVariables(token(o), answer).rows.map((r) => [r.kind, r.path, r.figma, r.ours]);
  assert.deepEqual(off({}), []);
  assert.deepEqual(off({ types: { Red: 'COLOR', Danger: 'STRING' } }), [['variables:type', 'Color/Danger', 'COLOR', 'STRING']]);
  // covers oracle: var-alias var-scopes var-code-syntax var-hidden
  assert.deepEqual(off({ alias: { Light: {}, Dark: { Danger: 'Red' } } }), [['variables:alias', 'Color/Danger @Light', 'Red', null], ['variables:alias', 'Color/Danger @Dark', null, 'Red']]);
  // and the collection it leads to, by id, where the snapshot records it (0.151.0): another's variable of that name is a row
  const ledTo = (collectionId, more) => off({ id: 'C:1', aliasTo: { Light: { Danger: { id: 'V:1', collection: 'Color', collectionId, modeId: '1:0', modes: 2 } }, Dark: {} }, ...more });
  // (a walk of 0.151.0 on states it of every alias: one the store lacks is a loss, never an older walk's silence; a store
  // stating no release is said to state none)
  { const led = (plugin) => { const x = compareVariables({ ...(plugin && { _meta: { plugin } }), ...token({ id: 'C:1' }) }, answer); return [x.rows.map((r) => [r.kind, r.path, r.figma, r.ours]), Object.keys(x.skipped).filter((k) => /^alias/.test(k))]; };
    assert.deepEqual([led('0.153.0'), led('0.151.0'), led('0.150.1'), led(null)], [...Array(2).fill([[['variables:alias', 'Color/Danger @Light collection', 'C:1', null]], []]), [[], ['alias: its collection, which a walk before 0.151.0 does not record']], [[], ['alias: its collection, which the store does not record, nor its release']]], 'an alias whose collection the store lacks, by the store\'s own release'); }
  assert.deepEqual([ledTo('C:1'), ledTo('C:9'), ledTo('C:9', { copies: ['C:9'] })], [[], [['variables:alias', 'Color/Danger @Light collection', 'C:1', ['C:9']]], []]);
  assert.deepEqual(off({ scopes: { Red: ['ALL_SCOPES'], Danger: ['TEXT_FILL'] } }), [['variables:scopes', 'Color/Danger', ['FRAME_FILL', 'TEXT_FILL'], ['TEXT_FILL']]]);
  assert.deepEqual(off({ codeSyntax: {} }), [['variables:codeSyntax', 'Color/Danger', { WEB: '--danger' }, {}]]);
  assert.deepEqual(off({ hidden: ['Danger'] }), [['variables:hidden', 'Color/Red', true, false], ['variables:hidden', 'Color/Danger', false, true]]);
  assert.deepEqual(compareVariables({ collections: {} }, answer).rows.map((r) => [r.kind, r.path, r.ours]), [['variables:collection', 'Color', 'missing']]);
  // the run reads them once a project, kept for --offline; a refusal (Enterprise alone has the endpoint) is said, never a red
  { const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oracle-variables-')), { said: lines, say: log } = heard(), asked = [];
    const get = async (p) => { asked.push(p); return answer; }, no = async () => { throw new Error('figma /v1/files/K/variables/local: 403 no scope'); };
    const read = [await readVariables(no, 'K', { cache: dir, log }), await readVariables(no, 'K', { cache: dir, offline: true, log }), await readVariables(get, 'K', { cache: dir, log }), await readVariables(no, 'K', { cache: dir, offline: true, log })];
    assert.deepEqual([read, asked, lines], [[null, null, answer, answer], ['/v1/files/K/variables/local'], ['variables not read: figma /v1/files/K/variables/local: 403 no scope', 'variables not read: none kept']]);
    fs.rmSync(dir, { recursive: true }); }
  // a colour of another colour and an opacity (developers.figma.com/docs/plugins/api/VariableValue): no alias, and never read as none
  // covers oracle: var-composed-color
  { const mixed = (raw) => ({ ...answer, meta: { ...answer.meta, variables: { ...answer.meta.variables, 'V:2': v('V:2', 'Danger', { scopes: ['TEXT_FILL', 'FRAME_FILL'], codeSyntax: { WEB: '--danger' }, valuesByMode: { '1:0': raw, '1:1': { r: 0, g: 0, b: 0, a: 1 } } }) } } }), id = { type: 'VARIABLE_ALIAS', id: 'V:1' };
    const held = (Danger, more = {}, plugin = '0.148.1') => { const x = compareVariables({ _meta: { plugin }, ...token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Red: '#ff0000', ...(Danger && { Danger }) } } }), ...more }, mixed({ color: id, opacity: 40 })); return [x.rows.map((r) => [r.kind, r.path, r.figma, r.ours]), Object.keys(x.skipped).filter((k) => /^value/.test(k))]; };
    const red = { variable: 'Red', collection: 'Color' }, at = 'Color/Danger @Light';
    assert.deepEqual([held({ color: red, opacity: 40 }), held({ color: { ...red, variable: 'Blue' }, opacity: 40 }), held({ color: red, opacity: 50 }), held({ color: '#ff0000', opacity: 40 }), held('#ff0000')],
      [[[], []], [[['variables:value', `${at} color`, 'Red', 'Blue']], []], [[['variables:value', `${at} opacity`, 40, 50]], []], [[['variables:value', `${at} color`, 'Red', '#ff0000']], []], [[['variables:value', at, 'a colour and an opacity', '#ff0000']], []]], 'each part held to the variable it names or its value');
    // another library's collection of that name, told by its id; what the store does not settle is a skip by name
    const two = (color, plugin) => { const t = token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Red: '#ff0000', Danger: { color, opacity: 40 } } } }); t.collections['Color (remote)'] = { id: 'C:9', remote: true, modes: ['Light'], values: { Light: { Red: '#00ff00' } } }; return held(null, t, plugin); };
    const unsettled = "value: a composed colour's variable, its collection not settled by the store";
    assert.deepEqual([two(red), two({ ...red, collection: 'Color (remote)' }), two(red, '0.148.0'), held({ color: { variable: 'V:1' }, opacity: 40 }), held(null)],
      [[[], []], [[['variables:value', `${at} color collection`, 'C:1', ['C:9']]], []], [[], [unsettled]], [[], [unsettled]], [[], ['value: the store keeps none']]]);
    const own = compareVariables({ _meta: { plugin: '0.148.1' }, ...token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Danger: { color: '#ff0000', opacity: { variable: 'Gone', collection: 'Color' } } } } }) }, mixed({ color: { r: 1, g: 0, b: 0 }, opacity: { type: 'VARIABLE_ALIAS', id: 'V:7' } }));
    assert.deepEqual([own.rows, own.skipped['alias: its target is not in the answer']], [[], 1]);
    const plain = compareVariables({ _meta: { plugin: '0.148.1' }, ...token({ id: 'C:1', alias: { Light: {}, Dark: {} }, values: { Light: { Danger: { color: '#ff0000', opacity: 40 } } } }) }, mixed({ color: { r: 1, g: 0, b: 0 }, opacity: { type: 'VARIABLE_ALIAS', id: 'V:7' } }));
    assert.deepEqual(plain.rows.map((r) => [r.path, r.figma, r.ours]), [[`${at} opacity`, 'V:7', 40]], 'an opacity bound to a variable the answer does not name, kept as a plain number'); }
  // covers oracle: var-easing-timing
  { const types = { Red: 'EASING', Danger: 'TIMING' }, untyped = structuredClone(answer); for (const x of Object.values(untyped.meta.variables)) delete x.resolvedType;
    assert.deepEqual(off({ types }), [['variables:type', 'Color/Red', 'COLOR', 'EASING'], ['variables:type', 'Color/Danger', 'COLOR', 'TIMING']], 'a type REST states is held, whatever the store calls it');
    const x = compareVariables(token({ types }), untyped); assert.deepEqual([x.rows, x.skipped['type: REST silent']], [compareVariables(token({}), answer).rows, 2]); }
  // an alias to a variable the answer does not name: the store that holds a plain value there, or another id, differs
  { const gone = { ...answer, meta: { ...answer.meta, variables: { ...answer.meta.variables, 'V:2': v('V:2', 'Danger', { scopes: ['TEXT_FILL', 'FRAME_FILL'], codeSyntax: { WEB: '--danger' }, valuesByMode: { '1:0': { type: 'VARIABLE_ALIAS', id: 'V:7' }, '1:1': { r: 0, g: 0, b: 0, a: 1 } } }) } } };
    const run = (alias, Danger) => { const x = compareVariables(token({ alias: { Light: alias, Dark: {} }, values: { Light: { Danger } } }), gone); return [x.rows.map((r) => [r.kind, r.path, r.figma, r.ours]), x.skipped['alias: its target is not in the answer'] || 0]; }, at = 'Color/Danger @Light';
    assert.deepEqual([run({ Danger: 'Far' }, '#ff0000'), run({}, { type: 'VARIABLE_ALIAS', id: 'V:7' }), run({}, undefined), run({}, '#ff0000'), run({}, { type: 'VARIABLE_ALIAS', id: 'V:8' })],
      [[[], 1], [[], 0], [[], 1], [[['variables:alias', at, 'V:7', '#ff0000']], 0], [[['variables:alias', at, 'V:7', 'V:8']], 0]]); }
  assert.deepEqual([compareVariables(token({ scopes: undefined, codeSyntax: undefined }), answer).skipped, compareVariables(token({}), { meta: {} }).checked], [{ 'type: the store keeps none': 2, 'scopes: the store keeps none': 2, 'alias: its collection, which the store does not record, nor its release': 1, 'codeSyntax: the store keeps none': 2 }, 0], 'a store from before a fact was kept is unread, and an empty answer checks nothing');
}

console.log('oracle-figma-stated: ok');
