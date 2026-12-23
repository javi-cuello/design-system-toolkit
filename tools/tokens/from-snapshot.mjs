#!/usr/bin/env node
/*
 * A stored snapshot's tokens file → DTCG token files, with no Figma open.
 *
 *   node tools/tokens/from-snapshot.mjs <tokens.json | downloaded snapshot.json> <out-dir>
 *
 * Checks that every reference resolves inside each resolution (refusing to
 * write otherwise), writes the collection folders and `tokens.resolver.json`
 * (DTCG Resolver Module 2025.10, which replaced the house manifest.json), then the
 * TypeScript modules (generate-ts, into <out-dir>/dist/ts) and checks them
 * (verify-ts). This is
 * the export's one refresh: a live refresh server was retired in 2.5.0 because
 * it read the library a second time, beside the snapshot every other output
 * reads.
 *
 * The snapshot plugin already read the file; reading it again through the
 * bridge to export tokens was a second reader of the same variables. This
 * converts what the snapshot holds into the shape dtcg.js takes and writes the
 * DTCG files, resolver included. dtcg.js stays the one converter, and its tests stay the gate.
 *
 * What the snapshot records differently, and how each is recovered:
 *  - values arrive resolved, with each alias's first hop by name only; the
 *    collection an alias points into is found by looking the name up, so a
 *    semantic token stays a reference to its primitive;
 *  - colours arrive as CSS strings (`#202020`, `rgb(32 32 32 / 0.116)`) and are
 *    parsed back into channels;
 *  - text styles and shadow layers carry their bindings as `bound` (plugin
 *    0.24.0 and 0.25.0); a snapshot older than that is refused.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const HERE = dirname(fileURLToPath(import.meta.url));
const DTCG = require('./dtcg.js');
const { oldestRelease, versionLess } = require('../snapshot/spec.cjs');

/** `#rrggbb`, `#rrggbbaa`, `rgb(r g b / a)`, `rgba(r, g, b, a)` → Figma's
 *  `{r,g,b,a}` in 0–1. Named for its OUTPUT: `design-code-parity`'s
 *  `parseColour` reads the same spellings and returns `[r,g,b,a]` with r in
 *  0–255, and the two sat under one name until the shared-jobs check pointed
 *  at the toolkit itself and found three. A skill may not call another
 *  skill's scripts, so `figma-doc-generator` carries its own copy of this by
 *  design; what was wrong was the name, not the second copy. */
export function figmaRgba(s) {
  const str = String(s).trim();
  let m = str.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (m) {
    const n = parseInt(m[1], 16);
    return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255, a: m[2] ? parseInt(m[2], 16) / 255 : 1 };
  }
  m = str.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+%?))?\s*\)$/i);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a };
  }
  return null;
}
const isColour = (v) => typeof v === 'string' && figmaRgba(v) !== null;

/** A variable's value made of a colour and an opacity (Figma's VariableComposedColor), as the snapshot keeps it. */
export const isComposed = (v) => !!v && typeof v === 'object' && 'color' in v && 'opacity' in v;
/** The collection that holds the variable a stored value names, { home }, or { why } it is not known: a composed colour's
 *  part ({ variable, collection }), or a style's or an effect layer's binding ({ name, collection, key }).
 *  A binding's key is its variable's own and settles it, whatever release wrote its name. With none, the collection is
 *  named as its entry is (code.js entryName) from 0.148.1 for a part and 0.148.2 for a binding; before, by its own name,
 *  which another library's, stored as `<name> (remote)`, was given too. That entry keeps no name another collection holds
 *  (code.js collectTokens), so where it is stored the plain name proves neither. One left with no name is not stored at
 *  all, and nothing in the tokens says it was there: a plain name is then read as the local one's. */
export function partHome(tokens, { variable, name = variable, collection, id, key }) {
  const cols = tokens.collections || {}, keyOf = (n) => ((cols[n] || {}).keys || {})[name];
  const homes = Object.keys(cols).filter((n) => Object.values(cols[n].values || {}).some((vals) => vals && vals[name] !== undefined));
  if (name && key) {
    // (an extended collection holds its parent's variables, under their keys: the one stated)
    const own = homes.filter((n) => keyOf(n) === key);
    if (own.length === 1 || own.includes(collection)) return { home: own.includes(collection) ? collection : own[0] };
    if (own.length) return { why: `${name}, which ${own.join(' and ')} both hold` };
  }
  if (!name || !collection) return { why: `${name || id || 'a part'}, whose collection is not stated` };
  const release = oldestRelease(tokens), old = !release || versionLess(release, variable === undefined ? '0.148.2' : '0.148.1'), apart = `${collection} (remote)`;
  // (a key a collection holds that name under, not the binding's: another variable of the name)
  const could = (n) => homes.includes(n) && !(key && keyOf(n)), at = could(collection), far = old && could(apart);
  if (at && old && cols[apart]) return { why: `${name}, which ${far ? `${collection} and ${apart} both hold` : `${collection} holds and ${apart} may have held`}, and an older snapshot does not tell apart: retake it` };
  if (at || far) return { home: at ? collection : apart };
  return { why: homes.includes(collection) ? `another library's ${name}, not the one ${collection} holds` : `${name}, which ${collection} does not hold` };
}
/** The collection that holds the variable an alias of the collection `from` (its variable `name`, in `mode`) leads to,
 *  { home }, by the ids the snapshot records (`aliasTo`, 0.151.0), or { why } this store does not hold it. null: `from`
 *  records no target at all, an older snapshot's, and only the alias's name is left to read. A store joins several files:
 *  another library's id carries its key and is one everywhere; a file's own (`VariableCollectionId:1:2`) repeats from file
 *  to file, so it is read with the name recorded beside it and the file that wrote it. */
export function aliasHome(tokens, from, mode, name) {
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
  const [home] = open[0], wrote = writerOf(tokens, from), holds = writerOf(tokens, home);
  if (far || home === from || Object.keys((tokens._meta || {}).sources || {}).length < 2 || (wrote && wrote === holds)) return { home };
  return { why: wrote && holds ? `another file's than the one ${home} holds` : `whose file this snapshot does not settle: which file's ${home} it holds (take each file's again)` };
}
/* The file whose collection the store shows under a name, by the store's own rule (tools/snapshot/store.cjs mergeTokens):
   of the files that own one of that name and whose copy is not kept apart (`shared`), the one written last (`seq`).
   undefined where the store names none, or two written before it counted. */
