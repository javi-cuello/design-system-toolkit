/*
 * A token's value by name, in a mode, from a snapshot's collections.
 *
 * The spec names tokens (`Colour/Control/Neutral/base-rest`, `Heading/lg/size`) and the stored values are resolved, per
 * collection and per mode. It holds no state, so two renders in two modes never share one.
 *
 * The collection: a binding is recorded by its variable's name, and beside it, where several collections hold that name,
 * the collection it is bound in (a layer's `collections`, `from` here: a name, or a list where one layer binds it from
 * two). A name several hold with none recorded is read only where they all give one value: Figma binds a variable of one
 * collection (Variable.variableCollectionId), and which is not known (toolkit-standard §D 15).
 *
 * The mode: the collection's own where it has the one asked (matched without case, else by the slug code writes it under,
 * tokens/modes.cjs: a run says `dark`, the file says `Dark`), else its default mode in Figma (`defaultMode`; its first where a snapshot predates it), as a primitives
 * collection with no Light or Dark is the same in both. A mode no collection has is no mode of this file: a token whose
 * modes differ is then unread. `mode` may be an object: a mode per collection by its name (a layer's recorded `modes`,
 * `5. Responsive type: Mobile`), its `default` for every other. A walk of one collection's modes (`valueAt`, `everyValue`)
 * moves with it every collection of its axis, those sharing its set of modes (axesOf there: a theme's primitives and
 * semantics), as the sheet writes them under one attribute.
 *
 * An alias into another collection (`aliasTo`, plugin 0.151.0 on): the value stored beside it holds for the one mode it
 * was read at, and Figma takes that collection's mode from the layer (Variable.resolveForConsumer). So it is read there,
 * in the mode asked for, and on from there, in the entry from-snapshot.mjs aliasHome finds. Where the snapshot does not
 * hold that variable, the value stored is right where every collection of several modes it crosses is asked in the mode it
 * is stored under, whose name the plugin followed the alias by: the one led to (`modes`, 0.152.0 on) and those after it
 * (`further`, 0.155.0 on; before it which they are is not known, so every mode asked must be that one). Any other is
 * unread, as is a circle of aliases.
 *
 * A collection stored before `aliasTo` says an alias's name and not whose it is. The value stored is given, and with it
 * `unsaid`, why it may be another one in the modes asked, unless each collection that holds the name gives this same one there.
 */
const holds = (entry, name) => Object.values(entry.values || {}).some((vals) => vals && Object.hasOwn(vals, name));
/* A collection's own mode by the name asked, whatever its case, else by its slug (required here, as below). */
const modeOf = (entry, asked) => {
  const modes = entry.modes || Object.keys(entry.values || {}), want = String(asked || '').toLowerCase();
  if (!want) return undefined;
  const own = modes.find((m) => m.toLowerCase() === want);
  if (own !== undefined) return own;
  const { slug } = require('../tokens/modes.cjs'), as = slug(want);
  return as ? modes.find((m) => slug(m) === as) : undefined;
};
/** The mode Figma draws a collection in where nobody set one: its default, its first where a snapshot predates it. */
const baseMode = (entry) => { const modes = entry.modes || Object.keys(entry.values || {}); return modes.includes(entry.defaultMode) ? entry.defaultMode : modes[0]; };
/* The axes of a snapshot's collections, kept for the same names and modes asked again: a walk asks once per value. */
let axesHeld = {};
const axesIn = ({ collections }) => {
  const of = JSON.stringify(Object.entries(collections).map(([n, c]) => [n, c.modes, c.remote]));
  if (axesHeld.of !== of) axesHeld = { of, axes: require('../tokens/modes.cjs').axesOfTokens({ collections }) };
  return axesHeld.axes;
};
/** A mode per collection ({ collection: mode }) and, with each, the rest of its axis in that mode, by each one's own name
 *  for it: what `modes` says of a collection governs, and of two axis mates it sets apart the later moves the rest. */
function withAxes(snapshot, modes) {
  const axes = axesIn(snapshot), out = {};
  for (const [c, m] of Object.entries(modes)) for (const n of (axes.find((a) => a.names.includes(c)) || { names: [] }).names) { const own = modeOf(snapshot.collections[n], m); if (own !== undefined) out[n] = own; }
  return { ...out, ...modes };
}
const same = (values) => values.every((v) => JSON.stringify(v) === JSON.stringify(values[0]));

