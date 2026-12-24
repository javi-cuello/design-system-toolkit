/*
 * tools/parity/page-only.mjs — what the page holds and the design cannot state, part of the design-to-code parity
 * engine (README.md here; the method is skills/design-code-parity).
 *
 * The differ asks the page only what the design says, so a fact Figma has no field for (a cursor, a z-index, a double
 * border) passed unseen. Each is a `pageOnly` row: said, never a difference and never a match. Which facts those are is
 * tools/component-contract/capabilities.json's to say, the cells with no Figma side; here is only how each is read.
 *
 *   ASKED              the properties the probe reads for it, in CSS's names; one that starts `=` is the computed value
 *                      (CSS Typed OM), where getComputedStyle hands back the used length: `50%`, `auto`, `min-content`
 *   heldBy(values, asserted, { unpainted })   → [{ id, prop, value, why }]
 *   tokenRows(tokens, values)                 the design's code names, times and easings against the page's custom properties, and its reactions
 *   pageOnlyLines(rows)                       the run's own lines: each fact once, with the layers that hold it, then what
 *                                             no reading sees (UNSEEN, and each row marked `unseen`)
 */
import { readFileSync } from 'node:fs';
import { compareNames } from '../shared/output.mjs';
import { cssNames, cssRows } from '../component-contract/rules-paint.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../component-contract/${f}`, import.meta.url), 'utf8'));
const CAPABILITIES = read('capabilities.json');
export const CSS_ONLY = CAPABILITIES.filter((c) => !c.figma.length);
/* A capability's CSS as its own names, for a line a person reads. */
export const cssSaid = (c) => c.css.map((x) => Object.values(x)[0]).join(', ');
const PROPERTIES = new Set(read('css-properties.json').properties);
const SIDES = ['top', 'right', 'bottom', 'left'];
/* What a page that says nothing reports, each property's `initial`: mdn-data 2.27.1, https://github.com/mdn/data/blob/main/css/properties.json */
const INITIAL = {
  'z-index': 'auto', order: '0', 'flex-shrink': '1', 'flex-basis': 'auto', 'grid-template-areas': 'none', 'white-space': 'normal', 'word-break': 'normal', hyphens: 'manual',
  'font-variation-settings': 'normal', 'font-optical-sizing': 'auto', 'transition-duration': '0s', 'animation-name': 'none', direction: 'ltr', 'writing-mode': 'horizontal-tb',
};
const where = (props, test) => ({ reads: props, holds: (v) => props.filter((p) => v[p] && test(v[p], p)) });
const unlike = (props) => where(props, (v, p) => !v.split(', ').every((x) => x === INITIAL[p]));
// https://www.w3.org/TR/css-sizing-3/#sizing-properties
const SIZES = ['width', 'height', 'min-width', 'min-height', 'max-width', 'max-height'].map((p) => `=${p}`);

/* A cell's rows say most readings: its property holding one of their words, or one of the functions it lists; with neither,
   any of its properties at anything but its initial value. The rest: */
