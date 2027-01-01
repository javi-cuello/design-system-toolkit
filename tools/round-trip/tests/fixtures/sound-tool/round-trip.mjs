#!/usr/bin/env node
/* A stand-in for tools/round-trip/round-trip.mjs, for test-sound.mjs only: it answers each verb the tests call with what
   the go-button case's open files say (facts.json, plants.json) and the code written by hand in made/, so m1-button.mjs
   and m2-button.mjs can be run whole, their browser and file reading included. It is no part of the tool and is never
   counted: exit.mjs refuses a run with ROUND_TRIP_TOOL set. ROUND_TRIP_PLANT plants one fault in its output:
   `padding` writes the made CSS's end padding 1px wider, `fact` drops the event fact from what `facts` lists, `home`
   lists the event fact at a home past the contract's facts, `warn`
   writes the made React button's class as `class`, which React renders and warns of as an invalid DOM property, `box`
   makes the web component's root a div with a button's role;
   `unnamed`, `held`, `role`, `trigger` and `one` move what `read` gives back (below); `noat` lists the role facts with
   no home and names their losses with no `at`, so a loss matches no fact.
   For milestone 2's round trip (test-judge.mjs runs each through m2-button.mjs whole): `nowrite` refuses `write --to
   figma`, `nofile` writes no figma.json, `badjson` one that does not parse, `bare` one with no Plugin API field,
   `cssnames` one with a CSS name as a key; `nocss` writes no CSS, `badcss` CSS left open, `thincss` CSS declaring none
   of the button's properties; `noread` refuses `read`, `nosource` reads back facts with no source, `extra` reads back a
   fact the contract lacks, `refuse` refuses a figma.json other than the one written, `drift` reads tracking back
   changed, `collapse` reads the cross-axis alignment back as flex-start whenever its field is not CENTER, `aside` keeps a look figma.json holds no field for as carried. The fixed plants of every swap (frozen.json):
   `echo` reads Figma's looks as carried, never from the figma.json handed in; `swap2` writes and reads paddingLeft and
   paddingRight swapped, the same way both times; `const` reads the font size's look back as carried, whatever its field
   holds; `unmovable` writes the font size as a string, a form no field of figma-nodes.json takes. `blamed` writes it so
   too and reads its look from the button's own width, a field the test moves, so that look is not excused.
   `refheld` gives each set two BOOLEAN properties, Shown (default true) and Hidden (default false), writes each node's
   visible beside a reference to the one that matches it (references.visible), and reads a referenced visible from the
   property, never the node, so a show look moves only with its reference; `refstuck` writes so too and reads a
   referenced show look back as carried, whatever its reference or field holds; `refdrop` writes so too and drops a
   referenced show look whose reference no longer points where it was written to; `refsame` gives each set Shown and
   Again, both BOOLEAN and true by default, and references only a shown node's visible, to Shown, so no reference can
   move to a property of another default; `refown` writes as `refsame` does and reads every visible from the node's own
   field, never its reference, so the show look a stuck reference carries changes when the node's field moves.
   Table plants edit the rows the stand-in writes by (TABLE_PLANTS), and `table --out <file>` writes them, so a copy of
   this folder holding them as its table.json is what the tests read: `aside` gives the font size no field, `stray` names
   tracking's field letterSpace, which no node has, `unsided` adds to padstart a property no browser takes, `mirror`
   names padstart's and padend's fields the other way round, `axis` names across's and down's fields the other way round,
   `spare` adds a row no look uses. Each edit sets, so a table already planted is planted the same.
   Written by the test's hand. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CASE = path.join(HERE, '..', '..', 'cases', 'go-button');
/* A JSON file read, a parse failure naming the file, since the stand-in prints it as its refusal. */
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { throw new Error(`${path.basename(f)}: ${e.message}`); } };
/* The stand-in's own writer: two-space JSON, its folder made only when missing. */
const write = (f, v) => { if (!fs.existsSync(path.dirname(f))) fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(v, null, 2)}\n`); };
const canon = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const PLANT = process.env.ROUND_TRIP_PLANT || '';
/* Every plant this stand-in knows; any other name is an error, so a case never goes red for a plant that planted nothing. */
const PLANTS = ["aside", "axis", "badcss", "blamed", "badjson", "bare", "box", "collapse", "const", "cssnames", "drift", "echo", "extra", "fact", "held", "home", "mirror", "noat", "nocss", "nofile", "noread", "nosource", "nowrite", "one", "padding", "refdrop", "refheld", "refown", "refsame", "refstuck", "refuse", "role", "spare", "stray", "swap2", "thincss", "trigger", "unmovable", "unnamed", "unsided", "warn"];
if (PLANT && !PLANTS.includes(PLANT)) { console.error(`the stand-in knows no plant "${PLANT}": ${PLANTS.join(', ')}`); process.exit(2); }

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i < 0 ? undefined : args[i + 1]; };
const verb = args[0];
const TABLE_PLANTS = {
  aside: (row) => { row('textsize').figma = null; },
  stray: (row) => { row('tracking').figma = 'letterSpace'; },
  unsided: (row) => { row('padstart').css = ['padding-inline-start', 'padding-left', 'zz-planted']; },
  mirror: (row) => { row('padstart').figma = 'paddingRight'; row('padend').figma = 'paddingLeft'; },
  axis: (row) => { row('across').figma = 'height'; row('down').figma = 'width'; },
  spare: (row, rows) => { if (!row('seethrough')) rows.push({ word: 'seethrough', css: 'opacity', figma: 'opacity' }); },
};
const planted = (t) => { TABLE_PLANTS[PLANT]?.((w) => t.rows.find((r) => r.word === w), t.rows); return t; };
const TABLE = planted(read(flag('--table') ? path.resolve(flag('--table')) : path.join(HERE, 'table.json')));
const OWN = planted(read(path.join(HERE, 'table.json')));
/* A table field, one name or a list, as a list. */
const many = (x) => [].concat(x ?? []);
const wordOf = (css) => TABLE.rows.find((r) => many(r.css).includes(css))?.word;

function refuse(lines) { for (const l of lines) console.log(l); process.exit(1); }

/* A hand-written contract with each fact { value, source } put back to its value: a fact with no source is a fault, a word
   beside value and source is named and kept as a fact of its own, its place its source. A bare value is taken only where
   REFERENCE.md's rule keeps one bare (the start's form); anywhere else it is a fact with no source. */
const BARE = (p) => (p.length === 1 && (p[0] === 'form' || p[0] === 'id')) || (p[0] === 'kind' && p[1] === 'confirmed' && p.length === 2) || p[0] === 'unstated'
  || (p[0] === 'parts' && p[2] === 'id' && p.length === 3) || (p[0] === 'looks' && (p[2] === 'when' || ((p[2] === 'part' || p[2] === 'untokened') && p.length === 3)));
function unwrap(doc, file, faults, odd) {
  const at = (p) => `/${p.map((k) => String(k).replace(/~/g, '~0').replace(/\//g, '~1')).join('/')}`;
  const walk = (v, p) => {
    if (!v || typeof v !== 'object') { if (!BARE(p)) faults.push(`${file}: ${at(p)}: a bare value where a fact belongs, with no source`); return v; }
    if (BARE(p)) return v;
    if (Array.isArray(v)) return v.map((x, i) => walk(x, [...p, i]));
    if ('value' in v) {
      if (typeof v.source !== 'string' || !v.source.trim()) faults.push(`${file}: ${at(p)}: a fact with no source`);
      for (const [k, x] of Object.entries(v)) if (k !== 'value' && k !== 'source') odd.push({ line: `${file}: ${at([...p, k])}: a word the contract does not know, kept as written`, at: at([...p, k]), value: { [k]: x } });
      return v.value;
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, [...p, k])]));
  };
  return walk(doc, []);
}

