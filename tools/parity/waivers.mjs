/*
 * tools/parity/waivers.mjs — gate 6, the waiver policy, part of the design-to-code parity
 * engine (README.md here; the method is skills/design-code-parity).
 *
 * How a waiver excuses a difference, and when it has gone stale (§6).
 *
 * Each project's differ compares its own documents in its own way; the
 * policy for the excuse is this one, so a waiver means the same thing on
 * every project. Two projects wrote it separately and each had half: one
 * bounded a waiver by the size of the difference it excuses, the other
 * failed a waiver whose difference had gone and checked a claim that two
 * layers are one element.
 *
 * A waiver is an object (a string is read as its reason, and refused by
 * `checkWaiver` for want of an owner):
 *   { reason, fix: 'figma' | 'code' | 'toolkit', within?, sameAs? }   a difference someone will close
 *   { reason, content: true, within? }                     live data the frame cannot state
 *   { reason, decision: true, within? }                    a ruled translation nobody will change
 *   { reason, decision: 'unset' }                          on a number: the page sets nothing, ruled so
 *   { reason, <owner>, is: 1117 }                          on a number: the value the page holds by rule
 * A number takes `within`, `is` or `decision: 'unset'` (numeric.mjs NUMERIC);
 * `within` and `is` are refused elsewhere.
 * One owner a waiver: `fix`, `content` and `decision` exclude each other.
 *
 * `decision: 'unset'` excuses exactly a page that sets nothing — the prop
 * reads 0 or a keyword (`none`, `normal`, `auto`) — and nothing else. It
 * exists because the gate forced that ruling to be written as a bound equal
 * to the whole expected value (`Main.min-height { decision, within: 1117 }`
 * on some fifty screens, 171 of 207 such rows on two projects), which also
 * passed any number from 0 to 2234 the page might start to set.
 *
 * `is` excuses exactly the value the page holds by rule, whatever the frame
 * draws: a page's Main is the window (1117) where the frame draws it as tall
 * as its content. It exists because the rule was written as a distance, the
 * frame's height less the window's, and each change of a text style moved
 * that distance on a dozen screens by hand. Held as near as the project holds
 * a length (`parity.tolerances.length`, exact by default).
 */
import { NUMERIC } from './numeric.mjs';
import { isProp } from './schema.mjs';
import { variantValues } from '../shared/names.js';

/* The numbers `is` does not take: it is held as near as a length. */
const NOT_A_LENGTH = /^(opacity|border-radius|rotate)$/;

export const FIELDS = new Set(['reason', 'within', 'is', 'sameAs', 'content', 'decision', 'fix']);
/* The numbers a page leaves at 0 or a keyword when it sets nothing: what a
   `decision: 'unset'` may rule on. A size or a position at 0 is a box drawn
   empty or in place, which is a difference to bound, not a property unset. */
export const UNSETTABLE = /^(padding-(top|right|bottom|left)|(min|max)-(width|height)|(row|column)-gap|line-height|letter-spacing)$/;
/* Who closes a difference: the design, the build, or the toolkit — a snapshot
   plugin or engine that records or compares the thing wrong. A toolkit bug
   filed as 'figma' sat in the designer's list, where nobody acts on one
   (a mirror recorded as a 180° turn, 2026-11-05). */
export const OWNERS = ['figma', 'code', 'toolkit'];
/* A reason that says the toolkit closes it: "the fix is in the snapshot plugin", "the parity engine should record…".
   A plugin or engine of the project's own is code, so the toolkit's are named as such. */
export const TOOLKIT_FIX = /\bfix(?:es|ed)? (?:is |lies |belongs )?(?:in|to) the (?:toolkit|(?:snapshot|parity) (?:plugin|engine|walk))\b|\bthe (?:toolkit|(?:snapshot|parity) (?:plugin|engine)|snapshot) (?:should|must|needs to) (?:carry|record|read|compare|measure)\b/i;

/* An accessibility waiver: `[Axis=Value, … :: ]a11y:<rule>`, the rule an accessibility row's (ax.mjs judge: `axe:color-contrast`,
   `unreachable`, `missing`, …), scoped to the variants whose values its prefix names. It excuses that rule's rows at those
   variants, a person's ruling or a fix someone owes; it takes no bound, since a row has no size. `unmeasured` is no rule
   to waive: it never fails a run (design-code-parity gates.md *The accessibility leg*). */
