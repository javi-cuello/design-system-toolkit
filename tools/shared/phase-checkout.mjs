/*
 * tools/shared/phase-checkout.mjs — what a stage's work left behind, asked once its exit passed (toolkit-standard §D 28):
 * `bin/status --checkout <stage>[,<stage>] [--plan <file>]` (status.mjs). `/checkout` closes a session; this closes a
 * phase. Eight lines, each read by a command, each { line, items, unread }: `items` what is left, by name; `unread` why
 * a line could not be read, which refuses like something left and is never "none".
 *
 * Whose work: the plan's session (the id in the plan's file name), by the worktrees it made (worktree.mjs made), the
 * `Claude-Session:` trailer of a commit (its ids there are in its transcript), and the files it wrote (its gates state).
 * What another session made is left out. What nobody can be told to have made is listed "owner not known".
 *
 * A leftover of a later stage is carried by a line of the plan, and shown as carried:
 *   Carried: <worktree|branch|copy|tag|commit|file|report|library|review point> <name> to S<n>: <reason>
 * It holds only while S<n> is still to run in an open plan (stages.mjs stagesToRun). A worktree carried carries its
 * branch. `Dropped: <commit>: <reason>` is right for a branch's commit alone.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { lacking } from './machines.mjs';
import { made, mainOf } from './worktree.mjs';
import { PROJECTS, worktreeOwner } from '../claude-hooks/owners.mjs';
import { stateDir } from '../claude-hooks/state-dir.mjs';
import { principleAnswers, principleList, heldStage } from '../claude-hooks/moves.mjs';
import { reportState } from '../claude-hooks/stages.mjs';

const req = createRequire(import.meta.url);
const KINDS = 'worktree|branch|copy|tag|commit|file|report|library|review point';
const UNKNOWN = 'owner not known';

/* The plan's own lines: { carried: [{ kind, name, stage, why }], dropped: [name] }. */
export function linesOf(text) {
  const all = (re) => [...String(text || '').matchAll(re)];
  return { carried: all(new RegExp(`^[ \\t>*_-]*Carried:[ \\t]*(${KINDS})[ \\t]+\`?([^\`\\n]+?)\`?[ \\t]+to[ \\t]+(S\\d+[a-z]?)[ \\t]*:[ \\t]*(\\S.*)$`, 'gm')).map(([, kind, name, stage, why]) => ({ kind, name, stage, why })),
    dropped: all(/^[ \t>*_-]*Dropped:[ \t]*`?([0-9a-f]{7,40})`?[ \t]*:[ \t]*\S/gm).map((m) => m[1]) };
}

/* Judging alone, nothing read: `lines` as read() gives them, `toRun` stagesToRun's map, `closing` the stages checked out.
   → { rows: [[line, state, what]], code }: 0 clean, 1 something left, 2 a line not read. */
export function judge(lines, { carried = [], toRun = new Map(), closing = [] } = {}) {
  let left = 0, unread = 0;
  const rows = lines.map(({ line, items = [], unread: why }) => {
    const said = items.map((i) => {
      const c = carried.find((x) => (x.kind === i.kind && x.name === i.name) || (i.kind === 'branch' && i.worktree && x.kind === 'worktree' && x.name === i.worktree));
      const to = c?.stage || i.held, name = `${i.kind} ${i.name}`;
      if (to && toRun.has(to) && !closing.includes(to)) return `carried to ${to}: ${name}`;
      left++;
      return `${name}${i.what ? `: ${i.what}` : ''}${to ? ` (carried to ${to}, which is not still to run)` : ''}`;
    });
    if (why) { unread++; said.push(`not read: ${why}`); }
    return [line, why ? 'not read' : said.some((s) => !s.startsWith('carried to ')) ? 'left' : said.length ? 'carried' : 'clean', said.length ? said : ['–']];
  });
  return { rows, code: unread ? 2 : left ? 1 : 0 };
}

const sh = (cwd, cmd, ...a) => {
  const r = spawnSync(cmd, a, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 30_000, stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.error || r.status !== 0) throw new Error(`${path.basename(cmd)} ${a[0]}: ${(r.error?.message || r.stderr || `exit ${r.status}`).trim().split('\n')[0]}`);
  return r.stdout;
};
const git = (dir, ...a) => sh(dir, 'git', ...a).trim();
const list = (s) => s.split('\n').filter(Boolean);
const TRAILER = '%(trailers:key=Claude-Session,valueonly,separator=%x20)';
const few = (all) => `${all.slice(0, 3).join(', ')}${all.length > 3 ? ` and ${all.length - 3} more` : ''}`;

