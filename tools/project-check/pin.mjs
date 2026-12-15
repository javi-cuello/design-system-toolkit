#!/usr/bin/env node
/*
 * tools/project-check/pin.mjs — a project pins the toolkit commit its gates run at
 * (project separation PS4: a project moves up when it chooses).
 *
 *   node tools/project-check/pin.mjs <repo> <commit|main>   set the pin: a commit on origin/main, written to the
 *                                                         project's snapshot.config.json as `toolkitPin`
 *
 * The toolkit's entries a project's own files call (init.mjs's shims: project-check/check.mjs, pre-push.mjs,
 * commit-msg.mjs, tokens/build.mjs) call `handOff` first: where the project names a `toolkitPin` other than the
 * commit this toolkit is at, the entry runs again from a copy of the toolkit at that commit (`~/.toolkit/pins/<sha>`,
 * a shared clone of this repo, never one of its worktrees), its arguments, input and exit code passed through, so
 * main's changes reach a project's gates only when the project moves its pin. No pin: the live toolkit, as before.
 * Left for later pieces of PS4: the bump's re-derive in the project's own commit, tags per green land, upgrade
 * notices, and bin/land's re-derive removed once every project pins. Tested by test-pin.mjs.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// (no other toolkit module is loaded before a hand-off: what a pinned run passes through of the live checkout is
// this file and node's own; the helpers below are loaded when needed)
const readRepoConfig = (repo) => createRequire(import.meta.url)('../shared/repo-config.cjs').readRepoConfig(repo);
// (the pin a project names, read here with node alone: the hand-off runs before any toolkit module of this checkout)
const pinIn = (repo) => { try { const c = JSON.parse(fs.readFileSync(path.join(repo, 'snapshot.config.json'), 'utf8')); return c && typeof c.toolkitPin === 'string' && c.toolkitPin.trim() ? c.toolkitPin.trim() : null; } catch { return null; } };
export const PINS = () => process.env.TOOLKIT_PINS || path.join(os.homedir(), '.toolkit', 'pins');
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (dir, ...args) => { try { return git(dir, ...args); } catch { return null; } };

/* The commit a project pins, as it writes it, or null. */
export const pinOf = pinIn;

/* A pin as a full commit of this repo: fetched once where it is not here yet; null where origin has none either. */
export function resolvePin(pin, toolkit = TOOLKIT) {
  const at = () => tryGit(toolkit, 'rev-parse', '--verify', '-q', `${pin}^{commit}`);
  return at() || (tryGit(toolkit, 'fetch', '-q', 'origin') !== null ? at() : null);
}

/* The toolkit at `sha`, made once and then left alone: a local clone checked out detached, its node_modules each
   installed from the pin's own lockfile (worktree.mjs link, `own`: never linked to the main checkout's, so main's
   later installs never reach it and nothing is changed under a pinned run using it), moved into place whole so a
   run that stops half way, or an install that fails, leaves no copy a later run would trust; under a lock, so two
   first runs of one pin make it once. The lock waits an hour: a first copy installs each folder in turn. Limit: an
   ignored executable (a built binary) is linked to the main checkout's, as in a worktree, and follows its rebuilds. */
const LOCK_WAIT = 60 * 60 * 1000;
export async function pinnedCopy(sha, toolkit = TOOLKIT) {
  const dir = path.join(PINS(), sha);
  if (tryGit(dir, 'rev-parse', 'HEAD') === sha) return dir;
  const { link, locked } = await import('../shared/worktree.mjs');
  const main = path.dirname(git(toolkit, 'rev-parse', '--path-format=absolute', '--git-common-dir'));
  fs.mkdirSync(PINS(), { recursive: true });
  return locked(path.join(PINS(), `.${sha}.lock`), () => {
    if (tryGit(dir, 'rev-parse', 'HEAD') === sha) return dir;
    const tmp = fs.mkdtempSync(path.join(PINS(), `.${sha.slice(0, 12)}-`));
    try {
      // (a local clone, its objects its own, never borrowed from this checkout's; marked as the pin, which trial.cjs's
      // write guard reads: a clean copy at its own pin stands, behind main by design)
      execFileSync('git', ['clone', '-q', '--no-checkout', toolkit, tmp], { stdio: ['ignore', 'pipe', 'pipe'] });
      git(tmp, 'checkout', '-q', '--detach', sha);
      git(tmp, 'config', 'toolkit.pin', sha);
      console.error(`pin ${sha.slice(0, 10)}: a copy of the toolkit at this commit, made once in ${dir}`);
      const said = link(main, tmp, undefined, true);
      for (const l of said) console.error(`pin ${sha.slice(0, 10)}: ${l}`);
      const failed = said.filter((l) => /left without node_modules$/.test(l));
      if (failed.length) throw new Error(`the toolkit at ${sha.slice(0, 10)} could not be installed: ${failed.join('; ')}`);
      fs.rmSync(dir, { recursive: true, force: true }); // (not at the pin, checked under the lock: a copy left half way)
      fs.renameSync(tmp, dir);
    } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); throw e; }
    return dir;
  }, LOCK_WAIT);
}

/* Whether this toolkit is the pin itself: at that commit with no tracked file changed (the main checkout's own
   uncommitted edits are never a pinned project's gates). */
const atPin = (sha) => tryGit(TOOLKIT, 'rev-parse', 'HEAD') === sha && tryGit(TOOLKIT, 'status', '--porcelain', '--untracked-files=no') === '';

