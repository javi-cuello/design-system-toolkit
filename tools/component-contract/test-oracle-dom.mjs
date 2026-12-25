#!/usr/bin/env node
// tools/component-contract/oracle-dom.mjs: phase 2's outside oracle. Its pure parts on contracts written here (the
// combinations, a token in its modes, a text style's bound fields, the comparison on a page reading given by hand), then
// in Chrome on the contract editor's sample library: every sample component measured, and a mutation of the rendered
// sheet (a padding, a fill, a part hidden) each turned into its row, so the oracle is shown to see what it claims to.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { argsFor, forcedOn, combosOf, resolver, textStyleOf, expected, compareOne, comboOfVariant, measureComponent, matches, boxesOf, variantOf, stageOf, figmaPixels, readPage, PROPS, judge, lengthOf, mixOf, pageOnlySaid } from './oracle-dom.mjs';
import { cssSaid, ASKED, CSS_ONLY, UNSEEN } from '../parity/page-only.mjs';
import { namer, partSeg, toCss, HOUSE } from './to-code.mjs';
import { expand, variantDefaults } from './layers.mjs';
import { modesAt } from './rules.mjs';
import { ELEMENT } from './site.mjs';
import { projectFaces } from './faces.mjs';
import { face } from './fixtures/face.mjs';
import { cssName } from '../tokens/names.mjs';
import { findChrome, launch, pool, call } from '../shared/cdp.mjs';

let n = 0;
const ok = (name, cond, why = '') => { n++; assert.ok(cond, `${name}${why ? `\n${why}` : ''}`); console.log('ok', name); };

{ // --pixels' Figma reads: a 429 sent again after its Retry-After by the shared rule, its body let go; the token in the header
  const sent = [], naps = [], cancelled = [];
  const answers = { nodes: { '1:1': { document: { id: '1:1', type: 'COMPONENT_SET', children: [{ id: '1:2', name: 'Size=S' }] } } }, images: { '1:2': 'https://img/1' } };
  const fetch = async (url, init) => { sent.push([url, init.headers['X-Figma-Token']]); return sent.length % 2 ? { status: 429, headers: { get: (k) => (k === 'retry-after' ? '3' : null) }, body: { cancel: async () => { cancelled.push(url); } } } : { status: 200, ok: true, json: async () => answers }; };
  const px = figmaPixels('K', 'tok', { fetch, sleep: async (ms) => { naps.push(ms); } });
  ok('figmaPixels: children read after a 429 waited out', JSON.stringify(await px.children('1:1')) === '[{"id":"1:2","name":"Size=S"}]');
  ok('…images too', (await px.images(['1:2']))['1:2'] === 'https://img/1');
  ok('…each 429 waited by its Retry-After, its body cancelled, the token in the header', naps.length === 2 && naps.every((x) => x >= 3500 && x < 6500) && /* (spread by up to 3 s: figma-rest's limited) */ cancelled.length === 2 && sent.every(([, t]) => t === 'tok'));
  const days = figmaPixels('K', 'tok', { fetch: async () => ({ status: 429, headers: { get: (k) => (k === 'retry-after' ? '9000' : null) } }), sleep: async () => {} });
  ok('…one asking hours is said, naming what it read', await days.images(['1:2', '1:3']).catch((e) => /429 reading the images of 1:2, 1:3: rate limited; Figma asks for 3 h/.test(e.message)));
}

/* ── the combinations a contract expands to ── */
{
  const c = { props: { size: { type: 'enum', values: ['lg', 'sm'], default: 'lg' }, on: { type: 'boolean', default: false }, label: { type: 'string', default: 'x' } },
    anatomy: { root: { kind: 'container' } }, variants: [{ when: { size: 'sm' }, set: {} }, { when: { on: true }, set: {} }], invalid: [{ size: 'sm', on: true }] };
  const all = combosOf(c);
  ok('combinations: every prop a layer is chosen by, across its values, less the invalid', all.length === 3 && !all.some((m) => m.size === 'sm' && m.on), JSON.stringify(all));
}

/* ── a token under a part's modes ── */
const TOKENS = { collections: {
  Theme: { modes: ['Light', 'Dark'], values: { Light: { 'bg/base': '#ffffff', 'text/base': '#111111' }, Dark: { 'bg/base': '#000000', 'text/base': '#eeeeee' } } },
  Space: { modes: ['Mode 1'], values: { 'Mode 1': { 'space/2': 8 } } },
  Type: { modes: ['A', 'B'], values: { A: { 'family/body': 'Inter' }, B: { 'family/body': 'Roboto' } } },
}, textStyles: [{ name: 'Body', family: 'Old', weight: 'SemiBold', size: 14, lineHeight: 1.5, letterSpacing: 0, bound: { fontFamily: { collection: 'Type', name: 'family/body' } }, authored: { lineHeight: { unit: 'PIXELS', value: 20 }, letterSpacing: { unit: 'PERCENT', value: 10 } } }] };
{
  const v = resolver(TOKENS);
  ok('a token resolves in its collection\'s first mode, Figma\'s default', v('bg/base') === '#ffffff' && v('space/2') === 8);
  ok('a token resolves in the mode a part sets on its axis', v('bg/base', { theme: 'dark' }) === '#000000');
  // covers oracle: var-modes
  ok('a token in each of its modes, for the mode check', JSON.stringify(v.modes('bg/base')) === JSON.stringify({ Light: '#ffffff', Dark: '#000000' }));
  const t = textStyleOf(TOKENS, 'Body', v);
  // covers oracle: line-height-px letter-spacing-percent font-weight bound-text-fields text-style var-string
  ok('a text style: authored px line height, % letter spacing in px, weight by name, a bound family by its variable', t.lineHeight === 20 && Math.abs(t.letterSpacing - 1.4) < 1e-9 && t.weight === 600 && t.family === 'Inter', JSON.stringify(t));
  // (another library's collection of a local one's name: the binding's own variable, told by its key or its collection's entry; one an older release leaves untold keeps the style's own)
  const twin = (b, plugin) => { const k = { _meta: { plugin }, collections: { T: { modes: ['A'], values: { A: { s: 16 } }, keys: { s: 'kn' } }, 'T (remote)': { remote: true, modes: ['A'], values: { A: { s: 20 } }, keys: { s: 'kf' } } }, textStyles: [{ name: 'B', family: 'X', weight: 400, size: 9, bound: { fontSize: { name: 's', ...b } } }] }; return textStyleOf(k, 'B', resolver(k)).size; };
  ok('…a bound size by its own variable, where two collections hold its name', JSON.stringify([twin({ collection: 'T (remote)' }, '0.148.2'), twin({ collection: 'T', key: 'kf' }, '0.148.1'), twin({ collection: 'T' }, '0.148.2'), twin({ collection: 'T' }, '0.134.0')]) === '[20,20,16,9]');
  const lit = textStyleOf(TOKENS, 'literal 13/18 500 Arial');
  // covers oracle: font-size font-family
  // a face held by its fields as derive writes it, a word's variable as { token } (derive.cjs textBindings): the typed family
  // beside one is that family, even where a variable has its name
  const T2 = { collections: { Type: { modes: ['A'], values: { A: { 'family/body': 'Inter', Arial: 'Georgia', lead: 18, style: 'Semi Bold' } } } }, textStyles: [] };
  const faced = (typography) => { const x = expected({ props: {}, variants: [], anatomy: { root: { kind: 'container' }, w: { kind: 'text', parent: 'root', typography: { fontSize: 14, fontWeight: 600, ...typography } } } }, {}, { value: resolver(T2), tokens: T2 }).parts.w; return [x.fontFamily, x.lineHeight, x.facts && x.facts.fontStyle]; };
  // covers oracle: bound-text-fields
  ok('a bound family, line height and style name are read through their variables, a typed family as itself', JSON.stringify([faced({ fontFamily: { token: 'family/body' }, lineHeight: { token: 'lead' }, fontStyle: { token: 'style' } }), faced({ fontFamily: 'Arial', lineHeight: { token: 'lead' } })]) === JSON.stringify([['Inter', 18, 'Semi Bold'], ['Arial', 18, undefined]]), JSON.stringify([faced({ fontFamily: { token: 'family/body' }, lineHeight: { token: 'lead' }, fontStyle: { token: 'style' } }), faced({ fontFamily: 'Arial', lineHeight: { token: 'lead' } })]));
  // covers oracle: letter-spacing-percent letter-spacing-px line-height-percent
  const tracked = (typography, letterSpacing) => { const x = expected({ props: {}, variants: [], anatomy: { root: { kind: 'container' }, w: { kind: 'text', parent: 'root', typography, letterSpacing } } }, {}, { value: resolver(T2), tokens: T2 }).parts.w; return [x.lineHeight ?? null, x.letterSpacing ?? null]; }, plain = { fontFamily: 'Arial', fontSize: 20, fontWeight: 600, lineHeight: '150%' };
  ok('a share of the size is held to the px it comes to at that size, a line height and a letter spacing alike, a tightening one too; px are px', JSON.stringify([tracked(plain, '2%'), tracked({ ...plain, fontSize: 'lead', lineHeight: 24 }, '-5%'), tracked(plain, 1)]) === '[[30,0.4],[24,-0.9],[30,1]]', JSON.stringify([tracked(plain, '2%'), tracked({ ...plain, fontSize: 'lead', lineHeight: 24 }, '-5%'), tracked(plain, 1)]));
  ok('a plain family is the family\'s own name with nothing bound beside it, though a variable has its name', faced({ fontFamily: 'Arial' })[0] === 'Arial' && faced({ fontFamily: { token: 'Arial' } })[0] === 'Georgia', JSON.stringify(faced({ fontFamily: 'Arial' })));
  ok('a font called as a CSS keyword is measured by its name, without the quotes the contract holds it in', faced({ fontFamily: '"Fantasy"' })[0] === 'Fantasy', JSON.stringify(faced({ fontFamily: '"Fantasy"' })));
  const words = ['literal 14/20 semibold italic Brand Sans', 'literal 16/150% extralight Inter', 'literal 12/0 bold Inter', 'literal 12/16 450 Inter', 'literal 12/16 wide Inter'].map((w) => { const t = textStyleOf(TOKENS, w); return t && [t.size, t.lineHeight, t.weight, t.family]; });
  ok('…its weight by name as the contract writes it, or by number where none names it; a share is the px of its size, Auto none, a name the table lacks no record', JSON.stringify(words) === '[[14,20,600,"Brand Sans"],[16,24,200,"Inter"],[12,null,700,"Inter"],[12,16,450,"Inter"],null]', JSON.stringify(words));
  const faces = ['Semi Bold', 'BoldItalic', 'Light Oblique', 'Italic', 500, '650', 'Wide'].map((weight) => textStyleOf({ textStyles: [{ name: 'B', family: 'X', size: 9, weight }] }, 'B').weight);
  ok('a style\'s weight by its face\'s name as every reader takes one, its slant aside, or by its number', JSON.stringify(faces) === '[600,700,300,400,500,650,null]', JSON.stringify(faces));
  ok('a literal text style is read from its words', lit.size === 13 && lit.lineHeight === 18 && lit.weight === 500 && lit.family === 'Arial');
}

