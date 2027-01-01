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
 *   TOOLKIT_WRITE_PROJECT=1      writes a real project on purpose, and says once that the guard is off; never a copy
 *                                made by hand (cp, rsync): only a real project, a copy trial.cjs copy marked at its
 *                                own root (.trial-copy) or the machine's temp folder is written (overrideRefusal)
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
 *                                              and prints the TOOLKIT_PROJECTS_ROOT to run under; the copy is marked
 *                                              with its branch, and each marked copy whose branch is gone goes;
 *                                              .trial-from there says what it was copied from, so a reading in it is
 *                                              told from one of the original's specs (specsApart, eval.mjs)
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const TOOLKIT = path.join(__dirname, '..', '..');
// the main checkout and the default projects root, as projects.cjs owns them (an isolated worktree has the main's)
const { runGroup, ownRepoEnv } = require('./quiet-git.cjs');
const { MAIN, defaultRoot, rootsFile, registeredRoots } = require('../snapshot/projects.cjs');
const DEFAULT_ROOT = defaultRoot();
// the trial copies' folder: the one place under the default root that is never a real project (round-trip libraries
// kept in <default root>/temp/<x> and registered in round-trip-roots are real)
const TRIAL = path.join(DEFAULT_ROOT, 'temp', 'trial');
/* A branch's trial copy, where its measures read and write (copy's root; bin/train ready judges a front's readings there). */
const trialRoot = (branch) => path.join(TRIAL, branch.replace(/[^\w.-]+/g, '-'));

// (a library's file list runs to megabytes, past spawnSync's 1 MB default, which cut it without a word: a copy lacked
// a third of its files, 2026-12-08)
// (a hook's GIT_DIR and the like set aside: under one, -C would read the hook's repo, not dir)
const gitEnv = ownRepoEnv();
const git = (dir, ...args) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 30, env: gitEnv });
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
  // (a project's pinned toolkit, project-check/pin.mjs: the commit the project chose, behind main by design; it stands
  // where it is that commit, as committed: its marker, toolkit.pin, the HEAD, and nothing edited in what writers read)
  const pin = (git(TOOLKIT, 'config', '--get', 'toolkit.pin').stdout || '').trim();
  if (pin) return pin === headOf() && clean() ? { branch, upstream: null, on: true, pinned: pin } : { branch, upstream: null, on: false, why: `this pinned toolkit copy is not its pin ${pin.slice(0, 10)} as committed: remove it and let the next run make it again` };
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

/* Where the override may not write p, or null (report 3ebe0805: 2026-12-20, an eval ran with TOOLKIT_WRITE_PROJECT=1
   against a copy made by rsync, and only a brief's line forbade it). The override writes a real project, a copy
   trial.cjs copy made, or the machine's temp folder (a test's fixture, a gate's copy), nothing else:
   - a copy: the nearest COPIED above p decides. It names the root it was written for (its first line) and the folders
     copy() made there (the lines after): it holds only at that root, so a cp -r of a copy, which carries it, is
     refused, and p must be that root or inside a folder it lists, so a hand copy dropped into a marked root is too;
   - a real project: inside a registered root (round-trip-roots), inside a path a project under the default or a
     registered root names (TOOLKIT_PROJECTS_ROOT's own projects counted only where it is one of those), or, for a
     project about to be made, anywhere under such a root while TOOLKIT_PROJECTS_ROOT is unset or one of them.
   Everything else is refused: the trial copies unmarked, and a hand copy anywhere else (~/Projects/x-copy/px).
   Its limits: a hand copy in the machine's temp folder is not told from a test's fixture, and a whole project copied
   to a folder of its own directly under the default root (~/Projects/x-copy holding figma-design-system/) is a
   project there by its document, as every project is (projects.cjs: no registry). */
const COPIED = '.trial-copy';
const markOf = (dir) => { try { const [root = '', ...made] = fs.readFileSync(path.join(dir, COPIED), 'utf8').split('\n').filter(Boolean); return { root, made }; } catch { return null; } };
function overrideRefusal(p, { newProject = false } = {}) {
  if (inside(TOOLKIT, p) || inside(MAIN, p)) return null;
  const at0 = real(p);
  for (let at = at0; ; at = path.dirname(at)) {
    const m = markOf(at);
    if (m) return m.root !== at ? at : at0 === at || m.made.some((d) => inside(path.join(at, d), at0)) ? null : at0;
    if (path.dirname(at) === at) break;
  }
  if (inside(TRIAL, p)) return at0;
  if (inside(os.tmpdir(), p)) return null;
  const def = real(DEFAULT_ROOT), registered = registeredRoots().map(real).filter((r) => r !== def), realRoots = [def, ...registered];
  if (registered.some((r) => inside(r, at0))) return null;
  const env = process.env.TOOLKIT_PROJECTS_ROOT;
  if (newProject && (!env || realRoots.includes(real(env))) && realRoots.some((r) => inside(r, at0))) return null;
  const under = (dir) => at0 === dir || at0.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
  return projectsAll().some((x) => realRoots.includes(x.root) && x.paths.some(under)) ? null : at0;
}

