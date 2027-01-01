#!/usr/bin/env node
/*
 * tools/claude-hooks/reports.mjs — a project reports, the toolkit fixes
 * (toolkit-standard §D 8). One place a project session files a toolkit gap,
 * and the toolkit's sessions take it up from there (bin/report).
 *
 *   bin/report open --where <toolkit file[:line or row]> [--tool <its tool folder>] --repro "<command>" --expected "…" --actual "…" [--fix "…"]
 *                   [--meanwhile "<what sessions do until the fix lands>"]   one instruction every session follows until the
 *                                                 report settles or closes, shown in each prompt's brief (meanwhileBrief,
 *                                                 hooks.mjs brief); one owner and one wording, so no session invents its own.
 *                                                 Given again with --same, it replaces the last
 *                   --impact blocks|wrong|slow|minor [--blocking "<the work waiting on it>"]
 *                                                 how much it costs, so triage ranks it: blocks (work waits on it), wrong (a
 *                                                 wrong result), slow (a cost in time), minor. A join gives its own: the
 *                                                 report ranks by the worst given; one filed before 2026-12-18 reads
 *                                                 "impact: not given" and ranks after minor
 *                   [--same <id> | --new]          run in the project. A report is known by its tool and file (the line
 *                                                 aside) and a random part, never by its wording: where open or settled ones
 *                                                 sit on that tool and file, open lists them and asks for --same <id> (join
 *                                                 it, or reopen it once settled) or --new. The reporter's folder becomes
 *                                                 <project>; its label is kept out by the push's name check (§D 6). Run in
 *                                                 the toolkit (a gap in another session's path), the reporter is `toolkit`
 *   bin/report claim <id> | release <id>          the session working on it (CLAUDE_CODE_SESSION_ID); only it releases
 *   bin/report hold <id> --why "stage S<n>: …" --proven "<what was run> → <what it printed>"
 *                                                 its claimer, once this report's own run on today's toolkit shows the
 *                                                 gap is real and a stage of an open plan has to come first: the Stop
 *                                                 hook leaves the claim alone while that stage is still to run
 *   bin/report route <id> <session>               hand a report over: routed to that session from now on, its claim dropped
 *   bin/report triage <id> fact|mechanic|ruling|gap [--note "…"]   a ruling goes back to its reporters' projects
 *   bin/report confirm <id>                       in a reporting project, once settled, after its repro was rerun against the fix
 *   bin/report close <id> --why "…" [--same <id>]  a report that was wrong, or a duplicate of another (--same; no cycle)
 *   bin/report list [--open | --settled-for <label>]
 *   bin/report --count [--items] [--root <dir>]   how many of this machine's reports are open and held under no named stage,
 *                                                 of all it holds (toolkit-standard §D 0): countItems
 *   bin/report migrate                            once: each report whose id is of the old, wording-made shape gets a new one
 *
 * The store is one append-only file of events, reports.jsonl in the state
 * folder (state-dir.mjs); a report's state is folded from them on every read
 * and never written down (§D 17). A report is settled by a commit on the
 * toolkit's origin/main that carries `Report: <id>` and touches a test (or only prose): read
 * from git log, not recorded, because bin/land rewrites SHAs. A reopen
 * records the commits already settling it, which no longer count. Written
 * 2026-12-02, when gaps a project found reached the toolkit only as messages
 * to whichever session was open, and the maintainer asked for "a more
 * permanent workflow rather than send things to a session".
 * The toolkit files reports too: upgrade notices and pin nags (NOTICES,
 * project-check/upgrade-notices.mjs), each opened under the project and ruled
 * back to it in one event (open's `triage`), so it is never an open report
 * routed to a toolkit session, and only the project's confirm closes it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { stateDir } from './state-dir.mjs';
import { stagesToRun } from './stages.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const HOUR = 3600 * 1000, DAY = 24 * HOUR;
/* What a hold is: the stage its fix waits for, in the one form that names it ("stage S3", the first so named), and the
   run that shows the gap on today's toolkit, what was run and what it printed on either side of an arrow. */
const stageNamed = (why) => /\b[Ss]tage (S\d+[a-z]?)\b/.exec(why || '')?.[1] || '';
const PROOF = /\S\s*(?:→|->)\s*\S/;
export const HOLD = 'bin/report hold <id> --why "stage S<n>: …" --proven "<what was run> → <what it printed>"';
// a report open this long is said to be stale at every start; it is never dropped
export const STALE = 14 * DAY;
export const CLASSES = ['fact', 'mechanic', 'ruling', 'gap'];
// how much a report costs, worst first: ranked by it (the user's ruling, relayed by round-trip 2026-12-18)
export const IMPACTS = ['blocks', 'wrong', 'slow', 'minor'];
/* Which of the toolkit's standing sessions fixes a report, by the folder or file its tool or place is in (the user's
   sessions: round-trip, toolkit-kb, toolkit-wow, toolkit-general). The first place that holds it wins; the rest is general's. */
export const ROUTES = [
  ['round-trip', ['tools/round-trip', 'tools/component-contract', 'tools/parity', 'tools/snapshot', 'tools/tokens', 'plugins/design-system-snapshot']],
  ['toolkit-kb', ['knowledge', 'research']],
  // the way of work's stage machinery (the user, 2026-12-30: "Add a toolkit-wow route")
  ['toolkit-wow', ['tools/shared/status.mjs', 'tools/shared/phase-checkout.mjs', 'tools/shared/ship.mjs', 'tools/claude-hooks/stages.mjs', 'tools/claude-hooks/progress.mjs']],
];
export const GENERAL = 'toolkit-general';

// (TOOLKIT_REPORTS_FILE: one check's own copy, so what it counts twice does not move between, principles.mjs oneStore)
export const storePath = () => process.env.TOOLKIT_REPORTS_FILE || path.join(stateDir(), 'reports.jsonl');
const git = (dir, args) => { try { return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };

export function events(file = storePath()) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return []; }
  // a torn line (a write cut short) is skipped, never the store
  const evs = text.split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
  // in time order, not file order: two machines' logs merged by git (bin/state, a union merge) interleave by machine,
  // and a claim must not fold after the release that followed it. Stable, so events of one instant keep their order.
  return evs.map((e, i) => [e, i]).sort((a, b) => (a[0].at ?? 0) - (b[0].at ?? 0) || a[1] - b[1]).map(([e]) => e);
}
/* What of the store could not be read, '' when all of it was; no store at all is no report filed. */
export const storeUnread = () => {
  let text; try { text = fs.readFileSync(storePath(), 'utf8'); } catch (e) { return e.code === 'ENOENT' ? '' : `the report store: ${e.code || e.message}`; }
  const torn = tornIn(text);
  return torn ? `${torn} line(s) of the report store` : '';
};
const tornIn = (text) => text.split('\n').filter((l) => { try { return l && !JSON.parse(l); } catch { return true; } }).length;
// a torn last line gets its newline first, so the next event is a line of its own
const append = (ev) => {
  const f = storePath();
  let torn = false;
  try { const size = fs.statSync(f).size; if (size) { const fd = fs.openSync(f, 'r'); const b = Buffer.alloc(1); fs.readSync(fd, b, 0, 1, size - 1); fs.closeSync(fd); torn = b[0] !== 10; } } catch { /* no store yet */ }
  fs.appendFileSync(f, (torn ? '\n' : '') + JSON.stringify(ev) + '\n');
};