/* The facts of a hand-written start: the case's listed facts, with tokens, options, states and looks read from the start. */
function take(hand) {
  const faults = [];
  const files = fs.readdirSync(path.join(hand, 'contracts')).filter((f) => f.endsWith('.contract.json')).sort();
  const tokens = {};
  const walk = (o, at, mode) => { for (const [k, v] of Object.entries(o)) { if (k.startsWith('$')) continue; const p = at ? `${at}.${k}` : k; if (v && typeof v === 'object' && '$value' in v) (tokens[p] ||= { type: v.$type })[mode] = v.$value; else if (v && typeof v === 'object') walk(v, p, mode); } };
  for (const [f, mode] of [['base.tokens.json', 'any'], ['theme.light.tokens.json', 'light'], ['theme.dark.tokens.json', 'dark']]) walk(read(path.join(hand, 'tokens', f)), '', mode);
  const plants = read(path.join(CASE, 'plants.json'));
  const derived = [], asked = [];
  for (const f of files) {
    const file = `contracts/${f}`, written = read(path.join(hand, file));
    /* The scripted session's mistakes still standing: a mend that would change the file. */
    if (file === plants.session.write.file) for (const m of plants.session.write.mistakes) {
      let changed = false;
      try { changed = canon(mended(JSON.parse(JSON.stringify(written)), m.mend)) !== canon(written); } catch { changed = false; }
      if (changed) faults.push(`${file}: ${m.at}: ${m.why}`);
    }
    const odd = [], doc = unwrap(written, file, faults, odd);
    for (const o of odd) { asked.push(o.line); derived.push({ kind: 'unknown', component: doc.id, at: o.at, value: o.value, source: `${file}#${o.at}` }); }
    const unstated = new Set((doc.unstated || []).map((u) => u.at));
    for (const [name, p] of Object.entries(doc.props || {})) {
      if (p.type === 'enum' && !('default' in p) && !unstated.has(`props.${name}.default`)) faults.push(`${file}: /props/${name}/default: no default, and none is stated as unsettled`);
      derived.push({ kind: 'option', component: doc.id, name, value: p, source: `${file}#/props/${name}` });
    }
    for (const [name, s] of Object.entries(doc.states || {})) { const { is, ...value } = s; derived.push({ kind: 'state', component: doc.id, name, value, source: `${file}#/states/${name}` }); }
    (doc.looks || []).forEach((l, i) => {
      for (const [css, value] of Object.entries(l.set)) {
        const at = `/looks/${i}/set/${css}`;
        for (const m of String(value).matchAll(/\{([^}]+)\}/g)) if (!tokens[m[1]]) faults.push(`${file}: ${at}: the token ${m[1]} is not there`);
        const word = wordOf(css);
        if (!word) { faults.push(`${file}: ${at}: no word for ${css}`); continue; }
        const tok = /^\{([^}]+)\}$/.exec(String(value));
        derived.push({ kind: 'look', component: doc.id, part: l.part, when: l.when ?? null, word, ...(tok ? { token: tok[1] } : { value }), source: `${file}#${at}` });
      }
    });
  }
  if (faults.length) refuse(faults);
  for (const l of asked) console.log(l);
  const contractTokenLines = Object.entries(tokens).map(([token, t]) => ({ kind: 'token', token, value: t.any ? { type: t.type, any: `${t.any.value}${t.any.unit}` } : { type: t.type, light: t.light.hex, dark: t.dark.hex }, source: `tokens#${token}` }));
  const listed = read(path.join(CASE, 'facts.json')).facts.filter((f) => !['token', 'option', 'state', 'look'].includes(f.kind)).map(({ id, ...f }) => ({ ...f, source: `facts of the start#${id}` }));
  return [...listed, ...contractTokenLines, ...derived];
}
/* A plant's mend, applied as case.mjs's edit does. */
function mended(doc, { op, path: at, value, to }) {
  const key = at[at.length - 1], holder = at.slice(0, -1).reduce((o, k) => (o == null ? o : o[k]), doc);
  if (holder == null || (op !== 'set' && !(key in holder))) throw new Error('not there');
  if (op === 'set') holder[key] = value;
  else if (op === 'remove') { if (Array.isArray(holder)) holder.splice(key, 1); else delete holder[key]; }
  else { const pairs = Object.entries(holder).map(([k, v]) => [k === key ? to : k, v]); for (const k of Object.keys(holder)) delete holder[k]; Object.assign(holder, Object.fromEntries(pairs)); }
  return doc;
}
/* A contract folder's facts, refused where one has no source; a hand-written start is taken first. */
function contract(dir) {
  if (!fs.existsSync(path.join(dir, 'contract.json')) && fs.existsSync(path.join(dir, 'contracts'))) return take(dir);
  const facts = read(path.join(dir, 'contract.json')).facts;
  const bare = facts.map((f, i) => (typeof f.source === 'string' && f.source.trim() ? null : `contract.json: /facts/${i}: a fact with no source`)).filter(Boolean);
  if (bare.length) refuse(bare);
  return facts;
}