/* ── what only CSS states: the contract's words against computed values, each in the form its specification computes it to ── */
const CSS_PART = (e) => ({ props: {}, variants: [], anatomy: { root: { kind: 'container', layout: { direction: 'row' }, width: 220, height: 120, color: '#00ff00' }, p: { kind: 'container', parent: 'root', order: 0, ...e } } });
const cssPage = (css = {}, over = {}) => {
  const base = { box: { x: 0, y: 0, w: 100, h: 40 }, inParent: { x: 0, y: 0 }, shown: true, display: 'flex', direction: 'row', gap: { row: 0, column: 0 }, padding: { top: 0, end: 0, bottom: 0, start: 0 }, radius: [0, 0, 0, 0], background: [0, 0, 0, 0],
    border: [0, 0, 0, 0], borderColour: [null, null, null, null], shadows: [], outline: null, color: [0, 0, 0, 1], fontSize: 16, lineHeight: 20, fontWeight: 400, fontFamily: 'Inter', letterSpacing: 0, opacity: 1 };
  return { view: { vw: 1000, vh: 800, rem: 16 }, root: { ...base, box: { x: 0, y: 0, w: 220, h: 120 }, padding: { top: 10, end: 10, bottom: 10, start: 10 }, css: { color: 'rgb(0, 255, 0)' } },
    parts: [{ chain: 'p', own: true, ...base, css: { color: 'rgb(0, 0, 0)', 'box-sizing': 'border-box', position: 'static', 'flex-shrink': '1', ...css }, ...over }] };
};
/* The part's rows and what is said unread, for a contract's part and a page's computed values. */
const held = (e, css, over = {}, beside = null) => {
  const spec = CSS_PART(e), page = cssPage(css, over); if (beside) { spec.anatomy.q = { kind: 'container', parent: 'root', order: 1 }; page.parts.push({ ...cssPage().parts[0], chain: 'q', ...beside }); }
  const { parts, unread } = expected(spec, {}, { value: resolver(TOKENS), tokens: TOKENS });
  const colours = { '#ff0000': [1, 0, 0, 1], '#0000ff': [0, 0, 1, 1], '#ffffff': [1, 1, 1, 1], '#111111': [17 / 255, 17 / 255, 17 / 255, 1] };
  const rows = compareOne(parts, page, { p: ['p'], q: ['q'] }, colours, { at: 'x', value: resolver(TOKENS), unread }).filter((r) => /\/p\b/.test(r.at));
  return { rows: rows.map((r) => r.at.replace('x/p.', '')), unread: Object.keys(unread), all: rows };
};
/* The same drawn is no row and nothing unread; `said`, what is said of a form the page cannot show; another value is that field's row alone. */
const facts = (name, e, same, other, { field = Object.keys(e).find((k) => k !== 'kind'), said = null, over = {}, overOther = over } = {}) => {
  const a = held(e, same, over), b = held(e, other, overOther);
  ok(name, !a.rows.length && (said ? a.unread.length === 1 && said.test(a.unread[0]) : !a.unread.length) && b.rows.join() === field, JSON.stringify({ a, b }));
};
const each = (names, v) => Object.fromEntries(names.map((k, i) => [k, Array.isArray(v) ? v[i] : v]));
const E4 = (x) => ['top', 'right', 'bottom', 'left'].map((k) => x.replace('*', k)), C4 = (x) => ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map((k) => x.replace('*', k));
const LINE = { border: [3, 3, 3, 3], borderColour: Array(4).fill([1, 0, 0, 1]) };
// covers oracle: css-border-style
facts('a border\'s style is held on each side it draws (CSS Backgrounds 3 §3.2: the keyword)', { border: { color: '#ff0000', width: 3, borderStyle: 'double' } }, each(E4('border-*-style'), 'double'), each(E4('border-*-style'), ['double', 'solid', 'double', 'double']), { field: 'borderStyle', over: LINE });
{ const e = { border: { width: 3, color: { top: '#ff0000', end: '#0000ff', bottom: '#ff0000', start: 'text/base' } } }, R = [1, 0, 0, 1], B = [0, 0, 1, 1], T = [17 / 255, 17 / 255, 17 / 255, 1];
  // covers oracle: css-per-side-color
  facts('each side\'s own colour is held to that side', e, {}, {}, { field: 'stroke.color.end', over: { border: [3, 3, 3, 3], borderColour: [R, B, R, T] }, overOther: { border: [3, 3, 3, 3], borderColour: [R, R, R, T] } }); }
// covers oracle: css-elliptical-radius
facts('a corner of two radii is held to both (CSS Backgrounds 3 §4.1: a pair of computed lengths)', { radius: '10px 20px / 5px' }, each(C4('border-*-radius'), ['10px 5px', '20px 5px', '10px 5px', '20px 5px']), each(C4('border-*-radius'), ['10px', '20px', '10px', '20px']));
// covers oracle: css-percent-radius
facts('a percentage radius stays one, never the number of px', { radius: '50%' }, each(C4('border-*-radius'), '50%'), each(C4('border-*-radius'), '50px'));
ok('a radius in px drawn as a percentage is the share of the box it draws, not the percentage\'s number', held({ radius: 50 }, each(C4('border-*-radius'), '50%'), { radius: [50, 50, 50, 50], box: { x: 0, y: 0, w: 200, h: 120 } }).rows.join() === 'radius'
  && !held({ radius: 20 }, each(C4('border-*-radius'), '50%'), { radius: [50, 50, 50, 50], box: { x: 0, y: 0, w: 40, h: 40 } }).rows.length);
// covers oracle: css-corner-shape-other
facts('a corner\'s shape is held as the superellipse it computes to (CSS Borders 4)', { cornerShape: 'bevel' }, each(C4('corner-*-shape'), 'superellipse(0)'), each(C4('corner-*-shape'), 'superellipse(-1)'));
ok('a browser that computes no corner-shape says so', held({ cornerShape: 'notch' }, each(C4('corner-*-shape'), '')).unread.join() === 'cornerShape: the browser computes no corner-top-left-shape');
// covers oracle: css-filter-misc
facts('a filter\'s functions are held in order, a percentage as its number, blur left to the shadows (Filter Effects 1 §6)', { filter: 'brightness(120%) hue-rotate(0.25turn) grayscale()' }, { filter: 'blur(4px) brightness(1.2) hue-rotate(90deg) grayscale(1)' }, { filter: 'brightness(1.1) hue-rotate(90deg) grayscale(1)' });
const TR = (p, d, t, l) => ({ 'transition-property': p, 'transition-duration': d, 'transition-timing-function': t, 'transition-delay': l, 'transition-behavior': 'normal' });
// covers oracle: css-transition
facts('a transition is held longhand by longhand, ms as s, a named easing as its curve (CSS Transitions 1 §2)', { transition: 'opacity 200ms ease-out, color .1s linear 50ms' }, TR('opacity, color', '0.2s, 0.1s', 'cubic-bezier(0, 0, 0.58, 1), linear', '0s, 0.05s'), TR('opacity, color', '0.2s, 0.1s', 'ease, linear', '0s, 0.05s'));
facts('an animation the same (CSS Animations 1 §3)', { animation: 'spin 1s linear infinite' }, { 'animation-name': 'spin', 'animation-duration': '1s', 'animation-timing-function': 'linear', 'animation-delay': '0s', 'animation-iteration-count': 'infinite', 'animation-direction': 'normal', 'animation-fill-mode': 'none', 'animation-play-state': 'running' },
  { 'animation-name': 'spin', 'animation-duration': '1s', 'animation-timing-function': 'linear', 'animation-delay': '0s', 'animation-iteration-count': '1', 'animation-direction': 'normal', 'animation-fill-mode': 'none', 'animation-play-state': 'running' });
