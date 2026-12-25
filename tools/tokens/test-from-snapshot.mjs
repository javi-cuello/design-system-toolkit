// The snapshot → DTCG converter, walked on a small snapshot shaped like the
// plugin's. Run: node --test tools/tokens/test-from-snapshot.mjs
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { aliasHome, figmaRgba, partHome, toDtcgSnapshot, writeDtcg, tokensOf, RESOLVER } from './from-snapshot.mjs';

const DTCG = createRequire(import.meta.url)('./dtcg.js');

import { snapshot, boundSize as b } from './fixture-snapshot.mjs';

/* Every folder the cases write into is made in this one, removed when they end. */
const TEMP = mkdtempSync(join(tmpdir(), 'from-snapshot-'));
after(() => rmSync(TEMP, { recursive: true, force: true }));

test('colours parse from the strings the snapshot carries', () => {
  assert.deepEqual(figmaRgba('#ff0000'), { r: 1, g: 0, b: 0, a: 1 });
  assert.deepEqual(figmaRgba('rgb(0 0 0 / 0.5)'), { r: 0, g: 0, b: 0, a: 0.5 });
  assert.equal(figmaRgba('Palette/Grey/12'), null);
});

test('an alias recorded by name stays a reference into the collection that defines it', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(snapshot(), dir);
  const light = JSON.parse(readFileSync(join(dir, 'semantic/light.json'), 'utf8'));
  assert.equal(light.semantic.colour.text.strong.$value, '{primitives-colour.palette.grey.12}');
  assert.equal(light.semantic.colour.text.strong.$description, 'Body text');
  assert.equal(light.semantic.state.disabled.opacity.$value, 0.5, 'opacity authored 0-100 becomes 0-1');
});

test('a string Figma scopes to font family is a fontFamily where its name says no kind, and so is the one it aliases; a weight is never taken from a scope', () => {
  const t = {
    collections: {
      Theme: { modes: ['Base'], values: { Base: { 'Static/Font/Brand': 'Roboto' } }, scopes: { 'Static/Font/Brand': [] } },
      Scale: { modes: ['Base'], values: { Base: { 'Display/Font': 'Roboto', 'Display/Label': 'x' } }, alias: { Base: { 'Display/Font': 'Static/Font/Brand' } }, scopes: { 'Display/Font': ['FONT_FAMILY'], 'Display/Label': ['TEXT_CONTENT'] } },
      Weight: { modes: ['Base'], values: { Base: { 'Emphasis': 'Bold Italic', 'Strong': 'Bold Italic' } }, alias: { Base: { Strong: 'Emphasis' } }, scopes: { Strong: ['FONT_WEIGHT'], Emphasis: [] } },
    },
  };
  const vars = Object.fromEntries(toDtcgSnapshot(t).collections.flatMap((c) => c.variables).map((v) => [v.name, v.font]));
  assert.deepEqual(vars, { 'Static/Font/Brand': 'fontFamily', 'Display/Font': 'fontFamily', 'Display/Label': undefined, Emphasis: undefined, Strong: undefined }, 'a weight is not taken from a scope');
  // the name decides first, and a family never references what its name types otherwise: Display/Font, scoped a family,
  // aliases Brand/weight, a weight by name the build skips ("Bold Italic"), so it is no family and the build writes
  const named = { collections: { A: { modes: ['Base'], values: { Base: { 'Brand/weight': 'Bold Italic', 'Display/Font': 'Bold Italic' } }, alias: { Base: { 'Display/Font': 'Brand/weight' } }, scopes: { 'Brand/weight': ['FONT_FAMILY'], 'Display/Font': ['FONT_FAMILY'] } } } };
  assert.equal(toDtcgSnapshot(named).collections[0].variables.find((v) => v.name === 'Display/Font').font, undefined);
  const nd = mkdtempSync(join(TEMP, 'dtcg-')); writeDtcg(named, nd);
  // nor one whose name is also a group: typed, Brand/Font would take the path Brand/Font/Family needs
  const grouped = { collections: { T: { modes: ['Base'], values: { Base: { 'Brand/Font': 'Roboto', 'Brand/Font/Family': 'Inter', 'Body/Family': 'Inter' } }, alias: { Base: { 'Body/Family': 'Brand/Font/Family' } }, scopes: { 'Brand/Font': ['FONT_FAMILY'] } } } };
  writeDtcg(grouped, mkdtempSync(join(TEMP, 'dtcg-')));
  // and a string a text style binds as its family is a family, whatever its name and scope
  const bound = { collections: { Type: { modes: ['Base'], values: { Base: { 'Body/Font family': 'Plex' } }, alias: {}, scopes: { 'Body/Font family': ['ALL_SCOPES'] } } },
    textStyles: [{ name: 'Body', family: 'Plex', weight: 'Regular', size: 14, lineHeight: 1.5, bound: { fontFamily: { collection: 'Type', name: 'Body/Font family' } } }] };
  assert.equal(toDtcgSnapshot(bound).collections[0].variables[0].font, 'fontFamily');
  writeDtcg(bound, mkdtempSync(join(TEMP, 'dtcg-')));
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(t, dir); // and the build writes: no reference left to a string it skips
});

test('a numeric weight is a fontWeight by scope, by name, by binding or along an alias; a length never is', () => {
  const V = { 'Heavy': 700, 'font/Body M/Font weight': 400, 'Strong': 700, 'Base/653': 653, 'Display/Font weight': 653, 'Body/W': 500,
    'Stroke/Weight/thin': 1, 'Line weight': 200, 'Number/400': 400, 'Quiet/Font weight': 400, 'Panel/width': 400, 'Odd/Font weight': 0 };
  const t = { collections: { T: { modes: ['V'], values: { V }, alias: { V: { Strong: 'Heavy', 'Display/Font weight': 'Base/653', 'Quiet/Font weight': 'Number/400', 'Panel/width': 'Number/400' } },
    scopes: { Heavy: ['FONT_WEIGHT'], 'font/Body M/Font weight': ['TEXT_CONTENT'], Strong: ['ALL_SCOPES'], 'Body/W': ['ALL_SCOPES'], 'Stroke/Weight/thin': ['STROKE_FLOAT'], 'Panel/width': ['WIDTH_HEIGHT'] } } },
    textStyles: [{ name: 'Body', family: 'Inter', weight: 'Medium', size: 14, lineHeight: 1.5, bound: { fontWeight: { collection: 'T', name: 'Body/W' } } }] };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(t, dir);
  const at = (n) => DTCG.pathFor('T', n).reduce((o, k) => o[k], JSON.parse(readFileSync(join(dir, 't', readdirSync(join(dir, 't'))[0]), 'utf8')));
  const got = (n) => [at(n).$type, at(n).$value];
  assert.deepEqual(got('Heavy'), ['fontWeight', 700], 'scoped');
  assert.deepEqual(got('font/Body M/Font weight'), ['fontWeight', 400], 'named only, scoped to text content');
  assert.deepEqual(got('Strong'), ['fontWeight', '{t.heavy}'], 'an alias to a weight');
  assert.deepEqual([got('Display/Font weight')[0], ...got('Base/653')], ['fontWeight', 'fontWeight', 653], 'the target of a weight');
  assert.deepEqual(got('Body/W'), ['fontWeight', 500], 'bound by a text style');
  const style = JSON.parse(readFileSync(join(dir, 'text-style/value.json'), 'utf8'))['text-style'].body;
  assert.equal(style.$value.fontWeight, `{${DTCG.pathFor('T', 'Body/W').join('.')}}`, 'the style references the number');
  for (const n of ['Stroke/Weight/thin', 'Line weight', 'Odd/Font weight']) assert.equal(at(n).$type, 'dimension', `${n} stays a length`);
  for (const n of ['Number/400', 'Quiet/Font weight', 'Panel/width']) assert.equal(at(n).$type, 'dimension', `${n}: a number a length shares stays one, and so does what aliases it`);
});

test('a weight keeps shared numbers lengths, and a style bound to one takes the number', () => {
  const type = (V, alias = {}, scopes = {}, bound = null, effects = []) => {
    const r = toDtcgSnapshot({ collections: { T: { modes: ['V'], values: { V }, alias: { V: alias }, scopes } }, effects,
      textStyles: bound ? [{ name: 'Body', family: 'Inter', weight: 'Medium', size: 100, lineHeight: 1.5, bound }] : [] });
    return { of: Object.fromEntries(r.collections[0].variables.map((v) => [v.name, DTCG.classify(v)])), style: r.textStyles[0]?.bound.fontWeight };
  };
  const b = (name) => ({ collection: 'T', name });
  let r = type({ 'Panel/width': 500, 'Number/500': 500 }, { 'Panel/width': 'Number/500' }, {}, { fontWeight: b('Number/500') });
  assert.deepEqual(r, { of: { 'Panel/width': 'dimension', 'Number/500': 'dimension' }, style: null }, 'a binding does not pass up to what else aliases the number; the style takes its own 500');
  r = type({ 'Thin/Font weight': 100, 'Scale/100': 100 }, { 'Thin/Font weight': 'Scale/100' }, {}, { fontSize: b('Scale/100') });
  assert.equal(r.of['Scale/100'], 'dimension', 'a number bound as a font size is a length');
  r = type({ 'Thin/Font weight': 100, 'Scale/100': 100 }, { 'Thin/Font weight': 'Scale/100' }, {}, null, [{ name: 'Lift', layers: [{ bound: { y: b('Scale/100') } }] }]);
  assert.equal(r.of['Scale/100'], 'dimension', "a number bound as a shadow's offset is a length");
  r = type({ 'Button/W': 700, 'Body/W': 700, 'Font weight/Bold': 700 }, { 'Button/W': 'Body/W', 'Body/W': 'Font weight/Bold' }, {}, { fontWeight: b('Body/W') });
  assert.deepEqual([...new Set(Object.values(r.of))], ['fontWeight'], 'a bound number that aliases a named weight passes it up');
  for (const field of ['lineHeight', 'letterSpacing']) {
    r = type({ 'Thin/Font weight': 100, 'Scale/100': 100 }, { 'Thin/Font weight': 'Scale/100' }, {}, { [field]: b('Scale/100') });
    assert.equal(r.of['Scale/100'], 'dimension', `a number bound as ${field} is a length`);
  }
  r = type({ 'Body/W': 450.5 }, {}, { 'Body/W': ['FONT_WEIGHT'] }, { fontWeight: b('Body/W') });
  assert.deepEqual(r, { of: { 'Body/W': 'dimension' }, style: null }, 'a style never references a length as its weight');
  r = type({ Outer: 400, Mid: 400, bodyFontWeight: 400, 'Opacity/Font weight': 40, Styled: 600 }, { Outer: 'Mid', Mid: 'bodyFontWeight' }, { Styled: ['FONT_WEIGHT', 'FONT_STYLE'] });
  assert.deepEqual(r.of, { Outer: 'fontWeight', Mid: 'fontWeight', bodyFontWeight: 'fontWeight', 'Opacity/Font weight': 'number', Styled: 'fontWeight' });
  r = type({ Width: 400, Number: 400, 'Font weight': 400, Outer: 400 }, { Width: 'Number', 'Font weight': 'Number', Outer: 'Font weight' }, { Width: ['WIDTH_HEIGHT'] });
  assert.deepEqual([...new Set(Object.values(r.of))], ['dimension'], 'a chain undone is undone to its end');
});

test('a text style binds to the variables the snapshot records', () => {
  const t = toDtcgSnapshot(snapshot()).textStyles[0];
  assert.deepEqual(t.bound.fontSize, { collection: 'Responsive type', name: 'Heading/lg/size' });
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(snapshot(), dir);
  const ts = JSON.parse(readFileSync(join(dir, 'text-style/value.json'), 'utf8'));
  assert.equal(ts['text-style'].heading.lg.$value.fontSize, '{responsive-type.heading.lg.size}');
});

test('a text style with no line height stored goes on as AUTO, never NaN or 0', () => {
  for (const lineHeight of [undefined, null]) {
    const snap = snapshot(); snap.textStyles[0].lineHeight = lineHeight;
    assert.deepEqual(toDtcgSnapshot(snap).textStyles[0].lineHeight, { unit: 'AUTO' });
  }
  assert.deepEqual(toDtcgSnapshot(snapshot()).textStyles[0].lineHeight, { unit: 'PERCENT', value: 110 });
});

test('a line height authored in pixels is written as a ratio a browser lays out at those pixels, never under them', () => {
  // Chrome cuts a line height down to 1/64 px: 18px on 14px stored at four places, 1.2857, laid out 17.984375 a line,
  // and a box two such lines hug came out 67.97 against Figma's 68
  const snap = snapshot(); Object.assign(snap.textStyles[0], { size: 14, lineHeight: 1.2857, authored: { lineHeight: { unit: 'PIXELS', value: 18 } } });
  const style = toDtcgSnapshot(snap).textStyles[0];
  assert.deepEqual(style.lineHeight, { unit: 'PIXELS', value: 18 });
  const r = DTCG.typographyToken({ ...style, bound: {} }).token.$value.lineHeight;
  assert.ok(r * 14 >= 18 && r * 14 - 18 < 1 / 64, String(r));
  assert.equal(r, 1.285715);
  // a ratio four places hold is written as before, and a percentage as the designer typed it
  assert.equal(DTCG.lineRatio({ unit: 'PIXELS', value: 24 }, 16), 1.5);
  assert.equal(DTCG.lineRatio({ unit: 'PERCENT', value: 128.57 }, 14), 1.2857);
});

