/* The masterplan's runtime rules that milestone 2 holds beside its marks (REFERENCE.md, Beside the marks): the four facts towards the
   page, the limits and the questions, and the exit judged from every line printed. m2-button.mjs and test-runtime.mjs both use it.
   Written by the test's hand; the builder meets it and never edits it (the round trip's plan: whoever builds does not judge). */
import fs from 'node:fs';
import path from 'node:path';
import { cellsOf } from '../../shared/plan-gaps.mjs';
import { PLAN } from './case.mjs';
import { keepFile } from './plan-folder.mjs';

/* By the plan's rule on what a component does towards its page: what a component does towards its page, each by the fact that holds it in facts.json. The form is the one a
   submit button sends: its role says so. */
const TOWARDS_PAGE = {
  event: (f) => f.kind === 'event',
  form: (f) => f.kind === 'role' && f.value?.type === 'submit',
  'spoken name': (f) => f.kind === 'spoken',
  attributes: (f) => f.kind === 'attribute',
};
/* Each of the four that no fact holds: [] when all are there. */
export const towardsPageMissing = (facts) => Object.entries(TOWARDS_PAGE).filter(([, is]) => !facts.some(is)).map(([what]) => what);

/* By the plan's rule that a limit is a thing to get past: each row of limits.md's table has a Next cell, and an owner in the new plan, held in
   attached/later-owners.md (rows with source `limits`, matched by the row's From cell). The stage numbers in limits.md are the old plan's and are not read.
   → ["<From>: <why>"] naming the limit by its words; a file with no row is red too. */
export function limitsRed(text, ownersText = '') {
  const owned = new Set(ownersText.split('\n').filter((l) => /^\|/.test(l.trim())).map(cellsOf).filter((r) => r[0] === 'limits' && r[2]).map((r) => r[1]));
  const body = text.split('\n').filter((l) => /^\|/.test(l.trim())).map(cellsOf).filter((r) => r[0] !== 'From' && !/^-+$/.test(r[0]));
  if (!body.length) return ['limits.md holds no row'];
  const red = [];
  for (const r of body) {
    if (r.length < 5) { red.push(`${r[0]}: ${r.length} cells, not 5`); continue; }
    if (!r[4]) red.push(`${r[0]}: no next (${r[1]})`);
    if (!owned.has(r[0])) red.push(`${r[0]}: no owner in later-owners (${r[1]})`);
  }
  return red;
}

/* Whether this run keeps its count in the plan's questions.tsv: only when exit.mjs runs it, never a test's own run. exit.mjs
   passes a nonce it also writes to keepFile(its own pid) for that run alone; a value set by hand, "1" or an old nonce, matches no file. */
export function keepsQuestions(given = process.env.ROUND_TRIP_KEEP_QUESTIONS, file = keepFile(process.ppid)) {
  if (!given || !/^[0-9a-f]{32}$/.test(given)) return false;
  try { return fs.readFileSync(file, 'utf8').trim() === given; } catch { return false; }
}
export const KEEPS_QUESTIONS = keepsQuestions();

/* By the plan's rule that a limit is a thing to get past: the questions of this run beside the last count kept in <plan>/questions.tsv (date, test, count).
   → { line, last }; `keep` writes this count as the last one. */
export function questionsLine(test, count, { file = path.join(PLAN, 'questions.tsv'), keep = false } = {}) {
  const lines = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter((l) => l.split('\t')[1] === test) : [];
  const last = lines.length ? Number(lines.at(-1).split('\t')[2]) : null;
  if (keep) fs.appendFileSync(file, `${new Date().toISOString()}\t${test}\t${count}\n`);
  /* The questions get fewer and never reach none (the plan's challenge-special-cases.md, 3): more than the last time is red. */
  const more = last !== null && count > last;
  return { last, line: `questions: ${more ? 'fails: ' : ''}${count} asked${last === null ? ', no count before' : `, ${last} the last time`}` };
}

/* A printed line that fails or is not checked, after its label or a "; ": "2a …: fails: …", "times: …; fails: …". */
const isRed = (line) => /(?:^|: |; )(?:fails|not checked):/.test(line);
/* A test's exit from every line it printed: 1 when any is red, else 0. */
export const exitOf = (lines) => (lines.some(isRed) ? 1 : 0);
