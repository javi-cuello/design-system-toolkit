#!/usr/bin/env node
// node tools/parity/test-values.mjs — from the toolkit root.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { saysNothing } from '../component-contract/fixtures/page-stand-ins.mjs';
import { walkPage } from '../component-contract/from-code-page.mjs';
import { figmaWeight, weightName, WEIGHTS, sideStrokes, insetStrokeVars, insetStroke, parseColour, parseGradient } from './values.mjs';

let n = 0;
const ok = (name, cond) => { n++; assert.ok(cond, name); console.log('ok', name); };

// covers probe: font-weight
// covers parity: font-style-name font-weight
ok('every name either project used maps to its CSS weight',
  [['Thin', 100], ['ExtraLight', 200], ['Light', 300], ['Regular', 400], ['Medium', 500],
    ['SemiBold', 600], ['Bold', 700], ['ExtraBold', 800], ['Black', 900]].every(([s, w]) => figmaWeight(s) === w));
// covers probe: font-weight
ok('the spaced spelling reads the same as the unspaced one',
  figmaWeight('Semi Bold') === 600 && figmaWeight('Extra Light') === 200 && figmaWeight('Extra Bold') === 800);
// A weight variable may hold the name in lower case: one library's four
// Font/Weight variables are `regular`, `medium`, `semibold`, `bold`.
// covers probe: font-weight
ok('a weight variable\'s lower-case name reads the same as the style\'s',
  figmaWeight('semibold') === 600 && figmaWeight('regular') === 400 && figmaWeight('extra bold') === 800);
ok('an unknown style is undefined, never a guessed 400',
  [undefined, null, '', 'Roman', 600, 'constructor', 'toString', 'hasOwnProperty'].every((s) => figmaWeight(s) === undefined));
// covers probe: font-weight
ok('the DTCG format\'s aliases read as it says, hyphenated or not',
  figmaWeight('Book') === 400 && figmaWeight('Demi Bold') === 600 && figmaWeight('ultra-bold') === 800 && figmaWeight('Heavy') === 900 && figmaWeight('Extra Black') === 950);
ok('a weight goes back to its first name', weightName(400) === 'regular' && weightName('600') === 'semibold' && weightName(950) === 'extrablack' && weightName(450) === undefined);
ok('the table cannot be changed by a caller', Object.isFrozen(WEIGHTS));

// a stroke on some sides, read back from the rings css.mjs writes for it (Chrome's computed form)
{
  const c = 'rgb(1, 2, 3)';
  const inside = sideStrokes([`${c} 0px 1px 0px 0px inset`, `${c} -2px 0px 0px 0px inset`, `${c} 0px -1px 0px 0px inset`, `${c} 2px 0px 0px 0px inset`]);
  // covers probe: box-shadow
  // covers parity: stroke-inside stroke-per-side
  ok('inset rings shifted toward the middle are the inside stroke on each side', JSON.stringify(inside.sides) === '{"top":1,"end":2,"bottom":1,"start":2}' && inside.align === 'inside');
  const outside = sideStrokes([`${c} 0px -1px 0px 0px`, `${c} 3px 0px 0px 0px`]);
  // covers probe: box-shadow
  // covers parity: stroke-outside stroke-per-side
  ok('outer rings shifted out are the outside stroke', JSON.stringify(outside.sides) === '{"top":1,"end":3,"bottom":0,"start":0}' && outside.align === 'outside');
  // covers probe: box-shadow
  ok('a shadow with blur or a ring all round is no stroke on some sides, and of two colours only the first is taken',
    sideStrokes([`${c} 0px 2px 8px 0px`]) === null && sideStrokes([`${c} 0px 0px 0px 1px inset`]) === null
    && JSON.stringify(sideStrokes([`${c} 0px 1px 0px 0px inset`, `rgb(9, 9, 9) 0px -1px 0px 0px inset`]).used) === '[0]');
  // covers probe: box-shadow
  ok('a clear layer beside a shadow or a ring that draws is no stroke, and black is not clear',
    sideStrokes(['rgba(0, 0, 0, 0) 0px 1px 0px 0px', `${c} 0px 2px 8px 0px`]) === null
    && JSON.stringify(sideStrokes(['rgba(0, 0, 0, 0) 0px 1px 0px 0px inset', `${c} 0px -1px 0px 0px inset`]).used) === '[1]'
    && sideStrokes(['rgb(0, 0, 0) 0px 1px 0px 0px']).sides.bottom === 1);
  // a stroke whose colour token is transparent (Carbon's Transparent), drawn by css.mjs as the shadow's only layer
  const clearRing = sideStrokes(['rgba(255, 255, 255, 0) 0px -1px 0px 0px inset']);
  // covers probe: box-shadow
  // covers parity: stroke-inside stroke-per-side
  ok('a shadow of clear side rings alone is the stroke, its clear colour kept',
    clearRing && clearRing.sides.bottom === 1 && clearRing.colour === 'rgba(255, 255, 255, 0)' && clearRing.align === 'inside');
  // covers probe: box-shadow
  ok('a colour Chrome keeps as oklch is read whole, its zeros not taken for lengths', sideStrokes(['oklch(0 0 0) 0px 1px 0px 0px inset']).sides.top === 1 && sideStrokes(['oklch(0 0 0) 0px 1px 0px 0px inset']).colour === 'oklch(0 0 0)');
}

