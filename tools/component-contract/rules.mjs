/*
 * The translation table between the contract and both sides, read in every direction (work in progress: phase 0
 * holds the sizing rows' reading of CSS; css.mjs still writes CSS, and is to read its rows from here).
 *
 * A row reads what CSS means, never what a render measured (CSSOM gives a width as used pixels, so hug and fill are
 * gone from a computed style): the authored declarations of the element and of its parent, as the cascade chose them.
 *
 *   sizeFromCss(axis, own, parent, at) → { value: 'hug' | 'fill' | <authored length> }, with `lossy` where
 *   the value alone says less than the CSS did: why, the CSS value quoted, for the caller to note
 *   axis    'width' | 'height'
 *   own     the element's declarations, { property: value } (inline-size or width, flex, align-self…)
 *   parent  its parent's, the same way ({} for the root)
 *   at      { root }: whether it is the component's outer box
 *
 * CSS's own rules, cited: a flex item grows along the main axis by flex-grow (css-flexbox-1 §7); across it, an item
 * whose cross size is auto is stretched where align-self (or the parent's align-items, through auto) is stretch or
 * normal (css-flexbox-1 §8.3); a block-level box's auto width fills its container, its auto height is its content's
 * (css2 §10.3.3, §10.6.3); an inline-level box (inline-flex) shrinks to fit.
 */
import { splitTop, parseGradient, COLOUR, WEIGHTS, faceWeight, weightName, radialOf, parseRadial } from '../parity/values.mjs';
export { radialOf };
import { stopPositions } from '../parity/schema.mjs';
import { GLYPH_WORDS, GLYPH_BOX, glyphOnly } from './layers.mjs';
import { CSS_WIDE, cssWide } from '../shared/web-names.mjs';
import capabilities from './capabilities.json' with { type: 'json' };

// a pin, and a size, no longer set: auto, a content keyword, or a CSS-wide keyword that comes to auto (inherit takes the
// parent's, so it is not one)
const TAKEN_BACK = cssWide(['auto'], ['inherit']);
const NO_SIZE = cssWide(['auto', 'fit-content', 'max-content', 'min-content'], ['inherit']);

/* Cleared: an instance that clears its component's colour style, stroke, fill or shadow (fillStyle, border, background, shadow) says
   `none` (derive's cleared), as does a layer inside an opened instance that draws no fill where its component's layer
   has one; one row for every side. Figma: the instance's style detached, its strokes or fills none (to-figma). CSS: a
   colour style writes nothing (the contract's background says the colour); a fill cleared is `background: none`, a
   shadow cleared `box-shadow: none` (Figma: its effects emptied); a
   stroke cleared is the channel its component draws one in set back (to-code's override of the component's root:
   unset, or its shadow without the ring); both read back from a placed component drawing none where its component's
   root has one (from-code readCleared). */
export const CLEARED = 'none';

/* A placed component's hook (code-standard rules 5 and 38): the custom property a component placing it sets on the instance's
   root, under its own conditions, for one property of one of its parts (`seg`, the part's hook name), and its own sheet
   reads there as `var(<hook>, <its own value>)`. Nothing selects across the instance's edge; the property inherits
   down to the part, and to another instance of that component further down, nested or slotted, a limit REFERENCE says (CSS Variables 1 §2, https://www.w3.org/TR/css-variables-1/#defining-variables). `__` between the
   three, which a token's name never holds, so a reader tells a hook from a token (HOOK). */
export const hookName = (prefix, folder, seg, prop) => `--${prefix || ''}${folder}__${seg}__${prop}`;
export const HOOK = /^--[\w-]+__[\w-]+__[a-z-]+$/;
/* A value as it draws with its hooks taken through: each `var(<hook>, <fallback>)` its hook's value where `valueOf(name)`
   gives one (null: not set, or `initial`, the guaranteed-invalid value, so the fallback draws; CSS Variables 1 §3), else
   its fallback; a hook set empty (`--h: ;`, valid and empty, https://www.w3.org/TR/css-variables-1/#guaranteed-invalid)
   leaves the property invalid at computed-value time, so it draws as `unset` (CSS Values 5,
   https://drafts.csswg.org/css-values-5/#invalid-substitution), said so. Token var()s are left as written. */
export function throughHooks(value, valueOf) {
  if (value == null || !String(value).includes('__')) return value;
  const whole = (v) => { const m = /^var\(\s*(--[\w-]+)\s*(?:,([\s\S]*))?\)$/.exec(String(v).trim()); return m && HOOK.test(m[1]) ? { name: m[1], fb: m[2] == null ? null : m[2].trim() } : null; };
  // (a hook's value, itself a middle component's `var(<forward>, <its own>)`, taken through the same way: null where it
  // comes to the guaranteed-invalid value, so the reader falls back)
  const hookValue = (name, depth = 0) => {
    const got = valueOf(name);
    if (got == null || depth > 8) return null;
    const v = String(got).trim(), w = whole(v);
    if (v === 'initial') return null;
    if (!w) return v;
    const inner = hookValue(w.name, depth + 1);
    return inner != null ? inner : w.fb;
  };
  const m = whole(value);
  if (!m) return value;
  const got = hookValue(m.name);
  if (got != null) return got === '' ? 'unset' : throughHooks(got, valueOf);
  // (a fallback of revert-layer: the layer says nothing of it, as no declaration: null)
  if (m.fb === 'revert-layer') return null;
  return m.fb != null ? throughHooks(m.fb, valueOf) : 'unset';
}
/* Where the value a part draws through its hook was written: `from` of the declaration that gave it (`valueOf(name)`
   gives { value, from } here), past each middle component's forward that only passes it on; null where the part draws
   its own (no hook set, or `initial`). So a reader tells a placing component's override, set through the hook, from the
   placed component's own look (from-code's writtenByHolder). Tested by test-to-code.mjs. */
export function hookFrom(value, valueOf) {
  const whole = (v) => { const m = /^var\(\s*(--[\w-]+)\s*(?:,([\s\S]*))?\)$/.exec(String(v).trim()); return m && HOOK.test(m[1]) ? { name: m[1], fb: m[2] == null ? null : m[2].trim() } : null; };
  const go = (name, depth = 0) => {
    const got = valueOf(name);
    if (!got || depth > 8) return null;
    const v = String(got.value).trim(), w = whole(v);
    if (v === 'initial') return null;
    if (!w) return got;
    return go(w.name, depth + 1) || (w.fb != null ? got : null);
  };
  const m = whole(value), r = m && go(m.name);
  return r ? r.from ?? null : null;
}

/* Whether two paints are one where one side says it cleared (CLEARED) and the other records none: both draw nothing, so
   only where an unrecorded paint means none, never where it means a component's own (each caller says where: from-code's
   compare for a part Figma clears that code leaves unpainted, roundTrip for a placed component of no known main). */
export const noPaintEither = (a, b) => (a === CLEARED && b == null) || (a == null && b === CLEARED);

/* A text's spacing between its paragraphs and list items (contract `paragraphSpacing`, `listSpacing`), and whether its
   words are one paragraph: words it states (no `{prop}` placeholder, whose sample is the prop's) with no line break.
   There the spacing draws nothing in Figma or any page: no CSS spaces the lines of one element, and markup that sets
   p + p needs a second paragraph. eval.mjs COMPLEMENT holds a reading's copy of it there; from-code takes it so. */
export const PARAGRAPH_SPACING = ['paragraphSpacing', 'listSpacing'];
/* Where a text's words start a new paragraph, as Figma breaks them (a line break inside one, Figma's U+2028, does not):
   the one splitter every renderer writes (to-markup), as a regular expression's source. */
export const PARAGRAPH_BREAK = /\r\n|\r|\n|\u2029/;
/* Whether a text part is drawn one block per paragraph (to-markup's data-paragraph, css.mjs's grid whose row gap is the
   spacing, from-code's read of it): where any form the contract draws it in (its own, a variant's addition, a variant's
   set) spaces its paragraphs, none cuts it to lines (an ellipsis and a line clamp need one run), and its words are not
   one paragraph of its own in every form (oneParagraph: nothing to space, eval's COMPLEMENT). */
export function splitsParagraphs(c, id) {
  const base = [(c.anatomy || {})[id], ...(c.variants || []).map((v) => (v.add || {})[id])].filter(Boolean);
  if (!base.length || base[0].kind !== 'text') return false;
  const forms = [...base];
  for (const v of c.variants || []) {
    const mine = Object.entries(v.set || {}).filter(([k]) => k.startsWith(`${id}.`) && !k.slice(id.length + 1).includes('.'));
    if (mine.length) for (const b of base) forms.push({ ...b, ...Object.fromEntries(mine.map(([k, x]) => [k.slice(id.length + 1), x])) });
  }
  const spaced = (v) => (typeof v === 'number' ? v > 0 : v != null);
  return forms.some((e) => spaced(e.paragraphSpacing)) && !forms.some((e) => e.maxLines || e.truncate) && !forms.every(oneParagraph);
}
export const oneParagraph = (e) => !!e && e.kind === 'text' && typeof e.content === 'string' && !/^\{.+\}$/.test(e.content) && !/[\n\u2028\u2029]/.test(e.content);

/* Unclipped: an instance, or a layer kept inside one, that does not clip where its component's root (or part) does says
   `overflow: visible` (derive's cleared; Figma's clipsContent overridden off). The contract says a clip as `hidden`
   and its absence as nothing, so only where a component's clip would otherwise reach it. Figma: clipsContent false
   (to-figma). CSS: `overflow: visible` over the component's `hidden` (css.mjs); read back from a placed component
   that computes `visible` where its component's root clips (from-code readCleared). */
export const UNCLIPPED = 'visible';

/* Unblended: an instance, or a layer kept inside one, that draws no blend mode where its component's root (or part)
   has one says `blend: normal` (derive's cleared; Figma's blendMode overridden back to pass-through or normal, which
   the walk records as nothing). The contract says a blend by its mode and its absence as nothing, so only where a
   component's blend would otherwise reach it. Figma: blendMode NORMAL (to-figma). CSS: `mix-blend-mode: normal` over
   the component's mode (css.mjs); read back from a placed component that computes `normal` where its component's root
   blends (from-code readCleared). */
export const UNBLENDED = 'normal';

/* A number a browser read, held to the two decimals from-code's px reads it to: within half the last digit, the same
   (Figma stores 4.8 as 4.800000190734863, a corner as 7.800317; both read back to two decimals). One cut-off for both
   sides of the round trip: from-code's token for a number the code wrote, to-figma's roundTrip over a browser's reading.
   It holds an authored length too, which Chrome serves at six significant digits (from-code lengthOf): off by at most
   five in the seventh digit, inside half a hundredth for any length below 1,000 px. */
export const sameAsRead = (a, b) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= 0.005 + 1e-9;
/* Two declarations of one property the same: the same value, as written. A variant's share that differs from the base's by
   the design's float noise alone (8.333331% and 8.333333%) is still written as the design states it, never dropped as
   near enough: what the code says is the design's own number (no-guess row 89). The reader's tolerance is sameAsRead's
   alone. Tested by test-rules.mjs. */
/* (and as read: a size whose hook to-code routes apart, `hook` (a placed turn's wrapper reading its part's, the part
   inside reading none), is another declaration than the same value read by its own part's hook, so each combination
   that routes it so says so) */
export const sameDecl = (a, b) => (!a || !b ? a === b : a.v === b.v && a.hook === b.hook);

/* A colour written as itself (no variable): css.mjs writes it so, and the editor's preview draws it so. */
/* A colour written as a literal, never a token's name: hex or a colour function (rgb, hsl, hwb, lab, lch, oklab, oklch,
   color(), color-mix()), in any case, as CSS reads function names. A bare word is always a token's name: a variable may be called white or tan, and a contract's literal is
   written as hex, so CSS's named colours are not read as literals (review round 3). */
