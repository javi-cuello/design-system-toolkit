/*
 * tools/shared/quiet-git.cjs — git that never waits on a person, and its bound: the one owner (project separation review).
 *
 * Every read or write of a remote the toolkit makes unattended (a freeze's origin read, the daily machines read, a land's
 * push, closing's fetch, a pin's fetch, the upgrade notices' clone) runs with quietEnv, and a read of origin with
 * ORIGIN_TIMEOUT_MS as its bound, in a process group of its own killed whole past it (runGroup): a hung ssh goes with git.
 * Node's own modules alone, so pin.mjs may load it before its hand-off. Tested by shared/test-machines.mjs,
 * project-check/test-pin.mjs and snapshot/test-judged-homes.mjs.
 */
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

/* How long one read of origin may take (TOOLKIT_ORIGIN_TIMEOUT_MS, 20 s): a listing is a few lines and a fetch the objects
   a clone lacks, so a read past it is waiting on a person (a prompt) or a dead link. */
const originTimeoutMs = () => Number(process.env.TOOLKIT_ORIGIN_TIMEOUT_MS) || 20000;
/* How long one transfer from a remote may take (TOOLKIT_FETCH_TIMEOUT_MS, 10 min, a chosen bound, not a measure): a fetch
   of weeks of commits or a clone over a slow link is long, and cut at a read's 20 s it was said as a commit origin lacks
   (review 2026-12-16); past ten minutes it is a person's prompt or a dead link. */
const fetchTimeoutMs = () => Number(process.env.TOOLKIT_FETCH_TIMEOUT_MS) || 10 * 60 * 1000;

/* `env` with git never prompting: no terminal prompt, no credential dialog (credential.interactive=never, added to the
   GIT_CONFIG_* list the environment holds; GCM_INTERACTIVE for the older manager), ssh in batch mode with a connect
   timeout, keeping the ssh command git would run (GIT_SSH_COMMAND, else `repo`'s core.sshCommand, else GIT_SSH quoted,
   else ssh). A plink-style program (git's own variants: plink, tortoiseplink, putty) takes no ssh options and is left
   alone. Calling it again on its own output adds nothing. */
function quietEnv(repo, env = process.env) {
  const out = { ...env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
  const n = Number(env.GIT_CONFIG_COUNT) || 0;
  if (![...Array(n).keys()].some((i) => env[`GIT_CONFIG_KEY_${i}`] === 'credential.interactive')) Object.assign(out, { GIT_CONFIG_COUNT: String(n + 1), [`GIT_CONFIG_KEY_${n}`]: 'credential.interactive', [`GIT_CONFIG_VALUE_${n}`]: 'never' });
  const own = env.GIT_SSH_COMMAND ? '' : repo ? (spawnSync('git', ['-C', repo, 'config', 'core.sshCommand'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).stdout || '').trim() : '';
  const ssh = env.GIT_SSH_COMMAND || own || (env.GIT_SSH ? `'${env.GIT_SSH.replace(/'/g, "'\\''")}'` : 'ssh');
  const program = path.basename(ssh.replace(/^'([^']*)'.*$/, '$1').split(/\s+/)[0]).replace(/\.exe$/i, '').toLowerCase();
  if (/^(plink|tortoiseplink|putty)$/.test(program)) return out;
  out.GIT_SSH_COMMAND = ssh;
  if (!/-o ?BatchMode=yes\b/.test(out.GIT_SSH_COMMAND)) out.GIT_SSH_COMMAND += ' -o BatchMode=yes';
  if (!/-o ?ConnectTimeout=\d+/.test(out.GIT_SSH_COMMAND)) out.GIT_SSH_COMMAND += ' -o ConnectTimeout=10';
  return out;
}

/* `env` without the variables a hook sets to name its own repo: under GIT_DIR, `git -C <dir>` reads the hook's repo, not
   <dir>'s. */
const ownRepoEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|COMMON_DIR|OBJECT_DIRECTORY|PREFIX|NAMESPACE)$/.test(k)));

/* A child run in a process group of its own and, once it ends or runs past `timeout`, that whole group SIGKILLed: a
   child stopped alone left its own children running (PS2 re-review). spawnSync's result, with `over` where it ran past
   `timeout`. */
function runGroup(file, args, opts) {
  const r = spawnSync(file, args, { ...opts, detached: true, killSignal: 'SIGKILL' });
  if (r.pid) try { process.kill(-r.pid, 'SIGKILL'); } catch { /* the group is gone */ }
  return { ...r, over: !!(r.error && r.error.code === 'ETIMEDOUT') };
}

/* git in `dir`, its output trimmed, a name with a letter outside ASCII as it is; throws where git fails, what it said in the error's `stderr`. */
const gitIn = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'core.quotePath=off', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/* Why a git call failed, from its result `r` (`over` where it ran past `ms`): each ref it refused, by git's own "! " line;
   else its last line that says an error and what stood above it, ssh's own word where ssh failed; else its last line.
   Never its last line first: that is advice ("and the repository exists."), whatever went wrong. */
function whyOf(r, ms) {
  if (r.over) return `timed out after ${ms / 1000} s`;
  const lines = (r.stderr || '').split('\n').map((l) => l.trim().replace(/\s+/g, ' ')), refused = lines.filter((l) => l.startsWith('! '));
  if (refused.length) return refused.join('; ');
  const at = lines.findLastIndex((l) => /^(fatal|error): /.test(l));
  return (at < 0 ? lines.filter(Boolean).slice(-1) : lines.slice(Math.max(0, at - 1), at + 1).filter(Boolean)).join('; ') || `git exited ${r.status}`;
}

/* git in `dir` that reads or writes a remote: quiet, bounded (`ms`, else ORIGIN_TIMEOUT_MS), its group killed past it;
   runGroup's result, with `why` where it failed (whyOf). */
function quietGit(dir, args, { ms = originTimeoutMs(), env = process.env } = {}) {
  const r = runGroup('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: ms, env: quietEnv(dir, env) });
  return r.status === 0 ? r : { ...r, why: whyOf(r, ms) };
}

module.exports = { originTimeoutMs, fetchTimeoutMs, quietEnv, ownRepoEnv, runGroup, gitIn, whyOf, quietGit };
