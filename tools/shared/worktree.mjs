#!/usr/bin/env node
/*
 * A session's own worktree of the toolkit, and the temporary ones a check runs in. Every session works in
 * .claude/worktrees/<work> on branch worktree-<work> (Claude Code's own layout, so `claude -w <work>` and the toolkit
 * agree), named for the work, not the session (user, 2026-11-20). A worktree starts from origin/main, never from
 * local commits nobody has landed. Ignored installs (node_modules, built binaries) are linked from the main checkout,
 * so a check in a worktree runs every step the main checkout runs instead of skipping the ones that need them.
 *
 *   node tools/shared/worktree.mjs <work>         create or find the worktree; prints its path
 *                                                  refused as a session's third front (fronts(), capRefusal())
 *   node tools/shared/worktree.mjs --prepare [<dir>] [--link-only]   give a worktree however made (a harness's too)
 *                                                  the installs; bin/check runs it; nothing in the main checkout
 *
 * The list of what to link is read from the main checkout each time (ignored node_modules folders and ignored
 * executables), so a new install needs no list kept by hand. A package folder whose lockfile differs from the main
 * checkout's is installed in the worktree instead (link()).
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
/* The main checkout: the first worktree git lists (the one holding the common .git). */
export const mainOf = (dir) => git(dir, 'worktree', 'list', '--porcelain').split('\n')[0].replace(/^worktree /, '');
export const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/* What a worktree lacks that the main checkout has: ignored node_modules folders and ignored executables. */
export function installs(main) {
  const out = git(main, '-c', 'core.quotePath=off', 'status', '--porcelain', '--ignored', '--untracked-files=normal');
  return out.split('\n').filter((l) => l.startsWith('!! ')).map((l) => l.slice(3).replace(/\/$/, ''))
    .filter((p) => !p.startsWith('.claude') && (path.basename(p) === 'node_modules' || (() => {
      try { const s = fs.statSync(path.join(main, p)); return s.isFile() && (s.mode & 0o111) !== 0; } catch { return false; }
    })()));
}
/* .gitignore's `node_modules/` matches a folder, not a link to one: the links are named in the common .git's
   info/exclude, shared by every worktree, or each worktree would show them as untracked and never read as clean. */
function exclude(main, paths) {
  const file = path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'info', 'exclude');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  // read and appended under one lock: two worktrees prepared at once would each append the same lines
  locked(`${file}.worktree-mjs.lock`, () => {
    let text = ''; try { text = fs.readFileSync(file, 'utf8'); } catch { /* none yet */ }
    const have = new Set(text.split('\n')), add = paths.map((p) => '/' + p).filter((l) => !have.has(l));
    if (!add.length) return;
    fs.appendFileSync(file, (text && !text.endsWith('\n') ? '\n' : '') + (have.has('# worktree links (tools/shared/worktree.mjs)') ? '' : '# worktree links (tools/shared/worktree.mjs)\n') + add.join('\n') + '\n');
  });
}
/* fn() while holding the folder `lock` (mkdir is atomic), waiting up to `wait` ms for another holder; a holder whose
   process is gone is taken over. Two checks in one worktree otherwise ran two installs in one folder. */
