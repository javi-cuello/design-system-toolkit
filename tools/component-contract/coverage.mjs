#!/usr/bin/env node
/*
 * tools/component-contract/coverage.mjs — what the round trip's tests cover, counted from the sources that define the
 * whole space, never from the projects met, and the guard that no cell of it goes unclassified (toolkit-standard §D 10).
 *
 * The cells, each a leg and an id:
 *   capability  capabilities.json's ids × the legs a capability crosses: walk, derive, to-figma, oracle, to-code,
 *               from-code, parity (a figma-only one takes no code leg, a css-only one no Figma leg)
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
 *
 *   node tools/component-contract/coverage.mjs           covered, waived and unclassified cells per family and leg
 *   node tools/component-contract/coverage.mjs --check   also exit 1 on an unclassified cell, a tag or waiver naming no
 *                                                        cell, a waiver with no date or reason, a cell tagged and waived
 *   node tools/component-contract/coverage.mjs --stage S4b   exit 1 while a cell is still waived for that stage: the stage's exit
 *   node tools/component-contract/coverage.mjs --count changes|sides [--root <dir>]   how evenly the three starts are tested
 *                                                        (startItems, tools/shared/count.mjs): changes with no test in one
 *                                                        start; starts whose change no test follows to one of the others
 *   node tools/component-contract/coverage.mjs --count features [--root <dir>]   each feature of Figma or CSS with no test on a tool it crosses
 *   node tools/component-contract/coverage.mjs --count sources [--root <dir>]   each feature's side with no official page saying it
 *   node tools/component-contract/coverage.mjs --count prose [--root <dir>]   the features whose Figma and CSS sides are still
 *                                                        prose, not data the published lists can be asked about (wrongIn)
 *   node tools/component-contract/coverage.mjs --css-from <mdn-data css/properties.json> <version>
 *                                                        css-properties.json and css-values.json made again, by hand, from a
 *                                                        new mdn-data (its other files are read beside the one named)
 *   node tools/component-contract/coverage.mjs --fields-from <rest-api-spec dist/api_types.ts> <version> <@webref/idl dom.idl> <version>
 *                                                        platform-fields.json made again, by hand, from both
 *   node tools/component-contract/coverage.mjs --contract-fields   contract-fields.json made again, from what derive.cjs
 *                                                        writes over its own cases (test-coverage.mjs holds the file to it)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { componentBlocks, factIds, resolves, ariaRoles, wcagCriteria } from '../shared/kb-facts.mjs';
import { isElement, isAttribute } from '../shared/web-names.mjs';
import { axeStandards } from '../ui-check/axe-standards.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// (TOOLKIT_COVERAGE_ROOT: a test's fixture toolkit in place of this one)
const ROOT = process.env.TOOLKIT_COVERAGE_ROOT || path.resolve(HERE, '../..');
export const CAPABILITY_LEGS = ['walk', 'derive', 'to-figma', 'oracle', 'to-code', 'from-code', 'parity'];
const CODE_LEGS = ['to-code', 'from-code', 'parity'], FIGMA_LEGS = ['walk', 'derive', 'to-figma'];
export const TAG = /^\s*\/\/ covers ([a-z-]+(?:,[a-z-]+)*): (\S.*)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
// (the files this code reads for an enforcer, bin/check and the hooks' gates, are joined from parts: bin/get follows a path it can read in code, and would take the claude hooks and the checks with every skill that holds this file. coverage.json is data bin/get never reads (it follows code files only; `bin/get --list tools/component-contract` is the same with its paths whole), so the paths it names are written whole, from the repo root)
// (a scenario waiver names its stage as "stage S4b", never a bare token a first match could guess at)
const STAGE = /\bstage (S\d+[a-z]?)\b/;

/* The scenario matrix. Work starts in Figma, the contract or code alike: every change is listed here once, for all three;
   one that moves or removes a component (CARRIED) is also a row per output that is not the start, whose old files or
   layers must not stay. The rest are the rows the matrix names besides, which are no change of a component. */