const OWN = {
  'css-logical-direction': unlike(['direction', 'writing-mode']),
  'css-font-variation': unlike(['font-variation-settings', 'font-optical-sizing']),
  'css-transition': unlike(['transition-duration', 'animation-name']),
  // https://www.w3.org/TR/css-anchor-position-1/#position-anchor: an anchor's name is a dashed ident
  'css-anchor': where(['position-anchor'], (v) => v.startsWith('--')),
  // (asked whatever the design says of the gradient: `any`)
  'css-repeating-gradient': { ...where(['background-image'], (v) => /\brepeating-(linear|radial|conic)-gradient\(/.test(v)), any: true },
  // https://developer.mozilla.org/en-US/docs/Web/CSS/corner-shape: computed as a superellipse(); below 1, round's, are bevel, scoop and notch
  'css-corner-shape-other': where(['corner-shape'], (v) => /\b(bevel|scoop|notch)\b/.test(v) || [...v.matchAll(/superellipse\(\s*(-?infinity|-?[\d.]+)/g)].some(([, k]) => k === '-infinity' || parseFloat(k) < 1)),
  'css-per-side-color': {
    reads: SIDES.flatMap((s) => ['color', 'width', 'style'].map((k) => `border-${s}-${k}`)),
    holds: (v) => { const drawn = SIDES.filter((s) => parseFloat(v[`border-${s}-width`]) > 0 && v[`border-${s}-style`] !== 'none').map((s) => `border-${s}-color`); return new Set(drawn.map((p) => v[p])).size > 1 ? drawn : []; },
  },
  'css-intrinsic-keywords': where(SIZES, (v) => /\b(min-content|max-content|fit-content)\b/.test(v)),
  // (a plain 100% is the design's fill)
  'css-percent-size': where(SIZES, (v) => /%/.test(v) && v !== '100%'),
  'css-margin-auto': where(SIDES.map((s) => `=margin-${s}`), (v) => v === 'auto' || v.startsWith('-')),
};
/* The css-only cells whose written form a computed value has lost: what they came to is compared as any other value, and
   the run says the form is not seen. */
export const UNSEEN = {
  'css-container-query': 'a rule of the sheet, which is not read: each value is compared as it came to at the width measured',
  'css-relative-units': 'read as the pixels they came to, which are compared: the unit is not seen', 'css-fluid-type': 'read as the pixels it came to at the width measured, which are compared: the clamp() is not seen',
  'css-currentcolor': 'read as the colour it came to, which is compared', 'css-color-mix': 'read as the colour it came to, which is compared',
  'css-calc-tokens': 'read as what it came to, which is compared: var() is substituted before the value is computed', 'css-fallback': 'read as what it came to, which is compared: var() is substituted before the value is computed',
  'css-property-registered': 'a declaration of the sheet, which is not read: a value that uses the property is compared as it came to',
  'css-has': 'a selector of the sheet, which is not read: what it gave the elements it matched is compared',
  'css-placeholder': 'compared where a layer is mapped to its selector: one no layer is mapped to is not seen', 'css-pseudo-elements': 'compared where a layer is mapped to its selector: one no layer is mapped to is not seen',
};
/* Every css-only cell no reading here answers, and why: those, and the ones another comparison holds. */
export const UNREAD = {
  ...UNSEEN,
  'css-outline-focus': 'compared, as the focus ring', 'css-elliptical-radius': 'compared, as border-radius', 'css-percent-radius': 'compared, as border-radius',
  'css-semantics': 'judged by the accessibility leg (ax.mjs)',
};

function readingOf(c) {
  const { id } = c;
  if (OWN[id]) return OWN[id];
  const listed = cssNames(c), [prop] = listed, words = [...cssRows(c).flatMap((r) => Object.values(r)), ...c.css.filter((x) => x.function).map((x) => x.function.replace('()', ''))];
  if (!words.length && listed.length && listed.every((p) => PROPERTIES.has(p) && p in INITIAL)) return unlike(listed);
  if (listed.length !== 1 || !PROPERTIES.has(prop) || !words.length || !words.every((w) => /^[a-z-]+$/.test(w))) throw new Error(`parity: capabilities.json's ${id} ("${cssSaid(c)}") has no reading in page-only.mjs: give it one, or say in UNREAD why none can be`);
  return where(prop === 'border-style' ? SIDES.map((s) => `border-${s}-style`) : [prop], (v) => v.split(/[\s(),]+/).some((w) => words.includes(w)));
}
const READINGS = CSS_ONLY.filter((c) => !Object.hasOwn(UNREAD, c.id)).map((c) => ({ id: c.id, ...readingOf(c), why: 'Figma has no field for it' }));
/* Those the design has a field for and the stored layer did not state: a layer that sticks (Figma's REST alone says it), a face's
   variation settings (compared where the layer states an axis: adapt.mjs), a layer held while its frame scrolls, and a fill,
   where a hidden one is left out of the layer as none is (plugins/design-system-snapshot/code.js paintKept). */
for (const c of CAPABILITIES.filter((x) => ['css-sticky', 'css-font-variation'].includes(x.id))) READINGS.push({ id: c.id, ...readingOf(c), why: 'the stored layer states none' });
READINGS.push({ id: 'css-fixed', ...where(['position'], (v) => v === 'fixed'), why: 'the stored layer states no scrolling it is held through' });
const FILL = { id: 'fill-visible', ...where(['background-color'], (v) => !/^transparent$|^rgba\(.*, 0\)$|\/ 0\)$/.test(v)), why: 'the stored layer has no fill, and records none switched off' };

export const ASKED = [...new Set([...READINGS, FILL].flatMap((r) => r.reads))];

/* The facts an element's `values` hold, but for a property the design's own assertions compare. */
export function heldBy(values, asserted = new Set(), { unpainted = false } = {}) {
  const out = [];
  for (const r of unpainted ? [...READINGS, FILL] : READINGS) {
    const props = r.holds(values || {}).filter((p) => r.any || !asserted.has(p));
    if (props.length) out.push({ id: r.id, prop: props[0].replace(/^=/, ''), value: props.map((p) => `${p.replace(/^=/, '')}: ${values[p]}`).join('; '), why: r === FILL && unpainted.hidden ? `the design's fill is switched off: ${unpainted.hidden}` : r.why });
  }
  return out;
}

/* CSS's keywords alone, mdn-data naming them (2.27.1, css/syntaxes.json) and giving no curve: https://www.w3.org/TR/css-easing-1/#cubic-bezier-easing-functions,
   and `linear`, output equal to input, the curve 0, 0, 1, 1: #the-linear-easing-function. A preset of Figma's is its curve as stored, never one of these. */
export const CURVES = { ease: [0.25, 0.1, 0.25, 1], 'ease-in': [0.42, 0, 1, 1], 'ease-out': [0, 0, 0.58, 1], 'ease-in-out': [0.42, 0, 0.58, 1], linear: [0, 0, 1, 1] };
const NUM = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:e[+-]?\\d+)?';
const secondsOf = (v) => { const m = new RegExp(`^(${NUM})(ms|s)$`, 'i').exec(v); return m ? [+m[1] / (m[2].toLowerCase() === 'ms' ? 1000 : 1)] : null; };
const curveOf = (v) => { const m = new RegExp(`^cubic-bezier\\(\\s*(${NUM})\\s*,\\s*(${NUM})\\s*,\\s*(${NUM})\\s*,\\s*(${NUM})\\s*\\)$`, 'i').exec(v); return m ? m.slice(1).map(Number) : CURVES[v.toLowerCase()] || null; };
/* What the design's value is as numbers: a TIMING in seconds, an EASING by its curve; a spring or a hold is neither. */
const statedOf = ({ type, value }) => {
  if (type === 'TIMING') return typeof value === 'number' ? [value] : null;
  const b = value && value.easingFunctionCubicBezier;
  return b ? [b.x1, b.y1, b.x2, b.y2] : null;
};