export const A11Y = 'a11y:';
export const a11yRuleOf = (key) => { const s = key.includes(' :: ') ? key.slice(key.indexOf(' :: ') + 4) : key; return s.startsWith(A11Y) ? s.slice(A11Y.length) : null; };
/* An axis and its value compared as words, case and spacing aside: the run names a variant by Figma's axes (`Feedback=Danger`),
   a stored reading by the contract's props (`feedback: 'danger'`, `showIcon: false` for `Show icon=False`). */
const word = (x) => String(x).toLowerCase().replace(/[^a-z0-9]/g, '');
/** Every mapped folder's waivers (project.mjs loadParity's `targets`), a variant's own keyed under its variant's name, so
   they scope as the run scopes them: Map(folder → { key: waiver }). Whole in itself: reading-gate.mjs sends its text to
   a base that has no such function. */
export function waiversByFolder(targets) {
  const own = (t) => [...(t.variants || new Map())].flatMap(([v, x]) => Object.entries((x && x.own) || {}).map(([k, w]) => [k.includes(' :: ') ? k : `${v} :: ${k}`, w]));
  return new Map((targets || []).filter((t) => t.folder && t.mapping).map((t) => [t.folder, { ...t.mapping.waivers, ...Object.fromEntries(own(t)) }]));
}
/** The declared key that excuses an accessibility row of `rule` at a variant whose values are `values` ({ axis: value }), or null. */
export function a11yWaiver(declared, values, rule) {
  const have = new Set(Object.entries(values || {}).map(([a, b]) => `${word(a)}=${word(b)}`));
  for (const k of Object.keys(declared || {})) {
    if (a11yRuleOf(k) !== rule) continue;
    const i = k.indexOf(' :: ');
    if (i < 0 || Object.entries(variantValues(k.slice(0, i))).every(([a, b]) => have.has(`${word(a)}=${word(b)}`))) return k;
  }
  return null;
}

/** A waiver key's layer and prop: `[Variant :: ]Layer.prop`, or a bare layer (an app waiver for a layer the product may not draw). */
export function keyParts(key) {
  const s = key.includes(' :: ') ? key.slice(key.indexOf(' :: ') + 4) : key;
  for (let i = s.lastIndexOf('.'); i > 0; i = s.lastIndexOf('.', i - 1)) if (isProp(s.slice(i + 1))) return { layer: s.slice(0, i), prop: s.slice(i + 1) };
  return { layer: s, prop: null };
}

/*
 * What is wrong with one declared waiver's shape, one line each (gate 6, at
 * load). Written after a review found `fix` and `accepted` declared and read by
 * nothing, 41 and 6 open waivers on one project and the other citing a pixel
 * figure in prose — "3.5px narrower" — that nothing held them to, so the 3.5
 * could become 30 in green. A number is bounded by the size it excuses; every
 * waiver says who closes it, or that it is live data or a ruling; a field the
 * engine does not read is refused rather than trusted.
 */
