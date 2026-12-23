/*
 * tools/parity/page-only.mjs — what the page holds and the design cannot state, part of the design-to-code parity
 * engine (README.md here; the method is skills/design-code-parity).
 *
 * The differ asks the page only what the design says, so a fact Figma has no field for (a cursor, a z-index, a double
 * border) passed unseen. Each is a `pageOnly` row: said, never a difference and never a match. Which facts those are is
 * tools/component-contract/capabilities.json's to say, the cells it marks css-only; here is only how each is read.
 *
 *   ASKED              the properties the probe reads for it, in CSS's names; one that starts `=` is the computed value
 *                      (CSS Typed OM), where getComputedStyle hands back the used length: `50%`, `auto`, `min-content`
 *   heldBy(values, asserted, { unpainted })   → [{ id, prop, value, why }]
 *   pageOnlyLines(rows)                       the run's own lines: each fact once, with the layers that hold it
 */
import { readFileSync } from 'node:fs';
import { compareNames } from '../shared/output.mjs';

const read = (f) => JSON.parse(readFileSync(new URL(`../component-contract/${f}`, import.meta.url), 'utf8'));
export const CSS_ONLY = read('capabilities.json').filter((c) => c.relation === 'css-only');
const PROPERTIES = new Set(read('css-properties.json').properties);
const SIDES = ['top', 'right', 'bottom', 'left'];
/* What a page that says nothing reports, each property's `initial`: mdn-data 2.27.1, https://github.com/mdn/data/blob/main/css/properties.json */
const INITIAL = {
  'z-index': 'auto', order: '0', 'flex-shrink': '1', 'flex-basis': 'auto', 'grid-template-areas': 'none', 'white-space': 'normal', 'word-break': 'normal', hyphens: 'manual',
  'font-variation-settings': 'normal', 'font-optical-sizing': 'auto', 'transition-duration': '0s', 'animation-name': 'none', direction: 'ltr', 'writing-mode': 'horizontal-tb',
};
const where = (props, test) => ({ reads: props, holds: (v) => props.filter((p) => v[p] && test(v[p], p)) });
const unlike = (props) => where(props, (v, p) => !v.split(', ').every((x) => x === INITIAL[p]));
const SIZES = ['width', 'height', 'min-width', 'min-height', 'max-width', 'max-height'].map((p) => `=${p}`);

/* A cell's words say most readings: `property: word | word` is that property holding one of them, `property / property`
   either at anything but its initial value. The rest, whose words are prose: */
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
/* The css-only cells no reading here answers, and why. */
export const UNREAD = {
  'css-container-query': 'a rule of the sheet: the page shows only what it came to at this width',
  'css-relative-units': 'computed to pixels', 'css-fluid-type': 'computed to pixels',
  'css-currentcolor': 'reported as the colour it came to', 'css-color-mix': 'reported as the colour it came to',
  'css-calc-tokens': 'var() is substituted before the value is computed', 'css-fallback': 'var() is substituted before the value is computed', 'css-property-registered': 'a declaration of the sheet, no value of an element',
  'css-has': 'a selector: the page shows only what it matched', 'css-placeholder': 'measured as a layer of its own, by its selector', 'css-pseudo-elements': 'measured as a layer of its own, by its selector',
  'css-outline-focus': 'compared, as the focus ring', 'css-elliptical-radius': 'compared, as border-radius', 'css-percent-radius': 'compared, as border-radius',
  'css-semantics': 'judged by the accessibility leg (ax.mjs)',
};

function readingOf({ id, css }) {
  if (OWN[id]) return OWN[id];
  const listed = css.split(' / ');
  if (listed.every((p) => PROPERTIES.has(p) && p in INITIAL)) return unlike(listed);
  const [, prop, said] = /^([a-z-]+): (.+)$/.exec(css) || [];
  const words = (said || '').split(/ \| |(?<=\)) /).map((w) => /^([a-z-]+)(?:\(\))?$/.exec(w)?.[1]);
  if (!PROPERTIES.has(prop) || !words.every(Boolean)) throw new Error(`parity: capabilities.json's ${id} ("${css}") has no reading in page-only.mjs: give it one, or say in UNREAD why none can be`);
  return where(prop === 'border-style' ? SIDES.map((s) => `border-${s}-style`) : [prop], (v) => v.split(/[\s(),]+/).some((w) => words.includes(w)));
}
const READINGS = CSS_ONLY.filter((c) => !Object.hasOwn(UNREAD, c.id)).map((c) => ({ id: c.id, ...readingOf(c), why: 'Figma has no field for it' }));
/* Two the design has a field for and the stored layer did not state: a layer held while its frame scrolls, and a fill,
   where a hidden one is left out of the layer as none is (plugins/design-system-snapshot/code.js paintKept). */
READINGS.push({ id: 'css-fixed', ...where(['position'], (v) => v === 'fixed'), why: 'the stored layer states no scrolling it is held through' });
const FILL = { id: 'fill-visible', ...where(['background-color'], (v) => !/^transparent$|^rgba\(.*, 0\)$|\/ 0\)$/.test(v)), why: 'the stored layer has no fill: it draws none, or only a hidden one' };

export const ASKED = [...new Set([...READINGS, FILL].flatMap((r) => r.reads))];

/* The facts an element's `values` hold, but for a property the design's own assertions compare. */
export function heldBy(values, asserted = new Set(), { unpainted = false } = {}) {
  const out = [];
  for (const r of unpainted ? [...READINGS, FILL] : READINGS) {
    const props = r.holds(values || {}).filter((p) => r.any || !asserted.has(p));
    if (props.length) out.push({ id: r.id, prop: props[0].replace(/^=/, ''), value: props.map((p) => `${p.replace(/^=/, '')}: ${values[p]}`).join('; '), why: r.why });
  }
  return out;
}

/* `rows`: the run's pageOnly rows, each with its `target`. */
export function pageOnlyLines(rows) {
  const by = new Map();
  for (const r of rows) { const k = `${r.actual} (${r.detail})`; if (!by.has(k)) by.set(k, new Set()); by.get(k).add(`${r.target} ${r.layer}`); }
  if (!by.size) return [];
  return [`on the page and not in the design (said, never failing the run): ${by.size} fact(s)`,
    ...[...by].sort(([a], [b]) => compareNames(a, b)).map(([k, at]) => { const l = [...at].sort(compareNames); return `  ${k}: ${l.slice(0, 4).join(', ')}${l.length > 4 ? ` … ${l.length - 4} more` : ''}`; })];
}
