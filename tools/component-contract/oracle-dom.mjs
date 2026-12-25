#!/usr/bin/env node
/*
 * The round trip's phase 2 (contract → code) held to an outside oracle: the generated code (to-markup's web component
 * and to-code's sheet, on site.mjs's own page) rendered in headless Chrome at every combination the contract expands
 * to, read by a reader of this file's own and held to expand(contract, props). It never calls from-code, and the
 * reader is given no design input: it reads the DOM's boxes and computed styles, and the contract side is resolved
 * from the snapshot's tokens, never from the generator's CSS names.
 *
 *   node tools/component-contract/oracle-dom.mjs --project <label> [--panel] [components…] [--max <n>] [--pixels [--pixels-max <n>] [--images <dir>]] [--out <file>]
 *
 * Parts are found by the generator's own part attribute (`data-part`, to-code's partSeg; inside a placed component,
 * that component's own), never by a design id. Per part and combination it reads the box (x, y, w, h from the root's),
 * padding, gap, direction, radius, fills, strokes (a border, an inset shadow or an outline), text style and colour,
 * opacity and whether it is drawn, and compares each with what the contract says there, a number within geometry.mjs's
 * TOLERANCE by parity's `near`, a colour per channel (0..1) within the same. Rows are
 * `{ at: '<combination>/<part>.<field>', contract, drawn, kind }`. A component "matches the contract" only with no row,
 * nothing unread, no part skipped (one with no element to find) and every combination read (`matches`).
 * What this reader does not compare (a gradient, several fills, a shadow, a paint style, a fill or hug size) is
 * counted per component as `unread`, never a row. `--pixels` also renders each stored variant and compares it with
 * Figma's own PNG of that variant (REST /v1/images, the token as tools/snapshot/version.cjs finds it) by looks.mjs's
 * comparison; reported apart, never a row.
 *
 * What only CSS states (a border's style, a filter, a transition, a percentage, a colour that is worked out) is judged by
 * `judge` on the computed values as strings, the page giving no more than PROPS' values. Where the page gives only what a
 * written form comes to (currentcolor, color-mix(), a percentage's used px), the two are compared by that and the form is
 * said in `unread`; a value this file cannot work out is said there too, never passed.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { expand, variantDefaults, contractLibrary } from './layers.mjs';
import { foldedLibrary, plainFocus } from './fold-states.mjs';
import { selfSiteFiles, ELEMENT } from './site.mjs';
import { serveSite, facesMissing } from './served.mjs';
import { facesOf } from './faces.mjs';
import { entryOf, entrySample, pseudoName, pseudoClasses, heldValue, HOUSE } from './to-code.mjs';
import { propsOf } from './to-markup.mjs';
import { chainsOf } from './part-chains.mjs';
import { TOLERANCE } from './geometry.mjs';
import { near } from '../parity/schema.mjs';
import { ASKED, CURVES, heldBy, pageOnlyLines } from '../parity/page-only.mjs';
import { CLEARED, familyNamed, rawColour } from './rules.mjs';
import { partHome } from '../tokens/from-snapshot.mjs';
import { WEIGHTS, parseColour, splitTop } from '../parity/values.mjs';
import { srgbToOklab, oklabToLinearSrgb, linearToSrgb } from '../shared/colour.js';
import { launch, pool, navigate, call, waitFor, media, forceState, releaseStates, screenshot } from '../shared/cdp.mjs';

const req = createRequire(import.meta.url);
const { limited } = req('../shared/figma-rest.cjs');

/* ---------- the contract's side ---------- */

const weightOf = (w) => (typeof w === 'number' ? w : /^\d+$/.test(String(w)) ? +w : WEIGHTS[String(w || '').toLowerCase().replace(/[\s_-]|italic/g, '')] ?? null);
const SIDES = ['top', 'end', 'bottom', 'start'];
const isColour = (v) => rawColour(v) || /^transparent$/i.test(v);

/* Each prop a layer is chosen by (a variant's or a conditional part's), across its values, less the invalid. */
export function combosOf(c) {
  const keys = [...new Set([...(c.variants || []).flatMap((v) => Object.keys(v.when || {})), ...Object.values(c.when || {}).flatMap((w) => Object.keys(w))])].filter((k) => c.props && c.props[k]);
  const values = (k) => { const p = c.props[k]; return p.type === 'boolean' ? [false, true] : p.values || [p.default]; };
  const bad = (m) => (c.invalid || []).some((w) => Object.entries(w).every(([k, v]) => m[k] === v));
  return keys.reduce((acc, k) => acc.flatMap((m) => values(k).map((v) => ({ ...m, [k]: v }))), [{}]).filter((m) => !bad(m));
}

/* A token's value under the modes a part sits in: per collection, the mode its axis is set to, else its default; one that
   points into another collection read there, in that one's mode. */
export function resolver(tokens) {
  const { axesOf } = req('../tokens/modes.cjs');
  const { baseMode, modesPinned, twoModes, reachOf, valueAt, readings, told, vouched } = req('../snapshot/tokens.cjs');
  const cols = Object.entries((tokens && tokens.collections) || {}).map(([name, e]) => ({ name, modes: e.modes || [], base: baseMode(e), values: e.values || {} }));
  let axes = [];
  try { axes = axesOf(cols.map(({ name, modes }) => ({ name, modes }))); } catch { /* no axes */ }
  const pinOf = (col, modes) => { const axis = axes.find((a) => (a.names || []).includes(col.name)); return axis && modes[axis.key]; };
  const fits = (col, modes) => { const pin = pinOf(col, modes); return pin ? modesPinned(col, pin) : []; };
  const modeFor = (col, modes) => { const fit = fits(col, modes); return fit.length === 1 ? fit[0] : col.base; };
  const value = (name, modes = {}, home = null) => {
    const open = cols.filter((c) => fits(c, modes).length > 1);
    for (const col of cols) {
      if (home && col.name !== home) continue;
      const m = modeFor(col, modes), two = open.length && Object.hasOwn(col.values[m] || {}, name) && open.find((c) => reachOf(tokens, col.name, name).through.includes(c.name));
      // (a mode two of a collection's fit is neither: no value is known there, and the run says so)
      if (two) return vouched({ value: undefined, unsaid: twoModes(name, two.name, pinOf(two, modes), fits(two, modes)) }).value;
      if (Object.hasOwn(col.values[m] || {}, name)) return told(valueAt(tokens, col.name, m, name, Object.fromEntries(cols.map((c) => [c.name, modeFor(c, modes)])))).value;
    }
    return undefined;
  };
  // (the same token in each of its collection's modes, by mode: a row whose drawn value is one of these is the page's
  // base mode, not the part's)
  value.modes = (name) => { for (const col of cols) if (col.modes.some((m) => Object.hasOwn(col.values[m] || {}, name))) return Object.fromEntries(readings(tokens, col.name, name).map(told).filter((r) => 'value' in r && !r.unread).map((r) => [[...new Set(r.met.filter(([c]) => cols.find((x) => x.name === c).modes.length > 1).map(([, m]) => m))].join(', '), r.value])); return {}; };
  return value;
}

