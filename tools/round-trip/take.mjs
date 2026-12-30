/* take: a hand-written start into the contract's form (stage-0-m2-button.md step 3). It reads the start's contracts,
   its tokens through their resolver, and the table; every fact it writes names its source, the start's file and JSON
   pointer. A field the start is silent on is refused by its place, never filled (the masterplan's no-guess rule). */
import fs from 'node:fs';
import path from 'node:path';
import { ariaRoles } from '../shared/kb-facts.mjs';
import { clashOf, clashSaid } from '../shared/web-names.mjs';
import { fact, MODE_TAKEN, pointer, readJson, TOKEN_REF } from './contract.mjs';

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
/* A part a caller fills, drawn in Figma as a frame (the plan's reading, row 31). */
const SLOT = 'slot';


/* The tokens of the start: { tokens: Map(path → { type, collection, value, source }), modes: fact value and source, faults }. */
function takeTokens(start) {
  const faults = [];
  const dir = path.join(start, TOKENS);
  const file = `${TOKENS}/${RESOLVER}`;
  if (!fs.existsSync(path.join(dir, RESOLVER))) return { faults: [`${file}: /: the start holds no token resolver`], tokens: new Map(), modes: [] };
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
    if (t === 'color' && v && typeof v.hex === 'string') return v.hex;
    faults.push(`${where}: a token of type ${t} in this shape is not read yet`);
    return null;
  };
  /* A token is defined once: one in two sets, two files of a set, two modifiers or a set and a modifier is refused,
     naming both, never one written over the other. `from` says where each was read. */
  const tokens = new Map(), from = new Map();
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
    modes.push({ value: { ...own, ...media, ...(Object.keys(schemes).length ? { colorScheme: schemes } : {}) }, source: `${file}#${pointer(at)}` });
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
  return { tokens, modes, faults };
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

