/*
 * tools/parity/schema.mjs — what the differ can judge, part of the
 * design-to-code parity engine (README.md here; the method is
 * skills/design-code-parity).
 *
 * The closed table of assertion kinds and their comparators, and the closed
 * table of props an assertion (and so a waiver key, `Layer.prop`) can name.
 * Closed on purpose: a comparison that can invent a kind can also quietly skip
 * one, and a typo'd prop makes its waiver key unmatchable in silence.
 *
 * Every comparator is `compare(expected, actual, assertion, tolerances)` and
 * answers one question with a boolean, so one assertion is one judged row.
 * Most kinds compare the one prop the probe read; a kind whose question spans
 * the record or the layers says so with `read` (and `reads`, what the probe
 * must read for it, or `core`, the probe's fixed record: a name in `reads` is
 * the CSS property, whatever the fixed record holds by that name), and `show` for how
 * its values print. A `read` that returns SKIP has nothing to ask (a position
 * with no measured ancestor, which is its own `nomatch`).
 * `expected` is already resolved for the tier (never a token name); `actual`
 * is what the probe read. How far apart two values may be is the project's,
 * from `parity.tolerances` in its snapshot.config.json, keyed by kind, and
 * defaults to exact: no project's numbers live here. Two projects wrote these
 * separately, and one judged every number within ±1 — which passes an opacity
 * of 0.4 against 1 and a font size of 13 against 14. A tolerance per kind is
 * what lets a project allow a pixel of box rounding without allowing that.
 */
import { COLOUR, parseColour, parseShadow, parseGradient, parseRadial, splitTop } from './values.mjs';
import { paintsOver } from '../shared/paint-order.mjs';
import CAPABILITIES from '../component-contract/capabilities.json' with { type: 'json' };

/* What a kind's `read` returns when its question has nothing to be asked of:
   the differ reports no row (the reason is a row of its own elsewhere). */
export const SKIP = Symbol('not judged');

/* What a kind's `read` returns when the page does not answer: the differ says why, as it says an expectation it cannot
   state. Never a match, never dropped. */
const unread = (why) => ({ unread: why });

/* A number and its unit: `12px` → [12, 'px']; a bare number has no unit, and
   matches any (one project reads numbers, the other the browser's strings). */
const split = (v) => {
  if (typeof v === 'number') return [v, null];
  const m = /^\s*(-?[\d.]+(?:e-?\d+)?)\s*([a-z%]*)\s*$/i.exec(String(v));
  return m ? [parseFloat(m[1]), m[2]] : [NaN, null];
};
/* Within `tol` of each other, element by element for a list (padding's four
   sides, a radius's four corners). Same unit, or no unit on one side. */
/* CSS Backgrounds 4 §snap-as-a-border-width, as Chrome reports it. */
const BORDER_LIKE = /^border-\w+-width$/;
const ringKind = (prop, drawn) => ({
  reads: [prop, drawn],
  read: ({ record }) => ({ value: record[prop], drawn: record[drawn] }),
  show: (v) => (v && typeof v === 'object' && 'value' in v ? v.value : v),
  off: (e, a) => Math.abs(parseFloat(e) - parseFloat(a && typeof a === 'object' ? a.value : a)),
  compare: (e, a, _, t = {}) => {
    const v = a && typeof a === 'object' && 'value' in a ? a.value : a, how = a && typeof a === 'object' ? a.drawn : undefined;
    return near(e, v, t.strokeWidth) || (how === 'an outline' && near(snapBorder(e), v, t.strokeWidth));
  },
});
export const snapBorder = (v) => {
  const [x, u] = split(v);
  if (!Number.isFinite(x) || (u && u !== 'px') || x <= 0 || Number.isInteger(x)) return v;
  return `${x < 1 ? 1 : Math.floor(x)}px`;
};
export const near = (e, a, tol = 0) => {
  if (Array.isArray(e)) return Array.isArray(a) && e.length <= a.length && e.every((v, i) => near(v, a[i], tol));
  if (typeof e === 'string' && e === a) return true;
  const [x, u] = split(e), [y, w] = split(a);
  return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= tol && (u === null || w === null || u === w);
};

/*
 * Two colours, as a string or a parsed `[r, g, b, a]`. Alpha is compared in
 * the 1/255 steps a browser stores: the library's 0.116 comes back as 0.118,
 * and string equality reported every translucent token as a difference.
 * `tolerances.colour` = `{ channel, alpha }` (0–255 per channel, alpha in
 * alpha units), default exact. Anything unparseable is compared as written,
 * which fails loudly rather than matching by accident.
 */
const sameColour = (e, a, tol = {}) => {
  const x = Array.isArray(e) ? e : parseColour(e), y = Array.isArray(a) ? a : parseColour(a);
  if (!x || !y) return e != null && a != null && String(e).trim() === String(a).trim();
  const q = (v) => Math.round(v * 255);
  return [0, 1, 2].every((i) => Math.abs(x[i] - y[i]) <= (tol.channel || 0))
    && Math.abs(q(x[3]) - q(y[3])) <= (tol.alpha || 0) * 255 + 1e-9;
};

/* One colour as the browser would write it, for an expectation and a report. */
export const css = (rgba) => (rgba ? `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${rgba[3]})` : null);

/* One shadow layer → `inset? r,g,b,a x y blur spread`, so the two spellings
   of the same shadow compare equal; alpha quantised as above. A shadow may
   omit its spread, and the browser always reports four lengths. */
const canonColour = (s) => {
  const c = parseColour(s);
  return c ? `${c[0]},${c[1]},${c[2]},${Math.round(c[3] * 255)}` : String(s).trim();
};
/* Inset layers paint inside the border box and outer ones outside it, so an
   inset never covers an outer one: only the order within each set is drawn
   (item 40 of the 2026-10-02 review — the whole list compared in order failed
   `inset A, outer B` against `outer B, inset A`, which paint the same). */
