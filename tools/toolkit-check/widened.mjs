#!/usr/bin/env node
/*
 * Bounds and waivers moved with no dated reason (toolkit-standard §D 0): a check is loosened by one number or one more
 * entry, and only a dated reason beside it tells a ruling from a convenience.
 *
 *   node tools/toolkit-check/widened.mjs                       each one: where it is and what it lacks
 *   node tools/toolkit-check/widened.mjs --count [--items] [--root <dir>]   how many lack a dated reason, of all
 *
 * A bound: a named number of a tool's code (test-constants.mjs DECL, a line of numbers under one name, or a number worked out from another named one), read as it
 * stands and followed back through git to the commit that last changed its value, into the file it came from where one
 * commit moved it. Changed, it needs a comment on its line or directly above whose date is that of the change or
 * later. Which way is wider no line says, so a tightening is held to it too.
 * A waiver: an entry with a `reason`, or in a list named waivers, exceptions, allowed or exempt, in a JSON file that is
 * no fixture or sample; one in a list named `not` says what a thing is and waives nothing. It needs a date and a reason,
 * and what it covers may not grow after its date.
 * A waiver is named by its list and reason, so one that gains the date it lacked is the same one, mended; the date tells apart
 * two of one list and reason.
 * counts less (2026-12-25, E3): a waiver is no longer named by its date, so each undated one the older count names is still counted here, under a name without it
 * Not opened: a number with no name, an object of numbers over several lines, a number in a data file, shell and Python.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { counting, countRoot, sayCount } from '../shared/count.mjs';
import { DECL, bare } from './test-constants.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NUMBERS = /^(?:export\s+)?const\s+([A-Z][A-Z0-9_]*)\s*=\s*(\{\s*(?:(?:[\w$]+|'[^']*'|"[^"]*")\s*:\s*[-+\d.][\d_.e\s*/()+-]*,?\s*)+\}|\[\s*(?:[-+\d.][\d_.e\s*/()+-]*,?\s*)+\]);/;
// (a bound worked out from another named one, whichever stands first, alone or in a run: `SAVE_AT = COMPACT_WINDOW - 4e4`)
const PART = String.raw`\(*(?:[A-Z][A-Z0-9_]*|\d[\d_.]*(?:e\d+)?)\)*`, SUM = String.raw`[A-Z][A-Z0-9_]*\s*=\s*(?:-?${PART}(?:\s*[-+*/]\s*${PART})+|-?\d[\d_.]*(?:e\d+)?)`;
const DERIVED = new RegExp(String.raw`^(?:export\s+)?const\s+(${SUM}(?:,\s*${SUM})*);`);
const DATE = /\b20\d\d-\d\d-\d\d\b/g, NOT_OURS = /(^|\/)(test-[^/]+|tests?|node_modules|vendor|fixtures?|sample)(\/|$)|\.min\.js$/;
const LISTS = new Set(['waivers', 'exceptions', 'allowed', 'exempt']);
const git = (root, args, input) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', input, maxBuffer: 1 << 29, stdio: ['pipe', 'pipe', 'inherit'] });
// (by their owner's rule: a line that says where the number under it comes from, and a unit or a version, which says itself)
const comment = (l) => !bare(`${l}\nconst KEPT = 1;`).length, unit = (name) => !bare(`const ${name} = 1;`).length;

/* The named numbers a line declares: [[name, value]]. */
export function numbersOf(line) {
  const o = NUMBERS.exec(line), m = !o && (DECL.exec(line) || DERIVED.exec(line));
  const all = o ? [[o[1], o[2]]] : m ? m[1].split(/,\s*(?=[A-Z])/).map((d) => [d.slice(0, d.indexOf('=')).trim(), d.slice(d.indexOf('=') + 1)]) : [];
  return all.filter(([n]) => !unit(n)).map(([n, v]) => [n, v.replace(/[\s_]/g, '')]);
}
/* A file's: [{ name, value, said }], `said` the comment on its line and above the run of numbers it sits in. */
export function boundsOf(text) {
  const lines = text.split('\n');
  return lines.flatMap((l, i) => numbersOf(l).map(([name, value]) => {
    let j = i - 1, said = l.includes('//') || l.includes('/*') ? l : '';
    while (j >= 0 && [DECL, NUMBERS, DERIVED].some((d) => d.test(lines[j]))) j--;
    while (j >= 0 && comment(lines[j])) said += `\n${lines[j--]}`;
    return { name, value, said };
  }));
}
/* Whether a file's named numbers are bounds this reads: a tool's code, no test, fixture or vendored copy. */
export const ours = (file) => /\.[mc]?js$/.test(file) && !NOT_OURS.test(file);
/* A value's numbers, where it is literal numbers alone (one, a sum of them, or a list or an object of them): null where it
   is worked out from another name, which no reading here can weigh. */
