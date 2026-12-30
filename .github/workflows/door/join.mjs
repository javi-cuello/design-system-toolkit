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
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// (hooks off: a piece's hooks never run in the door's jobs)
export const gitIn = (dir) => (...a) => execFileSync('git', ['-C', dir, '-c', 'core.hooksPath=/dev/null', ...a], { encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] }).trim();

/* { sha } of the join, or { conflict: [files] } where the piece does not merge onto main. */
export function join({ MAIN, HEAD, AT, N }, dir = '.') {
  const git = gitIn(dir);
  for (const who of ['AUTHOR', 'COMMITTER']) Object.assign(process.env, { [`GIT_${who}_NAME`]: 'door', [`GIT_${who}_EMAIL`]: 'door@localhost', [`GIT_${who}_DATE`]: `${AT} +0000` });
  git('fetch', '-q', 'origin', MAIN, HEAD);
  git('checkout', '-q', '--force', '--detach', MAIN);
  try { git('merge', '-q', '--no-ff', '-m', `Request #${N} through the door`, HEAD); } catch (e) {
    const files = git('diff', '--name-only', '--diff-filter=U');
    if (!files) throw e;
    git('merge', '--abort');
    return { conflict: files.split('\n') };
  }
  return { sha: git('rev-parse', 'HEAD') };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const { sha, conflict } = join(process.env, process.argv[2] || '.');
  if (sha !== process.env.SHA) { console.error(`join: made ${sha || `a conflict in ${conflict}`}, the door proved ${process.env.SHA}`); process.exit(1); }
  console.log(`joined #${process.env.N}: ${sha}`);
}