test('effects keep inset layers, gradients keep bound stops and the angle', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(snapshot(), dir);
  const fx = JSON.parse(readFileSync(join(dir, 'effect-style/value.json'), 'utf8'));
  assert.equal(fx['effect-style'].elevation.raised.$value.inset, true);
  const paint = JSON.parse(readFileSync(join(dir, 'color-style/value.json'), 'utf8'));
  const g = paint['color-style'].background.screen;
  assert.equal(g.$value[0].color, '{primitives-colour.palette.grey.12}');
  assert.equal(Object.values(g.$extensions)[0].angle, 180);
});

test('typography holds the spec\'s five members; paragraph and list spacing ride in $extensions beside the tracking fraction', () => {
  const s = snapshot();
  s.textStyles[0].letterSpacing = -0.02; // the snapshot stores tracking as a share of the size
  s.textStyles[0].paragraphSpacing = 12;
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(s, dir);
  const t = JSON.parse(readFileSync(join(dir, 'text-style/value.json'), 'utf8'))['text-style'].heading.lg;
  assert.deepEqual(Object.keys(t.$value).sort(), ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight']);
  assert.deepEqual(t.$extensions[DTCG.VENDOR], { letterSpacingEm: -0.02, paragraphSpacing: { value: 12, unit: 'px' }, listSpacing: { value: 0, unit: 'px' } });
});

test('the export writes a DTCG 2025.10 resolver: one set, one modifier per mode axis, relative references', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(snapshot(), dir);
  const r = JSON.parse(readFileSync(join(dir, RESOLVER), 'utf8'));
  assert.equal(r.version, '2025.10');
  assert.deepEqual(Object.keys(r.modifiers), ['primitives-colour+semantic', 'responsive-type']);
  assert.deepEqual(r.modifiers['responsive-type'], { description: 'The Figma modes of Responsive type.', contexts: { desktop: [{ $ref: 'responsive-type/desktop.json' }], mobile: [{ $ref: 'responsive-type/mobile.json' }] }, default: 'desktop' });
  for (const { $ref } of [...r.sets.base.sources, ...Object.values(r.modifiers).flatMap((m) => Object.values(m.contexts).flat())])
    assert.ok(readdirSync(join(dir, $ref.split('/')[0])).includes($ref.split('/')[1]), `${$ref} is a file the export wrote`);
});

test('a resolver someone else wrote is not this export\'s: the folder is refused, nothing deleted', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeFileSync(join(dir, RESOLVER), JSON.stringify({ version: '2025.10', resolutionOrder: [] }));
  mkdirSync(join(dir, 'theirs'));
  writeFileSync(join(dir, 'theirs/value.json'), '{}');
  assert.throws(() => writeDtcg(snapshot(), dir), /not a token export/);
  assert.ok(readdirSync(dir).includes('theirs'));
});

test('the design in $extensions (tracking fraction, paragraph and list spacing) survives noExtensions, under the vendor key given', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(snapshot(), dir, { noExtensions: true, vendor: 'com.example' });
  const t = JSON.parse(readFileSync(join(dir, 'text-style/value.json'), 'utf8'))['text-style'].heading.lg;
  assert.deepEqual(t.$extensions, { 'com.example': { letterSpacingEm: 0, paragraphSpacing: { value: 0, unit: 'px' }, listSpacing: { value: 0, unit: 'px' } } });
});

test('a folder an older export wrote, marked by manifest.json, is taken over and the manifest removed', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeFileSync(join(dir, 'manifest.json'), '{"builds":[]}');
  writeFileSync(join(dir, 'README.md'), 'kept');
  writeDtcg(snapshot(), dir);
  const names = readdirSync(dir);
  assert.ok(names.includes(RESOLVER) && !names.includes('manifest.json') && names.includes('README.md'), names.join(', '));
});

test('an alias to a same-named variable points at the other collection, never itself', () => {
  const s = snapshot();
  // Semantic listed first, so a first-definer lookup would have sent the alias home to itself.
  s.collections = {
    Brand: { modes: ['Light'], values: { Light: { 'Palette/Grey/12': '#161616' } }, alias: { Light: { 'Palette/Grey/12': 'Palette/Grey/12' } } },
    ...s.collections,
  };
  const v = toDtcgSnapshot(s).collections.find((c) => c.name === 'Brand').variables[0];
  assert.deepEqual(v.values.Light.alias, { collection: 'Primitives - Colour', name: 'Palette/Grey/12' });
});

test('a collection holding only what DTCG cannot type adds no files and no modifier', () => {
  const s = snapshot();
  s.collections['Collection 1'] = { modes: ['Expanded', 'Collapsed'], values: { Expanded: { 'Sidebar variant': true }, Collapsed: { 'Sidebar variant': false } }, alias: {} };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  const built = writeDtcg(s, dir);
  assert.ok(!readdirSync(dir).includes('collection-1'), readdirSync(dir).join(', '));
  assert.ok(!Object.keys(JSON.parse(readFileSync(join(dir, RESOLVER), 'utf8')).modifiers).some((m) => m.includes('collection-1')));
  assert.equal(built.resolutions.length, 4, 'light/dark × desktop/mobile, not doubled');
});

