#!/usr/bin/env node
/*
 * tools/component-contract/coverage.mjs — what the round trip's tests cover, counted from the sources that define the
 * whole space, never from the projects met, and the guard that no cell of it goes unclassified (toolkit-standard §D 10).
 *
 * The cells, each a leg and an id:
 *   capability  capabilities.json's ids × the legs a capability crosses: walk, derive, to-figma, oracle, to-code,
 *               from-code, parity (a figma-only one takes no code leg but to-code where the contract holds it, a css-only one no Figma leg)
 *   css         each standard CSS property (css-properties.json, from MDN's mdn-data) × probe
 *   kb-kind     the knowledge base's component kinds (kb-facts.mjs componentBlocks) × markup
 *   kb-fact     the accessibility pages' fact ids (kb-facts.mjs factIds) × kb
 *   scenario    one cell per row of the scenario matrix, by group: start (figma, contract, code) × change (changesOf: one
 *               list for every start, so none can lack a change another has), the concurrent pairs, library update, screens, the source
 *               rulings, and one per contract-editor action (read from the contract editor's serve.mjs, its own `action ===`
 *               list, and one per editor module with a test beside it), so a new editor action is a new, unclassified cell
 * A cell is covered where a test file says so on its own line, directly above the assertion on the tool's result for
 * it: `// covers <leg>[,<leg>…]: <id> <id> …` (that the assertion is on the result, never the tool's text, is the
 * review's to judge). A fact that points at the spec rules it restates (kb-facts.mjs, `spec:`) is covered once a test
 * tags each of them, `// covers spec: <pointer> …` (kb-facts.mjs gives the grammar), above an assertion on that rule's result. It is waived where coverage.json lists it under a dated reason. Any other is unclassified.
 * A scenario cell is no tag's: it is covered where coverage.json's `scenarios` names all four of its rule (`<standard> §D <n>`,
 * `§C <letter>` or `rule <n>`, a handle the standard has), its test (`<test file, from the repo root> "<assert name>"`, the file tracked and the name in
 * an ok(, test( or it( call), its measure (`node <tool, from the repo root> --count`: a number printed on a fixed fixture, no placeholder) and its
 * enforcer (`check:<s_step>` or `check:suite <test file>` in bin/check, `gate:<name>` in the claude hooks' gates.mjs); a field missing
 * or naming what is not there is an error. A scenario cell whose test file can exit 77 (no Chrome) is not covered: it is counted under
 * needs-chrome, and --check is red on it unless it is waived. A scenario cell's waiver says `stage S<n>[a-z]` in its reason.
 * A start's cell also names what its test follows the change to, `reaches`: of figma, contract and code, those it did not
 * start in and the test asserts on.
 * What the round trip must make true is coverage.json's `mission`: ten statements, each with its principles, and
 * the `plan` whose stages show them. A scenario names the `statements` it tests, or `setup`, why it tests none; `waiting` those a waived
 * one would test, a waiver with no cell those a test is still owed for, `stages` those a stage's exit must show (missionOf).
 *
 *   node tools/component-contract/coverage.mjs           covered, waived and unclassified cells per family and leg, then each
 *                                                        statement of the mission: its rows, and tested, part or no test
 *   node tools/component-contract/coverage.mjs --check   also exit 1 on an unclassified cell, a tag or waiver naming no
 *                                                        cell, a waiver with no date or reason, a cell tagged and waived, a
 *                                                        statement no row and no waiver names or no stage claims, a row naming none, a principle left out
 *   node tools/component-contract/coverage.mjs --stage S4b   exit 1 while a cell is still waived for that stage: the stage's exit
 *   node tools/component-contract/coverage.mjs --count changes|sides [--root <dir>]   how evenly the three starts are tested
 *                                                        (startItems, tools/shared/count.mjs): changes with no test in one
 *                                                        start; starts whose change no test follows to one of the others
 *   node tools/component-contract/coverage.mjs --count features [--root <dir>]   each feature of Figma or CSS with no test on a tool it crosses
 *   node tools/component-contract/coverage.mjs --count sources [--root <dir>]   each feature's side with no official page saying it
 *   node tools/component-contract/coverage.mjs --count prose [--root <dir>]   the features whose Figma and CSS sides are still
 *                                                        prose, not data the published lists can be asked about (wrongIn)
 *   node tools/component-contract/coverage.mjs --css-from      css-properties.json and css-values.json made again from vendor/mdn-data
 *   node tools/component-contract/coverage.mjs --fields-from   platform-fields.json made again from vendor/figma-rest-api-spec and
 *                                                        vendor/webref-idl
 *   node tools/component-contract/coverage.mjs --vendor-from <folder>   a new release of any of those, from its unpacked npm
 *                                                        package: its files put in vendor/, its version and their content recorded
 */
import fs from 'node:fs';
import path from 'node:path';
import { sortKeys } from './oracle-figma.mjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { componentBlocks, factIds, resolves, ariaRoles, wcagCriteria } from '../shared/kb-facts.mjs';
import { isElement, isAttribute } from '../shared/web-names.mjs';
import { axeStandards } from '../ui-check/axe-standards.mjs';
import { sha256 } from '../shared/hash.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { says } from '../snapshot/projects.cjs';
import { listOf } from '../toolkit-check/principles.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// (TOOLKIT_COVERAGE_ROOT: a test's fixture toolkit in place of this one)
const ROOT = process.env.TOOLKIT_COVERAGE_ROOT || path.resolve(HERE, '../..');
export const CAPABILITY_LEGS = ['walk', 'derive', 'to-figma', 'oracle', 'to-code', 'from-code', 'parity'];
const CODE_LEGS = ['to-code', 'from-code', 'parity'], FIGMA_LEGS = ['walk', 'derive', 'to-figma'];
export const TAG = /^\s*\/\/ covers ([a-z-]+(?:,[a-z-]+)*): (\S.*)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// (the files this code reads for an enforcer, bin/check and the hooks' gates, are joined from parts: bin/get follows a path it can read in code, and would take the claude hooks and the checks with every skill that holds this file. coverage.json is data bin/get never reads (it follows code files only; `bin/get --list tools/component-contract` is the same with its paths whole), so the paths it names are written whole, from the repo root)
// (a scenario waiver names its stage as "stage S4b", never a bare token a first match could guess at)
const STAGE = /\bstage (S\d+[a-z]?)\b/, STAGES = new RegExp(STAGE, 'g');
/* What a waiver's reason fails to say of when it ends: every one names its stage as "stage S<n>", or opens "no stage: ",
   and names none otherwise, as an exit reads that form alone (46 kinds waived to "S3" were owed to S3 unseen until its
   last day, 2026-12-24). '' where it says it, or where another place does (`staged`). */
export function untimed(reason, staged = false) {
  const r = String(reason || ''), named = STAGE.test(r), never = r.startsWith('no stage: '), loose = /\bS\d+[a-z]?\b/.exec(r.replace(STAGES, ''));
  return loose ? `names ${loose[0]} without the word before it: write "stage ${loose[0]}", which is what an exit reads` : named === never && !staged ? 'says no stage it waits for: "stage S<n>", or "no stage: <why none will close it>"' : '';
}

