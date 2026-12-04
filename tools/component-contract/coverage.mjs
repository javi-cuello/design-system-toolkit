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
 * A cell is covered where a test file says so on its own line, directly above the assertion on the tool's result for
 * it: `// covers <leg>[,<leg>…]: <id> <id> …` (that the assertion is on the result, never the tool's text, is the
 * review's to judge). A fact that points at the spec rules it restates (kb-facts.mjs, `spec:`) is covered once a test
 * tags each of them, `// covers spec: <pointer> …` (kb-facts.mjs gives the grammar), above an assertion on that rule's result. It is waived where coverage.json lists it under a dated reason. Any other is unclassified.
 *
 *   node tools/component-contract/coverage.mjs           covered, waived and unclassified cells per family and leg
 *   node tools/component-contract/coverage.mjs --check   also exit 1 on an unclassified cell, a tag or waiver naming no
 *                                                        cell, a waiver with no date or reason, a cell tagged and waived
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

/* Each cell classified: { rows: [{ family, leg, covered, waived, unclassified, cells }], unclassified: [key], errors }. */
/* What a spec pointer resolves in: the pinned axe-core's rules and their tags, aria-query's roles, WCAG's criteria. */
export const specSources = () => ({ rules: axeStandards().rules, roles: ariaRoles(), wcag: wcagCriteria() });
/* axe's tag for a WCAG success criterion: wcag:1.4.11 → wcag1411. */
const scTag = (p) => `wcag${p.slice(5).replace(/\./g, '')}`;

export function classify(all, tags, waivers, sources = specSources()) {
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
  for (const t of tags) for (const leg of t.legs.filter((l) => l !== 'spec')) for (const id of t.ids) {
    const k = `${leg}:${id}`;
    if (all.has(k)) covered.add(k); else errors.push(`${t.file}:${t.line}: covers ${k}, which is no cell (capabilities.json, css-properties.json or the knowledge base names none)`);
  }
  (waivers || []).forEach((w, i) => {
    const at = `coverage.json waiver ${i + 1}`;
    if (!DATE.test(w.date || '')) errors.push(`${at}: no date (YYYY-MM-DD)`);
    if (!(typeof w.reason === 'string' && w.reason.trim())) errors.push(`${at}: no reason`);
    for (const k of w.cells || []) {
      if (!all.has(k)) errors.push(`${at}: ${k} is no cell now: take it out`);
      else if (covered.has(k)) errors.push(`${at}: ${k} is covered by a test now: take it out`);
      else if (waived.has(k)) errors.push(`${at}: ${k} is waived twice (also waiver ${waived.get(k) + 1})`);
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
  const unknown = argv.filter((a) => a !== '--check');
  if (unknown.length) { console.error(`no such option: ${unknown.join(' ')}; coverage.mjs [--check]`); process.exit(2); }
  let waivers;
  try { waivers = readJson(path.join(ROOT, 'tools/component-contract/coverage.json')).waivers; } catch (e) { console.log(`error: coverage.json: ${e.message}`); process.exit(1); }
  const result = classify(cells(), readTags(), waivers);
  console.log(table(result));
  for (const e of result.errors) console.log(`error: ${e}`);
  if (result.unclassified.length) console.log(`unclassified ${result.unclassified.length}: ${result.unclassified.slice(0, 20).join(' ')}${result.unclassified.length > 20 ? ' …' : ''} (tag the test that asserts on it, or waive it in coverage.json with a date and a reason)`);
  if (argv.includes('--check') && (result.errors.length || result.unclassified.length)) process.exit(1);
}
