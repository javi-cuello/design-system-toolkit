#!/usr/bin/env node
/* The round trip's stage 0 exit (tests/README.md). `exit.mjs <n> [button|alert]` runs tests/m<n>-<kind>.mjs and passes on
   its exit code and output: 0 holds, 1 does not, 2 could not run. With no argument it is the stage exit: 0 only when
   milestones 1 to 8 hold for the button and the alert. A milestone with no written test does not hold, and says so.
   Written by the test's hand; the builder never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const KINDS = ['button', 'alert'];
const MILESTONES = [1, 2, 3, 4, 5, 6, 7, 8];

/* What a milestone's test rests on was looked at first (the round trip's plan, rule 12): tests/looked/m<n>-<kind>.md holds
   the three lists, each with at least one entry. Every place a line names must stand: a path in backticks starting with
   `/`, `~/`, `tools/`, `standards/`, `knowledge/` or a short name the file's opening defines (`CC/` is `/…/`), with an
   optional `:line`, `:a-b` or `:a,b`, each line within the file. A "nothing found" line names where it looked.
   Returns what is missing, or null. */
const LISTS = ['Old code', 'Trials', 'Drafts and outside'];
const PLACE = /`((?:[A-Z]+\/|\/|~\/|tools\/|standards\/|knowledge\/)[^`\s]*?)(?::([\d,-]+))?`/g;
function lookedFile(n, kind) { return path.join(HERE, 'tests', 'looked', `m${n}-${kind}.md`); }
/* Each place a looked file names: { line, at, file, lines: [numbers] }, its short names resolved. */
function places(text) {
  const alias = {};
  for (const m of text.matchAll(/`([A-Z]+\/)` (?:is |the [^`]*?)`((?:\/|~\/)[^`]+)`/g)) alias[m[1]] = m[2].endsWith('/') ? m[2] : `${m[2]}/`;
  const out = [];
  for (const line of text.split('\n').filter((l) => /^\s*[-*] \S/.test(l))) {
    for (const m of line.matchAll(PLACE)) {
      let p = m[1];
      const short = /^[A-Z]+\//.exec(p);
      if (short) { if (!alias[short[0]]) continue; p = alias[short[0]] + p.slice(short[0].length); }
      if (p.startsWith('~/')) p = path.join(process.env.HOME || '', p.slice(2));
      else if (!p.startsWith('/')) p = path.join(ROOT, p);
      const lines = (m[2] || '').split(/[,-]/).filter(Boolean).map(Number);
      out.push({ line: line.trim(), at: m[0].slice(1, -1), file: p, lines });
    }
  }
  return out;
}
function notLooked(n, kind) {
  const f = lookedFile(n, kind);
  if (!fs.existsSync(f)) return `no ${path.relative(ROOT, f)}`;
  const text = fs.readFileSync(f, 'utf8');
  const sections = new Map(text.split(/^## /m).slice(1).map((s) => { const [head, ...body] = s.split('\n'); return [head.trim(), body.join('\n')]; }));
  const missing = LISTS.filter((h) => !sections.has(h)).map((h) => `no list "${h}"`);
  const empty = LISTS.filter((h) => sections.has(h) && !/^\s*[-*] \S/m.test(sections.get(h))).map((h) => `list "${h}" is empty`);
  const gone = [];
  for (const p of places(text)) {
    if (!fs.existsSync(p.file)) { gone.push(`${p.at} does not exist`); continue; }
    if (!p.lines.length) continue;
    if (fs.statSync(p.file).isDirectory()) { gone.push(`${p.at} names lines of a folder`); continue; }
    const count = fs.readFileSync(p.file, 'utf8').split('\n').length;
    const past = p.lines.filter((l) => l < 1 || l > count);
    if (past.length) gone.push(`${p.at}: line ${past[0]} is beyond its ${count} lines`);
  }
  const bare = text.split('\n').filter((l) => /^\s*[-*] \S/.test(l) && /nothing found/i.test(l) && ![...l.matchAll(PLACE)].length)
    .map((l) => `"nothing found" names no place: ${l.trim().slice(0, 60)}`);
  const why = [...missing, ...empty, ...gone, ...bare];
  return why.length ? why.join('; ') : null;
}

/* One source by lot, for the test's hand to open and confirm (rule 12): seeded by today's date, the milestone and kind. */
function lot(n, kind) {
  const f = lookedFile(n, kind);
  if (!fs.existsSync(f)) return { code: 1, out: `m${n} ${kind}: no ${path.relative(ROOT, f)}` };
  const all = places(fs.readFileSync(f, 'utf8'));
  if (!all.length) return { code: 1, out: `m${n} ${kind}: the looked file names no place` };
  const date = new Date().toISOString().slice(0, 10);
  let h = 2166136261;
  for (const ch of `${date} m${n} ${kind}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const p = all[h % all.length];
  return { code: 0, out: `lot ${date} m${n} ${kind}: ${p.at}\n  file: ${p.file}${p.lines.length ? `, lines ${p.lines.join(', ')}` : ''}\n  claim: ${p.line}` };
}

