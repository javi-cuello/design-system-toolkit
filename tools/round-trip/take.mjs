/* take: a hand-written start into the contract's form (stage-0-m2-button.md step 3). It reads the start's contracts,
   its tokens through their resolver, and the table; every fact it writes names its source, the start's file and JSON
   pointer. A place the start is silent on follows the masterplan's one rule: filled where a published answer gives a
   value, with that answer as its source, and told; asked where the call is the author's; refused only where no source
   gives one. */
import fs from 'node:fs';
import path from 'node:path';
import { ariaRoles } from '../shared/kb-facts.mjs';
import { clashOf, clashSaid } from '../shared/web-names.mjs';
import { fileURLToPath } from 'node:url';
import { fact, FORM, MODE_TAKEN, pointer, readJson, TOKEN_REF } from './contract.mjs';
import { reach, expand, loadSources } from './table-sources.mjs';
import { INHERITED } from './css-words.mjs';
import { tripLost } from './losses.mjs';

const CONTRACTS = 'contracts';
const TOKENS = 'tokens';
const RESOLVER = 'tokens.resolver.json';
const CONTRACT_FILE = /^(.+)\.contract\.json$/;
/* The keys a hand-written contract may hold at each place; any other is a word the tool does not know, named and kept. */
const KNOWN = {
  top: ['form', 'id', 'name', 'folder', 'description', 'modes', 'kind', 'props', 'parts', 'looks', 'states', 'events', 'unstated'],
  kind: ['is', 'confirmed', 'settings', 'parts'],
  // our words (type, values, default, required, sample): the keys of a prop in the hand-written contract's own form
  prop: ['type', 'values', 'default', 'required', 'sample'],
  part: ['id', 'parent', 'order', 'element', 'text', 'placed', 'attrs'],
  look: ['part', 'when', 'set', 'untokened'],
  state: ['is', 'figma', 'by', 'from'],
  event: ['from'],
  unstated: ['at', 'kind', 'why', 'settles'],
};
/* The published lists an unstated place is filled from, each read from its file, never quoted: html-names.json's
   elements and yes-or-no attributes here, and below the two files defaults.mjs generates. Their versions are the
   files' own. */
const HERE = path.dirname(fileURLToPath(import.meta.url));
const HTML_NAMES = 'tools/ui-check/vendor/html-names.json';
const htmlNames = readJson(HERE, '..', '..', HTML_NAMES);
/* The two files defaults.mjs generates: webref's CSS properties (initial value, whether they inherit, what they apply to, a
   shorthand's longhands), and the browser's answers on each element alone (what a rule of its own stylesheet declares,
   and its DOM property for an HTML name left out). take never fills from the machine's computed values. */
const initials = readJson(HERE, 'css-initials.json');
const answers = readJson(HERE, 'browser-answers.json');
/* The resolver's version, the one form of it take reads (DTCG resolver 2025.10, its `version`). */
const RESOLVER_VERSION = '2025.10';
/* A property's initial value as webref states it for the property itself (box-shadow: none); a shorthand that states
   none ("see individual properties") takes its longhands' initials in order, four equal sides written once
   (css-backgrounds-3's border-width: medium for each side); one whose initial is not a value ("depends on user agent")
   has none. */
const initialOf = (css) => {
  const m = initials.properties[css];
  if (!m) return null;
  if (!/^(see|depends)\b/.test(m.initial)) return m.initial;
  if (!m.longhands) return null;
  const each = m.longhands.map(initialOf);
  if (each.some((v) => v == null)) return null;
  return each.length === 4 && new Set(each).size === 1 ? each[0] : each.join(' ');
};
/* A part a caller fills, drawn in Figma as a frame (the plan's reading, row 31). */
const SLOT = 'slot';
/* A plain quantity in a look's value, once its token references are taken out: a number (CSS's <number>, with or
   without a unit, in a colour function too) or a hex colour (css-color-4 §5.2). */
const PLAIN = /(?<![\w-])[-+]?(?:\d+\.?\d*|\.\d+)|#[0-9a-f]{3,8}\b/i;


/* The tokens of the start: { tokens: Map(path → { type, collection, value, source }), modes: fact value and source,
   faults, told, asked }. */
