#!/usr/bin/env node
/*
 * bin/ship — a piece to main through the door (plan wow, W1.3), from its worktree: pushes the branch as door/<name> (its
 * push takes the quick check), opens its pull request onto main or finds it, marks it `ship`, wakes the door, then waits
 * until the door ends it. Run it in the background: its end is the session's wake.
 *
 *   bin/ship [<name>]          send this worktree's branch and wait; <name> defaults to the branch's, less "worktree-"
 *   bin/ship --wait <request>  wait only, for a request already asked
 *
 * Before it asks, one reader reads the piece on this Mac (read.mjs, W1.8): its finds on lines the piece wrote come back once
 * (exit 1), the next ship looks only at the fix, and a find still there refuses the piece; a find beyond them is a report.
 *
 * Once merged it starts bin/after-main detached (the Mac's steps at main's tip, W1.9), its output in after-main.log in the
 * git common dir, and says where. A merge made without bin/ship is covered by the next bin/after-main at the tip.
 *
 * Exit 0: merged onto main. Exit 1: back, with the door's refused: list or the reader's finds printed; mend it and ship again. Exit 2: closed
 * unmerged, the door could not be asked, its mark taken off with no answer, or no end within three hours.
 */
import { namesCheck } from './door-names.mjs';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { noAsk, sharedWith } from '../../.github/workflows/door/pick.mjs';
import { nextRead, readPiece, lookOf, reportArgs, filedAt } from './read.mjs';
import { mainOf } from './worktree.mjs';

/* EVERY: a door run takes ten minutes or more (door-time's record), so a look each 30 s costs little and wakes within one;
   LONGEST: three hours is past any door run's ceiling (the parts' 45 minutes, behind a few waiting pieces). */
const MARK = 'ship', EVERY = 30_000, LONGEST = 3 * 3600_000;

/* The door's end of a request asked at `since`, or null while it is not ended: merged; closed unmerged; or back, its
   mark taken off with the door's answer after the ask (the answer's first line and its refused: list). */
export function ended({ pull, comments, since, mark = MARK }) {
  if (pull.merged_at) return { end: 'merged', at: pull.merged_at };
  if (pull.state !== 'open') return { end: 'closed' };
  if (pull.labels.some((l) => l.name === mark)) return null;
  const answer = comments.filter((c) => Date.parse(c.created_at) >= Date.parse(since) && /^\*\*Not merged/.test(c.body)).at(-1);
  if (!answer) return { end: 'unmarked' };
  const body = answer.body.split('\n'), head = /^\*\*(.+?)\*\*/.exec(body[0])[1];
  const from = body.indexOf('```text'), to = body.indexOf('```', from + 1);
  return { end: 'back', lines: [head, ...(from < 0 ? [] : body.slice(from + 1, to < 0 ? undefined : to))] };
}
/* The body of the request it opens: its "Ask:" line, the last commit's subject, which the door refuses a request without (W1.6). */
export const bodyOf = (subject) => `Ask: ${subject}\n\nSent with bin/ship.`;
/* The body a request it finds open needs, its "Ask:" line put on top, or null where it has one (a request opened before). */
export const askedBody = (body, subject) => (noAsk(body) ? `Ask: ${subject}${body ? `\n\n${body}` : ''}` : null);

/* bin/after-main started detached, its output appended to `log`: { ok, said }, the line to print. A log that cannot be
   opened or a program that cannot start is said, never thrown: the merge is done whatever happens here. */
/* Started from `dir`, any worktree of the clone: the log goes in the git common dir, and the job is the main checkout's
   (worktree.mjs mainOf), never the piece's tree's, which is removed once it lands and may hold an older job (report 49c05fc4). */
