#!/usr/bin/env node
// The payload schema, walked in both directions: a well-formed payload passes,
// and each way a consumer could be handed something it cannot read fails with
// a message naming where. Run: node test-payload.mjs
import assert from 'node:assert';
import test from 'node:test';
import payload from './payload.cjs';

const tokens = () => ({
  _meta: { file: 'UI library', fileId: 'abc' },
  collections: { Semantic: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'Colour/Text/strong': '#161616' }, Dark: { 'Colour/Text/strong': '#f5f5f5' } }, alias: {}, descriptions: { 'Colour/Text/strong': 'Body text' } } },
  textStyles: [{ name: 'Body/md', family: 'Inter', weight: 'Regular', size: 16, lineHeight: 1.5 }],
  paintStyles: [],
  effects: [{ name: 'Elevation/base', layers: [] }],
  // a legacy key an older receiver still reads: never an error
  semantic: { light: {}, dark: {} },
});
const node = (name) => ({ name, type: 'COMPONENT', w: 10, h: 10, children: [{ name: 'Label', type: 'TEXT' }] });
const component = () => ({ name: 'Button', id: '1:2', page: '❖ Button', description: '## Usage\n- Use it', props: { Size: ['sm', 'md'], Icon: 'BOOLEAN' }, variants: [node('Size=sm'), node('Size=md')] });
const library = () => ({ tokens: tokens(), components: [component()], icons: [{ name: 'check', size: 16, svg: '<svg/>' }], iconSets: ['check'], graphics: [], previews: [{ name: 'Button', w: 66, h: 44, png: 'iVBOR' }] });

test('a well-formed library passes, legacy keys included', () => {
  assert.deepStrictEqual(payload.library(library()), []);
});

test('a stored, compacted spec passes', () => {
  const c = component();
  const stored = { ...c, default: c.variants[0], variants: [{ name: 'Size=md', delta: {} }] };
  assert.deepStrictEqual(payload.component(stored), []);
});

test('an Auto line height recorded unmeasured passes; any other missing one does not', () => {
  const p = library(); Object.assign(p.tokens.textStyles[0], { lineHeight: null, lineHeightSource: 'unmeasured' });
  assert.deepStrictEqual(payload.library(p), []);
  const q = library(); q.tokens.textStyles[0].lineHeight = null;
  assert.ok(payload.library(q).some((e) => /needs name, family, size and lineHeight/.test(e)));
});

test('each broken field is named', () => {
  const cases = [
    [(p) => { delete p.tokens._meta.fileId; }, 'tokens._meta: must carry fileKey or fileId'],
    [(p) => { p.tokens.collections.Semantic.values = { Light: {} }; }, 'tokens.collections["Semantic"].values: must hold an object per mode'],
    [(p) => { p.tokens.textStyles[0].size = '16'; }, 'tokens.textStyles[0]: needs name, family, size and lineHeight'],
    [(p) => { p.components[0].props.Icon = 'BOOL'; }, 'components[0].props["Icon"]'],
    [(p) => { p.components[0].description = 42; }, 'components[0].description: must be text when present'],
    [(p) => { p.components[0].remote = true; p.components[0].orphan = true; }, 'components[0]: is remote or orphan (true when present), never both'],
    [(p) => { p.components[0].orphan = 'yes'; }, 'components[0]: is remote or orphan (true when present), never both'],
    [(p) => { p.components[0].variants = []; }, 'components[0].variants: must hold at least one variant'],
    [(p) => { delete p.components[0].variants[0].children[0].type; }, 'components[0].variants[0].children[0]'],
    [(p) => { p.previews[0].png = null; }, 'previews[0]: needs name, w, h and png'],
    [(p) => { p.previews[0].dark = 3; }, 'previews[0]: needs name, w, h and png; id and key only as strings; dark only as a png'],
    [(p) => { p.previews[0].anatomy = { parts: [] }; }, 'previews[0]: needs name, w, h and png; id and key only as strings; dark only as a png; anatomy only with a png and parts'],
    [(p) => { p.tokens._meta.pages = ['Cover', 3]; }, 'tokens._meta.pages: must list page names when present'],
    [(p) => { p.tokens._meta.pages = ['Cover', 'Button']; p.tokens._meta.pageComponents = [1]; }, 'tokens._meta.pageComponents: must hold one count, or null, for each of pages when present'],
    [(p) => { p.tokens._meta.pages = ['Cover', 'Button']; p.tokens._meta.pageComponents = [0, 1.5]; }, 'tokens._meta.pageComponents: must hold one count, or null, for each of pages when present'],
    [(p) => { p.icons[0].size = undefined; }, 'icons[0]: needs name, size and svg'],
    [(p) => { p.tokens.collections.Semantic.defaultMode = 'Dim'; }, 'tokens.collections["Semantic"].defaultMode: must be one of its modes when present'],
  ];
  for (const [breakIt, expected] of cases) {
    const p = library();
    breakIt(p);
    const errors = payload.library(p);
    assert.ok(errors.some((e) => e.startsWith(expected)), `expected "${expected}", got ${JSON.stringify(errors)}`);
  }
});