/* Whether the value `collection` stores for a name in `mode` is an alias's. */
const pointed = (entry, mode, name) => !!(entry && ((entry.alias || {})[mode] || {})[name]);
/* One step of every reading here, what `collection` states for `name` in its mode `at`: `{ value }`, stated there; `{ home,
   to }`, an alias to read there; `{ away, to, why, value }`, an alias to a variable the snapshot does not hold, `value` the
   one stored and `away` what aliasTo says of it; `{ value, blind }`, one stored before `aliasTo`, `blind` the name it points
   to; `{ unread }`, no value. */
function step(snapshot, collection, at, name) {
  const entry = snapshot.collections[collection], vals = (entry.values || {})[at] || {};
  if (!Object.hasOwn(vals, name)) return { unread: `${name}, which has no value in ${collection}'s ${at}` };
  if (!pointed(entry, at, name)) return { value: vals[name] };
  if (!entry.aliasTo) return { value: vals[name], blind: entry.alias[at][name] };
  // (required here: only a snapshot that records aliases by id needs it, and it brings the token build's modules)
  const { home, why } = require('../tokens/from-snapshot.mjs').aliasHome(snapshot, collection, at, name), to = entry.alias[at][name];
  return home ? { home, to } : { away: (entry.aliasTo[at] || {})[name] || {}, to, why, value: vals[name] };
}
/* Why the value stored for a `blind` alias may not be the one asked for, or null where every collection that holds the name it
   points to gives that value: `valuesIn(home)`, what one gives, null for one not known. */
function unsaidOf(snapshot, collection, name, { blind: to, value }, valuesIn) {
  const homes = Object.entries(snapshot.collections).filter(([c, e]) => !(c === collection && to === name) && holds(e, to)).map(([c]) => c);
  const [off] = homes.filter((h) => !same([value, ...valuesIn(h, to)])); // (every one asked: reachOf goes on from each)
  if (homes.length && !off) return null;
  return `${name}, which aliases ${to}, ${off ? `another value in ${off} in some mode asked` : 'which no collection here holds'}: this snapshot does not say whose it is, so the value is the one Figma stored (plugin 0.155.0 says: take the snapshot again)`;
}
const isMode = (at) => (m) => String(m || '').toLowerCase() === at.toLowerCase();
/* Whether the value stored for an alias to a variable not held here (step's `away`) is the only one: each collection it is read through
   has one mode, or is kept (`on`) in the one it was read at. */
const settled = ({ away: { modes, collection, further } }, at, on) => !!further && [...(modes === 1 ? [] : [collection]), ...further].every((c) => c && isMode(at)(on[c]));
const RETAKE = ', nor says where it leads from there (plugin 0.155.0 does: take the snapshot again)';

/** `{ value }`, with `unsaid` where a store of before plugin 0.151.0 does not say it holds in the modes asked, or `{ unread: why }`: a name no collection holds, or one the snapshot does not settle (`among`,
 *  the collections that hold it: a token, then, whose value is not known, and no word that is none; `retake`, a store
 *  taken before plugin 0.155.0 does not say all it is read through, which a new snapshot does). */
const readToken = (snapshot, name, mode, from) => follow(snapshot, name, mode, from, []);

