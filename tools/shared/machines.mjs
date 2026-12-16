/*
 * tools/shared/machines.mjs — what each registered project's origin holds off its main (PS6), read for
 * `bin/status --machines` (status.mjs) and the daily review (review-run.mjs).
 *
 * Project work goes to its origin's main; nothing in the toolkit makes a wip/* branch any more (the park it once made,
 * report a842a9c4, lost its reason once pins and judged copies kept a toolkit change from turning a project's push red).
 * What is left from before, or made by hand, is listed here: each wip/* branch on origin holding changes origin's main
 * lacks. Origin is read itself (git ls-remote, bounded, prompts off, its process group killed past the bound, as
 * green-tags.cjs onOrigin reads it); a tip this clone lacks is fetched as objects alone (`--refmap=`, no FETCH_HEAD), so
 * no ref of the clone moves. A branch whose tip could not be fetched counts as lacking (unsure is never "held").
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const { runGroup } = createRequire(import.meta.url)('./trial.cjs');

/** git that never prompts: no credential dialog, ssh in batch mode keeping the repo's own command; GIT_SSH left alone. */
export function quietEnv(repo, env = process.env) {
  const out = { ...env, GIT_TERMINAL_PROMPT: '0' };
  if (!env.GIT_SSH) {
    const own = (spawnSync('git', ['-C', repo, 'config', 'core.sshCommand'], { encoding: 'utf8' }).stdout || '').trim();
    out.GIT_SSH_COMMAND = `${env.GIT_SSH_COMMAND || own || 'ssh'} -o BatchMode=yes`;
  }
  return out;
}

const git = (repo, ...a) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const has = (repo, sha) => git(repo, 'cat-file', '-e', `${sha}^{commit}`).status === 0;

/** Changes `ref` holds that `base` lacks: 0 when every commit has a copy in base by patch (rebased), or when merging
    it into base would change nothing (squashed, a conflict resolved, a merge's own changes); else its commits. */
export function lacking(repo, base, ref) {
  const c = git(repo, 'rev-list', '--count', '--cherry-pick', '--right-only', `${base}...${ref}`);
  if (c.status !== 0) return Infinity;
  const n = Number(c.stdout.trim()) || 0;
  if (!n) return 0;
  const m = git(repo, 'merge-tree', '--write-tree', base, ref);
  return m.status === 0 && m.stdout.split('\n')[0] === git(repo, 'rev-parse', `${base}^{tree}`).stdout.trim() ? 0 : n;
}

/** git's error line with nothing in it that names the project: every URL, scp address (user@host:path), absolute
    path, host:port, *.git name, the origin's own URL and name, and the repo's folder and name, each said as <origin>.
    An https origin's line carries its URL, and the URL a private project's label. */
