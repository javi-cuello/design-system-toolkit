/*
 * The door's first job: the oldest open request that carries the mark, joined onto main's newest commit. Runs no piece
 * code (git and the API only) and holds no secret and no write.
 *
 *   node .github/workflows/door/pick.mjs     in the checkout, with GITHUB_REPOSITORY, MARK, GITHUB_OUTPUT and GH_TOKEN
 *
 * With TRIAL_BRANCH set (a new door's trial, turn.mjs), it takes that branch's tip instead of a request.
 * Its outputs: n, main, head, at, sha (empty on a conflict or a refusal), conflict (a JSON list of files) and refused (a
 * JSON list of the door's refusals, W1.6, which close answers); none where nothing waits.
 * The refusals run the door's own tools (turn.mjs TOOLS: worktree.mjs fresh, red-first.mjs read and recordOf, widened.mjs
 * raisedIn and numbersOf, says-generated.mjs saysGenerated), from the tree door.yml takes out at the door's ref (DOOR_TREE), never main's checkout, so they change only by a trial.
 * The private-name refusal (namedIn) reads the door environment's secret DOOR_NAMES, project-names.sh's pattern: this
 * job takes that environment for it alone, and runs no piece code.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { changedIn, gitIn, join, oneLine } from './join.mjs';
import { hush } from './refused.mjs';
import { TRIAL, TOOLS, touchesDoor } from './turn.mjs';

/* The requests the door takes, oldest first: open, onto main, marked, and from a branch of this repository (a fork's
   branch is not ours to run). */
export const waiting = (pulls, repo, mark) => pulls
  .filter((p) => p.state === 'open' && p.base?.ref === 'main' && p.head?.repo?.full_name === repo && p.labels.some((l) => l.name === mark))
  .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.number - b.number);

/* The size a piece may have: COMMITS_MAX commits over main (W1.6's brief), and LINES_MAX lines changed, added and taken
   away, from its base. */
export const COMMITS_MAX = 4; // chosen (2026-12-31): plan wow W1.6, a piece is a few commits
export const LINES_MAX = 722; // chosen (2026-12-31): the 90th percentile of 598 pieces bin/land landed 2026-12-08 to 12-31 (land-history.jsonl)
const NAME = /^door\/[a-z0-9-]+$/;

/* Why its branch is refused, or '': a piece comes as door/<name> (bin/ship pushes it so). */
export const badName = (ref) => (NAME.test(ref || '') ? '' : `its branch ${ref} is no door/<name> (${NAME.source}): send it with bin/ship`);
/* Its size, refused: commits over main past COMMITS_MAX, lines changed past LINES_MAX (a squash of a big branch too). */
export const tooBig = (commits, lines) => [
  ...(commits > COMMITS_MAX ? [`${commits} commits over main, over ${COMMITS_MAX}: split it`] : []),
  ...(lines > LINES_MAX ? [`${lines} lines changed, over ${LINES_MAX}: split it (a file a script writes counts apart where it says so: says-generated.mjs)`] : []),
];
/* Its lines changed from `base` to `head`, added and taken away, and the files left out of them: each whose text at `head`
   says it is generated (says-generated.mjs saysGenerated, the door's own), which C3 then judges at the door's full check,
   so a false claim is refused there (report 1e13283f). A binary file counts nothing, as numstat gives it. */
export function linesChanged(git, base, head, saysGenerated) {
  const show = (f) => { try { return git('show', `${head}:${f}`); } catch { return ''; } }; // (gone at head: says nothing)
  let lines = 0; const generated = [];
  for (const entry of git('diff', '--numstat', '-z', '--no-renames', base, head).split('\0').filter(Boolean)) {
    const [added, taken, ...rest] = entry.split('\t'), file = rest.join('\t');
    if (saysGenerated(file, show(file))) generated.push(file); else lines += (Number(added) || 0) + (Number(taken) || 0);
  }
  return { lines, generated };
}
/* Its commits that another open request or door/* branch also holds (`others`: [{ name, commits }]), a line each. */
export const sharedWith = (mine, others) => mine.flatMap((c) => others.filter((o) => o.commits.includes(c)).map((o) => `commit ${c.slice(0, 10)} is also in ${o.name}`));
/* Why its request is refused for want of the line that says what it asks, or ''. */
export const noAsk = (body) => (/^Ask: \S/m.test(body || '') ? '' : 'its request has no "Ask:" line saying what it asks (bin/ship writes one)');
/* red-first.mjs read()'s lines ("<report>@<date> (<sha>): <lack>") for fixes among its own commits. The gap: a record
   written by hand passes too, since read() reruns nothing and only --prove, which runs piece code, shows a red; the pick
   runs none (test-red-first.mjs holds the case). */
