#!/usr/bin/env node
/*
 * A toolkit branch never writes into a real project's tree. 2026-12-02: a draw run from a worktree whose branch was not
 * yet on origin/main wrote re-derived contracts and round-trip readings into a project's repo, and every other
 * session's land went red on its stored specs until they were reverted by hand.
 *
 * One guard, asked before the first write: refuseProjectWrite(where) exits 2 (a command's entry), projectWriteRefusal
 * (where) answers why (a function another tool calls in process, which returns its own refusal: deliver() and repin(),
 * unpack(), tokenBuild(), writeDtcg(), switchTo(), projects.create()), when the code that would write is not main's
 * and `where` (a project's layout, or a path) lies in a real project. Main's code: HEAD contained in origin/main (else
 * origin/HEAD; neither refuses; a branch's own remote never counts), what the writers read (tools/, and the derive's
 * inputs outside it, standards' settings, as check-specs.cjs --inputs lists them) as at that tip (a checkout behind
 * is told to pull, or on a branch to rebase; bin/land fast-forwards the main checkout after its push), and nothing of
 * it uncommitted, a new file included; asked first, so a write on main pays nothing. A real project: inside a path a registered project's layout
 * names (its home, its repo, wherever it routes its code repo, its stores), for the projects under the default
 * projects root (the folder beside the toolkit), a TOOLKIT_PROJECTS_ROOT outside the machine's temp folder and the
 * trial copies, and every root registered in ~/.toolkit/round-trip-roots wherever it sits (round-trip libraries in
 * <default root>/temp/ included); never inside <default root>/temp/trial/ (the trial copies). Read-only modes never
 * call it, so bin/check still reads real projects from a branch. bin/land's re-derive runs after its push, from the clean tree it pushed, so it writes.
 *
 * Guarded: component-contract write.cjs; eval.mjs --draw, --self, --second, --browser, --accept, --diff --round,
 * --make-panel, --make-held-out, --projects (its legs, --draw, --offline-figma without --check); from-code.mjs; to-figma
 * --verify and --lookup; to-code (not --check); to-markup; official --switch; looks; oracle-dom --out/--images;
 * oracle-figma's cache and --out; tokens build.mjs (not --check), from-snapshot.mjs, generate-ts.mjs; parity run.mjs
 * (not --gates), external.mjs, propose.mjs --write, same-as.mjs; figma-audit rows.mjs (not --dry-run) and bin/audit
 * --write; contract-editor's writes, each at the write, after the request's own checks (create, connect-repo confirmed,
 * settings, a patch-figma that saves the official contract, save-official, take-figma, drop-official); snapshot
 * deliver.cjs (not --pinned) and deliver()/repin() for the router and mcp.mjs, unpack.mjs, backfill-changes --write;
 * project-check init (not --dry-run; anywhere under a real root, a repo not registered yet included, and the project
 * it routes, wherever the repo sits).
 * Left out, on purpose: backfill-changes --out (a file the caller names, the replay printed to it) and the audit
 * service's rulings (written through the running service, which runs from main).
 *
 * Two allowances, neither a global switch by default:
 *   TOOLKIT_WRITE_PROJECT=1      writes a real project on purpose, and says once that the guard is off
 *   TOOLKIT_WRITE_REPO=<repo>    writes inside that one repo: a project's own check (project-check/check.mjs) sets it for
 *                                its REPO, so its pre-push gates do not hang on which branch the toolkit is on. Its
 *                                limit: the repo's whole tree, a home or store routed outside it still refused; and
 *                                inherited by every child the check starts, so a gate that wrote another project would
 *                                still be refused there
 *
 * A trial runs against a copy:
 *
 *   node tools/shared/trial.cjs copy <label>   copies the tracked files of every repo the project's paths lie in to
 *                                              <projects root>/temp/trial/<branch>/, points the copy's routing at them,
 *                                              and prints the TOOLKIT_PROJECTS_ROOT to run under
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const TOOLKIT = path.join(__dirname, '..', '..');
// the main checkout and the default projects root, as projects.cjs owns them (an isolated worktree has the main's)
const { MAIN, defaultRoot, rootsFile, registeredRoots } = require('../snapshot/projects.cjs');
const DEFAULT_ROOT = defaultRoot();
// the trial copies' folder: the one place under the default root that is never a real project (round-trip libraries
// kept in <default root>/temp/<x> and registered in round-trip-roots are real)
const TRIAL = path.join(DEFAULT_ROOT, 'temp', 'trial');

// (a library's file list runs to megabytes, past spawnSync's 1 MB default, which cut it without a word: a copy lacked
// a third of its files, 2026-12-08)
const git = (dir, ...args) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 30 });
/* A path in its on-disk spelling, a part not there yet kept as given after the nearest folder that is: a case-blind disk
   reaches ~/projects/… as ~/Projects/… whether or not the file exists yet. */
