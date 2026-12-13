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
import { events, fold, readMain } from './reports.mjs';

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
// a stage's exit waived in its own form, "Deviation (YYYY-MM-DD): exit Sx: <why>"
const waived = (text, id) => new RegExp(`^\\W*Deviation ${DATED}:\\s*exit ${id}\\s*:\\s*\\S`, 'm').test(text);

/* The order of a plan's stages (§D 28): by what each unblocks, then by its impact for its size, never by what is in
   flight. Four columns carry it: Needs (stage ids, `report <id>`, `session <name>`, `person: <what>`; the only place
   one stage names another), Unblocks (outside the plan only: `session <name>`, `report <id>`), Impact (aim 3, stage 2,
   upkeep 1) and Size (appetite in days: 1, 3, 5 or 10). A stage without a logged exit 0 (or a waived one) is blocked
   while a stage it needs has none, a report it needs is open, or it waits on a person or another session; a blocked
   stage is skipped, never ranked lower. The rest rank by the stages that need them, directly or further down, plus
   their Unblocks entries, then Impact ÷ Size, then row order. A table without any of the four columns is an older plan:
   warned (orderWarning), never refused; a table with any of them is held to all four. */
export const ORDER_COLUMNS = ['Needs', 'Unblocks', 'Impact', 'Size'];
export const IMPACT = { aim: 3, stage: 2, upkeep: 1 };
export const SIZES = [1, 3, 5, 10];
const cellOf = (row, name) => { const k = Object.keys(row.cells).find((h) => h.replace(/[*_`]/g, '').trim().toLowerCase().startsWith(name.toLowerCase())); return k === undefined ? null : row.cells[k]; };
// a cell's entries: split at commas and semicolons, a "person:" entry running to the next semicolon
function entries(cell) {
  const out = [], s = String(cell || '').replace(/[`*_]/g, '');
  const re = /\s*(person\s*:[^;]*|[^,;]+)[,;]?/giy;
  for (let m; (m = re.exec(s)) && m[0];) { const e = m[1].trim(); if (e && !/^(?:[-–—]|none|n\/a)$/i.test(e)) out.push(e); }
  return out;
}
export function needOf(e) {
  let m;
  if ((m = e.match(new RegExp(`^(${ID})$`)))) return { kind: 'stage', id: m[1] };
  if ((m = e.match(/^report\s+([0-9a-f]{8})$/i))) return { kind: 'report', id: m[1].toLowerCase() };
  if ((m = e.match(/^session\s+(\S+)$/i))) return { kind: 'session', id: m[1] };
  if ((m = e.match(/^person\s*:\s*(\S.*)$/i))) return { kind: 'person', id: m[1].trim() };
  return { kind: 'bad', id: e };
}
/* Whether a report a stage needs still blocks it, from bin/report's store and the toolkit's main (reports.mjs): its
   status while open or awaiting a ruling, "not in the store" where this machine has no such report, else null. Read
   once a process, and only for a plan that needs a report. */
let reportsRead = null;
export function reportBlocks(id) {
  if (!reportsRead) reportsRead = fold(events(), readMain().commits);
  let at = id;
  for (let i = 0; i < 20 && reportsRead.aliases?.has(at); i++) at = reportsRead.aliases.get(at);
  const r = reportsRead.get(at);
  return !r ? 'not in the store' : r.status === 'open' || r.status === 'routed' ? r.status : null;
}
/* → { shaped, stages: [{ id, row, done, needs, unblocks, impact, size, blockedBy, dependents, score, ratio, rank }],
   top, gaps }: `gaps` are what a shaped table gets wrong (a missing column, an unknown id, a cycle, a value off its
   scale); `top` the first-ranked unblocked stage, or null. */
export function stageOrder(text, plan, exits = loggedExits(), blocks = reportBlocks) {
  const rows = stageRows(text), gaps = [];
  const have = ORDER_COLUMNS.filter((c) => rows.length && cellOf(rows[0], c) !== null);
  const shaped = have.length > 0;
  if (shaped && have.length < ORDER_COLUMNS.length) gaps.push(`the stage table's ${ORDER_COLUMNS.filter((c) => !have.includes(c)).join(', ')} column(s): a table that orders its stages carries all four, ${ORDER_COLUMNS.join(', ')} (§D 28)`);
  const ids = new Set(rows.map((r) => r.id));
  const stages = rows.map((row) => {
    const needs = shaped ? entries(cellOf(row, 'Needs')).map(needOf) : [];
    const unblocks = shaped ? entries(cellOf(row, 'Unblocks')).map(needOf) : [];
    const impact = IMPACT[String(cellOf(row, 'Impact') || '').replace(/[`*_]/g, '').trim().toLowerCase().split(/\W/)[0]];
    const size = Number(String(cellOf(row, 'Size') || '').replace(/[`*_]/g, '').trim().match(/^\d+/)?.[0]);
    return { id: row.id, row, done: passed(row, exits, plan) || waived(text, row.id), needs, unblocks, impact, size: SIZES.includes(size) ? size : undefined };
  });
  const by = new Map(stages.map((s) => [s.id, s]));
  if (shaped && have.length === ORDER_COLUMNS.length) for (const s of stages) {
    for (const n of s.needs) {
      if (n.kind === 'bad') gaps.push(`${s.id}'s Needs entry "${n.id}": a stage id, "report <id>", "session <name>" or "person: <what>" (§D 28)`);
      else if (n.kind === 'stage' && !ids.has(n.id)) gaps.push(`${s.id} needs ${n.id}, which is no stage of the table: a Needs entry names a stage the plan has (§D 28)`);
    }
    for (const u of s.unblocks) {
      if (u.kind === 'stage') gaps.push(`${s.id}'s Unblocks names ${u.id}: one stage names another only in Needs, so put ${s.id} in ${u.id}'s Needs (§D 28)`);
      else if (u.kind !== 'session' && u.kind !== 'report') gaps.push(`${s.id}'s Unblocks entry "${u.id}": outside the plan only, "session <name>" or "report <id>" (§D 28)`);
    }
    if (!s.done && s.impact === undefined) gaps.push(`${s.id}'s Impact: aim, stage or upkeep (§D 28)`);
    if (!s.done && s.size === undefined) gaps.push(`${s.id}'s Size: its appetite in days, ${SIZES.join(', ')} (§D 28)`);
  }
  // a cycle of needs: no stage on it can ever start
  const state = new Map(), cycles = [];
  const visit = (id, trail) => {
    if (state.get(id) === 2) return;
    if (state.get(id) === 1) { cycles.push([...trail.slice(trail.indexOf(id)), id].join(' → ')); return; }
    state.set(id, 1);
    for (const n of by.get(id)?.needs || []) if (n.kind === 'stage' && by.has(n.id)) visit(n.id, [...trail, id]);
    state.set(id, 2);
  };
  for (const s of stages) visit(s.id, []);
  for (const c of cycles) gaps.push(`a cycle of needs, ${c}: no stage on it can start; cut one edge (§D 28)`);
  for (const s of stages) {
    s.blockedBy = s.done ? [] : s.needs.flatMap((n) => {
      if (n.kind === 'stage') return by.has(n.id) && !by.get(n.id).done ? [n.id] : [];
      if (n.kind === 'report') { const why = blocks(n.id); return why ? [`report ${n.id}${why === 'open' ? '' : ` (${why})`}`] : []; }
      if (n.kind === 'session') return [`session ${n.id}`];
      if (n.kind === 'person') return [`person: ${n.id}`];
      return [];
    });
    // the stages still to run that need this one, directly or further down
    const seen = new Set(), queue = [s.id];
    while (queue.length) { const at = queue.shift(); for (const t of stages) if (!t.done && !seen.has(t.id) && t.id !== s.id && t.needs.some((n) => n.kind === 'stage' && n.id === at)) { seen.add(t.id); queue.push(t.id); } }
    s.dependents = [...seen];
    s.score = s.dependents.length + s.unblocks.filter((u) => u.kind === 'session' || u.kind === 'report').length;
    s.ratio = s.impact && s.size ? s.impact / s.size : 0;
  }
  const ranked = stages.filter((s) => !s.done && !s.blockedBy.length).sort((a, b) => b.score - a.score || b.ratio - a.ratio || rows.indexOf(a.row) - rows.indexOf(b.row));
  ranked.forEach((s, i) => { s.rank = i + 1; });
  return { shaped, stages, top: shaped ? ranked[0]?.id || null : null, gaps };
}
/* An older plan's table, without the order's columns: said, never refused, until the table is edited to carry them. */
export function orderWarning(text) {
  if (!currentStages(text).length || !stageRows(text).length || stageOrder(text, null, [], () => null).shaped) return '';
  return `no ${ORDER_COLUMNS.join(', ')} columns: order not checked (§D 28)`;
}

/* What a staged plan lacks before full-size work: one "Current stage:" line; a "Stage: Sx" line under the Goal naming
   it, or a dated "Deviation (YYYY-MM-DD): <why>" there for a piece of another stage; and a logged exit 0 for every stage
   the plan has passed (each row before the current one) or calls done (its Today cell), unless a line waives that
   exit in its own form, "Deviation (YYYY-MM-DD): exit Sx: <why>" (a piece's Deviation never does). A table that orders
   its stages (stageOrder) is held to its columns and its current stage to the top-ranked unblocked one, unless a line
   says "Deviation (YYYY-MM-DD): order Sx: <why>"; there a stage is passed by its Today cell, not by its row. `goal` is the Goal
   section's text (gates.mjs section), `plan` the plan's file, which each logged exit names. */
export function phaseGaps(text, goal, plan, exits = loggedExits(), blocks = reportBlocks) {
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
  // a table that orders its stages (§D 28): row order no longer says which stages have passed; the current stage is the
  // top-ranked unblocked one, or the plan says why not
  const order = rows.length ? stageOrder(text, plan, exits, blocks) : { shaped: false, stages: [], gaps: [] };
  gaps.push(...order.gaps);
  const orderWaived = new RegExp(`^\\W*Deviation ${DATED}:\\s*order ${now}\\s*:\\s*\\S`, 'm').test(text);
  if (order.top && order.top !== now && at >= 0 && !orderWaived) {
    const t = order.stages.find((s) => s.id === order.top), c = order.stages.find((s) => s.id === now);
    const why = c.done ? `${now} has exited` : c.blockedBy.length ? `${now} is blocked by ${c.blockedBy.join(', ')}` : `${now} unblocks ${c.score}, impact ÷ size ${+c.ratio.toFixed(2)}`;
    gaps.push(`the current stage to be the top-ranked unblocked one, ${order.top} (unblocks ${t.score}, impact ÷ size ${+t.ratio.toFixed(2)}; ${why}): make ${order.top} current, or add "Deviation (<date>): order ${now}: <why>" (§D 28)`);
  }
  const owed = rows.filter((r, i) => ((!order.shaped && i < at) || /^\W*done\b/i.test(r.cells.Today || '')) && !passed(r, exits, plan) && !waived(text, r.id)).map((r) => r.id);
  if (owed.length) gaps.push(`a logged exit 0 for ${owed.join(', ')} (bin/status --exit <stage>): a stage is done only when its exit command passed`);
  // a stage ahead is one whose exit is already a command; until then it is a Backlog row, not a stage (§D 28, Stage-Gate)
  const ahead = at < 0 ? [] : order.shaped ? order.stages.filter((s) => !s.done && s.id !== now).map((s) => s.row) : rows.slice(at + 1);
  const unexited = ahead.filter((r) => !exitCommand(r)).map((r) => r.id);
  if (unexited.length) gaps.push(`an exit command (\`backticked\` in its Exit cell) for ${unexited.join(', ')}, or move each to a Backlog list: a stage ahead without one is backlog, not a stage (§D 28)`);
  // the head, what every gate and reader reads, stays short: history goes below a top-level heading (# Archive, # Log)
  const head = headLines(text);
  if (head > HEAD_LINES) gaps.push(`a head of at most ${HEAD_LINES} lines (it has ${head}): move history, closed pieces and parked detail below a top-level "# Log" heading (§D 28)`);
  return gaps;
}
