#!/usr/bin/env node
/*
 * tools/shared/door-time.mjs — the door's measure (plan wow, W1.2), for each piece the door landed (door.yml): finished to
 * live, from its request's first `ship` label to the hour GitHub marked the request merged, which is when the door's push
 * put its commits on main; and the time it waited on another piece, the part of that span when a door run held another
 * request, from that run's pick to its close. Read from GitHub, which is the source; kept in the record, door-history.jsonl
 * in the clone's git folder beside bin/land's land-history.jsonl, a line per landed piece: a landed piece's times never
 * change, and each read costs a call per door run (toolkit-standard §D 17's exception).
 *
 *   node tools/shared/door-time.mjs [--repo <owner/name>]              every landed piece the record lacks added; its table
 *   node tools/shared/door-time.mjs <request> [--repo <owner/name>]    that piece beside the record's others' median and
 *                                                                      90th; exit 1 when it is later than their 90th
 *
 * The repository is origin's unless --repo names one. A landed piece is a merged request that carries the mark. Exit 2
 * where the request is not a landed piece, or GitHub cannot be read.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const MARK = 'ship', WORKFLOW = 'door.yml';
// a run holding the door at a piece's ask was made before it: 2 h covers the door's jobs' timeouts (5 + 45 + 5 + 5 min,
// door.yml and check-parts.yml) and the waits for machines between them
const BEFORE = 2 * 3600;
const at = (t) => Date.parse(t) / 1000;

/* When a request was first asked: its first `ship` label, or null. */
export const firstAsk = (events) => events.filter((e) => e.event === 'labeled' && e.label?.name === MARK).map((e) => at(e.created_at)).sort((a, b) => a - b)[0] ?? null;
/* Which request a door run held, and from when to when (its pick's start to its close's end); null for a run that took
   none or never closed. */
export function held(jobs) {
  const close = jobs.find((j) => /^close #\d+$/.test(j.name) && j.completed_at && j.conclusion !== 'skipped'), pick = jobs.find((j) => j.name === 'pick');
  return close && pick?.started_at ? { n: Number(close.name.slice(7)), from: at(pick.started_at), to: at(close.completed_at) } : null;
}
/* Seconds of [from, to] covered by the holds of requests other than `n`, each second counted once. */
export function waited({ n, from, to }, holds) {
  const spans = holds.filter((h) => h.n !== n).map((h) => [Math.max(from, h.from), Math.min(to, h.to)]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
  let total = 0, end = -Infinity;
  for (const [a, b] of spans) { if (b > end) { total += b - Math.max(a, end); end = b; } }
  return total;
}
/* The value at fraction q of xs, by nearest rank (the 90th of ten is the ninth). */
export const rank = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.max(0, Math.ceil(q * s.length) - 1)] : null; };
/* A piece beside the record's other pieces: their median and 90th of finished to live and of waited, and whether it is
   later than their 90th. With no other piece there is nothing to be later than. */
