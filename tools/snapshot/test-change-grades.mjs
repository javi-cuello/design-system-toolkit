#!/usr/bin/env node
// node tools/snapshot/test-change-grades.mjs — what changed between two snapshots: which fields moved, one event for a rename,
// what a token held before and after, and the grade for Figma and for code (store.cjs; the rest of the chain is test-router.mjs's)
import assert from 'node:assert';
import test from 'node:test';

test('a changed component says which fields moved: description, bindings and a renamed layer are three labels', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const t = () => ({ collections: {}, textStyles: [], paintStyles: [], effects: [] });
  const tree = (label, bind) => ({ name: 'Size=sm', type: 'COMPONENT', children: [{ name: label, type: 'TEXT', bindings: { fill: bind } }] });
  const mk = (over) => spec.compact({ name: 'Button', id: '1:1', description: 'A button', props: { Size: ['sm'] }, variants: [tree('Label', 'Text/strong')], ...over });
  const before = { tokens: t(), specs: { button: mk({}) } };
  const one = (over) => store.diff(before, { tokens: t(), specs: { button: mk(over) } }).components;
  assert.deepEqual(one({ description: 'A button, respelled' }).fields.button, ['description'], 'a respelled description is that and nothing else');
  assert.deepEqual(one({ variants: [tree('Label', 'Text/weak')] }).fields.button, ['bindings'], 'a rebound token is a binding change');
  assert.deepEqual(one({ variants: [tree('Text', 'Text/strong')] }).fields.button, ['layers'], 'a renamed layer is a layer change');
  const three = store.diff(before, { tokens: t(), specs: { button: mk({ description: 'x', variants: [tree('Text', 'Text/weak')] }) } }).components;
  assert.deepEqual(three.fields.button, ['description', 'layers'], 'a renamed layer hides its own binding: the path no longer pairs');
  assert.equal(three.total, 1);
  assert.deepEqual(one({}).changed, [], 'and an identical spec is not changed at all');
  // …and said for a reader: the layer, the field, both values.
  const rich = (radius, label, bind, extra = []) => ({ name: 'Size=sm', type: 'COMPONENT', w: 100, h: 40, children: [{ name: 'Tab item', type: 'FRAME', radius, bindings: { fill: bind }, children: [{ name: label, type: 'TEXT' }] }, ...extra] });
  const said = store.diff({ tokens: t(), specs: { button: mk({ variants: [rich(0, 'Label', 'Text/strong')] }) } },
                          { tokens: t(), specs: { button: mk({ description: 'A button, revised', props: { Size: ['sm'], Overflow: ['Left', 'Right'] }, variants: [rich(8, 'Label', 'Text/weak', [{ name: 'Overflow', type: 'FRAME' }]), { name: 'Overflow=Left', type: 'COMPONENT', w: 1, h: 1, children: [] }] }) } }).components;
  assert.deepEqual(said.detail.button, [
    { what: 'Description', before: 'A button', after: 'A button, revised', rule: 'docs' },
    { what: 'Property Overflow', before: 'none', after: 'Left, Right', rule: 'prop-added' },
    { what: 'Variants', before: '1', after: '2', rule: 'prop-added' },
    { what: 'Layer Overflow', before: 'none', after: 'added', rule: 'layer-added' },
    { what: 'Tab item: fill', before: 'Text/strong', after: 'Text/weak', rule: 'values-changed' },
    { what: 'Tab item: corner radius', before: '0', after: '8', rule: 'values-changed' },
  ], 'each change is a subject with both values, for a before/after table, stamped with the rule of the change it belongs to');
  // A token respelled across a component is one line, not one per layer.
  // Two as bindings, one as a paint name on the node: the plugin stores paints by token name, and both are the same event.
  const respell = (pre) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', bindings: { fill: `${pre}/Bg/A` } }, { name: 'B', type: 'FRAME', bindings: { fill: `${pre}/Bg/B` } }, { name: 'C', type: 'FRAME', fills: [`${pre}/Bg/C`] }] });
  const r2 = store.diff({ tokens: t(), specs: { button: mk({ variants: [respell('Colour')] }) } }, { tokens: t(), specs: { button: mk({ variants: [respell('Color')] }) } }).components;
  assert.deepEqual(r2.detail.button.map(({ items, ...n }) => n), [{ what: 'Tokens renamed (3 bindings)', before: 'Colour/…', after: 'Color/…', rule: 'values-changed' }]);
  // …and keeps each binding it stands for, whole, for the reader who opens it
  assert.deepEqual(r2.detail.button[0].items.map((i) => `${i.what} ${i.before} > ${i.after}`), ['A: fill Colour/Bg/A > Color/Bg/A', 'B: fill Colour/Bg/B > Color/Bg/B', 'C: fill Colour/Bg/C > Color/Bg/C']);
  // A field the old spec never carried anywhere is the plugin's new field, not a design change.
  const plain = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME' }] };
  const withEffects = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', effects: ['DROP_SHADOW'] }] };
  const r3 = store.diff({ tokens: t(), specs: { button: mk({ variants: [plain] }) } }, { tokens: t(), specs: { button: mk({ variants: [withEffects] }) } }).components;
  assert.deepEqual(r3.detail.button, [], 'a field arriving with a newer plugin is not listed as a change');
  assert.deepEqual(r3.changed, ['button'], 'but the component still counts as changed');
  // (2026-11-23: only a vector's outline and paths, the fields 0.85.0 and 0.86.0 began recording, arrive uncounted: a
  // library's first rotation across a release is counted changed, as the same edit within one release is)
  const turned = (rotation) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', ...(rotation ? { rotation } : {}) }] });
  const plugged = (plugin) => ({ ...t(), _meta: { ...(t()._meta || {}), plugin } });
  assert.deepEqual(store.diff({ tokens: plugged('0.84.0'), specs: { dot: mk({ variants: [turned()] }) } }, { tokens: plugged('0.86.0'), specs: { dot: mk({ variants: [turned(45)] }) } }).components.changed, ['dot'], 'a first rotation across a release is a change');
  assert.deepEqual(store.diff({ tokens: plugged('0.86.0'), specs: { dot: mk({ variants: [turned()] }) } }, { tokens: plugged('0.86.0'), specs: { dot: mk({ variants: [turned(45)] }) } }).components.changed, ['dot'], 'as within one release');
  // …and the grade says nothing moved either: it said "its values moved" with no note to show which
  const g3 = store.grade({ tokens: t(), specs: { button: mk({ variants: [plain] }) } }, { tokens: t(), specs: { button: mk({ variants: [withEffects] }) } });
  assert.deepEqual(g3.changes, [], 'a field arriving with a newer plugin is not graded as a change');
  // Round 4 of the 2026-10-02 review: the absence rule cannot tell a field the
  // plugin began to record from one the library began to use, so where both
  // snapshots were taken by one plugin release (`_meta.plugin`, 0.49.3 on) every
  // field counts: the first shadow a library draws is a change, with its note.
  const stamped = (specs, sources) => ({ tokens: { ...t(), _meta: { ...(t()._meta || {}), plugin: '0.49.3', ...(sources && { sources }) } }, specs });
  const g4 = store.grade(stamped({ button: mk({ variants: [plain] }) }), stamped({ button: mk({ variants: [withEffects] }) }));
  assert.deepEqual(g4.changes.map((c) => c.rule), ['values-changed'], 'the same change between two snapshots of one plugin release is graded');
  const d4 = store.diff(stamped({ button: mk({ variants: [plain] }) }), stamped({ button: mk({ variants: [withEffects] }) })).components;
  assert.equal(d4.detail.button.length, 1, '…with its note');
  // …and the grade is read off the notes: a paint said longer (IMAGE → IMAGE:FIT)
  // is no note, so no grade, where specFields counted it as values moved.
  const img = (v) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', fills: [v] }] });
  const g5 = store.grade(stamped({ button: mk({ variants: [img('IMAGE')] }) }), stamped({ button: mk({ variants: [img('IMAGE:FIT')] }) }));
  assert.deepEqual(g5.changes, [], 'a paint said longer is not a change the grade reports without a note');
  // a node's first binding of a field known nowhere, by one release: a change with a note
  const bound = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', radius: 8, bindings: { radius: 'Radius/8' } }] };
  const unbound = { name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'A', type: 'FRAME', radius: 8 }] };
  const g6 = store.grade(stamped({ button: mk({ variants: [unbound] }) }), stamped({ button: mk({ variants: [bound] }) }));
  const d6 = store.diff(stamped({ button: mk({ variants: [unbound] }) }), stamped({ button: mk({ variants: [bound] }) })).components;
  assert.ok(g6.changes.some((c) => c.rule === 'values-changed') && d6.detail.button.some((n) => n.rule === 'values-changed'), 'a first binding by one release is graded, with its note');
  // …but the stamp is every source's, not the last writer's: a two-file project
  // whose library was taken by an older release than its screens file keeps
  // the absence rule, whatever `_meta.plugin` says (review round 4, M3).
  const mixed = { A: { file: 'Library', plugin: '0.49.1' }, B: { file: 'Screens', plugin: '0.49.3' } };
  const g7 = store.grade(stamped({ button: mk({ variants: [plain] }) }, mixed), stamped({ button: mk({ variants: [withEffects] }) }, mixed));
  assert.deepEqual(g7.changes, [], 'a pair with files taken by different releases keeps the absence rule');
  const oneRelease = { A: { file: 'Library', plugin: '0.49.3' }, B: { file: 'Screens', plugin: '0.49.3' } };
  const g8 = store.grade(stamped({ button: mk({ variants: [plain] }) }, oneRelease), stamped({ button: mk({ variants: [withEffects] }) }, oneRelease));
  assert.deepEqual(g8.changes.map((c) => c.rule), ['values-changed'], 'every file by one release on both sides: every field counts');
  // A nested set renamed re-points every instance layer; three or more moving from one set name to another are one line.
  const cal = (setName) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: ['Day', 'Day#2', 'Day#3'].map((n) => ({ name: n, type: 'INSTANCE', instanceOf: `${setName} / Selected=False` })) });
  const r4 = store.diff({ tokens: t(), specs: { calendar: mk({ variants: [cal('Date picker/_Single day')] }) } }, { tokens: t(), specs: { calendar: mk({ variants: [cal('_Date picker - Single day')] }) } }).components;
  assert.deepEqual(r4.detail.calendar.map(({ items, ...n }) => n), [{ what: 'Nested component renamed (3 layers)', before: 'Date picker/_Single day', after: '_Date picker - Single day' }]);
  assert.equal(r4.detail.calendar[0].items.length, 3, 'the collapsed note keeps each layer it stands for');
  // A value the plugin began to record in more detail is the same value, not a change.
  const pic = (fill) => ({ name: 'Size=sm', type: 'COMPONENT', w: 1, h: 1, children: [{ name: 'Photo', type: 'RECTANGLE', fills: [fill] }] });
  assert.deepEqual(store.diff({ tokens: t(), specs: { avatar: mk({ variants: [pic('image')] }) } }, { tokens: t(), specs: { avatar: mk({ variants: [pic('IMAGE:FILL')] }) } }).components.detail.avatar, []);
  // A slot change has no value to show; the note says so without pretending to.
  const slotted = (slots) => mk({ slots, variants: [plain] });
  assert.deepEqual(store.diff({ tokens: t(), specs: { button: slotted(['a']) } }, { tokens: t(), specs: { button: slotted(['a', 'b']) } }).components.detail.button, [{ what: 'Slot settings', before: '', after: 'changed' }]);
  // A slot field a newer plugin began to record (0.69.0's `preferredNames`) is not a change across releases,
  // and is one between two snapshots of one release; a recorded field that moved is one either way.
  const slot = (extra) => slotted({ Content: { settings: {}, preferred: ['k1'], ...extra } });
  assert.deepEqual(store.diff({ tokens: t(), specs: { button: slot({}) } }, { tokens: t(), specs: { button: slot({ preferredNames: ['Card'] }) } }).components.detail.button, [], 'a slot field arriving with a newer plugin is not listed as a change');
  assert.equal(store.diff(stamped({ button: slot({}) }), stamped({ button: slot({ preferredNames: ['Card'] }) })).components.detail.button.length, 1, '…and is, by one release');
  assert.deepEqual(store.diff({ tokens: t(), specs: { button: slot({ preferredNames: ['Card'] }) } }, { tokens: t(), specs: { button: slot({ preferredNames: ['Card'], preferredTypes: ['COMPONENT'] }) } }).components.detail.button, [], '…nor 0.105.0\'s `preferredTypes`');
  assert.equal(store.diff({ tokens: t(), specs: { button: slot({}) } }, { tokens: t(), specs: { button: slot({ preferred: ['k2'], preferredNames: ['Card'] }) } }).components.detail.button.length, 1, '…and a recorded field that moved is a change');
  const bare = slotted({ Content: {} });
  assert.equal(store.diff({ tokens: t(), specs: { button: bare } }, { tokens: t(), specs: { button: slotted({ Content: { preferred: ['k1'], preferredNames: ['Card'] } }) } }).components.detail.button.length, 1, '…and preferred values a slot gains for the first time are a change');
  assert.equal(store.diff({ tokens: t(), specs: { button: bare } }, { tokens: t(), specs: { button: slotted({ Content: { settings: { maxChildren: 2 } } }) } }).components.detail.button.length, 1, '…and so are settings it gains');
});

