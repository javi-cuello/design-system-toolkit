#!/usr/bin/env node
/*
 * Whether each gap a plan knows has a way to close it that a trial has shown to work (toolkit-standard §D 10).
 *
 *   node tools/shared/plan-gaps.mjs <plan folder>           how many gaps have a shown way, how many rest on a number; exit 1
 *                                                           where a table cannot be read whole or the two disagree
 *   node tools/shared/plan-gaps.mjs <plan folder> --final   before the plan is put to the person: exit 1, too, for each gap
 *                                                           whose way is not judged to work and each draft line still open;
 *                                                           it ends on what a reader has to judge
 *
 * Run by the session that puts a plan to the person, and by a plan folder's own check where it has one. Tested by
 * test-plan-gaps.mjs, which bin/check runs.
 *
 * It reads the folder's .md files, whatever their names, each table known by its header (any case):
 *   gaps     | <any> | … | Next |                 a row's first cell is the gap's id, its last the trials that show its way, `T2, T5`
 *   trials   | Id | … | Standing | … | Result |   Standing, in any column, is one of STANDINGS below, the whole cell
 *   drafts   draft-<n>.md                         the highest n is the plan as proposed; draft-<n>-<word>.md is a note about one
 * No table is read from a draft. In a file that holds one of the two, or a table whose first heading is Gap, each table and row not
 * read is refused by its line; what markdown shows as no table (in a fence, a comment, a quote or a list) is text, and is not said.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// (its tablesOf is not shared: it is not exported, reads only tables of stages, and pads a short row where this one refuses it)
import { shown as withoutFences } from '../claude-hooks/stages.mjs';

const STANDINGS = {
  idea: 'nobody tried it', running: 'no result yet', made: "its maker's count only",
  'judged met': 'a hand that did not make it says it works', 'judged missed': 'that hand says it does not',
  number: 'only the finished thing can tell',
};
// the words that say a line of the proposal is open; true where the line names trials of standing `number` and no other, which excuses it
const OPEN = { 'still open': false, TODO: false, TBD: false, 'NOT SOLVED': false, 'not tried': true, 'under test': true, 'under judgement': false, 'to be decided': false };
const TO_READ = 'to be read by a hand that made none of the proofs: each ran on the cases that failed and as many new ones, no way that broke twice is kept, each number says what its answers do, and nothing is left open in other words';

const ID = /^\w+(?:[.-]\w+)*$/, DRAFT = /^draft-([1-9]\d*)\.md$/, NOTE = /^draft-[1-9]\d*-[\w-]+\.md$/;
export const cellsOf = (line) => line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
const isRule = (line) => /^[-| :]+$/.test(line || '') && line.includes('|') && line.includes('-');
const holds = (line, word, flags) => new RegExp(`(?<![\\w-])${word.replace(/\./g, '\\.')}(?![\\w-])`, flags).test(line);

/* A file's tables, each { at, head, rows }, and `loose`, the rows under no header. A line right under a row is a row, as markdown has
   it; prose after a blank line does not end a table, a heading does. */
function tablesOf(file, text) {
  const lines = withoutFences(text).split('\n').map((l) => l.trim()), tables = [], loose = [];
  let table = null, inRow = false;
  lines.forEach((line, i) => {
    const at = `${file}:${i + 1}`, heading = /^#{1,6}\s/.test(line), head = line.includes('|') && isRule(lines[i + 1]);
    if (heading) table = null;
    inRow = !heading && line !== '' && (inRow || head || line.startsWith('|'));
    if (!inRow || isRule(line)) return;
    if (head) tables.push(table = { at, head: cellsOf(line).map((c) => c.toLowerCase()), rows: [] });
    else (table ? table.rows : loose).push({ at, cells: cellsOf(line) });
  });
  return { tables, loose };
}
const isGaps = ({ head }) => head.at(-1) === 'next';
const isTrials = ({ head }) => head[0] === 'id' && (head.includes('standing') || head.at(-1) === 'result');

/* What a plan folder's gaps stand on: `gaps` (null where no gaps table is), `shown` and `numbered` are counts; `wrong` is red at
   any time, `waits` only for a plan about to be put to the person. */
