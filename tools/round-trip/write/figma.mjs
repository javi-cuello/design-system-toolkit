/* The Figma writer (stage-0-m2-button.md step 6): the contract as Figma's words, figma.json in the shape of the tests'
   REFERENCE.md (Figma's words): its tokens as variables in collections, and each component as a set of variants, every
   variant's layers with the Plugin API's own fields. It reads the contract and the table, and through figma-words.mjs
   each word's Figma side; nothing else. A fact, or a part of one, with no Figma form is not written and is named in
   `losses` at its home (contract.mjs, home), one gap per fact in toolkit-standard §D 15's shape ({ at, kind, why }), as
   the CSS writer names its own; a contract the writer cannot place at all is refused by its place.
   Every contract of the start is a set, a contract another places (an icon, an avatar) too: the placing part is an
   instance of that set's component. An svg's parts are layers: a part with a path (`d`) is a VECTOR, the svg holding it
   a frame. The same contract gives the same bytes. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import { FILE, home, readJson } from '../contract.mjs';
import { at, faultList, grouped, rootsOf } from './css.mjs';
import { SIZE_SCOPE, SVG_FIELD, converterOf, colourOf, lengthOf, noteOf, svgRow, variableOf } from '../figma-words.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
/* Which CSS properties a child takes from its parent where it states none: mdn-data's `inherited`, the published list
   losses.mjs reads too. */
const MDN = path.join(HERE, '..', '..', 'component-contract', 'vendor', 'mdn-data', 'css', 'properties.json');
/* The one mode of a collection whose tokens hold a value for every mode: the contract's own key for that value. */
const ANY = 'any';
/* A Reaction's trigger type, read from figma-nodes.json's Trigger (made from @figma/plugin-typings): the one type whose
   last word is the given one; a typings bump that drops it, or names two, stops the writer rather than guess. */
const TRIGGERS = readJson(HERE, '..', '..', 'component-contract', 'figma-nodes.json').objects.Trigger.values.type;
function triggerType(word) {
  const hit = TRIGGERS.filter((t) => t.split('_').at(-1) === word);
  if (hit.length !== 1) throw new Error(`figma-nodes.json's Trigger names ${hit.length} types ending ${word}, not one`);
  return hit[0];
}

/* A component's state property: { name, options: [Figma names], rest, byOption } from its states' `figma` (`<name>=<option>`),
   or { why }. The rest state, the one nobody enters and no option follows, is the default. */
function stateAxis(states) {
  if (!states.length) return null;
  const split = states.map((s) => String(s.value.figma).split('='));
  if (split.some((x) => x.length !== 2 || !x[0].trim() || !x[1].trim())) return { why: 'a state\'s Figma name is not <property>=<option>' };
  const names = new Set(split.map((x) => x[0].trim()));
  if (names.size !== 1) return { why: `the states name ${names.size} Figma properties, not one` };
  const rest = states.filter((s) => !s.value.by && !s.value.from);
  if (rest.length !== 1) return { why: `${rest.length} states are entered by nobody, so the default state is not stated` };
  const optionOf = new Map(states.map((s, i) => [s.name, split[i][1].trim()]));
  return { name: [...names][0], options: states.map((s) => optionOf.get(s.name)), rest: optionOf.get(rest[0].name), optionOf };
}

/* A boolean option Figma holds as a BOOLEAN property: every look it conditions shows nothing of one part when it is
   false, and nothing else (a property shows or hides a layer, ComponentPropertyType BOOLEAN). → the part, or null. */
function visibilityPart(name, looks) {
  const of = looks.filter((l) => Object.hasOwn(l.when?.prop || {}, name));
  if (!of.length) return null;
  const ok = of.every((l) => l.word === 'show' && l.value === 'none' && !l.when.state && Object.keys(l.when.prop).length === 1 && l.when.prop[name] === false);
  const parts = new Set(of.map((l) => l.part));
  return ok && parts.size === 1 ? [...parts][0] : null;
}

