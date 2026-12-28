#!/usr/bin/env node
/*
 * tools/parity/external.mjs — the code audit: a component library someone
 * else built, rendered in its own Storybook, measured against the design's
 * component contracts (tools/component-contract).
 *
 *   node tools/parity/external.mjs --project <label> [component …] [--draft] [--rebuild] [--auto-pair]
 *
 * `--draft` adds every other component the library and its Storybook share,
 * with a mapping drafted by rule: a start for a person's map, never a finding.
 * `--rebuild` builds their Storybook again though nothing it is built from
 * changed. `--auto-pair` pairs every element by rule and ignores the map's
 * own pairings, to measure the rule against the map.
 *
 * Parity proper holds code we generate from Figma to the snapshot, pixel by
 * pixel, through selectors we put on every layer. Code built elsewhere has
 * none of those and a structure of its own, so what can be compared is
 * intent: for each combination of props the contract allows, the token each
 * mapped element should show against what the rendered story computes.
 *
 * Reads the library from the project's context document (`code.repo`, and
 * `code.parity`: how its Storybook is built, its one tier, its token files)
 * and how the contract lands on that code from the project's parity
 * mappings, in the format every parity mapping is written in (keyed by
 * Figma's names: the story, the args an option sets, a value spelled
 * differently; a layer only where a ruling overrides tools/parity/pair.mjs,
 * which pairs each contract element with the rendered element by rule),
 * read into the contract's ids by contractEntry. Writes `parity/report.json` there, which the docs site's
 * Parity › Properties and Parity › Visual pages show. Nothing fails: a
 * difference is a finding for a person to rule on.
 *
 * Written 2026-10-05 from a scratch run that found three real differences in
 * one library's Button in 31 seconds.
 */
import { CLEARED, inModes, throughHooks, hookFrom, NUMBER } from '../component-contract/rules.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { collect, pairElements, elementOfKey, selectorFor, rootPattern } from './pair.mjs';
import { displayName } from '../shared/names.js';
import { compareNames, writeReport } from '../shared/output.mjs';
import { codeComponents, componentNamed, nameKey } from '../shared/code-inventory.mjs';
import { shadowOrder, styleNamed, parseColour, figmaWeight, insetStroke, insetStrokeVars, unsigned, splitTop, sideWinner, shorthandOf, COLOUR } from './values.mjs';
import { probeSource } from './probe.mjs';
import { cssWide } from '../shared/web-names.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { lockfiles } from './session.mjs';
import { pseudoClasses, pseudoName, settingsOfContract } from '../component-contract/to-code.mjs';
import { chainsOf } from '../component-contract/part-chains.mjs';
import { plainFocus } from '../component-contract/fold-states.mjs';
import { heldOn } from './states.mjs';
import { drawnIn, variantDefaults } from '../component-contract/layers.mjs';
import { ReadStopped } from './hosts.mjs';

import { realpathSync } from 'node:fs';
const req = createRequire(import.meta.url);

/* ---- the pure parts, tested by test-external.mjs ---- */

const show = (c) => (c ? (c[3] === 1 ? `rgb(${c.slice(0, 3).join(' ')})` : `rgb(${c.slice(0, 3).join(' ')} / ${c[3]})`) : 'none');
/* What a colour looks like over what is behind it: the nearest painted
   ancestor as code draws it, white where there is none. */
const over = (c, under = [255, 255, 255]) => (c ? c.slice(0, 3).map((x, i) => Math.round(x * c[3] + under[i] * (1 - c[3]))) : under);

/* Two values compared: `same`, `looks-same` (a colour written differently
   that draws the same over what is behind it, translucent against opaque) or
   `differs`. A chip's icon at 64% near-black over the chip's grey is the
   opaque grey code paints; over white it would not be. */
export function judge(want, got, under) {
  if (want && typeof want === 'object' && want.color) {
    const a = parseColour(want.color), b = parseColour(got);
    if (!a && !b) return 'same';
    // a colour that cannot be read is not compared by what is behind it: a red read as nothing passed for white
    if (!a || !b) return 'differs';
    const exact = a && b && a.every((x, i) => Math.abs(x - b[i]) <= (i < 3 ? 1 : 0.02));
    if (exact) return 'same';
    // two opaque colours draw as themselves: near is not the same (#fffcfc and #fdfdfd are two tokens)
    if (a[3] > 0.98 && b[3] > 0.98) return 'differs';
    const bg = under ? over(parseColour(under)) : undefined;
    return over(a, bg).every((x, i) => Math.abs(x - over(b, bg)[i]) <= 3) ? 'looks-same' : 'differs';
  }
  // half a pixel for lengths; a ratio, an em or an opacity (either side up to 2) to the third decimal,
  // or a line height of 1.15 passed for 1.6, and 2.05 for 1.6 either way round
  if (typeof want === 'number' && typeof got === 'number') return Math.abs(want - got) <= (Math.min(Math.abs(want), Math.abs(got)) <= 2 ? 0.005 : 0.5) ? 'same' : 'differs';
  return String(want) === String(got) ? 'same' : 'differs';
}

/* What the contract says one mapped element should measure: each field as a value code can compute, with the token it
   came from. A field whose value is not one (a token `value` gives its own name back for, unread; a picture or a
   gradient where one colour is compared; a style the snapshot does not hold) is expected nowhere, never at its name:
   `unsaid(field, what)` is told it, and whyUnread says why. */
export function expected(element, fields, value, textStyle, effectOf = () => null, unsaid = () => {}) {
  if (!element) return {};
  const out = {};
  // (each name read in the collection the element records it bound in, where several hold it, and in the modes it is drawn in, inModes)
  const read = (t) => value(t, typeof t === 'string' ? (element.collections || {})[t] : undefined, element.modesIn);
  const tok = (t) => ({ token: typeof t === 'string' ? t : null, v: read(t) });
  const number = (field, t, { named = true } = {}) => { const { token, v } = tok(t); if (typeof v === 'number') out[field] = { want: v, token: named ? token : null }; else unsaid(field, t); };
  // (a paint the contract says cleared, rules.mjs CLEARED, draws nothing)
  const colour = (field, t) => { const { token, v } = t === CLEARED ? { token: null, v: NO_PAINT } : tok(t); if (typeof v === 'string' && parseColour(v)) out[field] = { want: { color: v }, token }; else unsaid(field, t); };
  for (const f of fields) {
    if (f === 'background') colour('background', element.background ?? CLEARED);
    if (f === 'color') colour('color', element.kind === 'graphic' ? element.background : element.color);
    if (f === 'radius' && element.radius != null) {
      // four corners (a split button's leading half, 12 4 4 12) as code's four, clockwise from top left; equal, one
      const said = [].concat(element.radius), ts = said.map(tok), lost = ts.findIndex((t) => typeof t.v !== 'number');
      if (lost >= 0) unsaid('radius', said[lost]);
      else out.radius = ts.every((t) => t.v === ts[0].v) ? { want: ts[0].v, token: ts[0].token } : { want: ts.map((t) => t.v), token: ts.map((t) => t.token || t.v).join(' ') };
    }
    if (f === 'padding' && element.layout?.padding) for (const side of ['top', 'end', 'bottom', 'start']) number(`padding-${side}`, element.layout.padding[side]);
    if (f === 'gap' && element.layout?.gap != null) number('gap', element.layout.gap);
    if (f === 'border') {
      // (none drawn, or one the contract clears: `none`, rules.mjs CLEARED)
      if (!element.border || element.border === CLEARED) out['border-width'] = { want: 0, token: null };
      // (its weight, or where that is said per side, the first side that draws one, as codeReading takes code's)
      else { number('border-width', strokeWeight(element.border)); colour('border-color', element.border.color); }
    }
    if (f === 'typography' && element.typography && typeof element.typography === 'object') {
      // a text held by its fields (derive.cjs textBindings): a token's name plainly where the field is a number, { token } where
      // its value can be words; a percent line height of its size, 0 its Auto one, told and no expectation; the family is not
      // compared here, as a style's is not
      const ts = element.typography, of = (k) => (ts[k] == null ? null : tok(typeof ts[k] === 'object' ? ts[k].token : ts[k]));
      const size = of('fontSize'), weight = of('fontWeight'), line = of('lineHeight'), percent = typeof ts.lineHeight === 'string' && /%$/.test(ts.lineHeight);
      if (percent) Object.assign(line, { v: size && typeof size.v === 'number' ? +((parseFloat(ts.lineHeight) * size.v) / 100).toFixed(2) : null, token: size && size.token });
      for (const [k, t] of Object.entries({ 'font-size': size, 'font-weight': weight, 'line-height': ts.lineHeight === 0 ? { token: AUTO_LINE } : line })) if (t) { if (typeof t.v === 'number') out[k] = { want: t.v, token: t.token }; else unsaid(k, t.token); }
    } else if (f === 'typography' && element.typography) {
      const s = textStyle(element.typography);
      if (!s) unsaid('typography', element.typography);
      // (an Auto line height the snapshot could not measure, null, is no expectation, and told: code's is not held to a guess)
      else for (const [k, v] of Object.entries({ 'font-size': s.size, 'font-weight': figmaWeight(String(s.weight)) ?? s.weight, 'line-height': s.lineHeight == null ? AUTO_LINE : +(s.lineHeight * s.size).toFixed(2), 'letter-spacing': +((s.letterSpacing || 0) * s.size).toFixed(2) })) if (typeof v === 'number') out[k] = { want: v, token: element.typography }; else if (v != null) unsaid(k, v);
    }
    // a shadow: the effect style's layers, as the key both sides are compared by (what they draw)
    if (f === 'shadow' && element.shadow) {
      // (its effect style's layers, or its own where it has no style)
      const fx = typeof element.shadow === 'string' ? effectOf(element.shadow) : element.shadow, layers = fx && (fx.layers || []).filter((l) => /SHADOW/.test(l.type));
      if (element.shadow === CLEARED) out.shadow = { want: 'none', token: null };
      else if (!fx || !fx.layers || !layers.every((l) => parseColour(l.color))) unsaid('shadow', element.shadow);
      else out.shadow = { want: shadowKey(shadowOrder(layers).map((l) => ({ inset: l.type === 'INNER_SHADOW', x: l.x, y: l.y, blur: l.blur, spread: l.spread, color: l.color }))) || 'none', token: typeof element.shadow === 'string' ? element.shadow : null };
    }
    if (f === 'size') for (const [k, field] of [['minWidth', 'min-width'], ['minHeight', 'min-height']]) if (element[k] != null) number(field, element[k], { named: false });
  }
  return out;
}
const NO_PAINT = 'rgb(0 0 0 / 0)';
// (what `expected` tells of a line height at Auto: no token's name, so none is taken for it)
const AUTO_LINE = Symbol('Auto');
const strokeWeight = ({ width, sides }) => {
  const each = Array.isArray(width) ? width : width == null && sides ? ['top', 'end', 'bottom', 'start'].map((k) => sides[k]) : [width];
  return each.find((w) => w != null && w !== 0) ?? each[0];
};

/* Why a field `expected` told as unsaid is not compared: `what` it holds, in the element's own collection (`from`), as
   tokens.cjs readToken says it. */
export function whyUnread(tokens, mode, field, what, from, modesIn) {
  if (what == null) return 'the design states none';
  if (field === 'line-height' && what === AUTO_LINE) return 'its line height is Auto, which Figma draws from the font file and states no number for';
  const held = (list) => styleNamed(list, what).held;
  if (field === 'shadow' && typeof what === 'string' && held(tokens.effects) !== 1) return held(tokens.effects) ? `${held(tokens.effects)} effect styles are named ${what}, and the layer states its name alone` : `the snapshot holds no effect style named ${what}`;
  if (field === 'shadow') return 'a shadow layer whose colour is not stated as one';
  if (typeof what === 'object' || /^IMAGE:/.test(what)) return 'the design paints a picture, a gradient or several paints, not one colour';
  if (field === 'typography' && held(tokens.textStyles) > 1) return `${held(tokens.textStyles)} text styles are named ${what}, and the layer states its name alone`;
  if (field === 'typography') return `the snapshot holds no text style it names: ${what}`;
  const { value, unread } = req('../snapshot/tokens.cjs').readPinned(tokens, what, mode, modesIn, from);
  return unread ? `its value is not read: ${unread}` : `${what} holds ${JSON.stringify(value)}, which is no ${/color|background/.test(field) ? 'colour' : 'number'}`;
}
/* The fields of an element nothing can be expected of, each with why (`why(field, what, from)`), where `expected` tells
   of them and gives no value for any part: said as that, never as an element the story does not show. */
export function unreadFields(element, fields, value, textStyle, effectOf, why) {
  return fields.flatMap((f) => { const told = []; const got = expected(element, [f], value, textStyle, effectOf, (k, what) => told.push(why(k, what, (element.collections || {})[what], element.modesIn))); return told.length && !Object.keys(got).length ? [{ field: f, why: told[0] }] : []; });
}

/* What the code audit reads of each mapped element, asked of the parity engine's one probe (probe.mjs) and derived
   here: it had its own reader in the page, beside the probe and from-code's. */
const SIDES4 = ['top', 'right', 'bottom', 'left'];
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
const ASKED = ['background-color', 'color', ...CORNERS.map((c) => `border-${c}-radius`), ...SIDES4.map((x) => `padding-${x}`), 'row-gap',
  ...SIDES4.flatMap((x) => [`border-${x}-style`, `border-${x}-width`, `border-${x}-color`]), 'box-shadow', 'font-size', 'font-weight',
  'line-height', 'letter-spacing', 'min-width', 'min-height', 'width', 'height', '-under'];
const px = (v) => +(+parseFloat(v)).toFixed(2);
const clearPaint = (c) => /rgba\(.*,\s*0\)$|transparent/.test(c);
export function codeReading(r, before) {
  if (!r) return null;
  const layers = String(r['box-shadow']).split(/,(?![^(]*\))/);
  // a shape drawn with a pseudo-element (a tooltip's arrow) is measured by that paint, as pairing reads it
  const fill = clearPaint(r['background-color']) && before && before.content !== 'none' && !clearPaint(before['background-color']) ? before['background-color'] : r['background-color'];
  // one radius where the four corners agree, else the four, clockwise from top left
  const corners = CORNERS.map((c) => px(r[`border-${c}-radius`]));
  // the side that draws a border: all four for a box, one for a line (a divider's bottom border); else a stroke drawn
  // as an inset shadow
  const side = SIDES4.find((x) => r[`border-${x}-style`] !== 'none' && px(r[`border-${x}-width`]) > 0);
  const inset = !side && layers.map(insetStroke).find((x) => x && x.width > 0);
  const border = side ? { 'border-width': px(r[`border-${side}-width`]), 'border-color': r[`border-${side}-color`] }
    : inset ? { 'border-width': px(inset.width), 'border-color': inset.colour, 'border-as': 'inset shadow' } : { 'border-width': 0, 'border-color': r['border-top-color'] };
  return { background: fill, color: r.color, radius: corners.every((x) => x === corners[0]) ? corners[0] : corners,
    'padding-top': px(r['padding-top']), 'padding-end': px(r['padding-right']), 'padding-bottom': px(r['padding-bottom']), 'padding-start': px(r['padding-left']),
    gap: px(r['row-gap']), ...border,
    'font-size': px(r['font-size']), 'font-weight': +r['font-weight'], 'line-height': r['line-height'] === 'normal' ? 'normal' : px(r['line-height']),
    'letter-spacing': r['letter-spacing'] === 'normal' ? 0 : px(r['letter-spacing']),
    // a minimum the code does not set is met, or not, by the size it renders at
    'min-width': r['min-width'] === 'auto' || r['min-width'] === '0px' ? px(r.width) : px(r['min-width']),
    'min-height': r['min-height'] === 'auto' || r['min-height'] === '0px' ? px(r.height) : px(r['min-height']),
    // its shadows, less an inset one with no offset or blur (its border, read above)
    shadow: String(r['box-shadow']) === 'none' ? '' : layers.filter((l) => !insetStroke(l)).join(','),
    // what the element sits on: its nearest ancestor that paints a background
    under: r['-under'], __size: parseFloat(r.width) * parseFloat(r.height) };
}
async function readElements(tab, elements) {
  const layers = {};
  for (const [id, e] of Object.entries(elements)) {
    layers[id] = { selector: e.selector, props: ASKED };
    layers[`${id}::before`] = { selector: `:is(${e.selector})::before`, props: ['content', 'background-color'] };
  }
  const r = (await tab.evaluate(`${probeSource()}(${JSON.stringify({ r: { scope: null, layers } })}, {})`)).r;
  return Object.fromEntries(Object.keys(elements).map((id) => [id, codeReading(r[id], r[`${id}::before`])]));
}

/* A border no one can see: its colour, over the element's fill over what is
   behind it, draws the fill (Switch's 1.5px track border at 43% over a 91%
   black fill). Drawn and invisible is the same on screen, not a difference. */
export function invisibleBorder(m) {
  const b = parseColour(m['border-color']), fill = parseColour(m.background);
  if (!b || !fill) return false;
  const under = over(parseColour(m.under || 'rgb(255, 255, 255)'));
  const filled = over(fill, under);
  return over(b, filled).every((x, i) => Math.abs(x - filled[i]) <= 3);
}

/* A mapped element in one combination's anatomy. A swap renames the instance
   it swaps (iconContainer/circleAlert/icon → iconContainer/circleX/icon), so
   where the id is gone, the element whose address differs from it in that one
   inner segment and no other (a sibling's, as a left icon's container against
   a loader's, differs in more); none, or more than one, is not drawn. `pairs`, each mapped id's code element: a stand-in
   mapped to another code element is compared under its own id, so never as this one's (a select's Chevron--down at rest,
   where Chevron--up, swapped in when open, is not drawn); one sharing this one's code element (one svg the sheet turns)
   stands in. */
export function elementIn(anatomy, id, pairs = null) {
  if (anatomy[id]) return id;
  const seg = id.split('/');
  if (seg.length < 3) return null;
  const hits = Object.keys(anatomy).filter((x) => { const y = x.split('/'); if (y.length !== seg.length) return false; const off = y.map((v, i) => v !== seg[i]); return off.filter(Boolean).length === 1 && !off[0] && !off.at(-1); });
  return hits.length === 1 && !(pairs && hits[0] in pairs && pairs[hits[0]] !== pairs[id]) ? hits[0] : null;
}

/* Whether an element is part of another component the audit measures on its own (a sidebar's search input):
   its values are compared there, and paired here it lands on whatever that component draws. A part of an
   instance whose component has no audit of its own (an input's _Label, an icon) stays this one's to compare. */
export const insideAudited = (id, anatomy, audited) => id.split('/').slice(0, -1).some((_, i, a) => { const e = anatomy[a.slice(0, i + 1).join('/')]; return e && e.kind === 'instance' && audited.has(e.component); });

