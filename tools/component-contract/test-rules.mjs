#!/usr/bin/env node
// tools/component-contract/rules.mjs: the translation table, each row read both ways.
import assert from 'node:assert/strict';
import { isDeepStrictEqual as is } from 'node:util';
import { declarations } from './css.mjs';
import { noPaintEither, CLEARED, alignFromFigma, alignToFigma, alignToCss, alignFromCss, sizeFromFigma, sizeToFigma, sizeFromCss, layoutFromCss, placeFromCss, autoResizeOf, growsDown, writtenNowrap, linesFromCss, styleFromCss, namedStyles, ALIGN_ROWS, pathsToCss, pathsFromCss, pathsOfBox, pathsToMask, pathsFromMask, radiiInBox, maskOfBox, maskScale, roundPaths, unroundPaths, blendToCss, blendFromCss, typeValue, typeOfValue, familyToCss, familyValue, familyNamed, firstFamily, typeFromFigma, spacingToCss, spacingFromCss, spacingFromFigma, CASE_ROWS, DECORATION_ROWS, textToCss, textFromCss, sameAsRead, sameDecl, rawColour, lengthPx } from './rules.mjs';
import { tokenNames } from './to-code.mjs';
import { fillCss, fillsFromCss, inWordsOf } from './rules.mjs';
import { always, itself } from '../shared/fixtures/answers.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };
const names = { token: (t) => `var(--${t})`, textStyle: always([]) };

// covers to-code,from-code: main-align-start-center-end cross-align item-spacing-auto cross-align-baseline
ok('every alignment Figma has comes back from Figma the same, and every one CSS has from CSS along the flow (across, stretch is the children\'s fill)',
  ALIGN_ROWS.every(([w, f]) => (!f || alignFromFigma(alignToFigma(w)) === w) && alignFromCss(alignToCss(w), true) === w)
  && ALIGN_ROWS.filter(([w]) => w !== 'stretch').every(([w]) => alignFromCss(alignToCss(w), false) === w));
ok('Figma has no stretch alignment: drawn at MIN, said lossy', alignToFigma('stretch') === 'MIN');
// covers from-code: main-align-start-center-end cross-align
ok('CSS\'s normal is start along the flow; across it the children stretch, which each child\'s fill says, so start',
  alignFromCss('normal', true) === 'start' && alignFromCss(undefined, false) === 'start' && alignFromCss('stretch', false) === 'start' && alignFromCss('flex-end', false) === 'end');
ok('hug and fill are Figma\'s HUG and FILL, both ways', sizeFromFigma(sizeToFigma('hug')) === 'hug' && sizeFromFigma(sizeToFigma('fill')) === 'fill' && sizeFromFigma('FIXED') === undefined);

const row = { display: 'flex', 'flex-direction': 'row' }, column = { display: 'flex', 'flex-direction': 'column' };
const size = (axis, own, up, root = false) => sizeFromCss(axis, own, up, { root }).value;
// covers from-code: size-fill-main size-hug size-fill-cross
ok('in a row, flex 1 fills along it; a child with no size of its own hugs along it and is stretched across it',
  size('width', { flex: '1 1 0' }, row) === 'fill' && size('width', {}, row) === 'hug' && size('height', {}, row) === 'fill');
// covers from-code: size-hug
ok('across, a self-alignment other than stretch hugs, as does a parent\'s align-items: center', size('height', { 'align-self': 'center' }, row) === 'hug' && size('width', {}, { ...column, 'align-items': 'center' }) === 'hug');
// covers from-code: size-fixed size-hug
ok('a length is a fixed size, a token\'s var() kept for the caller to name; fit-content hugs',
  size('width', { 'inline-size': '24px' }, row) === '24px' && size('height', { height: 'var(--size-8)' }, row) === 'var(--size-8)' && size('width', { width: 'fit-content' }, row) === 'hug');
// covers from-code: size-fixed
ok('a length Chrome hands back in exponent form (a 0.001 frame written 0.0000625rem, read 6.25e-05rem) is a fixed size, never hug; CSS Syntax 3 §4.3.13 lets a number carry an exponent',
  size('height', { 'block-size': '6.25e-05rem', flex: 'none' }, column) === '6.25e-05rem' && size('width', { 'inline-size': '1E-3px' }, column) === '1E-3px' && size('width', { 'inline-size': '1e3px' }, row) === '1e3px'
  && lengthPx('6.25e-05rem', 16) === 0.001 && lengthPx('1E+1px') === 10 && lengthPx('+1e1px') === 10 && lengthPx('1rem') === null && lengthPx(' 24px ') === 24 && lengthPx('.5rem', 16) === 8 && lengthPx('1e-3') === null && lengthPx('e3px') === null && lengthPx('1.2.3px') === null && lengthPx('50%') === null);
// 2026-12-19: css.mjs writes a 0 as a bare 0 (a divider's block-size: 0), which read as no length, so the divider took
// its border's 1px box for its height
ok('lengthPx: a bare 0, the one length CSS lets go without a unit, is 0; any other bare number is no length',
  lengthPx('0') === 0 && lengthPx(' 0 ') === 0 && lengthPx('0.0') === 0 && lengthPx('-0') === 0 && lengthPx('1') === null && lengthPx('0%') === null && lengthPx('') === null && lengthPx(null) === null);
ok('a length written in rem and served at six significant digits (Chrome, probed 2026-12-11) is the design\'s to the compare, below 1,000 px: sameAsRead',
  [0.001, 0.5, 14.666667, 13.333333, 127.405167, 999.999999, 1.234567].every((x) => sameAsRead(+(+(x / 16).toPrecision(6) * 16).toPrecision(12), x)));
// covers from-code: size-fixed size-fill-main css-flex-basis-shrink
ok('along the flow, growth and a basis come before a width; a lone basis grows (css-flexbox-1 §7.1.1, §9.2.3)',
  size('width', { flex: '0 0 24px', width: '100px' }, row) === '24px' && size('width', { flex: '0 24px' }, row) === '24px' && size('width', { flex: '0px' }, row) === 'fill' && size('width', { flex: '1', width: '24px' }, row) === 'fill');
// covers from-code: css-percent-size size-hug
ok('a 100% height in a flex parent with no height of its own is auto, so hugs, along a column and across a row alike; of a parent 40px high it fills',
  size('height', { height: '100%' }, column) === 'hug' && size('height', { height: '100%' }, row) === 'hug' && size('height', { height: '100%' }, { ...row, height: '40px' }) === 'fill'
  && size('height', { height: '100%' }, { display: 'flex', 'flex-direction': 'column' }, true) === 'hug');
// a basis is the size along the flow, a share of the parent too; beside growth the part fills and the basis is said
{ const of = (own, up = row, axis = 'width') => { const r = sizeFromCss(axis, own, up); return [r.value, !!r.lossy && (/`([^`]+)`/.exec(r.lossy) || [])[1]]; };
  ok('a flex basis in per cent is the size along the flow, in a row its width and in a column its height', is(of({ flex: '0 0 25%' }), ['25%', false]) && is(of({ 'flex-basis': '25%' }), ['25%', false]) && is(of({ flex: '0 25%' }), ['25%', false]) && is(of({ flex: '0 0 25%' }, column, 'height'), ['25%', false]), JSON.stringify(of({ flex: '0 0 25%' })));
  ok('…as css.mjs writes one, a size in per cent that neither grows nor shrinks', is(of({ 'inline-size': '25%', flex: 'none' }), ['25%', false]) && is(of({ width: '100%' }), ['fill', false]));
  ok('a size under a basis of auto is what the part grows from (css-flexbox-1 §7.2.1), said; under a basis of its own it is not used',
    is(of({ flex: '1 1 auto', width: '200px' }), ['fill', 'width: 200px']) && is(of({ flex: 'auto', width: '30%' }), ['fill', 'width: 30%']) && is(of({ 'flex-grow': '1', 'inline-size': '200px' }), ['fill', 'inline-size: 200px']) && is(of({ flex: '1 1 auto', height: '20px' }, column, 'height'), ['fill', 'height: 20px'])
    && [{ flex: '1', width: '200px' }, { flex: '1 1 0', width: '200px' }, { flex: '1 1 auto', width: '100%' }, { flex: '1 1 auto', width: 'auto' }, { flex: 'auto', width: '0' }].every((o) => is(of(o), ['fill', false])), JSON.stringify([of({ flex: '1 1 auto', width: '200px' }), of({ flex: '1', width: '200px' })]));
  ok('a basis beside growth is said, the part a fill; one of nothing is not', is(of({ flex: '1 1 200px' }), ['fill', 'flex-basis: 200px']) && is(of({ flex: '200px' }), ['fill', 'flex-basis: 200px']) && is(of({ 'flex-grow': '1', 'flex-basis': '30%' }), ['fill', 'flex-basis: 30%'])
    && ['1', '1 1 0', '1 1 0%', '1 1 0px', 'auto', '1 1 auto'].every((flex) => is(of({ flex }), ['fill', false])), JSON.stringify([of({ flex: '1 1 200px' }), of({ flex: '200px' })])); }
// css-sizing-3 §5.2.1: a share of the parent is that share, the string a contract holds one as (cssSize), wherever it is what
// sizes the part; the whole of it is a fill, one of a height its content gives is auto (css2 §10.5), and one in a calc() is said
{ const of = (own, up = { display: 'block' }, axis = 'width', root = false) => { const r = sizeFromCss(axis, own, up, { root }); return [r.value, (/`([^`]+)`/.exec(r.lossy || '') || [])[1] ?? null].join(' | '); }, grid = { display: 'grid' }, tall = (up) => ({ ...up, height: '80px' });
  const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
  // covers from-code: css-percent-size
  same('a share of the parent is that share: in a flow, along a row and across it, in a grid, on a root; the whole of it a fill in each', ['50%', '100%'].flatMap((width) => [of({ width }), of({ width }, row), of({ width }, column), of({ width }, grid), of({ width }, {}, 'width', true)]),
    [...Array(5).fill('50% | '), ...Array(5).fill('fill | ')]);
  same('…a height only of a parent whose height is its own, else the content\'s', [{ display: 'block' }, row, column].flatMap((up) => [of({ height: '50%' }, tall(up), 'height'), of({ height: '50%' }, up, 'height')]), ['50% | ', 'hug | ', '50% | ', 'hug | ', '50% | ', 'hug | ']);
  // (browser-fact:percent-height-resolves)
  same('…and of a parent itself sized in per cent, alone or in a calc(), it is said: what holds that parent decides', ['50%', 'calc(50% + 10px)', 'min(100%, 80px)'].flatMap((height) => [of({ height: '50%' }, { ...row, height }, 'height'), of({ height: 'calc(50% - 4px)' }, { display: 'block', height }, 'height'), of({ height: '50%' }, { display: 'grid', height }, 'height')]), Array(3).fill(['hug | 50%', 'hug | calc(50% - 4px)', '50% | ']).flat());
  same('…and of a parent with no height of its own that what holds it stretches, it is that share', ['50%', '100%'].map((height) => sizeFromCss('height', { height }, { display: 'block' }, { stretched: true }).value), ['50%', 'fill']);
  same('…growth and a basis come before it', [of({ flex: '1', width: '30%' }, row), of({ flex: '0 0 24px', width: '50%' }, row)], ['fill | ', '24px | ']);
  const calc = 'calc(100% - 8px)';
  same('a share in a calc() is said wherever it sizes the part, as a size or a basis, and is auto where the parent\'s height is its content\'s', [of({ width: calc }), of({ width: calc }, row), of({ width: calc }, grid), of({ flex: `0 0 ${calc}` }, row), of({ height: calc }, row, 'height'), of({ height: calc }, tall(row), 'height'), of({ flex: '1', width: calc }, row)],
    [`fill | ${calc}`, `hug | ${calc}`, `fill | ${calc}`, `${calc} | flex-basis: ${calc}`, 'hug | ', `fill | ${calc}`, 'fill | ']); }