export const rawColour = (f) => typeof f === 'string' && /^(#|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\()/i.test(f);

/* Alignment, one row per word: the contract's, Figma's (primaryAxisAlignItems, counterAxisAlignItems), CSS's
   (justify-content, align-items). Figma has no stretch alignment: the contract's stretch is drawn at MIN, said lossy.
   CSS's own words for the same thing (start, end, normal) read as the row they mean; `normal` is start along the
   main axis and stretch across it (css-align-3 §5.1, §6.1, for a flex container). */
export const ALIGN_ROWS = [
  ['start', 'MIN', 'flex-start', ['start', 'left']],
  ['center', 'CENTER', 'center', []],
  ['end', 'MAX', 'flex-end', ['end', 'right']],
  ['space-between', 'SPACE_BETWEEN', 'space-between', []],
  ['baseline', 'BASELINE', 'baseline', ['first baseline']],
  ['stretch', null, 'stretch', []],
];
export const ALIGN_LOSSY = { stretch: { toFigma: 'MIN', why: 'Figma has no stretch alignment; a child fills to stretch' } };
const byContract = Object.fromEntries(ALIGN_ROWS.map((r) => [r[0], r]));
const byFigma = Object.fromEntries(ALIGN_ROWS.filter((r) => r[1]).map((r) => [r[1], r[0]]));
const byCss = Object.fromEntries(ALIGN_ROWS.flatMap((r) => [[r[2], r[0]], ...r[3].map((w) => [w, r[0]])]));
// Figma's snapshot also says STRETCH where a layer stretched (an older reading): it reads as stretch
byFigma.STRETCH = 'stretch';

export const alignFromFigma = (v) => byFigma[v] || v;
// (a word no row holds: none, never MIN taken for it; no-guess row 91)
export const alignToFigma = (w) => (byContract[w] && byContract[w][1]) || (ALIGN_LOSSY[w] && ALIGN_LOSSY[w].toFigma) || undefined;
export const alignToCss = (w) => (byContract[w] ? byContract[w][2] : undefined);
// across, normal and stretch stretch the children with no size of their own: that is each child's fill, read with the
// child (sizeFromCss), so the container's own word is Figma's, start
export const alignFromCss = (v, main) => { const s = String(v ?? '').trim(); if (!s || s === 'normal' || (!main && s === 'stretch')) return 'start'; return byCss[s] || s; };
// the same tables as plain data, for code that runs in the page or in Figma's plugin, where no import reaches
export const ALIGN_DATA = { toFigma: Object.fromEntries(ALIGN_ROWS.map((r) => [r[0], alignToFigma(r[0])])), fromCss: byCss };

/* Sizing words: the contract's hug and fill are Figma's HUG and FILL (layoutSizingHorizontal/Vertical); anything else
   is a fixed size, a number or a token. */
/* How far a centred part's centre stands from its parent's, from its two edges, as they are: half the near edge less the
   far, at the two decimals a reading keeps. In an odd room a design's edges differ by one (a 24 box in 61: 19 and 18):
   that is half a pixel off the middle as stated, written so and read so on every side, never taken for the middle (no
   source says Figma rounds a centred place; no-guess row 89). One reading for the design, the drawing and the code. */
export const centreOffset = (near, far) => +((near - far) / 2).toFixed(2);
/* A centred part's near inset, as css.mjs writes it: its centre `c` off the parent's middle rounded to whole px, as Figma
   moves a CENTER-constrained layer when its frame takes another size (the frame's half rounded, half up, the layer's
   centre kept off it: figma-fact:centre-follows-rounded-middle); CSS round()'s default, nearest, takes a tie up, as
   Figma does (css-values-4 §10.3, https://drafts.csswg.org/css-values-4/#funcdef-round), and round() is Baseline widely
   available since 2026-11-17 (web-features round-mod-rem; browser-compat-data css.types.round), so no feature test
   (code-standard rule 68). `len` writes a length. In a parent drawing a border (`b0` near, `b1` far, whole px), whose
   padding box CSS measures from (CSS 2.2 §10.1), the outer box's half is the padding box's and half both borders, and
   the inset is less the near one: the same as without where both are one whole width, so written so only where they differ. */
export const centreInset = (c, len, b0 = 0, b1 = 0) => {
  if (b0 === b1) return c ? `calc(round(50%, 1px) ${c < 0 ? '-' : '+'} ${len(Math.abs(c))})` : 'round(50%, 1px)';
  const d = +(c - b0).toFixed(2), h = (b0 + b1) / 2;
  return d ? `calc(round(50% + ${len(h)}, 1px) ${d < 0 ? '-' : '+'} ${len(Math.abs(d))})` : `round(50% + ${len(h)}, 1px)`;
};
/* Whether a near inset is a centre's, with a translate of -50%: the middle (50%, or rounded to whole px as centreInset
   writes it, round(50%, 1px), or round(50% + h, 1px) in a parent of uneven borders) alone, or kept off it by one length,
   either side, as written or as Chrome serializes a calc() (its length first: calc(-1.5px + round(50%, 1px))). */
const HALF = String.raw`(?:50%|round\(\s*(?:nearest\s*,\s*)?50%(?:\s+\+\s+[^%,()]+)?\s*,\s*1px\s*\))`;
const CENTRED = new RegExp(String.raw`^(?:${HALF}|calc\(\s*${HALF}\s*[-+]\s*[^%]+\)|calc\(\s*[^%]+?\s+\+\s+${HALF}\s*\))$`);
export const centredInset = (v) => CENTRED.test(String(v ?? '').trim());
/* A centred part's shift back on the inline axis. Its inset is logical (inset-inline-start: the right edge right to left)
   and `translate` is physical (css-transforms-2, https://drafts.csswg.org/css-transforms-2/#individual-transforms: its x
   runs right whatever the direction), so a plain -50% pulls a part right to left the other way than its inset runs, its
   own width off. The shift is -50% times the inline axis's sign, 1 left to right and -1 right to left, which the
   component's sheet (to-code sheetOf, INLINE_SIGNS) sets on every element by its direction, `:dir()` (Selectors 4,
   https://drafts.csswg.org/selectors-4/#the-dir-pseudo; Baseline widely available since 2026-06-07, web-features
   `dir-pseudo`, so no feature test, code-standard rule 68), the same element whose own writing mode maps its insets
   (css-position-3 §3.1, https://drafts.csswg.org/css-position-3/#insets). Its limit: :dir() follows the document's
   directionality (the dir attribute), never the CSS property: "the CSS direction property does not affect whether it
   matches" (Selectors 4, as above), so a page turned right to left by `direction: rtl` alone still takes 1, as HTML
   asks it never to be ("Authors should not use direction in HTML documents", css-writing-modes-3 §2.1,
   https://drafts.csswg.org/css-writing-modes-3/#direction). The block axis has no direction to follow: its shift stays -50%. */
export const INLINE_SIGN = '--inline-sign';
export const INLINE_SIGNS = `:dir(ltr) { ${INLINE_SIGN}: 1; }\n  :dir(rtl) { ${INLINE_SIGN}: -1; }`;
export const CENTRE_SHIFT = `calc(-50% * var(${INLINE_SIGN}, 1))`;
const SIGNED = /^calc\(\s*-50%\s*\*\s*var\(\s*--inline-sign\s*(?:,\s*1\s*)?\)\s*\)$/;
/* Whether a translate's value on an axis is a centre's shift back: -50%, or on the inline axis (`inline`) CENTRE_SHIFT as
   written or as Chrome serializes it. */
export const centredShift = (v, inline) => { const s = String(v ?? '').trim(); return s === '-50%' || (!!inline && SIGNED.test(s)); };
// a value's words split at its top level, never inside a calc()'s or var()'s parentheses
export const topWords = (v) => { const out = []; let depth = 0, cur = ''; for (const ch of String(v ?? '').trim()) { if (ch === '(') depth++; if (ch === ')') depth--; if (/\s/.test(ch) && !depth) { if (cur) out.push(cur); cur = ''; } else cur += ch; } if (cur) out.push(cur); return out; };
export const SIZE_ROWS = [['hug', 'HUG'], ['fill', 'FILL']];
export const sizeFromFigma = (v) => (SIZE_ROWS.find((r) => r[1] === v) || [])[0];
export const sizeToFigma = (w) => (SIZE_ROWS.find((r) => r[0] === w) || [])[1];

/* A glyph said as its instance (code colours the instance, an svg in currentColor): the instance's one graphic, coloured,
   saying nothing but where it is, its colour and its opacity, inside an instance with no colour of its own (`lone`: it
   is the instance's only layer). to-code writes such a glyph's colour and opacity on the instance; to-figma's comparison
   folds it there, with the colour style it is painted with (a Figma name for that colour, which code does not say). */
// (layers.mjs holds them: glyphOnly, the box of a glyph scaled with its icon said beside its colour)
export { GLYPH_WORDS, GLYPH_BOX, glyphOnly };
export const heldGlyph = (holder, glyph, lone) => !!lone && !!holder && !!glyph && glyph.kind === 'graphic' && glyph.background != null && holder.background == null && glyphOnly(glyph);
/* The same glyph painted with nothing (its fills emptied: a glyph kept hidden behind its swap's other layer), the one
   rule to-code and to-figma's comparison share: instance `hid` of anatomy `a`, of a component the library does not hold
   (`mains`, none given: none held) and placed inside no other instance, whose one layer is such a glyph, saying nothing
   but where it is, inside an instance with no colour of its own. Code colours that instance transparent, which a reading
   reads as no colour; the comparison drops the glyph, the instance saying none on either side. */
export const bareGlyph = (a, hid, mains = null) => {
  const holder = a[hid];
  if (!holder || holder.kind !== 'instance' || holder.background != null || (mains && mains(holder.component, holder.key))) return false;
  for (let p = holder.parent; p; p = (a[p] || {}).parent) if ((a[p] || {}).kind === 'instance') return false;
  const inside = Object.keys(a).filter((k) => k.startsWith(`${hid}/`)), glyph = inside.length === 1 && a[inside[0]].parent === hid ? a[inside[0]] : null;
  return !!glyph && glyph.background == null && glyph.fillStyle == null && glyphOnly(glyph);
};
/* Its opacity on the instance: one layer in a group shows at the group's opacity times its own, so the instance's times
   the glyph's, to the three places a reading keeps (from-code: 0.38 by 0.38 is 0.144); the glyph's own where the
   instance has none; undefined where the glyph has none. */
export const heldOpacity = (holder, glyph) => (typeof (glyph || {}).opacity !== 'number' ? undefined : typeof (holder || {}).opacity === 'number' ? +(holder.opacity * glyph.opacity).toFixed(3) : glyph.opacity);

/* Auto layout from an element's authored declarations: flex is Figma's auto layout (figma-handoff), its direction,
   gap, padding, alignment and wrap read as they were written (a token's var() kept, for the caller to name).
   CSS has no gap below 0 (a negative gap is invalid, dropped): its synonym is a negative start margin on every child
   after the first (`pullProp`; to-code has every child say it on its own rule, 0 for the first in the flow and a placed part), which `next`, the second child's declarations, gives back as the gap.
   Null where the box does not lay out its children. */
/* Whether a gap is below 0, which no CSS gap says: a number below 0, or a token whose value the project's token build
   gives below 0 in some mode (`names`, the settings' `belowZero`: projects.cjs), or one whose name leads with a number
   below 0 (-4px (…)). A token's name alone is never its value: one called space/negative-100 is read by its value. */
export const belowZero = (g, names = []) => (typeof g === 'number' ? g < 0 : typeof g === 'string' && ((names || []).includes(g) || parseFloat(g) < 0));
export const pullProp = (column) => (column ? 'margin-block-start' : 'margin-inline-start');
export function layoutFromCss(own, next = null) {
  if (!/flex/.test(word(own.display))) return null;
  const column = /column/.test(word(own['flex-direction']));
  const l = { direction: column ? 'column' : 'row' };
  // (the same axis, its start and end swapped, css-flexbox-1 §5.1: Figma has no reversed direction)
  if (/-reverse$/.test(word(own['flex-direction']))) l.lossy = `flex-direction \`${word(own['flex-direction'])}\`: Figma has no reversed direction, read as ${l.direction}`;
  const both = word(own.gap).match(/(?:[^\s(]+|\([^)]*\))+/g) || [];
  // gap is row-gap then column-gap: along a row the gap between children is the column gap
  const gap = own[column ? 'row-gap' : 'column-gap'] ?? (both.length ? both[column ? 0 : both.length - 1] : null);
  if (gap != null && word(gap) !== 'normal') l.gap = word(gap);
  const pull = next && word(next[pullProp(column)] ?? next[column ? 'margin-top' : 'margin-left']);
  // (a length below 0, or a token or calc(), whose sign is its value's: the caller, which can resolve it, confirms it)
  if (pull && (/^-/.test(pull) || /^(var|calc)\(/.test(pull)) && (l.gap == null || /^0(px|rem)?$/.test(l.gap))) { l.gap = pull; l.pulled = true; }
  const pad = sides(own);
  if (pad) l.padding = pad;
  l.align = alignFromCss(own['justify-content'], true);
  l.crossAlign = alignFromCss(own['align-items'], false);
  if (/^wrap/.test(word(own['flex-wrap']))) {
    l.wrap = true;
    const cross = own[column ? 'column-gap' : 'row-gap'] ?? (both.length ? both[column ? both.length - 1 : 0] : null);
    if (cross != null && word(cross) !== 'normal') l.crossGap = word(cross);
  }
  return l;
}

/* A grid's track list as the sheet writes it (grid-template-columns or -rows), as Figma's track sizes
   (developers.figma.com/docs/plugins/api/GridTrackSize), only as css.mjs writes each, by what Figma's page and the probe
   say it is: a length FIXED at its px, minmax(0, <n>fr) FLEX at its factor (a share with no content minimum,
   figma-fact:grid-flex-track-grows-with-content), fit-content(100%) HUG; repeat(<n>, …) expanded (css-grid-1 §7.2.3).
   Null where any track is none of these (a bare <n>fr, which keeps a content minimum, minmax(auto, <n>fr), §7.2.4;
   auto, min-content, max-content or another minmax(), which size otherwise than any of Figma's three; a token, whose
   length no sheet text holds; a named line; auto-fill), or the list
   is none: never matched to the nearest. A rem is read at the page's root size, `remPx`, and not read without one; a
   length below 0 is no track size (css-grid-1 §7.2.1). */
export function tracksFromCss(v, remPx = null) {
  const split = (x) => word(x).match(/(?:[^\s(]+|\([^)]*(?:\([^)]*\)[^)]*)*\))+/g) || [];
  const out = [];
  for (const t of split(v)) {
    const rep = /^repeat\(\s*(\d+)\s*,\s*([\s\S]+)\)$/.exec(t);
    const one = rep ? Array.from({ length: +rep[1] }, () => split(rep[2])).flat() : [t];
    for (const x of one) {
      // (numbers in any form CSS writes them, an exponent too: NUMBER; a length by lengthPx, a rem at the page's root size
      // `remPx`, none read without it)
      const fr = new RegExp(`^minmax\\(\\s*0\\s*,\\s*(${NUMBER})fr\\s*\\)$`).exec(x), px = lengthPx(x, remPx);
      if (fr && +fr[1] >= 0) out.push({ type: 'FLEX', value: +fr[1] });
      else if (/^fit-content\(100%\)$/.test(x)) out.push({ type: 'HUG' });
      else if (typeof px === 'number' && px >= 0) out.push({ type: 'FIXED', value: +px.toFixed(6) });
      else if (x === '0') out.push({ type: 'FIXED', value: 0 });
      else return null;
    }
  }
  return out.length ? out : null;
}

/* A box the browser lays out as a grid, read as Figma's grid layout only where its code states a grid: the sheet declares
   its tracks (grid-template-columns, -rows or -areas, as written: `written` { columns, rows, areas }, null where unset;
   named areas declare tracks too, css-grid-1 §7.3), or a child carries its lines (`lined`: grid-row or grid-column
   written, from-code cellOf), as css.mjs writes every layer of a grid. A grid with neither (a box centring what it holds
   with place-items) is no Figma grid and reads as it did before: its padding alone, the grid dropped (`grid` false).
   Each list read by tracksFromCss (`remPx`: the page's root size): its sizes and their count; a list unwritten, or one
   it cannot read, gives neither (the browser's resolved count holds implicit tracks too, css-grid-1 §7.2.6: no count the
   sheet states), said in `notes`. */
