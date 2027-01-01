/* What from-code.mjs reads off a page's boxes: words, glyphs, placed boxes, layers and the parts a reading could not
   see. Reached through from-code.mjs only. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseColour } from '../parity/values.mjs';
import { sizeFromCss, NUMBER } from './rules.mjs';
import { byCodePoint } from '../shared/output.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { createHash } from 'node:crypto';
import { saidGlyph } from './from-code-props.mjs';
import { governedReading } from './from-code-sources.mjs';
import { drawnGrid, openForeign, booleanRoles, figmaWord, layerName } from './layers.mjs';
import { cssWide } from '../shared/web-names.mjs';
import cssValues from './css-values.json' with { type: 'json' };
import cssProperties from './css-properties.json' with { type: 'json' };
import { propertyOf, noFigmaField } from './feature-fields.mjs';
const req = createRequire(import.meta.url);

// what a placement is read from: the element's own position, insets and shift
export const PLACE_CSS = ['position', 'inset', 'inset-inline-start', 'inset-inline-end', 'inset-block-start', 'inset-block-end', 'left', 'right', 'top', 'bottom', 'translate', 'transform', 'width', 'height', 'inline-size', 'block-size',
  // (the margins, for statedCentre: auto on both sides of an axis between two insets centres the box)
  'margin', 'margin-inline', 'margin-block', 'margin-left', 'margin-right', 'margin-top', 'margin-bottom', 'margin-inline-start', 'margin-inline-end', 'margin-block-start', 'margin-block-end'];
// what a size and a layout are read from: the element's own declarations and its parent's
export const SIZING_CSS = ['display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-self', 'justify-self', 'justify-items', 'flex', 'flex-grow', 'flex-basis', 'inline-size', 'width', 'block-size', 'height'];
// (those that take words alone, no length, number or share, by CSS's own list: what the page computes of one is a word too)
export const WORD_CSS = SIZING_CSS.filter((p) => !cssValues.properties[p].some((v) => v.startsWith('<')));
/* A part's sizing declarations as the browser takes them, in the words sizeFromCss reads: `stretch` for its prefixed name;
   and no size along a flex parent's flow (`up`, the parent's) beside a basis its content gives (`content`, css-flexbox-1
   §7.2.1, or a content size), which uses the basis and not the width or height (§9.2.3). Tested by test-from-code.mjs. */
export function sizingOn(axis, own, up, root = false) {
  const out = { ...own }, inline = axis === 'width', sizes = [inline ? 'inline-size' : 'block-size', axis], is = (v) => String(v ?? '').trim().toLowerCase();
  for (const p of sizes) if (is(out[p]) === '-webkit-fill-available') out[p] = 'stretch';
  const along = !root && /flex/.test(is(up.display)) && inline === !/column/.test(is(up['flex-direction']));
  if (along && /^(content|(min|max|fit)-content|fit-content\(.*\))$/.test(is(out['flex-basis']))) for (const p of sizes) delete out[p];
  return out;
}
export const { expand, variantDefaults, atProps, propsAt, drawnChildren } = req('./derive.cjs');
const { sortedLists } = req('./derive.cjs');

/* The reader's own code, as one hash: every file a reading runs through (from-code.mjs and what it imports), less the
   ones named in `skip` (file names in this folder) and NOT_READING. A browser reading carries it whole (`reader`), so eval.mjs says one
   read by other code than today's stale, as it says a self reading's (where to-markup and to-code are skipped: their
   output is hashed instead). */
// what decides whether a run may go ahead (the measuring lock, the write guard and the green tags it takes copies at, the
// closure walk itself), never what a reading holds, so a change to one re-reads nothing; with them the modules from-code
// reaches only through them (their quiet git, masking and pin helpers, the base a run judges from (gate-base.mjs), the walk's
// module scanner and its comment stripper, and panel.mjs for the accepted readings' file name)
export const NOT_READING = ['shared/lock.mjs', 'shared/trial.cjs', 'shared/green-tags.cjs', 'shared/import-closure.mjs',
  'shared/module-names.mjs', 'shared/strip.mjs', 'shared/quiet-git.cjs', 'shared/privacy.cjs', 'shared/toolkit-pin.cjs', 'shared/gate-base.mjs',
  'component-contract/panel.mjs'];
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
export const NONE = /^(none|undefined|null|)$/i;
/* Whether a prop's value shows nothing: one named so (NONE) at which the design, where there is one, draws fewer layers
   than at another of the prop's values (`at(value)`, its expanded anatomy at that combination), or the code does where
   there is no design (drawnByCode); with neither, never by its name alone. Tested by test-from-code.mjs. */
export function showsNothing(value, others, at) {
  if (!at || !NONE.test(String(value))) return false;
  const here = new Set(Object.keys(at(value)));
  return others.some((o) => Object.keys(at(o)).some((id) => !here.has(id)));
}
/* What showsNothing asks where no design says it: the code's own drawing at each value of the enum `p` (`draw(value)`, its
   anatomy), drawn only until one draws a layer the value named none does not. Tested by test-from-code-props.mjs. */
export async function drawnByCode(p, draw) {
  const named = p.type === 'enum' ? p.values.filter((v) => NONE.test(String(v))) : [], drawn = new Map();
  const at = (v) => drawn.get(v) || {};
  for (const n of named) for (const v of [n, ...p.values]) {
    if (!drawn.has(v)) drawn.set(v, await draw(v));
    if (showsNothing(n, [v], at)) break;
  }
  return at;
}
export const slotMark = (code) => `slot·${code}·here`;
/* Whether a text is a slot's stand-in (slotMark): the reader's own words, never the project's text. */
export const isSlotMark = (text) => /^slot·[^·]+·here$/.test(text);
/* A paired element's path without its positions: its anchor (the path's first step, a class of its own) and its own tag,
   any depth apart. The path is taken from one render, so a prop that adds a wrapper between them (a label wrapped in a
   stack where an info icon is set, report 40323c22) loses it; this finds it again, where it alone matches. Null where
   the path has no steps to drop. */
export const looseSelector = (sel) => { const steps = String(sel).split(' > '); if (steps.length < 2) return null; const own = steps[steps.length - 1].replace(/:nth-of-type\(\d+\)/g, ''); return `${steps[0]} ${own}`; };