function takeTokens(start) {
  const faults = [], told = [], asked = [];
  const dir = path.join(start, TOKENS);
  const file = `${TOKENS}/${RESOLVER}`;
  if (!fs.existsSync(path.join(dir, RESOLVER))) return { faults: [`${file}: /: the start holds no token resolver`], told, asked, tokens: new Map(), modes: [] };
  const res = readJson(dir, RESOLVER);
  const leaves = (rel, at) => {
    const out = [];
    const walk = (node, keys) => {
      if (node && typeof node === 'object' && Object.hasOwn(node, '$value')) { out.push({ path: keys.join('.'), node, at: [...keys, '$value'], file: `${TOKENS}/${rel}` }); return; }
      if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) walk(v, [...keys, k]);
    };
    walk(readJson(dir, rel), at);
    return out;
  };
  const valueOf = (leaf) => {
    const v = leaf.node.$value, t = leaf.node.$type, where = `${leaf.file}: ${pointer(leaf.at)}`;
    if (t === 'dimension' && v && typeof v === 'object' && Object.hasOwn(v, 'value') && Object.hasOwn(v, 'unit')) return `${v.value}${v.unit}`;
    /* A colour is its colour space and its components (DTCG 2025.10, color: both required, hex an optional fallback):
       srgb alone is read, its components as bytes; a hex beside them says the same colour, or neither is taken. An
       alpha below 1 is not read yet, never dropped. */
    if (t === 'color' && v && typeof v === 'object') {
      if (v.colorSpace !== 'srgb') { faults.push(`${where}/colorSpace: the colour space ${JSON.stringify(v.colorSpace)} is not read yet: srgb is`); return null; }
      const c = v.components;
      if (!Array.isArray(c) || c.length !== 3 || c.some((x) => typeof x !== 'number' || x < 0 || x > 1)) { faults.push(`${where}/components: srgb's components are three numbers from 0 to 1`); return null; }
      if (Object.hasOwn(v, 'alpha') && v.alpha !== 1) { faults.push(`${where}/alpha: a colour with an alpha of ${JSON.stringify(v.alpha)} is not read yet`); return null; }
      const hex = `#${c.map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
      if (Object.hasOwn(v, 'hex') && String(v.hex).toLowerCase() !== hex) { faults.push(`${where}/hex: the hex ${JSON.stringify(v.hex)} is not the components' ${hex}, and neither is taken`); return null; }
      return hex;
    }
    faults.push(`${where}: a token of type ${t} in this shape is not read yet`);
    return null;
  };
  /* A token is defined once: one in two sets, two files of a set, two modifiers or a set and a modifier is refused,
     naming both, never one written over the other. `from` says where each was read. */
  const tokens = new Map(), from = new Map();
  if (res.version !== RESOLVER_VERSION) faults.push(`${file}: /version: the resolver's version is ${JSON.stringify(res.version)}; take reads ${RESOLVER_VERSION}`);
  /* A set or a modifier applies only where resolutionOrder names it (DTCG resolver 2025.10): each one the resolver holds
     is named there, or refused by its place, never applied unasked. */
  const ordered = new Set();
  if (!Array.isArray(res.resolutionOrder)) faults.push(`${file}: /resolutionOrder: the resolver states no resolution order, so no set or modifier is applied`);
  else res.resolutionOrder.forEach((r, i) => {
    const m = /^#\/(sets|modifiers)\/([^/]+)$/.exec(r?.$ref ?? '');
    if (!m || !Object.hasOwn(res[m[1]] || {}, m[2])) faults.push(`${file}: ${pointer(['resolutionOrder', i])}: ${JSON.stringify(r?.$ref)} names no set or modifier of the resolver`);
    else ordered.add(`${m[1]}/${m[2]}`);
  });
  for (const kind of ['sets', 'modifiers']) for (const n of Object.keys(res[kind] || {})) if (Array.isArray(res.resolutionOrder) && !ordered.has(`${kind}/${n}`)) faults.push(`${file}: ${pointer([kind, n])}: the resolution order names no ${kind === 'sets' ? 'set' : 'modifier'} ${n}, so it is not applied, and none of it is taken`);
  for (const [setName, set] of Object.entries(res.sets || {})) {
    for (const [i, src] of (set.sources || []).entries()) {
      const at = ['sets', setName, 'sources', i];
      if (!src.$ref) { faults.push(`${file}: ${pointer(at)}: a source names no file`); continue; }
      for (const leaf of leaves(src.$ref, [])) {
        const here = `the set ${setName} (${leaf.file})`;
        if (from.has(leaf.path)) { faults.push(`${file}: ${pointer(at)}: the token ${leaf.path} is defined in ${from.get(leaf.path)} and in ${here}, and neither is taken`); continue; }
        from.set(leaf.path, here);
        tokens.set(leaf.path, { type: leaf.node.$type, collection: setName, value: { type: leaf.node.$type, any: valueOf(leaf) }, source: `${leaf.file}#${pointer(leaf.at)}` });
      }
    }
  }
  const modes = [];
  for (const [name, mod] of Object.entries(res.modifiers || {})) {
    const at = ['modifiers', name];
    if (!mod.contexts || typeof mod.contexts !== 'object' || !Object.keys(mod.contexts).length) { faults.push(`${file}: ${pointer([...at, 'contexts'])}: the modifier names no contexts, and no mode is taken`); continue; }
    const names = Object.keys(mod.contexts);
    /* A mode's name is a key of each token's value, beside its type and its any, and of the modes fact, beside its own
       keys: a context named as one of those is refused, never written over it. */
    for (const n of names) if (MODE_TAKEN.includes(n)) faults.push(`${file}: ${pointer([...at, 'contexts', n])}: a mode named ${n} would stand where a token's or the modes fact's own ${n} is`);
    if (!Object.hasOwn(mod, 'default')) faults.push(`${file}: ${pointer([...at, 'default'])}: the modifier states no default mode, and none is taken`);
    else if (!names.includes(mod.default)) faults.push(`${file}: ${pointer([...at, 'default'])}: the default ${JSON.stringify(mod.default)} is no context of the modifier ${name}`);
    const ext = mod.$extensions?.['dev.roundtrip'] || {};
    /* A mode is set on the page by an attribute the modifier names; one that names none is refused by its place. */
    if (typeof ext.attribute !== 'string' || !ext.attribute) faults.push(`${file}: ${pointer([...at, '$extensions', 'dev.roundtrip', 'attribute'])}: the modifier names no attribute to set a mode by, and none is taken`);
    /* A mode's media query sits in the modes fact under the mode's own name, beside the fact's own keys: a media key
       that names no mode of the modifier, or one of those keys, is refused, never written over them. */
    const own = { name, modes: names, default: mod.default, attribute: ext.attribute };
    const mat = [...at, '$extensions', 'dev.roundtrip', 'media'];
    const media = {};
    if (Object.hasOwn(ext, 'media') && (!ext.media || typeof ext.media !== 'object' || Array.isArray(ext.media))) faults.push(`${file}: ${pointer(mat)}: the media holds no queries by mode`);
    else for (const [k, q] of Object.entries(ext.media || {})) {
      if (Object.hasOwn(own, k)) faults.push(`${file}: ${pointer([...mat, k])}: ${k} is the modes fact's own key, not a mode, and neither is written over the other`);
      else if (!names.includes(k)) faults.push(`${file}: ${pointer([...mat, k])}: ${k} is no context of the modifier ${name}`);
      else media[k] = q;
    }
    /* A mode's colour scheme, the page's own color-scheme in that mode (CSS Color Adjustment 1 §2), sits under
       colorScheme by the mode's name: a key that names no mode of the modifier, or a scheme that is no string, is
       refused by its place, never dropped unsaid. */
    const cat = [...at, '$extensions', 'dev.roundtrip', 'colorScheme'];
    const schemes = {};
    if (Object.hasOwn(ext, 'colorScheme') && (!ext.colorScheme || typeof ext.colorScheme !== 'object' || Array.isArray(ext.colorScheme))) faults.push(`${file}: ${pointer(cat)}: the colour schemes are held by mode`);
    else for (const [k, v] of Object.entries(ext.colorScheme || {})) {
      if (!names.includes(k)) faults.push(`${file}: ${pointer([...cat, k])}: ${k} is no context of the modifier ${name}`);
      else if (typeof v !== 'string' || !v.trim()) faults.push(`${file}: ${pointer([...cat, k])}: the colour scheme of ${k} is no word`);
      else schemes[k] = v;
    }
    /* A mode past the default is entered by the page's own setting as well as by the attribute, and sets the page's
       colour scheme (the tests' REFERENCE.md: the modes fact holds each mode's media query and colour scheme, none
       dropped unsaid). Whether the system's setting enters it is the author's call, so a media query left out is asked
       by its place. A colour scheme left out is webref's initial color-scheme, sourced by its entry and told. */
    const cs = initials.properties['color-scheme'], filledFrom = [];
    for (const m of names) {
      if (m === mod.default) continue;
      if (!Object.hasOwn(media, m)) asked.push(`${file}: ${pointer([...mat, m])}: a question: the mode ${m} states no media query, so whether the system's setting enters it is not known; which query enters it, or none? Write the answer in its place`);
      if (!Object.hasOwn(schemes, m)) {
        schemes[m] = cs.initial;
        filledFrom.push(`${initials.from} css.json, color-scheme: initial ${cs.initial}, for ${m} (${cs.href})`);
        told.push(`told: ${file}: ${pointer([...cat, m])}: the mode ${m} states no colour scheme; color-scheme's initial ${cs.initial} is taken, from ${initials.from}`);
      }
    }
    modes.push({ value: { ...own, ...media, ...(Object.keys(schemes).length ? { colorScheme: schemes } : {}) }, source: [`${file}#${pointer(at)}`, ...filledFrom].join('; ') });
    const per = new Map();
    for (const mode of names) {
      for (const [i, src] of mod.contexts[mode].entries()) {
        if (!src.$ref) { faults.push(`${file}: ${pointer([...at, 'contexts', mode, i])}: a context names no file`); continue; }
        for (const leaf of leaves(src.$ref, [])) {
          if (!per.has(leaf.path)) per.set(leaf.path, { type: leaf.node.$type, by: {}, files: {}, sources: [] });
          const p = per.get(leaf.path);
          if (Object.hasOwn(p.by, mode)) { faults.push(`${file}: ${pointer([...at, 'contexts', mode, i])}: the token ${leaf.path} is defined twice in the mode ${mode}, in ${p.files[mode]} and in ${leaf.file}, and neither is taken`); continue; }
          p.by[mode] = valueOf(leaf);
          p.files[mode] = leaf.file;
          p.sources.push(`${leaf.file}#${pointer(leaf.at)}`);
        }
      }
    }
    for (const [tp, p] of per) {
      const gone = names.filter((m) => !Object.hasOwn(p.by, m));
      const here = `the modifier ${name} (${[...new Set(Object.values(p.files))].join(', ')})`;
      if (from.has(tp)) { faults.push(`${file}: ${pointer(at)}: the token ${tp} is defined in ${from.get(tp)} and in ${here}, and neither is taken`); continue; }
      if (gone.length) { faults.push(`${file}: ${pointer(at)}: ${tp} has no value in ${gone.join(', ')}, and none is filled`); continue; }
      from.set(tp, here);
      tokens.set(tp, { type: p.type, collection: name, value: { type: p.type, ...p.by }, source: p.sources.join('; ') });
    }
  }
  return { tokens, modes, faults, told, asked };
}

/* The places of a hand-written contract that hold a fact, each `{ "value": …, "source": "…" }` (the tests' REFERENCE.md,
   The tool's contract folder). Every other key only addresses or annotates a fact and stays bare: form, id, a part's id,
   a look's part, when and untokened, kind.confirmed and unstated. Each entry of kind.parts names the kind's element, a
   relation, so it is a fact. A key path, `*` for any key or index. */
const FACT_AT = [
  ['name'], ['folder'], ['description'], ['kind', 'is'], ['kind', 'settings', '*'], ['kind', 'parts', '*'],
  ['props', '*', '*'],
  ['parts', '*', 'parent'], ['parts', '*', 'order'], ['parts', '*', 'element'], ['parts', '*', 'text'],
  ['parts', '*', 'placed', 'component'], ['parts', '*', 'attrs', '*'],
  ['looks', '*', 'set', '*'],
  ['states', '*', '*'], ['events', '*', '*'],
];
const isFactAt = (at) => FACT_AT.some((p) => p.length === at.length && p.every((k, i) => k === '*' || k === at[i]));

/* A hand-written contract with each fact's value in its place, and the start's own source of each, by its pointer. A fact
   without its source is a fault by its place and stops the take; a word beside value and source is named and kept. */
function unwrap(rel, doc) {
  const sources = new Map(), faults = [], extra = [];
  const walk = (v, at) => {
    if (at.length && isFactAt(at)) {
      const wrapped = v && typeof v === 'object' && !Array.isArray(v) && Object.hasOwn(v, 'value');
      if (!wrapped || typeof v.source !== 'string' || !v.source.trim()) {
        faults.push(`${rel}: ${pointer(at)}: a fact without its source: nothing stands behind it, and no contract is written`);
        return wrapped ? v.value : v;
      }
      for (const k of Object.keys(v)) if (k !== 'value' && k !== 'source') extra.push({ at: [...at, k], value: v[k] });
      sources.set(pointer(at), v.source);
      return v.value;
    }
    if (Array.isArray(v)) return v.map((x, i) => walk(x, [...at, i]));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, [...at, k])]));
    return v;
  };
  return { doc: walk(doc, []), sources, faults, extra };
}

