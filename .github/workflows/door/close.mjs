/*
 * The door's last job: a piece back to its request with what failed, or onto main. Runs no piece code. It joins again
 * from the three facts, holds the hash to the one the parts proved, and pushes that commit only, as a fast-forward of the
 * main it was joined onto: main moves only to a tested tip (bors' rule). Where main moved meanwhile (the old land, bin/land,
 * still pushes beside the door), nothing is pushed and the piece is taken again onto the new main.
 *
 *   node .github/workflows/door/close.mjs    with the pick's outputs, REFUSES (its refusals), PARTS (the parts' verdict),
 *                                            REFUSED (what they told, door/refused.mjs), KEY (DOOR_KEY), GH_TOKEN
 *
 * Then, while a marked request is left, it wakes the door: a run never carries a request, it takes the oldest.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gitIn, join, pushWithKey } from './join.mjs';
import { waiting } from './pick.mjs';
import { hush } from './refused.mjs';
import { TRIAL, standIn } from './turn.mjs';

/* What the door does with a piece, from what it reads now: `drop` (closed, or its mark taken off), `again` (its branch
   moved, or main did, while it was proven), `back` (with why: the pick's refusals, W1.6, first), or `push`. */
export function verdict({ pull, HEAD, MARK, conflict, parts, mainNow, MAIN, refuses = [] }) {
  if (pull.state !== 'open' || !pull.labels.some((l) => l.name === MARK)) return { act: 'drop', why: 'closed, or its mark was taken off' };
  if (pull.head.sha !== HEAD) return { act: 'again', why: `${pull.head.sha} was pushed while ${HEAD} was proven` };
  if (refuses.length) return { act: 'back', why: 'the door refuses it', lines: refuses };
  const untaken = conflict.find((f) => f.startsWith('the door could not take it')); // pick's catch, not a file
  if (untaken) return { act: 'back', why: 'the door could not take it', lines: [untaken] };
  if (conflict.length) return { act: 'back', why: 'it conflicts with main', lines: conflict.map((f) => `conflict in ${f}`) };
  if (parts !== 'success') return { act: 'back', why: `its check is ${parts === 'failure' ? 'red' : `"${parts}"`}` };
  if (mainNow !== MAIN) return { act: 'again', why: `main moved to ${mainNow} while it was proven on ${MAIN}` };
  return { act: 'push' };
}
/* The door's answer to a piece it sends back: why, then one refused: list, which bin/ship (tools/shared/ship.mjs) reads. */
export const answer = (why, lines, MARK) => `**Not merged: ${why}.** Mend it, push, and ask again (bin/ship, or the label \`${MARK}\` back).\n\nrefused:\n\`\`\`text\n${lines.join('\n')}\n\`\`\``;
/* The run's failed jobs and their failed steps, a line each: where the parts told nothing (a part that never ran). */
export const failedLines = (jobs) => jobs.filter((j) => j.conclusion === 'failure').flatMap((j) => [j.name, ...(j.steps || []).filter((s) => s.conclusion === 'failure').map((s) => `  ${s.name}`)]);

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const { GITHUB_REPOSITORY: R, GITHUB_SERVER_URL: S, GITHUB_RUN_ID: RUN, N, HEAD, MAIN, SHA, MARK, WAKE, KEY, PARTS } = process.env;
  delete process.env.KEY;
  hush();
  const git = gitIn('.');
  const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8', maxBuffer: 1e9 }), api = (...a) => JSON.parse(gh('api', ...a) || 'null');
  const plain = (s) => String(s).replaceAll('`', "'").slice(0, 400); // inside a fence: names nobody, renders nothing
  const trial = N === TRIAL; // a new door's test change (turn.mjs): no request to answer, the settle tells its piece
  const unmark = () => trial || gh('api', '-X', 'DELETE', `repos/${R}/issues/${N}/labels/${MARK}`);
  const say = (body) => trial ? console.log(body) : api(`repos/${R}/issues/${N}/comments`, '-f', `body=${body}\n\n[The door's run](${S}/${R}/actions/runs/${RUN}), on ${HEAD.slice(0, 9)}`);
  const mainNow = () => git('ls-remote', 'origin', 'refs/heads/main').split('\t')[0];
  const run = () => {
    const v = verdict({ pull: trial ? standIn(HEAD, MARK) : api(`repos/${R}/pulls/${N}`), HEAD, MARK, conflict: JSON.parse(process.env.CONFLICT || '[]'), parts: PARTS, mainNow: mainNow(), MAIN, refuses: JSON.parse(process.env.REFUSES || '[]') });
    if (v.act === 'drop' || v.act === 'again') { console.log(`${v.act.toUpperCase()} #${N}: ${v.why}`); return v.act; }
    if (v.act === 'back') {
      const told = JSON.parse(process.env.REFUSED || '[]');
      const lines = v.lines || (told.length ? told : failedLines(api(`repos/${R}/actions/runs/${RUN}/jobs?per_page=100`).jobs));
      say(answer(v.why, lines.map(plain), MARK));
      unmark();
      return console.log(`BACK #${N}: ${v.why}\n${lines.join('\n')}`);
    }
    const made = join(process.env);
    if (made.sha !== SHA) throw new Error(`joined to ${made.sha || `a conflict in ${made.conflict}`}, proven was ${SHA}`);
    try {
      pushWithKey(KEY, `${SHA}:refs/heads/main`);
    } catch (e) {
      if (mainNow() !== MAIN) { console.log(`AGAIN #${N}: main moved while the door pushed`); return 'again'; }
      throw e;
    }
    console.log(`MERGED #${N} as ${SHA}`);
    return 'merged';
  };
  // a throw goes back to its session like a red, so the label comes off and the pieces behind it are still woken
  let end = 'back';
  try { end = run() || 'back'; } catch (e) {
    process.exitCode = 1;
    console.log(`BACK #${N}: the door failed: ${e.message}`);
    // the label first, on its own: a comment that fails must not leave the piece to be picked again
    try { unmark(); } catch (f) { console.log(`and its label stayed on: ${f.message}`); }
    try { say(`**Not merged: the door failed on it.** Ask again with the label \`${MARK}\` once it is mended.\n\n\`\`\`text\n${plain(e.message)}\n\`\`\``); } catch (f) { console.log(`and its answer failed too: ${f.message}`); }
  }
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `end=${end}\n`); // the settle reads it: a trial is taken again only on this "again"
  const pulls = JSON.parse(gh('api', '--paginate', '--slurp', `repos/${R}/pulls?state=open&base=main&per_page=100`)).flat();
  // the next run takes the oldest marked piece: wake it when that is another piece, or this one asked again because
  // main moved; this piece still first for any other reason (its label's removal failed) waits for the hourly run
  const left = waiting(pulls, R, MARK).filter((p) => !(end === 'merged' && p.number === Number(N))); // merged, GitHub may list it open a while: pick skips it as on main
  if (left.length && (end === 'again' || left[0].number !== Number(N))) { gh('workflow', 'run', WAKE, '-R', R, '--ref', 'main'); console.log(`woke the door for ${left.map((p) => `#${p.number}`).join(' ')}`); }
}
