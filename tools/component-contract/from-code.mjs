#!/usr/bin/env node
/*
 * tools/component-contract/from-code.mjs — a component's contract read from code: the
 * same shape derive.cjs reads from Figma (contract 1), so a reader of
 * contracts cannot tell, and need not ask, where one came from.
 *
 *   node tools/component-contract/from-code.mjs --project <label> <component> [--rebuild] [--code-only]
 *
 * The component is one the project's parity mappings name, governed or
 * compared (tools/parity loadParity): rendered on its own host (a Storybook,
 * a site's fragments) through the engine's session (openSource, below), and
 *
 *   props     the story's controls: an enum where it lists options, a boolean,
 *             a string or a number where its control or source type is one;
 *             the default the component declares, else the story's own arg;
 *             required where the source says so;
 *             a slot where it takes content (a ReactNode, a snippet, an
 *             element the story starts it with): a stand-in word is put in
 *             it, and the element the word lands in is the slot
 *   anatomy   the rendered tree at the defaults, one element per DOM element
 *             (an svg is one graphic), named by the stored layer it is
 *             (data-figma-id), else the framework's slot class (its profile's
 *             partClass) or by tag, numbered when repeated
 *   values    each computed style matched to the token holding that value,
 *             among the tokens of its kind (a background among Background
 *             colours), the one the code wrote it with first; where several
 *             hold it, a tie, reported with each and the value kept, never
 *             one picked by use (a text style tied, the one the design names
 *             there if it is among them: styleFor); no token, the value
 *   variants  each prop value rendered with the rest at their defaults, and
 *             what it changes against the default render
 *
 * Self-checked as derive.cjs is: expand() rebuilds every render it saw.
 * Then compared with the contract derived from Figma, element by element
 * through the parity map's selectors: the trial's question is whether the
 * two describe the same component in the same words.
 *
 * Writes <project home>/parity/from-code/<component>.json. The contract editor's
 * Pull from code runs it, on any project the parity engine reads. Not read:
 * pointer states, and sizes a layout resolves (hug, fill).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { isColourFunction } from '../shared/colour.js';
import { fileURLToPath } from 'node:url';
import { outlineDrawn } from '../shared/outline.mjs';
// (the outline a style paints, one rule with the parity probe's: passed into the page as source below)
export { outlineDrawn };
import { forField, usedGroups } from '../contract-editor/anatomy.mjs';
import { shadowOrder, parseColour, weightName, insetStroke, sideStrokes, splitTop, shorthandOf, sidePiece } from '../parity/values.mjs';
export { shorthandOf, sidePiece } from '../parity/values.mjs';
import { camel, argId, sentence, partName, kebab, swapsOf, swapIn, setValue, stacked, bareProp, contractLibrary, libraryChanged } from './layers.mjs';
import { quarter, ringOf, ringSettings, pseudoClasses, isDrawing, swappedDrawing, drawnAsOf, ownPointerOf, placedPseudo, EMPTY_ONLY, visibilityName, figmaNameProperty, figmaModesProperty, figmaWithProperty } from './to-code.mjs';
import { swapKeysOf, SLOT_SAID, toParity, hiddenSwap, ownIconOf } from './to-markup.mjs';
import { angularRingRead, lengthPx, centredInset, centredShift, topWords, NUMBER, inWordsOf, noPaintEither, sameAsRead, layoutFromCss, gridFromSheet, sizeFromCss, placeFromCss, siblingOrder, stackedFirst, childOrder, liftsAlone, spillingParts, clipsOverflow, autoResizeOf, growsDown, writtenNowrap, namedStyles, linesFromCss, LINES_CSS, fillsFromCss, pathsOfBox, maskOfBox, unroundPaths, blendFromCss, typeValue, firstFamily, spacingFromCss, textFromCss, CASE_ROWS, DECORATION_ROWS, glyphOnly, CLEARED, UNCLIPPED, UNBLENDED, oneParagraph, PARAGRAPH_SPACING } from './rules.mjs';
import { textStyleFields } from '../tokens/build-tokens.mjs';
import { cssName, perCollection, tokenProperty, collectionSlug } from '../tokens/names.mjs';
// what a placement is read from: the element's own position, insets and shift
const PLACE_CSS = ['position', 'inset', 'inset-inline-start', 'inset-inline-end', 'inset-block-start', 'inset-block-end', 'left', 'right', 'top', 'bottom', 'translate', 'transform', 'width', 'height', 'inline-size', 'block-size',
  // (the margins, for statedCentre: auto on both sides of an axis between two insets centres the box)
  'margin', 'margin-inline', 'margin-block', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom', 'margin-inline-start', 'margin-inline-end', 'margin-block-start', 'margin-block-end'];
// what a size and a layout are read from: the element's own declarations and its parent's
const SIZING_CSS = ['display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-self', 'justify-self', 'justify-items', 'flex', 'flex-grow', 'flex-basis', 'inline-size', 'width', 'block-size', 'height'];
import { variantValues } from '../shared/names.js';
import { slug } from '../shared/slug.mjs';
import { compareNames, writeReport, byCodePoint } from '../shared/output.mjs';

import { realpathSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const req = createRequire(import.meta.url);
const { expand, variantDefaults, atProps, propsAt, drawnChildren } = req('./derive.cjs');
import { recorder, pageKey, pageCode, cacheOff } from './read-cache.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { createHash } from 'node:crypto';
import { propAttr } from '../shared/prop-attr.mjs';
import { autoLinedLibrary } from './line-box.mjs';

/* The reader's own code, as one hash: every file a reading runs through (this module and what it imports), less the
   ones named in `skip` (file names in this folder) and NOT_READING. A browser reading carries it whole (`reader`), so eval.mjs says one
   read by other code than today's stale, as it says a self reading's (where to-markup and to-code are skipped: their
   output is hashed instead). */
// what decides whether a run may go ahead (the measuring lock, the write guard and the green tags it takes copies at, the
// closure walk itself), never what a reading holds, so a change to one re-reads nothing; with them the modules from-code
// reaches only through them (their quiet git, masking and pin helpers, and panel.mjs for the accepted readings' file name)
export const NOT_READING = ['shared/lock.mjs', 'shared/trial.cjs', 'shared/green-tags.cjs', 'shared/import-closure.mjs',
  'shared/quiet-git.cjs', 'shared/privacy.cjs', 'shared/toolkit-pin.cjs', 'component-contract/panel.mjs'];
export function readerCode(skip = []) {
  const here = path.dirname(fileURLToPath(import.meta.url)), tools = path.join(here, '..'), h = createHash('sha1');
  for (const f of importClosure([path.join(here, 'from-code.mjs')], new Set([...skip.map((x) => path.join(here, x)), ...NOT_READING.map((x) => path.join(tools, x))]))) h.update(path.relative(tools, f)).update('\0').update(fs.readFileSync(f)).update('\0');
  return h.digest('hex');
}

/* ---- pure parts ---- */

/* A prop that takes content a caller passes: a docgen type the library's framework names a slot's (`types`, its code
   profile's slotTypes: a ReactNode, a Svelte snippet, a Vue or Angular template), or an element the story starts it
   with; a host with no docgen states it (controls `type: 'slot'`). Its stand-in is a word no component draws, so the
   element it lands in is found by it. */
export const isSlot = (a, types = null) => a.control === 'slot' || !!a.element || (!!types && new RegExp(types).test(String(a.summary || '')));
// a value that shows nothing: none, empty, or an option the story lists as undefined or null (button's icon)
const NONE = /^(none|undefined|null|)$/i;
/* Whether a prop's value shows nothing: one named so (NONE) at which the design, where there is one, draws fewer layers
   than at another of the prop's values (`at(value)`, its expanded anatomy at that combination); with no design, the name
   alone, which the caller says is a guess. Tested by test-from-code.mjs. */
/* The one line both readers say where a value named none is taken to show nothing with no design read (the reading,
   asFigma): one text, so it is said once however many times it is guessed. */
export const noneGuess = (component, prop) => `guess: ${component}'s ${prop} shows nothing at a value named none, by its name; no design was read for what it removes`;
export function showsNothing(value, others, at) {
  if (!NONE.test(String(value))) return false;
  if (!at) return true;
  const here = new Set(Object.keys(at(value)));
  return others.some((o) => Object.keys(at(o)).some((id) => !here.has(id)));
}
export const slotMark = (code) => `slot·${code}·here`;
/* Whether a text is a slot's stand-in (slotMark): the reader's own words, never the project's text. */
export const isSlotMark = (text) => /^slot·[^·]+·here$/.test(text);
/* A paired element's path without its positions: its anchor (the path's first step, a class of its own) and its own tag,
   any depth apart. The path is taken from one render, so a prop that adds a wrapper between them (a label wrapped in a
   stack where an info icon is set, report 40323c22) loses it; this finds it again, where it alone matches. Null where
   the path has no steps to drop. */
export const looseSelector = (sel) => { const steps = String(sel).split(' > '); if (steps.length < 2) return null; const own = steps[steps.length - 1].replace(/:nth-of-type\(\d+\)/g, ''); return `${steps[0]} ${own}`; };

const sameColour = (a, b) => { const x = parseColour(a), y = parseColour(b); return !!x && !!y && x.slice(0, 3).every((v, i) => Math.abs(v - y[i]) <= 1) && Math.abs(x[3] - y[3]) <= 0.01; };

/* The fields of a part each kind of value fills, as the contract editor names
   them (tools/contract-editor/anatomy.mjs), whose `forField` says which tokens
   a field offers: Figma's own scopes where the snapshot recorded them, else
   the groups the library's contracts use for that field. */
/* A corner as the walk reads it: its radius in pixels, and whether it asks
   for a full round. A percentage is of the box (50% rounds a square fully),
   never pixels; a length rounder than the box's longest side is full too.
   Run in the page, so it names nothing outside itself. */
/* Another component's instance, its words: the props that put words in that component's texts, in its tree's order,
   one for each word it shows (counted alike, else none is guessed); a word this component's own prop put there (its
   stand-in, slotMark) is that prop, as a text's content says it: {prop}, or, a slot an axis speaks for, the mapping's words. A text under a layer the instance is read not
   to draw (`shown`: a boolean read off, or unseen as a box around it is not drawn, null) shows no word and is no
   one of them. Its texts are the ones it draws at the props read so far (`at`, by Figma's names, derive's atProps: a
   select at hydrate shows its held value, never its placeholder), each bound as its main binds it; none given, its base
   anatomy's. Tested by test-from-code.mjs. */
export function wordsOf(fc, texts, own = {}, shown = {}, at = null) {
  const off = Object.values(fc.props).filter((q) => q.type === 'boolean' && q.figma in (shown || {}) && shown[q.figma] !== true).flatMap((q) => q.shows || []);
  const under = (id) => off.some((l) => id === l || id.startsWith(`${l}/`));
  // (each text's binding as its main draws it at those props, a variant's add or set of its content included: expand,
  // before atProps puts the words in)
  const A = at ? expand(fc, propsAt(fc, at)) : fc.anatomy;
  // (a text in words of its main's own, a label's "*", counts too, at its place and only where it reads those words: a
  // bound text drawn with no words, its prop's default unstated, is never the next text's; 2026-12-15)
  const laid = (w) => String(w).replace(/\s+/g, ' ').trim();
  const drawn = Object.entries(A).filter(([id, t]) => t && t.kind === 'text' && typeof t.content === 'string' && !under(id)).map(([, t]) => { const m = /^\{(.+)\}$/.exec(t.content); return m ? fc.props[m[1]] : laid(t.content) ? { own: laid(t.content) } : null; }).filter((q) => q && (q.own || q.type === 'string'));
  if (!texts.length || drawn.length !== texts.length || drawn.some((q, i) => q.own && q.own !== laid(texts[i]))) return {};
  const said = drawn.filter((q) => !q.own), bound = texts.filter((_, i) => !drawn[i].own);
  // (a slot an axis speaks for, unsetSlots: its stand-in is the mapping's words for the axis's other value, which the
  // design draws there, never a binding to a prop the design lacks)
  const ownProp = (t) => {
    const m = /^slot·(.+)·here$/.exec(t), ax = m && Object.values(own).find((q) => q.unsetAt !== undefined && q.code === m[1] && typeof q.words === 'string');
    if (ax) return ax.words;
    const k = m && Object.keys(own).find((k) => own[k].code === m[1] || k === m[1]); return k ? `{${k}}` : t;
  };
  return Object.fromEntries(said.map((q, i) => [q.figma, ownProp(bound[i])]));
}

/* wordsOf over the texts an instance draws, each [its words, whether aria-hidden]: those a screen reader is told first,
   and where they do not count alike every one drawn, as an aria-hidden "*" is still drawn and its main counts it
   (report e6571c5a). An aria-hidden text only holds a place: where counting it would make its own words a prop's (an
   icon font's "chevron_right" taken for a supporting text), none is read; a slot's own mark there still names its prop. Tested by test-from-code.mjs. */
export function wordsDrawn(fc, texts, ...how) {
  const told = texts.filter(([, hidden]) => !hidden), of = (ts) => wordsOf(fc, ts.map(([w]) => w), ...how), w = of(told);
  if (Object.keys(w).length || told.length === texts.length) return w;
  const all = of(texts), hidden = new Set(texts.filter(([, h]) => h).map(([t]) => t));
  return Object.values(all).some((v) => hidden.has(v)) ? w : all;
}

/* Whether the walk opens a placed instance to read the layers the mapping names inside it: one the mapping names, at
   any depth of placing, where it is itself named inside the instance holding it (`inside`: that one's id), so an
   override two deep (a slider's stop's dot, inside its Stops) is read as the design keeps it and not left to the
   component's own value. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function opensPlaced(inside, id, mapped) {
  return !!mapped && (!inside || String(id).startsWith(`${inside}/`));
}

/* A part's CSS order where the browser lays it out by it, else null: the order of the box it renders at, in its own
   parent box (`parent`: that box's contract id), a flex or grid one. A host that draws no box (display: contents, a
   custom element wrapping its control) renders at its control, where to-code writes a placed component's place
   (`ds-icon-button > button`, its `through`), so the order read is that control's: the boxes laid out in its place
   (`laid`, laidOutOf). Where there are several (a host with two children), the least of their orders: the part sits
   where its first box is laid out; of those in the flow only, as a box out of it (absolute, fixed) takes no place in
   the order (CSS Flexbox 4.1), all of them only where every one is out. None laid out, none. `style` is getComputedStyle. Runs in the page (passed as
   source); tested by test-from-code.mjs. */
export function cssOrderOf(n, parent, style, laid) {
  // (a part in a turn's wrapper, turnOf: laid out by the wrapper where it is a box, else as if it were not there)
  const w = n.parentElement && n.parentElement.hasAttribute && n.parentElement.hasAttribute('data-turn') ? n.parentElement : null;
  const up = w ? w.parentElement : n.parentElement, flow = w && style(w).display !== 'contents' ? w : n;
  const bs = laid(flow, style);
  if (!bs.length) return null;
  const inFlow = bs.filter((b) => !/^(absolute|fixed)$/.test(style(b).position));
  const o = Math.min(...(inFlow.length ? inFlow : bs).map((b) => +style(b).order || 0));
  return o && parent != null && up && up.getAttribute('data-contract-id') === parent && /flex|grid/.test(style(up).display) ? o : null;
}
/* A part inside a placed component keeps its place among that component's own children (most of them not read here),
   as the browser lays them out: the walk's place, moved among the children in the flow by their CSS order as cssOrderOf
   reads it, ties as written; one out of the flow (absolute, fixed) keeps its markup place, its order counting for nothing
   (CSS Flexbox 4.1). A turn's wrapper drawn as no box (`display: contents`, turnOf) is seen through, the part placed where
   the wrapper stands (a popover's caret a turn wraps, which the sheet orders before its content). Null where the part's
   parent is not the placed component's host. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function keptPlace(n, inside, order, style, laid, orderOf) {
  const seen = (c) => c && c.hasAttribute && c.hasAttribute('data-turn') && style(c).display === 'contents';
  const at = seen(n.parentElement) ? n.parentElement : n, host = at.parentElement;
  if (!inside || !host || host.getAttribute('data-contract-id') !== inside) return null;
  const box = (c) => (seen(c) && c.firstElementChild) || c, kids = [...host.children].filter((c) => style(c).display !== 'none' && style(c).visibility !== 'hidden');
  const flowing = kids.filter((c) => !/^(absolute|fixed)$/.test(style(box(c)).position));
  if (!flowing.includes(at)) return order;
  const sorted = flowing.map((c, j) => [c, +orderOf(box(c), inside, style, laid) || 0, j]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([c]) => c);
  const slots = kids.flatMap((c, j) => (flowing.includes(c) ? [j] : []));
  return order + slots[sorted.indexOf(at)] - kids.indexOf(at);
}
/* A part's cell in the grid its parent lays out, as the contract says it (derive's `cell`, Figma's 0-based anchors): the
   lines the box it renders at starts at, from their computed values, which are the lines as written (css-grid-1 §8.3:
   "specified keyword, identifier, and/or integer"), and how many tracks it spans (`span <n>`, or an end line past the
   start; auto, one); its alignment there where it says one (justify-self and align-self start, center, end: Figma's MIN,
   CENTER, MAX; normal, auto or stretch is the grid's own, AUTO, left out). The box as cssOrderOf takes it (a host that
   draws none renders at its control: `laid`, laidOutOf), the first in the flow. Null where the parent box (`parent`: its
   contract id) is no grid, or where a line is not written as a positive number (a part the browser places itself, auto:
   no cell the code states). `style` is getComputedStyle. Runs in the page (passed as source); tested by
   test-from-code.mjs. */
export function cellOf(n, parent, style, laid) {
  const w = n.parentElement && n.parentElement.hasAttribute && n.parentElement.hasAttribute('data-turn') ? n.parentElement : null;
  const up = w ? w.parentElement : n.parentElement, flow = w && style(w).display !== 'contents' ? w : n;
  if (parent == null || !up || up.getAttribute('data-contract-id') !== parent || !/grid/.test(style(up).display)) return null;
  const b = laid(flow, style).find((x) => !/^(absolute|fixed)$/.test(style(x).position));
  if (!b) return null;
  const s = style(b);
  const lines = (start, end) => {
    const a = String(start).trim(), z = String(end).trim(), span = /^span (\d+)$/.exec(z);
    if (!/^\d+$/.test(a) || +a < 1) return null;
    // (an end of auto is a span of one, css-grid-1 §8.3.1; an end line at or before the start swaps or drops lines there,
    // §8.3.1, as css.mjs never writes: not read)
    if (span) return [+a - 1, +span[1]];
    if (z === 'auto') return [+a - 1, 1];
    return /^\d+$/.test(z) && +z > +a ? [+a - 1, +z - +a] : null;
  };
  const r = lines(s.gridRowStart, s.gridRowEnd), c = lines(s.gridColumnStart, s.gridColumnEnd);
  if (!r || !c) return null;
  // its alignment as css.mjs writes Figma's: start, center, end; normal or auto is none stated (the initial, CSS Box
  // Alignment 3 §6.1), and any other value (left, stretch, self-start, a baseline) none of Figma's: said, never matched
  const SELF = { start: 'MIN', center: 'CENTER', end: 'MAX' }, none = (v) => v === 'normal' || v === 'auto';
  const unread = [['justify-self', s.justifySelf], ['align-self', s.alignSelf]].filter(([, v]) => !SELF[v] && !none(v)).map(([p, v]) => `${p}: ${v}`);
  return { row: r[0], column: c[0], rowSpan: r[1], columnSpan: c[1], ...(SELF[s.justifySelf] && { alignX: SELF[s.justifySelf] }), ...(SELF[s.alignSelf] && { alignY: SELF[s.alignSelf] }), ...(unread.length && { alignUnread: unread }) };
}
/* The box a placed instance draws, which its own styling is read off: a host that draws none (display: contents, a
   custom element wrapping its control) draws it through that control, where to-code writes this component's override
   (`> [data-part="icon-button"] > button`); else the instance itself, and so where the host holds more than that one
   child, or its child is a layer read as its own part (`data-contract-id`). `style` is getComputedStyle. Runs in the
   page (passed as source); tested by test-from-code.mjs. */
export function ownBoxOf(n, style) {
  const c = n.firstElementChild;
  return style(n).display === 'contents' && c && n.childElementCount === 1 && !c.hasAttribute('data-contract-id') ? c : n;
}
/* The path, under a placed component's host (`host`, its instance element: parity.instance at its slug), to the box its
   own mapping names its root (`rootSel`, that mapping's root selector), where that root is reached from the bare host by
   child combinators alone (`ds-toggle > fieldset` → `> fieldset`, `ds-x > div > span` → `> div > span`); else null, the
   host itself. A component that draws on an inner element (a fieldset in a custom element) is read there, as it is in
   its own reading, never off a host that draws nothing of its own. A root the host's tag names in another shape (a
   compound on the host, a descendant combinator, a list) is null too, and the reading says which (ownRootsUnread). */
export function rootBelowHost(rootSel, host) { const h = hostIn(rootSel, host); return h && h.below ? h.below : null; }
/* Where a mapping's root selector (`rootSel`) names a placed component's host (`host`, a tag): `{ self: true }` where the
   root is the bare host itself; `{ below: '> a > b' }` where it is reached from the bare host by child combinators alone;
   `{ other: true }` where the host's tag is in it in any other shape (a compound on the host, a descendant combinator, a
   list), whole-word, never inside a longer tag (ds-toggle-group is not ds-toggle); null where it is not there at all. */
export function hostIn(rootSel, host) {
  if (typeof rootSel !== 'string' || typeof host !== 'string' || !host) return null;
  const esc = host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), sel = rootSel.trim();
  const m = new RegExp(`(?:^|[\\s>])${esc}((?:\\s*>\\s*[^\\s>~+,]+)+)\\s*$`).exec(sel);
  if (m) return { below: m[1].replace(/\s*>\s*/g, ' > ').trim() };
  if (new RegExp(`(?:^|[\\s>])${esc}\\s*$`).test(sel)) return { self: true };
  return new RegExp(`(?:^|[\\s>~+,(])${esc}(?![\\w-])`).test(sel) ? { other: true } : null;
}

/* A placed instance's opacity, off the box it draws (`box`, ownBoxOf): a host that draws none, display: contents, takes
   no opacity of its own (CSS Display 3 §2.5: it generates no box), where to-code writes this component's override on its
   control. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function boxOpacity(n, style, box) { return +style(box(n, style)).opacity; }
/* A placed instance's box, chosen once, and what the reads after the walk find it by: the root its own mapping names
   under its host (`path`, rootBelowHost) where that is there and not a layer the placing component reads as its own part
   (as ownBoxOf refuses one), else ownBoxOf's (`own`); `at`, its path under the host (null for the host itself); its
   opacity, the host's and its root's compounded where the root is below a host that draws a box, else boxOpacity's
   (`opacityOf`); `flow`, the path of the box in its parent's flow (ownBoxOf's), where its sizes are read; a path no
   browser parses is the host's, never a failed read, and returned as `unread` for the reading to say. Runs in the page (passed as source);
   tested by test-from-code.mjs. */
export function placedBoxOf(n, style, path, own, opacityOf) {
  let root = null, unread = null;
  if (path) try { root = n.querySelector(`:scope ${path}`); } catch { unread = path; }
  // (its place in its parent's flow is ownBoxOf's box either way: an inner root is styled, never laid out, there)
  const below = root && !root.hasAttribute('data-contract-id') ? root : null, flowBox = own(n, style), flow = flowBox !== n ? '> :first-child' : null;
  if (below) return { box: below, at: path, flow, unread, opacity: (style(n).display === 'contents' ? 1 : +style(n).opacity) * +style(below).opacity };
  return { box: flowBox, at: flow, flow, unread, opacity: opacityOf(n, style, own) };
}
/* The boxes the browser lays out in an element's place, for where it is and how big (its geometry, never its styling,
   which ownBoxOf says): its own; for a host that draws none (display: contents, CSS Display 3 §2.5, whose own rect is
   0 by 0), the boxes of its children, a child that is such a host itself the same way, one that draws no box left out
   (no client rects, as childrenMeet takes them); none where it holds none. `style` is getComputedStyle. Runs in the
   page (passed as source); tested by test-from-code.mjs. */
export function laidOutOf(n, style) {
  if (style(n).display !== 'contents') return [n];
  return [...n.children].flatMap((c) => (style(c).display === 'contents' ? laidOutOf(c, style) : c.getClientRects().length ? [c] : []));
}
/* Where an element is drawn, as one rect: the union of the boxes laid out in its place (`laid`, laidOutOf), so a host
   with one child is that child's and one with several spans them all; null where none is laid out (no geometry to
   read, left out). Runs in the page (passed as source); tested by test-from-code.mjs. */
export function laidOutRect(n, style, laid) {
  const rs = laid(n, style).map((b) => b.getBoundingClientRect());
  if (!rs.length) return null;
  const left = Math.min(...rs.map((r) => r.left)), top = Math.min(...rs.map((r) => r.top)), right = Math.max(...rs.map((r) => r.right)), bottom = Math.max(...rs.map((r) => r.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}
/* A part turned a quarter is drawn in a wrapper (to-code.mjs turnedParts, `[data-turn]`): its parent is the wrapper's
   (`up`); where the wrapper is a box, the part is turned and the wrapper is what that parent lays out (`flow`, sized on
   the parent's axes), the part placed inside it at its own size; where the wrapper is none (display: contents) the part
   is laid out itself. `style` is getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function turnOf(n, style) {
  const w = n.parentElement && n.parentElement.hasAttribute && n.parentElement.hasAttribute('data-turn') ? n.parentElement : null;
  const turned = !!w && style(w).display !== 'contents';
  return { wrap: w, up: w ? w.parentElement : n.parentElement, flow: turned ? w : n, turned };
}

/* The nodes an element's own words are in: its children, but for a span of words its state shows (to-markup's
   data-words, one per pointer state whose words differ), whose children stand in its place, and one hidden (by the sheet
   at the state the page is in, else by its hidden attribute), which draws nothing. Shared by wordsRect and wordsAsDrawn; runs in the page (passed as source), where they are handed it. */
export function wordNodes(n, whole = false) {
  const shown = (x) => x.nodeType === 1 && x.hasAttribute && x.hasAttribute('data-words') && (typeof getComputedStyle === 'function' ? getComputedStyle(x).display !== 'none' : !x.hidden);
  // (and a run of its colours, to-markup's data-run: its words are the text's, in their place)
  const run = (x) => x.nodeType === 1 && x.hasAttribute && x.hasAttribute('data-run');
  const own = [...n.childNodes].flatMap((x) => (shown(x) || run(x) ? [...x.childNodes] : x.nodeType === 1 && x.hasAttribute && x.hasAttribute('data-words') ? [] : [x]));
  // (and words drawn one block per paragraph, to-markup's data-paragraph: each block's own, unless asked for the blocks whole)
  return whole ? own : own.flatMap((x) => (x.nodeType === 1 && x.hasAttribute && x.hasAttribute('data-paragraph') ? [...x.childNodes] : [x]));
}

/* A text's colour runs as drawn (to-markup's data-run spans, one per piece of its words the sheet colours): each
   piece's place in the words as drawn, start and end in UTF-16 units as Figma's are, its computed colour (`color`,
   the page's getComputedStyle colour of the span) and which span it is (`run`, its data-run); null with fewer than two. A piece ends where the words drawn up to
   its end end, white space collapsed as the whole text's is, so a space shared across two pieces is counted once, in
   the first, and words beside the pieces (hand-written) in none (`drawn`, wordsAsDrawn; `nodes`, wordNodes). Runs in the page (passed as source); tested by
   test-from-code.mjs. */
export function runsAsDrawn(n, s, color, drawn = wordsAsDrawn, nodes = wordNodes) {
  const runs = [...n.childNodes].filter((x) => x.nodeType === 1 && x.hasAttribute && x.hasAttribute('data-run'));
  if (runs.length < 2) return null;
  const all = drawn(n, s, nodes).length, kids = [...n.childNodes], out = [];
  // (where the words drawn up to the `k`th node end, a mark after them so white space at their end is kept as the whole
  // text keeps it: words between two pieces, written by hand, are the text's own colour, in no run)
  const upTo = (k) => Math.min(all, drawn({ childNodes: [...kids.slice(0, k), { nodeType: 3, textContent: '\u0001' }] }, s, nodes).length - 1);
  let last = 0;
  for (const r of runs) {
    const at = kids.indexOf(r), start = Math.max(last, upTo(at)), end = upTo(at + 1);
    if (end > start) out.push({ start, end, color: color(r), run: r.getAttribute('data-run') });
    last = Math.max(last, end);
  }
  return out.length > 1 ? out : null;
}

/* The boxes a box's own words take on the page: each text node's box, run by run, by `range` (a DOM Range), each
   blank or empty one left out; null where none draws. Each its own, so an element between two runs is not taken as
   covered, and a sibling a margin pulls over one is seen to overlap (the page's overlap, stackLikeDesign's for a placed instance). Runs in the
   page (passed as source); tested by test-from-code.mjs. */
export function wordsRect(n, range, nodes = wordNodes) {
  const out = [];
  for (const c of nodes(n)) {
    if (c.nodeType !== 3 || !c.textContent.trim()) continue;
    range.selectNodeContents(c);
    const b = range.getBoundingClientRect();
    if (b.width > 0 && b.height > 0) out.push([b.left, b.top, b.right, b.bottom]);
  }
  return out.length ? out : null;
}
/* What decides where a part paints among its siblings, as the browser stacks them (CSS 2 Appendix E): `out` where it is
   out of the flow (absolute or fixed: CSS order moves it nowhere, CSS Flexbox 4.1), `lifted` where it paints with
   the positioned in the flow (rules.mjs liftsAlone, passed in: positioned, or a stacking context of its own), and `z`,
   its z-index where one applies (a positioned box, or a flex or grid item: CSS Flexbox 4.3). Read off the boxes laid out
   in its place (`boxes`, laidOutOf), as cssOrderOf; where there are several (a host with two children), `out` only where
   every one is out, `lifted` where any is lifted or out (an absolute box paints with the positioned), and the greatest
   z, a box with none at level 0: the part paints no lower than its highest box, so a z at or below 0 beside a box at
   level 0 says nothing, and a negative one stands only where every box has one. None laid out, nothing said. rules.mjs siblingOrder orders by it. Runs in the page (passed as source); tested by
   test-from-code.mjs. */
export function stackOf(n, style, liftsAlone, boxes) {
  // (a part turned in a wrapper that is a box, as turnOf reads it: the wrapper is what its parent lays out and stacks)
  const w = n.parentElement && n.parentElement.hasAttribute && n.parentElement.hasAttribute('data-turn') ? n.parentElement : null;
  const turned = !!w && style(w).display !== 'contents', up = w ? w.parentElement : n.parentElement;
  const bs = (turned ? [w] : boxes(n, style)).map((x) => style(x));
  if (!bs.length) return {};
  const laid = !!up && /flex|grid/.test(style(up).display);
  const outOf = (b) => b.position === 'absolute' || b.position === 'fixed';
  const zs = bs.map((b) => (b.zIndex && b.zIndex !== 'auto' && (outOf(b) || (!!b.position && b.position !== 'static') || laid) ? +b.zIndex : NaN));
  const said = zs.filter(Number.isFinite), every = said.length === zs.length, z = every ? Math.max(...said) : Math.max(0, ...said);
  // (a box at a negative z paints under level 0, so it lifts the part only where every box is under it)
  const out = bs.every(outOf), lifted = !out && bs.some((b, i) => (every || !(zs[i] < 0)) && (outOf(b) || liftsAlone((p) => b[p.replace(/-([a-z])/g, (_, x) => x.toUpperCase())])));
  return { ...(out && { out: true }), ...(lifted && { lifted: true }), ...(said.length && (every || z > 0) && { z }) };
}

/* An element's own words as it draws them, from its text nodes (an element child's words are that child's, but for the
   span of words its state shows, data-words) and its
   computed style `s`: collapsed, a run of white space is one space (a newline in the source is a space on screen) and a
   node of white space alone between words is one space; preserved (pre, pre-wrap, break-spaces), the text as written, newlines and runs of
   spaces kept, as Figma keeps a text's; preserve-breaks keeps its newlines alone. The ends are trimmed either way (a template's line breaks around a label are not its words).
   white-space-collapse where computed, else white-space (an older browser). Runs in the page (passed as source);
   tested by test-from-code.mjs. */
export function wordsAsDrawn(n, s, nodes = wordNodes) {
  // (words drawn one block per paragraph, to-markup's data-paragraph: each block's words as it draws them, a newline
  // between, as Figma holds a text's paragraphs)
  const blocks = nodes(n, true).filter((x) => x.nodeType === 1 && x.hasAttribute && x.hasAttribute('data-paragraph'));
  if (blocks.length) return blocks.map((b) => wordsAsDrawn(b, getComputedStyle(b), nodes)).join('\n');
  const texts = nodes(n).filter((x) => x.nodeType === 3).map((x) => x.textContent);
  const collapse = s.whiteSpaceCollapse || ({ pre: 'preserve', 'pre-wrap': 'preserve', 'break-spaces': 'break-spaces', 'pre-line': 'preserve-breaks' })[s.whiteSpace] || 'collapse';
  const kept = collapse === 'preserve' || collapse === 'break-spaces';
  // (the nodes joined first, as the browser collapses across them: a node of white space alone between words is a space)
  const x = texts.join('').replace(/\r\n?/g, '\n');
  return (kept ? x : collapse === 'preserve-breaks' ? x.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n') : x.replace(/[ \n\t]+/g, ' ')).replace(/^[ \n\t]+|[ \n\t]+$/g, '');
}

/* What a placed instance's boolean is read as from the layer it shows: on where a copy of the layer found in it is drawn
   (`found`, per copy [drawn, unseen only as a box around it is not drawn]); unknown (null) where every copy is unseen
   only so, or where none is found and a layer around it in its main is gone too (`aroundGone`, as its own reading finds it: this component took
   that layer away whole, as a design hides a checkbox's box and value, and the markup leaves it out, dom.js dressed), so
   it says nothing of the boolean; else off. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function shownState(found, aroundGone) {
  if (found.some(([drawn]) => drawn)) return true;
  return (found.length ? found.every(([, boxed]) => boxed) : aroundGone) ? null : false;
}

/* Whether a layer around a placed instance's boolean's layer is gone (shownState's `aroundGone`): only where this
   component's own reading says so, its mapping (`mapped`, id → selector) naming that layer inside the instance (`id`) and
   finding nothing there (`has`, whether a selector finds an element); one it does not name says nothing. `around`: the
   layers around it in its main, by their ids there. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function aroundGone(around, id, mapped, has) {
  return around.some((rel) => { const q = mapped[`${id}/${rel}`]; return !!q && !has(q); });
}

/* Whether a layer a boolean shows is drawn: laid out, not hidden and painted, or at opacity 0 where the design draws
   that layer at 0 too (`atZero`: a tooltip until hovered, as Figma's boolean shows a layer by its visibility alone);
   one code draws at 0 for good, where the design paints it, is not drawn. `rects` its client rects' count, `cs` its
   computed style. Tested by test-from-code.mjs. */
export function layerShown(rects, cs, atZero = false) { return rects > 0 && cs.visibility !== 'hidden' && (atZero || +cs.opacity > 0); }

/* Whether a contract draws its layer `id` at opacity 0 at some combination: in its anatomy, as a variant sets it or as a
   variant adds it (a tooltip drawn at 0 until hovered). Decided once per component, not per combination: a layer drawn
   at 0 at one combination is taken as shown at 0 at every one, so code drawing it at 0 where the design paints it at
   another combination still reads as shown (the placed instance's props are not matched against the variants here).
   Tested by test-from-code.mjs. */
export function drawnAtZero(c, id) {
  return !!c && [((c.anatomy || {})[id] || {}).opacity, ...(c.variants || []).flatMap((v) => [(v.set || {})[`${id}.opacity`], ((v.add || {})[id] || {}).opacity])].some((o) => o === 0);
}

/* The glyph a box draws where it only wraps one svg and names it (data-icon, as to-markup marks one; data-name, as the
   parity probe reads a library icon's glyph, schema.mjs swap): that name, the box read as the glyph itself, so an icon
   component's host around its inlined svg is one graphic, never a container with a graphic in it; else null. Runs in
   the page (passed as source). Not where the mapping names it a layer the design draws as a frame (`kind`, the design's
   kind of its mapped layer: a padded icon container), which stays a box. Tested by test-from-code.mjs. */
export function glyphBox(n, kind = null) {
  const name = n.getAttribute('data-icon') || n.getAttribute('data-name');
  if (!name || kind === 'container' || n.tagName.toLowerCase() === 'svg' || n.children.length !== 1 || n.children[0].tagName.toLowerCase() !== 'svg') return null;
  return [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) ? null : name;
}

/* A part's id where the code repeats it among the parts read (the n-th of that id): the first keeps it, the rest take
   `_n`, as derive.cjs numbers a repeated layer (Item, Item#2: item, item_2), so a repeat the design holds is met by its
   own id, never read as the layer named with a number (Item 2: item2); a number another part already holds (`taken`: a
   mapped item_2, or one numbered before) is passed over. Runs in the page (passed as source). Tested by
   test-from-code.mjs. */
export const repeatId = (id, n, taken = () => false) => { if (n <= 1) return id; let k = n; while (taken(`${id}_${k}`)) k++; return `${id}_${k}`; };

/* Whether an element is a list's item only for the list's sake: an <li> the mapping does not name, holding one element and
   no words, painting nothing of its own (no fill, border, padding, shadow or outline). The markup keeps lists as lists
   (code-standard rule 1) where the design's frame holds its instances bare, so the walk reads its one child in its
   place, as it reads a turn's wrapper; opaque, unmoved, with no margin or marker, its box its child's. `s` its computed style, `clear` whether a colour paints nothing. Runs in the page
   (passed as source). Tested by test-from-code.mjs. */
export function listWrapper(n, s, clear) {
  if (n.tagName.toLowerCase() !== 'li' || n.hasAttribute('data-figma-id') || n.children.length !== 1) return false;
  if ([...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) return false;
  const none = (v) => !parseFloat(v);
  // (nor see-through, moved, set off by a margin or drawing a marker; and its box its child's, so no min size or room)
  if (+s.opacity !== 1 || (s.transform && s.transform !== 'none') || (s.display === 'list-item' && s.listStyleType !== 'none')) return false;
  const a = n.getBoundingClientRect(), b = n.children[0].getBoundingClientRect();
  if (!['left', 'top', 'width', 'height'].every((k) => Math.abs(a[k] - b[k]) < 0.5)) return false;
  return clear(s.backgroundColor) && (!s.backgroundImage || s.backgroundImage === 'none') && (!s.boxShadow || s.boxShadow === 'none')
    && ['Top', 'Right', 'Bottom', 'Left'].every((k) => none(s[`padding${k}`]) && none(s[`border${k}Width`]) && none(s[`margin${k}`])) && (s.outlineStyle === 'none' || none(s.outlineWidth));
}

/* Whether a glyph box's svg covers the whole box (`box`, `glyph`: their rects, within half a pixel): its layout then places
   nothing, so a glyph box keeps no layout (the room about a glyph a mark's layout says is none), as the design's icon
   instance has none. Runs in the page (passed as source). Tested by test-from-code.mjs. */
export function fillsBox(box, glyph) {
  return !!box && !!glyph && ['left', 'top', 'width', 'height'].every((k) => Math.abs(box[k] - glyph[k]) < 0.5);
}

/* An icon mark's fill of its own (`cs` its computed style, `clear` whether a colour paints nothing: seeThrough): its box
   painted, where no mask cuts a glyph out of it, so a placed component the library does not hold keeps the fill to-code
   writes on it as a box's (a navigation bar's surface), never read as the glyph's colour; else null. Tested by
   test-from-code.mjs. */
export function markFill(cs, clear) {
  const c = String(cs.backgroundColor || '');
  if (!c || clear(c)) return null;
  return [cs.maskImage, cs.webkitMaskImage].every((m) => !m || m === 'none') ? c : null;
}

/* Where a text's words sit in its box, measured, never read off the property css.mjs writes (align-content): the words'
   rect (a Range over them) against the box's content box, where the box has height to spare beyond them; centre where
   the room above and below is even, end where it is below the words' least, else the top, which reads nothing, as does
   a box with no room to spare. `n` the text's element, `s` its computed style. Run in the page. Tested by
   test-from-code.mjs. */
export function alignedOf(n, s) {
  const r = document.createRange(); r.selectNodeContents(n);
  const w = r.getBoundingClientRect(), b = n.getBoundingClientRect(), px = (v) => parseFloat(v) || 0;
  if (!w.height || !b.height) return undefined;
  const top = b.top + px(s.borderTopWidth) + px(s.paddingTop), bottom = b.bottom - px(s.borderBottomWidth) - px(s.paddingBottom);
  // (the words' line box, not their glyphs': a line height under the font's own draws the rect past the line by half
  // the difference each side, which is no room)
  // (lines counted as drawn, never by the rect's height over the line height, which a line height past twice the glyphs'
  // undercounts: each rect joins the line whose band it overlaps by more than half its height, so a bigger word, a
  // smaller or a raised one on a line is that line, not another)
  const bands = [];
  for (const x of [...r.getClientRects()].filter((q) => q.height).sort((a, c) => a.top - c.top)) {
    const l = bands.find((y) => Math.min(y[1], x.bottom) - Math.max(y[0], x.top) > x.height / 2);
    if (l) { l[0] = Math.min(l[0], x.top); l[1] = Math.max(l[1], x.bottom); } else bands.push([x.top, x.bottom]);
  }
  const lh = parseFloat(s.lineHeight), lines = bands.length;
  const half = lh > 0 && lines ? (w.height - lines * lh) / 2 : 0;
  const above = w.top + half - top, below = bottom - (w.bottom - half);
  if (above + below < 4) return undefined;
  if (Math.abs(above - below) <= 1) return 'center';
  if (below <= 1 && above > below) return 'end';
  return undefined;
}
/* What a mark (to-markup's data-icon, a component the library does not hold) keeps of its own box's styling as read: its
   corners, stroke, ring, clipping, shadow and layout (the room about its glyph its frame keeps, which to-code writes on
   the mark). Read in the page, so passed in by name; tested by test-from-code.mjs. */
/* A full focus ring's corner from what tok read at the box's corner (`named`): the token the code's var names there, a
   full corner staying full however far out the ring is drawn; else the box's corner grown by the ring's clearance, as
   to-code's ringOf writes it the other way (the box's corner the ring's less its clearance). */
export const ringCorner = (named, radius, clear) => (typeof named === 'string' ? named : +(radius + clear).toFixed(2));
/* A focus ring's corner from its outline `o` (`radius` the box's corner as computed, `full`, `after`) and `clear`, how
   far its outer edge sits past the box: an outline's outer corner is the box's grown by the offset and the width
   (knowledge/code/figma-handoff.md, Focus rings, Corners: tested in Chromium 2026-10-25; MDN outline; the growth under an
   offset is not yet specified, csswg-drafts #8786), so the ring's corner is `radius + clear`. It is the token the var the code
   writes the box's corner with names, where that var holds that number (`tok(value, css)`, from-code's tok: a box
   written `calc(var(--corner-radius-16) - 4px)` under a 4px clear, as to-code's ringBox writes it, draws the ring at
   that token's 16); else the number. A full corner keeps its old reading where nothing names the grown one (ringCorner).
   An ::after's outline grows by how far it stands past that box's own edge (`o.grow`), not past the ringed box's: a box at
   the ring layer's own edge, its outline inside it, draws its corner as written (to-code's ringBox `layer`).
   Tested by test-from-code.mjs. */
export async function ringRadius(o, clear, tok) {
  // (a square box's ring stays square: browser-fact:outline-zero-radius-stays-square)
  if (!o.radius) return 0;
  const css = o.after ? ['border-top-left-radius::after', 'border-radius::after'] : ['border-top-left-radius', 'border-radius'];
  const by = o.grow ?? clear;
  const grown = await tok(o.radius + by, css);
  if (typeof grown === 'string' || !o.full) return grown;
  return ringCorner(await tok(o.radius, css), o.radius, by);
}
/* The ring a box's `::after` draws as its outline (to-code's ringBox: a box of its own over the ringed one), from the box's
   computed style `s`, the ::after's `f` and the box's rect `r`: its colour and width, its offset from the ringed box's edge
   (that box stands `d` inside it: the box's border less the ::after's inset), its own corner (`corner`, the walk's
   cornerOf, at its own size) and how far its outline stands past its own edge, which that corner grows by (`grow`,
   ringRadius). Null where it draws no outline (`drawn`, shared/outline.mjs outlineDrawn). Runs in the page: passed as
   source, it uses nothing from here. Tested by test-from-code.mjs (in Chrome). */
export function afterRing(s, f, r, corner, drawn) {
  const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
  const fo = f.content && f.content !== 'none' && f.position === 'absolute' && drawn(f);
  if (!fo) return null;
  const d = px(s.borderTopWidth) + px(f.top), c = corner(f.borderTopLeftRadius, r.width - 2 * d, r.height - 2 * d);
  return { color: f.outlineColor, width: fo.width, offset: fo.offset - d, radius: c.radius, full: !!c.full, after: true, grow: +(fo.offset + fo.width).toFixed(2) };
}
// (`padding`: a mark with no layout keeps its own, as the walk reads a box's, ownPaddingRead naming it by its tokens)
export const MARK_FIELDS = ['radius', 'full', 'outline', 'ownOutline', 'border', 'overflow', 'shadow', 'shadowAt', 'shadowAll', 'ringsUsed', 'layout', 'padding', 'rtl'];
/* Whether a mark draws no glyph of its own: no child element, no text of its own (an icon font's ligature, home), and no
   pseudo-element with content (`pseudo` each one's computed content), so the colour it is read at is no glyph's. `text`
   its own text content. Tested by test-from-code.mjs. */
export function glyphless(children, text, pseudo) { return !children && !String(text || '').trim() && pseudo.every((c) => !c || c === 'none' || c === 'normal'); }

/* Whether `m`, found in the placed instance `n` by its layer's selector `q`, is that instance's own layer, not one of
   another instance nested in it (`isRoot`). A layer that is itself a placed component is reached through its host
   (`[data-part=button] > button`): that host is the layer's own, so a selector that ends in a bare tag under the
   component's root also takes a nested copy's. Runs in the page (passed as source). */
export function ownLayer(m, n, q, isRoot) {
  const host = q.replace(/\s*>\s*[a-z][a-z0-9-]*\s*$/i, '');
  for (let up = m.parentElement; up && up !== n; up = up.parentElement) if (isRoot(up) && !(up === m.parentElement && host !== q && up.matches(host))) return false;
  return true;
}

/* The icons' names drawn in a placed instance, in order (`glyphs`), and those drawn in each of its own layers a swap
   swaps (`layerGlyphs`, [layer id, names] as the page orders the layers; `sels`, their selectors by id, each element
   itself included): only where the layer is found, since a selector that matches nothing says nothing. Runs in the page
   (passed as source). Tested by test-from-code.mjs. */
export function glyphsDrawn(n, sels, iconRe, isRoot, ownLayer) {
  const ICON = 'svg, [data-icon]:empty', all = [...n.querySelectorAll('*')];
  const names = (els) => els.flatMap((g) => [g.getAttribute('data-icon'), ...(iconRe ? [...g.classList].map((c) => (c.match(new RegExp(iconRe)) || [])[1]) : [])].filter(Boolean));
  const found = Object.entries(sels || {}).flatMap(([id, q]) => [...n.querySelectorAll(q)].filter((e) => ownLayer(e, n, q, isRoot)).map((e) => [id, e]));
  found.sort((a, b) => all.indexOf(a[1]) - all.indexOf(b[1]));
  return { glyphs: names([...n.querySelectorAll(ICON)]),
    layerGlyphs: found.map(([id, e]) => [id, names([...(e.matches(ICON) ? [e] : []), ...e.querySelectorAll(ICON)])]) };
}

/* Another component's parts its mapping cannot place (a path two of its elements share, which its reading refuses):
   none, said once per component in each project and leg (`where`) on stderr, so the booleans that show them read
   nothing for a reason that is named; a second project or leg read in the same process says it again. */
const UNREAD_PARTS = new Set();
export const unreadWhere = (leg, project) => `the ${leg} leg of ${project.paths.components}`;
/* Another component's parts, by its folder, as `read` places them (its governed reading's elements, null where the
   project has no such component): each element's selector, or none, said, where the reading refuses. */
export const partsReader = (project, leg, read) => (slug) => {
  let els;
  try { els = read(slug); } catch (e) { return unreadParts(unreadWhere(leg, project), slug, e); }
  return els ? Object.fromEntries(Object.entries(els).map(([id, e]) => [id, e.selector])) : null;
};
/* A source's partsOf: each component `targetFor` finds (its target, or null) read by its mapping over its stored spec,
   under the source's leg: the governed source's, else the self leg's, or the second's where it reads its first reading. */
export function sourceParts(project, source, second, targetFor) {
  const { bridge } = req('./derive.cjs'), store = req('../snapshot/store.cjs');
  return partsReader(project, source === 'governed' ? 'governed' : second ? 'second' : 'self', (slug) => {
    const x = targetFor(slug);
    return x ? governedReading(x, bridge(store.readSpec(project.paths.components, slug, { compact: true }))).elements() : null;
  });
}
export function unreadParts(where, slug, e) {
  const k = `${where}\n${slug}`;
  if (!UNREAD_PARTS.has(k)) { UNREAD_PARTS.add(k); console.error(`${slug}: its parts are not read where it is placed (${where}): ${e.message}`); }
  return null;
}

/* Each layer's selector under `container`, by the writer's own id (`mapping`, the self site's, drawn here), never back through the stored paths: two parts may
   share one (a select's two value texts). None for a contract that cannot be drawn: every reading asks this of the whole
   library, and only those that place it need it. */
export function partsById(mapping, container) {
  try { return Object.fromEntries(Object.entries(mapping().byId).map(([id, sel]) => [id, `${container} ${sel}`])); } catch { return null; }
}

/* The selectors, by id, of the layers a placed component's swaps swap, by the writer's ids, which only the self site
   has: a governed reading finds none, and its first glyph drawn stands. */
export function swappedLayers(fc, L, slug) {
  const parts = fc && L.swapPartsOf?.(slug);
  if (!parts) return {};
  return Object.fromEntries(Object.values(fc.props).filter((q) => q.type === 'instance' || q.type === 'swap').flatMap((q) => q.swaps || []).filter((l) => parts[l]).map((l) => [l, parts[l]]));
}

/* A layer's name where the walk reads it inside a placed component (`inside`: that instance's id): the markup there is
   the placed component's own, so its data-figma-name is that component's name for its layer (Select's
   <ChevronDownIcon>), never this design's for the layer the mapping places on it (a date picker's <SelectClearIcon>):
   the design's own (`names`, by id; none where its id spells it) is taken. Elsewhere the markup's; where the markup
   carries none, the design's for a layer the mapping places (`names`, a governed reading's: the mapping's path states
   which Figma layer it is, so its name is declared, never borrowed: a page footer's side action, the design's Button
   under the id showSideActionButton). Runs in the page (passed as source); tested by test-from-code.mjs. */
export function nameInside(inside, id, markup, names) {
  if (inside && names && String(id).startsWith(`${inside}/`)) return names[id] ?? null;
  return markup ?? (!inside && names && id != null ? names[id] ?? null : markup);
}

/* The props a pointer state gives a placed component drawn once (a tag holding a dismiss button inside a dropdown at
   focus, to-code pointerRestyledOf), as the sheet states them at the forced state in its own custom property
   (figmaWithProperty, read in the page through statedName): URL search parameters by Figma's names, each over what the
   instance's markup says, which no pointer state changes; none stated, the markup's stand. Tested by test-from-code.mjs. */
export function withStated(w, stated) {
  if (stated) Object.assign(w, Object.fromEntries(new URLSearchParams(stated)));
  return w;
}
/* The design name a sheet states for a layer at the pointer state the page is forced to (to-code pointerNamesOf: the
   part's own custom property, figmaNameProperty), from that property's computed value: one CSS string, its escapes
   undone (w3.org/TR/css-syntax-3/#consume-escaped-code-point), an empty one naming nothing (''); null where none is
   stated (the property unset, its computed value empty: the markup's data-figma-name says it). A value set that is no
   single string, which no sheet of the toolkit's writes, is refused, never read as the attribute. An unregistered custom property's computed value is its specified value, var() substituted
   (w3.org/TR/css-variables-1/#defining-variables). Runs in the page (passed as source); tested by test-from-code.mjs. */
export function statedName(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  const m = /^(["'])((?:[^"'\\\n]|\\[\s\S]|(?!\1)["'])*)\1$/.exec(raw);
  if (!m) throw new Error(`a design name stated as ${raw}, no single CSS string: the sheet's figma-name property is refused`);
  return m[2].replace(/\\(?:([0-9a-fA-F]{1,6})[ \t\n]?|([\s\S]))/g, (_, hex, ch) => {
    const n = hex ? parseInt(hex, 16) : null;
    // (a zero, a surrogate or one past the last code point is U+FFFD, as the spec says; an escaped newline is nothing)
    return n == null ? (ch === '\n' ? '' : ch) : n === 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff) ? '\ufffd' : String.fromCodePoint(n);
  });
}

/* Whether a layer of a reading sits inside a placed component's insides: an instance among its ancestors. An outline
   there is that layer's own stroke (a spinner's ellipse), never the focus ring a focused render draws on this
   component's own boxes; so is one on a placed component drawn as an icon mark (`marks`), whose box to-code styles
   as the instance's own, and on one drawn open (another library's, the walk's `foreign`), read back as that instance,
   whose insides are inside it. Tested by test-from-code.mjs. */
export function insidePlaced(raw, id, marks = new Set()) {
  // (a placed component drawn as an icon mark is its own box: its outline its own stroke, as to-code writes it there)
  if (marks.has(id)) return true;
  const by = new Map(raw.map((e) => [e.id, e])), placed = (e) => e.kind === 'instance' || typeof e.foreign === 'string';
  if (placed(by.get(id) || {}) && (by.get(id) || {}).kind !== 'instance') return true;
  for (let up = by.get((by.get(id) || {}).parent); up; up = by.get(up.parent)) if (placed(up)) return true;
  return false;
}

/* A placed part's point with, on an axis code centres it, its far edge as measured (`inset`: its x, y, end and bottom in
   its parent), as derive.cjs writes a centred part's: (x - end) / 2 is its centre's distance from the parent's. A far edge
   already said stays. And on an axis code scales it with its parent (a share), its far edge as measured too, as derive.cjs
   writes a scaled part's where the parent states no number: x + w + end is the parent's size it is a share of.
   Tested by test-from-code.mjs. */
export function centredEdges(at, constraints, inset) {
  const out = { ...at }, far = (c) => c === 'center' || c === 'scale';
  if (far(constraints.horizontal) && out.end == null && inset.end != null) out.end = inset.end;
  if (far(constraints.vertical) && out.bottom == null && inset.bottom != null) out.bottom = inset.bottom;
  return out;
}

/* A placed part's far edge (`side` end or bottom) as Figma measures it, from its parent's outer edge: the inset the sheet
   writes (`px`), which CSS measures from the parent's padding edge (CSS 2.2 §10.1, https://www.w3.org/TR/CSS22/visudet.html#containing-block-details),
   and the border the parent draws in its layout on that side (`border`, as read: its width, or its four `sides`). The
   inset alone where the parent draws none; null where either is no number, or the border no whole px, which Chrome
   snaps to the device's pixels as it lays it out (css-values-4, https://drafts.csswg.org/css-values-4/#snap-a-length-as-a-border-width):
   the caller then takes the edge as measured. Tested by test-from-code.mjs. */
export function farEdge(px, border, side) {
  if (typeof px !== 'number') return null;
  if (!border || !border.inLayout) return px;
  const w = border.sides ? border.sides[side] : Array.isArray(border.width) ? border.width[{ top: 0, end: 1, bottom: 2, start: 3 }[side]] : border.width;
  return Number.isInteger(w) ? +(px + w).toPrecision(12) : null;
}

/* A border's widths as Figma's sides (top, end, bottom, start) from the four Chrome computes (`bw`: top, right, bottom,
   left): start and end by the box's direction, as css.mjs writes them (border-inline-start and -end, CSS Logical 1 §6.3,
   https://drafts.csswg.org/css-logical-1/#border-width): right to left, the start is the right, as paddingOf reads a
   padding. One width where all four are one, else each side's. Tested by test-from-code.mjs. */
export function borderSides(bw, rtl = false) {
  const fw = rtl ? [bw[0], bw[3], bw[2], bw[1]] : bw;
  return fw.every((v) => v === fw[0]) ? { width: fw[0] } : { width: fw, sides: { top: fw[0], end: fw[1], bottom: fw[2], start: fw[3] } };
}

/* The design's name for each layer the mapping places (none where its id spells it), for nameInside: from the contract
   the markup was drawn from (`drawnFrom`: on --second, the first reading, so a name the first trip changed shows as the
   drift it is, and a layer only that reading has is named), else the design's. Tested by test-from-code.mjs. */
/* The leaves two values differ at, as dotted paths (a key or an index added or gone is one: a variant's set field is variants.3.set.label.radius). */
export function changedPaths(a, b, at = '', out = []) {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  const obj = (x) => x && typeof x === 'object';
  if (obj(a) && obj(b) && Array.isArray(a) === Array.isArray(b)) { for (const k of [...new Set([...Object.keys(a), ...Object.keys(b)])]) changedPaths(a[k], b[k], at ? `${at}.${k}` : k, out); return out; }
  out.push(at);
  return out;
}

/* What a reading takes from the design it is compared against, by the rule that takes it: `take(rule, reading, step)`
   tags every field the step changed (none where the code already said the same), `add(rule, path)` one named by hand.
   eval.mjs classes each tagged field (INPUTS, COMPLEMENT, assistClass: an input echo, a complement or a guess) and counts
   a component holding a guess as the same only as assisted, never strictly: a field guessed was not compared.
   `out()` { rule: [path] }, sorted. */
export function assistsOf() {
  const by = new Map();
  const add = (rule, ...ats) => { for (const at of ats) { if (!by.has(rule)) by.set(rule, new Set()); by.get(rule).add(at); } };
  const take = (rule, reading, step) => { const was = JSON.parse(JSON.stringify(reading)); const r = step(); add(rule, ...changedPaths(was, JSON.parse(JSON.stringify(reading)))); return r; };
  const out = () => Object.fromEntries([...by].sort(([a], [b]) => byCodePoint(a, b)).map(([r, s]) => [r, [...s].sort()]));
  return { add, take, out };
}

/* The fields a root read in the design's room (its width, or a fill's canvas) holds at that room's number: the design's,
   so assisted: the canvas's width an input echo (eval.mjs INPUTS, not scored), the root's width a guess. `e` a read element, `room` the width it was given (none: nothing), `own` whether the root's own sheet
   states its width (rootSaysWidth): then that width is the code's, whatever the room. A fill's canvas is the room
   itself, which no sheet states (css.mjs writes no width on a root that fills), so it stays the design's. */
export function roomTaken(e, room, own = false) {
  if (!room || e.parent != null) return [];
  return [!own && e.width === room && `anatomy.${e.id}.width`, e.canvas && e.canvas.width === room && `anatomy.${e.id}.canvas.width`].filter(Boolean);
}
/* Whether a root's own declarations (`own`, SIZING_CSS as written) state its width as a length: a fixed root's
   inline-size, as css.mjs writes one; none, a percentage, a calc() with one or a keyword leaves it to the box it is
   placed in (rules.mjs sizeFromCss, read with no parent). A custom property is the root's own only where it resolves on
   the element (`resolved`, its computed value, varWidthOn) to a length that is no percentage: a token of 100% fills the
   room like none. A var() inside anything else (calc(var(--pct))) is resolved by no one here, so it is the room's.
   Tested by test-from-code.mjs. */
export function rootSaysWidth(own, resolved = null) {
  const v = sizeFromCss('width', own, {}, { root: true }).value;
  if (v === 'fill' || v === 'hug') return false;
  if (/var\(/.test(v)) return /^var\(/.test(v) && typeof resolved === 'string' && new RegExp(`^(${NUMBER}(px|rem|em)|0)$`).test(resolved.trim());
  // (a guard, not a reading: sizeFromCss already turns a bare percentage away, so only a calc() holding one gets here)
  return !/%/.test(v);
}
/* A width written as var(--name[, fallback]) resolved on the element `q` (the custom property's computed value, its own
   var()s substituted; else the fallback); null where the page says none. The fallback only matters should sizeFromCss
   come to accept var(--x, fallback) as a length: its LENGTH takes a bare var(--x) alone today. Runs in the page (call's
   source). */
export function varWidthOn([q, v]) {
  const n = document.querySelector(q), m = /^var\(\s*(--[\w-]+)\s*(?:,(.*))?\)$/.exec(String(v).trim());
  if (!n || !m) return null;
  return getComputedStyle(n).getPropertyValue(m[1]).trim() || (m[2] || '').trim() || null;
}

/* An icon's colour as read: the token `tokOf` finds for the colour it is drawn in; none (undefined) for one coloured
   with nothing (transparent: to-code's icon whose glyph Figma paints with nothing, its fills emptied) or none read.
   Tested by test-from-code.mjs. */
/* A colour named as CSS's currentColor keyword (the colour a box inherits), alone; never where it is the library's own
   variable of that name (`token`, the settings' currentColorToken), a colour of its own (report 205c4d61). */
export const inheritsColour = (v, token = null) => typeof v === 'string' && v !== token && /^\s*currentcolor\s*$/i.test(v);
/* Whether a fill the page painted (`bg`, computed) reads as currentColor: where the code's fill, followed up its var
   chain, is the keyword (`says`, external.mjs saysCurrentColor: never a token set somewhere above that happens to match),
   and the box's computed `color` is that very colour, measured. The code's statement, whatever the design names there
   (toolkit-standard §D 15: never a token by value the code does not state). Tested by test-from-code.mjs. */
export const keywordFill = (bg, colour, says) => says === true && colour != null && sameColour(bg, colour);
/* Whether a part's box keyword is left to markInherits' decision rather than keywordFill's: on the self leg (`self`)
   alone, where ownGlyphColour runs, and only for a glyph it is run over (saidGlyph by the module's `glyphs`); on any other
   leg, or a part no said glyph, keywordFill reads the box. Tested by test-from-code.mjs. */
export const glyphKeywordByDesign = (self, glyphs, e) => !!self && saidGlyph(glyphs, e);
/* Whether a mark's authored color or fill (`v`) is a colour of its own: a reset that hands the colour on (currentColor,
   inherit, unset, revert), or a stroke icon's fill: none, sets none; `initial` does (CanvasText for color, black for
   fill: CSS Color 4 §7, SVG 2 fill's initial value). Tested by test-from-code.mjs. */
export const setsColour = (v) => v != null && !/^\s*(currentcolor|inherit|unset|revert|revert-layer|none|transparent)\s*$/i.test(v);
/* Whether the colour read on a mark (`id`, a placed icon drawn as one element) is CSS's currentColor: where the code sets
   no colour on the mark of its own (`own` false), the part is a mark (`isMark`: a plain svg glyph with no colour rule is
   not), the mark's own paint (its fill, or the background of a mark drawn as a masked box), followed up its var chain,
   is the keyword (`says`, external.mjs paintsCurrentColor: a mark painted with a token is no keyword), and the design (`here`, its anatomy at this
   combination) binds the instance no colour of its own and draws one graphic under it, painted currentColor. Else the
   token read stays. Tested by test-from-code.mjs. */
/* Whether a part paints its glyph as a box, its own masked background (external.mjs paintsCurrentColor's `box`): a mark
   (`isMark`, the walk's: no svg element itself) that holds no svg (`svgInside`). A box that wraps an svg (glyphBox: a
   data-icon span around its inlined glyph) paints by that svg's fill, as an svg mark does; the tag alone never decides.
   Tested by test-from-code.mjs. */
export const paintsAsBox = (isMark, svgInside) => !!isMark && !svgInside;
export const markInherits = (isMark, own, here, id, says, token = null) => !own && says === true && inheritsColour(markDesignFill(isMark, here, id), token);
/* The fill the design gives a part (`here`, its anatomy at this combination): its own; for a mark (a placed icon the code
   draws as one element, `isMark`) that sets none, the fill the graphics the design draws under it share. None (undefined)
   otherwise: a plain svg glyph that is no mark, or a mark over graphics of different fills. Tested by test-from-code.mjs. */
export const markDesignFill = (isMark, here, id) => {
  if (!here) return undefined;
  if (here[id] && here[id].background != null) return here[id].background;
  if (!isMark) return undefined;
  const glyphs = Object.entries(here).filter(([k, v]) => k.startsWith(`${id}/`) && v && v.kind === 'graphic');
  const fills = [...new Set(glyphs.map(([, v]) => v.background))];
  return fills.length === 1 ? fills[0] : undefined;
};
/* Whether a placed instance's own children can be drawn over one another, as the page lays them out: with two or more
   drawn, one placed out of the flow, or two whose boxes meet, a box of either's own descendants included (a part that
   spills out of its parent). Where they cannot, the order they paint in shows nowhere (stackLikeDesign). Not counted: a
   pseudo-element's box and what a shadow root draws, which no element box here reports. `box` the instance's own box
   (ownBoxOf), `style` getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs, in Chrome. */
export function childrenMeet(box, style) {
  const kids = [...box.children].filter((c) => c.getClientRects().length && style(c).display !== 'none');
  if (kids.length < 2) return false;
  if (kids.some((c) => /^(absolute|fixed)$/.test(style(c).position))) return true;
  const boxes = kids.map((c) => [c, ...c.querySelectorAll('*')].filter((n) => n.getClientRects().length).map((n) => n.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0));
  const meet = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
  return boxes.some((as, i) => boxes.slice(i + 1).some((bs) => as.some((a) => bs.some((b) => meet(a, b)))));
}
/* Whether the walk marks a box (its kind, whether it is a mark, the fill read so far, its computed style `cs`) as painted
   clear inside a placed component (`inside`), for readCleared: a container or a mark with no fill and no layer over it.
   Passed into the page as source. Tested by test-from-code.mjs. */
export function paintedClear(inside, kind, mark, background, cs, clear) { return !!inside && (kind === 'container' || (kind === 'graphic' && !!mark)) && background === undefined && clear(cs.backgroundColor) && cs.backgroundImage === 'none'; }
export const iconColour = async (v, tokOf) => (!v || clearValue(v) ? undefined : tokOf(v));
// a colour value that paints nothing (a transparent token: a ghost button's fill)
export const clearValue = (v) => {
  if (typeof v !== 'string') return false;
  const t = v.trim().toLowerCase();
  if (t === 'transparent' || /^#([0-9a-f]{3}0|[0-9a-f]{6}00)$/.test(t)) return true;
  // the alpha, a fourth comma value or one after a slash: rgb(255, 0, 0) has none
  const m = /^(?:rgba?|hsla?)\((?:[^,/)]+,){3}\s*([^,/)]+)\)$/.exec(t) || /^[a-z-]+\([^/)]*\/\s*([^/)]+)\)$/.exec(t);
  return !!m && parseFloat(m[1]) === 0;
};
/* Whether a computed box-shadow draws no shadow: none, or only the rings a stroke is drawn in (each layer unblurred, as
   css.mjs writes a stroke; an effect style's shadow blurs). Run in the page too, as its source. */
export function shadowOnlyRings(bs) {
  if (!bs || bs === 'none') return true;
  // (a ring: unblurred, unmoved and spread all round; a side's edge: unblurred, unspread, moved along one axis only)
  return bs.split(/,(?![^(]*\))/).every((l) => {
    const [x, y, blur, spread] = (l.replace(/[a-z-]+\([^)]*\)/g, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px/g) || []).map(parseFloat);
    if (x === undefined || y === undefined || (blur || 0) !== 0) return false;
    return (spread || 0) !== 0 ? x === 0 && y === 0 : (x === 0) !== (y === 0);
  });
}
/* The computed box-shadow's layers left as the effect once its border rings are taken (`isBorder(layer, i)`): `shadow`,
   their text, and `shadowAt`, where each stands among the computed layers (`at`, of `of`), so a layer's colour token is
   read from that layer's own text alone, never a ring's beside it (the carbon slider knob: var(--focus) ring, then an
   inner shadow written #ffffff, 2026-12-18). Null when every layer is a ring. Run in the page too, as its source.
   Tested by test-from-code.mjs. */
export function shadowDrops(layers, isBorder) {
  const at = layers.map((p, i) => i).filter((i) => !isBorder(layers[i], i));
  return at.length ? { shadow: at.map((i) => layers[i]).join(','), shadowAt: { at, of: layers.length } } : null;
}
/* A placed component the page draws no stroke on (no border, ring or outline read: `strokeless`) where its component's
   root has one at its props has had it cleared, as to-code writes a contract's `none` (rules.mjs CLEARED): read back so.
   Its fill likewise. The mark goes from every part. (A colour style code has none of: never read.) */
export function readCleared(anatomy, mains, valueOf = () => undefined, { squared = false } = {}) {
  const { atProps, placedAs, placedMatch, dims, cornered } = req('./derive.cjs');
  const painted = (v) => typeof v === 'string' && v !== CLEARED && !clearValue(v) && !clearValue(valueOf(v));
  // (a layer inside a placed component: that component's part it is drawn as, at the nearest instance's props, by
  // derive's own match, once per instance)
  const partsOf = new Map();
  const partOf = (k) => {
    let hid = null;
    for (let up = (anatomy[k] || {}).parent; up && !hid; up = (anatomy[up] || {}).parent) if ((anatomy[up] || {}).kind === 'instance') hid = up;
    const h = hid && anatomy[hid], m = h && h.component && mains(h.component, h.key);
    if (!m) return null;
    if (!partsOf.has(hid)) { const { M } = placedAs(anatomy, hid, m, mains); partsOf.set(hid, { M, match: placedMatch(M, Object.fromEntries(Object.keys(anatomy).filter((q) => q.startsWith(`${hid}/`)).map((q) => [q.slice(hid.length + 1), anatomy[q]]))) }); }
    const { M, match } = partsOf.get(hid), mk = match[k.slice(hid.length + 1)];
    return mk ? M[mk] : null;
  };
  for (const [k, e] of Object.entries(anatomy)) {
    if (!e || (!e.strokeless && !e.fillless && !e.shadowless && !e.clipless && !e.blendless && !e.opaque && !e.squared)) continue;
    const stroke = !!e.strokeless, fill = !!e.fillless, shade = !!e.shadowless, clip = !!e.clipless, blend = !!e.blendless, opaque = !!e.opaque, square = !!e.squared;
    delete e.strokeless; delete e.fillless; delete e.shadowless; delete e.clipless; delete e.blendless; delete e.opaque; delete e.squared;
    // a layer inside a placed component the page paints clear (`fillless`) where that component's part has a fill: cleared,
    // as to-code writes a contract's background none there (a read-only field's emptied background)
    if (e.kind !== 'instance') { const x = fill && e.background === undefined && !e.paint && partOf(k); if (x && x.kind === e.kind && painted(x.background)) e.background = CLEARED; continue; }
    const m = e.kind === 'instance' && e.component && mains(e.component, e.key), R = m && atProps(m, e.with || {}).root;
    if (stroke && R && R.border && typeof R.border === 'object' && R.border.color != null && e.border === undefined) e.border = CLEARED;
    // (and a fill the page paints clear, `fillless`, where its root has one: cleared too, as to-code writes a contract's
    // background none; never a fill merely left unread)
    if (fill && R && typeof R.background === 'string' && R.background !== CLEARED && !clearValue(valueOf(R.background)) && e.background === undefined) e.background = CLEARED;
    // (and a shadow the page draws none of, `shadowless`, where its root has one; never one with no style, whose values the
    // snapshot never records and no sheet draws: drawing none of it there clears nothing)
    if (shade && R && ((typeof R.shadow === 'string' && R.shadow !== CLEARED && R.shadow !== 'literal') || (R.shadow && Array.isArray(R.shadow.layers))) && e.shadow === undefined) e.shadow = CLEARED;
    // (and a clip the page draws none of, `clipless` (its computed overflow visible), where its root clips: stopped, UNCLIPPED)
    if (clip && R && R.overflow === 'hidden' && e.overflow === undefined) e.overflow = UNCLIPPED;
    // (and a blend the page draws none of, `blendless` (its computed mix-blend-mode normal), where its root has one: set
    // back, UNBLENDED)
    if (blend && R && R.blend && R.blend !== UNBLENDED && e.blend === undefined) e.blend = UNBLENDED;
    // (and an opacity the page draws at 1, `opaque`, where its root is below it: set back, said 1, as derive's cleared()
    // says it; the reading records every opacity below 1, so this is no opacity merely unread)
    if (opaque && R && dims(R.opacity) && e.opacity === undefined) e.opacity = 1;
    // (and corners the page computes square, `squared` (cornersOf read none), where its root rounds them: squared off, 0,
    // as derive's cleared() says it and css.mjs writes it, border-radius: 0)
    // (only where the page is the toolkit's own, `squared`, whose sheet writes the placed component's corners on it: a
    // project's own sheet squaring a root the design rounds is no override by this placement)
    if (squared && square && R && cornered(R.radius) && e.radius === undefined) e.radius = 0;
  }
  return anatomy;
}

/* A control a disabled host places (a card's checkbox, a menu item's compact button) takes `disabled` from it in code, so
   it cannot be clicked or focused, and draws no dim of its own: the host's one dim is the only one (code-standard rule
   62). The design cannot draw that state without a second dim, so it places the control at its enabled state. Read so,
   at the enabled one: an instance whose axes its markup says otherwise only for its disabled (`enabledAs`, from-code's
   mark), drawn opaque (`opaque`, its computed opacity 1) and no part of it dimmed where its component's is not, under the
   host's root dimmed by that same dim and nothing between, where `host` (the design's own anatomy at the combination
   read) dims its root to it too and places the control at that enabled state, and whose component draws the two states
   alike but for its root's dim, by the same value. Opacities are compared as values (`valueOf` a token's percentage), so
   a token at 100% dims nothing. Anything else keeps what it was read as: a control dimmed again or inside, one whose
   disabled state draws more than the dim, one under a host not disabled, or dimmed for another reason (a hover's 0.9).
   The mark goes from every part. Changes `anatomy`. */
export function inheritedDisabled(anatomy, mains, host = null, valueOf = () => undefined) {
  const level = (o) => { if (o == null) return 1; if (typeof o === 'number') return o; const v = Number(valueOf(o)); return Number.isFinite(v) ? v / 100 : null; };
  const near = (x, y) => x != null && y != null && Math.abs(x - y) < 0.005;
  const undimmed = (M) => Object.fromEntries(Object.entries(M).map(([k, x]) => { if (k !== 'root') return [k, x]; const { opacity: _, ...r } = x; return [k, r]; }));
  const R = anatomy.root, dim = R ? level(R.opacity) : null, drawn = host && host.root ? level(host.root.opacity) : null;
  for (const [id, e] of Object.entries(anatomy)) {
    if (!e || !e.enabledAs) continue;
    const enabled = e.enabledAs;
    delete e.enabledAs;
    if (e.kind !== 'instance' || !e.opaque || !e.with || !(dim < 1) || !near(dim, drawn)) continue;
    // (the host's root the one dim above it: no layer between dims)
    let between = false;
    for (let up = e.parent; up && up !== 'root' && !between; up = (anatomy[up] || {}).parent) between = !near(level((anatomy[up] || {}).opacity), 1);
    const placed = host[id], m = !between && placed && placed.kind === 'instance' && e.component && mains(e.component, e.key);
    if (!m || !Object.entries(enabled).every(([ax, v]) => (placed.with || {})[ax] === v)) continue;
    const to = { ...e.with, ...enabled }, was = atProps(m, e.with), now = atProps(m, to);
    if (!was.root || !now.root || !near(level(was.root.opacity), dim) || !near(level(now.root.opacity), 1) || !isDeepStrictEqual(undimmed(was), undimmed(now))) continue;
    // (no part of it dimmed where its component's part at the enabled state is not, by the same value)
    const inside = Object.entries(anatomy).filter(([k]) => k.startsWith(`${id}/`));
    if (inside.some(([k, x]) => !near(level(x.opacity), level((now[k.slice(id.length + 1)] || {}).opacity)))) continue;
    e.with = to;
  }
  return anatomy;
}

/* A text's type (typedText) where the code names several styles by one spelling (`named`, namedStyles: a remote
   library's `🌮 Body/M` beside `Body/M`, which the token build writes as one property): of those, the one whose values
   the page draws, as the code's own word and its rendering say it; where none or several of them hold, every style as
   typedText reads it. Tested by test-from-code.mjs. */
export function codeStyled(t, named, styles, opts = {}) {
  if (named.length > 1) { const mine = typedText(t, { ...opts, styles: styles.filter((s) => named.includes(s.name)) }); if (mine.pick.token) return mine; }
  return typedText(t, { ...opts, styles });
}

/* Whether a layer's name in the reading is the design's rather than the markup's (nameInside with the design's names
   against without), inside a placed component: one only the design gives, or the markup's own the design drops. Outside
   one, a name the mapping places is declared (nameInside), never borrowed. A name unsaid is the one its id spells back
   (keepsName, as derive leaves it unsaid): the design's none and the markup's Top spacer at topSpacer are one name. */
export function nameBorrowed(inside, id, markup, names) {
  const said = (n) => (n == null || !keepsName(n, id) ? null : n);
  return !!inside && said(nameInside(inside, id, markup, names)) !== said(nameInside(inside, id, markup, null));
}

/* derive's ownInsides on a reading, tagging what the design's colours decide: a colour on a placed icon kept only where
   the design states one (`coloured`), so one dropped for its silence is the design's, said under design-colour-kept. */
export function colourKept(A, anatomy, mains, opts) {
  const { ownInsides } = req('./derive.cjs');
  const alone = opts.coloured ? JSON.parse(JSON.stringify(anatomy)) : null;
  if (alone) ownInsides(alone, mains, { ...opts, coloured: null });
  ownInsides(anatomy, mains, opts);
  if (alone) A.add('design-colour-kept', ...changedPaths(alone, JSON.parse(JSON.stringify(anatomy))).map((q) => `anatomy.${q}`));
  return anatomy;
}

export function layerNames(ids, design, drawnFrom = null) {
  const c = drawnFrom || design;
  if (!c) return null;
  const at = (id) => (c.anatomy || {})[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean) || {};
  return Object.fromEntries(ids.map((id) => [id, at(id).name ?? null]));
}

/* The layer a design draws as box `id`'s focus ring, which code draws as that box's outline (to-code's ringOf, the one
   rule): its key and name, so a ring read back from an outline is the design's own layer (a library's `focusBorder`),
   and a synthesised `<id>/focusRing` only where the design has none. For a render (`when`, the design's props) it is
   the outline to-code draws there: of the layers its expanded anatomy holds that ringOf takes for this box, the last,
   whose outline to-code writes over the others' (a {focus, invalid} render's error stroke over the ring {focus} adds).
   With no render, or none there, the one most focus variants add, then the broadest of them's (fewest props in its
   `when`). A design layer the reading already holds (code drew it as a box of its own) is not taken twice. Only a layer
   a variant adds is found, as ringOf finds one: a ring kept in the base anatomy and shown by a variant's `set` is not,
   and stays a focusRing. `settings`: the library's, as to-code writes under them (the house's unless given).
   Tested by test-from-code.mjs. */
export function ringKeyOf(design, id, taken = {}, when = null, settings = undefined) {
  const own = `${id === 'root' ? '' : `${id}/`}focusRing`;
  if (!design || !design.props) return { key: own };
  const named = ([k, e]) => ({ key: k, ...(e.name && { name: e.name }) });
  if (when) {
    const w = { ...variantDefaults(design), ...when }, a = expand(design, w);
    const here = Object.entries(a).filter(([k, e]) => e && e.parent === id && !(k in taken) && ringOf(design, w, k, e, a, settings));
    if (here.length) return named(here[here.length - 1]);
  }
  const hits = new Map(); // key → { name, n: focus variants adding it, keys: the fewest props a variant adding it names }
  for (const v of design.variants || []) {
    const a = { ...(design.anatomy || {}), ...(v.add || {}) };
    for (const [k, e] of Object.entries(v.add || {})) {
      if (e.parent !== id || k in taken || !ringOf(design, v.when || {}, k, e, a, settings)) continue;
      const h = hits.get(k) || { ...named([k, e]), n: 0, keys: Infinity };
      h.n++; h.keys = Math.min(h.keys, Object.keys(v.when || {}).length); hits.set(k, h);
    }
  }
  const all = [...hits.values()];
  const best = all.find((h) => h.key === own) || all.sort((x, y) => y.n - x.n || x.keys - y.keys)[0];
  return best ? { key: best.key, ...(best.name && { name: best.name }) } : { key: own };
}

/* A render's args as a design's props: each code prop as the design prop of its key, else the one the mapping's joins
   give it (a library's styleOption for Style), its value in the design's spelling. The render's state (the `__state` arg)
   is the design's interaction prop's, whatever that prop is called: the value of the same word, else the one the
   house's pseudo-classes (to-code's pseudoClasses, the stylesheet's; `settings` theirs, the house's unless given) force
   as this state is forced (`pseudoOf`), a value of several words kebab-cased as their keys are.
   Tested by test-from-code.mjs. */
export function designCombo(design, props, joinedProps, args, pseudoOf = {}, settings = undefined) {
  const combo = {};
  if (!design) return combo;
  const low = (x) => String(x).toLowerCase(), bare = (x) => String(x || '').replace(/^:+/, '');
  const joinedTo = (j) => (typeof j === 'string' ? j : j && typeof j === 'object' ? j.code || j.arg : null);
  for (const [k, q] of Object.entries(props)) {
    if (!q.code || args[q.code] === undefined) continue;
    // a text and the boolean its emptiness says share a code prop (emptyShows): each takes its own kind of value
    if (q.emptied !== undefined) { if (design.props[k]) combo[k] = args[q.code] !== false && args[q.code] !== ''; continue; }
    if (q.type === 'string' && typeof args[q.code] === 'boolean' && Object.values(props).some((p) => p.emptied !== undefined && p.code === q.code)) continue;
    // (a slot and the axis that says whether it is given share a code prop (unsetSlots): the axis's value is the design's)
    // (asked in the design's words, or sent as the code takes it: the slot's stand-in is the other value)
    if (q.unsetAt !== undefined) {
      // (any value but the one that leaves it unset fills the slot: the stand-in, the mapping's own words, the other value)
      const unset = String(args[q.code]) === q.unsetAt, other = q.type === 'boolean' ? q.unsetAt !== 'true' : q.values.find((w) => w !== q.unsetAt);
      if (design.props[k]) combo[k] = unset ? (q.type === 'boolean' ? q.unsetAt === 'true' : q.unsetAt) : other;
      continue;
    }
    if (unsetBy(props, q)) continue;
    const [ik, ip] = q.code === '__state' ? Object.entries(design.props).find(([, p]) => p.role === 'interaction') || [] : [];
    if (ip) {
      const s = args.__state, ps = pseudoClasses(settings), forced = (pseudoOf[s] || {}).pseudo, dk = ik, d = ip;
      const v = (d.values || []).find((w) => low(w) === low(s)) ?? (forced ? (d.values || []).find((w) => ps[kebab(w)] && bare(ps[kebab(w)]) === bare(forced)) : undefined);
      if (v !== undefined) combo[dk] = v;
      continue;
    }
    const named = !design.props[k] && Object.keys(design.props).find((dk2) => joinedTo((joinedProps || {})[dk2]) === q.code);
    const dk = design.props[k] ? k : named || k, d = design.props[dk];
    if (!d) continue;
    // (a design boolean joined to a code prop that is not a boolean: the join's own table first (`values`, design value
    // to code value: Hidden or 0 at false), then true and false said as words, then a value that names what it shows, Show
    // icon to an icon's name: true at a glyph, false at none, 0 or nothing, as showsNothing names it)
    // (the join's table holds only the side off the default where it was read from the design's variants: a two-valued code
    // prop's other value is the other side; one value on both sides says nothing and falls through)
    const asBoolean = (v) => {
      const table = ((joinedProps || {})[dk] || {}).values || {}, sides = Object.keys(table).filter((w) => /^(true|false)$/i.test(w));
      const hits = sides.filter((w) => String(table[w]) === String(v));
      if (hits.length === 1) return low(hits[0]) === 'true';
      if (!hits.length && sides.length === 1 && Array.isArray(q.values) && q.values.length === 2 && q.values.some((x) => String(x) === String(table[sides[0]]))) return low(sides[0]) !== 'true';
      if (/^(true|false)$/i.test(String(v))) return low(v) === 'true';
      return !(NONE.test(String(v)) || v === 0 || v === '0');
    };
    combo[dk] = d.type === 'enum' ? (d.values || []).find((w) => low(w) === low(args[q.code])) ?? args[q.code] : d.type === 'boolean' && typeof args[q.code] !== 'boolean' ? asBoolean(args[q.code]) : args[q.code];
  }
  return combo;
}

/* A reading's layers with its render state said in the design's words (designCombo's own rule: the same word, its rest
   the design's default), for a trip that draws them against the design's props (from-code --second). A combination
   layer names every prop, the rest state too: kept as the reading's `rest` beside a library's `enabled`, it held at no
   combination the second trip drew, and a part a pointer state also adds was hidden there. Every other prop by the
   design's key: one the reading keys in Figma's convention ('#OfLines' for "# of lines") is the design's of the same
   code key, else of the same Figma name (a snackbar's two-line layers held at no combination drawn, S2 I9).
   Tested by test-from-code.mjs. */
/* The second trip's contract in derive's convention: a nested instance (one inside another placed one) whose look field
   the first reading leaves unsaid, as the placed component's own there (said only where a rule of this component's, or of
   a host the nested one sits in, writes it: writtenByHolder), says it as the placed component places it, since a
   contract's unsaid field is the nested one's component's own (derive keeps one that differs from it; to-code draws it so). Fields it says stand, and one the nested one's component gives at the
   props the reading places it at is its own, left unsaid. `scope`: an anatomy or a variant's add, beside the whole
   (`all`) it sits in; `set`: that variant's set, whose host props (`<host>.with`) and swap (`<host>.component`,
   `<host>.key`) place it there, not the base's. Known limit: a base anatomy's nested instance is said as the base host
   places it, and a variant changing that host's props or component says nothing of it here. The same object where
   nothing is said. Tested by test-from-code.mjs. */
const NESTED_LOOKS = ['layout', 'radius', 'background', 'border', 'shadow', 'overflow', 'opacity'];
export function placedLooks(scope, mainOf, all = scope, set = {}) {
  const { placedAs, atProps } = req('./derive.cjs');
  let out = null;
  const seen = new Map();
  // (a host as the variant places it: its props and its component where the variant sets them)
  const placed = (h) => {
    const e = { ...all[h] };
    if (`${h}.with` in set) e.with = set[`${h}.with`] || {};
    for (const f of ['component', 'key']) if (`${h}.${f}` in set) e[f] = set[`${h}.${f}`];
    return e;
  };
  for (const [id, e] of Object.entries(scope)) {
    if (!e || e.kind !== 'instance' || !id.includes('/')) continue;
    let h = null;
    for (let p = e.parent; p && all[p]; p = all[p].parent) if (all[p].kind === 'instance') { h = p; break; }
    const he = h && placed(h), hm = he && mainOf(he.component, he.key);
    if (!hm) continue;
    if (!seen.has(h)) seen.set(h, placedAs({ ...all, [h]: he }, h, hm, mainOf).M);
    const x = seen.get(h)[id.slice(h.length + 1)];
    if (!x || x.kind !== 'instance' || String(x.component).toLowerCase() !== String(e.component).toLowerCase()) continue;
    const nm = mainOf(e.component, e.key), own = (nm && atProps(nm, e.with || {}).root) || {};
    const add = Object.fromEntries(NESTED_LOOKS.filter((f) => e[f] === undefined && x[f] !== undefined && !isDeepStrictEqual(x[f], own[f])).map((f) => [f, x[f]]));
    if (Object.keys(add).length) (out = out || { ...scope })[id] = { ...e, ...add };
  }
  return out || scope;
}

export function inDesignStates(variants, reading, design) {
  const rp = reading.props || {}, dp = design.props || {};
  const fk = Object.keys(rp).find((k) => rp[k].role === 'interaction' && rp[k].code === '__state');
  const ik = Object.keys(dp).find((k) => dp[k].role === 'interaction');
  const word = (s) => designCombo(design, { [fk]: rp[fk] }, {}, { __state: s })[ik] ?? (s === rp[fk].default ? dp[ik].default : s);
  const keyOf = (k) => (k in dp ? k : !rp[k] ? k : (rp[k].code && rp[k].code in dp ? rp[k].code : Object.keys(dp).find((d) => rp[k].figma && dp[d].figma === rp[k].figma) ?? k));
  const turn = ([k, s]) => (fk && ik && k === fk ? [ik, word(s)] : [keyOf(k), s]);
  const out = variants.map((v) => (v.when && Object.entries(v.when).some(([k, s]) => { const [k2, s2] = turn([k, s]); return k2 !== k || s2 !== s; }) ? { ...v, when: Object.fromEntries(Object.entries(v.when).map(turn)) } : v));
  return out.every((v, i) => v === variants[i]) ? variants : out;
}

/* The combinations read after the pairs and the triples, each a list of [prop, value]: every one of four props off their
   defaults, and every one of more that the design draws (`draws(list)`; none given, a reading only in code, stops at
   four, which has no grid to say which it draws). The round trip compares every combination the design draws, so one of
   five props or more left unread was only predicted from the layers, and read back wrong where they do more together
   (a library's square extra-small icon button, five props off default; its vertical slider, five to seven).
   Tested by test-from-code.mjs. */
export function combinationsToRead(keys, valuesOf, draws = null, from = 4) {
  const out = [];
  const go = (i, acc) => {
    if (acc.length >= from && (acc.length === from || draws(acc))) out.push(acc);
    if (acc.length >= from && !draws) return;
    for (let j = i; j < keys.length; j++) for (const v of valuesOf(keys[j])) go(j + 1, [...acc, [keys[j], v]]);
  };
  go(0, []);
  return out;
}

/* Reads the combinations combinationsToRead gave, fewest props first, every one: the round trip compares every
   combination the design draws, and one left to the layers was a guess it counts as not the same (eval.mjs isSame),
   even where no three of its props build a layer together (a library's checkbox left 1,360 so). `ask(list, lane)`
   reads it, `apply(list, got)` takes what it read, in that order whichever read ends first (readInOrder).
   { read }: the count, said in the self-check.
   Tested by test-from-code.mjs. */
export async function readCombinations(lists, ask, apply, lanes = [null]) {
  const sorted = [...lists].sort((a, b) => a.length - b.length);
  await readInOrder(sorted, lanes, ask, (got, i) => apply(sorted[i], got));
  return { read: sorted.length };
}

/* Reads each of `items` on `lanes` (a tab each), item i always on lane i % lanes, so a tab's own history of renders
   repeats from run to run (Storybook's in-place args carry the page's state), and hands each result to `apply` one
   after another in the items' order, the effects its read held apart (`merge`) first: what the run keeps from the
   reads is what it kept reading them one by one. `ask(item, lane)` gives `{ got, merge, stale }` (or `{ error }`: a
   read that failed, with its `stale`). A lane that has read waits for its turn, and a read whose `stale()` says the
   run has learned since it began what a serial read would have known (a slot found undrawn, which a read then does not
   wait for) is read again on its own tab, now in the run's state as the serial read had it, before it is taken or its
   failure thrown. The first failure in the items' order stops the rest being started and is thrown once those under
   way end, after every item before it was applied. One lane is the serial read. Tested by test-from-code.mjs. */
export async function readInOrder(items, lanes, ask, apply) {
  const waiting = new Map();
  let upto = 0, err = null;
  const fail = (i, e) => { if (!err) err = { i, e }; for (const wake of waiting.values()) wake(); waiting.clear(); };
  const turn = (i) => (upto === i || err ? Promise.resolve() : new Promise((r) => waiting.set(i, r)));
  const ask1 = (item, lane) => ask(item, lane).catch((error) => ({ error }));
  await Promise.all(lanes.map(async (lane, j) => {
    for (let i = j; i < items.length && !err; i += lanes.length) {
      let r = await ask1(items[i], lane);
      await turn(i);
      if (err) return;
      if (r.stale && r.stale()) r = await ask1(items[i], lane);
      try {
        if (r.error) throw r.error;
        if (r.merge) r.merge();
        apply(r.got, i);
      } catch (e) { fail(i, e); return; }
      upto++;
      const wake = waiting.get(upto); if (wake) { waiting.delete(upto); wake(); }
    }
  }));
  if (err) throw err.e;
}

/* What a read could not tell from the page, said among its notes and carried as the reading's `untold`, which eval counts
   as a field not compared (notComparedOf), so a component is never the same by it. `C`: the read's (scratchOf). */
export function sayUntold(C, why) { if (!C.notes.includes(why)) C.notes.push(why); C.untold.add(why); }
/* What one read holds of the run, apart from it, so reads on several tabs at once keep nothing of each other's until
   each is taken in its place (readInOrder): `run` the run's own { L, notes, ties, A, declared, layered, ownIcon, a11y,
   undrawn, forwarded, remPx }, `L` the source on the tab this read is given. `merge()` puts the read's effects in the
   run's as the same read would have made them in its turn: its notes in order, each one that guarded itself with an
   `includes` said once (as the run's own check would have found it said), its ties, its assists, what it declared, its
   combination's tree, the slots it found undrawn, the glyphs its renders found the faces lack, what it could not tell. `stale()`: the run knows
   a slot undrawn that the read began without, which a serial read would not have waited for. Tested by test-from-code.mjs. */
export function scratchOf(run, L) {
  const said = new Set(run.notes), mine = [], own = new Map(), A = assistsOf(), before = new Set(run.undrawn);
  let last;
  // (a note pushed straight after the check for it is one that guarded itself)
  const notes = { includes: (x) => { last = x; return said.has(x); }, push: (x) => { mine.push([x, last === x]); said.add(x); } };
  const C = { L, notes, ties: [], A, declared: new Set(), layered: new Set(), ownIcon: new Set(), boxKept: new Set(), boxGone: new Set(), inherited: new Set(), undrawn: new Set(before), forwarded: new Map(), remPx: run.remPx, lacking: new Set(), untold: new Set() };
  C.a11y = { has: (k) => run.a11y.has(k) || own.has(k), set: (k, v) => own.set(k, v) };
  C.stale = () => [...run.undrawn].some((k) => !before.has(k));
  C.merge = () => {
    for (const [x, guarded] of mine) if (!guarded || !run.notes.includes(x)) run.notes.push(x);
    run.ties.push(...C.ties);
    for (const [rule, ats] of Object.entries(A.out())) run.A.add(rule, ...ats);
    for (const k of ['declared', 'layered', 'ownIcon', 'boxKept', 'boxGone', 'inherited', 'undrawn', 'lacking', 'untold']) for (const x of C[k]) run[k].add(x);
    for (const [k, v] of own) if (!run.a11y.has(k)) run.a11y.set(k, v);
    if (run.remPx == null) run.remPx = C.remPx;
  };
  return C;
}

/* The layers a design states a colour for, in its base or any variant (an add's background, or a set of one). */
export function colouredIn(design) {
  const out = new Set();
  if (!design) return out;
  for (const a of [design.anatomy || {}, ...(design.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) if (e && e.background != null) out.add(id);
  for (const v of design.variants || []) for (const k of Object.keys(v.set || {})) if (k.endsWith('.background') && v.set[k] != null) out.add(k.slice(0, -'.background'.length));
  return out;
}

/* A library's settings by component folder (the house's where it keeps none): the one source the self leg writes its
   sheet, markup and mapping under and the reading reads them back under, as to-code and to-markup take them. */
export const librarySettings = (componentsDir) => req('../snapshot/projects.cjs').librarySettingsFor(componentsDir);

/* Whether a design keeps a focus ring on box `id`: its `<id>/focusRing`, or a ring layer of its own name (ringKeyOf).
   Tested by test-from-code.mjs. */
export function keepsRing(c, id, settings = undefined) {
  const own = `${id === 'root' ? '' : `${id}/`}focusRing`;
  return !!c && ([c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})].some((a) => own in a) || ringKeyOf(c, id, {}, null, settings).key !== own);
}

/* A render's rings read from outlines (`ring`: [box id, layer, { after }]) keyed and named in its reading as the design's
   ring layers (ringKeyOf), or, on a box the code's module names a ring layer for (`said`, to-markup's label `rings`:
   { key, name }), as the code names it; the keys listed on the reading as `rings` (not enumerable), so delta knows them
   whatever they are called; `combo` the render's design props. Each placed where Chrome paints it, on every leg (S2 F10:
   a place taken from the design was a guess, and where it paints nothing different the normal form holds it unstated): an outline over its box's children in the flow and under those
   placed out of it, an ::after over both, either under all of a box whose children say their stacking by z-index (read
   first on top, two or more: last), never the design's place (to-figma's ringUnplaced compares only what that place
   paints). Known limit: a box restacked by z-index but not first on top is read as plain. Tested by test-from-code.mjs. */
export function placeRings(anatomy, ring, design, combo, settings = undefined, said = {}) {
  // (the render's props, each it leaves unset at its default: an unset prop never matches another value's variant)
  const when = combo && design && design.props ? { ...variantDefaults(design), ...combo } : combo, rings = [], unkeyed = [];
  for (const [id, e, how = {}] of ring) {
    const own = said && Object.hasOwn(said, id) && said[id] && typeof said[id].key === 'string' && !(said[id].key in anatomy) ? said[id] : null;
    // (never over a part the reading already holds: ringKeyOf's own `focusRing` where the design's ring at that key is a
    // placed component (ringOf finds no instance), which the walk read as one. No part of the design keys the outline
    // then, so it is not given one: said on the reading (`unkeyed`, UNKEYED_RING), which eval counts as a field not
    // compared, never a key made up. S2 F45: a tag's focus ring instance read as the button's outline, its radius gone)
    const { key, name } = own || ringKeyOf(design, id, anatomy, when, settings);
    if (!own && Object.hasOwn(anatomy, key)) { unkeyed.push(`${id}: ${UNKEYED_RING} (${key})`); continue; }
    rings.push(key);
    const sibs = Object.values(anatomy).filter((y) => y.parent === id).sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
    // (Chrome paints a box's outline over its children in the flow and under those it positions or stacks by z-index; a
    // ring drawn as the box's ::after (`how.after`) over all but those stacked by z-index. A box the code restacks, read
    // first on top with two or more children, paints the ring under them all: last. Else, in the order read (first on
    // top: the first is the top), an outline between those out of the flow and those in it, an ::after on top)
    const outOf = (y) => y.position === 'absolute' || !!y.absolute, top = !!((anatomy[id] || {}).layout || {}).firstOnTop;
    const edge = (i) => (i < 0 ? sibs.length : i);
    const place = top && sibs.length > 1 ? sibs.length : top ? (how.after ? 0 : edge(sibs.findIndex((y) => !outOf(y)))) : how.after ? sibs.length : edge(sibs.findIndex(outOf));
    sibs.forEach((y, i) => { y.order = i < place ? i : i + 1; });
    anatomy[key] = { ...e, ...(name && { name }), order: place };
  }
  Object.defineProperty(anatomy, 'rings', { value: rings, configurable: true });
  Object.defineProperty(anatomy, 'unkeyed', { value: unkeyed, configurable: true });
  return anatomy;
}
/* What a reading says of an outline the code draws where the design's ring part is one the reading already holds (a
   placed ring component, which ringOf never takes for a ring): no key of the design's names it, so it is not compared,
   and eval counts it among a reading's fields not compared (its notes, by this words). */
export const UNKEYED_RING = 'an outline the code draws where the design keys its ring as a part the reading holds (a placed ring): no part of the design names it, not compared';

/* Whether an outline a box draws is its own stroke (else, in a focused render, a focus ring layer): not one drawn by an
   ::after, nor on a box with a border of its own, nor clear (a placeholder drawing nothing); and at rest, or inside a
   placed component's insides (insidePlaced) unless the design keeps a ring there (`ringed`: its `<id>/focusRing`, or ringKeyOf's).
   Tested by test-from-code.mjs. */
export function outlineIsOwn(x, focused, inPlaced, ringed) {
  return !!x.outline && !x.outline.after && (!focused || (inPlaced && !ringed)) && !x.border && !/^(rgba\((?:[^,)]*,){3}\s*0\)|transparent)$/.test(String(x.outline.color).trim());
}

/* The layers a governed mapping names, as the walk marks them: [selector, id, kind], shallowest first and the root before
   all, since the shallowest layer an element plays names it and a deeper one on it is its own words. The mapping's root
   is added after its layers (elements()), so a label mapped to the root's own element (a link whose words are its label)
   would otherwise take the element's name and leave the root's words a second root. Tested by test-from-code.mjs. */
export const namedLayers = (elements, kindOf) => Object.entries(elements).map(([id, e]) => [e.selector, id, kindOf(id)])
  .sort((a, b) => (a[1] === 'root' ? 0 : a[1].split('/').length) - (b[1] === 'root' ? 0 : b[1].split('/').length));

/* The element a mapped layer names. A placed component's own layer is mapped to that component's root, inside its host
   (ds-button > button): the host is the instance, so it takes the layer's id and the walk names it by its layer, not by
   the component it places. Only an instance moves: another layer mapped to that root (an override there) stays on it,
   and a text there is the instance's words, as it was when the root held the instance's id. Returns the element and
   whether it is words. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function elementOfLayer(q, id, kind, rootRe, others) {
  const h = q && q.parentElement;
  // (an element that names a part, data-part, is a part of the component it sits in, never that component's root, though
  // it come first in its host: a day's words where it draws no control around them, read as the part they are)
  const isHost = h && rootRe && h.firstElementChild === q && !q.getAttribute('data-part') && [...h.classList, h.tagName.toLowerCase()].some((c) => { const x = (c.match(new RegExp(rootRe)) || [])[1]; return x && others[x]; });
  if (!isHost) return [q, false];
  const its = h.getAttribute('data-figma-id');
  if (kind === 'instance' && !its) return [h, false];
  return [q, kind === 'text' && !!its && id.startsWith(`${its}/`)];
}

/* The selector of a part's box in its parent's flow: the element the walk marks, or, where it is a host that draws no box
   of its own (display: contents, a placed component's custom element around its control), that control, which to-code
   writes the part's sizing and pull back on. */
/* A line (a shape no wide or no tall): css.mjs draws its stroke as the one edge it has, the leading one, so that edge is
   the shape's whole stroke (no wide: 0, or the edge's own width where a border-box reset counts it in); and its size
   across that edge the line's own 0, as a size read off the box (a share of its parent's, a line scaled with it at
   `0%`) counts the edge in, which the design's line draws across no size. `width`: the stroke's widths per side, read;
   `raw`: as the box measured them. Changes the part in place. Tested by test-from-code.mjs. */
/* An outline offset as Chrome computes it (browser-fact:outline-offset-snaps-as-border-width). The reader's test that a
   written offset is the one that computed. Tested by test-from-code.mjs. */
/* A length as written (a calc, a custom property) resolved at an element, in px, through a property Chrome does not
   snap (a text indent, a length alone, on a hidden child no stylesheet names, with the element's font, which inherits its
   custom properties); null where it is no length there, or a CSS-wide keyword (which would resolve against the wrong property).
   Runs in the page. Tested by test-from-code.mjs. */
export const lengthAt = ([sel, val]) => { const n = document.querySelector(sel); if (!n || /^(inherit|initial|unset|revert|revert-layer)$/i.test(String(val).trim())) return null; const t = document.createElement('x-length'); t.style.cssText = 'position:absolute;visibility:hidden;font:inherit'; t.style.textIndent = val; if (!t.style.textIndent) return null; n.appendChild(t); const m = parseFloat(getComputedStyle(t).textIndent); t.remove(); return Number.isFinite(m) ? m : null; };
export const snappedOffset = (v) => (v === 0 ? 0 : Math.sign(v) * (Math.abs(v) < 1 ? 1 : Math.floor(Math.abs(v))));
/* A line's square cap as css.mjs draws it: a box with a border on one side only (`bw`, top, right, bottom, left, px)
   shadowed in that border's colour by half its width along the line each way, no blur or spread, not inset (a border
   on the left or right runs down, so its shadows shift in y). `layers`: box-shadow's layers as computed. → { cap:
   'square', used: [layer index] }, or null. Self-contained: it runs in the page. Tested by test-from-code.mjs. */
export function lineCap(bw, colour, layers) {
  const on = bw.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  if (on.length !== 1 || !colour) return null;
  const half = bw[on[0]] / 2, down = on[0] % 2 === 1, used = [], at = {};
  layers.forEach((layer, i) => {
    const c = (layer.match(/(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]*\)|#[0-9a-f]{3,8}/i) || [''])[0];
    if (/\binset\b/.test(layer) || c.replace(/\s/g, '') !== String(colour).replace(/\s/g, '')) return;
    const len = (layer.replace(c, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px|(?<![\w.-])0(?![\w.])/g) || []).map((v) => parseFloat(v));
    if (len.length < 2 || len.slice(2).some((v) => v !== 0)) return;
    const [along, across] = down ? [len[1], len[0]] : [len[0], len[1]];
    if (across !== 0 || Math.abs(Math.abs(along) - half) > 0.01) return;
    const k = along < 0 ? 'near' : 'far';
    if (at[k] === undefined) { at[k] = i; used.push(i); }
  });
  return at.near !== undefined && at.far !== undefined ? { cap: 'square', used } : null;
}
/* A stroke all round across the box's edge as css.mjs draws one of a width Chrome would snap as an outline's: an inset
   ring and an outer one, no offset or blur, of one colour and one spread, each half the stroke. `layers`: box-shadow's
   layers as computed. → { colour, width (px, to 4 places), used: [layer index] }, or null. Self-contained: it runs in
   the page. Tested by test-from-code.mjs. */
export function centreRing(layers) {
  const read = (layer) => {
    const c = (layer.match(/(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]*\)|#[0-9a-f]{3,8}/i) || [''])[0];
    const len = (layer.replace(c, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px|(?<![\w.-])0(?![\w.])/g) || []).map((v) => parseFloat(v));
    return len.length === 4 && len.slice(0, 3).every((v) => v === 0) && len[3] > 0 ? { c, spread: len[3], inset: /\binset\b/.test(layer) } : null;
  };
  const all = layers.map(read);
  for (let i = 0; i < all.length; i++) {
    if (!all[i] || !all[i].inset) continue;
    const j = all.findIndex((o) => o && !o.inset && o.c === all[i].c && Math.abs(o.spread - all[i].spread) < 1e-4);
    // (only at a width not whole, as css.mjs writes the pair only then: a whole inside stroke beside an effect of the same
    // colour and spread is that stroke and that effect)
    const width = +(all[i].spread * 2).toFixed(4);
    if (j >= 0 && width % 1 !== 0) return { colour: all[i].c, width, used: [i, j] };
  }
  return null;
}
/* A stroke all round outside the box beside an effect, as css.mjs draws one: box-shadow's first layer an outer ring of
   the stroke's width, no offset or blur, beside a clear solid outline of that width at offset 0 (drawn for forced
   colours, which drop shadows; Chrome snaps an outline's width to whole px, a shadow's spread it keeps: within 1px). `layers`: box-shadow's layers as computed; `o`: the outline's computed { style, width,
   colour, offset }. → { colour, width (px), used: [0] }, or null. Self-contained: it runs in the page. Tested by
   test-from-code.mjs. */
export function outsideRing(layers, o) {
  if (!o || o.style !== 'solid' || parseFloat(o.offset) !== 0 || !/^(transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\))$/i.test(String(o.colour).trim())) return null;
  const first = String(layers[0] || ''), c = (first.match(/(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]*\)|#[0-9a-f]{3,8}/i) || [''])[0];
  const len = (first.replace(c, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px|(?<![\w.-])0(?![\w.])/g) || []).map((v) => parseFloat(v));
  if (/\binset\b/.test(first) || len.length !== 4 || !len.slice(0, 3).every((v) => v === 0) || !(len[3] > 0) || Math.abs(len[3] - parseFloat(o.width)) >= 1) return null;
  return { colour: c, width: len[3], used: [0] };
}
/* A box-shadow no style draws, as the contract says an effect with no style (derive's `{ layers }`, css.mjs's reverse):
   each layer as cssShadows parses it (parity/external.mjs) a shadow's type, offset, blur and spread, its colour as
   `colourOf(colour, layer)` names it (the token that layer's own text wrote, else the value: the layer carries `at`,
   where it stands among the computed box-shadow's layers). Tested by test-from-code.mjs. */
/* A border-image as css.mjs paints a gradient stroke, back to Figma's paint: the one gradient layer fillsFromCss reads
   (rules.mjs), each stop's colour as `colourOf` names it. Null where it is not one gradient Figma reads. Tested by
   test-from-code.mjs. */
export async function borderGradient(im, colourOf) {
  const { fills } = fillsFromCss(null, im.image, { w: im.w, h: im.h }, (c) => !c);
  const g = fills.length === 1 && typeof fills[0] === 'object' ? fills[0] : null;
  return g && { ...g, stops: await Promise.all(g.stops.map(async (st) => ({ ...st, color: await colourOf(st.color) }))) };
}
/* A box-shadow's layers as cssShadows parses them, each with `at`, where it stands among the computed layers (`where`,
   shadowAt: top first, as box-shadow lists them; none known, undefined). Attached here, before shadowLayers reverses them
   into Figma's order, so each Figma layer asks for its own token. Tested by test-from-code.mjs. */
export async function shadowsWithPlaces(css, where) {
  const { cssShadows } = await import('../parity/external.mjs');
  return cssShadows(css).map((l, i) => ({ ...l, at: where && where.at[i] }));
}
export async function shadowLayers(parsed, colourOf) {
  // (box-shadow lists its top layer first, Figma its bottom one: values.mjs shadowOrder; an inset layer's spread is an
  // inner shadow's, both contracting: figma-fact: inner-shadow-spread-contracts)
  return { layers: await Promise.all(shadowOrder(parsed).map(async (l) => ({ type: l.inset ? 'INNER_SHADOW' : 'DROP_SHADOW', x: l.x, y: l.y, blur: l.blur, spread: l.spread, color: await colourOf(l.color, l) }))) };
}
/* A blur as css.mjs writes one, read back: a filter that is one blur() alone a layer blur, a backdrop-filter that is one a
   background blur, each at twice its length (Figma's radius, which css.mjs halves); [] where neither is. Tested by
   test-from-code.mjs. */
export function blurLayers(filter, backdrop) {
  const one = (v) => { const m = /^\s*blur\(\s*(-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)px\s*\)\s*$/.exec(String(v || '')); return m ? +(2 * +m[1]).toFixed(4) : null; };
  return [['LAYER_BLUR', filter], ['BACKGROUND_BLUR', backdrop]].filter(([, v]) => one(v) !== null).map(([type, v]) => ({ type, blur: one(v) }));
}
/* A shadow read (a style's name, or `{ layers }`) with the blurs read beside it: after its shadows, as the contract's
   effect with no style lists them; a style's name keeps its name (no style of a blur is written: tokens/dtcg.js). */
export function withBlurs(shadow, blurs) {
  if (!blurs || !blurs.length || typeof shadow === 'string') return shadow;
  return { layers: [...((shadow && shadow.layers) || []), ...blurs] };
}
/* The boolean variable a part's display is read through (to-code visibilityName: `display: var(--<name>-display,
   <own>)`), with its mode axis and its value in each mode as code names them (tokens/modes.cjs), from the library's
   tokens; null where the display names none. Tested by test-from-code.mjs. */
const BOOLEANS = new WeakMap();
/* Each boolean variable a mode axis holds, by the property to-code reads a part's display through (visibilityName):
   once per tokens read. */
export function booleansOf(tokens) {
  if (!tokens || typeof tokens !== 'object') return new Map();
  if (BOOLEANS.has(tokens)) return BOOLEANS.get(tokens);
  const MODES = req('../tokens/modes.cjs'), axes = MODES.axesOfTokens(tokens), out = new Map();
  for (const [col, c] of Object.entries(tokens.collections || {})) {
    const modes = c.modes || [];
    for (const name of Object.keys((c.values || {})[modes[0]] || {})) {
      if (!modes.every((md) => typeof ((c.values || {})[md] || {})[name] === 'boolean')) continue;
      const k = MODES.modeOf(axes, col, modes[0]), p = visibilityName(name);
      if (k && !out.has(p)) out.set(p, { name, key: k.key, attribute: MODES.attribute(k.key), modes: Object.fromEntries(modes.map((md) => [MODES.slug(md), c.values[md][name]])) });
    }
  }
  BOOLEANS.set(tokens, out);
  return out;
}
export function visibilityOf(raw, tokens) {
  const m = /^\s*var\(\s*(--[\w-]+)\s*,/.exec(String(raw || ''));
  return (m && booleansOf(tokens).get(m[1])) || null;
}
/* Whether a part's display, computed under each mode's attribute (`displays`, mode → display), is none exactly where the
   variable is false, in every mode it has. */
export const visibleAgrees = (v, displays) => !!v && Object.entries(v.modes).every(([md, on]) => md in (displays || {}) && (displays[md] === 'none') === !on);
export function lineEdge(x, width, raw0) {
  if (!x || !x.border) return x;
  const raw = Array.isArray(raw0) ? raw0 : [], thin = (n, i) => n === 0 || (typeof n === 'number' && n === raw[i]);
  const lead = thin(x.width, 3) ? 3 : thin(x.height, 0) ? 0 : -1;
  if (!(x.kind === 'graphic' && lead >= 0 && Array.isArray(width) && width.every((v, i) => (i === lead) === !!v))) return x;
  x.border = { color: x.border.color, width: width[lead], ...(x.border.dash && { dash: x.border.dash }), ...(x.border.cap && { cap: x.border.cap }) };
  const across = lead === 3 ? 'width' : 'height';
  if (x[across] !== 0 && thin(x[across], lead)) x[across] = 0;
  return x;
}
export const boxSelector = (id, display) => (display === 'contents' ? `[data-contract-id="${id}"] > :first-child` : `[data-contract-id="${id}"]`);
/* The box a part's parent lays out: a part turned a quarter, its wrapper (turnOf, marked data-contract-turn), where to-code
   writes its flow (its size on the parent's axes, its pull back); else its own box (boxSelector). */
export const flowSelector = (id, turned, display) => (turned.has(id) ? `[data-contract-turn="${id}"]` : boxSelector(id, display));

export function cornerOf(css, w, h) {
  const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
  const pct = /%$/.test(css) ? parseFloat(css) : null;
  const radius = pct === null ? px(css) : px((pct / 100) * Math.min(w, h));
  return { radius, ...((pct === null ? radius * 2 > Math.max(w, h) : pct >= 50) && { full: true }) };
}
/* A box's four computed corners (top-left, top-right, bottom-right, bottom-left: Figma's order, and CSS's, which to-code
   writes a radius per corner in) as the contract says them: one radius where all four agree (cornerOf's), none where
   that one is 0; else the four, each in pixels, a full one cornerOf's marked object. `corner`: cornerOf, passed in so
   the page runs the one rule. Tested by test-from-code.mjs. */
export function cornersOf(cs, w, h, corner) {
  // (all four corners one percentage, 50 or more: CSS's ellipse, said beside the radius for drawnShape)
  const ellipse = cs.every((c) => c === cs[0]) && /^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?%$/.test(String(cs[0]).trim()) && parseFloat(cs[0]) >= 50 ? { ellipse: true } : {};
  if (cs.every((c) => c === cs[0])) return parseFloat(cs[0]) ? { ...corner(cs[0], w, h), ...ellipse } : {};
  return { radius: cs.map((c) => { const k = corner(c, w, h); return k.full ? k : k.radius; }), ...ellipse };
}

const FIELDS = { background: ['background'], text: ['color'], icon: ['fill'], stroke: ['stroke'], space: ['gap', 'padding'], radius: ['radius'], width: ['strokeWidth'], fontSize: ['fontSize'] };

/* A library's tokens in one mode, each with the fields Figma scopes it to where
   the snapshot recorded them, and its collection: the rows designTokenFor reads. */
export function tokenTable(snapshot, mode) {
  const rows = [];
  // (its collection by the name the snapshot keys it under, where the collection records none of its own)
  for (const [key, c] of Object.entries((snapshot && snapshot.collections) || {})) {
    // (the mode asked, in any case; a collection without it, its default mode as the snapshot records it (Figma's
    // defaultModeId; a collection of one mode, that one), never its first: none recorded, its tokens are listed with no
    // value at this mode, only their values in every mode, which is what a var the code wrote is held to)
    const ms = c.modes || [], md = ms.find((x) => x.toLowerCase() === String(mode || '').toLowerCase()) || (ms.includes(c.defaultMode) ? c.defaultMode : ms.length === 1 ? ms[0] : null);
    // (every name the collection holds in any mode, that mode's first: one a mode records no value for, a copy another
    // library holds only in a mode of its own, carries no value at that mode, only its values in every mode)
    const names = [...new Set([...Object.keys((md && (c.values || {})[md]) || {}), ...Object.values(c.values || {}).flatMap((m) => Object.keys(m || {}))])];
    // (and its value in every mode, last: a token the code wrote holds what it draws in whichever mode the element is in)
    for (const k of names) rows.push([k, md ? (c.values[md] || {})[k] : undefined, c.scopes && c.scopes[k], c.name || key, Object.values(c.values || {}).map((m) => (m || {})[k]).filter((x) => x !== undefined)]);
  }
  return rows;
}

/* Which tokens each field offers, for a library: forField over its contracts'
   own groups; null for a field nothing says anything of (no scopes recorded,
   and the library sets it nowhere), so it narrows nothing. */
export function offerFor(contracts) {
  const groups = usedGroups(contracts);
  return (field, list) => (list.some((t) => t.scopes) || (groups[field] || []).length ? forField(list, groups[field], field) : null);
}

/* Which token holds a value: the one the code wrote it with (`vars`, the custom properties its value came through,
   authoredVars) where one of them is that token's own property, exactly as the token build writes it (writtenAs: its
   name, with its collection where the build writes it per collection, `names` { kept, slugs }), and it holds that
   value in one of its modes; else, for a caller with no var to read (the parity engine's drift report), among the tokens
   the field offers (`offered`, offerFor; a field nothing is known of names none; no `offered`, every token) the one
   that holds it; several, none named and the value kept, `tie` listing them all and `more` saying so. A reading from
   code never takes that by-value pick (from-code's tok names a token only through a var; the compare judges a raw
   value against the design's token by value, to-figma roundTrip). */
export function designTokenFor(kind, value, table, under = null, judge = null, offered = null, vars = null, names = null) {
  const colour = ['background', 'text', 'icon', 'stroke'].includes(kind);
  const list = table.map(([name, v, scopes]) => ({ name, value: v, ...(scopes && { scopes }) }));
  if (vars && vars.length) { const said = namedBy(kind, value, table, vars, names || {}); if (said) return { token: said }; }
  const known = offered ? (FIELDS[kind] || []).map((f) => offered(f, list)).filter(Boolean) : null;
  if (known && !known.length) return { value };
  const allowed = new Set((known ? known.flat() : list).map((t) => t.name));
  const own = table.filter(([name]) => allowed.has(name));
  let hits = own.filter(([, v]) => (colour ? sameColour(v, value) : typeof v === 'number' && +v === +value));
  // none exact: a translucent token that draws this colour over what is behind it
  if (!hits.length && colour && under && judge) hits = own.filter(([, v]) => typeof v === 'string' && judge({ color: v }, value, under) === 'looks-same');
  if (!hits.length) return { value };
  // several hold it and the code's words name none: a tie, reported with every token in it and the value kept, never
  // broken by how often the library uses each (the most used is not the one this code meant)
  if (hits.length > 1) return { value, tie: hits.map(([n]) => n).sort(compareNames), more: true };
  return { token: hits[0][0] };
}

/* The collection a token was read from, where the build writes its name per collection (`kept`, the settings'
   prefixedTokens) and a var the code wrote (`vars`) is that collection's custom property (names.mjs tokenProperty, as
   to-code names it): what the reading records as the layer's `collections` for it, as the walk records a binding's;
   null where the name is one token, or no var names one collection's. */
export function heldBy(token, vars, table, kept, slugs = null) {
  if (!kept || !kept.size || !perCollection(token, kept)) return null;
  const cols = [...new Set(table.filter((t) => t[0] === token).map((t) => t[3]).filter(Boolean))];
  return cols.find((c) => { const r = tokenProperty(token, c, kept, slugs); return !!r.css && (vars || []).includes(r.css); }) || null;
}

/* What tok keeps of a token read for a part's field (`field`, `<id>.<field>`, as tok is asked for it): [field, token,
   collection] where heldBy names one, else null; and heldOn, which gives part `id` (its reading `x`) the collections
   read for its own fields, of the tokens it still says, as its `collections`. */
export const heldRead = (field, token, vars, table, kept, slugs = null) => { const c = heldBy(token, vars, table, kept, slugs); return c ? [field, token, c] : null; };
export function heldOn(id, x, heldAt) {
  const held = heldAt.filter(([at, t]) => at.startsWith(`${id}.`) && Object.entries(x).some(([k, v]) => k !== 'collections' && JSON.stringify(v).includes(JSON.stringify(t))));
  if (held.length) x.collections = { ...(x.collections || {}), ...Object.fromEntries(held.map(([, t, c]) => [t, c])) };
  return x;
}

/* The CSS properties a stroke the reading holds (`border`, as the page read it) is written in, for the token the code
   names there (`field`, 'colour' or 'width'; a width's `side` where the sides differ): a CSS border's own properties only
   where the stroke is one (`inLayout`), else only the inset shadow to-code draws a stroke inside the box with (Figma's
   inside stroke; `-out` an outside one). A border that draws nothing (a native <button>'s reset, width 0) still carries
   a colour, which a stroke drawn as a shadow never shows: a disabled row's stroke read as a text token (2026-12-03).
   Tested by test-from-code.mjs. */
export function strokeProps(border, field, side = null) {
  const shadow = `box-shadow:${field}${border && border.align === 'outside' ? '-out' : ''}`;
  if (!border || !border.inLayout) return [shadow];
  const own = field === 'width' ? [side ? `border-${side}-width` : 'border-top-width'] : ['border-top-color', 'border-color', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-inline-start', 'border-inline-end', 'border-inline'];
  return [...own, shadow];
}


/* Whether a custom property is a token's own: the one the token build writes for it (tools/tokens/names.mjs
   tokenProperty: its name, with its collection in front where the build writes it per collection, `kept`, the
   settings' prefixedTokens, under the build's collection slugs, `slugs`), exactly. A property that merely ends in the
   token's words (`--ds-color-background-primary` for Color/Background/Primary) is another name the code chose, never
   this token's: read as the value it holds, which the compare holds to the design's token by value. */
export function writtenAs(custom, token, collection = '', { kept = null, slugs = null } = {}) {
  return custom === propertyOf(token, collection || null, kept && kept.size ? kept : null, slugs);
}
/* tokenProperty's css, or null where it names none, kept per `kept` and `slugs` (each held by the reading, never
   changed after it is made) and per token and collection: namedBy asks it of every row of the table for every var at
   every field, 10.8 s of a 36 s warm reading. */
const PROPERTIES = new WeakMap(), NO_NAMES = {};
function propertyOf(token, collection, kept, slugs) {
  const byKept = PROPERTIES.get(kept || NO_NAMES) || PROPERTIES.set(kept || NO_NAMES, new WeakMap()).get(kept || NO_NAMES);
  const memo = byKept.get(slugs || NO_NAMES) || byKept.set(slugs || NO_NAMES, new Map()).get(slugs || NO_NAMES);
  const k = JSON.stringify([token, collection]);
  if (!memo.has(k)) memo.set(k, tokenProperty(token, collection, kept, slugs).css || null);
  return memo.get(k);
}
/* The token a value's vars name (`vars`, outermost first, authoredVars), where one is that token's own property
   (writtenAs) and the token holds the value in one of its modes (a contextual field token is one colour on the
   background and another on a layer; a number to the reading's two decimals: Figma stores 4.8 as 4.800000190734863);
   else null. Several rows of one var: one name, the build writing it once. Rows of two names one var names (another
   library's copy the build left out, written as the token that holds it: names.mjs slugsOf) differ by nothing a sheet
   shows: the one the design names at this field of this part (`designed`, its bound names, each with the collection it
   records where it records one) where it is one of them, else the first. Only that pair: rows the build writes as one
   (`slugs` links one to the other, a copy to its holder) or that hold equal values in every mode; two tokens equal in
   one mode alone are two, the first taken as before. Tested by test-from-code.mjs. */
export function namedBy(kind, value, table, vars, { kept = null, slugs = null } = {}, designed = null) {
  const colour = ['background', 'text', 'icon', 'stroke'].includes(kind);
  const holds = (t) => (t[4] || [t[1]]).some((x) => (colour ? sameColour(x, value) : sameAsRead(x, +value)));
  for (const v of vars || []) {
    const ts = table.filter((r) => writtenAs(v, r[0], r[3], { kept, slugs }) && holds(r));
    if (!ts.length) continue;
    const named = designed && new Set(ts.map((r) => r[0])).size > 1 && oneToken(ts, slugs, colour) && ts.find((r) => designed.has(r[0]) && (designed.get(r[0]) == null || designed.get(r[0]) === r[3]));
    return (named || ts[0])[0];
  }
  return null;
}
// (rows namedBy found for one var that the build writes as one token: another library's copy `slugs` links to its
// holder (names.mjs slugsOf: the holder's name and its collection's slug, so a same-named row in another collection is no link), or every row's every mode one value)
function oneToken(ts, slugs, colour) {
  const linked = ts.every((r) => ts.some((o) => o !== r && [[r, o], [o, r]].some(([x, y]) => { const at = slugs && slugs[`${x[3]}\0${x[0]}`]; return !!at && typeof at === 'object' && at.name === y[0] && (y[3] == null || collectionSlug(y[3], slugs) === at.slug); })));
  const vs = ts.flatMap((r) => r[4] && r[4].length ? r[4] : [r[1]]);
  const same = vs.length > 0 && vs.every((v) => v !== undefined && (colour ? sameColour(v, vs[0]) : sameAsRead(v, +vs[0])));
  return linked || same;
}
/* A style layer's colour `l` in every mode its bound variable takes (the token table's rows, tokenTable: one with no
   value at the read mode gives its values in the others, as any row does), its own where it binds none or the table
   holds no row of it. Tested by test-from-code.mjs. */
export function shadeIn(table, l) {
  const b = l.bound && l.bound.color, t = b && table.find((r) => r[0] === b.name && (!b.collection || r[3] == null || r[3] === b.collection));
  return t ? [l.color, ...(t[4] || [t[1]])].filter((c) => typeof c === 'string') : [l.color];
}
/* The names one field of a part of the design binds (`e`, its anatomy entry at the props read; `field`, the reading's
   field after the part's id: gap, padding, background, border-width…), each to the collection it records for it
   (`collections`, a single one) or null: namedBy's `designed`. Only that field's own binding: a name the part binds
   elsewhere (its padding's, where the gap is read) chooses nothing. */
const FIELD_PATHS = { gap: [['layout', 'gap']], crossGap: [['layout', 'crossGap']], rowGap: [['layout', 'grid', 'rowGap']], columnGap: [['layout', 'grid', 'columnGap']], padding: [['layout', 'padding'], ['padding']], border: [['border', 'color']], 'border-width': [['border', 'width']], outline: [['border', 'color']], 'outline-width': [['border', 'width']], 'ring-radius': [['radius']], width: [['width'], ['bound', 'width']], height: [['height'], ['bound', 'height']] };
export function designedNames(e, field) {
  if (!e || typeof e !== 'object' || typeof field !== 'string') return null;
  const cs = (e.collections && typeof e.collections === 'object') ? e.collections : {}, out = new Map();
  const walk = (v) => { if (typeof v === 'string') out.set(v, typeof cs[v] === 'string' ? cs[v] : null); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  for (const path of FIELD_PATHS[field] || [[field]]) walk(path.reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), e));
  return out.size ? out : null;
}

/* The text style a text's type is: the one of its family, size, line height and weight (a family either side does not
   record, a remote style's, narrows nothing). Several such are narrowed by what else code shows and the style records:
   letter spacing (em, against the reading's px), italic (the style's face word), case and decoration; one such alone is
   the style unless a field it records rules it out, then the values with their own spacing and case. A field the style
   does not record is unknown: it rules the style out of nothing and confirms it as nothing. One left, every field
   known, is the style; several, the one the design names at this spot (`designed`), every field of it known, as they
   then differ by nothing code can show. Else a tie, reported with each left and the values kept, never one picked by
   how often the library uses it; every one ruled out, the values, with the tie of all. */
export function styleFor(t, styles, designed = null) {
  const fam = (f) => String(f || '').replace(/["']/g, '').trim().toLowerCase();
  const slant = /\s*(italic|oblique)\b/i, own = t.own || {};
  const face = (w) => String(w).replace(slant, '').replace(/\s/g, '').toLowerCase();
  const hits = styles.filter((s) => s.size === t.size && Math.abs(s.size * s.lineHeight - t.lineHeight) < 0.6 && face(s.weight) === t.weight && (!fam(s.family) || !fam(t.family) || fam(s.family) === fam(t.family)));
  const tie = (list) => ({ value: typeValue(t), ...(list.length && { tie: list.map((s) => s.name).sort(compareNames) }) });
  if (!hits.length) return tie(hits);
  const ls = spacingFromCss(own['letter-spacing']) || 0, tc = textFromCss(CASE_ROWS, own) || 'original', td = textFromCss(DECORATION_ROWS, own) || 'none';
  // each field: true where the style records it and it matches, false where it records another, null where unrecorded
  const checks = (s) => [slant.test(String(s.weight)) === !!t.italic,
    typeof s.letterSpacing === 'number' ? Math.abs(s.letterSpacing * s.size - ls) < 0.05 : null,
    s.textCase == null ? null : String(s.textCase).toLowerCase() === tc,
    s.textDecoration == null ? null : String(s.textDecoration).toLowerCase() === td];
  const left = hits.filter((s) => !checks(s).includes(false)), known = (s) => !checks(s).includes(null);
  // (one hit is the style unless a field it records rules it out: then the values, its case or spacing kept)
  if (hits.length === 1) return left.length ? { token: hits[0].name } : { value: typeValue(t) };
  if (!left.length) return tie(hits);
  if (left.length === 1 && known(left[0])) return { token: left[0].name };
  const named = designed && left.find((s) => s.name === designed);
  if (left.length > 1 && named && known(named)) return { token: designed };
  return tie(left);
}

/* What the page reads of a text's type: its computed values, and what a text with no style says beside them (spacing,
   case, decoration). A line an ancestor draws is drawn on the text and not in its own computed value (decoration is
   not inherited): propagated to what is in the flow, a flex item too, never to what is out of it or inside an atomic
   inline (CSS Text Decoration 3 §2), so each ancestor's is taken up to the first such box. Runs in the page, so it
   names nothing outside itself. */
export function textTypeOf(n, s, WEIGHT) {
  const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
  const lines = new Set();
  for (let at = n, c = s; ;) {
    for (const l of String(c.textDecorationLine || '').split(' ')) if (l && l !== 'none') lines.add(l);
    // (a flex or grid item's display computes as a block's, so an inline one here is an atomic inline; its float does
    // nothing and is still computed as written, so a floated flex item wrongly stops the walk: known, not handled)
    if (/^(absolute|fixed)$/.test(c.position) || (c.float && c.float !== 'none') || /^inline-/.test(c.display) || !at || !at.parentElement) break;
    at = at.parentElement; c = getComputedStyle(at);
  }
  // (and the decoration's face no style holds, said beside a style as beside values, as derive says it: ink skipping turned
  // off, CSS's none; its auto is Figma's default, said by neither)
  let face = s.textDecorationSkipInk === 'none' ? { textDecorationSkipInk: false } : null;
  // (hanging punctuation, which a browser lacking it computes nothing of: read from the sheet's feature test of it,
  // css.mjs's @supports (code-standard rule 68), the last whose rule selects the text, by sheet order; one that computes
  // it, as computed). By sheet order alone, as to-code writes it: one layer, conditions inside :where, each test right
  // after its rule, on the text itself; a project's sheet that layers, outweighs or inherits it otherwise is not weighed,
  // nor an @container or outer @supports around it)
  let hang = s.hangingPunctuation;
  if (hang === undefined) {
    const visit = (list) => { for (const r of list || []) {
      const m = r.conditionText && /^\(\s*hanging-punctuation\s*:\s*([^)]+?)\s*\)$/.exec(r.conditionText);
      if (m) { for (const x of r.cssRules || []) { let hit = false; try { hit = !!x.selectorText && n.matches(x.selectorText); } catch { /* a selector not matched here */ } if (hit) hang = m[1]; } continue; }
      if (r.cssRules && !(r.media && r.media.mediaText && !matchMedia(r.media.mediaText).matches)) visit(r.cssRules);
    } };
    for (const sh of n.ownerDocument.styleSheets) { try { visit(sh.cssRules); } catch { /* another origin's */ } }
  }
  if (hang && !/^(none|unset|initial|revert|revert-layer|inherit)$/.test(hang)) (face || (face = {})).hangingPunctuation = true;
  // (the spacing between words drawn one block per paragraph, to-markup's data-paragraph: the row gap of the grid they
  // are laid out in, css.mjs's, which it computes whatever its paragraphs, one or several)
  const blocks = [...n.children].flatMap((x) => (x.hasAttribute('data-words') ? [...x.children] : [x])).some((x) => x.hasAttribute('data-paragraph'));
  const gap = /grid/.test(s.display) && blocks ? px(s.rowGap) : 0;
  if (gap > 0) (face || (face = {})).paragraphSpacing = gap;
  return { size: px(s.fontSize), lineHeight: px(s.lineHeight), weight: WEIGHT[s.fontWeight] ?? String(s.fontWeight), italic: s.fontStyle !== 'normal', family: s.fontFamily, own: { 'letter-spacing': s.letterSpacing, 'text-transform': s.textTransform, 'font-variant-caps': s.fontVariantCaps, 'text-decoration-line': [...lines].join(' ') || 'none' }, ...(face && { face }) };
}

/* A text's type (textTypeOf's) as the contract says it: the style that holds its values, else those values (`raw`: the
   toolkit's own rendering wrote them so) with the spacing, case and decoration beside them (rules.mjs, as css.mjs
   writes them). A text matched to a style by size, line height and weight reads as that style alone; what the design
   says of the layer takes nothing out. `fields` is the element's; `pick` how a style was chosen. */
export function typedText(t, { styles = [], raw = false, designed = null } = {}) {
  const type = { ...t, family: firstFamily(t.family) }, own = t.own || {};
  const pick = raw ? { value: typeValue(type) } : styleFor(type, styles, designed);
  const fields = { typography: pick.token ?? pick.value };
  if (!pick.token) {
    const ls = spacingFromCss(own['letter-spacing']), tc = textFromCss(CASE_ROWS, own), td = textFromCss(DECORATION_ROWS, own);
    if (ls !== undefined) fields.letterSpacing = ls;
    if (tc) fields.textCase = tc;
    if (td) fields.textDecoration = td;
  }
  Object.assign(fields, t.face);
  return { pick, fields };
}

/* A value the code draws as the design does, written raw or left unset (a 0 padding, no radius), takes the design's
   token for it: the drawing binds what the design binds. `value` is a token's value by its name. */
/* Whether a placed component's markup carries one arg of its mapping: the arg's own attribute (size, data-size, aria-)
   first; else a data attribute holding the value (data-hierarchy for variant). A flag is on where its attribute is there
   and not "false" (markup that writes every flag as a string: selected="false"), off where it is absent or "false";
   absent only where the element takes that attribute (`takes`, flagsTakenBy; none given, every one). Never class, style
   or the walk's own marks. */
const HTML_BOOLEAN = new Set(['disabled', 'checked', 'selected', 'readonly', 'required', 'hidden', 'open', 'multiple', 'autofocus', 'inert', 'novalidate', 'formnovalidate', 'default', 'reversed', 'ismap', 'allowfullscreen', 'async', 'defer', 'nomodule', 'playsinline', 'loop', 'muted', 'controls', 'autoplay']);
/* Which of HTML's boolean attributes (`flags`) an element takes, lower case, as its DOM properties say them
   (a <label> has no `required`), with those of the controls inside it that are its own (`controls`), which its host
   states them for; null for a custom element, whose attributes are its own to name. Runs in the page (passed as
   source); tested by test-from-code.mjs. */
export function flagsTakenBy(n, controls, flags) {
  if (n.tagName.includes('-')) return null;
  const has = new Set();
  for (const el of [n, ...controls]) for (const k in el) if (flags.includes(k.toLowerCase())) has.add(k.toLowerCase());
  return [...has];
}

/* The boolean attributes (`flags`) a placed host's own inner controls state for it: those the host has no such attribute
   for (a <label> round a required input), stated by every control inside that takes it (never one checked radio of a
   group's); an <input type="hidden"> beside one is passed over, disabled is innerDisabled's, and a picker's readonly
   text box (a combobox, or one that opens a popup) only stops typing: its value still changes, so it is not read-only. Without
   them the host's absence was read as off (report ae471d87). None for a custom element, which names its own. Runs in the
   page (passed as source); tested by test-from-code.mjs. */
export function flagsInside(n, controls, flags) {
  if (n.tagName.includes('-')) return [];
  const takes = (el, f) => { for (const k in el) if (k.toLowerCase() === f) return true; return false; };
  return flags.filter((f) => { if (f === 'disabled' || takes(n, f)) return false; const own = controls.filter((c) => takes(c, f) && c.type !== 'hidden' && !(f === 'readonly' && (c.getAttribute('role') === 'combobox' || c.hasAttribute('aria-haspopup')))); return own.length > 0 && own.every((c) => c.hasAttribute(f)); });
}

/* The attribute an element carries an arg as, its value, else undefined. Tested by test-from-code.mjs (carries). */
export function attrOf(attrs, k) {
  // (an arg as markup spells an attribute: isChecked as is-checked, the house's own words for a placed web component)
  const kk = String(k).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  // (and an arg to-markup renamed off an HTML attribute's name, typeOption for Type, which its markup still writes under
  // that attribute: type)
  const renamed = /^([a-z]+)Option\d*$/.exec(String(k));
  return attrs[k] ?? attrs[`data-${k}`] ?? attrs[`aria-${k}`] ?? (kk !== k ? attrs[kk] ?? attrs[`data-${kk}`] : undefined) ?? (renamed ? attrs[renamed[1]] : undefined);
}
export function carries(attrs, k, v, taken = null, takes = null) {
  const kk = String(k).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const own = attrOf(attrs, k);
  if (v === true) return own != null && own !== 'false';
  // (an attribute written "false" is off; one absent is off only where it is HTML's own boolean attribute, which its
  // absence states false (HTML, boolean attributes: https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#boolean-attributes);
  // a data- or aria- flag, or any other, absent says nothing; nor does one the element has no such attribute for, as a
  // <label> has no required: report e6571c5a)
  if (v === false) return own === 'false' || (own == null && HTML_BOOLEAN.has(kk) && (!takes || takes.includes(kk)));
  if (own != null) return own === String(v);
  // (never another arg's own attribute (`taken`, every arg the mapping names): a select's data-appearance="default" is its
  // appearance, never its state at default)
  const theirs = (n) => taken && [...taken].some((a) => { const b = String(a).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase(); return n === `data-${a}` || n === `data-${b}`; });
  return Object.entries(attrs).some(([n, x]) => n.startsWith('data-') && !/^data-(contract-id|figma-)/.test(n) && !theirs(n) && x === String(v));
}

/* Every arg a mapping's tables name (each an axis's options, or a mapping's combinations, by name to its args, bare or
   under `args`), never `pseudo`, `on` or `args` itself: the attributes no other axis is read off (carries' `taken`).
   Tested by test-from-code.mjs. */
export function mappingArgs(tables) {
  return new Set((tables || []).flatMap((t) => Object.values(t && typeof t === 'object' ? t : {}).flatMap((x) => (x && typeof x === 'object' ? Object.keys(x.args || x).filter((a) => !['pseudo', 'on', 'args'].includes(a)) : []))));
}

/* An axis's default as the word its mapping keys it by (`vals`, the axis's options): the contract `fc`'s prop of that
   Figma name, its default by its figmaValues word, else the option said alike; null where the contract says none
   (axisValueOf's `dflt`). Tested by test-from-code.mjs. */
export function axisDefault(fc, ax, vals) {
  const squash = (y) => String(y).toLowerCase().replace(/[^a-z0-9]/g, '');
  const e = fc && Object.entries(fc.props || {}).find(([k, p]) => (p.figma || k) === ax);
  if (!e || e[1].default == null) return null;
  const p = e[1], i = (p.values || []).indexOf(p.default), w = i >= 0 ? (p.figmaValues || [])[i] : undefined;
  return w !== undefined && w in vals ? w : Object.keys(vals).find((o) => squash(o) === squash(p.default)) ?? null;
}

/* A mapping's axes with each arg named as the attribute the toolkit's markup writes it as on its host: a prop renamed in
   code (to-markup's `renamed`, Type as typeOption, as type is the element's own) keeps its contract name there, so a
   placed one's attributes are read by that name. `props`: to-markup's propsOf. Tested by test-from-code.mjs. */
export function attrsByArg(axes, props) {
  if (!axes) return axes;
  const by = new Map(props.filter((x) => x.attr && x.renamed).map((x) => [x.name, x.key]));
  if (!by.size) return axes;
  return Object.fromEntries(Object.entries(axes).map(([ax, vals]) => [ax, Object.fromEntries(Object.entries(vals).map(([v, a]) => [v, a && typeof a === 'object' ? Object.fromEntries(Object.entries(a).map(([k, x]) => [by.get(k) ?? k, x])) : a]))]));
}

/* An axis's value from the attributes an element carries: the value whose args it all carries, else the one that asks
   for none. The host's own attributes first; only where they say none, an inner control's disabled (a loading button
   whose <button> is disabled because it is busy stays loading), then the other flags its inner controls state (`inner`,
   flagsInside: a checked box that is disabled is disabled), which no value may contradict at any step, then the pointer state the reader forced on the element
   itself (`pseudo`, the class without its colon: a placed component its holder's state forwards one to, forwardedAt),
   the value the mapping takes at that pseudo-class; the value that asks for no args only where every other is stated
   off (restStated, with `defaults`: defaultsByArg). None of these: undefined, never that value by default: a prop the code does not pass is absent from the reading, and the compare holds it to the
   contract's own default (2026-12-11, no guesses). Tested by test-from-code.mjs. */
export function axisValueOf(vals, attrs, innerDisabled = false, pseudo = null, defaults = null, { dflt = null, taken = null, takes = null, inner = {} } = {}) {
  const said = { ...inner, ...attrs }, off = { disabled: '' };
  const fits = (h) => Object.entries(vals).find(([, a]) => a && Object.keys(a).length && !('pseudo' in a) && Object.entries(a).every(([k, v]) => h(k, v)));
  const forced = pseudo ? Object.entries(vals).find(([, a]) => a && a.pseudo === pseudo) : undefined;
  // (a forced pointer state beats a match on the axis's default value alone (`dflt`, its word): a placed select at its
  // default state forced to hover is hovered; any other value the host states (disabled, loading) still beats it)
  const by = (own, all) => fits((k, v) => carries(own, k, v, taken, takes) && carries(all, k, v, taken, takes));
  let hit = by(attrs, said) || (innerDisabled ? by({ ...attrs, ...off }, { ...said, ...off }) : undefined) || by(said, innerDisabled ? { ...said, ...off } : said);
  if (hit && forced && dflt != null && hit[0] === dflt) hit = forced;
  hit = hit || forced;
  const rest = Object.entries(vals).find(([, a]) => a && !Object.keys(a).length), others = Object.entries(vals).filter(([, a]) => a && Object.keys(a).length && !('pseudo' in a));
  return (hit || (rest && restStated(others.map(([, a]) => a), said, defaults, taken, takes) ? rest : []))[0];
}

/* Whether an element's attributes state off every value that asks for args (`others`, each its args), so it is at the one
   that asks for none: each asks a flag the element says false, written "false" or an HTML boolean attribute absent
   (carries; a flag merely unwritten says nothing), or an enum arg the element states at that arg's own default in the
   contract (`defaults`, defaultsByArg), the value to-markup's toParity gives no args, as generated markup writes every
   enum prop, its default too (data-spacing-deprecated="none"). A value stated that is not the default (hand-written
   size="sm" where the default is md) says nothing; no defaults, no enum read (2026-12-20, no guesses). Tested by
   test-from-code.mjs. */
export function restStated(others, attrs, defaults = null, taken = null, takes = null) {
  const atDefault = (k, v) => typeof v === 'string' && defaults != null && defaults[k] != null && attrOf(attrs, k) === String(defaults[k]) && !others.some((b) => typeof b[k] === 'string' && carries(attrs, k, b[k], taken));
  return others.length > 0 && others.every((a) => Object.entries(a).some(([k, v]) => (v === true && carries(attrs, k, false, taken, takes)) || atDefault(k, v)));
}

/* Each contract prop's own default, keyed by its arg as a placed one's mapping names it (attrsByArg's: to-markup's
   propsOf name, a prop renamed off an HTML attribute's name, typeOption, back to its own, type). `props`: to-markup's
   propsOf, or none where the mapping keys args by the contract's own keys. A prop with no default stated is left out.
   Tested by test-from-code.mjs. */
export function defaultsByArg(c, props = []) {
  const byKey = new Map(props.map((x) => [x.key, x]));
  const out = {};
  for (const [key, p] of Object.entries((c && c.props) || {})) {
    if (!p || p.default == null) continue;
    const x = byKey.get(key);
    out[x && x.attr && x.renamed ? x.key : x ? x.name : key] = p.default;
  }
  return out;
}

/* A placed instance's value on each axis of its component's mapping, from the attributes it carries (axisValueOf), and
   the value it would take were it not disabled where that differs (`enabledAs`, inheritedDisabled's mark); or, for a
   mapping that names whole combinations, the one whose args it carries, the most of them, else the one that asks for
   none where every other is stated off (restStated). `defaults`: defaultsByArg of its contract. Tested by
   test-from-code.mjs. */
export function placedAxes(axes, combos, host, { innerDisabled = false, pseudo = null, defaults = null, taken = null, dfltOf = null, takes = null, inner = [] } = {}) {
  // (what its inner controls state for it, `inner`, flagsInside: only where the host writes nothing of that flag, in any
  // spelling: readonly, data-readonly, data-read-only)
  const wrote = new Set(Object.keys(host).map((k) => k.replace(/^(data|aria)-/, '').replace(/-/g, '').toLowerCase()));
  const more = Object.fromEntries(inner.filter((f) => !wrote.has(f)).map((f) => [f, ''])), attrs = { ...more, ...host };
  const w = {}, enabledAs = {};
  const plain = Object.fromEntries(Object.entries(host).filter(([k]) => !/^(data-|aria-)?disabled$/.test(k)));
  if (axes) for (const [ax, vals] of Object.entries(axes)) {
    const how = { dflt: dfltOf ? dfltOf(ax, vals) : null, taken, takes, inner: more };
    const got = axisValueOf(vals, host, innerDisabled, pseudo, defaults, how);
    if (got != null) w[ax] = got;
    // (asked as if it were not disabled, so disabled is off here whatever the element takes)
    const was = axisValueOf(vals, plain, false, pseudo, defaults, { ...how, takes: takes && [...takes, 'disabled'] });
    if (got != null && was != null && was !== got) enabledAs[ax] = was;
  }
  if (!axes && combos) {
    const named = Object.entries(combos).filter(([, a]) => a && typeof a === 'object' && !('pseudo' in a)).map(([n, a]) => [n, a.args || a]);
    const asks = named.filter(([, a]) => Object.keys(a).length);
    const fit = asks.filter(([, a]) => Object.entries(a).every(([k, v]) => carries(attrs, k, v, taken, takes)));
    const best = fit.sort((a, b) => Object.keys(b[1]).length - Object.keys(a[1]).length)[0];
    const rest = named.find(([, a]) => !Object.keys(a).length);
    const at = best || (rest && restStated(asks.map(([, a]) => a), attrs, defaults, taken, takes) ? rest : null);
    if (at) for (const part of at[0].split(', ')) { const [ax, v] = part.split('='); if (ax && v) w[ax] = v; }
  }
  return { w, enabledAs };
}

/* A design prop the engine's rule joined to no arg, where the toolkit's own markup renamed it off an HTML attribute's name
   (to-markup's propsOf: title as titleOption, type as typeOption), of the design prop's kind: that arg, as the code's for it. Else the prop read as
   one the code lacks, and its text as another prop under the house's name (a flag's ✏️ title read as Title). Changes
   `props` in place. Tested by test-from-code.mjs. */
export function renamedJoins(props, argTypes = {}, design = {}) {
  // (of the design prop's own kind: an arg offering options is an enum, a flag a boolean, the rest take text)
  const kindOf = (a) => (Array.isArray(a && a.options) && a.options.length ? 'enum' : a && (a.control === 'boolean' || typeof a.default === 'boolean') ? 'boolean' : 'string');
  for (const [k, v] of Object.entries(props)) {
    if (!v || typeof v !== 'object' || !v.missing) continue;
    const arg = Object.keys(argTypes).find((a) => a.startsWith(`${k}Option`) && /^\d*$/.test(a.slice(k.length + 6)) && (design[k] || {}).type === kindOf(argTypes[a]));
    if (arg) props[k] = { code: arg, fixed: v.fixed };
  }
  return props;
}

/* A prop the mapping joins to exactly one design prop of its own kind (a boolean to a boolean, a text to a text) takes
   that prop's Figma name, as the design spells it; one already named, an enum (named by its values above), a swap
   (named by the layers it shows) or a name another prop holds is left. Changes props in place. Tested by test-from-code.mjs. */
const JOINED = new WeakSet(); // props joinedNames named, for asFigma's last word on a name two props share
export function joinedNames(props, design, map = {}) {
  const joins = (x, c) => (typeof x === 'string' ? x === c : !!x && (x.code === c || x.arg === c));
  // names taken: one a prop already carries, the names a swap is drawn under (its boolean and its swap), and the
  // convention's name of every other prop, which an unpaired one falls back to in asFigma
  const held = new Set(Object.entries(props).flatMap(([k, p]) => [p.figma, p.showName, p.showName && `${p.showName} swap`, p.swapName, sentence(k)]).filter(Boolean));
  for (const [k, p] of Object.entries(props)) {
    if (p.figma || p.type === 'enum' || p.type === 'swap' || !p.code) continue;
    const hits = Object.entries(design).filter(([dk, q]) => q.type === p.type && joins((map || {})[dk], p.code));
    if (hits.length !== 1) continue;
    const name = hits[0][1].figma || hits[0][0];
    // (the name the code's own gives by convention, which asFigma gives it anyway, is the code's: nothing is taken)
    if (name === sentence(k)) continue;
    if (held.has(name)) continue;
    p.figma = name; held.add(name); JOINED.add(p);
  }
  return props;
}

/* The design name each prop answers to where the code's module says it (to-markup's `export const figma`, its `props` by
   argument, read by codeFigma): a prop not yet named takes it, an enum (named by its values) and a swap (by the layers
   it shows) left, as joinedNames leaves them. A name another prop already holds is taken too: Figma tells two
   properties of one name apart by their ids (a second Title, title_2, beside title), and the label says it, so the
   declared name wins over the convention's; asFigma keeps it, as it is no join. Identity the code states, as Code
   Connect's: the reading's declared, never assisted. Changes props in place; true where any was named. Tested by
   test-from-code.mjs. */
export function propNames(props, said = {}) {
  let named = false;
  for (const p of Object.values(props)) {
    // (an argument the module says is a design swap, `{ instance, swaps }`, is named only by propSwaps, where the reading
    // bears it out)
    const name = p.code && Object.hasOwn(said || {}, p.code) ? said[p.code] : null;
    if (p.figma || p.type === 'enum' || p.type === 'swap' || typeof name !== 'string' || !name) continue;
    p.figma = name; named = true;
  }
  return named;
}

/* Each argument the toolkit's markup renamed off an HTML attribute's name or a reserved word (to-markup's propsOf: type
   as typeOption, delete as deleteOption), keyed by the contract key its module's label says it stands for (to-markup's
   `export const figma` `renamed`, argument to key, read by codeFigma): one fact of the code's, as Code Connect's
   mapping states one, taken where the reading holds a prop of that argument. Only a rename is undone, so a key derive
   gave (showTitle, title_2) is never moved: a prop already under its key, a key another prop holds, and a key two
   arguments say are left. Renamed in props, every variant's `when`, and the words each layer is given by key
   ({typeOption} to {type}, in the anatomy and every variant), so a text is keyed too. Declared, never assisted: what
   joinedPropKeys and design-prop-for-words take from the design, read from the code instead. Changes `reading` in place;
   true where any was keyed. Tested by test-from-code.mjs. */
export function declaredKeys(reading, renamed = {}) {
  const said = Object.entries(renamed && typeof renamed === 'object' ? renamed : {}).filter(([a, k]) => typeof a === 'string' && a && typeof k === 'string' && k);
  const twice = (k) => said.filter(([, x]) => x === k).length > 1;
  const props = reading.props || {}, to = {};
  for (const [k, p] of Object.entries(props)) {
    const hit = p && p.code && said.find(([a]) => a === p.code);
    if (!hit || hit[1] === k || hit[1] in props || twice(hit[1])) continue;
    to[k] = hit[1];
  }
  if (!Object.keys(to).length) return false;
  reading.props = Object.fromEntries(Object.entries(props).map(([k, p]) => [to[k] || k, p]));
  for (const v of reading.variants || []) if (v.when && Object.keys(v.when).some((k) => k in to)) v.when = Object.fromEntries(Object.entries(v.when).map(([k, x]) => [to[k] || k, x]));
  const words = (x) => { let t = JSON.stringify(x); for (const [a, b] of Object.entries(to)) t = t.split(`"{${a}}"`).join(`"{${b}}"`); return JSON.parse(t); };
  if (reading.anatomy) reading.anatomy = words(reading.anatomy);
  if (reading.variants) reading.variants = words(reading.variants);
  return true;
}

/* A swap the code's module says each argument answers to (to-markup's `export const figma` props, `{ instance, swaps }`
   by argument, read by codeFigma), as Code Connect's figma.instance states it, read as that design swap of those layers
   where the reading bears it out: each layer it lists is drawn (in the base or a variant's added layers), an instance
   wherever it is drawn, and each holds what the argument gives at least once (where two arguments share the list, one
   of them, each argument's glyph its own): a text's value (`args`, the
   story's, naming the glyph drawn there), or a slot's component read at its default (`placed`, the story's control
   `argTypes` saying which). An icon the code merged from a swap per size says a list of them, each with its contract
   key (`[{ instance, key, swaps }]`): the argument is read as each of those swaps, under its key, as the design keeps
   them (which size is which is the label's word alone: one layer draws both). Two arguments may name the same layers whole (an icon and its selected icon, each swapping both of a toggle's
   layers), as each says its own name; an argument whose name another's label also says, or whose layers another's
   list only in part, is left, as is one whose name another prop already holds. What asDesignSwaps takes from the
   design, read from the code instead: declared, never assisted; what this leaves is the assist's. Changes props in
   place; true where any was read. Tested by test-from-code.mjs. */
export function propSwaps(props, said = {}, read = {}, args = {}, argTypes = {}) {
  const valid = (s) => !!s && typeof s === 'object' && typeof s.instance === 'string' && !!s.instance && Array.isArray(s.swaps) && s.swaps.length > 0 && s.swaps.every((x) => typeof x === 'string' && !!x);
  const listOf = (s) => (Array.isArray(s) ? (s.length > 1 && s.every((x) => valid(x) && typeof x.key === 'string' && !!x.key) ? s : null) : valid(s) ? [s] : null);
  const labels = Object.entries(said || {}).map(([a, s]) => [a, listOf(s)]).filter(([, l]) => l);
  const count = (xs) => xs.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
  const names = count(labels.flatMap(([, l]) => l.map((s) => s.instance)));
  // (each layer by the lists that name it: one list, however many say it whole, or the layer is shared in part)
  const layerLists = new Map();
  for (const [, l] of labels) for (const s of l) for (const x of new Set(s.swaps)) layerLists.set(x, new Set([...(layerLists.get(x) || []), JSON.stringify([...new Set(s.swaps)].sort())]));
  const forms = (id) => [(read.anatomy || {})[id], ...(read.variants || []).map((v) => (v.add || {})[id])].filter(Boolean);
  const instances = (id) => { const f = forms(id); return f.length > 0 && f.every((e) => e.kind === 'instance'); };
  const holds = (id, component) => typeof component === 'string' && !!component && forms(id).some((e) => e.component === component);
  let named = false;
  const givenOf = (q) => (q.type === 'string' ? (args || {})[q.code] : q.type === 'slot' && q.placed ? ((argTypes || {})[q.code] || {}).placed : null), glyphOf = {};
  for (const [k, p] of Object.entries(props)) {
    const l = p.code && Object.hasOwn(said || {}, p.code) ? listOf(said[p.code]) : null;
    if (!l || l.some((s) => names.get(s.instance) > 1 || s.swaps.some((x) => layerLists.get(x).size > 1))) continue;
    if (Object.entries(props).some(([k2, q]) => k2 !== k && l.some((s) => q.figma === s.instance))) continue;
    if (l.length > 1 && l.some((s) => s.key !== k && Object.hasOwn(props, s.key))) continue;
    const given = givenOf(p);
    // (a list one argument alone says: every layer holds its glyph; one two say whole: each holds its own glyph at one of
    // them, the glyphs apart, so the reading tells one argument from the other)
    const list = (s) => JSON.stringify([...new Set(s.swaps)].sort());
    const sharers = (s) => Object.values(props).filter((q) => q !== p && q.code && Object.hasOwn(said || {}, q.code) && (listOf(said[q.code]) || []).some((x) => list(x) === list(s)));
    const bears = (s) => { const others = sharers(s); return !others.length ? s.swaps.every((id) => holds(id, given)) : s.swaps.some((id) => holds(id, given)) && others.every((q) => givenOf(q) !== given); };
    if (!l.every((s) => s.swaps.every(instances) && bears(s))) continue;
    if (l.length === 1) { props[k] = { type: 'instance', figma: l[0].instance, swaps: [...l[0].swaps], code: p.code }; glyphOf[k] = given; }
    else { delete props[k]; for (const s of l) { props[s.key] = { type: 'instance', figma: s.instance, swaps: [...s.swaps], code: p.code }; glyphOf[s.key] = given; } }
    named = true;
  }
  // (a layer two of them swap, an icon and its selected icon: the one whose glyph it holds alone, in the base and at each
  // variant that swaps it, drives it there (swappedBy, as the design says it), so markup drawn from the reading hands
  // the layer to the other at that variant; a variant fixing the layer at a glyph neither gives hands it back from both,
  // swappedBy none, as the design says it, or the base's driver would carry in)
  const drivers = Object.entries(props).filter(([k, q]) => q && q.type === 'instance' && typeof glyphOf[k] === 'string' && glyphOf[k]);
  const driverOf = (id, component) => { const by = drivers.filter(([k, q]) => (q.swaps || []).includes(id) && glyphOf[k] === component); return by.length === 1 ? by[0][0] : null; };
  for (const id of new Set(drivers.flatMap(([, q]) => q.swaps || []))) {
    if (drivers.filter(([, q]) => (q.swaps || []).includes(id)).length < 2) continue;
    for (const e of forms(id)) { const d = driverOf(id, e.component); if (d) e.swappedBy = d; }
    const base = ((read.anatomy || {})[id] || {}).swappedBy;
    for (const v of read.variants || []) {
      const s = v.set || {}, glyph = s[`${id}.component`];
      if (typeof glyph !== 'string') continue;
      const d = driverOf(id, glyph);
      if (d) s[`${id}.swappedBy`] = d; else if (base) s[`${id}.swappedBy`] = null;
    }
  }
  return named;
}

/* Each mark the code draws by a design component's name (a graphic naming its asset, to-markup's data-icon) where its
   module says that name is a design component, with its key (to-markup's `glyphs`, codeFigma): an instance of it, read
   from the code, as Code Connect connects an icon to its own component; and a variant that changes such an instance's
   glyph to another the module names (in the base, or added by a variant whose when agrees with its own), that component
   with its key; a mark named bare (menu, as a holder passes a swap's
   value to a placed component) is the one glyph the module names whole that ends so; a variant that draws as a mark the
   very component the base places there stays that instance; and an instance whose swap names the component one drawn
   inside it is read as, a glyph or any other, that component's key beside the swap (withKeys). `swapsAt`, the boxes a placed instance's prop
   swaps a component in, by its own component ('' the instance itself), null where it is no swap; `fixedPart`, whether a part
   at a path inside a placed instance is one its component draws there itself, whatever its swaps are given; `nameOf`, a part's
   component by the name a swap's value gives it; `keyed`, told each swap's key copied from a part (its instance, prop and
   key), so one the part took from the design is tagged as taken here too: a caller that says none has the keys of the
   glyphs drawn as the instance's own children alone. What icon-as-instance takes from the design, read from
   the code instead: declared, never assisted. Changes the reading in place; returns the elements read so. Tested
   by test-from-code.mjs. */
function glyphNames(glyphs) {
  const said = Object.entries(glyphs && typeof glyphs === 'object' ? glyphs : {}).filter(([n, k]) => typeof n === 'string' && !!n && typeof k === 'string' && !!k);
  // (a glyph a holder passes to a placed component by its own name, as the design spells a swap's value (menu), is the
  // one the module names whole (Icons/menu), where only one it names ends so)
  const whole = (n) => { if (typeof n !== 'string' || !n) return null; if (said.some(([x]) => x === n)) return n; const ends = said.filter(([x]) => x.endsWith(`/${n}`)); return ends.length === 1 ? ends[0][0] : null; };
  return { whole, keyOf: (n) => said.find(([x]) => x === n)[1] };
}
/* Whether a part read at one render (`e`) is one labelGlyphs reads as a design component's instance: a graphic whose
   asset the module's `glyphs` names. The reader's per-render test for the marks ownGlyphColour is run over (`said`), so
   both decide on the one set. Tested by test-from-code.mjs. */
export const saidGlyph = (glyphs, e) => !!(e && e.kind === 'graphic' && glyphNames(glyphs).whole(e.asset));
export function labelGlyphs(fromCode, glyphs = {}, { swapsAt = null, fixedPart = () => false, nameOf = (e) => e.component, keyed = () => {} } = {}) {
  const { whole, keyOf } = glyphNames(glyphs);
  const out = new Set();
  const as = (e) => { const n = e && e.kind === 'graphic' && whole(e.asset); if (!n) return; e.kind = 'instance'; e.component = n; e.key = keyOf(n); delete e.asset; out.add(e); };
  for (const e of Object.values(fromCode.anatomy || {})) as(e);
  for (const v of fromCode.variants || []) for (const e of Object.values(v.add || {})) as(e);
  // (what a variant's set lands on: the base's element, and each variant's add of it at a when that agrees with the set's,
  // no prop held at another value; the set changes it only where every such element is a mark read so)
  const landsOn = (id, v) => [(fromCode.anatomy || {})[id], ...(fromCode.variants || []).filter((w) => w.add && w.add[id] && compatible(w, v)).map((w) => w.add[id])].filter(Boolean);
  for (const v of fromCode.variants || []) {
    const s = v.set || {};
    for (const k of Object.keys(s)) {
      const n = k.endsWith('.asset') && whole(s[k]);
      if (!n) continue;
      const id = k.slice(0, -'.asset'.length), on = landsOn(id, v);
      // (a variant that draws as a mark the very component the base, or the add it lands on, places there (a read-only
      // field's chevron, drawn by the field itself where the menu that places it is not): the instance still, nothing of it changed)
      if (s[`${id}.kind`] === 'graphic' && on.length && on.every((e) => e.kind === 'instance' && e.component === n && (!e.key || e.key === keyOf(n)))) {
        delete s[k]; delete s[`${id}.kind`];
        for (const f of ['component', 'key', 'with']) if (s[`${id}.${f}`] === null) delete s[`${id}.${f}`];
        continue;
      }
      if (!on.length || !on.every((e) => out.has(e)) || `${id}.kind` in s) continue;
      s[`${id}.component`] = n; s[`${id}.key`] = keyOf(n); delete s[k];
    }
  }
  // (an instance given a glyph the module names, by a swap whose layer it draws as that very component (a child of it
  // read so): the swap's key beside it, derive's withKeys, as the walk records one, so a markup written from this reading
  // passes the swap on, to-markup keyOfSwap)
  // (the children read where the swap holds: the base's for the base, the base's and its own add's for an add, and for a
  // set the base's and each add that may hold with it, as the set leaves their component and key)
  const kids = (els, set = {}) => els.flatMap((a) => Object.entries(a)).map(([k, e]) => e && { parent: e.parent, kind: set[`${k}.kind`] || e.kind, component: `${k}.component` in set ? set[`${k}.component`] : e.component, key: `${k}.key` in set ? set[`${k}.key`] : e.key });
  const base = fromCode.anatomy || {}, vs = fromCode.variants || [];
  // (the key a swap's value has: the key of the part that draws it, in the boxes the instance's component says the prop
  // swaps (to-markup swappedIn), a glyph or any other. Told by the instance, the prop and the value alone, over every form
  // the variants together give each part (formsReached): keys one variant states stand beside the values another does, so
  // a key told by what one combination draws is wrong at the next. A name two keys answer to is keyed none, a mark of no
  // key among them. 2026-12-21: a navigation's header, content and footer slots, drawn empty from the reading)
  const formsOf = formsReached(fromCode), told = new Map();
  let inBox = null;
  // (the parts drawn in a box that a swap's value names: by its whole name, or the end of it past a slash)
  const drawnIn = (box, v) => {
    if (!inBox) {
      inBox = new Map();
      for (const pid of new Set([base, ...vs.map((v) => v.add || {})].flatMap((els) => Object.keys(els)))) for (const e of formsOf(pid)) {
        if (e.kind !== 'instance' && e.kind !== 'graphic') continue;
        const names = (e.kind === 'graphic' ? [e.asset] : [nameOf(e), e.component]).filter((x) => typeof x === 'string');
        const ends = new Set(names.flatMap((x) => x.split('/').map((_, i, l) => l.slice(i).join('/'))));
        if (!inBox.has(e.parent)) inBox.set(e.parent, new Map());
        const by = inBox.get(e.parent);
        for (const x of ends) { if (!by.has(x)) by.set(x, []); by.get(x).push({ pid, key: (e.kind === 'instance' && e.key) || null }); }
      }
    }
    return (inBox.get(box) || new Map()).get(v) || [];
  };
  // (the boxes prop `f` of the instance `id` swaps in, with each component it is placed as: asked once, not for each value)
  const swapped = new Map();
  const boxesOf = (id, f) => {
    const ask = JSON.stringify([id, f]);
    if (!swapped.has(ask)) {
      const hosts = new Map(formsOf(id).filter((h) => h.kind === 'instance').map((h) => [JSON.stringify([h.component, h.key]), h]));
      swapped.set(ask, [...hosts.values()].flatMap((h) => {
        const at = swapsAt ? swapsAt(h, f) : [];
        // (a swap whose component says no layer it swaps, one it hides everywhere: a glyph alone, drawn as the instance's own child)
        return at && !at.length ? [[h, id, true]] : [...new Set(at || [])].map((d) => [h, d ? `${id}/${d}` : id, false]);
      }));
    }
    return swapped.get(ask);
  };
  const keyAt = (id, f, v) => {
    if (typeof v !== 'string' || !v) return null;
    const ask = JSON.stringify([id, f, v]);
    if (told.has(ask)) return told.get(ask);
    const keys = new Set(), n = whole(v), at = boxesOf(id, f);
    for (const [h, box, glyph] of at) {
      if (glyph && !n) continue;
      for (const c of drawnIn(box, v)) if (!(c.pid.startsWith(`${id}/`) && fixedPart(h, c.pid.slice(id.length + 1)))) keys.add(c.key);
    }
    const one = keys.size === 1 ? [...keys][0] : null, key = at.some(([, , glyph]) => glyph) && !(n && one === keyOf(n)) ? null : one;
    told.set(ask, key);
    // (a glyph's key is the module's own word for it, no part's to copy)
    if (key && !(n && keyOf(n) === key)) keyed(id, f, key);
    return key;
  };
  // (a caller that says no swaps: a glyph drawn as the instance's own child where the value holds, `under`, alone)
  const keysOf = (id, w, under) => { const els = swapsAt ? null : under(); return Object.fromEntries(Object.entries(w && typeof w === 'object' ? w : {}).map(([f, v]) => { const n = swapsAt ? null : whole(v), key = swapsAt || n ? keyAt(id, f, v) : null;
    return [f, swapsAt || (n && key === keyOf(n) && els.some((e) => e && e.parent === id && e.kind === 'instance' && e.component === n && e.key === key)) ? key : null]; }).filter(([, k]) => k)); };
  const give = (id, e, under) => { if (!e || e.kind !== 'instance') return; const ks = keysOf(id, e.with, under); if (Object.keys(ks).length) e.withKeys = { ...(e.withKeys || {}), ...ks }; };
  for (const [id, e] of Object.entries(base)) give(id, e, () => kids([base]));
  for (const v of fromCode.variants || []) for (const [id, e] of Object.entries(v.add || {})) give(id, e, () => kids([base, v.add]));
  for (const v of fromCode.variants || []) for (const k of Object.keys(v.set || {})) {
    if (!k.endsWith('.with')) continue;
    const id = k.slice(0, -'.with'.length), on = landsOn(id, v), w = v.set[k] && typeof v.set[k] === 'object' ? v.set[k] : {};
    const ks = keysOf(id, w, () => kids([base, ...vs.filter((u) => u.add && compatible(u, v)).map((u) => u.add)], v.set));
    // (a set's keys stand for the base's (to-markup keysStated): so where any element it lands on is keyed, it states them
    // all, a value it keeps keeping its key and one it changes with no child drawing it keyed none, never the base's)
    const had = on.map((e) => e.withKeys).find((x) => x && typeof x === 'object');
    if (!Object.keys(ks).length && !had) continue;
    const kept = Object.fromEntries(Object.entries(had || {}).filter(([f]) => on.some((e) => (e.with || {})[f] === w[f])));
    v.set[`${id}.withKeys`] = { ...kept, ...ks };
  }
  // (and none told, where another variant that may hold with it states keys of its own: said, or that one's show through)
  const stating = new Map();
  for (const u of vs) for (const [k, x] of Object.entries(u.set || {})) if (k.endsWith('.withKeys') && Object.keys(x || {}).length) stating.set(k, [...(stating.get(k) || []), u]);
  for (const v of vs) for (const k of Object.keys(v.set || {})) {
    const keys = `${k}Keys`;
    if (k.endsWith('.with') && !(keys in v.set) && (stating.get(keys) || []).some((u) => compatible(u, v))) v.set[keys] = {};
  }
  return out;
}

/* Every form the variants together can give a part, by its id: its kind, component, key, parent and asset, as each set
   that may hold with the others leaves them in the order expand() applies them (a component one variant sets, in the
   place another moves it to). A form no combination draws may be among them, never one missing: what is told only where
   all agree is told right. */
const FORM = ['kind', 'component', 'key', 'parent', 'asset'];
function formsReached(contract) {
  const vs = contract.variants || [], order = [...vs.filter((v) => !v.combination), ...stacked(vs.filter((v) => v.combination))], steps = new Map(), memo = new Map();
  for (const v of order) {
    const by = new Map(), of = (id) => { if (!by.has(id)) by.set(id, { when: v.when || {}, set: {} }); return by.get(id); };
    for (const id of v.remove || []) of(id).gone = true;
    for (const [id, e] of Object.entries(v.add || {})) of(id).add = e;
    for (const [k, x] of Object.entries(v.set || {})) { const i = k.indexOf('.'), f = k.slice(i + 1); if (FORM.includes(f)) of(k.slice(0, i)).set[f] = setValue(x); }
    for (const [id, s] of by) { if (!steps.has(id)) steps.set(id, []); steps.get(id).push(s); }
  }
  const pick = (e) => Object.fromEntries(FORM.map((f) => [f, e[f]]));
  const within = (a, b) => { for (const k in a) if (b[k] !== a[k] || !(k in b)) return false; return true; };
  const read = (id) => {
    // (each form with the whens it is reached at, one that asks more than another of the same form left out)
    let forms = new Map();
    const own = [], ss = steps.get(id) || [], ever = new Set(ss.flatMap((s) => Object.keys(s.set)));
    const reach = (to, e, when) => { const k = JSON.stringify(FORM.map((f) => e[f] ?? null)), at = to.get(k); if (!at) to.set(k, { e, whens: [when] }); else if (!at.whens.some((w) => within(w, when))) at.whens = [...at.whens.filter((w) => !within(when, w)), when]; };
    const start = (e, when) => { const x = pick(e); own.push([x, when]); reach(forms, x, when); };
    if ((contract.anatomy || {})[id]) start(contract.anatomy[id], {});
    for (const s of ss) {
      const sets = Object.keys(s.set), next = [];
      if (!s.add && !s.gone && sets.length) {
        // (a set of every field any variant sets leaves each own form the same whatever came before it)
        const from = sets.length === ever.size ? own : [...forms.values()].flatMap(({ e, whens }) => whens.map((w) => [e, w]));
        for (const [e, w] of from) if (compatible({ when: s.when }, { when: w })) next.push([{ ...e, ...s.set }, { ...w, ...s.when }]);
      }
      // (what a step always changes where it is reached is not left as it was)
      if (s.add || s.gone || sets.length) for (const [k, at] of forms) { const left = at.whens.filter((w) => !within(s.when, w)); if (left.length === at.whens.length) continue; if (left.length) at.whens = left; else forms.delete(k); }
      if (s.add) start({ ...s.add, ...s.set }, s.when);
      for (const [e, w] of next) reach(forms, e, w);
    }
    return [...forms.values()].map(({ e }) => e);
  };
  return (id) => { if (!memo.has(id)) memo.set(id, read(id)); return memo.get(id); };
}

/* Two variants that may hold at once: no prop one names is held at another value by the other (a variant holds at every
   combination where each prop its when names has that value). */
function compatible(u, v) { return Object.entries(u.when || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x); }

/* Each slot the code's module says it answers to (to-markup's `export const figma` props, `{ slot, settings,
   preferred, preferredTypes }` by argument, read by codeFigma, to-markup's SLOT_SAID): that design slot's name, and the
   settings, preferred instances and their kinds Figma gives it, which code has no word for and the module states, as Code Connect states a prop's name. Only a prop
   read as a slot, keyed by an argument the label says so of. What design-prop-for-words takes from the design, read
   from the code instead: declared, never assisted. Changes props in place; true where any was read. Tested by
   test-from-code.mjs. */
export function labelSlots(props, said = {}) {
  let named = false;
  for (const p of Object.values(props || {})) {
    const s = p && p.type === 'slot' && p.code && Object.hasOwn(said || {}, p.code) ? said[p.code] : null;
    if (!s || typeof s !== 'object' || typeof s.slot !== 'string' || !s.slot) continue;
    p.figma = s.slot;
    for (const f of SLOT_SAID) if (s[f] && typeof s[f] === 'object') p[f] = s[f];
    named = true;
  }
  return named;
}
/* Whether a read slot holds every field of the design's slot `sp` but the code prop the reading keeps (labelSlots'). */
export const slotSaid = (p, sp) => Object.entries(sp).every(([f, v]) => f === 'code' || JSON.stringify(p[f]) === JSON.stringify(v));

/* The one graphic a placed drawing (a component of boxes and one graphic, no text, no placed part) is made of, whose
   fill the colour on its mark names: `key` it, `up` the boxes it sits in from the root down, `layers` them and it, each
   `[key, layer]` with its parent as the drawing's own. Null where it draws more than one graphic, any other kind, or a
   graphic with no token fill, so a colour on the mark names no one layer. `M` the drawing's anatomy at the instance's
   props. Tested by test-from-code.mjs. */
export function markGlyph(M) {
  const all = Object.entries(M || {}).filter(([k, g]) => k !== 'root' && g), gs = all.filter(([, g]) => g.kind === 'graphic');
  if (gs.length !== 1 || typeof gs[0][1].background !== 'string' || all.some(([, g]) => g.kind !== 'container' && g.kind !== 'graphic')) return null;
  const up = [];
  for (let p = gs[0][1].parent; p && p !== 'root'; p = (M[p] || {}).parent) { if (!M[p] || M[p].kind !== 'container') return null; up.unshift(p); }
  return { key: gs[0][0], up, layers: [...up.map((k) => [k, M[k]]), gs[0]] };
}

/* The layers a held drawing's mark draws (markGlyph's `d`), put under the mark `id` in `a`, as the drawing's main has them
   at the instance's props: the drawing's own geometry, absolute, constraints, paths, is its main's (an instance's insides
   record none of it); its graphic keeps the main's own colour with the collections that name it (a token the build writes
   per collection is no variable without them: 2026-12-20, a button's chevron, its glyph's color/icon taken down with none,
   was written var(--color-icon), no property, and drew black); a mark read at another box than the drawing's root draws
   each layer at that box's share of it, each axis its own, as to-markup's markSays says it. Used by markColourInside
   (which puts the colour read in the main's place) and modesInside. */
function drawingLayers(a, id, e, d, mainOf, atProps) {
  const R = (atProps(mainOf(e.component, e.key), e.with || {}).root) || {};
  const share = (f) => (typeof e[f] === 'number' && typeof R[f] === 'number' && R[f] > 0 && e[f] !== R[f] ? e[f] / R[f] : 1);
  const sw = share('width'), sh = share('height');
  for (const [k, { absolute, constraints, paths, ...g }] of d.layers) {
    if (typeof g.width === 'number' && sw !== 1) g.width = +(g.width * sw).toFixed(4);
    if (typeof g.height === 'number' && sh !== 1) g.height = +(g.height * sh).toFixed(4);
    a[`${id}/${k}`] = { ...g, parent: g.parent === 'root' ? id : `${id}/${g.parent}` };
  }
}

/* A colour read on a mark that is the instance of a drawing the library holds (labelGlyphs, asIcon) whose one graphic sits
   inside boxes (markGlyph): the colour is that graphic's, as the design says it, on the layer under the instance, with
   the boxes it sits in, so the instance carries none of its own. Where the graphic is at the root the mark's colour is
   read as it was. A variant that sets another colour on such a mark sets it on the same graphic. Changes the reading in place; true where
   any moved. `atProps(main, with)` the drawing's anatomy at the instance's props. Tested by test-from-code.mjs. */
export function markColourInside(fromCode, mainOf, atProps) {
  let moved = false;
  const place = (a, id, e) => {
    const m = e.kind === 'instance' && typeof e.background === 'string' && mainOf(e.component, e.key);
    const d = m && isDrawing(m) && markGlyph(atProps(m, e.with || {}));
    if (!d || !d.up.length || e.background === d.layers[d.layers.length - 1][1].background || Object.keys(a).some((k) => k.startsWith(`${id}/`))) return null;
    return d;
  };
  const at = (id, k) => `${id}/${k}`;
  const down = (a, id, e, d) => {
    drawingLayers(a, id, e, d, mainOf, atProps);
    const { collections: _main, ...g } = a[at(id, d.key)];
    a[at(id, d.key)] = { ...g, background: e.background, ...(e.collections && e.collections[e.background] && { collections: { [e.background]: e.collections[e.background] } }) };
    if (e.collections) { delete e.collections[e.background]; if (!Object.keys(e.collections).length) delete e.collections; }
    delete e.background;
    moved = true;
  };
  const base = fromCode.anatomy || {}, inside = {};
  for (const [id, e] of Object.entries(base)) { const d = place(base, id, e); if (d) { down(base, id, e, d); inside[id] = at(id, d.key); } }
  const added = [];
  for (const v of fromCode.variants || []) for (const [id, e] of Object.entries(v.add || {})) { const d = place(v.add, id, e); if (d) { down(v.add, id, e, d); added.push([v, id, at(id, d.key)]); } }
  // a variant's colour on a mark whose base colour went inside goes to the same graphic, its collections with it, where
  // the variant places the same drawing there (no other component, key or props of it, whose graphic is not that one);
  // so does one on a mark another variant adds whose colour went inside, where the two can hold together (compatible:
  // the set lands on that add) and every such add took it to the same graphic (review of 8fd55c58a: a button's chevron,
  // added by one boolean prop, coloured by that prop with a style variant)
  for (const v of fromCode.variants || []) {
    const s = v.set;
    if (!s) continue;
    const goes = new Map(Object.entries(inside));
    const onAdds = new Map();
    for (const [w, id, g] of added) if (w !== v && !Object.hasOwn(inside, id) && compatible(w, v)) onAdds.set(id, [...(onAdds.get(id) || []), g]);
    // (only where no compatible add of that id leaves its colour on the mark, nor takes it to another graphic)
    for (const [id, gs] of onAdds) {
      const all = (fromCode.variants || []).filter((w) => w !== v && w.add && w.add[id] && compatible(w, v));
      if (gs.length === all.length && gs.every((g) => g === gs[0])) goes.set(id, gs[0]);
    }
    for (const [id, g] of goes) {
      // (nor where the variant adds its own layer there or removes it: that layer is not the base's drawing)
      if (!Object.hasOwn(s, `${id}.background`) || ['component', 'key', 'with'].some((f) => Object.hasOwn(s, `${id}.${f}`))
        || Object.hasOwn(v.add || {}, id) || (v.remove || []).includes(id)) continue;
      const bg = s[`${id}.background`], c = s[`${id}.collections`];
      s[`${g}.background`] = bg; delete s[`${id}.background`];
      // (only the colour's own collection goes with it; any other stays on the mark, as the base keeps it)
      if (c && typeof c === 'object' && Object.hasOwn(c, bg)) {
        s[`${g}.collections`] = { [bg]: c[bg] };
        const rest = Object.fromEntries(Object.entries(c).filter(([k]) => k !== bg));
        if (Object.keys(rest).length) s[`${id}.collections`] = rest; else delete s[`${id}.collections`];
      } else s[`${g}.collections`] = null; // (none of its own: the base colour's, which the graphic took in the base, is not this one's)
      moved = true;
    }
  }
  return moved;
}

/* A mark's modes the markup says are a layer's inside its drawing (to-markup markSays' data-modes-in, read as
   `modesIn`: URL search parameters, each mode key and the layer's path in the drawing): moved onto that layer, in the
   base, a variant's added layers and each variant's set of them, where the reading holds that layer (markColourInside
   puts the drawing's layers there); where it holds none they stay on the mark, a row, never a layer made up. `modesIn`
   is taken off everywhere. Changes the reading in place; true where any moved. Tested by test-from-code.mjs. */
export function modesInside(fromCode, mainOf = null, atProps = null) {
  let moved = false;
  const parse = (q) => (typeof q === 'string' && q ? [...new URLSearchParams(q)] : []);
  const base = fromCode.anatomy || {}, vs = fromCode.variants || [];
  // (a mark the markup names a layer of, read as a held drawing's instance with none of its layers under it, as one that
  // draws in its drawing's own colour is (no colour took them down, markColourInside): that drawing's layers put under it,
  // where the layer named is its one graphic, so the reading holds it. 2026-12-20: a button's chevron, added by
  // iconAfter=true in its own colour, kept each mode its narrower variants set on its glyph)
  if (mainOf && atProps) {
    const named = new Map(), note = (id, q) => { for (const [, p] of parse(q)) { if (!named.has(id)) named.set(id, new Set()); named.get(id).add(p); } };
    for (const a of [base, ...vs.map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) note(id, e.modesIn);
    for (const v of vs) for (const p of Object.keys(v.set || {})) if (p.endsWith('.modesIn')) note(p.slice(0, -'.modesIn'.length), v.set[p]);
    for (const a of [base, ...vs.map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) {
      if (!named.has(id) || e.kind !== 'instance' || [a, base].some((x) => Object.keys(x).some((k) => k.startsWith(`${id}/`)))) continue;
      const m = mainOf(e.component, e.key), d = m && isDrawing(m) && markGlyph(atProps(m, e.with || {}));
      if (!d || !named.get(id).has(d.key)) continue;
      drawingLayers(a, id, e, d, mainOf, atProps); moved = true;
      // (a mark the reading colours, in the base or any variant, states its colour there: its glyph laid down in the
      // main's colour too would say two, one of them the colour the code replaced. Review, 2026-12-20)
      if ([base, ...vs.map((v) => v.add || {})].some((x) => x[id] && 'background' in x[id]) || vs.some((v) => Object.hasOwn(v.set || {}, `${id}.background`))) {
        const g = a[`${id}/${d.key}`]; delete g.background; delete g.collections;
      }
    }
  }
  // (the variants whose `when` holds wherever v's does, fewest props named first: their adds and their sets' modesIn
  // draw and say the mark where v only sets its modes. 2026-12-20: a button's icon added by iconBefore=true, its mode set
  // by iconBefore=true + isSelected=true, stayed on the mark)
  const under = (v) => vs.filter((u) => u !== v && Object.entries(u.when || {}).every(([k, x]) => (v.when || {})[k] === x)).sort((a, b) => Object.keys(a.when || {}).length - Object.keys(b.when || {}).length);
  const saidBy = new Map(vs.map((u) => [u, Object.fromEntries([...Object.entries(u.add || {}).filter(([, e]) => parse(e.modesIn).length).map(([id, e]) => [id, parse(e.modesIn)]),
    ...Object.keys(u.set || {}).filter((p) => p.endsWith('.modesIn')).map((p) => [p.slice(0, -'.modesIn'.length), parse(u.set[p])])])]));
  const addedUnder = (v, to) => { let e = null; for (const u of under(v)) { if ((u.remove || []).includes(to)) e = null; if ((u.add || {})[to]) e = u.add[to]; } return e; };
  // (a variant's set of a layer's modes replaces the whole object, so one written there starts from what the variant
  // draws there: its own set, else its added layer's, else one a variant under it adds, else the base's)
  const drawn = (v, to) => ({ ...((v.set && v.set[`${to}.modes`]) || ((v.add || {})[to] || addedUnder(v, to) || base[to] || {}).modes || {}) });
  // (each base move, `${id}\n${k}` → the layer it went to: a variant that no longer says it there clears it there)
  const baseMoved = new Map();
  const keys = (v) => Object.keys(v.when || {}).length;
  const take = (a, id, e, said, v, put) => {
    const pairs = parse(e.modesIn);
    if (pairs.length) said[id] = pairs; else if (v) delete said[id]; // (a variant's add of the mark says its own, or none)
    delete e.modesIn;
    for (const [k, path] of pairs) {
      const to = `${id}/${path}`;
      if (!e.modes || !(k in e.modes)) continue;
      if (a[to]) (a[to].modes ||= {})[k] = e.modes[k];
      // (a variant's add never writes the base: a base layer it draws takes the mode in that variant's set)
      else if (v && base[to] && !(v.remove || []).includes(to)) (v.set ||= {})[`${to}.modes`] = { ...drawn(v, to), [k]: e.modes[k] };
      else continue;
      if (v) put.add(`${id}\n${k}\n${to}`); else baseMoved.set(`${id}\n${k}`, to);
      delete e.modes[k]; moved = true;
    }
    if (e.modes && !Object.keys(e.modes).length) delete e.modes;
  };
  // (a mark one variant adds, saying a mode inside, whose mode a variant that partly overlaps it sets: where both hold the
  // set lands on the added mark, so a layer at both their props, empty, is put in for the loop below to move it into,
  // after every variant as narrow as it; one left empty is taken out. Review, 2026-12-20)
  const fits = (a, b) => Object.entries(a.when || {}).every(([k, x]) => !(k in (b.when || {})) || b.when[k] === x);
  const made = [];
  for (const u of [...vs]) for (const [id, e] of Object.entries(u.add || {})) {
    const ks = parse(e.modesIn).map(([k]) => k);
    if (u.combination || !ks.length) continue;
    for (const v of [...vs]) {
      const m = v !== u && !v.combination && fits(u, v) && (v.set || {})[`${id}.modes`];
      if (!m || typeof m !== 'object' || !ks.some((k) => k in m) || under(v).includes(u) || under(u).includes(v)) continue;
      const when = { ...u.when, ...v.when };
      if (vs.some((x) => !x.combination && sameWhen(x.when || {}, when))) continue;
      const w = { when, set: {} }, at = vs.findIndex((x) => x.combination || keys(x) > keys(w));
      vs.splice(at < 0 ? vs.length : at, 0, w); saidBy.set(w, {}); made.push(w);
    }
  }
  const inBase = {}, emptied = [];
  for (const [id, e] of Object.entries(base)) take(base, id, e, inBase);
  for (const v of fromCode.variants || []) {
    // (what this variant's render says: the base's, its own added layers', its own set's; a set that clears modesIn
    // says none)
    const said = { ...inBase }, put = new Set();
    for (const u of under(v)) for (const [id, pairs] of Object.entries(saidBy.get(u))) { if (pairs.length) said[id] = pairs; else delete said[id]; }
    for (const [id, e] of Object.entries(v.add || {})) take(v.add, id, e, said, v, put);
    const s = v.set;
    if (s) for (const p of Object.keys(s)) if (p.endsWith('.modesIn')) {
      const id = p.slice(0, -'.modesIn'.length), pairs = parse(s[p]);
      if (pairs.length) said[id] = pairs; else delete said[id];
      delete s[p];
    }
    // (a base move this variant no longer draws: its mark is added anew without that mode put there, sets modes
    // without that key, or no longer says it there; the base layer keeps no such mode in this variant)
    for (const [ik, to] of baseMoved) {
      const [id, k] = ik.split('\n');
      if ((v.add || {})[to] || (v.remove || []).some((r) => r === to || r === id)) continue;
      const m = s && s[`${id}.modes`];
      if ((v.add || {})[id]) { if (put.has(`${ik}\n${to}`)) continue; } else if ((said[id] || []).some(([q, path]) => q === k && `${id}/${path}` === to) && (!m || typeof m !== 'object' || k in m)) continue;
      const now = drawn(v, to);
      if (!(k in now)) continue;
      delete now[k]; (v.set ||= {})[`${to}.modes`] = now; moved = true;
    }
    for (const [id, pairs] of Object.entries(said)) {
      // (none of its own: the last set under it that gives the mark modes is what lands there, where it names a mode
      // said inside, a set of v's own written to move it)
      let m = v.set && v.set[`${id}.modes`];
      if (!(v.set && `${id}.modes` in v.set)) {
        const up = under(v).filter((u) => u.set && `${id}.modes` in u.set).pop(), h = up && up.set[`${id}.modes`];
        if (!h || typeof h !== 'object' || !pairs.some(([k, path]) => k in h && ((v.add || {})[`${id}/${path}`] || addedUnder(v, `${id}/${path}`) || base[`${id}/${path}`]))) continue;
        m = (v.set ||= {})[`${id}.modes`] = { ...h };
      }
      if (!m || typeof m !== 'object') continue;
      const vs_ = v.set;
      for (const [k, path] of pairs) {
        const to = `${id}/${path}`;
        if (!(k in m) || !((v.add || {})[to] || addedUnder(v, to) || base[to])) continue;
        vs_[`${to}.modes`] = { ...drawn(v, to), [k]: m[k] }; delete m[k]; moved = true;
      }
      // (kept, emptied: the set replaces the mark's whole modes, so dropping it would bring the base's back)
      if (!Object.keys(m).length) emptied.push([v, id]);
    }
  }
  // (an emptied set dropped where nothing under it draws the mark with any modes: no add, no base, no wider variant's set
  // left with some; the widest first, so a wider one dropped is not counted. 2026-12-20: a button's icon, added with
  // none, kept an empty set in every variant that moved its mode inside)
  for (const [v, id] of emptied.sort(([a], [b]) => keys(a) - keys(b))) {
    if (Object.keys(((v.add || {})[id] || addedUnder(v, id) || base[id] || {}).modes || {}).length) continue;
    if (under(v).some((u) => u.set && u.set[`${id}.modes`] && Object.keys(u.set[`${id}.modes`]).length)) continue;
    if (under(v).some((u) => u.set && `${id}.modes` in u.set && !emptied.some(([x, i]) => x === u && i === id))) continue;
    // (nor where a variant that partly overlaps v's sets the mark some modes: where both hold, v's set overrides it, and
    // dropped, that variant's modes came back. Review, 2026-12-20)
    if (vs.some((u) => u !== v && !under(v).includes(u) && Object.entries(u.when || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x)
      && u.set && u.set[`${id}.modes`] && Object.keys(u.set[`${id}.modes`]).length)) continue;
    delete v.set[`${id}.modes`];
  }
  for (const w of made) if (!Object.keys(w.set).length) vs.splice(vs.indexOf(w), 1);
  return moved;
}

/* Each mark labelGlyphs read as a design component's instance (`said`) that the code sets no colour on of its own (`own`,
   the ids whose color or fill the code authors; `inherited` the ids markInherits read the keyword currentColor on,
   whose keyword stays): the colour read there is the colour around it, no override of the
   icon, so it is taken off, in the base, a variant's added layers and every variant's set of it. The toolkit's sheet
   writes a colour the design sets on an icon, or on its glyph inside, as the icon's own color (to-code's glyph
   colour), so on the self leg a mark with none is one the design leaves its own colour: read from the code, never the
   design. Changes the reading in place; true where any colour was taken off. Tested by test-from-code.mjs. */
export function ownGlyphColour(fromCode, said, own = new Set(), inherited = new Set()) {
  const ids = new Set();
  for (const a of [fromCode.anatomy || {}, ...(fromCode.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) if (said.has(e) && !own.has(id)) ids.add(id);
  let took = false;
  for (const id of ids) {
    // (only where the said mark is what is drawn there: a variant's added layer of another kind, or a set that draws
    // another kind there, keeps its colour)
    // (nor the keyword currentColor where markInherits read it (`inherited`, by where it came from, never by its value):
    // the code's own paint the keyword and the design's glyph painted currentColor, the code's statement that the glyph
    // takes the colour around it; taken off, the drawing's main colour came back in its place. 2026-12-20, a button's
    // chevron. keywordFill differs: it reads the code's keyword on any box, with no look at the design, so a keyword it
    // wrote on a said mark is the colour around it and goes, as any other; on the self leg the reader has it read no said
    // glyph's box (glyphKeywordByDesign, at each render), so a keyword on one is markInherits' at that render. `inherited`
    // holds ids for the whole component, never per render: the per-render decision is that skip)
    const around = (c) => !(inherited.has(id) && inheritsColour(c));
    for (const a of [fromCode.anatomy || {}, ...(fromCode.variants || []).map((v) => v.add || {})]) if (a[id] && said.has(a[id]) && 'background' in a[id] && around(a[id].background)) { delete a[id].background; took = true; }
    for (const v of fromCode.variants || []) if (v.set && `${id}.background` in v.set && !(`${id}.kind` in v.set) && !(`${id}.asset` in v.set) && around(v.set[`${id}.background`])) { delete v.set[`${id}.background`]; took = true; }
  }
  return took;
}

/* Whether a mark's colour read is its box's fill, the code's own (`mark` an icon mark, `box` the fill its box was read
   with, markFill's, named; `now` the colour the reading says there after its glyph's): a placed component the library
   does not hold, drawn as a mark with its surface painted (a button's brand fill), which to-code writes as a box's
   background. Such a fill is no colour around a glyph, so ownGlyphColour keeps it; one the glyph's colour replaced
   (iconHere) is the glyph's, and one the code paints currentColor is the colour around it, no surface of its own.
   Tested by test-from-code.mjs. */
export const boxFillKept = (mark, box, now, token = null) => !!mark && box != null && !inheritsColour(box, token) && JSON.stringify(box) === JSON.stringify(now);
/* The ids whose colour is the code's own (ownGlyphColour's `own`): those whose color or fill it authors (`ownIcon`), and
   each whose box fill was kept (`kept`, boxFillKept) at no render where its glyph's colour replaced it (`gone`): a mark
   kept at one combination and replaced at another keeps no colour as its own, as one id holds every render. Tested by
   test-from-code.mjs. */
export const ownColourIds = (ownIcon, kept = new Set(), gone = new Set()) => new Set([...ownIcon, ...[...kept].filter((id) => !gone.has(id))]);

/* A design boolean the mapping draws false by a text left empty (a card's status line, `False: { status: '' }`): the
   code has that boolean, said by whether the text is given. It is read beside the text as a boolean over the same code
   prop: true is the story's words, false the empty text (emptiedArgs), so what it hides is rendered, never taken from
   the mapping. Only one the design shows by default, the story itself starts with words (a docgen's default is not
   drawn) and the mapping says by that one prop (`twice`: false is then more than the empty text). Changes props in place. Tested
   by test-from-code.mjs. */
export function emptyShows(props, design, joins = {}, starts = {}, twice = {}) {
  for (const [k, d] of Object.entries(design || {})) {
    const j = (joins || {})[k];
    if (props[k] || d.type !== 'boolean' || d.default !== true || !(d.shows || []).length || !j || !j.arg || !j.values) continue;
    if (j.values.false !== '' || j.values.true !== undefined) continue;
    const text = Object.values(props).find((p) => p.type === 'string' && p.code === j.arg);
    if (text && !twice[k] && typeof starts[j.arg] === 'string' && starts[j.arg]) props[k] = { type: 'boolean', default: true, code: j.arg, figma: d.figma || k, emptied: starts[j.arg] };
  }
  return props;
}
/* A design axis of two values the mapping draws at its default by leaving a code slot unset and at its other value by
   filling it (a field's Validation, `None: {}`, `Error: { error: 'Label' }`): the code has that axis, said by whether the
   slot is given. It is read beside the slot as the design's prop over the same code prop: its default the slot left
   unset, its other value the slot's stand-in (emptiedArgs), so the base is what the code draws with nothing passed,
   never the slot filled at every combination. Only a slot read by its stand-in (not placed, no sample of its own), and
   one the mapping says by that one prop (`twice`). Changes props in place. Tested by test-from-code.mjs. */
export function unsetSlots(props, design, joins = {}, twice = {}) {
  for (const [k, d] of Object.entries(design || {})) {
    const j = (joins || {})[k];
    if (props[k] || d.role === 'interaction' || !j || !j.arg || !j.values || twice[k]) continue;
    const values = d.type === 'boolean' ? [true, false] : d.type === 'enum' && (d.values || []).length === 2 ? d.values : null;
    if (!values || !values.some((v) => String(v) === String(d.default))) continue;
    const other = values.find((v) => String(v) !== String(d.default));
    if (j.values[String(d.default)] !== undefined || j.values[String(other)] === undefined || j.values[String(other)] === '') continue;
    if (!Object.values(props).some((p) => p.type === 'slot' && p.code === j.arg && !p.placed && !p.sample)) continue;
    // (one axis to a slot: a second that claims it would send the slot two answers)
    if (Object.values(props).some((p) => p.unsetAt !== undefined && p.code === j.arg)) continue;
    props[k] = { type: d.type, ...(d.type === 'enum' && { values: values.map(String) }), default: d.type === 'enum' ? String(d.default) : d.default, code: j.arg, figma: d.figma || k, unsetAt: String(d.default), ...(typeof j.values[String(other)] === 'string' && { words: j.values[String(other)] }) };
  }
  return props;
}
/* The code slots such an axis speaks for (unsetSlots), by code prop. Tested by test-from-code.mjs. */
export const axisSlots = (props) => new Set(Object.values(props || {}).filter((p) => p.unsetAt !== undefined && Object.values(props).some((q) => q.type === 'slot' && q.code === p.code)).map((p) => p.code));
/* Whether a code slot is spoken for by such an axis (unsetSlots): its args are the axis's, never the slot's own. */
const unsetBy = (props, q) => q.type === 'slot' && Object.values(props).some((p) => p.unsetAt !== undefined && p.code === q.code);
/* A code boolean as its argType and the story's starting value say it: true where either says true, else false. One
   neither says (no declared default, no start) that is the controlled half of a pair, with an uncontrolled twin of its
   name (checked beside defaultChecked, `argTypes`), is `unsent`: its false would make the input controlled and hold it
   so, so its default is the component's own; any other is sent false (a showIcon the component defaults true, with no
   docgen default, still drawn off). Tested by test-from-code.mjs. */
export const booleanProp = (k, a, start, argTypes = {}) => ({ type: 'boolean', default: a.default === true || (a.default == null && start === true), code: k, ...(a.required && { required: true }),
  ...(a.default == null && start === undefined && `default${k[0].toUpperCase()}${k.slice(1)}` in (argTypes || {}) && { unsent: true }) });
/* The args every render starts from: each prop at its default, a slot at its stand-in, a text and a slot an axis speaks
   for (unsetBy) left out. An `unsent` boolean goes unset, never false: React takes checked={false} as controlled and holds
   the input unchecked, so its uncontrolled twin (defaultChecked, which the mapping drives) drew nothing (a radio's and a
   checkbox's Selected read as rest, 2026-12-04). One a text's emptiness or a slot's axis shares stays as it was.
   Tested by test-from-code.mjs. */
export const startArgs = (props) => Object.fromEntries(Object.entries(props).filter(([, p]) => p.type !== 'string' && !unsetBy(props, p)).map(([, p]) => [p.code,
  p.type === 'slot' && !p.placed && !p.sample ? slotMark(p.code) : p.type === 'boolean' && p.unsent && p.emptied === undefined && p.unsetAt === undefined ? undefined : p.default]));
/* A render's args as the code takes them: emptyShows' booleans as their texts, unsetSlots' axes as their slots. Shown
   sends none, so the story's own words draw (an address cannot carry every word: 007, a semicolon); `words`: a host with
   none of its own (fragments, drawn from what is sent) is sent them. An axis at its default leaves its slot unset; at
   its other value, the slot's stand-in. Tested by test-from-code.mjs. */
export function emptiedArgs(args, props, { words = false } = {}) {
  const out = { ...args };
  for (const p of Object.values(props)) if (p.emptied !== undefined && typeof out[p.code] === 'boolean') { if (!out[p.code]) out[p.code] = ''; else if (words) out[p.code] = p.emptied; else delete out[p.code]; }
  // (sent unset, as a render that drives the slot's arg first unsets it, is the slot left unset too)
  for (const p of Object.values(props)) if (p.unsetAt !== undefined && p.code in out && out[p.code] !== slotMark(p.code)) { if (out[p.code] === undefined || String(out[p.code]) === p.unsetAt) delete out[p.code]; else out[p.code] = slotMark(p.code); }
  return out;
}
/* Whether a render failed for focus whose own target such a boolean hid (never hover or press, which what is round the
   target takes too; a card focused through its button,
   read with no button): nothing is there to take the state, so it draws as rest. Any other missing target is a wrong
   mapping and still fails. Tested by test-from-code.mjs. */
export function stateHidden(err, asked, props, pseudoOf = {}, rest = 'rest') {
  return /^state selector matched no element/.test(String(err && err.message)) && !!asked.__state && asked.__state !== rest
    && forcedFocus(pseudoOf, asked.__state)
    && Object.values(props).some((p) => p.emptied !== undefined && asked[p.code] === false);
}
/* Whether a render's state is drawn focused: the pseudo-class it is forced with is a focus one (`pseudoOf`, the mapping's
   or the settings', written with its colon or without), focus or focus-visible, never focus-within, and nothing else, not the state's name, an arg's value or the element it is forced on. Tested by
   test-from-code.mjs. */
export const forcedFocus = (pseudoOf, state) => /^:?focus(?:-visible)?$/.test(String(((pseudoOf || {})[state] || {}).pseudo || '').trim());
/* The element a state selector names, its last compound. Tested by test-from-code.mjs. */
export function subjectOf(selector) {
  const s = String(selector).trim();
  let depth = 0, quote = null, from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') i++;
    else if (quote) { if (c === quote) quote = null; }
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (!depth && /[\s>+~]/.test(c)) from = i + 1;
  }
  return s.slice(from);
}
/* The texts that only such a boolean speaks for, by code prop: the design has the boolean and no text of them, so the
   text is the code's alone. Tested by test-from-code.mjs. */
export function onlyInCode(props, design, joins = {}) {
  const bools = new Set(Object.values(props).filter((p) => p.emptied !== undefined).map((p) => p.code));
  const arg = (j) => (typeof j === 'string' ? j : j && (j.arg || j.code));
  const theirs = ([k, p]) => Object.entries(design || {}).some(([dk, d]) => d.type === 'string' && (dk === k || (p.figma && d.figma === p.figma) || arg((joins || {})[dk]) === p.code));
  return new Set(Object.entries(props).filter((e) => e[1].type === 'string' && bools.has(e[1].code) && !theirs(e)).map(([, p]) => p.code));
}

/* A slot control in the toolkit's own story (the self leg): to-markup's swap of a library component (`placed`) says so,
   with the component it draws where the caller passes nothing. Only this story sets `placed`: a docgen default (a real
   Storybook's `icon = <ChevronDown />`) is no such mark. Tested by test-from-code.mjs. */
/* The words the self story gives a string prop: its default's own characters in another order, reversed, else turned
   by one (a palindrome), so they take the same advance widths and lay out as wide as the default (a font's kerning
   pairs aside), and a text the markup binds to the prop reads back as the prop while a literal the design unbinds it
   to, its default's own words, reads back as that literal. Empty stays empty (a text that shows only when given
   words); one character, or one repeated, has no other order and is said twice. Tested by test-from-code.mjs. */
export function standIn(w) {
  if (typeof w !== 'string' || !w) return w;
  const cs = [...w], back = cs.slice().reverse().join('');
  if (back !== w) return back;
  const turned = [...cs.slice(1), cs[0]].join('');
  return turned !== w ? turned : `${w}${w}`;
}
/* A markup prop's control in the self story. A text entry's value (`flag.value`) has as its words the sample the
   has-value state fills it with (entrySample: its default, else the word to-markup draws), so the reading binds those
   words to it where no default is stated (2026-12-15: a search field's "Value" read as a literal). Tested by test-from-code.mjs. */
export const selfControl = (x, flag = null) => (x.type === 'enum' && (x.values || []).length ? { options: x.values, control: 'select', default: x.default }
  : x.type === 'boolean' ? { control: 'boolean', type: 'boolean', default: x.default === true }
  : x.type === 'number' ? { control: 'number', type: 'number', default: x.default }
  : x.type === 'node' ? selfSlotControl(x)
  : { control: 'text', type: 'string', default: flag && x.name === flag.value ? flag.sample : x.default ?? '' });
export const selfSlotControl = (x) => ({ control: 'slot', ...(x.placed && { placed: x.placed.component }), ...(x.sample && { sample: x.key }) });
/* A code prop that takes content: a slot, found where a stand-in for it lands; one the self story marks `placed` is read
   at the component it draws by default, with no stand-in (asDesignSwaps then takes the design's swap). Tested by
   test-from-code.mjs. */
/* The reading's own mark taken off every prop of each props map given: no contract written carries `placed`. Tested by
   test-from-code.mjs. */
export function dropPlaced(...maps) { for (const m of maps) for (const p of Object.values(m || {})) { delete p.placed; delete p.sample; } }
export const slotProp = (k, a, must = {}) => ({ type: 'slot', code: k, ...must, ...(a.placed && { placed: true }), ...(a.sample && { sample: a.sample }) });
/* An icon the code takes by name (a string) where the design swaps an instance: the design's swap of its key, one per
   size where the code merged them (to-markup's one `icon` for Icon (16) and Icon (20)), or the one the mapping joins to
   it (`joins`: Icon swap to icon); never a key the design holds as another kind. So is content the code takes where it
   draws one of the library's components by default (a slot `placed`),
   where the reading (`read`: its anatomy and variants) draws each layer the design's swap swaps as an instance.
   Returns the props, changed in place. Tested by test-from-code.mjs. */
export function asDesignSwaps(props, design, read = {}, joins = {}) {
  const joinedTo = (j) => (typeof j === 'string' ? j : j && typeof j === 'object' ? j.code || j.arg : null);
  for (const [k, p] of Object.entries(props)) {
    // content the code takes, read at the component it draws by default (`placed`), where the design swaps that layer's
    // instance: the design's swap, only where the reading draws each layer it swaps as an instance (at some combination)
    if (p.type === 'slot' && p.placed) {
      const q = design[k], drawn = (id) => [read.anatomy || {}, ...(read.variants || []).map((v) => v.add || {})].some((a) => (a[id] || {}).kind === 'instance');
      if (q && q.type === 'instance' && (q.swaps || []).length && q.swaps.every(drawn)) props[k] = { type: 'instance', figma: q.figma, swaps: q.swaps, code: p.code };
      else delete p.placed;
      continue;
    }
    if (p.type !== 'string' || (design[k] && design[k].type !== 'instance')) continue;
    const swaps = Object.entries(design).filter(([dk, q]) => q.type === 'instance' && (dk === k || dk.replace(/\d+$/, '') === k || joinedTo((joins || {})[dk]) === p.code));
    if (!swaps.length) continue;
    delete props[k];
    for (const [dk, q] of swaps) props[dk] = { type: 'instance', figma: q.figma, ...(q.swaps && { swaps: q.swaps }), code: p.code };
  }
  return props;
}

/* A placed component's booleans read from whether their layers are drawn in it: only where its main draws that layer
   at the props read so far with the boolean on; where it draws it there at no value (a checkbox's error part, drawn
   only when invalid), being unseen says nothing, and the boolean is left unread; so where it is unseen only as a box
   around its layer is not drawn (null). Tested by test-from-code.mjs. */
export function shownRead(fc, w, shown) {
  const out = {};
  for (const [p, v] of Object.entries(shown || {})) {
    const q = fc && Object.values(fc.props || {}).find((x) => x.type === 'boolean' && (x.figma || '') === p);
    if (v === null) continue;
    if (!q || !q.shows || atProps(fc, { ...w, [p]: true })[q.shows[0]]) out[p] = v;
  }
  return out;
}

/* The Figma name a glyph the page draws is spelt by in a swap's value, from the library's contracts (`contracts`): the
   one whose component the glyph names (data-icon "Dividers/Horizontal/Middle-inset"), or whose Figma name it already is
   (a mark drawn by the value a holder passes, "Horizontal/Middle-inset"); else the component the snapshot records by
   that name, its key (an instance's component and key; a swap's value and its withKeys: another library's, by its bare
   name, ".Icon / <QueuesIcon> (Refresh)"; a variant's set says both flat by id), spelt as a swap's value spells that key (data-icon "Icons/menu", the
   design's "menu"); null where none is, or two spellings are: never a guess from the name (toolkit-standard §D 15).
   Tested by test-from-code.mjs. */
export const figmaNameIn = (contracts) => {
  const all = [...contracts];
  let keysOf, spelt;
  const add = (m, k, v) => { if (typeof k === 'string' && typeof v === 'string') (m.get(k) || m.set(k, new Set()).get(k)).add(v); };
  const index = () => {
    keysOf = new Map(); spelt = new Map();
    const walk = (o, seen) => {
      if (!o || typeof o !== 'object' || seen.has(o)) return;
      seen.add(o);
      if (typeof o.component === 'string' && typeof o.key === 'string') add(keysOf, o.component, o.key);
      const withs = (w, wk) => { if (w && wk && typeof w === 'object' && typeof wk === 'object') for (const [p, k] of Object.entries(wk)) { add(spelt, k, w[p]); add(keysOf, w[p], k); } };
      withs(o.with, o.withKeys);
      // (a variant's set says them flat by id: "<id>.with" beside "<id>.withKeys", "<id>.component" beside "<id>.key")
      for (const [f, v] of Object.entries(o)) {
        if (f.endsWith('.withKeys')) withs(o[`${f.slice(0, -'.withKeys'.length)}.with`], v);
        else if (f.endsWith('.key')) add(keysOf, o[`${f.slice(0, -'.key'.length)}.component`], v);
      }
      for (const v of Object.values(o)) walk(v, seen);
    };
    for (const c of all) walk(c, new Set());
  };
  return (nm) => {
    const y = all.find((c) => c && (c.component === nm || (c.figma && c.figma.name === nm)));
    if (y && y.figma && typeof y.figma.name === 'string' && y.figma.name) return y.figma.name;
    if (!keysOf) index();
    const names = new Set([...(keysOf.get(nm) || [])].flatMap((k) => [...(spelt.get(k) || [])]));
    return names.size === 1 ? [...names][0] : null;
  };
};
/* The swaps a placed component's glyphs go to, by Figma name, each with its glyph: the one that drives a layer drawn at
   these props (a button's Icon (16) or Icon (20), by its size, never both), or one that names no layer; a prop no drawn
   layer of which it drives keeps its default. Its glyph is the first drawn in the layers it drives, where the reading
   found them (`inLayers`, glyphsDrawn's, as the page orders them; one holding none keeps its default: a select's menu slot is not given the
   caret drawn in its field), else the first the instance draws; by the name a swap's value spells it (`figmaName`,
   figmaNameIn's), none where that says none. Tested by test-from-code.mjs. */
export function glyphSwaps(fc, w, glyphs = [], inLayers = [], figmaName = () => null) {
  const M = atProps(fc, w), out = [];
  for (const [k, p] of Object.entries(fc.props)) if (p.type === 'instance' || p.type === 'swap') {
    const driven = (p.swaps || []).filter((l) => M[l] && (M[l].swappedBy ? M[l].swappedBy === k : !Object.entries(fc.props).some(([k2, q]) => k2 !== k && (q.swaps || []).includes(l))));
    const found = inLayers.filter(([l]) => driven.includes(l));
    const g = (found.length ? found.flatMap(([, names]) => names) : glyphs)[0];
    // (spelt as the design spells a swap's value (figmaName): one of the library's components by its own Figma name,
    // "Horizontal/Middle-inset" for Dividers/Horizontal/Middle-inset; another by the key the snapshot records for it, a
    // self markup's data-icon "Icons/menu" as "menu"; none said, nothing read, never its last part guessed)
    const v = (driven.length || !(p.swaps || []).length) && g != null ? figmaName(String(g)) : null;
    if (v != null) out.push([p.figma, v]);
  }
  return out;
}

/* What a placed instance's swaps are read as, by Figma name, beside the props read (`w`), and which of them name a glyph it
   draws (`glyphOf`): a glyph goes to the swap that drives a layer drawn at these props (glyphSwaps); content it is passed
   (`passed`, passedSwaps) to its own, where neither the props nor a glyph give it. A swap none of whose layers the page
   draws (`x.layerGlyphs`: a slot whose placeholder the content took the place of) is that content, never a glyph drawn
   elsewhere in it; where the content's slot cannot be told (`untold`, passedSwaps') it is left unread, but for the
   one glyph whose mark stands beside that content, not in it. Tested by test-from-code.mjs. */
export function swapsRead(fc, w, x, passed, figmaName, untold = new Map()) {
  const out = {}, glyphOf = [];
  const unfound = (f) => Object.values(fc.props).some((p) => p.figma === f && (p.swaps || []).length && !(x.layerGlyphs || []).some(([l]) => p.swaps.includes(l)));
  for (const [f, g] of glyphSwaps(fc, w, x.glyphs, x.layerGlyphs, figmaName)) if ((passed[f] === undefined && !untold.has(f)) || !unfound(f)) { out[f] = g; glyphOf.push(f); }
  for (const [f, marks] of untold) if (marks.length === 1 && w[f] === undefined && out[f] === undefined && (x.glyphs || []).includes(marks[0])) { const v = figmaName(String(marks[0])); if (v != null) { out[f] = v; glyphOf.push(f); } }
  for (const [f, g] of Object.entries(passed)) if (w[f] === undefined && out[f] === undefined) out[f] = g;
  return { w: out, glyphOf };
}

/* A box read back as the shape the design draws there, changed in place: a full-round empty box where the design has
   an ellipse; an empty box with no auto layout where it has another shape, not an icon (a divider, a swatch:
   to-markup writes a shape as an empty element, which draws as a box). Tested by test-from-code.mjs. */
/* The prop a read text binds to: one whose words it holds; of two holding the same words (a value's and a suffix's
   "Label"), the one the markup says (`said`, its data-words-of), else the one the design sets this layer with: the design prop the mapping joins to it (`joined`, design key to
   its code prop), else of the same name. Tested by test-from-code.mjs. */
export function boundText(content, id, props, args, design, joined = {}, said = null) {
  // (its words as a browser lays them out: white space collapsed, none at a line's ends (CSS Text 3, 4.1.1 and 4.1.2), so a
  // value ending in a space, a body text's "… aliqua. ", is the text that reads "… aliqua.")
  const laid = (w) => (typeof w === 'string' ? w.replace(/\s+/g, ' ').trim() : w);
  const hits = Object.entries(props).filter(([, q]) => q.type === 'string' && laid(args[q.code] ?? q.sample) === laid(content));
  // (the prop the markup says the words are, data-words-of, to-markup's: that one where its words are these, the code's
  // own word over any guess)
  const own = said != null && hits.find(([, q]) => q.code === said);
  if (own) return own[0];
  // (effectiveProps' shapes: a drivable prop's code name; a text's { code, fixed }; one no code prop joins, { missing },
  // or two could, { ambiguous })
  const codeOf = (k) => { const j = joined[k]; return typeof j === 'string' ? j : j && typeof j === 'object' && (j.code || j.arg) ? j.code || j.arg : j && (j.missing || j.ambiguous) ? null : k; };
  const sets = (q) => Object.entries((design || {}).props || {}).some(([k, d]) => codeOf(k) === q.code && (d.sets || []).includes(id));
  // (one the design sets on other layers only is not this text's: a placed message's own "Label", beside a card's label)
  const elsewhere = (q) => Object.entries((design || {}).props || {}).some(([k, d]) => codeOf(k) === q.code && (d.sets || []).length && !(d.sets || []).includes(id));
  return (hits.find(([, q]) => sets(q)) || hits.find(([, q]) => !elsewhere(q)) || [])[0];
}

/* Whether a text bound to code prop `k` (boundText) echoes the harness's words: it sits inside a placed instance (an
   ancestor in `all`, the parts read, by `parent`, is an instance) and no design prop is joined to that code prop
   (`joined`, design key to its code prop, as boundText reads it). The design fixes those words on the instance; the
   code passes its own prop down, given the story's words: the words drawn are the reading's, and that they came through
   the prop is the harness's parameter, an input echo (eval.mjs INPUTS, placed-words-echo), never a difference. A date
   input's Label, its words its own label's. Tested by test-from-code.mjs. */
export function placedEcho(id, k, props, all, design, joined = {}) {
  const q = props[k];
  if (!q || q.type !== 'string' || !design) return false;
  const codeOf = (dk) => { const j = (joined || {})[dk]; return typeof j === 'string' ? j : j && typeof j === 'object' && (j.code || j.arg) ? j.code || j.arg : j && (j.missing || j.ambiguous) ? null : dk; };
  if (Object.keys(design.props || {}).some((dk) => codeOf(dk) === q.code)) return false;
  for (let up = (all[id] || {}).parent, seen = new Set(); up && !seen.has(up); seen.add(up), up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') return true;
  return false;
}

/* Whether a layer's name is its own: not the one its id spells back (layers.mjs partName: Action footer at actionFooter,
   or at actionFooter_2), derive's own test for leaving it unsaid. Tested by test-from-code.mjs. */
/** The mode keys an element may carry as `data-<key>` (tools/tokens/modes.cjs `attribute`): the axes of the project's
 *  tokens, and every key the official contract sets a mode under (its parts' own, and what a variant sets), as
 *  derive keys a collection the tokens lack (modes.cjs `keyed`) and to-markup writes it. */
export function modeKeysOf(axes, contract) {
  const set = new Set((axes || []).map((a) => a.key));
  // (on a part of the base, or one a variant adds: a link's external icon, added with its colour mode)
  for (const e of [...Object.values((contract && contract.anatomy) || {}), ...((contract && contract.variants) || []).flatMap((v) => Object.values(v.add || {}))]) for (const k of Object.keys((e && e.modes) || {})) set.add(k);
  for (const v of (contract && contract.variants) || []) for (const [p, m] of Object.entries(v.set || {})) if (/\.modes$/.test(p)) for (const k of Object.keys(m || {})) set.add(k);
  return [...set];
}

export const keepsName = (name, id) => partName(id) !== name;
/* At a pointer state, an element's variable modes under `keys` as its computed values say them, where they differ from
   what its attributes give (`modes`): a sheet sets a mode there by re-declaring the custom properties the page's rules
   declare under that mode's attribute (`[data-<key>="<value>"]`, to-code pointerModesOf), so the mode is the one whose
   declarations, resolved where the element stands (a probe beside it carrying that attribute), are what the element
   computes; none where it computes what it inherits. `keys` names under each key the modes the design gives it
   anywhere; `expected` the design's own answer for this element at this combination (null where the state takes the
   mode away), tried first, so of modes whose declarations compute alike (two tokens of one colour) the design's is
   read, then the attribute's, the design's others, the page's and none. Runs in the page (passed as source); tested by
   test-from-code.mjs. */
export function stateModes(keys, doc = document, style = getComputedStyle) {
  const by = {}, re = /^\[data-([\w-]+)="([^"]*)"\]$/;
  const visit = (rules) => { for (const r of rules || []) {
    const m = r.selectorText && re.exec(r.selectorText.trim());
    if (m && m[1] in keys) for (let i = 0; i < r.style.length; i++) if (r.style[i].startsWith('--')) ((by[m[1]] ||= {})[m[2]] ||= new Set()).add(r.style[i]);
    if (r.cssRules && r.cssRules.length) visit(r.cssRules);
  } };
  for (const sh of doc.styleSheets) { try { visit(sh.cssRules); } catch { /* another origin's */ } }
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
  return (n, modes, expected = {}) => {
    const out = { ...modes }, up = n.parentElement;
    if (!up) return out;
    for (const [k, vs] of Object.entries(by)) {
      const names = [...new Set(Object.values(vs).flatMap((x) => [...x]))];
      const read = (el) => { const cs = style(el); return names.map((nm) => cs.getPropertyValue(nm).trim()); };
      const probe = (v) => { const p = doc.createElement('span'); if (v != null) p.setAttribute(`data-${k}`, v); p.style.display = 'none'; up.appendChild(p); try { return read(p); } finally { p.remove(); } };
      const cur = read(n);
      // (each answer once, in that order: undefined is none to try, null the mode taken away)
      const tries = [...new Set([...(k in expected ? [expected[k]] : []), modes[k] ?? null, ...(keys[k] || []).filter((v) => v in vs), ...Object.keys(vs), null])];
      const hit = tries.find((v) => (v == null || v in vs) && same(probe(v), cur));
      if (hit === undefined) continue;
      if (hit == null) delete out[k]; else out[k] = hit;
    }
    return out;
  };
}

/* The CSS each field of a placed instance's own styling is read from (from-code's walk, boxStyling), for asking whose
   rule wrote it. */
export const INSTANCE_CSS = {
  background: ['background-color', 'background-image', 'background'], paint: ['background-image', 'background'],
  layout: ['justify-content', 'align-items', 'flex-direction', 'gap', 'row-gap', 'column-gap', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'padding', 'padding-block', 'padding-inline', 'padding-block-start', 'padding-block-end', 'padding-inline-start', 'padding-inline-end'],
  padding: ['padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'padding', 'padding-block', 'padding-inline', 'padding-block-start', 'padding-block-end', 'padding-inline-start', 'padding-inline-end'],
  radius: ['border-top-left-radius', 'border-radius'], full: ['border-top-left-radius', 'border-radius'],
  border: ['border-top-width', 'border-top-color', 'border-top', 'border', 'border-width', 'border-color', 'box-shadow'],
  shadow: ['box-shadow'], shadowAt: ['box-shadow'], shadowAll: ['box-shadow'], ringsUsed: ['box-shadow'], overflow: ['overflow'], opacity: ['opacity'], mixBlend: ['mix-blend-mode'],
  ownOutline: ['outline-color', 'outline-width', 'outline-style', 'outline'],
};
// (an outline that reads the ring knob first, `var(--<prefix>ring, …)`, is to-code's focus ring (ringOf), never a stroke:
// the toolkit's own naming, so read on its own page alone (the self leg); a project's code is judged by its focus state)
export const ringKnobbed = (v) => /var\(\s*--[\w-]*ring\s*,/.test(String(v || ''));
/* Whether an outline is a focus ring: on the self leg, written through the ring knob (`written`, its outline values); on a
   project's code, drawn in a focused render. Tested by test-from-code.mjs. */
export const outlineIsRing = (self, focused, written = []) => (self ? written.some(ringKnobbed) : !!focused);

/* The selectors of a list, each as written and as its compounds in order (`.a > .b:where([x="1 2"]) .c` → .a,
   .b:where([x="1 2"]), .c): split at the top level only, never inside brackets, parentheses or quotes. Self-contained,
   so it runs in the page too (writtenByHolder takes its source). */
export function selectorParts(list) {
  const out = []; let sel = '', cs = [], cur = '', depth = 0, quote = null;
  const word = () => { if (cur.trim()) cs.push(cur.trim()); cur = ''; };
  const done = () => { word(); if (cs.length) out.push({ text: sel.trim(), compounds: cs }); sel = ''; cs = []; };
  for (const ch of list) {
    if (quote) { cur += ch; sel += ch; if (ch === quote) quote = null; continue; }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; sel += ch; continue; }
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth--;
    if (depth === 0 && ch === ',') { done(); continue; }
    sel += ch;
    if (depth === 0 && /[\s>+~]/.test(ch)) { word(); continue; }
    cur += ch;
  }
  done();
  return out;
}

/* In the page: whether a rule's selector list reaches the element through the component read (its root, or an element
   between it and the element, a placed host the instance sits in, matches a compound before the last of a selector the
   element matches): this component's rule on a placed instance, or a host's on its own part, never the instance's own
   (a host's main places the part, its overrides kept through a swap). `instSel`, the instance's own element, where the
   element asked of is one inside it (the control of a host that draws no box, styledAt): the holders stand above it, so
   its host's rule on its control is its own sheet's. Each compound is taken as the nearest element above the last that
   matches it, so a component nested in an instance of itself keeps its own sheet's `.menu > button`. Null where the
   selector cannot say: the instance matches the holder's compound too (`.menu .menu`, a Menu in a Menu), so the rule may
   be its own, whatever classes or attributes the rest names; only one naming what the holder's mapping finds the part by
   (`hook`, that selector's last compound: `.menu__sub`), which a holder is not, is the holder's still. Asked only
   where the sheet the rule stands in is not known by component, or is both's (holderOf). `parts` is selectorParts of the list, worked out beside the page. */
export function writtenByHolder(parts, elSel, rootSel, instSel = elSel, hook = null) {
  const el = document.querySelector(elSel), root = document.querySelector(rootSel);
  if (!el || !root) return false;
  const ok = (q, n) => { try { return n.matches(q); } catch { return false; } };
  // (or an element it sits in, where the rule set a placed component's hook there, read through on this one: hookFrom)
  // (up to the component read's root, no further)
  const up = []; for (let n = el; n; n = n === root ? null : n.parentElement) up.push(n);
  if (!up.includes(root)) up.push(root);
  // (the holders: the root and every element between it and the instance, the instance and what it holds never)
  const inst = instSel === elSel ? 0 : up.findIndex((n) => ok(instSel, n)), from = inst < 0 ? up.length - 1 : inst + 1, holders = up.slice(from);
  const names = (c) => c.match(/[.#][\w-]+|\[[^\]]*\]/g) || [], placed = hook ? names(hook) : [];
  const placing = (c, inner) => names(inner).some((q) => placed.includes(q) && holders.some((h) => ok(c, h) && !ok(q, h)));
  let untold = false;
  const held = (cs, i) => {
    for (let k = cs.length - 2, at = i, inner = cs[cs.length - 1]; k >= 0; k--) {
      const j = up.findIndex((h, x) => x > at && ok(cs[k], h));
      if (j < 0) continue;
      if (j >= from) { if (inst < 0 || !ok(cs[k], up[inst]) || placing(cs[k], inner)) return true; untold = true; }
      at = j; inner = cs[k];
    }
    return false;
  };
  return parts.some((p) => up.some((n, i) => ok(p.text, n) && held(p.compounds, i))) || (untold ? null : false);
}
/* The texts sheetOwner is given for a generated page: each component's sheet as drawn (`drawn`, site.mjs drawnAll), and
   under '' the page's own, all that stands before the first of them (siteFiles: its reset, faces and tokens). */
export function sheetsOf(css, drawn) {
  const sheets = Object.fromEntries(Object.entries(drawn).map(([f, d]) => [f, d.sheet])), first = Math.min(...Object.values(sheets).filter(Boolean).map((t) => css.indexOf(t)));
  return { ...sheets, ...(first > 0 && Number.isFinite(first) && { '': css.slice(0, first) }) };
}
/* Whose sheet a rule stands in, by its place in the one the page serves (`css`): the folder of the component whose own
   text (`sheets`, by folder) holds the line and column its selector starts at, or null where none does, or where the
   text there is not that selector (another sheet's rule). The page's own text, no component's (its reset, its tokens), is
   given as the folder ''. Tested by test-from-code.mjs. */
export function sheetOwner(css, sheets) {
  const starts = [0]; for (let i = css.indexOf('\n'); i >= 0; i = css.indexOf('\n', i + 1)) starts.push(i + 1);
  const spans = Object.entries(sheets).map(([f, t]) => { const i = t ? css.indexOf(t) : -1; return [f, i, i + (t || '').length]; }).filter(([, i]) => i >= 0);
  return ({ selector, at }) => {
    if (!at || starts[at[0]] === undefined) return null;
    const i = starts[at[0]] + at[1], first = (selectorParts(selector)[0] || {}).text;
    if (!first || !css.startsWith(first, i)) return null;
    return (spans.find(([, a, b]) => i >= a && i < b) || [null])[0];
  };
}
/* In the page: whether a rule standing in the sheet of a component placed in itself is the one the outer writes on the
   part (true) or the component's own on any of its instances (false), by what the selector proves; else null. The
   outer's: it names on the instance (where the part read is the instance itself, by the rule's last compound, the ones
   before it naming what holds it) what the holder's mapping finds the part by (`hook`), which an outer one (`outer`,
   their selectors) is not. Its own: it reaches no holder, and all it names on the instance each outer one is too. */
export function nestedRule(parts, elSel, instSel, outer, hook, reaches) {
  const el = document.querySelector(elSel), inst = document.querySelector(instSel), same = outer.map((q) => document.querySelector(q)).filter(Boolean);
  const ok = (q, n) => { try { return n.matches(q); } catch { return false; } };
  const names = (c) => c.match(/[.#][\w-]+|\[[^\]]*\]/g) || [], placed = hook ? names(hook) : [];
  const said = inst && same.length ? parts.filter((p) => ok(p.text, el)).map((p) => {
    const on = names(el === inst ? p.compounds.at(-1) : p.text).filter((q) => ok(q, inst));
    if (on.some((q) => placed.includes(q) && same.some((h) => !ok(q, h)))) return true;
    return !reaches && on.every((q) => same.every((h) => ok(q, h))) ? false : null;
  }) : [];
  return said.length && said.every((x) => x === said[0]) ? said[0] : null;
}
/* Whether the rule a declaration on a placed instance won from (`rule`, authoredRule's) was written by a component that
   holds it: true, false (its own, or no component's), or null where nobody can tell. Where the page's sheets are known by
   component (`owner`, sheetOwner's), the sheet alone says: the instance's own component's (`slug`) is its own, one that
   holds it (`holders`, their folders) is the holder's, the browser's and the page's own text no component's, any other
   untold. Only a component placed in itself, whose sheet is both, is asked what the selector proves (`outer`, the
   selectors of the instances of it that hold this one: nestedRule). Where the sheets are not known, a project's own page,
   the selector's reach says (writtenByHolder). Tested by test-from-code.mjs. */
export async function holderOf(tab, call, rule, at, inst, { slug: own = null, owner = null, hook = null, holders = [], outer = [] } = {}) {
  if (!rule) return false;
  const last = (hook && (selectorParts(hook)[0] || { compounds: [] }).compounds.at(-1)) || null, parts = selectorParts(rule.selector);
  const reach = () => call(tab, writtenByHolder, parts, at, '[data-contract-id="root"]', inst, last);
  if (!owner) return reach();
  const sheet = rule.ua ? '' : owner(rule);
  if (sheet === '') return false;
  if (sheet === null) return null;
  if (sheet !== own) return holders.includes(sheet) ? true : null;
  return holders.includes(own) ? call(tab, nestedRule, parts, at, inst, outer, last, (await reach()) !== false) : false;
}

/* The props a mark says the component it marks is given (to-markup's data-with on a component the library does not
   hold, the walk's `markWith`), read as that instance's `with`, the size it says (data-icon-size, already its Size)
   kept; a variant's own as its set of them. The key it says (data-key, `markKey`) the instance's where nothing else
   keyed it. On a mark that did not become an instance, nothing: the field goes. In
   place. Tested by test-from-code.mjs. */
/* The marks the reading found the project's own icon drawn in place in (to-markup's svg data-own-icon under a glyph box,
   the walk's `ownIcon`), by id, sorted: eval.mjs compares each as one mark, its design's insides never walked. The field
   goes from every layer and variant, so it is no field of the drawing. In place. Tested by test-from-code.mjs. */
export function ownIconsRead(fromCode) {
  const ids = new Set();
  for (const [id, e] of [...Object.entries(fromCode.anatomy || {}), ...(fromCode.variants || []).flatMap((v) => Object.entries(v.add || {}))]) {
    if (!e || !('ownIcon' in e)) continue;
    if (e.ownIcon) ids.add(id);
    delete e.ownIcon;
  }
  for (const v of fromCode.variants || []) for (const k of Object.keys(v.set || {}).filter((x) => x.endsWith('.ownIcon'))) {
    if (v.set[k]) ids.add(k.slice(0, -'.ownIcon'.length));
    delete v.set[k];
  }
  return [...ids].sort();
}
export function markWithRead(fromCode) {
  const all = everyLayer(fromCode), said = {};
  for (const [id, e] of [...Object.entries(fromCode.anatomy || {}), ...(fromCode.variants || []).flatMap((v) => Object.entries(v.add || {}))]) {
    if (!e || !('markWith' in e)) continue;
    if (e.kind === 'instance' && e.markWith) { said[id] ||= e.markWith; e.with = { ...e.markWith, ...(e.with || {}) }; }
    delete e.markWith;
  }
  // (and the key it says, data-key, where nothing else keyed the instance: the project's own icon drawn in place)
  for (const e of [...Object.values(fromCode.anatomy || {}), ...(fromCode.variants || []).flatMap((v) => Object.values(v.add || {}))]) {
    if (!e || !('markKey' in e)) continue;
    if (e.kind === 'instance' && !e.key) e.key = e.markKey;
    delete e.markKey;
  }
  for (const v of fromCode.variants || []) for (const k of Object.keys(v.set || {}).filter((x) => x.endsWith('.markKey'))) {
    const id = k.slice(0, -'.markKey'.length);
    if (typeof v.set[`${id}.component`] === 'string' && !(`${id}.key` in v.set) && v.set[k]) v.set[`${id}.key`] = v.set[k];
    delete v.set[k];
  }
  // (a variant's set of `with` replaces it whole (layers.mjs setValue): the props its mark says there, else the ones
  // said where the part is drawn, under what an earlier step set there (a wrapper's glyph, wrapGlyph))
  for (const v of fromCode.variants || []) {
    const ids = new Set(Object.keys(v.set || {}).filter((k) => k.endsWith('.markWith') || k.endsWith('.with')).map((k) => k.slice(0, k.lastIndexOf('.'))));
    for (const id of ids) {
      const mk = `${id}.markWith`, wk = `${id}.with`, e = ((v.add || {})[id]) || all[id], has = mk in v.set;
      if (e && e.kind === 'instance' && !(`${id}.kind` in v.set) && (has || said[id])) {
        // (a mark saying none there keeps what other channels said on the part, its Size and a wrapper's glyph: the
        // base's with less what its mark said)
        const rest = has && v.set[mk] == null && !(wk in v.set) ? Object.fromEntries(Object.entries((all[id] || {}).with || {}).filter(([k]) => !(k in (said[id] || {})))) : {};
        const w = { ...rest, ...(has ? v.set[mk] || {} : said[id]), ...((v.set[wk] && typeof v.set[wk] === 'object') ? v.set[wk] : {}) };
        if (has || wk in v.set) v.set[wk] = Object.keys(w).length ? w : null;
      }
      delete v.set[mk];
    }
  }
}

/* In the page: whether a colour's winning rule (its selector list's `parts`, selectorParts) is keyed to the mark it
   colours (to-markup's data-icon), its last compound naming the very component the element marks: to-code's rule of
   a swapped drawing's own colour (`::icon=`), that drawing's own wherever it is drawn, never an override this
   component writes on the part. Self-contained: it runs in the page. Tested by test-from-code.mjs. */
/* Whether a placed icon's colour at one render is the code's rule keyed to its mark alone (markOwn, `byMark` { color,
   fill }: that property set by such a rule) and no rule of the component's own (`own`): the swapped drawing's own colour,
   which to-code writes on the mark's rule and an override on the part's, so no override of the instance is read there.
   Tested by test-from-code.mjs. */
export const markOwnOnly = (own, byMark) => !own && !!byMark && (!!byMark.color || !!byMark.fill);
export function markOwn(parts, elSel) {
  const el = document.querySelector(elSel), icon = el && el.getAttribute('data-icon');
  if (!icon) return false;
  const ok = (q) => { try { return el.matches(q); } catch { return false; } };
  return parts.some((p) => ok(p.text) && p.compounds[p.compounds.length - 1].includes(`[data-icon=${JSON.stringify(icon)}]`));
}

/* A glyph read as the instance of a component this library holds (asIcon) keeps no colour that component draws its glyph
   in itself (derive's glyphColour, the colour to-code writes on it): that is the component's own, no override, as an
   instance's styling equal to its component's root is (ownStyling). A library's Slot, placed in a banner's and a top
   nav's slots: its magenta placeholder fill, drawn by Slot itself, read back as the instance's background. At each
   variant's props too. `e` the reading's instance at `id`, `variants` the reading's; `mains` resolves a component. */
/* The props a read instance is placed with, as markWithRead will say them: its `with`, over what its mark says
   (`markWith`, to-markup's data-with on a component the library does not hold, still unread where the icon's colour is
   decided); in a variant's set, its own `with` over its mark's, else the base's. Read only, nothing moved. Tested by
   test-from-code.mjs. */
export function placedWith(id, e, s = null) {
  const base = e && (e.markWith || e.with) ? { ...(e.markWith || {}), ...(e.with || {}) } : undefined;
  if (!s) return base;
  const mk = `${id}.markWith`, wk = `${id}.with`;
  if (!(mk in s) && !(wk in s)) return base;
  const w = { ...((mk in s && s[mk]) || {}), ...((wk in s && s[wk]) || {}) };
  return Object.keys(w).length ? w : undefined;
}
/* Whether two variants' `when`s are the same combination: the same props at the same values, in any order. The one
   test a reading's variant is matched to the design's by (dropOwnGlyph, and from-code's design-zero-token and
   one-paragraph-spacing). */
export const sameWhen = (a, b) => { const k = (w) => JSON.stringify(Object.entries(w || {}).sort(([x], [y]) => byCodePoint(x, y))); return k(a) === k(b); };
/* Whether an instance prop swaps the design's layer at `id`: one of the design's own (its `swaps`), else, inside an
   instance the design places, one of that component's own (`mainOf`, the contract of the nearest placing instance the
   library holds): the part it swaps, by its path there, or the one layer under that part's parent that is the component
   the design gives the prop there, told by its key alone (the instance's `withKeys`; none recorded, nothing said), as a
   swapped-in icon is walked under its own name (an icon button's content/arrowRight for its content/icon, given Icon
   (16) arrow-right). Tested by test-from-code.mjs. */
export function propSwapped(design, id, mainOf = () => null) {
  const swaps = (c, at) => Object.values(c.props || {}).some((p) => p && p.type === 'instance' && (p.swaps || []).includes(at));
  if (swaps(design, id)) return true;
  const el = (c, k) => (c.anatomy || {})[k] || (c.variants || []).map((v) => (v.add || {})[k]).find(Boolean);
  const up = (x) => (x && x.parent && x.parent !== 'root' ? x.parent : null), low = (x) => String(x).toLowerCase();
  const fe = el(design, id), segs = id.split('/');
  // (every placement of the instance there, the base's and each variant's, as added or with its withKeys set: the
  // variant placing the mark decides, never the first found; which colour then holds is designAt's, per combination)
  const placements = (at) => {
    const vs = design.variants || [], first = el(design, at);
    const hs = [(design.anatomy || {})[at], ...vs.map((v) => (v.add || {})[at])].filter(Boolean);
    for (const v of vs) if (first && `${at}.withKeys` in (v.set || {})) hs.push({ ...first, withKeys: setValue(v.set[`${at}.withKeys`]) });
    return hs;
  };
  for (let i = segs.length - 1; i > 0; i--) {
    const hs = placements(segs.slice(0, i).join('/')), h0 = hs[0], m = h0 && h0.kind === 'instance' && mainOf(h0.component, h0.key);
    if (!m) continue;
    const rel = segs.slice(i).join('/'), relUp = rel.includes('/') ? rel.slice(0, rel.lastIndexOf('/')) : null;
    if (swaps(m, rel)) return true;
    // (the one such layer there: two of that key under one parent, neither is said to be it)
    const all = { ...Object.assign({}, ...(design.variants || []).map((v) => v.add || {})), ...(design.anatomy || {}) };
    if (!fe || fe.kind !== 'instance' || !fe.key || Object.values(all).filter((x) => x && x.parent === fe.parent && x.key === fe.key).length !== 1) return false;
    return hs.some((h) => Object.values(m.props || {}).some((p) => {
      if (!p || p.type !== 'instance') return false;
      const k = Object.keys(h.withKeys || {}).find((x) => low(bareProp(x)) === low(p.figma));
      return k != null && h.withKeys[k] === fe.key && (p.swaps || []).some((t) => { const x = el(m, t); return !!x && up(x) === relUp; });
    }));
  }
  return false;
}
export function dropOwnGlyph(id, e, variants, mains, design = null, when = null) {
  if (!e || e.kind !== 'instance' || !e.component) return;
  const { ownGlyphOf } = req('./derive.cjs');
  // what the component placed draws its glyph in, under the props it is given (`with`, replaced whole by a variant as
  // applyTo does, null for none): its main's own, else, for an icon the library holds no contract for, the colour the
  // contracts placing it record (derive's ownGlyphOf)
  // (a mark that states no props draws the icon at its set's own defaults, a fact of the code: held to the colour there,
  // mains.glyphDefault, never to the props the design places it with; a design placing it elsewhere is then a row)
  // (but one an instance prop swaps (`design`, the design's contract, where propSwapped finds a prop swapping its layer
  // `id`) states none by to-markup's rule, its props the caller's, and to-code colours it at the design's own placement
  // in each combination (ownGlyphOf at that layer's `with` there): the design's own glyph there, component and key, is
  // held to that colour, as written; a caller's other glyph is not. The design's `with` at a reading's combination (the
  // base's, or `when` for a mark a code variant adds; a variant's own `when` for its set) is what the design's variants
  // of exactly those props say, every one, in the order expand applies them (layers, then combination entries; the
  // last that sets or adds it wins), else the base's where no design variant says one; where the design's variants say
  // one but none of those props (a layer only variants add, read in the base), none: no colour is guessed, the row stays)
  const designAt = (at) => {
    const vs = design.variants || [], base = (design.anatomy || {})[id];
    const same = at ? vs.filter((v) => sameWhen(v.when, at)) : [];
    const states = (v) => `${id}.with` in (v.set || {}) || !!(v.add || {})[id];
    let layer = base || vs.map((v) => (v.add || {})[id]).find(Boolean), said = false, w;
    if (!layer) return null;
    layer = { component: layer.component, key: layer.key, with: layer.with };
    for (const v of [...same.filter((x) => !x.combination), ...same.filter((x) => x.combination)]) {
      const add = (v.add || {})[id], s = v.set || {};
      if (add) { layer = { component: add.component, key: add.key, with: add.with }; said = true; w = add.with; }
      for (const f of ['component', 'key', 'with']) if (`${id}.${f}` in s) layer[f] = setValue(s[`${id}.${f}`]);
      if (`${id}.with` in s) { said = true; w = layer.with; }
    }
    const out = { component: layer.component, key: layer.key };
    // (a combination where the design sets a colour inside the mark itself (its glyph, `<id>/….background`) is the
    // design's own override there, compared as one: no colour of the icon's own is held to it, report 2be94cd8)
    if (same.some((v) => Object.keys(v.set || {}).some((k) => k.startsWith(`${id}/`) && k.endsWith('.background')))) out.overridden = true;
    if (said) out.with = w;
    else if (base && (!at || !vs.some(states))) out.with = base.with;
    return out;
  };
  const own = (component, key, w, at) => {
    let props = w;
    const d = !w && design ? designAt(at) : null;
    if (d && component === d.component && key === d.key) { if (d.overridden || !('with' in d)) return undefined; props = d.with; }
    const g = props ? ownGlyphOf(mains, component, key, props) : mains && mains(component, key) ? ownGlyphOf(mains, component, key, undefined) : mains && typeof mains.glyphDefault === 'function' ? mains.glyphDefault(component, key) : null;
    return g ? g.token : undefined;
  };
  // (its props as its mark says them too, read before markWithRead moves them: placedWith)
  if (e.background != null && e.background === own(e.component, e.key, placedWith(id, e), when)) delete e.background;
  for (const v of variants || []) {
    const s = v.set || {}, b = s[`${id}.background`];
    if (b == null) continue;
    // against the component this variant places there (a swap), with the props it gives it
    const at = (f) => (`${id}.${f}` in s ? s[`${id}.${f}`] : e[f]);
    if (b !== own(at('component'), at('key'), placedWith(id, e, s), v.when || {})) continue;
    // back to the component's own: none where the base says none, else said as null, so it does not keep the base's
    if (e.background == null) delete s[`${id}.background`]; else s[`${id}.background`] = null;
  }
}

/* The mapped layers (`elements`, by contract id) that are another component's insides: none of the contract's (its base
   or what any variant adds), under one of its instances, and a layer of that instance's component (`ownerOf`, by its
   component name, its contract or null) at the same path below it. The contract draws the instance, not its insides,
   which its own audit compares; the store keeps their paths (a button's Spinner > Spinner), so a mapping can name them,
   and read they were a part the design never draws, a row at every combination. A new elements object is returned
   without them, each added to its `skipped` (`{ path, up }`, after those it held); `elements` is left as it was. One the
   instance's component does not hold (a stale or misspelled path) stays, and is listed `unowned`, to be read and said.
   Tested by test-from-code.mjs. */
export function instanceInsides(elements, contract, ownerOf = () => null) {
  const addedIn = (c, id) => (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
  const at = (c, id) => (c.anatomy || {})[id] || addedIn(c, id);
  const out = Object.fromEntries(Object.entries(elements || {}));
  const skipped = [...((elements || {}).skipped || [])], unowned = [];
  for (const id of Object.keys(out)) {
    if (at(contract, id)) continue;
    const parts = id.split('/');
    for (let i = parts.length - 1; i > 0; i--) {
      const up = parts.slice(0, i).join('/'), e = at(contract, up);
      if (!e || e.kind !== 'instance') continue;
      const owner = e.component ? ownerOf(e.component) : null;
      if (owner && at(owner, parts.slice(i).join('/'))) { skipped.push({ path: id, up }); delete out[id]; } else unowned.push({ id, up });
      break;
    }
  }
  Object.defineProperty(out, 'skipped', { value: skipped });
  return { elements: out, skipped, unowned };
}

/* The design enum's value a code boolean draws by the mapping's own table (`axes`, by Figma prop name): the one option
   of one enum that sets that boolean true and nothing else (a button's State Loading as { args: { loading: true } }, a
   multiselect's State Focus as { defaultOpen: true }), as [design key, value]; null where no option, or more than one,
   says so. The table is the person's; nothing is matched by name here. One owner for booleansAsEnumValues and
   designDraws. Tested by test-from-code.mjs. */
export function axisOptionOf(design, axes, code) {
  const squash = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
  // (an option's word as the design's value: its figmaValues where it keeps them, else the same letters)
  const valueOf = (dp, o) => ((dp.figmaValues || []).indexOf(o) >= 0 ? dp.values[dp.figmaValues.indexOf(o)] : dp.values.find((v) => squash(v) === squash(o)));
  const hits = Object.entries(design || {}).filter(([, dp]) => dp.type === 'enum').flatMap(([dk, dp]) => Object.entries((axes || {})[dp.figma || dk] || {}).filter(([, x]) => {
    if (!x || typeof x !== 'object' || x.pseudo) return false;
    const a = x.args || x, ks = Object.keys(a).filter((k) => k !== 'on');
    return ks.length === 1 && ks[0] === code && a[code] === true;
  }).map(([o]) => [dk, valueOf(dp, o)]).filter((h) => h[1] !== undefined));
  return hits.length === 1 ? hits[0] : null;
}

/* Whether the design draws a combination of the code's props (`list`, [prop, value] pairs off the defaults): each prop
   moves a design prop (`comboOf`, designCombo's words), or is a boolean the mapping sets as one option of a design enum
   (axisOptionOf: a button's loading as State Loading); two that move one design prop to different values (loading while
   focused) are no combination it draws, nor is one the design marks invalid. A combination of five props or more is read
   only where this holds (combinationsToRead); before the mapping's options were asked, every one that set a loading
   button's boolean was left to the layers, and read back wrong (report c937c452). Tested by test-from-code.mjs. */
export function designDraws(design, props, defaults, list, comboOf, axes) {
  // (each prop alone: one the design's words move, else a boolean set true that the mapping makes one enum's option)
  const opts = new Map();
  for (const [k, v] of list) {
    if (Object.keys(comboOf({ [props[k].code]: v })).length) continue;
    const opt = props[k].type === 'boolean' && v === true ? axisOptionOf(design.props, axes, props[k].code) : null;
    if (!opt) return false;
    opts.set(k, opt);
  }
  const moved = comboOf(Object.fromEntries(list.filter(([k]) => !opts.has(k)).map(([k, v]) => [props[k].code, v])));
  for (const [dk, dv] of opts.values()) { if (dk in moved) return false; moved[dk] = dv; }
  if (Object.keys(moved).length < list.length) return false;
  const c = { ...variantDefaults(design), ...comboOf(defaults), ...moved };
  return !(design.invalid || []).some((w) => Object.entries(w).every(([k, v]) => String(c[k]) === String(v)));
}

/* A code boolean that is a value of one of the design's enums: the enum takes the value, and the boolean goes; a
   combination the design cannot draw (loading while hovered) goes with it. The value is found by name (a button's
   Loading, which the design draws as State=Loading), else by the mapping's own table (`axes`, by Figma prop name): the
   one option that draws by setting that boolean true and nothing else (a multiselect's State Focus as { defaultOpen:
   true }, the field open), so the state the design draws is read at that state, never as a prop only the code has.
   Only where the code's enum of that prop lacks the value and the boolean shows no layer of its own. Each enum taken
   said through `add`. Changes `reading` in place. Tested by test-from-code.mjs. */
export function booleansAsEnumValues(reading, design, axes = null, add = () => {}) {
  const squash = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
  const enums = Object.entries(design || {}).filter(([, fp]) => fp.type === 'enum');
  for (const [bk, bp] of Object.entries(reading.props)) {
    if (bp.type !== 'boolean' || (design || {})[bk]) continue;
    let hits = enums.filter(([, fp]) => fp.values.some((v) => squash(v) === squash(bp.figma || bk))).map(([dk, dp]) => [dk, dp, dp.values.find((v) => squash(v) === squash(bp.figma || bk))]);
    if (!hits.length && axes) { const m = axisOptionOf(design, axes, bp.code); hits = m ? [[m[0], design[m[0]], m[1]]] : []; }
    if (hits.length !== 1) continue;
    const [[dk, dp, value]] = hits;
    const ck = Object.keys(reading.props).find((k) => reading.props[k].type === 'enum' && (k === dk || squash(reading.props[k].figma || k) === squash(dp.figma || dk)));
    if (!ck || reading.props[ck].values.includes(value) || (bp.shows || []).length) continue;
    const cp = reading.props[ck];
    cp.values = dp.values.filter((v) => cp.values.includes(v) || v === value).concat(cp.values.filter((v) => !dp.values.includes(v) && v !== value));
    delete reading.props[bk];
    add(`props.${ck}.values`);
    reading.variants = reading.variants.flatMap((v) => {
      if (!(bk in v.when)) return [v];
      const { [bk]: on, ...rest } = v.when;
      if (on !== true && on !== 'true') return Object.keys(rest).length ? [{ ...v, when: rest }] : [];
      if (ck in rest && String(rest[ck]) !== String(cp.default)) return [];
      return [{ ...v, when: { ...rest, [ck]: value } }];
    });
  }
  return reading;
}

/* A code prop the mapping joins to a design prop of another name (checked to Selected, chevron to Show chevron, a
   self leg's styleOption to Style): it takes the design's key and name, and its values the design's, in the prop and every
   variant's \`when\`; the join is the person's, not a guess. `joins` is the map's props (design key to arg, `{ arg, values }`,
   or for an enum whose values are the same words on both sides the arg alone). Each prop joined is said through `add`, a
   value the design has no option for through `notes`. Changes `reading` in place. Tested by test-from-code.mjs. */
export function joinedPropKeys(reading, design, joins = {}, { notes = [], add = () => {} } = {}) {
  for (const [fk, fp] of Object.entries(design)) {
    // (a join the rule found with the design's values as they are is said by its arg alone, external.mjs effectiveProps:
    // an enum's values the same words on both sides; read as those values only where each is spelled exactly as one of
    // the code prop's, else left as before)
    const j0 = (joins || {})[fk], j = typeof j0 === 'string' && fp.type === 'enum' ? { arg: j0, values: Object.fromEntries(fp.values.map((v) => [v, v])) } : j0;
    if (fp.role === 'interaction' || !j || typeof j !== 'object' || !j.arg || reading.props[fk]) continue;
    const ck = Object.keys(reading.props).filter((k) => reading.props[k].code === j.arg && !(k in design));
    if (ck.length !== 1) continue;
    const [k] = ck, cp = reading.props[k];
    if (cp.type !== fp.type || (fp.type !== 'boolean' && fp.type !== 'enum')) continue;
    if (typeof j0 === 'string' && !fp.values.every((v) => (cp.values || []).some((w) => String(w) === String(v)))) continue;
    // the code's value each design value draws, turned round: a code value two design values share is no join
    const back = {};
    // the design's default the join leaves unsaid draws at the code's own default (an avatar's Icon, graphic unset)
    const named = Object.values(j.values || {}).map((x) => String(x === undefined ? cp.default : x));
    const pairs = { ...(fp.default != null && !(String(fp.default) in (j.values || {})) && !named.includes(String(cp.default)) ? { [String(fp.default)]: undefined } : {}), ...(j.values || {}) };
    for (const [dv, cv] of Object.entries(pairs)) { const key = String(cv === undefined ? cp.default : cv); if (key in back) { back[key] = null; } else back[key] = fp.type === 'boolean' ? dv === 'true' : dv; }
    // a boolean's other value is the other one: a join naming one side names both
    if (fp.type === 'boolean') for (const [cv, dv] of Object.entries({ ...back })) if (typeof dv === 'boolean' && !(String(cv !== 'true') in back)) back[String(cv !== 'true')] = !dv;
    const to = (v) => (String(v) in back && back[String(v)] !== null ? back[String(v)] : undefined);
    if (fp.type === 'boolean' && (to(true) === undefined || to(false) === undefined)) continue;
    // an enum's code values the join names no design value for (an avatar's eight graphics, where the design draws
    // its gold cup) are the code's alone: Figma has no option for them, so they and their variants are not drawn
    if (fp.type === 'enum' && (to(cp.default) === undefined || !cp.values.some((v) => to(v) !== undefined && v !== cp.default))) continue;
    const np = { ...cp, figma: fp.figma };
    const lost = fp.type === 'enum' ? cp.values.filter((v) => to(v) === undefined) : [];
    if (lost.length) { notes.push(`${k}: ${lost.join(', ')} ${lost.length > 1 ? 'are' : 'is'} the code's alone (the design's ${fp.figma} has no one option of its own for ${lost.length > 1 ? 'them' : 'it'}); not drawn`); reading.variants = reading.variants.filter((v) => !(k in v.when) || to(v.when[k]) !== undefined); }
    if (fp.type === 'enum') { np.values = fp.values.filter((v) => cp.values.some((w) => to(w) === v)); np.default = to(cp.default); }
    else if (to(cp.default) !== undefined) np.default = to(cp.default);
    reading.props = Object.fromEntries(Object.entries(reading.props).map(([x, q]) => (x === k ? [fk, np] : [x, q])));
    // (a borrowing once per prop joined, however many variants its rename moves)
    add(`props.${fk}`);
    for (const v of reading.variants) if (k in v.when) { const w = to(v.when[k]); v.when = Object.fromEntries(Object.entries(v.when).map(([x, y]) => (x === k ? [fk, w === undefined ? y : w] : [x, y]))); }
  }
  return reading;
}

/* An enum the mapping joins to a design enum (`joins`, design key to its arg, or `{ arg, values }` where the code spells
   a value otherwise: external.mjs effectiveProps) under the design's name and values: each code value the design value
   joined to it, in the prop and every variant's `when`, a code value no design value is joined to kept as the code's.
   The round trip pairs props by their design names and values by their words, so a library that says lg for Large
   compared as a prop the design lacks. A prop already named, or the pointer state, is left. Changes `reading` in place.
   Tested by test-from-code.mjs. */
export function joinedValues(reading, design, joins = {}) {
  for (const [dk, j] of Object.entries(joins || {})) {
    const q = design[dk], arg = typeof j === 'string' ? j : j && j.arg;
    if (!q || q.type !== 'enum' || q.role === 'interaction' || !arg) continue;
    const [ck, p] = Object.entries(reading.props).find(([, x]) => x.type === 'enum' && x.code === arg && !x.figma && x.role !== 'interaction') || [];
    if (!p) continue;
    const back = {};
    for (const v of q.values) { const cv = typeof j === 'string' || !j.values || !(v in j.values) ? v : j.values[v]; if (cv !== undefined && !(String(cv) in back)) back[String(cv)] = v; }
    const to = (x) => back[String(x)] ?? x;
    p.values = p.values.map(to); p.default = to(p.default); p.figma = q.figma || dk;
    for (const v of reading.variants || []) if (v.when && ck in v.when) v.when[ck] = to(v.when[ck]);
  }
  return reading;
}

/* What a compared library's reading says of its joins: `joins` (design key to arg, or `{ arg, values, skip }`), `unmatched`
   (each design axis no code prop was joined to, by its Figma name: listed, never guessed), `skipped` ({ design key:
   [values] }: only the person's skips, each with its why, which eval.mjs leaves uncounted and says), `unoffered` (the
   design values the code was not driven to, `{ design key: [{ value, cause }] }`, each a difference eval.mjs counts), the
   story and how it was found, and whether the entry was derived. A value's cause says why it was not driven, so an axis
   held reads apart from one the code lacks: `axis-unjoined` (no code prop does the axis's job), `ambiguous` (two code
   props could, or two options could say the value), `axis-held` (joined, but held at one value: a text-like `{ code }`,
   or a default no option says), `no-option` (no option of the joined prop says it), `state-not-forced` (a state the
   reading did not force). `entry` is the mapping as read (external.mjs entryOf). Tested by test-from-code.mjs. */
export function joinsOf(design, joins = {}, reading = { props: {} }, entry = {}) {
  const unmatched = [], skipped = {}, unoffered = {}, word = (v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
  const forced = new Set(Object.values(reading.props || {}).filter((x) => x.role === 'interaction').flatMap((x) => x.values.map(word)));
  for (const [k, p] of Object.entries(design.props || {})) {
    if (p.type !== 'enum' && p.type !== 'boolean') continue;
    const j = joins[k], off = (p.type === 'boolean' ? [true, false] : p.values).filter((v) => v !== p.default);
    const none = !j || (typeof j === 'object' && (j.missing || j.ambiguous));
    if (none) unmatched.push(p.figma || k);
    const hand = ((entry.props || {})[k] || {}).skip || [];
    // each value left undriven, with why (effectiveProps says which of a joined enum's values no option said, and why)
    const left = p.role === 'interaction' ? off.filter((v) => !forced.has(word(v))).map((v) => [v, 'state-not-forced'])
      : none ? off.map((v) => [v, j && j.ambiguous ? 'ambiguous' : 'axis-unjoined'])
      : typeof j === 'object' && !j.arg && !j.pseudo ? off.map((v) => [v, 'axis-held'])
      : ((typeof j === 'object' && j.skip) || []).map((v) => [v, hand.includes(v) ? null : (j.unsaid || {})[v]]);
    const unsaid = left.filter(([v, cause]) => !hand.includes(v) && !cause);
    if (unsaid.length) throw new Error(`joinsOf: ${p.figma || k}'s ${unsaid.map(([v]) => v).join(', ')} skipped with no cause: neither the person's skip nor the join's`);
    if (left.some(([v]) => hand.includes(v))) skipped[k] = left.filter(([v]) => hand.includes(v)).map(([v]) => v);
    if (left.some(([v]) => !hand.includes(v))) unoffered[k] = left.filter(([v]) => !hand.includes(v)).map(([value, cause]) => ({ value, cause }));
  }
  return { joins, unmatched, skipped, unoffered, story: { id: entry.story, found: entry.found }, ...(entry.derived && { derived: true }) };
}

/* An enum's design name from the code's mapping (tools/parity/REFERENCE.md, The mapping format: `axes`, keyed by the
   design's prop name; to-markup's toParity writes it): the one axis whose options move that prop's arg alone, a
   pointer state's pseudo-class beside it; a prop already named, or one two axes move, keeps its own. Tested by
   test-from-code.mjs. */
export function axisNames(props, axes) {
  const opts = (t) => (t && typeof t === 'object' ? Object.values(t) : []);
  // (an axis that moves nothing, a one-value enum's, is that prop's where its options are the prop's values, said alike)
  const word = (v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
  const stillAxis = (t, p) => opts(t).every((o) => !Object.keys(o).length) && JSON.stringify(Object.keys(t).map(word).sort()) === JSON.stringify(p.values.map(word).sort());
  for (const p of Object.values(props)) {
    if (p.type !== 'enum' || p.figma || !p.code) continue;
    const hits = Object.entries(axes || {}).filter(([, t]) => opts(t).length && opts(t).every((o) => o && typeof o === 'object' && Object.keys(o).every((k) => k === p.code || k === 'pseudo'))
      && (opts(t).some((o) => p.code in o) || stillAxis(t, p)) && opts(t).every((o) => !(p.code in o) || p.values.map(String).includes(String(o[p.code]))));
    if (hits.length === 1) p.figma = hits[0][0];
  }
  return props;
}

/* A path's winding rule from the fill-rule its sheet writes (`rule`, upper case, '' where none is written): that one; none
   written, SVG's initial nonzero (SVG 2 fill-rule, Initial: nonzero, https://www.w3.org/TR/SVG2/painting.html#FillRuleProperty),
   but on the toolkit's own page (`self`) Figma's NONE, which css.mjs writes as no fill-rule. Tested by test-from-code.mjs. */
export const windingOf = (rule, self) => (['NONZERO', 'EVENODD'].includes(rule) ? rule : self ? 'NONE' : 'NONZERO');

/* The length a part placed out of the flow is written at, where its sheet sizes it as a share of its parent (to-code
   writes a scale constraint so: `block-size: 35.625%` of a 1rem icon is 5.7): that share of the parent's length as the
   reading holds it (`room`), to the reading's two decimals, which is CSS's used value before layout rounds it (CSS 2.1
   §10.1, §10.2, §10.5: a percentage of an absolutely placed box resolves against its containing block's padding box).
   Chrome lays out in 1/64 px (LayoutUnit), so 5.7 renders 5.6875 and reads 5.69. Taken only where the engine confirms
   that is the whole difference: the parent positioned (its containing block), no border in its layout, and the box it
   rendered (`box`, read to two decimals) within 1/64 px of the share, plus the half hundredth that reading rounds to; a
   min or max size, or a padding the reading's length leaves out, moves the box further and the box stands. Else null. Tested by
   test-from-code.mjs. */
/* Whether a box's insets stretch it between its parent's edges: only one placed absolute (CSS 2.2 §10.3.7, §10.6.4);
   a fixed one's containing block is the viewport, never its parent (CSS 2.2 §10.1). Tested by test-from-code.mjs. */
export const insetsStretch = (position) => /^absolute$/.test(String(position || '').trim());

export function shareOf(written, room, { positioned = false, border = false, box = null } = {}) {
  const m = /^\s*((?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)%\s*$/.exec(String(written ?? ''));
  if (!m || !positioned || border || typeof room !== 'number' || !Number.isFinite(room) || typeof box !== 'number') return null;
  // (the box is laid out in 1/64 px against a containing block laid out so too: off the share by up to 1/64 px of its
  // own and the share's part of the block's 1/64 px, plus the half hundredth the reading rounds the box to)
  const p = +m[1] / 100, share = p * room;
  return Math.abs(share - box) <= (1 + p) / 64 + 0.005 ? +share.toFixed(2) : null;
}

/* The length a box placed out of the flow takes between both its insets on an axis, its own size there auto: its
   containing block's (the positioned parent's padding box) less both (CSS 2.2 §10.3.7, §10.6.4), from what the sheet
   writes: the parent's length (`room`) and each inset, all numbers. Only where the parent draws no border in its layout (the
   padding box is then its length) and the box renders at it (`box`, within the 1/64 px a layout rounds each of the three to, plus the
   half hundredth a reading rounds the box to: a margin or a padding the sum leaves out shows there); else null, never the
   box alone. Read for a part turned a quarter, whose own length derive keeps on an axis it stretches. Tested by
   test-from-code.mjs. */
/* A turned part's far edges as derive writes them (derive.cjs place: the parent's size less its point less its own width
   or height), from those of the box Figma measures, its wrapper's (to-code.mjs turnedBox): on the parent's axes its
   width is its own height, so each far edge moves back by the difference. Where either own size is no number, the
   far edges are not known so and are left out, never kept as the wrapper's. Tested by test-from-code.mjs. */
export function turnedBack(at, width, height) {
  const out = { ...at }, d = width - height, known = typeof width === 'number' && typeof height === 'number';
  for (const [k, s] of [['end', -1], ['bottom', 1]]) if (k in out) { if (known && typeof out[k] === 'number') out[k] = +(out[k] + s * d).toFixed(6); else delete out[k]; }
  return out;
}

/* Whether a contract hugs its layer `id` on `axis` at some combination: in its anatomy, as a variant adds it or as a
   variant sets it (`<id>.<axis>`, as drawnAtZero reads a set), so a hug only one variant states is not read as a number.
   Tested by test-from-code.mjs. */
export function designHugsOn(c, id, axis) {
  return !!c && [((c.anatomy || {})[id] || {})[axis], ...(c.variants || []).flatMap((v) => [(v.set || {})[`${id}.${axis}`], ((v.add || {})[id] || {})[axis]])].some((x) => x === 'hug');
}

/* The length of a parent that writes none on an axis (`authored`: its logical and physical size as written, each auto,
   empty or a content keyword: autoSized), so hugs what it holds: the box it renders at (`box`), as Figma measures a frame
   that hugs. For the room a part stretched between its insets takes (stretchedLength, which still holds the part to its own
   box); one written as anything else, a share or a calc, says none. A notification's accent line in a root that hugs: the
   design states its 48 and 68, the reading said none (2026-12-18). Tested by test-from-code.mjs. */
export const huggedRoom = (authored, box) => authored.every(autoSized) && typeof box === 'number' ? box : null;

/* The length a part stretched on an axis takes there where it sits unplaced inside a placed component (unplacedIn): derive
   keeps no constraints there, and so drops no length (derive.cjs place), stating the one the instance renders it at. Read so:
   the length the sheet writes (`written`, px), else the share of its parent it writes (`share`), else the box it renders at
   (auto between two insets is their length, CSS 2.2 §10.3.7, §10.6.4); 'hug' only where the sheet writes no size (`auto`)
   and the design's part hugs there (`hugs`), as derive keeps Figma's word for it. A skeleton's fill stretched over an
   instance that fills a button: the design states its 124, the reading said none (2026-12-18). Tested by test-from-code.mjs. */
export const unplacedLength = (written, share, box, { auto = false, hugs = false } = {}) => auto && hugs ? 'hug' : written ?? share ?? (typeof box === 'number' ? box : null);

export function stretchedLength(room, near, far, { positioned = false, border = false, box = null } = {}) {
  if (!positioned || border || ![room, near, far, box].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const length = room - near - far;
  return length >= 0 && Math.abs(length - box) <= 3 / 64 + 0.005 ? +length.toPrecision(12) : null;
}

/* A padding the code writes (to-code's `padding: 0`, or a token that holds 0), which the computed style cannot tell from
   one left unset: its four sides of 0 where any side is written (`authored`, each side's value as written, or null) and
   none was read already. Its tokens are then read as the code wrote them. Tested by test-from-code.mjs. */
export function paddingSaid(read, authored) {
  if (read) return null;
  return Object.values(authored || {}).some((v) => v != null && String(v).trim() !== '') ? { top: 0, end: 0, bottom: 0, start: 0 } : null;
}

/* paddingSaid of an element's sides as the page writes them: `sideOf(longhand)` the side's written value (external.mjs
   authoredSide, which reads a side a shorthand writes with a var(), `padding: var(--x) 0 0 0`, whose longhands Chrome
   lists empty). Tested by test-from-code.mjs, in Chrome. */
export async function paddingWritten(read, rtl, sideOf) {
  if (read) return null;
  const sides = {};
  for (const [k, p] of Object.entries(paddingCss(rtl))) sides[k] = await sideOf(p);
  return paddingSaid(read, sides);
}

/* The token a square box's corners are written with: `tokOf(longhand)` asks each corner (border-top-left-radius and the
   rest) for the token its var names; the one token all four name, else null (one written raw, or two tokens, is no one
   token for the box). Tested by test-from-code.mjs. */
export async function squareCorner(tokOf) {
  const ts = [];
  for (const c of ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius']) ts.push(await tokOf(c));
  return typeof ts[0] === 'string' && ts.every((t) => t === ts[0]) ? ts[0] : null;
}

/* An opacity as read (`n`, 0 to 1) named by the token the code wrote it with: `tokOf(pct, at)` asks the box at `at` for
   the token holding that percentage (a Figma opacity token holds 50 for 0.5), each of `ats` in turn (an instance's own
   box, then the box in its parent's flow, as placedBoxOf compounds them); the first token a box names, else `n` as read.
   Tested by test-from-code.mjs. */
export async function opacityRead(n, tokOf, ats) {
  const pct = +(n * 100).toFixed(3);
  for (const at of [...new Set(ats)]) { const t = await tokOf(pct, at); if (typeof t === 'string') return t; }
  return n;
}

/* A box's padding as the reading settles it, on `layout` in place: a 0 padding the code writes said as four sides of 0
   (paddingWritten, each side as written, `sideOf(longhand)`), then each side's token (`tokOf(value, longhand)`, the
   reader's tok). Tested by test-from-code.mjs, in Chrome, with the reader's own authoredSide. */
export async function paddingRead(layout, rtl, sideOf, tokOf) {
  if (!layout.padding) { const said = await paddingWritten(layout.padding, rtl, sideOf); if (said) layout.padding = said; }
  if (layout.padding) for (const k of Object.keys(layout.padding)) layout.padding[k] = await tokOf(layout.padding[k], paddingCss(rtl)[k]);
  return layout;
}

/* A box's padding, whether a layout lays it out (`layout.padding`) or it is the box's own with none (`padding`, as the walk
   reads a box no flex or grid lays out): a box that pads what it holds sizes round it either way, so every reader of the
   padding, or of a box sized by it, reads both; none, null. Tested by test-from-code.mjs. */
export const boxPadding = (e) => (e && ((e.layout && e.layout.padding) || e.padding)) || null;

/* The padding of a box no layout lays out (css.mjs: a frame with no auto layout, derive's element-level `padding`), from
   the four sides as read (`read`, paddingOf's): each side that is not 0 or that the code writes (`sideOf(longhand)`,
   authoredSide), by its token (`tokOf(value, longhand)`), as the design says only the sides it binds; none, null. Tested by
   test-from-code.mjs, in Chrome. */
export async function ownPaddingRead(read, rtl, sideOf, tokOf) {
  const out = {};
  for (const [k, p] of Object.entries(paddingCss(rtl))) {
    const v = (read || {})[k];
    if (v == null) continue;
    const written = await sideOf(p);
    if (v === 0 && (written == null || String(written).trim() === '')) continue;
    out[k] = await tokOf(v, p);
  }
  return Object.keys(out).length ? out : null;
}

/* Each placed component's key from what the code places (`others`: the code's name for it, the module's folder, to the
   name the reading gives the instance), as that module says it draws it (`figmaOf`, codeFigma); none where it says no
   key. Tested by test-from-code.mjs. */
export function codeKeys(others, figmaOf) {
  const out = {};
  for (const [code, fig] of Object.entries(others || {})) { const f = figmaOf && figmaOf(code); if (f && f.key) out[fig] = fig in out && out[fig] !== f.key ? null : f.key; }
  return Object.fromEntries(Object.entries(out).filter(([, k]) => k));
}

/* The component's name as the code declares it, its module's label (codeFigma), or the folder where it declares none.
   A declared name is identity the code states, as Code Connect's, not a measurement: `declared`, never assisted. */
export function codeName(folder, figmaOf) {
  const said = figmaOf && (figmaOf(folder) || {}).component;
  return said ? { component: said, declared: true } : { component: folder, declared: false };
}

/* Each placed instance's key: the one its placed module declares (`fromCode`, codeKeys), else the library contract's
   (`fromLibrary`), taken from the design and tagged placed-key in `A`. True where any key was declared. */
export function keyInstances(anatomy, fromCode, fromLibrary, A) {
  let declared = false;
  for (const [hid, h] of Object.entries(anatomy)) {
    if (h.kind !== 'instance' || h.key) continue;
    if (fromCode[h.component]) { h.key = fromCode[h.component]; declared = true; }
    else if (fromLibrary[h.component]) { h.key = fromLibrary[h.component]; A.add('placed-key', `anatomy.${hid}.key`); }
  }
  return declared;
}

/* What labelGlyphs asks of the placed components (its `swapsAt`, `fixedPart`, `nameOf` and `keyed`): the boxes a placed
   instance's prop swaps a component in, as its own component's contract says them (`mainOf`), '' the instance itself, null
   where the prop is no swap of it; whether the part at `rel` inside it is one that contract draws and no prop of it
   swaps (a fixed part of the slot's own name, beside the slot hidden); a part's name in Figma (`names`, figmaNamesOf); and a copied key tagged placed-key in `A` where
   it is the library contract's (`fromLibrary`) and no placed module's own (`fromCode`), as keyInstances tags the part's:
   a copy is as assisted as what it copies. Tested by test-from-code.mjs. */
export const swapReading = (mainOf, names, fromCode, fromLibrary, A) => ({
  swapsAt: (e, f) => {
    const m = e && mainOf(e.component, e.key), p = m && Object.values(m.props || {}).find((x) => x.type === 'instance' && x.figma === bareProp(f));
    return p ? (p.swaps || []).map((sp) => (sp.includes('/') ? sp.slice(0, sp.lastIndexOf('/')) : '')) : null;
  },
  fixedPart: (e, rel) => {
    const m = mainOf(e.component, e.key);
    return !!m && [m.anatomy, ...(m.variants || []).map((v) => v.add)].some((els) => els && Object.hasOwn(els, rel)) && !Object.values(m.props || {}).some((p) => (p.swaps || []).includes(rel));
  },
  nameOf: (e) => (e.key && Object.hasOwn(names, e.component) ? names[e.component] : e.component),
  keyed: (id, f, key) => { if (!Object.values(fromCode).includes(key) && Object.values(fromLibrary).includes(key)) A.add('placed-key', `anatomy.${id}.withKeys.${f}`); },
});

/* Whether a layer the expanded design `f` leaves out sits inside an instance it places and lists nothing inside: its
   component draws it (one whose insides the design lists, kept whole, leaves out a layer it hides). */
export const placedOver = (f, id) => { for (let i = id.lastIndexOf('/'); i > 0; i = id.lastIndexOf('/', i - 1)) { const at = id.slice(0, i), up = f[at]; if (up) return up.kind === 'instance' && !Object.keys(f).some((k) => k.startsWith(at + '/')); } return false; };
/* What a generated module says it draws (to-markup's `export const figma = {…}`): the design component's name, read from
   the code's text, or null where it says nothing. Its line is split at a newline only: a name holding U+2028 or U+2029,
   which JSON.stringify leaves as they are, ends no line of the source. Tested by test-from-code.mjs. */
export function codeFigma(js) {
  const m = /(?:^|\n)export const figma = (\{[^\n]*\});\r?(?=\n|$)/.exec(String(js || ''));
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}

/* The key a reading's icon instance takes: the design's own, from the instance it places at that layer (or, for another
   glyph of the set, any instance of that name the design places). An instance named without its key resolves by name,
   so an icon that shares a component's name (a library's Checkbox glyph inside the Checkbox set) would become that
   component, and a component that places itself recurses without end when drawn again. */
export function designKeyOf(design, fe, name) {
  if (fe && fe.component === name) return fe.key || null;
  const all = [design.anatomy || {}, ...(design.variants || []).map((v) => v.add || {})].flatMap((a) => Object.values(a));
  // (a variant's swap, `<id>.component` with its `<id>.key` beside it, places one too)
  const swaps = swapsOf(design).filter((x) => x.component === name).map((x) => x.key);
  const keys = [...new Set([...all.filter((x) => x.kind === 'instance' && x.component === name && x.key).map((x) => x.key), ...swaps.filter(Boolean)])];
  return keys.length === 1 ? keys[0] : null;
}

/* Whether the design sets the colour of the placed icon at `id`: on the instance itself, or on a layer inside it, in its
   anatomy, a variant's set or a variant's added layers. A layer inside a component the library holds no contract for
   (`mainOf` finds none: an icon set's, a library's Epic) is that component's own drawing, never an override the design
   makes here: eval.mjs leaves those insides to code (inForeign), so its colour sets nothing, but for its lone glyph straight
   under it, whose colour roundTrip compares as the instance's (to-figma glyph). Where the library holds the
   component, the snapshot keeps only what differs from it inside, so a colour there is the design's. */
// (a glyph's own words, as to-figma's glyph() moves its colour up only when it says nothing else: layers.mjs glyphOnly)
/* A placed instance a variant swaps for a component the library does not hold (a status icon set of its own at the error
   state): to-markup marks that component where the variant holds, and the reading reads the mark as a graphic naming its
   asset. Read back as the swap it is: that variant's component (the design's spelling, its key), the graphic's own fields
   gone. Its colour stays as read, compared with the design's, never dropped. In place. */
export function swappedMark(fromCode, design) {
  for (const v of fromCode.variants || []) {
    const s = v.set || {};
    for (const k of Object.keys(s)) {
      if (!k.endsWith('.asset') || typeof s[k] !== 'string') continue;
      const id = k.slice(0, -'.asset'.length), base = (fromCode.anatomy || {})[id];
      if (s[`${id}.kind`] !== 'graphic' || !base || base.kind !== 'instance') continue;
      // (the same icon the base reads there, drawn whole where a variant detaches the component that draws it open, a
      // read-only field's chevron: the instance still, its colour as read)
      if (base.component && base.component === s[k]) {
        delete s[k]; delete s[`${id}.kind`];
        for (const f of ['component', 'key', 'with']) if (s[`${id}.${f}`] === null) delete s[`${id}.${f}`];
        continue;
      }
      const dv = (design.variants || []).find((w) => { const n = (swapIn(w, id) || {}).component; return typeof n === 'string' && (n === s[k] || n.split('/').pop() === s[k]); });
      if (!dv) continue;
      delete s[k]; delete s[`${id}.kind`];
      s[`${id}.component`] = dv.set[`${id}.component`];
      s[`${id}.key`] = dv.set[`${id}.key`] ?? null;
    }
  }
  return fromCode;
}
export function designSetsColour(design, id, mainOf = () => null) {
  const all = Object.assign({}, ...[...(design.variants || [])].reverse().map((v) => v.add || {}), design.anatomy || {});
  const foreign = (el) => (all[el] || {}).kind === 'instance' && !mainOf(all[el].component, all[el].key);
  const loneGlyph = (at, k) => { const inside = Object.keys(all).filter((x) => x.startsWith(`${at}/`)); return inside.length === 1 && inside[0] === k && glyphOnly(all[k]); };
  // (k is id or under it; it counts unless an instance from id down to its parent is a foreign one)
  const counts = (k) => {
    if (k !== id && !k.startsWith(`${id}/`)) return false;
    const segs = k.split('/'), from = id.split('/').length;
    for (let i = from; i < segs.length; i++) {
      const at = segs.slice(0, i).join('/');
      // (but a foreign icon's lone glyph straight under it: roundTrip compares its colour as the instance's, to-figma glyph)
      if (foreign(at) && !(i === segs.length - 1 && loneGlyph(at, k))) return false;
    }
    return true;
  };
  return Object.entries(design.anatomy || {}).some(([k, x]) => counts(k) && x.background != null)
    || (design.variants || []).some((v) => Object.keys(v.set || {}).some((k) => /\.background$/.test(k) && counts(k.split('.')[0])) || Object.entries(v.add || {}).some(([k, x]) => counts(k) && x.background != null));
}

/* Whether the design at one combination (`here`, its anatomy expanded there) leaves placed icon `id` its own colour: an
   instance of a component the library holds no contract for, listed there, for which designSetsColour finds no colour at
   that combination alone. A reading that finds the code sets no colour on it there either reads none there (from-code's
   walk), as it reads none for one the design never colours. Tested by test-from-code.mjs. */
export function unstatedHere(here, id, mainOf = () => null) {
  const e = here && here[id];
  // (one whose own colour the library knows, an icon its contracts record the glyph colour of, is no colour left unstated:
  // the colour read there is held to it, ownGlyphOf)
  return !!e && e.kind === 'instance' && !mainOf(e.component, e.key) && !glyphKnown(e, mainOf) && !designSetsColour({ anatomy: here, variants: [] }, id, mainOf);
}
/* The colour around a placed icon code sets none on, which the design leaves the icon's own: dropped from the reading, in
   the base and each variant, except where the icon there (each variant's own component, key and props, as dropOwnGlyph
   reads them) is one whose glyph colour the library knows (glyphKnown): there it is kept and held to that colour. Decided
   at each, never the base's answer taken for a variant's. Tested by test-from-code.mjs. */
export function dropAround(id, e, variants, mainOf) {
  if (!glyphKnown({ ...e, with: placedWith(id, e) }, mainOf)) delete e.background;
  for (const v of variants || []) {
    const s = v.set;
    if (!s || !(`${id}.background` in s)) continue;
    const at = (f) => (`${id}.${f}` in s ? s[`${id}.${f}`] : e[f]);
    if (!glyphKnown({ kind: 'instance', component: at('component'), key: at('key'), with: placedWith(id, e, s) }, mainOf)) delete s[`${id}.background`];
  }
}
/* Whether a placed instance is one the library holds no contract for whose glyph colour its placing contracts record (an
   icon of its own icon page, derive's glyphs, read through mains.glyphOf): a colour read on it is held to that one, never
   taken for the colour around it. Tested by test-from-code.mjs. */
export const glyphKnown = (e, mainOf) => !!e && e.kind === 'instance' && !!e.component && typeof mainOf === 'function' && typeof mainOf.glyphOf === 'function'
  && !mainOf(e.component, e.key) && !!mainOf.glyphOf(e.component, e.key, e.with);
/* Whether the walk keeps the colour around a placed icon at one combination as its colour: where the code sets one on it
   (`own`), where there is no design to hold it to (`here` null), or where the design states one there; never where the
   code's rule keyed to the mark alone sets it (`byMark`, markOwnOnly): the swapped drawing's own colour, no override. */
export const iconHere = (own, here, id, mainOf = () => null, byMark = null) => !markOwnOnly(own, byMark) && (!!own || !here || !unstatedHere(here, id, mainOf));

/* Whether a read element may keep room about its glyph (to-code markRoom: its minimum over its content box, no minimum
   of its own): a mark, or another library's instance drawn open (data-component), which a swap's fallback styles as the
   mark it stands for (layers.mjs openForeign's `fallback`). Tested by test-from-code.mjs. */
export const keepsRoom = (e, mark) => mark.has(e.id) || typeof e.foreign === 'string';

/* Another library's instance the markup drew open (layers.mjs openForeign; to-markup's data-component, data-key and
   data-with, the walk's `foreign`, `foreignKey` and `foreignWith`), read back as the instance it is: its kind, its
   component, its key and the props it is given,
   on each element a render read and in each variant's set of them. In place; the ids given back. Tested by
   test-from-code.mjs. */
export function foreignAsInstance(fromCode) {
  const ids = new Set();
  const one = (id, e) => {
    if (!e || typeof e.foreign !== 'string') return;
    ids.add(id); e.kind = 'instance'; e.component = e.foreign; delete e.foreign;
    if (typeof e.foreignKey === 'string') e.key = e.foreignKey;
    if (e.foreignWith && Object.keys(e.foreignWith).length) e.with = e.foreignWith;
    delete e.foreignKey; delete e.foreignWith;
  };
  // (a variant that reads the held one again, no data-component there, says no data-key or data-with as the frame did: its
  // key and props are the held one's as read there (expand of the reading as read, before any is turned, where the frame's
  // are its foreignKey and foreignWith, never its key and with), never null, so an earlier variant's props hold there)
  const heldAgain = new Map();
  for (const [i, v] of (fromCode.variants || []).entries()) {
    for (const k of Object.keys(v.set || {})) {
      const m = /^(.+)\.(foreignKey|foreignWith)$/.exec(k);
      if (!m || typeof v.set[`${m[1]}.foreign`] === 'string' || heldAgain.has(`${i} ${m[1]}`)) continue;
      const e = expand(fromCode, v.when || {})[m[1]];
      if (e && typeof e.foreign !== 'string') heldAgain.set(`${i} ${m[1]}`, { key: e.key ?? null, with: e.with && Object.keys(e.with).length ? e.with : null });
    }
  }
  for (const a of [fromCode.anatomy || {}, ...(fromCode.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) one(id, e);
  for (const [i, v] of (fromCode.variants || []).entries()) {
    if (!v.set) continue;
    for (const k of Object.keys(v.set)) {
      const m = /^(.+)\.(foreign|foreignKey|foreignWith)$/.exec(k);
      if (!m) continue;
      const x = v.set[k]; delete v.set[k];
      // (a component that is no name (false, null: a variant that reads the held one again) says nothing of its own:
      // dropped, the reading's own component kept; a key's null is no key there, said)
      if ((m[2] === 'foreign' && typeof x !== 'string') || (m[2] === 'foreignKey' && typeof x !== 'string' && x !== null)) continue;
      ids.add(m[1]);
      // (one a variant opened over a held one, layers.mjs openForeign: that variant's frame is the instance again)
      if (m[2] === 'foreign' && v.set[`${m[1]}.kind`] === 'container') delete v.set[`${m[1]}.kind`];
      const again = heldAgain.get(`${i} ${m[1]}`);
      if (again && m[2] !== 'foreign') { const f = m[2] === 'foreignKey' ? 'key' : 'with'; if (!(`${m[1]}.${f}` in v.set)) v.set[`${m[1]}.${f}`] = again[f]; continue; }
      if (m[2] === 'foreign') v.set[`${m[1]}.component`] = x;
      else if (m[2] === 'foreignKey') v.set[`${m[1]}.key`] = x;
      else v.set[`${m[1]}.with`] = x && typeof x === 'object' && Object.keys(x).length ? x : null;
    }
  }
  // (and there its kind is the base's: the opener's container gone, a narrower variant's `instance` says nothing the
  // layers under it leave, and a sheet would unset the held one's own styling there for it; kept where another layer
  // there still makes it something else, a frame the code draws without the instance)
  for (const [i, v] of (fromCode.variants || []).entries()) for (const id of Object.keys(v.set || {}).filter((k) => k.endsWith('.kind')).map((k) => k.slice(0, -5))) {
    if (!heldAgain.has(`${i} ${id}`) || v.set[`${id}.kind`] !== 'instance') continue;
    // (a base that is no instance, or any layer that can hold with it, in whatever order, its own included, setting or
    // adding it as another kind or as none, an add that says no kind leaving it none: kept)
    const meets = (w) => Object.entries(w || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x);
    const other = (k) => k !== undefined && k !== 'instance';
    if (((fromCode.anatomy || {})[id] || {}).kind === 'instance' && !fromCode.variants.some((u, j) => meets(u.when) && ((j !== i && other((u.set || {})[`${id}.kind`])) || (id in (u.add || {}) && u.add[id].kind !== 'instance')))) delete v.set[`${id}.kind`];
  }
  return ids;
}

/* The key a variant's swap of a read glyph says: the design's (designKeyOf), else null where the base instance has one
   (expand keeps a field no variant sets, so the swapped glyph would carry the base icon's key), else none (undefined). */
export const swapKeyOf = (design, baseKey, name) => designKeyOf(design, null, name) || (baseKey ? null : undefined);

/* A flex box's padding below 0, as css.mjs says it (`inset`: CSS has none), from `padding` as read (null where all 0), its
   `direction` and its children in the flow's margins as rendered (`margins`, in order, each { top, end, bottom, start } in
   px, the start by the child's direction): a side read at 0 takes the margin below 0 that the first child renders at
   the start along the flow, the last at the end, or that every child renders alike across it; only in the shape
   to-code writes it (insetOf), so a child's own margin is never taken for it: along, the end on the last alone (every
   other child's 0) and the start on the first, the others' alike (0, or a gap's pull back). `from` names, per side
   taken, the child it was read on (its token is there: INSET_PROPS). A child sized below its own padding gives the
   excess back on its far margin (css.mjs, figma-fact:fixed-size-clamped-to-padding; each margin's `size`, its authored
   width and height in px or null, and `pad`, its own padding on each axis in px, null where it is not written in
   numbers alone, where css.mjs gives nothing back): that excess is its own, taken off the margin, and what is left the
   box's. Null where no side is taken. Tested by test-from-code.mjs. */
export const INSET_PROPS = { top: ['margin-block-start', 'margin-top'], bottom: ['margin-block-end', 'margin-bottom'], start: ['margin-inline-start', 'margin-left', 'margin-right'], end: ['margin-inline-end', 'margin-right', 'margin-left'] };
export function insetPadding(padding, direction, margins) {
  if (!margins.length) return null;
  // (the far end on each axis, where css.mjs writes a size below its padding back: the inline end, the block end)
  const over = (m, ax) => (m.size && m.pad && typeof m.size[ax] === 'number' && typeof m.pad[ax] === 'number' && m.pad[ax] - m.size[ax] > 1e-6 ? m.pad[ax] - m.size[ax] : 0);
  const back = (v, o) => (o ? +(v + o).toFixed(6) : v);
  margins = margins.map((m) => m && { ...m, end: back(m.end, over(m, 'width')), bottom: back(m.bottom, over(m, 'height')) });
  const last = margins.length - 1, along = direction === 'column' ? { top: 0, bottom: last } : { start: 0, end: last };
  let out = null; const from = {};
  for (const k of ['top', 'end', 'bottom', 'start']) {
    if (((padding || {})[k] || 0) !== 0) continue;
    const i = along[k], v = i != null ? margins[i] && margins[i][k] : margins.every((m) => m && m[k] === margins[0][k]) ? margins[0][k] : null;
    if (!(v < 0)) continue;
    // (the rest along: none at the end, alike at the start)
    const rest = margins.filter((m, j) => j !== i);
    if (i != null && !rest.every((m) => m && (i === 0 ? m[k] === rest[0][k] : m[k] === 0))) continue;
    out = { top: 0, end: 0, bottom: 0, start: 0, ...(out || padding || {}), [k]: v };
    from[k] = i ?? 0;
  }
  return out && { padding: out, from };
}
/* A box's padding as the contract's sides, from its computed style: start and end by its direction (right to left, the
   start is the right edge), as the design's start is the reading edge; `px` reads a length. Self-contained: run in the
   page (from-code's walk). With paddingCss, the property each side's token is read from. Tested by test-from-code.mjs. */
export function paddingOf(s, px) {
  const rtl = s.direction === 'rtl';
  return { top: px(s.paddingTop), end: px(rtl ? s.paddingLeft : s.paddingRight), bottom: px(s.paddingBottom), start: px(rtl ? s.paddingRight : s.paddingLeft) };
}
/* A flex box's direction and gaps from its computed style: the gap along the flow (a row's the column gap, a column's
   the row gap; the gap shorthand computes as both, row first) and, wrapped, the one between its lines, the contract's
   crossGap; normal is 0. Self-contained: run in the page (from-code's walk). Tested by test-from-code.mjs. */
export function flowOf(s, px) {
  const col = /column/.test(s.flexDirection), g = (v) => (v === 'normal' ? 0 : px(v));
  return { direction: col ? 'column' : 'row', gap: g(col ? s.rowGap : s.columnGap), ...(/^wrap/.test(s.flexWrap) && { crossGap: g(col ? s.columnGap : s.rowGap) }) };
}
export const paddingCss = (rtl) => ({ top: 'padding-top', end: rtl ? 'padding-left' : 'padding-right', bottom: 'padding-bottom', start: rtl ? 'padding-right' : 'padding-left' });

/* The effect style a whole box-shadow is: the one the code names, where it draws the layers read (their offsets, blur,
   spread and insetness) in colours its layers' variables take in some mode (the style's record holds one mode's only:
   `coloursOf(layer)`, every colour a style layer can take, its own where it binds none), else the first whose layers
   draw the same, colour and all. A named style drawn in a colour none of its modes give (a custom property of the
   code's own over it) is matched by value, so the difference shows. `layers`: the shadow read, as cssShadows gives it;
   `key`: shadowKey. Tested by test-from-code.mjs. */
export function wholeShadowStyle(layers, named, effects, key, coloursOf = (l) => [l.color]) {
  // (a style's layers in box-shadow's order, top first, as `layers` are read: values.mjs shadowOrder)
  const of = (fx) => shadowOrder((fx.layers || []).filter((l) => /SHADOW/.test(l.type))).map((l) => ({ inset: l.type === 'INNER_SHADOW', x: l.x, y: l.y, blur: l.blur, spread: l.spread, color: l.color, ...(l.bound && { bound: l.bound }) }));
  if (named) {
    const own = of(named);
    const fits = own.length && own.length === layers.length && own.every((l, i) => coloursOf(l).some((c) => key([{ ...l, color: c }]) === key([layers[i]])));
    if (fits) return named;
  }
  return effects.find((fx) => key(of(fx)) === key(layers));
}

/* Whether any of a field's properties is this component's own to write, asked in turn (`asks`: each answers whether it is,
   given where to say what it cannot tell). What one cannot tell is said (`say`) only where no later one settles the field:
   settled, it is read, and nothing about it is unknown. Tested by test-from-code.mjs. */
export async function anyWrites(asks, say) {
  const untold = [];
  for (const ask of asks) if (await ask((why) => untold.push(why))) return true;
  untold.forEach(say);
  return false;
}
/* Whether a placed instance's field is this component's own drawing: a rule of this component's, or of a host
   placed in it, reaching the instance (`byHolder`, holderOf over the winning rule, its `selector`), or an
   opacity written inline on it (`inline`, the winning declaration's value where no rule's selector won), which no placed component's own sheet writes. */
export function instanceWrites(field, selector, byHolder, inline = null) {
  return !!(selector && byHolder) || (field === 'opacity' && !selector && inline != null);
}

// (`here`: the part as the design draws it at the combination read, where it draws it there: a variant that takes its
// rectangle away leaves a shape of no kind, as derive reads a vector; `fa`, the design's part, still says whether to ask)
// (`drawn`: the code itself said the part is a drawing, drawnShape, which names a rectangle by its structure: then only
// a pathless vector is the design's, the rectangle's name dropped where the design draws a vector with no path, a
// rectangle and a pathless vector being one box to CSS; and the rectangle named a line where the design draws Figma's
// LINE, which CSS draws as the same hairline box; and the line drawnShape named the rectangle where the design draws
// one (Figma keeps it 0.0001, read as 0), or no shape where it draws a pathless vector: that `.shape` the round trip's complement, eval.mjs COMPLEMENT, its
// witness in test-eval.mjs; the kind and `full` this changes on a project's code stay guesses. The drawing's name is
// taken only from `here`: where the design draws the part nowhere at the combination read (one it marks invalid, which
// the page still renders as each prop alone, a multiselect's open without its focus), it names nothing, and the code's
// own name holds, never one borrowed from another combination)
export function asShape(x, fa, hasChildren, here = null, drawn = false) {
  if (drawn) {
    if (x.kind === 'graphic' && (x.shape === 'rectangle' || x.shape === 'line') && here && here.kind === 'graphic') { if (here.shape === 'line' || here.shape === 'rectangle') x.shape = here.shape; else if (!here.shape && !here.paths) delete x.shape; }
    return x;
  }
  if (fa && here) fa = here;
  if (x.kind !== 'container' || !fa || fa.kind !== 'graphic' || hasChildren) return x;
  if (fa.shape === 'ellipse') { if (x.full) { x.kind = 'graphic'; x.shape = 'ellipse'; delete x.radius; delete x.full; delete x.layout; } }
  else if (!fa.icon && !x.layout) { x.kind = 'graphic'; if (fa.shape) x.shape = fa.shape; delete x.layout; }
  return x;
}

/* A part the code draws as a drawing rather than a frame, by its own markup: an element hidden from assistive technology
   (`unspoken`, aria-hidden="true", as to-markup writes a graphic) that holds no part and lays nothing out is a graphic;
   with all four corners 50% of its box or more (`ellipse`, cornersOf: CSS's ellipse, css.mjs's border-radius: 50%), an
   ellipse. Else, by its structure, a rectangle: no child element, no flex layout and nothing clipped (overflow
   visible) is a RECTANGLE, as html-to-figma reads any element (@builder.io/html-to-figma 0.0.3, dist/lib/html-to-figma
   index.js: every styled element a RECTANGLE; helpers/frames.js: one holding others a FRAME, clipsContent where overflow
   is not visible; a vector only from an svg), Figma's RectangleNode holding no children where a FrameNode clips and lays
   out (Plugin API, RectangleNode and FrameNode); a box clipped to a path (`clipBox`, read as paths: pathsOfBox) is a
   vector, never a rectangle. One 0 tall with a length (`along`: pinned to both sides counts) and a stroke across its height
   (`strokedAcross`: its top or bottom side drawn, neither end, a colour that paints) is a LINE: Figma keeps a rectangle 0.0001 tall at least, a LINE 0 (figma-fact:rectangle-never-zero),
   and css.mjs strokeChannel draws such a layer as the line's one edge. One 0 wide stays a rectangle: Figma keeps a LINE
   0 wide at 0.0001 too, a vertical one being drawn long by 0 and turned 90 degrees (read 16 by 0), so asShape takes the
   design's line there. A filled bar or a spacer with no such stroke stays a rectangle too. A length however long is a rounded box's, so a pill stays a graphic with its radius. Only
   on the toolkit's own page (`self`), whose markup says which parts are drawings: a project's empty aria-hidden spacer
   or caret is its own convention, read there as the design draws it (asShape, design-kind). The code's word, so no
   assist; returns whether it read the part as a drawing. Tested by test-from-code.mjs. */
const strokedAcross = (b) => {
  // (a see-through colour draws nothing, a clear ring's included; a stroke on either end too is a box's sides, a
  // border-trick shape's; a stroke all round in the layout makes the box its two widths tall, a rectangle, where one
  // across or outside its edge, or off the layout, draws the hairline)
  if (!b || b.color == null || seeThrough(b.color)) return false;
  if (Array.isArray(b.width)) return !!(b.width[0] || b.width[2]) && !b.width[1] && !b.width[3];
  return b.width !== 0 && (b.align === 'center' || b.align === 'outside' || !b.inLayout);
};
// (a length: a number, fill, or no width where it is pinned to both sides, which sizes it: the sizing pass leaves none)
const along = (x) => x.width === 'fill' || x.width > 0 || (x.width == null && !!x.constraints && x.constraints.horizontal === 'stretch');
export function drawnShape(x, { self = false, unspoken = false, ellipse = false } = {}, hasChildren = false) {
  if (!self || x.kind !== 'container' || !unspoken || hasChildren || x.layout) return false;
  x.kind = 'graphic';
  if (ellipse) { x.shape = 'ellipse'; delete x.radius; delete x.full; }
  else if (x.overflow !== 'hidden' && !x.clipBox) x.shape = x.height === 0 && along(x) && strokedAcross(x.border) ? 'line' : 'rectangle';
  return true;
}

/* A part the design lists nowhere at the combination read, inside a placed instance it lists nothing inside there (it
   draws its component as is: a radio's icon at focus and checked), as that component draws it at the instance's props:
   the part as the design draws it there, for asShape (a dot's box, a container in its checked variant, is no rectangle
   for having no child the mapping reads). The outermost such instance; null where none is, or one lists a layer inside.
   `A` is the design's anatomy at the combination (expand). Tested by test-from-code.mjs. */
/* Each `with` a contract gives its layer `k`: in its anatomy, as a variant sets it and as a variant adds it. Tested by
   test-from-code.mjs. */
export function withsOf(c, k) { return [((c.anatomy || {})[k] || {}).with, ...(c.variants || []).flatMap((v) => [(v.set || {})[`${k}.with`], ((v.add || {})[k] || {}).with])]; }

/* A glyph the code draws in `id` (`e`, its reading, and each variant's `${id}.asset`), read as the wrapper the design
   places there, the library holding no contract for it, whose own prop names the glyph (a <icon>: Warning): the first
   of its swap props (`keys`, swapKeysOf) whose values among the design's `withs` (withsOf) cover every glyph drawn, in
   any case, gives `e.with` and each variant's `${id}.with` at that prop in the design's spelling, the variant's asset
   taken away. Returns whether it did; else nothing changes. Tested by test-from-code.mjs. */
export function wrapGlyph(id, e, variants, keys, withs) {
  const drawn = [e.asset, ...variants.map((v) => (v.set || {})[`${id}.asset`]).filter((g) => typeof g === 'string')];
  for (const wk of keys) {
    // (a glyph the markup names by its component, "Icon/warning", by its last name, as the design spells a swap)
    const low = (g) => String(g).split('/').pop().toLowerCase();
    // (a whole name first, so Icon/warning and Status/warning stay apart; a last name only where none is whole)
    const vals = withs.filter((w) => w && typeof w === 'object' && typeof w[wk] === 'string').map((w) => w[wk]);
    const spellOf = (g) => vals.find((x) => x.toLowerCase() === String(g).toLowerCase()) ?? vals.find((x) => low(x) === low(g));
    if (!drawn.every((g) => spellOf(g) !== undefined)) continue;
    e.with = { [wk]: spellOf(e.asset) };
    for (const v of variants) if (v.set && typeof v.set[`${id}.asset`] === 'string') { v.set[`${id}.with`] = { [wk]: spellOf(v.set[`${id}.asset`]) }; delete v.set[`${id}.asset`]; }
    return true;
  }
  return false;
}

export function placedHere(A, id, mainOf) {
  if (!A || !mainOf || A[id]) return null;
  const { placedAs } = req('./derive.cjs'), segs = id.split('/');
  for (let i = 1; i < segs.length; i++) {
    const h = segs.slice(0, i).join('/'), e = A[h], m = e && e.kind === 'instance' && mainOf(e.component, e.key);
    if (!m) continue;
    if (Object.keys(A).some((k) => k.startsWith(`${h}/`))) return null;
    return placedAs(A, h, m, mainOf).M[segs.slice(i).join('/')] || null;
  }
  return null;
}

// a token whose value paints nothing (rgba(…, 0), rgb(… / 0), #rrggbb00, transparent): the browser reads no fill there
// (`seeThrough` the colour itself, passed into the page as source; tested by test-from-code.mjs)
export function seeThrough(v) { v = String(v ?? ''); return /rgba?\((?:[^,)]*,){3}\s*0(\.0+)?%?\s*\)$|\/\s*0(\.0+)?%?\s*\)$|^\s*transparent\s*$/i.test(v) || /^#[0-9a-f]{6}00$/i.test(v) || /^#[0-9a-f]{3}0$/i.test(v); }
const seeThroughIn = (value, t) => seeThrough(value(t));

/* Whether a name is a token: by its path, or, at the top of its collection (no group, so no slash: a radius named None),
   by having a value, as a word (mixed, hug) has none. `value` a token's value by its name (the name itself, or
   undefined, where it is none). One test for every reader here. */
const isToken = (t, value) => typeof t === 'string' && ((t.includes('/') && !isColourFunction(t)) || ![undefined, t].includes(value(t)));

/* Whether a placed component draws a picture of its own at an instance's props (`w`, Figma's names) whatever its props
   the instance leaves unsaid: an image fill on its root or a part there, or inside a component it places (`mainOf`),
   at its props as given and at every value of each prop not given (derive's atProps). The reading's `image` on such an
   instance (the markup holds an img) is that component's drawing, which no design reading states, so it is left out as
   ownStyling leaves a field equal to the root's; where the component draws none, or a prop it is not given chooses
   whether it does (an avatar's Content=Photo), the picture is the placement's: to-figma picks the image variant by it.
   Tested by test-from-code.mjs. */
export function ownImage(m, w, mainOf = () => null) {
  if (!m) return false;
  const low = (x) => String(x).toLowerCase(), given = new Set(Object.keys(w || {}).map(low));
  const draws = (c, at, seen) => Object.values(atProps(c, at)).some((e) => !!e && (/"IMAGE:/.test(JSON.stringify(e.background ?? null))
    || (e.kind === 'instance' && !seen.has(e.component) && (() => { const n = mainOf(e.component, e.key); return !!n && draws(n, e.with || {}, new Set([...seen, e.component])); })())));
  const unsaid = Object.entries(m.props || {}).filter(([k, q]) => ['enum', 'boolean'].includes(q.type) && !given.has(low(q.figma || k)));
  const ats = [w || {}, ...unsaid.flatMap(([k, q]) => (q.type === 'boolean' ? [true, false] : q.figmaValues || q.values || []).map((v) => ({ ...(w || {}), [q.figma || k]: v })))];
  return ats.every((at) => draws(m, at, new Set([m.component])));
}

/* The whole combinations a component's mapping names, where it names no axes: { name: entry }, each the loader's entry
   (its `args`, and `pseudo` for a state sibling, which the reader sets aside), from the
   project loader's expanded variants (parity/project.mjs expand), so both spellings it reads, the list
   `[{ figma, props }]` and the object `{ name: args }`, come out alike; null where the mapping names axes or none. A
   listed variant's args are its own props: the mapping's `sample` (the story's content, a label's words) that the
   loader lays under each is no choice of combination, and an instance passes its own. Tested by test-from-code.mjs. */
export const combosFor = (t) => {
  if (!(t && t.mapping && !t.mapping.axes && t.mapping.variants && t.variants instanceof Map)) return null;
  const sample = t.mapping.sample || {}, { variants } = t.mapping;
  const own = (e) => (e.index === undefined ? e.args : Object.fromEntries(Object.entries(e.args || {}).filter(([k]) => !(k in sample) || k in (variants[e.index].props || {}))));
  return Object.fromEntries([...t.variants].map(([n, e]) => [n, { ...e, args: own(e) }]));
};

/* Whether a part read from code and the design's same part are one kind to the design's zero tokens (zeroTokens): the
   same kind, or a slot and a container, both boxes with a layout and corners (a slot the code draws as a plain box keeps
   its kind as its one row, never a padding and a corner more). Tested by test-from-code.mjs. */
const BOXES = new Set(['container', 'slot']);
export const zeroKin = (a, b) => a === b || (BOXES.has(a) && BOXES.has(b));

/* Whether a variant layer (`when`) holds only combinations the design draws none of: each one its axes reach is one of
   the design's invalid ones (`design.invalid`), which the round trip leaves out (eval roundTrip). The design has no
   value there for a reader to take; no more than 4096 combinations are walked (stackLikeDesign's bound), past that
   false. Tested by test-from-code.mjs. */
export function undrawnLayer(when, design) {
  const invalid = (design && design.invalid) || [];
  if (!invalid.length) return false;
  // (over the axes an invalid entry names, the only ones that decide it)
  const named = new Set(invalid.flatMap((w) => Object.keys(w)));
  const axes = Object.entries(design.props || {}).filter(([k, q]) => named.has(k) && !(k in (when || {})) && (q.type === 'enum' || q.type === 'boolean')).map(([k, q]) => [k, q.type === 'enum' ? q.values || [] : [true, false]]);
  if (axes.reduce((n, [, vs]) => n * vs.length, 1) > 4096) return false;
  let combos = [{ ...when }];
  for (const [k, vs] of axes) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  return combos.length > 0 && combos.every((c) => invalid.some((w) => Object.entries(w).every(([k, v]) => String(c[k]) === String(v))));
}

export function zeroTokens(e, fe, value, { fill = false } = {}) {
  const token = (t) => isToken(t, value);
  const val = (t) => (token(t) ? value(t) : t);
  const unbound = (v) => v == null || typeof v === 'number';
  const zeroish = (t) => { const v = val(t); return v === 0 || v === '0'; };
  const at = (o, path) => path.reduce((x, k) => (x == null ? x : x[k]), o);
  const put = (o, path, v) => { let x = o; for (const k of path.slice(0, -1)) x = x[k] = x[k] || {}; x[path.at(-1)] = v; };
  // (a radius on a part whose corners draw nothing, derive's cornerless, is left as the code says none: normalForm drops it
  // on both sides)
  const { cornerless } = req('./derive.cjs');
  for (const path of [...(cornerless(e) ? [] : [['radius']]), ['layout', 'gap'], ['layout', 'crossGap'], ...['top', 'end', 'bottom', 'start'].map((k) => ['layout', 'padding', k])]) {
    const want = at(fe, path), have = at(e, path);
    if (path[0] === 'layout' && !e.layout) continue;
    // a 0 the design leaves unbound, where the code says none: 0 on that side (a slot's padding), as the code renders it
    if (want === 0 && have == null) {
      if (path[1] === 'padding' && !e.layout.padding) e.layout.padding = { top: 0, end: 0, bottom: 0, start: 0 };
      put(e, path, 0); continue;
    }
    if (!token(want) || !unbound(have)) continue;
    // a padding the code leaves unset is 0 on every side: each side said, not only those the design binds
    if (path[1] === 'padding' && !e.layout.padding) e.layout.padding = { top: 0, end: 0, bottom: 0, start: 0 };
    if (have == null ? zeroish(want) : val(want) === have) put(e, path, want);
  }
  // inside a placed component (`fill`), a fill its component binds to a see-through token (a ghost button's rest) the
  // browser reads as none: that token. (Not on this component's own parts, whose design may draw no fill at some props,
  // a drop area's while dragging: the compare rows say those)
  if (fill && e.background == null && token(fe.background) && seeThroughIn(value, fe.background)) e.background = fe.background;
  return e;
}

/* The boxes each part holds out of the flow that can leave it, at any depth (rules.mjs spillingParts, the one rule to-code
   restacks by), over the walk's parts (`out`: id, parent, `stack.out` where placed absolutely, `rect`, `overflow` or
   `clipped` where the page's computed overflow clips by any value, rules.mjs clipsOverflow), a placed component's own
   elements spilling past it (`spill`, placedSpills) as its parts out of the flow: a menu a header opens, placed past the
   header's box, can be drawn over the header's siblings, so their order shows there. A Map from part to rects; a part
   holding none is absent. Runs in the page (passed as source, with the two it calls); tested by test-from-code.mjs. */
export function spilledBoxes(out, spilling = spillingParts, clips = clipsOverflow) {
  const byParent = new Map();
  for (const e of out) if (e.parent != null) byParent.set(e.parent, [...(byParent.get(e.parent) || []), e]);
  const t = {
    kids: (e) => [...(e.id != null ? byParent.get(e.id) || [] : []), ...(e.spill || []).map((rect) => ({ rect, stack: { out: true } }))],
    out: (e) => !!(e.stack && e.stack.out),
    // (a part's own position the reading does not keep: placed, or anchoring one of its own, as to-code writes it)
    positioned: (e) => !!(e.stack && e.stack.out) || (e.id != null && (byParent.get(e.id) || []).some((q) => q.stack && q.stack.out)) || !!(e.spill && e.spill.length),
    within: (q, e) => !!q.rect && !!e.rect && q.rect[0] >= e.rect[0] - 0.5 && q.rect[1] >= e.rect[1] - 0.5 && q.rect[2] <= e.rect[2] + 0.5 && q.rect[3] <= e.rect[3] + 0.5,
    clips: (e) => !!e.clipped || clips(e.overflow),
  };
  const res = new Map();
  for (const e of out) { const rs = spilling(e, t).flatMap((q) => q.rects || (q.rect ? [q.rect] : [])); if (rs.length) res.set(e, rs); }
  return res;
}

/* A placed component's own elements that leave its box (`box`), as rules.mjs spillingParts finds them over the page's
   elements: placed absolutely or fixed (computed), not wholly inside their holder's box, none under one whose overflow
   clips (clipsOverflow); their boxes as [left, top, right, bottom], those of no size left out. `style` is
   getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function placedSpills(box, style, spilling = spillingParts, clips = clipsOverflow) {
  const r = (n) => { const b = n.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const t = {
    kids: (n) => [...n.children].filter((c) => { const x = style(c); return x.display !== 'none' && x.visibility !== 'hidden' && !(+x.opacity === 0); }),
    out: (n) => /^(absolute|fixed)$/.test(style(n).position),
    fixed: (n) => style(n).position === 'fixed',
    positioned: (n) => !!style(n).position && style(n).position !== 'static',
    within: (q, n) => { const a = r(q), b = r(n); return a[0] >= b[0] - 0.5 && a[1] >= b[1] - 0.5 && a[2] <= b[2] + 0.5 && a[3] <= b[3] + 0.5; },
    clips: (n) => clips(style(n).overflow),
  };
  return spilling(box, t).map(r).filter((b) => b[2] - b[0] > 0 && b[3] - b[1] > 0);
}

/* Whether anything a box holds draws past it: where its overflow would clip, the padding box. Past it is the box's scroll
   size beyond its own (a text run, or a pseudo-element, which no child's box says), or a part the page shows, of some
   size, its box with its outer shadows and outline lying outside by more than half a pixel, at any depth, never under a
   box of its own that clips (clipsOverflow); a part hidden by visibility draws nothing itself, but a child of it shown
   again does. A clip with nothing past the box draws nothing, so a placed component computing no clip where its
   component clips is no clip stopped unless this holds (report 6e4e7509). `style` is getComputedStyle. Runs in the page
   (passed as source); tested by test-from-code.mjs. */
export function drawsPast(box, style, clips = clipsOverflow) {
  const r = (n) => { const b = n.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const px = (v) => parseFloat(v) || 0, bs = style(box), b = r(box);
  const at = [b[0] + px(bs.borderLeftWidth), b[1] + px(bs.borderTopWidth), b[2] - px(bs.borderRightWidth), b[3] - px(bs.borderBottomWidth)];
  if (box.scrollWidth > box.clientWidth + 0.5 || box.scrollHeight > box.clientHeight + 0.5) return true;
  // (a part's ink beyond its box, [left, top, right, bottom]: each outer shadow's offset, blur and spread, and its outline)
  const ink = (x) => {
    const out = [0, 0, 0, 0];
    for (const sh of String(x.boxShadow || 'none').replace(/\([^)]*\)/g, '').split(',')) {
      if (/none|inset/.test(sh)) continue;
      const [dx = 0, dy = 0, blur = 0, spread = 0] = (sh.match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px/g) || []).map(px), e = blur + spread;
      out[0] = Math.max(out[0], e - dx); out[1] = Math.max(out[1], e - dy); out[2] = Math.max(out[2], e + dx); out[3] = Math.max(out[3], e + dy);
    }
    if (x.outlineStyle && x.outlineStyle !== 'none') { const o = px(x.outlineWidth) + px(x.outlineOffset); for (let k = 0; k < 4; k++) out[k] = Math.max(out[k], o); }
    return out;
  };
  const past = (n) => [...n.children].some((c) => {
    const x = style(c);
    if (x.display === 'none' || +x.opacity === 0) return false;
    const q = r(c), e = ink(x);
    if (x.visibility !== 'hidden' && q[2] - q[0] > 0 && q[3] - q[1] > 0 && (q[0] - e[0] < at[0] - 0.5 || q[1] - e[1] < at[1] - 0.5 || q[2] + e[2] > at[2] + 0.5 || q[3] + e[3] > at[3] + 0.5)) return true;
    return !clips(x.overflow) && past(c);
  });
  return past(box);
}

/* Stacking first on top as the design does, where the code draws the box one child or none at a combination and the
   design two or more: then no code can say the order they paint in (to-code says it by z-index for two or more,
   restacked), so the reading takes the design's there; where both draw one child or none (derive's drawnChildren, a
   placed instance's own counted) the stacking orders nothing and is left as read, roundTrip's normal form holding it
   on neither side (to-figma unstacked); at a combination of two or more the stacking read is kept on the toolkit's own page (`ownPage`, the self
   and second legs), and on a project's only where the page drew them meeting (`overlap`). A box laid out with a gap below 0 at any
   combination (read by the number it leads with: 16px, a token written 16px (1rem)) is left as read. Held per combination the design draws, on what each combination expands to,
   so a part a variant adds, a layout a variant sets whole and one the design stacks at some props only all take the
   design's there and no other: each layout the contract writes takes what its combinations want, and a combination
   that wants otherwise than the rest of its layout's gets a layer of its own. `code` is changed in place. `settings`:
   the library's, which state is focus (the house's unless given). `ownPage`: the page is the toolkit's own drawing. */
export function stackLikeDesign(code, design, value, mains = null, settings = undefined, { ownPage = false } = {}) {
  const val = (t) => (isToken(t, value) ? value(t) : t);
  // (no more combinations than derive draws, 4096: past that the layouts are left as written, said by the rows)
  const axes = Object.entries(design.props || {}).filter(([, q]) => q.type === 'enum' || q.type === 'boolean').map(([k, q]) => [k, q.type === 'enum' ? q.values : [true, false]]);
  if (axes.reduce((n, [, vs]) => n * vs.length, 1) > 4096) return code;
  let combos = [{}];
  for (const [k, vs] of axes) combos = combos.flatMap((c) => vs.map((v) => ({ ...c, [k]: v })));
  combos = combos.filter((c) => !(design.invalid || []).some((w) => Object.entries(w).every(([k, v]) => String(c[k]) === String(v))));
  const vars = code.variants || (code.variants = []);
  // a box drawn with two children or more at a combination: how they stack is the code's as read there (by their
  // z-index, rules.mjs stackedFirst, or by paint), never copied; a box with one child there has nothing to stack
  // (a focus ring the reading makes of an outline, to-code's ringOf, is absolute but no child: it stacks with nothing;
  // read under the library's settings, as the reading made it, at the combination as expanded, each unset prop its default)
  // (which layer code draws as an outline is the design's to say where the design holds it, to-code ringOf on the design
  // at this combination: the reading's own contract has no say in how its rings were drawn, its ring read from an outline
  // and placed where the outline paints, which ringOf's coverage would judge afresh)
  const outlined = (x, k, c, i) => (D[i] && D[i][k] ? !!ringOf(design, { ...variantDefaults(design), ...combos[i] }, k, D[i][k], D[i], settings) : !!ringOf(code, { ...variantDefaults(code), ...theirs[i] }, k, c, x, settings));
  const several = (x, id, i) => Object.entries(x).filter(([k, c]) => c && c.parent === id && !outlined(x, k, c, i)).length > 1;
  // every layout the contract writes, marked so each combination's expanded layout names the one it came from
  const sources = [];
  const mark = (l) => { if (!l || typeof l !== 'object') return; if (!sources.includes(l)) sources.push(l); Object.defineProperty(l, '__src', { value: sources.indexOf(l), enumerable: true, configurable: true }); };
  for (const e of Object.values(code.anatomy)) mark(e.layout);
  for (const v of vars) { for (const e of Object.values(v.add || {})) mark(e.layout); for (const [k, l] of Object.entries(v.set || {})) if (k.endsWith('.layout')) mark(l); }
  // each combination in the code's words, as the round trip compares them (rules.mjs's inWordsOf)
  // (and on the toolkit's own page, across each prop the code has and the design none of, every value of it: a part
  // only such a prop draws is a child at those combinations, so the box is kept as read there, never stood in for by a
  // stacking the design gives at the rest; review of 2026-12-10. A project's reading takes the design's at combinations
  // apart either way, so it is walked as before, its layers as many)
  const mapped = combos.map(inWordsOf(design, code)), named = new Set(mapped.flatMap((m) => Object.keys(m)));
  let more = [{}];
  if (ownPage) for (const [k, q] of Object.entries(code.props || {})) if (!named.has(k) && (q.type === 'enum' || q.type === 'boolean')) more = more.flatMap((m) => (q.type === 'enum' ? q.values : [true, false]).map((v) => ({ ...m, [k]: v })));
  if (combos.length * more.length > 4096) { for (const l of sources) delete l.__src; return code; }
  combos = combos.flatMap((c) => more.map(() => c));
  const theirs = mapped.flatMap((m) => more.map((e) => ({ ...m, ...e })));
  const C = theirs.map((c) => expand(code, { ...variantDefaults(code), ...c })), D = combos.map((c) => expand(design, { ...variantDefaults(design), ...c }));
  // (inside a placed instance the design lists none of, the layers its own component draws at the instance's props, as
  // the round trip opens them (`mains`): a placed Button's content stacks as the Button's own reading does, never left
  // unread where the reading draws those insides, a mapping naming them)
  if (mains) D.forEach((x) => {
    for (const [hid, h] of Object.entries(x)) {
      if (!h || h.kind !== 'instance' || !h.component || Object.keys(x).some((k) => k.startsWith(`${hid}/`))) continue;
      const m = mains(h.component, h.key);
      if (!m) continue;
      // (each under its holder as keyed here, so a box counts the children it draws: drawnChildren below)
      for (const [k, e] of Object.entries(atProps(m, h.with || {}))) if (k !== 'root' && e) x[`${hid}/${k}`] = { ...e, ...(e.parent != null && { parent: e.parent === 'root' ? hid : `${hid}/${e.parent}` }) };
    }
  });
  const ids = [...new Set(C.flatMap((x) => Object.keys(x)))];
  const lone = (x, d, id) => x[id].kind !== 'slot' && (d[id] || {}).kind !== 'slot' && drawnChildren(x, id, mains).size < 2 && drawnChildren(d, id, mains).size < 2;
  const wants = new Map(); // source → [[combo index, id, want]]
  const kept = new Map(); // source → [[combo index, id, as read]], the combinations where the box draws two children or more
  const own = new Map(); // combo index → its own layer
  for (const id of ids) {
    if (C.some((x) => x[id] && x[id].layout && x[id].layout.gap != null && !(parseFloat(val(x[id].layout.gap)) >= 0))) continue;
    C.forEach((x, i) => {
      const l = x[id] && x[id].layout, dl = D[i][id] && D[i][id].layout;
      if (!l || !dl || l.__src == null) return;
      // (a box drawing fewer than two children on both sides there, a placed instance's own counted, orders nothing: its
      // stacking is no value of either side, roundTrip's normal form (to-figma unstacked), so it is left as read, never the
      // design's taken)
      if (lone(x, D[i], id)) return;
      // (a combination where the page drew them meeting there, `overlap`, spills included, keeps the stacking read there,
      // even where its layout is one the others share: a menu one prop opens past its box, the box apart at the rest)
      // (and on the toolkit's own page, `ownPage`, any combination where the box draws two children or more: to-code says
      // the stacking there by their z-index wherever the design stacks them first on top, and by their paint where it does
      // not (restacked, 2026-12-10), so the design's never stands in for it; a project's code need say none where its
      // children cannot meet, so there the design's is taken, a guess: only a combination of one child or none, whose
      // stacking no code can say, wants the design's on the toolkit's page)
      if (several(x, id, i) && (ownPage || (x[id] || {}).overlap)) { kept.set(l.__src, [...(kept.get(l.__src) || []), [i, id, !!l.firstOnTop]]); return; }
      wants.set(l.__src, [...(wants.get(l.__src) || []), [i, id, !!dl.firstOnTop]]);
    });
  }
  // a placed instance the design stacks first on top where its component, at the instance's props, lays its children out
  // the same but stacks none (an override of the stacking alone): the reading has no layout of its own for it (the
  // component's, ownStyling), and where the page draws its children so they cannot meet (childrenMeet, `overlap`), how
  // they stack shows nowhere, so it is the design's there (a whole layout taken, tagged so by stackPaths: a guess,
  // never eval.mjs's complement, which no placed instance's stacking is)
  const plain = (l) => JSON.stringify(Object.fromEntries(Object.entries({ padding: { top: 0, end: 0, bottom: 0, start: 0 }, ...l }).filter(([k]) => k !== 'firstOnTop' && k !== '__src').sort(([a], [b]) => (a < b ? -1 : 1))));
  const inst = new Map(); // combo index → [[id, layout]]
  if (mains) for (const id of ids) C.forEach((x, i) => {
    const e = x[id], d = D[i][id], dl = d && d.layout;
    if (!e || e.kind !== 'instance' || e.layout || e.overlap || !dl || !dl.firstOnTop || !d.component) return;
    if (lone(x, D[i], id)) return;
    const m = mains(d.component, d.key), R = m && atProps(m, d.with || {}).root;
    if (!R || !R.layout || R.layout.firstOnTop || plain(R.layout) !== plain(dl)) return;
    inst.set(i, [...(inst.get(i) || []), [id, dl]]);
  });
  for (const [i, list] of inst) {
    if (!own.has(i)) { const layer = { when: Object.fromEntries(Object.entries(theirs[i]).filter(([k]) => k in (code.props || {}))), set: {} }; vars.push(layer); own.set(i, layer); }
    for (const [id, dl] of list) { const { __src: _, ...l } = structuredClone(dl); own.get(i).set[`${id}.layout`] = l; }
  }
  const set = (l, w) => { if (w) l.firstOnTop = true; else delete l.firstOnTop; };
  for (const [s, list] of wants) {
    const yes = list.filter((x) => x[2]).length, w = yes * 2 >= list.length;
    set(sources[s], w);
    for (const [i, id, want] of [...list, ...(kept.get(s) || [])]) {
      if (want === w) continue;
      // (said in the code's props alone: a design prop the code has none for would match no combination)
      if (!own.has(i)) { const layer = { when: Object.fromEntries(Object.entries(theirs[i]).filter(([k]) => k in (code.props || {}))), set: {} }; vars.push(layer); own.set(i, layer); }
      const { __src: _, ...l } = structuredClone(C[i][id].layout);
      set(l, want);
      own.get(i).set[`${id}.layout`] = l;
    }
  }
  // the marks go last: an expanded layout shares its object with the contract's (layers.mjs drawLayers copies parts,
  // not their fields), so a mark taken off before C and D are read above would be gone from them too
  for (const l of sources) delete l.__src;
  return code;
}

/* The paths stackLikeDesign changed in a reading, `was` before and `now` after, said as finely as the change is: a layer
   it adds (`variants.<n>`) by each layout it sets (`variants.<n>.set.<id>.layout`), and a layout it sets whole where it
   is the code's own there but for its stacking, by that one field (`….layout.firstOnTop`), so eval.mjs's complement can
   tell the stacking it took from a layout it took. Tested by test-from-code.mjs. */
export function stackPaths(was, now) {
  const D = variantDefaults(was), out = [];
  const plain = (l) => JSON.stringify(Object.entries(l || {}).filter(([k]) => k !== 'firstOnTop').sort(([x], [y]) => (x < y ? -1 : 1)));
  // (a layout set at a layer: the field alone where the code draws that layout there but for its stacking)
  const said = (at, layer, k) => { const had = expand(was, { ...D, ...(layer.when || {}) })[k.slice(0, -'.layout'.length)];
    return had && had.layout && plain(had.layout) === plain(layer.set[k]) ? `${at}.firstOnTop` : at; };
  for (const at of changedPaths(was, now)) {
    const added = /^variants\.(\d+)$/.exec(at), layer = added && !(was.variants || [])[+added[1]] && now.variants[+added[1]];
    // (a layer it adds holding layouts alone: each layout it sets)
    if (layer && Object.keys(layer).every((k) => k === 'when' || k === 'set') && Object.keys(layer.set || {}).length && Object.keys(layer.set).every((k) => k.endsWith('.layout'))) {
      for (const k of Object.keys(layer.set)) out.push(said(`${at}.set.${k}`, layer, k));
      continue;
    }
    const set = /^variants\.(\d+)\.set\.(.+\.layout)$/.exec(at);
    out.push(set ? said(at, now.variants[+set[1]], set[2]) : at);
  }
  return out;
}

/* What a render changes against the default one, as a variant layer's set/add/remove. A field the default has and
   this render lacks (a tertiary button's fill and shadow) is set to null: left undefined, JSON dropped it and the
   drawing kept the default's. */
export function delta(base, other, def = base) {
  const set = {}, add = {}, remove = [];
  for (const [id, e] of Object.entries(other)) {
    if (!base[id]) { add[id] = e; continue; }
    // a corner the code rounds only to shape a focus outline belongs to the ring the design draws, not the box
    // (one the default render lacks: an outline it always has is the box's own, its corners included)
    // (a ring is one the focused render read from an outline, placeRings's `rings`, whatever it is called: never a part
    // the code names focusRing, which may be no ring)
    const ringed = Object.entries(other).some(([r, y]) => y.parent === id && !def[r] && (other.rings || []).includes(r));
    for (const k of new Set([...Object.keys(base[id]), ...Object.keys(e)])) if (!(ringed && k === 'radius') && (JSON.stringify(base[id][k]) !== JSON.stringify(e[k]))) set[`${id}.${k}`] = e[k] === undefined ? null : e[k];
  }
  for (const id of Object.keys(base)) if (!other[id]) remove.push(id);
  return { ...(Object.keys(set).length && { set }), ...(Object.keys(add).length && { add }), ...(remove.length && { remove }) };
}

/* Every layer of a reading, its base's and each variant's add, by id (a later add over an earlier, the base's last
   over all). Shared by asFigma and addedIn. */
const everyLayer = (c) => ({ ...(c.anatomy || {}), ...Object.assign({}, ...(c.variants || []).map((v) => v.add || {})) });

/* The nearest placed instance a layer (`id`) is inside, among `all` (id → layer), or null. */
const nearestInstance = (all, id) => { for (let up = (all[id] || {}).parent; up; up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') return up; return null; };

/* The layers of a reading inside a placed instance that its component does not have (statedIn): the design's own,
   added there, whose place asFigma keeps (`added`). Tested by test-from-code.mjs. */
export function addedIn(c, mainOf) {
  const all = everyLayer(c), out = new Set();
  for (const id of Object.keys(all)) { const q = nearestInstance(all, id), m = q && mainOf(all[q].component, all[q].key); if (m && !statedIn(all, q, id, m, mainOf)) out.add(id); }
  return out;
}

/* The code's contract in the house's Figma conventions (figma-standard), so
   that it reads as the one derive.cjs would read from a Figma component:
   - an enum's values and name take the token vocabulary (figma-standard rule 22): where each
     value's tokens share one path segment no other value's do (Danger, Info,
     Neutral), that segment is the value, and the segment the most of them
     share just before it the prop (Feedback). Not where that segment is a
     token's leaf (primary, secondary: an emphasis, never a category), and
     not otherwise: the code's words stay;
   - names in sentence case (figma-standard rule 18): showAvatar → Show avatar;
   - a swap that can show nothing is a boolean that shows the element and,
     beside it, the swap (figma-standard rule 5);
   - props first, then the axes in the order the house settings give (axisOrder, figma-standard rule 1).
   `renamed` lists every change, so a reader can see what the code said. `foreign`: the instances foreignAsInstance gave
   back (another library's, drawn open), whose glyph scaling both ways keeps its point, as derive keeps it there.
   `figmaNames`: each placed component's Figma name by the stored name the reading gives it, where the two differ. */
export function asFigma(contract, { axisOrder = [], foreign = new Set(), added = new Set(), figmaNames = {} } = {}) {
  const renamed = [];
  const props = {}, valueMap = {}, joined = [];
  // (a raw colour with an alpha carries a slash too: no token, colour.js isColourFunction)
  const tokenish = (t) => typeof t === 'string' && t.includes('/') && !isColourFunction(t);
  const tokensOf = (anatomy) => Object.values(anatomy).flatMap((e) => [e.background, e.color].filter(tokenish));
  for (const [k, p] of Object.entries(contract.props)) {
    // one that took the design's name (and so its values) keeps them: the token words are the code's guess at them
    if (p.type === 'enum' && p.role !== 'interaction' && !p.figma) {
      // each value's tokens: the default's from the anatomy, the others' from what their layer sets
      const of = (v) => (v === p.default ? tokensOf(contract.anatomy) : contract.variants.filter((x) => Object.keys(x.when).length === 1 && x.when[k] === v).flatMap((x) => Object.values(x.set || {}).filter(tokenish)));
      const segs = Object.fromEntries(p.values.map((v) => [v, of(v)]));
      const common = Object.fromEntries(p.values.map((v) => [v, segs[v].length ? segs[v].map((t) => new Set(t.split('/'))).reduce((a, b) => new Set([...a].filter((x) => b.has(x)))) : new Set()]));
      const own = Object.fromEntries(p.values.map((v) => [v, [...common[v]].filter((x) => p.values.filter((u) => u !== v).every((u) => !common[u].has(x)))]));
      // a value that is a token's leaf is an emphasis (primary, secondary), not a vocabulary word:
      // Brand/primary against Brand/secondary names no category, and the code's words stay
      const leaf = p.values.some((v) => segs[v].some((t) => t.split('/').at(-1) === own[v][0]));
      if (p.values.every((v) => own[v].length === 1) && !leaf) {
        const before = {};
        for (const v of p.values) for (const t of segs[v]) { const parts = t.split('/'); const i = parts.indexOf(own[v][0]); if (i > 0) before[parts[i - 1]] = (before[parts[i - 1]] || 0) + 1; }
        const name = Object.entries(before).sort((a, b) => b[1] - a[1])[0]?.[0] || sentence(k);
        valueMap[k] = Object.fromEntries(p.values.map((v) => [v, own[v][0].toLowerCase()]));
        for (const v of p.values) if (valueMap[k][v] !== v) renamed.push(`${k} ${v} → ${name} ${valueMap[k][v]}`);
        const key = name[0].toLowerCase() + name.slice(1).replace(/\s+(.)/g, (_, c) => c.toUpperCase());
        if (key !== k) renamed.push(`${k} → ${name}`);
        props[key] = { type: 'enum', values: p.values.map((v) => valueMap[k][v]), default: valueMap[k][p.default], figma: name, code: p.code };
        valueMap[k].__key = key;
        continue;
      }
    }
    if (p.type === 'swap' && p.shows) {
      // the design's names where it shows and swaps the same layer (Show icon, Icon (20)), else the layer's
      // a design name another prop already holds is not taken: two props under one key lose one
      const free = (key) => !props[key] && !(key !== k && contract.props[key]);
      const keyOf = (n) => n[0].toLowerCase() + n.slice(1).replace(/\s+(.)/g, (_, c) => c.toUpperCase());
      const own = sentence(p.shows[0].split('/').pop());
      const shown = p.showName && free(keyOf(p.showName)) ? p.showName : own;
      const bkey = keyOf(shown);
      const adopted = p.swapName && camel(p.swapName.replace(/[()]/g, ' ').trim());
      const named = adopted && adopted !== bkey && free(adopted);
      const swapName = named ? p.swapName : `${shown} swap`;
      const skey = named ? adopted : `${bkey}Swap`;
      // (shown at a value the reading found shows something: `empty`, the values it found show nothing (showsNothing);
      // a swap read with no such evidence, by the value's name)
      if (!p.empty && [p.default, ...(p.values || [])].some((v) => NONE.test(String(v)))) req('../snapshot/projects.cjs').saidOnce(noneGuess(contract.component, p.code || k));
      const shows = (v) => (p.empty ? !p.empty.includes(String(v)) : !NONE.test(v));
      props[bkey] = { type: 'boolean', default: shows(p.default), figma: shown, shows: p.shows, code: p.code };
      // under the design's swap name, as the design states it: an instance property naming the layers it swaps
      props[skey] = named ? { type: 'instance', default: p.glyph || p.default, figma: swapName, swaps: p.shows, code: p.code } : { type: 'swap', default: p.glyph || p.default, figma: swapName, code: p.code };
      renamed.push(`${k} → ${shown} (boolean) + ${swapName}`);
      valueMap[k] = { __key: bkey, __swap: true, __shows: shows };
      continue;
    }
    // an enum under the design's name (variant is the design's Hierarchy): keyed by it, its values as they are
    if (p.type === 'enum' && p.figma) {
      const key = p.figma[0].toLowerCase() + p.figma.slice(1).replace(/\s+(.)/g, (_, c) => c.toUpperCase());
      if (props[key] || (key !== k && contract.props[key])) { props[k] = { ...p, figma: sentence(k) }; continue; }
      if (key !== k) renamed.push(`${k} → ${p.figma}`);
      props[key] = { ...p };
      valueMap[k] = { ...Object.fromEntries(p.values.map((v) => [v, v])), __key: key };
      continue;
    }
    // a prop that took the design's own name keeps it; the rest are named by the house's convention
    props[k] = { ...p, figma: p.figma || sentence(k) };
    if (JOINED.has(p)) joined.push(k);
  }
  // a design name joinedNames gave that another prop is drawn under after all goes back to the convention, as before the
  // join: two props under one Figma name lose one when drawn (to-figma keys them by it)
  for (const k of joined) if (Object.entries(props).some(([o, q]) => o !== k && q.figma === props[k].figma)) props[k] = { ...props[k], figma: sentence(k) };
  // figma-standard rule 1's order: props and booleans, then the axes the house orders (audit-settings
  // axisOrder, by the contract's own spelling of them), then the rest of the enums
  const AXES = axisOrder.map(camel);
  const rank = ([k, p]) => (p.type !== 'enum' ? -1 : AXES.includes(k) ? AXES.indexOf(k) : AXES.length);
  const ordered = Object.fromEntries(Object.entries(props).map((e, i) => [e, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([e]) => e));
  const variants = contract.variants.map((x) => {
    const when = {};
    for (const [k, v] of Object.entries(x.when)) {
      const m = valueMap[k];
      if (m && m.__swap) when[m.__key] = m.__shows(v);
      else if (m) when[m.__key] = m[v];
      else when[k] = v;
    }
    return { ...x, when };
  });
  // a layer inside a placed component keeps no constraints, as derive keeps none in the design's
  // (figma-fact: no-nested-position-override); one placed absolutely, or a glyph's scale both ways, keeps them
  const all = everyLayer({ ...contract, variants });
  const nearest = (id) => nearestInstance(all, id);
  // (a layer the placed component does not have, the design's own added in the instance, `added`, keeps its place, as
  // derive keeps it: statedIn)
  const inside = (id) => !!nearest(id) && !added.has(id);
  // (nor a place in its frame: the component's too; one placed absolutely in an auto layout, position absolute, keeps it)
  const framed = (e) => e.position !== 'absolute';
  const loose = (e) => (framed(e) || !e.absolute) && !(e.constraints && e.constraints.horizontal === 'scale' && e.constraints.vertical === 'scale');
  // (nor a slot's binding: the placed component's own prop, which derive states only on its own slots)
  // (inside another library's instance drawn open, a glyph scaling both ways keeps its point too: derive's ownInsides)
  const scales = (e) => !!e.constraints && e.constraints.horizontal === 'scale' && e.constraints.vertical === 'scale';
  const one = (id, e) => { if (!inside(id)) return e; const { absolute, constraints, ...rest } = e; if (rest.kind === 'slot') delete rest.content; return { ...rest, ...(absolute && (!framed(e) || (scales(e) && foreign.has(nearest(id)))) && { absolute }), ...(constraints && !loose(e) && { constraints }) }; };
  const strip = (anatomy) => Object.fromEntries(Object.entries(anatomy).map(([id, e]) => [id, one(id, e)]));
  // (a variant's own: what it sets of the element, its parent, position and place, over the element as drawn where the
  // variant holds: the base's, else the adds of the variants in force there, never another variant's add of it, which
  // may draw it otherwise: a menu one ruled-out combination draws in flow)
  // (in force there: every value it names holds there; compatible, below labelGlyphs: both may hold at once)
  const holds = (u, v) => Object.entries(u.when || {}).every(([k, x]) => (v.when || {})[k] === x);
  const PLACE = ['parent', 'position', 'absolute', 'constraints'];
  const drawnAt = (v, id) => {
    // (in force, by specificity as the cascade and expand apply them: fewer props first, the list's order among equals,
    // the combinations last, stacked the same way)
    const rank = (u) => (u.combination ? 1e6 : 0) + Object.keys(u.when || {}).length;
    const force = variants.map((u, i) => [u, i]).filter(([u]) => u !== v && holds(u, v)).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map(([u]) => u);
    // (the base's and each add in force, in that order, with the place each variant in force sets over it; where neither
    // draws it, the adds of the variants that may hold with this one, never one it rules out)
    let e = contract.anatomy[id] ? { ...contract.anatomy[id] } : null;
    for (const u of force) {
      if ((u.add || {})[id]) e = { ...(e || {}), ...u.add[id] };
      for (const f of PLACE) if (e && `${id}.${f}` in (u.set || {})) e[f] = u.set[`${id}.${f}`];
    }
    if (e) return e;
    const maybe = variants.filter((u) => u !== v && (u.add || {})[id] && compatible(u, v));
    return maybe.length ? Object.assign({}, ...maybe.map((u) => u.add[id])) : null;
  };
  const asIn = (v, id) => { const e = { ...(drawnAt(v, id) || {}), ...((v.add || {})[id] || {}) }; for (const f of ['parent', 'position', 'absolute', 'constraints']) if (`${id}.${f}` in (v.set || {})) e[f] = v.set[`${id}.${f}`]; return e; };
  const nearestIn = (v, id) => { for (let up = asIn(v, id).parent; up; up = asIn(v, up).parent) if (asIn(v, up).kind === 'instance') return up; return null; };
  const gone = (v, k) => { const m = /^(.+)\.(constraints|absolute|content)(\.|$)/.exec(k), near = m && !added.has(m[1]) && nearestIn(v, m[1]); if (!near) return false; const e = asIn(v, m[1]); return m[2] === 'content' ? e.kind === 'slot' : m[2] === 'absolute' ? framed(e) && !(scales(e) && foreign.has(near)) : loose(e); };
  // (a placed component the store holds under a name apart, another library's `<name> (remote <key>)`, by its Figma name
  // (`figmaNames`, stored name → Figma name) where its key says which it is, as derive names an instance; one with no
  // key keeps the stored name, the only one it is found by; a variant that changes only the component reads the key
  // the part holds there, the base's or an add's)
  const figmaOf = (name, key) => (key && Object.hasOwn(figmaNames, name) ? figmaNames[name] : name);
  const named = (anatomy, v) => Object.fromEntries(Object.entries(anatomy).map(([id, e]) => [id, e && e.component && (e.kind === 'instance' || (v && asIn(v, id).kind === 'instance')) ? { ...e, component: figmaOf(e.component, e.key ?? (v && asIn(v, id).key)) } : e]));
  const namedSet = (set, v) => Object.fromEntries(Object.entries(set).map(([k, x]) => { const id = k.slice(0, -'.component'.length); return [k, k.endsWith('.component') ? figmaOf(x, set[`${id}.key`] ?? asIn(v, id).key) : x]; }));
  const kept = variants.map((v) => ({ ...v, ...(v.add && { add: named(strip(v.add), v) }), ...(v.set && { set: namedSet(Object.fromEntries(Object.entries(v.set).filter(([k]) => !gone(v, k))), v) }) }));
  return { contract: { ...contract, anatomy: named(strip(contract.anatomy)), props: ordered, variants: kept }, renamed };
}

/* asFigma's `figmaNames` from the official contracts: stored name → Figma name, only where the store named a component
   apart as another library's or a deleted main (store.cjs remoteKept: `<name> (remote|deleted <key's first 6>)`), which derive names by its Figma
   name. A local component stored under another name than its Figma one (`Art/cloud`, Figma `cloud`) derive names as
   stored, so it is left out. */
export const figmaNamesOf = (officials) => Object.fromEntries([...officials].filter((c) => c.figma && c.figma.name && (c.figma.key || c.figma.id)
  && c.component !== c.figma.name && ['remote', 'deleted'].some((w) => c.component.endsWith(` (${w} ${String(c.figma.key || c.figma.id).slice(0, 6)})`))).map((c) => [c.component, c.figma.name]));

/* ---- where the code is opened ---- */

/*
 * A component's code, opened the one way for every project (tools/parity:
 * loadParity, then the engine's session and its host), whoever governs it.
 * What the run below asks of it:
 *
 *   render(args, state)  the component on screen with those args, a pointer
 *                        state forced where one is asked; `container` holds it
 *   api()                the code's own props: { args, argTypes } — a story's
 *                        controls, or, where the host declares none, the
 *                        mapping's `controls`
 *   root, pseudoOf       where it starts, and each pointer state: its pseudo class and the element it is forced on
 *   elements(figma)      each Figma element the mapping (or the rule) places, by selector
 *   joins(figma, argTypes)  which code prop does each Figma prop's job
 *   argsOf(when)         the args that draw a combination of Figma's props
 *
 * A library built elsewhere is compared: its mapping is sparse and joined by
 * rule (tools/parity/external.mjs). A repo whose code follows the design is
 * governed: its mapping states every variant's args, so a combination's args
 * are read off it and nothing is guessed.
 */
/* A pointer state forced where the mapping says that state is taken (`on`, a selector in the page), then
   held until its transitions have run: what both kinds of source do after a render. */
async function forceAt(tab, at, also = []) {
  // a render at rest releases what the last one forced (shared/cdp.mjs releaseStates)
  const { forceState, releaseStates } = await import('../shared/cdp.mjs');
  if (!at || !at.on) { await releaseStates(tab); return { missed: [] }; }
  // (and on each placed component the design passes a pointer state of its own at this combination, `also`
  // (forwardedAt): real focus or hover lands inside it, so its own pseudo-class fires beside the holder's; one the page
  // does not draw here is passed over and answered as missed)
  const got = await forceState(tab, [{ selector: at.on, pseudo: at.pseudo }, ...also.map((x) => ({ ...x, optional: true }))]);
  await (await import('../parity/hosts.mjs')).settled(tab, `${at.pseudo} on ${at.on}`);
  return got || { missed: [] };
}

/* The placed components the holder's sheet draws at a pointer value of their own with nothing forced (to-code's
   drawnAsOf), each `{ selector, pseudo }`, that the page shows so: each one's look, it and every element in it, the same
   unforced as forced to that pseudo-class. Only those are read at that value; one the page draws otherwise stays a
   difference. Lets go of what it forced. Tested by test-from-code.mjs. */
export async function drawnAsSeen(tab, targets) {
  const { forceState, releaseStates, call } = await import('../shared/cdp.mjs');
  // (its computed look, its ::before and ::after's too, never its custom properties: one alone draws nothing,
  // css-variables-1 §2, and the holder's sheet gives the placed one's own at rest what its pointer rule takes as its
  // fallback, so forced the property goes and the look stays, a definition tooltip's item at Hover while shown)
  const look = (q) => call(tab, (sel) => [...document.querySelectorAll(sel)].flatMap((n) => [n, ...n.querySelectorAll('*')]).flatMap((n) => [null, '::before', '::after'].map((pe) => { const s = getComputedStyle(n, pe); return [...s].filter((p) => !p.startsWith('--')).map((p) => `${p}:${s.getPropertyValue(p)}`).join(';'); })).join('|'), q);
  const out = [];
  for (const x of targets) {
    const before = await look(x.selector);
    if (!before) continue;
    // (the placed element and those around it up to its own host, never its holder: a holder forced along with it would
    // take its own state's rules into what is compared, and the placed one's own sheet keys its look on its host's state,
    // a button's `ds-button:hover > button`)
    let after;
    try {
      await forceState(tab, [{ selector: x.selector, pseudo: x.pseudo, toHost: true }]);
      await (await import('../parity/hosts.mjs')).settled(tab, `${x.pseudo} on ${x.selector}`);
      after = await look(x.selector);
    } finally { await releaseStates(tab); }
    if (after === before) out.push(x);
  }
  return out;
}

/* The placed components the design passes a pointer state of their own at this combination `combo` of this one's
   props, itself at a pointer state (a radio's icon given State Focus at focus, a picker's select at hover): each part id
   with the pseudo-class, without its colon, that draws that state in its own sheet. Read from the anatomy the variants
   make at that combination (derive's expand), so a later variant giving the instance its rest takes it out, and one the
   anatomy draws at a pointer value of its own is in; never at rest. `mainOf(component, key)` finds the placed contract,
   `pseudoFor(main, value)` its pseudo-class for one of its pointer values. Real focus or hover lands inside such a
   component, so its own pseudo-class and the holder's both fire: the reader forces both (forceAt). Tested by
   test-from-code.mjs. */
export function forwardedAt(c, combo, mainOf, pseudoFor) {
  const pk = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  if (!pk || !(c.props[pk].pointer || []).includes(combo[pk])) return [];
  const out = [];
  for (const [id, e] of Object.entries(expand(c, { ...variantDefaults(c), ...combo }))) {
    if (!e || e.kind !== 'instance' || !e.with || typeof e.with !== 'object') continue;
    const main = mainOf(e.component, e.key ?? null), own = ownPointerOf(main, e.with);
    const ps = own && pseudoFor(main, own.v);
    if (ps) out.push({ id, pseudo: ps.replace(/^:/, '') });
  }
  return out;
}

/* Whether the self page can take the next render without loading again (run in the page): loaded, and nothing left
   outside its stage. A pointer state the last render forced is no reason (the render lets it go). Tested by
   test-from-code.mjs. */
export const pageReusable = () => !!window.ready && document.body.childElementCount === window.bodyAt;

/* What a self render draws at `all` (a combination's args, its pointer state as `__state`), from the contract `c` and
   the markup's props `own` (to-markup's propsOf): `args`, the story's, each string the reading leaves unsaid at its
   stand-in, a state no pointer reaches as the markup's own prop (`stateArg`), the has-value `flag` folded into its
   input's value (on, the sample where none is given); `at`, the pointer state forced (`pseudoOf[__state]`), and `also`,
   the placed components forced with it (`forwarded(combo)`); `combo`, the design's combination it draws. The read cache
   keeps a render by it (planLabel), never by `all`: a contract change that alters what is drawn (a string's default, a
   forwarded state) misses. Tested by test-from-code.mjs. */
export function selfPlan(all, { c, own, flag = null, entry = null, pseudoOf = {}, stateArg = null, forwarded = () => [] }) {
  const { __state, ...args } = all;
  for (const x of own) if (x.type === 'string' && args[x.name] === undefined) args[x.name] = standIn(x.default);
  const combo = Object.fromEntries(own.filter((x) => x.key && args[x.name] !== undefined).map((x) => [x.key, args[x.name]]));
  if (flag && flag.name in args && entry) combo[entry.flag] = args[flag.name];
  const pk = Object.keys(c.props || {}).find((k) => c.props[k].role === 'interaction');
  if (pk && __state !== undefined && __state !== restOf(c)) combo[pk] = __state;
  const at = pseudoOf[__state] || null, also = at ? forwarded(combo) : [];
  // a state no pointer reaches is the markup's own prop (state="loading")
  if (__state !== undefined && __state !== restOf(c) && !at && stateArg) args[stateArg] = __state;
  // the has-value flag is the input's: on, it holds its value (the sample where none is given); off, it is left as given,
  // empty unless the mapping's own has-value state gives it one (the story's value starts empty)
  if (flag && flag.name in args) { if (args[flag.name] === flag.on && !args[flag.value]) args[flag.value] = flag.sample; delete args[flag.name]; }
  return { __state, args, combo, at, also };
}
/* A planned render as the read cache keeps it: what reaches the page (args, the state forced, the components forced with
   it), an arg left undefined said so (the render tells it from one not given only by its value). */
export const planLabel = ({ args, at, also }) => JSON.stringify([args, at, also], (k, v) => (v === undefined ? '\u0000undefined' : v));
/* A self render through the read cache (`rec`, read-cache.mjs recorder): planned once (`planOf`), kept by its plan's
   label, and drawn from that same plan on a miss. Tested by test-from-code.mjs. */
export const cachedRender = (rec, planOf, draw) => (all) => { const plan = planOf(all); return rec.reset(planLabel(plan), () => draw(plan)); };

/* The node code a self reading's page key holds beside read-cache's pageCode: what draws a render and forces its state
   (`draw`, forceAt, pageReusable), what launches the page (`live`), the test of which text is the reader's own that the
   faces check is given (isSlotMark: it moves the faces-lack answer, report 23c3d2bb), the faces that check reads, by
   their bytes (siteFiles serves them too, so the files' key holds them already: kept here as the check's own input),
   and the colour scheme `live` pins the tab to (hosts.mjs schemeOf of the tier and the project's modes: the modes are
   the project's, in no file served); then the component, its tier and its container. A function the page's answers
   depend on and this leaves out is a stale answer kept as current. Tested by test-from-code.mjs. */
export const selfPageCode = ({ draw, live, faces, scheme, name, tier, container }) => [pageCode(), forceAt.toString(), pageReusable.toString(), isSlotMark.toString(), draw.toString(), live.toString(),
  JSON.stringify({ name, tier, container, scheme, faces: Object.keys(faces.files || {}).sort().map((f) => [f, createHash('sha1').update(faces.files[f]).digest('hex')]) })].join('\0');
/* The read cache's line for one reading (a recorder's stats), and its numbers read back from a reading's output, or null
   where it says none: one format, which eval.mjs sums over a leg (cacheLine). */
export const cacheSaid = (c) => `read cache: ${c.hits} answers kept, ${c.misses} combination(s) asked of the page, ${c.kept} answer(s) newly kept; Chrome ${c.launched ? 'launched' : 'not launched'}${c.byState ? `; ${c.byState} of the kept found by the page's state` : ''}${c.verified ? `; ${c.verified} kept by the page's state asked again and the same (verify)` : ''}${c.pruned ? `; the daily prune started beside it (pid ${c.pruned.background})` : ''}`;
export function cacheStatsOf(output) {
  const m = /^read cache: (\d+) answers kept, (\d+) combination\(s\) asked of the page, (\d+) answer\(s\) newly kept; Chrome (launched|not launched)/m.exec(output || '');
  return m && { hits: +m[1], misses: +m[2], kept: +m[3], launched: m[4] === 'launched' };
}

export async function openSource(label, name, { rebuild, codeOnly, self, second } = {}) {
  // (the round trip's legs read against a design, the one a code-only read has none of)
  if (codeOnly && (self || second)) throw Object.assign(new Error('from-code: --code-only reads a component with no design, and --self and --second read against one: give one of them'), { usage: true });
  const { loadParity } = await import('../parity/project.mjs');
  const project = await loadParity(label, { self: !!self });
  if (self) return selfSource(project, name, { second });
  if (codeOnly && project.mode !== 'compared') throw Object.assign(new Error(`${label}: its code is built from the design (governed), so it has no component of its own to read`), { usage: true });
  if (codeOnly) return codeOnlySource(label, name, rebuild);
  if (project.mode === 'compared') return comparedSource(label, name, rebuild);
  return governedSource(project, name);
}

/* A component the code has and Figma does not: its story found by its name
   in their Storybook, read from its root, with nothing to pair it with. */
async function codeOnlySource(label, name, rebuild) {
  const X = await import('../parity/external.mjs');
  const L = await X.openLibrary(label, { rebuild });
  const story = X.storyIndex(L.out).stories.get(X.storyKey(name));
  if (!story) { L.close(); throw Object.assign(new Error(`${name}: no story for it in ${label}'s Storybook`), { usage: true }); }
  const src = {
    label, tab: L.tab, lib: L.lib, repo: L.repo, out: L.dir, mode: L.map.mode, tokens: L.tokens, value: L.value, textStyle: L.textStyle,
    components: L.where.paths.components, story, container: '#storybook-root', m: { story }, pseudoOf: {}, root: null, codeOnly: true,
    instanceOf: (fw) => (L.map.rootClass ? L.map.rootClass.replace('{Name}', fw) : null),
    instancePattern: L.map.rootClass ? (await import('../parity/pair.mjs')).rootPattern(L.map.rootClass) : null,
    async render(all) { const { __state, ...args } = all; await L.show(story, args, src.m); },
    api: () => L.page.api(L.tab),
    // the story's own first element: what it draws is the component
    elements: async () => ({ root: { selector: '#storybook-root > *' } }),
    close: () => L.close(),
  };
  return src;
}

async function comparedSource(label, name, rebuild) {
  const X = await import('../parity/external.mjs');
  const L = await X.openLibrary(label, { rebuild });
  // the person's entry, else one derived from the story found by the component's name (external.mjs entryOf)
  let m0;
  try { m0 = L.entryOf(name); } catch (e) { L.close(); throw e; }
  const src = {
    // (an outside library's own code, written by its authors, which the project maps by no component mapping: none,
    // to-code ringSettings keeping its ring the box's outline and its stand-ins, and saying so)
    mapping: null,
    label, tab: L.tab, lib: L.lib, repo: L.repo, out: L.dir, mode: L.map.mode, tokens: L.tokens, value: L.value, textStyle: L.textStyle,
    components: L.where.paths.components, story: m0.story, container: '#storybook-root', m: m0, pseudoOf: {}, root: null, built: L.built,
    // the framework's own root class for a component, where the library names its framework (audit-defaults frameworks)
    instanceOf: (fw) => (L.map.rootClass ? L.map.rootClass.replace('{Name}', fw) : null),
    instancePattern: L.map.rootClass ? (await import('../parity/pair.mjs')).rootPattern(L.map.rootClass) : null,
    async render(all) {
      const { __state, ...args } = all;
      await L.show(src.story, args, src.m);
      await forceAt(L.tab, src.pseudoOf[__state]);
    },
    api: () => L.page.api(L.tab),
    // (paired under the joins as the story declares them, effectiveProps: a derived entry names no prop of its own)
    async elements(figma) {
      await L.show(src.story, {}, src.m);
      const m = { ...src.m, props: X.propsSide(L.repo, L.lib, figma, src.m, (await L.page.api(L.tab)).argTypes).map.props };
      return (await X.pairedElements(L.tab, L.show, figma, m, L.value, L.textStyle, false, undefined, undefined, L.lib.frameworkProfile.instance || null)).elements;
    },
    joins(figma, argTypes) { const side = X.propsSide(L.repo, L.lib, figma, src.m, argTypes); return side; },
    argsOf(all, m) { return X.argsFor(all, m).args; },
    close: () => L.close(),
  };
  return src;
}

/* The args a mapping's axes (`axes`, by Figma prop name) give a design's (`design`) defaults: each axis's option at its
   prop's default (axisDefault), its args merged, a pointer state's and the mapping's own keys (pseudo, on, layers) left
   out; an axis with no default said gives none. What a combination is diffed against where no variant is drawn there
   (governedReading's joins). Tested by test-from-code.mjs. */
export function argsAtDefaults(axes, design) {
  const out = {};
  for (const [ax, vals] of Object.entries(axes || {})) {
    const w = vals && typeof vals === 'object' ? axisDefault(design, ax, vals) : null, o = w != null ? vals[w] : null;
    if (!o || typeof o !== 'object' || 'pseudo' in o) continue;
    for (const [k, v] of Object.entries(o.args || o)) if (!['pseudo', 'on', 'layers', 'args'].includes(k)) out[k] = v;
  }
  return out;
}

/*
 * A governed mapping as from-code reads it, with nothing opened: `t` is the
 * engine's target (tools/parity/project.mjs: its mapping, and each Figma
 * variant's expanded args, pseudo state and the element that takes it), `b`
 * the component's bridge (derive.cjs). Each Figma combination draws the
 * variant the mapping expands for it; a Figma prop's code prop is the arg
 * that moves when that prop alone moves; a mapped layer is the contract
 * element its stored path is; a pointer state is forced where its option
 * says (`on`), else where the mapping's `state` says. Tested by
 * test-from-code.mjs.
 */
export function governedReading(t, b, { stateAxis = null, container = '' } = {}) {
  const at = (sel) => (sel ? `${container} ${sel}`.trim() : null);
  const names = [...t.variants.keys()];
  const optionsOf = variantValues;
  const propOf = Object.fromEntries(Object.entries(b.props).map(([id, p]) => [p.figma, id]));
  const valueIn = (id, option) => { const v = Object.entries(b.props[id].values || {}).find(([, o]) => o === option); return v ? v[0] : String(option).toLowerCase(); };
  const whenOf = (n) => Object.fromEntries(Object.entries(optionsOf(n)).filter(([p]) => propOf[p]).map(([p, o]) => [propOf[p], valueIn(propOf[p], o)]));
  const variantFor = (when) => names.find((n) => { const w = whenOf(n); return Object.keys(w).every((k) => k in when && String(w[k]) === String(when[k])); });
  const stateId = stateAxis && propOf[stateAxis];
  const pseudoOf = {};
  for (const [n, v] of t.variants) if (v.pseudo && stateId) { const w = whenOf(n); if (w[stateId] && !pseudoOf[w[stateId]]) pseudoOf[w[stateId]] = { pseudo: v.pseudo, on: at(v.on || t.mapping.state || t.mapping.root) }; }
  return {
    pseudoOf,
    argsOf(all) { const v = t.variants.get(variantFor(all)); return v ? { ...(t.mapping.sample || {}), ...v.args } : null; },
    joins(figma, defaults) {
      // (no variant drawn at the defaults: the args the mapping gives each axis's default, argsAtDefaults, never none, as
      // a default value asks for its arg too (to-markup toParity) and every other variant then carries it)
      const base = t.variants.get(variantFor(defaults)) || { args: argsAtDefaults(t.mapping.axes, figma) };
      const map = { props: {}, twice: {} };
      for (const [k, p] of Object.entries(figma.props)) {
        if (p.role === 'interaction') continue;
        // (an enum's values whose variant draws at the base's args: joined below to the base's own value of the arg the
        // prop moves, so the mapping's join says every value it draws and no re-join by words drops it: an avatar's
        // Icon, which sets no graphic, beside its Graphic, graphic: gold-cup)
        const atBase = [];
        for (const v of p.type === 'enum' ? p.values : p.type === 'boolean' ? [true, false] : []) {
          const r = t.variants.get(variantFor({ ...defaults, [k]: v }));
          if (!r) continue;
          if (p.type === 'enum' && JSON.stringify(r.args || {}) === JSON.stringify(base.args || {})) atBase.push(v);
          // an arg set, changed or left unset (back to the code's own default) between the two
          for (const arg of new Set([...Object.keys(r.args || {}), ...Object.keys(base.args || {})])) {
            const x = (r.args || {})[arg];
            if (JSON.stringify(x) === JSON.stringify(base.args[arg])) continue;
            const e = (map.props[k] = map.props[k] || { arg, values: {} });
            // left unset is recorded as unset: that option draws at the code's own default
            if (e.arg === arg) e.values[String(v)] = x;
            // a prop is one code prop: a second arg it moves is said, never dropped in silence
            else if (!(map.twice[k] || []).includes(arg)) (map.twice[k] = map.twice[k] || [e.arg]).push(arg);
          }
        }
        const e = map.props[k];
        if (e) for (const v of atBase) if (!(String(v) in e.values)) e.values[String(v)] = (base.args || {})[e.arg];
      }
      // a prop no variant's name carries (a boolean property, Show chevron): the mapping's own table for it says which
      // arg it moves, where the expanded variants cannot, as they are the same with it on or off
      const sq = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
      for (const [k, p] of Object.entries(figma.props)) {
        if (map.props[k] || p.role === 'interaction' || !(p.type === 'boolean' || p.type === 'enum')) continue;
        const table = (t.mapping.axes || {})[p.figma];
        if (!table || typeof table !== 'object') continue;
        const valueOf = (o) => (p.type === 'boolean' ? (/^true$/i.test(o) ? true : /^false$/i.test(o) ? false : null) : ((p.figmaValues || []).indexOf(o) >= 0 ? p.values[p.figmaValues.indexOf(o)] : p.values.find((v) => sq(v) === sq(o)) ?? null));
        const args = mappingArgs([table]);
        if (args.size !== 1) continue;
        const [arg] = args;
        const e = { arg, values: {} };
        for (const [o, x] of Object.entries(table)) { const v = valueOf(o); if (v !== null && x && typeof x === 'object') e.values[String(v)] = (x.args || x)[arg]; }
        if (Object.keys(e.values).length) map.props[k] = e;
      }
      return map;
    },
    // each layer the mapping places, as the contract element it is; a ruling or a layer that is not exactly
    // one element is refused, as the compared reader refuses it, never dropped
    elements() {
      const out = {}, skipped = [];
      Object.defineProperty(out, 'skipped', { value: skipped });
      // a layer name with a space at its end ("Frame ", as Figma keeps it) is the store's path with that space ("Frame  > 96"),
      // which a mapping written by hand or by the toolkit spells trimmed: each path also found by its trimmed segments
      // (a segment's number kept after its trimmed name: the store's "Box #2", its #2 right after the raw name, is "Box#2")
      const trimmed = (x) => x.split(' > ').map((g) => { const n = /#\d+$/.exec(g); return n ? g.slice(0, n.index).trim() + n[0] : g.trim(); }).join(' > ');
      const byTrim = {};
      for (const [k, v] of Object.entries(b.ids)) if (trimmed(k) !== k) (byTrim[trimmed(k)] = byTrim[trimmed(k)] || []).push(...v);
      const idsAt = (x) => b.ids[x] || byTrim[trimmed(x)];
      // a path the store keeps for two elements across variants (a Button one variant draws first and another second:
      // plain in one tree, #2 in the other) is the ones none of its namesakes (the same path but for its numbers: X, X#2,
      // X#2 > Label beside X > Label) names alone, until none narrows further; with none left, as the store has it. Only
      // its namesakes: a path another name holds alone (a variant that renames the Icon a Glyph) says nothing of its place
      // (each segment trimmed, as idsAt finds a path: a mapping spelling one namesake "Frame " and another "Frame")
      // (its number stripped first: the store adds `#N` right after the raw name, "Box #2" beside "Box ")
      const kin = (x) => x.split(' > ').map((g) => g.replace(/#\d+$/, '').trim()).join(' > ');
      const left = new Map(Object.entries(t.mapping.layers || {}).filter(([, s]) => s !== null).map(([x]) => [x, idsAt(x) || []]));
      for (let moved = true; moved;) {
        moved = false;
        const alone = new Map([...left].filter(([, xs]) => xs.length === 1).map(([x, [id]]) => [`${kin(x)}\n${id}`, x]));
        for (const [x, xs] of left) {
          const rest = xs.filter((id) => !alone.has(`${kin(x)}\n${id}`));
          if (xs.length > 1 && rest.length && rest.length < xs.length) { left.set(x, rest); moved = true; }
        }
      }
      for (const [path, sel] of Object.entries(t.mapping.layers || {})) {
        if (sel === null) continue;
        if (typeof sel !== 'string') throw new Error(`the layer ${path} carries a ruling (${JSON.stringify(sel)}): a governed mapping rules in its waivers`);
        // the second of two layers at one path is `#2`, as the store spells it, under that path where the store keeps
        // it; where one of them is hidden in some variant the store keeps both under the plain path, in tree order
        // (x, x_2, …), and `#N` takes the N-th
        const nth = /^(.*)#(\d+)$/.exec(path), named = t.mapping.layers || {};
        // (in that order only where each id's number says its place: ids no number tells apart, a Button and the one a
        // boolean adds, are refused, never put in the alphabet's order)
        const rank = (x) => +(x.match(/_(\d+)$/) || [0, 1])[1];
        const order = (xs) => (new Set(xs.map(rank)).size === xs.length ? [...xs].sort((a, c) => rank(a) - rank(c)) : null);
        // (a path narrowed to one is that one; else it and its `#N` take their places in one pool, every id the store keeps
        // at the plain path, so a part of them is never ordered where the whole says no order)
        const direct = left.get(path) || [];
        const pool = idsAt(nth ? nth[1] : path) || [], all = order(pool);
        const byPlace = direct.length !== 1 && pool.length > 1 && (nth || `${path}#2` in named);
        // (where to-markup left two namesakes one path, it says why: `unnumbered`)
        const why = ((t.mapping.unnumbered || {})[nth ? nth[1] : path]) ? `: ${t.mapping.unnumbered[nth ? nth[1] : path]}` : '';
        if (byPlace && !all) throw new Error(`the layer ${path} is one of ${pool.join(', ')}, whose ids say no order to number them by${why}`);
        const ids = direct.length === 1 ? direct : byPlace ? [all[nth ? +nth[2] - 1 : 0]].filter(Boolean) : nth ? [] : direct;
        // a layer inside another component's instance (Feedback message > Icon) is that component's, compared in its
        // own audit: the contract draws the instance, not its insides. Its nearest stored ancestor is said here, and
        // held to being an instance once the contract is open; any other missing layer is refused
        const ups = path.split(' > ').slice(0, -1).map((_, i, a) => a.slice(0, i + 1).join(' > ')).reverse();
        const up = ups.find((u) => (b.ids[u] || []).length === 1);
        if (!ids.length && up) { skipped.push({ path, up: b.ids[up][0] }); continue; }
        if (ids.length !== 1) throw new Error(`the layer ${path} is ${ids.length ? `several elements of the design (${ids.join(', ')})${why}` : 'no layer of the design'}`);
        // (two paths that come to one element with two selectors: one of them would be read in silence over the other)
        if (out[ids[0]] && out[ids[0]].selector !== at(sel)) throw new Error(`the layer ${path} is ${ids[0]}, which another mapped layer already is, by another selector`);
        out[ids[0]] = { selector: at(sel) };
      }
      if (t.mapping.root && !out.root) out.root = { selector: at(t.mapping.root) };
      return out;
    },
  };
}

/* A host that declares no props (a site's fragments): the mapping's `controls`, as a story's controls read. With none
   listed, a component whose stored spec says its Figma props are none (`props`, the spec's own field: one missing is
   not known, so null), an illustration, has the empty API, `declared: 'none'`: nothing to list, and the code's own
   props, if any, not read (said as such, never as none). One whose Figma props are slots alone (a menu the code fills
   from a list of items, looping a placed component) has each slot as content the host draws at its own (`placed`, no
   stand-in: what it draws given nothing is the slot's content), `declared: 'slots'`; else null. */
export function controlsApi(controls, props = null) {
  const isSlotProp = (v) => v === 'SLOT' || (!!v && typeof v === 'object' && v.type === 'SLOT');
  if ((!controls || !Object.keys(controls).length) && props && typeof props === 'object' && Object.keys(props).length && Object.values(props).every(isSlotProp)) {
    return { declared: 'slots', args: {}, argTypes: Object.fromEntries(Object.keys(props).map((k) => [argId(k), { control: 'slot', placed: true }])) };
  }
  if (!controls || !Object.keys(controls).length) return props && typeof props === 'object' && !Object.keys(props).length ? { declared: 'none', args: {}, argTypes: {} } : null;
  return { declared: true, args: Object.fromEntries(Object.entries(controls).map(([k, x]) => [k, x.default])),
    argTypes: Object.fromEntries(Object.entries(controls).map(([k, x]) => [k, { options: x.options || null, control: x.options ? 'select' : x.type, default: x.default }])) };
}

export async function governedSource(project, name) {
  const { bridge } = req('./derive.cjs');
  const X = await import('../parity/external.mjs');
  const { session } = await import('../parity/session.mjs');
  const { valueOf } = req('../snapshot/tokens.cjs');
  const t = project.targets.find((x) => x.kind === 'component' && (x.folder === name || x.name === name));
  // (a contract the project keeps with no mapping, a graphic drawn as an asset: a finding about that component, said
  // beside it as a refusal, never a broken run that stops the leg after three in a row)
  if (!t) throw Object.assign(new Error(`${name}: not in ${project.config.project}'s parity mappings: give its folder a parity.mjs to read it from code`), { refusal: true, kind: 'no-mapping' });
  const lib = project.lib;
  // a governed run measures every tier; a contract is read in the first, as the project lists them
  const tier = project.parity.tiers[0];
  const host = project.parity.host.kind;
  const container = host === 'storybook' ? '#storybook-root' : '[data-parity="c"]';
  const spec = req('../snapshot/store.cjs').readSpec(project.paths.components, t.folder, { compact: true });
  if (!spec) throw Object.assign(new Error(project.paths.components ? `${name}: no stored spec at ${path.join(project.paths.components, t.folder, 'figma.json')} — take a snapshot` : `${name}: the project's config names no components folder (paths.components), so no spec can be read`), { usage: true });
  const b = bridge(spec);
  const G = governedReading(t, b, { stateAxis: lib.tokens && lib.tokens.stateAxis, container });
  let elements;
  try { elements = G.elements(); } catch (e) { throw Object.assign(new Error(`${name}'s mapping: ${e.message}`), { usage: true }); }
  if (!Object.keys(elements).length) throw Object.assign(new Error(`${name}'s mapping places no element (no \`root\`, no \`layers\`): nothing to read the code from`), { usage: true });
  const api = host === 'storybook' ? null : controlsApi(t.mapping.controls, spec.props);
  if (host !== 'storybook' && !api) {
    const figma = spec.props && typeof spec.props === 'object' ? Object.keys(spec.props) : null;
    throw Object.assign(new Error(`${name}: the ${host} host declares no props, and the mapping lists no \`controls\`${figma ? `, where Figma gives it ${figma.join(', ')}` : ', and its spec has no `props` field to say it has none (snapshot it again)'} — add \`controls\` to the mapping, so the code's props can be read`), { usage: true });
  }
  const S = await session(project, { app: false });
  const tab = await S.acquire();
  const tokens = project.snapshot;
  // a tab's own page: whether Storybook's story is open on it, and whether a state was forced there, so one tab never
  // takes another's for its own (fork, below, reads on more tabs of this session's pool)
  const renderOn = (tab) => {
    let opened = false, forced = false;
    return async (all, { reload = false } = {}) => {
      const { __state, ...args } = all;
      // the story already on screen takes new args through Storybook's own channel, with no reload of the preview
      // (a reload is most of a read: avatar's 600 reads took 2 minutes); a forced pointer state, before or now, reloads,
      // as a forced state would outlive the args it was forced for; so does a slot's stand-in
      const at = src.pseudoOf[__state];
      if (host === 'storybook' && opened && !forced && !reload && !(at && at.on)) {
        if (await argsInPlace(tab, args, name)) return;
      }
      forced = !!(at && at.on) || reload;
      opened = host === 'storybook';
      if (host === 'storybook') await S.PAGE.open(tab, { storyId: t.mapping.storyId, args, tier });
      else await S.PAGE.open(tab, [{ key: 'c', html: await S.PAGE.fragment(t.name, Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined))) }], { tier, viewport: [project.limits.viewportWidth, project.limits.componentWindowHeight] });
      await forceAt(tab, src.pseudoOf[__state]);
    };
  };
  const src = {
    governed: true, label: project.config.project, tab, lib, repo: project.repo, out: project.where.parity, mode: tier, tokens,
    // (the component's own parity mapping: what its markup holds, to-code ringSettings)
    mapping: t.mapping,
    value: (x) => (typeof x === 'string' ? valueOf(tokens, x, tier) ?? x : x),
    textStyle: (n) => (tokens.textStyles || []).find((x) => x.name === n),
    components: project.paths.components, story: t.mapping.storyId || t.name, container,
    m: { story: t.mapping.storyId || t.name, axes: t.mapping.axes }, root: t.mapping.root || null, pseudoOf: G.pseudoOf,
    // another component of the library inside this one, by the project's instance pattern (parity.instance)
    instanceOf: (slug) => (project.parity.instance ? project.parity.instance.replace(/\{(?:slug|Name)\}/, slug) : null),
    instancePattern: project.parity.instance ? (await import('../parity/pair.mjs')).rootPattern(project.parity.instance) : null,
    // another component's layers, by its folder: each contract element's selector, as its own mapping places it
    partsOf: sourceParts(project, 'governed', false, (slug) => { const x = project.targets.find((y) => y.kind === 'component' && y.folder === slug); return x && x.mapping ? x : null; }),
    // another component's mapping axes, by its folder: the props an instance of it is drawn at
    axesOf: (slug) => { const x = project.targets.find((y) => y.kind === 'component' && y.folder === slug); return x && x.mapping ? x.mapping.axes || null : null; },
    // its mapping's named combinations (Inverse=True, Feedback=Neutral → { inverse: true }), where it lists them instead of axes
    combosOf: (slug) => combosFor(project.targets.find((y) => y.kind === 'component' && y.folder === slug)),
    // its contract's defaults, by the contract's own keys (defaultsByArg): a governed mapping lists args only for the values
    // that ask for some, never the arg and spelling its code gives the default, so one naming an arg otherwise never
    // matches and restStated reads no enum there (fails safe, no guess)
    defaultsOf: (slug, fc) => defaultsByArg(fc),
    render: renderOn(tab),
    // the same source on another tab of the pool, its own page and its own pointer state: what a read beside others is
    // given (readInOrder)
    fork: async () => { const t2 = await S.acquire(); return { ...src, tab: t2, levelsAsked: undefined, render: renderOn(t2) }; },
    api: async () => api || S.PAGE.api(tab),
    elements: async () => elements,
    // the mapping's joins, and the engine's one rule (effectiveProps) for a prop the mapping's variants do not move (a text)
    joins: (figma, argTypes, g = G.joins(figma, variantDefaults(figma))) => ({ twice: g.twice, map: { props: renamedJoins(X.effectiveProps(figma, g.props, Object.fromEntries(Object.keys(argTypes).map((k) => [k, {}])), argTypes, lib.codeProfile || {}), argTypes, figma.props) }, code: argTypes, framework: null, fw: lib.codeProfile || {} }),
    argsOf: (all) => G.argsOf(all) || {},
    close: () => S.close(),
  };
  return src;
}

/* A story's args changed in place, through Storybook's channel, instead of a reload (`args` the read's, an arg left unset
   undefined): Storybook's word that it drew, then the fonts and its pictures (hosts.mjs imagesAnswered, failing at its
   cap). False where the change cannot be made in place (an option no arg names, a starting value (default…) moved, a boolean moved between unset and set, no word in 3 s, its error screen), so
   the caller reloads, which redraws whole. Tested by test-from-code.mjs. */
export async function argsInPlace(tab, args, name) {
  const { call } = await import('../shared/cdp.mjs');
  // an arg left unset (where the component's own default draws) is a word on its way in, as JSON drops undefined
  const UNSET = '\u0000unset';
  const ok = await call(tab, async (a) => {
    const UNSET = '\u0000unset';
    try {
    const p = window.__STORYBOOK_PREVIEW__, r = p && p.currentRender;
    if (!r || !r.story) return false;
    const init = r.story.initialArgs || {};
    const rendered = () => new Promise((res) => { const f = () => { p.channel.off('storyRendered', f); res(true); }; p.channel.on('storyRendered', f); setTimeout(() => res(false), 3000); });
    // this read's args, and the story's own for every other arg now away from it: one render, not a reset and an update
    const now = p.storyStoreValue.args.get(r.id) || {}, same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
    // as the address's args are typed: a contract's value is a word, which Storybook turns into the option it
    // names (24, false) on the way in from the address and not from the channel; one no option names reloads
    const want = {};
    for (const [k, v1] of Object.entries(a)) {
      const v0 = v1 === UNSET ? undefined : v1;
      const t = r.story.argTypes[k] || {}, ty = t.type && t.type.name;
      let v = v0;
      if (typeof v === 'string' && t.options && t.options.length) { const o = t.options.find((x) => String(x) === v); if (o === undefined) return false; v = o; }
      else if (typeof v === 'string' && ty === 'number') v = Number(v);
      else if (typeof v === 'string' && ty === 'boolean') v = v === 'true';
      want[k] = v;
    }
    for (const k of new Set([...Object.keys(now), ...Object.keys(init)])) if (!(k in want) && !same(now[k], init[k])) want[k] = init[k];
    const moved = Object.fromEntries(Object.entries(want).filter(([k, v]) => !same(v, now[k])));
    // (a starting value, React's defaultChecked or defaultValue, is taken once, when the component mounts: changed in
    // place, set or unset, the element keeps the last render's, so only a reload draws it (a radio read checked where it
    // was not, 2026-12-04))
    if (Object.keys(moved).some((k) => /^default[A-Z]/.test(k))) return false;
    // (and a boolean moved between unset and set: checked set, then left unset, turns a controlled input uncontrolled,
    // and React leaves it as it was)
    if (Object.entries(moved).some(([k, v]) => (v === undefined && typeof now[k] === 'boolean') || (now[k] === undefined && typeof v === 'boolean'))) return false;
    // Storybook's own word that the story drew, some 100 ms after the DOM first changes: a wait for the DOM to
    // change and hold still read the last args (avatar's teal as cyan) one run in four, whatever it watched
    let done = Promise.resolve(true);
    if (Object.keys(moved).length) { done = rendered(); p.channel.emit('updateStoryArgs', { storyId: r.id, updatedArgs: moved }); }
    const drawn = await done;
    // drawn, not Storybook's error screen (the reload's open refuses that too)
    if (!drawn || !document.body.classList.contains('sb-show-main')) return false;
    // and what the reload's settle waits for, the fonts and the pictures the browser is loading (a new src), below by
    // the settle's own rules (hosts.mjs fontsAnswered, imagesAnswered)
    // a reload draws the new args at rest; a change of args starts the CSS transitions between them
    // (chip's colours read mid-way, as no token), so they are run to their end
    for (const x of document.getAnimations()) if (x instanceof CSSTransition) x.finish();
    // and React keeps the elements, with the ids the walk stamped on them for the last read (chip's
    // label read as its own child), so they go, as a reload would take them
    for (const n of document.querySelectorAll('[data-figma-id], [data-figma-text], [data-contract-id], [data-contract-up], [data-contract-turn]')) for (const k of ['data-figma-id', 'data-figma-text', 'data-contract-id', 'data-contract-up', 'data-contract-turn']) n.removeAttribute(k);
    // and focus goes, as the reload's settle takes it
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    return true;
    } catch { return false; }
  }, Object.fromEntries(Object.entries(args).map(([k, v]) => [k, v === undefined ? UNSET : v]))).catch(() => false);
  if (ok) { const H = await import('../parity/hosts.mjs'); await H.fontsAnswered(tab, `${name}, its args changed in place`); await H.imagesAnswered(tab, `${name}, its args changed in place`); }
  return ok;
}

/* Slots filled through Storybook's channel (`args`, each a stand-in word): the story's word that it drew, 3 s at most;
   then the words of those in `wait` looked for, 5 s at most. One still missing is taken as a slot the story does not draw
   there only where the page holds still for 500 ms with no request in flight (the tab's network events, from before the
   args went in; a beacon, an event stream or a socket aside) and none starting; otherwise, and where the story never says it drew, the read stops (ReadStopped).
   Returns the slots whose words the page does not show. Tested by test-from-code.mjs. */
export async function slotsDrawn(tab, args, wait) {
  const { call } = await import('../shared/cdp.mjs');
  const { ReadStopped } = await import('../parity/hosts.mjs');
  if (!tab.on) throw new Error('slotsDrawn needs a tab that reports its network events (shared/cdp.mjs attach)');
  const flying = new Set();
  let started = 0;
  // (a beacon, an event stream or a socket stays open for good, and draws no slot: not counted)
  const lasting = new Set(['Ping', 'EventSource', 'WebSocket']);
  const offs = [tab.on('Network.requestWillBeSent', (x) => { if (lasting.has(x.type)) return; flying.add(x.requestId); started++; }), tab.on('Network.loadingFinished', (x) => flying.delete(x.requestId)), tab.on('Network.loadingFailed', (x) => flying.delete(x.requestId))];
  const shown = () => call(tab, (a) => Object.keys(a).filter((k) => !document.body.textContent.includes(a[k])), args);
  try {
    const r = await call(tab, async ([args, wait]) => {
      const p = window.__STORYBOOK_PREVIEW__;
      // a slot not drawn before may draw at these props: Storybook's word that it drew is waited for, 3 s at most
      const drew = new Promise((res) => { const f = () => { p.channel.off('storyRendered', f); res(true); }; p.channel.on('storyRendered', f); setTimeout(() => res(false), 3000); });
      p.channel.emit('updateStoryArgs', { storyId: p.currentRender.id, updatedArgs: args });
      if (!(await drew)) return { silent: true };
      const out = () => Object.keys(args).filter((k) => !document.body.textContent.includes(args[k]));
      for (let i = 0; i < 100; i++) { if (out().every((k) => !wait.includes(k))) return { done: true }; await new Promise((r) => setTimeout(r, 50)); }
      return { late: out().filter((k) => wait.includes(k)) };
    }, [args, wait]);
    if (r.silent) throw new ReadStopped('the slot args', 'Storybook did not say the story drew within 3 s');
    if (r.done) return await shown();
    // (the page held still and quiet on the network for 500 ms, 3 s at most)
    const before = started, busy = flying.size;
    const still = await call(tab, () => new Promise((res) => { let t; const end = (v) => { ob.disconnect(); clearTimeout(t); clearTimeout(cap); res(v); }; const ob = new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => end(true), 500); }); ob.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true }); t = setTimeout(() => end(true), 500); const cap = setTimeout(() => end(false), 3000); }));
    if (!still || busy || flying.size || started !== before) throw new ReadStopped(`a slot (${r.late.join(', ')})`, `it had not drawn 5 s after the story drew, and the page was still ${!still ? 'changing' : 'loading'}`);
    return await shown();
  } finally { for (const off of offs) off(); }
}

/* Whether part `id` of contract `c` (its entry `e` as the second reading has it), an instance of a component no library
   holds, is an icon (glyphsDown's `ownIcon`): one of the project's own icons in `library` (to-markup ownIconOf, its
   variants' swaps counted), or one the design draws one lone graphic in, in its anatomy or a variant's add (the glyph
   whose colour the first reading took up onto the instance: to-figma's glyph). Tested by test-from-code.mjs. */
export function mainlessIcon(c, id, e, library) {
  const lone = (A) => { const ks = Object.keys(A || {}).filter((k) => k.startsWith(`${id}/`)); return ks.length === 1 && A[ks[0]].parent === id && A[ks[0]].kind === 'graphic'; };
  return ownIconOf({ ...c, anatomy: { ...c.anatomy, [id]: e } }, id, library) != null || [c.anatomy, ...(c.variants || []).map((v) => v.add)].some(lone);
}

/* The second trip's contract with an icon's colour, said on the instance as the first reading compares it, back on the
   one glyph inside, as the design says it and as the sheet writes it (to-figma's glyph, undone): `anatomy` and each
   variant's add and set, changed in place, beside `mainOf`, the library's mains. A colour `design`, the component's own
   contract, states on the instance itself, and on no part inside it, is that instance's fill, and stays there.
   Tested by test-from-code.mjs. */
export function glyphsDown(anatomy, variants, mainOf, props = {}, valueOf = () => undefined, ownIcon = () => false, design = null) {
  // (a token's values, one per mode the page can be drawn in: `valueOf` may say one or a list; two tokens are one colour
  // only where they match in every mode, never in one by coincidence)
  const valuesOf = (x) => { const v = valueOf(x); return v === undefined ? undefined : [].concat(v); };
  const opened = variants.flatMap((v) => Object.keys(v.add || {}));
  // (keyed as the main names its one glyph; an icon the library holds no contract for (`ownIcon` says which: the
  // caller's, selfSource), as the snapshot names an icon's vector, `icon`: the sheet writes the colour whatever the key.
  // Any other component no library holds is drawn closed, a mark of its name, never an icon (to-markup's
  // unread-library), so a colour on it is its own: moved down, the mark drew it in currentColor on an empty glyph. A main
  // that is anything but its root and that one glyph is left as read: a colour on its instance cannot be told from a
  // fill of its own)
  const glyphOf = (id, e, scope) => {
    // (a part inside it, here or added by a variant: it is open, and its glyph is read as it is)
    if (!e || e.kind !== 'instance' || [...Object.keys(scope), ...opened].some((k) => k.startsWith(`${id}/`))) return null;
    const m = mainOf(e.component, e.key);
    if (!m) return ownIcon(id, e) ? [`${id}/icon`, {}] : null;
    const rest = Object.entries(m.anatomy).filter(([k]) => k !== 'root');
    if (rest.length !== 1 || rest[0][1].kind !== 'graphic' || rest[0][1].parent !== 'root') return null;
    // (the main's glyph whole, its colour too where the instance says none, so the sheet finds nothing of it
    // overridden but the colour)
    const { parent: _, ...g } = rest[0][1];
    return [`${id}/${g.name ? camel(g.name) : rest[0][0]}`, g, m, rest[0][0]];
  };
  // whether a colour read on the instance (`colour`, undefined where it says none) is its glyph's, at the instance's props
  // there (`w`, a variant's own where it sets them): a main whose root paints nothing there colours only its glyph, so
  // it is; one whose root paints (an avatar's surface, an icon tile's) has two colours an instance can override, so it is
  // the glyph's only where it is the glyph's own colour there and not the root's; any other is left as read (§D 15).
  // Painting nothing: none, or a colour or a token valued clear (readCleared's painted)
  // (a token paints nothing only where it is clear in every mode)
  const paints = (v) => { const vs = typeof v === 'string' && valuesOf(v); return typeof v === 'string' && v !== CLEARED && !clearValue(v) && !(vs && vs.every((x) => clearValue(x))); };
  // (by the values each resolves to where the snapshot has them, the same in every mode, so an alias of the glyph's
  // token is the glyph's, and two tokens alike in one mode only are two colours)
  const key = (x) => { const vs = valuesOf(x); return vs && vs.some((y) => y !== undefined) ? JSON.stringify(vs) : undefined; };
  const is = (a, b) => a === b || (key(a) !== undefined && key(a) === key(b));
  // (a box filled behind its one shape, a system bar's behind its handle, reads as an icon coloured does: a main whose
  // root paints nothing, a colour on its instance. Only the design tells them apart; one it states on both, or on
  // neither, is decided by the main as before)
  const states = (at, colour) => !!design && [design.anatomy, ...(design.variants || []).map((v) => v.add)].some((A) => Object.entries(A || {}).some(([k, e]) => at(k) && e && e.background != null && is(colour, e.background)))
    || !!design && (design.variants || []).some((v) => Object.entries(v.set || {}).some(([k, x]) => k.endsWith('.background') && at(k.slice(0, -'.background'.length)) && x != null && is(colour, x)));
  const glyphs = (id, m, gk, w, colour) => {
    if (!m) return true;
    if (colour != null && states((k) => k === id, colour) && !states((k) => k.startsWith(`${id}/`), colour)) return false;
    const A = atProps(m, w || {}), fill = A.root && A.root.background;
    if (!paints(fill)) return true;
    const own = A[gk] && A[gk].background;
    return colour != null && is(colour, own) && !is(colour, fill);
  };
  // the props a variant places the instance at, where it sets them (its set's, else its add's), else the scope's (`w`)
  const setAt = (v, id, w) => (`${id}.with` in v.set ? v.set[`${id}.with`] : ((v.add || {})[id] || {}).with ?? w);
  // a glyph for every instance a colour lands on (its own, or a variant's set), so a set has a part to land on
  // (or one a scope colours, the anatomy's or a variant's that adds it: where another adds it with no colour, its glyph
  // is added there too with none, so the colour another scope gave it does not stay on it, and to-code draws the
  // drawing's own colour there: drawn's markColours)
  // (the props the instance is placed at where a variant does not set them: the base's, the anatomy's own as read; with
  // no instance there, the adds' where they all agree, else the main's defaults (a set-only variant beside adds at
  // different props has no one base, and is never decided by whichever add came last); an add's own variant is decided
  // at its add's, setAt. Alike where a scope's colour is decided and where a variant's set is moved)
  const baseWith = (id) => {
    if (scopes[0][1][id]) return scopes[0][1][id].with;
    const ws = [...new Set(scopes.slice(1).filter(([, as]) => as[id]).map(([, as]) => JSON.stringify(as[id].with ?? null)))];
    return ws.length === 1 ? JSON.parse(ws[0]) ?? undefined : undefined;
  };
  const down = (scope) => {
    const keys = {};
    for (const [id, e] of Object.entries(scope)) {
      const g = glyphOf(id, e, scope);
      if (!g) continue;
      const [key, own, m, gk] = g;
      // (each colour decided at its own scope's props: the glyph is made where any scope's colour is its glyph's, this
      // one's, another add's or a variant's set; where this one's is not, it stays on the instance and the glyph has none)
      const here = e.background != null && glyphs(id, m, gk, e.with, e.background);
      const elsewhere = scopes.some(([s, as]) => s !== scope && as[id] && as[id].background != null && glyphs(id, m, gk, as[id].with, as[id].background))
        || variants.some((v) => v.set && `${id}.background` in v.set && glyphs(id, m, gk, setAt(v, id, baseWith(id)), v.set[`${id}.background`]));
      if (!here && !elsewhere) continue;
      mainsOf[id] = [m, gk, baseWith(id)];
      keys[id] = key;
      const { background: read, ...kept } = e, background = here ? read : undefined, rest = here ? kept : e;
      // (a scope that leaves it no colour, where another colours it, leaves the glyph none too: the main's own colour
      // there is its drawing's own, which to-code's drawn says on the mark's rule, never an override on the part's; only
      // a drawing an instance swap takes, swappedDrawing, the one to-code draws so: any other keeps the main's colour)
      const { background: _own, collections: _cols, ...bare } = own;
      const strip = background == null && swappedDrawing({ props }, id, e, mainOf);
      scope[id] = rest; scope[key] = { kind: 'graphic', order: 0, ...(strip ? bare : own), parent: id, ...(background != null && { background }) };
    }
    return keys;
  };
  // (each scope as read, before down moves any colour out of it)
  const scopes = [anatomy, ...variants.map((v) => v.add).filter(Boolean)].map((s) => [s, { ...s }]);
  const mainsOf = {};
  const keys = down(anatomy);
  for (const v of variants) if (v.add) Object.assign(keys, down(v.add));
  // (a variant's colour, at the props that variant places the instance at, where it sets them)
  for (const [id, key] of Object.entries(keys)) {
    const [m, gk, w] = mainsOf[id];
    // (each variant's colour decided before any is moved, so another's set that stays on the instance is seen as read)
    const decided = variants.filter((v) => v.set && `${id}.background` in v.set).map((v) => [v, glyphs(id, m, gk, setAt(v, id, w), v.set[`${id}.background`])]);
    for (const [v, moves] of decided) {
      if (!moves) continue;
      const at = setAt(v, id, w);
      v.set[`${key}.background`] = v.set[`${id}.background`];
      // (where a scope, or another variant's set that can hold with this one (compatible), keeps a colour on the instance,
      // the variant's own there is replaced, never deleted, or the instance would paint that colour under the glyph's: the
      // root's own fill at the variant's props, else none, as to-code writes a contract's none)
      const kept = scopes.some(([s]) => s[id] && s[id].background != null) || decided.some(([u, um]) => u !== v && !um && compatible(u, v));
      if (!kept) { delete v.set[`${id}.background`]; continue; }
      const fill = m && (atProps(m, at || {}).root || {}).background;
      v.set[`${id}.background`] = paints(fill) ? fill : CLEARED;
    }
  }
}
/*
 * The library as the toolkit itself renders it (--self): each component's web component and sheet, from its contract,
 * on site.mjs's page, with no project code. Read like a governed mapping (governedReading over to-markup's toParity),
 * so what differs from the contract here is the toolkit's own translation loss; what differs only against the
 * project's code is the project's. Its readings go to <home>/round-trip/self/from-code/, which eval.mjs's self leg reads.
 */
async function selfSource(project, name, { second = false, shared = null } = {}) {
  // the sheet, the markup and the mapping written under the library's own settings, the ones the reading reads under
  const settingsOf = librarySettings(project.paths.components);
  const { bridge } = req('./derive.cjs');
  const X = await import('../parity/external.mjs');
  const { expand } = await import('../parity/project.mjs');
  const { rootPattern } = await import('../parity/pair.mjs');
  const { contracts } = await import('./official.mjs');
  const { propsOf, withProjectIcons } = await import('./to-markup.mjs');
  const { selfSiteFiles, selfMapping, closureOf, drawnAll, ELEMENT } = await import('./site.mjs'), served_ = await import('./served.mjs'), { facesMissing } = served_, { facesOf } = await import('./faces.mjs');
  const cdp = await import('../shared/cdp.mjs'), { pool, navigate, call, waitFor, media } = cdp;
  // one page served and one Chrome per reading, launched at its first need, its forks' windows opened in them (fork,
  // below); live() keeps its text, which the read cache keys by
  const once = (f) => { let p = null; return () => (p ||= f()); };
  const serveSite = shared ? shared.serveSite : once(() => served_.serveSite(files)), launch = shared ? shared.launch : once(() => cdp.launch({}));
  const { schemeOf } = await import('../parity/hosts.mjs');
  const { valueOf } = req('../snapshot/tokens.cjs');
  const store = req('../snapshot/store.cjs');
  const where = project.where;
  // (the project's own icons drawn in place, each stored SVG under its mark, as the web components' generator draws them:
  // to-markup withProjectIcons)
  const library = withProjectIcons(contractLibrary(contracts(where).map(({ folder, contract }) => [folder, contract])), where, { framework: 'web-components' });
  let c = Object.values(library).find((x) => x.folder === name);
  if (!c) throw Object.assign(new Error(`${name}: no contract for it in ${project.config.project}`), { usage: true });
  // --second: the round trip again, from what the first came back as (round-trip/self/from-code), so what a second
  // trip changes is the translation not settling (idempotence); the reader and its design stay the same. Only what the
  // first trip built is taken (its anatomy and variants): its props keep the contract's (their Figma values, which
  // booleans are axes, what is invalid, when a part shows), since the reading's are said in Figma's convention and the
  // render pairs each variant with the spec by them; the props are the self leg's to measure
  if (second) {
    let first = null;
    try { first = JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', 'self', 'from-code', `${name}.json`), 'utf8')).asFigma; } catch { /* below */ }
    if (!first) { let taken = {}; try { taken = JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', 'taken.json'), 'utf8')); } catch { /* none taken */ } throw noFirstReading(name, taken); }
    // (a string with no default draws its layer's words in the design: the reading binds the layer to it, so the words
    // are the design's, kept as its default)
    const props = Object.fromEntries(Object.entries(c.props || {}).map(([k, p]) => { const t = p.type === 'string' && p.default == null && (c.anatomy[(p.sets || [])[0]] || {}).content; return [k, typeof t === 'string' && !/^\{.+\}$/.test(t) ? { ...p, default: t } : p]; }));
    // (an icon's colour back on its one glyph: glyphsDown)
    const mainOf = req('./derive.cjs').byComponentName(Object.values(library));
    const anatomy = { ...placedLooks(first.anatomy, mainOf) }, variants = inDesignStates(JSON.parse(JSON.stringify(first.variants || [])), first, c);
    for (const v of variants) if (v.add) v.add = placedLooks(v.add, mainOf, { ...anatomy, ...v.add }, v.set || {});
    // (a token's value in every mode: each tier the page is measured in and each mode any collection holds, so two
    // tokens alike in light and apart in dark are two colours)
    const modes = [...new Set([...project.parity.tiers, ...Object.values((project.snapshot && project.snapshot.collections) || {}).flatMap((e) => e.modes || [])].map((m) => String(m).toLowerCase()))];
    glyphsDown(anatomy, variants, mainOf, c.props, (x) => { const vs = modes.map((m) => valueOf(project.snapshot, x, m)); return vs.some((v) => v !== undefined) ? vs : undefined; }, (id, e) => mainlessIcon(c, id, e, library), c);
    const held = Object.keys(library).find((k) => library[k] === c);
    c = library[held] = { ...c, props, anatomy, variants };
    libraryChanged(library);
  }
  // the toolkit's page names its parts and instances its own way (data-part, ds-<folder>): none of the project's code
  // settings (its framework's components, part and icon classes, code profile) apply to it
  const lib = { ...project.lib, frameworkComponents: {}, code: {}, frameworkProfile: null, codeProfile: {} };
  const tier = project.parity.tiers[0], container = '[data-parity="c"]';
  // to-markup's mapping, its rulings (a layer another instance draws, a slot's sample, a pointer-only part) left out
  // as a governed mapping keeps them in its waivers: what is not placed is not read
  // (drawn once per contract: a placed component's is asked for its paths and again for its ids)
  const drawnMappings = new Map(), drawnMapping = (x) => { if (!drawnMappings.has(x)) drawnMappings.set(x, selfMapping(x, { library, settings: settingsOf(x.folder) })); return drawnMappings.get(x); };
  const mappingOf = (x) => { const m = drawnMapping(x); return { ...m, layers: Object.fromEntries(Object.entries(m.layers).filter(([, s]) => typeof s === 'string')) }; };
  const targetOf = (x) => { const mapping = mappingOf(x); return { mapping, variants: expand(mapping, store.readSpec(project.paths.components, x.folder, { compact: true }).variants, project.parity.variants) }; };
  const t = targetOf(c);
  const b = bridge(store.readSpec(project.paths.components, name, { compact: true }));
  const G = governedReading(t, b, { stateAxis: lib.tokens && lib.tokens.stateAxis, container });
  // each pointer state forced on the placed components the design passes one of their own at that combination too
  // (forwardedAt), found by the markup's own selector for that part; one forced at live renders that matched at none is
  // refused at close, never skipped in silence (a stale selector)
  const forwardMain = req('./derive.cjs').byComponentName(Object.values(library)), forwardSel = partsById(() => drawnMapping(c), container) || {};
  const forwardPseudo = (main, v) => placedPseudo(main, v, settingsOf);
  // (shared with its forks, below: a selector is stale only where no window's render matched it)
  const forwardTried = shared ? shared.forwardTried : new Map();
  let elements;
  try { elements = G.elements(); } catch (e) { throw Object.assign(new Error(`${name}'s mapping from to-markup: ${e.message}`), { usage: true }); }
  // the tokens as the project's token build writes them (plain custom properties), and the project's own faces
  // (faces.mjs projectFaces): text in any other is refused at each render, never measured in the machine's
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
  const tokensCss = (where.paths.styles ? read(path.join(where.paths.styles, '_tokens.scss')) : '');
  if (!tokensCss) throw Object.assign(new Error(`${project.config.project}: no _tokens.scss under paths.styles to render the tokens with`), { usage: true });
  // only the component and what it places, with only the tokens their sheets reach (site.mjs selfSiteFiles): every
  // matched-styles answer matched the whole library's sheet and carried the whole tokens rule it inherits, 85 to 93% of
  // a reading's time (a library's text field's 553 KB an answer, 31 ms to 3)
  // (each text at Auto line height drawn at the px Figma draws it at, by the served face's own file, line-box.mjs: as
  // eval's self compare holds the reading to it)
  const faces = facesOf(where), lined = autoLinedLibrary(library, faces), files = selfSiteFiles(lined, name, { tokensCss, settingsOf, faces });
  // (the components that page serves, by folder: partsOf and swapPartsOf answer for these alone)
  const served = closureOf(library, [name]), servedAt = (slug) => (served.has(slug) ? Object.values(library).find((y) => y.folder === slug) : undefined);
  // the locale and time zone every tab is pinned to, as the parity engine pins its own (session.mjs envOf)
  const env = (await import('../parity/session.mjs')).envOf(project);
  // the page served and Chrome launched when a read first needs them: with the read cache, a reading whose every
  // answer is kept needs neither (read-cache.mjs)
  let site = null, browser = null, tab = null, owns = null;
  const forks = [];
  const live = async () => {
    if (tab) return tab;
    site = await serveSite(files);
    browser = await launch({});
    tab = await pool(browser.endpoint, env).acquire();
    // the tier's colour scheme, as the parity engine opens a page (hosts.mjs schemeOf): headless Chrome takes the
    // system's otherwise, and a Mac that turns dark at night read a library's dark tokens (a spinner's currentcolor as
    // text/subtle), and kept them in the read cache
    const scheme = schemeOf(tier, project.schemes);
    await media(tab, { 'prefers-color-scheme': scheme });
    if (!(await call(tab, (s) => matchMedia(`(prefers-color-scheme: ${s})`).matches, scheme))) throw new Error(`the toolkit's own page did not take the ${scheme} colour scheme`);
    return tab;
  };
  // the code's props as a story's controls say them: to-markup's own, at their defaults, a string's at its stand-in
  // (standIn), so a reading tells the words a prop gives from a literal equal to them
  // (under the library's settings, as its markup is written: which pointer states are the browser's, to-markup propsOf)
  const own = propsOf(c, library, undefined, settingsOf(c.folder)).filter((x) => x.type !== 'event');
  // a text entry's has-value is its input's, no prop of the markup's (to-markup folds it): the story says it as a
  // boolean that fills the value when on, so the reading has it under the design's name
  const { entryOf, entrySample } = await import('./to-code.mjs'), entry = entryOf(c), valueProp = entry && own.find((x) => x.type === 'value');
  const flag = valueProp && !own.some((x) => x.name === camel(entry.flag)) && { name: camel(entry.flag), on: entry.on, value: valueProp.name, sample: entrySample(c, entry) };
  const api = { args: { ...Object.fromEntries(own.map((x) => [x.name, x.type === 'string' ? standIn(x.default) : x.default])), ...(flag && { [flag.name]: !flag.on, [flag.value]: '' }) }, argTypes: { ...(flag && { [flag.name]: { control: 'boolean', type: 'boolean', default: !flag.on } }), ...Object.fromEntries(own.map((x) => [x.name, selfControl(x, flag)])) } };
  // the design's combination a render at these args draws, and the args with every text the reading leaves unsaid at its
  // stand-in (the markup's own default is the design's): each of the markup's props by its contract key, the has-value
  // flag by its own, the state by the design's value; what forwardedAt and drawnAsOf read
  // (selfPlan's: what a render at these args draws, read when it is asked, src.stateArg being set after)
  const planOf = (all) => selfPlan(all, { c, own, flag, entry, pseudoOf: src.pseudoOf, stateArg: src.stateArg,
    forwarded: (combo) => forwardedAt(c, combo, forwardMain, forwardPseudo).filter((x) => forwardSel[x.id]).map((x) => ({ selector: forwardSel[x.id], pseudo: x.pseudo })) });
  const tokens = project.snapshot;
  const src = {
    governed: true, self: true, label: project.config.project, tab, lib, repo: project.repo, out: path.join(where.projectDir, 'round-trip', second ? 'self2' : 'self'), mode: tier, tokens,
    // (on --second, the contract the markup was drawn from: the first reading's anatomy, for the names and rings it keeps)
    ...(second && { drawnFrom: c }),
    value: (x) => (typeof x === 'string' ? valueOf(tokens, x, tier) ?? x : x),
    textStyle: (n) => (tokens.textStyles || []).find((x) => x.name === n),
    components: project.paths.components, story: t.mapping.storyId, container, m: { story: t.mapping.storyId, axes: t.mapping.axes }, root: t.mapping.root, pseudoOf: G.pseudoOf,
    // whose sheet a rule of the page stands in: one sheet holds every component's (siteFiles' all.css), so by the text of
    // each, drawn as it was served
    sheetOwner: () => (owns ||= sheetOwner(files['all.css'], sheetsOf(files['all.css'], drawnAll(lined, { settingsOf, only: served })))),
    // what each served module says it draws (to-markup's export): the code's own word for the component
    figmaOf: (folder) => codeFigma(files[`components/${folder}/${folder}.js`]),
    instanceOf: (slug) => `${ELEMENT.prefix}${slug}`,
    instancePattern: rootPattern(`${ELEMENT.prefix}{slug}`),
    // (the one attribute to-markup carries a text prop bound to no layer in, under the naming it draws this page with:
    // propsOf `carried`; a project's own code states no such attribute, so none is read there)
    carriedAttr: (key) => propAttr(key, ELEMENT),
    // (only for a component the page serves, the one read and what it places (selfSiteFiles' closureOf): no other can be
    // met on it, and drawing every other one's mapping was nearly all of a reading the read cache answered whole, a
    // library's badge 106 of 114 s, 2026-12-17)
    partsOf: sourceParts(project, 'self', second, (slug) => { const x = servedAt(slug); return x ? targetOf(x) : null; }),
    // (a swap's layers alone by the writer's ids: a boolean keeps the lookup by stored paths, since a layer drawn is not
    // what the boolean says, where its host states it and a variant draws the layer anyway)
    swapPartsOf: (slug) => { const x = servedAt(slug); return x ? partsById(() => drawnMapping(x), container) : null; },
    // (each arg by the attribute its host carries it as: a prop renamed in code, Type as typeOption, keeps its own name
    // there, type="square", which is what a reading of the placed one finds: attrsByArg)
    axesOf: (slug) => { const x = Object.values(library).find((y) => y.folder === slug); return x ? attrsByArg(mappingOf(x).axes || null, propsOf(x, library, undefined, settingsOf(x.folder))) : null; },
    combosOf: () => null,
    // (its contract's defaults, by each arg as axesOf names it: defaultsByArg)
    defaultsOf: (slug, fc) => { const x = Object.values(library).find((y) => y.folder === slug); return defaultsByArg(fc, x ? propsOf(x, library) : []); },
    // each read on a clean page (render, below): a forced pointer state never outlives the args it was forced for
    statesAsArg: true,
    // the placed components a render at these args forces a pointer state of their own on (forwardedAt), each part id
    // with its pseudo-class: what render forced, and what the reading takes as that component's state (axisValueOf)
    // (and, where this one is at no pointer state, those the design gives one of their own that this one's sheet draws,
    // to-code's drawnAsOf, each with its selector: taken at that state only where the page shows it so, seenAs)
    forwardedOf(all) {
      const { combo, __state } = planOf(all);
      if (!src.pseudoOf[__state]) return drawnAsOf(c, { ...variantDefaults(c), ...combo }, forwardMain, settingsOf(c.folder), undefined, forwardPseudo).filter((x) => forwardSel[x.id]).map(({ id, pseudo }) => ({ id, pseudo, selector: forwardSel[id] }));
      return forwardedAt(c, combo, forwardMain, forwardPseudo).filter((x) => forwardSel[x.id]);
    },
    // (those of them the page draws as their pseudo-class does, drawnAsSeen: one question of the rendered page's, kept by
    // the read cache as any other)
    seenAs: (targets) => (src.cache ? src.cache.step('drawn-as', `${drawnAsSeen}\0${JSON.stringify(targets)}`, (t) => drawnAsSeen(t, targets)) : drawnAsSeen(src.tab, targets)),
    // (it gives the render's glyphs the project's faces lack, for the reading's notes: draw sets them)
    render: async (all) => { await src.draw(planOf(all)); return src.lacks; },
    // a render as planned (selfPlan): the args the story is given, the pointer state forced and the placed components
    // forced with it
    async draw({ args, at, also }) {
      // a page loaded once serves the next read, unless the last one left anything outside the stage (a popover on the
      // body): then it is loaded again, so nothing a read did reaches the next. A forced pointer state is let go instead
      // of reloading (shared/cdp.mjs releaseStates), before the next render goes in, so no ancestor still held hovered or
      // focused styles it: each reload cost about 1.5 s, the page and the
      // first matched styles after it (a dropdown read 184 of them, 1566 s to 283 s with the served page cut
      // down below, the same reading, 2026-11-22)
      const tab = await live();
      if (src.forced) { await (await import('../shared/cdp.mjs')).releaseStates(tab); src.forced = false; }
      if (!src.clean || !(await call(tab, pageReusable))) {
        await navigate(tab, `${site.url}index.html`);
        await waitFor(tab, '!!window.ready', { timeout: 10000 }).catch((e) => { throw new Error(`the toolkit's own page did not load: ${(tab.trouble || []).join('; ') || e.message}`); });
        await call(tab, () => { window.bodyAt = document.body.childElementCount; });
        src.clean = true;
      }
      if (at) src.forced = true;
      await call(tab, ([folder, a, theme]) => {
        document.documentElement.setAttribute('data-theme', theme);
        const s = document.createElement('section'); s.setAttribute('data-parity', 'c'); s.style.cssText = 'display:flow-root;inline-size:max-content;padding:24px';
        s.append(window.R[folder](Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined))));
        document.getElementById('stage').replaceChildren(s);
        return true;
      }, [name, args, String(tier).toLowerCase()]);
      // the stage drawn as a settle waits for any page: its fonts, its pictures, the stage's DOM quiet and its animations
      // run out, each failing at its cap (hosts.mjs), then the pointer state forced
      { const H = await import('../parity/hosts.mjs'), what = `${name} at ${JSON.stringify(args).slice(0, 120)}`; await H.fontsAnswered(tab, what); await H.imagesAnswered(tab, what);
        if (!(await H.quietUnder(tab, ['#stage']))) throw new H.ReadStopped(what, 'the stage was still changing after 3 s');
        await H.settled(tab, what); }
      const { missed } = await forceAt(tab, at, also);
      // (asked with the state held: a pointer state's rules can set another family)
      const unserved = await facesMissing(tab, container, faces, { own: isSlotMark });
      // (a glyph the project's faces lack is the project's, said on the reading, never refused: served.mjs facesMissing)
      src.lacks = unserved.lacks;
      // (a finding about the project's faces, exit 3, not a broken run: fonts are per component, and no number of them stops a run)
      if (unserved.length) throw Object.assign(new Error(`${name}: text the project's faces do not draw (an @font-face with a url() in a stylesheet snapshot.config.json's paths.stylesheets names, or, with none listed, in the stylesheet the site serves: styles.compiled, else its sass build's output), so not measured in this machine's: ${unserved.join('; ')}`), { refusal: true, kind: 'faces-unserved' });
      for (const { selector } of also) { const t = forwardTried.get(selector) || { tried: 0, hit: 0 }; t.tried++; if (!missed.includes(selector)) t.hit++; forwardTried.set(selector, t); }
    },
    api: async () => api,
    elements: async () => elements,
    joins: (figma, argTypes, g = G.joins(figma, variantDefaults(figma))) => ({ twice: g.twice, map: { props: renamedJoins(X.effectiveProps(figma, g.props, Object.fromEntries(Object.keys(argTypes).map((k) => [k, {}])), argTypes, lib.codeProfile || {}), argTypes, figma.props) }, code: argTypes, framework: null, fw: lib.codeProfile || {} }),
    argsOf: (all) => G.argsOf(all) || {},
    // the same reading on a window of its own in this reading's Chrome (its own page, pointer state and read cache
    // chain), for reads beside each other (readInOrder): what the run has learned of the state axis carried over
    fork: async () => {
      const f = await selfSource(project, name, { second, shared: { forwardTried, serveSite, launch, stats: src.cache && src.cache.stats } });
      Object.assign(f, { pseudoOf: src.pseudoOf, stateArg: src.stateArg });
      forks.push(f);
      return f;
    },
    close: async () => {
      for (const f of forks.splice(0)) await f.close();
      // (a fork's window goes with the Chrome, which the reading that launched it closes)
      if (shared) return;
      if (browser) await browser.close(); if (site) await site.close();
      const stale = [...forwardTried].filter(([, t]) => t.tried && !t.hit).map(([sel]) => sel);
      if (stale.length) throw new Error(`${name}: a placed component the design forwards a pointer state to matched no element at any render: ${stale.join(', ')}`);
    },
  };
  // (a Chrome whose version cannot be read cannot be keyed: read through it, keeping nothing)
  const chrome = (await import('../shared/cdp.mjs')).installedChrome();
  if (chrome == null && !cacheOff()) console.error(`${name}: the installed Chrome's version could not be read, so nothing is kept in the read cache`);
  if (cacheOff() || chrome == null) { src.tab = await live(); return src; }
  // the read cache (read-cache.mjs): the page's key, every render a combination of it, and every question put to the
  // page through a tab that answers from it
  const key = pageKey({ files, chrome, env: JSON.stringify(env), system: `${process.platform} ${(await import('node:os')).release()}`,
    // (how a render's args are worked out is not here: each render is kept by what it draws, planLabel)
    code: selfPageCode({ draw: src.draw, live, faces, scheme: schemeOf(tier, project.schemes), name, tier, container }) });
  // (an element's matched styles kept once by their content: every element inherits the tokens' :root rule)
  // (a fork's answers counted in the reading's own stats, said once in its cache line)
  const rec = recorder({ key, live, pool: (o) => Array.isArray(o.cssProperties), stats: shared ? shared.stats : undefined });
  const draw = src.draw, close = src.close;
  // each render kept by what it draws (selfPlan), so a contract change that alters it misses
  // (and what it lacks a question kept with it: a render the cache answers is never drawn, so draw sets nothing then)
  src.render = async (all) => { await cachedRender(rec, planOf, draw)(all); return rec.step('faces-lack', '', () => src.lacks); };
  src.tab = { evaluate: (expr) => rec.step('eval', expr, (t) => t.evaluate(expr)), send: (method, params) => rec.send(method, params) };
  src.cache = rec;
  src.close = async () => { await rec.close(); await close(); };
  return src;
}

/* Whether the placed component `m` (the instance `hid`'s, in `anatomy`) has the layer `id` inside it, matched as derive
   matches an instance's layers to its component's parts (placedMatch: by its address, else by parent, kind and order):
   at the instance's props, or at a variant's of the component, so a status icon another status shows stays its
   component's. One it has at none is the design's own, added in the instance, whose place derive keeps. Tested by
   test-from-code.mjs. */
export function statedIn(anatomy, hid, id, m, mainOf) {
  const { placedAs, placedMatch } = req('./derive.cjs');
  const inner = Object.fromEntries(Object.entries(anatomy).filter(([k]) => k.startsWith(`${hid}/`)).map(([k, r]) => [k.slice(hid.length + 1), r]));
  const rel = id.slice(hid.length + 1);
  // (a variant's props under Figma's names and values, as an instance states them)
  const figmaOf = (when) => Object.fromEntries(Object.entries(when || {}).map(([k, v]) => { const q = (m.props || {})[k] || {}, i = (q.values || []).indexOf(v);
    return [q.figma || k, q.type === 'enum' && q.figmaValues && i >= 0 ? q.figmaValues[i] : v]; }));
  const at = [anatomy[hid].with, ...(m.variants || []).map((v) => ({ ...(anatomy[hid].with || {}), ...figmaOf(v.when) }))];
  return at.some((w) => !!placedMatch(placedAs({ ...anatomy, [hid]: { ...anatomy[hid], with: w } }, hid, m, mainOf).M, inner)[rel]);
}

/* The layout a part of a reading has, for where its children sit (unplacedIn, outOfFlowIn): a placed instance's is its
   main's root at the props it is drawn at (`withOf`, by id, else its own `with`), as derive lays its insides out there,
   so a component whose root lays out a row at one value and places its parts absolutely at another is read at the one
   drawn; any other part's its own. Tested by test-from-code.mjs. */
export const placedLayoutOf = (mainOf, withOf = new Map()) => (u) => {
  if (u.kind !== 'instance') return u.layout;
  const m = mainOf(u.component, u.key);
  return m ? (atProps(m, withOf.get(u.id) || u.with || {}).root || {}).layout : undefined;
};

/* A part inside a placed component, in a box with no auto layout, sits where its component puts it: the design writes
   no place for it (derive.cjs, inInstance) and an instance cannot move it (Figma's help, "Apply changes to
   instances"), so none is read. A box with auto layout places its children by flow, as the design says it, and one
   placed absolutely inside it keeps its place there (derive keeps it, whatever holds the box). A placed component's own
   entry carries no layout: its main's root says it (`layoutOf`). A layer the placed component does not have (`mainOf`
   its contract: none of its parts matches it, derive's placedMatch) is the design's own, added in the instance, and
   placed by the design, as derive gives it its place (a state layer stretched over a handle). */
export function unplacedIn(raw, e, layoutOf = (u) => u.layout, mainOf = null) {
  const up = raw.find((r) => r.id === e.parent);
  const l = up && layoutOf(up);
  if (!up || (l && l.direction)) return false;
  // (another library's instance drawn open, the walk's `foreign`, is a frame of this component's: the design places
  // what is in it, an icon's glyph at its point, so the first such frame up ends the climb)
  for (let q = up; q; q = raw.find((r) => r.id === q.parent)) {
    if (typeof q.foreign === 'string') return false;
    if (q.kind !== 'instance') continue;
    const m = mainOf && e.id.startsWith(`${q.id}/`) && mainOf(q.component, q.key);
    return !m || statedIn(Object.fromEntries(raw.map((r) => [r.id, r])), q.id, e.id, m, mainOf);
  }
  return false;
}

/* Where each part sits in its parent, all four edges measured from the parent's box, as Figma measures x and y, each turn
   and mirror set aside (unturn): by part id. A host that draws no box (display: contents, a placed button's custom
   element around its <button>) is measured by the box it shows, its first child, as the parent is. Runs in the page
   (passed as source, `unturnSrc` and `turnSrc` unturn's and turnOf's); tested by test-from-code.mjs. */
/* The CSS properties a minimum or maximum is written in, each with the contract field it says (rules.mjs's sizes). */
export const BOUND_CSS = [['min-height', 'minHeight'], ['min-block-size', 'minHeight'], ['min-width', 'minWidth'], ['min-inline-size', 'minWidth'], ['max-height', 'maxHeight'], ['max-block-size', 'maxHeight'], ['max-width', 'maxWidth'], ['max-inline-size', 'maxWidth']];

/* The selector endings that size a box only while it holds no element: to-code's EMPTY_ONLY, its child-only spelling,
   and :empty (no text either, which a box a boolean empties holds none of). */
export const EMPTY_FORMS = [EMPTY_ONLY, ':not(:has(> *))', ':empty'];

/* The sizes the page's stylesheets give box `n` only while it holds no element (rules whose selector ends in one of
   `forms`, EMPTY_FORMS, on this box itself: the part before it matches `n` and ends in no combinator), read off the
   sheets, so nothing on the page moves. By field (`min` naming each field's properties): its value as written (`raw`)
   and the length it comes to (`resolved`, px: a var() taken from the empty-only rules' own custom properties, then the
   box's, then its fallback; a calc() of px and rem summed), null where none. Nested rules are read with `&` resolved;
   media and supports conditions where they hold; @import's sheets where readable; layers by sheet order. `said`: what
   it could not weigh, as lines (a rule in a container query, not evaluated here; an unreadable @import; two rules
   giving one field different values across layers or with !important, none taken; among the rest the most specific,
   then the last, wins; a value
   that comes to no length). `matched`: the selectors that held. `hiddenAll`: every element `n` holds is drawn as none
   (display: none), so the rule does not apply though the box draws nothing. With `n` null, `rules`: every empty-only
   selector the sheets hold (`sel`), and whether the component (the element `within` selects) or an element in it is the box it names (`present`). `seen`: the selectors whose box is `n`, taken or not (an :empty on a box holding text beside its elements is not: said). Runs in the page (passed as source); tested by test-from-code.mjs. */
export function emptyRuleOf(n, forms, min, within = null) {
  const split = (t) => { const out = []; let depth = 0, at = 0; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (ch === '(') depth++; else if (ch === ')') depth--; else if (ch === ',' && !depth) { out.push(t.slice(at, i).trim()); at = i + 1; } } out.push(t.slice(at).trim()); return out; };
  const said = [], hits = [], rules = [], seen = [], scope = within && document.querySelector(within);
  const ending = (s) => forms.find((f) => s.endsWith(f));
  // (a complex selector's specificity, [ids, classes, types], as Selectors 4 §17 counts it: :where() none, :is() :not()
  // :has() and an :nth-child()'s `of S` their most specific argument, a legacy pseudo-element (:before) a type's)
  const specificity = (t) => {
    const out = [0, 0, 0], add = (x) => { for (let k = 0; k < 3; k++) out[k] += x[k]; };
    const most = (list) => split(list).map(specificity).reduce((m, x) => (x[0] - m[0] || x[1] - m[1] || x[2] - m[2]) > 0 ? x : m, [0, 0, 0]);
    const ident = (i) => { let j = i; while (j < t.length && /[\w\-\\]/.test(t[j]) || t.charCodeAt(j) > 127) j += t[j] === '\\' ? 2 : 1; return j; };
    const args = (i) => { let d = 0, j = i; for (; j < t.length; j++) { if (t[j] === '(') d++; else if (t[j] === ')' && --d === 0) break; } return [t.slice(i + 1, j), j + 1]; };
    for (let i = 0; i < t.length;) {
      const ch = t[i];
      if (ch === '#') { out[0]++; i = ident(i + 1); } else if (ch === '.') { out[1]++; i = ident(i + 1); }
      else if (ch === '[') { out[1]++; while (i < t.length && t[i] !== ']') i++; i++; }
      else if (ch === ':') {
        const el = t[i + 1] === ':', j = ident(i + (el ? 2 : 1)), name = t.slice(i + (el ? 2 : 1), j).toLowerCase();
        let arg = null; i = j; if (t[i] === '(') [arg, i] = args(i);
        if (el || ['before', 'after', 'first-line', 'first-letter'].includes(name)) out[2]++;
        else if (name === 'where') { /* none */ } else if (['is', 'not', 'has', 'matches', '-webkit-any'].includes(name)) add(most(arg));
        else { out[1]++; const of = /^(?:nth-child|nth-last-child)$/.test(name) && arg && /\sof\s/i.exec(arg); if (of) add(most(arg.slice(of.index + of[0].length))); }
      } else if (/[a-zA-Z_\-]/.test(ch) || t.charCodeAt(i) > 127) { out[2]++; i = ident(i); }
      else i++;
    }
    return out;
  };
  const holdsEmpty = (r) => (r.selectorText && split(r.selectorText).some(ending)) || [...(r.cssRules || [])].some(holdsEmpty);
  const visit = (list, parent, layer) => { for (const r of list) {
    const kind = r.constructor && r.constructor.name;
    if (kind === 'CSSImportRule') {
      let inner = null; try { inner = r.styleSheet && r.styleSheet.cssRules; } catch { /* another origin */ }
      if (!inner) said.push(`@import ${r.href}: its sheet not readable here, its rules not read`);
      else if (!r.media || !r.media.mediaText || matchMedia(r.media.mediaText).matches) visit(inner, parent, r.layerName ?? layer);
      continue;
    }
    if (kind === 'CSSContainerRule') { if (holdsEmpty(r)) said.push(`@container ${r.conditionText}: a rule sized while empty inside it, not evaluated here, not read`); continue; }
    if (kind === 'CSSMediaRule') { if (matchMedia(r.media.mediaText).matches) visit(r.cssRules, parent, layer); continue; }
    if (kind === 'CSSSupportsRule') { if (CSS.supports(r.conditionText)) visit(r.cssRules, parent, layer); continue; }
    if (kind === 'CSSLayerBlockRule') { visit(r.cssRules, parent, r.name || '(anonymous layer)'); continue; }
    if (!r.selectorText) { if (r.cssRules) visit(r.cssRules, parent, layer); continue; }
    // (a nested rule: `&` the rule it sits in, else a descendant of it)
    const own = split(r.selectorText).map((x) => (parent == null ? x : x.includes('&') ? x.replace(/&/g, `:is(${parent})`) : `:is(${parent}) ${x}`));
    const held = [];
    for (const x of own) {
      const f = ending(x); if (!f) continue;
      const pre = x.slice(0, -f.length);
      // (one ending in a combinator or space sizes a box below another, never this one)
      if (/[\s>+~]$/.test(pre)) continue;
      if (!n) { let present = false; try { present = !!scope && (scope.matches(pre || '*') || !!scope.querySelector(pre || '*')); } catch { /* said when matched */ } rules.push({ sel: x, present }); continue; }
      let hit = false; try { hit = n.matches(pre || '*'); } catch { said.push(`${x}: a selector this browser cannot match, not read`); }
      if (!hit) continue;
      seen.push(x);
      // (:empty holds on no text either: where the box holds text beside its elements, emptied of them it is still not empty)
      if (f === ':empty' && [...n.childNodes].some((c) => c.nodeType !== 1 && c.nodeType !== 8)) { held.push(`${x}: :empty never holds on this box, which holds text beside its elements; not read`); continue; }
      // (of a list's selectors that hold, the most specific gives the rule its weight: Selectors 4 §17)
      const weight = specificity(x), was = hits[hits.length - 1];
      if (was && was.rule === r) { if ((weight[0] - was.weight[0] || weight[1] - was.weight[1] || weight[2] - was.weight[2]) > 0) Object.assign(was, { sel: x, weight }); } else hits.push({ rule: r, style: r.style, sel: x, layer, weight });
    }
    // (said only where no other selector of its list gives the rule to this box)
    if (!hits.length || hits[hits.length - 1].rule !== r) said.push(...held);
    if (r.cssRules && r.cssRules.length) visit(r.cssRules, own.join(', '), layer);
  } };
  for (const sheet of document.styleSheets) { let list = null; try { list = sheet.cssRules; } catch { /* another origin: none of ours */ } if (list) visit(list, null, null); }
  if (!n) return { rules, said };
  // (custom properties the empty-only rules set: a var() they name resolves there first, as the box empty would)
  const custom = {};
  for (const h of hits) for (const p of h.style) if (p.startsWith('--')) custom[p] = h.style.getPropertyValue(p).trim();
  // (the root's font size as the page computes it, for a rem; none readable, no rem is read: never 16 taken for it)
  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || null;
  const resolve = (v, depth = 0) => {
    if (v == null || depth > 8) return null;
    let out = '', at = 0;
    for (let i = v.indexOf('var('); i >= 0; i = v.indexOf('var(', at)) {
      let d = 0, j = i + 3; for (; j < v.length; j++) { if (v[j] === '(') d++; else if (v[j] === ')' && --d === 0) break; }
      const body = v.slice(i + 4, j), comma = split(body), name = comma[0].trim(), fb = body.includes(',') ? body.slice(body.indexOf(',') + 1).trim() : null;
      const got = custom[name] ?? (getComputedStyle(n).getPropertyValue(name).trim() || null);
      const r = got != null ? resolve(got, depth + 1) : fb != null ? resolve(fb, depth + 1) : null;
      if (r == null) return null;
      out += v.slice(at, i) + r; at = j + 1;
    }
    return out + v.slice(at);
  };
  const toPx = (v) => {
    // (a number as rules.mjs NUMBER reads one, its exponent too: this runs in the page, which imports nothing)
    const t = (v || '').trim(), m = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(px|rem)$/.exec(t);
    if (m && m[2] === 'rem' && !rootPx) return null;
    if (m) return `${+(+m[1] * (m[2] === 'rem' ? rootPx : 1)).toFixed(2)}px`;
    if (!/^calc\(/.test(t) || (/rem\b/.test(t) && !rootPx)) return null;
    try { return `${+CSSNumericValue.parse(t.replace(/(?<![\w.])(-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)rem\b/g, (_, x) => `${+x * rootPx}px`)).to('px').value.toFixed(2)}px`; } catch { return null; }
  };
  const sides = {};
  for (const [side, props] of Object.entries(min)) {
    const given = hits.flatMap((h) => props.map((p) => [h.style.getPropertyValue(p).trim(), h.style.getPropertyPriority(p)]).filter(([raw]) => raw).map(([raw, important]) => ({ raw, important, layer: h.layer, weight: h.weight })));
    if (!given.length) continue;
    // (several rules giving it different values: the cascade's winner (CSS Cascade 5 §6.1) where only specificity and
    // order of appearance part them, the most specific, the last in sheet order among equals (hits come in that order);
    // across layers or with !important, not weighed here, so none is taken: said, and the field left unread)
    let last = given[given.length - 1];
    if (new Set(given.map((g) => g.raw)).size > 1) {
      if (given.some((g) => g.important || g.layer !== given[0].layer)) { said.push(`${side}: ${given.length} rules give it while empty (${given.map((g) => g.raw).join(', ')}) across layers or !important: which wins is not weighed, so none is read`); continue; }
      last = given.reduce((m, g) => ((g.weight[0] - m.weight[0] || g.weight[1] - m.weight[1] || g.weight[2] - m.weight[2]) >= 0 ? g : m));
    }
    // (rolled back to another origin's or layer's value, which is not weighed here: said, never taken for none)
    if (/^revert(-layer)?$/i.test(last.raw)) { said.push(`${side}: written ${last.raw} while empty, which gives it back to a rule not weighed here: not read`); continue; }
    // (a winner that gives it no size, unset or auto: the box keeps none while empty)
    if (/^(unset|initial|auto|none)$/i.test(last.raw)) continue;
    const resolved = toPx(resolve(last.raw));
    if (!resolved) said.push(`${side}: written ${last.raw} while empty, which comes to no length here: not read`);
    sides[side] = { raw: last.raw, resolved };
  }
  const kids = [...n.children];
  return { sides, said, matched: hits.map((h) => h.sel), seen, hiddenAll: kids.length > 0 && kids.every((k) => getComputedStyle(k).display === 'none') };
}

export function insetsIn(doc, unturnSrc, turnSrc, laidSrc) {
  const { restore } = new Function(`return ${unturnSrc}`)()(doc.documentElement), turnOf = new Function(`return ${turnSrc}`)(), [laid, laidRect] = new Function(`return ${laidSrc}`)();
  // (where each is laid out, its parent too: laidOutRect; one with no box laid out says no inset, left out)
  const rectOf = (n) => laidRect(n, getComputedStyle, laid);
  try {
    return Object.fromEntries([...doc.querySelectorAll('[data-contract-id]')].flatMap((n) => {
      // (a part turned in a wrapper that is a box: the wrapper's, the box its parent lays out or places, to-code turnedParts)
      const tn = turnOf(n, getComputedStyle), r = rectOf(tn.flow), p = rectOf(tn.up), q = (v) => +v.toFixed(2);
      return r && p ? [[n.getAttribute('data-contract-id'), { x: q(r.left - p.left), y: q(r.top - p.top), end: q(p.right - r.right), bottom: q(p.bottom - r.bottom) }]] : [];
    }));
  } finally { restore(); }
}

/* Whether an absolutely placed box's written size leaves it to shrink to fit (css2 §10.3.7): none written, auto or a
   content keyword, or a CSS-wide keyword that takes the size back to auto (a variant's `unset` over the base's length,
   a label that hugs once it floats). Tested by test-from-code.mjs. */
export const autoSized = (v) => !String(v ?? '').trim() || /^(auto|fit-content|max-content|min-content|unset|initial|revert|revert-layer)$/.test(String(v).trim());

/* Whether the declarations (`pos`, as declared) centre an absolutely placed box on `axis` (horizontal or vertical), as
   CSS states it: its near inset at 50% or round(50%, 1px), or kept off it by a length (rules.mjs centredInset), with a translate of -50% on that axis, on the inline one -50% by the direction's sign (rules.mjs CENTRE_SHIFT) too (the `translate`
   property, or a transform that is one translate), whose centre stays at the parent's middle at any size; or both insets
   set with both margins on that axis auto, which CSS centres between them (CSS 2.1 §10.3.7, https://www.w3.org/TR/CSS21/visudet.html#abs-non-replaced-width:
   "solve the equation under the extra constraint that the two margins get equal values, unless this would make them
   negative", and §10.6.4 for top and bottom; a box wider than the room is not centred, and the caller holds it to the
   middle it measured). Never a box that merely sits at the middle (a translate of another length, any other transform),
   nor one at its static position (no inset), which its parent's alignment places and this does not read; and none where
   the physical and logical spellings of an inset or margin both say it, differently: which wins is the cascade's, not
   weighed here. Tested by test-from-code.mjs. */
export function statedCentre(pos, axis) {
  const h = axis === 'horizontal', sv = (v) => String(v ?? '').trim();
  const set = (v) => !!sv(v) && !/^(auto|unset|initial|inherit|revert|revert-layer)$/.test(sv(v));
  const words = (v) => sv(v).split(/\s+(?![^(]*\))/).filter(Boolean);
  const iv = words(pos.inset);
  // (the inset shorthand's top, right, bottom, left, as CSS expands one to four values)
  const side = (i) => (iv.length ? iv[[[0, 0, 0, 0], [0, 1, 0, 1], [0, 1, 2, 1], [0, 1, 2, 3]][iv.length - 1][i]] : null);
  // (the one value an edge is said by: two that differ, the cascade's to settle, are no statement here)
  const pickBy = (ok) => (...vs) => { const said = [...new Set(vs.filter(ok).map(sv))]; return said.length === 1 ? said[0] : said.length ? undefined : null; };
  const pick = pickBy(set), margin = pickBy((v) => !!sv(v));
  const near = h ? pick(pos['inset-inline-start'], pos.left, side(3)) : pick(pos['inset-block-start'], pos.top, side(0));
  const far = h ? pick(pos['inset-inline-end'], pos.right, side(1)) : pick(pos['inset-block-end'], pos.bottom, side(2));
  // (the translate on the axis: the property's x or y, its y 0 where unsaid; else a transform that is one translate)
  let shift = null;
  const tr = sv(pos.translate);
  if (tr && tr !== 'none') { const [x, y = '0'] = topWords(tr); shift = h ? x : y; }
  else { const one = /^translate(X|Y)?\(([^)]*)\)$/i.exec(sv(pos.transform)); if (one) { const [x, y = '0'] = one[1] ? (one[1].toUpperCase() === 'X' ? [one[2], '0'] : ['0', one[2]]) : one[2].split(/\s*,\s*/); shift = h ? x : y; } }
  if (near === undefined || far === undefined) return false;
  if (near && centredInset(near) && centredShift(shift, h)) return true;
  // (the margins on the axis: each longhand, physical or logical, else the axis's shorthand, else margin's own)
  const mw = words(pos.margin), mside = (i) => (mw.length ? mw[[[0, 0, 0, 0], [0, 1, 0, 1], [0, 1, 2, 1], [0, 1, 2, 3]][mw.length - 1][i]] : null);
  const ax = words(h ? pos['margin-inline'] : pos['margin-block']);
  const m1 = h ? margin(pos['margin-inline-start'], pos['margin-left'], ax[0], mside(3)) : margin(pos['margin-block-start'], pos['margin-top'], ax[0], mside(0));
  const m2 = h ? margin(pos['margin-inline-end'], pos['margin-right'], ax[1] || ax[0], mside(1)) : margin(pos['margin-block-end'], pos['margin-bottom'], ax[1] || ax[0], mside(2));
  return !!(near && far && m1 === 'auto' && m2 === 'auto');
}

/* Whether a part placed out of the flow says so (`position: absolute`), as derive says it: only where its parent lays out
   its children (an auto layout), the part taken out of it; in a frame of no auto layout every part is at its point and
   the design writes no position. A placed component's parent is laid out as its main's root says (`layoutOf`); one the
   library does not hold (`mainOf` none) is taken to lay out, as before. Tested by test-from-code.mjs. */
export function outOfFlowIn(up, layoutOf = (u) => u.layout, mainOf = () => null) {
  if (!up) return true;
  if (up.kind === 'instance' && !mainOf(up)) return true;
  const l = layoutOf(up);
  return !!(l && l.direction);
}

/* ---- the run ---- */

/* A part turned (CSS rotate, or a transform that only turns and moves it) is measured as laid out, in its parent's axes as
   Figma measures a rotated layer, never the page's, where a quarter turn swaps x and y: each turn set aside while the
   boxes are measured, then put back. Its degrees are Figma's, counter-clockwise from -180 to 180 (css.mjs writes rotation as rotate: -<n>deg; a
   transform's turn read the same way). A mirror is set aside with it, as Figma measures a flipped layer's children in its
   own axes (a glyph 11.14 from the left of a flipped frame is 11.14 from its left, never from its right): which way each
   was mirrored kept (`mirrors`, 'x' or 'y'), since its style says none while it is set aside. Runs in the page (passed as
   source); tested by test-from-code.mjs. An animation that never ends (a spinner's turn, a shimmer's fade) is set aside
   first and put back with the rest: left running, each read sampled another angle and each became a row (settled()
   leaves such animations running); paused at its first keyframe, a fade would read that keyframe's opacity. Set aside,
   the element reads as its own style, as the design draws it still. */
export function unturn(root) {
  const endless = (root.ownerDocument || root).getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations === Infinity && a.playState !== 'idle');
  for (const a of endless) a.cancel();
  const deg = (v) => { const m = /^(?:z\s+|0\s+0\s+1\s+)?(-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(deg|turn|rad|grad)$/.exec(String(v || '').trim()); return m ? +m[1] * { deg: 1, turn: 360, rad: 180 / Math.PI, grad: 0.9 }[m[2]] : 0; };
  const turned = new Map(), mirrors = new Map(), back = [];
  for (const n of [root, ...root.querySelectorAll('*')]) {
    const s = getComputedStyle(n), r = deg(s.rotate);
    const m = /^matrix\(([^)]+)\)$/.exec(s.transform || ''), [a, b, c, d, tx, ty] = m ? m[1].split(',').map(Number) : [];
    // (a turn and a move only: a scale is left as it is; a matrix that turns by no angle is read as mirrors, below)
    const flat = !!m && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6;
    const spun = !!m && !flat && Math.abs(a - d) < 1e-6 && Math.abs(b + c) < 1e-6 && Math.abs(a * a + b * b - 1) < 1e-4;
    // (mirrors: `scale` with a side below 0, a matrix that flips an axis; composed per axis, so two on one axis are none
    // and one on each is a half turn)
    const sc = String(s.scale || 'none').trim().split(/\s+/).map(Number), [sx, sy = sx] = isNaN(sc[0]) ? [1, 1] : sc;
    const ma = flat ? a : 1, md = flat ? d : 1;
    const fx = (sx < 0) !== (ma < 0), fy = (sy < 0) !== (md < 0), half = fx && fy;
    const flips = sx < 0 || sy < 0 || ma < 0 || md < 0;
    if (!r && !spun && !flips) continue;
    back.push([n, n.style.cssText]);
    // (no transition either, or a turn set aside would still be easing out when the boxes are measured)
    n.style.setProperty('transition', 'none', 'important');
    if (r) n.style.setProperty('rotate', 'none', 'important');
    if (spun) n.style.setProperty('transform', `translate(${tx}px, ${ty}px)`, 'important');
    if (flips) {
      // (set aside where it showed: a mirror about an origin off the box's middle moves the box, so the box stays where
      // the mirror drew it, as the design measures a flipped layer by what shows: the shift measured, on a box not turned)
      const was = !r && !spun && (fx || fy) ? n.getBoundingClientRect() : null;
      if (sx < 0 || sy < 0) n.style.setProperty('scale', `${Math.abs(sx)} ${Math.abs(sy)}`, 'important');
      if (flat && (ma < 0 || md < 0)) n.style.setProperty('transform', `translate(${tx}px, ${ty}px) scale(${Math.abs(a)}, ${Math.abs(d)})`, 'important');
      if (was) {
        const now = n.getBoundingClientRect(), dx = was.left - now.left, dy = was.top - now.top;
        // (on top of its own move as computed, a share of its box or a calc() kept whole, and its z: each part split at
        // the top level, never inside a calc's parentheses)
        const parts = [], tr = String(s.translate || 'none');
        if (tr !== 'none') { let depth = 0, cur = ''; for (const ch of tr) { if (ch === '(') depth++; if (ch === ')') depth--; if (/\s/.test(ch) && !depth) { if (cur) parts.push(cur); cur = ''; } else cur += ch; } if (cur) parts.push(cur); }
        const [x0 = '0px', y0 = '0px', z0] = parts;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) n.style.setProperty('translate', `calc(${x0} + ${dx}px) calc(${y0} + ${dy}px)${z0 ? ` ${z0}` : ''}`, 'important');
      }
      if (fx !== fy) mirrors.set(n, fx ? 'x' : 'y');
    }
    if (!r && !spun && !half) continue;
    // (clockwise as CSS turns; Figma's turn is the other way, its negative, from -180 to 180)
    const cw = r + (spun ? Math.atan2(b, a) * 180 / Math.PI : 0) + (half ? 180 : 0), fig = ((-cw % 360) + 540) % 360 - 180;
    const all = +(Math.abs(fig + 180) < 1e-9 ? 180 : fig).toFixed(2);
    if (all) turned.set(n, all);
  }
  return { turned, mirrors, restore: () => { for (const [n, css] of back) n.style.cssText = css; for (const a of endless) a.play(); } };
}

/** The states the code forces (pseudo classes) and those it sets as a prop, read back as one interaction prop, named as
 * the design names its interaction axis: a library's `state` as much as the house's State (2026-11-26). In the order the
 * code's own mapping lists its state axis (`axes`, the mapping's: the one axis whose options say a pseudo class), where
 * it lists every state read: to-markup writes the axis in the design's order, so the order is read, never taken from
 * the design (2026-12-11); else rest, the forced states, then those set. Asked only of the toolkit's own markup (the
 * self legs): a project's hand-kept mapping may list its states in another order than its design, which the land's
 * readings gate showed moving a project's every browser reading by two guessed fields; left as it was there. */
export function stateProp(forced, setStates, design, axes = null) {
  const figma = design && (Object.values(design.props || {}).find((q) => q.role === 'interaction') || {}).figma, rest = restOf(design);
  let values = [rest, ...forced, ...setStates];
  const listed = Object.values(axes || {}).filter((o) => o && typeof o === 'object' && Object.values(o).some((x) => x && typeof x === 'object' && x.pseudo));
  if (listed.length === 1) {
    const words = Object.keys(listed[0]).map((w) => kebab(w)), at = (v) => words.indexOf(kebab(String(v)));
    if (values.every((v) => at(v) >= 0)) values = [...values].sort((a, b) => at(a) - at(b));
  }
  return { type: 'enum', values, default: rest, role: 'interaction', pointer: forced, code: '__state', ...(figma && { figma }) };
}
/** The word the read-back interaction prop says rest by: `rest`, but where the design has a state of that name that is not
 * its rest (a message's `rest` beside its `default`), the design's own rest, so that state is read as itself, never as rest. */
export function restOf(design) {
  const p = design && Object.values(design.props || {}).find((q) => q.role === 'interaction');
  return p && p.default !== 'rest' && (p.values || []).includes('rest') ? p.default : 'rest';
}
/** Whether the design's layer `k`, under `under` inside the instance of `fc` it places at `at`, is the one `fc`'s instance
 * prop `prop` (its Figma name) swaps there: Figma names a swapped layer after the component swapped in, so its id says
 * nothing, and the design's withKeys say it. At some combination (the base, or a variant's own placement, its sets over
 * its adds over the base) the placement is `fc`'s component and its withKeys give `prop`, by one entry of that bare name,
 * the key `k` holds there; at none is that key given to another instance prop of `fc`; and `k` is an instance directly
 * under `under` (the placement or a layer inside it), the one layer there holding that key. None recorded, two entries of one name, or two props given the
 * key, says no. Tested by test-from-code.mjs. */
export function swapLayerOf(design, at, k, fc, prop, under) {
  const base = design.anatomy || {}, vs = design.variants || [], low = (x) => String(x).toLowerCase();
  const of = (v, el, f) => (v && `${el}.${f}` in (v.set || {}) ? setValue(v.set[`${el}.${f}`]) : v && (v.add || {})[el] ? v.add[el][f] : base[el] && base[el][f]);
  const there = (v, el) => !!(base[el] || (v && (v.add || {})[el]));
  const names = Object.values(fc.props || {}).filter((p) => p && p.type === 'instance' && p.figma).map((p) => p.figma);
  if (!names.includes(prop) || (under !== at && !String(under).startsWith(`${at}/`))) return false;
  const given = (wk, f, key) => { const xs = Object.keys(wk || {}).filter((y) => low(bareProp(y)) === low(f)); return xs.length === 1 && wk[xs[0]] === key; };
  const combos = [null, ...vs].filter((v) => there(v, at) && there(v, k));
  const hits = combos.map((v) => {
    const key = of(v, k, 'key'), wk = of(v, at, 'withKeys');
    if (of(v, k, 'kind') !== 'instance' || !key || of(v, k, 'parent') !== under || of(v, at, 'component') !== fc.component) return null;
    const layers = new Set([...Object.keys(base), ...Object.keys((v && v.add) || {})]);
    if ([...layers].filter((x) => there(v, x) && of(v, x, 'parent') === under && of(v, x, 'key') === key).length !== 1) return null;
    return { mine: given(wk, prop, key), other: names.some((f) => f !== prop && given(wk, f, key)) };
  });
  return hits.some((h) => h && h.mine) && !hits.some((h) => h && h.other);
}
/* Whether the layer `l` may be drawn or not, by the booleans that show it at the props `w`: one reads off, or is not read;
 * null where none shows it. */
const readsOff = (fc, l, w) => Object.values(fc.props || {}).some((p) => p.type === 'boolean' && p.figma && (p.shows || []).includes(l) && String((w || {})[p.figma]) === 'false');
const maybeShown = (fc, l, w) => { const by = Object.values(fc.props || {}).filter((p) => p.type === 'boolean' && p.figma && (p.shows || []).includes(l)); return by.length ? by.some((p) => String((w || {})[p.figma]) !== 'true') : null; };
/** Which of the read layers (`raw`, in the page's order) stands in the place of the layer `sp` a swap of `fc`'s swaps, in
 * its instance `id` at the props `w0`: undefined where it is the one such layer of its box, whose content passedSwaps tells;
 * null where the place cannot be told, false where nothing passed stands there: its own layer does, or it is not drawn at
 * these props. Several in one box (a navigation's header,
 * content and footer slots) are matched by their order, what is left at its default holding its place: a layer found by
 * its own id parts the box, and between two such the rest are matched by how many are drawn. Counted are the slots drawn
 * at these props (`here`), not another size's; one whose boolean reads on is drawn, and one whose boolean reads off, or
 * is not read, may be either (a placeholder replaced by what it is passed is found nowhere, so its boolean reads off,
 * shownState), so a slot is given
 * the place that is one in every way as many can be drawn, and null where two ways differ. A slot no boolean shows, found
 * by no layer of its own, is filled on a page that draws each empty slot's placeholder (`emptyDrawn`, a generated one:
 * to-markup writes every layer that stands); on any other it may as well be empty and drawn nowhere. A slot holds one component, a
 * swap's value. `all`:
 * the component's layers at any variant. Tested by test-from-code.mjs (passedSwaps). */
function slotPlace(fc, all, id, sp, raw, w0, here, emptyDrawn) {
  const boxOf = (l) => (l.includes('/') ? l.slice(0, l.lastIndexOf('/')) : ''), dir = boxOf(sp), under = dir ? `${id}/${dir}` : id, props = Object.values(fc.props || {});
  const slotsOf = (p) => (p.type === 'instance' && p.figma ? p.swaps || [] : []).filter((l) => boxOf(l) === dir && all[l] && all[l].kind === 'instance');
  const slots = new Set(props.flatMap(slotsOf));
  if (props.filter((p) => slotsOf(p).length).length === 1) return undefined;
  const shows = props.filter((p) => p.type === 'boolean' && p.figma && (p.shows || []).some((l) => slots.has(l)));
  const on = shows.length ? atProps(fc, { ...w0, ...Object.fromEntries(shows.map((p) => [p.figma, true])) }) : here;
  const drawn = [...slots].filter((l) => on[l]);
  if (!drawn.includes(sp)) return false;
  if (drawn.length === 1) return undefined;
  // (what stands in a slot: an instance, another library's, an icon's mark, or a slot's own layer however it is drawn; the
  // component's own parts are none, kept only to part the box where they are drawn by their own id)
  const layer = (e) => (e.id.startsWith(`${id}/`) ? e.id.slice(id.length + 1) : null);
  const page = raw.filter((e) => e.parent === under && (e.kind === 'instance' || e.foreign || e.asset || slots.has(layer(e)))), at = (l) => page.findIndex((e) => layer(e) === l);
  if (at(sp) >= 0) return false;
  const line = Object.keys(on).filter((l) => drawn.includes(l) || at(l) >= 0).sort((a, b) => (on[a].order ?? 0) - (on[b].order ?? 0)), i = line.indexOf(sp);
  const before = line.slice(0, i).findLast((l) => at(l) >= 0), after = line.slice(i).find((l) => at(l) >= 0);
  const between = (xs, a, b) => xs.slice(a + 1, b < 0 ? undefined : b);
  const open = between(line, line.indexOf(before), line.indexOf(after));
  const there = between(page, at(before), at(after)).filter((e) => !all[layer(e)] || slots.has(layer(e)));
  // (`free`: how many of the slots nothing says are drawn; none or all of them is one way, any other several)
  const maybe = (l) => maybeShown(fc, l, w0) ?? !emptyDrawn, some = open.filter(maybe), free = there.length - (open.length - some.length);
  if (maybe(sp) && free === 0) return false;
  if (free < 0 || free > some.length || (maybe(sp) && free < some.length)) return null;
  const ahead = open.slice(0, open.indexOf(sp)), first = ahead.filter(maybe).length;
  if (free > 0 && free < some.length && first > 0 && first < some.length) return null;
  return there[ahead.length - first + (first === some.length ? free : first && free ? first : 0)] || null;
}
/** What a placed component's swap of a drawing (a placeholder in its layer, a picker's options slot, a list item's
 * divider) is given, read from what the page draws there: a component of the library's under the swapped layer's parent
 * in place of the placeholder, or a drawing as the swapped layer itself (its own id, never a sibling drawing in that box,
 * which may be drawn where the swap's layer is hidden; or the layer the design says the prop swaps there, `swapped`,
 * which Figma names after the component swapped in), by the name Figma's swap gives it (its contract's figma.name),
 * else its last name. None where it is the drawing the layer places at the instance's props (`w`, by Figma's names: a
 * variant's own, else the base's). `bySlug` and `byName` find a contract. `untold`
 * collects the swaps whose box holds a component passed that is not known to be theirs, or is no component the library
 * holds, each with the icon marks that stand beside it in a box the swap has alone: a glyph inside it is not their value,
 * such a mark is (swapsRead); `say` is given each of them that may hold it, so the reading
 * says what it leaves out (never one whose own layer stands there, or that is not drawn). `emptyDrawn`: slotPlace's. Tested by test-from-code.mjs. */
export function passedSwaps(fc, id, raw, bySlug, byName, w0 = {}, swapped = () => false, untold = new Map(), say = () => {}, emptyDrawn = true) {
  const w = {}, all = { ...(fc.anatomy || {}), ...Object.assign({}, ...(fc.variants || []).map((v) => v.add || {})) }, here = atProps(fc, w0 || {});
  for (const q of Object.values(fc.props || {})) {
    if (q.type !== 'instance' || !q.figma) continue;
    let doubt = false;
    for (const sp of q.swaps || []) {
      const layer = here[sp] || all[sp];
      if (!layer || layer.kind !== 'instance') continue;
      const dir = sp.includes('/') ? sp.slice(0, sp.lastIndexOf('/')) : '', under = dir ? `${id}/${dir}` : id;
      // (never the component's own part beside the swap, at any variant: an app bar's title text beside its thumbnail, by
      // the place it is drawn at, its layer's own id, not by its component, so the same component passed into the swap,
      // Text Large into Image, is still read as the swap's value)
      // (a drawing passed is a value as any component is: a list item's divider, full-width by default, given the
      // middle-inset one; only the drawing the layer places at these props is none, S2 I9), by the name Figma's swap gives
      // it (the walked contract's figma.name, Horizontal/Middle-inset, a group path the last name drops), else its last
      // name; a drawing only as the swapped layer itself, `${id}/${sp}`, or the layer the design says this prop swaps
      // there (`swapped(id, figma, parent)`, swapLayerOf: Figma names a swapped layer after the component swapped in, an icon's
      // iconIcon given Search walked as its search), never another drawing in its box
      const own = new Set(Object.keys(all).filter((k) => k !== sp && all[k] && all[k].kind === 'instance' && (all[k].parent === 'root' ? '' : all[k].parent || '') === dir).map((k) => `${id}/${k}`));
      const fit = raw.filter((e) => e.kind === 'instance' && e.parent === under && e.slug && !own.has(e.id)).map((e) => [e, bySlug(e.slug)]).filter(([e, x]) => x && x.component !== layer.component && (!isDrawing(x) || e.id === `${id}/${sp}` || swapped(e.id, q.figma, under)));
      // (the one known by its own layer, its id or, a drawing's, what the design says swaps there; else by its place)
      const known = fit.find(([e, x]) => e.id === `${id}/${sp}` || isDrawing(x));
      // (content: a library component that is no drawing, or another library's; an icon's mark is a glyph's own)
      const content = (e) => fit.some(([f]) => f === e) || (e.foreign && e.kind !== 'graphic' && !own.has(e.id));
      // (a slot alone in its box holds what stands there where that is one way only: one content, and, on a page made by
      // hand, no boolean of its reading off, under which the slot is hidden and the content another's, added beside it (one
      // unread says nothing against it: the mapping may not name its layer). A generated page (`emptyDrawn`) puts a component in that box only as the slot's content, and its
      // boolean reads off because the content replaced the layer it shows. None of it where its own layer stands there)
      const at = known ? undefined : slotPlace(fc, all, id, sp, raw, w0 || {}, here, emptyDrawn), held = raw.filter((e) => e.parent === under && content(e));
      const place = known || at !== undefined || !held.length ? at : raw.some((e) => e.id === `${id}/${sp}`) ? false : held.length > 1 || (!emptyDrawn && readsOff(fc, sp, w0)) ? null : at;
      const m = (known || (place === undefined ? fit[0] : fit.find(([e]) => e === place)))?.[1];
      if (m) w[q.figma] = m.figma && typeof m.figma.name === 'string' ? m.figma.name : String(m.component).split('/').pop();
      // (a slot alone in its box, `undefined`: the one content standing there is its)
      const alone = !known && place === undefined;
      // (an icon's mark standing in that box beside the content, no part of the component's own: the one glyph there that
      // is not the content's)
      const marks = alone ? raw.filter((e) => e.parent === under && e.kind === 'graphic' && e.asset && !own.has(e.id)).map((e) => e.asset) : [];
      if (!m && (place ? content(place) : (place !== undefined || alone) && held.length)) { untold.set(q.figma, marks); if (place !== false) doubt = true; }
    }
    if (doubt && w[q.figma] === undefined) say(q.figma);
  }
  return w;
}
/** The mapping's layers in the order the walk takes them at one combination (`drawn`: the design's anatomy there):
 * shallower first, and of two at one depth, one the design draws here first, so where two layers share an element (a
 * picker's chevron at rest, its clear icon where a value is held) the one drawn here takes it, never the one listed
 * first, and the other, not drawn here, is left out. Named by what the page draws first: where the element's glyph
 * (`glyphs`, by selector: its own icon name, else the first inside it) is among the names one layer of them draws
 * (`names(id)`: its component, its props' words, what is placed inside it), that one takes it, drawn here or not, so a
 * wrong stand-in reads as the layer it is and differs. Tested by test-from-code.mjs. */
export function namedAt(named, drawn, glyphs = {}, names = () => []) {
  // (the root first at depth 0, as namedLayers orders it: the shallowest layer an element plays names it)
  const depth = (x) => (x[1] === 'root' ? 0 : x[1].split('/').length), low = (v) => String(v).toLowerCase();
  const shared = (x) => named.filter((y) => y[0] === x[0]);
  const fits = (x) => glyphs[x[0]] != null && names(x[1]).map(low).includes(low(glyphs[x[0]]));
  // (of a shared element: the layers its glyph names, else the ones the design draws here)
  // (several fitting, as a glyph that is the component's own name fits every layer of it: those drawn here, if any)
  const here0 = (y) => drawn && y[1] in drawn;
  // (the root always: it is the element the reading starts from, whatever a combination draws)
  const best = (x) => { const all = shared(x); if (all.length < 2 || x[1] === 'root') return true; let fit = all.filter(fits); if (fit.length > 1 && fit.some(here0)) fit = fit.filter(here0); const pool = fit.length ? fit : all.filter(here0); return !pool.length || pool.includes(x); };
  const here = (x) => (drawn && x[1] in drawn ? 0 : 1);
  return named.filter(best).sort((a, b) => depth(a) - depth(b) || here(a) - here(b));
}
/* The names a layer of the design draws (namedAt's `names`): its component and its last segment, the words its props
   give, and the same of each instance inside it, at any combination. */
export function layerNamesOf(design, id) {
  const all = { ...(design.anatomy || {}), ...Object.assign({}, ...(design.variants || []).map((v) => v.add || {})) }, out = new Set();
  for (const [k, e] of Object.entries(all)) {
    if (!e || (k !== id && !k.startsWith(`${id}/`)) || e.kind !== 'instance') continue;
    if (e.component) { out.add(e.component); out.add(String(e.component).split('/').pop()); }
    for (const v of Object.values(e.with || {})) if (typeof v === 'string') out.add(v);
  }
  return [...out];
}
// (the reader's hash, taken once as the run starts: the code it reads with is the code it started with)
let READER = null;
async function main() {
  READER = readerCode();
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const label = opt('--project');
  const rebuild = argv.includes('--rebuild'); if (rebuild) argv.splice(argv.indexOf('--rebuild'), 1);
  const codeOnly = argv.includes('--code-only'); if (codeOnly) argv.splice(argv.indexOf('--code-only'), 1);
  const second = argv.includes('--second'); if (second) argv.splice(argv.indexOf('--second'), 1);
  const self = argv.includes('--self') || second; if (argv.includes('--self')) argv.splice(argv.indexOf('--self'), 1);
  const name = argv[0];
  if (!label || !name) { console.error('usage: from-code.mjs --project <label> <component> [--rebuild] [--code-only | --self | --second]'); process.exit(2); }
  // every run writes its reading into the project (parity/ or round-trip/): refused from a toolkit branch (shared/trial.cjs)
  req('../shared/trial.cjs').refuseLabelWrite(label);
  // a run by hand, or a loop of them, holds the measuring lock; one eval.mjs started already holds it (tools/shared/lock.mjs)
  await (await import('../shared/lock.mjs')).hold(`from-code.mjs ${process.argv.slice(2).join(' ')}`);
  const { judge, elementIn, authoredWidth, authoredVars, authoredLayerVars, authoredStrokeVars, layerVars, authoredValue, authoredSideVars, authoredSide, authoredRule, authoredSelector, authoredCurrentColor, authoredPaintKeyword, compareProps, invisibleBorder, cssShadows, shadowKey, fetchLevels, prefetchLevels } = await import('../parity/external.mjs');
  const { call } = await import('../shared/cdp.mjs');
  let L;
  // (a refusal is a finding about this component, exit 3: its story not found by name, an exception with no why;
  // a usage error, a project or host that cannot be opened, exit 2)
  try { L = await openSource(label, name, { rebuild, codeOnly, self, second }); } catch (e) { if (e.refusal) { console.error(refusalLine(e)); process.exit(3); } if (!e.usage) throw e; console.error(e.message); process.exit(2); }
  // the library's official contracts (official.mjs): Figma's readings, or the project's own where it takes the contract as its source
  const { contracts: officialContracts } = await import('./official.mjs');
  const official = new Map(officialContracts(req('../snapshot/projects.cjs').layout(null, label)).map((x) => [x.folder, x.contract]));
  // (the swap values' spellings the snapshot records, indexed once for every placed instance read: figmaNameIn)
  const swapSpelling = figmaNameIn(official.values());
  // the library's own settings, the ones to-code and to-markup write its sheet under (its pointer states' pseudo-classes:
  // which outline is a focus ring, and which design value a forced state is)
  let settings = librarySettings(req('../snapshot/projects.cjs').layout(null, label).paths.components)(name);
  // (the names its token build writes per collection: a token read from one of them says which, heldBy)
  const prefixed = new Set((settings && settings.prefixedTokens) || []);
  // a component only in code has no Figma contract: nothing to pair its elements with or compare it to
  const figmaContract = codeOnly ? null : official.get(name);
  if (!codeOnly && !figmaContract) { console.error(`from-code: ${name} has no contract: snapshot the library first`); process.exit(2); }
  // (a project's own code is read under the settings its sheet was written under: a ring its markup holds no element for
  // is its box's outline there, to-code ringSettings; the toolkit's own page, self and second, holds the element)
  if (!self && figmaContract) {
    const where = req('../snapshot/projects.cjs').layout(null, label), naming = ((where.repo && req('../shared/repo-config.cjs').repoConfig(where.repo, 'from-code').styles) || {}).naming;
    const library = contractLibrary([...official]);
    // (what its markup holds is what its own parity mapping says, by each part's layer path: to-markup toParity's)
    // (a source that reads the project's own markup hands its mapping, null where it has none; one that reads none, an
    // outside library's Storybook, hands none at all, and ringSettings refuses being asked of markup by hand without one)
    const mapping = L.mapping, paths = mapping ? toParity(figmaContract, name, { naming, library, settings }).paths : null;
    settings = ringSettings(settings, { dir: where.paths.components, folder: name, contract: figmaContract, naming, library, mapping, paths });
  }
  const t0 = Date.now();
  // which element is which Figma element: the mapping's, where it states them, else the pairing rule's
  let m = { ...L.m, elements: await L.elements(figmaContract) };

  // the token table, in the mode the code is compared in, and what the library's own contracts use
  const table = tokenTable(L.tokens, L.mode);
  const contracts = [...official.values()];
  // the ancestor as the design draws it: in the base anatomy, or added at some props (text input's feedback message)
  const kindIn = (c, id) => (c.anatomy[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean) || {}).kind;
  for (const x of m.elements.skipped || []) if (!figmaContract || kindIn(figmaContract, x.up) !== 'instance') { console.error(`${name}'s mapping: the layer ${x.path} is no layer of the design`); process.exit(2); }
  // (and a layer the store keeps by its own path inside such an instance, which the contract cuts: skipped alike)
  // (only where the instance's component holds that layer: one it does not is read, and said)
  const insides = figmaContract ? instanceInsides(m.elements, figmaContract, (n) => [...official.values()].find((c) => c.component === n) || null) : null;
  if (insides) m = { ...m, elements: insides.elements };
  const layered = new Set(), ownIcon = new Set(), boxKept = new Set(), boxGone = new Set(), inherited = new Set();
  // every field this reading takes from the design, by the rule that takes it (eval.mjs: the same only as assisted)
  const A = assistsOf();
  const a11y = new Map();
  const ties = [], notes = (m.elements.skipped || []).map((x) => `${x.path}: inside another component's instance (${x.up}), which is compared in its own audit`);
  for (const x of (insides && insides.unowned) || []) notes.push(`${x.id}: mapped inside another component's instance (${x.up}), whose component holds no such layer: read as this one's`);
  // the library's other components, by the name the code's markup gives them (a framework's, or the
  // project's instance pattern), where one name is one component (a framework's TextField is five inputs: none)
  const byName = {};
  for (const [fig, code] of Object.entries(L.lib.frameworkComponents || {})) (byName[code] = byName[code] || []).push(fig);
  if (!Object.keys(byName).length && L.instancePattern) for (const [f, c] of official) (byName[f] = byName[f] || []).push(c.component);
  const ownName = (figmaContract && (L.lib.frameworkComponents || {})[figmaContract.component]) || name;
  const others = Object.fromEntries(Object.entries(byName).filter(([code, figs]) => figs.length === 1 && code !== ownName).map(([code, figs]) => [code, figs[0]]));
  // and the key of each such component, from the library's own contract: a reading names what it places, and that
  // contract says which component that is, so the reading resolves its instances as the design's do (layers.mjs
  // keyMatches; an icon of the same name is not it). A framework's name kept by more than one contract has none.
  const keyOfPlaced = {};
  for (const [code, fig] of Object.entries(others)) {
    const by = L.instancePattern && official.get(code), named = [...official.values()].filter((c) => c.component === fig);
    const c = by && by.component === fig ? by : named.length === 1 ? named[0] : null;
    // (two code names for one Figma name with different keys say none: which one the reading placed is the name's)
    const k = (c && c.figma && c.figma.key) || null;
    keyOfPlaced[fig] = fig in keyOfPlaced && keyOfPlaced[fig] !== k ? null : k;
  }
  const keyFromCode = codeKeys(others, L.figmaOf);
  // what the code declares of itself, its modules' labels (codeName, keyInstances): identity, kept apart from `assisted`
  const declared = new Set();
  // how the markup names a part and an icon: the library's own (code.partClass, code.iconClass), else its framework's (audit-defaults frameworks)
  const partClass = (L.lib.code && L.lib.code.partClass) || L.lib.frameworkProfile?.partClass || null;
  const partModifiers = L.lib.frameworkProfile?.partModifiers || null;
  const iconClass = (L.lib.code && L.lib.code.iconClass) || null;

  try {
    // a contract's values are words: an option the story lists as null (no icon) is "null" in it, and null to the story
    let nullable = new Set();
    // a slot's stand-in: a Storybook will not take a word for content through its address (an object control), so
    // it is set through the preview's own channel once the story has drawn, and waited for on screen
    const slotArgs = {};
    // (what a read holds of the run, `C`: this tab, its notes and the rest; the run's own, or one's held apart beside others, scratchOf)
    const show = async (all, C = RUN) => {
      const { L, notes, undrawn } = C;
      const fill = Object.fromEntries(Object.entries(all).filter(([k]) => k in slotArgs));
      const viaChannel = Object.keys(fill).length && await call(L.tab, () => !!window.__STORYBOOK_PREVIEW__);
      const given = Object.fromEntries(Object.entries(all).filter(([k]) => !(viaChannel && k in fill)).map(([k, v]) => [k, v === 'null' && nullable.has(k) ? null : v]));
      for (const x of (await L.render(given, { reload: !!viaChannel })) || []) C.lacking.add(x);
      // (the placed components this render forced a pointer state of their own on, or found drawn at one, by part id: their
      // state, read below)
      const fw = L.forwardedOf ? L.forwardedOf(given) : [], asked = fw.filter((x) => x.selector);
      C.forwarded = new Map([...fw.filter((x) => !x.selector), ...(asked.length ? await L.seenAs(asked) : [])].map((x) => [x.id, x.pseudo]));
      if (!viaChannel) return;
      const missing = await slotsDrawn(L.tab, fill, Object.keys(fill).filter((k) => !undrawn.has(k)));
      // a slot the story draws only at some props (date input's error, section marker's description on lg) is placed
      // where it draws, if anywhere; it neither stops the read nor is waited for again
      for (const k of missing) if (!undrawn.has(k)) {
        undrawn.add(k);
        const said = `${k}: a slot the story does not draw at its starting props (the story may not render it at all); placed where a read draws it`;
        if (!notes.includes(said)) notes.push(said);
      }
    };
    const undrawn = new Set();
    const RUN = { L, notes, ties, A, declared, layered, ownIcon, boxKept, boxGone, inherited, a11y, undrawn, forwarded: new Map(), remPx: null, lacking: new Set(), untold: new Set() };
    await show({});
    // the code's own props and their starting values
    const story = await L.api();
    nullable = new Set(Object.entries(story.argTypes).filter(([, a]) => (a.options || []).includes(null)).map(([k]) => k));
    const props = {};
    // (each keyed by the prop id its argument names, argId: the one transform to-markup's names agree with)
    for (const [k, a] of Object.entries(story.argTypes)) {
      const start = story.args[k];
      // required as the source says it (the docgen's), for the props a contract holds
      const must = a.required ? { required: true } : {};
      if (a.options && a.options.length) props[argId(k)] = { type: 'enum', values: a.options.map(String), default: String(a.default ?? start ?? a.options[0]), code: k, ...must, ...(a.default == null && { undeclared: true }) };
      else if (a.control === 'boolean' || a.type === 'boolean') props[argId(k)] = booleanProp(k, a, start, story.argTypes);
      // (its sample, the words that bind a text to it: the story's, else its own default where the story starts it empty)
      else if ((a.control === 'text' || a.type === 'string') && typeof start === 'string') props[argId(k)] = { type: 'string', code: k, sample: start || (typeof a.default === 'string' ? a.default : start), ...must };
      else if (a.control === 'number' || a.type === 'number') props[argId(k)] = { type: 'number', code: k, ...((a.default ?? start) != null && { default: a.default ?? start }), ...must };
      // content a caller passes (a ReactNode, a snippet, a template): a slot, found where a stand-in for it lands
      else if (isSlot(a, (L.lib.codeProfile || {}).slotTypes)) props[argId(k)] = slotProp(k, a, must);
    }
    if (story.declared === 'slots') notes.push('the props are Figma\'s slots alone, which the host fills at its own content (the mapping lists no `controls`): each read as the slot it is, its content as drawn');
    else if (story.declared === 'none') notes.push('no props: Figma gives it none and the mapping lists no `controls`, and the host does not say the code\'s, so any the code takes are not read');
    else if (story.declared) notes.push('the props are the ones the mapping declares (`controls`): the host does not say them, so they are taken as stated, not read');
    // the pointer states the mapping says how to force: a State prop of the contract's own kind (role
    // interaction), read like any other prop. A governed mapping states them per variant; a compared one
    // through its joins, where the rules supply a state's pseudo classes when a person gave none
    // (the mapping's joins, design key to code prop: which prop a read text binds to, where names differ)
    const joinedProps = figmaContract ? (((L.joins(figmaContract, story.argTypes) || {}).map || {}).props || {}) : {};
    if (!Object.keys(L.pseudoOf).length && figmaContract) {
      const joined = L.joins(figmaContract, story.argTypes).map;
      const mapState = Object.values(joined.props || {}).find((x) => x && typeof x === 'object' && x.pseudo);
      if (mapState) L.pseudoOf = Object.fromEntries(Object.entries(mapState.pseudo).filter(([v]) => !(mapState.skip || []).includes(v)).map(([v, pseudo]) => [v, { pseudo }]));
    }
    // a state the code sets as a prop (loading) stays one of its values beside the forced ones: the source passes it on
    // (the code prop is the contract's interaction prop, whatever its axis is called; its rest is its default)
    const stateKey = L.statesAsArg && figmaContract && Object.keys(figmaContract.props || {}).find((k) => figmaContract.props[k].role === 'interaction');
    const asArg = stateKey && props[stateKey] && props[stateKey].type === 'enum' ? props[stateKey] : null;
    const setStates = asArg ? asArg.values.filter((v) => v !== asArg.default && v !== restOf(figmaContract) && !(v in L.pseudoOf)) : [];
    if (asArg && Object.keys(L.pseudoOf).length) { L.stateArg = asArg.code; delete props[stateKey]; }
    if (Object.keys(L.pseudoOf).length) props.state = stateProp(Object.keys(L.pseudoOf), setStates, figmaContract, L.self && L.m ? L.m.axes : null);
    if (L.governed && figmaContract) A.take('empty-shows', { props }, () => emptyShows(props, figmaContract.props, joinedProps, story.args, (L.joins(figmaContract, story.argTypes) || {}).twice));
    // (and a design axis the mapping says by whether a slot is given: read both ways, its default with the slot unset)
    if (L.governed && figmaContract) A.take('unset-slots', { props }, () => unsetSlots(props, figmaContract.props, joinedProps, (L.joins(figmaContract, story.argTypes) || {}).twice));
    const textsOnlyInCode = onlyInCode(props, figmaContract && figmaContract.props, joinedProps);
    let defaults = startArgs(props);
    // each slot's stand-in, by the prop it stands in for: the element it lands in is the slot
    // (a slot the self story draws its sample in while given nothing, `sample`: no stand-in, found by the name the markup
    // marks it with, data-slot, its sample read as its parts)
    const marks = Object.entries(props).filter(([, p]) => p.type === 'slot' && !p.placed).map(([k, p]) => (p.sample ? [null, k, p.sample] : [slotMark(p.code), k]));
    // for another component drawn inside this one: each of its booleans that shows a layer, by that layer's selector in its own mapping
    const partsBySlug = new Map(Object.keys(others).map((slug) => [slug, L.partsOf ? L.partsOf(slug) : null]));
    const shownSel = Object.fromEntries(Object.keys(others).map((slug) => {
      const fc = official.get(slug), parts = partsBySlug.get(slug);
      if (!fc || !parts) return [slug, {}];
      // (with the layers around it in its main, by their ids there: one this component takes away whole takes the layer
      // with it, which then says nothing of the boolean, shownState)
      const around = (id) => { const out = []; for (let up = (fc.anatomy[id] || {}).parent; up && up !== 'root' && fc.anatomy[up]; up = fc.anatomy[up].parent) out.push(up); return out; };
      return [slug, Object.fromEntries(Object.values(fc.props).filter((q) => q.type === 'boolean' && q.shows && parts[q.shows[0]]).map((q) => [q.figma, [parts[q.shows[0]], around(q.shows[0])]]))];
    }));
    // (and those its own design draws at opacity 0, a tooltip until hovered: shown there at 0, layerShown)
    const zeroShown = Object.fromEntries(Object.keys(others).map((slug) => {
      const fc = official.get(slug);
      return [slug, fc ? Object.values(fc.props).filter((q) => q.type === 'boolean' && q.shows && drawnAtZero(fc, q.shows[0])).map((q) => q.figma) : []];
    }));
    // and the layers its swaps swap, so a glyph goes to the swap of the layer it is drawn in (a select's caret is no
    // glyph of its menu's slot), as to-markup draws a swap's icon in its own layer
    const swapSel = Object.fromEntries(Object.keys(others).map((slug) => [slug, swappedLayers(official.get(slug), L, slug)]));
    // and the box each draws on, as its own mapping names its root under its host (rootBelowHost): its styling read there
    const ownRoots = Object.fromEntries(Object.keys(others).map((slug) => { const ps = partsBySlug.get(slug); return [slug, rootBelowHost(ps && ps.root, L.instanceOf ? L.instanceOf(slug) : null)]; }));
    // (a root its mapping names under the host in a shape rootBelowHost does not take: said, read off the host as before)
    for (const [slug, ps] of partsBySlug) { if (!ps) continue; const h = hostIn(ps.root, L.instanceOf ? L.instanceOf(slug) : null); if (h && h.other) notes.push(`${slug}: its mapping's root (${ps.root}) is under its host in a shape not read as its own box, so a placed ${slug}'s styling is read off the host`); }
    for (const [k, p] of Object.entries(props)) if (p.type === 'slot' && !p.placed && !p.sample) slotArgs[p.code] = slotMark(p.code);

    // one render, read as anatomy. The walk starts at the component's own root: the mapping's `root`, or
    // the framework's root class for it, which holds every part (the first paired element may be one part
    // of it, a switch's track beside its thumb); none, the first paired element
    const own = !L.root && L.instanceOf(ownName);
    const ownRoot = L.root ? `${L.container} ${L.root}` : own && await call(L.tab, (sel) => !!document.querySelector(sel), `${L.container} .${own}`) ? `${L.container} .${own}` : null;
    const firstPaired = Object.values(m.elements || {})[0];
    if (!ownRoot && !firstPaired) throw Object.assign(new Error(`${name}: no element of the story was paired with the design's, and the mapping names none: name its root layer's element in the mapping's \`layers\``), { refusal: true, kind: 'nothing-paired' });
    // (a mapped layer given as a bare selector, as the mapping format allows, is that element)
    const rootSel = ownRoot || (typeof firstPaired === 'string' ? firstPaired : firstPaired.selector);
    // pointer states are forced on the component itself, where the mapping names no element that takes them
    for (const at of Object.values(L.pseudoOf)) if (!at.on) at.on = rootSel;
    // a governed mapping states which element is which Figma layer: those take Figma's ids; a compared
    // library's are paired by rule, a guess, so its parts keep the names their markup gives them
    // (each with its kind in the design, for where a placed component's layer lands: elementOfLayer)
    const named = L.governed ? namedLayers(m.elements, (id) => (figmaContract ? kindIn(figmaContract, id) || null : null)) : [];
    // and its name there (none where its id spells it), for a layer placed inside another component's markup: nameInside
    // (on --second, the first reading's, which the markup was drawn from: layerNames)
    const designNames = L.governed ? layerNames(named.map(([, id]) => id), figmaContract, L.drawnFrom) : null;
    // the room the component is given: Figma's own, so a root that fills its room fills the width Figma draws it at
    // (a canvas fact, as derive records a root fill's), and a fixed or hugging root is read in the same room. Its
    // fixed width, else the room a root that fills is given; a width a token says is not resolved here, and the story's
    // room stays
    const fr = figmaContract && figmaContract.anatomy && figmaContract.anatomy.root || {};
    const room = typeof fr.width === 'number' ? fr.width : fr.width === 'fill' && fr.canvas && typeof fr.canvas.width === 'number' ? fr.canvas.width : null;
    if (room) notes.push(`read in a room ${room} wide, the width Figma draws the component at`);
    const { ownStyling, ownInsides, normalForm, byComponentName, placedAs, placedMatch, wholeHosts } = req('./derive.cjs');
    // (held to the library's token build its contracts were read under: byComponentName's `written`)
    const mainOf = byComponentName([...official.values()]);
    // the instances the design keeps whole (one hides a layer no prop shows): there it keeps layers equal to its component's,
    // which a partial cut would drop (derive's wholeHosts, the one roundTrip fills by)
    const wholeIn = wholeHosts(figmaContract, mainOf);
    // (and the layers it states a colour for: inside an instance kept whole, only there is the reading's icon colour kept)
    const colouredOf = figmaContract ? colouredIn(figmaContract) : null;
    // the room at the combination read: a variant that sets the root's width (a small breakpoint's 404) gives its own.
    // Joined by name, as the code's props are the design's on the toolkit's own render; a project's own names that
    // differ fall back to the base room, as before
    const comboOf = (args, design = figmaContract) => designCombo(design, props, joinedProps, args, L.pseudoOf, settings);
    const roomOf = (args) => {
      if (!figmaContract) return room;
      const combo = comboOf(args);
      const r = expand(figmaContract, { ...variantDefaults(figmaContract), ...combo }).root || {};
      return typeof r.width === 'number' ? r.width : r.width === 'fill' && r.canvas && typeof r.canvas.width === 'number' ? r.canvas.width : room;
    };
    const read = async (asked, C = RUN) => {
      const { L, notes, ties, A, declared, layered, ownIcon, boxKept, boxGone, inherited, a11y } = C;
      // (the code's args; `asked` keeps a boolean said by an empty text a boolean, as the design's combination names it)
      const words = { words: L.container !== '#storybook-root' };
      let args = emptiedArgs(asked, props, words);
      try { await show(args, C); } catch (e) {
        if (!stateHidden(e, asked, props, L.pseudoOf, restOf(figmaContract))) throw e;
        // only where the boolean is what took it away: shown, the state finds it; hidden, no element of its own kind is left
        await show(emptiedArgs({ ...asked, ...Object.fromEntries(Object.values(props).filter((p) => p.emptied !== undefined).map((p) => [p.code, true])) }, props, words), C);
        await show({ ...args, __state: restOf(figmaContract) }, C);
        const on = ((L.pseudoOf || {})[asked.__state] || {}).on;
        if (!on || await call(L.tab, ([r, s]) => { const box = document.querySelector(r); return !box || !!box.querySelector(s); }, [L.container, subjectOf(on)])) throw e;
        const said = `${asked.__state}: with what takes it hidden by an empty text, nothing takes that state; read as rest there`;
        if (!notes.includes(said)) notes.push(said);
        args = { ...args, __state: restOf(figmaContract) };
      }
      // whether this combination is drawn focused (a forced :focus or :focus-visible): only there is an outline a focus
      // ring, as to-code writes one (ringOf) and code shows one; at any other state it is the box's own stroke (css.mjs
      // draws a centred or outside stroke as a solid outline). Read from the forced state alone (forcedFocus), never from an
      // arg whose value says "focus": a word is no proof the code drew a ring
      const focused = forcedFocus(L.pseudoOf, args.__state);
      const room = roomOf(asked);
      // the walk's root at this combination: its path, else the same element found apart from its positions where it
      // alone matches (looseSelector), else the path, which then draws nothing and says so
      const loose = looseSelector(rootSel), rootAt = loose ? await call(L.tab, ([s, l]) => (document.querySelector(s) || document.querySelectorAll(l).length !== 1 ? s : l), [rootSel, loose]) : rootSel;
      // the design at the combination read, expanded once where a part asks it
      let here = null;
      const drawnHere = () => here || (here = figmaContract ? expand(figmaContract, { ...variantDefaults(figmaContract), ...comboOf(asked) }) : {});
      if (room) await call(L.tab, ([sel, container, climb, w]) => {
        let root = document.querySelector(sel); if (!root) return;
        const holder = document.querySelector(container);
        if (climb) while (root.parentElement && root.parentElement !== holder && root.parentElement !== document.body) root = root.parentElement;
        const up = root.parentElement; if (!up) return;
        // (as a block of that width, whatever the story's wrapper lays out)
        Object.assign(up.style, { display: 'block', width: `${w}px`, minWidth: '0', maxWidth: 'none', padding: '0' });
      }, [rootAt, L.container, !L.root, room]);
      // a text entry the design draws as two texts (to-code's entryOf): the <input> is its Placeholder until it holds a
      // value, then its Value; the ids, for the walk
      const entry = figmaContract ? (await import('./to-code.mjs')).entryOf(figmaContract) : null, entryIds = entry ? [entry.placeholder, entry.value] : null;
      // the mode axes of the project's tokens, each an attribute an element may carry (tools/tokens/modes.cjs)
      const P = req('../snapshot/projects.cjs');
      // (the tokens this read already holds, the self leg's included, which has no project paths to load them by)
      const modeKeys = modeKeysOf(req('../tokens/modes.cjs').axesOfTokens(L.tokens || (L.where && L.where.paths ? P.tokensOf(L.where.paths) : null)), figmaContract);
      // (and at a forced pointer state, the keys its variants set modes under, worked out from computed values there)
      // (each part to-code re-declares a mode of at that state, with the modes the design gives it under each key, and
      // its own answer here, null where the state takes the mode away: what a reading tries first, stateModes)
      const setByState = figmaContract && (L.pseudoOf || {})[args.__state] ? (await import('./to-code.mjs')).pointerModesOf(figmaContract, settings) : new Map();
      const stateKeyed = setByState.size ? { keys: [...setByState.values()].reduce((o, x) => { for (const [k, vs] of Object.entries(x.values)) o[k] = [...new Set([...(o[k] || []), ...vs])]; return o; }, {}), expect: Object.fromEntries([...setByState.keys()].map((id) => [id, Object.fromEntries(Object.keys(setByState.get(id).values).map((k) => [k, ((drawnHere()[id] || {}).modes || {})[k] ?? null]))])), stated: Object.fromEntries([...setByState].filter(([, x]) => (x.stated || []).length).map(([id, x]) => [id, x.stated])) } : null;
      // each element two layers of the design share, by what it draws (namedAt): its icon's name, else the first inside it
      const twice = [...new Set(named.map((x) => x[0]).filter((sl, i, a) => a.indexOf(sl) !== i))];
      const glyphs = twice.length ? await call(L.tab, (sels) => Object.fromEntries(sels.map((sl) => { const n = document.querySelector(sl), g = n && (n.getAttribute('data-icon') || (n.querySelector('[data-icon]') || { getAttribute: () => null }).getAttribute('data-icon')); return [sl, g || null]; })), twice) : {};
      const raw = await call(L.tab, ([sel, others, rootRe, container, named, partRe, modRe, iconRe, cornerSrc, WEIGHT, strokeSrc, marks, climb, shownSel, swapSel, sidesSrc, elementOfLayerSrc, entryIds, modeKeys, unturnSrc, opensPlacedSrc, nameInsideSrc, designNames, cssOrderSrc, cornersSrc, glyphsDrawnSrc, ownLayerSrc, textTypeSrc, wordsSrc, paddingSrc, stackSrc, siblingOrderSrc, liftsSrc, turnSrc, ringsSrc, ownBoxSrc, flowSrc, layerShownSrc, markFillSrc, zeroShown, seeThroughSrc, glyphlessSrc, alignedSrc, wordsRectSrc, MARK_FIELDS, [paintedClearSrc, outlineDrawnSrc, glyphBoxSrc, fillsBoxSrc, listWrapperSrc, repeatIdSrc, afterRingSrc], childrenMeetSrc, strokeShapesSrc, mapped, stateModesSrc, stateKeys, ownRoots, [figmaNamePropertySrc, statedNameSrc, figmaModesPropertySrc, figmaWithPropertySrc], [flagsTakenSrc, HTML_FLAGS]]) => {
        const corner = new Function(`return ${cornerSrc}`)(), corners = new Function(`return ${cornersSrc}`)();
        const atState = stateKeys ? new Function(`return ${stateModesSrc}`)()(stateKeys.keys) : null;
        const [shadowOnlyRings, shadowDrops] = new Function(`return ${ringsSrc}`)(), [ownBox, boxOpacity, laidOut, laidOutRect, placedBox] = new Function(`return ${ownBoxSrc}`)(), childrenMeet = new Function(`return ${childrenMeetSrc}`)(), [lineCap, centreRing, outsideRing] = new Function(`return ${strokeShapesSrc}`)();
        const insetStroke = new Function(`return ${strokeSrc}`)();
        const sideStrokes = new Function(`return ${sidesSrc}`)(), [paddingOf, borderSides] = new Function(`return ${paddingSrc}`)(), flowOf = new Function(`return ${flowSrc}`)();
        // a colour that paints nothing: fully transparent, whatever its channels
        const clear = (c) => /rgba\(.*,\s*0\)$|transparent/.test(c);
        let root = document.querySelector(sel); if (!root) return null;
        const holder = document.querySelector(container);
        // up to the story's top unless the mapping names the root: that is the root, not a wrapper a story puts around it
        if (climb) while (root.parentElement && root.parentElement !== holder && root.parentElement !== document.body) root = root.parentElement;
        // the shallowest layer an element plays names it; a deeper one on the same element is its own words (a label written straight into its box)
        const elementOfLayer = new Function(`return ${elementOfLayerSrc}`)();
        const opensPlaced = new Function(`return ${opensPlacedSrc}`)();
        // (the name a sheet states for a part at the forced pointer state, its own custom property: statedName)
        const nameProperty = new Function(`return ${figmaNamePropertySrc}`)(), statedNameOf = new Function(`return ${statedNameSrc}`)();
        // (the modes of keys the token build declares nothing under, stated at the forced state as the part's own custom
        // property, to-code figmaModesProperty: URL search parameters in one CSS string)
        const modesProperty = new Function('figmaNameProperty', `return ${figmaModesPropertySrc}`)(nameProperty);
        // (the props a pointer state gives a placed component drawn once, stated at the forced state as its own custom
        // property, to-code figmaWithProperty: URL search parameters by Figma's names in one CSS string)
        const withProperty = new Function('figmaNameProperty', `return ${figmaWithPropertySrc}`)(nameProperty);
        const nameInside = new Function(`return ${nameInsideSrc}`)(), [flagsTakenBy, flagsInside] = new Function(`return ${flagsTakenSrc}`)(), glyphsDrawn = new Function(`return ${glyphsDrawnSrc}`)(), ownLayer = new Function(`return ${ownLayerSrc}`)(), [layerShown, shownState, aroundGone] = new Function(`return ${layerShownSrc}`)(), markFill = new Function(`return ${markFillSrc}`)(), paintedClear = new Function(`return ${paintedClearSrc}`)(), outlineDrawn = new Function(`return ${outlineDrawnSrc}`)(), glyphBox = new Function(`return ${glyphBoxSrc}`)(), fillsBox = new Function(`return ${fillsBoxSrc}`)(), listWrapper = new Function(`return ${listWrapperSrc}`)(), repeatId = new Function(`return ${repeatIdSrc}`)(), afterRing = new Function(`return ${afterRingSrc}`)(); const seeThrough = new Function(`return ${seeThroughSrc}`)(), glyphless = new Function(`return ${glyphlessSrc}`)(), alignedOf = new Function(`return ${alignedSrc}`)();
        for (const [s, id, kind] of named) { const [n, words] = elementOfLayer(document.querySelector(s), id, kind, rootRe, others); if (!n) continue; if (words) { if (!n.hasAttribute('data-figma-text')) n.setAttribute('data-figma-text', id); continue; } if (!n.hasAttribute('data-figma-id')) n.setAttribute('data-figma-id', id); else if (!n.hasAttribute('data-figma-text')) n.setAttribute('data-figma-text', id); }
        const out = [], seen = {};
        // (an id taken: read already, or a layer the mapping places, so a repeat's number never lands on it: repeatId)
        const taken = (x) => !!seen[x] || named.some((y) => y[1] === x);
        const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
        const [wordsOf, wordNodes, runsOf] = new Function(`return ${wordsSrc}`)(), wordsAsDrawn = (n, s) => wordsOf(n, s, wordNodes), runsAsDrawn = (n, s) => runsOf(n, s, (x) => getComputedStyle(x).color, wordsOf, wordNodes), textType = new Function(`return ${textTypeSrc}`)(), typeOf = (n, s) => textType(n, s, WEIGHT);
        // (a part's id: its part class, else its own tag as written, never a name the design might use: an <svg> is `svg`,
        // never `icon`, which would pair it with a design layer of that name by a guess)
        const slot = (n) => { if (partRe) for (const c of n.classList) { const x = c.match(new RegExp(partRe)); if (x && !(modRe && new RegExp(modRe).test(x[1]))) return x[1]; } return n.tagName.toLowerCase(); };
        // where code placed a box over its parent, and, where it sits at its parent's centre on an axis (inset 50% and a
        // translate back, a spinner over a button), that it is centred there, as Figma's constraint says it
        const placed = (n) => {
          // (each where it is laid out, laidOutRect: a host that draws no box at its children's; none laid out, no point)
          const pr = laidOutRect(turnOf(n, getComputedStyle).up, getComputedStyle, laidOut), r = laidOutRect(n, getComputedStyle, laidOut);
          if (!pr || !r) return {};
          // (a box as wide as its parent fills it on that axis, which says nothing of centring)
          const mid = (a, b, c, d) => Math.abs((a + b / 2) - (c + d / 2)) < 0.75 && Math.abs(b - d) >= 0.75;
          const h = mid(r.left, r.width, pr.left, pr.width), v = mid(r.top, r.height, pr.top, pr.height);
          return { absolute: { x: px(r.left - pr.left), y: px(r.top - pr.top) }, ...((h || v) && { centredAt: { horizontal: h, vertical: v } }) };
        };
        // a CSS order counts where the browser lays it out: the part's own parent box, a flex or grid one
        // a mirror, said as `scale: -1 1` or a transform's matrix (scaleX(-1)): x horizontal, y vertical
        const mirrored = (s) => {
          const sc = String(s.scale || 'none').trim().split(/\s+/).map(Number);
          if (sc.length && !isNaN(sc[0])) { const [x, y = x] = sc; if (x < 0 && y > 0) return 'x'; if (y < 0 && x > 0) return 'y'; }
          const m = /^matrix\(([^)]+)\)$/.exec(s.transform || ''); if (!m) return null;
          const [a, b, c, d] = m[1].split(',').map(Number);
          return a * d - b * c < 0 && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6 ? (a < 0 ? 'x' : 'y') : null;
        };
        const turnOf = new Function(`return ${turnSrc}`)();
        const [, , , spilledBoxes, spillingParts, clipsOverflow, placedSpills, drawsPast] = new Function(`return ${siblingOrderSrc}`)();
        const [cssOrderOf, cellOf, keptPlace] = new Function(`return ${cssOrderSrc}`)(), keptAt = (n, parent, order, inside) => (inside && parent === inside ? keptPlace(n, inside, order, getComputedStyle, laidOut, cssOrderOf) : null), stackOf = new Function(`return ${stackSrc}`)(), liftsAlone = new Function(`return ${liftsSrc}`)(), placedBy = (n, parent) => { const o = cssOrderOf(n, parent, getComputedStyle, laidOut), st = parent != null ? stackOf(n, getComputedStyle, liftsAlone, laidOut) : {}, r = parent != null && laidOutRect(n, getComputedStyle, laidOut); const cell = cellOf(n, parent, getComputedStyle, laidOut); return { ...(o != null && { cssOrder: o }), ...(cell && { cell }), ...(Object.keys(st).length && { stack: st }), ...(r && { rect: [r.left, r.top, r.right, r.bottom] }) }; };
        const walk = (n, parent, order, inside = false) => {
          // a turn's wrapper is no part: what it holds is the part, in its place among its siblings
          // (one hidden, a pointer state's copy's the sheet hides at its wrapper, holds nothing drawn)
          if (n.hasAttribute('data-turn')) { if (n.firstElementChild && getComputedStyle(n).display !== 'none') walk(n.firstElementChild, parent, order, inside); return; }
          // (as is a list's item that is there for the list alone, its one child read in its place: listWrapper)
          if (parent != null && listWrapper(n, getComputedStyle(n), clear)) { if (getComputedStyle(n).display !== 'none') walk(n.firstElementChild, parent, order, inside); return; }
          const s = getComputedStyle(n), node = n, style = s;
          // not drawn: hidden, or a native control MUI keeps for its behaviour at no opacity (a switch's input); a layer
          // the mapping names at no opacity is drawn and see-through (a loading button's label keeps its width)
          if (s.display === 'none' || s.visibility === 'hidden' || (+s.opacity === 0 && !n.hasAttribute('data-figma-id'))) return;
          // inside a placed component, only a layer the mapping names is this one's (an override the contract keeps there);
          // the rest is that component's own, read in its own audit
          // (`inside`: the placed instance's id) a layer the mapping names under that instance; another component's root
          // there is that one's, never searched (one level deep); a mapped element the mapping places elsewhere is not this one's
          if (inside && !String(n.getAttribute('data-figma-id') || '').startsWith(`${inside}/`)) { if (isRoot(n)) return; let i = 0; for (const c of n.children) walk(c, parent, i++, inside); return; }
          const tag = n.tagName.toLowerCase();
          // an element the mapping states is a Figma layer takes that layer's id; else its place and its part's name
          let id = parent == null ? 'root' : n.getAttribute('data-figma-id') || `${parent === 'root' ? '' : `${parent}/`}${slot(n)}`;
          // a text entry: its words are its value, else its placeholder, and it is the design's text for whichever it shows
          const entryEl = (tag === 'input' && !/^(checkbox|radio|range|file|color|button|submit|reset|hidden|image)$/.test(n.type)) || tag === 'textarea';
          if (entryEl && entryIds && parent != null) id = n.value ? entryIds[1] : entryIds[0];
          const counted = id;
          seen[id] = (seen[id] || 0) + 1; id = repeatId(id, seen[id], taken); if (id !== counted) seen[id] = (seen[id] || 0) + 1;
          // its own words, as drawn: a thin space is a character (MUI's required mark is "\u2009*", two text nodes)
          // (white space as the element draws it: a code block keeps its newlines and indents, from-code wordsAsDrawn)
          const plain = (t) => t.replace(/[ \n\t\r]+/g, ' ');
          const text = entryEl ? plain(n.value || n.placeholder || '').trim() : wordsAsDrawn(n, s);
          // a box whose only content is its words is a text, unless the mapping says its words are a layer of their own
          // the element a slot's stand-in landed in is the slot, what the caller puts there its content, not its parts
          const filled = marks.find(([m, , own]) => (m != null && text === m) || (own && !inside && n.getAttribute('data-slot') === own));
          // an icon is an svg, or the mark to-markup leaves for the project to draw one in (an empty element naming it, data-icon)
          // a placed component's slot this one fills (to-markup marks its slots, data-slot): a slot, what is put in it read
          const fills = inside && n.getAttribute('data-slot');
          // (or a box that only wraps one svg and names it, an icon component's host around its inlined glyph: glyphBox)
          const boxGlyph = glyphBox(n, (named.find((x) => x[1] === n.getAttribute('data-figma-id')) || [])[2] || null);
          // (an empty element the mapping names as a text layer is that text, holding no words: its style and box read as
          // a text's, only its words left unsaid, as a text property with no default draws it: derive's text-default gap)
          // (its words held per pointer state in spans of their own, to-markup's data-words, the one drawn empty: that text too)
          const wordless = !text && [...n.children].every((x) => x.hasAttribute('data-words') && (!x.textContent.trim() || !x.getClientRects().length)) && named.some((y) => y[2] === 'text' && y[1] === n.getAttribute('data-figma-id'));
          const kind = filled || fills ? 'slot' : tag === 'svg' || boxGlyph || (n.hasAttribute('data-icon') && !n.children.length && !n.textContent.trim()) ? 'graphic' : wordless ? 'text' : text && [...n.children].every((x) => x.hasAttribute('data-words') || x.hasAttribute('data-paragraph') || x.hasAttribute('data-run')) && (entryEl || !n.hasAttribute('data-figma-text')) ? 'text' : 'container';
          // the design's own name for a layer whose name its id does not give back, where the markup carries it (to-markup's data-figma-name)
          // (inside a placed component, the design's for the layer the mapping places there: nameInside)
          // (at a pointer state, the name the sheet states there over the attribute, which no pointer state changes: statedName)
          const markupName = (n.getAttribute('data-figma-id') != null ? statedNameOf(s.getPropertyValue(nameProperty(n.getAttribute('data-figma-id')))) : null) ?? n.getAttribute('data-figma-name');
          const figmaName = nameInside(inside, n.getAttribute('data-figma-id'), markupName, designNames);
          // (a name the design gives that the markup does not carry is borrowed: said, so the reading tags it)
          // (as nameBorrowed says it, node side: the page gets nameInside's source only)
          const nameBorrowed = !!inside && (figmaName ?? null) !== (nameInside(inside, n.getAttribute('data-figma-id'), markupName, null) ?? null);
          // (one the mapping places outside them, its markup naming it not: the design's, declared)
          const nameMapped = !inside && figmaName != null && markupName == null;
          // a variable mode it sets, under the attribute the token build writes it as (to-markup writes it so)
          // (the root's, where a custom element hosts the control and carries the root's hooks, its host's: only the host the
          // root's own selector names as its parent (`ds-button > button`), never a wrapper around it, a story's decorator or
          // a component placing this one, nor further up, where a page's own theme attribute is no mode the component sets)
          const hostSel = /^(.*\S)\s*>\s*[^>]+$/.exec(sel || '');
          const host = parent == null && hostSel && n.parentElement && n.parentElement.tagName.includes('-') && (() => { try { return n.parentElement.matches(hostSel[1]); } catch { return false; } })() ? n.parentElement : null;
          const attrModes = Object.fromEntries(modeKeys.map((k) => [k, n.getAttribute(`data-${k}`) || (host && host.getAttribute(`data-${k}`))]).filter(([, v]) => v));
          // (at a pointer state that sets modes, as its computed values say them, read on the element the sheet writes
          // them on, its attributes' modes, the host's included, the ones it starts from: stateModes)
          const modes = atState && id in stateKeys.expect ? atState(n, attrModes, stateKeys.expect[id]) : { ...attrModes };
          // (and, there, those the sheet states instead, to-code pointerModesOf `stated`: a key it leaves out is taken away)
          const statedModes = atState && (stateKeys.stated || {})[id] ? statedNameOf(s.getPropertyValue(modesProperty(id))) : null;
          if (statedModes != null) { const o = Object.fromEntries(new URLSearchParams(statedModes)); for (const k of stateKeys.stated[id]) { if (o[k] != null) modes[k] = o[k]; else delete modes[k]; } }
          const e = { id, kind, ...(parent != null && { parent, order }), ...placedBy(n, parent), ...(figmaName && { name: figmaName }), ...(nameBorrowed && { nameBorrowed: { inside, at: n.getAttribute('data-figma-id'), markup: n.getAttribute('data-figma-name') } }), ...(nameMapped && { nameMapped }), ...(!inside && n.hasAttribute('data-words-of') && { wordsOf: n.getAttribute('data-words-of') }), ...(n.getAttribute('aria-hidden') === 'true' && { unspoken: true }), ...(+s.opacity < 1 && { opacity: +(+s.opacity).toFixed(3) }), ...((mirrors.get(n) || mirrored(s)) && { flip: mirrors.get(n) || mirrored(s) }), ...(turned.get(n) && { rotation: turned.get(n) }), ...(Object.keys(modes).length && { modes }), ...(filled && { content: `{${filled[1]}}` }), ...(fills && { content: `{${fills}}` }), ...((k) => k != null && { order: k, keepOrder: true })(keptAt(n, parent, order, inside)) };
          // another library's instance the markup drew open (to-markup's data-component, data-key, data-with): its component,
          // its key and the props it is given, read back as the instance it is (foreignAsInstance)
          // (a mark's modes that are a layer's inside its drawing, each key's layer said beside them: to-markup markSays'
          // data-modes-in, put back there by modesInside)
          if (n.getAttribute('data-modes-in')) e.modesIn = n.getAttribute('data-modes-in');
          if (n.getAttribute('data-component')) { e.foreign = n.getAttribute('data-component'); if (n.getAttribute('data-key')) e.foreignKey = n.getAttribute('data-key'); try { const w = JSON.parse(n.getAttribute('data-with') || 'null'); if (w && typeof w === 'object' && !Array.isArray(w)) e.foreignWith = w; } catch { /* none said */ } }
          // the box it renders at, kept beside the reading (never in it: it moves with content), for sizes the design states
          // (a host that draws no box, display: contents, renders at the boxes laid out in its place, laidOutRect; none, no box)
          { const r = laidOutRect(n, getComputedStyle, laidOut); if (r) e.box = [px(r.width), px(r.height)]; }
          // a slot holding only words: its text styles kept aside, for where the design draws a text there
          if (filled && filled[0] != null && !n.children.length) e.asText = { color: s.color, type: typeOf(n, s), textAlign: s.textAlign === 'left' ? 'start' : s.textAlign === 'right' ? 'end' : s.textAlign };
          n.setAttribute('data-contract-id', id);
          // a part turned a quarter: its wrapper, which its parent lays out, read for its sizes on the parent's axes (turnOf)
          const tn = turnOf(n, getComputedStyle);
          if (tn.turned) { tn.wrap.setAttribute('data-contract-turn', id); }
          // and its box's parent, for its own declarations read beside its parent's (a size is the two together)
          const up = (x) => { const P = turnOf(n, getComputedStyle).up; if (P) P.setAttribute('data-contract-up', `${P.getAttribute('data-contract-up') || ''} ${x}`.trim()); };
          up(id);
          // another component of the library, drawn inside this one (a chip's avatar): an instance of it, its
          // inside the other component's business; named by the library's own class (MuiAvatar-root)
          const other = parent != null && rootRe && [...n.classList, n.tagName.toLowerCase()].map((c) => (c.match(new RegExp(rootRe)) || [])[1]).find((x) => x && others[x]);
          // another component's root, by the same test: a class the instance pattern matches and a component of the library names
          function isRoot(el) { return !!rootRe && [...el.classList, el.tagName.toLowerCase()].some((c) => { const x = (c.match(new RegExp(rootRe)) || [])[1]; return x && others[x]; }); }
          // named by the component it places where the mapping names it not (a layer the mapping states keeps its id: a
          // boolean's part, showMenuContextMenu, is no contextMenu)
          if (other && !n.hasAttribute('data-figma-id')) { seen[counted]--; id = `${parent === 'root' ? '' : `${parent}/`}${other[0].toLowerCase()}${other.slice(1).replace(/-(.)/g, (_, c) => c.toUpperCase())}`; seen[id] = (seen[id] || 0) + 1; { const base = id; id = repeatId(id, seen[id], taken); if (id !== base) seen[id] = (seen[id] || 0) + 1; } }
          // (its size as computed, a length only: `auto`, an inline box's or one not laid out, is no size, never 0)
          if (other) {
            n.setAttribute('data-contract-id', id); up(id);
            out.push({ id, kind: 'instance', parent, order, ...placedBy(n, parent), ...((mirrors.get(n) || mirrored(s)) && { flip: mirrors.get(n) || mirrored(s) }), ...(turned.get(n) && { rotation: turned.get(n) }), ...(Object.keys(modes).length && { modes }), ...((k) => k != null && { order: k, keepOrder: true })(keptAt(n, parent, order, inside)), ...(figmaName && { name: figmaName }), ...(nameMapped && { nameMapped }), component: others[other], ...(/px$/.test(s.width) && { width: px(s.width) }), ...(/px$/.test(s.height) && { height: px(s.height) }), ...((r) => r && { box: [px(r.width), px(r.height)] })(laidOutRect(n, getComputedStyle, laidOut)), ...(n.querySelector('img') && { image: true }),
              // placed by code at a point over its parent (a loading button's spinner over the content), as a box is
              ...(s.position === 'absolute' && !tn.turned && placed(n)),
              // what its own markup says of its props (data-size="xs", disabled), and its icons' names, for the props it is drawn at
              // (and a control inside it that is its own, not another instance's, saying it is disabled: an icon button
              // whose host wraps the <button> that carries it)
              slug: other, attrs: Object.fromEntries([...n.attributes].map((a) => [a.name, a.value])),
              // (the props the sheet states it is given at the forced state, over what its markup says, which no pointer
              // state changes: to-code pointerRestyledOf)
              ...((w) => w != null && { statedWith: w })(statedNameOf(s.getPropertyValue(withProperty(n.getAttribute('data-figma-id') ?? id)))),
              ...((own) => ({ takes: flagsTakenBy(n, own, HTML_FLAGS), inner: flagsInside(n, own, HTML_FLAGS) }))([...n.querySelectorAll('button, input, select, textarea, fieldset, details, dialog')].filter((m) => { for (let up = m; up && up !== n; up = up.parentElement) if (isRoot(up)) return false; return true; })),
              innerDisabled: !n.hasAttribute('disabled') && [...n.querySelectorAll('button[disabled], input[disabled], select[disabled], textarea[disabled], fieldset[disabled]')].some((m) => { for (let up = m.parentElement; up && up !== n; up = up.parentElement) if (isRoot(up)) return false; return true; }),
              // its words, in the order it shows them: each element's own text, where it is drawn
              // each boolean that shows a layer: whether that layer is drawn in it, found where its own mapping places it
              // (not one of another instance nested in it, and drawn: layerShown, at 0 too where its design draws it at 0)
              // (unknown, null, where each such layer is unseen only as a box around it is not drawn: one this component
              // hides inside the instance, a checkbox's box and value taken away whole, says nothing of the boolean)
              shown: Object.fromEntries(Object.entries(shownSel[other] || {}).map(([p, [q, around]]) => {
                const seen = (m) => layerShown(m.getClientRects().length, getComputedStyle(m), (zeroShown[other] || []).includes(p));
                const mine = (sel) => [...n.querySelectorAll(sel)].filter((m) => ownLayer(m, n, sel, isRoot));
                const ms = mine(q);
                // (a box not drawn: computed display none, the hidden attribute's too unless CSS draws it again; a display: contents
                // wrapper has no box of its own and hides nothing)
                const boxedOut = (m) => { for (let up = m.parentElement; up && up !== n; up = up.parentElement) if (getComputedStyle(up).display === 'none') return true; return false; };
                return [p, shownState(ms.map((m) => [seen(m), boxedOut(m)]), aroundGone(around, id, mapped, (q2) => !!document.querySelector(q2)))];
              })),
              // (its own root's included; none hidden, read to screen readers only, or of another instance nested in it; each with
              // whether it is aria-hidden: wordsDrawn)
              texts: [n, ...n.querySelectorAll('*')].filter((t) => {
                // (words drawn one block per paragraph, to-markup's data-paragraph, are their text's: one text, never one per block)
                if (t.hasAttribute('data-paragraph') || !t.getClientRects().length || ![...t.childNodes].some((c) => (c.nodeType === 3 && c.textContent.trim()) || (c.nodeType === 1 && c.hasAttribute('data-paragraph') && c.textContent.trim()))) return false;
                const cs = getComputedStyle(t), r = t.getBoundingClientRect();
                if (cs.visibility === 'hidden' || +cs.opacity === 0 || r.width <= 1 || r.height <= 1) return false;
                for (let up = t === n ? null : t; up && up !== n; up = up.parentElement) if (isRoot(up)) return false;
                return true;
              }).map((t) => [wordsAsDrawn(t, getComputedStyle(t)), !!t.closest('[aria-hidden="true"]')]),
              // its icons' names, all and by the swapped layer each is drawn in
              ...glyphsDrawn(n, swapSel[other], iconRe, isRoot, ownLayer) });
            // its own styling over its component's root (a toggle's fill on its toggle item), folded back where it is that root's
            // (ownStyling); drawn over its parent where it paints, as a box is
            // (no arc: its component's drawing; an outline is its own stroke where this component writes it (css.mjs draws an
            // outside or centred stroke as one), kept below only so, INSTANCE_CSS, never a ring of a box of its own, ::after)
            // (off the box it draws: a host that draws none, display: contents, draws it through its control, where to-code
            // writes this component's override on it, `> button`)
            // (all read off the box it draws, ownBoxOf, decided once the walk is done: whether its one child is a layer read as
            // its own part is known only then, as the reads after the walk see it, boxAt)
            // (or the box its own mapping names its root under its host, ownRoots: a fieldset a custom element draws on)
            // (or the box its own mapping names its root under its host, ownRoots: a fieldset a custom element draws on), chosen
            // once, placedBoxOf, and recorded for the reads after the walk, which find its declarations on it (boxAt, styledAt)
            // (its opacity as a box's: kept below only where this component's own rule writes it, INSTANCE_CSS)
            { const ie = out[out.length - 1]; afterWalk.push(() => { const pb = placedBox(n, getComputedStyle, ownRoots && ownRoots[other], ownBox, boxOpacity), bx = pb.box, op = pb.opacity; if (pb.at) ie.boxAt = pb.at; if (pb.flow) ie.flowAt = pb.flow; if (pb.unread) ie.rootUnread = pb.unread;
            if (op < 1) ie.opacity = +op.toFixed(3); else ie.opaque = true;
            // (whether its own children can be drawn over one another as laid out: stackLikeDesign reads it)
            if (childrenMeet(bx, getComputedStyle)) ie.overlap = true;
            // (and what of its own spills past it, as its parts out of the flow: spilledBoxes; its box clipping by any value too)
            { const sp = placedSpills(bx, getComputedStyle, spillingParts, clipsOverflow); if (sp.length) ie.spill = sp; if (clipsOverflow(getComputedStyle(bx).overflow)) ie.clipped = true; }
            boxStyling(ie, bx); if (!ie.border && !(ie.outline && !ie.outline.auto) && !(ie.ownOutline && !ie.ownOutline.auto)) ie.strokeless = true; { const cs = getComputedStyle(bx); if (clear(cs.backgroundColor) && cs.backgroundImage === 'none') ie.fillless = true; if (shadowOnlyRings(cs.boxShadow)) ie.shadowless = true; if (cs.overflow === 'visible' && drawsPast(bx, getComputedStyle, clipsOverflow)) ie.clipless = true; else if (cs.overflow === 'visible') ie.openBox = true; if (cs.mixBlendMode === 'normal') ie.blendless = true; } if (ie.radius === undefined && !pb.unread && getComputedStyle(bx).display !== 'contents') ie.squared = true; delete ie.arc; delete ie.clipBox; delete ie.mixBlend; { const o = ie.ownOutline || (ie.outline && !ie.outline.after ? ie.outline : null); delete ie.outline; delete ie.ownOutline; if (o) ie.ownOutline = o; } if (ie.background) { let a = bx.parentElement; while (a && !ie.under) { const bg = getComputedStyle(a).backgroundColor; if (!clear(bg)) ie.under = bg; a = a.parentElement; } } }); }
            // the layers the mapping names inside it, where the mapping names it too, at any depth of placing (opensPlaced; an
            // unmapped one's code id, avatar2, is not yet the design's, avatar_2, so its overrides could not be told apart)
            // (each at its place among the component's own drawn children, which this reading does not all read)
            if (opensPlaced(inside, id, n.hasAttribute('data-figma-id'))) { let i = 0; for (const c of n.children) { const cs = getComputedStyle(c); if (cs.display === 'none' || cs.visibility === 'hidden') continue; walk(c, id, i++, id); } }
            return; }
          // an icon set's name for it, where its markup says it (data-icon) or its class carries one (lucide-circle-x), as Figma's swap names it
          // a vector the markup draws as an SVG of its own paths (to-markup's svg data-vector, rules.mjs vectorAsSvg): its
          // paths, its fill and its stroke as the sheet gives them to the path, read below (vectorRead); no icon's colour
          if (kind === 'graphic' && tag === 'svg' && n.hasAttribute('data-vector')) { if (/px$/.test(s.width)) e.width = px(s.width); if (/px$/.test(s.height)) e.height = px(s.height); e.vectorSvg = { paths: [...n.querySelectorAll(':scope > path')].map((x) => x.getAttribute('d') || ''), fill: s.fill, stroke: s.stroke, width: s.strokeWidth, cap: s.strokeLinecap, dash: s.strokeDasharray }; }
          else if (kind === 'graphic') { if (/px$/.test(s.width)) e.width = px(s.width); if (/px$/.test(s.height)) e.height = px(s.height); e.icon = s.color; if (tag !== 'svg') { e.mark = true; if (n.querySelector('svg')) e.svgInside = true; } const set = iconRe && [...n.classList].map((c) => c.match(new RegExp(iconRe))).find(Boolean); if (n.getAttribute('data-icon')) e.asset = n.getAttribute('data-icon'); else if (set) e.asset = set[1]; else if (boxGlyph) e.asset = boxGlyph; if (n.getAttribute('data-icon-size')) e.iconSize = n.getAttribute('data-icon-size'); if (n.getAttribute('data-key')) e.markKey = n.getAttribute('data-key'); if (boxGlyph && n.children[0].hasAttribute('data-own-icon')) e.ownIcon = true; try { const w = JSON.parse(n.getAttribute('data-with') || 'null'); if (w && typeof w === 'object' && !Array.isArray(w)) e.markWith = w; } catch { /* none said */ } }
          else if (kind === 'text') { if (entryEl && !n.value) { e.color = getComputedStyle(n, '::placeholder').color; e.placeheld = true; } else if (s.backgroundClip === 'text' && s.backgroundImage !== 'none') { const r = n.getBoundingClientRect(); e.color = s.backgroundColor; e.textPaint = { image: s.backgroundImage, size: s.backgroundSize, repeat: s.backgroundRepeat, w: r.width, h: r.height }; } else e.color = s.color; e.type = typeOf(n, s); e.textAlign = s.textAlign === 'left' ? 'start' : s.textAlign === 'right' ? 'end' : s.textAlign; { const va = alignedOf(n, s); if (va) e.verticalAlign = va; } e.content = text; { const runs = !entryEl && runsAsDrawn(n, s); if (runs) e.colorRanges = runs; } }
          // an icon mark, a placed component drawn as the empty element to-markup leaves for it (one the store does not hold),
          // is a box to-code styles as the instance's own: its stroke, corners and clipping read as a box's, its fill
          // staying the glyph's colour (above)
          // (a fill of its own, its box painted, where no mask cuts a glyph out of it: a placed component's own fill, a
          // navigation bar's surface, which to-code writes as a box's, never the glyph's colour, which it keeps only where
          // something inside draws one: glyphless)
          // (and its layout, the room about the glyph a component the library does not hold keeps in its frame, which to-code
          // writes on the mark as a box's)
          // (its box computing no clip, `openBox`: whose rule says so is asked after the walk, as for an instance)
          if (kind === 'graphic' && e.mark) { const own = {}; boxStyling(own); for (const k of MARK_FIELDS) if (own[k] !== undefined) e[k] = own[k]; if (s.overflow === 'visible') e.openBox = true;
            // (a glyph box whose svg covers it whole: its layout places nothing, fillsBox)
            if (boxGlyph && e.layout && fillsBox(n.getBoundingClientRect(), n.children[0].getBoundingClientRect())) delete e.layout;
            const fill = markFill(s, seeThrough); if (fill) { e.background = fill; if (glyphless(n.children.length, n.textContent, ['::before', '::after'].map((p) => getComputedStyle(n, p).content))) delete e.icon; } }
          // a box inside a placed component the page paints clear: marked, so readCleared reads it cleared where that
          // component's part has a fill (to-code's background none there), never a fill merely unread
          if (paintedClear(inside, kind, e.mark, e.background, s, clear)) e.fillless = true;
          // its blurs, on any kind css.mjs writes them on but a placed component, whose own sheet's they are: filter and
          // backdrop-filter, read back below (blurLayers)
          if (kind !== 'instance' && s.filter && s.filter !== 'none') e.filterCss = s.filter;
          if (kind !== 'instance' && s.backdropFilter && s.backdropFilter !== 'none') e.backdropCss = s.backdropFilter;
          if (kind === 'container' || kind === 'text' || kind === 'slot') {
            boxStyling(e);
            // (a text's background clipped to its glyphs is its fills, read as its colour above: no box fill of its own)
            if (e.textPaint) { delete e.background; delete e.paint; }
            // a box no flex lays out, or one with nothing to hug, has a size of its own (a switch's thumb, an avatar's image)
            if (kind === 'container' && (!n.children.length || !/flex/.test(s.display))) { if (/px$/.test(s.width)) e.width = px(s.width); if (/px$/.test(s.height)) e.height = px(s.height); }
            // placed by code at a point inside its parent (a thumb over its track): where, so a drawing can place it so
            if (parent != null && s.position === 'absolute' && !tn.turned) Object.assign(e, placed(n));
          }
          // a box's own styling as the contract says it: its layout, fill, corners, stroke, clipping and shadow, read off
          // its computed style (a container's, a text's, a slot's; and a placed instance's own, what it sets over its
          // component's root, which derive's ownStyling folds back where it is that root's)
          // (`at`: the element whose box it is, the walked one's own unless said: a placed instance's control, below)
          function boxStyling(e, at = null) {
            const n = at || node, s = at ? getComputedStyle(at) : style;
            if (/flex/.test(s.display)) {
              const A = { 'flex-start': 'start', 'flow-start': 'start', start: 'start', normal: 'start', center: 'center', 'flex-end': 'end', 'flow-end': 'end', end: 'end', 'space-between': 'space-between', stretch: 'stretch' };
              e.layout = { ...flowOf(s, px), align: A[s.justifyContent] || s.justifyContent, crossAlign: A[s.alignItems] || s.alignItems };
            }
            // a grid (css.mjs: Figma's grid layout), never a text's blocks of paragraphs (css.mjs's grid of them, whose row gap
            // is the text's paragraph spacing): its gaps as computed (normal is 0px in a grid, css-align-3 §8.1), its tracks
            // read below from the sheet as written (rules.mjs gridFromSheet), never the browser's resolved list, which holds
            // implicit tracks too (css-grid-1 §7.2.6)
            else if (/grid/.test(s.display) && e.kind !== 'text' && !n.querySelector(':scope > [data-paragraph]')) {
              const g = (v) => (v === 'normal' ? 0 : px(v));
              e.layout = { direction: 'grid', grid: { columnGap: g(s.columnGap), rowGap: g(s.rowGap) } };
            }
            // (start and end by its direction: right to left, the start is the right, paddingOf)
            const pad = paddingOf(s, px);
            // (one on a box no flex or grid lays out is its own, as css.mjs writes a frame's with no auto layout: ownPaddingRead)
            if (Object.values(pad).some(Boolean)) { if (e.layout) e.layout.padding = pad; else e.padding = pad; }
            // (its direction, which side is its start: its padding's and its border's, read below and at the tokens)
            if (s.direction === 'rtl') e.rtl = true;
            if (!clear(s.backgroundColor)) e.background = s.backgroundColor;
            // its background's layers above the colour (a gradient, a colour laid over another): read back as Figma's fills below
            if (s.backgroundImage && s.backgroundImage !== 'none') { const r = n.getBoundingClientRect(); e.paint = { image: s.backgroundImage, size: s.backgroundSize, repeat: s.backgroundRepeat, w: r.width, h: r.height }; }
            { const r = n.getBoundingClientRect(); Object.assign(e, corners([s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius], r.width, r.height, corner)); }
            // an arc drawn as a mask (css.mjs): a conic sweep from the top, back to Figma's angle from the x axis, and a
            // radial cut's ratio as its inner radius
            { const m = String(s.maskImage || s.webkitMaskImage || '').replace(/rgba?\([^)]*\)/g, 'C');
              const c = m.match(/conic-gradient\((?:from (-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)deg,\s*)?C (-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)deg/);
              if (c) { const turn = (a) => +((((a % 360) + 360) % 360).toFixed(2)), from = +(c[1] || 0), r = m.match(/radial-gradient\([^,]*,\s*C ([\d.]+)%/);
                e.arc = { start: turn(from - 90), end: +(turn(from - 90) + +c[2]).toFixed(2), inner: r ? +(+r[1] / 100).toFixed(4) : 0 }; } }
            // a vector's own outline drawn as the box's clip (css.mjs, rules.mjs pathsToCss), read back below as its paths
            // (where the box is one the markup draws a vector as: empty, hidden from readers; rules.mjs pathsOfBox)
            // (or as a mask of an SVG of its paths, where no one clip says them: rules.mjs pathsToMask)
            if (/^path\(/.test(String(s.clipPath || '')) || /^url\("data:image\/svg\+xml,/.test(String(s.maskImage || ''))) e.clipBox = { clipPath: s.clipPath, maskImage: s.maskImage, width: px(s.width), height: px(s.height), ariaHidden: n.getAttribute('aria-hidden') === 'true', children: n.children.length, text: n.textContent, icon: n.hasAttribute('data-icon') };
            // its blend (css.mjs mix-blend-mode), read back below in Figma's spelling
            if (s.mixBlendMode && s.mixBlendMode !== 'normal') e.mixBlend = s.mixBlendMode;
            // a focus ring drawn as the box's outline (taking no room): read, and drawn below as the layer the design has;
            // the browser's own, style auto, is painted too, at any width (outlineDrawn), so it is read as the ring it draws
            { const o = outlineDrawn(s, n); if (o) e[o.dashed ? 'ownOutline' : 'outline'] = { color: s.outlineColor, ...o, ...(() => { const r = n.getBoundingClientRect(), c = corner(s.borderTopLeftRadius, r.width, r.height); return { radius: c.radius, full: !!c.full }; })() }; }
            // or as the outline of a box of its own over this one (::after, to-code's ring where this box keeps its corners):
            // read the same way, its corners that box's, its offset from this box's edge (that box stands `d` inside it), and how
            // far the outline stands past that box's own edge, which its corner grows by (`grow`: to-code's ringBox draws a ring
            // whose corner is no more than its clearance on a box at the ring's own edge, the outline inside it)
            // (beside its own outline too: then that outline is the box's own stroke, as css.mjs draws one outside, centred or dashed)
            { const o = afterRing(s, getComputedStyle(n, '::after'), n.getBoundingClientRect(), corner, outlineDrawn); if (o) { if (e.outline) e.ownOutline = e.outline; e.outline = o; } }
            // a ::after drawing a conic ring (css.mjs, an angular gradient stroke: rules.mjs angularRingCss): what
            // angularRingRead takes back to the stroke, below
            { const f = getComputedStyle(n, '::after');
              if (f.content && f.content !== 'none' && /conic-gradient/.test(f.backgroundImage) && /^exclude(, exclude)*$/.test(f.maskComposite)) e.conicRing = { image: f.backgroundImage, left: parseFloat(f.left), padLeft: parseFloat(f.paddingLeft), padTop: parseFloat(f.paddingTop), transform: f.transform, w: parseFloat(s.width), h: parseFloat(s.height) }; }
            // a ::before over the whole box drawing a shadow under a blend (css.mjs, a blended effect layer no box-shadow
            // carries): its layers, read below as the shadow's top ones in that blend, as the page renders them
            { const f = getComputedStyle(n, '::before');
              if (f.content && f.content !== 'none' && f.position === 'absolute' && f.boxShadow && f.boxShadow !== 'none' && f.mixBlendMode && f.mixBlendMode !== 'normal' && ['top', 'right', 'bottom', 'left'].every((k) => parseFloat(f[k]) === 0)) e.blendShadow = { css: f.boxShadow, blend: f.mixBlendMode }; }
            // a css border takes room, as a Figma stroke in the layout does: each side's width, one where all are alike
            const EDGES = ['Top', 'Right', 'Bottom', 'Left'];
            const bw = EDGES.map((k) => (s[`border${k}Style`] !== 'none' ? px(s[`border${k}Width`]) || 0 : 0));
            const layers = String(s.boxShadow) === 'none' ? [] : String(s.boxShadow).split(/,(?![^(]*\))/);
            // a stroke on some sides drawn as offset rings (css.mjs writes them so: values.mjs sideStrokes reads them back)
            // (an all-round inset ring before them is that stroke, not sides; one after them, an inner shadow beside the sides, is
            // that effect: css.mjs lists a stroke's rings before the effect's)
            const ss0 = bw.some(Boolean) ? null : sideStrokes(layers);
            const ss = ss0 && !layers.some((p, i) => insetStroke(p) && insetStroke(p).width > 0 && i < Math.max(...ss0.used)) ? ss0 : null;
            let capped = null;
            // a centred stroke drawn as an inset and an outer ring, half its width each (css.mjs, where an outline would snap it)
            const centred = bw.some(Boolean) ? null : centreRing(layers);
            // an outside one beside an effect, the first ring beside a clear outline of its width (css.mjs: outsideRing)
            const outside = bw.some(Boolean) || ss || centred ? null : outsideRing(layers, { style: s.outlineStyle, width: s.outlineWidth, colour: s.outlineColor, offset: s.outlineOffset });
            if (bw.some(Boolean)) {
              const color = s[`border${EDGES[bw.findIndex(Boolean)]}Color`];
              e.border = { color, ...borderSides(bw, s.direction === 'rtl'), inLayout: true };
              // (dashed, as css.mjs writes a dashed stroke that takes room)
              if (EDGES.some((k, i) => bw[i] && s[`border${k}Style`] === 'dashed')) e.border.dash = 'dashed';
              // (a gradient over it, as css.mjs paints a gradient stroke: its image and the box, for fillsFromCss to read)
              if (s.borderImageSource && s.borderImageSource !== 'none') { const r = n.getBoundingClientRect(); e.border.image = { image: s.borderImageSource, w: r.width, h: r.height }; }
              // a line's square cap, its edge shadowed half its width along it each way (css.mjs; lineCap)
              capped = e.border.dash ? null : lineCap(bw, color, layers);
              if (capped) e.border.cap = capped.cap;
            }
            // a stroke drawn as an inset shadow with no offset and no blur is a border (values.mjs insetStroke, as the code audit reads it)
            else if (ss) e.border = { color: ss.colour, width: ['top', 'end', 'bottom', 'start'].map((k) => px(ss.sides[k])), sides: ss.sides, ...(ss.align === 'outside' && { align: 'outside' }), ...(clear(ss.colour) && { clearRing: true }) };
            else if (centred) e.border = { color: centred.colour, width: centred.width, align: 'center' };
            else if (outside) e.border = { color: outside.colour, width: outside.width, align: 'outside' };
            // (the first such ring alone: one after it, an inner shadow of no offset or blur beside the stroke, is that effect)
            let strokeAt = -1;
            if (!bw.some(Boolean) && !ss && !centred && !outside) { strokeAt = layers.findIndex((p) => insetStroke(p) && insetStroke(p).width > 0); if (strokeAt >= 0) { const st = insetStroke(layers[strokeAt]); e.border = { color: st.colour, width: px(st.width) }; } }
            if (s.overflow === 'hidden') e.overflow = 'hidden';
            // (and clipping by any value, read whole for what it holds that spills: spilledBoxes)
            if (clipsOverflow(s.overflow)) e.clipped = true;
            // its shadow: drop shadows and inner ones
            // every shadow but the border read above: an inset one with no offset or blur, or a side's ring
            // (a ring of no width draws nothing; one of width the stroke taken above alone, the rest effects)
            const isBorder = (p, i) => (!!insetStroke(p) && (insetStroke(p).width === 0 || i === strokeAt)) || !!(ss && ss.used.includes(i)) || !!(capped && capped.used.includes(i)) || !!(centred && centred.used.includes(i)) || !!(outside && outside.used.includes(i));
            // (with where each stands among the computed layers: shadowDrops)
            const drops = shadowDrops(layers, isBorder);
            if (drops) Object.assign(e, drops);
            // the side rings taken as a border, with the shadow they came from: a style that draws them itself takes them back (below)
            if (ss) { e.shadowAll = layers.join(','); e.ringsUsed = ss.used.map((i) => layers[i]); }
          }
          // what it is drawn over: the nearest ancestor that paints, for a translucent colour's token
          let a = kind === 'container' && e.background ? n.parentElement : n, under = null;
          while (a && !under) { const bg = getComputedStyle(a).backgroundColor; if (!clear(bg)) under = bg; a = a.parentElement; }
          e.under = under;
          out.push(e);
          // a box's children, and its own words where it has them beside its children (a label written straight
          // into a link beside its icon): a text part of its own, where it sits among them
          // (and a slot's own sample, drawn while it is given nothing: its parts)
          if (kind === 'container' || fills || (filled && filled[2])) {
            let i = 0, said = false;
            for (const c of n.childNodes) {
              if (c.nodeType === 1) walk(c, id, i++, inside);
              // (inside a placed instance, only words the mapping names: the rest are that component's)
              else if (c.nodeType === 3 && text && !said && (!inside || n.hasAttribute('data-figma-text')) && plain(c.textContent).replace(/ /g, '')) {
                said = true;
                let tid = n.getAttribute('data-figma-text') || `${id === 'root' ? '' : `${id}/`}text`;
                seen[tid] = (seen[tid] || 0) + 1; { const base = tid; tid = repeatId(tid, seen[tid], taken); if (tid !== base) seen[tid] = (seen[tid] || 0) + 1; }
                // drawn over this box's own fill where it paints one, else over what this box is drawn over
                const over = clear(s.backgroundColor) ? under : s.backgroundColor;
                // (its boxes, its words' own run by run, so a sibling drawn over them is seen to overlap: wordsRect)
                const rects = new Function(`return ${wordsRectSrc}`)()(n, document.createRange(), wordNodes);
                out.push({ id: tid, kind: 'text', parent: id, order: i++, color: s.color, type: typeOf(n, s),
                  textAlign: s.textAlign === 'left' ? 'start' : s.textAlign === 'right' ? 'end' : s.textAlign, content: text, under: over, ...(rects && { rects }) });
              }
            }
          }
        };
        // (measured as laid out, each turn kept: unturn)
        const { turned, mirrors, restore } = new Function(`return ${unturnSrc}`)()(root);
        const afterWalk = [];
        try { walk(root, null, 0); for (const f of afterWalk) f(); } finally { restore(); }
        // an order counts only the siblings drawn
        const byParent = {}; for (const e of out) if (e.parent != null) (byParent[e.parent] = byParent[e.parent] || []).push(e);
        // (one inside a placed component keeps its place among that component's own, most of which are not read here)
        // placed as the browser paints them (rules.mjs siblingOrder): the flow by CSS order before the markup's (a variant
        // that reverses its parts, to-code's `order`), ties as written; a part out of the flow where it paints, never by an order
        // (a box whose children say by z-index that the first paints on top, as to-code writes firstOnTop for a box of two
        // or more: rules.mjs stackedFirst; each child's order the reverse of its paint, the box's layout first on top)
        const [siblingOrder, stackedFirst, childOrder] = new Function(`return ${siblingOrderSrc}`)();
        // (taken before any box is cleared from the parts below)
        const spills = spilledBoxes(out, spillingParts, clipsOverflow), spilled = (e) => spills.get(e) || [];
        for (const e of out) { delete e.spill; delete e.clipped; }
        for (const [pid, xs] of Object.entries(byParent)) {
          // (inside a placed component too, where the box's own layout is not read: its children's order all the same)
          const { first, ranked } = childOrder(xs, siblingOrder, stackedFirst), box = first !== false && out.find((e) => e.id === pid);
          if (box && first && box.layout) box.layout.firstOnTop = true;
          // (which way their z-index counts the code does not say: read as painted, and noted, below)
          if (box && first === null) box.stackUnknown = true;
          // (two children whose boxes intersect, however laid out: a grid cell, a margin; stackLikeDesign reads a placed
          // instance's, a container's stacking being kept as read wherever it draws two, 2026-12-10)
          // (a box's own words by their runs, wordsRect: two boxes of one child never count)
          // (and the boxes of a part out of the flow it holds at any depth, unclipped on its way up: a menu a header opens,
          // placed past the header's box over the content after it, spilledBoxes)
          const rs = xs.flatMap((e) => [...(e.rects || (e.rect ? [e.rect] : [])), ...spilled(e)].map((r) => [r, e])), meet = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.5 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.5;
          const host = rs.some(([a, x], i) => rs.slice(i + 1).some(([b, y]) => x !== y && meet(a, b))) && out.find((e) => e.id === pid);
          if (host) host.overlap = true;
          ranked.forEach((e, i) => { if (!e.keepOrder) e.order = i; delete e.keepOrder; delete e.cssOrder; delete e.stack; delete e.rect; delete e.rects; });
        }
        return out;
      }, [rootAt, others, L.instancePattern, L.container, namedAt(named, drawnHere(), glyphs, (id) => (figmaContract ? layerNamesOf(figmaContract, id) : [])), partClass, partModifiers, iconClass, cornerOf.toString(), Object.fromEntries([100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((w) => [w, weightName(w)])), insetStroke.toString(), marks, !L.root, shownSel, swapSel, sideStrokes.toString(), elementOfLayer.toString(), entryIds, modeKeys, unturn.toString(), opensPlaced.toString(), nameInside.toString(), designNames, `[${cssOrderOf.toString()}, ${cellOf.toString()}, ${keptPlace.toString()}]`, cornersOf.toString(), glyphsDrawn.toString(), ownLayer.toString(), textTypeOf.toString(), `[${wordsAsDrawn.toString()}, ${wordNodes.toString()}, ${runsAsDrawn.toString()}]`, `[${paddingOf.toString()}, ${borderSides.toString()}]`, stackOf.toString(), `[${siblingOrder.toString()}, ${stackedFirst.toString()}, ${childOrder.toString()}, ${spilledBoxes.toString()}, ${spillingParts.toString()}, ${clipsOverflow.toString()}, ${placedSpills.toString()}, ${drawsPast.toString()}]`, liftsAlone.toString(), turnOf.toString(), `[${shadowOnlyRings}, ${shadowDrops}]`, `[${ownBoxOf.toString()}, ${boxOpacity.toString()}, ${laidOutOf.toString()}, ${laidOutRect.toString()}, ${placedBoxOf.toString()}]`, flowOf.toString(), `[${layerShown.toString()}, ${shownState.toString()}, ${aroundGone.toString()}]`, markFill.toString(), zeroShown, seeThrough.toString(), glyphless.toString(), alignedOf.toString(), wordsRect.toString(), MARK_FIELDS, [paintedClear.toString(), outlineDrawn.toString(), glyphBox.toString(), fillsBox.toString(), listWrapper.toString(), repeatId.toString(), afterRing.toString()], childrenMeet.toString(), `[${lineCap.toString()}, ${centreRing.toString()}, ${outsideRing.toString()}]`, Object.fromEntries(named.map(([q, id]) => [id, q])), stateModes.toString(), stateKeyed, ownRoots, [figmaNameProperty.toString(), statedName.toString(), figmaModesProperty.toString(), figmaWithProperty.toString()], [`[${flagsTakenBy}, ${flagsInside}]`, [...HTML_BOOLEAN]]]);
      if (!raw) throw new Error(`${rootAt} drew nothing with ${JSON.stringify(args)}`);
      // a box whose children say by z-index how they stack but not the design's order of them (one in the flow, no CSS
      // order: rules.mjs stackedFirst): its children read as painted, and said so; the box keeps the mark (stackUnknown),
      // to-figma's one row for it, its children's order compared in the design's direction (ranked)
      for (const e of raw) if (e.stackUnknown) {
        const said = `${e.id}: its children say how they stack by z-index, but not the design's order of them (one child in the flow, no CSS order), so not which way it counts; read as painted`;
        if (!notes.includes(said)) notes.push(said);
      }
      // a name its id here spells back is no name of its own (a placed menu's "Action footer" at actionFooter), by
      // derive's own test, which keeps one the id does not say ("Context menu item / Default", "Item 2" at item2)
      for (const e of raw) if (e.name && (e.parent == null || !keepsName(e.name, e.id))) delete e.name;
      // each element's matched styles fetched once for all the properties this render reads of it
      // (through the read cache, where the reading has one: read-cache.mjs; fetchLevels' source is part of the question)
      const styles = L.cache ? Object.assign(new Map(), { through: (sel, f) => L.cache.step('levels', `${fetchLevels}\0${sel}`, f) }) : new Map();
      // (with no read cache, the browser leg: the selectors the last render asked for, fetched together first, and this
      // render's asks noted for the next. A component's renders ask much the same: board-card's 15,808 asks over 894
      // renders, 205 of its 590 s, 2026-12-06; a `::` key is not noted: its base selector's fetch fills it)
      if (!L.cache) {
        await prefetchLevels(L.tab, L.levelsAsked || [], styles);
        const asked = L.levelsAsked = [], get = styles.get.bind(styles);
        styles.get = (k) => { if (!k.includes('::')) asked.push(k); return get(k); };
      }
      // the element each part's own styling is written on: a placed instance whose host draws no box (display: contents),
      // its control (ownBoxOf, where boxStyling read it; to-code writes its override there), else the part itself
      // (each placed instance's box, as the walk chose it, boxAt: its styling's declarations are found on that box, and
      // its place in its parent's flow on the box there, its control where the host draws none, never an inner root)
      const boxAt = new Map(raw.filter((e) => e.boxAt).map((e) => [e.id, e.boxAt])), flowBoxAt = new Map(raw.filter((e) => e.flowAt).map((e) => [e.id, e.flowAt]));
      for (const e of raw) { if (e.rootUnread) notes.push(`${e.id}: its component's root (${e.rootUnread}) is no selector the browser parses, so its styling is read off its host`); delete e.boxAt; delete e.flowAt; delete e.rootUnread; }
      const styledAt = (id) => (boxAt.has(id) ? `[data-contract-id="${id}"] ${boxAt.get(id)}` : boxSelector(id, null));
      // whether this component's own rule (or a host's it places) writes `prop` on the placed one, holderOf: untold, no
      // rule is called this one's, and the reading says so and carries it (sayUntold)
      const slugs = new Map(raw.map((e) => [e.id, e.slug])), parentOf = new Map(raw.map((e) => [e.id, e.parent]));
      // (what holds a part: the placed ones it stands in, by the page or by its id, and the component read, the root)
      const holdersOf = (id) => { const ids = new Set(); for (let p = parentOf.get(id); p && p !== 'root' && !ids.has(p); p = parentOf.get(p)) ids.add(p); const up = id.split('/'); for (let i = up.length - 1; i > 0; i--) ids.add(up.slice(0, i).join('/')); return [...[...ids].filter((p) => slugs.get(p)).map((p) => [slugs.get(p), boxSelector(p, null)]), [name, '[data-contract-id="root"]']]; };
      const hookOf = (id) => { const e = (m.elements || {})[id]; if (e) return typeof e === 'string' ? e : e.selector || null; const up = id.split('/'); for (let i = up.length - 1; i > 0; i--) { const ps = partsBySlug.get(slugs.get(up.slice(0, i).join('/'))); if (ps) return ps[up.slice(i).join('/')] || null; } return null; };
      const ruledAt = async (id, at, prop, slugOf = slugs.get(id), say = (why) => sayUntold(C, why)) => {
        const held = holdersOf(id), rule = await authoredRule(L.tab, at, prop, styles);
        const by = await holderOf(L.tab, call, rule, at, boxSelector(id, null), { slug: slugOf, owner: L.sheetOwner ? L.sheetOwner() : null, hook: hookOf(id), holders: held.map(([f]) => f), outer: held.filter(([f]) => f === slugOf).map(([, q]) => q) });
        if (by === null) say(`${id}: whose rule writes its ${prop} cannot be told (${rule.selector}); not read as this component's`);
        return [rule && rule.selector, by === true];
      };
      const flowAt = (id) => (flowBoxAt.has(id) ? `[data-contract-id="${id}"] ${flowBoxAt.get(id)}` : boxSelector(id, null));
      // a whole computed border may be a floored one (1.5px reads 1px): the cascade's, as the code audit reads it
      for (const e of raw) if (e.border && Number.isInteger(e.border.width)) { const w = await authoredWidth(L.tab, styledAt(e.id), 'border-top-width', { cache: styles }); if (w != null && Math.floor(w) === e.border.width) e.border.width = w; }
      // and a whole computed outline offset may be a snapped one (Chrome rounds it as a border width, CSSWG #12906: a 1px
      // stroke across the edge, calc(1px / -2), computes -1px, as one inside would): the cascade's, resolved where it is
      // written (a custom property, a calc), kept where its snapping gives back what computed
      // (only an outline on the element itself, never a ring a ::after draws, whose offset is its own rule's; and only a
      // negative one, a stroke across or inside the edge: a positive half pixel stays as computed)
      for (const e of raw) for (const o of [e.outline, e.ownOutline]) if (o && !o.after && o.offset + (o.auto || 0) < 0 && Number.isInteger(o.offset)) {
        const said = await authoredWidth(L.tab, styledAt(e.id), 'outline-offset', { raw: true, cache: styles });
        const v = said && (/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px$/.test(said.trim()) ? parseFloat(said) : await call(L.tab, lengthAt, [styledAt(e.id), said]));
        if (typeof v === 'number' && Number.isFinite(v) && snappedOffset(v) === o.offset + (o.auto || 0)) o.offset = v - (o.auto || 0);
      }
      // a box the code sizes itself (height: 24px, a minimum), which a hug would lose: the cascade's own value,
      // as the contract's minHeight/minWidth (Figma's min sizes on an auto layout)
      // written physically or logically (block-size is height in a horizontal writing mode), in px or rem
      // (the root's font size the page computes, for a rem: none readable, said, and no rem length is read (lengthPx refuses
      // it), never 16 taken in its place)
      if (C.remPx == null) {
        C.remPx = await call(L.tab, () => parseFloat(getComputedStyle(document.documentElement).fontSize) || null);
        const why = 'the root font size could not be read: no length written in rem is read';
        if (C.remPx == null && !notes.includes(why)) notes.push(why);
      }
      // where a text is cut: the declarations of the element that holds its words; white-space as it computes, as a
      // parent's nowrap reaches the words (an inherited property)
      const readCut = async (e, loose) => {
        const sel = `[data-contract-id="${loose ? e.parent : e.id}"]`, cut = {};
        for (const p of LINES_CSS) cut[p] = await authoredWidth(L.tab, sel, p, { raw: true, cache: styles });
        // (a text written never to wrap, and not cut, grows both ways whatever size it states: rules.mjs autoResizeOf)
        const nowrap = e.kind === 'text' && writtenNowrap(cut['white-space'], loose, e.width === 'fill');
        cut['white-space'] = await call(L.tab, (q) => { const n = document.querySelector(q); return n ? getComputedStyle(n).whiteSpace : null; }, sel);
        const lines = linesFromCss(cut, e.content);
        // (and one whose minimum height is its words' own grows down at the height it states: css.mjs)
        const grows = e.kind === 'text' && !loose && !lines && growsDown(await authoredWidth(L.tab, sel, 'min-block-size', { raw: true, cache: styles }) || await authoredWidth(L.tab, sel, 'min-height', { raw: true, cache: styles }));
        if (e.kind === 'text') e.autoResize = autoResizeOf(e.width, e.height, nowrap && !lines, grows);
        // (the overflow a cut needs is the cut's, as css.mjs writes it for one: no clip of the text's own beside it)
        if (lines) { Object.assign(e, lines); if (e.kind === 'text' && e.overflow === 'hidden') delete e.overflow; }
      };
      // (the number as Chrome serves it, kept: never rounded further, nor the design's put in its place, at the precision
      // Chrome serialises it (browser-fact:number-serialised-six-significant-digits); the compare holds the two within
      // that (rules.mjs sameAsRead). Only the float noise of the rem's scaling is cut, at twelve significant digits)
      const lengthOf = (v) => { const px = lengthPx(v, C.remPx); return px == null ? null : +px.toPrecision(12); };
      // a minimum or maximum the code writes (a set size is the size's own, read with the sizing below)
      // (one taken from a var's computed length: kept only where the tokens name it back, never as the length a window gave)
      const viaVar = new Set();
      // the icon marks (the walk's `mark`), kept here and off the reading
      // (and those of them whose glyph is the box's own masked background, paintsAsBox: the rest paint by an svg's fill)
      const boxMark = new Set(raw.filter((e) => paintsAsBox(!!e.mark, !!e.svgInside)).map((e) => e.id)), svgWrap = new Set(raw.filter((e) => e.mark && e.svgInside).map((e) => e.id)); for (const e of raw) delete e.svgInside;
      const mark = new Set(raw.filter((e) => e.mark).map((e) => e.id)); for (const e of raw) delete e.mark;
      // a box laid out as a grid: its tracks as the sheet writes them, the one place their sizing is said (the computed
      // list is px alone, css-grid-1 §7.2.6); one whose code states no grid, no tracks nor a child's lines (a box centring
      // what it holds), is no Figma grid, read as before (rules.mjs gridFromSheet)
      for (const e of raw) if (e.layout && e.layout.direction === 'grid') {
        const written = Object.fromEntries(await Promise.all([['columns', 'grid-template-columns'], ['rows', 'grid-template-rows'], ['areas', 'grid-template-areas']].map(async ([k, p]) => [k, await authoredWidth(L.tab, styledAt(e.id), p, { raw: true, cache: styles })])));
        const r = gridFromSheet(e.layout, written, { lined: raw.some((x) => x.parent === e.id && x.cell), remPx: C.remPx });
        if (r.layout) e.layout = r.layout; else delete e.layout;
        for (const m of r.notes) notes.push(`${e.id}: ${m}`);
      }
      // (a layer's alignment in its cell that is none of Figma's: said, the cell kept without it; and a cell in a box read
      // as no Figma grid, a text's blocks, dropped)
      for (const x of raw) if (x.cell) {
        if (x.cell.alignUnread) { notes.push(`${x.id}: its ${x.cell.alignUnread.join(', ')} in its grid cell is none of Figma's alignments: not read`); delete x.cell.alignUnread; }
        const up = raw.find((y) => y.id === x.parent);
        if (!up || !up.layout || up.layout.direction !== 'grid') delete x.cell;
      }
      // (a placed instance's too, on the box in its parent's flow: flowAt)
      // the parts turned a quarter (turnOf): laid out by their wrapper, which the parent lays out, never by a place of their
      // own; their minimum and maximum are the wrapper's, on the swapped axis (to-code writes them so)
      const turnedIds = new Set(await call(L.tab, () => [...document.querySelectorAll('[data-contract-turn]')].map((n) => n.getAttribute('data-contract-turn'))));
      // a length the code writes for a property on a box: its own (px or rem), or one written as a token, var(), the length it
      // computes to, which the tokens below name back as that token
      const authoredLength = async (q, css) => {
        const w = await authoredWidth(L.tab, q, css, { raw: true, cache: styles }), own = lengthOf(w);
        return { own, v: own ?? (/^\s*var\(/.test(w || '') ? lengthOf(await call(L.tab, ([q, prop]) => { const n = document.querySelector(q); return n ? getComputedStyle(n).getPropertyValue(prop) : null; }, [q, css])) : null) };
      };
      // (a rule's selector that holds only while the box holds no element: to-code's whileEmpty, EMPTY_FORMS)
      const emptyOnly = (sel) => EMPTY_FORMS.some((f) => String(sel || '').trim().endsWith(f));
      // (a size said to hold only while the box is empty, beside any already said, in derive's order: width, then height)
      const keptWhileEmpty = (e, f) => [...(e.whileEmpty || []), f].sort((x, y) => (x === 'minWidth' ? -1 : y === 'minWidth' ? 1 : 0));
      const SWAP = { minWidth: 'minHeight', minHeight: 'minWidth', maxWidth: 'maxHeight', maxHeight: 'maxWidth' };
      // (a part inside a placed instance: sized there by its component's rules)
      const byId = new Map(raw.map((x) => [x.id, x]));
      const insideInstance = (e) => { for (let p = byId.get(e.parent); p; p = byId.get(p.parent)) if (p.kind === 'instance') return true; return false; };
      // (a mark's minimum over its content box is its glyph's room, which keeps it hugging: to-code markRoom; no minimum)
      for (const e of raw) if (['container', 'slot', 'text', 'instance'].includes(e.kind) || mark.has(e.id)) { const turnedHere = turnedIds.has(e.id), q = turnedHere ? flowSelector(e.id, turnedIds) : flowAt(e.id); const room = keepsRoom(e, mark) && (await authoredWidth(L.tab, q, 'box-sizing', { raw: true, cache: styles }) || '').trim() === 'content-box'; for (const [css, side] of BOUND_CSS) {
        if (room && side.startsWith('min')) continue;
        const field = turnedHere ? SWAP[side] : side;
        const { own, v } = await authoredLength(q, css);
        // (a 0 written as a token, var(), is a minimum the design binds to a token worth 0, read and named back below;
        // a bare 0 is the sheet's own reset (css.mjs: a filling flex item's min-width: 0), no minimum of the design's)
        if ((v || (v === 0 && own == null)) && !(field in e)) {
          // written to hold only while the box holds no element (to-code's whileEmpty, EMPTY_FORMS): said so; inside a
          // placed instance, its component's rule, which derive keeps none of there: not read
          const whileEmpty = emptyOnly(await authoredSelector(L.tab, q, css, styles));
          if (whileEmpty && insideInstance(e)) continue;
          e[field] = v; if (own == null) viaVar.add(`${e.id}.${field}`);
          if (whileEmpty && !(e.whileEmpty || []).includes(field)) e.whileEmpty = keptWhileEmpty(e, field);
        }
      } }
      // a box holding elements at this combination that the sheet sizes while it holds none (to-code's whileEmpty,
      // EMPTY_FORMS: a group a boolean empties, which Figma keeps at its size): the rule is the code's at every
      // combination, so it is read here too, from the stylesheet (emptyRuleOf: nothing on the page is moved); a size its
      // own rule already says, or one no such rule writes, is not. Where every element it holds is drawn as none, the rule
      // cannot apply (the box still holds them), so it is not read: the minimum the design keeps there is missing, a row.
      // What it cannot weigh, and an empty-only rule no part's box matches, are notes
      const sheetEmpty = await call(L.tab, ([src, forms, within]) => new Function(`return ${src}`)()(null, forms, {}, within), [emptyRuleOf.toString(), EMPTY_FORMS, styledAt('root')]);
      for (const why of sheetEmpty.said) if (!notes.includes(why)) notes.push(why);
      if (sheetEmpty.rules.length) {
        const MIN = Object.fromEntries(['minWidth', 'minHeight'].map((f) => [f, BOUND_CSS.filter(([, side]) => side === f).map(([css]) => css)]));
        const held = new Set();
        // (every part's box asked which rules name it, so one no part's box matches is said; only a container's or a
        // slot's sizes read)
        for (const e of raw) {
          const got = await call(L.tab, ([src, q, forms, min]) => { const n = document.querySelector(q); return n ? { ...new Function(`return ${src}`)()(n, forms, min), empty: !n.firstElementChild } : null; }, [emptyRuleOf.toString(), flowAt(e.id), EMPTY_FORMS, MIN]);
          if (!got) continue;
          for (const x of got.seen) held.add(x);
          // (nor a part inside a placed instance: its component's rules size it there, as derive keeps none for it)
          if (!['container', 'slot'].includes(e.kind) || mark.has(e.id) || turnedIds.has(e.id) || insideInstance(e)) continue;
          // (empty here, its rule holds and the reading above took it)
          if (got.empty) continue;
          if (got.hiddenAll) { if (got.matched.length) { const why = `${e.id}: every element it holds drawn as none, so its rule sized while empty never applies; its size while empty not read`; if (!notes.includes(why)) notes.push(why); } continue; }
          for (const why of got.said) if (!notes.includes(`${e.id}: ${why}`)) notes.push(`${e.id}: ${why}`);
          for (const [side, { raw: w, resolved }] of Object.entries(got.sides)) {
            if (side in e || !resolved) continue;
            const v = lengthOf(resolved);
            if (!v) continue;
            e[side] = v; if (lengthOf(w) == null) viaVar.add(`${e.id}.${side}`);
            e.whileEmpty = keptWhileEmpty(e, side);
          }
        }
        // (one naming a box not in the component at this combination is another combination's, read there, or another
        // component's)
        for (const { sel, present } of sheetEmpty.rules) if (present && !held.has(sel)) { const why = `${sel}: a rule sized while empty that no part's box matches; not read`; if (!notes.includes(why)) notes.push(why); }
      }
      // layout and sizing as the code wrote them, read through the one table (rules.mjs) from the element's and its
      // parent's authored declarations: never a measured box, which keeps no hug or fill (CSSOM gives used pixels).
      // A fixed size keeps the length it renders at, which is the length written; a placed part is phase 5's.
      // where no rule sets display, the box's own (a span is inline, a div block): the computed value, which for
      // display is what was written or the element's default, never a measurement
      const unsized = [], pulledBy = {}, insetBy = {};
      const shown = await call(L.tab, (src) => { const turnOf = new Function(`return ${src}`)(); return Object.fromEntries([...document.querySelectorAll('[data-contract-id]')].map((n) => { const P = turnOf(n, getComputedStyle).up; return [n.getAttribute('data-contract-id'), [getComputedStyle(n).display, P ? getComputedStyle(P).display : 'block']]; })); }, turnOf.toString());
      // where each part sits in its parent, all four edges measured from the parent's box (as Figma measures x and y),
      // for an offset written as a token and for a point placed() never measured
      const insets = await call(L.tab, ([src, usrc, tsrc, osrc]) => new Function(`return ${src}`)()(document, usrc, tsrc, osrc), [insetsIn.toString(), unturn.toString(), turnOf.toString(), `[${laidOutOf.toString()}, ${laidOutRect.toString()}]`]);
      // (another component's instance at the props its markup shows, by Figma's names (`w`), with the axes it would take
      // were it not disabled (`enabledAs`) and the swaps naming the glyph it draws (`glyphOf`): read once the walk is done,
      // for where its insides sit (layoutOf, unplacedIn) and for its `with` below)
      const placedProps = (id, x) => {
        const axes = L.axesOf ? L.axesOf(x.slug) : null;
        const fc = official.get(x.slug);
        const w = {};
        // the arg's own attribute (size, data-size) first; else a data attribute holding the value (data-hierarchy for
        // variant); a flag by its presence. Never class, style or the walk's own marks
        // (and each axis's value were it not disabled, where that differs: inheritedDisabled's mark; a mapping that names
        // whole combinations read the same way; the value that asks for no args only where the markup states every other
        // off, an enum at its contract's own default: placedAxes, restStated)
        // (every arg the mapping names, so no axis is read off another's attribute; each axis's default by its word, so a
        // forced pointer state beats it)
        // (a mapping that names whole combinations, where it has no axes: its args are the mapping's too)
        const combos = !axes && L.combosOf ? L.combosOf(x.slug) : null;
        const taken = mappingArgs([...Object.values(axes || {}), combos]);
        const pa = placedAxes(axes, combos, x.attrs, { innerDisabled: x.innerDisabled, takes: x.takes, inner: x.inner, pseudo: C.forwarded.get(id), defaults: fc && L.defaultsOf ? L.defaultsOf(x.slug, fc) : null, taken, dfltOf: (ax, vals) => axisDefault(fc, ax, vals) });
        Object.assign(w, pa.w);
        if (fc && x.texts) Object.assign(w, wordsDrawn(fc, x.texts, props, x.shown, { ...w }));
        // (a text prop it binds to no layer, carried on its element as an attribute (to-markup propsOf `carried`): read
        // from that one attribute alone, as the code gives it; none where the element carries none. S2 F45)
        if (fc && L.carriedAttr) for (const [k, p] of Object.entries(fc.props || {})) if (p.type === 'string' && p.figma && !(p.sets || []).length && w[p.figma] === undefined) { const at = L.carriedAttr(k), v = at.startsWith('data-') ? null : x.attrs[at]; if (v != null) w[p.figma] = v; }
        Object.assign(w, shownRead(fc, w, x.shown));
        // the glyphs it draws and the content it is passed, each to the swap it is given to (swapsRead)
        const untold = new Map(), doubts = [], given = fc ? swapsRead(fc, w, x, passedSwaps(fc, id, raw, (sl) => official.get(sl), (nm) => [...official.values()].find((y) => y.component === nm), w, (k, p, under) => !!figmaContract && swapLayerOf(figmaContract, id, k, fc, p, under), untold, (f) => doubts.push(f), !!L.sheetOwner), swapSpelling, untold) : { w: {}, glyphOf: [] }, glyphOf = given.glyphOf;
        Object.assign(w, given.w);
        // (a drawing's swap its own boolean shows, given where that boolean hides its layer: carried on its element
        // (to-markup hiddenSwap), read from that one attribute where nothing drawn said it, as Figma keeps it on the
        // hidden layer. S2 I9)
        if (fc && L.carriedAttr) for (const [k, p] of Object.entries(fc.props || {})) if (p.figma && w[p.figma] === undefined && hiddenSwap(fc, p)) { const at = L.carriedAttr(k), v = at.startsWith('data-') ? null : x.attrs[at]; if (v != null) w[p.figma] = v; }
        // (the props the sheet states at the forced state, by Figma's names, over the markup's: withStated)
        withStated(w, x.statedWith);
        for (const f of doubts) if (w[f] === undefined) sayUntold(C, `${id}: what its slot "${f}" holds cannot be told from the page; not read`);
        return { w, enabledAs: pa.enabledAs, glyphOf };
      };
      // (a part with no place of its own inside a placed component, unplacedIn: the walk's place for it is left out too)
      // (a placed instance's main's root at the props it is drawn at, `with`, as derive lays its insides out there: an
      // avatar whose root lays out a row but at one appearance places its parts absolutely)
      const withOf = new Map(raw.filter((e) => e.kind === 'instance' && e.attrs).map((e) => [e.id, placedProps(e.id, e).w]));
      const rawWith = raw.map((e) => (withOf.has(e.id) ? { ...e, with: withOf.get(e.id) } : e));
      const layoutOf = placedLayoutOf(mainOf, withOf);
      for (const e of raw) if (e.parent != null && unplacedIn(rawWith, e, layoutOf, mainOf)) { delete e.absolute; if (e.position === 'absolute') delete e.position; }
      // (the parent's length a share of it resolves against, as its sheet writes it, px or rem, at every decimal written:
      // its reading's two decimals would move a share of it past the half hundredth sameAsRead allows; else as read)
      // (`written`: the sheet's length only, null where it writes none, never the reading's own: stretchedLength)
      const writtenRoom = async (u, axis, { written = false, hugged = false } = {}) => {
        if (!(u.id in shown)) return written ? null : u[axis];
        // (the logical property first, as css.mjs writes it, else the physical one; one that is no px or rem length, none)
        const sel = boxSelector(u.id, shown[u.id][0]), len = (w) => { const px = lengthPx(w, C.remPx); return px != null && px >= 0 ? px : null; };
        const sizes = await Promise.all([axis === 'width' ? 'inline-size' : 'block-size', axis].map((p) => authoredWidth(L.tab, sel, p, { raw: true, cache: styles })));
        const own = len(sizes[0]) ?? len(sizes[1]);
        if (own != null) return own;
        // (asked so, one that writes no length hugs what it holds: its box, huggedRoom)
        const hug = hugged ? huggedRoom(sizes, u.box ? u.box[axis === 'width' ? 0 : 1] : null) : null;
        if (hug != null) return hug;
        // (one written no length but placed absolute and stretched between two insets it writes, in a positioned
        // parent: that parent's written room less both, where its box confirms it (stretchedLength), a frame pinned top and
        // bottom whose line is 100% of it; insets only stretch an absolutely positioned box, CSS 2 §10.3.7; a fixed one is placed against the viewport, not its
        // parent, so it is none. Each inset the
        // logical property first, as css.mjs writes it, else the physical one, as insetsOf reads)
        const up = raw.find((r) => r.id === u.parent), ends = axis === 'width' ? [['inset-inline-start', 'left'], ['inset-inline-end', 'right']] : [['inset-block-start', 'top'], ['inset-block-end', 'bottom']];
        const placed = insetsStretch(await authoredWidth(L.tab, sel, 'position', { raw: true, cache: styles }));
        const inset = async ([l, ph]) => lengthOf(String(await authoredWidth(L.tab, sel, l, { raw: true, cache: styles }) ?? '')) ?? lengthOf(String(await authoredWidth(L.tab, sel, ph, { raw: true, cache: styles }) ?? ''));
        const [near, far] = placed ? await Promise.all(ends.map(inset)) : [null, null];
        const between = up && near != null && far != null ? stretchedLength(await writtenRoom(up, axis, { written: true }), near, far, { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: u.box ? u.box[axis === 'width' ? 0 : 1] : null }) : null;
        return between ?? (written ? null : u[axis]);
      };
      // (whether a part's parent is positioned, so the containing block a share of it resolves against: shareOf)
      const positionedUp = async (u) => u.id in shown && /^(relative|absolute|fixed|sticky)$/.test(String(await authoredWidth(L.tab, boxSelector(u.id, shown[u.id][0]), 'position', { raw: true, cache: styles }) || '').trim());
      for (const e of raw) {
        // (where the walk measured the box at its parent's middle: a centre only statedCentre's declarations make one, never a
        // constraint of its own; gone from every part, read or not)
        const centredAt = e.centredAt; delete e.centredAt;
        if (!['container', 'text', 'slot', 'instance', 'graphic'].includes(e.kind)) continue;
        // placed out of the flow: its constraints and far offsets as written, through the table; its point as Figma
        // records x and y, where it sits
        // (the root is placed by whatever shows it, never by Figma: its size is read below)
        // (a part turned in a wrapper that is a box, placed out of the flow: the wrapper is placed, at the box Figma
        // measures, and read so; its own sizes and far edges turned back below, turnedBack)
        const wrapped = turnedIds.has(e.id);
        if (e.id in shown && e.parent != null && (!wrapped || /absolute/.test(String(await authoredWidth(L.tab, `[data-contract-turn="${e.id}"]`, 'position', { raw: true, cache: styles }) || '')))) {
          const pos = {};
          // (a host that draws no box, display: contents, is placed on its control, as to-code writes it: boxSelector)
          for (const p of PLACE_CSS) pos[p] = await authoredWidth(L.tab, wrapped ? `[data-contract-turn="${e.id}"]` : boxSelector(e.id, shown[e.id][0]), p, { raw: true, cache: styles });
          const place = placeFromCss(pos);
          // (fixed is placed against the viewport, not the parent Figma measures from: left to the walk)
          if (place && !/fixed/.test(String(pos.position || ''))) {
            // (in a box of this component's with no auto layout every part is placed so, and the design writes no
            // position there; a placed component's insides keep it, as its entry here carries no layout of its own)
            const up = raw.find((r) => r.id === e.parent);
            // (inside a placed component, a part in a box with no auto layout sits where its component puts it: the
            // design writes no place for it (derive.cjs, inInstance) and an instance cannot move it, so none is read)
            const unplaced = unplacedIn(rawWith, e, layoutOf, mainOf);
            if (!unplaced && outOfFlowIn(up, layoutOf, (u) => mainOf(u.component, u.key))) e.position = 'absolute';
            // where the declarations centre the box in a way the table does not read (a transform that is one translate, auto
            // margins between two insets: statedCentre) and the walk measured it at the middle, centred; never a box that
            // merely sits at the middle (a translate of another length, any other transform), which stays as declared
            const measured = centredAt || {};
            for (const k of ['horizontal', 'vertical']) if (measured[k] && place.constraints[k] === 'min' && statedCentre(pos, k)) place.constraints[k] = 'center';
            // said as the snapshot says it: pinned top left is Figma's default, left out
            if (place.constraints.horizontal === 'min' && place.constraints.vertical === 'min') delete e.constraints; else e.constraints = place.constraints;
            const o = place.offsets, at = { x: insets[e.id].x, y: insets[e.id].y, ...(e.absolute || {}) };
            // (a point the sheet writes as a share of the parent, a scale constraint's 79.7936%, is that share of the
            // parent's length, never the box the engine rounds it to in 1/64 px: shareOf, as for a size below)
            if (up) for (const [k, dim] of [['x', 'width'], ['y', 'height']]) {
              const s = /%\s*$/.test(String(o[k] ?? '')) ? shareOf(o[k], await writtenRoom(up, dim), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: at[k] }) : null;
              if (s != null) at[k] = s;
            }
            // (a far inset as written, from inside the border the parent draws, as Figma's from its outer edge: farEdge)
            if (o.end != null) at.end = farEdge(lengthOf(o.end), up && up.border, 'end') ?? insets[e.id].end;
            if (o.bottom != null) at.bottom = farEdge(lengthOf(o.bottom), up && up.border, 'bottom') ?? insets[e.id].bottom;
            Object.assign(at, centredEdges(at, place.constraints, insets[e.id]));
            if (!unplaced) e.absolute = at;
            // pinned to both edges, its size is theirs; on an axis it is not, its own or what it holds
            // (but turned a quarter, derive keeps its own length there too (QUARTER): the one its insets leave in the parent's
            // written length, stretchedLength, a vertical slider's row of stops 354 between 0 and 0 in 354, its wrapper's
            // height; not known so, none. In its wrapper, each of the parent's axes is its own other one: `own`, and its box's)
            for (const [axis, to, i] of [['width', place.constraints.horizontal, 0], ['height', place.constraints.vertical, 1]]) {
              const own = wrapped ? (axis === 'width' ? 'height' : 'width') : axis, j = wrapped ? 1 - i : i;
              if (to === 'stretch' && unplaced) {
                // (a turned part's wrapper's length on the parent's axis is its own other side, as in the wrapper's branch below)
                const w = String(pos[axis === 'width' ? 'inline-size' : 'block-size'] ?? pos[axis] ?? '').trim();
                const share = /%\s*$/.test(w) && up ? shareOf(w, await writtenRoom(up, axis), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[j] : null }) : null;
                const hugs = designHugsOn(figmaContract, e.id, own);
                const v = unplacedLength(lengthOf(w), share, e.box ? e.box[j] : null, { auto: autoSized(w), hugs });
                if (v != null) e[own] = v; else delete e[own];
                continue;
              }
              if (to === 'stretch') {
                const [n, f] = axis === 'width' ? [o.x, o.end] : [o.y, o.bottom];
                const said = quarter(e.rotation) && up ? stretchedLength(await writtenRoom(up, axis, { written: true, hugged: true }), lengthOf(n), lengthOf(f), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[j] : null }) : null;
                if (said != null) e[own] = said; else delete e[own];
                continue;
              }
              // (its wrapper's other side is a length to-code writes, its own other size: read as written; scaled, the
              // wrapper's share of the parent's length, shareOf, as for an unturned part below; else none)
              if (wrapped) {
                const w = String(pos[axis === 'width' ? 'inline-size' : 'block-size'] ?? '').trim();
                const v = /%$/.test(w) && up ? shareOf(w, await writtenRoom(up, axis), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[j] : null }) : lengthOf(w);
                if (v != null) e[own] = v; else delete e[own];
                continue;
              }
              // (an icon mark is a box the sheet sizes, as in the flow below; an svg draws at its own size)
              if (e.kind === 'graphic' && !mark.has(e.id)) continue;
              const v = String(pos[axis === 'width' ? 'inline-size' : 'block-size'] ?? pos[axis] ?? '').trim();
              // an absolutely placed box with no size of its own shrinks to fit what it holds (css2 §10.3.7), which
              // Figma says as hug where it has auto layout or pads what it holds (its own padding, no layout: boxPadding); a
              // percentage of its parent, or neither, is the length it renders at
              // (as text shrinks to fit its words, and a placed component its own main, which sizes it, where the design's
              // part hugs on that axis: else the size it renders at, so one drawn at the wrong size still shows)
              const designHugs = (e.kind === 'instance' || mark.has(e.id)) && designHugsOn(figmaContract, e.id, axis);
              // (a share of the parent the sheet writes, a scale constraint's 35.625%, is that share of the parent's length, never
              // the box the engine rounds it to: shareOf)
              const share = /%\s*$/.test(v) && up ? shareOf(v, await writtenRoom(up, axis), { positioned: await positionedUp(up), border: !!(up.border && up.border.inLayout), box: e.box ? e.box[i] : null }) : null;
              e[axis] = autoSized(v) && (e.layout || boxPadding(e) || e.kind === 'text' || designHugs) ? 'hug' : lengthOf(v) ?? share ?? (e.box ? e.box[i] : e[axis]);
              if (designHugs && !e.layout && !boxPadding(e) && e.kind !== 'text' && e[axis] === 'hug') A.add('design-hug', `anatomy.${e.id}.${axis}`);
            }
            // (and its far edges as derive writes them, by its own sizes: turnedBack, to-code's turnedBox inverse)
            if (wrapped && e.absolute) e.absolute = turnedBack(e.absolute, e.width, e.height);
            if (e.kind === 'text') await readCut(e, !(e.id in shown));
            continue;
          }
        }
        // (an icon mark, the empty element to-markup leaves for the icon set's component, is a box the sheet sizes: its
        // fill, hug or length read as any box's; an svg draws at its own size)
        if ((e.kind === 'graphic' && !mark.has(e.id)) || e.absolute) continue;
        const own = {}, up = {};
        // words loose in a box (no element of their own) are its anonymous child: the box is their parent
        const loose = e.kind === 'text' && !(e.id in shown);
        // any other part gone from the page between the walk and now (a node a transition replaced) is not guessed at
        if (!loose && !(e.id in shown)) { if (!unsized.includes(e.id)) { unsized.push(e.id); notes.push(`${e.id}: left the page before its sizes were read (a node the page replaced); its size is not read`); } continue; }
        // a host that draws no box of its own (display: contents, a placed button's custom element around its <button>,
        // code-standard rule 8): its size is the control's, the box in its parent's flow, as to-code writes it there
        const contents = !loose && shown[e.id][0] === 'contents';
        // (turned a quarter: its wrapper is the box its parent lays out, its width the part's own height and its height
        // the part's own width, as to-code writes it)
        const turnedHere = turnedIds.has(e.id);
        const ownSel = turnedHere ? `[data-contract-turn="${e.id}"]` : boxSelector(e.id, contents ? 'contents' : null);
        for (const p of SIZING_CSS) {
          own[p] = loose ? null : await authoredWidth(L.tab, ownSel, p, { raw: true, cache: styles });
          // (a control that takes it from its box-less host, `inherit`, has the host's own: to-code writes a placed root's
          // hug there and its holder's size over it, browser-fact:display-contents-passes-inheritance)
          if (contents && /^\s*inherit\s*$/.test(own[p] || '')) own[p] = await authoredWidth(L.tab, boxSelector(e.id), p, { raw: true, cache: styles });
          up[p] = await authoredWidth(L.tab, loose ? `[data-contract-id="${e.parent}"]` : `[data-contract-up~="${e.id}"]`, p, { raw: true, cache: styles });
        }
        if (own.display == null && turnedHere) own.display = 'block';
        if (own.display == null && !loose) own.display = contents ? await call(L.tab, (q) => { const n = document.querySelector(q); return n ? getComputedStyle(n).display : null; }, ownSel) : shown[e.id][0];
        if (up.display == null) up.display = loose ? (shown[e.parent] || [])[0] : shown[e.id][1];
        // the second child in the flow, whose start margin says a gap below 0 (rules.mjs: CSS has none)
        const second = e.layout && raw.filter((x) => x.parent === e.id && x.id in shown && x.position !== 'absolute' && !x.absolute).sort((x, y) => x.order - y.order)[1];
        // (on the box in the flow: a placed component's host that draws none hands it to its control, as to-code writes it)
        const nextSel = second && flowSelector(second.id, turnedIds, shown[second.id][0]);
        const next = second ? Object.fromEntries(await Promise.all(['margin-inline-start', 'margin-block-start', 'margin-left', 'margin-top'].map(async (p) => [p, await authoredWidth(L.tab, nextSel, p, { raw: true, cache: styles })]))) : null;
        const lay = e.layout && layoutFromCss(own, next);
        if (lay) {
          Object.assign(e.layout, { direction: lay.direction, align: lay.align, crossAlign: lay.crossAlign }); if (lay.wrap) e.layout.wrap = true;
          // a gap below 0, said as the second child's pull back: its length, or, written as a token, the length it
          // renders at (the token named from the margin below)
          // taken only where it renders below 0: a token's or a calc()'s sign is its value's (a positive nudge is no gap)
          const at = lay.pulled && await call(L.tab, ([sel, col]) => { const n = document.querySelector(sel); return n ? parseFloat(getComputedStyle(n)[col ? 'marginBlockStart' : 'marginInlineStart']) : null; }, [nextSel, lay.direction === 'column']);
          if (lay.pulled && at < 0) {
            e.layout.gap = lengthOf(lay.gap) ?? at;
            pulledBy[e.id] = { from: nextSel, props: ['margin-inline-start', 'margin-block-start', 'margin-left', 'margin-top'] };
          }
          // a padding below 0, said as its children's margins (css.mjs `inset`: CSS has no padding below 0): a side the box
          // renders at 0 takes the margin below 0 its first child in the flow renders at the start along it, its last at
          // the end, and every one alike across it; never in a grid or a wrapping flow, where to-code says it unread
          // (insetLost), nor from a child not shown (display none: a part a mode hides), which is in no flow
          const flow = lay.direction !== 'grid' && !lay.wrap && raw.filter((x) => x.parent === e.id && x.id in shown && shown[x.id][0] !== 'none' && x.position !== 'absolute' && !x.absolute).sort((x, y) => x.order - y.order);
          if (flow && flow.length) {
            const sels = flow.map((x) => flowSelector(x.id, turnedIds, shown[x.id][0]));
            const ms = await call(L.tab, (qs) => qs.map((q) => { const n = document.querySelector(q); if (!n) return null; const st = getComputedStyle(n), r = st.direction === 'rtl', f = parseFloat; return { top: f(st.marginTop), bottom: f(st.marginBottom), start: f(r ? st.marginRight : st.marginLeft), end: f(r ? st.marginLeft : st.marginRight), pad: { width: f(st.paddingLeft) + f(st.paddingRight), height: f(st.paddingTop) + f(st.paddingBottom) } }; }), sels);
            // (each child's own size and padding as written, so the excess a size below its padding gives back on its far
            // margin stays its own: read only where a far margin is below 0; a padding with a var() in it is none in numbers,
            // where css.mjs gives nothing back)
            const aw = (sel, prop) => authoredWidth(L.tab, sel, prop, { raw: true, cache: styles });
            // (the shorthand's sides apart: top, right, bottom, left, a missing one its opposite's, css-box-4 §3)
            const sidesOf = (v) => { const t = (v || '').match(/(?:[^\s(]+|\([^)]*\))+/g) || []; return [t[0], t[1] ?? t[0], t[2] ?? t[0], t[3] ?? t[1] ?? t[0]]; };
            const inNumbers = async (sel, sides, props) => { const all = sidesOf(await aw(sel, 'padding')); for (const v of [...sides.map((k) => all[k]), ...(await Promise.all(props.map((p) => aw(sel, p))))]) if (/var\(/.test(v || '')) return false; return true; };
            for (const [i, m] of ms.entries()) {
              if (!m || !(m.end < 0 || m.bottom < 0)) continue;
              m.size = { width: lengthOf((await aw(sels[i], 'inline-size')) ?? (await aw(sels[i], 'width'))), height: lengthOf((await aw(sels[i], 'block-size')) ?? (await aw(sels[i], 'height'))) };
              if (!(await inNumbers(sels[i], [1, 3], ['padding-inline', 'padding-inline-start', 'padding-inline-end', 'padding-left', 'padding-right']))) m.pad.width = null;
              if (!(await inNumbers(sels[i], [0, 2], ['padding-block', 'padding-block-start', 'padding-block-end', 'padding-top', 'padding-bottom']))) m.pad.height = null;
            }
            const got = insetPadding(e.layout.padding, lay.direction, ms);
            if (got) { e.layout.padding = got.padding; insetBy[e.id] = Object.fromEntries(Object.entries(got.from).map(([k, i]) => [k, { from: sels[i], props: INSET_PROPS[k] }])); }
          }
        }
        for (const [axis, i] of [['width', 0], ['height', 1]]) {
          const v = sizeFromCss(axis, own, up, { root: e.parent == null }).value;
          if (turnedHere) { const k = axis === 'width' ? 'height' : 'width', j = 1 - i; e[k] = v === 'hug' || v === 'fill' ? v : lengthOf(v) ?? (e.box ? e.box[j] : e[k]); continue; }
          e[axis] = v === 'hug' || v === 'fill' ? v : lengthOf(v) ?? (e.box ? e.box[i] : e[axis]);
          // a root sized by the room it is read in (the room's own width, which from-code set): what it renders at, never
          // the room's number, so a max-width, a margin or a min-width of its own still shows
          if (e.parent == null && room && axis === 'width' && v === `${room}px` && e.box) e.width = e.box[0];
          // a box that hugs but holds no part (a native control's own text, an empty slot): what it hugs is nothing
          // Figma can hold, so the size it renders at is its size (Figma draws an empty box at 100)
          // (a slot holding words is a text that hugs them, not an empty box)
          if (v === 'hug' && ['container', 'slot'].includes(e.kind) && !e.asText && !e.layout && !boxPadding(e) && e.box && !raw.some((x) => x.parent === e.id)) e[axis] = e.box[i];
          // the outer box filling the room it is given: that room, a canvas fact, as derive records Figma's root fill
          if (e.parent == null && v === 'fill' && e.box) e.canvas = { ...(e.canvas || {}), [axis]: e.box[i] };
        }
        // (the room is the design's width: a root read at it holds the design's number)
        if (e.parent == null && room && !turnedHere) {
          const said = sizeFromCss('width', own, {}, { root: true }).value;
          A.add('design-room', ...roomTaken(e, room, rootSaysWidth(own, /^var\(/.test(said) ? await call(L.tab, varWidthOn, [ownSel, said]) : null)));
        } else A.add('design-room', ...roomTaken(e, room));
        // how a text resizes is its sizes, said as Figma says it (rules.mjs)
        if (e.kind === 'text') {
          await readCut(e, loose);
        }
      }
      // values to tokens
      const anatomy = {}, drawn = {}, ring = [];
      // (the collection each token was read from where the build writes its name per collection: heldBy, by where it was read)
      const heldAt = [];
      const asRgba = (v) => { const c = parseColour(v); return c ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${c[3]})` : v; };
      // the token the code wrote a value with: one the custom properties of the css it came from name exactly (namedBy),
      // else the value as read. Never a token found by value, nor the design's own at the spot: a value the code wrote
      // raw is the code's raw value, and the compare holds it to the design's token by value (to-figma roundTrip)
      const tokenNames = { kept: prefixed, slugs: (settings && settings.collectionSlugs) || null };
      const tok = async (kind, v, at, css = [], from = null) => {
        let r = null;
        // (the part's field it is read for, `<id>.<field>`: the css loop below names its own `at`, a selector)
        const field = at;
        // (`from`: the part whose css says it, or the selector of its box where that is not the part's own element)
        const el = from || at.slice(0, at.lastIndexOf('.'));
        // (`background:base`: the colour layer at the bottom of a layered background, the last of its layers, written
        // var() there; `box-shadow:width`, `box-shadow:colour`: that part of the inset stroke a border is drawn with, as written, through
        // the custom properties it names to the tokens set there, external.mjs authoredStrokeVars; `box-shadow:layer<i>of<n>`:
        // the i-th of its n computed layers alone, external.mjs authoredLayerVars). Only a
        // token one of a property's vars names settles it: a guess by value there (a reset's var that holds another value)
        // leaves the next property to say
        // (a side's token from whichever of its longhands and shorthands wins, physical and logical by the element's
        // direction: external.mjs authoredSideVars, values.mjs sideWinner; the direction asked once per element)
        const dirs = new Map();
        const rtlOf = async (at) => { if (!dirs.has(at)) dirs.set(at, await call(L.tab, ([q]) => { const n = document.querySelector(q); return !!n && getComputedStyle(n).direction === 'rtl'; }, [at])); return dirs.get(at); };
        const varsOf = async (at, p) => (shorthandOf(p) ? authoredSideVars(L.tab, at, p, await rtlOf(at), styles) : authoredVars(L.tab, at, p, styles));
        for (const p of css) { const [prop, part] = p.includes('::') ? [p, null] : p.split(':'), at = el.startsWith('[') ? el : styledAt(el); const rawOf = part === 'base' ? await authoredValue(L.tab, at, prop, styles) : null; const layerAt = part && /^layer(\d+)of(\d+)$/.exec(part); const vars = layerAt ? await authoredLayerVars(L.tab, at, prop, +layerAt[1], +layerAt[2], styles) : part === 'base' ? (() => { const ls = splitTop(String(rawOf || '')), m = ls.length && /^\s*var\(\s*(--[\w-]+)/.exec(ls[ls.length - 1]); return m ? [m[1]] : []; })() : part ? await authoredStrokeVars(L.tab, at, prop, part, styles) : await varsOf(at, p); if (vars.length) { const said = namedBy(kind, v, table, vars, tokenNames, designedNames(drawnHere()[field.slice(0, field.lastIndexOf('.'))], field.slice(field.lastIndexOf('.') + 1))); if (said) { r = { token: said }; const h = heldRead(field, said, vars, table, prefixed, tokenNames.slugs); if (h) heldAt.push(h); break; } } }
        return r ? r.token : ['background', 'text', 'icon', 'stroke'].includes(kind) ? asRgba(v) : v;
      };
      // (each part read, by id: where a text sits, for placedEcho)
      const partsRead = Object.fromEntries(raw.map((e) => [e.id, e]));
      for (const e of raw) {
        const { id, under: u, nameBorrowed: borrowed, nameMapped, unspoken, ellipse, wordsOf: wordsSaid, ...x } = e;
        // (the page says a name differs; a name unsaid and the one its id spells back are one: nameBorrowed)
        if (borrowed && nameBorrowed(borrowed.inside, borrowed.at, borrowed.markup, { [borrowed.at]: x.name ?? null })) A.add('design-name-inside-placed', `anatomy.${id}.name`);
        if (nameMapped) declared.add('mapped-layer-names');
        // where a governed mapping gives the design's layer, a part the code draws the same way is built as the
        // design builds it: content that is only words where the design draws a text, a round empty box where
        // it draws an ellipse
        // (in the base anatomy, or added at some props: a divider an action bar draws only with two actions)
        const fa = L.governed && figmaContract && figmaContract.anatomy && (figmaContract.anatomy[id] || (figmaContract.variants || []).map((v) => (v.add || {})[id]).find(Boolean));
        if (x.kind === 'slot' && x.asText && fa && fa.kind === 'text') { A.add('design-text-kind', `anatomy.${id}.kind`); x.kind = 'text'; x.color = x.asText.color; x.type = x.asText.type; x.textAlign = x.asText.textAlign; x.autoResize = autoResizeOf(x.width, x.height); }
        delete x.asText;
        // another component's instance at the props its markup shows: each axis of that component's mapping at the value
        // whose args the markup carries (an attribute with that value, or one named for a true flag), else the value
        // that sets nothing; a swap at the icon it draws
        if (x.kind === 'instance' && x.attrs) {
          const { w, enabledAs, glyphOf } = placedProps(id, x);
          if (Object.keys(enabledAs).length) x.enabledAs = { ...(x.enabledAs || {}), ...enabledAs };
          if (Object.keys(w).length) x.with = w;
          // which of them name the glyph it draws: content, which the swap test below sets aside
          if (glyphOf.length) Object.defineProperty(x, 'glyphOf', { value: glyphOf });
        }
        // (a box computing no clip with nothing drawn past it, `openBox`, looks as a clip would; whether its clip is stopped
        // is said by the rule that wins its overflow: this component's own, written on the instance (css.mjs writes UNCLIPPED
        // as `visible`), stops its component's clip, `clipless` as one drawn past it is; a rule of the placed component's
        // own says nothing. Asked only where that component's root clips at the instance's props, readCleared's own test.
        // S2 F45: a list item whose clip a swipe row stops, read back as its component's clip)
        if (x.kind === 'instance' && x.openBox && !x.clipless && (((m) => (m ? atProps(m, x.with || {}).root || {} : {}))(mainOf(x.component, x.key))).overflow === 'hidden') { if (instanceWrites('overflow', ...await ruledAt(id, styledAt(id), 'overflow'))) x.clipless = true; }
        // (an icon mark, a placed component drawn as one box, likewise: a clip this component's own rule stops there is
        // said, UNCLIPPED, as the design states it on the instance; unsaid it reads as its component's own clip, and the
        // part as the component's own. S2: a swipe row's list item's trailing icon, more_vert's clip stopped. Asked only
        // where the component its mark names (data-key, else its name) clips at the props it says, as for an instance)
        if (x.kind === 'graphic' && x.openBox && x.overflow === undefined && (((m) => (m ? atProps(m, x.markWith || {}).root || {} : {}))(mainOf(x.asset, x.markKey))).overflow === 'hidden') { if (instanceWrites('overflow', ...await ruledAt(id, styledAt(id), 'overflow', ([...official].find(([, y]) => y === mainOf(x.asset, x.markKey)) || [])[0]))) x.overflow = UNCLIPPED; }
        delete x.slug; delete x.attrs; delete x.statedWith; delete x.innerDisabled; delete x.takes; delete x.inner; delete x.glyphs; delete x.layerGlyphs; delete x.texts; delete x.shown; delete x.openBox;
        // an instance's own styling is what this component writes on it: a field whose CSS wins from a rule of the placed
        // component's own (its sheet, a theme) is that component's drawing, whatever the design's root says, never an override
        if (x.kind === 'instance') for (const [f, css] of Object.entries(INSTANCE_CSS)) {
          if (x[f] === undefined) continue;
          // (its opacity compounds its host's and its root's, placedBoxOf: written on either is its own)
          const ats = f === 'opacity' && styledAt(id) !== flowAt(id) ? [styledAt(id), flowAt(id)] : [styledAt(id)];
          let mine = await anyWrites(ats.flatMap((at) => css.map((p) => async (say) => { const [sel, by] = await ruledAt(id, at, p, undefined, say); return instanceWrites(f, sel, by, sel ? null : await authoredValue(L.tab, at, p, styles)); })), (why) => sayUntold(C, why));
          // (an outline on it that is a focus ring is no override: on the toolkit's own page, one written through its ring knob
          // (ringKnobbed, its own naming); on a project's code, whose names are its own, any outline of a focused render)
          if (mine && f === 'ownOutline' && outlineIsRing(L.self, focused, L.self ? [await authoredValue(L.tab, styledAt(id), 'outline', styles), await authoredValue(L.tab, styledAt(id), 'outline-color', styles)] : [])) mine = false;
          if (!mine) delete x[f];
        }
        // (a picture inside it that its component draws itself, at its props, is that component's: ownImage)
        if (x.kind === 'instance' && x.image && ownImage(mainOf(x.component, x.key), x.with, mainOf)) delete x.image;
        // (a drawing the code says is one, by its own markup, is read so first, a rectangle by its structure: drawnShape;
        // the design takes the name back only where it draws a vector with no path, or a line: design-shape, whose rectangle
        // is always the code's own; a box the code does not say is a drawing takes the design's kind, and its shape with
        // it: design-kind, a guess)
        const hasKids = raw.some((r) => r.parent === id), aDrawing = drawnShape(x, { self: !!L.self, unspoken, ellipse }, hasKids);
        A.take(aDrawing ? 'design-shape' : 'design-kind', { anatomy: { [id]: x } }, () => asShape(x, fa, hasKids, fa && (drawnHere()[id] || placedHere(drawnHere(), id, mainOf)), aDrawing));
        drawn[id] = { background: x.background || x.icon || null, color: x.color || null, under: u, border: x.border ? x.border.color : null, box: x.box, layers: !!x.paint };
        delete x.box;
        // (a box with no layout: its padding the sides it has or the code writes, each by its token, ownPaddingRead)
        if (x.padding && !x.layout) { const own = await ownPaddingRead(x.padding, x.rtl, (p) => authoredSide(L.tab, styledAt(id), p, !!x.rtl, styles), (v, p) => tok('space', v, `${id}.padding`, [p])); if (own) x.padding = own; else delete x.padding; }
        if (x.layout) {
          // a 0 padding the code writes is said, as it writes it (paddingSaid)
          // (its padding as written, each side's token: paddingRead)
          // (a side below 0 its children say: its token on the child's margin, insetBy)
          const insetSide = (p) => { const k = Object.entries(paddingCss(x.rtl)).find(([, q]) => q === p)?.[0]; return insetBy[id] && insetBy[id][k]; };
          await paddingRead(x.layout, x.rtl, (p) => authoredSide(L.tab, styledAt(id), p, !!x.rtl, styles), (v, p) => (insetSide(p) ? tok('space', v, `${id}.padding`, insetSide(p).props, insetSide(p).from) : tok('space', v, `${id}.padding`, [p])));
          // a gap below 0 was written as the second child's pull back: its token is there
          const pulled = pulledBy[id];
          if ('gap' in x.layout) x.layout.gap = pulled ? await tok('space', x.layout.gap, `${id}.gap`, pulled.props, pulled.from) : await tok('space', x.layout.gap, `${id}.gap`, [x.layout.direction === 'column' ? 'row-gap' : 'column-gap', 'gap']);
          if ('crossGap' in x.layout) x.layout.crossGap = await tok('space', x.layout.crossGap, `${id}.crossGap`, [x.layout.direction === 'column' ? 'column-gap' : 'row-gap', 'gap']);
          // (a grid's gaps, each by its longhand as css.mjs writes it)
          if (x.layout.grid) for (const [k, p] of [['rowGap', 'row-gap'], ['columnGap', 'column-gap']]) if (k in x.layout.grid) x.layout.grid[k] = await tok('space', x.layout.grid[k], `${id}.${k}`, [p, 'gap']);
        }
        // (its direction, for the border's sides below: right to left, Figma's end is the left)
        const boxRtl = !!x.rtl;
        delete x.rtl;
        // a gradient stroke (css.mjs's border-image): its paint as fillsFromCss reads a gradient layer, every stop named by
        // its token where the code names one; one no Figma paint reads is said
        if (x.border && typeof x.border === 'object' && x.border.image) {
          const im = x.border.image; delete x.border.image;
          const g = await borderGradient(im, async (c) => tok('background', c, `${id}.border`, ['border-image', 'border-image-source']));
          if (g) x.border.color = g; else notes.push(`${id}: border (a border-image no Figma paint reads)`);
        }
        // an angular gradient stroke drawn as a conic ring on the ::after (rules.mjs angularRingRead), every stop named by
        // its token where the code names one, else the raw hex the writer drew (angularRingCss takes no other); one it
        // cannot take back is said
        if (x.conicRing) {
          const o = x.conicRing; delete x.conicRing;
          const ring = angularRingRead(o, o.w, o.h);
          if (!ring) notes.push(`${id}: border (a conic ring on its ::after no Figma stroke reads)`);
          else if (x.border) notes.push(`${id}: border (a conic ring on its ::after beside a stroke of its own)`);
          else {
            const named = async (p) => ({ ...p, stops: await Promise.all(p.stops.map(async (st) => { const c = await tok('background', st.color, `${id}.border`, ['background::after', 'background-image::after']); return { ...st, color: /^(rgba?\(|#)/.test(c) ? st.color : c }; })) });
            x.border = { ...ring, color: Array.isArray(ring.color) ? await Promise.all(ring.color.map(named)) : await named(ring.color) };
          }
        }
        // (a mark's fill read here is its box's, markFill: kept below as its own where nothing replaces it, boxFillKept)
        let boxFill;
        // its fills bottom up (rules.mjs fillsFromCss): the colour, then each layer over it, every colour named by its token
        if (x.paint) {
          const { fills, unread: lost } = fillsFromCss(x.background, x.paint.image, { w: x.paint.w, h: x.paint.h }, (c) => !c, { size: x.paint.size, repeat: x.paint.repeat });
          const named = [];
          // (each layer's colour a token only where a var the code wrote names it, tok: written raw, it stays raw)
          for (const [i, f] of fills.entries()) named.push(typeof f === 'string' && /^IMAGE:/.test(f) ? f : typeof f === 'string' ? await tok('background', f, `${id}.background`, ['background-color', 'background', 'background:base', 'background-image'])
            : await (async () => {
              return { ...f, stops: await Promise.all(f.stops.map(async (st) => ({ ...st, color: await tok('background', st.color, `${id}.background`, ['background-image', 'background']) }))) };
            })());
          // (once, however many renders read it)
          for (const why of lost) if (!notes.includes(`${id}: ${why}`)) notes.push(`${id}: ${why}`);
          // a layer over the colour that is not read: what shows is not the colour alone
          if (lost.length) layered.add(id);
          delete x.paint;
          if (named.length) x.background = named.length === 1 ? named[0] : named;
          boxFill = x.background;
        } else if (x.background) {
          // (a fill the code writes as currentColor, followed up its var chain, painted in the very colour the box
          // inherits, measured: that keyword (to-code writes it); else the token its var chain names (tok))
          // (on the self leg, a glyph ownGlyphColour is run over (saidGlyph, the one set labelGlyphs reads) is no box
          // keywordFill reads: whether its keyword is the glyph's colour is markInherits' decision at this render, below,
          // so a keyword on it at a render is markInherits' alone; a box the code paints that keyword is no surface of its
          // own. Another leg runs no ownGlyphColour: keywordFill reads every box, a mark's too)
          const says = await authoredCurrentColor(L.tab, styledAt(id), 'background', styles);
          const byDesign = glyphKeywordByDesign(L.self, L.figmaOf ? (L.figmaOf(name) || {}).glyphs : null, x);
          const colour = says && !byDesign ? await call(L.tab, (sel) => { const n = document.querySelector(sel); return n ? getComputedStyle(n).color : null; }, styledAt(id)) : null;
          // (where the library holds a variable of that very name, the keyword is never said by it: the two would read alike)
          x.background = !(settings && settings.currentColorToken) && keywordFill(x.background, colour, says) ? 'currentColor' : await tok('background', x.background, `${id}.background`, ['background-color', 'background']);
          boxFill = byDesign && says === true ? undefined : x.background;
        }
        const icon = await iconColour(x.icon, (v) => tok('icon', v, `${id}.icon`, ['fill', 'color']));
        delete x.icon;
        if (icon !== undefined) {
          // a glyph whose colour the code sets on it, in any render: else it is the colour around it (asIcon)
          const at = `[data-contract-id="${id}"]`;
          // (a reset that hands it on, svg { fill: currentColor } or color: inherit, or a stroke icon's fill: none, sets none of its own)
          const sets = setsColour;
          // (on the toolkit's own page, a colour its rule keys to the mark, a swapped drawing's own (to-code's `::icon=`),
          // is that drawing's, no colour this component sets: markOwn)
          const keyed = async (p) => { const sel = L.self && await authoredSelector(L.tab, at, p, styles); return !!sel && await call(L.tab, markOwn, selectorParts(sel), at); };
          const said = { color: sets(await authoredValue(L.tab, at, 'color', styles)), fill: sets(await authoredValue(L.tab, at, 'fill', styles)) };
          const byMark = { color: said.color && await keyed('color'), fill: said.fill && await keyed('fill') };
          const own = (said.color && !byMark.color) || (said.fill && !byMark.fill);
          if (own) ownIcon.add(id);
          // (and at a combination where the design leaves a placed icon of another library its own colour, one the code
          // sets none on there either has none read there: the colour around it is no override, unstatedHere)
          // (nor where the colour drawn there is the code's rule keyed to the mark alone, the swapped drawing's own colour
          // (to-code's `::icon=`): the code states it is no override there, so none is read, markOwnOnly)
          // (its own box fill is the mark's drawing there too, never kept as the mark's own colour: boxGone)
          // (a mark the code sets no colour on, its own paint followed up its var chain the keyword, where the design paints
          // its glyphs currentColor: that keyword, the code's own statement, never the token the inherited colour resolves
          // to; a mark painted with a token stays that token: markInherits)
        if (iconHere(own, figmaContract ? drawnHere() : null, id, mainOf, byMark)) {
            const paint = figmaContract && await authoredPaintKeyword(L.tab, svgWrap.has(id) ? `${styledAt(id)} > svg` : styledAt(id), boxMark.has(id), styles);
            const kw = markInherits(mark.has(id), own, figmaContract ? drawnHere() : null, id, paint, settings && settings.currentColorToken);
            x.background = kw ? 'currentColor' : icon;
            if (kw) inherited.add(id);
            if (boxFill != null) boxGone.add(id);
          }
          else if (boxFill != null && markOwnOnly(own, byMark)) boxGone.add(id);
        }
        if (boxFillKept(mark.has(id), boxFill, x.background, settings && settings.currentColorToken) && !boxGone.has(id)) boxKept.add(id);
        // (an entry's Placeholder is read from its ::placeholder, its colour and the token it was written with alike)
        // (a text read from its ::placeholder, as the walk marked it, names its token from there too)
        // a text's fills stacked, as css.mjs writes them (background layers clipped to its glyphs,
        // browser-fact:background-clip-text-unprefixed): read back bottom up as a box's are (fillsFromCss), each named by its token
        if (x.textPaint) {
          const { fills, unread: lost } = fillsFromCss(x.color, x.textPaint.image, { w: x.textPaint.w, h: x.textPaint.h }, undefined, { size: x.textPaint.size, repeat: x.textPaint.repeat });
          delete x.textPaint;
          for (const why of lost) if (!notes.includes(`${id}: ${why}`)) notes.push(`${id}: ${why}`);
          const named = [];
          for (const f of fills) named.push(typeof f === 'string' && !/^IMAGE:/.test(f) ? await tok('text', f, `${id}.color`, ['background-color', 'background', 'background-image']) : f);
          x.color = named.length === 1 ? named[0] : named.length ? named : null;
          if (x.color == null) delete x.color;
        } else if (x.color) x.color = await tok('text', x.color, `${id}.color`, [x.placeheld ? 'color::placeholder' : 'color']);
        // each colour run of a text (runsAsDrawn) its token, read off its own span's rule (to-code's `::run=`), and the runs
        // of one colour side by side one, as Figma's own are; fewer than two left, none
        if (Array.isArray(x.colorRanges)) {
          const runs = [];
          for (const r of x.colorRanges) {
            const color = await tok('text', r.color, `${id}.colorRanges`, ['color'], `${styledAt(id)} > [data-run="${r.run}"]`), last = runs[runs.length - 1];
            if (last && JSON.stringify(last.color) === JSON.stringify(color) && last.end === r.start) last.end = r.end; else runs.push({ start: r.start, end: r.end, color });
          }
          if (runs.length > 1) x.colorRanges = runs; else delete x.colorRanges;
        }
        delete x.placeheld;
        // a size the code wrote as a token (a column span, the screen's width): that token
        for (const [axis, css] of [['width', ['inline-size', 'width']], ['height', ['block-size', 'height']]]) if (typeof x[axis] === 'number') x[axis] = await tok('size', x[axis], `${id}.${axis}`, css, x.kind === 'instance' ? flowAt(id) : null);
        // and a minimum or maximum written as a token (a container's max width, the screen's height)
        for (const [f, css] of [['minWidth', ['min-inline-size', 'min-width']], ['minHeight', ['min-block-size', 'min-height']], ['maxWidth', ['max-inline-size', 'max-width']], ['maxHeight', ['max-block-size', 'max-height']]]) if (typeof x[f] === 'number') { x[f] = await tok('size', x[f], `${id}.${f}`, css, x.kind === 'instance' ? flowAt(id) : null); if (typeof x[f] !== 'string' && viaVar.has(`${id}.${f}`)) delete x[f]; }
        // (a corner, fully round or not, is a token only where the var the code wrote names it, tok: never the library's
        // fullest radius, nor a token found by its number)
        if (Array.isArray(x.radius)) {
          // a radius per corner (cornersOf), each corner its own token as to-code writes each (css.mjs), a square one 0
          const CORNER = ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'];
          x.radius = await Promise.all(x.radius.map(async (c, i) => (typeof c === 'object' ? await tok('radius', c.radius, `${id}.radius`, [CORNER[i], 'border-radius']) : c === 0 ? 0 : await tok('radius', c, `${id}.radius`, [CORNER[i], 'border-radius']))));
        } else if (x.radius) x.radius = await tok('radius', x.radius, `${id}.radius`, ['border-top-left-radius', 'border-radius']);
        // a square box the code writes with a token (var(--corner-radius-0)): that token, read from its words, where the walk
        // reads corners (a box, never a text or an svg) and all four name it (a corner left unset or written a raw 0 stays
        // unsaid, as cornersOf has it)
        else if (x.radius === undefined && e.kind !== 'text' && (e.kind !== 'graphic' || mark.has(id))) { const t = await squareCorner((c) => tok('radius', 0, `${id}.radius`, [c])); if (t) x.radius = t; }
        delete x.full;
        // an opacity the code writes with a token (var(--state-disabled-opacity)): that token, read from its words, as the
        // percentage its token holds (0.5 is 50); written raw, the number stays
        if (typeof x.opacity === 'number') x.opacity = await opacityRead(x.opacity, async (pct, at) => tok('opacity', pct, `${id}.opacity`, ['opacity'], at), [styledAt(id), flowAt(id)]);
        if (x.clipBox) { const d = figmaContract && [figmaContract.anatomy || {}, ...(figmaContract.variants || []).map((v) => v.add || {})].map((a) => a[id]).find(Boolean), p = pathsOfBox(x.clipBox, d && d.kind);
          // (its corners rounded vertex by vertex, drawn as arcs in its paths: each vertex and radius back, and the radius
          // Figma reads off such a vector, mixed; rules.mjs unroundPaths)
          // (inside a placed component, at any size, its radii alone in the box's pixels and no
          // paths, as the walk records an instance's part: rules.mjs maskOfBox; scaled unevenly, no one radius, unread)
          const o = maskOfBox(p, x.clipBox.maskImage, x.clipBox.width, x.clipBox.height, insidePlaced(raw, id, mark));
          if (o) { const { arcs, ...said } = o; Object.assign(x, said, arcs && (x.radius === undefined || x.radius === 0) ? { radius: 'mixed' } : {}); }
          delete x.clipBox; }
        if (x.mixBlend) { if (x.blend === undefined) x.blend = blendFromCss(x.mixBlend); delete x.mixBlend; }
        if (x.border) {
          const clearRing = x.border.clearRing;
          const raw0 = x.border.width;
          // a width per side where the sides differ: each side's token, 0 where it draws none. The token is the one the code
          // wrote, in a border or in the inset shadow to-code draws a stroke inside the box with (Figma's inside stroke); a
          // side's from whichever of its longhands and border shorthands wins the cascade (sideWinner), never one that lost
          const width = Array.isArray(x.border.width) ? await Promise.all(x.border.width.map((v, i) => (v ? tok('width', v, `${id}.border-width`, strokeProps(x.border, 'width', (boxRtl ? ['top', 'left', 'bottom', 'right'] : ['top', 'right', 'bottom', 'left'])[i])) : 0))) : await tok('width', x.border.width, `${id}.border-width`, strokeProps(x.border, 'width'));
          x.border = { color: await tok('stroke', x.border.color, `${id}.border`, strokeProps(x.border, 'colour')), width, ...(x.border.sides && { sides: x.border.sides }), ...(x.border.align && { align: x.border.align }), ...(x.border.inLayout && { inLayout: true }), ...(x.border.dash && { dash: x.border.dash }), ...(x.border.cap && { cap: x.border.cap }) };
          // (a clear side ring is a stroke only where the code names its colour, a Transparent token as to-code writes
          // one; a raw transparent ring is a placeholder a transition starts from, drawing nothing: no border)
          if (clearRing && typeof x.border.color === 'string' && /^(rgba?\(|transparent$)/.test(x.border.color)) delete x.border;
          lineEdge(x, width, raw0);
        }
        // a vector drawn as an SVG of its paths (vectorSvg, above): each path's d, its fill rule the one the sheet writes
        // (windingOf: as written; none written, SVG's initial nonzero, or on the toolkit's own page Figma's NONE), its corners rounded vertex by vertex back off the
        // arcs (rules.mjs unroundPaths), its fill and stroke the path's, their tokens from the sheet's words; the stroke
        // centred, as an SVG strokes and as Figma strokes the vectors drawn so (rules.mjs vectorAsSvg)
        if (x.vectorSvg) {
          const v = x.vectorSvg, num = (w) => +(+parseFloat(w) || 0).toFixed(2), rule = String(await authoredValue(L.tab, styledAt(id), 'fill-rule', styles) || '').trim().toUpperCase();
          const ps = v.paths.filter(Boolean).map((d) => ({ windingRule: windingOf(rule, self), data: d }));
          const u = ps.length ? unroundPaths(ps) : null;
          if (u) Object.assign(x, { paths: u.paths, vertexRadii: u.vertexRadii }, x.radius === undefined || x.radius === 0 ? { radius: 'mixed' } : {}); else if (ps.length) x.paths = ps;
          if (v.fill && v.fill !== 'none') x.background = await tok('background', v.fill, `${id}.background`, ['fill']);
          if (v.stroke && v.stroke !== 'none' && num(v.width) > 0) {
            const dash = v.dash && v.dash !== 'none' ? v.dash.split(/[\s,]+/).filter(Boolean).map(px) : null;
            x.border = { color: await tok('stroke', v.stroke, `${id}.border`, ['stroke']), width: await tok('width', num(v.width), `${id}.border-width`, ['stroke-width']), align: 'center', ...(dash && { dash }), ...(/^(round|square)$/.test(v.cap) && { cap: v.cap }) };
          }
          delete x.vectorSvg;
        }
        // an outline is the design's focus ring: a stroke-only box stretched past this one by how far the outline's outer
        // edge clears it, its corners this box's own grown by as much, as to-code's ringOf writes it the other way
        // the box's own outline beside a ring of a box of its own, or a dashed one: its own stroke (css.mjs), its alignment
        // where the outline stands, no focus ring
        // (a clear outline at rest is a placeholder, high contrast's, drawing nothing; and a box with a border of its own
        // keeps it: there the outline is no stroke of the design's)
        // (inside a placed component's insides, an outline is that part's own stroke at any state: insidePlaced)
        // (a design that keeps a ring there keeps it a ring: outlineIsOwn)
        { const inPlaced = insidePlaced(raw, id, mark), ringed = keepsRing(L.drawnFrom || figmaContract, id, settings), own = outlineIsOwn(x, focused, inPlaced, ringed);
          // (a ring the design keeps decides it: taken from the design)
          if (own !== outlineIsOwn(x, focused, inPlaced, false)) A.add('design-keeps-ring', `anatomy.${id}.outline`);
          if (own) { x.ownOutline = x.outline; delete x.outline; } }
        if (x.ownOutline) {
          const o = x.ownOutline, align = o.offset <= -o.width + 0.01 ? 'inside' : o.offset < -0.01 ? 'center' : 'outside';
          x.border = { color: await tok('stroke', o.color, `${id}.outline`, ['outline-color', 'outline']), width: await tok('width', o.width, `${id}.outline-width`, o.auto ? [] : ['outline-width', 'outline']), ...(align !== 'inside' && { align }), ...(o.dashed && { dash: 'dashed' }) };
          // (a stroke an outline draws, never an effect style's ring: kept below where the shadow is a style)
          delete x.ownOutline; x.ownStroke = true;
        }
        if (x.outline) {
          const o = x.outline, clear = +(o.offset + o.width).toFixed(2);
          ring.push([id, { kind: 'graphic', shape: 'rectangle', parent: id, position: 'absolute', absolute: { x: -clear, y: -clear, end: -clear, bottom: -clear }, constraints: { horizontal: 'stretch', vertical: 'stretch' },
            // (its tokens where the ring was written: the box's own outline, or its ::after's)
            border: { color: await tok('stroke', o.color, `${id}.outline`, (o.after ? ['outline-color::after', 'outline::after'] : ['outline-color', 'outline'])), width: await tok('width', o.width, `${id}.outline-width`, (o.auto ? [] : o.after ? ['outline-width::after', 'outline::after'] : ['outline-width', 'outline'])) },
            // (its corner: the box's grown by the clear, the token the box's own var names where it holds that number,
            // ringRadius; a full one, rounder than its box, stays full however far out it is drawn, so the token the code
            // writes that corner with where nothing names the grown one)
            // (a full one the code wrote raw is grown too: to-code's ringOf writes the box's corner as the ring's less its
            // clearance, so the box's own corner read as the ring's lost that clearance at each round, 999 to 995 to 991)
            ...(o.radius > 0 && { radius: await ringRadius(o, clear, (v, css) => tok('radius', v, `${id}.ring-radius`, css)) }) }, { after: !!o.after }]);
          delete x.outline;
        }
        // a shadow is the library's effect style that draws it (layers matched by what they draw); none, its css
        // the effect style the code wrote (box-shadow: var(--elevation-raised)), else the one that draws the same layers
        if (x.shadow || x.shadowAll) {
          const at = styledAt(id);
          const said = [...await authoredVars(L.tab, at, 'box-shadow', styles, { leading: true }), ...await layerVars(L.tab, at, 'box-shadow', styles)];
          const effects = L.tokens.effects || [];
          const named = said.length && effects.find((fx) => said.some((v) => writtenAs(v, fx.name)));
          const shadeOf = (l) => shadeIn(table, l);
          const keyOf = (fx) => shadowKey(shadowOrder((fx.layers || []).filter((l) => /SHADOW/.test(l.type))).map((l) => ({ inset: l.type === 'INNER_SHADOW', x: l.x, y: l.y, blur: l.blur, spread: l.spread, color: l.color })));
          // a sharp offset layer read as a side's stroke may be the style's own (an inset highlight, a 1px drop): where the
          // whole shadow is a style, or every ring taken is a layer the style the code names draws itself, it is the
          // style's, not a border; a ring the style does not draw (a divider beside an elevation) stays the border
          const theirs = (l) => (named.layers || []).some((nl) => /SHADOW/.test(nl.type) && keyOf({ layers: [nl] }) === shadowKey(cssShadows(l)));
          // (but a shadow that is all strokes, every layer read as a side's, the code naming no style: a border that looks
          // like a style, an inside bottom stroke as a library's `Border bottom` draws it, is the border it was written as)
          const strokesOnly = !named && (x.ringsUsed || []).length && x.ringsUsed.length === cssShadows(x.shadowAll || '').length;
          const whole = x.shadowAll && !strokesOnly && wholeShadowStyle(cssShadows(x.shadowAll), named, effects, shadowKey, shadeOf);
          if (whole || (x.shadowAll && named && (x.ringsUsed || []).length && x.ringsUsed.every(theirs))) { x.shadow = (whole || named).name; if (!x.ownStroke) delete x.border; }
          else if (x.shadow) {
            const hit = named || effects.find((fx) => keyOf(fx) === shadowKey(cssShadows(x.shadow)));
            // (no style draws it: its layers as css.mjs writes an effect with no style, each a shadow's type, offset, blur,
            // spread and colour, the colour the token the code names in its box-shadow, else its value)
            // (each layer's colour from that layer's own text, `box-shadow:layer<i>of<n>`: where it stands is unknown, no
            // property's var names it, and it is read as its value)
            const where = x.shadowAt;
            x.shadow = hit ? hit.name : await shadowLayers(await shadowsWithPlaces(x.shadow, where), (c, l) => tok('background', c, `${id}.shadow`, l.at == null ? [] : [`box-shadow:layer${l.at}of${where.of}`]));
            // a ring all round inside the effect style the code names (an elevation that draws its own stroke) is the
            // style's, not a border, where the code writes no ring of its own beside it: no inset layer of its own, and no
            // other custom property that could hold one
            const ownRing = () => import('../parity/values.mjs').then(({ splitTop: st }) => authoredValue(L.tab, at, 'box-shadow', styles).then((v) => st(v || '').some((p) => (/\binset\b/.test(p) && !/^\s*var\(/.test(p)) || (/var\(/.test(p) && !writtenAs((/var\(\s*(--[\w-]+)/.exec(p) || [])[1] || '', named.name)))));
            if (named && x.border && !x.ownStroke && !x.border.sides && !x.border.inLayout && (named.layers || []).some((l) => l.type === 'INNER_SHADOW' && !l.x && !l.y && !l.blur && l.spread > 0) && !(await ownRing())) delete x.border;
          }
        }
        delete x.shadowAll; delete x.shadowAt; delete x.ringsUsed; delete x.ownStroke;
        // the blended layers a ::before draws over the box (css.mjs), on top of its own, each in that ::before's blend
        if (x.blendShadow) {
          const { css: bc, blend } = x.blendShadow; delete x.blendShadow;
          if (typeof x.shadow === 'string') notes.push(`${id}: a blended shadow beside the effect style ${x.shadow}, which the contract holds as one effect style alone`);
          else {
            const lifted = await shadowLayers(await shadowsWithPlaces(bc, null), (c) => tok('background', c, `${id}.shadow`, ['box-shadow::before']));
            x.shadow = { layers: [...((x.shadow && x.shadow.layers) || []), ...lifted.layers.map((l) => ({ ...l, blendMode: blendFromCss(blend).toUpperCase() }))] };
          }
        }
        // a blur, a filter or backdrop-filter that is one blur() (css.mjs): a layer of the shadow, after its shadows
        { const blurs = blurLayers(x.filterCss, x.backdropCss); delete x.filterCss; delete x.backdropCss; const was = x.shadow; x.shadow = withBlurs(x.shadow, blurs); if (x.shadow === undefined && was === undefined) delete x.shadow;
          // (beside an effect style's name, a blur the contract cannot hold with it: said, never dropped quietly)
          if (blurs.length && typeof was === 'string') notes.push(`${id}: a blur beside the shadow ${was}, which the contract holds as one effect style alone`); }
        // a part a boolean variable shows or hides per mode (to-code: display through that variable's property): the
        // variable its display names, held where, under each mode's attribute on the part, it computes none exactly where
        // that variable is false (visibleAgrees), each mode read off the page, the attribute put back as it was
        // (asked only of a library whose tokens hold a boolean a mode axis moves: booleansOf, once per tokens)
        if (booleansOf(L.tokens).size) { const v = visibilityOf(await authoredValue(L.tab, styledAt(id), 'display', styles), L.tokens);
          if (v) {
            const displays = await call(L.tab, ([sel, attr, modes]) => { const n = document.querySelector(sel); if (!n) return {}; const was = n.getAttribute(attr), out = {}; try { for (const m of modes) { n.setAttribute(attr, m); out[m] = getComputedStyle(n).display; } } finally { if (was === null) n.removeAttribute(attr); else n.setAttribute(attr, was); } return out; }, [styledAt(id), v.attribute, Object.keys(v.modes)]);
            if (visibleAgrees(v, displays)) x.visible = v.name;
          } }
        // a text style named by the declarations that say it (rules.mjs), else by its values
        // (several it names by one spelling: told apart by the values drawn below, codeStyled)
        const namedHere = x.type && x.kind === 'text' ? namedStyles(Object.fromEntries(await Promise.all(['font-family', 'font-weight', 'font-size', 'line-height', 'letter-spacing'].map(async (p) => [p, await authoredWidth(L.tab, `[data-contract-id="${id in shown ? id : x.parent}"]`, p, { raw: true, cache: styles })]))), (L.tokens.textStyles || []).map((t) => t.name), (n) => textStyleFields(cssName('', n).slice(2))) : [];
        const said = namedHere.length === 1 ? namedHere[0] : null;
        if (said) { x.typography = said; Object.assign(x, x.type.face); delete x.type; }
        if (x.type) {
          const sel = `[data-contract-id="${id in shown ? id : x.parent}"]`;
          // (the toolkit's own rendering writes a style's fields var() for var(): a size it wrote raw is the design's own
          // values, never a style that happens to share them, as a raw colour is never a token guessed by value)
          const raw = self && lengthPx(await authoredWidth(L.tab, sel, 'font-size', { raw: true, cache: styles }), C.remPx) != null;
          const { pick, fields } = codeStyled(x.type, namedHere, L.tokens.textStyles || [], { raw, designed: (drawnHere()[id] || {}).typography || null });
          if (pick.tie) ties.push({ at: `${id}.typography`, token: pick.token, tie: pick.tie });
          Object.assign(x, fields); delete x.type;
        }
        // (two props holding the same words, a value's and a suffix's "Label": the one the design has set this layer first)
        // (inside a placed instance, words a code prop no design prop joins passes down are the words drawn: placedEcho)
        if (x.kind === 'text') { const k = boundText(x.content, id, props, args, figmaContract, joinedProps, wordsSaid); if (k && placedEcho(id, k, props, partsRead, figmaContract, joinedProps)) A.add('placed-words-echo', `anatomy.${id}.content`); else { if (k && figmaContract && k !== boundText(x.content, id, props, args, null, joinedProps, wordsSaid)) A.add('design-bound-text', `anatomy.${id}.content`); if (k) x.content = `{${k}}`; } }
        // (and the collections its tokens were read from, where the build writes them per collection: heldBy)
        heldOn(id, x, heldAt);
        anatomy[id] = x;
      }
      // (as the design's own ring layer where it draws one: ringKeyOf)
      // (the rings and the combination both in the contract the markup was drawn from: drawnFrom is set only on --second,
      // which runs beside a design, from-code exiting without one; code-only reads have neither, and no combination)
      // (the ring as the design keys, names and places it, against what the reading alone would place: taken from the design)
      // (a ring the module's label names, to-markup's ringKeys, keyed and named by the code: never taken)
      { const saidRings = L.self && L.figmaOf ? (L.figmaOf(name) || {}).rings || {} : {};
        const alone = ring.length && (L.drawnFrom || figmaContract) ? placeRings(JSON.parse(JSON.stringify(anatomy)), ring, null, null, settings, saidRings) : null;
        placeRings(anatomy, ring, L.drawnFrom || figmaContract, figmaContract ? comboOf(asked, L.drawnFrom || figmaContract) : null, settings, saidRings);
        for (const x of anatomy.unkeyed) if (!notes.includes(x)) notes.push(x);
        if (alone) A.add('design-ring-layer', ...changedPaths(alone, JSON.parse(JSON.stringify(anatomy))).map((p) => `anatomy.${p}`));
        if (ring.some(([id]) => Object.hasOwn(saidRings, id) && anatomy.rings.includes((saidRings[id] || {}).key))) declared.add('ring-keys'); }
      // a placed component not opened (its insides its own audit's) that draws one graphic, coloured by the colour the
      // code writes on the instance (an svg in currentColor): that colour, said as Figma says it, on the glyph inside,
      // named by the token the code wrote (never one guessed by value), keyed as an instance names it (derive asPlaced);
      // one equal to its component's own is folded below
      // (the key the placed module declares first, the code's own; else the library contract's, taken from the design)
      if (keyInstances(anatomy, keyFromCode, keyOfPlaced, A)) declared.add('placed-key');
      for (const [hid, h] of Object.entries(anatomy)) {
        const hm = h.kind === 'instance' && mainOf(h.component, h.key);
        if (!hm || Object.keys(anatomy).some((k) => k.startsWith(`${hid}/`))) continue;
        const M = atProps(hm, h.with || {});
        const drawing = markGlyph(M);
        if (!drawing) continue;
        const q = `[data-contract-id="${hid}"]`, written = await authoredWidth(L.tab, q, 'color', { raw: true, cache: styles });
        if (!written || !/var\(/.test(written)) continue;
        const shown = await call(L.tab, (sel) => { const n = document.querySelector(sel); return n ? getComputedStyle(n).color : null; }, q);
        const t = shown && await tok('icon', shown, `${hid}.color`, ['color'], hid);
        if (typeof t === 'string' && !/^rgba?\(/.test(t)) for (const [k, { absolute, constraints, paths, ...g }] of drawing.layers) anatomy[`${hid}/${k === drawing.key && g.name && drawing.up.length === 0 ? camel(g.name) : k}`] = k === drawing.key ? { ...g, parent: g.parent === 'root' ? hid : `${hid}/${g.parent}`, background: t } : { ...g, parent: g.parent === 'root' ? hid : `${hid}/${g.parent}` };
      }
      inheritedDisabled(anatomy, mainOf, figmaContract ? expand(figmaContract, { ...variantDefaults(figmaContract), ...comboOf(args) }) : null, L.value);
      // each combination in the one spelling, and a placed instance's own styling left to its component, as derive does
      // each of its flats before folding them: so base and variants are cut alike
      // and a layer read inside it that equals its component's there (a contract keeps an override only where it differs)
      // (a zero the code leaves unsaid inside it is its component's own token there, as zeroTokens says it of this one's)
      for (const [hid, h] of Object.entries(anatomy)) {
        const hm = h.kind === 'instance' && mainOf(h.component, h.key);
        if (!hm) continue;
        // (and the instance's own styling against its component's root at its props, a zero there that root's token)
        { const R = atProps(hm, h.with || {}).root; if (R) A.take('placed-main-token', { anatomy: { [hid]: h } }, () => zeroTokens(h, R, L.value, { fill: true })); }
        const inner = Object.fromEntries(Object.keys(anatomy).filter((k) => k.startsWith(`${hid}/`)).map((k) => [k.slice(hid.length + 1), anatomy[k]]));
        if (!Object.keys(inner).length) continue;
        const { M } = placedAs(anatomy, hid, hm, mainOf), match = placedMatch(M, inner);
        for (const [rel, e] of Object.entries(inner)) if (match[rel] && M[match[rel]].kind === e.kind) A.take('placed-main-token', { anatomy: { [`${hid}/${rel}`]: e } }, () => zeroTokens(e, M[match[rel]], L.value, { fill: true }));
      }
      readCleared(anatomy, mainOf, L.value, { squared: !!L.self }); normalForm(anatomy); colourKept(A, anatomy, mainOf, { partial: true, whole: wholeIn, coloured: colouredOf, reading: true });
      Object.defineProperty(anatomy, 'drawn', { value: drawn });
      // what assistive technology is told at this combination and what Tab reaches (parity/ax.mjs), once per combination,
      // last (it presses Tab); a question the read cache keeps as any other, by the reader's source and the container.
      // Kept with the combination as the design names it, for eval to judge against the knowledge base's kind
      // (reads beside each other in a wave that ask this same combination each read it, and the later is dropped as it is
      // taken: the run keeps the first, as the serial read does, which skipped the second)
      const at = JSON.stringify(args);
      if (!a11y.has(at)) {
        const AX = await import('../parity/ax.mjs');
        const got = L.cache ? await L.cache.step('a11y', `${AX.A11Y_SOURCE}\0${L.container}`, (t) => AX.a11yRead(t, L.container)) : await AX.a11yRead(L.tab, L.container);
        a11y.set(at, { when: figmaContract ? comboOf(asked) : Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined)), ...got });
      }
      return anatomy;
    };

    // the tabs a run of independent reads goes through: this one alone, or, where the source can fork, up to four (the
    // browser leg's session pool, the self leg's one Chrome, each fork with its own read cache chain), each read on its
    // own tab and taken in its place (readInOrder, scratchOf); with the read cache, only once it has sent a read to Chrome:
    // a fork costs some 1.5 s to build, and a reading the cache answers whole took 12 s on four tabs, 7 on one
    const forks = [];
    const lanesFor = async (n) => {
      if (!L.fork || n < 2 || (L.cache && !L.cache.stats.launched)) return [null];
      const more = Math.min(4, n) - 1;
      while (forks.length < more) forks.push(await L.fork());
      return [L, ...forks.slice(0, more)];
    };
    const readOn = async (asked, lane) => {
      if (!lane) return { got: await read(asked) };
      const C = scratchOf(RUN, lane);
      // (a read that failed says so with what it began without: readInOrder reads it again where the run knows more)
      return read(asked, C).then((got) => ({ got, merge: C.merge, stale: C.stale }), (error) => ({ error, stale: C.stale }));
    };
    let base, variants, renders;
    const build = async () => {
    base = await read(defaults); variants = []; renders = [[{}, base]];
    for (const [k, p] of Object.entries(props)) {
      if (p.type === 'swap') continue;
      const others = p.type === 'enum' ? p.values.filter((v) => v !== p.default) : p.type === 'boolean' ? [!p.default] : [];
      // a value that draws what the default draws picks content, not style (an icon by name):
      // two such in a row make the prop a swap, as Figma's instance swap is, and none of the rest is rendered
      // a value that shows nothing: named so, and drawn with a layer fewer in the design at that combination (showsNothing)
      const at = figmaContract ? (v) => expand(figmaContract, { ...variantDefaults(figmaContract), ...comboOf({ ...defaults, [p.code]: v }) }) : null;
      if (!at && p.type === 'enum' && p.values.some((v) => NONE.test(String(v)))) req('../snapshot/projects.cjs').saidOnce(noneGuess(codeName(name, L.figmaOf).component, p.code));
      const empty = (v) => p.type === 'enum' && showsNothing(v, p.values.filter((o) => o !== v), at), defaultEmpty = empty(p.default);
      const absent = others.filter(empty);
      let alike = 0;
      // a change only to the glyph drawn (an icon's asset, or a nested icon's swap; avatar's icon by name) is content
      // too: else every glyph of the set was a value, and avatar's pairs and triples ran to some 30 000 reads
      const glyphOnly = (d, got, from = base) => !d.add && !d.remove && !!d.set && Object.keys(d.set).every((sk) => {
        const at = sk.lastIndexOf('.'), id = sk.slice(0, at);
        if (sk.slice(at + 1) === 'asset') return true;
        if (sk.slice(at + 1) !== 'with') return false;
        const a = from[id].with || {}, b = got[id].with || {}, g = got[id].glyphOf || [];
        return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((q) => a[q] === b[q] || g.includes(q));
      });
      // where the default shows nothing (button's icon, unset), each glyph adds the icon: one is alike to the glyph
      // before it, and the first says what the prop shows
      let prev = null, shownBy = null;
      for (const v of [...absent, ...others.filter((x) => !absent.includes(x))]) {
        const got = await read({ ...defaults, [p.code]: v });
        const d = delta(base, got);
        if (defaultEmpty && !absent.includes(v) && !shownBy && d.add && !d.remove) { shownBy = String(v); props[k].shows = Object.keys(d.add); }
        const dp = prev && delta(prev, got, base);
        // a pointer state that changes nothing here (a checked switch's hover) is still a state, never a swap
        const same = !absent.includes(v) && p.type === 'enum' && p.role !== 'interaction' && (!Object.keys(d).length || glyphOnly(d, got) || (defaultEmpty && !!dp && (!Object.keys(dp).length || glyphOnly(dp, got, prev))));
        if (!absent.includes(v)) prev = got;
        // two in a row, as said: a value between them that draws more (a password field's reveal) keeps it an enum
        alike = same ? alike + 1 : 0;
        if (same && alike === 2) { props[k] = { type: 'swap', default: p.default, code: p.code, ...(p.required && { required: true }), ...(props[k].shows && { shows: props[k].shows }), ...(shownBy && { glyph: shownBy }), ...(at && { empty: [...absent, ...(defaultEmpty ? [p.default] : [])].map(String) }) }; break; }
        renders.push([{ [k]: p.type === 'boolean' ? v : String(v) }, got]);
        if (absent.includes(v) && d.remove && !d.add) props[k].shows = d.remove;
        if (Object.keys(d).length) variants.push({ when: { [k]: p.type === 'boolean' ? v : String(v) }, ...d });
      }
      // what the first glyph showed is a swap's; a prop that stays an enum (badge's none, dot, count) keeps none of it
      if (shownBy && props[k].type !== 'swap') delete props[k].shows;
      // a swap's renders are the default's: nothing to rebuild beyond it
      if (props[k].type === 'swap') {
        // (but the one that shows it, where the default shows nothing: it is the boolean's true)
        for (let i = renders.length - 1; i > 0; i--) if (k in renders[i][0] && !empty(renders[i][0][k]) && renders[i][0][k] !== shownBy) renders.splice(i, 1);
        // and its layers: a glyph value read before the second showed it a swap (avatar's arrow-down-narrow-wide)
        variants = variants.filter((x) => !(k in x.when && !empty(x.when[k]) && x.when[k] !== shownBy));
      }
    }
    };
    await build();
    // an enum the component declares no default for starts where it draws with the prop unset,
    // not where the story starts it; one at a time, each against renders made with the defaults so far
    for (const [k, p] of Object.entries(props)) {
      if (p.type !== 'enum' || !p.undeclared) continue;
      // a prop the component needs (sidebar menu item's icon) does not draw unset: the story's start stays the default
      const unset = await read({ ...defaults, [p.code]: undefined }).catch((e) => { if (!/sb-show-errordisplay/.test(e.message)) throw e; return null; });
      if (!unset) { notes.push(`${k}: unset, the story does not draw; the default is the story's, ${p.default}`); continue; }
      const hit = renders.find(([w, got]) => (k in w || !Object.keys(w).length) && !Object.keys(delta(unset, got)).length);
      const v = hit && (k in hit[0] ? hit[0][k] : p.default);
      if (!hit) notes.push(`${k}: unset, the component draws none of its values; the default is the story's, ${p.default}`);
      else if (v !== p.default) { p.default = v; defaults = { ...defaults, [p.code]: v }; await build(); }
    }
    for (const p of Object.values(props)) delete p.undeclared;

    // what two props do together that each alone does not explain: read every pair of
    // non-default values, and where expand() mispredicts it, a pair layer (as derive.cjs has)
    const codeNamed = codeName(name, L.figmaOf); if (codeNamed.declared) declared.add('component-name');
    const fromCode = { contract: 1, component: codeNamed.component, code: { story: m.story, from: 'code' }, props: Object.fromEntries(Object.entries(props).map(([k, p]) => { const { sample, emptied, unsetAt, unsent, words, ...rest } = p; return [k, rest]; })), anatomy: base, variants };
    const valuesOf = (p) => (p.type === 'enum' ? p.values.filter((v) => v !== p.default) : p.type === 'boolean' ? [!p.default] : p.type === 'swap' && p.shows ? [p.glyph || 'none'] : []);
    const argOf = (p, v) => (p.type === 'boolean' ? v : String(v));
    const keys = Object.keys(props);
    const combos = (n) => { const out = []; const go = (i, acc) => { if (acc.length === n) { out.push(acc); return; } for (let j = i; j < keys.length; j++) for (const v of valuesOf(props[keys[j]])) go(j + 1, [...acc, [keys[j], v]]); }; go(0, []); return out; };
    const askOf = (list) => ({ ...defaults, ...Object.fromEntries(list.map(([k, v]) => [props[k].code, v])) });
    const pairs = combos(2);
    await readInOrder(pairs, await lanesFor(pairs.length), (pair, lane) => readOn(askOf(pair), lane), (got, i) => {
      const when = Object.fromEntries(pairs[i].map(([k, v]) => [k, argOf(props[k], v)]));
      const d = delta(expand(fromCode, when), got, base);
      if (Object.keys(d).length) variants.push({ when, ...d });
      renders.push([when, got]);
    });
    // the self-check reads what built nothing: every three-prop combination, which the layers must predict
    const unread = [];
    const threes = combos(3);
    await readInOrder(threes, await lanesFor(threes.length), (three, lane) => readOn(askOf(three), lane), (got, i) => {
      const when = Object.fromEntries(threes[i].map(([k, v]) => [k, argOf(props[k], v)]));
      if (Object.keys(delta(expand(fromCode, when), got, base)).length) unread.push([when, got]);
    });
    // what three props together do beyond their pairs is a layer of its own, read the way a grid is read:
    // it applies wherever those three hold, whatever the rest (a combination layer naming every prop applied
    // at the default of the others alone, and the four-prop check below found it wrong in every feedback)
    const allDefaults = Object.fromEntries(Object.entries(fromCode.props).filter(([, p]) => 'default' in p).map(([k, p]) => [k, p.default]));
    for (const [when, got] of unread) {
      const d = delta(expand(fromCode, when), got, base);
      if (Object.keys(d).length) variants.push({ when, ...d });
    }
    // read once more after: a combination still not rebuilt is a defect of the contract, reported
    const stillUnread = unread.filter(([when, got]) => Object.keys(delta(expand(fromCode, { ...allDefaults, ...when }), got, base)).length).map(([w]) => JSON.stringify(w));
    // and every four-prop combination, which the layers, pairs and three-prop combinations must predict: what four
    // do beyond them is a layer of its own, as three's is (a loading button's icon colour at a size, a hierarchy and
    // a feedback), so the reading rebuilds it; and so every combination of more the design draws (combinationsToRead)
    // (counted and said with the self-check: layers kept from one read each, not a check passed)
    // (a prop the design has no counterpart for is never varied by the comparison, which draws its default alone: a
    // combination that moves one is not compared, and not read)
    const drawsIt = figmaContract && ((list) => designDraws(figmaContract, props, defaults, list, comboOf, (L.m || {}).axes));
    const beyond = combinationsToRead(keys, (k) => valuesOf(props[k]), drawsIt);
    let fourLayers = 0;
    const { read: readBeyond } = await readCombinations(beyond, (four, lane) => readOn(askOf(four), lane), (four, got) => {
      const when = Object.fromEntries(four.map(([k, v]) => [k, argOf(props[k], v)]));
      const d = delta(expand(fromCode, { ...allDefaults, ...when }), got, base);
      // (held only where it was read, every other prop at its default, as derive pins what is left over: an open four-prop
      // layer reached combinations no read saw, a tag's close button Cyan where its icon draws it Blue)
      if (!Object.keys(d).length) return false;
      variants.push({ when: { ...allDefaults, ...when }, combination: true, ...d }); fourLayers++;
      return true;
    }, await lanesFor(beyond.length));

    // self-check, as derive.cjs's: every render rebuilt by expand(), and every unread one predicted
    // (by delta, so a corner a focus ring takes off its box counts as rebuilt)
    const bad = [...renders.filter(([when, got]) => Object.keys(delta(expand(fromCode, when), got, base)).length).map(([w]) => JSON.stringify(w)), ...stillUnread];

    // compared with Figma's, element by element where the map pairs them, at each
    // combination Figma's grid reads as a layer (the default, then one prop at a time),
    // the code rendered at the same combination through the map's args; a component only in code, with nothing
    const compare = [], structure = [], whens = [{}];
    let side = { map: {}, code: story.argTypes };
    if (figmaContract) {
      const figma = figmaContract;
      // the map as the code audit uses it: its props joined by rule where a person joined none
      side = L.joins(figma, story.argTypes);
      for (const [k, args] of Object.entries(side.twice || {})) notes.push(`${k}: its variants move ${args.join(' and ')}; joined to ${args[0]}, the first, and the rest are not compared`);
      m = { ...side.map, elements: m.elements };
      // a governed mapping's elements already carry Figma's ids in the walk; a compared library's are found where its selectors land
      const pairs = L.governed ? Object.fromEntries(Object.keys(m.elements).map((k) => [k, k])) : await pairUp(L, m, read, call, defaults);
      // a slot is joined where it is filled: the code's slot that fills the element Figma's slot fills
      for (const [k, p] of Object.entries(figma.props)) {
        const had = (side.map.props || {})[k];
        if (p.type !== 'slot' || typeof had === 'string' || (had && (had.arg || had.code))) continue;
        const fid = Object.keys(figma.anatomy).find((id) => figma.anatomy[id].content === `{${k}}`);
        const filled = fid && pairs[fid] && fromCode.anatomy[pairs[fid]] && String(fromCode.anatomy[pairs[fid]].content || '').match(/^\{(.+)\}$/);
        if (filled && props[filled[1]] && props[filled[1]].type === 'slot') side.map = { ...side.map, props: { ...(side.map.props || {}), [k]: { arg: props[filled[1]].code } } };
      }
      const fDefaults = variantDefaults(figma);
      for (const [k, p] of Object.entries(figma.props)) {
        if (p.role === 'interaction' || !(k in (m.props || {}))) continue;
        for (const v of p.type === 'enum' ? p.values : p.type === 'boolean' ? [true, false] : []) if (v !== p.default && !(((m.props[k] || {}).skip) || []).includes(v)) whens.push({ [k]: v });
      }
      const value = (t) => (typeof t === 'string' ? L.value(t) : t);
      for (const when of whens) {
        // a text prop's default is the design's sample copy: the map's fixed sample stands in, as in the code audit
        const all = { ...fDefaults, ...Object.fromEntries(Object.entries(m.props || {}).filter(([, x]) => x && typeof x === 'object' && x.fixed != null).map(([k, x]) => [k, x.fixed])), ...when };
        const f = expand(figma, all);
        // the code's own starting values give way to every prop the map drives, under whichever name it
        // drives it (a switch's `checked` set through `defaultChecked`)
        const driven = new Set(Object.values(m.props || {}).flatMap((x) => (typeof x === 'string' ? [x] : x ? [x.arg, x.code].filter(Boolean) : [])));
        // unset first, so the story's own starting value (checked: true) gives way too
        const sent = { ...Object.fromEntries(Object.entries(defaults).filter(([k]) => !driven.has(k))), ...Object.fromEntries([...driven].map((k) => [k, undefined])), ...L.argsOf(all, m) };
        // except a prop the component requires that the map names no value for: it keeps the story's own (the icon
        // sidebar menu item and context menu item action require; unset, they do not draw)
        for (const p of Object.values(props)) if (p.required && sent[p.code] === undefined && (p.type === 'swap' ? defaults[p.code] : p.type === 'string' ? p.sample : undefined) !== undefined) sent[p.code] = p.type === 'swap' ? defaults[p.code] : p.sample;
        const c = await read(sent);
        for (const [mapped, cid] of Object.entries(pairs).filter(([k]) => !k.includes('@'))) {
          const fid = elementIn(f, mapped, pairs) || mapped;
          if (!f[fid] && !c[cid]) continue;
          // (a layer inside a placed instance the design leaves unsaid at these props is its component's own, drawn there)
          if (!f[fid] && c[cid] && placedOver(f, fid)) continue;
          if (!f[fid] || !c[cid]) { compare.push({ when, figma: fid, code: cid, verdict: f[fid] ? 'code draws none' : 'figma draws none' }); continue; }
          for (const k of ['background', 'color', 'typography', 'radius', 'border']) {
            // a shape Figma draws as an ellipse is a fully round box in code: its roundness is the shape's
            if (k === 'radius' && f[fid].kind === 'graphic' && f[fid].shape === 'ellipse') continue;
            if (!(k in f[fid]) && !(k in c[cid])) continue;
            const fv = k === 'border' && f[fid].border ? { color: f[fid].border.color, width: [].concat(f[fid].border.width)[0] } : f[fid][k] ?? null;
            // a border is compared by its colour and width, as Figma's is read: where it sits (inLayout) is drawing, not paint
            const cv = k === 'border' && c[cid].border ? { color: c[cid].border.color, width: c[cid].border.width } : c[cid][k] ?? null;
            let verdict = JSON.stringify(fv) === JSON.stringify(cv) ? 'same token' : 'differs';
            // (a fill or ring Figma says cleared, `none`, and code draws none of: both draw nothing)
            if (verdict === 'differs' && f[fid][k] === CLEARED && noPaintEither(f[fid][k], cv) && (k === 'background' || k === 'border')) verdict = 'same token';
            // another token, or none, that draws the same colour
            // (only a fill read whole: a layer laid over the colour changes what shows, which the colour alone does not say)
            if (verdict === 'differs' && (k === 'background' || k === 'color') && fv && typeof cv === 'string' && !(k === 'background' && layered.has(cid))) {
              // (a part the reading adds that the walk never drew, a focus ring it builds from an outline, has no colour on screen)
              const d = (c.drawn || {})[cid], got = d && (k === 'color' ? d.color : d.background);
              if (got && judge({ color: value(fv) }, got, d.under) !== 'differs') verdict = 'same on screen';
            }
            // a border the design does not draw that code draws in a colour its own fill hides, as the audit judges it
            if (verdict === 'differs' && k === 'border' && !fv && c.drawn[cid].border && !c.drawn[cid].layers && invisibleBorder({ 'border-color': c.drawn[cid].border, background: c.drawn[cid].background, under: c.drawn[cid].under })) verdict = 'same on screen';
            compare.push({ when, figma: fid, code: cid, field: k, figmaValue: fv, codeValue: cv, verdict });
          }
        }
      }
      // built differently: where a paired element is another kind of thing, or sits at another depth,
      // or a size comes from padding on one side and a set size on the other — the visual audit judges
      // whether they come out the same, this says how they are made
      const fBase = expand(figma, { ...fDefaults, ...Object.fromEntries(Object.entries(m.props || {}).filter(([, x]) => x && typeof x === 'object' && x.fixed != null).map(([k, x]) => [k, x.fixed])) });
      for (const [mapped, cid] of Object.entries(pairs).filter(([k]) => !k.includes('@'))) {
        const fid = elementIn(fBase, mapped, pairs), f = fid && fBase[fid], c = base[cid];
        if (!f || !c) continue;
        const fDepth = fid.split('/').length, cDepth = cid.split('/').length;
        const wraps = fid.split('/').slice(0, -1).filter((seg, i, a) => fBase[a.slice(0, i + 1).join('/')]?.kind === 'instance');
        if (f.kind !== c.kind || fDepth !== cDepth) structure.push(`${fid}: a ${f.kind} ${fDepth > cDepth ? `inside ${wraps.length ? `the ${wraps.map((w) => fBase[fid.split('/').slice(0, fid.split('/').indexOf(w) + 1).join('/')]?.component || w).join(' and ')} instance` : `${fDepth - cDepth} more layer(s)`}` : ''} in Figma; a ${c.kind} (${cid}) in code`);
        const pad = (e) => boxPadding(e) ? ['top', 'bottom'].map((k) => value(boxPadding(e)[k]) || 0) : [0, 0];
        const [fp, cp] = [pad(f), pad(c)];
        if ((fp[0] !== cp[0] || fp[1] !== cp[1]) && (f.minHeight != null || c.minHeight != null)) structure.push(`${fid}: its height from ${f.minHeight != null ? `a set height of ${value(f.minHeight)}` : `padding (${fp[0]} top, ${fp[1]} bottom)`} in Figma, from ${c.minHeight != null ? `a set height of ${c.minHeight}` : `padding (${cp[0]} top, ${cp[1]} bottom)`} in code`);
      }

    }

    // a part that is another library component is that component's to compare, in its own audit: said
    const nested = Object.assign({}, base, ...variants.map((v) => v.add || {}));
    for (const [id, e] of Object.entries(nested)) if (e.kind === 'instance' && e.component) structure.push(`${id}: the ${e.component} component, drawn as its instance; its own values are compared in ${e.component}'s audit, not here`);

    // another library's instance the markup drew open, read back as that instance: its component, key and props as the
    // markup says them
    const foreignIds = foreignAsInstance(fromCode);
    // where a governed mapping gives the design's layers: a slot the code fills with words where the design draws
    // a text is the design's text prop, under its name and with its sample (a slot has no default of its own);
    // an enum with the design's values lists them in the design's order, its own default kept
    if (L.governed && figmaContract) {
      // the boxes each layer was drawn at, under the ids the layers end with
      let boxesBy = (base && base.drawn) || {};
      // ids the code's markup named, renamed to the design's (a layer and everything under it), wherever an id is said
      const renameIds = (map) => {
        const to = (id) => { if (typeof id !== 'string') return id; for (const [a, b] of Object.entries(map)) if (id === a || id.startsWith(`${a}/`)) return b + id.slice(a.length); return id; };
        const field = (k) => { const i = k.indexOf('.'); return i < 0 ? to(k) : to(k.slice(0, i)) + k.slice(i); };
        const els = (o) => Object.fromEntries(Object.entries(o || {}).map(([k, e]) => [to(k), e && e.parent ? { ...e, parent: to(e.parent) } : e]));
        fromCode.anatomy = els(fromCode.anatomy);
        for (const v of fromCode.variants) {
          if (v.set) v.set = Object.fromEntries(Object.entries(v.set).map(([k, x]) => [field(k), /\.parent$/.test(k) ? to(x) : x]));
          if (v.add) v.add = els(v.add);
          if (v.remove) v.remove = v.remove.map(to);
        }
        for (const p of Object.values(fromCode.props)) for (const l of ['shows', 'sets', 'swaps']) if (Array.isArray(p[l])) p[l] = p[l].map(to);
        boxesBy = els(boxesBy);
      };
      const kids = (o, id) => Object.entries(o).filter(([, e]) => e.parent === id);
      // a code prop the mapping joins to a design prop of another name takes the design's key, name and values (joinedPropKeys)
      // (self: first the key the code's own label gives each argument its markup renamed: declaredKeys, declared)
      if (L.self && L.figmaOf && declaredKeys(fromCode, (L.figmaOf(name) || {}).renamed)) declared.add('prop-keys');
      joinedPropKeys(fromCode, figmaContract.props, (side.map || {}).props, { notes, add: (k) => A.add('joined-prop', k) });
      // a code boolean that is a value of one of the design's enums (a button's Loading, which the design draws as
      // State=Loading): the enum takes the value, and the boolean goes; a combination the design cannot draw (loading
      // while hovered) goes with it. Matched by name, where the code's enum lacks the value and nothing else is named so
      booleansAsEnumValues(fromCode, figmaContract.props, (L.m || {}).axes, (k) => A.add('boolean-as-enum-value', k));
      const said = (id) => fromCode.variants.some((v) => Object.keys(v.set || {}).some((k) => k.split('.')[0] === id) || Object.values(v.set || {}).includes(id) || (v.add || {})[id] || Object.values(v.add || {}).some((c) => c && c.parent === id) || (v.remove || []).includes(id));
      // a wrapper the markup needs (a list's li) that the design does not draw, holding one layer at that layer's
      // size and styling nothing: drawn the same without it, so its layer sits where it sits
      {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        if (e.kind !== 'container' || figmaContract.anatomy[id] || !e.parent || !figmaContract.anatomy[e.parent] || said(id)) continue;
        if (Object.keys(e).some((k) => !['kind', 'parent', 'order', 'width', 'height', 'name'].includes(k))) continue;
        const c = kids(fromCode.anatomy, id);
        if (c.length !== 1 || ['width', 'height'].some((d) => typeof e[d] === 'number' && e[d] !== c[0][1][d])) continue;
        const [cid, ce] = c[0];
        delete fromCode.anatomy[id];
        fromCode.anatomy[cid] = { ...ce, parent: e.parent, order: e.order };
        A.add('dropped-wrapper', `anatomy.${id}`);
      }
      }
      // another component's instance the markup named by its component (sidebarMenuItem), where the design holds the
      // same number of that component's instances under the same parent: each takes the design's id, in order
      {
      const groups = {};
      // (one already under a design id counts too: button and button2 against the design's button and button_2)
      for (const [id, e] of Object.entries(fromCode.anatomy)) if (e.kind === 'instance' && e.component && e.parent) (groups[`${e.parent}\u0000${e.component}`] = groups[`${e.parent}\u0000${e.component}`] || []).push(id);
      const map = {};
      for (const [g, ids] of Object.entries(groups)) {
        const [parent, component] = g.split('\u0000');
        const theirs = kids(figmaContract.anatomy, parent).filter(([, e]) => e.kind === 'instance' && e.component === component).sort((a, b) => (a[1].order ?? 0) - (b[1].order ?? 0)).map(([k]) => k);
        const ours = ids.sort((a, b) => (fromCode.anatomy[a].order ?? 0) - (fromCode.anatomy[b].order ?? 0));
        const taken = (k) => fromCode.anatomy[k] || fromCode.variants.some((v) => (v.add || {})[k]);
        if (ours.every((k) => figmaContract.anatomy[k]) || theirs.length !== ours.length || !theirs.every((k) => !taken(k) || ours.includes(k))) continue;
        ours.forEach((k, i) => { if (k !== theirs[i]) map[k] = theirs[i]; });
      }
      if (Object.keys(map).length) renameIds(map);
      // (once per instance renamed, not per field its subtree moves)
      for (const b of Object.values(map)) A.add('instance-ids-in-order', `anatomy.${b}`);
      }
      {
      // (self: a slot the module says it answers to, by name with the design's settings and preferred instances, read
      // from the code first: labelSlots, declared; what that leaves the same is nothing for the design to give)
      if (L.self && L.figmaOf && labelSlots(fromCode.props, (L.figmaOf(name) || {}).props)) declared.add('slot-labels');
      for (const [k, p] of Object.entries({ ...fromCode.props })) {
        // a slot of words, or a word prop under the code's name (button's children, the design's Label)
        if (p.type !== 'slot' && p.type !== 'string') continue;
        // (in the base anatomy, or added by a variant: a slot or a text a boolean shows, the design's Actions slot under
        // Show action footer; the base first, then the variants in order, the first that adds an id keeping it)
        // (in that order as the keys are walked too: a find takes the base's own layer before a variant's, tabs' Content
        // slot before the list a variant adds inside it)
        const added = (c) => { const o = { ...c.anatomy }; for (const v of c.variants || []) for (const [id, e] of Object.entries(v.add || {})) if (!(id in o)) o[id] = e; return o; };
        const el = Object.entries(added(fromCode)).find(([, e]) => e.content === `{${k}}` && e.kind === 'text');
        const fa = el && added(figmaContract)[el[0]];
        const fk = fa && fa.kind === 'text' && (/^\{(.+)\}$/.exec(fa.content || '') || [])[1];
        const fp = fk && figmaContract.props[fk];
        if (!fp || fp.type !== 'string' || (fk === k ? p.type === 'string' : fromCode.props[fk])) {
          // a slot the design draws as a slot of its own name (children, the design's Options slot): that slot, with
          // the design's settings and preferred instances, as a slot's are the design's to state
          const sl = p.type === 'slot' && Object.entries(added(fromCode)).find(([, e]) => e.content === `{${k}}` && e.kind === 'slot');
          const sa = sl && added(figmaContract)[sl[0]];
          const sk = sa && sa.kind === 'slot' && (/^\{(.+)\}$/.exec(sa.content || '') || [])[1];
          const sp = sk && figmaContract.props[sk];
          if (!sp || sp.type !== 'slot' || (sk !== k && fromCode.props[sk])) continue;
          // (one the code's label already gave every field the design's holds, under its key, takes nothing)
          if (sk === k && slotSaid(p, sp)) continue;
          // (once per prop, not per field its rename moves)
          A.add('design-prop-for-words', `props.${sk}`);
          if (sk === k) { fromCode.props[k] = { ...sp, code: p.code, ...(p.required && { required: true }) }; continue; }
          delete fromCode.props[k];
          fromCode.props[sk] = { ...sp, code: p.code, ...(p.required && { required: true }) };
          const swap = (x) => JSON.parse(JSON.stringify(x).split(`"{${k}}"`).join(`"{${sk}}"`));
          fromCode.anatomy = swap(fromCode.anatomy); fromCode.variants = swap(fromCode.variants);
          continue;
        }
        delete fromCode.props[k];
        fromCode.props[fk] = { type: 'string', code: p.code, default: fp.default };
        A.add('design-prop-for-words', `props.${fk}`);
        const swap = (x) => JSON.parse(JSON.stringify(x).split(`"{${k}}"`).join(`"{${fk}}"`));
        fromCode.anatomy = swap(fromCode.anatomy); fromCode.variants = swap(fromCode.variants);
      }
      }
      // a slot holds the design's sample (its Context menu items), as a text prop holds the design's sample words: the
      // code's slot holds whatever its caller passes, so a reading has nothing of its own to put there
      const under = (o, top) => Object.keys(o).filter((id) => { let x = o[id] && o[id].parent, n = 0; while (x && x !== top && n++ < 50) x = o[x] && o[x].parent; return x === top; });
      A.take('slot-sample', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id];
        const sample = fe && under(figmaContract.anatomy, id);
        // all of it or none: an id the code already uses elsewhere would take the sample's children
        if (e.kind !== 'slot' || !fe || fe.kind !== 'slot' || under(fromCode.anatomy, id).length || sample.some((k) => fromCode.anatomy[k])) continue;
        for (const k of sample) {
          const c = JSON.parse(JSON.stringify(figmaContract.anatomy[k]));
          // the sample's words, not a binding to a prop of the design's this component does not have
          const ref = typeof c.content === 'string' && /^\{(.+)\}$/.exec(c.content);
          if (ref && !fromCode.props[ref[1]]) c.content = (figmaContract.props[ref[1]] || {}).default ?? '';
          delete c.shownBy; delete c.text;
          fromCode.anatomy[k] = c;
        }
      }
      });
      // a glyph the code draws where the design draws an icon component's instance (Icon/house): that component at the
      // code's glyph, sized as the code sizes it, so the drawing places the library's icon, not a frame
      const figmaEl = (id) => figmaContract.anatomy[id] || (figmaContract.variants || []).map((v) => (v.add || {})[id]).find(Boolean);
      const mainsOfAll = req('./derive.cjs').byComponentName(contracts);
      // (self: each mark the module names as a design component is that component's instance, read from the code, with the
      // key it says: labelGlyphs; what follows reads only the rest of it, its size and its colour)
      // (and each swap's key, by the component drawn there: which props are swaps, the placed component's own to say)
      const saidGlyphs = L.self && L.figmaOf ? labelGlyphs(fromCode, (L.figmaOf(name) || {}).glyphs, swapReading(mainOf, figmaNamesOf(official.values()), keyFromCode, keyOfPlaced, A)) : new Set();
      if (saidGlyphs.size) declared.add('glyph-instances');
      // (self: such a mark the code sets no colour on of its own takes the colour around it, no override of the placed
      // icon: to-code writes a colour the design sets on an icon, or inside it, as the icon's own color; read from the
      // code, so what asIcon would drop on the design's word is gone first: ownGlyphColour)
      const ownColour = ownColourIds(ownIcon, boxKept, boxGone);
      if (L.self && ownGlyphColour(fromCode, saidGlyphs, ownColour, inherited)) declared.add('glyph-colour');
      const asIcon = (id, e, when = null) => {
        const fe = figmaEl(id), said = saidGlyphs.has(e);
        // (an icon in a folder, Icon/house, or one named bare, as a library that keeps its icons unfoldered names them: Add)
        if (!said && (!e || e.kind !== 'graphic' || !e.asset || !fe || fe.kind !== 'instance' || !fe.component)) return;
        let swapped = false, wrapped = false, whole = (g) => g;
        if (!said) {
          // a layer a swap shows draws the design's own glyph there (button's house), as the swap's content is a choice
          swapped = Object.values(fromCode.props).some((p) => p.type === 'swap' && (p.shows || []).includes(id));
          // else only where the design's component is that glyph, or its set holds it elsewhere in the design: an
          // instance of another kind (Avatar/Small) or a glyph outside the set (a logo) stays the code's graphic
          // a glyph named whole (to-markup's mark says Icon/house) is that name; one named alone (house) is in the design's set
          const set = fe.component.split('/').slice(0, -1).join('/'), named = (whole = (g) => (!set || g.startsWith(`${set}/`) ? g : `${set}/${g}`))(e.asset);
          // (with no folder to scope it, only a component the design places, never any word of it: a layer named Close)
          const placed = () => [figmaContract.anatomy, ...(figmaContract.variants || []).map((v) => v.add || {})].flatMap((a) => Object.values(a).map((x) => x.component))
            .concat(swapsOf(figmaContract).map((x) => x.component));
          const held = (n) => fe.component === n || (set ? JSON.stringify(figmaContract).includes(JSON.stringify(n)) : placed().includes(n));
          // and every glyph a variant changes it to, held the same way, or the whole layer stays the code's graphic
          const glyphs = fromCode.variants.map((v) => (v.set || {})[`${id}.asset`]).filter((g) => typeof g === 'string');
          // a wrapper the library does not hold whose own prop names the glyph it places (a <icon>: Warning): that
          // wrapper, its prop at the glyph the code draws, in the design's spelling, where every glyph drawn is one the
          // design gives that prop (to-markup marks the glyph, swapKeysOf)
          // (where the design lists nothing inside it, a placed component's own contract that does: its nearest)
          const keysOf = () => { const ks = swapKeysOf(figmaContract, id), segs = id.split('/'); for (let i = segs.length - 1; !ks.size && i > 0; i--) { const h = figmaEl(segs.slice(0, i).join('/')), m = h && h.kind === 'instance' && mainOf(h.component, h.key); if (m) return swapKeysOf(m, segs.slice(i).join('/')); } return ks; };
          // (and the glyph a placed component draws there of its own, where the design overrides it and code cannot pass the
          // override: that glyph, read as such, so the override stays the difference it is)
          const host = (() => { const segs = id.split('/'); for (let i = segs.length - 1; i > 0; i--) { const h = figmaEl(segs.slice(0, i).join('/')), m = h && h.kind === 'instance' && mainOf(h.component, h.key); if (m) return { m, rel: segs.slice(i).join('/') }; } return null; })();
          wrapped = !swapped && !mainOf(fe.component, fe.key) && wrapGlyph(id, e, fromCode.variants, [...keysOf()], [...withsOf(figmaContract, id), ...(host ? withsOf(host.m, host.rel) : [])]);
          if (!swapped && !wrapped && (!held(named) || !glyphs.every((g) => held(whole(g))))) return;
          e.kind = 'instance'; e.component = swapped || wrapped ? fe.component : named; delete e.asset;
          // (with the design's key, so it stays that icon and is never a same-named component of the library: designKeyOf)
          { const k = designKeyOf(figmaContract, fe, e.component); if (k) e.key = k; else delete e.key; }
        }
        // the glyph's own size the mark says (to-markup's data-icon-size): its set's variant, as Figma's Size
        if (e.iconSize) { e.with = { ...(e.with || {}), Size: e.iconSize }; delete e.iconSize; }
        // a colour it only takes from around it is no override of the placed icon: the design leaves it the icon's own
        // (where the design sets the icon's colour, on it or inside it, the code's is read as drawn and compared)
        // (a colour inside a component the library holds no contract for is that component's own: designSetsColour)
        // (but one whose own colour the library knows without a contract of it, an icon its placing contracts record the
        // glyph colour of, keeps the colour read: held to that colour, as code drawn in another is a difference: glyphKnown)
        if (!ownColour.has(id) && !designSetsColour(figmaContract, id, mainOf)) dropAround(id, e, fromCode.variants, mainOf);
        // a variant that changes the glyph (an alert's error icon) changes the component in the same set, with its key
        // (one the code said is an instance: only the glyphs its module names change it, labelGlyphs; another is left as read)
        if (!said && !swapped && !wrapped) for (const v of fromCode.variants) if (v.set && typeof v.set[`${id}.asset`] === 'string') { v.set[`${id}.component`] = whole(v.set[`${id}.asset`]); delete v.set[`${id}.asset`]; const k = swapKeyOf(figmaContract, e.key, v.set[`${id}.component`]); if (k === undefined) delete v.set[`${id}.key`]; else v.set[`${id}.key`] = k; }
        // a colour the component placed draws its glyph in itself is no override (after the swaps above, so each variant is
        // held to the component it places)
        // (a layer a design's instance prop swaps: its mark states no props, held to the design's placement there, in
        // each combination)
        // (the design's own prop, or one of a component it places, as an icon button's icon swaps its content/icon:
        // propSwapped; a mark a code variant adds, at that variant's props)
        // (not the project's own icon drawn in place, to-markup's data-own-icon: its colour is read as drawn, never
        // cleared by the design's record of it, and eval.mjs holds the icon's own colour said two ways the same, ownColourRows)
        if (!e.ownIcon) dropOwnGlyph(id, e, fromCode.variants, mainsOfAll, fe && propSwapped(figmaContract, id, mainOf) ? figmaContract : null, when);
      };
      A.take('icon-as-instance', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) asIcon(id, e);
      for (const v of fromCode.variants) for (const [id, e] of Object.entries(v.add || {})) asIcon(id, e, v.when || {});
      swappedMark(fromCode, figmaContract);
      });
      markColourInside(fromCode, mainOf, atProps);
      modesInside(fromCode, mainOf, atProps);
      // a swap that shows a layer the design shows and swaps: the design's boolean and swap names
      A.take('swap-names', fromCode, () => {
      for (const p of Object.values(fromCode.props)) {
        if (p.type !== 'swap' || !p.shows) continue;
        // only a design prop that covers this swap alone: one that also shows another of the code's swaps names neither
        const swaps = Object.values(fromCode.props).filter((q) => q.type === 'swap' && q.shows);
        const alone = (list) => swaps.filter((q) => q.shows.some((x) => (list || []).includes(x))).length === 1;
        const fb = Object.values(figmaContract.props).find((q) => q.type === 'boolean' && (q.shows || []).some((x) => p.shows.includes(x)) && alone(q.shows));
        const fs = Object.values(figmaContract.props).find((q) => (q.type === 'instance' || q.type === 'swap') && (q.swaps || []).some((x) => p.shows.includes(x)) && alone(q.swaps));
        if (fb) p.showName = fb.figma;
        if (fs) p.swapName = fs.figma;
        // shown at the design's own glyph, where the code offers it (button's house)
        const at = p.shows.map(figmaEl).find((x) => x && x.component);
        const g = at && at.component.split('/').pop();
        if (g && p.glyph) p.glyph = g;
      }
      });
      // a text that hugs its words aligns them nowhere: it takes the design's alignment, as it renders the same
      A.take('text-align', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id];
        if (e.kind === 'text' && fe && fe.kind === 'text' && fe.textAlign && e.textAlign !== fe.textAlign && (e.width == null || e.width === 'hug')) e.textAlign = fe.textAlign;
      }
      });
      // spacing between paragraphs on words that are one paragraph draws nothing in any page (rules.mjs oneParagraph): the
      // design's, as it renders the same (eval.mjs COMPLEMENT, witnessed there)
      // (each part where it stands: the base anatomy, a variant's additions, and a variant's set of the field, the design's
      // variant of the same props, its part held one paragraph there)
      A.take('one-paragraph-spacing', fromCode, () => {
      const one = (e, fe) => { if (oneParagraph(e) && oneParagraph(fe)) for (const k of PARAGRAPH_SPACING) if (fe[k] != null && e[k] == null) e[k] = fe[k]; };
      for (const [id, e] of Object.entries(fromCode.anatomy)) one(e, figmaContract.anatomy[id]);
      for (const v of fromCode.variants || []) {
        const fv = (figmaContract.variants || []).find((x) => sameWhen(x.when, v.when)) || {};
        for (const [id, e] of Object.entries(v.add || {})) one(e, (fv.add || {})[id] || figmaContract.anatomy[id]);
        for (const [k, x] of Object.entries(fv.set || {})) {
          const m = /^(.+)\.(paragraphSpacing|listSpacing)$/.exec(k), id = m && m[1];
          if (!m || (v.set && k in v.set)) continue;
          const e = (v.add || {})[id] || fromCode.anatomy[id], fe = (fv.add || {})[id] || figmaContract.anatomy[id];
          const words = (c, set) => (c && set && `${id}.content` in set ? { ...c, content: set[`${id}.content`] } : c);
          if (oneParagraph(words(e, v.set)) && oneParagraph(words(fe, fv.set))) v.set = { ...(v.set || {}), [k]: x };
        }
      }
      });
      // the design's name for the component, not the code folder's (Board card, not Board-card)
      A.take('component-name', fromCode, () => {
      fromCode.component = figmaContract.component;
      });
      // a value the code draws as the design does, written raw or left unset (a 0 padding, no radius), takes the
      // design's token for it: the drawing binds what the design binds. The compare above keeps what the code wrote
      const val = (t) => (isToken(t, L.value) ? L.value(t) : t);
      const unbound = (v) => v == null || typeof v === 'number';
      const zeroish = (t) => { const v = val(t); return v === 0 || v === '0'; };
      // opacity aside: unset is 1, and its tokens hold percentages (taken below, where the code writes one)
      const fields = [['radius'], ['layout', 'gap'], ...['top', 'end', 'bottom', 'start'].map((k) => ['layout', 'padding', k])];
      const at = (o, path) => path.reduce((x, k) => (x == null ? x : x[k]), o);
      const put = (o, path, v) => { let x = o; for (const k of path.slice(0, -1)) x = x[k] = x[k] || {}; x[path.at(-1)] = v; };
      // a size the design states that the code renders the same: hug or fill where the code sets no size of its own
      // (an instance hugs what it holds), a number where the code's box is that number
      const boxes = boxesBy;
      A.take('design-size', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id], box = boxes[id] && boxes[id].box;
        if (!fe || fe.kind !== e.kind) continue;
        for (const [dim, i] of [['width', 0], ['height', 1]]) {
          const want = fe[dim], have = e[dim];
          // (a number read that the compare already holds the same as the design's, rules.mjs sameAsRead, stays as read: the
          // served 14.666672 of a 14.666667, a box's 14.67; never the design's written in its place)
          if (typeof have === 'number' && sameAsRead(have, want)) continue;
          // fill only where the box spans its parent's room (its box less the parent's padding on that axis)
          const pe = e.parent && fromCode.anatomy[e.parent], pb = e.parent && boxes[e.parent] && boxes[e.parent].box;
          const pad = boxPadding(pe) ? (i ? ['top', 'bottom'] : ['start', 'end']).reduce((t, k) => t + (+val(boxPadding(pe)[k]) || 0), 0) : 0;
          // on the parent's main axis the room is what its other children and gaps leave
          const main = pe && pe.layout && (pe.layout.direction === 'column' ? 1 : 0) === i;
          const sibs = main ? Object.entries(fromCode.anatomy).filter(([k, o]) => k !== id && o.parent === e.parent && boxes[k] && boxes[k].box) : [];
          const taken = sibs.reduce((t, [k]) => t + boxes[k].box[i], 0) + (sibs.length ? sibs.length * (+val(pe.layout.gap) || 0) : 0);
          // and a css border takes room too
          const edge = pe && pe.border && pe.border.inLayout ? 2 * (+val([].concat(pe.border.width)[0]) || 0) : 0;
          const fills = box && pb && box[i] >= pb[i] - pad - edge - taken - 1;
          // hug and fill are the code's own, read from its css above; only a number the box renders at takes the design's
          if (typeof want === 'number' && box && Math.abs(box[i] - want) < 0.5 && (have == null || have === 'hug' || typeof have === 'number')) e[dim] = want;
        }
      }
      });
      const zeroFill = (e, fe) => zeroTokens(e, fe, L.value);
      A.take('design-zero-token', fromCode, () => {
      for (const [id, e] of Object.entries(fromCode.anatomy)) {
        const fe = figmaContract.anatomy[id];
        if (fe && zeroKin(fe.kind, e.kind)) zeroFill(e, fe);
      }
      });
      // and what a variant layer adds or sets whole (a layout set in one variant), held to the design's same part
      // the design's same part in its variant of the same props where it has one (its own tokens there), else its base
      const designOf = (id, when) => {
        const dv = (figmaContract.variants || []).find((x) => sameWhen(x.when, when));
        if (dv && (dv.add || {})[id]) return dv.add[id];
        const base = figmaContract.anatomy[id] || (figmaContract.variants || []).map((x) => (x.add || {})[id]).find(Boolean);
        const layout = dv && (dv.set || {})[`${id}.layout`];
        return base && layout && typeof layout === 'object' ? { ...base, layout } : base;
      };
      A.take('design-zero-token', fromCode, () => {
      for (const v of fromCode.variants || []) {
        if (undrawnLayer(v.when, figmaContract)) continue;
        for (const [id, e] of Object.entries(v.add || {})) { const fe = designOf(id, v.when); if (fe && zeroKin(fe.kind, e.kind)) zeroFill(e, fe); }
        for (const [k, val] of Object.entries(v.set || {})) {
          // a corner a variant takes away (null), where the design binds a zero corner: that token (the one the design's
          // same variant sets there first, a 0 the base does not have)
          if (k.endsWith('.radius') && (val == null || val === 0)) { const dv = (figmaContract.variants || []).find((x) => sameWhen(x.when, v.when)), own = dv && (dv.set || {})[k], fe = own !== undefined ? { ...designOf(k.slice(0, -'.radius'.length), v.when), radius: own } : designOf(k.slice(0, -'.radius'.length), v.when), holder = {}; if (fe) { zeroFill(holder, fe); if (holder.radius !== undefined) v.set[k] = holder.radius; } continue; }
          if (!k.endsWith('.layout') || !val || typeof val !== 'object') continue;
          const id = k.slice(0, -'.layout'.length), fe = designOf(id, v.when), holder = { layout: val };
          if (fe) { zeroFill(holder, fe); v.set[k] = holder.layout; }
        }
      }
      });
      // stacking first on top, as the design does, at each combination where the box draws one child or none
      // (tagged by stackPaths: a layout the code draws but for its stacking, by that one field)
      { const was = JSON.parse(JSON.stringify(fromCode)); stackLikeDesign(fromCode, figmaContract, L.value, mainOf, settings, { ownPage: !!L.self }); A.add('stack-like-design', ...stackPaths(was, JSON.parse(JSON.stringify(fromCode)))); }
      // an opacity the code writes raw (0.5 when disabled) takes the design's opacity token that holds it, where exactly
      // one the design uses does (its tokens hold percentages: 50 is 0.5, never 0.5%)
      const opacities = new Set();
      const seek = (o) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (/(^|\.)opacity$/.test(k) && typeof v === 'string' && v.includes('/')) opacities.add(v); else seek(v); } };
      seek(figmaContract.anatomy); seek(figmaContract.variants);
      const opacityToken = (n) => { const hit = [...opacities].filter((t) => { const v = Number(val(t)); return v === +(n * 100).toFixed(3); }); return hit.length === 1 ? hit[0] : null; };
      const adopt = (o, key) => { if (typeof o[key] === 'number') { const t = opacityToken(o[key]); if (t) o[key] = t; } };
      A.take('opacity-token', fromCode, () => {
      for (const e of Object.values(fromCode.anatomy)) adopt(e, 'opacity');
      for (const v of fromCode.variants) {
        for (const k of Object.keys(v.set || {})) if (/\.opacity$/.test(k)) adopt(v.set, k);
        for (const e of Object.values(v.add || {})) adopt(e, 'opacity');
      }
      });
      // the name the code's mapping gives each enum (its axis), before the design's is looked for
      axisNames(fromCode.props, L.m && L.m.axes);
      A.take('design-enum-order', fromCode, () => {
      for (const p of Object.values(fromCode.props)) {
        if (p.type !== 'enum') continue;
        const low = (v) => String(v).toLowerCase();
        const same = (q) => q.type === 'enum' && q.values.length === p.values.length && q.values.every((v) => p.values.some((w) => low(w) === low(v)));
        // exactly one design enum with these words, and no other code enum with them: else the name is a guess
        const hits = Object.values(figmaContract.props).filter(same);
        const words = (q) => q.values.map(low).sort().join();
        const twins = Object.values(fromCode.props).filter((q) => q.type === 'enum' && words(q) === words(p));
        // the design's order where any design enum has these words; its name only where that one is certain
        if (hits.length) p.values = hits[0].values.map((v) => p.values.find((w) => low(w) === low(v)));
        const fp = hits.length === 1 && twins.length === 1 ? hits[0] : null;
        // and its name: the design's Hierarchy for the code's variant, where the values are the same words
        if (fp && fp.figma) p.figma = fp.figma;
      }
      });
      // and every other prop the mapping joins to a design prop of its kind: under the design's own name (isBold, ✏️ label),
      // never one made up by convention for the code's; first the names the code's own module says (self: the toolkit's
      // markup labels each argument with its design prop, propNames), declared, and only the rest taken from the design
      if (L.figmaOf && propNames(fromCode.props, (L.figmaOf(name) || {}).props)) declared.add('prop-names');
      A.take('joined-names', fromCode, () => {
      joinedNames(fromCode.props, figmaContract.props, (side.map || {}).props);
      });
      // a fill or colour the code draws as nothing where the design binds a token that draws the same (a tertiary
      // button's ghost-rest, which is see-through): the design's token, at that combination and every one that holds it
      A.take('see-through-fill', fromCode, () => {
      for (const r of compare) {
        const seeThrough = (t) => seeThroughIn(L.value, t);
        if (r.codeValue != null || typeof r.figmaValue !== 'string' || !['background', 'color'].includes(r.field)) continue;
        if (r.verdict !== 'same on screen' && !(r.verdict === 'differs' && seeThrough(r.figmaValue))) continue;
        const f = `${r.figma}.${r.field}`, inWhen = (v) => Object.entries(r.when).every(([k, x]) => String(v.when[k]) === String(x));
        if (!Object.keys(r.when).length) {
          const e = fromCode.anatomy[r.figma];
          if (!e || e[r.field] != null) continue;
          e[r.field] = r.figmaValue;
          // and where the design draws no fill there (a drop area's while dragging), none: the code draws nothing at both
          // (never over a fill the code draws there: a layer of the reading that can meet this combination, none of its
          // keys at another value, and sets it, wider or narrower, keeps the null out)
          const meets = (v, dv) => Object.entries(v.when || {}).every(([k, x]) => !(k in dv.when) || String(dv.when[k]) === String(x));
          for (const dv of figmaContract.variants || []) if (dv.set && f in dv.set && dv.set[f] === null && !fromCode.variants.some((v) => meets(v, dv) && v.set && v.set[f] != null)) {
            const same = fromCode.variants.find((v) => JSON.stringify(v.when) === JSON.stringify(dv.when));
            if (same) same.set = { ...(same.set || {}), [f]: null }; else fromCode.variants.push({ when: { ...dv.when }, set: { [f]: null } });
          }
          continue;
        }
        let hit = false;
        for (const v of fromCode.variants) if (inWhen(v) && v.set && f in v.set && v.set[f] === null) { v.set[f] = r.figmaValue; hit = true; }
        if (!hit && !fromCode.variants.some((v) => JSON.stringify(v.when) === JSON.stringify(r.when))) fromCode.variants.push({ when: { ...r.when }, set: { [f]: r.figmaValue } });
      }
      });
    }
    // the props a mark says its component is given (to-markup's data-with), on each that became an instance
    markWithRead(fromCode);
    // (and the marks the project's own icon is drawn in place in, said beside the drawing: ownIconsRead)
    const ownIcons = ownIconsRead(fromCode);
    // (a size a mark said that did not become an instance's is no field of a graphic's, with a design or without one;
    // a variant's change of it, none)
    for (const e of [...Object.values(fromCode.anatomy), ...fromCode.variants.flatMap((v) => Object.values(v.add || {}))]) if (e) delete e.iconSize;
    for (const v of fromCode.variants) for (const k of Object.keys(v.set || {})) if (k.endsWith('.iconSize')) delete v.set[k];
    // (whether a box's children were drawn overlapping is stackLikeDesign's to read, a placed instance's, no field of the drawing)
    for (const e of [...Object.values(fromCode.anatomy), ...fromCode.variants.flatMap((v) => Object.values(v.add || {}))]) if (e) delete e.overlap;
    for (const v of fromCode.variants) for (const k of Object.keys(v.set || {})) if (k.endsWith('.overlap')) delete v.set[k];
    // in the house's Figma conventions; its props against Figma's as the code audit judges them (one comparison, compareProps)
    // (the layers a placed component does not have, the design's own: their place kept, statedIn)
    // a compared library's enums under the design's names and values, as its joins say them (governed or compared: the
    // round trip pairs props by design name and value words)
    if (figmaContract) {
      A.take('joined-values', fromCode, () => {
      joinedValues(fromCode, figmaContract.props, (side.map || {}).props);
      });
    }
    const figmaNames = figmaNamesOf(official.values());
    const shaped = asFigma(fromCode, { axisOrder: (L.lib.tokens && L.lib.tokens.axisOrder) || [], foreign: foreignIds, added: addedIn(fromCode, mainOf), figmaNames });
    // a prop the design has under no key or name is the code's alone (the contract editor's "Exists in: Code only"):
    // the drawing leaves it out, as Figma has no such property
    // only where the code follows the design (governed): a compared library's props are joined by rule, under the
    // code's own names, and none is the code's alone for having another name. A prop the mapping joins, or one
    // sharing its code prop with one the design has (a swap's half beside its boolean), is the design's too
    if (L.governed && figmaContract) {
      // (self: the swaps the module says its arguments answer to, read from the code first: propSwaps, declared)
      if (L.self && L.figmaOf && propSwaps(shaped.contract.props, (L.figmaOf(name) || {}).props, shaped.contract, story.args, story.argTypes)) declared.add('prop-swaps');
      A.take('design-swaps', shaped.contract, () => {
      asDesignSwaps(shaped.contract.props, figmaContract.props, shaped.contract, (side.map || {}).props);
      });
    }
    // (a slot read at its placed default that no design swap took is a slot: the mark is the reading's, never the contract's)
    // (from the reading as written too: asFigma copies each prop, so both carry it)
    dropPlaced(shaped.contract.props, fromCode.props);
    if (L.governed && figmaContract) {
      const sq = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
      const theirs = new Set(Object.entries(figmaContract.props).flatMap(([k, p]) => [k, sq(p.figma || k)]));
      const joined = new Set(Object.values((side.map || {}).props || {}).map((x) => (typeof x === 'string' ? x : x && (x.arg || x.code))).filter(Boolean));
      const all = Object.entries(shaped.contract.props);
      const matched = new Set(all.filter(([k, p]) => theirs.has(k) || theirs.has(sq(p.figma || k))).map(([, p]) => p.code).filter(Boolean));
      // (a text a boolean of the design's speaks for by being empty shares its code prop, and is still the code's alone)
      {
      // (and a slot an axis of the design's speaks for by whether it is given, unsetSlots: the axis is the design's, the
      // slot's content the code's alone, as the design draws the mapping's words there)
      const spoken = axisSlots(props);
      for (const [k, p] of all) if (p.role !== 'interaction' && !theirs.has(k) && !theirs.has(sq(p.figma || k)) && ((!joined.has(p.code) && !matched.has(p.code)) || (p.type === 'string' && textsOnlyInCode.has(p.code)) || (p.type === 'slot' && spoken.has(p.code)))) p.only = 'code';
      }
    }
    const propsCompare = figmaContract ? compareProps(figmaContract, side.map, side.code, side.framework, side.fw || {}) : [];
    // a check that read nothing the layers were not built from cannot fail: said, not passed
    const heldOut = readBeyond;
    // (a glyph the project's faces lack, drawn in a face of this machine's: the project's fact, said; the sizes of the text
    // around it are this machine's face's)
    for (const x of RUN.lacking) { const said = `a glyph the project's faces lack, so drawn in this machine's face, and the text around it sized by that face: ${x}`; if (!notes.includes(said)) notes.push(said); }
    const report = { at: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), ...(figmaContract && { of: (await import('./official.mjs')).hashOf(figmaContract) }), chrome: (await import('../shared/cdp.mjs')).installedChrome(), ...(!L.self && READER && { reader: READER }),
      // (the combinations left unread, as a number: none now, every one the design draws is read; eval.mjs holds any predicted)
      unread: 0, selfCheck: bad.length ? { notRebuilt: bad } : heldOut ? `every render rebuilt, ${heldOut} combination(s) of four props or more among them, each read: ${heldOut - fourLayers} rebuilt by the layers, ${fourLayers} kept as layers of their own, each from one read` : 'every render rebuilt, but fewer than four props vary: nothing was left unread to check the layers against',
      // (what the page could not tell, each among the notes too: eval counts it as a field not compared)
      ...(notes.length && { notes }), ...(RUN.untold.size && { untold: [...RUN.untold] }), ties, compare, propsCompare, structure, renamed: shaped.renamed,
      // (each combination read, what its accessibility tree and Tab said: parity/ax.mjs a11yRead)
      a11y: [...a11y.values()],
      // (every field taken from the design, by rule: eval.mjs counts a component holding one the same only as assisted)
      assisted: A.out(), declared: [...declared].sort(), contract: fromCode, asFigma: shaped.contract, ...(ownIcons.length && { ownIcons }),
      // (a compared library's joins as read, the person's exceptions among them; each design prop no join reached, listed and
      // never guessed; and every design value not rendered, by prop: eval.mjs leaves those combinations uncounted)
      ...(figmaContract && !L.governed && joinsOf(figmaContract, (side.map || {}).props, fromCode, L.m || {})), ...(L.built && { built: L.built }) };
    const out = path.join(L.out, 'from-code', `${name}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    // the same code reads back to the same file: a run that found nothing new leaves it as it was, save its `seconds`
    // gone stale (secondsStale), which eval.mjs orders a leg's queue by. Only a run that went to Chrome times a reading:
    // one the read cache answered whole keeps the stored seconds, as eval's queue matters when the cache misses
    const was = (() => { try { return JSON.parse(fs.readFileSync(out, 'utf8')).seconds; } catch { return null; } })();
    const cold = !L.cache || L.cache.stats.launched;
    writeReport(out, cold || typeof was !== 'number' ? report : { ...report, seconds: was }, secondsStale(was, report.seconds, cold) ? [] : undefined);
    const n = (v) => compare.filter((x) => x.verdict === v).length;
    console.log(`${name}: ${Object.keys(props).length} props, ${Object.keys(base).length} elements, ${variants.length} variant layers; self-check ${bad.length ? `${bad.length} not rebuilt` : heldOut ? `ok on ${heldOut} unread combination(s)` : 'nothing left unread to check'}; ${ties.length} tie(s); ${figmaContract ? `against Figma at ${whens.length} combinations: ${n('same token')} same token, ${n('same on screen')} same on screen, ${compare.length - n('same token') - n('same on screen')} differ; props ${propsCompare.filter((x) => x.findings.every((f) => f.kind === 'ok')).length} of ${propsCompare.length} without a finding` : 'only in code: nothing in Figma to compare'} — ${path.relative(TOOLKIT, out)}, ${report.seconds}s${forks.length ? ` on ${forks.length + 1} tabs` : ''}`);
    // what the run could not read as asked reaches whoever ran it, not only the file
    for (const x of notes) console.log(`  note: ${x}`);
  } finally {
    if (L.cache) console.log(cacheSaid(L.cache.stats));
    L.close();
  }
}

const sortKeys = (v) => (Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v);

/* The map's selectors name the DOM element each Figma element landed on; the
   code contract names it by its own walk, so pair them by element. */
async function pairUp(L, m, read, call, defaults) {
  // the walk tags each element it reads with its id: a mapped element is the one its selector finds, or the
  // nearest tagged element holding it, so pairing names elements exactly as the walk does
  await read(defaults);
  return call(L.tab, (els) => Object.fromEntries(Object.entries(els).map(([fid, e]) => {
    const n = document.querySelector(e.selector);
    const tagged = n && n.closest('[data-contract-id]');
    return [fid, tagged ? tagged.getAttribute('data-contract-id') : null];
  })), m.elements);
}

/* Whether a reading's stored `seconds` (`was`) is too far from this run's (`now`) to keep: off by more than 5 s and by
   more than half, or none stored. A file otherwise the same is rewritten for it, so a reading kept for days still says
   about how long it takes, and a few seconds' jitter writes nothing. A run that never went to Chrome (`cold` false: the
   read cache answered it whole) is never stale: its seconds time the cache, not the reading. Tested by test-from-code.mjs. */
export const secondsStale = (was, now, cold = true) => cold && (typeof was !== 'number' || (Math.abs(was - now) > 5 && Math.max(was, now) > 2 * Math.min(was, now)));

/* Why a second trip has no first reading to go round from: the first was refused (its taken.json entry, `taken.self`, says
   so by the refusal's kind, `refused`), a refusal of its own kind, a finding about the component; or it broke or was never taken, a wrong call. Tested by
   test-from-code.mjs. */
export function noFirstReading(name, taken) {
  const { failed = '', refused } = ((taken || {}).self || {})[name] || {};
  return Object.assign(new Error(refused ? `${name}: its first self reading was refused (${refused}: ${failed.trim()}), so there is none to go round again from` : `${name}: no first self reading to go round again from (eval.mjs --self)`), refused ? { refusal: true, kind: 'first-refused' } : { usage: true });
}

/* A refusal as from-code prints it, its kind last in brackets, where eval readSelf reads it: a finding about one component,
   exit 3. A refusal with no kind is a defect in the code that threw it, said as one. Tested by test-eval.mjs. */
export const refusalLine = (e) => `${e.message} [refused: ${e.kind || 'no kind given (a defect: name one where it is thrown)'}]`;

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) main().catch((e) => { if (e.refusal) { console.error(refusalLine(e)); process.exit(3); } if (!e.usage) { console.error(e); process.exit(1); } console.error(e.message); process.exit(2); });
