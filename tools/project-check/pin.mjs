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
import { link, locked } from '../shared/worktree.mjs';

const TOOLKIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { readRepoConfig } = createRequire(import.meta.url)('../shared/repo-config.cjs');
export const PINS = () => process.env.TOOLKIT_PINS || path.join(os.homedir(), '.toolkit', 'pins');
const git = (dir, ...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tryGit = (dir, ...args) => { try { return git(dir, ...args); } catch { return null; } };

/* The commit a project pins, as it writes it, or null. */
export function pinOf(repo) {
  const r = readRepoConfig(repo);
  return r.config && typeof r.config.toolkitPin === 'string' && r.config.toolkitPin.trim() ? r.config.toolkitPin.trim() : null;
}

/* A pin as a full commit of this repo: fetched once where it is not here yet; null where origin has none either. */
export function resolvePin(pin, toolkit = TOOLKIT) {
  const at = () => tryGit(toolkit, 'rev-parse', '--verify', '-q', `${pin}^{commit}`);
  return at() || (tryGit(toolkit, 'fetch', '-q', 'origin') !== null ? at() : null);
}

/* The toolkit at `sha`: a shared clone checked out detached, moved into place whole so a run that stops half way
   leaves no copy a later run would trust; under a lock, so two first runs of one pin (a check while a push hook runs)
   make it once, and a copy already at the pin is never removed under a run using it. Its installs are the main
   checkout's ignored ones, node_modules among them, given as a worktree gets them (worktree.mjs link: linked while
   the lockfile is the same, installed from the pin's own where it differs) on every hand-off, not only the first, so
   a lockfile main moves later gives the copy its own install, never main's new packages. An install that fails stops
   the run and is tried again next time; a new copy whose install failed is never put in place. The lock waits an
   hour: a first copy installs each differing folder in turn. Limit: an ignored executable (a built binary) is linked
   to the main checkout's, as in a worktree, and follows its rebuilds. */
const LOCK_WAIT = 60 * 60 * 1000;
export function pinnedCopy(sha, toolkit = TOOLKIT) {
  const dir = path.join(PINS(), sha), main = path.dirname(git(toolkit, 'rev-parse', '--path-format=absolute', '--git-common-dir'));
  const installed = (at) => {
    const said = link(main, at);
    for (const l of said) console.error(`pin ${sha.slice(0, 10)}: ${l}`);
    const failed = said.filter((l) => /left without node_modules$/.test(l));
    if (failed.length) throw new Error(`the toolkit at ${sha.slice(0, 10)} could not be installed: ${failed.join('; ')}`);
  };
  fs.mkdirSync(PINS(), { recursive: true });
  return locked(path.join(PINS(), `.${sha}.lock`), () => {
    if (tryGit(dir, 'rev-parse', 'HEAD') === sha) { installed(dir); return dir; }
    const tmp = fs.mkdtempSync(path.join(PINS(), `.${sha.slice(0, 12)}-`));
    try {
      execFileSync('git', ['clone', '-q', '--shared', '--no-checkout', toolkit, tmp], { stdio: ['ignore', 'pipe', 'pipe'] });
      git(tmp, 'checkout', '-q', '--detach', sha);
      installed(tmp);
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
export function handOff(repo, entry) {
  const pin = repo && pinOf(repo);
  if (!pin) return;
  const local = new Set((tryGit(os.tmpdir(), 'rev-parse', '--local-env-vars') || 'GIT_DIR\nGIT_WORK_TREE\nGIT_INDEX_FILE\nGIT_COMMON_DIR\nGIT_PREFIX').split('\n'));
  const hook = Object.fromEntries(Object.entries(process.env).filter(([k]) => local.has(k)));
  for (const k of Object.keys(hook)) delete process.env[k];
  let dir, sha;
  try {
    sha = resolvePin(pin);
    if (!sha) { console.error(`${path.basename(repo)} pins toolkit ${pin}, a commit this toolkit and its origin do not hold: set a landed one (node ${path.join(TOOLKIT, 'tools/project-check/pin.mjs')} ${repo} main)`); process.exit(2); }
    if (!atPin(sha)) dir = pinnedCopy(sha);
  } catch (e) { console.error(`${path.basename(repo)}'s toolkit at ${pin}: ${e.message.split('\n')[0]}`); process.exit(2); }
  finally { Object.assign(process.env, hook); }
  if (!dir) return;
  const r = spawnSync(process.execPath, [...process.execArgv, path.join(dir, entry), ...process.argv.slice(2)], { stdio: 'inherit' });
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
