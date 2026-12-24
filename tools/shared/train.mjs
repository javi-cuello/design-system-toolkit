#!/usr/bin/env node
/*
 * The train: reviewed fronts leave for main on a cadence, never by hand (toolkit-standard §D 28; a staged plan's
 * execution steps 3–6). A front marks its branch ready once its review ran and its findings are built; `run` hands each
 * ready front's branch to bin/land, together, so one land checks and lands them as one batch with its own replay, blame
 * and flake re-run (bin/land owns all of that: the train never bisects, §D 1); then, after a green land, it starts the
 * current stage's own measure and exit from the main checkout, so their ledger is the one bin/status and `--meets` read.
 * 2026-12-18: a coordinator merged fronts onto a batch by hand, and three hand steps went wrong in a day (a land blocked
 * on a test the batch broke, a measure refused for writing a real project from a branch, a land queued behind another
 * unnoticed).
 *
 *   bin/train ready [<branch>]                 marks the branch's tip ready (default: the branch checked out here), once
 *                                              the push gate holds a review round of its worktree in this session
 *                                              (gates.mjs reviewRounds) within a day, of its tree as it stands (treeSig),
 *                                              or of a tree whose diff against origin/main (a hash of its diff, diffSig) it is now;
 *                                              a later commit un-readies it until it is marked again. The front's own
 *                                              eval processes (eval.mjs, its worktree their cwd) are stopped, so they let
 *                                              go of their measuring-lock slots (never where that worktree is the main
 *                                              checkout). Refused first, exit 2, where a check bin/land runs on the
 *                                              front's commits is red: their messages (messages-check.sh) and the
 *                                              offline Figma gate (preflight); then, once reviewed, where the S2 legs
 *                                              read worse than main's (legsWhy): a component of a library in the
 *                                              front's trial copy with more rows, a row where main has none, a new assisted rule:at, unsaid or
 *                                              field not compared, more predicted or cut, or a tier lost against main's
 *                                              reading at the root the copy was taken from (0 where main never read
 *                                              it), or a reading stale, unread or missing under the front's code, or,
 *                                              for a front's not strict, main's stale under main's code or read from
 *                                              other project files than the copy's, each named with the command that
 *                                              reads it again; main's readings
 *                                              unreadable, an ask past its timeout, no trial copy, a copy reading no
 *                                              component, main not clean at origin/main or its eval.mjs not loading
 *                                              refuse; no contract leg, a library the copy lacks are said not checked
 *   bin/train run [--max 5] [--min 3] [--now] [--watch] [--plan <file>]
 *                                              one batch, oldest ready first, at most --max fronts; under --min it waits
 *                                              for more unless --now. Nothing while a bin/land is in flight or queued
 *                                              (said, with who). Each front is replayed alone onto origin/main as bin/land
 *                                              replays it: one that does not apply, or holds a merge commit (a replay
 *                                              drops it), is squashed when its merge with origin/main is clean (one
 *                                              commit of that merged tree on origin/main, its subjects listed and its
 *                                              trailers kept; its branch moved there, its worktree reset --keep) and
 *                                              marked at the squash; otherwise skipped, its files named. Then the batch
 *                                              in order: a front that applies alone but not after an earlier one is held
 *                                              to the next run, the pair and their files named. The rest are handed to
 *                                              bin/land, one `bin/land <branch>` each, while the train holds the lock's
 *                                              first slot, which it lets go once all are queued (or refused before), so
 *                                              one holder lands them together. Each front's outcome is bin/land's:
 *                                              landed (mark and claims cleared), red, refused or conflict (mark dropped,
 *                                              said, a squashed front's first sha named), still queued (pending: kept, counted for nothing), or not queued
 *                                              (its messages or quick check, said above it: mark dropped). With --watch,
 *                                              runs follow each other until nothing is ready or queued, each said, at
 *                                              most WATCH_RUNS runs or WATCH_HOURS hours; a land in flight is waited for.
 *                                              Each run is a line of <state>/train/<repo>/runs.jsonl.
 *   bin/train measure [--stopped] [--plan <file>]
 *                                              the measure alone: what `stop` ended, then each library due, not running,
 *                                              started (measureNow_); bin/land calls it after a green land that empties
 *                                              its queue, with --stopped (only what `stop` ended) where none landed
 *   bin/train stop <branch>                    bin/land's, as it queues the branch (once any --after is met): where it changes a file the reading
 *                                              gate reads, the train's own running measures stopped (by recorded pid,
 *                                              its command still theirs), said, and started again once the queue empties
 *   bin/train status [--plan <file>]           the stage's commands, the ready fronts, the last runs, the measure, WIP,
 *                                              and the next action
 *   bin/train next [--rank <cmd>] [--plan <file>]
 *                                              the top cause no front has claimed, from eval.mjs --mechanisms' causes
 *                                              table (§D 28: ranked by the exit units each completes, then the units it
 *                                              touches, then rows), read in its order, never ranked again here; --rank is
 *                                              kept for the plan's current stage only, so a new stage names its own
 *   bin/train claim <cause key> [<branch>]     one writer per cause: the cause is the branch's until its front lands
 *   bin/train unclaim <cause key>              the claim let go (a front parked or killed)
 *   bin/train replanned                        the re-plan done: clears "re-plan due"
 *
 * The plan is --plan <file>, else this session's (state-dir.mjs planPath); its current stage's row gives the measure:
 * the first command in backticks in its Measure cell, then its Exit cell's (stages.mjs exitCommand), both run in the
 * main checkout, on the roots the commands name: no stage and no command is named here. It starts once a batch holding
 * a file the reading gate reads has landed (land.mjs readsOf; every batch, where the tree has no gate), or once a day;
 * one at a time, only with the main checkout on main, clean and at origin/main (bin/land moves it there after a land).
 * Its output goes to <state>/train/<repo>/measure-<time>.log; status names it and each command's exit, and never reads
 * moves from it: a leg's move against its previous ledger reading is bin/status's ▲▼ (status.mjs), its one reader.
 *
 * Re-plan due, since the last `bin/train replanned`: after a full measure ended (§D 28), said as flat when it read as
 * the full measure before it though fronts landed between them (the landed work moved no measured value); a stage with
 * an Exit command and no Measure one runs an exit check, which makes no re-plan due and is never compared. A Measure
 * command that exits 2 with measure.mjs's waitLine (a whole-stage run refused while a project reads under the bar) is
 * said waiting on those projects, never ended, and makes no re-plan due. A front still
 * queued counts for nothing; no measure starts while one is (its land would move main under it). WIP (worktree branches holding commits main lacks) over twice the batch is said at ready, run and
 * status.
 *
 * Named, not built: a moved value is not turned into a cause here (bin/status shows it, a person reads it); a batch is not split
 * by unit (bin/land's blame splits a red one by commit); runs.jsonl's names are the train's own, not work-metrics.mjs'.
 *
 * The state is per repo (<state>/train/<repo name>-<hash>/), made by the first write: reading it makes nothing. A
 * dropped front keeps its claim: it is still that cause's writer. TOOLKIT_TRAIN_LAND names the lander (tests: a stub);
 * TOOLKIT_TRAIN_POLL the wait between --watch runs (ms); TOOLKIT_STATE_DIR moves the state.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { mainOf, link, fresh, pidAlive } from './worktree.mjs';
import { queued, readsOf, replay, outcomeOf, worktreeOf, ownMessagesWhy, trainOf } from './land.mjs';
import { holder, describe, hold, release } from './lock.mjs';
import { stateDir, planPath } from '../claude-hooks/state-dir.mjs';
import { currentStages, stageRows, cellOf, exitCommand } from '../claude-hooks/stages.mjs';
import { reviewRounds, treeSig, diffSig } from '../claude-hooks/gates.mjs';

// --watch stops after WATCH_RUNS runs or WATCH_HOURS hours, whichever first (chosen 2026-12-18: a working day's batches)
const DAY = 24 * 3600 * 1000, WATCH_RUNS = 12, WATCH_HOURS = 6;
// the batch: at most MAX fronts a run, and under MIN ready a run waits for more unless --now
const BATCH = { MAX: 5, MIN: 3 };
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (dir, ...a) => { try { return { ok: true, out: git(dir, ...a) }; } catch (e) { return { ok: false, out: String(e.stdout || '').trim(), err: String(e.stderr || e.message).trim() }; } };
const say = (l) => console.log(`train: ${l}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the state of the repo `use` names last: each exported entry names its own
let repoKey = null;
const use = (main) => { repoKey = `${path.basename(main)}-${crypto.createHash('sha1').update(main).digest('hex').slice(0, 8)}`; return main; };
const T = (...p) => { if (!repoKey) throw new Error('train: no repo named'); return path.join(stateDir(), 'train', repoKey, ...p); };
// a path to write: its folder made then, never by a read
const W = (...p) => { const f = T(...p); fs.mkdirSync(path.dirname(f), { recursive: true }); return f; };
const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const writeJSON = (f, v) => { const t = `${f}.${process.pid}.tmp`; fs.writeFileSync(t, JSON.stringify(v)); fs.renameSync(t, f); };
const alive = (pid) => !!pid && pidAlive(pid);
/* A pid file taken atomically: written whole aside, then linked in place (link fails where one is, so no reader meets it
   empty); one whose process is gone is moved aside first (a rename only one caller wins), and put back where the moved
   one names a live process another caller had just taken. True when taken; else the holder's pid. */