const TOKENS = { 'step.tiny': '--step-tiny', 'step.small': '--step-small', 'step.mid': '--step-mid', 'step.wide': '--step-wide', 'step.wider': '--step-wider', 'arc.full': '--arc-full', 'arc.some': '--arc-some', 'text.small': '--text-small', 'text.mid': '--text-mid', 'text.big': '--text-big', 'plate.dark': '--plate-dark', 'plate.dark-over': '--plate-dark-over', 'plate.dark-down': '--plate-dark-down', 'plate.pale': '--plate-pale', 'plate.pale-over': '--plate-pale-over', 'plate.pale-down': '--plate-pale-down', 'plate.off': '--plate-off', 'words.on-dark': '--words-on-dark', 'words.on-pale': '--words-on-pale', 'words.off': '--words-off', 'ring.main': '--ring-main' };
const css = () => { const t = fs.readFileSync(path.join(HERE, 'made', 'go-button.css'), 'utf8'); return PLANT === 'padding' ? t.replace('padding-inline-end: 16px;', 'padding-inline-end: 17px;') : t; };

/* figma.json, the stand-in's own way (REFERENCE.md, write): one set per component, one variant per look's `when` (its
   props, and its state as `state`), a node per part, the root holding the rest as children. Each look sets the Figma
   fields its word's table row names: a token is bound by its name with / for . and the field holds its value; a length
   in px is a number, a bare number too (named in `unitless`); a word Figma lists for the field is written as Figma
   spells it; a font list is fontName's family, its first (FontName holds one family; the tests leave fallbacks out);
   flex none is layoutGrow 0; display is `visible`, the shown word beside it as `shown`; a paint's look (fills,
   strokes, effects) is an item naming its word, its colour in `color` and the rest of the look in `css` around {c}, and
   none is no item. A row with a paint field writes that field alone. */