export function gridFromSheet(layout, written, { lined = false, remPx = null } = {}) {
  const declared = (v) => v != null && word(v) !== '' && word(v) !== 'none';
  if (!declared(written.columns) && !declared(written.rows) && !declared(written.areas) && !lined) {
    const { direction, grid, ...rest } = layout;
    return { layout: Object.keys(rest).length ? rest : undefined, grid: false, notes: [] };
  }
  const g = { ...layout.grid }, notes = [];
  for (const [k, count, p] of [['columnSizes', 'columns', 'grid-template-columns'], ['rowSizes', 'rows', 'grid-template-rows']]) {
    const v = written[count], xs = declared(v) ? tracksFromCss(v, remPx) : null;
    delete g[k]; delete g[count];
    if (xs) { g[k] = xs; g[count] = xs.length; }
    else notes.push(declared(v) ? `its ${p} (${word(v).slice(0, 60)}) is no list of Figma's track sizes: its tracks are not read` : `its ${p} is not written: its tracks are not read`);
  }
  return { layout: { ...layout, grid: g }, grid: true, notes };
}

// the padding shorthand's one to four values, then its longhands over them, as top, end, bottom, start
function sides(own) {
  const out = {};
  const v = word(own.padding).match(/(?:[^\s(]+|\([^)]*\))+/g);
  if (v) { const [t, e = t, b = t, s = e] = v; Object.assign(out, { top: t, end: e, bottom: b, start: s }); }
  for (const [prop, [a, z]] of [['padding-block', ['top', 'bottom']], ['padding-inline', ['start', 'end']]]) {
    const w = own[prop] != null ? word(own[prop]).match(/(?:[^\s(]+|\([^)]*\))+/g) : null;
    if (w) Object.assign(out, { [a]: w[0], [z]: w[1] ?? w[0] });
  }
  for (const [k, ps] of [['top', ['padding-top', 'padding-block-start']], ['end', ['padding-right', 'padding-inline-end']], ['bottom', ['padding-bottom', 'padding-block-end']], ['start', ['padding-left', 'padding-inline-start']]]) for (const p of ps) if (own[p] != null) out[k] = word(own[p]);
  return Object.keys(out).length ? Object.fromEntries(['top', 'end', 'bottom', 'start'].filter((k) => k in out).map((k) => [k, out[k]])) : null;
}

/* Text that resizes: Figma's textAutoResize has no CSS property; it is the text's own sizes, said once. A text whose
   width hugs grows both ways (WIDTH_AND_HEIGHT), one whose height hugs wraps at its width (HEIGHT), one fixed both ways
   is NONE. Truncation is its own field (`truncate`, `maxLines`), as the snapshot keeps it. Held on every stored text
   (1,521 of 1,521, four projects, 2026-11-13). */
/* A text style from the declarations that say it: each of its fields as `fieldsOf(name)` writes them (to-code's
   tokenNames.textStyle), every one the element declares matching, so the style is named by what the code wrote, never
   by a measured size two styles share. Null where none matches (the caller falls back to the values). */
export function styleFromCss(own, styles, fieldsOf) {
  const hits = namedStyles(own, styles, fieldsOf);
  return hits.length === 1 ? hits[0] : null;
}
/* Every style whose declarations the element's are (styleFromCss's test): two names the build spells as one property
   (`🌮 Body/M` beside `Body/M`) both, for the values the page draws to tell apart. None where it declares no size. */
export function namedStyles(own, styles, fieldsOf) {
  const said = ['font-family', 'font-weight', 'font-size', 'line-height', 'letter-spacing'].filter((p) => own[p] != null);
  if (!said.includes('font-size')) return [];
  // (as a built sheet may write it: no space after a comma)
  const same = (a, b) => word(a).replace(/\s*,\s*/g, ',') === word(b).replace(/\s*,\s*/g, ',');
  return styles.filter((name) => { const f = Object.fromEntries(fieldsOf(name)); return said.every((p) => same(own[p], f[p])); });
}

/* Truncation, as css.mjs writes it the other way: one line cut with an ellipsis (nowrap, overflow hidden,
   text-overflow ellipsis), or a clamp to N lines (-webkit-line-clamp, or line-clamp). Null where the text is not cut. */
// (the inline overflow alone clips an ellipsis too: overflow-x, or overflow-inline, beside the shorthand)
export const LINES_CSS = ['white-space', 'text-overflow', 'overflow', 'overflow-x', 'overflow-inline', '-webkit-line-clamp', 'line-clamp'];
export function linesFromCss(own, words = '') {
  const n = parseInt(word(own['-webkit-line-clamp'] ?? own['line-clamp']), 10);
  if (n > 0) return { maxLines: n, truncate: true };
  // (an ellipsis cuts only where the overflow is hidden; under pre only words of one line, as pre cuts each line and
  // shows them all: `words`, the text's)
  const hidden = ['overflow', 'overflow-x', 'overflow-inline'].some((k) => /hidden|clip/.test(word(own[k])));
  // (an ellipsis over a box that wraps, its overflow hidden: cut at its box, by no count of lines)
  if (word(own['text-overflow']) === 'ellipsis' && hidden && !/nowrap|^pre$/.test(word(own['white-space']))) return { truncate: true };
  if (word(own['text-overflow']) === 'ellipsis' && (/nowrap/.test(word(own['white-space'])) || (/^pre$/.test(word(own['white-space'])) && !/\n/.test(typeof words === 'string' ? words : ''))) && ['overflow', 'overflow-x', 'overflow-inline'].some((k) => /hidden|clip/.test(word(own[k])))) return { maxLines: 1, truncate: true };
  return null;
}

/* A text no style names, said by its values in the one form both sides write and read: the snapshot's own word for
   one, `literal`, then `size/lineHeight weight`, in px, a line height of 0 the font's own (Figma's Auto, CSS's
   normal), the weight by its DTCG name (parity/values.mjs WEIGHTS), then ` italic` where it slants, then its family
   (`literal 14/20 semibold italic Brand Sans Pro`). The word leads because a style's name may be all the rest
   (`14/20 Regular`): without it that style was taken for values and lost its var(). From Figma, the
   snapshot's own fields (0.82.0 on: fontSize, fontFamily, fontStyle; lineHeight as `16`, `150%` or `auto`); null where
   it holds no size, face or line height, or a weight the table has no name for. A weight code computes that the table has no name
   for is said as its number, which no form parses: the text is then a value no writer can write, said unread. */
export const typeValue = (t) => `literal ${t.size}/${t.lineHeight} ${t.weight}${t.italic ? ' italic' : ''}${t.family ? ` ${t.family}` : ''}`;
export function typeOfValue(v) {
  const m = /^literal (\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?) ([a-z]+)( italic)?(?: (.+))?$/.exec(word(v));
  return m && Object.hasOwn(WEIGHTS, m[3]) ? { size: +m[1], lineHeight: +m[2], weight: m[3], cssWeight: WEIGHTS[m[3]], italic: !!m[4], family: m[5] } : null;
}
// (a value in the form's shape, parsed or not: never a style's name, so never written as one)
export const looksLikeValue = (v) => /^literal \d+(?:\.\d+)?\/\d/.test(word(v));
export { faceWeight };
export function typeFromFigma(n) {
  const size = n.fontSize;
  const { weight: w, slant } = faceWeight(n.fontStyle);
  if (typeof size !== 'number' || w === undefined || !n.fontFamily) return null;
  const lh = word(n.lineHeight);
  // (none recorded is several in one text, which no value says: only a recorded auto is Auto)
  if (!lh) return null;
  const lineHeight = lh === 'auto' ? 0 : lh.endsWith('%') ? +((size * parseFloat(lh)) / 100).toFixed(2) : +lh;
  return Number.isFinite(lineHeight) ? typeValue({ size, lineHeight, weight: weightName(w), italic: slant, family: FAMILY_KEYWORD.test(n.fontFamily) ? JSON.stringify(n.fontFamily) : n.fontFamily }) : null;
}
/* A family as CSS writes it: a keyword bare (CSS Fonts 4 §2.1.2's generic families, and the two system names browsers
   take as keywords), as quoted it names a font of that name; any other quoted. Back, the first family a computed or
   written font-family names, unquoted and unescaped, whatever a quoted one holds. */
const FAMILY_KEYWORD = /^(serif|sans-serif|monospace|cursive|fantasy|math|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|-apple-system|blinkmacsystemfont)$/i;
// (a font called as a keyword keeps its quotes where the value read has them: Chrome quotes back only the seven serif,
// sans-serif, monospace, cursive, fantasy, math and system-ui, so a quoted "ui-rounded" or "-apple-system" reads bare
// and is written as that keyword; generic(…) is no keyword here, as Chrome refuses the declaration)
export const familyToCss = (f) => (FAMILY_KEYWORD.test(f) || (/^".*"$/.test(f) && FAMILY_KEYWORD.test(f.slice(1, -1))) ? f : JSON.stringify(f));
export function firstFamily(v) {
  const s = word(v), m = /^"((?:\\.|[^"\\])*)"|^'((?:\\.|[^'\\])*)'|^((?:\\.|[^,\\])*)/.exec(s);
  const f = (m[1] ?? m[2] ?? m[3].trim()).replace(/\\(?:([0-9a-f]{1,6}) ?|(.))/gi, (_, hex, ch) => (hex ? String.fromCodePoint(parseInt(hex, 16) || 0xfffd) : ch));
  // (Chrome computes BlinkMacSystemFont as a quoted "system-ui", which is that keyword all the same)
  return (m[1] ?? m[2]) !== undefined && FAMILY_KEYWORD.test(f) && !/^system-ui$/i.test(f) ? JSON.stringify(f) : f;
}

/* Letter spacing where no style gives it: px as a number, a share of the font size as `N%` (the snapshot's own), which
   CSS writes as em (CSS has no % for it in every browser). Read, it is the px computed, whatever unit wrote it: a
   text read always has a size, and a share of a known size is its px (spacingFromFigma). */
export const spacingToCss = (v) => (typeof v === 'string' && v.endsWith('%') ? `${+(parseFloat(v) / 100).toFixed(4)}em` : undefined);
export function spacingFromCss(computed) {
  const px = +(parseFloat(computed) || 0).toFixed(2);
  return px || undefined;
}
// (a share of a size the contract knows is that many px, as code computes it whatever unit wrote it; only where the
// size is unknown does the share stay one)
export const spacingFromFigma = (v, size) => (v == null || v === '' ? undefined : String(v).endsWith('%') ? (!parseFloat(v) ? undefined : typeof size === 'number' ? +((size * parseFloat(v)) / 100).toFixed(2) || undefined : String(v)) : +v || undefined);

/* Case and decoration where no style gives them, Figma's word (lower case, as the contract keeps it) to CSS's property
   and value and back. */
export const CASE_ROWS = [['upper', 'text-transform', 'uppercase'], ['lower', 'text-transform', 'lowercase'], ['title', 'text-transform', 'capitalize'], ['small_caps', 'font-variant-caps', 'small-caps'], ['small_caps_forced', 'font-variant-caps', 'all-small-caps']];
export const DECORATION_ROWS = [['underline', 'text-decoration-line', 'underline'], ['strikethrough', 'text-decoration-line', 'line-through']];
export const textToCss = (rows, w) => { const r = rows.find((x) => x[0] === w); return r ? [r[1], r[2]] : null; };
// `own`: the element's computed values, { property: value }; the first row whose property holds its value
export const textFromCss = (rows, own) => (rows.find((r) => word(own[r[1]]).split(/\s+/).includes(r[2])) || [])[0];

// (`nowrap`: the text is written never to wrap and is not cut, as css.mjs says a WIDTH_AND_HEIGHT text whose width
// the design states all the same)
// (written on the text's own element: a loose text, words its parent holds with no element of their own, reads its
// parent's declarations, and a parent's nowrap says nothing of how this text resizes)
// (`pre` is that too, as css.mjs writes it for a text whose white space is kept and which grows both ways, at a hugging
// width or a set one; at a filled width (`fills`) its width is the room's, not its words')
export const writtenNowrap = (authored, loose = false, fills = false) => !loose && (/^\s*nowrap\s*$/.test(authored || '') || (!fills && /^\s*pre\s*$/.test(authored || '')));
// (`grows`: its minimum height is its words' own, as css.mjs writes a text that grows down at a height the design states)
// (fit-content alone, as css.mjs writes it: a max- or min-content minimum is said for other reasons)
export const growsDown = (minAuthored) => /^\s*fit-content\s*$/.test(minAuthored || '');
export function autoResizeOf(width, height, nowrap = false, grows = false) {
  if (width === 'hug' || nowrap) return 'width_and_height';
  if (height === 'hug' || grows) return 'height';
  return 'none';
}

/* Placement out of the flow, from an element's authored declarations: Figma's absolute position and its constraints
   (min, max, center, stretch), as css.mjs writes them the other way: an edge's inset pins it there, both edges stretch it
   between them, an inset of 50% shifted back by half its own size centres it. The offsets are read as written (a
   token's var() kept); the point it sits at is the caller's, as Figma records x and y whatever pins it.
   Figma's scale constraint has no CSS constraint; its synonym is a share of the parent: the offset and the size each a
   percentage of the parent's size (css.mjs writes it so where the parent's size is a number), and a percentage offset
   beside a percentage size reads back as scale.
   Null where it is in the flow. */
/* Corner smoothing (Figma's 0–1, iOS-like at 0.6) is written to CSS as nothing: the corner is the radius alone, its token.
   Figma's smoothed corner is an arc joined to its sides by Bézier curves (figma-fact:smoothing-not-superellipse), and
   measured against that outline (figma-fact:smoothing-drawn-closest-by-radius) a plain border-radius is the closest CSS
   draws it at every smoothing up to 0.6 and is off by at most 2.41 pixels per edge pixel at 1.0, the superellipse (corner-shape) never
   beating it except at smoothing near 1 where the box leaves room, which a stylesheet cannot know (the cap depends on
   the box, figma-fact:smoothing-capped-by-side). So smoothing is a design-only finish (capabilities.json corner-smoothing,
   figma-only): to-code writes none, from-code reads none back, and the library keeps the design's value. */

