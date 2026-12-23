/*
 * tools/parity/placed.mjs — what an instance places: its library spec, the
 * variant of it, its properties and their types, and what of that a run could
 * not tell. Read by the adapter (adapt.mjs), the gates and the run.
 */
import { createRequire } from 'node:module';
import { bareProp, componentOfInstance } from '../component-contract/layers.mjs';
import { variantValues } from '../shared/names.js';
import { compareNames } from '../shared/output.mjs';

const { nameOf } = createRequire(import.meta.url)('../snapshot/graph.cjs');

/*
 * The library spec an instance places, read by the published key the snapshot
 * records beside the name (`instanceOfKey`: the set's key where there is one,
 * as a spec stores its own `key`). The name answers only where no key can: the
 * instance records none, or the spec of that name stores none. A key no spec
 * stores is a component this repo does not build, never matched by its name:
 * a frame's `p / After=h2` is the library's `Block/p`, and another `p` may
 * share the name (report 19788f79). One index per library, so the run says
 * what each set holds: `byName` every component the name answered, the
 * instance recording no key; `unkeyed` every one it answered because the
 * stored spec records none; `elsewhere` every name a spec has under another key than the instance's
 * (so left unresolved), `ambiguous` every key two specs store, which answers
 * neither; `missing` every name no spec has, with the keys its instances
 * record; `typed` every prop read by its own name's ending, for want of a
 * type stated by the instance or stored.
 */
const INDEXES = new WeakMap();
export function libraryIndex(library) {
  if (!library) return null;
  if (INDEXES.has(library)) return INDEXES.get(library);
  const byKey = new Map(), ambiguous = new Set();
  for (const [name, spec] of library) {
    if (!spec || !spec.key) continue;
    if (byKey.has(spec.key)) ambiguous.add(spec.key); else byKey.set(spec.key, name);
  }
  const index = {
    byName: new Set(),
    unkeyed: new Set(),
    elsewhere: new Set(),
    missing: new Map(),
    typed: new Set(),
    ambiguous,
    /** → { name, spec, by: 'key' | 'name' }, or null where the library stores no spec the instance places */
    of(n) {
      if (!n || !(n.instanceOf || n.instanceOfKey)) return null;
      const k = n.instanceOfKey;
      if (k && ambiguous.has(k)) return null;
      if (k && byKey.has(k)) return { name: byKey.get(k), spec: library.get(byKey.get(k)), by: 'key' };
      const name = nameOf(n.instanceOf, (x) => library.has(x));
      const spec = library.get(name);
      if (spec && k && spec.key) index.elsewhere.add(name);
      if (!spec) index.missing.set(name, (index.missing.get(name) || new Set()).add(k || null));
      if (!spec || (k && spec.key)) return null;
      (k ? index.unkeyed : index.byName).add(name);
      return { name, spec, by: 'name' };
    },
    /** whether the library stores a spec this instance names but cannot be said to place: its key is another's, or two
        specs' — its props then have no type to read, and are left unasserted (never typed by their own names) */
    refused(n) {
      const k = n && n.instanceOfKey;
      if (!k || byKey.has(k) && !ambiguous.has(k)) return false;
      if (ambiguous.has(k)) return true;
      const name = nameOf(n.instanceOf, (x) => library.has(x)), spec = library.get(name);
      // (recorded here too: a refused instance's props are never read, so `of` may never be asked about it)
      if (spec && spec.key) index.elsewhere.add(name);
      return !!(spec && spec.key);
    },
  };
  INDEXES.set(library, index);
  return index;
}
/*
 * What the documents of a run could not state, in the one shape (toolkit-standard §D 15). A gap is an assertion with
 * nothing to compare, or a property whose type the instance does not settle, at its layer, or an instance whose library
 * spec cannot be told, at its component; assisted is a spec found by name and a prop typed by its own name's ending. An
 * icon has no spec to store, so one whose exact key `snapshot` records among its icons is no gap. A layer is measured
 * in many variants and tiers, and is one gap.
 */
export function unstated(docs, library, snapshot = null) {
  const ix = libraryIndex(library), gaps = [], assisted = {};
  for (const d of docs) for (const a of d.assertions) if (a.kind === 'unresolved') gaps.push({ at: d.layer, kind: a.prop, why: `${a.from} does not resolve` });
  for (const d of docs) if ((d.tokens || []).some((t) => t.reactions)) gaps.push({ at: d.layer, kind: 'reactions', why: 'a prototype\'s reactions, which no CSS states' });
  for (const d of docs) for (const { prop, why } of [...(d.untyped || []), ...d.assertions.flatMap((a) => a.untyped || [])]) gaps.push({ at: d.layer, kind: 'prop-type', why: `${prop}: ${why}` });
  const once = () => [...new Map(gaps.map((g) => [JSON.stringify([g.at, g.kind, g.why]), g])).values()];
  if (!ix) return { gaps: once(), assisted };
  for (const at of ix.elsewhere) gaps.push({ at, kind: 'library', why: 'the stored spec of the name has another key (take the snapshot again, or store that component)' });
  for (const at of ix.ambiguous) gaps.push({ at, kind: 'library', why: 'two stored specs carry the key' });
  const icons = new Set(Object.values(((snapshot || {})._meta || {}).sources || {}).flatMap((s) => Object.keys((s.owns || {}).iconFiles || {})));
  for (const [at, keys] of ix.missing) if (![...keys].every((k) => icons.has(k))) gaps.push({ at, kind: 'library', why: 'the library stores no spec of the name' });
  const named = [...ix.byName, ...ix.unkeyed];
  if (named.length) assisted['library-by-name'] = [...new Set(named)];
  if (ix.typed.size) assisted['prop-by-name'] = [...ix.typed];
  return { gaps: once(), assisted };
}
/** The same as lines to print: a line a kind, its count, its first names and its first reasons. */
export function unstatedLines({ gaps, assisted }) {
  const some = (list, max) => { const l = [...new Set(list)].sort(compareNames); return `${l.slice(0, max).join(', ')}${l.length > max ? `, and ${l.length - max} more` : ''}`; };
  const kinds = [...new Set(gaps.map((g) => g.kind))].sort(compareNames).map((kind) => {
    const of = gaps.filter((g) => g.kind === kind);
    return `  ${kind} ${of.length}: ${some(of.map((g) => g.at), 10)} (${some(of.map((g) => g.why), 3)})`;
  });
  return [...kinds, ...Object.entries(assisted).map(([rule, names]) => `  supplied by a rule, ${rule} ${names.length}: ${some(names, 10)}`)];
}
/*
 * The variant of its spec an instance places, and what said so (`by`):
 *   stated   its recorded name is `<component> / <variant>`, so the one
 *            variant whose name ends it after " / "; or its own props give the
 *            value of each axis one variant has
 *   drawing  a component outside a set is its own drawing, stored under the
 *            component's name beside any the walk took with a boolean off
 *   default  it states neither, so it is what Figma places unasked: the set's
 *            default, where the walk records it (`defaultVariant`)
 * Null where none is so, and where it states a variant the spec does not hold:
 * never the first variant in place of a named one.
 */
