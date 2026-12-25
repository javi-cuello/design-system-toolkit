#!/usr/bin/env node
/*
 * The scanner's facts, read from a stored snapshot instead of Figma.
 *
 *   node scripts/from-snapshot.mjs --input in.json [--settings s.json]
 *
 *   --input     { pages, specs, tokens, fileKey }, described below
 *   --settings  one library's audit settings, { TOKENS, SCALES }; absent, both are empty
 *
 * `scanner/audit.js` gathers facts live and judges them in `checkFacts`, a pure
 * function (it returns checkFacts when `figma` is not in scope). This adapter
 * builds the same facts from what the snapshot stored, so the audit service can
 * re-run the deterministic checks whenever a snapshot lands.
 *
 * The caller hands in `{ pages, specs, tokens, fileKey }`: the file's page names
 * in order, one RESOLVED spec per component of this file (`<store>/components/<folder>/figma.json`
 * read whole by the store's reader), and the parsed `tokens.json`. A skill reads no
 * file outside its own folder, so it takes the trees rather than the store
 * (skill-standard §A clause H, as figma-foundations-audit's from-snapshot.mjs).
 *
 * The store binds by variable NAME, so a binding's id here is the name, with
 * its collection where one is known; `resolveVar` answers from the stored
 * tokens. What the store does not keep, the run cannot see, and `unseen`
 * names those finding families: a stored run raises none of them and closes
 * none of their rows (tools/figma-audit/rows.mjs `unseen`).
 *
 * `unstated` (toolkit-standard §D 15) names each fact, not each family: a gap
 * where one layer's fact is not in the store and nothing is written for it,
 * `assisted` where a value was taken by a rule. A layer is said as
 * `<component> | <variant> | <path>`.
 *
 * Four rules, each proven on a real store (2026-12-04, 49 rows against an open
 * record of 44, all 44 matched; without them 87):
 *  1. Only COMPONENT variants. The store adds a FRAME rendering per boolean
 *     switched on, named like a variant; read as variants they raised 23 false
 *     state and order rows.
 *  2. Each variant answers `findAll`, which the contrast walk uses to find a
 *     layer at opacity 0 through a variable that is 0 in every mode; without it
 *     a hidden label under a spinner read as 1.1:1 text.
 *  3. A property the spec's `links` names counts as used (`linked`): the store
 *     keeps no hidden layer, and a boolean's layer is usually hidden by default
 *     (22 false "declared but no layer uses it" errors).
 *  4. An instance the store did not walk takes its children from the stored
 *     main's matching variant, as Figma hands them over live.
 */