/* A vector's own outline (derive's paths: Figma's vectorPaths, snapshot 0.86.0 on) as clip-path: path(), the box's fill
   cut to it (css-masking-1 §5.1, path() from css-shapes-1, in the box's own pixels as Figma's are the vector's). Its fill
   rule is the path's: nonzero by default, evenodd said. Only one closed-or-filled path: an open one (windingRule NONE,
   a stroke's line) has no fill rule, and several paths each with its own rule are no one clip; both stay unread. */
export function pathsToCss(paths) {
  if (!Array.isArray(paths) || paths.length !== 1) return null;
  const [{ windingRule: rule, data }] = paths;
  if (typeof data !== 'string' || !data || /"/.test(data) || !['NONZERO', 'EVENODD'].includes(rule)) return null;
  return `path(${rule === 'EVENODD' ? 'evenodd, ' : ''}"${data}")`;
}
/* What one clip cannot say (several paths, a rule of none, a vector that scales with its parent) as a mask: an SVG of
   the paths in the vector's own pixels (`w` by `h`, its viewBox), stretched over the box (preserveAspectRatio none, as
   Figma's scale stretches it), each path with its own rule (css-masking-1 §7.1, SVG 2 fill-rule). Figma's NONE is no
   rule of the path's own: written with none, SVG's default, as Figma fills a closed one (a dot drawn with no rule); an
   open one (a subpath with no Z) Figma does not fill (VectorPath.windingRule, @figma/plugin-typings), so no mask says it. */
const closedPath = (d) => d.trim().split(/(?=M)/i).every((sub) => /Z\s*$/i.test(sub));
export function pathsToMask(paths, w, h) {
  if (!Array.isArray(paths) || !paths.length || !(w > 0) || !(h > 0)) return null;
  const ok = paths.every((p) => p && typeof p.data === 'string' && p.data && !/['"<>&]/.test(p.data) && (['NONZERO', 'EVENODD'].includes(p.windingRule) || (p.windingRule === 'NONE' && closedPath(p.data))));
  if (!ok) return null;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' preserveAspectRatio='none'>${paths.map((p) => `<path d='${p.data}'${p.windingRule === 'NONE' ? '' : ` fill-rule='${p.windingRule.toLowerCase()}'`}/>`).join('')}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
export function pathsFromMask(v) {
  const m = /^\s*url\(\s*"data:image\/svg\+xml,([^"]*)"\s*\)/i.exec(String(v || ''));
  if (!m) return null;
  let svg; try { svg = decodeURIComponent(m[1]); } catch { return null; }
  if (!/preserveAspectRatio='none'/.test(svg)) return null;
  const out = [...svg.matchAll(/<path d='([^']*)'(?: fill-rule='(nonzero|evenodd)')?\/>/g)].map((x) => ({ windingRule: x[2] ? x[2].toUpperCase() : 'NONE', data: x[1] }));
  return out.length ? out : null;
}
/* How much a box's mask is stretched (pathsToMask's viewBox, preserveAspectRatio none) over the box as the page lays it
   out, `w` by `h`: 1 where it is drawn at its own size, k where evenly scaled, null where unevenly. A walked vector's
   corners are in its own pixels, a scaled instance's too (a 14 by 24 flag radius 2 placed at 10.5 by 18 walks radius
   1.5 at 10.5, 0), while its paths stay the main's (none recorded at the instance), so a reading scales the radii alone.
   Unevenly scaled, a circular corner is no circle (SVG 2 path A, one rx and ry,
   svgwg.org/svg2-draft/paths.html#PathDataEllipticalArcCommands): no one radius, null. radiiInBox: the radii a mask's
   arcs were read back as (unroundPaths), in the box's pixels so; null unevenly. Chrome lays a box out in 1/64 px
   (browser-fact:layout-unit-64th), so each side reads within 1/64 of its scaled length: the same size within 1/64 a
   side, even while w·vh and h·vw differ by no more than (vw + vh)/64. maskOfBox: what a reading states of a box's mask paths `p` (pathsOfBox): its paths and the radii of its arcs
   as drawn; inside a placed component (`inPlaced`), stretched over a box of another size or at its own, as the walk
   records a part of an instance, its radii alone, in the box's pixels, and no paths (the walk records none inside an
   instance at any size: derive's ownInsides and readAs; the main's paths in box pixels would be another vector, and
   paths at one size and none at another would unset them in a reading's variant, `paths: null`, which a second trip
   draws as no mask); { arcs } says its corners are rounded vertex by vertex. One with no arcs keeps the main's paths as
   drawn there, at any size: with none, the box is no vector, and the design's shape filled it in, a guess (eight status
   icons at 1.25, 2026-12-20). A self-drawn mask (no placed component) keeps its own paths and radii however the page lays it out. */
export const radiiInBox = (radii, v, w, h) => { const k = maskScale(v, w, h); return !k ? null : k === 1 ? radii : radii.map((t) => t.map((n) => +(n * k).toFixed(2) + 0)); };
export function maskOfBox(p, v, w, h, inPlaced) {
  if (!p) return null;
  const u = unroundPaths(p);
  if (u && inPlaced) { const vr = radiiInBox(u.vertexRadii, v, w, h); return { arcs: true, ...(vr ? { vertexRadii: vr } : {}) }; }
  return u ? { arcs: true, paths: u.paths, vertexRadii: u.vertexRadii } : { arcs: false, paths: p };
}
export function maskScale(v, w, h) {
  let svg; try { svg = decodeURIComponent((/^\s*url\(\s*"data:image\/svg\+xml,([^"]*)"/i.exec(String(v || '')) || [])[1] || ''); } catch { return 1; }
  const vb = /viewBox='0 0 ([\d.]+) ([\d.]+)'/.exec(svg);
  if (!vb || !(w > 0) || !(h > 0)) return 1;
  const vw = +vb[1], vh = +vb[2], unit = 1 / 64;
  if (Math.abs(w - vw) <= unit && Math.abs(h - vh) <= unit) return 1;
  return Math.abs(w * vh - h * vw) > (vw + vh) * unit ? null : w / vw;
}
/* The paths a reading takes off a box: only a vector's as the markup draws one (an empty element hidden from readers,
   to-markup's graphic), never a clip a project puts on a container or on words, nor an icon mark (data-icon); and only
   where the design's part there is a vector (`kind`, its element's kind in the design). `box`: { clipPath, maskImage,
   ariaHidden, children, text, icon }, as the page read it: its clip, else its mask (pathsToMask). */
export function pathsOfBox(box, kind) {
  if (kind !== 'graphic' || !box || box.icon || !box.ariaHidden || box.children || String(box.text || '').trim()) return null;
  return pathsFromCss(box.clipPath) || pathsFromMask(box.maskImage);
}
export function pathsFromCss(v) {
  const m = /^\s*path\(\s*(?:(nonzero|evenodd)\s*,\s*)?"([^"]*)"\s*\)\s*$/i.exec(String(v || ''));
  return m && m[2] ? [{ windingRule: (m[1] || 'nonzero').toUpperCase(), data: m[2] }] : null;
}
/* Whether a vector is drawn as an inline SVG of its own paths (to-markup's <svg data-vector>, css.mjs's fill and stroke
   on it), where no clip or mask of its box can draw it: a path open (clip-path draws no open path, a mask fills none) or
   a stroke painted (a clip or mask would cut it). An SVG stroke runs along the path centred on it (SVG 2 §13.5,
   svgwg.org/svg2-draft/painting.html#StrokeProperties), which is how Figma strokes an open path whatever alignment it
   records (figma-fact:open-path-stroke-centred) and a closed one whose stroke is centred; a closed path's inside or
   outside stroke, a shadow, several fills or stroke paints, a gradient, sides of their own and paths of different fill
   rules no one SVG path's fill and stroke say, so those stay on the box as before. Only at the vector's own size on both
   axes (no scale or stretch), as the clip is: the viewBox is its own pixels. */
export function vectorAsSvg(e) {
  if (!e || e.kind !== 'graphic' || !Array.isArray(e.paths) || !e.paths.length || e.arc) return false;
  if (!e.paths.every((p) => p && typeof p.data === 'string' && p.data && !/['"<>&]/.test(p.data) && ['NONZERO', 'EVENODD', 'NONE'].includes(p.windingRule))) return false;
  // (one fill rule for them all, the sheet's on the svg: NONE, an open path's, is none written, so never beside another)
  if (new Set(e.paths.map((p) => p.windingRule)).size > 1) return false;
  if (!['width', 'height'].every((k) => typeof e[k] === 'number') || ['horizontal', 'vertical'].some((k) => /^(scale|stretch)$/.test((e.constraints || {})[k] || ''))) return false;
  if (e.shadow && e.shadow !== CLEARED) return false;
  // (corners only as Figma's paths round them, vertex by vertex (vertexRadii, radius mixed): one radius for every vertex
  // is no box's border-radius on an svg, so that vector stays the box it was)
  if (e.radius !== undefined && e.radius !== 0 && !(e.radius === 'mixed' && Array.isArray(e.vertexRadii))) return false;
  if (e.background !== undefined && e.background !== CLEARED && typeof e.background !== 'string') return false;
  const open = e.paths.every((p) => !closedPath(p.data)), b = e.border && e.border !== CLEARED ? e.border : null;
  if (b && (typeof b.color !== 'string' || b.color.startsWith('GRADIENT_') || Array.isArray(b.width) || b.sides || b.inLayout || !(open || b.align === 'center'))) return false;
  return !!b || e.paths.some((p) => !closedPath(p.data));
}

/* A vector's corners rounded vertex by vertex (derive's vertexRadii, [x, y, radius] in its paths' own pixels) drawn in
   its paths: each rounded vertex's two straight sides cut back to where a circle of that radius touches both, joined by
   that circle's arc (SVG 2 §9.3.8, the elliptical arc command, here a circle), so the clip or mask draws the corner Figma
   rounds, and a reading takes the vertex and its radius back off the arc (unroundPaths): the vertex where the two sides
   cut back meet, the radius the arc's own. Figma's vectorPaths draw no arc of their own (M, L, Q, C and Z only,
   VectorPath.data, @figma/plugin-typings), so an arc in a read path is a corner. Only a join of two straight sides is
   rounded, each vertex at exactly one such join, a closed path's first vertex where its last side comes back to it
   (L to it, then Z), and only where the cuts fit along each side; elsewhere null, and the radii stay unread. */
const PATH_ARITY = { M: 2, L: 2, Q: 4, C: 6, A: 7, Z: 0 };
const segmentsOf = (d) => {
  const toks = String(d).trim().split(/[\s,]+/).filter(Boolean), out = [];
  let c = null;
  for (let i = 0; i < toks.length;) {
    if (/^[A-Za-z]$/.test(toks[i])) { c = toks[i++]; if (!(c in PATH_ARITY)) return null; }
    else if (!c || c === 'Z') return null;
    else if (c === 'M') c = 'L';
    const n = PATH_ARITY[c], raw = toks.slice(i, i + n);
    if (raw.length !== n || raw.some((x) => !Number.isFinite(+x))) return null;
    out.push({ c, raw, v: raw.map(Number) });
    i += n;
  }
  return out;
};
const endOf = (s) => (s && s.c !== 'Z' ? [s.v[s.v.length - 2], s.v[s.v.length - 1]] : null);
// (a vertex at the walk's six decimals, a cut back at eight, so the vertex the reading takes back off it is the walk's)
const pathNum = (n, places = 6) => String(+n.toFixed(places) + 0);
const pathText = (segs) => segs.map((s) => (s.c === 'Z' ? 'Z' : `${s.c} ${s.raw.join(' ')}`)).join(' ');
const seg = (c, nums, places) => ({ c, raw: nums.map((n) => pathNum(n, places)), v: nums });
// (the subpath's M before segment i)
const moveOf = (segs, i) => { for (let k = i; k >= 0; k--) if (segs[k].c === 'M') return k; return -1; };
// (each join of two straight sides at a point: the L into it, the L out of it, and the M to move where the join is a
// closed subpath's first point)
function joinsAt(segs, x, y) {
  const near = (p) => p && Math.abs(p[0] - x) <= 0.01 && Math.abs(p[1] - y) <= 0.01, out = [];
  for (let i = 1; i < segs.length; i++) {
    if (segs[i].c !== 'L' || !near(endOf(segs[i]))) continue;
    if (segs[i + 1] && segs[i + 1].c === 'L') out.push({ into: i, outOf: i + 1 });
    else if (!segs[i + 1] || segs[i + 1].c === 'Z' || segs[i + 1].c === 'M') {
      const m = moveOf(segs, i);
      if (segs[i + 1] && segs[i + 1].c === 'Z' && near(endOf(segs[m])) && segs[m + 1] && segs[m + 1].c === 'L' && m + 1 !== i) out.push({ into: i, outOf: m + 1, move: m });
    }
  }
  return out;
}
/* The vertex radii that round anything (derive's vertexRadii kept): Figma cuts each side back from a rounded vertex by
   r / tan(θ/2), θ the angle between the sides there (figma-fact:vertex-radius-circular-arc), the sides' tangents where
   they curve; where the outline passes through the vertex along one line that cut is nothing, and its fill is the path
   as it stands. So a radius whose cut is under the walk's
   hundredth of a px at every join at its vertex is left out; one at no vertex of the paths, or paths not read, kept. */
export function roundingRadii(paths, vertexRadii) {
  if (!Array.isArray(vertexRadii)) return vertexRadii;
  const all = Array.isArray(paths) ? paths.map((p) => (p && typeof p.data === 'string' ? segmentsOf(p.data) : null)) : [];
  // (paths not read as joins of sides: an arc, read as its chord, or a subpath after Z with no M of its own)
  if (!all.length || all.some((s) => !s || s.some((g, i) => g.c === 'A' || (i > 0 && s[i - 1].c === 'Z' && g.c !== 'M')))) return vertexRadii;
  const unit = (x, y) => { const l = Math.hypot(x, y); return l > 1e-9 ? [x / l, y / l] : null; };
  // (a segment's direction leaving its start, from the point before it, and arriving at its end: a curve's first and
  // last handles that stand apart from the point)
  const leaving = (s, from) => { const pts = s.c === 'C' ? [[s.v[0], s.v[1]], [s.v[2], s.v[3]], [s.v[4], s.v[5]]] : s.c === 'Q' ? [[s.v[0], s.v[1]], [s.v[2], s.v[3]]] : [endOf(s)]; for (const q of pts) { const u = unit(q[0] - from[0], q[1] - from[1]); if (u) return u; } return null; };
  const arriving = (s, from) => { const end = endOf(s), pts = s.c === 'C' ? [[s.v[2], s.v[3]], [s.v[0], s.v[1]], from] : s.c === 'Q' ? [[s.v[0], s.v[1]], from] : [from]; for (const q of pts) { const u = unit(end[0] - q[0], end[1] - q[1]); if (u) return u; } return null; };
  const near = (p, x, y) => p && Math.abs(p[0] - x) <= 0.01 && Math.abs(p[1] - y) <= 0.01;
  // (every point of the paths at the vertex is measured, or the radius is kept: a subpath's start or end whose join is
  // not read here, an implicit close, a second subpath from it, may be a corner it rounds)
  const cuts = (x, y, r) => {
    const out = [];
    let touches = 0, read = 0;
    for (const segs of all) for (let i = 0; i < segs.length; i++) {
      if (segs[i].c === 'Z' || !near(endOf(segs[i]), x, y)) continue;
      touches++;
      if (segs[i].c === 'M' || i === 0) continue;
      const from = endOf(segs[i - 1]);
      let next = segs[i + 1], start = endOf(segs[i]), closing = false;
      // (a closed subpath's last point back at its first: the side out of it is the subpath's first after its M)
      if (!next || next.c === 'Z' || next.c === 'M') { const m = moveOf(segs, i); if (!next || next.c !== 'Z' || m < 0 || !near(endOf(segs[m]), x, y)) continue; next = segs[m + 1]; closing = true; }
      if (!from || !next || next.c === 'M' || next.c === 'Z') continue;
      const a = arriving(segs[i], from), b = leaving(next, start);
      if (!a || !b) return null;
      const theta = Math.acos(Math.max(-1, Math.min(1, -(a[0] * b[0] + a[1] * b[1]))));
      out.push(theta >= Math.PI - 1e-12 ? 0 : r / Math.tan(theta / 2));
      read += closing ? 2 : 1;
    }
    return read < touches ? null : out;
  };
  return vertexRadii.filter((t) => { if (!Array.isArray(t) || t.length !== 3 || !(t[2] > 0)) return true; const c = cuts(...t); return !c || !c.length || c.some((d) => d >= 0.01); });
}
/* A walked layer's corners as Figma draws them (derive's and geometry's one reading): its vertex radii that round
   anything (roundingRadii), none where none does, and a radius read "mixed" for such alone said none. */
export function cornersDrawn(n) {
  if (!n || !Array.isArray(n.vertexRadii)) return n;
  const kept = roundingRadii(n.paths, n.vertexRadii);
  if (kept.length === n.vertexRadii.length) return n;
  const { vertexRadii: _, radius, ...rest } = n;
  return { ...rest, ...(kept.length ? { vertexRadii: kept, radius } : radius !== 'mixed' && radius !== undefined ? { radius } : {}) };
}
export function roundPaths(paths, vertexRadii) {
  if (!Array.isArray(paths) || !Array.isArray(vertexRadii) || !vertexRadii.length) return null;
  const all = paths.map((p) => (p && typeof p.data === 'string' ? segmentsOf(p.data) : null));
  if (all.some((s) => !s || s.some((x) => x.c === 'A'))) return null;
  const cuts = [], used = new Map();
  for (const t of vertexRadii) {
    if (!Array.isArray(t) || t.length !== 3 || !t.every(Number.isFinite) || !(t[2] > 0)) return null;
    const found = all.flatMap((segs, p) => joinsAt(segs, t[0], t[1]).map((j) => ({ ...j, p })));
    if (found.length !== 1) return null;
    const j = found[0], segs = all[j.p], V = endOf(segs[j.into]), P = endOf(segs[j.into - 1]), N = endOf(segs[j.outOf]);
    if (!P || !N) return null;
    const a = [V[0] - P[0], V[1] - P[1]], b = [N[0] - V[0], N[1] - V[1]], la = Math.hypot(...a), lb = Math.hypot(...b);
    if (!(la > 0) || !(lb > 0)) return null;
    const u1 = [a[0] / la, a[1] / la], u2 = [b[0] / lb, b[1] / lb], cross = u1[0] * u2[1] - u1[1] * u2[0];
    if (Math.abs(cross) < 1e-9) return null;
    // (the cut back along each side: r / tan(θ/2), θ the corner's angle between the two sides)
    const theta = Math.acos(Math.max(-1, Math.min(1, -(u1[0] * u2[0] + u1[1] * u2[1])))), d = t[2] / Math.tan(theta / 2);
    for (const [k, len] of [[`${j.p}:${j.into}`, la], [`${j.p}:${j.outOf}`, lb]]) { used.set(k, (used.get(k) || 0) + d); if (used.get(k) >= len - 1e-6) return null; }
    cuts.push({ ...j, r: t[2], T1: [V[0] - u1[0] * d, V[1] - u1[1] * d], T2: [V[0] + u2[0] * d, V[1] + u2[1] * d], sweep: cross > 0 ? 1 : 0 });
  }
  return paths.map((p, i) => {
    const mine = cuts.filter((c) => c.p === i);
    if (!mine.length) return p;
    const segs = all[i].slice(), after = new Map();
    for (const c of mine) {
      segs[c.into] = seg('L', c.T1, 8);
      after.set(c.into, seg('A', [c.r, c.r, 0, 0, c.sweep, ...c.T2], 8));
      if (c.move != null) segs[c.move] = seg('M', c.T2, 8);
    }
    return { ...p, data: pathText(segs.flatMap((s, k) => (after.has(k) ? [s, after.get(k)] : [s]))) };
  });
}
/* The other way (roundPaths): each arc back to the vertex its two sides meet at, and its radius, as derive records
   them (the vertex and radius at two decimals, snapshot code.js round). Null where no path holds an arc, or one is no
   corner as roundPaths draws one. */
export function unroundPaths(paths) {
  if (!Array.isArray(paths)) return null;
  const all = paths.map((p) => (p && typeof p.data === 'string' ? segmentsOf(p.data) : null));
  if (all.some((s) => !s) || !all.some((s) => s.some((x) => x.c === 'A'))) return null;
  const r2 = (v) => +v.toFixed(2) + 0, radii = [];
  const out = [];
  for (let p = 0; p < paths.length; p++) {
    const segs = all[p], keep = segs.slice(), drop = new Set();
    for (let k = 0; k < segs.length; k++) {
      if (segs[k].c !== 'A') continue;
      const [rx, ry, rot, large] = segs[k].v, T2 = endOf(segs[k]);
      if (k < 2 || segs[k - 1].c !== 'L' || Math.abs(rx - ry) > 1e-4 || rot !== 0 || large !== 0) return null;
      const T1 = endOf(segs[k - 1]), P = endOf(segs[k - 2]), m = moveOf(segs, k);
      if (m < 0) return null;
      const closing = segs[k + 1] && segs[k + 1].c === 'Z' && Math.hypot(T2[0] - endOf(segs[m])[0], T2[1] - endOf(segs[m])[1]) <= 1e-4;
      const outOf = segs[k + 1] && segs[k + 1].c === 'L' ? k + 1 : closing && segs[m + 1] && segs[m + 1].c === 'L' ? m + 1 : -1;
      if (!P || outOf < 0) return null;
      const N = endOf(segs[outOf]), a = [T1[0] - P[0], T1[1] - P[1]], b = [N[0] - T2[0], N[1] - T2[1]], den = a[0] * b[1] - a[1] * b[0];
      if (Math.abs(den) < 1e-12) return null;
      const s = ((T2[0] - P[0]) * b[1] - (T2[1] - P[1]) * b[0]) / den, V = [P[0] + a[0] * s, P[1] + a[1] * s];
      // (only a corner as roundPaths draws one: the arc tangent to both sides, cut back by r / tan(θ/2) along each, and
      // turning the way the sides turn; a project's own arc is no corner, and its path is read as it stands)
      const la = Math.hypot(...a), lb = Math.hypot(...b), u1 = [a[0] / la, a[1] / la], u2 = [b[0] / lb, b[1] / lb], cross = u1[0] * u2[1] - u1[1] * u2[0];
      const d = rx / Math.tan(Math.acos(Math.max(-1, Math.min(1, -(u1[0] * u2[0] + u1[1] * u2[1])))) / 2), sweep = segs[k].v[4];
      if (!(s > 0) || Math.abs(Math.hypot(V[0] - T1[0], V[1] - T1[1]) - d) > 1e-3 || Math.abs(Math.hypot(V[0] - T2[0], V[1] - T2[1]) - d) > 1e-3 || sweep !== (cross > 0 ? 1 : 0)) return null;
      keep[k - 1] = seg('L', V);
      drop.add(k);
      if (closing) keep[m] = seg('M', V);
      radii.push([r2(V[0]), r2(V[1]), r2(rx)]);
    }
    out.push(drop.size ? { ...paths[p], data: pathText(keep.filter((_, k) => !drop.has(k))) } : paths[p]);
  }
  return { paths: out, vertexRadii: radii };
}

/* A blend mode: Figma's (the snapshot's, lower case, color_dodge) is CSS's mix-blend-mode with a hyphen (color-dodge);
   normal draws none, as the walk records none. The modes the two name apart (linear_dodge is plus-lighter) are
   capabilities.json's: each entry whose figma is one blendMode and whose css is one mix-blend-mode of another name. */
const BLENDS = capabilities.filter((c) => c.relation === 'synonym').map((c) => [/^blendMode: ([A-Z_]+)$/.exec(c.figma || ''), /^mix-blend-mode: ([a-z-]+)$/.exec(c.css || '')]).filter(([f, c]) => f && c).map(([f, c]) => [f[1].toLowerCase(), c[1]]);
export const blendToCss = (b) => { const own = BLENDS.find(([f]) => f === String(b).toLowerCase()); return own ? own[1] : String(b).replace(/_/g, '-'); };
export const blendFromCss = (v) => { if (!v || v === 'normal') return undefined; const own = BLENDS.find(([, c]) => c === v); return own ? own[0] : String(v).replace(/-/g, '_'); };

// (to six decimals of a percent, so a share of a parent read back (from-code shareOf) is the design's six-decimal length
// to within a millionth of a pixel at any size a component reaches: four moved one across the half hundredth a reading rounds at)
export const share = (part, whole) => `${+((100 * part) / whole).toFixed(6) + 0}%`;
export function placeFromCss(own) {
  if (!/^(absolute|fixed)$/.test(word(own.position))) return null;
  const all = (word(own.inset).match(/(?:[^\s(]+|\([^)]*\))+/g) || []);
  const [t, r = t, b = t, l = r] = all;
  // (unset, initial and revert at the winning rule are an inset's initial value, auto: a variant's rule taking a pin away)
  const pick = (...ks) => { for (const k of ks) if (own[k] != null && !TAKEN_BACK(own[k])) return word(own[k]); return null; };
  const sizes = [word(own['inline-size'] ?? own.width), word(own['block-size'] ?? own.height)];
  // the shift back: translate, or a transform's translate(), translate3d(), translateX() or translateY()
  const tf = word(own.transform), one = (f) => (tf.match(new RegExp(`${f}\\(([^)]*)\\)`)) || [])[1];
  const shift = word(own.translate) && word(own.translate) !== 'none' ? topWords(own.translate)
    : (one('translate') || one('translate3d') || '').split(/[\s,]+/).filter(Boolean).length ? (one('translate') || one('translate3d')).split(/[\s,]+/)
      : [one('translateX') || '', one('translateY') || ''];
  const axis = (near, far, i) => {
    const n = near ?? null, f = far ?? null;
    // (at the middle, or kept off it, rounded or not: css.mjs's centre either way, centredInset)
    if (centredInset(n) && centredShift(shift[i], i === 0)) return { to: 'center' };
    if (n != null && /%$/.test(n) && /%$/.test(sizes[i])) return { to: 'scale', near: n };
    // both edges and a size of its own is over-constrained: the far inset gives way (css2 §10.3.7, §10.6.4), unless
    // auto margins centre it, which the caller measures
    // (a size a variant takes back, unset or initial, is auto: no size of its own, as pick reads an inset)
    if (n != null && f != null && sizes[i] && !NO_SIZE(sizes[i])) return { to: 'min', near: n };
    if (n != null && f != null) return { to: 'stretch', near: n, far: f };
    if (f != null) return { to: 'max', far: f };
    return { to: 'min', ...(n != null && { near: n }) };
  };
  const h = axis(pick('inset-inline-start', 'left') ?? (l !== 'auto' ? l : null), pick('inset-inline-end', 'right') ?? (r !== 'auto' ? r : null), 0);
  const v = axis(pick('inset-block-start', 'top') ?? (t !== 'auto' ? t : null), pick('inset-block-end', 'bottom') ?? (b !== 'auto' ? b : null), 1);
  return { constraints: { horizontal: h.to, vertical: v.to }, offsets: { x: h.near, end: h.far, y: v.near, bottom: v.far } };
}

/* A fill as CSS paints it. Figma lists a layer's paints bottom up; CSS's background layers go top first, and only the
   bottom one may be a bare colour, so a colour above another layer is a gradient of that colour alone (the synonym
   capabilities.json names fill-multiple). An image is the project's, set as --image on the component; the sheet holds its place and its fit.
   A linear gradient: Figma's colour at a point (u, v) of the layer's unit square is t = a·u + b·v + c, the first row
   of the paint's transform; on a w×h box that runs along (a/w, b/h), so CSS's angle is atan2(a/w, −b/h), and CSS
   stretches its line corner to corner, so a stop at t falls at (t − t₀)/(t₁ − t₀) of it (parity's schema.mjs
   `gradient`, which measures it the same way). An axis-aligned one is the same on every box; a diagonal needs the
   box's size, unless it runs corner to corner (a corner keyword, the same on every box); otherwise, on a box whose
   size is not a fixed number (its content's, its parent's, a token's), it is not said.
   `colour(name)` says a stop's colour. Returns { value, unread: [why] }. */
export function gradientCss(g, box, colour) {
  // a radial one: CSS's ellipse at its centre, each radius a percentage of the box's side along it (CSS Images 3 §3.2.1),
  // a stop at t of the way out at t of the ray, as Figma's runs from the centre to the ellipse
  if (g && g.type === 'GRADIENT_RADIAL' && Array.isArray(g.stops) && g.stops.length) {
    const r = radialOf(g.transform);
    if (!r) return { unread: ['background (a radial gradient turned off the box\'s axes, or recorded without its transform: no CSS radial draws a turned ellipse)'] };
    if (g.stops.some((st) => colour(st.color) == null)) return { unread: [] };
    return { value: `radial-gradient(${r.rx}% ${r.ry}% at ${r.x}% ${r.y}%, ${g.stops.map((st) => `${colour(st.color)} ${+(st.position * 100).toFixed(2)}%`).join(', ')})`, unread: [] };
  }
  // an angular one: Figma sweeps clockwise from its second handle with its stops spread over the turn in the layer's
  // unit square (figma-fact:angular-gradient-sweep); CSS's conic rays are geometric (CSS Images 4 §3.3: "the unique ray
  // anchored at the center ... that passes through the given point"), so only on a square box, its transform a turn,
  // would a conic-gradient draw the same bands, and none is written yet (a stretched box would need the conic drawn
  // square and scaled); a diamond one no CSS gradient draws (four linear ramps meeting along the diagonals)
  if (g && g.type === 'GRADIENT_ANGULAR') return { unread: ['background (an angular gradient: Figma spreads its stops over the layer\'s unit square and CSS\'s conic over the box\'s own angles, so no conic-gradient is written)'] };
  if (g && g.type === 'GRADIENT_DIAMOND') return { unread: ['background (a diamond gradient, which no CSS gradient draws)'] };
  if (!g || g.type !== 'GRADIENT_LINEAR' || !Array.isArray(g.stops) || !g.stops.length) return { unread: ['background (a gradient other than linear)'] };
  const [a, b, c] = Array.isArray(g.transform) ? g.transform[0] : [null, null, null];
  let deg;
  if (a === null) { if (g.angle % 90 !== 0) return { unread: [`background (${NO_TURN})`] }; deg = g.angle; }
  // (along an axis exactly, the same angle on any box; a handle near an axis, not on it, is a diagonal and takes the box's
  // sizes below, never snapped to the axis: no-guess row 89)
  else if (a === 0 || b === 0) deg = (Math.atan2(a, -b) * 180) / Math.PI;
  // isolines along a corner-to-corner diagonal on every box: CSS's corner keyword draws them so on any box (CSS
  // Images 3 §3.1.1: the line perpendicular to the diagonal through the other two corners); exactly so, never near it
  else if (Math.abs(a) === Math.abs(b)) deg = `to ${b < 0 ? 'top' : 'bottom'} ${a > 0 ? 'right' : 'left'}`;
  else if (box && typeof box.w === 'number' && typeof box.h === 'number' && box.w > 0 && box.h > 0) deg = (Math.atan2(a / box.w, -b / box.h) * 180) / Math.PI;
  else return { unread: ['background (a diagonal gradient on a box whose size is not a fixed number)'] };
  const corners = a === null ? [0, 1] : [c, a + c, b + c, a + b + c], t0 = Math.min(...corners), t1 = Math.max(...corners);
  const at = (p) => (a === null ? p : (p - t0) / (t1 - t0 || 1));
  const n = (x) => +x.toFixed(2);
  // a stop whose colour cannot be said leaves the gradient unsaid
  if (g.stops.some((st) => colour(st.color) == null)) return { unread: [] };
  return { value: `linear-gradient(${typeof deg === 'string' ? deg : `${n(((deg % 360) + 360) % 360)}deg`}, ${g.stops.map((st) => `${colour(st.color)} ${n(at(st.position) * 100)}%`).join(', ')})`, unread: [] };
}
// a clear one-pixel image: an image layer's place held until the project gives the image
export const CLEAR = 'url("data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAIBAAA=")';
/* The reasons a paint is not written that are a fact nothing records, not one CSS cannot say: css.mjs counts them apart. */
const NO_MODE = 'an image fill whose scale mode the snapshot does not record', NO_NAME = 'a variable the snapshot could not name', NO_TURN = 'a diagonal gradient recorded without its transform';
export const UNRECORDED_PAINT = [NO_MODE, NO_NAME, NO_TURN];
export function fillCss(fills, box, colour) {
  const layers = [], unread = [];
  const list = [].concat(fills ?? []);
  list.forEach((f, i) => {
    // an image fill: the image is the project's, set as --image on the component (an illustration's own asset); until it
    // is, a clear pixel holds its place. Sized as Figma fits it: FIT inside the box, FILL and CROP over it, TILE repeated
    if (typeof f === 'string' && f.startsWith('IMAGE')) {
      // (its scale mode as recorded; none recorded, no size taken for it: said, no-guess row 91)
      const how = f.split(':')[1];
      if (!how) { unread.push(`background (${NO_MODE})`); return; }
      // (Figma's FILL is CSS's cover, FIT contain, TILE a repeat; a crop, placed by a transform the snapshot does not
      // record, and any other mode, no size of CSS's said for it: refused, said; no-guess review)
      const size = { FILL: 'center / cover no-repeat', FIT: 'center / contain no-repeat', TILE: 'repeat' }[how];
      if (!size) { unread.push(`background (an image fill at ${how}, which no CSS size draws as recorded)`); return; }
      layers.unshift(`var(--image, ${CLEAR}) ${size}`);
      return;
    }
    // a paint the snapshot names by its type (a radial, angular or diamond gradient, a video, a pattern) or a variable
    // it could not resolve is no colour to say
    if (typeof f === 'string' && /^(GRADIENT_|VIDEO|PATTERN|EMOJI|VariableID:)/.test(f)) { unread.push(`background (${f.startsWith('VariableID:') ? NO_NAME : `a ${f.toLowerCase().replace(/_/g, ' ')} paint`})`); return; }
    if (typeof f === 'string') { const v = colour(f); if (v == null) return; layers.unshift(i === 0 ? v : `linear-gradient(${v}, ${v})`); return; }
    const g = gradientCss(f, box, colour);
    unread.push(...g.unread);
    if (g.value) layers.unshift(g.value);
  });
  // a bottom colour under an image stays a bare colour; one left above nothing is one too
  if (layers.length) { const last = layers[layers.length - 1], m = /^linear-gradient\((.+), \1\)$/.exec(last); if (m) layers[layers.length - 1] = m[1]; }
  return { value: layers.length ? layers.join(', ') : undefined, unread };
}

/* The way back: a box's painted background (its computed background-color and background-image) as Figma's fills,
   bottom up. A layer that is one colour throughout (linear-gradient(c, c)) is that colour; a linear gradient is a
   GRADIENT_LINEAR paint whose transform's first row runs t = a·u + b·v + c over the layer's unit square, the inverse
   of gradientCss: on a w×h box CSS's direction (sin θ, −cos θ) is (a/w, b/h), scaled so the corners span t 0 to 1, so a
   stop at p% is at p/100; a corner keyword runs corner to corner, |a| = |b|, on any box. The second row is the first
   turned a quarter, which Figma's colours never read, and the angle the snapshot keeps is the handles'. Stop colours stay as the browser gave them, for the caller to
   name. Null where a stop is no colour or not placed by one percentage (a hint, a turn, a length, calc()), a stop
   lies past the ends, or a diagonal needs a box it is not given: the caller says so. */
export function gradientFromCss(g, box) {
  // every stop a colour: a hint (red, 30%, blue), an angle in another unit or an interpolation clause read as a stop is
  // not one, and the layer is left unread rather than drawn wrong
  if (!g || g.stops.length < 2 || g.stops.some((st) => !st.colour)) return null;
  // a position in anything but one percentage (a length, calc(), a second position) is not placed on a guess
  if (g.stops.some((st) => !STOP.test(st.raw.replace(COLOUR, '').trim()))) return null;
  let a, b;
  if (typeof g.angle === 'string') {
    const w = g.angle.replace(/^to\s+/, '').split(/\s+/);
    const H = w.includes('right') ? 1 : w.includes('left') ? -1 : 0, V = w.includes('bottom') ? 1 : w.includes('top') ? -1 : 0;
    [a, b] = [H, V];
  } else {
    const r = (g.angle * Math.PI) / 180, axis = Math.abs(Math.sin(r)) < 1e-9 || Math.abs(Math.cos(r)) < 1e-9;
    if (!axis && !(box && box.w > 0 && box.h > 0)) return null;
    [a, b] = axis ? [Math.sin(r), -Math.cos(r)] : [box.w * Math.sin(r), -box.h * Math.cos(r)];
  }
  const k = Math.abs(a) + Math.abs(b);
  if (!k) return null;
  const n = (x) => { const v = +x.toFixed(6); return Object.is(v, -0) ? 0 : v; };
  [a, b] = [a / k, b / k];
  const c = -Math.min(0, a) - Math.min(0, b), c2 = -Math.min(0, -b) - Math.min(0, a);
  // a stop with no position where CSS puts it (CSS Images 3 §3.4.3, parity's stopPositions); Figma's positions run 0 to 1
  const at = stopPositions(g.stops).map((st) => st.position);
  if (at.some((x) => x < 0 || x > 100)) return null;
  const colourOf = (raw) => (raw.match(COLOUR) || [raw])[0];
  // the handles' angle as the snapshot records it beside the transform (its `gradient`: start to end through the
  // inverse transform, clockwise from up, whole degrees); here the handles run along (a, b)
  const angle = Math.round((Math.atan2(b, a) * 180) / Math.PI + 90 + 360) % 360;
  return { type: 'GRADIENT_LINEAR', angle, transform: [[n(a), n(b), n(c)], [n(-b), n(a), n(c2)]], stops: g.stops.map((st, i) => ({ position: +(at[i] / 100).toFixed(4), color: colourOf(st.raw) })) };
}
/* A radial-gradient as gradientCss writes it, back to Figma's paint: `<rx>% <ry>% at <x>% <y>%`, each stop a colour at one
   percentage, the transform the one whose inverse puts the centre and the radii's ends where radialOf reads them. Null
   for any other shape (a circle, a keyword size, a length), which the caller says unread. */
export function radialFromCss(css) {
  const g = parseRadial(css);
  if (!g || !g.rx || !g.ry) return null;
  const [rx, ry, x, y] = [g.rx, g.ry, g.x, g.y].map((v) => v / 100);
  const n = (v) => { const w = +v.toFixed(6); return Object.is(w, -0) ? 0 : w; };
  return { type: 'GRADIENT_RADIAL', transform: [[n(1 / (2 * rx)), 0, n(-(x - rx) / (2 * rx))], [0, n(1 / (2 * ry)), n(-(y - ry) / (2 * ry))]], stops: g.stops.map((st) => ({ position: +(st.position / 100).toFixed(4), color: st.raw })) };
}
/* A conic-gradient()'s parts: the angle it starts `from` (deg), its centre (`x`, `y`: %), and each stop's colour as written,
   place and unit (% or deg; Chrome keeps each stop's own: browser-fact:conic-stop-unit-kept). Null where a stop states no
   one place or the head says anything else (a centre by a length). Read by conicFromCss and angularRingRead. */
function conicParts(css) {
  const parts = css.slice('conic-gradient('.length, -1).split(/,(?![^()]*\))/).map((s) => s.trim());
  const head = /^(from|at)\b/.test(parts[0]) ? new RegExp(`^(?:from (${NUMBER})deg)?\\s*(?:at (${NUMBER})% (${NUMBER})%)?$`).exec(parts.shift()) : [];
  const place = new RegExp(`^(.+?)\\s+(${NUMBER})(%|deg)$`), stops = parts.map((s) => { const m = place.exec(s); return m && !place.test(m[1]) ? { color: m[1], at: +m[2], unit: m[3] } : null; });
  return head && stops.length && stops.every(Boolean) ? { from: +(head[1] ?? 0), x: +(head[2] ?? 50), y: +(head[3] ?? 50), stops } : null;
}
/* Figma's angular paint whose sweep starts `from` degrees round (`cu`, `cv`), in its unit square: the inverse of conicOf's. */
function sweepOf(from, cu, cv) {
  const t = ((from - 90) * Math.PI) / 180, cs = Math.cos(t), sn = Math.sin(t), r = (x) => +x.toFixed(6) + 0;
  return [[r(cs), r(sn), r(0.5 - cs * cu - sn * cv)], [r(-sn), r(cs), r(0.5 + sn * cu - cs * cv)]];
}
/* A conic background layer as Figma's angular fill, over a square box alone: a conic sweeps the box's own angles, the
   fill its unit square. Figma blends the last stop round the seam into the first (figma-fact:angular-gradient-sweep) where
   CSS holds each end's colour, so the seam stops css.mjs adds (0deg, 360deg) are dropped only where they are that blend,
   and a conic without them has its end colours held by stops of their own. Null where its stops turn back or leave the
   turn. Tested by test-from-code.mjs. */
function conicFromCss(css, box) {
  const c = box && box.w > 0 && Math.abs(box.w - box.h) <= 0.01 ? conicParts(css) : null;
  if (!c) return null;
  const all = c.stops.map((s) => ({ position: +(s.at / (s.unit === 'deg' ? 360 : 100)).toFixed(6), color: s.color, deg: s.unit === 'deg' ? s.at : null }));
  if (all.some((s, i) => s.position < 0 || s.position > 1 || (i && s.position < all[i - 1].position))) return null;
  const rgb = (v) => { const h = /^#([0-9a-f]{6})$/i.exec(v), m = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(v); return h ? [0, 2, 4].map((i) => parseInt(h[1].slice(i, i + 2), 16)) : m && m.slice(1).map(Number); };
  const own = all.filter((s, i) => !(s.deg === 0 && i === 0) && !(s.deg === 360 && i === all.length - 1)), first = own[0], last = own[own.length - 1];
  const seamed = () => {
    const gap = 1 - last.position + first.position, a = rgb(last.color), b = rgb(first.color);
    if (!(gap > 0) || !a || !b || (first.position > 0) !== (all[0] !== first) || (last.position < 1) !== (all[all.length - 1] !== last)) return false;
    return all.filter((s) => !own.includes(s)).every((s) => { const v = rgb(s.color); return !!v && v.every((n, i) => Math.abs(n - (a[i] + (b[i] - a[i]) * ((1 - last.position) / gap))) <= 1); });
  };
  const kept = own.length && own.length < all.length && seamed() ? own : all, end = kept === all ? all[all.length - 1] : null;
  const stops = [...(end && all[0].position > 0 ? [{ ...all[0], position: 0 }] : []), ...kept, ...(end && end.position < 1 ? [{ ...end, position: 1 }] : [])];
  return { type: 'GRADIENT_ANGULAR', transform: sweepOf(c.from, c.x / 100, c.y / 100), stops: stops.map(({ position, color }) => ({ position, color })) };
}
export function fillsFromCss(color, image, box, clear = (c) => !c || /^(transparent|rgba\(0, 0, 0, 0\))$/.test(c), { size = '', repeat = '' } = {}) {
  const fills = [], unread = [], unsaid = [];
  if (!clear(color)) fills.push(color);
  const layers = !image || image === 'none' ? [] : splitTop(image).map((x) => x.trim()).reverse();
  // each layer's size and repeat, bottom up as the layers are (CSS repeats a shorter list)
  const per = (v, i, n) => { const xs = v ? splitTop(v).map((x) => x.trim()) : []; return xs.length ? xs[(n - 1 - i) % xs.length] : ''; };
  for (const [i, l] of layers.entries()) {
    // an image: Figma's image fill, by how it is sized (fillCss writes it so)
    // (a size neither contain nor cover, repeated nowhere, the initial auto among them (CSS Backgrounds 3 §2.9,
    // https://drafts.csswg.org/css-backgrounds-3/#background-size), is no scale mode Figma has: said, never FILL taken)
    if (/^url\(/.test(l)) { const sz = per(size, i, layers.length), rp = per(repeat, i, layers.length); const tile = /^repeat\b/.test(rp) && !/no-repeat/.test(rp) && !/contain|cover/.test(sz); if (tile) { fills.push('IMAGE:TILE'); if (sz && !/^auto( auto)?$/.test(sz)) unsaid.push(`background (an image tiled at \`${sz}\`: the contract has no tile size)`); } else if (sz === 'contain') fills.push('IMAGE:FIT'); else if (sz === 'cover') fills.push('IMAGE:FILL'); else unread.push(`background (an image sized \`${sz || 'auto'}\`: neither cover nor contain, and the contract keeps no crop)`); continue; }
    // (a gradient or a colour at a size of its own is a pattern of tiles, or a part of the box, never one fill over it)
    const own = per(size, i, layers.length); if (own && !/^(auto|100%|cover|contain)( (auto|100%))?$/.test(own)) { unread.push(`background (${l.slice(0, 40)}… sized \`${own}\`: a tile or a part of the box, no fill over it)`); continue; }
    // (a repeating gradient is stripes, never one Figma gradient; a conic, the angular fill over a square box, where the two sweep alike)
    if (/^conic-gradient\(/.test(l)) { const p = conicFromCss(l, box); if (p) fills.push(p); else unread.push(`background (${l.slice(0, 40)}…: a conic sweeps the box's own angles, Figma's angular gradient the layer's unit square, so no fill is read)`); continue; }
    // a radial one at a centre and two radii in percentages, as gradientCss writes it (and Chrome computes it)
    if (/^radial-gradient\(/.test(l)) { const p = radialFromCss(l); if (p) fills.push(p); else unread.push(`background (${l.slice(0, 40)}…: a layer no Figma paint reads)`); continue; }
    const g = /^linear-gradient\(/.test(l) ? parseGradient(l) : null;
    const solid = g && g.stops.length === 2 && g.stops[0].raw === g.stops[1].raw && g.stops.every((st) => st.position == null && st.colour);
    if (solid) { fills.push((g.stops[0].raw.match(COLOUR) || [g.stops[0].raw])[0]); continue; }
    const p = g && gradientFromCss(g, box);
    if (p) fills.push(p); else unread.push(/^url\(/.test(l) ? 'background (an image: content, the template\'s)' : `background (${l.slice(0, 40)}…: a layer no Figma paint reads)`);
  }
  return { fills, unread, ...(unsaid.length && { unsaid }) };
}

/* A CSS number as the tokenizer reads one (CSS Syntax 3 §4.3.13, https://www.w3.org/TR/css-syntax-3/#consume-number):
   digits with an optional fraction, or a fraction alone, and an optional exponent. Chrome hands an authored length back in
   exponent form below 1e-4 (a 0.001 px frame Figma keeps for a layer it never sizes to 0, written 0.0000625rem, comes back
   from CSS.getMatchedStylesForNode as 6.25e-05rem, probed in Chrome 2026-12-11), so a reader of lengths takes this, never
   [\d.]+, which reads that one as no length (a size then read as hug). */
export const NUMBER = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][+-]?\\d+)?';
/* A px or rem length, in px (rem at `remPx`, the page's root font size, which the caller reads: no default); a bare 0,
   the one length CSS lets go without a unit (CSS Values 4, Lengths, https://www.w3.org/TR/css-values-4/#lengths), and the
   one css.mjs writes for a 0 (a divider's block-size: 0), is 0; null for anything else (a percentage, a var(), calc(),
   any other bare number). */
export function lengthPx(v, remPx) {
  if (new RegExp(`^\\s*${NUMBER}\\s*$`).test(v == null ? '' : String(v)) && +v === 0) return 0;
  const m = new RegExp(`^\\s*(${NUMBER})(px|rem)\\s*$`).exec(v == null ? '' : String(v));
  if (!m || (m[2] === 'rem' && !(typeof remPx === 'number' && remPx > 0))) return null;
  return +m[1] * (m[2] === 'rem' ? remPx : 1);
}
const BARE = new RegExp(`^${NUMBER}$`), DIMENSION = new RegExp(`^${NUMBER}[a-z%]+$`), STOP = new RegExp(`^(${NUMBER}%)?$`);
// (min(), max() and clamp() beside calc(): CSS Values 4, https://www.w3.org/TR/css-values-4/#comp-func)
const LENGTH = new RegExp(`^(${NUMBER}(px|rem|em)|0|var\\(--[\\w-]+\\)|(?:calc|min|max|clamp)\\(.+\\))$`);
// a size that is a length: LENGTH's, or a number in any other unit but a percentage (50vw, 20ch), never taken as no size
const isLength = (v) => LENGTH.test(v) || (DIMENSION.test(v) && !/%$/.test(v));
/* What of a size the contract has no word for, the value quoted: a share of the viewport (css-values-4 §6.1.2) or of a
   query container (css-conditional-5 §7), whose pixels are one screen's; fit-content(<length>), the content's size up to a
   length (css-sizing-3 §3.2), read as a hug. */
const SHARE = new RegExp(`(?:^|[^\\w-])${NUMBER}(?:[sld]?v|cq)(?:w|h|i|b|min|max)\\b`);
/* A length that is a share of the viewport or a container (50vw, clamp(1rem, 2cqi, 2rem)), said: Figma has no such unit. */
export const shareOf = (css) => (SHARE.test(css) ? `\`${css}\`: a share of the viewport or a container, no fill, hug or pixel size` : undefined);
const sized = (value, css) => ({ value, ...(shareOf(css) ? { lossy: shareOf(css) } : /^fit-content\(/.test(css) && { lossy: `\`${css}\`: the content's size up to that length, read as hug` }) });
const word = (v) => (v == null ? '' : String(v).trim());
const grows = (flex, grow) => {
  const g = word(grow);
  if (g) return parseFloat(g) > 0;
  const f = word(flex);
  if (!f || f === 'none' || f === 'initial') return false;
  if (f === 'auto') return true;
  // a lone basis (flex: 0px) is 1 1 <basis> (css-flexbox-1 §7.1.1)
  if (DIMENSION.test(f) && !BARE.test(f)) return true;
  return parseFloat(f.split(/\s+/)[0]) > 0;
};

export function sizeFromCss(axis, own, parent, { root = false } = {}) {
  const inline = axis === 'width';
  const size = word(own[inline ? 'inline-size' : 'block-size'] ?? own[axis]);
  const flexParent = /flex/.test(word(parent.display));
  // along a flex parent's flow, growth and a basis come before the size (css-flexbox-1 §7.2.3, §9.2.3)
  const along = !root && flexParent && inline === !/column/.test(word(parent['flex-direction']));
  if (along) {
    if (grows(own.flex, own['flex-grow'])) return { value: 'fill' };
    // its values, a var() or calc() with spaces inside kept whole
    const parts = word(own.flex).match(/(?:[^\s(]+|\([^)]*\))+/g) || [];
    // a basis that is a length, not growing: flex: 0 0 24px, or flex: 0 24px
    const basis = word(own['flex-basis']) || (parts.length === 3 ? parts[2] : parts.length === 2 && isLength(parts[1]) && !BARE.test(parts[1]) ? parts[1] : '');
    // (a zero basis is no size: the item is its content's)
    if (isLength(basis) && !/%/.test(basis) && !/^0(px|rem|em)?$/.test(basis)) return sized(basis, basis);
  }
  // (a share of the parent within bounds: css-values-4 §10.2)
  if (/^(min|max|clamp)\(/.test(size) && /%/.test(size)) return { value: size, lossy: `\`${size}\`: a share of the parent within bounds, which Figma has no size for; read as the px drawn` };
  if (isLength(size) && !/%/.test(size)) return sized(size, size);
  if (/^(fit-content(\(.+\))?|max-content|min-content)$/.test(size)) return sized('hug', size);
  const upSize = word(parent[inline ? 'inline-size' : 'block-size'] ?? parent[axis]);
  // the outer box filling a frame that sets its size (a story's frame at 550 px) is that size: the frame stands where
  // Figma's component sets its own
  // (with no size of its own, only across: a block box's auto width fills, its auto height is its content's)
  if (root && LENGTH.test(upSize) && !/%/.test(upSize) && (size === '100%' || (!size && inline && !/^inline/.test(word(own.display))))) return { value: upSize };
  // a percentage height of a parent whose height is its content's is auto (css2 §10.5)
  // (a definite height comes from the parent's own length or a grid area; a flex row of auto height gives none, and a
  // percentage that resolves to auto stops the item stretching: css-flexbox-1 §9.8 makes only the stretched item's
  // own size definite, for its children)
  const percent = /%$/.test(size);
  const pct = percent && (inline || LENGTH.test(upSize) || /grid/.test(word(parent.display)));
  // a grid item with no size of its own is stretched in both axes where its self-alignment is normal or stretch
  // (css-align-3 §6.1, css-grid-1 §11.3)
  if (!root && /grid/.test(word(parent.display))) {
    const self = word(own[inline ? 'justify-self' : 'align-self']) || word(parent[inline ? 'justify-items' : 'align-items']);
    return { value: pct || !self || self === 'normal' || self === 'stretch' || self === 'auto' ? 'fill' : 'hug' };
  }
  if (root || !flexParent) {
    // the outer box, or a box in a flow that is not flex: inline-level hugs; block-level fills across, hugs down
    if (pct) return { value: 'fill' };
    if (/^inline/.test(word(own.display))) return { value: 'hug' };
    return { value: inline ? 'fill' : 'hug' };
  }
  if (along) return { value: pct ? 'fill' : 'hug' };
  // across: a percentage that resolves fills; one that does not is auto, and no longer stretches
  if (percent) return { value: pct ? 'fill' : 'hug' };
  const self = word(own['align-self']);
  const align = !self || self === 'auto' ? word(parent['align-items']) : self;
  return { value: !align || align === 'normal' || align === 'stretch' ? 'fill' : 'hug' };
}

/* A box's children in the order they paint, the contract's `order`: `xs` in markup order, each with its CSS order
   (`cssOrder`) and how it stacks (`stack`: from-code stackOf, { out, lifted, z }). The children in the flow keep the
   order the box lays them out in (CSS order, then markup: what their `order` says first is their place); a child out of
   the flow takes its place by paint alone, its CSS order moving nothing (CSS Flexbox 4.1): after the last child in the
   flow it paints over (CSS 2 Appendix E: by z-index; at one z-index, an unpositioned child in the flow under a positioned
   one; among positioned ones, markup order, which Chromium keeps for flex items too). Out-of-flow children in one place
   go in paint order. A child in the flow that paints out of its laid-out order (positioned before a static sibling)
   cannot say both: it says its layout. Runs in the page as well (from-code passes it as source); to-code draws by it. */
export function siblingOrder(xs) {
  const all = xs.map((e, i) => ({ e, i, s: e.stack || {} }));
  const flow = all.filter((x) => !x.s.out).sort((a, b) => (a.e.cssOrder || 0) - (b.e.cssOrder || 0) || a.i - b.i);
  flow.forEach((x, r) => { x.r = r; });
  const plain = (x) => x.s.z == null && !x.s.out && !x.s.lifted;
  const key = (x) => [x.s.z ?? 0, plain(x) ? 0 : 1, plain(x) ? x.r : x.i];
  const under = (a, b) => { const p = key(a), q = key(b); for (let k = 0; k < 3; k++) if (p[k] !== q[k]) return p[k] < q[k]; return false; };
  const outs = all.filter((x) => x.s.out).sort((a, b) => (under(a, b) ? -1 : under(b, a) ? 1 : 0));
  const slot = new Map(outs.map((o) => [o, flow.reduce((at, f, k) => (under(f, o) ? k : at), -1)]));
  const res = outs.filter((o) => slot.get(o) === -1);
  flow.forEach((f, k) => { res.push(f, ...outs.filter((o) => slot.get(o) === k)); });
  return res.map((x) => x.e);
}

/* Whether a box's children paint first on top (Figma's firstOnTop), as to-code says it for every box of two or more stacked so: two or more
   children, every one carrying a z-index (a flex item takes one unpositioned, CSS Flexbox 4.3; one placed absolutely
   too, to-code giving every child its place), the z-index falling strictly along the design's order of them. That order
   is read where the code says it: every child's CSS order (to-code writes it where the flow holds one child or none),
   else the flow of two or more as it is laid out (CSS order, then markup). Where neither says it (one child in the flow,
   no CSS order), which way the z-index counts cannot be known: null, read as painted, and said in a note (childOrder),
   never judged by the markup's order, which a part placed absolutely need not follow. Runs in the page as well (passed
   as source); tested by test-from-code.mjs. */
export function stackedFirst(xs) {
  if (xs.some((e) => !e.stack || e.stack.z == null)) return false;
  const all = xs.map((e, i) => [e, i]), inFlow = all.filter(([e]) => !e.stack.out);
  const flow = all.every(([e]) => e.cssOrder != null) ? all : inFlow.length >= 2 ? inFlow : null;
  if (!flow) return all.length >= 2 ? null : false;
  if (flow.length < 2) return false;
  const laid = flow.sort((a, b) => (a[0].cssOrder || 0) - (b[0].cssOrder || 0) || a[1] - b[1]).map(([e]) => e.stack.z);
  return laid.every((z, i) => i === 0 || z < laid[i - 1]);
}

/* A box's children in their order, as the reading numbers them: the reverse of their paint where they say first on top
   (stackedFirst: to-code's z-index counting down from the first, a part placed absolutely among them), two at one
   z-index the later in their laid-out order (CSS order, then markup) on top; else as the browser paints them
   (siblingOrder). `first` says which: true, false, or null where it cannot be known (read as painted; the caller notes
   it). Runs in the page as well (passed as source, with the two it calls); tested by test-from-code.mjs. */
export function childOrder(xs, order = siblingOrder, first = stackedFirst) {
  const f = first(xs), at = (e) => [e.cssOrder || 0, xs.indexOf(e)];
  const later = (a, b) => { const p = at(a), q = at(b); return q[0] - p[0] || q[1] - p[1]; };
  return f ? { first: true, ranked: [...xs].sort((a, b) => b.stack.z - a.stack.z || later(a, b)) } : { first: f, ranked: order(xs) };
}

/* Whether an overflow cuts what a box holds: hidden, clip, scroll or auto, on either axis (CSS Overflow 3: every value
   but visible clips); a contract's `overflow` or a computed one ("visible hidden" on two axes). Runs in the page as well. */
export function clipsOverflow(v) { return /\b(hidden|clip|scroll|auto)\b/.test(String(v ?? '')); }

/* The parts out of the flow under node `n` that can leave it, at any depth: a menu a header opens, placed past the
   header's box, drawn over the header's siblings. One rule for every tree it is asked of (to-code restacked, over the
   contract and the contracts of the components it places; from-code, over the parts the page draws and a placed
   component's own elements), each giving its nodes by `t`: kids(n), out(n) (placed absolutely or fixed), fixed(n)
   (fixed alone; none where the tree cannot say), positioned(n) (a containing block for a part placed absolutely: placed
   itself, or relative; out(n) where the tree cannot say), within(q, n) (q placed wholly inside n, by numbers known:
   unknown is false, so a part of unknown size spills), clips(n) (its overflow, clipsOverflow). A box that clips cuts what
   it holds (CSS Overflow 3), but not a part placed fixed (its containing block the viewport) nor one placed absolutely
   whose containing block lies outside it, no box from the clipping one down to it positioned (CSS 2 §10.1). A part out of
   the flow inside its holder leaves nothing of its own, though one it holds may. `cut`: 0 none above, 1 one a part placed
   absolutely escapes, 2 one only a fixed part escapes. Runs in the page as well (passed as source). */
export function spillingParts(n, t, seen = new Set(), cut = 0) {
  if (seen.has(n)) return [];
  seen.add(n);
  let down = Math.max(cut, t.clips(n) ? 1 : 0);
  if (down === 1 && (t.positioned ? t.positioned(n) : t.out(n))) down = 2;
  const res = [];
  for (const q of t.kids(n)) {
    const out = t.out(q), at = (t.fixed && t.fixed(q)) || (out && down === 1) ? 0 : down;
    if (out && at === 0 && !t.within(q, n)) res.push(q);
    res.push(...spillingParts(q, t, seen, at));
  }
  return res;
}

/* Whether a box in the flow paints with the positioned ones (siblingOrder's `lifted`), in markup order, with no z-index of
   its own: positioned (relative, sticky), or a stacking context of its own (CSS 2 Appendix E; css-color 4 on opacity;
   css-transforms 1 and 2 on transform, translate, rotate, scale; filter-effects on filter and backdrop-filter;
   compositing on isolation and mix-blend-mode; css-will-change). `get` gives a property's value by its CSS name: a
   computed style's (from-code stackOf) or the declarations to-code writes (restacked), one rule for both. Runs in the
   page as well (passed as liftsAloneSource, CSS's own words written into it). */
export const liftsAloneSource = () => `(get) => (${liftsAlone})(get, ${JSON.stringify(CSS_WIDE)})`;
export function liftsAlone(get, wide = CSS_WIDE) {
  const v = (p) => String(get(p) ?? '').trim();
  const said = (p, none) => { const x = v(p); return x !== '' && !none.includes(x) && !wide.includes(x.toLowerCase()); };
  const o = v('opacity');
  return /^(relative|sticky)$/.test(v('position')) || (said('opacity', []) && !(Number.isFinite(+o) && +o >= 1))
    || ['transform', 'translate', 'rotate', 'scale', 'filter', 'backdrop-filter'].some((p) => said(p, ['none'])) || said('isolation', ['auto']) || said('mix-blend-mode', ['normal'])
    || /\b(opacity|transform|translate|rotate|scale|filter|isolation|mix-blend-mode|position)\b/.test(v('will-change'));
}

/* A combination of the design's in a drawing's words, as the round trip compares them: each prop the drawing's of the
   same Figma name and type, its value the same word; the interaction prop's rest is each side's default, whatever its
   word (a reading's `rest` is the design's Enabled: from-code designCombo's own rule). Exact: a name or a value in
   another case is not this one (S2 NG-b, no-guess row 89): it is passed as the design spells it, so a drawing that
   spells it otherwise shows as the difference it is, never matched by a guess. Used by from-code's stackLikeDesign and
   to-figma's roundTrip (here, so a change to the drawer moves no reading from code: eval.mjs readerCode). Tested by
   test-to-figma.mjs and test-rules.mjs. */
export function inWordsOf(library, drawn) {
  const ds = Object.entries(drawn.props || {});
  const nameOf = (lq, k) => { const f = lq.figma || k; return (ds.find(([dk, q]) => (q.figma || dk) === f && q.type === lq.type) || [k])[0]; };
  return (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => {
    const lq = library.props[k], dk = nameOf(lq, k), dq = (drawn.props || {})[dk];
    const rest = lq.role === 'interaction' && dq && dq.role === 'interaction' && v === lq.default;
    return [dk, dq && dq.type === 'enum' && !dq.values.includes(v) && rest ? dq.default : v];
  }));
}

/* An angular gradient stroke all round, outside, one width, as a ring CSS draws exactly (figma-fact:angular-gradient-sweep:
   Figma sweeps clockwise from its second handle, its stops spread over the layer's unit square, a stroke's paint over
   the layer's own box, the last stop blending round the seam into the first). CSS's conic rays are geometric, so the
   conic is drawn on a box `k` = width / height times taller than the ring, where the layer's unit square is square, and
   scaled back by scaleY(1 / k): its angles are then the unit square's. The ring is that box's padding, its widths and
   corners taken `k` times taller so they scale back to the stroke's, the content box masked out (CSS Masking 1
   mask-composite: exclude); padding, not a border, as Chrome snaps a border's width to whole pixels (3.92 drew 3). Each paint a background layer, top first as CSS lists them (Figma's list is bottom up).
   Only a paint whose transform turns (no stretch, no mirror) and whose stops are opaque colours written raw is drawn: a
   token's colour leaves the seam's blend unsaid. Returns { after: [[prop, value]] } for the part's ::after, or
   { unread: [why] }; null where the stroke is not an angular one. Tested by test-to-code.mjs. */
export function angularRingCss(e) {
  const b = e && e.border, paints = b ? (Array.isArray(b.color) ? b.color : [b.color]) : [];
  if (!paints.length || !paints.every((p) => p && typeof p === 'object' && p.type === 'GRADIENT_ANGULAR')) return null;
  const said = (why) => ({ unread: [`border (an angular gradient stroke ${why})`] });
  const sw = b.width, W = e.width, H = e.height, R = Array.isArray(e.radius) ? (e.radius.every((x) => x === e.radius[0]) ? e.radius[0] : null) : e.radius || 0;
  if (b.align !== 'outside' || typeof sw !== 'number' || !(sw > 0) || b.sides || b.dash) return said('other than outside, all round at one width, undashed: only that ring is drawn');
  if (typeof W !== 'number' || typeof H !== 'number' || !(W > 0) || !(H > 0) || typeof R !== 'number') return said('on a box whose size or corners are not one fixed number');
  // (a box that clips what it holds, overflow: hidden, clips its own ::after too, so the ring outside would be cut away)
  if (e.overflow === 'hidden') return said('on a box that clips: its ::after, outside the box, would be clipped away');
  const n = (x) => +x.toFixed(4), k = W / H, hex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const layers = [];
  for (const p of paints) {
    const T = p.transform, st = p.stops;
    if (!Array.isArray(T) || !Array.isArray(st) || !st.length) return said('recorded without its transform or stops');
    const [[a, bb, c], [d, f, g]] = T, det = a * f - bb * d;
    if (!(det > 0) || Math.abs(a - f) > 1e-6 || Math.abs(bb + d) > 1e-6) return said('whose transform stretches or mirrors it, which no conic draws');
    if (p.opacity != null && p.opacity !== 1) return said('at a paint opacity');
    if (!st.every((s) => typeof s.color === 'string' && /^#[0-9a-f]{6}$/i.test(s.color))) return said('a stop of which is a token or translucent: the seam\'s blend is not said');
    if (st.some((s, i) => i && s.position < st[i - 1].position)) return said('whose stops are out of order');
    const inv = (x, y) => [(f * x - bb * y + bb * g - c * f) / det, (-d * x + a * y + c * d - a * g) / det];
    const [cu, cv] = inv(0.5, 0.5), [hx, hy] = inv(1, 0.5), from = (((Math.atan2(hy - cv, hx - cu) * 180) / Math.PI + 90) % 360 + 360) % 360;
    const first = st[0], last = st[st.length - 1], gap = 1 - last.position + first.position;
    const seam = gap > 0 ? hex(rgb(last.color).map((x, i) => x + (rgb(first.color)[i] - x) * ((1 - last.position) / gap))) : null;
    // (a seam stop the writer adds written in degrees, 0deg and 360deg, the paint's own in %: the same place to CSS (CSS
    // Images 4 <angle-percentage> stops), told apart on reading, as a seam stop and a paint's own stop at 0 or 1 in its
    // colour draw the same)
    const stops = [...(seam && first.position > 0 ? [`${seam} 0deg`] : []), ...st.map((s) => `${s.color.toLowerCase()} ${n(s.position * 100)}%`), ...(seam && last.position < 1 ? [`${seam} 360deg`] : [])];
    layers.unshift(`conic-gradient(from ${n(from)}deg at ${n(((cu * W + sw) / (W + 2 * sw)) * 100)}% ${n(((cv * H + sw) / (H + 2 * sw)) * 100)}%, ${stops.join(', ')}) border-box`);
  }
  const out = R > 0 ? R + sw : 0, tall = (H + 2 * sw) * k;
  return { after: [['content', '""'], ['position', 'absolute'], ['left', `${n(-sw)}px`], ['top', `${n(H / 2 - tall / 2)}px`], ['box-sizing', 'border-box'], ['width', `${n(W + 2 * sw)}px`], ['height', `${n(tall)}px`],
    ['padding', `${n(sw * k)}px ${n(sw)}px`], ['border-radius', `${n(out)}px / ${n(out * k)}px`], ['background', layers.join(', ')],
    ['mask', 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)'], ['mask-composite', 'exclude'], ['transform', `scaleY(${n(1 / k)})`], ['pointer-events', 'none']] };
}

/* angularRingCss's ::after read back, as the page computes it ({ image: its background-image, left, top, width, height,
   padLeft, padTop: px numbers, transform: its computed matrix }) on a part `W` x `H`: the stroke's width, outside,
   and each conic layer back to Figma's angular paint (a seam stop the writer added, written 0deg or 360deg, dropped; a
   stop in % the paint's own, Chrome's computed background-image keeping each stop's unit: browser-fact:conic-stop-unit-kept). Null where it is not that ring. Tested by test-from-code.mjs. */
export function angularRingRead(o, W, H) {
  if (!o || !/conic-gradient/.test(o.image || '')) return null;
  const m = String(o.transform || '').match(/^matrix\(([^)]*)\)$/), mm = m && m[1].split(',').map(Number);
  if (!mm || mm[0] !== 1 || mm[1] || mm[2] || !(mm[3] > 0) || mm[4] || mm[5]) return null;
  const k = W / H, sw = o.padLeft;
  if (!(sw > 0) || Math.abs(o.padTop - sw * k) > 0.05 || Math.abs(mm[3] - 1 / k) > 1e-3 || Math.abs(o.left + sw) > 0.05) return null;
  const hex = (c) => { if (c[0] === '#') return c.toLowerCase(); const v = c.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(Number); return '#' + v.map((x) => Math.round(x).toString(16).padStart(2, '0')).join(''); };
  const paints = [];
  for (const L of o.image.match(/conic-gradient\((?:[^()]|\([^()]*\))*\)/g) || []) {
    const c = conicParts(L);
    // (a stop in degrees is a seam stop the writer added, 0deg first or 360deg last, dropped; any other is not its ring)
    if (!c || !c.stops.every((s) => /^(rgba?\([^)]*\)|#[0-9a-f]+)$/i.test(s.color))) return null;
    const stops = c.stops.filter((s, i) => !(s.unit === 'deg' && ((s.at === 0 && i === 0) || (s.at === 360 && i === c.stops.length - 1)))).map((s) => (s.unit === '%' ? { position: +(s.at / 100).toFixed(4), color: hex(s.color) } : null));
    if (!stops.length || stops.some((s) => !s)) return null;
    paints.unshift({ type: 'GRADIENT_ANGULAR', transform: sweepOf(c.from, ((c.x / 100) * (W + 2 * sw) - sw) / W, ((c.y / 100) * (H + 2 * sw) - sw) / H), stops });
  }
  return paints.length ? { color: paints.length === 1 ? paints[0] : paints, width: +sw.toFixed(4), align: 'outside' } : null;
}
