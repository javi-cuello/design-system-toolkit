/* The Figma reader (stage-0-m2-button.md step 6): figma.json back into the contract's facts, through the table and
   figma-words.mjs alone. It reads only figma.json: a fact Figma holds no field for is not carried from the contract, it
   is listed in `losses` by its kind, in toolkit-standard §D 15's shape ({ at, kind, why }), and so is a value Figma's
   fields could have come from more than one contract value. Looks are read back from the variants: the default
   variant's value is a look with no condition, and one that a single option changes is a look under that option. */
import { SVG_FIELD, WORDS, sizeInPx, svgRow, tokenOf, wholeToken } from '../figma-words.mjs';
import { fact, pointer } from '../contract.mjs';

const FILE = 'figma.json';
const here = (...k) => `${FILE}#${pointer(k)}`;
/* The person's ruling (the round trip's session, 2026-12-30): what a component does towards its page and the files it is
   made in are named losses on the Figma leg. The stage asks that every loss be named (stage-0.md:7, "with every loss it
   makes named"; stage-0.md:87, nothing "lost without a word"), and keeping them in the file's shared plugin data is
   outside this stage (draft-8-part-1.md:987). */
const RULING = 'the ruling of 2026-12-30 (stage-0.md:7, stage-0.md:87; shared plugin data is outside this stage, draft-8-part-1.md:987)';
/* Each kind of fact Figma's words hold no field for, and why: said whatever the contract held. */
const KIND_LOSSES = [
  ['file', `the made file's name: Figma names no code file; ${RULING}`],
  ['event', `what the component hands on when pressed: Figma's layers hold no event; ${RULING}`],
  ['role', `the element's role and its settings (type): Figma's layers hold no role; ${RULING}`],
  ['attribute', `an element's attributes, and an svg's that no layer field holds (aria-hidden, currentColor); a path's d comes back in Figma's absolute spelling, its shape the same; ${RULING}`],
  ['modes', `the attribute a page sets a mode by, and each mode's media query: a collection holds its modes alone; ${RULING}`],
  ['spoken', 'the spoken name: no Figma field holds it'],
  ['unstated', "a fact the hand left for a person to settle: Figma's words hold no such note"],
  ['component', "the component's folder: a set holds its name and description, and no folder"],
  ['part', "a part's element (button, span, svg): a layer is a frame, a text or an instance, never an element"],
  ['state', "a state's own name, its selector and who enters it: the variant property holds only its option's Figma name"],
  ['icon', "an icon's import path: Figma holds the component an instance places, never the code's import"],
  ['token', "a dimension token's unit: a FLOAT variable holds a number and no unit, read as px only where its scopes name a size"],
  ['option', 'a text option: a TEXT property holds one default, and not whether it is required, a default or a sample'],
  ['look', `show: inline-flex or flex: auto layout holds the row, never whether its box is inline; ${RULING}`],
  ['look', "a look a part passes down to its texts (colour, type): Figma holds it on each text, so it comes back at the highest part whose texts all hold it"],
  ['look', 'a look under a state: the state property holds its Figma name, not the name of the state the contract gives'],
  ['look', 'a look the others already give (the same value again under a narrower condition): the variants hold each value once'],
  ['look', 'a length written 0 comes back 0px: a Figma field holds the number, not how it was written'],
];

/* figma.json → { facts, losses }. `rows` the table. */
export function readFigma(doc, rows) {
  const facts = [], losses = KIND_LOSSES.map(([kind, why]) => ({ at: `${FILE}: /`, kind, why }));
  const lose = (k, kind, why) => losses.push({ at: `${FILE}: ${pointer(k)}`, kind, why });
  /* the modes fact: the one collection with modes of its own (not the one `any`), its name, modes and default mode
     (VariableCollection.modes, defaultModeId, figma-nodes.json objects.VariableCollection) */
  const own = Object.entries(doc.collections || {}).filter(([, c]) => !(c.modes.length === 1 && c.modes[0] === 'any'));
  if (own.length === 1) facts.push(fact({ kind: 'modes' }, { name: own[0][0], modes: own[0][1].modes, default: own[0][1].default }, here('collections', own[0][0])));
  else if (own.length > 1) lose(['collections'], 'modes', `${own.length} collections hold modes, and the contract has one modes fact`);
  for (const [name, v] of Object.entries(doc.variables || {})) {
    const col = doc.collections?.[v.collection];
    if (!col) { lose(['variables', name, 'collection'], 'token', `the collection ${v.collection} is not in the file`); continue; }
    /* a FLOAT variable is a number with no unit: a dimension in px only where its scopes name a size (Variable.scopes,
       VariableScope, figma-words.mjs SIZE_SCOPE), else a named loss */
    if (v.type !== 'COLOR' && v.type !== 'FLOAT') { lose(['variables', name], 'token', `a variable of type ${v.type} is not read yet`); continue; }
    if (v.type === 'FLOAT') { const px = sizeInPx(v.scopes); if (px !== true) { lose(['variables', name, 'scopes'], 'token', `${name}: ${px}`); continue; } }
    const value = { type: v.type === 'COLOR' ? 'color' : 'dimension' };
    for (const m of col.modes) value[m] = v.type === 'FLOAT' ? `${v.modes[m]}px` : v.modes[m];
    facts.push(fact({ kind: 'token', token: tokenOf(name), collection: v.collection }, value, here('variables', name)));
  }
  (doc.sets || []).forEach((set, si) => readSet(set, si, rows, facts, lose));
  return { facts, losses };
}

