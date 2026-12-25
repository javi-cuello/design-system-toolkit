/*
 * The translation table between the contract and both sides, read in every direction (work in progress: phase 0
 * holds the sizing rows' reading of CSS; css.mjs still writes CSS, and is to read its rows from here).
 *
 * A row reads what CSS means, never what a render measured (CSSOM gives a width as used pixels, so hug and fill are
 * gone from a computed style): the authored declarations of the element and of its parent, as the cascade chose them.
 *
 *   sizeFromCss(axis, own, parent, at) → { value: 'hug' | 'fill' | <authored length or percentage> }, with `lossy` where
 *   the value alone says less than the CSS did, or the CSS is not read and the value is what it was taken for: why, the
 *   CSS value quoted, for the caller to note
 *   axis    'width' | 'height'
 *   own     the element's declarations, { property: value } (inline-size or width, flex, align-self…)
 *   parent  its parent's, the same way ({} for the root)
 *   at      { root }: whether it is the component's outer box; { stretched }: whether what holds its parent stretches it
 *
 * CSS's own rules, cited: a flex item grows along the main axis by flex-grow (css-flexbox-1 §7); across it, an item
 * whose cross size is auto is stretched where align-self (or the parent's align-items, through auto) is stretch or
 * normal (css-flexbox-1 §8.3); a block-level box's auto width fills its container, its auto height is its content's
 * (css2 §10.3.3, §10.6.3); an inline-level box (inline-flex) shrinks to fit.
 */
import { paintsOver } from '../shared/paint-order.mjs';
import { WEIGHTS, faceWeight, weightName, radialOf } from '../parity/values.mjs';
export { radialOf };
import { NUMBER } from './rules-paint.mjs';
export * from './rules-paint.mjs';
import { GLYPH_WORDS, GLYPH_BOX, glyphOnly } from './layers.mjs';
import { CSS_WIDE, cssWide } from '../shared/web-names.mjs';

// a pin, and a size, no longer set: auto, a content keyword, or a CSS-wide keyword that comes to auto (inherit takes the
// parent's, so it is not one)
const TAKEN_BACK = cssWide(['auto'], ['inherit']);
const NO_SIZE = cssWide(['auto', 'fit-content', 'max-content', 'min-content'], ['inherit']);

/* What a sheet to-code writes says that CSS draws nothing of, for from-code to read back: an instance's scale as the design
   holds it (its size is drawn scaled already), and that a box's isolation is the sheet's own stacking (to-code restacked),
   no blend of the design's. Custom properties, as figmaNameProperty's is; one inherits (css-variables-1 §2), so each is
   read off the element's own rules alone (external.mjs authoredOwn). */
export const FIGMA_SCALE = '--figma-scale', FIGMA_STACKS = '--figma-stacks';
// (what code does with an instance's scale, said by the sheet that carries it and by the reading that takes it back)
export const SCALE_UNDRAWN = 'its size here is the scaled one, what it holds is drawn unscaled';
/* Cleared: an instance that clears its component's colour style, stroke, fill or shadow (fillStyle, border, background, shadow) says
   `none` (derive's cleared), as does a layer inside an opened instance that draws no fill where its component's layer
   has one; one row for every side. Figma: the instance's style detached, its strokes or fills none (to-figma). CSS: a
   colour style writes nothing (the contract's background says the colour); a fill cleared is `background: none`, a
   shadow cleared `box-shadow: none` (Figma: its effects emptied); a
   stroke cleared is the channel its component draws one in set back (to-code's override of the component's root:
   unset, or its shadow without the ring); both read back from a placed component drawing none where its component's
   root has one (from-code readCleared). */
export const CLEARED = 'none';
/* The modes part `id` of a drawing (layers.mjs expand) is in, as pins from the furthest part above it to its own, the later
   winning: [{ key, mode, in }], `in` the one collection of the axis it is set on, where several share it (derive's
   `modeIn`). One cleared (CLEARED) is no pin: the part is in its parent's. */
export function modesAt(drawn, id) {
  const pins = [];
  for (let x = id; x && drawn[x]; x = drawn[x].parent) pins.unshift(...pinsOf(drawn[x]));
  return pins;
}
const pinsOf = ({ modes, modeIn }) => Object.entries(modes || {}).filter(([, mode]) => mode !== CLEARED).map(([key, mode]) => ({ key, mode, in: (modeIn || {})[key] }));
/* A drawing's elements, each with the pins it is under (`modesIn`, modesAt), so its tokens are read in those modes and not
   in the page's (tokens.cjs readPinned). One under none is given back as it is. */
export const inModes = (drawn) => Object.fromEntries(Object.entries(drawn).map(([id, e]) => { const modesIn = modesAt(drawn, id); return [id, modesIn.length ? { ...e, modesIn } : e]; }));
/* The pins part `k` is under of what the instance `hid` places (`M`, its component's parts at its props): those above the
   instance, its component's own root's but for a mode the instance clears (derive's modesCleared), the instance's own over them, then
   each part's down to it. */