/* A text style as CSS reads it: size, line height and letter spacing in px, weight as a number, the first family. */
export function textStyleOf(tokens, name, value = null, modes = {}) {
  const lit = /^literal (\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?|normal) (\d+)(?: italic)? (.+)$/.exec(name || '');
  if (lit) return { size: +lit[1], lineHeight: lit[2] === 'normal' ? null : +lit[2], weight: +lit[3], family: lit[4].replace(/^["']|["']$/g, ''), letterSpacing: null };
  const s = ((tokens && tokens.textStyles) || []).find((x) => x.name === name);
  if (!s) return null;
  const a = s.authored || {};
  const lh = a.lineHeight ? (a.lineHeight.unit === 'PIXELS' ? a.lineHeight.value : a.lineHeight.unit === 'PERCENT' ? (s.size * a.lineHeight.value) / 100 : null)
    : typeof s.lineHeight === 'number' ? (s.lineHeight < 4 ? s.lineHeight * s.size : s.lineHeight) : null;
  const ls = a.letterSpacing ? (a.letterSpacing.unit === 'PIXELS' ? a.letterSpacing.value : (s.size * a.letterSpacing.value) / 100) : typeof s.letterSpacing === 'number' ? s.letterSpacing * s.size : null;
  // (a field a variable is bound to draws that variable's value at the part's modes, as Figma draws it; one the tokens do
  // not tell from another of its name keeps the style's own value)
  const bound = (f) => { const b = s.bound && s.bound[f]; const { home } = b && value ? partHome(tokens, b) : {}; return home ? value(b.name, modes, home) : undefined; };
  const bw = bound('fontWeight'), bf = bound('fontFamily'), bs = bound('fontSize'), bl = bound('lineHeight'), bls = bound('letterSpacing');
  return { size: typeof bs === 'number' ? bs : s.size, lineHeight: typeof bl === 'number' ? bl : lh, weight: bw !== undefined ? weightOf(bw) : weightOf(s.weight), family: typeof bf === 'string' ? bf : s.family, letterSpacing: typeof bls === 'number' ? bls : ls, bound: Object.fromEntries(['fontWeight', 'fontFamily', 'fontSize', 'lineHeight', 'letterSpacing'].filter((f) => s.bound && s.bound[f]).map((f) => [f, s.bound[f].name])) };
}

/* ---------- what only CSS states, judged on the computed values as strings ---------- */

/* The computed form of each is its specification's "Computed value" line; the resolved value getComputedStyle gives is
   that, but the used px for width, height and margin where a box is drawn (CSSOM §9, Resolved Values). */
const EDGES = ['top', 'right', 'bottom', 'left'], CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
// (each shorthand's longhands: https://www.w3.org/TR/css-transitions-2/#transition-shorthand-property, https://www.w3.org/TR/css-animations-1/#animation)
const LISTS = { transition: ['property', 'duration', 'timing-function', 'delay', 'behavior'],
  animation: ['name', 'duration', 'timing-function', 'delay', 'iteration-count', 'direction', 'fill-mode', 'play-state'] };
const text = (v) => String(v).trim().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ', ').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');
/* Split on spaces outside parentheses. */
const words = (v) => text(v).match(/(?:[^\s()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))+/g) || [];

/* A length in px, its functions worked out (CSS Values 4 §10: calc, min, max, clamp); a unit whose size `at` does not
   give (`pct` what 100% is, `em`, `rem`, `vw` and `vh` in px) or any other word is undefined, never a guess. */
export function lengthOf(v, at = {}) {
  const toks = String(v).trim().toLowerCase().match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?(?:%|[a-z]+)?|[a-z-]+\(|[-+*/(),]|\S+/g) || [];
  let i = 0, bad = false;
  const fail = () => { bad = true; return { n: 0, u: 0 }; };
  const UNIT = { '%': at.pct, em: at.em, rem: at.rem, vw: at.vw, vh: at.vh, vi: at.vw, vb: at.vh };
  const one = () => {
    const t = toks[i++];
    if (t === undefined) return fail();
    if (t === '(' || t === 'calc(') { const x = sum(); return toks[i++] === ')' ? x : fail(); }
    if (/^(min|max|clamp)\($/.test(t)) {
      const a = [sum()]; while (toks[i] === ',') { i++; a.push(sum()); }
      if (toks[i++] !== ')' || a.some((x) => x.u !== a[0].u) || (t === 'clamp(' && a.length !== 3)) return fail();
      const n = a.map((x) => x.n);
      return { n: t === 'min(' ? Math.min(...n) : t === 'max(' ? Math.max(...n) : Math.max(n[0], Math.min(n[1], n[2])), u: a[0].u };
    }
    const m = /^([+-]?[\d.]+(?:e[+-]?\d+)?)(%|[a-z]+)?$/.exec(t);
    if (!m) return fail();
    if (!m[2]) return { n: +m[1], u: 0 };
    if (m[2] === 'px') return { n: +m[1], u: 1 };
    const of = UNIT[m[2]];
    return typeof of === 'number' ? { n: +m[1] * of / (m[2] === 'em' || m[2] === 'rem' ? 1 : 100), u: 1 } : fail();
  };
  const product = () => { let a = one(); while (toks[i] === '*' || toks[i] === '/') { const op = toks[i++], b = one(); if (op === '/' ? b.u || !b.n : a.u && b.u) return fail(); a = op === '*' ? { n: a.n * b.n, u: a.u || b.u } : { n: a.n / b.n, u: a.u }; } return a; };
  function sum() { let a = product(); while (toks[i] === '+' || toks[i] === '-') { const op = toks[i++], b = product(); if (a.u !== b.u) return fail(); a = { n: op === '+' ? a.n + b.n : a.n - b.n, u: a.u }; } return a; }
  const x = sum();
  return bad || i !== toks.length || (!x.u && x.n !== 0) ? undefined : x.n;
}

/* A colour as { space, ch }: sRGB channels and alpha 0..1, or color(display-p3 …)'s own, which CSS Color 4 §15 keeps in the
   computed value; null for one this cannot read. */
const readColour = (v) => {
  const p3 = /^color\(\s*display-p3\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/i.exec(text(v));
  if (p3) return { space: 'display-p3', ch: [+p3[1], +p3[2], +p3[3], p3[4] === undefined ? 1 : +p3[4] / (p3[5] ? 100 : 1)] };
  if (/^transparent$/i.test(text(v))) return { space: 'srgb', ch: [0, 0, 0, 0] };
  const c = parseColour(v);
  return c && { space: 'srgb', ch: [c[0] / 255, c[1] / 255, c[2] / 255, c[3]] };
};
const alike = (a, b) => a.space === b.space && a.ch.every((v, i) => Math.abs(v - b.ch[i]) <= TOLERANCE + 1e-9);
/* color-mix() in sRGB or OKLab, worked out (CSS Color 5 §3: percentages made to sum to 100, premultiplied, a sum under 100
   an alpha); another space, or a colour not read, is null. */
export function mixOf(v) {
  const m = /^color-mix\((.*)\)$/i.exec(text(v)), a = m && splitTop(m[1]).map((x) => x.trim());
  if (!a || a.length !== 3 || !/^in (srgb|oklab)$/i.test(a[0])) return null;
  const two = a.slice(1).map((x) => { const p = /(?:^|\s)([\d.]+)%(?=\s|$)/.exec(x), c = readColour(p ? x.replace(p[0], '').trim() : x); return { p: p ? +p[1] : null, c }; });
  if (two.some((x) => !x.c || x.c.space !== 'srgb')) return null;
  let [p, q] = two.map((x) => x.p);
  if (p === null && q === null) p = q = 50; else if (p === null) p = 100 - q; else if (q === null) q = 100 - p;
  const total = p + q; if (!(total > 0)) return null;
  const ok = /oklab/i.test(a[0]), to = (c) => (ok ? srgbToOklab({ r: c[0], g: c[1], b: c[2] }) : c.slice(0, 3)), w = [p / total, q / total];
  const al = two.map((x) => x.c.ch[3]), alpha = al[0] * w[0] + al[1] * w[1], [A, B] = two.map((x) => to(x.c.ch));
  const ch = alpha ? A.map((x, i) => (x * al[0] * w[0] + B[i] * al[1] * w[1]) / alpha) : [0, 0, 0];
  return { space: 'srgb', ch: [...(ok ? oklabToLinearSrgb(...ch).map((x) => Math.min(1, Math.max(0, linearToSrgb(x)))) : ch), alpha * Math.min(1, total / 100)] };
}

const seconds = (t) => { const m = /^([+-]?[\d.]+(?:e[+-]?\d+)?)(ms|s)$/i.exec(t); return m && +(+m[1] / (/ms/i.test(m[2]) ? 1000 : 1)).toFixed(6); };
/* One longhand's value in one spelling: a time in s, a named easing as the curve it is (page-only.mjs CURVES). */
const motion = (v) => { const t = text(v).toLowerCase(), s = seconds(t); return s !== null ? `${s}s` : Object.hasOwn(CURVES, t) ? `cubic-bezier(${CURVES[t].join(', ')})` : t === 'step-start' ? 'steps(1, start)' : t === 'step-end' ? 'steps(1)' : t.replace(/(^|[ (])\./g, '$10.').replace(/^(steps\(\d+), (?:jump-)?end\)$/, '$1)'); };
/* A transition or animation shorthand's items by longhand, each unsaid one at its initial value (CSS Transitions 1 §2.5,
   CSS Animations 1 §3.9: the first time is the duration, the second the delay). */
function listed(kind, v) {
  // (each longhand's words: https://www.w3.org/TR/css-animations-1/#animation, https://www.w3.org/TR/css-transitions-2/#transition-behavior-property)
  const KEY = kind === 'transition' ? { behavior: /^(allow-discrete|normal)$/i } : { 'iteration-count': /^(infinite|[\d.]+)$/i, direction: /^(normal|reverse|alternate|alternate-reverse)$/i, 'fill-mode': /^(none|forwards|backwards|both)$/i, 'play-state': /^(running|paused)$/i };
  return splitTop(v).map((item) => {
    const o = kind === 'transition' ? { property: 'all', behavior: 'normal' } : { name: 'none', 'iteration-count': '1', direction: 'normal', 'fill-mode': 'none', 'play-state': 'running' };
    Object.assign(o, { duration: '0s', delay: '0s', 'timing-function': 'ease' });
    const set = new Set();
    for (const w of words(item)) {
      const k = seconds(w) !== null ? (set.has('duration') ? 'delay' : 'duration')
        : !set.has('timing-function') && (/^(cubic-bezier|steps|linear)\(/i.test(w) || /^(linear|ease(-in)?(-out)?|step-(start|end))$/i.test(w)) ? 'timing-function'
          : Object.keys(KEY).find((x) => !set.has(x) && KEY[x].test(w)) || (kind === 'transition' ? 'property' : 'name');
      set.add(k); o[k] = w;
    }
    return o;
  });
}

const DEG = { deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 };
const degrees = (v) => { const m = /^([+-]?[\d.]+)(deg|grad|rad|turn)$/i.exec(text(v)); return m && +(+m[1] * DEG[m[2].toLowerCase()]).toFixed(4); };
/* The filter functions but blur() and drop-shadow(), which the contract keeps as shadow layers: a percentage as the number it
   is, an unsaid amount its default, an angle in degrees (Filter Effects 1 §6). */
const filters = (v) => words(v).filter((f) => !/^(blur|drop-shadow)\(|^none$/i.test(f)).map((f) => {
  const m = /^([a-z-]+)\((.*)\)$/i.exec(f); if (!m || /^url$/i.test(m[1])) return f;
  const k = m[1].toLowerCase(), a = m[2].trim();
  return `${k}(${k === 'hue-rotate' ? degrees(a || '0deg') ?? (a === '0' ? 0 : a) : a === '' ? 1 : /%$/.test(a) ? parseFloat(a) / 100 : +a})`;
}).join(' ');
/* A repeating gradient: { fn, head, stops }, a linear one's head its angle; null where a stop is not a colour read and its
   places (CSS Images 4 §3.5.2: a stop of two places is two stops). */
function repeating(v) {
  const m = /^(repeating-(?:linear|radial|conic)-gradient)\((.*)\)$/i.exec(text(v)); if (!m) return null;
  const parts = splitTop(m[2]).map((x) => x.trim()), linear = /linear/i.test(m[1]), SIDE = { 'to top': 0, 'to right': 90, 'to bottom': 180, 'to left': 270 };
  let head = linear ? 180 : '';
  if (!readColour(words(parts[0])[0])) { const h = parts.shift(); head = linear ? degrees(h) ?? SIDE[h.toLowerCase()] ?? h : h; }
  const stops = [];
  for (const p of parts) {
    const w = words(p), c = w.map(readColour), at = c.findIndex(Boolean); if (at < 0) return null;
    const places = w.filter((_, i) => i !== at).map((x) => (/%$/.test(x) ? `${parseFloat(x)}%` : degrees(x) ?? lengthOf(x)));
    if (places.length > 2 || places.includes(undefined)) return null;
    for (const place of places.length ? places : [null]) stops.push({ c: c[at], place });
  }
  return { fn: m[1].toLowerCase(), head, stops };
}
/* corner-shape's words as the superellipse() each computes to (CSS Borders 4, corner-shape). */
// (https://drafts.csswg.org/css-borders-4/#corner-shape-value)
const CURVE = { round: '1', squircle: '2', square: 'infinity', bevel: '0', scoop: '-1', notch: '-infinity' };
const curve = (v) => { const t = text(v).toLowerCase(), m = /^superellipse\((.*)\)$/.exec(t); return m ? m[1] : CURVE[t] ?? t; };
/* border-radius as its four corners' two radii (CSS Backgrounds 3 §4.1). */
const corners = (v) => { const four = (x) => { const [a, b = a, c = a, d = b] = words(x); return [a, b, c, d]; }, [h, y = h] = String(v).split('/'); const H = four(h), V = four(y); return H.map((x, i) => [x, V[i]]); };
const areas = (v) => [...String(v).matchAll(/"([^"]*)"|'([^']*)'/g)].map((m) => (m[1] ?? m[2]).trim().replace(/\.+/g, '.').replace(/\s+/g, ' ')).join(' / ') || text(v);
const axes = (v) => Object.fromEntries([...String(v).matchAll(/["']([^"']{4})["']\s+([-+\d.e]+)/g)].map((m) => [m[1], +m[2]]));

/* Each fact `judge` holds, by the contract's name for it: `reads`, the page's computed values it is held to (PROPS; one led by
   `=` as it was computed before layout), and `judge`, which holds it. `own` and `row`: what its size is worked out from besides,
   on the part and on its flex row (sizeAt). */
export const kebab = (f) => f.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const edges = (last) => EDGES.map((k) => `border-${k}-${last}`);
// (a value the page gives back as one word or number)
const word = { judge: ({ want, css, reads: [p], missing }) => missing(p) || (text(want).toLowerCase() === text(css[p]).toLowerCase() ? {} : { drawn: css[p] }) };
const len = { judge: ({ reads: [p], missing, length }) => missing(p) || length(p) };
const plain = { judge: ({ reads: [p], missing, colour }) => missing(p) || colour(p) };
const list = (field) => ({ reads: LISTS[field].map((l) => `${field}-${l}`), judge: ({ want, css, missing }) => {
  const keys = LISTS[field].filter((k) => k !== 'behavior' || css['transition-behavior']), gone = missing(...keys.map((k) => `${field}-${k}`)); if (gone) return gone;
  const w = listed(field, want), g = Object.fromEntries(keys.map((k) => [k, splitTop(css[`${field}-${k}`])])), head = keys[0], norm = (k, v) => (k === 'duration' && text(v) === 'auto' ? '0s' : k === 'name' ? text(v) : motion(v));
  const off = g[head].length !== w.length ? [head] : keys.filter((k) => w.some((o, i) => norm(k, o[k]) !== norm(k, g[k][i % g[k].length])));
  return off.length ? { drawn: off.map((k) => `${field}-${k}: ${css[`${field}-${k}`]}`).join('; ') } : {};
} });
const size = (field) => ({ reads: [`=${field}`], own: ['box-sizing'], row: ['flex-grow', 'flex-wrap'], judge: ({ want, at, unread }) => {
  const z = (at.size || {})[field] || {}, px = lengthOf(want, { ...at, pct: z.inner });
  if (px === undefined || z.used === undefined) return unread(`${text(want)} seen only as the px it takes`);
  if (sameN(px, z.used)) return unread('its share or function seen only as the px it comes to');
  if (!z.shrinks || z.used >= px || !z.full) return { drawn: z.used };
  return unread(z.grown ? `${text(want)} in a full flex row beside an item that grows: shrunk or not, unread` : `${text(want)} shrunk by its flex row`);
} });
// the ones a part states as CSS writes them (factsOf takes them as they are)
const AS_WRITTEN = {
  // (cursor's images come back as absolute addresses, CSS UI 4 §5.1.1: its keyword alone is held)
  cursor: { judge: (j) => (!j.missing('cursor') && /url\(/i.test(j.want) ? (text(splitTop(j.want).pop()) === text(splitTop(j.css.cursor).pop()) ? j.unread('an image\'s address is not compared') : { drawn: j.css.cursor }) : word.judge(j)) },
  whiteSpace: word, wordBreak: word, hyphens: word, zIndex: word, flexShrink: word,
  positionAnchor: { judge: ({ want, css, reads: [p], missing }) => missing(p) || (text(want) === text(css[p]) ? {} : { drawn: css[p] }) },
  textDecorationStyle: word, textDecorationSkipInk: word, textWrapStyle: word, hangingPunctuation: word, writingMode: word,
  transition: list('transition'), animation: list('animation'),
  filter: { judge: ({ want, css, missing, unread }) => missing('filter') || (/url\(/i.test(want) ? unread('an image\'s address is not compared') : filters(want) === filters(css.filter) ? {} : { drawn: css.filter }) },
  cornerShape: { reads: [...CORNERS.map((k) => `corner-${k}-shape`), 'corner-shape'], judge: ({ want, css, reads, missing }) => { const ps = reads.slice(0, 4); return missing(...ps) || (ps.every((p) => curve(css[p]) === curve(want)) ? {} : { drawn: ps.map((p) => css[p]).join(' ') }); } },
  margin: { reads: EDGES.flatMap((k) => [`margin-${k}`, `=margin-${k}`]), judge: ({ want, css, at, missing, unread }) => {
    const gone = missing(...EDGES.map((k) => `margin-${k}`)); if (gone) return gone;
    const w = corners(want).map((c) => c[0]), got = EDGES.map((k) => lengthOf(css[`margin-${k}`])), auto = w.map((v) => /^auto$/i.test(v));
    if (w.some((v, i) => { const n = auto[i] ? undefined : lengthOf(v, at); return n !== undefined && !sameN(n, got[i]); }) || [[0, 2], [1, 3]].some(([a, b]) => auto[a] && auto[b] && !sameN(got[a], got[b]))) return { drawn: EDGES.map((k) => css[`margin-${k}`]).join(' ') };
    return auto.some(Boolean) ? unread('auto seen only as the px it takes') : w.some((v) => lengthOf(v, at) === undefined) ? unread('a share seen only as the px it takes') : {};
  } },
  flexBasis: len, textDecorationOffset: { ...len, reads: ['text-underline-offset'] }, textDecorationThickness: len,
};
const JUDGED = { ...AS_WRITTEN,
  fontStyle: word,
  // (a function that sets a size is px once computed)
  fontSize: { judge: (j) => { const r = len.judge(j); return r.drawn || r.unread ? r : j.unread('its function seen only as the px it comes to'); } },
  color: plain, textDecorationColor: plain,
  background: { reads: ['background-color', 'background-image'], judge: (j) => {
    const { want, css, missing, unread } = j;
    if (!/^repeating-/i.test(text(want))) return plain.judge(j);
    const gone = missing('background-image'); if (gone) return gone;
    const w = repeating(want), g = repeating(css['background-image']), drawn = { drawn: css['background-image'] };
    if (!/^repeating-/i.test(css['background-image'])) return drawn;
    if (!w || !g) return unread('a stop not read');
    if (w.fn !== g.fn || w.stops.length !== g.stops.length || w.stops.some((x, i) => !alike(x.c, g.stops[i].c) || !(x.place === g.stops[i].place || sameN(x.place, g.stops[i].place)))) return drawn;
    return w.head === g.head ? {} : typeof w.head === 'number' && typeof g.head === 'number' ? drawn : unread(`its shape written ${w.head || 'by default'}, computed ${g.head || 'by default'}`);
  } },
  borderStyle: { reads: edges('style'), judge: ({ want, css, at, reads, missing }) => { const got = reads.map((p) => css[p]); return missing(...reads) || (got.every((v, i) => !(at.border || [1, 1, 1, 1])[i] || v === want) ? {} : { drawn: got.join(' ') }); } },
  borderColor: { reads: edges('color'), judge: ({ at, reads, unread, colour }) => { const i = (at.border || [1]).findIndex(Boolean); return i < 0 || (at.drawnBorder && !at.drawnBorder[i]) ? unread('the page draws the stroke by no border') : colour(reads[i]); } },
  radius: { reads: CORNERS.map((k) => `border-${k}-radius`), judge: ({ want, css, at, reads, missing, unread }) => {
    const gone = missing(...reads); if (gone) return gone;
    const got = reads.map((p) => { const [a, b = a] = words(css[p]); return [a, b]; }), rs = want.flatMap((c, i) => c.map((v, j) => judge('flexBasis', v, { 'flex-basis': got[i][j] }, at)));
    return rs.some((r) => r.drawn) ? { drawn: reads.map((p) => css[p]).join(', ') } : rs.some((r) => r.unread) ? unread('a radius not worked out') : {};
  } },
  width: size('width'), height: size('height'),
  gridTemplateAreas: { judge: ({ want, css, reads: [p], missing }) => missing(p) || (areas(want) === areas(css[p]) ? {} : { drawn: css[p] }) },
  // (the weight axis may be set by font-weight, CSS Fonts 4 §7.12 step 1)
  variationSettings: { reads: ['font-variation-settings', 'font-weight'], judge: ({ want, css, reads: [p, weight], missing }) => {
    const gone = missing(p); if (gone) return gone;
    const g = axes(css[p]);
    return Object.entries(want).every(([k, v]) => sameN(v, g[k] ?? (k === 'wght' ? +css[weight] : undefined))) ? {} : { drawn: css[p] };
  } },
  leadingTrim: { reads: ['text-box-trim', 'text-box-edge'], judge: ({ css, reads: [trim, edge], missing }) => missing(trim, edge) || (css[trim] === 'trim-both' && text(css[edge]) === 'cap alphabetic' ? {} : { drawn: `${css[trim]} ${css[edge]}` }) },
};
const readsOf = (f) => (JUDGED[f] ? JUDGED[f].reads || [kebab(f)] : []);
export const PROPS = [...new Set([...Object.keys(JUDGED).flatMap((f) => [...readsOf(f), ...(JUDGED[f].own || []), ...(JUDGED[f].row || [])]), ...ASKED])];
/* The properties the contract itself states of a part, by PROPS' names: compared where it states them, so never the page's own (heldBy). */
const statedOf = (x) => [...Object.keys(x.facts || {}).flatMap(readsOf), ...(x.direction ? ['flex-direction'] : []), ...(x.strokeColour !== undefined || x.strokeColours ? readsOf('borderColor') : [])];

/* What the contract wants of one fact against the part's computed values `css` (PROPS), as { drawn } where they differ, with
   { unread } where the page cannot tell, or {} where they are the same. `at`: { rem, em, vw, vh } in px, `border` the sides the contract draws
   and `drawnBorder` the page's border widths (top, right, bottom, left), `parentColor`, `size` { inner, used, shrinks } by axis (sizeAt). */
export function judge(field, want, css, at = {}) {
  const same = {}, unread = (why) => ({ unread: `${field}: ${why}` }), none = (...ps) => ps.find((p) => css[p] === undefined || css[p] === '');
  const missing = (...ps) => { const p = none(...ps); return p ? unread(`the browser computes no ${p}`) : null; };
  const colour = (prop) => {
    const got = readColour(css[prop] || ''), word = /^currentcolor$/i.test(text(want)), mix = /^color-mix\(/i.test(text(want));
    const from = field === 'color' ? at.parentColor : css.color, w = word ? from && readColour(from) : mix ? mixOf(want) : readColour(want);
    if (!w || !got) return unread(`${!w ? text(want) : css[prop]} not worked out`);
    if (!alike(w, got)) return { drawn: css[prop] };
    return word || mix ? unread(`${word ? 'currentcolor' : 'color-mix()'} seen only as the colour it comes to`) : same;
  };
  const length = (prop, got = css[prop]) => {
    const px = lengthOf(want, at), g = lengthOf(got, at);
    if (px !== undefined && g !== undefined && !/^[^(]*%$/.test(text(want)) && !/%/.test(got)) return sameN(px, g) ? same : { drawn: got };
    if (/\(/.test(want) && px === undefined) return unread(`${text(want)} not worked out`);
    const pct = (v) => (/^[+-]?[\d.]+%$/.test(text(v)) ? `${parseFloat(v)}%` : text(v).toLowerCase());
    return pct(want) === pct(got) ? same : { drawn: got };
  };
  if (typeof want === 'string' && /\bvar\(/i.test(want)) return unread('a var() the page gives no name of');
  return Object.hasOwn(JUDGED, field) ? JUDGED[field].judge({ field, want, css, at, reads: readsOf(field), missing, unread, colour, length }) : unread('no judge for it');
}

// a colour CSS works out or keeps in its own space, which the page's canvas gives no channels of
const WORKED = /^\s*(currentcolor\s*$|color-mix\(|color\()/i;
const SIZED = /%|\(|^(min|max|fit)-content$/;
const sided = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && SIDES.some((s) => s in v);

/* The facts of a part that `judge` hold, as the contract writes them, tokens resolved. */
function factsOf(e, { num, col }, skip) {
  const f = {};
  for (const k of Object.keys(AS_WRITTEN)) if (e[k] !== undefined) f[k] = typeof e[k] === 'number' ? String(e[k]) : e[k];
  if (e.textDecorationSkipInk !== undefined) f.textDecorationSkipInk = e.textDecorationSkipInk === false ? 'none' : 'auto';
  if (e.hangingPunctuation !== undefined) f.hangingPunctuation = e.hangingPunctuation ? 'first' : 'none';
  if (e.leadingTrim === 'CAP_HEIGHT') f.leadingTrim = e.leadingTrim; else if (e.leadingTrim !== undefined) skip('leadingTrim');
  if (e.textDecorationColor !== undefined) { const v = WORKED.test(e.textDecorationColor) ? e.textDecorationColor : col(e.textDecorationColor); if (v !== undefined) f.textDecorationColor = v; else skip('textDecorationColor'); }
  if (e.layout && e.layout.grid && e.layout.grid.gridTemplateAreas !== undefined) f.gridTemplateAreas = e.layout.grid.gridTemplateAreas;
  if (e.border && e.border.borderStyle) f.borderStyle = e.border.borderStyle;
  if (e.border && typeof e.border.color === 'string' && WORKED.test(e.border.color)) f.borderColor = e.border.color;
  for (const k of ['background', 'color']) if (typeof e[k] === 'string' && (WORKED.test(e[k]) || (k === 'background' && /^\s*repeating-[a-z]+-gradient\(/i.test(e[k])))) f[k] = e[k];
  for (const k of ['width', 'height']) if (typeof e[k] === 'string' && num(e[k]) === undefined && SIZED.test(e[k])) f[k] = e[k];
  const css = (v) => typeof v === 'string' && num(v) === undefined && /%|\s\/\s|px/.test(v), rs = [].concat(e.radius ?? []);
  if (rs.some(css)) {
    const four = Array.isArray(e.radius) ? rs.map((v) => (css(v) ? corners(v)[0] : num(v) === undefined ? null : [`${num(v)}px`, `${num(v)}px`])) : corners(e.radius);
    if (four.every(Boolean)) f.radius = four;
  }
  return f;
}

/* What the contract says of each part at one combination, resolved to numbers and colour strings: { id: { field: value } },
   and what it says that this oracle does not compare, by field (`unread`). */
export function expected(c, combo, { value, tokens }) {
  const drawn = expand(c, { ...variantDefaults(c), ...combo });
  const out = {}, unread = {};
  const skip = (f) => { unread[f] = (unread[f] || 0) + 1; };
  const modesAt = (id) => { const chain = []; for (let x = id; x && drawn[x]; x = drawn[x].parent) chain.unshift(drawn[x].modes || {}); return Object.assign({}, ...chain); };
  for (const [id, e] of Object.entries(drawn)) {
    const modes = modesAt(id);
    const num = (v) => (typeof v === 'number' ? v : typeof v === 'string' ? (typeof value(v, modes) === 'number' ? value(v, modes) : undefined) : undefined);
    const col = (v) => (typeof v !== 'string' ? undefined : isColour(v) ? v : typeof value(v, modes) === 'string' ? value(v, modes) : undefined);
    const x = { kind: e.kind, parent: e.parent || null, tokens: {}, modes };
    const tok = (f, v) => { if (typeof v === 'string' && !isColour(v)) x.tokens[f] = v; };
    const facts = factsOf(e, { num, col }, skip);
    if (Object.keys(facts).length) x.facts = facts;
    if (e.layout && e.kind !== 'text') {
      x.direction = /^(column|row-reverse|column-reverse|grid)$/.test(e.layout.direction) ? e.layout.direction : 'row';
      const g = num(e.layout.gap);
      if (e.layout.align !== 'space-between' && g !== undefined && g >= 0) x.gap = g; else if (e.layout.gap !== undefined) skip('gap');
      const p = e.layout.padding || {};
      for (const s of SIDES) { const v = num(p[s] ?? 0); if (v !== undefined) x[`padding.${s}`] = v; else skip('padding'); }
    }
    // (a size the contract says as hug or fill is what it resolves to in Figma: held to the stored figma.json box)
    for (const f of ['width', 'height']) { if (typeof e[f] === 'number') x[f] = e[f]; else if (e[f] === 'hug' || e[f] === 'fill') x[f === 'width' ? 'storedW' : 'storedH'] = true; else if (typeof e[f] === 'string' && facts[f] === undefined) { const v = num(e[f]); if (v !== undefined) x[f] = v; else skip(f); } }
    // a point out of the flow, held as its constraint holds it (Figma's): from the start (min), from the end (max), its
    // centre's offset (center), both edges (stretch); one that scales with its parent is a share this reader leaves
    if (e.absolute) {
      const a = e.absolute, con = e.constraints || {};
      for (const [axis, from, to, mid] of [['horizontal', 'x', 'end', 'cx'], ['vertical', 'y', 'bottom', 'cy']]) {
        const k = con[axis] || 'min', near0 = typeof a[from] === 'number', far = typeof a[to] === 'number';
        // (a place that scales with its parent is held to where Figma's stored box puts it)
        if (k === 'scale') { x.storedPlace = true; continue; }
        if ((k === 'min' || k === 'stretch') && near0) x[from] = a[from];
        if ((k === 'max' || k === 'stretch') && far) x[to] = a[to];
        if (k === 'center' && near0 && far) x[mid] = (a[from] - a[to]) / 2;
        if ((k === 'max' || k === 'center') && !far) skip(`place ${k} with no far edge`);
      }
    }
    if (e.radius !== undefined && !facts.radius) {
      const r = Array.isArray(e.radius) ? e.radius.map(num) : [num(e.radius), num(e.radius), num(e.radius), num(e.radius)];
      if (r.every((v) => v !== undefined)) x.radius = r; else skip('radius');
    }
    // (a stroke the contract clears, `none` (rules.mjs CLEARED): none drawn)
    if (e.border === CLEARED) x.stroke = [0, 0, 0, 0];
    if (e.background !== CLEARED) tok('background', e.background); if (e.border) tok('strokeColour', e.border.color); tok('color', e.color);
    // (a fill the contract clears, `none` (rules.mjs CLEARED): none drawn, transparent)
    if (e.background === CLEARED) x.background = 'rgba(0, 0, 0, 0)';
    else if (e.background !== undefined && facts.background === undefined) { const v = col(e.background); if (v !== undefined) x.background = v; else skip(typeof e.background === 'object' ? (Array.isArray(e.background) ? 'background list' : 'background gradient') : 'background'); }
    if (e.border && e.border.color !== undefined) {
      const b = e.border, raw = Array.isArray(b.width) ? b.width : SIDES.map((s) => b.width ?? (b.sides && typeof b.sides[s] === 'number' ? b.sides[s] : 1));
      const widths = raw.map((w, i) => { const n = num(w); return n !== undefined ? n : b.sides && typeof b.sides[SIDES[i]] === 'number' ? b.sides[SIDES[i]] : undefined; });
      const on = SIDES.map((s, i) => (b.sides ? !!b.sides[s] : widths[i] !== 0) && widths[i] !== 0);
      const each = sided(b.color) ? SIDES.map((s, i) => (on[i] ? col(b.color[s]) : null)) : null;
      const colour = each || facts.borderColor !== undefined ? null : col(b.color);
      if (colour === undefined || (each && each.includes(undefined)) || widths.some((w) => w === undefined)) skip('border');
      else { x.stroke = SIDES.map((_, i) => (on[i] ? widths[i] : 0)); if (colour) x.strokeColour = colour; if (each) x.strokeColours = each; if (b.dash) skip('border dash'); }
    } else if (e.kind !== 'text' && e.kind !== 'instance') x.stroke = [0, 0, 0, 0];
    // (a line, no wide or no tall, stroked all round draws one line: a border on any one edge draws the same)
    if (x.stroke && (e.height === 0 || e.width === 0)) x.line = true;
    if (e.kind === 'text') {
      if (e.color !== undefined && facts.color === undefined) { const v = col(e.color); if (v !== undefined) x.color = v; else skip('color'); }
      if (e.typography && typeof e.typography === 'object') {
        // (a field whose value can be words names its variable as { token }, derive.cjs textBindings; no string beside one is a variable)
        const t = Object.fromEntries(Object.entries(e.typography).map(([k, v]) => [k, v && typeof v === 'object' && v.token ? v.token : v]));
        const str = (v) => (typeof value(v, modes) === 'string' ? value(v, modes) : v), had = (k, v) => { if (v === undefined || v === null) skip(`typography ${k}`); else x[k] = v; };
        if (t.fontFamily !== undefined) had('fontFamily', typeof e.typography.fontFamily === 'string' ? familyNamed(t.fontFamily) : str(t.fontFamily));
        if (t.fontWeight !== undefined) had('fontWeight', num(t.fontWeight) ?? weightOf(str(t.fontWeight)));
        if (t.lineHeight !== undefined) had('lineHeight', num(t.lineHeight));
        if (t.fontSize !== undefined) { if (typeof t.fontSize === 'string' && num(t.fontSize) === undefined && /\(/.test(t.fontSize)) x.facts = { ...x.facts, fontSize: t.fontSize }; else had('fontSize', num(t.fontSize)); }
        if (t.fontStyle !== undefined) { const v = value(t.fontStyle, modes); if (typeof v === 'string') x.facts = { ...x.facts, fontStyle: v }; else skip('typography fontStyle'); }
        if (t.variationSettings) x.facts = { ...x.facts, variationSettings: t.variationSettings };
      } else if (e.typography) {
        const t = textStyleOf(tokens, e.typography, value, modes);
        if (!t) skip('typography: no record'); else {
          x.fontSize = t.size; if (t.lineHeight != null) x.lineHeight = t.lineHeight; if (t.weight != null) x.fontWeight = t.weight;
          x.fontFamily = t.family; x.tokens = { ...(x.tokens || {}), ...t.bound }; const ls = typeof e.letterSpacing === 'number' ? e.letterSpacing : t.letterSpacing; if (ls != null) x.letterSpacing = ls;
        }
      }
    }
    // a paint style by its value, through the snapshot's styles: a text's colour, a box's fill, where nothing else says it
    // (a colour style the contract clears: none, its own fill said by its background)
    if (e.fillStyle !== undefined && e.fillStyle !== CLEARED) {
      const st = ((tokens && tokens.paintStyles) || []).find((y) => y.name === e.fillStyle);
      const paints = st && (st.paints || []).filter((q) => q.visible !== false);
      const v = paints && paints.length === 1 && paints[0].type === 'SOLID' ? col(paints[0].color) : undefined;
      if (!st) skip('paint style: no record');
      else if (v === undefined) skip('paint style not one solid colour');
      else if (e.kind === 'text') { if (x.color === undefined) { x.color = v; if (!isColour(paints[0].color)) x.tokens.color = paints[0].color; } }
      else if (x.background === undefined) { x.background = v; if (!isColour(paints[0].color)) x.tokens.background = paints[0].color; }
    }
    if (typeof e.opacity === 'number') x.opacity = e.opacity;
    if (e.shadow !== undefined) skip('shadow');
    out[id] = x;
  }
  return { parts: out, unread };
}

/* A stored variant's layers by contract id, each box from the variant's own origin: a layer is the part derive says its
   recorded id is (`partOf`, derive.cjs partsById), never one its name is taken for. A walk that recorded no id (before
   0.135.0) ties no layer to a part: its fields are unread, `no stored box`. */
export function boxesOf(variant, partOf) {
  const out = { root: { x: 0, y: 0, w: variant.w, h: variant.h } };
  const walk = (node, ox, oy) => {
    for (const k of node.children || []) {
      const x = ox + (k.x || 0), y = oy + (k.y || 0), part = partOf.get(k.id);
      if (part) out[part] = { x, y, w: k.w, h: k.h };
      walk(k, x, y);
    }
  };
  walk(variant, 0, 0);
  return out;
}

/* The stored variant a combination is: its axes as the variant's name says them, every other prop at its default;
   none where a prop no variant is chosen by is off its default (a boolean property flipped). */
export function variantOf(c, variants, combo) {
  const full = { ...variantDefaults(c), ...combo };
  for (const v of variants || []) {
    const named = comboOfVariant(c, v.name);
    if (Object.entries(full).every(([k, val]) => (k in named ? named[k] === val : val === (c.props[k] || {}).default))) return v;
  }
  return null;
}

/* ---------- the page's side: the reader, given nothing but the host's tag ---------- */

/* Runs in the page. Every element under the host that carries `data-part`, by its chain of `data-part`s, with its box
   from the root box's and its computed styles; colours normalised through a canvas, as are `colours`. `props`, the names of the
   computed values given back as they are (PROPS), one led by `=` as it was computed before layout (a percentage, `auto`). */
export function readPage(tag, colours, props = []) {
  const host = document.querySelector(`#stage ${tag}`);
  if (!host) return { error: `no ${tag} on the page` };
  const cv = document.createElement('canvas').getContext('2d');
  const rgba = (s) => {
    if (!s || s === 'none') return null;
    cv.fillStyle = '#010203'; cv.fillStyle = s; const v = cv.fillStyle;
    if (v === '#010203' && !/^#010203$/i.test(s)) return null;
    if (v[0] === '#') return [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16) / 255).concat(1);
    const m = /rgba?\(([^)]+)\)/.exec(v); if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x));
    return [p[0] / 255, p[1] / 255, p[2] / 255, p[3] ?? 1];
  };
  // whether a family is on the machine: a sample set in it, falling back to two different generic families, measures alike
  const known = {};
  const fontHere = (list) => {
    const f = list.split(',')[0].trim();
    if (f in known) return known[f];
    if (/^(serif|sans-serif|monospace|system-ui|cursive|fantasy)$/i.test(f)) return (known[f] = true);
    const probe = (fb) => { cv.font = `40px ${f}, ${fb}`; return cv.measureText('mmmmmmmmmlli WQ@#').width; };
    return (known[f] = probe('monospace') === probe('serif'));
  };
  const hs = getComputedStyle(host);
  const rootEl = hs.display === 'contents' ? host.firstElementChild || host : host;
  const R = rootEl.getBoundingClientRect();
  const px = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
  const shadows = (s) => {
    if (!s || s === 'none') return [];
    return s.split(/,(?![^(]*\))/).map((one) => {
      const colour = (/(rgba?\([^)]*\)|#[0-9a-f]+)/i.exec(one) || [])[1];
      const nums = one.replace(/(rgba?\([^)]*\)|#[0-9a-f]+)/i, '').replace('inset', '').trim().split(/\s+/).map(px);
      return { inset: /inset/.test(one), x: nums[0] || 0, y: nums[1] || 0, blur: nums[2] || 0, spread: nums[3] || 0, colour: rgba(colour) };
    });
  };
  const read = (el) => {
    const s = getComputedStyle(el), b = el.getBoundingClientRect(), typed = el.computedStyleMap ? el.computedStyleMap() : null;
    const sides = ['top', 'right', 'bottom', 'left'];
    const border = sides.map((k) => (s[`border-${k}-style`] !== 'none' && s[`border-${k}-style`] !== 'hidden' ? px(s[`border-${k}-width`]) : 0));
    const borderColour = sides.map((k) => rgba(s[`border-${k}-color`]));
    let bg = rgba(s.backgroundColor);
    if ((!bg || bg[3] === 0) && s.backgroundImage && s.backgroundImage !== 'none') {
      const cs = [...s.backgroundImage.matchAll(/rgba?\([^)]*\)/g)].map((m) => m[0]);
      bg = cs.length && cs.every((x) => x === cs[0]) && /^linear-gradient/.test(s.backgroundImage) && !/url\(/.test(s.backgroundImage) ? rgba(cs[0]) : { image: s.backgroundImage.slice(0, 80) };
    }
    let up = el.parentElement;
    while (up && up !== host && !up.hasAttribute('data-part') && up !== rootEl) up = up.parentElement;
    const P = (up && up !== host ? up : rootEl).getBoundingClientRect();
    return {
      box: { x: b.left - R.left, y: b.top - R.top, w: b.width, h: b.height },
      inParent: { x: b.left - P.left, y: b.top - P.top, end: P.right - b.right, bottom: P.bottom - b.bottom, cx: ((b.left - P.left) - (P.right - b.right)) / 2, cy: ((b.top - P.top) - (P.bottom - b.bottom)) / 2 },
      shown: s.display !== 'none' && s.visibility !== 'hidden' && !el.closest('[hidden]') && (b.width > 0 || b.height > 0 || el.getClientRects().length > 0),
      css: Object.fromEntries(props.map((p) => [p, p[0] === '=' ? String((typed && typed.get(p.slice(1))) || '') : s.getPropertyValue(p)])),
      display: s.display, direction: s.flexDirection,
      gap: { row: s.rowGap === 'normal' ? 0 : px(s.rowGap), column: s.columnGap === 'normal' ? 0 : px(s.columnGap) },
      padding: { top: px(s.paddingTop), end: px(s.paddingInlineEnd), bottom: px(s.paddingBottom), start: px(s.paddingInlineStart) },
      radius: ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'].map((k) => px(s[k])),
      background: bg, border, borderColour,
      // (a clear outline draws nothing: to-code's beside a ring drawn as a box-shadow, there for forced colours alone)
      shadows: shadows(s.boxShadow), outline: s.outlineStyle !== 'none' && (s.outlineStyle === 'auto' || (rgba(s.outlineColor) || [0, 0, 0, 0])[3] > 0) ? { width: px(s.outlineWidth), offset: px(s.outlineOffset), colour: rgba(s.outlineColor), auto: s.outlineStyle === 'auto' } : null,
      icon: el.hasAttribute('data-icon'), fontLoaded: fontHere(s.fontFamily),
      color: rgba(s.color), fontSize: px(s.fontSize), lineHeight: s.lineHeight === 'normal' ? null : px(s.lineHeight), fontWeight: +s.fontWeight,
      fontFamily: s.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, ''), letterSpacing: s.letterSpacing === 'normal' ? 0 : px(s.letterSpacing), opacity: +s.opacity,
    };
  };
  const parts = [];
  for (const el of host.querySelectorAll('[data-part]')) {
    const chain = [], inside = [];
    for (let n = el; n && n !== host; n = n.parentElement) { if (n.hasAttribute('data-part')) chain.unshift(n.getAttribute('data-part')); if (n !== el && /^ds-/i.test(n.tagName)) inside.push(n.tagName); }
    // (a placed control's host is `display: contents`: its box is the native control inside, as the root's is)
    const box = getComputedStyle(el).display === 'contents' && el.firstElementChild ? el.firstElementChild : el;
    parts.push({ chain: chain.join(' > '), own: !inside.length, ...read(box) });
  }
  return { root: read(rootEl), parts, view: { vw: innerWidth, vh: innerHeight, rem: px(getComputedStyle(document.documentElement).fontSize) }, colours: Object.fromEntries(colours.map((c) => [c, rgba(c)])) };
}

/* ---------- held to each other ---------- */

const sameN = (a, b) => typeof a === 'number' && typeof b === 'number' && near(a, b, TOLERANCE + 1e-9);
const sameC = (a, b) => !!a && !!b && Array.isArray(a) && Array.isArray(b) && a.every((v, i) => Math.abs(v - b[i]) <= TOLERANCE + 1e-9);
const r2 = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r2) : v);

/* The stroke each side draws, whichever way CSS draws it: a border, an inset shadow of no blur, or an outline. */
function strokeOf(m) {
  const w = [m.border[0], m.border[1], m.border[2], m.border[3]], col = [...m.borderColour];
  for (const s of m.shadows || []) {
    if (s.blur || !s.colour) continue;
    // a side's inset line (0 0 0 1px all round, or 0 -1px 0 0 on one side)
    const add = (i, n) => { if (n > 0) { w[i] += n; col[i] = col[i] && w[i] !== n ? col[i] : s.colour; } };
    if (s.x === 0 && s.y === 0) [0, 1, 2, 3].forEach((i) => add(i, s.spread));
    else if (!s.spread) { if (s.y < 0) add(2, -s.y); if (s.y > 0) add(0, s.y); if (s.x < 0) add(1, -s.x); if (s.x > 0) add(3, s.x); }
  }
  const auto = !!(m.outline && m.outline.auto && w.every((x) => x === 0));
  if (m.outline && m.outline.width && w.every((x) => x === 0) && m.outline.colour) for (let i = 0; i < 4; i++) { w[i] = m.outline.width; col[i] = m.outline.colour; }
  // to the contract's sides: top, end, bottom, start (left to right)
  return { widths: [w[0], w[1], w[2], w[3]], colours: col, colour: col.find((c, i) => w[i] > 0 && c) || null, auto };
}

/* Each corner's radius in px as the page computes it, a percentage a share of the box (CSS Backgrounds 3 §4.1); NaN, which no
   number is within tolerance of, where a corner's two radii differ. */
function radiiOf(m) {
  return m.radius.map((r, i) => {
    const w = m.css && words(m.css[`border-${CORNERS[i]}-radius`] || '');
    if (!w || !w.length) return r;
    const a = lengthOf(w[0], { pct: m.box.w }), b = lengthOf(w[1] ?? w[0], { pct: m.box.h });
    return sameN(a, b) ? a : NaN;
  });
}
/* Per axis: `inner`, what a percentage is of (the parent's content box, its padding box for a part out of the flow; CSS 2.1
   §10.1), none for the root, whose room is the caller's; `used`, the part's size as its own box-sizing counts it; `shrinks`,
   whether a flex parent may make it smaller; `full`, whether the items on its line, `row` the parent's drawn ones, leave no
   space, as a line that shrank does (CSS Flexbox 1 §9.7: items shrink only where their sizes overfill it); `grown`, whether
   another of them may have grown into that space instead. */
function sizeAt(m, up, row = [m]) {
  const css = m.css || {}, out = /^(absolute|fixed)$/.test(css.position), edge = (e, p) => e.border[p[0]] + e.border[p[1]];
  return Object.fromEntries([['width', 'w', [1, 3], ['start', 'end'], 'row'], ['height', 'h', [0, 2], ['top', 'bottom'], 'column']].map(([k, d, b, p, flow]) => {
    const pad = (e) => e.padding[p[0]] + e.padding[p[1]], margin = (e) => b.reduce((n, i) => n + (lengthOf((e.css || {})[`margin-${EDGES[i]}`]) || 0), 0);
    // (a line that wraps shrinks an item only where it is alone on its line)
    const line = /^wrap/.test((up && up.css && up.css['flex-wrap']) || '') ? [m] : row, gap = up && up.gap ? up.gap[flow === 'row' ? 'column' : 'row'] || 0 : 0;
    const taken = line.reduce((n, e) => n + e.box[d] + margin(e), 0) + gap * (line.length - 1), room = up ? up.box[d] - edge(up, b) - pad(up) : undefined;
    return [k, { inner: up && css.position !== 'fixed' ? up.box[d] - edge(up, b) - (out ? 0 : pad(up)) : undefined,
      used: css['box-sizing'] === 'border-box' ? m.box[d] : m.box[d] - edge(m, b) - pad(m),
      shrinks: !!up && !out && /flex/.test(up.display) && up.direction.startsWith(flow) && css['flex-shrink'] !== '0',
      full: up ? taken > room || sameN(taken, room) : false, grown: line.some((e) => e !== m && +((e.css || {})['flex-grow'] || 0) > 0) }];
  }));
}

/* Rows for one combination: what the contract says of each part against what the page drew. `ctx`: `at`, the
   combination's name; `value`, the resolver (its `modes`, a token in every mode); `focus`, whether a focus is forced.
   A row's kind names the mechanism where this reader can tell it: a value the token has in another of its modes (the
   page's base mode is not Figma's default), a part to-markup drew as an icon's placeholder (`data-icon`, a gap it names
   for frontend-build), the root's own size (the caller's in code), and the rest by field. */
export function compareOne(exp, page, chains, colours, { at = '', value = null, focus = false, unread = {}, skipped = [], stored = null, pageOnly = [] } = {}) {
  const rows = [];
  // what is not compared is said: a field by name (`unread`), a part with no element to find by its id (`skipped`)
  const leave = (f) => { unread[f] = (unread[f] || 0) + 1; };
  const row = (id, field, contract, drawn, kind) => rows.push({ at: `${at}/${id}${field ? `.${field}` : ''}`, contract: r2(contract), drawn: r2(drawn), kind });
  const byChain = new Map();
  for (const p of page.parts) if (!byChain.has(p.chain) || (!byChain.get(p.chain).shown && p.shown)) byChain.set(p.chain, p);
  // a drawn value the same token takes in another mode: the mode it was drawn in, else null
  const otherMode = (x, field, got, isColour) => {
    const t = x.tokens && x.tokens[field];
    if (!t || !value || !value.modes) return null;
    for (const [m, v] of Object.entries(value.modes(t))) {
      if (v === undefined) continue;
      if (isColour ? sameC(colours[v], got) : (typeof v === 'number' && sameN(v, got)) || (typeof v === 'string' && String(v).toLowerCase() === String(got).toLowerCase()) || weightOf(v) === got) return m;
    }
    return null;
  };
  const under = (id) => { for (let k = id; k && k !== 'root'; k = (exp[k] || {}).parent) { const m = chains[k] && byChain.get(chains[k].join(' > ')); if (m && m.icon) return true; } return false; };
  // a box apart by no more than Chrome's layout unit, 1/64 px, which is coarser than the tolerance: named, still a row
  const unit = (a, b, k) => (Math.abs(a - b) <= 1 / 64 + 1e-9 ? 'within Chrome\'s 1/64 px' : k);
  const wanted = new Set();
  const elementOf = (id) => (id === 'root' || !id ? page.root : chains[id] ? byChain.get(chains[id].join(' > ')) : undefined);
  // the drawn parts laid out in one parent, each element once
  const rowOf = (parent) => [...new Set(Object.entries(exp).filter(([k, y]) => k !== 'root' && y.parent === parent).map(([k]) => elementOf(k)).filter((e) => e && e.shown && !/^(absolute|fixed)$/.test((e.css || {}).position)))];
  const outlined = (m) => !!(m && m.shown && m.outline && m.outline.width > 0);
  for (const [id, x] of Object.entries(exp)) {
    const m = id === 'root' ? page.root : chains[id] ? byChain.get(chains[id].join(' > ')) : undefined;
    if (id !== 'root' && !chains[id]) { skipped.push(`${at}/${id}`); continue; }
    if (id !== 'root') wanted.add(chains[id].join(' > '));
    const icon = id !== 'root' && under(id);
    const kindOf = (k) => (icon ? `icon placeholder: ${k}` : id === 'root' && k === 'size' ? 'root size' : k);
    const ring = focus && x.stroke && x.stroke.some((v) => v > 0);
    if (!m || !m.shown) {
      // (a focus ring drawn as a layer is the ringed element's outline in code: figma-handoff, Focus rings)
      // (only where the element it rings, its parent, draws that outline)
      if (ring && outlined(elementOf(x.parent))) continue;
      row(id, '', 'drawn', m ? 'hidden' : 'absent', kindOf(ring ? 'focus ring missing' : 'part missing'));
      continue;
    }
    if (x.direction === 'grid') { if (!/grid/.test(m.display)) row(id, 'direction', x.direction, m.display, kindOf('not laid out')); }
    else if (x.direction && /flex/.test(m.display)) { if (m.direction !== x.direction) row(id, 'direction', x.direction, m.direction, kindOf('direction')); }
    else if (x.direction && Object.values(exp).some((y) => y.parent === id)) row(id, 'direction', x.direction, m.display, kindOf('not laid out'));
    if (x.gap !== undefined && /flex/.test(m.display)) { const g = /^column/.test(x.direction) ? m.gap.row : m.gap.column; if (!sameN(x.gap, g)) row(id, 'gap', x.gap, g, kindOf('gap')); }
    else if (x.gap !== undefined) leave('gap on a box not laid out');
    for (const s of SIDES) if (x[`padding.${s}`] !== undefined && !sameN(x[`padding.${s}`], m.padding[s])) row(id, `padding.${s}`, x[`padding.${s}`], m.padding[s], kindOf('padding'));
    // (a line's no-size side is its stroke's in CSS, which has no zero-size box that paints)
    const lineSide = (want, got) => x.line && want === 0 && sameN(got, Math.max(...x.stroke));
    if (x.width !== undefined && !sameN(x.width, m.box.w) && !lineSide(x.width, m.box.w)) row(id, 'width', x.width, m.box.w, kindOf(unit(x.width, m.box.w, 'size')));
    if (x.height !== undefined && !sameN(x.height, m.box.h) && !lineSide(x.height, m.box.h)) row(id, 'height', x.height, m.box.h, kindOf(unit(x.height, m.box.h, 'size')));
    // hug, fill and a scaling place against Figma's stored box at this combination; a size off where a text under it
    // is set in a font this machine lacks is told apart as font metrics
    if (x.storedW || x.storedH || x.storedPlace) {
      const sb = stored && stored[id];
      const n = (x.storedW ? 1 : 0) + (x.storedH ? 1 : 0) + (x.storedPlace ? 2 : 0);
      if (!sb) for (let i = 0; i < n; i++) leave(stored ? 'no stored box' : 'no stored variant');
      else {
        const scope = x.storedPlace ? (x.parent || 'root') : id;
        const fontless = Object.entries(exp).some(([k, y]) => y.kind === 'text' && (k === scope || scope === 'root' || k.startsWith(`${scope}/`)) && ((elementOf(k) || {}).fontLoaded === false));
        const kind = (k, a, b) => kindOf(fontless && Math.abs(a - b) > 1 / 64 + 1e-9 ? 'font metrics' : unit(a, b, k));
        if (x.storedW && !sameN(sb.w, m.box.w)) row(id, 'width', sb.w, m.box.w, kind('size', sb.w, m.box.w));
        if (x.storedH && !sameN(sb.h, m.box.h)) row(id, 'height', sb.h, m.box.h, kind('size', sb.h, m.box.h));
        if (x.storedPlace && !sameN(sb.x, m.box.x)) row(id, 'x', sb.x, m.box.x, kind('place', sb.x, m.box.x));
        if (x.storedPlace && !sameN(sb.y, m.box.y)) row(id, 'y', sb.y, m.box.y, kind('place', sb.y, m.box.y));
      }
    }
    for (const f of ['x', 'y', 'end', 'bottom', 'cx', 'cy']) if (x[f] !== undefined && !sameN(x[f], m.inParent[f])) row(id, f, x[f], m.inParent[f], kindOf(unit(x[f], m.inParent[f], 'place')));
    // (a radius past half the box draws as half, in CSS and in Figma alike)
    if (x.radius) { const cap = Math.min(m.box.w, m.box.h) / 2, e = x.radius.map((v) => Math.min(v, cap)), d = radiiOf(m).map((v) => Math.min(v, cap)); if (!e.every((v, i) => sameN(v, d[i]))) row(id, 'radius', x.radius, m.radius, kindOf('radius')); }
    if (x.background !== undefined) {
      const want = colours[x.background], got = m.background;
      if (got && !Array.isArray(got)) row(id, 'background', want, got.image, kindOf('fill drawn otherwise'));
      else if (!sameC(want, got || [0, 0, 0, 0])) row(id, 'background', want, got, kindOf(otherMode(x, 'background', got || [0, 0, 0, 0], true) ? 'token in another mode' : 'fill'));
    } else if (!(x.facts && x.facts.background) && Array.isArray(m.background) && m.background[3] > 0 && x.kind !== 'instance') row(id, 'background', null, m.background, kindOf('fill not in contract'));
    if (x.stroke) {
      const st = strokeOf(m), none = x.stroke.every((v) => v === 0);
      // (a line, no wide or no tall, stroked all round draws one line: a border on any one edge draws the same)
      const widthsSame = x.line ? sameN(Math.max(...x.stroke), Math.max(...st.widths)) : x.stroke.every((v, i) => sameN(v, st.widths[i]));
      if (!widthsSame) row(id, 'stroke.width', x.stroke, st.widths, kindOf(none ? (st.auto ? 'browser focus ring' : 'stroke not in contract') : 'stroke width'));
      else if (x.strokeColour !== undefined && !none && !sameC(colours[x.strokeColour], st.colour)) row(id, 'stroke.color', colours[x.strokeColour], st.colour, kindOf(otherMode(x, 'strokeColour', st.colour, true) ? 'token in another mode' : 'stroke colour'));
      else if (x.strokeColours && !none) SIDES.forEach((s, i) => { if (x.stroke[i] > 0 && !sameC(colours[x.strokeColours[i]], st.colours[i])) row(id, `stroke.color.${s}`, colours[x.strokeColours[i]], st.colours[i], kindOf('stroke colour')); });
    }
    if (x.color !== undefined && !sameC(colours[x.color], m.color)) row(id, 'color', colours[x.color], m.color, kindOf(otherMode(x, 'color', m.color, true) ? 'token in another mode' : 'text colour'));
    if (x.fontSize !== undefined && !sameN(x.fontSize, m.fontSize)) row(id, 'fontSize', x.fontSize, m.fontSize, kindOf(otherMode(x, 'fontSize', m.fontSize) ? 'token in another mode' : 'text size'));
    if (x.lineHeight !== undefined && !sameN(x.lineHeight, m.lineHeight)) row(id, 'lineHeight', x.lineHeight, m.lineHeight, kindOf(otherMode(x, 'lineHeight', m.lineHeight) ? 'token in another mode' : 'line height'));
    if (x.fontWeight !== undefined && x.fontWeight !== m.fontWeight) row(id, 'fontWeight', x.fontWeight, m.fontWeight, kindOf(otherMode(x, 'fontWeight', m.fontWeight) ? 'token in another mode' : 'text weight'));
    if (x.fontFamily !== undefined && String(x.fontFamily).toLowerCase() !== String(m.fontFamily).toLowerCase()) row(id, 'fontFamily', x.fontFamily, m.fontFamily, kindOf(otherMode(x, 'fontFamily', m.fontFamily) ? 'token in another mode' : 'text family'));
    if (x.letterSpacing !== undefined && !sameN(x.letterSpacing, m.letterSpacing)) row(id, 'letterSpacing', x.letterSpacing, m.letterSpacing, kindOf('letter spacing'));
    if (x.opacity !== undefined && !sameN(x.opacity, m.opacity)) row(id, 'opacity', x.opacity, m.opacity, kindOf('opacity'));
    if (x.facts) {
      const up = id === 'root' ? null : elementOf(x.parent), at2 = { ...page.view, em: 'fontSize' in x.facts ? up && up.fontSize : m.fontSize, parentColor: up && up.css && up.css.color, border: x.stroke, drawnBorder: m.border, size: sizeAt(m, up, rowOf(x.parent)) };
      for (const [f, want] of Object.entries(x.facts)) {
        const r = m.css ? judge(f, want, m.css, at2) : { unread: `${f}: not read` };
        if (r.unread) leave(r.unread);
        if (r.drawn !== undefined) row(id, f, want, r.drawn, kindOf(f));
      }
    }
    // what the page holds that no contract field states: the page's own, said once a run in the parity engine's words, neither a row nor a field unread
    const stated = new Set(statedOf(x));
    for (const h of heldBy(Object.fromEntries(Object.entries(m.css || {}).filter(([p]) => !stated.has(p))))) if (!pageOnly.some((q) => q.layer === id && q.id === h.id && q.actual === h.value)) pageOnly.push({ layer: id, id: h.id, actual: h.value, detail: h.why });
  }
  // a part of this component's own the page draws where the contract draws none
  for (const p of page.parts) if (p.own && p.shown && !wanted.has(p.chain)) rows.push({ at: `${at}/[${p.chain}]`, contract: null, drawn: 'drawn', kind: 'part not in contract' });
  return rows;
}

/* The page's own over a run (`report`: each component's result by folder), with the forms no computed value shows, as lines. */
export const pageOnlySaid = (report) => pageOnlyLines(Object.entries(report).flatMap(([target, r]) => (r.pageOnly || []).map((x) => ({ ...x, target }))));

/* ---------- one component ---------- */

/* The pointer states of a combination (`pseudo`, argsFor's) as what forceState forces on `selector`: plain focus by itself
   where component `c` draws keyboard focus apart (plainFocus). */
export const forcedOn = (selector, pseudo, c, settings = HOUSE) => { const all = Object.values(c.props || {}).flatMap((p) => (p.pointer || []).map((v) => pseudoClasses(settings)[v]));
  return pseudo.map((p) => ({ selector, pseudo: p, ...(plainFocus(p, all) && { plain: true }) })); };

/* The render function's arguments for a combination, through to-markup's own API (propsOf, under the component's
   settings): a pointer state the settings draw by a pseudo-class is forced on the page, not passed, but for the value it holds (heldValue); one they draw by
   none is the product's prop, passed. */
export function argsFor(c, library, combo, settings = HOUSE) {
  const api = propsOf(c, library, undefined, settings), entry = entryOf(c), args = {}, pseudo = [], ps = pseudoClasses(settings);
  for (const [k, v] of Object.entries(combo)) {
    const p = c.props[k] || {};
    // (one the settings draw by no pseudo-class is the product's prop, propsOf's, as the sheet keys it: passed below)
    if (p.role === 'interaction' && (p.pointer || []).includes(v) && ps[v]) {
      pseudo.push(pseudoName(v, settings));
      const held = heldValue(p, k, v, settings), x = held !== undefined && api.find((y) => y.key === k);
      if (x) args[x.name] = held;
      continue;
    }
    if (entry && k === entry.flag) {
      const val = api.find((x) => x.type === 'value');
      if (val && v === entry.on) args[val.name] = entrySample(c, entry);
      continue;
    }
    const x = api.find((y) => y.key === k);
    if (x) args[x.name] = v;
  }
  return { args, pseudo };
}

/* The room the root is drawn in at a combination, as from-code's roomOf reads it: a fixed root's own width (code writes
   it as 100% of its room), a root that fills its canvas's (the contract's `canvas`), else as wide as what it holds, so
   the page sets no width the contract does not say. */
export function stageOf(c, combo = {}) {
  const r = (c.variants ? expand(c, { ...variantDefaults(c), ...combo }).root : c.anatomy && c.anatomy.root) || {};
  const w = typeof r.width === 'number' ? `${r.width}px` : r.width === 'fill' && r.canvas && typeof r.canvas.width === 'number' ? `${r.canvas.width}px` : 'max-content';
  return `display:flow-root;box-sizing:content-box;inline-size:${w};padding:24px`;
}

/* Opens one page per component and measures every combination; returns { rows, combinations, unread, ms, error? }. */
export async function measureComponent({ library, folder, tokensCss, settingsOf, tokens, browserEndpoint, max = Infinity, pixels = null, specOf = () => null, faces = { css: '', files: {} }, env }) {
  const t0 = Date.now();
  const c = Object.values(library).find((x) => x.folder === folder);
  if (!c) return { error: 'no contract', rows: [], combinations: 0, unread: {}, ms: 0 };
  const { byComponentName, partsById } = req('./derive.cjs');
  const mainOf = byComponentName(Object.values(library));
  const value = resolver(tokens);
  const spec = specOf(folder), partOf = spec ? partsById(spec) : new Map();
  let combos = combosOf(c);
  const total = combos.length;
  if (combos.length > max) { const step = combos.length / max; combos = Array.from({ length: max }, (_, i) => combos[Math.floor(i * step)]); }
  // (the folder's own settings name its pointer states' pseudo-classes; the house's where none are given)
  const own = (settingsOf && settingsOf(folder)) || HOUSE;
  const site = await serveSite(selfSiteFiles(library, folder, { tokensCss, settingsOf, faces }));
  // (the locale and time zone pinned as the parity engine pins them, session.mjs envOf: the house's where none is said)
  const tab = await pool(browserEndpoint, env || (await import('../parity/session.mjs')).envOf({ config: {} })).acquire();
  const rows = [], unread = {}, skipped = [], pageOnly = [], looks = [];
  try {
    await media(tab, { 'prefers-color-scheme': 'light' });
    await navigate(tab, `${site.url}index.html`);
    await waitFor(tab, '!!window.ready', { timeout: 15000 });
    const tag = `${ELEMENT.prefix}${folder}`;
    for (const combo of combos) {
      const at = Object.entries(combo).map(([k, v]) => `${k}=${v}`).join(',') || 'default';
      const { parts, unread: u } = expected(c, combo, { value, tokens });
      for (const [k, n] of Object.entries(u)) unread[k] = (unread[k] || 0) + n;
      const chains = chainsOf(c, expand(c, { ...variantDefaults(c), ...combo }), mainOf);
      const sv = variantOf(c, (spec || {}).variants, combo), stored = sv ? boxesOf(sv, partOf) : null;
      const { args, pseudo } = argsFor(c, library, combo, own);
      await releaseStates(tab);
      const ok = await call(tab, ([f, a, stage]) => {
        const s = document.createElement('section'); s.style.cssText = stage;
        try { s.append(window.R[f](a)); } catch (e) { return String(e && e.message || e); }
        document.getElementById('stage').replaceChildren(s);
        return true;
      }, [folder, args, stageOf(c, combo)]);
      if (ok !== true) { rows.push({ at: `${at}/root`, contract: 'drawn', drawn: `render threw: ${ok}`, kind: 'render failed' }); continue; }
      if (pseudo.length) {
        const sel = `#stage ${tag}`;
        const box = await call(tab, (s) => { const h = document.querySelector(s); return h && getComputedStyle(h).display === 'contents'; }, sel);
        await forceState(tab, forcedOn(box ? `${sel} > *:first-child` : sel, pseudo, c, own));
      }
      // text in a face the project does not serve is a row (asked with a forced state held), and the combination is not measured in the fallback
      // (a glyph the project's faces lack included: this leg rows it, where the self leg notes it; served.mjs facesMissing)
      const found = await facesMissing(tab, '#stage', faces), unserved = [...found, ...found.lacks];
      if (unserved.length) { rows.push({ at: `${at}/root`, contract: 'a face the project serves', drawn: unserved.join('; '), kind: 'face not served' }); continue; }
      const colours = [...new Set(Object.values(parts).flatMap((x) => [x.background, x.strokeColour, ...(x.strokeColours || []), x.color, ...['background', 'strokeColour', 'color'].flatMap((f) => (x.tokens[f] ? Object.values(value.modes(x.tokens[f])) : []))]).filter((v) => typeof v === 'string'))];
      const page = await call(tab, readPage, tag, colours, PROPS);
      if (page.error) { rows.push({ at: `${at}/root`, contract: 'drawn', drawn: page.error, kind: 'render failed' }); continue; }
      rows.push(...compareOne(parts, page, chains, page.colours, { at, value, focus: pseudo.some((x) => x.startsWith('focus')), unread, skipped, stored, pageOnly }));
    }
    // (a pixel step that fails is said for this component, its rows kept)
    if (pixels) { try { looks.push(...(await pixelsOf({ c, tab, tag: `${ELEMENT.prefix}${folder}`, library, pixels, settings: own }))); } catch (e) { looks.push({ variant: null, error: `pixels failed: ${e.message}` }); } }
  } finally {
    await tab.close(); await site.close();
  }
  return { rows, combinations: combos.length, of: total, unread, skipped, pageOnly, ms: Date.now() - t0, ...(pixels && { looks }) };
}

/* "Matches the contract" only where nothing was left: no row, no field unread, no part skipped, and every combination
   read (none sampled out by --max). */
export function matches(r) {
  return !!r && !r.error && r.rows.length === 0 && Object.values(r.unread || {}).every((n) => !n) && !(r.skipped || []).length && r.combinations > 0 && r.combinations === (r.of ?? r.combinations);
}

/* ---------- pixels against Figma's own export ---------- */

/* The combination a stored variant is: its name's axis values by each prop's Figma name and spelling. */
export function comboOfVariant(c, name) {
  const pairs = Object.fromEntries(String(name).split(',').map((s) => s.split('=').map((x) => x.trim())).filter((p) => p.length === 2));
  const combo = {};
  for (const [k, p] of Object.entries(c.props || {})) {
    if (!(p.figma in pairs)) continue;
    const v = pairs[p.figma];
    if (p.type === 'boolean') combo[k] = (p.figmaValues ? p.figmaValues.indexOf(v) === p.figmaValues.findIndex((x) => /^true$/i.test(x)) : /^true$/i.test(v));
    else if (p.values) { const i = (p.figmaValues || []).indexOf(v); combo[k] = i >= 0 ? p.values[i] : p.values.find((x) => x.toLowerCase() === v.toLowerCase().replace(/\s+/g, '-')); }
  }
  return combo;
}

async function pixelsOf({ c, tab, tag, library, pixels, settings = HOUSE }) {
  const { decodePng, compare } = await import('./looks.mjs');
  const spec = pixels.specOf(c.folder);
  if (!spec || !spec.id) return [{ variant: null, error: 'no stored spec id' }];
  // (the stored spec keeps the set's id, not its variants': their ids are the set's children, by name)
  const variants = (await pixels.children(spec.id)).slice(0, pixels.max || 8);
  if (!variants.length) return [{ variant: null, error: 'Figma returned no variants' }];
  const r = await pixels.images(variants.map((v) => v.id));
  const out = [];
  for (const v of variants) {
    const url = r[v.id];
    if (!url) { out.push({ variant: v.name, error: 'Figma rendered no image' }); continue; }
    const png = Buffer.from(await (await fetch(url)).arrayBuffer()), theirs = decodePng(png);
    const { args, pseudo } = argsFor(c, library, comboOfVariant(c, v.name), settings);
    await releaseStates(tab);
    // (in a box as wide as Figma's image, as the variant's frame is: a root that fills its container fills that)
    await call(tab, ([f, a, w]) => { const s = document.createElement('section'); s.style.cssText = `display:flow-root;inline-size:${w}px;padding:0;background:transparent`; s.append(window.R[f](a)); document.getElementById('stage').replaceChildren(s); document.documentElement.style.background = document.body.style.background = 'transparent'; document.body.style.margin = '0'; return true; }, [c.folder, args, theirs.w]);
    if (pseudo.length) await forceState(tab, forcedOn(`#stage ${tag}`, pseudo, c, settings));
    const box = await call(tab, (t) => { const h = document.querySelector(`#stage ${t}`); const el = getComputedStyle(h).display === 'contents' ? h.firstElementChild : h; const b = el.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; }, tag);
    if (!(box.width >= 1 && box.height >= 1)) { out.push({ variant: v.name, error: `drawn ${box.width}×${box.height}` }); continue; }
    await tab.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    const shot = Buffer.from(await screenshot(tab, box), 'base64'), ours = decodePng(shot);
    const { share, sizes } = compare(theirs, ours);
    if (pixels.out) { fs.mkdirSync(pixels.out, { recursive: true }); const n = `${c.folder}--${v.name.replace(/[^\w=,-]+/g, '_')}`; fs.writeFileSync(path.join(pixels.out, `${n}.figma.png`), png); fs.writeFileSync(path.join(pixels.out, `${n}.code.png`), shot); }
    out.push({ variant: v.name, share: Math.round(share * 1000) / 1000, sizes });
  }
  return out;
}

/* ---------- the command ---------- */

/* --pixels' two Figma reads: a set's variants (its children, one level), and their PNGs. A 429 is sent again after
   its Retry-After by the shared rule (tools/shared/figma-rest.cjs), naming what it read. */
export function figmaPixels(fileKey, token, { fetch: send = globalThis.fetch, sleep } = {}) {
  const get = (url, what) => limited(() => send(url, { headers: { 'X-Figma-Token': token } }), { what, sleep });
  return {
    children: async (id) => {
      const r = await get(`https://api.figma.com/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(id)}&depth=1`, id);
      if (!r.ok) throw new Error(`Figma nodes: ${r.status}`);
      const doc = (((await r.json()).nodes || {})[id] || {}).document;
      return !doc ? [] : doc.type === 'COMPONENT_SET' ? (doc.children || []).map((n) => ({ id: n.id, name: n.name })) : [{ id: doc.id, name: doc.name }];
    },
    images: async (ids) => {
      const r = await get(`https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(ids.join(','))}&format=png&scale=1`, `the images of ${ids.join(', ')}`);
      if (!r.ok) throw new Error(`Figma images: ${r.status}`);
      return (await r.json()).images || {};
    },
  };
}

async function main(argv) {
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const flag = (k) => { const i = argv.indexOf(k); if (i >= 0) argv.splice(i, 1); return i >= 0; };
  const images = opt('--images'), pixelsMax = +(opt('--pixels-max') || 4), label = opt('--project'), max = +(opt('--max') || Infinity), out = opt('--out'), panel = flag('--panel'), withPixels = flag('--pixels');
  if (!label) { console.error('usage: oracle-dom.mjs --project <label> [--panel] [components…] [--max <n>] [--pixels [--pixels-max <n>] [--images <dir>]] [--out <file>]'); return 2; }
  const P = req('../snapshot/projects.cjs');
  const where = P.layout(null, label);
  if (where.error) { console.error(where.error); return 2; }
  // the files it is told to write, never into a real project from a toolkit branch (shared/trial.cjs)
  for (const f of [out, images]) if (f) req('../shared/trial.cjs').refuseProjectWrite(path.resolve(f));
  const { contracts } = await import('./official.mjs');
  const library = foldedLibrary(contractLibrary(contracts(where).filter((x) => x.contract).map(({ folder, contract }) => [folder, contract])));
  let names = argv.filter((a) => !a.startsWith('--'));
  if (panel) names = [...names, ...JSON.parse(fs.readFileSync(path.join(where.projectDir, 'round-trip', 'panel.json'), 'utf8')).components];
  if (!names.length) names = Object.values(library).map((c) => c.folder).sort();
  const tokens = JSON.parse(fs.readFileSync(where.paths.tokens, 'utf8'));
  const tokensCss = fs.readFileSync(path.join(where.paths.styles, '_tokens.scss'), 'utf8');
  const settingsOf = P.librarySettingsFor(where.paths.components);
  let pixels = null;
  if (withPixels) {
    const store = req('../snapshot/store.cjs');
    const { tokenFor } = req('../snapshot/version.cjs');
    const repoDir = where.repo || path.dirname(where.projectDir);
    let config = null; try { config = JSON.parse(fs.readFileSync(path.join(repoDir, 'snapshot.config.json'), 'utf8')); } catch { /* none */ }
    const token = tokenFor(repoDir, config), fileKey = tokens._meta && tokens._meta.fileKey;
    if (!token || !fileKey) { console.error(`--pixels: ${!token ? 'no Figma token found' : 'no file key in the tokens file'}`); return 2; }
    pixels = {
      out: images, max: pixelsMax,
      specOf: (f) => { try { return store.readSpec(where.paths.components, f, { compact: true }); } catch { return null; } },
      ...figmaPixels(fileKey, token),
    };
  }
  const store = req('../snapshot/store.cjs');
  // (the full stored spec: its variants' trees hold every layer's box)
  const fullSpec = (f) => { try { return store.readSpec(where.paths.components, f); } catch { return null; } };
  const faces = facesOf(where), env = (await import('../parity/session.mjs')).envOf({ config: { project: label } });
  const browser = await launch({});
  const report = {};
  try {
    for (const folder of names) {
      let r;
      try { r = await measureComponent({ library, folder, tokensCss, settingsOf, tokens, browserEndpoint: browser.endpoint, max, pixels, specOf: fullSpec, faces, env }); } catch (e) { r = { error: e.message, rows: [], combinations: 0, unread: {}, ms: 0 }; }
      report[folder] = r;
      const kinds = {}; for (const x of r.rows) kinds[x.kind] = (kinds[x.kind] || 0) + 1;
      const left = Object.values(r.unread || {}).reduce((a, b) => a + b, 0), skippedN = (r.skipped || []).length;
      console.log(`${folder}: ${r.error ? `error: ${r.error}` : matches(r) ? 'matches the contract' : `${r.rows.length} rows${r.rows.length ? ` (${Object.entries(kinds).map(([k, n]) => `${k} ${n}`).join(', ')})` : ''}, ${left} unread, ${skippedN} parts skipped`} — ${r.combinations}${r.of > r.combinations ? ` of ${r.of}` : ''} combinations, ${(r.ms / 1000).toFixed(1)} s${r.looks ? `; pixels: ${r.looks.map((l) => (l.error ? l.error : `${l.share}`)).join(' ')}` : ''}`);
    }
  } finally { await browser.close(); }
  const done = Object.values(report).filter((r) => !r.error);
  const rowless = done.filter((r) => !r.rows.length).length;
  console.log(`${label}: ${done.filter(matches).length} of ${names.length} match the contract (no row, nothing unread or skipped, every combination); ${rowless} with no row; ${Object.values(report).filter((r) => r.error).length} errors`);
  for (const l of pageOnlySaid(report)) console.log(l);
  if (out) fs.writeFileSync(out, JSON.stringify({ project: label, made: new Date().toISOString(), components: report }, null, 1));
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) process.exit(await main(process.argv.slice(2)));
