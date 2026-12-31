#!/usr/bin/env node
/*
 * tools/claude-hooks/state.mjs — the state two machines share, in one private git repo (bin/state).
 *
 *   bin/state init <git url>   clone the repo (once per machine, with no session open), then link
 *   bin/state link             move this machine's reports log and each project's memory into the repo, and link them back
 *   bin/state sync             commit, merge the other machine's work, push; stops and says so on a conflict
 *   bin/state clone            clone every project the repo lists that this machine lacks, beside the toolkit
 *   bin/state status           where the repo is, what is linked, the last sync's result
 *
 * What is shared: the reports log (reports.jsonl, §D 8) and each project's Claude Code memory folder
 * (~/.claude/projects/<the project's path>/memory, toolkit-standard §D 25), and projects.tsv, each project's label and
 * remote, and the plans folder (plans/, §D 28). A session's own plan, gates and stage exits stay on its machine: a session lives on one. Researched 2026-12-08: iCloud,
 * Dropbox and Syncthing keep one writer's file and set the other's aside, which loses an append-only log's lines; git
 * merges it. The log and projects.tsv merge by union (.gitattributes), probed on both pull modes, and reports.mjs folds
 * the log in time order, since a union merge interleaves by machine. Markdown keeps git's own merge, so a note changed
 * on both machines stops the sync rather than holding both. Claude Code loads a symlinked memory folder (probed,
 * 2.1.339); the folder's name holds the project's absolute path, so it is made from this machine's path, never copied.
 *
 * Sessions write into the repo's working tree at any moment (a report, a memory note), so a sync never rewrites it
 * mid-merge: the merge is made in a scratch worktree beside it, pushed from there, and the working tree only moves
 * forward by a fast-forward, which git refuses, losing nothing, where a file changed since the commit (the review of
 * 2026-12-08: a rebase's abort dropped a line appended while it waited). That file catches up at the next sync.
 *
 * A file whose last commit names its author in a `Hand: <who>` trailer is that author's to commit: a sync takes it out of
 * what it staged, says so, and commits the rest (report 1f0ab622: a guarded plan file went in under the machine's name).
 * Where one is gone, the new files wait with it, since any of them may be its new name; moved over a file already here, its
 * text goes in under that file's name; and one its hand removed is a new file, no one's, when it is made again. Where the other machine changed one left here, or git cannot move this copy forward
 * past it, that machine's work stays out until the hand commits, and is said. The log and projects.tsv are everyone's.
 *
 * The session hooks sync in the background (hooks.mjs): at start, and at a stop that changed something or left
 * something unpushed. A sync that could not finish leaves its reason in state-sync.json beside the plans, and the next
 * start says it. TOOLKIT_SHARED_REPO moves the repo, TOOLKIT_PROJECTS_ROOT the projects and TOOLKIT_TRANSCRIPTS Claude
 * Code's folder (the tests').
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { stateDir, sharedRepo } from './state-dir.mjs';
import { PROJECTS as claudeProjects } from './owners.mjs';

// where projects live is the contract's one answer (its root, a worktree's main checkout's parent)
const PROJECTS = createRequire(import.meta.url)('../snapshot/projects.cjs').root();
export const repoDir = sharedRepo;
const lastFile = () => path.join(stateDir(), 'state-sync.json');
const LOG = 'reports.jsonl', LIST = 'projects.tsv';
const ATTRS = [`${LOG} merge=union`, `${LIST} merge=union`];

/* A git call; a sync's stops after a minute, so a hung network never holds the lock. A clone has no limit: a project's
   repo can take minutes (a 240 MB one was cut off at 60 s, its error empty). */
