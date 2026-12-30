/* What from-code.mjs reads of a component's properties: axes, arguments, slots, swaps, labels and modes.
   Reached through from-code.mjs only. */
import { sentence, stacked, setValue, partName, expand } from './layers.mjs';
import { combinations } from './to-code.mjs';
import { SLOT_SAID } from './to-markup.mjs';
import { slotMark, atProps } from './from-code-boxes.mjs';
import { carries, attrOf, once } from './from-code-looks.mjs';
import { eachRule, eachRuleSource } from './from-code-type.mjs';
import { sameWhen } from './from-code-parts.mjs';
import { shorthandOf } from '../parity/values.mjs';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url), { suffixOf } = req('../snapshot/store.cjs'), { slug } = req('../snapshot/spec.cjs');

/* An axis's default as the word its mapping keys it by (`vals`, the axis's options): the contract `fc`'s prop of that
   Figma name, its default by its figmaValues word, else the option said alike; null where the contract says none
   (axisValueOf's `dflt`). Tested by test-from-code.mjs. */
export function axisDefault(fc, ax, vals) {
  const squash = (y) => String(y).toLowerCase().replace(/[^a-z0-9]/g, '');
  const e = fc && Object.entries(fc.props || {}).find(([k, p]) => (p.figma || k) === ax);
  if (!e || e[1].default == null) return null;
  const p = e[1], i = (p.values || []).indexOf(p.default), w = i >= 0 ? (p.figmaValues || [])[i] : undefined;
  return w !== undefined && w in vals ? w : Object.keys(vals).find((o) => squash(o) === squash(p.default)) ?? null;
}

/* The argument the toolkit's markup renamed a prop to, or null where it renamed none: the one its module records for the
   prop's key (to-markup's `export const figma` `renamed`), so code an older version wrote is read by the name it has;
   where none is recorded, or two are, the one propsOf writes today. Tested by test-from-code.mjs. */
function writtenArg(x, recorded = {}) {
  const said = Object.keys(recorded).filter((a) => recorded[a] === x.key);
  return said.length === 1 ? said[0] : x.renamed ? x.name : null;
}

/* A mapping's axes with each arg named as the attribute the toolkit's markup writes it as on its host: a prop renamed in
   code (to-markup's `renamed`, Type as typeOption, as type is the element's own) keeps its contract name there, so a
   placed one's attributes are read by that name; the one the element has of its own (`native`, isDisabled, which the
   markup writes as its control's `disabled`) is read by that attribute. `props`: to-markup's propsOf; `recorded`: what the module written says it
   renamed (argument to key), asked first (writtenArg). Tested by test-from-code.mjs. */
export function attrsByArg(axes, props, recorded = {}) {
  if (!axes) return axes;
  const by = new Map([...props.filter((x) => x.attr).map((x) => [writtenArg(x, recorded), x.key]), ...props.filter((x) => x.native).map((x) => [writtenArg(x, recorded) || x.name, 'disabled'])].filter(([a, k]) => a && a !== k));
  if (!by.size) return axes;
  return Object.fromEntries(Object.entries(axes).map(([ax, vals]) => [ax, Object.fromEntries(Object.entries(vals).map(([v, a]) => [v, a && typeof a === 'object' ? Object.fromEntries(Object.entries(a).map(([k, x]) => [by.get(k) ?? k, x])) : a]))]));
}

/* Of a mapping's entries that ask for args (`asks`, each [name, args]), the one an element carries whole, undefined where it
   carries none: what it states itself (`own`), then an inner control's disabled beside that (`inside`), then the other flags
   its inner controls state (`more`), then those and the disabled together, so an entry asking both a checked box and a
   disabled one is read (one asking either alone was, the other flag dropped unsaid). At every step nothing the element or its
   controls state may contradict it. What a control states adds to what the element does and never stands in for it: past the
   first step an entry counts only where it asks all that every entry the element carries by itself asks (a selected control
   disabled inside is both; a loading one, selected or not, stays loading; a flag asked off that the element writes nothing
   of is no statement of its, so an entry with no more than that gives way to one that asks the flag on). Of those left, the
   one asking the most, the earlier step's where two ask as many; where one step holds several asking as many, nothing says
   which: the first, with every such name third, [name, args, [name, …]]. */
function carriedOf(asks, own, inside, more, taken, takes) {
  const off = { disabled: '' }, said = { ...more, ...own }, all = inside ? { ...said, ...off } : said;
  const steps = [[own, said], ...(inside ? [[{ ...own, ...off }, all]] : []), [said, all], ...(inside ? [[all, all]] : [])];
  const [stated, ...added] = steps.map(([h, whole]) => asks.filter(([, a]) => Object.entries(a).every(([k, v]) => carries(h, k, v, taken, takes) && carries(whole, k, v, taken, takes))));
  const beside = ([, a]) => stated.every(([, s]) => Object.entries(s).every(([k, v]) => a[k] === v || (v === false && attrOf(own, k) == null)));
  const further = added.map((step) => step.filter(beside)), lost = ([, s]) => further.flat().some((x) => Object.entries(s).some(([k, v]) => v === false && x[1][k] === true && attrOf(own, k) == null));
  const fits = [stated.filter((x) => !lost(x)), ...further], asksOf = ([, a]) => Object.keys(a).length;
  const most = Math.max(0, ...fits.flat().map(asksOf)), alike = (fits.map((step) => step.filter((x) => asksOf(x) === most)).find((step) => step.length) || []);
  return firstOf(alike);
}
/* The first of a mapping's entries that fit alike, every name of them third where there are several (carriedOf's). */
const firstOf = (alike) => (alike.length > 1 ? [...alike[0], alike.map(([name]) => name)] : alike[0]);

/* The args a mapping's axis value sends beside its own keys (tools/parity/REFERENCE.md, The mapping format). */
export const argsBeside = ({ pseudo, on, layers, args, ...rest }) => args || rest;

/* An axis's value from the attributes an element carries (carriedOf): the value whose args it all carries, else the one that asks
   for none. The host's own attributes first; an inner control's disabled only where they say none or beside all they say (a loading button
   whose <button> is disabled because it is busy stays loading), then the other flags its inner controls state (`inner`,
   flagsInside: a checked box that is disabled is disabled), which no value may contradict at any step, then the pointer state the reader forced on the element
   itself (`pseudo`, the class without its colon: a placed component its holder's state forwards one to, forwardedAt),
   the value the mapping takes at that pseudo-class; the value that asks for no args only where every other is stated
   off (restStated, with `defaults`: defaultsByArg). None of these: undefined, never that value by default: a prop the code does not pass is absent from the reading, and the compare holds it to the
   contract's own default (2026-12-11, no guesses). `say(names)`: the values its attributes fit alike, the first read. Tested by
   test-from-code.mjs and test-from-code-props.mjs. */
export function axisValueOf(vals, attrs, innerDisabled = false, pseudo = null, defaults = null, { dflt = null, taken = null, takes = null, inner = {}, say = () => {} } = {}) {
  const read = (x) => { if (x && x[2]) say(x[2]); return (x || [])[0]; };
  const said = { ...inner, ...attrs }, others = Object.entries(vals).filter(([, a]) => a && Object.keys(a).length && !('pseudo' in a));
  // (a value that asks for args beside its pseudo-class is it only where the element carries them, and then before the
  // value those args alone would be: a chosen field focused is neither the chosen one nor the focused)
  const forcedTo = pseudo ? Object.entries(vals).filter(([, a]) => a && a.pseudo === pseudo).map(([v, a]) => [v, argsBeside(a)]) : [];
  const both = carriedOf(forcedTo.filter(([, a]) => Object.keys(a).length), attrs, innerDisabled, inner, taken, takes);
  if (both) return read(both);
  const forced = firstOf(forcedTo.filter(([, a]) => !Object.keys(a).length));
  // (a forced pointer state beats a match on the axis's default value alone (`dflt`, its word): a placed select at its
  // default state forced to hover is hovered; any other value the host states (disabled, loading) still beats it)
  let hit = carriedOf(others, attrs, innerDisabled, inner, taken, takes);
  if (hit && forced && dflt != null && hit[0] === dflt) hit = forced;
  hit = hit || forced;
  const rest = firstOf(Object.entries(vals).filter(([, a]) => a && !Object.keys(a).length));
  return read(hit || (rest && restStated(others.map(([, a]) => a), said, defaults, taken, takes) ? rest : null));
}

/* Whether an element's attributes state off every value that asks for args (`others`, each its args), so it is at the one
   that asks for none: each asks a flag the element says false, written "false" or an HTML boolean attribute absent
   (carries; a flag merely unwritten says nothing), or an enum arg the element states at that arg's own default in the
   contract (`defaults`, defaultsByArg), the value to-markup's toParity gives no args, as generated markup writes every
   enum prop, its default too (data-spacing-deprecated="none"). A value stated that is not the default (hand-written
   size="sm" where the default is md) says nothing; no defaults, no enum read (2026-12-20, no guesses). Tested by
   test-from-code-props.mjs. */
export function restStated(others, attrs, defaults = null, taken = null, takes = null) {
  const atDefault = (k, v) => typeof v === 'string' && defaults != null && defaults[k] != null && attrOf(attrs, k) === String(defaults[k]) && !others.some((b) => typeof b[k] === 'string' && carries(attrs, k, b[k], taken));
  return others.length > 0 && others.every((a) => Object.entries(a).some(([k, v]) => (v === true && carries(attrs, k, false, taken, takes)) || atDefault(k, v)));
}

/* Each contract prop's own default, keyed by its arg as a placed one's mapping names it (attrsByArg's: to-markup's
   propsOf name, a prop renamed off an HTML attribute's name, typeOption, back to its own, type). `props`: to-markup's
   propsOf, or none where the mapping keys args by the contract's own keys; `recorded`: the renames its module records, asked
   first, as attrsByArg asks them (writtenArg). A prop with no default stated is left out.
   Tested by test-from-code-props.mjs. */
export function defaultsByArg(c, props = [], recorded = {}) {
  const byKey = new Map(props.map((x) => [x.key, x]));
  const out = {};
  for (const [key, p] of Object.entries((c && c.props) || {})) {
    if (!p || p.default == null) continue;
    const x = byKey.get(key);
    out[x && x.attr && writtenArg(x, recorded) ? x.key : x ? x.name : key] = p.default;
  }
  return out;
}

