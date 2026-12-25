#!/usr/bin/env node
/*
 * tools/claude-hooks/loose-ends-history.mjs — loose-ends.mjs over a repo's past. It only reads; what a loose end is stays
 * in loose-ends.mjs.
 *   --replay --since <date> [--ref main]   walk the ref's commits since the date: added lines and messages, per kind
 *   --bench [--ref main]                   time the scan of a turn's diff (the last commits on the ref), p50 and p95
 *   [--repo <dir>]                         another repo than this one
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { KINDS, VOCAB, addedLines, atCommit, defaultCtx, git, home, scanAdded, scanMessage } from './loose-ends.mjs';

/* Every commit on `ref` since `since` (no merges), its message's hits and its added lines' hits, each with the commit. */
export function replay(repo, { since, ref = 'main', ctx = defaultCtx() } = {}) {
  const range = ['--no-merges', `--since=${since}`, ref];
  const hits = [];
  let commits = 0;
  for (const rec of git(repo, ['log', '--format=%x1e%H%x1f%B', ...range]).split('\x1e').slice(1)) {
    const [sha, body] = rec.split('\x1f');
    commits++;
    for (const h of scanMessage(body, ctx)) hits.push({ ...h, commit: sha.slice(0, 8), where: 'message' });
  }
  for (const rec of git(repo, ['log', '-p', '-U0', '--no-color', '--no-ext-diff', '--format=%x1e%H', ...range]).split('\x1e').slice(1)) {
    const nl = rec.indexOf('\n');
    const sha = rec.slice(0, nl);
    for (const h of scanAdded(addedLines(rec.slice(nl + 1)), ctx, atCommit(repo, sha, rec.slice(nl + 1)))) hits.push({ ...h, commit: sha.slice(0, 8), where: 'code' });
  }
  return { commits, hits };
}

export function counts(hits) {
  const c = Object.fromEntries(KINDS.map((k) => [k, 0]));
  for (const h of hits) c[h.kind]++;
  return c;
}

/* `n` hits of each kind, evenly spaced over its list (repeatable: the same history samples the same hits). */
export function samples(hits, n = VOCAB.replay.samples) {
  const out = {};
  for (const k of KINDS) {
    const all = hits.filter((h) => h.kind === k);
    out[k] = all.length <= n ? all : Array.from({ length: n }, (_, i) => all[Math.floor((i * all.length) / n)]);
  }
  return out;
}

function writeLog(repo, since, ref, result) {
  const dir = home(VOCAB.replay.dir);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `replay-since-${since}.log`);
  const c = counts(result.hits), s = samples(result.hits);
  const lines = [`loose-ends replay of ${path.basename(repo)} ${ref} since ${since}: ${result.commits} commits, written ${new Date().toISOString()}`, ''];
  for (const k of KINDS) {
    lines.push(`## ${k}: ${c[k]} hit(s), ${s[k].length} sampled`, '');
    for (const h of s[k]) lines.push(`${h.commit} ${h.where === 'message' ? 'message' : h.file}:${h.line}${h.phrase ? ` [${h.phrase}]` : ''}  ${h.text.slice(0, 200)}`);
    lines.push('');
  }
  fs.writeFileSync(file, lines.join('\n'));
  return file;
}

const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };

/* A turn's diff stood for by one commit: the last `turns` commits on `ref`, each fetched (git show -U0) and scanned. */
function bench(repo, { ref = 'main', turns = VOCAB.bench.turns, ctx = defaultCtx() } = {}) {
  const shas = git(repo, ['rev-list', '--no-merges', `--max-count=${turns}`, ref]).trim().split('\n').filter(Boolean);
  const scan = [], total = [];
  for (const sha of shas) {
    const t0 = performance.now();
    const diff = git(repo, ['show', '-U0', '--no-color', '--no-ext-diff', '--format=%B', sha]);
    const message = git(repo, ['log', '-1', '--format=%B', sha]);
    const t1 = performance.now();
    scanAdded(addedLines(diff), ctx, atCommit(repo, sha, diff));
    scanMessage(message, ctx);
    const t2 = performance.now();
    scan.push(t2 - t1); total.push(t2 - t0);
  }
  const r = (x) => Math.round(x * 10) / 10;
  return { turns: shas.length, scanP50: r(pct(scan, 50)), scanP95: r(pct(scan, 95)), p50: r(pct(total, 50)), p95: r(pct(total, 95)) };
}

const USAGE = 'usage: loose-ends-history.mjs --replay --since <YYYY-MM-DD> | --bench  [--ref main] [--repo <dir>]';
async function main(args) {
  const options = { replay: { type: 'boolean' }, bench: { type: 'boolean' }, since: { type: 'string' }, ref: { type: 'string', default: 'main' }, repo: { type: 'string', default: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..') } };
  let asked; try { asked = parseArgs({ args, options }).values; } catch (e) { console.error(`loose-ends-history: ${e.message.split('\n')[0]}`); return 2; }
  const { since, ref, repo } = asked;
  if (!asked.replay && !asked.bench) { console.error(USAGE); return 2; }
  if (ref.startsWith('-')) { console.error('loose-ends-history: --ref takes a ref, never an option'); return 2; }
  const ctx = defaultCtx();
  await ctx.ready;
  if (asked.replay) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(since || '')) { console.error('loose-ends-history: --replay needs --since <YYYY-MM-DD>'); return 2; }
    const result = replay(repo, { since, ref, ctx });
    const c = counts(result.hits);
    console.log(`loose-ends replay: ${ref} since ${since}, ${result.commits} commits`);
    for (const k of KINDS) console.log(`  ${k.padEnd(15)} ${String(c[k]).padStart(5)}`);
    console.log(`samples: ${writeLog(repo, since, ref, result)}`);
  }
  if (asked.bench) {
    const b = bench(repo, { ref, ctx });
    console.log(`loose-ends bench: ${b.turns} turns (the last commits on ${ref}): scan p50 ${b.scanP50} ms, p95 ${b.scanP95} ms; with git show p50 ${b.p50} ms, p95 ${b.p95} ms`);
  }
  return 0;
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) process.exitCode = await main(process.argv.slice(2));