function writerOf(tokens, name) {
  const apart = (((tokens.shared || {}).collections || {})[name]) || {};
  const own = Object.entries((tokens._meta || {}).sources || {}).filter(([f, s]) => ((s.owns || {}).collections || []).includes(name) && !apart[f]);
  const top = Math.max(0, ...own.map(([, s]) => s.seq || 0)), last = own.filter(([, s]) => (s.seq || 0) === top);
  return last.length === 1 ? last[0][0] : undefined;
}
/** A colour at an opacity, a percentage (developers.figma.com VariableValue), as Figma's {r,g,b,a}, or { gap }: how an
 *  opacity meets a colour's own alpha is not stated. */
export function atOpacity(colour, opacity) {
  if (!isColour(colour) || figmaRgba(colour).a < 1) return { gap: `${typeof colour === 'object' ? JSON.stringify(colour) : colour} no opaque colour to give one opacity` };
  return typeof opacity === 'number' && opacity >= 0 && opacity <= 100 ? { ...figmaRgba(colour), a: opacity / 100 } : { gap: `${typeof opacity === 'object' ? JSON.stringify(opacity) : opacity} no percentage` };
}

/* Whether a variable's gap in a mode of its collection is another library's mode, joined by the snapshot under the
   collection's name (the plugin joins two remote collections of one name: a mode both have holds both sides' variables,
   a mode only one side has only that side's). Figma gives every variable of a collection a value in every mode of it,
   so where some variable of the collection has a value in the mode and in every mode this one has a value in, the mode
   is this variable's own collection's and the gap a gap; where none does, the mode is the other side's. */
export function otherSide(c, name, mode) {
  if (!c.remote) return false;
  const values = c.values || {}, has = (n, m) => (values[m] || {})[n] !== undefined;
  const own = c.modes.filter((m) => has(name, m));
  if (!own.length || own.includes(mode)) return false;
  const names = new Set(c.modes.flatMap((m) => Object.keys(values[m] || {})));
  return ![...names].some((n) => n !== name && has(n, mode) && own.every((m) => has(n, m)));
}