/* The scenario matrix. Work starts in Figma, the contract or code alike: every change is listed here once, for all three;
   one that moves or removes a component (CARRIED) is also a row per output that is not the start, whose old files or
   layers must not stay. The rest are the rows the matrix names besides, which are no change of a component. */
export const STARTS = ['figma', 'contract', 'code'];
const OUTPUTS = ['figma', 'code'];
export const ACTIONS = ['create', 'change', 'add-variant', 'remove-variant', 'add-prop', 'remove-prop', 'rename', 'delete'];
const CARRIED = ['rename', 'delete'];
export const changesOf = (start) => [...ACTIONS, ...OUTPUTS.filter((o) => o !== start).flatMap((o) => CARRIED.map((a) => `${a}-${o}`))];
export const SCENARIO_ROWS = {
  contract: ['one-command', 'graded-logged'], // one command, contract to every output; changes graded (semver) and logged
  code: ['tokens'], // tokens code-first (CSS or DTCG to variables)
  concurrent: ['draft-official', 'draft-library', 'figma-code', 'contract-code'],
  library: ['update'],
  screens: ['measured', 'reached'],
  source: ['editor-default', 'default-contract', 'figma-ruling', 'no-contract-folder', 'no-library', 'switch-contract', 'switch-figma'],
  editor: ['rename', 'delete'], // (the actions serve.mjs lacks: the others are read from it)
  // the quality checks a later stage builds: each a cell, so the stage its waiver names cannot close without it
  quality: ['keyboard-focus', 'accessibility-tree', 'unit-tests', 'figma-audits', 'screen-reader'],
};
/* The contract editor's rows: each action its server answers (serve.mjs, `action === '<name>'`), and each module beside it that has
   a test of its own (props, variants, anatomy): a new one is a new cell. */
export function editorRows(root = ROOT) {
  const dir = path.join(root, ['tools', 'contract-editor'].join('/'));
  const rows = new Set();
  try {
    for (const m of fs.readFileSync(path.join(dir, 'serve.mjs'), 'utf8').matchAll(/action === '([a-z-]+)'/g)) rows.add(m[1]);
    for (const f of fs.readdirSync(dir)) { const m = f.match(/^([a-z]+)\.mjs$/); if (m && m[1] !== 'serve' && fs.existsSync(path.join(dir, `test-${m[1]}.mjs`))) rows.add(`edit-${m[1]}`); }
  } catch { /* no editor here */ }
  return [...rows];
}

export const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

/* A feature is data, `{ id, family, figma: [{ on, field }], css: [{ property }|{ selector }|{ atRule }|{ function }|{ unit }|{ element }|
   { attribute }|{ dom }|{ experimental }],
   contract: [{ at, field }], rows: [[figma, contract, css]], source, cssSource, note }`, or still prose (`figma` and `css` strings, with a
   `relation`). `on` is a node type or a value object (figma-nodes.json), or with `api: 'rest'` a node type of the REST
   API's, for a field the plugin has not (platform-fields.json); `experimental` is a property mdn-data marks so, `dom` a member of
   the DOM's Node, for what the document holds and no property says (its text, its children in order); `at` where in the contract
   (contract-fields.json: `part`, a path of keys under one, `prop`, `variant`, `contract`); an empty side is one it does not have. `doubt`, where
   there is one, says why a browser may not take the CSS word (rules-paint.mjs blendDoubt); the note is for a reader, no code reads it. */
// counts less (2026-12-24, A4): a feature in data says a side it lacks by an empty list, and owes no page for it, where the older count reads a `relation` no feature has now
// counts less (2026-12-24, D1): a feature in data says a side it lacks by an empty list, where the older count reads a `relation` no feature has now, and so counts the tools of a side the base left out too; one CSS cannot state keeps its CSS side and its code legs where it names the CSS page read (unstatable), so progressive-blur is still counted
const isData = (c) => Array.isArray(c.figma) && Array.isArray(c.css);
/* A feature the contract holds and CSS has no word for, its `cssSource` the page that shows it: each code tool still meets it,
   so each owes a tagged case showing that it names the gap, or that it reads CSS as what CSS does state; silence covers none. */
const unstatable = (c) => noCss(c) && !!c.cssSource;
// (to-code reads the contract, so it meets the field whether or not a CSS page is named; from-code and parity read a page)
const noCss = (c) => isData(c) && !c.css.length && !!c.contract?.length;
const owesCode = (c, leg) => sidesOf(c).css || unstatable(c) || (leg === 'to-code' && noCss(c));
export const sidesOf = (c) => (isData(c) ? { figma: !!c.figma?.length, css: !!c.css?.length } : { figma: c.relation !== 'css-only', css: c.relation !== 'figma-only' });
const proseItems = (caps) => caps.map((c) => ({ file: 'tools/component-contract/capabilities.json', what: c.id, text: `"${c.id}"`, bad: +!isData(c) }));
/* The lists a feature is held to: figma-nodes.json (the plugin typings), css-values.json (mdn-data), platform-fields.json
   (Figma's REST types and the DOM's Node) and contract-fields.json (what derive.cjs writes, and as `read` what css.mjs reads besides), either of the last two null in a tree
   from before it, which wrongIn says. */
export const factLists = (root = ROOT) => ({ figma: readJson(path.join(root, 'tools/component-contract/figma-nodes.json')), css: readJson(path.join(root, 'tools/component-contract/css-values.json')),
  platform: fs.existsSync(path.join(root, 'tools/component-contract/platform-fields.json')) ? readJson(path.join(root, 'tools/component-contract/platform-fields.json')) : null,
  ...(({ fields = null, read = {} }) => ({ contract: fields, read }))(fs.existsSync(path.join(root, 'tools/component-contract/contract-fields.json')) ? readJson(path.join(root, 'tools/component-contract/contract-fields.json')) : {}) });
/* The contract fields the features name that derive.cjs never writes and css.mjs writes CSS from: only a contract from code
   or by hand holds one. */
const placeOf = (at) => (at === 'text part' ? 'part' : at);
export const codeOnly = (caps, { contract, read = {} }) => caps.filter((c) => Array.isArray(c.contract)).flatMap((c) => c.contract.filter(({ at, field }) => !contract?.[placeOf(at)]?.includes(field) && read[placeOf(at)]?.includes(field)).map(({ at, field }) => `${c.id} ${at}.${field}`));
const CSS_KINDS = { property: 'properties', selector: 'selectors', atRule: 'atRules', function: 'functions', unit: 'units', element: 'elements', attribute: 'attributes', dom: 'dom', experimental: 'experimental' };
/* What a feature in data form names that the lists do not hold, each said with the word; none when all is there. A row's
   side is one word, which every field or property that side lists takes, or `{ name: word }`, each held to the one it
   names; `<length>` and its like name a type the property takes, and null is a side with no word for it, or in the
   contract's place one nobody has read yet. The contract's words are held to no list: only its fields are. */