/* A placed instance's value on each axis of its component's mapping, from the attributes it carries (axisValueOf), and
   the value it would take were it not disabled where that differs (`enabledAs`, inheritedDisabled's mark); or, for a
   mapping that names whole combinations, the same two from the one whose args it carries, the most of them, else the one
   that asks for none where every other is stated off (restStated). `defaults`: defaultsByArg of its contract.
   `say(axis, values)`: an axis whose attributes fit several values alike, the first read. Tested by
   test-from-code.mjs and test-from-code-props.mjs. */
export function placedAxes(axes, combos, host, { innerDisabled = false, pseudo = null, defaults = null, taken = null, dfltOf = null, takes = null, inner = [], say = () => {} } = {}) {
  // (what its inner controls state for it, `inner`, flagsInside: only where the host writes nothing of that flag, in any
  // spelling: readonly, data-readonly, data-read-only)
  const wrote = new Set(Object.keys(host).map((k) => k.replace(/^(data|aria)-/, '').replace(/-/g, '').toLowerCase()));
  const more = Object.fromEntries(inner.filter((f) => !wrote.has(f)).map((f) => [f, '']));
  const w = {}, enabledAs = {};
  const plain = Object.fromEntries(Object.entries(host).filter(([k]) => !/^(data-|aria-)?disabled$/.test(k)));
  if (axes) for (const [ax, vals] of Object.entries(axes)) {
    const how = { dflt: dfltOf ? dfltOf(ax, vals) : null, taken, takes, inner: more };
    const got = axisValueOf(vals, host, innerDisabled, pseudo, defaults, { ...how, say: (names) => say(ax, names) });
    if (got != null) w[ax] = got;
    // (asked as if it were not disabled, so disabled is off here whatever the element takes)
    let alike = null;
    const was = axisValueOf(vals, plain, false, pseudo, defaults, { ...how, takes: takes && [...takes, 'disabled'], say: (names) => { alike = names; } });
    if (got != null && was != null && was !== got) { enabledAs[ax] = was; if (alike) say(ax, alike); }
  }
  if (!axes && combos) {
    const named = Object.entries(combos).filter(([, a]) => a && typeof a === 'object' && !('pseudo' in a)).map(([n, a]) => [n, a.args || a]);
    const asks = named.filter(([, a]) => Object.keys(a).length);
    const rest = firstOf(named.filter(([, a]) => !Object.keys(a).length));
    const valuesIn = (name) => Object.fromEntries(name.split(', ').map((part) => part.split('=')).filter(([ax, v]) => ax && v));
    const read = (own, inside, takes, tell = () => {}) => {
      const said = { ...more, ...own }, best = carriedOf(asks, own, inside, more, taken, takes);
      const at = best || (rest && restStated(asks.map(([, a]) => a), said, defaults, taken, takes) ? rest : null);
      const got = at ? valuesIn(at[0]) : {};
      // (of whole combinations that fit alike, the axes they differ on: what they agree on is stated)
      if (at && at[2]) for (const ax of Object.keys(got)) { const vals = [...new Set(at[2].map((name) => valuesIn(name)[ax]))]; if (vals.length > 1) tell(ax, vals); }
      return got;
    };
    Object.assign(w, read(host, innerDisabled, takes, say));
    const alike = {}, was = read(plain, false, takes && [...takes, 'disabled'], (ax, vals) => { alike[ax] = vals; });
    for (const ax of Object.keys(w)) if (was[ax] != null && was[ax] !== w[ax]) { enabledAs[ax] = was[ax]; if (alike[ax]) say(ax, alike[ax]); }
  }
  return { w, enabledAs };
}

/* A design prop the engine's rule joined to no arg, where the toolkit's own markup renamed it off an HTML attribute's name
   (to-markup's propsOf: title as titleOption, type as typeOption), of the design prop's kind: that arg, as the code's for it. `own`: to-markup's propsOf, which says each rename; `recorded`: the renames the module written records, asked first (writtenArg). Else the prop read as
   one the code lacks, and its text as another prop under the house's name (a flag's ✏️ title read as Title). Changes
   `props` in place. Tested by test-from-code.mjs. */
export function renamedJoins(props, argTypes = {}, design = {}, own = [], recorded = {}) {
  // (of the design prop's own kind: an arg offering options is an enum, a flag a boolean, the rest take text)
  const kindOf = (a) => (Array.isArray(a && a.options) && a.options.length ? 'enum' : a && (a.control === 'boolean' || typeof a.default === 'boolean') ? 'boolean' : 'string');
  for (const [k, v] of Object.entries(props)) {
    if (!v || typeof v !== 'object' || !v.missing) continue;
    const x = own.find((y) => y.key === k), name = x && writtenArg(x, recorded), arg = name && argTypes[name];
    if (arg && (design[k] || {}).type === kindOf(arg)) props[k] = { code: name, fixed: v.fixed };
  }
  return props;
}

/* A prop the mapping joins to exactly one design prop of its own kind (a boolean to a boolean, a text to a text) takes
   that prop's Figma name, as the design spells it; one already named, an enum (named by its values above), a swap
   (named by the layers it shows) or a name another prop holds is left. Changes props in place. Tested by test-from-code.mjs. */
export const JOINED = new WeakSet(); // props joinedNames named, for asFigma's last word on a name two props share
export function joinedNames(props, design, map = {}) {
  const joins = (x, c) => (typeof x === 'string' ? x === c : !!x && (x.code === c || x.arg === c));
  // names taken: one a prop already carries, the names a swap is drawn under (its boolean and its swap), and the
  // convention's name of every other prop, which an unpaired one falls back to in asFigma
  const held = new Set(Object.entries(props).flatMap(([k, p]) => [p.figma, p.showName, p.showName && `${p.showName} swap`, p.swapName, sentence(k)]).filter(Boolean));
  for (const [k, p] of Object.entries(props)) {
    if (p.figma || p.type === 'enum' || p.type === 'swap' || !p.code) continue;
    const hits = Object.entries(design).filter(([dk, q]) => q.type === p.type && joins((map || {})[dk], p.code));
    if (hits.length !== 1) continue;
    const name = hits[0][1].figma || hits[0][0];
    // (the name the code's own gives by convention, which asFigma gives it anyway, is the code's: nothing is taken)
    if (name === sentence(k)) continue;
    if (held.has(name)) continue;
    p.figma = name; held.add(name); JOINED.add(p);
  }
  return props;
}

/* The design name each prop answers to where the code's module says it (to-markup's `export const figma`, its `props` by
   argument, read by codeFigma): a prop not yet named takes it, an enum (named by its values) and a swap (by the layers
   it shows) left, as joinedNames leaves them. A name another prop already holds is taken too: Figma tells two
   properties of one name apart by their ids (a second Title, title_2, beside title), and the label says it, so the
   declared name wins over the convention's; asFigma keeps it, as it is no join. Identity the code states, as Code
   Connect's: the reading's declared, never assisted. Changes props in place; true where any was named. Tested by
   test-from-code.mjs. */
export function propNames(props, said = {}) {
  let named = false;
  for (const p of Object.values(props)) {
    // (an argument the module says is a design swap, `{ instance, swaps }`, is named only by propSwaps, where the reading
    // bears it out)
    const name = p.code && Object.hasOwn(said || {}, p.code) ? said[p.code] : null;
    if (p.figma || p.type === 'enum' || p.type === 'swap' || typeof name !== 'string' || !name) continue;
    p.figma = name; named = true;
  }
  return named;
}

/* Each argument the toolkit's markup renamed off an HTML attribute's name or a reserved word (to-markup's propsOf: type
   as typeOption, delete as deleteOption), keyed by the contract key its module's label says it stands for (to-markup's
   `export const figma` `renamed`, argument to key, read by codeFigma): one fact of the code's, as Code Connect's
   mapping states one, taken where the reading holds a prop of that argument. Only a rename is undone, so a key derive
   gave (showTitle, title_2) is never moved: a prop already under its key, a key another prop holds, and a key two
   arguments say are left. Renamed in props, every variant's `when`, and the words each layer is given by key
   ({typeOption} to {type}, in the anatomy and every variant), so a text is keyed too. Declared, never assisted: what
   joinedPropKeys and design-prop-for-words take from the design, read from the code instead. Changes `reading` in place;
   true where any was keyed. Tested by test-from-code.mjs. */
export function declaredKeys(reading, renamed = {}) {
  const said = Object.entries(renamed && typeof renamed === 'object' ? renamed : {}).filter(([a, k]) => typeof a === 'string' && a && typeof k === 'string' && k);
  const twice = (k) => said.filter(([, x]) => x === k).length > 1;
  const props = reading.props || {}, to = {};
  for (const [k, p] of Object.entries(props)) {
    const hit = p && p.code && said.find(([a]) => a === p.code);
    if (!hit || hit[1] === k || hit[1] in props || twice(hit[1])) continue;
    to[k] = hit[1];
  }
  if (!Object.keys(to).length) return false;
  reading.props = Object.fromEntries(Object.entries(props).map(([k, p]) => [to[k] || k, p]));
  for (const v of reading.variants || []) if (v.when && Object.keys(v.when).some((k) => k in to)) v.when = Object.fromEntries(Object.entries(v.when).map(([k, x]) => [to[k] || k, x]));
  const words = (x) => { let t = JSON.stringify(x); for (const [a, b] of Object.entries(to)) t = t.split(`"{${a}}"`).join(`"{${b}}"`); return JSON.parse(t); };
  if (reading.anatomy) reading.anatomy = words(reading.anatomy);
  if (reading.variants) reading.variants = words(reading.variants);
  return true;
}

/* A swap the code's module says each argument answers to (to-markup's `export const figma` props, `{ instance, swaps }`
   by argument, read by codeFigma), as Code Connect's figma.instance states it, read as that design swap of those layers
   where the reading bears it out: each layer it lists is drawn (in the base or a variant's added layers), an instance
   wherever it is drawn, and each holds what the argument gives at least once (where two arguments share the list, one
   of them, each argument's glyph its own): a text's value (`args`, the
   story's, naming the glyph drawn there as labelGlyphs reads a mark's name by the module's `glyphs`), or a slot's component read at its default (`placed`, the story's control
   `argTypes` saying which). An icon the code merged from a swap per size says a list of them, each with its contract
   key (`[{ instance, key, swaps, drives }]`): the argument is read as each of those swaps, under its key, as the design
   keeps them, and which drives a layer they share where is the label's word (`drives`: the layer, and the values it
   drives it at, `when`, where not in the base), taken where the page draws the argument's glyph there (takeDrivers):
   one glyph is drawn at every size, so no pixel says it. Two arguments may name the same layers whole (an icon and its selected icon, each swapping both of a toggle's
   layers), as each says its own name; an argument whose name another's label also says, or whose layers another's
   list only in part, is left, as is one whose name another prop already holds. What asDesignSwaps takes from the
   design, read from the code instead: declared, never assisted; what this leaves is the assist's. Changes props in
   place; true where any was read. Tested by test-from-code.mjs. */