// what a reader does not recognise is said with what it was taken for, never a default alone
{ const of = (own, up = { display: 'block' }, axis = 'width', at = {}) => { const r = sizeFromCss(axis, own, up, at); return [r.value, (/`([^`]+)`/.exec(r.lossy || '') || [])[1] ?? null].join(' | '); }, grid = { display: 'grid' }, h = (height) => ({ display: 'block', height });
  const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
  // (css-variables-1 §3: the fallback is the value only where the property is unset, which the declarations here do not say)
  const v = 'var(--w, 240px)', nested = 'var(--a, var(--b, 10px))';
  same('a size in a var() with a fallback is that size, said, in a row, a block and a basis', [of({ width: v }, row), of({ width: v }), of({ width: nested }, row), of({ flex: `0 0 ${v}` }, row), of({ flex: `0 0 ${nested}` }, row), of({ flex: `1 1 ${v}` }, row), of({ flex: '1 1 auto', width: v }, row)],
    [`${v} | ${v}`, `${v} | ${v}`, `${nested} | ${nested}`, `${v} | flex-basis: ${v}`, `${nested} | flex-basis: ${nested}`, `fill | flex-basis: ${v}`, `fill | width: ${v}`]);
  same('…one var() alone stays the length it names', [of({ width: 'var(--w)' }, row), of({ flex: '0 0 var(--w)' }, row)], ['var(--w) | ', 'var(--w) | ']);
  // (css-sizing-4 §stretch-fit-sizing: the size of its containing block, where that is definite)
  same('stretch fills, along a row, across it, in a block and a grid; down, only a parent whose height is its own, else said', [of({ width: 'stretch' }, row), of({ width: 'stretch' }, column), of({ width: 'stretch' }), of({ width: 'stretch' }, grid), of({ height: 'stretch' }, h('80px'), 'height'), of({ height: 'stretch' }, h('80px'), 'height', { stretched: true }), of({ height: 'stretch' }, { display: 'block' }, 'height')],
    [...Array(6).fill('fill | '), 'hug | stretch']);
  same('any other size not read is said, in every flow', ['contain', 'inherit', '-webkit-fill-available', 'env(--x, 1px)', 'calc-size(auto, size)', 'round(50%, 1px)'].flatMap((width) => [of({ width }, row), of({ width }), of({ width }, column), of({ width }, grid)]),
    ['contain', 'inherit', '-webkit-fill-available', 'env(--x, 1px)', 'calc-size(auto, size)', 'round(50%, 1px)'].flatMap((x) => [`hug | ${x}`, `fill | ${x}`, `fill | ${x}`, `fill | ${x}`]));
  same('…and none stated, or taken back, is not', [{}, { width: 'auto' }, { width: 'initial' }, { width: 'unset' }].flatMap((o) => [of(o, row), of(o)]), Array(4).fill(['hug | ', 'fill | ']).flat());
  same('a growth, a basis or a self-alignment not read is said', [of({ flex: 'var(--f)' }, row), of({ 'flex-grow': 'var(--g, 1)' }, row), of({ 'flex-basis': 'env(--b)' }, row), of({ flex: 'var(--f)', width: '20px' }, row), of({ 'align-self': 'var(--s)' }, column), of({ 'justify-self': 'var(--s)' }, grid)], ['hug | flex: var(--f)', 'hug | flex-grow: var(--g, 1)', 'hug | flex-basis: env(--b)', '20px | flex: var(--f)', 'hug | var(--s)', 'hug | var(--s)']);
  same('…and those that are read are not', ['none', 'auto', 'initial', 'unset', '0 1 auto', '0 0 content', '0 0 max-content', '1'].map((flex) => of({ flex }, row)), ['hug | ', 'fill | ', ...Array(5).fill('hug | '), 'fill | ']);
  // (css-values-4 §6.1.2: a viewport length is a length, so the height is definite: css2 §10.5)
  same('a height in per cent of a parent of any length is that share; of one whose height is not read, said', ['50vh', '100dvh', '20ch', 'calc(50vh - 10px)'].map((x) => of({ height: '50%' }, h(x), 'height')).concat([of({ height: '50%' }, h('var(--h, 80px)'), 'height'), of({ height: '50%' }, h('inherit'), 'height'), of({ height: '50%' }, h('max-content'), 'height'), of({ height: '50%' }, h('auto'), 'height')]),
    [...Array(4).fill('50% | '), 'hug | 50%', 'hug | 50%', 'hug | ', 'hug | ']); }
{ const { fillsFromCss } = await import('./rules.mjs'), img = (size, repeat) => { const r = fillsFromCss('', 'url("a.png")', {}, undefined, { size, repeat }), q = (xs = []) => xs.map((x) => (/`([^`]+)`/.exec(x) || [])[1]); return [r.fills, q(r.unread), q(r.unsaid)]; };
  const same = (name, got, want) => ok(name, JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got));
  // (css-backgrounds-3 §3.4: repeat-x is repeat no-repeat; round rescales the image and space sets it apart)
  same('an image is a tile only where it repeats both ways; any other repeat is said', ['repeat', 'repeat repeat', 'repeat-x', 'repeat-y', 'repeat no-repeat', 'round', 'space', 'repeat space'].map((r) => img('auto', r)),
    [...Array(2).fill([['IMAGE:TILE'], [], []]), ...['repeat-x', 'repeat-y', 'repeat no-repeat', 'round', 'space', 'repeat space'].map((r) => [[], [r], []])]);
  same('…one contained and repeated fits, its copies said; one that covers leaves no room for any', [img('contain', 'no-repeat'), img('contain', 'repeat'), img('contain', 'repeat-x'), img('cover', 'repeat')], [[['IMAGE:FIT'], [], []], [['IMAGE:FIT'], [], ['repeat']], [['IMAGE:FIT'], [], ['repeat-x']], [['IMAGE:FILL'], [], []]]);
  // (css-images-3 §3.4.3: a stop before an earlier one's place is moved up to it; Figma's run 0 to 1)
  const at = (kind, stops) => { const r = fillsFromCss('', `${kind}, ${stops})`, {}); return r.fills.length ? r.fills[0].stops.map((s) => s.position) : r.unread.length; }, R = 'rgb(255, 0, 0)', B = 'rgb(0, 0, 255)';
  same('a radial\'s stops are placed as a linear\'s: one turning back moved up, one past the ends said', ['radial-gradient(50% 50% at 50% 50%', 'linear-gradient(180deg'].flatMap((k) => [at(k, `${R} 60%, ${B} 20%`), at(k, `${R} 0%, ${B} 140%`), at(k, `${R} -10%, ${B} 100%`), at(k, `${R} 0%, ${B} 100%`)]), Array(2).fill([[0.6, 0.6], 1, 1, [0, 1]]).flat()); }
// how far a part shrinks, wherever its size, as css.mjs writes it, does not already say it: a sheet that states no size and
// leaves CSS's initial 1 hugs, and a hug is written `flex: none`, so the 1 is stated too (2026-12-23)
{ const R = await import('./rules.mjs'), of = (n, v) => (R.shrinkGiven ? R.shrinkFromCss(n, v) : 'none');
  ok('a flex-shrink is read where it is not what the size gives: 0 for a hug or a size, 1 for a fill',
    of(0, 'hug') === null && of(0, 40) === null && of(0, '25%') === null && of(1, 'fill') === null
    && of(1, 'hug') === 1 && of(1, 40) === 1 && of(1, '25%') === 1 && of(0, 'fill') === 0 && of(2, 'hug') === 2);
  // (what each number read off a sheet is written as again: nothing said stays `none`, so a contract from Figma and the one
  // read from its code say the same, and CSS's own initial, stated, stays a part that gives way)
  { const { declarations } = await import('./css.mjs'), initial = +JSON.parse((await import('node:fs')).readFileSync(new URL('./css-properties.json', import.meta.url), 'utf8')).initial['flex-shrink'];
    const again = (n) => { const f = R.shrinkFromCss(n, 'hug'); return [f, (declarations({ width: 'hug', ...(f !== null && { flexShrink: f }) }, { row: true, flow: true }, () => null).decls.find(([p]) => p === 'flex') || [])[1]]; };
    ok('a part that hugs with no flex-shrink said reads back with none; CSS\'s initial is said, and written so', initial === 1 && JSON.stringify([again(0), again(initial)]) === '[[null,"none"],[1,"0 1 auto"]]', JSON.stringify([initial, again(0), again(initial)])); }
  // the one table held to what css.mjs writes for each size
  const { declarations } = await import('./css.mjs'), flexOf = (width) => (declarations({ width }, { row: true, flow: true }, () => null).decls.find(([p]) => p === 'flex') || [])[1];
  ok('…as css.mjs writes each size along the flow', !!R.shrinkGiven && ['hug', 'fill', 40, '25%'].every((v) => R.shrinkGiven(v) === (flexOf(v) === 'none' ? 0 : +String(flexOf(v)).split(' ')[1])), JSON.stringify(['hug', 'fill', 40, '25%'].map(flexOf))); }
// covers from-code: css-flex-basis-shrink
ok('a basis written as a token, a calc() or zero: the token or calc() is the size, zero is none',
  size('width', { flex: '0 var(--size-6)' }, row) === 'var(--size-6)' && size('width', { flex: '0 0 calc(8px * 2)' }, row) === 'calc(8px * 2)' && size('width', { flex: '0 0 0px' }, row) === 'hug');
// 2026-12-11: Chrome serialises a written 0.0000625rem (a Figma frame 0.001 wide) as 6.25e-05rem, a number CSS Syntax 3
// §4.3.12 accepts; read as no length, it hugged, and design-size took the design's 0.001
ok('a length the browser serialises in scientific notation (6.25e-05rem, 1E3px, as a basis too) is that length, never a hug',
  size('width', { 'inline-size': '6.25e-05rem' }, row) === '6.25e-05rem' && size('height', { 'block-size': '1E3px' }, column) === '1E3px' && size('width', { flex: '0 0 6.25e-05rem' }, row) === '6.25e-05rem');
// covers from-code: css-percent-size
ok('across a flex row with no height, any percentage height is auto and stops the stretch', size('height', { height: '50%' }, row) === 'hug');
// covers from-code: size-hug size-fixed
ok('the outer box: inline-flex hugs, a block fills across and hugs down, and filling a frame that sets a width is that width',
  size('width', { display: 'inline-flex' }, {}, true) === 'hug' && size('width', { display: 'flex' }, {}, true) === 'fill' && size('height', { display: 'flex' }, {}, true) === 'hug'
  && size('width', { display: 'flex', 'inline-size': '100%' }, { display: 'block', width: '550px' }, true) === '550px');
// covers from-code: css-percent-size
ok('a percentage height of a parent whose height is its content\'s is auto, so hugs (css2 §10.5)', size('height', { height: '100%' }, { display: 'block' }) === 'hug');
// covers from-code: fill-in-grid
ok('a grid item is stretched both ways where its self-alignment is normal', size('width', {}, { display: 'grid' }) === 'fill' && size('height', { 'align-self': 'normal' }, { display: 'grid' }) === 'fill' && size('height', { 'align-self': 'start' }, { display: 'grid' }) === 'hug');

// covers from-code: layout-direction item-spacing padding main-align-start-center-end
ok('auto layout from flex: direction, gap along the flow (row-gap column-gap), padding\'s one to four values, alignment',
  JSON.stringify(layoutFromCss({ display: 'flex', 'flex-direction': 'column', gap: '4px 8px', padding: '1px 2px', 'justify-content': 'center' }))
    === '{"direction":"column","gap":"4px","padding":{"top":"1px","end":"2px","bottom":"1px","start":"2px"},"align":"center","crossAlign":"start"}'
  && layoutFromCss({ display: 'block' }) === null);
// the law, on one part: what css.mjs writes for a contract's layout reads back as that layout
{
  const e = { kind: 'container', layout: { direction: 'row', gap: 'Spacing/4', align: 'space-between', crossAlign: 'center', padding: { top: 'Spacing/2', end: 'Spacing/4', bottom: 'Spacing/2', start: 'Spacing/4' } } };
  const own = Object.fromEntries(declarations(e, { root: false, holds: true, row: true }, names).decls.map(([p, v]) => [p, v]));
  const back = layoutFromCss(own);
  // covers to-code,from-code: layout-direction padding item-spacing-auto cross-align
  ok('a layout written by css.mjs reads back the same, but for its gap: space-between drops it, as CSS would add it to the space',
    back.direction === 'row' && back.align === 'space-between' && back.crossAlign === 'center' && back.padding.end === 'var(--Spacing/4)' && back.gap === undefined);
}

