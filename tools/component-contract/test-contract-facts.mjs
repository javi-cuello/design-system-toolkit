#!/usr/bin/env node
// tools/component-contract/derive.cjs: each capability of a layer the walk records, as the contract states it, and what an older
// snapshot leaves unread (the rest of derive's cases are test-contract.mjs's).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import os from 'node:os';
import { walkKeys } from '../parity/spec-keys.mjs';
import { ok, passed } from './fixtures/cases.mjs';

const require = createRequire(import.meta.url);
const { versionLess } = require('../snapshot/spec.cjs');
const { derive, expand, ownStyling, ownInsides, mainsFrom } = require('./derive.cjs');

// stage S3's battery, derive's leg: one row per capability, its layer as the walk records it (plugins/design-system-snapshot/
// code.js) and what the contract must say of it. The capability's Figma property and its source are capabilities.json's, said
// in a failure; the words are Figma's own, lower-cased where the contract writes a word (its sizes, alignment and roles as
// rules.mjs names them). A row: [ids, the layer, the field of its part, the value], then its parent's fields where it needs any
{
  const caps = new Map(require('./capabilities.json').map((c) => [c.id, c]));
  const at = [[0.5, 0, 0.25], [0, 1, 0]], stops = [{ position: 0, color: 'rgb(255 0 0)' }, { position: 0.4, color: 'rgb(0 0 255 / 0.5)' }];
  const paint = (type, more = {}) => ({ type, ...more, transform: at, stops });
  const shadow = (more = {}) => ({ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, spread: 3, color: 'rgb(0 0 0 / 0.2)', ...more });
  const drops = (...ls) => ({ effect: 'literal', effects: ls.map((l) => l.type), effectLayers: ls });
  const text = (more) => ({ type: 'TEXT', text: 'Words here', ...more }), line = (more) => ({ strokes: ['rgb(0 0 0)'], strokeSides: [2, 2, 2, 2], strokeAlign: 'INSIDE', ...more });
  const grid = { columns: 2, rows: 1, columnGap: 16, rowGap: 24, columnSizes: [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }], rowSizes: [{ type: 'HUG' }] };
  const inGrid = { layout: 'GRID', grid }, cell = { row: 0, column: 1, rowSpan: 1, columnSpan: 1, alignX: 'CENTER', alignY: 'MAX' }, spanning = { ...cell, column: 0, columnSpan: 2 };
  const literal = { textStyle: 'literal', fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular' }, guides = [{ pattern: 'GRID', sectionSize: 8, visible: true, color: { r: 1, g: 0, b: 0, a: 0.1 } }];
  const widths = { widthProfile: 'CUSTOM', variableWidthPoints: [{ position: 0, width: 1 }, { position: 1, width: 0.5 }] };
  const placed = (more) => ({ type: 'INSTANCE', instanceOf: 'Icon', ...more }), notes = [{ text: 'Reads its label', category: 'Accessibility', properties: ['fills'] }];
  const coloured = [{ start: 0, end: 3, fills: ['Color/a'] }, { start: 3, end: 10, fills: ['Color/b'], fillStyle: 'Ink' }];
  const row = (more) => ({ layout: 'HORIZONTAL', pad: [0, 0, 0, 0], gap: 0, align: 'MIN/MIN', ...more });
  const rows = [
    ['layout-grid', inGrid, 'layout.direction', 'grid'], ['layout-grid', inGrid, 'layout.grid.columns', 2], ['layout-grid', inGrid, 'layout.grid.rows', 1],
    ['grid-track-sizes', inGrid, 'layout.grid.columnSizes', [{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 1 }]], ['grid-track-sizes', inGrid, 'layout.grid.rowSizes', [{ type: 'HUG' }]],
    ['grid-gap', inGrid, 'layout.grid.rowGap', 24], ['grid-gap', { ...inGrid, bindings: { gridColumnGap: 'Space/16' } }, 'layout.grid.columnGap', 'Space/16'],
    ['grid-child-span', { cell: spanning }, 'cell.columnSpan', 2, inGrid], ['grid-child-anchor', { cell }, 'cell.column', 1, inGrid], ['grid-child-anchor', { cell }, 'cell.row', 0, inGrid],
    ['grid-child-align', { cell }, 'cell.alignX', 'CENTER', inGrid], ['grid-child-align', { cell }, 'cell.alignY', 'MAX', inGrid],
    ['fill-in-grid', { cell, sizing: 'FILL/FIXED' }, 'width', 'fill', inGrid],
    ['size-fill-cross', { sizing: 'FILL/FIXED' }, 'width', 'fill', { layout: 'VERTICAL', align: 'MIN/MIN' }],
    ['item-spacing', row({ gap: 12 }), 'layout.gap', 12], ['negative-gap', row({ gap: -8 }), 'layout.gap', -8],
    ['item-spacing-auto', row({ align: 'SPACE_BETWEEN/MIN' }), 'layout.align', 'space-between'],
    ['main-align-space-evenly', row({ align: 'SPACE_EVENLY/MIN' }), 'layout.align', 'space-evenly'], ['main-align-space-around', row({ align: 'SPACE_AROUND/MIN' }), 'layout.align', 'space-around'],
    ...[['MIN', 'start'], ['CENTER', 'center'], ['MAX', 'end']].flatMap(([v, want]) => [['main-align-start-center-end', row({ align: `${v}/BASELINE` }), 'layout.align', want], ['cross-align', row({ align: `SPACE_BETWEEN/${v}` }), 'layout.crossAlign', want]]),
    ['cross-align-baseline', row({ align: 'MIN/BASELINE' }), 'layout.crossAlign', 'baseline'],
    ['text-autoresize-width-height', text({ textAutoResize: 'WIDTH_AND_HEIGHT' }), 'autoResize', 'width_and_height'], ['text-autoresize-none', text({ textAutoResize: 'NONE' }), 'autoResize', 'none'],
    ['text-autoresize-truncate', text({ textAutoResize: 'TRUNCATE' }), 'autoResize', 'none'], ['text-autoresize-truncate', text({ textAutoResize: 'TRUNCATE' }), 'truncate', true],
    ['fill-linear', { fills: [paint('GRADIENT_LINEAR', { angle: 90 })] }, 'background', { type: 'GRADIENT_LINEAR', angle: 90, transform: at, stops }],
    ...[['fill-radial', 'GRADIENT_RADIAL'], ['fill-angular', 'GRADIENT_ANGULAR'], ['fill-diamond', 'GRADIENT_DIAMOND']].map(([id, type]) => [id, { fills: [paint(type)] }, 'background', { type, transform: at, stops }]),
    ['gradient-stops', { fills: [paint('GRADIENT_RADIAL')] }, 'background.stops', [{ position: 0, color: 'rgb(255 0 0)' }, { position: 0.4, color: 'rgb(0 0 255 / 0.5)' }]],
    ['bound-gradient-stop', { fills: [{ ...paint('GRADIENT_RADIAL'), stops: [{ position: 0, color: 'Color/start' }, stops[1]] }] }, 'background.stops.0.color', 'Color/start'],
    ['fill-image-fill', { fills: ['IMAGE:FILL'] }, 'background', 'IMAGE:FILL'], ['fill-image-fit', { fills: ['IMAGE:FIT'] }, 'background', 'IMAGE:FIT'],
    ['fill-multiple', { fills: ['Color/under', 'rgb(0 0 0 / 0.1)'] }, 'background', ['Color/under', 'rgb(0 0 0 / 0.1)']],
    ['fill-opacity', { fills: ['rgb(0 128 0 / 0.25)'] }, 'background', 'rgb(0 128 0 / 0.25)'], ['fill-visible', { fills: [] }, 'background', undefined],
    ['stroke-outside', line({ strokeAlign: 'OUTSIDE' }), 'border.align', 'outside'], ['stroke-gradient', line({ strokes: [paint('GRADIENT_ANGULAR')] }), 'border.color', { type: 'GRADIENT_ANGULAR', transform: at, stops }],
    ['stroke-dash', line({ dashed: [4, 2] }), 'border.dash', [4, 2]], ['stroke-multiple', line({ strokes: ['Color/line', 'rgb(0 0 255)'] }), 'border.color', ['Color/line', 'rgb(0 0 255)']],
    ['drop-shadow', drops(shadow()), 'shadow.layers', [{ type: 'DROP_SHADOW', x: 1, y: 2, blur: 6, spread: 3, color: 'rgb(0 0 0 / 0.2)' }]],
    ['shadow-multiple', drops(shadow(), shadow({ y: 9 })), 'shadow.layers', [shadow(), shadow({ y: 9 })]],
    ['shadow-behind-node', drops(shadow({ showShadowBehindNode: true })), 'shadow.layers.0.showShadowBehindNode', true], ['shadow-blend', drops(shadow({ blendMode: 'MULTIPLY' })), 'shadow.layers.0.blendMode', 'MULTIPLY'],
    ['shadow-on-text', text(drops(shadow({ spread: 0 }))), 'shadow.layers', [shadow({ spread: 0 })]], ['shadow-on-vector', { type: 'VECTOR', ...drops(shadow({ spread: 0 })) }, 'shadow.layers', [shadow({ spread: 0 })]],
    ['background-blur', drops({ type: 'BACKGROUND_BLUR', blur: 8 }), 'shadow.layers', [{ type: 'BACKGROUND_BLUR', blur: 8 }]],
    ['blend-plus-lighter', { blendMode: 'LINEAR_DODGE' }, 'blend', 'linear_dodge'], ['blend-plus-darker', { blendMode: 'LINEAR_BURN' }, 'blend', 'linear_burn'],
    ['radius-full', { radius: 9999 }, 'radius', 9999],
    ...[['LEFT', 'start'], ['CENTER', 'center'], ['RIGHT', 'end']].map(([v, want]) => ['align-left-center-right', text({ textAlign: v }), 'textAlign', want]), ['align-justified', text({ textAlign: 'JUSTIFIED' }), 'textAlign', 'justify'],
    ['truncation-ending', text({ truncate: true }), 'truncate', true], ['max-lines', text({ truncate: true, maxLines: 3 }), 'maxLines', 3],
    ...[['case-lower', 'LOWER'], ['case-title', 'TITLE'], ['case-small-caps', 'SMALL_CAPS'], ['case-small-caps-forced', 'SMALL_CAPS_FORCED']].map(([id, v]) => [id, text({ textCase: v }), 'textCase', v.toLowerCase()]),
    // (what Figma holds beside the layout, the stroke and the words, in Figma's own words; at its default it is left out)
    ...[['grid-auto-tracks', 'gridAutoTracks', 'ROWS', 'NONE'], ['grid-auto-flow', 'gridItemsPositioning', 'ROW_AUTO_FLOW', 'MANUAL']].flatMap(([id, k, v, none]) => [[id, { layout: 'GRID', grid: { ...grid, [k]: v } }, `layout.grid.${k}`, v], [id, { layout: 'GRID', grid: { ...grid, [k]: none } }, 'layout.grid', grid]]),
    ['align-content', row({ wrap: true, counterAxisAlignContent: 'SPACE_BETWEEN' }), 'layout.counterAxisAlignContent', 'SPACE_BETWEEN'], ['align-content', row({ wrap: true, counterAxisAlignContent: 'AUTO' }), 'layout.counterAxisAlignContent', undefined],
    ['aspect-ratio', { targetAspectRatio: { x: 2, y: 3 } }, 'targetAspectRatio', { x: 2, y: 3 }], ['aspect-ratio', { targetAspectRatio: null }, 'targetAspectRatio', undefined],
    ['stroke-miter', line({ strokeMiterLimit: 10 }), 'border.strokeMiterLimit', 10], ['stroke-style', line({ strokeStyle: 'Edge/strong' }), 'border.strokeStyle', 'Edge/strong'],
    ['stroke-variable-width', line({ variableWidthStrokeProperties: widths }), 'border.variableWidthStrokeProperties', widths], ['stroke-variable-width', line({ variableWidthStrokeProperties: null }), 'border.variableWidthStrokeProperties', undefined],
    ...['ALPHA', 'VECTOR', 'LUMINANCE'].map((v) => ['mask', { mask: true, maskType: v }, 'maskType', v]), ['mask', { mask: true }, 'mask', true], ['mask', { mask: true }, 'maskType', undefined], ['mask', { maskType: 'LUMINANCE' }, 'maskType', undefined],
    ['layout-grids', { layoutGrids: guides }, 'layoutGrids', guides], ['layout-grids', { layoutGrids: [] }, 'layoutGrids', undefined],
    ['leading-trim', text({ ...literal, leadingTrim: 'CAP_HEIGHT' }), 'leadingTrim', 'CAP_HEIGHT'], ['leading-trim', text({ ...literal, leadingTrim: 'NONE' }), 'leadingTrim', undefined],
    ...[literal, { textStyle: 'Body/md' }].flatMap((t) => [['opentype', text({ ...t, openTypeFeatures: { CALT: false, TNUM: true } }), 'openTypeFeatures', { CALT: false, TNUM: true }], ['opentype', text({ ...t, openTypeFeatures: {} }), 'openTypeFeatures', undefined],
      ...[{ type: 'URL', value: 'https://example.com' }, { type: 'NODE', value: '1:2' }].map((v) => ['hyperlink', text({ ...t, hyperlink: v }), 'hyperlink', v]), ['hyperlink', text({ ...t, hyperlink: null }), 'hyperlink', undefined]]),
    // (a paint and an effect that say more than one word, whole, in Figma's own words; a paint one word says stays that word)
    ...[['fill-blend', { type: 'SOLID', color: 'Color/on', blendMode: 'MULTIPLY' }], ['fill-image-crop', { type: 'IMAGE', scaleMode: 'CROP', imageTransform: [[0.5, 0, 0.25], [0, 1, 0]] }], ['fill-image-tile', { type: 'IMAGE', scaleMode: 'TILE', scalingFactor: 0.5 }],
      ['image-filters', { type: 'IMAGE', scaleMode: 'FILL', filters: { contrast: 0.2, saturation: -1 } }], ['image-filters-no-css', { type: 'IMAGE', scaleMode: 'FILL', filters: { exposure: 0.1, temperature: -0.2, tint: 0.3, highlights: -0.4, shadows: 0.5 } }], ['fill-video', { type: 'VIDEO', scaleMode: 'FIT' }], ['fill-image-crop', 'IMAGE:CROP'], ['fill-image-tile', 'IMAGE:TILE'],
      ['fill-pattern', { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 4, y: 0 }, horizontalAlignment: 'START' }], ['color-space', 'color(display-p3 1 0.2 0.1 / 0.5)']]
      .flatMap(([id, v]) => [[id, { fills: [v] }, 'background', v], [id, text({ fills: [v] }), 'color', v], [id, line({ strokes: [v] }), 'border.color', v]]),
    ...[['progressive-blur', { type: 'BACKGROUND_BLUR', blur: 12, blurType: 'PROGRESSIVE', startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }],
      ['noise', { type: 'NOISE', noiseType: 'DUOTONE', noiseSize: 1, density: 0.5, color: '#000000', secondaryColor: '#ffffff', blendMode: 'NORMAL' }], ['noise', { type: 'NOISE', noiseType: 'MULTITONE', noiseSize: { x: 1, y: 2 }, density: 0.5, opacity: 0.4 }],
      ['texture', { type: 'TEXTURE', blur: 3, noiseSize: 2, clipToShape: false }], ['glass', { type: 'GLASS', blur: 8, lightIntensity: 0.5, lightAngle: 45, refraction: 0.3, depth: 10, dispersion: 0.1 }]].map(([id, v]) => [id, { effect: 'literal', effects: [v.type], effectLayers: [v] }, 'shadow.layers', [v]]),
    ...['HORIZONTAL', 'VERTICAL', 'BOTH'].map((v) => ['css-overflow-scroll', { clips: true, overflowDirection: v }, 'overflowDirection', v]), ['css-overflow-scroll', { overflowDirection: 'NONE' }, 'overflowDirection', undefined], ['css-overflow-scroll', { clips: true, overflowDirection: 'BOTH' }, 'overflow', 'hidden'],
    ['instance-scale', placed({ scaleFactor: 1.5 }), 'scaleFactor', 1.5], ['instance-scale', placed({ scaleFactor: 1 }), 'scaleFactor', undefined], ['instance-scale', placed({}), 'scaleFactor', undefined],
    ['annotations', { notes }, 'annotations', notes], ['annotations', { notes: [] }, 'annotations', undefined],
    // (a text's parts, each with what it alone has, in the text part's own fields: one list, its colours in it)
    ['mixed-ranges', text({ textStyle: 'mixed', lineHeight: '16', fontSize: 12, styledTextSegments: [{ start: 0, end: 5, textStyle: 'Body/strong' }, { start: 5, end: 10, textStyle: 'literal', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Bold', fontWeight: 700 }] }), 'styledTextSegments', [{ start: 0, end: 5, typography: 'Body/strong' }, { start: 5, end: 10, typography: 'literal 14/16 bold Inter' }]],
    ['mixed-ranges', text({ ...literal, styledTextSegments: [{ start: 0, end: 5, textDecoration: 'UNDERLINE', textCase: 'ORIGINAL' }, { start: 5, end: 10, textDecoration: 'NONE', textCase: 'UPPER', letterSpacing: '10%', hyperlink: { type: 'URL', value: 'https://example.com' } }] }), 'styledTextSegments', [{ start: 0, end: 5, textDecoration: 'underline' }, { start: 5, end: 10, textCase: 'upper', letterSpacing: '10%', hyperlink: { type: 'URL', value: 'https://example.com' } }]],
    ...[['styledTextSegments', [{ start: 0, end: 3, textDecoration: 'underline', color: 'Color/a' }, { start: 3, end: 5, textDecoration: 'underline', color: 'Color/b', fillStyle: 'Ink' }, { start: 5, end: 10, color: 'Color/b', fillStyle: 'Ink' }]], ['colorRanges', undefined]].map(([f, want]) => ['mixed-ranges', text({ ...literal, fillRanges: coloured, styledTextSegments: [{ start: 0, end: 5, textDecoration: 'UNDERLINE' }, { start: 5, end: 10, textDecoration: 'NONE' }] }), f, want]),
    ['mixed-ranges', text({ ...literal, fillRanges: coloured }), 'styledTextSegments', undefined],
    ['decoration-strikethrough', text({ textDecoration: 'STRIKETHROUGH' }), 'textDecoration', 'strikethrough'], ['characters', text({}), 'content', 'Words here'],
  ];
  const partOf = (layer, parent = {}) => derive({ name: 'T', id: '9:60', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 400, h: 200, ...parent, children: [{ name: 'W', type: 'FRAME', w: 40, h: 20, ...layer }] }] }).anatomy.w;
  const off = rows.flatMap(([id, layer, field, want, parent]) => {
    const c = caps.get(id), [e, again] = [partOf(layer, parent), partOf(layer, parent)];
    const got = field.split('.').reduce((v, k) => (v == null ? v : v[k]), e);
    return c && c.source && e && isDeepStrictEqual(got, want) && isDeepStrictEqual(e, again) ? [] : [{ id, figma: c && c.figma, source: c && c.source, field, want, got: got === undefined ? 'none' : got }];
  });
  // covers derive: layout-grid grid-track-sizes grid-gap grid-child-span grid-child-anchor grid-child-align fill-in-grid size-fill-cross item-spacing negative-gap item-spacing-auto main-align-start-center-end main-align-space-evenly main-align-space-around cross-align cross-align-baseline
  // covers derive: text-autoresize-width-height text-autoresize-none text-autoresize-truncate align-left-center-right align-justified truncation-ending max-lines case-lower case-title case-small-caps case-small-caps-forced decoration-strikethrough characters
  // covers derive: fill-linear fill-radial fill-angular fill-diamond gradient-stops bound-gradient-stop fill-image-fill fill-image-fit fill-multiple fill-opacity fill-visible stroke-outside stroke-gradient stroke-dash stroke-multiple
  // covers derive: grid-auto-tracks grid-auto-flow align-content aspect-ratio stroke-miter stroke-style stroke-variable-width mask layout-grids leading-trim opentype hyperlink
  // covers derive: fill-blend fill-image-crop fill-image-tile image-filters image-filters-no-css fill-video color-space progressive-blur noise texture glass css-overflow-scroll instance-scale annotations mixed-ranges
  // covers derive: drop-shadow shadow-multiple shadow-behind-node shadow-blend shadow-on-text shadow-on-vector background-blur blend-plus-lighter blend-plus-darker radius-full
  ok('each capability the walk records on a layer is on its part in the contract, as Figma states it, the same twice', !off.length, JSON.stringify(off, null, 1));
  // the same facts where one variant states them and the other holds Figma's default: the change says both ways
  const two = (field, on, more = {}) => [[{}, on], [on, {}]].map((o) => derive({ name: 'T', id: '9:63', props: { State: ['A', 'B'] }, variants: o.map((x, i) => ({ name: `State=${'AB'[i]}`, type: 'COMPONENT', w: 400, h: 200, children: [{ name: 'W', type: 'FRAME', w: 40, h: 20, ...more, ...x }] })) }).variants.map((v) => v.set[`w.${field}`]));
  const url = { type: 'URL', value: 'https://example.com' };
  ok('…and a variant that alone holds one, or alone does not, says so', isDeepStrictEqual([two('targetAspectRatio', { targetAspectRatio: { x: 2, y: 3 } }), two('layoutGrids', { layoutGrids: guides }), two('hyperlink', { hyperlink: url }, text(literal)), two('leadingTrim', { leadingTrim: 'CAP_HEIGHT' }, text(literal)), two('border', { strokeStyle: 'Edge/strong' }, line({}))],
    [[[{ x: 2, y: 3 }], [null]], [[guides], [null]], [[url], [null]], [['CAP_HEIGHT'], [null]], [[{ color: 'rgb(0 0 0)', width: 2, strokeStyle: 'Edge/strong' }], [{ color: 'rgb(0 0 0)', width: 2 }]]]));
  // a variable font's axes (the walk's variationSettings, FontName's own) are the typography's, by its fields where the one
  // string cannot say them: a weight its face's name gives, no slant and a normal width (CSS Fonts 4, font-width normal is
  // 100%) are what the string says already; one with no stated value (null) is a gap, as is one on a text its style names
  { const letters = { type: 'TEXT', text: 'Ab', textStyle: 'literal', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Regular', fontWeight: 400, lineHeight: 20, textAlign: 'LEFT' };
    const of = (more) => { const c = derive({ name: 'T', id: '9:64', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 90, h: 20, children: [{ name: 'W', w: 80, h: 20, ...letters, ...more }] }] }); return [c.anatomy.w.typography, ((c.unstated || {}).gaps || []).map((g) => `${g.at} ${g.kind}`)]; };
    const by = (more) => ({ fontFamily: 'Inter', fontSize: 14, fontWeight: 400, lineHeight: 20, ...more }), plain = 'literal 14/20 regular Inter';
    const got = [of({ variationSettings: { GRAD: 80, slnt: -10, wght: 400 } }), of({ fontWeight: 650, variationSettings: { slnt: 0, wght: 650 } }), of({ variationSettings: { ital: 0, slnt: 0, wdth: 100, wght: 400 } }), of({ fontStyle: 'Condensed', variationSettings: { wdth: 75, wght: 400 } }), of({ fontStyle: 'Italic', variationSettings: { slnt: 0 } })];
    // covers derive: css-font-variation
    ok('a text\'s font axes are its typography\'s variationSettings, by its fields; those the string says already leave it as it was', isDeepStrictEqual(got, [[by({ variationSettings: { GRAD: 80, slnt: -10 } }), []], [by({ variationSettings: { wght: 650 } }), []], [plain, []], [by({ variationSettings: { wdth: 75 } }), []], [by({ italic: true, variationSettings: { slnt: 0 } }), []]]), JSON.stringify(got));
    const unsaid = [of({ variationSettings: { opsz: null, slnt: 0, wght: 400 } }), of({ textStyle: 'Body/md', variationSettings: { slnt: -10, wght: 400 } }), of({ textStyle: 'Body/md', variationSettings: { slnt: 0, wght: 400 } }), of({ textStyle: 'Body/md', fontWeight: 650, variationSettings: { wght: 650 } })];
    ok('…an axis with no stated value is a gap, never a default, and so is one a text style gives, its weight too; a style\'s upright face is none', isDeepStrictEqual(unsaid, [[plain, ['w.typography font-axis']], ['Body/md', ['w.typography text-style-axes']], ['Body/md', []], ['Body/md', ['w.typography text-style-axes']]]), JSON.stringify(unsaid));
    // covers derive: font-family
    const fantasy = [{ variationSettings: { GRAD: 80 } }, { bindings: { fontSize: 'Type/size' } }].map((m) => of({ fontFamily: 'Fantasy', ...m })[0].fontFamily), tokened = of({ fontFamily: 'Fantasy', bindings: { fontFamily: 'Type/family' } })[0].fontFamily;
    ok('a font called as a CSS keyword is quoted in a typography held by its fields, as in the one string; one a token names is that token', isDeepStrictEqual([fantasy, tokened], [['"Fantasy"', '"Fantasy"'], { token: 'Type/family' }]), JSON.stringify([fantasy, tokened]));
    const bound = of({ bindings: { fontSize: 'Type/size' }, variationSettings: { GRAD: 80 } })[0], runs = derive({ name: 'T', id: '9:64', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 90, h: 20, children: [{ name: 'W', w: 80, h: 20, ...letters, fontFamily: undefined, fontStyle: undefined, styledTextSegments: [0, -10].map((slnt, i) => ({ start: i, end: i + 1, fontFamily: 'Inter', fontStyle: 'Regular', variationSettings: { slnt } })) }] }] }).anatomy.w.styledTextSegments;
    ok('…beside a field bound to a variable, and on each part of a text whose parts differ in one', isDeepStrictEqual([bound, runs], [by({ fontSize: 'Type/size', variationSettings: { GRAD: 80 } }), [{ start: 0, end: 1, typography: plain }, { start: 1, end: 2, typography: by({ variationSettings: { slnt: -10 } }) }]]), JSON.stringify([bound, runs])); }
  // a vector's miter limit is SVG's stroke-miterlimit, which a reading from code states: one that differs is an override
  { const edge = (more) => ({ kind: 'graphic', paths: [{ windingRule: 'NONE', data: 'M 0 0 L 9 9' }], border: { color: 'C/edge', width: 1, ...more } });
    const m = { contract: 1, component: 'Main', props: {}, variants: [], anatomy: { root: { kind: 'container' }, v: { ...edge({ strokeMiterLimit: 10 }), parent: 'root' } } };
    const read = (more) => { const A = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Main' }, 'i/v': { ...edge(more), parent: 'i' } }; ownInsides(A, (n) => (n === 'Main' ? m : null), { reading: true }); return (A['i/v'] || { border: null }).border; };
    // covers derive: stroke-miter
    ok('a placed vector read from code at another miter limit than its component\'s says so; at the same it says nothing', isDeepStrictEqual([(read({ strokeMiterLimit: 2 }) || {}).strokeMiterLimit, read({ strokeMiterLimit: 10 })], [2, null]), JSON.stringify([read({ strokeMiterLimit: 2 }), read({ strokeMiterLimit: 10 })])); }
  // an instance restates none of its component's ratio or guides; and what no CSS states of a layer in it (guides, a
  // stroke's style, miter limit and width along the path) is no difference in a reading from code, and is one in Figma's
  { const root = { kind: 'container', targetAspectRatio: { x: 2, y: 3 }, layoutGrids: guides }, border = { color: 'C/edge', width: 1 };
    const m = { contract: 1, component: 'Main', props: {}, variants: [], anatomy: { root, box: { kind: 'container', parent: 'root', layoutGrids: guides, border: { ...border, strokeStyle: 'Edge', strokeMiterLimit: 10, variableWidthStrokeProperties: widths } } } };
    const read = (reading) => { const A = { root: { kind: 'container' }, i: { kind: 'instance', parent: 'root', component: 'Main' }, 'i/box': { kind: 'container', parent: 'i', border } }; ownInsides(A, (n) => (n === 'Main' ? m : null), { reading }); return Object.keys(A); };
    const placed = ownStyling({ i: { kind: 'instance', component: 'Main', targetAspectRatio: { x: 2, y: 3 }, layoutGrids: guides } }, (n) => (n === 'Main' ? m : null)).i;
    ok('…an instance leaves its component\'s ratio and guides to it, and a reading from code is held to none of the facts CSS cannot state', isDeepStrictEqual(placed, { kind: 'instance', component: 'Main' }) && !read(true).includes('i/box') && read(false).includes('i/box'), JSON.stringify([placed, read(true), read(false)])); }
  // what an instance, or a layer in it, has cleared of its component's ratio, guides or scrolling is said none, as a
  // cleared stroke is, never left to read as the component's; one that still has them says nothing
  { const facts = { targetAspectRatio: { x: 2, y: 3 }, layoutGrids: guides, overflowDirection: 'BOTH', reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }] }, none = { targetAspectRatio: 'none', layoutGrids: 'none', overflowDirection: 'none', reactions: 'none' };
    const inner = (more) => ({ name: 'Box', type: 'FRAME', w: 20, h: 20, fills: ['Color/box'], ...more });
    const main = derive({ name: 'Main', id: '9:70', key: 'k-main', props: {}, variants: [{ name: 'Main', type: 'COMPONENT', w: 40, h: 40, ...facts, children: [inner(facts)] }] });
    const holding = (own, its) => derive({ name: 'Holder', id: '9:71', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', w: 80, h: 80, children: [{ name: 'M', type: 'INSTANCE', instanceOf: 'Main', instanceOfKey: 'k-main', w: 40, h: 40, ...own, children: [inner(its)] }] }] }, ['Main'], { mains: (nm) => (nm === 'Main' ? main : null) }).anatomy;
    const said = (e) => Object.fromEntries(Object.keys(facts).filter((k) => e && e[k] !== undefined).map((k) => [k, e[k]]));
    const gone = holding({}, {}), kept = holding(facts, facts);
    ok('an instance, or a layer in it, that cleared its component\'s ratio, guides, scrolling or reactions says none; one that has them restates nothing', isDeepStrictEqual([said(gone.m), said(gone['m/box'])], [none, none]) && isDeepStrictEqual([said(kept.m), kept['m/box']], [{}, undefined]), JSON.stringify([gone, kept]));
    // (a note is kept on the layer it was written on, so a placed layer without its component's is no change of it)
    const noted = derive({ name: 'Main', id: '9:70', key: 'k-main', props: {}, variants: [{ name: 'Main', type: 'COMPONENT', w: 40, h: 40, children: [inner({ notes })] }] });
    const plainIn = derive({ name: 'Holder', id: '9:71', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', w: 80, h: 80, children: [{ name: 'M', type: 'INSTANCE', instanceOf: 'Main', instanceOfKey: 'k-main', w: 40, h: 40, children: [inner({})] }] }] }, ['Main'], { mains: (nm) => (nm === 'Main' ? noted : null) }).anatomy;
    ok('…and one without its component\'s annotation is that component\'s, no override', !('m/box' in plainIn), JSON.stringify(plainIn)); }
  // a layer placed in a component is drawn there in one blend, and set back by the outer instance to its own component's:
  // said, whatever blend the component between gave it (a blend mode of its own, not only one set back to pass-through)
  { const c = (name, key, more) => ({ name, id: `9:${key}`, key, props: {}, variants: [{ name, type: 'COMPONENT', w: 40, h: 40, ...more }] }), put = (name, key, more) => ({ name, type: 'INSTANCE', instanceOf: name, instanceOfKey: key, w: 40, h: 40, ...more });
    const made = {}, mains = (nm) => made[nm] || null, make = (spec) => (made[spec.name] = derive(spec, Object.keys(made), { mains }));
    make(c('Leaf', 'k-leaf', { blendMode: 'SCREEN' })); make(c('Mid', 'k-mid', { children: [put('Leaf', 'k-leaf', { blendMode: 'MULTIPLY' })] }));
    const placed = (blendMode) => (make(c('Holder', 'k-holder', { children: [put('Mid', 'k-mid', { children: [put('Leaf', 'k-leaf', { blendMode })] })] })).anatomy['mid/leaf'] || {}).blend;
    ok('a layer an outer instance sets back to its own component\'s blend, from another its component gave it, says that blend; one left as its component drew it says none', isDeepStrictEqual([placed('SCREEN'), placed('MULTIPLY')], ['screen', undefined]), JSON.stringify([placed('SCREEN'), placed('MULTIPLY'), made])); }
  { const c = derive({ name: 'T', id: '9:74', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, children: [text({ textStyle: 'mixed', styledTextSegments: [{ start: 0, end: 4, textStyle: 'Body/strong' }, { start: 4, end: 9, textStyle: 'literal', fontSize: 14 }] })] }] });
    ok('a part of a text whose line height or face the walk leaves out is a gap on that text, never a guessed face', isDeepStrictEqual(((c.unstated || {}).gaps || []).map((g) => [g.at.replace(/^.*\./, ''), g.kind]), [['styledTextSegments', 'text-run']]), JSON.stringify(c)); }
  // a walk older than the release that records them: the facts it could not read are said, once; a walk of that release,
  // or a newer one, says none
  const LAST = Object.keys(require('./derive.cjs').FACTS)[0]; // the newest release FACTS names: a walk of it leaves nothing unread
  { const plain = { name: 'T', id: '9:72', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20 }] }, saidAt = (release) => (derive(plain, [], { release }).unstated || { gaps: [] }).gaps.map((g) => [g.at, g.kind]);
    ok('a snapshot older than the walk that records a fact says the fact unread, never Figma\'s default', isDeepStrictEqual([saidAt('0.144.1'), saidAt('0.145.0'), saidAt(LAST)], [[['root', 'walk-release']], [['root', 'walk-release']], []]) && /targetAspectRatio/.test((derive(plain, [], { release: '0.144.1' }).unstated || { gaps: [{}] }).gaps[0].why), JSON.stringify([saidAt('0.144.1'), saidAt('0.145.0')])); }
  // the default variant a set's walk recorded none of, or one it does not hold; and effects whose style has no name
  { const set = (defaultVariant) => ({ name: 'T', id: '9:75', props: { Size: ['S', 'L'] }, ...(defaultVariant && { defaultVariant }), variants: ['Size=S', 'Size=L'].map((name, i) => ({ name, type: 'COMPONENT', w: 40 + i, h: 20 })) });
    const said = (spec, release = LAST) => { const c = derive(spec, [], { release }); return [c.props.size && c.props.size.default, ((c.unstated || {}).gaps || []).map((g) => g.kind)]; };
    const got = [said(set('Size=L')), said(set()), said(set('Size=M')), said({ ...set(), variants: set().variants.slice(0, 1) })[1],
      said({ ...set(), props: { On: 'BOOLEAN' }, variants: ['T', 'T, On=False'].map((name) => ({ name, type: 'COMPONENT', w: 40, h: 20 })) })[1]];
    ok('a set whose default variant the walk did not record, or does not hold, says its first stands in; one recorded is the default and says nothing, and a component alone has none to record', isDeepStrictEqual(got, [['l', []], ['s', ['default-variant']], ['s', ['default-variant']], [], []]), JSON.stringify(got)); }
  { const drawn = (more) => { const c = derive({ name: 'T', id: '9:76', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, ...more }] }, [], { release: LAST }); return [c.anatomy.root.shadow, ((c.unstated || {}).gaps || []).map((g) => [g.at, g.kind])]; };
    const got = [drawn({ effect: null, effects: ['DROP_SHADOW'] }), drawn({ effect: 'Elevation/raised', effects: ['DROP_SHADOW'] })];
    ok('effects whose style the walk could not name are an effect of unread values, and a gap', isDeepStrictEqual(got, [['literal', [['root.shadow', 'effect-style']]], ['Elevation/raised', []]]), JSON.stringify(got)); }
  // a mirrored layer's near edge is a difference of two recorded numbers, far from the frame's corner too: no noise of the subtraction
  { const at = (flip, x, y) => derive({ name: 'T', id: '9:77', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 9000, h: 9000, children: [{ name: 'Arrow', type: 'FRAME', w: 16.1, h: 12.2, x, y, flip }] }] }, []).anatomy.arrow.absolute;
    const got = [at('x', 16.4, 3), at('y', 5, 4012.334473)];
    ok('a mirrored layer stands at its far edge less its size, to the decimals the walk records', isDeepStrictEqual(got.map(({ x, y }) => [x, y]), [[0.3, 3], [5, 4000.134473]]), JSON.stringify(got)); }
  // …and what that release is comes from the stored reading itself: its file's own, else the oldest of the store's
  { const { deriveOptions, deriveOptionsFor } = require('../snapshot/projects.cjs'), ctx = { libraries: { K: { tokens: {} }, N: { tokens: {} } } }, stored = { _meta: { plugin: LAST, sources: { K: { plugin: '0.144.1' }, N: { plugin: LAST } } } };
    const gapsOf = (file, tokens) => (derive({ name: 'T', id: '9:72', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20 }] }, [], deriveOptions(ctx, file, tokens)).unstated || { gaps: [] }).gaps.map((g) => g.kind);
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'walk-release-')), was = console.warn; let alone;
    fs.mkdirSync(path.join(home, 'components')); fs.writeFileSync(path.join(home, 'tokens.json'), JSON.stringify(stored));
    console.warn = () => {}; try { alone = deriveOptionsFor(path.join(home, 'components'))('t').release; } finally { console.warn = was; fs.rmSync(home, { recursive: true, force: true }); }
    ok('derive\'s options carry the release of the walk that took the component\'s file, so an older reading says its gap once, and one with no release recorded, or whose tokens file does not read, says that no absence can be told; a caller that names no tokens is told nothing',
      isDeepStrictEqual([gapsOf('K', stored), gapsOf('N', stored), gapsOf('K', { _meta: {} }), gapsOf('K', null), gapsOf('K'), alone], [['walk-release'], [], ['walk-release'], ['walk-release'], [], '0.144.1']), JSON.stringify([gapsOf('K', stored), gapsOf('N', stored), gapsOf('K', { _meta: {} }), alone])); }
  // an absence is the placer's word only where its own walk recorded the key and Figma gave it: a component walked later
  // than the one placing it, or a read refused on the placed layer, leaves the field unsaid, never `none`
  const gapsIn = (c) => (c.unstated || { gaps: [] }).gaps;
  { const facts = { blendMode: 'NORMAL', targetAspectRatio: { x: 2, y: 3 }, layoutGrids: [{ pattern: 'GRID', sectionSize: 8 }], overflowDirection: 'BOTH', reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }], hiddenFills: [{ at: 0, paint: 'Ink' }] }, ALL = ['blend', 'targetAspectRatio', 'layoutGrids', 'overflowDirection', 'reactions', 'hiddenFills', 'modes'];
    const box = (more) => ({ name: 'Box', type: 'FRAME', w: 20, h: 20, fills: ['Color/box'], ...more });
    const main = derive({ name: 'Main', id: '9:90', key: 'k-main', props: {}, variants: [{ name: 'Main', type: 'COMPONENT', w: 40, h: 40, ...facts, modes: { Theme: 'Dark' }, children: [box({ ...facts, modes: { Theme: 'Dark' } })] }] }, [], { release: LAST });
    const over = (release, own = {}, its = {}) => derive({ name: 'Holder', id: '9:91', props: {}, variants: [{ name: 'Holder', type: 'COMPONENT', w: 80, h: 80, children: [{ name: 'M', type: 'INSTANCE', instanceOf: 'Main', instanceOfKey: 'k-main', w: 40, h: 40, ...own, children: [box(its)] }] }] }, ['Main'], { mains: (nm) => (nm === 'Main' ? main : null), release });
    const none = (e) => ALL.filter((f) => JSON.stringify((e || {})[f] || '').includes('none')), at = (c) => [none(c.anatomy.m), none(c.anatomy['m/box'])];
    const old = over('0.144.2', { modes: { Theme: 'Dark' } }, { modes: { Theme: 'Dark' } }), now = over(LAST), mid = over('0.145.0'), red = over('0.144.2', {}, { fills: ['Color/other'], modes: { Theme: 'Dark' } });
    ok('a field the placing component\'s walk did not record yet is unsaid on the instance and on a layer in it, never none; from the release that records it, its absence is said',
      isDeepStrictEqual([at(old), 'm/box' in old.anatomy, at(now), at(mid)[0], at(red)[1]], [[[], []], false, [ALL, ALL], ALL.filter((f) => f !== 'hiddenFills'), []]), JSON.stringify([at(old), old.anatomy, at(now), at(mid), at(red)]));
    const why = { reactions: 'not available', modes: 'C:1: not available' }, shut = over(LAST, { unread: why }, { unread: why }), rest = ALL.filter((f) => !(f in why));
    ok('a field Figma refused on an instance, or on a layer in it, is its gap alone, never none too', isDeepStrictEqual(at(shut), [rest, rest]) && ['m.reactions', 'm.modes', 'm/box.reactions', 'm/box.modes'].every((x) => gapsIn(shut).some((g) => g.at === x && g.kind === 'figma-refused')), JSON.stringify([at(shut), shut.unstated]));
    // (a snapshot that states no release: `release: null`, as its reader says it; a caller that hands none asks nothing)
    const blank = over(null), gaps = gapsIn(blank).filter((g) => g.kind === 'walk-release');
    ok('a snapshot that states no release says once that its absences cannot be told, and none of them as none', gaps.length === 1 && /states no release/.test(gaps[0].why) && isDeepStrictEqual(at(blank), [[], []]), JSON.stringify([at(blank), blank.unstated]));
    const before = (release) => (gapsIn(over(release)).find((g) => g.kind === 'walk-release') || { why: '' }).why;
    ok('…and what the walk began recording before 0.145.0 is named unread in a snapshot older than that', /strokeJoin/.test(before('0.143.0')) && !/strokeJoin/.test(before('0.144.0')) && /fillRanges/.test(before('0.130.9')) && !/fillRanges/.test(before('0.131.0')), before('0.130.9')); }
  // every key the walk writes is one it wrote at 0.144.1 (KEPT, that release's own keys: history, never added to) or a
  // fact derive says is unread before the release it names (FACTS)
  { const KEPT = new Set('absolute align alignX alignY angle arc bindings blendMode blur blurType bound cap category cell children clips collections color column columnGap columnSizes columnSpan columns constraint constraints crossGap cut dashed data effect effectLayers effects end exports exposed fillRanges fillRotation fillStyle fills firstOnTop flip fontFamily fontSize fontStyle foreign format gap glyph glyphAtDefault glyphCollection grid h hangingList hangingPunctuation id index inner instanceOf instanceOfId instanceOfKey instanceOfVariants layout letterSpacing lineHeight listSpacing listType mask maxHeight maxLines maxWidth minHeight minWidth modeIds modes name notes opacity outline overrides pad paragraphIndent paragraphSpacing paths place position propTypes propValues properties props radius rotation row rowGap rowSizes rowSpan rows scaleFactor showShadowBehindNode sizing smoothing spread start stops strokeAlign strokeCap strokeJoin strokeSides strokes strokesInLayout suffix swaps text textAlign textAlignVertical textAutoResize textCase textDecoration textDecorationColor textDecorationOffset textDecorationSkipInk textDecorationStyle textDecorationThickness textStyle textWrapStyle transform truncate type value variables vertexRadii visual w windingRule wrap x y'.split(' '));
    // (keys inside a fact listed, or of no layer: a reaction's, a text part's, a hidden fill's, what a source or a destination names, a walk's own locals)
    const INSIDE = new Set(['trigger', 'actions', 'list', 'ids', 'at', 'paint', 'component', 'variant', 'layer']);
    const code = fs.readFileSync(new URL('../../plugins/design-system-snapshot/code.js', import.meta.url), 'utf8'), { FACTS } = require('./derive.cjs');
    // (walk-releases.json: its keys against those the walk's code writes, each way, and none dated past the release that holds it)
    const drift = (src) => { const { keys, nested } = walkKeys(src), wrote = new Set([...keys, ...nested]), at = /^const VERSION = '([\d.]+)'/m.exec(src)[1], since = Object.entries(FACTS || {}).flatMap(([r, l]) => l.map((k) => [k.split(' ')[0], r]));
      return [...[...wrote].filter((k) => !KEPT.has(k) && !INSIDE.has(k) && !since.some(([x]) => x === k)).map((k) => `${k} is not in FACTS`),
        ...since.filter(([k, r]) => !KEPT.has(k) && wrote.has(k) === versionLess(at, r)).map(([k, r]) => `${k} is not the walk's from ${r}`)]; };
    const planted = code.replace("if ('blendMode' in n", "o.plantedFact = 1;\n  if ('blendMode' in n");
    ok('a key the walk gains is a fact derive says unread in an older snapshot, under the release that records it', !drift(code).length && isDeepStrictEqual(drift(planted), ['plantedFact is not in FACTS']), JSON.stringify([drift(code), drift(planted)])); }
  // walk-releases.json's dates, made again: the walk's code at each release, from git. A release is the last commit whose code
  // and changelog name the same one (a commit on its way to a release still carries the number before it); the tree's own
  // code is the newest. A checkout without the history finds other releases, so the case is red there, never passed by
  { const P = 'plugins/design-system-snapshot/', git = (args, input) => execFileSync('git', ['-C', path.join(import.meta.dirname, '../..'), ...args], { input, maxBuffer: 1 << 30 });
    const commits = git(['log', '--topo-order', '--reverse', '--format=%H', '--', `${P}code.js`]).toString().trim().split('\n');
    const all = git(['cat-file', '--batch'], commits.flatMap((c) => [`${c}:${P}code.js`, `${c}:${P}CHANGELOG.md`]).join('\n')); let at = 0;
    const next = () => { const end = all.indexOf(10, at), size = +all.subarray(at, end).toString().split(' ')[2]; at = end + size + 2; return all.subarray(end + 1, end + 1 + size).toString(); };
    const releases = new Map(), take = (code, log) => { const v = /^const VERSION = '([\d.]+)'/m.exec(code)[1]; if (v === /^## \[([\d.]+)\]/m.exec(log)?.[1]) releases.set(v, code); };
    for (const _ of commits) take(next(), next());
    take(...['code.js', 'CHANGELOG.md'].map((f) => fs.readFileSync(new URL(`../../${P}${f}`, import.meta.url), 'utf8')));
    // (a value under a key the walk wrote before: the code that writes it, in each form it has had)
    const VALUE = { 'props of one name': /props\[named\(k\)\] = /, 'bindings fontStyle': /\['fontStyle', \['fontStyle'\]\]|const TEXT_FIELDS = \[[^\]]*'fontStyle'/, 'blendMode NORMAL': /!== 'PASS_THROUGH'\) o\.blendMode = n\.blendMode/, 'bound blur': /of blur \? \[\['blur', 'radius'\]\]/ };
    const walks = [...releases].sort(([a], [b]) => (versionLess(a, b) ? -1 : 1)).map(([v, code]) => { const { keys, nested } = walkKeys(code); return { v, writes: (k) => (VALUE[k] ? VALUE[k].test(code) : keys.has(k) || nested.has(k)) }; });
    const wrong = (facts) => Object.entries(facts).flatMap(([r, keys]) => keys.map((k) => [k, r, walks.find((w) => w.writes(k))?.v])).filter(([, r, first]) => r !== first).map(([k, r, first]) => `${k}: ${r}, first written by ${first}`);
    // (and none left out: a key the walk began to write later is dated, or is one derive.cjs says the contract never holds,
    // the walk's own mark of where it stopped, or inside a fact the file dates: a grid and its cells, an effect layer, a path, a reaction, a hidden fill)
    const UNDATED = new Set('outline exports place variables format constraint value suffix cut cap columns rows columnGap rowGap columnSizes rowSizes row column rowSpan columnSpan alignX alignY blur blurType bound spread windingRule data trigger actions component variant layer at paint'.split(' ')), first = walks[0];
    const missing = (facts) => { const dated = new Set(Object.values(facts).flat()), { keys, nested } = walkKeys(releases.get(walks.at(-1).v)); return [...new Set([...keys, ...nested])].filter((k) => !first.writes(k) && !dated.has(k) && !UNDATED.has(k)).map((k) => `${k} is not dated`); };
    const { facts } = require('./walk-releases.json'), moved = (from, to) => { const f = structuredClone(facts), k = f[from].shift(); (f[to] ||= []).push(k); return wrong(f); };
    ok('each release walk-releases.json gives a key is the first whose walk writes it, by the walk of every release in the history', !wrong(facts).length && !missing(facts).length, [...wrong(facts), ...missing(facts)].join('; '));
    const cut = structuredClone(facts); delete cut['0.86.0'];
    ok('…so a key dated a release early, or late, or left out, is red', isDeepStrictEqual([moved('0.144.0', '0.143.0'), moved('0.144.0', '0.145.0'), missing(cut)], [['strokeJoin: 0.143.0, first written by 0.144.0'], ['strokeJoin: 0.145.0, first written by 0.144.0'], ['paths is not dated']]), JSON.stringify([moved('0.144.0', '0.143.0'), missing(cut)])); }
  // (and a fact older than that history, dated by the walk's changelog: its release's entry says it was added)
  { const { before } = require('./walk-releases.json'), log = fs.readFileSync(new URL('../../plugins/design-system-snapshot/CHANGELOG.md', import.meta.url), 'utf8');
    const says = (r, k) => (log.split(/^## /m).find((x) => x.startsWith(`[${r}]`)) || '').split('### Added')[1]?.includes(`(\`${k}\`)`) === true;
    ok('a fact dated before the history is one the changelog\'s entry of that release adds', isDeepStrictEqual(Object.entries(before || {}).flatMap(([r, keys]) => keys.map((k) => [k, says(r, k)])), [['links', true]]) && !says('0.50.1', 'links')); }
  // a variable's facts stay in the token file; what the contract owes is the name, and the collection where two hold it,
  // by which each is found there; a component's guidance stays in the snapshot
  { const tokens = [{ name: 'Brand', modes: ['Light', 'Dark'], values: { Light: { 'Color/on': '#111111' }, Dark: { 'Color/on': '#eeeeee' } }, alias: { Light: { 'Color/on': 'Ink/900' }, Dark: { 'Color/on': 'Ink/100' } }, scopes: { 'Color/on': ['FRAME_FILL'] }, codeSyntax: { 'Color/on': { WEB: 'color-on' } }, hidden: ['Color/on'] },
      { name: 'Other', modes: ['Base'], values: { Base: { 'Color/on': '#ff0000' } }, alias: { Base: {} }, scopes: { 'Color/on': ['STROKE_COLOR'] }, codeSyntax: {}, hidden: [] }];
    const e = partOf({ fills: ['Color/on'], collections: { 'Color/on': 'Brand' } }), v = e.background, c = tokens.find((x) => x.name === (e.collections || {})[v]) || {};
    // covers derive: var-alias var-modes var-scopes var-code-syntax var-hidden
    ok('a bound variable is named with its collection, so its modes, alias, scopes, code syntax and hiding are found in the token file, none of them held in the contract',
      isDeepStrictEqual([c.modes && c.modes.map((m) => [c.values[m][v], c.alias[m][v]]), c.scopes && c.scopes[v], c.codeSyntax && c.codeSyntax[v], c.hidden], [[['#111111', 'Ink/900'], ['#eeeeee', 'Ink/100']], ['FRAME_FILL'], { WEB: 'color-on' }, ['Color/on']]) && isDeepStrictEqual(Object.keys(e).sort(), ['background', 'collections', 'height', 'kind', 'order', 'parent', 'width'].filter((k) => k in e)), JSON.stringify(e));
    const bare = { name: 'T', id: '9:73', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20 }] };
    // covers derive: description
    ok('a component\'s description and documentation links stay in the snapshot: the contract is the same with and without them', isDeepStrictEqual(derive({ ...bare, description: 'Use it once', documentationLinks: [{ uri: 'https://example.com' }] }), derive(bare))); }
  // what the walk of 0.146.0 wrote over a made-up component, word for word (its code run in a stand-in Figma): each key is
  // on the part or a gap
  { const walked = JSON.parse('{"name":"Card","id":"9:80","key":"card","props":{},"variants":[{"name":"Card","type":"COMPONENT","id":"9:80","w":400,"h":400,"children":[{"name":"Pattern off","type":"FRAME","w":40,"h":20,"id":"1:4","x":0,"y":0,"index":3,"fills":["Ink"],"hiddenFills":[{"at":0,"paint":{"type":"PATTERN","tileType":"RECTANGULAR","scalingFactor":0.5,"spacing":{"x":4,"y":8},"horizontalAlignment":"CENTER","verticalAlignment":"START"}}],"children":[]},{"name":"Off","type":"FRAME","w":40,"h":20,"id":"1:6","x":0,"y":0,"index":5,"fills":["#000000"],"hiddenFills":[{"at":0,"paint":"Ink"},{"at":2,"paint":{"type":"IMAGE","scaleMode":"FILL","opacity":0.5}}],"children":[]},{"name":"All off","type":"FRAME","w":40,"h":20,"id":"1:7","x":0,"y":0,"index":6,"hiddenFills":[{"at":0,"paint":"Ink"}],"children":[]},{"name":"Text off","type":"TEXT","w":40,"h":20,"id":"1:8","x":0,"y":0,"index":7,"sizing":"HUG/HUG","fills":["#000000"],"hiddenFills":[{"at":0,"paint":"Ink"}],"text":"Read more","textStyle":"literal","fontSize":14,"fontFamily":"Inter","fontStyle":"Regular","fontWeight":400,"textAlign":"LEFT","textAutoResize":"WIDTH_AND_HEIGHT","lineHeight":"20","children":[]},{"name":"Stroke off","type":"FRAME","w":40,"h":20,"id":"1:11","x":0,"y":0,"index":10,"strokes":[],"strokeSides":[1,1,1,1],"strokeAlign":"INSIDE","strokeStyle":"Border/default","children":[]},{"name":"Styled OT","type":"TEXT","w":40,"h":20,"id":"1:13","x":0,"y":0,"index":12,"sizing":"HUG/HUG","fills":["Ink"],"text":"Read more","textStyle":"Body/strong","textAlign":"LEFT","textAutoResize":"WIDTH_AND_HEIGHT","leadingTrim":"CAP_HEIGHT","lineHeight":"20","children":[]},{"name":"Scroll hidden","type":"FRAME","w":40,"h":20,"id":"1:30","x":0,"y":0,"index":24,"overflowDirection":"VERTICAL","numberOfFixedChildren":2,"children":[{"name":"Body2","type":"FRAME","w":40,"h":20,"id":"1:27","x":0,"y":0,"index":0,"children":[]},{"name":"Bar2","type":"FRAME","w":40,"h":20,"id":"1:28","x":0,"y":0,"index":1,"scrollBehavior":"FIXED","children":[]}]}]}]}');
    const c = derive(walked), a = c.anatomy, by = (name) => walked.variants[0].children.find((n) => n.name === name), gaps = ((c.unstated || {}).gaps || []).map((g) => [g.at, g.kind]);
    // covers derive: fill-visible
    ok('a paint switched off is on its part with its place in the list, never in what the part draws; a pattern there that names nothing is a gap', isDeepStrictEqual([['patternOff', 'Pattern off'], ['off', 'Off'], ['allOff', 'All off'], ['textOff', 'Text off']].map(([id]) => a[id].hiddenFills), ['Pattern off', 'Off', 'All off', 'Text off'].map((n) => by(n).hiddenFills)) && by('Off').hiddenFills.length === 2
      && isDeepStrictEqual([a.off.background, a.allOff.background], ['#000000', undefined]) && gaps.some((g) => isDeepStrictEqual(g, ['patternOff.hiddenFills', 'pattern-source'])), JSON.stringify([a, gaps]));
    ok('a stroke style on a stroke that draws nothing, a style\'s leading trim and a hidden child held as its frame scrolls are gaps', ['strokeOff.border stroke-style', 'styledOT.leadingTrim text-style-trim', 'scrollHidden.position fixed-children'].every((g) => gaps.some((x) => x.join(' ') === g)), JSON.stringify(gaps)); }
  // a placed component's reactions, walked: a layer inside an instance is named by no path from the outer component, so
  // its destination is unread, not another; one led to a layer outside, and one taken off, are the instance's own
  { const [inner, outer] = JSON.parse('[{"name":"P/Inner","figmaName":"Inner","id":"1:900","page":"P","description":"","props":{},"variants":[{"name":"Inner","type":"COMPONENT","w":40,"h":20,"id":"1:900","reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"End"},"navigation":"SCROLL_TO"}]}],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"1:3","x":0,"y":0,"index":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"End"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"1:2","x":0,"y":0,"index":1,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"1:4","x":0,"y":0,"index":2,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"component":"inner"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]}],"variables":{"Ink":{"id":"V:Ink","key":"kInk","collectionId":"C:t"}},"key":"inner"},{"name":"P/Outer","figmaName":"Outer","id":"1:19","page":"P","description":"","props":{},"variants":[{"name":"Outer","type":"COMPONENT","w":400,"h":400,"id":"1:19","children":[{"name":"Same","type":"INSTANCE","w":40,"h":20,"id":"2:1","x":0,"y":0,"index":0,"sizing":"FIXED/FIXED","reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","navigation":"SCROLL_TO"}]}],"instanceOf":"P/Inner","instanceOfKey":"inner","instanceOfId":"1:900","props":{},"overrides":["fills","fills","fills"],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"I2:1;Go","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"I2:1;End","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"I2:1;Self","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"Same"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]},{"name":"Moved","type":"INSTANCE","w":40,"h":20,"id":"2:2","x":0,"y":0,"index":1,"sizing":"FIXED/FIXED","reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","navigation":"SCROLL_TO"}]}],"instanceOf":"P/Inner","instanceOfKey":"inner","instanceOfId":"1:900","props":{},"overrides":["fills","fills","fills"],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"I2:2;Go","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"After"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"I2:2;End","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"I2:2;Self","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"Moved"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]},{"name":"Cleared","type":"INSTANCE","w":40,"h":20,"id":"2:3","x":0,"y":0,"index":2,"sizing":"FIXED/FIXED","instanceOf":"P/Inner","instanceOfKey":"inner","instanceOfId":"1:900","props":{},"overrides":["fills","fills","fills"],"children":[{"name":"Go","type":"FRAME","w":40,"h":20,"id":"I2:3;Go","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"End","type":"FRAME","w":40,"h":20,"id":"I2:3;End","x":0,"y":0,"fills":["Ink"],"children":[]},{"name":"Self","type":"FRAME","w":40,"h":20,"id":"I2:3;Self","x":0,"y":0,"reactions":[{"trigger":{"type":"ON_CLICK"},"actions":[{"type":"NODE","destination":{"layer":"Cleared"},"navigation":"SCROLL_TO"}]}],"fills":["Ink"],"children":[]}]},{"name":"After","type":"FRAME","w":40,"h":20,"id":"1:6","x":0,"y":0,"index":3,"children":[]}]}],"variables":{"Ink":{"id":"V:Ink","key":"kInk","collectionId":"C:t"}},"key":"outer"}]'), M = derive(inner), mains = (n, k) => (k === 'inner' ? M : null), c = derive(outer, [], { mains }), a = c.anatomy;
    const to = (layer) => { const s = structuredClone(outer), i = structuredClone(inner); i.variants[0].reactions[0].actions[0].destination = { component: 'inner' }; s.variants[0].children[0].reactions[0].actions[0].destination = { layer }; const m = derive(i); return derive(s, [], { mains: (n, k) => (k === 'inner' ? m : null) }).anatomy.same.reactions; };
    // covers derive: reactions
    ok('an instance whose reactions lead where its component\'s do says none of its own, the instance itself its component there; another layer, or none, is its override', isDeepStrictEqual([a.same.reactions, 'same/go' in a, a.moved.reactions, a['moved/go'].reactions[0].actions[0].destination, a.cleared.reactions, a['cleared/go'].reactions], [undefined, false, undefined, { layer: 'After' }, 'none', 'none'])
      && to('Same') === undefined && isDeepStrictEqual(to('Moved')[0].actions[0].destination, { layer: 'Moved' }) && ((c.unstated || {}).gaps || []).some((g) => g.at === 'same.reactions' && g.kind === 'reaction-destination'), JSON.stringify([a, to('Same'), to('Moved')])); }
  // …and of a set, whose variant the walk names by the set's key and the variant's own name (code.js placeOf): the instance
  // is the variant it is placed at, and one led to itself where its component leads to another variant is an override
  { const go = (destination) => [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destination, navigation: 'SCROLL_TO' }] }], at = (v) => ({ component: 'k-set', variant: `State=${v}, Size=S` });
    const M = derive({ name: 'Set', id: '9:81', key: 'k-set', props: { State: ['Off', 'On'], Size: ['S'] }, variants: ['Off', 'On'].map((v) => ({ name: `State=${v}, Size=S`, type: 'COMPONENT', w: 40, h: 20, reactions: go(at(v)), children: [{ name: 'Self', type: 'FRAME', w: 10, h: 10, reactions: go(at(v)) }, { name: 'Off', type: 'FRAME', w: 10, h: 10, reactions: go(at('Off')) }] })) });
    const placed = (State, more) => derive({ name: 'Page', id: '9:82', props: {}, variants: [{ name: 'Page', type: 'COMPONENT', w: 90, h: 90, children: [{ name: 'Same', type: 'INSTANCE', w: 40, h: 20, instanceOf: 'Set', instanceOfKey: 'k-set', props: { State, Size: 'S' }, reactions: go({ layer: 'Same' }), children: [{ name: 'Self', type: 'FRAME', w: 10, h: 10, reactions: go({ layer: 'Same' }) }, { name: 'Off', type: 'FRAME', w: 10, h: 10, reactions: go(more) }] }] }] }, ['Set'], { mains: (_, k) => (k === 'k-set' ? M : null) }).anatomy;
    const on = placed('On', at('Off')), off = placed('Off', { layer: 'Same' }), turned = placed('On', { layer: 'Same' });
    // covers derive: reactions
    ok('an instance of a set led to itself where its component\'s variant leads to itself says no reaction of its own, at each variant; led to itself where that leads to another variant, it does', [on, off].every((a) => a.same.reactions === undefined && !('same/self' in a) && !('same/off' in a))
      && turned.same.reactions === undefined && isDeepStrictEqual((turned['same/off'] || {}).reactions, go({ layer: 'Same' })), JSON.stringify([on, off, turned])); }
  // a contract started in the editor or read from code states none of what only Figma's walk records: absent there is
  // unread, so neither an instance over it nor a reading from code over a design's says them cleared; the design's own does
  { const facts = { reactions: [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'BACK' }] }], hiddenFills: [{ at: 0, paint: { type: 'SOLID', color: 'Ink' } }] }, NEW = ['reactions', 'hiddenFills', 'position'];
    const main = (own) => ({ name: 'Start', key: 'k-start', props: {}, anatomy: { root: { kind: 'container', background: 'Ink', ...own }, bar: { kind: 'container', parent: 'root', order: 0, background: 'Ink', ...own, ...(own && { position: 'sticky' }) } } });
    const placed = { name: 'Page', id: '9:83', props: {}, variants: [{ name: 'Page', type: 'COMPONENT', w: 90, h: 90, children: [{ name: 'It', type: 'INSTANCE', w: 40, h: 20, instanceOf: 'Start', instanceOfKey: 'k-start', fills: ['Ink'], children: [{ name: 'Bar', type: 'FRAME', w: 40, h: 20, fills: ['Paper'] }] }] }] };
    const over = (own) => derive(placed, ['Start'], { mains: () => main(own) }).anatomy, said = (A) => Object.entries(A).flatMap(([id, e]) => NEW.filter((f) => f in e).map((f) => `${id}.${f} ${JSON.stringify(e[f])}`));
    const read = { root: { kind: 'container' }, it: { kind: 'instance', parent: 'root', component: 'Start', key: 'k-start' }, 'it/bar': { kind: 'container', parent: 'it', order: 0, background: 'Paper' } };
    ownInsides(read, () => main(facts), { partial: true, reading: true });
    // covers derive: reactions fill-visible css-fixed
    ok('what only Figma records is absent, never none, over a contract started in the editor or in code and in a reading from code; a design that took it off says none', isDeepStrictEqual([said(expand(main(), {})), said(over()), said(read)], [[], [], []]) && 'it/bar' in read
      && ['it.reactions "none"', 'it/bar.reactions "none"'].every((x) => said(over(facts)).includes(x)), JSON.stringify([said(expand(main(), {})), said(over()), said(read), said(over(facts)), read])); }
  // a scroller's reading states its scrolling (a box of its own holds its fixed parts), so one that lost it differs from its
  // component's; one that states it, and nothing else of its own, is cut
  { const M = { name: 'Pane', key: 'k-pane', props: {}, anatomy: { root: { kind: 'container' }, body: { kind: 'container', parent: 'root', order: 0, background: 'Ink', overflowDirection: 'VERTICAL' } } };
    const after = (own) => { const A = { root: { kind: 'container' }, it: { kind: 'instance', parent: 'root', component: 'Pane', key: 'k-pane' }, 'it/body': { kind: 'container', parent: 'it', order: 0, background: 'Ink', ...own } }; ownInsides(A, () => M, { partial: true, reading: true }); return A; };
    const lost = after(), kept = after({ overflowDirection: 'VERTICAL' });
    // covers derive: css-overflow-scroll
    ok('a layer read from code without its component\'s scrolling differs from it; one read with it is its component\'s', 'it/body' in lost && !('it/body' in kept), JSON.stringify([lost, kept])); }
  // what a layer names is said by a component's key or a layer's path, as the walk writes it; one outside the component,
  // which no name reaches, is a gap, the rest of the fact kept. A null destination is Figma's own none, no gap
  { const one = (layer) => derive({ name: 'T', id: '9:75', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, children: [{ name: 'W', type: 'FRAME', w: 40, h: 20, ...layer }] }] });
    const gapsOf = (c) => ((c.unstated || {}).gaps || []).map((g) => [g.at, g.kind]), tile = { type: 'PATTERN', tileType: 'RECTANGULAR', scalingFactor: 1, spacing: { x: 4, y: 0 }, horizontalAlignment: 'START' };
    const sources = [{ component: 'k-dot' }, { component: 'k-set', variant: 'Size=sm' }, { layer: 'Tiles > Dot' }].map((source) => one({ fills: [{ ...tile, source }] }));
    const loose = one({ fills: [tile], strokes: [tile], strokeWeight: 1 });
    // covers derive: fill-pattern
    ok('a pattern paint names the component or layer it repeats, and one the walk could not name is a gap', isDeepStrictEqual(sources.map((c) => [c.anatomy.w.background.source, gapsOf(c)]), [[{ component: 'k-dot' }, []], [{ component: 'k-set', variant: 'Size=sm' }, []], [{ layer: 'Tiles > Dot' }, []]])
      && isDeepStrictEqual(loose.anatomy.w.background, tile) && isDeepStrictEqual(gapsOf(loose), [['w.background', 'pattern-source'], ['w.border', 'pattern-source']]), JSON.stringify([sources, loose]));
    const on = (...actions) => [{ trigger: { type: 'ON_CLICK' }, actions }], go = (more) => ({ type: 'NODE', navigation: 'CHANGE_TO', transition: null, ...more });
    const kept = [on(go({ destination: { variant: 'State=On' } })), on(go({ navigation: 'OVERLAY', destination: { component: 'k-menu' } }), { type: 'BACK' }), on(go({ navigation: 'SCROLL_TO', destination: { layer: 'List > End' } })), on(go({ destination: null })),
      on({ type: 'SET_VARIABLE', variable: 'Flag/open', variableValue: { type: 'BOOLEAN', value: true } }), on({ type: 'SET_VARIABLE_MODE', collection: 'Theme', mode: 'Dark' }), on({ type: 'URL', url: 'https://example.com' })];
    const lost = [on(go({ navigation: 'NAVIGATE' })), on({ type: 'SET_VARIABLE' }), on({ type: 'SET_VARIABLE_MODE', collection: 'Theme' }), on({ type: 'CONDITIONAL', conditionalBlocks: [{ condition: { type: 'VARIABLE_ALIAS', value: { type: 'VARIABLE_ALIAS' } }, actions: [go({})] }] })];
    // covers derive: reactions
    ok('a layer\'s prototype reactions are on its part as the walk writes them, and a destination, variable or mode it could not name is a gap', kept.every((r) => { const c = one({ reactions: r }); return isDeepStrictEqual(c.anatomy.w.reactions, r) && !gapsOf(c).length; })
      && isDeepStrictEqual(lost.map((r) => { const c = one({ reactions: r }); return [isDeepStrictEqual(c.anatomy.w.reactions, r), gapsOf(c)]; }), [[true, [['w.reactions', 'reaction-destination']]], [true, [['w.reactions', 'reaction-variable']]], [true, [['w.reactions', 'reaction-mode']]], [true, [['w.reactions', 'reaction-destination'], ['w.reactions', 'reaction-variable']]]])
      && !('reactions' in one({}).anatomy.w), JSON.stringify([kept, lost].map((l) => l.map((r) => one({ reactions: r })))));
    // a shader's id and properties are read by no walk: the paint or effect is said, what it runs is a gap
    const shader = { type: 'SHADER' }, painted = one({ fills: [shader] }), cast = one(drops(shader));
    // covers derive: fill-shader shader-effect
    ok('a shader paint and a shader effect are said as what they are, and the shader each runs is a gap', isDeepStrictEqual([painted.anatomy.w.background, gapsOf(painted)], [shader, [['w.background', 'shader']]]) && JSON.stringify(cast.anatomy.w).includes('"type":"SHADER"') && isDeepStrictEqual(gapsOf(cast), [['w.shadow', 'shader']]), JSON.stringify([painted, cast]));
    // the children a scrolling frame keeps in place, each marked by the walk (hidden ones counted there, never read here)
    const held = (kids, more = {}) => one({ overflowDirection: 'VERTICAL', numberOfFixedChildren: 1, ...more, children: kids.map((k, i) => ({ name: `K${i}`, type: 'FRAME', w: 10, h: 10, x: 0, y: i * 10, index: i, ...k })) });
    const marked = held([{}, { scrollBehavior: 'FIXED' }]), stuck = held([{ scrollBehavior: 'STICKY_SCROLLS' }, { scrollBehavior: 'SCROLLS' }], { numberOfFixedChildren: 0, layout: 'VERTICAL', align: 'MIN/MIN' }), unmarked = held([{}, {}]);
    const places = (c) => ['w/k0', 'w/k1'].map((k) => (c.anatomy[k] || {}).position);
    // covers derive: css-fixed css-sticky
    ok('a child fixed or sticky while its frame scrolls says so, and a count with no child marked is a gap, as a hidden child counts in it unseen', isDeepStrictEqual([places(marked), gapsOf(marked), places(stuck), gapsOf(stuck), places(unmarked), gapsOf(unmarked)], [[undefined, 'fixed'], [], ['sticky', undefined], [], [undefined, undefined], [['w.position', 'fixed-children']]]), JSON.stringify([marked, stuck, unmarked]));
    // a text's own bindings, each by its token's name under the field Figma binds, the rest by value; none bound, its string
    const words = (bindings, more = {}) => one({ type: 'TEXT', text: 'Hi', textStyle: 'literal', fontSize: 14, fontFamily: 'Inter', fontStyle: 'Semi Bold Italic', lineHeight: '20', letterSpacing: '2%', ...(bindings && { bindings }), ...more }).anatomy.w, face = { fontFamily: 'Inter', fontSize: 14, fontWeight: 600, italic: true, lineHeight: 20 };
    const all = words({ fontFamily: 'Font/sans', fontSize: 'Font/size', fontWeight: 'Font/weight', fontStyle: 'Font/style', lineHeight: 'Font/line', letterSpacing: 'Font/tracking', paragraphSpacing: 'Font/after', paragraphIndent: 'Font/indent' });
    // covers derive: bound-text-fields var-string
    ok('a text\'s bound fields each name their token, a style name apart from a weight; one that binds none keeps its one string', isDeepStrictEqual([all.typography, all.letterSpacing, all.paragraphSpacing, all.paragraphIndent], [{ fontFamily: { token: 'Font/sans' }, fontSize: 'Font/size', fontWeight: 'Font/weight', italic: true, fontStyle: { token: 'Font/style' }, lineHeight: { token: 'Font/line' } }, 'Font/tracking', 'Font/after', 'Font/indent'])
      && isDeepStrictEqual(words({ fontStyle: 'Font/style' }).typography, { ...face, fontStyle: { token: 'Font/style' } }) && isDeepStrictEqual(words({ fontSize: 'Font/size' }, { lineHeight: '150%' }).typography, { ...face, fontSize: 'Font/size', lineHeight: '150%' })
      && isDeepStrictEqual([words({ letterSpacing: 'Font/tracking' }).typography, words(null).typography], ['literal 14/20 semibold italic Inter', 'literal 14/20 semibold italic Inter']), JSON.stringify([all, words({ fontStyle: 'Font/style' })]));
    // a field of the object whose own value can be words (a family, a style name, a line height of 150%) names its variable
    // as { token }: a variable may be called what a family is, and no reader tells the two apart by the string
    const named = [[{ fontFamily: 'Inter', fontSize: 'Font/size' }], [{ fontSize: 'Font/size' }], [{ lineHeight: '150%' }], [{ fontSize: 'Font/size' }, { lineHeight: '150%' }]].map((a) => words(...a).typography).map((t) => [t.fontFamily, t.lineHeight]);
    // covers derive: bound-text-fields
    ok('a bound family is told from a typed one of the same name, and a bound line height from a typed share', isDeepStrictEqual(named, [[{ token: 'Inter' }, 20], ['Inter', 20], ['Inter', { token: '150%' }], ['Inter', '150%']]), JSON.stringify(named));
    // motion variables stay in the token file, typed there: a time in seconds, an easing as Figma's own object, a spring
    // and a hold as stated; the contract names the one a reaction or layer binds, and holds none of it
    const spring = { type: 'GENTLE', easingFunctionSpring: { bounce: 0.25 } }, motion = { name: 'Motion', modes: ['Base'], values: { Base: { 'Time/fast': 0.07, 'Ease/in': spring, 'Ease/hold': { type: 'HOLD' } } }, types: { 'Time/fast': 'TIMING', 'Ease/in': 'EASING', 'Ease/hold': 'EASING' } };
    const set = Object.keys(motion.types).map((variable) => ({ type: 'SET_VARIABLE', variable, collection: 'Motion' })), timed = one({ reactions: on(...set) }), before = JSON.stringify(motion);
    // covers derive: var-easing-timing
    ok('an easing or timing variable is named with its collection, so its type and value are found in the token file, a spring or hold never made a curve', isDeepStrictEqual(timed.anatomy.w.reactions[0].actions.map((a) => [motion.types[a.variable], motion.values.Base[a.variable]]), [['TIMING', 0.07], ['EASING', spring], ['EASING', { type: 'HOLD' }]]) && !/bounce|HOLD|0\.07/.test(JSON.stringify(timed)) && !gapsOf(timed).length && JSON.stringify(motion) === before, JSON.stringify(timed)); }
  // a variable made of a colour and an opacity stays in the token file as those two parts, as the walk writes it: the
  // contract names it where a fill, a text or a stroke binds it, and holds neither part nor one colour made of them
  { const c = derive({ name: 'T', id: '9:62', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, fills: ['Veil'], strokes: ['Veil'], strokeWeight: 1, strokeAlign: 'INSIDE', children: [{ name: 'Words', type: 'TEXT', w: 20, h: 10, x: 0, y: 0, index: 0, fills: ['Veil'], text: 'Hi', textStyle: 'Body' }] }] });
    // covers derive: var-composed-color
    ok('a variable made of a colour and an opacity is named wherever it is bound, never one colour made of its parts', isDeepStrictEqual([c.anatomy.root.background, c.anatomy.root.border && c.anatomy.root.border.color, c.anatomy.words.color], ['Veil', 'Veil', 'Veil']), JSON.stringify(c.anatomy));
    const lost = derive({ name: 'T', id: '9:63', props: {}, variants: [{ name: 'T', type: 'COMPONENT', w: 40, h: 20, effect: 'literal', effects: ['DROP_SHADOW'], effectLayers: [{ type: 'DROP_SHADOW', x: 0, y: 1, blur: 2, spread: 0, color: '#000000', bound: { color: { collection: null, name: 'VariableID:1:2' } } }] }] });
    ok('an effect\'s binding whose variable Figma did not answer for keeps the value the effect draws, the variable\'s id in a gap, never the id as the value', lost.anatomy.root.shadow.layers[0].color === '#000000' && gapsIn(lost).some((g) => g.at === 'root.shadow' && g.kind === 'variable-unnamed' && g.why.includes('VariableID:1:2')), JSON.stringify(lost)); }
  // a state drawn as a variant: what it changes, under the prop and value that select it
  const states = (axis, on) => derive({ name: 'T', id: '9:61', props: { [axis]: on === 'True' ? ['False', 'True'] : ['Rest', on] }, variants: [on === 'True' ? 'False' : 'Rest', on].map((v, i) => ({ name: `${axis}=${v}`, type: 'COMPONENT', w: 40, h: 20, fills: [i ? 'Color/on' : 'Color/off'] })) });
  const pressed = [states('State', 'Pressed'), states('State', 'Pressed')], checked = [states('Checked', 'True'), states('Checked', 'True')];
  // covers derive: state-pressed state-checked
  ok('a pressed and a checked variant each say what they change, under the prop and value that select them, the same twice',
    isDeepStrictEqual(pressed[0].variants, [{ when: { state: 'pressed' }, set: { 'root.background': 'Color/on' } }]) && isDeepStrictEqual(checked[0].variants, [{ when: { checked: true }, set: { 'root.background': 'Color/on' } }])
    && [pressed, checked].every(([a, b]) => a.anatomy.root.background === 'Color/off' && isDeepStrictEqual(a, b)), JSON.stringify([pressed[0], checked[0]]));
  // a layer a pointer state renames is one part, its name set in that state, where a property names both (Figma matches layers by name)
  const icon = (state, name) => ({ name: `State=${state}`, type: 'COMPONENT', w: 40, h: 20, children: [{ name, type: 'INSTANCE', instanceOf: 'Icon', instanceOfKey: 'k-icon', w: 16, h: 16 }] });
  const renamed = () => derive({ name: 'T', id: '9:62', props: { State: ['Rest', 'Hover'], Swap: 'INSTANCE_SWAP' }, links: { Swap: { kind: 'mainComponent', layers: [['Icon'], ['Icon over']] } }, variants: [icon('Rest', 'Icon'), icon('Hover', 'Icon over')] });
  const [named, namedAgain] = [renamed(), renamed()];
  // covers derive: pointer-name
  ok('…a layer a pointer state renames is one part, the new name set in that state, the same twice', isDeepStrictEqual(named.props.state.pointer, ['hover']) && named.anatomy.icon && isDeepStrictEqual(named.variants, [{ when: { state: 'hover' }, set: { 'icon.name': 'Icon over' } }]) && isDeepStrictEqual(named, namedAgain), JSON.stringify(named));
}