function real(p) {
  let at = path.resolve(p), rest = [];
  for (;;) {
    try { return path.join(fs.realpathSync.native(at), ...rest); } catch { /* not there yet */ }
    const up = path.dirname(at);
    if (up === at) return path.resolve(p);
    rest.unshift(path.basename(at)); at = up;
  }
}
const inside = (dir, p) => { const rel = path.relative(real(dir), real(p)); return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel)); };

/* This checkout's branch and its upstream, and whether the code that runs is main's: { branch, upstream, on, why }.
   Read again after two seconds at most, on the process (the router drops its modules before each delivery). */
const held = (globalThis.__toolkitTrialStanding = globalThis.__toolkitTrialStanding || { at: 0, value: null, of: '' });
/* A process found on main stays on while its own HEAD is the one it was found at and nothing it reads is edited: main
   moving on after it started (another land pushed mid-run) leaves the code it loaded main's as it was, and a draw refused
   one component's reading half-way through for it (2026-12-10). Only the behind reason is kept off: an edit, a HEAD
   moved, or no main to hold it to still refuse. */
const clean = () => { const d = git(TOOLKIT, 'status', '--porcelain', '--', ...readPaths()); return d.status === 0 && !d.stdout.trim(); };
const headOf = () => (git(TOOLKIT, 'rev-parse', 'HEAD').stdout || '').trim();
/* A long-running server (the snapshot router, the contract editor) is not one run: it calls newRun() as each delivery or
   write request starts, so each is judged afresh and the grace above never outlives the run that earned it. A router
   started on main would otherwise write projects for days with code main had left behind. A CLI is one run for its life. */
/* The grace passes to the processes a run starts (eval.mjs reads each component in a from-code.mjs of its own), in the
   environment they inherit, as `<checkout>@<HEAD>`: each new process judged afresh lost it, so a land pushed mid-run
   refused every component read after it, and the self leg read twice came back 35 of 40 the same (2026-12-10). A child
   holds it on the terms its run does: the same checkout, at the same HEAD, nothing edited. */
const ON_AT = 'TOOLKIT_TRIAL_ON_AT';
function newRun() { held.onAt = null; held.at = 0; held.value = null; delete process.env[ON_AT]; }
function standing() {
  if (held.value && held.of === TOOLKIT && Date.now() - held.at < 2000) return held.value;
  let value = readStanding();
  const head = headOf();
  const onAt = held.onAt && held.of === TOOLKIT ? held.onAt : process.env[ON_AT] && process.env[ON_AT] === `${TOOLKIT}@${head}` ? head : null;
  if (!value.on && onAt && onAt === head && /is behind /.test(value.why || '') && clean()) value = { ...value, on: true, mainMoved: value.why };
  if (value.on && !value.mainMoved) { held.onAt = head; process.env[ON_AT] = `${TOOLKIT}@${head}`; }
  return Object.assign(held, { value, at: Date.now(), of: TOOLKIT }).value;
}
/* The paths the writers read, relative to the toolkit: tools/ and every derive input outside it. Asked of check-specs.cjs
   --inputs as a process, never required: this file is itself in the derive's import closure, and a require would put
   check-specs.cjs there too. */
