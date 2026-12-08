#!/usr/bin/env node
/*
 * tools/claude-hooks/state.mjs — the state two machines share, in one private git repo (bin/state).
 *
 *   bin/state init <git url>   clone the repo (once per machine), then link
 *   bin/state link             move this machine's reports log and each project's memory into the repo, and link them back
 *   bin/state sync             commit, pull with rebase, push; stops and says so on any conflict it may not settle
 *   bin/state clone            clone every project the repo lists that this machine lacks, beside the toolkit
 *   bin/state status           where the repo is, what is linked, the last sync's result
 *
 * What is shared: the reports log (reports.jsonl, §D 8) and each project's Claude Code memory folder
 * (~/.claude/projects/<the project's path>/memory, toolkit-standard §D 25), and projects.tsv, each project's label and
 * remote. Plans, gates and stage exits stay on each machine: a session lives on one. Researched 2026-12-08: iCloud,
 * Dropbox and Syncthing keep one writer's file and set the other's aside, which loses an append-only log's lines; git
 * merges it. The log merges by union (.gitattributes), probed on both pull modes, and reports.mjs folds it in time
 * order, since a union merge interleaves by machine. Markdown keeps git's own merge, so a note changed on both machines
 * stops the sync rather than holding both. Claude Code loads a symlinked memory folder (probed, 2.1.339); the
 * folder's name holds the project's absolute path, so it is made from this machine's path, never copied.
 *
 * The session hooks sync in the background (hooks.mjs): pull at start, commit and push at a stop that changed
 * something. A sync that could not finish leaves its reason in state-sync.json beside the plans, and the next start
 * says it. TOOLKIT_SHARED_REPO moves the repo, TOOLKIT_PROJECTS_ROOT the projects and TOOLKIT_TRANSCRIPTS Claude Code's folder (the tests').
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { stateDir } from './state-dir.mjs';
import { PROJECTS as claudeProjects } from './owners.mjs';

// where projects live is the contract's one answer (its root, a worktree's main checkout's parent)
const PROJECTS = createRequire(import.meta.url)('../snapshot/projects.cjs').root();
export const repoDir = () => process.env.TOOLKIT_SHARED_REPO || path.join(PROJECTS, 'toolkit-state');
const lastFile = () => path.join(stateDir(), 'state-sync.json');
const LOG = 'reports.jsonl';
const ATTRS = `${LOG} merge=union\n`;

const git = (args, cwd = repoDir()) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 60000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o BatchMode=yes' } });
  return { ok: r.status === 0, out: `${r.stdout || ''}${r.stderr || ''}`.trim() };
};
const isRepo = () => fs.existsSync(path.join(repoDir(), '.git'));
const real = (p) => { try { return fs.lstatSync(p).isSymbolicLink() ? 'link' : 'real'; } catch { return null; } };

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

/* A memory folder's files into the repo's: a file the repo lacks moves, the same file is dropped, a different file of
   the same name stops the link (said, never chosen between). */
function mergeMemory(from, into) {
  fs.mkdirSync(into, { recursive: true });
  const clash = [];
  for (const f of fs.readdirSync(from)) {
    const a = path.join(from, f), b = path.join(into, f);
    if (!fs.existsSync(b)) fs.renameSync(a, b);
    else if (fs.readFileSync(a, 'utf8') === fs.readFileSync(b, 'utf8')) fs.rmSync(a);
    else clash.push(f);
  }
  return clash;
}

