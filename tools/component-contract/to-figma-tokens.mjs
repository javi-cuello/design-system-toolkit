/* A token file (the snapshot's tokens.json) drawn into Figma as variables: each collection with its modes, each
   variable with its type, a value per mode (an alias kept as an alias), scopes, code syntax, description and whether it
   is hidden from publishing. What the file does not state, and what Figma refuses, is said in `unstated.gaps`, each
   { at, kind, why }, and what was read by a name alone in `unstated.assisted`, a list per kind: derive.cjs's own shape.

     node tools/component-contract/to-figma-tokens.mjs <tokens.json>   # prints the plugin code, which returns { made, unstated }
     node tools/component-contract/to-figma-tokens.mjs <tokens.json> --compare --project <label> --into <scratch fileKey>   # what a run would add, and what the file holds otherwise; writes nothing
     node tools/component-contract/to-figma-tokens.mjs <tokens.json> --run --project <label> --into <scratch fileKey>       # says the same, then writes

   Types and fields: @figma/plugin-typings, VariablesAPI, Variable and VariableCollection. Tested by
   test-to-figma-tokens.mjs, and what each kind of variable is drawn as by test-to-figma.mjs. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { DEADLINES, IMPORT_WAIT, endRun as stop, figmaSender, reasonOf } from './to-figma.mjs';
import { aliasHome, figmaRgba, isComposed, partHome } from '../tokens/from-snapshot.mjs';
const req = createRequire(import.meta.url), { keyOf2 } = req('./derive.cjs'), { namesOf } = req('../snapshot/owns.cjs');

// what is not stated, in the list `gaps`
const gapAt = (gaps, at, kind, why) => gaps.push({ at, kind, why });

/* The token file as data the plugin code writes: { collections: [{ name, modes, variables }], remote, gaps, assisted,
   named: each collection of its own → the variables it names, the ones it draws none of included }. */
