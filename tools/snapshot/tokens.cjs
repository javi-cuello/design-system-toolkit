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
 * The mode: the collection's own where it has the one asked (of that exact name, else the one alike but for case or by the slug code writes it under,
 * tokens/modes.cjs: a run says `dark`, the file says `Dark`), else its default mode in Figma (`defaultMode`; its first where a snapshot predates it), as a primitives
 * collection with no Light or Dark is the same in both. A mode no collection has is no mode of this file: a token whose
 * modes differ is then unread. `mode` may be an object: a mode per collection by its name (a layer's recorded `modes`,
 * `5. Responsive type: Mobile`), its `default` for every other. A walk of one collection's modes (`valueAt`, `everyValue`)
 * moves with it every collection of its axis, those sharing its set of modes (axesOf there: a theme's primitives and
 * semantics), as the sheet writes them under one attribute.
 *
 * An alias into another collection (`aliasTo`, plugin 0.151.0 on): the value stored beside it holds for the one mode it
 * was read at, and Figma takes that collection's mode from the layer (Variable.resolveForConsumer). So it is read there,
 * in the mode asked for, and on from there, in the entry aliasHome finds. Where the snapshot does not
 * hold that variable, the value stored is right where every collection of several modes it crosses is asked in the mode it
 * is stored under, whose name the plugin followed the alias by: the one led to (`modes`, 0.152.0 on) and those after it
 * (`further`, 0.155.0 on; before it which they are is not known, so every mode asked must be that one). Any other is
 * unread, as is a circle of aliases.
 *
 * A collection stored before `aliasTo` says an alias's name and not whose it is. The value stored is given, and with it
 * `unsaid`, why it may be another one in the modes asked, unless each collection that holds the name gives this same one there.
 */
const { writerOf } = require('./owns.cjs');
const holds = (entry, name) => Object.values(entry.values || {}).some((vals) => vals && Object.hasOwn(vals, name));
/* A mode's slug, the token build's (required here, as below), kept: a walk asks once per value. */
const slugs = new Map();
const slugOf = (name) => { if (!slugs.has(name)) slugs.set(name, require('../tokens/modes.cjs').slug(name) || ''); return slugs.get(name); };
/* A collection's own modes that a name asks for: the one of that exact name, else those alike but for case (`iOS`, `ios`,
 * which are two slugs) or of its slug. Two alike: neither is guessed. */
const modesNamed = (entry, asked) => {
  const modes = entry.modes || Object.keys(entry.values || {}), want = String(asked || '');
  if (!want || modes.includes(want)) return want ? [want] : [];
  const as = slugOf(want), low = want.toLowerCase();
  return modes.filter((m) => m.toLowerCase() === low || (as && slugOf(m) === as));
};
/** A collection's one mode of that name, or undefined where it has none, or two the name fits alike. */
const modeOf = (entry, asked) => {
  const found = modesNamed(entry, asked);
  return found.length === 1 ? found[0] : undefined;
};
/** The modes a pin may say: a contract writes a layer's mode as code names it, its slug, so a mode of that exact name fits it no
 *  better than another of the slug. One is the mode; of two, none is (`twoModes` says so). */
const modesPinned = (entry, pin) => (entry.modes || Object.keys(entry.values || {})).filter((m) => slugOf(m) !== '' && slugOf(m) === slugOf(String(pin)));
/** Why `name` has no value where `collection` is asked for a mode that `alike`, two of its own, fit. */
const twoModes = (name, collection, asked, alike) => `${name}, for which ${collection} has two modes ${asked} may be, ${alike.join(' and ')}`;
/** Why a pin settles no mode of a collection, whose modes it fits are `fit` (modesPinned): two, or none. */
const unsettled = (name, collection, asked, fit) => (fit.length ? twoModes(name, collection, asked, fit) : `${name}, for which ${collection} has no mode ${asked}`);
/** The mode Figma draws a collection in where nobody set one: its default, its first where a snapshot predates it. */
const baseMode = (entry) => { const modes = entry.modes || Object.keys(entry.values || {}); return modes.includes(entry.defaultMode) ? entry.defaultMode : modes[0]; };
/** Every collection in its default mode ({ collection: mode }), as a page or a layer nobody set a mode on is drawn: what a caller gives
 *  valueAt or readToken to ask a value at rest. Never the mode's name alone, which moves a collection that has one of that name off its
 *  own default. */