export function link() {
  if (!isRepo()) throw new Error(`no shared state repo at ${repoDir()}: run bin/state init <git url> first`);
  const said = [];
  const repo = repoDir();
  if (!fs.existsSync(path.join(repo, '.gitattributes')) || !fs.readFileSync(path.join(repo, '.gitattributes'), 'utf8').includes(ATTRS.trim())) fs.appendFileSync(path.join(repo, '.gitattributes'), ATTRS);
  // the reports log
  const local = path.join(stateDir(), LOG), shared = path.join(repo, LOG);
  if (real(local) === 'real') { said.push(`reports log: ${mergeLog(local, shared)} line(s) joined the shared log`); fs.rmSync(local); }
  if (!fs.existsSync(shared)) fs.writeFileSync(shared, '');
  if (real(local) !== 'link') { fs.symlinkSync(shared, local); said.push('reports log linked'); }
  // each project's memory, by its label (the folder's name beside the toolkit)
  fs.mkdirSync(path.join(repo, 'memory'), { recursive: true });
  const labels = new Set([...projects(), ...fs.readdirSync(path.join(repo, 'memory'))]);
  for (const label of [...labels].sort()) {
    const dir = path.join(PROJECTS, label);
    if (!fs.existsSync(dir)) continue;   // listed in the repo, not cloned here: bin/state clone
    const mem = path.join(projectFolder(dir), 'memory'), into = path.join(repo, 'memory', label);
    if (real(mem) === 'link') continue;
    if (real(mem) === 'real') {
      const clash = mergeMemory(mem, into);
      if (clash.length) { said.push(`${label}: memory not linked, ${clash.join(', ')} differ between this machine and the repo: settle them by hand, then link again`); continue; }
      fs.rmSync(mem, { recursive: true });
    } else if (!fs.existsSync(into)) continue;   // no memory on either side yet
    fs.mkdirSync(path.dirname(mem), { recursive: true });
    fs.symlinkSync(into, mem);
    said.push(`${label}: memory linked`);
  }
  writeProjects();
  return said;
}

/* projects.tsv: label, then the remote a machine clones it from; rows this machine lacks are kept. */
function writeProjects() {
  const file = path.join(repoDir(), 'projects.tsv');
  const rows = new Map((fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '').split('\n').filter(Boolean).map((l) => l.split('\t')).map(([l, u]) => [l, u]));
  for (const p of projects()) { const u = git(['remote', 'get-url', 'origin'], path.join(PROJECTS, p)); if (u.ok && u.out) rows.set(p, u.out); }
  fs.writeFileSync(file, [...rows].sort((a, b) => a[0].localeCompare(b[0])).map(([l, u]) => `${l}\t${u}`).join('\n') + '\n');
}

/* One sync at a time on a machine: two sessions stopping together would race on git's index. A lock older than two
   minutes is a crashed sync's, and taken over. */
function locked(fn) {
  const lock = path.join(repoDir(), '.git', 'toolkit-sync.lock');
  try { fs.mkdirSync(lock); } catch {
    if (Date.now() - fs.statSync(lock).mtimeMs < 120000) return { ok: true, said: 'another sync is running on this machine' };
    fs.rmSync(lock, { recursive: true, force: true }); fs.mkdirSync(lock);
  }
  try { return fn(); } finally { fs.rmSync(lock, { recursive: true, force: true }); }
}