/* The CSS names a measured round trip lost (trips.mjs TRIP_LOST), each with tripOf's why, as losses.mjs builds them. */
let tripLosses;
const TRIP_LOSSES = () => (tripLosses ??= tripLost('css'));

/* The facts of one hand-written contract file, and its faults. `table` maps a CSS name to its word. */
function takeContract(rel, hand, { tokens, table, rows, fieldsOf, ids, mapped }) {
  const facts = [], unknown = [], told = [], asked = [];
  const u = unwrap(rel, hand);
  const doc = u.doc, faults = [...u.faults];
  /* A place written as itself: where an annotation, an unknown word or a declared gap stands in the start. */
  const place = (at) => `${rel}#${pointer(at)}`;
  /* The start's own sources of the facts at or under each place, each beside its place. */
  const src = (...ats) => {
    const out = [];
    for (const at of ats) {
      const p = pointer(at);
      for (const [q, s] of u.sources) if (q === p || q.startsWith(`${p === '/' ? '' : p}/`)) out.push(`${rel}#${q}: ${s}`);
    }
    return [...new Set(out)].join('; ');
  };
  const bad = (at, why) => faults.push(`${rel}: ${pointer(at)}: ${why}`);
  const ask = (at, why) => asked.push(`${rel}: ${pointer(at)}: ${why}`);
  /* A fact is written only with its source; a place that has none is a fault, never a fact made up. */
  const put = (at, fields, value, source) => {
    if (source) facts.push(fact(fields, value, source));
    else bad(at, 'a fact without its source: nothing stands behind it');
  };
  for (const e of u.extra) {
    unknown.push(`${rel}: ${pointer(e.at)}: the word ${e.at[e.at.length - 1]} is not one the contract knows; kept, and not carried`);
    facts.push(fact({ kind: 'unknown', component: doc.id, at: pointer(e.at) }, e.value, place(e.at)));
  }
  const strange = (obj, known, at) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    for (const k of Object.keys(obj)) if (!known.includes(k)) {
      unknown.push(`${rel}: ${pointer([...at, k])}: the word ${k} is not one the contract knows; kept, and not carried`);
      facts.push(fact({ kind: 'unknown', component: doc.id, at: pointer([...at, k]) }, obj[k], place([...at, k])));
    }
  };
  const id = doc.id;
  strange(doc, KNOWN.top, []);
  if (doc.form !== FORM) bad(['form'], `the contract's form is ${FORM}, not ${JSON.stringify(doc.form)}, and no form is taken for it`);
  if (typeof id !== 'string' || !id) { bad(['id'], 'a contract names its id'); return { facts, faults, unknown, told, asked }; }
  const comp = { name: doc.name, folder: doc.folder };
  if (Object.hasOwn(doc, 'description')) comp.description = doc.description;
  for (const k of ['name', 'folder']) if (typeof doc[k] !== 'string') bad([k], `the contract states no ${k}, and none is made up`);
  put([], { kind: 'component', component: id }, comp, src(['name'], ['folder'], ['description']));

  /* props, parts and looks are stated by every contract, empty where it has none; states, events and unstated are
     written only where there are some (the start's caret states none of them), so their absence is none. */
  for (const k of ['props', 'parts', 'looks']) if (!Object.hasOwn(doc, k)) bad([k], `the contract states no ${k}, not even an empty list, and none is taken`);
  const props = doc.props ?? {};
  const declared = new Set((doc.unstated || []).map((u) => u.at));
  (doc.unstated || []).forEach((g, i) => {
    strange(g, KNOWN.unstated, ['unstated', i]);
    /* A declared gap names its place, its kind, why and who settles it (toolkit-standard §D 15's shape), each a word;
       its place is one the contract leaves empty. */
    for (const k of KNOWN.unstated) if (typeof g?.[k] !== 'string' || !g[k].trim()) bad(['unstated', i, k], `the declared gap states no ${k}`);
    if (typeof g?.at === 'string' && g.at.trim()) {
      const steps = g.at.split('.');
      const parent = steps.slice(0, -1).reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), doc);
      if (!parent || typeof parent !== 'object') bad(['unstated', i, 'at'], `${g.at} names no place of the contract`);
      else if (Object.hasOwn(parent, steps[steps.length - 1])) bad(['unstated', i, 'at'], `${g.at} is declared unstated and the contract states it`);
    }
    facts.push(fact({ kind: 'unstated', component: id, at: g.at, why: g.why }, { settles: g.settles }, `${place(['unstated', i])}: the hand declares it unstated`));
  });
  for (const [name, p] of Object.entries(props)) {
    const at = ['props', name];
    strange(p, KNOWN.prop, at);
    /* A required option is given by every caller, so it has no default to state. */
    const owesDefault = p.required !== true;
    if (Object.hasOwn(p, 'required') && typeof p.required !== 'boolean') bad([...at, 'required'], 'required is true or false');
    if (p.type === 'boolean' && Object.hasOwn(p, 'default') && typeof p.default !== 'boolean') bad([...at, 'default'], "a yes-or-no option's default is true or false");
    if (p.type === 'string') for (const k of ['default', 'sample']) if (Object.hasOwn(p, k) && typeof p[k] !== 'string') bad([...at, k], `a text option's ${k} is a string`);
    const none = `${name} is not required and states no default${declared.has(`props.${name}.default`) ? ' (declared unstated)' : ''}, so nothing stands in for it when no caller gives it`;
    if (p.type === 'enum') {
      if (!Array.isArray(p.values) || !p.values.length) bad([...at, 'values'], 'an enum states its values');
      else if (!Object.hasOwn(p, 'default') && owesDefault) bad(at, none);
      else if (Object.hasOwn(p, 'default') && !p.values.includes(p.default)) bad([...at, 'default'], `the default ${JSON.stringify(p.default)} is not one of its values`);
    } else if (p.type === 'boolean' || p.type === 'string') {
      if (!Object.hasOwn(p, 'default') && owesDefault) bad(at, none);
    } else if (p.type !== SLOT) bad([...at, 'type'], `the option type ${JSON.stringify(p.type)} is not string, enum, boolean or slot`);
    const value = Object.fromEntries(KNOWN.prop.filter((k) => Object.hasOwn(p, k)).map((k) => [k, p[k]]));
    put(at, { kind: 'option', component: id, name }, value, src(at));
  }

  const parts = doc.parts ?? [];
  const partIds = new Set(parts.map((p) => p.id));
  const roots = parts.filter((p) => !Object.hasOwn(p, 'parent'));
  if (roots.length !== 1) bad(['parts'], `a component has one root part, a part with no parent; this one has ${roots.length}`);
  const root = roots[0]?.id;
  const kind = doc.kind || {};
  strange(kind, KNOWN.kind, ['kind']);
  if (typeof kind.is !== 'string') bad(['kind', 'is'], 'the contract states no kind, and none is taken');
  /* A kind is the person's when its confirmed annotation says so. A role no person confirmed is the tool's reading, a
     guess the part's element would be taken from (aria-query below), so it is refused by its place and the annotation it
     lacks. A kind of none drives nothing (draft-7: a component that is no control has none to drive), so its missing
     confirmation is told, by the same places, and the take goes on. */
  if (Object.hasOwn(doc, 'kind') && (typeof kind.confirmed !== 'string' || !kind.confirmed.trim())) {
    const why = `the kind ${JSON.stringify(kind.is)} at ${pointer(['kind'])} is confirmed by no person`;
    if (kind.is === 'none') told.push(`told: ${rel}: ${pointer(['kind', 'confirmed'])}: ${why}; a kind of none drives nothing, so it is taken`);
    else bad(['kind', 'confirmed'], `${why}, so it is a guess, and none is taken`);
  }
  const roles = ariaRoles();
  const role = kind.is && kind.is !== 'none' ? roles.roles[kind.is] : null;
  if (kind.is && kind.is !== 'none' && !role) bad(['kind', 'is'], `${kind.is} is no role aria-query lists`);
  /* The element a role stands for: aria-query's element entry for it that needs no attribute (a plain tag). */
  const roleElement = role ? roles.elements.filter(([e, r]) => r.includes(kind.is) && !e.attributes.length).map(([e]) => e.name) : [];
  if (Object.hasOwn(doc, 'kind') && !Object.hasOwn(kind, 'parts')) told.push(`told: ${rel}: ${pointer(['kind', 'parts'])}: the kind states no parts, so no part is tied to it by the contract`);
  for (const [rolePart, partId] of Object.entries(kind.parts || {})) if (!partIds.has(partId)) bad(['kind', 'parts', rolePart], `${partId} is not a part`);
  /* The role's part is the one kind.parts names for it. A component whose kind is none has no role on any part: its
     fact is the component's own, said at its root, the part with no parent. A role kind.parts does not place is refused. */
  let rolePartId = null;
  if (kind.is === 'none') rolePartId = root;
  else if (typeof kind.is === 'string' && Object.hasOwn(kind.parts || {}, kind.is)) rolePartId = kind.parts[kind.is];
  else if (typeof kind.is === 'string') bad(['kind', 'parts'], `kind.parts names no part for the role ${kind.is}, and none is taken`);
  if (rolePartId) put(['kind'], { kind: 'role', component: id, part: rolePartId }, { is: kind.is, ...(kind.settings || {}) }, src(['kind']));

  /* A part names its id, one no other part has; siblings stand in an order each states once, a whole number. */
  const seenIds = new Set(), seenOrder = new Map();
  parts.forEach((p, i) => {
    if (typeof p?.id !== 'string' || !p.id) bad(['parts', i, 'id'], 'a part names its id, and none is made up');
    else if (seenIds.has(p.id)) bad(['parts', i, 'id'], `the part id ${p.id} is also another part's`);
    else seenIds.add(p.id);
    if (Object.hasOwn(p || {}, 'order')) {
      if (!Number.isInteger(p.order)) bad(['parts', i, 'order'], "a part's order is a whole number");
      const key = `${p.parent}\0${p.order}`;
      if (seenOrder.has(key)) bad(['parts', i, 'order'], `the order ${p.order} under ${p.parent} is also the part ${seenOrder.get(key)}'s, and neither is put first`);
      else seenOrder.set(key, p.id);
    }
  });
  parts.forEach((p, i) => {
    const at = ['parts', i];
    strange(p, KNOWN.part, at);
    if (Object.hasOwn(p, 'parent') && !partIds.has(p.parent)) bad([...at, 'parent'], `${JSON.stringify(p.parent)} is not a part`);
    let element = Object.hasOwn(p, 'element') ? p.element : null, from = src(at);
    if (!Object.hasOwn(p, 'element') && p.id === rolePartId && role) {
      if (roleElement.length !== 1) bad(at, `the role ${kind.is} stands for ${roleElement.length} plain elements in aria-query, so the element is not stated`);
      else { element = roleElement[0]; from = [src(at), `${src(['kind', 'is'])}; aria-query elementRoles: ${kind.is} is the element ${element}`].filter(Boolean).join('; '); }
    } else if (!Object.hasOwn(p, 'element') && !Object.hasOwn(p, 'placed')) bad(at, `the part ${p.id} states no element, and none is taken`);
    /* A child's place among its siblings is stated; the root, a part with no parent, has none to state. */
    if (Object.hasOwn(p, 'parent') && !Object.hasOwn(p, 'order')) bad(at, `the part ${p.id} states no order among its siblings, and none is taken`);
    put(at, { kind: 'part', component: id, part: p.id }, { parent: p.parent ?? null, order: p.order ?? null, element }, from);
    if (Object.hasOwn(p, 'text')) {
      if (!Object.hasOwn(props, p.text)) bad([...at, 'text'], `${p.text} is not an option`);
      /* A shown text stands with a string where no caller gives one yet, as Figma's text property does (its
         defaultValue): the option's default, else its sample. */
      else if (props[p.text]?.type === 'string' && !Object.hasOwn(props[p.text], 'default') && !Object.hasOwn(props[p.text], 'sample')) bad(['props', p.text], `the part ${p.id} shows ${p.text}, which states neither a default nor a sample, so nothing stands in its text`);
      put([...at, 'text'], { kind: 'text', component: id, part: p.id }, { prop: p.text }, src([...at, 'text']));
    }
    if (Object.hasOwn(p, 'placed')) {
      const c = p.placed?.component;
      if (!ids.has(c)) bad([...at, 'placed', 'component'], `${JSON.stringify(c)} is no contract of the start`);
      else if (!mapped.has(c)) bad([...at, 'placed', 'component'], `icons.json ties no entry to ${c}, so no path to take it from is stated, and none is made from a name`);
      put([...at, 'placed'], { kind: 'placed', component: id, part: p.id }, { component: c }, src([...at, 'placed']));
    }
    for (const [name, v] of Object.entries(p.attrs || {})) put([...at, 'attrs', name], { kind: 'attribute', component: id, part: p.id, name }, v, src([...at, 'attrs', name]));
  });

  /* The spoken name, where the role takes its name from its contents (aria-query's nameFrom) and one part shows an option's text. */
  if (role?.nameFrom?.includes('contents')) {
    const texts = parts.filter((p) => Object.hasOwn(p, 'text'));
    if (texts.length === 1) put(['parts'], { kind: 'spoken', component: id, part: rolePartId }, { prop: texts[0].text }, `${src(['parts', parts.indexOf(texts[0]), 'text'])}; aria-query: ${kind.is} takes its name from its contents`);
    else bad(['parts'], `the role ${kind.is} takes its name from its contents, and ${texts.length} parts show a text, so the spoken name is not stated`);
  }

  const states = doc.states || {};
  for (const [name, s] of Object.entries(states)) {
    const at = ['states', name];
    strange(s, KNOWN.state, at);
    if (Object.hasOwn(s, 'from') && !Object.hasOwn(props, s.from)) bad([...at, 'from'], `${s.from} is not an option`);
    if (typeof s.figma !== 'string') bad([...at, 'figma'], 'the state states no Figma name, and none is made up');
    /* A state someone enters names who (`by`) and its selector (`is`) together; the rest state names neither, since
       nothing selects it. One without the other is refused by its place, never filled. */
    if (Object.hasOwn(s, 'by') !== Object.hasOwn(s, 'is')) bad([...at, Object.hasOwn(s, 'by') ? 'is' : 'by'], `the state ${name} states ${Object.hasOwn(s, 'by') ? 'who enters it and no selector' : 'a selector and not who enters it'}, and none is made up`);
    else if (Object.hasOwn(s, 'from') && !Object.hasOwn(s, 'is')) bad([...at, 'is'], `the state ${name} follows ${s.from} and states no selector, and none is made up`);
    /* A state the caller enters is entered through the option it follows: one that names none is tied to no option, and
       none is found by a shared name. */
    if (s.by === 'caller' && !Object.hasOwn(s, 'from')) bad([...at, 'from'], `the state ${name} is entered by the caller and follows no option, and none is matched by its name`);
    const value = Object.fromEntries(['figma', 'from', 'by'].filter((k) => Object.hasOwn(s, k)).map((k) => [k, s[k]]));
    put(at, { kind: 'state', component: id, name, ...(Object.hasOwn(s, 'is') ? { is: s.is } : {}) }, value, src(at));
  }
  /* A component with states rests in one, the one nobody enters and no option follows: none or two leave its resting
     state unstated, and none is chosen. */
  const resting = Object.values(states).filter((s) => !Object.hasOwn(s, 'by') && !Object.hasOwn(s, 'from'));
  if (Object.keys(states).length && resting.length !== 1) bad(['states'], `${resting.length} states are entered by nobody, so the resting state is not stated, and none is chosen`);
  /* A slot is filled as a frame in Figma, and a slot named like a variant property is drawn as a plain box (the plan's
     reading, row 31; X71): refused. The variant properties are the enum and boolean options and the states' property. */
  const variantNames = new Set([
    ...Object.entries(props).filter(([, p]) => p.type === 'enum' || p.type === 'boolean').map(([n]) => n.toLowerCase()),
    ...Object.values(states).filter((s) => typeof s.figma === 'string').map((s) => s.figma.split('=')[0].trim().toLowerCase()).filter(Boolean),
  ]);
  for (const [name, p] of Object.entries(props)) if (p.type === SLOT && variantNames.has(name.toLowerCase())) bad(['props', name], `the slot ${name} is named like a variant property, so Figma would draw it as a plain box; name the slot for what it holds`);
  /* A prop that shares its name with the platform's own on the root element is told (the plan's reading, row 29: clashOf). */
  const rootElement = facts.find((f) => f.kind === 'part' && f.part === root)?.value?.element;
  if (typeof rootElement === 'string' && rootElement) {
    for (const name of Object.keys(props)) {
      let hit = null;
      try { hit = clashOf(name, rootElement); } catch (e) { bad(['parts', parts.findIndex((p) => p.id === root)], e.message); break; }
      if (hit) told.push(`told: ${rel}: ${pointer(['props', name])}: the option ${name} shares its name with ${clashSaid(hit)}`);
    }
  }
  /* What the contract leaves out of its description, events and declared gaps is none, and said so by its place, so the
     person sees it: nothing is filled for it. */
  if (typeof doc.description !== 'string' || !doc.description.trim()) told.push(`told: ${rel}: ${pointer(['description'])}: the contract states no description, and none is written`);
  if (!Object.keys(doc.events || {}).length) told.push(`told: ${rel}: ${pointer(['events'])}: the contract states no events, so the component sends none`);
  if (!(doc.unstated || []).length) told.push(`told: ${rel}: ${pointer(['unstated'])}: the contract declares no place unstated`);
  for (const [name, e] of Object.entries(doc.events || {})) {
    strange(e, KNOWN.event, ['events', name]);
    const [part] = typeof e.from === 'string' ? e.from.split('.') : [];
    if (!partIds.has(part)) bad(['events', name, 'from'], `${JSON.stringify(e.from)} names no part`);
    put(['events', name], { kind: 'event', component: id, name }, { from: e.from }, src(['events', name]));
  }

  const looks = doc.looks ?? [];
  for (const r of unsourced(looks)) bad(r.at, r.why);
  /* An option no part, look or state shows is still the author's, stated with its source: it is taken as stated and
     told by its place, so the person sees that nothing in the component follows it. */
  const whens = looks.map((l) => l.when || {});
  for (const name of Object.keys(props)) {
    const used = parts.some((q) => q.text === name) || Object.values(states).some((s) => s.from === name) || whens.some((w) => Object.hasOwn(w.prop || {}, name));
    if (!used) told.push(`told: ${rel}: ${pointer(['props', name])}: the option ${name} is shown by no part, look or state, so nothing in the component follows it; it is taken as stated`);
  }
  /* A place the start leaves out is filled only with a value a published answer gives it, as a fact whose source names the
     answer, and told by its place; one nothing gives is refused by its place (the masterplan: no fact without its source,
     a css rule or the browser's answer among them). Inheritance is one rule: a part that states nothing of an inherited
     property takes it from the part above that does, whose fact is its source; one that no part states comes in at the
     root, the part the hosting page holds. */
  /* A part states a name where an unconditional declaration of its own reaches a longhand the name reaches (webref's,
     table-sources.mjs reach): padding-block-start states part of padding-block, and no fill lands on what it reaches. */
  const web = loadSources().web;
  const reachOf = (name) => (web[name] ? reach(name, web) : [name]);
  const statedOn = (q) => new Set([...Object.keys(q.attrs || {}), ...looks.filter((l) => l.part === q.id && l.when == null).flatMap((l) => Object.keys(l.set || {}))].flatMap(reachOf));
  const stateOn = (q, name) => { const s = statedOn(q); return reachOf(name).some((x) => s.has(x)); };
  const valueOn = (q, name) => q.attrs?.[name] ?? looks.filter((l) => l.part === q.id && l.when == null && Object.hasOwn(l.set || {}, name)).map((l) => l.set[name]).pop();
  const lineUp = (p) => { const line = []; for (let q = p; q; q = parts.find((x) => x.id === q.parent)) { line.push(q); if (!Object.hasOwn(q, 'parent')) break; } return line; };
  const lookPlace = (q, css) => { const b = looks.findIndex((l) => l.part === q.id && l.when == null); return b < 0 ? ['looks'] : ['looks', b, 'set', css]; };
  /* A part's element as its part fact holds it: stated, or taken from its kind (aria-query, above). */
  const elOf = (q) => { const e = facts.find((f) => f.kind === 'part' && f.part === q.id)?.value?.element; return typeof e === 'string' ? e : null; };
  const filled = new Map();
  /* A CSS property a part leaves out, written as a look on the part with no condition: the value a rule of the browser's
     own stylesheet declares for its element, with that rule as its source; else webref's initial value, with its entry
     and anchor; never a value this machine computes. One a system keyword sets (button's font) has no value to write:
     told, the browser gives it. One nothing gives is refused by its place. */
  const answer = (q, css, why) => {
    const k = `${q.id}\0${css}`;
    if (filled.has(k)) return filled.get(k);
    const el = elOf(q), at = lookPlace(q, css), word = table.get(css);
    /* the name filled first, then the row's other names; names of one row the browser answers differently are refused */
    const names = [css, ...[].concat(rows.find((r) => [].concat(r.css ?? []).includes(css))?.css ?? []).filter((n) => n !== css)];
    const said = el ? names.filter((n) => answers.declared?.[el]?.[n]) : [];
    const ua = said.length ? answers.declared[el][said[0]] : undefined;
    const sayOf = (n) => { const a = answers.declared[el][n]; return a.value ?? a.internal ?? `its ${a.shorthand} shorthand`; };
    if (new Set(said.map(sayOf)).size > 1) { bad(at, `the part ${q.id} states no ${css} (${why}), and the browser's own stylesheet answers the row's names differently for ${el} (${said.map((n) => `${n} ${sayOf(n)}`).join(', ')}), so none is taken`); filled.set(k, null); return null; }
    if (ua?.internal) { bad(at, `the part ${q.id} states no ${css} (${why}), and the browser's answer for ${el}, ${ua.internal}, is Chrome's own internal value, not CSS, so none is taken`); filled.set(k, null); return null; }
    if (ua && ua.value == null) { told.push(`told: ${rel}: ${pointer(at)}: the part ${q.id} states no ${css} (${why}); a rule of the browser's own stylesheet sets it for ${el} through its ${ua.shorthand} shorthand, a system keyword, so no value is written and the browser gives it`); filled.set(k, null); return null; }
    const v = ua?.value ?? initialOf(css);
    if (typeof v !== 'string' || !v || !word) { bad(at, `the part ${q.id} states no ${css} (${why}), and neither a rule of the browser's own stylesheet for ${el ?? 'its element'} nor webref's initial value gives one, so none is taken`); filled.set(k, null); return null; }
    const m = initials.properties[css];
    facts.push(fact({ kind: 'look', component: id, part: q.id, when: null, word }, v, ua ? ua.source : `${initials.from} css.json, ${css}: initial ${v} (${m.href})`));
    told.push(`told: ${rel}: ${pointer(at)}: the part ${q.id} states no ${css} (${why}); ${ua ? `a rule of the browser's own stylesheet declares ${v} for ${el}` : `its initial ${v} is taken, from ${initials.from}`}`);
    filled.set(k, v);
    return v;
  };
  /* whether a property inherits: mdn-data's, the one reader write/figma.mjs uses too (css-words.mjs INHERITED) */
  const textRows = rows.filter((r) => r.node === 'TEXT' && typeof r.css === 'string' && INHERITED.has(r.css));
  /* An inherited text property no part states comes in from the nearest part above whose element a rule of Chrome's
     own stylesheet sets it for (div > button > text keeps the button's color: buttontext), that rule's declared value
     taken with its source; one no element on the way sets comes in at the root from the page that hosts it, which the
     contract does not know: told by its place, no value written. */
  const fromPage = new Set();
  for (const t of parts.filter((q) => Object.hasOwn(q, 'text'))) {
    const line = lineUp(t), top = line[line.length - 1];
    for (const r of textRows) {
      /* the nearest part that states it or whose element a browser rule sets it for wins; one above it never reaches */
      const near = line.find((q) => stateOn(q, r.css) || answers.declared?.[elOf(q)]?.[r.css]);
      if (near && stateOn(near, r.css)) continue;
      const why = `the text of ${t.id} is drawn with it, and it inherits`;
      if (near && table.get(r.css)) { answer(near, r.css, why); continue; }
      const k = `${top.id}\0${r.css}`, el = elOf(top);
      if (fromPage.has(k)) continue;
      fromPage.add(k);
      told.push(`told: ${rel}: ${pointer(lookPlace(top, r.css))}: the part ${top.id} states no ${r.css} (${why}); ${el ?? 'its element'} sets none of its own, so it is inherited from the page, and no value is written`);
    }
  }
  const display = (q) => (stateOn(q, 'display') ? valueOn(q, 'display') : null);
  for (const q of parts.filter((x) => parts.some((k) => k.parent === x.id))) {
    const shown = display(q) ?? (elOf(q) === 'svg' || answers.computed[elOf(q)] ? answer(q, 'display', 'it holds parts') : null);
    /* flex or grid by css-display-3's keywords (display-inside, or the legacy inline-flex and inline-grid), a value
       made of keywords alone, never a word found inside another value. */
    const words = String(shown ?? '').trim().split(/\s+/);
    if (words.every((w) => /^[a-z-]+$/.test(w)) && words.some((w) => /^(inline-)?(flex|grid)$/.test(w))) {
      for (const css of ['align-items', 'justify-content']) if (!stateOn(q, css)) answer(q, css, `it lays its parts out as ${shown}`);
    }
  }
  /* A box part, one Figma draws as a frame (an HTML element that shows no text), whose unconditional look states its box:
     each box property of the table (a row for any node or a frame, neither inherited nor a shape's, nor a size, which
     the browser measures from the contents) that it leaves out takes the browser's answer, told by its place. */
  const boxRows = rows.filter((r) => r.css && !r.exception && (r.node == null || r.node === 'FRAME') && [r.css].flat().every((c) => initials.properties[c] && !initials.properties[c]?.inherited && !/shape|path/i.test(String(initials.properties[c]?.appliesTo ?? '')) && !/size|width|height|^flex$/.test(c)));
  /* A row Figma draws only with fields another box row carries (border-color within border) is that row's part. */
  const figmaOf = (r) => [r.figma].flat();
  const ownRows = boxRows.filter((r) => !boxRows.some((o) => o !== r && figmaOf(r).every((f) => figmaOf(o).includes(f)) && figmaOf(o).length > figmaOf(r).length));
  for (const q of parts) {
    const el = elOf(q);
    if (!el || el === 'svg' || !answers.computed[el] || Object.hasOwn(q, 'text') || !looks.some((l) => l.part === q.id && l.when == null)) continue;
    const mine = statedOn(q), ua = Object.keys(answers.declared?.[el] ?? {});
    for (const r of ownRows) {
      const names = [].concat(r.css), all = [...new Set(names.flatMap(reachOf))];
      /* A row none of whose longhands the part states, and whose browser's answer is its own or none narrower, is filled
         whole; else each longhand it reaches that the part leaves out, through that longhand's own row. */
      const narrower = !names.some((n) => ua.includes(n)) && ua.some((n) => web[n] && reachOf(n).every((x) => all.includes(x)) && reachOf(n).length < all.length);
      if (!all.some((x) => mine.has(x)) && !narrower) { answer(q, names[0], 'it is drawn as a box'); continue; }
      const rest = all.filter((x) => !mine.has(x));
      for (const x of rest.filter((y) => table.get(y))) answer(q, x, 'it is drawn as a box');
      const none = rest.filter((y) => !table.get(y));
      if (none.length) told.push(`told: ${rel}: ${pointer(lookPlace(q, names[0]))}: the part ${q.id} states part of ${names[0]}; no row of the table holds ${none.join(', ')} alone, so none is filled`);
    }
  }
  /* svg: its view box is an attribute neither webref nor the browser's answer gives, so one left out is refused by its
     place. Its standing towards assistive technology left out is exposed (WAI-ARIA 1.2, aria-hidden: undefined), but
     whether the drawing is decorative is the author's call, so it is asked by its place. */
  parts.forEach((p, i) => {
    if (p.element !== 'svg') return;
    /* An svg that holds no part draws nothing: its first shape's place is named, and none is made up. */
    if (!parts.some((k) => k.parent === p.id)) bad(['parts', parts.length], `the svg ${p.id} holds no part, so it draws nothing, and no shape is made up`);
    if (!Object.hasOwn(p.attrs || {}, 'viewBox')) bad(['parts', i, 'attrs', 'viewBox'], `the svg ${p.id} states no viewBox, and no published list or browser answer the tool reads gives it, so none is taken`);
    if (!Object.hasOwn(p.attrs || {}, 'aria-hidden')) ask(['parts', i, 'attrs', 'aria-hidden'], `a question: the svg ${p.id} states no aria-hidden, so assistive technology is shown it; is it decorative (aria-hidden "true") or does it speak? Write the answer in its place`);
  });
  /* An svg is not sized by its contents: its inline-size or block-size (css-sizing-3's logical names, the ones a look
     writes) left out of its unconditional look takes the browser's answer for an svg alone, told by its place; one the
     answer lacks is refused there. */
  for (const q of parts) if (elOf(q) === 'svg') for (const css of ['inline-size', 'block-size']) if (!stateOn(q, css)) answer(q, css, 'an svg is not sized by its contents');
  /* A shape's svg properties, those whose webref applies-to names shapes or the element itself (d: 'path'). The shapes
     are SVG 2's: path (§9.1's path element) and the basic shapes rect, circle, ellipse, line, polyline, polygon (SVG 2
     §10). An inherited one no part states comes in from the page that hosts the drawing (fill, stroke: its color
     around it), which the contract does not know: told at the root's place, no value written. One that does not
     inherit and that the shape leaves out (a path's d) means the shape draws nothing: refused by its place. */
  const SHAPES = ['path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon'];
  const svgRows = rows.filter((r) => typeof r.css === 'string' && /shape|‘\w+’/i.test(String(initials.properties[r.css]?.appliesTo ?? '')));
  const appliesTo = (css, el) => { const a = String(initials.properties[css].appliesTo); return /shape/i.test(a) || a.includes(`‘${el}’`); };
  const pageTold = new Set();
  parts.forEach((p, i) => {
    if (!SHAPES.includes(p.element)) return;
    for (const r of svgRows) {
      const prop = r.css, m = initials.properties[prop], at = ['parts', i, 'attrs', prop];
      if (!appliesTo(prop, p.element) || stateOn(p, prop) || (m.inherited && lineUp(p).some((q) => stateOn(q, prop)))) continue;
      if (!m.inherited) { bad(at, `the ${p.element} ${p.id} states no ${prop}, so it draws nothing, and none is made up`); continue; }
      const top = lineUp(p).pop(), topAt = ['parts', parts.indexOf(top), 'attrs', prop], k = `${top.id}\0${prop}`;
      if (pageTold.has(k)) continue;
      pageTold.add(k);
      told.push(`told: ${rel}: ${pointer(topAt)}: the ${p.element} ${p.id} states no ${prop}, and no part above it does; it inherits, so it comes from the page that holds ${top.id}, and no value is written`);
    }
  });
  const rolePart = parts.find((q) => q.id === rolePartId);
  const roleEl = rolePart && facts.find((f) => f.kind === 'part' && f.part === rolePartId)?.value?.element;
  if (typeof roleEl === 'string') for (const r of rows) {
    const name = typeof r.html === 'string' ? r.html : null;
    if (!name || !(htmlNames.elements[roleEl] || []).includes(name)) continue;
    if (Object.hasOwn(kind.settings || {}, name) || Object.hasOwn(rolePart.attrs || {}, name) || Object.values(states).some((st) => typeof st.is === 'string' && st.is.includes(name))) continue;
    /* A yes-or-no attribute left out is off (html-names.json lists it among boolean). Any other takes the browser's
       answer, what the element's own DOM property of that name gives when it is left out (HTMLButtonElement.type is
       "submit"), told by its place; one the answer leaves empty is absent, told; one it does not hold is refused there. */
    if (htmlNames.boolean.includes(name)) continue;
    const v = answers.attributes?.[roleEl]?.[name], sat = ['kind', 'settings', name];
    /* An empty answer (HTMLAnchorElement.type is "") is the attribute absent, with no value of its own: told. */
    if (v === '') { told.push(`told: ${rel}: ${pointer(sat)}: the ${roleEl} states no ${name}; left out, it is absent, and the browser gives it no value`); continue; }
    if (typeof v !== 'string') { bad(sat, `the ${roleEl} states no ${name}, and neither a published list nor the browser's answer the tool reads gives its missing value, so none is taken`); continue; }
    facts.push(fact({ kind: 'attribute', component: id, part: rolePartId, name }, v, `the browser's answer: ${answers.engine}, ${roleEl}, its ${name} left out`));
    told.push(`told: ${rel}: ${pointer(sat)}: the ${roleEl} states no ${name}; the browser's answer when it is left out, ${v}, is taken`);
  }
  const refused = cannot(looks, parts, tokens), queried = questions(looks, root, tokens);
  for (const r of refused) bad(r.at, r.why);
  for (const q of queried) ask(q.at, q.why);
  const skip = new Set([...refused, ...queried].map((r) => pointer(r.at)));
  /* Each word a look sets, with its place, part, condition and value: two words whose CSS reaches one longhand
     (webref's, table-sources.mjs reach) and whose rows own one Figma field (pad-block and padding-block-start, both
     padding-top and paddingTop), set on one part under one condition to different values for a longhand both reach,
     would leave Figma one of them, chosen by neither: refused, naming both places. */
  const said = [];
  /* A condition compared by its keys sorted, so {a, b} and {b, a} are one condition. */
  const sorted = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : o);
  looks.forEach((l, i) => {
    const at = ['looks', i];
    strange(l, KNOWN.look, at);
    if (!partIds.has(l.part)) bad([...at, 'part'], `${JSON.stringify(l.part)} is not a part`);
    if (!l.set || typeof l.set !== 'object' || !Object.keys(l.set).length) bad([...at, 'set'], 'the look sets nothing');
    const when = l.when ?? null;
    if (when !== null && (typeof when !== 'object' || Array.isArray(when))) bad([...at, 'when'], 'a condition holds prop and state');
    else strange(when, ['prop', 'state'], [...at, 'when']);
    for (const [opt, v] of Object.entries(when?.prop || {})) {
      const p = props[opt];
      if (!p) bad([...at, 'when', 'prop', opt], `${opt} is not an option`);
      else if (p.type === 'enum' && !p.values?.includes(v)) bad([...at, 'when', 'prop', opt], `${JSON.stringify(v)} is not a value of ${opt}`);
      else if (p.type === 'boolean' && typeof v !== 'boolean') bad([...at, 'when', 'prop', opt], `${opt} is true or false`);
    }
    if (when?.state && !Object.hasOwn(states, when.state)) bad([...at, 'when', 'state'], `${when.state} is not a state`);
    /* A plain quantity where a token could stand says why no token does in the look's untokened annotation (draft-7:
       why a number has no token). Without one, each such value is told by its place and the annotation it lacks: the
       number is the hand's own, written as stated, so nothing is filled, and the take goes on (the scripted session's
       person writes such a look and is taken, mark 2e). */
    const plain = Object.entries(l.set || {}).filter(([, v]) => PLAIN.test(String(v).replace(TOKEN_REF, '')));
    if (plain.length && (typeof l.untokened !== 'string' || !l.untokened.trim())) {
      for (const [css, v] of plain) told.push(`told: ${rel}: ${pointer([...at, 'set', css])}: the plain quantity ${JSON.stringify(v)} stands where no token does, and the look states no ${pointer([...at, 'untokened'])} saying why`);
    }
    for (const [css, v] of Object.entries(l.set || {})) {
      const vat = [...at, 'set', css];
      if (skip.has(pointer(vat))) continue;
      const word = table.get(css);
      if (!word) {
        /* a name whose row the round trip measured not to hold is a named loss: said at its place, and the take goes on */
        const lost = TRIP_LOSSES().get(css);
        (lost ? told : unknown).push(lost ? `told: ${rel}: ${pointer(vat)}: ${css} is a loss, kept and not carried: ${lost}` : `${rel}: ${pointer(vat)}: no row of the table holds ${css}; kept, and not carried`);
        facts.push(fact({ kind: 'unknown', component: id, at: pointer(vat) }, { [css]: v }, place(vat)));
        continue;
      }
      const refs = [...String(v).matchAll(TOKEN_REF)].map((m) => m[1]);
      const gone = refs.filter((r) => !tokens.has(r));
      if (gone.length) { bad(vat, `the token ${gone.join(', ')} is not there`); continue; }
      const whole = refs.length === 1 && v === `{${refs[0]}}`;
      put(vat, { kind: 'look', component: id, part: l.part, when, word, ...(whole ? { token: refs[0] } : {}) }, v, src(vat));
      said.push({ vat, word, css, part: l.part, when: JSON.stringify(sorted(when)), v, reached: new Set(reach(css, web)), gives: expand(css, v, web) });
    }
  });
  said.forEach((a, i) => {
    for (const b of said.slice(i + 1)) {
      const both = [...a.reached].filter((x) => b.reached.has(x));
      if (a.part !== b.part || a.when !== b.when || !both.length) continue;
      /* The two agree where each gives every longhand they share the same value (expand), whatever their whole values;
         where webref's syntax does not say what one gives, only one same whole value agrees, and the fault names it. */
      const blind = [a, b].filter((s) => !s.gives).map((s) => s.css);
      if (blind.length ? a.v === b.v : both.every((x) => a.gives.get(x) === b.gives.get(x))) continue;
      const shared = [...(fieldsOf.get(a.word) ?? [])].filter((f) => fieldsOf.get(b.word)?.has(f));
      const why = blind.length ? `; webref's syntax for ${blind.join(' and ')} is not one value per longhand, so what it gives each is not known` : '';
      if (shared.length) bad(b.vat, `${b.css} ${JSON.stringify(b.v)} and ${a.css} ${JSON.stringify(a.v)} at ${place(a.vat)} both set ${shared.join(', ')} of ${a.part} under one condition, to different values, and Figma holds one; state it once${why}`);
    }
  });
  /* A state, or a value of an option past its default, that no look is conditioned on changes nothing: it may rightly, so
     it is told by its place, never refused. The resting state is the unconditional looks', and a state that follows an
     option stands for that option's values. */
  const conds = looks.map((l) => l.when ?? {});
  for (const [name, s] of Object.entries(states)) {
    if (!Object.hasOwn(s, 'by') && !Object.hasOwn(s, 'from')) continue;
    if (!conds.some((w) => w.state === name)) told.push(`told: ${rel}: ${pointer(['states', name])}: ${name}: no look under ${pointer(['looks'])} states a change in it`);
  }
  const followed = new Set(Object.values(states).map((s) => s.from).filter(Boolean));
  for (const [name, p] of Object.entries(props)) {
    if (followed.has(name)) continue;
    const values = p.type === 'enum' && Array.isArray(p.values) ? p.values : p.type === 'boolean' ? [true, false] : [];
    for (const v of values) {
      if (v === p.default || conds.some((w) => Object.hasOwn(w.prop || {}, name) && w.prop[name] === v)) continue;
      told.push(`told: ${rel}: ${pointer(['props', name])}: ${name} ${v}: no look under ${pointer(['looks'])} states a change for it`);
    }
  }
  return { facts, faults, unknown, told, asked };
}