test('a rename is one event, paired by the node id the spec keeps, never by name', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const t = () => ({ collections: {}, textStyles: [], paintStyles: [], effects: [] });
  const mk = (name, id, desc = '') => spec.compact({ name, id, description: desc, props: {}, variants: [{ name: 'Default', type: 'COMPONENT' }] });
  const d = store.diff({ tokens: t(), specs: { 'table-context-flyover-item': mk('Table - Context flyover - Item', '9:1'), chip: mk('Chip', '9:2') } },
                       { tokens: t(), specs: { 'table-context-flyover-section-item': mk('Table - Context flyover - Section - Item', '9:1'), badge: mk('Badge', '9:3') } });
  assert.deepEqual(d.components.renamed, [{ from: 'Table - Context flyover - Item', to: 'Table - Context flyover - Section - Item', id: '9:1', folder: 'table-context-flyover-section-item' }]);
  assert.deepEqual([d.components.added, d.components.removed], [['badge'], ['chip']], 'what is not a rename stays an add and a remove');
  // A rename that also changed something says what, and a renamed spec with no id is not paired.
  const e = store.diff({ tokens: t(), specs: { a: mk('A', '1:1') } }, { tokens: t(), specs: { b: mk('B', '1:1', 'now described') } });
  assert.deepEqual(e.components.renamed[0].fields, ['description']);
  const f = store.diff({ tokens: t(), specs: { a: mk('A', null) } }, { tokens: t(), specs: { b: mk('B', null) } });
  assert.deepEqual([f.components.renamed, f.components.added, f.components.removed], [[], ['b'], ['a']]);
});

