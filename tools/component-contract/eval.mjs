#!/usr/bin/env node
/*
 * The pipeline held to its goal, end to end: a component that goes from Figma to code, or to Figma and back, comes back
 * the same contract. Each official contract (official.mjs) is compared by value (to-figma's roundTrip: every combination
 * the library draws, expanded from both sides) with
 *
 *   browser  the contract from-code read off the code as it renders (parity/from-code/<component>.json, kept by
 *            from-code: a run that reads the same writes nothing)
 *   self     the contract from-code read off the toolkit's own rendering of the contract (from-code --self: to-markup's
 *            web component and to-code's sheet, no project code; <home>/round-trip/self/from-code/<component>.json,
 *            written by --self). What differs here is the toolkit's loss; what differs only in browser is the project's
 *   figma    the contract read back from to-figma's drawing of it by the snapshot's walk and derive, and that walk's
 *            reading held to the stored figma.json layer by layer (its `geometry` rows, geometry.mjs)
 *            (<home>/round-trip/<component>.roundtrip.json, written by --draw; its walked drawing kept there, `walked`,
 *            and compared again at each report, as the self leg's reading is: heldInStore)
 *
 * and the differing rows are counted per component and per field. The counts accepted are stored
 * (<home>/round-trip/accepted.json); --check fails where a count rose, or a reading went, against them, and --accept
 * stores the present ones. A count only falls by a fix: the difference is a battery case first (test-battery.mjs),
 * then a row of the translation table (rules.mjs), then the count drops and is accepted.
 *
 *   node tools/component-contract/eval.mjs --project <label> [--fields] [--check | --accept [--lose <component,…>]]   an accept refuses to give up a component accepted as the same unless named (lostOf)
 *   node tools/component-contract/eval.mjs --project <label> --check --pinned   the push gate's: each reading held to the toolkit commit it was read on, stale only by the project's own inputs (measure `pinned`)
 *   node tools/component-contract/eval.mjs --project <label> --draw <scratch fileKey> [--redraw] [--panel [--held-out]] [components…]
 *   node tools/component-contract/eval.mjs --project <label> --screens --draw <copy fileKey> [--reference <git rev>] [--library <fileKey>] [--in-place | --redraw-templates] [--pictures-at <version id>] [screen ids…]   every screen asked for is drawn at every run, none kept
 *   node tools/component-contract/eval.mjs --project <label> --self [--twice] [--panel [--held-out]] [components…]
 *   node tools/component-contract/eval.mjs --project <label> --browser [--jobs N] [components…]   the browser leg read from the project's code (from-code)
 *   node tools/component-contract/eval.mjs --project <label> --causes
 *   node tools/component-contract/eval.mjs --project <label> --diff [--accept]
 *   node tools/component-contract/eval.mjs --project <label> --make-panel 30, then --panel with any of the above
 *   node tools/component-contract/eval.mjs --project <label> --make-held-out 10 [--seed S], then --held-out beside --panel on a draw   a held-out set, measured on a line of its own, never accepted
 *   node tools/component-contract/eval.mjs --project <label> --mutate [--sample N] [--seed S] [--check]   the comparer proven: each leg's share of known changes caught, beside the headline (mutate.mjs)
 *   node tools/component-contract/eval.mjs --project <label> --second [components…]
 *   node tools/component-contract/eval.mjs --project <label> --standing [--reader-only]   read only: every component's self and second readings as they stand today, one JSON line (standing; --reader-only stale by reader code alone), what bin/train ready holds a front's to main's by (regressedOf)
 *   node tools/component-contract/eval.mjs --project <label> --refresh [--legs self,second,browser] [--jobs N] [components…]   every stale reading read again, each said by whether its rows came back the same (refresh)
 *   node tools/component-contract/eval.mjs --projects <label,label…> [--legs self,second] [--jobs N] [--log <file>]
 *   node tools/component-contract/eval.mjs --projects <label,label…> --mechanisms [--legs self] [--top 25] [--near 15]   the panels' rows by mechanism, across libraries, and the components nearest the same: what to fix first
 *   node tools/component-contract/eval.mjs --projects <label,label…> --draw [--redraw] [--jobs N] [--log <file>]   each library's panel drawn into its draw.scratch, through one service started for the run and stopped after, up to N libraries at once (3 unless said, 4 at most), each into its own file (drawAll)
 *   node tools/component-contract/eval.mjs --project <label> --adopt-legacy <scratch fileKey>   (or --projects <label,label…> --adopt-legacy: each draw.scratch) what the Desktop Bridge kept in private plugin data of this tool's records (page records, node marks, the file's owner claim) copied to shared, so Figma's cloud reads them; through a service started for it, idempotent, copies nothing else
 *   node tools/component-contract/eval.mjs --projects <label,label…> --offline-figma [--check]   the Figma leg's drawing run in Node, no Figma: each panel component's drawn shape; --check, the land's gate, red where this change moves one unsaid (offline-figma.mjs)
 *
 * Each leg says how many components came back the same of all, how many were measured, and its rows folded to causes (a
 * part missing or extra is one cause at its root, `causes`); a reading taken of another contract than today's, or kept
 * from an earlier drawing, is stale and said (taken.json); so is a self or second reading taken from other inputs than
 * today's (selfInputs: the reader's code, the generator, tokens, settings, the browser, fonts and system), and any
 * reading taken under another Chrome major than the one installed (Chrome 158 read flex-start as flow-start; from-code
 * records it as `chrome`). A reading taken before its inputs or its Chrome were recorded shows as stale until it is read
 * again. A stale reading is never the same and not measured in the headline (`stale N`); its rows stay in the counts. A Figma reading drawn from another stored figma.json, walk VERSION or drawing code than
 * today's is stale too (figmaInputs); one that kept its walked drawing only where what it would draw or the walk moved
 * (drawingMoved). A component is the same on a leg (isSame) only with no row, none left to code, no
 * combination predicted instead of read (from-code's `unread`, said `N combinations predicted, not read`) and none cut. --twice reads the self leg twice and fails where a reading
 * differs: a measure is trusted only where it repeats. --second goes round the self leg again from what the first came
 * back as (from-code --second, <home>/round-trip/self2/from-code/), and the `second` leg holds that to the first: a row
 * there is the translation not settling, a cause the first leg's count cannot show. --projects runs, per project in turn,
 * each leg on its panel (--jobs 4 unless said) and then --diff, each its own eval.mjs, each measuring leg taking and
 * letting go the lock, logged `== HH:MM <args>` and `== rc N` (to --log, appended, read from the folder run in, else the terminal),
 * stopping after three failures in a row (rc 2 or more) and ending `== done HH:MM`; each diff step appends the rounds
 * ledger (round-trip-rounds.jsonl at the projects root, roundLines); run under a lock holder, the steps
 * stay under its lock. It exits 2 on a usage error, an unknown label or a --log it cannot write (before any step), 1 where a step
 * ended with rc 2 or more, else 0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { hashOf, contracts } from './official.mjs';
import { warnings } from '../shared/figma-route.mjs';
import { drawRoute, chooseRoute } from './to-figma.mjs';
import { takenSaid } from './gap-list.mjs';
import { libraryOf } from '../parity/project.mjs';
import { clearsKept, drawFacts, drawRefusal, targetFileRefusal } from '../shared/draw-target.mjs';
import { hiddenFromPublishing } from './layers.mjs';
import { importClosure } from '../shared/import-closure.mjs';
import { readPanel, panelFile, heldOutFile, readHeldOut } from './panel.mjs';
import { closureOf } from './site.mjs';
import { STORED_GAPS } from './stored-state.mjs';
import { UNDRAWN } from './geometry.mjs';
import { mechanisms, nearest, stageCauses, PHASE_DETAIL_MAX, phaseLines, guardLabels, readingKeysNow, reportView, readTaken } from './eval-causes.mjs';
import { staleContracts, rewriteHint, panelNames, unknownNames, withPlaced, staleTokens, behindRefusal, walkVersion, measure, reportScope, counts } from './eval-compare.mjs';
import { pickPanel, ledgerSets, librarySets, figmaRoundLines, drawLedger, figmaBase, roundSaid, report, accessibilityOf, accessibilityLine, diff, scoped, causesOf, staleOf, acceptOutcome, setLines, checkOutcome } from './eval-report.mjs';
import { drawScreens, draw, scratchFor } from './eval-draw.mjs';
import { answer } from '../shared/output.mjs';
import { publishedNow, noteScratch, figmaStaleToday, standing, staleToday, figmaToday, precheckRefusals, todayBuilt, onOwnRoute, otherRoutes, keepRoute } from './eval-today.mjs';
import { rankReadings, drawTargets, adoptAll, serviceForDraw, startService, claimedPorts, PROJECTS_USAGE, openLog, asyncStepRunner, exitOnSignals, drawAll, projectsOptions, runAll, stepRunner, heldOutRefused, holdsLock, shortRead, routeTaken, cloudFallBack, roundsFile, toolkitCommit, REFRESH_LEGS, refresh, readSelf, readTwice, uncheckedLegs, reportRound, mutateVerdict } from './eval-legs.mjs';
const req = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));

/* Ends the run, saying why, where `into` is not the file `label`'s components may be drawn into (draw-target.mjs). */
function refuseDrawInto(label, into) {
  const no = drawRefusal(label, into);
  if (no) { console.error(`refused: ${no}`); process.exit(2); }
}
/* …and where what Figma says of a file forbids writing in it: asked after every gate that needs no call, before a run's
   first write there (the probe's page, a saved version, the records copied) or a service's start. The run's children
   each ask again for themselves (draw-target.mjs targetFileRefusal). */
