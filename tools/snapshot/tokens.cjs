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
 * The mode: the collection's own where it has the one asked (matched without case: a run says `dark`, the file says
 * `Dark`), else its default mode in Figma (`defaultMode`; its first where a snapshot predates it), as a primitives
 * collection with no Light or Dark is the same in both. A mode no collection has is no mode of this file: a token whose
 * modes differ is then unread. `mode` may be an object: a mode per collection by its name (a layer's recorded `modes`,
 * `5. Responsive type: Mobile`), its `default` for every other.
 *
 * An alias into another collection (`aliasTo`, plugin 0.151.0 on): the value stored beside it holds for the one mode it
 * was read at, and Figma takes that collection's mode from the layer (Variable.resolveForConsumer). So it is read there,
 * in the mode asked for, and on from there, in the entry from-snapshot.mjs aliasHome finds. Where the snapshot does not
 * hold that variable, the value stored is right where every collection of several modes it crosses is asked in the mode it
 * is stored under, whose name the plugin followed the alias by: the one led to (`modes`, 0.152.0 on) and those after it
 * (`further`, 0.155.0 on; before it which they are is not known, so every mode asked must be that one). Any other is
 * unread, as is a circle of aliases. A collection stored before `aliasTo` gives the stored value.
 */
const holds = (entry, name) => Object.values(entry.values || {}).some((vals) => vals && Object.hasOwn(vals, name));
const same = (values) => values.every((v) => JSON.stringify(v) === JSON.stringify(values[0]));

/* Whether the value `collection` stores for a name in `mode` is an alias's, read where it points: a collection stored before
   `aliasTo` gives the stored value. */
const pointed = (entry, mode, name) => !!(entry && entry.aliasTo && ((entry.alias || {})[mode] || {})[name]);
/* One step of every reading here, what `collection` states for `name` in its mode `at`: `{ value }`, stated there; `{ home,
   to }`, an alias to read there; `{ away, to, why, value }`, an alias to a variable the snapshot does not hold, `value` the
   one stored and `away` what aliasTo says of it; `{ unread }`, no value. */
function step(snapshot, collection, at, name) {
  const entry = snapshot.collections[collection], vals = (entry.values || {})[at] || {};
  if (!Object.hasOwn(vals, name)) return { unread: `${name}, which has no value in ${collection}'s ${at}` };
  if (!pointed(entry, at, name)) return { value: vals[name] };
  // (required here: only a snapshot that records aliases by id needs it, and it brings the token build's modules)
  const { home, why } = require('../tokens/from-snapshot.mjs').aliasHome(snapshot, collection, at, name), to = entry.alias[at][name];
  return home ? { home, to } : { away: (entry.aliasTo[at] || {})[name] || {}, to, why, value: vals[name] };
}
const RETAKE = ', nor says where it leads from there (plugin 0.155.0 does: take the snapshot again)';

/** `{ value }`, or `{ unread: why }`: a name no collection holds, or one the snapshot does not settle (`among`,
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
  const modeOf = (entry, want) => (entry.modes || Object.keys(entry.values || {})).find((m) => m.toLowerCase() === want);
  const askedOf = (c) => String((byCollection ? (Object.hasOwn(byCollection, c) ? byCollection[c] : byCollection.default) : mode) || '');
  let none = null;
  const read = [], among = holders.map(([c]) => c);
  for (const [collection, entry] of holders) {
    const asked = askedOf(collection), want = asked.toLowerCase(), values = entry.values || {}, modes = entry.modes || Object.keys(values);
    const own = modeOf(entry, want);
    if (want && own === undefined && !all.some(([, e]) => modeOf(e, want) !== undefined) && !same(modes.map((m) => (values[m] || {})[name]))) {
      return { unread: `${name}, whose value differs by mode, and no collection has a mode named ${asked}`, among };
    }
    const at = own ?? (modes.includes(entry.defaultMode) ? entry.defaultMode : modes[0]), one = step(snapshot, collection, at, name);
    if (one.unread) { none ||= one.unread; continue; }
    if (!one.to) { read.push(one.value); continue; }
    const here = JSON.stringify([collection, name]);
    if (via.includes(here)) return { unread: `${name}, which aliases itself`, among };
    if (one.home) {
      const there = follow(snapshot, one.to, mode, one.home, [...via, here]);
      if (there.unread) return { unread: `${name}, which aliases ${there.unread}`, among, ...(there.retake && { retake: true }) };
      read.push(there.value);
      continue;
    }
    const led = one.away, isAt = (m) => String(m || '').toLowerCase() === at.toLowerCase();
    const first = led.modes === 1 || (led.collection && isAt(askedOf(led.collection)));
    if (!first || !(led.further ? led.further.every((c) => isAt(askedOf(c))) : (byCollection ? [byCollection.default, ...Object.values(byCollection)] : [mode]).every(isAt))) {
      const retake = !led.further && (first || led.modes === undefined);
      return { unread: `${name}, which aliases ${one.to}, ${one.why}${first && !led.further ? RETAKE : ''}`, among, ...(retake && { retake }) };
    }
    read.push(one.value);
  }
  if (!read.length) return { unread: none, among };
  return same(read) ? { value: read[0] } : { unread: `${name}, which ${among.join(' and ')} each hold with another value, and the layer's collection is not recorded`, among };
}
const valueOf = (snapshot, name, mode, from) => readToken(snapshot, name, mode, from).value;

/** For a caller that walks a collection's own values: what `name` is in one `mode` of it, every other collection in the
 *  mode `modes` gives it ({ collection: mode }), else its default. `{ value }` or `{ unread: why }`, as readToken. */