export const unrecorded = (why, mine) => why.filter((w) => { const sha = /^\S+ \(([0-9a-f]+)\):/.exec(w)?.[1]; return sha && mine.some((c) => c.startsWith(sha)); }).map((w) => `fix ${w}`);
/* Why a bound it widens (widened.mjs raisedIn, E3) is refused, or '': a widened bound comes alone, its comment with it.
   `files`: [{ file, before, after }], every file it changes; `{ raisedIn, numbersOf }` widened.mjs's own. */
export function boundBeside(files, { raisedIn, numbersOf }) {
  const raised = files.flatMap((f) => raisedIn(f.file, f.before, f.after).map((b) => ({ name: b.name, file: f.file })));
  if (!raised.length) return '';
  const moved = raised.map((b) => `${b.name} in ${b.file}`), names = raised.map((b) => b.name);
  // (only the raised bounds' own lines and comments are set aside: any other line, a const included, is a change beside it)
  const rest = (t) => t.split('\n').filter((l) => !(numbersOf(l).length && names.some((n) => l.includes(n))) && !/^\s*(\/\/|\/\*|\*)/.test(l)).join('\n');
  return files.some((f) => rest(f.before) !== rest(f.after)) ? `it raises ${moved.join(', ')} beside other changes: a bound moves in a piece of its own` : '';
}
/* Why a change to the door is refused, or '': the door (turn.mjs touchesDoor: its scripts, door.yml, check-parts.yml)
   changes in a piece of its own, its suite beside it, so its trial tries the door alone. Its tools are not held so: a fix
   to one carries its own test. A fix's red record (red-first.mjs's own recordOf says which file is one) rides with it where
   it adds it (`added`), never one it edits or takes away. */
const SUITE = 'tools/shared/test-door.mjs';
export const doorBeside = (files, added, { recordOf }) => (touchesDoor(files) && files.some((f) => f !== SUITE && !(recordOf(f) && added.includes(f)) && !touchesDoor([f]))
  ? `it changes the door (${files.filter((f) => touchesDoor([f])).join(', ')}) beside other files: the door changes in a piece of its own, its suite (${SUITE}) with it` : '');
/* Where a piece carries a private project name, a line each, the name never said (the answer is public): its branch, a
   commit's message or its author's and committer's names and addresses (`messages` [{ sha, text }], both in the text),
   a path it adds or keeps (`files`, in git's order, a deleted one left out), or an added line (`added`, added-lines.mjs'
   [{ file, line, text }], read as text so a binary file hides nothing), matched case-insensitively by `names`,
   project-names.sh's pattern held as the door's secret DOOR_NAMES. A path that itself carries a name is said by its
   place in `files`, never written; so is one git quotes in its diff (a tab or quote in it), as a file it changes. A
   machine with no private projects sets a pattern that matches nothing (bin/door-names). The pattern is grep's, read as a JS
   RegExp: its \b counts only ASCII letters as a word's, so beside an accented letter it refuses more than grep, never
   less, while the names are ASCII (project-names.sh's are). With no names the door cannot judge, so it takes nothing; a pattern it cannot read is
   said without its text. A name only in a line taken away is no name carried. */
