#!/usr/bin/env node
/*
 * bin/ship — a piece to main through the door (plan wow, W1.3), from its worktree: pushes the branch as door/<name> (its
 * push takes the quick check), opens its pull request onto main or finds it, marks it `ship`, wakes the door, then waits
 * until the door ends it. Run it in the background: its end is the session's wake.
 *
 *   bin/ship [<name>]          send this worktree's branch and wait; <name> defaults to the branch's, less "worktree-"
 *   bin/ship --wait <request>  wait only, for a request already asked
 *
 * Once merged it starts bin/after-main detached (the Mac's steps at main's tip, W1.9), its output in after-main.log in the
 * git common dir, and says where. A merge made without bin/ship is covered by the next bin/after-main at the tip.
 *
 * Exit 0: merged onto main. Exit 1: back, with the door's refused: list printed; mend it and ship again. Exit 2: closed
 * unmerged, the door could not be asked, its mark taken off with no answer, or no end within three hours.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { noAsk } from '../../.github/workflows/door/pick.mjs';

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
export async function startAfterMain(log, bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'bin', 'after-main')) {
  let fd;
  try { fd = fs.openSync(log, 'a'); } catch (e) { return { ok: false, said: `bin/after-main not started: its log ${log} could not be opened (${e.message}): run bin/after-main` }; }
  try {
    const c = spawn(bin, [], { detached: true, stdio: ['ignore', fd, fd] });
    // (a spawn that fails says so before the exit: its error comes after the call, as an event)
    const failed = await new Promise((r) => { c.once('error', r); c.once('spawn', () => r(null)); });
    if (failed) return { ok: false, said: `bin/after-main could not start (${failed.message}): run bin/after-main` };
    c.unref();
    return { ok: true, said: `bin/after-main started at main's tip: its log is ${log}` };
  } finally { fs.closeSync(fd); }
}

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
      execFileSync('git', ['push', '-q', '-u', '--force-with-lease', 'origin', `HEAD:${head}`], { stdio: 'inherit' });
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
      try { s = await startAfterMain(path.join(run('git', 'rev-parse', '--path-format=absolute', '--git-common-dir'), 'after-main.log')); } catch (e) { s = { ok: false, said: `bin/after-main not started (${e.message}): run bin/after-main` }; }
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