function canonShadow(value) {
  if (value === undefined || value === null) return String(value);
  const layers = parseShadow(value).map((l) => {
    const found = l.raw.match(COLOUR);
    return { inset: l.inset, text: `${l.inset ? 'inset ' : ''}${found ? canonColour(found[0]) : '?'} ${l.lengths.join(' ')}` };
  });
  return [...layers.filter((l) => !l.inset), ...layers.filter((l) => l.inset)].map((l) => l.text).join(' | ');
}
const canonFilter = (v) => (String(v).match(/[\w-]+\((?:[^()]|\([^()]*\))*\)/g) || [String(v).trim()]).map((f) => (/^drop-shadow\(/.test(f) ? `drop-shadow(${canonShadow(f.slice(12, -1))})` : f.replace(/\s+/g, ' '))).join(' ');
const canonFeatures = (v) => [...String(v).matchAll(/["']([^"']{4})["']\s*(\d+|on|off)?/g)].map(([, tag, n = '1']) => `${tag} ${{ on: 1, off: 0 }[n] ?? Number(n)}`).sort().join(', ');
/*
 * A gradient's stops with every position stated, as CSS Images 3 §3.4.3 fixes
 * the ones left out: the first at 0%, the last at 100%, one before an earlier
 * one's position moved up to it, and a run of unpositioned stops spread evenly
 * between the positioned stops either side. Chrome's computed value for
 * `linear-gradient(red, blue)` states no positions at all, and dropping them
 * judged correct code a difference.
 */
export function stopPositions(stops) {
  const at = stops.map((s) => s.position);
  if (!at.length) return [];
  if (at[0] === null) at[0] = 0;
  if (at[at.length - 1] === null) at[at.length - 1] = Math.max(100, ...at.filter((x) => x !== null));
  for (let i = 1, top = at[0]; i < at.length; i++) if (at[i] !== null) { if (at[i] < top) at[i] = top; top = at[i]; }
  for (let i = 1; i < at.length; i++) {
    if (at[i] !== null) continue;
    let j = i; while (at[j] === null) j++;
    for (let k = i; k < j; k++) at[k] = at[i - 1] + ((at[j] - at[i - 1]) * (k - i + 1)) / (j - i + 1);
    i = j;
  }
  return stops.map((s, i) => ({ ...s, position: +at[i].toFixed(4) }));
}
/* A conic's start, centre and stops, the centre stated where the browser dropped the default and every stop in percent of
   the turn (browser-fact:conic-stop-unit-kept). */
function canonConic(value) {
  const m = /^conic-gradient\(([\s\S]*)\)$/.exec(value.trim());
  if (!m) return null;
  const parts = splitTop(m[1]).map((p) => p.trim()), n = (x) => +(+x).toFixed(2), head = /^(from|at)\s/.test(parts[0]) ? parts.shift() : '';
  const from = /from (-?[\d.]+)deg/.exec(head), at = /at (.+)$/.exec(head);
  return [`from ${n(from ? from[1] : 0)}`, `at ${at ? at[1].replace(/[\d.]+/g, n) : '50% 50%'}`, ...parts.map((p) => {
    const c = p.match(COLOUR);
    return `${c ? canonColour(c[0]) : ''} ${p.replace(COLOUR, '').trim().replace(/(-?[\d.]+)(deg|%)/g, (_, x, u) => `${n(u === 'deg' ? x / 3.6 : x)}%`)}`;
  })].join(' | ');
}
function canonGradient(value) {
  if (typeof value !== 'string') return String(value);
  const conic = canonConic(value);
  if (conic) return conic;
  const g = parseGradient(value);
  if (!g) return value.trim();
  // The angle is stated even where the browser dropped it: `linear-gradient(
  // 180deg, …)` comes back without it, top to bottom being the default.
  return [`${g.angle}deg`, ...stopPositions(g.stops).map((st) => {
    const found = st.raw.match(COLOUR);
    return `${found ? canonColour(found[0]) : st.raw} ${st.position}%`;
  })].join(' | ');
}

/* A radius's eight radii as CSS draws them on box `{ w, h }`: `h1 h2 … / v1
   v2 …`, each side expanded from one to four values, a percentage against its
   own axis, and all scaled down together where corners overrun a side. */
function corners(v, box) {
  const [hs, vs = hs] = String(v).trim().split('/').map((side) => side.trim().split(/\s+/));
  const four = (parts, along) => {
    const n = parts.map((x) => (/%$/.test(x) ? (parseFloat(x) / 100) * along : parseFloat(x)));
    const [tl, tr = tl, br = tl, bl = tr] = n;
    return [tl, tr, br, bl];
  };
  const h = four(hs, box.w), w = four(vs, box.h);
  const f = Math.min(1, box.w / (h[0] + h[1]) || 1, box.w / (h[3] + h[2]) || 1, box.h / (w[0] + w[3]) || 1, box.h / (w[1] + w[2]) || 1);
  return [...h, ...w].map((x) => x * f);
}

// The tracks of a computed list, its line names aside.
const trackList = (v) => String(v).replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/);
const SIDES = ['top', 'right', 'bottom', 'left'];

// The CSS that says how an image fills its box: the properties of capabilities.json's cells that set Figma's scaleMode.
const IMAGE_FIT = [...new Set(CAPABILITIES.filter((c) => c.figma.some((f) => f.field === 'scaleMode')).flatMap((c) => c.css.map((x) => x.property).filter(Boolean)))];

/* How far a hugLength assertion lets the page's size be off: over the design's (`over`), else under. */
export const slackOn = (a, over) => (over ? a.wider ?? a.within : a.within) ?? 0;