export function tokensPlan(tokenFile) {
  const cols = tokenFile.collections || {}, gaps = [], assisted = {};
  const valuesAt = (c, n) => (c.modes || []).map((m) => ((c.values || {})[m] || {})[n]).filter((v) => v !== undefined);
  const homes = new Map();
  for (const [col, c] of Object.entries(cols)) for (const n of namesOf(c)) homes.set(n, [...(homes.get(n) || []), col]);
  const collections = [], remote = {};
  const far = ([h, n]) => { const c = cols[h], key = c.remote && (c.keys || {})[n]; if (key) remote[keyOf2(h, n)] = key; };
  /* A colour at an opacity, each part its value or { variable, collection } (the snapshot's composedOf): { value, the
     parts that are values; parts, each other's [collection, name] }, or { why } it is not drawn. */
  const composedPlan = (raw) => {
    const value = {}, parts = {};
    for (const k of ['color', 'opacity']) {
      const p = raw[k], id = p && p.type === 'VARIABLE_ALIAS' ? p.id : p && p.variable && !p.collection ? p.variable : null;
      if (id) return { why: `its ${k} the variable ${id}, whose collection the file does not state` };
      if (p && p.variable) {
        const { home, why } = partHome(tokenFile, p);
        if (why) return { why: `its ${k} the variable ${p.collection}/${p.variable}: ${why}` };
        parts[k] = [home, p.variable];
      } else {
        value[k] = k === 'color' ? figmaRgba(p) : p;
        if (value[k] === null) return { why: `its ${k} ${JSON.stringify(p)} read as none` };
      }
    }
    return Object.keys(parts).length ? { value, parts } : { why: 'neither a variable, and Figma holds the two only where one is (VariableComposedColor, @figma/plugin-typings 1.142.0)' };
  };
  for (const [col, c] of Object.entries(cols)) {
    if (c.remote) continue;
    if (c.extends) { gapAt(gaps, col, 'collection', 'it extends another, and which of its values are its own is not stated: not drawn'); continue; }
    if (!(c.modes || []).length) { gapAt(gaps, col, 'collection', 'no mode stated: not drawn'); continue; }
    // (the first mode Figma makes is the collection's default, VariableCollection.defaultModeId, and no call moves it)
    const first = c.modes.includes(c.defaultMode) ? c.defaultMode : c.modes[0];
    if (first !== c.defaultMode) gapAt(gaps, col, 'default-mode', `not stated: ${first}, its first`);
    else if (first !== c.modes[0]) gapAt(gaps, col, 'mode-order', `its default ${first} comes first: Figma makes a collection with it`);
    for (const m of Object.keys(c.values || {})) if (!c.modes.includes(m)) gapAt(gaps, `${col} in ${m}`, 'mode', 'values in a mode the collection does not list: not drawn');
    const variables = [];
    for (const n of namesOf(c)) {
      const at = `${col}/${n}`, type = (c.types || {})[n], values = {};
      if (!type) { gapAt(gaps, at, 'type', 'not stated, and a value does not say it: not drawn; retake the snapshot'); continue; }
      for (const m of c.modes) {
        const raw = ((c.values || {})[m] || {})[n], alias = ((c.alias || {})[m] || {})[n];
        if (raw === undefined) { gapAt(gaps, `${at} in ${m}`, 'value', "not stated: left at Figma's own"); continue; }
        const mix = isComposed(raw) ? composedPlan(raw) : null;
        if (mix && mix.why) { gapAt(gaps, `${at} in ${m}`, 'value', `a colour and an opacity, ${mix.why}: left at Figma's own`); continue; }
        const value = mix ? mix.value : type === 'COLOR' ? figmaRgba(raw) : raw;
        if (value === null) { gapAt(gaps, `${at} in ${m}`, 'value', `${JSON.stringify(raw)} is read as no colour: left at Figma's own`); continue; }
        values[m] = { value, ...(mix && { parts: mix.parts }) };
        for (const to of Object.values((mix && mix.parts) || {})) far(to);
        if (alias === undefined) continue;
        const led = aliasHome(tokenFile, col, m, n);
        if (led && led.why) { gapAt(gaps, `${at} in ${m}`, 'alias', `of ${alias}, ${led.why}: drawn as its value`); continue; }
        // (an older snapshot stores an alias by name alone: the one other variable of that name that holds the value Figma resolved)
        const to = led ? [led.home] : (homes.get(alias) || []).filter((h) => !(h === col && alias === n) && valuesAt(cols[h], alias).some((v) => JSON.stringify(v) === JSON.stringify(raw)));
        if (to.length !== 1) { gapAt(gaps, `${at} in ${m}`, 'alias', `of ${alias}, which ${to.length ? `${to.join(' and ')} hold` : 'no collection here holds at its value'}: drawn as its value`); continue; }
        if (!led && !(assisted['alias-by-name'] ||= []).includes(at)) assisted['alias-by-name'].push(at);
        values[m].alias = [to[0], alias];
        far(values[m].alias);
      }
      const syntax = (c.codeSyntax || {})[n], scopes = (c.scopes || {})[n], description = (c.descriptions || {})[n];
      variables.push({ name: n, type, values, ...(scopes && { scopes }), ...(syntax && { codeSyntax: syntax }), ...(description && { description }), ...((c.hidden || []).includes(n) && { hidden: true }) });
    }
    collections.push({ name: col, modes: [first, ...c.modes.filter((m) => m !== first)], variables });
  }
  const named = Object.fromEntries(Object.entries(cols).filter(([, c]) => !c.remote).map(([col, c]) => [col, namesOf(c)]));
  return { collections, remote, gaps, assisted, named };
}

/* Runs in Figma's plugin, so it reaches nothing outside itself but what `code` sends with it. A collection of a name the file already has is left as
   it is, said, and its variables serve the aliases that name them: a second run changes nothing. */