export function placedVariant(n, found) {
  if (!found || !found.spec) return null;
  const { spec } = found, vs = spec.variants || [];
  const io = String(n.instanceOf || '');
  const by = (how, hits) => (hits.length === 1 ? { variant: hits[0], by: how } : null);
  const named = found.by === 'name' ? io.slice(found.name.length + 3) : '';
  const stated = by('stated', vs.filter((x) => (found.by === 'name' ? x.name === named : io.endsWith(` / ${x.name}`))));
  if (stated) return stated;
  const axes = Object.keys(spec.props || {}).filter((k) => Array.isArray(spec.props[k]));
  if (!spec.set && !spec.defaultVariant && !axes.length) {
    return by('drawing', vs.length === 1 ? vs : vs.filter((x) => x.name === spec.name || x.name === spec.figmaName));
  }
  if (named || io.includes(' / ')) return null;
  const values = propsOf(n), said = axes.filter((k) => k in values);
  // (the name of an axis, held on the instance by two properties that are not it: its value is not stated)
  if (axes.some((k) => k in (n.props || {}) && !(k in values))) return null;
  // (a variant drawn once more with a boolean the other way, `<variant>, <boolean>=False`, is no second variant)
  const again = (x) => Object.keys(spec.props).some((p) => spec.props[p] === 'BOOLEAN' && ['True', 'False'].some((b) => x.name.endsWith(`, ${p}=${b}`) && vs.some((y) => x.name === `${y.name}, ${p}=${b}`)));
  if (said.length) return by('stated', vs.filter((x) => { const at = variantValues(x.name); return !again(x) && said.every((k) => at[k] === String(values[k])); }));
  return by('default', vs.filter((x) => x.name === spec.defaultVariant));
}
export const variantOf = (n, found) => (placedVariant(n, found) || {}).variant || null;
/*
 * A property's type: what the instance states (`propTypes`, snapshot
 * 0.153.0), else read from the library component it places (its spec's
 * `props`: TEXT, BOOLEAN, INSTANCE_SWAP or a variant's values). The name is the fallback, for an instance
 * of an older snapshot, of a component the project does not store: " text" and " swap"
 * were how a library said it until one renamed every property to house
 * standards (13 Oct: `Label text` became `Label`, `Icon swap (20)` became
 * `Icon (20)`), and a hugging button lost its text slack to the guess.
 */
/** The type an instance states for a property, by Figma's key less its id, as `props` is keyed: { type }, or { why }
 *  where it settles none, with the full `keys` of those sharing the name; null where the snapshot states no types. */
export function statedType(n, key) {
  if (!n.propTypes) return null;
  if (bareProp(key) !== key && key in n.propTypes) return { type: n.propTypes[key] }; // (asked by its full key, `propValues`)
  const held = Object.keys(n.propTypes).filter((k) => bareProp(k) === bareProp(key));
  if (held.length === 1) return { type: n.propTypes[held[0]] };
  return { why: held.length ? 'two properties share the name, and which of them the page answers is not stated' : 'the instance states no type for it', keys: held };
}
/** An instance's properties with their values, two of one name each by its full key (`propValues`), where `props` holds
 *  the last one's alone. */
export function propsOf(n) {
  if (!n.propValues) return n.props || {};
  const twins = new Set(Object.keys(n.propValues).map(bareProp));
  return { ...Object.fromEntries(Object.entries(n.props || {}).filter(([k]) => !twins.has(k))), ...n.propValues };
}
/** `library`: component name → its spec */
export function propTypeIn(library, n, key) {
  const stated = statedType(n, key);
  if (stated) return stated.type || null;
  const ix = libraryIndex(library);
  if (ix && ix.refused(n)) return null;
  const found = ix && (n.instanceOf || n.instanceOfKey) ? ix.of(n) : null;
  const props = found && found.spec.props;
  if (props && key in props) return props[key];
  const type = / text( \(\d+\))?$/i.test(key) ? 'TEXT' : / swap( \(\d+\))?$/i.test(key) ? 'INSTANCE_SWAP' : null;
  if (type && ix) ix.typed.add(`${componentOfInstance(String(n.instanceOf || '')) || n.name}.${key}`);
  return type;
}