export const KINDS = {
  colour: { compare: (e, a, _, t = {}) => sameColour(e, a, t.colour) },
  // A length, or a list of them: `12px`, or a number the probe read.
  length: { compare: (e, a, _, t = {}) => near(e, a, t.length) },
  // Its own kind because a project that allows a pixel of box rounding on
  // `length` must not thereby allow 13 against 14 (exact by default).
  fontSize: { compare: (e, a, _, t = {}) => near(e, a, t.fontSize) },
  // A stroke's width, for the same reason: a pixel of box rounding allowed
  // on `length` passed a 1px border drawn as no border at all.
  // A border or an outline is "snapped as a border width" before Chrome
  // reports it: under 1px is 1px, past it the fraction is dropped (0.5 → 1,
  // 1.5 → 1, measured in Chrome at DPR 1 and 2). So a design's 0.5px stroke
  // drawn as a 0.5px border reads 1px, and was red on correct code (review
  // 2026-10-02 round 3, S7). A ring drawn as a shadow is not snapped, so the
  // width as written still passes; what this cannot tell apart is a 1px ring
  // written where the design draws 0.5 — the browser reports both the same.
  strokeWidth: { compare: (e, a, as = {}, t = {}) => near(e, a, t.strokeWidth)
    || (BORDER_LIKE.test(as.prop || '') && near(snapBorder(e), a, t.strokeWidth)) },
  /* A ring's width, read with how the probe found it drawn (`-ring-drawn`,
     `-inner-ring-drawn`): an outline is snapped as a border is, a shadow's
     spread is reported as written, so the snapped width is accepted for an
     outline only — a 1px shadow ring where the design draws 1.5 was passing
     as snapped (review 2026-10-02, round 4). */
  ringWidth: ringKind('-ring-width', '-ring-drawn'),
  innerRingWidth: ringKind('-inner-ring-width', '-inner-ring-drawn'),
  // Opacity: exact by default; ±1 on a ratio is no comparison at all.
  ratio: { compare: (e, a, _, t = {}) => near(e, a, t.ratio) },
  // focus rings: the outlines in a ring's colour, which the code may fall short of (a ring drawn as a
  // shadow is not an outline) but never pass; an outline in another colour is a stroke, not a ring
  rings: {
    show: (v) => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? v.count : v),
    compare: (e, a, _, t = {}) => (a || []).filter((c) => e.colours.some((x) => sameColour(x, c, t.colour))).length <= e.count,
  },

  /*
   * A length on a HUG or FILL axis, within the slack the adapter derived: a
   * pixel per whole-pixel text box in series along that axis, because Figma
   * sizes a hugging text box to a whole pixel and a browser does not ("Label"
   * in Inter Medium 14 is 37 in the file and 36.28 in Chrome; adapt.mjs
   * `sizeSlack`). A rule's number, carried on the assertion as `within`,
   * never a project's; none where nothing in series hugs text. `wider` is
   * how far over the design's size it may be, where that is not as far as under.
   */
  hugLength: {
    compare: (e, a, asn = {}) => {
      const x = parseFloat(String(e)), y = parseFloat(String(a));
      return Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= slackOn(asn, y > x);
    },
  },

  text: { compare: (e, a) => String(e) === String(a) },

  // A variable font's axes: what font-variation-settings sets, else what the property that sets each one gives; an axis
  // the page sets neither way is no match. Read as the 32-bit number a font holds, so 0.1 written two ways is one value.
  axes: {
    // https://www.w3.org/TR/css-fonts-4/#feature-variation-precedence: font-weight wght, font-stretch wdth, font-style
    // slnt and ital, a slant of the opposite sign
    reads: ['font-variation-settings', 'font-weight', 'font-stretch', 'font-style'],
    read: ({ record: r }) => {
      const turn = /^oblique(?:\s+(-?[\d.]+)deg)?$/.exec(r['font-style'] || ''), num = (v) => (Number.isFinite(parseFloat(v)) ? { v: parseFloat(v) } : null);
      const by = { wght: num(r['font-weight']), wdth: num(r['font-stretch']), slnt: r['font-style'] === 'normal' ? { v: 0 } : turn && turn[1] ? { v: -turn[1] } : null, ital: r['font-style'] === 'normal' || turn ? { v: 0 } : r['font-style'] === 'italic' ? { v: 1 } : null };
      const out = Object.fromEntries(Object.entries(by).filter(([, x]) => x).map(([k, x]) => [k, x.v]));
      for (const [, k, v] of String(r['font-variation-settings'] || '').matchAll(/["']([^"']{4})["']\s+(-?[\d.]+(?:e[-+]?\d+)?)/g)) out[k] = +v;
      return out;
    },
    compare: (e, a) => !!a && Object.entries(e).every(([k, v]) => k in a && Math.fround(a[k]) === Math.fround(v)),
  },

  // A font stack, compared on the family that actually wins: the design names
  // one family, and a fallback stack behind it is correct code.
  family: { compare: (e, a) => e === String(a || '').split(',')[0].trim().replace(/^["']|["']$/g, '') },

  // A box-shadow, layer by layer and in order, whatever either side's
  // spelling: `0px 0px 0px 3px rgb(22 22 22 / 0.116)` against the browser's
  // `rgba(22, 22, 22, 0.116) 0px 0px 0px 3px`.
  shadow: { compare: (e, a) => canonShadow(e) === canonShadow(a) },

  // A filter, function by function in order; a drop shadow's colour comes back first, in the browser's spelling.
  filter: { compare: (e, a) => canonFilter(e) === canonFilter(a) },

  // OpenType features, whatever their order; one with no number is on (css-fonts-4 §6.12).
  features: { compare: (e, a) => canonFeatures(e) === canonFeatures(a) },

  // Whether the element isolates what blends inside it: every stacking context does (compositing-1 §isolation).
  /* An element cut to a mask beside it (css-masking-1): its own clip-path or mask-image. An ancestor's is not in the
     record, so an element with neither is said. A luminance mask is one only where mask-mode says so. */
  masked: {
    // https://www.w3.org/TR/css-masking-1/#the-clip-path, #the-mask-image and #the-mask-mode: the first two cut an
    // element, the third says by what
    reads: ['clip-path', 'mask-image', 'mask-mode'],
    read: ({ record: r }) => {
      const set = (v) => v !== undefined && v !== '' && v !== 'none';
      return set(r['mask-image']) ? (r['mask-mode'] === 'luminance' ? 'LUMINANCE' : 'ALPHA') : set(r['clip-path']) ? 'VECTOR' : unread('a mask beside this layer, where the element has no clip-path or mask-image of its own: an ancestor\'s is not read');
    },
    // (a store from before the type was recorded: that it is cut is all that is asked)
    compare: (e, a) => !/^[A-Z]+$/.test(e) || (e === 'LUMINANCE') === (a === 'LUMINANCE'),
  },
  // How far an element is scaled: its transform's, its scale's and its zoom's together (css-transforms-2 §ctm, css-viewport-1
  // §zoom), and, for a picture drawn to its box (probe.mjs -fills-box), its content box's over the design's box unscaled (`box`, the scaled one).
  scaled: {
    reads: ['transform', 'scale', 'zoom', '-fills-box'],
    read: ({ record: r, assertion: { expected, box } }) => {
      const m = /^matrix\(([^)]*)\)$/.exec(r.transform || ''), [a, b, c, d] = m ? m[1].split(',').map(Number) : [1, 0, 0, 1];
      if (!m && r.transform && r.transform !== 'none') return unread(`a scale inside ${r.transform}`);
      const [sx = 1, sy = sx] = !r.scale || r.scale === 'none' ? [] : r.scale.split(/\s+/).map(Number), z = parseFloat(r.zoom);
      const to = r['-fills-box'];
      if (to !== 'no' && !(to && to.w > 0 && to.h > 0)) return unread('a scale, where whether the element\'s box scales what it draws, and to what size, is not recorded');
      if (to !== 'no' && !box) return unread('the scale of a picture drawn to its box, where its size in the design is not known');
      const [across, down] = to === 'no' ? [1, 1] : [to.w / box.w, to.h / box.h].map((x) => x * expected), grown = Math.sqrt(across * down);
      return near(across, down, 1e-3) ? +(Math.sqrt(Math.abs((a * d - b * c) * sx * sy)) * (Number.isFinite(z) ? z : 1) * grown).toFixed(4) : unread('one scale of a picture drawn to a box of another shape than the design\'s');
    },
    compare: (e, a, _, t = {}) => near(e, a, (t.scaled || 0) + 1e-3),
  },
  // Punctuation hung outside the line (css-text-4 §hanging-punctuation-property); a browser without the property reports nothing.
  hangs: {
    read: ({ record }) => record['hanging-punctuation'] || unread('hanging punctuation, on a browser that has no hanging-punctuation'),
    compare: (e, a) => a.split(/\s+/).includes(e),
  },
  // What only an element's own paragraphs or list items say (probe.mjs -paragraph-gap, -item-gap, -item-position).
  parts: {
    read: ({ record, assertion: a }) => record[a.prop] || unread(`${a.from}, where the element holds no two ${a.prop === '-paragraph-gap' ? 'paragraphs' : 'list items'} to read it from`),
    compare: (e, a, _, t = {}) => (/px$/.test(e) ? near(parseFloat(e), parseFloat(a), (t.length || 0) + 0.01) : e === a),
  },
  /* Which of two overlapping layers is on top, by what stacks each from the root down (shared/paint-order.mjs). `expected`
     is where this layer is beside each earlier one it overlaps. */
  stacked: {
    reads: ['-stack'],
    read: ({ record: r, measured, assertion: a }) => {
      if (!a.over.length) return SKIP; // the bottom one: each layer over it asks
      const lost = a.over.filter((l) => !measured[l]);
      if (lost.length) return unread(`which of ${lost.join(', ')} and this layer is on top, where the first is not measured`);
      const all = a.over.map((l) => paintsOver(measured[l]['-stack'], r['-stack'])), why = all.find((x) => x.unread);
      if (why) return unread(`which of ${a.over.join(', ')} and this layer is on top: ${why.unread}`);
      return all.every(Boolean) ? 'under' : all.some(Boolean) ? 'between' : 'over';
    },
    compare: (e, a) => e === a,
  },
  /* What a layer out of its parent's flow keeps when the parent is another size: its distance from an edge, both, the
     centre's, or its share. The insets are the used ones (CSSOM §resolved-values), with the margins and the translation. */
  pinned: {
    reads: ['position', 'left', 'right', 'top', 'bottom', ...SIDES.map((s) => `margin-${s}`), 'width', 'height', 'transform', 'translate'],
    read: ({ record: r, assertion: a }) => {
      if (!/^(absolute|fixed)$/.test(r.position)) return unread(`the constraint ${a.expected.pin}, where the element is in its parent's flow`);
      const x = a.prop === '-pin-h', [s0, s1] = x ? ['left', 'right'] : ['top', 'bottom'], size = parseFloat(r[x ? 'width' : 'height']);
      const m = /^matrix\(([^)]*)\)$/.exec(r.transform || ''), of = !r.translate || r.translate === 'none' ? '0' : r.translate.split(/\s+(?![^(]*\))/)[x ? 0 : 1] || '0';
      const move = (m ? +m[1].split(',')[x ? 4 : 5] : 0) + (/%$/.test(of) ? (parseFloat(of) / 100) * size : parseFloat(of));
      const near0 = parseFloat(r[s0]) + (parseFloat(r[`margin-${s0}`]) || 0) + move, far = parseFloat(r[s1]) + (parseFloat(r[`margin-${s1}`]) || 0) - move;
      return [near0, far, size].every(Number.isFinite) ? { near: near0, far, size } : unread(`the constraint ${a.expected.pin}, where the element's insets are no lengths`);
    },
    show: (v) => (v && typeof v === 'object' ? `${v.pin ? `${v.pin}: ` : ''}${+v.near.toFixed(2)} before, ${+v.size.toFixed(2)}, ${+v.far.toFixed(2)} after` : v),
    compare: (e, a, _, t = {}) => {
      const tol = (t.position || 0) + 0.01, all = (v) => v.near + v.size + v.far, share = (v, k) => v[k] / all(v);
      if (e.pin === 'SCALE') return ['near', 'size'].every((k) => Math.abs(share(e, k) - share(a, k)) <= 0.005);
      // (Figma's middle is rounded to whole px, up to a half off: figma-fact:centre-follows-rounded-middle)
      if (e.pin === 'CENTER') return near((e.near - e.far) / 2, (a.near - a.far) / 2, tol + 0.5);
      return (e.pin === 'MAX' || near(e.near, a.near, tol)) && (e.pin === 'MIN' || near(e.far, a.far, tol));
    },
  },
  isolated: {
    reads: ['-stack'],
    read: ({ record: r }) => { const own = (r['-stack'] || []).at(-1); return !own ? unread('whether the element isolates what blends inside it, where what stacks it is not recorded') : own.context || own.isolates ? 'isolate' : 'auto'; },
    compare: (e, a) => e === a,
  },

  // How an image fills its box: a background's size, repeat and place, or an img's object-fit. An element that paints no
  // image of its own is said: its image may be a child element's, which this record does not hold.
  imageFit: {
    core: true, // (whether the element is an img: its `src`, among the record's attributes)
    reads: ['background-image', ...IMAGE_FIT],
    read: ({ record: r }) => (/url\(|image-set\(/.test(r['background-image'] || '') ? { size: r['background-size'], repeat: r['background-repeat'], position: r['background-position'] } : r.attrs && r.attrs.src !== undefined ? { fit: r['object-fit'] } : unread('an image fill, where the element draws no image itself: a child element\'s is not read')),
    show: (v) => (v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => `${k} ${Array.isArray(x) ? x.map((y) => (y === null ? 'any' : `${y}%`)).join(' ') : x}`).join(', ') : v),
    compare: (e, a) => {
      if (e.repeat) return a.repeat === e.repeat;
      if (e.fit) return (a.fit || a.size) === e.fit;
      const of = (v) => String(v || '').split(/\s+/).map((x) => (/^-?[\d.]+%$/.test(x) ? parseFloat(x) : NaN));
      const meets = (want, got) => want.every((x, i) => x === null || Math.abs(x - got[i]) <= 0.5);
      return a.fit === undefined && meets(e.size, of(a.size)) && meets(e.position, of(a.position));
    },
  },

  // The axes an element scrolls on: `auto` and `scroll` do, `hidden`, `clip` and `visible` do not (css-overflow-3).
  scrolls: {
    reads: ['overflow-x', 'overflow-y'],
    read: ({ record: r }) => ['x', 'y'].filter((k) => /^(auto|scroll)$/.test(r[`overflow-${k}`])).join(' ') || 'none',
    compare: (e, a) => e === a,
  },

  // How lines break (css-text-4 text-wrap-style)
  wrapStyle: { reads: ['text-wrap-style'], read: ({ record: r }) => r['text-wrap-style'], compare: (e, a) => e === a },

  // A ratio, whatever its terms: 16 / 9 is 32 / 18. `auto` alone states none.
  aspect: {
    compare: (e, a) => {
      const of = (v) => { const m = /([\d.]+)(?:\s*\/\s*([\d.]+))?\s*$/.exec(String(v)); return m ? m[1] / (m[2] || 1) : NaN; };
      return Math.abs(of(e) / of(a) - 1) <= 1e-4;
    },
  },

  /* A grid's tracks: a computed list is in px, so a FIXED track is compared by its size, FLEX tracks by the share each
     takes of the first, and a HUG one is counted, its size being its content's. Where the page holds more or fewer than
     Figma along the axis its content fills (probe.mjs -tracks), the tracks its template sizes are compared so, and each
     of Figma's after them by the size the sheet gives any other track (grid-auto-rows, css-grid-1 §7.6). A track no item
     stands on is made by an area or a line the sheet states, not by content, so a list with one is compared whole. */
  tracks: {
    reads: ['grid-template-columns', 'grid-template-rows', '-tracks'],
    read: ({ record: r, assertion: { prop, expected } }) => {
      const list = trackList(r[prop]), axis = /columns$/.test(prop) ? 'column' : 'row', m = r['-tracks'] && r['-tracks'][axis];
      if (list.length === expected.length || !list.every((x) => /px$/.test(x)) || (m && (!m.grows || m.empty > 0))) return r[prop];
      const why = !m ? 'how many its template sizes is not recorded' : m.written === null ? 'its template leaves their count to the browser' : m.before ? 'it may have some before its first line' : m.empty !== 0 ? 'which of them hold an item is not told' : expected.slice(m.written).some((x) => x.type === 'FLEX') ? 'Figma shares out one the page\'s content makes' : null;
      return why ? unread(`a grid's ${axis}s, ${list.length} on the page and ${expected.length} in Figma, where ${why}`) : { list, written: m.written, auto: m.auto };
    },
    show: (v) => (v && v.list ? v.list.join(' ') : Array.isArray(v) ? v.map((t) => (t.type === 'FIXED' ? `${t.value}px` : t.type === 'FLEX' ? `${t.value}fr` : 'fit-content')).join(' ') : v),
    compare: (all, a, _, t = {}) => {
      const cut = Boolean(a && a.list), e = cut ? all.slice(0, a.written) : all, got = cut ? a.list.slice(0, a.written) : trackList(a);
      const made = cut ? all.slice(a.written).map((x, i) => [x, a.auto[i % a.auto.length]]) : [];
      if (!made.every(([x, by]) => (x.type === 'FIXED' ? /px$/.test(by) && near(`${x.value}px`, by, t.length) : /^(auto|min-content|max-content)$/.test(by)))) return false;
      if (got.length !== e.length || !got.every((x) => /^[\d.]+px$/.test(x))) return false;
      const px = got.map(parseFloat), i0 = e.findIndex((x) => x.type === 'FLEX' && x.value > 0);
      return e.every((x, i) => (x.type === 'FIXED' ? near(`${x.value}px`, got[i], t.length) : x.type !== 'FLEX' || i0 < 0 || Math.abs(px[i] - (px[i0] * x.value) / e[i0].value) <= 0.1));
    },
  },

  // The line a cell starts at and how many tracks it spans, as the sheet says them or as the browser places it
  // (probe.mjs -cell, shared/page-place.mjs gridCell); where neither says, why.
  gridLine: {
    // https://www.w3.org/TR/css-grid-1/#line-placement
    reads: ['-cell'],
    read: ({ record, assertion: { prop } }) => {
      const at = (record['-cell'] || {})[prop.split('-')[1]] || { unread: 'the probe reads no cell of it' };
      return at.unread ? unread(`the ${prop.split('-')[1]} it stands on, where ${at.unread}`) : at;
    },
    show: (v) => `${v.start} / span ${v.span}`,
    compare: (e, a) => a.start === e.start && a.span === e.span,
  },

  // A layer's place in its cell; one that fills it is stretched, which `auto` and `normal` do where no size is set.
  selfAlign: {
    compare: (e, a) => {
      const v = String(a).replace(/^(flex|self)-/, '');
      return e === v || (e === 'stretch' && /^(auto|normal)$/.test(v));
    },
  },

  /*
   * A gradient: its direction and its stops in order, `expected` as
   * `{ transform, stops: [{ colour, position }] }` (position in percent along
   * Figma's gradient) or, for an axis-aligned one recorded without its
   * transform, `{ angle, stops }`, against the rendered background-image and
   * the box it fills.
   *
   * Figma's colour at a point (u, v) of the layer's unit square is
   * t = a·u + b·v + c, the first row of the paint's transform. On a w×h box
   * that runs along (a/w, b/h), so the CSS angle is atan2(a/w, −b/h). CSS
   * stretches its gradient line from corner to corner, so a stop at t falls at
   * (t − t₀)/(t₁ − t₀) of it, t₀ and t₁ the least and greatest t at the four
   * corners. A corner keyword (`to right bottom`) is resolved on the box as
   * CSS resolves it: perpendicular to the diagonal through the other two
   * corners. An axis-aligned angle is the same on every box.
   *
   * A stop at alpha 0 on both sides is the same stop whatever its channels:
   * CSS interpolates premultiplied, so a transparent stop has no colour of
   * its own. Positions within `tolerances.gradientStops` percent. A string
   * `expected` is compared as one canonical gradient.
   */
  gradient: {
    reads: ['background-image', 'width', 'height'],
    read: ({ record }) => ({ image: record['background-image'], w: parseFloat(record.width), h: parseFloat(record.height) }),
    show: (v) => {
      if (!v || typeof v !== 'object') return v;
      if (v.image !== undefined) return v.image;
      if (v.radial) return `radial-gradient(${v.radial.rx}% ${v.radial.ry}% at ${v.radial.x}% ${v.radial.y}%, ${v.stops.map((st) => `${st.colour} ${st.position}%`).join(', ')})`;
      const head = v.transform ? `transform ${JSON.stringify(v.transform[0])}` : `${v.angle}deg`;
      return `linear-gradient(${head}, ${v.stops.map((st) => `${st.colour} ${st.position}%`).join(', ')})`;
    },
    compare: (e, a, _, t = {}) => {
      const image = a && typeof a === 'object' ? a.image : a;
      if (typeof e === 'string') return canonGradient(e) === canonGradient(image);
      // a radial one: its ellipse, centre and radii in percentages of the box, each within half a percent, and its stops
      if (e && e.radial) {
        const r = parseRadial(image);
        if (!r || !Array.isArray(e.stops) || r.stops.length !== e.stops.length) return false;
        if (['rx', 'ry', 'x', 'y'].some((k) => Math.abs(r[k] - e.radial[k]) > 0.5)) return false;
        return e.stops.every((st, i) => { const want = parseColour(st.colour), got = r.stops[i].colour; return !!want && !!got && sameColour(want, got, t.colour) && Math.abs(st.position - r.stops[i].position) <= (t.gradientStops || 0) + 1e-6; });
      }
      const g = parseGradient(image);
      if (!g || !e || !Array.isArray(e.stops)) return false;
      const w = a && Number.isFinite(a.w) && a.w > 0 ? a.w : null, h = a && Number.isFinite(a.h) && a.h > 0 ? a.h : null;
      const deg = (x) => (((x % 360) + 360) % 360);
      const apart = (x, y) => Math.min(Math.abs(deg(x) - deg(y)), 360 - Math.abs(deg(x) - deg(y)));
      const atan = (y, x) => (Math.atan2(y, x) * 180) / Math.PI;
      const EDGES = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 };
      const CORNERS = { right: 1, left: -1, top: -1, bottom: 1 };
      let have = g.angle;
      if (typeof have === 'string') {
        if (have in EDGES) have = EDGES[have];
        else {
          const words = have.replace(/^to\s+/, '').split(/\s+/);
          const x = words.map((k) => (k === 'right' || k === 'left' ? CORNERS[k] : 0)).find(Boolean);
          const y = words.map((k) => (k === 'top' || k === 'bottom' ? CORNERS[k] : 0)).find(Boolean);
          if (!x || !y || !w || !h) return false;
          have = atan(x * h, -y * w);
        }
      }
      let want, at = (p) => p;
      if (Array.isArray(e.transform)) {
        if (!w || !h) return false;
        const [ta, tb, tc] = e.transform[0];
        want = atan(ta / w, -tb / h);
        const corners = [0, 1].flatMap((u) => [0, 1].map((v) => ta * u + tb * v + tc));
        const t0 = Math.min(...corners), t1 = Math.max(...corners);
        at = (p) => ((p / 100 - t0) / (t1 - t0)) * 100;
      } else want = e.angle;
      if (apart(want, have) > 0.5) return false;
      const stops = stopPositions(g.stops);
      const clear = (x, y) => x && y && x[3] === 0 && y[3] === 0;
      return stops.length === e.stops.length && e.stops.every((st, i) => {
        const wantColour = parseColour(st.colour), got = stops[i].colour;
        return !!wantColour && !!got && (clear(wantColour, got) || sameColour(wantColour, got, t.colour))
          && Math.abs(at(st.position) - stops[i].position) <= (t.gradientStops || 0) + 1e-6;
      });
    },
  },

  /*
   * A corner radius, as CSS draws it: corners that together overrun a side
   * are scaled down until they fit (Backgrounds 3 §5.5), so 999px on a
   * 44-high pill is 22. A percentage resolves per axis — the horizontal
   * radius against the width, the vertical against the height — so `50%` on
   * an 80×44 box is a 40×22 ellipse, not the 22 pill Figma's 999 draws (item
   * 14 of the 2026-10-02 review). Each corner is compared as its two radii,
   * both sides scaled against the box the browser drew, within
   * `tolerances.length`. Reads the box too.
   */
  radius: {
    reads: ['border-radius', 'width', 'height'],
    read: ({ record }) => ({ r: record['border-radius'], w: parseFloat(record.width), h: parseFloat(record.height) }),
    show: (v) => (v && typeof v === 'object' ? `${v.r} on ${v.w}×${v.h}` : v),
    compare: (e, a, _, t = {}) => {
      if (!a || !Number.isFinite(a.w) || !Number.isFinite(a.h)) return near(e, a && a.r, t.length);
      const x = corners(e, a), y = corners(a.r, a);
      return x.every((v, i) => Number.isFinite(v) && Number.isFinite(y[i]) && Math.abs(v - y[i]) <= (t.length || 0));
    },
    // how far a waiver must reach: the largest difference of any one corner's radius, as drawn
    off: (e, a) => {
      if (!a || !Number.isFinite(a.w) || !Number.isFinite(a.h)) return Math.abs(parseFloat(e) - parseFloat(a && a.r));
      const x = corners(e, a), y = corners(a.r, a);
      return Math.max(...x.map((v, i) => Math.abs(v - y[i])));
    },
  },

  /*
   * Where a layer sits against its nearest measured ancestor, in px, from the
   * probe's fixed record (`core`). `chain` lists the mapped ancestors nearest
   * first, each with the offset of the unmapped layers between; the first one
   * measured, and not the same element, is the one judged against, on the
   * axis its layout leaves free. A layer with nothing measured to sit in
   * (that ancestor is its own `nomatch`), or on the axis the ancestor's
   * layout decides, is not judged.
   */
  position: {
    core: true,
    reads: [],
    read: ({ record, measured, assertion }) => {
      const pick = assertion.chain.map((link) => ({ link, p: measured[link.layer] })).find((x) => x.p);
      if (!pick || record.self === pick.p.self) return SKIP;
      const layout = assertion.absolute ? 'NONE' : (pick.link.layout || 'NONE');
      const x = assertion.prop === '-x';
      if (layout === (x ? 'HORIZONTAL' : 'VERTICAL')) return SKIP;
      // where it sits in the design's terms: the unmapped layers' offsets
      // between are the design's, not the code's to reproduce one by one
      return Math.round(x ? record.left - pick.p.left : record.top - pick.p.top) - pick.link.off[x ? 'x' : 'y'];
    },
    compare: (e, a, _, t = {}) => near(e, a, t.position),
  },

  // A turn in degrees, against the computed `rotate` (`none`, `180deg`). Figma's turns counter-clockwise on screen (the
  // Plugin API: atan2(-m10, m00), y down) and CSS's clockwise: Figma's 90 is rotate: -90deg.
  rotation: {
    compare: (e, a) => {
      const norm = (d) => ((Math.round(d) % 360) + 360) % 360;
      return norm(e) === norm(-(a === 'none' || a === undefined ? 0 : parseFloat(a)));
    },
    // the shorter way round, in degrees: 350 against 10 is 20 apart
    off: (e, a) => {
      const d = Math.abs(parseFloat(e) + (a === 'none' || a === undefined ? 0 : parseFloat(a))) % 360;
      return Math.min(d, 360 - d);
    },
  },

  /*
   * An attribute an instance prop sets, from the probe's fixed record:
   * `{ mode: 'value', want }` its value, `{ mode: 'flag', want: 'set'|'unset' }`
   * present or not, `{ mode: 'off-only', want: 'unset' }` absent. Selected and
   * Checked live on the control, so a checked input in the element sets them;
   * and a link's selected state is ARIA's — `aria-current` (any value but
   * `false`) or `aria-selected="true"` — so a navigation item that marks the
   * page it is on is read as selected (one project's 100 rows read "unset"
   * while every link carried aria-current, 2026-10-03).
   */
  attr: {
    core: true,
    reads: [],
    read: ({ record, assertion }) => {
      const name = assertion.prop.slice('-attr:'.length);
      const attrs = record.attrs || {};
      const aria = name === 'selected' && ((attrs['aria-current'] !== undefined && attrs['aria-current'] !== 'false') || attrs['aria-selected'] === 'true');
      const set = name in attrs || (/^(selected|checked)$/.test(name) && !!attrs.__checked) || aria;
      return assertion.expected.mode === 'value' ? (attrs[name] === undefined ? 'no attribute' : attrs[name]) : set ? 'set' : 'unset';
    },
    show: (v) => (v && typeof v === 'object' ? v.want : v),
    compare: (e, a) => e.want === a,
  },

  // Which glyph an instance swap places: the `data-name` of the library
  // element `tag` (or any of a list: an icon and a graphic are both swaps)
  // the probe's record lists among the children. A swap whose
  // glyph is not drawn at all (the boolean that shows it is off) is not judged.
  swap: {
    core: true,
    reads: [],
    read: ({ record, assertion }) => {
      const icons = (record.children || []).filter((k) => [].concat(assertion.tag).includes(k.tag)).map((k) => k.icon).filter(Boolean);
      // a swap whose glyph the design does not draw (its boolean is off) has
      // nothing to show; one it draws and the page does not is a difference
      return icons.length ? icons.join(' ') : assertion.drawn === false ? SKIP : 'none';
    },
    compare: (e, a) => String(a).split(' ').includes(e),
  },

  /*
   * The library instances a layer holds, outermost and in order, labels
   * where the design names one. An instance a different mapped layer holds
   * is that layer's; one inside another library instance is part of it.
   */
  children: {
    core: true,
    reads: [],
    read: ({ record, measured, doc, assertion }) => {
      const library = new Set(assertion.library);
      const claimed = new Set(Object.entries(measured).flatMap(([o, g]) => (o !== doc.layer && g && g.anc && g.anc.includes(record.self) ? (g.children || []).map((k) => k.idx) : [])));
      return (record.children || []).filter((k) => library.has(k.tag) && !claimed.has(k.idx) && !k.ancestors.some((x) => library.has(x))).map((k) => ({ tag: k.tag, label: k.text }));
    },
    show: (v) => (Array.isArray(v) ? v.map((k) => k.tag + (k.label ? `(${k.label})` : '')).join(' ') || 'none' : v),
    compare: (e, a) => Array.isArray(a) && e.length === a.length && e.every((w, i) => w.tag === a[i].tag && (!w.label || a[i].label === w.label)),
  },

  // `text-align: left` and the initial `start` are one alignment in a
  // left-to-right document.
  textAlign: {
    compare: (e, a) => {
      const same = (v) => ({ left: 'start', right: 'end' }[v] || v);
      return same(e) === same(a);
    },
  },

  // Figma clips or it does not; CSS answers per axis (`hidden auto`), and an
  // element that scrolls its overflow still clips what the design clipped.
  overflow: {
    compare: (e, a) => {
      const clips = (v) => String(v).trim().split(/\s+/).every((x) => x !== 'visible');
      return e === a || (e === 'hidden' && clips(a));
    },
  },

  /*
   * A flex alignment, judged where the children are: the design's axis
   * (`axis`, h or v) read off the children's boxes (the probe's `-place-*`),
   * each child for `align-items` and the run for `justify-content`, so the
   * same placement made another way — auto margins, a row justified where
   * the design has a column aligned — is the same placement. The computed
   * property answers where the boxes cannot (no free space, a baseline).
   * "The default" has several spellings: Figma's MIN is the initial value,
   * and a browser reports an unset one as `normal`.
   */
  alignment: {
    reads: ['-place-h', '-place-v', 'align-items', 'justify-content'],
    read: ({ record, assertion }) => {
      const placed = assertion.axis && assertion.expected !== 'baseline' ? record[`-place-${assertion.axis}`] : null;
      const v = placed && (assertion.prop === 'align-items' ? placed.items : placed.run);
      return v || record[assertion.prop];
    },
    compare: (e, a) => {
      // a text's lines fill its box: no room to align, whatever the design says
      if (a === 'filled') return true;
      const DEFAULTS = new Set(['normal', 'flex-start', 'start', 'stretch']);
      if (DEFAULTS.has(e) && DEFAULTS.has(a)) return true;
      const same = { 'flex-end': 'end', end: 'flex-end' };
      return e === a || same[e] === a || same[a] === e;
    },
  },
};