export function wrongIn(c, { figma, css, platform, contract, read = {} }) {
  const out = [], bad = (w) => out.push(`capabilities.json ${c.id}: ${w}`);
  if (!Array.isArray(c.figma) || !Array.isArray(c.css)) return [`capabilities.json ${c.id}: one side is data and the other is not: both are lists, an empty one where it has no such side`];
  if (!c.figma.length && !c.css.length) bad('names neither a Figma field nor a CSS name');
  if ('doubt' in c && !(typeof c.doubt === 'string' && c.doubt && c.css.length)) bad('its doubt says nothing, or there is no CSS to doubt');
  if ('relation' in c) bad('has a relation: an empty side says it');
  for (const [side, key] of [['figma', 'source'], ['css', 'cssSource']]) if (c[side].length && !/^https:\/\/\S+( https:\/\/\S+)*$/.test(c[key] || '')) bad(`${key} names no page`);
  const fields = [], props = [], held = [];
  if (!Array.isArray(c.contract)) bad('contract is no list');
  else if (c.contract.length && !contract) bad('there is no contract-fields.json to hold its contract fields to');
  else for (const { at, field } of c.contract) { if ([contract, read].some((l) => l[placeOf(at)]?.includes(field))) held.push([field]); else bad(`the contract has no "${field}" at ${at}`); }
  for (const { on, field, api } of c.figma) {
    if (api !== undefined) {
      if (!platform) { bad('there is no platform-fields.json to hold a REST field to'); continue; }
      const of = api === 'rest' && platform.rest.types[on];
      if (!of) bad(api === 'rest' ? `"${on}" is no node type of Figma's REST API` : `"${api}" is no API of Figma's but the plugin's: rest`);
      else if (!Object.hasOwn(of, field)) bad(`Figma's REST ${on} has no field "${field}"`);
      else if ((figma.types[on]?.props || []).includes(field)) bad(`Figma's plugin has ${on}.${field} too: no api`);
      else fields.push([field, `REST ${on}.${field}`, of[field] || undefined]);
      continue;
    }
    const node = figma.types[on], object = figma.objects[on];
    if (!node && !object) bad(`"${on}" is no node type or value object of Figma's`);
    else if (![...(node || object).props, ...(node?.methods || [])].includes(field)) bad(`Figma's ${on} has no field "${field}"`);
    else fields.push([field, `${on}.${field}`, (node ? figma.values[on] : object.values)[field]]);
  }
  for (const x of c.css) {
    const [kind, name] = Object.entries(x)[0] || [];
    if (!CSS_KINDS[kind] || Object.keys(x).length !== 1) bad(`${JSON.stringify(x)} is none of ${Object.keys(CSS_KINDS).join(', ')}`);
    else if (kind === 'element') { if (!isElement(name)) bad(`HTML has no element "${name}"`); }
    else if (kind === 'attribute') { if (!isAttribute(name)) bad(`HTML has no attribute "${name}"`); }
    else if (kind === 'dom') { if (!platform) bad('there is no platform-fields.json to hold a member of the DOM to'); else if (!platform.dom.members.includes(name)) bad(`the DOM's Node has no "${name}"`); }
    else if (kind === 'experimental') { if (Object.hasOwn(css.experimental || {}, name)) props.push([name, name, css.experimental[name]]); else bad(`mdn-data marks no property "${name}" experimental`); }
    else if (kind === 'property' ? !Object.hasOwn(css.properties, name) : !css[CSS_KINDS[kind]].includes(name)) bad(`CSS has no ${kind} "${name}"`);
    else if (kind === 'property') props.push([name, name, css.properties[name]]);
  }
  for (const row of c.rows || []) {
    if (!Array.isArray(row) || row.length !== 3) { bad(`row ${JSON.stringify(row)} is not [figma, contract, css]`); continue; }
    // each side's words, as [the field or property, the word it is said to take]
    const [f, , v] = [['Figma', c.figma, fields], ['contract', Array.isArray(c.contract) ? c.contract : [], held], ['CSS', c.css, props]].map(([side, listed, known], i) => {
      const x = row[i], names = listed.map((l) => l.field ?? l.property ?? l.experimental).filter(Boolean);
      if (x === null) return [];
      if (typeof x !== 'object') { if (!names.length) bad(`the row's ${side} value ${JSON.stringify(x)} has no ${side === 'CSS' ? 'property' : 'field'}`); return known.map((n) => [n, x]); }
      if (Array.isArray(x) || !Object.keys(x).length) { bad(`the row's ${side} side names nothing: ${JSON.stringify(x)}`); return []; }
      for (const n of Object.keys(x)) if (!names.includes(n)) bad(`the row's ${side} side says "${n}", which it does not list`);
      return known.filter(([n]) => Object.hasOwn(x, n) && x[n] !== null).map((n) => [n, x[n[0]]]);
    });
    for (const [[, at, words], x] of f) {
      if (typeof x === 'boolean' && words) bad(`Figma's ${at} is no true or false (${words.join(', ')})`);
      if (typeof x === 'string' && !words?.includes(x)) bad(`Figma's ${at} takes no "${x}"${words ? ` (${words.join(', ')})` : ': it takes no word'}`);
    }
    const colour = (w, words) => words.includes('<color>') && css.color.some((k) => k.toLowerCase() === w.toLowerCase());
    for (const [[, name, words], x] of v) for (const w of String(x).split(/\s+/)) if (!words.includes(w) && !css.wide.includes(w) && !colour(w, words)) bad(`CSS's ${name} takes no "${w}"`);
  }
  return out;
}
/* css-values.json from mdn-data's own files: each property's words and the types it takes besides (`<length>`), its syntax
   followed through the ones it names; the same of each property it marks experimental, apart; the selectors, at-rules, functions and units. A colour is a type, never its names,
   save the words its own syntax holds (`color`: currentColor), which every property taking one takes; and what stands inside a function's brackets is the function's own, not the property's. */
export function cssValuesFrom({ properties, syntaxes, selectors, atRules, functions, units }) {
  const standard = (o, status = 'standard') => Object.keys(o).filter((k) => o[k].status === status && !/^[:@]*-(?!-\*$)/.test(k)).sort();
  const read = (syntax, out, seen) => {
    let s = syntax.replace(/\[[^\][<>]*[∞,][^\][<>]*\](?=>)/g, '');
    for (let was; was !== s;) { was = s; s = s.replace(/[\w-]+\([^()]*\)(?!>)/g, ' '); }
    for (const [, prop, type, , word] of s.matchAll(/<'([\w-]+)'>|<([\w-]+(\(\))?)\s*>|((?<![\w-])-?[a-zA-Z][\w-]*)/g)) {
      if (word) out.add(word);
      else if (prop) { if (!seen.has(`'${prop}`) && properties[prop]) read(properties[prop].syntax, out, new Set([...seen, `'${prop}`])); }
      else if (type === 'color' || !(type in syntaxes)) { if (!type.endsWith('()')) out.add(`<${type}>`); }
      else if (!type.endsWith('()') && !seen.has(type)) read(syntaxes[type].syntax, out, new Set([...seen, type]));
    }
    return out;
  };
  const own = (syntax) => [...syntax.replace(/<[^>]*>/g, ' ').matchAll(/[a-zA-Z][\w-]*/g)].map(([w]) => w);
  const words = (names) => Object.fromEntries(names.map((p) => [p, [...read(properties[p].syntax, new Set(), new Set())].sort()]));
  return { color: own(syntaxes.color.syntax), properties: words(standard(properties)), experimental: words(standard(properties, 'experimental')), selectors: standard(selectors).filter((k) => k.startsWith(':')), atRules: standard(atRules), functions: standard(functions), units: standard(units) };
}

