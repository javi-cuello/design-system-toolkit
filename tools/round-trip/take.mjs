/* take: a hand-written start into the contract's form (stage-0-m2-button.md step 3). It reads the start's contracts,
   its tokens through their resolver, and the table; every fact it writes names its source, the start's file and JSON
   pointer. A field the start is silent on is refused by its place, never filled (the masterplan's rule 9). */
import fs from 'node:fs';
import path from 'node:path';
import { ariaRoles } from '../shared/kb-facts.mjs';
import { fact, pointer } from './contract.mjs';

const CONTRACTS = 'contracts';
const TOKENS = 'tokens';
const RESOLVER = 'tokens.resolver.json';
/* The keys a hand-written contract may hold at each place; any other is a word the tool does not know, named and kept. */
const KNOWN = {
  top: ['form', 'id', 'name', 'folder', 'description', 'modes', 'kind', 'props', 'parts', 'looks', 'states', 'events', 'unstated'],
  kind: ['is', 'confirmed', 'settings', 'parts'],
  prop: ['type', 'values', 'default', 'required', 'sample'],
  part: ['id', 'parent', 'order', 'element', 'text', 'placed', 'attrs'],
  look: ['part', 'when', 'set', 'untokened'],
  state: ['is', 'figma', 'by', 'from'],
  event: ['from'],
  unstated: ['at', 'kind', 'why', 'settles'],
};
const TOKEN_REF = /\{([^{}]+)\}/g;

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* The tokens of the start: { tokens: Map(path → { type, value, source }), modes: fact value and source, faults }. */
function takeTokens(start) {
  const faults = [];
  const dir = path.join(start, TOKENS);
  const file = `${TOKENS}/${RESOLVER}`;
  if (!fs.existsSync(path.join(dir, RESOLVER))) return { faults: [`${file}: /: the start holds no token resolver`], tokens: new Map(), modes: [] };
  const res = readJson(path.join(dir, RESOLVER));
  const leaves = (rel, at) => {
    const out = [];
    const walk = (node, keys) => {
      if (node && typeof node === 'object' && has(node, '$value')) { out.push({ path: keys.join('.'), node, at: [...keys, '$value'], file: `${TOKENS}/${rel}` }); return; }
      if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) walk(v, [...keys, k]);
    };
    walk(readJson(path.join(dir, rel)), at);
    return out;
  };
  const valueOf = (leaf) => {
    const v = leaf.node.$value, t = leaf.node.$type, where = `${leaf.file}: ${pointer(leaf.at)}`;
    if (t === 'dimension' && v && typeof v === 'object' && has(v, 'value') && has(v, 'unit')) return `${v.value}${v.unit}`;
    if (t === 'color' && v && typeof v.hex === 'string') return v.hex;
    faults.push(`${where}: a token of type ${t} in this shape is not read yet`);
    return null;
  };
  const tokens = new Map();
  for (const [setName, set] of Object.entries(res.sets || {})) {
    for (const [i, src] of (set.sources || []).entries()) {
      if (!src.$ref) { faults.push(`${file}: ${pointer(['sets', setName, 'sources', i])}: a source names no file`); continue; }
      for (const leaf of leaves(src.$ref, [])) tokens.set(leaf.path, { type: leaf.node.$type, value: { type: leaf.node.$type, any: valueOf(leaf) }, source: `${leaf.file}#${pointer(leaf.at)}` });
    }
  }
  const modes = [];
  for (const [name, mod] of Object.entries(res.modifiers || {})) {
    const at = ['modifiers', name];
    const names = Object.keys(mod.contexts || {});
    if (!has(mod, 'default')) faults.push(`${file}: ${pointer([...at, 'default'])}: the modifier states no default mode, and none is taken`);
    const ext = mod.$extensions?.['dev.roundtrip'] || {};
    modes.push({ value: { name, modes: names, default: mod.default, attribute: ext.attribute, ...(ext.media || {}) }, source: `${file}#${pointer(at)}` });
    const per = new Map();
    for (const mode of names) {
      for (const [i, src] of mod.contexts[mode].entries()) {
        if (!src.$ref) { faults.push(`${file}: ${pointer([...at, 'contexts', mode, i])}: a context names no file`); continue; }
        for (const leaf of leaves(src.$ref, [])) {
          if (!per.has(leaf.path)) per.set(leaf.path, { type: leaf.node.$type, by: {}, sources: [] });
          const p = per.get(leaf.path);
          p.by[mode] = valueOf(leaf);
          p.sources.push(`${leaf.file}#${pointer(leaf.at)}`);
        }
      }
    }
    for (const [tp, p] of per) {
      const gone = names.filter((m) => !has(p.by, m));
      if (tokens.has(tp)) { faults.push(`${file}: ${pointer(at)}: ${tp} is in the base and in a mode; reading both is not built yet`); continue; }
      if (gone.length) { faults.push(`${file}: ${pointer(at)}: ${tp} has no value in ${gone.join(', ')}, and none is filled`); continue; }
      tokens.set(tp, { type: p.type, value: { type: p.type, ...p.by }, source: p.sources.join('; ') });
    }
  }
  return { tokens, modes, faults };
}

