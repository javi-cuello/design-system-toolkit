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
 *   scenario    one cell per row of the scenario matrix, by group: start (figma, contract, code) × action (create, change,
 *               add/remove variant, add/remove prop, rename, delete), the concurrent pairs, library update, screens, the source
 *               rulings, and one per contract-editor action (read from tools/contract-editor/serve.mjs's own `action ===`
 *               list, and one per editor module with a test beside it), so a new editor action is a new, unclassified cell
 * A cell is covered where a test file says so on its own line, directly above the assertion on the tool's result for
 * it: `// covers <leg>[,<leg>…]: <id> <id> …` (that the assertion is on the result, never the tool's text, is the
 * review's to judge). A fact that points at the spec rules it restates (kb-facts.mjs, `spec:`) is covered once a test
 * tags each of them, `// covers spec: <pointer> …` (kb-facts.mjs gives the grammar), above an assertion on that rule's result. It is waived where coverage.json lists it under a dated reason. Any other is unclassified.
 *
 *   node tools/component-contract/coverage.mjs           covered, waived and unclassified cells per family and leg
 *   node tools/component-contract/coverage.mjs --check   also exit 1 on an unclassified cell, a tag or waiver naming no
 *                                                        cell, a waiver with no date or reason, a cell tagged and waived
 *   node tools/component-contract/coverage.mjs --stage S4b   exit 1 while a cell is still waived for that stage: the stage's exit
 *   node tools/component-contract/coverage.mjs --css-from <mdn-data css/properties.json> <version>
 *                                                        css-properties.json made again, by hand, from a new mdn-data
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { componentBlocks, factIds, resolves, ariaRoles, wcagCriteria } from '../shared/kb-facts.mjs';
import { axeStandards } from '../ui-check/axe-standards.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// (TOOLKIT_COVERAGE_ROOT: a test's fixture toolkit in place of this one)
const ROOT = process.env.TOOLKIT_COVERAGE_ROOT || path.resolve(HERE, '../..');
export const CAPABILITY_LEGS = ['walk', 'derive', 'to-figma', 'oracle', 'to-code', 'from-code', 'parity'];
const CODE_LEGS = ['to-code', 'from-code', 'parity'], FIGMA_LEGS = ['walk', 'derive', 'to-figma'];
export const TAG = /^\s*\/\/ covers ([a-z-]+(?:,[a-z-]+)*): (\S.*)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const STAGE = /\bS\d+[a-z]?\b/;

/* The scenario matrix. Start × action is the cross product; the rest are the rows the matrix names besides. */
export const STARTS = ['figma', 'contract', 'code'];
export const ACTIONS = ['create', 'change', 'add-variant', 'remove-variant', 'add-prop', 'remove-prop', 'rename', 'delete'];
export const SCENARIO_ROWS = {
  figma: ['rename-code', 'delete-code'],
  concurrent: ['draft-official', 'draft-library', 'figma-code', 'contract-code'],
  library: ['update'],
  screens: ['measured', 'reached'],
  source: ['default-contract', 'figma-ruling', 'no-contract-folder', 'no-library', 'switch-contract', 'switch-figma'],
  editor: ['source-default', 'rename', 'delete'],
};
/* The contract editor's rows: each action its server answers (serve.mjs, `action === '<name>'`), and each module beside it that has
   a test of its own (props, variants, anatomy): a new one is a new cell. */
export function editorRows(root = ROOT) {
  const dir = path.join(root, 'tools/contract-editor');
  const rows = new Set();
  try {
    for (const m of fs.readFileSync(path.join(dir, 'serve.mjs'), 'utf8').matchAll(/action === '([a-z-]+)'/g)) rows.add(m[1]);
    for (const f of fs.readdirSync(dir)) { const m = f.match(/^([a-z]+)\.mjs$/); if (m && m[1] !== 'serve' && fs.existsSync(path.join(dir, `test-${m[1]}.mjs`))) rows.add(`edit-${m[1]}`); }
  } catch { /* no editor here */ }
  return [...rows];
}

const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));