async function refuseTargetFiles(targets) {
  const { tokenFor } = req('../snapshot/version.cjs'), { layout } = req('../snapshot/projects.cjs');
  for (const { label, scratch } of targets) {
    const no = await targetFileRefusal(scratch, { token: tokenFor(layout(null, label).repo, {}) });
    if (no) { console.error(`refused: ${label}: ${no}`); process.exit(2); }
  }
}
export { fieldOf, accountSpent, ACCOUNT_RC, outputLines, failureLine, readingKey, withReadings, withKinds, readingKeysNow, reportView, markRepeated, readTimes, causes, mechanisms, shapeKey, stageCauses, PHASE_DETAIL_MAX, UNTOUCHED_NOT_COMPUTED, stagePhases, phaseLines, mechanismEntries, nearest, figmaGap, GAPS, unboundProps, notComparedOf, ownedRows, openedIn, openedFor, ownColourRows, gapOf, leftToCode } from './eval-causes.mjs';
export { INPUTS, COMPLEMENT, assistClass, classified, withGuesses, unsaidNote, notStrictOf, notStrictWhy, identifiedNote, DEFINITIONS, DEFINITION_VERSION, definitionSource, rewriteHint, staleContracts, staleTokens, unknownNames, panelNames, reportScope, libraryBehind, behindRefusal, routeMoved, figmaStale, skippedAsInvalid, unofferedRows, measure, isSame, isSameApartFromSkipped, isStrict, isSameApartFromForeign, isSameApartFromLibrary, NAMED_GAPS, isSameApartFromGaps, ROW_KINDS, noFigmaField, statedSo, scaledTextWidthRounded, combinationAnatomies, rowKinds, counts, unaccepted } from './eval-compare.mjs';
export { worseRows, worse, lostOf, refusedLoss, acceptOutcome, checkOutcome, figmaBase, roundFlips, roundSaid, librarySets, ledgerSets, setLines, drawLedger, figmaRoundLines, pickPanel, scoped, merged, staleOf, keepingStale, unmeasuredOf, keptOf, accepting, keptUnmeasured, causesOf, diff, accessibilityOf, accessibilityLine, report } from './eval-report.mjs';
export { screensAt, compareScreen, unionTree, READ_BATCH, drawScreens, whyOf, draw } from './eval-draw.mjs';
export { figmaToday, figmaInputs, drawingInputs, selfInputs, selfKeys, tokensRead, namesIn, quietGuesses, todayOf, todayBuilt, figmaNow, figmaStaleToday, staleToday, STANDING_FLAGS, standing, regressedOf, closureHashes, cacheLine, precheckRefusals } from './eval-today.mjs';
export { combinationCount, queueLongestFirst, legQueue, readSelf, dueOf, refreshed, REFRESH_LEGS, refresh, roundsFile, uncheckedLegs, roundLines, reportRoundLines, reportRound, heldOutRefused, legArgs, roundArgs, stepFailed, runAll, serviceForDraw, adoptAll, drawAll, startService, sweepScratch, asyncStepRunner, exitOnSignals, claimedPorts, drawTargets, routeTaken, cloudFallBack, holdsLock, shortRead, PROJECTS_USAGE, projectsOptions, stepRunner, rankReadings, mutateVerdict, openLog } from './eval-legs.mjs';
export { importClosure, closureOf, readPanel };

export { hashOf };