test('two collections whose names slug alike are refused, nothing written', () => {
  const s = snapshot();
  s.collections.semantic = { modes: ['Light', 'Dark'], values: { Light: { 'A/b': '#000000' }, Dark: { 'A/b': '#ffffff' } }, alias: {} };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  assert.throws(() => writeDtcg(s, dir), /"Semantic" and "semantic" both become semantic\//);
  assert.deepEqual(readdirSync(dir), []);
  // modes that differ still share the folder and the token paths
  const t = snapshot();
  t.collections['Text style'] = { modes: ['Light', 'Dark'], values: { Light: { 'Heading/lg': '#000000' }, Dark: { 'Heading/lg': '#ffffff' } }, alias: {} };
  assert.throws(() => writeDtcg(t, dir), /"Text style" and "text-style" both become text-style\//);
  assert.deepEqual(readdirSync(dir), []);
});

test('two modes whose names slug alike are refused, nothing written', () => {
  const s = snapshot();
  s.collections.Brand = { modes: ['Light', 'light'], values: { Light: { 'A/b': '#000000' }, light: { 'A/b': '#ffffff' } }, alias: {} };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  assert.throws(() => writeDtcg(s, dir), /modes "Light" and "light" both become brand\/light\.json/);
  assert.deepEqual(readdirSync(dir), []);
});

test('an export refuses to clear a non-empty folder it did not write', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeFileSync(join(dir, 'notes.txt'), 'mine');
  assert.throws(() => writeDtcg(snapshot(), dir), /not a token export/);
  assert.equal(readFileSync(join(dir, 'notes.txt'), 'utf8'), 'mine');
  const ours = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(snapshot(), ours);
  writeDtcg(snapshot(), ours); // its own resolver: replaced, no throw
});

test('a text style takes the bindings the snapshot records, over the naming convention, and drops a foreign one', () => {
  const s = snapshot();
  // bound to variables that break the <style>/<field> convention, and one from another library
  s.collections['Responsive type'].values.Desktop['Type/Display/size'] = 48;
  s.collections['Responsive type'].values.Mobile['Type/Display/size'] = 32;
  s.textStyles[0].bound = {
    fontSize: { collection: 'Responsive type', name: 'Type/Display/size' },
    fontFamily: { collection: 'Brand library', name: 'Font/Display' },
  };
  const t = toDtcgSnapshot(s).textStyles[0];
  assert.deepEqual(t.bound.fontSize, { collection: 'Responsive type', name: 'Type/Display/size' }, 'the recorded binding, not the convention');
  assert.equal(t.bound.fontFamily, null, 'a variable this snapshot does not hold stays the literal family');
  assert.equal(t.bound.fontWeight, null, 'a snapshot that records bindings is not second-guessed by the convention');
});

test('a shadow layer keeps the variables its fields are bound to, and a foreign one keeps its literal', () => {
  const s = snapshot();
  s.collections.Semantic.values.Light['Colour/Shadow/soft'] = 'rgb(0 0 0 / 0.1)';
  s.collections.Semantic.values.Dark['Colour/Shadow/soft'] = 'rgb(0 0 0 / 0.3)';
  s.effects[0].layers[0].bound = { color: { collection: 'Semantic', name: 'Colour/Shadow/soft' }, blur: { collection: 'Elsewhere', name: 'Blur/8' } };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(s, dir);
  const fx = JSON.parse(readFileSync(join(dir, 'effect-style/value.json'), 'utf8'))['effect-style'].elevation.raised.$value;
  assert.equal(fx.color, '{semantic.colour.shadow.soft}');
  assert.deepEqual(fx.blur, { value: 0, unit: 'px' }, 'a variable this snapshot does not hold stays the literal');
});

test('a refresh replaces only what the export owns: a README and dist/ stay, a vanished collection goes', async () => {
  const { mkdirSync, existsSync } = await import('node:fs');
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(snapshot(), dir);
  writeFileSync(join(dir, 'README.md'), '# kept\n');
  mkdirSync(join(dir, 'dist/ts'), { recursive: true });
  writeFileSync(join(dir, 'dist/ts/index.ts'), 'export {};\n');
  mkdirSync(join(dir, 'gone'));
  writeFileSync(join(dir, 'gone/value.json'), '{}\n');
  writeDtcg(snapshot(), dir);
  assert.ok(existsSync(join(dir, 'README.md')) && existsSync(join(dir, 'dist/ts/index.ts')), 'what the export did not write stays');
  assert.ok(!existsSync(join(dir, 'gone')), 'a collection the snapshot no longer has is removed');
  assert.ok(existsSync(join(dir, 'semantic/light.json')));
});

test('a variable the snapshot records as hidden from publishing stays marked hidden', () => {
  const s = snapshot();
  s.collections['Primitives - Colour'].hidden = ['Palette/Grey/12'];
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(s, dir);
  const t = JSON.parse(readFileSync(join(dir, 'primitives-colour/light.json'), 'utf8'))['primitives-colour'].palette.grey['12'];
  assert.equal(t.$extensions['com.figma.variables'].hiddenFromPublishing, true);
  const sem = JSON.parse(readFileSync(join(dir, 'semantic/light.json'), 'utf8')).semantic.colour.text.strong;
  assert.equal(sem.$extensions['com.figma.variables'].hiddenFromPublishing, false);
});

test('a snapshot without text-style bindings is refused, never guessed at', () => {
  const s = snapshot();
  delete s.textStyles[0].bound;
  assert.throws(() => toDtcgSnapshot(s), /predates plugin 0\.24\.0.*Heading\/lg.*take a new snapshot/);
});

test('a file the plugin downloaded reads as its tokens, a stored tokens.json as itself', () => {
  const tokens = { _meta: { file: 'Library' }, collections: {} };
  assert.equal(tokensOf({ kind: 'library', tokens, components: [] }), tokens);
  assert.equal(tokensOf(tokens), tokens);
});

test('a reference that resolves only in another resolution is refused, nothing written', () => {
  const s = snapshot();
  // The primitive exists in Light only; a single-mode collection aliasing it
  // sits in every build, so the dark builds cannot resolve it. Across all files
  // together it resolves, which is what verify-ts sees.
  s.collections['Primitives - Colour'].values.Light['Palette/Accent/9'] = '#0055ff';
  s.collections.Brand = { modes: ['Value'], values: { Value: { 'Accent/base': '#0055ff' } }, alias: { Value: { 'Accent/base': 'Palette/Accent/9' } } };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  // (one resolution it fails in is named per reference: the list of every one is the product of the modes)
  assert.throws(() => writeDtcg(s, dir), /1 reference\(s\) do not resolve inside their resolution, nothing written: dark-desktop: \{primitives-colour\.palette\.accent\.9\}/);
  assert.deepEqual(readdirSync(dir), [], 'a refused export writes nothing');
});

test("another library's variable a local one names at the same values is that one: left out, said, and an alias to it lands on the local one", () => {
  const t = { collections: {
    Theme: { modes: ['Value'], values: { Value: { Transparent: '#00000000', Ink: '#000000' } }, alias: {} },
    Colors: { modes: ['Value'], values: { Value: { Transparent: '#00000000', 'Gray/100': '#111111', Shade: '#00000000' } }, alias: { Value: { Shade: 'Transparent' } }, remote: true },
  } };
  const snap = toDtcgSnapshot(t), cols = Object.fromEntries(snap.collections.map((c) => [c.name, c.variables]));
  assert.deepEqual(cols.Colors.map((v) => v.name), ['Gray/100', 'Shade']);
  assert.deepEqual(cols.Colors[1].values.Value, { alias: { collection: 'Theme', name: 'Transparent' } });
  assert.deepEqual(snap.deduped, [{ name: 'Colors/Transparent', collection: 'Colors', variable: 'Transparent', holder: 'Theme', holderName: 'Transparent', reason: "a copy of Theme's, the same in every mode" }]);
  // one at other values, or in other modes, is a token of its own, which the build writes with its collection; an alias
  // in its library lands on it, never on this file's
  for (const theme of [{ modes: ['Value'], values: { Value: { Transparent: '#ffffff00' } } }, { modes: ['Light', 'Dark'], values: { Light: { Transparent: '#00000000' }, Dark: { Transparent: '#00000000' } } }]) {
    const own = toDtcgSnapshot({ collections: { ...t.collections, Theme: { ...theme, alias: {} } } });
    const v = Object.fromEntries(own.collections.map((c) => [c.name, c.variables]));
    assert.deepEqual(v.Colors.map((x) => x.name), ['Transparent', 'Gray/100', 'Shade']);
    assert.deepEqual(v.Colors[2].values.Value, { alias: { collection: 'Colors', name: 'Transparent' } });
    assert.deepEqual(own.deduped, []);
  }
  // modes compared as the build names them, its file per mode (dtcg.js fileName: a collection's one mode `value`, else
  // the mode's slug), as sharedNames compares two collections' files: a one-mode `Mode 1` and another library's `Value`
  // mode are one, so the build writes them as one property (S2 F20, ⚠️ Space025 and Space025, one --space025)
  const modeNames = { collections: { Base: { modes: ['Mode 1'], values: { 'Mode 1': { Space025: 2 } }, alias: {}, remote: true }, Old: { modes: ['Mode 1', 'Value'], values: { 'Mode 1': { Other: 1 }, Value: { '⚠️ Space025': 2 } }, alias: {}, remote: true } } };
  assert.deepEqual(toDtcgSnapshot(modeNames).deduped.map((d) => [d.name, d.holder, d.holderName]), [['Old/⚠️ Space025', 'Base', 'Space025']]);
  // (a mode by its slug: `Light` and `light` are one file)
  const cased = { collections: { A: { modes: ['Light', 'Dark'], values: { Light: { X: 1 }, Dark: { X: 2 } }, alias: {} }, B: { modes: ['light', 'dark'], values: { light: { X: 1 }, dark: { X: 2 } }, alias: {}, remote: true } } };
  assert.deepEqual(toDtcgSnapshot(cased).deduped.map((d) => d.name), ['B/X']);
  // and between two other libraries' collections (an old copy of a foundations library beside its new one), the first holds it
  const two = { collections: { Old: { modes: ['V'], values: { V: { Space0: 0, Space1: 1 } }, alias: {}, remote: true }, New: { modes: ['V'], values: { V: { Space0: 0, Space2: 2 } }, alias: {}, remote: true } } };
  assert.deepEqual(toDtcgSnapshot(two).collections.map((c) => c.variables.map((v) => v.name)), [['Space0', 'Space1'], ['Space2']]);
  // two of one property in one collection at other values are never one dropped: both go on, and the build refuses
  // them (rule 52, test-check); at the same values in the same modes they are one token, as two collections' are: the
  // first written, the other left out and said with it
  const css = { collections: { Lib: { modes: ['V', 'W'], values: { V: { 'logo/text': 1, 'logo - text': 2, '🌮 Weight/Bold': 700, 'Weight/Bold': 700 }, W: { 'logo/text': 1, 'logo - text': 2, '🌮 Weight/Bold': 600, 'Weight/Bold': 600 } }, alias: {}, remote: true } } };
  assert.deepEqual(toDtcgSnapshot(css).collections[0].variables.map((v) => v.name), ['logo/text', 'logo - text', '🌮 Weight/Bold']);
  assert.deepEqual(toDtcgSnapshot(css).deduped.map((d) => [d.name, d.reason]), [['Lib/Weight/Bold', 'one token with 🌮 Weight/Bold in Lib, the same in every mode']]);
  const dir = mkdtempSync(join(TEMP, 'one-col-'));
  assert.deepEqual(toDtcgSnapshot(css).clashes.map((x) => x.property), ['--logo-text']);
  assert.throws(() => writeDtcg(css, dir), /"logo\/text" and "logo - text" \(variables in Lib\) both become --logo-text: rename one in Figma \(code-standard rule 52\)$/);
  assert.deepEqual(readdirSync(dir), [], 'nothing written');
  // (equal in one mode, other in another: not one token; aliases compared by the property they name)
  const pair = (w, alias = {}) => ({ collections: { Base: { modes: ['V'], values: { V: { 'Font Weight/Bold': 700, '🌮 Font Weight/Bold': 700 } }, alias: {} }, Lib: { modes: ['V', 'W'], values: { V: { 'Weight/Bold': 700, '🌮 Weight/Bold': 700 }, W: { 'Weight/Bold': 600, '🌮 Weight/Bold': w } }, alias, remote: true } } });
  assert.ok(toDtcgSnapshot(pair(500)).clashes.some((x) => x.property === '--weight-bold'));
  assert.ok(!toDtcgSnapshot(pair(600, { V: { 'Weight/Bold': 'Font Weight/Bold', '🌮 Weight/Bold': '🌮 Font Weight/Bold' } })).clashes.some((x) => x.property === '--weight-bold'));
  // with a third collection holding the property, a pair in another library's collection at other values is still
  // refused, never one left out as the third's copy and the other written
  const third = { collections: { Theme: { modes: ['V'], values: { V: { 'Weight/Bold': 700 } }, alias: {} }, Lib: { modes: ['V'], values: { V: { '🌮 Weight/Bold': 700, 'Weight/Bold': 600 } }, alias: {}, remote: true } } };
  assert.deepEqual(toDtcgSnapshot(third).clashes, [{ collection: 'Lib', names: ['🌮 Weight/Bold', 'Weight/Bold'], property: '--weight-bold' }]);
  assert.throws(() => writeDtcg(third, mkdtempSync(join(TEMP, 'third-'))), /"🌮 Weight\/Bold" and "Weight\/Bold" \(variables in Lib\) both become --weight-bold/);
  // …but a pair both exact copies of the property's holder writes nothing of theirs: nothing refused, both said
  const copies = { collections: { Theme: { modes: ['V'], values: { V: { 'Weight/Bold': 700 } }, alias: {} }, Lib: { modes: ['V'], values: { V: { '🌮 Weight/Bold': 700, 'Weight/Bold': 700 } }, alias: {}, remote: true } } };
  assert.deepEqual(toDtcgSnapshot(copies).clashes, []);
  assert.deepEqual(toDtcgSnapshot(copies).deduped.map((d) => d.name), ['Lib/🌮 Weight/Bold', 'Lib/Weight/Bold']);
  assert.doesNotThrow(() => writeDtcg(copies, mkdtempSync(join(TEMP, 'copies-'))));
  // across collections, an alias is compared as the property it names: one to `🌮 Font Weight/Bold` and one to `Font
  // Weight/Bold` are the same value
  const al = { collections: {
    Type: { modes: ['V'], values: { V: { 'Font Weight/Bold': 700, Strong: 700 } }, alias: { V: { Strong: 'Font Weight/Bold' } } },
    Lib: { modes: ['V'], values: { V: { '🌮 Font Weight/Bold': 700, Strong: 700 } }, alias: { V: { Strong: '🌮 Font Weight/Bold' } }, remote: true },
  } };
  assert.deepEqual(toDtcgSnapshot(al).deduped.map((d) => d.name), ['Lib/🌮 Font Weight/Bold', 'Lib/Strong']);
  // a reference to one left out goes to the one holding its name, an alias and a text style's binding alike
  const ref = { collections: {
    Type: { modes: ['V'], values: { V: { 'Font Weight/Bold': 700, 'Font/Sans': 'Inter' } }, alias: {} },
    Lib: { modes: ['V'], values: { V: { '🌮 Font Weight/Bold': 700, '🌮 Font/Sans': 'Inter', Strong: 700 } }, alias: { V: { Strong: '🌮 Font Weight/Bold' } }, remote: true },
  }, textStyles: [{ name: 'Body', fontFamily: 'Inter', fontWeight: 700, fontSize: 16, bound: { fontFamily: { collection: 'Lib', name: '🌮 Font/Sans' }, fontWeight: { collection: 'Lib', name: '🌮 Font Weight/Bold' } } }] };
  const r = toDtcgSnapshot(ref);
  assert.deepEqual(r.collections[1].variables.find((v) => v.name === 'Strong').values.V, { alias: { collection: 'Type', name: 'Font Weight/Bold' } });
  assert.deepEqual(r.textStyles[0].bound.fontWeight, { collection: 'Type', name: 'Font Weight/Bold' });
  assert.equal(r.collections[0].variables.find((v) => v.name === 'Font/Sans').font, 'fontFamily', 'the binding marks the holder a family');
  // a paint style bound to a numbered remote collection's variable, or to one left out, names its home
  const paint = { collections: {
    Color: { modes: ['V'], values: { V: { ink: '#000000' } }, alias: {} },
    '🌮 Color': { modes: ['V'], values: { V: { brand: '#0000ff', '🌮 ink': '#000000' } }, alias: {}, remote: true },
  }, paintStyles: [{ name: 'Brand', paints: [{ type: 'SOLID', color: 'brand' }] }, { name: 'Ink', paints: [{ type: 'SOLID', color: '🌮 ink' }] }] };
  const ps = toDtcgSnapshot(paint).paintStyles;
  assert.deepEqual([ps[0].paints[0].bound.color, ps[1].paints[0].bound.color], [{ collection: 'color-2', name: 'brand' }, { collection: 'Color', name: 'ink' }]);
  // and a text style bound to the shadowed one binds the local one, marked a family there
  const typed = { collections: { Local: { modes: ['M'], values: { M: { 'Body/Font': 'Inter' } }, alias: {} }, Lib: { modes: ['M'], values: { M: { 'Body/Font': 'Inter' } }, alias: {}, remote: true } },
    textStyles: [{ name: 'Body', family: 'Inter', weight: 'Regular', size: 14, lineHeight: 1.5, bound: { fontFamily: { collection: 'Lib', name: 'Body/Font' } } }] };
  assert.equal(toDtcgSnapshot(typed).collections.find((c) => c.name === 'Local').variables[0].font, 'fontFamily');
  writeDtcg(typed, mkdtempSync(join(TEMP, 'dtcg-')));
});

test("another library's collection that slugs like one already taken is numbered, for the build and the mode axes alike", async () => {
  const MODES = createRequire(import.meta.url)('./modes.cjs');
  const t = { collections: {
    Spacing: { modes: ['Mode 1'], values: { 'Mode 1': { '-025': -2 } }, alias: {} },
    '🌮 Spacing': { modes: ['Mode 1'], values: { 'Mode 1': { 'space/025': 2 } }, alias: {}, remote: true },
    Ref: { modes: ['Mode 1'], values: { 'Mode 1': { gap: 2 } }, alias: { 'Mode 1': { gap: 'space/025' } }, remote: true },
    Color: { modes: ['Light', 'Dark'], values: { Light: { ink: '#000000' }, Dark: { ink: '#ffffff' } }, alias: {}, remote: true },
    '🌮 Color': { modes: ['Light', 'Dark'], values: { Light: { paper: '#ffffff' }, Dark: { paper: '#000000' } }, alias: {}, remote: true },
  } };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(t, dir);
  const two = JSON.parse(readFileSync(join(dir, 'spacing-2/value.json'), 'utf8'))['spacing-2'].space['025'];
  assert.equal(two.$value.value, 2);
  assert.equal(two.$extensions['com.figma.variables'].collection, '🌮 Spacing', 'the Figma name stays in the extensions');
  assert.equal(JSON.parse(readFileSync(join(dir, 'ref/value.json'), 'utf8')).ref.gap.$value, '{spacing-2.space.025}');
  const axis = MODES.axesOfTokens(t).find((a) => a.kind === 'theme');
  assert.deepEqual([axis.members, MODES.modeOf([axis], '🌮 Color', 'Dark')], [['color', 'color-2'], { key: 'theme', value: 'dark' }]);
  // two local ones are still refused
  assert.throws(() => writeDtcg({ collections: { Spacing: t.collections.Spacing, '🌮 Spacing': { ...t.collections['🌮 Spacing'], remote: false } } }, mkdtempSync(join(TEMP, 'dtcg-'))), /both become spacing\//);
});

test('a name that is a token and a group is a group with its own token, $root, and a reference to it says so', () => {
  const t = { collections: { Color: { modes: ['Light'], values: { Light: { 'text/warning': '#ff0000', 'text/warning/inverse': '#00ff00', 'icon/warning': '#ff0000' } }, alias: { Light: { 'icon/warning': 'text/warning' } } } } };
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(t, dir);
  const c = JSON.parse(readFileSync(join(dir, 'color/value.json'), 'utf8')).color;
  assert.ok(c.text.warning.$root.$value && c.text.warning.inverse.$value);
  assert.equal(c.icon.warning.$value, '{color.text.warning.$root}');
  // a text style that is also a group keeps its paragraph and list spacing
  const ts = { collections: {}, textStyles: [
    { name: 'Heading', fontFamily: 'Inter', fontWeight: 600, fontSize: 20, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, paragraphSpacing: 12, bound: {} },
    { name: 'Heading/Large', fontFamily: 'Inter', fontWeight: 600, fontSize: 28, lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PIXELS', value: 0 }, bound: {} }] };
  const d3 = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(ts, d3);
  const tsf = readdirSync(d3, { recursive: true }).find((f) => /text-style.*\.json$/.test(f));
  const h = JSON.parse(readFileSync(join(d3, tsf), 'utf8'))['text-style'].heading.$root;
  assert.equal(Object.values(h.$extensions).find((e) => e.paragraphSpacing).paragraphSpacing.value, 12);
  // a group in one mode's file and a plain token in another's (the child skipped in Dark) is one shape in both
  const m = { collections: { Type: { modes: ['Light', 'Dark'], values: { Light: { w: '#000000', 'w/x': '#111111' }, Dark: { w: '#ffffff' } }, alias: {} },
    Use: { modes: ['Value'], values: { Value: { u: '#000000' } }, alias: { Value: { u: 'w' } } } } };
  const d2 = mkdtempSync(join(TEMP, 'dtcg-'));
  writeDtcg(m, d2);
  const dark = JSON.parse(readFileSync(join(d2, 'type/dark.json'), 'utf8')).type;
  assert.ok(dark.w.$root && dark.w.$root.$value, JSON.stringify(dark));
  assert.equal(JSON.parse(readFileSync(join(d2, 'use/value.json'), 'utf8')).use.u.$value, '{type.w.$root}');
});

test("the default mode the snapshot records is the resolver's default, whatever the modes' order", () => {
  const t = { collections: { Brand: { modes: ['Accent', 'Light'], defaultMode: 'Light', values: { 'Accent': { Stroke: 1 }, Light: { Stroke: 2 } }, alias: {} } } };
  const d = mkdtempSync(join(TEMP, 'dtcg-default-'));
  writeDtcg(t, d);
  assert.equal(JSON.parse(readFileSync(join(d, RESOLVER), 'utf8')).modifiers.brand.default, 'light');
});

test("another library's variable joined into a collection of the same name resolves in its own default mode where a mode is the other library's", () => {
  // two libraries' collections of one name, joined by the snapshot (a mode only one side has holds only that side's
  // variables): Figma resolves a variable in its own collection, whose mode a layer set for the other library's does not
  // select, so in that mode it takes its own collection's default (2026-11-28: a type collection's font families,
  // bound by text styles, missing in the other library's modes refused the whole export)
  const t = { collections: {
    Type: { remote: true, modes: ['Sans', 'System', 'Other'], defaultMode: 'Sans',
      values: { Sans: { 'Family/Body': 'Inter' }, System: { 'Family/Body': 'SF Pro' }, Other: { 'Size/Body': 14 } }, alias: {} },
    Brand: { modes: ['Value'], values: { Value: { 'Body font': 'Inter' } }, alias: { Value: { 'Body font': 'Family/Body' } } },
  } };
  const v = toDtcgSnapshot(t).collections.find((c) => c.name === 'Type').variables;
  const fam = v.find((x) => x.name === 'Family/Body'), size = v.find((x) => x.name === 'Size/Body');
  assert.deepEqual(fam.values, { Sans: 'Inter', System: 'SF Pro', Other: 'Inter' }, 'the default mode\'s value in the other library\'s mode');
  assert.deepEqual(size.values, { Other: 14 }, 'a variable its own default mode does not hold is never given one');
  // (a local collection's gap is no join: still refused, the test above)
  writeDtcg(t, mkdtempSync(join(TEMP, 'dtcg-joined-')));
  // a lone remote collection's gap, in a mode of its own that holds the default's other variables, is no join: still refused
  const lone = { collections: {
    Palette: { remote: true, modes: ['Light', 'Dark'], defaultMode: 'Light', values: { Light: { 'Accent/9': '#0055ff', 'Grey/12': '#111111' }, Dark: { 'Grey/12': '#eeeeee' } }, alias: {} },
    Brand: { modes: ['Value'], values: { Value: { 'Accent/base': '#0055ff' } }, alias: { Value: { 'Accent/base': 'Accent/9' } } },
  } };
  assert.deepEqual(toDtcgSnapshot(lone).collections.find((c) => c.name === 'Palette').variables.find((x) => x.name === 'Accent/9').values, { Light: { r: 0, g: 1 / 3, b: 1, a: 1 } }, 'no value given in a mode of its own');
  assert.throws(() => writeDtcg(lone, mkdtempSync(join(TEMP, 'dtcg-lone-'))), /do not resolve inside their resolution/);
});

test('the declarations under each mode\'s attribute are read from the built sheet, at any nesting, comments aside, each with the at-rule it sits in', () => {
  const MODES = createRequire(import.meta.url)('./sheet.cjs');
  const css = ':root {\n  --ink: red;\n}\n[data-tone="link"] {\n  --ink: var(--blue); /* a link */\n  --edge: 1px;\n}\n@media screen {\n  [data-theme="dark"] {\n    --ink: white;\n  }\n}\n.x [data-tone="no"] {\n  --ink: 0;\n}\n';
  const b = MODES.blocksOf(css);
  assert.deepEqual(b.tone.link, [['--ink', 'var(--blue)', null], ['--edge', '1px', null]]);
  assert.deepEqual(b.theme.dark, [['--ink', 'white', '@media screen']], 'a block under a media query keeps it');
  assert.deepEqual(MODES.blocksOf('[data-a="x"] {\n  --p: 1;\n}\n[data-a="y"] {\n  --p: 2;\n}\n').a, { x: [['--p', '1', null]], y: [['--p', '2', null]] }, 'one block after another');
  assert.deepEqual(MODES.blocksOf('[data-a="x"] { --p: "}" ; --q: 2 }').a.x.map((d) => d[0]), ['--p', '--q'], 'a brace in a string closes nothing');
  assert.equal(b.tone.no, undefined, 'a rule naming more than the attribute is no mode block');
  assert.deepEqual(MODES.blocksOf(''), {});
});

test('an alias whose name finds a variable holding another value than Figma resolved is written as that value and said, and the collections it then differs in are written apart', async () => {
  const { sharedNames, discover } = await import('./build-tokens.mjs');
  const { tokenProperty, slugsOf } = await import('./names.mjs');
  // two other libraries' semantic collections alias a primitive of one name; this file's copy of it holds another value
  // than either resolved (Figma records an alias by name, and resolves it in its own library)
  const t = { collections: {
    Base: { remote: true, modes: ['Value'], values: { Value: { 'Palette/N300': 'rgb(11 18 14 / 0.14)', 'Radius/S': 3, 'Space/8': 8 } }, alias: {} },
    Theme: { remote: true, modes: ['Light'], values: { Light: { 'border/default': 'rgb(11 18 40 / 0.14)', 'radius/small': 4, 'space/one': 8 } }, alias: { Light: { 'border/default': 'Palette/N300', 'radius/small': 'Radius/S', 'space/one': 'Space/8' } } },
    Legacy: { remote: true, modes: ['Light'], values: { Light: { 'border/default': 'rgb(9 30 66 / 0.14)' } }, alias: { Light: { 'border/default': 'Palette/N300' } } },
  } };
  const snap = toDtcgSnapshot(t), vars = Object.fromEntries(snap.collections.map((c) => [c.name, Object.fromEntries(c.variables.map((v) => [v.name, v.values.Light]))]));
  assert.deepEqual(vars.Theme['border/default'], figmaRgba('rgb(11 18 40 / 0.14)'), 'a colour');
  assert.equal(vars.Theme['radius/small'], 4, 'a number');
  assert.deepEqual(vars.Theme['space/one'], { alias: { collection: 'Base', name: 'Space/8' } }, 'one that holds the value stays a reference');
  assert.deepEqual(snap.unstated.gaps.map((u) => u.at), ['Theme/border/default', 'Theme/radius/small', 'Legacy/border/default']);
  // (each found by its name, no collection's id stored with it, so each is marked: guessed, whichever way it was then written)
  assert.deepEqual(snap.unstated.assisted, { 'alias-by-name': ['Theme/border/default', 'Theme/radius/small', 'Theme/space/one', 'Legacy/border/default'] });
  assert.match(snap.unstated.gaps[0].why, /aliases Palette\/N300, which Base holds at rgb\(11 18 14 \/ 0\.14\), not the rgb\(11 18 40 \/ 0\.14\) Figma resolved in Light/);
  // written, said among the export's warnings, and the two collections' values now differ: each kept with its collection
  const dir = mkdtempSync(join(TEMP, 'dtcg-unfollowed-'));
  const built = writeDtcg(t, dir);
  assert.deepEqual(built.report.unstated.gaps.filter((w) => /Figma resolved/.test(w.why)).map((w) => w.at), snap.unstated.gaps.map((u) => u.at));
  assert.deepEqual(built.report.unstated.assisted, snap.unstated.assisted);
  const { kept } = sharedNames(discover(dir));
  assert.deepEqual([...kept].filter((k) => k.endsWith('\0border.default')).sort(), ['legacy\0border.default', 'theme\0border.default']);
  // and a binding recorded to one of them names its own property, the build's
  assert.deepEqual(tokenProperty('border/default', 'Theme', kept, slugsOf(t)), { css: '--theme-border-default' });
});

test('collections move together where their modes are the same set, and only there', () => {
  const { axisKey, axesOf } = createRequire(import.meta.url)('./modes.cjs'), D = createRequire(import.meta.url)('./dtcg.js');
  const sets = { same: [['Light', 'Dark'], ['dark', 'LIGHT']], some: [['Default', 'Compact'], ['Default', 'Compact', 'Wide']], words: [['5. Wide', 'Extra small'], ['extra-small', '5-wide']], none: [['A', 'B'], ['C', 'D']] };
  const together = Object.fromEntries(Object.entries(sets).map(([k, [a, b]]) => [k, axisKey(a) === axisKey(b)]));
  assert.deepEqual(together, { same: true, some: false, words: true, none: false });
  assert.equal(axisKey(['Dark', 'Light', 'Dim']), 'dark|dim|light');
  // (the axes a sheet's switches are written from, and dtcg.js's copy of the rule, which a plugin loads alone, on the same sets)
  for (const [k, two] of Object.entries(sets)) {
    const named = two.map((modes, i) => ({ name: `c${i}`, modes }));
    assert.equal(axesOf(named).length === 1, together[k], k);
    assert.equal(D.resolutions(named.map((c) => ({ collection: c.name, variants: c.modes.map((mode) => ({ mode, file: `${c.name}/${mode}` })) }))).length === two[0].length, together[k], `dtcg.js: ${k}`);
  }
});

test('an axis key does not depend on the machine locale: members sort by code point', () => {
  const code = "const M=require('./tools/tokens/modes.cjs');const m=(n)=>({name:n,modes:['x','y']});console.log(M.axesOf([m('y'),m('j')])[0].key)";
  const key = (loc) => execFileSync(process.execPath, ['-e', code], { cwd: join(dirname(fileURLToPath(import.meta.url)), '../..'), env: { ...process.env, LC_ALL: loc, LANG: loc }, encoding: 'utf8' }).trim();
  assert.equal(key('lt_LT.UTF-8'), 'j');
  assert.equal(key('C.UTF-8'), 'j');
});

test('both discover() walks list collections in code-point order, whatever order the directory returns them in', async () => {
  const dir = mkdtempSync(join(TEMP, 'disc-'));
  for (const c of ['zeta', 'alpha', 'Mid', 'beta']) { mkdirSync(join(dir, c)); writeFileSync(join(dir, c, 'value.json'), '{}'); }
  const { discover: a } = await import('./build-tokens.mjs'), { discover: b } = await import('./discover.mjs');
  // (a directory read as a Linux filesystem may give it: not sorted. The read is stubbed to hand the entries back reversed)
  const fs = await import('node:fs'), real = fs.readdirSync, mod = await import('node:module');
  fs.default.readdirSync = (d, o) => real(d, o).reverse(); mod.syncBuiltinESMExports();
  try {
    assert.deepEqual([...a(dir).keys()], ['Mid', 'alpha', 'beta', 'zeta']);
    assert.deepEqual([...b(dir).keys()], ['Mid', 'alpha', 'beta', 'zeta']);
  } finally { fs.default.readdirSync = real; mod.syncBuiltinESMExports(); }
});

test("a line height bound to a variable per mode is that mode's px over its size; where one ratio per mode cannot hold, the style keeps the snapshot's ratio and says why", () => {
  const leading = (t, d, m) => { const c = t.collections['Responsive type']; c.values.Desktop['Heading/lg/leading'] = d; c.values.Mobile['Heading/lg/leading'] = m; c.values.Mobile['Heading/lg/size'] = 28; };
  const bind = (s) => { s.bound.lineHeight = { collection: 'Responsive type', name: 'Heading/lg/leading' }; return s; };
  const varOf = (snap) => snap.collections.find((c) => c.name === 'Responsive type').variables.find((v) => v.name === 'Heading/lg/leading');
  const t = snapshot(); leading(t, 53, 34); bind(t.textStyles[0]);
  const ok = toDtcgSnapshot(t);
  assert.deepEqual(varOf(ok).values, { Desktop: 1.104167, Mobile: 1.214286 });
  assert.deepEqual(ok.textStyles[0].bound.lineHeight, { collection: 'Responsive type', name: 'Heading/lg/leading' });
  assert.equal(DTCG.classify(varOf(ok)), 'number');
  // a second style binding it over a size of its own (unbound, 40px): no one ratio per mode, both keep their own
  const two = snapshot(); leading(two, 53, 34); bind(two.textStyles[0]);
  two.textStyles.push(bind({ ...structuredClone(two.textStyles[0]), name: 'Heading/alt', size: 40, bound: {} }));
  const split = toDtcgSnapshot(two);
  assert.equal(varOf(split).values.Desktop, 53);
  assert.ok(split.textStyles.every((s) => !s.bound.lineHeight));
  assert.ok(split.unstated.gaps.some((u) => /Heading\/lg\/leading/.test(u.at) && /binds it over another size/.test(u.why)), JSON.stringify(split.unstated));
  // a size in another collection with modes of its own does not switch with this one
  const apart = snapshot(); leading(apart, 53, 34); bind(apart.textStyles[0]);
  apart.collections.Other = { modes: ['A', 'B'], values: { A: { 'Size/lg': 48 }, B: { 'Size/lg': 20 } }, alias: {} };
  apart.textStyles[0].bound.fontSize = { collection: 'Other', name: 'Size/lg' };
  const other = toDtcgSnapshot(apart);
  assert.equal(varOf(other).values.Mobile, 34);
  assert.ok(other.unstated.gaps.some((u) => /in every mode of Responsive type/.test(u.why)), JSON.stringify(other.unstated));
  // a variable another aliases stays px, as the alias reads it
  const held = snapshot(); leading(held, 53, 34); bind(held.textStyles[0]);
  held.collections.Semantic.values.Light['Space/lead'] = 53; held.collections.Semantic.values.Dark['Space/lead'] = 53;
  held.collections.Semantic.alias.Light['Space/lead'] = 'Heading/lg/leading'; held.collections.Semantic.alias.Dark['Space/lead'] = 'Heading/lg/leading';
  const kept = toDtcgSnapshot(held);
  assert.equal(varOf(kept).values.Desktop, 53);
  assert.ok(kept.unstated.gaps.some((u) => /aliases it/.test(u.why)), JSON.stringify(kept.unstated));
  // an effect binding it as a length keeps it px
  const blur = snapshot(); leading(blur, 53, 34); bind(blur.textStyles[0]);
  blur.effects[0].layers[0].bound = { blur: { collection: 'Responsive type', name: 'Heading/lg/leading' } };
  const asBlur = toDtcgSnapshot(blur);
  assert.equal(varOf(asBlur).values.Desktop, 53);
  assert.ok(asBlur.unstated.gaps.some((u) => /binds it as a length/.test(u.why)), JSON.stringify(asBlur.unstated));
  // a size in a one-mode collection is one size in every mode: still a ratio per mode
  const fixed = snapshot(); leading(fixed, 53, 34); bind(fixed.textStyles[0]);
  fixed.collections.Prim = { modes: ['Value'], values: { Value: { 'Size/48': 48 } }, alias: {} };
  fixed.textStyles[0].bound.fontSize = { collection: 'Prim', name: 'Size/48' };
  assert.deepEqual(varOf(toDtcgSnapshot(fixed)).values, { Desktop: 1.104167, Mobile: 0.708334 });
  // a size of the same collection not known in a mode leaves no ratio there, with why: never one over the size stored beside it
  const lost = snapshot(); leading(lost, 53, 34); bind(lost.textStyles[0]);
  const type = lost.collections['Responsive type'], size = Object.keys(type.values.Mobile).find((n) => /size/.test(n));
  type.alias = { Desktop: {}, Mobile: { [size]: 'far' } }; type.aliasTo = { Desktop: {}, Mobile: { [size]: { id: 'v', collection: 'Gone', collectionId: 'C:Gone', modeId: '1:0', modes: 2, further: [] } } };
  const unknown = toDtcgSnapshot(lost);
  assert.equal(varOf(unknown).values.Desktop, 53);
  assert.ok(unknown.unstated.gaps.some((u) => /Heading\/lg\/leading/.test(u.at) && /aliases far/.test(u.why)), JSON.stringify(unknown.unstated));
  // one in a one-mode collection keeps the style's own ratio, unsaid: it has no mode to switch by
  const flat = snapshot(); bind(flat.textStyles[0]);
  flat.collections.Prim = { modes: ['Value'], values: { Value: { 'Heading/lg/leading': 53 } }, alias: {} };
  flat.textStyles[0].bound.lineHeight = { collection: 'Prim', name: 'Heading/lg/leading' };
  const single = toDtcgSnapshot(flat);
  assert.ok(!single.textStyles[0].bound.lineHeight);
  assert.equal(single.collections.find((c) => c.name === 'Prim').variables[0].values.Value, 53);
  assert.ok(!single.unstated.gaps.some((u) => /line height/.test(u.why)));
  // a size that aliases a primitive per mode (Font size/48, Font size/28) is read at the value Figma resolved
  const prim = snapshot(); leading(prim, 53, 34); bind(prim.textStyles[0]);
  prim.collections.Prim = { modes: ['Value'], values: { Value: { 'Font size/48': 48, 'Font size/28': 28 } }, alias: {} };
  prim.collections['Responsive type'].alias = { Desktop: { 'Heading/lg/size': 'Font size/48' }, Mobile: { 'Heading/lg/size': 'Font size/28' } };
  assert.deepEqual(varOf(toDtcgSnapshot(prim)).values, { Desktop: 1.104167, Mobile: 1.214286 });
  // refused once, said once, however many styles bind it
  for (const size of [40, 36]) held.textStyles.push(bind({ ...structuredClone(held.textStyles[0]), name: `Heading/${size}`, size, bound: {} }));
  assert.equal(toDtcgSnapshot(held).unstated.gaps.filter((u) => /line height/.test(u.why)).length, 1);
});

test('a letter spacing or a spread the snapshot does not hold is a gap; a stored zero is written', () => {
  const style = (name, more) => ({ name, family: 'Example Sans', weight: 'Regular', size: 16, lineHeight: 1.5, bound: {}, ...more });
  const layer = { type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, color: '#112233' }, dir = mkdtempSync(join(TEMP, 'dtcg-'));
  const { report } = writeDtcg({ collections: { C: { modes: ['Value'], values: { Value: { Ink: '#112233' } }, alias: {}, scopes: { Ink: ['ALL_FILLS'] } } },
    textStyles: [style('Zero', { letterSpacing: 0 }), style('None', { letterSpacing: null })],
    effects: [{ name: 'Flat', layers: [{ ...layer, spread: 0 }] }, { name: 'Raised', layers: [layer] }], paintStyles: [] }, dir);
  assert.deepEqual(report.unstated.gaps.map((g) => [g.at.split('/').pop(), g.kind]).sort(), [['None', 'letter-spacing'], ['Raised', 'shadow']]);
});

test('a shadow whose colour cannot be read and a paint naming a variable the snapshot does not hold are gaps, neither written, never black', () => {
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  const { report } = writeDtcg({ collections: { C: { modes: ['Value'], values: { Value: { Ink: '#112233' } }, alias: {}, scopes: { Ink: ['ALL_FILLS'] } } }, textStyles: [],
    effects: [{ name: 'Raised', layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0 }] }, { name: 'Flat', layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#445566' }] }],
    paintStyles: [{ name: 'Gone', paints: [{ type: 'SOLID', color: 'Nowhere/ink' }] }],
  }, dir);
  assert.deepEqual(report.unstated.gaps.map((g) => [g.at.split('/').pop(), g.kind]).sort(), [['Gone', 'colour'], ['Raised', 'colour']]);
  const written = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('value.json')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
  assert.match(written, /flat/);
  assert.doesNotMatch(written, /raised|gone|#000000/i);
});

test('a variable typed by its name, its scopes naming no kind, is marked as assisted; one its scope types is not', () => {
  const by = (scopes, name = 'Weight/Bold', value = 'Bold') => toDtcgSnapshot({ collections: { S: { modes: ['Value'], values: { Value: { [name]: value } }, alias: {}, scopes: { [name]: scopes } } } }).unstated.assisted;
  assert.deepEqual(by([]), { 'type-by-name': ['S/Weight/Bold'] });
  assert.deepEqual(by(['OPACITY'], 'Fade/opacity', 50), {});
  assert.deepEqual(by(['TEXT_CONTENT'], 'Body/Font weight', 400), { 'type-by-name': ['S/Body/Font weight'] });
  assert.deepEqual(by(['FONT_WEIGHT'], 'Body/Font weight', 400), {});
});

test('a boolean variable that moves by mode is said per mode, by the axis attribute the build writes, where no page-wide switch moves its axis', () => {
  const MODES = createRequire(import.meta.url)('./modes.cjs');
  const t = { collections: {
    '🌮 Responsive': { modes: ['XL - 1768+', 'S - 768'], defaultMode: 'XL - 1768+', values: { 'XL - 1768+': { 'Breakpoint/XL+L+M': true, 'Grid/Gutter': 16, 'Same': true }, 'S - 768': { 'Breakpoint/XL+L+M': false, 'Grid/Gutter': 8, 'Same': true } } },
    Theme: { modes: ['Light', 'Dark'], values: { Light: { 'Show/Glow': false }, Dark: { 'Show/Glow': true } } },
    Flat: { modes: ['Value'], values: { Value: { 'Show/Always': true } } },
  } };
  const b = MODES.booleanModes(t);
  assert.deepEqual(b['Breakpoint/XL+L+M'], { key: 'responsive', base: 'xl-1768', modes: { 'xl-1768': true, 's-768': false } });
  // (a theme axis switches page-wide by the colour scheme; one the same in every mode of an axis the sheet sets is kept,
  // the part's binding said all the same)
  assert.ok(!('Grid/Gutter' in b) && !('Show/Glow' in b));
  // (report 926f1da4: a collection of one mode gives one value, which a sheet can write: under the key a layer's own
  // mode of it is written by)
  assert.deepEqual(b['Show/Always'], { key: 'flat', base: 'value', modes: { value: true } });
  assert.deepEqual(MODES.keyed(MODES.axesOfTokens(t), { Flat: 'Value' }), { flat: 'value' });
  assert.deepEqual(b.Same, { key: 'responsive', base: 'xl-1768', modes: { 'xl-1768': true, 's-768': true } });
  // the project's own switch for that axis (a breakpoint per mode) leaves it out too
  assert.ok(!('Breakpoint/XL+L+M' in MODES.booleanModes(t, { '🌮 Responsive': { breakpoints: { 'S - 768': null, 'XL - 1768+': 'md' } } })));
  // one name two collections hold at other values names no one axis: left out
  t.collections.Other = { modes: ['A', 'B'], defaultMode: 'A', values: { A: { 'Breakpoint/XL+L+M': false }, B: { 'Breakpoint/XL+L+M': true } } };
  assert.ok(!('Breakpoint/XL+L+M' in MODES.booleanModes(t)));
  // every boolean left out says why, and no other variable is named
  t.collections.Part = { modes: ['A', 'B'], values: { A: { 'Show/Half': true }, B: {} } };
  assert.deepEqual(MODES.booleansLeftOut(t), { 'Breakpoint/XL+L+M': 'two-collections', 'Show/Glow': 'page-switch', 'Show/Half': 'mode-without-value' });
  t.collections.Whole = { modes: ['Value'], values: { Value: { 'Show/Half': true } } };
  assert.ok('Show/Half' in MODES.booleanModes(t) && !('Show/Half' in MODES.booleansLeftOut(t)));
  assert.deepEqual(MODES.booleansLeftOut({ collections: { Flat: t.collections.Flat } }), {});
  // (report ccaf5c15: one that points into another collection is read in that one's default mode, as Figma draws a
  // collection nobody set, and the mode there that says otherwise is said with it)
  const led = { collections: { Part: { id: 'C:Part', modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Part/x': true } }, alias: { Light: { 'Part/x': 'Theme/x' } }, aliasTo: { Light: { 'Part/x': { id: 'v', collection: 'Theme', collectionId: 'C:Theme', modeId: '1:0', modes: 2 } } } }, Theme: { id: 'C:Theme', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { 'Theme/x': false }, Light: { 'Theme/x': true } }, alias: {}, aliasTo: {} } } };
  assert.deepEqual([MODES.booleanModes(led)['Part/x'], MODES.booleansLeftOut(led)['Part/x']], [{ key: 'part', base: 'light', modes: { light: false }, otherwise: ['Theme: Light'] }, undefined]);
  // (the same through a second alias, and where the two modes agree nothing is said)
  const far = structuredClone(led), to = (collection, modes) => ({ id: 'v', collection, collectionId: `C:${collection}`, modeId: '1:0', modes });
  far.collections.Mid = { id: 'C:Mid', modes: ['Value'], defaultMode: 'Value', values: { Value: { 'Mid/x': true } }, alias: { Value: { 'Mid/x': 'Theme/x' } }, aliasTo: { Value: { 'Mid/x': to('Theme', 2) } } };
  far.collections.Part.alias.Light['Part/x'] = 'Mid/x'; far.collections.Part.aliasTo.Light['Part/x'] = to('Mid', 1);
  assert.deepEqual(MODES.booleanModes(far)['Part/x'], { key: 'part', base: 'light', modes: { light: false }, otherwise: ['Theme: Light'] });
  far.collections.Theme.values.Light['Theme/x'] = false;
  assert.deepEqual(MODES.booleanModes(far)['Part/x'], { key: 'part', base: 'light', modes: { light: false } });
  // (what it points to not held: a missing fact, said as one with its reason)
  delete led.collections.Theme;
  assert.equal(MODES.booleanModes(led)['Part/x'], undefined);
  assert.match(MODES.booleansLeftOut(led)['Part/x'], /^not-known: Part\/x, which aliases Theme\/x, whose collection \(Theme\) this snapshot holds no entry of/);
});

test('a boolean read through its own axis moves with it, and one only two other axes move together is said', () => {
  const MODES = createRequire(import.meta.url)('./modes.cjs');
  // each collection: { mode: { name: boolean, or [collection, name], an alias } }, its first mode the default
  const store = (cols) => ({ collections: Object.fromEntries(Object.entries(cols).map(([c, held]) => {
    const each = (f) => Object.fromEntries(Object.entries(held).map(([m, vals]) => [m, Object.fromEntries(Object.entries(vals).flatMap(([n, v]) => { const x = f(v); return x === undefined ? [] : [[n, x]]; }))]));
    return [c, { id: `C:${c}`, modes: Object.keys(held), defaultMode: Object.keys(held)[0], values: each((v) => (Array.isArray(v) ? true : v)), alias: each((v) => (Array.isArray(v) ? v[1] : undefined)),
      aliasTo: each((v) => (Array.isArray(v) ? { id: 'v', collection: v[0], collectionId: `C:${v[0]}`, modeId: '1:0', modes: Object.keys(cols[v[0]]).length, further: [] } : undefined)) }];
  })) });
  const own = store({ A: { S: { s: ['B', 'b'] }, L: { s: ['B', 'b'] } }, B: { S: { b: true }, L: { b: false } } });
  assert.deepEqual(MODES.booleanModes(own).s, { key: 'a', base: 's', modes: { s: true, l: false } });
  const both = store({ Part: { Value: { x: ['One', 'x1'] } }, One: { A: { x1: true }, B: { x1: ['Two', 'x2'] } }, Two: { C: { x2: true }, D: { x2: false } } });
  assert.deepEqual(MODES.booleanModes(both).x, { key: 'part', base: 'value', modes: { value: true }, otherwise: ['One: B with Two: D'] });
  // (one a single axis moves is said once, not again beside each mode of the next)
  both.collections.Two.values.C.x2 = false;
  assert.deepEqual(MODES.booleanModes(both).x.otherwise, ['One: B']);
});

test('a boolean that differs between two modes code names alike is left out, said, and one the same in both is written', () => {
  const MODES = createRequire(import.meta.url)('./modes.cjs');
  const store = (second) => ({ collections: { Part: { id: 'C:Part', modes: ['Light', 'Dark', 'DARK'], defaultMode: 'Light', values: { Light: { 'Part/x': true }, Dark: { 'Part/x': true }, DARK: { 'Part/x': second } } } } });
  assert.equal(MODES.booleanModes(store(false))['Part/x'], undefined);
  assert.match(MODES.booleansLeftOut(store(false))['Part/x'], /two modes of Part code names alike, Dark and DARK/);
  assert.ok(!/two modes/.test(MODES.booleansLeftOut(store(true))['Part/x'] || ''));
});

test('a value asked in a mode it is not held in, nor in its default, is not known where its modes differ, and is the one they share where they do not', () => {
  const { valueUnder } = createRequire(import.meta.url)('../snapshot/tokens.cjs');
  const store = (d) => ({ collections: { Use: { id: 'C:Use', modes: ['Blue'], values: { Blue: {} } }, Home: { id: 'C:Home', modes: ['Base', 'L', 'D'], defaultMode: 'Base', values: { Base: {}, L: { x: '#111111' }, D: { x: d } } } } });
  assert.match(valueUnder(store('#eeeeee'), 'Home', 'x', ['Use', 'Blue']).unread, /^x, which is #111111 or #eeeeee by the modes it is read through, and none of them is Blue or a default$/);
  assert.equal(valueUnder(store('#111111'), 'Home', 'x', ['Use', 'Blue']).value, '#111111');
});

test('an alias written as a value says why where what it leads to is not known, never that the value stored is its own', () => {
  const led = (c) => ({ id: 'v', collection: c, collectionId: `C:${c}`, modeId: `${c}:0`, modes: 2, further: [] });
  const { unstated } = toDtcgSnapshot({ collections: {
    Use: { id: 'C:Use', modes: ['V'], modeIds: { V: 'Use:0' }, values: { V: { text: '#222222' } }, alias: { V: { text: 'ink' } }, aliasTo: { V: { text: led('Mid') } }, scopes: {} },
    Mid: { id: 'C:Mid', modes: ['V', 'W'], modeIds: { V: 'Mid:0', W: 'Mid:1' }, values: { V: { ink: '#111111' }, W: { ink: '#333333' } }, alias: { V: { ink: 'far' }, W: { ink: 'far' } }, aliasTo: { V: { ink: led('Gone') }, W: { ink: led('Gone') } }, scopes: {} } } });
  const why = unstated.gaps.filter((g) => g.at === 'Use/text').map((g) => g.why);
  assert.equal(why.length, 1, why.join(' | '));
  assert.match(why[0], /written as .*; .*far.*Gone/);
  // (the same where its target is written as another kind, and where a line height is made a ratio)
  const kinds = toDtcgSnapshot({ collections: {
    Use: { id: 'C:Use', modes: ['V'], modeIds: { V: 'Use:0' }, values: { V: { 'Fade/opacity': 40 } }, alias: { V: { 'Fade/opacity': 'Size/a' } }, aliasTo: { V: { 'Fade/opacity': led('Mid') } }, scopes: { 'Fade/opacity': ['OPACITY'] } },
    Mid: { id: 'C:Mid', modes: ['V', 'W'], modeIds: { V: 'Mid:0', W: 'Mid:1' }, values: { V: { 'Size/a': 40 }, W: { 'Size/a': 40 } }, alias: { V: { 'Size/a': 'far' }, W: { 'Size/a': 'far' } }, aliasTo: { V: { 'Size/a': led('Gone') }, W: { 'Size/a': led('Gone') } }, scopes: { 'Size/a': ['WIDTH_HEIGHT'] } } } });
  const said = kinds.unstated.gaps.filter((g) => g.at === 'Use/Fade/opacity').map((g) => g.why).join(' | ');
  assert.match(said, /written as its value in V; .*far.*Gone/);
});

test('an alias whose name two other collections hold at the same value is marked, the first taken; one collection holds it: not', () => {
  const col = (values, alias = {}) => ({ modes: ['V'], values: { V: values }, alias: { V: alias }, scopes: {} });
  const by = (second) => toDtcgSnapshot({ collections: { A: col({ ink: '#112233', a: '#000001' }), B: col({ ink: second, b: '#000002' }), Use: col({ text: '#112233' }, { text: 'ink' }) } }).unstated.assisted['alias-home'];
  assert.equal(by('#445566'), undefined);
  const two = toDtcgSnapshot({ collections: { A: { modes: ['V', 'W'], values: { V: { ink: '#112233' }, W: { ink: '#445566' } }, alias: {}, scopes: {} }, B: { modes: ['V', 'W'], values: { V: { ink: '#112233' }, W: { ink: '#778899' } }, alias: {}, scopes: {} }, Use: col({ text: '#112233' }, { text: 'ink' }) } });
  assert.deepEqual(two.unstated.assisted['alias-home'], ['Use/text']);
});

test('an alias is to the variable the snapshot records, by its collection\'s id and the mode it was read at, never the first of its name; with no record the name is read and said', () => {
  const col = (id, modes, values, more) => ({ id, modes, modeIds: Object.fromEntries(modes.map((m, i) => [m, `${id}.${i}`])), values, alias: {}, ...more });
  const to = (collectionId, modeId, modes = 2) => ({ id: 'V:1', collection: null, collectionId, modeId, modes });
  const made = (led, more = {}) => {
    const { collections, unstated } = toDtcgSnapshot({ collections: {
      A: col('a', ['V', 'W'], { V: { ink: '#112233' }, W: { ink: '#112233' } }), B: col('b', ['Day', 'Night'], { Day: { ink: '#112233' }, Night: { ink: '#445566' } }, { copies: ['b2'] }), ...more,
      Use: col('u', ['V'], { V: { text: '#112233' } }, { alias: { V: { text: 'ink' } }, ...(led && { aliasTo: { V: { text: led } } }) }) } });
    const v = collections.find((c) => c.name === 'Use').variables[0].values.V;
    return [v.alias ? `${v.alias.collection}/${v.alias.name}` : 'value', unstated.gaps.map((g) => g.kind), unstated.assisted];
  };
  assert.deepEqual(made(to('b', 'b.0')), ['B/ink', [], {}]);
  assert.deepEqual(made(to('b2', 'elsewhere')), ['B/ink', [], {}], 'a joined copy\'s id is its entry\'s');
  // the mode it was read at holds another value: the entry is not the one Figma resolved in, whatever another mode holds
  assert.deepEqual(made(to('b', 'b.1')), ['value', ['alias'], {}]);
  // a collection this snapshot has no entry of, or one without the variable: its value, said; no other of the name is taken
  assert.deepEqual(made(to('gone', 'g.0', 3)), ['value', ['alias'], {}]);
  assert.deepEqual(made(to('e', 'e.0'), { E: col('e', ['V'], { V: { other: 1 } }) }), ['value', ['alias'], {}]);
  // one the build writes under the collection holding the same variable is a reference to that
  assert.deepEqual(made(to('r', 'r.0'), { R: col('r', ['V', 'W'], { V: { ink: '#112233' }, W: { ink: '#112233' } }, { remote: true }) }), ['A/ink', [], {}]);
  assert.deepEqual(made(null), ['A/ink', [], { 'alias-by-name': ['Use/text'], 'alias-home': ['Use/text'] }]);
});

test('an alias whose record is lost, or leads to a variable its joined collection does not keep, is a gap, and a mode not listed is named', () => {
  const lib = { id: 'b', copies: ['b2'], modes: ['V'], modeIds: { V: 'b.0' }, values: { V: { ink: '#112233' }, Old: { gone: 3 } }, alias: {}, keys: { ink: 'k-one' } };
  const made = (aliasTo) => { const r = toDtcgSnapshot({ collections: { Lib: lib, Use: { id: 'u', modes: ['V'], values: { V: { text: '#112233' } }, alias: { V: { text: 'ink' } }, aliasTo: { V: aliasTo } } } }); return [!!r.collections[1].variables[0].values.V.alias, r.unstated.gaps.map((g) => `${g.at} [${g.kind}]`), r.unstated.assisted]; };
  const led = (key) => ({ text: { id: `VariableID:${key}/1:2`, collectionId: 'b2', modeId: 'b.0' } });
  assert.deepEqual(made(led('k-one')), [true, ['Lib in Old [mode]'], {}]);
  for (const x of [led('k-two'), {}]) assert.deepEqual(made(x), [false, ['Lib in Old [mode]', 'Use/text [alias]'], {}]);
});

test('in a store of several files an alias goes to its own file\'s variable: a far one by its key, a local id, which repeats from file to file, by its name and its file', () => {
  const col = (id, ink, more) => ({ id, modes: ['V'], modeIds: { V: 'm' }, values: { V: { ink } }, alias: {}, ...more });
  const home = (led, cols, more) => aliasHome({ collections: { Use: { id: 'VariableCollectionId:9:9', modes: ['V'], values: { V: { text: 1 } }, alias: { V: { text: 'ink' } }, aliasTo: { V: { text: led } } }, ...cols }, ...more }, 'Use', 'V', 'text');
  const local = (collection) => ({ id: 'VariableID:1:3', collection, collectionId: 'VariableCollectionId:1:2' }), far = (key, collection = 'B') => ({ id: `VariableID:${key}/1:3`, collection, collectionId: 'VariableCollectionId:lib/1:2' });
  const A = col('VariableCollectionId:1:2', 1), B = col('VariableCollectionId:1:2', 2);
  assert.deepEqual([home(local('B'), { A, B }), home(local('A'), { A, B })], [{ home: 'B' }, { home: 'A' }], 'one local id in two files: the name recorded beside it');
  assert.match(home(local('Gone'), { A }).why, /\(Gone\) this snapshot holds no entry of/, 'another file\'s entry of that id is not it');
  assert.match(home(local(null), { A, B }).why, /which of A and B/, 'and no name to tell them by is said');
  // the library's own entry, walked in its own file: its id is local there, its key the one the far id carries
  assert.deepEqual(home(far('k1'), { A, B: col('VariableCollectionId:7:7', 1, { key: 'lib', keys: { ink: 'k1' } }) }), { home: 'B' });
  assert.deepEqual(home(far('k2'), { A: col('x', 1, { key: 'lib', keys: { ink: 'k1' } }), B: col('y', 1, { key: 'lib', keys: { ink: 'k2' } }) }), { home: 'B' }, 'two entries of one key: the one holding the variable');
  // two files own a collection of one name and one id (a file and its duplicate): the store shows one, the other is under `shared`
  const owns = (...collections) => ({ owns: { collections } }), stored = (user) => ({ _meta: { sources: { f: { ...owns('A', ...(user === 'f' ? ['Use'] : [])), seq: 2 }, g: { ...owns('A', ...(user === 'g' ? ['Use'] : [])), seq: 1 } } }, shared: { collections: { A: { g: B } } } });
  assert.deepEqual(home(local('A'), { A }, stored('f')), { home: 'A' });
  assert.match(home(local('A'), { A }, stored('g')).why, /another file's/);
  // the store shows the copy written last (`seq`), and keeps no copy written before it counted: two such name no writer
  const files = (seqs) => ({ _meta: { sources: Object.fromEntries(Object.entries(seqs).map(([f, seq]) => [f, { ...owns('A', ...(f === 'f' ? ['Use'] : [])), ...(seq && { seq }) }])) } });
  assert.match(home(local('A'), { A }, files({ f: 1, g: 2, h: 0 })).why, /another file's/, 'the last of three writers, the oldest of them uncounted');
  assert.deepEqual(home(local('A'), { A }, files({ f: 3, g: 2, h: 0 })), { home: 'A' });
  assert.match(home(local('A'), { A }, files({ f: 0, g: 0 })).why, /which file's/, 'two uncounted: neither is said to be the one shown');
  assert.deepEqual(home(local('A'), { A }, files({ f: 0 })), { home: 'A' }, 'one file has no other');
  assert.deepEqual(aliasHome({ collections: { A: { ...A, alias: { V: { text: 'ink' } }, aliasTo: { V: { text: local('A') } } } }, ...files({ f: 0, g: 0 }) }, 'A', 'V', 'text'), { home: 'A' }, 'a collection\'s alias within itself is its own copy\'s');
});

test('a time is a duration in seconds and an easing its curve, a reference where one names the other; a spring, a hold and a curve CSS refuses are named', () => {
  const curve = (x1, y1, x2, y2, type = 'CUSTOM_CUBIC_BEZIER') => ({ type, easingFunctionCubicBezier: { x1, y1, x2, y2 } }), spring = { type: 'GENTLE', easingFunctionSpring: { bounce: 0.25 } };
  const values = { Fast: 0.20000000298023224, Quick: 0.2, In: curve(0.42, 0, 1, 1, 'EASE_IN'), Enter: curve(0.42, 0, 1, 1, 'EASE_IN'), Over: curve(0.1, -0.5, 0.2, 1.5), Spring: spring, Bouncy: { ...spring }, Hold: { type: 'HOLD' }, Wide: curve(1.2, 0, 1, 1), Back: -1 };
  const types = Object.fromEntries(Object.keys(values).map((n) => [n, /Fast|Quick|Back/.test(n) ? 'TIMING' : 'EASING']));
  const dir = mkdtempSync(join(TEMP, 'dtcg-'));
  const built = writeDtcg({ collections: { Motion: { modes: ['Base'], values: { Base: { ...values, Fast: 0.2, Same: 0.2 } }, alias: { Base: { Quick: 'Fast', Enter: 'In', Bouncy: 'Spring' } }, types: { ...types, Same: 'FLOAT' } } } }, dir);
  const m = JSON.parse(readFileSync(join(dir, 'motion/value.json'), 'utf8')).motion, at = (n) => m[n] && [m[n].$type, m[n].$value];
  // covers to-code: var-easing-timing
  assert.deepEqual(['fast', 'quick', 'in', 'enter', 'over', 'same'].map(at), [['duration', { value: 0.2, unit: 's' }], ['duration', '{motion.fast}'], ['cubicBezier', [0.42, 0, 1, 1]], ['cubicBezier', '{motion.in}'], ['cubicBezier', [0.1, -0.5, 0.2, 1.5]], ['dimension', { value: 0.2, unit: 'px' }]]);
  assert.deepEqual(['spring', 'bouncy', 'hold', 'wide', 'back'].map(at), Array(5).fill(undefined), 'none is given a curve or a time nobody stated');
  assert.deepEqual(built.report.unstated.gaps.map((g) => [g.at, g.kind]).sort(), [['Motion/Back', 'timing'], ['Motion/Bouncy', 'easing'], ['Motion/Hold', 'easing'], ['Motion/Spring', 'easing'], ['Motion/Wide', 'easing']]);
  assert.deepEqual(built.report.skipped, [], 'each said once');
});

test('a variable made of a colour and an opacity is that colour at that alpha, by mode, where both are stated; else it is named', () => {
  const by = (variable, collection = 'Prims') => ({ variable, collection });
  const t = { collections: {
    Prims: { modes: ['Value'], values: { Value: { Teal: '#008080', Half: 50, Glass: 'rgb(0 128 128 / 0.5)' } }, types: { Teal: 'COLOR', Half: 'FLOAT', Glass: 'COLOR' } },
    Theme: { modes: ['Light', 'Dark'], defaultMode: 'Light', values: {
      Light: { Ink: '#000000', Both: { color: by('Ink', 'Theme'), opacity: by('Half') }, Own: { color: by('Teal'), opacity: 40 }, Through: { color: by('Ink', 'Theme'), opacity: by('Half') }, Lost: { color: { variable: 'VariableID:1:2' }, opacity: 40 }, Clear: { color: by('Glass'), opacity: 40 } },
      Dark: { Ink: '#ffffff', Both: { color: by('Ink', 'Theme'), opacity: by('Half') }, Own: { color: by('Teal'), opacity: 0 }, Through: { color: by('Ink', 'Theme'), opacity: by('Half') }, Lost: '#112233', Clear: '#112233' } },
      alias: { Light: { Through: 'Both' }, Dark: { Through: 'Both' } }, types: Object.fromEntries(['Ink', 'Both', 'Own', 'Through', 'Lost', 'Clear'].map((n) => [n, 'COLOR'])) },
    // (one mode here, two there: which of the two it draws in is the layer's to say)
    Fixed: { modes: ['Value'], values: { Value: { Veil: { color: by('Ink', 'Theme'), opacity: 40 } } }, types: { Veil: 'COLOR' } },
  } };
  const dir = mkdtempSync(join(TEMP, 'dtcg-')), before = JSON.stringify(t), built = writeDtcg(t, dir);
  const read = (m) => JSON.parse(readFileSync(join(dir, `theme/${m}.json`), 'utf8')).theme, of = (x) => x && (typeof x.$value === 'string' ? x.$value : [x.$type, x.$value.hex, x.$value.alpha]);
  // covers to-code: var-composed-color
  assert.deepEqual(['light', 'dark'].map((m) => ['both', 'own', 'through', 'lost', 'clear'].map((n) => of(read(m)[n]))), [
    [['color', '#000000', 0.5], ['color', '#008080', 0.4], '{theme.both}', undefined, undefined],
    [['color', '#ffffff', 0.5], ['color', '#008080', 0], '{theme.both}', ['color', '#112233', 1], ['color', '#112233', 1]]]);
  assert.deepEqual(built.report.unstated.gaps.map((g) => [g.at, g.kind]).sort(), [['Fixed/Veil', 'composed-colour'], ['Theme/Clear', 'composed-colour'], ['Theme/Lost', 'composed-colour']]);
  assert.equal(JSON.stringify(t), before);
});

test('a composed colour\'s part is its stated collection\'s: a plain name a snapshot before 0.148.1 gives two collections is named, never picked', () => {
  const one = (Ink, more) => ({ modes: ['V'], values: { V: { Ink } }, types: { Ink: 'COLOR' }, ...more });
  const made = (collection, plugin, cols) => { const x = toDtcgSnapshot({ ...(plugin && { _meta: { plugin } }), collections: { ...cols, A: { modes: ['V'], values: { V: { Veil: { color: { variable: 'Ink', collection }, opacity: 40 } } }, types: { Veil: 'COLOR' } } } }).collections.find((c) => c.name === 'A').variables[0].values.V; return x.gap ? x.gap : [x.r, x.g, x.b, x.a]; };
  const both = { Base: one('#ff0000'), 'Base (remote)': one('#00ff00', { remote: true }) }, far = { 'Base (remote)': both['Base (remote)'] };
  assert.deepEqual([made('Base (remote)', '0.148.1', both), made('Base', '0.148.1', both)], [[0, 1, 0, 0.4], [1, 0, 0, 0.4]]);
  for (const old of ['0.148.0', null]) { assert.match(String(made('Base', old, both)), /Base and Base \(remote\) both hold/); assert.deepEqual(made('Base', old, far), [0, 1, 0, 0.4]); }
  assert.match(String(made('Base', '0.148.1', far)), /Base does not hold/);
});

test('a plain name an older snapshot gives a local collection is not proven local where another library\'s of that name is stored without the variable', () => {
  const c = (v, more) => ({ modes: ['V'], values: { V: v }, ...more }), Base = c({ Ink: '#ff0000' }), far = { 'Base (remote)': c({ Other: '#00ff00' }, { remote: true }) }, of = { variable: 'Ink', collection: 'Base' };
  const at = (plugin, cols) => partHome({ _meta: { plugin }, collections: { Base, ...cols } }, of);
  // (the walk leaves out of the remote entry each name another collection holds, code.js collectTokens)
  assert.match(String(at('0.148.0', far).why), /Base \(remote\).*retake/);
  assert.deepEqual([at('0.148.0', {}), at('0.148.1', far)], [{ home: 'Base' }, { home: 'Base' }]);
});

test('a style\'s binding is its own variable\'s, by its key, else its stated collection; one not told apart is a named gap, never another of its name', () => {
  const c = (v, k, more) => ({ modes: ['V'], values: { V: v }, types: { Step: 'FLOAT' }, ...(k && { keys: { Step: k } }), ...more });
  const near = c({ Step: 16 }, 'kn'), far = c({ Step: 20 }, 'kf', { remote: true }), empty = c({ Other: 1 }, null, { remote: true });
  const made = (b, cols, plugin = '0.148.2') => { const r = toDtcgSnapshot({ _meta: { plugin }, collections: cols, textStyles: [{ name: 'Body', family: 'Inter', weight: 'Regular', size: 20, lineHeight: 1.5, bound: { fontSize: b } }], effects: [{ name: 'Lift', layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 20, spread: 0, color: '#000000', bound: { blur: b } }] }] });
    const to = (x) => (x ? x.collection : null); return [to(r.textStyles[0].bound.fontSize), to(((r.effects || r.effectStyles)[0].effects[0].bound || {}).radius), r.unstated.gaps.filter((g) => g.kind === 'binding').map((g) => g.at)]; };
  const two = { Base: near, 'Base (remote)': far }, said = ['Body fontSize', 'Lift blur'];
  assert.deepEqual(made(b('Base (remote)', 'kf'), two), ['Base (remote)', 'Base (remote)', []]);
  assert.deepEqual(made(b('Base', 'kf'), two, '0.148.1'), ['Base (remote)', 'Base (remote)', []], 'an older name, its key telling which');
  assert.deepEqual(made(b('Base', 'kn'), two, '0.148.1'), ['Base', 'Base', []]);
  assert.deepEqual(made(b('Base'), two, '0.134.0'), [null, null, said], 'no key: not told apart');
  assert.deepEqual(made(b('Base', 'kf'), { Base: near, 'Base (remote)': empty }, '0.148.1'), [null, null, said], 'the local one is another variable');
  assert.deepEqual(made(b('Base', 'kf'), { Base: near }, '0.148.1'), [null, null, said], 'and so where the other is not stored at all');
  assert.deepEqual(made(b('Base'), { Base: near }, '0.134.0'), ['Base', 'Base', []], 'an old binding with nothing to mix it with is read as it was');
  assert.deepEqual(made(b('Gone', 'kg'), { A: c({ Other: 1 }) }), [null, null, []], 'a variable no collection here holds stays its value');
});

test('a paint style\'s colour is its own variable\'s, as a text style\'s binding is; one of several homes with none stated is a named gap, never the first', () => {
  const c = (hex, k, more) => ({ modes: ['V'], values: { V: { Ink: hex } }, types: { Ink: 'COLOR' }, keys: { Ink: k }, ...more }), two = { Base: c('#ff0000', 'kn'), 'Base (remote)': c('#00ff00', 'kf', { remote: true }) };
  const solid = { type: 'SOLID', color: 'Ink' }, fade = { type: 'GRADIENT_LINEAR', angle: 90, stops: [{ position: 0, color: '#ffffff' }, { position: 1, color: 'Ink' }] };
  const made = (paint, bound, cols = two) => { const r = toDtcgSnapshot({ _meta: { plugin: '0.149.0' }, collections: cols, paintStyles: [{ name: 'Brand', paints: [paint], ...(bound && { bound }) }] }), p = r.paintStyles[0].paints[0], b = (p.stops ? p.stops[1] : p).bound.color; return [b && b.collection, r.unstated.gaps.filter((g) => g.kind === 'binding').map((g) => `${g.at}: ${g.why}`).join()]; };
  const to = (collection, key) => ({ collection, name: 'Ink', key });
  assert.deepEqual(made(solid, { 'paints.0.color': to('Base (remote)', 'kf') }), ['Base (remote)', '']);
  assert.deepEqual(made(fade, { 'paints.0.stops.1.color': to('Base (remote)', 'kf') }), ['Base (remote)', '']);
  assert.deepEqual(made(solid, { 'paints.0.color': to('Base', 'kn') }), ['Base', '']);
  const [none, why] = made(solid);
  assert.equal(none, null); assert.match(why, /^Brand paints\.0\.color: .*Base and Base \(remote\) both hold.*retake/);
  assert.deepEqual(made(solid, null, { Base: two.Base }), ['Base', ''], 'an older snapshot with one home is read as it was');
});

test('a binding Figma did not answer, kept by its id, is a named gap for a text style, an effect and a paint', () => {
  const lost = { collection: null, name: 'VariableID:9:9' };
  const r = toDtcgSnapshot({ _meta: { plugin: '0.149.0' }, collections: { A: { modes: ['V'], values: { V: { Other: 1 } } } }, textStyles: [{ name: 'Body', family: 'Inter', weight: 'Regular', size: 20, lineHeight: 1.5, bound: { fontSize: lost } }],
    effects: [{ name: 'Lift', layers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 20, spread: 0, color: '#000000', bound: { blur: lost } }] }], paintStyles: [{ name: 'Ink', paints: [{ type: 'SOLID', color: lost.name }], bound: { 'paints.0.color': lost } }] });
  assert.deepEqual(r.unstated.gaps.filter((g) => g.kind === 'binding').map((g) => [g.at, /VariableID:9:9, whose collection is not stated/.test(g.why)]), [['Body fontSize', true], ['Lift blur', true], ['Ink paints.0.color', true]]);
});

test('words Figma types as a string are no colour, whatever they read as', () => {
  const t = { collections: { A: { modes: ['V'], values: { V: { Word: '#ffffff', Ink: '#ffffff' } }, types: { Word: 'STRING', Ink: 'COLOR' } } } };
  assert.deepEqual(toDtcgSnapshot(t).collections[0].variables.map((v) => [v.type, typeof v.values.V]), [['STRING', 'string'], ['COLOR', 'object']]);
});

test('an opacity is a percent by its scope, by a composed colour that binds it, and through its aliases; a length it aliases is written as its value, said', () => {
  const cols = (more = {}) => ({ N: { modes: ['V'], values: { V: { 'Raw/1': 1, 'Raw/40': 40, Loose: 0.5, Shared: 8 } }, alias: {}, scopes: { 'Raw/1': ['ALL_SCOPES'] } },
    U: { modes: ['V'], values: { V: { Faint: 1, Mid: 40, Rim: 8, Edge: 8, Veil: { color: '#112233', opacity: { variable: 'Loose', collection: 'N' } }, ...more } }, alias: { V: { Faint: 'Raw/1', Mid: 'Raw/40', Rim: 'Shared', Edge: 'Shared' } },
      types: { Veil: 'COLOR' }, scopes: { Faint: ['OPACITY'], Mid: ['OPACITY'], Rim: ['OPACITY'], Edge: ['WIDTH_HEIGHT'] } } });
  const { files, report } = writeDtcg({ collections: cols() }, mkdtempSync(join(TEMP, 'dtcg-')));
  const of = (f) => files.find((x) => x.name === f).tokens, n = of('n/value.json').n, u = of('u/value.json').u, pick = (x) => [x.$type, x.$value];
  assert.deepEqual([n.raw['1'], n.raw['40'], n.loose].map(pick), [['number', 0.01], ['number', 0.4], ['number', 0.005]]);
  assert.deepEqual([u.faint, u.rim, u.edge].map(pick), [['number', '{n.raw.1}'], ['number', 0.08], ['dimension', '{n.shared}']]);
  assert.deepEqual(n.shared.$value, { value: 8, unit: 'px' });
  assert.deepEqual(report.unstated.gaps.map((g) => [g.at, g.kind]), [['U/Rim', 'alias']]);
  assert.equal(report.unstated.assisted['opacity-scale'], undefined);
});

test('a style bound to a weight the build maps to none is written as its value, said, and a number by name that aliases a length is its value too', () => {
  const odd = { collections: { T: { modes: ['V'], values: { V: { 'Weight/x': 'Bold Italic', 'Dim/opacity': 50, 'Raw/50': 50 } }, alias: { V: { 'Dim/opacity': 'Raw/50' } } } },
    textStyles: [{ name: 'Body', family: 'Inter', size: 16, weight: 'Bold Italic', lineHeight: 1.5, letterSpacing: 0, bound: { fontWeight: { collection: 'T', name: 'Weight/x' } } }] };
  const { files, report } = writeDtcg(odd, mkdtempSync(join(TEMP, 'dtcg-')));
  assert.deepEqual(report.unstated.gaps.map((g) => [g.at, g.kind]).filter(([, k]) => k === 'binding' || k === 'alias').sort(), [['Body fontWeight', 'binding'], ['T/Dim/opacity', 'alias']]);
  const t = files.find((x) => x.name.startsWith('t/')).tokens.t;
  assert.deepEqual([t.dim.opacity.$type, t.dim.opacity.$value], ['number', 0.5]);
});

test('an alias to a variable written as another kind, or as no weight, is its value, said', () => {
  const { files, report } = writeDtcg({ collections: { T: { modes: ['V'], values: { V: { 'Weight/a': 'Bold Italic', 'Weight/b': 'Bold Italic', 'Gap/s': 8, 'opacity/8': 8 } },
    alias: { V: { 'Weight/a': 'Weight/b', 'Gap/s': 'opacity/8' } }, scopes: { 'Gap/s': ['GAP'] } } } }, mkdtempSync(join(TEMP, 'dtcg-')));
  assert.deepEqual(files.find((x) => x.name.startsWith('t/')).tokens.t.gap.s.$value, { value: 8, unit: 'px' });
  assert.deepEqual(report.unstated.gaps.filter((g) => g.kind === 'alias').map((g) => g.at).sort(), ['T/Gap/s', 'T/Weight/a']);
});

test('a value read at the collection\'s own default, where a joined mode lacks it, is the one judged and written', () => {
  // (M is the other side\'s mode: it holds none of L\'s variables)
  const joined = { collections: { T: { remote: true, modes: ['L', 'M'], defaultMode: 'L', values: { L: { 'Weight/a': 'Bold', 'Dim/opacity': 50, 'Raw/50': 50 }, M: { Other: 3 } }, alias: { L: { 'Dim/opacity': 'Raw/50' } } } },
    textStyles: [{ name: 'Body', family: 'Inter', size: 16, weight: 'Bold', lineHeight: 1.5, letterSpacing: 0, bound: { fontWeight: { collection: 'T', name: 'Weight/a' } } }] };
  const r = toDtcgSnapshot(joined), v = (n) => r.collections[0].variables.find((x) => x.name === n).values;
  assert.deepEqual(v('Dim/opacity'), { L: 50, M: 50 });
  assert.equal(r.textStyles[0].bound.fontWeight?.name, 'Weight/a');
  assert.equal(r.unstated.gaps.filter((g) => g.kind === 'binding').length, 0);
});

test('a weight is one by its scope or by a text style that binds it, through its aliases, and only one neither reaches is marked as named', () => {
  const read = (type) => {
    const [a, b, c] = type === 'STRING' ? ['Bold', 'Medium', 'Light'] : [700, 500, 300];
    const r = toDtcgSnapshot({ collections: { T: { modes: ['V'], values: { V: { Strong: a, 'Body/Font weight': b, 'Weight/Mid': b, Plain: b, 'Weight/Font weight': c } }, alias: { V: { 'Body/Font weight': 'Weight/Mid', 'Weight/Mid': 'Plain' } }, scopes: { Strong: ['FONT_STYLE'] } } },
      textStyles: [{ name: 'Body', family: 'Inter', weight: 'Medium', size: 14, lineHeight: 1.5, bound: { fontWeight: { collection: 'T', name: 'Body/Font weight' } } }] });
    return [r.collections[0].variables.map((v) => DTCG.classify(v)), r.unstated.assisted['type-by-name'], r.textStyles[0].bound.fontWeight?.name];
  };
  for (const type of ['STRING', 'FLOAT']) assert.deepEqual(read(type), [Array(5).fill('fontWeight'), ['T/Weight/Font weight'], 'Body/Font weight'], type);
});

test('a weight bound to a variable the build writes as none is the style\'s own, and the binding is a named gap', () => {
  const r = toDtcgSnapshot({ collections: { T: { modes: ['V'], values: { V: { Size: 500 } }, alias: {}, scopes: { Size: ['WIDTH_HEIGHT'] } } },
    textStyles: [{ name: 'Body', family: 'Inter', weight: 'Medium', size: 14, lineHeight: 1.5, bound: { fontWeight: { collection: 'T', name: 'Size' } } }] });
  assert.equal(r.textStyles[0].bound.fontWeight, null);
  assert.deepEqual(r.unstated.gaps.map((g) => [g.at, g.kind]), [['Body fontWeight', 'binding']]);
});

test('a line height worked out from other text is written and marked, and one Figma states is not', () => {
  const style = (name, lineHeight, lineHeightSource) => ({ name, family: 'Inter', weight: 'Medium', size: 14, lineHeight, lineHeightSource, bound: {} });
  const r = toDtcgSnapshot({ collections: {}, textStyles: [style('Auto', 1.21, 'metric'), style('Set', 1.5, 'style'), style('Drawn', 1.2, 'measured')] });
  assert.deepEqual(r.textStyles.map((s) => s.lineHeight.value), [121, 150, 120]);
  assert.deepEqual(r.unstated.assisted, { 'line-height-by-metric': ['Auto'] });
});

// Use points into Mid, of one mode, whose variables alias Hues, of two: beside the alias Mid stores what it was in Light, where Figma read it.
const ledInto = ({ recorded = true, veil, use = {} }) => { const to = { id: 'v', collection: 'Hues', collectionId: 'C:Hues', modeId: '1:0', modes: 2, further: [] }, led = { tint: 'ink', dim: 'fade', gap: 'room' };
  const both = (Light) => ({ Light, Dark: Light });
  return { _meta: { plugin: '0.155.0' }, collections: {
    Use: { id: 'C:Use', modes: ['Light', 'Dark'], defaultMode: 'Light', values: both(veil ? { veil } : { see: 10 }), types: { veil: 'COLOR' }, alias: {}, aliasTo: {}, ...use },
    Mid: { id: 'C:Mid', modes: ['Value'], defaultMode: 'Value', values: { Value: { tint: '#ff0000', dim: 40, gap: 10 } }, types: { tint: 'COLOR' }, scopes: { gap: ['GAP'] }, alias: { Value: led }, ...(recorded && { aliasTo: { Value: Object.fromEntries(Object.keys(led).map((n) => [n, to])) } }) },
    Hues: { id: 'C:Hues', modes: ['Light', 'Dark'], modeIds: { Light: '1:0', Dark: '1:1' }, defaultMode: 'Light', values: { Light: { ink: '#ff0000', fade: 40, room: 10 }, Dark: { ink: '#00ff00', fade: 80, room: 30 } }, scopes: { room: ['GAP'] }, types: { ink: 'COLOR' }, alias: {}, aliasTo: {} } } }; };
const part = (variable) => ({ variable, collection: 'Mid' });
test('a value made of parts, and one written for want of a reference, has in each mode what its aliases lead to there, never the value stored beside them', () => {
  const made = (o) => { const r = toDtcgSnapshot(ledInto(o)); return [r.collections.find((c) => c.name === 'Use').variables[0].values, r.unstated.gaps.map((g) => [g.at, g.kind])]; };
  const drawn = (o) => { const [v, gaps] = made(o); return [v.Light, v.Dark, gaps]; };
  const rgba = (r, g, a) => figmaRgba(`rgb(${r} ${g} 0 / ${a})`);
  assert.deepEqual(drawn({ veil: { color: part('tint'), opacity: 40 } }), [rgba(255, 0, 0.4), rgba(0, 255, 0.4), []], 'its colour');
  assert.deepEqual(drawn({ veil: { color: '#ff0000', opacity: part('dim') } }), [rgba(255, 0, 0.4), rgba(255, 0, 0.8), []], 'its opacity');
  // (an opacity that aliases a length is written as its value: the length's in each mode)
  const see = { veil: null, use: { values: { Light: { see: 10 }, Dark: { see: 30 } }, types: {}, scopes: { see: ['OPACITY'] }, alias: { Light: { see: 'gap' }, Dark: { see: 'gap' } }, aliasTo: Object.fromEntries(['Light', 'Dark'].map((m) => [m, { see: { id: 'g', collection: 'Mid', collectionId: 'C:Mid', modeId: '0:0', modes: 1, further: ['Hues'] } }])) } };
  const stale = structuredClone(see); stale.use.values.Dark.see = 10;
  for (const o of [see, stale]) assert.deepEqual(made(o)[0], { Light: 10, Dark: 30 }, 'a whole value');
  // an older snapshot says no collection for Mid's alias: the value stored is given, and said not to be sure in Dark, where the one collection of that name holds another
  for (const veil of [{ color: part('tint'), opacity: 40 }, { color: '#ff0000', opacity: part('dim') }]) assert.deepEqual(toDtcgSnapshot(ledInto({ recorded: false, veil })).unstated.gaps.map((g) => [g.at, g.kind, /^made in Dark of/.test(g.why)]), [['Use/veil', 'alias', true]]);
});
test('the token build runs as a command over a store that records its aliases by id', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dtcg-cli-')); after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'tokens.json'), JSON.stringify(ledInto({ veil: { color: part('tint'), opacity: 40 } })));
  execFileSync(process.execPath, [fileURLToPath(new URL('./from-snapshot.mjs', import.meta.url)), join(dir, 'tokens.json'), join(dir, 'out')], { stdio: 'pipe' });
  assert.match(readFileSync(join(dir, 'out', 'use', 'dark.json'), 'utf8'), /#00ff00/);
});

test('a mode taken by its name in another collection, and one read as another library\'s, are marked', () => {
  const veil = { color: '#112233', opacity: { variable: 'Half', collection: 'Fade' } };
  const made = (fade) => toDtcgSnapshot({ collections: { Fade: fade, Use: { modes: ['Light', 'Dark'], values: { Light: { Veil: veil }, Dark: { Veil: veil } }, types: { Veil: 'COLOR' } } } }).unstated.assisted;
  assert.deepEqual(made({ modes: ['Light', 'Dark'], values: { Light: { Half: 50 }, Dark: { Half: 30 } } })['mode-by-name'], ['Use/Veil']);
  assert.equal(made({ modes: ['Only'], values: { Only: { Half: 50 } } })['mode-by-name'], undefined);
  const joined = toDtcgSnapshot({ collections: { R: { remote: true, modes: ['A', 'B'], defaultMode: 'A', values: { A: { Ink: '#112233' }, B: { Rim: '#445566' } } } } });
  assert.deepEqual(joined.unstated.assisted['joined-mode'], ['R/Ink']);
});
