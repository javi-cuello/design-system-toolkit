#!/usr/bin/env node
/* Executable checks for tools/tokens/dtcg.js — the whole pure layer.
 * Run: node tools/tokens/test-dtcg.js   (exits non-zero on any failure)
 * Fixture is generic and invented; no project data. */

var path = require('path');
var DTCG = require(path.join(__dirname, 'dtcg.js'));

var pass = 0, fail = 0;
function ok(label, cond, got) {
  if (cond) { pass++; return; }
  fail++;
  console.error('FAIL  ' + label + (got === undefined ? '' : '  got: ' + JSON.stringify(got)));
}
function eq(label, a, b) { ok(label, JSON.stringify(a) === JSON.stringify(b), a); }

/* ---- A1 names ---- */
eq('slug lowercases and hyphenates', DTCG.slug('Corner radius'), 'corner-radius');
eq('slug splits camel case', DTCG.slug('SemiBold'), 'semi-bold');
eq('slug strips punctuation that would break references', DTCG.slug('1_5'), '1-5');
eq('slug removes dots — they are path separators', DTCG.slug('1.5'), '1-5');
eq('a leading minus survives — it is a value, not punctuation', DTCG.slug('-1'), 'minus-1');
eq('minus only applies to numbers, not to stray dashes', DTCG.slug('-soft'), 'soft');
eq('pathFor nests on the slash', DTCG.pathFor('Global Scale', 'Corner radius/Full'), ['global-scale', 'corner-radius', 'full']);
eq('refFor wraps in braces with dots', DTCG.refFor(['a', 'b', 'c']), '{a.b.c}');

/* ---- A2 colour ---- */
var red = { r: 1, g: 0, b: 0, a: 1 };
eq('hex is six digits, never eight', DTCG.hexOf({ r: 1, g: 0, b: 0, a: 0.5 }), '#ff0000');
eq('object colour is the 2025.10 shape', DTCG.colorValue(red, 'object'),
  { colorSpace: 'srgb', components: [1, 0, 0], alpha: 1, hex: '#ff0000' });
eq('hex format carries alpha as eight digits', DTCG.colorValue({ r: 1, g: 0, b: 0, a: 0.5 }, 'hex'), '#ff000080');
eq('hex format drops alpha when opaque', DTCG.colorValue(red, 'hex'), '#ff0000');
eq('alpha defaults to 1 when absent', DTCG.colorValue({ r: 0, g: 0, b: 0 }, 'object').alpha, 1);

/* ---- A3 dimension ---- */
eq('dimension is an object, not a number', DTCG.dimension(16, 'px'), { value: 16, unit: 'px' });
eq('rem divides by the root size', DTCG.dimension(24, 'rem', 16), { value: 1.5, unit: 'rem' });
eq('rem honours a non-16 root', DTCG.dimension(20, 'rem', 10), { value: 2, unit: 'rem' });

/* ---- A4 font weight ---- */
eq('spaced display weight maps to a number', DTCG.fontWeight('Semi Bold'), 600);
eq('camel display weight maps to the same number', DTCG.fontWeight('SemiBold'), 600);
eq('regular is 400', DTCG.fontWeight('Regular'), 400);
eq('a lowercase run-together weight maps too (a variable holding "semibold" was skipped)', DTCG.fontWeight('semibold'), 600);
eq('extra-bold spelled three ways is one weight', [DTCG.fontWeight('ExtraBold'), DTCG.fontWeight('extrabold'), DTCG.fontWeight('Extra Bold')].join(), '800,800,800');
eq('numeric weights pass through', DTCG.fontWeight('700'), 700);
eq('out-of-range numeric is rejected', DTCG.fontWeight('1400'), null);
eq('unknown weight is rejected, not guessed', DTCG.fontWeight('Chonky'), null);

/* ---- A5 classification ---- */
eq('colour variables are colour', DTCG.classify({ name: 'Palette/Blue/4', type: 'COLOR' }), 'color');
eq('floats are dimensions by default', DTCG.classify({ name: 'Spacing/8', type: 'FLOAT' }), 'dimension');
eq('opacity floats are numbers', DTCG.classify({ name: 'Opacity/50', type: 'FLOAT' }), 'number');
eq('font family strings are fontFamily', DTCG.classify({ name: 'Font/Family/Text', type: 'STRING' }), 'fontFamily');
eq('font weight strings are fontWeight', DTCG.classify({ name: 'Font/Weight/Medium', type: 'STRING' }), 'fontWeight');
eq('other strings have no DTCG type', DTCG.classify({ name: 'Symbols/euro', type: 'STRING' }), 'unsupported');
eq('booleans have no DTCG type', DTCG.classify({ name: 'Flags/beta', type: 'BOOLEAN' }), 'unsupported');
// the variable's scopes say its kind before its name; the name only where they name none, and that is a guess
eq('a number scoped to opacity alone is a number, whatever its name', DTCG.classify({ name: 'State/Disabled', type: 'FLOAT', scopes: ['OPACITY'] }), 'number');
eq('…and one named opacity, scoped to a length, is a length', DTCG.classify({ name: 'Opacity/Ring', type: 'FLOAT', scopes: ['STROKE_FLOAT'] }), 'dimension');
eq('a string named a family, scoped to text, is no family; one scoped to a family is, whatever its name', [DTCG.classify({ name: 'Label/family', type: 'STRING', scopes: ['TEXT_CONTENT'] }), DTCG.classify({ name: 'Brand/Face', type: 'STRING', scopes: ['FONT_FAMILY'] })].join(), 'unsupported,fontFamily');
eq('with no scopes, or every scope, the name decides, said as a guess; scopes that name the kind are no guess',
  [{ name: 'Opacity/50', type: 'FLOAT' }, { name: 'Font/Family/Text', type: 'STRING', scopes: ['ALL_SCOPES'] }, { name: 'Spacing/8', type: 'FLOAT' }, { name: 'Opacity/50', type: 'FLOAT', scopes: ['OPACITY'] }].map(DTCG.typedByName).join(), 'true,true,false,false');
