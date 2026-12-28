/*
 * tools/shared/phase-checkout.mjs — what a stage's work left behind, asked once its exit passed (toolkit-standard §D 28):
 * `bin/status --checkout <stage>[,<stage>] [--plan <file>]` (status.mjs). `/checkout` closes a session; this closes a
 * phase. Eight lines, each read by a command, each { line, items, unread }: `items` what is left, by name; `unread` why
 * a line could not be read, which refuses like something left and is never "none".
 *
 * Whose work: the plan's sessions (sessionsOf: the id in the plan's file name, and in each name it is on record at), by
 * the worktrees they made (worktree.mjs made), the `Claude-Session:` trailer of a commit (its ids there are in their
 * transcripts), and the files they wrote (their gates state).
 * What another session made is left out. What nobody can be told to have made is listed "owner not known".
 *
 * A leftover of a later stage is carried by a line of the plan, and shown as carried:
 *   Carried: <worktree|branch|stash|copy|tag|commit|file|report|library|review point> <name> to S<n>: <reason>
 * `Signed: <session> <id>: <reason>` tells a session's commits by its trailer's id where its transcript is gone, and names a
 * session of the plan its file does not.
 * It holds only while S<n> is still to run: in this plan where its table has that row, else in a shared plan (another
 * session's plan has stages of the same names, and says nothing of this one's). A report's own hold is judged by its
 * own rule, any open plan (stages.mjs stagesToRun). A worktree carried carries its branch. `Dropped: <commit>: <reason>` is right for a branch's commit alone.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { lacking } from './machines.mjs';
import { madeOr, mainOf } from './worktree.mjs';
import { PROJECTS, worktreeOwner } from '../claude-hooks/owners.mjs';
import { stateDir } from '../claude-hooks/state-dir.mjs';
import { UNREAD, principleAnswers, principleList, heldStage } from '../claude-hooks/moves.mjs';
import { placesOf, planTitle, reportState, shown as shownText } from '../claude-hooks/stages.mjs';

const req = createRequire(import.meta.url);
const KINDS = 'worktree|branch|stash|copy|tag|commit|file|report|library|review point';
const UNKNOWN = 'owner not known';
const MINE = /^\.(?:land$|at-)/; // the toolkit's own worktrees: bin/land's, and worktree.mjs temp()'s

/* The plan's own lines, those shown: { carried: [{ kind, name, stage, why }], dropped: [name], signs: [{ session, id }], unread }, `unread`
   each that starts as one of them and does not read ("Dropped:" only where a commit follows: a plan says so of a step too). */
