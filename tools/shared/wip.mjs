#!/usr/bin/env node
/*
 * tools/shared/wip.mjs — work never sits on one machine (report a842a9c4).
 *
 *   node tools/shared/wip.mjs park     each registered project repo: park its stranded main on origin's wip/<host>
 *
 * A project worked from two machines diverged for a day: one held 97 commits it could not push (its check was red),
 * while the other pushed main, and neither was told. The pre-push hook lets a push to wip/* through unchecked
 * (tools/project-check/pre-push.mjs), and closing says a main behind or diverged; this makes the parking automatic and
 * the other machine told:
 *
 * - park: the local main (origin's default branch, whatever is checked out) whose unpushed commits are an hour old is
 *   pushed, as it is, to origin's wip/<host>, at most one try an hour per repo (a project's host may build a preview of
 *   every pushed branch). Before it, origin is asked what wip/<host> holds: the push replaces it only when this main
 *   already holds that (its own earlier park, even one whose mark was lost), under a lease on it, so a second clone or a
 *   machine with the same name is refused, never overwritten. Once origin's main holds the branch's changes (merged,
 *   rebased or squashed: judged by patch, then by content), it is deleted under the same lease. The Stop hook runs it in the background
 *   (hooks.mjs); a try that failed is kept for closing to say, and cleared once nothing is stranded.
 * - others: every other wip/* branch holding changes origin's main lacks, which closing names.
 *
 * <host> is settled once per machine (the Mac's LocalHostName, else the host name) and kept in the state folder: a
 * name that followed the network (mbp.lan, an address) would turn this machine's own parked branch into "another's".
 * The toolkit is not parked: it lands through bin/land, from worktrees. A limit: a branch squashed into main whose lines
 * main later edits again conflicts in the content test, so it is named until someone deletes it.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { stateDir } from '../claude-hooks/state-dir.mjs';

const HOUR = 60 * 60 * 1000;
const MARK = 'toolkit-wip-tried';

/** A machine name as a branch name: "Javiers-MacBook-Air.local" → "javiers-macbook-air". */
export const tagOf = (name) => String(name || '').replace(/\.local$/i, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'host';
/** This machine's tag, settled once and kept (wip-host in the state folder). */
export function hostTag() {
  const f = path.join(stateDir(), 'wip-host');
  try { const t = fs.readFileSync(f, 'utf8').trim(); if (t) return t; } catch { /* settled below */ }
  const mac = process.platform === 'darwin' ? (spawnSync('scutil', ['--get', 'LocalHostName'], { encoding: 'utf8' }).stdout || '').trim() : '';
  const t = tagOf(mac || os.hostname());
  try { fs.writeFileSync(f, t + '\n'); } catch { /* the same name next time, from the same source */ }
  return t;
}

/** git that never prompts: no credential dialog, ssh in batch mode keeping the repo's own command; GIT_SSH left alone. */
export function quietEnv(repo, env = process.env) {
  const out = { ...env, GIT_TERMINAL_PROMPT: '0' };
  if (!env.GIT_SSH) {
    const own = (spawnSync('git', ['-C', repo, 'config', 'core.sshCommand'], { encoding: 'utf8' }).stdout || '').trim();
    out.GIT_SSH_COMMAND = `${env.GIT_SSH_COMMAND || own || 'ssh'} -o BatchMode=yes`;
  }
  return out;
}
// local git plainly; the network calls (push, ls-remote) with quietEnv, so no prompt can hang a background run
const NETWORK = new Set(['push', 'ls-remote', 'fetch']);
const run = (repo, args, timeout = 30000) => {
  const r = spawnSync('git', ['-C', repo, '-c', 'credential.interactive=never', ...args], { encoding: 'utf8', timeout, env: NETWORK.has(args[0]) ? quietEnv(repo) : process.env });
  const err = (r.stderr || '').trim();
  // the cause, not git's closing "failed to push some refs" or its advice
  const cause = err.split('\n').find((l) => /^(fatal|error|remote: error|\s*! \[)/.test(l)) || err.split('\n')[0] || (r.error ? r.error.message : r.signal ? `stopped by ${r.signal}` : '');
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err, cause: cause.trim() };
};
const sha = (repo, ref) => run(repo, ['rev-parse', '-q', '--verify', ref]).out;

/** origin's default branch as a local name ("main"), when origin exists; null otherwise. */
export function mainOf(repo) {
  if (!run(repo, ['remote', 'get-url', 'origin']).ok) return null;
  const head = run(repo, ['symbolic-ref', '-q', '--short', 'refs/remotes/origin/HEAD']).out.replace(/^origin\//, '');
  for (const b of [head, 'main', 'master'].filter(Boolean)) if (sha(repo, `refs/heads/${b}`) && sha(repo, `refs/remotes/origin/${b}`)) return b;
  return null;
}
/** Changes `ref` holds that `base` lacks: 0 when every commit has a copy in base by patch (rebased), or when merging
    it into base would change nothing (squashed, a conflict resolved, a merge's own changes); else its commits. */
export function lacking(repo, base, ref) {
  const c = run(repo, ['rev-list', '--count', '--cherry-pick', '--right-only', `${base}...${ref}`]);
  if (!c.ok) return Infinity;   // unsure is never "held": nothing is deleted on a git error
  const n = Number(c.out) || 0;
  if (!n) return 0;
  const m = run(repo, ['merge-tree', '--write-tree', base, ref]);
  return m.ok && m.out.split('\n')[0] === sha(repo, `${base}^{tree}`) ? 0 : n;
}
/** What origin's wip/<host> really holds now: { ok, sha } ('' when it is not there). */
const onOrigin = (repo, ref) => { const l = run(repo, ['ls-remote', 'origin', `refs/heads/${ref}`]); return { ok: l.ok, sha: l.ok ? (l.out.split(/\s/)[0] || '') : null, cause: l.cause }; };

const markFile = (repo) => { const f = run(repo, ['rev-parse', '--git-path', MARK]).out; return f ? path.resolve(repo, f) : null; };
const readMark = (repo) => { try { return JSON.parse(fs.readFileSync(markFile(repo), 'utf8')); } catch { return null; } };
const writeMark = (repo, m) => { const f = markFile(repo); if (f) try { fs.writeFileSync(f, JSON.stringify(m) + '\n'); } catch { /* tried again next stop */ } };

/** What `park` would push, or why not: { push: true, count } when main's unpushed commits are `age` old. */
export function stranded(repo, { now = Date.now(), age = HOUR, host = hostTag() } = {}) {
  const main = mainOf(repo);
  if (!main) return { push: false, why: 'no origin main' };
  const times = run(repo, ['log', '--format=%ct', `refs/remotes/origin/${main}..refs/heads/${main}`]).out.split('\n').filter(Boolean).map(Number);
  if (!times.length) return { push: false, why: 'nothing unpushed', main };
  if (now - Math.min(...times) * 1000 < age) return { push: false, why: 'unpushed for under an hour', main };
  const there = sha(repo, `refs/remotes/origin/wip/${host}`);
  if (there && there === sha(repo, `refs/heads/${main}`)) return { push: false, why: `already parked on wip/${host}`, main };
  return { push: true, main, count: times.length };
}

/** One repo: push its stranded main to wip/<host>, or delete that branch once origin's main holds it. One network
    try an hour at most, marked before it starts, so stops that come while it runs do not start another. */
export function park(repo, { now = Date.now(), host = hostTag() } = {}) {
  const ref = `wip/${host}`;
  const s = stranded(repo, { now, host });
  const mark = readMark(repo);
  // nothing stranded any more (pushed by hand): an old park failure is no longer true; a delete's still is
  if (s.why === 'nothing unpushed' && mark && mark.op === 'park' && (mark.failed || mark.trying)) writeMark(repo, { at: mark.at, op: 'park', cleared: true });
  const main = s.main;
  if (!main) return { did: null, why: s.why };
  const there = sha(repo, `refs/remotes/origin/${ref}`);
  // a delete that failed, of a branch since gone: no longer true either
  if (mark && mark.op === 'delete' && (mark.failed || mark.trying) && !there) writeMark(repo, { at: mark.at, op: 'delete', cleared: true });
  const merged = there && !s.push && !lacking(repo, `refs/remotes/origin/${main}`, there);
  if (!s.push && !merged) return { did: null, why: s.why };
  if (mark && mark.at && now - Date.parse(mark.at) < HOUR) return { did: null, why: 'parked or tried within the hour' };
  const op = merged ? 'delete' : 'park';
  writeMark(repo, { at: new Date(now).toISOString(), op, trying: true });
  const said = merged ? remove(repo, ref, there) : put(repo, ref, main, s.count);
  writeMark(repo, { at: new Date(now).toISOString(), op, ref, ...said });
  return said;
}

/* The push: origin's wip/<host> is replaced only when this main already holds what is there. */
function put(repo, ref, main, count) {
  const head = sha(repo, `refs/heads/${main}`);
  const o = onOrigin(repo, ref);
  if (!o.ok) return { failed: `could not park ${count} unpushed commit(s) on ${ref}: ${o.cause}` };
  if (o.sha && (!sha(repo, `${o.sha}^{commit}`) || lacking(repo, head, o.sha))) return { failed: `could not park ${count} unpushed commit(s): ${ref} on origin holds work this main lacks, written by another clone, a machine of the same name, or this machine's own park since dropped from main` };
  const p = run(repo, ['push', '-q', `--force-with-lease=refs/heads/${ref}:${o.sha}`, 'origin', `${head}:refs/heads/${ref}`], 120000);
  return p.ok ? { did: `parked ${count} commit(s) on ${ref}` } : { failed: `could not park ${count} unpushed commit(s) on ${ref}: ${p.cause}` };
}
/* The delete, of what this clone saw there only; gone already (deleted there, the tracking ref left behind) is let go. */
function remove(repo, ref, there) {
  const o = onOrigin(repo, ref);
  if (!o.ok) return { failed: `could not delete ${ref}: ${o.cause}` };
  if (!o.sha) { run(repo, ['update-ref', '-d', `refs/remotes/origin/${ref}`]); return { did: `${ref} was already gone` }; }
  if (o.sha !== there) return { did: null, why: `${ref} moved on origin since this clone saw it: left for the next fetch` };
  const d = run(repo, ['push', '-q', `--force-with-lease=refs/heads/${ref}:${there}`, 'origin', `:refs/heads/${ref}`], 60000);
  return d.ok ? { did: `deleted ${ref}: origin's main holds its changes` } : { failed: `could not delete ${ref}: ${d.cause}` };
}

/** The last park's failure in this repo, for closing to say; null when it worked, was cleared or never ran. */
export function parkProblem(repo) {
  const m = readMark(repo);
  if (!m || !m.failed) return null;
  return `${m.failed}: ${m.op === 'delete' ? `once origin's main holds it, delete it by hand (git push origin --delete ${m.ref || 'wip/<host>'})` : 'settle it by hand (push main once green, or git push origin main:refs/heads/wip/<another name>)'}`;
}

/** Every other wip branch holding changes origin's main lacks: [{ ref, count }]. */
export function others(repo, { host = hostTag() } = {}) {
  const main = mainOf(repo);
  if (!main) return [];
  return run(repo, ['for-each-ref', '--format=%(refname:short)', 'refs/remotes/origin/wip/']).out.split('\n').filter(Boolean)
    .filter((r) => r !== `origin/wip/${host}`)
    .map((r) => ({ ref: r, count: lacking(repo, `refs/remotes/origin/${main}`, r) }))
    .filter((r) => r.count);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  if (process.argv[2] !== 'park') { console.error('usage: node tools/shared/wip.mjs park'); process.exit(2); }
  const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
  const real = (d) => { try { return fs.realpathSync(d); } catch { return path.resolve(d); } };
  const TOOLKIT = real(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')), seen = new Set();
  for (const r of contract.repos()) {
    // the toolkit lands through bin/land; two projects sharing one repo are parked once
    if (!fs.existsSync(path.join(r.dir, '.git')) || real(r.dir) === TOOLKIT || seen.has(real(r.dir))) continue;
    seen.add(real(r.dir));
    const res = park(r.dir);
    if (res.did || res.failed) console.log(`${r.name}: ${res.did || res.failed}`);
  }
}
