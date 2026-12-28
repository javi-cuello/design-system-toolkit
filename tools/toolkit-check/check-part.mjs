#!/usr/bin/env node
/*
 * One machine's part of the check, where several share it (.github/workflows/check-parts.yml): `bin/check --part=<i>/<n>`.
 * (the list below is `bin/check --list --part=0/1`, where a long suite is listed by its own parts: tools/shared/part.mjs)
 *
 *   bin/check --list | node tools/toolkit-check/check-part.mjs <i>/<n>    the i-th of n parts' lines, i from 0, longest first
 *   bin/check --list | node tools/toolkit-check/check-part.mjs --table <n>   every part: its steps and its reckoned time
 *   bin/check --list | node tools/toolkit-check/check-part.mjs --whole <folder>   the closing job's: exit 1 unless the lines the
 *     green parts left there (bin/check writes check-part-ran in its tree's git dir, only where its part is green) are the list, each once
 *   node tools/toolkit-check/check-part.mjs --ran <the run's steps> < its part   that part's lines as --list words them (bin/check)
 *
 * Nothing is assigned by hand: every part deals the whole list the same way and takes its own share, so a new suite is in
 * one part from the commit that adds it. Each part first holds its deal to the list (wrongDeal): a step in no part or in two
 * stops the run with exit 2, and so does a part with nothing to run, which would read as green.
 * A deal goes by check-part-times.json, each long step's seconds on GitHub's machine; a step it lacks counts `short`. A time
 * gone stale makes one part longer than another and loses nothing.
 * A machine whose own list differs (a project registered there) turns the closing job red; the runners hold no project.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nameOf } from './step-times.mjs';

export const WORKERS = 4, CHROMES = 2; // how many steps a runner takes at once, and how many of them a browser (bin/check --workers, LIMITS)
const sum = (steps) => steps.reduce((n, s) => n + s.seconds, 0);
/* The seconds a part takes at the least: its longest step, its work over its workers, its Chrome steps over theirs, and
   the steps of any other one tag, which never overlap. */
export function reckoned(steps) {
  const tags = [...new Set(steps.flatMap((s) => s.tags))];
  return Math.max(0, ...steps.map((s) => s.seconds), sum(steps) / WORKERS, ...tags.map((t) => sum(steps.filter((s) => s.tags.includes(t))) / (t === 'chrome' ? CHROMES : 1)));
}
/* The list's lines → `n` parts, the longest step first, each to the part that stays the shortest with it, then to the one
   with the least work; in a part, a step nothing may run beside comes first, then the longest. */
export function deal(lines, n, { short, steps: known }) {
  const parts = Array.from({ length: n }, () => []);
  const all = lines.map((line, i) => { const [shares, ...fields] = line.split('\t'); return { line, i, alone: !shares || shares === 'alone', tags: shares === '-' ? [] : shares.split(','), seconds: known[fields.join(' ')] ?? known[nameOf(fields)] ?? short }; }).sort((a, b) => b.seconds - a.seconds || a.i - b.i);
  for (const s of all) {
    const [to] = parts.map((p) => ({ p, takes: reckoned([...p, s]), work: sum(p) })).sort((a, b) => a.takes - b.takes || a.work - b.work);
    to.p.push(s);
  }
  return parts.map((p) => p.sort((a, b) => b.alone - a.alone || b.seconds - a.seconds || a.i - b.i));
}
/* What is wrong with a deal of the list: each line in no part, or in more parts than it stands in the list. */
export function wrongDeal(lines, parts) {
  const count = (xs) => xs.reduce((m, l) => m.set(l, (m.get(l) || 0) + 1), new Map()), want = count(lines), got = count(parts.flat().map((s) => s.line));
  return [...new Set([...want.keys(), ...got.keys()])].filter((l) => (want.get(l) || 0) !== (got.get(l) || 0)).map((l) => `${l.split('\t').slice(1).join(' ')}: in the list ${want.get(l) || 0} time(s), dealt ${got.get(l) || 0}`);
}
/* A run's lines as `bin/check --list` words them: a run names the copies it froze, a new folder on each machine, where a
   list, which freezes nothing, holds a placeholder. `all` is the run's whole list, whose s_judged_copies names that folder. */
export function asListed(lines, all) {
  const root = all.map((l) => l.split('\t')).find((f) => f[1] === 's_judged_copies')?.[2];
  return lines.map((l) => l.split('\t')).map((f) => (f[1] === 's_judged_copies' ? [f[0], f[1], '-', ...f.slice(3).map(() => '')] : f.map((x) => (root && x === root ? '<frozen at run>' : x))).join('\t'));
}
export const TIMES = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-part-times.json');

if (process.argv[1] && fileURLToPath(import.meta.url) === (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })()) {
  const stop = (why) => { console.error(`check-part: ${why}`); process.exit(2); };
  const read = (text) => text.split('\n').filter((l) => l.trim());
  if (process.argv[2] === '--ran') {
    if (!process.argv[3]) stop("--ran takes the file that holds the run's whole list");
    process.stdout.write(asListed(read(fs.readFileSync(0, 'utf8')), read(fs.readFileSync(process.argv[3], 'utf8'))).map((l) => `${l}\n`).join(''));
    process.exit(0);
  }
  if (process.argv[2] === '--whole') {
    if (!process.argv[3]) stop('--whole takes the folder the parts left what they ran in');
    const lines = read(fs.readFileSync(0, 'utf8'));
    const files = fs.existsSync(process.argv[3]) ? fs.readdirSync(process.argv[3], { recursive: true, withFileTypes: true }).filter((f) => f.isFile()) : [];
    const wrong = wrongDeal(lines, files.map((f) => read(fs.readFileSync(path.join(f.parentPath, f.name), 'utf8')).map((line) => ({ line }))));
    if (!lines.length || wrong.length) { console.error(`the green parts are not the whole check:\n${wrong.join('\n') || 'the list is empty'}`); process.exit(1); }
    console.log(`every one of the ${lines.length} steps ran in one part and passed (${files.length} parts)`);
    process.exit(0);
  }
  const table = process.argv[2] === '--table', [, i, n] = /^(\d+)\/(\d+)$/.exec(table ? `0/${process.argv[3]}` : process.argv[2] || '') || [];
  if (!(+n >= 1 && +i < +n)) stop('usage: check-part.mjs <i>/<n> | --table <n> | --whole <folder> | --ran <steps>, i from 0 and under n');
  const lines = fs.readFileSync(0, 'utf8').split('\n').filter((l) => l.trim()), parts = deal(lines, +n, JSON.parse(fs.readFileSync(TIMES, 'utf8'))), wrong = wrongDeal(lines, parts);
  if (wrong.length) stop(`the parts are not the list:\n${wrong.join('\n')}`);
  const empty = parts.findIndex((p) => !p.length);
  if (empty >= 0) stop(`part ${empty} of ${n} has nothing to run: ${lines.length} step(s) in the list`);
  if (table) parts.forEach((p, k) => console.log(`${k}/${n}: ${p.length} steps, about ${Math.round(reckoned(p))} s; ${p.filter((s) => s.seconds >= 60).map((s) => `${s.line.split('\t').slice(1).join(' ')} ${s.seconds}`).join(', ')}`));
  else { console.error(`part ${i} of ${n} (from 0): ${parts[+i].length} of ${lines.length} steps`); process.stdout.write(parts[+i].map((s) => `${s.line}\n`).join('')); }
}