export function checkWaiver(key, waiver) {
  const out = [];
  const w = typeof waiver === 'string' ? { reason: waiver } : waiver;
  if (!w || typeof w !== 'object' || Array.isArray(w)) return [`${key}: a waiver is { reason, fix | content | decision, within? | is? }`];
  const a11y = a11yRuleOf(key);
  if (a11y !== null) {
    // (an accessibility row has no size and no layer: a rule, an owner and a reason, nothing else)
    if (!a11y || a11y === 'unmeasured') out.push(`${key}: a11y: names the rule of the rows it excuses (axe:color-contrast, unreachable, …); unmeasured never fails a run, so it is not waived`);
    for (const f of ['within', 'is', 'sameAs']) if (w[f] !== undefined) out.push(`${key}: an accessibility waiver takes no ${f} — a row has no size or layer`);
    if (w.decision === 'unset') out.push(`${key}: decision 'unset' rules a number; an accessibility ruling is decision: true`);
    if (w.content !== undefined) out.push(`${key}: an accessibility row is no live data: its owner is fix or decision`);
  }
  for (const f of Object.keys(w)) if (!FIELDS.has(f)) out.push(`${key}: "${f}" is not a waiver field (${[...FIELDS].join(', ')}) — nothing reads it`);
  if (typeof w.reason !== 'string' || !w.reason.trim()) out.push(`${key}: no reason`);
  if (w.content !== undefined && w.content !== true) out.push(`${key}: content is true or absent`);
  if (w.decision !== undefined && w.decision !== true && w.decision !== 'unset') out.push(`${key}: decision is true, 'unset' or absent`);
  if (w.fix !== undefined && !OWNERS.includes(w.fix)) out.push(`${key}: fix is ${OWNERS.map((o) => `'${o}'`).join(', ')}, not ${JSON.stringify(w.fix)}`);
  const owners = ['fix', 'content', 'decision'].filter((f) => w[f] !== undefined);
  if (!owners.length) out.push(`${key}: no owner — fix: 'figma', 'code' or 'toolkit' says who closes it; content or decision says nobody will`);
  // a ruling nobody will change cannot also be a fix someone will make, or live data
  if (owners.length > 1) out.push(`${key}: one owner — ${owners.join(' and ')} say different things about who closes it`);
  // a reason that puts the fix in the toolkit, filed under someone else: the
  // mirror waiver said "the fix is in the snapshot plugin" under fix: 'figma',
  // listed as the designer's, and nobody acted on it (2026-11-05)
  if ((w.fix === 'figma' || w.fix === 'code') && TOOLKIT_FIX.test(w.reason || '')) out.push(`${key}: the reason puts the fix in the toolkit, so fix is 'toolkit', not '${w.fix}'`);
  const { prop } = a11y !== null ? { prop: null } : keyParts(key);
  const numeric = prop && NUMERIC.has(prop);
  if (w.decision === 'unset') {
    // a bare layer (an app waiver, often globbed) spreads onto every prop it
    // measures, and every non-number read as "nothing set" (round 3, S9)
    if (!prop) out.push(`${key}: decision 'unset' rules one property, so the key names it (Layer.prop)`);
    else if (!UNSETTABLE.test(prop)) out.push(`${key}: decision 'unset' rules a property the page leaves at its initial 0 or keyword (padding, a gap, min- and max- sizes, line-height, letter-spacing), and ${prop} is not one`);
    if (w.within !== undefined || w.is !== undefined) out.push(`${key}: decision 'unset' excuses exactly 0 or a keyword, so it takes no within or is`);
  } else if (numeric && w.within === undefined && w.is === undefined) {
    out.push(w.decision
      ? `${key}: a decision on a number excuses a keyword only — say decision: 'unset' when the page sets nothing (0 or a keyword), the value it holds (is), or bound it (within)`
      : `${key}: ${prop} is a number, so the waiver says how far it excuses (within) or the value the page holds (is)`);
  }
  if (w.is !== undefined) {
    if (!(typeof w.is === 'number' && Number.isFinite(w.is))) out.push(`${key}: is is a finite number of the prop's own unit`);
    else if (prop && !numeric) out.push(`${key}: is states a number, and ${prop} is not one`);
    // held as a length is (the project's tolerance): an opacity, a radius's four corners or a turn are not lengths
    else if (prop && NOT_A_LENGTH.test(prop)) out.push(`${key}: is states a length, and ${prop} is not one — bound it (within)`);
    else if (!prop) out.push(`${key}: is states one property's value, so the key names it (Layer.prop)`);
    if (w.within !== undefined) out.push(`${key}: within and is say different things — a distance from the frame, or the page's own value`);
  }
  if (w.within !== undefined && !(typeof w.within === 'number' && Number.isFinite(w.within) && w.within >= 0)) out.push(`${key}: within is a finite number of the prop's own unit, at least 0`);
  // a key naming a whole layer (an app waiver, often globbed) covers its numbers too
  else if (w.within !== undefined && prop && !numeric) out.push(`${key}: within bounds a number, and ${prop} is not one`);
  if (w.sameAs !== undefined && typeof w.sameAs !== 'string') out.push(`${key}: sameAs names a layer`);
  return out;
}