export async function startAfterMain(dir, bin) {
  let log;
  try {
    log = path.join(execFileSync('git', ['-C', dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), 'after-main.log');
    bin ||= path.join(mainOf(dir), 'bin', 'after-main');
  } catch (e) { return { ok: false, said: `bin/after-main not started: ${dir} is no clone git could read (${String(e.message).split('\n')[0]}): run bin/after-main` }; }
  let fd;
  try { fd = fs.openSync(log, 'a'); } catch (e) { return { ok: false, said: `bin/after-main not started: its log ${log} could not be opened (${e.message}): run bin/after-main` }; }
  try {
    const c = spawn(bin, [], { detached: true, stdio: ['ignore', fd, fd] });
    // (a spawn that fails says so before the exit: its error comes after the call, as an event)
    const failed = await new Promise((r) => { c.once('error', r); c.once('spawn', () => r(null)); });
    if (failed) return { ok: false, said: `bin/after-main could not start (${bin}: ${failed.message}): run bin/after-main` };
    c.unref();
    return { ok: true, said: `bin/after-main started at main's tip: its log is ${log}` };
  } finally { fs.closeSync(fd); }
}

/* Where bin/ship keeps its copy of origin's door branches: a namespace of its own, fetched with --refmap= so git moves no
   remote-tracking ref but the ones named (it would move origin/door/* through remote.origin.fetch), and origin/door/<name>,
   which the push's --force-with-lease reads as what this clone last pushed, is left as it was. */
export const DOORS = 'refs/door-read/door/';
export const FETCH = ['fetch', '-q', '--prune', '--refmap=', 'origin', '+refs/heads/main:refs/remotes/origin/main', `+refs/heads/door/*:${DOORS}*`];
/* The push's lease: what this clone last pushed (origin/door/<name>), unless origin holds no door/<name> now (FETCH, run by
   the read, pruned DOORS of it): a branch deleted on GitHub (a request closed with --delete-branch) is pushed afresh, on
   the lease that it is still absent, where the old lease could never hold (report 2d00beac). */
export function leaseOf(git, name) {
  const ref = `refs/heads/door/${name}`;
  try { git('rev-parse', '--verify', '--quiet', `${DOORS}${name}`); return '--force-with-lease'; } catch (e) { if (e.status === 1) return `--force-with-lease=${ref}:`; throw e; }
}
/* Where a piece's read starts: the nearest of main's merge-base and each door/* tip (DOORS) under HEAD, not its own, above
   that merge-base, and passed by this clone's reader (`passed`, passedIn's; `git` gives what git said, trimmed, and throws
   with its exit status). A piece stacked on another that waits is read from that one's tip, so it never reads the part
   below again. A tip no read here passed (pushed by hand, from another machine, moved or deleted since) is no base, nor
   one below main's merge-base (a piece that merged main after stacking would be charged main's lines): main's is taken. */
export function readBase(git, name, passed = []) {
  const head = git('rev-parse', 'HEAD'), main = git('merge-base', 'origin/main', 'HEAD');
  const under = (c, of) => { try { git('merge-base', '--is-ancestor', c, of); return true; } catch (e) { if (e.status === 1) return false; throw e; } };
  const tips = git('for-each-ref', '--format=%(refname) %(objectname)', DOORS).split('\n').filter(Boolean).map((l) => l.split(' '))
    .filter(([ref, sha]) => ref !== `${DOORS}${name}` && sha !== head && passed.includes(sha) && under(sha, 'HEAD') && under(main, sha)).map(([, sha]) => sha);
  const near = (c) => Number(git('rev-list', '--count', `${c}..HEAD`));
  return tips.reduce((best, c) => (near(c) < near(best) ? c : best), main);
}

/* Why the piece cannot go to the door yet, a line each, or []: its own commits (above origin/main) that another door/* tip
   (DOORS, not its own) also holds above main. The door refuses both while they share commits (pick.mjs sharedWith, the
   same rule), so a piece stacked on one that waits ships after that one merges: the door merges, never rebases, so its
   commits keep their hashes and it needs no rebase then (report 80b0da5e). */
export function stackedOn(git, name) {
  const above = (c) => git('rev-list', `origin/main..${c}`).split('\n').filter(Boolean);
  const others = git('for-each-ref', '--format=%(refname)', DOORS).split('\n').filter((ref) => ref && ref !== `${DOORS}${name}`)
    .map((ref) => ({ name: ref.replace('refs/door-read/', ''), commits: above(ref) }));
  return sharedWith(above('HEAD'), others);
}

/* The commits whose read passed in this clone, a line each in `dir`/passed (door-read, beside the records), and one added. */
export const passedIn = (dir) => { try { return fs.readFileSync(path.join(dir, 'passed'), 'utf8').split('\n').filter(Boolean); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } }; // (none passed yet)
export const pass = (dir, sha) => { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, 'passed'), `${sha}\n`); };

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const run = (cmd, ...a) => execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  const repo = run('gh', 'repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner');
  const api = (...a) => JSON.parse(run('gh', 'api', ...a) || 'null');
  const arg = process.argv.slice(2);
  let n, since = new Date().toISOString();
  try {
    if (arg[0] === '--wait') {
      n = Number(arg[1]);
      if (!n) throw new Error('usage: bin/ship --wait <request>');
      since = api(`repos/${repo}/issues/${n}/events?per_page=100`).filter((e) => e.event === 'labeled' && e.label?.name === MARK).map((e) => e.created_at).sort().at(-1) || since;
    } else {
      const branch = run('git', 'rev-parse', '--abbrev-ref', 'HEAD'), name = arg[0] || branch.replace(/^worktree-/, ''), head = `door/${name}`;
      { const said = namesCheck(); if (said) console.log(`bin/ship: ${said}`); } // (report 690282ee: said, never a stop)
      run('git', ...FETCH); // (before the read, which a refused piece would spend for nothing)
      const stacked = stackedOn((...a) => run('git', ...a), name);
      if (stacked.length) {
        console.log(`door/${name}: not asked: ${stacked[0]}${stacked.length > 1 ? ` (and ${stacked.length - 1} more)` : ''}; the door refuses both while they share commits: one piece of a stack at the door at a time, the one below first, the next after it merges`);
        process.exit(1);
      }
      read(name, run);
      execFileSync('git', ['push', '-q', '-u', leaseOf((...a) => run('git', ...a), name), 'origin', `HEAD:${head}`], { stdio: 'inherit' });
      const [owner] = repo.split('/');
      const found = api(`repos/${repo}/pulls?head=${owner}:${head}&state=open`)[0], subject = run('git', 'log', '-1', '--format=%s');
      n = found?.number;
      if (!n) n = api(`repos/${repo}/pulls`, '-f', `title=${subject}`, '-f', `head=${head}`, '-f', 'base=main', '-f', `body=${bodyOf(subject)}`).number;
      else if (askedBody(found.body, subject)) run('gh', 'pr', 'edit', String(n), '-R', repo, '--body', askedBody(found.body, subject));
      since = new Date().toISOString();
      api(`repos/${repo}/issues/${n}/labels`, '-f', `labels[]=${MARK}`);
      run('gh', 'api', `repos/${repo}/dispatches`, '-f', `event_type=${MARK}`);
      console.log(`#${n} asked of the door at ${since}`);
    }
  } catch (e) { console.error(`bin/ship: the door could not be asked: ${e.message}`); process.exit(2); }
  const start = Date.now();
  let unmarked = 0;
  for (;;) {
    let got = null;
    try { got = ended({ pull: api(`repos/${repo}/pulls/${n}`), comments: api(`repos/${repo}/issues/${n}/comments?per_page=100&since=${since}`), since }); } catch (e) { console.error(`bin/ship: #${n} not read this time: ${e.message}`); }
    if (got?.end === 'merged') {
      console.log(`#${n} merged onto main at ${got.at}`);
      // the Mac's job at the new tip, detached: it outlives this wait, and holds the measuring lock while it runs
      let s = null;
      try { s = await startAfterMain(process.cwd()); } catch (e) { s = { ok: false, said: `bin/after-main not started (${e.message}): run bin/after-main` }; }
      (s.ok ? console.log : console.error)(s.said);
      process.exit(0);
    }
    if (got?.end === 'back') { console.log(`#${n} back from the door:\n${got.lines.join('\n')}`); process.exit(1); }
    if (got?.end === 'closed') { console.log(`#${n} closed unmerged`); process.exit(2); }
    unmarked = got?.end === 'unmarked' ? unmarked + 1 : 0; // the door answers before it takes the mark off, save where it failed
    if (unmarked > 2) { console.log(`#${n}: its mark was taken off with no answer from the door`); process.exit(2); }
    if (Date.now() - start > LONGEST) { console.log(`#${n}: no end from the door in three hours; bin/ship --wait ${n} waits again`); process.exit(2); }
    await new Promise((r) => setTimeout(r, EVERY));
  }
}