function readPaths() {
  let extra = ['standards'];
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'snapshot', 'check-specs.cjs'), '--inputs'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  if (r.status === 0 && r.stdout.trim()) extra = r.stdout.split('\n').filter((f) => f && !f.startsWith('tools/'));
  return ['tools', ...extra];
}
function readStanding() {
  const branch = (git(TOOLKIT, 'rev-parse', '--abbrev-ref', 'HEAD').stdout || '').trim() || 'HEAD';
  // (main's, never a branch's own remote: a pushed branch is no more landed than one that is not)
  const upstream = ['origin/main', 'origin/HEAD'].find((r) => git(TOOLKIT, 'rev-parse', '--verify', '-q', `${r}^{commit}`).status === 0) || null;
  if (!upstream) return { branch, upstream, on: false, why: `this toolkit checkout (${branch}) has no main to hold it to (no origin/main or origin/HEAD)` };
  if (git(TOOLKIT, 'merge-base', '--is-ancestor', 'HEAD', upstream).status !== 0) return { branch, upstream, on: false, why: `this toolkit checkout (${branch}) is not on ${upstream}` };
  // what the writers read: their code, tools/, and the files the derive reads besides it (the standards' settings), as
  // check-specs.cjs's deriveInputs lists them, its one owner
  const read = readPaths();
  const at = read.length > 3 ? `${read.slice(0, 3).join(', ')}, …` : read.join(', ');
  // (a HEAD behind main is old code: what the writers read must be main's tip, as bin/land's worktree after its push
  // and a main checkout it fast-forwarded are)
  const how = branch === 'main' ? 'git pull --ff-only' : `git rebase ${upstream}`;
  if (git(TOOLKIT, 'diff', '--quiet', 'HEAD', upstream, '--', ...read).status !== 0) return { branch, upstream, on: false, why: `this toolkit checkout (${branch}) is behind ${upstream} in what the writers read (${at}): bring it up to main (${how})` };
  // (commit-level: the code that writes is main's only where it is as committed, no edit and no new file in it)
  const dirty = git(TOOLKIT, 'status', '--porcelain', '--', ...read);
  if (dirty.status !== 0 || dirty.stdout.trim()) return { branch, upstream, on: false, why: `this toolkit checkout (${branch}) has uncommitted changes in what the writers read (${at})` };
  return { branch, upstream, on: true };
}

/* The roots file and its reading are projects.cjs's (rootsFile, registeredRoots). */
/* A folder in the machine's temp folder or among the trial copies (<default root>/temp/trial/): never a real projects
   root by TOOLKIT_PROJECTS_ROOT alone. offline-figma.mjs registers a root for the land's gate by the same answer, so a
   round-trip library under <default root>/temp/ registers, and a trial copy does not. */
function underTemp(dir) {
  const d = real(dir);
  return [real(os.tmpdir()), real(TRIAL)].some((t) => d === t || d.startsWith(t + path.sep));
}
/* The projects roots: the default one, the one TOOLKIT_PROJECTS_ROOT names (not a temp one: a test's or a copy's), and
   each registered in round-trip-roots (projects.cjs rootsFile). */
function roots() {
  const listed = registeredRoots();
  const env = process.env.TOOLKIT_PROJECTS_ROOT && !underTemp(process.env.TOOLKIT_PROJECTS_ROOT) ? [process.env.TOOLKIT_PROJECTS_ROOT] : [];
  const all = [DEFAULT_ROOT, ...env, ...listed].map((r) => real(r));
  return all.filter((r, i) => all.indexOf(r) === i);
}

/* The paths a project's layout (or a path) names: its home, its repo's folder, its routed repo, the store and output folders. */
function pathsOf(where) {
  if (typeof where === 'string') return [where];
  if (!where) return [];
  const { repoDirOf } = require('../snapshot/projects.cjs');
  const home = where.projectDir;
  return [home, home && repoDirOf(home), where.repo, where.doc, where.parity, where.audit, ...Object.values(where.paths || {})].filter((p) => typeof p === 'string' && path.isAbsolute(p));
}