/** The snapshot's tokens → the shape dtcg.js's buildFiles takes. */
export function toDtcgSnapshot(t) {
  const collections = Object.entries(t.collections || {});
  // Which collection defines a name, for an alias a snapshot before 0.151.0 recorded by name only (aliasAt).
  // A name can live in two collections (a semantic `Colour/Primary` over a
  // primitive of the same name); an alias never points at itself, so prefer a
  // collection other than the aliasing variable's own.
  // Another library's variable (a collection sent `remote`) whose name a local variable holds, in the same modes at the
  // same values, is that one, as a remote collection or text style is: a copy, left out and reported (`deduped`). One
  // that differs is a token of its own, which the build writes with its collection (build-tokens sharedNames,
  // code-standard rule 52), and the snapshot records which a layer binds (plugin 0.96.0, `collections`).
  // (and between two other libraries' collections, an older copy of a foundations library beside its new one, the
  // first in the store's order holds the name)
  // (the listed modes alone, not owns.cjs namesOf's every one: only they are written, so a name held in none of them can
  // hold no property, clash with none and be no alias's target; what the others hold is named in `gaps`)
  const namesOf = (c) => new Set(c.modes.flatMap((m) => Object.keys((c.values || {})[m] || {})));
  // (names compared as the custom property CSS writes, the collection dropped (build-tokens nameOf): `🌮 Font
  // Weight/Bold` and `Font Weight/Bold` are one property, and so are `a - b/c` and `a/b/c` within one collection)
  const css = (n) => n.split('/').map(DTCG.slug).filter(Boolean).join('-');
  const holder = new Map();
  for (const [cname, c] of [...collections.filter(([, x]) => !x.remote), ...collections.filter(([, x]) => x.remote)])
    for (const n of namesOf(c)) if (!holder.has(css(n))) holder.set(css(n), `${cname}\u0000${n}`);
  // (a variable's values mode by mode, an alias as the property it names: what two copies must share; `🌮 Font
  // Weight/Bold` and `Font Weight/Bold` are one alias)
  const aliasOf = (c, m, name) => { const a = ((c.alias || {})[m] || {})[name]; return a == null ? null : css(a); };
  // (each mode as the build names it, the file it writes (dtcg.js fileName: a collection's one mode `value`, else its
  // slug), as build-tokens sharedNames compares two collections: a one-mode `Mode 1` and another's `Value` are one)
  const modeKey = (c, m) => (c.modes.length === 1 ? 'value' : DTCG.slug(m));
  const valuesOf = (c, name) => JSON.stringify(c.modes.filter((m) => ((c.values || {})[m] || {})[name] !== undefined)
    .map((m) => [modeKey(c, m), c.values[m][name], aliasOf(c, m, name)]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)));
  const byCollection = new Map(collections);
  const copyOf = (cname, c, name) => {
    const h = holder.get(css(name));
    if (!c.remote || !h || h === `${cname}\u0000${name}`) return null;
    const [hc, hn] = h.split('\u0000');
    if (hc === cname) return null;
    return valuesOf(byCollection.get(hc), hn) === valuesOf(c, name) ? hc : null;
  };
  // Two names of one property in one collection (`🌮 Weight/Bold` and `Weight/Bold`, `a - b/c` and `a/b/c`) are one
  // token where they hold the same values in the same modes, as two collections' are (code-standard rule 52): the
  // first written, the other left out and said with it. At other values they have no collection to tell them apart,
  // two paths sharing a name, which writeDtcg refuses, never one dropped as a third collection's copy and the other
  // written. Where every one is an exact copy of the collection holding the property, nothing of theirs is written.
  const isCopy = (cname, c, name) => copyOf(cname, c, name) !== null;
  const sibling = new Map(), clashes = [];
  for (const [cname, c] of collections) {
    const byKey = new Map();
    for (const n of namesOf(c)) byKey.set(css(n), [...(byKey.get(css(n)) || []), n]);
    for (const [k, names] of byKey) {
      if (names.length < 2 || names.every((n) => isCopy(cname, c, n))) continue;
      if (names.every((n) => valuesOf(c, n) === valuesOf(c, names[0]))) for (const n of names.slice(1)) sibling.set(`${cname}\u0000${n}`, names[0]);
      else clashes.push({ collection: cname, names, property: `--${k}` });
    }
  }
  const shadowed = (cname, c, name) => isCopy(cname, c, name) || sibling.has(`${cname}\u0000${name}`);
  const deduped = [];
  for (const [cname, c] of collections) for (const n of namesOf(c)) {
    const hc = copyOf(cname, c, n);
    if (hc !== null) deduped.push({ name: `${cname}/${n}`, collection: cname, variable: n, holder: hc, holderName: holder.get(css(n)).split('\u0000')[1], reason: `a copy of ${hc}'s, the same in every mode` });
    const kept = sibling.get(`${cname}\u0000${n}`);
    if (kept !== undefined) deduped.push({ name: `${cname}/${n}`, collection: cname, variable: n, holder: cname, holderName: kept, reason: `one token with ${kept} in ${cname}, the same in every mode` });
  }
  const homes = new Map();
  for (const [cname, c] of collections) {
    for (const mode of c.modes) for (const name of Object.keys((c.values || {})[mode] || {})) {
      if (shadowed(cname, c, name)) continue;
      if (!homes.has(name)) homes.set(name, []);
      if (!homes.get(name).includes(cname)) homes.get(name).push(cname);
    }
  }
  // a reference to a variable left out for its name is to the one that holds the name (`🌮 Font Weight/Bold` → the local
  // `Font Weight/Bold`): an alias, a text style's or an effect's binding
  const held = (n) => (n == null || homes.has(n) ? n : (holder.get(css(n)) || '').split('\u0000')[1] || n);
  // (another library's variable aliases one of its own library, never this file's: a remote collection first, its own
  // where it holds the name)
  const remoteCol = (n) => !!(byCollection.get(n) || {}).remote;
  const homeOf = (alias, from, name) => {
    const list = homes.get(alias) || [];
    if (remoteCol(from)) { const own = list.filter(remoteCol); if (alias !== name && own.includes(from)) return from; if (own.find((c) => c !== from)) return own.find((c) => c !== from); }
    return list.find((c) => c !== from) || (alias !== name ? list[0] : undefined);
  };
  /* The variable an alias leads to, as the build names it: { alias, at }, `at` its collection, null where it can be no
     reference, with `lost` saying why. The snapshot records its collection and the mode it was read at by id (`aliasTo`,
     0.151.0), and that settles it; an older one names it alone, so the collection is read off the name (`byName`). */
  const aliasAt = (cname, c, mode, name) => {
    const to = ((c.alias || {})[mode] || {})[name], led = ((c.aliasTo || {})[mode] || {})[name];
    if (!to) return { at: null };
    const { home, why } = aliasHome(t, cname, mode, name) || {};
    if (why) return { alias: to, at: null, lost: `aliases ${to}, ${why}` };
    if (!home) { const alias = held(to); return { alias, at: homeOf(alias, cname, name) || null, byName: true }; }
    const h = byCollection.get(home);
    const hc = copyOf(home, h, to), at = hc ?? home, alias = hc !== null ? holder.get(css(to)).split('\u0000')[1] : sibling.get(`${home}\u0000${to}`) ?? to;
    // (one that leads to the copy left out for this very variable is this variable: no reference to itself)
    return at === cname && alias === name ? { at: null } : { alias, at, value: (h.values[Object.keys(h.modeIds || {}).find((m) => h.modeIds[m] === led.modeId)] || {})[to] };
  };
  // (a variable's type as Figma states it (the snapshot's `types`); one taken before they were recorded, by its value)
  const typeOf = (v) => (isColour(v) || isComposed(v) ? 'COLOR' : typeof v === 'number' ? 'FLOAT' : typeof v === 'boolean' ? 'BOOLEAN' : 'STRING');
  // an object's value (an easing, a composed colour) compared and shown as written
  const flat = (v) => (v && typeof v === 'object' ? JSON.stringify(v) : v);
  // the values a collection holds a name at, one per mode (resolved, as the snapshot records every value), and whether
  // one of them is `raw`, compared as written, as copies are (valuesOf): one Figma value is one string in the snapshot
  const valuesAt = (cname, n) => { const c = byCollection.get(cname) || {}; return (c.modes || []).map((m) => ((c.values || {})[m] || {})[n]).filter((x) => x !== undefined); };
  const heldIn = (cname, n, raw) => valuesAt(cname, n).map(flat).includes(flat(raw));
  const heldAt = (cname, n) => [...new Set(valuesAt(cname, n).map((v) => String(flat(v))))].join(' | ');
  // a collection's mode another's mode reads: its one mode, else the one of that name; none is a layer's to say
  const modeIn = (c, mode) => (c.modes.length === 1 ? c.modes[0] : c.modes.find((m) => m.toLowerCase() === mode.toLowerCase()));
  // the value a named variable has in a mode, every collection its aliases cross holding that mode; undefined where one does not
  const valueIn = (cname, n, mode, hops = 0) => {
    const c = byCollection.get(cname), m = c && modeIn(c, mode), raw = m === undefined ? undefined : ((c.values || {})[m] || {})[n];
    const { alias, at, lost } = raw === undefined ? {} : aliasAt(cname, c, m, n);
    return lost || (at && (hops > 9 || valueIn(at, alias, mode, hops + 1) === undefined)) ? undefined : raw;
  };
  /* A value as dtcg.js takes it, or { gap, kind } where Figma states none code can write. A time is seconds, an easing
     its curve (figma-facts: a spring states only its bounce, a hold nothing), held to what CSS accepts (no negative
     duration, x from 0 to 1). A composed colour is its colour at its opacity (atOpacity), each part its value or its
     variable's in this mode, in the collection partHome finds (`from` and `at`: the value's own collection, and its name to mark). DTCG has no colour made of two references, so it is written as the colour it makes. */
  const written = (raw, type, mode, from, at) => {
    if (type === 'TIMING') return typeof raw === 'number' && raw >= 0 ? raw : { kind: 'timing', gap: `${flat(raw)} seconds in ${mode} is no duration CSS takes` };
    if (type === 'EASING') {
      const b = raw && raw.easingFunctionCubicBezier, p = b && [b.x1, b.y1, b.x2, b.y2];
      if (!p) return { kind: 'easing', gap: `${(raw && raw.type) || flat(raw)} in ${mode} states no curve${raw && raw.easingFunctionSpring ? ', only a spring\'s bounce' : ''}` };
      return p.every(Number.isFinite) && [b.x1, b.x2].every((x) => x >= 0 && x <= 1) ? p : { kind: 'easing', gap: `the curve ${p.join(', ')} in ${mode} is none CSS takes` };
    }
    if (type !== 'COLOR') return raw;
    if (!isComposed(raw)) return figmaRgba(raw) || { kind: 'colour', gap: `${flat(raw)} in ${mode} is read as no colour` };
    const no = (gap) => ({ kind: 'composed-colour', gap: `made of a colour and an opacity in ${mode}, ${gap}` }), parts = [];
    for (const x of [raw.color, raw.opacity]) {
      if (!x || typeof x !== 'object') { parts.push(x); continue; }
      const { home, why } = partHome(t, x), h = byCollection.get(home), v = home && valueIn(home, x.variable, mode);
      if (v === undefined) return no(why || `${x.variable} with no one value there`);
      // (a part states no mode: another collection's, of several, is taken as the one of the same name)
      if (at && home !== from && h.modes.length > 1) mark('mode-by-name', at);
      parts.push(v);
    }
    const made = atOpacity(...parts);
    return made.gap ? no(made.gap) : made;
  };
  const isGap = (v) => !!v && v.gap !== undefined;
  // what the snapshot does not state, or states and code cannot follow, and what was taken by a name (toolkit-standard §D 15)
  const unstated = { gaps: [], assisted: {} };
  const mark = (kind, at) => { const list = (unstated.assisted[kind] ||= []); if (!list.includes(at)) list.push(at); };
  for (const [cname, c] of collections) for (const m of Object.keys(c.values || {})) if (!c.modes.includes(m)) unstated.gaps.push({ at: `${cname} in ${m}`, kind: 'mode', why: 'values in a mode the collection does not list: not written' });

  // each collection under the name its slug is built from (dtcg.js collectionSlugs: another library's that slugs like
  // one already taken is numbered), its Figma name kept for the export's extensions
  const S = DTCG.slugsOf(collections);
  const built = (n) => (S[n] && S[n] !== DTCG.slug(n) ? S[n] : n);
  // each variable as Figma resolved it, by the mode it is written in (a joined mode's own default included)
  const asRead = new Map();
  const out = collections.map(([cname, c]) => {
    const names = [...new Set(c.modes.flatMap((m) => Object.keys((c.values || {})[m] || {})))].filter((n) => !shadowed(cname, c, n));
    return {
      name: built(cname),
      ...(built(cname) !== cname && { figmaName: cname }),
      modes: c.modes,
      // Figma's default mode, the resolver's default and the token build's base (the plugin records it since 0.88.0)
      ...(c.defaultMode && { defaultMode: c.defaultMode }),
      variables: names.map((name) => {
        const values = {}, reads = {};
        let type = null;
        for (const mode of c.modes) {
          // (another library's collection the snapshot joined under one name: a mode only one side has holds only that
          // side's variables, and Figma resolves a variable in its own collection, whose mode a layer set for the other
          // side's does not select: its own default's value there, where it holds one; never one it does not hold. Known
          // as joined by what the modes hold (otherSide): a gap in a collection's own mode stays a gap, refused below)
          const own = ((c.values || {})[mode] || {})[name] !== undefined ? mode : c.defaultMode && otherSide(c, name, mode) && ((c.values || {})[c.defaultMode] || {})[name] !== undefined ? c.defaultMode : mode;
          const raw = ((c.values || {})[own] || {})[name];
          if (raw === undefined) continue;
          reads[mode] = raw;
          // (whose mode it is, is read from what the modes hold, not recorded)
          if (own !== mode) mark('joined-mode', `${cname}/${name}`);
          type = type || (c.types || {})[name] || typeOf(raw);
          const { alias, byName, lost, value, ...led } = aliasAt(cname, c, own, name);
          let { at } = led;
          if (byName && at) mark('alias-by-name', `${cname}/${name}`);
          if (lost) unstated.gaps.push({ at: `${cname}/${name}`, kind: 'alias', why: `${lost}: written as the ${flat(raw)} Figma resolved in ${mode}` });
          // (where the variable found does not hold Figma's resolved value in the mode it was read at, or in any where that
          // is not known (one of the same name may be another library's, one stored since may have changed), the reference
          // would draw another colour than the design's: the value Figma resolved is written, and said)
          if (at && (value !== undefined ? flat(value) !== flat(raw) : !heldIn(at, alias, raw))) { unstated.gaps.push({ at: `${cname}/${name}`, kind: 'alias', why: `aliases ${alias}, which ${at} holds at ${heldAt(at, alias)}, not the ${flat(raw)} Figma resolved in ${mode}: written as that value` }); at = null; }
          // (nor a reference to one left unwritten: the same value is unwritten here, and said)
          if (at) { const c2 = byCollection.get(at), m2 = modeIn(c2, mode); if ((m2 === undefined ? valuesAt(at, alias).map((v, i) => [v, c2.modes[i]]) : [[((c2.values || {})[m2] || {})[alias], m2]]).some(([v, m]) => v !== undefined && isGap(written(v, type, m)))) at = null; }
          // (more than one other collection holds the name at that value: the first is taken, and marked)
          if (byName && at && at !== cname && homes.get(alias).filter((h) => h !== cname && remoteCol(h) === remoteCol(at) && heldIn(h, alias, raw)).length > 1) mark('alias-home', `${cname}/${name}`);
          if (at) values[mode] = { alias: { collection: built(at), name: alias } };
          else values[mode] = written(raw, type, mode, cname, `${cname}/${name}`);
        }
        // a string Figma scopes to font family (FONT_FAMILY) is a family where its name says no kind (dtcg.js classify:
        // the name first, as it always was); a string weight is found below, with the numbers
        const scopes = (c.scopes || {})[name] || [];
        const font = type === 'STRING' && scopes.includes('FONT_FAMILY') ? 'fontFamily' : undefined;
        const v = { name, type, hidden: (c.hidden || []).includes(name), description: (c.descriptions || {})[name] || '', values, ...(font && { font }), ...(scopes.length && { scopes }) };
        asRead.set(v, reads);
        return v;
      }),
    };
  });
  // and a string a family-scoped one aliases is a family too (a theme's Brand font, scoped to nothing, that a type
  // scale's Font names): passed down every alias until nothing changes
  // (by either name: an alias carries the build's, a text style's binding Figma's)
  const byName = new Map(out.flatMap((c) => { const m = new Map(c.variables.map((v) => [v.name, v])); return [[c.name, m], ...(c.figmaName ? [[c.figmaName, m]] : [])]; }));
  // A style's binding as the reference the build resolves: the variable partHome finds, or the one that holds its name
  // where it is an exact copy left out. One to a variable this snapshot does not hold (another library's), or that it
  // does not tell from another of its name, cannot be one: the literal value stands.
  const own = (x) => {
    const { home } = x ? partHome(t, x) : {};
    if (!home) return null;
    const hc = copyOf(home, byCollection.get(home), x.name);
    return { collection: built(hc ?? home), name: hc !== null ? holder.get(css(x.name)).split('\u0000')[1] : sibling.get(`${home}\u0000${x.name}`) ?? x.name };
  };
  // (a paint style's colour is the variable the style's own `bound` says there; before 0.149.0 it was stored by its name
  // alone, which is one variable's only where one collection holds it)
  const paintAt = (s, at, name) => {
    if (s.bound) return own(s.bound[at]);
    const n = held(name), h = homes.get(n) || [];
    if (h.length > 1) unstated.gaps.push({ at: `${s.name} ${at}`, kind: 'binding', why: `bound to ${name}, which ${h.join(' and ')} both hold, and an older snapshot does not tell apart: retake it` });
    return h.length === 1 ? { collection: built(h[0]), name: n } : null;
  };
  // a string a text style binds as its font family is one too, whatever its scope (a `Mono/Body/Font family`
  // scoped to everything): Figma took it as the family there
  for (const st of t.textStyles || []) {
    // (by where the binding lands: one to another library's variable a local one names is the local one)
    const b = own(st.bound && st.bound.fontFamily), v = b && (byName.get(b.collection) || new Map()).get(b.name);
    if (v && v.type === 'STRING' && !v.font) v.font = 'fontFamily';
  }
  for (let moved = true; moved;) {
    moved = false;
    for (const c of out) for (const v of c.variables) {
      if (v.font !== 'fontFamily') continue;
      for (const x of Object.values(v.values)) {
        const to = x && x.alias && (byName.get(x.alias.collection) || new Map()).get(x.alias.name);
        if (to && to.type === 'STRING' && !to.font) { to.font = v.font; moved = true; }
      }
    }
  }  // and a family only where every alias it holds lands on a family: a target its name makes something else (a
  // `…/weight`) is skipped or typed apart, and the reference would dangle; that undoes the referrer, and so on up
  const nameKind = (v) => { const seg = v.name.split('/'); return seg.some((x) => /^famil/i.test(x)) ? 'fontFamily' : seg.some((x) => /^weight/i.test(x)) ? 'fontWeight' : null; };
  const isFamily = (v) => (nameKind(v) || v.font) === 'fontFamily';
  for (let moved = true; moved;) {
    moved = false;
    for (const c of out) for (const v of c.variables) {
      if (v.font !== 'fontFamily' || nameKind(v)) continue;
      const off = Object.values(v.values).some((x) => { const to = x && x.alias && (byName.get(x.alias.collection) || new Map()).get(x.alias.name); return to && !isFamily(to); });
      // (nor one whose name is also a group, Brand/Font beside Brand/Font/Family: typed, it would take the path first)
      if (off || c.variables.some((x) => x.name.startsWith(`${v.name}/`))) { delete v.font; moved = true; }
    }
  }


  // A text style's bindings, as the snapshot records them (plugin 0.24.0 on).
  // A snapshot from before that is refused, not guessed at: the naming
  // convention it once relied on, `<style>/size`, missed every binding that
  // did not follow it, and exported them as literals without a word.
  const old = (t.textStyles || []).filter((s) => !s.bound).map((s) => s.name);
  if (old.length) throw new Error(`the snapshot predates plugin 0.24.0 (${old.length} text styles without their bindings, e.g. ${old[0]}): take a new snapshot`);
  // (said where a collection here holds the name, or Figma did not answer the variable and its id alone is kept, so the value is not taken for one no variable stands behind)
  const bindings = [...(t.textStyles || []).flatMap((s) => Object.entries(s.bound).map(([f, b]) => [`${s.name} ${f}`, b])), ...(t.effects || []).flatMap((e) => (e.layers || []).flatMap((l) => Object.entries(l.bound || {}).map(([f, b]) => [`${e.name} ${f}`, b])))];
  for (const [at, b] of bindings) if (b && !own(b) && (!b.collection || homes.has(held(b.name)))) unstated.gaps.push({ at, kind: 'binding', why: `bound to ${partHome(t, b).why}: written as its value` });
  for (const s of t.paintStyles || []) for (const [at, b] of Object.entries(s.bound || {})) if (!own(b)) unstated.gaps.push({ at: `${s.name} ${at}`, kind: 'binding', why: `bound to ${partHome(t, b).why}: not written` });
  // A number (never a length then: 400, not 25rem) or a string is a weight where Figma scopes it to one or a text style
  // binds it as one, itself or through its aliases, else where its name says "font weight" (a string's "weight"; a
  // number's alone is also a stroke's), marked; and only where every value is a weight the build maps ("Bold Italic" is
  // none), no scope is another kind's and no style binds it as a length. It is passed along
  // aliases, up from a weight by scope or name alone (a 400 a style binds may be a width's too), down only where all that
  // alias the target are weights, and dropped wherever an alias and its target would differ in type.
  const figmaValue = (v, mode) => asRead.get(v)[mode];
  const variableAt = (x) => x && byName.get(x.collection)?.get(x.name);
  const asLength = new Set([...(t.textStyles || []).flatMap((s) => Object.keys(s.bound).filter((k) => k !== 'fontWeight').map((k) => s.bound[k])),
    ...(t.effects || []).flatMap((e) => (e.layers || []).flatMap((l) => Object.values(l.bound || {})))].map((b) => variableAt(own(b))));
  const linksOf = () => out.flatMap((c) => c.variables.flatMap((v) => Object.entries(v.values).map(([m, x]) => [v, variableAt(x?.alias), m]).filter(([, to]) => to)));
  const aliasersOf = (list) => { const by = new Map(); for (const [from, to] of list) by.set(to, (by.get(to) || new Set()).add(from)); return by; };
  let links = linksOf(), aliasedBy = aliasersOf(links);
  const nameOf = new Map(out.flatMap((c) => c.variables.map((v) => [v, `${c.figmaName || c.name}/${v.name}`])));
  // A number scoped to opacity, bound as a composed colour's, or aliased by one that is, is a percent (dtcg.js isPercent),
  // where nothing else reads it as a length. A length that one, or a number known by its name alone, aliases would be
  // drawn as pixels: its value is written, said.
  const opacities = new Set(out.flatMap((c) => c.variables).filter((v) => v.type === 'FLOAT' && v.scopes?.includes('OPACITY') && DTCG.classify(v) === 'number'));
  const free = (v) => v.type === 'FLOAT' && !asLength.has(v) && (DTCG.classify(v) === 'number' || (!(v.scopes || []).some((s) => s !== 'ALL_SCOPES') && [...(aliasedBy.get(v) || [])].every((from) => opacities.has(from))));
  for (const [, c] of collections) for (const vals of Object.values(c.values || {})) for (const x of Object.values(vals)) {
    const v = isComposed(x) && x.opacity?.variable && variableAt(own({ ...x.opacity, name: x.opacity.variable }));
    if (v && free(v)) opacities.add(v);
  }
  for (let size = -1; size !== opacities.size;) { size = opacities.size; for (const [from, to] of links) if (opacities.has(from) && free(to)) opacities.add(to); }
  for (const v of opacities) v.percent = true;
  const asValue = (from, to, mode, what) => {
    from.values[mode] = figmaValue(from, mode);
    unstated.gaps.push({ at: nameOf.get(from), kind: 'alias', why: `aliases ${nameOf.get(to)}, which is written as ${what}: written as its value in ${mode}` });
  };
  for (const [from, to, mode] of links) if ((opacities.has(from) || (DTCG.classify(from) === 'number' && DTCG.classify(to) === 'dimension')) && !opacities.has(to)) {
    asValue(from, to, mode, 'no opacity');
  }
  links = linksOf(); aliasedBy = aliasersOf(links);
  const couldWeigh = new Set(), weighs = new Set(), said = new Set(), recorded = new Set();
  for (const v of out.flatMap((c) => c.variables)) {
    const scopes = v.scopes || [], number = v.type === 'FLOAT';
    if (asLength.has(v) || !(number ? ['dimension'] : v.type === 'STRING' ? ['unsupported', 'fontWeight'] : []).includes(DTCG.classify(v))) continue;
    if (!scopes.every((s) => ['FONT_WEIGHT', 'FONT_STYLE', 'TEXT_CONTENT', 'ALL_SCOPES'].includes(s))) continue;
    if (!Object.values(v.values).every((x) => x?.alias || DTCG.fontWeight(x) !== null)) continue;
    couldWeigh.add(v);
    const scoped = scopes.includes('FONT_WEIGHT') || scopes.includes('FONT_STYLE');
    if (scoped || (number ? /font[\s/_-]*weight/i.test(v.name) : nameKind(v) === 'fontWeight')) { weighs.add(v); said.add(v); if (scoped) recorded.add(v); }
  }
  for (const s of t.textStyles || []) { const v = variableAt(own(s.bound.fontWeight)); if (couldWeigh.has(v)) { weighs.add(v); recorded.add(v); } }
  // (what a weight on record aliases is one on record, and so is what aliases one scoped to a weight)
  const scopedUp = new Set([...recorded].filter((v) => said.has(v) && (v.scopes || []).some((s) => s === 'FONT_WEIGHT' || s === 'FONT_STYLE')));
  for (let size = -1; size !== recorded.size + scopedUp.size;) {
    size = recorded.size + scopedUp.size;
    for (const [from, to] of links) { if (scopedUp.has(to)) { scopedUp.add(from); recorded.add(from); } if (recorded.has(from)) recorded.add(to); }
  }
  for (let size = -1; size !== weighs.size + said.size;) {
    size = weighs.size + said.size;
    for (const [to, froms] of aliasedBy) {
      if (said.has(to)) for (const from of froms) if (couldWeigh.has(from)) { weighs.add(from); said.add(from); }
      if (couldWeigh.has(to) && !weighs.has(to) && [...froms].every((from) => weighs.has(from))) weighs.add(to);
    }
  }
  for (let size = -1; size !== weighs.size;) {
    size = weighs.size;
    for (const [from, to] of links) if (weighs.has(from) !== weighs.has(to)) { weighs.delete(from); weighs.delete(to); }
  }
  for (const v of weighs) v.font = 'fontWeight';
  for (const v of weighs) if (!recorded.has(v)) mark('type-by-name', nameOf.get(v));
  // (a reference is only to one written, as the same kind: a length to an opacity's number, or a weight to one the build
  // maps to none, would be drawn as another value or dangle, so the value Figma resolved is written, said)
  const allWeights = (v) => Object.values(asRead.get(v)).every((x) => DTCG.fontWeight(x) !== null);
  for (const [from, to, mode] of links) {
    const kind = DTCG.classify(from), led = DTCG.classify(to);
    if (kind !== 'unsupported' && (kind !== led || (led === 'fontWeight' && !allWeights(to)))) asValue(from, to, mode, kind !== led ? `another kind (${led})` : 'no weight');
  }
  // (a variable left a length, or no weight the build maps, is no reference for a weight: the style's own stands, said)
  const asWeight = (s, b) => {
    const v = variableAt(b);
    if (!v || (DTCG.classify(v) === 'fontWeight' && allWeights(v))) return b;
    unstated.gaps.push({ at: `${s.name} fontWeight`, kind: 'binding', why: `bound to ${nameOf.get(v)}, which is not written as a weight: written as its value` });
    return null;
  };
  // A line height bound to a variable with a value per mode is px (Figma binds no percentage: KB figma-handoff, Text
  // styles to type tokens), and in code it is that mode's px over that mode's size, unitless, switched by mode as the
  // size is: a length breaks inheritance (MDN line-height), and dividing two lengths in calc() is not Baseline widely
  // available (code-standard rule 68). The variable itself is written as those ratios, so no px length is left that
  // nothing reads. Only where each mode of its collection has one ratio: the size bound in that collection or not at
  // all, every style binding it agreeing, nothing aliasing it; otherwise the style keeps the snapshot mode's ratio, said.
  const colOf = new Map(out.flatMap((c) => c.variables.map((v) => [v, c])));
  const aliased = new Set(links.map(([, to]) => to));
  // (one bound anywhere else, a style's other field or an effect's, is a length there: a ratio would break it)
  const lengthElse = new Set([...(t.textStyles || []).flatMap((s) => Object.keys(s.bound).filter((k) => k !== 'lineHeight').map((k) => s.bound[k])),
    ...(t.effects || []).flatMap((e) => (e.layers || []).flatMap((l) => Object.values(l.bound || {})))].map((b) => variableAt(own(b))));
  const ratios = new Map();
  for (const s of t.textStyles || []) {
    const L = variableAt(own(s.bound.lineHeight)), c = L && colOf.get(L);
    if (!c || c.modes.length < 2 || ratios.get(L) === null) continue;
    // (a size with one value, unbound or in a one-mode collection, is that value in every mode)
    const S = variableAt(own(s.bound.fontSize)), sc = S && colOf.get(S);
    const size = (m) => (!S ? s.size : sc === c ? figmaValue(S, m) : sc.modes.length === 1 ? figmaValue(S, sc.modes[0]) : undefined);
    const per = Object.fromEntries(c.modes.map((m) => [m, DTCG.lineRatio({ unit: 'PIXELS', value: figmaValue(L, m) }, size(m))]));
    const why = aliased.has(L) ? 'another variable aliases it' : lengthElse.has(L) ? 'an effect or another text field binds it as a length'
      : !Object.values(per).every((x) => Number.isFinite(x) && x > 0) ? `no line height and size hold in every mode of ${c.figmaName || c.name}`
        : ratios.get(L) && JSON.stringify(ratios.get(L).per) !== JSON.stringify(per) ? `${ratios.get(L).by} binds it over another size` : null;
    if (why) { unstated.gaps.push({ at: `${c.figmaName || c.name}/${L.name}`, kind: 'line-height-by-mode', why: `line height of ${s.name}, by mode in Figma: one ratio for every mode in code, as ${why}` }); ratios.set(L, null); continue; }
    if (!ratios.has(L)) ratios.set(L, { by: s.name, per });
  }
  for (const [L, r] of ratios) if (r) { L.values = r.per; L.lineHeight = true; }
  const boundOf = (s) => ({ fontFamily: own(s.bound.fontFamily), fontSize: own(s.bound.fontSize), fontWeight: asWeight(s, own(s.bound.fontWeight)),
    ...(ratios.get(variableAt(own(s.bound.lineHeight))) && { lineHeight: own(s.bound.lineHeight) }) });
  // (worked out from the font's other text, not read from this style's own: payload.cjs)
  for (const s of t.textStyles || []) if (typeof s.lineHeight === 'number' && s.lineHeightSource === 'metric') mark('line-height-by-metric', s.name);
  const textStyles = (t.textStyles || []).map((s) => ({
    name: s.name,
    description: s.description || '',
    fontFamily: s.family,
    fontWeight: s.weight,
    fontSize: s.size,
    // none stored (an AUTO the snapshot could not measure) goes on as AUTO, which dtcg.js warns of and omits, never NaN or 0
    // (one authored in pixels goes on in pixels, as the designer typed it: the stored ratio is cut at four places, which
    // a browser lays out short of the pixels; dtcg.js lineRatio)
    lineHeight: typeof s.lineHeight !== 'number' ? { unit: 'AUTO' } : s.authored?.lineHeight?.unit === 'PIXELS' && typeof s.authored.lineHeight.value === 'number' ? { ...s.authored.lineHeight }
      : { unit: 'PERCENT', value: +(s.lineHeight * 100).toFixed(4) },
    // A stored zero is written: a stylesheet reading `var(--…-letter-spacing)`
    // where nothing defines it drops the whole declaration. None stored is one
    // the snapshot could not read, which dtcg.js omits and says.
    letterSpacing: typeof s.letterSpacing === 'number' ? { unit: 'PERCENT', value: +(s.letterSpacing * 100).toFixed(4) } : null,
    bound: boundOf(s),
  }));

  const effectStyles = (t.effects || []).map((e) => ({
    name: e.name,
    description: e.description || '',
    effects: (e.layers || []).map((l) => ({
      type: l.type, visible: true, color: figmaRgba(l.color), // (none read: a gap in dtcg.js, never black)
      offset: { x: l.x, y: l.y }, radius: l.blur, spread: l.spread,
      // The snapshot's names for the layer's fields; DTCG's shadowLayer reads
      // Figma's (offsetX, offsetY, radius). A foreign variable keeps the literal.
      bound: Object.fromEntries([['color', 'color'], ['x', 'offsetX'], ['y', 'offsetY'], ['blur', 'radius'], ['spread', 'spread']]
        .map(([from, to]) => [to, own((l.bound || {})[from])]).filter(([, b]) => b)),
    })),
  }));

  // A stop or solid names a variable when it holds a path, a colour otherwise.
  const paintColour = (s, at, c) => (isColour(c) ? { color: figmaRgba(c) } : { color: null, bound: { color: paintAt(s, at, c) } });
  const paintStyles = (t.paintStyles || []).map((s) => ({
    name: s.name,
    description: s.description || '',
    paints: (s.paints || []).map((p, i) => (p.type === 'SOLID'
      ? { type: 'SOLID', visible: true, ...paintColour(s, `paints.${i}.color`, p.color) }
      : p.type === 'GRADIENT_LINEAR'
        ? { type: 'GRADIENT_LINEAR', visible: true, angle: p.angle, stops: p.stops.map((st, n) => ({ position: st.position, ...paintColour(s, `paints.${i}.stops.${n}.color`, st.color) })) }
        : { type: p.type, visible: true })),
  }));

  // a type its name gave, Figma's scopes naming none: a guess, said once a collection (dtcg.js typedByName)
  for (const c of out) {
    const guessed = c.variables.filter((v) => DTCG.typedByName(v) && !recorded.has(v));
    for (const v of guessed) mark('type-by-name', `${c.figmaName || c.name}/${v.name}`);
    if (guessed.length) require('../snapshot/projects.cjs').saidOnce(`guess: ${guessed.length} of ${c.figmaName || c.name}'s variables typed by their names, e.g. ${guessed[0].name}; Figma records no scope that names their kind`);
  }
  return { collections: out, textStyles, effectStyles, paintStyles, deduped, clashes, unstated };
}