export function propSwaps(props, said = {}, read = {}, args = {}, argTypes = {}, glyphs = {}) {
  const { whole } = glyphNames(glyphs);
  const valid = (s) => !!s && typeof s === 'object' && typeof s.instance === 'string' && !!s.instance && Array.isArray(s.swaps) && s.swaps.length > 0 && s.swaps.every((x) => typeof x === 'string' && !!x);
  const listOf = (s) => (Array.isArray(s) ? (s.length > 1 && s.every((x) => valid(x) && typeof x.key === 'string' && !!x.key) ? s : null) : valid(s) ? [s] : null);
  const labels = Object.entries(said || {}).map(([a, s]) => [a, listOf(s)]).filter(([, l]) => l);
  const count = (xs) => xs.reduce((m, x) => m.set(x, (m.get(x) || 0) + 1), new Map());
  const names = count(labels.flatMap(([, l]) => l.map((s) => s.instance)));
  // (each layer by the lists that name it: one list, however many say it whole, or the layer is shared in part)
  const layerLists = new Map();
  for (const [, l] of labels) for (const s of l) for (const x of new Set(s.swaps)) layerLists.set(x, new Set([...(layerLists.get(x) || []), JSON.stringify([...new Set(s.swaps)].sort())]));
  const forms = (id) => [(read.anatomy || {})[id], ...(read.variants || []).map((v) => (v.add || {})[id])].filter(Boolean);
  const instances = (id) => { const f = forms(id); return f.length > 0 && f.every((e) => e.kind === 'instance'); };
  const holds = (id, component) => typeof component === 'string' && !!component && forms(id).some((e) => e.component === component);
  let named = false;
  const merged = [];
  const givenOf = (q) => (q.type === 'string' ? whole((args || {})[q.code]) ?? (args || {})[q.code] : q.type === 'slot' && q.placed ? ((argTypes || {})[q.code] || {}).placed : null), glyphOf = {};
  for (const [k, p] of Object.entries(props)) {
    const l = p.code && Object.hasOwn(said || {}, p.code) ? listOf(said[p.code]) : null;
    if (!l || l.some((s) => names.get(s.instance) > 1 || s.swaps.some((x) => layerLists.get(x).size > 1))) continue;
    if (Object.entries(props).some(([k2, q]) => k2 !== k && l.some((s) => q.figma === s.instance))) continue;
    if (l.length > 1 && l.some((s) => s.key !== k && Object.hasOwn(props, s.key))) continue;
    const given = givenOf(p);
    // (a list one argument alone says: every layer holds its glyph; one two say whole: each holds its own glyph at one of
    // them, the glyphs apart, so the reading tells one argument from the other)
    const list = (s) => JSON.stringify([...new Set(s.swaps)].sort());
    const sharers = (s) => Object.values(props).filter((q) => q !== p && q.code && Object.hasOwn(said || {}, q.code) && (listOf(said[q.code]) || []).some((x) => list(x) === list(s)));
    const bears = (s) => { const others = sharers(s); return !others.length ? s.swaps.every((id) => holds(id, given)) : s.swaps.some((id) => holds(id, given)) && others.every((q) => givenOf(q) !== given); };
    if (!l.every((s) => s.swaps.every(instances) && bears(s))) continue;
    if (l.length === 1) { props[k] = { type: 'instance', figma: l[0].instance, swaps: [...l[0].swaps], code: p.code }; glyphOf[k] = given; }
    else { merged.push([l, given]); delete props[k]; for (const s of l) { props[s.key] = { type: 'instance', figma: s.instance, swaps: [...s.swaps], code: p.code }; glyphOf[s.key] = given; } }
    named = true;
  }
  // (a layer two of them swap, an icon and its selected icon: the one whose glyph it holds alone, in the base and at each
  // variant that swaps it, drives it there (swappedBy, as the design says it), so markup drawn from the reading hands
  // the layer to the other at that variant; a variant fixing the layer at a glyph neither gives hands it back from both,
  // swappedBy none, as the design says it, or the base's driver would carry in)
  const drivers = Object.entries(props).filter(([k, q]) => q && q.type === 'instance' && typeof glyphOf[k] === 'string' && glyphOf[k]);
  const driverOf = (id, component) => { const by = drivers.filter(([k, q]) => (q.swaps || []).includes(id) && glyphOf[k] === component); return by.length === 1 ? by[0][0] : null; };
  for (const id of new Set(drivers.flatMap(([, q]) => q.swaps || []))) {
    if (drivers.filter(([, q]) => (q.swaps || []).includes(id)).length < 2) continue;
    for (const e of forms(id)) { const d = driverOf(id, e.component); if (d) e.swappedBy = d; }
    const base = ((read.anatomy || {})[id] || {}).swappedBy;
    for (const v of read.variants || []) {
      const s = v.set || {}, glyph = s[`${id}.component`];
      if (typeof glyph !== 'string') continue;
      const d = driverOf(id, glyph);
      if (d) s[`${id}.swappedBy`] = d; else if (base) s[`${id}.swappedBy`] = null;
    }
  }
  for (const [l, component] of merged) {
    const said = l.flatMap((x) => (Array.isArray(x.drives) ? x.drives : []).filter((d) => d && x.swaps.includes(d.layer) && (d.when === undefined || (d.when && typeof d.when === 'object'))).map((d) => ({ ...d, key: x.key })));
    if (!said.length) continue;
    takeDrivers(props, {
      props: Object.fromEntries(l.map((x) => [x.key, props[x.key]])),
      anatomy: Object.fromEntries([...new Set(said.map((d) => d.layer))].map((id) => [id, { kind: 'instance', component, swappedBy: (said.find((d) => d.layer === id && !d.when) || {}).key }])),
      variants: said.filter((d) => d.when).map((d) => ({ when: d.when, ...(d.combination && { combination: d.combination }), set: { [`${d.layer}.swappedBy`]: d.key } })),
    }, read);
  }
  return named;
}

/* Each mark the code draws by a design component's name (a graphic naming its asset, to-markup's data-icon) where its
   module says that name is a design component, with its key (to-markup's `glyphs`, codeFigma): an instance of it, read
   from the code, as Code Connect connects an icon to its own component; and a variant that changes such an instance's
   glyph to another the module names (in the base, or added by a variant whose when agrees with its own), that component
   with its key; a mark named bare (menu, as a holder passes a swap's
   value to a placed component) is the one glyph the module names whole that ends so; a variant that draws as a mark the
   very component the base places there stays that instance; and an instance whose swap names the component one drawn
   inside it is read as, a glyph or any other, that component's key beside the swap (withKeys). `swapsAt`, the boxes a placed instance's prop
   swaps a component in, by its own component ('' the instance itself), null where it is no swap; `fixedPart`, whether a part
   at a path inside a placed instance is one its component draws there itself, whatever its swaps are given; `nameOf`, a part's
   component by the name a swap's value gives it; `keyed`, told each swap's key copied from a part (its instance, prop and
   key), so one the part took from the design is tagged as taken here too: a caller that says none has the keys of the
   glyphs drawn as the instance's own children alone. What icon-as-instance takes from the design, read from
   the code instead: declared, never assisted. Changes the reading in place; returns the elements read so. Tested
   by test-from-code.mjs. */
/* The one reader of which glyph a name means, by the names and keys a module says (`glyphs`): a mark's (labelGlyphs,
   saidGlyph) and an argument's (propSwaps). */
function glyphNames(glyphs) {
  const said = Object.entries(glyphs && typeof glyphs === 'object' ? glyphs : {}).filter(([n, k]) => typeof n === 'string' && !!n && typeof k === 'string' && !!k);
  // (a glyph a holder passes to a placed component by its own name, as the design spells a swap's value (menu), is the
  // one the module names whole (Icons/menu), where only one it names ends so)
  // (one of two sets of one name goes by its file's stem (to-markup iconNamed), as the store writes it: its name and its
  // key's suffix, store.cjs iconFilesOf)
  const filed = ([x, key], n) => [6, Infinity].some((len) => n === `${slug(x.split('/').pop())}-${suffixOf({ key }, len)}`);
  const whole = (n) => {
    if (typeof n !== 'string' || !n) return null;
    if (said.some(([x]) => x === n)) return n;
    for (const found of [said.filter(([x]) => x.endsWith(`/${n}`)), said.filter((g) => filed(g, n))]) if (found.length) return found.length === 1 ? found[0][0] : null;
    return null;
  };
  return { whole, keyOf: (n) => said.find(([x]) => x === n)[1] };
}
/* Whether a part read at one render (`e`) is one labelGlyphs reads as a design component's instance: a graphic whose
   asset the module's `glyphs` names. The reader's per-render test for the marks ownGlyphColour is run over (`said`), so
   both decide on the one set. Tested by test-from-code.mjs. */