/* The rows a layer holds: each row with a Figma side this layer's type takes (a TEXT row on a text alone), whose fields
   the layer holds, and whose fields no other held row holds wholly (edge-tint inside edge). */
function heldRows(node, rows) {
  const keys = new Set(Object.keys(node.fields || {}));
  const fit = rows.filter((r) => WORDS[r.word] && r.word !== 'show' && !Object.hasOwn(r, 'contract') && (r.node === 'TEXT') === (node.type === 'TEXT'))
    .map((r) => [r, [].concat(r.figma ?? [])]).filter(([, f]) => f.some((x) => keys.has(x)));
  return fit.filter(([r, f]) => !fit.some(([o, g]) => o !== r && g.length > f.length && f.every((x) => g.includes(x)))).map(([r]) => r);
}

function readSet(set, si, rows, facts, lose) {
  const id = set.contract, props = set.properties || {};
  // (the id the facts are filed under, and each property's contract name, are figma.json's own fields, written beside what
  // Figma holds: no Figma field holds them, so each is named a loss where it is taken)
  lose(['sets', si, 'contract'], 'component', `${id}: the component's id: a set holds its name (${set.name}), not the contract's id; the facts are filed under figma.json's contract field, which no Figma field holds`);
  for (const n of Object.keys(props)) if (props[n].states !== undefined) lose(['sets', si, 'properties', n, 'states'], 'state', `${n}: the contract's name for each state is figma.json's own field, which no Figma field holds`);
  for (const n of Object.keys(props)) if (props[n].contract !== undefined) lose(['sets', si, 'properties', n, 'contract'], 'option', `${n}: the contract's name for this property (${props[n].contract}) is figma.json's own field, which no Figma field holds`);
  /* the component: its set's name and description (PublishableMixin), and its folder from the page and sections it stands in */
  const folder = set.page ? [set.page, ...(set.sections || [])].join('/') : undefined;
  facts.push(fact({ kind: 'component', component: id }, { name: set.name, ...(set.description !== undefined ? { description: set.description } : {}), ...(folder ? { folder } : {}) }, here('sets', si)));
  const stateProp = Object.keys(props).find((n) => props[n].contract === 'state');
  const optionProps = Object.keys(props).filter((n) => n !== stateProp);
  const yesNo = (p) => p.type === 'VARIANT' && p.options.length === 2 && p.options.includes('true') && p.options.includes('false');
  /* A property's contract name is figma.json's field beside it: one without it is named a loss at its place, never
     filled from Figma's own property name. */
  const unnamed = (n) => { if (props[n]?.contract !== undefined) return false; lose(['sets', si, 'properties', n], 'option', `${n}: figma.json gives no contract name for this property, and none is taken from Figma's own name`); return true; };
  for (const n of optionProps) {
    if (unnamed(n)) continue;
    const p = props[n], at = here('sets', si, 'properties', n);
    if (p.type === 'BOOLEAN') facts.push(fact({ kind: 'option', component: id, name: p.contract }, { type: 'boolean', default: p.default }, at));
    else if (yesNo(p)) facts.push(fact({ kind: 'option', component: id, name: p.contract }, { type: 'boolean', default: p.default === 'true' }, at));
    else if (p.type === 'VARIANT') facts.push(fact({ kind: 'option', component: id, name: p.contract }, { type: 'enum', values: p.options, default: p.default }, at));
    else if (p.type === 'TEXT') facts.push(fact({ kind: 'option', component: id, name: p.contract }, { type: 'string', default: p.default }, at));
  }
  const variants = set.variants || [];
  const dflt = Object.fromEntries(Object.entries(props).filter(([, p]) => p.type === 'VARIANT').map(([n, p]) => [n, p.default]));
  const d = variants.findIndex((v) => Object.entries(dflt).every(([n, x]) => v.variant[n] === x));
  if (d < 0) { lose(['sets', si, 'variants'], 'look', `${id}: no variant holds every default, so no look is read`); return; }
  const byPart = (node, k, out = new Map()) => { out.set(node.part, { node, k }); (node.children || []).forEach((c, i) => byPart(c, [...k, 'children', i], out)); return out; };
  const layers = variants.map((v, vi) => byPart(v.node, ['sets', si, 'variants', vi, 'node']));
  const base = layers[d];
  /* each option of the state property is a state, by its Figma name; a person enters it where its variant's Reaction
     trigger is ON_HOVER or ON_PRESS (Trigger, plugin-api.d.ts:5833) */
  if (stateProp) for (const o of props[stateProp].options) {
    const vi = variants.findIndex((v) => Object.entries(dflt).every(([m, x]) => v.variant[m] === (m === stateProp ? o : x)));
    const by = (variants[vi]?.node.reactions || []).some((r) => ['ON_HOVER', 'ON_PRESS'].includes(r.trigger?.type)) ? 'person' : undefined;
    const name = props[stateProp].states?.[o];
    if (name === undefined) lose(['sets', si, 'properties', stateProp, 'states'], 'state', `${o}: figma.json gives no contract name for this state`);
    facts.push(fact({ kind: 'state', component: id, ...(name !== undefined ? { name } : {}) }, { figma: `${stateProp}=${o}`, ...(by ? { by } : {}) }, here('sets', si, 'properties', stateProp)));
  }
  /* each part's place: its parent's part and its index among that parent's children (a node's place in its parent's
     children, ChildrenMixin.children); the root has neither */
  (function place(node, k, parent, order) {
    facts.push(fact({ kind: 'part', component: id, part: node.part }, { order, parent }, here(...k)));
    (node.children || []).forEach((c, i) => place(c, [...k, 'children', i], node.part, i));
  })(variants[d].node, ['sets', si, 'variants', d, 'node'], null, null);
  /* the text a part shows, the component it places, and the option that hides it (a BOOLEAN property's layer is shown
     while it is true, ComponentPropertyReferences.visible) */
  for (const [part, { node, k }] of base) {
    const shown = node.references?.characters;
    if (shown && props[shown]?.contract !== undefined) facts.push(fact({ kind: 'text', component: id, part }, { prop: props[shown].contract }, here(...k, 'references', 'characters')));
    else if (shown) lose([...k, 'references', 'characters'], 'text', `${part}: its text follows ${shown}, a property figma.json gives no contract name, and none is taken from Figma's own name`);
    if (node.type === 'INSTANCE' && node.main) facts.push(fact({ kind: 'placed', component: id, part }, { component: node.main }, here(...k, 'main')));
    const hide = node.references?.visible;
    if (hide && props[hide]?.type === 'BOOLEAN' && props[hide].contract !== undefined) facts.push(fact({ kind: 'look', component: id, part, when: { prop: { [props[hide].contract]: false } }, word: 'show' }, 'none', here(...k, 'references', 'visible')));
    svgAttributes(node, k, part, id, facts, lose, rows);
    if (node.fields?.layoutMode) lose([...k, 'fields', 'layoutMode'], 'look', `show on ${part}: ${node.fields.layoutMode} is flex or inline-flex`);
  }
  const said = new Set(), from = facts.length;
  const valueIn = (vi, part, row) => {
    const l = layers[vi].get(part);
    if (!l || !heldRows(l.node, [row]).length) return undefined;
    const r = WORDS[row.word].get(l.node.fields, l.node.bound || {});
    if (r.why) { const key = `${part} ${row.word}`; if (!said.has(key)) { said.add(key); lose(l.k, 'look', `${row.word} on ${part}: ${r.why}`); } return undefined; }
    return r.v;
  };
  const words = new Map();
  for (const l of layers) for (const [part, { node }] of l) for (const r of heldRows(node, rows)) words.set(`${part}\0${r.word}`, [part, r]);
  const rest = stateProp ? props[stateProp].default : null;
  const asOption = (n, o) => (yesNo(props[n]) ? o === 'true' : o);
  for (const [part, row] of words.values()) {
    const at = (vi) => here(...(layers[vi].get(part)?.k ?? ['sets', si, 'variants', vi]));
    const put = (when, v, vi) => { if (v === undefined) return; const t = wholeToken(v); facts.push(fact({ kind: 'look', component: id, part, when, word: row.word, ...(t ? { token: t } : {}) }, v, at(vi))); };
    const b = valueIn(d, part, row);
    put(null, b, d);
    /* one option moved from its default, everything else at the default: a look under that option where it differs */
    const single = new Map();
    for (const n of optionProps.filter((x) => props[x].type === 'VARIANT' && props[x].contract !== undefined)) for (const o of props[n].options) {
      if (o === props[n].default) continue;
      const vi = variants.findIndex((v) => Object.entries(dflt).every(([m, x]) => v.variant[m] === (m === n ? o : x)));
      if (vi < 0) continue;
      const v = valueIn(vi, part, row);
      if (v !== b) { single.set(`${n}=${o}`, v); put({ prop: { [props[n].contract]: asOption(n, o) } }, v, vi); }
    }
    /* every other variant must be what those looks give; a state's own value, or two options' that differ, is named,
       never guessed: where two options each move a word to its own value, the file does not say which wins */
    variants.forEach((v, vi) => {
      const hits = [...new Set(Object.entries(v.variant).filter(([n, o]) => n !== stateProp && single.has(`${n}=${o}`)).map(([n, o]) => single.get(`${n}=${o}`)))];
      const got = valueIn(vi, part, row);
      if (hits.length <= 1 && got === (hits.length ? hits[0] : b)) return;
      const inState = stateProp && v.variant[stateProp] !== rest;
      const key = `${part} ${row.word} ${inState ? v.variant[stateProp] : 'options'}`;
      if (said.has(key)) return;
      said.add(key);
      lose(layers[vi].get(part)?.k ?? ['sets', si, 'variants', vi], 'look', inState
        ? `${row.word} on ${part} under ${stateProp}=${v.variant[stateProp]}: the contract's name for that state is not in Figma's words`
        : `${row.word} on ${part}: a value two options or more give together is not read yet`);
    });
  }
  liftInherited(facts, from, base, layers[d], id);
}

