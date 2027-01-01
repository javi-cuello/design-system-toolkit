/*
 * Which door runs (plan wow, W1.4): a new version of the door takes over only after its own code has landed a test change;
 * until then the live one lands every piece. The door is its scripts (this folder) and check-parts.yml, run from the tag
 * door-live, and the toolkit tools its pick runs (TOOLS) with them; door.yml is the shell that calls them, live on its
 * merge. A piece that changes the door lands through the live one, then its version is tagged door-next and a marker commit put on the branch door/next: the next run is that
 * version's trial, its pick, parts and close at door-next, landing the marker; this script, always the live door's, then
 * moves door-live to it, or sets door-next back to door-live and tells the piece's request. Only this script writes the two
 * tags, and both always stand.
 *
 *   node turn.mjs --turn      GITHUB_OUTPUT gets mode (live or next), ref (the commit this run's door code is taken
 *                             from) and live (door-live's, the settle's)
 *   node turn.mjs --settle    after the close, with MODE, MAIN, SHA, N, KEY, GH_TOKEN: moves, drops, tries or does nothing
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gitIn, pushWithKey } from './join.mjs';

export const TRIAL = 'trial';
const BRANCH = 'door/next';
const DOOR = [/^\.github\/workflows\/door\//, /^\.github\/workflows\/(check-parts|door)\.yml$/];

/* The toolkit's own tools the pick's refusals run (W1.6): door.yml takes them out with the door's code at its ref, never
   main's, so they too change only through a trial. */
export const TOOLS = { worktree: 'tools/shared/worktree.mjs', redFirst: 'tools/toolkit-check/red-first.mjs', widened: 'tools/toolkit-check/widened.mjs', saysGenerated: 'tools/toolkit-check/says-generated.mjs', looseEnds: 'tools/claude-hooks/loose-ends.mjs' };
/* The data files those tools read beside their imports, which an import closure cannot see (red-first.mjs reads loose-ends.json). */
const READS = ['tools/claude-hooks/loose-ends.json'];
/* Every file the tools run through in `tree` (its own import-closure.mjs, and READS), relative to it. */
export async function toolFiles(tree) {
  if (!tree) throw new Error("no tree of the door's own tools (DOOR_TREE)");
  const { importClosure } = await import(pathToFileURL(path.join(tree, 'tools/shared/import-closure.mjs')).href);
  return [...importClosure(Object.values(TOOLS).map((f) => path.join(tree, f))).map((f) => path.relative(tree, f)), ...READS];
}

/* A change to the door: its scripts, the check in parts, or door.yml (the shell, live on its merge: its trial still tells
   the piece when the new shell cannot land a test change), and `tools`, the files its tools run through (toolFiles). */
export const touchesDoor = (files, tools = []) => files.some((f) => DOOR.some((d) => d.test(f)) || tools.includes(f));

/* The run's door from the two tags' commits: a candidate's trial while door-next is ahead of door-live, else door-live.
   Both tags always stand (door.yml names both, and GitHub resolves every called workflow's ref before a run starts): with
   no candidate, door-next is door-live. */
export function turnOf({ live, next }) {
  if (!live || !next) throw new Error('door-live and door-next must both be tagged (once by hand, at the door\'s first commit)');
  return next !== live ? { mode: 'next', ref: next } : { mode: 'live', ref: live };
}

/* After the close: a trial that landed moves door-live; one the close said "again" of (main moved while it was proven
   or pushed) is taken again; one that did not land otherwise is dropped, a failed close included, even where main moved
   beside it (report 75797eff: main moving alone is no close's "again"); a door piece the live door landed is tried next;
   anything else turns nothing. */
export function settleOf({ mode, landed, closed = '', files = [], tools = [] }) {
  if (mode === 'next') return { act: landed ? 'move' : closed === 'again' ? 'again' : 'drop' };
  return { act: landed && touchesDoor(files, tools) ? 'try' : 'none' };
}

