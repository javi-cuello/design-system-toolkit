/* What from-code.mjs reads of a look: rings, borders, shadows, corners, and the token or style behind a value.
   Reached through from-code.mjs only. */
import { createRequire } from 'node:module';
import { usedGroups, forField } from '../contract-editor/anatomy.mjs';
import { shadowOrder, parseColour, splitTop, WEIGHTS } from '../parity/values.mjs';
import { cssShadows } from '../parity/external.mjs';
import { kebab } from './layers.mjs';
import { ringOf, pseudoClasses, visibilityName } from './to-code.mjs';
import { CLEARED, UNCLIPPED, fillsFromCss, sameAsRead, typeValue, spacingFromCss, textFromCss, CASE_ROWS, DECORATION_ROWS, firstFamily, NUMBER } from './rules.mjs';
import { perCollection, tokenProperty, collectionSlug } from '../tokens/names.mjs';
import { compareNames } from '../shared/output.mjs';
import { isDeepStrictEqual } from 'node:util';
import { clearValue, atProps, nameInside, changedPaths, variantDefaults, expand, NONE, assistsOf, sameColour } from './from-code-boxes.mjs';
import { keepsName, unsetBy } from './from-code-props.mjs';
import { CSS_WIDE, cssInitial } from '../shared/web-names.mjs';
import cssProperties from './css-properties.json' with { type: 'json' };
const req = createRequire(import.meta.url);

/* Whether a computed box-shadow draws no shadow: none, or only the rings a stroke is drawn in (each layer unblurred, as
   css.mjs writes a stroke; an effect style's shadow blurs). Run in the page too, as its source. */
export function shadowOnlyRings(bs) {
  if (!bs || bs === 'none') return true;
  // (a ring: unblurred, unmoved and spread all round; a side's edge: unblurred, unspread, moved along one axis only)
  return bs.split(/,(?![^(]*\))/).every((l) => {
    const [x, y, blur, spread] = (l.replace(/[a-z-]+\([^)]*\)/g, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px/g) || []).map(parseFloat);
    if (x === undefined || y === undefined || (blur || 0) !== 0) return false;
    return (spread || 0) !== 0 ? x === 0 && y === 0 : (x === 0) !== (y === 0);
  });
}
/* The computed box-shadow's layers left as the effect once its border rings are taken (`isBorder(layer, i)`): `shadow`,
   their text, and `shadowAt`, where each stands among the computed layers (`at`, of `of`), so a layer's colour token is
   read from that layer's own text alone, never a ring's beside it (the carbon slider knob: var(--focus) ring, then an
   inner shadow written #ffffff, 2026-12-18). Null when every layer is a ring. Run in the page too, as its source.
   Tested by test-from-code.mjs. */
export function shadowDrops(layers, isBorder) {
  const at = layers.map((p, i) => i).filter((i) => !isBorder(layers[i], i));
  return at.length ? { shadow: at.map((i) => layers[i]).join(','), shadowAt: { at, of: layers.length } } : null;
}
/* A placed component the page draws no stroke on (no border, ring or outline read: `strokeless`) where its component's
   root has one at its props has had it cleared, as to-code writes a contract's `none` (rules.mjs CLEARED): read back so.
   Its fill likewise. The mark goes from every part. (A colour style code has none of: never read.) */
export function readCleared(anatomy, mains, valueOf = () => undefined, { squared = false } = {}) {
  const { atProps, placedAs, placedMatch, dims, cornered } = req('./derive.cjs');
  const painted = (v) => typeof v === 'string' && v !== CLEARED && !clearValue(v) && !clearValue(valueOf(v));
  // (a layer inside a placed component: that component's part it is drawn as, at the nearest instance's props, by
  // derive's own match, once per instance)
  const partsOf = new Map();
  const partOf = (k) => {
    let hid = null;
    for (let up = (anatomy[k] || {}).parent; up && !hid; up = (anatomy[up] || {}).parent) if ((anatomy[up] || {}).kind === 'instance') hid = up;
    const h = hid && anatomy[hid], m = h && h.component && mains(h.component, h.key);
    if (!m) return null;
    if (!partsOf.has(hid)) { const { M } = placedAs(anatomy, hid, m, mains); partsOf.set(hid, { M, match: placedMatch(M, Object.fromEntries(Object.keys(anatomy).filter((q) => q.startsWith(`${hid}/`)).map((q) => [q.slice(hid.length + 1), anatomy[q]]))) }); }
    const { M, match } = partsOf.get(hid), mk = match[k.slice(hid.length + 1)];
    return mk ? M[mk] : null;
  };
  for (const [k, e] of Object.entries(anatomy)) {
    if (!e || (!e.strokeless && !e.fillless && !e.shadowless && !e.clipless && !e.blendless && !e.opaque && !e.squared)) continue;
    const stroke = !!e.strokeless, fill = !!e.fillless, shade = !!e.shadowless, clip = !!e.clipless, blend = !!e.blendless, opaque = !!e.opaque, square = !!e.squared;
    delete e.strokeless; delete e.fillless; delete e.shadowless; delete e.clipless; delete e.blendless; delete e.opaque; delete e.squared;
    // a layer inside a placed component the page paints clear (`fillless`) where that component's part has a fill: cleared,
    // as to-code writes a contract's background none there (a read-only field's emptied background)
    if (e.kind !== 'instance') { const x = fill && e.background === undefined && !e.paint && partOf(k); if (x && x.kind === e.kind && painted(x.background)) e.background = CLEARED; continue; }
    const m = e.kind === 'instance' && e.component && mains(e.component, e.key), R = m && atProps(m, e.with || {}).root;
    if (stroke && R && R.border && typeof R.border === 'object' && R.border.color != null && e.border === undefined) e.border = CLEARED;
    // (and a fill the page paints clear, `fillless`, where its root has one: cleared too, as to-code writes a contract's
    // background none; never a fill merely left unread)
    if (fill && R && typeof R.background === 'string' && R.background !== CLEARED && !clearValue(valueOf(R.background)) && e.background === undefined) e.background = CLEARED;
    // (and a shadow the page draws none of, `shadowless`, where its root has one; never one with no style, whose values the
    // snapshot never records and no sheet draws: drawing none of it there clears nothing)
    if (shade && R && ((typeof R.shadow === 'string' && R.shadow !== CLEARED && R.shadow !== 'literal') || (R.shadow && Array.isArray(R.shadow.layers))) && e.shadow === undefined) e.shadow = CLEARED;
    // (and a clip the page draws none of, `clipless` (its computed overflow visible), where its root clips: stopped, UNCLIPPED)
    if (clip && R && R.overflow === 'hidden' && e.overflow === undefined) e.overflow = UNCLIPPED;
    // (and a blend the page draws none of, `blendless` (its computed mix-blend-mode normal), where its root has one: set
    // back, CLEARED; `normal` is a group of its own, isolatedBlend's, and computes the same mode set back or not)
    if (blend && R && R.blend && R.blend !== 'normal' && R.blend !== CLEARED && e.blend === undefined) e.blend = CLEARED;
    // (and an opacity the page draws at 1, `opaque`, where its root is below it: set back, said 1, as derive's cleared()
    // says it; the reading records every opacity below 1, so this is no opacity merely unread)
    if (opaque && R && dims(R.opacity) && e.opacity === undefined) e.opacity = 1;
    // (and corners the page computes square, `squared` (cornersOf read none), where its root rounds them: squared off, 0,
    // as derive's cleared() says it and css.mjs writes it, border-radius: 0)
    // (only where the page is the toolkit's own, `squared`, whose sheet writes the placed component's corners on it: a
    // project's own sheet squaring a root the design rounds is no override by this placement)
    if (squared && square && R && cornered(R.radius) && e.radius === undefined) e.radius = 0;
  }
  return anatomy;
}

/* A control a disabled host places (a card's checkbox, a menu item's compact button) takes `disabled` from it in code, so
   it cannot be clicked or focused, and draws no dim of its own: the host's one dim is the only one (code-standard rule
   62). The design cannot draw that state without a second dim, so it places the control at its enabled state. Read so,
   at the enabled one: an instance whose axes its markup says otherwise only for its disabled (`enabledAs`, from-code's
   mark), drawn opaque (`opaque`, its computed opacity 1) and no part of it dimmed where its component's is not, under the
   host's root dimmed by that same dim and nothing between, where `host` (the design's own anatomy at the combination
   read) dims its root to it too and places the control at that enabled state, and whose component draws the two states
   alike but for its root's dim, by the same value. Opacities are compared as values (`valueOf` a token's percentage), so
   a token at 100% dims nothing. Anything else keeps what it was read as: a control dimmed again or inside, one whose
   disabled state draws more than the dim, one under a host not disabled, or dimmed for another reason (a hover's 0.9).
   The mark goes from every part. Changes `anatomy`. */
export function inheritedDisabled(anatomy, mains, host = null, valueOf = () => undefined) {
  const level = (o) => { if (o == null) return 1; if (typeof o === 'number') return o; const v = Number(valueOf(o)); return Number.isFinite(v) ? v / 100 : null; };
  const near = (x, y) => x != null && y != null && Math.abs(x - y) < 0.005;
  const undimmed = (M) => Object.fromEntries(Object.entries(M).map(([k, x]) => { if (k !== 'root') return [k, x]; const { opacity: _, ...r } = x; return [k, r]; }));
  const R = anatomy.root, dim = R ? level(R.opacity) : null, drawn = host && host.root ? level(host.root.opacity) : null;
  for (const [id, e] of Object.entries(anatomy)) {
    if (!e || !e.enabledAs) continue;
    const enabled = e.enabledAs;
    delete e.enabledAs;
    if (e.kind !== 'instance' || !e.opaque || !e.with || !(dim < 1) || !near(dim, drawn)) continue;
    // (the host's root the one dim above it: no layer between dims)
    let between = false;
    for (let up = e.parent; up && up !== 'root' && !between; up = (anatomy[up] || {}).parent) between = !near(level((anatomy[up] || {}).opacity), 1);
    const placed = host[id], m = !between && placed && placed.kind === 'instance' && e.component && mains(e.component, e.key);
    if (!m || !Object.entries(enabled).every(([ax, v]) => (placed.with || {})[ax] === v)) continue;
    const to = { ...e.with, ...enabled }, was = atProps(m, e.with), now = atProps(m, to);
    if (!was.root || !now.root || !near(level(was.root.opacity), dim) || !near(level(now.root.opacity), 1) || !isDeepStrictEqual(undimmed(was), undimmed(now))) continue;
    // (no part of it dimmed where its component's part at the enabled state is not, by the same value)
    const inside = Object.entries(anatomy).filter(([k]) => k.startsWith(`${id}/`));
    if (inside.some(([k, x]) => !near(level(x.opacity), level((now[k.slice(id.length + 1)] || {}).opacity)))) continue;
    e.with = to;
  }
  return anatomy;
}

/* A text's type (typedText) where the code names several styles by one spelling (`named`, namedStyles: a remote
   library's `🌮 Body/M` beside `Body/M`, which the token build writes as one property): of those, the one whose values
   the page draws, as the code's own word and its rendering say it; where none or several of them hold, every style as
   typedText reads it. Tested by test-from-code.mjs. */
export function codeStyled(t, named, styles, opts = {}) {
  if (named.length > 1) { const mine = typedText(t, { ...opts, styles: styles.filter((s) => named.includes(s.name)) }); if (mine.pick.token) return mine; }
  return typedText(t, { ...opts, styles });
}

/* Whether a layer's name in the reading is the design's rather than the markup's (nameInside with the design's names
   against without), inside a placed component: one only the design gives, or the markup's own the design drops. Outside
   one, a name the mapping places is declared (nameInside), never borrowed. A name unsaid is the one its id spells back
   (keepsName, as derive leaves it unsaid): the design's none and the markup's Top spacer at topSpacer are one name. */
export function nameBorrowed(inside, id, markup, names) {
  const said = (n) => (n == null || !keepsName(n, id) ? null : n);
  return !!inside && said(nameInside(inside, id, markup, names)) !== said(nameInside(inside, id, markup, null));
}

/* derive's ownInsides on a reading, tagging what the design's colours decide: a colour on a placed icon kept only where
   the design states one (`coloured`), so one dropped for its silence is the design's, said under design-colour-kept. */
export function colourKept(A, anatomy, mains, opts) {
  const { ownInsides } = req('./derive.cjs');
  const alone = opts.coloured ? JSON.parse(JSON.stringify(anatomy)) : null;
  if (alone) ownInsides(alone, mains, { ...opts, coloured: null });
  ownInsides(anatomy, mains, opts);
  if (alone) A.add('design-colour-kept', ...changedPaths(alone, JSON.parse(JSON.stringify(anatomy))).map((q) => `anatomy.${q}`));
  return anatomy;
}

export function layerNames(ids, design, drawnFrom = null) {
  const c = drawnFrom || design;
  if (!c) return null;
  const at = (id) => (c.anatomy || {})[id] || (c.variants || []).map((v) => (v.add || {})[id]).find(Boolean) || {};
  return Object.fromEntries(ids.map((id) => [id, at(id).name ?? null]));
}

/* The layer a design draws as box `id`'s focus ring, which code draws as that box's outline (to-code's ringOf, the one
   rule): its key and name, so a ring read back from an outline is the design's own layer (a library's `focusBorder`),
   and a synthesised `<id>/focusRing` only where the design has none. For a render (`when`, the design's props) it is
   the outline to-code draws there: of the layers its expanded anatomy holds that ringOf takes for this box, the last,
   whose outline to-code writes over the others' (a {focus, invalid} render's error stroke over the ring {focus} adds).
   With no render, or none there, the one most focus variants add, then the broadest of them's (fewest props in its
   `when`). A design layer the reading already holds (code drew it as a box of its own) is not taken twice. Only a layer
   a variant adds is found, as ringOf finds one: a ring kept in the base anatomy and shown by a variant's `set` is not,
   and stays a focusRing. `settings`: the library's, as to-code writes under them (the house's unless given).
   Tested by test-from-code.mjs. */
