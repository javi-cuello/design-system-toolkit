/*
 * How a variable collection's modes are named in code, owned once: the token
 * build writes each mode under this attribute, and every reader that sets or
 * reads a mode on an element (derive, to-figma, to-markup, from-code) names it
 * here, so a layer Figma sets to "5. Responsive type: Mobile" and the element
 * code writes as `data-5-responsive-type="mobile"` are one fact.
 *
 * Multi-mode collections sharing a mode set are one axis and move together (a
 * theme's primitives and semantics), written under one attribute: `theme` for
 * Light/Dark, else the first member collection's own name, members in name
 * order. A collection or mode is taken by its Figma name or by the slug the
 * DTCG export gives it (dtcg.js `pathFor`), which are the same once slugged.
 */
const DTCG = require('./dtcg.js');
const { byCodePoint } = require('../shared/output.mjs');
const T = require('../snapshot/tokens.cjs');

const slug = (name) => DTCG.pathFor(String(name), '')[0];
const THEME = new Set(['light', 'dark']);
// a responsive mode's base is Mobile; the others switch at a breakpoint
const RESPONSIVE = { mobile: null, tablet: 'sm', desktop: 'md' };

/** 'theme', 'responsive' or 'other', by a mode set's names. */
function kindOf(modes) {
  const m = modes.map((x) => slug(x));
  if (m.every((x) => THEME.has(x))) return 'theme';
  if (m.every((x) => x in RESPONSIVE)) return 'responsive';
  return 'other';
}

/** Which axis a collection's modes make: the slugs of its modes, sorted, as one string. Two collections with the same key move
 *  together, any other two each on their own, so a page can show every combination of them. */
const axisKey = (modes) => modes.map(slug).sort(byCodePoint).join('|');

/**
 * The axes of a set of collections: [{ key, kind, modes, members }], modes and
 * members as slugs, members in name order. `collections` is [{ name, modes }]
 * by Figma names or slugs; a collection of one mode is no axis.
 */
function axesOf(collections) {
  const bySet = new Map();
  // (code-unit order, shared/output.mjs byCodePoint: a locale's collation would put an axis's first member, its key, elsewhere)
  // (each member's slug as the build gives it, dtcg.js collectionSlugs; and its Figma name, which a layer's modes say)
  const S = DTCG.collectionSlugs(collections);
  for (const c of [...collections].sort((a, b) => byCodePoint(S[a.name], S[b.name]))) {
    if (c.modes.length < 2) continue;
    const modes = c.modes.map(slug), set = axisKey(c.modes);
    if (!bySet.has(set)) bySet.set(set, { modes, members: [], names: [] });
    bySet.get(set).members.push(S[c.name]);
    bySet.get(set).names.push(c.name);
  }
  return [...bySet.values()].map((a) => {
    const kind = kindOf(a.modes);
    return { ...a, kind, key: kind === 'theme' ? 'theme' : a.members[0] };
  });
}

/** A collection's mode as code names it: { key, value } (`5-responsive-type`, `mobile`), or null where the
 *  collection is no axis or has no such mode. */
function modeOf(axes, collection, mode) {
  const c = slug(collection), m = slug(mode);
  const axis = axes.find((a) => (a.names || []).includes(collection)) || axes.find((a) => a.members.includes(c));
  return axis && axis.modes.includes(m) ? { key: axis.key, value: m } : null;
}

/** A layer's modes ({ collection: mode }, by Figma names) as code names them ({ key: value }); a collection no
 *  axis holds (a tokens file that lacks it) keyed under its own slug, so it is still said, not dropped. */
function keyed(axes, modes) {
  const out = {};
  for (const [c, m] of Object.entries(modes || {})) { const k = modeOf(axes, c, m) || { key: slug(c), value: slug(m) }; out[k.key] = k.value; }
  return out;
}

/** The collection a layer's mode names, where its axis holds several (`{ key: 'Figma collection name' }`, beside `keyed`):
 *  the contract's key says the axis, and several collections share one mode set, the library sets one of them. An axis of
 *  one collection, or a collection no axis holds, says nothing. */
function collectionsOf(axes, modes) {
  const out = {};
  for (const [c, m] of Object.entries(modes || {})) { const k = modeOf(axes, c, m), a = k && axes.find((x) => x.key === k.key && (x.names || []).includes(c)); if (a && a.names.length > 1) out[k.key] = c; }
  return out;
}

/** The attribute a mode is written under: `data-<key>`. */
const attribute = (key) => `data-${key}`;

/** A layer's modes ({ key: value }) as the attributes they are written under. */
const attributesOf = (modes) => Object.fromEntries(Object.entries(modes || {}).map(([k, v]) => [attribute(k), v]));

/** Whether two layers' modes are the same, in any order; none and empty alike. */
const sameModes = (a, b) => JSON.stringify(Object.entries(a || {}).sort()) === JSON.stringify(Object.entries(b || {}).sort());

/** The axes of a snapshot's tokens file (`collections: { name: { modes } }`). */
const axesOfTokens = (tokens) => axesOf(Object.entries((tokens && tokens.collections) || {}).map(([name, c]) => ({ name, modes: c.modes || [], ...(c.remote && { remote: true }) })));

/** The project's own switch entries for an axis (its context document's tokens.modes, keyed by Figma collection name):
 *  each entry naming one of its collections, by the slug the build gives it. build-tokens.mjs switchesOf reads them. */
const switchEntries = (axis, modes) => Object.entries(modes || {}).filter(([n]) => axis.members.includes(slug(n))).map(([, v]) => v || {});
/** Whether a page-wide switch moves an axis (a colour scheme or a breakpoint): the project's entries say, else a theme or
 *  responsive set of mode names, which the build guesses so (build-tokens.mjs switchesOf). */