const git = (args, cwd = repoDir(), timeout = 60000) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout, maxBuffer: 1 << 28, env: createRequire(import.meta.url)('../shared/quiet-git.cjs').quietEnv(cwd) });
  return { ok: r.status === 0, raw: r.stdout || '', out: `${r.stdout || ''}${r.stderr || ''}`.trim() || (r.error ? r.error.message : r.signal ? `stopped by ${r.signal}` : '') };
};
const last = (out) => out.split('\n').filter(Boolean).pop() || '';
const isRepo = () => fs.existsSync(path.join(repoDir(), '.git'));
/* A path as link() leaves it: 'link' to `want`, 'other' (a link elsewhere, or dangling), 'real', or null. */
const kindOf = (p, want) => {
  let st; try { st = fs.lstatSync(p); } catch { return null; }
  if (!st.isSymbolicLink()) return 'real';
  return want && path.resolve(path.dirname(p), fs.readlinkSync(p)) === path.resolve(want) && fs.existsSync(p) ? 'link' : 'other';
};

/* Claude Code's folder for a project: its absolute path, every character not a letter or digit made `-`
   (code.claude.com/docs/en/sessions, "Where transcripts are stored"). */
export const projectFolder = (dir) => path.join(claudeProjects(), path.resolve(dir).replace(/[^a-zA-Z0-9]/g, '-'));
/* The projects beside the toolkit, the toolkit among them: a folder holding a git repo. */
const projects = () => fs.readdirSync(PROJECTS, { withFileTypes: true }).filter((d) => d.isDirectory() && fs.existsSync(path.join(PROJECTS, d.name, '.git')) && path.join(PROJECTS, d.name) !== repoDir()).map((d) => d.name);

/* Lines of `from` not already in `into`, appended: a machine's log joins the repo's without losing or doubling one. */
function mergeLog(from, into) {
  const have = new Set(fs.existsSync(into) ? fs.readFileSync(into, 'utf8').split('\n').filter(Boolean) : []);
  const add = fs.readFileSync(from, 'utf8').split('\n').filter((l) => l && !have.has(l));
  if (add.length) { let t = fs.existsSync(into) ? fs.readFileSync(into, 'utf8') : ''; if (t && !t.endsWith('\n')) t += '\n'; fs.writeFileSync(into, t + add.join('\n') + '\n'); }
  return add.length;
}

/* Every file under a folder, by its path inside it. */
const filesIn = (dir, at = '') => fs.readdirSync(path.join(dir, at), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? filesIn(dir, path.join(at, d.name)) : [path.join(at, d.name)]));

/* A memory folder joins the repo's: every clash is found before anything moves, and a clash moves nothing (said, never
   chosen between). Then each file the repo lacks is copied in; the same file needs nothing. */
function mergeMemory(from, into) {
  const files = filesIn(from);
  const clash = files.filter((f) => fs.existsSync(path.join(into, f)) && !fs.readFileSync(path.join(from, f)).equals(fs.readFileSync(path.join(into, f))));
  if (clash.length) return clash;
  for (const f of files) if (!fs.existsSync(path.join(into, f))) { fs.mkdirSync(path.dirname(path.join(into, f)), { recursive: true }); fs.copyFileSync(path.join(from, f), path.join(into, f)); }
  return [];
}

export function link() {
  if (!isRepo()) throw new Error(`no shared state repo at ${repoDir()}: run bin/state init <git url> first`);
  const said = [];
  const repo = repoDir();
  const attrs = path.join(repo, '.gitattributes'), have = fs.existsSync(attrs) ? fs.readFileSync(attrs, 'utf8') : '';
  const missing = ATTRS.filter((a) => !have.split('\n').includes(a));
  if (missing.length) fs.writeFileSync(attrs, (have && !have.endsWith('\n') ? have + '\n' : have) + missing.join('\n') + '\n');
  // the reports log
  const local = path.join(stateDir(), LOG), shared = path.join(repo, LOG);
  if (!fs.existsSync(shared)) fs.writeFileSync(shared, '');
  const k = kindOf(local, shared);
  if (k === 'other') said.push(`reports log: ${local} is a link elsewhere: not changed, link it to ${shared} by hand`);
  else if (k !== 'link') {
    if (k === 'real') { said.push(`reports log: ${mergeLog(local, shared)} line(s) joined the shared log`); fs.rmSync(local); }
    fs.symlinkSync(shared, local); said.push('reports log linked');
  }
  // each project's memory, by its label (the folder's name beside the toolkit)
  fs.mkdirSync(path.join(repo, 'memory'), { recursive: true });
  const labels = new Set([...projects(), ...fs.readdirSync(path.join(repo, 'memory'))]);
  for (const label of [...labels].sort()) {
    const dir = path.join(PROJECTS, label);
    if (!fs.existsSync(dir)) continue;   // listed in the repo, not cloned here: bin/state clone
    const mem = path.join(projectFolder(dir), 'memory'), into = path.join(repo, 'memory', label);
    const m = kindOf(mem, into);
    if (m === 'link') continue;
    if (m === 'other') { said.push(`${label}: memory is a link elsewhere: not changed, link it to ${into} by hand`); continue; }
    if (m === 'real') {
      const clash = mergeMemory(mem, into);
      if (clash.length) { said.push(`${label}: memory not linked, ${clash.join(', ')} differ between this machine and the repo: nothing moved; settle them by hand, then link again`); continue; }
      fs.rmSync(mem, { recursive: true });
    } else if (!fs.existsSync(into)) continue;   // no memory on either side yet
    fs.mkdirSync(path.dirname(mem), { recursive: true });
    fs.symlinkSync(into, mem);
    said.push(`${label}: memory linked`);
  }
  addProjects();
  return said;
}