/* An svg's attributes (SVG 2's presentation attributes and the path's d) as the Plugin API's fields: each by the table's
   row whose CSS side is its name, through that row's Figma field's converter (figma-words.mjs SVG_FIELD), one place for
   the writer and the reader. viewBox "0 0 w h" is the frame's own size, the coordinates its children are drawn in, and
   its text kept in the writer's own data (pluginData, PluginDataMixin), since no Figma field says a frame's size was a
   viewBox. An attribute no row holds, a row whose field has no converter yet, or a value the field cannot hold
   (currentColor) is a named loss; one it holds in part (a converter's put with both fields and why) is written and its
   loss named. */
function svgFields(attrs, node, holds, lose, rows) {
  for (const a of attrs) {
    const v = String(a.value).trim(), no = (why) => lose(a.i, 'attribute', `${a.name} on ${a.part}: ${why}`);
    if (a.name === 'viewBox' && holds) {
      const n = v.split(/[\s,]+/).map(Number);
      if (n.length === 4 && n[0] === 0 && n[1] === 0 && n[2] > 0 && n[3] > 0) node.viewBox = { size: [n[2], n[3]], text: v }; else no('a viewBox not at 0 0 has no field');
      continue;
    }
    const row = svgRow(rows, a.name);
    if (!row) { no('no row of the table holds it'); continue; }
    const conv = SVG_FIELD[row.figma];
    if (!conv) { no(`the table's ${row.figma} is not written yet`); continue; }
    /* a value the field holds in part: its fields written, and what does not come back named */
    const r = conv.put(v);
    if (r.fields) Object.assign(node.fields, r.fields);
    if (r.why) no(r.why);
  }
}

/* Why Figma's words hold no field for a fact of each kind the writer drops whole; one gap per such fact, at its home. */
const WHOLE = {
  role: "the element's role and its settings: no node field or object names a role (figma-nodes.json)",
  spoken: 'the spoken name: no node field or object names an accessible name (figma-nodes.json)',
  event: "what the component hands on: a Reaction's actions (figma-nodes.json objects.Action) move a prototype, play media or set a variable, and none calls the code",
  file: "the made file's name: a node's dev resource (addDevResourceAsync, figma-nodes.json) holds a name only beside its url, and the contract states no url for the made file",
};
/* The kinds of a component's facts the writer writes, whole or in part, each naming what of it is lost. Which kinds it
   handles is this writer's own code, the branches below, so no file owns the list: a kind with no branch here is
   dropped whole and named, by WHOLE's reason or as not written. */
const WRITTEN = new Set(['component', 'option', 'part', 'text', 'placed', 'attribute', 'look', 'state', 'unstated']);
/* A component's folder: the page and the sections its set stands in (PageNode, SectionNode), the writer's own way to
   place a set; a place is no field, so no row of the table holds it, and this one key of the component fact is the
   writer's. Every other key a set holds is the table's: a row on a COMPONENT_SET whose contract is that key and whose
   Figma field the written set gives back as stated (the name and the description rows). */
const FOLDER = 'folder';