export function ringKeyOf(design, id, taken = {}, when = null, settings = undefined) {
  const own = `${id === 'root' ? '' : `${id}/`}focusRing`;
  if (!design || !design.props) return { key: own };
  const named = ([k, e]) => ({ key: k, ...(e.name && { name: e.name }) });
  if (when) {
    const w = { ...variantDefaults(design), ...when }, a = expand(design, w);
    const here = Object.entries(a).filter(([k, e]) => e && e.parent === id && !(k in taken) && ringOf(design, w, k, e, a, settings));
    if (here.length) return named(here[here.length - 1]);
  }
  const hits = new Map(); // key → { name, n: focus variants adding it, keys: the fewest props a variant adding it names }
  for (const v of design.variants || []) {
    const a = { ...(design.anatomy || {}), ...(v.add || {}) };
    for (const [k, e] of Object.entries(v.add || {})) {
      if (e.parent !== id || k in taken || !ringOf(design, v.when || {}, k, e, a, settings)) continue;
      const h = hits.get(k) || { ...named([k, e]), n: 0, keys: Infinity };
      h.n++; h.keys = Math.min(h.keys, Object.keys(v.when || {}).length); hits.set(k, h);
    }
  }
  const all = [...hits.values()];
  const best = all.find((h) => h.key === own) || all.sort((x, y) => y.n - x.n || x.keys - y.keys)[0];
  return best ? { key: best.key, ...(best.name && { name: best.name }) } : { key: own };
}

/* A render's args as a design's props: each code prop as the design prop of its key, else the one the mapping's joins
   give it (a library's styleOption for Style), its value in the design's spelling. The render's state (the `__state` arg)
   is the design's interaction prop's, whatever that prop is called: the value of the same word, else the one the
   house's pseudo-classes (to-code's pseudoClasses, the stylesheet's; `settings` theirs, the house's unless given) force
   as this state is forced (`pseudoOf`), a value of several words kebab-cased as their keys are.
   Tested by test-from-code.mjs. */
export function designCombo(design, props, joinedProps, args, pseudoOf = {}, settings = undefined) {
  const combo = {};
  if (!design) return combo;
  const low = (x) => String(x).toLowerCase(), bare = (x) => String(x || '').replace(/^:+/, '');
  const joinedTo = (j) => (typeof j === 'string' ? j : j && typeof j === 'object' ? j.code || j.arg : null);
  for (const [k, q] of Object.entries(props)) {
    if (!q.code || args[q.code] === undefined) continue;
    // a text and the boolean its emptiness says share a code prop (emptyShows): each takes its own kind of value
    if (q.emptied !== undefined) { if (design.props[k]) combo[k] = args[q.code] !== false && args[q.code] !== ''; continue; }
    if (q.type === 'string' && typeof args[q.code] === 'boolean' && Object.values(props).some((p) => p.emptied !== undefined && p.code === q.code)) continue;
    // (a slot and the axis that says whether it is given share a code prop (unsetSlots): the axis's value is the design's)
    // (asked in the design's words, or sent as the code takes it: the slot's stand-in is the other value)
    if (q.unsetAt !== undefined) {
      // (any value but the one that leaves it unset fills the slot: the stand-in, the mapping's own words, the other value)
      const unset = String(args[q.code]) === q.unsetAt, other = q.type === 'boolean' ? q.unsetAt !== 'true' : q.values.find((w) => w !== q.unsetAt);
      if (design.props[k]) combo[k] = unset ? (q.type === 'boolean' ? q.unsetAt === 'true' : q.unsetAt) : other;
      continue;
    }
    if (unsetBy(props, q)) continue;
    const [ik, ip] = q.code === '__state' ? Object.entries(design.props).find(([, p]) => p.role === 'interaction') || [] : [];
    if (ip) {
      const s = args.__state, ps = pseudoClasses(settings), forced = (pseudoOf[s] || {}).pseudo, dk = ik, d = ip;
      const v = (d.values || []).find((w) => low(w) === low(s)) ?? (forced ? (d.values || []).find((w) => ps[kebab(w)] && bare(ps[kebab(w)]) === bare(forced)) : undefined);
      if (v !== undefined) combo[dk] = v;
      continue;
    }
    const named = !design.props[k] && Object.keys(design.props).find((dk2) => joinedTo((joinedProps || {})[dk2]) === q.code);
    const dk = design.props[k] ? k : named || k, d = design.props[dk];
    if (!d) continue;
    // (a design boolean joined to a code prop that is not a boolean: the join's own table first (`values`, design value
    // to code value: Hidden or 0 at false), then true and false said as words, then a value that names what it shows, Show
    // icon to an icon's name: true at a glyph, false at none, 0 or nothing, as showsNothing names it)
    // (the join's table holds only the side off the default where it was read from the design's variants: a two-valued code
    // prop's other value is the other side; one value on both sides says nothing and falls through)
    const asBoolean = (v) => {
      const table = ((joinedProps || {})[dk] || {}).values || {}, sides = Object.keys(table).filter((w) => /^(true|false)$/i.test(w));
      const hits = sides.filter((w) => String(table[w]) === String(v));
      if (hits.length === 1) return low(hits[0]) === 'true';
      if (!hits.length && sides.length === 1 && Array.isArray(q.values) && q.values.length === 2 && q.values.some((x) => String(x) === String(table[sides[0]]))) return low(sides[0]) !== 'true';
      if (/^(true|false)$/i.test(String(v))) return low(v) === 'true';
      return !(NONE.test(String(v)) || v === 0 || v === '0');
    };
    combo[dk] = d.type === 'enum' ? (d.values || []).find((w) => low(w) === low(args[q.code])) ?? args[q.code] : d.type === 'boolean' && typeof args[q.code] !== 'boolean' ? asBoolean(args[q.code]) : args[q.code];
  }
  return combo;
}

/* A reading's layers with its render state said in the design's words (designCombo's own rule: the same word, its rest
   the design's default), for a trip that draws them against the design's props (from-code --second). A combination
   layer names every prop, the rest state too: kept as the reading's `rest` beside a library's `enabled`, it held at no
   combination the second trip drew, and a part a pointer state also adds was hidden there. Every other prop by the
   design's key: one the reading keys in Figma's convention ('#OfLines' for "# of lines") is the design's of the same
   code key, else of the same Figma name (a snackbar's two-line layers held at no combination drawn, S2 I9).
   Tested by test-from-code.mjs. */
/* The second trip's contract in derive's convention: a nested instance (one inside another placed one) whose look field
   the first reading leaves unsaid, as the placed component's own there (said only where a rule of this component's, or of
   a host the nested one sits in, writes it: writtenByHolder), says it as the placed component places it, since a
   contract's unsaid field is the nested one's component's own (derive keeps one that differs from it; to-code draws it so). Fields it says stand, and one the nested one's component gives at the
   props the reading places it at is its own, left unsaid. `scope`: an anatomy or a variant's add, beside the whole
   (`all`) it sits in; `set`: that variant's set, whose host props (`<host>.with`) and swap (`<host>.component`,
   `<host>.key`) place it there, not the base's. Known limit: a base anatomy's nested instance is said as the base host
   places it, and a variant changing that host's props or component says nothing of it here. The same object where
   nothing is said. Tested by test-from-code.mjs. */
const NESTED_LOOKS = ['layout', 'radius', 'background', 'border', 'shadow', 'overflow', 'opacity'];
export function placedLooks(scope, mainOf, all = scope, set = {}) {
  const { placedAs, atProps } = req('./derive.cjs');
  let out = null;
  const seen = new Map();
  // (a host as the variant places it: its props and its component where the variant sets them)
  const placed = (h) => {
    const e = { ...all[h] };
    if (`${h}.with` in set) e.with = set[`${h}.with`] || {};
    for (const f of ['component', 'key']) if (`${h}.${f}` in set) e[f] = set[`${h}.${f}`];
    return e;
  };
  for (const [id, e] of Object.entries(scope)) {
    if (!e || e.kind !== 'instance' || !id.includes('/')) continue;
    let h = null;
    for (let p = e.parent; p && all[p]; p = all[p].parent) if (all[p].kind === 'instance') { h = p; break; }
    const he = h && placed(h), hm = he && mainOf(he.component, he.key);
    if (!hm) continue;
    if (!seen.has(h)) seen.set(h, placedAs({ ...all, [h]: he }, h, hm, mainOf).M);
    const x = seen.get(h)[id.slice(h.length + 1)];
    if (!x || x.kind !== 'instance' || String(x.component).toLowerCase() !== String(e.component).toLowerCase()) continue;
    const nm = mainOf(e.component, e.key), own = (nm && atProps(nm, e.with || {}).root) || {};
    const add = Object.fromEntries(NESTED_LOOKS.filter((f) => e[f] === undefined && x[f] !== undefined && !isDeepStrictEqual(x[f], own[f])).map((f) => [f, x[f]]));
    if (Object.keys(add).length) (out = out || { ...scope })[id] = { ...e, ...add };
  }
  return out || scope;
}

export function inDesignStates(variants, reading, design) {
  const rp = reading.props || {}, dp = design.props || {};
  const fk = Object.keys(rp).find((k) => rp[k].role === 'interaction' && rp[k].code === '__state');
  const ik = Object.keys(dp).find((k) => dp[k].role === 'interaction');
  const word = (s) => designCombo(design, { [fk]: rp[fk] }, {}, { __state: s })[ik] ?? (s === rp[fk].default ? dp[ik].default : s);
  const keyOf = (k) => (k in dp ? k : !rp[k] ? k : (rp[k].code && rp[k].code in dp ? rp[k].code : Object.keys(dp).find((d) => rp[k].figma && dp[d].figma === rp[k].figma) ?? k));
  const turn = ([k, s]) => (fk && ik && k === fk ? [ik, word(s)] : [keyOf(k), s]);
  const out = variants.map((v) => (v.when && Object.entries(v.when).some(([k, s]) => { const [k2, s2] = turn([k, s]); return k2 !== k || s2 !== s; }) ? { ...v, when: Object.fromEntries(Object.entries(v.when).map(turn)) } : v));
  return out.every((v, i) => v === variants[i]) ? variants : out;
}

/* The combinations read after the pairs and the triples, each a list of [prop, value]: every one of four props off their
   defaults, and every one of more that the design draws (`draws(list)`; none given, a reading only in code, stops at
   four, which has no grid to say which it draws). The round trip compares every combination the design draws, so one of
   five props or more left unread was only predicted from the layers, and read back wrong where they do more together
   (a library's square extra-small icon button, five props off default; its vertical slider, five to seven).
   Tested by test-from-code.mjs. */
export function combinationsToRead(keys, valuesOf, draws = null, from = 4) {
  const out = [];
  const go = (i, acc) => {
    if (acc.length >= from && (acc.length === from || draws(acc))) out.push(acc);
    if (acc.length >= from && !draws) return;
    for (let j = i; j < keys.length; j++) for (const v of valuesOf(keys[j])) go(j + 1, [...acc, [keys[j], v]]);
  };
  go(0, []);
  return out;
}

/* Reads the combinations combinationsToRead gave, fewest props first, every one: the round trip compares every
   combination the design draws, and one left to the layers was a guess it counts as not the same (eval.mjs isSame),
   even where no three of its props build a layer together (a library's checkbox left 1,360 so). `ask(list, lane)`
   reads it, `apply(list, got)` takes what it read, in that order whichever read ends first (readInOrder).
   { read }: the count, said in the self-check.
   Tested by test-from-code.mjs. */
export async function readCombinations(lists, ask, apply, lanes = [null]) {
  const sorted = [...lists].sort((a, b) => a.length - b.length);
  await readInOrder(sorted, lanes, ask, (got, i) => apply(sorted[i], got));
  return { read: sorted.length };
}

/* Reads each of `items` on `lanes` (a tab each), item i always on lane i % lanes, so a tab's own history of renders
   repeats from run to run (Storybook's in-place args carry the page's state), and hands each result to `apply` one
   after another in the items' order, the effects its read held apart (`merge`) first: what the run keeps from the
   reads is what it kept reading them one by one. `ask(item, lane)` gives `{ got, merge, stale }` (or `{ error }`: a
   read that failed, with its `stale`). A lane that has read waits for its turn, and a read whose `stale()` says the
   run has learned since it began what a serial read would have known (a slot found undrawn, which a read then does not
   wait for) is read again on its own tab, now in the run's state as the serial read had it, before it is taken or its
   failure thrown. The first failure in the items' order stops the rest being started and is thrown once those under
   way end, after every item before it was applied. One lane is the serial read. Tested by test-from-code.mjs. */
export async function readInOrder(items, lanes, ask, apply) {
  const waiting = new Map();
  let upto = 0, err = null;
  const fail = (i, e) => { if (!err) err = { i, e }; for (const wake of waiting.values()) wake(); waiting.clear(); };
  const turn = (i) => (upto === i || err ? Promise.resolve() : new Promise((r) => waiting.set(i, r)));
  const ask1 = (item, lane) => ask(item, lane).catch((error) => ({ error }));
  await Promise.all(lanes.map(async (lane, j) => {
    for (let i = j; i < items.length && !err; i += lanes.length) {
      let r = await ask1(items[i], lane);
      await turn(i);
      if (err) return;
      if (r.stale && r.stale()) r = await ask1(items[i], lane);
      try {
        if (r.error) throw r.error;
        if (r.merge) r.merge();
        apply(r.got, i);
      } catch (e) { fail(i, e); return; }
      upto++;
      const wake = waiting.get(upto); if (wake) { waiting.delete(upto); wake(); }
    }
  }));
  if (err) throw err.e;
}

/* What a read could not tell from the page, said among its notes and carried as the reading's `untold`, which eval counts
   as a field not compared (notComparedOf), so a component is never the same by it. `C`: the read's (scratchOf). */
