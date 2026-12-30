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
/* A whole value that is one token, `{a.b}`, or null. */
export const wholeToken = (v) => { const m = /^\{([^{}]+)\}$/.exec(String(v).trim()); return m ? m[1] : null; };
/* A length in px, or 0 written bare (css-values-4 §6.1: a zero length may drop its unit); null where it is neither. */
export function lengthOf(v) {
  const s = String(v).trim();
  if (s === '0') return 0;
  const m = /^(-?\d*\.?\d+)px$/.exec(s);
  return m ? Number(m[1]) : null;
}
/* A length written back: Figma's layout fields hold pixels (plugin-api.d.ts, "in pixels" on each), so `<n>px`. */
const px = (n) => `${n}px`;
const hex2 = (n) => n.toString(16).padStart(2, '0');
/* An alpha as a byte, where the byte holds it exactly; null where it does not. */
function alphaByte(a) {
  const b = Math.round(a * 255);
  return Math.abs(b / 255 - a) < 1e-9 ? b : null;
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
    if (alphaByte(a) === null) return { why: `the alpha ${m[4]} is no whole byte, which a hex colour holds` };
    return { color: `#${[m[1], m[2], m[3]].map((x) => hex2(Number(x))).join('')}`, opacity: a };
  }
  return { why: `${JSON.stringify(v)} is no colour this side reads: a hex, rgb(), rgba() or transparent` };
}
/* A colour written back as the contract writes one: transparent, a hex, or rgba() with Chrome's spacing. */
function colourWord(color, opacity = 1) {
  if (opacity === 0 && color === '#000000') return 'transparent';
  if (opacity === 1) return color;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alphaWord(alphaByte(opacity))})`;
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
/* A value back from paints: one solid paint, its token where tied. */
function paintBack(paints) {
  if (!Array.isArray(paints) || paints.length !== 1 || paints[0].type !== 'SOLID') return { why: 'not one solid paint' };
  const p = paints[0];
  return { v: p.bound ? `{${tokenOf(p.bound)}}` : colourWord(p.color, p.opacity ?? 1) };
}

/* Flexbox's places and Figma's (css-align-3, https://www.w3.org/TR/css-align-3/; the Plugin API's primaryAxisAlignItems
   and counterAxisAlignItems): each CSS word to its Figma word. Back, a Figma word several CSS words give (MIN: start,
   flex-start, normal) is not read. */
const MAIN = { center: 'CENTER', 'flex-start': 'MIN', start: 'MIN', 'flex-end': 'MAX', end: 'MAX', 'space-between': 'SPACE_BETWEEN' };
const CROSS = { center: 'CENTER', 'flex-start': 'MIN', start: 'MIN', 'flex-end': 'MAX', end: 'MAX', baseline: 'BASELINE' };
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
  /* a box-shadow paints with no blend of its own: Figma's NORMAL (css-backgrounds-3 §7.1 names none) */
  return [{ type: 'DROP_SHADOW', color: c.opacity === 1 ? c.color : `${c.color}${hex2(alphaByte(c.opacity))}`, offset: { x, y }, radius: blur, spread, visible: true, blendMode: 'NORMAL' }];
}
function shadowBack(effects) {
  if (!Array.isArray(effects)) return { why: 'no effects' };
  if (!effects.length) return { v: 'none' };
  if (effects.length !== 1 || effects[0].type !== 'DROP_SHADOW' || effects[0].blendMode !== 'NORMAL' || effects[0].visible !== true) return { why: 'not one visible drop shadow' };
  const e = effects[0], color = e.color.slice(0, 7), a = e.color.length === 9 ? parseInt(e.color.slice(7), 16) / 255 : 1;
  return { v: `${colourWord(color, a)} ${px(e.offset.x)} ${px(e.offset.y)} ${px(e.radius)} ${px(e.spread)}` };
}

/* Each word: put(value, ctx) → { fields, bound } or { why }; get(fields, bound) → { v } or { why }; `node` the node type
   whose fields it writes (TEXT, or any). */
export const WORDS = {
  between: { put: (v, c) => one('itemSpacing', lengthField(v, c)), get: (f, b) => num(f, b, 'itemSpacing') },
  'pad-start': { put: (v, c) => one('paddingLeft', lengthField(v, c)), get: (f, b) => num(f, b, 'paddingLeft') },
  'pad-end': { put: (v, c) => one('paddingRight', lengthField(v, c)), get: (f, b) => num(f, b, 'paddingRight') },
  'pad-block': {
    put: (v, c) => { const l = lengthField(v, c); return l.why ? l : { fields: { paddingTop: l.value, paddingBottom: l.value }, bound: l.bound ? { paddingTop: l.bound, paddingBottom: l.bound } : {} }; },
    get: (f, b) => (f.paddingTop === f.paddingBottom && b.paddingTop === b.paddingBottom ? num(f, b, 'paddingTop') : { why: 'the top and bottom paddings differ' }),
  },
  corner: { put: (v, c) => one('cornerRadius', lengthField(v, c)), get: (f, b) => num(f, b, 'cornerRadius') },
  'type-size': { node: 'TEXT', put: (v, c) => one('fontSize', lengthField(v, c)), get: (f, b) => num(f, b, 'fontSize') },
  'type-leading': {
    node: 'TEXT',
    put: (v) => { const n = lengthOf(v); return n === null ? { why: `${JSON.stringify(v)} is no line height in px` } : { fields: { lineHeight: { value: n, unit: 'PIXELS' } }, bound: {} }; },
    get: (f) => (f.lineHeight?.unit === 'PIXELS' ? { v: px(f.lineHeight.value) } : { why: 'a line height not in pixels' }),
  },
  'type-tracking': {
    node: 'TEXT',
    put: (v) => { const n = lengthOf(v); return n === null ? { why: `${JSON.stringify(v)} is no letter spacing in px` } : { fields: { letterSpacing: { value: n, unit: 'PIXELS' } }, bound: {} }; },
    get: (f) => (f.letterSpacing?.unit === 'PIXELS' ? { v: px(f.letterSpacing.value) } : { why: 'a letter spacing not in pixels' }),
  },
  'type-weight': {
    node: 'TEXT',
    put: (v) => (/^\d+$/.test(String(v).trim()) ? { fields: { fontWeight: Number(v) }, bound: {} } : { why: `${JSON.stringify(v)} is no numeric weight` }),
    get: (f) => (typeof f.fontWeight === 'number' ? { v: String(f.fontWeight) } : { why: 'no font weight' }),
  },
  /* fontName holds a family and a style (FontName); the contract states families with fallbacks, and a style's name is
     the font's own, so neither way is written. */
  'type-family': { node: 'TEXT', put: () => ({ why: "Figma's fontName holds one family and the font's own style name; the contract states a family list and a numeric weight" }), get: () => ({ why: 'not written' }) },
  plate: { put: (v, c) => paints('fills', paintOf(v, c)), get: (f) => paintBack(f.fills) },
  ink: { node: 'TEXT', put: (v, c) => paints('fills', paintOf(v, c)), get: (f) => paintBack(f.fills) },
  shade: { put: (v) => { const e = shadowOf(v); return e.why ? e : { fields: { effects: e }, bound: {} }; }, get: (f) => shadowBack(f.effects) },
  edge: {
    put: (v, c) => {
      const w = String(v).trim().split(/\s+/);
      if (w.length !== 3 || w[1] !== 'solid') return { why: `${JSON.stringify(v)} is not <width> solid <colour>` };
      const width = lengthField(w[0], c), p = paintOf(w[2], c);
      if (width.why) return width;
      if (p.why) return p;
      return { fields: { strokeWeight: width.value, strokes: p }, bound: width.bound ? { strokeWeight: width.bound } : {} };
    },
    get: (f, b) => { const p = paintBack(f.strokes); return p.why ? p : typeof f.strokeWeight === 'number' ? { v: `${lengthBack(f.strokeWeight, b.strokeWeight)} solid ${p.v}` } : { why: 'no stroke weight' }; },
  },
  'edge-tint': { put: (v, c) => paints('strokes', paintOf(v, c)), get: (f) => paintBack(f.strokes) },
  'main-place': { put: (v) => (MAIN[v] ? { fields: { primaryAxisAlignItems: MAIN[v] }, bound: {} } : { why: `${v} has no Figma place` }), get: (f) => back(MAIN, f.primaryAxisAlignItems) },
  'cross-place': { put: (v) => (CROSS[v] ? { fields: { counterAxisAlignItems: CROSS[v] }, bound: {} } : { why: `${v} has no Figma place` }), get: (f) => back(CROSS, f.counterAxisAlignItems) },
  /* display: none is a hidden layer; flex and inline-flex are a row of auto layout (flex-direction unstated is row, CSS's
     initial value, css-flexbox-1 §5.1), and Figma holds no difference between them, so back it is not read. Unsized, a
     box's height is its content's (CSS 2.2 §10.6.3) and an inline-level box's width shrinks to fit (§10.3.9): Figma's
     AUTO sizing, the axes HUG; a block's auto width takes its container's, which a component's root has none of. */
  show: {
    put: (v) => (v === 'none' ? { fields: { visible: false }, bound: {} }
      : v === 'inline-flex' ? { fields: { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' }, bound: {} }
        : v === 'flex' ? { fields: { layoutMode: 'HORIZONTAL', counterAxisSizingMode: 'AUTO' }, bound: {} } : { why: `display: ${v} has no Figma field` }),
    get: (f) => (f.visible === false ? { v: 'none' } : { why: 'flex or inline-flex: Figma holds the row and not whether its box is inline' }),
  },
  /* flex: none is grow 0 (and shrink 0, basis auto: Figma holds no shrink, README's leave-outs); back, grow 0 is also
     flex's initial 0 1 auto, so it is not read. */
  grows: { put: (v) => (v === 'none' ? { fields: { layoutGrow: 0 }, bound: {} } : { why: `flex: ${v} is not written yet` }), get: () => ({ why: 'layoutGrow 0 is flex: none or flex: 0 1 auto' }) },
  across: { put: (v, c) => one('width', lengthField(v, c)), get: (f, b) => num(f, b, 'width') },
  down: { put: (v, c) => one('height', lengthField(v, c)), get: (f, b) => num(f, b, 'height') },
  /* exception 3: the ring is a layer of its own, sized from Figma's laid-out size, the drawer's; figma.json holds no field for it */
  ring: { put: () => ({ why: "exception 3: the ring is a layer of its own, sized from Figma's laid-out size when drawn" }), get: () => ({ why: 'not written' }) },
  'ring-offset': { put: () => ({ why: "exception 3: the ring is a layer of its own, sized from Figma's laid-out size when drawn" }), get: () => ({ why: 'not written' }) },
};
function one(field, l) { return l.why ? l : { fields: { [field]: l.value }, bound: l.bound ? { [field]: l.bound } : {} }; }
function paints(field, p) { return p.why ? p : { fields: { [field]: p }, bound: {} }; }
function num(f, b, field) { return typeof f[field] === 'number' ? { v: lengthBack(f[field], b[field]) } : { why: `no ${field}` }; }