/** Write DTCG files for a snapshot tokens file into `dir`, replacing what is there. */
export function writeDtcg(tokens, dir, opts = {}) {
  // (into a real project only from main's code: shared/trial.cjs; refused as a collision is, before anything is built)
  const no = require('../shared/trial.cjs').projectWriteRefusal(require('node:path').resolve(dir));
  if (no) throw Object.assign(new Error(no), { refused: true });
  const snap = toDtcgSnapshot(tokens);
  // Two names of one property in one collection (toDtcgSnapshot `clashes`): refused before anything is built, never
  // the first kept and the other skipped or dropped (code-standard rule 52)
  if (snap.clashes.length) {
    const [m] = snap.clashes, more = snap.clashes.length - 1;
    throw Object.assign(new Error(`tokens: "${m.names[0]}" and "${m.names[1]}" (variables in ${m.collection}) both become ${m.property}: rename one in Figma (code-standard rule 52)${more ? `; ${more} more pair${more > 1 ? 's' : ''} collide` : ''}`), { refused: true });
  }
  const built = DTCG.buildFiles(snap, { colorFormat: 'object', unit: 'px', rootSize: 16, ...opts });
  // (another library's copies left out, each said: build.mjs lists them whole)
  built.report.deduped = snap.deduped;
  // (what the reading of the snapshot left unstated, beside what the writing did: one list)
  built.report.unstated.gaps.unshift(...snap.unstated.gaps);
  Object.assign(built.report.unstated.assisted, snap.unstated.assisted);
  /* Paragraph and list spacing belong to a text style and DTCG's typography
     type has no member for them (Format 2025.10 §9.8 lists exactly five). They
     go in the token's $extensions, merged beside any tracking fraction already
     there: a conforming reader ignores them, the house build reads them, and
     dropping them would lose the design silently. Always written, zero
     included, for the same reason as letter-spacing, and under noExtensions
     too: they are the design, not provenance. */
  const vendor = opts.vendor || DTCG.VENDOR;
  const bySlug = new Map((tokens.textStyles || []).map((s) => [s.name.split('/').map(DTCG.slug).join('/'), s]));
  for (const f of built.files) {
    const walk = (node, path) => {
      for (const [k, v] of Object.entries(node)) {
        if ((k.startsWith('$') && k !== '$root') || !v || typeof v !== 'object') continue;
        if (v.$type === 'typography') {
          const s = bySlug.get([...path, k].slice(1).filter((x) => x !== '$root').join('/'));
          if (s) {
            v.$extensions ||= {};
            v.$extensions[vendor] = { ...v.$extensions[vendor], paragraphSpacing: { value: s.paragraphSpacing || 0, unit: 'px' }, listSpacing: { value: s.listSpacing || 0, unit: 'px' } };
          }
        } else if (v.$value === undefined) walk(v, [...path, k]);
      }
    };
    walk(f.tokens, []);
  }
  // Every reference must resolve inside each resolution, checked before a
  // file is written: verify-ts resolves across every module at once, so a
  // reference that resolves only in another resolution's sources passed it
  // and failed in Style Dictionary. A refused export leaves the last one in place.
  const refs = DTCG.verifyReferences(Object.fromEntries(built.files.map((f) => [f.name, f.tokens])), built.axes);
  if (!refs.ok) {
    const list = refs.dangling.slice(0, 10).map((d) => `${d.build}: {${d.reference}}`).join('; ');
    throw Object.assign(new Error(`${refs.dangling.length} reference(s) do not resolve inside their resolution, nothing written: ${list}${refs.dangling.length > 10 ? '; …' : ''}`), { refused: true });
  }
  // Refuse a folder this export did not write: a wrong --out would otherwise
  // delete whatever it names. An export is known by what its marker says, not
  // its name, since `tokens.resolver.json` is the name the standard suggests to
  // everyone: a resolver whose description opens as the export's does, or the house
  // manifest.json ({ builds: [...] }) exports wrote before it (until
  // 2026-11-17), which stays owned so the first export after the change
  // removes it. In one it did write, only what an export owns is replaced
  // (those two files and the collection folders, which hold nothing but mode
  // files); a README, a .gitignore and dist/ beside them stay.
  const marks = [RESOLVER, 'manifest.json'];
  const read = (f) => { try { return JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch { return null; } };
  const ours = String(read(RESOLVER)?.description).startsWith(DTCG.OURS) || Array.isArray(read('manifest.json')?.builds);
  if (existsSync(dir) && readdirSync(dir).length && !ours)
    throw Object.assign(new Error(`${dir} is not empty and holds no ${RESOLVER} this export wrote: not a token export, not deleting it`), { refused: true });
  if (existsSync(dir)) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const at = join(dir, e.name);
      const owned = marks.includes(e.name) || (e.isDirectory() && e.name !== 'dist' && readdirSync(at).every((f) => f.endsWith('.json')));
      if (owned) rmSync(at, { recursive: true, force: true });
    }
  }
  for (const f of built.files) {
    const file = join(dir, f.name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(f.tokens, null, 2) + '\n');
  }
  writeFileSync(join(dir, RESOLVER), JSON.stringify(built.resolver, null, 2) + '\n');
  return built;
}

