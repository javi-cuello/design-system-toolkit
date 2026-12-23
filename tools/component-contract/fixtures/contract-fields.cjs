/*
 * Loaded ahead of test-contract.mjs (node -r) by contract-fields.mjs `contractFieldsJson`: every contract derive.cjs returns
 * there is walked, and the fields it holds are written to CONTRACT_FIELDS_OUT, by place: `contract` (its own top),
 * `prop`, `variant`, `part`, and under a part its path of keys (`layout.grid`). A list's items are one place. A key that is no
 * lower-case identifier is a name the design gave (a token, a layer, a prop value), never a field of the contract's; a
 * design's name that looks like one (a mode collection "theme") stays, the one thing this cannot tell apart.
 *
 * With CONTRACT_FIELDS_KNOWN (derive's list), loaded ahead of test-to-code.mjs instead: every part css.mjs `declarations`
 * is given there is kept, and at the end each field of it derive never writes is taken out and the part written again.
 * One whose CSS then differs is read; one only copied, or only said to be unread, is not.
 */
const Module = require('node:module'), fs = require('node:fs');
const at = {}, known = process.env.CONTRACT_FIELDS_KNOWN && JSON.parse(process.env.CONTRACT_FIELDS_KNOWN);
const note = (place, k) => (at[place] ||= new Set()).add(k);
const walk = (o, place) => {
  if (Array.isArray(o)) for (const x of o) walk(x, place);
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (/^[a-z][A-Za-z0-9]*$/.test(k)) { note(place, k); walk(v, place === 'part' ? k : `${place}.${k}`); }
};
const take = (c) => {
  if (!c?.anatomy) return;
  for (const k of Object.keys(c)) note('contract', k);
  for (const p of Object.values(c.props || {})) for (const k of Object.keys(p)) note('prop', k);
  for (const e of Object.values(c.anatomy)) walk(e, 'part');
  for (const v of c.variants || []) {
    for (const k of Object.keys(v)) note('variant', k);
    for (const e of Object.values(v.add || {})) walk(e, 'part');
    // (`content/label.border.width`: the field is what follows the part's own name)
    for (const [k, x] of Object.entries(v.set || {})) { const dot = k.indexOf('.', k.lastIndexOf('/') + 1); if (dot > 0) walk(k.slice(dot + 1).split('.').reduceRight((inner, key) => ({ [key]: inner }), x), 'part'); }
  }
};
const watchDerive = () => {
  const load = Module._load;
  Module._load = function first(request, ...rest) {
    const m = load.call(this, request, ...rest);
    if (!/[\\/]derive\.cjs$/.test(request)) return m;
    Module._load = load;
    const { derive } = m;
    m.derive = (...a) => { const c = derive(...a); take(c); return c; };
    return m;
  };
};
const watchCss = () => {
  const calls = [];
  let write;
  // each field derive never writes, as [its place, its name, the keys that reach it]
  const unknown = (o, place, keys = []) => (Array.isArray(o) ? o.flatMap((x, i) => unknown(x, place, [...keys, i]))
    : o && typeof o === 'object' ? Object.entries(o).filter(([k]) => /^[a-z][A-Za-z0-9]*$/.test(k)).flatMap(([k, v]) => [...(known[place]?.includes(k) ? [] : [[place, k, [...keys, k]]]), ...unknown(v, place === 'part' ? k : `${place}.${k}`, [...keys, k])]) : []);
  globalThis.__watchDeclarations = (real) => { write = real; return (e, ...rest) => { const fields = unknown(e, 'part'); if (fields.length) calls.push([structuredClone(e), rest, fields]); return real(e, ...rest); }; };
  // (a module cannot be patched once loaded: whoever imports css.mjs is given this one, which holds the real one's exports)
  Module.registerHooks({
    resolve: (request, context, next) => { const r = next(request, context); return /\/component-contract\/css\.mjs$/.test(r.url) && !context.parentURL?.endsWith('css.mjs?watched') ? { ...r, url: `${r.url}?watched` } : r; },
    load: (url, context, next) => (url.endsWith('css.mjs?watched') ? { format: 'module', shortCircuit: true, source: `export * from './css.mjs'; import { declarations as real } from './css.mjs'; export const declarations = globalThis.__watchDeclarations(real);` } : next(url, context)),
  });
  return () => {
    for (const [e, rest, fields] of calls) for (const [place, k, keys] of fields) {
      if (at[place]?.has(k)) continue;
      const less = structuredClone(e);
      delete keys.slice(0, -1).reduce((o, key) => o[key], less)[k];
      // (a part that cannot be written without the field says nothing of what the field does)
      try { if (JSON.stringify(write(e, ...rest).decls) !== JSON.stringify(write(less, ...rest).decls)) note(place, k); } catch { /* not said */ }
    }
  };
};
const settle = known ? watchCss() : watchDerive();
process.on('exit', () => { settle?.(); fs.writeFileSync(process.env.CONTRACT_FIELDS_OUT, JSON.stringify(Object.fromEntries(Object.keys(at).sort().map((k) => [k, [...at[k]].sort()])))); });