/* readToken's reading, `via` the aliases followed to reach this name. */
function follow(snapshot, name, mode, from, via) {
  const all = Object.entries((snapshot && snapshot.collections) || {});
  const named = from === undefined ? null : [].concat(from);
  const holders = all.filter(([c, entry]) => (!named || named.includes(c)) && holds(entry, name));
  if (!holders.length) return { unread: named ? `${name}, which ${named.join(' and ')} does not hold` : `${name}, which no collection holds` };
  const byCollection = mode && typeof mode === 'object' ? mode : null;
  const askedOf = (c) => String((byCollection ? (Object.hasOwn(byCollection, c) ? byCollection[c] : byCollection.default) : mode) || '');
  let none = null, unsaid = null;
  const read = [], among = holders.map(([c]) => c);
  for (const [collection, entry] of holders) {
    const asked = askedOf(collection), values = entry.values || {}, modes = entry.modes || Object.keys(values);
    const own = modeOf(entry, asked);
    if (asked && own === undefined && !all.some(([, e]) => modeOf(e, asked) !== undefined) && !same(modes.map((m) => (values[m] || {})[name]))) {
      return { unread: `${name}, whose value differs by mode, and no collection has a mode named ${asked}`, among };
    }
    const at = own ?? baseMode(entry), one = step(snapshot, collection, at, name);
    if (one.unread) { none ||= one.unread; continue; }
    const here = JSON.stringify([collection, name]);
    if (one.blind && !via.includes(here)) unsaid ||= unsaidOf(snapshot, collection, name, one, (home, to) => { const there = follow(snapshot, to, mode, home, [...via, here]); return [there.unread || there.unsaid ? null : there.value]; });
    if (!one.to) { read.push(one.value); continue; }
    if (via.includes(here)) return { unread: `${name}, which aliases itself`, among };
    if (one.home) {
      const there = follow(snapshot, one.to, mode, one.home, [...via, here]);
      if (there.unread) return { unread: `${name}, which aliases ${there.unread}`, among, ...(there.retake && { retake: true }) };
      unsaid ||= there.unsaid;
      read.push(there.value);
      continue;
    }
    const led = one.away, isAt = isMode(at), first = led.modes === 1 || (led.collection && isAt(askedOf(led.collection)));
    if (!first || !(led.further ? led.further.every((c) => isAt(askedOf(c))) : (byCollection ? [byCollection.default, ...Object.values(byCollection)] : [mode]).every(isAt))) {
      const retake = !led.further && (first || led.modes === undefined);
      return { unread: `${name}, which aliases ${one.to}, ${one.why}${first && !led.further ? RETAKE : ''}`, among, ...(retake && { retake }) };
    }
    read.push(one.value);
  }
  if (!read.length) return { unread: none, among };
  return same(read) ? { value: read[0], ...(unsaid && { unsaid }) } : { unread: `${name}, which ${among.join(' and ')} each hold with another value, and the layer's collection is not recorded`, among };
}
const valueOf = (snapshot, name, mode, from) => readToken(snapshot, name, mode, from).value;

/** For a caller that walks a collection's own values: what `name` is in one `mode` of it, every collection sharing its axis
 *  in that mode too, any other in its default; `modes` ({ collection: mode }) governs over both, each with its own axis.
 *  One off the axis that has a mode of this name, and would give another value in it, is nobody's here to set: unread, said.
 *  `{ value }`, `{ value, unsaid }` or `{ unread: why }`, as readToken. */
function valueAt(snapshot, collection, mode, name, modes = {}) {
  const entry = ((snapshot && snapshot.collections) || {})[collection];
  if (!entry) return { unread: `${name}, which no collection ${collection} holds` };
  if (!pointed(entry, mode, name)) return step(snapshot, collection, mode, name);
  const { [collection]: _, ...others } = modes;
  const on = withAxes(snapshot, { ...others, [collection]: mode }), got = readToken(snapshot, name, on, collection);
  // (a collection of one mode is set by nobody, whatever that mode is called)
  if (got.unread || got.unsaid || !entry.aliasTo || (entry.modes || Object.keys(entry.values || {})).length < 2) return got;
  const off = Object.entries(snapshot.collections).map(([c, e]) => [c, c in on ? undefined : modeOf(e, mode), e]).filter(([, its, e]) => its !== undefined && its !== baseMode(e));
  // (each alone, then all: one may lead to another, whose mode counts only where the first is in its own)
  for (const set of off.length > 1 ? [...off.map((o) => [o]), off] : [off]) {
    if (same([got, readToken(snapshot, name, { ...on, ...Object.fromEntries(set) }, collection)].map((r) => (r.unread ? null : [r.value])))) continue;
    const [one] = set;
    return { unread: `${name}, whose value in ${mode} is another where ${set.map(([c]) => c).join(' and ')}, which ${set.length > 1 ? 'have' : 'has'} other modes beside, ${set.length > 1 ? `are in theirs of that name` : `is in its ${one[1]}`} too` };
  }
  return got;
}