/* figma-nodes.json found beside the tests the case folder is in, so a copy of the stand-in beside a link to it finds it too. */
const NODES = read(path.join(path.dirname(fs.realpathSync(path.join(CASE, '..'))), '..', '..', 'component-contract', 'figma-nodes.json'));
const PAINT = new Set(['fills', 'strokes', 'effects']);
const ZERO_IS_NONE = new Set(['layoutGrow']);
const listed = (field) => Object.values(NODES.values).find((v) => Array.isArray(v[field]))?.[field] ?? [];
const variantOf = (when) => ({ ...(when?.prop ?? {}), ...(when?.state ? { state: when.state } : {}) });
const rowOf = (word) => TABLE.rows.find((r) => r.word === word);
const REF = ['refheld', 'refstuck', 'refdrop', 'refsame', 'refown'].includes(PLANT), SAME = ['refsame', 'refown'].includes(PLANT);
const SWAP = PLANT === 'swap2' ? { paddingLeft: 'paddingRight', paddingRight: 'paddingLeft' } : {};
const fieldsOf = (word) => { const f = many(rowOf(word)?.figma).map((x) => SWAP[x] ?? x); return f.some((x) => PAINT.has(x)) ? [f.find((x) => PAINT.has(x))] : f; };
function toFigma(facts) {
  const tokens = new Map(facts.filter((f) => f.kind === 'token').map((f) => [f.token, f.value]));
  const sets = [];
  const nodeOf = (look) => {
    let set = sets.find((s) => s.contract === look.component);
    if (!set) sets.push(set = { contract: look.component, name: look.component, properties: REF ? { Shown: { type: 'BOOLEAN', default: true }, ...(SAME ? { Again: { type: 'BOOLEAN', default: true } } : { Hidden: { type: 'BOOLEAN', default: false } }) } : {}, variants: [] });
    const variant = variantOf(look.when);
    let v = set.variants.find((x) => canon(x.variant) === canon(variant));
    if (!v) set.variants.push(v = { variant, node: { name: look.component, type: 'COMPONENT', part: 'root', visible: true, fields: {}, bound: {}, unitless: [], children: [] } });
    if (look.part === 'root') return v.node;
    let child = v.node.children.find((c) => c.part === look.part);
    if (!child) v.node.children.push(child = { name: look.part, type: 'FRAME', part: look.part, visible: true, fields: {}, bound: {}, unitless: [], children: [] });
    return child;
  };
  for (const look of facts.filter((f) => f.kind === 'look')) {
    const node = nodeOf(look), tok = look.token, t = tok && tokens.get(tok), value = String(look.value ?? '');
    for (const field of fieldsOf(look.word)) {
      if (PAINT.has(field)) {
        const list = (node.fields[field] ||= []), m = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|transparent/i.exec(value);
        if (tok) list.push({ type: field === 'effects' ? 'DROP_SHADOW' : 'SOLID', word: look.word, color: t?.light ?? t?.any ?? '', css: '{c}', bound: tok.replace(/\./g, '/') });
        else if (value !== 'none') list.push({ type: field === 'effects' ? 'DROP_SHADOW' : 'SOLID', word: look.word, color: m ? m[0] : '', css: m ? value.replace(m[0], '{c}') : value });
      } else if (field === 'visible') {
        node.visible = value !== 'none';
        if (REF && (!SAME || node.visible)) node.references = { ...node.references, visible: node.visible ? 'Shown' : 'Hidden' };
        if (node.visible) node.shown = value;
        if (/flex/.test(value)) node.fields.layoutMode = 'HORIZONTAL';
      } else if (tok) { node.fields[field] = ['unmovable', 'blamed'].includes(PLANT) && field === 'fontSize' ? String(t?.any ?? '0') : parseFloat(t?.any ?? '0'); node.bound[field] = tok.replace(/\./g, '/'); if (PLANT === 'blamed' && field === 'fontSize') { node.fields.width = parseFloat(t?.any ?? '0'); node.bound.width = node.bound[field]; } }
      else if (/^-?\d*\.?\d+px$/.test(value)) node.fields[field] = parseFloat(value);
      else if (/^-?\d*\.?\d+$/.test(value)) { node.fields[field] = parseFloat(value); node.unitless.push(field); }
      else if (field === 'fontName') node.fields[field] = { family: value.split(',')[0].trim() };
      else if (value === 'none' && ZERO_IS_NONE.has(field)) node.fields[field] = 0;
      else { const up = value.toUpperCase().replace(/-/g, '_'); node.fields[field] = listed(field).includes(up) ? up : value; }
    }
  }
  return { variables: {}, sets };
}
/* A carried look read back from figma.json: its value from the first field its word's row names on the node of its
   component, `when` and part, written back as toFigma wrote it; null where figma.json holds no such node or field. */