/* → { figma, losses } or { faults }. */
export function writeFigma(doc, rows) {
  const { faults, say } = faultList();
  /* each fact's gaps, by its index: one loss per fact at its home, its reasons joined, each said once */
  const gaps = new Map();
  const lose = (i, kind, why) => { if (!gaps.has(i)) gaps.set(i, { kind, whys: [] }); const g = gaps.get(i); if (!g.whys.includes(why)) g.whys.push(why); };
  const { tokens, modes, icons, components, twice } = grouped(doc);
  for (const [place, why] of twice) say(place, why);
  const inherited = new Set(Object.entries(JSON.parse(fs.readFileSync(MDN, 'utf8'))).filter(([, p]) => p.inherited === true).map(([n]) => n));
  const byWord = new Map(rows.map((r) => [r.word, r]));
  const inherits = (word) => inherited.has([].concat(byWord.get(word)?.css ?? [])[0]);
  const defaultMode = modes?.value.default;

  /* The variables: each token in its collection, its value by mode; a collection's modes are the modes fact's where it
     is the modes fact's, else the one `any`. */
  const collections = {}, variables = {}, tokenAt = new Map();
  for (const [t, f] of [...tokens].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (typeof f.collection !== 'string' || !f.collection) { say(at(f.i), `the token ${t} names no collection; take the start again`); continue; }
    if (t.split('.').some((s) => s.includes('/'))) { say(at(f.i, 'token'), `a step of ${t} holds /, Figma's group separator`); continue; }
    const own = modes && f.collection === modes.value.name;
    const keys = Object.keys(f.value).filter((k) => k !== 'type');
    if (!own && !(keys.length === 1 && keys[0] === ANY)) { say(at(f.i, 'value'), `the token ${t} of ${f.collection} holds values by mode, and only the modes fact's collection has modes`); continue; }
    if (own && keys.includes(ANY)) { say(at(f.i, 'value'), `the token ${t} of the modes fact's collection holds a value for any mode`); continue; }
    collections[f.collection] = own ? { modes: modes.value.modes, default: modes.value.default } : { modes: [ANY], default: ANY };
    const type = f.value.type === 'color' ? 'COLOR' : f.value.type === 'dimension' ? 'FLOAT' : null;
    if (!type) { lose(f.i, 'token', `a token of type ${f.value.type} has no Figma variable type written yet`); continue; }
    const values = {};
    let bad = null;
    for (const k of keys) {
      const v = f.value[k];
      if (type === 'COLOR') { const c = colourOf(v); if (c.why || c.opacity !== 1) bad = c.why || 'a colour token with an alpha is not written yet'; else values[k] = c.color; }
      else { const n = lengthOf(v); if (n === null) bad = `${JSON.stringify(v)} is no length in px`; else values[k] = n; }
    }
    if (bad) { lose(f.i, 'token', bad); continue; }
    variables[variableOf(t)] = { collection: f.collection, type, modes: values };
    tokenAt.set(variableOf(t), f.i);
  }
  /* the modes fact is its collection: its name, modes and default mode; any other field it states has none */
  if (modes) {
    if (!collections[modes.value.name]) lose(modes.i, 'modes', `no token is written in its collection ${modes.value.name}, so no collection holds its modes`);
    /* a key the written collection gives back as stated is held: its name as its key, its modes and default mode as its
       fields (figma.json's form of VariableCollection's name, modes and defaultModeId); any other key is lost */
    const col = collections[modes.value.name];
    const back = (k) => (k === 'name' ? col !== undefined : col !== undefined && Object.hasOwn(col, k) && same(col[k], modes.value[k]));
    if (col) for (const k of Object.keys(modes.value)) if (!back(k)) lose(modes.i, 'modes', `its ${k}: a VariableCollection holds its name, its modes and its default mode (figma-nodes.json objects.VariableCollection), no ${k}`);
  }
  for (const x of icons) lose(x.i, 'icon', "an icon's import: Figma holds the component an instance places, never the code's import");

  const sets = [];
  for (const [id, c] of components) {
    const comp = (c.component || [])[0];
    if (!comp) { say(`${FILE}: /facts`, `${id} has no component fact`); continue; }
    const roots = rootsOf(c);
    if (roots.length !== 1) { say(`${FILE}: /facts`, `${id} has ${roots.length} root parts, not one`); continue; }
    const looks = c.look || [], states = c.state || [], parts = c.part || [];
    for (const [kind, list] of Object.entries(c)) if (!WRITTEN.has(kind)) for (const f of list) lose(f.i, kind, WHOLE[kind] ?? `a fact of kind ${kind} is not written to Figma`);
    for (const p of parts) if (Object.hasOwn(p.value, 'element')) lose(p.i, 'part', `${p.part}'s element ${JSON.stringify(p.value.element)}: a layer's type is a NodeType (figma-nodes.json types), never an HTML element`);
    for (const s of states) {
      const gone = ['its own name', ...(s.is !== undefined ? ['its selector'] : []), ...(s.value.from !== undefined ? ['the option it follows'] : [])];
      lose(s.i, 'state', `${s.name}: a VARIANT property holds one name per option, its Figma name ${s.value.figma}; ${gone.join(', ')} ${gone.length > 1 ? 'have' : 'has'} no field`);
    }
    const axis = stateAxis(states);
    if (axis?.why) { say(at(states[0].i), axis.why); continue; }
    const followed = new Set(states.filter((s) => s.value.from).map((s) => s.value.from));
    const properties = {}, axes = [], hides = new Map();
    for (const o of c.option || []) {
      const v = o.value;
      /* a boolean option a state follows is a BOOLEAN property of its own (ComponentPropertyType BOOLEAN); the state
         property still holds the looks it brings, so the variants are not split by it */
      if (followed.has(o.name)) {
        if (v.type === 'boolean') properties[o.name] = { type: 'BOOLEAN', default: v.default, contract: o.name };
        else lose(o.i, 'option', `an option of type ${v.type} that a state follows has no property of its own`);
        continue;
      }
      if (v.type === 'enum') {
        if (!Object.hasOwn(v, 'default')) { say(at(o.i, 'value'), `the option ${o.name} is a variant property and states no default`); continue; }
        properties[o.name] = { type: 'VARIANT', default: v.default, options: v.values, contract: o.name };
        axes.push([o.name, v.values]);
      } else if (v.type === 'boolean') {
        const part = visibilityPart(o.name, looks);
        if (part) { properties[o.name] = { type: 'BOOLEAN', default: v.default, contract: o.name }; hides.set(o.name, part); }
        else { properties[o.name] = { type: 'VARIANT', default: String(v.default), options: ['true', 'false'], contract: o.name }; axes.push([o.name, ['true', 'false']]); }
      } else if (v.type === 'string') {
        const shown = (c.text || []).find((t) => t.value.prop === o.name);
        const dflt = Object.hasOwn(v, 'default') ? v.default : v.sample;
        const unheld = ['required', 'sample'].filter((k) => Object.hasOwn(v, k));
        if (unheld.length) lose(o.i, 'option', `${o.name}'s ${unheld.join(' and ')}: a TEXT property holds one default string (ComponentPropertyDefinitions), not whether it is required or a sample`);
        if (!shown) lose(o.i, 'option', `the string option ${o.name} is shown by no part, so no text property holds it`);
        else if (typeof dflt !== 'string') say(at(o.i, 'value'), `the text property ${o.name} needs a default, and the option states neither a default nor a sample`);
        else properties[o.name] = { type: 'TEXT', default: dflt, contract: o.name };
      } else lose(o.i, 'option', `an option of type ${v.type} is not written yet`);
    }
    if (axis) { properties[axis.name] = { type: 'VARIANT', default: axis.rest, options: axis.options, contract: 'state', states: Object.fromEntries(states.map((st) => [axis.optionOf.get(st.name), st.name])) }; axes.push([axis.name, axis.options]); }

    /* The variants: every combination of the variant properties, the default one first (it stands top left of the set,
       ComponentSetNode.defaultVariant), the rest in the properties' order. */
    let combos = [{}];
    for (const [name, options] of axes) combos = combos.flatMap((cb) => options.map((o) => ({ ...cb, [name]: o })));
    const dflt = Object.fromEntries(axes.map(([n]) => [n, properties[n].default]));
    const isDefault = (cb) => axes.every(([n]) => cb[n] === dflt[n]);
    combos = [...combos.filter(isDefault), ...combos.filter((cb) => !isDefault(cb))];

    /* Does a look hold in a variant? Its options by their property, an option a state follows by that state, its state by
       the state property. A look on a BOOLEAN property is that property's reference, not a value. */
    const stateOf = new Map(states.map((s) => [s.name, s]));
    const holds = (l, cb) => {
      for (const [name, v] of Object.entries(l.when?.prop || {})) {
        if (hides.has(name)) return false;
        if (followed.has(name)) { const s = states.find((x) => x.value.from === name); if ((cb[axis.name] === axis.optionOf.get(s.name)) !== (v === true)) return false; continue; }
        if (!properties[name] || properties[name].type !== 'VARIANT') return false;
        if (cb[name] !== String(v)) return false;
      }
      if (l.when?.state && cb[axis?.name] !== axis?.optionOf.get(l.when.state)) return false;
      return true;
    };
    for (const l of looks) for (const name of Object.keys(l.when?.prop || {})) if (properties[name]?.type === 'TEXT') lose(l.i, 'look', `a look conditioned on the text option ${name}: Figma's variants do not hold it`);
    for (const l of looks) if (l.when?.state) lose(l.i, 'look', `${l.word} on ${l.part} under the state ${l.when.state}: the state property holds its Figma name, never the contract's name for the state`);
    for (const t of c.text || []) if (properties[t.value.prop]?.type !== 'TEXT') lose(t.i, 'text', `${t.part} shows ${t.value.prop}, which no TEXT property holds`);
    const rank = (l) => [l.when?.state ? 1 + states.findIndex((s) => s.name === l.when.state) : 0, Object.keys(l.when?.prop || {}).length];
    const ordered = [...looks].sort((a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1] || a.i - b.i; });
    const kids = (pid) => parts.filter((p) => p.value.parent === pid).sort((a, b) => a.value.order - b.value.order);
    const loseLook = (l, why) => lose(l.i, 'look', `${l.word}: ${why}`);
    /* the looks written in some variant, and those that moved a field in one: a look under a condition that never moves
       one gives what the looks before it give, and a variant holds each field once */
    const applied = new Set(), moved = new Set();
    const ctx = { tokens, defaultMode };

    const nodeOf = (p, cb, passed) => {
      const pid = p.part, isRoot = p.value.parent === null;
      const text = (c.text || []).find((t) => t.part === pid), placed = (c.placed || []).find((t) => t.part === pid);
      const attrs = (c.attribute || []).filter((a) => a.part === pid);
      const type = isRoot ? 'COMPONENT' : text ? 'TEXT' : placed ? 'INSTANCE' : attrs.some((a) => a.name === 'd') ? 'VECTOR' : 'FRAME';
      const node = { name: pid, type, part: pid, visible: true, fields: {}, bound: {}, references: {}, children: [] };
      if (attrs.length) svgFields(attrs, node, kids(pid).length > 0, lose, rows);
      if (placed) node.main = placed.value.component;
      if (text && properties[text.value.prop]?.type === 'TEXT') { node.fields.characters = properties[text.value.prop].default; node.references.characters = text.value.prop; }
      for (const [name, part] of hides) if (part === pid) { node.references.visible = name; node.visible = properties[name].default === true; }
      const own = ordered.filter((l) => l.part === pid && holds(l, cb));
      const down = new Map(passed);
      const apply = (l) => {
        const w = converterOf(byWord.get(l.word));
        if (!w) return loseLook(l, 'the word has no Figma side');
        if (w.node === 'TEXT' && type !== 'TEXT') { if (!inherits(l.word)) loseLook(l, `it is a text's field, and ${pid} is no text`); return; }
        const r = w.put(l.value, ctx);
        if (r.why) return loseLook(l, r.why);
        /* what the fields give back, by the reader's own way (figma-words.mjs get): a value they do not give again is lost */
        const g = w.get(r.fields, r.bound || {});
        if (g.why) loseLook(l, `the fields it is written to give no value back: ${g.why}`);
        else if (g.v !== String(l.value).trim()) loseLook(l, `${JSON.stringify(String(l.value))} comes back ${JSON.stringify(g.v)}`);
        applied.add(l.i);
        if (Object.entries(r.fields).some(([k, v]) => !same(k === 'visible' ? node.visible : node.fields[k], v) || (k !== 'visible' && node.bound[k] !== r.bound?.[k]))) moved.add(l.i);
        /* a later look writes a field over an earlier one, its tie with it: a plain value leaves the field tied to nothing */
        for (const [k, v] of Object.entries(r.fields)) { if (k === 'visible') node.visible = v; else { node.fields[k] = v; delete node.bound[k]; } }
        Object.assign(node.bound, r.bound);
      };
      for (const l of own) { if (inherits(l.word) && type !== 'TEXT') down.set(l.word, l); apply(l); }
      /* a text takes what its parents state of an inherited word and it does not (CSS's inheritance, mdn-data) */
      if (type === 'TEXT') for (const [word, l] of passed) if (!own.some((x) => x.word === word)) apply(l);
      for (const k of kids(pid)) node.children.push(nodeOf(k, cb, down));
      if (node.viewBox) {
        const [w, h] = node.viewBox.size;
        node.pluginData = { viewBox: node.viewBox.text };
        delete node.viewBox;
        if (node.fields.width === undefined && node.fields.height === undefined) Object.assign(node.fields, { width: w, height: h });
        if (node.fields.width !== w || node.fields.height !== h) {
          lose(attrs.find((a) => a.name === 'viewBox').i, 'attribute', `viewBox on ${pid}: its size differs from the layer's, and a frame holds one size`);
        }
      }
      return node;
    };
    /* who enters a state, where a Reaction's trigger says so: a person's pointer over the element (:hover) is a hover,
       its activation (:active) a press, each the one of figma-nodes.json's Trigger types (the plugin typings') that
       names it; any other `by` has no trigger */
    const TRIGGER = { ':hover': triggerType('HOVER'), ':active': triggerType('PRESS') };
    const triggerOf = new Map();
    for (const s of states) {
      if (!s.value.by) continue;
      const t = TRIGGER[s.is ?? s.value.is];
      if (t && s.value.by === 'person') triggerOf.set(axis.optionOf.get(s.name), t);
      else lose(s.i, 'state', `${s.name}: who enters it (${s.value.by}) is held by no Reaction trigger`);
    }
    const variants = combos.map((cb) => {
      const node = nodeOf(roots[0], cb, new Map()), t = axis && triggerOf.get(cb[axis.name]);
      if (t) node.reactions = [{ trigger: { type: t } }];
      return { variant: cb, node };
    });
    /* an inherited word on a part with no text below it reaches no Figma field */
    const texts = (pid) => kids(pid).some((k) => (c.text || []).some((t) => t.part === k.part) || texts(k.part));
    for (const l of looks) if (inherits(l.word) && converterOf(byWord.get(l.word))?.node === 'TEXT' && !(c.text || []).some((t) => t.part === l.part) && !texts(l.part)) loseLook(l, `no text below ${l.part} takes it`);
    for (const l of looks) if (l.when && applied.has(l.i) && !moved.has(l.i)) loseLook(l, `on ${l.part}, in every variant it holds in, the looks before it already give its value, and a variant holds each field once`);
    /* a component's folder is the page and the sections it stands in (PageNode, SectionNode), one per step of its path */
    const folder = typeof comp.value.folder === 'string' && comp.value.folder ? comp.value.folder.split('/') : [];
    const about = { ...(Object.hasOwn(comp.value, 'description') ? { description: comp.value.description } : {}), ...(folder.length ? { page: folder[0], sections: folder.slice(1) } : {}) };
    /* a fact left for a person to settle is a note on the set for a person: an Annotation's label (AnnotationsMixin,
       figma-nodes.json objects.Annotation), one per fact; a fact whose label could not be read back the same is lost */
    const annotations = [];
    for (const u of c.unstated || []) {
      const n = noteOf.put(u);
      if (n.why) lose(u.i, 'unstated', n.why); else annotations.push({ label: n.label });
    }
    const set = { contract: id, name: comp.value.name, ...about, ...(annotations.length ? { annotations } : {}), properties, variants };
    sets.push(set);
    for (const [k, v] of Object.entries(comp.value || {})) {
      if (k !== FOLDER && !rows.some((r) => r.node === 'COMPONENT_SET' && r.contract === k && typeof r.figma === 'string' && same(set[r.figma], v))) lose(comp.i, 'component', `its ${k}: a set holds its name, description and folder, no ${k}`);
    }
  }
  if (faults.length) return { faults };
  /* a number variable's scopes are the scopes of the fields it is bound to (VariableScope): where it is bound to a
     field with no size scope, or to none, it is given none, and the reader names its unit lost */
  const scopes = new Map();
  const walk = (n) => { for (const [k, v] of Object.entries(n.bound || {})) { if (!scopes.has(v)) scopes.set(v, new Set()); scopes.get(v).add(SIZE_SCOPE[k] ?? null); } (n.children || []).forEach(walk); };
  for (const s of sets) for (const v of s.variants) walk(v.node);
  for (const [name, v] of Object.entries(variables)) {
    const got = [...(scopes.get(name) || [])];
    if (v.type === 'FLOAT' && got.length && !got.includes(null)) v.scopes = got.sort();
    else if (v.type === 'FLOAT') lose(tokenAt.get(name), 'token', `${name}'s unit: it is tied to no field with a size scope (VariableScope), so Figma never says its number is in px`);
  }
  const losses = [...gaps].sort(([a], [b]) => a - b).map(([i, g]) => ({ at: home(i), kind: g.kind, why: g.whys.join('; ') }));
  return { figma: { collections, variables, sets }, losses };
}