export function beside(piece, record) {
  const others = record.filter((r) => r.n !== piece.n), live = others.map((r) => r.toLive), wait = others.map((r) => r.waited);
  const p90 = rank(live, 0.9);
  return { others: others.length, median: rank(live, 0.5), p90, waitMedian: rank(wait, 0.5), wait90: rank(wait, 0.9), late: p90 !== null && piece.toLive > p90 };
}
const span = (s) => (s === null ? '-' : s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${(s / 3600).toFixed(2)} h`);
const pieceLine = (p) => `#${p.n}: finished to live ${span(p.toLive)}, waited on another piece ${span(p.waited)}`;
const besideLine = (b) => (b.others
  ? `the record's ${b.others} other piece(s): finished to live median ${span(b.median)}, 90th ${span(b.p90)}; waited median ${span(b.waitMedian)}, 90th ${span(b.wait90)}`
  : 'the record holds no other piece: nothing to compare');

/* A landed piece's line, read through `pages(path)` (every page of a GitHub API read), or null where `n` is not one. */
export function readPiece(pages, repo, n) {
  const pull = pages(`repos/${repo}/pulls/${n}`)[0];
  if (!pull?.merged_at || !pull.labels.some((l) => l.name === MARK)) return null;
  const asked = firstAsk(pages(`repos/${repo}/issues/${n}/events?per_page=100`).flat()), live = at(pull.merged_at);
  if (asked === null) return null;
  const iso = (s) => new Date(s * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
  const runs = pages(`repos/${repo}/actions/workflows/${WORKFLOW}/runs?per_page=100&created=${iso(asked - BEFORE)}..${iso(live)}`).flatMap((p) => p.workflow_runs)
    .filter((r) => at(r.created_at) <= live && at(r.updated_at) >= asked - BEFORE);
  const holds = runs.map((r) => held(pages(`repos/${repo}/actions/runs/${r.id}/jobs?per_page=100`).flatMap((p) => p.jobs))).filter(Boolean);
  return { n, asked: iso(asked), live: pull.merged_at, toLive: live - asked, waited: waited({ n, from: asked, to: live }, holds) };
}
/* Every landed piece's number, oldest first. */
export const landed = (pages, repo) => pages(`repos/${repo}/pulls?state=closed&base=main&per_page=100`).flat()
  .filter((p) => p.merged_at && p.labels.some((l) => l.name === MARK)).sort((a, b) => at(a.merged_at) - at(b.merged_at)).map((p) => p.number);

const recordFile = (dir) => path.join(execFileSync('git', ['-C', dir, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim(), 'door-history.jsonl');
const readRecord = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : []);

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const args = process.argv.slice(2), repoAt = args.indexOf('--repo');
  const stop = (why) => { console.error(`door-time: ${why}`); process.exit(2); };
  const named = repoAt >= 0 ? args.splice(repoAt, 2)[1] : null, [want, extra] = args;
  if (extra || (want && !/^\d+$/.test(want))) stop('usage: door-time.mjs [<request>] [--repo <owner/name>]');
  let repo = named;
  if (!repo) {
    let url = '';
    try { url = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* said below */ }
    repo = /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/.exec(url)?.[1] || stop(`origin (${url || 'none'}) is not a GitHub repository: name one with --repo`);
  }
  const pages = (p) => {
    try { return JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', p], { encoding: 'utf8', maxBuffer: 1e9, stdio: ['ignore', 'pipe', 'pipe'] })); } catch (e) {
      if (/HTTP 404/.test(e.stderr || '')) return [];
      return stop(`GitHub could not be read (${p}): ${String(e.stderr || e.message).trim().split('\n')[0]}`);
    }
  };
  let file;
  try { file = recordFile('.'); } catch { stop('run it in a clone of the repository: the record is kept in its git folder'); }
  const record = readRecord(file), has = new Set(record.map((r) => r.n));
  const add = (n) => { const p = readPiece(pages, repo, n); if (p) { fs.appendFileSync(file, `${JSON.stringify(p)}\n`); record.push(p); has.add(n); } return p; };
  if (want) {
    const n = Number(want), piece = record.find((r) => r.n === n) || add(n);
    if (!piece) stop(`#${n} of ${repo} is not a piece the door landed: no merged request carrying the mark \`${MARK}\``);
    const b = beside(piece, record);
    console.log(`${pieceLine(piece)}\n${besideLine(b)}${b.late ? `\nlate: #${n} took longer than the 90th` : ''}`);
    process.exitCode = b.late ? 1 : 0;
  } else {
    for (const n of landed(pages, repo)) if (!has.has(n)) add(n);
    for (const p of record) console.log(pieceLine(p));
    const live = record.map((r) => r.toLive), wait = record.map((r) => r.waited);
    console.log(record.length ? `${record.length} piece(s): finished to live median ${span(rank(live, 0.5))}, 90th ${span(rank(live, 0.9))}; waited median ${span(rank(wait, 0.5))}, 90th ${span(rank(wait, 0.9))}` : `no piece of ${repo} landed through the door yet`);
  }
}