/*
 * Every prop an assertion can name: a CSS property, or a named question the
 * probe answers (`-stacking`: which way the children run; `-clipped`: text cut
 * by its box; `-ring-width`, `-ring-offset`, `-ring-color`, `-ring-radius`: a ring as drawn,
 * outline or spread shadow; `-inner-ring-width`, `-inner-ring-color`: a ring
 * drawn inside the box, inset shadow or inward outline; `-rings`: the colour
 * of each outline the box and what it holds draw; `-present`: a layer this variant does not draw,
 * rendered anyway; `-stroke`: whether the element draws an edge at all;
 * `-max-lines`, `-truncate`: how text is cut on purpose; `-text`: the words;
 * `-flip`: the axis the element is mirrored on, from its transform and scale),
 * or a kind reads it off the probe's fixed record (`-x`, `-y`, `-children`,
 * `-attr:<name>` for an attribute an instance prop sets, `-swap:<prop>` for
 * the glyph a swap places). What the probe reads is tools/parity/probe.mjs.
 * Which CSS properties parity compares is our choice; each is one CSS has, by
 * https://www.w3.org/Style/CSS/all-properties.en.html (test-schema.mjs holds
 * them to css-properties.json).
 */
export const PROPS = new Set([
  ...SIDES.flatMap((s) => [`padding-${s}`, `border-${s}-width`, `border-${s}-color`]),
  'row-gap', 'column-gap', 'justify-content', 'align-items', 'flex-wrap', 'overflow',
  'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height', 'border-radius',
  'background-color', 'background-image', 'border-image-source', 'color', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'opacity', 'box-shadow',
  'font-family', 'font-size', 'font-weight', 'font-variation-settings', 'line-height', 'letter-spacing', 'text-align',
  'text-transform', 'font-variant-caps', 'text-decoration-line', 'mix-blend-mode', ...SIDES.map((x) => `border-${x}-style`), 'rotate', 'filter', 'backdrop-filter',
  'margin-top', 'margin-left', 'align-content', 'aspect-ratio', 'text-shadow', 'grid-template-columns', 'grid-template-rows', 'grid-auto-flow', 'grid-auto-rows',
  'grid-row-start', 'grid-column-start', 'justify-self', 'align-self', 'text-decoration-style', 'text-underline-offset', 'text-decoration-thickness', 'text-decoration-color',
  'text-decoration-skip-ink', 'text-indent', 'text-box-trim', 'text-box-edge', 'font-feature-settings',
  '-stacking', '-clipped', '-present', '-ring-width', '-ring-offset', '-ring-color', '-ring-radius', '-ring-drawn', '-inner-ring-width', '-inner-ring-color', '-inner-ring-drawn', '-rings', '-stroke',
  '-max-lines', '-truncate', '-text', '-x', '-y', '-children', '-flip', '-isolated', '-image-fit', '-shadow-behind', '-scrolls', '-wrap-style',
  '-masked', '-scale', 'hanging-punctuation', '-paragraph-gap', '-item-gap', '-item-position', '-on-top', '-pin-h', '-pin-v', 'font-style', 'position',
]);

export const isProp = (p) => PROPS.has(p) || /^-attr:[a-z0-9-]+$|^-swap:[a-z0-9-]+$/.test(p);

/* A gradient stroke's paint, judged as a fill's gradient is (above), read off border-image-source: the one CSS channel
   that paints a gradient edge (the contract's css.mjs draws a gradient stroke so). */
KINDS.borderGradient = { ...KINDS.gradient, reads: ['border-image-source', 'width', 'height'], read: ({ record }) => ({ image: record['border-image-source'], w: parseFloat(record.width), h: parseFloat(record.height) }) };
