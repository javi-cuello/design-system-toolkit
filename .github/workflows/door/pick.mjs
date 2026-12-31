/*
 * The door's first job: the oldest open request that carries the mark, joined onto main's newest commit. Runs no piece
 * code (git and the API only) and holds no secret and no write.
 *
 *   node .github/workflows/door/pick.mjs     in the checkout, with GITHUB_REPOSITORY, MARK, GITHUB_OUTPUT and GH_TOKEN
 *
 * With TRIAL_BRANCH set (a new door's trial, turn.mjs), it takes that branch's tip instead of a request.
 * Its outputs: n, main, head, at, sha (empty on a conflict) and conflict (a JSON list of files); none where nothing waits.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gitIn, join } from './join.mjs';
import { TRIAL } from './turn.mjs';

/* The requests the door takes, oldest first: open, onto main, marked, and from a branch of this repository (a fork's
   branch is not ours to run). */
export const waiting = (pulls, repo, mark) => pulls
  .filter((p) => p.state === 'open' && p.base?.ref === 'main' && p.head?.repo?.full_name === repo && p.labels.some((l) => l.name === mark))
  .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.number - b.number);

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const { GITHUB_REPOSITORY: R, MARK, GITHUB_OUTPUT } = process.env, git = gitIn('.');
  const out = (o) => { for (const [k, v] of Object.entries(o)) appendFileSync(GITHUB_OUTPUT, `${k}=${v}\n`); };
  const pulls = JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', `repos/${R}/pulls?state=open&base=main&per_page=100`], { encoding: 'utf8', maxBuffer: 1e9 })).flat();
  // a new door's trial (turn.mjs) is this run's only piece: its marker commit on its branch, under the stand-in number
  const list = process.env.TRIAL_BRANCH ? [{ number: TRIAL, head: { sha: git('ls-remote', 'origin', `refs/heads/${process.env.TRIAL_BRANCH}`).split('\t')[0] } }] : waiting(pulls, R, MARK);
  console.log(`waiting: ${list.map((p) => `#${p.number}`).join(' ') || 'none'}`);
  git('fetch', '-q', 'origin', 'main');
  const MAIN = git('rev-parse', 'FETCH_HEAD');
  for (const p of list) {
    const HEAD = p.head.sha, N = p.number, AT = Math.floor(Date.now() / 1000);
    // any throw while taking it (its fetch, its join) goes back like a conflict, so close answers it and takes the label off
    let made;
    try {
      git('fetch', '-q', 'origin', HEAD);
      try { git('merge-base', '--is-ancestor', HEAD, MAIN); console.log(`#${N} is on main already`); continue; } catch { /* not on main: the door's to take */ }
      made = join({ MAIN, HEAD, AT, N });
    } catch (e) { made = { conflict: [`the door could not take it: ${String(e.message).split('\n')[0]}`] }; }
    const { sha = '', conflict = [] } = made;
    out({ n: N, main: MAIN, head: HEAD, at: AT, sha, conflict: JSON.stringify(conflict) });
    console.log(`took #${N} at ${HEAD}: ${sha || `a conflict in ${conflict.join(', ')}`}`);
    break;
  }
}
