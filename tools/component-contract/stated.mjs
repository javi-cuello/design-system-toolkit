/* What of an official contract Figma can say, and what only the contract says: the one place that splits the two, so a
   difference asked of a designer (official.mjs behind) and a reading taken from Figma (the contract editor's take-figma)
   agree on it. What only the contract says is
   - a prop that is code's alone (`only: 'code'`), and every layer, combination, condition or words that name it;
   - a field no reading of Figma writes: one of a prop or a part that contract-fields.json does not list (derive.cjs's own
     output) and no feature gives a Figma field (feature-fields.mjs), such as a prop's `only` or a part's `cursor`;
   - a value the reading says it could not read: its own `unstated` gaps, and a prop's default it leaves out, which
     derive.cjs writes wherever the walk records one.
   A field inside a part's field (`border.borderStyle`) is not split: it is a difference like any other, said in the brief. */
import CONTRACT_FIELDS from './contract-fields.json' with { type: 'json' };
import { FEATURE_FIELDS, noFigmaFieldAt } from './feature-fields.mjs';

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
  // and an icon's folded clip (derive's clipFolded): a combination as an invalid one, but one emptied holds everywhere
  const atDefault = (x) => (Object.keys(x).some((k) => k in def && x[k] !== def[k]) ? [] : [Object.fromEntries(Object.entries(x).filter(([k]) => !(k in def)))]);
  // (and a hug kept at a size, derive's hugHeld, alike)
  const atDefaults = (m) => (m && typeof m === 'object' ? Object.fromEntries(Object.entries(m).map(([id, cs]) => [id, (Array.isArray(cs) ? cs : []).flatMap(atDefault)]).filter(([, cs]) => cs.length)) : undefined);
  const clipFolded = atDefaults(contract.clipFolded), hugHeld = atDefaults(contract.hugHeld);
  return { ...contract, props, variants, ...(invalid !== undefined && { invalid }), ...(clipFolded && { clipFolded }), ...(hugHeld && { hugHeld }) };
}

const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x);
export const same = (a, b) => JSON.stringify(sorted(a ?? null)) === JSON.stringify(sorted(b ?? null));

const unread = (place, f) => !CONTRACT_FIELDS.fields[place].includes(f) && (!FEATURE_FIELDS.has(`${place}.${f}`) || noFigmaFieldAt(`${place}.${f}`));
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
const propOwn = (p, r) => Object.keys(p).filter((f) => p[f] !== undefined && (!r || r[f] === undefined) && (unread('prop', f) || (r && f === 'default')));
/* A part's, beside the reading's part where it has one. */
const partOwn = (id, e, r, lost, code) => Object.keys(e).filter((f) => e[f] !== undefined && (((!r || r[f] === undefined) && (unread('part', f) || lost.some(([i, x]) => i === id && x === f))) || (f === 'content' && code.includes(from(e[f])))));
const setOwn = (key, v, code) => { const f = fieldAt(key)[1]; return unread('part', f) || (f === 'content' && code.includes(from(v))); };

/* The official contract as Figma could say it, beside Figma's reading of it: what is left to differ is Figma's to change. */
export function askedOf(official, reading) {
  const code = codeOnly(official), c = structuredClone(figmaSide(official)), lost = unreadable(reading), was = reading.anatomy || {};
  for (const [k, p] of Object.entries(c.props || {})) for (const f of propOwn(p, (reading.props || {})[k])) delete p[f];
  // (words a code-only prop gives: Figma's are the ones it draws in their place)
  const clean = (id, e, r) => { for (const f of partOwn(id, e, r, lost, code)) if (f === 'content' && r && r.content !== undefined && !from(r.content)) e.content = r.content; else delete e[f]; };
  for (const [id, e] of Object.entries(c.anatomy || {})) clean(id, e, was[id]);
  if (c.variants) c.variants = c.variants.flatMap((v) => {
    const own = Object.keys(v.set || {}).filter((k) => setOwn(k, v.set[k], code)), there = (reading.variants || []).find((x) => same(x.when, v.when) && !x.combination === !v.combination);
    for (const [id, e] of Object.entries(v.add || {})) clean(id, e, there && there.add && there.add[id]);
    for (const k of own) if (there && there.set && there.set[k] !== undefined && !from(there.set[k])) v.set[k] = there.set[k]; else delete v.set[k];
    if (own.length && !Object.keys(v.set).length) { delete v.set; if (!v.add && !v.remove) return []; }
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
export function takeFrom(official, reading) {
  const out = structuredClone(reading), code = codeOnly(official), conflicts = [], lost = unreadable(reading);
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
    } else for (const f of propOwn(p, r)) {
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

  const keep = (id, e, r, at) => { for (const f of partOwn(id, e, r, lost, code)) {
    if (!r) say(`${at}.${f}: ${JSON.stringify(e[f])} in the official contract, and Figma no longer has ${id} there`);
    else if (f === 'content' && from(r.content) && r.content !== e.content) say(`${at}.content: ${e.content} in the official contract, ${r.content} in Figma`);
    else r[f] = structuredClone(e[f]);
  } };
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
    const own = Object.entries(v.set || {}).filter(([k, x]) => setOwn(k, x, code) && !(unread('part', fieldAt(k)[1]) && there && there.set && there.set[k] !== undefined));
    const bad = own.filter(([k, x]) => gone(fieldAt(k)[0]) || !chosen(when) || (there && there.set && from(there.set[k]) && there.set[k] !== x));
    for (const [k, x] of bad) say(`${at}: ${k} ${JSON.stringify(x)} in the official contract has no place in what Figma has now`);
    if (bad.length || !own.length) continue;
    if (there) there.set = { ...there.set, ...Object.fromEntries(own) }; else place({ when: { ...when }, set: Object.fromEntries(own), ...(v.combination && { combination: true }) });
  }
  for (const x of (official.invalid || []).filter(named)) {
    const i = Array.isArray(out.invalid) ? out.invalid.findIndex((y) => same(y, less(x))) : -1;
    if (off(x) && chosen(x) && (out.invalid === undefined || Array.isArray(out.invalid))) out.invalid = [...(out.invalid || []), structuredClone(x)];
    else if (!off(x) && i >= 0) out.invalid[i] = structuredClone(x);
    else say(`the combination ruled out at ${words(x)}: Figma no longer has it to rule out`);
  }
  for (const [id, w] of Object.entries(official.when || {})) {
    const own = Object.entries(w).filter(([k]) => code.includes(k));
    if (!own.length) continue;
    if (gone(id)) say(`when.${id}: ${id} is no longer in Figma`); else out.when = { ...out.when, [id]: { ...(out.when || {})[id], ...Object.fromEntries(own) } };
  }
  return { contract: out, conflicts };
}