eq('a group hint overrides the heuristic',DTCG.classify({ name: 'Blur/32', type: 'FLOAT' }, { groups: { Blur: 'number' } }), 'number');

/* ---- A6 opacity scale ---- */
eq('a 0-100 group is detected as percent', DTCG.opacityScale([0, 4, 50]), 100);
eq('a 0-1 group is left alone', DTCG.opacityScale([0, 0.04, 0.5]), 1);
eq('an explicit scale wins over detection', DTCG.opacityScale([0, 4, 50], 'unit'), 1);

// Figma reads a number bound to an opacity as a percent whatever its size: the scope settles the unit, not the group's
// largest value, and only one with no scope to say is judged by its group, marked
var faint = DTCG.buildFiles({ collections: [{ name: 'Fade', modes: ['Value'], variables: [
  { name: 'Hint', type: 'FLOAT', scopes: ['OPACITY'], values: { Value: 0.5 } }, { name: 'Trace', type: 'FLOAT', scopes: ['OPACITY'], values: { Value: 1 } },
  { name: 'Opacity/Half', type: 'FLOAT', values: { Value: 0.6 } }, { name: 'Opacity/None', type: 'FLOAT', values: { Value: 0 } }] }] }, {});
eq('a number scoped to opacity is a percent, however small', [faint.files[0].tokens.fade.hint.$value, faint.files[0].tokens.fade.trace.$value], [0.005, 0.01]);
eq('one with no scope keeps its group\'s scale, marked; nought is nought in either', [faint.files[0].tokens.fade.opacity.half.$value, faint.report.unstated.assisted['opacity-scale']], [0.6, ['Fade/Opacity/Half']]);
var mixed = DTCG.buildCollection({ name: 'Fade', variables: [{ name: 'Half', type: 'FLOAT', scopes: ['OPACITY'], values: { V: 50 } }, { name: 'Opacity/Old', type: 'FLOAT', values: { V: 0.4 } }] }, 'V');
eq('a percent on record does not set the scale of one that is not', [mixed.tokens.fade.half.$value, mixed.tokens.fade.opacity.old.$value], [0.5, 0.4]);

/* ---- modes two collections share ---- */
var pair = function (modes, def) { return DTCG.buildFiles({ collections: [{ name: 'Base', modes: ['Light', 'Dark Mode'], defaultMode: 'Light', variables: [{ name: 'Gap', type: 'FLOAT', values: { Light: 1, 'Dark Mode': 2 } }] },
  { name: 'Theme', modes: modes, defaultMode: def, variables: [{ name: 'Rim', type: 'FLOAT', values: { Light: 3, 'Dark Mode': 4, 'dark-mode': 5 } }] }] }, {}).report.unstated; };
eq('modes of one name on two collections say nothing', pair(['Light', 'Dark Mode'], 'Light'), { gaps: [], assisted: {} });
eq('modes joined by spelling alone are marked', pair(['Light', 'dark-mode'], 'Light').assisted, { 'mode-by-slug': ['Theme/dark-mode'] });
eq('a recorded default the shared axis does not start at is a gap', pair(['Light', 'Dark Mode'], 'Dark Mode').gaps.map(function (g) { return [g.at, g.kind]; }), [['Theme', 'default-mode']]);