const INSTALL_MS = 600000;
export function locked(lock, fn, wait = INSTALL_MS + 60000) {
  const end = Date.now() + wait, nap = new Int32Array(new SharedArrayBuffer(4));
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch (e) { if (e.code !== 'EEXIST') throw e; }
    const pid = Number(read(path.join(lock, 'pid')));
    let alive = true; if (pid) try { process.kill(pid, 0); } catch (e) { alive = e.code === 'EPERM'; }
    else try { alive = Date.now() - fs.statSync(lock).mtimeMs < 10000; } catch { continue; } // made, its pid never written
    if (!alive) { fs.rmSync(lock, { recursive: true, force: true }); continue; }
    if (Date.now() > end) throw new Error(`${lock} is held by process ${pid || '(starting)'}`);
    Atomics.wait(nap, 0, 0, 200);
  }
  try { fs.writeFileSync(path.join(lock, 'pid'), String(process.pid)); return fn(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}
/* A package folder's lockfile, and how a worktree whose lockfile is not the main checkout's installs from it. */
const LOCKS = [['pnpm-lock.yaml', 'pnpm', ['install', '--frozen-lockfile']], ['package-lock.json', 'npm', ['ci']]];
const STAMP = '.worktree-lock'; // in an install link() made: the lockfile it was made from, so a later call knows it as its own
/* The lockfile text a node_modules folder was installed from, as the install itself keeps it (pnpm's own copy, else our
   stamp); null when it says none (npm, by hand). */
const installedFrom = (nm) => read(path.join(nm, '.pnpm', 'lock.yaml')) ?? read(path.join(nm, STAMP));
const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
const lstat = (p) => { try { return fs.lstatSync(p); } catch { return null; } };
function runInstall(cwd, cmd, args) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: INSTALL_MS });
  if (r.error?.code === 'ETIMEDOUT') throw new Error(`${cmd} ${args.join(' ')} took over ${INSTALL_MS / 60000} minutes: stopped`);
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed: ${String(r.stderr || r.stdout || r.error?.message || '').trim().split('\n').slice(-3).join(' ')}`);
}
/* Give the worktree `dir` the main checkout's ignored installs. A node_modules folder is linked to the main checkout's
   while the folder's lockfile is the same in both and is the one the main checkout's was installed from (one that does
   not say what it was installed from is taken at its lockfile); otherwise the link (never its target)
   is removed and the folder installed from the worktree's own lockfile, so a branch that changes its dependencies is
   checked against them and never installs into the main checkout's folder. Idempotent: a matching link, or an install
   stamped with the current lockfile, is left; an install made by hand (no stamp) is never touched. Never acts on the
   main checkout itself. With `install` null (bin/check --no-fix, a temporary tree of one commit) nothing is installed:
   a folder whose lockfile differs is linked to the main checkout's as it stands, and said. A failed install leaves no
   folder behind. The whole pass holds a lock in the worktree's own git folder. Returns one line per install made,
   failed or skipped. */
export function link(main, dir, install = runInstall, own = false) {
  if (fs.realpathSync(main) === fs.realpathSync(dir)) return [];
  restore(main);
  // (`own`: the folders the main checkout installs, each installed from the tree's own lockfile, never linked)
  const list = installs(main);
  exclude(main, list);
  return locked(path.join(git(dir, 'rev-parse', '--path-format=absolute', '--git-dir'), 'worktree-mjs-link.lock'), () => pass(main, dir, list, install, own));
}
/* (`own`: every node_modules installed from the tree's own lockfile, never linked to the main checkout's, for a tree
   that must not follow the main checkout's later installs: a project's pinned toolkit, project-check/pin.mjs) */
function pass(main, dir, list, install, own) {
  const said = [];
  for (const p of list) {
    const to = path.join(dir, p), from = path.join(main, p);
    let st = lstat(to);
    if (!fs.existsSync(path.dirname(to))) continue; // the branch has no such folder: nothing to serve
    if (path.basename(p) !== 'node_modules') { if (!st) fs.symlinkSync(from, to); continue; }
    const pkg = path.dirname(p), lockOf = (root) => LOCKS.find(([f]) => read(path.join(root, pkg, f)) !== null);
    // no package here, the branch or main before it having deleted it: the folder is there for its other files or our link
    if (read(path.join(dir, pkg, 'package.json')) === null) { if (st?.isSymbolicLink()) fs.unlinkSync(to); continue; }
    const lock = lockOf(dir) || (own ? undefined : lockOf(main));
    const file = lock ? lock[0] : 'package.json', ours = read(path.join(dir, pkg, file));
    // (an install of ours killed half way, this pass holding the lock: never taken for one made by hand)
    const began = path.join(git(dir, 'rev-parse', '--path-format=absolute', '--git-dir'), `installing-${encodeURIComponent(p)}`);
    if (fs.existsSync(began)) { if (st && !st.isSymbolicLink()) { fs.rmSync(to, { recursive: true, force: true }); st = null; } fs.rmSync(began); }
    const real = st && !st.isSymbolicLink(), stamp = real ? read(path.join(to, STAMP)) : null;
    const held = lock ? installedFrom(from) : null, stale = held !== null && held !== ours;
    const than = stale && ours === read(path.join(main, pkg, file)) ? "the one the main checkout's packages were installed from" : "the main checkout's";
    if (!own && ours !== null && ours === read(path.join(main, pkg, file)) && !stale) {
      if (real && stamp !== null) fs.rmSync(to, { recursive: true, force: true }); // our install from another lockfile
      if (!lstat(to)) fs.symlinkSync(from, to);
      continue;
    }
    if (real && (stamp === null || stamp === ours)) continue; // installed by hand, or already from this lockfile
    if (!install) { if (!st) fs.symlinkSync(from, to); if (!real) said.push(`${pkg}: its ${file} differs from ${than}: linked to the main checkout's all the same (no install here)`); continue; }
    if (st?.isSymbolicLink()) fs.unlinkSync(to); // the link only: the main checkout's folder is never written
    if (own && ours === null) continue; // (a folder the tree does not install, no lockfile there: nothing to give it)
    if (!lock || ours === null) { said.push(`${pkg}: its ${file} differs from the main checkout's and it has no lockfile to install from: left without node_modules`); continue; }
    try {
      fs.writeFileSync(began, '');
      install(path.join(dir, pkg), lock[1], lock[2]);
      fs.mkdirSync(to, { recursive: true });
      fs.writeFileSync(path.join(to, STAMP), ours);
      fs.rmSync(began);
      said.push(`${pkg}: its ${file} differs from ${than}: installed (${lock[1]} ${lock[2].join(' ')})`);
    } catch (e) {
      // what was there before was a link (removed above), nothing, or our own stamped install: the half-made folder goes,
      // or the next pass would read it, unstamped, as an install made by hand and leave it for good
      if (!lstat(to)?.isSymbolicLink()) fs.rmSync(to, { recursive: true, force: true });
      fs.rmSync(began, { force: true });
      said.push(`${pkg}: ${e.message}: left without node_modules`);
    }
  }
  return said;
}

