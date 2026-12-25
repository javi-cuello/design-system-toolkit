/* What of an official contract Figma can say, and what only the contract says: the one place that splits the two, so a
   difference asked of a designer (official.mjs behind) and a reading taken from Figma (the contract editor's take-figma)
   agree on it. What only the contract says is
   - a prop that is code's alone (`only: 'code'`), and every layer, combination, condition or words that name it;
   - a field no reading of Figma writes, of a prop, a part, inside a part's field (`border.borderStyle`) or the contract
     itself: a prop's `only`, one the feature list says Figma has no field for (feature-fields.mjs), or one that neither
     contract-fields.json lists nor derive.cjs's own code names. One derive.cjs names is Figma's to say, never a guess;
   - a value the reading says it could not read: its own `unstated` gaps, and a prop's default it leaves out, which
     derive.cjs writes wherever the walk records one.
   A reading re-derived over a stored one (write.cjs, the snapshot store, `rederived` below) keeps the same, less what an
   older derive.cjs may have written: a default, and a field no list names, each said instead. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { drawnIn } from './layers.mjs';
import FEATURES from './capabilities.json' with { type: 'json' };
import CONTRACT_FIELDS from './contract-fields.json' with { type: 'json' };
import { FEATURE_FIELDS, noFigmaFieldAt } from './feature-fields.mjs';
const { isObject } = createRequire(import.meta.url)('../snapshot/projects.cjs');

/* The contract as Figma holds it: a prop the contract says is code's alone (`only: 'code'`, the contract editor's
   "Exists in") is no property or axis of the drawing, so the combinations it moves are drawn at its default and the
   rest of them go. Tested by test-to-figma.mjs. */
export function figmaSide(contract) {
  const gone = Object.entries(contract.props || {}).filter(([, p]) => p && p.only === 'code');
  if (!gone.length) return contract;
  const def = Object.fromEntries(gone.map(([k, p]) => [k, p.default]));
  const props = Object.fromEntries(Object.entries(contract.props).filter(([k]) => !(k in def)));
  const variants = (contract.variants || []).flatMap((v) => {
    const keys = Object.keys(v.when || {}).filter((k) => k in def);
    if (!keys.length) return [v];
    if (keys.some((k) => v.when[k] !== def[k])) return [];
    // one that named only code-only props at their defaults holds for every combination drawn
    return [{ ...v, when: Object.fromEntries(Object.entries(v.when).filter(([k]) => !(k in def))) }];
  });
  // a combination not drawn that names one: as for a variant
  const invalid = Array.isArray(contract.invalid) ? contract.invalid.flatMap((x) => (Object.keys(x).some((k) => k in def && x[k] !== def[k]) ? [] : [Object.fromEntries(Object.entries(x).filter(([k]) => !(k in def)))])).filter((x) => Object.keys(x).length) : contract.invalid;
  // (a set of those drawn, `drawn`: at the default, where it holds there)
  const drawn = Array.isArray(contract.drawn) ? contract.drawn.flatMap((x) => (Object.keys(x).some((k) => k in def && ![].concat(x[k]).includes(def[k])) ? [] : [Object.fromEntries(Object.entries(x).filter(([k]) => !(k in def)))])) : undefined;
  // and an icon's folded clip (derive's clipFolded): a combination as an invalid one, but one emptied holds everywhere
  const atDefault = (x) => (Object.keys(x).some((k) => k in def && x[k] !== def[k]) ? [] : [Object.fromEntries(Object.entries(x).filter(([k]) => !(k in def)))]);
  // (and a hug kept at a size, derive's hugHeld, alike)
  const atDefaults = (m) => (m && typeof m === 'object' ? Object.fromEntries(Object.entries(m).map(([id, cs]) => [id, (Array.isArray(cs) ? cs : []).flatMap(atDefault)]).filter(([, cs]) => cs.length)) : undefined);
  const clipFolded = atDefaults(contract.clipFolded), hugHeld = atDefaults(contract.hugHeld), outgrown = atDefaults(contract.outgrown);
  return { ...contract, props, variants, ...(invalid !== undefined && { invalid }), ...(drawn && { drawn }), ...(clipFolded && { clipFolded }), ...(hugHeld && { hugHeld }), ...(outgrown && { outgrown }) };
}