{
  // (2026-12-20) a layer stretched to its parent in a placed component (a focus ring 4 out on every side of a 16 box) is
  // as big there as the parent less its offsets, 24, a size its component states none of: no override, left out. Kept, an
  // instance the walk opened at one combination stated the ring and one it left closed at another removed it, so the
  // contract said no ring where the placed component draws one (a radio's checked focus state)
  const ring = (w) => ({ name: 'Ring', type: 'RECTANGLE', x: -4, y: -4, w, h: w, sizing: 'FIXED/FIXED', constraints: 'STRETCH/STRETCH', strokes: ['Border/focus'], strokeWeight: 2 });
  const box = (w) => ({ name: 'Box', type: 'FRAME', x: 4, y: 4, w: 16, h: 16, sizing: 'FIXED/FIXED', children: [{ name: 'Dot', type: 'RECTANGLE', x: 0, y: 0, w: 16, h: 16, sizing: 'FIXED/FIXED', constraints: 'SCALE/SCALE', fills: ['Bg/dot'] }, ring(w)] });
  const mark = { name: 'Mark', id: '9:40', props: { Checked: ['False', 'True'] }, variants: ['False', 'True'].map((v) => ({ name: `Checked=${v}`, type: 'COMPONENT', layout: 'HORIZONTAL', pad: [4, 4, 4, 4], w: 24, h: 24, sizing: 'FIXED/FIXED', align: 'CENTER/CENTER', children: [box(24)] })) };
  const placed = (v, open, w) => ({ name: 'Mark', type: 'INSTANCE', instanceOf: 'Mark', props: { Checked: v }, layout: 'HORIZONTAL', pad: [4, 4, 4, 4], w: 24, h: 24, sizing: 'FIXED/FIXED', align: 'CENTER/CENTER', ...(open && { overrides: ['name'], children: [box(w)] }) });
  const radio = (w) => ({ name: 'Radio', id: '9:41', props: { Checked: ['False', 'True'] }, variants: [
    { name: 'Checked=False', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/CENTER', children: [placed('False', true, w)] },
    { name: 'Checked=True', type: 'COMPONENT', layout: 'HORIZONTAL', sizing: 'HUG/HUG', align: 'MIN/CENTER', children: [placed('True', false)] }] });
  const mains = mainsFrom({ Mark: mark }), said = (c) => JSON.stringify([c.anatomy, c.variants]);
  const same = derive(radio(24), ['Mark'], { mains }), over = derive(radio(28), ['Mark'], { mains });
  // covers derive: instance-overrides nested-instance
  ok('a layer stretched to its parent in a placed component, as big as the parent less its offsets, is its component\'s: left out, never removed where the walk leaves the instance closed; another size stays an override',
    !/mark\/box/.test(said(same)) && over.anatomy['mark/box/ring'] && over.anatomy['mark/box/ring'].width === 28, said(same));
  // (2026-12-20) one another variant keeps as an override (28 there) is never cut where it is only stretched (24): cut in
  // one variant and kept in the other, the variants' delta removed it, or left it out of an add, where it is drawn (a
  // tab's indicator cut in one layout and set in the others: a remove for a layer that is drawn)
  const mixed = { ...radio(24), variants: [radio(24).variants[0], { ...radio(28).variants[0], name: 'Checked=True', children: [placed('True', true, 28)] }] };
  const m = derive(mixed, ['Mark'], { mains }), drawn = (v) => expand(m, { checked: v })['mark/box/ring'];
  ok('…but one another variant keeps as an override is kept where it is only stretched: never removed nor dropped where drawn',
    !/"remove":\[[^\]]*mark\/box/.test(said(m)) && drawn(false) && drawn(false).width === 24 && drawn(true) && drawn(true).width === 28, said(m));
  // (2026-12-20) the cut is a design's derive alone (anatomies' passes, `stretched`): any other caller of ownInsides, to-figma's
  // test of a hidden layer or a contract drawn back, compares the size as stated (the walk's copy: no point, no constraints
  // but a scale on both axes, asInInstance), or a placed tab's swapped icon, stated beside its stretched indicator, was cut as its component's in the reading (a swapped icon drawn null)
  const asDesign = (stretched) => { const own = (k) => { const e = JSON.parse(JSON.stringify(mains('Mark').anatomy[k])); delete e.absolute; if (!(e.constraints && e.constraints.horizontal === 'scale' && e.constraints.vertical === 'scale')) delete e.constraints; return e; };
    const A = { root: { kind: 'container' }, mark: { kind: 'instance', parent: 'root', component: 'Mark', with: { Checked: 'False' }, width: 24, height: 24, order: 0 }, 'mark/box': { ...own('box'), parent: 'mark' }, 'mark/box/dot': { ...own('box/dot'), parent: 'mark/box' }, 'mark/box/ring': { ...own('box/ring'), parent: 'mark/box', width: 24, height: 24 } };
    ownInsides(A, mains, { partial: true, ...(stretched && { stretched }) }); return Object.keys(A); };
  ok('…and only a design\'s derive cuts it: ownInsides asked by any other caller keeps the stretched size as stated',
    asDesign(false).includes('mark/box/ring') && !asDesign(true).includes('mark/box/ring'), JSON.stringify([asDesign(false), asDesign(true)]));
}

passed();