/* A name as a story is found by: no case, no spaces, no punctuation or marks ("🚧 App header" and the
   story AppHeader are one key). */
export const storyKey = (name) => String(name).replace(/[^A-Za-z0-9]/g, '').toLowerCase();
/* A Figma component's key under that rule: its own name, the `Category/` folder and status marker left out
   (displayName), so `Stepper - Step item / Vertical` is never the story Vertical. */
export const componentKey = (figmaName) => storyKey(displayName(figmaName));

/* Every combination of the props the map varies, the contract's invalid ones
   and the map's skipped values left out; every other prop at its default. */
export function combinations(contract, map, max = Infinity) {
  const varied = Object.entries(map.props || {}).filter(([, m]) => !(m && typeof m === 'object' && 'fixed' in m));
  const valuesOf = ([k, m]) => {
    const p = contract.props[k];
    if (!p) throw new Error(`the map names a prop the contract does not have: ${k}`);
    const all = m && Array.isArray(m.values) ? m.values : p.type === 'boolean' ? [false, true] : p.values;
    return all.filter((v) => !(m && m.skip || []).includes(v));
  };
  const fixed = Object.fromEntries(Object.entries(map.props || {}).filter(([, m]) => m && typeof m === 'object' && 'fixed' in m && !(m.drawn || []).length).map(([k, m]) => [k, m.fixed]));
  // a value the story draws beside the fixed one (pairedElements' `drawn`) is a combination of its own: the same page, other elements
  for (const [k, m] of Object.entries(map.props || {})) if (m && typeof m === 'object' && 'fixed' in m && (m.drawn || []).length) varied.push([k, { values: [m.fixed, ...m.drawn] }]);
  const out = [], drawn = drawnIn(contract), rest = variantDefaults(contract);
  const go = (i, acc) => {
    if (i === varied.length) {
      const when = { ...fixed, ...acc };
      if (drawn({ ...rest, ...when })) out.push(when);
      return;
    }
    for (const v of valuesOf(varied[i])) go(i + 1, { ...acc, [varied[i][0]]: v });
  };
  go(0, {});
  if (out.length <= max) return out;
  // too many to render: each prop moved alone from its default, which is how a grid is read
  const base = Object.fromEntries(Object.entries(contract.props).filter(([k]) => k in (map.props || {})).map(([k, p]) => [k, 'default' in p ? p.default : undefined]));
  return out.filter((w) => Object.keys(w).filter((k) => k in base && w[k] !== base[k] && !(map.props[k] && typeof map.props[k] === 'object' && 'fixed' in map.props[k])).length <= 1);
}

/*
 * A component's mapping as every parity mapping is written, keyed by
 * Figma's own names (tools/parity/REFERENCE.md, The mapping format: `storyId`, `axes` — an option's
 * args, its forced `pseudo`, or `skip` with why — `props` for what no option
 * says, `state` and `layers` by stored layer path, `page`), read into the
 * contract's ids, which the code audit works in. `b` is the component's
 * bridge (derive.cjs): its props and options under the contract's spelling,
 * and the contract id of each stored layer path. A name the bridge does not
 * know, or a layer that is not exactly one element, is an error and never
 * dropped: a mapping that silently lost a ruling would measure green.
 */
export function contractEntry(entry, b) {
  const propId = Object.fromEntries(Object.entries(b.props).map(([id, p]) => [p.figma, id]));
  const idOf = (name) => { if (!propId[name]) throw new Error(`the mapping names a prop the design does not have: ${name}`); return propId[name]; };
  const valueOf = (id, option) => {
    const values = b.props[id].values;
    if (!values) { if (/^(true|false)$/i.test(option)) return String(option).toLowerCase(); throw new Error(`${b.props[id].figma} has no option ${option}`); }
    const hit = Object.entries(values).find(([, o]) => o === option);
    if (!hit) throw new Error(`${b.props[id].figma} has no option ${option}`);
    return hit[0];
  };
  const elementOf = (at) => {
    const ids = b.ids[at] || [];
    if (ids.length !== 1) throw new Error(`the layer ${at} is ${ids.length ? `several elements of the design (${ids.join(', ')})` : 'no layer of the design'}`);
    return ids[0];
  };
  const props = {};
  for (const [name, p] of Object.entries(entry.props || {})) props[idOf(name)] = { ...p };
  for (const [name, options] of Object.entries(entry.axes || {})) {
    const id = idOf(name);
    const p = (props[id] = props[id] || {});
    for (const [option, rule] of Object.entries(options)) {
      const v = valueOf(id, option);
      if (rule && rule.pseudo) { (p.pseudo = p.pseudo || {})[v] = rule.pseudo; if (rule.narrows) p.narrows = rule.narrows; }
      else if (rule && 'skip' in rule) (p.skip = p.skip || []).push(v);
      // an option that sets no arg draws at the story's own default: the arg is left unset
      else if (!rule || !Object.keys(rule).length) (p.values = p.values || {})[v] = undefined;
      else {
        const args = Object.entries(rule || {});
        if (args.length !== 1 || (p.arg && p.arg !== args[0][0])) throw new Error(`${name}=${option}: a compared option sets one arg, the one its siblings set`);
        p.arg = args[0][0];
        (p.values = p.values || {})[v] = args[0][1];
      }
    }
  }
  const elements = {};
  for (const [at, rule] of Object.entries(entry.layers || {})) elements[elementOf(at)] = rule;
  return {
    story: entry.storyId,
    ...(Object.keys(props).length && { props }),
    ...(entry.state && { pseudoOn: elementOf(entry.state.layer) }),
    ...(Object.keys(elements).length && { elements }),
    ...(entry.page && { open: entry.page }),
    ...(entry.note && { note: entry.note }),
    ...(entry.code && { code: entry.code }),
  };
}

/* What a hand-written entry says with no reason given: every key it holds (its story, each prop of `axes` and `props`
   by its Figma name, `layers`, `state`, `page`, `code`, `fixed`, `note` and the rest), each owed a line in its `why`. An
   axis whose every option is a skip with its reason, and layers whose every ruling carries its own `why` or `skip`,
   already say it; a note is no reason. The run refuses such a component as a finding (from-code). Tested by
   test-external.mjs. */
export function exceptionsUnsaid(entry) {
  const why = entry.why || {}, said = (k) => typeof why[k] === 'string' && why[k].trim();
  const { says: reason } = req('../snapshot/projects.cjs');
  const skipsOnly = (o) => Object.values(o || {}).every((r) => r && reason(r.skip));
  const ruled = (layers) => Object.values(layers || {}).every((r) => r && typeof r === 'object' && (reason(r.why) || reason(r.skip)));
  const keys = Object.keys(entry).filter((k) => k !== 'why').flatMap((k) => (k === 'axes' ? Object.entries(entry.axes || {}).filter(([, o]) => !skipsOnly(o)).map(([n]) => n)
    : k === 'props' ? Object.keys(entry.props || {}) : k === 'layers' && ruled(entry.layers) ? [] : [k]));
  return keys.filter((k) => !said(k));
}

/* The refusal a component's mapping earns with no browser opened (kind `unsaid-why`), its message, or null: the one
   place the words are made, for the run (entryOf) and the pre-check that reads no browser (eval.mjs --refusals). */
export function unsaidWhy(folder, mapping) {
  const unsaid = exceptionsUnsaid(mapping);
  return unsaid.length ? `${folder}: the mapping's exception(s) ${unsaid.join(', ')} say no why: write one for each in its \`why\`` : null;
}

/* Whether `pseudo` is focus a pointer gives, of a component whose map (its `props`' entries) draws keyboard focus apart
   (fold-states.mjs plainFocus): in a state the map forces, or one it leaves out (`apart`, effectiveProps'). */
const plainIn = (props, pseudo) => plainFocus(pseudo, Object.values(props || {}).flatMap((m) => [...Object.values((m && m.pseudo) || {}), ...((m && m.apart) || [])]));
/* The states the first state prop of such a map forces, by the design's value: { value: { pseudo, plain? } }, its skipped
   values left out; null where no prop forces one. A boolean that narrows that prop's state (argsFor) is no state prop. from-code's compared reading takes its states here. */
export function forcedStates(props) {
  const m = Object.values(props || {}).find((x) => x && typeof x === 'object' && x.pseudo && !x.narrows);
  return m ? Object.fromEntries(Object.entries(m.pseudo).filter(([v]) => !(m.skip || []).includes(v)).map(([v, pseudo]) => [v, { pseudo, ...(plainIn(props, pseudo) && { plain: true }) }])) : null;
}

/* A combination as the story's args and the pointer state to force. */
export function argsFor(when, map) {
  const args = { ...(map.fixed || {}) };
  let pseudo = null, narrow = null;
  for (const [k, m] of Object.entries(map.props || {})) {
    const v = when[k];
    if (typeof m === 'string') args[m] = v;
    // (a boolean that narrows another prop's state does nothing away from it: project.mjs expand)
    else if (m && m.narrows) { if (m.pseudo[v]) narrow = { from: m.narrows, to: m.pseudo[v] }; }
    else if (m && m.pseudo) pseudo = m.pseudo[v] || pseudo;
    else if (m && m.arg) {
      if (!m.values || !(String(v) in m.values)) args[m.arg] = v;
      // a value the mapping leaves unset draws at the story's own default
      else if (m.values[String(v)] !== undefined) args[m.arg] = m.values[String(v)];
    }
    // `code` names the prop for the property check without setting it
  }
  if (narrow && pseudo === narrow.from) pseudo = narrow.to;
  return { args, pseudo, ...(plainIn(map.props, pseudo) && { plain: true }) };
}

/* Where a difference shows, in a reader's words: every combination checked,
   or the prop values all of its combinations share ("feedback danger"). */
export function where(whens, all, defaults = {}) {
  if (whens.length === all.length) return { every: true, shared: {} };
  const shared = {};
  for (const k of Object.keys(whens[0] || {})) {
    const v = whens[0][k];
    // shared by these, and not by every combination checked (a prop the map holds fixed says nothing)
    if (whens.every((w) => w[k] === v) && !all.every((w) => w[k] === v)) shared[k] = v;
  }
  // values at their default are noise beside one that is not (role primary is the button, not where
  // it differs), and the whole answer when nothing else is shared (only Large has the wrong line height)
  const moved = Object.fromEntries(Object.entries(shared).filter(([k, v]) => defaults[k] !== v));
  return { every: false, shared: Object.keys(moved).length ? moved : shared };
}

/* The rows, grouped by what differs: each group with every combination it
   shows in (its value in design and code there), and where that is. */
/* What a combination's code value is named by, from the library tokens holding it (`names`): one is its token (`gotToken`);
   several, a tie listed whole (`gotTie`), never its first taken for the token; none, nothing. */
export const gotTokenOf = (names) => (names.length === 1 ? { gotToken: names[0] } : names.length ? { gotTie: names } : {});

export function group(rows, defaults = {}) {
  const all = [...new Map(rows.map((r) => [JSON.stringify(r.when), r.when])).values()];
  const out = {};
  for (const r of rows) {
    if (r.verdict === 'same') continue;
    const k = `${r.verdict}|${r.element}|${r.field}`;
    (out[k] = out[k] || { verdict: r.verdict, element: r.element, field: r.field, token: r.token, count: 0, of: all.length, seen: [] }).count++;
    out[k].seen.push({ when: r.when, want: r.want, got: r.got, ...(r.token && { token: r.token }) });
  }
  for (const g of Object.values(out)) g.where = where(g.seen.map((s) => s.when), all, defaults);
  return Object.values(out).sort((a, b) => (a.verdict === b.verdict ? b.count - a.count : a.verdict === 'differs' ? -1 : 1));
}

/* A component's own props as its framework declares them, read from the
   framework's type definitions (its profile's `types`, audit-defaults
   frameworks): each prop's values where it is a union of strings, else its
   type. Values a library adds through the framework's override interfaces
   (the profile's `unionWrapper`) are not here, which is the point: what the
   code offers beyond these is its own. */