/* ---- fixture: two collections, aliases across them ---- */
var snapshot = {
  collections: [
    {
      name: 'Primitive Scale', modes: ['Value'],
      variables: [
        { name: 'Palette/Blue/4', type: 'COLOR', hidden: true, values: { Value: { r: 0, g: 0, b: 1, a: 1 } } },
        { name: 'Spacing/8', type: 'FLOAT', hidden: true, values: { Value: 8 } },
        { name: 'Opacity/50', type: 'FLOAT', hidden: true, values: { Value: 50 } },
        { name: 'Font/Family/Text', type: 'STRING', hidden: true, values: { Value: 'Example Sans' } },
        { name: 'Font/Weight/Semi Bold', type: 'STRING', hidden: true, values: { Value: 'Semi Bold' } },
        { name: 'Symbols/euro', type: 'STRING', hidden: true, values: { Value: '€' } }
      ]
    },
    {
      name: 'Semantic', modes: ['Light', 'Dark'],
      variables: [
        {
          name: 'Background/base', type: 'COLOR', hidden: false, description: 'Page background',
          values: {
            Light: { alias: { collection: 'Primitive Scale', name: 'Palette/Blue/4' } },
            Dark: { alias: { collection: 'Primitive Scale', name: 'Palette/Blue/4' } }
          }
        }
      ]
    }
  ],
  textStyles: [
    {
      name: 'Heading/lg', fontFamily: 'Example Sans', fontWeight: 'SemiBold', fontSize: 32,
      lineHeight: { unit: 'PERCENT', value: 115 }, letterSpacing: { unit: 'PERCENT', value: -2 },
      bound: {
        fontFamily: { collection: 'Primitive Scale', name: 'Font/Family/Text' },
        fontSize: null, fontWeight: null
      }
    },
    {
      name: 'Body/md', fontFamily: 'Example Sans', fontWeight: 'Regular', fontSize: 16,
      lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PERCENT', value: 0 },
      bound: { fontFamily: null, fontSize: null, fontWeight: null }
    }
  ],
  effectStyleCount: 11
};

var built = DTCG.buildFiles(snapshot, { colorFormat: 'object', unit: 'px' });
var byName = {};
built.files.forEach(function (f) { byName[f.name] = f.tokens; });

/* ---- A7 files and modes ---- */
eq('a single-mode collection still gets a folder', DTCG.fileName('Primitive Scale', 'Value', true), 'primitive-scale/value.json');
eq('a mode is a file inside its collection folder', DTCG.fileName('Semantic', 'Light', false), 'semantic/light.json');
ok('one file per collection per mode, plus text styles',
  built.files.length === 4 && byName['primitive-scale/value.json'] && byName['semantic/light.json'] &&
  byName['semantic/dark.json'] && byName['text-style/value.json'],
  built.files.map(function (f) { return f.name; }));

/* ---- A8 token shape ---- */
var blue = byName['primitive-scale/value.json']['primitive-scale'].palette.blue['4'];
eq('a colour token carries $type and $value', [blue.$type, blue.$value.hex], ['color', '#0000ff']);
eq('spacing became a dimension object', byName['primitive-scale/value.json']['primitive-scale'].spacing['8'].$value, { value: 8, unit: 'px' });
eq('percent opacity became a unit number', byName['primitive-scale/value.json']['primitive-scale'].opacity['50'].$value, 0.5);
eq('the display weight became 600', byName['primitive-scale/value.json']['primitive-scale'].font.weight['semi-bold'].$value, 600);
ok('the untyped string was skipped, not invented',
  byName['primitive-scale/value.json']['primitive-scale'].symbols === undefined);
ok('and skipping it was reported',
  built.report.skipped.some(function (s) { return /euro/.test(s.name); }), built.report.skipped);
eq('provenance rides in $extensions',
  byName['primitive-scale/value.json']['primitive-scale'].spacing['8'].$extensions['com.figma.variables'].hiddenFromPublishing, true);
eq('descriptions survive', byName['semantic/light.json'].semantic.background.base.$description, 'Page background');

/* ---- A9 aliases become references, never resolved values ---- */
eq('an alias exports as a DTCG reference',
  byName['semantic/light.json'].semantic.background.base.$value, '{primitive-scale.palette.blue.4}');
ok('the reference is identical in both modes — the mode is in the file, not the path',
  byName['semantic/dark.json'].semantic.background.base.$value ===
  byName['semantic/light.json'].semantic.background.base.$value);

/* ---- A10 typography ---- */
var h = byName['text-style/value.json']['text-style'].heading.lg;
eq('typography is a composite token', h.$type, 'typography');
eq('a bound family exports as a reference', h.$value.fontFamily, '{primitive-scale.font.family.text}');
eq('an unbound size exports as a dimension', h.$value.fontSize, { value: 32, unit: 'px' });
eq('percent line height becomes a unitless multiplier', h.$value.lineHeight, 1.15);
eq('percent letter spacing resolves against the font size', h.$value.letterSpacing, { value: -0.64, unit: 'px' });
eq('the camel weight became 600 here too', h.$value.fontWeight, 600);
// 2026-11-04: a size bound by mode got the tracking of one mode's size in px
var boundLs = DTCG.typographyToken({ name: 'Display/md', fontFamily: 'Inter', fontWeight: 'Medium', fontSize: 72,
  lineHeight: { unit: 'PERCENT', value: 100 }, letterSpacing: { unit: 'PERCENT', value: -2 },
  bound: { fontFamily: null, fontSize: { collection: 'Type', name: 'Display/size' }, fontWeight: null } }, {}).token;
