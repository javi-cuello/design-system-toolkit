/* Each word of the table on Figma's side, both ways (stage-0-m2-button.md step 6): `put` turns a contract value into the
   Plugin API's fields of the row's `figma`, `get` turns those fields back into the contract's value. A value with no
   Figma form, or fields that could have come from more than one value, answer { why }: never filled, never chosen
   (toolkit-standard §D 15). The writer (write/figma.mjs) and the reader (read/figma.mjs) both ask here, so the two ways are
   one owner's. Field names and shapes are the Plugin API's own, @figma/plugin-typings 1.142.0 (plugin-api.d.ts, the version
   losses.mjs reads): Paint and SolidPaint, DropShadowEffect (:4351), LineHeight (:5513), LetterSpacing, and the fields a
   variable binds, VariableBindableNodeField (:6968, cornerRadius among them) and VariableBindableTextField (:6996). */
import { TOKEN_REF } from './contract.mjs';

/* A token's variable: its path, its steps joined by `/`, Figma's group separator (REFERENCE.md, Figma's words). */
export const variableOf = (token) => token.split('.').join('/');
export const tokenOf = (variable) => variable.split('/').join('.');
/* The scope a number variable bound to a field is given (VariableScope, plugin-api.d.ts:11741), for the bindable
   fields whose number Figma documents as pixels (https://developers.figma.com/docs/plugins/api/VariableScope and each
   field's page under https://developers.figma.com/docs/plugins/api/node-properties/): a choice of our own among those
   names. A FLOAT variable is read as a length in px only where every scope it holds is one of these; any other scope,
   ALL_SCOPES or none says no unit, and the token is a named loss. */
export const SIZE_SCOPE = {
  cornerRadius: 'CORNER_RADIUS', topLeftRadius: 'CORNER_RADIUS', topRightRadius: 'CORNER_RADIUS', bottomLeftRadius: 'CORNER_RADIUS', bottomRightRadius: 'CORNER_RADIUS',
  width: 'WIDTH_HEIGHT', height: 'WIDTH_HEIGHT', minWidth: 'WIDTH_HEIGHT', maxWidth: 'WIDTH_HEIGHT', minHeight: 'WIDTH_HEIGHT', maxHeight: 'WIDTH_HEIGHT',
  itemSpacing: 'GAP', counterAxisSpacing: 'GAP', paddingTop: 'GAP', paddingBottom: 'GAP', paddingLeft: 'GAP', paddingRight: 'GAP',
  strokeWeight: 'STROKE_FLOAT', fontSize: 'FONT_SIZE',
};
const SIZE_SCOPES = new Set(Object.values(SIZE_SCOPE));
/* A FLOAT variable's scopes say it is a size in px: true, or the why it is not. */
export const sizeInPx = (scopes) => (Array.isArray(scopes) && scopes.length && scopes.every((s) => SIZE_SCOPES.has(s)) ? true
  : `its scopes (${(scopes || []).join(', ') || 'none'}) name no size, so Figma never says the number is in px`);
/* A whole value that is one token, `{a.b}`, or null. */
export const wholeToken = (v) => { const m = /^\{([^{}]+)\}$/.exec(String(v).trim()); return m ? m[1] : null; };
/* A length in px, or 0 written bare (css-values-4 §6.1: a zero length may drop its unit); null where it is neither. */
export function lengthOf(v) {
  const s = String(v).trim();
  if (s === '0') return 0;
  const m = /^(-?\d*\.?\d+)px$/.exec(s);
  return m ? Number(m[1]) : null;
}
/* A number as Figma gives it back: Figma keeps its number fields as 32-bit floats (0.2 set reads back
   0.20000000298023224, trips.json), so a number read is written as the shortest decimal whose 32-bit float
   (Math.fround, ECMA-262 §21.3.2.17) is the one Figma holds, 1 to 17 significant digits (toPrecision's range, §21.1.3.5,
   17 being enough for any double): 0.2 reads "0.2", 7.1 reads "7.1". A value put whose word this is not comes back
   as this word, and the writer names the difference. */
function float32Word(n) {
  const t = Math.fround(n);
  for (let p = 1; p <= 17; p++) { const x = Number(t.toPrecision(p)); if (Math.fround(x) === t) return String(x); }
  return String(t);
}
/* A length written back: Figma's layout fields hold pixels (plugin-api.d.ts, "in pixels" on each), so `<n>px`. */
const px = (n) => `${float32Word(n)}px`;
const hex2 = (n) => n.toString(16).padStart(2, '0');
/* An alpha as a byte, where the byte holds it exactly; null where it does not. A byte b's alpha is b/255, that number's
   32-bit float (Figma keeps a paint's opacity as one, float32Word), or alphaWord(b), the decimal this side writes back,
   and nothing else, never one near them. `stored`, an alpha read from Figma, also takes alphaWord(b)'s 32-bit float,
   what Figma holds once that word is put. */
function alphaByte(a, stored = false) {
  if (typeof a !== 'number' || !(a >= 0 && a <= 1)) return null;
  /* a 32-bit float can sit on the other side of a half than its decimal (0.7 is byte 179, its float byte 178.49...), so the
     bytes beside the nearest are asked too; at most one matches, the forms of two bytes being 1/255 apart */
  const near = Math.round(a * 255);
  for (const b of [near, near - 1, near + 1]) {
    if (b < 0 || b > 255) continue;
    const x = b / 255, w = Number(alphaWord(b));
    if (a === x || a === Math.fround(x) || a === w || (stored && a === Math.fround(w))) return b;
  }
  return null;
}
/* The shortest decimal of a byte's alpha that gives the byte again, as CSS Color 4 serialises an alpha
   (https://www.w3.org/TR/css-color-4/#serializing-alpha-values: "the shortest ... that round-trips"). */