export function placedModes(anatomy, hid, M, k = 'root') {
  const h = anatomy[hid] || {};
  return [...modesAt(anatomy, h.parent), ...pinsOf(M.root || {}).filter((p) => (h.modes || {})[p.key] !== CLEARED), ...pinsOf(h), ...modesAt({ ...M, root: {} }, k)];
}
/* A source's `value` as asked for the tokens of one part: in the collection the part binds each in, and in the modes it is in. */
export const valueOn = (value, e, pins) => (t) => value(t, ((e && e.collections) || {})[t], pins);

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
  ['space-evenly', 'SPACE_EVENLY', 'space-evenly', []],
  ['space-around', 'SPACE_AROUND', 'space-around', []],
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
/* The one layer inside `hid` of anatomy `a`, where it is a glyph saying no more than its colour (glyphOnly): an icon, which
   code draws as one picture its box scales. */
export const loneGlyph = (a, hid) => {
  const inside = Object.keys(a).filter((k) => k.startsWith(`${hid}/`)), glyph = inside.length === 1 && a[inside[0]].parent === hid ? a[inside[0]] : null;
  return glyph && glyphOnly(glyph) ? glyph : null;
};
/* The same glyph painted with nothing (its fills emptied: a glyph kept hidden behind its swap's other layer), the one
   rule to-code and to-figma's comparison share: instance `hid` of anatomy `a`, of a component the library does not hold
   (`mains`, none given: none held) and placed inside no other instance, whose one layer is such a glyph, saying nothing
   but where it is, inside an instance with no colour of its own. Code colours that instance transparent, which a reading
   reads as no colour; the comparison drops the glyph, the instance saying none on either side. */
export const bareGlyph = (a, hid, mains = null) => {
  const holder = a[hid];
  if (!holder || holder.kind !== 'instance' || holder.background != null || (mains && mains(holder.component, holder.key))) return false;
  for (let p = holder.parent; p; p = (a[p] || {}).parent) if ((a[p] || {}).kind === 'instance') return false;
  const glyph = loneGlyph(a, hid);
  return !!glyph && glyph.background == null && glyph.fillStyle == null;
};
/* Its opacity on the instance: one layer in a group shows at the group's opacity times its own, so the instance's times
   the glyph's, to the three places a reading keeps (from-code: 0.38 by 0.38 is 0.144); the glyph's own where the
   instance has none; undefined where the glyph has none. */
export const heldOpacity = (holder, glyph) => (typeof (glyph || {}).opacity !== 'number' ? undefined : typeof (holder || {}).opacity === 'number' ? +(holder.opacity * glyph.opacity).toFixed(3) : glyph.opacity);

/* Auto layout from an element's authored declarations: flex is Figma's auto layout (figma-handoff), its direction,
   gap, padding, alignment and wrap read as they were written (a token's var() kept, for the caller to name).
   CSS has no gap below 0 (a negative gap is invalid, dropped): its synonym is a negative start margin on every child
   after the first (`pullProp`; to-code has every child say it on its own rule, 0 for the first in the flow and a placed part), which `next`, the second child's declarations, gives back as the gap.
   Code also says it on every child but the last, on the side the flow goes to, which `first`, the first child's
   declarations, gives back; `pulled` is the property it was read from.
   Null where the box does not lay out its children. */
/* Whether a gap is below 0, which no CSS gap says: a number below 0, or a token whose value the project's token build
   gives below 0 in some mode (`names`, the settings' `belowZero`: projects.cjs), or one whose name leads with a number
   below 0 (-4px (…)). A token's name alone is never its value: one called space/negative-100 is read by its value. */