const atRest = (snapshot) => Object.fromEntries(Object.entries((snapshot && snapshot.collections) || {}).map(([c, entry]) => [c, baseMode(entry)]));
/* The axes of a snapshot's collections, kept for the same names and modes asked again: a walk asks once per value. */
let axesHeld = {};
const axesIn = ({ collections }) => {
  const of = JSON.stringify(Object.entries(collections).map(([n, c]) => [n, c.modes, c.remote]));
  if (axesHeld.of !== of) axesHeld = { of, axes: require('../tokens/modes.cjs').axesOfTokens({ collections }) };
  return axesHeld.axes;
};
/** A mode per collection ({ collection: mode }) and, with each, the rest of its axis in that mode, by each one's own name
 *  for it: what `modes` says of a collection governs, and of two axis mates it sets apart the later moves the rest. One
 *  with two modes that fit is given the name asked, which no reading finds a value at (step). */
function withAxes(snapshot, modes) {
  const axes = axesIn(snapshot), out = {};
  for (const [c, m] of Object.entries(modes)) for (const n of (axes.find((a) => a.names.includes(c)) || { names: [] }).names) { const own = modesNamed(snapshot.collections[n], m); if (own.length) out[n] = own.length === 1 ? own[0] : m; }
  return { ...out, ...modes };
}
/* The collections an alias of the snapshot leads to that it does not hold, by the axis key a layer's mode of one is written under
 * (its slug), kept with the snapshot's collections. */
const unheldIn = new WeakMap();
function unheld({ collections }) {
  if (!unheldIn.has(collections)) {
    const names = new Set(Object.values(collections).flatMap((c) => Object.values(c.aliasTo || {}).flatMap((of) => Object.values(of).flatMap((to) => [to.collection, ...(to.further || [])]))).filter((n) => n && !Object.hasOwn(collections, n)));
    unheldIn.set(collections, [...names].map((n) => ({ key: slugOf(n), names: [n], away: true })));
  }
  return unheldIn.get(collections);
}
/** The modes a contract sets a layer to, by collection: `set`, the mode each is in, and `lost`, each whose pin settles none
 *  ({ collection, pin, fit }, modesPinned). `pins`: [{ key, mode, in }] (rules.mjs modesAt), the later winning and `in` the one
 *  collection it is set on; or { axis key: mode }, which moves the whole axis, as an attribute in code does. */
function pinnedIn(snapshot, pins) {
  const set = {}, lost = {}, axes = [...axesIn(snapshot), ...unheld(snapshot)];
  for (const { key, mode, in: one } of Array.isArray(pins) ? pins : Object.entries(pins || {}).map(([k, m]) => ({ key: k, mode: m }))) {
    const keyed = axes.filter((a) => a.key === key), its = one && keyed.find((a) => a.names.includes(one));
    for (const { names, away } of its ? [{ ...its, names: [one] }] : keyed) for (const n of names) {
      // (a collection not held whose key another has too: which of them the pin is of is not said, so its mode is none stated)
      const fit = away ? [its || keyed.length === 1 ? mode : 'a mode not stated'] : modesPinned(snapshot.collections[n], mode);
      delete set[n]; delete lost[n];
      if (fit.length === 1) set[n] = fit[0]; else lost[n] = { collection: n, pin: mode, fit };
    }
  }
  return { set, lost: Object.values(lost) };
}
/** Why `name` of `collection` has no value under a pin of `lost` (pinnedIn): one it is read through, settled in no mode; or null. */
function lostUnder(snapshot, collection, name, lost) {
  const through = lost.length ? reachOf(snapshot, collection, name).through : [], at = lost.find((x) => x.collection === collection || through.includes(x.collection));
  return at ? unsettled(name, at.collection, at.pin, at.fit) : null;
}
/** readToken for a layer a contract sets to modes of its own (`pins`), every other collection asked for `mode`. */
function readPinned(snapshot, name, mode, pins, from) {
  if (!pins || (Array.isArray(pins) && !pins.length) || !snapshot || !snapshot.collections) return readToken(snapshot, name, mode, from);
  const { set, lost } = pinnedIn(snapshot, pins), named = from === undefined ? null : [].concat(from);
  const among = Object.keys(snapshot.collections).filter((c) => (!named || named.includes(c)) && holds(snapshot.collections[c], name)), why = among.map((c) => lostUnder(snapshot, c, name, lost)).find(Boolean);
  return why ? { unread: why, among } : readToken(snapshot, name, { ...set, default: mode }, from);
}
const same = (values) => values.every((v) => JSON.stringify(v) === JSON.stringify(values[0]));