/* ---- What the round trip cannot translate, and what it asks (the plan's reading, rows 43 and 44; translate-not-measure.md
   §3, "A question to the person" and "Cannot, said so"). Each reads the contract's own words; no box is measured. ---- */

/* A length the contract states in px, through a token whose value is the same in every mode; null where it is not one. */
function px(v, tokens) {
  const s = String(v).trim();
  const ref = /^\{([^{}]+)\}$/.exec(s);
  if (ref) {
    const t = tokens.get(ref[1]);
    const vals = t ? Object.entries(t.value).filter(([k]) => k !== 'type').map(([, x]) => x) : [];
    return vals.length && vals.every((x) => x === vals[0]) ? px(vals[0], tokens) : null;
  }
  const m = /^(-?\d+(?:\.\d+)?)px$/.exec(s);
  return m ? Number(m[1]) : s === '0' ? 0 : null;
}
/* The words of a value, split at spaces outside brackets. */
const words = (v) => String(v).trim().split(/\s+(?![^(]*\))/).filter(Boolean);
/* What a part's looks state of one CSS name, under no condition or the same one: the last said. */
function stated(looks, part, names, when) {
  let out = null;
  for (const l of looks) if (l.part === part && (l.when == null || JSON.stringify(l.when) === JSON.stringify(when ?? null))) for (const n of names) if (Object.hasOwn(l.set || {}, n)) out = l.set[n];
  return out;
}
const SIZE = { inline: ['width', 'inline-size'], block: ['height', 'block-size'] };