export const belowZero = (g, names = []) => (typeof g === 'number' ? g < 0 : typeof g === 'string' && ((names || []).includes(g) || parseFloat(g) < 0));
export const pullProp = (column) => (column ? 'margin-block-start' : 'margin-inline-start');
export function layoutFromCss(own, next = null, first = null) {
  if (!/flex/.test(word(own.display))) return null;
  const column = /column/.test(word(own['flex-direction']));
  const l = { direction: column ? 'column' : 'row' };
  // (the same axis, its start and end swapped, css-flexbox-1 §5.1: Figma has no reversed direction)
  if (/-reverse$/.test(word(own['flex-direction']))) l.lossy = `flex-direction \`${word(own['flex-direction'])}\`: Figma has no reversed direction, read as ${l.direction}`;
  const both = word(own.gap).match(/(?:[^\s(]+|\([^)]*\))+/g) || [];
  // gap is row-gap then column-gap: along a row the gap between children is the column gap
  const gap = own[column ? 'row-gap' : 'column-gap'] ?? (both.length ? both[column ? 0 : both.length - 1] : null);
  if (gap != null && word(gap) !== 'normal') l.gap = word(gap);
  // (the gap lies between the later child's margin on the side the flow comes from and the earlier one's on the side it goes
  // to, a reversed flow's from the end: css-flexbox-1 §5.1)
  // (a length below 0, or a token or calc(), whose sign is its value's: the caller, which can resolve it, confirms it)
  const back = /-reverse$/.test(word(own['flex-direction'])), start = pullProp(column), end = start.replace('start', 'end'), old = { [start]: column ? 'margin-top' : 'margin-left', [end]: column ? 'margin-bottom' : 'margin-right' };
  const pulls = [[next, back ? end : start], [first, back ? start : end]].map(([d, p]) => [p, word(d && (d[p] ?? d[old[p]]))]).filter(([, v]) => /^-/.test(v) || /^(var|calc)\(/.test(v));
  if (pulls.length && (l.gap == null || /^0(px|rem)?$/.test(l.gap))) {
    if (pulls.length === 1) { l.gap = pulls[0][1]; l.pulled = pulls[0][0]; }
    else l.lossy = [l.lossy, `${pulls.map(([p, v]) => `${p} \`${v}\``).join(' and ')} on the two sides of one gap: no one gap read`].filter(Boolean).join('; ');
  }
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
    // (its gaps, which no other layout of the contract's is read to hold)
    const gaps = [['row-gap', grid.rowGap], ['column-gap', grid.columnGap]].filter(([, v]) => v).map(([p, v]) => `\`${p}: ${v}px\``);
    return { layout: Object.keys(rest).length ? rest : undefined, grid: false, notes: gaps.length ? [`its ${gaps.join(' and ')}: a grid that writes no tracks and no child's lines is not read as one, so its gaps are not read`] : [] };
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
   normal) and one stated as a share of the size that share, `16/150%` (leadingToCss, below), the weight by its DTCG name (parity/values.mjs WEIGHTS), then ` italic` where it slants, then its family
   (`literal 14/20 semibold italic Brand Sans Pro`). The word leads because a style's name may be all the rest
   (`14/20 Regular`): without it that style was taken for values and lost its var(). From Figma, the
   snapshot's own fields (0.82.0 on: fontSize, fontFamily, fontStyle; lineHeight as `16`, `150%` or `auto`); null where
   it holds no size, face or line height, or a weight the table has no name for. A weight code computes that the table has no name
   for is said as its number, which no form parses: the text is then a value no writer can write, said unread. */
export const typeValue = (t) => `literal ${t.size}/${leadingOf(t)} ${t.weight}${t.italic ? ' italic' : ''}${t.family ? ` ${t.family}` : ''}`;
export function typeOfValue(v) {
  const m = /^literal (\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?%?) ([a-z]+)( italic)?(?: (.+))?$/.exec(word(v));
  return m && Object.hasOwn(WEIGHTS, m[3]) ? { size: +m[1], lineHeight: isShare(m[2]) ? m[2] : +m[2], weight: m[3], cssWeight: WEIGHTS[m[3]], italic: !!m[4], family: m[5] } : null;
}
/* A line height or a letter spacing stated as a share of the font size, `N%` in the contract wherever it holds one (the
   string above, a typography's own field, a part's or a run's letterSpacing), as the snapshot words Figma's { value, unit:
   'PERCENT' } (https://developers.figma.com/docs/plugins/api/LineHeight/ and /LetterSpacing/, the second naming the unit
   and not what it is of: the font size, as shared/text-units.js holds it). Never its px: those stand still when the size
   moves, by a mode or by the reader (WCAG 1.4.4, 1.4.12). One form for both: isShare tells it, sharePx is the px it comes
   to at a size, shareFromCss the share an authored value states in one of `units` (each a hundredth or a whole of the
   size). In CSS a line height is a number with no unit, taken of each element's own size and handed on as that number,
   where a percentage hands on the length it came to (CSS Inline 3 §5.1,
   https://www.w3.org/TR/css-inline-3/#line-height-property); a letter spacing is em, of the element's own font size,
   handed on as the length it came to (CSS Text 3 §7.2, https://www.w3.org/TR/css-text-3/#letter-spacing-property), never
   CSS's own percentage, which is of the font's space character
   (https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/letter-spacing). So a value in em or per cent is a share only of a text
   drawn at the size it was taken of (`own`), a length anywhere else; a bare number wherever it is inherited.
   leadingToCss: the CSS value of a line height that is no length, undefined for px. leadingOf: a reading's, its share
   where code stated one (`share`) beside the px it computes. Tested by test-rules.mjs. */