/* The YAML a published OpenAPI file is written in: maps, lists and plain or quoted words, by their indent. A text that runs
   over several lines keeps its first alone: prose, which nothing here reads. A bare number is one, never a word. */
export function yamlOf(text) {
  const lines = text.split('\n').filter((l) => l.trim() && !/^\s*#/.test(l)).map((l) => ({ pad: /^ */.exec(l)[0].length, text: l.trim() }));
  const KEY = /^(?:"([^"]*)"|'([^']*)'|([^\s"'#].*?)):(?: +(.*))?$/, item = (l) => /^-( |$)/.test(l.text);
  const word = (w) => (w === '{}' ? {} : w === '[]' ? [] : /^-?\d+(\.\d+)?$/.test(w) ? Number(w) : /^(["'])([\s\S]*)\1$/.exec(w)?.[2] ?? w);
  let i = 0;
  const past = (pad) => { while (i < lines.length && lines[i].pad > pad) i++; };
  const read = (pad) => {
    const list = item(lines[i]), out = list ? [] : {};
    while (i < lines.length && lines[i].pad === pad && item(lines[i]) === list) {
      if (list) {
        const rest = lines[i].text.slice(1).trimStart(), at = pad + lines[i].text.length - rest.length;
        if (KEY.test(rest)) { lines[i] = { pad: at, text: rest }; out.push(read(at)); } else { i++; out.push(word(rest)); past(pad); }
      } else {
        const said = KEY.exec(lines[i].text); if (!said) throw new Error(`no key: ${lines[i].text}`);
        const next = lines[++i], under = next && (next.pad > pad || (next.pad === pad && item(next)));
        out[said[1] ?? said[2] ?? said[3]] = said[4] === undefined && under ? read(next.pad) : word(said[4] ?? '');
        past(pad);
      }
    }
    return out;
  };
  return read(0);
}
/* platform-fields.json's two halves, from two published files. REST's (figma/rest-api-spec, openapi.yaml): each of `types`
   by its `type` word, its own fields and those of the schemas it is joined to (`allOf`), with the words of a field that takes
   only words, else null. The DOM's (@webref/idl, dom.idl): the attributes and methods of the interface Node. */
export function platformFieldsFrom(spec, idl, types) {
  const schemas = spec.components.schemas, of = (x) => (x.$ref ? schemas[x.$ref.split('/').pop()] : x);
  const wordsOf = (x) => { const t = of(x), all = t.enum || (t.oneOf || t.anyOf || []).flatMap((y) => wordsOf(y) || [null]); return all.length && all.every((w) => typeof w === 'string') ? all : null; };
  // (a schema's own fields stand over those of the ones it names)
  const fieldsOf = (x) => { const t = of(x), all = t.allOf || []; return Object.assign({}, ...[...all.filter((y) => y.$ref), ...all.filter((y) => !y.$ref)].map(fieldsOf), Object.fromEntries(Object.entries(t.properties || {}).map(([k, v]) => [k, wordsOf(v)]))); };
  const rest = {};
  for (const n of Object.keys(schemas).filter((k) => k.endsWith('Node'))) { const f = fieldsOf(schemas[n]), [type] = f.type || []; if (f.type?.length === 1 && types.includes(type)) rest[type] = sortKeys(f); }
  const node = /^interface Node\b[^{]*\{([\s\S]*?)^\};/m.exec(idl)?.[1] || '';
  const members = [...node.replace(/^\s*const .*$/gm, '').matchAll(/^\s*(?:\[[^\]]*\]\s*)?[^;(]*?(\w+)\s*(?:\([^;]*\))?;/gm)].map(([, m]) => m).sort();
  return { rest: sortKeys(rest), members };
}
const VENDOR = path.join(HERE, 'vendor');
/* What vendor/ holds, checked first: sources.json says the release each folder's files were made from and their content,
   package.json the release they should be (what Dependabot raises). Refused where the two differ, or a file does. */
function vendored(vendor) {
  const read = (f) => fs.readFileSync(path.join(vendor, f), 'utf8'), named = JSON.parse(read('package.json')).devDependencies, made = JSON.parse(read('sources.json')), wrong = [];
  for (const name of new Set([...Object.keys(named), ...Object.keys(made)])) if (named[name] !== made[name]?.version) wrong.push(`${name} is ${named[name] || 'not named'} in package.json and its files are from ${made[name]?.version || 'no recorded release'}`);
  const recorded = new Map(Object.values(made).flatMap((m) => Object.entries(m.files).map(([f, x]) => [`${m.folder}/${f}`, x.sha256])));
  const there = fs.readdirSync(vendor, { recursive: true, withFileTypes: true }).filter((d) => !d.isDirectory()).map((d) => path.relative(vendor, path.join(d.parentPath, d.name)).split(path.sep).join('/')).filter((f) => !['package.json', 'sources.json'].includes(f));
  for (const f of [...new Set([...recorded.keys(), ...there])].sort()) if (!there.includes(f)) wrong.push(`${f} is recorded and not there`); else if (!recorded.has(f)) wrong.push(`${f} is recorded by no release`); else if (sha256(read(f)) !== recorded.get(f)) wrong.push(`${f} is not the content recorded`);
  if (wrong.length) throw new Error(`vendor/: ${wrong.join('; ')} (coverage.mjs --vendor-from <the release's unpacked package>)`);
  return { read, version: (name) => made[name].version };
}
/* A release put in vendor/ from its own unpacked package, which says its name and version. The REST specification's contact
   address is left out: the repo is public and holds no one's address. */
export function vendorFrom(folder, vendor = VENDOR) {
  const { name, version } = readJson(path.join(folder, 'package.json')), at = (f) => path.join(vendor, f), named = readJson(at('package.json')), made = readJson(at('sources.json')), m = made[name];
  if (!m) throw new Error(`${name} is no package vendor/sources.json lists: ${Object.keys(made).join(', ')}`);
  // (a licence the package leaves out is its repository's, the page named, and stays; all read before any is written, so a file the release no longer has leaves vendor/ as it was)
  const texts = Object.entries(m.files).filter(([, { from }]) => !from?.startsWith('https:')).map(([f, { from }]) => { const text = fs.readFileSync(path.join(folder, from || f), 'utf8'), without = text.replace(/^  contact:\n(?: {4,}.*\n)+/m, '');
    return [f, f.endsWith('.yaml') ? `# ${name} ${version} ${from || f}, as published but for its contact address; its licence is LICENSE beside it\n${without}` : text]; });
  for (const [f, text] of texts) { fs.writeFileSync(at(`${m.folder}/${f}`), text); m.files[f].sha256 = sha256(text); }
  m.version = named.devDependencies[name] = version;
  fs.writeFileSync(at('sources.json'), `${JSON.stringify(made, null, 2)}\n`); fs.writeFileSync(at('package.json'), `${JSON.stringify(named, null, 2)}\n`);
  return `${name} ${version}`;
}
/* The file's text, from the published files kept in vendor/. */
export const platformFieldsJson = (vendor = VENDOR) => {
  const { read, version } = vendored(vendor), spec = yamlOf(read('figma-rest-api-spec/openapi.yaml'));
  const { rest, members } = platformFieldsFrom(spec, read('webref-idl/dom.idl'), Object.keys(readJson(path.join(HERE, 'figma-nodes.json')).types));
  return `{\n"source": "coverage.mjs --fields-from: rest, figma/rest-api-spec openapi.yaml, each node type's fields and the words of one that takes only words; dom, @webref/idl dom.idl, the attributes and methods of Node; both kept in vendor/",\n"heldBy": ${JSON.stringify('tools/component-contract/test-coverage.mjs "platform-fields.json is what the published files say"')},\n"rest": { "version": ${JSON.stringify(spec.info.version)}, "types": {\n${Object.entries(rest).map(([t, f]) => `${JSON.stringify(t)}: ${JSON.stringify(f)}`).join(',\n')}\n} },\n"dom": { "version": ${JSON.stringify(version('@webref/idl'))}, "members": ${JSON.stringify(members)} }\n}\n`;
};

/* Every cell, from the general sources: Map `<leg>:<id>` → { family, leg, id }. */
export function cells(root = ROOT) {
  const out = new Map();
  const add = (family, leg, id) => out.set(`${leg}:${id}`, { family, leg, id });
  for (const c of readJson(path.join(root, 'tools/component-contract/capabilities.json')))
    for (const leg of CAPABILITY_LEGS)
      if (!(CODE_LEGS.includes(leg) && !owesCode(c, leg)) && !(FIGMA_LEGS.includes(leg) && !sidesOf(c).figma)) add('capability', leg, c.id);
  for (const p of readJson(path.join(root, 'tools/component-contract/css-properties.json')).properties) add('css', 'probe', p);
  for (const k of Object.keys(componentBlocks(root))) add('kb-kind', 'markup', k);
  for (const g of STARTS) for (const a of changesOf(g)) add('scenario', g, a);
  for (const [g, ids] of Object.entries(SCENARIO_ROWS)) for (const id of ids) if (g !== 'editor') add('scenario', g, id);
  for (const id of new Set([...SCENARIO_ROWS.editor, ...editorRows(root)])) add('scenario', 'editor', id);
  // (a citation-only line, `kind: cite`, states no fact: no cell)
  for (const f of factIds(root)) if (f.id && f.kind !== 'cite') { add('kb-fact', 'kb', f.id); out.get(`kb:${f.id}`).spec = f.spec; }
  return out;
}

/* The tags of one file's text: [{ file, line, legs, ids }]. */
export function tagsIn(text, file) {
  const out = [];
  text.split('\n').forEach((l, i) => { const m = l.match(TAG); if (m) out.push({ file, line: i + 1, legs: m[1].split(','), ids: m[2].trim().split(/\s+/) }); });
  return out;
}

/* Every tracked test file's tags (a test is a file named test-*.js, .mjs or .cjs): a scratch file nobody committed
   cannot turn the check green. */
export function readTags(root = ROOT) {
  const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
    .split('\n').filter((f) => /(^|\/)test-[^/]*\.(m?js|cjs)$/.test(f) && fs.existsSync(path.join(root, f)));
  return files.flatMap((f) => tagsIn(fs.readFileSync(path.join(root, f), 'utf8'), f));
}

/* What a scenario cell's four name, resolved in the tree: the problems, none when each is there. */
const RULE = /^([a-z]+-standard) (?:§D (\d+)|§C ([A-F])|rule (\d+))$/;
/* A name is a test's only where it stands in the opening of an ok(, test( or it( call: a comment that says it, or a string
   elsewhere, is no test. */
export const inCall = (body, name) => body.split('\n').some((l) => { const i = l.indexOf(name); return i >= 0 && !/^\s*\/\//.test(l) && /(?:^|[^\w.$])(?:ok|test|it)\(\s*['"`][^'"`]*$/.test(l.slice(0, i)); });
export function scenarioProblems(e, root, tracked, start = null) {
  const out = [], text = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return null; } };
  for (const f of ['rule', 'test', 'measure', 'enforcer']) if (!(typeof e[f] === 'string' && e[f].trim())) out.push(`${f} is missing`);
  if (start && !(Array.isArray(e.reaches) && e.reaches.length && e.reaches.every((x) => STARTS.includes(x) && x !== start))) out.push(`reaches names none, or no side, of ${STARTS.filter((x) => x !== start).join(' and ')}: what the test follows the change to`);
  if (typeof e.rule === 'string' && e.rule.trim()) {
    const m = e.rule.match(RULE), doc = m && text(`standards/${m[1]}.md`);
    if (!m) out.push(`rule "${e.rule}" is no handle (<standard> §D <n>, §C <letter> or rule <n>)`);
    else if (doc === null) out.push(`rule "${e.rule}": no standard ${m[1]}`);
    else if (!new RegExp(m[2] ? `^### ${m[2]} · ` : m[3] ? `^### ${m[3]} — ` : `^${m[4]}\\. \\*\\*`, 'm').test(doc)) out.push(`rule "${e.rule}": ${m[1]} has no such handle`);
  }
  if (typeof e.test === 'string' && e.test.trim()) {
    const m = e.test.match(/^(\S+) "(.+)"$/), body = m && text(m[1]);
    if (!m) out.push(`test "${e.test}" is no <test file> "<assert name>"`);
    else if (!/(^|\/)test-[^/]*\.(m?js|cjs)$/.test(m[1]) || !/^tools\//.test(m[1]) || body === null || !tracked.has(m[1])) out.push(`test file ${m[1]} is no tracked test file under tools/`);
    else if (!inCall(body, m[2])) out.push(`test "${m[2]}" is not the name of an ok(, test( or it( call in ${m[1]}`);
  }
  if (typeof e.measure === 'string' && e.measure.trim()) {
    const m = e.measure.match(/^node (\S+\.(?:m?js|cjs))(?: .*)?$/), file = m && m[1], body = file && text(file);
    if (!m || !/^tools\//.test(m[1])) out.push(`measure "${e.measure}" is no node tools/<tool> command`);
    else if (body === null) out.push(`measure: ${file} is not there`);
    else {
      for (const flag of e.measure.match(/(?<=\s)--[\w-]+/g) || []) if (!body.includes(flag)) out.push(`measure: ${file} has no ${flag}`);
      if (/<[a-z-]+>/.test(e.measure)) out.push('measure names a placeholder: a fixed project or fixture, so the number repeats');
      if (!/ --count\b/.test(e.measure)) out.push('measure is no count: it takes --count, which prints a number');
    }
  }
  if (typeof e.enforcer === 'string' && e.enforcer.trim()) {
    const m = e.enforcer.match(/^(?:check:(s_\w+)|check:suite (\S+)|gate:(\w+))$/);
    if (!m) out.push(`enforcer "${e.enforcer}" is no check:<s_step>, check:suite <test file> or gate:<name>`);
    else if (m[1]) { const b = text(['bin', 'check'].join('/')); if (b === null || !new RegExp(`^${m[1]}\\(\\)`, 'm').test(b)) out.push(`enforcer: bin/check has no step ${m[1]}`); }
    else if (m[2]) { const b = text(['bin', 'check'].join('/')); if (b === null || !b.split('\n').some((l) => l.split(/\s+/)[0] === m[2])) out.push(`enforcer: bin/check lists no suite ${m[2]}`); }
    else { const g = text(['tools', 'claude-hooks', 'gates.mjs'].join('/')); if (g === null || !new RegExp(`\\b${m[3]}\\b`).test(g)) out.push(`enforcer: the hooks' gates.mjs has no ${m[3]}`); }
  }
  return out;
}

/* Each cell classified: { rows: [{ family, leg, covered, waived, unclassified, cells }], unclassified: [key], errors }. */
/* What a spec pointer resolves in: the pinned axe-core's rules and their tags, aria-query's roles, WCAG's criteria. */
export const specSources = () => ({ rules: axeStandards().rules, roles: ariaRoles(), wcag: wcagCriteria() });
/* axe's tag for a WCAG success criterion: wcag:1.4.11 → wcag1411. */
const scTag = (p) => `wcag${p.slice(5).replace(/\./g, '')}`;

export function classify(all, tags, waivers, sources = specSources(), scen = { root: ROOT, entries: {} }) {
  const errors = [], chrome = new Set(), covered = new Set(), waived = new Map(), ran = new Set();
  // (a spec rule a test asserts on, `// covers spec: <pointer> …` (kb-facts.mjs gives the grammar): no cell of its own, it
  // covers every fact that points at it, once. A WCAG criterion is covered only through an axe rule axe tags with it.)
  const pointed = new Set([...all.values()].flatMap((c) => c.spec || []));
  const carries = (rule, p) => ((sources.rules.get(rule.slice(4)) || []).includes(scTag(p)));
  for (const t of tags) if (t.legs.includes('spec')) for (const id of t.ids) {
    const at = `${t.file}:${t.line}: covers spec:${id}`, why = resolves(id, sources);
    if (why) errors.push(`${at}, which ${why}`);
    else if (id.startsWith('wcag:')) errors.push(`${at}: a WCAG criterion is covered through an axe rule tagged with it, never tagged itself`);
    else if (!pointed.has(id) && !(id.startsWith('axe:') && [...pointed].some((p) => p.startsWith('wcag:') && carries(id, p)))) errors.push(`${at}, which no fact points at`);
    else ran.add(id);
  }
  const met = (p) => (p.startsWith('wcag:') ? [...ran].some((r) => r.startsWith('axe:') && carries(r, p)) : ran.has(p));
  for (const [k, c] of all) if (c.spec && c.spec.length && c.spec.every(met)) covered.add(k);
  // (a scenario cell names its four in coverage.json's `scenarios`; a tag cannot cover it)
  const entries = scen.entries || {}, tracked = new Set(Object.keys(entries).length ? execFileSync('git', ['ls-files'], { cwd: scen.root, encoding: 'utf8' }).split('\n') : []);
  for (const k of Object.keys(entries)) if (!(all.has(k) && all.get(k).family === 'scenario')) errors.push(`coverage.json scenarios: ${k} is no scenario cell now: take it out`);
  for (const [k, c] of all) if (c.family === 'scenario' && entries[k]) {
    const why = scenarioProblems(entries[k], scen.root, tracked, STARTS.includes(c.leg) && changesOf(c.leg).includes(c.id) ? c.leg : null);
    if (why.length) for (const w of why) errors.push(`coverage.json scenarios ${k}: ${w}`);
    else {
      // a test that can exit 77 (no Chrome) is a skip there, never a pass: the cell is not covered, it is counted apart
      const file = entries[k].test.match(/^(\S+) /)[1];
      if (/process\.exit\(77\)/.test(fs.readFileSync(path.join(scen.root, file), 'utf8'))) chrome.add(k); else covered.add(k);
    }
  }
  for (const t of tags) for (const leg of t.legs.filter((l) => l !== 'spec')) for (const id of t.ids) {
    const k = `${leg}:${id}`;
    if (all.has(k) && all.get(k).family === 'scenario') errors.push(`${t.file}:${t.line}: covers ${k}, a scenario cell: it names its four in coverage.json's scenarios, no tag covers it`);
    else if (all.has(k)) covered.add(k); else errors.push(`${t.file}:${t.line}: covers ${k}, which is no cell (capabilities.json, css-properties.json or the knowledge base names none)`);
  }
  (waivers || []).forEach((w, i) => {
    const at = `coverage.json waiver ${i + 1}`;
    if (!DATE.test(w.date || '')) errors.push(`${at}: no date (YYYY-MM-DD)`);
    if (!(typeof w.reason === 'string' && w.reason.trim())) errors.push(`${at}: no reason`);
    // (one that names statements and no cell waits for the stage the mission's own `stages` gives them: missionOf)
    else { const no = untimed(w.reason, !!(w.statements || []).length && !(w.cells || []).length); if (no) errors.push(`${at}: its reason ${no}`); }
    for (const k of w.cells || []) {
      if (!all.has(k)) errors.push(`${at}: ${k} is no cell now: take it out`);
      else if (covered.has(k)) errors.push(`${at}: ${k} is covered by ${all.get(k).family === 'scenario' ? 'its four' : 'a test'} now: take it out`);
      else if (waived.has(k)) errors.push(`${at}: ${k} is waived twice (also waiver ${waived.get(k) + 1})`);
      else if (all.get(k).family === 'scenario' && !STAGE.test(w.reason || '')) errors.push(`${at}: ${k} is a scenario cell: its reason names the stage that builds it, as "stage S<n>"`);
      else waived.set(k, i);
    }
  });
  const rows = new Map(), unclassified = [];
  for (const [k, c] of all) {
    const key = `${c.family}\0${c.leg}`;
    const r = rows.get(key) || rows.set(key, { family: c.family, leg: c.leg, covered: 0, waived: 0, unclassified: 0, cells: 0, chrome: 0 }).get(key);
    r.cells++;
    if (covered.has(k)) r.covered++; else if (waived.has(k)) r.waived++; else if (chrome.has(k)) r.chrome++; else { r.unclassified++; unclassified.push(k); }
  }
  return { covered, rows: [...rows.values()], unclassified, errors, chrome: [...chrome].filter((k) => !waived.has(k)) };
}

/* The cells a stage still owes, of every family: those waived under a reason that names it. */
export const waiversFor = (all, waivers, stage) => (waivers || []).filter((w) => [...(w.reason || '').matchAll(STAGES)].some((m) => m[1] === stage)).flatMap((w) => (w.cells || []).filter((k) => all.has(k)));

/* The mission's statements against the scenario rows: { lines, errors, statements, stages, plan }.
   A statement is `tested` where every one of them is covered and no waiver names it, `part` where only some are or a waiver still
   owes it a test, else `no test`: that a test is there, never that the statement is true (status.mjs --exit asks that). Red: a
   statement no covered row and no waiver names, or no stage claims; no `plan`, whose stages these are; a row naming none, but one that only sets the round
   trip up and says why (`setup`); a name there is not; a principle of toolkit-standard §D 0 under no statement and not among
   `rules`, those on how we work, each with why. */
function missionOf({ mission, scenarios = {}, waiting = {}, waivers = [] }, all, covered, root = ROOT) {
  const errors = [], { statements = {}, rules = {}, stages = {} } = mission || {}, rows = new Map(Object.keys(statements).map((id) => [id, new Set()])), owed = new Set();
  if (!rows.size) errors.push('coverage.json: no mission, so no statement for a row to test');
  else if (!says(mission.plan)) errors.push('coverage.json: the mission names no `plan`, so its stages would be read as any plan\'s');
  const name = (at, ids, then) => { for (const id of ids) if (rows.has(id)) then(id); else errors.push(`${at} names statement ${id}, which the mission has not`); };
  const waived = new Set(waivers.flatMap((w) => w.cells || []));
  for (const k of Object.keys(waiting)) if (!waived.has(k) || scenarios[k]) errors.push(`coverage.json waiting: ${k} is no scenario that waits now: take it out`);
  for (const [k, c] of all) if (c.family === 'scenario' && (scenarios[k] || waived.has(k))) {
    const ids = (scenarios[k] ? scenarios[k].statements : waiting[k]) || [], setup = scenarios[k]?.setup;
    if (setup !== undefined && (!says(setup) || ids.length)) errors.push(`coverage.json: ${k} is setup ${ids.length ? 'and names a statement: one or the other' : 'with no why'}`);
    if (!ids.length && setup === undefined) errors.push(`coverage.json: ${k} names no statement of the mission: the one it tests, or would`);
    name(`coverage.json: ${k}`, ids, (id) => rows.get(id).add(k));
  }
  waivers.forEach((w, i) => name(`coverage.json waiver ${i + 1}`, w.statements || [], (id) => owed.add(id)));
  const claimed = new Set();
  for (const [s, ids] of Object.entries(stages)) name(`coverage.json: the mission's stage ${s}`, ids, (id) => claimed.add(id));
  const judged = [...rows].map(([id, ks]) => {
    const s = statements[id], n = [...ks].filter((k) => covered.has(k)).length;
    if (!n && !owed.has(id) && ![...ks].some((k) => waived.has(k))) errors.push(`coverage.json: statement ${id} (${s.says}): no scenario row tests it and no dated waiver names it`);
    if (!claimed.has(id)) errors.push(`coverage.json: statement ${id} (${s.says}): no stage of the mission's \`stages\` claims it, so no exit would ask for it`);
    return { id, says: s.says, agent: s.agent, someoneElse: s.someoneElse, state: !n ? 'no test' : n < ks.size || owed.has(id) ? 'part' : 'tested',
      count: `${n} of ${ks.size} rows` };
  });
  const lines = judged.map((s) => `${s.id} ${pad(s.says, 60)}${pad(s.count, 34)}${s.state}`);
  // (a tree with no standard has no letters, so each one the mission names is said below)
  const letters = fs.existsSync(path.join(root, 'standards/toolkit-standard.md')) ? listOf(root).map((p) => p.id) : [], under = Object.entries(statements).flatMap(([id, s]) => (s.principles || []).map((l) => [l, `statement ${id}`]));
  for (const l of letters) if (!under.some(([u]) => u === l) && !says(rules[l])) errors.push(`coverage.json: principle ${l} is under no statement, nor among the mission's rules with why`);
  for (const [l, at] of [...under, ...Object.keys(rules).map((r) => [r, 'the mission\'s rules'])]) if (!letters.includes(l)) errors.push(`coverage.json: ${at} names principle ${l}, which toolkit-standard §D 0 has not`);
  return { lines, errors, statements: judged, stages, plan: mission?.plan };
}
/* missionOf over the tree at `root`: what a stage's exit reads. Thrown where its coverage.json or a cell's source does not read. */
export function missionAt(root) {
  const held = readJson(path.join(root, 'tools/component-contract/coverage.json')), all = cells(root);
  return missionOf(held, all, classify(all, readTags(root), held.waivers, specSources(), { root, entries: held.scenarios || {} }).covered, root);
}

/* How evenly the three starts are tested, as items a count reads: `changes`, each change of each start, bad while no test
   covers it; `sides`, each of those changes to each other side it goes to (both; the one it names, for one carried to a
   side), bad while no test follows it there. */
export function startItems(covered, entries) {
  const file = 'tools/component-contract/coverage.json', to = (s, id) => STARTS.filter((o) => o !== s && (!CARRIED.some((a) => OUTPUTS.some((x) => id === `${a}-${x}`)) || id.endsWith(`-${o}`)));
  return {
    changes: STARTS.flatMap((s) => changesOf(s).map((id) => ({ file, what: `${s}:${id}`, text: `"${s}:${id}"`, bad: +!covered.has(`${s}:${id}`) }))),
    sides: STARTS.flatMap((s) => changesOf(s).flatMap((id) => to(s, id).map((o) => ({ file, what: `${s}:${id} to ${o}`, bad: +!(covered.has(`${s}:${id}`) && entries[`${s}:${id}`]?.reaches?.includes(o)) })))),
  };
}

/* Each feature of Figma or CSS on each tool it crosses, as items a count reads: bad while no test asserts on it there. */
export const featureItems = (covered, all) => [...all].filter(([, c]) => c.family === 'capability')
  .map(([k, c]) => ({ file: 'tools/component-contract/capabilities.json', what: k, text: `"${c.id}"`, bad: +!covered.has(k) }));

/* Each side a feature states, Figma's and CSS's, as items a count reads: bad while its entry (`source`, `cssSource`) gives
   no page of the one who defines that side, or its note says that side is unverified, or says "unverified"
   once more of no side by name. The page's site is read, not the page: whether it states the fact is not seen here. */
const DEFINES = { figma: /https:\/\/(developers|help)\.figma\.com\//, css: /https:\/\/(www\.w3\.org|drafts\.csswg\.org|developer\.mozilla\.org)\// };
export const sourceItems = (entries) => entries.flatMap((c) => Object.keys(DEFINES).filter((side) => sidesOf(c)[side] || (side === 'css' && unstatable(c)))
  .map((side) => {
    const note = c.note || '', unnamed = note.replace(/(css|figma) side unverified/gi, '');
    return { file: 'tools/component-contract/capabilities.json', what: `${c.id} ${side}`, text: `"${c.id}"`,
      bad: +(!DEFINES[side].test(`${c.source || ''} ${c.cssSource || ''}`) || /unverified/i.test(unnamed) || new RegExp(`${side} side unverified`, 'i').test(note)) };
  }));

/* The file's text, from the same data. */
export const cssValuesJson = (data, version, wide) => {
  const v = cssValuesFrom(data), lines = (o) => Object.entries(o).map(([k, w]) => `${JSON.stringify(k)}: ${JSON.stringify(w)}`).join(',\n');
  return `{\n"source": ${JSON.stringify(`mdn-data ${version} css/: each standard property's words and types, its syntax followed through syntaxes.json; color, the words of a colour's own syntax; experimental, the same of each property it marks so; the standard selectors, at-rules, functions and units`)},\n"heldBy": ${JSON.stringify('tools/component-contract/test-coverage.mjs "css-values.json is what mdn-data says"')},\n"version": ${JSON.stringify(version)},\n"wide": ${JSON.stringify(wide)},\n"color": ${JSON.stringify(v.color)},\n"properties": {\n${lines(v.properties)}\n},\n"experimental": {\n${lines(v.experimental)}\n},\n${['selectors', 'atRules', 'functions', 'units'].map((k) => `"${k}": ${JSON.stringify(v[k])}`).join(',\n')}\n}\n`;
};
/* Both CSS files' text, by name, from the mdn-data kept in vendor/. */
export function cssFiles(vendor = VENDOR) {
  const from = vendored(vendor), version = from.version('mdn-data'), of = (n) => JSON.parse(from.read(`mdn-data/css/${n}.json`));
  const p = of('properties'), properties = Object.keys(p).filter((k) => !k.startsWith('-') && p[k].status === 'standard').sort(), wide = p.all.syntax.split('|').map((k) => k.trim());
  if (!wide.every((k) => /^[a-z-]+$/.test(k))) throw new Error(`the syntax of all is no list of keywords: ${p.all.syntax}`);
  const initial = Object.fromEntries(properties.filter((k) => typeof p[k].initial === 'string').map((k) => [k, p[k].initial]));
  return {
    'css-properties.json': JSON.stringify({ source: `mdn-data ${version} css/properties.json: every property whose status is standard, unprefixed; wide, the words every property takes: the syntax of \`all\`, which takes them alone; initial, each longhand's initial value`, heldBy: 'tools/component-contract/test-coverage.mjs "css-properties.json is what mdn-data says"', wide, properties, initial }, null, 1) + '\n',
    'css-values.json': cssValuesJson({ properties: p, syntaxes: of('syntaxes'), selectors: of('selectors'), atRules: of('at-rules'), functions: of('functions'), units: of('units') }, version, wide),
  };
}
const pad = (s, n) => String(s).padEnd(n);
export function table({ rows }) {
  const lines = [`${pad('family', 11)}${pad('leg', 11)}${pad('covered', 9)}${pad('waived', 8)}${pad('unclassified', 14)}${pad('cells', 7)}needs-chrome`];
  const sum = (rs, f) => rs.reduce((a, r) => a + r[f], 0);
  for (const fam of [...new Set(rows.map((r) => r.family))]) {
    const rs = rows.filter((r) => r.family === fam);
    for (const r of rs) lines.push(`${pad(r.family, 11)}${pad(r.leg, 11)}${pad(r.covered, 9)}${pad(r.waived, 8)}${pad(r.unclassified, 14)}${pad(r.cells, 7)}${r.chrome}`);
    if (rs.length > 1) lines.push(`${pad(fam, 11)}${pad('all', 11)}${pad(sum(rs, 'covered'), 9)}${pad(sum(rs, 'waived'), 8)}${pad(sum(rs, 'unclassified'), 14)}${pad(sum(rs, 'cells'), 7)}${sum(rs, 'chrome')}`);
  }
  return lines.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--vendor-from') { console.log(`${vendorFrom(path.resolve(argv[1] || '.'))} put in vendor/; make the lists again: --css-from, --fields-from`); process.exit(0); }
  if (argv[0] === '--fields-from' || argv[0] === '--css-from') {
    for (const [name, text] of Object.entries(argv[0] === '--css-from' ? cssFiles() : { 'platform-fields.json': platformFieldsJson() })) { fs.writeFileSync(path.join(HERE, name), text); console.log(`${name} written from vendor/`); }
    process.exit(0);
  }
  const at = argv.indexOf('--stage'), stage = at >= 0 ? argv[at + 1] : null;
  if (at >= 0 && !/^S\d+[a-z]?$/.test(stage || '')) { console.error('--stage S<n>[a-z], e.g. S4b'); process.exit(2); }
  const root = counting(argv) ? countRoot(ROOT, argv) : ROOT, asked = counting(argv) ? argv[argv.indexOf('--count') + 1] : null;
  if (counting(argv) && !['changes', 'sides', 'features', 'sources', 'prose'].includes(asked)) { console.error('--count changes|sides|features|sources|prose'); process.exit(2); }
  const unknown = argv.filter((a, i) => !['--check', '--stage'].includes(a) && !(at >= 0 && i === at + 1) && !(asked && ['--count', asked, '--items', '--root', argv[argv.indexOf('--root') + 1]].includes(a)));
  if (unknown.length) { console.error(`no such option: ${unknown.join(' ')}; coverage.mjs [--check | --stage S<n> | --count changes|sides|features|sources|prose]`); process.exit(2); }
  const caps = readJson(path.join(root, 'tools/component-contract/capabilities.json'));
  if (asked === 'prose') { await sayCount(proseItems(caps), argv); process.exit(0); }
  let waivers, scenarios, waiting, mission;
  try { ({ waivers, scenarios, waiting, mission } = readJson(path.join(root, 'tools/component-contract/coverage.json'))); } catch (e) { console[asked ? 'error' : 'log'](`error: coverage.json: ${e.message}`); process.exit(1); }
  if (stage) {
    const left = waiversFor(cells(), waivers, stage);
    const result = classify(cells(), readTags(), waivers, specSources(), { root: ROOT, entries: scenarios || {} });
    console.log(left.length ? `${stage}: ${left.length} cells still waived for it: ${left.join(' ')}` : `${stage}: no cell is waived for it`);
    for (const e of result.errors) console.log(`error: ${e}`);
    process.exit(left.length || result.errors.length ? 1 : 0);
  }
  const all = cells(root), result = classify(all, readTags(root), waivers, specSources(), { root, entries: scenarios || {} });
  // (a tree with no feature in data form needs no list to hold it to)
  const lists = caps.some(isData) ? factLists(root) : {};
  for (const c of caps.filter(isData)) result.errors.push(...wrongIn(c, lists));
  // (an entry in error covers nothing, so it counts as bad and is said; --check is what refuses it)
  if (asked) {
    if (result.errors.length) { for (const e of result.errors) console.error(`error: ${e}`); }
    await sayCount(asked === 'sources' ? sourceItems(caps) : asked === 'features' ? featureItems(result.covered, all) : startItems(result.covered, scenarios || {})[asked], argv);
    process.exit(0);
  }
  const held = missionOf({ mission, scenarios, waiting, waivers }, all, result.covered, root);
  result.errors.push(...held.errors);
  console.log(table(result));
  console.log(`\nthe mission's statements: the scenario rows with a test, of those naming each (that a test is there, not that it is true)\n${held.lines.join('\n')}\n`);
  // (that it only falls is principles.mjs --check's, which holds this count's items to the base's)
  console.log(`${caps.filter((c) => !isData(c)).length} of ${caps.length} still in prose`);
  { const own = codeOnly(caps, lists); if (own.length) console.log(`contract fields only a contract from code or by hand holds, read by css.mjs and never written by derive.cjs: ${own.join(', ')}`); }
  for (const e of result.errors) console.log(`error: ${e}`);
  if (result.unclassified.length) console.log(`unclassified ${result.unclassified.length}: ${result.unclassified.slice(0, 20).join(' ')}${result.unclassified.length > 20 ? ' …' : ''} (tag the test that asserts on it, or waive it in coverage.json with a date and a reason)`);
  if (result.chrome.length) console.log(`needs Chrome ${result.chrome.length}: ${result.chrome.join(' ')} (its test can skip here, so it is not covered: point it at a test that always runs, or waive it)`);
  if (argv.includes('--check') && (result.errors.length || result.unclassified.length || result.chrome.length)) process.exit(1);
}