export function namedIn({ names, branch, messages, added, files }) {
  if (!String(names || '').trim()) return ["the door holds no private names (the secret DOOR_NAMES is unset or empty), so it can judge no piece and takes none"];
  let re; try { re = new RegExp(String(names).trim(), 'i'); } catch { return ['the secret DOOR_NAMES is no pattern the door can read (its text is not repeated here): set it again from project-names.sh']; }
  return [
    ...(re.test(branch) ? ['its branch name carries a private project name'] : []),
    ...messages.filter((m) => re.test(m.text)).map((m) => `commit ${m.sha.slice(0, 10)}'s message, author or committer carries a private project name`),
    ...files.filter((f) => re.test(f)).map((f) => `the path of a file it changes carries a private project name (${files.indexOf(f) + 1} of its ${files.length} files, in git's order)`),
    ...added.filter((a) => re.test(a.text)).map((a) => `${re.test(a.file) || !files.includes(a.file) ? `${files.includes(a.file) ? `file ${files.indexOf(a.file) + 1} of its ${files.length}` : 'a file it changes'}, line ${a.line},` : `${a.file}:${a.line}`} carries a private project name`),
  ];
}
/* What namedIn reads of a piece from `base` to `head`: the paths it adds or keeps, its added lines read as text (a
   binary file's included, no textconv or external diff of the repo's run), and each commit's author, committer and
   message, paths written as they are (-z for the list, core.quotePath off for the diff, so a name in an accented path is seen). `addedLines`:
   added-lines.mjs', a door tool. Its limit: text in UTF-16 or compressed bytes is not decoded, as the local hooks'
   grep does not decode it either. */