ok('a transition whose time is a var() is said, never passed', held({ transition: 'opacity var(--fast)' }, TR('opacity', '0.2s', 'ease', '0s')).unread.join() === 'transition: a var() the page gives no name of');
// covers oracle: css-cursor
facts('a cursor is its keyword', { cursor: 'not-allowed' }, { cursor: 'not-allowed' }, { cursor: 'auto' });
// covers oracle: css-logical-direction
facts('a writing mode is its keyword', { kind: 'text', writingMode: 'vertical-rl' }, { 'writing-mode': 'vertical-rl' }, { 'writing-mode': 'horizontal-tb' }, { field: 'writingMode' });
// covers oracle: css-white-space
facts('white space, word breaking and hyphens are their keywords', { kind: 'text', whiteSpace: 'pre-line', wordBreak: 'keep-all', hyphens: 'manual' }, { 'white-space': 'pre-line', 'word-break': 'keep-all', hyphens: 'manual' }, { 'white-space': 'normal', 'word-break': 'keep-all', hyphens: 'manual' }, { field: 'whiteSpace' });
// covers oracle: css-z-index
facts('a z-index is its integer', { zIndex: 2 }, { 'z-index': '2' }, { 'z-index': 'auto' });
// covers oracle: css-margin-auto
facts('auto margins are held to what they do, an equal share on both sides, and said as px (CSSOM §9: the used value)', { margin: '0 auto' }, each(E4('margin-*'), ['0px', '50px', '0px', '50px']), each(E4('margin-*'), ['0px', '0px', '0px', '100px']), { said: /^margin: auto seen only as the px it takes$/ });
// covers oracle: css-flex-basis-shrink
facts('a flex basis is held, a percentage as one (CSS Flexbox 1 §7.2.3)', { flexBasis: '25%', flexShrink: 0 }, { 'flex-basis': '25%', 'flex-shrink': '0' }, { 'flex-basis': 'auto', 'flex-shrink': '0' });
facts('a flex shrink is held', { flexShrink: 0 }, { 'flex-shrink': '0' }, { 'flex-shrink': '1' });
{ // `beside`: the width of a second item in the row, and what CSS says of it
  const at = (w, css = {}, beside = null, its = {}) => ['50%', 'min(100%, 80px)', 'min-content'].map((width) => held({ width }, css, { box: { x: 0, y: 0, w, h: 40 } }, beside && { box: { x: w, y: 0, w: beside, h: 40 }, css: { 'flex-shrink': '1', 'flex-grow': '0', ...its } }));
  const [half, least, word] = at(100), [, least80] = at(80), [short, , ] = at(90, {}, 110), [loose] = at(40), [roomy] = at(40, {}, 60), [grown] = at(40, {}, 160, { 'flex-grow': '1' }), [stiff] = at(90, { 'flex-shrink': '0' });
  // covers oracle: css-percent-size
  ok('a percentage is held to its share of the parent\'s content box, said as px; one a flex row may have shrunk is said so, one it may not is a row', !half.rows.length && /^width: its share or function seen only/.test(half.unread.join())
    && /^width: 50% shrunk by its flex row$/.test(short.unread.join()) && stiff.rows.join() === 'width' && stiff.all[0].drawn === 90, JSON.stringify([half, short, stiff]));
  ok('a part a flex row had room for was not shrunk: alone or beside another that leaves space, it is a row; beside one that grows, which of the two is said unknown', [loose, roomy].every((x) => x.rows.join() === 'width' && x.all[0].drawn === 40 && !x.unread.length) && !grown.rows.length && /^width: 50% in a full flex row beside an item that grows/.test(grown.unread.join()), JSON.stringify([loose, roomy, grown]));
  // covers oracle: css-intrinsic-keywords
  ok('a sizing function is worked out and held; min-content is said as unseen, never passed', least.rows.join() === 'width' && !least80.rows.length && least80.unread.length === 1 && !word.rows.length && word.unread.join() === 'width: min-content seen only as the px it takes', JSON.stringify([least, least80, word])); }
// covers oracle: css-direction-reverse
facts('a reversed direction is held, not taken as its plain one', { layout: { direction: 'row-reverse' } }, {}, {}, { field: 'direction', over: { direction: 'row-reverse' }, overOther: { direction: 'row' } });
// covers oracle: css-grid-areas
facts('a grid\'s named areas are held row by row (CSS Grid 1 §7.3: a list of strings)', { layout: { direction: 'grid', grid: { gridTemplateAreas: "'head  head' 'nav ...'" } } }, { 'grid-template-areas': '"head head" "nav ."' }, { 'grid-template-areas': '"head head" "nav main"' }, { field: 'gridTemplateAreas', over: { display: 'grid' } });
// covers oracle: css-repeating-gradient
facts('a repeating gradient is held by its angle and stops (CSS Images 4 §3.5)', { background: 'repeating-linear-gradient(0.125turn, #ff0000 0 10px, rgb(0 0 255 / 50%) 10px 20px)' }, { 'background-image': 'repeating-linear-gradient(45deg, rgb(255, 0, 0) 0px, rgb(255, 0, 0) 10px, rgba(0, 0, 255, 0.5) 10px, rgba(0, 0, 255, 0.5) 20px)' },
  { 'background-image': 'repeating-linear-gradient(45deg, rgb(255, 0, 0) 0px, rgb(255, 0, 0) 12px, rgba(0, 0, 255, 0.5) 12px, rgba(0, 0, 255, 0.5) 20px)' }, { over: { background: { image: 'repeating-linear-gradient(' } } });
// covers oracle: css-currentcolor
facts('currentcolor is held to the part\'s own colour, and said as the colour it comes to (CSS Color 4 §9.2)', { background: 'currentcolor' }, { color: 'rgb(1, 2, 3)', 'background-color': 'rgb(1, 2, 3)' }, { color: 'rgb(1, 2, 3)', 'background-color': 'rgb(200, 2, 3)' }, { said: /^background: currentcolor seen only as/, over: { background: [0.5, 0, 0, 1] } });
ok('…a text\'s own is its parent\'s', !held({ kind: 'text', color: 'currentcolor' }, { color: 'rgb(0, 255, 0)' }).rows.length && held({ kind: 'text', color: 'currentcolor' }, { color: 'rgb(0, 0, 0)' }).rows.join() === 'color');
// covers oracle: css-color-mix
facts('color-mix() is worked out and held, said as the colour it comes to (CSS Color 5 §3)', { background: 'color-mix(in srgb, #ff0000 25%, #0000ff)' }, { 'background-color': 'color(srgb 0.25 0 0.75)' }, { 'background-color': 'color(srgb 0.75 0 0.25)' }, { said: /^background: color-mix\(\) seen only as/ });
facts('…a border\'s the same, and a wide-gamut colour keeps its own space (CSS Color 4 §15)', { border: { color: 'color(display-p3 1 0 0)', width: 3 } }, each(E4('border-*-color'), 'color(display-p3 1 0 0)'), each(E4('border-*-color'), 'rgb(255, 0, 0)'), { field: 'borderColor', over: LINE });
ok('a worked-out stroke colour the page draws by a shadow, not a border, is said', held({ border: { color: 'color(display-p3 1 0 0)', width: 3 } }, each(E4('border-*-color'), 'rgb(0, 0, 0)'), { shadows: [{ inset: true, x: 0, y: 0, blur: 0, spread: 3, colour: [1, 0, 0, 1] }] }).unread.join() === 'borderColor: the page draws the stroke by no border');
ok('a mix in a space not worked out is said', /not worked out$/.test(held({ background: 'color-mix(in lch, #ff0000, #0000ff)' }, { 'background-color': 'lch(50 50 50)' }).unread.join()));
ok('a mix in OKLab, each half, and one under 100% as an alpha', (() => { const a = mixOf('color-mix(in oklab, #ffffff, #000000)'), b = mixOf('color-mix(in srgb, #ff0000 20%, #0000ff 20%)'); return Math.abs(a.ch[0] - 0.3885) < 0.002 && b.ch.map((x) => +x.toFixed(3)).join() === '0.5,0,0.5,0.4'; })());
// covers oracle: css-font-variation
facts('each axis a type sets is held, whatever order the page lists them in (CSS Fonts 4 §7.12)', { kind: 'text', typography: { variationSettings: { slnt: -10, wdth: 85 } } }, { 'font-variation-settings': '"wdth" 85, "slnt" -10', 'font-weight': '400' }, { 'font-variation-settings': '"slnt" -10', 'font-weight': '400' }, { field: 'variationSettings' });
// covers oracle: css-fluid-type
facts('a size given as a function is worked out at the page\'s own width and root size, and said as px', { kind: 'text', typography: { fontSize: 'clamp(1rem, 0.5rem + 2vw, 40px)' } }, { 'font-size': '28px' }, { 'font-size': '16px' }, { field: 'fontSize', said: /^fontSize: its function seen only as/ });
ok('…one of a unit the page gives no size of is said, never passed', /^fontSize: .*not worked out$/.test(held({ kind: 'text', typography: { fontSize: 'max(16px, 4cqi)' } }, { 'font-size': '16px' }).unread.join()));
// covers oracle: css-anchor
facts('an anchor is its name, case kept (CSS Anchor Positioning 1 §2.2)', { positionAnchor: '--Menu' }, { 'position-anchor': '--Menu' }, { 'position-anchor': '--menu' });
// covers oracle: decoration-style
facts('a decoration\'s style', { kind: 'text', textDecorationStyle: 'wavy' }, { 'text-decoration-style': 'wavy' }, { 'text-decoration-style': 'solid' });
// covers oracle: decoration-offset
facts('a decoration\'s offset, in px or as a percentage', { kind: 'text', textDecorationOffset: '10%' }, { 'text-underline-offset': '10%' }, { 'text-underline-offset': '10px' });
// covers oracle: decoration-thickness
facts('a decoration\'s thickness', { kind: 'text', textDecorationThickness: '2px' }, { 'text-decoration-thickness': '2px' }, { 'text-decoration-thickness': 'auto' });
// covers oracle: decoration-color
facts('a decoration\'s colour', { kind: 'text', textDecorationColor: '#ff0000' }, { 'text-decoration-color': 'rgb(255, 0, 0)' }, { 'text-decoration-color': 'rgb(0, 0, 0)' });
// covers oracle: decoration-skip-ink
facts('a decoration that skips no ink', { kind: 'text', textDecorationSkipInk: false }, { 'text-decoration-skip-ink': 'none' }, { 'text-decoration-skip-ink': 'auto' });
// covers oracle: hanging-punctuation
facts('hanging punctuation', { kind: 'text', hangingPunctuation: true }, { 'hanging-punctuation': 'first' }, { 'hanging-punctuation': 'none' });
ok('…and a browser that computes none says so', held({ kind: 'text', hangingPunctuation: true }, { 'hanging-punctuation': '' }).unread.join() === 'hangingPunctuation: the browser computes no hanging-punctuation');
// covers oracle: wrap-balance
facts('a balanced wrap', { kind: 'text', textWrapStyle: 'balance' }, { 'text-wrap-style': 'balance' }, { 'text-wrap-style': 'auto' });
// covers oracle: wrap-pretty
facts('a pretty wrap', { kind: 'text', textWrapStyle: 'pretty' }, { 'text-wrap-style': 'pretty' }, { 'text-wrap-style': 'balance' });
// covers oracle: leading-trim
facts('a trim to the capitals\' height is both edges, cap and alphabetic (CSS Inline 3 §5)', { kind: 'text', leadingTrim: 'CAP_HEIGHT' }, { 'text-box-trim': 'trim-both', 'text-box-edge': 'cap alphabetic' }, { 'text-box-trim': 'none', 'text-box-edge': 'auto' });
ok('a length\'s functions are worked out, and a unit not given is no number', lengthOf('calc(100% - 2 * 8px)', { pct: 100 }) === 84 && lengthOf('clamp(10px, 5vw, 20px)', { vw: 1000 }) === 20 && lengthOf('1em') === undefined && lengthOf('calc(1px + 2)') === undefined && lengthOf('0') === 0);