/** The resolver's file name, at the export's root: the Resolver Module asks for a `.resolver.json` extension. */
export const RESOLVER = 'tokens.resolver.json';

/** What a token step left unstated, a line for the gaps and one per kind it assisted: what each command prints. */
export const unstatedLines = ({ gaps, assisted }) => [
  ...(gaps.length ? [`${gaps.length} not stated: ${gaps.slice(0, 4).map((g) => `${g.at} (${g.why})`).join('; ')}${gaps.length > 4 ? ' …' : ''}`] : []),
  ...Object.entries(assisted).map(([kind, at]) => `${at.length} assisted, ${kind}: ${at.slice(0, 4).join(', ')}${at.length > 4 ? ' …' : ''}`),
];

/** The tokens from either input: a stored `tokens.json`, or the whole file the
 *  snapshot plugin saves when no receiver is listening, which holds them under
 *  `tokens` beside the components. */
export function tokensOf(json) {
  return json && json.tokens && json.tokens._meta ? json.tokens : json;
}

if ((process.argv[1] && (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url))) {
  const [src, dir] = process.argv.slice(2);
  if (!src || !dir) { console.error('usage: from-snapshot.mjs <tokens.json | downloaded snapshot.json> <out-dir>'); process.exit(2); }
  // a project's own DTCG folder is refused from a toolkit branch (shared/trial.cjs)
  require('../shared/trial.cjs').refuseProjectWrite(require('node:path').resolve(dir));
  // a missing or unreadable input is one line naming it, never a stack (as tools/figma-audit/scores.mjs)
  const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(`${f}: ${e.code === 'ENOENT' ? 'no such file' : e.code === 'EISDIR' ? 'a folder, not a file' : 'not JSON (' + e.message + ')'}`); process.exit(1); } };
  let built;
  // a refusal is one line; anything else is a bug and keeps its stack
  try { built = writeDtcg(tokensOf(readJson(src)), dir); } catch (e) { if (!e?.refused) throw e; console.error(e.message); process.exit(1); }
  const r = built.report;
  console.log(`${built.files.length} files → ${dir}`);
  for (const k of ['skipped', 'warnings', 'renamed', 'aliased']) if ((r[k] || []).length) console.log(`  ${k}: ${r[k].length} (${r[k].slice(0, 3).map((x) => x.name).join(', ')}${r[k].length > 3 ? ', …' : ''})`);
  for (const line of unstatedLines(r.unstated)) console.log(`  ${line}`);
  // The TypeScript mirror and its check, as every refresh has run them: a
  // failure here means the JSON is written and the modules are not to be trusted.
  for (const step of ['generate-ts.mjs', 'verify-ts.mjs']) {
    const run = spawnSync(process.execPath, [join(HERE, step), dir], { stdio: 'inherit' });
    if (run.status !== 0) { console.error(`${step} failed: the token files are written, the TypeScript is not trustworthy`); process.exit(1); }
  }
}