export function frameworkProps(dts, fw = {}) {
  const out = {};
  // a union of strings named once and used by several props (AlertColor)
  const aliases = Object.fromEntries([...String(dts).matchAll(/^export type (\w+) =\s*((?:\s*\|?\s*'[^']*')+);/gm)].map((m) => [m[1], [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1])]));
  for (const [, name, type] of String(dts).matchAll(/^\s+(\w+)\?:\s*([^;]+);/gm)) {
    // values only from a union of strings (or aliases of one): `X['inputProps']` is a type, not a value
    if (!(name in out)) out[name] = valuesOf(type, aliases, fw);
  }
  return out;
}


/* A component's API as its types declare it: the props type named for the
   component (`ButtonProps`), its own fields, and the fields of every type it
   is built from (`extends`, `&`, a union of alternatives), followed by name
   through imports and re-exports into the library's other types and its
   framework's, less what an `Omit<T, 'a' | 'b'>` or one of the framework's
   own wrappers (the profile's `wrappers`) takes away. Only those types: reading every field in a file took a nested
   object's fields (TextField's labels) and the theme's as props. */
export function readApi(file, typeName, read, resolveModule, fw = {}) {
  const out = {}, seen = new Set();
  const balanced = (src, at) => { let d = 0; for (let i = at; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) return src.slice(at + 1, i); } return ''; };
  const fieldsOf = (body) => { let d = 0; const f = []; for (const line of body.split('\n')) { if (d === 0) { const m = line.match(/^\s*(\w+)\??:\s*(.+?);?\s*$/); if (m) f.push([m[1], m[2]]); } d += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length; } return f; };
  // the types a type expression is built from, each with the keys an Omit around it takes away;
  // wrappers nest (Omit<StandardProps<ModalProps, 'x'>, 'y'>), so their arguments are read by bracket depth
  const refsOf = (text, omitted = []) => {
    const refs = []; let rest = '', i = 0;
    const wrap = new RegExp(`\\b(?:${['Omit', 'DistributiveOmit', ...(fw.wrappers || [])].join('|')})<`, 'g');
    for (let m; (m = wrap.exec(text));) {
      let d = 1, j = m.index + m[0].length, comma = -1;
      for (; j < text.length && d; j++) { const ch = text[j]; if (ch === '<' || ch === '(' || ch === '{' || ch === '[') d++; else if (ch === '>' || ch === ')' || ch === '}' || ch === ']') d--; else if (ch === ',' && d === 1 && comma < 0) comma = j; }
      const inner = text.slice(m.index + m[0].length, comma < 0 ? j - 1 : comma);
      const keys = comma < 0 ? [] : [...text.slice(comma, j - 1).matchAll(/'([^']+)'/g)].map((x) => x[1]);
      rest += text.slice(i, m.index); i = j; wrap.lastIndex = j;
      refs.push(...refsOf(inner, [...omitted, ...keys]));
      // a framework's wrapper adds members of its own (className, style, ref) besides omitting
      if ((fw.wrappers || []).includes(m[0].slice(0, -1))) refs.push([m[0].slice(0, -1), omitted]);
    }
    rest += text.slice(i);
    // a slots type's members are the slots' own props, not the component's
    for (const m of rest.matchAll(/\b([A-Z]\w*(?:Props|TypeMap))\b/g)) if (!/Slots?(?:AndSlot)?Props$/.test(m[1])) refs.push([m[1], omitted]);
    return refs;
  };
  // string unions named by an alias, declared here or imported from a file beside it
  const unions = (src) => Object.fromEntries([...src.matchAll(/^export type (\w+) =\s*((?:\s*\|?\s*'[^']*')+);/gm)].map((m) => [m[1], [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1])]));
  const aliasesIn = (f, src) => {
    const own = unions(src);
    for (const m of src.matchAll(/import (?:type )?\{([^}]*)\} from ['"](\.[^'"]+)['"]/g)) {
      const there = unions(read(path.resolve(path.dirname(f), m[2].replace(/\.js$/, ''))) || '');
      for (const part of m[1].split(',')) { const [orig, as] = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/); if (there[orig]) own[(as || orig).trim()] = there[orig]; }
    }
    return own;
  };
  const resolve = (f, name, omit) => {
    const key = `${f}|${name}`; if (!f || seen.has(key)) return; seen.add(key);
    const src = read(f); if (src == null) return;
    const aliases = aliasesIn(f, src);
    const take = (fields) => { for (const [k, type] of fields) if (!omit.has(k) && !(k in out)) out[k] = { ...valuesOf(type, aliases, fw), from: fw.modules && f.includes(`node_modules/${fw.modules}`) ? 'framework' : 'own' }; };
    // a type map (a framework's way to type a polymorphic component) carries its props in its `props` member
    if (/TypeMap$/.test(name)) {
      const decl = src.match(new RegExp(`(?:interface\\s+${name}\\b|type\\s+${name}\\b(?:<(?:[^<>]|<[^<>]*>)*>)?\\s*=)[^]*?\\n\\}`));
      if (decl) {
        for (const m of decl[0].matchAll(/\bprops:\s*([^;]+);/g)) for (const [r, om] of refsOf(m[1])) resolve(f, r, new Set([...omit, ...om]));
        // a map built on another (ExtendButtonBaseTypeMap<{ props: … }>) takes that one's props too
        for (const m of decl[0].replace(/\bprops:\s*[^;]+;/g, '').slice(name.length).matchAll(/\b([A-Z]\w*TypeMap)\b/g)) if (m[1] !== name) resolve(f, m[1], omit);
        return;
      }
    }
    const iface = src.match(new RegExp(`(?:export\\s+)?interface\\s+${name}\\b(?:<[^{]*?>)?([^{]*)\\{`));
    if (iface) { take(fieldsOf(balanced(src, iface.index + iface[0].length - 1))); for (const [r, om] of refsOf(iface[1])) resolve(f, r, new Set([...omit, ...om])); return; }
    const alias = src.match(new RegExp(`(?:export\\s+)?type\\s+${name}\\b(?:<(?:[^<>]|<[^<>]*>)*>)?\\s*=`));
    if (alias) {
      let i = alias.index + alias[0].length, d = 0, rhs = '';
      for (; i < src.length; i++) { const ch = src[i]; if (ch === '{') d++; if (ch === '}') d--; if (ch === ';' && d === 0) break; rhs += ch; }
      for (const m of rhs.matchAll(/\{/g)) if (rhs.slice(0, m.index).split('{').length - rhs.slice(0, m.index).split('}').length === 0) take(fieldsOf(balanced(rhs, m.index)));
      for (const [r, om] of refsOf(rhs.replace(/\{[\s\S]*\}/g, ''))) resolve(f, r, new Set([...omit, ...om]));
      return;
    }
    // not declared here: where an import or a re-export says it is
    for (const m of src.matchAll(/import (?:type )?(?:\w+\s*,\s*)?\{([^}]*)\} from ['"]([^'"]+)['"]/g)) {
      for (const part of m[1].split(',')) {
        const [orig, as] = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/);
        if ((as || orig) !== name) continue;
        const spec = m[2].replace(/\.js$/, '');
        resolve(spec.startsWith('.') ? path.resolve(path.dirname(f), spec) : resolveModule(spec), orig.trim(), omit);
      }
    }
    for (const m of src.matchAll(/export (?:type )?\{([^}]*)\} from ['"]([^'"]+)['"]/g)) if (m[1].split(',').some((x) => x.trim().split(/\s+as\s+/).pop() === name)) resolve(path.resolve(path.dirname(f), m[2].replace(/\.js$/, '')), name, omit);
    for (const m of src.matchAll(/export \* from ['"]([^'"]+)['"]/g)) resolve(path.resolve(path.dirname(f), m[1].replace(/\.js$/, '')), name, omit);
  };
  resolve(file, typeName, new Set());
  return out;
}

/* A prop's type as values: a union of strings, or of aliases of one; else its type. */
function valuesOf(type, aliases = {}, fw = {}) {
  const head = fw.unionWrapper ? String(type).replace(new RegExp(`^${fw.unionWrapper}<\\s*`), '').split(/,\s*\w+Overrides>/)[0] : String(type);
  const union = head.replace(/'[^']*'|\b[A-Z]\w+\b|\bundefined\b|[|\s]/g, '') === '' && !/\[/.test(head);
  const values = !union ? [] : [...head.matchAll(/'([^']+)'/g)].map((m) => m[1]).concat(...[...head.matchAll(/\b([A-Z]\w+)\b/g)].map((m) => aliases[m[1]] || []));
  return values.length ? { values } : { type: /^boolean\b/.test(String(type)) ? 'boolean' : String(type).split(/\s*\|\s*undefined/)[0].trim() };
}

/* A design prop joined to the code prop that does its job, by rule: the same
   words; the same less a trailing "text" (Label text, label); an instance
   swap's less a trailing "swap" (Icon swap, icon); the words its
   framework uses for it (the profile's `sameJob`); or the enum whose values
   hold all of the design's. The first rule that the code's API meets decides:
   `{ arg }` with its one candidate, or `{ arg: null, ambiguous: [candidates] }`
   where it meets two or more (as unknown as none, and listed); `{ arg: null }`
   where no rule meets any. */
export function joinProp(name, p, api, fw = {}) {
  const norm = (s) => tokenWords(s).join('');
  const words = tokenWords(name).join(' ');
  // a text prop joins a prop that takes text, never a flag: Error text is helperText, not error
  const fits = (k) => !(p.type === 'string' && api[k] && api[k].type === 'boolean');
  const has = (k) => k && Object.prototype.hasOwnProperty.call(api, k) && fits(k);
  // each rule's candidates, every one: two that fit are as unknown as none, and the prop is listed (onlyOne)
  const decide = (all) => (!all.length ? null : onlyOne(all) ? { arg: all[0] } : { arg: null, ambiguous: all });
  const rule = (test) => decide(Object.keys(api).filter(test));
  return rule((k) => norm(k) === norm(name) && fits(k))
    // a flag the code names as a question (isOpen for Open, hasIcon for Icon)
    || (p.type === 'boolean' && rule((k) => /^(is|has)[A-Z]/.test(k) && norm(k.replace(/^(is|has)/, '')) === norm(name)))
    || rule((k) => norm(k) === words.replace(/ text$/, '').replace(/ /g, '') && fits(k) && k !== name)
    // a swap named for its mechanism (Icon swap, which figma-standard rule 21 renames Icon): the words before it
    || (p.type === 'instance' && / swap$/.test(words) && rule((k) => norm(k) === words.replace(/ swap$/, '').replace(/ /g, '')))
    || decide(((fw.sameJob || {})[words] || []).filter(has))
    || (p.type === 'enum' && rule((k) => Array.isArray(api[k].values) && p.values.every((v) => api[k].values.map(String).includes(String(v)))))
    || { arg: null };
}

/* The design's props against the code's, as the map joins them. Each prop
   gets the findings a person rules on:
   - `renamed`: the code calls the prop something else (role → appearance)
   - `value-renamed`: a value the map has to translate (success → positive)
   - `missing`: a design value the code does not offer
   - `default`: the code starts from another value
   - `only-in-code`: values the code offers and the design does not draw
   - `not-mapped`: no code prop joined to it, or one the story does not
     declare, so nothing was checked
   The State axis's pointer states are the platform's, not props; any other
   value of it (Loading) is expected as a boolean prop of its own name. One
   that holds no pointer state (Initial, Submitted) and is joined to a code
   prop is compared as the enum it is. */
export function compareProps(contract, map, argTypes, framework = null, fw = {}) {
  const inherited = new Set(fw.inherited || []);
  const out = [];
  const code = argTypes || {};
  const named = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  for (const [k, p] of Object.entries(contract.props)) {
    const m = (map.props || {})[k];
    const row = { prop: k, figma: p.figma, type: p.type, values: p.values || null, default: 'default' in p ? p.default : null, code: null, findings: [] };
    // (a State axis that holds no pointer state, joined to a code prop, is compared as the enum it is: effectiveProps)
    const joinedTo = typeof m === 'string' ? m : m && (m.code || m.arg);
    if (p.role === 'interaction' && ((p.pointer || []).length || !joinedTo)) {
      row.code = { prop: '(pointer states)' };
      for (const v of (p.values || []).filter((v) => v !== p.default && !(p.pointer || []).includes(v))) {
        const c = code[v];
        row.findings.push(c ? { kind: 'ok', detail: `${v} is a prop of its own in code` } : { kind: 'missing', detail: `${v} is a value of the State axis; code has no ${v} prop` });
      }
      out.push(row); continue;
    }
    // the prop in the code's API (`code`), where the story drives another (`arg`, defaultChecked for checked)
    const arg = typeof m === 'string' ? m : m && (m.code || m.arg);
    if (!arg) { row.findings.push(m && m.missing ? { kind: 'not-in-code', detail: "no prop in the code's API does this job" } : m && m.ambiguous ? { kind: 'not-mapped', detail: `more than one code prop could do its job (${m.ambiguous.join(', ')}): name one in the mapping` } : { kind: 'not-mapped', detail: 'no code prop joined to it' }); out.push(row); continue; }
    const c = code[arg];
    row.code = { prop: arg, options: c?.options || null, default: c ? c.default : undefined };
    // what the framework itself calls it: the prop if its component has one, its own values, and so which values are
    // the library's additions; a prop the framework's component does not declare may still be the platform's (fw.inherited)
    if (framework) row.framework = framework[arg] ? { prop: arg, values: framework[arg].values || null } : inherited.has(arg) ? { prop: arg, inherited: true } : { prop: null };
    // a story declares what it shows; one it hides (MUI's startIcon behind a story's own control) it may not
    // declare at all, and absent from the story is not absent from the component
    if (!c) { row.findings.push({ kind: 'not-mapped', detail: `the story does not declare ${arg}, so it could not be checked` }); out.push(row); continue; }
    if (named(arg) !== named(k)) row.findings.push({ kind: 'renamed', detail: `${named(k)} in design, ${arg} in code` });
    // a value the mapping leaves unset is whatever the code draws when nothing is set: its default
    const to = (v) => (m && m.values && String(v) in m.values ? m.values[String(v)] ?? c.default : v);
    if (p.type === 'enum') {
      row.code.values = p.values.map(to);
      row.code.extra = (c.options || []).filter((o) => !row.code.values.map(String).includes(String(o)));
      // an unset value whose default the code does not state is not known, so nothing is said of it
      for (const v of p.values) if (to(v) !== undefined && String(to(v)) !== String(v)) row.findings.push({ kind: 'value-renamed', detail: `${v} in design, ${to(v)} in code` });
      // compared as text: a size the design calls "24" is the code's 24
      const offers = (x) => c.options && c.options.map(String).includes(String(x));
      const missing = p.values.filter((v) => c.options && to(v) !== undefined && !offers(to(v)));
      if (missing.length) row.findings.push({ kind: 'missing', detail: `code does not offer ${missing.join(', ')}` });
      const extra = (c.options || []).filter((o) => !p.values.map(to).map(String).includes(String(o)));
      if (extra.length) row.findings.push({ kind: 'only-in-code', detail: extra.join(', ') });
    }
    // a text prop's default is the words the design shows, sample copy, not a setting the code must match
    if ('default' in p && p.type !== 'string' && c.default !== undefined && String(to(p.default)) !== String(c.default)) row.findings.push({ kind: 'default', detail: `${p.default} in design, ${c.default} in code` });
    out.push(row);
  }
  // a boolean that shows the layer a text prop fills (Value and Value text, figma-standard rule 5's revealer and filler)
  // is one feature in two Figma props; code has one prop for it (value: set, and it shows). Joined to the
  // same code prop, the pair is one row, judged under whichever of the two names the code shares
  for (const b of [...out]) {
    const bp = contract.props[b.prop];
    if (!bp || bp.type !== 'boolean' || !b.code || !b.code.prop) continue;
    const t = out.find((r) => r !== b && r.code && r.code.prop === b.code.prop && contract.props[r.prop]?.type === 'string'
      && (contract.props[r.prop].sets || []).some((id) => (bp.shows || []).some((s) => id === s || id.startsWith(`${s}/`))));
    if (!t) continue;
    t.figma = `${bp.figma || b.prop} + ${t.figma}`;
    t.pair = b.prop;
    if (!b.findings.some((f) => f.kind === 'renamed')) t.findings = t.findings.filter((f) => f.kind !== 'renamed');
    out.splice(out.indexOf(b), 1);
  }
  // the library's own props that no design prop is joined to: its API beyond the design's. What it
  // inherits from its framework is left out (every library on it offers it), and so are the props no
  // design draws, as the framework's profile names them (`notDesign`: handlers, styling escapes, slots).
  const joined = new Set(Object.values(map.props || {}).map((x) => (typeof x === 'string' ? x : x && (x.arg || x.code))).filter(Boolean));
  for (const [k, c] of Object.entries(code)) {
    if (c.from === 'framework' || joined.has(k) || (fw.notDesign && new RegExp(fw.notDesign, 'i').test(k))) continue;
    out.push({ prop: null, figma: null, type: null, values: null, code: { prop: k, options: c.options || null }, findings: [{ kind: 'code-only-prop', detail: `${k} has no design prop joined to it` }],
      ...(framework && { framework: framework[k] ? { prop: k, values: framework[k].values || null } : inherited.has(k) ? { prop: k, inherited: true } : { prop: null } }) });
  }
  return out;
}

/* A map entry drafted by rule, for a component no person has mapped yet:
   its elements are paired by rule (pair.mjs), and a design prop is joined to the
   code prop of its own name, or to the one whose options hold all its
   values; text goes to `children` or `label`. Everything else is held at its
   default and shows as not checked. A draft says so in the report, so a
   reader can tell a measured mapping from a guessed one, and a person who
   corrects it copies it into the map. */
export function draftEntry(contract, argTypes, story) {
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const code = argTypes || {};
  const props = {};
  for (const [k, p] of Object.entries(contract.props)) {
    if (p.role === 'interaction') { props[k] = { pseudo: Object.fromEntries((p.pointer || []).map((v) => [v, pseudoName(v, settingsOfContract(contract))])), skip: p.values.filter((v) => v !== p.default && !(p.pointer || []).includes(v)) }; continue; }
    if (p.type === 'string') { const t = ['children', 'label'].find((x) => x in code); props[k] = t ? { arg: t, fixed: 'Label' } : { fixed: undefined }; continue; }
    const same = Object.keys(code).find((x) => norm(x) === norm(k));
    const holds = p.type === 'enum' && Object.keys(code).find((x) => Array.isArray(code[x].options) && p.values.every((v) => code[x].options.includes(v)));
    const arg = same || holds;
    if (arg && (p.type === 'boolean' || (p.type === 'enum' && Array.isArray(code[arg].options) && p.values.every((v) => code[arg].options.includes(v))))) props[k] = arg;
    else props[k] = { fixed: 'default' in p && p.type !== 'string' ? p.default : undefined };
  }
  // its elements are paired by rule (pair.mjs), as every component's are: a guess here would override it
  return { draft: true, story, props };
}

/* The one of a rule's candidates, else none: two or more are as unknown as none, so the caller lists the prop rather
   than take the first (joinProp, the join by values, valueJoin). */
export const onlyOne = (xs) => (xs.length === 1 ? xs[0] : null);

/* A design enum's values joined to the options a story offers, by their words alone: the same words in any case and
   any punctuation (Tone bold: tone--bold), or a size said in words against its short form (Extra large: xl), the house's
   size scale (audit-defaults optionOrder.Size). `{ values: { design value: option }, unmatched, ambiguous }`: a value no
   option says, one two options say, and every value claiming an option another value claims too are listed in
   `unmatched`, never guessed; the last two in `ambiguous` as well.
   Tested by test-external.mjs. */
const SIZE_WORDS = { '2x small': '2xs', 'extra small': 'xs', small: 'sm', medium: 'md', large: 'lg', 'extra large': 'xl', '2x large': '2xl' };
export function valueJoin(designValues, options) {
  const word = (v) => String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
  const words = (v) => String(v).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).join(' ');
  // (each value's candidates: those of its words, else those of its size said short)
  const candidates = (v) => { const same = options.filter((x) => word(x) === word(v)); return same.length ? same : options.filter((x) => word(x) === SIZE_WORDS[words(v)]); };
  const claimed = designValues.map((v) => [v, candidates(v)]);
  const taken = (o) => claimed.filter(([, c]) => c.length === 1 && String(c[0]) === String(o)).length;
  const values = {}, unmatched = [], ambiguous = [];
  for (const [v, c] of claimed) {
    if (c.length > 1 || (c.length === 1 && taken(c[0]) > 1)) { unmatched.push(v); ambiguous.push(v); }
    else if (!c.length) unmatched.push(v);
    else values[v] = c[0];
  }
  return { values, unmatched, ambiguous };
}

/* A design component's story in a built Storybook's index (its `entries`), found by the words of its name: the name's
   parts (`Panel - Compact`, a folder left out: displayName), alone or two run together, against a title's last segment;
   the parts left over name the story within that title (`Panel - Compact`: compact), and with none left it is the
   title's default story. `{ id, how }`, or `{ refused }` saying why: no title meets the name, more than one candidate
   meets one, one key ends more than one title, no story is named for the parts left over, or the title has no
   default. Never the nearest. Tested by test-external.mjs. */
export function findStory(figmaName, entries) {
  const titles = new Map();
  for (const e of Object.values(entries || {})) if (e.type === 'story') {
    const t = storyKey(e.title.split('/').pop()), byTitle = titles.get(t) || titles.set(t, new Map()).get(t);
    (byTitle.get(e.title) || byTitle.set(e.title, []).get(e.title)).push(e.id);
  }
  const name = displayName(figmaName), parts = name.split(/\s+-\s+/).map(storyKey).filter(Boolean);
  const candidates = [...parts.map((a) => [a, [a]]), ...parts.flatMap((a, i) => parts.filter((_, j) => j !== i).map((b) => [b + a, [a, b]]))];
  const hits = candidates.filter(([key], i) => titles.has(key) && candidates.findIndex(([k]) => k === key) === i);
  if (!hits.length) return { refused: `no story title is named for ${name}` };
  if (hits.length > 1) return { refused: `${name} meets more than one title (${hits.map(([k]) => [...titles.get(k).keys()].join(', ')).join('; ')})` };
  const [key, used] = hits[0], byTitle = titles.get(key);
  if (byTitle.size > 1) return { refused: `${name} meets more than one title (${[...byTitle.keys()].join(', ')})` };
  const [title, ids] = [...byTitle][0], rest = parts.filter((x) => !used.includes(x)).join('');
  const id = rest ? onlyOne(ids.filter((x) => storyKey(x.split('--').pop()) === rest)) : onlyOne(ids.filter((x) => x.endsWith('--default')));
  if (!id) return { refused: rest ? `${title} has no one story named for ${rest}` : `${title} has no default story` };
  return { id, how: rest ? `found by name: ${title}, its story for ${rest}` : `found by name: ${title}, its default story` };
}

/* How each design prop is joined, compared and driven, for every component
   alike: a person's entry in the map wins (a value the code spells
   differently, a prop the rule cannot find); otherwise the rule (joinProp)
   finds the code prop in the component's API, and where the story declares
   it with the design's values, the visual check drives it too. A prop the
   API has no counterpart for is marked missing: a finding, not a gap in
   the mapping. */
export function effectiveProps(contract, overrides, api, story, fw = {}) {
  // each pointer state by the pseudo-class the settings give it (to-code's pseudoClasses); focus is forced elsewhere
  const PS = pseudoClasses(settingsOfContract(contract));
  const out = {};
  for (const [k, p] of Object.entries(contract.props)) {
    // the keyboard focus the design draws, which is forced elsewhere: said beside a person's states too (plainIn)
    const apart = (p.pointer || []).map((v) => PS[v]).filter((c) => c === ':focus-visible');
    // a person's entry wins whole, save an enum's arg, values or skips: those are the exceptions, and every other
    // value is joined by its words (valueJoin), as a prop no person mapped is
    const hand = overrides && overrides[k];
    // (and a pair same-as.mjs wrote, `{ code }` alone, of any kind: its code prop is driven as a join by rule would be)
    const paired = hand && typeof hand === 'object' && p.role !== 'interaction' && Object.keys(hand).join() === 'code';
    if (hand !== undefined && !paired && !(p.type === 'enum' && p.role !== 'interaction' && hand && typeof hand === 'object' && !('fixed' in hand) && !hand.pseudo && !hand.missing)) { out[k] = hand && hand.pseudo && apart.length ? { ...hand, apart } : hand; continue; }
    const at = 'default' in p && p.type !== 'string' ? p.default : undefined;
    // (a State axis that holds no pointer state, Initial and Submitted, is an enum where the code has one for it: joined below)
    if (p.role === 'interaction' && ((p.pointer || []).length || !joinProp(p.figma || k, p, api, fw).arg)) { out[k] = { ...(apart.length && { apart }), pseudo: Object.fromEntries((p.pointer || []).filter((v) => PS[v] && PS[v] !== ':focus-visible').map((v) => [v, PS[v].slice(1)])), skip: p.values.filter((v) => v !== p.default && (v === 'focus' || !(p.pointer || []).includes(v))) }; continue; }
    // (else the one enum the story offers whose options say every design value: by the values, as the name failed)
    // (never where the name met two code props: that is listed, not settled by the values)
    // (a person's code prop, paired by same-as.mjs, is the arg its values are joined against)
    const handArg = hand && (hand.arg || hand.code);
    const byName = handArg ? { arg: handArg } : joinProp(p.figma || k, p, api, fw);
    const byValues = !byName.arg && !byName.ambiguous && p.type === 'enum' ? Object.keys(story || {}).filter((a) => Array.isArray(story[a].options) && !valueJoin(p.values, story[a].options).unmatched.length) : [];
    const arg = byName.arg || onlyOne(byValues);
    // two code props that could do its job: neither taken, and both listed (compareProps says it, joinsOf counts it)
    const ambiguous = byName.ambiguous || (byValues.length > 1 && byValues);
    if (ambiguous) { out[k] = { fixed: at, ambiguous }; continue; }
    if (!arg) { out[k] = { fixed: at, missing: true }; continue; }
    const s = story && story[arg];
    // (a person's arg the story offers no options for, a flag that draws an enum's two values: theirs as written)
    if (p.type === 'enum' && handArg && !(s && Array.isArray(s.options))) { out[k] = hand; continue; }
    if (p.type === 'enum' && s && Array.isArray(s.options)) {
      const j = valueJoin(p.values, s.options), values = { ...j.values, ...((hand && hand.values) || {}) };
      const skip = [...new Set([...((hand && hand.skip) || []), ...j.unmatched.filter((v) => !(v in values))])];
      // (its default said by no option: not driven, held at the story's own, as before)
      if (skip.includes(p.default)) { out[k] = { code: arg, fixed: at, held: `no option says its default, ${p.default}` }; continue; }
      // why each value the join left out was left (the person's skips are theirs, with their own why)
      const unsaid = Object.fromEntries(j.unmatched.filter((v) => !(v in values) && !((hand && hand.skip) || []).includes(v)).map((v) => [v, j.ambiguous.includes(v) ? 'ambiguous' : 'no-option']));
      out[k] = !skip.length && p.values.every((v) => String(values[v]) === String(v)) ? arg : { arg, values, ...(skip.length && { skip }), ...(Object.keys(unsaid).length && { unsaid }) };
      continue;
    }
    // (a flag drives a boolean only where the code's prop is one too: a select of the same name is compared, not driven)
    const flag = s && !Array.isArray(s.options) && (s.type === 'boolean' || (s.type && s.type.name === 'boolean') || s.control === 'boolean' || (s.control && s.control.type === 'boolean') || typeof s.default === 'boolean');
    out[k] = p.type === 'boolean' && (paired ? flag : s) ? arg : { code: arg, fixed: at };
  }
  return out;
}

/* Whether a mapping can be trusted before its findings are: an element whose
   selector matched nothing, or something with no size, or that differs on
   most of the fields it measures never matching in any combination, is more
   likely the wrong element than a component that is wrong everywhere. That
   is how a checkbox's touch area and a switch's wrapper were first measured
   as the box the design draws. A suspect mapping is shown, never counted. */
export function suspectMappings(rows, seen) {
  const out = [];
  for (const [key, s] of Object.entries(seen)) {
    const el = key.replace(/@space$/, ' (its spacing)');
    if (s.missing === s.total) out.push(`${el}: its selector matches nothing in any combination`);
    else if (s.missing) out.push(`${el}: its selector matches nothing in ${s.missing} of ${s.total} combinations`);
    if (s.invisible && s.invisible === s.total - s.missing) out.push(`${el}: it matches an element with no size`);
  }
  const by = {};
  for (const r of rows) ((by[r.element] = by[r.element] || {})[r.field] = by[r.element][r.field] || []).push(r.verdict);
  for (const [el, fields] of Object.entries(by)) {
    const names = Object.keys(fields);
    // most of the fields it measures never match, in any combination: a wrong element still agrees
    // now and then (no border on either side), so "every field" let the checkbox's touch area through
    const never = names.filter((f) => fields[f].every((v) => v === 'differs'));
    if (names.length >= 2 && never.length * 2 > names.length) out.push(`${el}: ${never.length} of the ${names.length} fields it measures never match (${never.join(', ')}): likely the wrong element`);
  }
  return out;
}

/* ---- tokens: the design's variables, text styles and effects against the
   token files the library generates ---- */

/* A token path in words, whatever case or separator it was written in:
   `Color/Background/Neutral/primary-translucent` and
   color.background.neutral.primaryTranslucent are both
   "color background neutral primary translucent". */
export const tokenWords = (path) => [].concat(path).join(' ').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([a-zA-Z])([0-9])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/* Every leaf of a nested object, as [path, value]. */
export function leaves(obj, at = []) {
  const out = [];
  for (const [k, v] of Object.entries(obj || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) out.push(...leaves(v, [...at, k]));
    else out.push([[...at, k], v]);
  }
  return out;
}

/* A shadow as one comparable string, from the design's effect layers or from
   CSS: offsets, blur, spread and colour per layer, in paint order. */
export function shadowKey(layers) {
  const one = (l) => [l.inset ? 'inset' : '', Math.round(l.x), Math.round(l.y), Math.round(l.blur), Math.round(l.spread || 0), (parseColour(l.color) || []).map((x, i) => (i < 3 ? x : Math.round(x * 100) / 100)).join(',')].join(' ').trim();
  return layers.map(one).join(' | ');
}
export function cssShadows(css) {
  const parts = []; let depth = 0, cur = '';
  for (const ch of String(css)) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && depth === 0) { parts.push(cur); cur = ''; } else cur += ch; }
  if (cur.trim()) parts.push(cur);
  return parts.map((p) => {
    const color = (p.match(COLOUR) || [''])[0];
    const nums = p.replace(color, '').match(new RegExp(`${NUMBER}(?=px)|\\b0\\b`, 'g')) || [];
    return { inset: /\binset\b/.test(p), x: +nums[0] || 0, y: +nums[1] || 0, blur: +nums[2] || 0, spread: +nums[3] || 0, color };
  });
}