/* The lines of link() that say a package folder was left with nothing installed: a tree with one is not a tree to judge
   anything on (pin.mjs refuses the copy, land.mjs leaves the branch queued). */
export const unserved = (said) => said.filter((l) => /left without node_modules$/.test(l));

/* The main checkout's own packages, brought to its lockfiles: each folder it has installed from another lockfile, or that
   does not say which, is installed again (every worktree with that lockfile links to it). A folder never installed here
   stays so. The old packages stand aside in the git folder meanwhile and come back if the install fails, or at the next
   link() or install if this process is killed. Returns one line per install made or failed, the command to run in a failed one; it never
   throws, main having moved already. What reads these packages in the seconds an install takes (another worktree's
   suite) finds none and fails: run it again. */
export function installMoved(main, install = runInstall) {
  const said = [];
  try { restore(main); } catch (e) { said.push(`packages a killed install left aside could not be put back in the main checkout: ${e.message}`); }
  for (const p of installs(main).filter((x) => path.basename(x) === 'node_modules')) {
    const pkg = path.dirname(p), lock = LOCKS.find(([f]) => read(path.join(main, pkg, f)) !== null), at = path.join(main, p);
    const text = lock && read(path.join(main, pkg, lock[0])), old = path.join(aside(main), `${process.pid}-${encodeURIComponent(p)}`);
    if (!lock || lstat(at).isSymbolicLink() || installedFrom(at) === text) continue;
    const cmd = `${lock[1]} ${lock[2].join(' ')}`, stamp = (t) => { if (read(path.join(at, '.pnpm', 'lock.yaml')) === null) fs.writeFileSync(path.join(at, STAMP), t); };
    try {
      fs.mkdirSync(aside(main), { recursive: true });
      fs.renameSync(at, old);
      // (packages that did not say what they came from are now known not to be the lockfile's: an empty stamp says so)
      try { install(path.join(main, pkg), lock[1], lock[2]); fs.mkdirSync(at, { recursive: true }); stamp(text); } catch (e) { fs.rmSync(at, { recursive: true, force: true }); fs.renameSync(old, at); if (installedFrom(at) === null) stamp(''); throw e; }
      fs.rmSync(old, { recursive: true, force: true });
      said.push(`${pkg}: its packages were not its ${lock[0]}'s: installed in the main checkout (${cmd})`);
    } catch (e) { said.push(`${pkg}: the main checkout's packages are not its ${lock[0]}'s (${e.message}): run ${cmd} in ${path.join(main, pkg)}`); }
  }
  return said;
}
const aside = (main) => path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'packages-before');
/* What an installMoved killed half way left aside: put back, unless the new install had finished. */
function restore(main) {
  const dir = aside(main);
  const left = () => { try { return fs.readdirSync(dir).filter((n) => !pidAlive(+n.split('-')[0])); } catch { return []; } };
  if (!left().length) return;
  locked(`${dir}.lock`, () => {
    for (const n of left()) {
      const at = path.join(main, decodeURIComponent(n.slice(n.indexOf('-') + 1))), old = path.join(dir, n), from = installedFrom(at);
      if (from !== null && LOCKS.some(([f]) => read(path.join(path.dirname(at), f)) === from)) { fs.rmSync(old, { recursive: true, force: true }); continue; }
      fs.rmSync(at, { recursive: true, force: true });
      if (fs.existsSync(path.dirname(at))) fs.renameSync(old, at); else fs.rmSync(old, { recursive: true, force: true });
    }
  });
}