/* `tokens`: adapt.mjs tokensOf. → rows less their layer: `ok` true or false where both sides say it, else `unseen`. */
export function tokenRows(tokens, values = {}) {
  const out = [];
  for (const t of tokens) {
    const at = [t.web, t.exported].find((p) => p && values[p]), unseen = (actual, detail) => out.push({ token: t.name, unseen: true, actual, detail });
    if (t.reactions) { unseen('a prototype\'s reactions', 'no CSS states one, and what the page does when a layer is clicked or hovered is not read'); continue; }
    if (t.syntax) {
      const said = 'a variable\'s code syntax (WEB)';
      if (!t.web) unseen(said, 'it names no custom property, the one name a page can be asked for');
      else if (!at) unseen(said, 'the page defines no custom property of that name, nor of the exported one; the var() a rule was written with is not read');
      else out.push({ token: t.name, prop: t.web, ok: at === t.web, expected: `var(${t.web})`, actual: `var(${at})`, from: `${t.name}'s code syntax for web` });
    }
    if (!t.type) continue;
    const kind = t.type === 'TIMING' ? 'a time variable' : 'an easing variable', want = statedOf(t);
    if (!want) { unseen(kind, t.unread ? `its value is not known: ${t.unread}` : 'the design states no one value a page can be held to (a spring, a hold, or a preset recorded without its curve)'); continue; }
    if (!at) { unseen(kind, 'the page defines no custom property for it'); continue; }
    const got = (t.type === 'TIMING' ? secondsOf : curveOf)(values[at]), show = (n) => (t.type === 'TIMING' ? `${+n[0].toFixed(4)}s` : `cubic-bezier(${n.map((x) => +x.toFixed(4)).join(', ')})`);
    if (!got) unseen(kind, `the page writes ${at} as ${values[at]}`);
    else out.push({ token: t.name, prop: at, ok: got.every((n, i) => Math.abs(n - want[i]) < 0.0005), expected: show(want), actual: values[at], from: `${t.name}, ${kind}` });
  }
  return out;
}

/* `rows`: the run's pageOnly rows, each with its `target`. */
export function pageOnlyLines(rows) {
  const section = (head, list, bare = []) => {
    const by = new Map(bare.map((k) => [k, new Set()]));
    for (const r of list) { const k = `${r.actual} (${r.detail})`; if (!by.has(k)) by.set(k, new Set()); by.get(k).add(r.unseen ? r.token : `${r.target} ${r.layer}`); }
    if (!by.size) return [];
    return [`${head}: ${by.size} fact(s)`,
      ...[...by].sort(([a], [b]) => compareNames(a, b)).map(([k, at]) => { const l = [...at].sort(compareNames); return `  ${k}${l.length ? `: ${l.slice(0, 4).join(', ')}${l.length > 4 ? ` … ${l.length - 4} more` : ''}` : ''}`; })];
  };
  return [...section('on the page and not in the design (said, never failing the run)', rows.filter((r) => !r.unseen)),
    ...section('not seen, whether or not the page has it (said, never failing the run)', rows.filter((r) => r.unseen), CSS_ONLY.filter((c) => Object.hasOwn(UNSEEN, c.id)).map((c) => `${cssSaid(c)} (${UNSEEN[c.id]})`))];
}