/** Each way `name` of `collection` is read, over every mode of each axis it is read through (`mode`: in that one of its
 *  own), an axis once met in a mode kept in it, as a page shows it: `{ met, value, unread }`, `met` the collections crossed
 *  and their modes in order, `unread` why it is not known (beside a `value`, the one stored, in some mode not known). Its
 *  own modes are those it holds the name in: a store joins libraries, and one holds a variable only in its own modes; a
 *  collection it is led to answers for every mode. `unsaid`, as readToken: a store that does not say whose name it points to. */
function readings(snapshot, collection, name, mode, met = [], via = []) {
  const entry = ((snapshot && snapshot.collections) || {})[collection] || {}, here = JSON.stringify([collection, name, mode]), out = [];
  if (via.includes(here)) return [{ met, unread: `${name}, which aliases itself` }];
  for (const at of mode ? [mode] : entry.modes || Object.keys(entry.values || {})) {
    const one = step(snapshot, collection, at, name), now = [...met, [collection, at]];
    if (one.unread) { if (mode || via.length) out.push({ met: now, unread: one.unread }); continue; }
    const on = withAxes(snapshot, Object.fromEntries(now));
    if (one.blind) {
      const unsaid = unsaidOf(snapshot, collection, name, one, (home, to) => readings(snapshot, home, to, on[home], now, [...via, here]).map((r) => (r.unread || r.unsaid ? null : r.value)));
      out.push({ met: now, value: one.value, ...(unsaid && { unsaid }) });
      continue;
    }
    if (!one.to) { out.push({ met: now, value: one.value }); continue; }
    if (one.home) {
      for (const r of readings(snapshot, one.home, one.to, on[one.home], now, [...via, here])) out.push({ ...r, ...(r.unread && { unread: `${name}, which aliases ${r.unread}` }) });
      continue;
    }
    // (not held: the value stored is the one only where each collection it is read through has one mode, or is kept in this one)
    out.push({ met: now, value: one.value, ...(!settled(one, at, on) && { unread: `${name}, which aliases ${one.to}, ${one.why}: its other modes are not known` }) });
  }
  return out;
}

/** Every value `name` of `collection` takes (readings): `{ values, unread }`, `unread` why some are not known, or null, and
 *  `unsaid`, where it has one, why there may be others (readToken). */
function everyValue(snapshot, collection, name, mode) {
  const all = readings(snapshot, collection, name, mode);
  return { values: [...new Set(all.filter((r) => 'value' in r).map((r) => r.value))], unread: (all.find((r) => r.unread) || {}).unread || null, ...all.filter((r) => r.unsaid).slice(0, 1).map(({ unsaid }) => ({ unsaid }))[0] };
}

/** The collections of several modes `name` of `collection` is read through, in any mode of each: `{ through, unread }`, `unread` why
 *  some mode of it is not known, or null, and `unsaid` as everyValue. `held` ({ collection: mode }): those a layer sets, read in that mode alone and left out. A
 *  caller gives readToken a mode for each of `through`, and so reads it in any combination of them. */
function reachOf(snapshot, collection, name, held = {}) {
  const all = (snapshot && snapshot.collections) || {}, met = new Set(), through = new Set();
  let unread = null, unsaid = null;
  const walk = (c, n) => {
    const key = JSON.stringify([c, n]), entry = all[c] || {}, modes = entry.modes || Object.keys(entry.values || {}), pin = held[c] === undefined ? undefined : modeOf(entry, held[c]);
    if (met.has(key)) return;
    met.add(key);
    if (pin === undefined && modes.length > 1) through.add(c);
    for (const at of pin === undefined ? modes : [pin]) {
      const one = step(snapshot, c, at, n);
      if (one.home) walk(one.home, one.to);
      // (a layer's own mode of a collection moves no other of its axis, a page's does)
      else if (one.blind) unsaid = unsaidOf(snapshot, c, n, one, (home, to) => {
        const now = pin === undefined ? [[c, at]] : [], own = held[home] === undefined ? undefined : modeOf(all[home], held[home]);
        // (each it may be read through, a caller moves, and readToken says where the value stored no longer holds)
        walk(home, to);
        return readings(snapshot, home, to, own ?? withAxes(snapshot, Object.fromEntries(now))[home], now).map((r) => (r.unread || r.unsaid ? null : r.value));
      }) || unsaid;
      else if (one.away && !settled(one, at, held)) unread ||= `${name}, which aliases ${one.to}, ${one.why}: its other modes are not known`;
    }
  };
  walk(collection, name);
  return { through: [...through], unread, ...(unsaid && { unsaid }) };
}