/* Every registered project, under every root: { label, root, paths }, its routed repo kept where its layout cannot be
   read (a repo with no snapshot.config.json yet). Read again after a minute, or at once when the roots file or a root
   folder changes (a project added or moved): a server asks often. */
// (kept on the process, not the module: the router drops its modules from require's cache before each delivery, and a
// list read again on each made deliveries to two projects wait on each other)
const memo = (globalThis.__toolkitTrialProjects = globalThis.__toolkitTrialProjects || { known: null, at: 0, key: '' });
const mtimeOf = (p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } };
function projectsAll() {
  // (read again when a root gains or loses a folder, or a project's context document changes: its routing may have moved)
  const rs = roots(), key = [mtimeOf(rootsFile()), ...rs.map((r) => `${r}:${mtimeOf(r)}`)].join('|');
  const docsKey = (docs) => docs.map(mtimeOf).join('|');
  if (memo.known && memo.key === key && memo.docsKey === docsKey(memo.docs) && Date.now() - memo.at < 60000) return memo.known;
  const P = require('../snapshot/projects.cjs');
  const was = process.env.TOOLKIT_PROJECTS_ROOT, out = [], docs = [];
  try {
    for (const root of rs) {
      process.env.TOOLKIT_PROJECTS_ROOT = root;
      const routed = new Map((P.projects().list || []).map((x) => [x.name, x]));
      for (const h of P.homes()) {
        const w = P.layout(null, h.name), r = routed.get(h.name) || {};
        docs.push(h.home, path.join(h.home, 'design-system-context.md'));
        out.push({ label: h.name, root, paths: [...pathsOf(w.error ? { projectDir: h.home } : w), ...[r.repo, r.home].filter((x) => typeof x === 'string' && path.isAbsolute(x))].map(real) });
      }
    }
  } finally { if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was; }
  Object.assign(memo, { known: out, at: Date.now(), key, docs, docsKey: docsKey(docs) });
  return out;
}

/* The project a path lies in, or null: inside a path a registered project names, never among the trial copies;
   `newProject`: anywhere under a projects root (a project about to be made there), the innermost root that holds it
   deciding, so <default root>/temp/<x> is new only where <x> is a registered root. */
function projectOf(p, { newProject = false } = {}) {
  if (inside(TRIAL, p) || inside(MAIN, p) || inside(TOOLKIT, p)) return null;
  if (newProject) {
    const r = roots().filter((x) => inside(x, p)).sort((a, b) => b.length - a.length)[0];
    if (r && !(r === real(DEFAULT_ROOT) && inside(path.join(DEFAULT_ROOT, 'temp'), p))) return { label: path.basename(p), root: r };
  }
  // (the list's paths are read in their on-disk spelling once, when it is read; the path asked about, once here)
  const at = real(p), under = (dir) => at === dir || at.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
  return projectsAll().find((x) => x.paths.some(under)) || null;
}

let saidOff = false;
/* Why this run may not write `where`, or null. */
function projectWriteRefusal(where, opts = {}) {
  if (process.env.TOOLKIT_WRITE_PROJECT === '1') {
    if (!saidOff) { saidOff = true; console.error('TOOLKIT_WRITE_PROJECT=1: the project-write guard is off for this run (shared/trial.cjs)'); }
    return null;
  }
  // (main's code first: a write on main pays nothing, and no project's setup can block it)
  const s = standing();
  if (s.on) return null;
  const allowed = process.env.TOOLKIT_WRITE_REPO;
  const hits = pathsOf(where).map((p) => ({ p, of: projectOf(p, opts) })).filter((x) => x.of && !(allowed && inside(allowed, x.p)));
  if (!hits.length) return null;
  const { p, of } = hits[0];
  return `refused: ${s.why}, and ${p} is in ${of.label}, a real project: a branch writes nothing into a project's tree.\n` +
    `  run against a copy: node tools/shared/trial.cjs copy ${of.label}, then run again under the TOOLKIT_PROJECTS_ROOT it prints\n` +
    '  or, to write the real project on purpose: TOOLKIT_WRITE_PROJECT=1';
}