/* The ids `session` signs its commits with (a session has had more than one): its transcript holds each. */
function signed(session) {
  const at = PROJECTS(), files = fs.readdirSync(at).map((d) => path.join(at, d, `${session}.jsonl`)).filter((f) => fs.existsSync(f));
  if (!files.length) throw new Error(`no transcript of session ${session.slice(0, 8)}, so its commits cannot be told`);
  const r = spawnSync('grep', ['-ohE', '"bridgeSessionId":"cse_[A-Za-z0-9]+"', ...files], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status > 1 || r.error) throw new Error('its transcript was not read');
  return new Set(list(r.stdout).map((l) => l.replace(/^.*cse_|"$/g, '')));
}
const known = new Map();
/* Which files each session wrote, from the gates' own state (gates.mjs): the session of `file`, or ''. */
function writer(file, session) {
  if (!known.size) for (const f of fs.readdirSync(stateDir()).filter((x) => /^toolkit-gates-.+\.json$/.test(x))) {
    let s; try { s = JSON.parse(fs.readFileSync(path.join(stateDir(), f), 'utf8')); } catch { continue; } // (one half written: its files stay unknown, never "nobody's")
    for (const p of [...Object.keys(s.wrote || {}), ...Object.keys(s.total?.files || {})]) known.set(p, [...(known.get(p) || []), f.slice(14, -5)]);
  }
  const by = known.get(file) || [];
  return by.includes(session) ? session : by[0] || '';
}

/* The eight lines. `session` the plan's; `stages` the ones checked out; `since` ms their work began; `exitAt` when the last
   of them exited ('' before); `tree` the toolkit; `due` the reports' reading (status.mjs dueFor); `reviewOf` the plan's
   review of a stage; `shown` a project's name as this may print it. */
export async function read({ text, stages, session, since, exitAt, tree, due, reviewOf, shown = (n) => n, roots, trial, dropped = [] }) {
  const main = mainOf(tree), out = [];
  const line = async (name, get) => { const items = []; let unread = ''; try { await get(items); } catch (e) { unread = e.message.split('\n')[0]; } out.push({ line: name, items, unread }); };
  // (asked once; what throws here is said on each line that needs it, never read as nobody's)
  const once = (f) => { let v, e, done; return () => { if (!done) { done = true; try { v = f(); } catch (x) { e = x; } } if (e) throw e; return v; }; };
  const ids = once(() => signed(session)), record = once(() => made(main));
  const owner = (name) => Object.entries(record()).find(([id, names]) => id === session && names.includes(name))?.[0] || Object.entries(record()).find(([, names]) => names.includes(name))?.[0] || '';
  // a commit's: true this session's, false another's, null not known
  const signedBy = (t) => { const i = t.trim().split(' ').pop().split('/').pop().replace(/^session_/, ''); return i ? ids().has(i) : null; };
  const trees = once(() => git(main, 'worktree', 'list', '--porcelain').split('\n\n').map((w) => ({ dir: /^worktree (.*)$/m.exec(w)?.[1], branch: /^branch refs\/heads\/(.*)$/m.exec(w)?.[1] || '' })).filter((w) => w.dir && w.dir !== main && fs.existsSync(w.dir) && path.basename(w.dir) !== '.land')); // (.land is bin/land's own)
  const named = (b) => trees().find((w) => w.branch === b)?.dir.split(path.sep).pop() || b.replace(/^worktree-/, '');
  // whose a worktree is: its record, or the session that ran the agent it was made for
  const treeOwner = (w) => owner(path.basename(w.dir)) || (worktreeOwner(w.dir).includes(session.slice(0, 8)) ? session : worktreeOwner(w.dir) && 'another');
  // every project's repo once: the projects root's and each registered root's
  const repos = once(() => {
    const seen = new Map();
    for (const { root, name, home } of roots()) { let top; try { top = git(home, 'rev-parse', '--show-toplevel'); } catch { continue; } if (!seen.has(top)) seen.set(top, { dir: top, root, name: shown(name, root) }); }
    return [...seen.values()];
  });
  const loose = (dir) => git(dir, 'status', '--porcelain', '-z', '-unormal').split('\0').filter((l) => l.length > 3).map((l) => l.replace(/^..? /, ''));

  await line('Work not on main', (items) => {
    for (const w of trees()) { const files = loose(w.dir); if (files.length && treeOwner(w) === session) items.push({ kind: 'worktree', name: path.basename(w.dir), what: `${files.length} uncommitted: ${few(files)}` }); }
    for (const r of [{ dir: main, name: 'toolkit' }, ...repos()]) {
      for (const f of loose(r.dir)) {
        const at = path.join(r.dir, f), by = writer(at, session);
        // (nobody's, and older than the work: it was there before it)
        if (by ? by === session : fs.existsSync(at) && fs.statSync(at).mtimeMs >= since) items.push({ kind: 'file', name: `${r.name}/${f}`, what: by ? 'uncommitted' : `uncommitted, ${UNKNOWN}` });
      }
      if (!git(r.dir, 'remote')) continue; // (kept on this machine alone: a commit there has nowhere to be pushed)
      // (the toolkit's other branches are the third line's)
      const refs = r.dir === main ? ['main', '--not', 'origin/main'] : ['--branches', '--not', '--remotes'];
      for (const l of list(git(r.dir, 'log', '--no-merges', `--format=%h%x00%ct%x00%s%x00${TRAILER}`, ...refs))) {
        const [sha, at, what, by] = l.split('\0'), mine = signedBy(by);
        if (mine || (mine === null && Number(at) * 1000 >= since)) items.push({ kind: 'commit', name: sha, what: `${r.name}, not pushed: ${what.slice(0, 50)}${mine ? '' : `, ${UNKNOWN}`}` });
      }
    }
  });
  await line('Worktrees', (items) => {
    for (const w of trees()) { const by = treeOwner(w); if (!by || by === session) items.push({ kind: 'worktree', name: path.basename(w.dir), what: by ? 'land or remove it' : UNKNOWN }); }
  });
  await line('Branches', (items) => {
    for (const b of list(git(main, 'for-each-ref', '--format=%(refname:short)', 'refs/heads')).filter((x) => x !== 'main')) {
      const by = owner(named(b)) || owner(b.replace(/^worktree-/, ''));
      if (by && by !== session) continue;
      const n = lacking(main, 'origin/main', b);
      if (!n) continue;
      if (n === Infinity) throw new Error(`git did not compare ${b} with origin/main`);
      const lacks = list(git(main, 'cherry', 'origin/main', b)).filter((l) => l[0] === '+').map((l) => l.slice(2)).filter((c) => !dropped.some((d) => c.startsWith(d)));
      if (!lacks.length) continue;
      const mine = by || lacks.some((c) => signedBy(git(main, 'log', '-1', `--format=${TRAILER}`, c))) ? true : lacks.every((c) => signedBy(git(main, 'log', '-1', `--format=${TRAILER}`, c)) === false) ? false : null;
      if (mine !== false) items.push({ kind: 'branch', name: b, worktree: named(b), what: `${lacks.length} commit(s) main lacks: ${few(lacks.map((c) => c.slice(0, 9)))}${mine ? '' : `, ${UNKNOWN}`}` });
    }
  });
  await line('Reports', async (items) => {
    const d = await due();
    for (const r of d.due) items.push({ kind: 'report', name: r.id, what: 'neither closed nor held for a stage still to run, with its run' });
    const why = [d.unread && `what settles a report: ${d.unread}`, d.unrouted].filter(Boolean).join('; ');
    if (why) throw new Error(why);
  });
  await line('Review points', (items) => {
    const none = [], asked = principleList();
    if (!asked.length) throw new Error("principles.mjs's list, which names the answers");
    for (const s of stages) {
      const got = reviewOf(text, s);
      if (!got) { none.push(s); continue; }
      const answers = Object.entries(principleAnswers(got.body, asked));
      if (!answers.length) throw new Error(`${s}'s review holds no answer that could be read`);
      for (const [id, said] of answers) for (const a of said.filter((x) => /^not/i.test(x))) {
        const report = (/\breport ([0-9a-f]{8})\b/i.exec(a) || [])[1], state = report ? reportState(report) : 'no report named';
        if (state === 'unread') throw new Error(`report ${report}, which ${s}'s answer ${id} names`);
        if (state) items.push({ kind: 'review point', name: `${s} ${id}`, what: report ? `report ${report} is ${state}` : state, held: (report && heldStage(report)) || (/(?:—|–|-) *(S\d+[a-z]?)\b/.exec(a) || [])[1] });
      }
    }
    if (none.length) throw new Error(`the plan holds no "Principles review of ${none.join(', ')}"`);
  });
  await line('Libraries', (items) => {
    const failed = [];
    for (const r of repos()) {
      const dirs = new Map();
      // (every branch, landed or not: what the session changed in a library is judged as it stands now)
      const files = list(git(r.dir, 'log', '--branches', `--since=${new Date(since).toISOString()}`, '--name-only', `--format=%x00${TRAILER}`)).reduce((a, l) => { if (l[0] === '\0') a.on = signedBy(l.slice(1)); else if (a.on) a.files.add(l); return a; }, { on: false, files: new Set() }).files;
      for (const f of loose(r.dir)) if (writer(path.join(r.dir, f), session) === session) files.add(f);
      for (const f of files) { const m = /^(.*\/snapshot\/(?:[^/]+\/)?components)\/([^/]+)\//.exec(f); if (m) dirs.set(m[1], (dirs.get(m[1]) || new Set()).add(m[2])); }
      for (const [d, only] of dirs) {
        // main's derive, never this tree's: what main would write is what a library must hold (the project's root is its own)
        const run = spawnSync(process.execPath, ['-e', 'const { checkSpecs } = require(process.argv[1]); console.log("\\n" + JSON.stringify(checkSpecs(process.argv[2], { only: JSON.parse(process.argv[3]), contracts: true }).stale))', path.join(main, 'tools/snapshot/check-specs.cjs'), path.join(r.dir, d), JSON.stringify([...only])], { encoding: 'utf8', timeout: 60_000, maxBuffer: 1 << 26, env: { ...process.env, TOOLKIT_PROJECTS_ROOT: r.root } });
        const name = d.replace(/\/?figma-design-system\/.*$/, '').split('/').pop() || r.name;
        if (run.status !== 0) { failed.push(`${shown(name, r.root)}: ${(run.stderr || run.error?.message || '').trim().split('\n').find((l) => /Error/.test(l)) || `exit ${run.status}`}`); continue; }
        const stale = JSON.parse(run.stdout.trim().split('\n').pop()).map((s) => s.folder);
        if (stale.length) items.push({ kind: 'library', name: shown(name, r.root), what: `${stale.length} contract(s) not what main derives: ${few(stale)}` });
      }
    }
    if (failed.length) throw new Error(few(failed));
  });
  await line('Trial copies, tags', (items) => {
    for (const c of fs.existsSync(trial) ? fs.readdirSync(trial, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name) : []) {
      const by = owner(c.replace(/^worktree-/, ''));
      if (!by || by === session) items.push({ kind: 'copy', name: c, what: by ? 'remove it' : UNKNOWN });
    }
    // (green/*: bin/land's own, kept by green-tags.cjs)
    for (const l of list(git(main, 'for-each-ref', '--format=%(refname:short)%00%(creatordate:unix)', 'refs/tags')).filter((x) => !x.startsWith('green/'))) {
      const [tag, at] = l.split('\0'), mine = signedBy(git(main, 'log', '-1', `--format=${TRAILER}`, tag));
      if (Number(at) * 1000 >= since && mine !== false) items.push({ kind: 'tag', name: tag, what: mine ? 'delete it' : UNKNOWN });
    }
  });
  await line("Main's check", (items) => {
    // the exit commit: main's as the last of these stages exited, or its tip while one has not
    const at = git(main, 'rev-list', '-1', ...(exitAt ? [`--before=${exitAt}`] : []), 'origin/main');
    if (!at) throw new Error('no commit of main is as old as the exit');
    // (a green/* tag is a tip a land checked whole: one that holds this commit says main passed with it)
    if (!git(main, 'tag', '--list', 'green/*', '--contains', at)) items.push({ kind: 'commit', name: at.slice(0, 9), what: 'no whole check of main has passed with it: the next bin/land runs one' });
  });
  return out;
}
export const trialFolder = () => path.dirname(req('./trial.cjs').trialRoot('x'));