export const saidGlyph = (glyphs, e) => !!(e && e.kind === 'graphic' && glyphNames(glyphs).whole(e.asset));
export function labelGlyphs(fromCode, glyphs = {}, { swapsAt = null, fixedPart = () => false, nameOf = (e) => e.component, keyed = () => {} } = {}) {
  const { whole, keyOf } = glyphNames(glyphs);
  const out = new Set();
  const as = (e) => { const n = e && e.kind === 'graphic' && whole(e.asset); if (!n) return; e.kind = 'instance'; e.component = n; e.key = keyOf(n); delete e.asset; out.add(e); };
  for (const e of Object.values(fromCode.anatomy || {})) as(e);
  for (const v of fromCode.variants || []) for (const e of Object.values(v.add || {})) as(e);
  // (what a variant's set lands on: the base's element, and each variant's add of it at a when that agrees with the set's,
  // no prop held at another value; the set changes it only where every such element is a mark read so)
  const landsOn = (id, v) => [(fromCode.anatomy || {})[id], ...(fromCode.variants || []).filter((w) => w.add && w.add[id] && compatible(w, v)).map((w) => w.add[id])].filter(Boolean);
  for (const v of fromCode.variants || []) {
    const s = v.set || {};
    for (const k of Object.keys(s)) {
      const n = k.endsWith('.asset') && whole(s[k]);
      if (!n) continue;
      const id = k.slice(0, -'.asset'.length), on = landsOn(id, v);
      // (a variant that draws as a mark the very component the base, or the add it lands on, places there (a read-only
      // field's chevron, drawn by the field itself where the menu that places it is not): the instance still, nothing of it changed)
      if (s[`${id}.kind`] === 'graphic' && on.length && on.every((e) => e.kind === 'instance' && e.component === n && (!e.key || e.key === keyOf(n)))) {
        delete s[k]; delete s[`${id}.kind`];
        for (const f of ['component', 'key', 'with']) if (s[`${id}.${f}`] === null) delete s[`${id}.${f}`];
        continue;
      }
      if (!on.length || !on.every((e) => out.has(e)) || `${id}.kind` in s) continue;
      s[`${id}.component`] = n; s[`${id}.key`] = keyOf(n); delete s[k];
    }
  }
  // (an instance given a glyph the module names, by a swap whose layer it draws as that very component (a child of it
  // read so): the swap's key beside it, derive's withKeys, as the walk records one, so a markup written from this reading
  // passes the swap on, to-markup keyOfSwap)
  // (the children read where the swap holds: the base's for the base, the base's and its own add's for an add, and for a
  // set the base's and each add that may hold with it, as the set leaves their component and key)
  const kids = (els, set = {}) => els.flatMap((a) => Object.entries(a)).map(([k, e]) => e && { parent: e.parent, kind: set[`${k}.kind`] || e.kind, component: `${k}.component` in set ? set[`${k}.component`] : e.component, key: `${k}.key` in set ? set[`${k}.key`] : e.key });
  const base = fromCode.anatomy || {}, vs = fromCode.variants || [];
  // (the key a swap's value has: the key of the part that draws it, in the boxes the instance's component says the prop
  // swaps (to-markup swappedIn), a glyph or any other. Told by the instance, the prop and the value alone, over every form
  // the variants together give each part (formsReached): keys one variant states stand beside the values another does, so
  // a key told by what one combination draws is wrong at the next. A name two keys answer to is keyed none, a mark of no
  // key among them. 2026-12-21: a navigation's header, content and footer slots, drawn empty from the reading)
  const formsOf = formsReached(fromCode), told = new Map();
  let inBox = null;
  // (the parts drawn in a box that a swap's value names: by its whole name, or the end of it past a slash)
  const drawnIn = (box, v) => {
    if (!inBox) {
      inBox = new Map();
      for (const pid of new Set([base, ...vs.map((v) => v.add || {})].flatMap((els) => Object.keys(els)))) for (const e of formsOf(pid)) {
        if (e.kind !== 'instance' && e.kind !== 'graphic') continue;
        const names = (e.kind === 'graphic' ? [e.asset] : [nameOf(e), e.component]).filter((x) => typeof x === 'string');
        const ends = new Set(names.flatMap((x) => x.split('/').map((_, i, l) => l.slice(i).join('/'))));
        if (!inBox.has(e.parent)) inBox.set(e.parent, new Map());
        const by = inBox.get(e.parent);
        for (const x of ends) { if (!by.has(x)) by.set(x, []); by.get(x).push({ pid, key: (e.kind === 'instance' && e.key) || null }); }
      }
    }
    return (inBox.get(box) || new Map()).get(v) || [];
  };
  // (the boxes prop `f` of the instance `id` swaps in, with each component it is placed as: asked once, not for each value)
  const swapped = new Map();
  const boxesOf = (id, f) => {
    const ask = JSON.stringify([id, f]);
    if (!swapped.has(ask)) {
      const hosts = new Map(formsOf(id).filter((h) => h.kind === 'instance').map((h) => [JSON.stringify([h.component, h.key]), h]));
      swapped.set(ask, [...hosts.values()].flatMap((h) => {
        const at = swapsAt ? swapsAt(h, f) : [];
        // (a swap whose component says no layer it swaps, one it hides everywhere: a glyph alone, drawn as the instance's own child)
        return at && !at.length ? [[h, id, true]] : [...new Set(at || [])].map((d) => [h, d ? `${id}/${d}` : id, false]);
      }));
    }
    return swapped.get(ask);
  };
  const keyAt = (id, f, v) => {
    if (typeof v !== 'string' || !v) return null;
    const ask = JSON.stringify([id, f, v]);
    if (told.has(ask)) return told.get(ask);
    const keys = new Set(), n = whole(v), at = boxesOf(id, f);
    for (const [h, box, glyph] of at) {
      if (glyph && !n) continue;
      for (const c of drawnIn(box, v)) if (!(c.pid.startsWith(`${id}/`) && fixedPart(h, c.pid.slice(id.length + 1)))) keys.add(c.key);
    }
    const one = keys.size === 1 ? [...keys][0] : null, key = at.some(([, , glyph]) => glyph) && !(n && one === keyOf(n)) ? null : one;
    told.set(ask, key);
    // (a glyph's key is the module's own word for it, no part's to copy)
    if (key && !(n && keyOf(n) === key)) keyed(id, f, key);
    return key;
  };
  // (a caller that says no swaps: a glyph drawn as the instance's own child where the value holds, `under`, alone)
  const keysOf = (id, w, under) => { const els = swapsAt ? null : under(); return Object.fromEntries(Object.entries(w && typeof w === 'object' ? w : {}).map(([f, v]) => { const n = swapsAt ? null : whole(v), key = swapsAt || n ? keyAt(id, f, v) : null;
    return [f, swapsAt || (n && key === keyOf(n) && els.some((e) => e && e.parent === id && e.kind === 'instance' && e.component === n && e.key === key)) ? key : null]; }).filter(([, k]) => k)); };
  const give = (id, e, under) => { if (!e || e.kind !== 'instance') return; const ks = keysOf(id, e.with, under); if (Object.keys(ks).length) e.withKeys = { ...(e.withKeys || {}), ...ks }; };
  for (const [id, e] of Object.entries(base)) give(id, e, () => kids([base]));
  for (const v of fromCode.variants || []) for (const [id, e] of Object.entries(v.add || {})) give(id, e, () => kids([base, v.add]));
  for (const v of fromCode.variants || []) for (const k of Object.keys(v.set || {})) {
    if (!k.endsWith('.with')) continue;
    const id = k.slice(0, -'.with'.length), on = landsOn(id, v), w = v.set[k] && typeof v.set[k] === 'object' ? v.set[k] : {};
    const ks = keysOf(id, w, () => kids([base, ...vs.filter((u) => u.add && compatible(u, v)).map((u) => u.add)], v.set));
    // (a set's keys stand whole (to-markup keysStated): so where any element it lands on is keyed, it states them
    // all, a value it keeps keeping its key and one it changes with no child drawing it keyed none, never the base's)
    const had = on.map((e) => e.withKeys).find((x) => x && typeof x === 'object');
    if (!Object.keys(ks).length && !had) continue;
    const kept = Object.fromEntries(Object.entries(had || {}).filter(([f]) => on.some((e) => (e.with || {})[f] === w[f])));
    v.set[`${id}.withKeys`] = { ...kept, ...ks };
  }
  // (and none told, where another variant that may hold with it states keys of its own: said, or that one's show through)
  const stating = new Map();
  for (const u of vs) for (const [k, x] of Object.entries(u.set || {})) if (k.endsWith('.withKeys') && Object.keys(x || {}).length) stating.set(k, [...(stating.get(k) || []), u]);
  for (const v of vs) for (const k of Object.keys(v.set || {})) {
    const keys = `${k}Keys`;
    if (k.endsWith('.with') && !(keys in v.set) && (stating.get(keys) || []).some((u) => compatible(u, v))) v.set[keys] = {};
  }
  return out;
}

/* Every form the variants together can give a part, by its id: its kind, component, key, parent and asset, as each set
   that may hold with the others leaves them in the order expand() applies them (a component one variant sets, in the
   place another moves it to). A form no combination draws may be among them, never one missing: what is told only where
   all agree is told right. */
const FORM = ['kind', 'component', 'key', 'parent', 'asset'];
function formsReached(contract) {
  const vs = contract.variants || [], order = [...vs.filter((v) => !v.combination), ...stacked(vs.filter((v) => v.combination))], steps = new Map(), memo = new Map();
  for (const v of order) {
    const by = new Map(), of = (id) => { if (!by.has(id)) by.set(id, { when: v.when || {}, set: {} }); return by.get(id); };
    for (const id of v.remove || []) of(id).gone = true;
    for (const [id, e] of Object.entries(v.add || {})) of(id).add = e;
    for (const [k, x] of Object.entries(v.set || {})) { const i = k.indexOf('.'), f = k.slice(i + 1); if (FORM.includes(f)) of(k.slice(0, i)).set[f] = setValue(x); }
    for (const [id, s] of by) { if (!steps.has(id)) steps.set(id, []); steps.get(id).push(s); }
  }
  const pick = (e) => Object.fromEntries(FORM.map((f) => [f, e[f]]));
  const within = (a, b) => { for (const k in a) if (b[k] !== a[k] || !(k in b)) return false; return true; };
  const read = (id) => {
    // (each form with the whens it is reached at, one that asks more than another of the same form left out)
    let forms = new Map();
    const own = [], ss = steps.get(id) || [], ever = new Set(ss.flatMap((s) => Object.keys(s.set)));
    const reach = (to, e, when) => { const k = JSON.stringify(FORM.map((f) => e[f] ?? null)), at = to.get(k); if (!at) to.set(k, { e, whens: [when] }); else if (!at.whens.some((w) => within(w, when))) at.whens = [...at.whens.filter((w) => !within(when, w)), when]; };
    const start = (e, when) => { const x = pick(e); own.push([x, when]); reach(forms, x, when); };
    if ((contract.anatomy || {})[id]) start(contract.anatomy[id], {});
    for (const s of ss) {
      const sets = Object.keys(s.set), next = [];
      if (!s.add && !s.gone && sets.length) {
        // (a set of every field any variant sets leaves each own form the same whatever came before it)
        const from = sets.length === ever.size ? own : [...forms.values()].flatMap(({ e, whens }) => whens.map((w) => [e, w]));
        for (const [e, w] of from) if (compatible({ when: s.when }, { when: w })) next.push([{ ...e, ...s.set }, { ...w, ...s.when }]);
      }
      // (what a step always changes where it is reached is not left as it was)
      if (s.add || s.gone || sets.length) for (const [k, at] of forms) { const left = at.whens.filter((w) => !within(s.when, w)); if (left.length === at.whens.length) continue; if (left.length) at.whens = left; else forms.delete(k); }
      if (s.add) start({ ...s.add, ...s.set }, s.when);
      for (const [e, w] of next) reach(forms, e, w);
    }
    return [...forms.values()].map(({ e }) => e);
  };
  return (id) => { if (!memo.has(id)) memo.set(id, read(id)); return memo.get(id); };
}