function planGaps(dir) {
  const wrong = [], waits = [], names = fs.readdirSync(dir).sort();
  const files = names.filter((f) => fs.statSync(path.join(dir, f), { throwIfNoEntry: false })?.isFile());
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const kept = files.filter((f) => /\.md$/i.test(f) && !/^draft/i.test(f)).map((f) => tablesOf(f, read(f))).filter((k) => k.tables.some((t) => isGaps(t) || isTrials(t) || t.head[0] === 'gap'));
  for (const { tables, loose } of kept) {
    for (const t of tables) if (!isGaps(t) && !isTrials(t)) wrong.push(`${t.at}: a table of another heading, so none of it is read (${t.head.join(' | ')})`);
    for (const r of loose) wrong.push(`${r.at}: a row under no header, so it is not read`);
  }
  // the rows of one kind of table, by id; one not whole, with no id or of an id met before is refused, never read
  const byId = (is) => {
    const rows = new Map();
    for (const { head, rows: all } of kept.flatMap((k) => k.tables).filter(is)) for (const { at, cells } of all) {
      const id = cells[0], before = rows.get(id);
      if (cells.length !== head.length) wrong.push(`${at}: ${cells.length} cells under ${head.length} headings, so the row is not read`);
      else if (!ID.test(id)) wrong.push(`${at}: "${id}" is no id, so the row is not read`);
      else if (before) wrong.push(`${at}: ${id} has a row already, at ${before.at}`);
      else rows.set(id, { at, cells, standing: (cells[head.indexOf('standing')] ?? '').toLowerCase(), stands: head.includes('standing') });
    }
    return rows;
  };
  for (const t of kept.flatMap((k) => k.tables)) if (isTrials(t) && !t.head.includes('standing')) wrong.push(`${t.at}: the trials table has no Standing column`);
  const trials = byId(isTrials), gaps = byId(isGaps);
  for (const [id, { at, standing, stands }] of trials) {
    if (stands && !Object.hasOwn(STANDINGS, standing)) wrong.push(`${at}: ${id}'s standing is "${standing}", not one of ${Object.keys(STANDINGS).join(', ')}`);
    if (standing === 'judged missed' && !gaps.has(id)) wrong.push(`${at}: ${id} missed its mark and has no row in the gaps table`);
  }

  let shown = 0, numbered = 0;
  for (const [id, { at, cells }] of gaps) {
    const next = cells.at(-1).split(',').map((n) => n.trim()), strange = next.filter((n) => !trials.has(n));
    const of = (...standings) => next.filter((n) => standings.includes(trials.get(n)?.standing));
    const made = of('made'), known = of('judged met', 'number', 'made'), ideas = next.filter((n) => trials.has(n) && !known.includes(n));
    for (const n of strange) wrong.push(n ? `${at}: ${id} names "${n}", which is no trial` : `${at}: ${id} names nothing where a trial belongs`);
    if (of('judged missed').length === next.length) wrong.push(`${at}: ${id}: every next try has missed too: a new idea is due`);
    if (ideas.length) waits.push(`${id}: the way to close it is not shown yet (${ideas.join(', ')})`);
    if (made.length) waits.push(`${id}: the way to close it has its maker's count only, no judge's (${made.join(', ')})`);
    if (strange.length || ideas.length || made.length) continue;
    if (of('number').length) numbered++; else shown++;
  }

  const hasGaps = kept.some((k) => k.tables.some(isGaps));
  if (!hasGaps) waits.push('no gaps table (a header ending in Next), so no gap was checked');
  for (const f of names) if (/^draft/i.test(f) && !(files.includes(f) && (DRAFT.test(f) || NOTE.test(f)))) waits.push(`${f} is no draft-<n>.md and no draft-<n>-<word>.md, so it is not read`);
  const draft = files.filter((f) => DRAFT.test(f)).sort((a, b) => b.match(DRAFT)[1] - a.match(DRAFT)[1])[0];
  if (!draft) waits.push('no draft-<n>.md, so no line of the proposal was read');
  else {
    read(draft).split('\n').forEach((line, i) => {
      const named = [...trials].filter(([id]) => holds(line, id, '')), excused = named.length > 0 && named.every(([, t]) => t.standing === 'number');
      if (Object.entries(OPEN).some(([word, byNumber]) => holds(line, word, 'i') && !(byNumber && excused))) waits.push(`${draft}:${i + 1} still open: ${line.trim().slice(0, 90)}`);
    });
  }
  return { gaps: hasGaps ? gaps.size : null, shown, numbered, wrong, waits };
}

const isMain = (() => { try { return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const [dir, ...rest] = process.argv.slice(2);
  if (!dir || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory() || rest.some((a) => a !== '--final')) { console.error('usage: plan-gaps.mjs <plan folder> [--final]'); process.exit(2); }
  const { gaps, shown, numbered, wrong, waits } = planGaps(dir), bad = rest.length ? [...wrong, ...waits] : wrong;
  console.log([gaps === null ? 'no gaps table: nothing checked' : `ways shown: ${shown} of ${gaps}, ${numbered} more rest on a number`, ...bad, ...(rest.length ? [TO_READ] : [])].join('\n'));
  process.exitCode = bad.length ? 1 : 0;
}
