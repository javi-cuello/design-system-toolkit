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
  /* padding-block is its start and end, one value for both or two (css-logical-1 §6.4); in left-to-right horizontal its
     start is the top, its end the bottom. Back, equal paddings are one value, else the two. */
  'pad-block': {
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
  /* fontName holds one family and a style (FontName, figma-nodes.json objects.FontName): the list's first family is
     written, and back it is the whole value, so the writer names the fallbacks lost. The style is the font's own name for
     a weight, which no fact here gives: it is left for the drawer, which reads the font's styles, never guessed. */
  'type-family': {
    node: 'TEXT',
    put: (v) => { const first = String(v).split(',')[0].trim().replace(/^(["'])(.*)\1$/, '$2'); return first ? { fields: { fontName: { family: first } }, bound: {} } : { why: 'no family' }; },
    get: (f) => (typeof f.fontName?.family === 'string' ? { v: f.fontName.family } : { why: 'no font family' }),
  },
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
     AUTO sizing, the axes HUG; a block's auto width takes its container's, which a component's root has none of. Back, a
     horizontal row is flex, the one of the two it states whole; the writer names inline-flex's inline lost, as the
     tests' ruling on a box's inline display has it. Any other layoutMode is not read. */
  /* display: block on a layer is a frame with no auto layout (layoutMode NONE): its children placed, not flowed, and
     its size its own; back, NONE is block. */
  show: {
    put: (v) => (v === 'none' ? { fields: { visible: false }, bound: {} }
      : v === 'block' ? { fields: { layoutMode: 'NONE' }, bound: {} }
      : v === 'inline-flex' ? { fields: { layoutMode: 'HORIZONTAL', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO' }, bound: {} }
        : v === 'flex' ? { fields: { layoutMode: 'HORIZONTAL', counterAxisSizingMode: 'AUTO' }, bound: {} } : { why: `display: ${v} has no Figma field` }),
    get: (f) => (f.visible === false ? { v: 'none' } : f.layoutMode === 'HORIZONTAL' ? { v: 'flex' } : f.layoutMode === 'NONE' ? { v: 'block' } : { why: `layoutMode ${f.layoutMode ?? 'unset'} is not read` }),
  },
  /* flex is grow, shrink and basis (css-flexbox-1 §7.1). Figma's layoutGrow is the grow; an auto-layout child never
     shrinks below its own size and starts from it, so shrink 0 and basis auto: flex: none is grow 0, and `<n> 0 auto`
     grow n. Back the same: grow 0 is none, grow n is `<n> 0 auto`. Any other flex is named lost by the writer. */
  grows: {
    put: (v) => { const s = String(v).trim(), m = /^(\d*\.?\d+) 0 auto$/.exec(s); return s === 'none' ? { fields: { layoutGrow: 0 }, bound: {} } : m ? { fields: { layoutGrow: Number(m[1]) }, bound: {} } : { why: `flex: ${v} is not none or <grow> 0 auto, which Figma holds` }; },
    get: (f) => (typeof f.layoutGrow !== 'number' ? { why: 'no layoutGrow' } : { v: f.layoutGrow === 0 ? 'none' : `${f.layoutGrow} 0 auto` }),
  },
  across: { put: (v, c) => one('width', lengthField(v, c)), get: (f, b) => num(f, b, 'width') },
  down: { put: (v, c) => one('height', lengthField(v, c)), get: (f, b) => num(f, b, 'height') },
  /* exception 3: the ring is a layer of its own, sized from Figma's laid-out size, the drawer's; figma.json holds no field for it */
  ring: { put: () => ({ why: "exception 3: the ring is a layer of its own, sized from Figma's laid-out size when drawn" }), get: () => ({ why: 'not written' }) },
  'ring-offset': { put: () => ({ why: "exception 3: the ring is a layer of its own, sized from Figma's laid-out size when drawn" }), get: () => ({ why: 'not written' }) },
};
function one(field, l) { return l.why ? l : { fields: { [field]: l.value }, bound: l.bound ? { [field]: l.bound } : {} }; }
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
/* Each svg attribute's Figma field, by the table's field name: put(value) → { fields } or { why }; get(field's value)
   → { v } or nothing where the field says nothing of it. strokeMiterLimit is SVG's miter limit
   (https://developers.figma.com/docs/plugins/api/properties/nodes-strokemiterlimit/); dashPattern the dash and gap
   lengths in px (https://developers.figma.com/docs/plugins/api/properties/nodes-dashpattern/), an even count, since SVG
   repeats an odd one (painting.html#StrokeDasharrayProperty) and Figma does not say it does. */
const paintField = (field) => ({
  put: (v) => { if (v === 'none') return { fields: { [field]: [] } }; const c = colourOf(v); return c.why ? c : { fields: { [field]: [{ type: 'SOLID', color: c.color, opacity: c.opacity, visible: true, blendMode: 'NORMAL' }] } }; },
  get: (p) => (!Array.isArray(p) ? undefined : !p.length ? { v: 'none' } : p.length === 1 && p[0].type === 'SOLID' && p[0].opacity === 1 ? { v: p[0].color } : undefined),
});
export const SVG_FIELD = {
  vectorPaths: { put: (v) => { const d = absolutePath(v); return d.why ? d : { fields: { vectorPaths: [{ windingRule: 'NONZERO', data: d.data }] } }; }, get: (p) => (p?.length === 1 ? { v: p[0].data } : undefined) },
  fills: paintField('fills'),
  strokes: paintField('strokes'),
  strokeWeight: { put: (v) => { const n = Number(v); return Number.isFinite(n) ? { fields: { strokeWeight: n } } : { why: 'not a number' }; }, get: (n) => (typeof n === 'number' ? { v: String(n) } : undefined) },
  strokeCap: { put: (v) => (CAP[v] ? { fields: { strokeCap: CAP[v] } } : { why: `${v} has no StrokeCap` }), get: (x) => (backOf(CAP, x) ? { v: backOf(CAP, x) } : undefined) },
  strokeJoin: { put: (v) => (JOIN[v] ? { fields: { strokeJoin: JOIN[v] } } : { why: `${v} has no StrokeJoin` }), get: (x) => (backOf(JOIN, x) ? { v: backOf(JOIN, x) } : undefined) },
  strokeMiterLimit: { put: (v) => { const n = Number(v); return Number.isFinite(n) && n >= 1 ? { fields: { strokeMiterLimit: n } } : { why: 'not a number of 1 or more' }; }, get: (n) => (typeof n === 'number' ? { v: String(n) } : undefined) },
  dashPattern: {
    put: (v) => { if (v === 'none') return { fields: { dashPattern: [] } }; const n = v.split(/[\s,]+/).map(numberOf); return n.some((x) => x === null) ? { why: 'a dash length not in px' } : n.length % 2 ? { why: 'an odd count of dashes, which SVG repeats and Figma is not said to' } : { fields: { dashPattern: n } }; },
    get: (p) => (!Array.isArray(p) ? undefined : { v: p.length ? p.join(' ') : 'none' }),
  },
};

/* A path's d in Figma's own spelling (VectorPath.data: absolute M, L, Q, C and Z, numbers apart by spaces): the shape
   the same, its spelling not (relative commands and H, V made absolute L). S, T and A have no Figma command: { why }. */
function absolutePath(d) {
  const tokens = String(d).match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || [];
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0, cmd = null, i = 0;
  const num = () => { const n = Number(tokens[i++]); if (!Number.isFinite(n)) throw new Error('a command lacks its numbers'); return n; };
  const fmt = (n) => String(Math.round(n * 1e6) / 1e6);
  try {
    while (i < tokens.length) {
      if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
      else if (!cmd) return { why: 'a path that starts with no command' };
      const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
      if (C === 'Z') { out.push('Z'); x = sx; y = sy; cmd = null; continue; }
      if (C === 'M' || C === 'L') { x = ox + num(); y = oy + num(); out.push(`${C} ${fmt(x)} ${fmt(y)}`); if (C === 'M') { sx = x; sy = y; cmd = rel ? 'l' : 'L'; } }
      else if (C === 'H') { x = ox + num(); out.push(`L ${fmt(x)} ${fmt(y)}`); }
      else if (C === 'V') { y = (rel ? y : 0) + num(); out.push(`L ${fmt(x)} ${fmt(y)}`); }
      else if (C === 'C' || C === 'Q') {
        const pts = [];
        for (let k = 0; k < (C === 'C' ? 3 : 2); k++) pts.push([ox + num(), oy + num()]);
        [x, y] = pts[pts.length - 1];
        out.push(`${C} ${pts.map(([a, b]) => `${fmt(a)} ${fmt(b)}`).join(' ')}`);
      } else return { why: `the command ${cmd} has no Figma command` };
    }
  } catch (e) { return { why: e.message }; }
  return { data: out.join(' ') };
}
