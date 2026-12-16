/*
 * tools/shared/quiet-git.cjs — git that never waits on a person, and its bound: the one owner (project separation review).
 *
 * Every read or write of a remote the toolkit makes unattended (a freeze's origin read, the daily machines read, a land's
 * push, closing's fetch, a pin's fetch, the upgrade notices' clone) runs with quietEnv, and a read of origin with
 * ORIGIN_TIMEOUT_MS as its bound, in a process group of its own killed whole past it (runGroup): a hung ssh goes with git.
 * Node's own modules alone, so pin.mjs may load it before its hand-off. Tested by shared/test-machines.mjs,
 * project-check/test-pin.mjs and snapshot/test-judged-homes.mjs.
 */
const { spawnSync } = require('child_process');

/* How long one read of origin may take (TOOLKIT_ORIGIN_TIMEOUT_MS, 20 s): a listing is a few lines and a fetch the objects
   a clone lacks, so a read past it is waiting on a person (a prompt) or a dead link. */
const originTimeoutMs = () => Number(process.env.TOOLKIT_ORIGIN_TIMEOUT_MS) || 20000;

/* `env` with git never prompting: no terminal prompt, no credential dialog (credential.interactive=never, added to the
   GIT_CONFIG_* list the environment holds; GCM_INTERACTIVE for the older manager), ssh in batch mode with a connect
   timeout, keeping the ssh command git would run (GIT_SSH_COMMAND, else `repo`'s core.sshCommand, else ssh). GIT_SSH is
   left alone: a program named there may take no ssh options. Calling it again on its own output adds nothing. */
function quietEnv(repo, env = process.env) {
  const out = { ...env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' };
  const n = Number(env.GIT_CONFIG_COUNT) || 0;
  if (![...Array(n).keys()].some((i) => env[`GIT_CONFIG_KEY_${i}`] === 'credential.interactive')) Object.assign(out, { GIT_CONFIG_COUNT: String(n + 1), [`GIT_CONFIG_KEY_${n}`]: 'credential.interactive', [`GIT_CONFIG_VALUE_${n}`]: 'never' });
  if (!env.GIT_SSH) {
    const own = env.GIT_SSH_COMMAND ? '' : repo ? (spawnSync('git', ['-C', repo, 'config', 'core.sshCommand'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).stdout || '').trim() : '';
    const ssh = env.GIT_SSH_COMMAND || own || 'ssh';
    out.GIT_SSH_COMMAND = /-o BatchMode=yes/.test(ssh) ? ssh : `${ssh} -o BatchMode=yes -o ConnectTimeout=10`;
  }
  return out;
}

/* A child run in a process group of its own and, once it ends or runs past `timeout`, that whole group SIGKILLed: a
   child stopped alone left its own children running (PS2 re-review). spawnSync's result, with `over` where it ran past
   `timeout`. */
function runGroup(file, args, opts) {
  const r = spawnSync(file, args, { ...opts, detached: true, killSignal: 'SIGKILL' });
  if (r.pid) try { process.kill(-r.pid, 'SIGKILL'); } catch { /* the group is gone */ }
  return { ...r, over: !!(r.error && r.error.code === 'ETIMEDOUT') };
}

/* git in `dir` that reads or writes a remote: quiet, bounded (`ms`, else ORIGIN_TIMEOUT_MS), its group killed past it;
   runGroup's result. */
const quietGit = (dir, args, { ms = originTimeoutMs(), env = process.env } = {}) =>
  runGroup('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: ms, env: quietEnv(dir, env) });

module.exports = { originTimeoutMs, quietEnv, runGroup, quietGit };