/* Two variants that may hold at once: no prop one names is held at another value by the other (a variant holds at every
   combination where each prop its when names has that value). */
export function compatible(u, v) { return Object.entries(u.when || {}).every(([k, x]) => !(k in (v.when || {})) || v.when[k] === x); }

/* Each slot the code's module says it answers to (to-markup's `export const figma` props, `{ slot, settings,
   preferred, preferredTypes }` by argument, read by codeFigma, to-markup's SLOT_SAID): that design slot's name, and the
   settings, preferred instances and their kinds Figma gives it, which code has no word for and the module states, as Code Connect states a prop's name. Only a prop
   read as a slot, keyed by an argument the label says so of. What design-prop-for-words takes from the design, read
   from the code instead: declared, never assisted. Changes props in place; true where any was read. Tested by
   test-from-code.mjs. */
export function labelSlots(props, said = {}) {
  let named = false;
  for (const p of Object.values(props || {})) {
    const s = p && p.type === 'slot' && p.code && Object.hasOwn(said || {}, p.code) ? said[p.code] : null;
    if (!s || typeof s !== 'object' || typeof s.slot !== 'string' || !s.slot) continue;
    p.figma = s.slot;
    for (const f of SLOT_SAID) if (s[f] && typeof s[f] === 'object') p[f] = s[f];
    named = true;
  }
  return named;
}
/* What the code's module says of a prop (`p` as read, `said` its label's props by argument) that the design's own by an
   assist (`took`, the prop the reading goes on with; `rule`) says otherwise, a line each, for the reading's notes: a
   declared reading is never lost in silence. A text's name is none lost where the assist leaves it unnamed, as propNames
   gives it the label's after. Tested by test-from-code-run.mjs. */
export function declaredLost(p, took, said, rule) {
  const label = p.code && Object.hasOwn(said || {}, p.code) ? said[p.code] : null, name = typeof label === 'string' ? label : (label || {}).slot;
  const was = { figma: name, ...(label && typeof label === 'object' && Object.fromEntries(SLOT_SAID.map((f) => [f, label[f]]))) };
  return Object.entries(was).filter(([f, v]) => v !== undefined && JSON.stringify(v) !== JSON.stringify(took[f]) && !(f === 'figma' && typeof label === 'string' && took.figma === undefined))
    .map(([f, v]) => `${p.code}: the code's module says its ${f === 'figma' ? 'design name' : f} is ${JSON.stringify(v)}, and the reading takes the design's, ${took[f] === undefined ? 'which says none' : JSON.stringify(took[f])} (${rule})`);
}
/* Whether a read slot holds every field of the design's slot `sp` but the code prop the reading keeps (labelSlots'). */
export const slotSaid = (p, sp) => Object.entries(sp).every(([f, v]) => f === 'code' || JSON.stringify(p[f]) === JSON.stringify(v));

/* A design boolean the mapping draws false by a text left empty (a card's status line, `False: { status: '' }`): the
   code has that boolean, said by whether the text is given. It is read beside the text as a boolean over the same code
   prop: true is the story's words, false the empty text (emptiedArgs), so what it hides is rendered, never taken from
   the mapping. Only one the design shows by default, the story itself starts with words (a docgen's default is not
   drawn) and the mapping says by that one prop (`twice`: false is then more than the empty text). Its mirror, one the
   design hides by default (a field's Value, `True: { value: 'Value' }`), is offEmpty's. Changes props in place; returns
   them. Tested by test-from-code.mjs. */
export function emptyShows(props, design, joins = {}, starts = {}, twice = {}, base = {}, say = () => {}) {
  offEmpty(props, design, joins, starts, twice, base, say);
  for (const [k, d] of Object.entries(design || {})) {
    const j = (joins || {})[k];
    if (props[k] || d.type !== 'boolean' || d.default !== true || !(d.shows || []).length || !j || !j.arg || !j.values) continue;
    if (j.values.false !== '' || j.values.true !== undefined) continue;
    const text = Object.values(props).find((p) => p.type === 'string' && p.code === j.arg);
    if (text && !twice[k] && typeof starts[j.arg] === 'string' && starts[j.arg]) props[k] = { type: 'boolean', default: true, code: j.arg, figma: d.figma || k, emptied: starts[j.arg] };
  }
  return props;
}
/* emptyShows' mirror: a design boolean off by default that the mapping draws true by giving a text words and false by that
   text empty or unset, over a story that starts it empty. True is the mapping's own words, false the empty text. False is
   the mapping's value for it, else its args at the design's defaults (`base`), as the join lists only what moves from
   there. The text gives up its key where the boolean's is the same (a `value` text, the design's Value and Value text): it
   takes the key of the one design text or swap joined to its code prop. What the mapping does not state is said (`say`)
   and the text left as it was, never paired by its name. */
function offEmpty(props, design, joins, starts, twice, base, say) {
  const argOf = (j) => (typeof j === 'string' ? j : j && (j.arg || j.code));
  for (const [k, d] of Object.entries(design || {})) {
    if (d.type !== 'boolean' || d.default !== false || d.role === 'interaction') continue;
    const j = (joins || {})[k], held = Object.entries(props).find(([pk, p]) => p.type === 'string' && (argOf(j) ? p.code === argOf(j) : pk === k));
    if (!held || (props[k] && props[k] !== held[1])) continue;
    const [key, text] = held, left = (why) => say(`${k}: a boolean in the design and a text (${text.code}) in the code, not read as a boolean: ${why}`);
    const values = (j && typeof j === 'object' && j.arg && j.values) || {}, words = values.true, off = 'false' in values ? values.false : (base || {})[text.code];
    if (typeof words !== 'string' || !words) { left('no words that draw it on were read from the mapping'); continue; }
    if (off !== undefined && off !== '') { left('the mapping does not draw it off by leaving that text empty'); continue; }
    if ((twice || {})[k]) { left(`the mapping moves more than that text for it (${twice[k].join(', ')})`); continue; }
    if (starts[text.code] !== '') { left('the story does not start that text empty'); continue; }
    if (Object.values(props).some((p) => p.emptied !== undefined && p.code === text.code)) { left('another boolean is already read by that text'); continue; }
    if (key === k) {
      const names = Object.keys(design).filter((dk) => ['string', 'instance'].includes(design[dk].type) && argOf((joins || {})[dk]) === text.code);
      if (names.length !== 1 || props[names[0]]) { left('the two share a name, and no one text or swap of the design is joined to it'); continue; }
      delete props[k];
      props[names[0]] = text;
    }
    props[k] = { type: 'boolean', default: false, code: text.code, figma: d.figma || k, emptied: words };
  }
}
/* A design axis of two values the mapping draws at its default by leaving a code slot unset and at its other value by
   filling it (a field's Validation, `None: {}`, `Error: { error: 'Label' }`): the code has that axis, said by whether the
   slot is given. It is read beside the slot as the design's prop over the same code prop: its default the slot left
   unset, its other value the slot's stand-in (emptiedArgs), so the base is what the code draws with nothing passed,
   never the slot filled at every combination. Only a slot read by its stand-in (not placed, no sample of its own), and
   one the mapping says by that one prop (`twice`). Changes props in place. Tested by test-from-code.mjs. */
export function unsetSlots(props, design, joins = {}, twice = {}) {
  for (const [k, d] of Object.entries(design || {})) {
    const j = (joins || {})[k];
    if (props[k] || d.role === 'interaction' || !j || !j.arg || !j.values || twice[k]) continue;
    const values = d.type === 'boolean' ? [true, false] : d.type === 'enum' && (d.values || []).length === 2 ? d.values : null;
    if (!values || !values.some((v) => String(v) === String(d.default))) continue;
    const other = values.find((v) => String(v) !== String(d.default));
    if (j.values[String(d.default)] !== undefined || j.values[String(other)] === undefined || j.values[String(other)] === '') continue;
    if (!Object.values(props).some((p) => p.type === 'slot' && p.code === j.arg && !p.placed && !p.sample)) continue;
    // (one axis to a slot: a second that claims it would send the slot two answers)
    if (Object.values(props).some((p) => p.unsetAt !== undefined && p.code === j.arg)) continue;
    props[k] = { type: d.type, ...(d.type === 'enum' && { values: values.map(String) }), default: d.type === 'enum' ? String(d.default) : d.default, code: j.arg, figma: d.figma || k, unsetAt: String(d.default), ...(typeof j.values[String(other)] === 'string' && { words: j.values[String(other)] }) };
  }
  return props;
}
/* The code slots such an axis speaks for (unsetSlots), by code prop. Tested by test-from-code.mjs. */
export const axisSlots = (props) => new Set(Object.values(props || {}).filter((p) => p.unsetAt !== undefined && Object.values(props).some((q) => q.type === 'slot' && q.code === p.code)).map((p) => p.code));
/* Whether a code slot is spoken for by such an axis (unsetSlots): its args are the axis's, never the slot's own. */
export const unsetBy = (props, q) => q.type === 'slot' && Object.values(props).some((p) => p.unsetAt !== undefined && p.code === q.code);
/* A code boolean as its argType and the story's starting value say it: true where either says true, else false. One
   neither says (no declared default, no start) that is the controlled half of a pair, with an uncontrolled twin of its
   name (checked beside defaultChecked, `argTypes`), is `unsent`: its false would make the input controlled and hold it
   so, so its default is the component's own; any other is sent false (a showIcon the component defaults true, with no
   docgen default, still drawn off). Tested by test-from-code.mjs. */
export const booleanProp = (k, a, start, argTypes = {}) => ({ type: 'boolean', default: a.default === true || (a.default == null && start === true), code: k, ...(a.required && { required: true }), ...(a.undefaulted && { undefaulted: true }),
  ...(a.default == null && start === undefined && `default${k[0].toUpperCase()}${k.slice(1)}` in (argTypes || {}) && { unsent: true }) });
/* The args every render starts from: each prop at its default, a slot at its stand-in, a text and a slot an axis speaks
   for (unsetBy) left out. An `unsent` boolean goes unset, never false: React takes checked={false} as controlled and holds
   the input unchecked, so its uncontrolled twin (defaultChecked, which the mapping drives) drew nothing (a radio's and a
   checkbox's Selected read as rest, 2026-12-04). One a text's emptiness or a slot's axis shares stays as it was.
   Tested by test-from-code.mjs. */
