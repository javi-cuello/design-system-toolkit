#!/usr/bin/env node
/*
 * Which steps of the check run slower than their recorded time by more than the spread or margin beside it (toolkit-standard
 * §D 0 H3).
 *
 *   node tools/toolkit-check/step-times.mjs --count [--root <dir>] [--items] [--durations <file>]
 *   node tools/toolkit-check/step-times.mjs --record [--root <dir>] [--durations <file>]
 *
 * It times nothing: a step's last time is the one check-parallel.mjs kept at its last green run (check-durations.json,
 * in the git folder of the clone this script is in, for whichever tree is counted), so the same files give the same
 * number whatever the machine is doing, and two trees counted at once are judged by the same times.
 * The record is step-times.json: `margin`, the share over a step's recorded time it may take, and `steps`, each step's
 * milliseconds; and `spread`, the share a step's own kept runs differed by under different loads, which takes the margin's
 * place for a step that has one. A step run once per project is one step, under its function's name alone, its longest run read.
 * What it does not open: how loaded the machine was at the run it judges, and the land's own re-runs.
 * A step the record lacks and a recorded one that is gone are each counted bad. A recorded step with no kept time yet
 * (new on this branch, its time written in the record from its author's own run) is judged from its first green run on;
 * where no step at all has a kept time, every one is bad, never none. --record adds the steps the record lacks and drops
 * those gone, and takes the spread of a step with enough runs kept; it never moves a time or a spread that is there, so
 * a step that grew slower cannot widen its own allowance.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { keyOf, RECENT } from './check-parallel.mjs';
import { counting, countRoot, sayCount } from '../shared/count.mjs';

const OWN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const RECORD = 'tools/toolkit-check/step-times.json';
const isStep = (key) => /^s_\w+/.test(key);
/* A step's name, no project's name or folder in it: a suite's file and its arguments; any other step its function, for
   what it is given is which project it reads. */
export const nameOf = (fields) => (fields[0] === 's_suite' ? fields.filter(Boolean).join(' ') : fields[0]);
/* What tells one run of a step from another in both the list and the kept times: the project's label, and whether it
   reads a frozen copy, which the list writes `<frozen at run>` or `-` and the kept times `<run>`. */
const runKey = (fields) => {
  if (fields[0] === 's_suite') return nameOf(fields);
  const [fn, ...given] = fields, frozen = given.some((f) => f === '-' || /^<(?:run|frozen at run)>/.test(f));
  return JSON.stringify([fn, given[0] && !path.isAbsolute(given[0]) && !/^(?:-$|<)/.test(given[0]) ? given[0] : '', frozen]);
};

/* The steps of a list (bin/check --list), each with its longest last time, or null where one of its runs has none. */
export function timed(list, last) {
  const kept = new Map();
  for (const [key, ms] of Object.entries(last)) if (Number.isFinite(ms)) { const k = runKey(key.split('\t')); kept.set(k, Math.max(kept.get(k) ?? 0, ms)); }
  const out = new Map();
  for (const l of list.split('\n')) {
    const fields = keyOf({ fields: l.split('\t').slice(1) }).split('\t');
    if (!isStep(fields[0] || '')) continue;
    const ms = kept.get(runKey(fields)) ?? null, name = nameOf(fields), had = out.get(name);
    out.set(name, had === null || ms === null ? null : Math.max(had ?? 0, ms));
  }
  return out;
}
/* Each step's spread: the most one kept run took over another that ran under a lower load. A longer run at the same load
   or a lower one is the step's own doing and adds nothing. None for a step with fewer runs kept than the scheduler keeps. */
export function spreads(last) {
  const out = new Map();
  for (const [key, runs] of Object.entries(last.recent || {})) {
    if (runs.length < RECENT) continue;
    const most = Math.max(0, ...runs.flatMap((a) => runs.filter((b) => a.load > b.load && b.ms > 0).map((b) => a.ms / b.ms - 1)));
    const name = nameOf(key.split('\t'));
    out.set(name, Math.max(out.get(name) ?? 0, Math.round(most * 100) / 100));
  }
  return out;
}
/* The items: { file, what, text?, bad } */
export function slower(steps, record) {
  if (!steps.size) throw new Error('step-times: no step listed');
  if (!(record.margin >= 0)) throw new Error(`step-times: ${RECORD} states no margin`);
  const known = record.steps || {}, blind = [...steps.values()].every((ms) => ms === null);
  const items = [...steps].map(([name, ms]) => ({ file: 'bin/check', what: name, bad: Number(blind || !Object.hasOwn(known, name) || ms > known[name] * (1 + (record.spread?.[name] ?? record.margin))) }));
  for (const name of Object.keys(known)) if (!steps.has(name)) items.push({ file: RECORD, what: name, text: JSON.stringify(name), bad: 1 });
  return items;
}
const readJson = (f, none) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return none; throw e; } };

if (process.argv[1] && (() => { try { return fs.realpathSync(process.argv[1]); } catch { return null; } })() === fileURLToPath(import.meta.url)) {
  const root = countRoot(OWN), at = process.argv.indexOf('--durations');
  const kept = at > 0 ? process.argv[at + 1] : path.join(execFileSync('git', ['-C', OWN, 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim(), 'check-durations.json');
  const list = execFileSync(path.join(root, 'bin/check'), ['--list'], { cwd: root, encoding: 'utf8', env: { ...process.env, TOOLKIT_LOCK_HELD: '1' }, maxBuffer: 1 << 26 });
  const last = readJson(kept, {}), steps = timed(list, last);
  const record = readJson(path.join(root, RECORD), { margin: 0, steps: {} });
  if (counting()) sayCount(slower(steps, record));
  else if (process.argv.includes('--record')) {
    const next = {}, spread = {}, seen = spreads(last);
    for (const [name, ms] of [...steps].sort(([a], [b]) => (a < b ? -1 : 1))) { const v = record.steps[name] ?? ms; if (v !== null) next[name] = v; const s = record.spread?.[name] ?? seen.get(name); if (s !== undefined && v !== null) spread[name] = s; }
    fs.writeFileSync(path.join(root, RECORD), JSON.stringify({ ...record, spread, steps: next }, null, 1) + '\n');
    console.log(`${Object.keys(next).length} of ${steps.size} steps recorded`);
  } else { console.error('usage: step-times.mjs --count [--root <dir>] [--items] [--durations <file>] | --record [--root <dir>] [--durations <file>]'); process.exit(2); }
}
