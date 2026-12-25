#!/usr/bin/env node
/*
 * How many source fields a converter fills in for itself when they are missing (toolkit-standard §D 0, principle A; §D 15).
 *
 *   node tools/toolkit-check/traced-values.mjs --count [--root <dir>] [--items]
 *
 *   fieldsOf(source)            → the path of every object field in it, at every depth
 *   grown(before, after)        → the values `after` writes that `before` did not, or writes more often
 *   judge(convert, source, at)  → why the loss of one field goes unsaid; '' where it is said, or writes nothing new
 *
 * Each converter is run on the repo's own fixtures, then again with one field taken out, for every field. A value that
 * stands in the output only once its field is gone came from no field the source states for it: bad, unless the run also
 * returns a gap it did not return before. One field at a time, as nothing else then explains the new value: a value and a
 * field that merely look alike prove nothing.
 *
 * An item is one field of one fixture as one converter reads it, filed under the fixture and holding the field's name, so
 * it goes when the fixture loses the field and is missed when only the reading of it stops. (A name the fixture holds
 * elsewhere too is still held: taking out one of several is said as no longer counted.)
 *
 * Every converter on translators.json is judged: one no run here takes (RUNS) is bad and says so, as nothing shows what
 * it does. Beside the number and not in it: a value that only goes, unsaid; a value put right by another field (it is
 * bad too: which fact was missing was not said). Not seen: a value invented whatever the source holds, a branch no fixture
 * reaches, and whether a gap's words name the right field. A field whose absence is itself a statement (a border's side left
 * out for "none") is counted as any other: the converter says neither. Not so where REFERENCE.md defines the absence, its words
 * `<field>: …` and then "one that does not says nothing": taking that field out states the other case, and no fact is missing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { countRoot, counting, sayCount } from '../shared/count.mjs';

const LIST = 'tools/toolkit-check/translators.json', OWN = 'tools/component-contract', SAMPLE = 'tools/contract-editor/sample/components';
const isObject = (x) => x !== null && typeof x === 'object';

// (the lists whose entries each say which combinations hold: a prop an entry leaves out is any value of it, so one taken out is
// another set of combinations, and no fact is missing)
// counts less (2026-12-26, A6): the props of such an entry are no fields of their own; the list itself, taken out whole, still is
const COMBINATIONS = new Set(['invalid', 'drawn']);
export function fieldsOf(source, at = []) {
  if (!isObject(source)) return [];
  // (an entry of a list is no field: a design with one option fewer is another design, not one that leaves a fact out)
  return Object.keys(source).flatMap((k) => [...(Array.isArray(source) ? [] : [[...at, k]]), ...(!at.length && COMBINATIONS.has(k) ? [] : fieldsOf(source[k], [...at, k]))]);
}
/* The fields whose absence the contract's own reference defines, read from its text. */
export const saidByAbsence = (reference) => new Set([...reference.matchAll(/`(\w+): [^`]+`\)?; one that does not says nothing/g)].map((m) => m[1]));
function without(source, at) {
  const copy = structuredClone(source), last = at.at(-1);
  delete at.slice(0, -1).reduce((o, k) => o[k], copy)[last];
  return copy;
}
/* An output as counted values: a text by its words, anything else by each value and the place it stands in, a list's
   places as one, so an entry that moves up is no new value. */
function valuesOf(out, at = '', into = new Map()) {
  const put = (k) => into.set(k, (into.get(k) || 0) + 1);
  if (typeof out === 'string' && out.includes('\n')) for (const [w] of out.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/[\w$#%.-]+/g)) put(`${at} ${w}`);
  else if (isObject(out)) for (const [k, v] of Object.entries(out)) valuesOf(v, `${at}.${Array.isArray(out) ? '' : k}`, into);
  else if (out !== undefined && out !== null) put(`${at} ${out}`);
  return into;
}
const more = (before, after) => [...after].filter(([k, n]) => n > (before.get(k) || 0)).map(([k]) => k.trim());
export const grown = (before, after) => more(valuesOf(before), valuesOf(after));

/* Whether a converter that threw said which field it missed: an error it made itself, the field's name a word of it. A
   crash of the language or of node (a TypeError, a failed read) says nothing, whatever names its text holds. */
const CRASHES = [TypeError, RangeError, ReferenceError, SyntaxError, URIError, EvalError];
const saysMissing = (e, field) => !CRASHES.some((C) => e instanceof C) && !(e && e.code) && String(e && e.message).split(/[^\w$-]+/).includes(String(field));

export function judge(convert, source, at, was = convert(structuredClone(source))) {
  let now;
  try { now = convert(without(source, at)); } catch (e) { return saysMissing(e, at.at(-1)) ? '' : `fails without it, and does not name it: ${String(e.message).split('\n')[0].slice(0, 100)}`; }
  const fresh = grown(was.out, now.out);
  return !fresh.length || grown(was.gaps, now.gaps).length ? '' : `writes ${fresh.slice(0, 3).join(', ')}${fresh.length > 3 ? ` and ${fresh.length - 3} more` : ''}`;
}

/* The converters that run on files alone, each { sources: { name → { file, input } }, convert(input, name) → { out, gaps } }.
   Not taken from component-contract's fixtures/same-output-run.mjs, which writes a converter's files to a folder: this
   needs the input in hand, to take a field out of it some thousands of times, and the gaps apart from the output. */
async function runsOf(root) {
  const load = (f) => import(pathToFileURL(path.join(root, OWN, f)).href), read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
  const { derive } = createRequire(import.meta.url)(path.join(root, OWN, 'derive.cjs'));
  const [code, markup, css, rows, { centredGroupSpec }] = await Promise.all(['to-code.mjs', 'to-markup.mjs', 'css.mjs', 'contract-rows.mjs', 'fixtures/centred-group-spec.mjs'].map(load));
  // counts less (2026-12-24, A6): to-figma-tokens.mjs and from-css.mjs each have a run here now, so the two items saying no run takes them are gone; every field of their own sources is counted instead
  // (null in a tree from before that converter, main's when this one is compared with it)
  const tokens = fs.existsSync(path.join(root, OWN, 'to-figma-tokens.mjs')) ? { ...await load('to-figma-tokens.mjs'), ...await load('fixtures/token-file.mjs') } : null;
  const fixtures = Object.fromEntries(fs.readdirSync(path.join(root, SAMPLE)).sort().map((f) => { const file = `${SAMPLE}/${f}/contract.json`; return [f, { file, input: read(file) }]; }));
  const contracts = Object.fromEntries(Object.entries(fixtures).map(([f, x]) => [f, x.input]));
  const drawn = `${OWN}/fixtures/oracle-figma/figma.json`, built = `${OWN}/fixtures/centred-group-spec.mjs`, spec = read(drawn), naming = { kind: 'class', prefix: 'ds-', part: '__' };
  // (what the components placing it set on one: the other contracts' facts, the same whatever this one lost, read once)
  const hooks = code.edgeHooks(contracts);
  // (a tree from before from-css.mjs or its fixture has no run of it, and its row says so)
  const sheets = 'tools/tokens/fixture-sheets.json', FROM_CSS = 'tools/tokens/from-css.mjs', from = [sheets, FROM_CSS].every((f) => fs.existsSync(path.join(root, f))) ? await import(pathToFileURL(path.join(root, FROM_CSS)).href) : null;
  const gapsOf = (c) => c.unstated?.gaps || [];
  // (to-code's gaps are the list it returns: a sheet's other comments say what it wrote, so a change in one is no gap)
  return {
    [`${OWN}/derive.cjs`]: { sources: { 'oracle-figma': { file: drawn, input: spec }, 'centred-group': { file: built, input: centredGroupSpec() } }, convert: (s) => { const c = derive(s, [s.name], {}), { unstated, ...out } = c; return { out, gaps: gapsOf(c) }; } },
    [`${OWN}/to-code.mjs`]: { sources: fixtures, convert: (c, folder) => { const { css: out, missing } = code.sheetAndGaps(c, folder, { naming, library: { ...contracts, [folder]: c }, hooks: hooks.get(folder) || [] }); return { out, gaps: [...missing].map(String) }; } },
    [`${OWN}/to-markup.mjs`]: { sources: fixtures, convert: (c, folder) => { const library = { ...contracts, [folder]: c }; return { out: markup.filesFor(c, folder, { framework: 'react', naming, library }), gaps: markup.unsaidIn(c, { library }) }; } },
    [`${OWN}/css.mjs`]: { sources: fixtures, convert: (c) => { const all = Object.entries(c.anatomy).map(([id, e]) => css.declarations(e, { root: id === 'root', vector: e.kind === 'graphic' }, code.namesFor(code.HOUSE))); return { out: all.map((d) => d.decls ?? d), gaps: all.map((d) => d.unread ?? []) }; } },
    ...(from && { [FROM_CSS]: { sources: { sheets: { file: sheets, input: read(sheets) } }, convert: (s) => { const { tokens, gaps } = from.fromCss(Object.entries(s).map(([name, rules]) => ({ name, text: Object.entries(rules).map(([at, own]) => `${at}{${Object.entries(own).map(([k, v]) => `${k}:${v}`).join(';')}}`).join('\n') }))); return { out: tokens.collections, gaps: gaps.map((g) => `${g.at} ${g.why}`) }; } } }),
    ...(tokens && { [`${OWN}/to-figma-tokens.mjs`]: { sources: { 'token-file': { file: `${OWN}/fixtures/token-file.mjs`, input: tokens.file } }, convert: (t) => { const { gaps, ...out } = tokens.tokensPlan(t); return { out, gaps }; } } }),
    [`${OWN}/contract-rows.mjs`]: { sources: fixtures, convert: (c) => { const gaps = [], out = [rows.rowsOf(c, spec, gaps), rows.propsOf(c, spec, gaps)]; return { out, gaps }; } },
  };
}

export async function itemsOf(root) {
  const list = JSON.parse(fs.readFileSync(path.join(root, LIST), 'utf8')).translators.map((t) => t.path);
  if (!list.length) throw new Error(`${LIST} lists no converter: nothing was counted`);
  // counts less (2026-12-25, A6): a contract's field whose absence REFERENCE.md defines (overflow, blend) states a case when it is gone, so what is written then came from a stated fact
  const runs = await runsOf(root), items = [], absent = saidByAbsence(fs.readFileSync(path.join(root, OWN, 'REFERENCE.md'), 'utf8'));
  for (const file of list) {
    if (!runs[file]) { items.push({ file, bad: 1, why: 'no run here takes a field out of its source' }); continue; }
    const { sources, convert } = runs[file]; let wrote = false;
    for (const [name, { file: fixture, input: source }] of Object.entries(sources)) {
      // (the field as its file writes it: quoted in a .json, bare in a script that builds the fixture)
      const quoted = (k) => (fixture.endsWith('.json') ? JSON.stringify(k) : k);
      const one = (s) => convert(s, name), was = one(structuredClone(source));
      if (valuesOf(was.out).size) wrote = true;
      for (const at of fieldsOf(source)) { if (fixture.startsWith(SAMPLE) && absent.has(at.at(-1))) continue; const why = judge(one, source, at, was); items.push({ file: fixture, what: `${file} ${JSON.stringify(at)}`, text: quoted(at.at(-1)), bad: why ? 1 : 0, ...(why && { why }) }); }
    }
    if (!wrote) throw new Error(`${file} wrote nothing for any fixture: nothing was counted`);
  }
  return items;
}

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  if (!counting()) { console.error('usage: traced-values.mjs --count [--root <dir>] [--items]'); process.exit(2); }
  // (a converter's own notes on a run are not this count's)
  const say = console.log; console.log = console.warn = console.error = () => {};
  const items = await itemsOf(countRoot(fileURLToPath(new URL('../../', import.meta.url))));
  console.log = say;
  if (!process.argv.includes('--items')) for (const i of items) if (i.bad) console.log(`${i.file}${i.what ? ` (${i.what})` : ''}: ${i.why}`);
  sayCount(items);
}