export function takePid(file) {
  const tmp = `${file}.${process.pid}`;
  fs.writeFileSync(tmp, String(process.pid));
  try {
    for (let i = 0; i < 2; i++) {
      try { fs.linkSync(tmp, file); return true; } catch (e) { if (e.code !== 'EEXIST') throw e; }
      const other = +(fs.readFileSync(file, 'utf8') || 0);
      if (alive(other)) return other;
      const aside = `${file}.stale.${process.pid}`;
      try { fs.renameSync(file, aside); } catch { continue; }
      if (alive(+(fs.readFileSync(aside, 'utf8') || 0))) { try { fs.linkSync(aside, file); } catch { /* a third took it */ } }
      fs.rmSync(aside, { force: true });
    }
    return +(fs.readFileSync(file, 'utf8') || 0) || -1;
  } finally { fs.rmSync(tmp, { force: true }); }
}
/* The pid file removed only while it is still this process's. */
const dropPid = (file) => { try { if (+fs.readFileSync(file, 'utf8') === process.pid) fs.rmSync(file, { force: true }); } catch { /* gone */ } };
const hhmm = (t) => (t ? new Date(t).toTimeString().slice(0, 5) : '-');
const short = (s) => String(s).slice(0, 8);
const tipOf = (main, branch) => { const r = tryGit(main, 'rev-parse', '-q', '--verify', `refs/heads/${branch}^{commit}`); return r.ok ? r.out : null; };
const real = (d) => { try { return fs.realpathSync(d); } catch { return d; } };
const notFront = (b) => !b || b === 'HEAD' || b === 'main';

/* ---- the plan's current stage ---- */
/* { plan, id, measure, exit }, or { why } where the plan or its stage cannot be read. */
export function stageOf(file = planPath(process.env.CLAUDE_CODE_SESSION_ID)) {
  let text; try { text = fs.readFileSync(file, 'utf8'); } catch { return { why: `no plan at ${file} (name one with --plan <file>)` }; }
  const id = currentStages(text)[0];
  if (!id) return { why: `${file} has no "Current stage:" line` };
  const row = stageRows(text).find((r) => r.id === id);
  if (!row) return { why: `the stage table of ${file} has no row ${id}` };
  return { plan: file, id, measure: ((cellOf(row, 'Measure') || '').match(/`([^`]+)`/) || [])[1] || null, exit: exitCommand(row) };
}

/* ---- the state ---- */
export const runs = (main) => { if (main) use(main); try { return fs.readFileSync(T('runs.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
/* Each mark with its branch's state, oldest first: ready (its tip as marked), moved (committed on since), landed (main
   holds it by content) or gone (no such branch). */
export function marks(main) {
  use(main);
  let names = []; try { names = fs.readdirSync(T('ready')).filter((f) => f.endsWith('.json')); } catch { /* none */ }
  return names.map((f) => ({ ...readJSON(T('ready', f)), file: T('ready', f) })).filter((m) => m.branch && m.sha).map((m) => {
    const tip = tipOf(main, m.branch), fr = tip === m.sha ? fresh(main, m.sha) : null;
    return { ...m, tip, state: !tip ? 'gone' : tip !== m.sha ? 'moved' : fr && !fr.length ? 'landed' : 'ready' };
  }).sort((a, b) => a.at - b.at);
}
const markFile = (branch) => W('ready', `${encodeURIComponent(branch)}.json`);
// only the mark as read: one marked again since, at a newer commit, stays
const unmark = (m) => { if (readJSON(m.file)?.sha === m.sha) fs.rmSync(m.file, { force: true }); };
function claims() {
  let n = []; try { n = fs.readdirSync(T('claims')).filter((f) => f.endsWith('.json')); } catch { /* none */ }
  return n.map((f) => ({ ...readJSON(T('claims', f)), file: T('claims', f) })).filter((c) => c.key);
}
/* Open fronts: worktree branches holding commits main lacks. */
export function wip(main) {
  const out = [];
  for (const l of git(main, 'worktree', 'list', '--porcelain').split('\n')) {
    const b = /^branch refs\/heads\/(.+)$/.exec(l)?.[1];
    if (b && b !== 'main' && (fresh(main, b) || []).length) out.push(b);
  }
  return out;
}
function wipLine(main, max) { const n = wip(main).length; return n > 2 * max ? `WIP: ${n} open fronts, over twice the batch (${2 * max}): land or park fronts before starting another` : null; }

/* Whether a measure's recorded pid still runs the command it was started with (a pid is reused); null where ps says nothing. */
function isOurs(m) {
  const first = m.measure ? 'measure' : 'exit';
  const args = spawnSync('ps', ['-ww', '-o', 'args=', '-p', String(m.pid)], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'en_US.UTF-8' } }).stdout; // (under LC_ALL=C ps rewrites what is not ASCII)
  return args ? args.includes(`train: ${first} begins`) && args.includes(m[first]) : null;
}
/* The measure of the last run that started one, and how it stands: running, ended (each command's exit code, its
   reading: the output of its last command) or stopped (gone with no end said). */
export function measureOf(main, all = runs(main)) {
  const r = [...all].reverse().find((x) => x.measure?.log);
  return r ? readMeasure(r.measure) : null;
}
function readMeasure(rec) {
  const m = { ...rec }, log = (() => { try { return fs.readFileSync(m.log, 'utf8'); } catch { return ''; } })();
  const code = (k) => { const x = new RegExp(`^train: ${k} exited (\\d+)$`, 'm').exec(log); return x ? +x[1] : null; };
  m.codes = { measure: m.measure ? code('measure') : null, exit: m.exit ? code('exit') : null };
  const last = m.exit ? 'exit' : 'measure';
  m.state = m.codes[last] !== null ? 'ended' : alive(m.pid) && isOurs(m) !== false ? 'running' : 'stopped';
  // (a measure that refused a whole-stage run, exit 2, while a project read under the bar (measure.mjs waitLine) read
  // nothing: it waits on those projects' fronts, never a measure ended or failed, and makes no re-plan due)
  const waits = m.codes.measure === 2 && /^measure: waits on (.+?): a whole-stage re-measure waits on their fronts/m.exec((new RegExp('^train: measure begins$([\\s\\S]*?)^train: measure exited', 'm').exec(log) || [])[1] || '');
  if (waits) { m.state = 'waiting'; m.waits = waits[1]; }
  m.reading = (new RegExp(`^train: ${last} begins$([\\s\\S]*?)^train: ${last} exited`, 'm').exec(log) || [])[1]?.trim() ?? null;
  return m;
}
/* Why a re-plan is due since the last `bin/train replanned`, or null: a full measure ended, flat when it read as the one
   before it with fronts landed between them. */
export function replanDue(main, all = runs(main)) {
  const since = +(readJSON(T('replanned.json'))?.at || 0);
  // (a full measure only: a run of the Exit command alone is an exit checked, which makes no re-plan due)
  // (one `stop` ended for a land read nothing: it is started again)
  const cut = new Set(all.flatMap((r) => (r.stopped || []).map((x) => x.log)));
  const ended = all.filter((r) => r.measure?.log && r.measure.measure && !cut.has(r.measure.log)).map((r) => readMeasure(r.measure)).filter((m) => m.state !== 'running' && m.state !== 'waiting');
  const m = ended[ended.length - 1];
  if (!m || m.started <= since) return null;
  // (the run before it of the same library: two libraries' readings never compare)
  const prev = ended.slice(0, -1).reverse().find((x) => (x.lib ?? null) === (m.lib ?? null));
  if (prev && m.state === 'ended' && prev.state === 'ended' && m.reading === prev.reading && all.some((r) => r.at > prev.started && r.at <= m.started && r.landed?.length))
    return `flat: the full measure of ${hhmm(m.started)} read as the one of ${hhmm(prev.started)}, with fronts landed between them`;
  return `the full measure of ${hhmm(m.started)} ${m.state}`;
}
const PROJECTS = /--projects[ =]([^\s;&|()<>]+)/g; // (a list ends at the shell's own marks: `--projects a,b; n`)
const listsOf = (cmd) => new Set([...(cmd || '').matchAll(PROJECTS)].map((m) => m[1]));
/* The libraries a command measures: its --projects list, or [null] (the command whole). A command whose --projects name
   different lists (libraries & products) runs whole: split by its first list, each copy would run the other parts
   again, the products measured once per library at the same time (2026-12-21, three alike in parallel). */
export const libsOf = (cmd) => { const lists = [...listsOf(cmd)]; return lists.length === 1 ? lists[0].split(',').filter(Boolean) : [null]; };
/* The command rewritten to measure one library: each --projects narrowed to <lib> where they all name one list,
   appended where it names none; the command whole where its --projects name different lists (a cell of several
   commands, each its own libraries: narrowing only the first ran the rest once per library, report 3c25c1d5); null
   where it would be appended to a command that is not simple (`a && b`, `x | tee`: it would reach the wrong command). */
export const forLib = (cmd, lib) => {
  if (lib === null) return cmd;
  const lists = listsOf(cmd);
  if (lists.size) return lists.size === 1 ? cmd.replace(PROJECTS, `--projects ${lib}`) : cmd;
  return /[;&|<>`$()]/.test(cmd) ? null : `${cmd} --projects ${lib}`;
};
/* The last measure started for this library (a run of the command whole counts for each library it names; the command
   whole, null, only its own runs), read. */
