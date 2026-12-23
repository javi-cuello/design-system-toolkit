/* A token file (the snapshot's tokens.json) drawn into Figma as variables: each collection with its modes, each
   variable with its type, a value per mode (an alias kept as an alias), scopes, code syntax, description and whether it
   is hidden from publishing. What the file does not state, and what Figma refuses, is said in `missing`.

     node tools/component-contract/to-figma-tokens.mjs <tokens.json>   # prints the plugin code, which returns { made, missing }

   Types and fields: @figma/plugin-typings, VariablesAPI, Variable and VariableCollection. Tested by test-to-figma.mjs. */
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DEADLINES } from './to-figma.mjs';
import { figmaRgba } from '../tokens/from-snapshot.mjs';

// (a variable scoped to any of the first holds a string and to any of the second a colour, whatever its value looks
// like: VariableScope in the typings, https://developers.figma.com/docs/plugins/api/VariableScope/)
const STRING_SCOPES = ['TEXT_CONTENT', 'FONT_FAMILY', 'FONT_STYLE'];
const COLOUR_SCOPES = ['ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'EFFECT_COLOR'];

/* The token file as data the plugin code writes: { collections: [{ name, modes, variables }], remote, missing }. */
export function tokensPlan(tokenFile) {
  const cols = tokenFile.collections || {}, missing = [];
  const namesOf = (c) => [...new Set((c.modes || []).flatMap((m) => Object.keys((c.values || {})[m] || {})))];
  const valuesAt = (c, n) => (c.modes || []).map((m) => ((c.values || {})[m] || {})[n]).filter((v) => v !== undefined);
  const homes = new Map();
  for (const [col, c] of Object.entries(cols)) for (const n of namesOf(c)) homes.set(n, [...(homes.get(n) || []), col]);
  const collections = [], remote = {};
  for (const [col, c] of Object.entries(cols)) {
    if (c.remote) continue;
    if (c.extends) { missing.push(`collection ${col} (it extends another, and which of its values are its own is not stated: not drawn)`); continue; }
    if (!(c.modes || []).length) { missing.push(`collection ${col} (no mode stated: not drawn)`); continue; }
    // (the first mode Figma makes is the collection's default, VariableCollection.defaultModeId, and no call moves it)
    const first = c.modes.includes(c.defaultMode) ? c.defaultMode : c.modes[0];
    if (first !== c.defaultMode) missing.push(`collection ${col}'s default mode (not stated: ${first}, its first)`);
    else if (first !== c.modes[0]) missing.push(`collection ${col}'s order of modes (its default ${first} comes first: Figma makes a collection with it)`);
    const variables = [], byForm = [];
    const typeOf = (n) => {
      if ((c.types || {})[n]) return c.types[n];
      const vs = valuesAt(c, n), scopes = (c.scopes || {})[n] || [], all = (f) => vs.every(f);
      if (all((v) => typeof v === 'number')) return 'FLOAT';
      if (all((v) => typeof v === 'boolean')) return 'BOOLEAN';
      if (!all((v) => typeof v === 'string')) return null;
      if (scopes.some((s) => STRING_SCOPES.includes(s)) || !all((v) => figmaRgba(v))) return 'STRING';
      if (!scopes.some((s) => COLOUR_SCOPES.includes(s))) byForm.push(n);
      return 'COLOR';
    };
    for (const n of namesOf(c)) {
      const at = `${col}/${n}`, type = typeOf(n), values = {};
      if (!type) { missing.push(`${at} (its values are of no one type Figma has: not drawn)`); continue; }
      for (const m of c.modes) {
        const raw = ((c.values || {})[m] || {})[n], alias = ((c.alias || {})[m] || {})[n];
        if (raw === undefined) { missing.push(`${at} in ${m} (no value stated: left at Figma's own)`); continue; }
        values[m] = { value: type === 'COLOR' ? figmaRgba(raw) : raw };
        if (alias === undefined) continue;
        // (an alias is stored by name: the one other variable of that name that holds the value Figma resolved)
        const to = (homes.get(alias) || []).filter((h) => !(h === col && alias === n) && valuesAt(cols[h], alias).some((v) => JSON.stringify(v) === JSON.stringify(raw)));
        if (to.length !== 1) { missing.push(`${at} in ${m} (an alias of ${alias}, which ${to.length ? `${to.join(' and ')} hold` : 'no collection here holds at its value'}: drawn as its value)`); continue; }
        values[m].alias = [to[0], alias];
        const far = cols[to[0]], key = far.remote && (far.keys || {})[alias];
        if (key) remote[JSON.stringify(values[m].alias)] = key;
      }
      const syntax = (c.codeSyntax || {})[n], scopes = (c.scopes || {})[n], description = (c.descriptions || {})[n];
      variables.push({ name: n, type, values, ...(scopes && { scopes }), ...(syntax && { codeSyntax: syntax }), ...(description && { description }), ...((c.hidden || []).includes(n) && { hidden: true }) });
    }
    if (byForm.length) missing.push(`collection ${col}'s type of ${byForm.join(', ')} (not stated, and no scope tells: taken as a colour, the form of its value)`);
    collections.push({ name: col, modes: [first, ...c.modes.filter((m) => m !== first)], variables });
  }
  return { collections, remote, missing };
}

/* Runs in Figma's plugin, so it reaches nothing outside itself. A collection of a name the file already has is left as
   it is, said, and its variables serve the aliases that name them: a second run changes nothing. */
async function writeTokens(T) {
  const missing = [...T.missing], made = [], vars = new Map(), ours = [];
  const at = (c, n) => JSON.stringify([c, n]), why = (e) => String((e && e.message) || e).split('\n')[0];
  const tried = (what, f) => { try { return f(); } catch (e) { missing.push(`${what} (Figma refuses it: ${why(e)})`); return undefined; } };
  const held = await figma.variables.getLocalVariableCollectionsAsync(), local = await figma.variables.getLocalVariablesAsync();
  try {
    for (const c of T.collections) {
      const has = held.filter((x) => x.name === c.name);
      if (has.length) {
        missing.push(`collection ${c.name} (the file has one of that name: left as it is)`);
        if (has.length === 1) for (const v of local) if (v.variableCollectionId === has[0].id) vars.set(at(c.name, v.name), v);
        continue;
      }
      const col = figma.variables.createVariableCollection(c.name), modes = {};
      ours.push(col); made.push(c.name);
      modes[c.modes[0]] = col.modes[0].modeId; col.renameMode(modes[c.modes[0]], c.modes[0]);
      // (a plan limits a collection's modes: https://developers.figma.com/docs/plugins/api/VariableCollection/#addmode)
      for (const m of c.modes.slice(1)) modes[m] = tried(`${c.name}'s mode ${m} and its values, https://developers.figma.com/docs/plugins/api/VariableCollection/#addmode`, () => col.addMode(m));
      for (const v of c.variables) {
        const x = tried(`${c.name}/${v.name}`, () => figma.variables.createVariable(v.name, col, v.type));
        if (x) { vars.set(at(c.name, v.name), x); v.made = x; v.modes = modes; }
      }
    }
    // (an import may never answer, its library not enabled in the file: figma-fact:import-variable-hangs-without-library)
    for (const [k, key] of Object.entries(T.remote)) {
      const late = __after(T.wait).then(() => { throw new Error(`no answer in ${T.wait / 1000} s`); });
      try { vars.set(k, await Promise.race([figma.variables.importVariableByKeyAsync(key), late])); } catch (e) { missing.push(`${JSON.parse(k).join('/')} (its library's variable would not import: ${why(e)})`); }
    }
    // (every variable is made before any value is set: an alias may name one of a later collection)
    for (const c of T.collections) for (const v of c.variables) {
      const x = v.made, name = `${c.name}/${v.name}`;
      if (!x) continue;
      for (const [m, { value, alias }] of Object.entries(v.values)) {
        if (!v.modes[m]) continue;
        const to = alias && vars.get(JSON.stringify(alias));
        if (alias && !to) missing.push(`${name} in ${m} (an alias of ${alias.join('/')}, which is not reached: drawn as its value)`);
        tried(`${name} in ${m}`, () => x.setValueForMode(v.modes[m], to ? figma.variables.createVariableAlias(to) : value));
      }
      if (v.scopes) tried(`${name}'s scopes`, () => { x.scopes = v.scopes; });
      for (const [p, s] of Object.entries(v.codeSyntax || {})) tried(`${name}'s ${p} code syntax`, () => x.setVariableCodeSyntax(p, s));
      if (v.description) tried(`${name}'s description`, () => { x.description = v.description; });
      if (v.hidden) tried(`${name} hidden from publishing`, () => { x.hiddenFromPublishing = true; });
    }
  } catch (e) { for (const c of ours) c.remove(); throw e; }
  return { made, missing };
}

// (`wait`: how long an import is waited for, in ms, the drawing's own first wait for one: to-figma.mjs, WAITS)
export const tokensCode = (tokenFile, wait = 8000) => `${DEADLINES}\n${writeTokens.toString()}\nreturn await writeTokens(${JSON.stringify({ ...tokensPlan(tokenFile), wait })});`;

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) { console.error('to-figma-tokens.mjs <tokens.json>'); process.exit(2); }
  console.log(tokensCode(JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))));
}