async function writeTokens(T) {
  const gaps = [...T.gaps], made = [], vars = new Map(), ours = [];
  const tried = (where, kind, f) => { try { return f(); } catch (e) { gapAt(gaps, where, kind, `Figma refuses it: ${reasonOf(e)}`); return undefined; } };
  const held = await figma.variables.getLocalVariableCollectionsAsync(), local = await figma.variables.getLocalVariablesAsync();
  try {
    for (const c of T.collections) {
      const has = held.filter((x) => x.name === c.name);
      if (has.length) {
        gapAt(gaps, c.name, 'collection', 'the file has one of that name: left as it is');
        if (has.length === 1) for (const v of local) if (v.variableCollectionId === has[0].id) vars.set(keyOf2(c.name, v.name), v);
        continue;
      }
      const col = figma.variables.createVariableCollection(c.name), modes = {};
      ours.push(col); made.push(c.name);
      modes[c.modes[0]] = col.modes[0].modeId; col.renameMode(modes[c.modes[0]], c.modes[0]);
      // (a plan limits a collection's modes: https://developers.figma.com/docs/plugins/api/VariableCollection/#addmode)
      for (const m of c.modes.slice(1)) modes[m] = tried(`${c.name} in ${m}`, 'mode', () => col.addMode(m));
      for (const v of c.variables) {
        const x = tried(`${c.name}/${v.name}`, 'variable', () => figma.variables.createVariable(v.name, col, v.type));
        if (x) { vars.set(keyOf2(c.name, v.name), x); v.made = x; v.modes = modes; }
      }
    }
    // (an import may never answer, its library not enabled in the file: figma-fact:import-variable-hangs-without-library)
    const LATE = {};
    for (const [k, key] of Object.entries(T.remote)) {
      try { const x = await __bounded(figma.variables.importVariableByKeyAsync(key), T.wait, LATE); if (x === LATE) throw new Error(`no answer in ${T.wait / 1000} s`); vars.set(k, x); } catch (e) { gapAt(gaps, JSON.parse(k).join('/'), 'import', `its library's variable would not import: ${reasonOf(e)}`); }
    }
    // (every variable is made before any value is set: an alias may name one of a later collection)
    for (const c of T.collections) for (const v of c.variables) {
      const x = v.made, name = `${c.name}/${v.name}`;
      if (!x) continue;
      for (const [m, { value, alias, parts }] of Object.entries(v.values)) {
        if (!v.modes[m]) continue;
        const to = alias && vars.get(JSON.stringify(alias));
        if (alias && !to) gapAt(gaps, `${name} in ${m}`, 'alias', `of ${alias.join('/')}, which is not reached: drawn as its value`);
        const lost = to ? [] : Object.values(parts || {}).filter((p) => !vars.has(JSON.stringify(p)));
        if (lost.length) { gapAt(gaps, `${name} in ${m}`, 'value', `made of ${lost.map((p) => p.join('/')).join(' and ')}, not reached: left at Figma's own`); continue; }
        tried(`${name} in ${m}`, 'value', () => {
          const links = Object.entries(to ? {} : parts || {}).map(([k, p]) => [k, figma.variables.createVariableAlias(vars.get(JSON.stringify(p)))]);
          x.setValueForMode(v.modes[m], to ? figma.variables.createVariableAlias(to) : links.length ? { ...value, ...Object.fromEntries(links) } : value);
        });
      }
      if (v.scopes) tried(name, 'scopes', () => { x.scopes = v.scopes; });
      for (const [p, s] of Object.entries(v.codeSyntax || {})) tried(name, `code-syntax ${p}`, () => x.setVariableCodeSyntax(p, s));
      if (v.description) tried(name, 'description', () => { x.description = v.description; });
      if (v.hidden) tried(name, 'hidden', () => { x.hiddenFromPublishing = true; });
    }
  } catch (e) {
    // (a collection goes with its variables, VariableCollection.remove; one Figma keeps is named, the rest still removed)
    const kept = [];
    for (const c of ours) { const name = c.name; try { c.remove(); } catch (x) { kept.push(`${name} (${reasonOf(x)})`); } }
    throw new Error(`${reasonOf(e)}; ${kept.length ? `left half made, to delete by hand: ${kept.join(', ')}` : 'nothing it made is left'}`);
  }
  return { made, unstated: { gaps, assisted: T.assisted } };
}

/* Runs in Figma's plugin too, and only reads: what writeTokens would do to the file as it stands. `added`: each variable
   of a collection the file lacks; `differs`: each fact the file holds otherwise, { at, field, has, states }, which a run
   leaves as it is; `fileOnly`: each thing the file holds and the token file states nothing of, { at, field, has }, never
   counted the same; `same`: the variables that agree. Compared at the precision each side keeps: a number as the 32-bit
   float Figma stores (figma-fact:timing-variables-are-32-bit-floats), a colour in the token file's 8 bits a channel. */