// the tokens an inset stroke was written with: where two hold its value, the one the code meant
{
  const v = insetStrokeVars('inset 0 0 0 var(--stroke-2) var(--colour-stroke-neutral-selected)');
  // covers probe: box-shadow
  // covers parity: stroke-inside var-color var-float
  ok('an inset stroke names the token its width and its colour were written with', v.width[0] === '--stroke-2' && v.colour[0] === '--colour-stroke-neutral-selected');
  { const v = insetStrokeVars('inset 0 calc(-1 * var(--stroke-3)) 0 0 var(--colour-stroke-neutral-selected)'), w = insetStrokeVars('inset var(--stroke-1) 0 0 0 var(--c)');
    ok('a one-side stroke names its width and colour too, on the near or far side', v && v.width[0] === '--stroke-3' && v.colour[0] === '--colour-stroke-neutral-selected' && w && w.width[0] === '--stroke-1' && w.colour[0] === '--c'
      && insetStrokeVars('inset 0 -1px 0 0 var(--divider), inset 0 0 0 var(--stroke-1) var(--c)').colour[0] === '--c'); }
  { const v = insetStrokeVars('0 var(--stroke-1) 0 0 var(--colour-stroke-neutral-soft)', { outside: true }), w = insetStrokeVars('0 4px 8px 0 var(--shadow)', { outside: true }), x = insetStrokeVars('inset 0 0 0 var(--a) var(--b), 0 var(--c) 0 0 var(--d)', { outside: true }), ring = insetStrokeVars('0 0 0 var(--ring-width) var(--ring)');
    ok('an outside stroke (not inset) names its width and colour where the border is outside; an elevation does not; an inset ring is first; an outer ring otherwise (a focus ring) names none', v && v.width[0] === '--stroke-1' && v.colour[0] === '--colour-stroke-neutral-soft' && w === null && x.colour[0] === '--b' && ring === null); }
  // covers probe: box-shadow
  ok('a stroke beside another shadow is found among the layers', insetStrokeVars('0 1px 2px var(--shadow), inset 0 0 0 var(--stroke-1) rgb(0, 0, 0)').width[0] === '--stroke-1' && !insetStrokeVars('0 1px 2px var(--shadow), inset 0 0 0 var(--stroke-1) rgb(0, 0, 0)').colour.length);
  // covers probe: box-shadow
  ok('a shadow that is no inset stroke names none', insetStrokeVars('0 1px 2px var(--shadow)') === null && insetStrokeVars('inset 0 1px 0 var(--stroke-1) red') === null && insetStrokeVars(null) === null);
}

// shadow layers between paint orders: Figma lists the bottom first, box-shadow the top first (2026-11-28)
{ const { shadowOrder } = await import('./values.mjs');
  const fig = [{ c: 'bottom' }, { c: 'top' }];
  // covers parity: shadow-multiple
  ok('Figma\'s bottom-first effects are box-shadow\'s top-first list reversed, as a copy', JSON.stringify(shadowOrder(fig)) === JSON.stringify([{ c: 'top' }, { c: 'bottom' }]) && fig[0].c === 'bottom' && JSON.stringify(shadowOrder([])) === '[]'); }