export const isShare = (v) => typeof v === 'string' && /^-?\d+(?:\.\d+)?%$/.test(v);
export const sharePx = (size, v) => (isShare(v) ? (typeof size === 'number' ? +((size * parseFloat(v)) / 100).toFixed(2) : undefined) : v);
const ofSize = (v) => +(parseFloat(v) / 100).toFixed(6);
function shareFromCss(authored, units) {
  const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(%|em)?$/i.exec(word(authored)), unit = m && (m[2] || '').toLowerCase();
  const n = m && units.includes(unit) ? +(m[1] * (unit === '%' ? 1 : 100)).toFixed(2) : 0;
  return n ? `${n}%` : undefined;
}
export const leadingToCss = (v) => (v === 0 ? 'normal' : isShare(v) && parseFloat(v) >= 0 ? String(ofSize(v)) : undefined);
export const leadingFromCss = (authored, own = false) => { const v = shareFromCss(authored, own ? ['', '%', 'em'] : ['']); return v && parseFloat(v) > 0 ? v : undefined; };
export const leadingOf = (t) => t.share ?? t.lineHeight;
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
  const lineHeight = lh === 'auto' ? 0 : isShare(lh) ? parseFloat(lh) > 0 && lh : +lh;
  // (0 is the form's word for Auto, so a height recorded as 0 has none here: null, never Auto)
  return (isShare(lineHeight) || Number.isFinite(lineHeight)) && (lineHeight || lh === 'auto') ? typeValue({ size, lineHeight, weight: weightName(w), italic: slant, family: familyValue(n.fontFamily) }) : null;
}
/* A family as CSS writes it: a keyword bare (CSS Fonts 4 §2.1.2's generic families, and the two system names browsers
   take as keywords), as quoted it names a font of that name; any other quoted. Back, the first family a computed or
   written font-family names, unquoted and unescaped, whatever a quoted one holds. */
export const FAMILY_KEYWORD = /^(serif|sans-serif|monospace|cursive|fantasy|math|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|-apple-system|blinkmacsystemfont)$/i;
// (a font called as a keyword keeps its quotes where the value read has them: Chrome quotes back only the seven serif,
// sans-serif, monospace, cursive, fantasy, math and system-ui, so a quoted "ui-rounded" or "-apple-system" reads bare
// and is written as that keyword; generic(…) is no keyword here, as Chrome refuses the declaration)
/* A font's own name as a contract holds a family (its one string's, or a typography's fontFamily): a name that is also a
   keyword quoted, so that it is never read as the keyword, any other as it is; and back, the name a font is asked for by.
   The one owner of both: derive.cjs writes with the first, every reader that asks for a font uses the second, which runs in
   Figma too (to-figma pluginCode, beside FAMILY_KEYWORD). */
export const familyValue = (name) => (FAMILY_KEYWORD.test(name) ? JSON.stringify(name) : name);
export const familyNamed = (f) => (typeof f === 'string' && /^".*"$/.test(f) && FAMILY_KEYWORD.test(f.slice(1, -1)) ? f.slice(1, -1) : f);
export const familyToCss = (f) => (FAMILY_KEYWORD.test(familyNamed(f)) ? f : JSON.stringify(f));
export function firstFamily(v) {
  const s = word(v), m = /^"((?:\\.|[^"\\])*)"|^'((?:\\.|[^'\\])*)'|^((?:\\.|[^,\\])*)/.exec(s);
  const f = (m[1] ?? m[2] ?? m[3].trim()).replace(/\\(?:([0-9a-f]{1,6}) ?|(.))/gi, (_, hex, ch) => (hex ? String.fromCodePoint(parseInt(hex, 16) || 0xfffd) : ch));
  // (Chrome computes BlinkMacSystemFont as a quoted "system-ui", which is that keyword all the same)
  return (m[1] ?? m[2]) !== undefined && FAMILY_KEYWORD.test(f) && !/^system-ui$/i.test(f) ? familyValue(f) : f;
}

/* Letter spacing where no style gives it: px as a number, a share of the font size as `N%`, which CSS writes as em
   (isShare, above). Read, it is the px computed (spacingFromCss), or the share where the rule that states it wrote em
   (spacingShare, a reading's `tracking`). */
export const spacingToCss = (v) => (isShare(v) ? `${ofSize(v)}em` : undefined);
export const spacingShare = (authored, own = false) => (own ? shareFromCss(authored, ['em']) : undefined);
export function spacingFromCss(computed) {
  const px = +(parseFloat(computed) || 0).toFixed(2);
  return px || undefined;
}
export const spacingFromFigma = (v) => (v == null || v === '' || !parseFloat(v) ? undefined : isShare(String(v)) ? String(v) : +v || undefined);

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