/* The guard by a project's label: its layout, or, where that cannot be read, the folder its home would be in, refused
   anywhere under a real projects root (a project whose setup is broken is still a real one). */
function labelRefusal(label) {
  if (process.env.TOOLKIT_WRITE_PROJECT !== '1' && standing().on) return null;
  const P = require('../snapshot/projects.cjs');
  const w = P.layout(null, label);
  return w.error ? projectWriteRefusal(P.homeOf(label), { newProject: true }) : projectWriteRefusal(w);
}
function refuseLabelWrite(label) {
  const why = labelRefusal(label);
  if (!why) return;
  console.error(why);
  process.exit(2);
}

/* The guard: exits 2 with why, where this run may not write `where`. */
function refuseProjectWrite(where, opts) {
  const why = projectWriteRefusal(where, opts);
  if (!why) return;
  console.error(why);
  process.exit(2);
}

/* The state a land judges a repo at: the one owner of it, for every gate that reads a project (the reading gate's
   copy, the stored specs, the offline Figma drawing). Null where the checkout is on its default branch, or no default
   branch can be named: the working tree is judged then, the project's uncommitted and unpushed work included, its real
   state. Off it (another branch, or a detached HEAD) { top, sha, def, head }: the default branch's own tip (its local
   branch, else origin's), never what a session left checked out. The default branch is origin/HEAD's, else main, else
   master. 2026-12-11: one project left on a session's local branch (a WIP commit, no upstream) carried a contract the
   base toolkit could not read, and the reading gate refused every land that moved the browser read for 2.5 h, though
   none of them touched that project. */
function judgedAt(dir) {
  let at = path.resolve(dir); while (!fs.existsSync(at) && path.dirname(at) !== at) at = path.dirname(at);
  if (!fs.statSync(at).isDirectory()) at = path.dirname(at);
  const t = git(at, 'rev-parse', '--show-toplevel');
  if (t.status !== 0) return null;
  const top = real(t.stdout.trim());
  const o = git(top, 'symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD');
  const def = o.status === 0 ? o.stdout.trim().replace(/^origin\//, '') : ['main', 'master'].find((b) => git(top, 'rev-parse', '--verify', '-q', `refs/heads/${b}`).status === 0);
  if (!def) return null;
  const head = git(top, 'symbolic-ref', '-q', '--short', 'HEAD').stdout.trim() || null;
  if (head === def) return null;
  const tip = [`refs/heads/${def}`, `refs/remotes/origin/${def}`].map((r) => git(top, 'rev-parse', '--verify', '-q', `${r}^{commit}`)).find((r) => r.status === 0);
  if (!tip) return null;
  // (a detached HEAD at the tip itself is the default branch's state, its uncommitted work with it)
  if (!head && git(top, 'rev-parse', 'HEAD').stdout.trim() === tip.stdout.trim()) return null;
  return { top, sha: tip.stdout.trim(), def, head: head || 'a detached HEAD' };
}
/* A judged repo said in a line: which branch's tip was read, and which checkout was left alone. */
const judgedNote = (j) => `judged at its default branch ${j.def} (${j.sha.slice(0, 8)}), not the checkout's ${j.head}`;
/* A file as a land judges it (judgedAt): its bytes on disk, or its default branch's where the checkout is off it; null
   where it is not there. */
function judgedRead(file) {
  const j = judgedAt(file);
  if (!j) { try { return fs.readFileSync(file); } catch { return null; } }
  const r = spawnSync('git', ['-C', j.top, 'cat-file', 'blob', `${j.sha}:${path.relative(j.top, real(file)).split(path.sep).join('/')}`], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 30 });
  return r.status === 0 ? r.stdout : null;
}