export function maskWhy(line, repo = '', url = '') {
  const own = [url, repo, url && path.basename(url.replace(/\/+$/, '')).replace(/\.git$/, ''), repo && path.basename(repo)]
    .filter((x) => x && x.length >= 3).sort((a, b) => b.length - a.length);
  let out = String(line);
  for (const x of own) out = out.split(x).join('<origin>');
  return out
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"`]+/gi, '<origin>')
    .replace(/\b[\w.-]+@[\w.-]+:[^\s'"`]*/g, '<origin>')
    .replace(/(^|[\s'"`(])(?:~|\.{0,2})\/[^\s'"`]*/g, '$1<origin>')
    .replace(/\b[\w.-]+\/[\w./-]*\.git\b\/?/g, '<origin>')
    .replace(/\b[\w-]+(?:\.[\w-]+)+(?::\d+)?\b/g, (h) => (/^\d+(\.\d+)?$/.test(h) ? h : '<origin>'))
    .replace(/(?:[\w.-]+\/)*(?:<origin>[/.:\w-]*)+/g, '<origin>');
}

/** One repo's origin: { branches: [{ ref, count }] (count null where unknown), unread, noOrigin } — unread, why origin
    was not read, '' when it was; noOrigin, true for a repo with no origin remote (no origin read, counted apart). Each
    read of origin is bounded by TOOLKIT_ORIGIN_TIMEOUT_MS (20 s), as green-tags.cjs's. */
export function wipOf(repo, { ms = Number(process.env.TOOLKIT_ORIGIN_TIMEOUT_MS) || 20000 } = {}) {
  const base = quietEnv(repo);
  const env = { ...base, GIT_SSH_COMMAND: base.GIT_SSH_COMMAND && `${base.GIT_SSH_COMMAND} -o ConnectTimeout=10`, GCM_INTERACTIVE: 'never' };
  if (!env.GIT_SSH_COMMAND) delete env.GIT_SSH_COMMAND;
  const net = (...a) => runGroup('git', ['-C', repo, '-c', 'credential.interactive=never', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: ms, env });
  const url = git(repo, 'remote', 'get-url', 'origin');
  if (url.status !== 0) return { branches: [], unread: '', noOrigin: true };
  const why = (r) => (r.over ? `timed out after ${ms / 1000} s` : maskWhy((r.stderr || '').trim().split('\n').pop() || `git exited ${r.status}`, repo, url.stdout.trim()));
  const ls = net('ls-remote', '--symref', 'origin', 'HEAD', 'refs/heads/*');
  if (ls.status !== 0) return { branches: [], unread: why(ls) };
  const heads = new Map(ls.stdout.split('\n').map((l) => l.split('\t')).filter(([s, r]) => /^[0-9a-f]{40,64}$/.test(s) && r && r.startsWith('refs/heads/')).map(([s, r]) => [r.slice('refs/heads/'.length), s]));
  const wips = [...heads].filter(([b]) => b.startsWith('wip/'));
  if (!wips.length) return { branches: [], unread: '' };
  const def = (/^ref: refs\/heads\/(\S+)\tHEAD$/m.exec(ls.stdout) || [])[1] || 'main';
  const main = heads.get(def);
  if (!main) return { branches: wips.map(([ref]) => ({ ref, count: null })), unread: `origin lists no branch ${def}` };
  const missing = [[def, main], ...wips].filter(([, s]) => !has(repo, s));
  // (objects only: no refmap, so no remote-tracking ref moves, and no FETCH_HEAD)
  if (missing.length) net('-c', 'gc.auto=0', 'fetch', '-q', '--no-tags', '--no-write-fetch-head', '--refmap=', 'origin', ...missing.map(([b]) => `refs/heads/${b}`));
  return {
    branches: wips.map(([ref, s]) => ({ ref, count: has(repo, s) && has(repo, main) ? lacking(repo, main, s) : null })).filter((b) => b.count !== 0)
      .map((b) => ({ ...b, count: Number.isFinite(b.count) ? b.count : null })),
    unread: '',
  };
}

/** Every registered project repo (projects.cjs repos()), each once, the toolkit's own and a folder with no .git aside:
    [{ name, dir, branches, unread }], `nameOf` naming each (an alias for a private project). */
export function machines(repos, nameOf = (n) => n, { toolkit } = {}) {
  const real = (d) => { try { return fs.realpathSync(d); } catch { return path.resolve(d); } };
  const seen = new Set(toolkit ? [real(toolkit)] : []), out = [];
  for (const r of repos) {
    if (!fs.existsSync(path.join(r.dir, '.git')) || seen.has(real(r.dir))) continue;
    seen.add(real(r.dir));
    out.push({ name: nameOf(r.name), dir: r.dir, ...wipOf(r.dir) });
  }
  return out;
}

/** The lines `bin/status --machines` prints, and its exit: 0 at none, 1 with any wip branch listed, 2 when none is
    listed but an origin was not read (a probe that read nothing is no clean result). */
export function report(list) {
  const lines = [];
  let branches = 0;
  const repos = new Set();
  for (const m of list) {
    if (m.unread) lines.push(`${m.name}: origin not read (${m.unread})`);
    for (const b of m.branches) { branches++; repos.add(m.name); lines.push(`${m.name} ${b.ref}: ${b.count === null ? 'an unknown number of' : b.count} commit(s) origin's main lacks`); }
  }
  const unread = list.filter((m) => m.unread).length, none = list.filter((m) => m.noOrigin).length;
  lines.push(branches ? `machines: ${branches} wip branch(es) with commits origin's main lacks, in ${repos.size} repo(s): merge each into main, then delete it` : `machines: none — no wip branch on ${list.length - unread - none} project origin(s) read${none ? `, ${none} with no origin` : ''}${unread ? `, ${unread} not read` : ''}`);
  return { lines, branches, code: branches ? 1 : unread ? 2 : 0 };
}

/* The daily review's list (review-run.mjs readMachines), kept in the state folder so closing can say it every session
   without reading origin itself: { at, branches, repos, unread, keys }, each key "<name> <ref>", a private project by
   its alias. Dated, read as a past run's evidence with its age said (§D 17); an older file, a bare array of keys, reads
   with its age unknown. */
export const SEEN = 'machines-seen.json';
export function readSeen(file) {
  let j;
  try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
  if (Array.isArray(j)) return { at: null, keys: j };
  return j && Array.isArray(j.keys) ? j : null;
}
/** The list written whole: a temporary file renamed over the last, so a reader never meets half of one. */
export function writeSeen(file, keys, { unread = 0, at = new Date().toISOString() } = {}) {
  const rec = { at, branches: keys.length, repos: [...new Set(keys.map((k) => k.split(' ')[0]))], unread, keys };
  const tmp = `${file}.${process.pid}.tmp`;
  try { fs.writeFileSync(tmp, JSON.stringify(rec) + '\n'); fs.renameSync(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; }
  return rec;
}
/** Closing's line while any branch is listed, '' at none. */
export function seenLine(rec, now = Date.now()) {
  const n = rec && Array.isArray(rec.keys) ? rec.keys.length : 0;
  if (!n) return '';
  const days = rec.at ? Math.floor((now - Date.parse(rec.at)) / 864e5) : NaN;
  const age = Number.isNaN(days) ? 'age unknown' : days < 1 ? 'read today' : `read ${days} day(s) ago`;
  return `${n} wip branch(es) on project origins: merge into main; bin/status --machines (the daily review's list, ${age})`;
}