/** One line for what readers cannot vouch for, `whys` (each an `unsaid`), or null where there is none: how many, and the first. */
const doubtNote = (whys) => { const all = [...new Set(whys)].sort(); return all.length ? `${all.length} token value(s) may not be the ones shown in their mode: ${all[0]}` : null; };
/** A reading, given back; its `unsaid`, where it has one, said for the whole run as it ends, once a token and in one line
 *  (doubtNote). For a reader that gives a value on with no output of its own to say it in. */
const vouched = (read) => {
  if (read.unsaid) { if (!doubts.size) process.once('exit', () => console.error(doubtNote(doubts))); doubts.add(read.unsaid); }
  return read;
};
const doubts = new Set();

/** What a walk of every value of a snapshot could not read, or read and cannot vouch for (`unsaid`), as one line for a tool that goes on without them, or null: how
 *  many of how many, the first one's reason, and that a new snapshot is needed where the store is too old to say. A tool that
 *  asks for some alone names them, `counts(collection, mode, name, stored)`, and says `what` they are. */
function unreadNote(snapshot, { counts = () => true, what = 'token' } = {}) {
  let of = 0, first = null, retake = false, n = 0, old = 0, doubt = null;
  for (const [collection, c] of Object.entries((snapshot && snapshot.collections) || {})) for (const [mode, held] of Object.entries(c.values || {})) for (const name of Object.keys(held || {})) {
    if (!counts(collection, mode, name, held[name])) continue;
    const r = valueAt(snapshot, collection, mode, name);
    of++;
    if (r.unsaid) { old++; doubt ||= r.unsaid; }
    if (r.unread) { n++; first ||= r.unread; retake ||= !!r.retake; }
  }
  const lost = n ? `${n} of ${of} ${what} values could not be read from this snapshot (${first})${retake ? ': the library needs a new snapshot, by plugin 0.155.0 or later' : ''}` : null;
  return [lost, old ? `${old} of ${of} ${what} values may not be the ones shown in their mode (${doubt})` : null].filter(Boolean).join('; ') || null;
}

/* Every token name in a value, however deep, a layer's own `collections` aside. */
const names = (x, out = []) => { if (typeof x === 'string') out.push(x); else if (x && typeof x === 'object') for (const [k, y] of Object.entries(x)) if (k !== 'collections') names(y, out); return out; };

/** For a caller that knows the component and not the layer: `(name) => from`, the collections the layers of the
 *  contracts it reads from (one, or one and those it places) bind that name in, as readToken takes them. Undefined
 *  where any layer binds it with no collection recorded: one layer's record never answers for another's, and readToken
 *  then reads it only where every collection agrees. */
function homesOf(...contracts) {
  const homes = new Map(); // name → its collections, or null where a layer records none
  const say = (value, cols) => { for (const n of names(value)) { const c = (cols || {})[n]; if (c === undefined) homes.set(n, null); else if (homes.get(n) !== null) homes.set(n, new Set([...(homes.get(n) || []), ...[].concat(c)])); } };
  for (const { anatomy = {}, variants = [] } of contracts.filter(Boolean)) {
    const layers = {}; // id → each scope's element: the anatomy's, and those variants add
    for (const scope of [anatomy, ...variants.map((v) => v.add || {})]) for (const [id, e] of Object.entries(scope)) { say(e, e.collections); (layers[id] ||= []).push(e.collections || {}); }
    for (const { set = {} } of variants) for (const [at, value] of Object.entries(set)) {
      const cut = at.indexOf('.'), id = at.slice(0, cut);
      if (at.slice(cut + 1) === 'collections') continue;
      say(value, Object.assign({}, ...(layers[id] || []), set[`${id}.collections`]));
    }
  }
  return (name) => (homes.get(name) ? [...homes.get(name)] : undefined);
}

module.exports = { valueOf, readToken, valueAt, withAxes, baseMode, readings, everyValue, reachOf, unreadNote, doubtNote, vouched, homesOf };