export const startArgs = (props) => Object.fromEntries(Object.entries(props).filter(([, p]) => p.type !== 'string' && !unsetBy(props, p)).map(([, p]) => [p.code,
  p.type === 'slot' && !p.placed && !p.sample ? slotMark(p.code) : p.type === 'boolean' && p.unsent && p.emptied === undefined && p.unsetAt === undefined ? undefined : p.default]));
/* A render's args as the code takes them: emptyShows' booleans as their texts, unsetSlots' axes as their slots. Shown
   sends none, so the story's own words draw (an address cannot carry every word: 007, a semicolon); `words`: a host with
   none of its own (fragments, drawn from what is sent) is sent them, and so is every host for a boolean off by default,
   whose story starts empty. An axis at its default leaves its slot unset; at
   its other value, the slot's stand-in. Tested by test-from-code.mjs. */
export function emptiedArgs(args, props, { words = false } = {}) {
  const out = { ...args };
  for (const p of Object.values(props)) if (p.emptied !== undefined && typeof out[p.code] === 'boolean') { if (!out[p.code]) out[p.code] = ''; else if (words || p.default === false) out[p.code] = p.emptied; else delete out[p.code]; }
  // (sent unset, as a render that drives the slot's arg first unsets it, is the slot left unset too)
  for (const p of Object.values(props)) if (p.unsetAt !== undefined && p.code in out && out[p.code] !== slotMark(p.code)) { if (out[p.code] === undefined || String(out[p.code]) === p.unsetAt) delete out[p.code]; else out[p.code] = slotMark(p.code); }
  return out;
}
/* Whether a render failed for focus whose own target such a boolean hid (never hover or press, which what is round the
   target takes too; a card focused through its button,
   read with no button): nothing is there to take the state, so it draws as rest. Any other missing target is a wrong
   mapping and still fails. Tested by test-from-code.mjs. */
export function stateHidden(err, asked, props, pseudoOf = {}, rest = 'rest') {
  return /^state selector matched no element/.test(String(err && err.message)) && !!asked.__state && asked.__state !== rest
    && forcedFocus(pseudoOf, asked.__state)
    && Object.values(props).some((p) => p.emptied !== undefined && asked[p.code] === false);
}
/* Whether a render's state is drawn focused: the pseudo-class it is forced with is a focus one (`pseudoOf`, the mapping's
   or the settings', written with its colon or without), focus or focus-visible, never focus-within, and nothing else, not the state's name, an arg's value or the element it is forced on. Tested by
   test-from-code.mjs. */
export const forcedFocus = (pseudoOf, state) => /^:?focus(?:-visible)?$/.test(String(((pseudoOf || {})[state] || {}).pseudo || '').trim());
/* The element a state selector names, its last compound. Tested by test-from-code.mjs. */
export function subjectOf(selector) {
  const s = String(selector).trim();
  let depth = 0, quote = null, from = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '\\') i++;
    else if (quote) { if (c === quote) quote = null; }
    else if (c === '"' || c === "'") quote = c;
    else if (c === '(' || c === '[') depth++;
    else if (c === ')' || c === ']') depth--;
    else if (!depth && /[\s>+~]/.test(c)) from = i + 1;
  }
  return s.slice(from);
}
/* The texts that only such a boolean speaks for, by code prop: the design has the boolean and no text of them, so the
   text is the code's alone. Tested by test-from-code.mjs. */
export function onlyInCode(props, design, joins = {}) {
  const bools = new Set(Object.values(props).filter((p) => p.emptied !== undefined).map((p) => p.code));
  const arg = (j) => (typeof j === 'string' ? j : j && (j.arg || j.code));
  const theirs = ([k, p]) => Object.entries(design || {}).some(([dk, d]) => d.type === 'string' && (dk === k || (p.figma && d.figma === p.figma) || arg((joins || {})[dk]) === p.code));
  return new Set(Object.entries(props).filter((e) => e[1].type === 'string' && bools.has(e[1].code) && !theirs(e)).map(([, p]) => p.code));
}

/* A slot control in the toolkit's own story (the self leg): to-markup's swap of a library component (`placed`) says so,
   with the component it draws where the caller passes nothing. Only this story sets `placed`: a docgen default (a real
   Storybook's `icon = <ChevronDown />`) is no such mark. Tested by test-from-code.mjs. */
/* The words a string prop's text reads back as in the self story: its default's own characters in another order,
   reversed, else turned by one (a palindrome), so a text the markup binds to the prop reads back as the prop while a
   literal the design unbinds it to, its default's own words, reads back as that literal. They are never laid out: they
   measure otherwise (another order has other kerning pairs, "Tab" 23.34px and "baT" 24.25, and another line break), so
   the page draws the default's own words and these are marked beside them (selfPlan, markStandIns). Empty stays empty (a
   text that shows only when given words); one character, or one repeated, has no other order and is said twice. Tested by
   test-from-code.mjs. */
export function standIn(w) {
  if (typeof w !== 'string' || !w) return w;
  const cs = [...w], back = cs.slice().reverse().join('');
  if (back !== w) return back;
  const turned = [...cs.slice(1), cs[0]].join('');
  return turned !== w ? turned : `${w}${w}`;
}
/* A markup prop's control in the self story. A text entry's value (`flag.value`) has as its words the sample the
   has-value state fills it with (entrySample: its default, else the word to-markup draws), so the reading binds those
   words to it where no default is stated (2026-12-15: a search field's "Value" read as a literal). A boolean the contract
   states no default for is drawn from off, as a render needs a side to start at, and marked `undefaulted`: off is no
   default of its (dropPlaced). Tested by test-from-code.mjs. */
export const selfControl = (x, flag = null) => (x.type === 'enum' && (x.values || []).length ? { options: x.values, control: 'select', default: x.default }
  : x.type === 'boolean' ? { control: 'boolean', type: 'boolean', default: x.default === true, ...(typeof x.default !== 'boolean' && { undefaulted: true }) }
  : x.type === 'number' ? { control: 'number', type: 'number', default: x.default }
  : x.type === 'node' ? selfSlotControl(x)
  : { control: 'text', type: 'string', default: flag && x.name === flag.value ? flag.sample : x.default ?? '' });
export const selfSlotControl = (x) => ({ control: 'slot', ...(x.placed && { placed: x.placed.component }), ...(x.sample && { sample: x.key }) });
/* A code prop that takes content: a slot, found where a stand-in for it lands; one the self story marks `placed` is read
   at the component it draws by default, with no stand-in (asDesignSwaps then takes the design's swap). Tested by
   test-from-code.mjs. */
/* The reading's own marks taken off every prop of each props map given: no contract written carries `placed`, nor a
   default for a boolean marked `undefaulted` (selfControl), whose off was the reading's start alone. Tested by
   test-from-code-props.mjs. */
export function dropPlaced(...maps) {
  for (const m of maps) for (const p of Object.values(m || {})) { delete p.placed; delete p.sample; if (p.undefaulted) { delete p.undefaulted; delete p.default; } }
}
export const slotProp = (k, a, must = {}) => ({ type: 'slot', code: k, ...must, ...(a.placed && { placed: true }), ...(a.sample && { sample: a.sample }) });
/* An icon the code takes by name (a string) where the design swaps an instance: the design's swap of its key, one per
   size where the code merged them (to-markup's one `icon` for Icon (16) and Icon (20)), or the one the mapping joins to
   it (`joins`: Icon swap to icon); never a key the design holds as another kind. So is content the code takes where it
   draws one of the library's components by default (a slot `placed`),
   where the reading (`read`: its anatomy and variants) draws each layer the design's swap swaps as an instance.
   Where the design's whole contract is given (`drawn`), which of two swaps drives a layer they share is its too
   (takeDrivers). Returns the props, changed in place. Tested by test-from-code.mjs and test-from-code-props.mjs. */
export function asDesignSwaps(props, design, read = {}, joins = {}, drawn = null) {
  const joinedTo = (j) => (typeof j === 'string' ? j : j && typeof j === 'object' ? j.code || j.arg : null);
  for (const [k, p] of Object.entries(props)) {
    // content the code takes, read at the component it draws by default (`placed`), where the design swaps that layer's
    // instance: the design's swap, only where the reading draws each layer it swaps as an instance (at some combination)
    if (p.type === 'slot' && p.placed) {
      const q = design[k], drawn = (id) => [read.anatomy || {}, ...(read.variants || []).map((v) => v.add || {})].some((a) => (a[id] || {}).kind === 'instance');
      if (q && q.type === 'instance' && (q.swaps || []).length && q.swaps.every(drawn)) props[k] = { type: 'instance', figma: q.figma, swaps: q.swaps, code: p.code };
      else delete p.placed;
      continue;
    }
    if (p.type !== 'string' || (design[k] && design[k].type !== 'instance')) continue;
    const swaps = Object.entries(design).filter(([dk, q]) => q.type === 'instance' && (dk === k || dk.replace(/\d+$/, '') === k || joinedTo((joins || {})[dk]) === p.code));
    if (!swaps.length) continue;
    delete props[k];
    for (const [dk, q] of swaps) props[dk] = { type: 'instance', figma: q.figma, ...(q.swaps && { swaps: q.swaps }), code: p.code };
  }
  if (drawn) takeDrivers(props, drawn, read);
  return props;
}
/* Which swap drives a layer two of the reading's swap (`swappedBy`), where the reading does not hold it (an icon per
   size, the one glyph at both): `drawn`'s, by the props' keys, in its base and at each variant that hands the layer over:
   what the code's own label says (propSwaps, declared), else the design's contract (asDesignSwaps, assisted); without it to-markup takes the two for two props (swapsApart). A layer is given its drivers
   only where the reading then says the design's at every combination that draws it in both, and the code draws there the
   glyph that driver gives in the design (by its key, else its component's name where either says none); else, and where
   the design says none or says one at a prop or value the reading lacks, none. Changes the reading. */