eq('percent tracking on a bound size rides along as a fraction of it', boundLs.$extensions['com.figma.variables'], { letterSpacingEm: -0.02 });
ok('an unbound size carries no tracking extension', !h.$extensions);
var body = byName['text-style/value.json']['text-style'].body.md;
ok('AUTO line height is omitted, not faked', body.$value.lineHeight === undefined, body.$value);
ok('and omitting it was reported',
  built.report.unstated.gaps.some(function (w) { return /AUTO/.test(w.why); }), built.report.unstated);
// DTCG 2025.10 §9.8: the five members, all required, nothing else
var noTracking = DTCG.typographyToken({ name: 'Plain', fontFamily: 'Inter', fontWeight: 'Regular', fontSize: 16,
  lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PERCENT', value: 0 } }, {}).token;
eq('a style with no tracking still carries letterSpacing, as zero', noTracking.$value.letterSpacing, { value: 0, unit: 'px' });
eq('and its value holds exactly the spec\'s five members', Object.keys(noTracking.$value).sort(),
  ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight']);

/* ---- A11 resolutions ---- */
eq('one resolution per mode permutation', built.resolutions.map(function (b) { return b.name; }), ['light', 'dark']);
ok('every resolution carries the single-mode files',
  built.resolutions.every(function (b) {
    return b.sources.indexOf('primitive-scale/value.json') !== -1 && b.sources.indexOf('text-style/value.json') !== -1;
  }), built.resolutions);
ok('and never two files of the same collection',
  built.resolutions.every(function (b) {
    return !(b.sources.indexOf('semantic/light.json') !== -1 && b.sources.indexOf('semantic/dark.json') !== -1);
  }), built.resolutions);

/* two genuinely different mode axes multiply */
var twoAxesIn = [
  { collection: 'A', single: false, variants: [{ mode: 'Light', file: 'a/light.json' }, { mode: 'Dark', file: 'a/dark.json' }] },
  { collection: 'B', single: false, variants: [{ mode: 'One', file: 'b/one.json' }, { mode: 'Two', file: 'b/two.json' }] }
];
eq('two distinct mode axes produce their cartesian product',
  DTCG.resolutions(twoAxesIn).map(function (b) { return b.name; }), ['light-one', 'light-two', 'dark-one', 'dark-two']);

/* ---- A11b two collections sharing a mode set are ONE axis (regression) ---- */
var sharedIn = [
  { collection: 'Primitive', single: false, variants: [{ mode: 'Light', file: 'p/light.json' }, { mode: 'Dark', file: 'p/dark.json' }] },
  { collection: 'Semantic', single: false, variants: [{ mode: 'Light', file: 's/light.json' }, { mode: 'Dark', file: 's/dark.json' }] },
  { collection: 'Brand', single: false, variants: [{ mode: 'One', file: 'b/one.json' }, { mode: 'Two', file: 'b/two.json' }] }
];
// the reference check over the axes agrees with the one over the list, without listing it (a library with a dozen
// mode collections has millions of resolutions)
(function () {
  var g = { fixed: [], axes: [{ steps: [{ mode: 'Light', files: ['a/light.json'] }, { mode: 'Dark', files: ['a/dark.json'] }] }, { steps: [{ mode: 'One', files: ['b/one.json'] }, { mode: 'Two', files: ['b/two.json'] }] }] };
  var tok = function (v) { return { $value: v }; };
  // dark reads x, which axis B defines in One only: it fails in dark-two; y, which B defines in both, never fails
  var files = { 'a/light.json': { c: tok('#fff') }, 'a/dark.json': { c: tok('{x}'), d: tok('{y}') }, 'b/one.json': { x: tok('#000'), y: tok('#111') }, 'b/two.json': { y: tok('#222') } };
  var byList = DTCG.verifyReferences(files, DTCG.resolutions(twoAxesIn)), byAxes = DTCG.verifyReferences(files, g);
  eq('the axes check counts the resolutions, agrees with the list, and names a resolution it fails in',
    [byAxes.builds, byAxes.ok, byAxes.dangling], [byList.builds, byList.ok, [{ build: 'dark-two', reference: 'x' }]]);
  eq('…as the list names it', byList.dangling, [{ build: 'dark-two', reference: 'x' }]);
})();
var shared = DTCG.resolutions(sharedIn);
eq('collections sharing a mode set share an axis — 2x2, not 2x2x2',
  shared.map(function (b) { return b.name; }), ['light-one', 'light-two', 'dark-one', 'dark-two']);
eq('and the shared step carries both collections’ files for that mode',
  shared[0].sources, ['p/light.json', 's/light.json', 'b/one.json']);
ok('no resolution ever mixes Light from one tier with Dark from another',
  shared.every(function (b) {
    return !(b.sources.indexOf('p/light.json') !== -1 && b.sources.indexOf('s/dark.json') !== -1) &&
           !(b.sources.indexOf('p/dark.json') !== -1 && b.sources.indexOf('s/light.json') !== -1);
  }), shared);

/* ---- A11c the resolver: DTCG Resolver Module 2025.10 ---- */
var res = DTCG.buildResolver([{ collection: 'Scale', single: true, variants: [{ mode: null, file: 'scale/value.json' }] }].concat(sharedIn));
eq('the resolver names the module version its schema pins', res.version, '2025.10');
eq('the single-mode files are one set, referenced relative to the resolver',
  res.sets.base.sources, [{ $ref: 'scale/value.json' }]);
eq('one modifier per axis, named by the collections that move on it',
  Object.keys(res.modifiers), ['primitive+semantic', 'brand']);
eq('a shared axis lists every collection\'s file for each mode, contexts keyed by the slugged mode',
  res.modifiers['primitive+semantic'].contexts, { light: [{ $ref: 'p/light.json' }, { $ref: 's/light.json' }], dark: [{ $ref: 'p/dark.json' }, { $ref: 's/dark.json' }] });
eq('the default is the first collection\'s first mode, and is one of the contexts',
  [res.modifiers['primitive+semantic']['default'], res.modifiers.brand['default']], ['light', 'one']);
eq('the resolution order is the set, then each modifier',
  res.resolutionOrder, [{ $ref: '#/sets/base' }, { $ref: '#/modifiers/primitive+semantic' }, { $ref: '#/modifiers/brand' }]);
ok('no reference is absolute', JSON.stringify(res).indexOf('"$ref":"/') === -1, res);
var stylesOnly = DTCG.buildResolver([{ collection: 'text-style', single: true, variants: [{ mode: null, file: 'text-style/value.json' }] }]);
ok('styles only: one set, no modifiers', !stylesOnly.modifiers && stylesOnly.resolutionOrder.length === 1, stylesOnly);
var modesOnly = DTCG.buildResolver(twoAxesIn);
ok('nothing single-mode: no empty set', !modesOnly.sets && modesOnly.resolutionOrder.length === 2, modesOnly);
// a second collection ordering the shared modes differently does not move the default
var reordered = DTCG.buildResolver([sharedIn[0], { collection: 'Semantic', single: false, variants: [{ mode: 'Dark', file: 's/dark.json' }, { mode: 'Light', file: 's/light.json' }] }]);
eq('the default follows the first collection, whatever order the next one keeps',
  reordered.modifiers['primitive+semantic']['default'], 'light');

// Figma's default mode, recorded by the snapshot (defaultMode), is the modifier's default wherever the collection lists
// it: a collection's first mode by name need not be its base, and a reader taking the files' (alphabetical) order got the wrong one
var byDefault = DTCG.buildResolver([{ collection: 'Brand', single: false, defaultMode: 'Light', variants: [{ mode: 'Accent', file: 'brand/accent.json' }, { mode: 'Light', file: 'brand/light.json' }] }]);
eq('the default is the mode Figma records as the collection\'s default, not its first',
  byDefault.modifiers.brand['default'], 'light');
var brand = { collections: [{ name: 'Brand', modes: ['Accent', 'Light'], defaultMode: 'Light', variables: [{ name: 'Stroke/width', type: 'FLOAT', values: { 'Accent': 1, Light: 2 } }] }] };
var withDefault = DTCG.buildFiles(brand, {});
eq('buildFiles carries a collection\'s defaultMode to its modifier', withDefault.resolver.modifiers.brand['default'], 'light');
ok('and says nothing of a default it was given', !withDefault.report.unstated.assisted['first-mode-as-default'], withDefault.report.unstated);
var noDefault = DTCG.buildFiles({ collections: [{ name: 'Brand', modes: ['Accent', 'Light'], variables: brand.collections[0].variables }] }, {});
eq('a collection with no recorded default takes its first mode in Figma\'s order', noDefault.resolver.modifiers.brand['default'], 'accent');
// the marker a reader trusts the default by: an export from before defaultMode was recorded carries only Figma's first mode
eq('a recorded default is marked as recorded, under the export\'s own $extensions key',
  withDefault.resolver.modifiers.brand.$extensions, { 'com.figma.variables': { defaultMode: 'Light' } });
ok('an unrecorded one is not', noDefault.resolver.modifiers.brand.$extensions === undefined, noDefault.resolver.modifiers.brand);
ok('and says so, naming the collection', noDefault.report.unstated.assisted['first-mode-as-default'].indexOf('Brand') !== -1, noDefault.report.unstated);

/* ---- A12 effects are declared missing, not silently dropped ---- */
ok('the effect styles this version does not export are reported',
  built.report.notExported.length === 1 && built.report.notExported[0].count === 11,
  built.report.notExported);


/* ---- A13 colliding names are reported, never overwritten ---- */
var collide = DTCG.buildCollection({
  name: 'Scale', modes: ['Value'],
  variables: [
    { name: 'Offset/1', type: 'FLOAT', values: { Value: 1 } },
    { name: 'Offset/-1', type: 'FLOAT', values: { Value: -1 } },
    { name: 'Offset/_1', type: 'FLOAT', values: { Value: 99 } }
  ]
}, 'Value', {});
eq('a negative sibling gets its own path', collide.tokens.scale.offset['minus-1'].$value, { value: -1, unit: 'px' });
eq('the positive one is untouched', collide.tokens.scale.offset['1'].$value, { value: 1, unit: 'px' });
ok('a genuine collision is skipped, not written over',
  collide.skipped.length === 1 && /collides/.test(collide.skipped[0].reason), collide.skipped);
eq('and the first token of the pair survives intact', collide.tokens.scale.offset['1'].$value, { value: 1, unit: 'px' });


/* ---- A14 lossy renames are reported; ordinary case/space changes are not ---- */
ok('a space-only difference is not a lossy rename', !DTCG.isLossy('Semi Bold'));
ok('a plain word is not a lossy rename', !DTCG.isLossy('Blue'));
ok('an existing hyphen is not a rename — it maps to itself', !DTCG.isLossy('8-anchor'));
ok('nor is a hyphen mid-name', !DTCG.isLossy('primary-translucent'));
eq('a whole hyphenated path reports nothing', DTCG.renamedSegments('Colour/Background/AI/hue-1'), []);
ok('an underscore is lossy — it collapses to a hyphen', DTCG.isLossy('1_5'));
ok('a leading sign is lossy — it gets spelled out', DTCG.isLossy('-1'));
eq('only the lossy segment is named', DTCG.renamedSegments('Effects/Shadow/Position/-1'), ['-1']);
eq('a wholly ordinary name reports nothing', DTCG.renamedSegments('Font/Weight/Semi Bold'), []);

var parity = DTCG.buildFiles({
  collections: [{
    name: 'Scale', modes: ['Light', 'Dark'],
    variables: [
      { name: 'Stroke/1_5', type: 'FLOAT', values: { Light: 1.5, Dark: 1.5 } },
      { name: 'Spacing/8', type: 'FLOAT', values: { Light: 8, Dark: 8 } }
    ]
  }], textStyles: [], effectStyleCount: 0
}, {});
eq('the report names the Figma name and the path it became',
  parity.report.renamed.map(function (r) { return r.name + ' -> ' + r.path; }), ['Stroke/1_5 -> scale.stroke.1-5']);
ok('a rename is reported once, not once per mode', parity.report.renamed.length === 1, parity.report.renamed);


/* ---- A19 effect styles export as shadow tokens, inner layers included ---- */
var fxSnapshot = [
  { name: 'Elevation/drop', effects: [
    { type: 'DROP_SHADOW', visible: true, color: { r: 0, g: 0, b: 0, a: 0.1 },
      offset: { x: 0, y: 2 }, radius: 4, spread: 0,
      bound: { color: { collection: 'Semantic', name: 'Shadow/soft' } } }
  ] },
  { name: 'Elevation/inner', effects: [
    { type: 'INNER_SHADOW', visible: true, color: { r: 1, g: 1, b: 1, a: 0.2 },
      offset: { x: 0, y: 2 }, radius: 4, spread: 0, bound: {} }
  ] },
  { name: 'Elevation/composite', effects: [
    { type: 'DROP_SHADOW', visible: true, color: { r: 0, g: 0, b: 0, a: 0.1 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0, bound: {} },
    { type: 'INNER_SHADOW', visible: true, color: { r: 1, g: 1, b: 1, a: 0.2 }, offset: { x: 0, y: 2 }, radius: 4, spread: 0, bound: {} }
  ] },
  { name: 'Elevation/hidden', effects: [
    { type: 'DROP_SHADOW', visible: false, color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 0 }, radius: 0, spread: 0, bound: {} }
  ] },
  { name: 'Elevation/blur', effects: [
    { type: 'LAYER_BLUR', visible: true, radius: 8, bound: {} }
  ] }
];
var fx = DTCG.buildEffectStyles(fxSnapshot, {});
var drop = fx.tokens['effect-style'].elevation.drop;
eq('a drop shadow is a shadow token', drop.$type, 'shadow');
eq('a bound colour stays a reference', drop.$value.color, '{semantic.shadow.soft}');
eq('an unbound offset becomes a dimension', drop.$value.offsetY, { value: 2, unit: 'px' });
ok('a drop shadow carries no inset', drop.$value.inset === undefined, drop.$value);

var inner = fx.tokens['effect-style'].elevation.inner;
eq('an inner shadow carries inset', inner.$value.inset, true);
ok('inset is DTCG 2025.10, so nothing is mirrored into $extensions', inner.$extensions === undefined, inner.$extensions);

var comp = fx.tokens['effect-style'].elevation.composite;
ok('a layered style is an array', Array.isArray(comp.$value) && comp.$value.length === 2, comp.$value);
eq('with inset on the layer that needs it, listed top first: Figma paints its last effect on top, CSS its first',
  comp.$value.map(function (l) { return !!l.inset; }), [true, false]);

ok('a hidden layer is dropped and reported', fx.tokens['effect-style'].elevation.hidden === undefined &&
  fx.warnings.some(function (w) { return /hidden/.test(w.reason); }), fx.warnings);
ok('a non-shadow effect is reported, never invented',
  fx.tokens['effect-style'].elevation.blur === undefined &&
  fx.warnings.some(function (w) { return /LAYER_BLUR/.test(w.reason); }), fx.warnings);
ok('a style with nothing expressible is skipped, not emitted empty',
  fx.skipped.length === 2, fx.skipped);

/* ---- A23 the kind segment can sit anywhere in the name ---- */
eq('a trailing family segment is fontFamily', DTCG.classify({ name: 'Label/md/family', type: 'STRING' }), 'fontFamily');
eq('a trailing weight segment is fontWeight', DTCG.classify({ name: 'Label/md/weight', type: 'STRING' }), 'fontWeight');
eq('a trailing opacity segment is a number', DTCG.classify({ name: 'State/Disabled/opacity', type: 'FLOAT' }), 'number');
eq('a leading opacity segment still is', DTCG.classify({ name: 'Opacity/disabled', type: 'FLOAT' }), 'number');
var opa = DTCG.buildCollection({ name: 'State', modes: ['Value'], variables: [
  { name: 'State/Disabled/opacity', type: 'FLOAT', values: { Value: 50 } },
  { name: 'State/Focus/stroke-width', type: 'FLOAT', values: { Value: 2 } }
] }, 'Value', { noExtensions: true });
eq('a 0–100 opacity under a nested name lands as a unit number, not a dimension',
  opa.tokens.state.state.disabled.opacity, { $type: 'number', $value: 0.5 });
eq('its dimension neighbour is untouched', opa.tokens.state.state.focus['stroke-width'].$value, { value: 2, unit: 'px' });

/* ---- A24 an AUTO line height that reaches the converter unmeasured is omitted (the snapshot plugin measures
   AUTO and from-snapshot.mjs passes it as PERCENT; the retired live collector's MEASURED unit has no producer) ---- */
var unmeasured = DTCG.typographyToken({ name: 'Body', fontFamily: 'Example Sans', fontWeight: 'Regular', fontSize: 16,
  lineHeight: { unit: 'AUTO' }, letterSpacing: { unit: 'PERCENT', value: 0 } });
ok('an AUTO the collector could not measure is omitted and says so',
  unmeasured.token.$value.lineHeight === undefined && /could not be measured/.test(unmeasured.gaps[0].why), unmeasured.gaps);
var poster = { name: 'Body', fontFamily: 'Example Sans', fontWeight: 'Poster', fontSize: 16, lineHeight: { unit: 'PERCENT', value: 150 }, letterSpacing: { unit: 'PERCENT', value: 0 } };
var unweighed = DTCG.typographyToken(poster), unweighedSaid = DTCG.buildFiles({ collections: [], textStyles: [poster] }, {}).report.unstated;
ok('a weight that is none DTCG knows is a gap, and no weight is written in its place',
  !('fontWeight' in unweighed.token.$value) && unweighed.gaps.length === 1 && unweighed.gaps[0].at === 'Body' && unweighed.gaps[0].kind === 'font-weight'
    && JSON.stringify(unweighedSaid) === JSON.stringify({ gaps: unweighed.gaps, assisted: {} }), [unweighed, unweighedSaid]);
var LS0 = { unit: 'PERCENT', value: 0 }, LH = { unit: 'PERCENT', value: 150 };
var faced = function (w) { var t = DTCG.typographyToken({ name: 'Body', fontFamily: 'Example Sans', fontWeight: w, fontSize: 16, lineHeight: LH, letterSpacing: LS0 }); return [t.token.$value.fontWeight, t.gaps.map(function (g) { return g.kind; }).join()]; };
eq('a slanted face keeps its weight, and the slant the token cannot say is a gap', ['Italic', 'Bold Italic', 'SemiBoldItalic', 'Bold', 'Poster Italic'].map(faced),
  [[400, 'font-style'], [700, 'font-style'], [600, 'font-style'], [700, ''], [undefined, 'font-style,font-weight']]);
var bare = DTCG.typographyToken({ name: 'Body', fontWeight: 'Regular', lineHeight: LH, letterSpacing: null });
eq('a family, size or tracking that could not be read is omitted and named, never "undefined", null or 0',
  [Object.keys(bare.token.$value).filter(function (k) { return k !== 'lineHeight'; }), bare.gaps.map(function (g) { return g.kind; })], [['fontWeight'], ['font-family', 'font-size', 'letter-spacing']]);
var cast = function (o) { return DTCG.shadowToken({ name: 'Raised', effects: [Object.assign({ type: 'DROP_SHADOW', color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 1 }, radius: 2, spread: 0 }, o)] }, {}); };
eq('a shadow number that could not be read leaves the style unwritten, named; a zero and a bound one do not',
  [cast({}), cast({ spread: undefined, bound: { spread: { collection: 'C', name: 's' } } }), cast({ spread: undefined }), cast({ offset: { y: 1 } }), cast({ radius: null })].map(function (t) { return [!!t.token, t.gap ? t.gap.why.split(' of ')[0] : '']; }),
  [[true, ''], [true, ''], [false, 'the spread'], [false, 'the offsetX'], [false, 'the radius']]);
var valueless = DTCG.buildFiles({ collections: [{ name: 'Space', modes: ['A', 'B'], defaultMode: 'A', variables: [{ name: 'gap', type: 'FLOAT', values: { A: 4 } }] }] }, {});
eq('a variable with no value in a mode is a gap naming both, and that mode holds no token for it',
  [valueless.report.unstated.gaps, JSON.stringify(valueless.files[1].tokens)], [[{ at: 'Space/gap', kind: 'no-value', why: 'no value in mode B' }], '{}']);

/* ---- A25 colour styles: solid → color, linear gradient → gradient, the rest reported ---- */
var ps = DTCG.buildPaintStyles([
  { name: 'Background/Main/base', paints: [{ type: 'SOLID', color: { r: 1, g: 1, b: 1, a: 1 }, bound: { color: { collection: 'Semantic', name: 'Background/Neutral/base' } } }] },
  { name: 'Background/Intro/pink', paints: [{ type: 'GRADIENT_LINEAR', angle: 180, stops: [
    { position: 0.5, color: { r: 1, g: 0.9, b: 0.97, a: 1 }, bound: { color: { collection: 'Semantic', name: 'Background/Supportive/Pink/soft' } } },
    { position: 1, color: { r: 1, g: 0.78, b: 0.95, a: 1 }, bound: { color: null } }
  ] }] },
  { name: 'Background/Radial', paints: [{ type: 'GRADIENT_RADIAL' }] },
  { name: 'Background/Photo', paints: [{ type: 'IMAGE' }] }
], { colorFormat: 'hex' });
eq('a bound solid is a color reference', ps.tokens['color-style'].background.main.base,
  { $type: 'color', $value: '{semantic.background.neutral.base}' });
var grad = ps.tokens['color-style'].background.intro.pink;
eq('a linear gradient is DTCG gradient stops, bound where bound, literal where not', grad.$value,
  [{ color: '{semantic.background.supportive.pink.soft}', position: 0.5 }, { color: '#ffc7f2', position: 1 }]);
eq('the angle rides in $extensions because the type has no direction', grad.$extensions['com.figma.variables'].angle, 180);
eq('radial and image paints are reported, never invented', ps.skipped.map(function (k) { return k.name; }),
  ['Background/Radial', 'Background/Photo']);
var withPaints = DTCG.buildFiles({ collections: [], paintStyles: [{ name: 'A/b', paints: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 } }] }] }, {});
eq('colour styles get their own folder and a single-mode axis', withPaints.files[0].name, 'color-style/value.json');
var optedOut = DTCG.buildFiles({ collections: [], paintStyles: [], paintStyleCount: 4 }, {});
ok('opting out is reported with the count', optedOut.report.notExported.some(function (n) { return /colour styles/.test(n.what) && n.count === 4; }), optedOut.report);