/* The one reader, before the door is asked: exits 1 with its finds, or returns, the finds beyond the piece reported. Its record
   stands in the clone's git folder, door-read/<name>.json, so each worktree of the clone sees it. Not held yet: a new name, a
   deleted record or a push by hand skips it; the door's stamp on a read piece is W1.13's. */
function read(name, run) {
  const root = run('git', 'rev-parse', '--show-toplevel'), at = path.join(path.resolve(root, run('git', 'rev-parse', '--git-common-dir')), 'door-read', `${name}.json`);
  // (a stale origin/main would count others' landed lines as the piece's; door/* gives a stacked piece its base, into
  // DOORS, and --prune drops a deleted one)
  run('git', ...FETCH);
  // (the record keys the tree, so an amend that changes nothing is no new version)
  const sha = run('git', 'rev-parse', 'HEAD'), tree = run('git', 'rev-parse', 'HEAD^{tree}'), base = readBase((...a) => run('git', ...a), name, passedIn(path.dirname(at)));
  let record = null; try { record = JSON.parse(fs.readFileSync(at, 'utf8')); } catch { /* never read */ }
  const next = nextRead(record, tree);
  if (next.act === 'refuse') { console.log(`door/${name}: not read, ${next.why}`); process.exit(1); }
  const got = readPiece({ root, base, head: sha, ask: run('git', 'log', '--format=%B', `${base}..HEAD`), prior: next.prior || null });
  const end = lookOf({ ...got, prior: next.prior || null });
  for (const f of end.reports) {
    // (exit 3: reports sit on that file; this find is filed beside them, leaves the one open at its line as it is, or
    // reopens the one settled there, report 337b35fa: a fault back on a mended line is that report again, never dropped)
    const file = (extra = []) => spawnSync(path.join(root, 'bin', 'report'), [...reportArgs(f, name), ...extra], { encoding: 'utf8' });
    let r = file();
    const at = r.status === 3 ? filedAt(r.stderr, reportArgs(f, name)[2]) : null;
    if (r.status === 3 && !at) r = file(['--new']);
    else if (at?.status === 'settled') r = file(['--same', at.id]);
    else if (at) { console.log(`bin/ship: a find beyond the piece is ${at.id}'s, open already: ${f.file}:${f.line}`); continue; }
    console.log(r.error || (r.status && r.status !== 3) ? `bin/ship: a find beyond the piece was not reported (${r.error?.message || String(r.stderr).trim()}): ${f.file}:${f.line} ${f.why}` : String(r.stdout || r.stderr).trim());
  }
  console.log(`door/${name}: read in ${got.seconds} s, ${got.faults.length} find(s), ${end.returned.length} on its own lines`);
  if (end.end === 'pass') { fs.rmSync(at, { force: true }); pass(path.dirname(at), sha); return; }
  fs.mkdirSync(path.dirname(at), { recursive: true });
  fs.writeFileSync(at, JSON.stringify({ head: tree, returned: end.returned, refused: end.end === 'refuse' }, null, 1));
  console.log(`door/${name}: ${end.end === 'refuse' ? 'refused at its one look: cut it smaller, as a piece of a new name' : 'returned once: mend these, commit, and ship again'}`);
  for (const f of end.returned) console.log(`  ${f.file}:${f.line} — ${f.input}: gives ${f.got}, should give ${f.expected} (${f.why})`);
  process.exit(1);
}