function alphaWord(b) {
  for (let d = 1; d <= 3; d++) { const x = Number((b / 255).toFixed(d)); if (Math.round(x * 255) === b) return String(x); }
  return String(b / 255);
}
/* A colour value: { color: '#rrggbb', opacity } or { why }. `transparent` is rgba(0, 0, 0, 0) (CSS Color 4 §6.1,
   https://www.w3.org/TR/css-color-4/#transparent-color). */
export function colourOf(v) {
  const s = String(v).trim().toLowerCase();
  if (s === 'transparent') return { color: '#000000', opacity: 0 };
  let m = /^#([0-9a-f]{6})$/.exec(s);
  if (m) return { color: `#${m[1]}`, opacity: 1 };
  m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(s);
  if (m) return { color: `#${m[1]}${m[1]}${m[2]}${m[2]}${m[3]}${m[3]}`, opacity: 1 };
  m = /^rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d*\.?\d+))?\s*\)$/.exec(s);
  if (m && [m[1], m[2], m[3]].every((x) => Number(x) <= 255)) {
    const a = m[4] === undefined ? 1 : Number(m[4]);
    if (a > 1) return { why: `the alpha ${m[4]} is outside 0 to 1 (css-color-4 §4.1 <alpha-value>)` };
    if (alphaByte(a) === null) return { why: `the alpha ${m[4]} is no whole byte, which a hex colour holds` };
    return { color: `#${[m[1], m[2], m[3]].map((x) => hex2(Number(x))).join('')}`, opacity: a };
  }
  return { why: `${JSON.stringify(v)} is no colour this side reads: a hex, rgb(), rgba() or transparent` };
}
/* A colour written back as the contract writes one: transparent, a hex, or rgba() with Chrome's spacing: { v }, or
   { why } where the opacity Figma holds is no byte's alpha (alphaByte), which no rgba() this side writes states. */
function colourWord(color, opacity = 1) {
  const byte = alphaByte(opacity, true);
  if (byte === null) return { why: `the opacity ${opacity} is no byte's alpha, so no colour this side writes gives it` };
  if (byte === 0 && color === '#000000') return { v: 'transparent' };
  if (byte === 255) return { v: color };
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return { v: `rgba(${r}, ${g}, ${b}, ${alphaWord(byte)})` };
}

/* A token's value in the mode Figma shows by default: its `any`, or its value in the default mode. */
function valueNow(token, tokens, defaultMode) {
  const t = tokens.get(token);
  if (!t) return { why: `the token ${token} is named by no token fact` };
  const v = Object.hasOwn(t.value, 'any') ? t.value.any : t.value[defaultMode];
  return v === undefined ? { why: `the token ${token} has no value in the default mode ${defaultMode}` } : { v };
}

/* A number field from a length or a whole token: { value, bound? } or { why }. */
function lengthField(v, ctx) {
  const t = wholeToken(v);
  if (t) {
    const now = valueNow(t, ctx.tokens, ctx.defaultMode);
    if (now.why) return now;
    const n = lengthOf(now.v);
    return n === null ? { why: `the token ${t} is ${JSON.stringify(now.v)}, no length in px` } : { value: n, bound: variableOf(t) };
  }
  if (TOKEN_REF.test(String(v))) { TOKEN_REF.lastIndex = 0; return { why: 'a token inside a longer value: Figma ties a field to one variable' }; }
  const n = lengthOf(v);
  return n === null ? { why: `${JSON.stringify(v)} is no length in px` } : { value: n };
}
/* The least number a field takes, with the source that says so: the Plugin API's doc comment on each field
   (@figma/plugin-typings 1.142.0, plugin-api.d.ts), resize's for a width and a height. A field not here is one whose
   typings state no least value (a padding, a gap: Figma's gap may be negative). */
const LEAST = {
  cornerRadius: [0, 'a corner radius "must be non-negative" (plugin-api.d.ts:9002)'],
  strokeWeight: [0, 'a stroke weight "must be non-negative" (plugin-api.d.ts:8726)'],
  fontSize: [1, 'a font size "has minimum value of 1" (plugin-api.d.ts:9773)'],
  width: [0.01, 'a width set by resize "must be >= 0.01" (plugin-api.d.ts:7504)'],
  height: [0.01, 'a height set by resize "must be >= 0.01" (plugin-api.d.ts:7505)'],
};
/* A number field's value { value } as it is, or { why } where it is below the least its field takes (LEAST). */
const inRange = (field, l) => (l.why || !Object.hasOwn(LEAST, field) || l.value >= LEAST[field][0] ? l
  : { why: `${float32Word(l.value)} is below ${LEAST[field][0]}: ${LEAST[field][1]}` });
/* A solid paint from a colour or a whole token: [paint] or { why }. */
function paintOf(v, ctx) {
  const t = wholeToken(v);
  let c, bound;
  if (t) {
    const now = valueNow(t, ctx.tokens, ctx.defaultMode);
    if (now.why) return now;
    c = colourOf(now.v); bound = variableOf(t);
  } else c = colourOf(v);
  if (c.why) return c;
  return [{ type: 'SOLID', color: c.color, ...(c.opacity === 1 ? {} : { opacity: c.opacity }), ...(bound ? { bound } : {}) }];
}
/* A value back from a number field: the token where it is tied, else `<n>px`. */
const lengthBack = (n, bound) => (bound ? `{${tokenOf(bound)}}` : px(n));
/* A value back from paints: one solid paint, shown and blended NORMAL, its token where tied. A paint's visible defaults
   to true and its blendMode to NORMAL (SolidPaint, plugin-api.d.ts:4732), so one that states neither is both; a hidden
   paint draws nothing and a blended one mixes with what is under it, which no colour this side writes says. */