test('one detector: the change log and the grade name the same change the same way', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const tokens = (vals) => ({ collections: { Semantic: { modes: ['Light'], values: { Light: vals } } }, textStyles: [], effects: [] });
  const v = (name, kids) => ({ name, type: 'COMPONENT', w: 80, h: 40, children: kids.map((k) => ({ name: k, type: 'TEXT' })) });
  const button = (kids, props) => spec.compact({ name: 'Button', id: '1:1', props, variants: [v('Size=sm', kids)] });
  const before = { tokens: tokens({ fg: '#000' }), specs: { button: button(['Label'], { Size: ['sm'], Label: 'TEXT' }) } };
  const after = { tokens: tokens({ text: '#000' }), specs: { button: button(['Title'], { Size: ['sm'], Text: 'TEXT' }) } };
  const d = store.diff(before, after), g = store.grade(before, after);
  const notes = d.components.detail.button.map((n) => `${n.what}|${n.before}|${n.after}`);
  // a renamed layer: one note saying so, never "added" beside "removed", and the grade's layer-renamed
  assert.ok(notes.includes('Layer Label|present|renamed to Title') && !notes.some((n) => /^Layer .*\|(added|removed)$/.test(n)));
  assert.ok(g.changes.some((c) => c.rule === 'layer-renamed') && !g.changes.some((c) => c.rule === 'layer-added' || c.rule === 'layer-removed'));
  // a renamed property: one note, and the grade's prop-renamed
  assert.ok(notes.includes('Property renamed|Label|Text') && g.changes.some((c) => c.rule === 'prop-renamed'));
  // a renamed token: the log's renamed list, not an add and a remove, and the grade's token-renamed
  assert.deepEqual([d.tokens.renamed, d.tokens.added, d.tokens.removed], [['fg → text'], [], []]);
  assert.ok(g.changes.some((c) => c.rule === 'token-renamed'));
  // every change carries its group from the one table, and the roll-up words it once
  assert.ok(g.changes.every((c) => c.group === store.GRADE_RULES[c.rule][2]));
  assert.deepEqual(store.gradeOf(g.changes), { figma: 'patch', code: 'major', audience: 'code', label: 'Breaking for code' });
});