/* The facts of one hand-written contract file, and its faults. `table` maps a CSS name to its word. */
function takeContract(rel, hand, { tokens, table, ids }) {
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
    facts.push(fact({ kind: 'unstated', component: id, at: g.at, why: g.why }, { settles: g.settles }, `${place(['unstated', i])}: the hand declares it unstated`));
  });
  for (const [name, p] of Object.entries(props)) {
    const at = ['props', name];
    strange(p, KNOWN.prop, at);
    /* A required option is given by every caller, so it has no default to state. */
    const owesDefault = p.required !== true && !declared.has(`props.${name}.default`);
    if (p.type === 'enum') {
      if (!Array.isArray(p.values) || !p.values.length) bad([...at, 'values'], 'an enum states its values');
      else if (!Object.hasOwn(p, 'default') && owesDefault) bad(at, `${name} states no default and none is declared unstated; nothing stands in for it`);
      else if (Object.hasOwn(p, 'default') && !p.values.includes(p.default)) bad([...at, 'default'], `the default ${JSON.stringify(p.default)} is not one of its values`);
    } else if (p.type === 'boolean' || p.type === 'string') {
      if (!Object.hasOwn(p, 'default') && owesDefault) bad(at, `${name} states no default and none is declared unstated; nothing stands in for it`);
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
  const roles = ariaRoles();
  const role = kind.is && kind.is !== 'none' ? roles.roles[kind.is] : null;
  if (kind.is && kind.is !== 'none' && !role) bad(['kind', 'is'], `${kind.is} is no role aria-query lists`);
  /* The element a role stands for: aria-query's element entry for it that needs no attribute (a plain tag). */
  const roleElement = role ? roles.elements.filter(([e, r]) => r.includes(kind.is) && !e.attributes.length).map(([e]) => e.name) : [];
  for (const [rolePart, partId] of Object.entries(kind.parts || {})) if (!partIds.has(partId)) bad(['kind', 'parts', rolePart], `${partId} is not a part`);
  /* The role's part is the one kind.parts names for it. A component whose kind is none has no role on any part: its
     fact is the component's own, said at its root, the part with no parent. A role kind.parts does not place is refused. */
  let rolePartId = null;
  if (kind.is === 'none') rolePartId = root;
  else if (typeof kind.is === 'string' && Object.hasOwn(kind.parts || {}, kind.is)) rolePartId = kind.parts[kind.is];
  else if (typeof kind.is === 'string') bad(['kind', 'parts'], `kind.parts names no part for the role ${kind.is}, and none is taken`);
  if (rolePartId) put(['kind'], { kind: 'role', component: id, part: rolePartId }, { is: kind.is, ...(kind.settings || {}) }, src(['kind']));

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
      put([...at, 'text'], { kind: 'text', component: id, part: p.id }, { prop: p.text }, src([...at, 'text']));
    }
    if (Object.hasOwn(p, 'placed')) {
      const c = p.placed?.component;
      if (!ids.has(c)) bad([...at, 'placed', 'component'], `${JSON.stringify(c)} is no contract of the start`);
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
    const value = Object.fromEntries(['figma', 'from', 'by'].filter((k) => Object.hasOwn(s, k)).map((k) => [k, s[k]]));
    put(at, { kind: 'state', component: id, name, ...(Object.hasOwn(s, 'is') ? { is: s.is } : {}) }, value, src(at));
  }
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
  for (const [name, e] of Object.entries(doc.events || {})) {
    strange(e, KNOWN.event, ['events', name]);
    const [part] = typeof e.from === 'string' ? e.from.split('.') : [];
    if (!partIds.has(part)) bad(['events', name, 'from'], `${JSON.stringify(e.from)} names no part`);
    put(['events', name], { kind: 'event', component: id, name }, { from: e.from }, src(['events', name]));
  }

  const looks = doc.looks ?? [];
  const refused = cannot(looks, parts, tokens), queried = questions(looks, root, tokens);
  for (const r of refused) bad(r.at, r.why);
  for (const q of queried) ask(q.at, q.why);
  const skip = new Set([...refused, ...queried].map((r) => pointer(r.at)));
  looks.forEach((l, i) => {
    const at = ['looks', i];
    strange(l, KNOWN.look, at);
    if (!partIds.has(l.part)) bad([...at, 'part'], `${JSON.stringify(l.part)} is not a part`);
    if (!l.set || typeof l.set !== 'object' || !Object.keys(l.set).length) bad([...at, 'set'], 'the look sets nothing');
    const when = l.when ?? null;
    for (const [opt, v] of Object.entries(when?.prop || {})) {
      const p = props[opt];
      if (!p) bad([...at, 'when', 'prop', opt], `${opt} is not an option`);
      else if (p.type === 'enum' && !p.values?.includes(v)) bad([...at, 'when', 'prop', opt], `${JSON.stringify(v)} is not a value of ${opt}`);
      else if (p.type === 'boolean' && typeof v !== 'boolean') bad([...at, 'when', 'prop', opt], `${opt} is true or false`);
    }
    if (when?.state && !Object.hasOwn(states, when.state)) bad([...at, 'when', 'state'], `${when.state} is not a state`);
    for (const [css, v] of Object.entries(l.set || {})) {
      const vat = [...at, 'set', css];
      if (skip.has(pointer(vat))) continue;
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
        // flex-direction unstated is row, CSS's own initial value (css-flexbox-1 §5.1, Initial: row,
        // https://www.w3.org/TR/css-flexbox-1/#flex-direction-property), not a value made up
        const dir = String(stated(looks, l.part, ['flex-direction'], l.when) ?? 'row');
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
  const t = takeTokens(start);
  const facts = [], faults = [...t.faults], unknown = [], told = [], asked = [];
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
     under that name. A file named otherwise gives none, and none is made up. `byFile` holds each by that name. */
  const byFile = new Map();
  for (const [rel, doc] of docs) {
    const m = CONTRACT_FILE.exec(path.basename(rel));
    if (m) byFile.set(m[1], [rel, doc]);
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
  /* Each icon is tied to its contract by the map's key, the icon's neutral name, which is that contract's file name in
     the start (icons.json's about: each placed icon's neutral name); an icon no contract file is named for is refused.
     The start's contracts hold no field of their own naming an icon, so this key is the start's one tie; take writes it
     into the contract as the icon fact's component, which make reads. The Figma side is linked by the map's key field,
     never by a name (the tests' REFERENCE.md, C.icon). */
  for (const [name, icon] of Object.entries(icons)) {
    const tied = byFile.get(name);
    if (!tied || typeof tied[1].id !== 'string' || !tied[1].id) { faults.push(`icons.json: ${pointer(['icons', name])}: the icon ${name} names no contract: the start holds no ${CONTRACTS}/${name}.contract.json with an id, and no tie is made up`); continue; }
    facts.push(fact({ kind: 'icon', name, component: tied[1].id }, icon, `icons.json#${pointer(['icons', name])}; ${tied[0]}: the contract whose file name is the icon's neutral name`));
  }
  for (const [rel, doc] of docs) {
    const r = takeContract(rel, doc, { tokens: t.tokens, table, ids });
    facts.push(...r.facts); faults.push(...r.faults); unknown.push(...r.unknown); told.push(...r.told); asked.push(...r.asked);
  }
  return { facts, faults, unknown, told, asked };
}