/* The places inside a part and what the lists hold there: { fields, css }, `fields` those Figma holds, `css` those only
   CSS is written from. A place is one a feature names fields at, or css.mjs reads more at than derive.cjs writes; one a
   feature holds whole (a font's axes, a part's modes) is keyed by data, not by fields, and is none. Two places one
   feature gives the same Figma field by the same name, or by two names at one place, hold one kind of value (a paint's
   `type` as a background, a text's colour or a border's; a grid's rows and columns), so what one's fields are, the other's are. */
export const INNER = (() => {
  const under = (at, field) => (at === 'part' || at === 'text part' ? field : `${at}.${field}`), named = FEATURES.flatMap((f) => (f.contract || []).map((c) => ({ ...c, f })));
  const at = new Set(named.map((c) => c.at)), whole = new Set(named.filter((c) => (c.f.figma || []).length).map((c) => under(c.at, c.field)));
  const places = [...new Set([...at, ...Object.keys(CONTRACT_FIELDS.read), ...Object.keys(CONTRACT_FIELDS.fields).filter((k) => at.has(k.split('.').slice(0, -1).join('.')))])]
    .filter((k) => !/^(part|text part|prop|variant)$/.test(k) && (at.has(k) || CONTRACT_FIELDS.read[k] && !whole.has(k) || (CONTRACT_FIELDS.fields[k] || []).includes('type')));
  const kin = new Map(places.map((k) => [k, new Set([k])])), join = (a, b) => { if (a === b || !kin.has(a) || !kin.has(b)) return; const all = new Set([...kin.get(a), ...kin.get(b)]); for (const x of all) kin.set(x, all); };
  const paints = named.filter((c) => c.field === 'type' && (c.f.figma || []).some((g) => /Paint$/.test(g.on))).map((c) => c.at);
  for (const x of paints) join(paints[0], x);
  for (const f of FEATURES) { const cs = f.contract || []; for (const a of cs) for (const b of cs) if (a.at === b.at && (f.figma || []).some((g) => g.on !== 'FRAME' && g.field === 'type')) join(under(a.at, a.field), under(b.at, b.field)); }
  // (a part's own padding is its layout's, held where it has no layout; and what is inside two of one kind is of one kind)
  for (const k of places) if (!k.includes('.')) for (const x of places) if (x.endsWith(`.${k}`)) join(k, x);
  for (const k of places) for (const x of [...kin.get(k)]) for (const y of places) if (y.startsWith(`${x}.`)) join(y, k + y.slice(x.length));
  const of = (k, from) => [...kin.get(k)].flatMap((x) => from[x] || []);
  return new Map(places.map((k) => [k, { fields: new Set([...of(k, CONTRACT_FIELDS.fields), ...named.filter((c) => kin.get(k).has(c.at)).map((c) => c.field)]), css: new Set(of(k, CONTRACT_FIELDS.read)) }]));
})();

const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
export const same = (a, b) => JSON.stringify(sorted(a ?? null)) === JSON.stringify(sorted(b ?? null));