export const carried = (git, base, head, addedLines) => ({
  files: git('diff', '--name-only', '-z', '--no-renames', '--diff-filter=d', base, head).split('\0').filter(Boolean),
  added: addedLines(git('-c', 'core.quotePath=false', 'diff', '-U0', '--text', '--no-renames', '--no-ext-diff', '--no-textconv', base, head)),
  messages: git('rev-list', `${base}..${head}`).split('\n').filter(Boolean).map((sha) => ({ sha, text: git('log', '-1', '--format=%an <%ae>%n%cn <%ce>%n%B', sha) })),
});
/* Every refusal of a piece, a line each; none, it is taken. */
export const refusalsOf = ({ branch, body, commits, lines, shared, unrecorded: fixes, bound, door }) => [badName(branch), ...tooBig(commits, lines), ...shared, noAsk(body), ...fixes, bound, door].map(oneLine).filter(Boolean);
/* The door's own tools, from the tree door.yml takes out at its ref (`tree`, DOOR_TREE). */
export async function toolsAt(tree) {
  if (!tree) throw new Error("no tree of the door's own tools (DOOR_TREE)");
  const at = (f) => import(pathToFileURL(path.join(tree, f)).href);
  const [{ fresh }, redFirst, { raisedIn, numbersOf }, { saysGenerated }, { addedLines }] = await Promise.all([at(TOOLS.worktree), at(TOOLS.redFirst), at(TOOLS.widened), at(TOOLS.saysGenerated), at(TOOLS.addedLines)]);
  return { fresh, redFirst, raisedIn, numbersOf, saysGenerated, addedLines };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return realpathSync(process.argv[1]); } catch { return null; } })()) {
  const { GITHUB_REPOSITORY: R, MARK, GITHUB_OUTPUT } = process.env, git = gitIn('.');
  hush();
  const out = (o) => { for (const [k, v] of Object.entries(o)) appendFileSync(GITHUB_OUTPUT, `${k}=${v}\n`); };
  const pulls = JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', `repos/${R}/pulls?state=open&base=main&per_page=100`], { encoding: 'utf8', maxBuffer: 1e9 })).flat();
  // a new door's trial (turn.mjs) is this run's only piece: its marker commit on its branch, under the stand-in number
  const list = process.env.TRIAL_BRANCH ? [{ number: TRIAL, head: { sha: git('ls-remote', 'origin', `refs/heads/${process.env.TRIAL_BRANCH}`).split('\t')[0] } }] : waiting(pulls, R, MARK);
  console.log(`waiting: ${list.map((p) => `#${p.number}`).join(' ') || 'none'}`);
  git('fetch', '-q', 'origin', 'main');
  const MAIN = git('rev-parse', 'FETCH_HEAD');
  /* What the door refuses of a piece before its join, a line each (refusalsOf, less its unrecorded fixes, read on the join). */
  const before = (p, HEAD, { fresh, saysGenerated, addedLines, ...tools }) => {
    const base = git('merge-base', MAIN, HEAD);
    // (a piece that carries a private name is answered with that alone: every other refusal, log line or conflict would
    // write its paths and branch in public)
    const named = namedIn({ names: process.env.DOOR_NAMES, branch: p.head.ref, ...carried(git, base, HEAD, addedLines) });
    if (named.length) return { named };
    const mine = fresh('.', HEAD);
    if (!mine) throw new Error(`git could not read ${p.head.ref}'s own commits`);
    const { lines, generated } = linesChanged(git, base, HEAD, saysGenerated);
    if (generated.length) console.log(oneLine(`#${p.number} counts apart what says it is generated: ${generated.join(', ')}`));
    const doors = git('ls-remote', 'origin', 'refs/heads/door/*').split('\n').filter(Boolean).map((l) => l.split('\t')).map(([sha, ref]) => ({ name: ref.replace('refs/heads/', ''), sha }));
    const others = [...pulls.filter((q) => q.number !== p.number).map((q) => ({ name: `#${q.number}`, sha: q.head.sha })), ...doors.filter((d) => d.name !== p.head.ref)]
      .filter((o, i, all) => all.findIndex((x) => x.sha === o.sha) === i)
      // (another branch's name is written in a shared-commit refusal, so one that carries a private name is not)
      .map((o) => (namedIn({ names: process.env.DOOR_NAMES, branch: o.name, messages: [], files: [], added: [] }).length ? { ...o, name: 'another door branch' } : o))
      .map((o) => {
        try { git('fetch', '-q', 'origin', o.sha); } catch { return null; } // gone since it was listed
        const commits = fresh('.', o.sha);
        if (!commits) throw new Error(`git could not read ${o.name}'s own commits`);
        return { name: o.name, commits };
      }).filter(Boolean);
    const show = (at, f) => { try { return git('show', `${at}:${f}`); } catch { return ''; } };
    const files = changedIn(git, base, HEAD).map((file) => ({ file, before: show(base, file), after: show(HEAD, file) }));
    return { mine, facts: { branch: p.head.ref, body: p.body, commits: mine.length, lines, shared: sharedWith(mine, others), unrecorded: [], bound: boundBeside(files, tools), door: doorBeside(files.map((f) => f.file), changedIn(git, base, HEAD, '--diff-filter=A'), tools.redFirst) } };
  };
  for (const p of list) {
    const HEAD = p.head.sha, N = p.number, AT = Math.floor(Date.now() / 1000);
    // any throw while taking it (its fetch, its join, its tools' import, its refusals' reading) goes back like a conflict, so close answers it and takes the label off
    let made, refused = [], tools;
    try {
      git('fetch', '-q', 'origin', HEAD);
      try { git('merge-base', '--is-ancestor', HEAD, MAIN); console.log(`#${N} is on main already`); continue; } catch { /* not on main: the door's to take */ }
      if (N !== TRIAL) tools = await toolsAt(process.env.DOOR_TREE); // a trial's marker commit is the door's own, no request's
      // (a trial's marker carries nothing to judge, but a door that cannot read its names must not take over, W1.4)
      const judged = tools ? before(p, HEAD, tools) : { named: namedIn({ names: process.env.DOOR_NAMES, branch: '', messages: [], files: [], added: [] }) };
      if (judged.named?.length) { refused = judged.named; made = {}; } else {
        made = join({ MAIN, HEAD, AT, N });
        if (tools && made.sha) judged.facts.unrecorded = unrecorded(tools.redFirst.read('.').why, judged.mine);
        refused = tools ? refusalsOf(judged.facts) : [];
      }
    } catch (e) { made = { conflict: [`the door could not take it: ${String(e.message).split('\n')[0]}`] }; }
    const { conflict = [] } = made, sha = refused.length ? '' : made.sha || '';
    out({ n: N, main: MAIN, head: HEAD, at: AT, sha, conflict: JSON.stringify(conflict), refused: JSON.stringify(refused) });
    console.log(`took #${N} at ${HEAD}: ${refused.length ? `refused: ${refused.join('; ')}` : sha || `a conflict in ${conflict.join(', ')}`}`);
    break;
  }
}