function paintBack(paints) {
  if (!Array.isArray(paints) || paints.length !== 1 || paints[0].type !== 'SOLID') return { why: 'not one solid paint' };
  const p = paints[0];
  if (p.visible === false) return { why: 'a hidden paint, which no colour this side writes states' };
  if ((p.blendMode ?? 'NORMAL') !== 'NORMAL') return { why: `a paint blended ${p.blendMode}, which no colour this side writes states` };
  return p.bound ? { v: `{${tokenOf(p.bound)}}` } : colourWord(p.color, p.opacity ?? 1);
}

/* Flexbox's places and Figma's (css-align-3, https://www.w3.org/TR/css-align-3/; the Plugin API's primaryAxisAlignItems
   and counterAxisAlignItems): one CSS word to each Figma word, so every Figma word reads back. MIN and MAX are css-align-3's
   logical start and end (§4.2), and the distributed places share their names (§5.3), the words the person's ruling of 2026-12-31 keeps; flex-start and flex-end, the same
   places in a row in left-to-right, are not written, and the writer names each lost. */
const MAIN = { center: 'CENTER', start: 'MIN', end: 'MAX', 'space-between': 'SPACE_BETWEEN', 'space-around': 'SPACE_AROUND', 'space-evenly': 'SPACE_EVENLY' };
const CROSS = { center: 'CENTER', start: 'MIN', end: 'MAX', baseline: 'BASELINE' };
const back = (map, w) => { const k = Object.keys(map).filter((x) => map[x] === w); return k.length === 1 ? { v: k[0] } : { why: `${w} is ${k.length ? k.join(' or ') : 'no word'} in CSS` }; };

/* A box-shadow of one drop shadow, `<colour> <x> <y> <blur> <spread>` (css-backgrounds-3 §7.1), as Figma's
   DropShadowEffect; `none` as no effect. */
function shadowOf(v) {
  const s = String(v).trim();
  if (s === 'none') return [];
  if (/\binset\b/.test(s) || /,(?![^(]*\))/.test(s)) return { why: 'an inset shadow or more than one: not written yet' };
  const colour = /(rgba?\([^)]*\)|#[0-9a-fA-F]{3,6}\b|transparent)/.exec(s);
  if (!colour) return { why: 'the shadow states no colour' };
  const lengths = s.replace(colour[0], '').trim().split(/\s+/).map(lengthOf);
  if (lengths.length < 2 || lengths.length > 4 || lengths.some((n) => n === null)) return { why: `${JSON.stringify(v)} is not two to four lengths in px beside one colour` };
  const c = colourOf(colour[0]);
  if (c.why) return c;
  const [x, y, blur = 0, spread = 0] = lengths;
  if (blur < 0) return { why: `the blur ${float32Word(blur)}px is below 0: a shadow's blur radius "must be >= 0" (plugin-api.d.ts:4365)` };
  /* a box-shadow paints with no blend of its own: Figma's NORMAL (css-backgrounds-3 §7.1 names none) */
  return [{ type: 'DROP_SHADOW', color: c.opacity === 1 ? c.color : `${c.color}${hex2(alphaByte(c.opacity))}`, offset: { x, y }, radius: blur, spread, visible: true, blendMode: 'NORMAL' }];
}
function shadowBack(effects) {
  if (!Array.isArray(effects)) return { why: 'no effects' };
  if (!effects.length) return { v: 'none' };
  if (effects.length !== 1 || effects[0].type !== 'DROP_SHADOW' || effects[0].blendMode !== 'NORMAL' || effects[0].visible !== true) return { why: 'not one visible drop shadow' };
  const e = effects[0], color = e.color.slice(0, 7), a = e.color.length === 9 ? parseInt(e.color.slice(7), 16) / 255 : 1;
  const c = colourWord(color, a);
  return c.why ? c : { v: `${c.v} ${px(e.offset.x)} ${px(e.offset.y)} ${px(e.radius)} ${px(e.spread)}` };
}

/* Each word: put(value, ctx) → { fields, bound } or { why }; get(fields, bound) → { v } or { why }; `node` the node type
   whose fields it writes (TEXT, or any); `samples` the values its round trip is measured on (roundTrip): each kind of value
   it writes, one each. */