/* The worktree for this work: found if it exists, else made from origin/main (fetched first). */
export function ensure(anyDir, work, base = 'origin/main') {
  const main = mainOf(anyDir), name = slug(work);
  if (!name) throw new Error('a worktree needs a short name for the work, e.g. check-cache');
  const dir = path.join(main, '.claude', 'worktrees', name);
  if (fs.existsSync(path.join(dir, '.git'))) return dir;
  // a folder deleted by hand, or parked, leaves git thinking the branch is still checked out there
  try { git(main, 'worktree', 'prune'); } catch { /* nothing to prune */ }
  try { git(main, 'fetch', '-q', 'origin'); } catch { /* offline: the last fetched origin/main */ }
  const branch = `worktree-${name}`;
  const has = (() => { try { git(main, 'rev-parse', '-q', '--verify', `refs/heads/${branch}`); return true; } catch { return false; } })();
  git(main, 'worktree', 'add', '-q', ...(has ? [dir, branch] : ['-b', branch, dir, base]));
  for (const l of link(main, dir)) console.error(l);
  return dir;
}
/* The branch's commits origin/main does not hold by content (git cherry, so a commit bin/land cherry-picked under a new
   SHA counts as held), oldest first; merge commits left out. null when the commit is gone (branch deleted, gc). Two git
   calls whatever the count: the cherry, then one log for every commit's parents. */
export function fresh(dir, sha, opts) { return freshCommits(dir, sha, opts)?.map((c) => c.sha) ?? null; }
/* fresh's commits with their author time in ms: [{ sha, at }]. `deadline` (ms since the epoch) caps every git call at
   3 s and at the time left, and a call past it throws, read as the commit gone (null). */
function freshCommits(dir, sha, { deadline } = {}) {
  const run = (...a) => {
    if (deadline === undefined) return git(dir, ...a);
    const left = Math.min(3000, deadline - Date.now());
    if (left < 1) throw new Error('past the deadline');
    return execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', timeout: left, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  };
  let plus; try { plus = run('cherry', 'origin/main', sha).split('\n').filter((l) => l.startsWith('+ ')).map((l) => l.slice(2)); } catch { return null; }
  if (!plus.length) return [];
  let log; try { log = run('log', '--no-walk=unsorted', '--format=%H %at %P', ...plus); } catch { return null; }
  const by = new Map(log.split('\n').map((l) => l.split(' ')).map(([h, at, ...p]) => [h, { sha: h, at: 1000 * Number(at), merge: p.length > 1 }]));
  return plus.map((c) => by.get(c)).filter((c) => c && !c.merge).map(({ sha: s, at }) => ({ sha: s, at }));
}
/* The record of which worktrees each session made or reopened: { session: [name, ...] }, in the common .git. */
const sessionsFile = (main) => path.join(execFileSync('git', ['-C', main, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'pipe'] }).trim(), 'worktree-sessions.json');
const made = (main) => { try { return JSON.parse(fs.readFileSync(sessionsFile(main), 'utf8')); } catch { return {}; } };

/* The fronts cap: at most two fronts run at once (ruled 2026-12-04, after four side fronts stalled the main one). A front
   is a worktree `session` made (the record above: the repo keeps no other owner) whose branch holds commits origin/main
   lacks by content, unless a line of the session's `plan` names it, then says "parked": parked work waits for a later stage. A
   worktree with nothing committed yet, or all of it landed, is no front. `first` is when its own work began: the author
   time of its oldest such commit no older worktree also holds, or null, so a worktree made to read another front's code
   is not that front's age (report d14b6029). */
