#!/usr/bin/env node
/*
 * A project's audit from a session, with no API key: the dashboard's Audit runs
 * the same scanners and then asks the Claude judge; here the session judges.
 *
 *   bin/audit <project> [fileKey]          scan through the project's service, write the payload
 *   bin/audit <project> [fileKey] --target <component>   the same, for the components named (one flag each): the
 *                                          components stage alone, filed as a partial run, which closes no row
 *   bin/audit --file <payload> [--write]   show what filing it would add, update and close; --write files it
 *
 * Step one runs the stages the audit's one list gives a session
 * (skills/figma-project-audit/scripts/stages.json), through the loop every runner
 * shares (stages.mjs runStages: its order, its applicability rule, a stage
 * that fails stopping only itself), through the project's own service
 * (POST /exec), and writes one payload per stage that ran, every candidate a
 * finding. A stage that stopped is named on stderr and the run exits 1, the
 * payload still written for the stages that ran. The session judges it: a finding it drops moves to
 * `dismissed` with its reason. Step two runs the record's one writer on a copy
 * first and names every row it would close, since closing is what loses
 * information; only --write sends it to the service's POST /rows.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { ensureServiceFor, call as serve, figmaExec } from './services.mjs';
import { applyRows, isOpen } from './rows.mjs';
import { LIBRARY_MEASURES, bucketFor, findingOf, gatherCode, gatherTimeout, measuredOf, runStages, stoppedLines, unusedNotRun } from './stages.mjs';
import { registryFor, targetsOf, reachOf, unreached } from './targets.mjs';
import { lucideVersion } from './lucide.mjs';
import { withSettings } from '../snapshot/mcp.mjs';
import { kbConstant } from '../shared/kb-facts.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
const die = (m) => { console.error(m); process.exit(2); };
// a refused call (a file to reopen, a service gone) is its message, not a stack trace
process.on('uncaughtException', (e) => die(e && e.message || e));
const args = process.argv.slice(2);

// started if stopped (the dashboards run on demand, dashboards.mjs)
async function serviceOf(project, fileKey) {
  const data = contract.layout(null, project).audit;
  let s; try { s = await ensureServiceFor(data, { fileKey }); } catch (e) { die(e.message); }
  return { port: s.port, data };
}
const call = (port, route, body) => serve({ port }, route, body);
// (allowed past the bridge's budget, services.mjs LONG_MS: a stage's gather runs whole in one call, allowed what
// stages.json gives it, up to 20 minutes for the components scanner)
const exec = (port, fileKey, code, ms) => figmaExec({ port }, fileKey, code, ms, { long: 'an audit stage\'s gather runs whole in one call, allowed its stages.json timeout', does: 'reads', leaves: 'no layer: a gather writes only what it builds in memory' });

if (args[0] === '--file') {
  const file = args[1]; if (!file || !fs.existsSync(file)) die('usage: bin/audit --file <payload> [--write]');
  const { project, fileKey, stages, at, measures } = JSON.parse(fs.readFileSync(file, 'utf8'));
  // A scan is a reading of the file at one moment; filed later, it closes rows a newer audit raised.
  if (!at || Date.now() - Date.parse(at) > 60 * 60 * 1000) die(`this payload was scanned ${at ? 'at ' + at : 'at an unknown time'}, over an hour ago; scan again with bin/audit ${project} ${fileKey}`);
  const { port, data } = await serviceOf(project, fileKey);
  // An icons library's run that read no icon is a walk of nothing, never a clean run: an older payload's measures
  // (the components scanner's alone, sets 0 off the icon page) or a read that missed the icon page are refused here.
  const routedAs = ((contract.auditRecords(contract.layout(null, project)) || []).find((r) => r.key === fileKey) || {}).roles || [];
  if (measures && routedAs.includes('icons') && !(measures.icons > 0)) die(`this payload read ${measures.icons === 0 ? 'no icon' : 'no icon count'} from a file the project routes as its icons library, so its run would say a walk of nothing was clean: scan again with bin/audit ${project} ${fileKey}`);
  const record = JSON.parse(fs.readFileSync(path.join(data, fileKey + '.json'), 'utf8'));
  const before = JSON.parse(JSON.stringify(record.rows || {}));
  const copy = JSON.parse(JSON.stringify(record));
  for (const p of stages) applyRows(copy, Object.assign({}, p, { dryRun: false }));
  for (const [id, r] of Object.entries(copy.rows)) if (before[id] && isOpen(before[id]) && !isOpen(r)) console.log(`would close: ${r.where} | ${(r.check || '').slice(0, 80)}`);
  if (!args.includes('--write')) {
    for (const p of stages) { const r = await call(port, '/rows', Object.assign({}, p, { dryRun: true })); console.log(`${p.owner}${p.target ? ' ' + p.target : ''}: would add ${r.added}, update ${r.updated}, reopen ${r.reopened}, close ${r.closed}`); }
    console.log('dry run: nothing written; add --write to file it');
    process.exit(0);
  }
  // filing writes the project's audit record (through its service): refused from a toolkit branch (shared/trial.cjs)
  createRequire(import.meta.url)('../shared/trial.cjs').refuseProjectWrite(contract.layout(null, project));
  // Every stage is dry-run again first, so a stage the writer refuses stops the filing before anything lands.
  for (const p of stages) await call(port, '/rows', Object.assign({}, p, { dryRun: true }));
  let found = 0, cleared = 0;
  for (const p of stages) { const r = await call(port, '/rows', p); found += r.added + r.reopened; cleared += r.closed; console.log(`${p.owner}${p.target ? ' ' + p.target : ''}: added ${r.added}, updated ${r.updated}, reopened ${r.reopened}, closed ${r.closed}`); }
  // What the page's audit writes besides rows (tools/docs-site/src/dashboard/audit.js, recordMeasures and
  // recordRun): the library's measures and a run. Without them a session audit filed its rows while the
  // site went on saying "checked at the next full audit". A partial scan has no measures and leaves both.
  if (measures) {
    const rows = Object.values((await call(port, `/data?lib=${fileKey}`)).rows || {});
    const open = rows.filter(isOpen).length;
    const now = new Date().toISOString();
    const metrics = Object.fromEntries(Object.entries(measures).filter(([, v]) => v !== null && v !== undefined));
    await call(port, '/patch', { lib: fileKey, path: `libraries.${fileKey}`, value: { metrics: Object.assign(metrics, { totalFindings: rows.length, openFindings: open }), lastRunAt: now } });
    const id = now.slice(0, 10) + '-session-' + now.slice(11, 19).replace(/:/g, '');
    await call(port, '/patch', { lib: fileKey, path: `runs.${id}`, value: { fileKey, at: now, kind: 'audit', via: 'session', trigger: 'full',
      coverage: measures.coverage, sets: measures.sets, variants: measures.variants, variables: measures.variables, open, found, cleared,
      ...Object.fromEntries(LIBRARY_MEASURES.filter((k) => measures[k] != null).map((k) => [k, measures[k]])),
      scope: `Session audit of ${measuredOf(measures)}.`, note: `Judged in session, no API key: ${stages.reduce((n, p) => n + p.findings.length, 0)} kept, ${stages.reduce((n, p) => n + (p.dismissed || []).length, 0)} dismissed.` } });
    console.log(`measures and run ${id} recorded`);
  }
  process.exit(0);
}

const { rest: [project, keyArg], targets } = targetsOf(args);
if (!project) die('usage: bin/audit <project> [fileKey] [--target <component>]…   |   bin/audit --file <payload> [--write]');
const where = contract.layout(null, project);
if (!where || !where.doc) die(contract.notFound(project));
const ctx = contract.auditContext(where.doc);
if (!ctx.ok) die(ctx.errors.join('\n'));
// Every routed library file: the audit settings name the components libraries;
// a tokens or icons file has none of its own, so it runs with the house
// defaults the context gives it (`files`), and the stages that need a
// project setting say they do not apply.
const routed = contract.auditRecords(where).filter((r) => !ctx.libraries[r.key]);
const others = ctx.files || {};
const nameOf = (r) => r.name || `the ${(r.roles || []).join(' and ')} library`;
const keys = Object.keys(ctx.libraries).concat(routed.map((r) => r.key));
const fileKey = keyArg || (keys.length === 1 ? keys[0] : null);
const lib = ctx.libraries[fileKey] || ((r) => r && Object.assign({}, others[r.key], { name: nameOf(r) }))(routed.find((r) => r.key === fileKey));
if (!fileKey || !lib) die(`name the library: ${keys.map((k) => `${k} (${ctx.libraries[k] ? ctx.libraries[k].name : nameOf(routed.find((r) => r.key === k))})`).join(', ')}`);
// (a pointer state the settings give no pseudo-class, said here, once, in the audit's report: never on every settings load)
for (const s of contract.undrawnPointerStates(lib.tokens)) console.log(`${lib.name}: ${contract.undrawnPointerSaid(s)}`);
const { port } = await serviceOf(project, fileKey);
// the bridge is probed before the first stage (probe.mjs, through a trivial call): a console MCP on the port's other
// loopback half (mode 4) or a stalled plugin made every stage sit out its whole timeout, 20 minutes in all (2026-11-26)
{
  const { probe, world } = await import('./probe.mjs');
  const health = await probe(project, fileKey, world(where, false, null, { borrow: false }), { through: 'answers' });
  const bad = health.find((o) => !o.ok);
  // (a check passed with a warning is said, never passed silently: figma-route.mjs warnings)
  for (const l of (await import('../shared/figma-route.mjs')).warnings(health)) console.log(`${lib.name}: ${l}`);
  if (bad) die(`${lib.name}: the bridge on port ${port} is not fit to audit (${bad.check}): ${bad.said}`);
}

const read = (rel) => fs.readFileSync(path.join(TOOLKIT, rel), 'utf8');
// Every candidate carries its own fix in `advice` (both scanners' suites assert it); a stock sentence
// here would put the same words on every row and hide a check that shipped without one.
const findings = (s, stage, rulesFile = null) => s.audited.flatMap((e) => e.candidates.map((c) => findingOf(e, c, stage, { rulesFile })));
// The project record says who uses this file's tokens: liveChecks runs the unused-tokens check on its own bindings only
// where it is their only user (library.mjs selfUsedOf); otherwise the snapshot watch, which reads every components library, runs it.
const records = contract.auditRecords(where);
const roles = ((records || []).find((r) => r.key === fileKey) || {}).roles || [];
// The tokens and icons stages share one read of the file (the snapshot plugin's facts mode) and one run of the checks,
// made when the first of them asks; the dashboard's timeout for it. A read that fails stops those two stages only.
let library = null;
const readLibrary = (stage) => library || (library = (async () => {
  // with the file's settings, as the router answers the plugin (projects.cjs fileSettings): a headless read is sent
  // none otherwise, so an icon page the project names in pages.iconPages was missed and the icons stage read nothing
  const facts = await exec(port, fileKey, gatherCode(stage, withSettings(read(stage.gather.script), contract.fileSettings([where], [fileKey]))), gatherTimeout(stage));
  if (!facts || !facts.tokens) throw new Error('the facts read answered, but not with the file\'s tokens; is the snapshot plugin current?');
  if (facts.fileKey && facts.fileKey !== fileKey) throw new Error(`that read ${facts.fileName || 'another file'}, not ${lib.name}`);
  const L = await import(path.join(TOOLKIT, stage.checks.script));
  const { slug } = createRequire(import.meta.url)('../snapshot/spec.cjs');
  const set = ((ctx.icons || {})[fileKey] || {}).names;
  return { applies: L.liveApplies(facts), measures: L.liveMeasures(facts), out: L[stage.checks.call](facts, fileKey, { names: set ? await L.iconSetNames(set, lucideVersion()) : null, slug, selfUsed: L.selfUsedOf(records, fileKey) }) };
})());
// Whether the file has components at all (stages.json `applies`, the fact Audit lite reads the same way), asked once.
let hasComponents = null;
// It loads every page, so it waits as long as the stage it decides.
const componentSets = (stage) => hasComponents || (hasComponents = exec(port, fileKey,
  "await figma.loadAllPagesAsync(); return figma.root.findAllWithCriteria({ types: ['COMPONENT_SET', 'COMPONENT'] }).length > 0;", gatherTimeout(stage)).then((r) => r === true));
// The facts appliesTo reads for a stage: only the one its `applies` names, read when that stage comes up.
const factsFor = async (stage) => {
  const fact = (stage.applies || {}).fact;
  if (fact === 'componentSets') return { componentSets: await componentSets(stage) };
  if (fact === 'tokens' || fact === 'icons') {
    const { applies, measures } = await readLibrary(stage);
    // a file routed as the icons library whose read found no icon page: n/a would record a clean run of nothing
    if (fact === 'icons' && !applies.icons && roles.includes('icons')) throw new Error(`${lib.name} is routed as the icons library, but the read found no icon page; name it in its audit settings' pages.iconPages`);
    if (fact === 'icons' && applies.icons && !measures.icons) throw new Error(`the icon page of ${lib.name} held no icon component the read reached, so the icons stage would walk nothing`);
    return applies;
  }
  return {};
};
const base = { fileKey, origin: 'session-audit', full: true, exhaustive: true, language: ctx.language };
const stages = [];
const file = (stage, p) => stages.push(Object.assign({}, base, { owner: stage.owner }, p));
let scan = null;
// One handler per stage the registry gives a session, keyed by its id (skills/figma-project-audit/tests/test-stages.mjs);
// runStages (stages.mjs) runs them in the registry's order, as the dashboard and Audit lite do.
const HANDLERS = {
  // The closing scope is every component the script reached, never only the ones with candidates:
  // with `exhaustive`, a row on a component outside the scope closes as renamed or removed.
  foundations: async (stage) => {
    const fnd = await exec(port, fileKey, gatherCode(stage, read(stage.gather.script), { TOKENS: lib.tokens }), gatherTimeout(stage));
    if (!fnd || !fnd.reach) throw new Error('the foundations script returned no reach, so nothing it closes can be scoped; is it current?');
    file(stage, { scope: fnd.reach, nodes: fnd.nodes, ran: fnd.rules || fnd.ran, unseen: fnd.unseen, findings: findings(fnd, stage) });
  },
  components: async (stage) => {
    // the knowledge base's component pages ahead of the scanner, as the dashboard's service sends them: without them
    // its kind checks (form-control borders, the Accessibility section) skip (2026-12-09)
    scan = await exec(port, fileKey, kbConstant(TOOLKIT) + gatherCode(stage, read(stage.gather.script), { TARGETS: targets, SCALES: lib.optionOrder, TOKENS: lib.tokens }), gatherTimeout(stage));
    if (!scan || !scan.audited) throw new Error('the components scanner answered, but not with a scan');
    const missed = unreached(targets, scan);
    if (missed.length) throw new Error(`no component of ${lib.name} is named ${missed.map((t) => `"${t}"`).join(', ')}: name it as its page does`);
    file(stage, { scope: scan.audited.map((e) => e.set), nodes: Object.fromEntries(scan.audited.filter((e) => e.id).map((e) => [e.id, e.set])), ran: scan.ran, findings: findings(scan, stage, JSON.parse(read(stage.buckets.from))),
      ...reachOf(targets, scan) });
  },
  tokens: (stage) => libraryStage(stage),
  icons: (stage) => libraryStage(stage),
};
async function libraryStage(stage) {
  const out = (await readLibrary(stage)).out[stage.checks.result];
  // nothing to read (an icon page with no icons): an empty full run would close rows, so it files nothing
  if (!out || !out.ran.length) return 'empty';
  file(stage, { target: stage.target, scope: out.scope, ran: out.ran, ...(out.unstated && { unstated: out.unstated }), findings: out.findings.map((f) => Object.assign({}, f, { bucket: bucketFor(stage, f.rule, { own: f.bucket }) })) });
  const skipped = unusedNotRun(stage.target, out);
  if (skipped) console.log(`${stage.label}:${skipped}`);
}
const ran = await runStages(registryFor(JSON.parse(read('skills/figma-project-audit/scripts/stages.json')), targets), 'session', HANDLERS, { facts: factsFor, settings: lib });
// (a targeted run's payload has its own name, so a whole run not filed yet is never overwritten)
const out = path.join(os.tmpdir(), `audit-${project}-${fileKey}${targets.length ? '-targets' : ''}.json`);
// The run's measures: the components scan's where it ran, and what the tokens and icons stages read, so a tokens or
// icons file (no component set) records a run of its own. None where a stage stopped or the scan was partial: the run
// would not be whole, so --file files the rows and records no run.
const stopped = stoppedLines(ran);
const libMeasures = library ? (await library.catch(() => null) || {}).measures : null;
const measures = targets.length || stopped.length || (scan && !scan.measures) || !(scan || libMeasures) ? null : Object.assign({}, libMeasures, scan && scan.measures);
fs.writeFileSync(out, JSON.stringify({ project, fileKey, at: new Date().toISOString(), measures, stages }, null, 2));
const WHY = { 'n/a': 'does not apply to this file', empty: 'nothing here to check' };
const notRun = ran.filter((r) => r.status !== 'ran');
console.log(`${lib.name}: ${stages.map((p) => `${p.findings.length} ${p.target || p.owner}`).join(', ') || 'no stage filed'} candidates${targets.length ? ` on ${targets.join(', ')} alone, a partial run whose silence closes no row` : ''} → ${out}${notRun.length ? ` (${notRun.map((r) => `${r.label}: ${WHY[r.status] || r.status + (r.why ? ' — ' + r.why : '')}`).join('; ')})` : ''}`);
// a setting the scanner ignored as invalid: its on/off-scale verdict did not run, which no finding shows
if (scan && Array.isArray(scan.settings) && scan.settings.length) console.log(`settings the scanner ignored: ${scan.settings.join('; ')} — fix them in the context document`);
console.log('judge them: move a finding the project has ruled on, or that is wrong, into that stage\'s `dismissed` with a `why`; then bin/audit --file ' + out);
// a stage that stopped: the payload above holds the rest, but the run is not whole, so a scripted caller is told (exit 1)
if (targets.length && !stages.length && !stopped.length) { console.error(`${lib.name} has no component, so no --target was checked`); process.exitCode = 1; }
if (stopped.length) { for (const l of stopped) console.error(l); process.exitCode = 1; }
