#!/usr/bin/env node
// tools/component-contract/from-code.mjs: each capability its pure readers answer, by its row in capabilities.json. No browser.
import { ok, passed } from './fixtures/drawn-offline.mjs';
import { pxOf, saysNothing, styleOf, laidOut, styledAt } from './fixtures/page-stand-ins.mjs';
import { gives, always } from '../shared/fixtures/answers.mjs';
import { laidAt } from '../shared/fixtures/placed.mjs';
import { blurLayers, withBlurs, visibilityOf, visibleAgrees } from './from-code.mjs';

// The capabilities no other case here asserts on and a pure reader answers: a row states one in CSS and gives the
// contract's words for it. The property and value come from capabilities.json, the expected reading from the row's source,
// never from a run; each is read twice, the same both times.
{ const fs = await import('node:fs'), R = await import('./rules.mjs'), { cornersOf, cornerOf } = await import('./from-code-looks.mjs'), { textTypeOf, unsaidSource } = await import('./from-code-type.mjs'), { typedText } = await import('./from-code.mjs');
  const caps = new Map(JSON.parse(fs.readFileSync(new URL('./capabilities.json', import.meta.url), 'utf8')).map((c) => [c.id, c]));
  // (the declarations an entry's css states, the first of its alternatives)
  const css = (id) => R.cssRows(caps.get(id))[0];
  const flex = (o) => R.layoutFromCss({ display: 'flex', ...o }), start = { align: 'start', crossAlign: 'start' };
  const fills = (color) => R.fillsFromCss(color, 'none').fills;
  // (a text's computed style, as Chrome gives one with nothing set: CSSOM §9, camel case)
  const typed = (o) => [{ children: [], ownerDocument: { styleSheets: [] } }, { position: 'static', display: 'block', fontFamily: 'Inter', fontSize: '16px', fontWeight: '400', fontStyle: 'normal', lineHeight: '24px',
    letterSpacing: 'normal', textTransform: 'none', fontVariantCaps: 'normal', textDecorationLine: 'none', textDecorationSkipInk: 'auto', hangingPunctuation: 'none', ...o }, { 400: 'regular' }];
  const text = (o) => typedText(textTypeOf(...typed(o))).fields;
  // (what an underlined text says beside its type: the contract's fields, and the declarations it has no word for)
  const faced = (o) => { const t = textTypeOf(...typed({ color: 'rgb(0, 0, 0)', textDecorationLine: 'underline', ...o })); return [t.face || {}, (t.unsaid || []).map(quoted)]; };
  const { filterRead, isolatedBlend, textParts, sharedOnce, scrollsAs, ownWords } = await import('./from-code-looks.mjs');
  const layer = (image, sized) => R.fillsFromCss('transparent', image, { w: 40, h: 40 }, undefined, sized);
  // (what a box says that the contract has no field for; `up` its parent's style, before and after its generated boxes')
  const unsaidOf = new Function(`return ${unsaidSource()}`)();
  const gaps = (o, { up = {}, ...more } = {}) => unsaidOf(o, up, more).map(quoted);
  const bare = { display: 'block', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundImage: 'none', boxShadow: 'none', borderTopWidth: '0px', borderRightWidth: '0px', borderBottomWidth: '0px', borderLeftWidth: '0px' };
  const edges = (v) => Object.fromEntries(['Top', 'Right', 'Bottom', 'Left'].flatMap((k) => [[`border${k}Style`, v], [`border${k}Width`, '2px'], [`border${k}Color`, 'rgb(0, 0, 0)']]));
  // (the CSS value a named gap quotes, the first between backticks; a gap that names none is null)
  const quoted = (why) => (/`([^`]+)`/.exec(why || '') || [null, null])[1];
  const sized = (own) => { const r = R.sizeFromCss('width', own, {}); return [r.value, ...(r.lossy ? [quoted(r.lossy)] : [])]; };
  const camel = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace(/-(\w)/g, (_, c) => c.toUpperCase()), v]));
  const rows = [
    // css-flexbox-1 §5.1: a flex container's main axis is the row unless flex-direction says column; §8.2, §8.3: packed at the start
    ['auto-layout-frame', () => [flex({}), flex({ 'flex-direction': 'column' })], [{ direction: 'row', ...start }, { direction: 'column', ...start }]],
    // css-display-3 §2.2: a flow box is a block container, no flex container; css-position-3 §3.1: left and top are offsets from those edges, Figma's MIN constraints
    ['layout-none', () => [R.layoutFromCss({ display: css('layout-none').display }), R.placeFromCss({ position: css('layout-none').position, left: '10px', top: '20px' })],
      [null, { constraints: { horizontal: 'min', vertical: 'min' }, offsets: { x: '10px', y: '20px' } }]],
    // css-align-3 §4.3: space-evenly has equal space at the ends, space-around half of it: two words, neither the other nor space-between
    ['main-align-space-evenly', () => flex(css('main-align-space-evenly')).align, 'space-evenly'],
    ['main-align-space-around', () => flex(css('main-align-space-around')).align, 'space-around'],
    // css-flexbox-1 §5.2: wrap is multi-line, its lines row-gap apart (css-gaps-1 §2.1); nowrap, the initial value, single-line
    ['wrap', () => [flex({ ...css('wrap'), 'column-gap': '4px', 'row-gap': '8px' }), flex({ 'flex-wrap': 'nowrap' })], [{ direction: 'row', gap: '4px', ...start, wrap: true, crossGap: '8px' }, { direction: 'row', ...start }]],
    // css-box-4 §3.1: a negative margin is allowed and pulls the next child over the last, as Figma's itemSpacing below 0 does
    ['negative-gap', () => [R.layoutFromCss({ display: 'flex' }, { 'margin-inline-start': '-8px' }).gap, R.layoutFromCss({ display: 'flex', 'flex-direction': 'column' }, { 'margin-top': '-8px' }).gap], ['-8px', '-8px']],
    // css-overflow-3 §5.1: an inline overflow past the edge ends in an ellipsis, with no count of lines stated
    ['text-autoresize-truncate', () => R.linesFromCss({ ...css('text-autoresize-truncate'), 'white-space': 'normal' }, 'text'), { truncate: true }],
    // css-overflow-4 §5.1.1: the legacy line-clamp shows N lines, the last ending in an ellipsis
    ['max-lines', () => R.linesFromCss({ display: '-webkit-box', '-webkit-box-orient': 'vertical', overflow: 'hidden', '-webkit-line-clamp': '3' }, 'text'), { maxLines: 3, truncate: true }],
    // css-backgrounds-3 §4.1: one length on every corner, Figma's one cornerRadius
    ['radius-uniform', () => cornersOf(['8px', '8px', '8px', '8px'], 100, 50, cornerOf), { radius: 8 }],
    // css-text-decor-3 §2.1: line-through is a line through the middle, none is no line
    ['decoration-strikethrough', () => [text(camel(css('decoration-strikethrough'))).textDecoration, text({}).textDecoration], ['strikethrough', undefined]],
    // css-color-4 §4.2: an alpha of 0.5 is that colour half through; §6.3: transparent paints nothing, no layer of it
    ['fill-opacity', () => fills('rgba(255, 0, 0, 0.5)'), ['rgba(255, 0, 0, 0.5)']],
    ['fill-visible', () => [fills('transparent'), fills('rgb(255, 0, 0)')], [[], ['rgb(255, 0, 0)']]],
    // css-color-4 §10.4 and §9.4: a colour in display-p3 or oklch is outside what an rgb() of it says, so its space is kept
    ['color-space', () => [fills('color(display-p3 1 0 0)'), fills('oklch(0.6 0.2 30)')], [['color(display-p3 1 0 0)'], ['oklch(0.6 0.2 30)']]],
    // compositing-1 §3.4.1: normal is the initial value, no blend of its own, unlike multiply
    ['blend-pass-through', () => [R.blendFromCss(css('blend-pass-through')['mix-blend-mode']), R.blendFromCss('multiply')], [undefined, 'multiply']],
    // Figma's BlendMode page: LINEAR_DODGE is its Plus lighter and LINEAR_BURN its Plus darker, CSS's plus-lighter and plus-darker
    // (MDN mix-blend-mode); read as the snapshot spells a mode, and written back as the CSS it was read from, in either case
    ...[['blend-plus-lighter', 'linear_dodge'], ['blend-plus-darker', 'linear_burn']].map(([id, mode]) => [id, () => { const v = css(id)['mix-blend-mode']; return [R.blendFromCss(v), R.blendToCss(mode) === v, R.blendToCss(mode.toUpperCase()).toLowerCase() === v]; }, [mode, true, true]]),
    // css-backgrounds-3 §4.1: two lengths are a corner's horizontal and vertical radii, an ellipse; Figma's cornerRadius is one
    // number: no radius taken, the corners said; a circular one is that radius, with nothing to say
    ['css-elliptical-radius', () => [cornersOf(Array(4).fill('20px 10px'), 100, 50, cornerOf), cornersOf(['8px', '20px 10px', '8px', '8px'], 100, 50, cornerOf), 'radiusUnread' in cornersOf(['8px', '4px', '8px', '8px'], 100, 50, cornerOf)],
      [{ radiusUnread: '20px 10px' }, { radiusUnread: '8px, 20px 10px, 8px, 8px' }, false]],
    // css-values-4 §6.1.1, §6.1.2: rem and em are lengths of a font size, vw a share of the viewport, which no fill, hug or pixel says
    ['css-relative-units', () => ['2rem', '1.5em', '50vw', 'calc(50vw - 8px)'].map((v) => sized({ width: v })), [['2rem'], ['1.5em'], ['50vw', '50vw'], ['calc(50vw - 8px)', 'calc(50vw - 8px)']]],
    // css-sizing-3 §3.2: min-content and max-content are the content's own sizes, Figma's hug; fit-content(<length>) is the content's up to that length
    ['css-intrinsic-keywords', () => ['min-content', 'max-content', 'fit-content(200px)'].map((v) => sized({ width: v })), [['hug'], ['hug'], ['hug', 'fit-content(200px)']]],
    // css-flexbox-1 §5.1: a -reverse direction is the same axis with its start and end swapped; Figma has no such direction
    ['css-direction-reverse', () => ['row', 'row-reverse', 'column', 'column-reverse'].map((v) => { const l = flex({ 'flex-direction': v }); return [l.direction, quoted(l.lossy)]; }), [['row', null], ['row', 'row-reverse'], ['column', null], ['column', 'column-reverse']]],
    // css-backgrounds-3 §2.9: background-size is the tile's size, auto the image's own; Figma's is TILE at a scalingFactor, which the contract has no field for
    ['fill-image-tile', () => ['auto', '24px 24px'].map((size) => { const r = R.fillsFromCss('transparent', 'url("a.png")', null, undefined, { size, repeat: css('fill-image-tile')['background-repeat'] }); return [r.fills, r.unread, (r.unsaid || []).map(quoted)]; }), [[['IMAGE:TILE'], [], []], [['IMAGE:TILE'], [], ['24px 24px']]]],
    // css-text-decor-4 §2.2 to §2.4, §2.8: a line's style, colour and thickness are the box's that draws it, its offset a length
    // or a share of the font; the initial values (solid, auto, the text's own colour) say nothing, as Figma's own defaults do
    ['decoration-style', () => ['solid', 'wavy', 'dotted'].map((v) => faced({ textDecorationStyle: v })), [[{}, []], [{ textDecorationStyle: 'wavy' }, []], [{ textDecorationStyle: 'dotted' }, []]]],
    ['decoration-offset', () => ['auto', '3px', '8%'].map((v) => faced({ textUnderlineOffset: v })), [[{}, []], [{ textDecorationOffset: '3px' }, []], [{ textDecorationOffset: '8%' }, []]]],
    ['decoration-thickness', () => ['auto', '2px', '8%', 'from-font'].map((v) => faced({ textDecorationThickness: v })), [[{}, []], [{ textDecorationThickness: '2px' }, []], [{ textDecorationThickness: '8%' }, []], [{}, ['text-decoration-thickness: from-font']]]],
    ['decoration-color', () => ['rgb(0, 0, 0)', 'rgb(255, 0, 0)', 'rgba(255, 0, 0, 0.5)'].map((v) => faced({ textDecorationColor: v })), [[{}, []], [{ textDecorationColor: '#ff0000' }, []], [{ textDecorationColor: 'rgb(255 0 0 / 0.5)' }, []]]],
    // Figma's TextDecorationStyle has SOLID, WAVY and DOTTED alone: CSS's other two are said, never taken for one of them
    ['css-decoration-double-dashed', () => ['double', 'dashed'].map((v) => faced({ textDecorationStyle: v })), ['double', 'dashed'].map((v) => [{}, [`text-decoration-style: ${v}`]])],
    // css-text-3 §8.1: a length indents the first line by it, a percentage by a share of the box's width, which no number of px says
    ['paragraph-indent', () => ['0px', '12px', '10%'].map((v) => faced({ textIndent: v })), [[{}, []], [{ paragraphIndent: 12 }, []], [{}, ['text-indent: 10%']]]],
    // css-text-4 §5.4: balance and pretty are words of text-wrap-style, Figma's BALANCE and PRETTY; auto, the initial, is neither; stable has no word
    ...['wrap-balance', 'wrap-pretty'].map((id) => [id, () => ['auto', css(id)['text-wrap-style'], 'stable'].map((v) => faced({ textWrapStyle: v })), [[{}, []], [{ textWrapStyle: id.slice(5) }, []], [{}, ['text-wrap-style: stable']]]]),
    // css-fonts-4 §6.12, §8.1, §8.2 and css-inline-3 §6.2: a feature, an axis or a trimmed box changes what is drawn; the contract has no field for one
    ['opentype', () => ['normal', '"tnum"'].map((v) => faced({ fontFeatureSettings: v })), [[{}, []], [{}, ['font-feature-settings: "tnum"']]]],
    ['css-font-variation', () => [faced({ fontVariationSettings: 'normal', fontOpticalSizing: 'auto' }), faced({ fontVariationSettings: '"wdth" 80' }), faced({ fontOpticalSizing: 'none' }), text({ fontVariationSettings: '"GRAD" 80, "slnt" -10, "wght" 400, "wdth" 100' }).typography, text({ fontVariationSettings: '"wght" 400, "slnt" 0' }).typography],
      // (css-fonts-4 §7.12: an axis the weight, width and slant already set to that value says nothing, as derive leaves it out)
      [[{}, []], [{}, []], [{}, ['font-optical-sizing: none']], { fontFamily: 'Inter', fontSize: 16, fontWeight: 400, lineHeight: 24, variationSettings: { GRAD: 80, slnt: -10 } }, 'literal 16/24 regular Inter']],
    // css-values-4 §10.2, §6.1.2: clamp() between two lengths by a share of the viewport is no one size; between lengths alone it is
    ['css-fluid-type', () => ['16px', 'clamp(1rem, 1.5em, 2rem)', 'clamp(1rem, 2.5vw, 2rem)'].map((v) => quoted(R.shareOf(v))), [null, null, 'clamp(1rem, 2.5vw, 2rem)']],
    // css-images-4 §3.3, §3.4: a conic sweeps the box's own angles and a repeating gradient is stripes, neither read as a fill, each said by what it is
    ['fill-angular', () => { const r = layer('conic-gradient(rgb(0, 0, 0), rgb(255, 255, 255))'); return [r.fills, r.unread.length, /conic.*unit square/.test(r.unread[0])]; }, [[], 1, true]],
    ['css-repeating-gradient', () => ['linear', 'radial', 'conic'].map((k) => { const r = layer(`repeating-${k}-gradient(rgb(0, 0, 0), rgb(255, 255, 255) 10px)`); return [r.fills, r.unread.length, /repeating/.test(r.unread[0])]; }), Array(3).fill([[], 1, true])],
    // css-backgrounds-3 §2.9: a size of its own is no cover or contain; Figma's CROP places the image by a transform the contract does not keep
    ['fill-image-crop', () => { const r = layer('url("a.png")', { size: '200% 150%', repeat: 'no-repeat' }); return [r.fills, r.unread.map(quoted)]; }, [[], ['200% 150%']]],
    // css-backgrounds-3 §2.4, §2.9: any background layer repeats at its size, a gradient's too; one over the whole box is one fill
    ['fill-pattern', () => ['20px 20px', 'auto', '100% 100%'].map((size) => { const r = layer('linear-gradient(rgb(255, 0, 0), rgb(0, 0, 255))', { size, repeat: 'repeat' }); return [r.fills.map((f) => f.type), r.unread.map(quoted)]; }), [[[], ['20px 20px']], [['GRADIENT_LINEAR'], []], [['GRADIENT_LINEAR'], []]]],
    // The rest are values the contract has no field for: each is said, quoted, and its initial value (the property's definition
    // in the spec named) is not. css-overflow-3 §3.1: scroll and auto give a scrolling box, hidden a clipped one, which is read
    // Figma scrolls one axis with the other cut, or both, so auto beside hidden, or on both axes, is its overflowDirection; `scroll`
    // keeps its bars where nothing overflows, which Figma has no word for: read by the axis and said
    ['css-overflow-scroll', () => [['visible', 'visible'], ['hidden', 'hidden'], ['auto', 'hidden'], ['hidden', 'auto'], ['auto', 'auto'], ['scroll', 'scroll']].map(([x, y]) => [scrollsAs({ overflowX: x, overflowY: y }), gaps({ overflowX: x, overflowY: y })]),
      [[null, []], [null, []], ['HORIZONTAL', []], ['VERTICAL', []], ['BOTH', []], ['BOTH', ['overflow: scroll']]]],
    // css-masking-1 §7.1, §5.1: an image or a shape cuts the box; one the walk took as an arc or a path is not said twice
    ['mask', () => [gaps({ maskImage: 'none', clipPath: 'none' }), gaps({ maskImage: 'linear-gradient(rgb(0, 0, 0), rgba(0, 0, 0, 0))' }), gaps({ clipPath: 'circle(50%)' }), gaps({ clipPath: 'path("M0 0")' }, { shaped: true })], [[], ['mask-image: linear-gradient(rgb(0, 0, 0), rgba(0, 0, 0, 0))'], ['clip-path: circle(50%)'], []]],
    // css-transforms-2 §5, css-transforms-1 §9.1: a factor other than 1 draws the box at another size; -1 is a mirror, which is read, and a turn or a move scales nothing; zoom, https://drafts.csswg.org/css-viewport/#zoom-property
    ['instance-scale', () => [{ scale: '-1 1' }, { transform: 'matrix(0, 1, -1, 0, 5, 5)' }, { scale: '0.5' }, { transform: 'matrix(1.5, 0, 0, 1.5, 0, 0)' }, { zoom: '2' }].map((o) => gaps(o)), [[], [], ['scale: 0.5'], ['transform: matrix(1.5, 0, 0, 1.5, 0, 0)'], ['zoom: 2']]],
    // css-ui-4 §5.1.1: cursor is inherited, so it is the box's own only where its parent's is another
    ['css-cursor', () => { const v = css('css-cursor').cursor; return ownWords ? [ownWords({ cursor: 'auto' }, {}), ownWords({ cursor: v }, {}), ownWords({ cursor: v }, { cursor: v }), gaps({ cursor: v })] : null; }, [{}, { cursor: 'pointer' }, {}, []]],
    // css-writing-modes-4 §3.2: horizontal-tb is the initial value, and it is inherited
    ['css-logical-direction', () => ownWords && [['horizontal-tb'], ['vertical-rl'], ['vertical-rl', 'vertical-rl']].map(([v, u]) => ownWords({ writingMode: v }, { writingMode: u })), [{}, { writingMode: 'vertical-rl' }, {}]],
    // css-transitions-1 §2.2, css-animations-1 §3.2: 0s is no transition, none no animation
    ['css-transition', () => [gaps({ transitionDuration: '0s, 0s', animationName: 'none' }), gaps({ transitionDuration: '0.2s' }), gaps({ animationName: 'spin' })], [[], ['transition-duration: 0.2s'], ['animation-name: spin']]],
    // css-pseudo-4 §4.1: a ::before or ::after is made where its content is not none; one that shows words or paints is drawn, an empty bare one is not
    ['css-pseudo-elements', () => { const at = (o) => gaps({}, { before: { content: '""', ...bare, ...o } }); return [at({ content: 'none' }), at({}), at({ content: '"*"' }), at({ backgroundColor: 'rgb(255, 0, 0)' })]; }, [[], [], ['::before'], ['::before']]],
    // css-position-3 §2: sticky is in the flow until it is scrolled past, neither placed nor static
    ['css-sticky', () => ['static', 'relative', 'absolute', css('css-sticky').position].map((v) => gaps({ position: v })), [[], [], [], ['position: sticky']]],
    // css-anchor-position-1 §2.4: a dashed name is the box it is placed from
    ['css-anchor', () => [undefined, 'auto', '--trigger'].map((v) => gaps({ positionAnchor: v })), [[], [], ['position-anchor: --trigger']]],
    // css-backgrounds-3 §3.2, §3.1: a style and a colour are each side's own; one of no width draws neither
    ['css-border-style', () => ['solid', 'dashed', css('css-border-style')['border-style'], 'dotted'].map((v) => gaps(edges(v))), [[], [], ['border-style: double'], ['border-style: dotted']]],
    ['css-per-side-color', () => [gaps(edges('solid')), gaps({ ...edges('solid'), borderTopColor: 'rgb(255, 0, 0)' }), gaps({ ...edges('solid'), borderTopColor: 'rgb(255, 0, 0)', borderTopWidth: '0px' })], [[], ['border-color: rgb(255, 0, 0), rgb(0, 0, 0), rgb(0, 0, 0), rgb(0, 0, 0)'], []]],
    // css-borders-4 §3.7: round is the initial corner, the one border-radius alone draws
    ['css-corner-shape-other', () => ['round', 'superellipse(1)', css('css-corner-shape-other')['corner-shape']].map((v) => gaps({ cornerTopLeftShape: v, cornerTopRightShape: v, cornerBottomRightShape: v, cornerBottomLeftShape: v })), [[], [], ['corner-shape: bevel']]],
    // compositing-1 §3.4.3: each background layer's own blend, normal the initial
    ['fill-blend', () => ['normal, normal', 'multiply'].map((v) => gaps({ backgroundBlendMode: v })), [[], ['background-blend-mode: multiply']]],
    // (a text's own places its words, alignedOf's to read)
    // css-align-3 §5.1: the lines or tracks spread across a wrapped flex, a grid or a block container; css-grid-1 §7.6, §7.7, §7.3: the tracks and places a grid makes itself
    ['align-content', () => [gaps({ display: 'flex', flexWrap: 'wrap', alignContent: 'normal' }), gaps({ display: 'flex', flexWrap: 'wrap', alignContent: 'space-between' }), gaps({ display: 'flex', flexWrap: 'nowrap', alignContent: 'space-between' }), gaps({ display: 'block', alignContent: 'center' }), gaps({ display: 'block', alignContent: 'center' }, { text: true })], [[], ['align-content: space-between'], [], ['align-content: center'], []]],
    ['grid-auto-tracks', () => ['auto', '40px'].map((v) => gaps({ display: 'grid', gridAutoRows: v })), [[], ['grid-auto-rows: 40px']]],
    ['grid-auto-flow', () => ['row', 'column'].map((v) => gaps({ display: 'grid', gridAutoFlow: v })), [[], ['grid-auto-flow: column']]],
    ['css-grid-areas', () => ['none', '"a b"'].map((v) => gaps({ display: 'grid', gridTemplateAreas: v })), [[], ['grid-template-areas: "a b"']]],
    // css-sizing-4 §4.1: auto is the box's own ratio, a number the one it keeps
    ['aspect-ratio', () => ['auto', '16 / 9'].map((v) => gaps({ aspectRatio: v })), [[], ['aspect-ratio: 16 / 9']]],
    ['leading-trim', () => ['none', css('leading-trim')['text-box'].split(' ')[0]].map((v) => faced({ textBoxTrim: v })), [[{}, []], [{}, ['text-box-trim: trim-both']]]],
    // filter-effects-1 §6: drop-shadow() takes a standard deviation, half a shadow's blur, and no spread; blur() one, half Figma's radius; the first is drawn first, Figma's list bottom up
    ['shadow-on-vector', () => { const f = filterRead('drop-shadow(rgb(255, 0, 0) 1px 2px 3px) drop-shadow(rgb(0, 0, 0) 0px 4px 0px) blur(5px)'); return [f.shadows, f.blur, f.rest, f.unread]; },
      [[{ inset: false, x: 1, y: 2, blur: 6, spread: 0, color: 'rgb(255, 0, 0)' }, { inset: false, x: 0, y: 4, blur: 0, spread: 0, color: 'rgb(0, 0, 0)' }], 10, null, []]],
    // the other functions are kept word for word, in their order; none, nothing; a drop shadow after another function is drawn of what it made
    ['css-filter-misc', () => ['none', 'brightness(1.2) hue-rotate(90deg)', 'blur(2px) saturate(1.5)', 'grayscale(1) drop-shadow(rgb(0, 0, 0) 0px 1px 1px)'].map((v) => { const f = filterRead(v); return [f.rest, f.blur, f.shadows.length, f.unread.map(quoted)]; }),
      [[null, null, 0, []], ['brightness(1.2) hue-rotate(90deg)', null, 0, []], ['saturate(1.5)', 4, 0, ['blur(2px) saturate(1.5)']], ['grayscale(1)', null, 1, ['grayscale(1) drop-shadow(rgb(0, 0, 0) 0px 1px 1px)']]]],
  ];
  // css-backgrounds-3 §2.6: a layer the size of its box or placed by its size's own rule has no place to say; another place moves it
  ok('a background placed off its start is said, never dropped', JSON.stringify([['0% 0%', 'auto'], ['50% 50%', 'cover'], ['10px 5px', '100% 100%'], ['0% 0%', 'cover'], ['0% 0%', 'contain'], ['10px 5px', '20px 20px']].map(([backgroundPosition, backgroundSize]) => gaps({ backgroundImage: 'url("a.png")', backgroundPosition, backgroundSize }))) === JSON.stringify([[], [], [], ['background-position: 0% 0%'], ['background-position: 0% 0%'], ['background-position: 10px 5px']])
    && gaps({ backgroundImage: 'linear-gradient(rgb(0, 0, 0), rgb(255, 255, 255)), url("a,(b.png")', backgroundPosition: '0% 0%, 50% 50%', backgroundSize: 'cover' }).length === 0
    && gaps({ backgroundImage: 'none', backgroundPosition: '10px 5px' }).length === 0);
  // css-transforms-1 §8, css-transforms-2 §3, §5: what the walk reads is a turn in the plane or a mirror along an axis; any other transform draws the box as no field says
  { const said = (list) => JSON.stringify(list.map((o) => gaps(o).map((x) => x.split(':')[0]))), T = (v) => ({ transform: v });
    ok('a transform out of the plane is said, whole matrix, single turn or the depth it is seen from', said([T('matrix3d(1, 0, 0, 0, 0, 0.7, 0.7, 0, 0, -0.7, 0.7, 0, 0, 0, 0, 1)'), { rotate: 'x 45deg' }, { rotate: '1 1 0 45deg' }, { perspective: '400px' }]) === '[["transform"],["rotate"],["rotate"],["perspective"]]');
    ok('…and one in the plane the walk takes as no turn or mirror: a slant of unit sides, a mirror turned', said([T('matrix(1, 0, 0.6, 0.8, 0, 0)'), T('matrix(0, 1, 1, 0, 0, 0)')]) === '[["transform"],["transform"]]');
    ok('…a turn, a move or a mirror it reads is not', said([T('none'), T('matrix(0.866025, 0.5, -0.5, 0.866025, 3, 0)'), T('matrix(-1, 0, 0, 1, 4, 4)'), T('matrix(-1, 0, 0, -1, 0, 0)'), { rotate: '45deg' }, { rotate: 'none' }, { perspective: 'none' }]) === '[[],[],[],[],[],[],[]]'); }
  // css-backgrounds-3 §2.5, §2.7, §2.8: where an image is held and the box it is placed in change nothing without one; the clip cuts a colour too
  { const image = { backgroundImage: 'url("a.png")' }, said = (o, more) => gaps(o, more);
    ok('how a background is held, placed and cut is said where one is drawn, but words filled by it and a glyph\'s own drawing', JSON.stringify([said({ ...image, backgroundAttachment: 'fixed' }), said({ ...image, backgroundOrigin: 'content-box', backgroundClip: 'padding-box' }), said({ backgroundColor: 'rgb(255, 0, 0)', backgroundClip: 'content-box', backgroundAttachment: 'fixed' }),
      said({ ...image, backgroundAttachment: 'scroll, scroll', backgroundOrigin: 'padding-box', backgroundClip: 'border-box' }), said({ backgroundImage: 'none', backgroundColor: 'rgba(0, 0, 0, 0)', backgroundAttachment: 'fixed', backgroundClip: 'content-box' }), said({ ...image, backgroundClip: 'text' }, { text: true }), said({ ...image, backgroundClip: 'content-box', backgroundOrigin: 'content-box' }, { shaped: true })])
      === JSON.stringify([['background-attachment: fixed'], ['background-clip: padding-box', 'background-origin: content-box'], ['background-clip: content-box'], [], [], [], []])); }
  // css-fonts-4 §6, css-text-4 §10.1: every longhand of the font is said but those read, by CSS's own list of them, and the words no case row holds
  { const said = (o) => faced({ textDecorationLine: 'none', ...o })[1];
    ok('a font property no reader takes is said: figures, kerning, a narrower face', JSON.stringify([{ fontVariantNumeric: 'tabular-nums' }, { fontKerning: 'none' }, { fontVariantLigatures: 'none' }, { fontStretch: '75%' }].map(said)) === JSON.stringify([['font-variant-numeric: tabular-nums'], ['font-kerning: none'], ['font-variant-ligatures: none'], ['font-stretch: 75%']]));
    ok('…and the space between words, emphasis marks and a case the contract has no word for', JSON.stringify([{ wordSpacing: '4px' }, { textEmphasisStyle: 'dot' }, { fontVariantCaps: 'petite-caps' }, { textTransform: 'full-width' }].map(said)) === JSON.stringify([['word-spacing: 4px'], ['text-emphasis-style: dot'], ['font-variant-caps: petite-caps'], ['text-transform: full-width']]));
    ok('…one at its initial value, or read, is not', JSON.stringify([{ wordSpacing: '0px', fontStretch: '100%', fontKerning: 'auto', fontVariantNumeric: 'normal', fontVariant: 'small-caps', fontVariantCaps: 'small-caps' }, { fontSize: '20px', fontWeight: '700', fontStyle: 'italic', textTransform: 'uppercase' }].map(said)) === '[[],[]]'); }
  // a conic over a square box is the angular fill css.mjs writes it from: each text is that writer's (rules.mjs conicOf, over 40 x 40), each paint what it was given
  { const paint = (css, box = { w: 40, h: 40 }) => { const r = R.fillsFromCss('transparent', css, box); return r.unread.length ? null : r.fills[0]; }, stops = (...a) => a.map(([position, color]) => ({ position, color }));
    const near = (p, transform, want) => p && p.type === 'GRADIENT_ANGULAR' && p.transform.flat().every((v, i) => Math.abs(v - transform.flat()[i]) < 2e-6) && JSON.stringify(p.stops) === JSON.stringify(want);
    const wrote = [['conic-gradient(from 90deg at 50% 50%, #ff0000 0%, #0000ff 100%)', [[1, 0, 0], [0, 1, 0]], stops([0, '#ff0000'], [1, '#0000ff'])],
      ['conic-gradient(from 180deg at 50% 50%, #800080 0deg, #ff0000 25%, #0000ff 75%, #800080 360deg)', [[0, 1, 0], [-1, 0, 1]], stops([0.25, '#ff0000'], [0.75, '#0000ff'])],
      ['conic-gradient(from 120deg at 41.9615% 47.3205%, #ff0000 0%, #00ff00 33.33%, #0000ff 90%, #ff0000 360deg)', [[0.866025, 0.5, -0.1], [-0.5, 0.866025, 0.3]], stops([0, '#ff0000'], [0.3333, '#00ff00'], [0.9, '#0000ff'])]];
    // covers from-code: fill-angular
    ok('a conic reads back as the angular fill it was written from', wrote.every(([css, transform, want]) => near(paint(css), transform, want)), JSON.stringify(wrote.map(([css]) => paint(css))));
    ok('…as the page computes it too, its colours rgb()', near(paint('conic-gradient(from 180deg at 50% 50%, rgb(128, 0, 128) 0deg, rgb(255, 0, 0) 25%, rgb(0, 0, 255) 75%, rgb(128, 0, 128) 360deg)'), [[0, 1, 0], [-1, 0, 1]], stops([0.25, 'rgb(255, 0, 0)'], [0.75, 'rgb(0, 0, 255)'])));
    // css-images-4 §3.5.3: past its end stops a gradient holds their colour, where Figma's blends round the seam (figma-fact:angular-gradient-sweep)
    ok('…a conic with no seam of that blend holds its end colours, its own stops kept', near(paint('conic-gradient(rgb(255, 0, 0) 25%, rgb(0, 0, 255) 75%)'), [[0, -1, 1], [1, 0, 0]], stops([0, 'rgb(255, 0, 0)'], [0.25, 'rgb(255, 0, 0)'], [0.75, 'rgb(0, 0, 255)'], [1, 'rgb(0, 0, 255)']))
      && near(paint('conic-gradient(rgb(0, 255, 0) 0deg, rgb(255, 0, 0) 90deg, rgb(0, 255, 0) 360deg)'), [[0, -1, 1], [1, 0, 0]], stops([0, 'rgb(0, 255, 0)'], [0.25, 'rgb(255, 0, 0)'], [1, 'rgb(0, 255, 0)'])), JSON.stringify(paint('conic-gradient(rgb(255, 0, 0) 25%, rgb(0, 0, 255) 75%)')));
    ok('…and one over a box not square, or placed by a length, is said', paint(wrote[0][0], { w: 80, h: 40 }) === null && paint('conic-gradient(at 10px 50%, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)') === null); }
  // css-values-4 §10.2: min(), max() and clamp() of lengths are a length; with a percentage, a share of the parent within bounds, no fill
  { const size = (v) => R.sizeFromCss('width', { width: v }, { display: 'block' });
    // covers from-code: css-fluid-type
    ok('a size in min(), max() or clamp() is never read as fill', ['clamp(100px, 20rem, 400px)', 'min(100px, 20rem)', 'max(1rem, 24px)'].every((v) => JSON.stringify(size(v)) === JSON.stringify({ value: v }))
      && ['clamp(100px, 50%, 400px)', 'min(100%, 400px)'].every((v) => size(v).value === v && quoted(size(v).lossy) === v), JSON.stringify(['clamp(100px, 20rem, 400px)', 'min(100%, 400px)'].map(size)));
    ok('…a percentage alone, and a calc() with one, read as before', size('100%').value === 'fill' && !size('100%').lossy, JSON.stringify([size('100%'), size('calc(100% - 8px)')])); }
  // rings inside the box of the stroke's own width, next under it, are strokes too: box-shadow lists the top first, the contract the bottom
  { const { ringStrokes, entryInk, blurLayers } = await import('./from-code-looks.mjs'), { cssShadows } = await import('../parity/external.mjs');
    const under = (css, at) => { const r = ringStrokes && ringStrokes(cssShadows(css).map((l, i) => ({ ...l, at: at[i] })), 2); return r && [r.strokes.map((l) => l.color), r.rest.map((l) => l.color)]; };
    const A = 'rgba(1, 1, 1, 0.5) 0px 0px 0px 2px inset', B = 'rgb(2, 2, 2) 0px 0px 0px 2px inset', other = 'rgb(3, 3, 3) 0px 0px 0px 4px inset', drop = 'rgb(4, 4, 4) 0px 0px 0px 2px';
    // covers from-code: stroke-multiple
    ok('several rings of one width inside a box are its strokes, bottom first', JSON.stringify(under(`${A}, ${B}, ${drop}`, [1, 2, 3])) === JSON.stringify([['rgb(2, 2, 2)', 'rgba(1, 1, 1, 0.5)'], ['rgb(4, 4, 4)']]), JSON.stringify(under(`${A}, ${B}, ${drop}`, [1, 2, 3])));
    ok('…one of another width, outside it, or under an effect stays an effect', JSON.stringify([under(other, [1]), under(drop, [1]), under(`${drop}, ${A}`, [1, 2]), under(A, [2])]) === JSON.stringify([[[], ['rgb(3, 3, 3)']], [[], ['rgb(4, 4, 4)']], [[], ['rgb(4, 4, 4)', 'rgba(1, 1, 1, 0.5)']], [[], ['rgba(1, 1, 1, 0.5)']]]), JSON.stringify(under(other, [1])));
    // css-backgrounds-3 §2.3: a layer of none counts as one and draws nothing, and names no paint
    // covers from-code: fill-visible
    ok('a background layer of none is no fill, and beside another it is said, never a paint switched off', JSON.stringify([R.fillsFromCss('rgb(1, 2, 3)', 'none'), R.fillsFromCss('rgb(1, 2, 3)', 'none, url("a")', {}, undefined, { size: 'cover, cover', repeat: 'no-repeat' })].map((r) => [r.fills, r.unread.length, 'hiddenFills' in r])) === JSON.stringify([[['rgb(1, 2, 3)'], 0, false], [['rgb(1, 2, 3)', 'IMAGE:FILL'], 1, false]]));
    // css-masking-1 §7.1: a mask over a blurred box fades it, and states no blur that grows: read as the even blur it is, the mask said
    ok('a blur under a mask is read as the even blur it is, never as one that grows, and the mask is said', JSON.stringify([blurLayers('none', 'blur(8px)'), gaps({ maskImage: 'linear-gradient(rgb(0, 0, 0), rgba(0, 0, 0, 0))' })]) === JSON.stringify([[{ type: 'BACKGROUND_BLUR', blur: 16 }], ['mask-image: linear-gradient(rgb(0, 0, 0), rgba(0, 0, 0, 0))']]));
    // filter-effects-1 §6: contrast() and saturate() are factors, and no source gives Figma's -1 to 1 for one: kept as written
    // covers from-code: image-filters
    ok('an image\'s contrast and saturation are kept word for word, never turned into a paint\'s own filters', filterRead('contrast(1.2) saturate(0.5)').rest === 'contrast(1.2) saturate(0.5)' && JSON.stringify(layer('url("a.png")', { size: 'cover' })) === '{"fills":["IMAGE:FILL"],"unread":[]}');
    // css-lists-3 §3.1, §3.3: outside, the initial, puts a list item's marker outside its box, so its words hang; inside, or with no marker, they do not
    const item = (o) => text({ display: 'list-item', listStyleType: 'disc', listStyleImage: 'none', listStylePosition: 'outside', ...o }).hangingList;
    // covers from-code: hanging-list
    ok('a list item whose marker is outside its box is a hanging list', JSON.stringify([item({}), item({ listStylePosition: 'inside' }), item({ listStyleType: 'none' }), item({ listStyleType: 'none', listStyleImage: 'url("dot.png")' }), item({ display: 'block' })]) === '[true,null,null,true,null]', JSON.stringify(item({})));
    // css-pseudo-4 §4.2, §3.2: ::placeholder is the entry's words while it is empty, their colour its own; ::selection is drawn only on words selected
    const page = (n, p) => ({ color: p === '::placeholder' ? 'rgb(9, 9, 9)' : 'rgb(0, 0, 0)' });
    const { emptyRuleSource, EMPTY_FORMS } = await import('./from-code-places.mjs');
    class CSSStyleRule { constructor(selectorText) { Object.assign(this, { selectorText, style: [], cssRules: [] }); } }
    const root = { matches: (q) => q === '.field', querySelector: always(null) };
    const document = { styleSheets: [{ cssRules: ['.field::selection', '.other::selection', '.field::placeholder'].map((x) => new CSSStyleRule(x)) }], querySelector: () => root };
    const said = new Function('document', `return ${emptyRuleSource()}`)(document)(null, EMPTY_FORMS, {}, '.field').said;
    // covers from-code: css-placeholder
    ok('an empty entry\'s ink is its placeholder\'s, and a ::selection rule on the component is said', !!entryInk && entryInk({}, page) === 'rgb(9, 9, 9)' && said.length === 1 && /^\.field::selection: /.test(said[0]), JSON.stringify(said)); }
  // compositing-1 §3.2: isolate makes a group, Figma's NORMAL; the toolkit's own sheet writes it for stacking too, and beside mix-blend-mode where it is a blend
  ok('isolation reads as a normal blend only where the sheet states it, never the stacking the toolkit writes', JSON.stringify([isolatedBlend('auto', null, false), isolatedBlend('isolate', null, false), isolatedBlend('isolate', null, true), isolatedBlend('isolate', 'normal', true)]) === JSON.stringify([null, 'normal', null, 'normal']));
  // (what the toolkit's own sheet says of itself, on the element's own rules and never one above it: css-variables-1 §2, a custom property inherits)
  { const { readPaint } = await import('./from-code-paint.mjs'), none = gives(null);
    const read = async (self, own, written = {}, more = {}, drew = null, notes = []) => { const anatomy = {}, at = (o) => async (tab, sel, p) => o[p] ?? null;
      await readPaint({ raw: [{ id: 'box', kind: 'container', parent: 'root', order: 0, width: 40, height: 24, ...more }], authoredOwn: at(own), authoredValue: at({ ...own, ...written }), authoredWidth: none, authoredVars: gives([]), layerVars: gives([]), authoredStated: none, authoredSide: none, authoredSelector: none, authoredCurrentColor: none, authoredPaintKeyword: none, call: async () => drew, cssShadows: new Map(), shadowKey: String, official: new Map(),
        self, name: 'x', settings: {}, figmaContract: null, table: [], props: {}, joinedProps: {}, mainOf: always(null), sizeBoxes: (id, own) => [[own, false]], C: { remPx: 16 }, L: { tab: null, tokens: {} }, notes, ties: [], A: { add() {}, take() {} }, declared: new Set(), layered: new Set(), ownIcon: new Set(), boxKept: new Set(), boxGone: new Set(), inherited: {}, args: {}, focused: false, drawnHere: saysNothing, styles: new Map(), styledAt, layoutAt: always(null), ruledAt: gives([]), flowAt: always(null), viaVar: new Set(), boxMark: new Set(), svgWrap: new Set(), mark: new Set(), pulledBy: {}, insetBy: {},
        shown: { box: ['block', 'block'] }, anatomy, drawn: {}, ring: {}, heldAt: [], tok: async (kind, v) => v, tokenNames: {}, partsRead: new Map() });
      return anatomy.box || {}; };
    const { authoredOwn: own } = await import('../parity/external.mjs'), rule = (value) => [{ selector: '.a', cssProperties: [{ name: '--figma-scale', value }] }], asked = (...levels) => (own ? own(null, 'q', '--figma-scale', new Map([['q', levels]])) : undefined);
    ok('a custom property is asked of the element\'s own rules: one a box above sets is not its own', JSON.stringify([await asked(rule('0.75'), rule('2')), await asked([], rule('2')), await asked(rule('unset'), rule('2'))]) === '["0.75",null,"unset"]');
    const iso = { isolation: 'isolate' }, stacks = { '--figma-stacks': 'true' }, legs = async (...a) => [(await read(true, ...a)).blend ?? null, (await read(false, ...a)).blend ?? null];
    const got = [await legs(stacks, {}, iso), await legs({}, {}, iso), await legs({}, stacks, iso), await legs(stacks, { 'mix-blend-mode': 'normal' }, iso)];
    ok('an isolation the sheet marks as its own stacking is no blend in any leg; one unmarked, or marked only on a box above, is normal, and so is one beside a stated normal', JSON.stringify(got) === '[[null,null],["normal","normal"],["normal","normal"],["normal","normal"]]', JSON.stringify(got));
    const it = { kind: 'instance', component: 'Held' }, scale = async (own, above = {}, more = it, ...a) => [(await read(true, own, above, more, ...a)).scaleFactor ?? null, (await read(false, own, above, more, ...a)).scaleFactor ?? null];
    const s = [await scale({ '--figma-scale': '0.75' }), await scale({ '--figma-scale': '1.3333333730697632' }), await scale({}, { '--figma-scale': '0.75' }), await scale({ '--figma-scale': 'unset' }), await scale({})];
    ok('an instance\'s scale reads back exactly as its own rule carries it, and nothing where it is unset, unsaid or a box above\'s', JSON.stringify(s) === '[[0.75,0.75],[1.3333333730697632,1.3333333730697632],[null,null],[null,null],[null,null]]', JSON.stringify(s));
    const saidOf = async (own, more, drew) => { const notes = []; const got = (await read(false, own, {}, more, drew, notes)).scaleFactor ?? null; return [got, notes.filter((n) => n.includes('--figma-scale'))]; };
    const m = { '--figma-scale': '0.75' }, told = [await saidOf(m, it), await saidOf({}, it)];
    ok('a scale read back is said not drawn: the code draws what the instance holds unscaled', told[0][0] === 0.75 && told[0][1].length === 1 && /drawn unscaled/.test(told[0][1][0]) && !told[1][1].length, JSON.stringify(told));
    const box = await saidOf(m, {}), icon = await saidOf(m, { kind: 'graphic', asset: 'Icon/plus' }), open = await saidOf(m, { foreign: 'Held' });
    ok('a scale marked on an element that is no placed component is not read, and is said; an icon the code names keeps it with nothing said, a drawing its box scales; one drawn open keeps it, said', box[0] === null && /not read/.test(box[1][0]) && icon[0] === 0.75 && !icon[1].length && open[0] === 0.75 && /drawn unscaled/.test(open[1][0]), JSON.stringify([box, icon, open]));
    const hook = { '--figma-scale': 'var(--x-wrap__it__--figma-scale, 0.75)' }, hooked = [await saidOf(hook, it, ' 0.5'), await saidOf(hook, it, '')];
    ok('a scale written through a hook reads as the value drawn there: the placing component\'s, or none where it takes it away', hooked[0][0] === 0.5 && hooked[1][0] === null && !hooked[1][1].length, JSON.stringify(hooked)); }
  // a text's parts: colours alone stay colorRanges; parts that differ in more are styledTextSegments, equal neighbours one, never both
  { const r = (start, end, color, more) => ({ start, end, color, fields: { typography: 'Body/M', ...more } });
    ok('a text whose parts differ in colour alone keeps colorRanges', JSON.stringify(textParts([r(0, 3, 'a'), r(3, 5, 'a'), r(5, 9, 'b')])) === '{"colorRanges":[{"start":0,"end":5,"color":"a"},{"start":5,"end":9,"color":"b"}]}', JSON.stringify(textParts([r(0, 3, 'a'), r(3, 5, 'a'), r(5, 9, 'b')])));
    ok('…parts that differ in style are its segments, their colour said only where it differs too', JSON.stringify(textParts([r(0, 3, 'a'), r(3, 5, 'a', { typography: 'Body/M strong' }), r(5, 9, 'a', { typography: 'Body/M strong' })])) === '{"styledTextSegments":[{"start":0,"end":3,"typography":"Body/M"},{"start":3,"end":9,"typography":"Body/M strong"}]}'
      && JSON.stringify(textParts([r(0, 3, 'a'), r(3, 5, 'b', { textCase: 'uppercase' })])) === '{"styledTextSegments":[{"start":0,"end":3,"typography":"Body/M","color":"a"},{"start":3,"end":5,"typography":"Body/M","textCase":"uppercase","color":"b"}]}');
    const shares = (whole, ...own) => sharedOnce({ letterSpacing: whole, styledTextSegments: own.map((letterSpacing, i) => ({ start: i, end: i + 1, typography: `T${i}`, ...(letterSpacing !== undefined && { letterSpacing }) })) }).styledTextSegments.map((s) => s.letterSpacing ?? null);
    ok('…what every part holds as the text does is the text\'s, said once; a part apart, or a text apart, keeps each part\'s own', JSON.stringify([shares('2%', '2%', '2%'), shares('2%', '2%', 1), shares(undefined, 1, 1), shares(1, 1, 1), shares('2%', '2%', undefined)]) === '[[null,null],["2%",1],[1,1],[null,null],["2%",null]]');
    ok('…and parts all alike are no parts', JSON.stringify(textParts([r(0, 3, 'a'), r(3, 5, 'a')])) === '{}'); }
  // cssom-1, CSSStyleSheet.cssRules: another origin's sheet gives its rules to no script, so what they say of the component is unknown: said once, never per box
  { const { emptyRuleSource, EMPTY_FORMS } = await import('./from-code-places.mjs');
    const shut = { href: 'https://other.test/a.css', get cssRules() { throw new Error('SecurityError'); } }, box = { children: [] };
    const document = { styleSheets: [shut, { href: null, cssRules: [] }], documentElement: box, querySelector: () => box };
    const read = (n) => new Function('document', 'getComputedStyle', `return ${emptyRuleSource()}`)(document, () => ({ fontSize: '16px' }))(n, EMPTY_FORMS, {}, '.card').said;
    ok('a stylesheet the page may not read is said, once and not again for each box', JSON.stringify([read(null), read(box)]) === '[["https://other.test/a.css: a stylesheet not readable here, its rules not read"],[]]', JSON.stringify([read(null), read(box)])); }
  // css-conditional-5 §4: a container query's rules hold at some sizes of a container, which one reading at one size does not see; said where they name the component, never where they name another's
  { const { emptyRuleSource, EMPTY_FORMS } = await import('./from-code-places.mjs');
    class CSSContainerRule { constructor(conditionText, cssRules) { Object.assign(this, { conditionText, cssRules }); } }
    class CSSStyleRule { constructor(selectorText) { Object.assign(this, { selectorText, style: [], cssRules: [] }); } }
    const root = { matches: (q) => q === '.card', querySelector: (q) => (q === '.card .title' ? {} : null) };
    const document = { styleSheets: [{ cssRules: [new CSSContainerRule('(min-width: 400px)', [new CSSStyleRule('.card .title')]), new CSSContainerRule('(min-width: 500px)', [new CSSStyleRule('.other')])] }], querySelector: () => root };
    const said = new Function('document', `return ${emptyRuleSource()}`)(document)(null, EMPTY_FORMS, {}, '.card').said;
    // covers from-code: css-container-query
    ok('a container query that styles the component is said, one that styles another is not', said.length === 1 && /^@container \(min-width: 400px\)/.test(said[0]), JSON.stringify(said)); }
  for (const [id, read, want] of rows) {
    const got = JSON.stringify(read()), again = JSON.stringify(read());
    // covers from-code: shadow-on-vector css-filter-misc auto-layout-frame layout-none main-align-space-evenly main-align-space-around wrap negative-gap text-autoresize-truncate max-lines radius-uniform decoration-strikethrough fill-opacity color-space blend-pass-through blend-plus-lighter blend-plus-darker css-elliptical-radius css-relative-units css-intrinsic-keywords css-direction-reverse fill-image-tile decoration-style decoration-offset decoration-thickness decoration-color css-decoration-double-dashed paragraph-indent wrap-balance wrap-pretty opentype css-font-variation leading-trim css-fluid-type css-overflow-scroll mask instance-scale css-cursor css-transition css-pseudo-elements css-sticky css-anchor css-border-style css-per-side-color css-corner-shape-other fill-blend align-content grid-auto-tracks grid-auto-flow css-grid-areas aspect-ratio fill-angular css-repeating-gradient fill-image-crop fill-pattern
    ok(`${id}: ${JSON.stringify(caps.get(id).css)} reads as the contract says ${JSON.stringify(caps.get(id).figma)}`, got === JSON.stringify(want) && again === got, `${got}, not ${JSON.stringify(want)}`);
  }
  // a value written var(--x) reads back as the token the token file declares under that CSS name, its own or the one its codeSyntax gives
  { const L = { ...await import('./from-code-looks.mjs'), ...await import('./from-code-marks.mjs'), ...await import('./from-code-type.mjs') };
    const T = L.tokenTable({ collections: { Type: { modes: ['Base'], values: { Base: { 'Family/Body': 'Inter', 'Size/300': 16, 'Leading/300': 24, 'Weight/Strong': 400, 'Tracking/Wide': 0.5, 'Indent/One': 20 } } },
      Depth: { modes: ['Base'], values: { Base: { 'Offset/Low': 2, 'Blur/Low': 8, 'Ink/Shade': '#000000', 'Space/Card': 8 } }, codeSyntax: { 'Space/Card': { WEB: 'var(--card-gap)' }, 'Offset/Low': { ANDROID: 'offsetLow' } } } } }, 'Base');
    // covers from-code: var-code-syntax
    ok('a token is named by the property its codeSyntax gives for the web, one with none by its own, and never by another platform\'s or at another value',
      JSON.stringify([L.namedBy('space', 8, T, ['--card-gap']), L.namedBy('space', 8, T, ['--space-card']), L.namedBy('space', 9, T, ['--card-gap']), L.namedBy('space', 2, T, ['offsetLow'])]) === JSON.stringify(['Space/Card', 'Space/Card', null, null]), JSON.stringify(T.at(-1)));
    const read = (o, vars) => { const t = textTypeOf(...typed(o)), f = typedText(t).fields; return L.typeBound ? L.typeBound(t, f, vars, T) : { fields: f, unsaid: [] }; };
    const plain = 'literal 16/24 regular Inter';
    { const { isDeepStrictEqual } = await import('node:util'), wide = { fontVariationSettings: '"wdth" 80' }, t = textTypeOf(...typed(wide)), styled = typedText(t, { styles: [{ name: 'Body', size: 16, lineHeight: 1.5, weight: 'Regular', family: 'Inter' }] });
      ok('a text\'s font axes stay beside a field its code binds; beside a style, whose name says none, they are said', isDeepStrictEqual(read(wide, { 'font-size': ['--size-300'] }).fields.typography, { fontFamily: 'Inter', fontWeight: 400, fontSize: 'Size/300', lineHeight: 24, variationSettings: { wdth: 80 } }) && styled.pick.token === 'Body' && /`font-variation-settings: "wdth" 80`/.test(String(styled.unsaid)), JSON.stringify([read(wide, { 'font-size': ['--size-300'] }), styled])); }
    // (and where readPaint tells the style: by the properties the code names, by the values drawn, or on one part of a text)
    { const { readPaint } = await import('./from-code-paint.mjs'), { textStyleFields } = await import('../tokens/build-tokens.mjs'), type = () => textTypeOf(...typed({ fontVariationSettings: '"GRAD" 80' })), none = gives(null), notes = [], elements = {};
      const box = (id, more) => ({ id, kind: 'text', parent: 'root', order: 0, content: 'Words', width: 40, height: 24, ...more }), named = Object.fromEntries(textStyleFields('body'));
      await readPaint({ raw: [box('named', { type: type() }), box('drawn', { type: type() }), box('parts', { colorRanges: [{ start: 0, end: 2, run: 0, color: '#000000', type: type() }, { start: 2, end: 5, run: 1, color: '#ff0000', type: type() }] })],
        authoredWidth: async (tab, sel, p) => (/"named"/.test(sel) ? named[p] : /"drawn"/.test(sel) && p === 'font-size' ? 'var(--other)' : null), authoredVars: gives([]), layerVars: gives([]), authoredValue: none, authoredOwn: none, authoredStated: none, authoredSide: none, authoredSelector: none, authoredCurrentColor: none, authoredPaintKeyword: none, call: none, cssShadows: new Map(), shadowKey: String, official: new Map(),
        self: false, name: 'x', settings: {}, figmaContract: null, table: T, props: {}, joinedProps: {}, mainOf: always(null), sizeBoxes: (id, own) => [[own, false]], C: { remPx: 16 }, L: { tab: null, tokens: { textStyles: [{ name: 'Body', size: 16, lineHeight: 1.5, weight: 'Regular', family: 'Inter' }] } }, notes, ties: [], A: { add() {}, take() {} }, declared: new Set(), layered: new Set(), ownIcon: new Set(), boxKept: new Set(), boxGone: new Set(), inherited: {}, args: {}, focused: false, drawnHere: saysNothing, styles: new Map(), styledAt, layoutAt: always(null), ruledAt: gives([]), flowAt: always(null), viaVar: new Set(), boxMark: new Set(), svgWrap: new Set(), mark: new Set(), pulledBy: {}, insetBy: {},
        shown: { named: ['block', 'block'], drawn: ['block', 'block'], parts: ['block', 'block'] }, anatomy: elements, drawn: {}, ring: {}, heldAt: [], tok: async (kind, v) => v, tokenNames: {}, partsRead: new Map() });
      const said = ['named', 'drawn', 'parts'].map((id) => notes.filter((w) => w.startsWith(`${id}: \`font-variation-settings: "GRAD" 80\``)).length);
      ok('a font axis beside a text style is said once, by name and value, whether the code names the style, draws it, or draws it on one part of the text', said.join() === '1,1,1' && ['named', 'drawn'].every((id) => (elements[id] || {}).typography === 'Body'), JSON.stringify([said, notes, elements])); }
    // covers from-code: var-string
    ok('a family written var() reads back as its string token, the rest of the type beside it as values; one of another family, or written raw, stays the string',
      JSON.stringify([read({}, { 'font-family': ['--family-body'] }).fields.typography, read({ fontFamily: 'Georgia' }, { 'font-family': ['--family-body'] }).fields.typography, read({}, {}).fields.typography])
        === JSON.stringify([{ fontFamily: { token: 'Family/Body' }, fontWeight: 400, fontSize: 16, lineHeight: 24 }, 'literal 16/24 regular Georgia', plain]));
    const all = read({ letterSpacing: '0.5px', textIndent: '20px' }, { 'font-size': ['--size-300'], 'line-height': ['--leading-300'], 'font-weight': ['--weight-strong'], 'letter-spacing': ['--tracking-wide'], 'text-indent': ['--indent-one'] });
    const slant = read({ fontStyle: 'italic' }, { 'font-size': ['--size-300'] }), face = read({}, { 'font-style': ['--family-body'] });
    // covers from-code: bound-text-fields
    ok('each text field written var() keeps its token: size, line height, weight, letter spacing, indent; a style word\'s token, and tokens beside an italic the fields cannot hold, are said',
      JSON.stringify([all.fields, all.unsaid]) === JSON.stringify([{ typography: { fontFamily: 'Inter', fontWeight: 'Weight/Strong', fontSize: 'Size/300', lineHeight: { token: 'Leading/300' } }, letterSpacing: 'Tracking/Wide', paragraphIndent: 'Indent/One' }, []])
      && slant.fields.typography === 'literal 16/24 regular italic Inter' && slant.unsaid.length === 1 && /Size\/300/.test(slant.unsaid[0])
      && face.fields.typography === plain && face.unsaid.length === 1 && /font-style/.test(face.unsaid[0]), JSON.stringify([all, slant, face]));
    // (two collections holding one name, written per collection: each token read says which, as every other field's does)
    { const { tokenProperty: css } = await import('../tokens/names.mjs'), one = (v) => ({ modes: ['m'], values: { m: { 'Size/300': v } } });
      const twice = L.tokenTable({ collections: { Web: one(16), App: one(16) } }, 'm'), names = { kept: new Set(['web\0size.300', 'app\0size.300']) }, v = css('Size/300', 'App', names.kept).css;
      const f = L.typeBound(textTypeOf(...typed({})), {}, { 'font-size': [v] }, twice, names).fields.typography, at = { x: 0, y: 16, blur: 0, spread: 0 }, s = L.shadowLengths(`0 var(${v}) #000`, at, twice, names);
      const held = [['typography', f], ['shadow', s]].map(([k, x]) => (L.heldIn ? L.heldIn(`a.${k}`, x, [v], twice, names) : []));
      ok('a text field and a shadow length bound to a name two collections hold keep the collection their property names, and a value read raw keeps none',
        JSON.stringify(held) === JSON.stringify([[['a.typography', 'Size/300', 'App']], [['a.shadow', 'Size/300', 'App']]]) && L.heldIn('a.shadow', { y: 16 }, [v], twice, names).length === 0
        && JSON.stringify(L.heldOn('a', { typography: f }, held.flat()).collections) === '{"Size/300":"App"}', JSON.stringify([v, f, s, held])); }
    const at = { x: 0, y: 2, blur: 8, spread: 0 }, lengths = (css) => (L.shadowLengths ? L.shadowLengths(css, at, T) : {});
    const drawn = (names) => L.shadowLayers([{ ...at, color: '#000000' }], () => 'Ink/Shade', () => names);
    // covers from-code: bound-effect
    ok('a shadow\'s length written var() keeps its token at its own place, wherever its colour is written; raw ones stay numbers, and a var no token file knows names none of that layer\'s',
      JSON.stringify([lengths('0 var(--offset-low) var(--blur-low) var(--ink-shade)'), lengths('inset var(--ink-shade) 0 var(--offset-low) 8px'), lengths('0 2px 8px #000'), lengths('var(--whose) 0 var(--offset-low) 8px')])
        === JSON.stringify([{ y: 'Offset/Low', blur: 'Blur/Low' }, { y: 'Offset/Low' }, {}, {}])
      && JSON.stringify((await drawn({ y: 'Offset/Low' })).layers) === JSON.stringify([{ type: 'DROP_SHADOW', x: 0, y: 'Offset/Low', blur: 8, spread: 0, color: 'Ink/Shade' }])
      && JSON.stringify((await drawn({})).layers) === JSON.stringify((await L.shadowLayers([{ ...at, color: '#000000' }], () => 'Ink/Shade')).layers)); }
  // a text-shadow and a filter's drop-shadow() written with var() keep their tokens as a box-shadow does, each layer from its own text
  { const L = await import('./from-code-looks.mjs');
    const T = L.tokenTable({ collections: { Depth: { modes: ['Base'], values: { Base: { 'Offset/Low': 2, 'Blur/Low': 8, 'Ink/Shade': '#000000', 'Ink/Night': '#000000' } } } } }, 'Base');
    const low = { inset: false, x: 0, y: 2, blur: 8, spread: 0, color: 'rgb(0, 0, 0)' }, read = (prop, css, list = [low]) => (L.castBound ? L.castBound(prop, css, list, T) : null);
    const y = { y: 'Offset/Low' }, all = { y: 'Offset/Low', blur: 'Blur/Low' };
    // covers from-code: bound-effect
    ok('a text-shadow\'s and a drop-shadow()\'s lengths and colour written var() keep their tokens, each layer from its own text, and raw ones stay numbers',
      JSON.stringify([read('text-shadow', '0 var(--offset-low) var(--blur-low) var(--ink-shade)'), read('text-shadow', '0 2px 8px var(--ink-night), 0 var(--offset-low) 8px var(--ink-shade)', [low, low]), read('filter', 'drop-shadow(0 var(--offset-low) 4px var(--ink-night)) blur(2px)'), read('text-shadow', '0 2px 8px #000')])
        === JSON.stringify([[{ lengths: all, color: 'Ink/Shade' }], [{ lengths: {}, color: 'Ink/Night' }, { lengths: y, color: 'Ink/Shade' }], [{ lengths: y, color: 'Ink/Night' }], [{ lengths: {}, color: null }]]), JSON.stringify([read('text-shadow', '0 var(--offset-low) var(--blur-low) var(--ink-shade)'), read('filter', 'drop-shadow(0 var(--offset-low) 4px var(--ink-night)) blur(2px)')]));
    // (Filter Effects 1: a drop-shadow()'s length is half Figma's radius, so a token written there holds half of it and is no radius' token; half the token is)
    ok('a drop-shadow()\'s blur is a token\'s where half of it is written, never where the token itself is: that one holds half the radius; layers a var() hides leave none named',
      JSON.stringify([read('filter', 'drop-shadow(0 2px calc(var(--blur-low) / 2) #000)'), read('filter', 'drop-shadow(0 2px var(--blur-low) #000)', [{ ...low, blur: 16 }]), read('text-shadow', 'var(--both)', [low, low]), read('filter', null)])
        === JSON.stringify([[{ lengths: { blur: 'Blur/Low' }, color: null }], [{ lengths: {}, color: null }], [{ lengths: {}, color: null }, { lengths: {}, color: null }], [{ lengths: {}, color: null }]]), JSON.stringify([read('filter', 'drop-shadow(0 2px calc(var(--blur-low) / 2) #000)')]));
    ok('a computed length holds its place among a shadow\'s lengths, so the token after it is never read at another',
      JSON.stringify(L.shadowLengths('0 calc(1px + 1px) var(--blur-low) #000', low, T)) === '{"blur":"Blur/Low"}', JSON.stringify(L.shadowLengths('0 calc(1px + 1px) var(--blur-low) #000', low, T)));
    // a paint style's name held by a custom property the part writes: its paints are read, the style's name said
    const styles = [{ name: 'Background/Screen', paints: [] }, { name: 'Ink/Shade', paints: [] }], lost = (field, vars) => (L.styleUnsaid ? L.styleUnsaid(field, vars, styles, T) : null);
    // covers from-code: fill-style stroke-style
    ok('a fill or a border written with the custom property of a paint style says that style as lost; a token\'s property, and one no style is named by, say nothing',
      JSON.stringify([lost('background', ['--background-screen']), lost('border', ['--background-screen']), lost('background', ['--ink-shade', '--other']), lost('background', [])])
        === JSON.stringify([['background written `var(--background-screen)`, the paint style Background/Screen: its paints are read, not the style'], ['border written `var(--background-screen)`, the paint style Background/Screen: its paints are read, not the style'], [], []]), JSON.stringify(lost('background', ['--background-screen'])));
    // css-color-5 §2: a colour mixed with transparent is that colour at the share left; two colours mixed are neither
    const mix = (v) => (L.mixRead ? L.mixRead(v) : null);
    ok('a colour mixed with transparent is that colour at an opacity; two colours mixed are a value, said; anything else is no mix',
      JSON.stringify([mix('color-mix(in srgb, var(--ink-shade) 40%, transparent)'), mix('color-mix(in oklab, #ff0000 50%, #0000ff)'), mix('var(--ink-shade)'), mix(null)]) === JSON.stringify([{ of: 'var(--ink-shade)', opacity: 0.4 }, { mixed: true }, null, null])
      // (css-color-5 §2: with no space named it is mixed in oklab, and Chrome gives one written `in oklab` back so)
      && JSON.stringify([mix('color-mix(var(--ink-shade) 40%, transparent)'), mix('color-mix(rgb(255, 0, 0), rgb(0, 0, 255))')]) === JSON.stringify([{ of: 'var(--ink-shade)', opacity: 0.4 }, { mixed: true }]), JSON.stringify(mix('color-mix(in srgb, var(--ink-shade) 40%, transparent)')));
    const paint = (v, read) => (L.mixedPaint ? L.mixedPaint(v, read, T) : null), at40 = 'color-mix(in srgb, var(--ink-shade) 40%, transparent)';
    // covers from-code: css-color-mix
    ok('a token mixed with transparent reads as that token at its opacity, held to the colour drawn; one drawn another colour, a raw one and two mixed stay values',
      JSON.stringify([paint(at40, 'rgba(0, 0, 0, 0.4)'), paint(at40, 'rgba(255, 0, 0, 0.4)'), paint('color-mix(in srgb, #000000 40%, transparent)', 'rgba(0, 0, 0, 0.4)'), paint('color-mix(in oklab, #ff0000 50%, #0000ff)', 'oklab(0.5 0 0)')]) === '[{"type":"SOLID","color":"Ink/Shade","opacity":0.4},null,null,null]', JSON.stringify(paint(at40, 'rgba(0, 0, 0, 0.4)')));
    // css-color-5 §4: a relative colour keeping its origin's channels is that colour at the alpha written; one alpha is the origin's times it only as calc() says so
    const from = ['rgb(from var(--ink-shade) r g b / 40%)', 'oklch(from var(--ink-shade) l c h / 0.4)', 'color(from var(--ink-shade) srgb r g b / .4)', 'hsl(from var(--ink-shade) h s l / calc(alpha * 0.4))'];
    ok('a relative colour that keeps every channel of a token is that token at its opacity, in any colour space; one that moves a channel, or takes its alpha from a variable, is a value, said for what it is',
      from.every((v) => JSON.stringify([mix(v), paint(v, 'color(srgb 0 0 0 / 0.4)')]) === '[{"of":"var(--ink-shade)","opacity":0.4},{"type":"SOLID","color":"Ink/Shade","opacity":0.4}]')
      && JSON.stringify(mix('rgb(from var(--ink-shade) r g b)')) === '{"of":"var(--ink-shade)","opacity":1}'
      && ['oklch(from var(--ink-shade) calc(l * 0.8) c h)', 'rgb(from var(--ink-shade) r g b / var(--a))', 'rgb(from var(--ink-shade) g r b / 0.4)'].every((v) => (mix(v) || {}).relative === true && paint(v, 'rgba(0, 0, 0, 0.4)') === null), JSON.stringify(from.map((v) => [mix(v), paint(v, 'color(srgb 0 0 0 / 0.4)')]))); }
  // css-properties-values-api-1 §2: a registered property's type, and a time or an easing a custom property holds, are said where the component's rules reach them, never another's
  { const { emptyRuleSource, EMPTY_FORMS } = await import('./from-code-places.mjs');
    class CSSStyleRule { constructor(selectorText, cssText) { Object.assign(this, { selectorText, style: Object.assign([], { cssText }), cssRules: [] }); } }
    class CSSPropertyRule { constructor(name) { Object.assign(this, { name, cssText: `@property ${name} { syntax: "<color>"; inherits: false; initial-value: red; }` }); } }
    const root = { matches: (q) => q === '.card', querySelector: always(null) };
    const document = { styleSheets: [{ cssRules: [new CSSPropertyRule('--tint'), new CSSPropertyRule('--theirs'), new CSSStyleRule(':root', '--slow: 0.3s; --curve: cubic-bezier(0.2, 0, 0, 1); --step: var(--slow); --unused: 9s; --gap: 8px;'),
      new CSSStyleRule('.card', 'background: var(--tint); gap: var(--gap); transition: opacity var(--step) var(--curve);'), new CSSStyleRule('.other', 'color: var(--theirs); transition-duration: var(--unused);')] }], querySelector: () => root };
    const said = new Function('document', `return ${emptyRuleSource()}`)(document)(null, EMPTY_FORMS, {}, '.card').said;
    // covers from-code: css-property-registered
    ok('a registered property the component uses is said as written, one only another uses is not', said.filter((x) => /^@property/.test(x)).join() === '@property --tint { syntax: "<color>"; inherits: false; initial-value: red; }: its registration, which the contract has no word for', JSON.stringify(said));
    // covers from-code: var-easing-timing
    ok('a time and an easing a custom property holds are said with their values, through the property that leads to them, and nothing the component does not reach',
      JSON.stringify(said.filter((x) => /^--/.test(x)).sort()) === JSON.stringify(['--curve: cubic-bezier(0.2, 0, 0, 1): an easing, which the contract has no word for', '--slow: 0.3s: a time, which the contract has no word for']), JSON.stringify(said)); }
  // one rule both ways: a colour at an opacity written on the part is its paint's (css.mjs writes it there); written as a custom property's value it is that token's own, Figma's VariableComposedColor
  { const { emptyRuleSource, EMPTY_FORMS } = await import('./from-code-places.mjs');
    class CSSStyleRule { constructor(selectorText, cssText) { Object.assign(this, { selectorText, style: Object.assign([], { cssText }), cssRules: [] }); } }
    const root = { matches: (q) => q === '.card', querySelector: always(null) }, veil = 'color-mix(in srgb, var(--ink) 40%, transparent)', wash = 'rgb(from var(--ink) r g b / 0.2)';
    const document = { styleSheets: [{ cssRules: [new CSSStyleRule(':root', `--ink: #000000; --veil: ${veil}; --wash: ${wash}; --theirs: ${veil};`), new CSSStyleRule('.card', `background: var(--veil); border-color: var(--wash); color: ${veil};`)] }], querySelector: () => root };
    const said = new Function('document', `return ${emptyRuleSource()}`)(document)(null, EMPTY_FORMS, {}, '.card').said, word = 'a colour made from another, which the contract has no word for: read as the token, at the colour it makes';
    // covers from-code: var-composed-color
    ok('a custom property whose value is a colour at an opacity is said as a token composed of another, only where the component reaches it; one written on the part itself is its paint\'s and not said here',
      JSON.stringify([...said].sort()) === JSON.stringify([`--veil: ${veil}: ${word}`, `--wash: ${wash}: ${word}`]), JSON.stringify(said)); }
  // a <video> is a layer filled by its video: object-fit is its scale mode, by the table's own rows; what no Figma word says is named
  { const L = await import('./from-code-looks.mjs'), read = (o) => (L.videoPaint ? L.videoPaint({ objectPosition: '50% 50%', ...o }) : {});
    const rows = caps.get('fill-video').rows.filter((r) => r[2]);
    // covers from-code: fill-video
    ok('a video element is a VIDEO fill at the scale mode its object-fit says, which video said; an object-fit or a place Figma has no word for is said, and no mode',
      rows.length === 2 && rows.every(([, held, word]) => JSON.stringify(read({ objectFit: word }).paint) === JSON.stringify(held) && read({ objectFit: word }).unsaid.length === 1)
      && ['fill', 'none', 'scale-down'].every((v) => JSON.stringify(read({ objectFit: v }).paint) === '{"type":"VIDEO"}' && read({ objectFit: v }).unsaid.some((w) => w.includes(`object-fit: ${v}`)))
      && read({ objectFit: 'cover', objectPosition: '0% 50%' }).unsaid.some((w) => /object-position: 0% 50%/.test(w)), JSON.stringify([read({ objectFit: 'cover' }), read({ objectFit: 'fill' })]));
    const line = (o) => (L.svgStroke ? L.svgStroke({ width: '2px', cap: 'butt', dash: 'none', join: 'miter', miter: '4', ...o }) : { stroke: {}, unsaid: [] });
    // covers from-code: stroke-join
    ok('an SVG stroke\'s join reads as the contract says it, miter left out; one Figma has no word for is said',
      caps.get('stroke-join').rows.every(([, held, word]) => (line({ join: word }).stroke.join ?? null) === held && !line({ join: word }).unsaid.length)
      && line({ join: 'arcs' }).stroke.join === undefined && /stroke-linejoin: arcs/.test(line({ join: 'arcs' }).unsaid[0]), JSON.stringify(line({ join: 'round' })));
    // covers from-code: stroke-miter
    ok('…and its miter limit, as the number it is, the 4 both sides start at left out', line({ miter: '10' }).stroke.strokeMiterLimit === 10 && !('strokeMiterLimit' in line({}).stroke), JSON.stringify(line({ miter: '10' }))); }
  // css-lists-3, css-display-3: a list laid out as a block spaces its items by their margins, collapsed (CSS2 §8.3.1); each is a part of its own, where Figma's listSpacing is one text's
  { const L = await import('./from-code-looks.mjs'), said = L.listSpacingSource ? new Function(`return ${L.listSpacingSource()}`)() : () => null;
    const li = (marginTop, marginBottom, display = 'list-item') => ({ display, marginTop, marginBottom }), ul = { display: 'block' };
    // covers from-code: list-spacing
    ok('a list whose items stand apart by their margins says the space between them, margins that meet collapsed; one with none, one item shown, or a flex list, whose gap is its layout\'s, says nothing',
      JSON.stringify([said(ul, [li('0px', '8px'), li('4px', '8px'), li('0px', '0px', 'none')]), said(ul, [li('0px', '8px'), li('-2px', '3px'), li('9px', '0px')])]) === JSON.stringify(['its items stand 8px apart by their margins: the contract has a list\'s spacing inside one text only, and each item is read as a part', 'its items stand 6px, 9px apart by their margins: the contract has a list\'s spacing inside one text only, and each item is read as a part'])
      && [said(ul, [li('0px', '0px'), li('0px', '0px')]), said(ul, [li('0px', '8px')]), said({ display: 'flex' }, [li('0px', '8px'), li('0px', '8px')])].every((x) => x === null), JSON.stringify(said(ul, [li('0px', '8px'), li('4px', '8px')]))); }
  // css-flexbox-1 §5.1: a gap below 0 is also every child but the last pulling the next one back by its far margin
  { const { endPull, insetPadding } = await import('./from-code-parts.mjs'), pull = endPull || (() => null), m = (end, bottom = 0, more = {}) => ({ top: 0, start: 0, end, bottom, ...more });
    const row = pull([m(-8), m(-8), m(-3)], 'end'), wide = { size: { width: 10, height: null }, pad: { width: 14, height: 0 } };
    ok('every child but the last with one far margin below 0 is the gap, the last\'s own left for the box\'s padding; the excess a size below its padding gives back is no pull; children apart, or one alone, are none',
      !!row && row.gap === -8 && JSON.stringify(insetPadding(null, 'row', row.margins).padding) === '{"top":0,"end":-3,"bottom":0,"start":0}'
      && pull([m(0, -4), m(0, 0)], 'bottom').gap === -4 && pull([m(-12, 0, wide), m(0)], 'end').gap === -8 && pull([m(-4, 0, wide), m(0)], 'end') === null
      && [[m(-8), m(-2), m(0)], [m(-8)], [m(0), m(-8)], [m(-8), null, m(0)]].every((ms) => pull(ms, 'end') === null), JSON.stringify(row)); }
  // …taken by the page's own reader, its page and its sheet stood in: the gap, the child its token is on, right to left by the side a margin stands on, and both sides on one gap said
  { const { readSizes } = await import('./from-code-page.mjs'), was = [globalThis.document, globalThis.getComputedStyle];
    const read = async (flow, kids, more = {}) => {
      const css = { 'margin-left': '0px', 'margin-right': '0px', 'margin-top': '0px', 'margin-bottom': '0px', 'padding-left': '0px', 'padding-right': '0px', 'padding-top': '0px', 'padding-bottom': '0px' }, rtl = !!more.rtl;
      const at = (sel) => { const k = /"kid(\d)"/.exec(sel); return k ? kids[+k[1]] : /"root"/.test(sel) ? { display: 'flex', 'flex-direction': flow } : null; };
      const styleOf = (d) => { const s = { ...css, direction: rtl ? 'rtl' : 'ltr', ...d }, side = { 'margin-inline-start': rtl ? 'margin-right' : 'margin-left', 'margin-inline-end': rtl ? 'margin-left' : 'margin-right', 'margin-block-start': 'margin-top', 'margin-block-end': 'margin-bottom' };
        for (const [l, p] of Object.entries(side)) if (l in d) s[p] = d[l];
        return { ...Object.fromEntries(Object.entries(s).map(([p, v]) => [p.replace(/-(\w)/g, (_, c) => c.toUpperCase()), v])), getPropertyValue: (p) => s[side[p] || p] }; };
      const raw = [{ id: 'root', kind: 'container', parent: null, order: 0, layout: {}, box: [100, 20], ...more }, ...kids.map((_, i) => ({ id: `kid${i}`, kind: 'stub', parent: 'root', order: i }))], pulledBy = {}, insetBy = {}, notes = [];
      globalThis.document = { querySelector: at }; globalThis.getComputedStyle = styleOf;
      try { await readSizes({ authoredWidth: async (_, sel, p) => (at(sel) || {})[p] ?? null, call: async (_, f, a) => f(a), L: {}, notes, A: { add() {} }, raw, styles: new Map(), lengthOf: pxOf, mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy, insetBy, shown: Object.fromEntries(raw.map((x) => [x.id, ['flex', 'block']])) }); }
      finally { [globalThis.document, globalThis.getComputedStyle] = was; }
      return { gap: raw[0].layout.gap, padding: raw[0].layout.padding, pulled: pulledBy.root && [/kid\d/.exec(pulledBy.root.from)[0], pulledBy.root.props[0]], insetFrom: insetBy.root && Object.values(insetBy.root).map((x) => /kid\d/.exec(x.from)[0]).join(), notes };
    };
    const end = { 'margin-inline-end': '-8px' }, start = { 'margin-inline-start': '-8px' }, pads = { top: 0, end: -8, bottom: 0, start: 0 };
    const got = [await read('row', [end, end, {}]), await read('row', [end, end, end]), await read('column', [{ 'margin-bottom': '-4px' }, {}]), await read('row', [{ 'margin-left': '-8px' }, {}], { rtl: true }), await read('row', [{}, { 'margin-right': '-8px' }], { rtl: true }), await read('row-reverse', [{}, end]), await read('row', [{}, start, start])];
    ok('the page\'s reader takes a gap below 0 from either side, its token on the child that says it, and a last child\'s own pull as the box\'s padding',
      JSON.stringify(got.map((g) => [g.gap, g.padding ?? null, g.pulled])) === JSON.stringify([[-8, null, ['kid0', 'margin-inline-end']], [-8, pads, ['kid0', 'margin-inline-end']], [-4, null, ['kid0', 'margin-block-end']], [-8, null, ['kid0', 'margin-inline-end']], [-8, null, ['kid1', 'margin-inline-start']], [-8, null, ['kid1', 'margin-inline-end']], [-8, null, ['kid1', 'margin-inline-start']]]), JSON.stringify(got));
    // (css-flexbox-1 §5.1: a reversed flow's first child stands at its end, and what a side holds is where a margin stands, by the box's direction and never the child's)
    const L4 = { 'margin-left': '-4px' }, R4 = { 'margin-right': '-4px' }, T4 = { 'margin-top': '-4px' }, B4 = { 'margin-bottom': '-4px' }, rtl = { rtl: true }, side = async (...a) => { const g = await read(...a); return [Object.entries(g.padding || {}).filter(([, v]) => v).join(' '), g.gap ?? null, g.insetFrom]; };
    const sided = [await side('row', [L4, {}]), await side('row-reverse', [R4, {}]), await side('row-reverse', [{}, L4]), await side('column-reverse', [B4, {}]), await side('column-reverse', [{}, T4]), await side('row-reverse', [R4, end]), await side('row', [R4, {}], rtl), await side('row', [{}, L4], rtl), await side('row-reverse', [L4, {}], rtl), await side('row-reverse', [{}, R4], rtl), await side('row', [{ ...R4, direction: 'ltr' }, {}], rtl)];
    ok('a padding below 0 is read on the side its child stands at: row-reverse, column-reverse, right to left, both at once, beside a gap below 0, and a left-to-right child in a right-to-left box',
      JSON.stringify(sided) === JSON.stringify([['start,-4', null, 'kid0'], ['end,-4', null, 'kid0'], ['start,-4', null, 'kid1'], ['bottom,-4', null, 'kid0'], ['top,-4', null, 'kid1'], ['end,-4', -8, 'kid0'], ['start,-4', null, 'kid0'], ['end,-4', null, 'kid1'], ['end,-4', null, 'kid0'], ['start,-4', null, 'kid1'], ['start,-4', null, 'kid0']]), JSON.stringify(sided));
    const both = await read('row', [end, { ...start }]), apart = await read('row', [end, { 'margin-inline-end': '-2px' }, {}]);
    ok('…both sides of one gap pulled are said, and children pulled apart give no gap', both.notes.some((w) => /pull back on both sides of one gap/.test(w)) && apart.gap === undefined, JSON.stringify([both, apart])); }
  // css-sizing-3 §5.2.1: a share of the parent is that share, in the string the contract holds one as (rules.mjs cssSize), never the fill the whole of it is; growth comes before it (css-flexbox-1 §7.2)
  { const { readSizes } = await import('./from-code-page.mjs'), notes = [];
    const said = { half: { width: '50%' }, whole: { width: '100%' }, grown: { flex: '1', width: '30%' }, sum: { 'inline-size': 'calc(100% - 8px)' }, loose: { height: '50%' }, tall: { height: '50%' }, turned: { width: '40%' } }, raw = Object.keys(said).map((id, order) => ({ id, kind: 'container', parent: 'box', order, layout: undefined, box: [40, 20] }));
    const row = { display: 'flex', 'flex-direction': 'row' }, ups = { loose: { display: 'block' }, tall: { display: 'block', height: '80px' }, half: { display: 'block' }, sum: { display: 'block' } };
    const at = (sel, p) => { const id = /="(\w+)"/.exec(sel)[1]; return (/contract-up/.test(sel) ? ups[id] || row : said[id])[p] ?? null; };
    await readSizes({ authoredWidth: async (_, sel, p) => at(sel, p), call: gives(null), L: {}, notes, A: { add() {} }, raw, styles: new Map(), lengthOf: always(null), mark: new Set(), turnedIds: new Set(['turned']), unsized: [], pulledBy: {}, insetBy: {}, shown: Object.fromEntries(raw.map((x) => [x.id, ['block', 'flex']])) });
    const got = Object.fromEntries(raw.map((x) => [x.id, [x.width, x.height]]));
    // covers from-code: css-percent-size
    ok('a size stated as a share of the parent is read as that share, a height only where the parent\'s is definite; the whole is a fill, and a part that grows fills',
      got.half[0] === '50%' && got.whole[0] === 'fill' && got.grown[0] === 'fill' && got.tall[1] === '50%' && got.loose[1] !== '50%' && !notes.some((w) => /^(half|whole|grown|tall|loose):/.test(w)), JSON.stringify([got, notes]));
    ok('…and a share in a calc(), or on a part turned a quarter, is said, with the part and the declaration', got.sum[0] === 'fill' && got.turned[1] === 20 && notes.filter((w) => /^sum: width `calc\(100% - 8px\)`/.test(w)).length === 1 && notes.filter((w) => /^turned: width `40%`/.test(w)).length === 1, JSON.stringify([got, notes]));
    // (a root that is a share of its room keeps what it came to there, as one that fills it does: its canvas)
    const roots = []; for (const width of ['100%', '50%', '40px']) { const e = { id: 'root', kind: 'container', order: 0, layout: undefined, box: [180, 20] };
      await readSizes({ authoredWidth: async (_, sel, p) => (!/contract-up/.test(sel) && p === 'width' ? width : null), call: gives(null), L: {}, notes, A: { add() {} }, raw: [e], styles: new Map(), lengthOf: (v) => (v === '40px' ? 40 : null), mark: new Set(), turnedIds: new Set(), unsized: [], pulledBy: {}, insetBy: {}, shown: { root: ['block', 'block'] } }); roots.push([e.width, e.canvas ?? null]); }
    ok('a root that is a share of its room says the share and the size it came to there, as one that fills it does', JSON.stringify(roots) === JSON.stringify([['fill', { width: 180 }], ['50%', { width: 180 }], [40, null]]), JSON.stringify(roots)); }
  // cssom-1 §6.4.4: an @import's rules are its own sheet's; one that sets how a text hangs or a mode's properties is a rule of the page
  // (the page's rules name their sheet, and the value is read from its text parsed again: stood in for by the same rules, each giving it)
  { const rule = (selectorText) => { const r = { conditionText: '(hanging-punctuation: first)' }, x = { selectorText, parentRule: r }; r.cssRules = [x]; return r; };
    const text = (...cssRules) => { const sh = { cssRules, ownerNode: { localName: 'style', textContent: '' } }; for (const r of cssRules) r.parentStyleSheet = sh; return sh; };
    const was = globalThis.CSSStyleSheet; globalThis.CSSStyleSheet = class { replaceSync() { this.cssRules = [{ cssRules: [{ selectorText: SEL, style: { getPropertyValue: () => 'first', getPropertyPriority: always('') } }] }]; } }; let SEL = '.t';
    const hung = (sheet, matches = (q) => q === '.t') => { const [n, s, w] = typed({}); delete s.hangingPunctuation; return textTypeOf({ ...n, matches, ownerDocument: { styleSheets: [sheet] } }, s, w); };
    const shut = { get cssRules() { throw new Error('SecurityError'); } };
    ok('hanging punctuation set in an imported sheet is read, one the page may not read stopping none after it', JSON.stringify([hung({ cssRules: [{ styleSheet: text(rule('.t')) }] }), hung(text({ styleSheet: shut }, rule('.t')))].map((t) => !!(t.face && t.face.hangingPunctuation))) === '[true,true]');
    SEL = 'svg|t'; const odd = hung(text(rule('svg|t')), () => { throw new Error('SyntaxError'); });
    // (what the page is handed names nothing outside itself: evaluated with no import in reach, both read an imported sheet)
    { SEL = '.t'; const { stateModesSource } = await import('./from-code.mjs'), { textTypeSource } = await import('./from-code-type.mjs'), [n, s, w] = typed({}); delete s.hangingPunctuation;
      const t = new Function(`return ${textTypeSource()}`)()({ ...n, matches: (q) => q === '.t', ownerDocument: { styleSheets: [{ cssRules: [{ styleSheet: text(rule('.t')) }] }] } }, s, w);
      let asked = 0; const doc = { styleSheets: [{ cssRules: [{ styleSheet: { get cssRules() { asked++; return []; } } }] }] };
      const at = stateModesSource && new Function('document', 'getComputedStyle', `return ${stateModesSource()}`)(doc, () => ({}))({ ink: [] });
      ok('the page\'s own copies of both readers walk an imported sheet, by one helper handed in with each', !!(t.face && t.face.hangingPunctuation) && typeof at === 'function' && asked === 1); }
    ok('…and a rule for it whose selector the page cannot match is said by its selector', (odd.unsaid || []).length === 1 && /`svg\|t`.*hanging-punctuation: first/.test(odd.unsaid[0]), JSON.stringify(odd.unsaid));
    if (was) globalThis.CSSStyleSheet = was; else delete globalThis.CSSStyleSheet; }
}
// which outline is a box's own stroke and which a focus ring
{
  const { outlineIsOwn } = await import('./from-code.mjs');
  const o = { outline: { color: 'rgb(0, 0, 0)', width: 1, offset: 0 } };
  ok('at rest an outline is its own stroke; focused, a ring', outlineIsOwn(o, false, false, false) && !outlineIsOwn(o, true, false, false));
  ok('focused, inside a placed component\'s insides: its own stroke, unless the design keeps a ring there', outlineIsOwn(o, true, true, false) && !outlineIsOwn(o, true, true, true));
  ok('a box with a border of its own never takes its outline as its stroke, inside a placed component too', !outlineIsOwn({ ...o, border: { width: 1 } }, false, false, false) && !outlineIsOwn({ ...o, border: { width: 1 } }, true, true, false));
  ok('an ::after outline, or a clear one, is no stroke', !outlineIsOwn({ outline: { ...o.outline, after: true } }, false, false, false) && !outlineIsOwn({ outline: { ...o.outline, color: 'transparent' } }, true, true, false));
}
// a zero the code writes or leaves unset, beside what the design binds there
{ const { zeroTokens } = await import('./from-code.mjs');
  const value = (t) => (t === 'Spacing/0' ? 0 : 8);
  const e = zeroTokens({ layout: { direction: 'row', gap: 0 } }, { layout: { gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } } }, value);
  ok('a 0 the design leaves unbound stays 0; the zero padding the code leaves unset is said', e.layout.gap === 0 && e.layout.padding && e.layout.padding.start === 0);
  const w = zeroTokens({ layout: { direction: 'row', gap: 'Spacing/0' } }, { layout: { gap: 0 } }, value);
  // covers from-code: item-spacing var-float
  ok('a zero token the code wrote stays that token, against a design that leaves it unbound', w.layout.gap === 'Spacing/0');
  const see = (t) => ({ 'C/ghost': 'rgba(0, 0, 0, 0)', 'C/solid': 'rgb(0, 0, 0)', 'C/clear': 'rgb(0 0 0 / 0)', 'C/hex': '#00000000' })[t];
  ok('a fill the browser reads as none, where the component binds a see-through token there, is that token inside a placed component (never on its own parts); never a solid one',
    zeroTokens({}, { background: 'C/ghost' }, see, { fill: true }).background === 'C/ghost' && zeroTokens({}, { background: 'C/ghost' }, see).background === undefined && zeroTokens({}, { background: 'C/solid' }, see, { fill: true }).background === undefined && zeroTokens({ background: 'C/x' }, { background: 'C/ghost' }, see).background === 'C/x'
    && zeroTokens({}, { background: 'C/clear' }, see, { fill: true }).background === 'C/clear' && zeroTokens({}, { background: 'C/hex' }, see, { fill: true }).background === 'C/hex');
  const f = zeroTokens({ layout: { direction: 'row', gap: 'Spacing/8' } }, { layout: { gap: 0 } }, value);
  ok('a gap the code sets above 0 stays what it is', f.layout.gap === 'Spacing/8');
}
// 2026-12-11 (S2 F26): a blur read back from its filter, as css.mjs writes it: blur() alone, at twice its length (Figma's
// radius, which css.mjs halves); a layer blur from filter, a background blur from backdrop-filter
{
  // covers from-code: layer-blur
  ok('a filter of one blur() is a layer blur at twice its length', JSON.stringify(blurLayers('blur(5px)', 'none')) === JSON.stringify([{ type: 'LAYER_BLUR', blur: 10 }]));
  // 2026-12-11: Chrome serialises a small length in scientific notation (rules.mjs NUMBER); read as that length, never
  // its exponent's digits (a global -?[\d.]+px took 6.25e-05px as -05px)
  ok('a blur and a ring\'s lengths written in scientific notation are those lengths', JSON.stringify(blurLayers('blur(2.5e-05px)', 'none')) === JSON.stringify([{ type: 'LAYER_BLUR', blur: 0.0001 }])
    && (await import('./from-code.mjs')).shadowOnlyRings('rgb(0, 0, 0) 0px 0px 0px 6.25e-05px inset') && !(await import('./from-code.mjs')).shadowOnlyRings('rgb(0, 0, 0) 0px 0px 6.25e-05px 1px inset'));
  // covers from-code: background-blur
  ok('a backdrop-filter of one blur() is a background blur at twice its length', JSON.stringify(blurLayers('none', 'blur(42.5px)')) === JSON.stringify([{ type: 'BACKGROUND_BLUR', blur: 85 }]));
  ok('…a blur beside another function is that blur still (filterRead says the rest), two blurs none', JSON.stringify(blurLayers('blur(5px) brightness(2)', null)) === '[{"type":"LAYER_BLUR","blur":10}]' && blurLayers('blur(5px) blur(2px)', null).length === 0 && blurLayers(undefined, '').length === 0);
  // merged into the shadow as the contract says an effect with no style: after its shadows, its blur last
  ok('…a blur joins the shadow read, or is the shadow alone', JSON.stringify(withBlurs({ layers: [{ type: 'DROP_SHADOW', x: 0 }] }, [{ type: 'LAYER_BLUR', blur: 4 }])) === JSON.stringify({ layers: [{ type: 'DROP_SHADOW', x: 0 }, { type: 'LAYER_BLUR', blur: 4 }] })
    && JSON.stringify(withBlurs(undefined, [{ type: 'BACKGROUND_BLUR', blur: 8 }])) === JSON.stringify({ layers: [{ type: 'BACKGROUND_BLUR', blur: 8 }] }) && withBlurs('Elevation/raised', []) === 'Elevation/raised'); }