/* An svg's attributes from its layers: on a VECTOR, each table row whose Figma field has an svg converter
   (figma-words.mjs SVG_FIELD, the writer's own), read back under the row's CSS name; the frame that holds vectors is the
   svg, its viewBox the one the writer kept in its data, and its empty fills fill none. */
const holdsVector = (n) => (n.children || []).some((c) => c.type === 'VECTOR' || holdsVector(c));
function svgAttributes(node, k, part, id, facts, lose, rows) {
  const f = node.fields || {}, put = (name, value, field) => facts.push(fact({ kind: 'attribute', component: id, part, name }, value, here(...k, 'fields', field)));
  const read = (row) => { const r = SVG_FIELD[row.figma].get(f[row.figma]); if (r) put([].concat(row.css)[0], r.v, row.figma); };
  if (node.type === 'VECTOR') {
    for (const row of rows) if (typeof row.figma === 'string' && SVG_FIELD[row.figma] && svgRow(rows, [].concat(row.css ?? [])[0]) === row && row.figma in f) read(row);
  } else if (holdsVector(node)) {
    /* a viewBox only as the writer kept it in its own data (pluginData); a frame's size alone never says it was one */
    const vb = node.pluginData?.viewBox;
    if (typeof vb === 'string') facts.push(fact({ kind: 'attribute', component: id, part, name: 'viewBox' }, vb, here(...k, 'pluginData', 'viewBox')));
    else lose(k, 'attribute', `viewBox on ${part}: no viewBox is kept in the writer's data, and a frame's size never says it was one`);
    const fill = svgRow(rows, 'fill');
    if (fill && Array.isArray(f[fill.figma]) && !f[fill.figma].length) put('fill', 'none', fill.figma);
  }
}