// (Chrome hands a length below 1e-4 back in exponent form; CSS Syntax 3 §4.3.13 lets a number carry one)
ok('an inset stroke of a width in exponent form is that width, never -5', JSON.stringify(insetStroke('rgb(1, 2, 3) 0px 0px 0px 6.25e-05px inset')) === '{"width":0.0000625,"colour":"rgb(1, 2, 3)"}');
// report 9ecd8d67: values worked by hand from https://www.w3.org/TR/css-color-4/ (hslToRgb, hwbToRgb)
{
  const read = (cases) => cases.filter(([s, want]) => JSON.stringify(parseColour(s)) !== JSON.stringify(want)).map(([s]) => `${s} read ${JSON.stringify(parseColour(s))}`).join('; ');
  const all = (name, cases) => { const wrong = read(cases); ok(wrong ? `${name}: ${wrong}` : name, !wrong); };
  all('a colour in percentage rgb, hsl or hwb is read as its channels', [
    ['rgb(100% 0% 0%)', [255, 0, 0, 1]], ['rgb(77% 5% 13%)', [196, 13, 33, 1]], ['rgba(100%, 0%, 50%, 0.5)', [255, 0, 128, 0.5]], ['rgb(255 0% none / 50%)', [255, 0, 0, 0.5]],
    ['hsl(0 100% 50%)', [255, 0, 0, 1]], ['hsl(210 40% 50%)', [77, 128, 179, 1]], ['HSLA(120, 100%, 25%, 25%)', [0, 128, 0, 0.25]], ['hsl(240deg 100 50 / none)', [0, 0, 255, 0]],
    ['hsl(-120 100% 50%)', [0, 0, 255, 1]], ['hsl(0.5turn 100% 50%)', [0, 255, 255, 1]], ['hsl(200grad 100% 50%)', [0, 255, 255, 1]], ['hsl(3.14159265rad 100% 50%)', [0, 255, 255, 1]],
    ['hwb(120 0% 0%)', [0, 255, 0, 1]], ['hwb(0 20% 40%)', [153, 51, 51, 1]], ['hwb(0 100% 100% / .5)', [128, 128, 128, 0.5]],
    ['hwb(0 65% 85%)', [111, 111, 111, 1]], ['hsl(2 50% 75%)', [223, 162, 159, 1]]]);
  ok('a gradient stop in hwb is its colour, and its place its own', JSON.stringify((parseGradient('linear-gradient(180deg, hwb(0 0% 0%) 10%, rgb(0 0 0) 100%)') || {}).stops || null).includes('255,0,0'));
  all('a channel or an alpha past its range is the end of the range', [['rgb(300 0 0)', [255, 0, 0, 1]], ['rgb(120% -5% 0%)', [255, 0, 0, 1]], ['rgb(0 0 0 / 150%)', [0, 0, 0, 1]], ['hsl(0 -20% 50%)', [128, 128, 128, 1]]]);
  all('a colour CSS cannot read, or one in a form not read here, is null, never a wrong colour', ['rgb(100%, 0, 0)', 'rgb(none, 0, 0)', 'rgb(10deg 0 0)', 'hsl(210, 0.5, 0.5)', 'hsl(50% 50% 50%)', 'hsl(0 10deg 50%)', 'hwb(0, 0%, 0%)', 'hsl(0 0% 0% / 1turn)',
    'hsl(var(--brand))', 'hsl(calc(1 * 2) 0% 0%)', 'rgb(from red r g b)', 'lab(50% 40 59)', 'lch(52% 72 50)', 'color(display-p3 1 0 0)', 'red', 'hsl(1e400 100% 50%)'].map((s) => [s, null]));
}
// a function sent to a page is its text alone: what walkPage sends is caught, and run with nothing around it
{
  let sent; await walkPage({ call: (tab, fn, args) => { sent = args; }, named: [], drawnHere: saysNothing, L: {} });
  const run = (name, arg) => { try { return JSON.stringify(vm.runInNewContext(`(${sent.find((x) => typeof x === 'string' && x.includes(`function ${name}(`))})`, {})(arg)); } catch (e) { return `threw ${e.message}`; } };
  const inset = run('insetStroke', 'hwb(0 0% 0%) 0px 0px 0px 1px inset'), sides = run('sideStrokes', ['rgb(1, 2, 3) 0px 1px 0px 0px inset']);
  const name = 'a stroke is read in the page by the function sent there, with nothing of its file around it', right = inset === '{"width":1,"colour":"hwb(0 0% 0%)"}' && sides === '{"colour":"rgb(1, 2, 3)","align":"inside","sides":{"top":1,"end":0,"bottom":0,"start":0},"used":[0]}';
  ok(right ? name : `${name}: ${inset}; ${sides}`, right);
}
console.log(`\n${n} passed`);