/* A note said once, however many variants or parts say it. */
export const once = (notes, why) => { if (!notes.includes(why)) notes.push(why); };
export function sayUntold(C, why) { once(C.notes, why); C.untold.add(why); }
/* What one read holds of the run, apart from it, so reads on several tabs at once keep nothing of each other's until
   each is taken in its place (readInOrder): `run` the run's own { L, notes, ties, A, declared, layered, ownIcon, a11y,
   undrawn, forwarded, remPx }, `L` the source on the tab this read is given. `merge()` puts the read's effects in the
   run's as the same read would have made them in its turn: its notes in order, each one that guarded itself with an
   `includes` said once (as the run's own check would have found it said), its ties, its assists, what it declared, its
   combination's tree, the slots it found undrawn, the glyphs its renders found the faces lack, what it could not tell. `stale()`: the run knows
   a slot undrawn that the read began without, which a serial read would not have waited for. Tested by test-from-code.mjs. */
export function scratchOf(run, L) {
  const said = new Set(run.notes), mine = [], own = new Map(), A = assistsOf(), before = new Set(run.undrawn);
  let last;
  // (a note pushed straight after the check for it is one that guarded itself)
  const notes = { includes: (x) => { last = x; return said.has(x); }, push: (x) => { mine.push([x, last === x]); said.add(x); } };
  const C = { L, notes, ties: [], A, declared: new Set(), layered: new Set(), ownIcon: new Set(), boxKept: new Set(), boxGone: new Set(), inherited: new Set(), undrawn: new Set(before), forwarded: new Map(), remPx: run.remPx, lacking: new Set(), untold: new Set() };
  C.a11y = { has: (k) => run.a11y.has(k) || own.has(k), set: (k, v) => own.set(k, v) };
  C.stale = () => [...run.undrawn].some((k) => !before.has(k));
  C.merge = () => {
    for (const [x, guarded] of mine) if (!guarded || !run.notes.includes(x)) run.notes.push(x);
    run.ties.push(...C.ties);
    for (const [rule, ats] of Object.entries(A.out())) run.A.add(rule, ...ats);
    for (const k of ['declared', 'layered', 'ownIcon', 'boxKept', 'boxGone', 'inherited', 'undrawn', 'lacking', 'untold']) for (const x of C[k]) run[k].add(x);
    for (const [k, v] of own) if (!run.a11y.has(k)) run.a11y.set(k, v);
    if (run.remPx == null) run.remPx = C.remPx;
  };
  return C;
}

/* The layers a design states a colour for, in its base or any variant (an add's background, or a set of one). */
export function colouredIn(design) {
  const out = new Set();
  if (!design) return out;
  for (const a of [design.anatomy || {}, ...(design.variants || []).map((v) => v.add || {})]) for (const [id, e] of Object.entries(a)) if (e && e.background != null) out.add(id);
  for (const v of design.variants || []) for (const k of Object.keys(v.set || {})) if (k.endsWith('.background') && v.set[k] != null) out.add(k.slice(0, -'.background'.length));
  return out;
}

/* A library's settings by component folder (the house's where it keeps none): the one source the self leg writes its
   sheet, markup and mapping under and the reading reads them back under, as to-code and to-markup take them. */
export const librarySettings = (componentsDir) => req('../snapshot/projects.cjs').librarySettingsFor(componentsDir);

/* Whether a design keeps a focus ring on box `id`: its `<id>/focusRing`, or a ring layer of its own name (ringKeyOf).
   Tested by test-from-code.mjs. */
export function keepsRing(c, id, settings = undefined) {
  const own = `${id === 'root' ? '' : `${id}/`}focusRing`;
  return !!c && ([c.anatomy || {}, ...(c.variants || []).map((v) => v.add || {})].some((a) => own in a) || ringKeyOf(c, id, {}, null, settings).key !== own);
}

/* A render's rings read from outlines (`ring`: [box id, layer, { after }]) keyed and named in its reading as the design's
   ring layers (ringKeyOf), or, on a box the code's module names a ring layer for (`said`, to-markup's label `rings`:
   { key, name }), as the code names it; the keys listed on the reading as `rings` (not enumerable), so delta knows them
   whatever they are called; `combo` the render's design props. Each placed where Chrome paints it, on every leg (S2 F10:
   a place taken from the design was a guess, and where it paints nothing different the normal form holds it unstated): an outline over its box's children in the flow and under those
   placed out of it, an ::after over both, either under all of a box whose children say their stacking by z-index (read
   first on top, two or more: last), never the design's place (to-figma's ringUnplaced compares only what that place
   paints). Known limit: a box restacked by z-index but not first on top is read as plain. Tested by test-from-code.mjs. */
export function placeRings(anatomy, ring, design, combo, settings = undefined, said = {}) {
  // (the render's props, each it leaves unset at its default: an unset prop never matches another value's variant)
  const when = combo && design && design.props ? { ...variantDefaults(design), ...combo } : combo, rings = [], unkeyed = [];
  for (const [id, e, how = {}] of ring) {
    const own = said && Object.hasOwn(said, id) && said[id] && typeof said[id].key === 'string' && !(said[id].key in anatomy) ? said[id] : null;
    // (never over a part the reading already holds: ringKeyOf's own `focusRing` where the design's ring at that key is a
    // placed component (ringOf finds no instance), which the walk read as one. No part of the design keys the outline
    // then, so it is not given one: said on the reading (`unkeyed`, UNKEYED_RING), which eval counts as a field not
    // compared, never a key made up. S2 F45: a tag's focus ring instance read as the button's outline, its radius gone)
    const { key, name } = own || ringKeyOf(design, id, anatomy, when, settings);
    if (!own && Object.hasOwn(anatomy, key)) { unkeyed.push(`${id}: ${UNKEYED_RING} (${key})`); continue; }
    rings.push(key);
    const sibs = Object.values(anatomy).filter((y) => y.parent === id).sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
    // (Chrome paints a box's outline over its children in the flow and under those it positions or stacks by z-index; a
    // ring drawn as the box's ::after (`how.after`) over all but those stacked by z-index. A box the code restacks, read
    // first on top with two or more children, paints the ring under them all: last. Else, in the order read (first on
    // top: the first is the top), an outline between those out of the flow and those in it, an ::after on top)
    const outOf = (y) => y.position === 'absolute' || !!y.absolute, top = !!((anatomy[id] || {}).layout || {}).firstOnTop;
    const edge = (i) => (i < 0 ? sibs.length : i);
    const place = top && sibs.length > 1 ? sibs.length : top ? (how.after ? 0 : edge(sibs.findIndex((y) => !outOf(y)))) : how.after ? sibs.length : edge(sibs.findIndex(outOf));
    sibs.forEach((y, i) => { y.order = i < place ? i : i + 1; });
    anatomy[key] = { ...e, ...(name && { name }), order: place };
  }
  Object.defineProperty(anatomy, 'rings', { value: rings, configurable: true });
  Object.defineProperty(anatomy, 'unkeyed', { value: unkeyed, configurable: true });
  return anatomy;
}
/* What a reading says of an outline the code draws where the design's ring part is one the reading already holds (a
   placed ring component, which ringOf never takes for a ring): no key of the design's names it, so it is not compared,
   and eval counts it among a reading's fields not compared (its notes, by this words). */
export const UNKEYED_RING = 'an outline the code draws where the design keys its ring as a part the reading holds (a placed ring): no part of the design names it, not compared';

/* Whether an outline a box draws is its own stroke (else, in a focused render, a focus ring layer): not one drawn by an
   ::after, nor on a box with a border of its own, nor clear (a placeholder drawing nothing); and at rest, or inside a
   placed component's insides (insidePlaced) unless the design keeps a ring there (`ringed`: its `<id>/focusRing`, or ringKeyOf's).
   Tested by test-from-code.mjs. */
export function outlineIsOwn(x, focused, inPlaced, ringed) {
  return !!x.outline && !x.outline.after && (!focused || (inPlaced && !ringed)) && !x.border && !/^(rgba\((?:[^,)]*,){3}\s*0\)|transparent)$/.test(String(x.outline.color).trim());
}

/* The layers a governed mapping names, as the walk marks them: [selector, id, kind], shallowest first and the root before
   all, since the shallowest layer an element plays names it and a deeper one on it is its own words. The mapping's root
   is added after its layers (elements()), so a label mapped to the root's own element (a link whose words are its label)
   would otherwise take the element's name and leave the root's words a second root. Tested by test-from-code.mjs. */
export const namedLayers = (elements, kindOf) => Object.entries(elements).map(([id, e]) => [e.selector, id, kindOf(id)])
  .sort((a, b) => (a[1] === 'root' ? 0 : a[1].split('/').length) - (b[1] === 'root' ? 0 : b[1].split('/').length));

/* The element a mapped layer names. A placed component's own layer is mapped to that component's root, inside its host
   (ds-button > button): the host is the instance, so it takes the layer's id and the walk names it by its layer, not by
   the component it places. Only an instance moves: another layer mapped to that root (an override there) stays on it,
   and a text there is the instance's words, as it was when the root held the instance's id. Returns the element and
   whether it is words. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function elementOfLayer(q, id, kind, rootRe, others) {
  const h = q && q.parentElement;
  // (an element that names a part, data-part, is a part of the component it sits in, never that component's root, though
  // it come first in its host: a day's words where it draws no control around them, read as the part they are)
  const isHost = h && rootRe && h.firstElementChild === q && !q.getAttribute('data-part') && [...h.classList, h.tagName.toLowerCase()].some((c) => { const x = (c.match(new RegExp(rootRe)) || [])[1]; return x && others[x]; });
  if (!isHost) return [q, false];
  const its = h.getAttribute('data-figma-id');
  if (kind === 'instance' && !its) return [h, false];
  return [q, kind === 'text' && !!its && id.startsWith(`${its}/`)];
}

/* The selector of a part's box in its parent's flow: the element the walk marks, or, where it is a host that draws no box
   of its own (display: contents, a placed component's custom element around its control), that control, which to-code
   writes the part's sizing and pull back on. */
/* A line (a shape no wide or no tall): css.mjs draws its stroke as the one edge it has, the leading one, so that edge is
   the shape's whole stroke (no wide: 0, or the edge's own width where a border-box reset counts it in); and its size
   across that edge the line's own 0, as a size read off the box (a share of its parent's, a line scaled with it at
   `0%`) counts the edge in, which the design's line draws across no size. `width`: the stroke's widths per side, read;
   `raw`: as the box measured them. Changes the part in place. Tested by test-from-code.mjs. */
/* An outline offset as Chrome computes it (browser-fact:outline-offset-snaps-as-border-width). The reader's test that a
   written offset is the one that computed. Tested by test-from-code.mjs. */
/* A length as written (a calc, a custom property) resolved at an element, in px, through a property Chrome does not
   snap (a text indent, a length alone, on a hidden child no stylesheet names, with the element's font, which inherits its
   custom properties); null where it is no length there, or a CSS-wide keyword (`wide`, web-names.mjs's CSS_WIDE: one
   would resolve against the wrong property). Runs in the page, so the words are handed in. Tested by test-from-code.mjs. */
export const lengthAt = ([sel, val, wide]) => { const n = document.querySelector(sel); if (!n || wide.includes(String(val).trim().toLowerCase())) return null; const t = document.createElement('x-length'); t.style.cssText = 'position:absolute;visibility:hidden;font:inherit'; t.style.textIndent = val; if (!t.style.textIndent) return null; n.appendChild(t); const m = parseFloat(getComputedStyle(t).textIndent); t.remove(); return Number.isFinite(m) ? m : null; };
export const snappedOffset = (v) => (v === 0 ? 0 : Math.sign(v) * (Math.abs(v) < 1 ? 1 : Math.floor(Math.abs(v))));
/* A line's square cap as css.mjs draws it: a box with a border on one side only (`bw`, top, right, bottom, left, px)
   shadowed in that border's colour by half its width along the line each way, no blur or spread, not inset (a border
   on the left or right runs down, so its shadows shift in y). `layers`: box-shadow's layers as computed. → { cap:
   'square', used: [layer index] }, or null. Self-contained: it runs in the page. Tested by test-from-code.mjs. */