/* --mechanisms: the stored readings of several projects ranked by what is left to fix, printed. */
async function printMechanisms(labels, opt) {
  // read only: each project's panel, its stored readings measured as the report measures them, grouped across all
  const legs = (opt('--legs') || 'self').split(','), by = {}, stale = [], same = [], strict = [], apart = [], held = [], byProject = {}, results = {};
  let asked = 0;
  for (const p of labels) {
    const w = req('../snapshot/projects.cjs').layout(null, p);
    if (w.error) { console.error(w.error); process.exit(2); }
    const panel = readPanel(w.projectDir);
    if (!panel) { console.error(`no panel at ${panelFile(w.projectDir)}: make one with --make-panel 30`); process.exit(2); }
    // an official contract derive would write otherwise is said
    const old = staleContracts(w.paths.components, panel);
    if (old.length) console.log(`warning: ${p}: ${old.length} official contract(s) are not what their specs derive now: run ${rewriteHint(w.paths.components)}`);
    const r = await rankReadings(p, w, panel, legs);
    byProject[p] = r.by; results[p] = r;
    asked += r.asked; Object.assign(by, r.by); stale.push(...r.stale); same.push(...r.same); strict.push(...r.strict); apart.push(...r.apart); held.push(...r.held);
  }
  console.log('(readings ranked against today\'s inputs, as the report measures them: one whose inputs moved since is stale, left out)');
  if (stale.length) console.log(`warning: ${stale.length} stale reading(s) left out of the ranking (${stale.slice(0, 3).join(', ')}${stale.length > 3 ? ', …' : ''}): read them again to rank them`);
  const all2 = Object.values(by);
  const n = (k) => all2.reduce((a, r) => a + r.filter(k).length, 0);
  console.log(`${all2.length} of ${asked} measured, ${same.length} the same, ${strict.length} strictly, ${apart.length} the same apart from another library's insides, ${held.length} the same apart from what the library holds back; ${n((r) => !r.mechanism)} rows, ${n((r) => r.mechanism && !r.assist && !(r.gap in STORED_GAPS) && !(r.gap in UNDRAWN))} left to code, ${n((r) => r.gap in STORED_GAPS)} the library's stored file holds, ${n((r) => r.gap in UNDRAWN)} not drawn by the Figma leg, ${n((r) => r.assist)} fields guessed`);
  console.log('  strict    same components  rows  mechanism (strict: components whose every entry is this one; same: every entry but the guesses)');
  const top = +(opt('--top') || 25);
  for (const g of mechanisms(by).slice(0, top)) console.log(`${String(g.finishes).padStart(8)} ${String(g.finishesSame).padStart(7)} ${String(g.components).padStart(10)} ${String(g.rows).padStart(5)}  ${g.key}\n            ${g.examples.join('\n            ')}`);
  // most components carry several mechanisms, so a single one finishes few: the components nearest the same, by how
  // many mechanisms they have left, are what an agent is briefed to finish whole
  const sum = (gs) => gs.reduce((s, g) => s + g.rows, 0);
  const near = nearest(by);
  console.log('\nnearest strictly the same (mechanisms left, entries: rows, rows left to code, fields guessed):');
  for (const [c, gs] of near.slice(0, +(opt('--near') || 15))) console.log(`  ${c}: ${gs.length}, ${sum(gs)} — ${gs.map((g) => g.key).join('; ')}`);
  // the stage's phase per project and its causes, by toolkit-standard §D 28
  const sc = stageCauses(byProject);
  console.log(`\nphase per project, on the self leg (toolkit-standard §D 28: detail when its biggest cause covers ${PHASE_DETAIL_MAX} of its units or fewer, none spans projects and lands stop moving units they did not touch; mechanics otherwise):`);
  for (const l of phaseLines(results)) console.log(l);
  console.log('\ncauses ranked by units completed, strictly (a mechanism: one shape failing in two units or two projects; a detail otherwise):\n  completes  units  rows  kind       projects  shape');
  for (const c of sc.slice(0, top)) console.log(`${String(c.completes).padStart(11)} ${String(c.units).padStart(6)} ${String(c.rows).padStart(5)}  ${c.kind.padEnd(9)}  ${c.projects.join(',')}  ${c.key}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv.splice(i, 2)[1] : null; };
  const flag = (k) => { const i = argv.indexOf(k); if (i >= 0) argv.splice(i, 1); return i >= 0; };
  // where a run of several says what it does: its log, else the terminal; a log that cannot be written refuses the run
  const logTo = (file) => {
    const { fd, error } = file ? openLog(file) : { fd: null };
    if (error) { console.error(error); process.exit(2); }
    return { fd, say: (l) => (fd == null ? console.log(l) : fs.writeSync(fd, l + '\n')) };
  };
  // the locks a route taken asks for (routeTaken): the measuring slot let go, the cloud backup's queue joined
  const lockFor = async (taken) => {
    if (taken.release) (await import('../shared/lock.mjs')).release();
    if (taken.queue) await (await import('../shared/lock.mjs')).holdKey('draw', 'cloud-backup', `eval.mjs ${process.argv.slice(2).join(' ')}`, { say: (l) => console.log(l) });
  };
  // a crash is an error (2), never findings (1): measure.mjs and runAll tell the two apart by it
  for (const ev of ['uncaughtException', 'unhandledRejection']) process.on(ev, (e) => { console.error(`eval.mjs: ${e && e.stack || e}`); process.exit(2); });
  const all = opt('--projects');
  if (all && flag('--mechanisms')) { await printMechanisms(all.split(','), opt); process.exit(0); }
  if (all && flag('--offline-figma')) {
    // the Figma leg's drawing run in Node against a stand-in for Figma (offline-figma.mjs): no bridge, no lock, seconds a
    // library; --check is the land's gate, each library drawn under this change's base code and under HEAD's
    const check = flag('--check'), accept = flag('--accept');
    if (argv.length || accept) { console.error(`${accept ? '--accept: no copy is kept; a change that moves a shape names it in its commit, Figma-shape: <library>/<component>: <why>' : `${argv[0]} is not taken with --offline-figma`}\nusage: eval.mjs --projects <label,label…> --offline-figma [--check]`); process.exit(2); }
    if (!check) guardLabels(all.split(',').filter(Boolean));
    const { offlineRun } = await import('./offline-figma.mjs');
    process.exit(await offlineRun(all.split(',').filter(Boolean), { check }));
  }

  if (argv.includes('--adopt-legacy')) {
    // what the bridge's private plugin data holds of this tool's records, copied to shared (adoptAll): one library's file
    // (--project <label> <fileKey>) or each library's draw.scratch (--projects a,b), through a service started for it
    flag('--adopt-legacy');
    const usage = 'usage: eval.mjs --project <label> --adopt-legacy <scratch fileKey>\n       eval.mjs --projects <label,label…> --adopt-legacy   each library\'s draw.scratch';
    const projects = req('../snapshot/projects.cjs'), one = opt('--project');
    let targets;
    if (all && !one && !argv.length) {
      const t = drawTargets(all.split(',').filter(Boolean), (label) => { const w = projects.layout(null, label); return w.error ? { error: w.error } : { ...drawFacts(label), panel: true }; });
      if (t.error) { console.error(t.error); process.exit(2); }
      targets = t.targets;
    } else if (one && !all && argv.length === 1 && !argv[0].startsWith('-')) {
      const w = projects.layout(null, one);
      if (w.error) { console.error(w.error); process.exit(2); }
      refuseDrawInto(one, argv[0]);
      targets = [{ label: one, scratch: argv[0] }];
    } else { console.error(usage); process.exit(2); }
    guardLabels(targets.map((t) => t.label));
    await refuseTargetFiles(targets);
    const { statusOf, running, connectedService, figmaExec } = await import('../figma-audit/services.mjs');
    const serviceLog = path.join((await import('node:os')).tmpdir(), `eval-adopt-service-${process.pid}.log`);
    const say = (l) => console.log(l);
    process.exit(await adoptAll(targets, { start: () => serviceForDraw(targets.map((x) => x.scratch), { connected: connectedService, start: () => { say(`the service's log: ${serviceLog}`); return startService({ log: serviceLog, claimed: claimedPorts(projects, running), sweepList: running }); } }), files: async (port) => ((await statusOf({ port }, { timeout: 3000 })).files || []).map((f) => f.fileKey), exec: (svc, key, code) => figmaExec(svc, key, code, 120000, { does: 'writes' }), say }));
  }
  if (all && argv.includes('--draw')) {
    // each library's panel into its draw.scratch, through one service started here and stopped at the end (drawAll), up
    // to --jobs (3 unless said, 4 at most) at once, each its own eval.mjs holding its file's lock
    flag('--draw');
    const redraw = flag('--redraw'), log = opt('--log'), jobsAt = argv.indexOf('--jobs'), jobs = jobsAt < 0 ? 3 : Number(opt('--jobs'));
    if (!Number.isInteger(jobs) || jobs < 1 || jobs > 4) { console.error(`--jobs takes the number of libraries drawn at once, 1 to 4 (they share one measuring slot, four cores)\n${PROJECTS_USAGE}`); process.exit(2); }
    if (argv.length) { console.error(`${argv[0].startsWith('-') ? `${argv[0]} is not taken with --projects … --draw` : `--draw under --projects takes no file key: each library draws into its own draw.scratch (${argv[0]})`}\n${PROJECTS_USAGE}`); process.exit(2); }
    const projects = req('../snapshot/projects.cjs');
    const t = drawTargets(all.split(',').filter(Boolean), (label) => {
      const w = projects.layout(null, label);
      if (w.error) return { error: w.error };
      let panel; try { panel = readPanel(w.projectDir); } catch (e) { return { error: `${label}: ${e.message}` }; }
      return { ...drawFacts(label), panel };
    });
    if (t.error) { console.error(t.error); process.exit(2); }
    guardLabels(all.split(',').filter(Boolean));
    await refuseTargetFiles(t.targets);
    const { fd, say } = logTo(log && path.resolve(process.cwd(), log));
    const { statusOf } = await import('../figma-audit/services.mjs');
    // the service's own output, kept apart from any project's folder: what it said when a draw went wrong
    const serviceLog = path.join((await import('node:os')).tmpdir(), `eval-draw-service-${process.pid}.log`);
    const { running } = await import('../figma-audit/services.mjs');
    const step = asyncStepRunner(fd);
    exitOnSignals(step);
    // (each draw's own output while it runs beside others: beside the run's log, else in the temp folder)
    const tmp = (await import('node:os')).tmpdir();
    const apart = (label) => (log ? path.resolve(process.cwd(), log).replace(/(\.log)?$/, `.${label}.part.log`) : path.join(tmp, `eval-draw-${process.pid}-${label}.log`));
    // a running service every scratch file is already connected to is used as it is (connectedService): the plugin never
    // dials one started after it
    const { connectedService } = await import('../figma-audit/services.mjs');
    // (the bridge's service only on the bridge route, the default: the cloud, TOOLKIT_DRAW_ROUTE=cloud, needs none)
    const cloudRoute = (() => { try { return drawRoute() === 'cloud'; } catch (e) { console.error(e.message); process.exit(2); } })();
    // the run's draws through the bridge share one measuring slot, held here for the run, each draw under it taking none:
    // a draw spends about one core, nearly all of it in Figma's renderer for its file, so up to four side by side are
    // one measure's load (lock.mjs: four cores a slot). Measured 2026-12-09, three libraries' panels drawn one at a time
    // (1154 s): Node 321 CPU-s, the three files' renderers 441, 174 and 137 CPU-s while each drew, 0.93 cores in all
    if (!cloudRoute) await (await import('../shared/lock.mjs')).hold(`eval.mjs ${process.argv.slice(2).join(' ')}`, { say });
    process.exit(await drawAll(t.targets, { start: cloudRoute ? async () => ({ cloud: true, stop: async () => {} }) : () => serviceForDraw(t.targets.map((x) => x.scratch), { connected: connectedService, start: () => { say(`== the service's log: ${serviceLog}`); return startService({ log: serviceLog, claimed: claimedPorts(projects, running), sweepList: running }); } }), files: async (port) => ((await statusOf({ port }, { timeout: 3000 })).files || []).map((f) => f.fileKey), run: step, say, jobs, apart, extra: redraw ? ['--redraw'] : [] }));
  }
  if (all) {
    // no lock here: each measuring leg is its own eval.mjs, which takes it, so it is let go between steps
    const o = projectsOptions({ projects: all, legs: opt('--legs'), jobs: opt('--jobs'), log: opt('--log'), rest: argv }, { cwd: process.cwd(), labelError: (p) => req('../snapshot/projects.cjs').layout(null, p).error });
    if (o.error) { console.error(o.error); process.exit(2); }
    guardLabels(o.projects);
    const { legs, log, jobs } = o;
    const { fd, say } = logTo(log);
    process.exit(await runAll(o.projects, legs, { run: stepRunner(fd), say, jobs }));
  }
  const figmaStaleAsked = flag('--figma-stale'), staleTodayAsked = flag('--stale-today');
  const outcomesFile = opt('--outcomes'), refusalsOnly = flag('--refusals'), label = opt('--project'), into = opt('--draw'), self = flag('--self'), redraw = flag('--redraw');
  // (the screens leg's source library, where it is not the project's registered one: --library <fileKey>)
  const sourceLibrary = opt('--library');
  const screensAsked = flag('--screens'), reference = opt('--reference'), inPlace = flag('--in-place'), redrawTemplates = flag('--redraw-templates'), templatesAt = opt('--pictures-at');
  const browser = flag('--browser'), refreshing = flag('--refresh'), legsAsked = opt('--legs');
  const pinned = flag('--pinned'), acceptStale = flag('--accept-stale'), round = flag('--round'), fields = flag('--fields'), check = flag('--check'), accept = flag('--accept'), showDiff = flag('--diff'), panel = flag('--panel'), byCause = flag('--causes'), twice = flag('--twice'), second = flag('--second');
  const makeAt = argv.indexOf('--make-panel'), makePanel = makeAt >= 0 ? argv.splice(makeAt, 2)[1] : null;
  if (makeAt >= 0 && !/^[1-9]\d*$/.test(makePanel || '')) { console.error('--make-panel takes the panel\'s size, a whole number (30)'); process.exit(2); }
  // a held-out set beside the panel (panel.mjs readHeldOut): made once by a seeded draw, then drawn with the panel by
  // --held-out, its own ledger line, never accepted or checked
  const heldAt = argv.indexOf('--make-held-out'), makeHeld = heldAt >= 0 ? argv.splice(heldAt, 2)[1] : null;
  if (heldAt >= 0 && !/^[1-9]\d*$/.test(makeHeld || '')) { console.error('--make-held-out takes the set\'s size, a whole number (10)'); process.exit(2); }
  const heldSeed = heldAt >= 0 ? (opt('--seed') || '1') : null, heldOut = flag('--held-out');
  const jobsGiven = argv.includes('--jobs'), opts = { outcomes: outcomesFile, changed: flag('--changed'), jobs: Math.max(1, +(opt('--jobs') || 1)) };
  // the components an accept gives up as the same, each named (lostOf): --lose a,b or --lose a --lose b
  const lose = []; for (let x; (x = opt('--lose')) != null;) lose.push(...x.split(',').map((c) => c.trim()).filter(Boolean));
  // the comparer proven beside the headline (mutate.mjs): a sample's known changes, each leg's share caught
  if (pinned && !check) { console.error('--pinned is the push gate\'s, beside --check: a report or an accept is measured on today\'s toolkit'); process.exit(2); }
  if (heldOut && (accept || check)) { console.error('the held-out set is reported, never accepted or checked: run --accept or --check without --held-out'); process.exit(2); }
  // (a draw's, and the self and second legs' reads and their round: each set on its own ledger line, never accepted or checked)
  if (heldOutRefused({ heldOut, panel, into, self, second, showDiff, round })) { console.error('--held-out goes beside --panel (--draw <scratch> --panel --held-out, --self/--second --panel --held-out, --panel --diff --round --held-out): its readings are reported on their own line, never in an accept'); process.exit(2); }
  const mutate = flag('--mutate') && { sample: +(opt('--sample') || 10), seed: +(opt('--seed') || 1) };
  if (mutate && !(mutate.sample > 0 && Number.isInteger(mutate.seed))) { console.error('--mutate takes --sample N (a whole number) and --seed S (an integer)'); process.exit(2); }
  if (round && !showDiff) { console.error('--round is the diff step\'s (eval.mjs --projects passes it): give it with --diff'); process.exit(2); }
  if (!label) { console.error('usage: eval.mjs --project <label> [--panel] [--fields] [--causes] [--diff [--round]] [--check [--pinned] | --accept [--accept-stale] [--lose <component,…>]] [--mutate [--sample N] [--seed S]]\n       eval.mjs --project <label> --make-panel <n>\n       eval.mjs --project <label> --make-held-out <n> [--seed S]\n       eval.mjs --project <label> --draw <scratch fileKey> [--redraw] [--panel [--held-out]] [components…]\n       eval.mjs --project <label> --self [--twice] [--changed] [--jobs N] [components…]\n       eval.mjs --project <label> --browser [--jobs N] [--outcomes <file>] [components…]\n       eval.mjs --project <label> --refusals [--outcomes <file>] [components…]\n       eval.mjs --project <label> --screens --draw <copy fileKey> [--reference <git rev>] [--library <fileKey>] [--in-place | --redraw-templates] [--pictures-at <version id>] [screen ids…]\n       eval.mjs --project <label> --figma-stale\n       eval.mjs --project <label> --stale-today [--legs figma,self,second]\n       eval.mjs --project <label> --standing [--reader-only]\n       eval.mjs --project <label> --second [--changed] [--jobs N] [components…]\n       eval.mjs --project <label> --refresh [--legs self,second,browser] [--jobs N] [components…]\n       eval.mjs --projects <label,label…> [--legs self,second] [--jobs N] [--log <file>]\n       eval.mjs --projects <label,label…> --mechanisms [--legs self] [--top N] [--near N]\n       eval.mjs --projects <label,label…> --draw [--redraw] [--log <file>]\n       eval.mjs --projects <label,label…> --offline-figma [--check | --accept]'); process.exit(2); }
  const where = req('../snapshot/projects.cjs').layout(null, label);
  if (where.error) { console.error(where.error); process.exit(2); }
  // (read only: each ledger set's Figma readings stale today, one JSON line last, for status.mjs --meets: figmaStaleToday)
  if (figmaStaleAsked) { await answer(await figmaStaleToday(where, label)); process.exit(0); }
  // (read only: each ledger set's self and second readings as they stand today, one JSON line last, for bin/train ready: standing)
  if (flag('--standing')) { await answer(await standing(where, label, ['self', 'second'], { readerOnly: flag('--reader-only') })); process.exit(0); }
  // (read only: each ledger set's readings of the legs asked, stale, unread or unrepeated today, one JSON line last: staleToday)
  if (staleTodayAsked) {
    const legs = (legsAsked || 'figma,self,second').split(',');
    if (!legs.length || legs.some((l) => !['figma', 'self', 'second'].includes(l))) { console.error('--stale-today judges the figma, self and second legs: --legs names some of them'); process.exit(2); }
    await answer(await staleToday(where, label, legs)); process.exit(0);
  }
  // the screens leg: each stored screen drawn into a copy of the screens file, read back and compared (drawScreens)
  if (screensAsked) {
    if (redraw) { console.error('refused: --redraw is a component draw\'s; --screens keeps none, and draws every screen asked for at every run (--redraw-templates rebuilds a template)'); process.exit(2); }
    if (!into) { console.error('usage: eval.mjs --project <label> --screens --draw <fileKey of a copy of the screens file, or an empty file> [--reference <git rev>] [--library <fileKey>] [--in-place | --redraw-templates] [--pictures-at <version id>] [screen ids…]'); process.exit(2); }
    req('../shared/trial.cjs').refuseProjectWrite(where);
    // (a production target refused before anything is read from or written to it: the probe, the lock, the lookups below)
    { const { screenTargetRefusal } = await import('./to-figma.mjs'); const no = screenTargetRefusal(where, label, into, { inPlace }); if (no) { console.error(`refused: ${no}`); process.exit(2); } }
    if (sourceLibrary && sourceLibrary === into) { console.error('refused: --library names the file the screens would be drawn into: the source library is never drawn in'); process.exit(2); }
    await refuseTargetFiles([{ label, scratch: into }]);
    const contract = req('../snapshot/projects.cjs');
    const project = contract.projects().list.find((p) => p.name === label);
    const screensKey = (contract.entries(project.files.screens)[0] || {}).key;
    const settings = contract.fileSettings([project], [screensKey]);
    const { figmaExec, statusOf, running, call } = await import('../figma-audit/services.mjs');
    const { screensCode } = await import('../snapshot/mcp.mjs');
    // a service of this checkout's code the file is connected to, if one is running; a service of another checkout is
    // never borrowed: it would answer with that checkout's code (services.mjs vouch). None: the cloud, the backup
    const ours = async () => { for (const svc of running()) { try { await call(svc, '/status'); if (((await statusOf(svc, { timeout: 3000 })).files || []).some((f) => f.fileKey === into)) return svc; } catch { /* another checkout's, or gone */ } } return null; };
    // (in Figma's cloud no Figma app or service: the drawing, the readback and the saved version each through the file's
    // one cloud runner, lend.mjs cloudRunner, as to-figma's own calls are)
    // (the bridge by default; the cloud where TOOLKIT_DRAW_ROUTE=cloud asks, or as the backup where no bridge is connected
    // to the file: the user, 2026-12-11, "cloud is backup when bridge unavailable", as for components)
    let cloud = (() => { try { return drawRoute() === 'cloud'; } catch (e) { console.error(e.message); process.exit(2); } })();
    let svc = cloud ? { cloud: true } : await ours();
    // (no bridge of this checkout connected: a bridge unfit for a cause of its own, so the route is the one owner's, chooseRoute:
    // the cloud as the backup, or refused where TOOLKIT_DRAW_ROUTE=bridge asks for the bridge alone, never a request to run
    // the plugin again (2026-12-07); report 4067e459 R3)
    if (!svc) {
      const r = chooseRoute(process.env, [{ ok: false, check: 'connected', cause: 'plugin', said: `no Desktop Bridge of this checkout is connected to ${into}` }]);
      if (r.refuse || r.route !== 'cloud') { console.error(`refused: ${r.said || `no Desktop Bridge of this checkout is connected to ${into}, and the route chosen is ${r.route}`}`); process.exit(2); }
      cloud = true; svc = { cloud: true }; process.env.TOOLKIT_DRAW_ROUTE = 'cloud'; console.log(r.said);
    }
    // (a bridge connected is probed as --draw probes it, and the route chosen by to-figma chooseRoute, the one owner: one
    // unfit for a cause of its own (imports that do not answer, 2026-12-11) falls back to the cloud, said first)
    // (the measuring slot taken before the bridge is probed: the probe imports through the app the slot guards; let go
    // again where the probe sends the run to the cloud, which waits on Figma's cloud, not this machine)
    const L = await import('../shared/lock.mjs');
    let slot = !cloud && holdsLock({ into, route: 'bridge' }) ? (await L.hold(`eval.mjs ${process.argv.slice(2).join(' ')}`), true) : false;
    if (!cloud) {
      process.env.TOOLKIT_BRIDGE_PORT = String(svc.port);
      const { probe, world } = await import('../figma-audit/probe.mjs');
      const { libraryOf } = await import('../parity/project.mjs');
      // (a source library named (--library): the store's keys are another library's, never the probe's test of this one)
      const health = await probe(label, into, { ...world(where, libraryOf(label).libKey === into, null), ...(sourceLibrary && { keys: [] }),
        lend: async (f, list, ex) => { const L = await import('./lend.mjs'); return L.lend(list, { at: L.lentFile(f), exec: ex, cloud: await L.cloudRunner(where.repo, f, { libKey: libraryOf(label).libKey, into: f }) }); } });
      const taken = chooseRoute(process.env, health);
      if (taken.said) console.log(taken.said);
      // (refused after the probe's lend kept its parts in a project's own file: cleared first, §D 29)
      if (taken.refuse) {
        const { productionFile } = await import('../shared/cloud-draw.mjs');
        if (productionFile(into)) { const { FORGET } = await import('../snapshot/mcp.mjs'); await (await (await import('./lend.mjs')).cloudRunner(where.repo, into, { into, keep: false }))(FORGET, 60000, { does: 'reads', leaves: 'forget' }).catch((e) => console.error(`what the probe kept in ${into} was not cleared (${String(e && e.message || e).split('\n')[0]})`)); }
        process.exit(1);
      }
      if (taken.route === 'cloud') { cloud = true; svc = { cloud: true }; process.env.TOOLKIT_DRAW_ROUTE = 'cloud'; }
      else for (const l of warnings(health)) console.log(l);
    }
    // (a measuring slot as --draw takes one: every bridge drawing does, a cloud one, which waits on Figma's cloud, not)
    if (slot && cloud) { L.release(); slot = false; }
    if (!slot && holdsLock({ into, route: cloud ? 'cloud' : 'bridge' })) await L.hold(`eval.mjs ${process.argv.slice(2).join(' ')}`);
    let exec;
    if (cloud) {
      const { libraryOf } = await import('../parity/project.mjs');
      const runner = await (await import('./lend.mjs')).cloudRunner(where.repo, into, { libKey: libraryOf(label).libKey, into }).catch((e) => { console.error(e.message); process.exit(2); });
      exec = (code, ms, long, says = { does: 'reads' }) => runner(code, ms, says);
      console.log(`drawing through Figma's cloud: no Figma app needed`);
    } else {
      process.env.TOOLKIT_BRIDGE_PORT = String(svc.port);
      exec = (code, ms, long, says = { does: 'reads' }) => figmaExec(svc, into, code, ms, { long, ...says });
    }
    // (a call that says nothing of itself is judged by its code; one whose code builds as it reads names the kind of what it leaves: draw-target.mjs KINDS)
    // (the readback of the drawn screens is one call, as the snapshot's screens read is: allowed long, LONG_MS)
    const readBack = (ids) => exec(screensCode(settings, ids), 600000, 'the drawn screens read back in one call, as the screens snapshot reads them (mcp.mjs screensRun)', { does: 'reads', leaves: 'snapshot' });
    // the version the pictures are read at: the screens file as it stood when the reference was taken (the store's
    // snapshotAt for that file, at the reference's revision), the newest saved version at or before it (--pictures-at names one)
    let at = templatesAt;
    if (!at) {
      try {
        const rel = path.relative(where.repo, where.paths.index);
        const index = JSON.parse(reference ? execFileSync('git', ['-C', where.repo, 'show', `${reference}:./${rel}`], { encoding: 'utf8', maxBuffer: 1 << 28 }) : fs.readFileSync(where.paths.index, 'utf8'));
        const when = Date.parse(((index.screens || {})[screensKey] || {}).snapshotAt || '');
        const { tokenFor } = req('../snapshot/version.cjs');
        const res = await fetch(`https://api.figma.com/v1/files/${screensKey}/versions?page_size=100`, { headers: { 'X-Figma-Token': tokenFor(where.repo, {}) } });
        const v = res.ok && when ? ((await res.json()).versions || []).filter((x) => Date.parse(x.created_at) <= when).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] : null;
        if (v) { at = v.id; console.log(`pictures read as the screens file stood when the reference was taken: version ${v.id} (${v.created_at})`); }
        else console.log('no saved version of the screens file at the reference\'s time: pictures read as it stands');
      } catch (e) { console.log(`templates: the reference's version not found (${e.message.split('\n')[0]})`); }
    }
    // a node of the screens file over REST, as it stood at the reference's time
    const nodeAt = (id) => {
      const { tokenFor } = req('../snapshot/version.cjs');
      return fetch(`https://api.figma.com/v1/files/${screensKey}/nodes?ids=${encodeURIComponent(id)}${at ? `&version=${encodeURIComponent(at)}` : ''}`, { headers: { 'X-Figma-Token': tokenFor(where.repo, {}) } });
    };
    // each screen's pictures, read over REST from the screens file as it stood at the reference's time (never from the
    // copy, whose frames an earlier run may have drawn over without them)
    const picturesAt = async (id) => {
      try {
        const res = await nodeAt(id);
        if (!res.ok) { console.log(`pictures of ${id}: Figma answered ${res.status}; drawn without them, each a row`); return []; }
        const d = Object.values((await res.json()).nodes || {})[0];
        return (await import('./rest-walk.mjs')).picturesOf(d && d.document);
      } catch (e) { console.log(`pictures of ${id}: ${e.message.split('\n')[0]}; drawn without them, each a row`); return []; }
    };
    // (each page loaded by itself: Figma's cloud refuses loadAllPagesAsync, and the lookup found nothing there, a template
    // drawn a second time)
    const named = async (names) => { const got = await exec(`const out = {}; for (const p of figma.root.children) { await p.loadAsync(); for (const n of p.children) if (n.type === 'COMPONENT' && ${JSON.stringify(names)}.includes(n.name) && !out[n.name]) out[n.name] = n.id; } return out;`, 60000).catch((e) => { throw new Error(`the screens file's own templates could not be looked up (${String(e && e.message || e).split('\n')[0]}): refused, so none is drawn twice`); }); if (!got || typeof got !== 'object' || Array.isArray(got)) throw new Error(`the screens file's own templates could not be looked up (${JSON.stringify(got).slice(0, 120)}): refused, so none is drawn twice`); return got; };
    // a template's own boolean properties and the layer each shows, as the screens file held them at the reference's
    // time (REST: its componentPropertyDefinitions, and each of its own layers' componentPropertyReferences, never one
    // inside a library instance it holds), each layer by name and same-named sibling
    const templatePropsAt = async (id) => {
      try {
        const res = await nodeAt(id);
        if (!res.ok) { console.log(`templates: ${id}'s properties not read (REST ${res.status}): its booleans left unbound`); return null; }
        const d = Object.values((await res.json()).nodes || {})[0], doc = d && d.document;
        if (!doc || !doc.componentPropertyDefinitions) { console.log(`templates: ${id} has no properties in the screens file${at ? ` at ${at}` : ''}: its booleans left unbound`); return null; }
        const out = {}, bare = (k) => k.replace(/#[^#]*$/, '');
        for (const [k, def] of Object.entries(doc.componentPropertyDefinitions)) if (def.type === 'BOOLEAN') out[bare(k)] = { type: 'BOOLEAN', default: def.defaultValue, layers: [] };
        const walk = (n, at) => { const seen = {}; for (const c of n.children || []) { const kk = seen[c.name] = (seen[c.name] ?? -1) + 1, here = [...at, [c.name, kk, n.children.filter((x) => x.name === c.name).length]]; const v = c.componentPropertyReferences && c.componentPropertyReferences.visible; if (v && out[bare(v)]) out[bare(v)].layers.push(here); if (c.type !== 'INSTANCE') walk(c, here); } };
        walk(doc, []);
        return Object.keys(out).length ? out : null;
      } catch (e) { console.log(`templates: ${id}'s properties not read (${String(e && e.message || e).split('\n')[0]}): its booleans left unbound`); return null; }
    };
    const exists = async (ids) => { const got = await exec(`const out = []; for (const id of ${JSON.stringify(ids)}) { try { if (await figma.getNodeByIdAsync(id)) out.push(id); } catch (e) { /* none */ } } return out;`, 60000); if (!Array.isArray(got)) throw new Error(`which screens the file still holds could not be read (${JSON.stringify(got).slice(0, 120)}): refused, never taken as all there`); return got; };
    // (drawn into a project's own file, in place, on either route (the bridge route's lends keep through the cloud too):
    // what the runs kept there is cleared when this run ends, success or failure, §D 29)
    const clearKept = async () => { const { productionFile } = await import('../shared/cloud-draw.mjs'); if (!productionFile(into)) return; const { FORGET } = await import('../snapshot/mcp.mjs'); await exec(FORGET, 60000, undefined, { does: 'reads', leaves: 'forget' }).catch((e) => console.error(`what the runs kept in ${into} was not cleared (${String(e && e.message || e).split('\n')[0]})`)); };
    // (this run clears what its screens' drawings keep in a project's file, clearKept: they may keep there, §D 29)
    process.env.TOOLKIT_CLEARS_KEPT = clearsKept(into, 'eval');
    let r;
    try { r = await drawScreens(where, label, into, { reference, inPlace, redrawTemplates, pictures: picturesAt, exists, named, templateProps: templatePropsAt, library: sourceLibrary, only: argv.filter((a) => !a.startsWith('--')), readBack }); } finally { await clearKept(); }
    if (r.refused) { console.error(`refused: ${r.refused}`); process.exit(2); }
    const out = path.join(where.projectDir, 'round-trip', 'screens.json');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), ...r }, null, 1) + '\n');
    for (const x of r.results) console.log(x.unread ? `${x.screen}: unread (${x.unread})` : `${x.screen}: ${x.rows.length ? `${x.rows.length} row(s) where the drawing differs from the stored screen` : 'as stored'}${(x.overrides || []).length ? `; ${x.overrides.length} of the original's custom overrides not carried (a library layer hidden by hand)` : ''}${(x.figmaRefused || []).length ? `; ${x.figmaRefused.length} binding(s) Figma refuses, drawn as their value` : ''}${x.missing.length ? `; not drawn from the library: ${x.missing.slice(0, 4).join(', ')}${x.missing.length > 4 ? ' …' : ''}` : ''}${takenSaid(x.taken)}`);
    const same = r.results.filter((x) => !x.unread && !x.rows.length).length;
    console.log(`screens: ${r.drawn} drawn into ${into}${r.failed.length ? `, ${r.failed.length} not drawn` : ''}; ${same} of ${r.results.length} read back as stored; the rows in ${path.relative(where.repo, out)}`);
    process.exit(r.failed.length || same < r.results.length ? 1 : 0);
  }
  if (makePanel || makeHeld || into || self || second || browser || refreshing || accept || round) req('../shared/trial.cjs').refuseProjectWrite(where);
  if (into) refuseDrawInto(label, into);
  // the components a panel or a held-out set is picked from, each with its page and whether it is hidden from publishing
  const paged = (list) => {
    let index = {}; try { index = JSON.parse(fs.readFileSync(where.paths.index, 'utf8')).components || {}; } catch { /* no index: no pages */ }
    return list.map(({ folder, contract }) => ({ folder, page: (index[folder] || {}).page, hidden: hiddenFromPublishing(contract.component) }));
  };
  if (makePanel) {
    // fixed once made: a panel that moved would make the trend it exists for compare other components
    if (readPanel(where.projectDir)) { console.error(`${panelFile(where.projectDir)} exists: a panel is fixed once made`); process.exit(2); }
    const selfDir = path.join(where.projectDir, 'round-trip', 'self', 'from-code');
    const read = (() => { try { return fs.readdirSync(selfDir).map((f) => f.replace(/\.json$/, '')); } catch { return []; } })();
    const components = pickPanel(paged(contracts(where)), read, Math.max(1, +makePanel || 30));
    if (!components.length) { console.error(`${label}: no components to pick from (snapshot the library first)`); process.exit(2); }
    fs.mkdirSync(path.dirname(panelFile(where.projectDir)), { recursive: true });
    fs.writeFileSync(panelFile(where.projectDir), JSON.stringify({ made: new Date().toISOString().slice(0, 10), how: 'eval.mjs --make-panel: components already read, then one per page in a fixed hash order', components }, null, 2) + '\n');
    console.log(`${label}: a panel of ${components.length} written to ${panelFile(where.projectDir)}`);
    process.exit(0);
  }
  if (makeHeld) {
    const p = readPanel(where.projectDir);
    if (!p) { console.error(`no panel at ${panelFile(where.projectDir)}: a held-out set is drawn from beside one; make it first with --make-panel 30`); process.exit(2); }
    if (fs.existsSync(heldOutFile(where.projectDir))) { console.error(`${heldOutFile(where.projectDir)} exists: a held-out set is fixed once made`); process.exit(2); }
    // (none of the panel's preference for components already read: those are the ones worked on, which a guard must not favour)
    const components = pickPanel(paged(contracts(where).filter(({ folder }) => !p.includes(folder))), [], +makeHeld, heldSeed);
    if (!components.length) { console.error(`${label}: no component off the panel to pick from`); process.exit(2); }
    fs.writeFileSync(heldOutFile(where.projectDir), JSON.stringify({ made: new Date().toISOString().slice(0, 10), how: 'eval.mjs --make-held-out: components off the panel, one per page in a hash order salted by the seed', seed: heldSeed, components }, null, 2) + '\n');
    console.log(`${label}: a held-out set of ${components.length} written to ${heldOutFile(where.projectDir)}`);
    process.exit(0);
  }
  let p = null;
  if (panel) {
    p = readPanel(where.projectDir);
    if (!p) { console.error(`no panel at ${panelFile(where.projectDir)}: make one with --make-panel 30`); process.exit(2); }
  }
  // (a library with no held-out set draws its panel alone, and says so: drawAll passes --held-out to every library)
  // (one that does not read is said and the panel drawn alone: a held-out file never stops the panel's draw)
  let held = null;
  if (heldOut) { try { held = readHeldOut(where.projectDir); } catch (e) { console.log(`${label}: held-out set refused (${e.message}): the panel alone`); } }
  if (heldOut && !held && fs.existsSync(heldOutFile(where.projectDir)) === false) console.log(`${label}: no held-out set (${heldOutFile(where.projectDir)}): the panel alone; make one with --make-held-out 10`);
  // (names typed beside --panel narrow it to them: panelNames)
  // (a round line is the whole panel's trend, so a narrowed panel refuses --round; a held-out set beside names is left
  // out, said)
  if (panel && argv.length && round) { console.error('--round measures the whole panel: give no component names beside --panel --round'); process.exit(2); }
  if (panel && argv.length && held) console.log(`${label}: the held-out set left out: the panel narrowed to ${argv.length} named component(s)`);
  if (panel) argv.splice(0, argv.length, ...panelNames(argv, p, held));
  else if (held) argv.push(...held.filter((c) => !argv.includes(c)));
  // a panel shrinks only out loud; a name typed that the library has not refuses, since a run that matched nothing
  // drew and measured nothing and still ended 0 (2026-11-23: thirty names passed as one word)
  { const { said, refused } = unknownNames(argv, contracts(where).map(({ folder }) => folder), panel ? readPanel(where.projectDir) : [], held || []);
    for (const line of said) console.log(line);
    if (refused.length) { console.error(`no such component: ${refused.join(', ')} (one folder name per argument)`); process.exit(2); } }
  // a trial copy's reading stands for its original only where both hold the same stored specs, those of the components it
  // places included: said before any is read (figma.json alone: a contract kept apart from its spec
  // is not compared, and a placed component with no contract.json is not found)
  if ((self || second || refreshing) && where.paths.components && fs.existsSync(where.paths.components)) {
    const x = req('../shared/trial.cjs').specsApart(where.paths.components, argv.length ? withPlaced(where.paths.components, argv) : contracts(where).map(({ folder }) => folder));
    if (x && x.apart.length) console.log(`warning: ${x.apart.length} stored figma.json, among those asked for and what they place, differ(s) from the original's (${x.from}), so a reading of one, or of what places it, says nothing of the one there: ${x.apart.join(', ')}`); }
  // the official contracts as today's derive.cjs writes them: one written by an older derive (a change to it since, the
  // store not rewritten) holds the design side to yesterday's rules while the reading takes today's, so the long legs
  // refuse, and the short ones say so
  { const old = staleContracts(where.paths.components, argv.length ? argv : null);
    if (old.length) { const say = `${old.length} official contract(s) are not what their specs derive now (${old.slice(0, 3).join(', ')}${old.length > 3 ? ', …' : ''}): derive.cjs changed since the store was written; run ${rewriteHint(where.paths.components)}`;
      if (into || self || second || browser || refreshing) { console.error(say); process.exit(2); } console.log(`warning: ${say}`); } }
  // the tokens the code is read with, as the snapshot builds them today: refused as a stale store is, for the same reason
  { const t = await staleTokens(where.repo);
    if (t) { if (t.refuse && (into || self || second || browser || refreshing)) { console.error(t.said); process.exit(2); } console.log(`warning: ${t.said}`); } }
  // a library walked behind today's plugin (libraryBehind): its Figma leg is no measure, so a draw is refused before it
  // starts, as the report would call every reading of it stale; seen: two libraries drawn 30 of 30, then stale at the push
  { const b = behindRefusal(where.paths.tokens, walkVersion(), !!into);
    if (b) { if (b.refuse) { console.error(`${label}: ${b.said}`); process.exit(2); } console.log(`warning: ${b.said}`); } }
  if (into) await refuseTargetFiles([{ label, scratch: into }]);
  // a draw holds its file's lock first (shared/lock.mjs holdKey, by the file key): a second draw into the same file waits
  // for it, saying for whom, while draws into other files go on side by side; it is let go with the process
  if (into) await (await import('../shared/lock.mjs')).holdKey('draw', into, `eval.mjs ${process.argv.slice(2).join(' ')}`, { say: (l) => console.log(l) });
  // the long legs hold the one measuring lock, niced (tools/shared/lock.mjs); from-code, run under it, does not wait
  if (holdsLock({ into, self, second, browser, refreshing, route: into ? (() => { try { return drawRoute(); } catch { return null; } })() : null })) await (await import('../shared/lock.mjs')).hold(`eval.mjs ${process.argv.slice(2).join(' ')}`, { short: shortRead({ self, second, into, browser, refreshing, panel, heldOut, mutate, names: argv }) });
  let broker = null;
  // (this run clears what its drawings keep in a project's own file when it ends, so the drawings may keep there, §D 29)
  if (into) process.env.TOOLKIT_CLEARS_KEPT = clearsKept(into, 'eval');
  let fallBack = null, fallBroker = null;
  if (into) {
    let route = (() => { try { return drawRoute(); } catch (e) { console.error(e.message); process.exit(2); } })();
    const { libraryOf } = await import('../parity/project.mjs');
    if (route === 'bridge') {
      // the bridge, the default route, proved fit once the file's lock is held (figma-audit/probe.mjs), so no
      // other draw is using the file and a draw that would fail an hour in is refused in seconds; what it could not check is said
      const { probe, world } = await import('../figma-audit/probe.mjs');
      // the project's dashboard started if it is stopped (on demand, dashboards.mjs), and the file waited for until it has
      // dialled it; never with a run's port named. One that cannot start is the probe's to say.
      // (or, none serving it, a running service the file is already connected to, borrowed for the run's drawing as a run's
      // own port is, TOOLKIT_BRIDGE_PORT: one started beside it, the open plugin would not dial, services.mjs ensureServiceFor)
      if (!process.env.TOOLKIT_BRIDGE_PORT && where.port) { const { ensureServiceFor } = await import('../figma-audit/services.mjs'); const s = await ensureServiceFor(where.audit, { fileKey: into, borrow: true }).catch(() => null); if (s && s.borrowed) process.env.TOOLKIT_BRIDGE_PORT = String(s.port); }
      // the library's own file draws its components from itself, so no import is asked of the bridge there
      // (a project that states no port has no service of its own: the one fix is the run that starts one for its draw)
      // (in another file, the library's keys it checks imported through the cloud first, as the drawing's are: lendable)
      const health = await probe(label, into, { ...world(where, libraryOf(label).libKey === into, where.port ? null : `draw through node tools/component-contract/eval.mjs --projects ${label} --draw, which starts a service for the run and stops it after`),
        lend: async (f, list, exec) => { const L = await import('./lend.mjs'); return L.lend(list, { at: L.lentFile(f), exec, cloud: await L.cloudRunner(where.repo, f, { libKey: libraryOf(label).libKey, into: f }) }); } });
      // (the route chosen from it, to-figma.mjs chooseRoute: a bridge unfit for a cause of its own falls back to the cloud,
      // said first, the measuring slot this process took for the bridge let go where no leg of the run needs it (a cloud
      // draw alone takes none, holdsLock; one held by a parent run stays its own), and the route set
      // for the rest of the run and its children; a cause the cloud shares refuses: its one line, nothing drawn or written)
      const taken = routeTaken(chooseRoute(process.env, health), { legs: holdsLock({ into, self, second, browser, refreshing, route: 'cloud' }) });
      if (taken.say) console.log(taken.say);
      if (taken.exit) process.exit(taken.exit);
      route = taken.route;
      await lockFor(taken);
      if (route === 'bridge') for (const h of health.filter((x) => x.skipped)) console.log(`the bridge's ${h.check} check had nothing to check: ${h.said}`);
      if (route === 'bridge') for (const l of warnings(health)) console.log(l);
      // (passed with a warning, an import that never answered: whether the cloud could take the run if a drawing's import
      // goes unanswered on its retry too, asked now, before any drawing (cloudFallBack); its session kept for the switch)
      if (route === 'bridge' && warnings(health).length) {
        const cd = await import('../shared/cloud-draw.mjs'), token = req('../snapshot/version.cjs').tokenFor(where.repo, {});
        let b = null;
        fallBack = await cloudFallBack({ token, trial: async () => { b = await cd.startBroker(); await cd.cloudExec(into, token, { run: cd.brokered(b.port), keep: false })('return 1;', 60000, { does: 'reads' }); } });
        if (fallBack.cloud) fallBroker = b; else if (b) b.stop();
      }
    }
    if (route === 'cloud') {
      // Figma's cloud, asked for or the bridge's backup: one session for the run's drawings (the broker), its sign-in asked once before any
      // is drawn, so a lapsed one stops the run with its reason, nothing drawn
      const cd = await import('../shared/cloud-draw.mjs');
      broker = await cd.startBroker();
      process.env.TOOLKIT_CLOUD_BROKER = String(broker.port);
      const token = req('../snapshot/version.cjs').tokenFor(where.repo, {});
      if (!token) { console.log('refused: the cloud route reads its answers over REST, and this machine has no Figma token: bin/set-key figma'); process.exit(1); }
      try { await cd.cloudExec(into, token, { run: cd.brokered(broker.port), keep: cd.keepsIn(into, { libKey: libraryOf(label).libKey, into }) })('return 1;', 60000, { does: 'reads' }); } catch (e) { console.log(`not drawn through Figma's cloud: ${e.message}`); process.exit(1); }
      console.log(`drawing through Figma's cloud (one session for the run, port ${broker.port})`);
    }
  }
  if (into) {
    const t0 = Date.now(), drawnNow = new Set(), redrawn = new Set(), undrawn = new Map();
    // (each library's last publish, read once for the run: a drawing made at another is never kept, publishedMoved)
    const published = await publishedNow(where, label);
    // (and whether what would be kept still stands in the file drawn into, the private parts this run adds among it)
    const scratch = redraw ? null : await scratchFor(where, into, argv);
    // (a draw that throws still clears what it kept and stops its session, below, before the error goes on)
    let thrown = null, ended = null; const codeBefore = process.exitCode;
    try {
      // (an import unanswered on its retry too, the cloud able to reach the file: the run drawn again through the cloud,
      // whole, as chooseRoute sent it before the probe passed such a bridge; each reading on one route, routeMoved)
      const given = { redraw, published, scratch, drawnNow, redrawn, undrawn };
      ended = draw(where, label, into, argv, { ...given, fallBack });
      if (ended === 'cloud') {
        const taken = routeTaken({ route: 'cloud', said: "drawn through Figma's cloud instead, the backup (a reading the bridge drew is stale on this route, routeMoved, so it is drawn again)" }, { legs: holdsLock({ into, self, second, browser, refreshing, route: 'cloud' }) });
        console.log(taken.say);
        await lockFor(taken);
        broker = fallBroker; fallBroker = null; process.env.TOOLKIT_CLOUD_BROKER = String(broker.port);
        console.log(`drawing through Figma's cloud (one session for the run, port ${broker.port})`);
        drawnNow.clear(); undrawn.clear(); process.exitCode = codeBefore; // (the bridge pass's failures are drawn again here, so only this pass's own count)
        // (the same answer on what stands, and what the first pass drew, `redrawn`, which that answer is from before)
        ended = draw(where, label, into, argv, given);
      }
    } catch (e) { thrown = e; }
    if (fallBroker) { fallBroker.stop(); fallBroker = null; }
    // (what the cloud's turns cost, for the run: its line, per component drawn)
    if (broker) {
      const x = await broker.spent();
      if (x) console.log(`cloud: ${x.turns} turn(s) in ${Math.round((Date.now() - t0) / 1000)} s, $${x.cost.toFixed(4)}${drawnNow.size ? `, $${(x.cost / drawnNow.size).toFixed(4)} and ${Math.round((Date.now() - t0) / 1000 / drawnNow.size)} s a component` : ''}`);
      // (drawn into a project's own registered file, its library drawn in itself: what the run's drawings kept there, their
      // code's parts and large answers, cleared before the session ends, §D 29; a scratch or a copy keeps them for the next)
      const cd = await import('../shared/cloud-draw.mjs');
      if (cd.productionFile(into)) {
        const { FORGET } = await import('../snapshot/mcp.mjs');
        try { await cd.cloudExec(into, req('../snapshot/version.cjs').tokenFor(where.repo, {}), { run: cd.brokered(broker.port), keep: false })(FORGET, 60000, { does: 'reads', leaves: 'forget' }); console.log(`cleared what the drawings kept in ${into}`); } catch (e) { console.log(`what the drawings kept in ${into} was not cleared (${String(e && e.message || e).split('\n')[0]})`); }
      }
      broker.stop();
    }
    if (thrown) throw thrown;
    // (nothing drawn and nothing read: no round to record)
    if (ended === 'unread') process.exit(1);
    console.log(`this run: ${redrawn.size} drawn, ${[...drawnNow].filter((f) => !redrawn.has(f)).length} kept, ${undrawn.size} not drawn`);
    { const why = await noteScratch(where, into, [...redrawn]); if (why) console.log(`${into}: its version after this run's draws not noted (${why})`); }
    // the leg's count as the run leaves it, a ledger line with the toolkit's commit (figmaRoundLines), so a fall between two
    // draws is bisected by commit; measured on the Figma leg's own inputs alone, as the report reads them (figmaToday)
    // (the held-out set measured apart: its own line, `set: held-out`, its counts alone, no component named in it; each
    // component to the set the library's own files put it in, whatever the flags: ledgerSets, drawLedger)
    const file = roundsFile(where.projectDir), figmaOf = {};
    try {
      const folders = contracts(where).map(({ folder }) => folder);
      const sets = ledgerSets(argv.length ? argv : folders, librarySets(where.projectDir, folders, held));
      const lineOf = (names, set) => { const fm = measure(where, names, { figma: figmaToday(where, label, names) }); Object.assign(figmaOf, (fm.legs || {}).figma || {}); return figmaRoundLines(label, fm, { commit: toolkitCommit(), date: new Date().toISOString(), at: 'draw', set, route: drawRoute() }); };
      // (each line held to the last round of its set from origin/main, read before this one is appended: roundFlips)
      let before = [];
      try { before = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }); } catch { /* none yet */ }
      // a component that was the same at the last round from origin/main and is not now fails the draw, by name, unless a
      // Figma-shape trailer since that round names it (offline-figma.mjs shapeExcuses, a private library by its alias)
      const onMain = (c) => spawnSync('git', ['-C', HERE, 'merge-base', '--is-ancestor', c, 'origin/main'], { stdio: 'ignore' }).status === 0;
      const excusedOf = async (l, base) => {
        if (!base || !Array.isArray(base.sameSet)) return new Map();
        const O = await import('./offline-figma.mjs'), open = O.publicRoot(req('../snapshot/projects.cjs').root());
        return O.shapeExcuses(O.TOOLKIT, base.commit, () => held || [], (lib) => (!open && lib === req('../shared/privacy.cjs').aliasOf(label) ? label : lib), (lib) => !open && lib === label).excused;
      };
      const r = await drawLedger(sets, { lineOf, baseOf: (set) => figmaBase(before, set, onMain), excusedOf, drawn: drawnNow, undrawn, rowsOf: (c) => figmaOf[c], append: (lines) => { fs.appendFileSync(file, lines.map((l) => JSON.stringify(l) + '\n').join('')); for (const l of lines) console.log(roundSaid(l, file)); } });
      for (const x of r.said) console.log(x);
      if (r.flipped) process.exitCode = 1;
    } catch (e) {
      const why = String(e.message).split('\n')[0];
      if (e.ledger) { for (const x of e.ledger.said) console.log(x); console.log(`round: the flip check stopped (${why}): its line(s) appended, marked unjudged, never a base`); process.exitCode = 1; }
      else console.log(`round: no ledger line for the Figma leg (${why})`);
    }
    process.exit();
  }
  if ([self, second, browser, refreshing].filter(Boolean).length > 1) { console.error('--self, --second, --browser and --refresh are each a run of their own'); process.exit(2); }
  // the refusals a mapping earns with no browser opened (a finding about its component, from-code's exit 3), as the gate and
  // bin/check read them: { component: { kind, message } }
  if (refusalsOnly) { const r = await precheckRefusals(label, argv); if (outcomesFile) fs.writeFileSync(outcomesFile, JSON.stringify(r)); else await answer(r); process.exit(); }
  if (refreshing) {
    const legs = legsAsked ? legsAsked.split(',') : REFRESH_LEGS;
    if (!legs.length || legs.some((l) => !REFRESH_LEGS.includes(l))) { console.error(`--refresh reads again the ${REFRESH_LEGS.join(', ')} legs: --legs names some of them`); process.exit(2); }
    const r = await refresh(where, label, argv, { legs, jobs: jobsGiven ? opts.jobs : 4 });
    process.exit(r.still || r.stopped ? 1 : 0);
  }
  if (browser && (twice || opts.changed)) { console.error('--browser reads the project\'s code each time: --twice and --changed are the self leg\'s'); process.exit(2); }
  if (browser) { await readSelf(where, label, argv, false, { ...opts, browser: true }); process.exit(); }
  if (self && twice) { process.exit(await readTwice(where, label, argv, { jobs: opts.jobs })); }
  if (self) { await readSelf(where, label, argv, false, opts); process.exit(); }
  if (second) { await readSelf(where, label, argv, true, opts); process.exit(); }
  // what a self reading is read from today, so one read from other inputs or under another Chrome is said stale
  // (a report or accept of the whole library leaves its held-out set out, said: those readings are watched on the draw's
  // line of their own, never accepted nor gated on)
  // (one that exists and does not read refuses an accept or a check, which would take its readings in: never silently)
  let heldAll = []; try { heldAll = readHeldOut(where.projectDir) || []; } catch (e) {
    if (accept || check) { console.error(`${label}: held-out set unreadable (${e.message}): fix or remove ${heldOutFile(where.projectDir)} before --accept or --check`); process.exit(2); }
    console.log(`${label}: held-out set unreadable (${e.message}): none left out`); }
  const scopeAll = reportScope(panel ? argv : null, contracts(where).map(({ folder }) => folder), heldAll);
  // (what was accepted is read over the same scope, so a check, a diff and an accept see the components measured)
  const onlyAll = panel ? argv : heldAll.length ? scopeAll : null;
  if (!panel && heldAll.length && !scopeAll.length) { console.error(`${label}: the held-out set holds every component: nothing left to report`); process.exit(2); }
  if (!panel && heldAll.length) console.log(`${label}: the held-out set's ${heldAll.length} left out of this report`);
  const today = await todayBuilt(label, where, scopeAll);
  const drawnElsewhere = otherRoutes(today.figma, readTaken(where.projectDir).figma);
  if (pinned) {
    today.figma = onOwnRoute(today.figma, readTaken(where.projectDir).figma);
    for (const [route, fs_] of Object.entries(drawnElsewhere)) console.log(`  ${fs_.length} drawn by the ${route} route, not today's, held to it (info: a push asks for no new drawing over the route): ${fs_.slice(0, 3).join(', ')}${fs_.length > 3 ? ', …' : ''}`);
  }
  // (the readings' keys just before the measure, so the round binds only readings this measure read: withReadings)
  const before = readingKeysNow(where.projectDir), mAll = measure(where, scopeAll, today, { pinned });
  // (with --held-out, the panel alone is reported and diffed; the held-out set is the round's own lines: reportView)
  const { m, scope, only, said } = reportView(mAll, scopeAll, onlyAll, held);
  report(label, m, fields, byCause);
  for (const l of said) console.log(`${label} ${l}`);
  const byFolder = new Map(contracts(where).map(({ folder, contract }) => [folder, contract]));
  // (the parity mappings' a11y: waivers)
  let waivers = new Map();
  try { const { loadParity } = await import('../parity/project.mjs'), { waiversByFolder } = await import('../parity/waivers.mjs'); waivers = waiversByFolder((await loadParity(label)).targets); } catch { /* no parity mappings: nothing waived */ }
  const selfDir = path.join(where.projectDir, 'round-trip', 'self', 'from-code'), judged = (dirs, names) => accessibilityOf(dirs, names, (f) => byFolder.get(f), (f) => waivers.get(f));
  for (const [leg, o] of Object.entries(await judged({ browser: path.join(where.projectDir, 'parity', 'from-code'), self: selfDir }, scope))) if (o.judged || o.noKind || o.unread) console.log(accessibilityLine(label, leg, o));
  // (a round of --projects: one ledger line per leg, measured as the report above measures it)
  if (round) { const at = { commit: toolkitCommit(), date: new Date().toISOString(), unchecked: uncheckedLegs(today) };
    const lines = reportRound(where, label, mAll, at, scopeAll, held, before); fs.appendFileSync(roundsFile(where.projectDir), lines.map((l) => JSON.stringify(l) + '\n').join('')); console.log(`round: ${lines.length} line(s) appended to ${roundsFile(where.projectDir)}`);
    // (and what it is worth beside what it was made from: accessibility and the static gates, a land's parts of ships.mjs with them, over every
    // component of the round, appended after, so a drawing that throws never loses the legs' lines)
    const { staticOfProject, staticLine, qualityRoundLines, sizeLines, sizedBefore } = await import('./static-gates.mjs');
    const { self: ax } = await judged({ self: selfDir }, scopeAll), st = await staticOfProject(where, scopeAll), after = readingKeysNow(where.projectDir).self;
    const worth = qualityRoundLines(label, at, ledgerSets(scopeAll, librarySets(where.projectDir, [...byFolder.keys()], held)), { ax, st, stale: scopeAll.filter((c) => mAll.legs.self?.[c]?.stale), before: before.self, after });
    const kept = fs.readFileSync(roundsFile(where.projectDir), 'utf8');
    fs.appendFileSync(roundsFile(where.projectDir), worth.map((l) => JSON.stringify(l) + '\n').join(''));
    // (each large change of size with its cause, shown and judged by nothing; a held-out component is never named)
    for (const l of worth) for (const said of sizeLines(l.set ? `${label}: ${l.set}` : label, sizedBefore(kept, l.set), l, { named: !l.set })) console.log(said);
    console.log(staticLine(label, st)); console.log(`round: ${worth.length} accessibility line(s) appended to ${roundsFile(where.projectDir)}`); }
  // (its own process: mutate.mjs imports this module, which is still running here). Under --check a kind caught under
  // mutate.mjs's floor fails the check (rc 1); a run that died, or ended with no status, fails it as an error (rc 2)
  const mutated = mutate && mutateVerdict(spawnSync(process.execPath, [path.join(HERE, 'mutate.mjs'), '--project', label, '--sample', String(mutate.sample), '--seed', String(mutate.seed), ...(check ? ['--check'] : [])], { stdio: 'inherit' }).status, check);
  if (mutated === 'error') { console.error('the mutation run failed (see above): nothing diffed, accepted or checked'); process.exit(2); }
  const file = path.join(m.home, 'round-trip', 'accepted.json');
  const now = counts(m.legs);
  const causesFile = path.join(m.home, 'round-trip', 'accepted-causes.json');
  const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  if (showDiff) {
    const was = readJson(file), why = readJson(causesFile);
    if (!was && !accept) { console.log(`no accepted counts at ${file}: run with --accept once`); process.exit(1); }
    if (!was) console.log('no accepted counts yet: this accept is the first');
    else {
      if (!why) console.log(`no accepted causes at ${causesFile} (accepted before they were kept): counts only`);
      for (const l of diff(now, only ? scoped(was, only) : was, causesOf(m.legs), only ? scoped(why, only) : why || {})) console.log(l);
    }
  }
  const stale = staleOf(m.legs), nStale = Object.values(stale).reduce((a, l) => a + l.length, 0);
  if (accept) {
    // a stale reading is not measured: accepted, its count would drop out of accepted.json unseen. Refused, unless asked
    // for or named given up (--lose); a component accepted as the same that is not now is given up only by name; a
    // panel's accept replaces its own components' counts and keeps every other's; one gone from the library leaves
    // (acceptOutcome)
    const was = readJson(file);
    const out = acceptOutcome(was, readJson(causesFile), now, causesOf(m.legs), m.legs, { only, lose, acceptStale, store: contracts(where).map(({ folder }) => folder), held: heldAll });
    if (out.refused) { console.error(`refused: ${out.refused}${keepRoute(drawnElsewhere, stale.figma)}`); process.exit(2); }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(out.counts, null, 2) + '\n');
    fs.writeFileSync(causesFile, JSON.stringify(out.causes, null, 2) + '\n');
    console.log(`accepted: ${path.relative(process.cwd(), file)}`);
    for (const l of out.given) console.log(`  given up as the same: ${l.leg} ${l.component} (${l.why})`);
    for (const l of out.dropped) console.log(`  dropped by --lose: ${l.leg} ${l.component} (accepted at ${l.was}, not read now)`);
    // (and the Figma leg's count as accepted, a ledger line of its own: the round's line, where this run wrote one, already is)
    // (split into the library's sets as a draw's lines are, ledgerSets: a panel accept is the panel's line, an accept of
    // the whole library is the panel's, whole, where it has none; a set measured in part is `partial`)
    if (!round) { const folders = contracts(where).map(({ folder }) => folder), legF = (m.legs || {}).figma || {};
      const lines = setLines(ledgerSets(Object.keys(legF), librarySets(where.projectDir, folders, heldAll)), (names, set) => figmaRoundLines(label, { legs: { figma: Object.fromEntries(names.map((c) => [c, legF[c]])) } }, { commit: toolkitCommit(), date: new Date().toISOString(), at: 'accept', set })); if (lines.length) { fs.appendFileSync(roundsFile(where.projectDir), lines.map((l) => JSON.stringify(l) + '\n').join('')); console.log(`round: the Figma leg as accepted, appended to ${roundsFile(where.projectDir)}`); } }
    if (Object.keys(out.kept).length) console.log(`kept ${Object.values(out.kept).reduce((a, n) => a + n, 0)} accepted count(s) not measured now (${Object.entries(out.kept).map(([l, n]) => `${l} ${n}`).join(', ')}): read them to replace them`);
  } else if (check) {
    if (!fs.existsSync(file)) { console.log(`no accepted counts at ${file}: run with --accept once`); process.exit(1); }
    // a check that measured nothing has not passed: the project reads its components first, or rules the gate out
    if (!Object.values(now).some((cs) => Object.keys(cs).length)) { console.log(nStale ? `nothing measured: every reading is stale (${nStale}): read them again` : 'nothing measured: no component has a reading from code or from Figma'); process.exit(1); }
    if (nStale) console.log(`  ${nStale} stale reading(s) not measured: each is a reading gone against its accept until it is read again (node tools/component-contract/eval.mjs --project ${label} --refresh)`);
    const was = only ? scoped(JSON.parse(fs.readFileSync(file, 'utf8')), only) : JSON.parse(fs.readFileSync(file, 'utf8'));
    const { lines, fail } = checkOutcome(was, now, m.legs);
    for (const l of lines) console.log(l);
    if (fail) process.exit(1);
    if (mutated) process.exit(1);
  }
}