const WORDS = {
  between: { samples: ['7px'], put: (v, c) => one('itemSpacing', lengthField(v, c)), get: (f, b) => num(f, b, 'itemSpacing') },
  'pad-start': { samples: ['7px'], put: (v, c) => one('paddingLeft', lengthField(v, c)), get: (f, b) => num(f, b, 'paddingLeft') },
  'pad-end': { samples: ['7px'], put: (v, c) => one('paddingRight', lengthField(v, c)), get: (f, b) => num(f, b, 'paddingRight') },
  /* padding-block is its start and end, one value for both or two (css-logical-1 §6.4); in left-to-right horizontal its
     start is the top, its end the bottom. Back, equal paddings are one value, else the two. */
  'pad-block': { samples: ['7px', '7px 3px'],
    put: (v, c) => {
      const w = String(v).trim().split(/\s+/);
      if (w.length > 2) return { why: `${JSON.stringify(v)} is not one or two lengths` };
      const [t, b] = [w[0], w[1] ?? w[0]].map((x) => lengthField(x, c));
      if (t.why || b.why) return t.why ? t : b;
      return { fields: { paddingTop: t.value, paddingBottom: b.value }, bound: { ...(t.bound ? { paddingTop: t.bound } : {}), ...(b.bound ? { paddingBottom: b.bound } : {}) } };
    },
    get: (f, b) => {
      const t = num(f, b, 'paddingTop'), d = num(f, b, 'paddingBottom');
      return t.why ? t : d.why ? d : { v: t.v === d.v ? t.v : `${t.v} ${d.v}` };
    },
  },
  corner: { samples: ['7px'], put: (v, c) => one('cornerRadius', lengthField(v, c)), get: (f, b) => num(f, b, 'cornerRadius') },
  'type-size': { samples: ['7px'], node: 'TEXT', put: (v, c) => one('fontSize', lengthField(v, c)), get: (f, b) => num(f, b, 'fontSize') },
  'type-leading': { samples: ['7px'],
    node: 'TEXT',
    put: (v) => { const n = lengthOf(v); return n === null ? { why: `${JSON.stringify(v)} is no line height in px` } : { fields: { lineHeight: { value: n, unit: 'PIXELS' } }, bound: {} }; },
    get: (f) => (f.lineHeight?.unit === 'PIXELS' ? { v: px(f.lineHeight.value) } : { why: 'a line height not in pixels' }),
  },
  'type-tracking': { samples: ['7px'],
    node: 'TEXT',
    put: (v) => { const n = lengthOf(v); return n === null ? { why: `${JSON.stringify(v)} is no letter spacing in px` } : { fields: { letterSpacing: { value: n, unit: 'PIXELS' } }, bound: {} }; },
    get: (f) => (f.letterSpacing?.unit === 'PIXELS' ? { v: px(f.letterSpacing.value) } : { why: 'a letter spacing not in pixels' }),
  },
  /* the weight as figma.json's fontWeight, the field Figma reads it from; it is set through fontName (WEIGHT_CODE) */
  'type-weight': { samples: ['600'],
    node: 'TEXT',
    put: (v) => {
      if (!/^\d+$/.test(String(v).trim())) return { why: `${JSON.stringify(v)} is no numeric weight` };
      const n = Number(v);
      /* the Plugin API states no range for fontWeight (plugin-api.d.ts:9800); CSS's is 1 to 1000 (css-fonts-4 §2.2) */
      return n >= 1 && n <= 1000 ? { fields: { fontWeight: n }, bound: {} } : { why: `the weight ${String(v).trim()} is outside 1 to 1000, font-weight's range (css-fonts-4 §2.2); the Plugin API states none (plugin-api.d.ts:9800)` };
    },
    get: (f) => (typeof f.fontWeight === 'number' ? { v: String(f.fontWeight) } : { why: 'no font weight' }),
  },
  /* fontName holds one family and a style (FontName, figma-nodes.json objects.FontName): the list's first family is
     written, and back it is the whole value, so the writer names the fallbacks lost. The style is the font's own name for
     a weight, which no fact here gives: the drawer finds it from the font's styles (WEIGHT_CODE), never guessed. */
  'type-family': { samples: ['Inter', 'Roboto'],
    node: 'TEXT',
    put: (v) => { const first = String(v).split(',')[0].trim().replace(/^(["'])(.*)\1$/, '$2'); return first ? { fields: { fontName: { family: first } }, bound: {} } : { why: 'no family' }; },
    get: (f) => (typeof f.fontName?.family === 'string' ? { v: f.fontName.family } : { why: 'no font family' }),
  },
  plate: { samples: ['#123456', 'rgba(18, 52, 86, 0.2)', 'transparent'], put: (v, c) => paints('fills', paintOf(v, c)), get: (f) => paintBack(f.fills) },
  ink: { samples: ['#123456'], node: 'TEXT', put: (v, c) => paints('fills', paintOf(v, c)), get: (f) => paintBack(f.fills) },
  shade: { samples: ['#123456 1px 2px 3px 4px', 'none'], put: (v) => { const e = shadowOf(v); return e.why ? e : { fields: { effects: e }, bound: {} }; }, get: (f) => shadowBack(f.effects) },
  edge: { samples: ['1px solid #123456'],
    put: (v, c) => {
      /* the width and the style are one word each, the colour the rest, which may hold spaces (rgba()) */
      const w = /^(\S+)\s+solid\s+(\S.*)$/.exec(String(v).trim());
      if (!w) return { why: `${JSON.stringify(v)} is not <width> solid <colour>` };
      const width = inRange('strokeWeight', lengthField(w[1], c)), p = paintOf(w[2], c);
      if (width.why) return width;
      if (p.why) return p;
      return { fields: { strokeWeight: width.value, strokes: p }, bound: width.bound ? { strokeWeight: width.bound } : {} };
    },
    get: (f, b) => { const p = paintBack(f.strokes); return p.why ? p : typeof f.strokeWeight === 'number' ? { v: `${lengthBack(f.strokeWeight, b.strokeWeight)} solid ${p.v}` } : { why: 'no stroke weight' }; },
  },
  'edge-tint': { samples: ['#123456'], put: (v, c) => paints('strokes', paintOf(v, c)), get: (f) => paintBack(f.strokes) },
  'main-place': { samples: ['center', 'start', 'end', 'space-between'], put: (v) => (Object.hasOwn(MAIN, v) ? { fields: { primaryAxisAlignItems: MAIN[v] }, bound: {} } : { why: `${v} has no Figma place` }), get: (f) => back(MAIN, f.primaryAxisAlignItems) },
  'cross-place': { samples: ['center', 'start', 'end', 'baseline'], put: (v) => (Object.hasOwn(CROSS, v) ? { fields: { counterAxisAlignItems: CROSS[v] }, bound: {} } : { why: `${v} has no Figma place` }), get: (f) => back(CROSS, f.counterAxisAlignItems) },
  /* display: none is a hidden layer; flex and inline-flex are a row of auto layout (flex-direction unstated is row, CSS's
     initial value, css-flexbox-1 §5.1), and Figma holds no difference between them, so back it is not read. Unsized, a
     box's height is its content's (CSS 2.2 §10.6.3) and an inline-level box's width shrinks to fit (§10.3.9): Figma's
     AUTO sizing, the axes HUG; a block's auto width takes its container's, which a component's root has none of. Back, a
     horizontal row is flex, the one of the two it states whole; the writer names inline-flex's inline lost, as the
     tests' ruling on a box's inline display has it. Any other layoutMode is not read. */
  /* display: block on a layer is a frame with no auto layout (layoutMode NONE): its children placed, not flowed, and
     its size its own; back, NONE is block. */
  show: { samples: ['none', 'flex', 'block'],
    put: (v) => (v === 'none' ? { fields: { visible: false }, bound: {} }
      : v === 'block' ? { fields: { layoutMode: 'NONE' }, bound: {} }
      : v === 'inline-flex' ? { fields: { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' }, bound: {} }
        : v === 'flex' ? { fields: { layoutMode: 'HORIZONTAL', counterAxisSizingMode: 'AUTO' }, bound: {} } : { why: `display: ${v} has no Figma field` }),
    get: (f) => (f.visible === false ? { v: 'none' } : f.layoutMode === 'HORIZONTAL' ? { v: 'flex' } : f.layoutMode === 'NONE' ? { v: 'block' } : { why: `layoutMode ${f.layoutMode ?? 'unset'} is not read` }),
  },
  /* flex is grow, shrink and basis (css-flexbox-1 §7.1). Figma's layoutGrow is the grow; an auto-layout child never
     shrinks below its own size and starts from it, so shrink 0 and basis auto: flex: none is grow 0, and `<n> 0 auto`
     grow n. Back the same: grow 0 is none, grow n is `<n> 0 auto`. Any other flex is named lost by the writer. */
  grows: { samples: ['none', '1 0 auto'],
    put: (v) => { const s = String(v).trim(), m = /^(\d*\.?\d+) 0 auto$/.exec(s); return s === 'none' ? { fields: { layoutGrow: 0 }, bound: {} } : m ? { fields: { layoutGrow: Number(m[1]) }, bound: {} } : { why: `flex: ${v} is not none or <grow> 0 auto, which Figma holds` }; },
    get: (f) => (typeof f.layoutGrow !== 'number' ? { why: 'no layoutGrow' } : { v: f.layoutGrow === 0 ? 'none' : `${float32Word(f.layoutGrow)} 0 auto` }),
  },
  across: { samples: ['7px'], put: (v, c) => one('width', lengthField(v, c)), get: (f, b) => num(f, b, 'width') },
  down: { samples: ['7px'], put: (v, c) => one('height', lengthField(v, c)), get: (f, b) => num(f, b, 'height') },
  /* exception 3: the ring is a layer of its own, sized from Figma's laid-out size, the drawer's; figma.json holds no field for it */
  ring: { put: () => ({ why: "exception 3: the ring is a layer of its own, sized from Figma's laid-out size when drawn" }), get: () => ({ why: 'not written' }) },
  'ring-offset': { put: () => ({ why: "exception 3: the ring is a layer of its own, sized from Figma's laid-out size when drawn" }), get: () => ({ why: 'not written' }) },
};
function one(field, m) { const l = inRange(field, m); return l.why ? l : { fields: { [field]: l.value }, bound: l.bound ? { [field]: l.bound } : {} }; }
function paints(field, p) { return p.why ? p : { fields: { [field]: p }, bound: {} }; }
function num(f, b, field) { return typeof f[field] === 'number' ? { v: lengthBack(f[field], b[field]) } : { why: `no ${field}` }; }

/* An svg attribute's row of the table: the row whose CSS side is the attribute's name (a presentation attribute and its
   property share the name, SVG 2 styling.html#PresentationAttributes) and whose Figma side is one field. */
export const svgRow = (rows, name) => rows.find((r) => typeof r.figma === 'string' && [].concat(r.css ?? []).includes(name));
/* Caps and joins: SVG 2's stroke-linecap and stroke-linejoin (https://www.w3.org/TR/SVG2/painting.html#LineCaps,
   #LineJoin) against the Plugin API's StrokeCap (plugin-api.d.ts:7680) and StrokeJoin (:7689), the values both name:
   a choice of our own among those names, settled by those pages. */
const CAP = { butt: 'NONE', round: 'ROUND', square: 'SQUARE' }, JOIN = { miter: 'MITER', round: 'ROUND', bevel: 'BEVEL' };
const backOf = (m, v) => Object.keys(m).find((k) => m[k] === v);
const numberOf = (v) => (/^-?(\d+\.?\d*|\.\d+)(px)?$/.test(v) ? Number(v.replace(/px$/, '')) : null);
/* A bare decimal number (as lengthOf reads one, no unit, no hex or empty string Number() would take), or null. */
const decimalOf = (v) => (/^-?(\d+\.?\d*|\.\d+)$/.test(String(v).trim()) ? Number(v) : null);
/* A number field's fields, and what does not come back named: Figma holds a 32-bit float (float32Word). */
const numberField = (field, n, v) => (float32Word(n) === String(v).trim() ? { fields: { [field]: n } }
  : { fields: { [field]: n }, why: `${JSON.stringify(v)} comes back ${JSON.stringify(float32Word(n))}: Figma holds the number as a 32-bit float` });
/* Each svg attribute's Figma field, by the table's field name: put(value) → { fields } or { why }; get(field's value)
   → { v }, { why } where the field holds what no value this side writes states, or nothing where it says nothing of it. strokeMiterLimit is SVG's miter limit
   (https://developers.figma.com/docs/plugins/api/properties/nodes-strokemiterlimit/); dashPattern the dash and gap
   lengths in px (https://developers.figma.com/docs/plugins/api/properties/nodes-dashpattern/), an even count, since SVG
   repeats an odd one (painting.html#StrokeDasharrayProperty) and Figma does not say it does. */
/* A paint field: none is no paint, a colour one solid paint, read back as the contract writes a colour (colourWord), so a
   value whose word that is not (an upper-case or short hex, rgb()) is written and what comes back named. */
const paintField = (field) => ({
  put: (v) => {
    if (v === 'none') return { fields: { [field]: [] } };
    const c = colourOf(v);
    if (c.why) return c;
    const fields = { [field]: [{ type: 'SOLID', color: c.color, opacity: c.opacity, visible: true, blendMode: 'NORMAL' }] }, back = colourWord(c.color, c.opacity);
    return back.v === String(v).trim() ? { fields }
      : { fields, why: `${JSON.stringify(v)} comes back ${back.v ? JSON.stringify(back.v) : `as nothing: ${back.why}`}: Figma holds a colour as its channels and an opacity, read back as a lower-case #rrggbb, rgba() or transparent` };
  },
  get: (p) => (!Array.isArray(p) ? undefined : !p.length ? { v: 'none' } : paintBack(p)),
});
export const SVG_FIELD = {
  vectorPaths: { samples: ['M 0 0 L 7 7 Z'],
    put: (v) => {
      const d = absolutePath(v);
      if (d.why) return d;
      const fields = { vectorPaths: [{ windingRule: 'NONZERO', data: d.data }] }, back = pathBack(figmaSpelling(d.data));
      const why = [
        ...(d.lost.length ? [`${d.lost.map(([a, b]) => `${a} comes back ${b}`).join(', ')}: Figma holds each number of a path as a 32-bit float`] : []),
        ...(back === d.data ? [] : [`${JSON.stringify(d.data)} comes back ${JSON.stringify(back)}: Figma spells every closed subpath's line back to its start, closes an open one that ends there, and keeps a quadratic as its cubic, so a line back to the start that the path states reads as one Figma added, and a quadratic reads as a cubic`]),
      ];
      return why.length ? { fields, why: why.join('; ') } : { fields };
    },
    get: (p) => (p?.length === 1 ? { v: pathBack(p[0].data) } : undefined) },
  fills: { samples: ['#123456', 'none'], ...paintField('fills') },
  strokes: { samples: ['#123456', 'none'], ...paintField('strokes') },
  strokeWeight: { samples: ['2'], put: (v) => { const n = decimalOf(v), r = n === null ? null : inRange('strokeWeight', { value: n }); return n === null ? { why: 'not a number' } : r.why ? r : numberField('strokeWeight', n, v); }, get: (n) => (typeof n === 'number' ? { v: float32Word(n) } : undefined) },
  strokeCap: { samples: ['butt', 'round', 'square'], put: (v) => (Object.hasOwn(CAP, v) ? { fields: { strokeCap: CAP[v] } } : { why: `${v} has no StrokeCap` }), get: (x) => (backOf(CAP, x) ? { v: backOf(CAP, x) } : undefined) },
  strokeJoin: { samples: ['miter', 'round', 'bevel'], put: (v) => (Object.hasOwn(JOIN, v) ? { fields: { strokeJoin: JOIN[v] } } : { why: `${v} has no StrokeJoin` }), get: (x) => (backOf(JOIN, x) ? { v: backOf(JOIN, x) } : undefined) },
  strokeMiterLimit: { samples: ['4'], put: (v) => { const n = decimalOf(v); return n !== null && n >= 1 ? numberField('strokeMiterLimit', n, v) : { why: 'not a number of 1 or more' }; }, get: (n) => (typeof n === 'number' ? { v: float32Word(n) } : undefined) },
  dashPattern: { samples: ['4 2', 'none'],
    put: (v) => {
      if (v === 'none') return { fields: { dashPattern: [] } };
      const n = v.trim().split(/[\s,]+/).map(numberOf);
      if (n.some((x) => x === null)) return { why: 'a dash length not in px' };
      if (n.some((x) => x < 0)) return { why: 'a negative dash length: SVG 2 makes such a dasharray invalid (painting.html#StrokeDasharrayProperty), and the Plugin API states no range for dashPattern (plugin-api.d.ts:8759)' };
      if (n.length % 2) return { why: 'an odd count of dashes, which SVG repeats and Figma is not said to' };
      /* Figma's dashes are numbers in px, with no unit written, each a 32-bit float: what does not read back is named */
      const back = n.map(float32Word).join(' ');
      return back === v.trim() ? { fields: { dashPattern: n } } : { fields: { dashPattern: n }, why: `${JSON.stringify(v)} comes back ${JSON.stringify(back)}: Figma holds the dashes as numbers in px, no unit, each a 32-bit float` };
    },
    get: (p) => (!Array.isArray(p) ? undefined : { v: p.length ? p.map(float32Word).join(' ') : 'none' }),
  },
};

/* A path's d in Figma's own spelling (VectorPath.data: absolute M, L, Q, C and Z, numbers apart by spaces): the shape
   the same, its spelling not (relative commands and H, V made absolute L). S, T and A have no Figma command, and a path
   must begin with a moveto (SVG 2, paths.html#PathDataMovetoCommands): { why }. Each number is written as Figma gives it
   back (float32Word), and `lost` holds each the path states that does not come back, [stated, back]: the stated number is
   the decimal the path writes, a relative one its exact decimal sum (decimal), so no double's rounding hides a digit. */
function absolutePath(d) {
  const tokens = String(d).match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [];
  const out = [];
  let x = decimal.ZERO, y = decimal.ZERO, sx = x, sy = y, cmd = null, i = 0;
  const lost = [];
  const num = () => { const t = tokens[i++]; if (t === undefined || /^[a-zA-Z]$/.test(t)) throw new Error('a command lacks its numbers'); return decimal.of(t); };
  const fmt = (n) => { const stated = decimal.word(n), w = float32Word(Number(stated)); if (!decimal.same(n, decimal.of(w))) lost.push([stated, w]); return w; };
  try {
    while (i < tokens.length) {
      if (/^[a-zA-Z]$/.test(tokens[i])) cmd = tokens[i++];
      else if (!cmd) return { why: out.length ? 'numbers after a close path with no command' : 'a path that starts with no command' };
      if (!out.length && cmd.toUpperCase() !== 'M') return { why: `the path begins with ${cmd}, and a path begins with a moveto (SVG 2, paths.html#PathDataMovetoCommands)` };
      const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : decimal.ZERO, oy = rel ? y : decimal.ZERO;
      if (C === 'Z') { out.push('Z'); x = sx; y = sy; cmd = null; continue; }
      if (C === 'M' || C === 'L') { x = decimal.add(ox, num()); y = decimal.add(oy, num()); out.push(`${C} ${fmt(x)} ${fmt(y)}`); if (C === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; } }
      else if (C === 'H') { x = decimal.add(ox, num()); out.push(`L ${fmt(x)} ${fmt(y)}`); }
      else if (C === 'V') { y = decimal.add(oy, num()); out.push(`L ${fmt(x)} ${fmt(y)}`); }
      else if (C === 'C' || C === 'Q') {
        const pts = [];
        for (let k = 0; k < (C === 'C' ? 3 : 2); k++) pts.push([decimal.add(ox, num()), decimal.add(oy, num())]);
        [x, y] = pts[pts.length - 1];
        out.push(`${C} ${pts.map(([a, b]) => `${fmt(a)} ${fmt(b)}`).join(' ')}`);
      } else return { why: `the command ${cmd} has no Figma command` };
    }
  } catch (e) { return { why: e.message }; }
  return { data: out.join(' '), lost };
}
/* An exact decimal, [digits, exponent] for digits × 10^exponent as BigInts: a path's numbers as it writes them, summed
   with no rounding. */
const decimal = {
  ZERO: [0n, 0n],
  of(t) { const m = /^(-?)(\d*)\.?(\d*)(?:e([-+]?\d+))?$/i.exec(t); return [BigInt(m[1] + (m[2] + m[3] || '0')), BigInt(m[4] ?? 0) - BigInt(m[3].length)]; },
  add([a, e], [b, f]) { const g = e < f ? e : f; return [a * 10n ** (e - g) + b * 10n ** (f - g), g]; },
  same(p, [b, f]) { return decimal.add(p, [-b, f])[0] === 0n; },
  word([m, e]) {
    const sign = m < 0n ? '-' : '', d = (m < 0n ? -m : m).toString();
    if (e >= 0n) return m === 0n ? '0' : sign + d + '0'.repeat(Number(e));
    const k = Number(-e), p = d.padStart(k + 1, '0');
    return sign + `${p.slice(0, -k)}.${p.slice(-k)}`.replace(/\.?0+$/, '');
  },
};

/* A path as Figma gives it back once set (measured 2027-01-01, the Desktop Bridge, VectorNode.vectorPaths set and read):
   a subpath closed away from its start gains the line back to it ("M 0 0 L 7 7 Z" reads "M 0 0 L 7 7 L 0 0 Z", and
   "M 0 0 L 7 7 L 0 0 Z" reads the same); an open subpath that ends at its start, by a line or a curve, is closed
   ("M 0 0 L 7 7 L 0 7 L 0 0" reads "... L 0 0 Z", "M 0 0 C 1 1 2 2 0 0" reads "... 0 0 Z"); a quadratic reads as the cubic
   of the same curve ("M 0 0 Q 3 3 0 0 Z" reads "M 0 0 C 2 2 2 2 0 0 Z"); any other subpath reads as set. In absolutePath's spelling: the writer's forecast of the read. */
function figmaSpelling(data) {
  const seg = String(data).match(/[MLQCZ][^MLQCZ]*/g) || [], out = [];
  let start = null, at = null, back = false;
  const end = () => { if (back) out.push('Z'); back = false; };
  for (const x of seg) {
    const s = x.trim(), nums = s.slice(1).trim();
    if (s[0] === 'M') { end(); start = at = nums; out.push(s); continue; }
    if (s[0] === 'Z') { if (at !== start) out.push(`L ${start}`); out.push('Z'); at = start; back = false; continue; }
    const n = nums.split(' ');
    if (s[0] === 'Q') {
      /* a quadratic is kept as the cubic of the same curve: each control point two thirds of the way to the quadratic's */
      const [x0, y0] = at.split(' ').map(Number), [cx, cy, ex, ey] = n.map(Number), t = (a, b) => float32Word(a + (2 / 3) * (b - a));
      out.push(`C ${t(x0, cx)} ${t(y0, cy)} ${t(ex, cx)} ${t(ey, cy)} ${n[2]} ${n[3]}`);
    } else out.push(s);
    at = n.slice(-2).join(' ');
    back = at === start;
  }
  end();
  return out.join(' ');
}

/* A path Figma gives back, as the same shape in the spelling absolutePath writes: Figma spells a subpath's closing
   segment out (figmaSpelling), and Z draws a straight line back to the subpath's start (SVG 2,
   paths.html#PathDataClosePathCommand), so a line to that start just before Z is the same shape: it is dropped. A line
   back to the start the path itself states reads the same, so the writer names that loss (SVG_FIELD.vectorPaths.put). */
function pathBack(data) {
  /* each number as Figma holds it, a 32-bit float, in its shortest word (float32Word) */
  const seg = String(data).replace(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g, (m) => float32Word(Number(m))).match(/[MLQCZ][^MLQCZ]*/g) || [];
  let start = null;
  const out = [];
  seg.forEach((x, i) => {
    const s = x.trim();
    if (s[0] === 'M') start = s.slice(1).trim();
    if (s[0] === 'L' && seg[i + 1]?.trim() === 'Z' && s.slice(1).trim() === start) return;
    out.push(s);
  });
  return out.join(' ');
}

/* A weight set on a text, as plugin code (a function body's lines) the drawer (draw/plugin.mjs) and the round trip
   (trips.mjs) both run, so the two set and read it one way. Figma's fontWeight is readonly (plugin-api.d.ts, TextNode):
   a weight is set by fontName, whose style is the font's own name for it. Each upright style of the family Figma lists
   (figma.listAvailableFontsAsync) is loaded and set once, and its weight read: fontName.variationSettings.wght where
   Figma states it, else fontWeight (measured 2026-12-31: Inter Semi Bold reads fontWeight 400 and wght 600). Upright is
   a style whose name holds neither italic nor oblique, CSS's two slanted font-style keywords (css-fonts-4 §3.3). A weight
   no upright style has, or two have, is { why }, never chosen; a style that does not load in 3 s is skipped and named. The
   styles load at once, one await: a bridge call awaiting seven times in a row never returns (measured 2026-12-31, the
   Desktop Bridge, seven awaited 10 ms timers), so a family of nine styles loaded one by one timed the call out. */
export const WEIGHT_CODE = `
const weightOf = (n) => (n.fontName.variationSettings && typeof n.fontName.variationSettings.wght === 'number' ? n.fontName.variationSettings.wght : n.fontWeight);
const WEIGHTS_ = {};
let FONTS_ = null;
const stylesOf = async (n, family) => {
  if (WEIGHTS_[family]) return WEIGHTS_[family];
  FONTS_ = FONTS_ || await figma.listAvailableFontsAsync();
  const was = n.fontName, by = {}, skipped = [];
  const styles = FONTS_.filter((f) => f.fontName.family === family && !/(italic|oblique)/i.test(f.fontName.style)).map((f) => f.fontName.style);
  const ok = await Promise.all(styles.map((style) => Promise.race([figma.loadFontAsync({ family, style }).then(() => true), new Promise((r) => setTimeout(() => r(false), 3000))])));
  styles.forEach((style, i) => {
    if (!ok[i]) { skipped.push(style); return; }
    n.fontName = { family, style }; (by[weightOf(n)] = by[weightOf(n)] || []).push(style);
  });
  n.fontName = was;
  return (WEIGHTS_[family] = { by, skipped });
};
const setWeight = async (n, family, w) => {
  const { by, skipped } = await stylesOf(n, family), hits = by[w] || [];
  if (hits.length === 1) { n.fontName = { family, style: hits[0] }; return null; }
  return family + ' has ' + (hits.length ? hits.length + ' upright styles of weight ' + w + ' (' + hits.join(', ') + ')' : 'no upright style of weight ' + w) + (skipped.length ? '; ' + skipped.join(', ') + ' did not load in 3 s' : '');
};`;

/* A fact left for a person to settle, both ways, as an Annotation's label (AnnotationsMixin, figma-nodes.json
   objects.Annotation: a note on a node, in words a person reads): `<at>: <why>; <who> settles it`. Its place is a path
   with no space, so the label reads back whole; a fact whose parts would not come back the same is refused with why. */
const NOTE = /^(\S+): (.*); (.+) settles it$/s;
export const noteOf = {
  put(u) {
    const label = `${u.at}: ${u.why}; ${u.value?.settles} settles it`, back = noteOf.get(label);
    if (!back || back.at !== u.at || back.why !== u.why || back.settles !== u.value?.settles) return { why: `${u.at}: an Annotation's label would not give back its place, why and who settles it` };
    return { label };
  },
  get(label) { const m = NOTE.exec(String(label)); return m ? { at: m[1], why: m[2], settles: m[3] } : null; },
};

/* A row of one number field that holds a CSS length in pixels (the Plugin API says "in pixels" on each of these layout
   fields, https://developers.figma.com/docs/plugins/api/node-properties/; Figma's own CSS for each is a px length, css-pairs.json), or opacity, a number from 0 to 1 both sides
   (css-color-4 §4.1 <alpha-value>, the Plugin API's opacity): its converter, for a row the table generates. */
const LENGTH_FIELDS = new Set(['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'itemSpacing', 'cornerRadius', 'fontSize', ...Object.keys(SIZE_SCOPE).filter((f) => SIZE_SCOPE[f] === 'WIDTH_HEIGHT')]);
const fieldWord = (field, node) => (LENGTH_FIELDS.has(field) ? { samples: ['7px'], put: (v, c) => one(field, lengthField(v, c)), get: (f, b) => num(f, b, field) }
  : field === 'opacity' ? { samples: ['0.5'], put: (v) => (/^(0|1|0?\.\d+)$/.test(String(v).trim()) ? { fields: { opacity: Number(v) }, bound: {} } : { why: `${JSON.stringify(v)} is no opacity from 0 to 1` }), get: (f) => (typeof f.opacity === 'number' ? { v: float32Word(f.opacity) } : { why: 'no opacity' }) }
    : undefined);
/* The converter of a table row: its word's own, else its one field's (fieldWord), with the row's node; or undefined. */
export function converterOf(row) {
  if (!row) return undefined;
  if (Object.hasOwn(WORDS, row.word)) return WORDS[row.word];
  const f = [].concat(row.figma ?? []);
  const w = f.length === 1 && !row.html && !Object.hasOwn(row, 'contract') ? fieldWord(f[0]) : undefined;
  return w && (row.node === 'TEXT' ? { ...w, node: 'TEXT' } : w);
}
/* The converter of an svg attribute's row (its one field's, SVG_FIELD), shaped as a word's: put(value) → { fields },
   get(fields) → { v } or { why }; undefined for any other row. */
export function svgConverter(row) {
  const f = typeof row?.figma === 'string' && !Object.hasOwn(WORDS, row.word) && Object.hasOwn(SVG_FIELD, row.figma) && SVG_FIELD[row.figma];
  return f ? { samples: f.samples, put: (v) => ({ bound: {}, ...f.put(v) }), get: (x) => f.get(x[row.figma]) ?? { why: 'nothing read' } } : undefined;
}
/* The fields a generated row's own converter writes (fieldWord): a trip is measured for each, whatever the table holds. */
export const FIELD_WORDS = [...LENGTH_FIELDS, 'opacity'];