/* ---- Places nothing in the start sources (the person's ruling: refuse any fact the tool cannot source; mark
   2f). The places a published answer fills are filled in takeContract, each with its source; what is refused here has
   no source anywhere: a condition that names nothing, and one place stated twice under one condition. ---- */
function unsourced(looks) {
  const out = [];
  looks.forEach((l, i) => {
    if (l.when == null || typeof l.when !== 'object') return;
    const at = ['looks', i, 'when'];
    if (!Object.keys(l.when).length) out.push({ at, why: 'the condition names nothing, so the look holds under every condition or none, and neither is chosen' });
    if (Object.hasOwn(l.when, 'prop') && (!l.when.prop || typeof l.when.prop !== 'object' || !Object.keys(l.when.prop).length)) out.push({ at: [...at, 'prop'], why: 'the condition names no option, and none is chosen' });
  });
  const key = (l) => JSON.stringify([l.part, l.when?.state ?? null, Object.entries(l.when?.prop || {}).sort()]);
  const seen = new Map();
  looks.forEach((l, i) => {
    for (const [css, v] of Object.entries(l.set || {})) {
      const k = `${key(l)}\0${css}`;
      if (seen.has(k) && JSON.stringify(seen.get(k).v) !== JSON.stringify(v)) out.push({ at: ['looks', i, 'set', css], why: `${css} on ${l.part} under this condition is also ${JSON.stringify(seen.get(k).v)} at ${pointer(['looks', seen.get(k).i, 'set', css])}, and neither is chosen` });
      else if (!seen.has(k)) seen.set(k, { v, i });
    }
  });
  return out;
}