export const lastOf = (all, lib) => { const r = [...all].reverse().find((x) => x.measure?.log && (lib === null ? (x.measure.lib ?? null) === null : (x.measure.lib ?? null) === null || x.measure.lib === lib)); return r ? readMeasure(r.measure) : null; };
/* The measures `stop` ended that nothing has started since (the same plan and library), each as it was started, with the
   branch it was stopped for; one whose plan has moved to another stage is let go. */
export function unrestarted(all) {
  const out = new Map();
  for (const r of all) {
    if (r.measure?.log) out.delete(`${r.measure.plan}|${r.measure.lib ?? null}`);
    for (const x of r.stopped || []) {
      const rec = all.find((y) => y.measure?.log === x.log)?.measure;
      if (rec && stageOf(rec.plan).id === rec.stage) out.set(`${rec.plan}|${rec.lib ?? null}`, { ...rec, for: r.for });
    }
  }
  return [...out.values()];
}
/* Why this library's measure is due now, or null, never while one runs for it: a reader land since its last start
   (a train batch marked reader, or main's commits since its sha touching a file the reading gate reads: land.mjs
   readsOf; any commit where the tree has no gate), or none started within a day. */
function measureDue(main, all, last, head) {
  if (last?.state === 'running') return null;
  if (all.some((r) => r.reader && r.landed?.length && r.at >= (last?.started || 0))) return 'a reader batch landed';
  if (!last) return 'the daily one';
  if (last.sha && head && last.sha !== head) {
    const files = tryGit(main, 'diff', '--name-only', last.sha, head).out.split('\n').filter(Boolean), reads = readsOf(main, last.sha);
    if (files.some((x) => reads === null || reads.has(x))) return 'a reader land since its last measure';
  }
  return Date.now() - (last.started || 0) >= DAY ? 'the daily one' : null;
}
/* bin/land in flight: the measuring lock's first slot held by a land, or a branch on its queue. */
const landing = () => { const h = holder({ first: true }); return h && /^bin\/land\b/.test(h.what) ? h : null; };
function inFlight(main) {
  const h = landing();
  if (h) return `a land holds the measuring lock: ${describe(h)}`;
  const q = queued(main);
  return q.length ? `on bin/land's queue: ${q.map((x) => `${x.branch} ${short(x.sha)} since ${hhmm(x.at)}`).join(', ')}` : null;
}
/* The eval processes running in a worktree (eval.mjs in their command, the worktree their cwd): their pids. */
function evalsIn(dir) {
  const ps = spawnSync('ps', ['-Ao', 'pid=,args='], { encoding: 'utf8', maxBuffer: 1 << 24 });
  const pids = (ps.stdout || '').split('\n').map((l) => /^\s*(\d+)\s+(.*)$/.exec(l)).filter((x) => x && /\beval\.mjs\b/.test(x[2]) && +x[1] !== process.pid).map((x) => x[1]);
  if (!pids.length) return [];
  const ls = spawnSync('lsof', ['-a', '-d', 'cwd', '-Fpn', '-p', pids.join(',')], { encoding: 'utf8' });
  const out = [], root = real(dir);
  let pid = null;
  for (const l of (ls.stdout || '').split('\n')) {
    if (l.startsWith('p')) pid = +l.slice(1);
    else if (l.startsWith('n') && pid && (l.slice(1) === root || l.slice(1).startsWith(`${root}/`))) out.push(pid);
  }
  return out;
}

/* ---- ready ---- */
/* What bin/land's full check would refuse in the front's commit messages, read before it is marked, or null: the same
   entries bin/check calls, never a copy (tools/toolkit-check/messages-check.sh through land.mjs ownMessagesWhy: a project
   named, a trailer git does not read, a Knowledge:, Figma-facts: or Browser-facts: trailer missing; then the front's own
   offline-figma.mjs --check-registered, a Figma shape moved with no Figma-shape: trailer, over the live projects root
   where bin/check reads a frozen copy). Four lands bounced on these on 2026-12-18, each found 20 minutes in. */
function preflight(main, wt, sha) {
  // (bin/land's own entry, after its fetch: only the commits main lacks, so one main holds under another sha is not
  // read; review of 4915e043)
  tryGit(main, 'fetch', '-q', 'origin');
  const msgs = ownMessagesWhy(main, tryGit(main, 'rev-parse', '--verify', '-q', 'origin/main').out, sha);
  if (msgs) return `its commit messages, as bin/land would read them:\n${msgs.trimEnd()}\n`; // (bin/land's words as they are: its next step is the fix, land read as ready here)
  // (the front's working tree drawn, so a branch with no worktree, which the review round refuses next, is not)
  const gate = wt && path.join(wt, 'tools', 'component-contract', 'offline-figma.mjs');
  if (!gate || !fs.existsSync(gate)) return null; // (or a repo with no Figma leg)
  const r = spawnSync(process.execPath, [gate, '--check-registered'], { cwd: wt, encoding: 'utf8', maxBuffer: 1 << 26, timeout: 600_000 });
  if (r.status === 0 || r.status === 77) return null;
  // (its verdict lines: each library's trailer to paste, a trailer it refused, its closing rule; the last line alone is
  // a later root's timing where several roots are registered, measured 2026-12-18)
  const all = `${r.stdout || ''}${r.stderr || ''}`.split('\n').filter((l) => l.trim());
  const said = [...new Set(all.filter((l) => /^\s*the trailer, where each is meant:|^refused:|^the drawing moved:/.test(l)).map((l) => l.trim()))];
  return `the Figma leg's drawing moved, as bin/land's offline gate reads it:\n${(said.length ? said : [all.at(-1) || (r.error ? `did not run: ${r.error.code || r.error.message}` : `exit ${r.status ?? r.signal}`)]).map((l) => `  ${l}`).join('\n')}\n`;
}

/* The S2 legs held to main's (2026-12-19: five components read more rows or gained an assisted rule on the self and
   second legs, each front declared done on a self reading alone, and the land's 95% floor let them through). Each library
   in the front's trial copy (trial.cjs trialRoot) is read by the front's own eval.mjs --standing there, and by the main
   checkout's eval.mjs --standing --reader-only at the root the copy was taken from (trial.cjs sourcesOf: main's
   readings, which only main's code writes), main's only when it is clean at origin/main; two at a time, each its own
   process, each bounded by a timeout; eval.mjs regressedOf judges the two. Never a read: eval's own measuring and
   staleness rule. A front whose diff touches no file the reading gate reads (land.mjs readsOf) moves no reading: not
   asked; one that does, with no trial copy, is refused; a library the copy lacks is said, the copy's own judged. { why } where it refuses (the
   components named, and the eval command that reads them again), { said } of what it did not check.
   TOOLKIT_TRAIN_TRIAL moves the trial copies' folder (tests). */