// covers to-code: rotation
ok('Figma\'s rotation (counter-clockwise) is CSS\'s rotate the other way: 90 → rotate: -90deg',
  declarations({ kind: 'container', rotation: 90 }, { holds: false, row: true }, names).decls.some(([p, v]) => p === 'rotate' && v === '-90deg'));
// placement: what css.mjs writes for each constraint reads back as that constraint, its far offsets as written
{
  const back = (constraints, absolute) => placeFromCss(Object.fromEntries(declarations({ kind: 'container', position: 'absolute', constraints, absolute }, { holds: false, row: true }, names).decls.map(([p, v]) => [p, v])));
  const all = ['min', 'max', 'center', 'stretch'];
  // covers to-code,from-code: constraint-min constraint-max constraint-center constraint-stretch
  ok('every constraint CSS can say comes back from css.mjs\'s CSS: an edge, the far edge, the centre, both edges',
    all.every((h) => all.every((v) => { const b = back({ horizontal: h, vertical: v }, { x: 4, y: 8, end: 2, bottom: 6 }); return b.constraints.horizontal === h && b.constraints.vertical === v; })));
  {
    const css = declarations({ kind: 'container', position: 'absolute', constraints: { horizontal: 'center', vertical: 'center' }, absolute: { x: -52, y: 4 }, width: 48, height: 44 }, { holds: false, row: true, box: { width: 44, height: 44 } }, names).decls;
    const left = (css.find(([p]) => p === 'inset-inline-start') || [])[1], top = (css.find(([p]) => p === 'inset-block-start') || [])[1];
    const b2 = placeFromCss(Object.fromEntries(css.map(([p, v]) => [p, v])));
    // covers to-code,from-code: constraint-center
    ok('centred off the middle keeps its centre\'s distance from the parent\'s middle, rounded to whole px as Figma rounds it (x -52 on a 44 box at 48 wide: 50px before it), and reads back as centred', left === 'calc(round(50%, 1px) - 3.125rem)' && top === 'calc(round(50%, 1px) + 0.25rem)' && b2.constraints.horizontal === 'center' && b2.constraints.vertical === 'center');
  }
  {
    // its far edges say the centre's distance with no size: an icon in a box that fills (a library's toggleable icon button)
    const css = declarations({ kind: 'instance', position: 'absolute', constraints: { horizontal: 'center', vertical: 'center' }, absolute: { x: 8.3, y: 7.75, end: 7.7, bottom: 8.25 }, width: 'hug', height: 24 }, { holds: false, row: true, box: { width: 'fill', height: 'fill' } }, names).decls;
    const left = (css.find(([p]) => p === 'inset-inline-start') || [])[1], top = (css.find(([p]) => p === 'inset-block-start') || [])[1];
    // covers to-code: constraint-center
    ok('centred off the middle where its own size is no number: (x - end) / 2 from the exact middle, as its far edges say it; where it is, off the rounded middle', left === "calc(50% + 0.01875rem)" && top === "calc(round(50%, 1px) - 0.015625rem)");
  }
  {
    // an odd room (a 24 spinner in a button 61 wide: 19 and 18): where its own size is a number, its centre sits off the
    // parent's middle rounded to whole px (Figma's: figma-fact:centre-follows-rounded-middle), so 0 off round(50%, 1px),
    // which puts it at 19 in the 61 and where Figma moves it at any other size; where its own size is no number, the
    // parent's size is unknown, and it is half a pixel off the exact middle as its edges say (no-guess row 89)
    const at = (absolute, box, own = box ? 24 : 'hug') => Object.fromEntries(declarations({ kind: 'instance', position: 'absolute', constraints: { horizontal: 'center', vertical: 'center' }, absolute, width: own, height: own }, { holds: false, row: true, box }, names).decls);
    // covers to-code: constraint-center
    ok('centred in an odd room is written off the rounded middle where its size and its parent\'s are numbers, by its edges or the parent\'s size; else half a pixel off the exact middle as its edges say',
      at({ x: 19, y: -4, end: 18, bottom: -5 })['inset-inline-start'] === 'calc(50% + 0.03125rem)' && at({ x: 19, y: -4, end: 18, bottom: -5 })['inset-block-start'] === 'calc(50% + 0.03125rem)'
      && at({ x: 18, y: 8, end: 19, bottom: 8 })['inset-inline-start'] === 'calc(50% - 0.03125rem)'
      && at({ x: 19, y: 8 }, { width: 61, height: 41 })['inset-inline-start'] === 'round(50%, 1px)'
      && at({ x: 19, y: -4, end: 18, bottom: -5 }, null, 24)['inset-inline-start'] === 'round(50%, 1px)' && at({ x: 18, y: 8, end: 19, bottom: 8 }, null, 24)['inset-inline-start'] === 'calc(round(50%, 1px) - 0.0625rem)'
      && at({ x: 20, y: 8, end: 18, bottom: 8 })['inset-inline-start'] === 'calc(50% + 0.0625rem)' && at({ x: 19.5, y: 8, end: 18.5, bottom: 8 })['inset-inline-start'] !== '50%'
      // (its own size no number, the parent's and both edges are: its own the parent's less both edges, review of 758d54a4)
      && at({ x: 19, y: -4, end: 18, bottom: -5 }, { width: 61, height: 41 }, 'hug')['inset-inline-start'] === 'round(50%, 1px)' && at({ x: 18, y: 8, end: 19, bottom: 8 }, { width: 61, height: 41 }, 'hug')['inset-inline-start'] === 'calc(round(50%, 1px) - 0.0625rem)');
    // (a card's text, 112 tall at y 134 in a 379 main, bottom 133: its centre on the rounded middle, 190)
    ok('…a part 112 tall at 134 in a 379 parent (133 below) is on the rounded middle, round(50%, 1px), never calc(50% + 0.5px)', at({ x: 160, y: 134, end: 160, bottom: 133 }, null, 112)['inset-block-start'] === 'round(50%, 1px)');
    // what css.mjs writes, and Chrome's serialization of it (the length first: calc(-1.5px + round(50%, 1px))), read back as centred
    const back = (v) => placeFromCss({ position: 'absolute', 'inset-block-start': v, translate: '0 -50%' }).constraints.vertical;
    ok('…read back as centred, as written and as Chrome serializes it; a round() of anything else is no centre',
      ['round(50%, 1px)', 'calc(round(50%, 1px) - 0.0625rem)', 'calc(0.03125rem + round(50%, 1px))', 'calc(-1.5px + round(50%, 1px))', 'round(nearest, 50%, 1px)', '50%', 'calc(50% + 4px)'].every((v) => back(v) === 'center')
      && ['round(40%, 1px)', 'round(up, 50%, 1px)', 'calc(round(50%, 1px) + 10%)', 'calc(4px - round(50%, 1px))'].every((v) => back(v) !== 'center'));
  }
  const s = back({ horizontal: 'stretch', vertical: 'max' }, { x: 0, y: 228, end: 0, bottom: 0 });
  // covers to-code,from-code: constraint-stretch constraint-max
  ok('pinned to both side edges and the bottom: those insets as written, the point left to the caller', s.offsets.x === '0' && s.offsets.end === '0' && s.offsets.bottom === '0' && s.offsets.y === undefined);
  // covers from-code: css-fixed constraint-stretch constraint-max
  ok('in the flow is no placement; fixed is placed as absolute is; the inset shorthand reads as its four edges',
    placeFromCss({ position: 'relative' }) === null && placeFromCss({ position: 'fixed', inset: '0' }).constraints.horizontal === 'stretch' && placeFromCss({ position: 'absolute', inset: 'auto 0 0 auto' }).constraints.vertical === 'max');
  // covers from-code: constraint-center constraint-min
  ok('a transform\'s translateX(-50%) or translate3d centres as translate does; both edges beside a size of its own pin the near one (css2 §10.3.7)',
    placeFromCss({ position: 'absolute', left: '50%', transform: 'translateX(-50%)' }).constraints.horizontal === 'center'
    && placeFromCss({ position: 'absolute', top: '50%', transform: 'translate3d(0, -50%, 0)' }).constraints.vertical === 'center'
    && placeFromCss({ position: 'absolute', left: '0', right: '0', width: '24px' }).constraints.horizontal === 'min'
    && placeFromCss({ position: 'absolute', top: '50%', translate: 'none', transform: 'translateY(-50%)' }).constraints.vertical === 'center');
  // right to left (report a2920d15): the inline shift back is -50% by the direction's sign (CENTRE_SHIFT), read as centred
  // as written and with its spaces as Chrome keeps them; only on the inline axis, which alone has a direction
  {
    const { CENTRE_SHIFT, centredShift, topWords } = await import('./rules.mjs');
    const p = (translate, at = { 'inset-inline-start': 'round(50%, 1px)', 'inset-block-start': 'round(50%, 1px)' }) => placeFromCss({ position: 'absolute', ...at, translate }).constraints;
    // covers from-code: constraint-center
    ok('a centre\'s inline shift by the direction\'s sign reads back as centred; the same on the block axis, or any other sign, does not',
      p(`${CENTRE_SHIFT} -50%`).horizontal === 'center' && p(`${CENTRE_SHIFT} -50%`).vertical === 'center' && p(`${CENTRE_SHIFT} 0`).vertical === 'min'
      && p('calc(-50%*var(--inline-sign,1)) 0').horizontal === 'center' && p(`0 ${CENTRE_SHIFT}`).vertical !== 'center' && p('calc(50% * var(--inline-sign, 1)) 0').horizontal !== 'center'
      && p('calc(-50% * var(--other, 1)) 0').horizontal !== 'center' && !centredShift(CENTRE_SHIFT, false) && centredShift('-50%', false)
      && JSON.stringify(topWords(`${CENTRE_SHIFT} -50% 2px`)) === JSON.stringify([CENTRE_SHIFT, '-50%', '2px']));
  }
  // Figma's scale has no CSS constraint: its synonym is a share of the parent, written where the parent's size is a number
  const sc = Object.fromEntries(declarations({ kind: 'container', position: 'absolute', constraints: { horizontal: 'scale', vertical: 'min' }, absolute: { x: 25, y: 4 }, width: 50, height: 10 }, { holds: false, row: true, box: { width: 200, height: 40 } }, names).decls.map(([p, v]) => [p, v]));
  // covers to-code,from-code: constraint-scale
  ok('scale is written as shares of the parent (25 of 200 at 12.5%, 50 wide at 25%) and reads back as scale', sc['inset-inline-start'] === '12.5%' && sc['inline-size'] === '25%' && placeFromCss(sc).constraints.horizontal === 'scale');
}

// text: how it resizes is its sizes; its style is named by the declarations that say it
// covers from-code: text-autoresize-width-height text-autoresize-height text-autoresize-none
ok('a text that hugs its width grows both ways, one that hugs its height wraps at its width, one fixed both ways is none',
  autoResizeOf('hug', 'hug') === 'width_and_height' && autoResizeOf('fill', 'hug') === 'height' && autoResizeOf(120, 'hug') === 'height' && autoResizeOf(120, 40) === 'none' && autoResizeOf('fill', 40) === 'none');