/* The words derive.cjs's code, and what it requires beside it, name: a field none of them is, no reading writes. */
let derives = null;
const deriveNames = (f) => { derives ||= (() => {
  const at = new URL('./derive.cjs', import.meta.url), src = fs.readFileSync(at, 'utf8'), all = [src, ...[...src.matchAll(/require\('(\.[^']+\.cjs)'\)/g)].map((m) => fs.readFileSync(new URL(m[1], at), 'utf8'))].join('\n');
  return new Set(all.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1').match(/\w+/g)); })();
  return derives.has(f); };
/* Whether a field at a place is known to be no reading's, and whether it is one no list names. */
const known = (place, f) => (place === 'prop' && f === 'only') || noFigmaFieldAt(`${place}.${f}`) || ((CONTRACT_FIELDS.read[place] || []).includes(f) && !deriveNames(f) && !FEATURE_FIELDS.has(`${place}.${f}`));
const unnamed = (place, f) => { const fields = CONTRACT_FIELDS.fields[place]; return !known(place, f) && !FEATURE_FIELDS.has(`${place}.${f}`) && !(INNER.has(place) ? INNER.get(place).fields.has(f) : !fields || fields.includes(f)) && !deriveNames(f); };
// (`gen`: over a stored reading, where only what is known counts)
const unread = (place, f, gen) => known(place, f) || (!gen && unnamed(place, f));
/* A part's field without what inside it only the contract says, beside the reading's value of it: { v, own }. `own`: each
   path taken out. A text's runs and a reaction's steps are not looked into. */
const NOT_INTO = /^(styledTextSegments|colorRanges|reactions)$/;
const within = (v, r, at, gen, own = [], path = at) => {
  if (NOT_INTO.test(at) || !v || typeof v !== 'object') return { v, own };
  if (Array.isArray(v)) return { v: v.map((x, i) => within(x, Array.isArray(r) ? r[i] : undefined, at, gen, own, `${path}[${i}]`).v), own };
  const out = {};
  for (const [k, x] of Object.entries(v)) {
    const was = isObject(r) ? r[k] : undefined;
    if (INNER.has(at) && x !== undefined && was === undefined && unread(at, k, gen)) { own.push(`${path}.${k}`); continue; }
    const n = own.length, got = within(x, was, `${at}.${k}`, gen, own, `${path}.${k}`).v;
    // (one that held nothing else goes whole)
    if (own.length > n && was === undefined && isObject(got) && !Object.keys(got).length) continue;
    out[k] = got;
  }
  return { v: out, own };
};
/* The reading's value of a field with what inside the contract's only the contract says put back: { v } or { clash: true }
   where the reading has no place for it. */
const putBack = (mine, theirs, at, gen) => {
  const { v, own } = within(mine, theirs, at, gen);
  if (!own.length) return { v: theirs };
  if (same(v, theirs) || (theirs === undefined && isObject(v) && !Object.keys(v).length)) return { v: structuredClone(mine) };
  if (!isObject(mine) || !isObject(theirs)) return { clash: true };
  const out = { ...theirs };
  for (const [k, x] of Object.entries(mine)) {
    if (INNER.has(at) && x !== undefined && theirs[k] === undefined && unread(at, k, gen)) { out[k] = structuredClone(x); continue; }
    const got = putBack(x, theirs[k], `${at}.${k}`, gen);
    if (got.clash) return got;
    if (got.v !== undefined) out[k] = got.v;
  }
  return { v: out };
};
const codeOnly = (c) => Object.entries(c.props || {}).filter(([, p]) => p && p.only === 'code').map(([k]) => k);
const fieldAt = (key) => { const i = key.lastIndexOf('.'); return [key.slice(0, i), key.slice(i + 1)]; };
// words or content from a prop: `{label}`
const from = (v) => (typeof v === 'string' && (/^\{(.+)\}$/.exec(v) || [])[1]) || null;
/* The base parts' fields the reading says it could not read, in every variant, and so left out: [id, field]. */
const unreadable = (r) => ((r.unstated && r.unstated.gaps) || []).filter((g) => !g.variants).flatMap(({ at }) => {
  const id = Object.keys(r.anatomy || {}).filter((k) => at.startsWith(`${k}.`)).sort((a, b) => b.length - a.length)[0], f = id && at.slice(id.length + 1);
  return f && /^\w+$/.test(f) && r.anatomy[id][f] === undefined ? [[id, f]] : [];
});
/* A prop's fields only the contract says, beside the reading's prop where it has one. */
const propOwn = (p, r, gen) => Object.keys(p).filter((f) => p[f] !== undefined && (!r || r[f] === undefined) && (unread('prop', f, gen) || (!gen && r && f === 'default')));
/* A part's, beside the reading's part where it has one. */
const partOwn = (id, e, r, lost, code, gen) => Object.keys(e).filter((f) => e[f] !== undefined && (((!r || r[f] === undefined) && (unread('part', f, gen) || lost.some(([i, x]) => i === id && x === f))) || (f === 'content' && code.includes(from(e[f])))));
const setOwn = (key, v, code, gen) => { const f = fieldAt(key)[1]; return unread('part', f, gen) || (f === 'content' && code.includes(from(v))); };

/* The official contract as Figma could say it, beside Figma's reading of it: what is left to differ is Figma's to change. */
export function askedOf(official, reading, { gen = false } = {}) {
  const code = codeOnly(official), c = structuredClone(figmaSide(official)), lost = gen ? [] : unreadable(reading), was = reading.anatomy || {};
  for (const [k, p] of Object.entries(c.props || {})) for (const f of propOwn(p, (reading.props || {})[k], gen)) delete p[f];
  for (const k of Object.keys(c)) if (reading[k] === undefined && unread('contract', k, gen)) delete c[k];
  const inside = (o, k, was, at) => { const { v, own } = within(o[k], was, at, gen); if (own.length) { if (isObject(v) && !Object.keys(v).length && was === undefined) delete o[k]; else o[k] = v; } return own.length; };
  // (words a code-only prop gives: Figma's are the ones it draws in their place)
  const clean = (id, e, r) => { for (const f of partOwn(id, e, r, lost, code, gen)) if (f === 'content' && r && r.content !== undefined && !from(r.content)) e.content = r.content; else delete e[f]; for (const f of Object.keys(e)) inside(e, f, r && r[f], f); };
  for (const [id, e] of Object.entries(c.anatomy || {})) clean(id, e, was[id]);
  if (c.variants) c.variants = c.variants.flatMap((v) => {
    const own = Object.keys(v.set || {}).filter((k) => setOwn(k, v.set[k], code, gen)), there = (reading.variants || []).find((x) => same(x.when, v.when) && !x.combination === !v.combination);
    for (const [id, e] of Object.entries(v.add || {})) clean(id, e, there && there.add && there.add[id]);
    for (const k of own) if (there && there.set && there.set[k] !== undefined && !from(there.set[k])) v.set[k] = there.set[k]; else delete v.set[k];
    let cut = own.length;
    for (const k of Object.keys(v.set || {})) cut += inside(v.set, k, there && there.set && there.set[k], fieldAt(k)[1]);
    if (cut && !Object.keys(v.set).length) { delete v.set; if (!v.add && !v.remove) return []; }
    return [v];
  });
  if (code.length && c.when) {
    c.when = Object.fromEntries(Object.entries(c.when).map(([id, w]) => [id, Object.fromEntries(Object.entries(w).filter(([k]) => !code.includes(k)))]).filter(([, w]) => Object.keys(w).length));
    if (!Object.keys(c.when).length) delete c.when;
  }
  // what the reading could not read is the reading's to say, never a change to ask for
  if (reading.unstated) c.unstated = reading.unstated; else delete c.unstated;
  return c;
}

/* Figma's reading taken as the official contract, with what only the contract says kept. `conflicts`: what cannot be kept
   beside what Figma has now, each said; with any, `contract` is not one to save: the person settles them first. */
export function takeFrom(official, reading, { gen = false } = {}) {
  const out = structuredClone(reading), code = codeOnly(official), conflicts = [], lost = gen ? [] : unreadable(reading);
  for (const [k, v] of Object.entries(official)) if (out[k] === undefined && unread('contract', k, gen)) out[k] = structuredClone(v);
  out.props = out.props || {}; out.anatomy = out.anatomy || {};
  const partsOf = (c) => new Set([...Object.keys(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.keys(v.add || {}))]);
  const had = partsOf(official), has = partsOf(out), gone = (id) => had.has(id) && !has.has(id);
  const def = Object.fromEntries(code.map((k) => [k, official.props[k].default]));
  const say = (what) => conflicts.push(what), words = (w) => Object.entries(w).map(([k, v]) => `${k} ${v}`).join(', ');

  // the props, in the contract's order where Figma has no say in it
  let before = null;
  for (const [k, p] of Object.entries(official.props || {})) {
    const r = out.props[k];
    if (code.includes(k)) {
      if (r) { say(`props.${k}: code only in the official contract, and Figma has a prop of that name`); continue; }
      for (const f of ['shows', 'sets', 'swaps']) for (const id of p[f] || []) if (gone(id)) say(`props.${k}.${f}: ${id} is no longer in Figma`);
      const list = Object.entries(out.props);
      list.splice(before === null ? 0 : list.findIndex(([x]) => x === before) + 1, 0, [k, structuredClone(p)]);
      out.props = Object.fromEntries(list);
    } else for (const f of propOwn(p, r, gen)) {
      if (!r) say(`props.${k}.${f}: ${JSON.stringify(p[f])} in the official contract, and Figma no longer has ${k}`);
      else if (f === 'default' && (r.type !== p.type || (r.values && !r.values.includes(p.default)))) say(`props.${k}.default: ${JSON.stringify(p.default)} in the official contract, which Figma's ${k} cannot take now`);
      else r[f] = structuredClone(p[f]);
    }
    if (out.props[k]) before = k;
  }
  if (out.unstated) {
    out.unstated.gaps = out.unstated.gaps.filter(({ at }) => { const k = (/^props\.(.+)\.default$/.exec(at) || [])[1]; return !(k && out.props[k] && out.props[k].default !== undefined); });
    if (!out.unstated.gaps.length && !Object.keys(out.unstated.assisted || {}).length) delete out.unstated;
  }

  // what a field holds inside that only the contract says: put back where the reading's field has a place for it
  const keepIn = (o, k, mine, field, at) => {
    const { own } = within(mine, o[k], field, gen);
    if (!own.length) return;
    const got = putBack(mine, o[k], field, gen);
    if (got.clash || / \(no longer in Figma\)$/.test(at)) say(`${at}: ${own.join(', ')} in the official contract, and Figma's ${field} is another now`); else o[k] = got.v;
  };
  const keep = (id, e, r, at) => { for (const f of partOwn(id, e, r, lost, code, gen)) {
    if (!r) say(`${at}.${f}: ${JSON.stringify(e[f])} in the official contract, and Figma no longer has ${id} there`);
    else if (f === 'content' && from(r.content) && r.content !== e.content) say(`${at}.content: ${e.content} in the official contract, ${r.content} in Figma`);
    else r[f] = structuredClone(e[f]);
  }
  for (const f of Object.keys(e)) if (!(r && r[f] === e[f])) keepIn(r || {}, f, e[f], f, r ? at : `${at} (no longer in Figma)`); };
  for (const [id, e] of Object.entries(official.anatomy || {})) keep(id, e, out.anatomy[id], `anatomy.${id}`);

  // the values a layer or a combination is chosen by, still there to choose
  const chosen = (w) => Object.entries(w).every(([k, v]) => { const p = out.props[k]; return p && (p.type !== 'enum' || (p.values || []).includes(v)); });
  const less = (w) => Object.fromEntries(Object.entries(w).filter(([k]) => !code.includes(k)));
  const named = (w) => Object.keys(w || {}).some((k) => code.includes(k)), off = (w) => Object.keys(w).some((k) => code.includes(k) && w[k] !== def[k]);
  // a layer goes after those of as many props or fewer, as the editor places one (variants.mjs slot)
  const place = (v) => { const n = Object.keys(v.when).length, i = v.combination ? -1 : out.variants.findIndex((x) => x.combination || Object.keys(x.when || {}).length > n); out.variants.splice(i < 0 ? out.variants.length : i, 0, v); };
  out.variants = out.variants || [];
  for (const v of official.variants || []) {
    const when = v.when || {}, at = `the layer at ${words(when)}`;
    if (named(when)) {
      if (off(when)) {
        const parts = [...Object.keys(v.set || {}).map((k) => fieldAt(k)[0]), ...(v.remove || []), ...Object.values(v.add || {}).map((e) => e.parent)].filter((id) => id && gone(id));
        if (!chosen(when)) say(`${at}: Figma no longer has every value it is chosen by`);
        else if (parts.length) say(`${at}: ${[...new Set(parts)].join(', ')} is no longer in Figma`);
        else place(structuredClone(v));
      } else {
        // it holds at the code-only prop's default alone: kept where Figma still draws the same there
        const i = out.variants.findIndex((x) => same(x, { ...v, when: less(when) }));
        if (i >= 0) out.variants[i] = structuredClone(v); else say(`${at}: Figma draws another there now, and cannot say it is only at ${words(Object.fromEntries(Object.entries(when).filter(([k]) => code.includes(k))))}`);
      }
      continue;
    }
    const there = out.variants.find((x) => same(x.when, when) && !x.combination === !v.combination);
    for (const [id, e] of Object.entries(v.add || {})) keep(id, e, there && there.add && there.add[id], at);
    const own = Object.entries(v.set || {}).filter(([k, x]) => setOwn(k, x, code, gen) && !(unread('part', fieldAt(k)[1], gen) && there && there.set && there.set[k] !== undefined));
    const bad = own.filter(([k, x]) => gone(fieldAt(k)[0]) || !chosen(when) || (there && there.set && from(there.set[k]) && there.set[k] !== x));
    for (const [k, x] of bad) say(`${at}: ${k} ${JSON.stringify(x)} in the official contract has no place in what Figma has now`);
    for (const [k, x] of Object.entries(v.set || {})) if (!own.some(([y]) => y === k)) {
      const cut = within(x, there && there.set && there.set[k], fieldAt(k)[1], gen).own;
      if (!cut.length) continue;
      if (there && there.set) keepIn(there.set, k, x, fieldAt(k)[1], at); else say(`${at}: ${k}: ${cut.join(', ')} in the official contract, and Figma sets nothing there now`);
    }
    if (bad.length || !own.length) continue;
    if (there) there.set = { ...there.set, ...Object.fromEntries(own) }; else place({ when: { ...when }, set: Object.fromEntries(own), ...(v.combination && { combination: true }) });
  }
  for (const x of (official.invalid || []).filter(named)) {
    // (one Figma still draws nothing at, said by the combinations it does draw: ruled out already)
    if (!off(x) && out.drawn && !drawnIn(out)(less(x))) continue;
    const i = Array.isArray(out.invalid) ? out.invalid.findIndex((y) => same(y, less(x))) : -1;
    if (off(x) && chosen(x) && (out.invalid === undefined || Array.isArray(out.invalid) || out.drawn)) out.invalid = [...(out.invalid || []), structuredClone(x)];
    else if (!off(x) && i >= 0) out.invalid = out.invalid.with(i, structuredClone(x)); // (a new list: drawnIn is made once of each)
    else say(`the combination ruled out at ${words(x)}: Figma no longer has it to rule out`);
  }
  for (const [id, w] of Object.entries(official.when || {})) {
    const own = Object.entries(w).filter(([k]) => code.includes(k));
    if (!own.length) continue;
    if (gone(id)) say(`when.${id}: ${id} is no longer in Figma`); else out.when = { ...out.when, [id]: { ...(out.when || {})[id], ...Object.fromEntries(own) } };
  }
  return { contract: out, conflicts };
}

/* A reading as Figma alone gives it: one stored with what a person typed into it (rederived) without that. */
export const readingOf = (c) => (typed(c) ? { ...askedOf(c, {}, { gen: true }), ...(c.unstated && { unstated: c.unstated }) } : c);
/* Whether a stored reading holds anything known to be no reading's. */
const typed = (c) => codeOnly(c).length > 0 || Object.keys(c).some((k) => known('contract', k)) || Object.values(c.props || {}).some((p) => Object.keys(p).some((f) => known('prop', f)))
  || [...Object.entries(c.anatomy || {}), ...(c.variants || []).flatMap((v) => Object.entries(v.add || {}))].some(([, e]) => Object.keys(e).some((f) => known('part', f) || within(e[f], undefined, f, true).own.length))
  || (c.variants || []).some((v) => Object.entries(v.set || {}).some(([k, x]) => known('part', fieldAt(k)[1]) || within(x, undefined, fieldAt(k)[1], true).own.length));
/* A component's reading derived again beside the one stored: `contract`, the derived one with what a person typed into the
   stored one kept, the derived one itself where nothing is; `conflicts`, as takeFrom's, with which nothing is to be
   written; `left`, what is not kept because an older derive.cjs may have written it: a default the reading now leaves out,
   a field no list names. */
export function rederived(stored, derived) {
  if (!isObject(stored) || same(stored, derived)) return { contract: derived, conflicts: [], left: [] };
  const left = [], miss = (place, o, r, at) => { for (const f of Object.keys(o || {})) if ((!r || r[f] === undefined) && unnamed(place, f)) left.push(`${at}${f}: ${JSON.stringify(o[f])}`); };
  miss('contract', stored, derived, '');
  for (const [k, p] of Object.entries(stored.props || {})) if (p && p.only !== 'code') { const r = (derived.props || {})[k]; miss('prop', p, r, `props.${k}.`); if (r && p.default !== undefined && r.default === undefined) left.push(`props.${k}.default: ${JSON.stringify(p.default)}`); }
  for (const [id, e] of Object.entries(stored.anatomy || {})) miss('part', e, (derived.anatomy || {})[id], `anatomy.${id}.`);
  return typed(stored) ? { ...takeFrom(stored, derived, { gen: true }), left } : { contract: derived, conflicts: [], left };
}