export function sync({ pullOnly = false, ifChanged = false } = {}) {
  if (!isRepo()) return { ok: true, said: 'no shared state repo: nothing to sync' };
  // at a stop: nothing changed here and nothing unpushed, so no network
  if (ifChanged && !git(['status', '--porcelain']).out && git(['status', '-sb']).out.split('\n')[0].indexOf('ahead') < 0) return { ok: true, said: 'nothing to sync' };
  const r = locked(() => {
    if (fs.existsSync(path.join(repoDir(), '.git', 'rebase-merge')) || fs.existsSync(path.join(repoDir(), '.git', 'rebase-apply'))) return { ok: false, said: `a rebase is in progress in ${repoDir()}: settle it by hand (git status there)` };
    if (!pullOnly) {
      git(['add', '-A']);
      if (!git(['diff', '--cached', '--quiet']).ok) git(['commit', '-q', '-m', `state: ${os.hostname()}`]);
    }
    if (!git(['remote']).out) return { ok: true, said: 'no remote: kept here' };
    // a new, empty repo: nothing to pull, and the first push names the branch
    if (!git(['ls-remote', '--heads', 'origin']).out) {
      if (pullOnly || !git(['rev-parse', '-q', '--verify', 'HEAD']).ok) return { ok: true, said: 'synced' };
      const first = git(['push', '-q', '-u', 'origin', 'HEAD']);
      return first.ok ? { ok: true, said: 'synced' } : { ok: true, said: `offline or the remote refused (${first.out.split('\n').pop()}): kept here, synced next time` };
    }
    for (let i = 0; i < 3; i++) {
      const pull = git(['pull', '-q', '--rebase', 'origin', git(['rev-parse', '--abbrev-ref', 'HEAD']).out || 'main']);
      if (!pull.ok) {
        if (fs.existsSync(path.join(repoDir(), '.git', 'rebase-merge')) || fs.existsSync(path.join(repoDir(), '.git', 'rebase-apply'))) {
          const files = git(['diff', '--name-only', '--diff-filter=U']).out.split('\n').filter(Boolean);
          git(['rebase', '--abort']);
          return { ok: false, said: `sync stopped: ${files.join(', ') || 'a file'} changed on both machines; nothing was lost (this machine's commit is kept unpushed). Settle it in ${repoDir()}: git pull --rebase, fix, git rebase --continue, bin/state sync` };
        }
        return { ok: true, said: `offline or the remote refused (${pull.out.split('\n').pop()}): kept here, synced next time` };
      }
      if (pullOnly || git(['status', '-sb']).out.split('\n')[0].indexOf('ahead') < 0) return { ok: true, said: 'synced' };
      if (git(['push', '-q', '-u', 'origin', 'HEAD']).ok) return { ok: true, said: 'synced' };
    }
    return { ok: false, said: 'sync stopped: the push was refused three times' };
  });
  try { fs.writeFileSync(lastFile(), JSON.stringify({ at: Date.now(), host: os.hostname(), ...r })); } catch { /* the result is still printed */ }
  return r;
}

/* What the last sync said, when it could not finish: the start hook hands it to the session. */
export function lastProblem() {
  try { const l = JSON.parse(fs.readFileSync(lastFile(), 'utf8')); return l.ok ? null : l.said; } catch { return null; }
}

export function clone() {
  const file = path.join(repoDir(), 'projects.tsv');
  if (!fs.existsSync(file)) throw new Error(`no projects.tsv in ${repoDir()}: run bin/state init <git url> first`);
  const said = [];
  for (const [label, url] of fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => l.split('\t'))) {
    if (fs.existsSync(path.join(PROJECTS, label))) continue;
    const r = git(['clone', '-q', url, path.join(PROJECTS, label)], PROJECTS);
    said.push(`${label}: ${r.ok ? 'cloned' : `not cloned (${r.out.split('\n').pop()})`}`);
  }
  return said;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const [cmd, arg] = process.argv.slice(2);
  try {
    if (cmd === 'init') {
      if (!arg && !isRepo()) throw new Error('bin/state init <git url>: the private repo that holds the shared state');
      if (!isRepo()) { const r = git(['clone', '-q', arg, repoDir()], PROJECTS); if (!r.ok) throw new Error(`clone failed: ${r.out}`); }
      for (const l of link()) console.log(l);
      console.log(sync().said);
    } else if (cmd === 'link') for (const l of link()) console.log(l);
    else if (cmd === 'sync') { const r = sync({ pullOnly: process.argv.includes('--pull'), ifChanged: process.argv.includes('--if-changed') }); console.log(r.said); process.exit(r.ok ? 0 : 1); }
    else if (cmd === 'clone') { const s = clone(); console.log(s.length ? s.join('\n') : 'every listed project is here'); }
    else if (cmd === 'status') {
      console.log(`repo: ${isRepo() ? repoDir() : `none at ${repoDir()}`}`);
      console.log(`reports log: ${real(path.join(stateDir(), LOG)) || 'none'}`);
      for (const p of projects()) console.log(`${p}: memory ${real(path.join(projectFolder(path.join(PROJECTS, p)), 'memory')) || 'none'}`);
      try { const l = JSON.parse(fs.readFileSync(lastFile(), 'utf8')); console.log(`last sync: ${new Date(l.at).toISOString()} on ${l.host}: ${l.said}`); } catch { console.log('last sync: none'); }
    } else { console.error('usage: bin/state init <git url> | link | sync [--pull | --if-changed] | clone | status (tools/claude-hooks/state.mjs)'); process.exit(2); }
  } catch (e) { console.error(`bin/state: ${e.message}`); process.exit(1); }
}