export function fronts(main, session, plan = '', { deadline } = {}) {
  // the name, then "parked" later on its line, not undone ("not", "no longer", "unparked")
  const parked = (name) => new RegExp(`(^|[^\\w-])${name}(?![\\w-]).*?(?<!\\bnot |\\bno longer |\\bun)\\bparked\\b`, 'im').test(plan);
  return (made(main)[session] || []).filter((name) => fs.existsSync(path.join(main, '.claude', 'worktrees', name, '.git')) && !parked(name))
    .map((name) => { const c = freshCommits(main, `refs/heads/worktree-${name}`, { deadline }) || []; return { name, ahead: c.length, first: ownFirst(main, name, c, { deadline }) }; })
    .filter((f) => f.ahead > 0);
}
function ownFirst(main, name, commits, { deadline } = {}) {
  if (!commits.length) return null;
  const root = path.join(main, '.claude', 'worktrees'), born = (n) => { try { return fs.statSync(path.join(root, n)).birthtimeMs; } catch { return Infinity; } };
  const mine = born(name), older = fs.readdirSync(root).filter((n) => n !== name && born(n) < mine && fs.existsSync(path.join(root, n, '.git')));
  if (!older.length) return commits[0].at;
  const timeout = deadline === undefined ? 3000 : Math.min(3000, deadline - Date.now());
  if (timeout < 1) return null;
  // (a folder whose branch is named otherwise names no ref here: --ignore-missing passes it over)
  let own; try { own = new Set(execFileSync('git', ['-C', main, 'rev-list', '--ignore-missing', `refs/heads/worktree-${name}`, '--not', 'origin/main', ...older.map((n) => `refs/heads/worktree-${n}`)], { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'ignore'] }).split('\n')); } catch { return null; }
  return commits.find((c) => own.has(c.sha))?.at ?? null;
}
/* Why `name` may not start as a third front, or null. A line `Deviation (<today>): <why>` in the plan lets it through for
   that day only, so one old line never lifts the cap for good. Reopening an open front is never refused. */
export function capRefusal(main, session, name, plan, today, planFile) {
  const open = fronts(main, session, plan);
  if (open.length < 2 || open.some((f) => f.name === name)) return null;
  if (new RegExp(`^\\W*Deviation \\(${today}\\):\\s*\\S`, 'm').test(plan)) return null;
  return `${name} would be a third front; open: ${open.map((f) => `${f.name} (${f.ahead} commit${f.ahead === 1 ? '' : 's'})`).join(', ')}. `
    + `Land or remove one (bin/land; git worktree remove), mark it parked on its line in the plan, or add "Deviation (${today}): <why>" to ${planFile}`;
}
/* The running sessions, other than `me`, that made or reopened the worktree `name`: two sessions in one folder is the
   shared-tree trouble worktrees are for (2026-11-20). A session no longer running claims nothing. */