// (each ask bounded: a hung eval refuses the ready, never hangs it. TOOLKIT_TRAIN_STANDING_TIMEOUT_S moves it, tests)
const STANDING_TIMEOUT_S = +process.env.TOOLKIT_TRAIN_STANDING_TIMEOUT_S || 1200;
async function standingAsk(dir, label, root, extra = []) {
  // (imported here, not at the top: status.mjs imports this file under its top-level await, and a cycle there never settles)
  const { spawnCollected } = await import('./status.mjs');
  const r = await spawnCollected(process.execPath, [path.join(dir, 'tools', 'component-contract', 'eval.mjs'), '--project', label, '--standing', ...extra], { cwd: dir, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root }, timeout: STANDING_TIMEOUT_S * 1000 });
  const last = String(r.stdout || '').trim().split('\n').pop();
  if (r.error) return { error: `eval.mjs --standing ${r.error.message}` };
  if (r.status !== 0) return { error: `eval.mjs --standing exit ${r.status}: ${String(r.stderr || '').trim().split('\n').pop() || 'no reason given'}` };
  try { return JSON.parse(last); } catch { return { error: `eval.mjs --standing said no JSON (${String(last).slice(0, 80)})` }; }
}
// (each ask is one core's work: two at once, so a ready never fills the machine the measures share)
const pooled = async (jobs, n = 2) => { const out = []; let i = 0; await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, async () => { while (i < jobs.length) { const k = i++; out[k] = await jobs[k](); } })); return out; };
async function legsWhy(main, wt, branch) {
  const req = createRequire(import.meta.url), P = req('../snapshot/projects.cjs'), T = req('./trial.cjs');
  const evalAt = (d) => path.join(d, 'tools', 'component-contract', 'eval.mjs');
  if (!wt || !fs.existsSync(evalAt(wt))) return { said: ['the S2 legs not checked: the front has no contract leg (tools/component-contract/eval.mjs)'] };
  const fork = tryGit(wt, 'merge-base', 'HEAD', 'origin/main'), reads = fork.ok ? readsOf(wt, fork.out) : null;
  if (reads && !git(wt, 'diff', '--name-only', fork.out, 'HEAD').split('\n').some((f) => reads.has(f))) return { said: ['the S2 legs not asked: the front touches no file the reading gate reads (reading-gate.mjs --reads), so it moves no reading'] };
  // (a copy is named by the branch, or by the worktree's folder as fronts' briefs name it: the first holding readings)
  const rootOf = (n) => process.env.TOOLKIT_TRAIN_TRIAL ? path.join(process.env.TOOLKIT_TRAIN_TRIAL, n.replace(/[^\w.-]+/g, '-')) : T.trialRoot(n);
  const withReadings = (t) => P.homes(t).filter((h) => fs.existsSync(path.join(h.home, 'round-trip')));
  const trial = [branch, path.basename(wt)].map(rootOf).find((t) => withReadings(t).length) || rootOf(branch);
  const libs = withReadings(trial);
  const said = [];
  // (the libraries with readings under the projects roots the copy holds none of: never judged, so named)
  // (each with the root it is copied from: trial.cjs copy finds a library only under TOOLKIT_PROJECTS_ROOT)
  // (never a trial copy, which TOOLKIT_PROJECTS_ROOT may name: a copy is taken from the projects themselves)
  const trials = path.dirname(rootOf('x'));
  const held = new Map([P.root(), ...P.registeredRoots()].filter((r) => !T.inside(trials, r)).reverse().flatMap((r) => withReadings(r).map((h) => [h.name, r])));
  const elsewhere = [...held.keys()].filter((n) => !libs.some((h) => h.name === n)).sort();
  const copy = (n, at = held.get(n)) => `TOOLKIT_PROJECTS_ROOT=${at || '<its projects root>'} node tools/shared/trial.cjs copy ${n}`;
  // (a front that moves readings and was never measured is refused: unmeasured is no pass. A copy holds the libraries the
  // front measured, most often one: those judged, the rest named)
  if (!libs.length) return { why: `no trial copy with readings at ${trial}, and the front moves what the reading gate reads.\n  next: ${elsewhere.length ? elsewhere.map((n) => copy(n)).join('; ') : copy('<label>')}, those the front moves, then the front's measure there`, said };
  if (elsewhere.length) said.push(`the S2 legs not checked for ${elsewhere.join(', ')}: the front's trial copy holds no copy of ${elsewhere.length > 1 ? 'them' : 'it'} (${elsewhere.map((n) => copy(n)).join('; ')}, then the front's measure there)`);
  // (main's readings judged by main's code only as origin/main has it: a checkout behind, a tracked file edited, or an
  // eval.mjs that does not load would hold every front to rows no code it is held to wrote, so they refuse; untracked
  // files are no code main runs)
  const head = tryGit(main, 'rev-parse', 'HEAD'), tip = tryGit(main, 'rev-parse', 'origin/main'), dirty = tryGit(main, 'status', '--porcelain', '--untracked-files=no');
  const cannot = (w) => ({ why: `main's readings cannot be held to: ${w}`, said });
  if (!head.ok || !tip.ok || head.out !== tip.out) return cannot(`the main checkout ${main} is not at origin/main (git pull --ff-only there)`);
  if (!dirty.ok || dirty.out) return cannot(`the main checkout ${main} has uncommitted work`);
  // (main's capability read from its module, STANDING_FLAGS: a module that loads without it predates this check, the
  // front then judged by staleness alone)
  let flags;
  try { flags = (await import(pathToFileURL(evalAt(main)).href)).STANDING_FLAGS || []; } catch (e) { return cannot(`main's eval.mjs does not load (${String(e.message).split('\n')[0]})`); }
  const READER_ONLY = '--reader-only'; // an eval.mjs flag main's STANDING_FLAGS must offer, not one train reads
  const mainWhy = !flags.includes(READER_ONLY) ? 'main\'s eval.mjs has no --standing --reader-only (it lands with this check)' : null;
  const sources = T.sourcesOf(trial), jobs = [];
  for (const h of libs) {
    const at = sources[h.name] && P.homes(sources[h.name]).some((x) => x.name === h.name) ? sources[h.name] : null;
    if (mainWhy) said.push(`${h.name}: main's readings not held to, ${mainWhy}: the front's judged by staleness alone`);
    else if (!at) said.push(`${h.name}: main's readings not held to, the trial copy names no projects root it was copied from that holds it (${copy(h.name)} again): the front's judged by staleness alone`);
    jobs.push({ label: h.name, front: () => standingAsk(wt, h.name, trial), base: !mainWhy && at ? () => standingAsk(main, h.name, at, [READER_ONLY]) : null });
  }
  const got = await pooled(jobs.flatMap((j) => [j.front, ...(j.base ? [j.base] : [])]));
  const { regressedOf } = await import('../component-contract/eval.mjs');
  const why = [];
  let k = 0;
  for (const j of jobs) {
    const label = j.label, front = got[k++], base = j.base ? got[k++] : null;
    if (front.error) { why.push(`${label}: the front's readings could not be judged: ${front.error}`); continue; }
    if (base && base.error) { why.push(`${label}: main's readings could not be read: ${base.error}`); continue; }
    if (front.unchecked) { why.push(`${label}: today's inputs could not be checked (${front.unchecked})`); continue; }
    if (!Object.values(front.legs || {}).some((l) => Object.keys(l).length)) { why.push(`${label}: the front's copy reads no component on the S2 legs: nothing judged`); continue; }
    const r = regressedOf(base, front), env = `TOOLKIT_PROJECTS_ROOT=${trial} node tools/component-contract/eval.mjs --project ${label}`;
    const names = (xs) => [...new Set(xs.map((x) => x.component))].join(' ');
    const read = (xs) => ['self', 'second'].filter((l) => xs.some((x) => x.leg === l)).map((l) => `${env} --${l} ${names(xs.filter((x) => x.leg === l))}`).join('; ');
    if (r.based.length) said.push(`${label}: main's reading unread, of no combination, untagged (its guesses not compared) or stale off the measured sets: ${r.based.map((x) => `${x.leg} ${x.component} (${x.why})`).join(', ')}`);
    // (main's reading no base for the front's: read again, on the side that is behind, never compared as it stands)
    const again = (xs) => `TOOLKIT_PROJECTS_ROOT=${sources[label]} node ${evalAt(main)} --project ${label} --refresh --legs self,second ${names(xs)}`;
    for (const [by, head, next] of [['main', 'main\'s reading is not current under main\'s code', again],
      ['copy', 'the front\'s copy and main\'s root do not hold the same project files', () => `${copy(label, sources[label])}, then the front's measure there`]]) {
      const xs = r.unheld.filter((x) => x.by === by);
      if (xs.length) why.push(`${label}: ${head}, so the front's is held to nothing:\n${xs.map((x) => `  ${x.leg} ${x.component}: ${x.why}`).join('\n')}\n  next: ${next(xs)}`);
    }
    if (r.worse.length) why.push(`${label}: worse than main's readings:\n${r.worse.map((x) => `  ${x.leg} ${x.component}: ${x.now > x.was ? `${x.was} → ${x.now} rows` : `${x.now} rows`}${x.gained.length ? `, gains assisted ${x.gained.join(', ')}` : ''}${x.more ? `, ${x.more.join(', ')}` : ''}${x.unreadByMain ? ' (main never read it: held to none)' : ''}`).join('\n')}\n  next: fix them, then read them again: ${read(r.worse)}${r.worse.some((x) => x.mainStale) ? `\n  or, main's reading being stale there, read main's again: ${again(r.worse.filter((x) => x.mainStale))}` : ''}`);
    if (r.stale.length) {
      // (an unread one is read by its leg: --refresh reads only what is stale, and passes one not read, eval.mjs dueOf)
      const un = r.stale.filter((x) => x.unread), st = r.stale.filter((x) => !x.unread);
      why.push(`${label}: not current under the front's code, judged by no reading:\n${r.stale.map((x) => `  ${x.leg} ${x.component}: ${x.why}`).join('\n')}\n  next: ${[st.length && `${env} --refresh --legs self,second ${names(st)}`, un.length && read(un)].filter(Boolean).join('; ')}`);
    }
  }
  return why.length ? { why: why.join('\n'), said } : { said };
}

