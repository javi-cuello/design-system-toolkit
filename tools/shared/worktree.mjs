#!/usr/bin/env node
/*
 * A session's own worktree of the toolkit, and the temporary ones a check runs in. Every session works in
 * .claude/worktrees/<work> on branch worktree-<work> (Claude Code's own layout, so `claude -w <work>` and the toolkit
 * agree), named for the work, not the session (user, 2026-11-20). A worktree starts from origin/main, never from
 * local commits nobody has landed. Ignored installs (node_modules, built binaries) are linked from the main checkout,
 * so a check in a worktree runs every step the main checkout runs instead of skipping the ones that need them.
 *
 *   node tools/shared/worktree.mjs <work>         create or find the worktree; prints its path
 *                                                  refused as a session's third front, or while a front of it
 *                                                  holds over UNLANDED_MAX commits (capRefusal(), overFronts())
 *   node tools/shared/worktree.mjs <work> --repo <project's folder>   the same in another repo, from its origin's default
 *                                                  branch (report 077064cd: made by hand, with none of this)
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
import { deviates, shown, section, outcomeLines } from '../claude-hooks/stages.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
import { gitIn as git } from './quiet-git.cjs';
/* The main checkout: the first worktree git lists (the one holding the common .git). */
export const mainOf = (dir) => git(dir, 'worktree', 'list', '--porcelain').split('\n')[0].replace(/^worktree /, '');
export const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/* What a worktree lacks that the main checkout has: ignored node_modules folders and ignored executables. */
export function installs(main) {
  const out = git(main, 'status', '--porcelain', '-z', '--ignored', '--untracked-files=normal');
  return out.split('\0').filter((l) => l.startsWith('!! ')).map((l) => l.slice(3).replace(/\/$/, ''))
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
export function link(main, dir, install = runInstall, own = false, place = fs.symlinkSync) {
  if (fs.realpathSync(main) === fs.realpathSync(dir)) return [];
  restore(main);
  // (`own`: the folders the main checkout installs, each installed from the tree's own lockfile, never linked)
  const list = installs(main);
  if (place === fs.symlinkSync) exclude(main, list);
  return locked(path.join(git(dir, 'rev-parse', '--path-format=absolute', '--git-dir'), 'worktree-mjs-link.lock'), () => pass(main, dir, list, install, own, place));
}
/* link()'s `place` for a tree whose builds are another's to write (land-projects.mjs rederive): a copy, sharing the disk's blocks
   where it can, and never a link by full path, so nothing a build writes there reaches the main checkout. */
export const copied = (from, to) => fs.cpSync(fs.realpathSync(from), to, { recursive: true, verbatimSymlinks: true, mode: fs.constants.COPYFILE_FICLONE,
  filter: (f) => !(lstat(f).isSymbolicLink() && path.isAbsolute(fs.readlinkSync(f))) });
/* (`own`: every node_modules installed from the tree's own lockfile, never linked to the main checkout's, for a tree
   that must not follow the main checkout's later installs: a project's pinned toolkit, project-check/pin.mjs) */
function pass(main, dir, list, install, own, place) {
  const said = [];
  for (const p of list) {
    const to = path.join(dir, p), from = path.join(main, p);
    let st = lstat(to);
    if (!fs.existsSync(path.dirname(to))) continue; // the branch has no such folder: nothing to serve
    if (path.basename(p) !== 'node_modules') { if (!st) place(from, to); continue; }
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
      if (!lstat(to)) place(from, to);
      continue;
    }
    if (real && (stamp === null || stamp === ours)) continue; // installed by hand, or already from this lockfile
    if (!install) { if (!st) place(from, to); if (!real) said.push(`${pkg}: its ${file} differs from ${than}: linked to the main checkout's all the same (no install here)`); continue; }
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
export function fresh(dir, sha) {
  let plus; try { plus = git(dir, 'cherry', 'origin/main', sha).split('\n').filter((l) => l.startsWith('+ ')).map((l) => l.slice(2)); } catch { return null; }
  if (!plus.length) return [];
  try { const single = new Set(git(dir, 'log', '--no-walk=unsorted', '--no-merges', '--format=%H', ...plus).split('\n')); return plus.filter((c) => single.has(c)); } catch { return null; }
}
/* The record of which worktrees each session made or reopened: { session: [name, ...] }, in the common .git. */
const sessionsFile = (main) => path.join(execFileSync('git', ['-C', main, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'pipe'] }).trim(), 'worktree-sessions.json');
const made = (main) => { try { return madeOr(main); } catch { return {}; } };
/* The same, saying so when a record is there and cannot be read (phase-checkout.mjs: no owner is guessed from it). */
export const madeOr = (main) => { const f = sessionsFile(main); try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw new Error(`which session made each worktree, ${f}: ${e.message.split('\n')[0]}`); } };