export const sameColour = (a, b) => { const x = parseColour(a), y = parseColour(b); return !!x && !!y && x.slice(0, 3).every((v, i) => Math.abs(v - y[i]) <= 1) && Math.abs(x[3] - y[3]) <= 0.01; };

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

/* The box to-code draws round what scrolls in a frame that holds a part fixed to it (to-code.mjs scrollBoxes): the
   frame's child marked `data-scroll`, where the frame contains its fixed parts as to-code writes it (`contain: layout`);
   else null: the mark alone, on code that is not the generator's, is a part like any other. It is no part: what it
   holds is the frame's, and where it is a box the frame's layout, padding and scrolling are written on it. `style` is
   getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function scrollBoxOf(n, style) {
  const boxes = [...n.children].filter((c) => c.hasAttribute && c.hasAttribute('data-scroll'));
  return boxes.length === 1 && String(style(n).contain || '').split(' ').includes('layout') ? boxes[0] : null;
}
/* Why a `position: fixed` box is not fixed to its frame (`frame`, the element of the part's parent), else null: CSS holds
   it to the viewport unless an ancestor is its containing block (css-position-3 §2.1): one contained by layout or paint
   (css-contain-1 §3.1, §3.3), or transformed or filtered (css-transforms-1 §3, css-transforms-2 §3, filter-effects-1 §5),
   or that will be (css-will-change-1 §3), never one that draws no box. The nearest is the frame, or the part is not the
   frame's; and a frame that is itself the scroll container moves it with the rest (css-overflow-3 §2.2). `style` is
   getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function fixedIn(n, frame, style) {
  const set = (v) => !!v && v !== 'none';
  const holds = (s) => s.display !== 'contents' && ([s.transform, s.translate, s.rotate, s.scale, s.perspective, s.filter, s.backdropFilter].some(set)
    || /\b(layout|paint|strict|content)\b/.test(s.contain || '') || s.contentVisibility === 'auto' || /\b(transform|translate|rotate|scale|perspective|filter|backdrop-filter|contain)\b/.test(s.willChange || ''));
  let by = n.parentElement; while (by && !(style(by) && holds(style(by)))) by = by.parentElement;
  if (!by) return '`position: fixed`: held to the viewport, not to the frame it is in; the contract has no word for it';
  if (by !== frame) return '`position: fixed`: held to a box further out or between, not to the frame it is in; the contract has no word for it';
  if ([style(by).overflowX, style(by).overflowY].some((v) => v === 'auto' || v === 'scroll')) return '`position: fixed`: its frame is the box that scrolls, so it scrolls with the rest; not read as fixed';
  return null;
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
  // (a part in a turn's wrapper or a cell, turnOf: laid out by the wrapper where it is a box, else as if it were not there)
  const w = n.parentElement && n.parentElement.hasAttribute && (n.parentElement.hasAttribute('data-turn') || n.parentElement.hasAttribute('data-part-cell')) ? n.parentElement : null;
  const marked = (x) => !!(x && x.hasAttribute && x.hasAttribute('data-contract-scroll')), flow = w && style(w).display !== 'contents' ? w : n;
  let up = w ? w.parentElement : n.parentElement, frame = up; while (marked(up) && style(up).display === 'contents') up = up.parentElement; while (marked(frame)) frame = frame.parentElement;
  const bs = laid(flow, style);
  if (!bs.length) return null;
  const inFlow = bs.filter((b) => !/^(absolute|fixed)$/.test(style(b).position));
  const o = Math.min(...(inFlow.length ? inFlow : bs).map((b) => +style(b).order || 0));
  return o && parent != null && up && frame && frame.getAttribute('data-contract-id') === parent && /flex|grid/.test(style(up).display) ? o : null;
}
/* A part inside a placed component keeps its place among that component's own children (most of them not read here),
   as the browser lays them out: the walk's place, moved among the children in the flow by their CSS order as cssOrderOf
   reads it, ties as written; one out of the flow (absolute, fixed) keeps its markup place, its order counting for nothing
   (CSS Flexbox 4.1). The wrapper of a turn or a cell (turnOf) is no child of its own, the part placed where
   it stands, by its own box where it is one (a popover's caret a turn wraps, which the sheet orders before its content). Null where the part's
   parent is not the placed component's host. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function keptPlace(n, inside, order, style, laid, orderOf) {
  const wraps = (c) => !!(c && c.hasAttribute && (c.hasAttribute('data-turn') || c.hasAttribute('data-part-cell'))), seen = (c) => wraps(c) && style(c).display === 'contents';
  const scroll = (c) => !!(c && c.hasAttribute && c.hasAttribute('data-contract-scroll'));
  const at = wraps(n.parentElement) ? n.parentElement : n, held = (c) => (scroll(c) ? [...c.children].flatMap(held) : [c]);
  let host = at.parentElement; while (scroll(host)) host = host.parentElement;
  if (!inside || !host || host.getAttribute('data-contract-id') !== inside) return null;
  const box = (c) => (seen(c) && c.firstElementChild) || c, kids = [...host.children].flatMap(held).filter((c) => style(c).display !== 'none' && style(c).visibility !== 'hidden');
  const flowing = kids.filter((c) => !/^(absolute|fixed)$/.test(style(box(c)).position));
  if (!flowing.includes(at)) return order;
  const sorted = flowing.map((c, j) => [c, +orderOf(box(c), inside, style, laid) || 0, j]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([c]) => c);
  const slots = kids.flatMap((c, j) => (flowing.includes(c) ? [j] : []));
  return order + slots[sorted.indexOf(at)] - kids.indexOf(at);
}
/* A part's cell in the grid its parent lays out, as the contract says it (derive's `cell`, Figma's 0-based anchors): the
   lines the box it renders at stands on and how many tracks it spans (`cell`: shared/page-place.mjs gridCell, the parity
   probe's rule too), `landed` where the browser chose one of them; its alignment there where it says one (justify-self and
   align-self start, center, end: Figma's MIN, CENTER, MAX; normal, auto or stretch is the grid's own, AUTO, left out). The
   box as cssOrderOf takes it (a host that draws none renders at its control: `laid`, laidOutOf), the first in the flow.
   Null where the parent box (`parent`: its contract id) is no grid; { unplaced: why } where a line cannot be read.
   `style` is getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function cellOf(n, parent, style, laid, cell) {
  const w = n.parentElement && n.parentElement.hasAttribute && (n.parentElement.hasAttribute('data-turn') || n.parentElement.hasAttribute('data-part-cell')) ? n.parentElement : null;
  const marked = (x) => !!(x && x.hasAttribute && x.hasAttribute('data-contract-scroll')), flow = w && style(w).display !== 'contents' ? w : n;
  let up = w ? w.parentElement : n.parentElement, frame = up; while (marked(up) && style(up).display === 'contents') up = up.parentElement; while (marked(frame)) frame = frame.parentElement;
  if (parent == null || !up || !frame || frame.getAttribute('data-contract-id') !== parent || !/grid/.test(style(up).display)) return null;
  const b = laid(flow, style).find((x) => !/^(absolute|fixed)$/.test(style(x).position));
  if (!b) return null;
  const s = style(b), { row, column } = cell(b, style);
  if (row.unread || column.unread) return { unplaced: row.unread || column.unread };
  // its alignment as css.mjs writes Figma's: start, center, end; normal or auto is none stated (the initial, CSS Box
  // Alignment 3 §6.1), and any other value (left, stretch, self-start, a baseline) none of Figma's: said, never matched
  const SELF = { start: 'MIN', center: 'CENTER', end: 'MAX' }, none = (v) => v === 'normal' || v === 'auto';
  const unread = [['justify-self', s.justifySelf], ['align-self', s.alignSelf]].filter(([, v]) => !SELF[v] && !none(v)).map(([p, v]) => `${p}: ${v}`);
  return { row: row.start - 1, column: column.start - 1, rowSpan: row.span, columnSpan: column.span, ...((row.landed || column.landed) && { landed: true }), ...(SELF[s.justifySelf] && { alignX: SELF[s.justifySelf] }), ...(SELF[s.alignSelf] && { alignY: SELF[s.alignSelf] }), ...(unread.length && { alignUnread: unread }) };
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
/* What a grid that shares its columns is, as to-code columnsOf writes a table: 'column' where every box in its flow (`held`) lies
   across all of them, one or more taking its columns from it; 'row' where it is such a box of such a column, its own on one
   line; else null, and it is read as the grid it is: cards side by side on a shared grid are no rows, nor is a header across a
   grid of cards its table. `style` and `laid` the page's getComputedStyle and laidOut. */