let saidOff = false;
/* Why this run may not write `where`, or null. */
function projectWriteRefusal(where, opts = {}) {
  if (process.env.TOOLKIT_WRITE_PROJECT === '1') {
    const hand = pathsOf(where).map((p) => overrideRefusal(p, opts)).find(Boolean);
    if (hand) return `refused: TOOLKIT_WRITE_PROJECT=1 writes the real project or a copy trial.cjs copy made, and ${hand} is neither: a copy made by hand (cp, rsync) has no ${COPIED} naming its root.\n` +
      '  make the copy with trial.cjs copy: node tools/shared/trial.cjs copy <label>, then run again under the TOOLKIT_PROJECTS_ROOT it prints';
    if (!saidOff) { saidOff = true; console.error('TOOLKIT_WRITE_PROJECT=1: the project-write guard is off for this run (shared/trial.cjs)'); }
    return null;
  }
  // (main's code first: a write on main pays nothing, and no project's setup can block it)
  const s = standing();
  if (s.on && !s.pinned) return null;
  const allowed = process.env.TOOLKIT_WRITE_REPO;
  // (a pinned copy writes only a project that pins it: its snapshot.config.json names this very commit, a full one)
  const pinsThis = (of) => s.pinned && (of.paths || []).some((d) => (require('./toolkit-pin.cjs').pinOf(d) || {}).sha === s.pinned);
  const hits = pathsOf(where).map((p) => ({ p, of: projectOf(p, opts) })).filter((x) => x.of && !(allowed && inside(allowed, x.p)) && !pinsThis(x.of));
  if (!hits.length) return null;
  const { p, of } = hits[0];
  return `refused: ${s.pinned ? `this toolkit is a project's pinned copy (${s.pinned.slice(0, 10)}), which writes only a project that pins it` : s.why}, and ${p} is in ${of.label}, a real project: a branch writes nothing into a project's tree.\n` +
    `  run against a copy: node tools/shared/trial.cjs copy ${of.label}, then run again under the TOOLKIT_PROJECTS_ROOT it prints\n` +
    '  or, to write the real project on purpose: TOOLKIT_WRITE_PROJECT=1';
}

/* The guard by a project's label: its layout, or, where that cannot be read, the folder its home would be in, refused
   anywhere under a real projects root (a project whose setup is broken is still a real one). */
function labelRefusal(label) {
  if (process.env.TOOLKIT_WRITE_PROJECT !== '1' && standing().on && !standing().pinned) return null;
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

/* git's answer, thrown where it gave none: not started, or killed (`status` null). A `no` it did give is the caller's. */
function answered(dir, ...args) {
  const r = git(dir, ...args);
  if (r.status === null) throw ended(r, `could not ask git in ${dir}`, 'git');
  return r;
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
  const git = answered;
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
/* A repo at its HEAD commit, as copy() takes one `committed`: { top, sha, def: null, head }; null where it has none. */
function committedAt(dir) {
  let at = path.resolve(dir); while (!fs.existsSync(at) && path.dirname(at) !== at) at = path.dirname(at);
  if (!fs.statSync(at).isDirectory()) at = path.dirname(at);
  const git = answered, t = git(at, 'rev-parse', '--show-toplevel'), h = git(at, 'rev-parse', '--verify', '-q', 'HEAD^{commit}');
  if (t.status !== 0 || h.status !== 0) return null;
  return { top: real(t.stdout.trim()), sha: h.stdout.trim(), def: null, head: git(at, 'symbolic-ref', '-q', '--short', 'HEAD').stdout.trim() || 'a detached HEAD' };
}
/* A repo at its newest project-green tag on origin's default branch, as a freeze takes a reference copy (green-tags.cjs
   onOrigin: its project's push hooks tag each green push of that branch once origin has it, PS5): origin's tags read
   from origin, so a tag another clone pushed counts before this clone fetches it, and nothing written into the repo (a
   commit it lacks is fetched into a run folder under judgedDir, `run-<pid>-origin-…`, removed when this process exits
   or is stopped by SIGINT, SIGTERM or SIGHUP, which is then raised again; a folder a SIGKILL left, by the sweep once older than
   twice the freeze's budget); this clone's own tags where origin cannot be read, said. { top, sha, def, head, tag,
   behind, from, newer, unread }; null where it carries none. Read once per repo per process, so a freeze's key and its
   copies agree, and a cache key (`trial.cjs key`) reads what a freeze would judge: read from this clone's tags alone, a
   key stayed put when another clone pushed a newer tag, replaying a green of the older copy (review 2026-12-16). Why origin was not read, where no tag was taken at all, is originUnread's. */
const greens = new Map();
let scratches = null;
function greenScratch() {
  if (!scratches) {
    scratches = [];
    const clear = () => { for (const d of scratches.splice(0)) fs.rmSync(d, { recursive: true, force: true }); };
    process.on('exit', clear);
    // (stopped: the scratch removed, then the signal raised again, as if unhandled; another handler for it, the
    // process's own way out, is left to act)
    for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
      const on = () => { clear(); if (process.listeners(sig).every((f) => f.yields)) { process.removeListener(sig, on); process.kill(process.pid, sig); } };
      on.yields = true; // (owned-run.mjs, endsWithMe)
      process.on(sig, on);
    }
  }
  fs.mkdirSync(judgedDir(), { recursive: true });
  const d = fs.mkdtempSync(path.join(judgedDir(), `run-${process.pid}-origin-`));
  scratches.push(d);
  return d;
}
/* A scratch for a read shared through TOOLKIT_ORIGIN_READS: never removed at this process's exit, since a later process of
   the run reads it (check-cache.mjs removes it once the run ends; the sweep, by its age). */
function sharedScratch() {
  fs.mkdirSync(judgedDir(), { recursive: true });
  return fs.mkdtempSync(path.join(judgedDir(), `run-${process.pid}-origin-`));
}
function greenAt(dir) {
  let at = path.resolve(dir); while (!fs.existsSync(at) && path.dirname(at) !== at) at = path.dirname(at);
  if (!fs.statSync(at).isDirectory()) at = path.dirname(at);
  const t = git(at, 'rev-parse', '--show-toplevel');
  if (t.status !== 0) return null;
  const top = real(t.stdout.trim());
  const { PROJECT_GREEN, onOrigin } = require('./green-tags.cjs');
  const shape = (g) => g && { top, sha: g.sha || null, def: g.def, tag: g.tag, behind: g.behind, from: g.from || null, newer: !!g.newer, unread: g.unread || null };
  if (!greens.has(top)) {
    // (one read of origin per run: under TOOLKIT_ORIGIN_READS, a file check-cache.mjs names for a full check, the read the
    // key made is the freeze's too, its fetched objects kept for it (the run's to remove, else the sweep's by age); a read
    // whose objects are gone is made again. Read before the lock's wait, so a queued run judges origin as it was then)
    const file = process.env.TOOLKIT_ORIGIN_READS, shared = (file && readJSON(file)) || {};
    let g = shared[top];
    if (g === undefined || (g && g.from && !fs.existsSync(g.from))) {
      g = shape(onOrigin(top, PROJECT_GREEN, { scratch: file ? sharedScratch : greenScratch })) || null;
      if (file) { const now = readJSON(file) || {}; now[top] = g; const tmp = `${file}.${process.pid}`; fs.writeFileSync(tmp, JSON.stringify(now)); fs.renameSync(tmp, file); }
    }
    greens.set(top, g);
  }
  const g = greens.get(top);
  return g && g.sha ? { ...g, head: git(at, 'symbolic-ref', '-q', '--short', 'HEAD').stdout.trim() || 'a detached HEAD' } : null;
}
/* Why origin was not read for the repo holding `dir`, where greenAt read it and took no tag: '' else. */
function originUnread(dir) {
  const t = git(dir, 'rev-parse', '--show-toplevel');
  const g = t.status === 0 && greens.get(real(t.stdout.trim()));
  return (g && !g.sha && g.unread) || '';
}
/* Where a judged repo was read: its project-green tag, its default branch's tip, or its HEAD commit. */
const readAt = (j) => `${j.tag ? `${j.tag} on its default branch ${j.def}${j.behind ? `, ${j.behind} commit(s) behind it` : ''}` : j.def ? `its default branch ${j.def}` : 'its commit'} (${j.sha.slice(0, 8)})`;
/* A judged repo said in a line: where it was read, and which checkout was left alone. */
const judgedNote = (j) => `judged at ${readAt(j)}, not the checkout's ${j.head}`;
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
   branch ({ top, sha, def, head }); at(p), where a real path of the project lies in the copy. `committed` (freeze): every repo
   taken at a commit: its newest project-green tag's (greenAt), else its HEAD's where judgedAt does not move it, never its
   uncommitted edits; each in `judged` then. */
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

/* A branch's copy (copy() without `into`) carries in MARK each branch that wrote it, a line each (two names can sanitise to
   one folder), and in CLONES beside it the git folder of the clone each is in: another clone beside this one shares the trial
   folder, and each branch is looked for in its own (report 8e1aea7c). Two files, since a worktree on older code reads MARK
   alone, a branch a line, and would take any more on it for a branch that is gone. A copy whose every branch is gone is
   removed at the next such copy, its land being over (S62: 102 of them, 57 GB, pruned by hand 2026-12-18). A branch whose
   clone is not said (an older copy) or does not answer (deleted, moved) keeps its copy, for a person to remove; one with no
   mark (a hand-named one, `into`'s, a detached HEAD's) is never touched. Both are only added to, so two clones at once lose
   no line. Returns the names removed. */
const MARK = '.trial-branch', CLONES = '.trial-clones';
const linesOf = (f) => { try { return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean); } catch { return []; /* none written */ } };
const cloneOf = () => { const r = git(TOOLKIT, 'rev-parse', '--path-format=absolute', '--git-common-dir'); return r.status === 0 ? real(r.stdout.trim()) : null; };
/* The projects root each label of a copy was copied from, { label: root } (copy writes it; bin/train ready reads it). */
const SOURCES = '.trial-sources.json';
const sourcesOf = (root) => { try { return JSON.parse(fs.readFileSync(path.join(root, SOURCES), 'utf8')) || {}; } catch { return {}; } };
function sweepTrial() {
  const live = new Map(), gone = [];
  const branches = (clone) => {
    if (!live.has(clone)) { const r = git(clone, 'for-each-ref', '--format=%(refname:short)', 'refs/heads'); live.set(clone, r.status === 0 ? new Set(r.stdout.split('\n')) : null); }
    return live.get(clone);
  };
  let names = []; try { names = fs.readdirSync(TRIAL); } catch { return gone; /* no trial folder yet */ }
  for (const e of names) {
    const bs = linesOf(path.join(TRIAL, e, MARK)), said = linesOf(path.join(TRIAL, e, CLONES)).map((l) => l.split('\t'));
    const over = (b) => { const its = said.filter(([name]) => name === b); return its.length > 0 && its.every(([, at]) => { const has = at && branches(at); return !!has && !has.has(b); }); };
    if (bs.length && bs.every(over)) { fs.rmSync(path.join(TRIAL, e), { recursive: true, force: true }); gone.push(e); }
  }
  return gone;
}