async function variableChanges(T) {
  const held = await figma.variables.getLocalVariableCollectionsAsync(), local = await figma.variables.getLocalVariablesAsync();
  const added = [], differs = [], fileOnly = [], same = [];
  const hex = (c) => `#${[c.r, c.g, c.b, c.a === undefined ? 1 : c.a].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
  const plain = (x) => (typeof x === 'number' ? Math.fround(x) : !x || typeof x !== 'object' ? x : 'r' in x ? hex(x) : Object.fromEntries(Object.keys(x).sort().map((k) => [k, plain(x[k])])));
  const text = (x) => (x === undefined ? 'none' : x && typeof x === 'object' && 'r' in x ? hex(x) : JSON.stringify(x));
  const reach = async (id) => local.find((v) => v.id === id) || __bounded(figma.variables.getVariableByIdAsync(id), T.wait, null);
  // a value, or one part of a colour at an opacity, against the variable (`to`) or the value stated: { same, said }
  const heldAs = async (is, to, value) => {
    if (!isAlias(is)) return { same: !to && JSON.stringify(plain(is)) === JSON.stringify(plain(value)), said: text(is) };
    const v = await reach(is.id), home = v && held.find((h) => h.id === v.variableCollectionId), key = to && T.remote[JSON.stringify(to)];
    return { same: !!(to && v && (key ? v.key === key : home && home.name === to[0] && v.name === to[1])), said: `-> ${v ? `${home ? `${home.name}/` : ''}${v.name}` : is.id}` };
  };
  for (const c of T.collections) {
    const has = held.filter((x) => x.name === c.name);
    if (!has.length) { for (const v of c.variables) added.push(`${c.name}/${v.name}`); if (!c.variables.length) added.push(c.name); continue; }
    if (has.length > 1) { differs.push({ at: c.name, field: 'collection', has: `${has.length} of that name`, states: 'one' }); continue; }
    const modes = Object.fromEntries(has[0].modes.map((m) => [m.name, m.modeId])), before = differs.length + fileOnly.length;
    for (const m of has[0].modes) if (!c.modes.includes(m.name)) fileOnly.push({ at: c.name, field: 'mode', has: m.name });
    for (const m of c.modes) if (!(m in modes)) differs.push({ at: c.name, field: 'mode', has: 'none', states: m });
    for (const v of c.variables) {
      const name = `${c.name}/${v.name}`, x = local.find((y) => y.variableCollectionId === has[0].id && y.name === v.name), from = differs.length + fileOnly.length;
      const say = (field, a, b) => differs.push({ at: name, field, has: a, states: b });
      const only = (field, a) => fileOnly.push({ at: name, field, has: a });
      const held1 = (field, a, b) => { if (JSON.stringify(plain(a)) !== JSON.stringify(plain(b))) say(field, text(a), text(b)); };
      if (!x) { say('variable', 'none', v.type); continue; }
      if (x.resolvedType !== v.type) say('type', x.resolvedType, v.type);
      for (const [m, { value, alias, parts }] of Object.entries(v.values)) {
        if (!(m in modes)) continue;
        const is = x.valuesByMode[modes[m]], mixed = isComposed(is), states = alias ? [[alias]] : parts ? ['color', 'opacity'].map((k) => [parts[k], value[k]]) : [[null, value]];
        const found = await Promise.all((mixed ? [is.color, is.opacity] : [is]).map((p, i) => heldAs(p, ...(states[i] || []))));
        if (found.length !== states.length || found.some((h) => !h.same)) say(m, found.map((h) => h.said).join(' at '), states.map(([to, y]) => (to ? `-> ${to.join('/')}` : text(y))).join(' at '));
      }
      // (a variable is made for every scope, unhidden and with no words: what a file that states none of it would draw)
      if (v.scopes) held1('scopes', [...x.scopes].sort(), [...v.scopes].sort());
      else if (x.scopes.join() !== 'ALL_SCOPES') only('scopes', text([...x.scopes].sort()));
      for (const [p, s] of Object.entries(v.codeSyntax || {})) held1(`code-syntax ${p}`, x.codeSyntax[p], s);
      for (const [p, s] of Object.entries(x.codeSyntax)) if (s && !(p in (v.codeSyntax || {}))) only(`code-syntax ${p}`, text(s));
      if (v.description) held1('description', x.description, v.description);
      else if (x.description) only('description', text(x.description));
      if (v.hidden && !x.hiddenFromPublishing) say('hidden', 'false', 'true');
      if (!v.hidden && x.hiddenFromPublishing) only('hidden', 'true');
      if (differs.length + fileOnly.length === from) same.push(name);
    }
    for (const x of local) if (x.variableCollectionId === has[0].id && !(T.named[c.name] || []).includes(x.name)) fileOnly.push({ at: `${c.name}/${x.name}`, field: 'variable', has: x.resolvedType });
    if (!c.variables.length && differs.length + fileOnly.length === before) same.push(c.name);
  }
  for (const h of held) if (!Object.hasOwn(T.named, h.name)) fileOnly.push({ at: h.name, field: 'collection', has: `${local.filter((x) => x.variableCollectionId === h.id).length} variable(s)` });
  return { added, differs, fileOnly, same };
}

/* variableChanges' answer in words, a line each. */
export const changeSaid = ({ added, differs, fileOnly, same }) => [
  `adds ${added.length}${added.length ? ':' : ''}`, ...added.map((x) => `  + ${x}`),
  'changes 0: a collection the file already has is left as it is',
  `held otherwise, left alone ${differs.length}${differs.length ? ' (the file -> the token file):' : ''}`, ...differs.map((d) => `  ~ ${d.at} [${d.field}] ${d.has} -> ${d.states}`),
  `in the file only, left alone ${fileOnly.length}${fileOnly.length ? ' (the token file states none of it):' : ''}`, ...fileOnly.map((d) => `  = ${d.at} [${d.field}] ${d.has}`),
  `the same, left alone ${same.length}`,
].join('\n');

// a value that is another variable, as Figma writes one
export const isAlias = (x) => !!x && x.type === 'VARIABLE_ALIAS';
// (`wait`: how long an import is waited for, in ms, the drawing's own: to-figma.mjs, IMPORT_WAIT)
// (the plugin code names these five, so they go with it)
const code = (f, tokenFile, wait) => `${DEADLINES}\nconst isAlias = ${isAlias}, isComposed = ${isComposed}, keyOf2 = ${keyOf2}, reasonOf = ${reasonOf}, gapAt = ${gapAt};\n${f.toString()}\nreturn await ${f.name}(${JSON.stringify({ ...tokensPlan(tokenFile), wait })});`;
export const tokensCode = (tokenFile, wait = IMPORT_WAIT) => code(writeTokens, tokenFile, wait);
export const compareCode = (tokenFile, wait = IMPORT_WAIT) => code(variableChanges, tokenFile, wait);

/* The change said, then made where `run`, and what is not stated: the token file's own gaps with the change, and what was
   read by a name alone, a line a kind; what the write adds to the gaps after it. `exec` runs plugin code in the file,
   told what it does there (draw-target.mjs sendRefusal). Answers writeTokens' own, or null. */
export async function drawTokens(exec, tokenFile, { run = false, say = console.log } = {}) {
  const { gaps, assisted } = tokensPlan(tokenFile), unsaid = (list) => { if (list.length) say(list.map((g) => `  ? ${g.at} [${g.kind}] ${g.why}`).join('\n')); };
  say(changeSaid(await exec(compareCode(tokenFile), { does: 'reads', leaves: "the wait's own names on globalThis (to-figma.mjs DEADLINES): __due, __wake, __after, __bounded" })));
  unsaid(gaps);
  for (const [kind, at] of Object.entries(assisted)) say(`  assisted [${kind}] ${at.length}: ${at.slice(0, 5).join(', ')}${at.length > 5 ? ` and ${at.length - 5} more` : ''}`);
  if (!run) return null;
  const done = await exec(tokensCode(tokenFile), { does: 'writes' });
  unsaid(done.unstated.gaps.slice(gaps.length)); // (writeTokens' list starts with the file's own)
  return done;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const asked = () => { try { return parseArgs({ allowPositionals: true, options: { run: { type: 'boolean' }, compare: { type: 'boolean' }, project: { type: 'string' }, into: { type: 'string' } } }); } catch { return { values: {}, positionals: [] }; } }; // (none: the usage is said)
  const { values: { run, compare, project: label, into }, positionals: argv } = asked(), [file] = argv;
  if (argv.length !== 1 || (run && compare) || (run || compare ? !label || !into : label || into)) stop('usage: to-figma-tokens.mjs <tokens.json>   prints the plugin code\n       to-figma-tokens.mjs <tokens.json> --compare|--run --project <label> --into <scratch fileKey>');
  const tokenFile = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!run && !compare) { await new Promise((done) => process.stdout.write(`${tokensCode(tokenFile)}\n`, done)); process.exit(0); }
  // the drawing's own gates and routes (to-figma.mjs --run): the project's scratch file alone, asked before anything starts
  const { drawRefusal, targetFileRefusal } = await import('./draw-target.mjs');
  const where = req('../snapshot/projects.cjs').layout(null, label);
  if (where.error) stop(where.error);
  let no = drawRefusal(label, into); if (no) stop(`refused: ${no}`);
  no = await targetFileRefusal(into, { token: req('../snapshot/version.cjs').tokenFor(where.repo, {}) }); if (no) stop(`refused: ${label}: ${no}`);
  try {
    const { libraryOf } = await import('../parity/project.mjs'), to = await figmaSender({ where, label, into, libKey: () => libraryOf(label).libKey, stop });
    if (to.cloud && !process.env.TOOLKIT_CLEARS_KEPT && (await import('./cloud-draw.mjs')).productionFile(into)) stop(`refused: ${into} is a project's own registered file, and the cloud would keep its parts there with nothing to clear them: use the bridge route`);
    const done = await drawTokens((plugin, does) => to.exec(plugin, into, undefined, does), tokenFile, { run });
    if (done) console.log(`made ${done.made.length} collection(s)${done.made.length ? `: ${done.made.join(', ')}` : ''}`);
    await new Promise((end) => process.stdout.write('', end)); process.exit(0);
  } catch (e) { stop(`failed: ${String((e && e.message) || e)}`, 1); }
}
