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
 *   node tools/component-contract/coverage.mjs --css-from <mdn-data css/properties.json> <version>
 *                                                        css-properties.json made again, by hand, from a new mdn-data
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { componentBlocks, factIds, resolves, ariaRoles, wcagCriteria } from '../shared/kb-facts.mjs';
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

/* Every cell, from the general sources: Map `<leg>:<id>` → { family, leg, id }. */
export function cells(root = ROOT) {
  const out = new Map();
  const add = (family, leg, id) => out.set(`${leg}:${id}`, { family, leg, id });
  for (const c of readJson(path.join(root, 'tools/component-contract/capabilities.json')))
    for (const leg of CAPABILITY_LEGS)
      if (!(c.relation === 'figma-only' && CODE_LEGS.includes(leg)) && !(c.relation === 'css-only' && FIGMA_LEGS.includes(leg))) add('capability', leg, c.id);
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
export const sourceItems = (entries) => entries.flatMap((c) => Object.keys(DEFINES).filter((side) => c.relation !== (side === 'figma' ? 'css-only' : 'figma-only'))
  .map((side) => {
    const note = c.note || '', unnamed = note.replace(/(css|figma) side unverified/gi, '');
    return { file: 'tools/component-contract/capabilities.json', what: `${c.id} ${side}`, text: `"${c.id}"`,
      bad: +(!DEFINES[side].test(`${c.source || ''} ${c.cssSource || ''}`) || /unverified/i.test(unnamed) || new RegExp(`${side} side unverified`, 'i').test(note)) };
  }));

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
  if (argv[0] === '--css-from') {
    const [file, version] = argv.slice(1);
    if (!file || !version) { console.error('--css-from <mdn-data css/properties.json> <mdn-data version>'); process.exit(2); }
    const p = readJson(file);
    const properties = Object.keys(p).filter((k) => !k.startsWith('-') && p[k].status === 'standard').sort();
    const wide = p.all.syntax.split('|').map((k) => k.trim());
    if (!wide.every((k) => /^[a-z-]+$/.test(k))) { console.error(`--css-from: the syntax of all is no list of keywords: ${p.all.syntax}`); process.exit(1); }
    fs.writeFileSync(path.join(HERE, 'css-properties.json'), JSON.stringify({ source: `mdn-data ${version} css/properties.json: every property whose status is standard, unprefixed; wide, the words every property takes: the syntax of \`all\`, which takes them alone; initial, each longhand's initial value`, wide, properties, initial: Object.fromEntries(properties.filter((k) => typeof p[k].initial === 'string').map((k) => [k, p[k].initial])) }, null, 1) + '\n');
    console.log(`css-properties.json: ${properties.length} properties and ${wide.length} CSS-wide keywords from mdn-data ${version}`);
    process.exit(0);
  }
  const at = argv.indexOf('--stage'), stage = at >= 0 ? argv[at + 1] : null;
  if (at >= 0 && !/^S\d+[a-z]?$/.test(stage || '')) { console.error('--stage S<n>[a-z], e.g. S4b'); process.exit(2); }
  const root = counting(argv) ? countRoot(ROOT, argv) : ROOT, asked = counting(argv) ? argv[argv.indexOf('--count') + 1] : null;
  if (counting(argv) && !['changes', 'sides', 'features', 'sources'].includes(asked)) { console.error('--count changes|sides|features|sources'); process.exit(2); }
  const unknown = argv.filter((a, i) => !['--check', '--stage'].includes(a) && !(at >= 0 && i === at + 1) && !(asked && ['--count', asked, '--items', '--root', argv[argv.indexOf('--root') + 1]].includes(a)));
  if (unknown.length) { console.error(`no such option: ${unknown.join(' ')}; coverage.mjs [--check | --stage S<n> | --count changes|sides|features|sources]`); process.exit(2); }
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
  // (an entry in error covers nothing, so it counts as bad and is said; --check is what refuses it)
  if (asked) {
    if (result.errors.length) { for (const e of result.errors) console.error(`error: ${e}`); }
    await sayCount(asked === 'sources' ? sourceItems(readJson(path.join(root, 'tools/component-contract/capabilities.json'))) : asked === 'features' ? featureItems(result.covered, all) : startItems(result.covered, scenarios || {})[asked], argv);
    process.exit(0);
  }
  console.log(table(result));
  for (const e of result.errors) console.log(`error: ${e}`);
  if (result.unclassified.length) console.log(`unclassified ${result.unclassified.length}: ${result.unclassified.slice(0, 20).join(' ')}${result.unclassified.length > 20 ? ' …' : ''} (tag the test that asserts on it, or waive it in coverage.json with a date and a reason)`);
  if (result.chrome.length) console.log(`needs Chrome ${result.chrome.length}: ${result.chrome.join(' ')} (its test can skip here, so it is not covered: point it at a test that always runs, or waive it)`);
  if (argv.includes('--check') && (result.errors.length || result.unclassified.length || result.chrome.length)) process.exit(1);
}