function takeDrivers(props, drawn, read) {
  const swaps = Object.entries(props).filter(([k, p]) => p.type === 'instance' && ((drawn.props || {})[k] || {}).type === 'instance');
  const by = (id) => `${id}.swappedBy`, forms = (c, id) => [(c.anatomy || {})[id], ...(c.variants || []).map((v) => (v.add || {})[id])].filter(Boolean);
  const says = (c, id) => forms(c, id).some((e) => e.swappedBy) || (c.variants || []).some((v) => by(id) in (v.set || {}));
  const takes = (k, x) => !!props[k] && (props[k].type === 'boolean' ? typeof x === 'boolean' : (props[k].values || []).includes(x));
  for (const id of new Set(swaps.flatMap(([, p]) => p.swaps || []))) {
    if (swaps.filter(([, p]) => (p.swaps || []).includes(id)).length < 2 || !forms(read, id).length || says(read, id) || !says(drawn, id)) continue;
    const hands = (drawn.variants || []).filter((v) => by(id) in (v.set || {}) || (v.add || {})[id]);
    if (hands.some((v) => Object.entries(v.when || {}).some(([k, x]) => !takes(k, x)))) continue;
    const next = structuredClone({ anatomy: read.anatomy || {}, variants: read.variants || [] }), base = ((drawn.anatomy || {})[id] || {}).swappedBy;
    if (next.anatomy[id] && base) next.anatomy[id].swappedBy = base;
    for (const v of next.variants) if ((v.add || {})[id]) { const d = (expand(drawn, v.when)[id] || {}).swappedBy; if (d) v.add[id].swappedBy = d; }
    for (const v of hands) {
      const d = by(id) in (v.set || {}) ? v.set[by(id)] : v.add[id].swappedBy ?? null;
      const at = next.variants.find((x) => !x.combination === !v.combination && sameWhen(x.when, v.when));
      if (at && (at.add || {})[id]) continue;
      if (at) at.set = { ...at.set, [by(id)]: d };
      else next.variants.push({ when: { ...v.when }, ...(v.combination && { combination: v.combination }), set: { [by(id)]: d } });
    }
    // (held to the design over the variants that place, remove, hand over or draw this one as another component, at the
    // reading's own props too: no other changes its driver or its glyph)
    const above = (c) => { const up = new Set([id]); for (const x of up) for (const e of forms(c, x)) if (e.parent) up.add(e.parent); return up; };
    const cut = (c) => { const ids = above(c); return { props: drawn.props, anatomy: c.anatomy, variants: (c.variants || []).filter((v) => ['swappedBy', 'component', 'key'].some((f) => `${id}.${f}` in (v.set || {})) || [...Object.keys(v.add || {}), ...(v.remove || [])].some((x) => ids.has(x))) }; };
    const a = cut(drawn), b = cut(next);
    const alike = combinations({ props: { ...props, ...drawn.props }, variants: [...a.variants, ...b.variants], invalid: drawn.invalid, drawn: drawn.drawn }).every((w) => {
      const x = expand(a, w)[id], y = expand(b, w)[id];
      return !x || !y || ((x.swappedBy || null) === (y.swappedBy || null) && (!x.swappedBy || (x.key && y.key ? x.key === y.key : !!y.component && x.component === y.component)));
    });
    if (alike) Object.assign(read, next);
  }
}

/* A placed component's booleans read from whether their layers are drawn in it: only where its main draws that layer
   at the props read so far with the boolean on; where it draws it there at no value (a checkbox's error part, drawn
   only when invalid), being unseen says nothing, and the boolean is left unread; so where it is unseen only as a box
   around its layer is not drawn (null). Off alike where the layer is hidden or gone (shownState). Tested by test-from-code-props.mjs. */
export function shownRead(fc, w, shown) {
  const out = {};
  for (const [p, v] of Object.entries(shown || {})) {
    const q = fc && Object.values(fc.props || {}).find((x) => x.type === 'boolean' && (x.figma || '') === p);
    if (v === null) continue;
    if (!q || !q.shows || atProps(fc, { ...w, [p]: true })[q.shows[0]]) out[p] = v === true;
  }
  return out;
}

/* The Figma name a glyph the page draws is spelt by in a swap's value, from the library's contracts (`contracts`): the
   one whose component the glyph names (data-icon "Dividers/Horizontal/Middle-inset"), or whose Figma name it already is
   (a mark drawn by the value a holder passes, "Horizontal/Middle-inset"); else the component the snapshot records by
   that name, its key (an instance's component and key; a swap's value and its withKeys: another library's, by its bare
   name, ".Icon / <QueuesIcon> (Refresh)"; a variant's set says both flat by id), spelt as a swap's value spells that key (data-icon "Icons/menu", the
   design's "menu"); null where none is, or two spellings are: never a guess from the name (toolkit-standard §D 15).
   Tested by test-from-code-props.mjs and test-from-code-run.mjs. */
export const figmaNameIn = (contracts) => {
  const all = [...contracts];
  let keysOf, spelt;
  const add = (m, k, v) => { if (typeof k === 'string' && typeof v === 'string') (m.get(k) || m.set(k, new Set()).get(k)).add(v); };
  const index = () => {
    keysOf = new Map(); spelt = new Map();
    const walk = (o, seen) => {
      if (!o || typeof o !== 'object' || seen.has(o)) return;
      seen.add(o);
      if (typeof o.component === 'string' && typeof o.key === 'string') add(keysOf, o.component, o.key);
      const withs = (w, wk) => { if (w && wk && typeof w === 'object' && typeof wk === 'object') for (const [p, k] of Object.entries(wk)) { add(spelt, k, w[p]); add(keysOf, w[p], k); } };
      withs(o.with, o.withKeys);
      // (a variant's set says them flat by id: "<id>.with" beside "<id>.withKeys", "<id>.component" beside "<id>.key")
      for (const [f, v] of Object.entries(o)) {
        if (f.endsWith('.withKeys')) withs(o[`${f.slice(0, -'.withKeys'.length)}.with`], v);
        else if (f.endsWith('.key')) add(keysOf, o[`${f.slice(0, -'.key'.length)}.component`], v);
      }
      for (const v of Object.values(o)) walk(v, seen);
    };
    for (const c of all) walk(c, new Set());
  };
  return (nm) => {
    const y = all.find((c) => c && (c.component === nm || (c.figma && c.figma.name === nm)));
    if (y && y.figma && typeof y.figma.name === 'string' && y.figma.name) return y.figma.name;
    if (!keysOf) index();
    const names = new Set([...(keysOf.get(nm) || [])].flatMap((k) => [...(spelt.get(k) || [])]));
    return names.size === 1 ? [...names][0] : null;
  };
};
/* The swaps a placed component's glyphs go to, by Figma name, each with its glyph: the one that drives a layer drawn at
   these props (a button's Icon (16) or Icon (20), by its size, never both), or one that names no layer; a prop no drawn
   layer of which it drives keeps its default. Its glyph is the first drawn in the layers it drives, where the reading
   found them (`inLayers`, glyphsDrawn's, as the page orders them; one holding none keeps its default: a select's menu slot is not given the
   caret drawn in its field), else the first the instance draws; by the name a swap's value spells it (`figmaName`,
   figmaNameIn's), none where that says none. Where several different ones are drawn there the page does not state which is
   the swap's: `say(prop, names, lost)`, the first of them the one read, or none where the design has no name for that one (`lost`);
   of a swap none of whose layers is drawn at these props nothing is said, as it shows none of them.
   Tested by test-from-code-props.mjs. */
export function glyphSwaps(fc, w, glyphs = [], inLayers = [], figmaName = null, say = () => {}) {
  const M = atProps(fc, w), out = [];
  for (const [k, p] of Object.entries(fc.props)) if (p.type === 'instance' || p.type === 'swap') {
    const driven = (p.swaps || []).filter((l) => M[l] && (M[l].swappedBy ? M[l].swappedBy === k : !Object.entries(fc.props).some(([k2, q]) => k2 !== k && (q.swaps || []).includes(l))));
    const found = inLayers.filter(([l]) => driven.includes(l));
    const fit = [...new Set(found.length ? found.flatMap(([, names]) => names) : glyphs)], g = fit[0];
    // (spelt as the design spells a swap's value (figmaName): one of the library's components by its own Figma name,
    // "Horizontal/Middle-inset" for Dividers/Horizontal/Middle-inset; another by the key the snapshot records for it, a
    // self markup's data-icon "Icons/menu" as "menu"; none said, nothing read, never its last part guessed)
    const layers = p.swaps || [], asked = driven.length > 0 || !layers.length, shows = !layers.length || layers.some((l) => M[l]);
    const v = asked && g != null && figmaName ? figmaName(String(g)) : null;
    // (told apart as the design spells them: one glyph marked icons/menu in one place and menu in another is one)
    const spelt = v == null ? [] : [...new Set(fit.map((n) => figmaName(String(n)) ?? String(n)))];
    if (v != null) out.push([p.figma, v]);
    if (spelt.length > 1 || (shows && v == null && figmaName && fit.length > 1)) say(p.figma, v == null ? fit : spelt, v == null);
  }
  return out;
}

/* What a placed instance's swaps are read as, by Figma name, beside the props read (`w`), and which of them name a glyph it
   draws (`glyphOf`): a glyph goes to the swap that drives a layer drawn at these props (glyphSwaps); content it is passed
   (`passed`, passedSwaps) to its own, where neither the props nor a glyph give it. A swap none of whose layers the page
   draws (`x.layerGlyphs`: a slot whose placeholder the content took the place of) is that content, never a glyph drawn
   elsewhere in it; where the content's slot cannot be told (`untold`, passedSwaps') it is left unread, but for the
   one glyph whose mark stands beside that content, not in it. `say`: glyphSwaps', of each swap read so. Tested by test-from-code.mjs. */
export function swapsRead(fc, w, x, passed, figmaName, untold = new Map(), say = () => {}) {
  const out = {}, glyphOf = [], several = new Map(), nameless = new Map();
  const unfound = (f) => Object.values(fc.props).some((p) => p.figma === f && (p.swaps || []).length && !(x.layerGlyphs || []).some(([l]) => p.swaps.includes(l)));
  for (const [f, g] of glyphSwaps(fc, w, x.glyphs, x.layerGlyphs, figmaName, (p, names, lost) => (lost ? nameless : several).set(p, names))) if ((passed[f] === undefined && !untold.has(f)) || !unfound(f)) { out[f] = g; glyphOf.push(f); if (several.has(f)) say(f, several.get(f)); }
  for (const [f, marks] of untold) if (marks.length === 1 && w[f] === undefined && out[f] === undefined && (x.glyphs || []).includes(marks[0])) { const v = figmaName(String(marks[0])); if (v != null) { out[f] = v; glyphOf.push(f); } }
  for (const [f, g] of Object.entries(passed)) if (w[f] === undefined && out[f] === undefined) out[f] = g;
  for (const [f, names] of nameless) if (w[f] === undefined && out[f] === undefined) say(f, names, true);
  return { w: out, glyphOf };
}

/* What was read of placed instance `id`'s props as the first of several alike (`firsts`: [prop, rule], rule a tag of
   `A`, assistsOf's), tagged where it stands: one the sheet states at the forced state (`stated`, withStated's) is
   stated, whatever was picked before it. Tested by test-from-code-props.mjs. */