/* Rows of "Cannot, said so": each refused by name, never written. */
function cannot(looks, parts, tokens) {
  const out = [];
  const kids = (id) => parts.filter((p) => p.parent === id);
  looks.forEach((l, i) => {
    for (const [css, v] of Object.entries(l.set || {})) {
      const at = ['looks', i, 'set', css];
      if (/^margin/.test(css)) {
        const part = parts.find((p) => p.id === l.part);
        const sibs = part && Object.hasOwn(part, 'parent') ? kids(part.parent) : [];
        const even = sibs.length >= 3 && sibs.every((s) => stated(looks, s.id, [css], l.when) === v);
        if (sibs.length >= 3 && !even) out.push({ at, why: `cannot be translated: ${css} on one of ${sibs.length} parts makes the spaces between them uneven, and Figma holds one gap; a wrapper is the person's choice` });
      }
      // the CSS names whose value Figma's field cannot hold as written: cornerRadius is one length, strokes take one paint,
      // itemSpacing runs along the flow (https://www.figma.com/plugin-docs/api/node-properties/)
      if (css === 'border-radius' && /%/.test(String(v))) {
        const w = px(stated(looks, l.part, SIZE.inline, l.when), tokens), h = px(stated(looks, l.part, SIZE.block, l.when), tokens);
        if (w == null || h == null || w !== h) out.push({ at, why: `cannot be translated: ${v} corners on a box the contract does not state square; Figma's corner is one length` });
      }
      if (css === 'border-color' && new Set(words(v)).size > 1) out.push({ at, why: `cannot be translated: lines of ${new Set(words(v)).size} colours; Figma paints a node's lines in one` });
      if (css === 'row-gap' || css === 'column-gap' || css === 'gap') {
        // flex-direction unstated is its initial value as webref gives it (css-initials.json), not a value made up
        const dir = String(stated(looks, l.part, ['flex-direction'], l.when) ?? initials.properties['flex-direction'].initial);
        const column = dir.startsWith('column');
        const across = css === 'gap' ? words(v).length > 1 && words(v)[0] !== words(v)[1] : (css === 'row-gap') !== column;
        if (across) out.push({ at, why: `cannot be translated: a gap across the flow of a ${column ? 'column' : 'row'}; Figma's gap runs along it alone` });
      }
    }
  });
  return out;
}