/* Every cell, from the general sources: Map `<leg>:<id>` → { family, leg, id }. */
export function cells(root = ROOT) {
  const out = new Map();
  const add = (family, leg, id) => out.set(`${leg}:${id}`, { family, leg, id });
  for (const c of readJson(path.join(root, 'tools/component-contract/capabilities.json')))
    for (const leg of CAPABILITY_LEGS)
      if (!(c.relation === 'figma-only' && CODE_LEGS.includes(leg)) && !(c.relation === 'css-only' && FIGMA_LEGS.includes(leg))) add('capability', leg, c.id);
  for (const p of readJson(path.join(root, 'tools/component-contract/css-properties.json')).properties) add('css', 'probe', p);
  for (const k of Object.keys(componentBlocks(root))) add('kb-kind', 'markup', k);
  for (const g of STARTS) for (const a of ACTIONS) add('scenario', g, a);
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
export function scenarioProblems(e, root, tracked) {
  const out = [], text = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return null; } };
  for (const f of ['rule', 'test', 'measure', 'enforcer']) if (!(typeof e[f] === 'string' && e[f].trim())) out.push(`${f} is missing`);
  if (typeof e.rule === 'string' && e.rule.trim()) {
    const m = e.rule.match(RULE), doc = m && text(`standards/${m[1]}.md`);
    if (!m) out.push(`rule "${e.rule}" is no handle (<standard> §D <n>, §C <letter> or rule <n>)`);
    else if (doc === null) out.push(`rule "${e.rule}": no standard ${m[1]}`);
    else if (!new RegExp(m[2] ? `^### ${m[2]} · ` : m[3] ? `^### ${m[3]} — ` : `^${m[4]}\\. \\*\\*`, 'm').test(doc)) out.push(`rule "${e.rule}": ${m[1]} has no such handle`);
  }
  if (typeof e.test === 'string' && e.test.trim()) {
    const m = e.test.match(/^(\S+) "(.+)"$/), body = m && text(m[1]);
    if (!m) out.push(`test "${e.test}" is no <test file> "<assert name>"`);
    else if (!/(^|\/)test-[^/]*\.(m?js|cjs)$/.test(m[1]) || body === null || !tracked.has(m[1])) out.push(`test file ${m[1]} is no tracked test file`);
    else if (!body.includes(m[2])) out.push(`test "${m[2]}" is not in ${m[1]}`);
  }
  if (typeof e.measure === 'string' && e.measure.trim()) {
    const m = e.measure.match(/^(?:node (tools\/\S+\.(?:m?js|cjs))|(bin\/[\w.-]+))(?: .*)?$/), file = m && (m[1] || m[2]), body = file && text(file);
    if (!m) out.push(`measure "${e.measure}" is no node <tool> or bin/<file> command`);
    else if (body === null) out.push(`measure: ${file} is not there`);
    else for (const flag of e.measure.match(/(?<=\s)--[\w-]+/g) || []) if (!body.includes(flag)) out.push(`measure: ${file} has no ${flag}`);
  }
  if (typeof e.enforcer === 'string' && e.enforcer.trim()) {
    const m = e.enforcer.match(/^(?:check:(s_\w+)|check:suite (\S+)|gate:(\w+))$/);
    if (!m) out.push(`enforcer "${e.enforcer}" is no check:<s_step>, check:suite <test file> or gate:<name>`);
    else if (m[1]) { const b = text('bin/check'); if (b === null || !new RegExp(`^${m[1]}\\(\\)`, 'm').test(b)) out.push(`enforcer: bin/check has no step ${m[1]}`); }
    else if (m[2]) { const b = text('bin/check'); if (b === null || !b.split('\n').some((l) => l.split(/\s+/)[0] === m[2])) out.push(`enforcer: bin/check lists no suite ${m[2]}`); }
    else { const g = text('tools/claude-hooks/gates.mjs'); if (g === null || !new RegExp(`\\b${m[3]}\\b`).test(g)) out.push(`enforcer: gates.mjs has no ${m[3]}`); }
  }
  return out;
}

/* Each cell classified: { rows: [{ family, leg, covered, waived, unclassified, cells }], unclassified: [key], errors }. */
/* What a spec pointer resolves in: the pinned axe-core's rules and their tags, aria-query's roles, WCAG's criteria. */
export const specSources = () => ({ rules: axeStandards().rules, roles: ariaRoles(), wcag: wcagCriteria() });
/* axe's tag for a WCAG success criterion: wcag:1.4.11 → wcag1411. */
const scTag = (p) => `wcag${p.slice(5).replace(/\./g, '')}`;