test('a token change carries its values: before and after per mode, aliases named, a retarget to the same value still a change', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const col = (bg, alias) => ({ collections: { Semantic: { modes: ['Light'], values: { Light: { bg, fg: '#000' } }, alias: { Light: { bg: alias } } } }, textStyles: [], effects: [] });
  let g = store.grade({ tokens: col('#fff', 'White/base') }, { tokens: col('#f5f5f5', 'Gray/1') });
  const moved = g.changes.find((c) => c.rule === 'token-value');
  assert.deepEqual(moved.values, [{ name: 'bg', mode: 'Light', before: { value: '#fff', alias: 'White/base' }, after: { value: '#f5f5f5', alias: 'Gray/1' } }]);
  g = store.grade({ tokens: col('#fff', 'White/base') }, { tokens: col('#fff', 'Paper/base') });
  assert.ok(g.changes.some((c) => c.rule === 'token-value' && c.values[0].after.alias === 'Paper/base'), 'an alias retargeted to the same value is a change');
  const more = col('#fff', 'White/base'); more.collections.Semantic.values.Light.accent = '#06f';
  g = store.grade({ tokens: col('#fff', 'White/base') }, { tokens: more });
  assert.deepEqual(g.changes.find((c) => c.rule === 'token-added').values, [{ name: 'accent', mode: 'Light', after: { value: '#06f' } }]);
});

