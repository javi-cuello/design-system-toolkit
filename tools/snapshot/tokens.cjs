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

/** `{ value }`, or `{ unread: why }`: a name no collection holds, or one the snapshot does not settle (`among`,
 *  the collections that hold it: a token, then, whose value is not known, and no word that is none). */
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
  const read = [], among = holders.map(([c]) => c);
  for (const [collection, entry] of holders) {
    const asked = askedOf(collection), want = asked.toLowerCase(), values = entry.values || {}, modes = entry.modes || Object.keys(values);
    const own = modeOf(entry, want);
    if (want && own === undefined && !all.some(([, e]) => modeOf(e, want) !== undefined) && !same(modes.map((m) => (values[m] || {})[name]))) {
      return { unread: `${name}, whose value differs by mode, and no collection has a mode named ${asked}`, among };
    }
    const at = own ?? (modes.includes(entry.defaultMode) ? entry.defaultMode : modes[0]), vals = values[at] || {};
    if (!Object.hasOwn(vals, name)) continue;
    const to = ((entry.alias || {})[at] || {})[name];
    if (!to || !entry.aliasTo) { read.push(vals[name]); continue; }
    const here = JSON.stringify([collection, name]);
    if (via.includes(here)) return { unread: `${name}, which aliases itself`, among };
    // (required here: only a snapshot that records aliases by id needs it, and it brings the token build's modules)
    const { home, why } = require('../tokens/from-snapshot.mjs').aliasHome(snapshot, collection, at, name);
    if (home) {
      const there = follow(snapshot, to, mode, home, [...via, here]);
      if (there.unread) return { unread: `${name}, which aliases ${there.unread}`, among };
      read.push(there.value);
      continue;
    }
    const led = (entry.aliasTo[at] || {})[name] || {}, isAt = (m) => String(m || '').toLowerCase() === at.toLowerCase();
    const first = led.modes === 1 || (led.collection && isAt(askedOf(led.collection)));
    if (!first || !(led.further ? led.further.every((c) => isAt(askedOf(c))) : (byCollection ? [byCollection.default, ...Object.values(byCollection)] : [mode]).every(isAt))) {
      return { unread: `${name}, which aliases ${to}, ${why}${!first || led.further ? '' : ', nor says where it leads from there (plugin 0.155.0 does: take the snapshot again)'}`, among };
    }
    read.push(vals[name]);
  }
  if (!read.length) return { unread: `${name}, which has no value in that mode`, among };
  return same(read) ? { value: read[0] } : { unread: `${name}, which ${among.join(' and ')} each hold with another value, and the layer's collection is not recorded`, among };
}
const valueOf = (snapshot, name, mode, from) => readToken(snapshot, name, mode, from).value;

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

module.exports = { valueOf, readToken, homesOf };