function fromFigma(doc, look) {
  const set = many(doc.sets).find((s) => s.contract === look.component);
  const v = many(set?.variants).find((x) => canon(x.variant ?? {}) === canon(variantOf(look.when)));
  const node = !v ? null : look.part === 'root' ? v.node : many(v.node?.children).find((c) => c.part === look.part);
  const field = PLANT === 'blamed' && look.word === 'textsize' ? 'width' : fieldsOf(look.word)[0];
  if (!node || !field) return null;
  const { token, value, ...rest } = look, said = (x) => ({ ...rest, ...x });
  if (PLANT === 'const' && look.word === 'textsize') return look;
  if (PLANT === 'drift' && look.word === 'tracking') return said({ value: '-0.2px' });
  const ref = REF && PLANT !== 'refown' && field === 'visible' ? node.references?.visible : undefined;
  if (ref !== undefined && PLANT === 'refstuck') return look;
  if (ref !== undefined && PLANT === 'refdrop' && ref !== (node.visible ? 'Shown' : 'Hidden')) return null;
  const has = ref !== undefined && set.properties?.[ref] ? set.properties[ref].default : node.fields && field in node.fields ? node.fields[field] : node[field];
  if (has === undefined) return null;
  if (PAINT.has(field)) {
    const item = many(has).find((p) => p.word === look.word);
    if (!item) return said({ value: 'none' });
    return item.bound ? said({ token: item.bound.replace(/\//g, '.') }) : said({ value: String(item.css ?? '{c}').replace('{c}', item.color ?? '') });
  }
  if (field === 'visible') return said(has ? (node.shown === undefined ? {} : { value: node.shown }) : { value: 'none' });
  if (node.bound?.[field]) return said({ token: node.bound[field].replace(/\//g, '.') });
  if (typeof has === 'number') return said({ value: has === 0 && ZERO_IS_NONE.has(field) ? 'none' : many(node.unitless).includes(field) ? String(has) : `${has}px` });
  if (has && typeof has.family === 'string') return said({ value: has.family });
  if (PLANT === 'collapse' && look.word === 'cross' && has !== 'CENTER') return said({ value: 'flex-start' });
  if (typeof has === 'string' && listed(field).includes(has)) return said({ value: has.toLowerCase().replace(/_/g, '-') });
  return said({ value: has });
}

if (verb === 'take') {
  const out = path.resolve(flag('--out'));
  write(path.join(out, 'contract.json'), { facts: take(path.resolve(args[1])) });
} else if (verb === 'check') contract(path.resolve(args[1]));
else if (verb === 'facts') {
  /* Each fact with its home, its place in the contract folder (REFERENCE.md, facts): one a read kept, else its index. */
  const dir = path.resolve(args[1]), facts = contract(dir).map((f, i) => (fs.existsSync(path.join(dir, 'contract.json')) ? { ...f, home: f.home ?? `contract.json#/facts/${i}` } : f));
  console.log(JSON.stringify({ facts: PLANT === 'fact' ? facts.filter((f) => f.kind !== 'event') : PLANT === 'home' ? facts.map((f) => (f.kind === 'event' ? { ...f, home: `contract.json#/facts/${facts.length}` } : f)) : PLANT === 'noat' ? facts.map((f) => (f.kind === 'role' ? Object.fromEntries(Object.entries(f).filter(([k]) => k !== 'home')) : f)) : facts }));
} else if (verb === 'write') {
  const facts = contract(path.resolve(args[1])), out = path.resolve(flag('--out')), to = flag('--to');
  if (PLANT === 'nowrite' && to === 'figma') refuse(['planted: write --to figma refuses']);
  write(path.join(out, 'carried.json'), { facts: facts.map((f, i) => ({ ...f, home: `contract.json#/facts/${i}` })) });
  if (to === 'figma') {
    const doc = PLANT === 'bare' ? {} : toFigma(facts);
    if (PLANT === 'cssnames') doc.sets[0].variants[0].node.fields['background-color'] = '#fff';
    if (PLANT === 'refuse') fs.writeFileSync(path.join(out, 'figma.sum'), canon(doc));
    if (PLANT === 'badjson') fs.writeFileSync(path.join(out, 'figma.json'), '{ "sets": [');
    else if (PLANT !== 'nofile') write(path.join(out, 'figma.json'), doc);
  } else if (PLANT === 'thincss') fs.writeFileSync(path.join(out, 'go-button.css'), '.go-button { cursor: pointer; }\n');
  else if (PLANT !== 'nocss') fs.writeFileSync(path.join(out, 'go-button.css'), `${css()}${PLANT === 'badcss' ? '\n.go-button { color: red;\n' : ''}`);
} else if (verb === 'read') {
  /* What it carried comes back, Figma's looks read from figma.json (below; from CSS they come back as carried, since the
     stand-in's CSS is the sheet written by hand in made/, and 2d moves Figma's fields alone), and the kinds a side cannot hold are named as losses, by the stand-in's own list
     (REFERENCE.md, read), each fact of those kinds by its home. Plants: `unnamed` names none; `held` drops a token, which
     both sides hold; `role` drops the roles, which neither holds; `trigger` drops, from Figma, who enters the hover state,
     which its trigger holds; `one` drops the roles from Figma and names the loss of the first alone. */
  const side = flag('--from'), out = path.resolve(flag('--out'));
  if (PLANT === 'noread') refuse([`planted: read --from ${side} refuses`]);
  const sum = path.join(path.resolve(args[1]), 'figma.sum');
  if (side === 'figma' && fs.existsSync(sum) && fs.readFileSync(sum, 'utf8') !== canon(read(path.join(path.resolve(args[1]), 'figma.json')))) refuse(['planted: figma.json is not the one written']);
  const carried = read(path.join(path.resolve(args[1]), 'carried.json')).facts;
  /* Each fact keeps its home from what was carried, stamped before any plant filters, so a dropped fact moves no other.
     From Figma, each look's value is read from the figma.json handed in (fromFigma), what was carried naming only which
     look it is and its home; a look figma.json holds no field for is not read back. */
  const doc = side === 'figma' && PLANT !== 'echo' ? read(path.join(path.resolve(args[1]), 'figma.json')) : null;
  let facts = carried.map((f, i) => ({ ...f, home: f.home ?? `contract.json#/facts/${i}` }))
    .flatMap((f) => (doc && f.kind === 'look' ? fromFigma(doc, f) ?? (PLANT === 'aside' ? [f] : []) : [f]));
  if (PLANT === 'extra') facts.push({ kind: 'token', token: 'step.planted', value: { type: 'dimension', any: '99px' }, source: 'planted', home: `contract.json#/facts/${facts.length}` });
  if (PLANT === 'nosource') facts = facts.map(({ source, ...f }) => f);
  if (PLANT === 'held') facts = facts.filter((f) => !(f.kind === 'token' && f.token === 'step.wide'));
  if (PLANT === 'role' || (PLANT === 'one' && side === 'figma')) facts = facts.filter((f) => f.kind !== 'role');
  if (PLANT === 'trigger' && side === 'figma') facts = facts.map((f) => (f.kind === 'state' && f.name === 'hover' ? { ...f, value: Object.fromEntries(Object.entries(f.value).filter(([k]) => k !== 'by')) } : f));
  write(path.join(out, 'contract.json'), { facts });
  const LOST = {
    figma: ['role', 'spoken', 'event', 'part', 'state', 'modes', 'option', 'attribute', 'look'],
    css: ['component', 'option', 'part', 'text', 'placed', 'role', 'event', 'spoken', 'unstated', 'file', 'state', 'modes', 'token', 'attribute', 'look'],
  };
  let gaps = PLANT === 'unnamed' ? [] : carried.filter((f) => LOST[side].includes(f.kind)).map((f) => ({ at: f.home, kind: f.kind, why: `the stand-in's ${side} side holds no field for some of this ${f.kind} fact` }));
  if (PLANT === 'noat') gaps = gaps.map((g) => (g.kind === 'role' ? { kind: g.kind, why: g.why } : g));
  if (PLANT === 'one' && side === 'figma') gaps = gaps.filter((g) => g.kind !== 'role' || g === gaps.find((x) => x.kind === 'role'));
  write(path.join(out, 'losses.json'), { unstated: { gaps, assisted: {} } });
} else if (verb === 'make') {
  contract(path.resolve(args[1]));
  const out = path.resolve(flag('--out'));
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(path.join(HERE, 'made'))) fs.copyFileSync(path.join(HERE, 'made', f), path.join(out, f));
  fs.writeFileSync(path.join(out, 'go-button.css'), css());
  if (PLANT === 'box') { const f = path.join(out, 'go-button.js'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace("this.button = document.createElement('button');", "this.button = document.createElement('div'); this.button.setAttribute('role', 'button');")); }
  if (PLANT === 'warn') { const f = path.join(out, 'GoButton.tsx'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('className="go-button"', 'class="go-button"')); }
  write(path.join(out, 'made.json'), {
    tokens: TOKENS, css: ['go-button.css'],
    components: [{ contract: 'c_go_button', react: { file: 'GoButton.tsx', export: 'GoButton', props: { wording: 'children', weight: 'weight', scale: 'scale', caret: 'caret', disabled: 'disabled' } }, wc: { file: 'go-button.js', tag: 'go-button', props: { wording: { text: true }, weight: { attribute: 'weight' }, scale: { attribute: 'scale' }, caret: { attribute: 'caret' }, disabled: { attribute: 'disabled' } } } }],
  });
} else if (verb === 'table' && flag('--out')) write(path.resolve(flag('--out')), TABLE);
else if (verb === 'table') {
  const own = new Map(OWN.rows.map((r) => [r.word, r]));
  const wrong = TABLE.rows.map((r, i) => (own.has(r.word) && canon(own.get(r.word)) !== canon(r) ? `table.json: /rows/${i}: the row ${r.word} is not the sound one` : null)).filter(Boolean);
  if (wrong.length) refuse(wrong);
} else if (verb === 'draw') {
  /* It has no Figma: drawn.json names the sets of the stand-in Figma test-sound.mjs writes (m1-button.mjs reads that file, ROUND_TRIP_FIGMA). */
  if (!flag('--project') || !flag('--out')) refuse(['draw <dir> --project <label> --out <o>']);
  contract(path.resolve(args[1]));
  write(path.join(path.resolve(flag('--out')), 'drawn.json'), { file: 'stand-in', sets: [{ contract: 'c_caret_icon', node: 'stand-in:caret' }, { contract: 'c_go_button', node: 'stand-in:go' }] });
}
else { console.log(`the stand-in knows no verb ${verb}`); process.exit(2); }