/* A project copied for a trial: the tracked files of every repo its paths lie in (its folder, a home that is its own
   repo, a code repo routed elsewhere), under <default root>/temp/trial/<branch>/ (`into`: another root, the land's
   reading gate's in the temp folder); the snapshot-routing block's repo pointed at the copy of it. A project folder
   inside a larger repo (round-trip libraries kept side by side in one) takes that repo's files under its own folder
   only. Refused, saying so, where a path lies in no repo, or the copy holds no context document. `judged` (a land's
   gates): each repo as a land judges it (judgedAt), its default branch's tip taken out (git archive, nothing written to
   the repo) where its checkout is off that branch; a trial takes the working tree, whatever is checked out.
   { root, dest, judged, at }: root is the TOOLKIT_PROJECTS_ROOT to run under; judged, each repo taken at its default
   branch ({ top, sha, def, head }); at(p), where a real path of the project lies in the copy. */
/* A project's repos, each as the folder a copy lists it from: its folder, a home that is its own repo, a code repo
   routed elsewhere, every "repo" the routing block names (code.repo nested too); a project folder inside a larger repo
   gives that repo's files under its own folder only. { where, src, froms, routedIn }; throws where a path lies in no repo. */
function reposOf(label) {
  const P = require('../snapshot/projects.cjs');
  const where = P.layout(null, label);
  if (where.error) throw new Error(where.error);
  const src = P.repoDirOf(where.projectDir) || where.projectDir;
  // every "repo" the routing block names, nested ones included (code.repo): each is copied and pointed at its copy, never
  // left at the real checkout (2026-12-09: a project whose code repo is its own folder kept code.repo at the real one)
  const routed = [];
  { const m = ROUTING.exec(fs.readFileSync(where.doc, 'utf8')); let json = null; try { json = m && JSON.parse(m[2]); } catch { /* read by layout already */ }
    const walk = (o) => { if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'repo' && typeof v === 'string' && path.isAbsolute(homeOf(v))) routed.push(homeOf(v)); else walk(v); } };
    walk(json); }
  const froms = [];
  for (const p of [src, ...pathsOf(where), ...routed]) {
    let at = p; while (!fs.existsSync(at) && path.dirname(at) !== at) at = path.dirname(at);
    const t = git(fs.statSync(at).isDirectory() ? at : path.dirname(at), 'rev-parse', '--show-toplevel');
    if (t.status !== 0) throw new Error(`${p} is in no git repo: a copy takes tracked files only, and this has none to take`);
    // (listed from the project's folder where the repo holds it: its files only, not its neighbours')
    const top = real(t.stdout.trim()), from = top !== real(src) && inside(top, src) && inside(src, p) ? real(src) : top;
    if (!froms.includes(from)) froms.push(from);
  }
  return { where, src, froms };
}
/* The project's repos a land would judge at their default branch's tip (judgedAt, each non-null), [] where every one is
   on its default branch or its repos cannot be read (judged in place, as before). */
function offDefault(label) {
  try { return reposOf(label).froms.map(judgedAt).filter(Boolean); } catch { return []; }
}
// (`~` and `~/…` as projects.cjs reads them: the routing's repo is often written so)
const homeOf = (p) => (typeof p === 'string' && /^~(?=$|\/)/.test(p) ? path.join(os.homedir(), p.slice(1)) : p);
const ROUTING = /(```json snapshot-routing\s*\n)([\s\S]*?)(\n```)/;