/* The design's tokens against the code's. `ours`: [{ group, name, words?, value }]
   with value a colour or a number (or a text style's numbers); `theirs`: the
   same shape from the code's files. Matched by their words (a typography
   name's in any order); returns rows for what differs, what the code lacks,
   and what only the code has, with counts per group. One not compared is in no
   count: its side's value is not read (`unread`, why), or several of the code's
   have its words, with other values. Each goes to `gaps`. */
export function compareTokens(ours, theirs, gaps = []) {
  const key = (t) => (t.sorted ? [...t.words].sort() : t.words).join(' ');
  const code = Map.groupBy(theirs, (t) => `${t.group}|${key(t)}`);
  const used = new Set();
  const groups = {};
  const g = (n) => (groups[n] = groups[n] || { checked: 0, same: 0, differs: 0, missing: 0, onlyInCode: 0, rows: [] });
  for (const t of ours) {
    const held = code.get(`${t.group}|${key(t)}`) || [], c = held[0];
    const G = g(t.group);
    const unread = t.unread || held.find((x) => x.unread)?.unread;
    const why = unread || (held.some((x) => JSON.stringify(x.value) !== JSON.stringify(c.value)) && `${held.map((x) => x.name).join(' and ')} have its words in the code, with other values`);
    for (const x of held) used.add(x);
    if (why) { gaps.push({ at: t.name, kind: unread ? 'token-unread' : 'token-tied', why }); continue; }
    G.checked++;
    if (!c) { G.missing++; G.rows.push({ verdict: 'missing', name: t.name, design: t.show ?? t.value }); continue; }
    // (a field the design leaves unmeasured, null, is not compared, and the token is said under `unmeasured`)
    const unsaid = typeof t.value === 'object' && t.value ? Object.keys(t.value).filter((k) => t.value[k] === null) : [];
    if (unsaid.length) (G.unmeasured = G.unmeasured || []).push(t.name);
    const v = typeof t.value === 'object' && t.value ? (Object.keys(t.value).every((k) => t.value[k] === null || judge(t.value[k], c.value[k]) === 'same') ? 'same' : 'differs') : judge(typeof t.value === 'string' && parseColour(t.value) ? { color: t.value } : t.value, c.value);
    if (v === 'same') G.same++; else { G.differs++; G.rows.push({ verdict: v, name: t.name, code: c.name, design: t.show ?? t.value, got: c.show ?? c.value }); }
  }
  for (const c of theirs) if (!used.has(c)) { const G = g(c.group); G.onlyInCode++; G.rows.push({ verdict: 'only-in-code', code: c.name, got: c.show ?? c.value }); }
  return groups;
}

/* The tokens of a collection the contracts record as bound to a layer's opacity, in the collection the layer records
   beside the name, or the one collection that holds it. */
function opacityTokens(contracts, snapshot, collection) {
  const bound = new Set(), holders = (n) => Object.entries(snapshot.collections).filter(([, c]) => Object.values(c.values).some((v) => Object.hasOwn(v, n))).map(([c]) => c);
  const note = (n, cols) => { if (typeof n !== 'string') return; const at = [].concat((cols || {})[n] ?? holders(n)); if (at.length === 1 && at[0] === collection) bound.add(n); };
  for (const { anatomy = {}, variants = [] } of contracts) {
    for (const scope of [anatomy, ...variants.map((v) => v.add || {})]) for (const e of Object.values(scope)) note(e.opacity, e.collections);
    for (const { set = {} } of variants) for (const [k, v] of Object.entries(set)) if (k.endsWith('.opacity')) { const id = k.slice(0, -'.opacity'.length); note(v, { ...(anatomy[id] || {}).collections, ...set[`${id}.collections`] }); }
  }
  return bound;
}

/* The two sides of the token comparison, read: our snapshot's variables,
   text styles and effects; the library's generated token modules, imported
   (Node strips their types). Which files, and which of our names stand for
   which of their groups, is the map's (`tokens`), as everything joining the
   two sides is. `contracts`: the library's, which record what a layer's opacity
   is bound to. → { ours, theirs, unstated }: what neither side's files settle. */
export async function tokenSides(snapshot, repo, spec, contracts = []) {
  const { modeOf, opacityDivisor, readToken, valueAt, everyValue } = req('../snapshot/tokens.cjs'), { namesOf } = req('../snapshot/owns.cjs');
  const unstated = { gaps: [], assisted: { 'opacity-by-name': [], 'size-at-default-mode': [], 'mode-not-stated': [] } };
  const vouch = (name, { unsaid }) => { if (unsaid) unstated.assisted['mode-not-stated'].push(name); };
  const mod = async (f) => import(path.join(repo, f));
  const ours = [], theirs = [];
  // colours, per mode: the Semantic collection against the light and dark trees
  if (spec.colours) {
    const col = snapshot.collections[spec.colours.collection];
    const m = await mod(spec.colours.file);
    const tree = m[spec.colours.export];
    // Figma reads a number bound to an opacity as a percent whatever its size (50 draws 0.5, 1 draws 0.01: run live,
    // 2026-12-23, figma-fact:opacity-variable-counts-to-100); code writes a fraction. One neither scoped to OPACITY nor
    // bound to one is known by its name, and marked: what it counts to is told by the values (tokens.cjs opacityDivisor)
    const bound = opacityTokens(contracts, snapshot, spec.colours.collection), known = (name) => ((col.scopes || {})[name] || []).includes('OPACITY') || bound.has(name);
    const byName = [...new Set(Object.values(col.values).flatMap(Object.keys))].filter((n) => /opacity/i.test(n) && !known(n)), by = opacityDivisor(snapshot, byName);
    const asCode = (name, v) => {
      if (typeof v !== 'number') return v;
      if (!known(name) && !byName.includes(name)) return v;
      if (byName.includes(name) && !unstated.assisted['opacity-by-name'].includes(name)) unstated.assisted['opacity-by-name'].push(name);
      return +(v / (known(name) ? 100 : by(name))).toFixed(4);
    };
    for (const mode of col.modes) {
      for (const name of Object.keys(col.values[mode] || {})) { const got = valueAt(snapshot, spec.colours.collection, mode, name), { value, unread } = got; vouch(`${name} (${mode})`, got); ours.push({ group: 'colour', name: `${name} (${mode})`, words: [mode.toLowerCase(), ...tokenWords(name)], value: asCode(name, value), unread }); }
      const at = modeOf({ modes: Object.keys(tree) }, mode);
      for (const [p, v] of leaves((at !== undefined && tree[at]) || {})) theirs.push({ group: 'colour', name: `${at}.${p.join('.')}`, words: [mode.toLowerCase(), ...tokenWords(p)], value: v });
    }
  }
  // sizes: each of our primitive groups against the module the map pairs it with
  for (const [prefix, { file, export: ex, as }] of Object.entries(spec.sizes || {})) {
    // (the map names the prefix and no collection: every one that holds it is read, each at its default mode in Figma; a
    // name two hold with other values is unread)
    const names = new Set(Object.values(snapshot.collections).flatMap(namesOf).filter((n) => n.startsWith(prefix + '/')));
    if (!names.size) unstated.gaps.push({ at: prefix, kind: 'no-group', why: `no collection holds a token under ${prefix}/, which the map pairs with ${ex}` });
    for (const n of names) {
      const got = readToken(snapshot, n, ''), { value, unread } = got; vouch(n, got); ours.push({ group: 'size', name: n, words: [as, ...tokenWords(n.slice(prefix.length + 1))], value, unread });
      // (the code's module holds one value; a size with another in a further mode, of its own collection or one it points into,
      // or one not known there, is compared at its default one, said)
      if (!unread && Object.keys(snapshot.collections).some((c) => { const every = everyValue(snapshot, c, n); return every.unread || every.values.length > 1; })) unstated.assisted['size-at-default-mode'].push(n);
    }
    for (const [p, v] of leaves((await mod(file))[ex])) theirs.push({ group: 'size', name: `${ex}.${p.join('.')}`, words: [as, ...tokenWords(p)], value: v });
  }
  // text styles: the words in any order, the library's own prefix and filler words left out
  if (spec.textStyles) {
    const t = spec.textStyles, drop = new Set(tokenWords(t.drop || []));
    for (const s of snapshot.textStyles || []) {
      if (t.prefix && !s.name.startsWith(t.prefix)) continue;
      ours.push({ group: 'type', name: s.name, sorted: true, words: tokenWords(s.name.slice((t.prefix || '').length)).filter((w) => !drop.has(w)),
        value: { fontSize: s.size, fontWeight: figmaWeight(String(s.weight)) ?? (typeof s.weight === 'number' ? s.weight : null), lineHeight: s.lineHeight == null ? null : +(+s.lineHeight).toFixed(3), letterSpacing: s.letterSpacing == null ? null : +(+s.letterSpacing).toFixed(3) } });
    }
    // the code's tracking as a share of the size, as the design's is; none written, or `normal`, is 0; null where it is in another unit
    const sizeOf = (v) => (typeof v.fontSize === 'number' ? v.fontSize : pxOf(v.fontSize));
    const tracking = (v) => { const [, n, unit] = /^(-?[\d.]+)(em|px|)$/.exec(String(v.letterSpacing ?? 0).replace('normal', '0')) || []; return unit === 'em' || +n === 0 ? +n : unit === 'px' && sizeOf(v) ? n / sizeOf(v) : null; };
    for (const [k, v] of Object.entries((await mod(t.file))[t.export] || {})) {
      const spaced = tracking(v), why = Number.isNaN(+v.lineHeight) ? `${k}'s line height in the code is no ratio: ${v.lineHeight}` : sizeOf(v) === null ? `${k}'s size in the code is not in px: ${v.fontSize}` : spaced === null && `${k}'s letter spacing in the code is neither em nor px: ${v.letterSpacing}`;
      theirs.push({ group: 'type', name: k, sorted: true, words: tokenWords(k), ...(why && { unread: why }), value: { fontSize: sizeOf(v), fontWeight: v.fontWeight, lineHeight: +(+v.lineHeight).toFixed(3), letterSpacing: +(+spaced).toFixed(3) } });
    }
  }
  // effects: matched by what they draw, since the two sides name them differently
  if (spec.effects) {
    // (a layer whose colour is no value, or a blur, has no key: said, never matched by what is left of it)
    const unread = (at, why) => unstated.gaps.push({ at, kind: 'effect-unread', why });
    for (const e of snapshot.effects || []) {
      const layers = e.layers.filter((l) => /SHADOW/.test(l.type)), other = e.layers.filter((l) => !/SHADOW/.test(l.type));
      const why = (other.length || !layers.length) && `it draws ${other.map((l) => l.type).join(' and ') || 'no layer'}, and only shadows are compared`;
      if (!layers.length) { unread(e.name, why); continue; }
      if (layers.some((l) => !parseColour(l.color))) { unread(e.name, 'a shadow layer whose colour is not stated as one'); continue; }
      const k = shadowKey(shadowOrder(layers).map((l) => ({ ...l, inset: l.type === 'INNER_SHADOW' }))); ours.push({ group: 'effect', name: e.name, words: [k], value: k, ...(why && { unread: why }) }); // (matched by its shadows, so the code's is not said to be only there)
    }
    for (const [p, v] of leaves((await mod(spec.effects.file))[spec.effects.export])) {
      const layers = typeof v === 'string' ? cssShadows(v) : [];
      if (!layers.length || layers.some((l) => !parseColour(l.color))) { unread(p.join('.'), `the code's ${JSON.stringify(v)} is no shadow whose colour is written in it`); continue; }
      const k = shadowKey(layers); theirs.push({ group: 'effect', name: p.join('.'), words: [k], value: k, show: v });
    }
  }
  return { ours, theirs, unstated };
}

/* ---- the run ---- */

/* Which kind of token a measured field is named from, in the order tried. */
const TYPE_FIELDS = ['font-size', 'font-weight', 'line-height', 'letter-spacing'];
// a field with no kind of token (line height, letter spacing, weight: text styles hold those) is looked up in none
const FIELD_KIND = { background: ['background'], color: ['text', 'icon'], 'border-color': ['stroke'], radius: ['radius'], 'border-width': ['width'], 'font-size': ['fontSize'], 'line-height': [], 'letter-spacing': [], 'font-weight': [] };

/* The code's side of a props comparison, which the code audit and the
   contract from code (tools/component-contract/from-code.mjs) both compare through
   compareProps, so a prop is judged one way whichever asks: the component's
   API from its own types (readApi), what its story declares beside them, its
   framework's own definition of the component the project names
   (`frameworkComponents`, read where the framework's profile says, `types`),
   and the map with its joins made by rule where a person made none
   (effectiveProps). */
