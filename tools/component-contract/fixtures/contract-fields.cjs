/*
 * Loaded ahead of test-contract.mjs (node -r) by coverage.mjs `contractFieldsJson`: every contract derive.cjs returns
 * there is walked, and the fields it holds are written to CONTRACT_FIELDS_OUT, by place: `contract` (its own top),
 * `prop`, `variant`, `part`, and under a part its path of keys (`layout.grid`). A list's items are one place. A key that is no
 * lower-case identifier is a name the design gave (a token, a layer, a prop value), never a field of the contract's; a
 * design's name that looks like one (a mode collection "theme") stays, the one thing this cannot tell apart.
 */
const Module = require('node:module'), fs = require('node:fs');
const at = {};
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
const load = Module._load;
Module._load = function first(request, ...rest) {
  const m = load.call(this, request, ...rest);
  if (!/[\\/]derive\.cjs$/.test(request)) return m;
  Module._load = load;
  const { derive } = m;
  m.derive = (...a) => { const c = derive(...a); take(c); return c; };
  return m;
};
process.on('exit', () => fs.writeFileSync(process.env.CONTRACT_FIELDS_OUT, JSON.stringify(Object.fromEntries(Object.keys(at).sort().map((k) => [k, [...at[k]].sort()])))));