/** The collection that holds the variable an alias of the collection `from` (its variable `name`, in `mode`) leads to,
 *  { home }, by the ids the snapshot records (`aliasTo`, 0.151.0), or { why } this store does not hold it. null: `from`
 *  records no target at all, an older snapshot's, and only the alias's name is left to read. A store joins several files:
 *  another library's id carries its key and is one everywhere; a file's own (`VariableCollectionId:1:2`) repeats from file
 *  to file, so it is read with the name recorded beside it and the file that wrote it. */
function aliasHome(tokens, from, mode, name) {
  const cols = tokens.collections || {}, c = cols[from];
  if (!c.aliasTo) return null;
  const to = ((c.alias || {})[mode] || {})[name], led = (c.aliasTo[mode] || {})[name];
  if (!led) return { why: 'whose collection this snapshot does not record, though it records others' };
  const id = led.collectionId, said = led.collection || id;
  const far = (/^VariableCollectionId:([^/]+)\//.exec(id) || [])[1], key = (/^VariableID:([^/]+)\//.exec(led.id) || [])[1];
  const byId = ([, x]) => x.id === id || (x.copies || []).includes(id), kept = ([, x]) => (x.keys || {})[to];
  const entries = id ? Object.entries(cols).filter((e) => byId(e) || (far ? e[1].key === far : false)).filter(([n]) => far || !led.collection || n === led.collection) : [];
  const holding = entries.filter(([, x]) => (x.modes || []).some((m) => ((x.values || {})[m] || {})[to] !== undefined));
  if (!holding.length) return { why: `whose collection (${said}) this snapshot holds no ${entries.length ? 'such variable' : 'entry'} of` };
  // (two libraries' collections joined under one name keep one variable of each name: another library's id carries its
  // variable's key, which says whether the one kept is the one aliased)
  const same = key ? holding.filter((e) => kept(e) === key) : [], open = key ? holding.filter((e) => !kept(e)) : holding;
  if (same.length) return { home: (same.find(byId) || same.find(([, x]) => !x.remote) || same[0])[0] };
  if (!open.length) return { why: `another library's than the one ${holding[0][0]} holds` };
  if (open.length > 1) return { why: `whose collection this snapshot does not settle: which of ${open.map(([n]) => n).join(' and ')} it is` };
  const [home] = open[0], sources = (tokens._meta || {}).sources || {}, wrote = writerOf(sources, 'collections', from), holds = writerOf(sources, 'collections', home);
  if (far || home === from || Object.keys(sources).length < 2 || (wrote && wrote === holds)) return { home };
  return { why: wrote && holds ? `another file's than the one ${home} holds` : `whose file this snapshot does not settle: which file's ${home} it holds (take each file's again)` };
}
/* Whether the value `collection` stores for a name in `mode` is an alias's. */
const pointed = (entry, mode, name) => !!(entry && ((entry.alias || {})[mode] || {})[name]);
/* One step of every reading here, what `collection` states for `name` in its mode `at`: `{ value }`, stated there; `{ home,
   to }`, an alias to read there; `{ away, to, why, value }`, an alias to a variable the snapshot does not hold, `value` the
   one stored and `away` what aliasTo says of it; `{ value, blind }`, one stored before `aliasTo`, `blind` the name it points
   to; `{ unread }`, no value. */
function step(snapshot, collection, at, name) {
  const entry = snapshot.collections[collection], vals = (entry.values || {})[at] || {};
  if (!Object.hasOwn(vals, name)) { const alike = modesNamed(entry, at); return { unread: alike.length > 1 ? twoModes(name, collection, at, alike) : `${name}, which has no value in ${collection}'s ${at}` }; }
  if (!pointed(entry, at, name)) return { value: vals[name] };
  if (!entry.aliasTo) return { value: vals[name], blind: entry.alias[at][name] };
  const { home, why } = aliasHome(snapshot, collection, at, name), to = entry.alias[at][name];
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
const isMode = (at) => (m) => String(m || '') === at || (!!m && slugOf(String(m)) !== '' && slugOf(String(m)) === slugOf(at));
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
    const own = modeOf(entry, asked), alike = own === undefined ? modesNamed(entry, asked) : [];
    if (alike.length) return { unread: twoModes(name, collection, asked, alike), among };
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
  const off = Object.entries(snapshot.collections).flatMap(([c, e]) => (c in on ? [] : modesNamed(e, mode)).filter((its) => its !== baseMode(e)).map((its) => [c, its]));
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

/** For a caller that writes a value out where no reference can stand: what `name` of `collection` is with `from`, [collection,
 *  mode], in its mode, that one's axis with it. `{ value }` where it is one in every mode of the rest; else the one with each
 *  other axis in its mode of the same name (`byName`), or, where it has none, its default (`moves`, why that is one of several);
 *  `unsaid`, as readToken; `{ unread }`, why it is not known, or that it is several and none is in those modes. */
function valueUnder(snapshot, collection, name, [from, mode]) {
  const all = readings(snapshot, collection, name, withAxes(snapshot, { [from]: mode })[collection], from === collection ? [] : [[from, mode]]);
  const lost = all.find((r) => r.unread);
  if (lost || !all.length) return { unread: lost ? lost.unread : `${name}, which ${collection} does not hold` };
  // (each axis is free where it is first met: the rest of it is kept in that mode)
  const free = ({ met }) => met.filter(([c], i) => (snapshot.collections[c].modes || []).length > 1 && !(c in withAxes(snapshot, Object.fromEntries([[from, mode], ...met.slice(0, i)]))));
  const alike = same(all.map((r) => r.value)), torn = alike ? null : all.flatMap(free).map(([c]) => [c, modesNamed(snapshot.collections[c], mode)]).find(([, two]) => two.length > 1);
  if (torn) return { unread: twoModes(name, torn[0], mode, torn[1]) };
  const one = alike ? null : all.find((r) => free(r).every(([c, m]) => m === (modeOf(snapshot.collections[c], mode) ?? baseMode(snapshot.collections[c]))));
  if (!alike && !one) return { unread: `${name}, which is ${[...new Set(all.map((r) => (r.value && typeof r.value === 'object' ? JSON.stringify(r.value) : r.value)))].join(' or ')} by the modes it is read through, and none of them is ${mode} or a default` };
  const { value, unsaid } = one || all.find((r) => r.unsaid) || all[0], off = one ? free(one).filter(([c]) => modeOf(snapshot.collections[c], mode) === undefined) : [];
  return { value, ...(unsaid && { unsaid }), ...(one && { byName: true }), ...(off.length && { moves: `${name} is this in ${off.map(([c, m]) => `${c}'s ${m}`).join(' and ')} and another in another mode of it` }) };
}

/** Every value `name` of `collection` takes (readings): `{ values, unread }`, `unread` why some are not known, or null, and
 *  `unsaid`, where it has one, why there may be others (readToken). */
function everyValue(snapshot, collection, name, mode) {
  const all = readings(snapshot, collection, name, mode);
  return { values: [...new Set(all.filter((r) => 'value' in r).map((r) => r.value))], unread: (all.find((r) => r.unread) || {}).unread || null, ...all.filter((r) => r.unsaid).slice(0, 1).map(({ unsaid }) => ({ unsaid }))[0] };
}

/** What an opacity variable's number is divided by to be CSS's, asked by name, as the build answers it (tokens/dtcg.js isPercent,
 *  opacityScale): 100 for one scoped to opacity; of the others among `names`, one scale, 100 where any is over 1 in any mode it
 *  is read through, in whichever collection holds it, else 1. */
function opacityDivisor(snapshot, names) {
  const { isPercent, opacityScale } = require('../tokens/dtcg.js'), all = (snapshot && snapshot.collections) || {};
  const scoped = (n) => Object.values(all).some((c) => isPercent({ scopes: ((c && c.scopes) || {})[n] }));
  const by = opacityScale(names.filter((n) => !scoped(n)).flatMap((n) => Object.keys(all).flatMap((c) => everyValue(snapshot, c, n).values)));
  return (name) => (scoped(name) ? 100 : by);
}

/** The collections of several modes `name` of `collection` is read through, in any mode of each: `{ through, unread }`, `unread` why
 *  some mode of it is not known, or null, `unsaid` as everyValue, and `gone` where that is for a name no collection here holds. `held` ({ collection: mode }): those a layer sets, read in that mode alone and left out. A
 *  caller gives readToken a mode for each of `through`, and so reads it in any combination of them. */
function reachOf(snapshot, collection, name, held = {}) {
  const all = (snapshot && snapshot.collections) || {}, met = new Set(), through = new Set();
  let unread = null, unsaid = null, gone = false;
  const walk = (c, n) => {
    const key = JSON.stringify([c, n]), entry = all[c] || {}, modes = entry.modes || Object.keys(entry.values || {}), pin = held[c] === undefined ? undefined : modeOf(entry, held[c]);
    if (met.has(key)) return;
    met.add(key);
    if (pin === undefined && modes.length > 1) through.add(c);
    for (const at of pin === undefined ? modes : [pin]) {
      const one = step(snapshot, c, at, n);
      if (one.home) walk(one.home, one.to);
      // (a layer's own mode of a collection moves no other of its axis, a page's does)
      else if (one.blind) gone ||= !Object.values(all).some((e) => holds(e, one.blind)), unsaid = unsaidOf(snapshot, c, n, one, (home, to) => {
        const now = pin === undefined ? [[c, at]] : [], own = held[home] === undefined ? undefined : modeOf(all[home], held[home]);
        // (each it may be read through, a caller moves, and readToken says where the value stored no longer holds)
        walk(home, to);
        return readings(snapshot, home, to, own ?? withAxes(snapshot, Object.fromEntries(now))[home], now).map((r) => (r.unread || r.unsaid ? null : r.value));
      }) || unsaid;
      else if (one.away && !settled(one, at, held)) unread ||= `${name}, which aliases ${one.to}, ${one.why}: its other modes are not known`;
    }
  };
  walk(collection, name);
  return { through: [...through], unread, ...(unsaid && { unsaid }), ...(gone && { gone }) };
}

/** One line for what readers cannot vouch for, `whys` (each an `unsaid`), or null where there is none: how many, and the first. */
const doubtNote = (whys) => { const all = [...new Set(whys)].sort(); return all.length ? `${all.length} token value(s) are not known, or may not be the ones shown in their mode: ${all[0]}` : null; };
/** A reading, given back; its `unsaid`, where it has one, said for the whole run as it ends, once a token and in one line
 *  (doubtNote). For a reader that gives a value on with no output of its own to say it in. */
const vouched = (read) => {
  if (read.unsaid) { if (!doubts.size) process.once('exit', () => console.error(doubtNote(doubts))); doubts.add(read.unsaid); }
  return read;
};
const doubts = new Set();
/** The same for a reader that drops one not known (`unread`) as well, with no gap of its own to say it in. */
const told = (read) => { vouched({ unsaid: read.unread || read.unsaid }); return read; };

/** What a walk of every value of a snapshot could not read, or read and cannot vouch for (`unsaid`), as one line for a tool that goes on without them, or null: how
 *  many of how many, the first one's reason, and that a new snapshot is needed where the store is too old to say. A tool that
 *  asks for some alone names them, `counts(collection, mode, name, stored)`, and says `what` they are; one that reads each at rest hands in
 *  `modes` as it does to valueAt. */
function unreadNote(snapshot, { counts = null, what = 'token', modes = {} } = {}) {
  let of = 0, first = null, retake = false, n = 0, old = 0, doubt = null;
  for (const [collection, c] of Object.entries((snapshot && snapshot.collections) || {})) for (const [mode, held] of Object.entries(c.values || {})) for (const name of Object.keys(held || {})) {
    if (counts && !counts(collection, mode, name, held[name])) continue;
    // (a mode that is not its collection's own default moves the rest of its axis with it, as a theme does: ships.mjs themesOf)
    const r = valueAt(snapshot, collection, mode, name, mode === baseMode(c) ? modes : { ...modes, ...withAxes(snapshot, { [collection]: mode }) });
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

module.exports = { aliasHome, modeOf, modesNamed, modesPinned, pinnedIn, lostUnder, readPinned, twoModes, unsettled, opacityDivisor, valueOf, readToken, valueAt, valueUnder, withAxes, baseMode, atRest, readings, everyValue, reachOf, unreadNote, doubtNote, vouched, told, homesOf };