export function firstsStanding(A, id, firsts, stated = null) {
  const said = new URLSearchParams(stated || '');
  for (const [f, rule] of firsts) if (!said.has(f)) A.add(rule, `anatomy.${id}.with.${f}`);
}

/* A box read back as the shape the design draws there, changed in place: a full-round empty box where the design has
   an ellipse; an empty box with no auto layout where it has another shape, not an icon (a divider, a swatch:
   to-markup writes a shape as an empty element, which draws as a box). Tested by test-from-code.mjs. */
/* The prop a read text binds to: one whose words it holds; of two holding the same words (a value's and a suffix's
   "Label"), the one the markup says (`said`, its data-words-of), else the one the design sets this layer with: the design prop the mapping joins to it (`joined`, design key to
   its code prop), else of the same name. Where several are left alike, the first, and `say(keys)`. Tested by test-from-code.mjs
   and test-from-code-props.mjs. */
export function boundText(content, id, props, args, design, joined = {}, said = null, say = () => {}) {
  // (its words as a browser lays them out: white space collapsed, none at a line's ends (CSS Text 3, 4.1.1 and 4.1.2), so a
  // value ending in a space, a body text's "… aliqua. ", is the text that reads "… aliqua.")
  const laid = (w) => (typeof w === 'string' ? w.replace(/\s+/g, ' ').trim() : w);
  const hits = Object.entries(props).filter(([, q]) => q.type === 'string' && laid(args[q.code] ?? q.sample) === laid(content));
  // (the prop the markup says the words are, data-words-of, to-markup's: that one where its words are these, the code's
  // own word over any guess)
  const own = said != null && hits.find(([, q]) => q.code === said);
  if (own) return own[0];
  // (effectiveProps' shapes: a drivable prop's code name; a text's { code, fixed }; one no code prop joins, { missing },
  // or two could, { ambiguous })
  const codeOf = (k) => { const j = joined[k]; return typeof j === 'string' ? j : j && typeof j === 'object' && (j.code || j.arg) ? j.code || j.arg : j && (j.missing || j.ambiguous) ? null : k; };
  const sets = (q) => Object.entries((design || {}).props || {}).some(([k, d]) => codeOf(k) === q.code && (d.sets || []).includes(id));
  // (one the design sets on other layers only is not this text's: a placed message's own "Label", beside a card's label)
  const elsewhere = (q) => Object.entries((design || {}).props || {}).some(([k, d]) => codeOf(k) === q.code && (d.sets || []).length && !(d.sets || []).includes(id));
  const set = hits.filter(([, q]) => sets(q)), fit = (set.length ? set : hits.filter(([, q]) => !elsewhere(q))).map(([k]) => k);
  if (fit.length > 1) say(fit);
  return fit[0];
}

/* Whether a text bound to code prop `k` (boundText) echoes the harness's words: it sits inside a placed instance (an
   ancestor in `all`, the parts read, by `parent`, is an instance) and no design prop is joined to that code prop
   (`joined`, design key to its code prop, as boundText reads it). The design fixes those words on the instance; the
   code passes its own prop down, given the story's words: the words drawn are the reading's, and that they came through
   the prop is the harness's parameter, an input echo (eval.mjs INPUTS, placed-words-echo), never a difference. A date
   input's Label, its words its own label's. Tested by test-from-code-props.mjs. */
export function placedEcho(id, k, props, all, design, joined = {}) {
  const q = props[k];
  if (!q || q.type !== 'string' || !design) return false;
  const codeOf = (dk) => { const j = (joined || {})[dk]; return typeof j === 'string' ? j : j && typeof j === 'object' && (j.code || j.arg) ? j.code || j.arg : j && (j.missing || j.ambiguous) ? null : dk; };
  if (Object.keys(design.props || {}).some((dk) => codeOf(dk) === q.code)) return false;
  for (let up = (all[id] || {}).parent, seen = new Set(); up && !seen.has(up); seen.add(up), up = (all[up] || {}).parent) if ((all[up] || {}).kind === 'instance') return true;
  return false;
}

/** The mode keys an element may carry as `data-<key>` (tools/tokens/modes.cjs `attribute`): the axes of the project's
 *  tokens, and every key the official contract sets a mode under (its parts' own, and what a variant sets), as
 *  derive keys a collection the tokens lack (modes.cjs `keyed`) and to-markup writes it. */
export function modeKeysOf(axes, contract) {
  const set = new Set((axes || []).map((a) => a.key));
  // (on a part of the base, or one a variant adds: a link's external icon, added with its colour mode)
  for (const e of [...Object.values((contract && contract.anatomy) || {}), ...((contract && contract.variants) || []).flatMap((v) => Object.values(v.add || {}))]) for (const k of Object.keys((e && e.modes) || {})) set.add(k);
  for (const v of (contract && contract.variants) || []) for (const [p, m] of Object.entries(v.set || {})) if (/\.modes$/.test(p)) for (const k of Object.keys(m || {})) set.add(k);
  return [...set];
}

/* Whether a layer's name is its own: not the one its id spells back (layers.mjs partName: Action footer at actionFooter,
   or at actionFooter_2), derive's own test for leaving it unsaid. Tested by test-from-code-props.mjs. */
export const keepsName = (name, id) => partName(id) !== name;
/* At a pointer state, an element's variable modes under `keys` as its computed values say them, where they differ from
   what its attributes give (`modes`): a sheet sets a mode there by re-declaring the custom properties the page's rules
   declare under that mode's attribute (`[data-<key>="<value>"]`, to-code pointerModesOf), so the mode is the one whose
   declarations, resolved where the element stands (a probe beside it carrying that attribute), are what the element
   computes; none where it computes what it inherits. `keys` names under each key the modes the design gives it
   anywhere; `expected` the design's own answer for this element at this combination (null where the state takes the
   mode away), tried first, so of modes whose declarations compute alike (two tokens of one colour) the design's is
   read, then the attribute's, the design's others, the page's and none; one that is none of them goes to `said`. Runs in the page (stateModesSource); tested by
   test-from-code.mjs. */
export const stateModesSource = () => `(keys) => (${stateModes})(keys, document, getComputedStyle, ${eachRuleSource()})`;
export function stateModes(keys, doc = document, style = getComputedStyle, each = eachRule) {
  const by = {}, re = /^\[data-([\w-]+)="([^"]*)"\]$/;
  each(doc.styleSheets, (r) => {
    const m = r.selectorText && re.exec(r.selectorText.trim());
    if (m && m[1] in keys) for (let i = 0; i < r.style.length; i++) if (r.style[i].startsWith('--')) ((by[m[1]] ||= {})[m[2]] ||= new Set()).add(r.style[i]);
  });
  const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]);
  return (n, modes, expected = {}, said = []) => {
    const out = { ...modes }, up = n.parentElement;
    if (!up) return out;
    for (const [k, vs] of Object.entries(by)) {
      const names = [...new Set(Object.values(vs).flatMap((x) => [...x]))];
      const read = (el) => { const cs = style(el); return names.map((nm) => cs.getPropertyValue(nm).trim()); };
      const probe = (v) => { const p = doc.createElement('span'); if (v != null) p.setAttribute(`data-${k}`, v); p.style.display = 'none'; up.appendChild(p); try { return read(p); } finally { p.remove(); } };
      const cur = read(n);
      // (each answer once, in that order: undefined is none to try, null the mode taken away)
      const tries = [...new Set([...(k in expected ? [expected[k]] : []), modes[k] ?? null, ...(keys[k] || []).filter((v) => v in vs), ...Object.keys(vs), null])];
      const hit = tries.find((v) => (v == null || v in vs) && same(probe(v), cur));
      if (hit === undefined) { said.push(`\`data-${k}\`: what it computes at this state is what no mode the page declares gives, so ${modes[k] == null ? 'none is read' : `its attribute's, \`${modes[k]}\`, is kept`}`); continue; }
      if (hit == null) delete out[k]; else out[k] = hit;
    }
    return out;
  };
}

/* The CSS each field of a placed instance's own styling is read from (from-code's walk, boxStyling), for asking whose
   rule wrote it: a field with sides by every name its sides can be written under (`written`, values.mjs shorthandOf: each
   longhand, its shorthand, and the flow-relative ones of either direction). */
const written = (...longhands) => [...new Set(longhands.flatMap((l) => [{ longhand: l }, shorthandOf(l), ...[false, true].map((rtl) => shorthandOf(l, { logical: true, rtl }))].flatMap((x) => (x ? [x.longhand, x.prop] : []))).filter(Boolean))];
const eachSide = (of) => ['top', 'right', 'bottom', 'left'].map(of), PADDINGS = written(...eachSide((x) => `padding-${x}`)), GAPS = written('row-gap', 'column-gap');
const RADII = written(...['top', 'bottom'].flatMap((y) => ['left', 'right'].map((x) => `border-${y}-${x}-radius`)));
const BORDERS = written(...eachSide((x) => `border-${x}-width`)).flatMap((p) => ['-width', '-color', '-style', ''].map((end) => p.replace(/-width$/, end)));
export const INSTANCE_CSS = {
  background: ['background-color', 'background-image', 'background'], paint: ['background-image', 'background'],
  // (which way it runs and how it aligns, each beside its shorthand: https://www.w3.org/TR/css-flexbox-1/#flex-flow-property,
  // https://www.w3.org/TR/css-align-3/#place-content)
  layout: ['justify-content', 'align-items', 'flex-direction', 'flex-flow', 'place-content', 'place-items', ...GAPS, ...PADDINGS],
  padding: PADDINGS,
  radius: RADII, full: RADII,
  border: [...BORDERS, 'box-shadow'],
  shadow: ['box-shadow'], shadowAt: ['box-shadow'], shadowAll: ['box-shadow'], ringsUsed: ['box-shadow'], overflow: ['overflow'], opacity: ['opacity'], mixBlend: ['mix-blend-mode'],
  ownOutline: ['outline-color', 'outline-width', 'outline-style', 'outline'],
};
// (an outline that reads the ring knob first, `var(--<prefix>ring, …)`, is to-code's focus ring (ringOf), never a stroke:
// the toolkit's own naming, so read on its own page alone (the self leg); a project's code is judged by its focus state)
export const ringKnobbed = (v) => /var\(\s*--[\w-]*ring\s*,/.test(String(v || ''));
/* Whether an outline is a focus ring: on the self leg, written through the ring knob (`written`, its outline values); on a
   project's code, drawn in a focused render. Tested by test-from-code.mjs. */
export const outlineIsRing = (self, focused, written = []) => (self ? written.some(ringKnobbed) : !!focused);