const switched = (axis, modes) => { const own = switchEntries(axis, modes); return own.length ? own.some((o) => Object.keys(o.colorScheme || {}).length > 0 || Object.keys(o.breakpoints || {}).length > 0) : axis.kind !== 'other'; };

/** A boolean of a collection in each of its modes: `{ modes: { mode as a slug: boolean } }`, one that points into another
 *  collection read there in the same mode where the two share an axis, else in that one's default, as Figma draws a
 *  collection nobody set (`otherwise`: each mode of another axis that gives another value, or one not known, `Theme: Light`,
 *  and modes of several that do so only together, `Theme: Light with Size: Small`); `{ unread }`, why its value is not known. */
function booleanByMode(tokens, collection, name) {
  const own = tokens.collections[collection].modes, read = own.map((m) => [m, T.vouched(T.valueAt(tokens, collection, m, name))]);
  const lost = read.find(([, r]) => r.unread);
  if (lost) return { unread: lost[1].unread };
  // (a sheet writes a mode by its slug: two of one slug that differ have no one value to write)
  const twin = read.find(([m, r]) => read.some(([n, q]) => n !== m && slug(n) === slug(m) && q.value !== r.value));
  if (twin) return { unread: `${name}, which differs between two modes of ${collection} code names alike, ${own.filter((m) => slug(m) === slug(twin[0])).join(' and ')}` };
  const axes = axesOfTokens(tokens), axisOf = (c) => axes.find((a) => a.names.includes(c)) || c, moved = [];
  for (const [m, r] of read) for (const { met, value, unread } of T.readings(tokens, collection, name, m).map(T.vouched)) {
    if (!unread && value === r.value) continue;
    const by = new Map([[axisOf(collection), null]]); // axis → the first collection of it met off its default
    for (const [c, x] of met) if (!by.has(axisOf(c)) && x !== T.baseMode(tokens.collections[c])) by.set(axisOf(c), `${c}: ${x}`);
    moved.push([...by.values()].filter(Boolean));
  }
  const otherwise = new Set(moved.filter((x) => !moved.some((y) => y.length < x.length && y.every((s) => x.includes(s)))).map((x) => x.join(' with ')));
  return { modes: Object.fromEntries(read.map(([m, r]) => [slug(m), r.value])), ...(otherwise.size && { otherwise: [...otherwise].sort() }) };
}

/** The boolean variables of a snapshot's tokens that a mode axis holds, as a sheet sets them per mode: { name: { key,
 *  base, modes: { mode: boolean } } }, modes as slugs, `base` the collection's default mode (Figma's, which the build
 *  writes on :root). The token build writes no boolean (DTCG has none), so a sheet that shows or hides a part by one
 *  declares it itself, under the attribute the build writes that mode under (`attribute`). A collection of one mode is
 *  no axis: its one value is the base, its key the one a layer's own mode of it is written under (`keyed`). `otherwise`:
 *  the modes of another axis that would move it (booleanByMode), which the sheet says and does not write. */
const booleanModes = (tokens, projectModes) => readBooleans(tokens, projectModes).written;
/** Why each boolean variable `booleanModes` leaves out is left out, { name: why }: `mode-without-value`, a mode of its
 *  collection holds no boolean for it; `two-collections`, two hold its name at other values, so no one axis moves it;
 *  `not-known: <why>`, the snapshot does not hold what it points to: a missing fact, which excuses no reading;
 *  `page-switch`, a page-wide switch moves its axis (build-tokens.mjs switchesOf: the project's `modes` naming one of
 *  its collections with a colour scheme or breakpoints, else a theme or responsive set of mode names), whose base and
 *  media queries the build alone writes. */
const booleansLeftOut = (tokens, projectModes) => readBooleans(tokens, projectModes).leftOut;
function readBooleans(tokens, projectModes = {}) {
  const axes = axesOfTokens(tokens), written = {}, leftOut = {}, seen = new Map();
  for (const [name, c] of Object.entries((tokens && tokens.collections) || {})) {
    const modes = c.modes || [], at = (m, v) => ((c.values || {})[m] || {})[v];
    for (const v of new Set(modes.flatMap((m) => Object.keys((c.values || {})[m] || {})))) {
      if (!modes.some((m) => typeof at(m, v) === 'boolean')) continue;
      if (!modes.every((m) => typeof at(m, v) === 'boolean')) { leftOut[v] ||= 'mode-without-value'; continue; }
      const by = booleanByMode(tokens, name, v);
      if (by.unread) { leftOut[v] = `not-known: ${by.unread}`; continue; }
      const said = JSON.stringify(by.modes);
      if (seen.has(v) && seen.get(v) !== said) { seen.set(v, null); continue; }
      seen.set(v, said);
      const a = axes.find((x) => (x.names || []).includes(name));
      if (a && switched(a, projectModes)) { leftOut[v] = 'page-switch'; continue; }
      written[v] = { key: a ? a.key : slug(name), base: slug(c.defaultMode || modes[0]), ...by };
    }
  }
  for (const [v, said] of seen) if (said === null) leftOut[v] = 'two-collections';
  // (one another collection holds whole is written by that one, unless the two disagree)
  for (const v of Object.keys(leftOut)) if (leftOut[v] === 'mode-without-value' && written[v]) delete leftOut[v]; else delete written[v];
  return { written, leftOut };
}

module.exports = { slug, THEME, RESPONSIVE, kindOf, axisKey, axesOf, axesOfTokens, modeOf, keyed, collectionsOf, attribute, attributesOf, sameModes, switchEntries, switched, booleanByMode, booleanModes, booleansLeftOut };
