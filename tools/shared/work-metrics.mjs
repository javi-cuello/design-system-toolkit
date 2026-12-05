#!/usr/bin/env node
/*
 * tools/shared/work-metrics.mjs — whether the work method (toolkit-standard §D 28) makes work better, in numbers that
 * repeat: per land, from git alone, the commits it carried, how many were review fixes and the hours from its first
 * commit to the land; per branch, from the land queue's own history, the attempts, the reds and refusals before it
 * landed, and the worktree's age. The same numbers for any window, so a baseline and every later piece compare.
 *
 *   node tools/shared/work-metrics.mjs [--days 7] [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--json]
 *
 * A land, read from git: bin/land replays a batch onto main in seconds, so commits on main whose committer times sit
 * within GAP of each other are one land; its hours are the last committer time less the earliest author time.
 * Attempts and reds are read from land-history.jsonl (the queue's outcomes, appended by land.mjs, never swept); a
 * window that file does not cover says "not recorded", never zero.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const GAP = 120; // seconds between commits of one replayed batch
const git = (dir, ...a) => spawnSync('git', ['-C', dir, ...a], { encoding: 'utf8', timeout: 5000 }).stdout || '';
export const historyFile = (main) => path.join(git(main, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim(), 'land-history.jsonl');
export const REVIEW = /\breview\b/i;

/* One line per queue outcome (landed, red, refused), with what git says of the branch at that moment. */
export function record(main, b, outcome, file = historyFile(main)) {
  const base = git(main, 'merge-base', 'origin/main', b.sha).trim();
  const log = base ? git(main, 'log', '--format=%at%x09%s', `${base}..${b.sha}`).split('\n').filter(Boolean) : [];
  const tree = path.join(main, '.claude', 'worktrees', String(b.branch).replace(/^worktree-/, ''));
  let born = null; try { born = Math.round(fs.statSync(tree).birthtimeMs / 1000); } catch { /* no worktree */ }
  const entry = { at: Math.round(Date.now() / 1000), branch: b.branch, sha: b.sha, outcome, commits: log.length,
    reviews: log.filter((l) => REVIEW.test(l.split('\t').slice(1).join('\t'))).length,
    first: log.length ? Math.min(...log.map((l) => +l.split('\t')[0])) : null, born };
  fs.appendFileSync(file, JSON.stringify(entry) + '\n');
  return entry;
}

// a bare date to git is that date at the current time of day: pinned to midnight UTC, as Date.parse reads it
const at0 = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d}T00:00:00Z` : d);
/* Lands on main in [since, until), from git: { at, commits, reviews, hours }. */
export function lands(main, since, until, ref = 'origin/main') {
  const rows = git(main, 'log', ref, '--first-parent', `--since=${at0(since)}`, `--until=${at0(until)}`, '--format=%ct%x09%at%x09%s')
    .split('\n').filter(Boolean).map((l) => { const [ct, at, ...s] = l.split('\t'); return { ct: +ct, at: +at, s: s.join('\t') }; })
    .sort((a, b) => a.ct - b.ct);
  const out = [];
  for (const r of rows) {
    const last = out[out.length - 1];
    if (last && r.ct - last.end <= GAP) { last.end = r.ct; last.first = Math.min(last.first, r.at); last.commits++; last.reviews += +REVIEW.test(r.s); }
    else out.push({ end: r.ct, first: r.at, commits: 1, reviews: +REVIEW.test(r.s) });
  }
  return out.map((l) => ({ at: l.end, commits: l.commits, reviews: l.reviews, hours: (l.end - l.first) / 3600 }));
}

/* Branches in the window from the queue's history: attempts, reds before landing, landed, worktree age at the end. */
export function branches(entries, since, until) {
  const by = new Map();
  for (const e of entries.filter((e) => e.at >= since && e.at < until)) {
    const b = by.get(e.branch) || { branch: e.branch, attempts: 0, reds: 0, lands: 0, landed: false, age: null };
    // a red is a failed check; a conflict or a refused push is an attempt, never a red
    b.attempts++; if (e.outcome === 'landed') { b.landed = true; b.lands++; } else if (e.outcome === 'red') b.reds++;
    if (e.born) b.age = (e.at - e.born) / 3600;
    by.set(e.branch, b);
  }
  return [...by.values()];
}

export const median = (xs) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
const n1 = (x) => (x === null ? '—' : String(Math.round(x * 10) / 10));
const readHistory = (file) => { try { return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };

export function summary(main, since, until, { file = historyFile(main), ref = 'origin/main' } = {}) {
  const s = Math.floor(Date.parse(since) / 1000), u = Math.floor(Date.parse(until) / 1000);
  const L = lands(main, since, until, ref), entries = readHistory(file);
  // the queue's numbers only where its history covers the whole window: a partial window would read as fewer reds
  const recorded = entries.length > 0 && entries[0].at <= s;
  const B = recorded ? branches(entries, s, u) : [];
  const sum = (xs, k) => xs.reduce((a, x) => a + x[k], 0);
  return {
    window: `${since} → ${until}`, lands: L.length,
    commitsPerLand: L.length ? sum(L, 'commits') / L.length : null,
    reviewsPerLand: L.length ? sum(L, 'reviews') / L.length : null,
    hoursToLand: median(L.map((l) => l.hours)),
    // per branch landed, from the queue (a batch of two is one land in git, two here)
    redsPerLand: recorded && B.some((b) => b.landed) ? sum(B, 'reds') / sum(B, 'lands') : null,
    relandsPerBranch: recorded && B.length ? B.reduce((a, b) => a + Math.max(0, b.attempts - 1), 0) / B.length : null,
    ageAtEnd: recorded ? median(B.map((b) => b.age)) : null,
    recorded,
  };
}

export const line = (r) => `work ${r.window}: ${r.lands} lands · ${n1(r.commitsPerLand)} commits and ${n1(r.reviewsPerLand)} review fixes a land · ${n1(r.hoursToLand)} h first commit → land (median) · `
  + (r.recorded ? `${n1(r.redsPerLand)} reds a land, ${n1(r.relandsPerBranch)} re-lands a branch, worktree ${n1(r.ageAtEnd)} h old at its end` : 'reds, re-lands and worktree age not recorded for this window');

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const until = arg('--until', day(Date.now() + 864e5)), since = arg('--since', day(Date.parse(until) - (+arg('--days', 7)) * 864e5));
  const r = summary(HERE, since, until);
  console.log(process.argv.includes('--json') ? JSON.stringify(r) : line(r));
}