/* A text's word (a TEXT row: colour and type, each an inherited property in CSS, mdn-data) is written on every text that
   takes it, so it is read back once, at the highest part every text below which holds the same value under the same
   condition: the part that states it for all of them. Texts that differ keep their own. The layer tree gives each
   part's parent (a node's place in its parent's children). */
function liftInherited(facts, from, base, tree, id) {
  const parentOf = new Map(), kidsOf = new Map();
  for (const [part, { node }] of tree) for (const c of node.children || []) { parentOf.set(c.part, part); kidsOf.set(part, [...(kidsOf.get(part) || []), c.part]); }
  const isText = (part) => tree.get(part)?.node.type === 'TEXT';
  const textsUnder = (part) => (isText(part) ? [part] : (kidsOf.get(part) || []).flatMap(textsUnder));
  const textWord = (f) => f.kind === 'look' && f.component === id && isText(f.part) && WORDS[f.word]?.node === 'TEXT';
  const keyOf = (f) => JSON.stringify([f.word, f.when]);
  const mine = facts.slice(from).filter(textWord);
  const byKey = new Map();
  for (const f of mine) { const k = keyOf(f); if (!byKey.has(k)) byKey.set(k, new Map()); byKey.get(k).set(f.part, f); }
  const drop = new Set();
  for (const held of byKey.values()) for (const [part, f] of held) {
    let top = part;
    for (let up = parentOf.get(part); up !== undefined; up = parentOf.get(up)) {
      const under = textsUnder(up);
      if (under.every((t) => held.has(t) && JSON.stringify(held.get(t).value) === JSON.stringify(f.value))) top = up; else break;
    }
    if (top === part) continue;
    drop.add(f);
    if (textsUnder(top)[0] === part) facts.push({ ...f, part: top });
  }
  for (let i = facts.length - 1; i >= from; i--) if (drop.has(facts[i])) facts.splice(i, 1);
}