/* Run `entry` (a path inside the toolkit) from the project's pinned commit instead of here, and exit with it;
   returns where there is nothing to hand off: no pin, or this toolkit at the pin (so the pinned copy's own run, and
   anything it starts through the project's shims, the push hook's bin/check among them, stays at the pin). The
   variables that point git at a repository (`git rev-parse --local-env-vars`: GIT_DIR, GIT_WORK_TREE and the rest,
   which a hook run from a subfolder or a project's worktree sets) are set aside for the pin's own git calls and given
   back to the entry it hands off to; the rest (GIT_ASKPASS, GIT_SSH_COMMAND) stay for a fetch. */
export async function handOff(repo, entry) {
  const pin = repo && pinOf(repo);
  if (!pin) return;
  const local = new Set((tryGit(os.tmpdir(), 'rev-parse', '--local-env-vars') || 'GIT_DIR\nGIT_WORK_TREE\nGIT_INDEX_FILE\nGIT_COMMON_DIR\nGIT_PREFIX').split('\n'));
  const hook = Object.fromEntries(Object.entries(process.env).filter(([k]) => local.has(k)));
  for (const k of Object.keys(hook)) delete process.env[k];
  let dir, sha, root;
  try {
    // (a pin is a full commit, as pin.mjs writes it: a short one, a tag or a branch name would move or be read two ways)
    if (!/^[0-9a-f]{40}$/.test(pin)) { console.error(`${path.basename(repo)} pins toolkit "${pin}", not a full commit: set it with node ${path.join(TOOLKIT, 'tools/project-check/pin.mjs')} ${repo} <commit|main>`); process.exit(2); }
    sha = resolvePin(pin);
    if (!sha) { console.error(`${path.basename(repo)} pins toolkit ${pin}, a commit this toolkit and its origin do not hold: set a landed one (node ${path.join(TOOLKIT, 'tools/project-check/pin.mjs')} ${repo} main)`); process.exit(2); }
    // (a pinned copy never hands off to itself: one edited since it was made is refused, never run again in a loop)
    const marker = tryGit(TOOLKIT, 'config', '--get', 'toolkit.pin');
    if (marker === sha && !atPin(sha)) { console.error(`the toolkit copy pinned at ${sha.slice(0, 10)} (${TOOLKIT}) has been edited since it was made: remove it, and the next run makes it again`); process.exit(2); }
    // (and never to the toolkit already running, however it got there: a copy unmarked or made by hand, edited or
    // moved; checked before the copy is made, so a running tree is never removed under itself)
    const target = path.join(PINS(), sha);
    if (!atPin(sha) && fs.existsSync(target) && fs.realpathSync(target) === fs.realpathSync(TOOLKIT)) { console.error(`the toolkit copy at ${sha.slice(0, 10)} (${TOOLKIT}) is not that commit as committed: remove it, and the next run makes it again`); process.exit(2); }
    if (!atPin(sha)) dir = await pinnedCopy(sha);
    // (the projects root is the live checkout's parent, as projects.cjs reads it there: the copy's own parent is the
    // pins folder, where no project lives; read while the hook's variables are set aside, which would name the project)
    if (dir) root = process.env.TOOLKIT_PROJECTS_ROOT || path.dirname(path.dirname(git(TOOLKIT, 'rev-parse', '--path-format=absolute', '--git-common-dir')));
  } catch (e) { console.error(`${path.basename(repo)}'s toolkit at ${pin}: ${e.message.split('\n')[0]}`); process.exit(2); }
  finally { Object.assign(process.env, hook); }
  if (!dir) return;
  const r = spawnSync(process.execPath, [...process.execArgv, path.join(dir, entry), ...process.argv.slice(2)], { stdio: 'inherit', env: { ...process.env, TOOLKIT_PROJECTS_ROOT: root } });
  process.exit(r.status === null ? 1 : r.status);
}

/* `pin.mjs <repo> <commit|main>`: a commit on origin/main only, so a project pins what a land vouched for. */
if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const [repoArg, want] = process.argv.slice(2);
  if (!repoArg || !want) { console.error('usage: pin.mjs <repo> <commit|main>'); process.exit(2); }
  const repo = path.resolve(repoArg), r = readRepoConfig(repo);
  if (r.error) { console.error(r.error); process.exit(2); }
  tryGit(TOOLKIT, 'fetch', '-q', 'origin');
  const sha = resolvePin(want === 'main' ? 'origin/main' : want);
  if (!sha) { console.error(`no commit ${want} in the toolkit or its origin`); process.exit(2); }
  if (tryGit(TOOLKIT, 'merge-base', '--is-ancestor', sha, 'origin/main') === null) { console.error(`${sha.slice(0, 10)} is not on the toolkit's origin/main: pin a landed commit`); process.exit(2); }
  const text = fs.readFileSync(r.file, 'utf8'), indent = (text.match(/\n([ \t]+)"/) || [, '  '])[1];
  fs.writeFileSync(r.file, JSON.stringify({ ...r.config, toolkitPin: sha }, null, indent) + (text.endsWith('\n') ? '\n' : ''));
  console.log(`${path.basename(repo)}: toolkit pinned at ${sha.slice(0, 10)}${r.config.toolkitPin ? ` (was ${String(r.config.toolkitPin).slice(0, 10)})` : ''}; commit snapshot.config.json in the project`);
}