export async function ready(from, branch) {
  const main = use(mainOf(from));
  branch = branch || git(from, 'rev-parse', '--abbrev-ref', 'HEAD');
  if (notFront(branch)) { say(`${branch} is not a front: run it from the front's worktree, or name its branch`); return 2; }
  const sha = tipOf(main, branch);
  if (!sha) { say(`no branch ${branch} in ${main}`); return 2; }
  const fr = fresh(main, sha);
  if (fr && !fr.length) { say(`${branch} holds nothing main lacks: nothing to mark`); return 1; }
  const wt = worktreeOf(main, branch), round = wt && reviewRounds(process.env.CLAUDE_CODE_SESSION_ID)[real(wt)];
  // (first: a reword moves the tree's signature, so the messages are settled before the review round is read)
  const why = preflight(main, wt, sha);
  if (why) { say(`not marked: ${why.trimEnd()}`); return 2; }
  if (!round) { say(`not marked: the push gate holds no review round of ${wt || branch} in this session within a day. A front is ready once the tree as it is now was reviewed: its findings built and committed, then reviewed again; a fix under the full-size line lands through bin/land itself`); return 2; }
  // the round must be of the tree as it is now: findings built after it change the tree, so the last round follows them;
  // a clean tree whose diff against origin/main is the one reviewed (diffSig) moved only in its commit messages or base
  const same = round.sig !== treeSig(wt) && round.diff && !git(wt, 'status', '--porcelain') && diffSig(wt) === round.diff;
  if (same) say(`${branch}: its diff against origin/main is the one review round ${round.n} read (diff ${short(round.diff)}): only commit messages or the base moved, no new review`);
  else if (round.sig !== treeSig(wt)) { say(`not marked: ${wt} has changed since its review round ${round.n} (${round.last}), its findings' build included: ready needs a review of the tree as it is now. next: review it again (a round on the built tree), then bin/train ready`); return 2; }
  const legs = await legsWhy(main, wt, branch);
  for (const l of legs.said || []) say(l);
  if (legs.why) { say(`not marked: the S2 legs (self, second) against main's:\n${legs.why}`); return 2; }
  writeJSON(markFile(branch), { branch, sha, at: Date.now(), review: `round ${round.n}, ${round.last}` });
  // (never in the main checkout, where the branch may be checked out: its evals are every worktree's)
  for (const pid of real(wt) === real(main) ? [] : evalsIn(wt)) { try { process.kill(pid, 'SIGTERM'); say(`stopped its eval (pid ${pid}): it held a measuring-lock slot a finished front no longer needs`); } catch { /* gone */ } }
  const n = marks(main).filter((m) => m.state === 'ready').length, w = wipLine(main, BATCH.MAX);
  say(`${branch} ready at ${short(sha)} (${n} ready; review round ${round.n}). next: bin/train run${n < BATCH.MIN ? ` (under ${BATCH.MIN} ready it waits unless --now)` : ''}`);
  if (w) say(w);
  return 0;
}

/* ---- run ---- */
/* The train's scratch worktree, detached: where fronts are replayed to see what applies, never a branch. */
function scratch(main, base) {
  const dir = path.join(main, '.claude', 'worktrees', 'train');
  if (fs.existsSync(dir) && !fs.existsSync(path.join(dir, '.git'))) return { error: `${dir} is a folder, not the train's worktree: move it aside, then bin/train run` };
  if (!fs.existsSync(dir)) { tryGit(main, 'worktree', 'prune'); git(main, 'worktree', 'add', '-q', '--detach', dir, base); }
  else git(dir, 'switch', '-q', '-f', '--detach', base);
  try { link(main, dir); } catch { /* readsOf says what is missing */ }
  return { dir };
}
/* A front squashed onto `base`: one commit of its merge with base (clean), its subjects listed and its trailers kept;
   its branch moved there (its worktree reset --keep, only when clean and at the marked commit). The new sha, or why not. */