/* The request a trial's close reads in place of one: open, marked, its head the marker. */
export const standIn = (head, mark) => ({ state: 'open', labels: [{ name: mark }], head: { sha: head } });

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const { GITHUB_REPOSITORY: R, GITHUB_SERVER_URL: S, GITHUB_RUN_ID: RUN, GITHUB_OUTPUT, MODE, MAIN, SHA, N, KEY, WAKE, CLOSED } = process.env;
  delete process.env.KEY;
  const git = gitIn('.'), remote = (ref) => git('ls-remote', 'origin', ref).split('\t')[0] || null;
  // a tag's commit, peeled: an annotated tag's own id is not its commit's
  const tag = (name) => { const l = git('ls-remote', 'origin', `refs/tags/${name}`, `refs/tags/${name}^{}`).split('\n').filter(Boolean); return (l.find((x) => x.endsWith('^{}')) || l[0] || '').split('\t')[0] || null; };
  if (process.argv[2] === '--turn') {
    const live = tag('door-live'), t = turnOf({ live, next: tag('door-next') });
    appendFileSync(GITHUB_OUTPUT, `mode=${t.mode}\nref=${t.ref}\nlive=${live}\n`);
    console.log(`this run's door: ${t.mode} at ${t.ref}`);
  } else if (process.argv[2] === '--settle') {
    const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' });
    const tell = (n, body) => gh('api', `repos/${R}/issues/${n}/comments`, '-f', `body=${body}\n\n[The door's run](${S}/${R}/actions/runs/${RUN})`);
    const wake = () => gh('workflow', 'run', WAKE, '-R', R, '--ref', 'main');
    const mainNow = remote('refs/heads/main'), marker = remote(`refs/heads/${BRANCH}`);
    git('fetch', '-q', 'origin', mainNow, ...(marker ? [marker] : []));
    // landed: a trial's marker on main (so a settle run again after one that failed reads the trial it settles), else the
    // piece this run closed
    const proof = MODE === 'next' ? marker : SHA;
    let landed = false;
    try { if (proof) { git('merge-base', '--is-ancestor', proof, mainNow); landed = true; } } catch { /* not on main */ }
    const files = landed ? git('diff', '--name-only', MAIN, SHA).split('\n').filter(Boolean) : [];
    // the files the live door's tools run through, in their tree (DOOR_TREE, door.yml)
    const tools = landed && MODE !== 'next' ? await toolFiles(process.env.DOOR_TREE) : [];
    const { act } = settleOf({ mode: MODE, landed, closed: CLOSED, files, tools }); // (CLOSED: the close's end, door.yml)
    console.log(`settle: ${act}`);
    if (act === 'move' || act === 'drop') {
      // the piece a trial tries is named in its marker's subject
      const n = marker && /#(\d+)/.exec(git('log', '-1', '--format=%s', marker))?.[1];
      const next = tag('door-next'), live = tag('door-live');
      if (act === 'move') {
        pushWithKey(KEY, '--atomic', '--force', `${next}:refs/tags/door-live`, ...(marker ? [`:refs/heads/${BRANCH}`] : []));
        if (n) tell(n, `**The door took over at ${next.slice(0, 9)}**: its own code landed its test change.`);
      } else {
        pushWithKey(KEY, '--atomic', '--force', `${live}:refs/tags/door-next`, ...(marker ? [`:refs/heads/${BRANCH}`] : []));
        if (n) tell(n, `**The door's new version did not take over**: its code did not land its test change, so door-live stays at ${String(live).slice(0, 9)}. Mend the door and ship it again.`);
        wake(); // the pieces that waited on the trial go on at door-live
      }
    } else if (act === 'try') {
      for (const who of ['AUTHOR', 'COMMITTER']) Object.assign(process.env, { [`GIT_${who}_NAME`]: 'door', [`GIT_${who}_EMAIL`]: 'door@localhost' });
      const mark = git('commit-tree', `${mainNow}^{tree}`, '-p', mainNow, '-m', `The door's trial for #${N}: its new version lands this marker before it takes over`);
      pushWithKey(KEY, '--atomic', '--force', `${mainNow}:refs/tags/door-next`, `${mark}:refs/heads/${BRANCH}`);
      wake();
      console.log(`door-next at ${mainNow}; its trial is the next run`);
    } else if (act === 'again') wake(); // the trial is taken again on the new main
  }
}