/** A key with `*` in it as a regular expression: `*` spans anything, the rest is literal. */
export const glob = (key) => new RegExp('^' + key.split('*').map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$');

/*
 * The running product's waivers (a mapping's `appWaivers`) as the differ
 * reads them: a key with `*` is expanded onto every layer, and every
 * `layer.prop`, of this render that it matches, each keeping the key it was
 * declared under for staleness. A bare layer covers that layer (its absence:
 * a board with nobody on it draws no cards) and, through the differ, its
 * props. `docs` is the adapter's output for one render.
 */
export function appWaivers(declared, docs) {
  const out = {};
  for (const [k, why] of Object.entries(declared || {})) {
    if (!k.includes('*')) { out[k] = { ...asWaiver(why), key: k }; continue; }
    const re = glob(k);
    for (const d of docs) {
      if (re.test(d.layer)) out[d.layer] = { ...asWaiver(why), key: k };
      for (const a of d.assertions) if (re.test(`${d.layer}.${a.prop}`)) out[`${d.layer}.${a.prop}`] = { ...asWaiver(why), key: k };
    }
  }
  return out;
}

/*
 * A project's accepted translations (`parity.translations`): a conversion
 * rule stated once — Figma has no margins, the scrim is the browser's
 * ::backdrop, a text box is rounded to the pixel — rather than a waiver per
 * screen, because the ruling is in the rule and not in each case (the maintainer,
 * 2026-11-10; on the reference project about ninety per-screen waivers said
 * the same dozen things). Expanded for one render as app waivers are, on
 * every target the rule's `on` glob names (all when it has none), and marked
 * `translated` so a row it excuses is reported apart from a waiver. A
 * target's own waiver on the same key wins. A rule bounded differently per
 * target family is a list of them, each with its `on`.
 */
/* One translation rule's name in a report: its key, and a list entry's number. */
export const translationId = (key, i) => (i === undefined ? key : `${key} [${i + 1}]`);

/* Every rule `parity.translations` declares, a list's entries apart, by translationId. */
export const translationRules = (declared) => Object.fromEntries(Object.entries(declared || {})
  .flatMap(([k, v]) => (Array.isArray(v) ? v.map((x, i) => [translationId(k, i), x]) : [[k, v]])));

export function translationsFor(declared, docs, target) {
  // a list is one rule bounded per target family (a phone's bar is not a desktop's): the first whose `on` names the target
  // `on` and `except` are a glob or a list of them over target names; a rule
  // that does not hold on some screens says so with `except`, as a screen's
  // `false` once dropped a base's waiver. One that is not a string names no
  // target (gate 6 reports it) rather than throwing mid-run.
  const any = (g) => [].concat(g).some((x) => typeof x === 'string' && glob(x).test(target));
  const names = (x) => (!x.on || any(x.on)) && !(x.except && any(x.except));
  const pick = (w) => {
    if (!Array.isArray(w)) return [w, undefined];
    const i = w.findIndex((x) => x && typeof x === 'object' && !Array.isArray(x) && names(x));
    return [w[i], i < 0 ? undefined : i];
  };
  const entry = {};
  const on = Object.fromEntries(Object.entries(declared || {}).map(([k, w]) => { const [x, i] = pick(w); entry[k] = i; return [k, x]; })
    .filter(([, w]) => w && (typeof w !== 'object' || names(w))));
  /* Two rules that expand onto one layer.prop would leave one silently
     unused, so the first declared keeps it and the clash is returned in
     `overlaps` (not enumerable: the map is spread into a target's waivers)
     for the run to fail on by name. */
  const out = {};
  const overlaps = [];
  for (const [k, x] of Object.entries(on)) for (const [lp, w] of Object.entries(appWaivers({ [k]: x }, docs))) {
    if (!out[lp]) { out[lp] = w; continue; }
    overlaps.push(`${lp}: ${translationId(out[lp].key, entry[out[lp].key])} and ${translationId(k, entry[k])}`);
  }
  // `rule` names the one rule, a list's entry included, so staleness and bounds are judged per entry (run.mjs);
  // a translation is a ruled decision, so it excuses what only a decision may (a number the browser reads as a keyword)
  for (const k of Object.keys(out)) {
    const { on: _, except: __, ...w } = out[k];
    out[k] = { ...w, decision: w.decision || true, translated: true, rule: translationId(w.key, entry[w.key]) };
  }
  Object.defineProperty(out, 'overlaps', { value: overlaps });
  return out;
}

/*
 * The largest difference each declared waiver excused on one target, kept in
 * `excused` (`Map(target → Map(key → { off, within }))`) for `looseBounds`
 * and the accepted run. `declaredAt(key)` is the waiver as the target (or
 * the variant) declares it, undefined for an app waiver, which is bounded by
 * what the data can be and not by today's.
 */
export function recordExcused(excused, target, rows, declaredAt) {
  for (const r of rows) {
    if (r.kind !== 'waived' || !r.waiver || r.off === undefined) continue;
    const w = asWaiver(declaredAt(r.waiver));
    if (!w) continue;
    if (!excused.has(target)) excused.set(target, new Map());
    const at = excused.get(target);
    // a ruled value is held to the page, not the frame: what moves with a text style is not recorded as moved
    const off = w.is !== undefined ? +Math.abs(parseFloat(r.actual) - w.is).toFixed(4) : r.off;
    if (!at.has(r.waiver) || at.get(r.waiver).off < off) at.set(r.waiver, { off, within: w.within });
  }
  return excused;
}

/** A declared waiver in one shape, or null. */
export const asWaiver = (w) => (w == null ? null : typeof w === 'string' ? { reason: w } : w);

/**
 * Does this waiver excuse this difference? `tolerances` is the project's
 * (`parity.tolerances`), for the value an `is` rules. `sameElement` is the project's
 * answer to "do this layer and `sameAs` resolve to one element", when the
 * waiver makes that claim.
 *
 * `within`: a waiver written for two pixels of stroke on a group's height
 * silently absorbed a twenty-two pixel bug, a label still rendering after it
 * was told to hide, and the run stayed green. A waiver that says `within: 2`
 * is a fact about the difference and fails the moment it becomes another.
 *
 * @returns {{ excused: true } | { excused: false, why: string }}
 */
export function excuses(waiver, { expected, actual, sameElement, numeric = false, off: given, tolerances = {} } = {}) {
  const w = asWaiver(waiver);
  if (!w) return { excused: false, why: 'no waiver' };
  if (w.sameAs && sameElement === false) return { excused: false, why: `waiver claims one element with "${w.sameAs}" but the selectors differ` };
  // a kind whose value is not one number (a radius's corners, a turn) says its own distance
  const off = given !== undefined ? given : Math.abs(parseFloat(expected) - parseFloat(actual));
  if (w.decision === 'unset') {
    /* Exactly 0 or a keyword a number reads when nothing is set, on a
       number: a colour, a shadow or `nowrap` parsed to NaN and passed as
       "unset" when a bare-layer app waiver spread onto them (round 3, S9). */
    if (!numeric) return { excused: false, why: "decision 'unset' rules a number, and this is not one" };
    const raw = typeof actual === 'object' && actual ? actual.r : actual;
    const set = parseFloat(raw);
    return set === 0 || (!Number.isFinite(set) && /^(none|normal|auto)$/.test(String(raw).trim())) ? { excused: true } : { excused: false, why: `ruled unset, and the page sets ${typeof actual === 'string' ? actual : JSON.stringify(actual)}` };
  }
  // the page's own value, ruled: a keyword or another number is not it
  if (w.is !== undefined) {
    const held = parseFloat(typeof actual === 'object' && actual ? actual.r : actual);
    return Number.isFinite(held) && Math.abs(held - w.is) <= (tolerances.length || 0) + 1e-6 ? { excused: true } : { excused: false, why: `ruled ${w.is}, and the page holds ${typeof actual === 'object' ? JSON.stringify(actual) : actual}` };
  }
  /* A number measured as a keyword (`normal`, `none`, `auto`) has no distance
     to bound: only a ruling excuses it — a ::placeholder that has no line box
     of its own, a cap the code does not need. Bounded or not, a number
     measured as a number is excused only within its bound. */
  if (numeric && !Number.isFinite(off)) return w.decision ? { excused: true } : { excused: false, why: `measured ${actual}, a keyword, which only a decision excuses` };
  if (numeric && w.within === undefined) return { excused: false, why: 'a waiver on a number says how far it excuses (within)' };
  // `within` bounds a number where there is one (a whole-layer key covers
  // colours too), to the hundredth a browser reports
  if (w.within !== undefined && Number.isFinite(off) && off > w.within + 1e-6) return { excused: false, why: `waived only within ${w.within}, off by ${+off.toFixed(4)}` };
  return { excused: true };
}

/**
 * Declared waivers no difference used: stale, and a stale waiver fails,
 * because an excuse for a difference that has gone reads as a pass and is
 * how excuses pile up. Exempt: a `content` waiver against live data (`live`,
 * the running product's appWaivers: the day the data happens to match the
 * frame is not the day its excuse died), and a `content` or `decision`
 * waiver that bounds nothing, which records why a layer is not an element of
 * its own and has no difference to match. A bound (`within`), a ruled value (`is`) or an `'unset'`
 * ruling is a fact about a difference on pinned content: if no row uses it,
 * it describes nothing (round 3 of the 2026-10-02 review, S14: 59 and 48
 * such bounds and 16 'unset' rulings sat unused, never stale).
 */
const exempt = (x, live) => x && (x.content || x.decision) && (live || (x.within === undefined && x.is === undefined && x.decision !== 'unset'));
// Whether a row exercised the translation that judged it: it excused the row, or the row went past the
// translation's bound and fails. A row that matched never needed it, so it does not keep the rule from being stale
// (review 2026-11-11: any non-waived row counted, a match included, and the stale check could not fire).
export const exercises = (row) => !!row.translated || row.kind === 'differs' || row.kind === 'present';

export function stale(declared, used, live = false) {
  return Object.entries(declared || {})
    .filter(([key, w]) => !used.has(key) && !exempt(asWaiver(w), live))
    .map(([key]) => key);
}

/**
 * Stale across every target that declares a waiver: `results` is
 * `[{ name, declared, used, live? }]`, one per component, screen or job. One waiver
 * is often declared by several targets — a screen inherits its base's, a
 * shell spread into every frame — so it is stale only when no target that
 * declares that same waiver (key and value) used it. Judged per target, an
 * inherited waiver read as stale on every frame but the one that showed its
 * difference: a per-frame count once flagged 533 where 109 were real.
 * Returns `[{ key, names }]`.
 */
export function staleAcross(results) {
  const id = (k, w) => `${k}\0${JSON.stringify(w)}`;
  const usedAnywhere = new Set();
  for (const r of results) for (const k of Object.keys(r.declared || {})) if (r.used.has(k)) usedAnywhere.add(id(k, r.declared[k]));
  const out = new Map();
  for (const r of results) {
    const used = new Set(Object.keys(r.declared || {}).filter((k) => usedAnywhere.has(id(k, r.declared[k]))));
    for (const k of stale(r.declared, used, r.live)) {
      const i = id(k, r.declared[k]);
      if (!out.has(i)) out.set(i, { key: k, names: [] });
      if (!out.get(i).names.includes(r.name)) out.get(i).names.push(r.name);
    }
  }
  return [...out.values()];
}

/*
 * Bounds wider than what they excused on the target that declares them. A
 * waiver shared through a screens file's `base` or a spread mapping was
 * bounded by the largest of its sharers, so on the rest it passed what it was
 * never measured against: `Main.padding-bottom { within: 320 }` held 76 on
 * seventeen screens, and a 700px regression of a 662px page passed under 1390
 * (the 2026-10-02 review's second round, R2). `excused` is
 * `Map(target → Map(key → { off, within }))`, the largest difference each
 * waiver excused there; a bound may exceed it by a unit of rounding (a pixel,
 * a degree; a hundredth of an opacity). Returns `[{ name, key, within, off, excess }]`.
 */
export function looseBounds(excused) {
  const out = [];
  for (const [name, at] of excused) for (const [key, { off, within }] of at) {
    if (within === undefined || !Number.isFinite(off)) continue;
    const excess = within - off;
    if (excess > (/\.opacity(?: \[\d+\])?$/.test(key) ? 0.01 : 1)) out.push({ name, key, within, off, excess: +excess.toFixed(2) });
  }
  return out;
}