/* Which of the named components have a stored figma.json that differs between a trial copy and its original (retaken since,
   in the one or the other): a reading in the copy says nothing of the original's there. Report 1a74bc64, 2026-12-22: two
   units read clean in a trial whose library had been taken again, and the measured copy, still on the older specs, was
   then measured for a batch landed on that reading. The original is the first that is no trial copy itself, which copy()
   records, so a trial of a trial outlives the one between; a source trial with no mark is taken for the original. null outside a trial copy; one made before this mark, or in
   the machine's temp folder, says nothing; a spec that is there and does not read is not called different. */
const FROM = '.trial-from';
const fromOf = (comps) => {
  for (let at = real(comps); path.dirname(at) !== at; at = path.dirname(at)) {
    try { return JSON.parse(fs.readFileSync(path.join(at, FROM), 'utf8'))[path.relative(at, real(comps))] || null; } catch { /* no mark here */ }
  }
  return null;
};
function specsApart(comps, names) {
  const from = comps ? fromOf(comps) : null;
  if (!from || !fs.existsSync(from)) return null;
  const spec = (dir, n) => { try { return fs.readFileSync(path.join(dir, n, 'figma.json'), 'latin1'); } catch (e) { return e.code === 'ENOENT' ? null : undefined; } };
  return { from, apart: names.filter((n) => { const a = spec(comps, n), b = spec(from, n); return a !== undefined && b !== undefined && a !== b; }) };
}

// installed packages, one folder's: cloned where the disk makes clones, each link kept as written
function clonePackages(has, at) {
  if (fs.existsSync(has) && fs.existsSync(path.dirname(at)) && !fs.existsSync(at)) fs.cpSync(real(has), at, { recursive: true, verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE });
}