test('a change is graded per audience: what loses a consumer\'s work is major for Figma, what renames an interface is major for code', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const tokens = (over = {}) => ({ collections: { Semantic: { modes: ['Light', 'Dark'], values: { Light: { 'bg': '#fff', 'fg': '#000' }, Dark: { 'bg': '#000', 'fg': '#fff' } } } }, textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24 }], effects: [], ...over });
  const v = (name, kids, extra = {}) => ({ name, type: 'COMPONENT', w: 80, h: 40, ...extra, children: kids.map((k) => (typeof k === 'string' ? { name: k, type: 'TEXT' } : k)) });
  const button = (variants, props = { Size: ['sm', 'md'], Label: 'TEXT' }, over = {}) => spec.compact({ name: 'Button', id: '1:1', props, variants, ...over });
  const base = { tokens: tokens(), specs: { button: button([v('Size=sm', ['Label']), v('Size=md', ['Label'])]) } };
  const rule = (g, r) => g.changes.find((c) => c.rule === r);
  const only = (g) => g.changes.map((c) => c.rule).sort().join();
  const T = (t) => store.grade(base, { ...base, tokens: t }), C = (sp) => store.grade(base, { ...base, specs: { button: sp } });

  assert.equal(store.grade(null, { tokens: tokens() }).level, 'first');
  assert.equal(store.grade(base, base).level, null);

  // tokens. A moved value is minor for both: the output moves with it.
  let t = tokens(); t.collections.Semantic.values.Dark.bg = '#111';
  let g = T(t); assert.equal(only(g), 'token-value'); assert.equal(g.level, 'minor');
  // a removal is major for both; a rename (same value in every mode) is a patch for Figma and major for code
  t = tokens(); delete t.collections.Semantic.values.Light.fg; delete t.collections.Semantic.values.Dark.fg;
  g = T(t); assert.equal(only(g), 'token-removed'); assert.deepEqual([g.figma, g.code, g.level], ['major', 'major', 'BREAKING']);
  t = tokens(); for (const m of ['Light', 'Dark']) { t.collections.Semantic.values[m].text = t.collections.Semantic.values[m].fg; delete t.collections.Semantic.values[m].fg; }
  g = T(t); assert.equal(only(g), 'token-renamed'); assert.deepEqual([g.figma, g.code], ['patch', 'major']); assert.match(rule(g, 'token-renamed').what, /fg → text/);
  // a mode removed falls back silently in Figma: major; added: minor; renamed with the same values: patch / major
  t = tokens(); t.collections.Semantic.modes = ['Light']; delete t.collections.Semantic.values.Dark;
  assert.equal(only(T(t)), 'mode-removed');
  t = tokens(); t.collections.Semantic.modes.push('Contrast'); t.collections.Semantic.values.Contrast = {};
  assert.equal(only(T(t)), 'mode-added');
  t = tokens(); t.collections.Semantic.modes = ['Light', 'Night']; t.collections.Semantic.values.Night = t.collections.Semantic.values.Dark; delete t.collections.Semantic.values.Dark;
  g = T(t); assert.equal(only(g), 'mode-renamed'); assert.deepEqual([g.figma, g.code], ['patch', 'major']);
  // a new default mode moves every frame set to none in Figma and the code's base (:root); a default first recorded is no change
  const defaulted = (m) => { const x = tokens(); x.collections.Semantic.defaultMode = m; return x; };
  g = store.grade({ ...base, tokens: defaulted('Light') }, { ...base, tokens: defaulted('Dark') });
  assert.equal(only(g), 'mode-default'); assert.deepEqual([g.figma, g.code], ['minor', 'major']); assert.match(rule(g, 'mode-default').what, /Light → Dark/);
  assert.equal(T(defaulted('Light')).level, null, 'an older snapshot without one is not a change');
  assert.deepEqual(store.diff({ ...base, tokens: defaulted('Light') }, { ...base, tokens: defaulted('Dark') }).tokens.changed, ['default mode Semantic: Light → Dark']);
  // a collection renamed keeps its tokens: one event, a patch for Figma
  t = tokens(); t.collections = { 'Semantic colour': t.collections.Semantic };
  g = T(t); assert.deepEqual([only(g), g.figma, g.code], ['collection-renamed', 'patch', 'major']);
  // a value that changes kind is a retype, not a move
  t = tokens(); t.collections.Semantic.values.Light.bg = 4; assert.equal(only(T(t)), 'token-retyped');
  // styles: removed, renamed (same body), changed
  assert.equal(only(T(tokens({ textStyles: [] }))), 'style-removed');
  assert.equal(only(T(tokens({ textStyles: [{ name: 'Body/md', fontSize: 16, lineHeight: 24 }] }))), 'style-renamed');
  g = T(tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 20 }] })); assert.equal(only(g), 'style-changed'); assert.match(g.minor[0], /lineHeight 24 → 20/);
  // a style's case and decoration recorded for the first time are unknown before, whatever they are: no change, and a
  // rename with one side unrecorded is still a rename; recorded on both sides, a change is one
  assert.equal(T(tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'ORIGINAL', textDecoration: 'NONE' }] })).level, null);
  assert.equal(T(tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'UPPER' }] })).level, null);
  assert.equal(only(T(tokens({ textStyles: [{ name: 'Body/md', fontSize: 16, lineHeight: 24, textCase: 'UPPER' }] }))), 'style-renamed');
  { const was = tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'ORIGINAL' }] }), now = tokens({ textStyles: [{ name: 'Body', fontSize: 16, lineHeight: 24, textCase: 'UPPER' }] });
    assert.match(store.grade({ ...base, tokens: was }, { ...base, tokens: now }).minor[0], /textCase ORIGINAL → UPPER/); }

  // components, each change the Figma test of 2026-10-01 settled
  g = C(button([v('Size=sm', ['Label'])], { Size: ['sm'], Label: 'TEXT' }));
  assert.ok(rule(g, 'option-removed') && g.level === 'BREAKING');
  g = C(button([v('Size=sm', ['Label']), v('Size=lg', ['Label'])], { Size: ['sm', 'lg'], Label: 'TEXT' }));
  assert.deepEqual([only(g), g.figma, g.code], ['option-renamed', 'patch', 'major']);
  g = C(button([v('Scale=sm', ['Label']), v('Scale=md', ['Label'])], { Scale: ['sm', 'md'], Label: 'TEXT' }));
  assert.equal(rule(g, 'axis-renamed').figma, 'patch');
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'] }));
  assert.deepEqual([only(g), g.figma], ['prop-removed', 'major']);
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'], Text: 'TEXT' }));
  assert.deepEqual([only(g), g.figma, g.code], ['prop-renamed', 'patch', 'major']);
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'], Label: 'BOOLEAN' }));
  assert.deepEqual([only(g), g.figma], ['prop-retyped', 'major']);
  const slotted = { ...base, specs: { button: button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], { Size: ['sm', 'md'], Label: 'TEXT', Body: 'SLOT' }) } };
  g = store.grade(slotted, base); assert.equal(only(g), 'slot-removed'); assert.match(g.breaking[0], /loses what was put in it/);
  // layers: renamed (same parent, same type) and moved (same name, new parent) are a patch for Figma
  g = C(button([v('Size=sm', ['Title']), v('Size=md', ['Title'])]));
  assert.deepEqual([only(g), g.figma, g.code], ['layer-renamed', 'patch', 'minor']);
  const wrapped = (n) => v(n, [{ name: 'Wrap', type: 'FRAME', children: [{ name: 'Label', type: 'TEXT' }] }]);
  g = C(button([wrapped('Size=sm'), wrapped('Size=md')]));
  assert.ok(rule(g, 'layer-renamed') && /Label moved/.test(rule(g, 'layer-renamed').what) && rule(g, 'layer-added') && !rule(g, 'layer-removed'));
  g = C(button([v('Size=sm', []), v('Size=md', [])]));
  assert.deepEqual([only(g), g.figma], ['layer-removed', 'major']);
  // a nested instance pointed at another variant drops its overrides; a set renamed under the same key does not
  const withIcon = (k, name) => button([v('Size=sm', ['Label', { name: 'Icon', type: 'INSTANCE', instanceOf: name, instanceOfKey: k }]), v('Size=md', ['Label'])]);
  const iconBase = { ...base, specs: { button: withIcon('k-circle', 'Icon / Shape=Circle') } };
  g = store.grade(iconBase, { ...base, specs: { button: withIcon('k-square', 'Icon / Shape=Square') } });
  assert.deepEqual([only(g), g.figma], ['nested-repointed', 'major']);
  g = store.grade(iconBase, { ...base, specs: { button: withIcon('k-circle', 'Glyph / Shape=Circle') } });
  assert.equal(rule(g, 'nested-repointed'), undefined);
  // a nested set whose own name holds " / " is resolved against the known
  // names, not cut at the first slash: `Table - Cell / Fill` renamed
  // `Table - Cell / Filled` is a set renamed, with keys or without
  const cell = (set, k) => spec.compact({ name: set, id: k || set, props: {}, variants: [v('Size=md', [])] });
  const table = (set, k) => button([v('Size=sm', ['Label', { name: 'Cell', type: 'INSTANCE', instanceOf: `${set} / Size=md`, ...(k ? { instanceOfKey: k } : {}) }]), v('Size=md', ['Label'])]);
  for (const k of ['k-cell', undefined]) {
    const side = (set) => ({ ...base, specs: { button: table(set, k), cell: cell(set, '9:9') } });
    g = store.grade(side('Table - Cell / Fill'), side('Table - Cell / Filled'));
    assert.equal(rule(g, 'nested-repointed'), undefined, `a nested set renamed is no re-pointing (${k ? 'keys' : 'no keys'})`);
    const d = store.diff(side('Table - Cell / Fill'), side('Table - Cell / Filled')).components.detail.button || [];
    assert.ok(d.some((n) => /Nested component renamed/.test(n.what) && n.before === 'Table - Cell / Fill' && n.after === 'Table - Cell / Filled'), `the rename is noted (${k ? 'keys' : 'no keys'})`);
  }
  // a size change is major for Figma (fixed layouts), a paint is minor
  g = C(button([v('Size=sm', ['Label'], { h: 44 }), v('Size=md', ['Label'])]));
  assert.deepEqual([only(g), g.figma, g.code], ['size-changed', 'major', 'minor']);
  // (a paint that moved, not one the plugin recorded for the first time, which is no change)
  const filled = (f) => ({ ...base, specs: { button: button([v('Size=sm', ['Label'], { fills: [f] }), v('Size=md', ['Label'])]) } });
  g = store.grade(filled('Colour/y'), filled('Colour/x'));
  assert.equal(only(g), 'values-changed');
  // components by id: a rename is one event, not a removal and an addition
  g = store.grade(base, { ...base, specs: { 'button-primary': button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], undefined, { name: 'Button primary' }) } });
  assert.deepEqual([only(g), g.figma], ['component-renamed', 'patch']);
  g = store.grade(base, { ...base, specs: {} }); assert.equal(only(g), 'component-removed');
  // marked deprecated (the word in its name or page) is Deprecated, not a rename
  g = store.grade(base, { ...base, specs: { 'deprecated-button': button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], undefined, { name: '[DEPRECATED] Button' }) } });
  assert.deepEqual([only(g), g.figma, g.code, g.changes[0].group], ['component-deprecated', 'minor', 'minor', 'Deprecated']);
  // a description alone is a patch; the lines print by level
  g = C(button([v('Size=sm', ['Label']), v('Size=md', ['Label'])], undefined, { description: 'A button.' }));
  assert.deepEqual([only(g), g.level], ['docs', 'patch']);
  assert.deepEqual(store.gradeLines(g), ['patch: button: its description or page changed']);
  // every rule a change can carry is in the one table
  for (const c of g.changes) assert.ok(store.GRADE_RULES[c.rule]);
});