/* A frame's mask as CSS holds it: Figma's cuts the parts after it in their frame (@figma/plugin-typings, isMask), which no CSS
   property does, so each of those is cut to the mask's shape by its own clip-path, in its own box, and the mask paints nothing
   (visibility). Only a VECTOR mask, whose outline alone cuts, on a rectangle or an ellipse, and only parts whose places and
   sizes are numbers, turned none; any other is said on the mask, and then no part is cut, never some of them.
   { <part>: { decl, drawn } | { why } } for the parts of `pid` in one combination `A`. Tested by test-to-code.mjs. */
export function maskCuts(A, pid) {
  const kids = Object.entries(A).filter(([, x]) => x && x.parent === pid), at = kids.findIndex(([, x]) => x.mask);
  if (at < 0) return {};
  const [id, m] = kids[at], after = kids.slice(at + 1), n = (x) => `${+x.toFixed(2)}px`;
  const placed = (x) => x.absolute && [x.absolute.x, x.absolute.y, x.width, x.height].every((v) => typeof v === 'number') && !x.rotation && !x.flip;
  const said = (why) => ({ [id]: { why: `it cuts ${after.map(([k]) => k).join(', ') || 'nothing'}: ${why}` } });
  if (!after.length) return said('no part comes after it');
  if (kids.filter(([, x]) => x.mask).length > 1) return said('several masks in one frame, whose reach no source states');
  if (m.maskType !== 'VECTOR') return said(m.maskType ? `an ${m.maskType} mask cuts by what it paints, not its outline` : 'its kind is not recorded');
  if (m.paths || !placed(m) || !(m.shape === 'ellipse' || m.radius === undefined || typeof m.radius === 'number')) return said('no outline in numbers a clip-path of another part can state');
  const off = after.filter(([, x]) => !placed(x) || x.paths || x.kind === 'instance');
  if (off.length) return said(`${off.map(([k]) => k).join(', ')} has no place and size in numbers, or a clip of its own`);
  const clip = (x) => { const l = m.absolute.x - x.absolute.x, t = m.absolute.y - x.absolute.y;
    return m.shape === 'ellipse' ? `ellipse(${n(m.width / 2)} ${n(m.height / 2)} at ${n(l + m.width / 2)} ${n(t + m.height / 2)})`
      : `inset(${[t, x.width - l - m.width, x.height - t - m.height, l].map(n).join(' ')}${m.radius ? ` round ${n(m.radius)}` : ''})`; };
  return { [id]: { decl: ['visibility', 'hidden'], drawn: true }, ...Object.fromEntries(after.map(([k, x]) => [k, { decl: ['clip-path', clip(x)] }])) };
}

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
const BARE = new RegExp(`^${NUMBER}$`), PERCENT = new RegExp(`^${NUMBER}%$`), DIMENSION = new RegExp(`^${NUMBER}[a-z%]+$`);
// (min(), max() and clamp() beside calc(): CSS Values 4, https://www.w3.org/TR/css-values-4/#comp-func)
const LENGTH = new RegExp(`^(${NUMBER}(px|rem|em)|0|var\\(--[\\w-]+\\)|(?:calc|min|max|clamp)\\(.+\\))$`);
// a size that is a length: LENGTH's, or a number in any other unit but a percentage (50vw, 20ch), never taken as no size
const isLength = (v) => LENGTH.test(v) || (DIMENSION.test(v) && !/%$/.test(v));
/* What of a size the contract has no word for, the value quoted: a share of the viewport (css-values-4 §6.1.2) or of a
   query container (css-conditional-5 §7), whose pixels are one screen's; fit-content(<length>), the content's size up to a
   length (css-sizing-3 §3.2), read as a hug. */
const SHARE = new RegExp(`(?:^|[^\\w-])${NUMBER}(?:[sld]?v|cq)(?:w|h|i|b|min|max)\\b`);
/* A size stated as CSS states one, a contract started in code: a percentage, min-content, max-content, fit-content, or a
   whole fit-content(), calc(), min(), max() or clamp() (https://developer.mozilla.org/en-US/docs/Web/CSS/width). css.mjs
   writes it as it is; any other string on a size is a token's name. */
