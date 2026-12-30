/* Where from-code.mjs puts a layer: insets, centring, turns, slots and swaps. Reached through from-code.mjs only. */
import { createRequire } from 'node:module';
import { kebab, setValue, isProp, figmaNames } from './layers.mjs';
import { EMPTY_ONLY, isDrawing } from './to-code.mjs';
import { topWords, centredInset, centredShift } from './rules.mjs';
import { atProps } from './from-code-boxes.mjs';
import { sheetOff } from './from-code-type.mjs';
import { selectorsOf } from '../shared/selectors.mjs';
import { CSS_WIDE, cssWide } from '../shared/web-names.mjs';

// (a function the page runs by its source carries the words in it: emptyRuleSource)
// a size taken back to none (inherit takes the parent's, and revert another rule's, https://www.w3.org/TR/css-cascade-5/#defaulting-keywords:
// each said on its own)
const KEPT = ['inherit', 'revert', 'revert-layer'], UNSIZED = ['auto', 'none', ...CSS_WIDE.filter((k) => !KEPT.includes(k))];
const req = createRequire(import.meta.url);

/* Whether the placed component `m` (the instance `hid`'s, in `anatomy`) has the layer `id` inside it, matched as derive
   matches an instance's layers to its component's parts (placedMatch: by its address, else by parent, kind and order):
   at the instance's props, or at a variant's of the component, so a status icon another status shows stays its
   component's. One it has at none is the design's own, added in the instance, whose place derive keeps. One its place alone
   gives where several could be meant is the part derive takes it for on a reading too: one reading holds one answer.
   `say(id)`: one no variant matches but so, derive's own say (`placed`) covering the instance's props alone.
   Tested by test-from-code-layers.mjs. */
export function statedIn(anatomy, hid, id, m, mainOf, say = () => {}) {
  const { placedAs, innerMatch } = req('./derive.cjs');
  const rel = id.slice(hid.length + 1);
  // (a variant's props under Figma's names and values, as an instance states them)
  const figmaOf = (when) => Object.fromEntries(Object.entries(when || {}).map(([k, v]) => { const q = (m.props || {})[k] || {}, i = (q.values || []).indexOf(v);
    return [q.figma || k, q.type === 'enum' && q.figmaValues && i >= 0 ? q.figmaValues[i] : v]; }));
  const at = [anatomy[hid].with, ...(m.variants || []).map((v) => ({ ...(anatomy[hid].with || {}), ...figmaOf(v.when) }))];
  let picked = false;
  for (const w of at) {
    const { match, unsure } = innerMatch(anatomy, hid, placedAs({ ...anatomy, [hid]: { ...anatomy[hid], with: w } }, hid, m, mainOf).M);
    if (match[rel] && !unsure.has(rel)) return true;
    picked = picked || !!match[rel];
  }
  if (picked) say(id);
  return picked;
}

/* The layout a part of a reading has, for where its children sit (unplacedIn, outOfFlowIn): a placed instance's is its
   main's root at the props it is drawn at (`withOf`, by id, else its own `with`), as derive lays its insides out there,
   so a component whose root lays out a row at one value and places its parts absolutely at another is read at the one
   drawn; any other part's its own. Tested by test-from-code-layers.mjs. */
export const placedLayoutOf = (mainOf, withOf = new Map()) => (u) => {
  if (u.kind !== 'instance') return u.layout;
  const m = mainOf(u.component, u.key);
  return m ? (atProps(m, withOf.get(u.id) || u.with || {}).root || {}).layout : undefined;
};

/* A part inside a placed component, in a box with no auto layout, sits where its component puts it: the design writes
   no place for it (derive.cjs, inInstance) and an instance cannot move it (Figma's help, "Apply changes to
   instances"), so none is read. A box with auto layout places its children by flow, as the design says it, and one
   placed absolutely inside it keeps its place there (derive keeps it, whatever holds the box). A placed component's own
   entry carries no layout: its main's root says it (`layoutOf`). A layer the placed component does not have (`mainOf`
   its contract: none of its parts matches it, layers.mjs placedMatch) is the design's own, added in the instance, and
   placed by the design, as derive gives it its place (a state layer stretched over a handle). */
export function unplacedIn(raw, e, layoutOf = (u) => u.layout, mainOf = null) {
  const up = raw.find((r) => r.id === e.parent);
  const l = up && layoutOf(up);
  if (!up || (l && l.direction)) return false;
  // (another library's instance drawn open, the walk's `foreign`, is a frame of this component's: the design places
  // what is in it, an icon's glyph at its point, so the first such frame up ends the climb)
  for (let q = up; q; q = raw.find((r) => r.id === q.parent)) {
    if (typeof q.foreign === 'string') return false;
    if (q.kind !== 'instance') continue;
    const m = mainOf && e.id.startsWith(`${q.id}/`) && mainOf(q.component, q.key);
    return !m || statedIn(Object.fromEntries(raw.map((r) => [r.id, r])), q.id, e.id, m, mainOf);
  }
  return false;
}

/* Where each part sits in its parent, all four edges measured from the parent's box, as Figma measures x and y, each turn
   and mirror set aside (unturn): by part id. A host that draws no box (display: contents, a placed button's custom
   element around its <button>) is measured by the box it shows, its first child, as the parent is. Runs in the page
   (passed as source, `unturnSrc` and `turnSrc` unturn's and turnOf's); tested by test-from-code-emptied.mjs. */
/* The CSS properties a minimum or maximum is written in, each with the contract field it says (rules.mjs's sizes). */
export const BOUND_CSS = [['min-height', 'minHeight'], ['min-block-size', 'minHeight'], ['min-width', 'minWidth'], ['min-inline-size', 'minWidth'], ['max-height', 'maxHeight'], ['max-block-size', 'maxHeight'], ['max-width', 'maxWidth'], ['max-inline-size', 'maxWidth']];
/* Every size a part may state, with the properties that write it, the logical one first: each side alone, least and most. */
export const SIZE_CSS = Object.fromEntries(['', 'min', 'max'].flatMap((m) => [['width', 'inline-size'], ['height', 'block-size']].map(([side, logical]) =>
  [m ? m + side[0].toUpperCase() + side.slice(1) : side, [logical, side].map((p) => (m ? `${m}-${p}` : p))])));
/* A size's field on the other axis: what the wrapper of a part turned a quarter has as its height is the part's width. */
export const otherAxis = (field) => field.replace(/width|height/i, (w) => ({ width: 'height', height: 'width', Width: 'Height', Height: 'Width' })[w]);

/* The selector endings that size a box only while it holds no element: to-code's EMPTY_ONLY, its child-only spelling,
   and :empty (no text either, which a box a boolean empties holds none of). */
export const EMPTY_FORMS = [EMPTY_ONLY, ':not(:has(> *))', ':empty'];