/* The error of a copy's spawn that failed (`r`), its own fault last, where faultIn (reading-gate.mjs) reads it: what kept
   it from starting, the signal that ended it (`status` null), else what it said. */
const ended = (r, what, cmd) => Object.assign(new Error(`${what}: ${r.error ? r.error.message : r.signal ? `${cmd} was killed (${r.signal})` : (r.stderr || '').trim().split('\n').pop() || `${cmd} exited ${r.status}`}`), { status: r.status });
function copy(label, { into = null, judged = false, committed = false } = {}) {
  const { where, src, froms } = reposOf(label);
  const branch = standing().branch;
  const root = into || trialRoot(branch);
  if (!into && branch !== 'HEAD') {
    sweepTrial(); fs.mkdirSync(root, { recursive: true });
    // (the clone first: a branch marked with none said is kept)
    for (const [f, line] of [[CLONES, `${branch}\t${cloneOf() || ''}`], [MARK, branch]]) if (!linesOf(path.join(root, f)).includes(line)) fs.appendFileSync(path.join(root, f), `${line}\n`);
    // (and the projects root each label was copied from: bin/train ready holds the copy's readings to that root's)
    const from = sourcesOf(root); from[label] = real(require('../snapshot/projects.cjs').root());
    fs.writeFileSync(path.join(root, SOURCES), JSON.stringify(from, null, 2) + '\n');
  }
  const dest = path.join(root, path.basename(src));
  // where each repo lands: one inside the project's folder at its place there, one outside it under _repos/<label>/, so
  // two projects' repos of one name never land on each other
  const landing = (top) => (inside(src, top) ? path.join(dest, path.relative(real(src), real(top))) : path.join(root, '_repos', label, path.basename(top)));
  const tops = new Map(froms.map((f) => [f, landing(f)]));
  // (the mark a copy leaves, `into`'s included, overrideRefusal's: the root it was written for, then each folder a copy
  // made there, an earlier copy's kept where the mark is this root's own; none in the machine's temp folder, which the
  // override writes anyway, so a gate's copy there holds its projects alone)
  if (!inside(os.tmpdir(), root)) {
    fs.mkdirSync(root, { recursive: true });
    const me = real(root), was = markOf(me), made = [dest, ...tops.values()].map((t) => path.relative(root, t)).filter((d) => d && !d.startsWith('..'));
    const all = [...(was && was.root === me ? was.made : []), ...made];
    fs.writeFileSync(path.join(me, COPIED), [me, ...all.filter((d, i) => all.indexOf(d) === i)].join('\n') + '\n');
  }
  fs.rmSync(dest, { recursive: true, force: true });
  const taken = [];
  for (const [top, to] of tops) {
    if (to !== dest && !inside(dest, to)) fs.rmSync(to, { recursive: true, force: true });
    const j = (committed && greenAt(top)) || (judged && judgedAt(top)) || (committed && committedAt(top));
    if (j) {
      // (the folder's own tree at the default branch's tip: its files only, as ls-files lists them from it)
      const sub = path.relative(j.top, top).split(path.sep).join('/');
      const tar = `${to}.judged.tar`;
      fs.mkdirSync(to, { recursive: true });
      const a = spawnSync('git', ['-C', j.from || j.top, 'archive', `--output=${tar}`, sub ? `${j.sha}:${sub}` : `${j.sha}^{tree}`], { encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] });
      if (a.status !== 0) { fs.rmSync(tar, { force: true }); throw ended(a, `could not take ${top} at ${readAt(j)}, its checkout being on ${j.head}`, 'git'); }
      const x = spawnSync('tar', ['-xf', tar, '-C', to], { encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] });
      fs.rmSync(tar, { force: true });
      if (x.status !== 0) throw ended(x, `could not unpack ${top} at ${readAt(j)}`, 'tar');
      taken.push(j);
      continue;
    }
    const files = git(top, 'ls-files', '-z');
    if (files.status !== 0) throw ended(files, `a part copy would stand in for the project, so none is made: could not list ${top}'s tracked files`, 'git');
    for (const f of files.stdout.split('\0').filter(Boolean)) {
      const from = path.join(top, f);
      if (!fs.existsSync(from) || fs.statSync(from).isDirectory()) continue;
      fs.mkdirSync(path.dirname(path.join(to, f)), { recursive: true });
      // (a clone where the disk makes one: a copy per land of a library's previews costs no space then)
      fs.copyFileSync(from, path.join(to, f), fs.constants.COPYFILE_FICLONE);
    }
  }
  // (a trial builds with the packages its source has installed: git tracks none, and every token build stopped there
  // (report d9b57725). Cloned, never linked: a package manager run in the copy wrote through a link into the source's,
  // and a workspace's own link, relative and kept as it is, now names the copy's package. Never in a judged copy, whose
  // frozen root is committed)
  if (!judged && !committed) for (const [top, to] of tops) {
    const listed = git(top, 'ls-files', '-z', '--', 'package.json', '**/package.json');
    for (const f of (listed.stdout || '').split('\0').filter(Boolean)) {
      clonePackages(path.join(top, path.dirname(f), 'node_modules'), path.join(to, path.dirname(f), 'node_modules'));
    }
    // (a project in a folder of a larger repo is served by the nearest packages above it, up to that repo's top)
    const above = (git(top, 'rev-parse', '--show-toplevel').stdout || '').trim();
    for (let up = real(top); above && up !== real(above) && inside(above, up) && !fs.existsSync(path.join(to, 'node_modules'));) {
      up = path.dirname(up);
      clonePackages(path.join(up, 'node_modules'), path.join(to, 'node_modules'));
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
  const comps = !inside(os.tmpdir(), root) && where.paths.components, copied = comps && at(comps);
  if (copied) {
    const file = path.join(root, FROM); let had = {}; try { had = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { /* the first */ }
    fs.writeFileSync(file, JSON.stringify({ ...had, [path.relative(real(root), real(copied))]: fromOf(comps) || real(comps) }, null, 1) + '\n');
  }
  return { root, dest, judged: taken, at };
}

/* The reference copies a land judges, frozen (project-separation PS2): each label projects.cjs judgedHomes names, taken at
   its commit (copy() `committed`: a repo at its newest project-green tag, greenAt (PS5); else off its default branch at
   that branch's tip, judgedAt; else its HEAD; never a copy's uncommitted edits) into a fresh root of this freeze's own, never one reused: every step of one land reads it,
   its base and head sides and main's re-run of a step alike. The root lies in a run folder under the frozen copies'
   folder (judgedDir), `frozen-<owner pid>-…`, its owner the land or bin/check that reads it (TOOLKIT_FREEZE_OWNER, else
   the parent): the owner removes it when done (release), and the next freeze's sweep removes any whose owner is gone. A
   freeze that fails or runs past its budget (FREEZE_BUDGET_S) removes its own folder, its re-derive stopped with every
   process it started (runGroup). Reusing a root across lands needed keys, a verify, generations, waits on another maker
   and a failure memory, each a defect found in review (2026-12-15); a fresh freeze and its re-derive took 15 s.
   The root is a git repo of one commit, so a gate's own copy of a project (copy()) reads it as any; what it holds is said
   in `.git/toolkit-frozen.json` (metaOf), written last. Beside it, `<root>.roots`, the round-trip roots file a land's
   steps read (TOOLKIT_ROUND_TRIP_ROOTS): the registered public roots alone, so neither the copies' own root nor the live
   projects root is read again. A label whose layout does not read is taken as its folder alone, at its repo's commit:
   its own red is its steps' to say. A copy with no commit, or one that cannot be taken at all, is left out and counted
   (unfrozen), never a freeze that fails. Each copy's contracts are then re-derived under `base`'s derive (the land's
   origin/main; else this tree's merge base with it), in the frozen root alone, by the base's own write.cjs
   (check-specs.cjs rederiveAt), as a land's push leaves a live project's: a derive change landed is never red on the
   copies at every land after. TOOLKIT_WORKTREE is set aside while a root is made: a project pointed at a live worktree
   is never listed, copied or written from it. Its key (freezePlan) names what it froze, for check-cache.mjs's record.
   { root, roots, key, commits: [{ label, sha }], unjudged: [label], unfrozen: [label], rederived } (unjudged: the
   projects root's labels no copy holds). */
const judgedDir = () => process.env.TOOLKIT_JUDGED_DIR || path.join(real(os.tmpdir()), 'toolkit-judged');
const sha1 = (x) => require('crypto').createHash('sha1').update(x).digest('hex');
const META = path.join('.git', 'toolkit-frozen.json');
/* A freeze's whole budget, its re-derive included (TOOLKIT_FREEZE_BUDGET_S): bin/land
   gives the freeze it runs this and a margin (land.mjs judgeIn), so its kill never lands while a re-derive runs. */
const FREEZE_BUDGET_S = () => Number(process.env.TOOLKIT_FREEZE_BUDGET_S) || 1200;
// (kept from the budget for what follows a re-derive: the root's one commit and its meta)
const COMMIT_MS = 30000;
/* A child run in a process group of its own, killed whole once it ends or runs past its bound (quiet-git.cjs, its one
   owner): a child stopped alone left its own children rewriting contract.json in a root already returned (PS2 re-review). */
/* What a made root holds, or null where it is not made (yet). */
function metaOf(root) { try { return JSON.parse(fs.readFileSync(path.join(root, META), 'utf8')); } catch { return null; } }
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
/* The frozen root's files, its one commit and its meta, made in `root` (freeze's); the meta returned. */
function makeFrozen(root, plan, under, base, deadline) {
  const P = require('../snapshot/projects.cjs'), unfrozen = [];
  for (const { h } of plan.at) {
    // (every out-of-time exit here says "ran over": the one word bin/land reads to leave bin/check no second freeze)
    if (Date.now() >= deadline) throw new Error(`the freeze ran over its ${FREEZE_BUDGET_S()} s budget while copying its reference copies, and was stopped`);
    // (as the key names it: a repo at its newest project-green tag, greenAt; else off its default branch at that branch's
    // tip, judgedAt; else its HEAD)
    const no = under(h.root, () => { try { copy(h.name, { into: root, judged: true, committed: true }); return null; } catch (e) { return e; } });
    if (!no) continue;
    // (its layout does not read: its folder alone, at the commit the key names, for its steps to say why)
    const c = greenAt(path.dirname(h.home)) || judgedAt(path.dirname(h.home)) || committedAt(path.dirname(h.home));
    const sub = c && path.relative(c.top, real(path.dirname(h.home))).split(path.sep).join('/');
    const to = path.join(root, h.name), tar = `${to}.tar`;
    fs.rmSync(to, { recursive: true, force: true });
    fs.mkdirSync(to, { recursive: true });
    const a = c && spawnSync('git', ['-C', c.from || c.top, 'archive', `--output=${tar}`, sub ? `${c.sha}:${sub}` : `${c.sha}^{tree}`], { stdio: 'ignore' });
    const x = a && a.status === 0 && spawnSync('tar', ['-xf', tar, '-C', to], { stdio: 'ignore' });
    fs.rmSync(tar, { force: true });
    // (one copy that cannot be taken at all is left out and counted, never a freeze that fails every land)
    if (!x || x.status !== 0) { fs.rmSync(to, { recursive: true, force: true }); unfrozen.push(h.name); continue; }
    // (its folder named in its own files, as a routing names it, pointed at the frozen one: never back at the copy)
    const doc = path.join(to, path.relative(path.dirname(h.home), h.home), P.CONTEXT);
    try { let md = fs.readFileSync(doc, 'utf8'); for (const d of [...new Set([real(path.dirname(h.home)), path.dirname(h.home)])].sort((a, b) => b.length - a.length)) md = md.split(d).join(to); fs.writeFileSync(doc, md); } catch { /* no document: its steps say so */ }
  }
  // (each copy's contracts as its base's derive makes them, as a land's push leaves a live project's: rederiveAt)
  // (an archived project's store is a note, never re-derived: snapshot-standard 18, projects.cjs stores)
  const stores = under(root, () => P.homes().filter((h) => !P.archivedHome(h.home)).map((h) => { const w = P.layout(null, h.name); return w && !w.error && w.paths && typeof w.paths.components === 'string' && fs.existsSync(w.paths.components) ? w.paths.components : null; }).filter(Boolean));
  // (a child, as land.mjs runs check-specs: a require would make freeze an input of the derive, check-specs --inputs)
  let rederived = { written: [] };
  if (stores.length) {
    const env = { ...process.env, TOOLKIT_PROJECTS_ROOT: root };
    delete env.TOOLKIT_WORKTREE;
    // (what is left of the budget, less the commit after: past it, the re-derive's whole group is stopped and no root is
    // made, so none is returned half re-derived; check-specs is told the same end, so its write.cjs stops first)
    const left = deadline - COMMIT_MS - Date.now();
    if (left <= 0) throw new Error(`its contracts' re-derive ran over the freeze's ${FREEZE_BUDGET_S()} s budget before it began (no time left)`);
    env.TOOLKIT_REDERIVE_DEADLINE = String(Date.now() + left - 5000);
    // (its process group's id kept in the run folder while it runs, the shell that writes it becoming the child: a sweep
    // leaves the folder while that group runs, and check-specs stops when the folder is gone)
    const pgf = path.join(path.dirname(root), '.rederive-pgid');
    env.TOOLKIT_REDERIVE_RUN = path.dirname(root);
    const c = runGroup('/bin/sh', ['-c', 'printf \'{"pgid":%s}\' $$ > "$1"; shift; exec "$@"', 'sh', pgf, process.execPath, path.join(TOOLKIT, 'tools', 'snapshot', 'check-specs.cjs'), '--rederive-at', base, ...stores], { encoding: 'utf8', env, timeout: left, maxBuffer: 1 << 26 });
    fs.rmSync(pgf, { force: true });
    if (c.over) throw new Error(`its contracts' re-derive ran over the freeze's ${FREEZE_BUDGET_S()} s budget and was stopped, with every process it started`);
    if (c.signal) throw new Error(`its contracts' re-derive was stopped (${c.signal})`);
    try { rederived = JSON.parse(c.stdout); } catch { rederived = { why: (c.stderr || '').trim().split('\n').filter((l) => l.trim() && !/^\s/.test(l) && !/^(Node\.js v\d|\^|[{}])/.test(l)).pop() || `exit ${c.status}` }; }
    // (its why said with every folder under the root (a copy's own, `<repo>` for a multi-system `<repo>-<system>`, and
    // _repos/<label> for a repo routed outside it) masked, as `<a copy>`, punctuation after it kept, and the root's as
    // `<the frozen root>`: a copy's folder carries its label, and a private label is never printed in a land's line, PS5)
    if (rederived.why) rederived.why = require('./privacy.cjs').maskUnder(rederived.why, root);
    // (check-specs stopped its own write.cjs at the end it was given: as over its budget)
    if (rederived.over) throw new Error(`its contracts' re-derive ran over the freeze's ${FREEZE_BUDGET_S()} s budget and was stopped (${rederived.why})`);
  }
  // (round-trip's accepted readings, each home's round-trip/accepted.json (panel.mjs acceptedFile) as its commit holds
  // them, counted per home: the re-derive writes contract.json files alone (write.cjs), so they are never moved; one that
  // does not parse counted apart, never as kept; PS5)
  const { acceptedFile } = require('../component-contract/panel.mjs');
  const kept = { kept: 0, unread: 0 };
  for (const f of under(root, () => P.homes().map((h) => acceptedFile(h.home))).filter((x) => fs.existsSync(x))) {
    try { JSON.parse(fs.readFileSync(f, 'utf8')); kept.kept++; } catch { kept.unread++; }
  }
  const g = (...a) => { const r = spawnSync('git', ['-C', root, '-c', 'user.name=toolkit', '-c', 'user.email=toolkit@localhost', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { stdio: 'ignore' }); if (r.status !== 0) throw new Error(`the frozen root could not be made (git ${a[0]})`); };
  g('init', '-q', '-b', 'main'); g('add', '-A', '-f'); g('commit', '-q', '--allow-empty', '-m', `frozen reference copies ${plan.key}`);
  // (written last, whole: a root is made once this is there)
  const meta = { key: plan.key, base, commits: plan.commits, uncommitted: plan.uncommitted, unjudged: plan.unjudged, unfrozen, rederived, accepted: kept };
  const tmp = `${path.join(root, META)}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(meta)); fs.renameSync(tmp, path.join(root, META));
  return meta;
}
/* The base a freeze judges from: the run's own (gate-base.mjs checkBase, its one owner: the merge base with origin/main,
   TOOLKIT_CHECK_BASE in its place at main's own tip), else HEAD; a TOOLKIT_CHECK_BASE that judges nothing throws, so the freeze fails. */
const defaultBase = () => {
  const { base, bad } = require('./gate-base.mjs').checkBase(TOOLKIT, { mains: ['origin/main'] });
  if (bad) throw new Error(bad);
  return base || (git(TOOLKIT, 'rev-parse', 'HEAD').stdout || '').trim();
};
/* `f` with TOOLKIT_PROJECTS_ROOT at `r` and no TOOLKIT_WORKTREE, both put back after. */
function under(r, f) {
  const was = process.env.TOOLKIT_PROJECTS_ROOT, wt = process.env.TOOLKIT_WORKTREE;
  process.env.TOOLKIT_PROJECTS_ROOT = r; delete process.env.TOOLKIT_WORKTREE;
  try { return f(); } finally {
    if (was === undefined) delete process.env.TOOLKIT_PROJECTS_ROOT; else process.env.TOOLKIT_PROJECTS_ROOT = was;
    if (wt !== undefined) process.env.TOOLKIT_WORKTREE = wt;
  }
}
/* What a freeze over `base` would make, and its key, nothing written: { key, at, commits, uncommitted, unjudged }. */
function freezePlan(base = defaultBase()) {
  const P = require('../snapshot/projects.cjs');
  return under(process.env.TOOLKIT_PROJECTS_ROOT || P.root(), () => {
    // (an archived copy, snapshot-standard 18, is judged by no gate: neither frozen nor counted as unjudged)
    const homes = P.judgedHomes().filter((h) => !P.archivedHome(h.home)), held = new Set(homes.map((h) => h.name));
    const unjudged = P.homes().filter((h) => !P.archivedHome(h.home)).map((h) => h.name).filter((n) => !held.has(n));
    // (each label's repos at their commits: the root's name; a copy in no repo with a commit has none to freeze at: left
    // out, counted)
    const all = homes.map((h) => {
      const dir = path.dirname(h.home);
      const froms = under(h.root, () => { try { return reposOf(h.name).froms; } catch { return [dir]; } });
      const js = froms.map((f) => greenAt(f) || judgedAt(f) || committedAt(f));
      return { h, js, shas: js.map((j) => (j ? j.sha : null)) };
    });
    const at = all.filter((x) => x.shas.every(Boolean)), uncommitted = all.filter((x) => !x.shas.every(Boolean)).map((x) => x.h.name);
    // (each copy's first repo: the tag it was taken from, else when its commit was made, for the land line)
    const timeOf = (j) => Number((git(j.top, 'show', '-s', '--format=%ct', j.sha).stdout || '').trim()) * 1000 || null;
    // (the copies left out are in it too: the root's account of what it judges is then its key's)
    const key = sha1(JSON.stringify([base, at.map((x) => [x.h.name, x.h.root, x.shas]), uncommitted])).slice(0, 16);
    return { key, at, commits: at.map((x) => ({ label: x.h.name, sha: x.shas[0], tag: x.js[0].tag || null, def: x.js[0].tag ? x.js[0].def : null, behind: x.js[0].behind || 0, newer: !!x.js[0].newer, unread: x.js[0].unread || originUnread(x.js[0].top) || null, time: x.js[0].tag ? null : timeOf(x.js[0]) })), uncommitted, unjudged };
  });
}
/* When `pid`'s process started, as ps says it ('' where it is gone or ps cannot say): a pid a later process reuses has another. */
const startOf = (pid) => { try { return (spawnSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8' }).stdout || '').trim(); } catch { return ''; } };
const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
/* The run folders under judgedDir whose owner is gone removed: a freeze's (frozen-<pid>-…, its .owner file naming the
   owner and when it started: a pid a live process reuses is not the owner; any older than two days goes whoever holds the
   pid) and a judged run's (run-<pid>-…, judged-run.mjs: a step's ceiling SIGKILLs it before its exit handler); an origin
   read's scratch (run-<pid>-origin-…, greenAt) by its age alone, once older than twice the freeze's budget. A folder
   whose re-derive's process group (.rederive-pgid) still runs is left until it ends. A root the reusing freeze left (a
   key, its .roots, .making and the rest, before 2026-12-15) goes once two days old. */
function sweep(dir) {
  let names = []; try { names = fs.readdirSync(dir); } catch { return; }
  for (const e of names) {
    const p = path.join(dir, e), m = /^(?:frozen|run)-(\d+)-/.exec(e), frozen = e.startsWith('frozen-');
    try {
      // (an origin read's scratch, greenAt's: by its age alone, past twice a freeze's budget, whoever holds the pid)
      if (/^run-\d+-origin-/.test(e)) { if (Date.now() - fs.statSync(p).mtimeMs > 2 * FREEZE_BUDGET_S() * 1000) fs.rmSync(p, { recursive: true, force: true }); continue; }
      const g = frozen && readJSON(path.join(p, '.rederive-pgid'));
      if (g && alive(-g.pgid)) continue;
      const o = frozen && readJSON(path.join(p, '.owner')), began = o && o.start && m ? startOf(+m[1]) : '';
      const old = Date.now() - fs.statSync(p).mtimeMs > 2 * 86400000;
      if (m ? !alive(+m[1]) || (frozen && (old || (began && began !== o.start))) : old) fs.rmSync(p, { recursive: true, force: true });
    } catch { /* gone */ }
  }
}
/* Every run folder `owner` froze removed (a land's step and bin/check, once done with the root). */
function release(owner) {
  const dir = judgedDir();
  let names = [], bad = null; try { names = fs.readdirSync(dir); } catch { return; }
  // (each folder tried: one that cannot go, EBUSY or EPERM, never leaves the rest, and is thrown once they are done)
  for (const e of names) if (e.startsWith(`frozen-${owner}-`)) try { fs.rmSync(path.join(dir, e), { recursive: true, force: true }); } catch (x) { bad ||= x; }
  if (bad) throw bad;
}
function freeze(base = defaultBase(), owner = Number(process.env.TOOLKIT_FREEZE_OWNER) || process.pid) {
  const P = require('../snapshot/projects.cjs');
  const deadline = Date.now() + FREEZE_BUDGET_S() * 1000;
  const plan = freezePlan(base);
  const dir = judgedDir();
  fs.mkdirSync(dir, { recursive: true });
  sweep(dir);
  const pub = P.registeredRoots().filter((r) => P.publicRoot(r));
  const run = real(fs.mkdtempSync(path.join(dir, `frozen-${owner}-`))), root = path.join(run, 'copies');
  fs.writeFileSync(path.join(run, '.owner'), JSON.stringify({ pid: owner, start: startOf(owner) }));
  let meta;
  // (one this freeze could not finish is its own to remove: nothing half made is left to read)
  try {
    fs.mkdirSync(root);
    meta = makeFrozen(root, plan, under, base, deadline);
    fs.writeFileSync(`${root}.roots`, pub.map((r) => `${r}\n`).join(''));
  } catch (e) { fs.rmSync(run, { recursive: true, force: true }); throw e; }
  // (the projects no copy holds as this run reads them)
  return summaryOf(root, { ...meta, unjudged: plan.unjudged });
}
/* A made root's account, as freeze returns it. */
function summaryOf(root, m) {
  const unfrozen = [...(m.uncommitted || []), ...(m.unfrozen || [])], out = new Set(unfrozen);
  return { root, roots: `${root}.roots`, key: m.key, commits: (m.commits || []).filter((c) => !out.has(c.label)), unjudged: m.unjudged || [], unfrozen, rederived: m.rederived || { written: [] }, accepted: m.accepted || null };
}
/* The frozen root said in a line, as a land says it: each copy's commit, never a label (a private one is never printed in
   a land's line), with the project-green tag it was taken from and how far it lags its default branch, else its commit's
   age (PS5), round-trip's accepted readings kept as committed (how many homes hold them, how many do not parse: PS5),
   and how many projects no copy holds. */
const DAY = 24 * 3600 * 1000;
const takenAt = (c) => `${c.sha.slice(0, 8)}${c.tag ? ` (${c.tag}${c.behind ? `, ${c.behind} commit(s) behind ${c.def}` : ''}${c.newer ? ', newer on origin than this clone\'s tags' : ''}${c.unread ? `; origin not read, this clone's tags taken: ${c.unread}` : ''})` : c.time ? ` (no project-green tag: its commit, ${Math.max(0, Math.floor((Date.now() - c.time) / DAY))} day(s) old${c.unread ? `; origin not read: ${c.unread}` : ''})` : c.unread ? ` (origin not read: ${c.unread})` : ''}`;
const frozenLine = (f) => `reference copies judged at ${[...new Set(f.commits.map(takenAt))].join(', ') || 'none (none registered here)'}${f.unfrozen && f.unfrozen.length ? `; ${f.unfrozen.length} reference copy(ies) not frozen, no commit to take or none could be taken, not judged` : ''}${f.rederived && f.rederived.why ? `; their contracts not re-derived under the base (${f.rederived.why})` : f.rederived && f.rederived.written.length ? `; ${f.rederived.written.length} contract(s) re-derived under the base's derive` : ''}${f.accepted && (f.accepted.kept || f.accepted.unread) ? `; accepted readings kept in ${f.accepted.kept} home(s) as committed${f.accepted.unread ? `, ${f.accepted.unread} that does not parse` : ''}` : ''}${f.unjudged.length ? `; ${f.unjudged.length} project(s) with no reference copy not judged, held by their own gates` : ''}`;
/* Whether a frozen root judges every reference copy whole: null where it does, else why not (none frozen, some left
   out, or their contracts not re-derived), for bin/check's step to say as a skip. */
const frozenShort = (f) => [!f.commits.length && 'no reference copy is judged: none is registered here, or none could be frozen', f.unfrozen.length && `${f.unfrozen.length} reference copy(ies) not frozen, so not judged`, f.rederived.why && 'the copies\' contracts were not re-derived under the base, so they are judged as committed'].filter(Boolean).join('; ') || null;

module.exports = { sourcesOf, trialRoot, sweep, FREEZE_BUDGET_S, release, refuseProjectWrite, projectWriteRefusal, refuseLabelWrite, labelRefusal, standing, newRun, copy, specsApart, freeze, freezePlan, frozenLine, frozenShort, metaOf, summaryOf, judgedDir, committedAt, judgedAt, judgedNote, judgedRead, offDefault, real, inside, underTemp, DEFAULT_ROOT };

if (require.main === module) {
  const [cmd, label] = process.argv.slice(2);
  // (freeze: the root a land judges in on stdout, its line on stderr: bin/check's per-project steps and gates read it)
  // (TOOLKIT_JUDGED_KEY_FILE: the key it froze, `<owner pid> <key>` appended, so check-cache.mjs records a run under the
  // copies it judged, not the key it looked up by, which origin may have moved past in between; exitCode, not exit(), so a SIGINT or SIGTERM that came while it
  // ran reaches greenScratch's handler and is raised again: the loop turned once more, a signal handle keeping none open)
  if (cmd === 'freeze') {
    try {
      const f = label ? freeze(label) : freeze();
      if (process.env.TOOLKIT_JUDGED_KEY_FILE) fs.appendFileSync(process.env.TOOLKIT_JUDGED_KEY_FILE, `${Number(process.env.TOOLKIT_FREEZE_OWNER) || process.pid} ${f.key}\n`);
      console.error(frozenLine(f)); console.log(f.root); process.exitCode = 0;
    } catch (e) { console.error(e.message); process.exitCode = 2; }
    setTimeout(() => {}, 20);
    return;
  }
  // (release <owner pid>: every root that owner froze removed)
  if (cmd === 'release' && /^\d+$/.test(label || '')) { release(+label); process.exit(0); }
  // (judged <root>: what a made root judges, its line; exit 77 where it does not judge every copy whole, said why)
  if (cmd === 'judged' && label) {
    const m = metaOf(label);
    if (!m) { console.error(`no frozen reference copies at ${label}: it was never made, or not finished`); process.exit(2); }
    const f = summaryOf(label, m), why = frozenShort(f);
    console.log(frozenLine(f)); if (why) console.log(`skip: ${why}`);
    process.exit(why ? 77 : 0);
  }
  // (key [<base>]: the key of what a freeze over this tree would make, origin read as it reads it, nothing made:
  // check-cache.mjs keys a run by it)
  // (under TOOLKIT_JUDGED_ROOT, the key that root was made for: a land froze the copies first)
  if (cmd === 'key') {
    const given = process.env.TOOLKIT_JUDGED_ROOT;
    if (given) { const m = metaOf(given); if (!m) { console.error(`no frozen reference copies at ${given}`); process.exit(2); } console.log(m.key); process.exit(0); }
    try { console.log(freezePlan(label || defaultBase()).key); process.exit(0); } catch (e) { console.error(e.message); process.exit(2); }
  }
  if (cmd !== 'copy' || !label) { console.error('usage: node tools/shared/trial.cjs copy <label> | freeze [<base>] | release <owner pid> | judged <root> | key [<base>]'); process.exit(2); }
  try {
    const { root, dest } = copy(label);
    console.log(`copied ${label}'s tracked files to ${dest}`);
    console.log(`TOOLKIT_PROJECTS_ROOT=${root}`);
  } catch (e) { console.error(e.message); process.exit(2); }
}
