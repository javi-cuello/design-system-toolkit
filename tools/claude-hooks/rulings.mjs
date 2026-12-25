/*
 * Whether a person's ruling is written down, for a waiver's owner (loose-ends.mjs) and a report taken off a stage's list
 * (stages.mjs). A file of its own: what decides which readings are kept imports stages.mjs, and each file that brings in
 * makes every kept reading old when it changes.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { plansDir } from './state-dir.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/* Whether one of `rulings()`'s lines says the ruling of `day`: a real date, never one still to come, on a line that names it
   and the reason. A date alone, any past day, waived anything; and the reason, never the kind alone: changelogs and
   plans name a kind beside a date for every day they were written. */
export function ruled(day, reason, rulings = rulingLines) {
  const d = new Date(`${day}T00:00:00Z`), why = String(reason || '').trim().toLowerCase();
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== day || d.getTime() > Date.now() || why.length < 8) return false;
  const dates = [day, `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`];
  return rulings().some((l) => dates.some((x) => l.includes(x)) && l.toLowerCase().includes(why));
}

/* The lines a person's ruling may be written on: the CLAUDE.md files (the person's own and each repo's), the standards,
   each registered project's decisions.md and the plans, read once. A file that cannot be read adds nothing. */
let memo = null;
export function rulingLines() {
  if (memo) return memo;
  const toolkit = path.resolve(HERE, '../..');
  const files = [path.join(os.homedir(), '.claude', 'CLAUDE.md'), path.join(toolkit, 'CLAUDE.md')];
  const md = (dir) => { try { return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => path.join(dir, f)); } catch { return []; /* no such folder */ } };
  files.push(...md(path.join(toolkit, 'standards')), ...md(plansDir()));
  try {
    const contract = createRequire(import.meta.url)('../snapshot/projects.cjs');
    for (const p of contract.projects().list) {
      if (p.repo) files.push(path.join(p.repo, 'CLAUDE.md'));
      try { const l = contract.layout(null, p.name); if (l.doc) files.push(contract.decisionsOf(l.doc)); } catch { /* a project with no layout: its repo's CLAUDE.md alone */ }
    }
  } catch { /* no registry: the toolkit's own files alone */ }
  const out = [];
  for (const f of new Set(files)) { try { out.push(...fs.readFileSync(f, 'utf8').split('\n')); } catch { /* not there */ } }
  return (memo = out);
}