/* Rows of "A question to the person": the place is asked, never filled with a number. */
function questions(looks, root, tokens) {
  const out = [];
  looks.forEach((l, i) => {
    for (const [css, v] of Object.entries(l.set || {})) {
      const at = ['looks', i, 'set', css];
      if (l.part === root && SIZE.inline.includes(css) && String(v).trim() === '100%') out.push({ at, why: `a question: ${css}: 100% on the component itself takes the width of whatever holds it, which the contract does not know; does it hug its content (fit-content) or take a width? Write the answer in its place` });
      if (css === 'border-radius' && !/[%/]/.test(String(v))) {
        const r = words(v).map((x) => px(x, tokens));
        const w = px(stated(looks, l.part, SIZE.inline, l.when), tokens), h = px(stated(looks, l.part, SIZE.block, l.when), tokens);
        if (r.length < 2 || r.some((x) => x == null) || new Set(r).size < 2 || w == null || h == null) continue;
        /* CSS's four corners: top-left, top-right, bottom-right, bottom-left, the missing ones copied (css-backgrounds §5.1). */
        const [a, b = a, c = a, d = b] = r;
        const over = a + b > w || c + d > w || a + d > h || b + c > h;
        if (over) out.push({ at, why: `a question: corners ${v} on a box of ${w} by ${h}: one is larger than the box beside smaller ones, so CSS shrinks all four and Figma does not; which corners are meant?` });
      }
    }
  });
  return out;
}