function squash(main, base, m) {
  const mt = tryGit(main, 'merge-tree', '--write-tree', '--name-only', base, m.sha);
  if (!mt.ok) return { why: `does not apply on origin/main, nor merge with it cleanly (${mt.out.split('\n\n')[0].split('\n').slice(1).filter(Boolean).join(', ') || 'a conflict'})` };
  const tree = mt.out.split('\n')[0];
  const subjects = git(main, 'log', '--reverse', '--no-merges', '--format=%s', `${base}..${m.sha}`).split('\n').filter(Boolean);
  const trailers = [...new Set(git(main, 'log', '--reverse', '--format=%(trailers:only,unfold)', `${base}..${m.sha}`).split('\n').map((l) => l.trim()).filter(Boolean))];
  const msg = `${m.branch}: squashed onto origin/main by bin/train (its commits did not replay)\n\n${subjects.map((s) => `- ${s}`).join('\n')}\n\n${trailers.join('\n')}\n`;
  const sha = execFileSync('git', ['-C', main, 'commit-tree', tree, '-p', base, '-F', '-'], { input: msg, encoding: 'utf8' }).trim();
  const wt = worktreeOf(main, m.branch);
  if (wt) {
    if (git(wt, 'rev-parse', 'HEAD') !== m.sha || git(wt, 'status', '--porcelain', '--untracked-files=no')) return { why: `would squash cleanly, but ${wt} has moved or holds uncommitted changes: commit or drop them, then mark it again` };
    const r = tryGit(wt, 'reset', '-q', '--keep', sha);
    if (!r.ok) return { why: `would squash cleanly, but its worktree refused the move (${r.err.split('\n')[0]})` };
  } else git(main, 'branch', '-f', m.branch, sha);
  return { sha };
}
/* A lander's process, its output prefixed with its branch: { code (null while it runs), done }. */
function lander(main, branch) {
  const env = { ...process.env }; delete env.TOOLKIT_LOCK_HELD; // its own wait for the lock: the train's hold is not its
  const c = spawn(process.env.TOOLKIT_TRAIN_LAND || path.join(main, 'bin', 'land'), [branch], { cwd: main, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const out = (d) => { for (const l of String(d).split('\n').filter(Boolean)) console.log(`  ${branch} | ${l}`); };
  c.stdout.on('data', out); c.stderr.on('data', out);
  const p = { code: null };
  p.done = new Promise((r) => { c.on('close', (code) => { p.code = code ?? 1; r(p.code); }); c.on('error', () => { p.code = 1; r(1); }); });
  return p;
}

export async function run(from, { max, min, now = false, watch = false, plan } = {}) {
  const main = use(mainOf(from));
  // one train at a time: the pid file made only where none is (a stale one, its process gone, replaced)
  const own = W('run.pid');
  const other = takePid(own);
  if (other !== true) { say(`another bin/train run (pid ${other}) is going. next: bin/train status, and run again once it ends`); return 3; }
  const o = { max: +(max || BATCH.MAX), min: +(min || BATCH.MIN), now, plan };
  try {
    if (!watch) return await runOnce(main, o);
    const t0 = Date.now(), poll = +(process.env.TOOLKIT_TRAIN_POLL || 60000);
    for (let i = 1; ; i++) {
      if (i > WATCH_RUNS || Date.now() - t0 > WATCH_HOURS * 3600 * 1000) { say(`watch: stopped after ${i - 1} runs (bound: ${WATCH_RUNS} runs, ${WATCH_HOURS} h). next: bin/train status`); return 1; }
      say(`watch: run ${i}`);
      const code = await runOnce(main, o);
      const left = marks(main).filter((m) => m.state === 'ready').length, q = queued(main).length;
      if (code !== 3 && !left && !q) { say(`watch: nothing ready, nothing queued after run ${i}: done`); return code; }
      if (code === 1) { say(`watch: run ${i} failed: stopped. next: what it said above`); return 1; }
      if (code === 0 && left && !q && !now && left < o.min) { say(`watch: ${left} ready, under the batch of ${o.min}: stopped, waiting for more fronts`); return 0; }
      await sleep(poll);
    }
  } finally { release(); dropPid(own); }
}
async function runOnce(main, { max, min, now, plan }) {
  const t0 = Date.now(), busy = inFlight(main);
  if (busy) { say(`not now: ${busy}. next: bin/train run once it ends (bin/land --queue shows the queue; an entry whose land was stopped by hand: bin/land --withdraw <branch>)`); return 3; }
  const w = wipLine(main, max); if (w) say(w);
  tryGit(main, 'fetch', '-q', 'origin');
  const base = git(main, 'rev-parse', 'origin/main');
  const line = { at: t0, base, handed: [], squashed: [], skipped: [], held: [], dropped: [], pending: [], landed: [], ms: {} };
  const log = (code) => { line.ms.total = Date.now() - t0; fs.appendFileSync(W('runs.jsonl'), `${JSON.stringify(line)}\n`); return code; };
  // (a mark squashed by an earlier run, still pending then, keeps its first sha as `squashed`)
  const drop = (m, why) => { const from = m.from || m.squashed; unmark(m); line.dropped.push({ branch: m.branch, sha: m.sha, ...(from && { from }), why }); say(`${m.branch} dropped: ${why}. next: fix it on its branch, then bin/train ready ${m.branch}`); };
  const skip = (m, why, next) => { line.skipped.push({ branch: m.branch, sha: m.sha, why }); say(`${m.branch} skipped: ${why}. next: ${next}`); };
  const measureNow = () => measureNow_(main, plan, line);
  // the marks: those gone or landed cleared, those moved skipped
  let ms = marks(main);
  for (const m of ms.filter((x) => x.state === 'gone' || x.state === 'landed')) { unmark(m); say(`${m.branch}: mark cleared (${m.state === 'gone' ? 'its branch is gone' : 'main holds it already'})`); }
  for (const m of ms.filter((x) => x.state === 'moved')) skip(m, `committed on since marked (now ${short(m.tip)})`, `bin/train ready ${m.branch} once that commit's review is built`);
  ms = ms.filter((x) => x.state === 'ready');
  const list = ms.slice(0, max);
  if (!list.length || (list.length < min && !now)) {
    say(`${list.length} ready, under the batch of ${min}: nothing lands. next: mark more fronts ready, or bin/train run --now`);
    await measureNow();
    return log(0);
  }
  const sc = scratch(main, base);
  if (sc.error) { line.error = sc.error; say(sc.error); return log(1); }
  // each front alone, as bin/land replays it: one that does not, or holds a merge commit its replay would drop, squashed
  // where its merge with origin/main is clean
  const alone = [];
  for (const m of list) {
    const merges = tryGit(main, 'rev-list', '--merges', '--count', `${base}..${m.sha}`).out !== '0';
    const r = replay(sc.dir, base, [{ branch: m.branch, sha: m.sha }]);
    if (r.conflicted[0]?.gone) { skip(m, `commit ${short(m.sha)} no longer exists`, `bin/train ready ${m.branch}`); continue; }
    if (!r.conflicted.length && !merges) { alone.push(m); continue; }
    const s = squash(main, base, m);
    if (s.why) { skip(m, s.why, `rebase it on origin/main, resolve, then bin/train ready ${m.branch}`); continue; }
    writeJSON(m.file, { ...readJSON(m.file), sha: s.sha, squashed: m.squashed || m.sha });
    line.squashed.push({ branch: m.branch, from: m.squashed || m.sha, sha: s.sha });
    say(`${m.branch} squashed onto origin/main at ${short(s.sha)} (${merges ? 'it holds a merge commit, which a replay drops' : `its commits conflict on ${r.conflicted[0].files.join(', ') || 'a file'}`}; its merge with origin/main is clean)`);
    alone.push({ ...m, sha: s.sha, from: m.squashed || m.sha });
  }
  // then in order: a front that applies alone but not after an earlier one waits for the next run, the pair named
  const b = replay(sc.dir, base, alone.map(({ branch, sha }) => ({ branch, sha })));
  for (const c of b.conflicted) {
    const by = b.applied.filter((a) => a.files.some((f) => c.files.includes(f))).map((a) => a.branch);
    line.held.push({ branch: c.branch, sha: c.sha, with: by, files: c.files });
    say(`${c.branch} held to the next run: it conflicts with ${by.join(', ') || 'an earlier front of this batch'} on ${c.files.join(', ') || 'a file'}; it lands after ${by.length > 1 ? 'them' : 'it'}, or is told then to rebase`);
  }
  const go = alone.filter((m) => b.applied.some((a) => a.branch === m.branch));
  const reads = go.length ? readsOf(sc.dir, base) : null;
  line.reader = go.length > 0 && (reads === null || git(sc.dir, 'diff', '--name-only', base, 'HEAD').split('\n').some((f) => reads.has(f)));
  tryGit(sc.dir, 'switch', '-q', '-f', '--detach', base);
  line.ms.replay = Date.now() - t0;
  if (!go.length) { say('nothing to hand to bin/land. next: the fronts named above'); return log(1); }
  // the hand-off: the lock's first slot held while every front queues, so one holder lands them together
  say(`handing ${go.length} to bin/land: ${go.map((m) => m.branch).join(', ')}`);
  line.handed = go.map(({ branch, sha }) => ({ branch, sha }));
  const t1 = Date.now(), gathered = await hold('bin/train gathering', { first: true, say });
  const ls = go.map((m) => ({ m, p: lander(main, m.branch) }));
  for (;;) {
    const q = queued(main);
    if (ls.every(({ m, p }) => p.code !== null || q.some((x) => x.branch === m.branch && x.sha === m.sha))) break;
    await sleep(300);
  }
  if (gathered !== false) release();
  await Promise.all(ls.map(({ p }) => p.done));
  line.ms.land = Date.now() - t1;
  for (const { m, p } of ls) {
    const oc = outcomeOf(main, m.branch, m.sha), still = queued(main).some((x) => x.branch === m.branch && x.sha === m.sha);
    if (oc === 'landed' || (!oc && !still && p.code === 0)) {
      line.landed.push({ branch: m.branch, sha: m.sha });
      if (readJSON(markFile(m.branch))?.sha === m.sha) fs.rmSync(markFile(m.branch), { force: true });
      for (const c of claims()) if (c.branch === m.branch) fs.rmSync(c.file, { force: true });
    } else if (still) { line.pending.push({ branch: m.branch, sha: m.sha }); say(`${m.branch} still on bin/land's queue (exit ${p.code}): pending, its mark kept. next: bin/train run once it lands`); }
    else drop({ ...m, file: markFile(m.branch) }, `${oc ? `bin/land: ${oc} (said above)` : `bin/land did not queue it (exit ${p.code}): its messages or its quick check, said above`}${m.from || m.squashed ? `; it was squashed from ${short(m.from || m.squashed)}, the branch moved to ${short(m.sha)}` : ''}`);
  }
  if (line.landed.length) await measureNow();
  log(0);
  const due = replanDue(main);
  say(`landed ${line.landed.length} of ${go.length}${line.pending.length ? `, ${line.pending.length} pending` : ''}. next: ${due ? `re-plan (${due}), then bin/train replanned; ` : ''}bin/train next for the next cause; bin/train status for the measure`);
  return 0;
}
/* `bin/train measure`: for each library due (measureDue) and not running, the stage's measure command rewritten to
   --projects <it>, plus the projects a whole-stage run's waitLine named; each started now, the lock's slots pacing
   them; none while bin/land's queue holds a branch (the debounce: the last land of a burst starts it). Returns the
   records started; `line`: runOnce's own, not logged yet. One decider at a time (measure.pid, waited for, a stale one
   replaced: takePid), since two callers at once, two runs ending together or bin/train run beside the measure its
   lands start, would both start the same library. */
async function measureNow_(main, plan, line, only = false) {
  if (!await decider()) { say('another bin/train measure kept deciding for a minute: nothing started. next: bin/train measure'); return []; }
  // (the runs read only now: a land, or the decider before this one, may have started some)
  try { return decide(main, plan, [...runs(main), ...(line ? [line] : [])], only); } finally { dropPid(T('measure.pid')); }
}
/* measure.pid taken, waited for up to a minute; false where it never came free. */
async function decider() {
  const own = W('measure.pid');
  for (let i = 0; i <= 600; i++) { if (takePid(own) === true) return true; await sleep(100); }
  return false;
}
/* Why the main checkout cannot be measured (not on main, uncommitted changes, not at origin/main), or null. */
function mainWhy(main) {
  const on = tryGit(main, 'branch', '--show-current').out, head = tryGit(main, 'rev-parse', 'HEAD').out, om = tryGit(main, 'rev-parse', 'origin/main').out;
  if (on !== 'main') return `on ${on || 'a detached HEAD'}`;
  if (tryGit(main, 'status', '--porcelain', '--untracked-files=no').out) return 'holding uncommitted changes';
  return head === om ? null : `at ${short(head)}, origin/main at ${short(om)}`;
}
function decide(main, plan, all, only) {
  // (first what a land stopped, by the plan and command it was started with, whoever calls; `only`: nothing else)
  const again = unrestarted(all), st = only ? { why: 'nothing else asked' } : stageOf(plan || undefined);
  if (only && !again.length) return [];
  if (st.why && !again.length) { say(`no measure started: ${st.why}`); return []; }
  tryGit(main, 'fetch', '-q', 'origin');
  // (a batch still under the lock can land, though a withdrawal emptied the queue: its own end starts them. The land that
  // asked, this run's own parent, has pushed already and is only letting go: report e4570640)
  const h = landing();
  if (h && (only || h.pid !== process.ppid)) { say(`no measure started: a land holds the measuring lock (${describe(h)}); its end starts them`); return []; }
  const head = tryGit(main, 'rev-parse', 'HEAD').out;
  const libs = st.why ? [] : st.measure ? libsOf(st.measure) : [null], whole = st.measure ? readMeasure([...all].reverse().find((x) => x.measure?.log && x.measure.measure === st.measure)?.measure || {}) : null;
  // (a whole-stage run refused by measure.mjs's waitLine: each project it named gets its own one-project run)
  const waits = whole?.state === 'waiting' ? whole.waits.split(/,\s*/) : [];
  // (the command whole stays due beside them: the libraries it names are measured by it, never only those it waits on)
  const due = [...new Set([...libs, ...waits])].map((lib) => {
    const last = lastOf(all, lib);
    // (only where the command narrows to it: the whole again would be refused again, without end)
    const waited = waits.includes(lib) && forLib(st.measure, lib) !== st.measure && !(last && last.started > whole.started);
    return { lib, why: waited ? `${lib} reads under the bar: its one-project run` : measureDue(main, all, last, head) };
  }).filter((x) => x.why && !again.some((r) => (r.lib ?? null) === null || r.lib === x.lib));
  const first = due[0]?.why || (again.length && `stopped for ${again[0].for}'s land`);
  if (!first) return [];
  if (due.length && !st.measure && !st.exit && !again.length) { say(`no measure started (${due[0].why}): stage ${st.id}'s Measure and Exit cells name no command in backticks`); return []; }
  // (the debounce: a land still queued would move main under it; the last land of the queue starts it)
  const q = queued(main);
  if (q.length) { say(`no measure started (${first}): on bin/land's queue still: ${q.map((x) => `${x.branch} ${short(x.sha)}`).join(', ')}; a land would move main under it`); return []; }
  const why = mainWhy(main);
  if (why) { say(`no measure started (${first}): the main checkout ${main} is ${why}: the measure reads main as landed. next: git -C ${main} pull --ff-only, then bin/train measure`); return []; }
  const begin = (stage, lib, plan, why) => {
    const rec = startMeasure(main, stage, head, lib, plan);
    fs.appendFileSync(W('runs.jsonl'), `${JSON.stringify({ at: rec.started, measure: rec })}\n`);
    say(`${stage.measure ? 'full measure' : 'exit check (the stage names no measure command)'} of stage ${stage.id}${lib ? ` for ${lib}` : ''} started (${why}) in the main checkout at ${short(head)}: ${rec.log}. next: bin/train status`);
    return rec;
  };
  const resumed = again.map((r) => begin({ ...r, id: r.stage }, r.lib ?? null, r.plan, `stopped for ${r.for}'s land: started again`));
  if (!st.measure && !st.exit) return resumed;
  // (one run per command it starts: libraries whose command cannot be narrowed share the command whole, recorded as it)
  const started = new Set();
  return resumed.concat(due.flatMap(({ lib: asked, why }) => {
    const cmd = st.measure && forLib(st.measure, asked);
    if (st.measure && cmd === null) { say(`no measure started for ${asked} (${why}): \`${st.measure}\` is not a simple command, so --projects ${asked} cannot be appended to it. next: name --projects in the stage's Measure cell`); return []; }
    if (started.has(cmd)) return [];
    started.add(cmd);
    // (the command whole, null: never one whose only library is the one asked)
    const lib = st.measure && cmd === st.measure && listsOf(cmd).size !== 1 ? null : asked;
    return [begin({ ...st, measure: cmd }, lib, plan, why)];
  }));
}
/* `bin/train measure`: measureNow_ alone; `stopped`: only what a land stopped and nothing started since. */
export async function measure(from, { plan, stopped = false } = {}) {
  await measureNow_(use(mainOf(from)), plan, null, stopped);
  return 0;
}
/* `bin/train stop <branch>`, bin/land's as it queues the branch: the train's own measures still running stopped where the
   branch changes a file the reading gate reads (land.mjs readsOf at origin/main and its tip; every file where the tree
   has no gate), each by the pid it recorded and only while that pid's command is still the one it started (a reused
   pid is left alone), its process group with it; a `stopped` line kept, so unrestarted starts them again once the queue
   empties (bin/land's measure after a land, or `measure --stopped` where none landed). A measure left running read main as it was and held the lock slots the
   land waited on, 80 minutes (report ef6a1d15). */
export async function stop(from, branch) {
  const main = use(mainOf(from));
  // (a measure being started as the branch queues is recorded first; a decider that never ends holds no stop back)
  await decider();
  try { return stopNow(main, branch); } finally { dropPid(T('measure.pid')); }
}
function stopNow(main, branch) {
  const live = [...new Map(runs(main).filter((r) => r.measure?.log && r.measure.pid).map((r) => [r.measure.pid, readMeasure(r.measure)])).values()].filter((m) => m.state === 'running');
  if (!live.length) return 0;
  const sha = branch && tipOf(main, branch);
  if (!sha) { say(`no branch ${branch}: no measure stopped`); return 2; }
  const base = tryGit(main, 'rev-parse', 'origin/main').out, reads = readsOf(main, base, sha);
  const files = tryGit(main, 'diff', '--name-only', `${base}...${sha}`).out.split('\n').filter(Boolean);
  if (reads !== null && !files.some((f) => reads.has(f))) return 0;
  const stopped = live.filter((m) => {
    if (readMeasure(m).state !== 'running' || !isOurs(m)) return false; // (read again: the files above take seconds)
    try { process.kill(-m.pid, 'SIGTERM'); } catch { try { process.kill(m.pid, 'SIGTERM'); } catch { return false; } }
    return true;
  });
  if (!stopped.length) return 0;
  fs.appendFileSync(W('runs.jsonl'), `${JSON.stringify({ at: Date.now(), for: branch, stopped: stopped.map(({ pid, lib, log }) => ({ pid, lib, log })) })}\n`);
  for (const m of stopped) say(`stopped the ${m.measure ? 'measure' : 'exit check'}${m.lib ? ` of ${m.lib}` : ''} (pid ${m.pid}): ${branch} changes what the reading gate reads, so it read main as it was; started again once the queue empties`);
  return 0;
}
/* The stage's measure then its exit, in the background in the main checkout, each command's start and end in its log. */
function startMeasure(main, st, sha, lib = null, plan = null) {
  const cmds = [['measure', st.measure], ['exit', st.exit]].filter(([, c]) => c);
  // (main's own train.mjs, never this file's path, a worktree's when bin/land runs from one and gone once it is removed)
  // (it ends with bin/train measure, so work landed during it gets one follow-on run, never a kill)
  const script = `${cmds.map(([k, c]) => `echo "train: ${k} begins"; (${c}); echo "train: ${k} exited $?"`).join('; ')}; ${JSON.stringify(process.execPath)} ${JSON.stringify(trainOf(main))} measure${plan ? ` --plan ${JSON.stringify(plan)}` : ''}`;
  const log = W(`measure-${new Date().toISOString().replace(/[:.]/g, '-')}.log`), fd = fs.openSync(log, 'a');
  const env = { ...process.env }; delete env.TOOLKIT_LOCK_HELD;
  const c = spawn('sh', ['-c', script], { cwd: main, detached: true, stdio: ['ignore', fd, fd], env });
  c.unref(); fs.closeSync(fd);
  return { lib, stage: st.id, plan: st.plan, measure: st.measure, exit: st.exit, log, pid: c.pid, sha, started: Date.now() };
}

/* ---- next, claim ---- */
/* eval.mjs --mechanisms' causes table (§D 28), in its order: { completes, units, rows, kind, projects, key }. */
export function causesOf(text) {
  const at = String(text).search(/^causes ranked by units completed/m);
  if (at < 0) return [];
  return [...String(text).slice(at).matchAll(/^ *(\d+) +(\d+) +(\d+) {2}(mechanism|detail) +(\S*) {2}(\S.*)$/gm)]
    .map((m) => ({ completes: +m[1], units: +m[2], rows: +m[3], kind: m[4], projects: m[5], key: m[6].trim() }));
}
/* eval.mjs --mechanisms' phase lines (stagePhases, §D 28): [{ project, phase, reason }]. */
export const phasesOf = (text) => [...String(text).matchAll(/^ {2}phase (\S+): (mechanics|detail|none|not computed) — (.*)$/gm)].map((m) => ({ project: m[1], phase: m[2], reason: m[3] }));
export function next(from, { rank, plan } = {}) {
  const main = use(mainOf(from)), st = stageOf(plan || undefined), at = st.why ? null : `${st.plan}#${st.id}`;
  const kept = readJSON(T('rank.json')) || {}, cmd = rank || (at && kept[at]);
  if (!cmd) { say(`no ranker named${at ? ` for stage ${st.id}` : ''}. next: bin/train next --rank "<command printing eval.mjs --mechanisms' causes table>"`); return 2; }
  if (rank && at && kept[at] !== rank) writeJSON(W('rank.json'), { [at]: rank });
  const r = spawnSync('sh', ['-c', cmd], { cwd: main, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) { say(`the ranker failed (exit ${r.status}): ${String(r.stderr || '').trim().split('\n').pop()}`); return 1; }
  const taken = new Set(claims().map((c) => c.key)), causes = causesOf(r.stdout);
  const phases = phasesOf(r.stdout);
  if (!phases.length) say('no phase printed: the ranker printed no "phase <project>:" line (eval.mjs --mechanisms prints one a project)');
  for (const p of phases) say(`phase ${p.project}: ${p.phase} — ${p.reason}${p.phase === 'detail' ? ' (per-unit fronts, larger batches)' : p.phase === 'mechanics' ? ' (one writer per mechanism, small batches)' : ''}`);
  if (!causes.length) { say('the ranker printed no causes table ("causes ranked by units completed")'); return 1; }
  const top = causes.find((c) => !taken.has(c.key));
  if (!top) { say(`every ranked cause is claimed (${taken.size}). next: bin/train status`); return 0; }
  say(`top unclaimed cause: ${top.key} (${top.kind}; completes ${top.completes} unit(s), touches ${top.units}, ${top.rows} row(s)${top.projects ? `; ${top.projects}` : ''}). next: bin/worktree <name>, then there bin/train claim "${top.key}"`);
  return 0;
}
export function claim(from, key, branch) {
  use(mainOf(from));
  branch = branch || git(from, 'rev-parse', '--abbrev-ref', 'HEAD');
  if (!key || notFront(branch)) { say('usage: bin/train claim "<cause key>" [<branch>], from the front\'s worktree'); return 2; }
  const had = claims().find((c) => c.key === key);
  if (had && had.branch !== branch) { say(`${key} is ${had.branch}'s since ${hhmm(had.at)}: one writer per cause. next: bin/train next`); return 1; }
  writeJSON(W('claims', `${encodeURIComponent(key).slice(0, 200)}.json`), { key, branch, at: Date.now() });
  say(`${key} claimed by ${branch}. next: fix it, review it, build the review's findings, then bin/train ready`);
  return 0;
}
export function unclaim(from, key) {
  use(mainOf(from));
  const had = key && claims().find((c) => c.key === key);
  if (!had) { say(`${key || '(no key)'} is claimed by no front`); return key ? 1 : 2; }
  fs.rmSync(had.file, { force: true });
  say(`${key} let go by ${had.branch}. next: bin/train next`);
  return 0;
}

/* ---- status ---- */
export function summaryLine(from) {
  const main = use(mainOf(from)), ms = marks(main), all = runs(main), r = all[all.length - 1], m = measureOf(main, all), due = replanDue(main, all);
  const n = (s) => ms.filter((x) => x.state === s).length;
  const lastRun = r ? `last run ${hhmm(r.at)} landed ${r.landed?.length || 0}${r.pending?.length ? `, ${r.pending.length} pending` : ''}${r.dropped?.length ? `, dropped ${r.dropped.length}` : ''}` : 'no run yet';
  const codes = m ? Object.values(m.codes).filter((c) => c !== null) : [];
  return `train: ${n('ready')} ready${n('moved') ? `, ${n('moved')} to mark again` : ''}; ${lastRun}${m ? `; ${m.measure ? 'measure' : 'exit check'} ${m.waits ? `waiting on ${m.waits}` : `${m.state}${codes.length ? ` ${codes.join('/')}` : ''}`}` : ''}${due ? '; re-plan due' : ''} (bin/train status)`;
}
export function status(from, { plan } = {}) {
  const main = use(mainOf(from)), ms = marks(main), all = runs(main), st = stageOf(plan || undefined);
  console.log(st.why ? `stage: not read (${st.why})` : `stage ${st.id}: measure ${st.measure ? `\`${st.measure}\`` : 'none in backticks'}; exit ${st.exit ? `\`${st.exit}\`` : 'none in backticks'}`);
  console.log('ready fronts (oldest first):');
  if (!ms.length) console.log('  none');
  for (const m of ms) console.log(`  ${m.branch} ${short(m.sha)} marked ${hhmm(m.at)}: ${m.state === 'moved' ? `committed on since (now ${short(m.tip)}): mark again` : m.state}${m.review ? `; review ${m.review}` : ''}${m.squashed ? `; squashed from ${short(m.squashed)}` : ''}`);
  const cl = claims(); if (cl.length) console.log(`claimed causes: ${cl.map((c) => `${c.key} (${c.branch})`).join('; ')}`);
  console.log('last runs:');
  if (!all.length) console.log('  none');
  const names = (xs) => xs.map((s) => s.branch).join(' ');
  for (const r of all.slice(-3)) console.log(`  ${new Date(r.at).toISOString().slice(0, 16).replace('T', ' ')}: handed ${r.handed?.length || 0}, landed ${r.landed?.length || 0}${r.pending?.length ? `, pending ${names(r.pending)}` : ''}${r.squashed?.length ? `, squashed ${names(r.squashed)}` : ''}${r.skipped?.length ? `, skipped ${names(r.skipped)}` : ''}${r.held?.length ? `, held ${names(r.held)}` : ''}${r.dropped?.length ? `, dropped ${names(r.dropped)}` : ''}${r.error ? `, ${r.error}` : ''}, ${Math.round((r.ms?.total || 0) / 60000)} min`);
  const m = measureOf(main, all);
  if (m) {
    const c = (k) => (m[k] ? `${k} \`${m[k]}\`${m.codes[k] !== null ? ` exit ${m.codes[k]}` : ''}` : null);
    console.log(`${m.measure ? 'measure' : 'exit check'} of stage ${m.stage} at ${short(m.sha)} since ${hhmm(m.started)}: ${m.waits ? `waiting on ${m.waits}, under the bar: a whole-stage re-measure waits on their fronts (measure.mjs refused it, exit 2)` : m.state}; ${[c('measure'), c('exit')].filter(Boolean).join('; ')}; log ${m.log}`);
  }
  const w = wipLine(main, BATCH.MAX), busy = inFlight(main), due = replanDue(main, all), again = unrestarted(all), n = ms.filter((x) => x.state === 'ready').length;
  if (w) console.log(w);
  if (busy) console.log(`in flight: ${busy}`);
  if (again.length) {
    const why = busy ? 'a land is in flight or queued' : mainWhy(main);
    console.log(`stopped for a land, not started again: ${again.map((r) => `the ${r.measure ? 'measure' : 'exit check'} of ${r.lib || `stage ${r.stage}`} (${r.for})`).join(', ')}${why ? `; ${busy ? why : `the main checkout is ${why}`}` : ''}. next: ${busy ? 'the land\'s end starts it' : `${why ? `git -C ${main} pull --ff-only, then ` : ''}bin/train measure --stopped`}`);
  }
  if (due) console.log(`re-plan due: ${due}. next: re-plan, then bin/train replanned`);
  console.log(`next: ${busy ? 'bin/train run once the land ends' : n ? `bin/train run${n < BATCH.MIN ? ` --now (under the batch of ${BATCH.MIN}), or wait for more` : ''}` : 'bin/train next, and fronts marked ready'}`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const [cmd, ...rest] = process.argv.slice(2), valued = ['--max', '--min', '--rank', '--plan'];
  const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
  const bare = rest.filter((a, i) => !a.startsWith('--') && !valued.includes(rest[i - 1])), cwd = process.cwd(), plan = opt('--plan') && path.resolve(opt('--plan'));
  if (cmd === 'ready') process.exitCode = await ready(cwd, bare[0]);
  else if (cmd === 'run') process.exitCode = await run(cwd, { max: opt('--max'), min: opt('--min'), now: rest.includes('--now'), watch: rest.includes('--watch'), plan });
  else if (cmd === 'measure') process.exitCode = await measure(cwd, { plan, stopped: rest.includes('--stopped') });
  else if (cmd === 'stop') process.exitCode = await stop(cwd, bare[0]);
  else if (cmd === 'status') process.exitCode = status(cwd, { plan });
  else if (cmd === 'next') process.exitCode = next(cwd, { rank: opt('--rank'), plan });
  else if (cmd === 'claim') process.exitCode = claim(cwd, bare[0], bare[1]);
  else if (cmd === 'unclaim') process.exitCode = unclaim(cwd, bare[0]);
  else if (cmd === 'replanned') { use(mainOf(cwd)); writeJSON(W('replanned.json'), { at: Date.now() }); say('re-plan recorded. next: bin/train next'); }
  else { console.error('usage: bin/train ready [<branch>] | run [--max N] [--min N] [--now] [--watch] [--plan <file>] | measure [--stopped] [--plan <file>] | stop <branch> | status [--plan <file>] | next [--rank <cmd>] [--plan <file>] | claim <cause key> [<branch>] | unclaim <cause key> | replanned'); process.exitCode = 2; }
}
