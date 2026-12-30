/* The contract's form (stage-0-m2-button.md step 3): a contract folder holds one file, contract.json, a list of facts.
   Each fact is an object holding its `value` and its `source`, a non-empty string naming where the value was read (the
   author's file and JSON pointer, a person's answer). A fact without one is refused by its place, and nothing stands
   behind it: no default, no first match (the masterplan's no-guess rule, toolkit-standard §D 15). */
import fs from 'node:fs';
import path from 'node:path';
import { pointer } from '../shared/json-pointer.mjs';

export const FILE = 'contract.json';
/* The contract form's version, chosen 2026-12-30: 1 is stage 0's first form. */
export const FORM = 1;

/* One fact: throws when the source is missing, so no code path can make a fact without one. */
export function fact(fields, value, source) {
  if (typeof source !== 'string' || !source.trim()) throw new Error(`a fact of kind ${fields.kind} has no source`);
  return { ...fields, value, source };
}

/* A JSON file read whole, its path given in steps. */
export const readJson = (...steps) => JSON.parse(fs.readFileSync(path.join(...steps), 'utf8'));
export { pointer };
/* A fact's home: its file in the contract folder and its JSON pointer there, `contract.json#/facts/<i>`, the place a loss
   names a lost fact by. */
export const home = (i) => `${FILE}#${pointer(['facts', i])}`;
/* A token named in a value: `{a.b}`, the DTCG alias syntax; one regex, read by take and by the CSS writer. */
export const TOKEN_REF = /\{([^{}]+)\}/g;
/* The keys no mode may be named: a token's value holds its type and any beside its values by mode, and the modes fact
   its name, modes, default, attribute and colour schemes beside its media queries by mode. One list, read by take and the
   CSS writer. */
export const MODE_TAKEN = ['type', 'any', 'name', 'modes', 'default', 'attribute', 'colorScheme'];

/* Every fault of a parsed contract: ["contract.json: <pointer>: <why>"]. */
function faults(doc) {
  const out = [];
  const say = (at, why) => out.push(`${FILE}: ${pointer(at)}: ${why}`);
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) { say([], 'the contract is not an object'); return out; }
  if (doc.form !== FORM) say(['form'], `the form is ${FORM}, not ${JSON.stringify(doc.form)}`);
  if (!Array.isArray(doc.facts)) { say(['facts'], 'the contract holds no list of facts'); return out; }
  doc.facts.forEach((f, i) => {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return say(['facts', i], 'a fact is an object');
    if (typeof f.kind !== 'string') say(['facts', i, 'kind'], 'a fact names its kind');
    if (!('value' in f)) say(['facts', i, 'value'], 'a fact holds a value');
    if (typeof f.source !== 'string' || !f.source.trim()) say(['facts', i], 'a fact without its source: nothing stands behind it');
  });
  return out;
}

/* A contract folder read and checked: { doc } or { faults }. */
export function load(dir) {
  const f = path.join(dir, FILE);
  if (!fs.existsSync(f)) return { faults: [`${FILE}: /: no contract in ${dir}`] };
  let doc;
  try { doc = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return { faults: [`${FILE}: /: does not parse: ${e.message}`] }; }
  const bad = faults(doc);
  return bad.length ? { faults: bad } : { doc };
}

/* A contract written: the same facts give the same bytes. */
export function save(dir, facts) {
  const doc = { form: FORM, facts };
  const bad = faults(doc);
  if (bad.length) throw new Error(bad.join('\n'));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, FILE), `${JSON.stringify(doc, null, 1)}\n`);
}