/* A start taken: { facts, faults (stop the take), unknown (named, kept, the rest goes on), told (said, the take goes on),
   asked (questions: the take stops and writes nothing until the person answers in the start) }. */
export function take(start, tableRows) {
  const table = new Map();
  for (const r of tableRows) for (const c of [].concat(r.css ?? [])) table.set(c, r.word);
  /* Each word's Figma fields, which two words may share (a narrower longhand's own row beside its shorthand's). */
  const fieldsOf = new Map(tableRows.filter((r) => r.word).map((r) => [r.word, new Set([].concat(r.figma ?? []))]));
  const t = takeTokens(start);
  const facts = [], faults = [...t.faults], unknown = [], told = [...t.told], asked = [...t.asked];
  for (const m of t.modes) facts.push(fact({ kind: 'modes' }, m.value, m.source));
  /* A token names the resolver's set or modifier it was read from, its collection: Figma holds variables in collections,
     and one of a set has a single mode, `any` (the contract's own key for a value in every mode). */
  for (const [tp, tok] of t.tokens) facts.push(fact({ kind: 'token', token: tp, collection: tok.collection }, tok.value, tok.source));
  const dir = path.join(start, CONTRACTS);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  if (!names.length) faults.push(`${CONTRACTS}: /: the start holds no contract`);
  const docs = [];
  for (const n of names) {
    const rel = `${CONTRACTS}/${n}`;
    try { docs.push([rel, readJson(dir, n)]); } catch (e) { faults.push(`${rel}: /: does not parse: ${e.message}`); }
  }
  /* A contract's file name, the start's own: its contract file is <name>.contract.json, and make writes the component
     under that name. A file named otherwise gives none, and none is made up. */
  for (const [rel, doc] of docs) {
    const m = CONTRACT_FILE.exec(path.basename(rel));
    if (!m) faults.push(`${rel}: /: the file is not named <name>.contract.json, so the contract states no file name, and none is made up`);
    else if (typeof doc.id === 'string' && doc.id) facts.push(fact({ kind: 'file', component: doc.id }, m[1], `${rel}: the start's file name`));
  }
  /* A component is stated by one contract: an id two files give is refused, naming both, never their facts merged. */
  const idAt = new Map();
  for (const [rel, d] of docs) {
    if (typeof d.id !== 'string' || !d.id) continue;
    if (idAt.has(d.id)) faults.push(`${rel}: /id: the id ${d.id} is also ${idAt.get(d.id)}'s, and neither contract is taken`);
    else idAt.set(d.id, rel);
  }
  const ids = new Set(docs.map(([, d]) => d.id));
  const iconsFile = path.join(start, 'icons.json');
  /* The icon map is the start's only where it places an icon; a map without its icons list is refused by its place. */
  let icons = {};
  if (fs.existsSync(iconsFile)) {
    const map = readJson(iconsFile);
    if (!map.icons || typeof map.icons !== 'object' || Array.isArray(map.icons)) faults.push('icons.json: /icons: the icon map holds no icons, and none is taken');
    else icons = map.icons;
  }
  /* Each icon is tied to its contract by the map's contract field (icons.json's about: the id of the contract it is
     drawn and made from, its tie, never its name), written as the icon fact's component, which make reads. */
  for (const [name, icon] of Object.entries(icons)) {
    const iat = ['icons', name];
    /* The tie is the map's own contract field, an id of a start contract, never the icon's name or a file's; the import
       is the map's path, stated, never made from a name. */
    if (!icon || typeof icon !== 'object' || Array.isArray(icon)) { faults.push(`icons.json: ${pointer(iat)}: the icon ${name} is no entry of a contract and an import`); continue; }
    if (typeof icon.contract !== 'string' || !icon.contract) faults.push(`icons.json: ${pointer([...iat, 'contract'])}: the icon ${name} states no contract, and none is made up`);
    if (typeof icon.import !== 'string' || !icon.import) faults.push(`icons.json: ${pointer(iat)}/import: the icon ${name} states no path to take it from, and none is made up`);
    if (typeof icon.contract !== 'string' || !icon.contract) continue;
    const tied = docs.find(([, d]) => d.id === icon.contract);
    if (!tied) { faults.push(`icons.json: ${pointer([...iat, 'contract'])}: ${icon.contract} is no contract of the start`); continue; }
    facts.push(fact({ kind: 'icon', name, component: icon.contract }, icon, `icons.json#${pointer(iat)}; ${tied[0]}: the contract the map ties it to`));
  }
  /* A placed component is taken into code from the path the map states for it: one the map ties to no entry has no
     path stated, and none is made from its file's name (the tests' REFERENCE.md, C.icon: a file named alike ties nothing). */
  const mapped = new Set(Object.values(icons).map((x) => x?.contract));
  for (const [rel, doc] of docs) {
    const r = takeContract(rel, doc, { tokens: t.tokens, table, rows: tableRows, fieldsOf, ids, mapped });
    facts.push(...r.facts); faults.push(...r.faults); unknown.push(...r.unknown); told.push(...r.told); asked.push(...r.asked);
  }
  return { facts, faults, unknown, told, asked };
}