export async function claimedBy(main, name, me) {
  const all = made(main);
  const { sessionName } = await import('./lock.mjs');
  return Object.entries(all).filter(([id, names]) => id !== me && names.includes(name)).map(([id]) => sessionName(id, process.env.TOOLKIT_SESSIONS_DIR || undefined)).filter((n) => !n.endsWith('(not running)'));
}
/* Which worktrees a session made, so the gate can name them when the session comes back to the main checkout. */
export function remember(main, session, name) {
  if (!session) return;
  const file = sessionsFile(main), all = made(main);
  all[session] = [...new Set([...(all[session] || []), name])];
  const tmp = `${file}.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(all)); fs.renameSync(tmp, file);
}

/* The worktree holding `dir`, given the installs, however it was made: `git worktree add` by hand or by an agent harness
   (.claude/worktrees/agent-*) never ran ensure(), and a check there skipped or failed every step that needs a package
   (2026-12-03, three times). In the main checkout, nothing. */
export function prepare(dir, install) {
  const top = git(dir, 'rev-parse', '--show-toplevel');
  const own = git(top, 'rev-parse', '--path-format=absolute', '--git-dir'), common = git(top, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  if (own === common) return [];
  return link(mainOf(top), top, install);
}

/* A clean, detached worktree of one commit, for a check that must read exactly that commit. */
/* The temporary trees (temp()) a killed run left: `.at-<rev>-<pid>-<ms>` under .claude/worktrees whose pid is gone and
   that are older than a step's ceiling (30 min, check-parallel.mjs). A step killed at its ceiling never reaches its
   remove() (2026-12-11 review: project-red.mjs's tree of main's toolkit), and nothing else named them. A pid still
   alive, or a tree younger than the ceiling, is kept: a recycled pid keeps one a while longer, never removes a live one.
   Each removed is returned. */
export const TEMP_STALE_MS = 30 * 60 * 1000;
export function sweepTemp(main, now = Date.now(), alive = pidAlive) {
  const root = path.join(main, '.claude', 'worktrees'), gone = [];
  let names = []; try { names = fs.readdirSync(root); } catch { return gone; }
  for (const f of names) {
    const m = /^\.at-[0-9a-f]+-(\d+)-(\d+)$/.exec(f);
    if (!m || now - +m[2] < TEMP_STALE_MS || alive(+m[1])) continue;
    const dir = path.join(root, f);
    try { git(main, 'worktree', 'remove', '--force', dir); } catch { fs.rmSync(dir, { recursive: true, force: true }); }
    gone.push(dir);
  }
  if (gone.length) try { git(main, 'worktree', 'prune'); } catch { /* the next prune */ }
  return gone;
}
export function pidAlive(pid) { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }
export function temp(anyDir, rev) {
  const main = mainOf(anyDir);
  sweepTemp(main); // each new one clears what killed runs left
  // under the checkout's own .claude/worktrees, where a full check was proved to run every step (2026-11-20)
  // (named by the commit's sha, never the rev as given: `origin/main` made a folder `.at-origin` holding the worktree, left
  // behind by its removal, and one sweepTemp's name never matched)
  const sha = git(main, 'rev-parse', '--verify', `${rev}^{commit}`);
  const dir = path.join(main, '.claude', 'worktrees', `.at-${sha.slice(0, 8)}-${process.pid}-${Date.now()}`);
  git(main, 'worktree', 'add', '-q', '--detach', dir, rev);
  for (const l of link(main, dir, null)) console.error(`worktree: ${l}`); // installs nothing: made afresh for each check
  return { dir, remove: () => { try { git(main, 'worktree', 'remove', '--force', dir); } catch { fs.rmSync(dir, { recursive: true, force: true }); try { git(main, 'worktree', 'prune'); } catch { /* next prune */ } } } };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const work = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (process.argv.includes('--prepare')) {
    try { for (const l of prepare(work || process.cwd(), process.argv.includes('--link-only') ? null : undefined)) console.log(`worktree: ${l}`); } catch (e) { console.error(`worktree: the installs could not be prepared: ${String(e.stderr || e.message).trim()}`); }
    process.exit(0);
  }
  if (!work) { console.error('usage: worktree.mjs <work> [--join] | --prepare [<dir>] [--link-only]   (a short name for the work, e.g. check-cache; --join shares a worktree a running session holds; --prepare links or installs the packages a worktree lacks, --link-only never installs)'); process.exit(2); }
  // `bin/worktree list` made a worktree called list, found hours later (2026-12-22)
  if (/^(add|list|lock|move|prune|remove|repair|unlock)$/.test(slug(work))) { console.error(`worktree: ${work} is a git command, not a name for work: git worktree ${slug(work)}`); process.exit(2); }
  try {
    const from = process.cwd().startsWith(TOOLKIT) ? process.cwd() : TOOLKIT, main = mainOf(from), me = process.env.CLAUDE_CODE_SESSION_ID;
    const others = await claimedBy(main, slug(work), me);
    if (others.length && !process.argv.includes('--join')) { console.error(`${slug(work)} is in use by ${others.join(', ')}: pick another name for this work, or ask that session (--join shares the folder anyway)`); process.exit(1); }
    if (me) {
      const { planPath } = await import('../claude-hooks/state-dir.mjs'), plan = planPath(me);
      let text = ''; try { text = fs.readFileSync(plan, 'utf8'); } catch { /* no plan: nothing parked, no Deviation */ }
      const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const no = capRefusal(main, me, slug(work), text, today, plan);
      if (no) { console.error(no); process.exit(1); }
    }
    const dir = ensure(from, work); remember(main, me, slug(work)); console.log(dir);
  } catch (e) { console.error(String(e.stderr || e.message).trim()); process.exit(1); }
}