export function propsSide(repo, lib, contract, map, argTypes) {
  const fw = lib.codeProfile || {};
  const fwName = (lib.frameworkComponents || {})[contract.component];
  const codeDir = path.join(repo, lib.code.components);
  // the component's folder, found as the docs site finds it (codeComponents, componentNamed): its path as written, else its
  // name. A folder at the top with no file of its name stands after those, and so does one the map names by its path, which
  // may hold an index alone; the name less what leads it (`1 Chip`) is tried after the whole one
  const isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
  const shown = displayName(contract.component), components = codeComponents(codeDir) || [];
  const top = isDir(codeDir) ? fs.readdirSync(codeDir).filter((e) => !e.startsWith('.') && isDir(path.join(codeDir, e))).map((e) => ({ name: e, path: e })).sort((a, b) => compareNames(a.name, b.name)) : [];
  const mapped = (n) => (n === map.code && n.includes('/') && isDir(path.join(codeDir, n)) ? { name: path.basename(n), path: n } : null);
  const at = [map.code, shown, shown.replace(/^[^\p{L}]+/u, ''), fwName].filter(Boolean).map((n) => components.find((c) => c.path === n) || mapped(n) || componentNamed(components, n) || componentNamed(top, n)).find(Boolean), own = at && at.path;
  const readTs = (f) => { for (const x of [f, `${f}.ts`, `${f}.tsx`, `${f}.d.ts`, path.join(f, 'index.d.ts')]) { try { if (fs.statSync(x).isFile()) return fs.readFileSync(x, 'utf8'); } catch { /* next */ } } return null; };
  const moduleAt = (spec) => (fw.modules && spec.startsWith(fw.modules) ? path.join(repo, 'node_modules', spec, spec.split('/').pop()) : null);
  // the props type named for the component, or one that ends so from one of its words on (ArcDataGridProps), by nameKey too:
  // `text-input` exports TextInputProps. With none, the folder's name as a type can be written: `C++` is C, `1Chip` Chip
  const typesFile = own && (fs.existsSync(path.join(codeDir, own, `${at.name}.types.ts`)) ? path.join(codeDir, own, `${at.name}.types`) : path.join(codeDir, own, at.name));
  const typed = own && at.name.replace(/^[^\p{L}_$]+/u, '');
  const namedFor = (type) => [...type.matchAll(/^|(?=[\p{Lu}\p{N}])/gu)].some((m) => nameKey(type.slice(m.index)) === nameKey(typed));
  const propsType = own && ([...(readTs(typesFile) || '').matchAll(/export\s+(?:type|interface)\s+([\p{L}\p{M}\p{N}_$]+)Props(?![\p{L}\p{M}\p{N}_$])/gu)].map((x) => x[1]).filter(namedFor).sort((a, b) => a.length - b.length)[0] || typed.replace(/[^\p{L}\p{M}\p{N}_$]+/gu, '')) + 'Props';
  const api = own ? readApi(typesFile, propsType, readTs, moduleAt, fw) : {};
  const code = { ...Object.fromEntries(Object.entries(api).map(([k, v]) => [k, { options: v.values && v.values.length ? v.values : null, from: v.from }])),
    ...Object.fromEntries(Object.entries(argTypes).map(([k, v]) => [k, { from: api[k] ? api[k].from : 'story', options: v.options || (api[k] && api[k].values && api[k].values.length ? api[k].values : null), default: v.default }])) };
  const dts = fwName && fw.types && path.join(repo, fw.types.replace(/\{Name\}/g, fwName));
  return { own, api, code, framework: dts && fs.existsSync(dts) ? frameworkProps(fs.readFileSync(dts, 'utf8'), fw) : null, fw,
    // joined against everything the component takes: its types, and what its story declares beside them
    // an overlay (tooltip, dialog, drawer, menu) is drawn only open: where the story takes an `open` the design
    // has no prop for, it is set, so the run measures the overlay and not the button that opens it. Only where
    // the story declares it: one it does not declare never reaches it (the host refuses it, rather than measure
    // the overlay shut and call it open)
    map: { ...map, props: effectiveProps(contract, map.props, { ...Object.fromEntries(Object.keys(argTypes).map((k) => [k, {}])), ...api }, argTypes, fw),
      ...(('open' in argTypes) && !('open' in contract.props) && { fixed: { open: true, ...(map.fixed || {}) } }) } };
}

/* A component's story on screen, as every parity run opens one: through the
   Storybook host (hosts.mjs: settled, and refused where an arg did not reach
   the story), driven into the state its mapping opens it in (`page`, read as
   `open`: a pointer over or pressed on what opens an overlay), and measured
   once its transitions have run. `page` is the host openLibrary opened. */
export async function showStory(page, tab, story, args, map, tier) {
  const { drive, settled } = await import('./hosts.mjs');
  await page.open(tab, { storyId: story, args, tier });
  if (map && map.open) await drive(tab, map.open);
  await settled(tab, `${story}${map && map.open ? ', opened' : ''}`);
}

/* A combination the audit could not show (`e`, its error; `anatomy`, the design's there; `elements`, the mapping's), held
   where it belongs: a read stopped on a wait that ran out (ReadStopped) in `stopped`, its message, which makes it the
   component's error and never an element missing; one the story refused in `refused`, by its first line; any other, where
   the story cannot draw it, every element the design draws there missing, in `seen`. Tested by test-external.mjs. */
export function shownFailed(e, anatomy, elements, { refused, stopped, seen }) {
  if (e instanceof ReadStopped) { stopped.push(e.message); return 'stopped'; }
  if (e.refused) { const why = e.message.split('\n')[0]; refused[why] = (refused[why] || 0) + 1; return 'refused'; }
  for (const id of Object.keys(elements)) { if (!elementIn(anatomy, elementOfKey(id))) continue; const st = (seen[id] = seen[id] || { total: 0, missing: 0, invisible: 0 }); st.total++; st.missing++; }
  return 'missing';
}

/* A measured shadow as the key an effect style's layers are compared by. */
const shadowAsKey = (k, v) => (k === 'shadow' ? (v ? shadowKey(cssShadows(v)) : 'none') : v);

/* Why an element is compared with nothing, by the kind pairElements tells (`unpaired`), its candidates by their paths. */
export function unpairedSaid(x) {
  const at = x && x.candidates.length ? `: ${x.candidates.map((n) => n.path).join(', ')}` : '';
  if (x && x.kind === 'tied') return `${x.candidates.length} elements of the story could be it, and nothing in the markup says which${at}`;
  if (x && x.kind === 'shared') return `the one element of the story drawn as it is drawn as another part beside it too, and nothing in the markup says whose it is${at}`;
  return 'nothing in the markup names it, and no element in the story shows all it defines';
}

/* Which element each contract element lands on: paired by rule (pair.mjs) at
   the component's defaults, rendered in its story; an element the map names
   keeps the map's (a ruling: another element, other fields, or `skip` with
   why it is not compared). Both the code audit and the contract from code
   (tools/component-contract/from-code.mjs) place elements here. */
export async function pairedElements(tab, show, contract, map, value, textStyle, ignoreRulings = false, effectOf = () => null, audited = new Set(), instance = null, why = (field, what) => `${what} is not read`) {
  const rootRe = instance ? new RegExp(rootPattern(instance)) : null;
  const { call } = await import('../shared/cdp.mjs');
  const { expand } = req('../component-contract/derive.cjs');
  const { variantDefaults } = req('../component-contract/derive.cjs');
  // a text prop's words are the story's own, or the map's fixed sample: never the design's sample copy
  const defaults = { ...variantDefaults(contract), ...Object.fromEntries(Object.entries(map.props || {}).filter(([, x]) => x && typeof x === 'object' && 'fixed' in x).map(([k, x]) => [k, x.fixed])) };
  const { args } = argsFor(defaults, map);
  await show(map.story, args, map);
  // the whole page: an open overlay is drawn in a portal beside the story's root, not in it
  const nodes = await call(tab, collect, 'body');
  const at = inModes(expand(contract, defaults));
  const inInstance = (id) => insideAudited(id, at, audited);
  const own = Object.fromEntries(Object.entries(at).filter(([id]) => !inInstance(id)));
  // the toolkit's own markup names each part as its generator does (data-part): the chain of names down to it
  const hooksOf = (drawn) => { const chains = chainsOf(contract, drawn, () => null); return (id) => chains[id] || null; };
  const { pairs: found, unpaired } = nodes ? pairElements(own, nodes, (id, f) => expected(at[id], f, value, textStyle, effectOf), judge, shadowAsKey, { value, hookOf: hooksOf(at) }) : { pairs: {}, unpaired: {} };
  // an element the defaults do not draw (a value text, an error message) is paired where one prop moved from
  // its default draws it: each prop the map varies, each value, once, for what is still unpaired
  const varied = Object.entries(map.props || {}).filter(([k, x]) => contract.props[k] && contract.props[k].role !== 'interaction' && !(x && typeof x === 'object' && ('fixed' in x || x.pseudo)));
  // (never a value the map skips: the story cannot draw it)
  const tries = varied.flatMap(([k]) => { const p = contract.props[k]; return (p.type === 'enum' ? p.values : p.type === 'boolean' ? [true, false] : []).filter((v) => v !== defaults[k] && !((map.props[k] || {}).skip || []).includes(v)).map((v) => ({ ...defaults, [k]: v })); });
  // then where each variant that adds an element draws it, its props together (a logo, drawn only from size 32);
  // a value of a prop the map holds fixed is no arg, so it is looked for where the story already draws it
  // beside the default (the initials avatar next to the photo one)
  for (const v of contract.variants || []) if (v.add && v.when) tries.push({ ...defaults, ...v.when });
  const drawn = {};
  // which instance of the component a node is in: its nearest self-or-ancestor with the framework's root class
  // the default's outermost element carries; a value of a fixed prop counts as drawn only in another instance
  const top = Object.entries(found).sort(([a], [b]) => a.split('/').length - b.split('/').length)[0];
  const rootCls = top && rootRe ? top[1].node.classes.filter((c) => rootRe.test(c)) : [];
  const instanceOf = (node, all) => { const by = new Map(all.map((n) => [n.index, n])); const hit = [node, ...node.ancestors.map((i) => by.get(i))].find((n) => n && n.classes.some((c) => rootCls.includes(c))); return hit ? hit.path : null; };
  const home = top ? instanceOf(top[1].node, nodes) : null;
  {
    for (const when of tries) {
      const at2 = inModes(expand(contract, when));
      // still unpaired: not found, not the same element under the name a swap gives it (circleAlert, circleX…)
      const known = (id) => id in found || `${id}@space` in found || Object.keys(found).some((k) => elementIn({ [id]: true }, elementOfKey(k)) === id);
      // a part inside an instance is that component's, as everywhere else in the run
      const open = Object.keys(at2).filter((id) => !known(id) && !insideAudited(id, at2, audited) && !(id in at && JSON.stringify(at[id]) === JSON.stringify(at2[id])));
      const fixedMoved = Object.entries(map.props || {}).filter(([k, f]) => f && typeof f === 'object' && 'fixed' in f && when[k] !== f.fixed).map(([k]) => k);
      if (!open.length) continue;
      const { args: a2 } = argsFor(when, map);
      await show(map.story, a2, map);
      const nodes2 = await call(tab, collect, 'body');
      if (!nodes2) continue;
      const sub = Object.fromEntries(Object.entries(at2).filter(([id]) => open.includes(id) || id.split('/').length === 1 || open.some((o) => o.startsWith(`${id}/`))));
      const { pairs: more, unpaired: still } = pairElements(sub, nodes2, (id, f) => expected(at2[id], f, value, textStyle, effectOf), judge, shadowAsKey, { value, hookOf: hooksOf(at2) });
      // (what the last render that draws it says of one still unpaired)
      for (const [id, x] of Object.entries(still)) if (open.includes(id) && !(id in at)) unpaired[id] = x;
      for (const [id, x] of Object.entries(more)) if (open.includes(elementOfKey(id)) && !(id in found)) {
        if (fixedMoved.length) { const i = instanceOf(x.node, nodes2); if (!i || i === home) continue; }
        found[id] = x; x.nodes = nodes2;
        for (const k of fixedMoved) (drawn[k] = drawn[k] || new Set()).add(when[k]);
      }
    }
  }
  // outermost first: the first element is where a pointer state is forced
  const auto = Object.fromEntries(Object.entries(found).sort(([a], [b]) => a.split('/').length - b.split('/').length).map(([k, x]) => [k, { selector: selectorFor(x.node, x.nodes || nodes, 'body'), fields: x.fields }]));
  const paired = Object.fromEntries(Object.entries(found).map(([k, x]) => [k, x.by || 'values']));
  const rulings = ignoreRulings ? {} : map.elements || {};
  // what a ruling leaves out of the comparison, said: the fields the rule would have compared and the
  // ruling does not, with the ruling's reason; a skipped element, all of them
  const { fieldsFor } = await import('./pair.mjs');
  const notCompared = [];
  for (const [k, r] of Object.entries(rulings)) {
    const ruled = new Set(r.skip ? [] : r.fields || []);
    // what the element itself defines, whether or not the rule found it
    const dropped = fieldsFor(at[elementOfKey(k)], value).filter((f) => !ruled.has(f) && !(f === 'color' && ruled.has('background')));
    if (dropped.length || r.skip) notCompared.push({ element: elementOfKey(k), fields: dropped, why: r.skip || r.why || 'a ruling in the parity map' });
  }
  // and what nothing compares because nothing in the story is known to be it
  for (const id of Object.keys(at)) {
    if (rulings[id] || inInstance(id)) continue;
    const covered = new Set([...(auto[id] ? auto[id].fields : []), ...(auto[`${id}@space`] ? auto[`${id}@space`].fields : [])]);
    // a box measured as a shape (its colour read from its fill) covers its colour
    if (covered.has('background')) covered.add('color');
    const left = fieldsFor(at[id], value).filter((f) => !covered.has(f));
    const unread = unreadFields(at[id], left, value, textStyle, effectOf, why), shown = left.filter((f) => !unread.some((u) => u.field === f));
    for (const u of unread) notCompared.push({ element: id, fields: [u.field], why: u.why });
    if (shown.length) notCompared.push({ element: id, fields: shown, why: unpairedSaid(unpaired[id]) });
  }
  // a ruling on an element is on the whole of it: its spacing half placed apart (root@space) goes with it
  for (const k of Object.keys(rulings)) { paired[k] = rulings[k].skip ? 'skipped' : 'map'; if (!k.includes('@')) { delete auto[`${k}@space`]; delete paired[`${k}@space`]; } }
  return { elements: Object.fromEntries(Object.entries({ ...auto, ...rulings }).filter(([, e]) => !e.skip)), paired, notCompared, drawn: Object.fromEntries(Object.entries(drawn).map(([k, x]) => [k, [...x]])) };
}

/* The files a component's kept result depends on, the engine's own: all this one runs through, the parts of from-code.mjs a
   drift's token is picked in included. */
export const engineFiles = () => importClosure([fileURLToPath(import.meta.url)]);

/* A built Storybook's stories: each id, and the one story a component's name
   finds, keyed without case or punctuation ("App header" is the story
   AppHeader, "Table - Toolbar" TableToolbar), its playground where it has one. */