test('pairing from evidence: renamed siblings, a recreated component, a token that only shares a value (review of 2 October 2026)', async () => {
  const { createRequire } = await import('node:module');
  const store = createRequire(import.meta.url)('./store.cjs');
  const spec = createRequire(import.meta.url)('./spec.cjs');
  const t = () => ({ collections: {}, textStyles: [], paintStyles: [], effects: [] });
  const only = (g) => g.changes.map((c) => c.rule).sort().join();

  // Project B, 1 October: five items of one component in a slot, renamed
  // together. Every one keeps its instance key, so every override survives;
  // it was graded five layer removals, a false major.
  const item = (name, kids, key = '16de1dd5f3') => ({ name, type: 'INSTANCE', instanceOf: 'Section - Item / Selected=False', instanceOfKey: key, ...(kids ? { children: kids } : {}) });
  const section = (names, kids, key) => spec.compact({ name: 'Section', id: '1:2', props: {}, variants: [{ name: 'Expanded=True', type: 'COMPONENT', w: 240, h: 200, children: [
    { name: 'Section header', type: 'INSTANCE', instanceOf: 'Section - Header / State=Rest', instanceOfKey: '6b5e10ba6f' },
    { name: 'Items slot', type: 'SLOT', children: names.map((n) => item(n, kids, key)) }] }] });
  const five = (n) => Array(5).fill(n);
  let g = store.grade({ tokens: t(), specs: { s: section(five('Sidebar (Secondary) - Section - Item')) } }, { tokens: t(), specs: { s: section(five('Item')) } });
  assert.equal(only(g), 'layer-renamed', 'five renamed siblings of one key are five renames');
  assert.deepEqual([g.figma, g.code], ['patch', 'minor']);
  // …and their own children follow them, said nowhere: their paths moved with the parent
  const kids = [{ name: 'Content', type: 'FRAME', children: [{ name: 'Label', type: 'TEXT' }] }];
  g = store.grade({ tokens: t(), specs: { s: section(five('Old item'), kids) } }, { tokens: t(), specs: { s: section(five('Item'), kids) } });
  assert.equal(only(g), 'layer-renamed');
  // counts that do not match pair nothing, and another component's instances never pair
  g = store.grade({ tokens: t(), specs: { s: section(five('Old item')) } }, { tokens: t(), specs: { s: section(Array(4).fill('Item')) } });
  assert.ok(g.changes.some((c) => c.rule === 'layer-removed'));
  g = store.grade({ tokens: t(), specs: { s: section(five('Old item')) } }, { tokens: t(), specs: { s: section(five('Item'), undefined, 'ffff') } });
  assert.ok(g.changes.some((c) => c.rule === 'layer-removed'), 'a different component in their place is a removal');

  // A component deleted and recreated under its old name has a new node id:
  // its placed instances are orphaned. The folder used to win, and graded it a layer added.
  const mk = (id) => spec.compact({ name: 'Chip', id, props: {}, variants: [{ name: 'Default', type: 'COMPONENT' }] });
  g = store.grade({ tokens: t(), specs: { chip: mk('9:1') } }, { tokens: t(), specs: { chip: mk('9:7') } });
  assert.equal(only(g), 'component-added,component-removed');
  g = store.grade({ tokens: t(), specs: { chip: mk('9:1') } }, { tokens: t(), specs: { chip: mk('9:1') } });
  assert.equal(g.level, null, 'the same id is the same component');

  // A token rename respells one segment; two names that share only a value are a removal and an addition.
  const col = (vals) => ({ ...t(), collections: { Space: { modes: ['Default'], values: { Default: vals } } } });
  g = store.grade({ tokens: col({ 'a/old': 8 }) }, { tokens: col({ 'b/new': 8 }) });
  assert.equal(only(g), 'token-added,token-removed');
  g = store.grade({ tokens: col({ 'Space/old': 8 }) }, { tokens: col({ 'Space/new': 8 }) });
  assert.equal(only(g), 'token-renamed');
  // two tokens of one value, each respelled in one segment, are two renames, not an ambiguity
  g = store.grade({ tokens: col({ 'Colour/a': 8, 'Colour/b': 8 }) }, { tokens: col({ 'Color/a': 8, 'Color/b': 8 }) });
  assert.equal(only(g), 'token-renamed'); assert.match(g.changes[0].what, /: 2 —/);

  // Deprecated is the word, not the stem.
  const named = (name) => spec.compact({ name, id: '5:5', props: {}, variants: [{ name: 'Default', type: 'COMPONENT' }] });
  g = store.grade({ tokens: t(), specs: { notice: named('Notice') } }, { tokens: t(), specs: { 'deprecation-notice': named('Deprecation notice') } });
  assert.equal(only(g), 'component-renamed');

  // A resize does not swallow a fill that moved beside it; a resize alone is one change.
  const box = (h, fill, ch) => spec.compact({ name: 'Box', id: '6:6', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', w: 80, h, ...(fill ? { fills: [fill] } : {}), children: [{ name: 'Body', type: 'FRAME', w: 80, h: ch }] }] });
  g = store.grade({ tokens: t(), specs: { box: box(40, '#fff', 30) } }, { tokens: t(), specs: { box: box(48, '#000', 38) } });
  assert.equal(only(g), 'size-changed,values-changed');
  g = store.grade({ tokens: t(), specs: { box: box(40, '#fff', 30) } }, { tokens: t(), specs: { box: box(48, '#fff', 38) } });
  assert.equal(only(g), 'size-changed', 'the heights a resize moves down the tree are the resize');

  // Each note carries the rule of its change, so a layer removed and a layer
  // added on one day are joined to their own changes, not both to the first.
  const lay = (kids) => spec.compact({ name: 'Box', id: '6:6', props: {}, variants: [{ name: 'Default', type: 'COMPONENT', children: kids }] });
  const d = store.diff({ tokens: t(), specs: { box: lay([{ name: 'Icon', type: 'INSTANCE', instanceOfKey: 'k1' }]) } },
                       { tokens: t(), specs: { box: lay([{ name: 'Badge', type: 'TEXT' }]) } });
  assert.deepEqual(d.components.detail.box.map((n) => `${n.what}|${n.rule}`), ['Layer Badge|layer-added', 'Layer Icon|layer-removed']);

  // Round 2 (R7): the group rule pairs instances by their key. Plain layers
  // have none, and two frames out and two in under one parent are a removal
  // and an addition: `[Icon, Badge]` replaced by `[Divider, Spacer]` was
  // graded a rename, a patch, and the major was lost.
  const plain = (names) => lay(names.map((name) => ({ name, type: 'FRAME' })));
  g = store.grade({ tokens: t(), specs: { box: plain(['Icon', 'Badge']) } }, { tokens: t(), specs: { box: plain(['Divider', 'Spacer']) } });
  assert.equal(only(g), 'layer-added,layer-removed', 'plain siblings are never paired as a group');
  // …while instances from a spec that predates keys still are, by their
  // variant: Project B's 21 September renames (`Table/Column` → `Table - Column`).
  const old = (set, names) => lay(names.map((name) => ({ name, type: 'INSTANCE', instanceOf: `${set} / Hug=False` })));
  g = store.grade({ tokens: t(), specs: { box: old('Table/Column', ['Column', 'Column#2']) } }, { tokens: t(), specs: { box: old('Table - Column', ['Table - Column', 'Table - Column#2']) } });
  assert.equal(only(g), 'layer-renamed', 'key-less instances of one variant renamed together are renames');

  // Round 2 (R11): a variant set collapsed to its one surviving component
  // keeps the folder and changes node id — the set's id goes, the variant's
  // stays, and the instances already point at the variant. Not a recreate:
  // Project B's `sidebar-primary-section`, 22 September 2026 (1:12446 → 1:12447).
  const set = spec.compact({ name: 'Section', id: '1:12446', props: { Expanded: ['True', 'False'] }, variants: [{ name: 'Expanded=True', type: 'COMPONENT' }, { name: 'Expanded=False', type: 'COMPONENT' }] });
  const single = spec.compact({ name: 'Section', id: '1:12447', props: {}, variants: [{ name: 'Section', type: 'COMPONENT' }] });
  g = store.grade({ tokens: t(), specs: { section: set } }, { tokens: t(), specs: { section: single } });
  assert.ok(!g.changes.some((c) => /^component-(added|removed)$/.test(c.rule)), 'a set and a single component under one folder pair by the folder');
  assert.ok(g.changes.some((c) => c.rule === 'prop-removed'), 'and the axis it lost is the removal it is');
});