const linesRead = (seen) => {
  const all = (re) => [...seen.matchAll(re)];
  return { carried: all(new RegExp(`^[ \\t>*_-]*Carried:[ \\t]*(${KINDS})[ \\t]+\`?([^\`\\n]+?)\`?[ \\t]+to[ \\t]+(S\\d+[a-z]?)[ \\t]*:[ \\t]*(\\S.*)$`, 'gm')).map(([, kind, name, stage, why]) => ({ kind, name, stage, why })),
    dropped: all(/^[ \t>*_-]*Dropped:[ \t]*`?([0-9a-f]{7,40})`?[ \t]*:[ \t]*\S/gm).map((m) => m[1]),
    signs: all(/^[ \t>*_-]*Signed:[ \t]*`?([0-9a-f]{8})[0-9a-f-]*`?[ \t]+`?(?:session_)?([A-Za-z0-9]+)`?[ \t]*:[ \t]*\S/gm).map((m) => ({ session: m[1], id: m[2] })) };
};
export function linesOf(text) {
  const seen = shownText(text), set = [...seen.matchAll(/^[^\w\n]*(?:Carried:|Signed:|Dropped:[ \t]*`?[0-9a-f]{7,40}\b).*$/gm)].map(([l]) => l.trim());
  return { ...linesRead(seen), unread: set.filter((l) => !Object.values(linesRead(l)).some((x) => x.length)) };
}

/* Judging alone, nothing read: `lines` as read() gives them, `toRun` the stages this plan may carry to (a Map or Set),
   `holds` those a report may be held for, `closing` the stages checked out.
   → { rows: [[line, state, what]], code }: 0 clean, 1 something left, 2 a line not read. */
export function judge(lines, { carried = [], toRun = new Map(), holds = toRun, closing = [] } = {}) {
  let left = 0, unread = 0;
  const rows = lines.map(({ line, items = [], unread: why }) => {
    const said = items.map((i) => {
      const c = carried.find((x) => (x.kind === i.kind && x.name === i.name) || (i.kind === 'branch' && i.worktree && x.kind === 'worktree' && x.name === i.worktree));
      const to = c?.stage || i.held, name = `${i.kind} ${i.name}`;
      if (to && (c || !i.byReport ? toRun : holds).has(to) && !closing.includes(to)) return `carried to ${to}: ${name}`;
      left++;
      return `${name}${i.what ? `: ${i.what}` : ''}${to ? ` (carried to ${to}, which is not still to run)` : ''}`;
    });
    if (why) { unread++; said.push(`not read: ${why}`); }
    return [line, why ? 'not read' : said.some((s) => !s.startsWith('carried to ')) ? 'left' : said.length ? 'carried' : 'clean', said.length ? said : ['–']];
  });
  return { rows, code: unread ? 2 : left ? 1 : 0 };
}

// (no lock taken: `git status` otherwise writes the index of the repo it reads)
const sh = (cwd, cmd, ...a) => {
  const r = spawnSync(cmd, a, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } });
  if (r.error || r.status !== 0) throw new Error(`${path.basename(cmd)} ${a[0] === '-c' ? a[2] : a[0]}: ${(r.error?.message || r.stderr || `exit ${r.status}`).trim().split('\n')[0]}`);
  return r.stdout;
};
// (a path as it is written, never quoted: one with an accent in it is a path too)
const git = (dir, ...a) => sh(dir, 'git', '-c', 'core.quotePath=false', ...a).trim();
const list = (s) => s.split('\n').filter(Boolean);
export const TRAILER = '%(trailers:key=Claude-Session,valueonly,separator=%x20)';
const few = (all) => `${all.slice(0, 3).join(', ')}${all.length > 3 ? ` and ${all.length - 3} more` : ''}`;

/* The sessions a plan is or was in the hands of: by the names its file had (stages.mjs placesOf), and where its file names none, by its Signed
   lines, each id whole where its transcript is here. Never the one that asks: a shared plan then answered each asker otherwise (review of 2026-12-26). */
const wholeId = (short) => { const all = fs.existsSync(PROJECTS()) ? fs.readdirSync(PROJECTS(), { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap((d) => fs.readdirSync(path.join(PROJECTS(), d.name))) : []; const ids = [...new Set(all.filter((f) => f.startsWith(short) && f.endsWith('.jsonl')).map((f) => f.slice(0, -6)))]; return ids.length ? ids : [short]; };
export const sessionNamed = (f) => path.basename(String(f || '')).match(/^toolkit-plan-([^.]+?)\.md$/)?.[1];
export const sessionsOf = (text, plan) => new Set([sessionNamed(plan), ...placesOf(plan, planTitle(text)).map(sessionNamed), ...(sessionNamed(plan) ? [] : linesOf(text).signs.flatMap((x) => wholeId(x.session)))].filter(Boolean));
/* Why a plan does not say whose its work is, '' where it does: its file names its session, or a Signed line one. The session that asks is
   no answer: a shared plan's work by any other read as another's, and refused nothing (review of 2026-12-26). */
export const unnamed = (text, plan) => (sessionNamed(plan) || linesOf(text).signs.length ? '' : 'whose work it is cannot be told: the plan\'s file names no session: name each that works on it in the plan, "Signed: <session> <id>: <reason>", the id as its commits\' Claude-Session line has it');
/* Whose a commit is, by its Claude-Session trailer: true one of `sessions`' or of the plan's Signed lines, false another's, null not signed. */
export function signedOf(sessions, signs = []) {
  const ids = new Set([...signs.map((x) => x.id), ...[...sessions].flatMap((s) => [...signed(s, signs)])]);
  if (!ids.size) throw new Error(unnamed('', ''));
  return (t) => { const its = t.trim().split(/\s+/).filter(Boolean).map((x) => x.split('/').pop().replace(/^session_/, '')); return its.length ? its.some((i) => ids.has(i)) : null; };
}
/* The files commit `x` changed, by the names they have at HEAD: each later rename followed, commit by commit. Read with -z, or git
   quotes a name that is not ASCII. A git call that fails throws (git.must): a silence here would let the stage's own fault go. */
export function touchedNow(git, x) {
  const names = new Set(git.must('show', '-m', '--first-parent', '--format=', '--name-only', '-z', x).split('\0').filter(Boolean));
  const later = git.must('log', '--reverse', '--topo-order', '--find-renames', '--diff-filter=R', '--name-status', '--format=', '-z', `${x}..HEAD`).split('\0').filter(Boolean);
  for (let i = 0; i < later.length; i += 3) if (names.delete(later[i + 1])) names.add(later[i + 2]);
  return [...names];
}
/* The ids `session` signs its commits with (a session has had more than one): its transcript holds each. One that names
   none cannot tell its commits from another's, and is said. */
const asked = new Map(); // (a transcript is long: read once)
const namedBy = (session) => `name its id, as its commits' Claude-Session line has it, in the plan: "Signed: ${session.slice(0, 8)} <id>: <reason>"`;
function signed(session, signs) {
  const told = signs.filter((x) => session.startsWith(x.session)).map((x) => x.id);
  if (told.length) return new Set(told);
  if (asked.has(session)) return asked.get(session);
  const at = PROJECTS(), files = fs.readdirSync(at).map((d) => path.join(at, d, `${session}.jsonl`)).filter((f) => fs.existsSync(f));
  if (!files.length) throw new Error(`no transcript of session ${session.slice(0, 8)}, so its commits cannot be told: ${namedBy(session)}`);
  const r = spawnSync('grep', ['-ohE', '"bridgeSessionId":"cse_[A-Za-z0-9]+"', ...files], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status > 1 || r.error) throw new Error('its transcript was not read');
  const ids = new Set(list(r.stdout).map((l) => l.replace(/^.*cse_|"$/g, '')));
  if (!ids.size) throw new Error(`the transcript of session ${session.slice(0, 8)} names no id it signs with, so its commits cannot be told: ${namedBy(session)}`);
  asked.set(session, ids);
  return ids;
}
let known = null;
/* Which files each session wrote, from the gates' own state (gates.mjs): one of `sessions` that wrote `file`, else
   another, or ''. */
function writer(file, sessions) {
  if (!known) {
    const all = new Map();
    for (const f of fs.readdirSync(stateDir()).filter((x) => /^toolkit-gates-.+\.json$/.test(x))) {
      let s; try { s = JSON.parse(fs.readFileSync(path.join(stateDir(), f), 'utf8')); } catch (e) { throw new Error(`which files session ${f.slice(14, 22)} wrote, ${f}: ${e.message.split('\n')[0]}; ask again, or remove that file if it stays so`); }
      for (const p of [...Object.keys(s.wrote || {}), ...Object.keys(s.total?.files || {})]) all.set(p, [...(all.get(p) || []), f.slice(14, -5)]);
    }
    known = all;
  }
  const by = known.get(file) || [];
  return by.find((s) => sessions.has(s)) || by[0] || '';
}

/* The eight lines. `sessions` the plan's (a Set); `stages` the ones checked out; `since` ms their work began; `exitAt` when the last
   of them exited ('' before); `tree` the toolkit; `due` the reports' reading (status.mjs dueFor); `reviewOf` the plan's
   review of a stage; `shown` a project's name as this may print it. */
export async function read({ text, stages, sessions, since, exitAt, tree, due, reviewOf, shown, roots, trial, dropped = [], signs = [] }) {
  const main = mainOf(tree), out = [];
  const line = async (name, get) => { const items = []; let unread = ''; try { await get(items); } catch (e) { unread = e.message.split('\n')[0]; } out.push({ line: name, items, unread }); };
  // (asked once; what throws here is said on each line that needs it, never read as nobody's)
  const once = (f) => { let v, e, done; return () => { if (!done) { done = true; try { v = f(); } catch (x) { e = x; } } if (e) throw e; return v; }; };
  const whose = once(() => signedOf(sessions, signs)), record = once(() => madeOr(main));
  const owner = (name) => Object.entries(record()).find(([id, names]) => sessions.has(id) && names.includes(name))?.[0] || Object.entries(record()).find(([, names]) => names.includes(name))?.[0] || '';
  const signedBy = (t) => whose()(t);
  // each worktree git knows, one whose folder is gone included: its commit may be on no branch
  const allTrees = (dir) => git(dir, 'worktree', 'list', '--porcelain').split('\n\n').map((w) => ({ dir: /^worktree (.*)$/m.exec(w)?.[1], branch: /^branch refs\/heads\/(.*)$/m.exec(w)?.[1] || '', head: /^HEAD (.*)$/m.exec(w)?.[1] || '' })).filter((w) => w.dir && w.dir !== dir);
  const treesOf = (dir) => allTrees(dir).filter((w) => fs.existsSync(w.dir));
  const trees = once(() => treesOf(main).filter((w) => !MINE.test(path.basename(w.dir)))); // (bin/land's own, and worktree.mjs temp()'s, which goes with its command)
  const named = (b) => trees().find((w) => w.branch === b)?.dir.split(path.sep).pop() || b.replace(/^worktree-/, '');
  // whose a worktree is: its record, or the session that ran the agent it was made for
  const agentOf = (w) => [...sessions].find((s) => worktreeOwner(w.dir).includes(s.slice(0, 8))) || (worktreeOwner(w.dir) && 'another');
  const treeOwner = (w) => owner(path.basename(w.dir)) || agentOf(w);
  // (asked of the folders: git says the same of a folder in no repo and of a repo it cannot read)
  const inRepo = (dir) => fs.existsSync(path.join(dir, '.git')) || (path.dirname(dir) !== dir && inRepo(path.dirname(dir)));
  // every project's repo once: the projects root's and each registered root's
  const repos = once(() => {
    const seen = new Map();
    for (const { root, name, home } of roots()) { let top; try { top = git(home, 'rev-parse', '--show-toplevel'); } catch (e) { if (!inRepo(home)) continue; throw e; } // (kept in no repo: nothing of it can be left there)
      if (!seen.has(top)) seen.set(top, { dir: top, root, name: shown(name, root) }); }
    return [...seen.values()];
  });
  // (each new file by its own path: a new file in an old folder has the folder's age otherwise)
  const loose = (dir) => sh(dir, 'git', 'status', '--porcelain', '-z', '-uall', '--no-renames').split('\0').filter(Boolean).map((l) => l.slice(3));
  // when a path last changed: a deleted one by the folder it was in
  const changedAt = (at) => { while (!fs.existsSync(at)) at = path.dirname(at); return fs.statSync(at).mtimeMs; };
  // uncommitted in `dir`, this work's or nobody known's since it began (older, it was there before it): { f, by }
  const looseOf = (dir) => loose(dir).map((f) => ({ f, by: writer(path.join(dir, f), sessions) })).filter(({ f, by }) => (by ? sessions.has(by) : changedAt(path.join(dir, f)) >= since));
  // the branch a project ships from, '' where its remote names none
  const ships = (dir) => list(git(dir, 'for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/HEAD', 'refs/remotes/origin/main', 'refs/remotes/origin/master'))[0] || '';

  await line('Work not on main', (items) => {
    const lost = [];
    for (const w of trees()) { const files = loose(w.dir); if (files.length && sessions.has(treeOwner(w))) items.push({ kind: 'worktree', name: path.basename(w.dir), what: `${files.length} uncommitted: ${few(files)}` }); }
    for (const r of [{ dir: main, name: 'toolkit' }, ...repos()]) {
      // (a project's own worktrees too: the toolkit's are the line above)
      for (const dir of [r.dir, ...(r.dir === main ? [] : treesOf(r.dir).map((w) => w.dir))]) {
        const at = dir === r.dir ? r.name : `${r.name}@${path.basename(dir)}`, by = new Map();
        for (const x of looseOf(dir)) { const k = `${path.dirname(x.f)}\0${x.by ? '' : `, ${UNKNOWN}`}`; by.set(k, [...(by.get(k) || []), x.f]); }
        // (more than three of one folder are one item, the folder: a list no one can settle line by line)
        for (const [k, files] of by) { const [folder, whose] = k.split('\0'); for (const f of files.length > 3 ? [`${folder}/`] : files) items.push({ kind: 'file', name: `${at}/${f}`, what: `${files.length > 3 ? `${files.length} files ` : ''}uncommitted${whose}` }); }
      }
      // (a stash names no session)
      for (const l of list(git(r.dir, 'stash', 'list', '--format=%h%x00%ct%x00%gs'))) { const [sha, at, what] = l.split('\0'); if (Number(at) * 1000 >= since) items.push({ kind: 'stash', name: sha, what: `${r.name}: ${what.slice(0, 50)}, ${UNKNOWN}` }); }
      // (a commit on no branch is in its worktree alone)
      const heads = ['HEAD', ...allTrees(r.dir).filter((w) => !w.branch && !MINE.test(path.basename(w.dir))).map((w) => w.head)];
      const remote = git(r.dir, 'remote'), own = remote ? '' : list(git(r.dir, 'for-each-ref', '--format=%(refname:short)', 'refs/heads/main', 'refs/heads/master'))[0] || 'HEAD';
      // (the toolkit's other branches are the third line's)
      // (kept on this machine alone, a commit has nowhere to be pushed: it is done once on that repo's main)
      const refs = r.dir === main ? ['main', ...heads, '--not', 'origin/main'] : ['--branches', ...heads, '--not', ...(remote ? ['--remotes'] : [own])];
      for (const l of list(git(r.dir, 'log', '--no-merges', `--format=%h%x00%ct%x00%s%x00${TRAILER}`, ...refs))) {
        const [sha, at, what, by] = l.split('\0'), mine = signedBy(by);
        if (mine || (mine === null && Number(at) * 1000 >= since)) items.push({ kind: 'commit', name: sha, what: `${r.name}, ${remote ? 'not pushed' : `not on its ${own}`}: ${what.slice(0, 50)}${mine ? '' : `, ${UNKNOWN}`}` });
      }
      // (pushed, and on no branch it ships from: done there, and not shipped)
      const to = r.dir === main || !remote ? '' : ships(r.dir);
      if (!to && r.dir !== main && git(r.dir, 'for-each-ref', '--count=1', 'refs/remotes')) lost.push(`which branch ${r.name} ships from: run git remote set-head origin --auto in it`);
      // (a branch pushed and deleted here is on the remote still; one there with no trailer is this machine's by its author)
      const me = git(r.dir, 'config', '--default', '', 'user.email');
      if (to) for (const l of list(git(r.dir, 'log', '--no-merges', '--cherry-pick', '--right-only', `--since=${new Date(since).toISOString()}`, `--format=%h%x00%s%x00%ae%x00${TRAILER}`, `${to}...HEAD`, '--branches', '--remotes=origin', '--not', to))) { const [sha, what, author, by] = l.split('\0'), mine = signedBy(by); if ((mine || (mine === null && author === me)) && !items.some((i) => i.name === sha)) items.push({ kind: 'commit', name: sha, what: `${r.name}, pushed and not on ${to}: ${what.slice(0, 50)}${mine ? '' : `, ${UNKNOWN}`}` }); }
    }
    if (lost.length) throw new Error(few(lost));
  });
  await line('Worktrees', (items) => {
    for (const w of trees()) { const by = treeOwner(w); if (!by || sessions.has(by)) items.push({ kind: 'worktree', name: path.basename(w.dir), what: by ? 'land or remove it' : UNKNOWN }); }
    // (a project's: no record names its maker, so one made since this work began and no agent's is said)
    for (const r of repos()) if (r.dir !== main) for (const w of treesOf(r.dir)) { const by = agentOf(w); if (by ? sessions.has(by) : fs.statSync(path.join(w.dir, '.git')).mtimeMs >= since) items.push({ kind: 'worktree', name: `${r.name}@${path.basename(w.dir)}`, what: by ? 'ship or remove it' : UNKNOWN }); }
  });
  await line('Branches', (items) => {
    const here = new Set(list(git(main, 'for-each-ref', '--format=%(refname:lstrip=2)', 'refs/heads'))), me = git(main, 'config', '--default', '', 'user.email');
    for (const b of list(git(main, 'for-each-ref', '--format=%(refname:short)', 'refs/heads', 'refs/remotes/origin')).filter((x) => !['main', 'origin', 'origin/HEAD', 'origin/main'].includes(x))) {
      // one on the remote: left to its local one only while that holds all of it
      const away = b.startsWith('origin/') ? b.slice(7) : ''; if (away && here.has(away) && !git(main, 'log', '-1', '--format=%h', `refs/remotes/${b}`, '--not', `refs/heads/${away}`, 'origin/main')) continue;
      const by = owner(named(b)) || owner((away || b).replace(/^worktree-/, ''));
      if (by && !sessions.has(by)) continue;
      const n = lacking(main, 'origin/main', b);
      if (!n) continue;
      if (n === Infinity) throw new Error(`git did not compare ${b} with origin/main`);
      const lacks = list(git(main, 'cherry', 'origin/main', b)).filter((l) => l[0] === '+').map((l) => l.slice(2)).filter((c) => !dropped.some((d) => c.startsWith(d)));
      if (!lacks.length) continue;
      const mine = by || lacks.some((c) => signedBy(git(main, 'log', '-1', `--format=${TRAILER}`, c))) ? true : lacks.every((c) => signedBy(git(main, 'log', '-1', `--format=${TRAILER}`, c)) === false) ? false : null;
      // (one on the remote alone with no trailer is this machine's by its author: a bot's is not)
      if (away && mine === null && !lacks.some((c) => git(main, 'log', '-1', '--format=%ae', c) === me)) continue;
      if (mine !== false) items.push({ kind: 'branch', name: b, worktree: named(b), what: `${lacks.length} commit(s) main lacks: ${few(lacks.map((c) => c.slice(0, 9)))}${mine ? '' : `, ${UNKNOWN}`}` });
    }
  });
  await line('Reports', async (items) => {
    const d = await due();
    for (const r of d.due) items.push({ kind: 'report', name: r.id, what: 'neither closed nor held for a stage still to run, with its run' });
    const why = [d.unread && `what settles a report: ${d.unread}`, d.unrouted].filter(Boolean).join('; ');
    if (why) throw new Error(why);
  });
  await line('Review points', async (items) => {
    const none = [], asked = principleList();
    if (!asked.length) throw new Error("principles.mjs's list, which names the answers");
    for (const s of stages) {
      const { block: got, why } = await reviewOf(text, s);
      if (why.length) throw new Error(`${s}'s review, ${why[0]}${why.length > 1 ? ` (and ${why.length - 1} more)` : ''}`);
      if (!got) { none.push(s); continue; }
      const answers = Object.entries(principleAnswers(got.body, asked, got.first));
      const silent = asked.filter((p) => !answers.some(([id]) => id === p.id)).map((p) => p.id);
      if (silent.length) throw new Error(`${s}'s review answers nothing for ${silent.join(', ')}`);
      // (one it cannot read may be a point left open)
      const lost = answers.flatMap(([, said]) => said).find((x) => x.startsWith(UNREAD));
      if (lost) throw new Error(`${s}'s review, ${lost.slice(UNREAD.length)}`);
      for (const [id, said] of answers) for (const a of said.filter((x) => /^not/i.test(x))) {
        const report = (/\breport ([0-9a-f]{8})\b/i.exec(a) || [])[1], state = report ? reportState(report) : 'no report named';
        if (state === 'unread') throw new Error(`report ${report}, which ${s}'s answer ${id} names`);
        if (state) items.push({ kind: 'review point', name: `${s} ${id}`, what: report ? `report ${report} is ${state}` : state, byReport: !!(report && heldStage(report)), held: (report && heldStage(report)) || (/(?:—|–|-) *(S\d+[a-z]?)\b/.exec(a) || [])[1] });
      }
    }
    if (none.length) throw new Error(`the plan holds no "Principles review of ${none.join(', ')}"`);
  });
  await line('Libraries', async (items) => {
    const failed = [], judging = [];
    for (const r of repos()) {
      const dirs = new Map();
      // (every branch, landed or not, and a commit nobody signed: what changed in a library is judged as it stands now)
      const files = list(git(r.dir, 'log', '--branches', `--since=${new Date(since).toISOString()}`, '--name-only', `--format=%x00${TRAILER}`)).reduce((a, l) => { if (l[0] === '\0') a.on = signedBy(l.slice(1)) !== false; else if (a.on) a.files.add(l); return a; }, { on: false, files: new Set() }).files;
      for (const { f } of looseOf(r.dir)) files.add(f);
      for (const f of files) { const m = /^(.*\/snapshot\/(?:[^/]+\/)?components)\/([^/]+)\//.exec(f); if (m) dirs.set(m[1], (dirs.get(m[1]) || new Set()).add(m[2])); }
      // main's derive, never this tree's: what main would write is what a library must hold (the project's root is its own);
      // side by side, a whole library taking minutes (a hang alone meets the limit: 200 s of work, 2026-12-24, on a loaded machine)
      for (const [d, only] of dirs) judging.push((async () => {
        const { e, printed, err } = await new Promise((done) => execFile(process.execPath, ['-e', 'try { const { checkSpecs } = require(process.argv[1]); console.log("\\n" + JSON.stringify(checkSpecs(process.argv[2], { only: JSON.parse(process.argv[3]), contracts: true }).bad)); } catch (e) { console.error(e.message.split("\\n")[0]); process.exit(1); }', path.join(main, 'tools/snapshot/check-specs.cjs'), path.join(r.dir, d), JSON.stringify([...only])], { encoding: 'utf8', timeout: 1_800_000, maxBuffer: 1 << 26, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: r.root } }, (...got) => done({ e: got[0], printed: got[1], err: got[2] })));
        const name = d.replace(/\/?figma-design-system\/.*$/, '').split('/').pop() || r.name;
        // (its last line is the error: what the check warns of comes before it)
        if (e) { failed.push(`${shown(name, r.root)}: ${e.killed ? 'it was stopped at its time limit, or printed too much' : err.trim().split('\n').pop() || e.message.split('\n')[0]}`); return; }
        // (`bad` holds a stale contract, a missing one and a spec none can be derived from, each "<folder>: <why>")
        const bad = [...new Set(JSON.parse(printed.trim().split('\n').pop()).map((l) => l.split(': ')[0]))];
        if (bad.length) items.push({ kind: 'library', name: shown(name, r.root), what: `${bad.length} contract(s) not what main derives: ${few(bad)}` });
      })());
    }
    await Promise.all(judging);
    // (by name, never by which ended first)
    items.sort((a, b) => (a.name < b.name ? -1 : 1)); failed.sort();
    if (failed.length) throw new Error(few(failed));
  });
  await line('Trial copies, tags', (items) => {
    for (const c of fs.existsSync(trial) ? fs.readdirSync(trial, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name) : []) {
      const by = owner(c.replace(/^worktree-/, ''));
      if (!by || sessions.has(by)) items.push({ kind: 'copy', name: c, what: by ? 'remove it' : UNKNOWN });
    }
    // (green/*: bin/land's own, kept by green-tags.cjs; the work keeps no other, and a tag does not say when it was made)
    for (const tag of list(git(main, 'for-each-ref', '--format=%(refname:short)', 'refs/tags')).filter((x) => !x.startsWith('green/'))) {
      items.push({ kind: 'tag', name: tag, what: signedBy(git(main, 'log', '-1', `--format=${TRAILER}`, tag)) ? 'delete it' : UNKNOWN });
    }
  });
  await line("Main's check", (items) => {
    // the exit commit: main's as the last of these stages exited, or its tip while one has not; and what this work landed
    // after it, to settle what the lines above name, is main's too
    let at = git(main, 'rev-list', '-1', ...(exitAt ? [`--before=${exitAt}`] : []), 'origin/main');
    const later = exitAt && at ? list(git(main, 'log', `--format=%H%x00${TRAILER}`, `${at}..origin/main`)).find((l) => signedBy(l.split('\0')[1])) : '';
    if (later) at = later.split('\0')[0];
    if (!at) throw new Error('no commit of main is as old as the exit');
    // (a green/* tag is a tip a land checked whole: one that holds this commit says main passed with it)
    if (!git(main, 'tag', '--list', 'green/*', '--contains', at)) items.push({ kind: 'commit', name: at.slice(0, 9), what: 'no whole check of main has passed with it: the next bin/land that leaves nothing unjudged is one' });
  });
  return out;
}
export const trialFolder = () => path.dirname(req('./trial.cjs').trialRoot('x'));