export const STARTS = ['figma', 'contract', 'code'];
export const OUTPUTS = ['figma', 'code'];
export const ACTIONS = ['create', 'change', 'add-variant', 'remove-variant', 'add-prop', 'remove-prop', 'rename', 'delete'];
export const CARRIED = ['rename', 'delete'];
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

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

/* A feature is data, `{ id, family, figma: [{ on, field }], css: [{ property }|{ selector }|{ atRule }|{ function }|{ unit }|{ element }|
   { attribute }|{ dom }|{ experimental }],
   contract: [{ at, field }], rows: [[figma, contract, css]], source, cssSource, note }`, or still prose (`figma` and `css` strings, with a
   `relation`). `on` is a node type or a value object (figma-nodes.json), or with `api: 'rest'` a node type of the REST
   API's, for a field the plugin has not (platform-fields.json); `experimental` is a property mdn-data marks so, `dom` a member of
   the DOM's Node, for what the document holds and no property says (its text, its children in order); `at` where in the contract
   (contract-fields.json: `part`, a path of keys under one, `prop`, `variant`, `contract`); an empty side is one it does not have. `doubt`, where
   there is one, says why a browser may not take the CSS word (rules-paint.mjs blendDoubt); the note is for a reader, no code reads it. */
export const isData = (c) => Array.isArray(c.figma) || Array.isArray(c.css);
export const sidesOf = (c) => (isData(c) ? { figma: !!c.figma?.length, css: !!c.css?.length } : { figma: c.relation !== 'css-only', css: c.relation !== 'figma-only' });
export const proseItems = (caps) => caps.map((c) => ({ file: 'tools/component-contract/capabilities.json', what: c.id, text: `"${c.id}"`, bad: +!isData(c) }));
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

/* platform-fields.json, from two published type files. REST's (figma/rest-api-spec, dist/api_types.ts): each of `types`
   by its `type` word, its own fields and those of the types it is joined to (`&`), with the words of a field that takes
   only words, else null. The DOM's (@webref/idl, dom.idl): the attributes and methods of the interface Node. */
