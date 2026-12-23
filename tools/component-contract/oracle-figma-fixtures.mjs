/* The layers and the by-name judge oracle-figma.mjs's two suites share (test-oracle-figma.mjs, test-oracle-figma-stated.mjs). */
import { shownKids, compareContract as judged, propsOfDefs } from './oracle-figma.mjs';

/* The fixtures below are written by name, with no recorded ids: this gives each layer an id as Figma writes one (inside an
   instance, I<instance>;<layer>) and says which part each is by its name, so the judge pairs by id as it does a stored walk.
   A case about the pairing itself gives its own `layerParts` and is judged as written. */
const camel = (x) => String(x).replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^./, (c) => c.toLowerCase());
const propOf = (ids, ref) => ids[ref] ?? ids[String(ref).replace(/#[^#]*$/, '')];
function byName(flat, variant, propIds, { sameVersion = true } = {}) {
  const found = new Map([['root', variant]]), ambiguous = new Map(), taken = new Set([variant]);
  const depth = (id) => { let d = 0; for (let p = flat[id] && flat[id].parent; p; p = flat[p] && flat[p].parent) d++; return d; };
  const ids = Object.keys(flat).filter((id) => id !== 'root').sort((a, b) => depth(a) - depth(b));
  const baseOf = (id) => { const last = id.slice(id.lastIndexOf('/') + 1); const m = /^(.*)_(\d+)$/.exec(last); return m ? { base: m[1], nth: +m[2] } : { base: last, nth: 1 }; };
  const fits = (part, base, c) => {
    if (part.name) return part.name === c.name;
    if (camel(c.name) === base) return true;
    // (a part a swap property drives is the layer that property drives, whatever the swapped-in component names it)
    const swap = c.componentPropertyReferences && c.componentPropertyReferences.mainComponent;
    if (part.swappedBy && swap && propOf(propIds, swap) === part.swappedBy) return true;
    const ref = c.componentPropertyReferences && c.componentPropertyReferences.visible, pid = ref && propOf(propIds, ref);
    return !!pid && base === pid + camel(c.name).replace(/^./, (x) => x.toUpperCase());
  };
  for (const id of ids) {
    const part = flat[id], parent = found.get(part.parent || 'root');
    if (!parent) continue;
    const { base, nth } = baseOf(id);
    const fit = shownKids(parent).filter((c) => fits(part, base, c));
    if (!fit.length) continue;
    // the parts of this parent that the same layers would fit
    const siblings = ids.filter((x) => (flat[x].parent || 'root') === (part.parent || 'root') && baseOf(x).base === base && (flat[x].name || null) === (part.name || null));
    // (fewer parts than layers, each numbered within the layers' count: a contract keeps only some of an instance's rows,
    // and a part's number is its place among every layer of that name, hidden ones too, as derive's paths() counts)
    // (a number counts the drawn layers of one exact name, as derive's paths() counts the walk's, which keeps no hidden
    // one; the file read is the version the snapshot read, so no twin is new; a number past the count, or names differing
    // in case, stays ambiguous; so do fewer parts than layers in a main read at another version, sameVersion false)
    const byNumber = new Set(fit.map((x) => x.name)).size === 1 && siblings.every((x) => baseOf(x).nth <= fit.length)
      && (siblings.length === fit.length || (sameVersion && siblings.length < fit.length));
    const c = fit.length === 1 ? fit[0] : byNumber ? fit[nth - 1] : null;
    if (c && !taken.has(c)) { found.set(id, c); taken.add(c); continue; }
    ambiguous.set(id, fit.map((x) => `${x.name} (#${shownKids(parent).indexOf(x) + 1})`));
  }
  return { found, ambiguous, taken };
}
export function compareContract(name, raw, contract, cx, ...rest) {
  if (cx.layerParts) return judged(name, raw, contract, cx, ...rest);
  const doc = structuredClone(raw), tops = doc.type === 'COMPONENT_SET' ? doc.children : [doc], instances = [];
  let n = 0;
  const number = (node, pre) => {
    const ids = new Map([[node.id, null]]);
    for (const c of node.children || []) {
      const was = c.id, own = `n${++n}`; c.id = pre ? `${pre};${own}` : own; ids.set(was, c.id);
      for (const [a, b] of number(c, c.type === 'INSTANCE' ? (pre ? c.id : `I${c.id}`) : pre)) if (b && !ids.has(a)) ids.set(a, b);
      if (c.type === 'INSTANCE') { instances.push(c); for (const o of c.overrides || []) if (o.id === was) o.id = c.id; else if (ids.has(o.id)) o.id = ids.get(o.id); }
    }
    return ids;
  };
  // (and what points at a layer of the same variant points at its new id)
  const follow = (o, ids) => { for (const [k, x] of Object.entries(o || {})) if ((k === 'destinationId' || k === 'sourceNodeId') && ids.get(x)) o[k] = ids.get(x); else if (x && typeof x === 'object') follow(x, ids); };
  for (const v of tops) follow(v, number(v, null));
  const partsIn = (c, roots, props, idIn) => {
    const at = new Map();
    for (const r of roots) for (const [id, l] of byName(c.anatomy, r, propsOfDefs(props(r) || {}, c.props || {})).found) if (id !== 'root' && !at.has(idIn(r, l.id))) at.set(idIn(r, l.id), id);
    for (const id of Object.keys(c.anatomy)) if (![...at.values()].includes(id)) at.set(`gone ${id}`, id);
    return at;
  };
  const inside = (r, id) => { const x = id.slice(r.id.replace(/^I/, '').length + 2); return x.includes(';') ? `I${x}` : x; };
  const layerParts = (c) => (c === contract ? partsIn(c, tops, () => doc.componentPropertyDefinitions, (_, id) => id) : partsIn(c, instances, (r) => r.componentProperties, inside));
  return judged(name, doc, contract, { ...cx, layerParts }, ...rest);
}
export const ctx = { styles: { 'S:1': { name: 'Body/md' }, 'S:2': { name: 'Brand/fill' } }, components: { 'C:9': { key: 'k-icon', name: 'Size=16', componentSetId: 'CS:9' }, 'C:8': { key: 'k-swap', name: 'Star' } }, componentSets: { 'CS:9': { key: 'kset-icon', name: 'Icon' }, 'SET:1': { key: 'kset', name: 'Chip', description: 'A chip.' } } };
export const T = (x, y) => [[1, 0, x], [0, 1, y]];