export const cssSize = (v) => typeof v === 'string' && /^(?:[+-]?(?:\d+\.?\d*|\.\d+)%|(?:min|max|fit)-content|(?:fit-content|calc|min|max|clamp)\(.+\))$/.test(v.trim());
/* A length that is a share of the viewport or a container (50vw, clamp(1rem, 2cqi, 2rem)), said: Figma has no such unit. */
export const shareOf = (css) => (SHARE.test(css) ? `\`${css}\`: a share of the viewport or a container, no fill, hug or pixel size` : undefined);
const sized = (value, css) => ({ value, ...(shareOf(css) ? { lossy: shareOf(css) } : /^fit-content\(/.test(css) && { lossy: `\`${css}\`: the content's size up to that length, read as hug` }) });
const word = (v) => (v == null ? '' : String(v).trim());
const NOTHING = /^0(px|rem|em|%)?$/;
// a size its content gives, whether by a keyword, up to a length, or by stating none
const byContent = (v) => !v || NO_SIZE(v) || /^fit-content\(/.test(v);
// a var() with a fallback: which of the two is the value turns on whether the property is set where the part stands
// (css-variables-1 §3), which is not among the declarations read here
const VAR_OR = /^var\(.+\)$/;
const orElse = (css, named = css) => ({ value: css, lossy: `\`${named}\`: whether that property is set, or its fallback is the value, is not read; read as the px drawn` });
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

/* How far a part of each size along its parent's flow gives way, as css.mjs writes that size: a fill `1 1 0`, a hug or a
   size of its own `none`, 0 0 auto (css-flexbox-1 §7.1.1). test-rules.mjs holds it to css.mjs's own output. */
export const shrinkGiven = (size) => (size === 'fill' ? 1 : 0);
/* A flex item's computed flex-shrink where that is not what its size, as read (`size`), already gives it; else null. A
   default the contract leaves out is its own, what a part with nothing said is drawn as: Figma never shrinks one, so a hug
   is 0. CSS's initial 1 (css-properties.json) is not that default, so on a hug it is stated: left out, the part would be
   written `none` and stop giving way. */
export const shrinkFromCss = (shrink, size) => (shrink === shrinkGiven(size) ? null : shrink);

export function sizeFromCss(axis, own, parent, { root = false, stretched = false } = {}) {
  const inline = axis === 'width';
  const size = word(own[inline ? 'inline-size' : 'block-size'] ?? own[axis]);
  const flexParent = /flex/.test(word(parent.display));
  // along a flex parent's flow, growth and a basis come before the size (css-flexbox-1 §7.2.3, §9.2.3)
  const along = !root && flexParent && inline === !/column/.test(word(parent['flex-direction']));
  if (along) {
    // its values, a var() or calc() with spaces inside kept whole
    const parts = topWords(own.flex);
    // a basis that is a length, not growing: flex: 0 0 24px, or flex: 0 24px
    const basis = word(own['flex-basis']) || (parts.length === 3 ? parts[2] : parts.length === 2 && (isLength(parts[1]) || VAR_OR.test(parts[1]) || /%$/.test(parts[1])) && !BARE.test(parts[1]) ? parts[1] : '');
    // (a zero basis is no size: the item is its content's)
    const based = (isLength(basis) || /%$/.test(basis)) && !NOTHING.test(basis);
    if (grows(own.flex, own['flex-grow'])) {
      const lone = !basis && parts.length === 1 && (isLength(parts[0]) || /%$/.test(parts[0])) && !BARE.test(parts[0]) ? parts[0] : basis;
      // (a basis of auto, stated or left as it is, is the size the part states along the flow: css-flexbox-1 §7.2.1)
      const auto = lone === 'auto' || (!lone && (!parts.length || /^(auto|none|initial)$/.test(word(own.flex))));
      const from = auto && size !== '100%' ? size : lone, named = auto ? [inline ? 'inline-size' : 'block-size', axis].find((p) => own[p] != null) : 'flex-basis';
      return { value: 'fill', ...(!byContent(from) && !/^(content|stretch|100%)$/.test(from) && !NOTHING.test(from) && { lossy: `\`${named}: ${from}\`: the size it grows from, which the contract has no word for beside growth; read as fill` }) };
    }
    // (a share of the parent, the string a contract holds one as: cssSize)
    if (based) return /%$/.test(basis) ? { value: basis } : /%/.test(basis) ? { value: basis, lossy: `\`flex-basis: ${basis}\`: a share of its parent in a sum or within bounds, which is not read; read as the px drawn` } : sized(basis, basis);
    // (and as css.mjs writes that share: a size in per cent that flex says neither grows nor shrinks; the whole of it is a fill)
    if (cssSize(size) && /^[\d.]+%$/.test(size) && size !== '100%' && word(own.flex) === 'none') return { value: size };
    if (VAR_OR.test(basis)) return orElse(basis, `flex-basis: ${basis}`);
    // (a growth or a basis not read: the part taken as one that states none, and that said)
    const grow = word(own['flex-grow']);
    let unread = null;
    if (grow ? !BARE.test(grow) && !TAKEN_BACK(grow) : parts.length && !DIMENSION.test(parts[0]) && !BARE.test(parts[0]) && !/^(none|auto)$/.test(parts[0]) && !TAKEN_BACK(parts[0])) unread = grow ? `flex-grow: ${grow}` : `flex: ${word(own.flex)}`;
    else if (basis && basis !== 'content' && !byContent(basis) && !NOTHING.test(basis)) unread = `flex-basis: ${basis}`;
    if (unread) {
      const { flex, 'flex-grow': _, 'flex-basis': __, ...rest } = own, r = sizeFromCss(axis, rest, parent, { root, stretched });
      return { ...r, lossy: r.lossy ?? `\`${unread}\`: not read; read as ${r.value}` };
    }
  }
  // (a share of the parent within bounds: css-values-4 §10.2)
  if (/^(min|max|clamp)\(/.test(size) && /%/.test(size)) return { value: size, lossy: `\`${size}\`: a share of the parent within bounds, which Figma has no size for; read as the px drawn` };
  if (isLength(size) && !/%/.test(size)) return sized(size, size);
  if (VAR_OR.test(size)) return orElse(size);
  if (/^(fit-content(\(.+\))?|max-content|min-content)$/.test(size)) return sized('hug', size);
  const upSize = word(parent[inline ? 'inline-size' : 'block-size'] ?? parent[axis]);
  // the outer box filling a frame that sets its size (a story's frame at 550 px) is that size: the frame stands where
  // Figma's component sets its own
  // (with no size of its own, only across: a block box's auto width fills, its auto height is its content's)
  if (root && LENGTH.test(upSize) && !/%/.test(upSize) && (/^(100%|stretch)$/.test(size) || (!size && inline && !/^inline/.test(word(own.display))))) return { value: upSize };
  // a share of the parent, alone or in a calc(). A height of a parent whose height is its content's is auto (css2 §10.5)
  // (a definite height comes from the parent's own length or a grid area; a flex row of auto height gives none, and the
  // item does not stretch either: css-flexbox-1 §9.4 stretches one whose height computes to auto, and a percentage stays
  // one, browser-fact:percent-height-resolves); any other is that share, the string a contract holds one as (cssSize), the
  // whole of it a fill. A parent itself sized in per cent has a height only where what holds it has one, which is not
  // among the declarations read here: said, as is one whose height is stated in a way not read. One with none of its own
  // that what holds it stretches has one (`stretched`). `stretch` is the whole of it too (css-sizing-4, stretch-fit
  // sizing), and what it comes to in a parent with no height of its own is not probed: said
  const whole = size === 'stretch', alone = PERCENT.test(size) || whole, inCalc = /^calc\(/.test(size) && /%/.test(size);
  if ((alone || inCalc) && !inline && !stretched && (!isLength(upSize) || /%/.test(upSize)) && !/grid/.test(word(parent.display))) {
    const why = /%/.test(upSize) ? `a share of a parent whose own height is a share, \`${upSize}\`, and whether that one has a height is not read`
      : !byContent(upSize) ? `a share of a parent whose own height is \`${upSize}\`, which is not read` : whole ? 'the height of a parent that states none of its own' : null;
    return { value: 'hug', ...(why && { lossy: `\`${size}\`: ${why}; read as hug` }) };
  }
  if (alone) return { value: whole || parseFloat(size) === 100 ? 'fill' : size };
  // (one in a calc(), and any other size not read, reads as a part that states no size does, below, and that is said; so
  // does a self-alignment by a var(), `by`, where no size is stated)
  const read = (value, by = '') => {
    const why = inCalc ? `\`${size}\`: a share of its parent in a calc(), which is not read` : size && !TAKEN_BACK(size) ? `\`${size}\`: a size that is not read`
      : /\(/.test(by) ? `\`${by}\`: how it is aligned, which is not read` : null;
    return { value, ...(why && { lossy: `${why}; read as ${value}` }) };
  };
  // a grid item with no size of its own is stretched in both axes where its self-alignment is normal or stretch
  // (css-align-3 §6.1, css-grid-1 §11.3)
  if (!root && /grid/.test(word(parent.display))) {
    const self = word(own[inline ? 'justify-self' : 'align-self']) || word(parent[inline ? 'justify-items' : 'align-items']);
    return read(!self || self === 'normal' || self === 'stretch' || self === 'auto' ? 'fill' : 'hug', self);
  }
  // the outer box, or a box in a flow that is not flex: inline-level hugs; block-level fills across, hugs down
  if (root || !flexParent) return read(inline && !/^inline/.test(word(own.display)) ? 'fill' : 'hug');
  if (along) return read('hug');
  const self = word(own['align-self']);
  const align = !self || self === 'auto' ? word(parent['align-items']) : self;
  return read(!align || align === 'normal' || align === 'stretch' ? 'fill' : 'hug', align);
}

/* A box's children in the order they paint, the contract's `order`: `xs` in markup order, each with its CSS order
   (`cssOrder`) and how it stacks (`stack`: from-code stackOf, { out, lifted, z, chain }). The children in the flow keep the
   order the box lays them out in (CSS order, then markup: what their `order` says first is their place); a child out of
   the flow takes its place by paint alone: after the last child in the flow it paints over, as `over` tells it
   (shared/paint-order.mjs paintsOver), from the chain the page gave each, else from the box's own children, which is all a
   sheet states. Out-of-flow children in one place go in paint order. A child in the flow that paints out of its laid-out
   order (positioned before a static sibling) cannot say both: it says its layout. Runs in the page as well (from-code
   passes siblingOrderSource, `over` written into it); to-code draws by it. */
export const siblingOrderSource = () => `(xs) => (${siblingOrder})(xs, ${paintsOver})`;
export function siblingOrder(xs, over = paintsOver) {
  const all = xs.map((e, i) => ({ e, i, s: e.stack || {} })), measured = all.every((x) => x.s.chain);
  const flow = all.filter((x) => !x.s.out).sort((a, b) => (a.e.cssOrder || 0) - (b.e.cssOrder || 0) || a.i - b.i);
  const chain = ({ e, i, s }) => (measured ? s.chain : [{ at: [0], context: true, z: 0, level: 0 },
    { at: [i], ...(!s.out && { order: e.cssOrder || 0 }), ...(s.z != null && { context: true, z: s.z }), ...((s.z != null || s.out || s.lifted) && { lifted: true }), level: 2 }]);
  const under = (a, b) => over(chain(b), chain(a)) === true;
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
   its own: positioned (relative, sticky), or a stacking context of its own. What makes one, by its specification (each under
   https://www.w3.org/TR/): opacity (css-color-4 §transparency); transform (css-transforms-1 §transform-rendering); translate,
   rotate, scale, perspective, transform-style and backface-visibility (css-transforms-2); offset-path, a transform's effects,
   and in Chrome offset-position (motion-1 §offset-path-property); filter (filter-effects-1); backdrop-filter (filter-effects-2); clip-path, mask-image and
   mask-border-source, in Chrome -webkit-mask-box-image-source (css-masking-1); isolation and mix-blend-mode
   (compositing-1); contain, and content-visibility, which contains (css-contain-2); view-transition-name
   (css-view-transitions-1 §named-and-transitioning); -webkit-box-reflect; and any of them named in will-change
   (css-will-change-1 §will-change) or moved by an animation current or in effect (`moved`, by name: web-animations-1
   §side-effects-section). Chrome takes fewer names than properties in each, and on a plain inline box (`inline`) fewer
   again in will-change and no transform, perspective or containment by value (browser-fact:what-makes-a-stacking-context).
   `get` gives a property's value by its CSS name: a computed style's (from-code stackOf) or the declarations to-code writes
   (restacked), one rule for both. Runs in the page as well (passed as liftsAloneSource, CSS's own words written into it). */
export const liftsAloneSource = () => `(get, how) => (${liftsAlone})(get, how, ${JSON.stringify(CSS_WIDE)})`;
export function liftsAlone(get, { inline = false, moved = [] } = {}, wide = CSS_WIDE) {
  const v = (p) => String(get(p) ?? '').trim();
  const said = (none) => (p) => { const x = v(p); return x !== '' && x !== none && !wide.includes(x.toLowerCase()); };
  const o = v('opacity'), named = v('will-change').split(/\s*,\s*/).map((w) => w.replace(/^-?webkit-/, ''));
  // https://www.w3.org/TR/css-masking-1/#the-mask-image, https://www.w3.org/TR/filter-effects-1/#FilterProperty, https://www.w3.org/TR/css-view-transitions-1/#named-and-transitioning
  const anyBox = ['filter', 'backdrop-filter', 'clip-path', 'mask-image', 'mask-border-source', '-webkit-mask-box-image-source', 'view-transition-name'];
  // https://www.w3.org/TR/css-will-change-1/#will-change, and what Chrome takes of it: browser-fact:what-makes-a-stacking-context
  const names = /^(transform|translate|rotate|scale|offset|offset-path|offset-position|perspective|transform-style|box-reflect|contain|position|clip-path|mask|mask-image|mask-box-image|mask-box-image-source|isolation|mix-blend-mode|view-transition-name)$/;
  // https://www.w3.org/TR/web-animations-1/#side-effects-section, and what Chrome takes of it: the same fact
  const animated = /^(opacity|transform|translate|rotate|scale|filter|backdrop-filter|clip-path)$/;
  return /^(relative|sticky)$/.test(v('position')) || (said('')('opacity') && !(Number.isFinite(+o) && +o >= 1))
    || anyBox.some(said('none')) || said('auto')('isolation') || said('normal')('mix-blend-mode')
    || named.some((w) => /^(opacity|filter|backdrop-filter)$/.test(w)) || moved.some((w) => animated.test(w))
    || (!inline && (['transform', 'translate', 'rotate', 'scale', 'offset-path', 'perspective', '-webkit-box-reflect'].some(said('none')) || said('normal')('offset-position') || said('flat')('transform-style') || said('visible')('backface-visibility') || said('visible')('content-visibility')
      || /\b(layout|paint|strict|content)\b/.test(v('contain'))
      || named.some((w) => names.test(w))));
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