export function sharesColumns(n, held, style, laid) {
  const takes = (x) => /grid/.test(style(x).display) && /^subgrid/.test(style(x).gridTemplateColumns), across = (x) => style(x).gridColumnStart === '1' && style(x).gridColumnEnd === '-1';
  const column = (xs) => { const flow = xs.flatMap((x) => laid(x, style)).filter((x) => style(x).display !== 'none' && !/absolute|fixed/.test(style(x).position)); return flow.some(takes) && flow.every(across); };
  if (column(held)) return 'column';
  if (!takes(n) || !across(n) || style(n).gridTemplateRows.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).length > 1) return null;
  let up = n.parentElement; while (up && style(up).display === 'contents') up = up.parentElement;
  return up && column([...up.children]) ? 'row' : null;
}
/* How a block container stacks what it holds, null where it is none or holds words alone or nothing: { gap } where its
   boxes in the flow are all block-level, one under the other (CSS 2 §9.4.1) from its top and its start edge, as far apart
   each, by the boxes drawn (their margins collapse, §8.3.1); else { why }, what keeps it from being such a column. `s` its
   style, `held` its child nodes, `style` getComputedStyle, `laid` laidOutOf. Distances are in Chrome's own 1/64 px layout
   unit, which drops the float noise of a rect and nothing more. The walk has set each turn in the plane and each mirror
   aside by then (unturn), so a `rotate` left is about another axis, and a mirror's `scale` is 1. Runs in the page (passed as source); tested by
   test-from-code.mjs. */