// 2026-12-11 (S2 F26): a part's visibility read back from its display: the custom property its var() names is a boolean
// variable's (to-code visibilityProperty, its name with -display) and, under each mode's attribute, the part computes none
// exactly where the variable is false: then the part carries it as `visible`, as the design binds it
{ const tokens = { collections: { '🌮 Responsive': { modes: ['XL - 1768+', 'S - 768'], defaultMode: 'XL - 1768+', values: { 'XL - 1768+': { '🌮 Breakpoint/XL+L+M': true, '🌮 Grid/Gutter': 16 }, 'S - 768': { '🌮 Breakpoint/XL+L+M': false, '🌮 Grid/Gutter': 8 } } } } };
  const v = visibilityOf('var(--breakpoint-xl-l-m--display, flex)', tokens);
  // covers from-code: var-boolean
  ok('a display through a boolean variable\'s property names that variable and its modes', !!v && v.name === '🌮 Breakpoint/XL+L+M' && v.key === 'responsive' && JSON.stringify(v.modes) === JSON.stringify({ 'xl-1768': true, 's-768': false }), JSON.stringify(v));
  ok('…a display that names no boolean variable, or none, names nothing', visibilityOf('var(--grid-gutter--display, flex)', tokens) === null && visibilityOf('flex', tokens) === null && visibilityOf(null, tokens) === null);
  // (report ccaf5c15)
  { const t = { collections: { Part: { id: 'C:Part', modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Part/x': true } }, alias: { Light: { 'Part/x': 'Theme/x' } }, aliasTo: { Light: { 'Part/x': { id: 'v', collection: 'Theme', collectionId: 'C:Theme', modeId: '1:0', modes: 2 } } } }, Theme: { id: 'C:Theme', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { 'Theme/x': false }, Light: { 'Theme/x': true } }, alias: {}, aliasTo: {} } } }, P = t.collections.Part, one = (P.modes = ['Low', 'High'], [P.values, P.alias, P.aliasTo].forEach((x) => { x.Low = x.High = x.Light; delete x.Light; }), P.defaultMode = 'Low', structuredClone(t)); one.collections.Theme.values.Dark['Theme/x'] = true;
    ok('…one another collection\'s mode moves is read in that one\'s default, as the sheet writes it, and one the same in each of them alike', JSON.stringify((visibilityOf('var(--part-x--display, flex)', t) || {}).modes) === '{"low":false,"high":false}' && JSON.stringify((visibilityOf('var(--part-x--display, flex)', one) || {}).modes) === '{"low":true,"high":true}', JSON.stringify(visibilityOf('var(--part-x--display, flex)', t))); }
  // covers from-code: var-boolean
  ok('…held only where each mode computes none exactly where the variable is false', visibleAgrees(v, { 'xl-1768': 'flex', 's-768': 'none' }) && !visibleAgrees(v, { 'xl-1768': 'flex', 's-768': 'flex' }) && !visibleAgrees(v, { 'xl-1768': 'none', 's-768': 'none' }) && !visibleAgrees(v, { 'xl-1768': 'flex' })); }
// 2026-12-11 (S2 F36, report cb43f2be): a grid read back as the sheet writes it: its tracks from the list as written (the
// computed one is px alone, css-grid-1 §7.2.6), each layer's cell from its lines as computed (as written, §8.3)
{ const { tracksFromCss } = await import('./rules.mjs');
  const { cellOf, laidOutOf } = await import('./from-code.mjs');
  const said = JSON.stringify;
  // covers from-code: layout-grid grid-track-sizes
  ok('a track list as written reads as Figma\'s sizes: a length FIXED in px, a flex factor FLEX, a content size HUG, repeat() expanded',
    said(tracksFromCss('7.5rem minmax(0, 2fr) fit-content(100%)', 16)) === said([{ type: 'FIXED', value: 120 }, { type: 'FLEX', value: 2 }, { type: 'HUG' }])
    && said(tracksFromCss('repeat(2, minmax(0, 1fr)) 24px')) === said([{ type: 'FLEX', value: 1 }, { type: 'FLEX', value: 1 }, { type: 'FIXED', value: 24 }])
    && tracksFromCss('var(--track) minmax(0, 1fr)') === null && tracksFromCss('none') === null && tracksFromCss('repeat(auto-fill, 10rem)') === null, said(tracksFromCss('repeat(2, minmax(0, 1fr)) 24px')));
  // (no guesses: a rem is read at the page's root size, never an assumed 16; with none given, or a length below 0, not read)
  // (a number in exponent form, as CSS may serialise one, read as any: lengthPx and NUMBER, F39)
  ok('…a length or factor in exponent form is read', said(tracksFromCss('1e1px minmax(0, 2e0fr)')) === said([{ type: 'FIXED', value: 10 }, { type: 'FLEX', value: 2 }]), said(tracksFromCss('1e1px minmax(0, 2e0fr)')));
  ok('…a rem at the root size given, none read without one; a length below 0 is no track', said(tracksFromCss('2rem', 20)) === said([{ type: 'FIXED', value: 40 }]) && tracksFromCss('2rem') === null && tracksFromCss('-4px 1fr') === null);
  // (no guesses: a track Figma's page names no CSS for is never matched to the nearest of its three)
  ok('…a bare fr (a content minimum, which a FLEX track keeps none of: probed), auto, max-content, min-content and another minmax() are none of Figma\'s sizes: the list not read', ['1fr', 'auto', 'max-content', 'min-content', 'minmax(auto, 1fr)', 'fit-content(20rem)'].every((t) => tracksFromCss(`minmax(0, 1fr) ${t}`) === null));
  const { gridCell } = await import('../shared/page-place.mjs'), cellIn = new Function(`return ${cellOf.toString()}`)(), cell = (n, parent, ...how) => cellIn(n, parent, ...how, gridCell), laid = new Function(`return ${laidOutOf.toString()}`)();
  const style = styleOf;
  const grid = { display: 'grid', getAttribute: () => 'board' };
  const kid = (st, up = grid) => ({ style: { display: 'block', position: 'static', justifySelf: 'auto', alignSelf: 'auto', ...st }, parentElement: up, ...laidOut });
  { const { sharesColumns } = await import('./from-code-boxes.mjs'), at = (st, kids = []) => { const n = { style: { display: 'block', gridColumnStart: 'auto', gridColumnEnd: 'auto', ...st }, children: kids, parentElement: null, ...laidOut }; kids.forEach((k) => { k.parentElement = n; }); return n; };
    const board = (...kids) => at({ display: 'grid', gridTemplateColumns: '80px 80px', gridTemplateRows: '20px 20px' }, kids), shared = (o = {}, rows = '20px') => at({ display: 'grid', gridTemplateColumns: 'subgrid []', gridTemplateRows: rows, gridColumnStart: '1', gridColumnEnd: '-1', ...o }), card = (end) => shared({ gridColumnStart: 'auto', gridColumnEnd: end }), of = (n) => sharesColumns(n, n.children, style, laid);
    const across = { gridColumnStart: '1', gridColumnEnd: '-1' }, row = shared(), lone = card('span 1'), two = shared({}, '20px 20px'), head = shared(), out = at({ position: 'absolute' });
    ok('a grid is a column of rows only where each box taking its columns lies across them all, and only such a box a row: cards side by side on a shared grid stay a grid, and each card one',
      said([of(board(row, shared())), of(row), of(board(lone, card('span 1'))), of(board(shared(), card('span 2'))), of(lone), of(board())]) === said(['column', 'row', null, null, null, null]));
    // (2026-12-25: a header across a grid of plain cards made it a column, its tracks lost unsaid)
    ok('…and only where nothing in its flow stands in a column of its own, nor is a box over two lines a row',
      said([of(board(head, at({}), at({}))), of(head), of(board(shared(), at(across), out)), of(board(two)), of(two)]) === said([null, null, 'column', 'column', null])); }
  // covers from-code: grid-child-span grid-child-anchor grid-child-align
  ok('a layer\'s cell read from its lines: 0-based as Figma anchors it, a span or an end line its span, its alignment in the cell where it says one',
    said(cell(kid({ gridRowStart: '1', gridRowEnd: 'auto', gridColumnStart: '2', gridColumnEnd: 'span 2' }), 'board', style, laid)) === said({ row: 0, column: 1, rowSpan: 1, columnSpan: 2 })
    && said(cell(kid({ gridRowStart: '2', gridRowEnd: '4', gridColumnStart: '1', gridColumnEnd: 'auto', justifySelf: 'center', alignSelf: 'end' }), 'board', style, laid)) === said({ row: 1, column: 0, rowSpan: 2, columnSpan: 1, alignX: 'CENTER', alignY: 'MAX' }));
  ok('…an alignment none of Figma\'s is said, never matched; an end line before its start is not read',
    JSON.stringify(cell(kid({ gridRowStart: '1', gridRowEnd: 'auto', gridColumnStart: '1', gridColumnEnd: 'auto', justifySelf: 'stretch', alignSelf: 'self-start' }), 'board', style, laid).alignUnread) === JSON.stringify(['justify-self: stretch', 'align-self: self-start'])
    && cell(kid({ gridRowStart: '3', gridRowEnd: '2', gridColumnStart: '1', gridColumnEnd: 'auto' }), 'board', style, laid).unplaced);
  ok('…said where no line can be read of one the browser places (auto, its grid\'s tracks unknown); none in a parent that is no grid or not its contract parent',
    cell(kid({ gridRowStart: 'auto', gridRowEnd: 'auto', gridColumnStart: '1', gridColumnEnd: 'auto' }), 'board', style, laid).unplaced === 'its grid\'s rows have no used sizes'
    && cell(kid({ gridRowStart: '1', gridRowEnd: 'auto', gridColumnStart: '1', gridColumnEnd: 'auto' }, { display: 'flex', getAttribute: () => 'board' }), 'board', style, laid) === null
    && cell(kid({ gridRowStart: '1', gridRowEnd: 'auto', gridColumnStart: '1', gridColumnEnd: 'auto' }), 'other', style, laid) === null);
  // covers from-code: grid-child-anchor
  const tracks = { display: 'grid', gridTemplateColumns: '338px 338px', gridTemplateRows: '40px 40px', columnGap: '16px', rowGap: '8px', direction: 'ltr' };
  const board = { ...tracks, getAttribute: () => 'board', scrollLeft: 0, scrollTop: 0, ...laidAt(0, 0, 692, 88), children: [] }, auto = { gridRowStart: 'auto', gridRowEnd: 'auto', gridColumnStart: 'auto', gridColumnEnd: 'auto' };
  ok('…a layer the browser places is read at the cell it lands on, marked so, as one its sheet places there is', said(cell({ ...kid(auto, board), ...laidAt(354, 48, 338, 40) }, 'board', style, laid)) === said({ row: 1, column: 1, rowSpan: 1, columnSpan: 1, landed: true })
    && cell({ ...kid(auto, board), ...laidAt(100, 48, 338, 40) }, 'board', style, laid).unplaced === 'its box is at no one line\'s edge');
}
passed();