/* ---- verifyReferences: each reference resolves inside each build that reads it ---- */
var vfiles = {
  'prim/light.json': { prim: { a: { $type: 'color', $value: '#000000' }, b: { $type: 'color', $value: '#111111' } } },
  'prim/dark.json': { prim: { a: { $type: 'color', $value: '#ffffff' } } },
  'sem/value.json': { sem: { x: { $type: 'color', $value: '{prim.a}' }, y: { $type: 'shadow', $value: [{ color: '{prim.b}' }] } } }
};
var vman = [{ name: 'light', sources: ['prim/light.json', 'sem/value.json'] }, { name: 'dark', sources: ['prim/dark.json', 'sem/value.json'] }];
var vr = DTCG.verifyReferences(vfiles, vman);
eq('a reference resolving only in another build is dangling in this one, nested values included', vr,
  { builds: 2, dangling: [{ build: 'dark', reference: 'prim.b' }], ok: false });
vfiles['prim/dark.json'].prim.b = { $type: 'color', $value: '#eeeeee' };
eq('resolved in every build is ok', DTCG.verifyReferences(vfiles, vman), { builds: 2, dangling: [], ok: true });
var threw = false; try { DTCG.verifyReferences(vfiles, { builds: vman }); } catch (e) { threw = e instanceof TypeError; }
ok('the old { builds } call is refused, never a silent pass', threw);
var twice = { 'p/value.json': { p: { a: { $type: 'color', $value: '#000000' } } }, 's/value.json': { s: { x: { $type: 'color', $value: '{p.z}' }, y: { $type: 'color', $value: '{p.z}' } } } };
eq('a reference used by many tokens is one line per build', DTCG.verifyReferences(twice, [{ name: 'one', sources: ['p/value.json', 's/value.json'] }, { name: 'two', sources: ['p/value.json', 's/value.json'] }]).dangling,
  [{ build: 'one', reference: 'p.z' }, { build: 'two', reference: 'p.z' }]);

ok('the weight table is the parity engine\'s one table, not a copy', DTCG.WEIGHTS === require('../parity/values.mjs').WEIGHTS);
ok('a weight reads hyphenated, spaced or run together', DTCG.fontWeight('Demi-Bold') === 600 && DTCG.fontWeight('Extra Black') === 950 && DTCG.fontWeight('toString') === null);

console.log((fail ? 'FAILED' : 'ok') + ' — ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