// covers from-code: css-white-space
ok('pre is a text written never to wrap at any width but a filled one (css.mjs writes it at a hugging width, or a set one Figma says grows both ways)', writtenNowrap('pre') && !writtenNowrap('pre', false, true) && !writtenNowrap('pre-wrap') && !writtenNowrap('pre', true) && writtenNowrap('nowrap', false, true));
// covers from-code: truncation-ending
ok('an ellipsis cuts where the inline overflow alone is clipped (overflow-x), as where the shorthand is', JSON.stringify(linesFromCss({ 'white-space': 'nowrap', 'text-overflow': 'ellipsis', 'overflow-x': 'clip' })) === JSON.stringify({ maxLines: 1, truncate: true }) && linesFromCss({ 'white-space': 'nowrap', 'text-overflow': 'ellipsis', 'overflow-x': 'visible' }) === null);
// covers from-code: truncation-ending
ok('an ellipsis over words that wrap, their overflow hidden, is a cut at the box by no count of lines (Figma\'s truncation with no max lines, css.mjs); left visible, none', JSON.stringify(linesFromCss({ 'text-overflow': 'ellipsis', 'white-space': 'normal', overflow: 'hidden' })) === JSON.stringify({ truncate: true }) && linesFromCss({ 'text-overflow': 'ellipsis', 'white-space': 'normal', overflow: 'visible' }) === null);
ok('an ellipsis on one line is a cut under pre as under nowrap, only where the words hold no newline (pre cuts each line and shows them all)', (linesFromCss({ 'text-overflow': 'ellipsis', 'white-space': 'pre', overflow: 'hidden' }, 'a  b') || {}).maxLines === 1 && linesFromCss({ 'text-overflow': 'ellipsis', 'white-space': 'pre', overflow: 'hidden' }, 'a\nb') === null && JSON.stringify(linesFromCss({ 'text-overflow': 'ellipsis', 'white-space': 'pre-wrap', overflow: 'hidden' })) === JSON.stringify({ truncate: true }) && (linesFromCss({ 'text-overflow': 'ellipsis', 'white-space': 'nowrap', overflow: 'hidden' }, 'a\nb') || {}).maxLines === 1);
// covers from-code: css-white-space
ok('nowrap is the text\'s own only where it is written on the text: a loose text\'s parent saying it says nothing', writtenNowrap('nowrap') && !writtenNowrap('nowrap', true) && !writtenNowrap(null) && !writtenNowrap('normal'));
// covers to-code,from-code: text-autoresize-width-height
ok('a text written never to wrap grows both ways whatever size it states (a WIDTH_AND_HEIGHT text placed by scale), as css.mjs writes it',
  autoResizeOf(19, 24, true) === 'width_and_height' && Object.fromEntries(declarations({ kind: 'text', width: 19, height: 24, autoResize: 'width_and_height' }, {}, { token: (n) => `var(--${n})`, textStyle: always([]) }).decls)['white-space'] === 'nowrap');
{ const d = (e) => Object.fromEntries(declarations({ kind: 'text', width: 12, height: 12, ...e }, {}, { token: (n) => `var(--${n})`, textStyle: always([]) }).decls);
  // covers to-code,from-code: text-autoresize-height
  ok('a text that grows down at a height it states all the same keeps that height, its minimum its words\' own, and reads back as growing down; a fixed one, or one cut to lines, does not',
    d({ autoResize: 'height' })['min-block-size'] === 'fit-content' && d({ autoResize: 'height' })['block-size'] !== undefined && autoResizeOf(12, 12, false, growsDown(d({ autoResize: 'height' })['min-block-size'])) === 'height'
    && d({ autoResize: 'none' })['min-block-size'] === undefined && d({ autoResize: 'height', maxLines: 2, truncate: true })['min-block-size'] === undefined && d({ autoResize: 'height', height: 'hug' })['min-block-size'] === undefined
    && autoResizeOf(12, 12, false, growsDown('0.75rem')) === 'none' && !growsDown('max-content') && !growsDown('min-content')); }
{
  const styles = ['Label/md', 'Label/md-medium', 'Body/md'];
  const own = Object.fromEntries(tokenNames.textStyle('Label/md-medium'));
  // covers from-code: text-style
  ok('a text style is named by its declarations, never by a size two styles share', styleFromCss(own, styles, tokenNames.textStyle) === 'Label/md-medium'
    && styleFromCss({}, styles, tokenNames.textStyle) === null
    // (two styles whose declarations are the same: neither is named)
    && styleFromCss({ 'font-size': '14px' }, ['A', 'B'], () => [['font-size', '14px']]) === null && styleFromCss({ 'font-size': '14px' }, ['A'], () => [['font-size', '14px']]) === 'A');
  // (and the styles whose declarations the element's are: two names one property spells (`🌮 Body/M` beside `Body/M`)
  // are both the code's word, for its values to tell apart; none where it declares no size) (S2 F20)
  ok('namedStyles: every style whose declarations the element writes, the code\'s word for it, two of one spelling alike',
    JSON.stringify(namedStyles({ 'font-size': '14px' }, ['A', 'B', 'C'], (x) => [['font-size', x === 'C' ? '16px' : '14px']])) === '["A","B"]'
    && namedStyles({}, ['A'], () => [['font-size', '14px']]).length === 0);
}

// covers to-code,from-code: blend-standard
ok('a blend goes to mix-blend-mode in CSS\'s spelling and back in Figma\'s; normal is none', blendToCss('color_dodge') === 'color-dodge' && blendFromCss('color-dodge') === 'color_dodge' && blendFromCss(blendToCss('multiply')) === 'multiply' && blendFromCss('normal') === undefined && blendFromCss('') === undefined);

// covers from-code: constraint-stretch
ok('a size a variant takes back (unset, initial, revert) is no size of its own: pinned at both edges, the box stretches between them, as css.mjs writes a stretch over a sized base',
  ['unset', 'initial', 'revert', 'revert-layer', 'auto'].every((w) => placeFromCss({ position: 'absolute', 'inset-block-start': '0', 'inset-block-end': '0', 'block-size': w }).constraints.vertical === 'stretch')
  && placeFromCss({ position: 'absolute', 'inset-block-start': '0', 'inset-block-end': '0', 'block-size': '10rem' }).constraints.vertical === 'min');