const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
// the file a place names, its line left out in any of the forms it is written: a line moves with every edit above it
export const fileOf = (where) => norm(where).replace(/(?::\d+(?:[-:]\d+)*|#l\d+(?:-l?\d+)?|,?\s*\(?\s*lines?\s+\d+(?:\s*-\s*\d+)?\s*\)?|\s+l\d+(?:-l?\d+)?)$/, '');
const keyOf = (r) => `${norm(r.tool)}\u0000${fileOf(r.where)}`;
/* A report's id: its tool and file and a random part, never its wording, which two reporters never write alike; the
   random part keeps two stores, two reports opened at once and an old `Report:` commit from meeting a new id. */
export const idOf = (tool, where, nonce) => createHash('sha256').update(`${keyOf({ tool, where })}\u0000${nonce}`).digest('hex').slice(0, 8);
const nextId = (all, tool, where) => { for (;;) { const id = idOf(tool, where, randomBytes(8).toString('hex')); if (!all.has(id) && !all.aliases?.has(id)) return id; } };
/* The reporter's folder in what a report says (repro, expected, actual, fix) becomes `<project>`, whole, by segment,
   without case on macOS, whose disk ignores it. A label anywhere else is the push's name check's (project-names.sh,
   inside identifiers too): one place that refuses, not a guess here at what in prose is a name. */
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const forms = (dir) => { const home = process.env.HOME || ''; return [dir, dir && home && dir.startsWith(home + '/') ? '~' + dir.slice(home.length) : null].filter(Boolean); };
const ci = process.platform === 'darwin' ? 'i' : '';
export const unlabel = (text, dir) => {
  let t = String(text ?? '');
  for (const d of forms(dir)) t = t.replace(new RegExp(`${esc(d)}(?=[/\\s'"\`.):,]|$)`, 'g' + ci), '<project>');
  return t;
};
const underDir = (where, dir) => forms(dir).some((d) => new RegExp(`${esc(d)}(?=[/\\s'"\`.):,]|$)`, ci).test(String(where || '')));

// a place as the toolkit names it: relative to its root, whatever checkout or home form it was written in
// (without case on macOS, whose disk ignores it)
const clean = (s, toolkit = TOOLKIT) => {
  let t = String(s || '').trim().replace(/^\.\//, '');
  const fold_ = (x) => (ci ? x.toLowerCase() : x);
  for (const root of [toolkit, TOOLKIT, '~/Projects/toolkit']) if (fold_(t).startsWith(fold_(root) + '/')) t = t.slice(root.length + 1);
  return t.replace(/^\.claude\/worktrees\/[^/]+\//, '');
};
/* The tool a place belongs to, read from its file: the folder under tools/, plugins/ or skills/ that holds it, else
   its top folder (bin, standards, knowledge…), else the root. One owner for a report's tool, so two reports on one
   file always share a key, whatever each reporter called the tool. */
export const toolFromWhere = (where) => {
  const parts = clean(where).split(/[:#\s]/)[0].split('/').filter(Boolean);
  if (['tools', 'plugins', 'skills'].includes(parts[0]) && parts.length > 2) return `${parts[0]}/${parts[1]}`;
  return parts.length > 1 ? parts[0] : '(root)';
};
/* The tools a report may name: each folder under tools/, plugins/ and skills/, and the toolkit's top folders that
   hold no tool of their own. A bare name is the tool folder that has it (parity → tools/parity). */
const TOP = ['bin', 'standards', 'knowledge', 'research'];
export const toolsOf = (toolkit = TOOLKIT) => [...['tools', 'plugins', 'skills'].flatMap((d) => { try { return fs.readdirSync(path.join(toolkit, d), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => `${d}/${e.name}`); } catch { return []; } }), ...TOP.filter((d) => fs.existsSync(path.join(toolkit, d)))];
// (without case on macOS; a name two folders share, a top folder's included, is refused with both)
export function toolOf(tool, toolkit = TOOLKIT) {
  const low = (x) => (ci ? x.toLowerCase() : x);
  const t = low(clean(tool, toolkit).replace(/\/+$/, '')), all = toolsOf(toolkit);
  const exact = all.find((x) => low(x) === t);
  const named = all.filter((x) => x !== exact && low(x.split('/').pop()) === t).sort();
  if (exact && !exact.includes('/') && named.length) throw new Error(`--tool ${tool} names more than one tool: ${[exact, ...named].join(', ')}; give the folder`);
  if (exact) return exact;
  if (named.length > 1) throw new Error(`--tool ${tool} names more than one tool: ${named.join(', ')}; give the folder`);
  if (!named.length) throw new Error(`--tool ${tool} is not a toolkit tool; one of: ${all.join(', ')}`);
  return named[0];
}
// the file a place names must be in the toolkit's tree: a project path (src/Button.tsx) is not a toolkit gap's place
export function whereOf(where, toolkit = TOOLKIT) {
  const w = clean(where, toolkit), file = w.split(/[:#\s]/)[0];
  const isFile = (() => { try { return fs.statSync(path.join(toolkit, file)).isFile(); } catch { return false; } })();
  if (!file || file.startsWith('..') || path.isAbsolute(file) || !isFile) throw new Error(`--where ${where}: ${file || 'nothing'} is not a file in the toolkit; name the toolkit file (file:line, or file and row) that is wrong`);
  // the file as the disk spells it (macOS finds Tools/Parity/run.mjs too), so its tool, key and route are one
  const disk = (() => { try { return path.relative(fs.realpathSync.native(toolkit), fs.realpathSync.native(path.join(toolkit, file))); } catch { return file; } })();
  return (disk.startsWith('..') ? file : disk) + w.slice(file.length);
}
const under = (s, place) => s === place || (s.startsWith(place) && /^[/:#\s]/.test(s.slice(place.length))); // a folder, or a file with its line or row
export function route({ tool, where }) {
  const places = [clean(where), clean(tool), `tools/${clean(tool)}`];
  for (const [session, routed] of ROUTES) if (places.some((p) => routed.some((r) => under(p, r)))) return session;
  return GENERAL;
}

/* The repo a folder belongs to, a worktree's main checkout included: a project's label is that folder's name. */
const rootOf = (dir) => {
  const common = git(dir, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (!common) return null;
  const real = (() => { try { return fs.realpathSync(common); } catch { return common; } })();
  return path.basename(real) === '.git' ? path.dirname(real) : real;
};
// a folder outside git has no label to report under: refused, never its own name taken for one
export const labelOf = (dir) => { const r = rootOf(dir); if (!r) throw new Error(`${dir} is not in a git repo: run bin/report from the project's repo`); return path.basename(r); };
export { rootOf };
// the reporter a toolkit session files under: it confirms nothing (it is the fixer), so settled or ruled it is done;
// a project repo of that name is refused, never taken for it
export const TOOLKIT_REPORTER = 'toolkit';
const isToolkit = (dir, toolkit) => { const r = rootOf(dir); return !!r && r === rootOf(toolkit); };
// whether the toolkit checkout holds a commit: a reporter whose toolkit lacks the fix reruns the old code
const holds = (toolkit, sha) => { try { execFileSync('git', ['-C', toolkit, 'merge-base', '--is-ancestor', sha, 'HEAD'], { stdio: 'ignore' }); return true; } catch { return false; } };

/* The toolkit's main, read for reports: { commits: [{ sha, at, ids, tests }], strays, unread }. Only a commit touching a
   test, or of prose alone, settles; a `Report:` line git does not read as a trailer is a stray, said, never counted; a main that cannot be
   read is said (unread), never taken for "nothing settled". */
const TEST = /(^|\/)(tests?|__tests__)\/|(^|\/)test-[^/]+$|\.(test|spec)\.[^/]+$/;
const ID = /^[0-9a-f]{8}$/;
export function readMain(toolkit = TOOLKIT, ref = 'origin/main') {
  if (!git(toolkit, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`])) return { commits: [], strays: [], unread: `${ref} not found in ${toolkit}` };
  const out = git(toolkit, ['log', ref, '-E', '--grep=^Report:', '--format=%x00%H%x01%ct %at%x01%(trailers:key=Report,valueonly,separator=%x02)%x01%B%x01', '--name-only']);
  const commits = [], strays = [];
  for (const c of out.split('\u0000').filter((x) => x.trim())) {
    const [sha, ct, trailers, body, files] = c.split('\u0001');
    const ids = [...new Set((trailers || '').split(/[\u0002,\s]+/).filter((x) => ID.test(x)))];
    // a Report: line git read as a trailer but naming no id ("Report: none — <why>") settles nothing and is no stray
    if (!ids.length) { if (!(trailers || '').trim() && /^Report:/m.test(body || '')) strays.push(sha.slice(0, 10)); continue; }
    // the commit's date; the later of it and the author date only for a reopen's time fallback (late)
    const [committed, authored] = ct.split(' ').map(Number);
    // a commit of prose alone (a knowledge page, a guide) has no code a test could hold, so it settles as a test does
    // (2026-12-09: a knowledge report and a setup-guide report could only be closed by hand)
    const changed = (files || '').split('\n').map((f) => f.trim()).filter(Boolean);
    const prose = changed.length > 0 && changed.every((f) => /\.md$/.test(f));
    // (authored: a land replays a commit under a new sha and keeps its author date, so a fix is known by that)
    commits.push({ sha: sha.slice(0, 10), at: committed * 1000, authored, late: Math.max(committed, authored || 0) * 1000, ids, prose, tests: prose || changed.some((f) => TEST.test(f)) });
  }
  return { commits, strays, unread: null };
}
export const settling = (toolkit = TOOLKIT, ref = 'origin/main') => readMain(toolkit, ref).commits;

// when a session last acted: its gate state, written on each of its tool calls (gates.mjs), as plans are judged
const gatesActive = (session) => { try { return fs.statSync(path.join(stateDir(), `toolkit-gates-${session}.json`)).mtimeMs; } catch { return 0; } };

const resolve = (all, id) => { for (let i = 0; i < 20 && all.aliases?.has(id); i++) id = all.aliases.get(id); return id; };
/* A report from before tools were read from the place: its tool read the same way where its file is still in the
   toolkit, so its key meets new ones; else the tool it named, as a tool folder where one has that name. */
const oldTool = (e, toolkit) => {
  try { return toolFromWhere(whereOf(e.where, toolkit)); } catch { /* the file moved or went: its named tool */ }
  try { return toolOf(e.tool, toolkit); } catch { return e.tool; }
};
export function fold(evs, commits = [], { now = Date.now(), activeAt = gatesActive, toolkit = TOOLKIT, toRun = null } = {}) {
  const all = new Map();
  // an id a report had before a migrate still finds it (a Report: trailer, a claim, --same): never lost
  all.aliases = new Map();
  for (const e of evs) {
    if (e.kind === 'open') {
      // an open under an old id joins the report it now names
      const id = resolve(all, e.id);
      let r = all.get(id);
      if (!r) all.set(id, r = { v2: e.v === 2, id, tool: e.v === 2 ? e.tool : oldTool(e, toolkit), where: e.where, repro: e.repro, expected: e.expected, actual: e.actual, fix: e.fix, opened: e.at, head: e.head, reporters: [], confirmed: [], claim: null, triage: null, settledBy: null, closed: null, dupOf: null, reopened: 0, before: null, session: route(e) });
      if (e.project && !r.reporters.includes(e.project)) r.reporters.push(e.project);
      if (e.triage) r.triage = { class: e.triage.class, note: e.triage.note || '' };
      // (the worst impact any reporter gave, and every waiting work named)
      if (IMPACTS.includes(e.impact) && (!r.impact || IMPACTS.indexOf(e.impact) < IMPACTS.indexOf(r.impact))) r.impact = e.impact;
      if (e.blocking) (r.blocking ||= []).includes(e.blocking) || r.blocking.push(e.blocking);
      // the last one given: one wording for every session
      if (e.meanwhile) r.meanwhile = e.meanwhile;
      continue;
    }
    // a report renamed once to an id of the current shape (bin/report migrate): its history moves with it
    if (e.kind === 'migrate') { const r = all.get(e.from); if (r && !all.has(e.id)) { all.delete(e.from); r.id = e.id; r.migrated = true; all.set(e.id, r); all.aliases.set(e.from, e.id); } continue; }
    const r = all.get(resolve(all, e.id));
    if (!r) continue;
    if (e.kind === 'claim') r.claim = { session: e.session, at: e.at };
    // a claim whose fix waits for a stage of an open plan
    else if (e.kind === 'hold') { if (r.claim?.session === e.session) r.claim.held = { why: e.why, proven: e.proven, plans: e.plans, at: e.at }; }
    else if (e.kind === 'release') r.claim = null;
    else if (e.kind === 'route') { r.session = e.session; r.claim = null; }
    else if (e.kind === 'triage') r.triage = { class: e.class, note: e.note || '' };
    else if (e.kind === 'confirm' && !r.confirmed.includes(e.project)) r.confirmed.push(e.project);
    else if (e.kind === 'close') { r.closed = e.why || 'closed'; r.dupOf = e.same || null; }
    // the same gap seen again after its fix: the commits that settled it before (before) no longer do
    else if (e.kind === 'reopen') { r.reopened = e.at; r.before = e.before || null; r.opened = e.at; r.closed = null; r.dupOf = null; r.confirmed = []; r.triage = null; r.claim = null; }
  }
  // a test-touching commit settles, unless the reopen named it; a reopen that could not read main falls back to time
  const settles = (r, c) => (r.before ? !r.before.includes(c.sha) : !((c.late ?? c.at) < r.reopened - 1000));
  for (const c of commits) if (c.tests) for (const id of c.ids) { const r = all.get(resolve(all, id)); if (r && !r.settledBy && settles(r, c)) r.settledBy = c.sha; }
  for (const r of all.values()) {
    r.status = r.closed ? 'closed' : r.settledBy ? 'settled' : r.triage?.class === 'ruling' ? 'routed' : 'open';
    r.done = r.status === 'closed' || (r.status !== 'open' && r.reporters.every((p) => r.confirmed.includes(p) || p === TOOLKIT_REPORTER));
    r.claimedBy = r.claim && Math.max(r.claim.at, activeAt(r.claim.session)) > now - HOUR ? r.claim.session : null;
    const h = r.claim?.held, to = h && PROOF.test(h.proven || '') && stageNamed(h.why);
    // a hold stands while its stage is still to run in each open plan that had it (two plans may use one name): exited,
    // waived, dropped, or its plan over in any of them, it has ended
    r.held = to && h.plans?.every((p) => (toRun ||= stagesToRun()).get(to)?.includes(p)) ? h.why : null;
    r.stale = r.status === 'open' && now - r.opened > STALE;
  }
  return all;
}

// null where this machine has no store: the id cannot be checked here
/* The store folded without main's commits, once per state of the file: a command reads it once, and again only
   after it wrote. */
let memo = null;
const NONE = [];
const stored = (commits = NONE) => {
  let key = '';
  try { const st = fs.statSync(storePath()); key = `${storePath()}:${st.size}:${st.mtimeMs}`; } catch { key = `${storePath()}:none`; }
  if (!memo || memo.key !== key || memo.commits !== commits) memo = { key, commits, all: fold(events(), commits) };
  return memo.all;
};
export const known = (id) => { if (!fs.existsSync(storePath())) return null; const all = stored(); return all.has(resolve(all, id)); };
// the report an id names, a migrated one's old id included
const need = (all, id) => { const r = all.get(resolve(all, id)); if (!r) throw new Error(`no report ${id} in ${storePath()} (bin/report list)`); return r; };
// the id a report has now, for an old one given
export const current = (id) => resolve(stored(), id);

/* A report: refused without what shows it, or with a place in the reporter's own repo (a report is the toolkit's).
   Where open or settled reports sit on the same tool and file, the reporter says which: `same` joins one (reopening
   it once settled, closed as wrong, or ruled and confirmed), `isNew` opens another. Nothing is guessed from wording. */
const SCRUBBED = ['repro', 'expected', 'actual', 'fix'];
// (the waiting work on one line, never the listing's separator: a line per report)
const oneLine = (t) => String(t).replace(/\s+/g, ' ').replace(/ · /g, '; ').trim();
export function open(raw, { project, head, dir, at = Date.now(), same, isNew, toolkit = TOOLKIT, main, triage, by = process.env.CLAUDE_CODE_SESSION_ID || '' } = {}) {
  if (triage && !CLASSES.includes(triage.class)) throw new Error(`triage takes one of ${CLASSES.join('|')}`);
  for (const k of ['where', 'repro', 'expected', 'actual']) if (!String(raw[k] || '').trim()) throw new Error(`--${k} is required: a report says what to run, what it should give and what it gives`);
  if (same && isNew) throw new Error('--same and --new: one or the other');
  if (dir && underDir(raw.where, dir)) throw new Error(`--where names a place in this project (${raw.where}): name the toolkit file or row that is wrong`);
  const f = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v === undefined || !SCRUBBED.includes(k) ? v : unlabel(v, dir)]));
  f.where = whereOf(raw.where, toolkit); f.tool = toolFromWhere(f.where);
  // a tool named must be the one the place is in: the place decides
  if (String(raw.tool || '').trim() && toolOf(raw.tool, toolkit) !== f.tool) throw new Error(f.tool === '(root)' ? `--tool ${raw.tool}: ${f.where} is in no tool's folder (a root file, a README): leave --tool out` : `--tool ${raw.tool} is not the tool ${f.where} is in (${f.tool}): leave --tool out, or name that one`);
  // (the toolkit's own notices, ruled back at once (triage), are a project's to act on, never ranked: they take none)
  if (!triage && !IMPACTS.includes(raw.impact)) throw new Error(`--impact is required, one of ${IMPACTS.join('|')}: blocks (work waits on it), wrong (a wrong result), slow (a cost in time), minor; --blocking "<the work waiting on it>" may say what waits`);
  main ??= readMain(toolkit);
  const all = stored(main.commits);
  const entry = (id, extra = {}) => append({ at, kind: 'open', v: 2, id, tool: all.get(id)?.tool ?? f.tool, where: all.get(id)?.where ?? f.where, repro: f.repro, expected: f.expected, actual: f.actual, ...(f.fix ? { fix: f.fix } : {}), ...(raw.impact ? { impact: raw.impact } : {}), ...(String(raw.blocking || '').trim() ? { blocking: unlabel(oneLine(raw.blocking), dir) } : {}), ...(String(raw.meanwhile || '').trim() ? { meanwhile: unlabel(oneLine(raw.meanwhile), dir) } : {}), project, head, ...(by ? { by } : {}), ...extra });
  if (same) {
    const r = need(all, same);
    same = r.id;
    if (r.dupOf) throw new Error(`${same} was closed as a duplicate of ${r.dupOf}: --same ${r.dupOf}`);
    if (r.settledBy && !holds(toolkit, r.settledBy)) throw new Error(`${same} was settled by ${r.settledBy}, which this toolkit checkout does not have: pull the toolkit first, then rerun the repro`);
    const reopened = r.status === 'settled' || r.status === 'closed' || (r.status === 'routed' && r.done);
    const added = !r.reporters.includes(project);
    // (a reporter already on it who gives a worse impact or new waiting work says so again: it is folded in, never dropped)
    const worse = IMPACTS.includes(raw.impact) && (!r.impact || IMPACTS.indexOf(raw.impact) < IMPACTS.indexOf(r.impact));
    const waits = String(raw.blocking || '').trim() && !(r.blocking || []).includes(unlabel(oneLine(raw.blocking), dir));
    const meanwhile = String(raw.meanwhile || '').trim() && unlabel(oneLine(raw.meanwhile), dir) !== r.meanwhile;
    if (added || worse || waits || meanwhile) entry(same);
    // (every join is logged with its session, a join that changes nothing included: a piece's lesson names a report its
    // own session joined (stages.mjs lessonGaps))
    append({ at, kind: 'join', id: same, project, ...(by ? { by } : {}) });
    if (reopened) append({ at, kind: 'reopen', id: same, project, ...(by ? { by } : {}), ...(main.unread ? {} : { before: main.commits.filter((c) => c.ids.includes(same)).map((c) => c.sha) }) });
    return { id: same, joined: added, reopened, near: [], session: r.session };
  }
  const near = [...all.values()].filter((r) => (r.status === 'open' || r.status === 'settled') && keyOf(r) === keyOf(f));
  if (near.length && !isNew) return { id: null, near, session: route(f) };
  const id = nextId(all, f.tool, f.where);
  // (a new report's triage in its own open event: two appends leave it, between them or if the run dies, an open report
  // routed to a toolkit session)
  entry(id, triage ? { triage: { class: triage.class, ...(triage.note ? { note: triage.note } : {}) } } : {});
  return { id, opened: true, near, session: route(f) };
}
const act = (kind, extra) => (id, ...a) => { const r = need(stored(), id); const ev = { at: Date.now(), kind, id: r.id, ...extra(...a) }; append(ev); return ev; };
export const claim = act('claim', (session, at) => ({ session, ...(at !== undefined ? { at } : {}) }));
export const release = (id, session, at) => {
  const r = need(stored(), id);
  if (r.claim?.session !== session) throw new Error(`${id} is ${r.claim ? `claimed by ${r.claim.session.slice(0, 8)}` : 'not claimed'}: only its claimer releases it`);
  return act('release', () => ({ session, ...(at !== undefined ? { at } : {}) }))(id);
};
// the claimer shows the gap is real on today's toolkit and names the stage its fix waits for; nothing here runs the
// proof again, since some are seen only in Figma or a project
export const hold = (id, session, why, proven, at) => {
  if (!String(why || '').trim()) throw new Error('hold takes --why: the stage the fix waits for, and what in it');
  if (!stageNamed(why)) throw new Error('hold: --why names the stage the fix waits for ("stage S3: …"); with no stage to wait for, fix it, close it or hand it over');
  if (!PROOF.test(proven === true ? '' : proven || '')) throw new Error('hold takes --proven "<what was run> → <what it printed>": its repro, run on today\'s toolkit; one that no longer shows the gap is closed');
  const r = need(stored(), id);
  if (r.claim?.session !== session) throw new Error(`${id} is ${r.claim ? `claimed by ${r.claim.session.slice(0, 8)}` : 'not claimed'}: only its claimer holds it`);
  // (the run is this report's: it names the file that is wrong, or one its repro names)
  const files = [clean(r.where).split(/[:#\s]/)[0], ...(String(r.repro || '').match(/[\w./-]*\w\.\w+/g) || [])].map((f) => path.basename(f)), ran = proven.split(proven.includes('→') ? '→' : '->')[0];
  const whole = clean(r.repro || '').trim(); // a repro that names no file (bin/status --due) is known by its whole command
  if (!files.some((f) => ran.includes(f)) && !(whole && ran.includes(whole))) throw new Error(`hold: --proven is this report's own run, so it holds its repro whole, or names the file that is wrong or one of its repro's (${[...new Set(files)].join(', ')})`);
  const open = stagesToRun();
  if (!open.has(stageNamed(why))) throw new Error(`hold: no open plan has stage ${stageNamed(why)} still to run (still to run: ${[...open.keys()].sort().join(', ') || 'none'}): name the stage the fix waits for, or fix it, close it or hand it over`);
  return act('hold', () => ({ session, why, proven, plans: open.get(stageNamed(why)), ...(at !== undefined ? { at } : {}) }))(id);
};
// a report handed to another session (bin/report route <id> <session>): routed there from now on, its claim dropped
export const reroute = (id, to) => {
  const names = [GENERAL, ...ROUTES.map(([s]) => s)];
  if (!names.includes(to)) throw new Error(`route takes one of ${names.join('|')}`);
  return act('route', () => ({ session: to }))(id);
};
export const triage = (id, cls, note) => { if (!CLASSES.includes(cls)) throw new Error(`triage takes one of ${CLASSES.join('|')}`); return act('triage', () => ({ class: cls, ...(note ? { note } : {}) }))(id); };
// a project confirms only what it reported, once the toolkit settled it or ruled it back to the project
export const confirm = (id, project, toolkit = TOOLKIT, main = readMain(toolkit)) => {
  const r = need(stored(main.commits), id);
  if (!r.reporters.includes(project)) throw new Error(`${id} was not reported by ${project}: only a reporter confirms it`);
  if (r.status === 'open' && main.unread) throw new Error(`${id} cannot be confirmed here: the toolkit's main is unreadable (${main.unread})`);
  if (r.status !== 'settled' && r.status !== 'routed') throw new Error(`${id} is ${r.status}: confirm once a commit with its Report: trailer and a test is on origin/main (or it was ruled back to the project)`);
  if (r.settledBy && !holds(toolkit, r.settledBy)) throw new Error(`${id} was settled by ${r.settledBy}, which this toolkit checkout does not have: pull the toolkit first, then rerun the repro`);
  return act('confirm', () => ({ project }))(id);
};
// a duplicate is closed with the report it repeats (same), so a later repeat joins that one
export const close = (id, why, same) => {
  if (!String(why || '').trim()) throw new Error('close takes --why');
  if (same) {
    const all = stored();
    same = need(all, same).id; id = need(all, id).id;
    // a duplicate of a duplicate of itself would leave no report open for the gap (each step through the aliases)
    for (let at = same, seen = new Set(); at; at = all.get(at)?.dupOf && resolve(all, all.get(at).dupOf)) { if (at === id || seen.has(at)) throw new Error(`closing ${id} as a duplicate of ${same} makes a cycle`); seen.add(at); }
  }
  return act('close', () => ({ why, ...(same ? { same } : {}) }))(id);
};

/* Once: every report opened before ids were tool, file and a random part gets one (a migrate event; the log stays
   append-only, and the old id stays an alias). */
export function migrate() {
  const all = stored();
  const out = [];
  const taken = new Map(all);
  taken.aliases = all.aliases;
  for (const r of all.values()) {
    if (r.v2 || r.migrated) continue;
    const id = nextId(taken, r.tool, r.where);
    taken.set(id, r);
    append({ at: Date.now(), kind: 'migrate', from: r.id, id });
    out.push([r.id, id]);
  }
  return out;
}

// the toolkit's to fix: open, the worst impact first (none given after minor), then most reporters, then the oldest
const impactRank = (r) => (r.impact ? IMPACTS.indexOf(r.impact) : IMPACTS.length);
/* What every session does until each open report's fix lands, for the prompt's brief (hooks.mjs brief): one line a
   report, the worst impact first, within `cap` characters like the plan's Rulings, a note naming what did not fit.
   null when no open report carries one; a settled or closed one drops out. */
export function meanwhileBrief(all, cap = 3000) {
  const rows = ranked(all).filter((r) => r.meanwhile).map((r) => `- report ${r.id} (${r.where}): ${r.meanwhile}`);
  if (!rows.length) return null;
  const out = ['Until these reports\' fixes land, every session does this (bin/report --meanwhile):'];
  let used = out[0].length + 120, left = 0;
  for (const l of rows) { if (used + l.length + 1 <= cap) { out.push(l); used += l.length + 1; } else left++; }
  if (left) out.push(`… not shown: ${left} more; bin/report list --open shows them.`);
  return out.join('\n') + '\n';
}
export const ranked = (all) => [...all.values()].filter((r) => r.status === 'open').sort((a, b) => impactRank(a) - impactRank(b) || b.reporters.length - a.reporters.length || a.opened - b.opened);
// a project's to confirm: settled or ruled back to it, not yet confirmed there
export const forProject = (all, label) => [...all.values()].filter((r) => (r.status === 'settled' || r.status === 'routed') && r.reporters.includes(label) && !r.confirmed.includes(label));

const age = (ms) => (ms >= DAY ? `${Math.floor(ms / DAY)}d` : `${Math.max(0, Math.floor(ms / HOUR))}h`);
export const lines = (list, now = Date.now()) => list.map((r) => `${r.id} · ${r.tool} · ${r.where} · impact: ${r.impact || 'not given'}${r.blocking?.length ? ` (blocking: ${r.blocking.join('; ')})` : ''} · ${r.reporters.length} reporter${r.reporters.length === 1 ? '' : 's'} · ${age(now - r.opened)}${r.stale ? ' (stale: open past 14 days)' : ''}${r.claimedBy ? ` · claimed by ${r.claimedBy.slice(0, 8)}` : ''}${r.held ? ` · held: ${r.held}` : ''}`);
// a project reads its own report with its label put back
const withLabel = (text, label) => (label ? text.replace(/<project>/g, label) : text);
/* The toolkit's upgrade notices to a project (upgrade-notices.mjs): filed under the project, ruled back to it at once, so
   its session start lists them and its confirm closes them; acted on, never recorded in its context document. */
// (joined from parts: a path bin/get can read is followed, and this one, data only, took the project gate and every skill
// it reaches into a sparse clone that holds this file)
export const NOTICES = ['tools', 'project-check', 'upgrade-notices.mjs'].join('/');
const projectLine = (r, label) => withLabel(`${r.id} · ${r.tool} · ${r.where} · ${r.status === 'settled' ? `settled by ${r.settledBy}: rerun \`${r.repro}\`, then bin/report confirm ${r.id}` : fileOf(r.where) === NOTICES ? `${r.triage.note}: ${r.fix || 'act on it'}; then bin/report confirm ${r.id}` : `a ruling for this project${r.triage.note ? ` (${r.triage.note})` : ''}, shown by \`${r.repro}\`: record it in the context document, then bin/report confirm ${r.id}`}`, label);

export function counts(all, commits = [], now = Date.now(), main = {}) {
  const open = ranked(all);
  const settling = commits.filter((c) => c.tests && c.ids.some((id) => all.has(id)));
  return {
    open: open.length,
    stale: open.filter((r) => r.stale).length,
    oldest: open.length ? age(now - Math.min(...open.map((r) => r.opened))) : null,
    settled: [...all.values()].filter((r) => r.status === 'settled' && !r.done).length,
    settling: settling.length,
    multi: settling.filter((c) => c.ids.filter((id) => all.has(id)).length > 1).length,
    unread: main.unread || null,
    strays: main.strays || [],
  };
}
export const countsLine = (c) => `reports (bin/report): ${c.open} open${c.oldest ? ` (oldest ${c.oldest}, ${c.stale} stale)` : ''}, ${c.settled} settled awaiting their reporters' confirm, ${c.multi} of ${c.settling} settling commit(s) settled more than one${c.unread ? `; settling unread (${c.unread})` : ''}${c.strays?.length ? `; ${c.strays.length} commit(s) with a Report: line git does not read as a trailer: ${c.strays.join(', ')}` : ''}`;

/* The Stop hook's one refusal here: a report this session claimed, neither settled nor released. */
export function claimNote(session, toolkit = TOOLKIT, now = Date.now()) {
  if (!session) return null;
  const evs = events();
  if (!evs.some((e) => e.kind === 'claim' && e.session === session)) return null;
  // a main that cannot be read cannot say the claim was not settled: no refusal on that basis
  const main = readMain(toolkit);
  if (main.unread) return null;
  // a claim held (bin/report hold) waits for a stage: not this turn's to finish
  const owed = [...fold(evs, main.commits, { now, toolkit }).values()].filter((r) => r.claim?.session === session && r.status === 'open' && !r.held);
  if (!owed.length) return null;
  return `This session claimed report(s) ${owed.map((r) => r.id).join(', ')} (toolkit-standard §D 8): land the fix with a test and a "Report: <id>" trailer, close it where its repro no longer shows the gap (bin/report close <id> --why "…"), hand it back with bin/report release <id>, or, where that run still shows it and a stage has to come first, ${HOLD}.`;
}

/* The reports a session still has to handle before its checkout or a stage's exit (the maintainer, 2026-12-10: "check,
   not just left unhandled"): open, not held, and either claimed by this session or routed to its name
   (route) with no other session working on it now (a claim active in the hour) or holding it. Settled, closed and
   held ones are handled. The claim check alone reads the session id, which a /clear changes: 24 reports routed to
   round-trip sat 8 days, claimed and held by sessions long gone. { due, unread } — unread: main could not be read,
   so a settled one may show as due. Asked by bin/status --due and --exit, which know the session's name. At the exit of
   `stage`, a hold is judged again (waits): the end of a phase decides every open report (the maintainer, 2026-12-24). */
export function due(session, { name = '', stage = '', since = 0, now = Date.now(), toolkit = TOOLKIT, fetch = false } = {}) {
  if (fetch) fetchMain(toolkit);
  const main = readMain(toolkit);
  const all = fold(events(), main.commits, { now, toolkit });
  // a name no report routes to (unnamed, or another): its claims only, and said, so routed ones are not read as checked
  const routes = [GENERAL, ...ROUTES.map(([s]) => s)];
  const known = routes.includes(name);
  const list = [...all.values()].filter((r) => r.status === 'open' && !waits(r, stage, since)
    && (r.claim?.session === session || (known && r.session === name && !(r.claimedBy && r.claimedBy !== session))));
  return { due: list, unread: [storeUnread(), main.unread].filter(Boolean).join('; '), unrouted: known ? '' : `the session's name (${name || 'none'}) is none of ${routes.join(', ')}: reports routed by name were not checked; /rename the session` };
}
/* Of the reports a stage's closed list names (stages.mjs stageList), those its exit still waits for: open, whoever has them,
   one triaged as a ruling, and one closed as a duplicate read as the report it repeats. Neither a hold nor a triage takes one off:
   the list says who ruled it. With no ids, every report open. */
export function openAmong(ids, { now = Date.now(), toolkit = TOOLKIT } = {}) {
  const all = fold(events(), readMain(toolkit).commits, { now, toolkit });
  if (!ids) return ranked(all);
  const at = (id, n = 0) => { const r = all.get(resolve(all, id)); return r?.status === 'closed' && r.dupOf && n < 20 ? at(r.dupOf, n + 1) : r; };
  return [...new Set(ids.map((id) => at(id)))].filter((r) => r?.status === 'open' || r?.status === 'routed');
}
/* The reports open on these tools (a tool's folder or one file) that no one settled or triaged as a ruling, so a stage
   whose legs run them is not said met over one (status.mjs --meets). One held is left out
   as long as the stage it waits for is still to run after `stage`, the one read. { open, unread }: unread says what was not
   read, and the caller never takes that as none. */
// the stage a standing hold waits for, or ''
export const heldName = (r) => stageNamed(r?.held);
/* Does a hold still answer for its report? At a stage's exit only one for another stage does, proven since the phase
   began (`since`: the plan's last exit): an older run may show a gap that work since then has closed. */
const waits = (r, stage, since = 0) => Boolean(r.held) && (!stage || (heldName(r) !== stage && r.claim.held.at >= since));
export function openOn(tools, { stage = '', since = 0, now = Date.now(), toolkit = TOOLKIT, fetch = false } = {}) {
  let text;
  try { text = fs.readFileSync(storePath(), 'utf8'); } catch (e) { return { open: [], unread: `the report store: ${e.code || e.message}` }; }
  const torn = tornIn(text);
  if (fetch) fetchMain(toolkit);
  const main = readMain(toolkit);
  // (an old report's tool may be a name no folder has: its place says the folder)
  const on = (r) => [r.tool, toolFromWhere(r.where), clean(r.where).split(/[:#\s]/)[0]].some((t) => tools.includes(t));
  return { open: ranked(fold(events(), main.commits, { now, toolkit })).filter((r) => on(r) && !waits(r, stage, since)), unread: [torn && `${torn} line(s) of the report store`, main.unread].filter(Boolean).join('; ') };
}
/* Every report as an item (tools/shared/count.mjs), bad while it is open and not held for a stage; one settled by a
   commit of the tree at `root`, closed, or ruled back to its project is none. The store is this machine's and private, so
   an item says an id alone, never a reporter, a place or a wording. With no store to read (a clone, CI), the store itself
   is the one item, bad: a report nobody could look for is never counted as none. Every tree is asked of the one store, so
   a report newly opened makes no land worse; a stage's exit is what refuses one left open (openOn). */
export function countItems(root = TOOLKIT, say = console.error) {
  const file = 'tools/claude-hooks/reports.mjs', main = readMain(root, 'HEAD');
  let text = ''; try { text = fs.readFileSync(storePath(), 'utf8'); } catch { /* none here: said below */ }
  const torn = tornIn(text);
  const all = [...fold(events(), main.commits, { toolkit: root }).values()];
  if (main.unread) throw new Error(`what settles a report was not read: ${main.unread}`);
  if (!all.length) { say('no report store on this machine: no report was read'); return [{ file, id: 'the report store', text: 'the report store, unread', bad: 1 }]; }
  if (torn) say(`${torn} line(s) of the report store were not read`);
  // (`text`: what this file never holds, so a report another session opened between two counts is no item lost)
  return all.map((r) => ({ file, id: r.id, text: `report ${r.id}`, bad: r.status === 'open' && !r.held ? 1 : 0 }));
}
export const dueNote = (d) => d.due.length ? `${d.due.length} report(s) still to handle (bin/status --due): fix each with a test and a "Report: <id>" trailer, close one its repro no longer shows (bin/report close <id> --why "…"), hold one still shown that a later stage has to come before (bin/report claim <id>, then ${HOLD}), or hand it over (bin/report route <id> <session>)\n${lines(d.due).map((l) => `  ${l}`).join('\n')}${d.unread ? `\n  (settling not read: ${d.unread}; a settled one may show here)` : ''}` : '';

/* What the toolkit's lands moved on purpose in a project's accepted self, second and browser readings: each `Reading:
   <library>/<component>[, …]: <why>` trailer on main (component-contract/reading-gate.mjs excuses a fall by it) that
   names the project by its alias (privacy.cjs aliasOf), newest first, in the commits after `since` (the last
   one the project heard), or within STALE where it never heard. { moved: [{ sha, components, why }], newest } */
export function readingsMoved(toolkit, alias, { since = null, now = Date.now(), ref = 'origin/main' } = {}) {
  const out = git(toolkit, ['log', ref, '-E', '--grep=^Reading:', '--format=%x00%H%x01%ct%x01%(trailers:key=Reading,valueonly,unfold,separator=%x02)']);
  const moved = [];
  let newest = null;
  for (const c of out.split('\u0000').filter((x) => x.trim())) {
    const [sha, ct, trailers] = c.split('\u0001');
    if (sha === since || (!since && Number(ct) * 1000 < now - STALE)) break;
    for (const v of (trailers || '').split('\u0002').map((x) => x.trim()).filter(Boolean)) {
      // (unfolded, as the gate reads them: a trailer wrapped onto a second line is one value)
      const m = /^([^:]+):(.*)$/s.exec(v);
      if (!m) continue;
      const components = m[1].split(',').map((x) => x.trim()).filter((x) => x.startsWith(`${alias}/`)).map((x) => x.slice(alias.length + 1));
      if (components.length) { newest ||= sha; moved.push({ sha: sha.slice(0, 10), components, why: m[2].trim() }); }
    }
  }
  return { moved, newest };
}
// the newest Reading: commit each project heard, by alias, in the state folder: each is said at one start, then not again
export const heardFile = () => path.join(stateDir(), 'readings-heard.json');
/* The labels of the projects a session's repo holds, as projects.cjs names them (the gate's aliases are of these):
   each home in the repo (`<repo>/figma-design-system/`, or one per system under it), else a project whose code repo
   it is. The repo is the main worktree's (rootOf reads the common git dir), so a session in a worktree hears it too. */
const projectLabels = (cwd) => {
  const root = rootOf(cwd);
  if (!root) return [];
  try {
    const projects = createRequire(import.meta.url)('../snapshot/projects.cjs'), real = (d) => { try { return fs.realpathSync(d); } catch { return d; } };
    const here = projects.homes(path.dirname(root)).filter((h) => projects.repoDirOf(h.home) && real(projects.repoDirOf(h.home)) === real(root)).map((h) => h.name);
    return here.length ? here : projects.repos().filter((r) => real(r.dir) === real(root)).map((r) => r.name);
  } catch { return []; }
};
const readingLines = (toolkit, cwd, now) => {
  const out = [];
  for (const label of projectLabels(cwd)) {
    // (its alias, privacy.cjs aliasOf; none where this machine's alias key cannot be read or made)
    let alias; try { alias = createRequire(import.meta.url)('../shared/privacy.cjs').aliasOf(label); } catch { continue; }
    let heard = {}; try { heard = JSON.parse(fs.readFileSync(heardFile(), 'utf8')); } catch { /* none heard */ }
    const { moved, newest } = readingsMoved(toolkit, alias, { since: heard[alias] || null, now });
    if (!moved.length) continue;
    // (whole or not at all: a start cut short leaves the file it found, never half of it)
    try { const tmp = `${heardFile()}.${process.pid}.tmp`; fs.mkdirSync(path.dirname(tmp), { recursive: true }); fs.writeFileSync(tmp, JSON.stringify({ ...heard, [alias]: newest })); fs.renameSync(tmp, heardFile()); } catch { /* said again next time */ }
    out.push(`The toolkit moved the accepted self, second or browser readings of ${alias} on purpose (reading-gate.mjs; read them again, then accept):`, ...moved.map((r) => `  ${r.sha} · ${r.components.join(', ')}: ${r.why}`));
  }
  return out;
};

/* The session start: in the toolkit, the open reports, this session's first, and of those the ones over a day old that
   nobody has claimed or holds, said as overdue (the person's ruling of 23 December 2026); in a project, what waits on it, and the
   readings a land moved in it on purpose (readingsMoved). */
export function startLines(cwd, toolkit = TOOLKIT, { session, nameOf, now = Date.now() } = {}) {
  const main = readMain(toolkit);
  const all = fold(events(), main.commits, { now });
  const unread = main.unread ? [`  (settling not read: ${main.unread}; a settled report shows as open)`] : [];
  if (isToolkit(cwd, toolkit)) {
    const open = ranked(all);
    if (!open.length) return [];
    let name = '';
    try { name = (nameOf ? nameOf(session) : '').replace(/ \(session .*$/, ''); } catch { /* unnamed: every report */ }
    const known = [GENERAL, ...ROUTES.map(([s]) => s)].includes(name);
    const mine = known ? open.filter((r) => r.session === name) : open;
    const others = open.length - mine.length;
    const overdue = mine.filter((r) => known && now - r.opened > DAY && !r.claimedBy && !r.held), rest = mine.filter((r) => !overdue.includes(r));
    return [`Reports (bin/report; §D 8), ${known ? `routed to ${name}` : 'open'}: claim one before fixing it (bin/report claim <id>); the fix lands with a test and a "Report: <id>" trailer, and neither carries a reporter's label.`,
      ...(overdue.length ? [`  overdue, open over a day with nobody on them: do these before new work, or hold each for its stage (${HOLD}):`, ...lines(overdue, now).map((l) => `  ${l}`)] : []),
      ...(overdue.length && rest.length ? ['  the others:'] : []), ...lines(rest, now).map((l) => `  ${l}`), ...(others ? [`  and ${others} others routed to other sessions (bin/report list --open)`] : []), ...unread];
  }
  const label = labelOf(cwd);
  const mine = forProject(all, label);
  const moved = readingLines(toolkit, cwd, now);
  return [...(mine.length ? [`Toolkit reports this project filed that wait on it (bin/report; §D 8):`, ...mine.map((r) => `  ${projectLine(r, label)}`)] : []), ...moved, ...unread];
}

// every flag takes a value but --open and --new; one given none is refused, never read as true
const SWITCHES = new Set(['open', 'new']);
export function flags(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith('--')) { o._.push(args[i]); continue; }
    const eq = args[i].indexOf('=');
    if (eq > 2) { const k = args[i].slice(2, eq), v = args[i].slice(eq + 1); o[k] = SWITCHES.has(k) ? !/^(false|0|no)$/i.test(v) : v; continue; }
    const k = args[i].slice(2);
    if (SWITCHES.has(k)) { o[k] = true; continue; }
    if (args[i + 1] === undefined || args[i + 1].startsWith('--')) throw new Error(`--${k} takes a value`);
    o[k] = args[++i];
  }
  return o;
}

// before a reopen or a confirm: the toolkit's main as it is now, or a word that it may be stale
// TOOLKIT_REPORTS_FETCH=off: the tests', which must not reach the network
const fetchMain = (toolkit = TOOLKIT) => { if (process.env.TOOLKIT_REPORTS_FETCH === 'off') return; const r = spawnSync('git', ['-C', toolkit, 'fetch', '-q', 'origin', 'main'], { stdio: 'ignore', timeout: 10000, env: createRequire(import.meta.url)('../shared/quiet-git.cjs').quietEnv(toolkit) }); if (r.status !== 0) console.error(`bin/report: origin could not be fetched (${r.error ? r.error.code || r.error.message : `exit ${r.status}`}): the toolkit's main may be stale`); };

// the store is the one the machines share (linked into that repo by the shared-state tool): only then is there
// anything to sync. That tool runs as a child, its path built, never imported or named whole: what this file names,
// a skill's sparse clone takes too
const sharedStore = () => { try { return fs.lstatSync(storePath()).isSymbolicLink(); } catch { return false; } };
const syncState = () => { const r = spawnSync(process.execPath, [path.join(TOOLKIT, 'tools', 'claude-hooks', 'state' + '.mjs'), 'sync'], { encoding: 'utf8', timeout: 60000 }); return { said: (r.stdout || '').trim().split('\n').pop() || `exit ${r.status}` }; };

const run = !!process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url);
// (it ends by itself, so the count is whole; never an await at this level: gates.mjs loads this file by require)
if (run && counting()) {
  try { sayCount(countItems(countRoot(TOOLKIT))); } catch (e) { console.error(`bin/report: ${e.message}`); process.exitCode = 1; }
} else if (run) {
  const [cmd, ...rest] = process.argv.slice(2);
  const session = process.env.CLAUDE_CODE_SESSION_ID || '';
  try {
    const o = flags(rest), given = o._[0];
    // one read of main and one fold of the store for the whole command (a write refolds only what it changed)
    if ((cmd === 'open' && o.same) || cmd === 'confirm') fetchMain();
    const main = ['open', 'confirm', 'list'].includes(cmd) ? readMain() : null;
    let all = stored(main ? main.commits : undefined);
    // an id this machine has not seen: the shared state syncs only at a session's start and stop, so a
    // report the other machine opened mid-session is not here yet; synced once, then looked up again
    // (2026-12-09: a session on the mini could not find a report the laptop had opened an hour before)
    if (given && !['open', 'list', 'migrate'].includes(cmd) && !all.has(resolve(all, given)) && sharedStore()) {
      console.error(`bin/report: ${given} is not on this machine yet; the shared state: ${syncState().said}`);
      all = stored(main ? main.commits : undefined);
    }
    // an old id (before a migrate) is said with the one it has now
    const id = given ? resolve(all, given) : given;
    if (id !== given) console.log(`${given} is now ${id}`);
    if (cmd === 'open') {
      // a toolkit session files a gap in a path another session owns (one writer per path) as a project does, its
      // reporter `toolkit`: every toolkit file is in its own repo, so no place is refused and no folder scrubbed
      const own = isToolkit(process.cwd(), TOOLKIT);
      const label = own ? TOOLKIT_REPORTER : labelOf(process.cwd()), dir = own ? null : rootOf(process.cwd());
      if (!own && label === TOOLKIT_REPORTER) throw new Error(`a project repo named ${label} cannot report: that name is the toolkit's own reporter; rename the folder`);
      const r = open({ tool: o.tool, where: o.where, repro: o.repro, expected: o.expected, actual: o.actual, fix: o.fix, impact: o.impact, blocking: o.blocking, meanwhile: o.meanwhile }, { project: label, dir, head: git(TOOLKIT, ['rev-parse', '--short', 'HEAD']), same: o.same && resolve(all, o.same), isNew: o.new === true, main });
      if (!r.id) {
        console.error(`bin/report: reports already sit on this tool and file; say which:\n${lines(r.near).map((l, i) => `  ${l} · ${r.near[i].status}`).join('\n')}\n  the same gap: bin/report open … --same <id> (joins it; reopens it once settled)\n  another gap: bin/report open … --new`);
        process.exit(3);
      }
      console.log(`${r.id} ${r.reopened ? 'reopened: seen again after it was settled or closed' : r.opened ? 'opened' : r.joined ? 'joined: this project added as a reporter' : 'already reported by this project'}, routed to ${r.session}`);
    } else if (cmd === 'hold') {
      if (!session) throw new Error('hold needs CLAUDE_CODE_SESSION_ID: run it from a Claude Code session');
      hold(id, session, o.why, o.proven); console.log(`${id} held: ${o.why} (until that stage's exit, which asks for it again)`);
    } else if (cmd === 'claim' || cmd === 'release') {
      if (!session) throw new Error(`${cmd} needs CLAUDE_CODE_SESSION_ID: run it from a Claude Code session`);
      (cmd === 'claim' ? claim : release)(id, session);
      console.log(`${id} ${cmd === 'claim' ? 'claimed' : 'released'}`);
    } else if (cmd === 'route') { reroute(id, o._[1]); console.log(`${id} routed to ${o._[1]}`); }
    else if (cmd === 'triage') { triage(id, o._[1], typeof o.note === 'string' ? o.note : ''); console.log(`${id} triaged ${o._[1]}${o._[1] === 'ruling' ? ': routed back to its reporters' : ''}`); }
    else if (cmd === 'confirm') { if (isToolkit(process.cwd(), TOOLKIT)) throw new Error('the toolkit confirms nothing: a report it filed is done once settled'); const label = labelOf(process.cwd()); confirm(id, label, TOOLKIT, main); console.log(`${id} confirmed by ${label}`); }
    else if (cmd === 'close') { close(id, o.why, o.same); console.log(`${id} closed${o.same ? `: a repeat joins ${o.same}` : ''}`); }
    else if (cmd === 'migrate') { const m = migrate(); console.log(m.length ? m.map(([a, b]) => `${a} → ${b}`).join('\n') : 'nothing to migrate'); }
    else if (cmd === 'list') {
      if (main.unread) console.error(`settling not read: ${main.unread}`);
      if (main.strays.length) console.error(`a Report: line git does not read as a trailer, in ${main.strays.join(', ')}: those settle nothing`);
      if (o['settled-for']) for (const r of forProject(all, o['settled-for'])) console.log(projectLine(r, o['settled-for']));
      else {
        const list = o.open ? ranked(all) : [...all.values()].filter((r) => !r.done);
        for (const [l, r] of lines(list).map((l, i) => [l, list[i]])) console.log(`${l} · ${r.status} · ${r.session}`);
      }
    } else { console.error('usage: bin/report open|claim|release|hold|route|triage|confirm|close|list|migrate (tools/claude-hooks/reports.mjs, the header)'); process.exit(2); }
  } catch (e) { console.error(`bin/report: ${e.message}`); process.exit(1); }
}