/* ── what the page holds and the contract does not state: said as the page's own, in parity's words, never a row and never unread ── */
{
  const read = (e, css, over = {}) => {
    const { parts, unread } = expected(CSS_PART(e), {}, { value: resolver(TOKENS), tokens: TOKENS }), pageOnly = [];
    const rows = compareOne(parts, cssPage(css, over), { p: ['p'] }, { '#111111': [17 / 255, 17 / 255, 17 / 255, 1], '#ffffff': [1, 1, 1, 1], '#ff0000': [1, 0, 0, 1] }, { at: 'x', value: resolver(TOKENS), unread, pageOnly });
    return { rows: rows.filter((r) => /\/p\b/.test(r.at)).map((r) => r.at.replace('x/p.', '')), unread: Object.keys(unread), own: pageOnly.filter((r) => r.layer === 'p'), lines: pageOnlySaid({ box: { pageOnly } }).join('\n') };
  };
  const own = (id, e, holds, not) => {
    const a = read(e, holds), b = read(e, not), [k, v] = Object.entries(holds)[0];
    ok(`${id}: the page's own is said by name, never a row and never unread; one that holds none says nothing`, a.own.length === 1 && a.own[0].id === id && a.lines.includes(`${k.replace('=', '')}: ${v} (`) && a.lines.includes('box p') && !a.rows.length && !a.unread.length && !b.own.length && !b.rows.length, JSON.stringify({ a, b }));
  };
  // covers oracle: css-order
  own('css-order', {}, { order: '2' }, { order: '0' });
  // covers oracle: css-logical-direction
  own('css-logical-direction', {}, { direction: 'rtl' }, { direction: 'ltr', 'writing-mode': 'horizontal-tb' });
  // covers oracle: css-decoration-double-dashed
  own('css-decoration-double-dashed', { kind: 'text' }, { 'text-decoration-style': 'double' }, { 'text-decoration-style': 'solid' });
  facts('…a dashed one the contract states is held to the page, not said', { kind: 'text', textDecorationStyle: 'dashed' }, { 'text-decoration-style': 'dashed' }, { 'text-decoration-style': 'double' });
  own('css-percent-size', {}, { '=width': '50%' }, { '=width': '100%' });
  ok('the page is asked for every property parity\'s readings read', ASKED.every((p) => PROPS.includes(p)));
  // a fact the contract states is held, never also said as the page's own
  for (const [e, css, over] of [[{ zIndex: 2 }, { 'z-index': '2' }], [{ kind: 'text', textDecorationStyle: 'dashed' }, { 'text-decoration-style': 'dashed' }], [{ transition: 'opacity 1s linear' }, TR('opacity', '1s', 'linear', '0s')], [{ width: '50%' }, { '=width': '50%' }], [{ layout: { direction: 'row-reverse' } }, { 'flex-direction': 'row-reverse' }, { direction: 'row-reverse' }],
    [{ border: { color: '#ff0000', width: 2, dash: [4, 4] } }, { 'border-top-style': 'dashed', 'border-right-style': 'dashed', 'border-bottom-style': 'dashed', 'border-left-style': 'dashed' }, { border: [2, 2, 2, 2], borderColour: Array(4).fill([1, 0, 0, 1]) }],
    [{ background: 'repeating-linear-gradient(45deg, #ff0000 0px, #111111 10px)' }, { 'background-image': 'repeating-linear-gradient(45deg, rgb(255, 0, 0) 0px, rgb(17, 17, 17) 10px)' }, { background: { image: 'repeating-linear-gradient(' } }]])
    ok(`${Object.keys(e).pop()} stated and drawn: held, not said`, (() => { const a = read(e, css, over); return !a.own.length && !a.rows.length; })(), JSON.stringify(read(e, css, over)));
  // a form the computed value has lost: what it came to is held, the run says the form is not seen
  const DARK = [17 / 255, 17 / 255, 17 / 255, 1];
  for (const [id, e, came, not] of [
    // covers oracle: css-container-query
    ['css-container-query', { layout: { direction: 'row', padding: { start: 8 } } }, { padding: { top: 0, end: 0, bottom: 0, start: 8 } }, { padding: { top: 0, end: 0, bottom: 0, start: 16 } }],
    // covers oracle: css-relative-units
    ['css-relative-units', { width: 96 }, { box: { x: 0, y: 0, w: 96, h: 40 } }, { box: { x: 0, y: 0, w: 84, h: 40 } }],
    // covers oracle: css-calc-tokens
    ['css-calc-tokens', { layout: { direction: 'row', gap: 'space/2' } }, { gap: { row: 0, column: 8 } }, { gap: { row: 0, column: 16 } }],
    // covers oracle: css-fallback
    ['css-fallback', { background: 'bg/base' }, { background: [1, 1, 1, 1] }, { background: [1, 0, 0, 1] }],
    // covers oracle: css-property-registered
    ['css-property-registered', { kind: 'text', color: 'text/base' }, { color: DARK }, { color: [1, 0, 0, 1] }],
    // covers oracle: css-has
    ['css-has', { opacity: 0.5 }, { opacity: 0.5 }, { opacity: 1 }],
    // covers oracle: css-placeholder
    ['css-placeholder', { kind: 'text', color: 'text/base' }, { color: DARK }, { color: [0, 0, 0, 1] }],
    // covers oracle: css-pseudo-elements
    ['css-pseudo-elements', { border: { color: '#ff0000', width: 2 } }, { border: [2, 2, 2, 2], borderColour: Array(4).fill([1, 0, 0, 1]) }, {}],
  ]) {
    const a = read(e, {}, came), b = read(e, {}, not), css = cssSaid(CSS_ONLY.find((c) => c.id === id));
    ok(`${id}: the run says its form is not seen, and what it came to is held`, UNSEEN[id] && a.lines.includes(`  ${css} (${UNSEEN[id]})`) && !a.rows.length && b.rows.length === 1, JSON.stringify({ a: a.rows, b: b.rows }));
  }
  // the forms no contract states and to-code writes in no sheet: a sample sheet that gains one turns this red
  const DIR = fileURLToPath(new URL('../contract-editor/sample/components/', import.meta.url));
  const sheets = fs.readdirSync(DIR).sort().filter((f) => fs.existsSync(path.join(DIR, f, 'contract.json'))).map((f) => toCss({ ...JSON.parse(fs.readFileSync(path.join(DIR, f, 'contract.json'), 'utf8')), folder: f }, f, { settings: HOUSE }).replace(/\/\*[\s\S]*?\*\//g, ''));
  const FORMS = { order: /[;{\s]order\s*:/, direction: /[;{\s](?:direction|writing-mode)\s*:/, container: /@container|container-(?:type|name)\s*:/, registered: /@property\b/, decoration: /text-decoration[\w-]*\s*:[^;]*\b(?:double|dashed)\b/, selection: /::selection\b/ };
  const PLANTED = { order: 'a { order: 1 }', direction: 'a { direction: rtl }', container: '@container (width > 1px) {}', registered: '@property --a {}', decoration: 'a { text-decoration: underline dashed }', selection: 'a::selection {}' };
  ok(`the sample's generated sheets (${sheets.length}) write none of: ${Object.keys(FORMS).join(', ')}`, sheets.length > 5 && Object.entries(FORMS).every(([k, r]) => r.test(PLANTED[k]) && !sheets.some((x) => r.test(x))), Object.entries(FORMS).filter(([, r]) => sheets.some((x) => r.test(x))).map(([k]) => k).join());
  // …and the ones it does write, so their computed values are what a sheet of its own comes to
  ok('the sample\'s sheets write a rem, a calc() of a token, a fallback and a :has()', [/[\d.]rem\b/, /calc\([^;]*var\(--/, /var\(--[\w-]+, /, /:has\(/].every((r) => sheets.some((x) => r.test(x))));
  // the same page and contract read twice: the same rows, unread and said lines, byte for byte
  const twice = () => { const e = { kind: 'text', color: 'text/base', width: '50%', zIndex: 2, textDecorationStyle: 'dashed' }, css = { 'z-index': 'auto', order: '2', direction: 'rtl', 'text-decoration-style': 'solid', cursor: 'pointer' }; return JSON.stringify([read(e, css), held(e, css)]); };
  ok('read twice, the same rows byte for byte', twice() === twice() && JSON.parse(twice())[0].rows.length > 1 && JSON.parse(twice())[0].own.length > 1, twice());
}

/* ── the comparison, on a page reading given by hand ── */
{
  const c = { props: { tone: { type: 'enum', values: ['a', 'b'], default: 'a' } },
    anatomy: { root: { kind: 'container', layout: { direction: 'row', gap: 'space/2', padding: { top: 4, end: 4, bottom: 4, start: 4 } }, background: 'bg/base', radius: 6 },
      label: { kind: 'text', parent: 'root', order: 0, color: 'text/base', typography: 'Body' } },
    variants: [{ when: { tone: 'b' }, set: { 'root.background': '#ff0000' } }] };
  const v = resolver(TOKENS);
  const { parts } = expected(c, {}, { value: v, tokens: TOKENS });
  { const paint = 'hwb(0 0% 0%)', x = expected({ ...c, variants: [], anatomy: { ...c.anatomy, root: { ...c.anatomy.root, background: paint } } }, {}, { value: v, tokens: TOKENS });
    ok('a paint written in hwb is the colour itself, never a token name nothing resolves', x.parts.root.background === paint && !x.parts.root.tokens.background, `${x.parts.root.background}; ${JSON.stringify(x.parts.root.tokens)}`); }
  // covers oracle: item-spacing fill-solid var-color var-float
  ok('expected: gap and fill resolved from their tokens, no stroke where none is drawn', parts.root.gap === 8 && parts.root.background === '#ffffff' && parts.root.stroke.every((x) => x === 0));
  const box = (o = {}) => ({ box: { x: 0, y: 0, w: 40, h: 20 }, inParent: { x: 0, y: 0 }, shown: true, display: 'flex', direction: 'row', gap: { row: 0, column: 8 }, padding: { top: 4, end: 4, bottom: 4, start: 4 }, radius: [6, 6, 6, 6], background: [1, 1, 1, 1], border: [0, 0, 0, 0], borderColour: [null, null, null, null], shadows: [], outline: null, color: [0, 0, 0, 1], fontSize: 14, lineHeight: 20, fontWeight: 600, fontFamily: 'Inter', letterSpacing: 1.4, opacity: 1, ...o });
  const label = (o = {}) => ({ chain: 'label', own: true, ...box({ display: 'block', background: [0, 0, 0, 0], color: [17 / 255, 17 / 255, 17 / 255, 1], ...o }) });
  const colours = { '#ffffff': [1, 1, 1, 1], '#000000': [0, 0, 0, 1], '#111111': [17 / 255, 17 / 255, 17 / 255, 1], '#eeeeee': [238 / 255, 238 / 255, 238 / 255, 1] };
  const chains = { label: ['label'] };
  const rows = (root, l, more = []) => compareOne(parts, { root, parts: [l, ...more] }, chains, colours, { at: 'x', value: v });
  ok('a page drawn as the contract says has no rows', rows(box(), label()).length === 0, JSON.stringify(rows(box(), label())));
  const pad = rows(box({ padding: { top: 4, end: 5, bottom: 4, start: 4 } }), label());
  // covers oracle: padding
  ok('a padding one off is a row, at its side', pad.length === 1 && pad[0].at === 'x/root.padding.end' && pad[0].kind === 'padding', JSON.stringify(pad));
  ok('within the tolerance is the same', rows(box({ padding: { top: 4.005, end: 4, bottom: 4, start: 4 } }), label()).length === 0);
  const mode = rows(box({ background: [0, 0, 0, 1] }), label());
  // covers oracle: var-modes
  ok('a fill the token takes in another mode is named so', mode.length === 1 && mode[0].kind === 'token in another mode', JSON.stringify(mode));
  const fill = rows(box({ background: [1, 0, 0, 1] }), label());
  // covers oracle: fill-solid
  ok('any other fill is a fill row', fill.length === 1 && fill[0].kind === 'fill');
  const gone = rows(box(), label({ shown: false }));
  ok('a part the contract draws and the page hides is a row', gone.length === 1 && gone[0].kind === 'part missing' && gone[0].drawn === 'hidden');
  const extra = rows(box(), label(), [{ ...label(), chain: 'icon' }]);
  ok('a part of its own the page draws and the contract does not is a row', extra.some((r) => r.kind === 'part not in contract' && r.at === 'x/[icon]'));
  // a grid the contract states is held to a grid drawn: never read as a row, which said a grid drawn right was not laid out
  { const kinds = (display) => compareOne({ root: { ...parts.root, direction: expected({ ...c, anatomy: { root: { ...c.anatomy.root, layout: { direction: 'grid' } } } }, {}, { value: v, tokens: TOKENS }).parts.root.direction } }, { root: box({ display }), parts: [] }, {}, colours, { at: 'x', value: v, unread: {}, skipped: [] }).filter((r) => r.field === 'direction' || /laid out/.test(r.kind)).length;
    ok('a grid drawn as a grid has no row, one drawn as a flex box has one', kinds('grid') === 0 && kinds('flex') === 1, `${kinds('grid')} ${kinds('flex')}`); }
  // what is left is said: a part with no element to find is skipped, a gap on a box not laid out is unread
  { const unread = {}, skipped = [];
    compareOne(parts, { root: box({ display: 'block' }), parts: [label()] }, {}, colours, { at: 'x', value: v, unread, skipped });
    ok('a part with no element to find is skipped, by id', skipped.length === 1 && skipped[0] === 'x/label', JSON.stringify(skipped));
    ok('a gap on a box not laid out is unread', unread['gap on a box not laid out'] === 1, JSON.stringify(unread)); }
  const rootFill = compareOne({ ...parts, root: { ...parts.root, background: undefined } }, { root: box(), parts: [label()] }, chains, colours, { at: 'x', value: v });
  ok('a fill the root draws that the contract lacks is a row', rootFill.some((r) => r.at === 'x/root.background' && r.kind === 'fill not in contract'), JSON.stringify(rootFill));
  // a focus ring layer is met only by its ringed element's own outline
  { const ringed = { ...parts, ring: { kind: 'container', parent: 'root', stroke: [2, 2, 2, 2], strokeColour: '#000000', tokens: {} } };
    const ch = { ...chains, ring: ['ring'] };
    const elsewhere = compareOne(ringed, { root: box(), parts: [label({ outline: { width: 2, offset: 0, colour: [0, 0, 0, 1] } })] }, ch, colours, { at: 'x', value: v, focus: true });
    ok('a focus ring is not excused by an outline on another element', elsewhere.some((r) => r.kind === 'focus ring missing'), JSON.stringify(elsewhere));
    const own = compareOne(ringed, { root: box({ outline: { width: 2, offset: 0, colour: [0, 0, 0, 1] } }), parts: [label()] }, ch, colours, { at: 'x', value: v, focus: true });
    // covers oracle: state-focus css-outline-focus
    ok('a focus ring is met by its ringed element\'s outline', !own.some((r) => /focus ring/.test(r.kind)), JSON.stringify(own)); }
  const ring = rows(box({ outline: { width: 2, offset: 0, colour: [0, 0, 1, 1], auto: true } }), label());
  ok('the browser\'s own focus ring where the contract draws no stroke is named so', ring.length === 1 && ring[0].kind === 'browser focus ring', JSON.stringify(ring));
  const shadowStroke = compareOne({ ...parts, root: { ...parts.root, stroke: [1, 1, 1, 1], strokeColour: '#000000' } }, { root: box({ shadows: [{ inset: true, x: 0, y: 0, blur: 0, spread: 1, colour: [0, 0, 0, 1] }] }), parts: [label()] }, chains, colours, { at: 'x', value: v });
  // covers oracle: stroke-inside
  ok('a stroke drawn as an inset shadow is the stroke', shadowStroke.length === 0, JSON.stringify(shadowStroke));
}

/* ── a point out of the flow, held as its constraint holds it ── */
{
  const c = { props: {}, anatomy: { root: { kind: 'container' },
    end: { kind: 'container', parent: 'root', order: 0, absolute: { x: 92, y: 4, end: 8 }, constraints: { horizontal: 'max', vertical: 'min' } },
    mid: { kind: 'container', parent: 'root', order: 1, absolute: { x: 10, y: 0, end: 6, bottom: 0 }, constraints: { horizontal: 'center', vertical: 'scale' } } } };
  {
    // a colour style or stroke the contract clears (`none`): no style looked up, nothing unread; the stroke none
    const k = { contract: 1, component: 'K', props: {}, anatomy: { root: { kind: 'container' }, b: { kind: 'instance', parent: 'root', order: 0, component: 'B', fillStyle: 'none', border: 'none' } }, variants: [] };
    const { parts: kp, unread: ku } = expected(k, {}, { value: resolver(TOKENS), tokens: TOKENS });
    assert.ok(!Object.keys(ku).length && JSON.stringify(kp.b.stroke) === '[0,0,0,0]' && kp.b.background === undefined, 'a cleared style and stroke: compared as none, never unread');
  }
  const { parts, unread } = expected(c, {}, { value: resolver(TOKENS), tokens: TOKENS });
  // covers oracle: constraint-max constraint-center constraint-scale
  ok('max holds the far edge, not x; center holds the centre\'s offset; scale is held to the stored box', parts.end.end === 8 && parts.end.x === undefined && parts.end.y === 4 && parts.mid.cx === 2 && parts.mid.y === undefined && parts.mid.storedPlace && !unread['place that scales'], JSON.stringify(parts));
}

/* ── hug, fill and scaling places held to the stored figma.json box ── */
{
  // (the names are misleading on purpose: a layer renamed for its boolean, and two whose names camel-case alike)
  const tree = { id: '1:1', name: 'Size=Large', type: 'COMPONENT', w: 100, h: 40, children: [
    { id: '1:2', name: 'Content', type: 'FRAME', x: 8, y: 4, w: 84, h: 32, children: [{ id: '1:3', name: 'Label', type: 'TEXT', x: 2, y: 3, w: 40, h: 20, children: [] }, { id: '1:4', name: 'label', type: 'TEXT', x: 44, y: 3, w: 30, h: 20, children: [] }] }] };
  const b = boxesOf(tree, new Map([['1:2', 'content'], ['1:3', 'content/label'], ['1:4', 'content/onLabel']]));
  ok('stored boxes by the part each recorded layer id is, from the root, whatever the layer is named', b.root.w === 100 && b['content/label'].x === 10 && b['content/label'].y === 7 && b['content/label'].w === 40 && b['content/onLabel'].w === 30 && Object.keys(b).length === 4, JSON.stringify(b));
  ok('a walk with no ids ties no box to a part: none is taken by name', Object.keys(boxesOf({ w: 1, h: 1, children: [{ name: 'Content', x: 0, y: 0, w: 1, h: 1 }] }, new Map([['1:2', 'content']]))).join() === 'root');
  const c = { props: { size: { type: 'enum', values: ['large', 'small'], figmaValues: ['Large', 'Small'], figma: 'Size', default: 'large' }, on: { type: 'boolean', default: false, figma: 'On' } }, anatomy: {} };
  const vs = [{ name: 'Size=Small' }, { name: 'Size=Large' }];
  ok('a combination\'s stored variant is the one its axes name', variantOf(c, vs, { size: 'small' }) === vs[0] && variantOf(c, vs, {}) === vs[1]);
  ok('a combination with a property off its default has no stored variant', variantOf(c, vs, { on: true }) === null);
  const k = { props: {}, anatomy: { root: { kind: 'container', width: 'hug', height: 40 },
    content: { kind: 'container', parent: 'root', width: 'fill', height: 'hug' },
    'content/label': { kind: 'text', parent: 'content', width: 'hug', height: 'hug', absolute: { x: 2, y: 3 }, constraints: { horizontal: 'scale', vertical: 'scale' } } } };
  const { parts, unread } = expected(k, {}, { value: resolver(TOKENS), tokens: TOKENS });
  // covers oracle: size-hug
  ok('hug and fill sizes and scaling places are held to the stored box, not left unread', parts.root.storedW && parts.content.storedW && parts.content.storedH && parts['content/label'].storedPlace && !unread['width hug'] && !unread['place that scales'], JSON.stringify({ parts, unread }));
  const box = (o) => ({ box: { x: 0, y: 0, w: 100, h: 40 }, inParent: { x: 0, y: 0 }, shown: true, display: 'block', padding: { top: 0, end: 0, bottom: 0, start: 0 }, gap: { row: 0, column: 0 }, radius: [0, 0, 0, 0], background: [0, 0, 0, 0], border: [0, 0, 0, 0], borderColour: [null, null, null, null], shadows: [], outline: null, opacity: 1, ...o });
  const page = (labelW, fontLoaded) => ({ root: box({}), parts: [{ chain: 'content', own: true, ...box({ box: { x: 8, y: 4, w: 84, h: 32 } }) }, { chain: 'content > label', own: true, ...box({ box: { x: 10, y: 7, w: labelW, h: 20 }, fontLoaded }) }] });
  const ch = { content: ['content'], 'content/label': ['content', 'label'] };
  const stored = { root: { x: 0, y: 0, w: 100, h: 40 }, content: { x: 8, y: 4, w: 84, h: 32 }, 'content/label': { x: 10, y: 7, w: 40, h: 20 } };
  const same = compareOne(parts, page(40, true), ch, {}, { at: 'x', stored });
  ok('boxes as Figma stored them are no row', same.length === 0, JSON.stringify(same));
  const font = compareOne(parts, page(46, false), ch, {}, { at: 'x', stored });
  ok('a text\'s size off where its font is not on the machine is a font-metric row', font.length === 1 && font[0].kind === 'font metrics' && font[0].at === 'x/content/label.width', JSON.stringify(font));
  const real = compareOne(parts, page(46, true), ch, {}, { at: 'x', stored });
  ok('a text\'s size off with its font on the machine is a size row', real.length === 1 && real[0].kind === 'size', JSON.stringify(real));
  const u = {};
  compareOne(parts, page(40, true), ch, {}, { at: 'x', stored: null, unread: u });
  ok('with no stored variant, each stored-box field is unread, named so', u['no stored variant'] > 0, JSON.stringify(u));
}

/* ── the room a root is drawn in: its content's, or the canvas a root that fills was drawn in ── */
{
  const wide = { props: { wide: { type: 'boolean', default: false } }, anatomy: { root: { width: 400 } }, variants: [{ when: { wide: true }, set: { 'root.width': 600 } }] };
  // covers oracle: size-fixed size-hug
  ok('a fixed root is drawn in a room its own width, at each combination; a root that fills in its canvas; a hug root in what it holds',
    /inline-size:1342px/.test(stageOf({ anatomy: { root: { width: 'fill', canvas: { width: 1342 } } } }))
    && /inline-size:400px/.test(stageOf(wide, {})) && /inline-size:600px/.test(stageOf(wide, { wide: true }))
    && /inline-size:max-content/.test(stageOf({ anatomy: { root: { width: 'hug' } } })) && /inline-size:max-content/.test(stageOf({ anatomy: { root: { width: 'fill' } } })));
}

/* ── paint styles by value, text styles with no record named ── */
{
  const T = { ...TOKENS, paintStyles: [{ name: 'Fill/Base', paints: [{ type: 'SOLID', color: 'bg/base' }] }, { name: 'Ink', paints: [{ type: 'SOLID', color: '#123456' }] }] };
  const c = { props: {}, anatomy: { root: { kind: 'container', fillStyle: 'Fill/Base' }, t: { kind: 'text', parent: 'root', fillStyle: 'Ink', typography: 'Nowhere' } } };
  const { parts, unread } = expected(c, {}, { value: resolver(T), tokens: T });
  // covers oracle: fill-style
  ok('a paint style resolves to its value, a fill on a box and a colour on a text', parts.root.background === '#ffffff' && parts.t.color === '#123456' && !unread.fillStyle, JSON.stringify({ parts, unread }));
  ok('a text style with no snapshot record is unread, named "no record"', unread['typography: no record'] === 1, JSON.stringify(unread));
}

/* ── "matches the contract" ── */
{
  const clean = { rows: [], unread: {}, skipped: [], combinations: 4, of: 4 };
  ok('no row, nothing unread or skipped, every combination: matches', matches(clean));
  ok('a field unread keeps a component out of matches', !matches({ ...clean, unread: { 'background gradient': 1 } }));
  ok('a part skipped keeps a component out of matches', !matches({ ...clean, skipped: ['x/label'] }));
  ok('combinations sampled out keep a component out of matches', !matches({ ...clean, combinations: 2 }));
}

/* ── a stored variant's name as a combination ── */
{
  const c = { props: { size: { type: 'enum', values: ['large', 'small'], figmaValues: ['Large', 'Small'], figma: 'Size' }, disabled: { type: 'boolean', figma: 'Disabled', figmaValues: ['False', 'True'] } } };
  const m = comboOfVariant(c, 'Size=Small, Disabled=True');
  // covers oracle: variant state-disabled
  ok('a variant\'s name is its combination, by each prop\'s Figma name and spelling', m.size === 'small' && m.disabled === true, JSON.stringify(m));
  const checked = comboOfVariant({ props: { checked: { type: 'boolean', figma: 'Checked', figmaValues: ['False', 'True'] } } }, 'Checked=True');
  // covers oracle: state-checked
  ok('a checked variant is the prop held true', checked.checked === true, JSON.stringify(checked));
}

/* ── in Chrome, on the sample library ── */
if (!fs.existsSync(findChrome())) console.log('skip: no Chrome for the rendered half');
else {
  const SAMPLE = fileURLToPath(new URL('../contract-editor/sample', import.meta.url));
  const DIR = path.join(SAMPLE, 'components');
  const folders = fs.readdirSync(DIR).filter((f) => fs.existsSync(path.join(DIR, f, 'contract.json'))).sort();
  const library = Object.fromEntries(folders.map((f) => { const c = JSON.parse(fs.readFileSync(path.join(DIR, f, 'contract.json'), 'utf8')); return [c.component, { ...c, folder: f }]; }));
  const tokens = JSON.parse(fs.readFileSync(path.join(SAMPLE, 'tokens.json'), 'utf8'));
  // the sample's tokens as custom properties, as test-to-markup.mjs serves them
  const vars = [];
  for (const col of Object.values(tokens.collections)) for (const [name, v] of Object.entries(col.values[col.modes[0]])) vars.push(`${cssName('', name)}: ${typeof v === 'number' ? (/opacity/i.test(name) ? v : `${v}px`) : v};`);
  for (const t of tokens.textStyles) { const b = cssName('', t.name); vars.push(`${b}-font-family: ${t.family};`, `${b}-font-size: ${t.size}px;`, `${b}-font-weight: ${t.weight};`, `${b}-line-height: ${t.lineHeight}px;`, `${b}-letter-spacing: ${t.letterSpacing}px;`); }
  const tokensCss = `:root { ${vars.join(' ')} }`;
  // a face made here for each family and weight the sample's text styles name, every character, served as a project's
  // stylesheet serves it
  const faceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oracle-faces-'));
  const families = [...new Set(tokens.textStyles.map((t) => t.family))], cuts = [...new Set(tokens.textStyles.map((t) => JSON.stringify([t.family, t.weight])))].map((x) => JSON.parse(x));
  cuts.forEach(([fam, weight], i) => fs.writeFileSync(path.join(faceDir, `${i}.ttf`), face(fam, { advance: 600, weight, cover: [[0x20, 0x10ffff]] })));
  fs.writeFileSync(path.join(faceDir, 'faces.css'), cuts.map(([fam, weight], i) => `@font-face { font-family: ${JSON.stringify(fam)}; font-weight: ${weight}; src: url(${i}.ttf); }`).join('\n'));
  const faces = projectFaces([path.join(faceDir, 'faces.css')]);
  const browser = await launch({});
  try {
    const run = (folder, extra = '', served = faces) => measureComponent({ library, folder, tokensCss: tokensCss + extra, settingsOf: () => undefined, tokens, browserEndpoint: browser.endpoint, faces: served });
    const base = {};
    for (const f of folders) base[f] = await run(f);
    ok(`every sample component is measured, every combination rendered in faces served (${folders.length})`, folders.every((f) => !base[f].error && base[f].combinations > 0 && !base[f].rows.some((r) => r.kind === 'render failed' || r.kind === 'face not served')), JSON.stringify(Object.fromEntries(folders.map((f) => [f, base[f].error || base[f].rows.slice(0, 2)]))));
    // the mutations: each a change no generator made, appended to the page's styles, must turn into its own row
    const f = folders.find((x) => { const c = library[Object.keys(library).find((k) => library[k].folder === x)]; return c.anatomy.root.layout && c.anatomy.root.background !== undefined; }) || folders[0];


    // (each selector the generator's own: its root element and its part attribute, to-code's namer and partSeg)
    const N = namer(f, ELEMENT), root = `${N.root}, ${N.root} > button`;
    const c = Object.values(library).find((x) => x.folder === f);
    const padded = await run(f, `\n${root} { padding-inline-start: 41px !important; }`);
    // covers oracle: padding
    ok(`a padding changed on ${f}'s page is a padding row`, padded.rows.some((r) => r.kind === 'padding' && /root\.padding\.start$/.test(r.at)) && padded.rows.length > base[f].rows.length, JSON.stringify(padded.rows.slice(0, 3)));
    // the same in a right-to-left page: start is the right edge there, and the oracle reads it as start
    const rtl = await run(f, `\n${root} { direction: rtl; padding-inline-start: 41px !important; }`);
    ok(`a padding changed in a right-to-left page is still a start row`, rtl.rows.some((r) => r.kind === 'padding' && /root\.padding\.start$/.test(r.at)) && !rtl.rows.some((r) => r.kind === 'padding' && /root\.padding\.end$/.test(r.at) && !base[f].rows.some((b) => b.at === r.at)), JSON.stringify(rtl.rows.slice(0, 3)));
    const filled = await run(f, `\n${root} { background: rgb(1, 2, 3) !important; }`);
    const fillRows = filled.rows.filter((r) => /\/root\.background$/.test(r.at));
    // covers oracle: fill-solid
    ok(`a fill changed on ${f}'s page is a fill row at every combination, of the fill kind exactly`, fillRows.length === filled.combinations && fillRows.every((r) => r.kind === 'fill'), JSON.stringify(fillRows.slice(0, 3)));
    // every part the contract draws, hidden by its own part attribute, is a part-missing row at every combination it is drawn
    const own = Object.keys(c.anatomy).filter((id) => id !== 'root' && !id.split('/').slice(0, -1).some((_, i, a) => (c.anatomy[a.slice(0, i + 1).join('/')] || {}).kind === 'instance'));
    const hidden = await run(f, `\n${own.map((id) => `${N.root} ${N.part(partSeg(c, id))}`).join(', ')} { display: none !important; }`);
    const want = [];
    for (const combo of [{}]) for (const id of Object.keys(expand(c, { ...variantDefaults(c), ...combo }))) if (own.includes(id)) want.push(id);
    const missing = new Set(hidden.rows.filter((r) => r.kind === 'part missing' && r.drawn === 'hidden').map((r) => r.at.slice(r.at.indexOf('/') + 1)));
    ok(`every part hidden on ${f}'s page is a part-missing row, one per part (${want.length})`, want.length > 0 && want.every((id) => missing.has(id)), `${want} / ${[...missing]}`);
    // a fixed root is drawn in a room as wide as it (code writes it as 100% of its room, as from-code reads it), and a
    // variant that fixes another width gives its own room: no root size row at either
    const panel = { contract: 1, component: 'Room panel', props: { wide: { type: 'boolean', default: false, axis: true, figma: 'Wide' } },
      anatomy: { root: { kind: 'container', layout: { direction: 'column', gap: 0, padding: { top: 0, end: 0, bottom: 0, start: 0 } }, width: 400, height: 40 },
        dot: { kind: 'container', parent: 'root', order: 0, width: 10, height: 10 } },
      variants: [{ when: { wide: true }, set: { 'root.width': 600 } }] };
    const roomed = await measureComponent({ library: { ...library, 'Room panel': { ...panel, folder: 'room-panel' } }, folder: 'room-panel', tokensCss, settingsOf: () => undefined, tokens, browserEndpoint: browser.endpoint, faces });
    // covers oracle: size-fixed
    ok('a fixed root renders at its width in its room, and a variant\'s own width in its own room', !roomed.error && roomed.combinations === 2 && !roomed.rows.some((r) => /\/root\.(width|height)$/.test(r.at)), JSON.stringify(roomed.error || roomed.rows.slice(0, 4)));
    // each computed form the hand-written cases above give is the form Chrome gives: the page's own reader on one element
    const tab = await pool(browser.endpoint, {}).acquire();
    try {
      const wants = { borderStyle: 'double', radius: [['50%', '50%'], ['10px', '5px'], ['0px', '0px'], ['0px', '0px']], cornerShape: 'bevel', filter: 'brightness(120%) hue-rotate(0.25turn)', transition: 'opacity 200ms ease-out, color .1s linear 50ms', animation: 'spin 1s linear infinite', cursor: 'not-allowed', whiteSpace: 'pre-line',
        zIndex: '2', flexBasis: '25%', flexShrink: '0', gridTemplateAreas: "'head  head' 'nav ...'", variationSettings: { wdth: 85 }, positionAnchor: '--Menu', textDecorationStyle: 'wavy', textDecorationOffset: '10%', textDecorationThickness: '2px', textDecorationColor: '#ff0000', textDecorationSkipInk: 'none', textWrapStyle: 'balance', leadingTrim: 'CAP_HEIGHT',
        margin: '0 auto', width: '50%', fontSize: 'clamp(1rem, 0.5rem + 2vw, 40px)', background: 'color-mix(in srgb, #ff0000 25%, #0000ff)', borderColor: 'currentcolor' };
      const style = `border:3px double currentcolor;border-radius:50% 10px 0 0 / 50% 5px 0 0;corner-shape:bevel;filter:brightness(120%) hue-rotate(0.25turn);transition:opacity 200ms ease-out, color .1s linear 50ms;animation:spin 1s linear infinite;cursor:not-allowed;white-space:pre-line;z-index:2;flex:0 0 25%;grid-template-areas:'head  head' 'nav ...';font-variation-settings:'wdth' 85;position-anchor:--Menu;text-decoration:underline wavy #ff0000 2px;text-underline-offset:10%;text-decoration-skip-ink:none;text-wrap-style:balance;text-box:trim-both cap alphabetic;margin:0 auto;width:50%;box-sizing:border-box;font-size:clamp(1rem, 0.5rem + 2vw, 40px);background:color-mix(in srgb, #ff0000 25%, #0000ff)`;
      await call(tab, (css) => { document.body.innerHTML = '<div id="stage"><x-a><div style="width:200px"><p data-part="p">A</p></div></x-a></div>'; document.querySelector('p').style.cssText = css; }, style);
      const page = await call(tab, readPage, 'x-a', [], PROPS), p = page.parts[0];
      const said = Object.entries(wants).map(([k, v]) => [k, judge(k, v, p.css, { ...page.view, em: 16, border: [3, 3, 3, 3], size: { width: { inner: 200, used: p.box.w } } })]);
      ok('every computed form is the one Chrome gives', said.every(([, r]) => r.drawn === undefined) && !said.some(([, r]) => /not worked out|no judge/.test(r.unread || '')), JSON.stringify(said.filter(([, r]) => r.drawn !== undefined || r.unread)));
    } finally { await tab.close(); }
    // with no face served for its text, every combination that draws text is one row naming the face, and none is
    // measured in the machine's fallback
    const text = folders.find((x) => base[x].combinations && Object.values(Object.values(library).find((c) => c.folder === x).anatomy).some((e) => e.kind === 'text'));
    const bare = await run(text, '', { css: '', files: {} });
    ok(`text in a face the project does not serve is a row per combination on ${text}, naming it, and nothing else is measured there`,
      bare.rows.length > 0 && bare.rows.every((r) => r.kind === 'face not served' && /\/root$/.test(r.at) && families.some((fam) => r.drawn.includes(`"${fam}"`))), JSON.stringify(bare.rows.slice(0, 3)));
  } finally { await browser.close(); fs.rmSync(faceDir, { recursive: true, force: true }); }
}
{
  const c = { props: { state: { type: 'enum', role: 'interaction', values: ['rest', 'tap', 'press', 'focus'], default: 'rest', pointer: ['tap', 'press', 'focus'] } }, anatomy: {} };
  const own = { pseudoClasses: { tap: ':hover', press: ':active', focus: ':focus-visible' } };
  // covers oracle: state-hover state-pressed
  ok('a pointer state is forced as the settings name its pseudo-class, the house\'s unless given',
    argsFor(c, {}, { state: 'press' }).pseudo.join() === 'active' && argsFor(c, {}, { state: 'focus' }).pseudo.join() === 'focus-visible' && argsFor(c, {}, { state: 'tap' }, own).pseudo.join() === 'hover');
}
{ const drawn = (values) => ({ props: { state: { type: 'enum', values: ['rest', ...values], default: 'rest', role: 'interaction', pointer: values } } }), own = { pseudoClasses: { focused: ':focus', keyboard: ':focus-visible' } };
  const plain = (values, state) => { const c = drawn(values); return forcedOn('.b', argsFor(c, {}, { state }, own).pseudo, c, own).map((x) => [x.pseudo, !!x.plain]).join(); };
  ok('plain focus is forced by itself only where the component draws keyboard focus apart', plain(['focused', 'keyboard'], 'focused') === 'focus,true' && plain(['focused', 'keyboard'], 'keyboard') === 'focus-visible,false' && plain(['focused'], 'focused') === 'focus,false',
    [plain(['focused', 'keyboard'], 'focused'), plain(['focused', 'keyboard'], 'keyboard'), plain(['focused'], 'focused')].join(' | ')); }
// a pointer state the library's settings give no pseudo-class (pressed, where they name only Hover and Focus) is the
// product's prop, as propsOf offers it under those settings: passed as the state argument, never forced as a `:pressed`
{ const c = { props: { state: { type: 'enum', role: 'interaction', values: ['default', 'hover', 'pressed'], default: 'default', pointer: ['hover', 'pressed'] } }, anatomy: {} };
  const own = { pseudoClasses: { Hover: ':hover', Focus: ':focus-visible' } }, pr = argsFor(c, {}, { state: 'pressed' }, own), hv = argsFor(c, {}, { state: 'hover' }, own);
  ok('a pointer state the settings draw by no pseudo-class is the state argument, not a forced pseudo-class; one they draw is forced',
    !pr.pseudo.length && pr.args.state === 'pressed' && hv.pseudo.join() === 'hover' && !('state' in hv.args), JSON.stringify([pr, hv])); }
// a pointer state over a value the product holds (its ruling gives a pseudo-class and that value's attribute) passes both
{ const on = '[data-state="chosen"]', c = { props: { state: { type: 'enum', role: 'interaction', values: ['rest', 'focus', 'chosen', 'focus-chosen'], default: 'rest', pointer: ['focus', 'focus-chosen'] } }, anatomy: {} };
  const own = { pseudoClasses: { Focus: ':focus-visible', 'Focus chosen': ':focus-visible' }, stateAttributes: { Chosen: on, 'Focus chosen': on } }, at = (state) => argsFor(c, {}, { state }, own);
  ok('a pointer state over a value the product holds is forced with that value passed; the plain one passes none',
    at('focus-chosen').pseudo.join() === 'focus-visible' && at('focus-chosen').args.state === 'chosen' && at('focus').pseudo.join() === 'focus-visible' && !('state' in at('focus').args), JSON.stringify([at('focus-chosen'), at('focus')]));
  const named = (state) => argsFor(c, {}, { state }, { ...own, stateAttributes: { 'Focus chosen': on } });
  ok('a pointer state ruled over a value no ruling covers, by the state attribute at its name, passes that value too',
    named('focus-chosen').pseudo.join() === 'focus-visible' && named('focus-chosen').args.state === 'chosen' && !('state' in named('focus').args), JSON.stringify([named('focus-chosen'), named('focus')])); }
// a token that points into a collection of several modes is read there, never as the one value stored beside it (report ccaf5c15)
{ const v = resolver({ collections: { Part: { id: 'C:Part', modes: ['Light'], defaultMode: 'Light', values: { Light: { 'Part/x': '#ffffff' } }, alias: { Light: { 'Part/x': 'Theme/x' } }, aliasTo: { Light: { 'Part/x': { id: 'v', collection: 'Theme', collectionId: 'C:Theme', modeId: '1:0', modes: 2 } } } }, Theme: { id: 'C:Theme', modes: ['Dark', 'Light'], defaultMode: 'Dark', values: { Dark: { 'Theme/x': '#000000' }, Light: { 'Theme/x': '#ffffff' } }, alias: {}, aliasTo: {} } } });
  ok('a pointed token is read in its target\'s mode, the one a part sets there or the first', v('Part/x') === '#000000' && v('Part/x', { theme: 'light' }) === '#ffffff', JSON.stringify([v('Part/x'), v('Part/x', { theme: 'light' })]));
  const twins = resolver({ collections: { Theme: { modes: ['Light', 'Dark', 'dark '], defaultMode: 'Light', values: { Light: { ink: '#ffffff' }, Dark: { ink: '#000000' }, 'dark ': { ink: '#111111' } } } } });
  ok('a part set to a mode two modes fit has no value known there, never the default mode\'s', twins('ink', { theme: 'dark' }) === undefined && twins('ink') === '#ffffff', JSON.stringify([twins('ink', { theme: 'dark' }), twins('ink')]));
  ok('…nor has a part set to a mode no name of the collection\'s fits, which is said', v('Part/x', { theme: 'sepia' }) === undefined && twins('ink', { theme: 'sepia' }) === undefined, JSON.stringify([v('Part/x', { theme: 'sepia' }), twins('ink', { theme: 'sepia' })]));
  // (a variant that clears a mode, `none`: the part is in its parent's)
  const inside = (modes) => v('Part/x', modesAt({ root: { modes: { theme: 'dark' } }, label: { parent: 'root', ...(modes && { modes }) } }, 'label'));
  ok('a part is in the mode of the nearest part above it set to one, a cleared mode setting none', JSON.stringify([inside(), inside({ theme: 'none' }), inside({ theme: 'light' })]) === '["#000000","#000000","#ffffff"]', JSON.stringify([inside(), inside({ theme: 'none' }), inside({ theme: 'light' })]));
  const half = resolver({ collections: { Part: { id: 'C:Part', modes: ['V', 'W'], defaultMode: 'V', values: { V: { x: '#ffffff' }, W: { x: '#000000' } }, alias: { V: {}, W: { x: 'far' } }, aliasTo: { V: {}, W: { x: { id: 'v', collection: 'Gone', collectionId: 'C:Gone', modeId: '1:0', modes: 2, further: [] } } } } } });
  ok('…one not known in a mode is in none of them, never at the value stored beside it', JSON.stringify(half.modes('x')) === '{"V":"#ffffff"}', JSON.stringify(half.modes('x')));
  ok('…and in each mode that moves it, for the mode check', JSON.stringify(Object.entries(v.modes('Part/x')).sort()) === JSON.stringify([['Dark', '#000000'], ['Light', '#ffffff']]), JSON.stringify(v.modes('Part/x'))); }
console.log(`${n} passed`);