function copy(label, { into = null, judged = false } = {}) {
  const { where, src, froms } = reposOf(label);
  const root = into || path.join(TRIAL, standing().branch.replace(/[^\w.-]+/g, '-'));
  const dest = path.join(root, path.basename(src));
  // where each repo lands: one inside the project's folder at its place there, one outside it under _repos/<label>/, so
  // two projects' repos of one name never land on each other
  const landing = (top) => (inside(src, top) ? path.join(dest, path.relative(real(src), real(top))) : path.join(root, '_repos', label, path.basename(top)));
  const tops = new Map(froms.map((f) => [f, landing(f)]));
  fs.rmSync(dest, { recursive: true, force: true });
  const taken = [];
  for (const [top, to] of tops) {
    if (to !== dest && !inside(dest, to)) fs.rmSync(to, { recursive: true, force: true });
    const j = judged && judgedAt(top);
    if (j) {
      // (the folder's own tree at the default branch's tip: its files only, as ls-files lists them from it)
      const sub = path.relative(j.top, top).split(path.sep).join('/');
      const tar = `${to}.judged.tar`;
      fs.mkdirSync(to, { recursive: true });
      const a = spawnSync('git', ['-C', j.top, 'archive', `--output=${tar}`, sub ? `${j.sha}:${sub}` : `${j.sha}^{tree}`], { encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] });
      if (a.status !== 0) { fs.rmSync(tar, { force: true }); throw new Error(`could not take ${top} at its default branch ${j.def} (${j.sha.slice(0, 8)}), its checkout being on ${j.head}: ${(a.stderr || '').trim().split('\n').pop() || `git exited ${a.status}`}`); }
      const x = spawnSync('tar', ['-xf', tar, '-C', to], { encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] });
      fs.rmSync(tar, { force: true });
      if (x.status !== 0) throw new Error(`could not unpack ${top} at ${j.def}: ${(x.stderr || '').trim()}`);
      taken.push(j);
      continue;
    }
    const files = git(top, 'ls-files', '-z');
    if (files.status !== 0) throw new Error(`could not list ${top}'s tracked files (${files.error ? files.error.message : `git exited ${files.status}`}): a part copy would stand in for the project`);
    for (const f of files.stdout.split('\0').filter(Boolean)) {
      const from = path.join(top, f);
      if (!fs.existsSync(from) || fs.statSync(from).isDirectory()) continue;
      fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true });
      // (a clone where the disk makes one: a copy per land of a library's previews costs no space then)
      fs.copyFileSync(from, path.join(to, f), fs.constants.COPYFILE_FICLONE);
    }
  }
  const doc = path.join(dest, path.relative(real(src), real(where.doc)));
  if (!fs.existsSync(doc)) throw new Error(`the copy of ${label} holds no context document (${doc}): its home's files are not tracked in any repo, so a copy cannot stand in for it`);
  // (the routing block's repo keys, never another "repo" in the document): each absolute one to its copy
  const md = fs.readFileSync(doc, 'utf8');
  fs.writeFileSync(doc, md.replace(ROUTING, (all, a, body, z) => a + body.replace(/("repo"\s*:\s*)("(?:[^"\\]|\\.)*")/g, (k0, k, v) => {
    // (`~` and `~/…` as projects.cjs reads them: the routing's repo is often written so)
    const at = homeOf(JSON.parse(v));
    if (!path.isAbsolute(at)) return k0;
    const top = [...tops.keys()].find((t) => inside(t, at));
    if (!top) throw new Error(`the copy of ${label} would still route to ${at}, a real checkout: refused`);
    return `${k}${JSON.stringify(path.join(tops.get(top), path.relative(top, real(at))))}`;
  }) + z));
  const at = (p) => { const top = [...tops.keys()].find((t) => inside(t, p)); return top ? path.join(tops.get(top), path.relative(top, real(p))) : null; };
  return { root, dest, judged: taken, at };
}

module.exports = { refuseProjectWrite, projectWriteRefusal, refuseLabelWrite, labelRefusal, standing, newRun, copy, judgedAt, judgedNote, judgedRead, offDefault, real, underTemp, DEFAULT_ROOT };

if (require.main === module) {
  const [cmd, label] = process.argv.slice(2);
  if (cmd !== 'copy' || !label) { console.error('usage: node tools/shared/trial.cjs copy <label>'); process.exit(2); }
  try {
    const { root, dest } = copy(label);
    console.log(`copied ${label}'s tracked files to ${dest}`);
    console.log(`TOOLKIT_PROJECTS_ROOT=${root}`);
  } catch (e) { console.error(e.message); process.exit(2); }
}