export function platformFieldsFrom(ts, idl, types) {
  const bare = ts.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  const text = Object.fromEntries([...bare.matchAll(/^export type (\w+) =([\s\S]*?)(?=^export |(?![\s\S]))/gm)].map(([, n, t]) => [n, t]));
  // (what stands outside a type's braces is what it is joined to; a field starts a line one brace in)
  const split = (t) => { let depth = 0, outside = '', inside = ''; for (const ch of t) { if (ch === '}') depth--; if (depth) inside += depth > 1 && ch === '\n' ? ' ' : ch; else outside += ch; if (ch === '{') depth++; } return { outside, inside }; };
  const wordsOf = (t, seen = []) => { const all = t.split('|').map((x) => x.trim()).filter(Boolean).map((x) => /^'([^']*)'$/.exec(x)?.slice(1) || (/^\w+$/.test(x) && text[x] && !seen.includes(x) ? wordsOf(text[x], [...seen, x]) : null)); return all.length && all.every(Boolean) ? all.flat() : null; };
  const fieldsOf = (n, seen = new Set()) => {
    if (seen.has(n) || !text[n]) return {};
    seen.add(n);
    const { outside, inside } = split(text[n]);
    if (outside.includes('|')) return {};
    const own = Object.fromEntries([...inside.matchAll(/^\s*(\w+)\??:([\s\S]*?)(?=^\s*\w+\??:|(?![\s\S]))/gm)].map(([, f, t]) => [f, wordsOf(t)]));
    return Object.assign({}, ...[...outside.matchAll(/\w+/g)].map(([x]) => fieldsOf(x, seen)), own);
  };
  const rest = {};
  for (const n of Object.keys(text)) { const f = fieldsOf(n), [type] = f.type || []; if (f.type?.length === 1 && types.includes(type) && `${n}`.endsWith('Node')) rest[type] = Object.fromEntries(Object.entries(f).sort(([a], [b]) => (a < b ? -1 : 1))); }
  const node = /^interface Node\b[^{]*\{([\s\S]*?)^\};/m.exec(idl)?.[1] || '';
  const members = [...node.replace(/^\s*const .*$/gm, '').matchAll(/^\s*(?:\[[^\]]*\]\s*)?[^;(]*?(\w+)\s*(?:\([^;]*\))?;/gm)].map(([, m]) => m).sort();
  return { rest: Object.fromEntries(Object.entries(rest).sort(([a], [b]) => (a < b ? -1 : 1))), members };
}
/* The file's text, from the same two. */
export const platformFieldsJson = (ts, restVersion, idl, idlVersion, types) => {
  const { rest, members } = platformFieldsFrom(ts, idl, types);
  return `{\n"source": "coverage.mjs --fields-from, by hand: rest, figma/rest-api-spec dist/api_types.ts, each node type's fields and the words of one that takes only words; dom, @webref/idl dom.idl, the attributes and methods of Node",\n"rest": { "version": ${JSON.stringify(restVersion)}, "types": {\n${Object.entries(rest).map(([t, f]) => `${JSON.stringify(t)}: ${JSON.stringify(f)}`).join(',\n')}\n} },\n"dom": { "version": ${JSON.stringify(idlVersion)}, "members": ${JSON.stringify(members)} }\n}\n`;
};

/* Every cell, from the general sources: Map `<leg>:<id>` → { family, leg, id }. */
export function cells(root = ROOT) {
  const out = new Map();
  const add = (family, leg, id) => out.set(`${leg}:${id}`, { family, leg, id });
  for (const c of readJson(path.join(root, 'tools/component-contract/capabilities.json')))
    for (const leg of CAPABILITY_LEGS)
      if (!(CODE_LEGS.includes(leg) && !sidesOf(c).css) && !(FIGMA_LEGS.includes(leg) && !sidesOf(c).figma)) add('capability', leg, c.id);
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
const inCall = (body, name) => body.split('\n').some((l) => { const i = l.indexOf(name); return i >= 0 && !/^\s*\/\//.test(l) && /(?:^|[^\w.$])(?:ok|test|it)\(\s*['"`][^'"`]*$/.test(l.slice(0, i)); });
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

/* The scenario cells a stage still owes: those waived under a reason that names it. */
export const waiversFor = (all, waivers, stage) => (waivers || []).filter((w) => (w.reason || '').match(STAGE)?.[1] === stage).flatMap((w) => (w.cells || []).filter((k) => all.get(k)?.family === 'scenario'));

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
export const sourceItems = (entries) => entries.flatMap((c) => Object.keys(DEFINES).filter((side) => sidesOf(c)[side])
  .map((side) => {
    const note = c.note || '', unnamed = note.replace(/(css|figma) side unverified/gi, '');
    return { file: 'tools/component-contract/capabilities.json', what: `${c.id} ${side}`, text: `"${c.id}"`,
      bad: +(!DEFINES[side].test(`${c.source || ''} ${c.cssSource || ''}`) || /unverified/i.test(unnamed) || new RegExp(`${side} side unverified`, 'i').test(note)) };
  }));

/* The file's text, from the same data. */
export const cssValuesJson = (data, version, wide) => {
  const v = cssValuesFrom(data), lines = (o) => Object.entries(o).map(([k, w]) => `${JSON.stringify(k)}: ${JSON.stringify(w)}`).join(',\n');
  return `{\n"source": ${JSON.stringify(`mdn-data ${version} css/: each standard property's words and types, its syntax followed through syntaxes.json; color, the words of a colour's own syntax; experimental, the same of each property it marks so; the standard selectors, at-rules, functions and units`)},\n"version": ${JSON.stringify(version)},\n"wide": ${JSON.stringify(wide)},\n"color": ${JSON.stringify(v.color)},\n"properties": {\n${lines(v.properties)}\n},\n"experimental": {\n${lines(v.experimental)}\n},\n${['selectors', 'atRules', 'functions', 'units'].map((k) => `"${k}": ${JSON.stringify(v[k])}`).join(',\n')}\n}\n`;
};
/* contract-fields.json's text: the contract's shape is written down nowhere as data, and derive.cjs is what writes it, so
   the fields are the ones it writes over its own cases (test-contract.mjs, watched by fixtures/contract-fields.cjs). A
   field no case shows is not in it, and a red case gives no list. A contract from code or by hand holds fields derive never
   writes: those are `read`, each one css.mjs writes other CSS without, over test-to-code.mjs's cases (the same fixture,
   given derive's list). */
export function contractFieldsJson() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contract-fields-')), out = path.join(dir, 'fields.json');
  const over = (suite, env) => {
    const r = spawnSync(process.execPath, ['-r', path.join(HERE, 'fixtures/contract-fields.cjs'), path.join(HERE, suite)], { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, CONTRACT_FIELDS_OUT: out, ...env } });
    if (r.status !== 0) throw new Error(`${suite} is red, so it says no list: ${`${r.stdout}${r.stderr}`.slice(-600)}`);
    return readJson(out);
  };
  const lines = (o) => Object.entries(o).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n');
  try {
    const fields = over('test-contract.mjs'), read = over('test-to-code.mjs', { CONTRACT_FIELDS_KNOWN: JSON.stringify(fields) });
    return `{\n"source": "by place: fields, what derive.cjs writes over test-contract.mjs's cases; read, what css.mjs writes CSS from besides, over test-to-code.mjs's. coverage.mjs --contract-fields, never by hand",\n"fields": {\n${lines(fields)}\n},\n"read": {\n${lines(read)}\n}\n}\n`;
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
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
  if (argv[0] === '--contract-fields' && argv.length === 1) { fs.writeFileSync(path.join(HERE, 'contract-fields.json'), contractFieldsJson()); process.exit(0); }
  if (argv[0] === '--fields-from') {
    const [, ts, restVersion, idl, idlVersion] = argv;
    if (!idlVersion) { console.error('--fields-from <rest-api-spec dist/api_types.ts> <version> <@webref/idl dom.idl> <version>'); process.exit(2); }
    fs.writeFileSync(path.join(HERE, 'platform-fields.json'), platformFieldsJson(fs.readFileSync(ts, 'utf8'), restVersion, fs.readFileSync(idl, 'utf8'), idlVersion, Object.keys(readJson(path.join(HERE, 'figma-nodes.json')).types)));
    console.log(`platform-fields.json written from rest-api-spec ${restVersion} and @webref/idl ${idlVersion}`);
    process.exit(0);
  }
  if (argv[0] === '--css-from') {
    const [file, version] = argv.slice(1);
    if (!file || !version) { console.error('--css-from <mdn-data css/properties.json> <mdn-data version>'); process.exit(2); }
    const p = readJson(file);
    const properties = Object.keys(p).filter((k) => !k.startsWith('-') && p[k].status === 'standard').sort();
    const wide = p.all.syntax.split('|').map((k) => k.trim());
    if (!wide.every((k) => /^[a-z-]+$/.test(k))) { console.error(`--css-from: the syntax of all is no list of keywords: ${p.all.syntax}`); process.exit(1); }
    fs.writeFileSync(path.join(HERE, 'css-properties.json'), JSON.stringify({ source: `mdn-data ${version} css/properties.json: every property whose status is standard, unprefixed; wide, the words every property takes: the syntax of \`all\`, which takes them alone; initial, each longhand's initial value`, wide, properties, initial: Object.fromEntries(properties.filter((k) => typeof p[k].initial === 'string').map((k) => [k, p[k].initial])) }, null, 1) + '\n');
    const beside = (n) => readJson(path.join(path.dirname(file), `${n}.json`));
    const data = { properties: p, syntaxes: beside('syntaxes'), selectors: beside('selectors'), atRules: beside('at-rules'), functions: beside('functions'), units: beside('units') };
    fs.writeFileSync(path.join(HERE, 'css-values.json'), cssValuesJson(data, version, wide));
    console.log(`css-properties.json and css-values.json: ${properties.length} properties and ${wide.length} CSS-wide keywords from mdn-data ${version}`);
    process.exit(0);
  }
  const at = argv.indexOf('--stage'), stage = at >= 0 ? argv[at + 1] : null;
  if (at >= 0 && !/^S\d+[a-z]?$/.test(stage || '')) { console.error('--stage S<n>[a-z], e.g. S4b'); process.exit(2); }
  const root = counting(argv) ? countRoot(ROOT, argv) : ROOT, asked = counting(argv) ? argv[argv.indexOf('--count') + 1] : null;
  if (counting(argv) && !['changes', 'sides', 'features', 'sources', 'prose'].includes(asked)) { console.error('--count changes|sides|features|sources|prose'); process.exit(2); }
  const unknown = argv.filter((a, i) => !['--check', '--stage'].includes(a) && !(at >= 0 && i === at + 1) && !(asked && ['--count', asked, '--items', '--root', argv[argv.indexOf('--root') + 1]].includes(a)));
  if (unknown.length) { console.error(`no such option: ${unknown.join(' ')}; coverage.mjs [--check | --stage S<n> | --count changes|sides|features|sources|prose]`); process.exit(2); }
  const caps = readJson(path.join(root, 'tools/component-contract/capabilities.json'));
  if (asked === 'prose') { sayCount(proseItems(caps), argv); process.exit(0); }
  let waivers, scenarios;
  try { ({ waivers, scenarios } = readJson(path.join(root, 'tools/component-contract/coverage.json'))); } catch (e) { console[asked ? 'error' : 'log'](`error: coverage.json: ${e.message}`); process.exit(1); }
  if (stage) {
    const left = waiversFor(cells(), waivers, stage);
    const result = classify(cells(), readTags(), waivers, specSources(), { root: ROOT, entries: scenarios || {} });
    console.log(left.length ? `${stage}: ${left.length} scenario cells still waived for it: ${left.join(' ')}` : `${stage}: no scenario cell is waived for it`);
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
    sayCount(asked === 'sources' ? sourceItems(caps) : asked === 'features' ? featureItems(result.covered, all) : startItems(result.covered, scenarios || {})[asked], argv);
    process.exit(0);
  }
  console.log(table(result));
  // (that it only falls is principles.mjs --check's, which holds this count's items to the base's)
  console.log(`${caps.filter((c) => !isData(c)).length} of ${caps.length} still in prose`);
  { const own = codeOnly(caps, lists); if (own.length) console.log(`contract fields only a contract from code or by hand holds, read by css.mjs and never written by derive.cjs: ${own.join(', ')}`); }
  for (const e of result.errors) console.log(`error: ${e}`);
  if (result.unclassified.length) console.log(`unclassified ${result.unclassified.length}: ${result.unclassified.slice(0, 20).join(' ')}${result.unclassified.length > 20 ? ' …' : ''} (tag the test that asserts on it, or waive it in coverage.json with a date and a reason)`);
  if (result.chrome.length) console.log(`needs Chrome ${result.chrome.length}: ${result.chrome.join(' ')} (its test can skip here, so it is not covered: point it at a test that always runs, or waive it)`);
  if (argv.includes('--check') && (result.errors.length || result.unclassified.length || result.chrome.length)) process.exit(1);
}