test('screens: a draft travels as its name, a ready frame needs its tree', () => {
  const ok = { _meta: { fileId: 'x' }, screens: [{ page: 'P', frame: 'Draft', id: '1:1', devStatus: null }, { page: 'P', frame: 'Ready', id: '1:2', devStatus: 'READY_FOR_DEV', tree: node('Ready') }] };
  assert.deepStrictEqual(payload.screens(ok), []);
  ok.screens[1].tree = null;
  assert.ok(payload.screens(ok).some((e) => e.startsWith('screens[1].tree')));
});

test('screens: a read back of chosen frames (snapshot 0.131.0, SCREENS a list of ids) is refused as a snapshot', () => {
  const back = { _meta: { fileId: 'x', scoped: ['1:2'] }, screens: [{ page: 'P', frame: 'Drawn', id: '1:2', devStatus: null, tree: node('Drawn') }] };
  assert.ok(payload.screens(back).some((e) => e.startsWith('_meta.scoped')));
});

test('a layer whose visibility a boolean variable binds (plugin 0.95.0, bindings.visible) passes, sent and stored', () => {
  const c = component();
  c.variants[0].children[0].bindings = { visible: 'Show/Label' };
  assert.deepStrictEqual(payload.component(c), []);
  assert.deepStrictEqual(payload.component({ ...c, default: c.variants[0], variants: [{ name: 'Size=md', delta: {} }] }), []);
});