function valueAt(snapshot, collection, mode, name, modes = {}) {
  const entry = ((snapshot && snapshot.collections) || {})[collection];
  if (!entry) return { unread: `${name}, which no collection ${collection} holds` };
  return pointed(entry, mode, name) ? readToken(snapshot, name, { ...modes, [collection]: mode }, collection) : step(snapshot, collection, mode, name);
}

/** Every value `name` of `collection` takes, in every mode of each collection it is read through (`mode`: in that one of
 *  its own): `{ values, unread }`, `unread` why some are not known, or null. Its own modes are those it holds the name in: a
 *  store joins libraries, and one holds a variable only in its own modes; a collection it is led to answers for every mode. */
function everyValue(snapshot, collection, name, mode, via = []) {
  const entry = ((snapshot && snapshot.collections) || {})[collection] || {}, values = [], here = JSON.stringify([collection, name, mode]);
  let unread = via.includes(here) ? `${name}, which aliases itself` : null;
  for (const at of unread ? [] : mode ? [mode] : entry.modes || Object.keys(entry.values || {})) {
    const one = step(snapshot, collection, at, name);
    if (one.unread) { if (mode || via.length) unread ||= one.unread; continue; }
    if (one.home) {
      const got = everyValue(snapshot, one.home, one.to, one.home === collection ? at : undefined, [...via, here]);
      values.push(...got.values);
      if (got.unread) unread ||= `${name}, which aliases ${got.unread}`;
      continue;
    }
    // (not held: the one value stored is all of them only where nothing it is read through has a second mode)
    values.push(one.value);
    if (one.away && !(one.away.modes === 1 && one.away.further && !one.away.further.length)) unread ||= `${name}, which aliases ${one.to}, ${one.why}: its other modes are not known`;
  }
  return { values: [...new Set(values)], unread };
}

/** `name` of `collection` by mode, its own and any other collection's that moves the value, each read as a page in that mode
 *  reads it: `{ values: { mode: value }, unread: { mode: why } }`. */
function valuesByMode(snapshot, collection, name) {
  const all = (snapshot && snapshot.collections) || {}, entry = all[collection] || {}, own = entry.modes || Object.keys(entry.values || {});
  const led = own.some((m) => pointed(entry, m, name)), values = {}, unread = {};
  for (const c of led ? new Set([entry, ...Object.values(all)]) : [entry]) {
    const read = (c === entry ? own : c.modes || []).map((m) => [m, led ? readToken(snapshot, name, m, collection) : valueAt(snapshot, collection, m, name)]);
    if (c !== entry && same(read.map(([, r]) => (r.unread ? null : [r.value])))) continue;
    for (const [m, r] of read) if (r.unread) unread[m] = r.unread; else values[m] = r.value;
  }
  // (two collections with a mode of one name: read in that mode by both, the same answer)
  return { values, unread };
}

/** What a walk of every value of a snapshot could not read, as one line for a tool that goes on without them, or null: how
 *  many of how many, the first one's reason, and that a new snapshot is needed where the store is too old to say. */
function unreadNote(snapshot) {
  let of = 0, first = null, retake = false, n = 0;
  for (const [collection, c] of Object.entries((snapshot && snapshot.collections) || {})) for (const [mode, held] of Object.entries(c.values || {})) for (const name of Object.keys(held || {})) {
    const r = valueAt(snapshot, collection, mode, name);
    of++;
    if (r.unread) { n++; first ||= r.unread; retake ||= !!r.retake; }
  }
  return n ? `${n} of ${of} token values could not be read from this snapshot (${first})${retake ? ': the library needs a new snapshot, by plugin 0.155.0 or later' : ''}` : null;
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

module.exports = { valueOf, readToken, valueAt, everyValue, valuesByMode, unreadNote, homesOf };