function weighed(value) {
  const parts = value.replace(/^[{[]|[}\]]$/g, '').replace(/(^|,)(?:[\w$]+|'[^']*'|"[^"]*"):/g, '$1').split(',').filter(Boolean);
  if (!parts.every((x) => /^[-+\d.e*/()]+$/.test(x))) return null;
  try { return parts.map((x) => Function(`"use strict"; return (${x});`)()); } catch { return null; }
}
/* The bounds a change to one file widens: [{ name, was, now }], each named before and after with a value moved wider, a
   ceiling up or a floor (a name with MIN in it) down, any one of its numbers where it holds several. Which way is wider
   no line says, so the name's MIN is the only sign read; a value worked out from another name is not weighed. */
export function raisedIn(file, before, after) {
  if (!ours(file)) return [];
  const was = new Map(boundsOf(before).map((b) => [b.name, b.value]));
  return boundsOf(after).filter((b) => {
    if (!was.has(b.name) || was.get(b.name) === b.value) return false;
    const [a, z] = [weighed(was.get(b.name)), weighed(b.value)], floor = /(^|_)MIN(_|$)/.test(b.name);
    return a && z && a.length === z.length && a.some((x, i) => (floor ? z[i] < x : z[i] > x));
  }).map((b) => ({ name: b.name, was: was.get(b.name), now: b.value }));
}
/* git's log of the lines that declare a number, newest first → [{ day, gone, come }], each a Map of file → Map of name → value. */
function changes(root) {
  const log = git(root, ['log', '-p', '-U0', '--no-renames', '--no-ext-diff', '--no-color', '--format=%x00%as', '-G^(export +)?const +[A-Z][A-Z0-9_]* *= *([-+({[0-9]|[A-Z][A-Z0-9_]* *[-+*/])', 'HEAD', '--', '*.mjs', '*.cjs', '*.js']);
  return log.split('\0').filter((c) => c.trim()).map((c) => {
    const at = { gone: new Map(), come: new Map(), day: c.slice(0, 10) }; let from = '', to = '';
    for (const l of c.split('\n')) {
      if (l.startsWith('--- ')) from = l.slice(6).trim();
      else if (l.startsWith('+++ ')) to = l.slice(6).trim();
      else if (/^[-+](export|const)\b/.test(l)) for (const [n, v] of numbersOf(l.slice(1))) { const side = l[0] === '-' ? at.gone : at.come, f = l[0] === '-' ? from : to; if (!side.has(f)) side.set(f, new Map()); side.get(f).set(n, v); }
    }
    return at;
  });
}
/* When a number last changed value → { day, was }, or null: never. */
function lastChange(log, file, name) {
  for (const c of log) {
    const now = c.come.get(file)?.get(name);
    if (now === undefined) continue;
    let was = c.gone.get(file)?.get(name);
    // written here for the first time: moved, where this commit took it out of one other file
    if (was === undefined) { const from = [...c.gone].filter(([f, m]) => m.has(name) && !c.come.get(f)?.has(name)); if (from.length === 1) { file = from[0][0]; was = from[0][1].get(name); } }
    if (was === undefined) return null;
    if (was !== now) return { day: c.day, was };
  }
  return null;
}
const dated = (said, change) => (said.match(DATE) || []).some((d) => d >= change.day);

const leaves = (v) => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => (['date', 'reason', 'why', '_'].includes(k) ? [] : leaves(x))) : [String(v)]);
/* A JSON file's waivers: [{ list, date, reason, covers }], those of one list, date and reason together. */
export function waiversOf(text) {
  const out = new Map();
  (function walk(v, list, listed) {
    if (Array.isArray(v)) for (const x of v) {
      if (listed || (x && typeof x === 'object' && typeof x.reason === 'string')) {
        const reason = x?.reason || x?.why || '', date = /^20\d\d-\d\d-\d\d$/.test(x?.date) ? x.date : (reason.match(DATE) || []).sort().at(-1) || '';
        const key = JSON.stringify([list, x?.date ? date : '', reason || leaves(x)]), w = out.get(key) || { key, list, date, reason, covers: [] };
        w.covers.push(...leaves(x)); out.set(key, w);
      } else walk(x, list, false);
    } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'not') walk(x, k === 'lines' || k === 'paths' ? list : k, LISTS.has(k) || (listed && !Array.isArray(v)));
  })(JSON.parse(text), '', false);
  return [...out.values()];
}
/* Each revision of a file, oldest first: [{ day, text }]. */
function revisions(root, file) {
  const log = git(root, ['log', '--reverse', '--format=%H %as', 'HEAD', '--', file]).trim().split('\n').filter(Boolean).map((l) => l.split(' '));
  const out = Buffer.from(git(root, ['cat-file', '--batch'], log.map(([h]) => `${h}:${file}\n`).join(''))), all = [];
  for (let at = 0, i = 0; i < log.length; i++) {
    const end = out.indexOf(10, at), size = Number(/ blob (\d+)$/.exec(out.subarray(at, end).toString())?.[1] ?? -1);
    if (size < 0) { at = end + 1; continue; } // (the commit that took it away)
    all.push({ day: log[i][1], text: out.subarray(end + 1, end + 1 + size).toString() }); at = end + 2 + size;
  }
  return all;
}