export function classify(all, tags, waivers, sources = specSources(), scen = { root: ROOT, entries: {} }) {
  const errors = [], covered = new Set(), waived = new Map(), ran = new Set();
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
    const why = scenarioProblems(entries[k], scen.root, tracked);
    if (why.length) for (const w of why) errors.push(`coverage.json scenarios ${k}: ${w}`); else covered.add(k);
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
      else if (all.get(k).family === 'scenario' && !STAGE.test(w.reason || '')) errors.push(`${at}: ${k} is a scenario cell: its reason names the stage that builds it (S<n>)`);
      else waived.set(k, i);
    }
  });
  const rows = new Map(), unclassified = [];
  for (const [k, c] of all) {
    const key = `${c.family}\0${c.leg}`;
    const r = rows.get(key) || rows.set(key, { family: c.family, leg: c.leg, covered: 0, waived: 0, unclassified: 0, cells: 0 }).get(key);
    r.cells++;
    if (covered.has(k)) r.covered++; else if (waived.has(k)) r.waived++; else { r.unclassified++; unclassified.push(k); }
  }
  return { rows: [...rows.values()], unclassified, errors };
}

/* The scenario cells a stage still owes: those waived under a reason that names it. */
export const waiversFor = (all, waivers, stage) => (waivers || []).filter((w) => (w.reason || '').match(STAGE)?.[0] === stage).flatMap((w) => (w.cells || []).filter((k) => all.get(k)?.family === 'scenario'));

const pad = (s, n) => String(s).padEnd(n);
export function table({ rows }) {
  const lines = [`${pad('family', 11)}${pad('leg', 11)}${pad('covered', 9)}${pad('waived', 8)}${pad('unclassified', 14)}cells`];
  const sum = (rs, f) => rs.reduce((a, r) => a + r[f], 0);
  for (const fam of [...new Set(rows.map((r) => r.family))]) {
    const rs = rows.filter((r) => r.family === fam);
    for (const r of rs) lines.push(`${pad(r.family, 11)}${pad(r.leg, 11)}${pad(r.covered, 9)}${pad(r.waived, 8)}${pad(r.unclassified, 14)}${r.cells}`);
    if (rs.length > 1) lines.push(`${pad(fam, 11)}${pad('all', 11)}${pad(sum(rs, 'covered'), 9)}${pad(sum(rs, 'waived'), 8)}${pad(sum(rs, 'unclassified'), 14)}${sum(rs, 'cells')}`);
  }
  return lines.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--css-from') {
    const [file, version] = argv.slice(1);
    if (!file || !version) { console.error('--css-from <mdn-data css/properties.json> <mdn-data version>'); process.exit(2); }
    const p = readJson(file);
    const properties = Object.keys(p).filter((k) => !k.startsWith('-') && p[k].status === 'standard').sort();
    fs.writeFileSync(path.join(HERE, 'css-properties.json'), JSON.stringify({ source: `mdn-data ${version} css/properties.json: every property whose status is standard, unprefixed`, properties }, null, 1) + '\n');
    console.log(`css-properties.json: ${properties.length} properties from mdn-data ${version}`);
    process.exit(0);
  }
  const at = argv.indexOf('--stage'), stage = at >= 0 ? argv[at + 1] : null;
  if (at >= 0 && !/^S\d+[a-z]?$/.test(stage || '')) { console.error('--stage S<n>[a-z], e.g. S4b'); process.exit(2); }
  const unknown = argv.filter((a, i) => a !== '--check' && a !== '--stage' && !(at >= 0 && i === at + 1));
  if (unknown.length) { console.error(`no such option: ${unknown.join(' ')}; coverage.mjs [--check | --stage S<n>]`); process.exit(2); }
  let waivers, scenarios;
  try { ({ waivers, scenarios } = readJson(path.join(ROOT, 'tools/component-contract/coverage.json'))); } catch (e) { console.log(`error: coverage.json: ${e.message}`); process.exit(1); }
  if (stage) {
    const left = waiversFor(cells(), waivers, stage);
    console.log(left.length ? `${stage}: ${left.length} scenario cells still waived for it: ${left.join(' ')}` : `${stage}: no scenario cell is waived for it`);
    process.exit(left.length ? 1 : 0);
  }
  const result = classify(cells(), readTags(), waivers, specSources(), { root: ROOT, entries: scenarios || {} });
  console.log(table(result));
  for (const e of result.errors) console.log(`error: ${e}`);
  if (result.unclassified.length) console.log(`unclassified ${result.unclassified.length}: ${result.unclassified.slice(0, 20).join(' ')}${result.unclassified.length > 20 ? ' …' : ''} (tag the test that asserts on it, or waive it in coverage.json with a date and a reason)`);
  if (argv.includes('--check') && (result.errors.length || result.unclassified.length)) process.exit(1);
}