/* projects.tsv: label, then the remote a machine clones it from. Only a label the file lacks is added, so two machines
   that name one remote differently (ssh, https) never rewrite each other's row. */
function addProjects() {
  const file = path.join(repoDir(), LIST);
  const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const have = new Set(text.split('\n').filter(Boolean).map((l) => l.split('\t')[0]));
  const add = projects().filter((p) => !have.has(p)).flatMap((p) => { const u = git(['remote', 'get-url', 'origin'], path.join(PROJECTS, p)); return u.ok && u.out ? [`${p}\t${u.out}`] : []; });
  if (add.length) fs.writeFileSync(file, (text && !text.endsWith('\n') ? text + '\n' : text) + add.join('\n') + '\n');
}

/* One sync at a time on a machine: two sessions stopping together would race on git's index. The lock holds its
   process id; it is stale only when that process is gone, or after ten minutes (a git call may take one). Only its
   holder removes it. */
function locked(fn) {
  const lock = path.join(repoDir(), '.git', 'toolkit-sync.lock'), pidFile = path.join(lock, 'pid');
  const take = () => { fs.mkdirSync(lock); fs.writeFileSync(pidFile, String(process.pid)); };
  try { take(); } catch {
    let pid = 0, age = 0; try { pid = Number(fs.readFileSync(pidFile, 'utf8')); age = Date.now() - fs.statSync(lock).mtimeMs; } catch { /* half made */ }
    let alive = false; try { if (pid) { process.kill(pid, 0); alive = true; } } catch { /* gone */ }
    if (alive && age < 600000) return null;
    fs.rmSync(lock, { recursive: true, force: true });
    try { take(); } catch { return null; }
  }
  try { return fn(); } finally { try { if (fs.readFileSync(pidFile, 'utf8') === String(process.pid)) fs.rmSync(lock, { recursive: true, force: true }); } catch { /* not ours */ } }
}