export function lineCap(bw, colour, layers) {
  const on = bw.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  if (on.length !== 1 || !colour) return null;
  const half = bw[on[0]] / 2, down = on[0] % 2 === 1, used = [], at = {};
  layers.forEach((layer, i) => {
    const c = (layer.match(/(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]*\)|#[0-9a-f]{3,8}/i) || [''])[0];
    if (/\binset\b/.test(layer) || c.replace(/\s/g, '') !== String(colour).replace(/\s/g, '')) return;
    const len = (layer.replace(c, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px|(?<![\w.-])0(?![\w.])/g) || []).map((v) => parseFloat(v));
    if (len.length < 2 || len.slice(2).some((v) => v !== 0)) return;
    const [along, across] = down ? [len[1], len[0]] : [len[0], len[1]];
    if (across !== 0 || Math.abs(Math.abs(along) - half) > 0.01) return;
    const k = along < 0 ? 'near' : 'far';
    if (at[k] === undefined) { at[k] = i; used.push(i); }
  });
  return at.near !== undefined && at.far !== undefined ? { cap: 'square', used } : null;
}
/* A stroke all round across the box's edge as css.mjs draws one of a width Chrome would snap as an outline's: an inset
   ring and an outer one, no offset or blur, of one colour and one spread, each half the stroke. `layers`: box-shadow's
   layers as computed. → { colour, width (px, to 4 places), used: [layer index] }, or null. Self-contained: it runs in
   the page. Tested by test-from-code.mjs. */
export function centreRing(layers) {
  const read = (layer) => {
    const c = (layer.match(/(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]*\)|#[0-9a-f]{3,8}/i) || [''])[0];
    const len = (layer.replace(c, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px|(?<![\w.-])0(?![\w.])/g) || []).map((v) => parseFloat(v));
    return len.length === 4 && len.slice(0, 3).every((v) => v === 0) && len[3] > 0 ? { c, spread: len[3], inset: /\binset\b/.test(layer) } : null;
  };
  const all = layers.map(read);
  for (let i = 0; i < all.length; i++) {
    if (!all[i] || !all[i].inset) continue;
    const j = all.findIndex((o) => o && !o.inset && o.c === all[i].c && Math.abs(o.spread - all[i].spread) < 1e-4);
    // (only at a width not whole, as css.mjs writes the pair only then: a whole inside stroke beside an effect of the same
    // colour and spread is that stroke and that effect)
    const width = +(all[i].spread * 2).toFixed(4);
    if (j >= 0 && width % 1 !== 0) return { colour: all[i].c, width, used: [i, j] };
  }
  return null;
}
/* A stroke all round outside the box beside an effect, as css.mjs draws one: box-shadow's first layer an outer ring of
   the stroke's width, no offset or blur, beside a clear solid outline of that width at offset 0 (drawn for forced
   colours, which drop shadows; Chrome snaps an outline's width to whole px, a shadow's spread it keeps: within 1px). `layers`: box-shadow's layers as computed; `o`: the outline's computed { style, width,
   colour, offset }. → { colour, width (px), used: [0] }, or null. Self-contained: it runs in the page. Tested by
   test-from-code.mjs. */
export function outsideRing(layers, o) {
  if (!o || o.style !== 'solid' || parseFloat(o.offset) !== 0 || !/^(transparent|rgba\(\s*0,\s*0,\s*0,\s*0\s*\))$/i.test(String(o.colour).trim())) return null;
  const first = String(layers[0] || ''), c = (first.match(/(?:rgba?|hsla?|oklch|oklab|lch|lab|color)\([^)]*\)|#[0-9a-f]{3,8}/i) || [''])[0];
  const len = (first.replace(c, '').match(/-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?px|(?<![\w.-])0(?![\w.])/g) || []).map((v) => parseFloat(v));
  if (/\binset\b/.test(first) || len.length !== 4 || !len.slice(0, 3).every((v) => v === 0) || !(len[3] > 0) || Math.abs(len[3] - parseFloat(o.width)) >= 1) return null;
  return { colour: c, width: len[3], used: [0] };
}
/* A box-shadow no style draws, as the contract says an effect with no style (derive's `{ layers }`, css.mjs's reverse):
   each layer as cssShadows parses it (parity/external.mjs) a shadow's type, offset, blur and spread, its colour as
   `colourOf(colour, layer)` names it (the token that layer's own text wrote, else the value: the layer carries `at`,
   where it stands among the computed box-shadow's layers). Tested by test-from-code.mjs. */
/* A border-image as css.mjs paints a gradient stroke, back to Figma's paint: the one gradient layer fillsFromCss reads
   (rules.mjs), each stop's colour as `colourOf` names it. Null where it is not one gradient Figma reads. Tested by
   test-from-code.mjs. */
export async function borderGradient(im, colourOf) {
  const { fills } = fillsFromCss(null, im.image, { w: im.w, h: im.h }, (c) => !c);
  const g = fills.length === 1 && typeof fills[0] === 'object' ? fills[0] : null;
  return g && { ...g, stops: await Promise.all(g.stops.map(async (st) => ({ ...st, color: await colourOf(st.color) }))) };
}
/* A box-shadow's layers as cssShadows parses them, each with `at`, where it stands among the computed layers (`where`,
   shadowAt: top first, as box-shadow lists them; none known, undefined). Attached here, before shadowLayers reverses them
   into Figma's order, so each Figma layer asks for its own token. Tested by test-from-code.mjs. */
export async function shadowsWithPlaces(css, where) {
  return cssShadows(css).map((l, i) => ({ ...l, at: where && where.at[i] }));
}
// (`lengthsOf`: the tokens a layer's lengths are bound to, shadowLengths; none given, or none bound, its numbers)
export async function shadowLayers(parsed, colourOf, lengthsOf = () => ({})) {
  // (box-shadow lists its top layer first, Figma its bottom one: values.mjs shadowOrder; an inset layer's spread is an
  // inner shadow's, both contracting: figma-fact: inner-shadow-spread-contracts)
  return { layers: await Promise.all(shadowOrder(parsed).map(async (l) => ({ type: l.inset ? 'INNER_SHADOW' : 'DROP_SHADOW', x: l.x, y: l.y, blur: l.blur, spread: l.spread, ...(await lengthsOf(l)), color: await colourOf(l.color, l) }))) };
}
/* A box's shadow layers, top first, each with its place `at` among the computed layers, against the ring of `width` px
   its stroke was read from: `strokes`, that ring's neighbours next under it, inset, unmoved, unblurred and as wide (a box's
   strokes share one width), bottom first as the contract lists paints, and `rest`, the effect's. Tested by test-from-code.mjs. */
export function ringStrokes(layers, width) {
  let n = 0;
  if (layers.length && layers[0].at === 1) while (n < layers.length) { const l = layers[n]; if (l.at !== n + 1 || !l.inset || l.x || l.y || l.blur || l.spread !== width) break; n++; }
  return { strokes: layers.slice(0, n).reverse(), rest: layers.slice(n) };
}
/* The colour of an empty entry's words: its ::placeholder's own. Runs in the page (passed as source). */
export function entryInk(n, styleOf) { return styleOf(n, '::placeholder').color; }
/* A computed filter, function by function: its drop-shadow()s as cssShadows gives a shadow (`shadows`, the first on top),
   its one blur() at twice its length (`blur`, Figma's radius, which css.mjs halves), every other function word for word
   in its order (`rest`), and `unread`, what that split does not keep. A drop-shadow()'s third length is a standard
   deviation (Filter Effects 1, https://www.w3.org/TR/filter-effects-1/#funcdef-filter-drop-shadow), half a shadow's blur;
   it takes no spread. A filter is drawn function after function, so one written in another order than css.mjs writes
   (shadows, then the blur, then the rest) is said: the contract holds no order between them. Tested by test-from-code.mjs. */
export function filterRead(css) {
  const all = String(css || '').trim(), fns = all && all !== 'none' ? all.match(/[a-z-]+\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/gi) || [] : [];
  const twice = (v) => +(2 * v).toFixed(4), named = fns.map((f) => [/^[a-z-]+/i.exec(f)[0].toLowerCase(), f]);
  const blurs = named.filter(([k]) => k === 'blur').map(([, f]) => parseFloat(f.slice(5))), shadows = [], rest = [], unread = [];
  for (const [k, f] of named) {
    if (k === 'drop-shadow') {
      const [one] = cssShadows(f.slice(12, -1));
      shadows.push({ ...one, blur: twice(one.blur) });
    } else if (k !== 'blur') rest.push(f);
  }
  const rank = named.map(([k]) => (k === 'drop-shadow' ? 0 : k === 'blur' ? 1 : 2));
  if (blurs.length > 1) unread.push(`filter \`${all}\`: more than one blur(), where the contract holds one`);
  else if (rank.some((r, i) => i && r < rank[i - 1]) || (blurs.length && rest.length)) unread.push(`filter \`${all}\`: the order its functions are drawn in, which the contract does not hold`);
  return { shadows, blur: blurs.length === 1 && Number.isFinite(blurs[0]) ? twice(blurs[0]) : null, rest: rest.length ? rest.join(' ') : null, unread };
}
/* The blend a stated isolation says: isolate makes the element a group its children blend within (Compositing 1,
   https://www.w3.org/TR/compositing-1/#isolation), which is Figma's NORMAL. The toolkit's own sheet (`self`) writes it to
   keep a stacking order too, and beside `mix-blend-mode: normal` where it is the blend (css.mjs), so there it is read only
   with that (`authored`). Null where nothing says it. Tested by test-from-code.mjs. */
export function isolatedBlend(isolation, authored, self) {
  return isolation === 'isolate' && (!self || authored === 'normal') ? 'normal' : null;
}
/* A text's parts, each { start, end, color, fields } (its type's own fields), as the contract holds them: `colorRanges`
   where they differ in colour alone, else `styledTextSegments`, with a colour only where the colours differ; equal
   neighbours one, never both lists, neither where all are alike. Tested by test-from-code.mjs. */
export function textParts(runs) {
  const differ = (of) => new Set(runs.map((r) => JSON.stringify(of(r) ?? null))).size > 1, styled = differ((r) => r.fields), inked = differ((r) => r.color), out = [];
  for (const { start, end, color, fields } of runs) {
    const own = { ...(styled && fields), ...((inked || !styled) && color !== undefined && { color }) }, last = out[out.length - 1];
    if (last && last.end === start && isDeepStrictEqual((({ start: _s, end: _e, ...r }) => r)(last), own)) last.end = end; else out.push({ start, end, ...own });
  }
  return out.length > 1 ? { [styled ? 'styledTextSegments' : 'colorRanges']: out } : {};
}
/* A blur as css.mjs writes one, read back: a filter's one blur() a layer blur, a backdrop-filter's a background blur, each
   at twice its length (filterRead); [] where neither has one. Tested by test-from-code.mjs. */
export function blurLayers(filter, backdrop) {
  const one = (v) => filterRead(v).blur;
  return [['LAYER_BLUR', filter], ['BACKGROUND_BLUR', backdrop]].filter(([, v]) => one(v) !== null).map(([type, v]) => ({ type, blur: one(v) }));
}
/* A shadow read (a style's name, or `{ layers }`) with the blurs read beside it: after its shadows, as the contract's
   effect with no style lists them; a style's name keeps its name (no style of a blur is written: tokens/dtcg.js). */
export function withBlurs(shadow, blurs) {
  if (!blurs || !blurs.length || typeof shadow === 'string') return shadow;
  return { layers: [...((shadow && shadow.layers) || []), ...blurs] };
}
/* The boolean variable a part's display is read through (to-code visibilityName: `display: var(--<name>-display,
   <own>)`), with its mode axis and its value in each mode as code names them (tokens/modes.cjs), from the library's
   tokens; null where the display names none. Tested by test-from-code.mjs. */
const BOOLEANS = new WeakMap();
/* Each boolean variable a mode axis holds, by the property to-code reads a part's display through (visibilityName):
   once per tokens read. */
export function booleansOf(tokens) {
  if (!tokens || typeof tokens !== 'object') return new Map();
  if (BOOLEANS.has(tokens)) return BOOLEANS.get(tokens);
  const MODES = req('../tokens/modes.cjs'), axes = MODES.axesOfTokens(tokens), out = new Map();
  for (const [col, c] of Object.entries(tokens.collections || {})) {
    const modes = c.modes || [];
    for (const name of Object.keys((c.values || {})[modes[0]] || {})) {
      if (!modes.every((md) => typeof ((c.values || {})[md] || {})[name] === 'boolean')) continue;
      const k = MODES.modeOf(axes, col, modes[0]), p = visibilityName(name);
      if (k && !out.has(p)) out.set(p, { name, key: k.key, attribute: MODES.attribute(k.key), modes: Object.fromEntries(modes.map((md) => [MODES.slug(md), c.values[md][name]])) });
    }
  }
  BOOLEANS.set(tokens, out);
  return out;
}
export function visibilityOf(raw, tokens) {
  const m = /^\s*var\(\s*(--[\w-]+)\s*,/.exec(String(raw || ''));
  return (m && booleansOf(tokens).get(m[1])) || null;
}
/* Whether a part's display, computed under each mode's attribute (`displays`, mode → display), is none exactly where the
   variable is false, in every mode it has. */
export const visibleAgrees = (v, displays) => !!v && Object.entries(v.modes).every(([md, on]) => md in (displays || {}) && (displays[md] === 'none') === !on);
export function lineEdge(x, width, raw0) {
  if (!x || !x.border) return x;
  const raw = Array.isArray(raw0) ? raw0 : [], thin = (n, i) => n === 0 || (typeof n === 'number' && n === raw[i]);
  const lead = thin(x.width, 3) ? 3 : thin(x.height, 0) ? 0 : -1;
  if (!(x.kind === 'graphic' && lead >= 0 && Array.isArray(width) && width.every((v, i) => (i === lead) === !!v))) return x;
  x.border = { color: x.border.color, width: width[lead], ...(x.border.dash && { dash: x.border.dash }), ...(x.border.cap && { cap: x.border.cap }) };
  const across = lead === 3 ? 'width' : 'height';
  if (x[across] !== 0 && thin(x[across], lead)) x[across] = 0;
  return x;
}
export const boxSelector = (id, display) => (display === 'contents' ? `[data-contract-id="${id}"] > :first-child` : `[data-contract-id="${id}"]`);
// (a frame's own box for what scrolls, scrollBoxOf, as the walk marks it)
export const scrollSelector = (id) => `[data-contract-scroll="${id}"]`;
/* The box a part's parent lays out: a part turned a quarter, its wrapper (turnOf, marked data-contract-turn), where to-code
   writes its flow (its size on the parent's axes, its pull back); else its own box (boxSelector). */
export const flowSelector = (id, turned, display) => (turned.has(id) ? `[data-contract-turn="${id}"]` : boxSelector(id, display));

export function cornerOf(css, w, h) {
  const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
  const pct = /%$/.test(css) ? parseFloat(css) : null;
  const radius = pct === null ? px(css) : px((pct / 100) * Math.min(w, h));
  return { radius, ...((pct === null ? radius * 2 > Math.max(w, h) : pct >= 50) && { full: true }) };
}
/* A box's four computed corners (top-left, top-right, bottom-right, bottom-left: Figma's order, and CSS's, which to-code
   writes a radius per corner in) as the contract says them: one radius where all four agree (cornerOf's), none where
   that one is 0; else the four, each in pixels, a full one cornerOf's marked object. `corner`: cornerOf, passed in so
   the page runs the one rule. Tested by test-from-code.mjs. */
export function cornersOf(cs, w, h, corner) {
  // (a corner of two radii, "20px 10px", is an ellipse's, CSS Backgrounds 3 §4.1; Figma's is one number: none taken, the
  // corners said as written, for from-code-paint.mjs to note)
  if (cs.some((c) => /\s/.test(String(c).trim()))) return { radiusUnread: [...new Set(cs)].length === 1 ? cs[0] : cs.join(', ') };
  // (all four corners one percentage, 50 or more: CSS's ellipse, said beside the radius for drawnShape)
  const ellipse = cs.every((c) => c === cs[0]) && /^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?%$/.test(String(cs[0]).trim()) && parseFloat(cs[0]) >= 50 ? { ellipse: true } : {};
  if (cs.every((c) => c === cs[0])) return parseFloat(cs[0]) ? { ...corner(cs[0], w, h), ...ellipse } : {};
  return { radius: cs.map((c) => { const k = corner(c, w, h); return k.full ? k : k.radius; }), ...ellipse };
}

const FIELDS = { background: ['background'], text: ['color'], icon: ['fill'], stroke: ['stroke'], space: ['gap', 'padding'], radius: ['radius'], width: ['strokeWidth'], fontSize: ['fontSize'] };

/* A library's tokens in one mode, each with the fields Figma scopes it to where
   the snapshot recorded them, and its collection: the rows designTokenFor reads. */
// (and, last, the custom property its codeSyntax gives for the web, `var(--x)` as tokens/check.mjs holds it; none, no entry)
const webName = (syntax) => { const m = /^\s*var\(\s*(--[\w-]+)\s*\)\s*$/.exec((syntax && syntax.WEB) || ''); return m ? [m[1]] : []; };
export function tokenTable(snapshot, mode) {
  const rows = [];
  // (its collection by the name the snapshot keys it under, where the collection records none of its own)
  for (const [key, c] of Object.entries((snapshot && snapshot.collections) || {})) {
    // (the mode asked, in any case; a collection without it, its default mode as the snapshot records it (Figma's
    // defaultModeId; a collection of one mode, that one), never its first: none recorded, its tokens are listed with no
    // value at this mode, only their values in every mode, which is what a var the code wrote is held to)
    const ms = c.modes || [], md = ms.find((x) => x.toLowerCase() === String(mode || '').toLowerCase()) || (ms.includes(c.defaultMode) ? c.defaultMode : ms.length === 1 ? ms[0] : null);
    // (every name the collection holds in any mode, that mode's first: one a mode records no value for, a copy another
    // library holds only in a mode of its own, carries no value at that mode, only its values in every mode)
    const names = [...new Set([...Object.keys((md && (c.values || {})[md]) || {}), ...Object.values(c.values || {}).flatMap((m) => Object.keys(m || {}))])];
    // (and its value in every mode, last: a token the code wrote holds what it draws in whichever mode the element is in)
    for (const k of names) rows.push([k, md ? (c.values[md] || {})[k] : undefined, c.scopes && c.scopes[k], c.name || key, Object.values(c.values || {}).map((m) => (m || {})[k]).filter((x) => x !== undefined), ...webName(c.codeSyntax && c.codeSyntax[k])]);
  }
  return rows;
}

/* Which tokens each field offers, for a library: forField over its contracts'
   own groups; null for a field nothing says anything of (no scopes recorded,
   and the library sets it nowhere), so it narrows nothing. */
export function offerFor(contracts) {
  const groups = usedGroups(contracts);
  return (field, list) => (list.some((t) => t.scopes) || (groups[field] || []).length ? forField(list, groups[field], field) : null);
}

/* Which token holds a value: the one the code wrote it with (`vars`, the custom properties its value came through,
   authoredVars) where one of them is that token's own property, exactly as the token build writes it (writtenAs: its
   name, with its collection where the build writes it per collection, `names` { kept, slugs }), and it holds that
   value in one of its modes; else, for a caller with no var to read (the parity engine's drift report), among the tokens
   the field offers (`offered`, offerFor; a field nothing is known of names none; no `offered`, every token) the one
   that holds it; several, none named and the value kept, `tie` listing them all and `more` saying so. A reading from
   code never takes that by-value pick (from-code's tok names a token only through a var; the compare judges a raw
   value against the design's token by value, to-figma roundTrip). */
export function designTokenFor(kind, value, table, under = null, judge = null, offered = null, vars = null, names = null) {
  const colour = ['background', 'text', 'icon', 'stroke'].includes(kind);
  const list = table.map(([name, v, scopes]) => ({ name, value: v, ...(scopes && { scopes }) }));
  if (vars && vars.length) { const said = namedBy(kind, value, table, vars, names || {}); if (said) return { token: said }; }
  const known = offered ? (FIELDS[kind] || []).map((f) => offered(f, list)).filter(Boolean) : null;
  if (known && !known.length) return { value };
  const allowed = new Set((known ? known.flat() : list).map((t) => t.name));
  const own = table.filter(([name]) => allowed.has(name));
  let hits = own.filter(([, v]) => (colour ? sameColour(v, value) : typeof v === 'number' && +v === +value));
  // none exact: a translucent token that draws this colour over what is behind it
  if (!hits.length && colour && under && judge) hits = own.filter(([, v]) => typeof v === 'string' && judge({ color: v }, value, under) === 'looks-same');
  if (!hits.length) return { value };
  // several hold it and the code's words name none: a tie, reported with every token in it and the value kept, never
  // broken by how often the library uses each (the most used is not the one this code meant)
  if (hits.length > 1) return { value, tie: hits.map(([n]) => n).sort(compareNames), more: true };
  return { token: hits[0][0] };
}

/* The collection a token was read from, where the build writes its name per collection (`kept`, the settings'
   prefixedTokens) and a var the code wrote (`vars`) is that collection's custom property (names.mjs tokenProperty, as
   to-code names it): what the reading records as the layer's `collections` for it, as the walk records a binding's;
   null where the name is one token, or no var names one collection's. */
export function heldBy(token, vars, table, kept, slugs = null) {
  if (!kept || !kept.size || !perCollection(token, kept)) return null;
  const cols = [...new Set(table.filter((t) => t[0] === token).map((t) => t[3]).filter(Boolean))];
  return cols.find((c) => { const r = tokenProperty(token, c, kept, slugs); return !!r.css && (vars || []).includes(r.css); }) || null;
}

/* What tok keeps of a token read for a part's field (`field`, `<id>.<field>`, as tok is asked for it): [field, token,
   collection] where heldBy names one, else null; and heldOn, which gives part `id` (its reading `x`) the collections
   read for its own fields, of the tokens it still says, as its `collections`. */
export const heldRead = (field, token, vars, table, kept, slugs = null) => { const c = heldBy(token, vars, table, kept, slugs); return c ? [field, token, c] : null; };
// (`x`, a field's value read, for each token it says that is one of `table`'s, as heldRead)
export const heldIn = (field, x, vars, table, { kept = null, slugs = null } = {}) => (x && typeof x === 'object' ? Object.values(x) : [x]).flatMap((t) => { const h = typeof t === 'string' && heldRead(field, t, vars, table, kept, slugs); return h ? [h] : []; });
export function heldOn(id, x, heldAt) {
  const held = heldAt.filter(([at, t]) => at.startsWith(`${id}.`) && Object.entries(x).some(([k, v]) => k !== 'collections' && JSON.stringify(v).includes(JSON.stringify(t))));
  if (held.length) x.collections = { ...(x.collections || {}), ...Object.fromEntries(held.map(([, t, c]) => [t, c])) };
  return x;
}

/* The CSS properties a stroke the reading holds (`border`, as the page read it) is written in, for the token the code
   names there (`field`, 'colour' or 'width'; a width's `side` where the sides differ): a CSS border's own properties only
   where the stroke is one (`inLayout`), else only the inset shadow to-code draws a stroke inside the box with (Figma's
   inside stroke; `-out` an outside one). A border that draws nothing (a native <button>'s reset, width 0) still carries
   a colour, which a stroke drawn as a shadow never shows: a disabled row's stroke read as a text token (2026-12-03).
   Tested by test-from-code.mjs. */
export function strokeProps(border, field, side = null) {
  const shadow = `box-shadow:${field}${border && border.align === 'outside' ? '-out' : ''}`;
  if (!border || !border.inLayout) return [shadow];
  const own = field === 'width' ? [side ? `border-${side}-width` : 'border-top-width'] : ['border-top-color', 'border-color', 'border', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-inline-start', 'border-inline-end', 'border-inline'];
  return [...own, shadow];
}


/* Whether a custom property is a token's own: the one the token build writes for it (tools/tokens/names.mjs
   tokenProperty: its name, with its collection in front where the build writes it per collection, `kept`, the
   settings' prefixedTokens, under the build's collection slugs, `slugs`), exactly. A property that merely ends in the
   token's words (`--ds-color-background-primary` for Color/Background/Primary) is another name the code chose, never
   this token's: read as the value it holds, which the compare holds to the design's token by value. */
export function writtenAs(custom, token, collection = '', { kept = null, slugs = null } = {}) {
  return custom === propertyOf(token, collection || null, kept && kept.size ? kept : null, slugs);
}
/* tokenProperty's css, or null where it names none, kept per `kept` and `slugs` (each held by the reading, never
   changed after it is made) and per token and collection: namedBy asks it of every row of the table for every var at
   every field, 10.8 s of a 36 s warm reading. */
const PROPERTIES = new WeakMap(), NO_NAMES = {};
function propertyOf(token, collection, kept, slugs) {
  const byKept = PROPERTIES.get(kept || NO_NAMES) || PROPERTIES.set(kept || NO_NAMES, new WeakMap()).get(kept || NO_NAMES);
  const memo = byKept.get(slugs || NO_NAMES) || byKept.set(slugs || NO_NAMES, new Map()).get(slugs || NO_NAMES);
  const k = JSON.stringify([token, collection]);
  if (!memo.has(k)) memo.set(k, tokenProperty(token, collection, kept, slugs).css || null);
  return memo.get(k);
}
/* The token a value's vars name (`vars`, outermost first, authoredVars), where one is that token's own property
   (writtenAs) and the token holds the value in one of its modes (a contextual field token is one colour on the
   background and another on a layer; a number to the reading's two decimals: Figma stores 4.8 as 4.800000190734863);
   else null. Several rows of one var: one name, the build writing it once. Rows of two names one var names (another
   library's copy the build left out, written as the token that holds it: names.mjs slugsOf) differ by nothing a sheet
   shows: the one the design names at this field of this part (`designed`, its bound names, each with the collection it
   records where it records one) where it is one of them, else the first. Only that pair: rows the build writes as one
   (`slugs` links one to the other, a copy to its holder) or that hold equal values in every mode; two tokens equal in
   one mode alone are two, the first taken as before. Tested by test-from-code.mjs. */
// (whether a var is a row's token: its own property, or the one its codeSyntax gives)
const isRow = (v, r, { kept = null, slugs = null } = {}) => writtenAs(v, r[0], r[3], { kept, slugs }) || (r[5] !== undefined && r[5] === v);
export function namedBy(kind, value, table, vars, { kept = null, slugs = null } = {}, designed = null) {
  const colour = ['background', 'text', 'icon', 'stroke'].includes(kind);
  const holds = (t) => (t[4] || [t[1]]).some((x) => (colour ? sameColour(x, value) : kind === 'family' ? typeof x === 'string' && firstFamily(x).toLowerCase() === firstFamily(value).toLowerCase() : sameAsRead(x, +value)));
  for (const v of vars || []) {
    const ts = table.filter((r) => isRow(v, r, { kept, slugs }) && holds(r));
    if (!ts.length) continue;
    const named = designed && new Set(ts.map((r) => r[0])).size > 1 && oneToken(ts, slugs, colour) && ts.find((r) => designed.has(r[0]) && (designed.get(r[0]) == null || designed.get(r[0]) === r[3]));
    return (named || ts[0])[0];
  }
  return null;
}
// (rows namedBy found for one var that the build writes as one token: another library's copy `slugs` links to its
// holder (names.mjs slugsOf: the holder's name and its collection's slug, so a same-named row in another collection is no link), or every row's every mode one value)
function oneToken(ts, slugs, colour) {
  const linked = ts.every((r) => ts.some((o) => o !== r && [[r, o], [o, r]].some(([x, y]) => { const at = slugs && slugs[`${x[3]}\0${x[0]}`]; return !!at && typeof at === 'object' && at.name === y[0] && (y[3] == null || collectionSlug(y[3], slugs) === at.slug); })));
  const vs = ts.flatMap((r) => r[4] && r[4].length ? r[4] : [r[1]]);
  const same = vs.length > 0 && vs.every((v) => v !== undefined && (colour ? sameColour(v, vs[0]) : sameAsRead(v, +vs[0])));
  return linked || same;
}
/* The tokens one box-shadow layer's lengths were written with, by place (x, y, blur, spread: CSS Backgrounds 3,
   https://www.w3.org/TR/css-backgrounds-3/#box-shadow, two to four lengths together, the colour before or after them):
   `text` is the layer as written, `l` its computed lengths, each token held to its own (namedBy). A var is a length or
   the colour by what its token holds; one no row names leaves the places untold, so none is named. Only a var written
   in the layer itself: one that leads to a token through another property is read as its value. Tested by test-from-code.mjs. */
export function shadowLengths(text, l, table, names = {}) {
  const lengths = [];
  for (const p of String(text || '').trim().match(/(?:[^\s()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))+/g) || []) {
    if (new RegExp(`^${NUMBER}(?:px|rem|em)?$`).test(p)) { lengths.push(null); continue; }
    // (a computed length: a place of its own, no token's)
    if (/^(?:calc|min|max|clamp)\(/i.test(p)) { lengths.push(null); continue; }
    const v = (/^var\(\s*(--[\w-]+)/i.exec(p) || [])[1];
    if (!v) continue;
    const held = table.filter((r) => isRow(v, r, names)).flatMap((r) => r[4] || [r[1]]);
    if (held.length && held.every((x) => typeof x === 'number')) lengths.push(v);
    else if (!held.length || !held.every((x) => parseColour(x))) return {};
  }
  return Object.fromEntries(['x', 'y', 'blur', 'spread'].flatMap((k, i) => { const t = lengths[i] && namedBy('space', l[k], table, [lengths[i]], names); return t ? [[k, t]] : []; }));
}
/* What each shadow a `text-shadow` or a `filter` casts was written with, `list` its computed shadows in that order (a
   drop-shadow()'s blur doubled, filterRead) and `css` the value as written: its `lengths`' tokens (shadowLengths) and its
   `color`'s, from that shadow's own text; none of either where the shadows written are not as many as those computed (a
   var() holding a whole list). A drop-shadow()'s third length is half Figma's radius (Filter Effects 1,
   https://www.w3.org/TR/filter-effects-1/#funcdef-filter-drop-shadow): the radius' token is the one written halved,
   `calc(var(--x) / 2)`; one written whole holds half the radius, and is read as its value. Tested by test-from-code.mjs. */
export function castBound(property, css, list, table, names = {}) {
  const drops = property === 'filter', args = '((?:[^()]|\\((?:[^()]|\\([^()]*\\))*\\))*)';
  const texts = !css ? [] : drops ? [...css.matchAll(new RegExp(`(?<![\\w-])drop-shadow\\(${args}\\)`, 'gi'))].map((m) => m[1]) : splitTop(css);
  return list.map((l, i) => {
    if (texts.length !== list.length) return { lengths: {}, color: null };
    const half = drops && /calc\(\s*var\(\s*(--[\w-]+)\s*\)\s*(?:\/\s*2|\*\s*0?\.5)\s*\)/i.exec(texts[i]);
    const { blur, ...offsets } = shadowLengths(texts[i], l, table, names), radius = half ? namedBy('space', l.blur, table, [half[1]], names) : null;
    const lengths = { ...offsets, ...(drops ? radius && { blur: radius } : blur && { blur }) };
    return { lengths, color: namedBy('background', l.color, table, texts[i].match(/--[\w-]+/g), names) };
  });
}
/* A fill or a border written with the custom property of a paint style the token file holds (`styles`), and no token's of
   that name: the style is said, since its paints are what the page draws and are what is read. A style named by a class or
   a mixin leaves nothing on the page to say it by. Tested by test-from-code.mjs. */
export function styleUnsaid(field, vars, styles, table, names = {}) {
  return [...new Set(vars)].flatMap((v) => { const s = !table.some((r) => isRow(v, r, names)) && styles.find((x) => writtenAs(v, x.name)); return s ? [`${field} written \`var(${v})\`, the paint style ${s.name}: its paints are read, not the style`] : []; });
}
/* A `<video>` element's fill (`s` its computed style): Figma's VIDEO paint at the scale mode its object-fit says
   (capabilities.json, fill-video), none where Figma has no word for that fit; `unsaid` what the contract holds no place
   for: which video it is, such a fit, and a place other than the middle, CSS's initial. Tested by test-from-code.mjs. */
export function videoPaint(s) {
  const mode = { cover: 'FILL', contain: 'FIT' }[s.objectFit], unsaid = ['a video fills it: which video, its `src`, the contract has no word for'];
  if (!mode) unsaid.push(`\`object-fit: ${s.objectFit}\` on a video: no Figma scale mode says it`);
  if (s.objectPosition !== '50% 50%') unsaid.push(`\`object-position: ${s.objectPosition}\` on a video: the contract has no word for it`);
  return { paint: { type: 'VIDEO', ...(mode && { scaleMode: mode }) }, unsaid };
}
/* How a vector's SVG stroke is drawn, beside its colour and width (`v`: its computed cap, dash, join and miter limit),
   as the contract's `border` fields: butt, the miter join and the limit 4 are both sides' defaults, left out as derive
   leaves them; `unsaid` a join Figma has no word for. Tested by test-from-code.mjs. */
export function svgStroke(v) {
  const num = (w) => +(+parseFloat(w) || 0).toFixed(2), dash = v.dash && v.dash !== 'none' ? v.dash.split(/[\s,]+/).filter(Boolean).map(num) : null;
  return { stroke: { ...(dash && { dash }), ...(/^(round|square)$/.test(v.cap) && { cap: v.cap }), ...(/^(round|bevel)$/.test(v.join) && { join: v.join }), ...(v.miter && num(v.miter) !== 4 && { strokeMiterLimit: num(v.miter) }) },
    unsaid: v.join && !/^(miter|round|bevel)$/.test(v.join) ? [`\`stroke-linejoin: ${v.join}\`: no Figma stroke joins so`] : [] };
}
/* The space between a list's items their margins make (`s` the list's computed style, `items` each `<li>`'s, in order), as
   a line: the contract's `listSpacing` is a text's, between items that are its own paragraphs, and these are parts. Margins
   that meet collapse to the largest above 0 and the least below it, summed (CSS2 §8.3.1). Null where none; a flex or grid
   list's gap and margins are its layout's. Self-contained: run in the page. Tested by test-from-code.mjs. */
export function listSpacingSaid(s, items) {
  if (/flex|grid/.test(s.display)) return null;
  const shown = items.filter((x) => x.display !== 'none'), px = (v) => parseFloat(v) || 0;
  const apart = shown.slice(1).map((x, i) => { const two = [px(shown[i].marginBottom), px(x.marginTop)]; return Math.max(0, ...two) + Math.min(0, ...two); });
  return apart.some((v) => v !== 0) ? `its items stand ${[...new Set(apart)].map((v) => `${v}px`).join(', ')} apart by their margins: the contract has a list's spacing inside one text only, and each item is read as a part` : null;
}
/* A colour written color-mix(): mixed with transparent alone it is that colour (`of`, as written) at an `opacity`, as
   css.mjs writes a paint's (CSS Color 5, https://www.w3.org/TR/css-color-5/#color-mix); two colours mixed are `mixed`, a
   value and no token's; null, no mix. The space it is mixed in may be left out, and Chrome leaves oklab, the default, out. A relative colour that keeps its origin's channels says the same (CSS Color 5 §4:
   the alpha written, or the origin's own times a number); one that changes a channel, or whose alpha is no number, is
   `relative`, a value. A paint's opacity is read only where the part's own property is written so: a custom property's
   value written so is that token's own colour (emptyRuleOf says it). Tested by test-from-code.mjs. */
export function mixRead(css) {
  const from = /^\s*(rgba?|hsla?|hwb|lab|oklab|lch|oklch|color)\(\s*from\s+(.*)\)\s*$/is.exec(css || '');
  if (from) {
    const words = from[2].replace(/\//g, ' / ').match(/(?:[^\s(]+(?:\([^()]*(?:\([^()]*\)[^()]*)*\))?)/g) || [], space = from[1].toLowerCase(), of = words.shift();
    const kept = space === 'color' ? (/^xyz/i.test(words.shift()) ? 'x y z' : 'r g b') : { rgb: 'r g b', hsl: 'h s l', hwb: 'h w b', lab: 'l a b', oklab: 'l a b', lch: 'l c h', oklch: 'l c h' }[space.replace(/a$/, '')];
    const [channels, alpha = 'alpha', more] = words.join(' ').split(' / '), share = /^(?:calc\(\s*alpha\s*\*\s*)?(\d*\.?\d+)(%?)\s*\)?$/i.exec(alpha);
    const opacity = /^alpha$/i.test(alpha) ? 1 : share ? Math.min(1, +(share[1] / (share[2] ? 100 : 1)).toFixed(4)) : null;
    return more === undefined && channels.toLowerCase() === kept && opacity !== null ? { of, opacity } : { relative: true };
  }
  const m = /^\s*color-mix\((.*)\)\s*$/is.exec(css || ''); if (!m) return null;
  const said = splitTop(m[1]).map((x) => x.trim()), [a, b, more] = /^in\s/i.test(said[0]) ? said.slice(1) : said, one = /^(.+?)\s+(\d*\.?\d+)%$/s.exec(a || '');
  return one && more === undefined && /^transparent$/i.test(b || '') ? { of: one[1], opacity: +(one[2] / 100).toFixed(4) } : { mixed: true };
}
/* The paint a background written as a colour mixed with transparent is: that colour's token at its `opacity`, where the
   colour is one var() whose token, in some mode, drawn at that opacity is the colour read (`read`); else null, and the
   value stands. Tested by test-from-code.mjs. */
export function mixedPaint(css, read, table, names = {}) {
  const m = mixRead(css), v = m && m.of && (/^var\(\s*(--[\w-]+)\s*\)$/i.exec(m.of) || [])[1], got = v && parseColour(read);
  if (!got) return null;
  const row = table.find((r) => isRow(v, r, names) && (r[4] || [r[1]]).some((x) => { const c = parseColour(x); return c && c.slice(0, 3).every((n, i) => Math.abs(n - got[i]) <= 1) && Math.abs(c[3] * m.opacity - got[3]) < 0.005; }));
  return !row ? null : m.opacity === 1 ? row[0] : { type: 'SOLID', color: row[0], opacity: m.opacity };
}
/* A text's fields (typedText's, no style picked) with the tokens its type was written with (`vars`: each property's
   custom properties, authoredVars): `typography` an object of its four fields where one is bound, else the string it was (a bound
   family or line height `{ token }`, as derive writes it: a bare string there is a family's own name or a stated line);
   letter spacing and indent beside it. `unsaid`: a binding the contract has no place for. Tested by test-from-code.mjs. */
export const TYPE_VARS = ['font-family', 'font-weight', 'font-size', 'line-height', 'font-style', 'letter-spacing', 'text-indent'];
export function typeBound(t, fields, vars, table, names = {}) {
  const out = { ...fields }, unsaid = [], by = (kind, p, v) => (v == null || v === '' ? null : namedBy(kind, v, table, vars[p], names));
  const weight = Object.hasOwn(WEIGHTS, t.weight) ? WEIGHTS[t.weight] : +t.weight || null;
  const bound = { fontFamily: by('family', 'font-family', t.family), fontWeight: by('number', 'font-weight', weight), fontSize: by('number', 'font-size', t.size), lineHeight: by('number', 'line-height', t.lineHeight) };
  const said = Object.values(bound).filter(Boolean);
  if (said.length && t.italic) unsaid.push(`type bound to ${said.join(', ')} on an italic text: the contract's type fields have no word for italic, so its values are read`);
  else if (said.length) out.typography = { fontFamily: bound.fontFamily ? { token: bound.fontFamily } : firstFamily(t.family), fontWeight: bound.fontWeight || weight, fontSize: bound.fontSize || t.size, lineHeight: bound.lineHeight ? { token: bound.lineHeight } : t.lineHeight, ...(t.axes && { variationSettings: t.axes }) };
  const style = (vars['font-style'] || []).find((v) => table.some((r) => isRow(v, r, names)));
  if (style) unsaid.push(`\`font-style: var(${style})\`: a font style's token names a face in Figma and a slant in CSS, so it is not read`);
  const ls = by('number', 'letter-spacing', parseFloat((t.own || {})['letter-spacing'])), indent = by('number', 'text-indent', out.paragraphIndent);
  if (ls) out.letterSpacing = ls;
  if (indent) out.paragraphIndent = indent;
  return { fields: out, unsaid };
}
/* A style layer's colour `l` in every mode its bound variable takes (the token table's rows, tokenTable: one with no
   value at the read mode gives its values in the others, as any row does), its own where it binds none or the table
   holds no row of it. Tested by test-from-code.mjs. */
export function shadeIn(table, l) {
  const b = l.bound && l.bound.color, t = b && table.find((r) => r[0] === b.name && (!b.collection || r[3] == null || r[3] === b.collection));
  return t ? [l.color, ...(t[4] || [t[1]])].filter((c) => typeof c === 'string') : [l.color];
}
/* The names one field of a part of the design binds (`e`, its anatomy entry at the props read; `field`, the reading's
   field after the part's id: gap, padding, background, border-width…), each to the collection it records for it
   (`collections`, a single one) or null: namedBy's `designed`. Only that field's own binding: a name the part binds
   elsewhere (its padding's, where the gap is read) chooses nothing. */
const FIELD_PATHS = { gap: [['layout', 'gap']], crossGap: [['layout', 'crossGap']], rowGap: [['layout', 'grid', 'rowGap']], columnGap: [['layout', 'grid', 'columnGap']], padding: [['layout', 'padding'], ['padding']], border: [['border', 'color']], 'border-width': [['border', 'width']], outline: [['border', 'color']], 'outline-width': [['border', 'width']], 'ring-radius': [['radius']], width: [['width'], ['bound', 'width']], height: [['height'], ['bound', 'height']] };
export function designedNames(e, field) {
  if (!e || typeof e !== 'object' || typeof field !== 'string') return null;
  const cs = (e.collections && typeof e.collections === 'object') ? e.collections : {}, out = new Map();
  const walk = (v) => { if (typeof v === 'string') out.set(v, typeof cs[v] === 'string' ? cs[v] : null); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  for (const path of FIELD_PATHS[field] || [[field]]) walk(path.reduce((v, k) => (v && typeof v === 'object' ? v[k] : undefined), e));
  return out.size ? out : null;
}

/* The text style a text's type is: the one of its family, size, line height and weight (a family either side does not
   record, a remote style's, narrows nothing). Several such are narrowed by what else code shows and the style records:
   letter spacing (em, against the reading's px), italic (the style's face word), case and decoration; one such alone is
   the style unless a field it records rules it out, then the values with their own spacing and case. A field the style
   does not record is unknown: it rules the style out of nothing and confirms it as nothing. One left, every field
   known, is the style; several, the one the design names at this spot (`designed`), every field of it known, as they
   then differ by nothing code can show. Else a tie, reported with each left and the values kept, never one picked by
   how often the library uses it; every one ruled out, the values, with the tie of all. */
export function styleFor(t, styles, designed = null) {
  const fam = (f) => String(f || '').replace(/["']/g, '').trim().toLowerCase();
  const slant = /\s*(italic|oblique)\b/i, own = t.own || {};
  const face = (w) => String(w).replace(slant, '').replace(/\s/g, '').toLowerCase();
  const hits = styles.filter((s) => s.size === t.size && Math.abs(s.size * s.lineHeight - t.lineHeight) < 0.6 && face(s.weight) === t.weight && (!fam(s.family) || !fam(t.family) || fam(s.family) === fam(t.family)));
  const tie = (list) => ({ value: typeValue(t), ...(list.length && { tie: list.map((s) => s.name).sort(compareNames) }) });
  if (!hits.length) return tie(hits);
  const ls = spacingFromCss(own['letter-spacing']) || 0, tc = textFromCss(CASE_ROWS, own) || 'original', td = textFromCss(DECORATION_ROWS, own) || 'none';
  // each field: true where the style records it and it matches, false where it records another, null where unrecorded
  const checks = (s) => [slant.test(String(s.weight)) === !!t.italic,
    typeof s.letterSpacing === 'number' ? Math.abs(s.letterSpacing * s.size - ls) < 0.05 : null,
    s.textCase == null ? null : String(s.textCase).toLowerCase() === tc,
    s.textDecoration == null ? null : String(s.textDecoration).toLowerCase() === td];
  const left = hits.filter((s) => !checks(s).includes(false)), known = (s) => !checks(s).includes(null);
  // (one hit is the style unless a field it records rules it out: then the values, its case or spacing kept)
  if (hits.length === 1) return left.length ? { token: hits[0].name } : { value: typeValue(t) };
  if (!left.length) return tie(hits);
  if (left.length === 1 && known(left[0])) return { token: left[0].name };
  const named = designed && left.find((s) => s.name === designed);
  if (left.length > 1 && named && known(named)) return { token: designed };
  return tie(left);
}

/* The axes a box scrolls on, as the contract's overflowDirection says them (Figma's), from its computed overflow; null
   where neither does. CSS computes an axis left open beside one that scrolls to auto (css-overflow-3 §3.1), so that
   box scrolls on both. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function scrollsAs(s) {
  const [x, y] = [s.overflowX, s.overflowY].map((v) => v === 'auto' || v === 'scroll');
  return x && y ? 'BOTH' : x ? 'HORIZONTAL' : y ? 'VERTICAL' : null;
}

/* The CSS values a part holds as written that it inherits unless it says its own (css-ui-4 §5.1.1, css-writing-modes-4 §3.2):
   its `cursor` and `writingMode`, each only where it is neither its initial value nor the one of the part it sits in. `s`
   the part's computed style, `up` that part's. Runs in the page (passed as source); tested by test-from-code.mjs. */
export function ownWords(s, up) {
  const own = (k, initial) => (s[k] && s[k] !== initial && s[k] !== up[k] ? { [k]: s[k] } : {});
  return { ...own('cursor', 'auto'), ...own('writingMode', 'horizontal-tb') };
}

/* The longhands of CSS's own list whose names start with `family`, but those `read`; a name others extend (font-variant,
   font-synthesis) is their shorthand, whose parts say it. */
const cssLonghands = (family, read) => { const all = Object.keys(cssProperties.initial); return all.filter((p) => p.startsWith(family) && !read.includes(p) && !all.some((q) => q.startsWith(`${p}-`))); };

/* What a box's computed style says that the contract has no field for, each as a note quoting it. BOX_UNSAID: the property,
   its initial value (mdn-data's) and the other values the walk does read. `s` the box's style, `up` its parent's, before and after its generated boxes' styles, those no reader took; `shaped`, its mask or clip was read as
   an arc or a path; `text`, its align-content places its words, which alignedOf reads. Runs in the page, handed in as unsaidSource, so it names nothing outside itself. */
const BOX_UNSAID = [['position', 'relative', 'absolute', 'fixed'], ['transition-duration'], ['animation-name'], ['background-blend-mode'], ['aspect-ratio'], ['perspective']].map(([p, ...read]) => [p, cssInitial(p), read]);
const GRID_UNSAID = ['grid-auto-rows', 'grid-auto-columns', 'grid-auto-flow', 'grid-template-areas'].map((p) => [p, cssInitial(p), []]);
// (every longhand of a background but those fillsFromCss and the place below read, and its blend, said above)
const BACKGROUND_UNSAID = cssLonghands('background-', ['color', 'image', 'size', 'repeat', 'position', 'position-x', 'position-y', 'blend-mode'].map((p) => `background-${p}`)).map((p) => [p, cssInitial(p)]);
export const unsaidSource = () => `(s, up, more) => (${unsaidOf})(s, up, more, ${[BOX_UNSAID, GRID_UNSAID, BACKGROUND_UNSAID].map((x) => JSON.stringify(x)).join(', ')})`;
export function unsaidOf(s, up, { shaped = false, text = false, before = null, after = null } = {}, box = BOX_UNSAID, grid = GRID_UNSAID, ground = BACKGROUND_UNSAID) {
  const out = [], say = (p, v) => out.push(`\`${p}${v === undefined ? '' : `: ${v}`}\`: the contract has no word for it`);
  const of = (p) => s[p.replace(/-(\w)/g, (_, c) => c.toUpperCase())], isGrid = /grid/.test(s.display || '');
  for (const [p, initial, read] of [...box, ...(isGrid ? grid : [])]) { const v = of(p); if (v && !v.split(', ').every((x) => x === initial || read.includes(x))) say(p, v); }
  // (a layer placed off its start; one its box's own size, or placed at the centre as cover and contain are, has none to say;
  // an image cover or contain places at its start is one off that centre, a gradient, of no size of its own, the box's)
  if (s.backgroundImage && s.backgroundImage !== 'none' && s.backgroundPosition) {
    const sizes = String(s.backgroundSize || 'auto').split(', '), images = [''];
    let depth = 0, quoted = false;
    for (const ch of s.backgroundImage) { if (ch === '"') quoted = !quoted; else if (!quoted) depth += ch === '(' ? 1 : ch === ')' ? -1 : 0; if (ch === ',' && !depth && !quoted) images.push(''); else images[images.length - 1] += ch; }
    if (s.backgroundPosition.split(', ').some((v, i) => { const z = sizes[i % sizes.length]; const fitted = /^(cover|contain)$/.test(z); return (v !== '0% 0%' || (fitted && !/gradient\(/.test((images[i] || '').split('"')[0]))) && z !== '100% 100%' && !(v === '50% 50%' && fitted); })) say('background-position', s.backgroundPosition);
  }
  // (how a background is held, placed and cut, where one is drawn: a colour alone is only cut; words filled by it are read,
  // and a glyph's own drawing is its mark's, to-code markRoom)
  const pictured = !!s.backgroundImage && s.backgroundImage !== 'none', filled = pictured || (!!s.backgroundColor && !/^rgba\(.*, 0\)$|^transparent$/.test(s.backgroundColor));
  if (!shaped) for (const [p, initial] of ground) { const v = of(p), cut = p === 'background-clip'; if (v && (cut ? filled : pictured) && !v.split(', ').every((x) => x === initial || (cut && text && x === 'text'))) say(p, v); }
  // (auto is read, scrollsAs; `scroll` too, but for the bars it keeps where nothing overflows)
  const scrolls = [s.overflowX, s.overflowY].map((v) => (v === 'scroll' ? v : null));
  if (scrolls[0] && scrolls[0] === scrolls[1]) say('overflow', scrolls[0]); else scrolls.forEach((v, i) => v && say(`overflow-${'xy'[i]}`, v));
  if (!shaped) for (const p of ['mask-image', 'clip-path']) if (of(p) && of(p) !== 'none') say(p, of(p));
  // (a transform the walk reads is a turn in the plane, or a mirror along an axis, each with its move: from-code-places
  // unturn; a turn about another axis, a slant, a size, a mirror turned and any matrix3d() are none)
  const off = (n) => Math.abs(Math.abs(n) - 1) > 1e-4, m = /^matrix\(([^)]+)\)$/.exec(s.transform || ''), [a, b, c, d] = m ? m[1].split(',').map(Number) : [];
  const near = (x) => Math.abs(x) < 1e-6, taken = !!m && !off(Math.hypot(a, b)) && !off(Math.hypot(c, d)) && ((near(b) && near(c)) || (near(a - d) && near(b + c)));
  if (s.rotate && s.rotate !== 'none' && !/^(z\s+|0\s+0\s+1\s+)?\S+$/.test(s.rotate)) say('rotate', s.rotate);
  if (s.scale && s.scale !== 'none' && s.scale.split(' ').some((v) => off(+v))) say('scale', s.scale);
  if (s.transform && s.transform !== 'none' && !taken) say('transform', s.transform);
  if (s.zoom && off(+s.zoom)) say('zoom', s.zoom);
  if (/^--/.test(s.positionAnchor || '')) say('position-anchor', s.positionAnchor);
  if (!text && s.alignContent && s.alignContent !== 'normal' && !(/flex/.test(s.display) && s.flexWrap === 'nowrap')) say('align-content', s.alignContent);
  const SIDES = ['Top', 'Right', 'Bottom', 'Left'], wide = (x) => SIDES.filter((k) => parseFloat(x[`border${k}Width`]) > 0 && x[`border${k}Style`] !== 'none');
  const one = (vs) => (new Set(vs).size === 1 ? vs[0] : vs.join(', ')), drawn = wide(s);
  const styles = drawn.map((k) => s[`border${k}Style`]), colours = drawn.map((k) => s[`border${k}Color`]);
  if (styles.some((v) => !['solid', 'dashed', 'hidden'].includes(v)) || new Set(styles).size > 1) say('border-style', one(styles));
  if (new Set(colours).size > 1) say('border-color', colours.join(', '));
  const shapes = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map((k) => s[`corner${k}Shape`]);
  // (a computed corner is a superellipse(), round's superellipse(1): https://drafts.csswg.org/css-borders-4/#corner-shape-value)
  if (shapes.some((v) => v && v !== 'round' && v !== 'superellipse(1)')) say('corner-shape', one(shapes));
  for (const [name, f] of [['::before', before], ['::after', after]]) {
    if (!f || !f.content || f.content === 'none' || f.content === 'normal' || f.display === 'none') continue;
    const paints = (f.backgroundColor && !/^rgba\(.*, 0\)$|^transparent$/.test(f.backgroundColor)) || (f.backgroundImage && f.backgroundImage !== 'none') || (f.boxShadow && f.boxShadow !== 'none') || wide(f).length > 0;
    if (paints || f.content !== '""') say(name);
  }
  return out;
}

/* Every rule of `sheets` in sheet order, handed to `take` one by one, then the rules inside it (an @import's sheet, a
   group's) unless `take` answers true. A sheet of another origin gives its rules to no script (cssom-1, cssRules): passed over
   here, said once by name in from-code-places emptyRuleOf, whose own walk keeps each rule's parent and layer. Runs in the
   page, handed in as source (textTypeSource, stateModesSource). Tested by test-from-code.mjs. */
export function eachRule(sheets, take) {
  const visit = (rules) => { for (const r of rules || []) { if (take(r) === true) continue; if (r.styleSheet) open(r.styleSheet); else visit(r.cssRules); } };
  const open = (sh) => { let rules = null; try { rules = sh.cssRules; } catch { /* another origin's: said there */ } visit(rules); };
  for (const sh of sheets) open(sh);
}

/* What the page reads of a text's type: its computed values, and what a text with no style says beside them (spacing,
   case, decoration). A line an ancestor draws is drawn on the text and not in its own computed value (decoration is
   not inherited): propagated to what is in the flow, a flex item too, never to what is out of it or inside an atomic
   inline (CSS Text Decoration 3 §2), so each ancestor's is taken up to the first such box. Runs in the page, so it
   names nothing outside itself: it is handed in as textTypeSource, CSS's own words written into it. */
// (the properties that change how a text is drawn and that the contract has no field for, each with its initial value and
// the others that are read or draw the same: every longhand of the font but those a type is made of (TYPE_VARS); `normal` computes to
// 0px between words, css-text-4 §10.1, and to 100% for a face's width, css-fonts-4 §2.3, whose name mdn-data has not;
// and every longhand of the text but those read here, and those that change nothing beside one said: the edge a box is
// trimmed to, a mark's colour and place; text-wrap-mode is read as white-space, its shorthand. Chrome computes text-autospace unset as no-autospace, where mdn-data says
// normal, and text-decoration-inset as 0px)
export const TEXT_READ = ['text-align', 'text-decoration-color', 'text-decoration-line', 'text-decoration-skip-ink', 'text-decoration-style', 'text-decoration-thickness', 'text-indent', 'text-overflow', 'text-shadow', 'text-transform', 'text-underline-offset', 'text-wrap-style'];
const TEXT_BESIDE = ['text-box-edge', 'text-emphasis-color', 'text-emphasis-position', 'text-wrap-mode'];
const TEXT_UNSAID = Object.fromEntries([...cssLonghands('font-', TYPE_VARS), ...cssLonghands('text-', [...TEXT_READ, ...TEXT_BESIDE])].map((p) => [p, [cssInitial(p)]])
  .concat([['text-autospace', ['no-autospace']], ['text-decoration-inset', ['0', '0px']], ['font-stretch', ['normal', '100%']], ['word-spacing', [cssInitial('word-spacing'), '0px']]], ['text-transform', 'font-variant-caps'].map((p) => [p, [cssInitial(p), ...CASE_ROWS.filter((r) => r[1] === p).map((r) => r[2])]])));
export const textTypeSource = () => `(n, s, W) => (${textTypeOf})(n, s, W, ${JSON.stringify(CSS_WIDE)}, ${JSON.stringify(TEXT_UNSAID)}, ${eachRule})`;
export function textTypeOf(n, s, WEIGHT, wide = CSS_WIDE, noField = TEXT_UNSAID, each = eachRule) {
  const px = (v) => +(+parseFloat(v) || 0).toFixed(2);
  const lines = new Set(), drawers = [];
  for (let at = n, c = s; ;) {
    if (c.textDecorationLine && c.textDecorationLine !== 'none') drawers.push(c);
    for (const l of String(c.textDecorationLine || '').split(' ')) if (l && l !== 'none') lines.add(l);
    // (a flex or grid item's display computes as a block's, so an inline one here is an atomic inline; its float does
    // nothing and is still computed as written, so a floated flex item wrongly stops the walk: known, not handled)
    if (/^(absolute|fixed)$/.test(c.position) || (c.float && c.float !== 'none') || /^inline-/.test(c.display) || !at || !at.parentElement) break;
    at = at.parentElement; c = getComputedStyle(at);
  }
  // (and the decoration's face no style holds, said beside a style as beside values, as derive says it: ink skipping turned
  // off, CSS's none; its auto is Figma's default, said by neither)
  let face = s.textDecorationSkipInk === 'none' ? { textDecorationSkipInk: false } : null;
  // (hanging punctuation, which a browser lacking it computes nothing of: read from the sheet's feature test of it,
  // css.mjs's @supports (code-standard rule 68), the last whose rule selects the text, by sheet order; one that computes
  // it, as computed). By sheet order alone, as to-code writes it: one layer, conditions inside :where, each test right
  // after its rule, on the text itself; a project's sheet that layers, outweighs or inherits it otherwise is not weighed,
  // nor an @container or outer @supports around it)
  let hang = s.hangingPunctuation;
  const unsaid = [];
  if (hang === undefined) {
    each(n.ownerDocument.styleSheets, (r) => {
      const m = r.conditionText && /^\(\s*hanging-punctuation\s*:\s*([^)]+?)\s*\)$/.exec(r.conditionText);
      if (m) { for (const x of r.cssRules || []) { let hit = false; try { hit = !!x.selectorText && n.matches(x.selectorText); } catch { unsaid.push(`\`${x.selectorText}\`: a selector the page cannot match, so its \`hanging-punctuation: ${m[1]}\` is not read`); } if (hit) hang = m[1]; } return true; }
      return !!(r.media && r.media.mediaText && !matchMedia(r.media.mediaText).matches);
    });
  }
  if (hang && hang !== 'none' && !wide.includes(hang.toLowerCase())) (face || (face = {})).hangingPunctuation = true;
  // (the spacing between words drawn one block per paragraph, to-markup's data-paragraph: the row gap of the grid they
  // are laid out in, css.mjs's, which it computes whatever its paragraphs, one or several)
  const blocks = [...n.children].flatMap((x) => (x.hasAttribute('data-words') ? [...x.children] : [x])).some((x) => x.hasAttribute('data-paragraph'));
  const gap = /grid/.test(s.display) && blocks ? px(s.rowGap) : 0;
  if (gap > 0) (face || (face = {})).paragraphSpacing = gap;
  // the line's own face, as the box that draws it says it (CSS Text Decoration 4 §2.2 to §2.4, §2.8), and the indent and
  // wrap: each in the snapshot's form, one at its initial value said by neither side; a value no field holds is `unsaid`
  const say = (p, v) => unsaid.push(`\`${p}: ${v}\`: the contract has no word for it`), put = (k, v) => { (face || (face = {}))[k] = v; };
  const span = (v) => { const m = /^(-?[\d.]+(?:e[-+]?\d+)?)(px|%)$/i.exec(v); return m && px(m[1]) + m[2]; };
  const faceOf = (c) => [c.textDecorationStyle, c.textUnderlineOffset, c.textDecorationThickness, c.textDecorationColor];
  const [style, offset, thick, colour] = drawers.length ? faceOf(drawers[0]) : [];
  if (drawers.some((c) => String(faceOf(c)) !== String(faceOf(drawers[0])))) unsaid.push('lines drawn by several boxes, each with a face of its own: the nearest one\'s read, the contract holding one');
  if (style === 'wavy' || style === 'dotted') put('textDecorationStyle', style); else if (style && style !== 'solid') say('text-decoration-style', style);
  for (const [k, p, v] of [['textDecorationOffset', 'text-underline-offset', offset], ['textDecorationThickness', 'text-decoration-thickness', thick]]) {
    if (!v || v === 'auto') continue;
    if (span(v)) put(k, span(v)); else say(p, v);
  }
  // (the text's own colour is what a line takes unasked, currentcolor: said only where it is another)
  if (colour && colour !== s.color) {
    const m = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(colour), a = m && m[4] !== undefined ? +m[4] : 1;
    const rgb = m && m.slice(1, 4).map((v) => Math.round(+v));
    put('textDecorationColor', !m ? colour : a >= 0.9995 ? `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}` : `rgb(${rgb.join(' ')} / ${+a.toFixed(3)})`);
  }
  // (a list item's marker outside its box, css-lists-3 §3.3: its words hang beside it)
  if (s.display === 'list-item' && s.listStylePosition === 'outside' && (s.listStyleType !== 'none' || (s.listStyleImage && s.listStyleImage !== 'none'))) put('hangingList', true);
  const indent = s.textIndent && span(s.textIndent);
  if (indent && /px$/.test(indent) && parseFloat(indent) > 0) put('paragraphIndent', parseFloat(indent)); else if (s.textIndent && !(indent && parseFloat(indent) === 0)) say('text-indent', s.textIndent);
  if (s.textWrapStyle === 'balance' || s.textWrapStyle === 'pretty') put('textWrapStyle', s.textWrapStyle); else if (s.textWrapStyle && s.textWrapStyle !== 'auto') say('text-wrap-style', s.textWrapStyle);
  // (each font axis it sets, css-fonts-4 §6.12's list of a tag and a number, but one its weight, width and slant already set
  // to that value, §7.12, as derive.cjs axesBeside leaves it out; a list that reads as none is said below, whole)
  const listed = s.fontVariationSettings, found = [...String(listed || '').matchAll(/"([^"]{4})" (-?[\d.]+(?:e[-+]?\d+)?)/g)], whole = !!listed && found.map((m) => m[0]).join(', ') === listed;
  const given = { wght: +s.fontWeight, ...((s.fontStretch || '100%') === '100%' && { wdth: 100 }), ...(s.fontStyle === 'normal' && { slnt: 0, ital: 0 }) }, axes = whole ? found.map((m) => [m[1], +m[2]]).filter(([k, v]) => v !== given[k]) : [];
  for (const [p, silent] of Object.entries(noField)) { if (whole && p === 'font-variation-settings') continue; const v = s[p.replace(/-(\w)/g, (_, c) => c.toUpperCase())]; if (v && !silent.includes(v)) say(p, v); }
  return { size: px(s.fontSize), lineHeight: px(s.lineHeight), weight: WEIGHT[s.fontWeight] ?? String(s.fontWeight), italic: s.fontStyle !== 'normal', family: s.fontFamily, own: { 'letter-spacing': s.letterSpacing, 'text-transform': s.textTransform, 'font-variant-caps': s.fontVariantCaps, 'text-decoration-line': [...lines].join(' ') || 'none' }, ...(axes.length && { axes: Object.fromEntries(axes) }), ...(face && { face }), ...(unsaid.length && { unsaid }) };
}

/* A text's type (textTypeOf's) as the contract says it: the style that holds its values, else those values (`raw`: the
   toolkit's own rendering wrote them so) with the spacing, case and decoration beside them (rules.mjs, as css.mjs
   writes them). A text matched to a style by size, line height and weight reads as that style alone; what the design
   says of the layer takes nothing out. `fields` is the element's; `pick` how a style was chosen. */
export function typedText(t, { styles = [], raw = false, designed = null } = {}) {
  const type = { ...t, family: firstFamily(t.family) }, own = t.own || {};
  const pick = raw ? { value: typeValue(type) } : styleFor(type, styles, designed);
  const fields = { typography: pick.token ?? pick.value };
  if (!pick.token) {
    const ls = spacingFromCss(own['letter-spacing']), tc = textFromCss(CASE_ROWS, own), td = textFromCss(DECORATION_ROWS, own);
    if (ls !== undefined) fields.letterSpacing = ls;
    if (tc) fields.textCase = tc;
    if (td) fields.textDecoration = td;
  }
  // (a font axis is a field of the values' own, css.mjs's; a style's name says the whole type and no axis beside it)
  if (t.axes && !pick.token) fields.typography = { fontFamily: type.family, fontSize: t.size, fontWeight: WEIGHTS[t.weight] ?? (+t.weight || t.weight), ...(t.italic && { italic: true }), lineHeight: t.lineHeight, variationSettings: t.axes };
  Object.assign(fields, t.face);
  return { pick, fields, ...(pick.token && t.axes && { unsaid: axesUnsaid(t) }) };
}
/* A text's font axes beside a style its code names or draws, which the contract has nowhere to hold: said. */
export const axesUnsaid = (t) => (t.axes ? [`\`font-variation-settings: ${Object.entries(t.axes).map(([k, v]) => `"${k}" ${v}`).join(', ')}\`: beside a text style, whose name says no axis; not read`] : []);

/* A value the code draws as the design does, written raw or left unset (a 0 padding, no radius), takes the design's
   token for it: the drawing binds what the design binds. `value` is a token's value by its name. */
/* Whether a placed component's markup carries one arg of its mapping: the arg's own attribute (size, data-size, aria-)
   first; else a data attribute holding the value (data-hierarchy for variant). A flag is on where its attribute is there
   and not "false" (markup that writes every flag as a string: selected="false"), off where it is absent or "false";
   absent only where the element takes that attribute (`takes`, flagsTakenBy; none given, every one). Never class, style
   or the walk's own marks. */
// (the yes-or-no attributes HTML still has, https://html.spec.whatwg.org/multipage/indices.html#attributes-3: the obsolete ones, compact and nowrap among them,
// are names libraries give props of their own, so one absent says nothing; each held to the published list by test-web-names)
export const HTML_BOOLEAN = new Set(['disabled', 'checked', 'selected', 'readonly', 'required', 'hidden', 'open', 'multiple', 'autofocus', 'inert', 'novalidate', 'formnovalidate', 'default', 'reversed', 'ismap', 'allowfullscreen', 'async', 'defer', 'nomodule', 'playsinline', 'loop', 'muted', 'controls', 'autoplay']);
/* Which of HTML's boolean attributes (`flags`) an element takes, lower case, as its DOM properties say them
   (a <label> has no `required`), with those of the controls inside it that are its own (`controls`), which its host
   states them for; null for a custom element, whose attributes are its own to name. Runs in the page (passed as
   source); tested by test-from-code.mjs. */
export function flagsTakenBy(n, controls, flags) {
  if (n.tagName.includes('-')) return null;
  const has = new Set();
  for (const el of [n, ...controls]) for (const k in el) if (flags.includes(k.toLowerCase())) has.add(k.toLowerCase());
  return [...has];
}

/* The boolean attributes (`flags`) a placed host's own inner controls state for it: those the host has no such attribute
   for (a <label> round a required input), stated by every control inside that takes it (never one checked radio of a
   group's); an <input type="hidden"> beside one is passed over, disabled is innerDisabled's, and a picker's readonly
   text box (a combobox, or one that opens a popup: aria-haspopup neither "false" nor empty, WAI-ARIA) only stops typing: its value still changes, so it is not read-only. Without
   them the host's absence was read as off (report ae471d87). None for a custom element, which names its own. Runs in the
   page (passed as source); tested by test-from-code.mjs. */
export function flagsInside(n, controls, flags) {
  if (n.tagName.includes('-')) return [];
  const takes = (el, f) => { for (const k in el) if (k.toLowerCase() === f) return true; return false; };
  return flags.filter((f) => { if (f === 'disabled' || takes(n, f)) return false; const own = controls.filter((c) => takes(c, f) && c.type !== 'hidden' && !(f === 'readonly' && (c.getAttribute('role') === 'combobox' || !['', 'false'].includes(c.getAttribute('aria-haspopup') ?? '')))); return own.length > 0 && own.every((c) => c.hasAttribute(f)); });
}

/* The attribute an element carries an arg as, its value, else undefined: by the arg's own name, one to-markup renamed
   already back under its contract's (attrsByArg). Tested by test-from-code.mjs (carries). */
export function attrOf(attrs, k) {
  // (an arg as markup spells an attribute: isChecked as is-checked, the house's own words for a placed web component)
  const kk = String(k).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  return attrs[k] ?? attrs[`data-${k}`] ?? attrs[`aria-${k}`] ?? (kk !== k ? attrs[kk] ?? attrs[`data-${kk}`] : undefined);
}
export function carries(attrs, k, v, taken = null, takes = null) {
  const kk = String(k).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const own = attrOf(attrs, k);
  if (v === true) return own != null && own !== 'false';
  // (an attribute written "false" is off; one absent is off only where it is HTML's own boolean attribute, which its
  // absence states false (HTML, boolean attributes: https://html.spec.whatwg.org/multipage/common-microsyntaxes.html#boolean-attributes);
  // a data- or aria- flag, or any other, absent says nothing; nor does one the element has no such attribute for, as a
  // <label> has no required: report e6571c5a)
  if (v === false) return own === 'false' || (own == null && HTML_BOOLEAN.has(kk) && (!takes || takes.includes(kk)));
  if (own != null) return own === String(v);
  // (never another arg's own attribute (`taken`, every arg the mapping names): a select's data-appearance="default" is its
  // appearance, never its state at default)
  const theirs = (n) => taken && [...taken].some((a) => { const b = String(a).replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase(); return n === `data-${a}` || n === `data-${b}`; });
  return Object.entries(attrs).some(([n, x]) => n.startsWith('data-') && !/^data-(contract-id|figma-)/.test(n) && !theirs(n) && x === String(v));
}

/* Every arg a mapping's tables name (each an axis's options, or a mapping's combinations, by name to its args, bare or
   under `args`), never `pseudo`, `on` or `args` itself: the attributes no other axis is read off (carries' `taken`).
   Tested by test-from-code.mjs. */
export function mappingArgs(tables) {
  return new Set((tables || []).flatMap((t) => Object.values(t && typeof t === 'object' ? t : {}).flatMap((x) => (x && typeof x === 'object' ? Object.keys(x.args || x).filter((a) => !['pseudo', 'on', 'args'].includes(a)) : []))));
}