/* The sizes the page's stylesheets give box `n` only while it holds no element (rules whose selector ends in one of
   `forms`, EMPTY_FORMS, on this box itself: the part before it matches `n` and ends in no combinator), read off the
   sheets, so nothing on the page moves. By field (`min` naming each field's properties): its value as written (`raw`)
   and the length it comes to (`resolved`, px: a var() taken from the empty-only rules' own custom properties, then the
   box's, then its fallback; a calc() of px and rem summed), null where none. Nested rules are read with `&` resolved;
   media and supports conditions where they hold; @import's sheets where readable; layers by sheet order. `said`: what
   it could not weigh, as lines (a rule in a container query, not evaluated here; an unreadable @import or, with `n` null, stylesheet; two rules
   giving one field different values across layers or with !important, none taken; among the rest the most specific,
   then the last, wins; a value
   that comes to no length). `matched`: the selectors that held. `hiddenAll`: every element `n` holds is drawn as none
   (display: none), so the rule does not apply though the box draws nothing. With `n` null, `rules`: every empty-only
   selector the sheets hold (`sel`), and whether the component (the element `within` selects) or an element in it is the box it names (`present`). `seen`: the selectors whose box is `n`, taken or not (an :empty on a box holding text beside its elements is not: said). Runs in the page (passed as source); tested by test-from-code-capabilities.mjs, test-from-code-emptied.mjs and test-from-code-text.mjs. */