/* The places of a hand-written contract that hold a fact, each `{ "value": …, "source": "…" }` (the tests' REFERENCE.md,
   The tool's contract folder). Every other key only addresses or annotates a fact and stays bare: form, id, a part's id,
   a look's part, when and untokened, kind.confirmed, kind.parts and unstated. A key path, `*` for any key or index. */
const FACT_AT = [
  ['name'], ['folder'], ['description'], ['kind', 'is'], ['kind', 'settings', '*'],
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
      const wrapped = v && typeof v === 'object' && !Array.isArray(v) && has(v, 'value');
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

/* The facts of one hand-written contract file, and its faults. `table` maps a CSS name to its word. */
function takeContract(rel, hand, { tokens, table, ids, icons }) {
  const facts = [], unknown = [];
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
  if (typeof id !== 'string' || !id) { bad(['id'], 'a contract names its id'); return { facts, faults, unknown }; }
  const comp = { name: doc.name, folder: doc.folder };
  if (has(doc, 'description')) comp.description = doc.description;
  for (const k of ['name', 'folder']) if (typeof doc[k] !== 'string') bad([k], `the contract states no ${k}, and none is made up`);
  put([], { kind: 'component', component: id }, comp, src(['name'], ['folder'], ['description']));

  const props = doc.props || {};
  const declared = new Set((doc.unstated || []).map((u) => u.at));
  (doc.unstated || []).forEach((g, i) => {
    strange(g, KNOWN.unstated, ['unstated', i]);
    facts.push(fact({ kind: 'unstated', component: id, at: g.at, why: g.why }, { settles: g.settles }, `${place(['unstated', i])}: the hand declares it unstated`));
  });
  for (const [name, p] of Object.entries(props)) {
    const at = ['props', name];
    strange(p, KNOWN.prop, at);
    /* A required option is given by every caller, so it has no default to state. */
    const owesDefault = p.required !== true && !declared.has(`props.${name}.default`);
    if (p.type === 'enum') {
      if (!Array.isArray(p.values) || !p.values.length) bad([...at, 'values'], 'an enum states its values');
      else if (!has(p, 'default') && owesDefault) bad(at, `${name} states no default and none is declared unstated; nothing stands in for it`);
      else if (has(p, 'default') && !p.values.includes(p.default)) bad([...at, 'default'], `the default ${JSON.stringify(p.default)} is not one of its values`);
    } else if (p.type === 'boolean' || p.type === 'string') {
      if (!has(p, 'default') && owesDefault) bad(at, `${name} states no default and none is declared unstated; nothing stands in for it`);
    } else bad([...at, 'type'], `the option type ${JSON.stringify(p.type)} is not string, enum or boolean`);
    const value = Object.fromEntries(KNOWN.prop.filter((k) => has(p, k)).map((k) => [k, p[k]]));
    put(at, { kind: 'option', component: id, name }, value, src(at));
  }

  const parts = doc.parts || [];
  const partIds = new Set(parts.map((p) => p.id));
  const roots = parts.filter((p) => !has(p, 'parent'));
  if (roots.length !== 1) bad(['parts'], `a component has one root part, a part with no parent; this one has ${roots.length}`);
  const root = roots[0]?.id;
  const kind = doc.kind || {};
  strange(kind, KNOWN.kind, ['kind']);
  if (typeof kind.is !== 'string') bad(['kind', 'is'], 'the contract states no kind, and none is taken');
  const roles = ariaRoles();
  const role = kind.is && kind.is !== 'none' ? roles.roles[kind.is] : null;
  if (kind.is && kind.is !== 'none' && !role) bad(['kind', 'is'], `${kind.is} is no role aria-query lists`);
  /* The element a role stands for: aria-query's element entry for it that needs no attribute (a plain tag). */
  const roleElement = role ? roles.elements.filter(([e, r]) => r.includes(kind.is) && !e.attributes.length).map(([e]) => e.name) : [];
  for (const [rolePart, partId] of Object.entries(kind.parts || {})) if (!partIds.has(partId)) bad(['kind', 'parts', rolePart], `${partId} is not a part`);
  const rolePartId = kind.parts?.[kind.is] ?? root;
  if (root) put(['kind'], { kind: 'role', component: id, part: rolePartId }, { is: kind.is, ...(kind.settings || {}) }, src(['kind']));

  parts.forEach((p, i) => {
    const at = ['parts', i];
    strange(p, KNOWN.part, at);
    if (has(p, 'parent') && !partIds.has(p.parent)) bad([...at, 'parent'], `${JSON.stringify(p.parent)} is not a part`);
    let element = has(p, 'element') ? p.element : null, from = src(at);
    if (!has(p, 'element') && p.id === rolePartId && role) {
      if (roleElement.length !== 1) bad(at, `the role ${kind.is} stands for ${roleElement.length} plain elements in aria-query, so the element is not stated`);
      else { element = roleElement[0]; from = [src(at), `${src(['kind', 'is'])}; aria-query elementRoles: ${kind.is} is the element ${element}`].filter(Boolean).join('; '); }
    } else if (!has(p, 'element') && !has(p, 'placed')) bad(at, `the part ${p.id} states no element, and none is taken`);
    put(at, { kind: 'part', component: id, part: p.id }, { parent: p.parent ?? null, order: p.order ?? null, element }, from);
    if (has(p, 'text')) {
      if (!has(props, p.text)) bad([...at, 'text'], `${p.text} is not an option`);
      put([...at, 'text'], { kind: 'text', component: id, part: p.id }, { prop: p.text }, src([...at, 'text']));
    }
    if (has(p, 'placed')) {
      const c = p.placed?.component;
      if (!ids.has(c)) bad([...at, 'placed', 'component'], `${JSON.stringify(c)} is no contract of the start`);
      put([...at, 'placed'], { kind: 'placed', component: id, part: p.id }, { component: c }, src([...at, 'placed']));
    }
    for (const [name, v] of Object.entries(p.attrs || {})) put([...at, 'attrs', name], { kind: 'attribute', component: id, part: p.id, name }, v, src([...at, 'attrs', name]));
  });

  /* The spoken name, where the role takes its name from its contents (aria-query's nameFrom) and one part shows an option's text. */
  if (role?.nameFrom?.includes('contents')) {
    const texts = parts.filter((p) => has(p, 'text'));
    if (texts.length === 1) put(['parts'], { kind: 'spoken', component: id, part: rolePartId }, { prop: texts[0].text }, `${src(['parts', parts.indexOf(texts[0]), 'text'])}; aria-query: ${kind.is} takes its name from its contents`);
    else bad(['parts'], `the role ${kind.is} takes its name from its contents, and ${texts.length} parts show a text, so the spoken name is not stated`);
  }

  const states = doc.states || {};
  for (const [name, s] of Object.entries(states)) {
    const at = ['states', name];
    strange(s, KNOWN.state, at);
    if (has(s, 'from') && !has(props, s.from)) bad([...at, 'from'], `${s.from} is not an option`);
    if (typeof s.figma !== 'string') bad([...at, 'figma'], 'the state states no Figma name, and none is made up');
    const value = Object.fromEntries(['figma', 'from', 'by'].filter((k) => has(s, k)).map((k) => [k, s[k]]));
    put(at, { kind: 'state', component: id, name, is: s.is ?? null }, value, src(at));
  }
  for (const [name, e] of Object.entries(doc.events || {})) {
    strange(e, KNOWN.event, ['events', name]);
    const [part] = String(e.from || '').split('.');
    if (!partIds.has(part)) bad(['events', name, 'from'], `${JSON.stringify(e.from)} names no part`);
    put(['events', name], { kind: 'event', component: id, name }, { from: e.from }, src(['events', name]));
  }

  (doc.looks || []).forEach((l, i) => {
    const at = ['looks', i];
    strange(l, KNOWN.look, at);
    if (!partIds.has(l.part)) bad([...at, 'part'], `${JSON.stringify(l.part)} is not a part`);
    const when = l.when ?? null;
    for (const [opt, v] of Object.entries(when?.prop || {})) {
      const p = props[opt];
      if (!p) bad([...at, 'when', 'prop', opt], `${opt} is not an option`);
      else if (p.type === 'enum' && !p.values?.includes(v)) bad([...at, 'when', 'prop', opt], `${JSON.stringify(v)} is not a value of ${opt}`);
      else if (p.type === 'boolean' && typeof v !== 'boolean') bad([...at, 'when', 'prop', opt], `${opt} is true or false`);
    }
    if (when?.state && !has(states, when.state)) bad([...at, 'when', 'state'], `${when.state} is not a state`);
    for (const [css, v] of Object.entries(l.set || {})) {
      const vat = [...at, 'set', css];
      const word = table.get(css);
      if (!word) {
        unknown.push(`${rel}: ${pointer(vat)}: no row of the table holds ${css}; kept, and not carried`);
        facts.push(fact({ kind: 'unknown', component: id, at: pointer(vat) }, { [css]: v }, place(vat)));
        continue;
      }
      const refs = [...String(v).matchAll(TOKEN_REF)].map((m) => m[1]);
      const gone = refs.filter((r) => !tokens.has(r));
      if (gone.length) { bad(vat, `the token ${gone.join(', ')} is not there`); continue; }
      const whole = refs.length === 1 && v === `{${refs[0]}}`;
      put(vat, { kind: 'look', component: id, part: l.part, when, word, ...(whole ? { token: refs[0] } : {}) }, v, src(vat));
    }
  });
  return { facts, faults, unknown };
}

/* A start taken: { facts, faults (stop the take), unknown (named, kept, the rest goes on) }. */
export function take(start, tableRows) {
  const table = new Map();
  for (const r of tableRows) for (const c of [].concat(r.css ?? [])) table.set(c, r.word);
  const t = takeTokens(start);
  const facts = [], faults = [...t.faults], unknown = [];
  for (const m of t.modes) facts.push(fact({ kind: 'modes' }, m.value, m.source));
  for (const [tp, tok] of t.tokens) facts.push(fact({ kind: 'token', token: tp }, tok.value, tok.source));
  const dir = path.join(start, CONTRACTS);
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort() : [];
  if (!names.length) faults.push(`${CONTRACTS}: /: the start holds no contract`);
  const docs = [];
  for (const n of names) {
    const rel = `${CONTRACTS}/${n}`;
    try { docs.push([rel, readJson(path.join(dir, n))]); } catch (e) { faults.push(`${rel}: /: does not parse: ${e.message}`); }
  }
  const ids = new Set(docs.map(([, d]) => d.id));
  const iconsFile = path.join(start, 'icons.json');
  const icons = fs.existsSync(iconsFile) ? readJson(iconsFile).icons || {} : {};
  for (const [name, icon] of Object.entries(icons)) facts.push(fact({ kind: 'icon', name }, icon, `icons.json#${pointer(['icons', name])}`));
  for (const [rel, doc] of docs) {
    const r = takeContract(rel, doc, { tokens: t.tokens, table, ids, icons });
    facts.push(...r.facts); faults.push(...r.faults); unknown.push(...r.unknown);
  }
  return { facts, faults, unknown };
}
