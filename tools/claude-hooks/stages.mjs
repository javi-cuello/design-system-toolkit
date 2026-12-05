/*
 * tools/claude-hooks/stages.mjs — a staged plan's order, read from the plan itself: its one "Current stage:" line, its
 * stage table (a markdown table whose first header cell is "Stage", one row per stage, in order), and each stage's exit
 * as logged by `bin/status --exit <stage>` (tools/shared/status.mjs). The plan gate (gates.mjs planGaps) holds a piece to
 * the current stage and a stage passed to a logged exit 0; bin/status prints the tables from the same reading. A plan
 * with no "Current stage:" line is not staged and is never held by any of it.
 */
import fs from 'node:fs';
import path from 'node:path';
import { stateDir } from './state-dir.mjs';

const ID = 'S\\d+[a-z]?';
const DATED = '\\(\\d{4}-\\d{2}-\\d{2}\\)';
// "Current stage: S0", as a line or a heading (never across lines: bin/status reads the stage's fronts from that line on)
export const CURRENT = `^[ \\t#>*_-]*Current stage[*_]*[ \\t]*:[ \\t]*[*_]*(${ID})\\b`;
export const currentStages = (text) => [...String(text || '').matchAll(new RegExp(CURRENT, 'gim'))].map((m) => m[1]);
const cellsOf = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
/* The stage table's rows, in the plan's order: { id, cells: { <header>: <text> } }. */
export function stageRows(text) {
  const lines = String(text || '').split('\n'), rows = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trim().startsWith('|') || !/^stage$/i.test(cellsOf(lines[i])[0] || '')) continue;
    const head = cellsOf(lines[i]);
    for (let j = i + 1; j < lines.length && lines[j].trim().startsWith('|'); j++) {
      const c = cellsOf(lines[j]), id = (c[0].match(new RegExp(`^(${ID})\\b`)) || [])[1];
      if (id) rows.push({ id, cells: Object.fromEntries(head.map((h, k) => [h, c[k] || ''])) });
    }
    break;
  }
  return rows;
}
/* A staged plan's head: its non-blank lines up to the first top-level "# " heading after the title (the first one),
   outside fences; a blank line costs nothing to read, so it is not counted (round-trip's trial, 2026-12-05). */
export const HEAD_LINES = 80;
export function headLines(text) {
  const lines = String(text || '').split('\n');
  let fence = false, title = false, n = 0;
  for (let i = 0; i < lines.length; i++) {
    if (title && lines[i].trim()) n++;
    if (/^\s*(```|~~~)/.test(lines[i])) { fence = !fence; continue; }
    if (fence || !/^# \S/.test(lines[i])) continue;
    if (title) return n - 1;
    title = true;
  }
  return n;
}
/* A stage's exit command: the first `backticked` text in its row's Exit cell, or null. */
export const exitCommand = (row) => ((row?.cells?.Exit || '').match(/`([^`]+)`/) || [])[1] || null;

/* The exits bin/status ran, one JSON line each: { stage, code, at, command }. */
export const exitsFile = () => path.join(stateDir(), 'toolkit-stage-exits.jsonl');
export function loggedExits(file = exitsFile()) {
  try { return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; }
}
export const logExit = (entry, file = exitsFile()) => fs.appendFileSync(file, JSON.stringify(entry) + '\n');
/* A stage passed: a logged 0 of its own exit command, logged for this plan (the log is shared by every plan). */
const passed = (row, exits, plan) => exits.some((e) => e.stage === row.id && e.code === 0 && e.command === exitCommand(row) && path.resolve(String(e.plan || '')) === path.resolve(String(plan || '')));

/* What a staged plan lacks before full-size work: one "Current stage:" line; a "Stage: Sx" line under the Goal naming
   it, or a dated "Deviation (YYYY-MM-DD): <why>" there for a piece of another stage; and a logged exit 0 for every stage
   the plan has passed (each row before the current one) or calls done (its Today cell), unless a line waives that
   exit in its own form, "Deviation (YYYY-MM-DD): exit Sx: <why>" (a piece's Deviation never does). `goal` is the Goal
   section's text (gates.mjs section), `plan` the plan's file, which each logged exit names. */
export function phaseGaps(text, goal, plan, exits = loggedExits()) {
  const cur = currentStages(text);
  if (!cur.length) return [];
  if (cur.length > 1) return [`one "Current stage:" line (the plan has ${cur.length}: ${cur.join(', ')})`];
  const now = cur[0], gaps = [];
  const piece = (String(goal || '').match(new RegExp(`^[ \\t>*_-]*Stage[*_]*\\s*:\\s*[*_]*(${ID})\\b`, 'im')) || [])[1];
  const deviation = new RegExp(`^\\W*Deviation ${DATED}:\\s*\\S`, 'm').test(goal || '');
  if (!piece) gaps.push(`a "Stage: ${now}" line under Goal: the stage this piece serves (the plan's current stage is ${now})`);
  else if (piece !== now && !deviation) gaps.push(`this piece is ${piece}, the current stage is ${now}: work the current stage, or add "Deviation (<date>): <why>" under Goal`);
  const rows = stageRows(text), at = rows.findIndex((r) => r.id === now);
  if (rows.length && at < 0) gaps.push(`a row for ${now} in the stage table`);
  // top-down: every stage says what it is for and how that is measured, so each piece can say which goal it moves (§D 28)
  const heads = rows.length ? Object.keys(rows[0].cells).map((h) => h.toLowerCase()) : [];
  const cols = ['goal', 'measure'].filter((c) => rows.length && !heads.some((h) => h.startsWith(c)));
  if (cols.length) gaps.push(`${cols.map((c) => `a ${c[0].toUpperCase() + c.slice(1)} column`).join(' and ')} in the stage table: each stage's goal in plain words and how it is measured (§D 28)`);
  const waived = (id) => new RegExp(`^\\W*Deviation ${DATED}:\\s*exit ${id}\\s*:\\s*\\S`, 'm').test(text);
  const owed = rows.filter((r, i) => (i < at || /^\W*done\b/i.test(r.cells.Today || '')) && !passed(r, exits, plan) && !waived(r.id)).map((r) => r.id);
  if (owed.length) gaps.push(`a logged exit 0 for ${owed.join(', ')} (bin/status --exit <stage>): a stage is done only when its exit command passed`);
  // a stage ahead is one whose exit is already a command; until then it is a Backlog row, not a stage (§D 28, Stage-Gate)
  const unexited = at < 0 ? [] : rows.slice(at + 1).filter((r) => !exitCommand(r)).map((r) => r.id);
  if (unexited.length) gaps.push(`an exit command (\`backticked\` in its Exit cell) for ${unexited.join(', ')}, or move each to a Backlog list: a stage ahead without one is backlog, not a stage (§D 28)`);
  // the head, what every gate and reader reads, stays short: history goes below a top-level heading (# Archive, # Log)
  const head = headLines(text);
  if (head > HEAD_LINES) gaps.push(`a head of at most ${HEAD_LINES} lines (it has ${head}): move history, closed pieces and parked detail below a top-level "# Log" heading (§D 28)`);
  return gaps;
}