export const emptyRuleSource = () => `(n, forms, min, within) => (${emptyRuleOf})(n, forms, min, within ?? null, ${JSON.stringify(UNSIZED)}, ${selectorsOf}, ${sheetOff})`;
function emptyRuleOf(n, forms, min, within = null, unsized = UNSIZED, selectors = selectorsOf, off = sheetOff) {
  const { split, heavier, weightOf } = selectors();
  const said = [], hits = [], rules = [], seen = [], registered = [], written = [], scope = within && document.querySelector(within);
  const ending = (s) => forms.find((f) => s.endsWith(f));
  const holdsEmpty = (r) => (r.selectorText && split(r.selectorText).some(ending)) || [...(r.cssRules || [])].some(holdsEmpty);
  // (whether a rule in it styles the component or an element inside it, a pseudo-element's by the element it is on)
  const styles = (r) => (r.selectorText && !!scope && split(r.selectorText.replace(/::[\w-]+(\([^)]*\))?/g, '')).some((q) => { try { return scope.matches(q || '*') || !!scope.querySelector(q || '*'); } catch { return false; } })) || [...(r.cssRules || [])].some(styles);
  const visit = (list, parent, layer) => { for (const r of list) {
    const kind = r.constructor && r.constructor.name;
    if (kind === 'CSSImportRule') {
      if (off(r) || (r.styleSheet && off(r.styleSheet))) continue;
      let inner = null; try { inner = r.styleSheet && r.styleSheet.cssRules; } catch { /* another origin */ }
      if (!inner) said.push(`@import ${r.href}: its sheet not readable here, its rules not read`);
      else visit(inner, parent, r.layerName ?? layer);
      continue;
    }
    if (kind === 'CSSContainerRule') { if (holdsEmpty(r)) said.push(`@container ${r.conditionText}: a rule sized while empty inside it, not evaluated here, not read`); else if (!n && styles(r)) said.push(`@container ${r.conditionText}: its rules hold by a container's size, not evaluated here: read at the size drawn alone`); continue; }
    if (kind === 'CSSMediaRule') { if (matchMedia(r.media.mediaText).matches) visit(r.cssRules, parent, layer); continue; }
    if (kind === 'CSSSupportsRule') { if (CSS.supports(r.conditionText)) visit(r.cssRules, parent, layer); continue; }
    if (kind === 'CSSLayerBlockRule') { visit(r.cssRules, parent, r.name || '(anonymous layer)'); continue; }
    if (kind === 'CSSPropertyRule') { if (!n) registered.push(r); continue; }
    if (!r.selectorText) { if (r.cssRules) visit(r.cssRules, parent, layer); continue; }
    if (!n && r.style && r.style.cssText) written.push(r);
    // (a nested rule: `&` the rule it sits in, else a descendant of it)
    const own = split(r.selectorText).map((x) => (parent == null ? x : x.includes('&') ? x.replace(/&/g, `:is(${parent})`) : `:is(${parent}) ${x}`));
    // (words selected are drawn in no reading, and the contract holds no such state)
    if (!n) for (const x of own) if (/::(-moz-)?selection$/.test(x) && styles({ selectorText: x })) said.push(`${x}: how selected words look, which the contract has no word for`);
    const held = [];
    for (const x of own) {
      const f = ending(x); if (!f) continue;
      const pre = x.slice(0, -f.length);
      // (one ending in a combinator or space sizes a box below another, never this one)
      if (/[\s>+~]$/.test(pre)) continue;
      if (!n) { let present = false; try { present = !!scope && (scope.matches(pre || '*') || !!scope.querySelector(pre || '*')); } catch { /* said when matched */ } rules.push({ sel: x, present }); continue; }
      let hit = false; try { hit = n.matches(pre || '*'); } catch { said.push(`${x}: a selector this browser cannot match, not read`); }
      if (!hit) continue;
      seen.push(x);
      // (:empty holds on no text either: where the box holds text beside its elements, emptied of them it is still not empty)
      if (f === ':empty' && [...n.childNodes].some((c) => c.nodeType !== 1 && c.nodeType !== 8)) { held.push(`${x}: :empty never holds on this box, which holds text beside its elements; not read`); continue; }
      // (of a list's selectors that hold, the most specific gives the rule its weight: Selectors 4 §17)
      const weight = weightOf(x), was = hits[hits.length - 1];
      if (was && was.rule === r) { if (heavier(weight, was.weight) > 0) Object.assign(was, { sel: x, weight }); } else hits.push({ rule: r, style: r.style, sel: x, layer, weight });
    }
    // (said only where no other selector of its list gives the rule to this box)
    if (!hits.length || hits[hits.length - 1].rule !== r) said.push(...held);
    if (r.cssRules && r.cssRules.length) visit(r.cssRules, own.join(', '), layer);
  } };
  for (const sheet of document.styleSheets) { if (off(sheet)) continue; let list = null; try { list = sheet.cssRules; } catch { /* another origin's: said once, where no box is asked of */ if (!n) said.push(`${sheet.href}: a stylesheet not readable here, its rules not read`); } if (list) visit(list, null, null); }
  // (what a custom property the component's rules reach, itself or through another, is registered as or holds that no
  // field does: its @property, css-properties-values-api-1 §2; a time or an easing, css-values-4 §7.2, css-easing-2 §2)
  if (!n) {
    const DEF = /(?:^|[;\s])(--[\w-]+)\s*:\s*([^;]*)/g, TIME = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)m?s$/i, EASE = /^(?:(?:cubic-bezier|linear|steps)\(.*\)|ease(?:-in)?(?:-out)?|step-(?:start|end))$/i;
    // (css-color-5 §2 and §4: a mix, a relative colour; a token's own, Figma's VariableComposedColor, not a paint's opacity: mixRead)
    const MADE = /^(?:color-mix\(|[a-z]+\(\s*from\s)/i, kindOf = (v) => (TIME.test(v) ? 'a time' : EASE.test(v) ? 'an easing' : MADE.test(v) ? 'a colour made from another' : null);
    const held = new Map();
    for (const r of written) for (const [, p, v] of r.style.cssText.matchAll(DEF)) { if (!held.has(p)) held.set(p, new Set()); held.get(p).add(v.trim()); }
    if (registered.length || [...held.values()].some((vs) => [...vs].some(kindOf))) {
      const names = (t) => [...t.matchAll(/var\(\s*(--[\w-]+)/gi)].map((m) => m[1]), reached = new Set(written.filter(styles).flatMap((r) => names(r.style.cssText)));
      for (const p of reached) for (const v of held.get(p) || []) for (const q of names(v)) reached.add(q);
      for (const r of registered) if (reached.has(r.name)) said.push(`${r.cssText}: its registration, which the contract has no word for`);
      for (const p of reached) for (const v of held.get(p) || []) { const what = kindOf(v); if (what) said.push(`${p}: ${v}: ${what}, which the contract has no word for${MADE.test(v) ? ': read as the token, at the colour it makes' : ''}`); }
    }
  }
  if (!n) return { rules, said };
  // (custom properties the empty-only rules set: a var() they name resolves there first, as the box empty would)
  const custom = {};
  for (const h of hits) for (const p of h.style) if (p.startsWith('--')) custom[p] = h.style.getPropertyValue(p).trim();
  // (the root's font size as the page computes it, for a rem; none readable, no rem is read: never 16 taken for it)
  const rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || null;
  const resolve = (v, depth = 0) => {
    if (v == null || depth > 8) return null;
    let out = '', at = 0;
    for (let i = v.indexOf('var('); i >= 0; i = v.indexOf('var(', at)) {
      let d = 0, j = i + 3; for (; j < v.length; j++) { if (v[j] === '(') d++; else if (v[j] === ')' && --d === 0) break; }
      const body = v.slice(i + 4, j), comma = split(body), name = comma[0].trim(), fb = body.includes(',') ? body.slice(body.indexOf(',') + 1).trim() : null;
      const got = custom[name] ?? (getComputedStyle(n).getPropertyValue(name).trim() || null);
      const r = got != null ? resolve(got, depth + 1) : fb != null ? resolve(fb, depth + 1) : null;
      if (r == null) return null;
      out += v.slice(at, i) + r; at = j + 1;
    }
    return out + v.slice(at);
  };
  const toPx = (v) => {
    // (a number as rules.mjs NUMBER reads one, its exponent too: this runs in the page, which imports nothing)
    const t = (v || '').trim(), m = /^([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(px|rem)$/.exec(t);
    if (m && m[2] === 'rem' && !rootPx) return null;
    if (m) return `${+(+m[1] * (m[2] === 'rem' ? rootPx : 1)).toFixed(2)}px`;
    if (!/^calc\(/.test(t) || (/rem\b/.test(t) && !rootPx)) return null;
    try { return `${+CSSNumericValue.parse(t.replace(/(?<![\w.])(-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)rem\b/g, (_, x) => `${+x * rootPx}px`)).to('px').value.toFixed(2)}px`; } catch { return null; }
  };
  const sides = {};
  for (const [side, props] of Object.entries(min)) {
    const given = hits.flatMap((h) => props.map((p) => [h.style.getPropertyValue(p).trim(), h.style.getPropertyPriority(p)]).filter(([raw]) => raw).map(([raw, important]) => ({ raw, important, layer: h.layer, weight: h.weight })));
    if (!given.length) continue;
    // (several rules giving it different values: the cascade's winner (CSS Cascade 5 §6.1) where only specificity and
    // order of appearance part them, the most specific, the last in sheet order among equals (hits come in that order);
    // across layers or with !important, not weighed here, so none is taken: said, and the field left unread)
    let last = given[given.length - 1];
    if (new Set(given.map((g) => g.raw)).size > 1) {
      if (given.some((g) => g.important || g.layer !== given[0].layer)) { said.push(`${side}: ${given.length} rules give it while empty (${given.map((g) => g.raw).join(', ')}) across layers or !important: which wins is not weighed, so none is read`); continue; }
      last = given.reduce((m, g) => (heavier(g.weight, m.weight) >= 0 ? g : m));
    }
    // (rolled back to another origin's or layer's value, which is not weighed here: said, never taken for none)
    if (/^revert(-layer)?$/i.test(last.raw)) { said.push(`${side}: written ${last.raw} while empty, which gives it back to a rule not weighed here: not read`); continue; }
    // (a winner that gives it no size, unset or auto: the box keeps none while empty)
    if (unsized.includes(String(last.raw).trim().toLowerCase())) continue;
    const resolved = toPx(resolve(last.raw));
    if (!resolved) said.push(`${side}: written ${last.raw} while empty, which comes to no length here: not read`);
    sides[side] = { raw: last.raw, resolved };
  }
  const kids = [...n.children];
  return { sides, said, matched: hits.map((h) => h.sel), seen, hiddenAll: kids.length > 0 && kids.every((k) => getComputedStyle(k).display === 'none') };
}

export function insetsIn(doc, unturnSrc, turnSrc, laidSrc) {
  const { restore } = new Function(`return ${unturnSrc}`)()(doc.documentElement), turnOf = new Function(`return ${turnSrc}`)(), [laid, laidRect] = new Function(`return ${laidSrc}`)();
  // (where each is laid out, its parent too: laidOutRect; one with no box laid out says no inset, left out)
  const rectOf = (n) => laidRect(n, getComputedStyle, laid);
  // (each text as wide as its words is laid out at the whole px Figma stores it at, its advance rounded up, a last letter's
  // spacing left out (figma-fact:auto-width-text-rounds-up), and the browser's own layout then says where every box beside
  // or around it sits: no room is worked out here, and a gap, a missing letter or another size still moves it. A text is one
  // where its box is as wide as max-content on its own; one wrapped, cut, filling or given a width is wider or narrower and
  // keeps it, as does an inline one, which takes no width)
  const texts = [...doc.querySelectorAll('[data-contract-id], [data-contract-id] *')].filter((n) => !n.children.length && n.textContent.trim()), styled = texts.map((n) => n.getAttribute('style'));
  // (set before it is removed: Chrome leaves style="" where a style written by script alone is removed)
  const back = (n, i) => { n.setAttribute('style', styled[i] ?? ''); if (styled[i] === null) n.removeAttribute('style'); };
  const put = (n, o) => { for (const [k, v] of Object.entries(o)) n.style.setProperty(k, v, 'important'); };
  // (each stays without its transition until all is put back and laid out: one let run would move the widths being read, and the page after)
  const still = (n, i) => { back(n, i); put(n, { transition: 'none' }); };
  const widths = () => texts.map((n) => parseFloat(getComputedStyle(n).width));
  const places = () => new Map([...doc.querySelectorAll('[data-contract-id]')].flatMap((n) => {
    // (a part turned in a wrapper that is a box: the wrapper's, the box its parent lays out or places, to-code turnedParts)
    const tn = turnOf(n, getComputedStyle), r = rectOf(tn.flow), p = rectOf(tn.frame), q = (v) => +v.toFixed(2);
    return r && p ? [[n.getAttribute('data-contract-id'), { x: q(r.left - p.left), y: q(r.top - p.top), end: q(p.right - r.right), bottom: q(p.bottom - r.bottom) }]] : [];
  }));
  try {
    const own = widths();
    texts.forEach((n) => put(n, { transition: 'none' }));
    // (where each sits on the page as drawn, said as `drawn` where the whole px move it: centredEdges)
    const drawn = places();
    for (const n of texts) put(n, { transition: 'none', flex: 'none', 'min-width': '0', 'max-width': 'none', width: 'max-content' });
    const most = widths();
    texts.forEach(still);
    texts.forEach((n, i) => {
      if (!(own[i] > 0) || Math.abs(own[i] - most[i]) > 0.02) return;
      // (what a border-box width holds beside its content: https://www.w3.org/TR/css-sizing-3/#box-sizing)
      const s = getComputedStyle(n), side = s.boxSizing === 'border-box' ? ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((t, k) => t + (parseFloat(s[k]) || 0), 0) : 0;
      put(n, { transition: 'none', width: `${Math.ceil(+(own[i] - side - (parseFloat(s.letterSpacing) || 0)).toFixed(4)) + side}px` });
    });
    return Object.fromEntries([...places()].map(([id, at]) => {
      const was = drawn.get(id);
      return [id, was && Object.keys(at).some((k) => at[k] !== was[k]) ? { ...at, drawn: was } : at];
    }));
  } finally { texts.forEach(still); widths(); texts.forEach(back); restore(); }
}

/* Whether an absolutely placed box's written size leaves it to shrink to fit (css2 §10.3.7): none written, auto or a
   content keyword, or a CSS-wide keyword that takes the size back to auto (a variant's `unset` over the base's length,
   a label that hugs once it floats). Tested by test-from-code-layers.mjs. */
export const autoSized = (v) => !String(v ?? '').trim() || AUTO_SIZE(v);
/* Whether a size as written is `fit-content`: the box as long as what it holds asks for, up to the room it has, which Figma
   says as hug and to-code writes for it. Tested by test-from-code.mjs. */
export const saysFit = (v) => /^fit-content$/i.test(String(v ?? '').trim());
const AUTO_SIZE = cssWide(['auto', 'fit-content', 'max-content', 'min-content'], ['inherit']);

/* Whether the declarations (`pos`, as declared) centre an absolutely placed box on `axis` (horizontal or vertical), as
   CSS states it: its near inset at 50% or round(50%, 1px), or kept off it by a length (rules.mjs centredInset), with a translate of -50% on that axis, on the inline one -50% by the direction's sign (rules.mjs CENTRE_SHIFT) too (the `translate`
   property, or a transform that is one translate), whose centre stays at the parent's middle at any size; or both insets
   set with both margins on that axis auto, which CSS centres between them (CSS 2.1 §10.3.7, https://www.w3.org/TR/CSS21/visudet.html#abs-non-replaced-width:
   "solve the equation under the extra constraint that the two margins get equal values, unless this would make them
   negative", and §10.6.4 for top and bottom; a box wider than the room is not centred, and the caller holds it to the
   middle it measured). Never a box that merely sits at the middle (a translate of another length, any other transform),
   nor one at its static position (no inset), which its parent's alignment places and this does not read; and none where
   the physical and logical spellings of an inset or margin both say it, differently: which wins is the cascade's, not
   weighed here. Tested by test-from-code-layers.mjs and test-from-code-rules.mjs. */
const NO_PIN = cssWide(['auto']);
export function statedCentre(pos, axis) {
  const h = axis === 'horizontal', sv = (v) => String(v ?? '').trim();
  const set = (v) => !!sv(v) && !NO_PIN(v);
  const words = (v) => sv(v).split(/\s+(?![^(]*\))/).filter(Boolean);
  const iv = words(pos.inset);
  // (the inset shorthand's top, right, bottom, left, as CSS expands one to four values)
  const side = (i) => (iv.length ? iv[[[0, 0, 0, 0], [0, 1, 0, 1], [0, 1, 2, 1], [0, 1, 2, 3]][iv.length - 1][i]] : null);
  // (the one value an edge is said by: two that differ, the cascade's to settle, are no statement here)
  const pickBy = (ok) => (...vs) => { const said = [...new Set(vs.filter(ok).map(sv))]; return said.length === 1 ? said[0] : said.length ? undefined : null; };
  const pick = pickBy(set), margin = pickBy((v) => !!sv(v));
  const near = h ? pick(pos['inset-inline-start'], pos.left, side(3)) : pick(pos['inset-block-start'], pos.top, side(0));
  const far = h ? pick(pos['inset-inline-end'], pos.right, side(1)) : pick(pos['inset-block-end'], pos.bottom, side(2));
  // (the translate on the axis: the property's x or y, its y 0 where unsaid; else a transform that is one translate)
  let shift = null;
  const tr = sv(pos.translate);
  if (tr && tr !== 'none') { const [x, y = '0'] = topWords(tr); shift = h ? x : y; }
  else { const one = /^translate(X|Y)?\(([^)]*)\)$/i.exec(sv(pos.transform)); if (one) { const [x, y = '0'] = one[1] ? (one[1].toUpperCase() === 'X' ? [one[2], '0'] : ['0', one[2]]) : one[2].split(/\s*,\s*/); shift = h ? x : y; } }
  if (near === undefined || far === undefined) return false;
  if (near && centredInset(near) && centredShift(shift, h)) return true;
  // (the margins on the axis: each longhand, physical or logical, else the axis's shorthand, else margin's own)
  const mw = words(pos.margin), mside = (i) => (mw.length ? mw[[[0, 0, 0, 0], [0, 1, 0, 1], [0, 1, 2, 1], [0, 1, 2, 3]][mw.length - 1][i]] : null);
  const ax = words(h ? pos['margin-inline'] : pos['margin-block']);
  const m1 = h ? margin(pos['margin-inline-start'], pos['margin-left'], ax[0], mside(3)) : margin(pos['margin-block-start'], pos['margin-top'], ax[0], mside(0));
  const m2 = h ? margin(pos['margin-inline-end'], pos['margin-right'], ax[1] || ax[0], mside(1)) : margin(pos['margin-block-end'], pos['margin-bottom'], ax[1] || ax[0], mside(2));
  return !!(near && far && m1 === 'auto' && m2 === 'auto');
}

/* Whether a part placed out of the flow says so (`position: absolute`), as derive says it: only where its parent lays out
   its children (an auto layout), the part taken out of it; in a frame of no auto layout every part is at its point and
   the design writes no position. A placed component's parent is laid out as its main's root says (`layoutOf`); one the
   library does not hold (`mainOf` none) is taken to lay out, as before. Tested by test-from-code-layers.mjs. */
export function outOfFlowIn(up, layoutOf = (u) => u.layout, mainOf = null) {
  if (!up) return true;
  if (up.kind === 'instance' && !(mainOf && mainOf(up))) return true;
  const l = layoutOf(up);
  return !!(l && l.direction);
}

/* A part turned (CSS rotate, or a transform that only turns and moves it) is measured as laid out, in its parent's axes as
   Figma measures a rotated layer, never the page's, where a quarter turn swaps x and y: each turn set aside while the
   boxes are measured, then put back. Its degrees are Figma's, counter-clockwise from -180 to 180 (css.mjs writes rotation as rotate: -<n>deg; a
   transform's turn read the same way). A mirror is set aside with it, as Figma measures a flipped layer's children in its
   own axes (a glyph 11.14 from the left of a flipped frame is 11.14 from its left, never from its right): which way each
   was mirrored kept (`mirrors`, 'x' or 'y'), since its style says none while it is set aside. Runs in the page (passed as
   source); tested by test-from-code-emptied.mjs. An animation that never ends (a spinner's turn, a shimmer's fade) is set aside
   first and put back with the rest: left running, each read sampled another angle and each became a row (settled()
   leaves such animations running); paused at its first keyframe, a fade would read that keyframe's opacity. Set aside,
   the element reads as its own style, as the design draws it still. */
export function unturn(root) {
  const endless = (root.ownerDocument || root).getAnimations().filter((a) => a.effect && a.effect.getComputedTiming().iterations === Infinity && a.playState !== 'idle');
  for (const a of endless) a.cancel();
  const deg = (v) => { const m = /^(?:z\s+|0\s+0\s+1\s+)?(-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(deg|turn|rad|grad)$/.exec(String(v || '').trim()); return m ? +m[1] * { deg: 1, turn: 360, rad: 180 / Math.PI, grad: 0.9 }[m[2]] : 0; };
  const turned = new Map(), mirrors = new Map(), back = [];
  for (const n of [root, ...root.querySelectorAll('*')]) {
    const s = getComputedStyle(n), r = deg(s.rotate);
    const m = /^matrix\(([^)]+)\)$/.exec(s.transform || ''), [a, b, c, d, tx, ty] = m ? m[1].split(',').map(Number) : [];
    // (a turn and a move only: a scale is left as it is; a matrix that turns by no angle is read as mirrors, below)
    const flat = !!m && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6;
    const spun = !!m && !flat && Math.abs(a - d) < 1e-6 && Math.abs(b + c) < 1e-6 && Math.abs(a * a + b * b - 1) < 1e-4;
    // (mirrors: `scale` with a side below 0, a matrix that flips an axis; composed per axis, so two on one axis are none
    // and one on each is a half turn)
    const sc = String(s.scale || 'none').trim().split(/\s+/).map(Number), [sx, sy = sx] = isNaN(sc[0]) ? [1, 1] : sc;
    const ma = flat ? a : 1, md = flat ? d : 1;
    const fx = (sx < 0) !== (ma < 0), fy = (sy < 0) !== (md < 0), half = fx && fy;
    const flips = sx < 0 || sy < 0 || ma < 0 || md < 0;
    if (!r && !spun && !flips) continue;
    back.push([n, n.style.cssText]);
    // (no transition either, or a turn set aside would still be easing out when the boxes are measured)
    n.style.setProperty('transition', 'none', 'important');
    if (r) n.style.setProperty('rotate', 'none', 'important');
    if (spun) n.style.setProperty('transform', `translate(${tx}px, ${ty}px)`, 'important');
    if (flips) {
      // (set aside where it showed: a mirror about an origin off the box's middle moves the box, so the box stays where
      // the mirror drew it, as the design measures a flipped layer by what shows: the shift measured, on a box not turned)
      const was = !r && !spun && (fx || fy) ? n.getBoundingClientRect() : null;
      if (sx < 0 || sy < 0) n.style.setProperty('scale', `${Math.abs(sx)} ${Math.abs(sy)}`, 'important');
      if (flat && (ma < 0 || md < 0)) n.style.setProperty('transform', `translate(${tx}px, ${ty}px) scale(${Math.abs(a)}, ${Math.abs(d)})`, 'important');
      if (was) {
        const now = n.getBoundingClientRect(), dx = was.left - now.left, dy = was.top - now.top;
        // (on top of its own move as computed, a share of its box or a calc() kept whole, and its z: each part split at
        // the top level, never inside a calc's parentheses)
        const parts = [], tr = String(s.translate || 'none');
        if (tr !== 'none') { let depth = 0, cur = ''; for (const ch of tr) { if (ch === '(') depth++; if (ch === ')') depth--; if (/\s/.test(ch) && !depth) { if (cur) parts.push(cur); cur = ''; } else cur += ch; } if (cur) parts.push(cur); }
        const [x0 = '0px', y0 = '0px', z0] = parts;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) n.style.setProperty('translate', `calc(${x0} + ${dx}px) calc(${y0} + ${dy}px)${z0 ? ` ${z0}` : ''}`, 'important');
      }
      if (fx !== fy) mirrors.set(n, fx ? 'x' : 'y');
    }
    if (!r && !spun && !half) continue;
    // (clockwise as CSS turns; Figma's turn is the other way, its negative, from -180 to 180)
    const cw = r + (spun ? Math.atan2(b, a) * 180 / Math.PI : 0) + (half ? 180 : 0), fig = ((-cw % 360) + 540) % 360 - 180;
    const all = +(Math.abs(fig + 180) < 1e-9 ? 180 : fig).toFixed(2);
    if (all) turned.set(n, all);
  }
  return { turned, mirrors, restore: () => { for (const [n, css] of back) n.style.cssText = css; for (const a of endless) a.play(); } };
}

/** The states the code forces (pseudo classes) and those it sets as a prop, read back as one interaction prop, named as
 * the design names its interaction axis: a library's `state` as much as the house's State (2026-11-26). In the order the
 * code's own mapping lists its state axis (`axes`, the mapping's: the one axis whose options say a pseudo class), where
 * it lists every state read: to-markup writes the axis in the design's order, so the order is read, never taken from
 * the design (2026-12-11); else rest, the forced states, then those set. Asked only of the toolkit's own markup (the
 * self legs): a project's hand-kept mapping may list its states in another order than its design, which the land's
 * readings gate showed moving a project's every browser reading by two guessed fields; left as it was there. */
export function stateProp(forced, setStates, design, axes = null) {
  const figma = design && (Object.values(design.props || {}).find((q) => q.role === 'interaction') || {}).figma, rest = restOf(design);
  let values = [rest, ...forced, ...setStates];
  const listed = Object.values(axes || {}).filter((o) => o && typeof o === 'object' && Object.values(o).some((x) => x && typeof x === 'object' && x.pseudo));
  if (listed.length === 1) {
    const words = Object.keys(listed[0]).map((w) => kebab(w)), at = (v) => words.indexOf(kebab(String(v)));
    if (values.every((v) => at(v) >= 0)) values = [...values].sort((a, b) => at(a) - at(b));
  }
  return { type: 'enum', values, default: rest, role: 'interaction', pointer: forced, code: '__state', ...(figma && { figma }) };
}
/** The word the read-back interaction prop says rest by: `rest`, but where the design has a state of that name that is not
 * its rest (a message's `rest` beside its `default`), the design's own rest, so that state is read as itself, never as rest. */
export function restOf(design) {
  const p = design && Object.values(design.props || {}).find((q) => q.role === 'interaction');
  return p && p.default !== 'rest' && (p.values || []).includes('rest') ? p.default : 'rest';
}
/** Whether the design's layer `k`, under `under` inside the instance of `fc` it places at `at`, is the one `fc`'s instance
 * prop `prop` (its Figma name) swaps there: Figma names a swapped layer after the component swapped in, so its id says
 * nothing, and the design's withKeys say it. At some combination (the base, or a variant's own placement, its sets over
 * its adds over the base) the placement is `fc`'s component and its withKeys give `prop`, by one entry of that bare name,
 * the key `k` holds there; at none is that key given to another instance prop of `fc`; and `k` is an instance directly
 * under `under` (the placement or a layer inside it), the one layer there holding that key. None recorded, two entries of one name, or two props given the
 * key, says no. Tested by test-from-code.mjs. */
export function swapLayerOf(design, at, k, fc, prop, under) {
  const base = design.anatomy || {}, vs = design.variants || [];
  const of = (v, el, f) => (v && `${el}.${f}` in (v.set || {}) ? setValue(v.set[`${el}.${f}`]) : v && (v.add || {})[el] ? v.add[el][f] : base[el] && base[el][f]);
  const there = (v, el) => !!(base[el] || (v && (v.add || {})[el]));
  const names = Object.values(fc.props || {}).filter((p) => p && p.type === 'instance' && p.figma).map((p) => p.figma);
  if (!names.includes(prop) || (under !== at && !String(under).startsWith(`${at}/`))) return false;
  const given = (wk, f, key) => { const xs = Object.keys(wk || {}).filter((y) => isProp(y, f, figmaNames(fc.props), true)); return xs.length === 1 && wk[xs[0]] === key; };
  const combos = [null, ...vs].filter((v) => there(v, at) && there(v, k));
  const hits = combos.map((v) => {
    const key = of(v, k, 'key'), wk = of(v, at, 'withKeys');
    if (of(v, k, 'kind') !== 'instance' || !key || of(v, k, 'parent') !== under || of(v, at, 'component') !== fc.component) return null;
    const layers = new Set([...Object.keys(base), ...Object.keys((v && v.add) || {})]);
    if ([...layers].filter((x) => there(v, x) && of(v, x, 'parent') === under && of(v, x, 'key') === key).length !== 1) return null;
    return { mine: given(wk, prop, key), other: names.some((f) => f !== prop && given(wk, f, key)) };
  });
  return hits.some((h) => h && h.mine) && !hits.some((h) => h && h.other);
}
/** A slot's state in a placed instance: whether its layer `l` is drawn at the props read, asked here alone. `placed`:
 * whether `fc` draws it at the props `w` with its booleans on.
 * - 'elsewhere': it is not, whatever they read: another size's layer.
 * - 'on': its booleans read on, or it has none on a page that draws each empty slot's placeholder (`emptyDrawn`).
 * - 'off': one reads off and its layer is found hidden (`shown`, shownState's answers by boolean), on such a page.
 * - 'untold': one reads off on a page made by hand, which may hide a placeholder or leave it out as it draws the content
 *   passed in its place, or draw that content as another's beside a slot it hides: it does not state which.
 * - 'unread': either way and nothing against it: a boolean not read, a slot with none on a page made by hand, or one
 *   whose layer is gone on a page that draws every empty slot, which how many are drawn there then says (slotPlace).
 * Tested by test-from-code.mjs. */
export function slotState(fc, l, w, shown, placed, emptyDrawn) {
  if (!placed) return 'elsewhere';
  const by = Object.values(fc.props || {}).filter((p) => p.type === 'boolean' && p.figma && (p.shows || []).includes(l)), says = by.map((p) => String((w || {})[p.figma]));
  if (says.every((v) => v === 'true')) return by.length || emptyDrawn ? 'on' : 'unread';
  if (!says.includes('false')) return 'unread';
  if (!emptyDrawn) return 'untold';
  return by.some((p) => (shown || {})[p.figma] === false) ? 'off' : 'unread';
}
/** Which of the read layers (`raw`, in the page's order) stands in the place of the layer `sp` a swap of `fc`'s swaps, in
 * its instance `id` at the props `w0`: undefined where it is the one such layer of its box, whose content passedSwaps tells;
 * null where the place cannot be told, false where nothing passed stands there: its own layer does, or it is not drawn at
 * these props. Several in one box (a navigation's header,
 * content and footer slots) are matched by their order, what is left at its default holding its place: a layer found by
 * its own id parts the box, and between two such the rest are matched by how many are drawn. Counted are the slots drawn
 * at these props (`here`), not another size's, by each one's state (slotState): on is drawn, off is not, and one unread
 * may be either, so a slot is given the place that is one in every way as many can be drawn, and null where two ways
 * differ, or where it takes one untold as drawn. A slot alone in its box is undefined unless its state says no (untold,
 * off, or on a page made by hand drawn only at other props: null) or its own layer stands there (false). `emptyDrawn`: a
 * page that draws each empty slot's placeholder (a generated one: to-markup writes every layer that stands). A slot holds
 * one component, a swap's value. `all`: the component's layers at any variant; `shown`: slotState's. Tested by test-from-code.mjs (passedSwaps). */
function slotPlace(fc, all, id, sp, raw, w0, here, emptyDrawn, shown) {
  const boxOf = (l) => (l.includes('/') ? l.slice(0, l.lastIndexOf('/')) : ''), dir = boxOf(sp), under = dir ? `${id}/${dir}` : id, props = Object.values(fc.props || {});
  const slotsOf = (p) => (p.type === 'instance' && p.figma ? p.swaps || [] : []).filter((l) => boxOf(l) === dir && all[l] && all[l].kind === 'instance');
  const slots = new Set(props.flatMap(slotsOf));
  const shows = props.filter((p) => p.type === 'boolean' && p.figma && (p.shows || []).some((l) => slots.has(l)));
  const on = shows.length ? atProps(fc, { ...w0, ...Object.fromEntries(shows.map((p) => [p.figma, true])) }) : here;
  const state = new Map([...slots].map((l) => [l, slotState(fc, l, w0, shown, !!on[l], emptyDrawn)])), mine = state.get(sp);
  const drawn = [...slots].filter((l) => !['elsewhere', 'off'].includes(state.get(l))), one = props.filter((p) => slotsOf(p).length).length === 1;
  if (one || (drawn.length === 1 && drawn[0] === sp)) {
    if (raw.some((e) => e.id === `${id}/${sp}`)) return false;
    if (mine === 'elsewhere' && !emptyDrawn) return drawn.length ? false : null;
    return mine === 'untold' || mine === 'off' ? null : undefined;
  }
  // (none of the box's slots drawn at these props, on a page made by hand: what stands there is no slot's it can tell)
  if (!drawn.includes(sp)) return drawn.length || emptyDrawn ? false : null;
  // (what stands in a slot: an instance, another library's, an icon's mark, or a slot's own layer however it is drawn; the
  // component's own parts are none, kept only to part the box where they are drawn by their own id)
  const layer = (e) => (e.id.startsWith(`${id}/`) ? e.id.slice(id.length + 1) : null);
  const page = raw.filter((e) => e.parent === under && (e.kind === 'instance' || e.foreign || e.asset || slots.has(layer(e)))), at = (l) => page.findIndex((e) => layer(e) === l);
  if (at(sp) >= 0) return false;
  const line = Object.keys(on).filter((l) => drawn.includes(l) || at(l) >= 0).sort((a, b) => (on[a].order ?? 0) - (on[b].order ?? 0)), i = line.indexOf(sp);
  const before = line.slice(0, i).findLast((l) => at(l) >= 0), after = line.slice(i).find((l) => at(l) >= 0);
  const between = (xs, a, b) => xs.slice(a + 1, b < 0 ? undefined : b);
  const open = between(line, line.indexOf(before), line.indexOf(after));
  const there = between(page, at(before), at(after)).filter((e) => !all[layer(e)] || slots.has(layer(e)));
  // (`free`: how many of the slots nothing says are drawn; none or all of them is one way, any other several)
  const maybe = (l) => state.get(l) !== 'on', some = open.filter(maybe), free = there.length - (open.length - some.length);
  if (maybe(sp) && free === 0) return false;
  if (free < 0 || free > some.length || (free > 0 && some.some((l) => state.get(l) === 'untold')) || (maybe(sp) && free < some.length)) return null;
  const ahead = open.slice(0, open.indexOf(sp)), first = ahead.filter(maybe).length;
  if (free > 0 && free < some.length && first > 0 && first < some.length) return null;
  return there[ahead.length - first + (first === some.length ? free : first && free ? first : 0)] || null;
}
/** What a placed component's swap of a drawing (a placeholder in its layer, a picker's options slot, a list item's
 * divider) is given, read from what the page draws there: a component of the library's under the swapped layer's parent
 * in place of the placeholder, or a drawing as the swapped layer itself (its own id, never a sibling drawing in that box,
 * which may be drawn where the swap's layer is hidden; or the layer the design says the prop swaps there, `swapped`,
 * which Figma names after the component swapped in), by the name Figma's swap gives it (its contract's figma.name),
 * else its last name. None where it is the drawing the layer places at the instance's props (`w`, by Figma's names: a
 * variant's own, else the base's). `bySlug` and `byName` find a contract. `untold`
 * collects the swaps whose box holds a component passed that is not known to be theirs, or is no component the library
 * holds, each with the icon marks that stand beside it in a box the swap has alone: a glyph inside it is not their value,
 * such a mark is (swapsRead); `say` is given each of them that may hold it, so the reading
 * says what it leaves out (never one whose own layer stands there, or that is not drawn). `emptyDrawn` and `shown` (what the page draws of
 * each boolean's layer): slotState's. Tested by test-from-code.mjs. */
export function passedSwaps(fc, id, raw, bySlug, byName, w0 = {}, swapped = () => false, untold = new Map(), say = () => {}, emptyDrawn = true, shown = {}) {
  const w = {}, all = { ...(fc.anatomy || {}), ...Object.assign({}, ...(fc.variants || []).map((v) => v.add || {})) }, here = atProps(fc, w0 || {});
  for (const q of Object.values(fc.props || {})) {
    if (q.type !== 'instance' || !q.figma) continue;
    let doubt = false;
    for (const sp of q.swaps || []) {
      const layer = here[sp] || all[sp];
      if (!layer || layer.kind !== 'instance') continue;
      const dir = sp.includes('/') ? sp.slice(0, sp.lastIndexOf('/')) : '', under = dir ? `${id}/${dir}` : id;
      // (never the component's own part beside the swap, at any variant: an app bar's title text beside its thumbnail, by
      // the place it is drawn at, its layer's own id, not by its component, so the same component passed into the swap,
      // Text Large into Image, is still read as the swap's value)
      // (a drawing passed is a value as any component is: a list item's divider, full-width by default, given the
      // middle-inset one; only the drawing the layer places at these props is none, S2 I9), by the name Figma's swap gives
      // it (the walked contract's figma.name, Horizontal/Middle-inset, a group path the last name drops), else its last
      // name; a drawing only as the swapped layer itself, `${id}/${sp}`, or the layer the design says this prop swaps
      // there (`swapped(id, figma, parent)`, swapLayerOf: Figma names a swapped layer after the component swapped in, an icon's
      // iconIcon given Search walked as its search), never another drawing in its box
      const own = new Set(Object.keys(all).filter((k) => k !== sp && all[k] && all[k].kind === 'instance' && (all[k].parent === 'root' ? '' : all[k].parent || '') === dir).map((k) => `${id}/${k}`));
      const fit = raw.filter((e) => e.kind === 'instance' && e.parent === under && e.slug && !own.has(e.id)).map((e) => [e, bySlug(e.slug)]).filter(([e, x]) => x && x.component !== layer.component && (!isDrawing(x) || e.id === `${id}/${sp}` || swapped(e.id, q.figma, under)));
      // (the one known by its own layer, its id or, a drawing's, what the design says swaps there; else by its place)
      const known = fit.find(([e, x]) => e.id === `${id}/${sp}` || isDrawing(x));
      // (content: a library component that is no drawing, or another library's; an icon's mark is a glyph's own)
      const content = (e) => fit.some(([f]) => f === e) || (e.foreign && e.kind !== 'graphic' && !own.has(e.id));
      // (a slot alone in its box holds what stands there where that is one way only: one content, its state not against it)
      const at = known ? undefined : slotPlace(fc, all, id, sp, raw, w0 || {}, here, emptyDrawn, shown), held = raw.filter((e) => e.parent === under && content(e));
      const place = known || at !== undefined || held.length <= 1 ? at : null;
      const m = (known || (place === undefined ? fit[0] : fit.find(([e]) => e === place)))?.[1];
      if (m) w[q.figma] = m.figma && typeof m.figma.name === 'string' ? m.figma.name : String(m.component).split('/').pop();
      // (a slot alone in its box, `undefined`: the one content standing there is its)
      const alone = !known && place === undefined;
      // (an icon's mark standing in that box beside the content, no part of the component's own: the one glyph there that
      // is not the content's)
      const marks = alone ? raw.filter((e) => e.parent === under && e.kind === 'graphic' && e.asset && !own.has(e.id)).map((e) => e.asset) : [];
      if (!m && (place ? content(place) : (place !== undefined || alone) && held.length)) { untold.set(q.figma, marks); if (place !== false) doubt = true; }
    }
    if (doubt && w[q.figma] === undefined) say(q.figma);
  }
  return w;
}
/** The mapping's layers in the order the walk takes them at one combination (`drawn`: the design's anatomy there):
 * shallower first, and of two at one depth, one the design draws here first, so where two layers share an element (a
 * picker's chevron at rest, its clear icon where a value is held) the one drawn here takes it, never the one listed
 * first, and the other, not drawn here, is left out. Named by what the page draws first: where the element's glyph
 * (`glyphs`, by selector: its own icon name, else the first inside it) is among the names one layer of them draws
 * (`names(id)`: its component, its props' words, what is placed inside it), that one takes it, drawn here or not, so a
 * wrong stand-in reads as the layer it is and differs. Tested by test-from-code.mjs. */
export function namedAt(named, drawn, glyphs = {}, names = null) {
  // (the root first at depth 0, as namedLayers orders it: the shallowest layer an element plays names it)
  const depth = (x) => (x[1] === 'root' ? 0 : x[1].split('/').length), low = (v) => String(v).toLowerCase();
  const shared = (x) => named.filter((y) => y[0] === x[0]);
  const fits = (x) => glyphs[x[0]] != null && !!names && names(x[1]).map(low).includes(low(glyphs[x[0]]));
  // (of a shared element: the layers its glyph names, else the ones the design draws here)
  // (several fitting, as a glyph that is the component's own name fits every layer of it: those drawn here, if any)
  const here0 = (y) => drawn && y[1] in drawn;
  // (the root always: it is the element the reading starts from, whatever a combination draws)
  const best = (x) => { const all = shared(x); if (all.length < 2 || x[1] === 'root') return true; let fit = all.filter(fits); if (fit.length > 1 && fit.some(here0)) fit = fit.filter(here0); const pool = fit.length ? fit : all.filter(here0); return !pool.length || pool.includes(x); };
  const here = (x) => (drawn && x[1] in drawn ? 0 : 1);
  return named.filter(best).sort((a, b) => depth(a) - depth(b) || here(a) - here(b));
}
/* The names a layer of the design draws (namedAt's `names`): its component and its last segment, the words its props
   give, and the same of each instance inside it, at any combination. */
export function layerNamesOf(design, id) {
  const all = { ...(design.anatomy || {}), ...Object.assign({}, ...(design.variants || []).map((v) => v.add || {})) }, out = new Set();
  for (const [k, e] of Object.entries(all)) {
    if (!e || (k !== id && !k.startsWith(`${id}/`)) || e.kind !== 'instance') continue;
    if (e.component) { out.add(e.component); out.add(String(e.component).split('/').pop()); }
    for (const v of Object.values(e.with || {})) if (typeof v === 'string') out.add(v);
  }
  return [...out];
}

/* Of the parts of `raw` that compute to clip on both axes or to a scroll, and of a clip's margin, which are the component's
   own word. A browser's sheet scrolls a textarea itself (browser-fact:textarea-scrolls-by-default), and cuts a field, a
   select or a picture, an input's by `!important`, so its author's hidden computes to clip too
   (browser-fact:native-control-overflow-clip-forced). The cut stands where a rule other than the browser's cuts both axes,
   in either word, the scroll where one says how either axis overflows, and the margin line where one writes the margin;
   else each is taken off. A part no selector finds stays as the walk read it. */
export async function ownClips(raw, { authoredWidth, throughInherit, winning, call, tab, styles, styledAt }) {
  const MARGIN = '`overflow-clip-margin';
  for (const e of raw) {
    const asked = e.clipAsked, scrolls = e.scrollAsked, margin = (e.unsaid || []).some((w) => w.startsWith(MARGIN)); delete e.clipAsked; delete e.scrollAsked;
    if (!asked && !scrolls && !margin) continue;
    const at = styledAt(e.id);
    // (asked for its fetch: the element's levels, in `styles` from then on)
    await authoredWidth(tab, at, 'overflow-x', { raw: true, cache: styles });
    const levels = await styles.get(at);
    if (!levels) continue;
    // (a longhand a shorthand's var() leaves empty is the shorthand's)
    const said = (p, ...or) => throughInherit(levels, p, (l) => winning((l || []).filter((r) => !r.ua), [p, ...or], { raw: true })).value;
    // (a var() as the page puts it in, read through a custom property set on the element for the asking)
    const word = async (p, logical) => { const v = said(p, logical, 'overflow'); return v && v.includes('var(') ? call(tab, ([q, x]) => { const n = document.querySelector(q), was = n.getAttribute('style'); n.setAttribute('style', `${was || ''}; --contract-asked: ${x}`); const got = getComputedStyle(n).getPropertyValue('--contract-asked').trim(); if (was === null) n.removeAttribute('style'); else n.setAttribute('style', was); return got; }, [at, v]) : v; };
    if (asked && !e.overflowDirection) {
      const [x, y] = [await word('overflow-x', 'overflow-inline'), await word('overflow-y', 'overflow-block')].map((v) => (v || '').trim().split(/\s+/));
      if (![x[0], y[y.length - 1]].every((v) => /^(hidden|clip)$/.test(v))) delete e.overflow;
    }
    // (no rule but the browser's says how it overflows: the scroll, and the cut that comes with it, are the browser's)
    if (scrolls && said('overflow-x', 'overflow-inline', 'overflow') == null && said('overflow-y', 'overflow-block', 'overflow') == null) { delete e.overflowDirection; delete e.overflow; }
    if (margin && said('overflow-clip-margin') == null) { e.unsaid = e.unsaid.filter((w) => !w.startsWith(MARGIN)); if (!e.unsaid.length) delete e.unsaid; }
  }
}