/* What `session` holds that origin/main lacks, for each worktree of its record that `pick` takes: { name, branch, ahead,
   own, first, base }, or { name, unread } with why git did not say.
   A commit is known by its author time and subject, which a rebase and a cherry-pick keep. ahead: those of the branch
   origin/main has none of. own: the ones of them a branch of this session made, by that branch's own log (git log -g
   holds a line per commit made there, and other lines for a merge, a rebase or a cherry-pick). What no log says is
   nobody's: it is never given to the session that happens to hold it.
   first: the author time of the oldest made in this worktree, or null, so one made to read another front's code is not
   that front's age (report d14b6029). base: how many no such log says, where the branch begins on one, so it cannot land
   before them (report a550033b: one was told to); 0 where it has none, or merged them in later, which its own land carries.
   A worktree's work is on the branch its folder is on and on the one it was made on: the fuller answers for it, so
   moving the folder to a new branch, or a rebase under way, hides nothing. */
function held(main, session, { pick, deadline } = {}) {
  const run = (...a) => {
    const left = deadline === undefined ? 30_000 : Math.min(3000, deadline - Date.now());
    if (left < 1) throw new Error('out of time');
    const out = execFileSync('git', ['-C', main, ...a], { encoding: 'utf8', timeout: left, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return out ? out.split('\n') : [];
  };
  const why = (s) => (deadline !== undefined && Date.now() >= deadline ? 'out of time' : s);
  const record = made(main), names = (record[session] || []).filter((n) => !pick || pick(n));
  if (!names.length) return [];
  const root = path.join(fs.realpathSync(main), '.claude', 'worktrees'), makers = new Map();
  let trees, refs, mine;
  const refsOf = (name) => [...new Set([trees.get(path.join(root, name)), `refs/heads/worktree-${name}`])].filter((r) => r && (refs.has(r) || !r.startsWith('refs/')));
  try {
    trees = new Map(run('worktree', 'list', '--porcelain').join('\n').split('\n\n').map((w) => [/^worktree (.*)$/m.exec(w)?.[1], /^branch (.*)$/m.exec(w)?.[1] || /^HEAD (.*)$/m.exec(w)?.[1]]));
    refs = new Set(run('for-each-ref', '--format=%(refname)', 'refs/heads'));
    mine = new Set((record[session] || []).flatMap(refsOf));
    const logged = [...mine].filter((r) => refs.has(r));
    // a commit → the branches of this session it was made on
    if (logged.length) for (const l of run('log', '-g', '--format=%gD%x00%gs%x00%at %s', ...logged, '--')) {
      const [at, did, key] = l.split('\0');
      if (/^commit(?: \((?:initial|amend)\))?:/.test(did)) makers.set(key, (makers.get(key) || new Set()).add(at.slice(0, at.lastIndexOf('@{'))));
    }
  } catch { return names.map((name) => ({ name, unread: why('git did not list its worktrees or their branch logs') })); }
  const read = (name, ref) => {
    const all = run('log', '--reverse', '--topo-order', '--format=%H%x00%P%x00%at %s', `origin/main..${ref}`, '--').map((l) => l.split('\0')).map(([sha, up, key]) => ({ sha, up: up.split(' '), key }));
    // (all of main's since the oldest of them was written: a branch main was merged into holds the landed copy too)
    const landed = new Set(all.length ? run('log', '--format=%at %s', `--since=${Math.min(...all.map((c) => parseInt(c.key, 10)))}`, 'origin/main', '--') : []);
    const lacks = all.filter((c) => !c.up[1] && !landed.has(c.key)), own = lacks.filter((c) => makers.has(c.key)).length;
    // (begins on: the oldest commit of its own line, first parent by first parent, so a merged branch's are left out)
    const at = new Map(all.map((c) => [c.sha, c])); let start;
    for (let c = all.at(-1); c; c = at.get(c.up[0])) if (lacks.includes(c)) start = c;
    const here = refsOf(name), first = lacks.filter((c) => here.some((r) => makers.get(c.key)?.has(r))).map((c) => parseInt(c.key, 10));
    return { name, branch: /^refs\/heads\/(.*)/.exec(ref)?.[1] || null, ahead: lacks.length, own, first: first.length ? 1000 * Math.min(...first) : null, base: start && !makers.has(start.key) ? lacks.length - own : 0 };
  };
  // (the ones with the most commits made first: a budget that runs out has then met the pile)
  const count = (name) => [...makers.values()].filter((on) => refsOf(name).some((r) => on.has(r))).length, size = new Map(names.map((n) => [n, count(n)]));
  return names.sort((a, b) => size.get(b) - size.get(a)).flatMap((name) => {
    try { return refsOf(name).map((ref) => read(name, ref)).sort((a, b) => b.own - a.own || b.ahead - a.ahead).slice(0, 1); } catch { return { name, unread: why('git cannot compare it with origin/main') }; }
  });
}
const folderOf = (main, name) => fs.existsSync(path.join(main, '.claude', 'worktrees', name, '.git'));

/* The fronts cap: at most two fronts run at once (ruled 2026-12-04, after four side fronts stalled the main one). A front
   is a worktree `session` made (the record above: the repo keeps no other owner), its folder there, whose branch holds
   commits origin/main lacks (held()), unless a line of the session's `plan` names it, then says "parked": parked
   work waits for a later stage. A worktree with nothing committed yet, or all of it landed, is no front. One git did not
   read, or not before `deadline`, is said, `unread`, never left out. */
export function fronts(main, session, plan = '', { deadline } = {}) {
  // the name, then "parked" later on its line, not undone ("not", "no longer", "unparked")
  const parked = (name) => new RegExp(`(^|[^\\w-])${name}(?![\\w-]).*?(?<!\\bnot |\\bno longer |\\bun)\\bparked\\b`, 'im').test(shown(plan));
  return held(main, session, { pick: (name) => folderOf(main, name) && !parked(name), deadline }).filter((f) => f.unread || f.ahead > 0);
}
/* The most commits a branch may hold that main lacks: over it a hook refuses the move that adds one (.githooks/reference-transaction
   reads the number from this line), and its session starts nothing new. Over 585 land tries in the 14 days before 2026-12-25,
   26 to 29% of those of up to 10 commits did not land, against 61 to 66% of larger ones. */
export const UNLANDED_MAX = 10; // chosen (2026-12-25): the person ruled a hard limit, and past ten commits a land is twice as likely to fail
/* The branches of `session` over UNLANDED_MAX commits of its own (held()), fullest first. Its folder removed, a branch
   still counts: only a land, or the branch deleted, ends it. No line in a plan lifts it, "parked" and a Deviation included
   (report bdaeed5f: a branch held 398 with each of those passes written). One git did not read refuses nothing; the Stop
   hook says it while its folder is there and no line parks it (loose-ends.mjs slowness). */
export const overFronts = (main, session) => held(main, session).filter((f) => f.own > UNLANDED_MAX).sort((a, b) => b.own - a.own);
/* How a front lands: whole, or, begun on commits made elsewhere, what main can take without them. */
export const landWay = ({ branch, base }) => (base ? `it holds ${base} commit${base === 1 ? '' : 's'} that main lacks and no branch log of this session made, so land what main can take without them, or all of it where they are its own` : `land it (bin/land${branch ? ` ${branch}` : ' from its folder'})`);
export const overSaid = (f) => `Front ${f.name} holds ${f.own} commits of its own main lacks, over ${UNLANDED_MAX} (§D 28): no new building agent, workflow or worktree until it lands. `
  + `The way out: ${landWay(f)}${f.base ? '' : `, or its first part alone (git branch ${f.name}-1 <commit>, then bin/land ${f.name}-1)`}. Edits, reviews and fixups of its commits go on, a new commit does not.`;
/* Why `name` may not start as a third front, or null. A line `Deviation (<today>): <why>` in the plan lets it through for
   that day only, so one old line never lifts the cap for good. Reopening an open front is never refused. */
/* W1.13 (the wow plan, How work goes step 2): no tree until the piece's end is written, read from the session plan's Goal
   (stages.mjs section): an outcome: line, a check: line (the check that shows it), a looked: line whose three parts (old
   code, trials, outside) each give a place or "none", and a mark: line naming a mark the plan's own measure prints: an
   id in what its Measure's before: line says the command printed (after its → or ->). A plan with none takes `marks`,
   the toolkit's (principle-list.mjs's parts, read by listOf; null when they could not be read, which refuses).
   null when all hold, else the refusal. */
const LOOKED = ['old code', 'trials', 'outside'];
export function endRefusal(text, marks) {
  const goal = section(String(text || ''), 'Goal') || '', line = (k) => goal.match(new RegExp(`^\\W*${k}\\W*:\\s*(\\S.*)$`, 'im'))?.[1].trim();
  const missing = [...(outcomeLines(goal) ? [] : ['an outcome: line']), ...['check', 'looked', 'mark'].filter((k) => !line(k)).map((k) => `a ${k}: line`)];
  const looked = line('looked');
  // (each part: its name, then a place or "none" before the next part's name or the line's end)
  if (looked) for (const k of LOOKED) if (!new RegExp(`\\b${k}\\b\\W*(?!(?:${LOOKED.join('|')})\\b)[\\w./~-]`, 'i').test(looked)) missing.push(`looked:'s ${k} part, with its place or "none"`);
  // (the plan's own marks: the ids its Measure's before: line shows its measure printed; `marks` only for a plan with none)
  const before = (section(String(text || ''), 'Measure') || '').match(/^\W*before\W*:(.*)$/im)?.[1].split(/→|->/).slice(1).join(' ');
  const own = before && [...before.matchAll(/\b[A-Z]+\d+(?:\.\d+)*\b/g)].map((m) => m[0]);
  if (own?.length) marks = own;
  const mark = line('mark')?.split(/[\s,;]+/)[0].replace(/[*`_]/g, '');
  if (mark && marks == null) missing.push(`a known mark: the measure's marks could not be read to check ${mark}`);
  else if (mark && !marks.includes(mark)) missing.push(`a mark: the measure prints (${mark} is not one; it prints ${marks.slice(0, 12).join(', ')}${marks.length > 12 ? ', …' : ''})`);
  return missing.length ? `worktree: no tree until the piece's end is written under its plan's Goal: ${missing.join('; ')} (check: the check that shows the outcome; looked: old code, trials, outside, each with its place or none; mark: the measure mark it moves)` : null;
}
/* The message of a piece's first commit, an empty one bin/worktree makes once endRefusal passes, so the end travels to the
   door (pick.mjs noEnd) ahead of any work: "The end of <name>", then the Goal's outcome:, check:, looked: and mark: lines. */
export function endMessage(name, text) {
  const goal = section(String(text || ''), 'Goal') || '';
  return `The end of ${name}\n\n${goal.split('\n').filter((l) => /^\W*(outcome|check|looked|mark)\W*:/i.test(l)).map((l) => l.trim()).join('\n')}`;
}
export function capRefusal(main, session, name, plan, today, planFile) {
  // (one whose folder is there goes on, whoever made it, and so does a pile itself, its folder made again to land it)
  const over = folderOf(main, name) ? [] : overFronts(main, session);
  if (over.length && !over.some((f) => f.name === name)) return overSaid(over[0]);
  // (one git did not read is no front to refuse on: the Stop hook says it)
  const open = fronts(main, session, plan).filter((f) => !f.unread);
  if (open.length < 2 || open.some((f) => f.name === name)) return null;
  if (deviates(plan, '', today)) return null;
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
/* Which worktrees a session made, so the gate can name them when the session comes back to the main checkout. One reopened
   after its session ended is the new one's alone: two on record would each answer for the other's commits. `join`: both
   work in it, and both answer. */
export function remember(main, session, name, { join = false } = {}) {
  if (!session) return;
  const file = sessionsFile(main), all = made(main);
  if (!join) for (const id of Object.keys(all)) all[id] = all[id].filter((n) => n !== name);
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
/* (`give`: what the tree gets of the main checkout's installs, link-only unless told) */
export function temp(anyDir, rev, give = (main, dir) => link(main, dir, null)) {
  const main = mainOf(anyDir);
  sweepTemp(main); // each new one clears what killed runs left
  // under the checkout's own .claude/worktrees, where a full check was proved to run every step (2026-11-20)
  // (named by the commit's sha, never the rev as given: `origin/main` made a folder `.at-origin` holding the worktree, left
  // behind by its removal, and one sweepTemp's name never matched)
  const sha = git(main, 'rev-parse', '--verify', `${rev}^{commit}`);
  const dir = path.join(main, '.claude', 'worktrees', `.at-${sha.slice(0, 8)}-${process.pid}-${Date.now()}`);
  exclude(main, ['.claude/worktrees/']); // (never an untracked folder in the checkout it is made beside)
  git(main, 'worktree', 'add', '-q', '--detach', dir, rev);
  for (const l of give(main, dir)) console.error(`worktree: ${l}`); // installs nothing: made afresh for each check
  return { dir, remove: () => { try { git(main, 'worktree', 'remove', '--force', dir); } catch { fs.rmSync(dir, { recursive: true, force: true }); try { git(main, 'worktree', 'prune'); } catch { /* next prune */ } } } };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const args = process.argv.slice(2), r = args.indexOf('--repo'), repo = r < 0 ? null : args.splice(r, 2)[1] || '', work = args.find((a) => !a.startsWith('--'));
  const unknown = args.filter((a) => a.startsWith('--') && !['--join', '--prepare', '--link-only'].includes(a));
  if (process.argv.includes('--prepare') && !unknown.length) {
    try { for (const l of prepare(work || process.cwd(), process.argv.includes('--link-only') ? null : undefined)) console.log(`worktree: ${l}`); } catch (e) { console.error(`worktree: the installs could not be prepared: ${String(e.stderr || e.message).trim()}`); }
    process.exit(0);
  }
  if (unknown.length || !work || repo === '' || repo?.startsWith('--')) { console.error('usage: worktree.mjs <work> [--join] [--repo <folder>] | --prepare [<dir>] [--link-only]   (a short name for the work, e.g. check-cache; --join shares a worktree a running session holds; --repo makes it in that repo, not the toolkit; --prepare links or installs the packages a worktree lacks, --link-only never installs)'); process.exit(2); }
  // `bin/worktree list` made a worktree called list, found hours later (2026-12-22)
  if (/^(add|list|lock|move|prune|remove|repair|unlock)$/.test(slug(work))) { console.error(`worktree: ${work} is a git command, not a name for work: git worktree ${slug(work)}`); process.exit(2); }
  try {
    const from = repo !== null ? path.resolve(repo) : process.cwd().startsWith(TOOLKIT) ? process.cwd() : TOOLKIT, main = mainOf(from), me = process.env.CLAUDE_CODE_SESSION_ID;
    // (asked from another repo's folder with no --repo, the worktree is the toolkit's: said, or it is taken for that repo's)
    if (repo === null && from === TOOLKIT) { let here = ''; try { here = mainOf(process.cwd()); } catch { /* no repo here */ } if (here && here !== main) console.error(`worktree: this is a worktree of the toolkit; for one of ${here}, add --repo ${here}`); }
    const others = await claimedBy(main, slug(work), me);
    if (others.length && !process.argv.includes('--join')) { console.error(`${slug(work)} is in use by ${others.join(', ')}: pick another name for this work, or ask that session (--join shares the folder anyway)`); process.exit(1); }
    let end = null; // (a new tree's end, its first commit)
    if (me) {
      const { planPath } = await import('../claude-hooks/state-dir.mjs'), plan = planPath(me);
      let text = ''; try { text = fs.readFileSync(plan, 'utf8'); } catch { /* no plan: nothing parked, no Deviation */ }
      const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const marks = await import('../toolkit-check/principle-list.mjs').then((m) => m.listOf(main).flatMap((p) => p.parts.map((x) => x.id).filter(Boolean))).catch(() => null);
      end = folderOf(main, slug(work)) ? null : endMessage(slug(work), text);
      const no = (folderOf(main, slug(work)) ? null : endRefusal(text, marks)) || capRefusal(main, me, slug(work), text, today, plan);
      if (no) { console.error(no); process.exit(1); }
    }
    let base; // (a project's default branch may be no `main`, and it may not ignore .claude/)
    if (repo !== null) { exclude(main, ['.claude/worktrees']); try { base = git(main, 'rev-parse', '--abbrev-ref', 'origin/HEAD'); } catch { /* unset: origin/main */ } }
    const dir = ensure(from, work, base);
    if (end) git(dir, 'commit', '-q', '--allow-empty', '-m', end);
    remember(main, me, slug(work), { join: others.length > 0 }); console.log(dir);
  } catch (e) { console.error(String(e.stderr || e.message).trim()); process.exit(1); }
}
