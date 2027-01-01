/*
 * A piece joined onto main (door.yml). The same three facts, main's commit, the piece's tip and the time it was taken, give
 * the same commit hash on every machine, so what the parts proved is, to the byte, what `close` pushes: nothing passes
 * between the jobs but the hash. A merge, never a rebase: the piece's own commits keep their hashes, so GitHub marks its
 * request merged when they reach main, and that hour is the measure's live (tools/shared/door-time.mjs).
 *
 *   node .github/workflows/door/join.mjs [<dir>]   with MAIN, HEAD, AT and N set: joins there, exit 1 unless it made SHA
 *
 * Lives under .github/workflows/, as every door script does: a token without the workflows right cannot change it
 * (door-trial r3: the same push into a plain folder was accepted).
 */
import { execFileSync } from 'node:child_process';
import { realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// (hooks off: a piece's hooks never run in the door's jobs; only the end is trimmed, as a file's name may open with a space)
export const gitIn = (dir) => (...a) => execFileSync('git', ['-C', dir, '-c', 'core.hooksPath=/dev/null', ...a], { encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();

/* The files changed from `from` to `to`, a moved one under both its names, each name as it is: without -z git puts one with
   a letter outside ASCII in quotes, and no reader knows it then (`how`: more of git diff's own options). */
export const changedIn = (git, from, to, ...how) => git('diff', '--name-only', '-z', '--no-renames', ...how, from, to).split('\0').filter(Boolean);

/* Words the door says, in one line: a file's name may hold a line break, and the runner reads a line that opens with :: as
   a command. Taken where the words are made, as the pick, the close and the request's answer all print them. */
export const oneLine = (words) => words.replace(/[\r\n]+/g, ' ');

/* { sha } of the join, or { conflict: [files] } where the piece does not merge onto main. */
export function join({ MAIN, HEAD, AT, N }, dir = '.') {
  const git = gitIn(dir);
  for (const who of ['AUTHOR', 'COMMITTER']) Object.assign(process.env, { [`GIT_${who}_NAME`]: 'door', [`GIT_${who}_EMAIL`]: 'door@localhost', [`GIT_${who}_DATE`]: `${AT} +0000` });
  git('fetch', '-q', 'origin', MAIN, HEAD);
  git('checkout', '-q', '--force', '--detach', MAIN);
  try { git('merge', '-q', '--no-ff', '-m', `Request #${N} through the door`, HEAD); } catch (e) {
    const files = git('diff', '--name-only', '-z', '--diff-filter=U').split('\0').filter(Boolean);
    if (!files.length) throw e;
    git('merge', '--abort');
    return { conflict: files.map(oneLine) };
  }
  return { sha: git('rev-parse', 'HEAD') };
}

/* Pushes refspecs with the door's key (DOOR_KEY, a write deploy key; never GITHUB_TOKEN, whose push starts no workflow on
   main): GitHub's own list of its host keys, over TLS, under the runner's own temp, never the piece's tree, where a folder
   or a link named hosts would stop the write; the key stays in an agent's memory, never in a file. */
export function pushWithKey(key, ...refspecs) {
  const hosts = `${process.env.RUNNER_TEMP || '/tmp'}/door-hosts`;
  writeFileSync(hosts, execFileSync('gh', ['api', 'meta', '--jq', '.ssh_keys[]|"github.com "+.'], { encoding: 'utf8' }));
  execFileSync('bash', ['-c', 'eval "$(ssh-agent)" >/dev/null; ssh-add -q -; GIT_SSH_COMMAND="ssh -o UserKnownHostsFile=$HOSTS" git -c core.hooksPath=/dev/null push -q "git@github.com:$GITHUB_REPOSITORY.git" "$@"; x=$?; ssh-agent -k >/dev/null; exit $x', 'push', ...refspecs], { input: `${key.trim()}\n`, stdio: ['pipe', 'inherit', 'inherit'], env: { ...process.env, HOSTS: hosts } });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const { sha, conflict } = join(process.env, process.argv[2] || '.');
  if (sha !== process.env.SHA) { console.error(`join: made ${sha || `a conflict in ${conflict}`}, the door proved ${process.env.SHA}`); process.exit(1); }
  console.log(`joined #${process.env.N}: ${sha}`);
}