{ // a vector's own outline (derive's paths) as a clip-path, its fill rule kept, read back as Chrome computes it
  const one = [{ windingRule: 'NONZERO', data: 'M 84 3.12 L 84 28 L 0 28 C 0 12.54 25.77 0 57.56 0 Z' }], odd = [{ windingRule: 'EVENODD', data: 'M 0 0 L 4 0 L 4 4 Z' }];
  // covers to-code,from-code: vector-shape
  ok('a vector\'s one path is a clip-path, even-odd said, and reads back the same', pathsToCss(one) === 'path("M 84 3.12 L 84 28 L 0 28 C 0 12.54 25.77 0 57.56 0 Z")' && pathsToCss(odd) === 'path(evenodd, "M 0 0 L 4 0 L 4 4 Z")'
    && JSON.stringify(pathsFromCss(pathsToCss(one))) === JSON.stringify(one) && JSON.stringify(pathsFromCss(pathsToCss(odd))) === JSON.stringify(odd) && JSON.stringify(pathsFromCss('path(nonzero, "M 0 0 Z")')) === '[{"windingRule":"NONZERO","data":"M 0 0 Z"}]');
  // covers from-code: vector-shape
  ok('…read only off a vector\'s box as the markup draws one (empty, hidden from readers), never a container a project clips', JSON.stringify(pathsOfBox({ clipPath: pathsToCss(one), ariaHidden: true, children: 0, text: '' }, 'graphic')) === JSON.stringify(one)
    && pathsOfBox({ clipPath: pathsToCss(one), ariaHidden: false, children: 0, text: '' }, 'graphic') === null && pathsOfBox({ clipPath: pathsToCss(one), ariaHidden: true, children: 2, text: '' }, 'graphic') === null && pathsOfBox({ clipPath: pathsToCss(one), ariaHidden: true, children: 0, text: 'Hi' }, 'graphic') === null && pathsOfBox(undefined) === null);
  // covers from-code: vector-shape
  ok('…and only where the design draws a vector there: never a container\'s box, nor an icon mark (data-icon)', pathsOfBox({ clipPath: pathsToCss(one), ariaHidden: true, children: 0, text: '' }, 'container') === null
    && pathsOfBox({ clipPath: pathsToCss(one), ariaHidden: true, children: 0, text: '', icon: true }, 'graphic') === null && pathsOfBox({ clipPath: pathsToCss(one), ariaHidden: true, children: 0, text: '' }) === null);
  ok('…an open path (no fill rule) or several none: no one clip says them; none and an inset read as no path', pathsToCss([{ windingRule: 'NONE', data: 'M 0 0 L 1 1' }]) === null && pathsToCss([...one, ...odd]) === null && pathsToCss([]) === null && pathsFromCss('none') === null && pathsFromCss('inset(0px)') === null);
  // what no one clip says (several paths, a rule of none, a vector that scales) as a mask of an SVG of them at the
  // vector's own size, stretched over the box, each path's rule kept, read back the same
  const ring = [{ windingRule: 'NONZERO', data: 'M 6 10 L 3 7 L 6 9 Z' }, { windingRule: 'NONE', data: 'M 15 0 L 0 0 L 0 15 Z M 1 14 L 14 14 L 14 1 Z' }];
  const mask = pathsToMask(ring, 15, 15);
  // covers to-code,from-code: vector-shape
  ok('several paths, one of no rule of its own, are a mask that reads back the same, off a vector\'s box only; its own size is its viewBox',
    JSON.stringify(pathsFromMask(mask)) === JSON.stringify(ring) && JSON.stringify(pathsOfBox({ maskImage: mask, ariaHidden: true, children: 0, text: '' }, 'graphic')) === JSON.stringify(ring)
    && pathsOfBox({ maskImage: mask, ariaHidden: true, children: 0, text: '' }, 'container') === null && decodeURIComponent(mask).includes("viewBox='0 0 15 15' preserveAspectRatio='none'")
    && JSON.stringify(pathsFromMask(pathsToMask(odd, 4, 4))) === JSON.stringify(odd));
  // a component's own mask on an instance scaled from it (main 14 by 24 at 10.5 by 18): its radii read in the box's
  // pixels, as the walk records the instance's ([10.5, 0, 1.5]), its paths the main's; unevenly scaled, no radius
  const flag = [{ windingRule: 'NONE', data: 'M 0 24 L 0 0 L 14 0 L 14 13 L 1.5 13 L 1.5 24 L 0 24 Z' }], fr = [[14, 0, 2], [14, 13, 2]];
  const fm = pathsToMask(roundPaths(flag, fr), 14, 24), fu = unroundPaths(pathsOfBox({ maskImage: fm, ariaHidden: true, children: 0, text: '' }, 'graphic'));
  ok('a mask stretched over a box of another size than its viewBox: its radii in the box\'s pixels, its paths the main\'s; unevenly, no radii',
    JSON.stringify(fu.paths) === JSON.stringify(flag) && JSON.stringify(radiiInBox(fu.vertexRadii, fm, 10.5, 18)) === '[[10.5,0,1.5],[10.5,9.75,1.5]]'
    && JSON.stringify(radiiInBox(fu.vertexRadii, fm, 14, 24)) === JSON.stringify(fr) && radiiInBox(fu.vertexRadii, fm, 10.5, 24) === null);
  // (round 6: inside a placed component, stretched or at its own size, the radii alone in box pixels and no paths, as the walk records an
  // instance's part; a self-drawn mask keeps its own paths and radii at any size; each side within 1/64 px, Chrome's layout unit)
  const fb = pathsOfBox({ maskImage: fm, ariaHidden: true, children: 0, text: '' }, 'graphic'), sq = [{ windingRule: 'NONZERO', data: 'M 0 0 L 14 0 L 14 24 L 0 24 Z' }];
  // (S2 a-epic: at its own size too, no paths inside a placed component, as the walk records none there at any size:
  // paths at one size and none at another made a reading's variant unset them, `paths: null`, which the second leg drew
  // as no mask at all, a box read back as a rectangle)
  ok('a placed component\'s mask over its box, stretched or at its own size: its radii in box pixels, no paths; self-drawn, paths and radii as drawn',
    JSON.stringify(maskOfBox(fb, fm, 10.5, 18, true)) === '{"arcs":true,"vertexRadii":[[10.5,0,1.5],[10.5,9.75,1.5]]}'
    && JSON.stringify(maskOfBox(fb, fm, 10.5, 24, true)) === '{"arcs":true}'
    && JSON.stringify(maskOfBox(fb, fm, 10.5, 18, false)) === JSON.stringify({ arcs: true, paths: flag, vertexRadii: fr })
    && JSON.stringify(maskOfBox(fb, fm, 14.005, 23.995, true)) === JSON.stringify({ arcs: true, vertexRadii: fr })
    && JSON.stringify(maskOfBox(sq, pathsToMask(sq, 14, 24), 14, 24, true)) === JSON.stringify({ arcs: false, paths: sq })
    && JSON.stringify(maskOfBox(sq, pathsToMask(sq, 14, 24), 7, 12, true)) === JSON.stringify({ arcs: false, paths: sq })
    && JSON.stringify(maskOfBox(sq, pathsToMask(sq, 14, 24), 7, 12, false)) === JSON.stringify({ arcs: false, paths: sq }) && maskOfBox(null, fm, 7, 12, true) === null);
  // (a placed component's mask with no arcs, stretched (a 14 px status glyph at 17.5), keeps the main's paths: with none,
  // its box read as no vector and design-shape filled it in, 2026-12-20)
  ok('a placed component\'s mask with no arcs stretched over its box keeps the main\'s paths',
    JSON.stringify(maskOfBox(sq, pathsToMask(sq, 14, 24), 7, 12, true)) === JSON.stringify({ arcs: false, paths: sq }), JSON.stringify(maskOfBox(sq, pathsToMask(sq, 14, 24), 7, 12, true)));
  // end to end, a status glyph as a placed component draws it: several paths of their own rules (a disc, its mark cut
  // out), no arcs, its mask written at 16 by 16 and laid out at 20 by 20 inside the instance: read back off the box,
  // the paths as drawn, each with its rule
  const glyph = [{ windingRule: 'NONZERO', data: 'M 8 0 L 16 8 L 8 16 L 0 8 Z' }, { windingRule: 'EVENODD', data: 'M 7 3 L 9 3 L 9 10 L 7 10 Z M 7 11 L 9 11 L 9 13 L 7 13 Z' }];
  const gm = pathsToMask(glyph, 16, 16), gb = pathsOfBox({ maskImage: gm, ariaHidden: true, children: 0, text: '' }, 'graphic');
  ok('a placed status glyph\'s mask of several paths and no arcs, laid out larger, reads back as its paths with their rules',
    JSON.stringify(maskOfBox(gb, gm, 20, 20, true)) === JSON.stringify({ arcs: false, paths: glyph }), JSON.stringify(maskOfBox(gb, gm, 20, 20, true)));
  // a third of 14 by 24 lays out 4.671875 by 8 (1/64 px steps), of 4 by 24 1.328125 by 8: even, though w/4·24 is
  // 7.969 (not within 0.01, nor the scales within 1e-3); a 1000-unit viewBox at 1000.5 by 1000 is uneven, though its
  // scales differ by under 1e-3 (half a pixel, many units)
  const sq1k = pathsToMask([{ windingRule: 'NONZERO', data: 'M 0 0 L 1000 0 L 1000 1000 L 0 1000 Z' }], 1000, 1000);
  const bar = pathsToMask([{ windingRule: 'NONZERO', data: 'M 0 0 L 4 0 L 4 24 L 0 24 Z' }], 4, 24);
  ok('a mask\'s scale reads each side within Chrome\'s 1/64 px layout unit: a third laid out on 64ths is even, half a pixel off is not',
    maskScale(fm, 4.671875, 8) === 4.671875 / 14 && JSON.stringify(maskOfBox(fb, fm, 4.671875, 8, true)) === '{"arcs":true,"vertexRadii":[[4.67,0,0.67],[4.67,4.34,0.67]]}'
    && maskScale(bar, 1.328125, 8) === 1.328125 / 4 && maskScale(sq1k, 1000.5, 1000) === null && maskScale(sq1k, 1000 + 1 / 64, 1000) === 1 && maskScale(sq1k, 500, 500) === 0.5);
  ok('…but never an open path of no rule (Figma fills none), nor at no set size; an arc\'s gradient mask is no path',
    pathsToMask([{ windingRule: 'NONE', data: 'M 0 0 L 1 1' }], 2, 2) === null && pathsToMask(one, 'Size/16', 16) === null && pathsToMask([], 2, 2) === null
    && pathsFromMask('conic-gradient(from 90deg, rgb(0, 0, 0) 180deg, rgba(0, 0, 0, 0) 0deg)') === null); }
{ // and css.mjs writes it where no clip says the paths: a scaled vector, several paths; a stroke it would cut stays unread
  const v = (o) => declarations({ kind: 'graphic', width: 15, height: 9, background: 'Fill/x', paths: [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 Z' }], ...o }, { holds: false, row: true }, names);
  const scaled = v({ constraints: { horizontal: 'scale', vertical: 'scale' } }), plain = v({}), stroked = v({ constraints: { horizontal: 'scale', vertical: 'scale' }, border: { color: 'Line/x', width: 1 } });
  // covers to-code: vector-shape constraint-scale
  ok('a vector that scales is masked by its paths, one drawn at its size clipped; one with a stroke neither, said unread',
    scaled.decls.some(([p, x]) => p === 'mask' && /^url\("data:image\/svg\+xml,.* 0 0 \/ 100% 100% no-repeat$/.test(x)) && !scaled.unread.some((u) => /^paths/.test(u))
    && plain.decls.some(([p]) => p === 'clip-path') && !plain.decls.some(([p]) => p === 'mask')
    && !stroked.decls.some(([p]) => p === 'mask' || p === 'clip-path') && stroked.unread.some((u) => /^paths/.test(u))); }

{ // a vertex radius at a join the outline passes through smoothly draws nothing (figma-fact:vertex-radius-circular-arc): left out, curves' handles giving the sides' directions
  const { roundingRadii } = await import('./rules.mjs');
  const p = (data) => [{ windingRule: 'NONZERO', data }];
  const smooth = p('M 0 0 C 5 0 10 5 10 10 C 10 15 5 20 0 20 Z'), kink = p('M 0 0 C 5 0 10 5 10 10 C 15 10 20 15 20 20 L 0 20 Z'), line = p('M 0 0 L 10 0 L 20 0.0001 L 20 10 Z');
  ok('roundingRadii: a radius at a smooth curve-to-curve join, or a near-straight one whose cut is under a hundredth of a px, is left out; one at a corner, at no vertex, or over paths not read is kept',
    roundingRadii(smooth, [[10, 10, 50]]).length === 0 && roundingRadii(kink, [[10, 10, 2]]).length === 1 && roundingRadii(line, [[10, 0, 5]]).length === 0
    && roundingRadii(line, [[20, 0, 5]]).length === 1 && roundingRadii(smooth, [[3, 3, 1]]).length === 1 && roundingRadii(p('M 0 0 X 1'), [[0, 0, 1]]).length === 1 && roundingRadii(undefined, [[0, 0, 1]]).length === 1);
  // (review of bf0f47a9: a vertex the paths also touch where no join is read, a second subpath's start, an implicit close, keeps its radius)
  ok('roundingRadii: …but kept where the paths touch the vertex at a point whose join is not read too',
    roundingRadii([...smooth, ...p('M 10 10 L 20 10 L 20 20 Z')], [[10, 10, 2]]).length === 1 && roundingRadii(p('M 10 10 C 15 10 20 15 20 20 L 0 20 Z'), [[10, 10, 2]]).length === 1
    && roundingRadii(p('M 10 10 L 20 10 L 20 20 L 10 10 Z'), [[10, 10, 2]]).length === 1);
  // (review of 316ef4dc: an arc is no side, a subpath after Z with no M is not read, and a radius not above 0 is no rounding to judge)
  ok('roundingRadii: …and kept over an arc, a subpath after Z with no M, or a radius not above 0',
    roundingRadii(p('M 0 0 L 10 0 A 5 5 0 0 1 20 0 L 20 20 Z'), [[10, 0, 3]]).length === 1
    && roundingRadii(p('M 10 10 L 20 10 L 20 20 L 0 20 L 0 10 L 10 10 Z L 10 0 L -5 0 L -5 10 L 10 10 Z'), [[10, 10, 3]]).length === 1
    && roundingRadii(smooth, [[10, 10, -1]]).length === 1); }

{ // 2026-12-11 (S2 F21): a vector's corners rounded vertex by vertex (derive's vertexRadii) drawn in its paths as arcs
  // (an arrow's tip, read back as square: left to code as path-radius), and read back off them
  const { roundPaths, unroundPaths, share } = await import('./rules.mjs');
  const tri = [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }], box = [{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 L 10 10 L 0 10 L 0 0 Z' }];
  const r = roundPaths(tri, [[7.5, 0, 1]]), rb = roundPaths(box, [[10, 0, 2], [0, 10, 3], [0, 0, 1]]);
  // covers to-code,from-code: vector-shape
  ok('a vector\'s rounded vertex is its two sides cut back by r / tan(θ/2) and joined by an arc of that radius, a closed path\'s first vertex too; read back, the vertex, radius and path are the design\'s',
    !!r && r[0].data === 'M 8.26822128 0.92186554 L 15 9 L 0 9 L 6.73177872 0.92186554 A 1 1 0 0 1 8.26822128 0.92186554 Z'
    && JSON.stringify(unroundPaths(r)) === JSON.stringify({ paths: tri, vertexRadii: [[7.5, 0, 1]] })
    && !!rb && rb[0].data === 'M 1 0 L 8 0 A 2 2 0 0 1 10 2 L 10 10 L 3 10 A 3 3 0 0 1 0 7 L 0 1 A 1 1 0 0 1 1 0 Z'
    && JSON.stringify(unroundPaths(rb)) === JSON.stringify({ paths: box, vertexRadii: [[10, 0, 2], [0, 10, 3], [0, 0, 1]] }));
  ok('…but no corner it cannot draw as Figma rounds it: cuts longer than a side, a vertex at no join of two straight sides, a closed path\'s first vertex Z alone comes back to, a straight vertex; and a path of no arc, or one no corner drew, reads back as none',
    roundPaths(box, [[10, 0, 6], [10, 10, 6]]) === null && roundPaths(box, [[5, 5, 1]]) === null && roundPaths([{ windingRule: 'NONZERO', data: 'M 0 0 L 10 0 L 10 10 Z' }], [[0, 0, 1]]) === null
    && roundPaths([{ windingRule: 'NONZERO', data: 'M 0 0 C 0 5 5 10 10 10 L 0 10 Z' }], [[10, 10, 1]]) === null && roundPaths([{ windingRule: 'NONZERO', data: 'M 0 0 L 5 0 L 10 0 L 10 10 Z' }], [[5, 0, 1]]) === null
    && unroundPaths(tri) === null && unroundPaths([{ windingRule: 'NONZERO', data: 'M 0 0 A 5 5 0 1 1 10 0 Z' }]) === null);
  // (review: cuts that use up a side leave a side of no length, whose direction no reading recovers; an arc of a project's
  // own, not tangent to its sides or bulging inward, is no corner; a subpath that carries on after Z, or a path with no M,
  // is refused, never thrown on; two subpaths each round their own)
  const two = [{ windingRule: 'NONZERO', data: 'M 0 0 L 4 0 L 4 4 L 0 0 Z M 10 0 L 14 0 L 14 4 L 10 0 Z' }];
  const r2s = roundPaths(two, [[4, 0, 0.5], [14, 4, 0.5]]);
  ok('…nor cuts that use up a side (a pill\'s), an arc no corner drew (not tangent, or bulging inward), a subpath after Z with no M; two subpaths each round their own corner and read back',
    roundPaths(box, [[0, 0, 5], [10, 0, 5], [10, 10, 5], [0, 10, 5]]) === null
    && unroundPaths([{ windingRule: 'NONZERO', data: 'M 1 0 L 8 0 A 7 7 0 0 1 10 2 L 10 10 L 0 10 L 0 0 L 1 0 Z' }]) === null
    && unroundPaths([{ windingRule: 'NONZERO', data: 'M 1 0 L 8 0 A 2 2 0 0 0 10 2 L 10 10 L 0 10 L 0 0 L 1 0 Z' }]) === null
    && roundPaths([{ windingRule: 'NONZERO', data: 'M 0 0 L 5 0 L 5 5 Z L 5 20 L 0 20 Z' }], [[5, 20, 1]]) === null && unroundPaths([{ windingRule: 'NONZERO', data: 'L 0 0 L 1 0 A 1 1 0 0 1 2 1 Z' }]) === null
    && !!r2s && JSON.stringify(unroundPaths(r2s)) === JSON.stringify({ paths: two, vertexRadii: [[4, 0, 0.5], [14, 4, 0.5]] }));
  const v = (o) => declarations({ kind: 'graphic', width: 15, height: 9, background: 'Fill/x', paths: tri, radius: 'mixed', vertexRadii: [[7.5, 0, 1]], ...o }, { holds: false, row: true }, names);
  const clipped = v({}), square = v({ vertexRadii: [[7.5, 0, 12]] }), stroked = v({ border: { color: 'Line/x', width: 1 } });
  // covers to-code: vector-shape
  ok('css.mjs draws a vector\'s rounded vertices in its clip, its radius and vertex radii taken; where they cannot be rounded, or no clip or mask draws its paths (a stroke it would cut), both said unread',
    clipped.decls.some(([p, x]) => p === 'clip-path' && / A 1 1 0 0 1 /.test(x)) && !clipped.unread.some((u) => /radius|vertexRadii/.test(u)) && !clipped.decls.some(([p]) => p === 'border-radius')
    && square.decls.some(([p, x]) => p === 'clip-path' && x === 'path("M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z")') && square.unread.some((u) => /^radius/.test(u)) && square.unread.some((u) => /^vertexRadii/.test(u))
    && !stroked.decls.some(([p]) => p === 'clip-path' || p === 'mask') && stroked.unread.some((u) => /^radius/.test(u)) && stroked.unread.some((u) => /^vertexRadii/.test(u)));
  // a share of the parent to six decimals of a percent (four moved a six-decimal length across the hundredth a reading rounds at)
  ok('a share of the parent is written to six decimals of a percent', share(1.655045, 39.231953) === '4.218615%' && share(5.7, 16) === '35.625%'); }

{ // a mirror (the snapshot's flip) is its own property, scale, as rotate is
  const d = (flip) => JSON.stringify(declarations({ kind: 'container', flip }, { holds: false, row: true }).decls);
  // covers to-code: flip
  ok('a horizontal mirror writes scale: -1 1, a vertical one 1 -1, none nothing', d('x') === '[["scale","-1 1"]]' && d('y') === '[["scale","1 -1"]]' && d(undefined) === '[]'); }

{ // 2026-11-22: a text with no style, its values in one form both ways, and each reading the inverse of its writing
  ok('a text\'s values from Figma are the form code reads them in', typeFromFigma({ fontSize: 12, fontFamily: 'Inter', fontStyle: 'Semi Bold', lineHeight: '16' }) === typeValue({ size: 12, lineHeight: 16, weight: 'semibold', family: 'Inter' })
    && typeFromFigma({ fontSize: 14, fontFamily: 'Inter', fontStyle: 'Bold Italic', lineHeight: '150%' }) === 'literal 14/150% bold italic Inter' && typeFromFigma({ fontSize: 14, fontFamily: 'Inter', fontStyle: 'Regular', lineHeight: 'auto' }) === 'literal 14/0 regular Inter');
  ok('…and its form parses back whole, the family last whatever it holds', JSON.stringify(typeOfValue('literal 14/21 bold italic Brand Sans Pro')) === JSON.stringify({ size: 14, lineHeight: 21, weight: 'bold', cssWeight: 700, italic: true, family: 'Brand Sans Pro' })
    && typeOfValue('literal 12/16 450 Inter') === null && typeOfValue('14/20 regular') === null && firstFamily('"Brand Sans Pro", sans-serif') === 'Brand Sans Pro');
  ok('…none without a size or face recorded, or a weight with no name', typeFromFigma({ lineHeight: '16' }) === null && typeFromFigma({ fontSize: 12, fontFamily: 'Inter', lineHeight: '16' }) === null && typeFromFigma({ fontSize: 12, fontStyle: 'Regular', lineHeight: '16' }) === null && typeFromFigma({ fontSize: 12, fontFamily: 'Inter', fontStyle: 'Wide', lineHeight: '16' }) === null);
  const face = (fontStyle) => typeFromFigma({ fontSize: 12, fontFamily: 'Inter', fontStyle, lineHeight: '16' });
  ok('…a face whose words are joined is read by them, and Roman is the regular one; an unknown face is still none', face('BoldItalic') === 'literal 12/16 bold italic Inter' && face('SemiBoldOblique') === 'literal 12/16 semibold italic Inter'
    && face('Roman') === 'literal 12/16 regular Inter' && face('Roman Italic') === 'literal 12/16 regular italic Inter' && face('Bold Italic') === 'literal 12/16 bold italic Inter' && face('Italic') === 'literal 12/16 regular italic Inter'
    && face('Display Bold') === null && face('BoldWide') === null && face('Bold Roman') === null);
  // covers to-code,from-code: letter-spacing-percent
  ok('letter spacing reads as derive says it, in the unit it was set in: px a number, a share of the size that share, a tightening one too, none of a 0', JSON.stringify([spacingFromFigma('0.28'), spacingFromFigma('2%', 14), spacingFromFigma('-2%', 12), spacingFromFigma('0%') ?? null, spacingFromFigma('0') ?? null]) === '[0.28,"2%","-2%",null,null]' && spacingFromCss('0.28px') === 0.28 && spacingFromCss('normal') === undefined);
  { const from = (await import('./rules.mjs')).spacingShare || (() => null), back = [['0.02em', true], ['-.015EM', true], ['0.02em'], ['2%', true], ['0.32px', true], ['0.02rem', true], ['0.02', true], ['0em', true], ['normal', true]].map(([v, own]) => from(v, own) ?? null);
    ok('…a share is written in em, and an em read back as the share of the text whose size it is of; never CSS\'s own percentage, which is of the space, nor a length', spacingToCss('2%') === '0.02em' && spacingToCss('-1.25%') === '-0.0125em' && spacingToCss(2) === undefined && JSON.stringify(back) === '["2%","-1.5%",null,null,null,null,null,null,null]', JSON.stringify(back)); }
  ok('…only a recorded auto is Auto: a line height not recorded (several in one text) is no value of 0',
    typeFromFigma({ fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular' }) === null && typeFromFigma({ fontSize: 12, fontFamily: 'Inter', fontStyle: 'Regular', lineHeight: 'auto' }) === 'literal 12/0 regular Inter');
  ok('…an underscore joins a face\'s words as a space does', face('Bold_Italic') === 'literal 12/16 bold italic Inter' && face('Semi_Bold') === 'literal 12/16 semibold Inter');
  // covers from-code: font-family
  ok('a family that holds a comma, a bracket or an escape reads back whole from the first a font-family names',
    firstFamily('"Foo, Bar", serif') === 'Foo, Bar' && firstFamily('"Odd (Pro", serif') === 'Odd (Pro' && firstFamily("'Odd) Pro', serif") === 'Odd) Pro'
    && firstFamily(JSON.stringify('Say "Hi"') + ', serif') === 'Say "Hi"' && firstFamily('"A\\\\B"') === 'A\\B' && firstFamily('A\\,B, serif') === 'A,B' && firstFamily('system-ui, serif') === 'system-ui');
  // covers from-code: font-family
  ok('a font called serif or Math, of the seven keywords Chrome quotes back, keeps its quotes, so it is never written as the generic; BlinkMacSystemFont\'s computed "system-ui" is system-ui',
    firstFamily('"serif", sans-serif') === '"serif"' && firstFamily("'Math'") === '"Math"' && firstFamily('serif') === 'serif' && firstFamily('"system-ui"') === 'system-ui');
  // covers to-code: font-family
  ok('a Figma family called as a CSS keyword is a font, quoted, never written as the generic',
    typeFromFigma({ fontSize: 14, lineHeight: '20', fontStyle: 'Regular', fontFamily: 'Fantasy' }) === 'literal 14/20 regular "Fantasy"' && familyToCss('"Fantasy"') === '"Fantasy"');
  ok('a font\'s name as a contract holds it and back is that name, a keyword\'s quoted; a keyword code wrote bare stays itself',
    ['Fantasy', 'Cursive', 'Math', 'System-UI', 'Brand Sans', 'Say "Hi"'].every((f) => familyNamed(familyValue(f)) === f && (f === 'System-UI' || firstFamily(familyToCss(familyValue(f))) === familyValue(f)))
      && familyValue('Fantasy') === '"Fantasy"' && familyValue('Brand Sans') === 'Brand Sans' && familyNamed('fantasy') === 'fantasy' && familyNamed(undefined) === undefined);
  // covers to-code,from-code: case-upper case-lower case-title case-small-caps case-small-caps-forced
  ok('case and decoration read back as written', CASE_ROWS.every(([w]) => { const [p, v] = textToCss(CASE_ROWS, w); return textFromCss(CASE_ROWS, { [p]: v, 'text-transform': p === 'text-transform' ? v : 'none' }) === w; })
    && textFromCss(DECORATION_ROWS, { 'text-decoration-line': 'underline line-through' }) === 'underline' && textFromCss(CASE_ROWS, { 'text-transform': 'none', 'font-variant-caps': 'normal' }) === undefined);
}
ok('a number read to two decimals is the same within half the last digit, at the edge too; a hundredth off is not, nor a word',
  sameAsRead(4.800000190734863, 4.8) && sameAsRead(7.815, 7.81) && !sameAsRead(7.816, 7.81) && !sameAsRead(4.81, 4.8) && !sameAsRead('4.8', 4.8));
ok('sameDecl: two declarations are the same only as written: two shares of one box by float noise are two (no-guess row 89; report 35a3674b had dropped the later)',
  !sameDecl({ v: '8.333331%' }, { v: '8.333334%', room: 32 }) && sameDecl({ v: 'unset' }, { v: 'unset' }) && sameDecl({ v: '8.333331%' }, { v: '8.333331%', room: 32 })
  && !sameDecl({ v: '2px' }, { v: '2.0001px', room: 32 }) && !sameDecl(undefined, { v: '1%', room: 4 }) && sameDecl(undefined, undefined));
// a radial gradient: Figma's ellipse taken back through the transform's inverse, as CSS's radii and centre in percentages;
// read back from Chrome's computed form (the middle left out) to the same transform; a turned one, an angular and a
// diamond are said, never guessed (2026-11-28)
{ const { gradientCss, fillsFromCss, radialOf } = await import('./rules.mjs');
  const stops = [{ position: 0, color: 'Brand/start' }, { position: 1, color: 'rgb(0 0 255 / 0.5)' }], col = (c) => (c.startsWith('rgb') ? c : `var(--${c.toLowerCase().replace('/', '-')})`);
  // (no-guess row 89: a linear one along an axis or a corner diagonal exactly is the same on any box; one near either, a
  // handle a thousandth off, is the angle its box gives, never snapped to the axis or the corner)
  { const g = (type, stops) => gradientCss({ type, angle: 180, transform: type === 'GRADIENT_RADIAL' ? [[1, 0, 0], [0, 1, 0]] : [[0, 1, 0], [-1, 0, 1]], stops }, { w: 100, h: 20 }, () => '#000000'), bare = [{ color: 'a' }, { color: 'b', position: 1 }];
    ok('a gradient with a stop of no recorded position, or no stops recorded, is written nowhere and said so, never NaN% nor another kind',
      JSON.stringify([g('GRADIENT_LINEAR', bare), g('GRADIENT_RADIAL', bare), g('GRADIENT_LINEAR', []), g('GRADIENT_RADIAL', undefined)]) === JSON.stringify([{ unread: ['background (a gradient recorded without a stop\'s position)'] }, { unread: ['background (a gradient recorded without a stop\'s position)'] }, { unread: ['background (a gradient recorded without its stops)'] }, { unread: ['background (a gradient recorded without its stops)'] }]), JSON.stringify([g('GRADIENT_LINEAR', bare), g('GRADIENT_RADIAL', bare), g('GRADIENT_LINEAR', []), g('GRADIENT_RADIAL', undefined)])); }
  { const lin = (t) => gradientCss({ type: 'GRADIENT_LINEAR', transform: t, stops }, { w: 100, h: 20 }, col).value || '';
    ok('a linear gradient exactly on an axis or a corner diagonal is said so; one near either takes its box\'s angle',
      /^linear-gradient\(180deg,/.test(lin([[0, 1, 0], [-1, 0, 1]])) && /^linear-gradient\(to bottom right,/.test(lin([[1, 1, 0], [-1, 1, 0.5]]))
      && /^linear-gradient\(179\.99deg,/.test(lin([[0.0005, 1, 0], [-1, 0.0005, 1]])) && /^linear-gradient\(168\.7deg,/.test(lin([[1, 1.0005, 0], [-1, 1, 0.5]])),
      [lin([[0.0005, 1, 0], [-1, 0.0005, 1]]), lin([[1, 1.0005, 0], [-1, 1, 0.5]])]); }
  const centred = gradientCss({ type: 'GRADIENT_RADIAL', transform: [[1, 0, 0], [0, 1, 0]], stops }, null, col);
  const off = [[1 / 0.75, 0, -(0.3 - 0.375) / 0.75], [0, 1 / 0.4, -(0.7025 - 0.2) / 0.4]];
  const placed = gradientCss({ type: 'GRADIENT_RADIAL', transform: off, stops }, null, col);
  const turned = gradientCss({ type: 'GRADIENT_RADIAL', transform: [[0.7071, 0.7071, 0], [-0.7071, 0.7071, 0.5]], stops }, null, col);
  // covers to-code: fill-radial gradient-stops
  ok('a radial gradient is CSS\'s ellipse at its centre in percentages; a turned one, an angular and a diamond are said',
    centred.value === 'radial-gradient(50% 50% at 50% 50%, var(--brand-start) 0%, rgb(0 0 255 / 0.5) 100%)'
    && placed.value === 'radial-gradient(37.5% 20% at 30% 70.25%, var(--brand-start) 0%, rgb(0 0 255 / 0.5) 100%)'
    && !turned.value && /turned/.test(turned.unread[0])
    && /angular/.test(gradientCss({ type: 'GRADIENT_ANGULAR', transform: [[1, 0, 0], [0, 1, 0]], stops }, null, col).unread[0])
    && /diamond/.test(gradientCss({ type: 'GRADIENT_DIAMOND', transform: [[1, 0, 0], [0, 1, 0]], stops }, null, col).unread[0]), JSON.stringify([centred, placed, turned]));
  const back = fillsFromCss(null, 'radial-gradient(37.5% 20% at 30% 70.25%, rgb(255, 0, 0) 0%, rgb(0, 0, 255) 100%)', null).fills[0];
  const mid = fillsFromCss(null, 'radial-gradient(50% 50%, rgb(255, 0, 0) 0%, rgba(0, 0, 255, 0.5) 100%)', null).fills[0];
  // covers from-code: fill-radial gradient-stops
  ok('…and read back from Chrome\'s computed radial to the transform whose ellipse it is, the middle left out too',
    back.type === 'GRADIENT_RADIAL' && JSON.stringify(radialOf(back.transform)) === JSON.stringify({ x: 30, y: 70.25, rx: 37.5, ry: 20 })
    && JSON.stringify(radialOf(mid.transform)) === JSON.stringify({ x: 50, y: 50, rx: 50, ry: 50 }) && mid.stops[1].color === 'rgba(0, 0, 255, 0.5)', JSON.stringify([back, mid])); }
// a literal colour in any of CSS's forms is a literal, never a token's name (review round 2, 2026-12-01): hex, the rgb and
// hsl functions, hwb, lab, lch, oklab, oklch, color(); a token's path never, nor a bare word, which a token may be called
// (review round 3: a variable named white or tan is a token, not CSS's named colour)
ok('a literal colour is recognised in every CSS form; a token name is not, a lowercase one like white or tan included',
  ['#f00', 'rgb(1 2 3)', 'rgba(1, 2, 3, 0.5)', 'hsl(0 100% 50%)', 'hwb(0 0% 0%)', 'lab(50% 40 59)', 'lch(52% 72 50)', 'oklab(0.6 0.2 0.1)', 'oklch(0.63 0.26 29)', 'color(display-p3 1 0 0)', 'RGB(1 2 3)', 'OKLCH(0.6 0.2 30)', 'color-mix(in oklch, red, blue)'].every(rawColour)
  && !['Icon/strong', 'Colour/Icon/Neutral/inverse', 'brand', 'Red', 'white', 'tan', ''].some(rawColour));
// spillingParts: a box that clips cuts what it holds, but not a part placed fixed (the viewport its containing block),
// nor one placed absolutely whose containing block lies outside it (no box positioned from the clipping box down to it)
{ const { spillingParts, clipsOverflow } = await import('./rules.mjs');
  const node = (id, o = {}, kids = []) => ({ id, ...o, kids });
  const t = { kids: (x) => x.kids, out: (x) => !!x.abs || !!x.fixed, fixed: (x) => !!x.fixed, positioned: (x) => !!x.abs || !!x.fixed || !!x.rel, within: always(false), clips: (x) => clipsOverflow(x.overflow) };
  const ids = (n) => spillingParts(n, t).map((x) => x.id).join();
  const tree = (cut, held) => node('holder', {}, [node('cut', { overflow: 'hidden', ...cut }, [node('in', held, [node('menu', { abs: true })]), node('pop', { fixed: true })])]);
  ok('spillingParts: a fixed part leaves a clipping box; an absolute one too where no box from that box down is positioned, never where one is',
    ids(tree({}, {})) === 'menu,pop' && ids(tree({ rel: true }, {})) === 'pop' && ids(tree({}, { rel: true })) === 'pop' && clipsOverflow('visible clip') && clipsOverflow('auto') && !clipsOverflow('visible')); }
// a gap below 0 lies between two children: the later one's margin on the side the flow comes from, or the earlier one's on
// the side it goes to; each read, a reversed flow's by its own sides, and two pulls on one gap said, never one taken for both
{ const read = (dir, next, first) => { const l = layoutFromCss({ display: 'flex', 'flex-direction': dir }, next, first); return [l.gap, l.pulled]; };
  const reversed = declarations({ kind: 'container' }, { row: true, reversed: true, pull: -8, flow: true }, names).decls.map(([p, v]) => [p, v]);
  const both = layoutFromCss({ display: 'flex' }, { 'margin-inline-start': '-8px' }, { 'margin-inline-end': '-4px' });
  // covers from-code: negative-gap
  ok('a pull back is read from the end side too: an earlier child\'s end margin, a reversed flow\'s sides swapped as css.mjs writes them',
    [read('row', {}, { 'margin-inline-end': '-8px' }), read('row', {}, { 'margin-right': '-8px' }), read('row-reverse', { 'margin-inline-end': '-8px' }), read('row-reverse', { 'margin-right': '-8px' })].every((x) => x.join() === '-8px,margin-inline-end') && read('row-reverse', Object.fromEntries(reversed)).join() === '-0.5rem,margin-inline-end'
    && [read('column', {}, { 'margin-bottom': '-8px' }), read('column-reverse', { 'margin-block-end': '-8px' })].every((x) => x.join() === '-8px,margin-block-end') && read('row-reverse', {}, { 'margin-left': 'var(--space-n)' }).join() === 'var(--space-n),margin-inline-start');
  ok('...the later child\'s start as before, its end margin no gap of this one, and both sides pulled said', read('row', { 'margin-left': '-8px' }).join() === '-8px,margin-inline-start' && read('row', { 'margin-inline-end': '-8px' }).join() === ',' && read('row', { 'margin-inline-start': '4px' }, { 'margin-inline-end': '4px' }).join() === ','
    && both.gap === undefined && /margin-inline-end/.test(both.lossy)); }
// covers parity: padding
{ const l = layoutFromCss({ display: 'flex', 'flex-direction': 'row', 'padding-block': '4px 6px', 'padding-inline': '8px 12px' });
  ok('layoutFromCss reads logical padding, block and inline, as top bottom and start end', l && l.padding && l.padding.top === '4px' && l.padding.bottom === '6px' && l.padding.start === '8px' && l.padding.end === '12px'); }
{ // 2026-12-11 (S2 F25): a vector no clip or mask draws, an open path or a stroke along it, is an SVG of its paths: which
  // ones (rules.mjs vectorAsSvg), and the sheet's fill and stroke on it (css.mjs `vector`), its corners in the markup's paths
  const { vectorAsSvg } = await import('./rules.mjs');
  const open = [{ windingRule: 'NONE', data: 'M 0 4 L 10 0 L 20 4' }], tri = [{ windingRule: 'NONZERO', data: 'M 7.5 0 L 15 9 L 0 9 L 7.5 0 Z' }];
  const g = (o) => ({ kind: 'graphic', width: 20, height: 9, ...o });
  // covers to-code: vector-shape
  ok('an open path, or a stroke along a path an SVG strokes as Figma does (an open one\'s whatever it records, a closed one\'s centred), is drawn as an SVG; a closed fill alone stays a clip',
    vectorAsSvg(g({ paths: open })) && vectorAsSvg(g({ paths: open, border: { color: 'Line/x', width: 2, align: 'outside' } })) && vectorAsSvg(g({ paths: tri, background: 'Fill/x', border: { color: 'Line/x', width: 1, align: 'center' } }))
    && !vectorAsSvg(g({ paths: tri, background: 'Fill/x' })) && !vectorAsSvg({ kind: 'graphic', width: 20, height: 9 }));
  ok('…but not a closed path stroked inside or outside, a shadow, a gradient or several stroke paints, sides of their own, paths of two fill rules, a vector that scales, or a path a quote would break; nor one radius for every vertex (review: no box\'s border-radius rounds a path), nor an open path beside a filled one (one fill rule)',
    !vectorAsSvg(g({ paths: tri, border: { color: 'Line/x', width: 1 } })) && !vectorAsSvg(g({ paths: tri, border: { color: 'Line/x', width: 1, align: 'outside' } }))
    && !vectorAsSvg(g({ paths: open, shadow: 'Shadow/x' })) && !vectorAsSvg(g({ paths: open, border: { color: 'GRADIENT_LINEAR', width: 1 } })) && !vectorAsSvg(g({ paths: open, border: { color: ['Line/x', 'Line/y'], width: 1 } }))
    && !vectorAsSvg(g({ paths: open, border: { color: 'Line/x', width: [1, 0, 1, 0] } })) && !vectorAsSvg(g({ paths: [...open, { windingRule: 'EVENODD', data: 'M 0 0 L 1 0 L 1 1 Z' }] }))
    && !vectorAsSvg(g({ paths: open, radius: 4 })) && !vectorAsSvg(g({ paths: [...open, ...tri] })) && vectorAsSvg(g({ paths: open, radius: 0 }))
    && !vectorAsSvg(g({ paths: open, constraints: { horizontal: 'scale', vertical: 'min' } })) && !vectorAsSvg(g({ paths: [{ windingRule: 'NONE', data: 'M 0 0 L "1 0' }] })) && !vectorAsSvg(g({ paths: open, width: 'fill' })));
  const d = (o) => declarations(g(o), { vector: true, holds: false, row: true }, names), at = (x, p) => (x.decls.find(([k]) => k === p) || [])[1];
  const line = d({ paths: open, border: { color: 'Line/x', width: 2, cap: 'round', dash: [4, 2] } }), tip = d({ paths: tri, background: 'Fill/x', radius: 'mixed', vertexRadii: [[7.5, 0, 1]], border: { color: 'Line/x', width: 1, align: 'center' } }), bare = d({ paths: open });
  ok('css.mjs gives an SVG vector its fill and stroke as the path\'s (fill none where it has none, the stroke\'s width, ends and dashes), its fill rule only where Figma records one, and no box paint, clip or mask; its rounded corners the markup\'s, never said unread',
    at(line, 'fill') === 'none' && /var\(/.test(at(line, 'stroke')) && at(line, 'stroke-width') === '2px' && at(line, 'stroke-linecap') === 'round' && at(line, 'stroke-dasharray') === '4px 2px' && at(line, 'fill-rule') === undefined
    && /var\(/.test(at(tip, 'fill')) && at(tip, 'fill-rule') === 'nonzero' && !tip.unread.some((u) => /radius|vertexRadii|paths/.test(u))
    && ![line, tip].some((x) => x.decls.some(([k]) => /^(background|clip-path|mask|outline|box-shadow|border(-|$))/.test(k)))
    && at(bare, 'stroke') === 'none' && at(bare, 'fill') === 'none' && !bare.unread.length
    && !d({ paths: open, border: { color: 'Line/x', width: 1, cap: 'none' } }).unread.length && d({ paths: open, border: { color: 'Line/x', width: 1, cap: 'arrow_lines' } }).unread.some((u) => /^border\.cap/.test(u)));
}
// noPaintEither: a paint cleared on one side, unrecorded on the other
ok('a paint cleared on one side and unrecorded on the other is no paint either way; two cleared or two paints are no such pair',
  noPaintEither(CLEARED, null) && noPaintEither(undefined, CLEARED) && !noPaintEither(CLEARED, CLEARED) && !noPaintEither(CLEARED, 'Fill/red') && !noPaintEither(null, undefined));

// (2026-12-11, S2 NG-b review: no scale mode taken for an image, no type crossed for a prop)
{ const col = itself;
  ok('an image fill is drawn at the size its mode says (FILL cover, FIT contain, TILE repeat); a crop or a mode not recorded is said, never cover',
    /cover/.test(fillCss(['IMAGE:FILL'], null, col).value || '') && /contain/.test(fillCss(['IMAGE:FIT'], null, col).value || '') && /repeat/.test(fillCss(['IMAGE:TILE'], null, col).value || '')
    && !fillCss(['IMAGE:CROP'], null, col).value && fillCss(['IMAGE:CROP'], null, col).unread.some((u) => /CROP/.test(u)) && fillCss(['IMAGE'], null, col).unread.some((u) => /scale mode/.test(u)));
  const read = (size) => fillsFromCss(null, 'url("x.png")', { w: 10, h: 10 }, (c) => !c, { size, repeat: 'no-repeat' });
  ok('an image read back at cover is FILL, at contain FIT; at auto, CSS\'s initial, or a length, no Figma mode: said, never FILL',
    read('cover').fills[0] === 'IMAGE:FILL' && read('contain').fills[0] === 'IMAGE:FIT' && !read('auto').fills.length && read('auto').unread.some((u) => /auto/.test(u)) && !read('10px 10px').fills.length);
  const lib = { props: { title: { type: 'string', figma: 'Title' } } };
  const drawnBoth = { props: { Title: { type: 'boolean', figma: 'Title' }, TitleText: { type: 'string', figma: 'Title' } } }, drawnBool = { props: { Title: { type: 'boolean', figma: 'Title' } } };
  ok('a combination\'s prop is the drawing\'s of its own type and spelling: a boolean of the same name is never the string, nor one in another case', JSON.stringify(inWordsOf(lib, drawnBoth)({ title: 'a' })) === '{"TitleText":"a"}' && JSON.stringify(inWordsOf(lib, drawnBool)({ title: 'a' })) === '{"title":"a"}' && JSON.stringify(inWordsOf(lib, { props: { T: { type: 'string', figma: 'TITLE' } } })({ title: 'a' })) === '{"title":"a"}'); }
// (a field the contract leaves out is a gap in the one shape, never a value taken for it: toolkit-standard §D 15)
{ const names = { token: (x) => `var(--${x})`, textStyle: always([]) };
  const say = (o) => declarations({ kind: 'container', width: 10, height: 10, position: 'absolute', constraints: { horizontal: 'min', vertical: 'min' }, absolute: { x: 1, y: 2 }, ...o }, {}, names);
  const at = (r) => ((r.unstated || {}).gaps || []).map((g) => g.at).join(), has = (r, p) => r.decls.some(([k]) => k === p);
  const cases = [
    [{ absolute: { y: 2 } }, 'absolute.x', 'inset-inline-start'], [{ absolute: { x: 1 } }, 'absolute.y', 'inset-block-start'],
    [{ constraints: { horizontal: 'max', vertical: 'min' } }, 'absolute.end', 'inset-inline-end'],
    [{ constraints: { horizontal: 'min', vertical: 'stretch' } }, 'absolute.bottom', 'inset-block-end'],
    [{ constraints: { horizontal: 'center', vertical: 'min' }, absolute: { y: 2 } }, 'absolute.x', 'inset-inline-start'],
    [{ border: { color: 'Line/x' } }, 'border', 'border-width'], [{ background: ['IMAGE'] }, 'background', 'background'],
  ];
  const wrong = cases.filter(([o, field, prop]) => { const r = say(o); return at(r) !== field || has(r, prop) || !r.unread.some((u) => u.startsWith(`${field} (`)) || JSON.stringify(r.unstated.assisted) !== '{}'; });
  ok('a field the contract does not record (an inset, a stroke\'s weight, an image\'s scale mode) is a gap, its property not written; a paint CSS cannot draw is none, nor is a whole part',
    !wrong.length && !say({}).unstated && !say({ background: ['VIDEO'] }).unstated && say({ background: ['VIDEO'] }).unread.length === 1, JSON.stringify(wrong)); }
{ const R = await import('./rules.mjs'), f = R.fillCss({ type: 'HOLOGRAM' }, {}, (c) => `var(--${c})`);
  ok('a paint of a type not known is said by its type, never read as a colour of that name', f.value === undefined && /a hologram paint/.test(f.unread.join()));
  const t = (lineHeight) => R.typeFromFigma({ fontSize: 14, fontFamily: 'Brand Sans', fontStyle: 'Regular', lineHeight });
  ok('a share of the size is read and written as that share, whole or not, and parses back', /14\/150% /.test(t('150%')) && R.typeOfValue(t('128.57%')).lineHeight === '128.57%' && R.typeValue(R.typeOfValue(t('128.57%'))) === t('128.57%') && R.looksLikeValue(t('150%')) && R.typeOfValue(t('21')).lineHeight === 21, t('150%'));
  const from = R.leadingFromCss || (() => null), css = [['1.5'], ['.9'], ['1.42857'], ['150%', true], ['1.5em', true], ['150%'], ['1.5em'], ['21px'], ['1.5rem'], ['normal'], ['0'], ['calc(1em + 2px)', true], [null]];
  ok('…and back from CSS: a number wherever it is from, a percentage or an em only where the element says it itself, no other', css.map((a) => from(...a) ?? '-').join() === '150%,90%,142.86%,150%,150%,-,-,-,-,-,-,-,-', css.map((a) => from(...a) ?? '-').join());
  ok('a line height recorded as 0 is no Auto', t('0') === null && t('0%') === null && /14\/0 /.test(t('auto')) && /14\/20 /.test(t('20'))); }
// (a drop shadow Figma shows behind a see-through box, showShadowBehindNode: an outer box-shadow "is clipped inside the
// border-box of the element", https://www.w3.org/TR/css-backgrounds-3/#shadow-shape; a text's or a path's is not clipped,
// https://www.w3.org/TR/css-text-decor-3/#text-shadow-property)
{ const said = (o, behind = true, type = 'DROP_SHADOW', kind = 'container') => declarations({ kind, width: 10, height: 10, ...o, shadow: { layers: [{ type, x: 0, y: 2, blur: 4, spread: 0, color: '#000000', ...(behind !== null && { showShadowBehindNode: behind }) }] } }, {}, names).unread.filter((u) => u.startsWith('shadow.showShadowBehindNode (')).length;
  const solid = (o) => ({ background: { type: 'SOLID', color: '#ffffff', ...o } });
  // covers to-code: shadow-behind-node
  ok('a drop shadow shown behind a box CSS clips it from is said where the fill may be seen through: none, a token, a translucent or blended colour',
    [{}, { background: 'Surface/x' }, { background: '#ffffff80' }, { background: 'rgba(0, 0, 0, 0.5)' }, solid({ opacity: 0.5 }), solid({ blendMode: 'MULTIPLY' }), solid({ color: 'Surface/x' }), { background: ['Surface/x', '#ffffff80'] }].every((o) => said(o) === 1), JSON.stringify(said({})));
  ok('…and not where the fill hides it, where Figma does not show it, on an inner shadow, or on a text, whose shadow CSS draws behind it',
    [{ background: '#ffffff' }, solid(), solid({ opacity: 1, blendMode: 'NORMAL' }), { background: ['#ffffff', 'Surface/x'] }].every((o) => said(o) === 0) && said({}, false) === 0 && said({}, null) === 0 && said({}, true, 'INNER_SHADOW') === 0 && said({}, true, 'DROP_SHADOW', 'text') === 0);
  const line = (background, tokenAlpha) => declarations({ kind: 'container', width: 10, height: 10, background, shadow: { layers: [{ type: 'DROP_SHADOW', x: 0, y: 2, blur: 4, spread: 0, color: '#000000', showShadowBehindNode: true }] } }, {}, { ...names, tokenAlpha }).unread.find((u) => u.startsWith('shadow.showShadowBehindNode (')) || '';
  ok('a fill bound to a token hides the shadow where the token is opaque in every theme, is see-through where it is not in one, and is said as not known where its colour does not resolve',
    line('Surface/x', { 'Surface/x': 1 }) === '' && /see-through/.test(line('Surface/x', { 'Surface/x': 0.5 })) && /not known: the alpha of "Surface\/x"/.test(line('Surface/x', {})));
  const { tokenAlphaOf } = (await import('../snapshot/projects.cjs')).default, two = (a, b, more) => tokenAlphaOf({ collections: { c: { modes: ['Light', 'Dark'], values: { Light: { x: a, n: 4 }, Dark: { x: b, n: 4 } } }, ...more } });
  ok('the settings\' tokenAlpha: each colour token\'s least alpha in any theme, none for one that does not resolve in a theme, that a theme gives no value, or whose collections disagree',
    two('#ffffff', '#000000').x === 1 && two('#ffffff', 'rgb(0 0 0 / 0.5)').x === 0.5 && !('x' in two('#ffffff', { color: { variable: 'gone', collection: 'c' }, opacity: 50 })) && two('#ffffff', { color: '#000000', opacity: 50 }).x === 0.5
    && !('x' in two('#ffffff', undefined)) && !('x' in tokenAlphaOf({ collections: { c: { modes: ['Light', 'Dark'], values: { Light: { x: '#ffffff' } } } } })) && !('n' in two('#ffffff', '#000000')) && !('x' in two('#ffffff', '#000000', { d: { modes: ['One'], values: { One: { x: '#00000080' } } } }))); }
// (a blur that grows across the layer: blur() takes one standard deviation, https://www.w3.org/TR/filter-effects-1/#funcdef-filter-blur)
// covers to-code: progressive-blur
ok('a layer or background blur that grows across the box is said, and no blur of one radius is written for it', ['LAYER_BLUR', 'BACKGROUND_BLUR'].every((type) => { const r = declarations({ kind: 'container', width: 10, height: 10, shadow: { layers: [{ type, blur: 12, blurType: 'PROGRESSIVE', startRadius: 2, startOffset: { x: 0.5, y: 0 }, endOffset: { x: 0.5, y: 1 } }] } }, {}, names); return r.unread.some((u) => /^shadow \(a progressive (layer|background) blur/.test(u)) && !r.decls.some(([p]) => /filter/.test(p)); }));
{ const { blurLayers, shadowLayers } = await import('./from-code-looks.mjs'), { unsaidSource } = await import('./from-code-type.mjs');
  // covers from-code: progressive-blur
  ok('a blur faded by a mask, the closest a page comes to one that grows, is read as the even blur it is, and the mask is said',
    JSON.stringify(blurLayers('none', 'blur(8px)')) === JSON.stringify([{ type: 'BACKGROUND_BLUR', blur: 16 }]) && /mask-image/.test(JSON.stringify(new Function(`return ${unsaidSource()}`)()({ maskImage: 'linear-gradient(rgb(0, 0, 0), rgba(0, 0, 0, 0))' }, {}, {}))));
  // (no gap to name: a box-shadow states Figma's false, its default, and no box-shadow states true)
  // covers from-code: shadow-behind-node
  const read = await shadowLayers([{ inset: false, x: 0, y: 2, blur: 8, spread: 0, color: 'rgb(0, 0, 0)' }], (c) => c);
  ok('a box-shadow is read as a drop shadow never marked as shown behind its box', read.layers.length === 1 && read.layers[0].type === 'DROP_SHADOW' && read.layers[0].showShadowBehindNode !== true); }
console.log(`${n}/${n} passed`);