export function storyIndex(out) {
  const stories = new Map(), storyIds = new Set();
  for (const e of Object.values(JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')).entries || {})) {
    if (e.type !== 'story') continue;
    storyIds.add(e.id);
    const t = storyKey(e.title.split('/').pop());
    if (!stories.has(t) || /playground/.test(e.id)) stories.set(t, stories.get(t) && !/playground/.test(e.id) ? stories.get(t) : e.id);
  }
  return { stories, storyIds };
}

/* A property's value as the cascade chose it, from Chrome's matched styles
   (specificity, @media, unlayered over layered, !important and inline as
   Chrome orders them), in px; null where it is not a px length. Not handled:
   !important across @layers, where the cascade reverses layer order. */
export async function authoredWidth(tab, selector, property, { raw = false, cache = null } = {}) {
  const levels = await matchedLevels(tab, selector, cache);
  if (!levels) return null;
  // (a value taken as `inherit` is the parent's as written: a box-less host passes its holder's place and size to its
  // control so, to-code's through (browser-fact:display-contents-passes-inheritance); read as the word, a pinned close
  // button's `inset: inherit` was both edges, stretched. throughInherit)
  const v = throughInherit(levels, property, undefined, { rtl: rtlOf(levels) }).value;
  return raw ? v : pxOf(v);
}

/* What `inherit` takes: the parent's value (CSS Cascade 4 §7.3.1, https://www.w3.org/TR/css-cascade-4/#inherit), for an
   inherited property (`INHERITED_CSS`, each property's definition table: Inherited yes) its parent's own where the parent
   writes none, as a property inherits (§7.2), for any other the initial value, none written. A custom property inherits
   (CSS Variables 1 §2). `unset` is `inherit` for an inherited property (§7.3.3), and `revert` (and `revert-layer`,
   taken as revert) is too where no user agent or user rule writes it (§7.3.4), as is assumed here. */
const HANDS_ON = cssWide([], ['initial']);
const takesParent = (v, property) => (INHERITED_CSS.test(property) ? HANDS_ON(v) : /^\s*inherit\s*$/i.test(v));
export const INHERITED_CSS = /^(--[\w-]+|color|color-scheme|color-interpolation(-filters)?|font(-[\w-]+)?|line-height|line-break|letter-spacing|word-spacing|word-wrap|text-(align|align-all|align-last|indent|transform|shadow|rendering|wrap|wrap-mode|wrap-style|orientation|justify|combine-upright|underline-position|underline-offset|decoration-skip-ink|emphasis(-[\w-]+)?|size-adjust|spacing-trim|autospace|anchor)|white-space(-collapse)?|hanging-punctuation|direction|visibility|cursor|pointer-events|writing-mode|hyphens|hyphenate-[\w-]+|overflow-wrap|word-break|tab-size|caret-color|caret-shape|accent-color|forced-color-adjust|print-color-adjust|image-rendering|image-orientation|list-style(-[\w-]+)?|quotes|border-collapse|border-spacing|caption-side|empty-cells|orphans|widows|ruby-(position|align)|math-(depth|style|shift)|fill(-[\w-]+)?|stroke(-[\w-]+)?|marker(-start|-mid|-end)?|paint-order|clip-rule|shape-rendering|dominant-baseline|-webkit-text-[\w-]+)$/;
/* A side's physical longhand (top, margin-right) for its logical one by direction, horizontal writing assumed
   (inset-inline-end is right left to right; CSS Logical Properties 1 §4, https://www.w3.org/TR/css-logical-1/#box). */
export function physicalSide(name, rtl = false) {
  const m = /^(inset|margin|padding|border)-(?:inline|block)-(?:start|end)(-width)?$/.exec(name);
  if (!m) return name;
  // (the physical side whose logical name by this direction is `name`: values.mjs shorthandOf, the one map of the two)
  const sides = ['top', 'right', 'bottom', 'left'].map((x) => (m[1] === 'inset' ? x : m[1] === 'border' ? `border-${x}-width` : `${m[1]}-${x}`));
  return sides.find((x) => (shorthandOf(x, { logical: true, rtl }) || {}).longhand === name) || name;
}
/* A property's value at an element as written (`levels` its own styles and then each ancestor's, `read(level, name)` one
   level's value as written), an `inherit` followed up the levels: the parent's, by any name that writes it (a side
   through its whole group, physical and logical, values.mjs sideWinner: a control's `inset: inherit` takes the
   inset-inline-end its holder writes), an inherited property past a parent that writes none; `unwritten` (a custom
   property's, which inherits) a level that writes nothing passes too. { value, at: the level that wrote it, -1 none }.
   Limit: the parent's value is returned as written, an em or a var() in it unresolved, which the browser resolves at
   the parent. Tested by test-from-code.mjs. */
export function throughInherit(levels, property, read = (l, n) => winning(l || [], n, { raw: true }), { rtl = false, unwritten = false } = {}) {
  const passes = INHERITED_CSS.test(property);
  // (a size by its other name: width is inline-size in horizontal writing, height block-size, as their min and max)
  const sized = /^((?:min-|max-)?)(width|height|inline-size|block-size)$/.exec(property), other = sized && `${sized[1]}${{ width: 'inline-size', height: 'block-size', 'inline-size': 'width', 'block-size': 'height' }[sized[2]]}`;
  // (an ancestor's sides by its own direction: a parent's inset-inline-end is its right where it runs left to right,
  // whatever the element's; `read(level, name, i)` is told the level's index so)
  // (a logical name, too, by the level's own direction: a parent's inset-inline-end is its right where it runs left to right)
  const at = (l, i) => { if (i === 0) return read(l, property, i); const dir = () => rtlAt(levels, i, rtl), side = () => physicalSide(property, dir()); return read(l, property, i) ?? (other ? read(l, other, i) : shorthandOf(side()) ? sideWinner(l || [], side(), dir(), (n) => firstSet(levels.slice(i), n)) : null); };
  for (let i = 0; i < (levels || []).length; i++) {
    const v = at(levels[i], i);
    if (v == null ? !(i === 0 ? unwritten : passes) : !takesParent(v, property)) return v == null ? { value: null, at: -1 } : { value: v, at: i };
  }
  return { value: null, at: -1 };
}
// the direction an element's levels write, as it inherits; rtlAt, the level `i`'s own (`rtl` the element's, level 0)
// Limit: an ancestor's direction is read from its matched styles only, no attributes being at hand in `levels`: a `dir`
// attribute counts only as far as a rule Chrome lists for it says so (the user agent's `[dir=rtl]`), and `dir=auto`,
// which the browser settles by the text, is not seen
// (each level's direction found once per levels, from the root down, as throughInherit would find it at that level: a
// level that writes none, or an inherit, takes its parent's; asked again per level per property, the walk was quadratic
// and doubled a browser read, 2026-12-21)
const DIRS = new WeakMap();
const dirsOf = (levels) => {
  let d = DIRS.get(levels);
  if (d) return d;
  d = [];
  for (let i = levels.length - 1, below = false; i >= 0; i--) { const v = winning(levels[i] || [], 'direction', { raw: true }); if (v != null && !takesParent(v, 'direction')) below = /^\s*rtl\s*$/i.test(v); d[i] = below; }
  DIRS.set(levels, d);
  return d;
};
const rtlOf = (levels) => !!(levels && levels.length && dirsOf(levels)[0]);
const rtlAt = (levels, i, rtl) => (i === 0 ? rtl : dirsOf(levels)[i]);

/* The rule a property's winning declaration on the element came from, { selector, at } (null: inline, or none): `at`, the
   line and column its selector starts at in its sheet's text, both from 0 (null where Chrome gives none), which tells
   whose sheet it stands in where one sheet holds every component's (from-code's sheetOwner); `ua` where the rule is the
   browser's own. */
export async function authoredRule(tab, selector, property, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  if (!levels) return null;
  let normal = null, important = null;
  for (const st of levels[0] || []) for (const p of st.cssProperties || []) {
    if (p.name !== property || p.disabled || p.parsedOk === false || p.value == null) continue;
    if (p.important || /!important/.test(p.value)) important = st; else normal = st;
  }
  const st = important || normal;
  // (a value a placed component's hook gave: the rule that set the hook, hooksThrough's `hookFrom`)
  const hooked = st && (st.cssProperties || []).filter((p) => p.name === property && p.hookFrom).pop();
  return hooked ? { selector: hooked.hookFrom, at: hooked.hookAt || null } : ruleOf(st);
}
const ruleOf = (st) => (st && st.selector ? { selector: st.selector, at: st.at || null, ...(st.ua && { ua: true }) } : null);
/* That rule's selector alone: which condition the code wrote it under (to-code's empty-only size, `:not(:has(*))`). */
export const authoredSelector = async (tab, selector, property, cache = null) => ((await authoredRule(tab, selector, property, cache)) || {}).selector || null;

/* Every one of `selectors` fetched into `cache` at once, before the reads that use them: Chrome answers one at a time,
   but its serialising (the inherited :root rule, a design system's every token, ~1 MB) overlaps node's parse and the
   socket, 15.1 → 5.2 ms a call (probe, Chrome 158, 2026-12-06). Each answer is this page's, fetched live: a selector no
   read asks costs one call, never a wrong answer. Never through a read cache (cache.through): it keys answers by the
   order they were asked. A fetch that fails is dropped here and leaves nothing cached: the read that needs it
   fetches again and raises its own error. No cap on asks in flight: about 18 a render (board-card, 15,808 over 894). */
export async function prefetchLevels(tab, selectors, cache) {
  if (!cache || cache.through) return;
  await Promise.all([...new Set(selectors)].filter((s) => !cache.has(s)).map((s) => matchedLevels(tab, s, cache).catch(() => null)));
}
/* An element's matched styles, its own and then each ancestor's (lowest precedence first in each), fetched once per
   `cache` (a Map one render's reads share) for every property read of it. A cache with `through(selector, fetch)` is
   asked for them first (from-code's read cache, component-contract/read-cache.mjs): it answers them or puts `fetch(tab)`
   to the page itself. */
async function matchedLevels(tab, selector, cache) {
  let levels = cache && cache.get(selector);
  if (levels) return levels;
  const got = cache && cache.through ? await cache.through(selector, (t) => fetchLevels(t, selector)) : await fetchLevels(tab, selector);
  if (!got) return null;
  if (cache && got.after) cache.set(`${selector}::after`, got.after);
  if (cache && got.placeholder) cache.set(`${selector}::placeholder`, got.placeholder);
  if (cache) cache.set(selector, got.levels);
  return got.levels;
}
/* What matchedLevels keeps of an element, fetched from Chrome: { levels, after, placeholder } (its ::after's and
   ::placeholder's, where it has them), or null where no element matches. */
export async function fetchLevels(tab, selector) {
  // the node found without fetching the document again: that resets the node ids a forced :hover or :active is held
  // against (shared/cdp.mjs forceState), and the rules matched would be the resting ones
  // (a page no one has asked the document of since it loaded gives node 0: asked once then, which drops nothing, as a
  // forced state asks it first)
  const { result } = await tab.send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(selector)})` });
  if (!result || !result.objectId) return null;
  let { nodeId } = await tab.send('DOM.requestNode', { objectId: result.objectId });
  if (!nodeId) { await tab.send('DOM.getDocument', { depth: 0 }); ({ nodeId } = await tab.send('DOM.requestNode', { objectId: result.objectId })); }
  await tab.send('Runtime.releaseObject', { objectId: result.objectId }).catch(() => {});
  if (!nodeId) return null;
  const r = await tab.send('CSS.getMatchedStylesForNode', { nodeId });
  // (of each style only what winning and authoredRule read: each declaration's name, value and flags, and the rule's
  // selector, `selector`, with where it starts in its sheet, `at`: which rule a declaration won from. Never the sheet's id,
  // which Chrome gives anew at each load, so a kept answer would name no sheet)
  const placeOf = (list) => { const r = list && ((list.selectors || [])[0] || {}).range; return r ? [r.startLine, r.startColumn] : null; };
  const keep = (st, list, selector = list && list.text, at = placeOf(list)) => ({ cssProperties: (st.cssProperties || []).map(({ name, value, important, disabled, parsedOk }) => ({ name, value, ...(important && { important }), ...(disabled && { disabled }), ...(parsedOk === false && { parsedOk }) })), ...(selector && { selector }), ...(selector && at && { at }) });
  // (the browser's own sheet, said: no author's rule)
  const ofRule = (rule) => ({ ...keep(rule.style, rule.selectorList), ...(rule.origin === 'user-agent' && { ua: true }) });
  const own = [...(r.matchedCSSRules || []).map((x) => ofRule(x.rule)), ...(r.inlineStyle ? [keep(r.inlineStyle)] : [])];
  // (an ancestor's rule with its selector too: where a placed component's hook was set, hooksThrough's `hookFrom`)
  const inherited = (r.inherited || []).map((x) => [...(x.matchedCSSRules || []).map((m) => ofRule(m.rule)), ...(x.inlineStyle ? [keep(x.inlineStyle)] : [])]);
  // the element's ::after, as a level of its own before the element's (it inherits the element's custom properties):
  // read as `<selector>::after` (a focus ring to-code draws on a box of its own over the element)
  const after = (r.pseudoElements || []).find((x) => x.pseudoType === 'after');
  // (and an entry's ::placeholder, read as `<selector>::placeholder`: Chrome lists no placeholder among the matched
  // pseudo-elements, so its rules are taken from the page's sheets, every rule naming ::placeholder (or Chrome's
  // ::-webkit-input-placeholder) whose rest matches the element, states included: matches() sees a state the reader
  // forced through Chrome (test-cdp), so a :hover placeholder rule counts on the hovered render only (report a2c20c1c:
  // stripped, it counted on every render, the resting one too). The cascade is not recomputed (media, specificity,
  // layers): the rules whose colour draws the colour the placeholder computes to are put last, where a level's
  // winner stands, so the token named is the one that drew it)
  const { result: ph } = await tab.send('Runtime.evaluate', { returnByValue: true, expression: `(() => {
    const n = document.querySelector(${JSON.stringify(selector)});
    if (!n || !/^(INPUT|TEXTAREA)$/.test(n.tagName)) return null;
    const PH = /::(-webkit-input-)?placeholder$/, out = [];
    const tops = (t) => { const r = []; let d = 0, s = 0; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '(') d++; else if (c === ')') d--; else if (c === ',' && !d) { r.push(t.slice(s, i)); s = i + 1; } } r.push(t.slice(s)); return r.map((x) => x.trim()); };
    const walk = (rules) => { for (const r of rules) {
      if (r.selectorText && /::(-webkit-input-)?placeholder/.test(r.selectorText) && tops(r.selectorText).some((b) => { if (!PH.test(b)) return false; try { return n.matches(b.replace(PH, '') || '*'); } catch { return false; } }))
        out.push({ selector: r.selectorText, cssProperties: [...r.style].map((name) => ({ name, value: r.style.getPropertyValue(name).trim(), ...(r.style.getPropertyPriority(name) && { important: true }) })) });
      if (r.cssRules) { walk(r.cssRules); } } };
    for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch (e) { if (e.name !== 'SecurityError') throw e; /* a cross-origin sheet served without CORS: its rules cannot be read here */ } }
    if (!out.length) return null;
    // (each rule's colour resolved on a throwaway span beside the field, transitions off, so nothing on the field changes;
    // a rule that draws it stands last and, where one does, the !important of those that do not is dropped: the
    // colour drawn is the evidence of which one won)
    const drawn = getComputedStyle(n, '::placeholder').color, probe = document.createElement('span');
    probe.style.setProperty('transition', 'none', 'important'); probe.hidden = true; (n.parentNode || document.body).appendChild(probe);
    let hit;
    try { hit = out.map((x) => { const d = x.cssProperties.find((q) => q.name === 'color'); if (!d) return false; probe.style.setProperty('color', d.value, 'important'); return getComputedStyle(probe).color === drawn; }); }
    finally { probe.remove(); }
    if (hit.some(Boolean)) out.forEach((x, i) => { if (!hit[i]) x.cssProperties = x.cssProperties.map(({ important, ...q }) => q); });
    return [...out.filter((_, i) => !hit[i]), ...out.filter((_, i) => hit[i])]; })()` });
  const placeholder = ph && Array.isArray(ph.value) && ph.value.length ? [ph.value, own, ...inherited] : null;
  return hooksThrough({ levels: [own, ...inherited], ...(after && { after: [(after.matches || []).map((m) => keep(m.rule.style)), own, ...inherited] }), ...(placeholder && { placeholder }) });
}
/* An element's levels (fetchLevels') with every placed component's hook (to-code's, rules.mjs HOOK) taken through: a
   declaration that reads one, `var(<hook>, <own>)`, as what it draws, the hook's value where an ancestor (or the
   element) sets it, the nearest first and its winning declaration there, else its own; one whose fallback is
   revert-layer and whose hook is unset dropped, as no declaration. So every read of a written value (a size, a
   token's var()s) reads what the part draws, hook or not. Tested by test-external.mjs. */
export function hooksThrough(got) {
  const lift = (levels) => {
    const valueOf = (name) => throughInherit(levels, name, undefined, { unwritten: true }).value;
    // (and the rule that set it, by its selector and its place: the declaration that wins it at the nearest level that sets it)
    // (as winning picks it: !important over the rest, a declaration Chrome could not parse left out)
    const fromOf = (name) => { const { value, at } = throughInherit(levels, name, undefined, { unwritten: true }); return at < 0 ? null : { value, from: winning(levels[at] || [], name, { from: true }) }; };
    return levels.map((level) => (level || []).map((st) => (!(st.cssProperties || []).some((p) => p.value && p.value.includes('__')) ? st
      : { ...st, cssProperties: st.cssProperties.flatMap((p) => { if (!p.value || p.name.startsWith('--') || !p.value.includes('__')) return [p]; const v = throughHooks(p.value, valueOf), from = hookFrom(p.value, fromOf); return v == null ? [] : [{ ...p, value: v, ...(from && { hookFrom: from.selector, ...(from.at && { hookAt: from.at }) }) }]; }) })));
  };
  return { ...got, levels: lift(got.levels), ...(got.after && { after: lift(got.after) }), ...(got.placeholder && { placeholder: lift(got.placeholder) }) };
}
// a property asked of an element's ::after (`outline::after`): that pseudo-element's levels, the property's own name
async function levelsFor(tab, selector, property, cache) {
  const pseudo = /::(after|placeholder)$/.exec(property);
  if (!pseudo) return { levels: await matchedLevels(tab, selector, cache), property };
  const c = cache || new Map();
  await matchedLevels(tab, selector, c);
  return { levels: c.get(`${selector}::${pseudo[1]}`) || null, property: property.slice(0, -pseudo[0].length) };
}

/* The custom properties a property's value was written with, outermost first
   (`var(--button-bg)` whose own value is `var(--color-primary)`): what the
   code meant, where two tokens hold the value it computes to. Empty where it
   was written as a value. Read from the element's matched styles and those
   it inherits, nearest first, as a custom property inherits. */
export async function authoredVars(tab, selector, property, cache = null, opts = {}) {
  const { levels, property: name } = await levelsFor(tab, selector, property, cache);
  return levels ? varChain(levels, name, opts) : [];
}

/* The custom properties one side of an element's box was written with (padding-left, top, a corner's radius): its
   value as the side's cascade group gives it (values.mjs sideWinner, by the element's direction `rtl`), followed as
   authoredVars follows a property's. */
export async function authoredSideVars(tab, selector, longhand, rtl = false, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  const t = levels && throughInherit(levels, longhand, (l, _n, i) => sideWinner(l || [], longhand, rtlAt(levels, i, rtl), (name) => firstSet(levels.slice(i), name)), { rtl });
  return t && t.value ? varChain(levels.slice(t.at), null, { value: t.value }) : [];
}

/* One side of an element's box as written (padding-left, a corner's radius): its piece of whichever of its longhands and
   shorthands wins (values.mjs sideWinner, by the element's direction `rtl`), var()s unresolved; null where none is
   written. A longhand Chrome lists empty beside a shorthand that writes a var() (`padding: var(--x) 0 0 0`) is read
   there, never taken for unwritten. */
export async function authoredSide(tab, selector, longhand, rtl = false, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return levels ? throughInherit(levels, longhand, (l, _n, i) => sideWinner(l || [], longhand, rtlAt(levels, i, rtl), (name) => firstSet(levels.slice(i), name)), { rtl }).value : null;
}

/* The custom properties a value lists as whole layers of its own (a box-shadow that adds a ring to an effect token:
   `inset 0 0 0 1px var(--stroke), var(--elevation-raised)` lists the elevation), each followed to where it is set. */
export async function layerVars(tab, selector, property, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return levels ? wholeVars(winning(levels[0] || [], property, { raw: true })) : [];
}
/* The custom properties one part of the stroke a box-shadow draws was written with (`part`: values.mjs insetStrokeVars'
   `width` or `colour`, `-out` for one the design draws outside), each followed as authoredVars follows a property's: a
   field's `inset 0 0 0 var(--field-w) …` whose --field-w a state sets to var(--stroke-2) names --stroke-2 too, so two
   tokens of one width are told apart by the one the code wrote. `levels` as varChain's. Tested by test-external.mjs. */
export function strokeVarChain(levels, property, part) {
  const names = (insetStrokeVars(winning((levels || [])[0] || [], property, { raw: true }), { outside: /-out$/.test(part) }) || {})[part.replace(/-out$/, '')] || [];
  return [...new Set(names.flatMap((n) => varChain(levels, null, { value: `var(${n})` })))];
}
export async function authoredStrokeVars(tab, selector, property, part, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return levels ? strokeVarChain(levels, property, part) : [];
}
/* The custom properties one layer of a box-shadow was written with: the layer at `index` of the value its winning rule
   writes, where that value lists the `count` layers the browser computes (a var() that holds several layers, or none,
   moves the count, and then no layer is told: []), each var followed as authoredVars follows a property's, a whole-layer
   var into the layer it holds. So a ring's token never names the inner shadow beside it (a slider's knob: a focus
   stroke var(--focus), white in a dark mode, beside an inner shadow written #ffffff). The computed value is one item per
   shadow, in the order written (https://www.w3.org/TR/css-backgrounds-3/#box-shadow), after each var() is put in as
   its tokens (https://www.w3.org/TR/css-variables-1/#substitute-a-var), so the two counts agree unless a var holds a
   comma-separated list. Tested by test-external.mjs. */
export function shadowLayerVarChain(levels, property, index, count) {
  const ls = splitTop(winning((levels || [])[0] || [], property, { raw: true }) || '');
  return ls.length === count && ls[index] != null ? varChain(levels, null, { value: unsigned(ls[index]) }) : [];
}
export async function authoredLayerVars(tab, selector, property, index, count, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return levels ? shadowLayerVarChain(levels, property, index, count) : [];
}
/* A property's value as its winning rule writes it, var()s unresolved, an `inherit` followed (throughInherit). */
export async function authoredValue(tab, selector, property, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return levels ? throughInherit(levels, property, undefined, { rtl: rtlOf(levels) }).value : null;
}
/* What the element's own rules write for `property`, never what it inherits (a custom property does): null where none does, undefined where no element is there. */
export async function authoredOwn(tab, selector, property, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return levels ? winning(levels[0] || [], property, { raw: true }) ?? null : undefined;
}
/* An inherited property's value as the rule that states it wrote it, on the element or the nearest ancestor that does, a
   value that is one var() followed to what it is set to: { value, at }, `at` the level that states it (0 the element); null
   where none does or a var() is set nowhere. Tested by test-from-code-walk.mjs (sharesStated). */
export async function authoredStated(tab, selector, property, cache = null) {
  const levels = await matchedLevels(tab, selector, cache), said = levels && throughInherit(levels, property, undefined, { unwritten: true });
  if (!said || said.at < 0) return null;
  let value = said.value, from = levels.slice(said.at);
  for (let left = 8, m; (m = /^\s*var\(\s*(--[\w-]+)\s*\)\s*$/i.exec(value)); left--) {
    const set = left && customProperty(from, m[1]);
    if (!set) return null;
    value = set.value; from = from.slice(set.at);
  }
  return { value, at: said.at };
}
export const wholeVars = (raw) => (raw ? splitTop(raw).map((p) => /^\s*var\(\s*(--[\w-]+)\s*\)\s*$/.exec(p)).filter(Boolean).map((m) => m[1]) : []);

/* varChain, with nothing opened: `levels` are the styles of the element and
   then of each ancestor, each listed lowest precedence first. Tested by test-external.mjs. */
/* A value with every var(…) taken out, its fallback with it: what the value says whatever its vars hold. */
// (and where a var() starts, in any case, as CSS reads function names)
const varAt = (v, from = 0) => { const r = /var\(/gi; r.lastIndex = from; const m = r.exec(v); return m ? m.index : -1; };
const outsideVars = (v) => { let out = '', d = 0; for (let i = 0; i < v.length; i++) { if (!d && v.slice(i, i + 4).toLowerCase() === 'var(') { d = 1; i += 3; continue; } if (d) { if (v[i] === '(') d++; else if (v[i] === ')') d--; continue; } out += v[i]; } return out; };
// a CSS-wide keyword that hands a value on to the parent's: on color, and on a custom property (which inherits)
// (Limit: revert-layer is taken as revert, the parent's value; where an earlier cascade layer sets the property, that
// layer's value would win, and it is not read)
/* Where a custom property `name` is set for an element, `levels` its styles and then each ancestor's (varChain's): the
   value and the level it is set at, the nearest that sets it, one set to inherit, unset or revert passing to its parent's
   (a custom property inherits). Null where none sets it or it is set to initial (the guaranteed-invalid value): a var()
   of it then draws its fallback. The one var resolution varChain and saysCurrentColor share. Tested by test-external.mjs
   (varChain) and test-from-code.mjs (saysCurrentColor). */
export function customProperty(levels, name) {
  for (let at = 0; at < levels.length; at++) {
    const value = winning(levels[at], name, { raw: true });
    if (value == null || HANDS_ON(value)) continue;
    return /^\s*initial\s*$/i.test(value) ? null : { value, at };
  }
  return null;
}
export function varChain(levels, property, { leading = false, value } = {}) {
  const names = [];
  // every var() a value writes, in order (a shorthand's `var(--stroke-1) solid var(--stroke-neutral-soft)` writes two),
  // each followed to where it is set; an unset one draws its fallback (`var(--ds-ring, var(--focus-width) solid
  // var(--focus-colour))`, a focus ring a host may restyle), so the vars that fallback writes are followed instead
  // (`leading`: only a value that is a var() from its start, and that var alone, as a whole effect token is written:
  // a box-shadow's colour var inside a layer is not the effect the code wrote)
  // (`L`: the levels a value is resolved from, the element's and up: an ancestor's value, where it is set, from that
  // ancestor up, as a var() in it is substituted there and inherited as it came out)
  // (`C`: the levels currentColor resolves from. A custom property inherits currentColor as a keyword, unresolved
  // (CSS Variables 1 §2: its computed value is its tokens, var()s substituted), so it names the color of the element
  // that uses it, never the one that set it: C stays as the var is followed. Inside a color value, currentColor is the
  // parent's color (CSS Color 4 §6.4), so a color found at a level is followed with C from the level above it)
  const walk = (v, depth, L = levels, C = levels) => {
    if (!v || depth > 8) return;
    if (leading && !/^\s*var\(/.test(v)) return;
    // (currentColor is the color the element takes: its own, else what it inherits, a color that is currentColor or
    // inherit itself (unset, revert and revert-layer alike, as color inherits) passing to the next level up; followed
    // from the level that sets it, as a glyph painted currentColor in its icon's colour)
    // (only where the value itself says it, outside any var(): a fallback's currentColor applies only where its var is
    // unset, and is followed there, below; a name like --currentcolor-x is no keyword)
    // (color: currentColor is color: inherit, CSS Color 4 §6.4: read so, through throughInherit)
    if (/(^|[^\w-])currentcolor(?![\w-])/i.test(outsideVars(v))) { const c = throughInherit(C, 'color', (l, n) => { const x = winning(l || [], n, { raw: true }); return x != null && /^\s*currentcolor\s*$/i.test(x) ? 'inherit' : x; }, { unwritten: true }); if (c.at >= 0) walk(c.value, depth + 1, C.slice(c.at), C.slice(c.at + 1)); }
    for (let at = varAt(v); at >= 0; ) {
      let d = 0, end = at + 3;
      for (; end < v.length; end++) { if (v[end] === '(') d++; else if (v[end] === ')' && --d === 0) break; }
      const inner = v.slice(at + 4, end), m = /^\s*(--[\w-]+)\s*(?:,([\s\S]*))?$/.exec(inner);
      if (m && !names.includes(m[1])) {
        names.push(m[1]);
        const set = customProperty(L, m[1]);
        if (set) walk(set.value, depth + 1, L.slice(set.at), C); else if (!leading) walk(m[2], depth + 1, L, C);
      }
      at = leading ? -1 : varAt(v, end);
    }
  };
  // (`value`: a value given in place of the property's own, one side of a shorthand, followed the same way)
  // (the element's own color, where currentColor in it is its parent's: C starts a level up)
  // (a colour inherits: where the element declares none, or says inherit, unset or revert, the one it draws is the nearest
  // ancestor's that does, and the vars it names are the token the code meant, as the design binds on the text itself.
  // Limit: a declared colour whose var() is set nowhere (and has no fallback) is invalid at computed time, so the element
  // inherits the next ancestor's; the declaring level is taken as written and that case is not followed past it)
  // (a property set to inherit, its parent's as written, followed from there: throughInherit)
  const own = value === undefined ? throughInherit(levels, property, undefined, { unwritten: property === 'color' }) : null, from = own && own.at > 0 ? levels.slice(own.at) : levels;
  walk(own ? own.value : value, 0, from, own && property === 'color' ? from.slice(1) : from);
  return names;
}

/* Whether a property's value, as the code writes it and followed up its var chain, is CSS's currentColor keyword: the
   code's own statement that it draws in the colour around it, never a token set somewhere above. `levels` as varChain's.
   The value is the element's own, else (fill and color inherit, as a declared inherit, unset or revert passes on) the
   nearest ancestor's that declares one. On color the keyword is inherit itself (CSS Color 4 §6.4: "If currentcolor is
   the specified value of the color property, it's treated as if the specified value was inherit"), however it is
   reached, a var()'s fallback included: the walk goes on to the parent, so a token there is that token. `background`
   reads whichever of background-color and the background shorthand wins the cascade on the element. Each var() followed
   to where it is set (a custom property inherits: one set to inherit, unset or revert takes its parent's), an unset or
   initial one to its fallback; a value with anything beside one whole var() or the keyword (a colour, a token's var whose
   value is a colour) is no keyword. `own`: the element's own declaration alone, on color too (whether it states the keyword
   itself, paintsCurrentColor). Tested by test-from-code.mjs. */
export function saysCurrentColor(levels, property, { own = false } = {}) {
  const KEY = /^\s*currentcolor\s*$/i;
  const L0 = levels || [];
  const declared = (styles) => winning(styles, property === 'background' ? BACKGROUND : property, { raw: true });
  // 'key', 'pass' (a CSS-wide keyword that hands the value on) or false, for a value written at level i
  const resolve = (v, i, depth) => {
    if (v == null || depth > 8) return false;
    if (KEY.test(v)) return 'key';
    if (HANDS_ON(v)) return depth ? false : 'pass';
    const m = /^\s*var\(\s*(--[\w-]+)\s*(?:,([\s\S]*))?\)\s*$/.exec(v);
    if (!m) return false;
    const set = customProperty(L0.slice(i), m[1]);
    return set ? resolve(set.value, i + set.at, depth + 1) : resolve(m[2], i, depth + 1);
  };
  if (own || (property !== 'color' && property !== 'fill')) return resolve(L0[0] && declared(L0[0]), 0, 0) === 'key';
  for (let i = 0; i < L0.length; i++) {
    const r = resolve(declared(L0[i]), i, 0);
    if (r === 'pass' || (r === 'key' && property === 'color')) continue;
    if (r === 'key') return true;
    if (declared(L0[i]) != null) return false;
  }
  return false;
}
/* Whether a mark's glyph paints in the colour around the mark, as the code states it, the mark's own paint read first.
   An svg mark (`box` false): its fill, its own else the nearest ancestor's (fill inherits), followed up its var chain, is
   the keyword (saysCurrentColor). A mark drawn as a box (`box`: no svg, its glyph its background, painted in its own color
   where that background is currentColor): no fill is read, an ancestor's included; its own winning background, where it
   declares one, must be the keyword (a token there is the glyph's colour, whatever its color says); then the color it
   declares itself, where it states one (not inherit, unset or revert), must be the keyword (CSS Color 4 §6.4: currentcolor
   on color is inherit), else its background keyword is the colour around it. A mark that declares neither says no
   keyword. Tested by test-from-code.mjs. */
export function paintsCurrentColor(levels, box) {
  if (!box) return saysCurrentColor(levels, 'fill');
  const own = (levels || [])[0] || [];
  const background = winning(own, BACKGROUND, { raw: true }), colour = winning(own, 'color', { raw: true });
  if (background != null && !saysCurrentColor(levels, 'background')) return false;
  return colour != null && !HANDS_ON(colour) ? saysCurrentColor(levels, 'color', { own: true }) : background != null;
}
/* paintsCurrentColor over the page's matched styles of the element at `selector`. */
export async function authoredPaintKeyword(tab, selector, box, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return !!levels && paintsCurrentColor(levels, box);
}
/* saysCurrentColor over the page's matched styles of the element at `selector`. */
export async function authoredCurrentColor(tab, selector, property, cache = null) {
  const levels = await matchedLevels(tab, selector, cache);
  return !!levels && saysCurrentColor(levels, property);
}

// a custom property's value where it is set, the element's own styles first, then each ancestor's (as it inherits)
// (one set to inherit takes its parent's: throughInherit)
const firstSet = (levels, name) => throughInherit(levels, name, undefined, { unwritten: true }).value;

/* The winning declaration of a property among styles listed lowest precedence
   first (as Chrome lists matched rules, inline last): the last !important, else
   the last; in px, or as written with `raw`. `property` may be a list of the
   properties that set one value (a longhand and its shorthand): the declaration
   that wins among them. There an empty value is none: a longhand Chrome lists
   empty beside a shorthand that writes a var() is that shorthand's piece, not
   read. A single property's empty value is read as written: a custom property
   set empty (`--x: ;`) is a valid value of its own (CSS Variables 1). `from`: the
   selector of the rule it won from instead, null inline or none. */
const BACKGROUND = ['background-color', 'background'];
export function winning(styles, property, { raw = false, from = false } = {}) {
  let normal = null, important = null;
  const names = Array.isArray(property) ? property : [property];
  for (const st of styles || []) for (const p of st.cssProperties || []) {
    if (!names.includes(p.name) || p.disabled || p.parsedOk === false || p.value == null || (names.length > 1 && !String(p.value).trim())) continue;
    const got = { value: String(p.value).replace(/\s*!important\s*$/, ''), from: ruleOf(st) };
    if (p.important || /!important/.test(p.value)) important = got; else normal = got;
  }
  const won = important ?? normal;
  // (`from`: the rule it won from, { selector, at }, null inline or none)
  if (from) return won ? won.from : null;
  const v = won ? won.value : null;
  if (raw) return v;
  return pxOf(v);
}
// a value written as a px length, as a number; null for anything else (rules.mjs NUMBER, a length in exponent form too)
const PX_LENGTH = new RegExp(`^${NUMBER}px$`);
const pxOf = (v) => (v != null && PX_LENGTH.test(String(v).trim()) ? +parseFloat(v) : null);

/* A project's code library, opened: the library built elsewhere that its
   context document's `code.parity` describes (tools/parity/project.mjs
   loadParity), each mapping read into the contract's ids (contractEntry),
   the tokens, and their Storybook built and served by the engine's one
   session (session.mjs: built once per change to its inputs, into the
   project's home, where the docs site serves it as the component pages'
   previews), loaded in a browser tab. The code audit and the contract from
   code (tools/component-contract/from-code.mjs) both start here. */
export async function openLibrary(label, { rebuild = false } = {}) {
  const { readPinned, vouched } = req('../snapshot/tokens.cjs');
  const { bridge } = req('../component-contract/derive.cjs');
  const { loadParity } = await import('./project.mjs');
  const { session } = await import('./session.mjs');
  const fail = (m) => { const e = new Error(m); e.usage = true; throw e; };
  let project;
  try { project = await loadParity(label); } catch (e) { fail(e.message); }
  if (project.mode !== 'compared') fail(`${label}: its code follows the design and is governed by tools/parity/run.mjs, not compared`);
  const { where, lib, repo } = project;
  // (a project with only code has no tokens file until its sheets are read into one)
  if (!project.snapshot) fail(`${label}: no tokens file at ${where.paths.tokens}: a project's own custom properties are read into it by \`node tools/tokens/from-css.mjs ${where.paths.tokens} <sheet.css>...\`, its sheets in the order its page loads them`);
  const ctx = req('../snapshot/projects.cjs').auditContext(where.doc);
  const P = project.parity;
  const components = {};
  for (const t of project.targets) {
    try { components[t.folder] = contractEntry(t.mapping, bridge(t.spec)); } catch (e) { fail(`${label}: ${t.folder}'s mapping: ${e.message}`); }
  }
  // the shape the audit reads: the mappings in contract ids, the one tier as Figma's mode, the token
  // files, and the framework's root-class pattern (audit-defaults frameworks), where the library names one
  const map = { components, mode: P.tiers[0], tokens: P.tokens, ...(lib.frameworkProfile.instance && { rootClass: lib.frameworkProfile.instance }) };
  const tokens = project.snapshot;
  // (a token left unread gives its name back, which no reader takes for a value: expected here, isToken and heightRow in from-code)
  const value = (t, from, modesIn) => (typeof t === 'string' ? vouched(readPinned(tokens, t, map.mode, modesIn, from)).value ?? t : t);
  const textStyle = (name) => styleNamed(tokens.textStyles, name).style;
  const effectOf = (name) => styleNamed(tokens.effects, name).style;
  const out = project.storybookOut;
  if (rebuild && P.host.dir) console.log(`--rebuild is ignored: ${label} reads a build pinned on disk (host.dir), which the run never builds`);
  if (rebuild && !P.host.dir) fs.rmSync(path.join(out, '.parity-hash'), { force: true });
  // a component's entry: the person's, else derived (its story found by its name, findStory; its props joined when its
  // story's argTypes are read, effectiveProps), so only the exceptions are written by hand, each with why
  // each exception owes its why, and a component whose story is not found by its name alone is refused: both are
  // findings about that component (`refusal`, from-code's exit 3), never a broken run
  // (each with its kind, which eval readSelf counts by)
  const refuse = (m, kind) => { throw Object.assign(new Error(m), { refusal: true, kind }); };
  // a build that is not this library's is the run broken, never one finding per component (a usage error, exit 2): an
  // index with no stories, or one whose titles meet no component's name at all (a mapping's own storyId counts as met)
  let stories = null;
  const storiesOf = () => {
    if (stories) return stories;
    const entries = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')).entries || {};
    if (!Object.values(entries).some((e) => e && e.type === 'story')) fail(`${label}: the build's index.json holds no stories (${out}): build it again`);
    let names = {};
    try { names = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* the folders' own names */ }
    // (every component the snapshot holds: its index's, its mappings', and each folder with a contract)
    const held = (() => { try { return fs.readdirSync(where.paths.components).filter((f) => fs.existsSync(path.join(where.paths.components, f, 'contract.json'))); } catch { return []; } })();
    const folders = [...new Set([...Object.keys(names), ...project.targets.map((t) => t.folder), ...held])];
    const met = (f) => (components[f] && components[f].story) || !/^no story title/.test(findStory((names[f] || {}).name || f, entries).refused || '');
    // (over two components or more: one alone whose title is not found is that component's finding)
    if (folders.length >= 2 && !folders.some(met)) fail(`${label}: no component's name meets any story title in ${out}: the build is not this library's, or the mapping must name each storyId`);
    return (stories = entries);
  };
  // a build pinned on disk is judged before a browser is opened: the verdict is the index's alone, never a Chrome that
  // came up slowly or not at all (a loaded machine said a browser's failure where the index held no stories, 2026-11-30)
  // (only one stamped with the project's tag: a build of another tag, or none, is said as that by the session)
  const pinned = P.host.dir ? (await import('./project.mjs')).pinnedBuild(P.host, where.doc) : null;
  if (pinned && pinned.index && pinned.stamp === pinned.tag) storiesOf();
  let S;
  try { S = await session(project, { app: false }); } catch (e) { fail(`${label}: ${e.message.split('\n')[0]}, so the audit and the docs site keep the last good run`); }
  const tab = await S.acquire();
  // the project's parity folder, beside its audit and site: parity's own, not the design audit's
  const show = (story, args, m) => showStory(S.PAGE, tab, story, args, m, map.mode);
  const entryOf = (folder) => {
    const said = project.targets.find((t) => t.folder === folder);
    if (said) { const m = unsaidWhy(folder, said.mapping); if (m) refuse(m, 'unsaid-why'); }
    const entry = said ? { ...components[folder] } : { derived: true };
    const entries = storiesOf();
    if (entry.story) return { ...entry, found: 'named in the mapping' };
    let name = folder;
    try { name = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components[folder].name || folder; } catch { /* the folder's own name */ }
    const found = findStory(name, entries);
    if (found.refused) refuse(`${folder}: ${found.refused}: name its storyId in the mapping, with why`, 'story-not-found');
    return { ...entry, story: found.id, found: found.how };
  };
  // (the pinned build read, as a reading records it: its tag and its stories' hash)
  const built = pinned && { tag: pinned.tag, index: pinned.index };
  return { where, ctx, lib, libKey: project.libKey, repo, dir: where.parity, map, tokens, value, textStyle, effectOf, out, page: S.PAGE, show, tab, entryOf, built, close: () => S.close() };
}

async function main() {
  // stopped (the watcher's close, a Ctrl-C): exit through process.exit, whose 'exit' closes Chrome (cdp.mjs)
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(130));
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const label = opt('--project');
  const rebuild = argv.includes('--rebuild'); if (rebuild) argv.splice(argv.indexOf('--rebuild'), 1);
  // drafts are a rule's guess at the mapping (draftEntry), to start a person's mapping from, not findings
  const drafting = argv.includes('--draft'); if (drafting) argv.splice(argv.indexOf('--draft'), 1);
  // --auto-pair: every element paired by rule, the map's own ignored (to measure the rule against it)
  const autoPair = argv.includes('--auto-pair'); if (autoPair) argv.splice(argv.indexOf('--auto-pair'), 1);
  if (!label) { console.error('usage: external.mjs --project <label> [component …] [--draft] [--rebuild] [--auto-pair]'); process.exit(2); }
  // every run writes the project's parity report: refused from a toolkit branch (shared/trial.cjs)
  req('../shared/trial.cjs').refuseLabelWrite(label);
  const { expand } = req('../component-contract/derive.cjs');
  const { navigate, forceState, call, waitFor } = await import('../shared/cdp.mjs');

  let opened;
  try { opened = await openLibrary(label, { rebuild }); } catch (e) { if (!e.usage) throw e; console.error(e.message); process.exit(2); }
  const { where, ctx, lib, libKey, repo, dir, map, tokens, value, textStyle, effectOf, out, page, show, tab } = opened;
  fs.mkdirSync(dir, { recursive: true });

  // the library's tokens by value, and the groups its contracts use, for naming what code drew
  const { designTokenFor, tokenTable: tableOf, offerFor } = await import('../component-contract/from-code.mjs');
  const tokenTable = tableOf(tokens, map.mode);
  // the official contracts (component-contract's official.mjs): Figma's readings, or the project's own
  const { contracts: officialContracts } = await import('../component-contract/official.mjs');
  const official = new Map(officialContracts(where).map((x) => [x.folder, x.contract]));
  const allContracts = [...official.values()];
  const offered = offerFor(allContracts);

  // every component of the library that states this code, that its framework names and their Storybook has a
  // story for: mapped by a person where the map has it, drafted by rule (draftEntry) where not
  const index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8'));
  const { stories, storyIds } = storyIndex(out);
  const ours = Object.entries(index.components || {}).filter(([, e]) => e.file === libKey).map(([d]) => d);
  // the story under the component's framework name, else under its own (a library's own component, App header: AppHeader;
  // a set on a page of its own by its last segment, "Accordion/🚧 Accordion": Accordion)
  const storyFor = (d) => { const name = index.components[d].name; const mui = (lib.frameworkComponents || {})[name]; return (mui && stories.get(storyKey(mui))) || stories.get(componentKey(name)) || null; };
  const wanted = argv.length ? argv : [...new Set([...Object.keys(map.components), ...(drafting ? ours.filter(storyFor) : [])])];
  // the components measured on their own, by their Figma name: a part of one of them inside another is left to its own audit
  const lastRun = fs.existsSync(path.join(dir, 'report.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')) : null;
  const audited = new Set(Object.keys(map.components).filter((k) => index.components[k] && !(lastRun?.components[k]?.error)).map((k) => index.components[k].name));
  // a run of some components replaces theirs and keeps the rest of the last report
  const last = fs.existsSync(path.join(dir, 'report.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')) : null;
  // the framework the code is built on, by the name a reader knows it (its profile's), for the pages that name it
  const report = { at: new Date().toISOString(), project: label, repo: lib.code.repo, ...(lib.frameworkProfile.name && { framework: lib.frameworkProfile.name }), components: { ...(argv.length && last && last.components) } };
  // what a component's result depends on, hashed: its contract, its map entry, their built Storybook, the
  // tokens and the engine itself; unchanged, the last result stands and nothing is rendered (--rebuild redoes all)
  const { createHash } = await import('node:crypto');
  const sha = (...xs) => createHash('sha1').update(xs.join('\0')).digest('hex').slice(0, 16);
  const engine = sha(...engineFiles().map((f) => fs.readFileSync(f, 'utf8')));
  // every contract (they name the tokens a code value is matched to), the code's installed packages
  // (a library upgrade moves neither the build stamp nor its sources), the mode, and how the run pairs
  const contracts = sha(...allContracts.map((c) => JSON.stringify(c)));
  const lock = lockfiles(repo, repo).lock.map((f) => fs.readFileSync(f)).join('');
  const shared = sha(engine, fs.readFileSync(path.join(out, '.parity-hash'), 'utf8'), fs.readFileSync(where.paths.tokens, 'utf8'), contracts, sha(lock), map.mode, String(autoPair), JSON.stringify([lib.frameworkComponents, lib.codeProfile, lib.frameworkProfile]), [...audited].sort().join('|'));
  const why = (field, what, from, modesIn) => whyUnread(tokens, map.mode, field, what, from, modesIn);
  let reused = 0;
  const t0 = Date.now();
  try {
    for (const name of wanted) {
      let m = map.components[name];
      const story = m ? m.story : index.components[name] && storyFor(name);
      if (!story) { report.components[name] = { error: 'not in the map, and no story found for it' }; continue; }
      // a story the code renamed fails its component, not the run: TextField → TextInput stopped every component
      if (!storyIds.has(story)) { report.components[name] = { error: `story ${story} is not in their Storybook: renamed or removed, so the map needs its new id` }; continue; }
      const c = official.get(name);
      if (!c) { report.components[name] = { error: 'no contract: snapshot the library first' }; continue; }
      const inputs = sha(shared, JSON.stringify(c), JSON.stringify(m || null), story, String(drafting));
      if (!rebuild && last && last.components[name] && last.components[name].inputs === inputs) { report.components[name] = last.components[name]; reused++; continue; }
      const rows = [], seen = {};
      // the code's props, as the story declares them: options, and a default only where
      // the component declares one (a story's own starting args are the story's choice)
      let argTypes;
      try { await show(story, {}, null); argTypes = (await page.api(tab)).argTypes; }
      catch (e) { report.components[name] = { story, error: e.message.split('\n')[0] }; continue; }
      if (!m) m = draftEntry(c, argTypes, story);
      const side = propsSide(repo, lib, c, m, argTypes);
      const { own, api } = side;
      m = side.map;
      // a story the host cannot draw as asked fails its component, never the run
      let placed;
      try { placed = await pairedElements(tab, show, c, m, value, textStyle, autoPair, effectOf, audited, lib.frameworkProfile.instance || null, why); }
      catch (e) { report.components[name] = { story, error: e.message.split('\n')[0] }; continue; }
      const paired = placed.paired, notCompared = placed.notCompared;
      m = { ...m, elements: placed.elements, props: Object.fromEntries(Object.entries(m.props || {}).map(([k, x]) => [k, placed.drawn[k] ? { ...x, drawn: placed.drawn[k] } : x])) };
      if (!Object.keys(m.elements).length) {
        // a contract with nothing to compare is not a pairing that failed: an icon container's one value is its icon's fixed size
        const { fieldsFor } = await import('./pair.mjs');
        const any = Object.values(inModes(Object.assign({}, c.anatomy, ...(c.variants || []).map((v) => v.add || {})))).some((e) => fieldsFor(e, value).length);
        report.components[name] = { story, error: any ? 'no element of the contract could be found in the story' : 'the contract defines nothing the audit compares (a fixed size is not compared)' };
        continue;
      }
      const show1 = async (when) => {
        const { args, pseudo, plain } = argsFor(when, m);
        await show(m.story, args, m);
        const first = Object.values(m.elements)[0].selector;
        await waitFor(tab, `!!document.querySelector(${JSON.stringify(first)})`, { timeout: 15000 });
        if (pseudo) await forceState(tab, [heldOn(m.elements[m.pseudoOn || Object.keys(m.elements)[0]].selector, { pseudo, plain })]);
        // measured once its transitions have run (a framework's may take 150ms), and a colour read halfway is neither
        await (await import('./hosts.mjs')).settled(tab, `${m.story}${pseudo ? ` at ${pseudo}` : ''}`);
      };
      const combos = combinations(c, m, 200);
      // the props are compared from the story's declarations, drawn or not: a prop the code renamed is what a refusal is most often
      const props = compareProps(c, m, side.code, side.framework, side.fw);
      // (a wait that ran out is that read's error, its own words: never the story failing to draw)
      try { await show1(combos[0]); } catch (e) { report.components[name] = { draft: !!m.draft, story, error: e.refused || e instanceof ReadStopped ? e.message : `the story did not draw ${Object.values(m.elements)[0].selector}: ${e.message}`, ...(e.refused && !m.draft && { props }) }; continue; }
      const refused = {}, stopped = [];
      for (const when of combos) {
        // a combination the story cannot draw (its first element never appears) is every element missing there,
        // which the mapping check reports; the run goes on to the next. One whose read stopped on a wait that ran out
        // (ReadStopped) is no element missing: it is the component's error, below
        // (the first read stopped ends the component's: the rest would wait out the same caps for an error already known)
        try { await show1(when); } catch (e) { if (shownFailed(e, expand(c, when), m.elements, { refused, stopped, seen }) === 'stopped') break; continue; }
        // read through the parity engine's one probe, as the governed run reads: what this audit compares is derived from it
        const got = await readElements(tab, m.elements);
        // Chrome floors a computed border to whole pixels at any scale (1.5px reads 1px): where one
        // is whole, the width the cascade chose, as Chrome's own matched styles give it
        for (const [id, e] of Object.entries(m.elements)) {
          const g = got[id];
          if (!g || !g['border-width'] || g['border-as'] || !Number.isInteger(g['border-width'])) continue;
          const w = await authoredWidth(tab, e.selector, 'border-top-width');
          if (w != null && Math.floor(w) === g['border-width']) g['border-width'] = w;
        }
        const anatomy = inModes(expand(c, when));
        // only where the design draws the element: Chip's icon is absent with the icon off, on both sides
        for (const id of Object.keys(m.elements)) { if (!elementIn(anatomy, elementOfKey(id))) continue; const s = (seen[id] = seen[id] || { total: 0, missing: 0, invisible: 0 }); s.total++; if (!got[id]) s.missing++; else if (!got[id].__size) s.invisible++; }
        for (const [id, e] of Object.entries(m.elements)) {
          const el = anatomy[elementIn(anatomy, elementOfKey(id))];
          const unsaid = (field, what) => { const said = why(field, what, (el.collections || {})[what]); if (!notCompared.some((x) => x.element === elementOfKey(id) && x.why === said && x.fields.includes(field))) notCompared.push({ element: elementOfKey(id), fields: [field], why: said }); };
          for (const [field, x] of Object.entries(expected(el, e.fields, value, textStyle, effectOf, unsaid))) {
            // a border code does not draw has no colour to compare: its width already says so
            if (field === 'border-color' && got[id] && got[id]['border-width'] === 0) continue;
            let g = got[id] ? got[id][field] : null;
            if (field === 'shadow') g = g ? shadowKey(cssShadows(g)) : 'none';
            const under = got[id] && (field === 'background' ? got[id].under : got[id].background && parseColour(got[id].background)?.[3] ? got[id].background : got[id].under);
            let verdict = got[id] == null ? 'differs' : judge(x.want, g, under);
            // a border the design does not draw, which code draws in a colour that over its own fill shows as that fill
            if (field === 'border-width' && verdict === 'differs' && x.want === 0 && invisibleBorder(got[id])) verdict = 'looks-same';
            rows.push({ when, element: elementOfKey(id), field, want: x.want, got: g, token: x.token, verdict });
          }
        }
      }
      // a combination whose read stopped measured nothing that can be trusted beside the rest: the component is not compared
      if (stopped.length) { report.components[name] = { draft: !!m.draft, story, error: `a combination stopped before it was read: ${stopped[0]}` }; continue; }
      // combinations the story refused were never measured: the mapping is not to be trusted until it says how to draw them
      const suspect = [...suspectMappings(rows, seen), ...Object.entries(refused).map(([why, n]) => `${n} of ${combos.length} combinations the story refused: ${why}`)];
      // what no combination the run renders compares: every element the design defines, in any variant,
      // that no measured element covers (a layer shown only by a prop the map holds fixed, Button's icons),
      // and the prop values the map skips (State loading)
      {
        const { fieldsFor } = await import('./pair.mjs');
        const defined = inModes(Object.assign({}, c.anatomy, ...(c.variants || []).map((v) => v.add || {})));
        const measured = Object.keys(m.elements).map((k) => elementOfKey(k));
        const listed = new Set(notCompared.map((x) => x.element));
        // a part inside an instance is that component's, compared in its own audit (a FAB menu's buttons)
        const nested = (id) => insideAudited(id, defined, audited);
        for (const [id, e] of Object.entries(defined)) {
          const fields = fieldsFor(e, value);
          if (!fields.length || nested(id) || listed.has(id) || measured.some((k) => k === id || elementIn({ [id]: true }, k) === id)) continue;
          // say which prop values draw it, so the gap reads as a story to add, not a fault
          const by = (c.variants || []).find((v) => v.add && id in v.add);
          const shows = by && Object.entries(by.when).map(([k, v]) => `${k} ${v}`).join(', ');
          // rendered, and still nothing there shows its values: a pairing gap, not a missing story
          const rendered = by && rows.some((r) => Object.entries(by.when).every(([k, v]) => String(r.when[k]) === String(v)));
          const unread = unreadFields(e, fields, value, textStyle, effectOf, why), left = fields.filter((f) => !unread.some((u) => u.field === f));
          for (const u of unread) notCompared.push({ element: id, fields: [u.field], why: u.why });
          if (left.length) notCompared.push({ element: id, fields: left, why: rendered ? `nothing in the markup names it, and no element shows all it defines where it is drawn (${shows})` : shows ? `drawn only with ${shows}, which the story does not render` : 'not drawn in any combination the run renders' });
        }
        for (const [k, mp] of Object.entries(m.props || {})) if (mp && typeof mp === 'object' && (mp.skip || []).length) notCompared.push({ element: k, fields: mp.skip, why: 'values the parity map skips' });
      }
      const groups = group(rows, req('../component-contract/derive.cjs').variantDefaults(c));
      // the token that holds what code drew, matched by value as the contract from code matches it: code's
      // own token names are gone by the time it renders, so this is the library token with that value, not
      // necessarily the one the code named; several holding it are all listed
      for (const g of groups) {
        // a graphic's colour is an icon colour (an svg is drawn in the current text colour, so code reads it as color)
        const el = c.anatomy[elementIn(c.anatomy, g.element)] || {};
        const kinds = g.field === 'color' && el.kind === 'graphic' ? ['icon'] : FIELD_KIND[g.field] || (/^padding|^gap$/.test(g.field) ? ['space'] : []);
        // looked up and none found is said (an empty list), never left looking like a value nobody checked;
        // each combination's own too, for the dialog
        const named = (got) => { for (const kind of kinds) { const t = designTokenFor(kind, got, tokenTable, null, null, offered); if (t.token || t.tie) return t.token ? [t.token] : t.tie; } return []; };
        // a width of 0 is no border at all: nothing to name
        g.gotTokens = g.field === 'border-width' && g.seen[0].got === 0 ? undefined : kinds.length ? named(g.seen[0].got) : null;
        // (one token is the one; several, a tie listed whole, never its first taken for the token)
        if (kinds.length) for (const x of g.seen) Object.assign(x, gotTokenOf(named(x.got)));
        // a text style is several values: where the element's others all match the design's style wherever
        // this one differs, code draws that style with this one value of its own
        if (TYPE_FIELDS.includes(g.field) && g.token) {
          const at = new Set(g.seen.map((x) => JSON.stringify(x.when)));
          const others = rows.filter((r) => r.element === g.element && r.field !== g.field && TYPE_FIELDS.includes(r.field) && at.has(JSON.stringify(r.when)));
          if (others.length && others.every((r) => r.verdict !== 'differs')) g.gotStyle = g.token;
        }
      }
      const differs = rows.filter((r) => r.verdict === 'differs').length;
      // what was checked, element and field, with how many combinations and the tokens the design names
      const checked = Object.values(rows.reduce((acc, r) => { const k = `${r.element}|${r.field}`; const x = (acc[k] = acc[k] || { element: r.element, field: r.field, of: 0, same: 0, tokens: [] }); x.of++; if (r.verdict !== 'differs') x.same++; if (r.token && !x.tokens.includes(r.token)) x.tokens.push(r.token); return acc; }, {}));
      report.components[name] = { inputs, ...(suspect.length && { suspect }), ...(paired && { paired }), ...(notCompared.length && { notCompared }), ...(own && !Object.keys(api).length && { api: `no props type found for ${own}: its props are what its story declares` }), ...(m.draft && { draft: true, map: m }), ...(m.note && { note: m.note }), codeComponent: own || null, figma: c.component, framework: (lib.frameworkComponents || {})[c.component] ?? null, props, story: m.story, combinations: new Set(rows.map((r) => JSON.stringify(r.when))).size, assertions: rows.length, differs, looksSame: rows.filter((r) => r.verdict === 'looks-same').length, groups, checked,
        // each prop's default, so a reader is shown only what a combination changes
        defaults: req('../component-contract/derive.cjs').variantDefaults(c) };
      console.log(`${name}: ${rows.length} assertions, ${differs} differ${groups.filter((g) => g.verdict === 'differs').length ? ` in ${groups.filter((g) => g.verdict === 'differs').length} group(s)` : ''}`);
    }
  } finally {
    opened.close();
  }
  // the tokens, where the map says which files hold them
  if (map.tokens) {
    const { ours, theirs, unstated } = await tokenSides(tokens, repo, map.tokens, allContracts);
    report.tokens = compareTokens(ours, theirs, unstated.gaps);
    report.unstated = unstated;
    console.log(`tokens: ${Object.entries(report.tokens).map(([g, x]) => `${g} ${x.checked} checked, ${x.differs} differ, ${x.missing} missing in code, ${x.onlyInCode} only in code${x.unmeasured ? `, ${x.unmeasured.length} with a field unmeasured in the design` : ''}`).join('; ')}`);
    for (const x of unstated.gaps) console.log(`  not compared: ${x.at}: ${x.why}`);
    for (const [kind, how] of [['opacity-by-name', 'read as an opacity by name alone'], ['size-at-default-mode', 'other modes hold another value, or one not known, compared at the default one'], ['mode-not-stated', 'the snapshot does not say the value stored holds in that mode (take it again with plugin 0.155.0)']]) if (unstated.assisted[kind].length) console.log(`  ${how}: ${unstated.assisted[kind].join(', ')}`);
  }
  report.seconds = Math.round((Date.now() - t0) / 1000);
  // the same code reads back to the same file: a run that found nothing new leaves it as it was
  writeReport(path.join(dir, 'report.json'), report);
  console.log(`code audit: ${path.join(dir, "report.json")}, ${report.seconds}s${reused ? `, ${reused} unchanged and not re-run` : ""}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) await main();