/* One milestone's test, run once: { code, out, first }. A missing test, or one whose sources were not looked at, does not hold (code 1). */
function run(n, kind) {
  const unlooked = notLooked(n, kind);
  if (unlooked) { const first = `m${n} ${kind}: not looked: ${unlooked}`; return { code: 1, out: first, first }; }
  const test = path.join(HERE, 'tests', `m${n}-${kind}.mjs`);
  if (!fs.existsSync(test)) {
    const first = `m${n} ${kind}: no test written yet`;
    return { code: 1, out: first, first };
  }
  const r = spawnSync(process.execPath, [test], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) { const first = `m${n} ${kind}: the test did not finish: ${r.error.message}`; return { code: 2, out: first, first }; }
  const out = `${r.stdout || ''}${r.stderr || ''}`.trim();
  const first = out.split('\n')[0] || `m${n} ${kind}: the test printed nothing`;
  return { code: r.status === 0 ? 0 : r.status === 1 ? 1 : 2, out, first };
}

/* How many of the four go round, read from milestone 8's first line ("… N of 4 …"); none while it has no test. */
const roundCount = (r) => { const m = /(\d+) of 4\b/.exec(r.first); return r.code === 2 || !m ? 0 : Number(m[1]); };

if (process.argv[2] === '--lot') {
  const [, ln, lk = 'button'] = process.argv.slice(2);
  if (!MILESTONES.includes(Number(ln)) || !KINDS.includes(lk)) { console.log('usage: exit.mjs --lot <1-8> [button|alert]'); process.exit(2); }
  const r = lot(Number(ln), lk); console.log(r.out); process.exit(r.code);
}
const [n, kind = 'button'] = process.argv.slice(2);
if (n !== undefined) {
  if (!MILESTONES.includes(Number(n)) || !KINDS.includes(kind)) {
    console.log(`usage: exit.mjs [<1-8> [button|alert]] | --lot <1-8> [button|alert], not "${process.argv.slice(2).join(' ')}"`);
    process.exit(2);
  }
  const r = run(Number(n), kind);
  console.log(r.out);
  process.exit(r.code);
}

const results = [];
for (const m of MILESTONES) for (const k of KINDS) results.push({ m, k, ...run(m, k) });
const eight = (k) => roundCount(results.find((r) => r.m === 8 && r.k === k));
console.log(`8a: ${eight('button')} of 4 buttons go round; 8b: ${eight('alert')} of 4 alerts go round`);
for (const r of results) console.log(`${r.code === 0 ? 'holds' : r.code === 2 ? 'could not run' : 'does not hold'}: ${r.first}`);
process.exit(results.every((r) => r.code === 0) ? 0 : 1);
