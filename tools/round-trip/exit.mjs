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
   the three lists, each with at least one entry ("nothing found" counts). Returns what is missing, or null. */
const LISTS = ['Old code', 'Trials', 'Drafts and outside'];
function notLooked(n, kind) {
  const f = path.join(HERE, 'tests', 'looked', `m${n}-${kind}.md`);
  if (!fs.existsSync(f)) return `no ${path.relative(ROOT, f)}`;
  const text = fs.readFileSync(f, 'utf8');
  const sections = new Map(text.split(/^## /m).slice(1).map((s) => { const [head, ...body] = s.split('\n'); return [head.trim(), body.join('\n')]; }));
  const missing = LISTS.filter((h) => !sections.has(h)).map((h) => `no list "${h}"`);
  const empty = LISTS.filter((h) => sections.has(h) && !/^\s*[-*] \S/m.test(sections.get(h))).map((h) => `list "${h}" is empty`);
  const why = [...missing, ...empty];
  return why.length ? why.join('; ') : null;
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

const [n, kind = 'button'] = process.argv.slice(2);
if (n !== undefined) {
  if (!MILESTONES.includes(Number(n)) || !KINDS.includes(kind)) {
    console.log(`usage: exit.mjs [<1-8> [button|alert]], not "${process.argv.slice(2).join(' ')}"`);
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