import { readFileSync, realpathSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import snapshotSpec from '../../../tools/snapshot/spec.cjs';
import { componentOfInstance } from '../../../tools/component-contract/layers.mjs';
import { parseColour as readColour, faceWeight } from '../../../tools/parity/values.mjs';
import { componentBlocks } from '../../../tools/shared/kb-facts.mjs';
import { gapList } from '../../../tools/shared/gaps.mjs';

// (required, never imported: tools/tokens/names.mjs says why)
const { atRest: restOf, everyValue, modeOf, reachOf, readToken, valueAt } = createRequire(import.meta.url)('../../../tools/snapshot/tokens.cjs');
const HERE = dirname(fileURLToPath(import.meta.url));

/** The finding families a stored snapshot cannot see: key prefixes, as rows.mjs takes them. */
export const UNSEEN = [
  'tokens|off-library',        // a binding's collection KEY is not stored
  'structure|hidden',          // hidden layers are not stored
  'structure|disabled-paint',  // switched-off paints are not stored
  'structure|overlay',         // whether a layer is locked is not stored
  'metadata|variant-description', // a variant's own description is not stored
  // A note on the component set itself is not stored, and the live scan reads it: a note copied onto a set reads as
  // copied nowhere. A store that records a set's notes (a spec's own `notes`) lifts it; until then it is not raised or
  // closed from it.
  'annotations|copied',
  'structure|no-autolayout|set', // the set frame's own layout is not stored, so a live row on it is never closed from the store
];

const SEP = '\u0000';
/*
 * A note as the live scan compares it. The scanner reads Figma's plain `label` first (scanner/audit.js noteText); the
 * plugin stores `labelMarkdown` where there is one. The marks a reader does not see are taken out, so a bold word, a
 * code span or a link is the same note on both sides and `annotations|copied`'s key does not move between a live run
 * and a stored one. A list's or heading's marks stay as they are, unsettled until a live note with one is read.
 */
export const plainNote = (md) => String(md || '')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/(\*\*|__|~~)(.+?)\1/g, '$2')
  .replace(/(^|[^\w*])[*_](?=\S)(.+?)(?<=\S)[*_](?![\w*])/g, '$1$2')
  .replace(/`([^`]*)`/g, '$1');
// the one colour reader (tools/parity), in the 0–1 channels checkFacts reads
const parseColour = (s) => { const c = typeof s === 'string' ? readColour(s) : null; return c && { r: c[0] / 255, g: c[1] / 255, b: c[2] / 255, a: c[3] }; };
const variantValues = (name) => Object.fromEntries(String(name ?? '').split(/,\s*/).filter((p) => p.includes('='))
  .map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; }));
// what the store writes for a paint that has no variable name: Figma's own type, an image's with its scale mode
const PAINT_TYPE = /^(IMAGE|VIDEO|PATTERN|SOLID|GRADIENT_[A-Z]+)(:|$)/;
const BOXED = new Set(['FRAME', 'COMPONENT', 'INSTANCE', 'RECTANGLE']);
const SIDES = ['strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight'];
const PADS = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];
const CORNERS = ['topLeftRadius', 'topRightRadius', 'bottomRightRadius', 'bottomLeftRadius'];

/**
 * `{ facts, resolveVar, file, unseen, held, unstated }`, the first three the arguments checkFacts takes after
 * the settings: `checkFacts(facts, T, SCALES, [], resolveVar, file)`.
 */
export function factsFromSnapshot({ pages: names = [], specs = [], tokens = {}, fileKey = null } = {}, T = {}, SCALES = {}) {
  const C = tokens.collections || {};
  const { gap, all: gaps } = gapList(), assisted = {};
  const assist = (kind, at) => (assisted[kind] = assisted[kind] || new Set()).add(at);
  // (each collection's mode where nobody set one)
  const atRest = restOf(tokens);
  // why a value an older snapshot stored (`unsaid`) is not known with the collections in `modes`: Figma read it with each it may
  // be read through in its mode of the name its own is in, or its default where it has none (plugin code.js, modeNamed), so it is
  // known there alone, set so by the page, by a layer's own mode or by nobody; through a name no collection here holds, whose
  // modes are not known, only with every collection in its default
  const doubted = (collection, name, modes, { unsaid }) => {
    const at = (c) => modes[c] ?? atRest[c], readAt = (c) => modeOf(C[c], at(collection)) ?? atRest[c];
    const { through, gone } = unsaid ? reachOf(tokens, collection, name) : { through: [] };
    return through.some((c) => at(c) !== readAt(c) || (gone && at(c) !== atRest[c])) ? unsaid : null;
  };
  // every variable by name: [{ collection, values: { mode: resolved }, defaultMode }]
  const vars = new Map();
  for (const [cn, c] of Object.entries(C)) for (const mode of c.modes || []) for (const vn of Object.keys((c.values || {})[mode] || {})) {
    if (!vars.has(vn)) vars.set(vn, []);
    let e = vars.get(vn).find((x) => x.collection === cn);
    if (!e) vars.get(vn).push((e = { collection: cn, values: {}, defaultMode: atRest[cn] }));
    // (one that points into another collection is read there; its own default mode is every collection's at rest, as a layer
    // nobody set a mode on draws it; `lost` says why where it is not known)
    const rest = mode === atRest[cn], got = valueAt(tokens, cn, mode, vn, rest ? atRest : {}), why = got.unread || (rest && doubted(cn, vn, {}, got));
    if (why) (e.lost ||= {})[mode] = why; else e.values[mode] = got.value;
  }
  // a name's one entry: in the collection the binding records, else where only one collection holds it; `e` is null
  // where the store does not say which, and `why` says so (`holders`, the collections that do)
  const sharedBy = (name, colls) => `\`${name}\` is in the collections ${colls.join(' and ')}, and the store does not say which this is`;
  const entryOf = (id) => { const [name, coll] = String(id).split(SEP), l = vars.get(name);
    if (!l) return { name, e: null, held: false, why: `the stored tokens hold no \`${name}\`` };
    const e = coll ? l.find((x) => x.collection === coll) : l.length === 1 ? l[0] : null;
    return { name, coll: coll || null, e: e || null, held: true, holders: l, why: e ? null : coll ? `the stored tokens hold no \`${name}\` in the collection ${coll}, which the layer records`
      : sharedBy(name, l.map((x) => x.collection)) }; };
  // (0 in every mode of the one it is, or of every one it may be, and of each it is read through)
  const allZero = (x) => (x.e ? [x.e] : x.coll ? [] : x.holders).flatMap((h) => { const all = everyValue(tokens, h.collection, x.name); return all.unread || all.unsaid ? [null] : all.values; }).every((v, _, all) => all.length > 0 && v === 0) && !!(x.e || !x.coll);
  // a variable's colour, or its number (`as`), as the scanner's WCAG checks read one (audit.js, a paint), or null where no value of it is one: in any
  // combination of modes, a collection the store does not hold taken in the mode its own is in
  const paint = new Map();
  const numberOf = (v) => (typeof v === 'number' || (typeof v === 'string' && !parseColour(v)) ? v : null); // (a font weight may be a word)
  // (a layer set to a mode of a collection that extends one of `cols` takes that one's own values, which are not read here)
  const roots = (c, met = new Set()) => { for (let up = (C[c] || {}).extends; up && !met.has(up); up = (C[up] || {}).extends) met.add(up); return met; };
  const extendedIn = (modes, cols) => { const c = Object.keys(modes || {}).find((x) => [...roots(x)].some((r) => cols.includes(r))); return c && `it is in a mode of ${c}, an extended collection, whose own values this run does not read`; };
  const valuesOf = (collection, name, pins = {}, as = parseColour) => {
    const key = JSON.stringify([collection, name, pins, as === numberOf]);
    if (!paint.has(key)) {
      const { through, unread } = reachOf(tokens, collection, name, pins), got = new Map(), pinned = pins[collection] ?? null, extended = extendedIn(pins, [collection, ...through]);
      const at = (modes) => { const k = JSON.stringify(through.map((c) => modes[c]));
        if (!got.has(k)) { const r = readToken(tokens, name, { ...atRest, ...modes, ...pins, default: pinned ?? modes[collection] ?? atRest[collection] }, collection), why = r.unread || extended || doubted(collection, name, { ...modes, ...pins }, r), c = why ? null : as(r.value); got.set(k, c ?? { unread: why || `${name} has no ${as === numberOf ? 'value' : 'colour'} in ${through.map((x) => modes[x]).join(' and ') || 'its one mode'}` }); }
        return got.get(k); };
      paint.set(key, everyValue(tokens, collection, name).values.some((v) => as(v) !== null) ? { cols: Object.fromEntries(through.map((c) => [c, { modes: C[c].modes, base: atRest[c] }])), inModes: at, more: unread } : null);
    }
    return paint.get(key);
  };
  const resolveVar = async (id, pins = {}, numbers = false) => { const x = entryOf(id); if (!x.held) return null;
    if (!x.e) return { name: x.name, collection: x.coll, collectionId: x.coll, key: null, zero: allZero(x) };
    const colours = valuesOf(x.e.collection, x.name, pins);
    return { name: x.name, collection: x.e.collection, collectionId: x.e.collection, key: null, zero: allZero(x),
      ...(colours && { colours }), ...(numbers && { numbers: valuesOf(x.e.collection, x.name, pins, numberOf) }) }; };
  // a bound variable's value, in the mode the layer sets for each collection, else that collection's default: every one is
  // stated, as in Figma a layer set in one collection's mode moves no other, a sheet's axis (tokens.cjs withAxes) or not
  const boundAt = (id, modes) => { const x = entryOf(id); if (!x.e) return { unread: x.why };
    const own = (C[x.e.collection].values || {})[(modes || {})[x.e.collection]], m = own && Object.hasOwn(own, x.name) ? modes[x.e.collection] : x.e.defaultMode;
    const got = valueAt(tokens, x.e.collection, m, x.name, { ...atRest, ...modes }), why = extendedIn(modes, reachOf(tokens, x.e.collection, x.name).through.concat(x.e.collection)) || doubted(x.e.collection, x.name, { ...modes, [x.e.collection]: m }, got);
    return why ? { unread: why } : got; };
  const colourOf = (id, modes) => { const got = boundAt(id, modes); return got.unread ? null : parseColour(got.value); };
  const styles = new Map((tokens.textStyles || []).map((s) => [s.name, s]));
  const specById = new Map(specs.map((s) => [s.id, s]));
  const isSet = (s) => Object.values(s.props || {}).some(Array.isArray);
  const real = (s) => (s.variants || []).filter((v) => v.type === 'COMPONENT');   // the header's 1.
  const idOf = (name, n) => (n.collections && n.collections[name] && !Array.isArray(n.collections[name]) ? name + SEP + n.collections[name] : name);

  const paints = (list, n, bv, key, modes, at) => {
    // a text painted in parts: the store says only 'mixed', which is no paint to judge
    if (list === 'mixed') { gap(at, key === 'fills' ? 'fill colour' : 'stroke colour', 'the store says only that its paints are mixed'); return undefined; }
    const out = [], bound = [];
    for (const p of list || []) {
      const c = parseColour(p);
      if (c) { out.push({ type: 'SOLID', visible: true, opacity: c.a, color: { r: c.r, g: c.g, b: c.b } }); continue; }
      const id = typeof p === 'string' && vars.has(p) ? idOf(p, n) : null, col = id && colourOf(id, modes);
      if (col) {
        out.push({ type: 'SOLID', visible: true, opacity: col.a, color: { r: col.r, g: col.g, b: col.b } }); bound.push({ id }); continue;
      }
      // a paint whose colour is not known has no SOLID to judge: never black
      if (typeof p === 'string' && !PAINT_TYPE.test(p)) gap(at, key === 'fills' ? 'fill colour' : 'stroke colour', (id && boundAt(id, modes).unread) || `the stored tokens hold no colour for \`${p}\``);
      out.push({ type: (p && p.type) || String(p).split(':')[0], visible: true });
    }
    if (bound.length) bv[key] = bound;
    return out;
  };

  // A main component as the scanner reads one: its set and the variant placed, from the store where it is there.
  const mains = new Map();
  // the instances of each spec whose walk recorded those facts (plugin 0.153.0 on): one instance that states them says so
  // of all. The store's release does not: a spec it was not asked for again stays as an older walk left it
  const recorded = new Set();
  for (const s of specs) {
    const placed = [], see = (n) => { if (n.type === 'INSTANCE') placed.push(n); (n.children || []).forEach(see); };
    (s.variants || []).forEach(see);
    if (placed.some((n) => n.propTypes || n.instanceOfVariants)) for (const n of placed) recorded.add(n);
  }
  /* Whether another library's main is a set's variant: a set's instance always states a VARIANT type and its set's count,
     a component's alone neither. null where the walk recorded neither fact, or that read failed. */
  const placesVariant = (n) => {
    if (n.instanceOfVariants) return true;
    if (n.propTypes) return Object.values(n.propTypes).includes('VARIANT');
    return recorded.has(n) && !('instanceOfVariants' in (n.unread || {})) ? false : null;
  };
  const mainOf = (n, at) => {
    if (n.instanceOf == null) return null;   // the plugin records null where the main is gone
    const k = n.instanceOfId + SEP + n.instanceOf + SEP + JSON.stringify([n.props || {}, n.propValues || {}, n.instanceOfVariants || 0, placesVariant(n)]);
    // a main is worked out once; what it could not say is said at every layer that places it
    if (mains.has(k)) { const kept = mains.get(k); kept.say(at); return kept.m; }
    const s = specById.get(n.instanceOfId);
    let m, say = () => {};
    if (s) {
      const setName = s.figmaName || s.name, vs = real(s), want = { ...n.props, ...n.propValues };
      // the variant its recorded values name; one a value is not recorded for can fit several, and the first is taken
      const fits = isSet(s) ? vs.filter((x) => Object.entries(variantValues(x.name)).every(([a, val]) => want[a] === undefined || String(want[a]) === val)) : vs;
      const v = fits[0];
      if (!v) say = (layer) => gap(layer, 'variant', `no stored variant of ${setName} has the values the instance records`);
      else if (isSet(s) && fits.length > 1) say = (layer) => assist('variant', layer);
      m = isSet(s)
        ? { name: v ? v.name : setName, type: 'COMPONENT', key: s.key, id: n.instanceOfId, tree: v, parent: { type: 'COMPONENT_SET', name: setName, id: s.id, children: vs } }
        : { name: setName, type: 'COMPONENT', key: s.key, id: s.id, tree: v, parent: { type: 'PAGE' } };
    } else {
      // another library's (an icon): its name and key; its variant count is stored from plugin 0.153.0 on, and unknown before it is a gap at the layer a check asks it of
      const whole = String(n.instanceOf), placed = whole.includes(' / ') ? placesVariant(n) : false;
      // (the set's name ends where the variant's `Prop=Value` starts; a variant named without one leaves the first ` / `)
      const cut = componentOfInstance(whole), setName = placed === false ? whole : cut !== whole ? cut : whole.split(' / ')[0];
      if (placed === null || (placed && cut === whole)) assist('set name', whole);
      const variantName = whole.slice(setName.length + 3);
      m = placed !== false
        ? { name: variantName, type: 'COMPONENT', key: n.instanceOfKey, id: n.instanceOfId, parent: { type: 'COMPONENT_SET', name: setName, id: n.instanceOfId, children: Array.from({ length: n.instanceOfVariants || 0 }, () => ({ type: 'COMPONENT' })) } }
        : { name: setName, type: 'COMPONENT', key: n.instanceOfKey, id: n.instanceOfId, parent: { type: 'PAGE' } };
    }
    mains.set(k, { m, say });
    say(at);
    return m;
  };

  const convert = (n, variant, path, links, modes, at) => {
    const here = Object.assign({}, modes || {}, n.modes || {});
    const o = { id: null, name: n.name, type: n.type, visible: true, width: n.w, height: n.h, x: n.x ?? 0, y: n.y ?? 0, opacity: n.opacity ?? 1 };
    const bv = {}, B = n.bindings || {};
    if (BOXED.has(n.type)) {
      o.layoutMode = n.layout || 'NONE';
      if (n.layout) {
        [o.paddingTop, o.paddingRight, o.paddingBottom, o.paddingLeft] = n.pad || [0, 0, 0, 0];
        o.itemSpacing = n.gap ?? 0;
        [o.primaryAxisAlignItems, o.counterAxisAlignItems] = String(n.align || 'MIN/MIN').split('/');
      }
      if (B.pad) PADS.forEach((k, i) => { if (B.pad[i]) bv[k] = { id: idOf(B.pad[i], n) }; });
      if (B.gap) bv.itemSpacing = { id: idOf(B.gap, n) };
      const r = Array.isArray(n.radius) ? n.radius : [0, 0, 0, 0].map(() => (typeof n.radius === 'number' ? n.radius : 0));
      CORNERS.forEach((k, i) => { o[k] = r[i]; });
      const rb = B.radius ? (Array.isArray(B.radius) ? B.radius : [B.radius, B.radius, B.radius, B.radius]) : null;
      if (rb) CORNERS.forEach((k, i) => { if (rb[i]) bv[k] = { id: idOf(rb[i], n) }; });
    }
    if (n.sizing) [o.layoutSizingHorizontal, o.layoutSizingVertical] = n.sizing.split('/');
    o.layoutPositioning = n.absolute ? 'ABSOLUTE' : 'AUTO';
    const [h, v] = String(n.constraints || 'MIN/MIN').split('/'); o.constraints = { horizontal: h, vertical: v };
    for (const k of ['minWidth', 'maxWidth', 'minHeight', 'maxHeight']) { if (n[k] !== undefined) o[k] = n[k]; if (B[k]) bv[k] = { id: idOf(B[k], n) }; }
    if (B.opacity) {
      bv.opacity = { id: idOf(B.opacity, n) };
      // whether a layer at opacity 0 is hidden in every mode is its variable's to say (the header's 2.)
      const x = entryOf(bv.opacity.id), { why } = x; if (o.opacity === 0 && why && !(x.held && allZero(x))) gap(at, 'opacity', why);
    }
    o.fills = paints(n.fills, n, bv, 'fills', here, at);
    // a text painted in parts: each part's words and paints, as the scanner reads Figma's own segments
    if (n.fillRanges) o.fillRuns = n.fillRanges.map((r) => { const own = {}; return { characters: String(n.text ?? '').slice(r.start, r.end), fills: paints(r.fills, n, own, 'fills', here, at), boundVariables: own }; });
    o.strokes = paints(n.strokes, n, bv, 'strokes', here, at);
    if (n.strokes) {
      const sides = n.strokeSides || [1, 1, 1, 1];
      // a frame, rectangle or component has a weight per side; a vector, line or ellipse only the shorthand
      if (BOXED.has(n.type)) SIDES.forEach((k, i) => { o[k] = sides[i]; }); else o.strokeWeight = sides[0];
      const sw = B.strokeWeight;
      if (sw) { if (BOXED.has(n.type)) SIDES.forEach((k, i) => { if (sw[i]) bv[k] = { id: idOf(sw[i], n) }; }); else if (sw[0]) bv.strokeWeight = { id: idOf(sw[0], n) }; }
    }
    // a shadow with a spread is stored as `<type>:spread`, a bound spread included; its size is not, so 1 stands for any
    if ((n.effects || []).some((t) => /:spread$/.test(String(t)))) assist('shadow spread', at);
    o.effects = (n.effects || []).map((t) => Object.assign({ type: String(t).split(':')[0], visible: true }, /:spread$/.test(String(t)) ? { spread: 1 } : {}));
    o.clipsContent = !!n.clips;
    // a mode the layer pins, by collection name, as the scanner's per-mode colours take it
    if (n.modes && Object.keys(n.modes).length) o.explicitVariableModes = n.modes;
    if (n.notes) o.annotations = n.notes.map((x) => ({ label: plainNote(x.text) }));
    if (n.type === 'TEXT') {
      o.characters = n.text;
      const st = n.textStyle && n.textStyle !== 'literal' && n.textStyle !== 'mixed' ? styles.get(n.textStyle) : null;
      o.textStyleId = n.textStyle && n.textStyle !== 'literal' ? 'S:' + n.textStyle : '';
      if (st) {
        // a styled text's font bindings are its style's, as Figma reports them on the layer
        const sb = Object.fromEntries(Object.entries(st.bound || {}).map(([k, x]) => [k, { id: x.name + SEP + x.collection }]));
        o.textStyle = { id: 'S:' + st.name, name: st.name, boundVariables: sb, remote: !!st.remote };
        o.fontSize = st.size; o.fontWeight = faceWeight(st.weight).weight;
        if (!o.fontWeight) gap(at, 'font weight', `the text style's weight \`${st.weight}\` is no known weight name`);
        o.fontName = { family: st.family, style: st.weight };
        if (sb.fontFamily) bv.fontFamily = [sb.fontFamily];
        if (sb.fontSize) bv.fontSize = [sb.fontSize];
        if (sb.fontWeight) bv.fontStyle = [sb.fontWeight];
      } else {
        if (typeof n.fontSize === 'number') o.fontSize = n.fontSize;
        if (n.fontFamily) o.fontName = { family: n.fontFamily, style: n.fontStyle };
      }
      if (typeof o.fontSize !== 'number') gap(at, 'font size', 'the store holds no size for the text, nor for a text style it names');
      o.textAutoResize = n.textAutoResize; o.textAlignHorizontal = n.textAlign;
      if (n.truncate) o.textTruncation = n.truncate;
      if (n.maxLines) o.maxLines = n.maxLines;
      if (n.textCase) o.textCase = n.textCase;
      const ls = String(n.letterSpacing ?? '').match(/^(-?[\d.]+)(%?)$/);
      if (ls) o.letterSpacing = { value: +ls[1], unit: ls[2] ? 'PERCENT' : 'PIXELS' };
    }
    o.boundVariables = bv;
    // the properties a layer takes, from the spec's links: by its path of names, in the variants the link names
    const refs = {};
    if (links && path.length) for (const [prop, l] of Object.entries(links)) (l.layers || []).forEach((lay, i) => {
      if (JSON.stringify(lay) !== JSON.stringify(path)) return;
      const only = l.layerVariants ? l.layerVariants[i] : l.variants;
      if (!only || only.includes(variant)) refs[l.kind] = prop;
    });
    o.componentPropertyReferences = refs;
    let kids = n.children;
    if (n.type === 'INSTANCE') {
      const main = mainOf(n, at);
      o.mainComponent = main;
      o.getMainComponentAsync = async () => main;
      if (n.overrides) o.overrides = n.overrides.map((x) => ({ overriddenFields: String(x).split(',') }));
      // the scanner counts the variants of a set only where the instance's text is overridden (its `overrides|nested-text`),
      // and it stops at an instance: `links` is null inside one
      if (links && main && !main.tree && main.parent.type === 'COMPONENT_SET' && !main.parent.children.length && (o.overrides || []).some((x) => x.overriddenFields.includes('characters')))
        gap(at, 'variant count', `\`${main.parent.name}\` is another library's, and the store does not hold how many variants it has`);
      if (!kids && main && main.tree) kids = main.tree.children;   // the header's 4.
    }
    if (kids) {
      const seen = {};
      o.children = kids.map((c) => { const i = (seen[c.name] = (seen[c.name] || 0) + 1);
        const step = c.name + (i > 1 ? `[${i}]` : ''), below = at + (at.endsWith('/') ? '' : '/') + step;
        // inside an instance a reference is its component's own, never this set's
        return n.type === 'INSTANCE' ? convert(c, variant, [], null, here, below) : convert(c, variant, [...path, step], links, here, below); });
    }
    return o;
  };

  const pages = names.map((name) => ({ name, id: null, sets: [] }));
  /*
   * What the store holds of each set: every layer path any variant draws (the scanner's own `at`, "/" for the
   * variant, "/Content/Label" below it, inside instances too), and each of those with a fill recorded as "<path>|fills".
   * The store keeps no hidden layer and no paint that paints nothing (the plugin's paintKept), so a row about one is
   * not a row a stored run can close: the writer leaves it (rows.mjs `held`).
   */
  const held = {};
  const holds = (set, o, at) => { set.add(at); if ((o.fills || []).length) set.add(at + '|fills');
    for (const c of o.children || []) holds(set, c, (at === '/' ? '' : at) + '/' + c.name); };
  for (const s of specs) {
    const vs = real(s);
    if (!vs.length) continue;
    const set = isSet(s), name = s.figmaName || s.name;
    // (its default as recorded; with none, a default is left out, and said where the scanner asks for it: of a
    // True/False axis with no recorded order)
    const dflt = vs.length === 1 ? vs[0] : vs.find((v) => v.name === s.defaultVariant), dv = variantValues(dflt && dflt.name);
    if (!dflt && Object.entries(s.props || {}).some(([k, t]) => Array.isArray(t) && t.length === 2 && t.includes('True') && t.includes('False') && !(SCALES || {})[k]))
      gap(name, 'default variant', s.defaultVariant ? `the default the store records, ${s.defaultVariant}, is not one of its variants` : 'the store does not record which variant is its default');
    const defs = {};
    for (const [k, t] of Object.entries(s.props || {})) defs[k] = Array.isArray(t) ? { type: 'VARIANT', variantOptions: t, defaultValue: dv[k] } : { type: t };
    const nodes = vs.map((v) => {
      const o = convert(v, v.name, [], s.links || {}, null, `${name} | ${v.name} | /`);
      o.findAll = (f) => { const out = []; const g = (x) => { for (const c of x.children || []) { if (f(c)) out.push(c); g(c); } }; g(o); return out; };   // the header's 2.
      return o;
    });
    const linked = Object.keys(s.links || {});   // the header's 3.
    held[s.figmaName || s.name] = (() => { const h = new Set(); for (const o of nodes) holds(h, o, '/'); return [...h]; })();
    const node = set
      ? { id: s.id, type: 'COMPONENT_SET', name, description: s.description || '', componentPropertyDefinitions: defs, linked, children: nodes }
      : Object.assign(nodes[0], { id: s.id, name, description: s.description || '', componentPropertyDefinitions: defs, linked });
    const page = pages.find((p) => p.name === s.page);
    if (page) page.sets.push(node); else gap(name, 'page', `the page it is stored under, \`${s.page}\`, is not in the file's page list, so it is not scanned`);
  }

  // The file's own tokens, as the live scan counts them: what it owns, never what it uses from another library.
  const owns = (((tokens._meta || {}).sources || {})[fileKey] || {}).owns || null;
  const ownC = owns ? Object.entries(C).filter(([n]) => owns.collections.includes(n)) : Object.entries(C).filter(([, c]) => !c.remote);
  const local = (list, k) => (owns ? (list || []).filter((x) => (owns[k] || []).includes(x.name)) : (list || []).filter((x) => !x.remote));
  const colours = [];
  for (const [vn, l] of vars) for (const e of l) { const lost = (e.lost || {})[e.defaultMode], c = parseColour(e.values[e.defaultMode]); if (lost) gap(`${e.collection} | ${vn}`, 'variable value', lost); if (c) colours.push({ name: vn, collection: e.collection, r: c.r, g: c.g, b: c.b, a: c.a }); }
  // the page surfaces the settings name (pageSurfaces), each in every mode; and the KB's component pages, for the kind
  const surfaces = [], surfacesShared = [];
  for (const nm of Array.isArray(T.pageSurfaces) ? T.pageSurfaces : []) {
    // (only a colour is a surface, as the live scan reads it: a number, a boolean or a word of the same name is none,
    // while a value that cannot be read may be one, so it counts among the collections that hold the name)
    const held = vars.get(nm) || [], found = held.filter((e) => e.lost || Object.values(e.values).some((v) => parseColour(v) || !['number', 'boolean'].includes(typeof v) && !(typeof v === 'string' && !/[#(]/.test(v))));
    if (found.length > 1) { surfacesShared.push({ name: nm, collections: found.map((e) => e.collection) }); gap(nm, 'page surface', sharedBy(nm, found.map((e) => e.collection))); continue; }
    const c = found.length ? valuesOf(found[0].collection, nm) : null;
    // (one with a colour in some modes alone is measured there, and the scan says where it is not known)
    if (c) surfaces.push({ name: nm, colours: c }); else gap(nm, 'page surface', held.length ? `\`${nm}\` has no colour that can be read` : entryOf(nm).why);
  }
  let kb = null;
  try { kb = componentBlocks(join(HERE, '..', '..', '..')); } catch { kb = null; }
  const file = {
    colours, surfaces, surfacesShared, kb,
    collections: ownC.map(([, c]) => ({ modes: (c.modes || []).map((name) => ({ name })) })),
    variables: ownC.reduce((a, [, c]) => a + new Set(Object.values(c.values || {}).flatMap((m) => Object.keys(m || {}))).size, 0),
    pages: names.length,
    textStyles: local(tokens.textStyles, 'textStyles').length,
    effectStyles: local(tokens.effects, 'effects').length,
  };
  return { facts: { pages }, resolveVar, file, unseen: UNSEEN, held,
    unstated: { gaps: gaps(), assisted: Object.fromEntries(Object.entries(assisted).map(([k, l]) => [k, [...l]])) } };
}

/** The scanner's checkFacts, from this skill's own scanner: it returns it when `figma` is not in scope. */
export async function loadCheckFacts() {
  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  return new AsyncFunction(readFileSync(join(HERE, '..', 'scanner', 'audit.js'), 'utf8'))();
}

/**
 * The scan of a stored snapshot: checkFacts' own result over every set, plus
 * `unseen`, and with no finding under an unseen family (one there would be a
 * guess: an overlay read as unlocked because the store keeps no lock): each one
 * dropped is a gap of kind `check`, at `<component> | <row key>`.
 */
export async function auditStored(input, T = {}, SCALES = {}) {
  const { facts, resolveVar, file, unseen, held, unstated } = factsFromSnapshot(input, T, SCALES);
  const checkFacts = await loadCheckFacts();
  // (the scanner's clock says when a live file was read; a stored run's time is its caller's to say)
  const { at: _clock, unread = [], ...out } = await checkFacts(facts, T, SCALES, [], resolveVar, file);
  // (where the scan met a colour in a mode the store does not settle: not checked there)
  for (const { at, why } of unread) unstated.gaps.push({ at, kind: 'contrast', why });
  const blind = (k) => unseen.some((p) => k === p || String(k).startsWith(p + '|'));
  for (const e of out.audited) e.candidates = e.candidates.filter((c) => {
    if (!blind(c.key)) return true;
    unstated.gaps.push({ at: `${e.set} | ${c.key}`, kind: 'check', why: 'the store does not keep what this check reads' });
    return false;
  });
  return Object.assign(out, { unseen, held, unstated });
}

// run as a command only when it is the script itself (a test named test-from-snapshot.mjs ends the same way)
if (process.argv[1] && (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const arg = (f, d) => { const i = process.argv.indexOf(f); return i === -1 ? d : process.argv[i + 1]; };
  const input = arg('--input', null);
  if (!input) { console.error('usage: from-snapshot.mjs --input <{pages, specs, tokens, fileKey}.json> [--settings <{TOKENS, SCALES}.json>]'); process.exit(2); }
  const readJson = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(`${f}: ${e.code === 'ENOENT' ? 'no such file' : 'not JSON (' + e.message + ')'}`); process.exit(1); } };
  const S = arg('--settings', null) ? readJson(arg('--settings')) : {};
  const out = await auditStored(readJson(input), S.TOKENS || {}, S.SCALES || {});
  console.log(JSON.stringify(out, null, 2));
}