export function stackedAs(n, s, held, style, laid) {
  if (!/^(block|flow-root|list-item|inline-block)$/.test(s.display)) return null;
  const at = (v) => Math.round(v * 64) / 64, f = parseFloat;
  const kids = held.filter((c) => c.nodeType === 1).flatMap((c) => laid(c, style)).map((c) => [c, style(c)]).filter(([, k]) => k.display !== 'none' && !/^(absolute|fixed)$/.test(k.position));
  if (!kids.length) return null;
  if (s.columnCount !== 'auto' || s.columnWidth !== 'auto') return { why: 'it lays out in columns' };
  if (s.writingMode !== 'horizontal-tb') return { why: `its boxes stand along \`writing-mode: ${s.writingMode}\`` };
  if (kids.some(([, k]) => k.float !== 'none')) return { why: 'a part floats' };
  if (held.some((c) => c.nodeType === 3 && c.textContent.trim()) || kids.some(([, k]) => !/^(block|flex|grid|table|list-item|flow-root)$/.test(k.display))) return { why: 'it lays out inline content' };
  if (kids.some(([, k]) => k.visibility === 'hidden' || +k.opacity === 0)) return { why: 'a part not drawn takes room' };
  if (kids.some(([, k]) => k.position === 'sticky' || (k.position === 'relative' && ['top', 'left'].some((p) => f(k[p]))) || ['transform', 'translate', 'rotate', 'offsetPath'].some((p) => k[p] && k[p] !== 'none') || (k.scale && k.scale !== 'none' && k.scale.split(' ').some((v) => +v !== 1)))) return { why: 'a part is moved from its place' };
  if (kids.length < 2) return { why: 'one part, so no distance between two' };
  const box = n.getBoundingClientRect(), rs = kids.map(([c]) => c.getBoundingClientRect()), rtl = s.direction === 'rtl';
  const edge = rtl ? box.right - f(s.borderRightWidth) - f(s.paddingRight) : box.left + f(s.borderLeftWidth) + f(s.paddingLeft);
  if (rs.some((r) => at((rtl ? r.right : r.left) - edge))) return { why: 'a part stands off its start edge' };
  const first = at(rs[0].top - box.top - f(s.borderTopWidth) - f(s.paddingTop));
  if (first) return { why: `its first part stands ${first}px from its top` };
  const gaps = rs.slice(1).map((r, i) => at(r.top - rs[i].bottom));
  return new Set(gaps).size === 1 ? { gap: gaps[0] } : { why: `its parts stand ${gaps.join('px, ')}px apart` };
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
   is laid out itself. A part in its frame's box for what scrolls (scrollBoxOf, marked data-contract-scroll by the walk):
   that box is its `up` where it is one, else the frame, which is its `frame` either way, the one Figma measures its
   place from. A placed component in the cell its row's markup writes round it (to-code cellOf, `[data-part-cell]`) is laid out by
   that cell the same way, and is not turned. `style` is getComputedStyle. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function turnOf(n, style) {
  const w = n.parentElement && n.parentElement.hasAttribute && (n.parentElement.hasAttribute('data-turn') || n.parentElement.hasAttribute('data-part-cell')) ? n.parentElement : null;
  const boxed = !!w && style(w).display !== 'contents', turned = boxed && w.hasAttribute('data-turn');
  // (up past a row group written round its rows too, which may stand in the box for what scrolls: marked alike)
  const marked = (x) => !!(x && x.hasAttribute && x.hasAttribute('data-contract-scroll'));
  let up = w ? w.parentElement : n.parentElement, frame = up; while (marked(up) && style(up).display === 'contents') up = up.parentElement; while (marked(frame)) frame = frame.parentElement;
  return { wrap: w, up, frame, flow: boxed ? w : n, turned };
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
   page (passed as source); tested by test-from-code-layers.mjs. */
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
   level 0 says nothing, and a negative one stands only where every box has one. None laid out, nothing said. `chain`, where
   `paint` ({ chainOf, over }: shared/paint-order.mjs stackingChain and paintsOver) is given: what stacks its topmost box from
   the page's root down, a wrapper that is no part included. rules.mjs siblingOrder orders by it. Runs in the page (passed as source); tested by
   test-from-code.mjs. */
export function stackOf(n, style, liftsAlone, boxes, paint = null) {
  // (a part turned in a wrapper that is a box, as turnOf reads it: the wrapper is what its parent lays out and stacks)
  const w = n.parentElement && n.parentElement.hasAttribute && (n.parentElement.hasAttribute('data-turn') || n.parentElement.hasAttribute('data-part-cell')) ? n.parentElement : null;
  const marked = (x) => !!(x && x.hasAttribute && x.hasAttribute('data-contract-scroll')), turned = !!w && style(w).display !== 'contents';
  let up = w ? w.parentElement : n.parentElement; while (marked(up) && style(up).display === 'contents') up = up.parentElement;
  const els = turned ? [w] : boxes(n, style), bs = els.map((x) => style(x));
  if (!bs.length) return {};
  const laid = !!up && /flex|grid/.test(style(up).display);
  const outOf = (b) => b.position === 'absolute' || b.position === 'fixed';
  const zs = bs.map((b) => (b.zIndex && b.zIndex !== 'auto' && (outOf(b) || (!!b.position && b.position !== 'static') || laid) ? +b.zIndex : NaN));
  const said = zs.filter(Number.isFinite), every = said.length === zs.length, z = every ? Math.max(...said) : Math.max(0, ...said);
  // (a box at a negative z paints under level 0, so it lifts the part only where every box is under it)
  const out = bs.every(outOf), lifted = !out && bs.some((b, i) => (every || !(zs[i] < 0)) && (outOf(b) || liftsAlone((p) => b[p.replace(/-([a-z])/g, (_, x) => x.toUpperCase())])));
  const chain = paint && els.map((x) => paint.chainOf(x, null, liftsAlone, style)).reduce((a, b) => (paint.over(b, a) === true ? b : a));
  return { ...(out && { out: true }), ...(lifted && { lifted: true }), ...(said.length && (every || z > 0) && { z }), ...(chain && { chain }) };
}

/* An element's own words as it draws them, from its text nodes (an element child's words are that child's, but for the
   span of words its state shows, data-words) and its
   computed style `s`: collapsed, a run of white space is one space (a newline in the source is a space on screen) and a
   node of white space alone between words is one space; preserved (pre, pre-wrap, break-spaces), the text as written, newlines and runs of
   spaces kept, as Figma keeps a text's; preserve-breaks keeps its newlines alone. The ends are trimmed either way (a template's line breaks around a label are not its words).
   white-space-collapse where computed, else white-space (an older browser). Runs in the page (passed as source);
   tested by test-from-code.mjs. */
export function wordsAsDrawn(n, s, nodes = wordNodes) {
  // (the words a text reads back as where they are not the ones drawn: markStandIns)
  const said = (e) => { const x = e && e.getAttribute && e.getAttribute('data-stand-in'); return (x && JSON.parse(x).words) || {}; };
  const wordsIn = (x) => { const p = x.parentElement, w = said(p); return 'all' in w ? (x === p.firstChild ? w.all : '') : w[p ? [...p.childNodes].indexOf(x) : -1] ?? x.textContent; };
  // (words drawn one block per paragraph, to-markup's data-paragraph: each block's words as it draws them, a newline
  // between, as Figma holds a text's paragraphs)
  const blocks = nodes(n, true).filter((x) => x.nodeType === 1 && x.hasAttribute && x.hasAttribute('data-paragraph'));
  if (blocks.length) return blocks.map((b) => wordsAsDrawn(b, getComputedStyle(b), nodes)).join('\n');
  const own = said(n), texts = 'all' in own ? [own.all] : nodes(n).filter((x) => x.nodeType === 3).map(wordsIn);
  const collapse = s.whiteSpaceCollapse || ({ pre: 'preserve', 'pre-wrap': 'preserve', 'break-spaces': 'break-spaces', 'pre-line': 'preserve-breaks' })[s.whiteSpace] || 'collapse';
  const kept = collapse === 'preserve' || collapse === 'break-spaces';
  // (the nodes joined first, as the browser collapses across them: a node of white space alone between words is a space)
  const x = texts.join('').replace(/\r\n?/g, '\n');
  return (kept ? x : collapse === 'preserve-breaks' ? x.replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n') : x.replace(/[ \n\t]+/g, ' ')).replace(/^[ \n\t]+|[ \n\t]+$/g, '');
}

/* What a self render's texts read back as, marked on the tree drawn (`drawn`, laid out in the default's own words) from
   the same markup built with each default's stand-in (`other`, never laid out): on each element whose words or
   attributes differ, data-stand-in, JSON of `words` (`all` of an element with no element in it, else by child node) and
   `attrs` by name. An attribute only the stand-in's build writes (a text prop bound to no layer, or one a placed
   component is given: to-markup writes it only where it is not the default) is one too, where its value is a stand-in
   given (`given`), whole. In the markup, not beside it, so the read cache's page state holds it. An id made for each drawing
   (to-markup's uid) is no word. Two trees not built alike throw. Runs in the page (passed as source); tested by
   test-from-code.mjs. */
export function markStandIns(drawn, other, given = []) {
  const unlike = (a) => { throw new Error(`the markup is built otherwise with its texts' stand-in words, at <${(a.tagName || 'text').toLowerCase()}>: what each text is bound to cannot be read`); };
  const uid = (v) => /^ds-id-\d+$/.test(v);
  const walk = (a, b) => {
    if (a.tagName !== b.tagName) unlike(a);
    const words = {}, attrs = {};
    for (const { name, value } of b.attributes) if (!a.hasAttribute(name)) { if (!given.includes(value)) unlike(a); attrs[name] = value; }
    for (const { name, value } of a.attributes) {
      const v = b.getAttribute(name); if (v == null) unlike(a);
      if (v !== value && !(uid(v) && uid(value))) attrs[name] = v;
    }
    if (!a.children.length && !b.children.length) { if (a.textContent !== b.textContent) words.all = b.textContent; } else {
      const as = [...a.childNodes], bs = [...b.childNodes]; if (as.length !== bs.length) unlike(a);
      as.forEach((x, i) => { if (x.nodeType !== bs[i].nodeType) unlike(a); if (x.nodeType === 1) walk(x, bs[i]); else if (x.textContent !== bs[i].textContent) words[i] = bs[i].textContent; });
    }
    if (Object.keys(words).length || Object.keys(attrs).length) a.setAttribute('data-stand-in', JSON.stringify({ words, attrs }));
  };
  walk(drawn, other);
}
/* An element's attributes as they read back: each a text prop is carried in as its stand-in (markStandIns), the mark
   itself left out. Runs in the page (passed as source); tested by test-from-code-placed.mjs. */
export function standInAttrs(n) {
  const { 'data-stand-in': said, ...attrs } = Object.fromEntries([...n.attributes].map((a) => [a.name, a.value]));
  return said ? { ...attrs, ...JSON.parse(said).attrs } : attrs;
}

/* What a placed instance's boolean is read as from the layer it shows: on where a copy of the layer found in it is drawn
   (`found`, per copy [drawn, unseen only as a box around it is not drawn]); unknown (null) where every copy is unseen
   only so, or where none is found and a layer around it in its main is gone too (`aroundGone`, as its own reading finds it: this component took
   that layer away whole, as a design hides a checkbox's box and value, and the markup leaves it out, dom.js dressed), so
   it says nothing of the boolean; false where a copy is found and hidden; 'gone' where none is, which a layer left out of
   the page and one replaced by the content passed in its place both are (slotState). Runs in the page (passed as source); tested by test-from-code-props.mjs. */
export function shownState(found, aroundGone) {
  if (found.some(([drawn]) => drawn)) return true;
  if (!found.length) return aroundGone ? null : 'gone';
  return found.every(([, boxed]) => boxed) ? null : false;
}

/* Whether a layer around a placed instance's boolean's layer is gone (shownState's `aroundGone`): only where this
   component's own reading says so, its mapping (`mapped`, id → selector) naming that layer inside the instance (`id`) and
   finding nothing there (`has`, whether a selector finds an element); one it does not name says nothing. `around`: the
   layers around it in its main, by their ids there. Runs in the page (passed as source); tested by test-from-code-props.mjs. */
export function aroundGone(around, id, mapped, has) {
  return around.some((rel) => { const q = mapped[`${id}/${rel}`]; return !!q && !has(q); });
}

/* Whether a layer a boolean shows is drawn: laid out, not hidden and painted, or at opacity 0 where the design draws
   that layer at 0 too (`atZero`: a tooltip until hovered, as Figma's boolean shows a layer by its visibility alone);
   one code draws at 0 for good, where the design paints it, is not drawn. `rects` its client rects' count, `cs` its
   computed style. Tested by test-from-code-props.mjs. */
export function layerShown(rects, cs, atZero = false) { return rects > 0 && cs.visibility !== 'hidden' && (atZero || +cs.opacity > 0); }

/* Whether a contract draws its layer `id` at opacity 0 at some combination: in its anatomy, as a variant sets it or as a
   variant adds it (a tooltip drawn at 0 until hovered). Decided once per component, not per combination: a layer drawn
   at 0 at one combination is taken as shown at 0 at every one, so code drawing it at 0 where the design paints it at
   another combination still reads as shown (the placed instance's props are not matched against the variants here).
   Tested by test-from-code-props.mjs. */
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
   test-from-code-props.mjs. */
export function markFill(cs, clear) {
  const c = String(cs.backgroundColor || '');
  if (!c || clear(c)) return null;
  return [cs.maskImage, cs.webkitMaskImage].every((m) => !m || m === 'none') ? c : null;
}

/* A computed length as its px number, whole as computed; one that is no number (auto, normal, none) is 0: page-place's
   own, for a page function that can be handed it (from-code-figma's drawsPast). */
export { barePx } from '../shared/page-place.mjs';

/* Where a text's words sit in its box, measured, never read off the property css.mjs writes (align-content): the words'
   rect (a Range over them) against the box's content box, where the box has height to spare beyond them; centre where
   the room above and below is even, end where it is below the words' least, else the top, which reads nothing, as does
   a box with no room to spare. `n` the text's element, `s` its computed style. Run in the page. Tested by
   test-from-code-text.mjs. */
export function alignedOf(n, s) {
  const r = document.createRange(); r.selectNodeContents(n);
  const w = r.getBoundingClientRect(), b = n.getBoundingClientRect(), px = parseFloat; // (a drawn box's border and padding are computed in px)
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
   Tested by test-from-code-walk.mjs. */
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
   source, it uses nothing from here. Tested by test-from-code-walk.mjs (in Chrome). */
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
   its own text content. Tested by test-from-code-props.mjs. */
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
   itself included): only where the layer is found, since a selector that matches nothing says nothing. A mark names its
   glyph, left empty or with the project's own icon drawn in it (to-markup's data-own-icon). Runs in the page
   (passed as source). Tested by test-from-code-rules.mjs. */
export function glyphsDrawn(n, sels, iconRe, isRoot, ownLayer) {
  const ICON = 'svg, [data-icon]:empty, [data-icon]:has(> [data-own-icon])', all = [...n.querySelectorAll('*')];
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
  return partsReader(project, source === 'governed' ? 'governed' : second ? 'second' : 'self', (slug) => {
    const x = targetFor(slug);
    if (!x) return null;
    const view = x.view || storedView(project.paths.components, slug);
    if (!view) throw new Error(`no stored design at ${path.join(project.paths.components || '', slug, 'figma.json')}: take a snapshot`);
    return governedReading(x, view.bridge).elements();
  });
}
/* The design a mapping is read against, as its variants' names and its layers and props by their contract ids (derive's
   `bridge`): the stored figma.json's, null where the folder has none; one that cannot be read throws, never null. */
export function storedView(dir, folder) {
  const spec = req('../snapshot/store.cjs').readSpec(dir, folder, { compact: true });
  return spec && { variants: spec.variants, bridge: req('./derive.cjs').bridge(spec) };
}
/* The same of a contract alone, for a project that starts from a contract or from code and stores no design: every
   combination of its axes, less its invalid ones, each anatomy as layers.mjs expand resolves it and each layer named as
   the drawing names it (layerName), so its path is the one the store would spell (spec.cjs layerPaths). A boolean that
   only shows layers is no axis (booleanRoles), as in Figma: every tree has it on, and a part drawn only with one off
   takes its path there. Not to-figma's plan, which draws the same names: a reading would then be stale at every change to
   the drawing's code. Tested by test-from-code-layers.mjs, which holds the two to the same names. */
export function contractView(c, library = {}) {
  const x = openForeign(c, library), props = x.props || {}, roles = booleanRoles(x), D = variantDefaults(x);
  const figma = (k) => props[k].figma || k;
  const word = (k, v) => { const p = props[k], fv = p.figmaValues || []; return (p.type === 'boolean' ? fv.find((w) => String(w).toLowerCase() === String(v)) : fv[(p.values || []).indexOf(v)]) ?? figmaWord(v); };
  const values = (k) => (props[k].type === 'boolean' ? [false, true] : (props[k].values || []).filter((v) => !roles.gone(k).includes(v)));
  const axes = Object.keys(props).filter((k) => props[k].type === 'enum' || (props[k].type === 'boolean' && !roles.whole(k) && roles.styles(k)));
  const shows = Object.keys(props).filter((k) => props[k].type === 'boolean' && !roles.whole(k) && !axes.includes(k));
  const count = axes.reduce((n, k) => n * values(k).length, 1);
  if (count > 4096 && !x.drawn) throw new Error(`${x.component}: its axes (${axes.map(figma).join(', ')}) make ${count} combinations, past the 4096 a component is drawn at: store its design (take a snapshot) to read it`);
  const grid = drawnGrid(x, axes.map((k) => [k, values(k)]));
  const paths = {}, ids = {}, on = Object.fromEntries(shows.map((k) => [k, true]));
  const add = (map, k, v) => { (map[k] ||= new Set()).add(v); };
  for (const flags of [[on], shows.map((k) => ({ ...on, [k]: false }))]) {
    const seen = new Set(Object.keys(paths));
    for (const w of grid) for (const f of flags) {
      const a = expand(x, { ...D, ...w, ...f }), kids = {};
      for (const [id, e] of Object.entries(a)) if (id !== 'root') (kids[e.parent] ||= []).push(id);
      const node = (id) => ({ id, name: layerName(id, a[id], props, roles.off), children: (kids[id] || []).sort((m, n) => (a[m].order ?? 0) - (a[n].order ?? 0)).map(node) });
      req('../snapshot/spec.cjs').layerPaths({ children: node('root').children }, (n, at) => { if (!seen.has(n.id)) { add(paths, n.id, at); add(ids, at, n.id); } });
    }
  }
  return { variants: grid.map((w) => ({ name: axes.map((k) => `${figma(k)}=${word(k, w[k])}`).join(', ') || x.component })),
    bridge: { paths: sortedLists(paths), ids: sortedLists(ids), clashes: [],
      props: Object.fromEntries(Object.keys(props).map((k) => [k, { figma: figma(k), ...(axes.includes(k) && { values: Object.fromEntries(values(k).map((v) => [String(v), word(k, v)])) }) }])) } };
}
export function unreadParts(where, slug, e) {
  const k = `${where}\n${slug}`;
  if (!UNREAD_PARTS.has(k)) { UNREAD_PARTS.add(k); console.error(`${slug}: its parts are not read where it is placed (${where}): ${e.message}`); }
  return null;
}

/* Each layer's selector under `container`, by the writer's own id (`mapping`, the self site's, drawn here), never back through the stored paths: two parts may
   share one (a select's two value texts). None for a contract that cannot be drawn: every reading asks this of the whole
   library, and only those that place it need it. Nothing is dropped unsaid: the component read is drawn before this is
   asked of it, uncaught, and one it places that cannot be drawn is said by name and reason (sourceParts, the same drawing). */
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
   instance's markup says, which no pointer state changes; none stated, the markup's stand. Tested by test-from-code-rules.mjs. */
export function withStated(w, stated) {
  if (stated) Object.assign(w, Object.fromEntries(new URLSearchParams(stated)));
  return w;
}
/* The design name a sheet states for a layer at the pointer state the page is forced to (to-code pointerNamesOf: the
   part's own custom property, figmaNameProperty), from that property's computed value: one CSS string, its escapes
   undone (w3.org/TR/css-syntax-3/#consume-escaped-code-point), an empty one naming nothing (''); null where none is
   stated (the property unset, its computed value empty: the markup's data-figma-name says it). A value set that is no
   single string, which no sheet of the toolkit's writes, is refused, never read as the attribute. An unregistered custom property's computed value is its specified value, var() substituted
   (w3.org/TR/css-variables-1/#defining-variables). Runs in the page (passed as source); tested by test-from-code-rules.mjs. */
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
   its parent), as derive.cjs writes a centred part's: (x - end) / 2 is its centre's distance from the parent's. So
   its near edge is that measure's too, the one laid out at Figma's whole px (insetsIn), never another's beside it. A far edge
   already said stays. And on an axis code scales it with its parent (a share), its far edge as measured too, as derive.cjs
   writes a scaled part's where the parent states no number: x + w + end is the parent's size it is a share of. Its point
   and size are read off the page as drawn, so its far edge is that page's (edgesOf).
   Tested by test-from-code.mjs. */
export function centredEdges(at, constraints, inset) {
  const on = edgesOf(constraints, inset);
  const out = { ...at }, far = (c) => c === 'center' || c === 'scale';
  for (const [k, near, end] of [['horizontal', 'x', 'end'], ['vertical', 'y', 'bottom']]) {
    if (!far(constraints[k]) || out[end] != null || inset[end] == null) continue;
    out[end] = on[end];
    if (constraints[k] === 'center' && inset[near] != null) out[near] = inset[near];
  }
  return out;
}

/* A placed part's four edges, each axis whole from one layout (insetsIn): one code centres from the one at Figma's whole
   px (centredEdges), any other from the page as drawn, which its point and size are read off too. Tested by test-from-code.mjs. */
export function edgesOf(constraints, inset) {
  const of = (c) => c !== 'center' && inset.drawn || inset, across = of(constraints.horizontal), down = of(constraints.vertical);
  return { x: across.x, y: down.y, end: across.end, bottom: down.bottom };
}

/* A placed part's far edge (`side` end or bottom) as Figma measures it, from its parent's outer edge: the inset the sheet
   writes (`px`), which CSS measures from the parent's padding edge (CSS 2.2 §10.1, https://www.w3.org/TR/CSS22/visudet.html#containing-block-details),
   and the border the parent draws in its layout on that side (`border`, as read: its width, or its four `sides`). The
   inset alone where the parent draws none; null where either is no number, or the border no whole px, which Chrome
   snaps to the device's pixels as it lays it out (css-values-4, https://drafts.csswg.org/css-values-4/#snap-a-length-as-a-border-width):
   the caller then takes the edge as measured. Tested by test-from-code-rules.mjs. */
export function farEdge(px, border, side) {
  if (typeof px !== 'number') return null;
  if (!border || !border.inLayout) return px;
  const w = border.sides ? border.sides[side] : Array.isArray(border.width) ? border.width[{ top: 0, end: 1, bottom: 2, start: 3 }[side]] : border.width;
  return Number.isInteger(w) ? +(px + w).toPrecision(12) : null;
}

/* A border's widths as Figma's sides (top, end, bottom, start) from the four Chrome computes (`bw`: top, right, bottom,
   left): start and end by the box's direction, as css.mjs writes them (border-inline-start and -end, CSS Logical 1 §6.3,
   https://drafts.csswg.org/css-logical-1/#border-width): right to left, the start is the right, as paddingOf reads a
   padding. One width where all four are one, else each side's. Tested by test-from-code-props.mjs and test-from-code-rules.mjs. */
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

/* What proves each assist that reads a design prop off a code prop (report 1c0af3e0: the rule's mark alone excused a wrong
   reading): the kinds of fact, of codeProps' (`from`), any one of which bears out what that assist claims. A prop joined
   by the mapping is one the code declares, or one the page draws otherwise with; a boolean said by a text left empty is
   one the page draws otherwise with, whatever is declared; words that fill a part are drawn there. */
export const PROOFS = { 'joined-prop': ['code', 'moves'], 'empty-shows': ['moves'], 'design-prop-for-words': ['words'] };
/* The place a reading keeps that proof at (its `stated`), for the path an assist is marked at: its prop's; else null. */
export const proofAt = (at) => (/^props\.[^.]+/.exec(at) || [null])[0];
/* What is known of each code prop (its `code`) before the design's names are taken: { from: 'code' } where the host says
   the code declares it (`argTypes`, null where only the mapping lists the props: controlsApi); { from: 'moves', parts }
   the parts the page draws otherwise where it is off its default; { from: 'words', parts } those its words, or what fills
   its slot, are drawn in. A map by code prop. Tested by test-from-code-run.mjs. */
export function codeProps(reading, argTypes) {
  const out = new Map(), layers = [reading.anatomy || {}, ...(reading.variants || []).map((v) => v.add || {})].flatMap((o) => Object.entries(o)), ids = (l) => [...new Set(l)].sort(byCodePoint);
  for (const prop of new Set(Object.values(reading.props).map((p) => p.code).filter(Boolean))) {
    const mine = Object.entries(reading.props).filter(([, p]) => p.code === prop);
    const off = (v) => mine.some(([k, p]) => k in (v.when || {}) && String(v.when[k]) !== String(p.default));
    const moves = ids((reading.variants || []).filter(off).flatMap((v) => [...Object.keys(v.set || {}).map((k) => k.split('.')[0]), ...Object.keys(v.add || {}), ...(v.remove || [])]));
    const words = ids(layers.filter(([, e]) => e && mine.some(([k]) => e.content === `{${k}}`)).map(([id]) => id));
    out.set(prop, [...(argTypes && Object.hasOwn(argTypes, prop) ? [{ from: 'code', prop }] : []), ...(moves.length ? [{ from: 'moves', prop, parts: moves }] : []), ...(words.length ? [{ from: 'words', prop, parts: words }] : [])]);
  }
  return out;
}
/* The proof of each prop an assist of PROOFS is marked at (`assisted`, assistsOf's), by its place (proofAt): what
   codeProps knows of the code prop that prop ended on (`props`), none found said as [], so a reading that looked is told
   from one taken before any did. Tested by test-from-code-run.mjs. */
export const assistProofs = (assisted, props, known) => Object.fromEntries([...new Set(Object.keys(PROOFS).flatMap((rule) => (assisted[rule] || []).map(proofAt)).filter(Boolean))].sort(byCodePoint)
  .map((at) => [at, known.get((props[at.slice('props.'.length)] || {}).code) || []]));

const inPercent = (v) => typeof v === 'string' && new RegExp(`^${NUMBER}%$`).test(v);
/* The room a contract's root is drawn in, across: its own width, else what its canvas says of the room: a fill came to
   the whole of it, a root in per cent to that share of it (at the two decimals a reading keeps); null where none is said. */
export function roomGiven({ width, canvas } = {}) {
  if (typeof width === 'number') return width;
  const came = canvas && typeof canvas.width === 'number' ? canvas.width : null;
  if (came == null || width === 'fill') return came;
  return inPercent(width) && parseFloat(width) > 0 ? Math.round((came / parseFloat(width)) * 1e4) / 100 : null;
}
/* The fields a root read in the design's room (its width, or a fill's canvas) holds at that room's number: the design's,
   so assisted: the canvas's width an input echo (eval.mjs INPUTS, not scored), the root's width a guess. `e` a read element, `room` the width it was given (none: nothing), `own` whether the root's own sheet
   states its width (rootSaysWidth): then that width is the code's, whatever the room. A fill's canvas is the room
   itself, which no sheet states (css.mjs writes no width on a root that fills), so it stays the design's, and so does
   that of a root in per cent, its share of the room. */
export function roomTaken(e, room, own = false) {
  if (!room || e.parent != null) return [];
  return [!own && e.width === room && `anatomy.${e.id}.width`, e.canvas && (e.canvas.width === room || (e.canvas.width != null && inPercent(e.width))) && `anatomy.${e.id}.canvas.width`].filter(Boolean);
}
/* Whether a root's own declarations (`own`, SIZING_CSS as written) state its width as a length: a fixed root's
   inline-size, as css.mjs writes one; none, a percentage, a calc() with one or a keyword leaves it to the box it is
   placed in (rules.mjs sizeFromCss, read with no parent). A custom property is the root's own only where it resolves on
   the element (`resolved`, its computed value, varWidthOn) to a length that is no percentage: a token of 100% fills the
   room like none. A var() inside anything else (calc(var(--pct))) is resolved by no one here, so it is the room's.
   Tested by test-from-code.mjs. */
export function rootSaysWidth(own, resolved = null) {
  const { value: v, lossy } = sizeFromCss('width', own, {}, { root: true });
  if (v === 'fill' || v === 'hug') return false;
  // (asked before what is lossy: which side of var(--x, fallback) holds is what the page was asked)
  if (/var\(/.test(v)) return /^var\(/.test(v) && typeof resolved === 'string' && new RegExp(`^(${NUMBER}(px|rem|em)|0)$`).test(resolved.trim());
  // (a percentage, as written, is the room's; a share of the viewport is the page's width, not the code's)
  return !lossy && !/%/.test(v);
}
/* A width written as var(--name[, fallback]) resolved on the element `q` (the custom property's computed value, its own
   var()s substituted; else the fallback, itself resolved so where it is a var() again); null where the page says none.
   Runs in the page (call's source). */
export function varWidthOn([q, v]) {
  const n = document.querySelector(q), VAR = /^var\(\s*(--[\w-]+)\s*(?:,(.*))?\)$/;
  let said = String(v).trim(), m = VAR.exec(said);
  if (!n || !m) return null;
  for (; m; m = VAR.exec(said)) {
    const set = getComputedStyle(n).getPropertyValue(m[1]).trim();
    if (set) return set;
    said = (m[2] || '').trim();
  }
  return said || null;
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
export const setsColour = (v) => v != null && !HANDED_ON(v);
const HANDED_ON = cssWide(['currentcolor', 'none', 'transparent'], ['initial']);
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
   (ownBoxOf), `style` getComputedStyle. Runs in the page (passed as source); tested by test-from-code-text.mjs, in Chrome. */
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

/* What the project's code states at each field of a reading's parts that no design can be held against (feature-fields.mjs
   noFigmaField, and one a walk began to read later, `dated`): kept in `out`, `<part>.<field>` → [{ from, value, computed,
   selector }], so a row there names the declaration it came from (eval-compare.mjs statedSo) and never the field's name
   alone. `value` is the winning declaration's as written, `computed` the page's; `from` is `css`, `browser` where the rule is
   the browser's own, or `initial` where no rule writes one (CSS's own initial value). A field no CSS property carries has none.
   A value read once is asked for once. `at(id, property)` is the selector a part's property is written on. */
export async function fieldsStated(anatomy, out, { tab, call, styles, at, dated = new Set(), authoredValue, authoredRule }) {
  for (const [id, e] of Object.entries(anatomy)) for (const field of Object.keys(e)) {
    const property = (noFigmaField(field) || dated.has(field)) && propertyOf(field), key = `${id}.${field}`, read = JSON.stringify(e[field]);
    if (!property || (out.get(key) || new Map()).has(read)) continue;
    const sel = at(id, property), written = await authoredValue(tab, sel, property, styles), rule = written == null ? null : await authoredRule(tab, sel, property, styles);
    const computed = await call(tab, ([q, p]) => { const n = document.querySelector(q); return n ? getComputedStyle(n).getPropertyValue(p) : null; }, [sel, property]);
    // (no element there: nothing is stated)
    if (computed === null) continue;
    const said = written == null ? { from: 'initial', value: cssProperties.initial[property] ?? null } : { from: rule && rule.ua ? 'browser' : 'css', value: written, ...(rule && { selector: rule.selector }) };
    if (!out.has(key)) out.set(key, new Map());
    out.get(key).set(read, { ...said, computed });
  }
}
/* That evidence as the reading keeps it: each place's declarations, once each, in one order. */
export const statedOut = (out) => Object.fromEntries([...out].sort(([a], [b]) => byCodePoint(a, b)).map(([k, m]) => [k, [...new Set([...m.values()].map((x) => JSON.stringify(x)))].sort(byCodePoint).map((x) => JSON.parse(x))]));