export function read(root) {
  if (git(root, ['rev-parse', '--is-shallow-repository']).trim() === 'true') throw new Error(`${root} has no whole history, so no change can be dated`);
  const tracked = git(root, ['ls-files', '-z']).split('\0').filter((f) => f && !NOT_OURS.test(f) && fs.existsSync(path.join(root, f)));
  const log = changes(root), today = git(root, ['log', '-1', '--format=%as']).trim();
  const items = [], why = [], push = (item, lack) => { items.push({ ...item, bad: lack ? 1 : 0 }); if (lack) why.push(`${item.file} · ${item.what}: ${lack}`); };
  for (const file of tracked.filter(ours)) {
    const seen = new Set(), src = fs.readFileSync(path.join(root, file), 'utf8');
    for (const b of boundsOf(src)) {
      if (seen.has(b.name)) continue;
      seen.add(b.name);
      // (a value not committed yet changed on the tree's own day)
      const head = log.find((c) => c.come.get(file)?.has(b.name))?.come.get(file).get(b.name);
      const change = head !== undefined && head !== b.value ? { day: today, was: head } : lastChange(log, file, b.name);
      push({ file, what: b.name, text: b.name }, change && !dated(b.said, change) && `${change.was} → ${b.value} on ${change.day}, and the comment beside it has no date on or after it`);
    }
  }
  const bounds = items.length;
  for (const file of tracked.filter((f) => f.endsWith('.json'))) {
    const src = fs.readFileSync(path.join(root, file), 'utf8');
    if (!/"(reason|waivers|exceptions|allowed|exempt)"/.test(src)) continue;
    // (what it covers is dated by its list and reason, never by the date it states, so a date moved back or given late hides no growth; two that share both have one history)
    const now = waiversOf(src), first = new Map(), named = (w) => JSON.stringify([w.list, w.reason.replace(DATE, '') || w.covers]);
    const shared = new Set(now.map(named).filter((n, i, all) => all.indexOf(n) !== i)), oldest = (w) => !now.some((x) => named(x) === named(w) && x.date < w.date);
    if (now.some((w) => w.date && w.reason)) for (const r of revisions(root, file)) {
      let was; try { was = waiversOf(r.text); } catch { continue; } // (a revision that never parsed holds no waiver)
      for (const w of was) { const k = named(w); if (!first.has(k)) first.set(k, new Map()); for (const c of w.covers) if (!first.get(k).has(c)) first.get(k).set(c, r.day); }
    }
    for (const w of now) {
      const seen = first.get(named(w)), began = seen && [...seen.values()].sort()[0];
      const grew = seen ? w.covers.filter((c) => (seen.get(c) || today) > began && (seen.get(c) || today) > w.date) : [];
      const name = w.reason || w.covers.join(' '), lack = !w.reason ? 'no reason' : !w.date ? 'no date' : grew.length ? `covers ${grew.length} more since its date, ${grew[0]} the first` : '';
      push({ file, what: `${w.list} ${shared.has(named(w)) && !oldest(w) ? `${w.date} ` : ''}${name.slice(0, 60)} #${crypto.createHash('sha256').update(named(w)).digest('hex').slice(0, 6)}`, text: JSON.stringify(name).slice(1, -1) }, lack);
    }
  }
  if (!bounds || !log.length) throw new Error(`no named number was read under ${root}`);
  return { items, why, bounds };
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const { items, why, bounds } = read(countRoot(ROOT));
  if (counting()) sayCount(items);
  else console.log([...why, `${why.length} moved with no dated reason, of ${bounds} named numbers and ${items.length - bounds} waivers`].join('\n'));
}