const branch = () => git(['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main';
/* Commits here the remote lacks, as the last fetch saw it; any doubt (no remote branch yet) counts as some. */
const unpushed = () => { const r = git(['rev-list', '--count', `origin/${branch()}..HEAD`]); return r.ok ? Number(r.out) : (git(['rev-parse', '-q', '--verify', 'HEAD']).ok ? 1 : 0); };

/* The staged files that are a hand's to commit. Read from the index, so an edit made after the staging is in neither. A new
   file has no last commit to ask, and a merge names no hand and is passed over. A git that fails here throws: a hand not
   read is never "none". */
function handKept() {
  const read = (args) => { const r = git(args); if (!r.ok) throw new Error(`whose the changed files are could not be read, nothing was committed: ${last(r.out)}`); return r.raw; };
  const hand = (f) => f !== LOG && f !== LIST && !!read(['log', '-1', '--no-merges', '--format=%(trailers:key=Hand,valueonly)', '--', `:(top,literal)${f}`]).trim();
  const said = read(['diff', '--cached', '--name-status', '--no-renames', '-z']).split('\0'), all = [];
  while (said[0]) all.push(said.splice(0, 2));
  const kept = all.filter(([how, f]) => how !== 'A' && hand(f)), gone = kept.some(([how]) => how === 'D');
  return all.filter((x) => kept.includes(x) || (gone && x[0] === 'A')).map(([, f]) => f);
}

export function sync({ ifChanged = false } = {}) {
  if (!isRepo()) return { ok: true, said: 'no shared state repo: nothing to sync' };
  // at a stop: nothing changed here and nothing unpushed, so no network
  if (ifChanged && !git(['status', '--porcelain']).out && !unpushed()) return { ok: true, said: 'nothing to sync' };
  let left = [];
  const r = locked(() => {
    const repo = repoDir(), gitDir = path.join(repo, '.git');
    if (['rebase-merge', 'rebase-apply', 'MERGE_HEAD'].some((f) => fs.existsSync(path.join(gitDir, f)))) return { ok: false, said: `a rebase or merge is in progress in ${repo}: settle it by hand (git status there)` };
    git(['add', '-A']);
    try { left = handKept(); } catch (e) { return { ok: false, said: e.message }; }
    if (left.length) { const out = git(['reset', '-q', '--', ...left.map((f) => `:(top,literal)${f}`)]); if (!out.ok) return { ok: false, said: `could not leave ${left.join(', ')} to its hand: ${last(out.out)}` }; }
    if (!git(['diff', '--cached', '--quiet']).ok) { const c = git(['commit', '-q', '-m', `state: ${os.hostname()}`]); if (!c.ok) return { ok: false, said: `commit failed: ${last(c.out)}` }; }
    if (!git(['remote']).out) return { ok: true, said: 'no remote: kept here' };
    const b = branch();
    const f = git(['fetch', '-q', 'origin']);
    if (!f.ok) return { ok: false, said: `could not reach the remote (${last(f.out)}): kept here, synced next time` };
    const remote = git(['rev-parse', '-q', '--verify', `origin/${b}`]);
    if (!remote.ok) {   // a new, empty repo: the first push names the branch
      if (!git(['rev-parse', '-q', '--verify', 'HEAD']).ok) return { ok: true, said: 'synced' };
      const p = git(['push', '-q', '-u', 'origin', 'HEAD']);
      return p.ok ? { ok: true, said: 'synced' } : { ok: false, said: `the push was refused (${last(p.out)}): kept here` };
    }
    const [behind, ahead] = git(['rev-list', '--left-right', '--count', `origin/${b}...HEAD`]).out.split(/\s+/).map(Number);
    let target = remote.out;
    const mine = git(['rev-parse', 'HEAD']).out;
    if (ahead && !behind) target = mine;
    if (ahead && behind) {
      // the merge, in a scratch worktree: the files sessions write are never touched by it
      const scratch = path.join(gitDir, 'toolkit-sync-merge');
      git(['worktree', 'remove', '--force', scratch]); fs.rmSync(scratch, { recursive: true, force: true }); git(['worktree', 'prune']);
      const add = git(['worktree', 'add', '-q', '--detach', scratch, `origin/${b}`]);
      if (!add.ok) return { ok: false, said: `could not make the merge's worktree (${last(add.out)})` };
      try {
        const m = git(['merge', '-q', '--no-edit', '-m', `state: merge on ${os.hostname()}`, mine], scratch);
        if (!m.ok) {
          const files = git(['diff', '--name-only', '--diff-filter=U'], scratch).out.split('\n').filter(Boolean);
          git(['merge', '--abort'], scratch);
          return { ok: false, said: `sync stopped: ${files.join(', ') || 'a file'} changed on both machines; nothing was lost (this machine's commit is kept, unpushed). Settle it in ${repo}: git merge origin/${b}, fix, commit, then bin/state sync` };
        }
        target = git(['rev-parse', 'HEAD'], scratch).out;
      } finally { git(['worktree', 'remove', '--force', scratch]); }
    }
    if (ahead) {
      const p = git(['push', '-q', '-u', 'origin', `${target}:refs/heads/${b}`]);
      if (!p.ok) return { ok: false, said: `the push was refused (${last(p.out)}): kept here, synced next time` };
    }
    if (behind) {
      // (one the other machine removed is git's to judge: gone here too, both agree)
      const both = left.length ? git(['diff', '--name-only', '--no-renames', '--diff-filter=d', '-z', 'HEAD', target]).raw.split('\0').filter((x) => left.includes(x)) : [];
      if (both.length) return { ok: false, said: `the other machine's work stays out until ${both.join(', ')}, changed there too, is committed here by its hand` };
      // forward only; git refuses, losing nothing, where a session changed a file since the commit
      const ff = git(['merge', '-q', '--ff-only', target]);
      if (!ff.ok && left.length) return { ok: false, said: `the other machine's work stays out: git could not move this copy forward (${ff.out.split('\n').map((x) => x.trim()).filter((x) => x && x !== 'Aborting').join(' ')})` };
      if (!ff.ok) return { ok: true, said: 'synced; a file changed here during the sync catches up at the next one' };
    }
    return { ok: true, said: 'synced' };
  });
  if (!r) return { ok: true, said: 'another sync is running on this machine' };   // its result is the one kept
  if (left.length) { r.left = `left for the hand its last commit names, to commit with its "Hand:" trailer: ${left.join(', ')}`; r.said += `; ${r.left}`; }
  try { fs.writeFileSync(lastFile(), JSON.stringify({ at: Date.now(), host: os.hostname(), ...r })); } catch { /* the result is still printed */ }
  return r;
}

/* What the last sync said, when it could not finish or left a change to its hand: the start hook hands it to the session. */
export function lastProblem() {
  try { const l = JSON.parse(fs.readFileSync(lastFile(), 'utf8')); return l.ok ? l.left || null : l.said; } catch { return null; }
}

export function clone() {
  const file = path.join(repoDir(), LIST);
  if (!fs.existsSync(file)) throw new Error(`no ${LIST} in ${repoDir()}: run bin/state init <git url> first`);
  const said = [];
  for (const [label, url] of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'))) {
    if (fs.existsSync(path.join(PROJECTS, label))) continue;
    const r = git(['clone', '-q', url, path.join(PROJECTS, label)], PROJECTS, 0);
    said.push(`${label}: ${r.ok ? 'cloned' : `not cloned (${last(r.out)})`}`);
  }
  return said;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const [cmd, arg] = process.argv.slice(2);
  try {
    if (cmd === 'init') {
      if (!arg && !isRepo()) throw new Error('bin/state init <git url>: the private repo that holds the shared state');
      if (!isRepo()) { const r = git(['clone', '-q', arg, repoDir()], PROJECTS, 0); if (!r.ok) throw new Error(`clone failed: ${r.out}`); }
      for (const l of link()) console.log(l);
      console.log(sync().said);
    } else if (cmd === 'link') for (const l of link()) console.log(l);
    else if (cmd === 'sync') { const r = sync({ ifChanged: process.argv.includes('--if-changed') }); console.log(r.said); process.exit(r.ok ? 0 : 1); }
    else if (cmd === 'clone') { const s = clone(); console.log(s.length ? s.join('\n') : 'every listed project is here'); }
    else if (cmd === 'status') {
      console.log(`repo: ${isRepo() ? repoDir() : `none at ${repoDir()}`}`);
      console.log(`reports log: ${kindOf(path.join(stateDir(), LOG), path.join(repoDir(), LOG)) || 'none'}`);
      for (const p of projects()) console.log(`${p}: memory ${kindOf(path.join(projectFolder(path.join(PROJECTS, p)), 'memory'), path.join(repoDir(), 'memory', p)) || 'none'}`);
      try { const l = JSON.parse(fs.readFileSync(lastFile(), 'utf8')); console.log(`last sync: ${new Date(l.at).toISOString()} on ${l.host}: ${l.said}`); } catch { console.log('last sync: none'); }
    } else { console.error('usage: bin/state init <git url> | link | sync [--if-changed] | clone | status (tools/claude-hooks/state.mjs)'); process.exit(2); }
  } catch (e) { console.error(`bin/state: ${e.message}`); process.exit(1); }
}
