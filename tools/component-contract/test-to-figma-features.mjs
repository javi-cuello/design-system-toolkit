#!/usr/bin/env node
// tools/component-contract/to-figma.mjs: each thing Figma can hold, drawn from a contract and read back, and a drawing over
// the set that exists. test-to-figma.mjs holds the plan and the rest.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { PATCH_AFTER, PATCH_BEFORE, PATCH_FAILED, removedSaid, plan, pluginCode, varNamer, writesNoTextFace, needs } from './to-figma.mjs';
import { NS as DATA_NS } from './cloud-draw.mjs';
import { withUnder } from './offline-figma.mjs';
import { ok, passed, bare, byTable, drawnOffline, saved } from './fixtures/drawn-offline.mjs';

// stage S3's battery, to-figma's leg: one row per capability, its part as the contract states it and what the node Figma
// holds after the drawing reads (against the stand-in, offline-figma.mjs). The property and its source are capabilities.json's,
// said in a failure; the values are Figma's own (its plugin API's words, a colour 0 to 1). Every row is a part of one drawing.
// A row: [ids, the part, the property of its node, the value], then the part it sits in where it needs one
{
  const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
  const caps = new Map(createRequire(import.meta.url)('./capabilities.json').map((c) => [c.id, c]));
  const at = [[0.5, 0, 0.25], [0, 1, 0]], stops = [{ position: 0, color: 'rgb(255 0 0)' }, { position: 0.4, color: 'rgb(0 0 255 / 0.5)' }];
  const red = { a: 1, b: 0, g: 0, r: 1 }, drawnStops = [{ color: red, position: 0 }, { color: { a: 0.5, b: 1, g: 0, r: 0 }, position: 0.4 }];
  const gradient = (type, more = {}) => ({ type, transform: at, stops, ...more }), drawnGradient = (type) => [{ gradientStops: drawnStops, gradientTransform: at, type }];
  const picture = { type: 'IMAGE', imageHash: 'h-1', scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 0.5, 0.25]], filters: { contrast: 0.5, saturation: -0.25, exposure: 0.1, temperature: -0.2, tint: 0.3, highlights: -0.4, shadows: 0.5 } };
  const solid = (r, g, b, opacity = 1) => ({ color: { b, g, r }, opacity, type: 'SOLID' });
  const drop = (more = {}) => ({ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, spread: 3, color: 'rgb(255 0 0)', blendMode: 'NORMAL', ...more });
  const drawnDrop = (more = {}) => ({ blendMode: 'NORMAL', color: red, offset: { x: 1, y: 2 }, radius: 6, spread: 3, type: 'DROP_SHADOW', visible: true, ...more });
  const box = (more) => ({ kind: 'container', width: 40, height: 20, ...more }), fx = (...layers) => box({ background: 'rgb(0 0 255)', overflow: 'hidden', shadow: { layers } });
  const text = (more) => ({ kind: 'text', typography: 'literal 14/20 semibold Brand Sans', content: 'Words here', ...more });
  const row = (more) => box({ layout: { direction: 'row', align: 'start', crossAlign: 'start', ...more } }), line = (more) => box({ border: { color: 'rgb(255 0 0)', width: 2, ...more } });
  const grid = { columns: 2, rows: 1, columnGap: 16, rowGap: 24, columnSizes: [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }] };
  const gridBox = box({ width: 300, height: 100, layout: { direction: 'grid', align: 'start', crossAlign: 'start', grid } }), cell = { row: 0, column: 1, rowSpan: 1, columnSpan: 1, alignX: 'CENTER', alignY: 'MAX' };
  const guides = [{ pattern: 'COLUMNS', alignment: 'STRETCH', gutterSize: 16, count: 4, offset: 0, visible: true, color: red }];
  const autoGrid = { ...gridBox, layout: { ...gridBox.layout, grid: { ...grid, gridAutoTracks: 'ROWS', gridItemsPositioning: 'ROW_AUTO_FLOW' } } };
  const free = box({ width: 200, height: 100 }), pin = (horizontal, vertical) => box({ absolute: { x: 10, y: 5, end: 150, bottom: 75 }, constraints: { horizontal, vertical } });
  const rows = [
    ['auto-layout-frame', row({}), 'layoutMode', 'HORIZONTAL'], ['auto-layout-frame', row({ direction: 'column' }), 'layoutMode', 'VERTICAL'],
    ['layout-grid', gridBox, 'layoutMode', 'GRID'], ['layout-grid', gridBox, 'gridColumnCount', 2], ['layout-grid', gridBox, 'gridRowCount', 1],
    ['grid-track-sizes', gridBox, 'gridColumnSizes', [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }]], ['grid-track-sizes', gridBox, 'gridRowSizes', [{ type: 'HUG' }]],
    ['grid-gap', gridBox, 'gridRowGap', 24], ['grid-gap', gridBox, 'gridColumnGap', 16],
    ['grid-child-anchor', box({ cell }), 'calls', ['setGridChildPosition(0, 1)'], gridBox], ['grid-child-span', box({ cell: { ...cell, column: 0, columnSpan: 2 } }), 'gridColumnSpan', 2, gridBox],
    ['grid-child-align', box({ cell }), 'gridChildHorizontalAlign', 'CENTER', gridBox], ['grid-child-align', box({ cell }), 'gridChildVerticalAlign', 'MAX', gridBox],
    ['fill-in-grid', box({ cell, width: 'fill' }), 'layoutSizingHorizontal', 'FILL', gridBox],
    ['wrap', row({ wrap: true, crossGap: 6 }), 'layoutWrap', 'WRAP'], ['counter-axis-spacing', row({ wrap: true, crossGap: 6 }), 'counterAxisSpacing', 6],
    ['negative-gap', row({ gap: -8 }), 'itemSpacing', -8], ['item-spacing-auto', row({ align: 'space-between' }), 'primaryAxisAlignItems', 'SPACE_BETWEEN'],
    ...[['start', 'MIN'], ['center', 'CENTER'], ['end', 'MAX']].flatMap(([v, want]) => [['main-align-start-center-end', row({ align: v, crossAlign: 'baseline' }), 'primaryAxisAlignItems', want], ['cross-align', row({ align: 'space-between', crossAlign: v }), 'counterAxisAlignItems', want]]),
    ['cross-align-baseline', row({ crossAlign: 'baseline' }), 'counterAxisAlignItems', 'BASELINE'],
    ['main-align-space-evenly', row({ align: 'space-evenly' }), 'primaryAxisAlignItems', 'SPACE_EVENLY'], ['main-align-space-around', row({ align: 'space-around' }), 'primaryAxisAlignItems', 'SPACE_AROUND'],
    ...[['constraint-min', 'min', 'MIN'], ['constraint-max', 'max', 'MAX'], ['constraint-center', 'center', 'CENTER']].map(([id, v, want]) => [id, pin(v, v), 'constraints', { horizontal: want, vertical: want }, free]),
    ['rotation', box({ rotation: 30 }), 'rotation', 30], ['flip', { ...pin('min', 'min'), flip: 'x' }, 'relativeTransform', [[-1, 0, 50], [0, 1, 5]], free], ['flip', { ...pin('min', 'min'), flip: 'y' }, 'relativeTransform', [[1, 0, 10], [0, -1, 25]], free],
    ...[['height', 'HEIGHT'], ['width_and_height', 'WIDTH_AND_HEIGHT'], ['none', 'NONE']].map(([v, want]) => [`text-autoresize-${v.replace(/_(and_)?/g, '-')}`, text({ autoResize: v }), 'textAutoResize', want]),
    ['text-autoresize-truncate', text({ autoResize: 'none', truncate: true }), 'textTruncation', 'ENDING'], ['truncation-ending', text({ truncate: true }), 'textTruncation', 'ENDING'], ['max-lines', text({ truncate: true, maxLines: 3 }), 'maxLines', 3],
    ['font-family', text({}), 'fontName.family', 'Brand Sans'], ['font-style-name', text({}), 'fontName.style', 'semibold'], ['font-weight', text({}), 'fontName.style', 'semibold'], ['font-size', text({}), 'fontSize', 14],
    ['line-height-px', text({}), 'lineHeight', { unit: 'PIXELS', value: 20 }], ['line-height-percent', text({ lineHeight: '150%' }), 'lineHeight', { unit: 'PERCENT', value: 150 }], ['line-height-auto', text({ lineHeight: 'auto' }), 'lineHeight', { unit: 'AUTO' }],
    ['letter-spacing-px', text({ letterSpacing: 0.5 }), 'letterSpacing', { unit: 'PIXELS', value: 0.5 }], ['letter-spacing-percent', text({ letterSpacing: '-2%' }), 'letterSpacing', { unit: 'PERCENT', value: -2 }],
    ['paragraph-spacing', text({ paragraphSpacing: 8 }), 'paragraphSpacing', 8], ['list-spacing', text({ listSpacing: 6 }), 'listSpacing', 6],
    ...[['start', 'LEFT'], ['center', 'CENTER'], ['end', 'RIGHT']].map(([v, want]) => ['align-left-center-right', text({ textAlign: v }), 'textAlignHorizontal', want]), ['align-justified', text({ textAlign: 'justify' }), 'textAlignHorizontal', 'JUSTIFIED'],
    ...[['start', 'TOP'], ['center', 'CENTER'], ['end', 'BOTTOM']].map(([v, want]) => ['align-vertical', text({ verticalAlign: v }), 'textAlignVertical', want]),
    ...['upper', 'lower', 'title', 'small_caps', 'small_caps_forced'].map((v) => [`case-${v.replace(/_/g, '-')}`, text({ textCase: v }), 'textCase', v.toUpperCase()]),
    ['decoration-underline', text({ textDecoration: 'underline' }), 'textDecoration', 'UNDERLINE'], ['decoration-strikethrough', text({ textDecoration: 'strikethrough' }), 'textDecoration', 'STRIKETHROUGH'],
    ['text-fill', text({ color: 'rgb(255 0 0)' }), 'fills', [solid(1, 0, 0)]],
    ...[['fill-linear', 'GRADIENT_LINEAR'], ['fill-radial', 'GRADIENT_RADIAL'], ['fill-angular', 'GRADIENT_ANGULAR'], ['fill-diamond', 'GRADIENT_DIAMOND'], ['gradient-stops', 'GRADIENT_RADIAL']].map(([id, type]) => [id, box({ background: gradient(type) }), 'fills', drawnGradient(type)]),
    ['bound-gradient-stop', box({ background: gradient('GRADIENT_LINEAR', { stops: [{ position: 0, color: 'Color/start' }, stops[1]] }) }), 'fills.0.gradientStops.0.boundVariables.color', 'var Color/start'],
    ['fill-multiple', box({ background: ['rgb(255 0 0)', 'rgb(0 0 255)'] }), 'fills', [solid(1, 0, 0), solid(0, 0, 1)]], ['fill-opacity', box({ background: 'rgb(255 0 0 / 0.25)' }), 'fills', [solid(1, 0, 0, 0.25)]], ['fill-visible', box({}), 'fills', []],
    // an image: the picture the library's own layer holds, its crop and filters with it, at the scale the contract states
    ...['FILL', 'FIT', 'CROP'].map((m) => [`fill-image-${m.toLowerCase()}`, box({ background: `IMAGE:${m}` }), 'fills', [{ ...picture, scaleMode: m }]]), ['image-filters', box({ background: 'IMAGE:CROP' }), 'fills.0.filters', picture.filters], ...['exposure', 'temperature', 'tint', 'highlights', 'shadows'].map((k) => ['image-filters-no-css', box({ background: 'IMAGE:CROP' }), `fills.0.filters.${k}`, picture.filters[k]]),
    ['stroke-outside', line({ align: 'outside' }), 'strokeAlign', 'OUTSIDE'], ['stroke-center', line({ align: 'center' }), 'strokeAlign', 'CENTER'],
    ...[['strokeTopWeight', 1], ['strokeRightWeight', 2], ['strokeBottomWeight', 3], ['strokeLeftWeight', 4]].map(([k, want]) => ['stroke-per-side', line({ width: [1, 2, 3, 4] }), k, want]),
    ['stroke-gradient', line({ color: gradient('GRADIENT_ANGULAR') }), 'strokes', drawnGradient('GRADIENT_ANGULAR')], ['stroke-multiple', line({ color: ['rgb(255 0 0)', 'rgb(0 0 255)'] }), 'strokes', [solid(1, 0, 0), solid(0, 0, 1)]],
    ['drop-shadow', fx(drop()), 'effects', [drawnDrop()]], ['shadow-spread', fx(drop()), 'effects.0.spread', 3], ['shadow-multiple', fx(drop(), drop({ y: 9 })), 'effects', [drawnDrop(), drawnDrop({ offset: { x: 1, y: 9 } })]],
    ['inner-shadow', fx(drop({ type: 'INNER_SHADOW' })), 'effects', [drawnDrop({ type: 'INNER_SHADOW' })]], ['shadow-behind-node', fx(drop({ showShadowBehindNode: true })), 'effects.0.showShadowBehindNode', true], ['shadow-blend', fx(drop({ blendMode: 'MULTIPLY' })), 'effects.0.blendMode', 'MULTIPLY'],
    ['shadow-on-vector', { kind: 'graphic', width: 10, height: 10, paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 L 10 10 L 0 10 Z' }], shadow: { layers: [drop({ spread: 0 })] } }, 'effects', [drawnDrop({ spread: 0 })]],
    ['blend-plus-lighter', box({ blend: 'linear_dodge' }), 'blendMode', 'LINEAR_DODGE'], ['blend-plus-darker', box({ blend: 'linear_burn' }), 'blendMode', 'LINEAR_BURN'], ['blend-standard', box({ blend: 'normal' }), 'blendMode', 'NORMAL'], ['blend-pass-through', box({}), 'blendMode', undefined],
    ...['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'].flatMap((k, i) => [['radius-uniform', box({ radius: 6 }), k, 6], ['radius-per-corner', box({ radius: [1, 2, 3, 4] }), k, i + 1], ['radius-full', box({ radius: 9999 }), k, 9999]]),
    // (a radius past half the shorter edge is kept as written and rounded less when drawn: the plugin docs clamp "the corner radius for each vertex", nodes-cornerradius,
    // and a walked 69 by 40 layer at that radius reads cornerRadius 9999 from Figma itself)
    ...[['DROP_SHADOW', drop({ spread: 0 })], ['INNER_SHADOW', drop({ type: 'INNER_SHADOW', spread: 0 })]].map(([type, l]) => ['shadow-on-text', text({ shadow: { layers: [l] } }), 'effects', [drawnDrop({ type, spread: 0 })]]),
    ['bound-effect', fx(drop({ color: 'Color/start' })), 'effects', [drawnDrop({ boundVariables: { color: 'var Color/start' } })]],
    ['bound-effect', fx(drop({ x: 'Space/fx', y: 'Space/fx', blur: 'Space/fx', spread: 'Space/fx' })), 'effects', [drawnDrop({ offset: { x: 5, y: 5 }, radius: 5, spread: 5, boundVariables: { offsetX: 'var Space/fx', offsetY: 'var Space/fx', radius: 'var Space/fx', spread: 'var Space/fx' } })]],
    ['bound-effect', fx({ type: 'LAYER_BLUR', blur: 'Space/fx' }), 'effects', [{ blurType: 'NORMAL', radius: 5, type: 'LAYER_BLUR', visible: true, boundVariables: { radius: 'var Space/fx' } }]],
    ['stroke-join', line({ join: 'round' }), 'strokeJoin', 'ROUND'], ['stroke-join', line({ join: 'bevel' }), 'strokeJoin', 'BEVEL'], ['stroke-miter', line({ strokeMiterLimit: 10 }), 'strokeMiterLimit', 10],
    ...[['layer-blur', 'LAYER_BLUR'], ['background-blur', 'BACKGROUND_BLUR']].map(([id, type]) => [id, fx(drop(), { type, blur: 12 }), 'effects', [drawnDrop(), { blurType: 'NORMAL', radius: 12, type, visible: true }]]),
    ['align-content', row({ wrap: true, counterAxisAlignContent: 'SPACE_BETWEEN' }), 'counterAxisAlignContent', 'SPACE_BETWEEN'],
    ['grid-auto-tracks', autoGrid, 'gridAutoTracks', 'ROWS'], ['grid-auto-flow', autoGrid, 'gridItemsPositioning', 'ROW_AUTO_FLOW'], ['grid-auto-flow', box({ cell: { ...cell, column: 0 } }), 'calls', undefined, autoGrid],
    ['aspect-ratio', box({ targetAspectRatio: { x: 2, y: 1 } }), 'targetAspectRatio', { x: 40, y: 20 }],
    ['var-boolean', box({ visible: 'Show/part' }), 'bound.visible', 'var Show/part'],
    ['fill-blend', box({ background: { type: 'SOLID', color: 'rgb(255 0 0)', blendMode: 'MULTIPLY' } }), 'fills', [{ ...solid(1, 0, 0), blendMode: 'MULTIPLY' }]], ['fill-blend', box({ background: { type: 'SOLID', color: 'Color/start', blendMode: 'SCREEN', opacity: 0.5 } }), 'fills', [{ ...solid(1, 0, 0, 0.5), blendMode: 'SCREEN', boundVariables: { color: 'var Color/start' } }]],
    ['fill-blend', box({ background: gradient('GRADIENT_LINEAR', { blendMode: 'OVERLAY' }) }), 'fills.0.blendMode', 'OVERLAY'], ['fill-blend', box({ background: { type: 'IMAGE', scaleMode: 'FIT', blendMode: 'DARKEN' } }), 'fills', [{ ...picture, scaleMode: 'FIT', blendMode: 'DARKEN' }]],
    ['color-space', box({ background: 'color(display-p3 1 0.5 0 / 0.5)' }), 'fills', [solid(1, 0.5, 0, 0.5)]],
    ['layout-grids', box({ layoutGrids: guides }), 'layoutGrids', guides], ['mask', box({ mask: true, maskType: 'LUMINANCE' }), 'maskType', 'LUMINANCE'], ['mask', box({ mask: true, maskType: 'VECTOR' }), 'isMask', true],
    ['leading-trim', text({ leadingTrim: 'CAP_HEIGHT' }), 'leadingTrim', 'CAP_HEIGHT'], ['hyperlink', text({ hyperlink: { type: 'URL', value: 'https://example.com' } }), 'hyperlink', { type: 'URL', value: 'https://example.com' }],
    ['stroke-style', line({ strokeStyle: 'Line/strong' }), 'strokeStyleId', 'S:k-line'], ['stroke-variable-width', line({ variableWidthStrokeProperties: { widthProfile: 'WEDGE' } }), 'variableWidthStrokeProperties', { widthProfile: 'WEDGE' }],
    ['css-overflow-scroll', box({ overflowDirection: 'BOTH' }), 'overflowDirection', 'BOTH'], ['annotations', box({ annotations: [{ text: 'Keep 8 apart', category: 'Spacing', properties: ['itemSpacing'] }] }), 'annotations', [{ labelMarkdown: 'Keep 8 apart', properties: [{ type: 'itemSpacing' }], categoryId: 'N:1' }]],
    ['progressive-blur', fx({ type: 'LAYER_BLUR', blur: 12, blurType: 'PROGRESSIVE', startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }), 'effects', [{ type: 'LAYER_BLUR', blurType: 'PROGRESSIVE', radius: 12, startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 }, visible: true }]],
    ...[['MONOTONE', {}, {}], ['DUOTONE', { secondaryColor: 'rgb(255 0 0)' }, { secondaryColor: red }], ['MULTITONE', { opacity: 0.4 }, { opacity: 0.4 }]].map(([noiseType, more, drawnMore]) => ['noise', fx({ type: 'NOISE', noiseType, noiseSize: 2, density: 0.5, color: 'rgb(255 0 0)', blendMode: 'NORMAL', ...more }), 'effects', [{ type: 'NOISE', noiseType, noiseSize: 2, density: 0.5, color: red, blendMode: 'NORMAL', visible: true, ...drawnMore }]]),
    ['texture', fx({ type: 'TEXTURE', noiseSize: { x: 2, y: 3 }, blur: 4, clipToShape: false }), 'effects', [{ type: 'TEXTURE', noiseSize: 2, noiseSizeVector: { x: 2, y: 3 }, radius: 4, clipToShape: false, visible: true }]],
    ['glass', fx({ type: 'GLASS', blur: 6, lightIntensity: 0.5, lightAngle: 45, refraction: 0.3, depth: 2, dispersion: 0.1 }), 'effects', [{ type: 'GLASS', radius: 6, lightIntensity: 0.5, lightAngle: 45, refraction: 0.3, depth: 2, dispersion: 0.1, visible: true }]],
  ];
  const drawRows = async () => { const anatomy = {};
    rows.forEach(([, part, , , parent], i) => { if (parent) anatomy[`in${i}`] = { ...parent, parent: 'root', order: i, name: `In${i}` }; anatomy[`p${i}`] = { ...part, parent: parent ? `in${i}` : 'root', order: parent ? 0 : i, name: `P${i}` }; });
    const f = fakeFigma({ families: ['Brand Sans'], noteCategories: [{ id: 'N:1', label: 'Spacing' }], names: { 'k-start': 'Color/start', 'k-show': 'Show/part', 'k-fx': 'Space/fx' }, types: { 'k-start': 'COLOR', 'k-show': 'BOOLEAN', 'k-fx': 'FLOAT' } }), library = f.figma.createComponent();
    rows.forEach(([, { background }], i) => { if (/^IMAGE:/.test(background) || (background && background.type === 'IMAGE')) { const p = f.figma.createRectangle(); p.name = `P${i}`; p.fills = [picture]; library.appendChild(p); } });
    f.figma.importComponentByKeyAsync = async () => library;
    const d = await runOffline(pluginCode(bare(anatomy), { image: 'k-pictures', fillStyles: { 'Line/strong': 'k-line' }, vars: { 'Color/start': 'k-start', 'Show/part': 'k-show', 'Space/fx': 'k-fx' }, values: { 'Color/start': 'rgb(255 0 0)', 'Space/fx': 5 } }), f); if (d.error) throw new Error(d.error); return d; };
  const [r, again] = [await drawRows(), await drawRows()];
  const off = rows.flatMap(([id, , field, want], i) => {
    const c = caps.get(id), got = field.split('.').reduce((v, k) => (v == null ? v : v[k]), Object.entries(r.shape).find(([k]) => k.endsWith(`/P${i}`))[1]);
    return c && c.source && isDeepStrictEqual(got, want) ? [] : [{ id, figma: c && c.figma, source: c && c.source, field, want, got: got === undefined ? 'none' : got, said: r.missing.filter((m) => new RegExp(`\\bp${i}\\b`, 'i').test(m)) }];
  });
  // covers to-figma: layout-grid grid-track-sizes grid-gap grid-child-span grid-child-anchor grid-child-align item-spacing-auto main-align-start-center-end main-align-space-evenly main-align-space-around cross-align cross-align-baseline wrap counter-axis-spacing
  // covers to-figma: negative-gap fill-in-grid text-autoresize-width-height text-autoresize-height text-autoresize-none text-autoresize-truncate constraint-min constraint-max constraint-center rotation flip fill-linear
  // covers to-figma: fill-radial fill-angular fill-diamond gradient-stops fill-image-fill fill-image-fit fill-image-crop image-filters image-filters-no-css fill-multiple fill-opacity fill-visible text-fill
  // covers to-figma: stroke-center stroke-outside stroke-per-side stroke-gradient stroke-multiple drop-shadow inner-shadow shadow-multiple shadow-spread shadow-behind-node shadow-blend shadow-on-vector
  // covers to-figma: blend-plus-lighter blend-plus-darker radius-uniform radius-per-corner radius-full font-family font-style-name font-weight font-size line-height-px line-height-percent line-height-auto
  // covers to-figma: letter-spacing-px letter-spacing-percent align-left-center-right align-justified align-vertical truncation-ending max-lines case-upper case-lower case-title case-small-caps case-small-caps-forced
  // covers to-figma: decoration-underline decoration-strikethrough paragraph-spacing auto-layout-frame var-boolean bound-gradient-stop
  // covers to-figma: shadow-on-text bound-effect stroke-join stroke-miter layer-blur background-blur align-content grid-auto-tracks grid-auto-flow aspect-ratio
  // covers to-figma: fill-blend color-space layout-grids mask leading-trim hyperlink stroke-style stroke-variable-width css-overflow-scroll annotations progressive-blur noise texture glass
  ok('each capability a contract states on a part is on the node the drawing makes, as Figma\'s plugin API holds it, the same twice', !off.length && !r.missing.length && isDeepStrictEqual(r.shape, again.shape), JSON.stringify([off, r.missing], null, 1));
  // a text whose parts differ: each part's style, face, spacing, case, line, link and colour on its own words
  const parts = await drawnOffline(bare({ t: { ...text({ content: 'Words here', styledTextSegments: [{ start: 0, end: 5, textDecoration: 'underline', color: 'rgb(255 0 0)' }, { start: 5, end: 10, typography: 'literal 18/24 semibold Brand Sans', letterSpacing: '10%', textCase: 'upper', hyperlink: { type: 'URL', value: 'https://example.com' } }] }), parent: 'root', order: 0, name: 'Parts' } }), {}, { families: ['Brand Sans'] });
  const calls = (parts.at('Parts').calls || []).join(' ');
  ok('…and a text\'s parts that differ are each written on their own words', !parts.missing.length && [/setRangeTextDecoration\(0, 5, .?UNDERLINE/, /setRangeFills\(0, 5/, /setRangeFontSize\(5, 10, 18/, /setRangeLineHeight\(5, 10/, /setRangeFontName\(5, 10/, /setRangeLetterSpacing\(5, 10/, /setRangeTextCase\(5, 10, .?UPPER/, /setRangeHyperlink\(5, 10/].every((re) => re.test(calls)) && !/setRangeFills\(5/.test(calls), JSON.stringify([parts.missing, calls]));
  // …and one of a library style, with its paragraphs' and its list's spacing
  const styled = await drawnOffline(bare({ t: { ...text({ content: 'Words here', styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 10, typography: 'Body/strong', paragraphSpacing: 8, paragraphIndent: 4, listSpacing: 6 }] }), parent: 'root', order: 0, name: 'Parts' } }), { styles: { 'Body/strong': 'k-strong' } }, { families: ['Brand Sans'] });
  const own = styled.at('Parts').calls || [];
  // covers to-figma: paragraph-spacing list-spacing
  ok('…a part of a library style takes the style, and its paragraphs\' and list\'s spacing, on its own words alone', !styled.missing.length && [/^setRangeTextStyleIdAsync\(5, 10, "S:k-strong/, /^setRangeParagraphSpacing\(5, 10, 8\)/, /^setRangeParagraphIndent\(5, 10, 4\)/, /^setRangeListSpacing\(5, 10, 6\)/].every((re) => own.some((c) => re.test(c))) && !own.some((c) => /\(0, 5/.test(c)), JSON.stringify([styled.missing, own]));
  // a typography held by its fields (derive's textBindings): each drawn, and one a token names bound to its variable
  { const lib = { vars: { 'Font/heading': 'k-ff', 'Leading/m': 'k-lh', 'Size/m': 'k-fs' }, values: { 'Font/heading': 'Brand Sans', 'Leading/m': 24, 'Size/m': 18 } }, one = (typography, more = {}) => bare({ t: { ...text({ typography, ...more }), parent: 'root', order: 0, name: 'Fields' } });
    const draw = (typography, more, keys = lib) => drawnOffline(one(typography, more), keys, { families: ['Brand Sans'] }), of = (x) => x.at('Fields');
    const plain = await draw({ fontFamily: 'Brand Sans', fontSize: 16, fontWeight: 600, italic: true, lineHeight: '150%', variationSettings: { opsz: 14 } });
    // covers to-figma: css-font-variation
    ok('a typography held by its fields is drawn: its size, face, slant, line height and axes', !plain.missing.length && isDeepStrictEqual([of(plain).fontSize, of(plain).lineHeight, of(plain).fontName], [16, { unit: 'PERCENT', value: 150 }, { family: 'Brand Sans', style: 'semibold Italic', variationSettings: { opsz: 14 } }]), JSON.stringify([plain.missing, of(plain)]));
    // covers to-figma: font-family
    const named = [];
    for (const t of [{ fontFamily: '"Fantasy"', fontSize: 14, fontWeight: 600, lineHeight: 20 }, 'literal 14/20 semibold "Fantasy"']) named.push(await drawnOffline(one(t), lib, { families: ['Fantasy'] }));
    ok('a font called as a CSS keyword is asked of Figma by its name, without the quotes the contract holds it in', named.every((r) => !r.missing.length && (of(r).fontName || {}).family === 'Fantasy'), JSON.stringify(named.map((r) => [r.missing, of(r).fontName])));
    const { familiesOf } = await import('./offline-figma.mjs');
    ok('…and so is every family the offline drawing loads, a typography\'s fields\' too', isDeepStrictEqual(familiesOf({ a: { typography: 'literal 14/20 semibold italic "Fantasy"' }, b: { typography: { fontFamily: '"Cursive"' } }, c: { typography: { fontFamily: { token: 'Font/x' } } }, d: { typography: 'literal 14/20 regular Brand Sans' } }, {}), ['Brand Sans', 'Cursive', 'Fantasy']));
    // covers to-figma: line-height-percent
    const shares = [await draw('literal 16/150% semibold Brand Sans'), await draw('literal 16/24 semibold Brand Sans'), await draw('literal 16/0 semibold Brand Sans'), await draw({ fontFamily: 'Brand Sans', fontSize: 'Size/m', fontWeight: 600, lineHeight: '150%' })];
    ok('a line height that is a share of the size is Figma\'s PERCENT, beside a bound size too; px stay PIXELS and 0 AUTO', isDeepStrictEqual(shares.map((x) => of(x).lineHeight), [{ unit: 'PERCENT', value: 150 }, { unit: 'PIXELS', value: 24 }, { unit: 'AUTO' }, { unit: 'PERCENT', value: 150 }]) && shares.every((x) => !x.missing.length), JSON.stringify(shares.map((x) => [x.missing, of(x)])));
    const shareRun = await draw('literal 14/20 semibold Brand Sans', { styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 10, typography: 'literal 14/150% semibold Brand Sans' }] });
    ok('…on a run of a text too', (of(shareRun).calls || []).some((c) => /^setRangeLineHeight\(5, 10, .*PERCENT/.test(c)) && !shareRun.missing.length, JSON.stringify([shareRun.missing, of(shareRun).calls]));
    const tokened = { fontFamily: { token: 'Font/heading' }, fontSize: 'Size/m', fontWeight: 700, lineHeight: { token: 'Leading/m' } };
    const bound = await draw(tokened), twice = await draw(tokened), t = of(bound), names = (x) => Object.keys(x.bound || {}).sort().join();
    ok('…a family, a size and a line height a token names are bound to their variables, over the face the token holds', !bound.missing.length && names(t) === 'fontFamily,fontSize,lineHeight' && /k-ff/.test(JSON.stringify(t.bound.fontFamily)) && isDeepStrictEqual([t.fontName, t.fontSize, t.lineHeight], [{ family: 'Brand Sans', style: 'bold' }, 18, { unit: 'PIXELS', value: 24 }]), JSON.stringify([bound.missing, t]));
    ok('…and drawn the same a second time', isDeepStrictEqual([bound.shape, bound.missing], [twice.shape, twice.missing]));
    const run = await draw('literal 14/20 semibold Brand Sans', { styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 10, typography: tokened }] }), said = (of(run).calls || []);
    ok('…a run of a text too, on its own words alone', !run.missing.length && [/^setRangeFontName\(5, 10, .*Brand Sans.*bold/, /^setRangeFontSize\(5, 10, 18\)/, /^setRangeLineHeight\(5, 10, .*24/, /^setRangeBoundVariable\(5, 10, "fontFamily", .*k-ff/, /^setRangeBoundVariable\(5, 10, "lineHeight", .*k-lh/].every((re) => said.some((c) => re.test(c))) && !said.some((c) => /\(0, 5/.test(c)) && !of(run).bound, JSON.stringify([run.missing, said, of(run)]));
    const gone = await draw({ ...tokened, fontFamily: { token: 'Font/gone' }, fontSize: 16, lineHeight: 0 }, {}, { vars: {}, values: {} });
    ok('…a token the library lacks is named, no family guessed and the rest drawn', gone.missing.some((m) => /^Font\/gone\b/.test(m)) && !gone.missing.some((m) => /object Object/.test(m)) && !names(of(gone)) && of(gone).fontSize === 16 && isDeepStrictEqual(of(gone).lineHeight, { unit: 'AUTO' }) && !/Brand|gone/.test(JSON.stringify(of(gone).fontName || '')), JSON.stringify([gone.missing, of(gone)]));
    const goneRun = await draw('literal 14/20 semibold Brand Sans', { styledTextSegments: [{ start: 0, end: 5 }, { start: 5, end: 10, typography: { fontFamily: { token: 'Font/gone' }, fontSize: 16 } }] });
    ok('…nor on a run', goneRun.missing.some((m) => /^Font\/gone\b/.test(m)) && !goneRun.missing.some((m) => /object Object/.test(m)), JSON.stringify(goneRun.missing));
    const spaced = await draw({ ...tokened, fontSize: 16 }, { letterSpacing: 'Leading/m', paragraphSpacing: 'Leading/m' });
    ok('…and a spacing a token names is bound, never written as a number it is not', !spaced.missing.length && names(of(spaced)) === 'fontFamily,letterSpacing,lineHeight,paragraphSpacing' && of(spaced).letterSpacing === undefined, JSON.stringify([spaced.missing, of(spaced)]));
    // (an override inside an instance: its own values over a main of no text style, each set only where the instance holds otherwise: the shape lists what was written)
    const over = (typography, main = {}) => drawnOffline(bare({ i: { kind: 'instance', parent: 'root', order: 0, component: 'Dot', key: 'k-dot', name: 'Dot' }, 'i/w': { ...text({ typography }), parent: 'i', order: 0, name: 'Placed' } }), { ...lib, components: { Dot: 'k-dot' } },
      { families: ['Brand Sans'], known: { 'k-dot': { name: 'Dot', layers: [{ type: 'TEXT', name: 'Placed', characters: 'Words here', fontName: { family: 'Brand Sans', style: 'regular' }, fontSize: 14, lineHeight: { unit: 'PIXELS', value: 20 }, ...main }] } } });
    const put = (x) => x.at('Placed'), face = (x) => [put(x).fontName, put(x).fontSize, put(x).lineHeight], sans = (style) => ({ family: 'Brand Sans', style }), px = (value) => ({ unit: 'PIXELS', value }), pct = { unit: 'PERCENT', value: 150 };
    const placed = [await over('literal 18/24 bold Brand Sans'), await over({ fontFamily: 'Brand Sans', fontSize: 14, fontWeight: 400, lineHeight: '150%' }), await over({ ...tokened, fontWeight: 600 }), await over('literal 14/150% regular Brand Sans', { lineHeight: pct }), await over('literal 14/21 regular Brand Sans', { lineHeight: pct })];
    ok('a placed text\'s own size, weight and line height are drawn over a main with no text style, a token\'s bound over them, and what its main holds already is left',
      isDeepStrictEqual(placed.map(face), [[sans('bold'), 18, px(24)], [undefined, undefined, pct], [sans('semibold'), 18, px(24)], [undefined, undefined, undefined], [undefined, undefined, px(21)]]) && names(put(placed[2])) === 'fontFamily,fontSize,lineHeight' && !placed.some((x) => x.missing.length), JSON.stringify(placed.map((x) => [x.missing, put(x)])));
    const unread = [await over('literal'), await over('literal 14/20 bold Gone Sans')];
    ok('…and values it cannot be drawn in are said, the text left as its main has it', unread[0].missing.some((m) => /^Placed \(literal: not drawn\)/.test(m)) && unread[1].missing.some((m) => /no face of Gone Sans/.test(m)) && unread.every((x) => face(x).every((v) => v === undefined)), JSON.stringify(unread.map((x) => [x.missing, face(x)])));
    // (a placed layer's shadow read from code: drawn where its component's is another)
    { const cast = { type: 'DROP_SHADOW', visible: true, blendMode: 'NORMAL', offset: { x: 1, y: 2 }, radius: 6, spread: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, shade = { layers: [{ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, color: 'rgb(255 0 0)' }] };
      const worn = (kind, shadow, effects = []) => drawnOffline(bare({ i: { kind: 'instance', parent: 'root', order: 0, component: 'Dot', key: 'k-dot', name: 'Dot' }, 'i/w': { ...(kind === 'text' ? text({}) : { kind: 'container' }), ...(shadow && { shadow }), parent: 'i', order: 0, name: 'Placed' } }, { code: { from: 'code' } }), { ...lib, components: { Dot: 'k-dot' } },
        { families: ['Brand Sans'], known: { 'k-dot': { name: 'Dot', layers: [{ type: kind === 'text' ? 'TEXT' : 'FRAME', name: 'Placed', effects, ...(kind === 'text' && { characters: 'Words here', fontName: { family: 'Brand Sans', style: 'semibold' }, fontSize: 14, lineHeight: { unit: 'PIXELS', value: 20 } }) }] } } });
      const drew = async (...x) => { const r = await worn(...x); return [r.at('Placed').effects, r.missing.filter((m) => /shadow/.test(m)).length]; }, all = [];
      for (const kind of ['text', 'box']) all.push(await drew(kind, shade), await drew(kind, shade, [{ ...cast, radius: 9 }]), await drew(kind, shade, [cast]), await drew(kind, null, [cast]));
      const put = [[cast], 0], left = [undefined, 0];
      ok('a placed layer\'s shadow read from code, a text\'s or a box\'s, that its component does not draw is drawn over it; one it draws already is not written again', isDeepStrictEqual(all, [put, put, left, left, put, put, left, left]), JSON.stringify(all)); }
    const p = plan(one(tokened)), w = needs(p, varNamer(['Font/heading', 'Size/m', 'Leading/m']));
    ok('…its variables are asked of the library, and no style is', isDeepStrictEqual([[...w.vars].sort(), w.styles], [['Font/heading', 'Leading/m', 'Size/m'], []]), JSON.stringify(w)); }
  // what the contract states and Figma cannot be given is said, never dropped
  const lacks = await drawnOffline(bare({
    p: { ...fx({ type: 'BACKGROUND_BLUR', blur: 4, blurType: 'PROGRESSIVE' }), parent: 'root', order: 0, name: 'Fades' }, j: { ...line({ join: 'mixed' }), parent: 'root', order: 1, name: 'Joins' },
    a: { ...box({ targetAspectRatio: { x: 1, y: 1 } }), parent: 'root', order: 2, name: 'Off' }, c: { ...row({ counterAxisAlignContent: 'SPACE_BETWEEN' }), parent: 'root', order: 3, name: 'Flat' },
    b: { ...fx({ type: 'LAYER_BLUR' }), parent: 'root', order: 4, name: 'Blurs' }, u: { ...fx(drop({ blur: 'Space/none' })), parent: 'root', order: 5, name: 'Unread' },
    t: { ...text({ openTypeFeatures: { SMCP: true, LIGA: false }, hyperlink: { type: 'NODE', value: '9:9' } }), parent: 'root', order: 6, name: 'Set' }, v: { ...box({ background: { type: 'VIDEO', scaleMode: 'FILL' }, annotations: [{ text: 'x', category: 'Nowhere' }] }), parent: 'root', order: 7, name: 'Plays' },
    g: { ...fx({ type: 'GLASS', blur: 6 }), parent: 'root', order: 8, name: 'Glazed' }, q: { ...fx({ type: 'NOISE', noiseType: 'DUOTONE', noiseSize: 1, density: 1, color: 'rgb(0 0 0)', blendMode: 'NORMAL' }), parent: 'root', order: 9, name: 'Grainy' },
    w: { ...autoGrid, parent: 'root', order: 10, name: 'Flows' }, z: { ...box({ cell }), parent: 'w', order: 0, name: 'First' }, m: { ...line({ strokeStyle: 'Line/none' }), parent: 'root', order: 11, name: 'Styled' },
    s: { ...fx({ type: 'SHADER' }), background: { type: 'SHADER' }, parent: 'root', order: 12, name: 'Shaded' } }), {}, { families: ['Brand Sans'] });
  // a shadow's spread, kept only on a rectangle, an ellipse or a filled frame that clips (figma-fact:inner-shadow-spread-contracts), is said on any other layer; so is clipping a text states
  { const at = (order, name, e, more = {}) => ({ ...e, ...more, parent: 'root', order, name }), wide = { shadow: { layers: [drop()] } }, fill = { background: '#ff0000' };
    const spreads = await drawnOffline(bare({ a: at(0, 'Unfilled', box({ ...wide, overflow: 'hidden' })), b: at(1, 'Unclipped', box({ ...wide, ...fill })), c: at(2, 'Holds', box({ ...wide, ...fill, overflow: 'hidden' })), d: at(3, 'Flat', box({ shadow: { layers: [drop({ spread: 0 })] } })), e: at(4, 'Words', text({ overflow: 'hidden' }), wide) }), {}, { families: ['Brand Sans'] });
    const said = spreads.missing.filter((m) => /spread|clipping/.test(m)).map((m) => m.split(' (')[0]).sort();
    ok('a shadow\'s spread Figma does not keep, on a layer with no fill, no clip or a text, is said, and a text\'s clipping; one it keeps is not', isDeepStrictEqual(said, ["Unclipped's shadow spread", "Unfilled's shadow spread", "Words's clipping", "Words's shadow spread"]), JSON.stringify(spreads.missing)); }
  // a screen drawn into its own frame: what Figma does not give of the frame's variables and modes is said, its binding and mode left
  { const { fakeFigma, runOffline } = await import('./offline-figma.mjs'), f = fakeFigma({ names: { 'k-new': 'Space/new', old: 'Space/old' }, types: { 'k-new': 'FLOAT', old: 'FLOAT' } }), into = f.figma.createFrame(), vars = f.figma.variables, byId = vars.getVariableByIdAsync, colById = vars.getVariableCollectionByIdAsync;
    into.layoutMode = 'HORIZONTAL'; into.itemSpacing = 8; into.setBoundVariable('itemSpacing', await byId('V:old')); into.explicitVariableModes = { 'C:gone': 'M:0' };
    vars.getVariableByIdAsync = async (id) => (id === 'V:k-new' ? null : byId(id)); vars.getVariableCollectionByIdAsync = async (id) => (id === 'C:gone' ? null : colById(id));
    const screen = bare({}); screen.anatomy.root.layout = { direction: 'row', gap: 'Space/new' };
    const r = await runOffline(pluginCode(screen, { vars: { 'Space/new': 'k-new' }, values: { 'Space/new': 12 } }, { screen: { into: into.id } }), f);
    ok('a screen\'s frame keeps the binding and the mode whose variable or collection Figma does not give, each said',
      !r.error && into.boundVariables.itemSpacing.id === 'V:old' && into.itemSpacing === 8 && !!(into.explicitVariableModes || {})['C:gone'] && ['the variable V:k-new', 'the collection C:gone'].every((x) => r.missing.some((y) => y.startsWith(x) && /Figma gave none/.test(y))), JSON.stringify([r.error, r.missing, into.boundVariables, into.itemSpacing, into.explicitVariableModes])); }
  // covers to-figma: opentype fill-video fill-shader shader-effect
  ok('…and one Figma cannot be given as stated is said by its layer', [/^Fades's .*progressive/, /^Joins's stroke join/, /^Off's aspect ratio/, /^Flat's .*does not wrap/, /^Blurs's .*not stated/, /^Unread's .*not known/, /^Set's OpenType features SMCP on, LIGA off/, /^Set's link/, /^Plays's video fill/, /^Plays's note category Nowhere/, /^Glazed's glass \(its lightIntensity/, /^Grainy's noise \(its secondaryColor/, /^First's cell in its grid \(its grid flows its layers: at 0, 0 for 0, 1\)/, /^colour style Line\/none/, /^Shaded's shader fill \(its shader is not stated: not painted\)/, /^Shaded's shader effect \(its shader is not stated: not drawn\)/].every((re) => lacks.missing.some((m) => re.test(m))), JSON.stringify(lacks.missing));
  // what no field of Figma holds is said with its part, field and value, never dropped: one a feature gives no Figma field
  // (capabilities.json), at any place in the part, one only CSS is written from, and one that is no field of the contract
  { const says = (e) => plan(bare({ a: { kind: 'container', parent: 'root', order: 0, ...e } })).unheld;
    const each = [[{ cursor: 'pointer' }, /^a's cursor \(pointer\): Figma has no field for it \(css-cursor\), not drawn$/], [{ kind: 'text', writingMode: 'vertical-rl' }, /^a's writingMode \(vertical-rl\): Figma has no field for it/], [{ flexShrink: 0 }, /^a's flexShrink \(0\): Figma has no field for it/],
      [{ margin: { start: 'auto' } }, /^a's margin \(\{"start":"auto"\}\): Figma has no field/], [{ filter: 'grayscale(1)' }, /^a's filter \(/], [{ transition: 'opacity 1s' }, /^a's transition \(/], [{ animation: 'x 1s' }, /^a's animation \(/], [{ cornerShape: 'bevel' }, /^a's cornerShape \(bevel\)/],
      [{ border: { color: { top: '#ff0000' }, width: 1, borderStyle: 'double' } }, /^a's border\.borderStyle \(double\)/, /^a's border\.color\.top \(#ff0000\)/], [{ layout: { direction: 'grid', grid: { gridTemplateAreas: '"x"' } } }, /^a's layout\.grid\.gridTemplateAreas \("x"\)/],
      [{ positionAnchor: '--menu' }, /^a's positionAnchor \(--menu\): only CSS/], [{ zIndex: 3 }, /^a's zIndex \(3\): .*firstOnTop/], [{ notAField: 'x' }, /^a's notAField \(x\): no field of the contract/]];
    for (const [e, ...res] of each) ok(`${Object.keys(e).pop()} on a part is said as Figma cannot hold it`, says(e).length === res.length && res.every((re) => says(e).some((x) => re.test(x))), JSON.stringify(says(e)));
    // (at any depth, and by a name the drawing's code reads off an error it caught, never off a part)
    const deep = [[{ kind: 'text', padding: { top: 4 } }, /^a's padding\.top \(4\): a Figma text has no padding, not drawn$/], [{ layout: { direction: 'row' }, padding: { top: 4 } }, /^a's padding\.top \(4\): its layout's padding is the one drawn/], [{ layout: { padding: { left: 2 } } }, /^a's layout\.padding\.left \(2\): no field of the contract/],
      [{ layout: { direction: 'grid', grid: { rowSizes: [{ type: 'FIXED', value: 3, least: 1 }] } } }, /^a's layout\.grid\.rowSizes\.least \(1\)/], [{ background: { type: 'GRADIENT_LINEAR', stops: [{ color: '#ff0000', position: 0, hint: 1 }] } }, /^a's background\.stops\.hint \(1\)/],
      [{ shadow: { layers: [{ type: 'DROP_SHADOW', hue: 3 }] } }, /^a's shadow\.layers\.hue \(3\)/], [{ typography: { fontSize: 12, stretch: 2 } }, /^a's typography\.stretch \(2\)/], [{ message: 'x' }, /^a's message \(x\): no field of the contract/], [{ busy: true }, /^a's busy \(true\)/], [{ refused: true }, /^a's refused \(true\)/]];
    for (const [e, re] of deep) ok(`${re.source.slice(5).split(' ')[0].replace(/\\/g, '')} is said as Figma cannot hold it`, says(e).length === 1 && re.test(says(e)[0]), JSON.stringify(says(e)));
    // (a run of a text, a reaction and the collection a mode is set on, each by the fields its own reading and Figma's typings name)
    const inside = [[{ styledTextSegments: [{ start: 0, end: 2, wobble: 3 }] }, 'styledTextSegments.wobble (3)'], [{ styledTextSegments: [{ start: 0, end: 2, typography: { fontSize: 2, stretch: 1 } }] }, 'styledTextSegments.typography.stretch (1)'], [{ reactions: [{ odd: 1, actions: [] }] }, 'reactions.odd (1)'], [{ reactions: [{ trigger: { type: 'ON_CLICK', zone: 1 }, actions: [] }] }, 'reactions.trigger.zone (1)'],
      [{ reactions: [{ actions: [{ type: 'NODE', wobble: 1 }] }] }, 'reactions.actions.wobble (1)'], [{ reactions: [{ actions: [{ type: 'NODE', destination: { layer: 'x', page: 1 } }] }] }, 'reactions.actions.destination.page (1)'], [{ reactions: [{ actions: [{ type: 'NODE', transition: { type: 'DISSOLVE', bounce: 1 } }] }] }, 'reactions.actions.transition.bounce (1)'], [{ modes: { mine: 'x' }, modeIn: { other: 'y' } }, 'modeIn.other (y)']];
    for (const [e, want] of inside) ok(`${want.split(' ')[0]} is said as Figma cannot hold it`, says(e).length === 1 && says(e)[0].startsWith(`a's ${want}: `), JSON.stringify(says(e)));
    ok('…and what a run and a reaction do hold says nothing', !says({ styledTextSegments: [{ start: 0, end: 2, paragraphSpacing: 3, listSpacing: 2, hyperlink: { type: 'URL', value: 'x' } }], reactions: [{ trigger: { type: 'AFTER_TIMEOUT', timeout: 3 }, actions: [{ type: 'NODE', navigation: 'NAVIGATE', destination: { component: 'k', variant: 'A=b' }, transition: { type: 'DISSOLVE', duration: 1, easing: { type: 'EASE_OUT' } } }] }] }).length);
    const held = [{ padding: { top: 4 } }, { layout: { direction: 'grid', grid: { rowSizes: [{ type: 'FIXED', value: 3 }], columnSizes: [{ type: 'FIXED', value: 3 }] } } }, { typography: { fontSize: 12, variationSettings: { opsz: 20, GRAD: 1 } } }, { modes: { mine: 'x' }, modeIn: { mine: 'x' } }, { kind: 'text', color: { type: 'GRADIENT_LINEAR', opacity: 1, transform: [[1, 0, 0], [0, 1, 0]], stops: [{ color: '#ff0000', position: 0 }] } }];
    ok('…and a frame\'s own padding, a row\'s size, any axis of a font, any mode and a text\'s gradient are held, nothing said', held.every((e) => !says(e).length), JSON.stringify(held.map(says)));
    ok('a part stating only what Figma holds says nothing', !says({ background: '#ff0000', opacity: 0.5, width: 10, asset: 'x', fallback: 'x', border: { color: '#ff0000', width: 1 } }).length, JSON.stringify(says({ asset: 'x', fallback: 'x' })));
    const by = bare({ a: { kind: 'container', parent: 'root', order: 0, cursor: 'pointer' } }, { props: { state: { type: 'enum', values: ['rest', 'off'], default: 'rest', figma: 'State' }, size: { type: 'enum', values: ['s', 'm'], default: 's', figma: 'Size' } }, variants: [{ when: { state: 'off' }, set: { 'a.cursor': 'default' } }] });
    ok('…each value once, however many variants state it', plan(by).unheld.length === 2 && ['pointer', 'default'].every((v) => plan(by).unheld.some((x) => x.includes(`(${v})`))), JSON.stringify(plan(by).unheld)); }
  // REST names no trim on a text, so its silence is Figma's NONE only where the drawing writes none
  ok('a drawing that trims a text is not read by REST with none', writesNoTextFace(plan(bare({ a: { ...text({ leadingTrim: 'CAP_HEIGHT' }), parent: 'root', order: 0 } }))) === false && writesNoTextFace(plan(bare({ a: { ...text({}), parent: 'root', order: 0 } }))) === true);
  // what names another layer: a pattern's source and a reaction's destination, by component key, by variant or by the names
  // of the layers above it, each written once every layer is drawn; what is not found is said and left out
  const tile = (source, more = {}) => ({ type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 2, y: 0 }, horizontalAlignment: 'START', ...(source && { source }), ...more });
  const part = (order, name, more, parent = 'root') => ({ ...box(more), parent, order, name });
  const node = (destination, more = {}) => ({ type: 'NODE', navigation: 'NAVIGATE', transition: { type: 'DISSOLVE', duration: 0.3, easing: { type: 'EASE_OUT' } }, resetVideoPosition: false, ...(destination !== undefined && { destination }), ...more });
  const click = (...actions) => ({ trigger: { type: 'ON_CLICK' }, actions });
  const linked = async (anatomy, { keys = {}, fake = {}, extra = {} } = {}) => { const { nodes, figma, ...f } = fakeFigma({ families: ['Brand Sans'], known: { 'k-dot': { name: 'Dot' }, 'k-tiles': { name: 'Tiles', variants: { 'State=Off': 'k-off', 'State=On': 'k-on' } } }, ...fake });
    const d = await runOffline(pluginCode(bare(anatomy, extra), keys), { nodes, figma, ...f }); if (d.error) throw new Error(d.error);
    const all = figma.root.children.flatMap((p) => p.findAll()), at = (name) => all.find((x) => x.name === name && !x.removed), to = (id) => { const x = f.byId.get(id); return x && (x.key || x.name); };
    return { ...d, at, to, figma }; };
  const patterned = { a: part(0, 'ByKey', { background: tile({ component: 'k-dot' }, { opacity: 0.5 }) }), b: part(1, 'ByVariant', { background: ['rgb(255 0 0)', tile({ component: 'k-tiles', variant: 'State=On' })] }), c: part(2, 'ByLayer', { background: tile({ layer: 'Tiles > Dot#2' }) }),
    d: part(3, 'Edge', { border: { color: tile({ layer: 'Tiles' }), width: 1 } }), t: { ...text({ color: tile({ component: 'k-dot' }) }), parent: 'root', order: 4, name: 'Words' }, x: part(5, 'Tiles', { layout: { direction: 'row', align: 'start', crossAlign: 'start' } }), y: part(0, 'Dot', {}, 'x'), z: part(1, 'Dot', { radius: 3 }, 'x'),
    n: part(6, 'NoLayer', { background: tile({ layer: 'Tiles > Gone' }) }), o: part(7, 'NoVariant', { background: tile({ component: 'k-tiles', variant: 'State=Half' }) }), u: part(8, 'Unstated', { background: tile(null) }) };
  const pat = await linked(patterned), from = (name, field = 'fills', i = 0) => pat.to((pat.at(name)[field][i] || {}).sourceNodeId);
  // covers to-figma: fill-pattern
  ok('a pattern repeats the layer its source names, by key, by variant or by the layers above it, under its other paints; one not found or not stated is said',
    from('ByKey') === 'k-dot' && isDeepStrictEqual({ ...pat.at('ByKey').fills[0], sourceNodeId: 0 }, { ...tile(null), opacity: 0.5, sourceNodeId: 0 }) && from('ByVariant', 'fills', 1) === 'k-on' && isDeepStrictEqual(pat.at('ByVariant').fills[0], solid(1, 0, 0)) && pat.at('ByLayer').fills[0].sourceNodeId === pat.at('Tiles').children[1].id && from('Edge', 'strokes') === 'Tiles' && from('Words') === 'k-dot'
    && ['NoLayer', 'NoVariant', 'Unstated'].every((x) => !pat.at(x).fills.length) && isDeepStrictEqual(pat.missing.map((m) => m.split(' ')[0]), ["NoLayer's", "NoVariant's", "Unstated's"]), JSON.stringify([pat.missing, ['ByKey', 'ByVariant', 'ByLayer', 'Words'].map((x) => pat.at(x).fills), pat.at('Edge').strokes]));
  { const twin = await linked({ c: part(0, 'ByTwin', { background: tile({ layer: 'Row#2 > Dot' }) }), x: part(1, 'Row', {}), y: part(0, 'Dot', {}, 'x'), z: part(2, 'Row', {}), w: part(0, 'Dot', {}, 'z') });
    ok('a layer inside the second of two of one name is found by the path the walk gives it', (twin.at('ByTwin').fills[0] || {}).sourceNodeId === twin.figma.root.children.flatMap((p) => p.findAll((n) => n.name === 'Row'))[1].children[0].id, JSON.stringify([twin.missing, twin.at('ByTwin').fills])); }
  const reacting = { a: part(0, 'Goes', { reactions: [click(node({ component: 'k-tiles', variant: 'State=On' }), node({ layer: 'Panel' }, { navigation: 'SCROLL_TO' })), { trigger: { type: 'ON_HOVER' }, actions: [{ type: 'BACK' }, node(null)] }] }),
    b: part(1, 'Sets', { reactions: [click({ type: 'SET_VARIABLE', variable: 'Show/part', variableValue: { type: 'VARIABLE_ALIAS', resolvedType: 'BOOLEAN', value: { type: 'VARIABLE_ALIAS', variable: 'Show/part' } } }, { type: 'SET_VARIABLE_MODE', collection: 'Themes', mode: 'Dark' })] }), p: part(2, 'Panel', {}),
    c: part(3, 'Lost', { reactions: [click(node({ layer: 'Gone' })), click(node()), click({ type: 'BACK' })] }), d: part(4, 'Unset', { reactions: [click({ type: 'SET_VARIABLE', variable: 'Show/none', variableValue: { type: 'BOOLEAN', resolvedType: 'BOOLEAN', value: true } }), click({ type: 'SET_VARIABLE_MODE', collection: 'Themes', mode: 'Dim' })] }) };
  const re = await linked(reacting, { keys: byTable({ 'Show/part': 'k-show' }), fake: { names: { 'k-show': 'Show/part' }, collections: [{ id: 'C:7', name: 'Themes', modes: [{ modeId: '7:0', name: 'Light' }, { modeId: '7:1', name: 'Dark' }] }] } });
  const did = (name) => (re.at(name).reactions || []).map((x) => x.actions);
  // covers to-figma: reactions
  ok('a reaction goes to the layer, variable and mode it names, by its id; one that names what is not found, or nothing, is said and left out',
    isDeepStrictEqual((did('Goes')[0] || []).map((a) => [re.to(a.destinationId), a.navigation, a.destination]), [['k-on', 'NAVIGATE', undefined], ['Panel', 'SCROLL_TO', undefined]]) && isDeepStrictEqual(did('Goes')[1] || [], [{ type: 'BACK' }, (({ destination, ...r }) => ({ ...r, destinationId: null }))(node(null))])
    && isDeepStrictEqual(did('Sets'), [[{ type: 'SET_VARIABLE', variableId: 'V:k-show', variableValue: { type: 'VARIABLE_ALIAS', resolvedType: 'BOOLEAN', value: { type: 'VARIABLE_ALIAS', id: 'V:k-show' } } }, { type: 'SET_VARIABLE_MODE', variableCollectionId: 'C:7', variableModeId: '7:1' }]])
    && isDeepStrictEqual(did('Lost'), [[{ type: 'BACK' }]]) && !did('Unset').length && [/^Lost's on_click reaction \(no layer .*Gone/, /^Lost's on_click reaction \(where it goes is not stated/, /^Unset's .*Show\/none/, /^Unset's .*no one mode Dim/].every((x) => re.missing.some((m) => x.test(m))) && re.missing.length === 5, JSON.stringify([re.missing, did('Goes'), did('Sets'), did('Lost'), did('Unset')]));
  // the children that stay as a frame scrolls: the last ones, counted
  const spot = (y) => ({ absolute: { x: 0, y, end: 0, bottom: 0 }, constraints: { horizontal: 'min', vertical: 'min' } }), scrolls = (order, name, more) => part(order, name, { width: 100, height: 100, overflowDirection: 'VERTICAL', ...more });
  const stay = await linked({ a: scrolls(0, 'Last'), a0: part(0, 'A0', spot(0), 'a'), a1: part(1, 'A1', { ...spot(20), position: 'fixed' }, 'a'), a2: part(2, 'A2', { ...spot(40), position: 'fixed' }, 'a'),
    b: scrolls(1, 'First'), b0: part(0, 'B0', { ...spot(0), position: 'fixed' }, 'b'), b1: part(1, 'B1', spot(20), 'b'), c: scrolls(2, 'Flow', { layout: { direction: 'column', align: 'start', crossAlign: 'start' } }), c0: part(0, 'C0', {}, 'c'), c1: part(1, 'C1', { position: 'fixed' }, 'c'),
    d: scrolls(3, 'Stick'), d0: part(0, 'D0', { ...spot(0), position: 'sticky' }, 'd') });
  // covers to-figma: css-fixed css-sticky
  ok('the last children of a frame that are fixed are counted; ones not the last, in an auto layout, or sticky are said, their order kept',
    stay.at('Last').numberOfFixedChildren === 2 && ['First', 'Flow', 'Stick'].every((x) => stay.at(x).numberOfFixedChildren === 0) && isDeepStrictEqual(stay.at('First').children.map((x) => x.name), ['B0', 'B1']) && isDeepStrictEqual(stay.missing.map((m) => m.slice(0, 2)), ['B0', 'C1', 'D0']) && /^D0 \(it sticks as its parent scrolls: the plugin API writes no such behaviour\)$/.test(stay.missing[2]), JSON.stringify([stay.missing, ['Last', 'First', 'Flow', 'Stick'].map((x) => stay.at(x).numberOfFixedChildren)]));
  // a contract drawn onto the set it was drawn as writes nothing, and the set's layers are the ones they were; a pattern
  // repeats the library's layer, never the drawing's, which is removed (a source later in the tree, and a layer new to the set)
  { const { fakeFigma, runOffline, drawnShape } = await import('./offline-figma.mjs');
    const at = (x, y) => ({ absolute: { x, y } }), names = { Ink: 'k-ink', 'Size/s': 'k-s', 'Lead/s': 'k-l' };
    const c = bare({ words: { ...text({ ...at(10, 30), width: 80, height: 20 }), parent: 'root', order: 0, name: 'Placed' },
      styled: { ...text({ ...at(10, 60), styledTextSegments: [{ start: 0, end: 5, textDecoration: 'underline', color: 'rgb(255 0 0)' }, { start: 5, end: 10, typography: 'literal 18/24 semibold Brand Sans', letterSpacing: '10%' }] }), parent: 'root', order: 1, name: 'Styled' },
      bound: { ...text({ ...at(10, 90), color: 'Ink', typography: { fontFamily: 'Brand Sans', fontSize: 'Size/s', lineHeight: 'Lead/s', fontWeight: 600 } }), parent: 'root', order: 2, name: 'Bound' },
      tile: part(3, 'Tile', { ...at(100, 60), background: { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 2, y: 0 }, horizontalAlignment: 'START', source: { layer: 'Fx' } } }),
      fx: part(4, 'Fx', { ...at(100, 0), shadow: { layers: [{ type: 'DROP_SHADOW', blendMode: 'NORMAL', color: 'rgb(0 0 0 / 0.2)', x: 0, y: 2, blur: 4, spread: 0 }, { type: 'LAYER_BLUR', blur: 3 }] } }),
      grad: part(5, 'Grad', { ...at(100, 30), background: { type: 'GRADIENT_LINEAR', stops: [{ color: '#ff0000', position: 0 }, { color: 'Ink', position: 1 }], transform: [[1, 0, 0], [0, 1, 0]] } }),
      hid: part(6, 'Hid', { ...at(100, 90), background: '#ff0000', hiddenFills: [{ at: 0, paint: '#0000ff' }] }),
      pin: part(7, 'Pin', { ...at(0, 0), position: 'fixed', background: '#00ff00' }) },
      { props: { state: { type: 'enum', values: ['rest', 'on'], default: 'rest', figma: 'State' } }, variants: [{ when: { state: 'on' }, set: { 'grad.opacity': 0.5 } }] });
    delete c.anatomy.root.layout; Object.assign(c.anatomy.root, { overflow: 'hidden', overflowDirection: 'VERTICAL' });
    const keys = byTable(names, { textVars: true, values: { Ink: '#111111', 'Size/s': 14, 'Lead/s': 20 } }), fake = fakeFigma({ families: ['Brand Sans'] }), first = await runOffline(pluginCode(c, keys), fake), set = fake.byId.get(first.set);
    const all = (n) => [n, ...n.findAll()], by = (name) => all(set).filter((n) => n.name === name), sources = () => by('Tile').map((n) => n.fills[0] && n.fills[0].sourceNodeId), read = () => JSON.stringify([all(set).map((n) => n.id), drawnShape(set, fake.varNames)]);
    const update = async () => { const was = globalThis.figma; globalThis.figma = fake.figma; fake.figma.saveVersionHistoryAsync = saved; fake.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', '');
      try { return await new (async () => {}).constructor(pluginCode(c, keys, { before: PATCH_BEFORE(first.set), after: PATCH_AFTER, failed: PATCH_FAILED }))(); } finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; } };
    const was = read(), res = await update(), pinned = by('Pin')[0].parent;
    ok('the same contract drawn onto its own set writes nothing, every layer and value the one it was', !first.error && by('Fx')[0].effects.length === 2 && by('Hid')[0].fills.length === 2 && pinned.numberOfFixedChildren === 1 && !!by('Bound')[0].boundVariables.fontSize && res.changed && res.changed.layers === 0 && res.changed.kept === 2 && !res.missing.length && read() === was, JSON.stringify([first, res, sources()]).slice(0, 1500));
    by('Tile')[0].remove(); const back = await update();
    ok('…a pattern\'s layer new to the set repeats the library\'s layer beside it, not the removed drawing\'s', back.changed && isDeepStrictEqual(sources(), by('Fx').map((n) => n.id)), JSON.stringify([back, sources(), by('Fx').map((n) => n.id)])); }
  // a variant no longer drawn is removed from an unpublished set alone: in one published, or not known to be unpublished,
  // it stays, said, and the new variant goes clear of it (the variant's own status reads UNPUBLISHED in a published set:
  // figma-fact:variant-status-reads-unpublished)
  { const { fakeFigma, runOffline } = await import('./offline-figma.mjs');
    const states = (...values) => ({ contract: 1, component: 'Pill', props: { state: { type: 'enum', values, default: 'rest', figma: 'State' } }, anatomy: { root: { kind: 'container', width: 40, height: 20, background: '#ff0000' } }, variants: values.slice(1).map((v) => ({ when: { state: v }, set: { 'root.background': '#00ff00' } })) });
    const quiet = globalThis.setTimeout;
    for (const [what, status] of [['UNPUBLISHED'], ['CURRENT', 'CURRENT'], ['CHANGED', 'CHANGED'], ['an error', new Error('not signed in')], ['silence', 'never']]) {
      const fake = fakeFigma({}), first = await runOffline(pluginCode(states('rest', 'on'), {}), fake), set = fake.byId.get(first.set), on = set.children.find((v) => /on/i.test(v.name));
      on.createInstance(); set.layoutMode = 'NONE'; set.children.forEach((v, i) => { v.x = 24; v.y = 24 + i * 40; });
      if (status === 'never') { const real = fake.figma.getNodeByIdAsync, still = new Proxy(set, { get: (t, k) => (k === 'getPublishStatusAsync' ? () => new Promise(() => {}) : t[k]) }); fake.figma.getNodeByIdAsync = async (id) => (id === set.id ? still : real(id)); } else set.__set('__publishStatus', status);
      const was = globalThis.figma; globalThis.figma = fake.figma; fake.figma.saveVersionHistoryAsync = saved; fake.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', '');
      if (status === 'never') globalThis.setTimeout = (g, ms) => quiet(g, ms === 60000 ? 0 : ms);
      let res; try { res = await new (async () => {}).constructor(pluginCode(states('rest', 'off'), {}, { before: PATCH_BEFORE(set.id), after: PATCH_AFTER, failed: PATCH_FAILED }))(); } finally { globalThis.setTimeout = quiet; if (was === undefined) delete globalThis.figma; else globalThis.figma = was; }
      const off = set.children.find((v) => /off/i.test(v.name)), said = (res.missing || []).filter((m) => m.startsWith(`variant ${on.name} (no longer drawn, and kept`)), detail = JSON.stringify([res, set.children.map((v) => [v.name, v.x, v.y, v.height])]);
      if (what === 'UNPUBLISHED') ok('control: an update in place removes a variant no longer drawn from an unpublished set, its instances here counted', on.removed && !!off && res.changed.removed === 1 && res.orphaned === 1 && !said.length, detail),
        ok('…and names it, with the instances here that used it', isDeepStrictEqual(removedSaid(res).slice(1), [`  removed: variant ${on.name}, with its layers (1 instance(s) in this file used it)`]), detail);
      else ok(`an update in place keeps a variant no longer drawn where the set's publish status is ${what}, says so, and puts the new one clear of it`, !on.removed && !!off && res.changed.removed === 0 && res.changed.added === 1 && res.orphaned === 0 && said.length === 1 && off.y >= on.y + on.height, detail);
    }
    // a property no longer drawn, by the same rule: deleting it drops its values from every instance, in every file. The
    // set is asked once for all of them, and drawn onto again it writes nothing and says the same
    const worded = (props, ...values) => { const c = states(...values); return { ...c, props: { ...c.props, ...Object.fromEntries(props.map((p) => [p.toLowerCase(), { type: 'string', default: p, figma: p, sets: [p.toLowerCase()] }])) }, anatomy: { root: { ...c.anatomy.root, layout: { direction: 'row', align: 'start', crossAlign: 'start' } }, ...Object.fromEntries(['Label', 'Hint'].map((p, i) => [p.toLowerCase(), { ...text({ content: p }), parent: 'root', order: i, name: p }])) } }; };
    for (const [what, answer] of [['UNPUBLISHED', async () => 'UNPUBLISHED'], ['CURRENT', async () => 'CURRENT'], ['CHANGED', async () => 'CHANGED'], ['an error', async () => { throw new Error('not signed in'); }], ['silence', () => new Promise(() => {})]]) {
      const fake = fakeFigma({ families: ['Brand Sans'] }), first = await runOffline(pluginCode(worded(['Label', 'Hint'], 'rest', 'on'), {}), fake), set = fake.byId.get(first.set), real = fake.figma.getNodeByIdAsync;
      let asks = 0; const asked = new Proxy(set, { get: (t, k) => (k === 'getPublishStatusAsync' ? () => { asks++; return answer(); } : t[k]) });
      fake.figma.getNodeByIdAsync = async (id) => (id === set.id ? asked : real(id));
      const onto = async (c) => { const was = globalThis.figma; globalThis.figma = fake.figma; fake.figma.saveVersionHistoryAsync = saved; fake.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', ''); asks = 0;
        globalThis.setTimeout = (g, ms) => quiet(g, ms === 60000 && what === 'silence' ? 0 : ms);
        try { return await new (async () => {}).constructor(pluginCode(c, {}, { before: PATCH_BEFORE(set.id), after: PATCH_AFTER, failed: PATCH_FAILED }))(); } finally { globalThis.setTimeout = quiet; if (was === undefined) delete globalThis.figma; else globalThis.figma = was; } };
      const texts = () => Object.entries(set.componentPropertyDefinitions).filter(([, d]) => d.type === 'TEXT').map(([k]) => k), all = withUnder, had = texts();
      const read = () => JSON.stringify([all(set).map((n) => [n.id, n.name, n.x, n.y, n.width, n.height, n.characters, n.componentPropertyReferences]), set.componentPropertyDefinitions]);
      const says = (r) => (r.missing || []).filter((m) => /no longer drawn, and kept/.test(m)), row = (p) => new RegExp(`^property ${p} \\(no longer drawn, and kept: its set is published, or not known to be unpublished, publish status `);
      // every variant drawn still, the two properties alone gone
      const res = await onto(worded([], 'rest', 'on')), left = texts(), said = says(res), detail = JSON.stringify([had, left, asks, res]);
      if (what === 'UNPUBLISHED') { ok('control: an update in place deletes a property no longer drawn from an unpublished set', had.length === 2 && !left.length && !!res.changed && !said.length, detail);
        ok('…and names each, with its type', ['Label', 'Hint'].every((p) => removedSaid(res).includes(`  removed: property ${p} (TEXT, with the value any instance gave it)`)), detail); continue; }
      ok(`an update in place keeps each property no longer drawn where the set's publish status is ${what}, and says so`, had.length === 2 && isDeepStrictEqual(left, had) && said.length === 2 && ['Label', 'Hint'].every((p) => said.some((m) => row(p).test(m))), detail);
      ok(`…and each row says what an instance that set it shows now (publish status ${what})`, said.length === 2 && said.every((m) => /no layer drawn links to it, so an instance that set it keeps the value but shows what the set draws instead\)$/.test(m)), detail);
      if (what !== 'CURRENT') continue;
      { const f = fakeFigma({ families: ['Brand Sans'] }), c = worded(['Label'], 'rest', 'on'); c.anatomy.label.content = '{label}';
        const one = await runOffline(pluginCode(c, {}), f), kept = f.byId.get(one.set); kept.__set('__publishStatus', 'CURRENT');
        const was = globalThis.figma; globalThis.figma = f.figma; f.figma.saveVersionHistoryAsync = async () => ({ id: '1' }); f.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', '');
        let r; try { r = await new (async () => {}).constructor(pluginCode(worded([], 'rest', 'off'), {}, { before: PATCH_BEFORE(kept.id), after: PATCH_AFTER, failed: PATCH_FAILED }))(); } finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; }
        ok('…and a property a kept variant still links to is said so, never as one no layer links to', says(r).some((m) => row('Label').test(m) && /only layers of State=On, kept too, link to it/.test(m) && !/no layer drawn links to it/.test(m)), JSON.stringify(r)); }
      const both = await onto(worded([], 'rest', 'off')), once = asks, was = read(), again = await onto(worded([], 'rest', 'off'));
      ok('…the set asked once for its properties and its variants together', once === 1 && says(both).length === 3, JSON.stringify([once, both]));
      ok('…and a second update in place, over the variant and the properties it kept, writes nothing and says the same', isDeepStrictEqual(texts(), had) && set.children.length === 3 && isDeepStrictEqual([again.changed.layers, again.changed.added, again.changed.removed], [0, 0, 0]) && says(again).length === 3 && isDeepStrictEqual(again.missing, both.missing) && read() === was, JSON.stringify([both, again]));
      // a new property whose name a kept one of another type holds: Figma would number it, a further one each update
      const shown = worded([], 'rest', 'off'); shown.props.label = { type: 'boolean', default: true, figma: 'Label', shows: ['hint'] };
      const clash = await onto(shown), keys = () => Object.entries(set.componentPropertyDefinitions).map(([k, d]) => [k.replace(/#.*$/, ''), d.type]), after = keys(), stand = read(), repeat = await onto(shown);
      ok('a new property is not added where a kept one of another type holds its name, and the way on is said', isDeepStrictEqual(after, [['State', 'VARIANT'], ['Label', 'TEXT'], ['Hint', 'TEXT']]) && clash.missing.filter((m) => /^property Label \(BOOLEAN, not added: the set keeps its TEXT property of that name.*To go on: rename/.test(m)).length === 1, JSON.stringify([after, clash]));
      ok('…and a second update adds none either, and writes nothing', isDeepStrictEqual(keys(), after) && read() === stand && repeat.changed.layers === 0 && isDeepStrictEqual(repeat.missing, clash.missing), JSON.stringify([keys(), repeat]));
      // a new slot under a kept property's name stands beside it, unnumbered, so the next update finds it by name and type
      { const f = fakeFigma({ families: ['Brand Sans'] }), one = await runOffline(pluginCode(worded(['Label'], 'rest', 'on'), {}), f), held = f.byId.get(one.set); held.__set('__publishStatus', 'CURRENT');
        const slotted = states('rest', 'on'); slotted.props.label = { type: 'slot', figma: 'Label' }; slotted.anatomy.root.layout = { direction: 'row', align: 'start', crossAlign: 'start' }; slotted.anatomy.label = { kind: 'slot', parent: 'root', order: 0, name: 'Label', width: 10, height: 10 };
        const draw = async () => { const was = globalThis.figma; globalThis.figma = f.figma; f.figma.saveVersionHistoryAsync = async () => ({ id: '1' }); f.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', ''); try { return await new (async () => {}).constructor(pluginCode(slotted, {}, { before: PATCH_BEFORE(held.id), after: PATCH_AFTER, failed: PATCH_FAILED }))(); } finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; } };
        const defs = () => Object.entries(held.componentPropertyDefinitions).map(([k, d]) => [k.replace(/#.*$/, ''), d.type]), r1 = await draw(), d1 = defs(), r2 = await draw();
        ok("a new slot under a kept property's name stands beside it under that name, and a second update adds none", isDeepStrictEqual(d1, [['State', 'VARIANT'], ['Label', 'TEXT'], ['Label', 'SLOT']]) && isDeepStrictEqual(defs(), d1) && r2.changed.layers === 0 && r1.missing.some((m) => row('Label').test(m)), JSON.stringify([d1, defs(), r1, r2])); }
      // a layer the contract does not draw goes, named with what it held and where; the file does not say who made it
      const rest = set.children.find((v) => /rest/i.test(v.name)), mine = fake.figma.createFrame(), dot = fake.figma.createEllipse(); mine.name = 'By hand'; dot.name = 'Dot'; rest.appendChild(mine); mine.appendChild(dot);
      const swapped = rest.children.find((n) => n.name === 'Hint'), box = fake.figma.createFrame(); box.name = 'Hint'; rest.insertChild(rest.children.indexOf(swapped), box); swapped.remove();
      const cut = await onto(shown), lines = removedSaid(cut);
      ok('an update in place names each layer it removes, with what it held, and one drawn again as another type', isDeepStrictEqual([...(cut.removed || [])].sort(), [`${rest.name} › By hand`, `${rest.name} › By hand › Dot`, `${rest.name} › Hint (FRAME, drawn again as TEXT)`]), JSON.stringify(cut));
      ok('…says a layer a person added may be among them, a line for each; and nothing where none went', lines.length === 4 && /^3 thing\(s\) removed.*one a person added may be among them/.test(lines[0]) && lines.slice(1).every((l) => /^  removed: /.test(l)) && !removedSaid(await onto(shown)).length, JSON.stringify(lines));
      const stood = read(), took = { get: (t, k) => (k === 'getPublishStatusAsync' ? async () => { fake.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', 'newer'); return 'UNPUBLISHED'; } : t[k]) };
      fake.figma.getNodeByIdAsync = async (id) => (id === set.id ? new Proxy(set, took) : real(id));
      const lost = await onto(worded([], 'rest', 'off'));
      ok('…and one a newer drawing took over while the set was asked changes nothing', /^a newer drawing began while it asked whether the library set is published; nothing was changed/.test(lost.refused || '') && read() === stood, JSON.stringify(lost));
    } }
  // a changed contract drawn into the set that exists: field by field, what the patch leaves is what a fresh draw of the
  // second contract makes, and patching again writes nothing. The stand-in only notes a write to a part of a text, a cell,
  // a mode let go and a vector's points, so `kept` holds those as Figma does, over the stand-in's own figma
  { const { fakeFigma, drawnShape } = await import('./offline-figma.mjs'), NODES = createRequire(import.meta.url)('./figma-nodes.json');
    const setters = { TextStyleIdAsync: 'textStyleId', FontName: 'fontName', FontSize: 'fontSize', LineHeight: 'lineHeight', LetterSpacing: 'letterSpacing', TextCase: 'textCase', TextDecoration: 'textDecoration', ParagraphSpacing: 'paragraphSpacing', ParagraphIndent: 'paragraphIndent', ListSpacing: 'listSpacing', Hyperlink: 'hyperlink', Fills: 'fills', FillStyleIdAsync: 'fillStyleId' };
    const kept = (fake) => {
      const over = new WeakMap(), out = new WeakMap(), raw = new WeakMap(), isNode = (x) => !!x && typeof x === 'object' && typeof x.type === 'string' && typeof x.id === 'string' && !!x.__written;
      const own = (n) => { if (!over.has(n)) over.set(n, { runs: {}, bound: null, modes: {} }); return over.get(n); }, plain = (v) => JSON.parse(JSON.stringify(v === undefined ? null : v));
      const give = (v) => (v && typeof v.then === 'function' ? v.then(give) : Array.isArray(v) ? v.map(give) : isNode(v) ? wrap(v) : v);
      const take = (v) => (raw.has(v) ? raw.get(v) : Array.isArray(v) ? v.map(take) : typeof v === 'function' ? (...a) => take(v(...a.map(give))) : v);
      const whole = (n, f) => plain(f === 'boundVariables' ? n.boundVariables || {} : n[f]);
      const cut = (n, fields) => { const o = own(n), chars = [...String(n.characters)].map((_, i) => Object.fromEntries(fields.map((f) => [f, f === 'boundVariables' ? { ...whole(n, f), ...((o.bound || [])[i] || {}) } : o.runs[f] ? o.runs[f][i] : whole(n, f)])));
        return chars.reduce((segs, c, i) => { const last = segs[segs.length - 1]; if (last && isDeepStrictEqual(last.c, c)) last.end = i + 1; else segs.push({ start: i, end: i + 1, c }); return segs; }, []).map(({ c, ...s }) => ({ ...s, ...c })); };
      const full = (grid, but) => (r, k) => grid.children.some((x) => x !== but && x.layoutPositioning !== 'ABSOLUTE' && x.gridRowAnchorIndex <= r && r < x.gridRowAnchorIndex + (x.gridRowSpan || 1) && x.gridColumnAnchorIndex <= k && k < x.gridColumnAnchorIndex + (x.gridColumnSpan || 1));
      const land = (n, c) => { if (n.layoutMode !== 'GRID' || n.gridItemsPositioning === 'ROW_AUTO_FLOW') return; const taken = full(n, c); for (let r = 0; r < n.gridRowCount; r++) for (let k = 0; k < n.gridColumnCount; k++) if (!taken(r, k)) { c.__set('gridRowAnchorIndex', r); c.__set('gridColumnAnchorIndex', k); return; } n.__set('gridRowCount', n.gridRowCount + 1); land(n, c); };
      // what Figma does with a grid and a text's decoration, each as its probe found it: a HUG track reads 1 and written with
      // it is FIXED (figma-fact:grid-hug-track-written-with-no-value); a cell takes one layer, a cut moves its layers to
      // free cells, a full grid adds a row (figma-fact:grid-cut-track-moves-its-layers); a decoration's details are there
      // only on a decorated text (figma-fact:decoration-details-need-a-decoration)
      const track = (x) => (x.type === 'HUG' ? ('value' in x ? { ...x, type: 'FIXED' } : { ...x, value: 1 }) : x.type === 'FLEX' ? { value: 1, ...x } : x);
      const fits = (g, n, r, c, h, w) => { const taken = full(g, n); return r + h <= g.gridRowCount && c + w <= g.gridColumnCount && [...Array(h)].every((_, i) => [...Array(w)].every((__, j) => !taken(r + i, c + j))); };
      const cutTo = (g, axis, v) => { const at = `grid${axis}AnchorIndex`, span = `grid${axis}Span`, out = g.children.filter((c) => c.layoutPositioning !== 'ABSOLUTE' && c[at] + (c[span] || 1) > v), was = out.map((c) => [c[at], c[span], c.gridRowAnchorIndex, c.gridColumnAnchorIndex]), rows = g.gridRowCount;
        g[`grid${axis}Count`] = v; for (const c of out) { c.__set(span, 1); if (c[at] >= v) { c.__set('gridRowAnchorIndex', -9); land(g, c); } }
        if (axis === 'Row' && g.gridRowCount > v) { g.gridRowCount = rows; out.forEach((c, i) => { c.__set(span, was[i][1]); c.__set('gridRowAnchorIndex', was[i][2]); c.__set('gridColumnAnchorIndex', was[i][3]); }); throw new Error('in set_gridRowCount: Cannot delete occupied row'); } };
      const DETAILS = { textDecorationStyle: 'SOLID', textDecorationOffset: { unit: 'AUTO' }, textDecorationThickness: { unit: 'AUTO' }, textDecorationColor: { value: 'AUTO' }, textDecorationSkipInk: true };
      const decorated = (n) => { const o = own(n); return (o.runs.textDecoration || [n.textDecoration]).some((x) => x && x !== 'NONE'); };
      const calls = (n, k) => { const o = own(n), run = /^setRange(\w+)$/.exec(k);
        if (run && setters[run[1]]) return (i, j, v) => { const f = setters[run[1]], len = n.characters.length; if (!(i >= 0 && i < j && j <= len)) throw new Error(`in ${k}: ${i}-${j} of ${len}`); o.runs[f] = [...Array(len)].map((_, c) => (c >= i && c < j ? plain(v) : o.runs[f] ? o.runs[f][c] : whole(n, f))); };
        if (k === 'setRangeBoundVariable') return (i, j, f, v) => { o.bound = [...String(n.characters)].map((_, c) => { const b = { ...((o.bound || [])[c] || {}) }; if (c >= i && c < j) { if (v) b[f] = { type: 'VARIABLE_ALIAS', id: v.id }; else delete b[f]; } return b; }); };
        if (k === 'getStyledTextSegments') return (fields) => (fields.every((f) => f === 'listOptions') ? n[k](fields) : cut(n, fields));
        if (k === 'setGridChildPosition') return (r, c) => { const g = n.parent; if (g.gridItemsPositioning === 'ROW_AUTO_FLOW') throw new Error(`in ${k}: the grid flows`); if (r >= g.gridRowCount || c >= g.gridColumnCount || full(g, n)(r, c)) throw new Error(`in ${k}: no free cell ${r}, ${c}`); n.__set('gridRowAnchorIndex', r); n.__set('gridColumnAnchorIndex', c); };
        if (k === 'setReactionsAsync') return async (rs) => { for (const a of rs.flatMap((x) => x.actions || [])) { const to = a.type === 'NODE' && a.navigation === 'NAVIGATE' && fake.byId.get(a.destinationId); if (to && to.parent && to.parent.type !== 'PAGE') throw new Error(`in ${k}: a NAVIGATE goes to a top-level frame`); } return n[k](take(rs)); }; // (figma-fact:navigate-goes-to-top-level-only)
        if (k === 'setExplicitVariableModeForCollection') return (col, m) => { n[k](col, m); o.modes[col.id] = m; };
        if (k === 'clearExplicitVariableModeForCollection') return (col) => { delete o.modes[col.id]; };
        if (/^set(BoundVariable|FillsAsync)$/.test(k) && (n.__refuses || []).includes(k)) return () => { throw new Error(`in ${k}: refused`); };
        if (k === 'setVectorNetworkAsync') return async (v) => { if ((n.__refuses || []).includes('vectorNetwork')) throw new Error(`in ${k}: refused`); o.network = plain(v); };
        if (k === 'rescale') return (r) => { n[k](r); o.scale = (o.scale || 1) * r; };
        if (k === 'appendChild' || k === 'insertChild') return (...a) => { const c = take(a[a.length - 1]), was = c.parent; n[k](...a.map(take)); if (was !== n) land(n, c); };
        return null; };
      const wrap = (n) => { if (out.has(n)) return out.get(n);
        const p = new Proxy(n, { has: (t, k) => k in t, get(t, k) { const o = own(t);
          if (o.runs[k]) return o.runs[k].every((v) => isDeepStrictEqual(v, o.runs[k][0])) ? o.runs[k][0] : fake.figma.mixed;
          if (k === 'boundVariables' && o.bound) { const b = { ...t.boundVariables }; for (const c of o.bound) for (const [f, v] of Object.entries(c)) b[f] = [...(Array.isArray(b[f]) ? b[f] : []), v]; return b; }
          if (k === 'explicitVariableModes') return { ...o.modes };
          if (k === 'vectorNetwork' && o.network) return o.network; if (k === 'scaleFactor' && t.type === 'INSTANCE') return o.scale || 1;
          if (k in DETAILS && t.type === 'TEXT') return !decorated(t) ? null : t[k] === undefined || t[k] === null ? DETAILS[k] : t[k];
          const v = t[k]; if (typeof v === 'function') return calls(t, k) || ((...a) => give(v.apply(t, a.map(take)))); return give(v); },
        set(t, k, v) { const o = own(t); if (k === 'characters') { o.runs = {}; o.bound = null; } delete o.runs[k]; if (k === 'vectorPaths') delete o.network;
          if (k in DETAILS && k !== 'textDecorationSkipInk' && !decorated(t)) throw new Error(`in set_${k}: Cannot set it on a non-underlined text range`);
          if (/^grid(Row|Column)Sizes$/.test(k)) v = v.map(track);
          const span = /^grid(Row|Column)Span$/.exec(k), count = /^grid(Row|Column)Count$/.exec(k), g = t.parent;
          if (span && g && g.layoutMode === 'GRID' && g.gridItemsPositioning !== 'ROW_AUTO_FLOW' && !fits(g, t, t.gridRowAnchorIndex, t.gridColumnAnchorIndex, span[1] === 'Row' ? v : t.gridRowSpan || 1, span[1] === 'Row' ? t.gridColumnSpan || 1 : v)) throw new Error(`in set_${k}: the cells are taken, or not there`);
          if (count && t.gridAutoTracks === 'ROWS' && count[1] === 'Row') throw new Error(`in set_${k}: the grid adds its own rows`);
          if (count && v < t[k]) { cutTo(t, count[1], v); return true; }
          t[k] = take(v); return true; } });
        out.set(n, p); raw.set(p, n); return p; };
      const figma = new Proxy(fake.figma, { get(t, k) { const v = t[k]; return typeof v === 'function' ? (...a) => give(v.apply(t, a.map(take))) : give(v); }, set(t, k, v) { t[k] = take(v); return true; } });
      return { figma, own, cut, wrap };
    };
    const FACES = Object.values(setters), themes = [{ id: 'C:7', name: 'Themes', variables: ['k-themes'], modes: [{ modeId: '7:0', name: 'Light' }, { modeId: '7:1', name: 'Dark' }] }];
    const TYPE = { 'Size/s': 'k-s', 'Font/f': 'k-f', 'Weight/w': 'k-w', 'Line/l': 'k-l', 'Track/t': 'k-t', 'Para/p': 'k-p', 'Indent/i': 'k-i' };
    const keys = byTable({ Ink: 'k-ink', ...TYPE }, { textVars: true, variants: { Dot: { Dot: 'k-dot' } }, values: { Ink: '#111111', 'Size/s': 14, 'Font/f': 'Brand Sans', 'Weight/w': 600, 'Line/l': 20, 'Track/t': 1, 'Para/p': 6, 'Indent/i': 4 }, modes: { theme: [{ collection: 'Themes', key: 'k-themes', names: { light: 'Light', dark: 'Dark' } }] } });
    const file = () => { const fake = fakeFigma({ families: ['Brand Sans'], names: { 'k-ink': 'Ink', ...Object.fromEntries(Object.entries(TYPE).map(([n, k]) => [k, n])) }, collections: themes, known: { 'k-dot': { name: 'Dot' } } }), k = kept(fake); let set = null;
      const run = async (c, onto) => { const { scale, ...of } = c, held = scale ? { ...keys, records: { '': { root: { id: '1:1' }, i: { id: '1:9', scaleFactor: scale } } } } : keys; c = of; const was = globalThis.figma; globalThis.figma = k.figma; fake.figma.saveVersionHistoryAsync = saved; fake.figma.root.setSharedPluginData(DATA_NS, 'to-figma-running', onto ? '' : '1');
        try { const res = await new (async () => {}).constructor(onto ? pluginCode(c, held, { before: PATCH_BEFORE(set), after: PATCH_AFTER, failed: PATCH_FAILED }) : `const __token = 1;\n${pluginCode(c, held)}`)(); if (!onto) set = res.set; return res; }
        finally { if (was === undefined) delete globalThis.figma; else globalThis.figma = was; } };
      // the set as it stands: every property, and what `kept` holds, each layer named by its place, never its id
      const read = () => { const top = fake.byId.get(set), ids = new Map(), all = (n, at) => { ids.set(n.id, at); return [n, ...(n.children || []).flatMap((c, i) => all(c, `${at}/${i} ${c.name}`))]; }, nodes = all(top, 'set');
        const named = (v) => JSON.parse(JSON.stringify(v), (key, x) => (key === 'calls' || key === 'cornerRadius' && x === undefined || (key === 'targetAspectRatio' && x === null) ? undefined : typeof x === 'string' && ids.has(x) ? ids.get(x) : x));
        // (a text's own faces are read by run, where one never written and one written back to what it was read the same; its modes as `kept` holds them, the stand-in noting one set and never one let go; an instance's size as it stands, not whether it was written)
        const shape = Object.fromEntries(Object.entries(drawnShape(top, fake.varNames)).map(([at, x]) => [at, Object.fromEntries(Object.entries(x).filter(([k]) => k !== 'modes' && !(x.type === 'TEXT' && FACES.includes(k)) && !(x.type === 'INSTANCE' && /^(width|height)$/.test(k))))]));
        return named({ shape, own: nodes.map((n) => { const o = k.own(n); return { at: ids.get(n.id), modes: o.modes, scale: o.scale || 1, size: n.type === 'INSTANCE' ? [n.width, n.height] : undefined, network: n.type === 'VECTOR' ? k.wrap(n).vectorNetwork : undefined, cell: n.parent && n.parent.layoutMode === 'GRID' ? [n.gridRowAnchorIndex, n.gridColumnAnchorIndex] : undefined, runs: n.type === 'TEXT' ? k.cut(n, [...FACES, 'boundVariables']) : undefined }; }) }); };
      return { run, read, layer: (name) => fake.byId.get(set).findOne((n) => n.name === name) }; };
    const at = { absolute: { x: 10, y: 10 } }, words = (...some) => { const styledTextSegments = some.flatMap((r) => [...(r.start ? [{ start: 0, end: r.start }] : []), r, { start: r.end, end: 10 }]); return { a: { ...text({ ...at, width: 80, height: 20, ...(styledTextSegments.length && { styledTextSegments }) }), parent: 'root', order: 0, name: 'Words' } }; }, whole = (more) => ({ a: { ...words().a, ...more } });
    const one = (more) => ({ a: part(0, 'One', { ...at, ...more }), b: part(1, 'Two', { absolute: { x: 60, y: 10 } }) }), cell = (row, column, more) => ({ row, column, rowSpan: 1, columnSpan: 1, ...more });
    const tracks = (g, ...cells) => ({ g: part(0, 'Grid', { ...at, width: 300, height: 100, layout: { direction: 'grid', align: 'start', crossAlign: 'start', grid: { columns: 2, rows: 2, columnGap: 8, rowGap: 8, ...g } } }), ...Object.fromEntries(cells.map((c, i) => [`c${i}`, part(i, `C${i}`, { cell: c }, 'g')])) });
    const scroll = (...fixed) => ({ s: part(0, 'Scroll', { ...at, width: 100, height: 100, overflowDirection: 'VERTICAL' }), ...Object.fromEntries([0, 1, 2].map((i) => [`k${i}`, part(i, `K${i}`, { absolute: { x: 0, y: i * 20 }, constraints: { horizontal: 'min', vertical: 'min' }, ...(fixed.includes(i) && { position: 'fixed' }) }, 's')])) });
    const vector = (more) => ({ v: { kind: 'graphic', parent: 'root', order: 0, name: 'Shape', ...at, width: 10, height: 10, background: '#ff0000', paths: [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 L 10 10 L 0 10 Z' }], ...more } });
    const points = (...vertexRadii) => vector({ radius: 'mixed', vertexRadii }), scaled = (scale) => ({ i: { kind: 'instance', parent: 'root', order: 0, name: 'Dot', component: 'Dot', key: 'k-dot', with: {}, ...at }, scale });
    const goes = (layer, more) => ({ reactions: [click(node({ layer }, { navigation: 'SCROLL_TO', transition: { type: 'SCROLL_ANIMATE', duration: 0.3, easing: { type: 'EASE_OUT' } }, ...more }))] }), two = [cell(0, 0), cell(0, 1)];
    const cases = [
      ['reactions', one({}), one(goes('Two'))], ['a reaction\'s action', one(goes('Two')), one(goes('Two', { transition: null }))],
      ['a reaction to a layer new to the set', one({}), { ...one(goes('New')), n: part(2, 'New', { absolute: { x: 90, y: 10 } }) }], ['the reaction of a layer new to the set', one({}), { ...one({}), n: part(2, 'New', { absolute: { x: 90, y: 10 }, ...goes('Two') }) }],
      ['fixed children', scroll(), scroll(1, 2)], ['fewer fixed children', scroll(1, 2), scroll(2)],
      ...[['size', { typography: 'literal 18/24 semibold Brand Sans' }], ['spacing', { letterSpacing: '10%' }], ['decoration', { textDecoration: 'underline' }], ['colour', { color: 'rgb(255 0 0)' }], ['bound colour', { color: 'Ink' }], ['link', { hyperlink: { type: 'URL', value: 'https://example.com' } }]].flatMap(([name, r]) => [[`a run's ${name}`, words(), words({ start: 0, end: 5, ...r })], [`a run's ${name} let go`, words({ start: 0, end: 5, ...r }), words()], [`where a run's ${name} ends`, words({ start: 0, end: 5, ...r }), words({ start: 2, end: 8, ...r })]]),
      ['a run\'s bound size', words(), words({ start: 0, end: 5, typography: { fontFamily: 'Brand Sans', fontSize: 'Size/s', fontWeight: 600 } })],
      ...Object.entries({ textDecorationStyle: 'wavy', textDecorationOffset: '3px', textDecorationThickness: '8%', textDecorationColor: '#ff0000', textDecorationSkipInk: false }).map(([k, v]) => [k, whole({ textDecoration: 'underline' }), whole({ textDecoration: 'underline', [k]: v })]),
      ...Object.entries({ paragraphIndent: 12, textWrapStyle: 'balance', hangingPunctuation: true, hangingList: true }).map(([k, v]) => [k, whole({}), whole({ [k]: v })]),
      ['grid gaps', tracks({}, ...two), tracks({ columnGap: 16, rowGap: 24 }, ...two)], ['more grid tracks', tracks({}, ...two), tracks({ columns: 3, rows: 3 }, ...two, cell(2, 2))], ['fewer grid tracks', tracks({}, cell(0, 0), cell(1, 1)), tracks({ columns: 1, rows: 2 }, cell(0, 0), cell(1, 0))],
      ['grid track sizes', tracks({}, ...two), tracks({ columnSizes: [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'FIXED', value: 30 }, { type: 'HUG' }] }, ...two)], ['a hugging track recorded with the value Figma reads', tracks({}, ...two), tracks({ rowSizes: [{ type: 'FIXED', value: 30 }, { type: 'HUG', value: 1 }] }, ...two)], ['fewer grid columns under a layer', tracks({}, ...two, cell(1, 0), cell(1, 1)), tracks({ columns: 1, rows: 4 }, cell(0, 0), cell(1, 0), cell(2, 0), cell(3, 0))],
      ['two cells that change places', tracks({}, ...two), (({ g, c0, c1 }) => ({ g, c1: { ...c1, order: 0, cell: cell(0, 0) }, c0: { ...c0, order: 1, cell: cell(0, 1) } }))(tracks({}, ...two))], ['grid spans', tracks({}, cell(0, 0), cell(1, 0)), tracks({}, cell(0, 0, { columnSpan: 2 }), cell(1, 0))], ['grid spans let go', tracks({}, cell(0, 0, { columnSpan: 2 }), cell(1, 0)), tracks({}, cell(0, 0), cell(0, 1))], ['a cell\'s alignment', tracks({}, ...two), tracks({}, cell(0, 0, { alignX: 'CENTER', alignY: 'MAX' }), cell(0, 1))],
      ['a grid that adds its rows', tracks({}, ...two), tracks({ gridAutoTracks: 'ROWS', gridItemsPositioning: 'ROW_AUTO_FLOW' }, ...two)],
      ['modes', one({ modes: { theme: 'light' } }), one({ modes: { theme: 'dark' } })], ['a mode set', one({}), one({ modes: { theme: 'dark' } })], ['a mode let go', one({ modes: { theme: 'dark' } }), one({})],
      ['rotation', one({}), one({ rotation: 90 })], ['flip', one({}), one({ flip: 'x' })], ['aspect ratio', one({}), one({ targetAspectRatio: { x: 2, y: 1 } })], ['aspect ratio let go', one({ targetAspectRatio: { x: 2, y: 1 } }), one({})],
      ['a vector\'s radius', vector({}), vector({ radius: 3 })], ['a vector\'s points', vector({}), points([0, 0, 3])], ['a vector\'s points let go', points([0, 0, 3]), vector({})], ['which of a vector\'s points is rounded', points([0, 0, 3]), points([10, 10, 2])],
      ['an instance\'s scale', scaled(1), scaled(2)], ['an instance\'s scale let go', scaled(2), scaled(1)], ['reactions cleared', one(goes('Two')), one({ reactions: 'none' })],
      ...Object.entries({ family: { fontFamily: { token: 'Font/f' } }, weight: { fontWeight: 'Weight/w' }, 'line height': { lineHeight: 'Line/l' } }).map(([k, t]) => [`a run's bound ${k}`, { typography: { fontFamily: 'Brand Sans', fontSize: 14, fontWeight: 600, ...t } }]).concat([['a run\'s bound letter spacing', { letterSpacing: 'Track/t' }], ['a run\'s bound paragraph spacing', { paragraphSpacing: 'Para/p' }], ['a run\'s bound paragraph indent', { paragraphIndent: 'Indent/i' }]]).flatMap(([name, r]) => [[name, words(), words({ start: 0, end: 5, ...r })], [`${name} let go`, words({ start: 0, end: 5, ...r }), words()]]),
    ];
    const differ = (a, b, p = '') => (isDeepStrictEqual(a, b) ? [] : a && b && typeof a === 'object' && typeof b === 'object' ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differ(a[k], b[k], `${p}.${k}`)) : [`${p}: ${JSON.stringify(a)} for ${JSON.stringify(b)}`]);
    const free = ({ scale, ...anatomy }) => { const c = bare(anatomy, scale ? { figma: { name: 'X', id: '1:1' }, scale } : {}); delete c.anatomy.root.layout; return c; };
    for (const [name, a, b] of cases) {
      const f = file(), g = file(); let res = null, again = null, off = null, same = false;
      try { await f.run(free(a)); const before = f.read(); await g.run(free(b)); same = isDeepStrictEqual(before, g.read()); res = await f.run(free(b), true); off = differ(f.read(), g.read()); again = await f.run(free(b), true); } catch (e) { off = [e.message]; }
      ok(`a changed contract writes ${name}: what a fresh draw makes, once`, !same && !off.length && res.changed.layers > 0 && !res.missing.length && again.changed.layers === 0 && !again.missing.length, JSON.stringify([name, { same }, off, res && [res.changed, res.missing], again && [again.changed, again.missing]]).slice(0, 1800));
    }
    { const f = file(); await f.run(free(one(goes('Two')))); const was = f.read(), res = await f.run(free(one({})), true);
      ok('…a contract that states no reaction leaves the library\'s, and says so', isDeepStrictEqual(f.read(), was) && res.missing.length === 1 && /^One's 1 prototype reaction\(s\) \(ON_CLICK: /.test(res.missing[0]), JSON.stringify(res.missing)); }
    // one Figma refuses is said by the layer and the value it did not take
    for (const [name, a, b, layer, refuses, said] of [['a turn', one({}), one({ rotation: 90 }), 'One', 'rotation', /^One rotation -?90 \(/], ['an opacity', one({}), one({ opacity: 0.5 }), 'One', 'opacity', /^One opacity 0\.5 \(/], ['a vector\'s points', vector({}), points([0, 0, 3]), 'Shape', 'vectorNetwork', /^Shape vector network .*3.* \(/]]) {
      const f = file(); await f.run(free(a)); f.layer(layer).__set('__refuses', [refuses]); const res = await f.run(free(b), true);
      ok(`${name} Figma refuses is said with its layer and the value`, res.missing.length === 1 && said.test(res.missing[0]), JSON.stringify(res.missing)); }
    // …and so is a variable or a pattern a whole layer did not take
    { const tiles = (scalingFactor) => ({ ...one({ background: { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor, spacing: { x: 2, y: 0 }, horizontalAlignment: 'START', source: { layer: 'Two' } } }) });
      for (const [name, a, b, method, said] of [['a variable', one({}), one({ minWidth: 'Size/s' }), 'setBoundVariable', /^One minWidth bound to Size\/s \(/], ['a pattern', tiles(1), tiles(2), 'setFillsAsync', /^One fills .*"scalingFactor":2.* \(/]]) {
        const f = file(); await f.run(free(a)); f.layer('One').__set('__refuses', [method]); const res = await f.run(free(b), true);
        ok(`${name} Figma refuses a whole layer is said with its layer and the value`, res.missing.length === 1 && said.test(res.missing[0]), JSON.stringify(res.missing)); } }
    // every property the draw writes on a layer is one the patch can write, both read off their own code: a field the draw
    // comes to write and the patch does not is red here. Left out, each for its reason
    const src = fs.readFileSync(new URL('./to-figma.mjs', import.meta.url), 'utf8'), bareCode = (s) => s.replace(/(^|\s)\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''), cutAt = (from, to) => { const i = src.indexOf(from), j = src.indexOf(to, i); assert.ok(i >= 0 && j > i, `${from} … ${to}`); return src.slice(i, j); };
    const runtime = bareCode(cutAt('const RUNTIME = async', '\n};\n').split('\n').filter((l) => !/^\s*const (LEGACY_PROPS|SCREEN_KEEP) =/.test(l)).join('\n')), patch = bareCode(PATCH_AFTER);
    const writable = new Set(Object.values(NODES.types).flatMap((t) => t.props.filter((p) => !(t.readonly || []).includes(p)))), methods = new Set(Object.values(NODES.types).flatMap((t) => t.methods || []));
    const writes = (s) => new Set([...[...s.matchAll(/\.([a-zA-Z]\w*)\s*=(?![=>])/g)].map((m) => m[1]).filter((x) => writable.has(x)), ...[...s.matchAll(/(['"])([a-zA-Z]\w*)\1/g)].map((m) => m[2]).filter((x) => writable.has(x) || (methods.has(x) && /^set/.test(x))), ...[...s.matchAll(/\.((?:set|clear|lock|unlock|rescale|swap)\w*)\(/g)].map((m) => m[1]).filter((x) => methods.has(x))]);
    // (what the patch writes: a name assigned or a method called, and one in a list it writes from; a name it only reads is not)
    const patchWrites = (s) => writes(s.split('\n').map((l) => (/^\s*const (FIELDS|RUNS|COUNTS|PLACE|TRACKS) = |\b(to|c)\[f\] = /.test(l) ? l : l.replace(/(['"])\w+\1/g, "''"))).join('\n').replace(/\["\w+","(setRange\w+)"\]/g, "'$1'"));
    const bySetter = (x) => [`set${x[0].toUpperCase()}${x.slice(1)}Async`]; // (a property Figma writes by its own call)
    const elsewhere = { selection: 'the page\'s', setPluginData: 'the drawing\'s own mark', setSharedPluginData: 'the drawing\'s own mark', gridStyleId: 'a screen\'s own frame', setGridStyleIdAsync: 'a screen\'s own frame', explicitVariableModes: 'written by setExplicitVariableModeForCollection', documentationLinks: 'only cleared, on a set drawn over in place', description: 'as documentationLinks; a slot\'s goes with its property' };
    const lost = [...writes(runtime)].filter((x) => ![x, ...bySetter(x)].some((w) => patchWrites(patch).has(w)) && !elsewhere[x]);
    ok('every property the draw writes the patch writes too', writes(runtime).size > 80 && !lost.length, JSON.stringify([writes(runtime).size, lost]));
    // (its two lists, FIELDS and RUNS, are what the check reads: each entry the draw writes is missed once it is taken out)
    const lists = ['FIELDS', 'RUNS'].map((n) => new RegExp(`const ${n} = \\[.*\\];`).exec(patch)[0]), drawn = writes(runtime);
    const entries = lists.flatMap((l, i) => (i ? [...l.matchAll(/\["\w+","(\w+)"\]/g)] : [...l.matchAll(/"(\w+)"/g)]).map((m) => [l, m[1]])).filter(([, x]) => drawn.has(x));
    const unseen = entries.filter(([l, x]) => patchWrites(patch.replace(l, () => l.replace(new RegExp(`(['"])${x}\\1`), '$1$1'))).has(x)).map(([, x]) => x);
    // (the three sizing modes are written a second time, once the size is)
    ok('…and a field taken out of either list is missed', entries.length > 80 && isDeepStrictEqual(unseen.sort(), ['counterAxisSizingMode', 'primaryAxisSizingMode', 'textAutoResize']), JSON.stringify([entries.length, unseen])); }
  // the states Figma draws as variants, the boolean and text properties, and a layer one state renames
  const states = ['Hover', 'Focus', 'Pressed', 'Disabled'], reds = { Rest: 0, Hover: 0.2, Focus: 0.4, Pressed: 0.6, Disabled: 0.8 };
  const set = { ...bare({ i: box({ parent: 'root', order: 0, name: 'Icon' }), l: text({ parent: 'root', order: 1, name: 'Label', content: '{label}' }) }),
    props: { state: { type: 'enum', values: ['rest', ...states.map((x) => x.toLowerCase())], default: 'rest', figma: 'State' }, checked: { type: 'boolean', default: false, figma: 'Checked' }, icon: { type: 'boolean', default: true, figma: 'Show icon' }, label: { type: 'string', default: 'Save', figma: 'Label' } },
    variants: [...states.map((x) => ({ when: { state: x.toLowerCase() }, set: { 'root.background': `rgb(${reds[x] * 255} 0 0)`, ...(x === 'Hover' && { 'l.name': 'Label over' }) } })), { when: { checked: true }, set: { 'root.radius': 7 } }, { when: { icon: false }, remove: ['i'] }] };
  set.anatomy.root.background = 'rgb(0 0 0)';
  const [s, sAgain] = [await drawnOffline(set, {}, { families: ['Brand Sans'] }), await drawnOffline(set, {}, { families: ['Brand Sans'] })];
  const drawn = (state, checked, layer = '') => s.shape[`X/Checked=${checked}, State=${state}${layer}`] || {}, { defs = {} } = s.shape.X;
  // covers to-figma: variant state-hover state-focus state-pressed state-disabled state-checked
  ok('each state is the variant of its name with its own look, the variant properties saying every value, the same twice',
    isDeepStrictEqual(defs.State, { type: 'VARIANT', defaultValue: 'Rest', variantOptions: ['Rest', ...states] }) && isDeepStrictEqual(defs.Checked, { type: 'VARIANT', defaultValue: 'False', variantOptions: ['False', 'True'] })
    && Object.entries(reds).every(([x, red_]) => ['False', 'True'].every((on) => isDeepStrictEqual(drawn(x, on).fills, [solid(red_, 0, 0)]) && drawn(x, on).topLeftRadius === (on === 'True' ? 7 : undefined))) && isDeepStrictEqual(s.shape, sAgain.shape), JSON.stringify(s.shape));
  // covers to-figma: boolean-visibility text-prop
  ok('…a boolean property shows its layer and a text property is its layer\'s words',
    isDeepStrictEqual(defs['Show icon'], { type: 'BOOLEAN', defaultValue: true }) && /^Show icon#/.test((drawn('Rest', 'False', '/Icon').componentPropertyReferences || {}).visible) && isDeepStrictEqual(defs.Label, { type: 'TEXT', defaultValue: 'Save' })
    && /^Label#/.test((drawn('Rest', 'False', '/Label').componentPropertyReferences || {}).characters) && drawn('Rest', 'False', '/Label').characters === 'Save', JSON.stringify([defs, drawn('Rest', 'False', '/Icon'), drawn('Rest', 'False', '/Label')]));
  // covers to-figma: pointer-name
  ok('…a layer one pointer state renames has that name in its variant and its own in every other', ['False', 'True'].every((on) => ['Rest', ...states].every((x) => ['Label', 'Label over'].every((name) => (drawn(x, on, `/${name}`).type === 'TEXT') === (name === (x === 'Hover' ? 'Label over' : 'Label'))))), JSON.stringify(Object.keys(s.shape)));
  // a paint switched off is drawn unseen at its place, its token bound; `none` drops it, and a part that states none is as it was
  const blue = 'rgb(0 0 255)', green = { type: 'SOLID', color: 'rgb(0 255 0)', opacity: 0.5 }, unseen = (x) => ({ ...x, visible: false });
  const unlit = await linked({ a: part(0, 'Under', { background: blue, hiddenFills: [{ at: 0, paint: 'rgb(255 0 0)' }, { at: 2, paint: green }] }), b: part(1, 'Alone', { hiddenFills: [{ at: 0, paint: 'Fill/quiet' }] }), c: part(2, 'Cleared', { background: blue, hiddenFills: 'none' }), d: part(3, 'Plain', { background: blue }) }, { keys: byTable({ 'Fill/quiet': 'k-quiet' }), fake: { names: { 'k-quiet': 'Fill/quiet' } } });
  const quiet = unlit.at('Alone').fills || [];
  ok('a paint switched off is drawn unseen at its place in the list, bound to its token; none stated or `none` draws none',
    isDeepStrictEqual(unlit.at('Under').fills, [unseen(solid(1, 0, 0)), solid(0, 0, 1), unseen(solid(0, 1, 0, 0.5))]) && quiet.length === 1 && quiet[0].visible === false && quiet[0].boundVariables.color.id === 'V:k-quiet'
    && ['Cleared', 'Plain'].every((x) => isDeepStrictEqual(unlit.at(x).fills, [solid(0, 0, 1)])) && !unlit.missing.length, JSON.stringify([unlit.missing, ['Under', 'Alone', 'Cleared', 'Plain'].map((x) => unlit.at(x).fills)]));
}
passed();