test('an alias into a collection with modes of its own was read at the mode of its name: said as assisted, one line per pair of collections', () => {
  const t = { Theme: { modes: ['Light', 'Dark'], values: { Light: { bg: '#fff' }, Dark: { bg: '#000' } }, alias: { Light: { bg: 'Grey/1' }, Dark: { bg: 'Grey/1' } } },
    Ramp: { modes: ['Light', 'Dark'], values: { Light: { 'Grey/1': '#fff', 'Grey/2': '#eee' }, Dark: { 'Grey/1': '#000', 'Grey/2': '#111' } }, alias: { Light: { 'Grey/2': 'Grey/1' }, Dark: {} } },
    Space: { modes: ['Default'], values: { Default: { 's/1': 4 } }, alias: {} }, Gap: { modes: ['A', 'B'], values: { A: { g: 4 }, B: { g: 4 } }, alias: { A: { g: 's/1' }, B: { g: 's/1' } } } };
  assert.deepStrictEqual(payload.unstatedOf({ tokens: { collections: t, _meta: {} } }), { gaps: [], assisted: { 'alias-mode-by-name': ['Theme → Ramp'] } });
  // a name two collections with modes hold: which one the alias leads into is not stored, so the line says either, never nothing
  assert.deepStrictEqual(payload.unstatedOf({ tokens: { collections: { ...t, Brand: t.Ramp }, _meta: {} } }).assisted['alias-mode-by-name'], ['Brand → Brand or Ramp', 'Ramp → Brand or Ramp', 'Theme → Brand or Ramp']);
  // a collection of one mode holds the name too: the alias may lead there
  assert.deepStrictEqual(payload.unstatedOf({ tokens: { collections: { ...t, Core: { modes: ['Value'], values: { Value: { 'Grey/1': '#777' } }, alias: {} } }, _meta: {} } }).assisted['alias-mode-by-name'], ['Theme → Core or Ramp']);
  // plugin 0.151.0 says which collection it leads into: that one, where it has modes of its own, never the other that holds the name
  const led = (collection, modes) => ({ ...t, Core: { modes: ['Value'], values: { Value: { 'Grey/1': '#777' } }, alias: {} }, Theme: { ...t.Theme, aliasTo: Object.fromEntries(['Light', 'Dark'].map((m) => [m, { bg: { id: 'v', collection, collectionId: 'c', modeId: 'm', modes } }])) } });
  assert.deepStrictEqual(payload.unstatedOf({ tokens: { collections: led('Ramp', 2), _meta: {} } }).assisted, { 'alias-mode-by-name': ['Theme → Ramp'] });
  assert.equal(payload.unstatedOf({ tokens: { collections: led('Core', 1), _meta: {} } }), null, 'it leads into a collection of one mode');
  assert.deepStrictEqual(payload.unstatedOf({ tokens: { collections: led('Far', 3), _meta: {} } }).assisted, { 'alias-mode-by-name': ['Theme → Far'] }, 'a collection of several modes this snapshot holds no entry of is said too');
  const on = led('Core', 1); for (const m of ['Light', 'Dark']) on.Theme.aliasTo[m].bg.further = ['Far'];
  assert.deepStrictEqual(payload.unstatedOf({ tokens: { collections: on, _meta: {} } }).assisted, { 'alias-mode-by-name': ['Theme → Far'] }, 'and one of several modes the value crosses after the first (0.155.0)');
  assert.ok(payload.tokens({ _meta: { file: 'F', fileKey: 'K' }, collections: { X: { modes: ['A'], values: { A: {} }, aliasTo: { A: { bg: 'Core' } } } }, textStyles: [], paintStyles: [], effects: [] }).some((e) => /aliasTo/.test(e)), 'an alias\'s target of another shape is refused');
  assert.equal(payload.unstatedOf({ tokens: { _meta: {}, collections: { Gap: t.Gap, Space: t.Space } } }), null, 'one mode is no choice');
  // where nothing says how many modes the collection it leads into has, a gap: no entry of it here, and no count beside the alias
  const lost = (aliasTo) => payload.unstatedOf({ tokens: { _meta: {}, collections: { Theme: { ...t.Theme, alias: { Light: { bg: 'Far/1' }, Dark: { bg: 'Far/1' } }, ...(aliasTo && { aliasTo }) } } } });
  assert.deepStrictEqual(lost().gaps.map((g) => [g.at, g.kind]), [['Theme / bg', 'alias-mode']], 'a name no collection here holds');
  const far = (modes) => Object.fromEntries(['Light', 'Dark'].map((m) => [m, { bg: { id: 'v', collection: 'Far', collectionId: 'c', ...(modes && { modes }) } }]));
  assert.deepStrictEqual(lost(far()).gaps.map((g) => [g.at, g.kind]), [['Theme / bg', 'alias-mode']], 'a collection named, its modes not counted (0.151.0)');
  assert.equal(lost(far(1)), null, 'its count recorded, there is nothing to say');
});

test('a page Figma would not read is a gap: its count of components is not known', () => {
  const p = library();
  p.tokens._meta.pages = ['Button', 'Drafts']; p.tokens._meta.pageComponents = [3, null];
  assert.deepStrictEqual(payload.unstatedOf(p).gaps.map((g) => [g.at, g.kind]), [['Drafts', 'page-count']]);
  p.tokens._meta.pageComponents = [3, 0];
  assert.equal(payload.unstatedOf(p), null, 'a page of none is a count');
});

test('what a walk left unrecorded, unmeasured, unread or read off a name is counted in one shape; a whole reading counts none (toolkit-standard §D 15)', () => {
  assert.equal(payload.unstatedOf(library()), null);
  const p = library();
  p.tokens._meta.unrecorded = ['Icon.strokeCap'];
  p.tokens._meta.guessed = ['pages.icons: Icons taken by its name'];
  Object.assign(p.tokens.textStyles[0], { lineHeight: null, lineHeightSource: 'unmeasured' });
  p.unreadable = [{ name: 'Tabs', page: 'Nav', reason: 'conflicting variant names' }];
  const u = payload.unstatedOf(p);
  assert.deepStrictEqual(u.gaps.map((g) => [g.at, g.kind]), [['Icon.strokeCap', 'unrecorded'], [p.tokens.textStyles[0].name, 'line-height'], ['Nav / Tabs', 'unreadable']]);
  assert.ok(u.gaps.every((g) => g.why));
  assert.deepStrictEqual(u.assisted, { 'by-name': ['pages.icons: Icons taken by its name'] });
  assert.deepStrictEqual(payload.unstatedOf({ _meta: { unrecorded: ['Row.blur'] }, screens: [] }), { gaps: [{ at: 'Row.blur', kind: 'unrecorded', why: 'Figma draws this property and the walk has no key for it' }], assisted: {} });
});
